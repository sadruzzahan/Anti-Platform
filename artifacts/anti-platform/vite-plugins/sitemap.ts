import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Plugin } from "vite";
import { SITE_ROUTES } from "../src/lib/site-routes";

/**
 * Build-time emitter for /sitemap.xml and /robots.txt.
 *
 * Why a custom plugin and not a generator package: we want one source of
 * truth for routes (`src/lib/site-routes.ts`), zero runtime overhead, and a
 * sitemap that exactly matches the wouter router. A drop-in package would
 * either drift from the router or require a route export it doesn't share.
 *
 * Behaviour:
 *  - Runs in `closeBundle`, after all assets have been emitted, writing
 *    `dist/public/sitemap.xml` and `dist/public/robots.txt`.
 *  - Also serves both files in dev via a middleware so you can verify them
 *    at `/sitemap.xml` without rebuilding.
 *  - Site URL comes from `VITE_PUBLIC_SITE_URL` (build-time env), or falls
 *    back to `https://anti-platform.dev` for local builds.
 */
export interface SitemapPluginOptions {
  outDir?: string;
  siteUrl?: string;
}

function renderSitemap(siteUrl: string): string {
  const lastmod = new Date().toISOString().slice(0, 10);
  const base = siteUrl.replace(/\/$/, "");
  const entries = SITE_ROUTES.map(
    (r) => `  <url>
    <loc>${base}${r.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority.toFixed(1)}</priority>
  </url>`,
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

function renderRobots(siteUrl: string): string {
  const base = siteUrl.replace(/\/$/, "");
  return `# Robots policy for The Anti-Platform.
# We welcome respectful crawling. We do NOT permit AI training crawlers
# (the irony of training a surveillance model on an anti-surveillance
# product would be too much to bear).

User-agent: *
Allow: /
Disallow: /api/
Disallow: /dashboard/

# Block known AI training crawlers (best-effort; not all bots honour this).
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: anthropic-ai
Disallow: /

User-agent: Bytespider
Disallow: /

Sitemap: ${base}/sitemap.xml
`;
}

export function sitemapPlugin(options: SitemapPluginOptions = {}): Plugin {
  const siteUrl =
    options.siteUrl ??
    process.env.VITE_PUBLIC_SITE_URL ??
    "https://anti-platform.dev";

  return {
    name: "anti-platform:sitemap",

    /**
     * Vite's built-in `%VAR%` substitution in index.html only replaces tokens
     * for env vars that are actually defined. If `VITE_PUBLIC_SITE_URL` is
     * unset (the common case for local builds), the literal placeholder would
     * leak into the served HTML. We back-fill it with the resolved siteUrl
     * here so the canonical/OG tags always have a real absolute URL.
     */
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html.replaceAll(
          "%VITE_PUBLIC_SITE_URL%",
          siteUrl.replace(/\/$/, ""),
        );
      },
    },

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? "").split("?")[0];
        if (url.endsWith("/sitemap.xml")) {
          res.setHeader("Content-Type", "application/xml; charset=utf-8");
          res.end(renderSitemap(siteUrl));
          return;
        }
        if (url.endsWith("/robots.txt")) {
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          res.end(renderRobots(siteUrl));
          return;
        }
        next();
      });
    },

    closeBundle() {
      const outDir = resolve(
        options.outDir ?? "dist/public",
      );
      mkdirSync(dirname(`${outDir}/sitemap.xml`), { recursive: true });
      writeFileSync(`${outDir}/sitemap.xml`, renderSitemap(siteUrl), "utf8");
      writeFileSync(`${outDir}/robots.txt`, renderRobots(siteUrl), "utf8");
      // eslint-disable-next-line no-console
      console.log(
        `[sitemap] wrote ${SITE_ROUTES.length} entries to ${outDir}/sitemap.xml`,
      );
    },
  };
}
