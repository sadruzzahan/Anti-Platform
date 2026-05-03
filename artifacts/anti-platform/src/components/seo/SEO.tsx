import { Helmet } from "react-helmet-async";

export const SITE_URL = (
  import.meta.env.VITE_PUBLIC_SITE_URL ?? "https://anti-platform.dev"
).replace(/\/$/, "");
export const SITE_NAME = "The Anti-Platform";
export const DEFAULT_DESCRIPTION =
  "The consent-based replacement for the surveillance internet. Own your data, rent your attention, run your own AI agent.";
const OG_IMAGE_PATH = `${import.meta.env.BASE_URL}og.png`;

interface SEOProps {
  title: string;
  description?: string;
  /** Canonical path RELATIVE to the site root, e.g. "/privacy". */
  path: string;
  /** Set true on routes you don't want indexed (e.g. dynamic preview pages). */
  noindex?: boolean;
  /** Optional schema.org JSON-LD blocks to append. */
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

/**
 * Per-route head manager. Use one <SEO /> at the top of every page.
 * Defaults — title template, social card, robots — come from index.html;
 * this component overrides with route-specific values.
 */
export function SEO({
  title,
  description = DEFAULT_DESCRIPTION,
  path,
  noindex,
  jsonLd,
}: SEOProps) {
  const fullTitle = title === SITE_NAME ? title : `${title} — ${SITE_NAME}`;
  const canonical = `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const ogImage = `${SITE_URL}${OG_IMAGE_PATH}`;
  const blocks = jsonLd
    ? Array.isArray(jsonLd)
      ? jsonLd
      : [jsonLd]
    : [];

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta name="robots" content={noindex ? "noindex,nofollow" : "index,follow"} />

      {/* Open Graph */}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={`${SITE_NAME} — ${title}`} />
      <meta property="og:locale" content="en_US" />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />
      <meta name="twitter:image:alt" content={`${SITE_NAME} — ${title}`} />

      {blocks.map((block, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(block)}
        </script>
      ))}
    </Helmet>
  );
}
