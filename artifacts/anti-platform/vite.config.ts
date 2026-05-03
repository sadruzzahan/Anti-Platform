import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import { sitemapPlugin } from "./vite-plugins/sitemap";

/*
 * Resolve PORT and BASE_PATH with command-aware fallbacks.
 *
 * Only `vite dev` truly needs real values — the artifact host pins a
 * specific port per artifact and the iframe preview silently breaks if the
 * base path is wrong. `build` and `preview` (serve without dev HMR) emit or
 * serve static files where a sensible default ("/" base, ephemeral port) is
 * fine and lets CI / Knip load the config without env vars set.
 */
function resolveEnv(command: "build" | "serve") {
  // Only the actual `pnpm dev` / `vite dev` invocation needs strict env.
  // Static config loaders (knip, IDE tools) and `vite build` / `preview`
  // get safe defaults.
  // Detect a real `vite dev` invocation: either via `pnpm run dev`
  // (npm_lifecycle_event === "dev") or by direct CLI invocation
  // (`vite` / `vite dev` somewhere in argv). Static loaders like Knip and
  // IDE tools fall through to safe defaults instead of throwing.
  const argv = process.argv.join(" ");
  const isViteDevInvocation =
    process.env.npm_lifecycle_event === "dev" ||
    /\bvite(\s+dev)?\b/.test(argv);
  const isDev =
    command === "serve" &&
    process.env.NODE_ENV !== "production" &&
    isViteDevInvocation;
  const rawPort = process.env.PORT;
  const basePath = process.env.BASE_PATH ?? (isDev ? undefined : "/");

  if (!basePath) {
    throw new Error("BASE_PATH environment variable is required for `vite dev`.");
  }

  if (!rawPort) {
    if (!isDev) return { port: 4173, basePath };
    throw new Error("PORT environment variable is required for `vite dev`.");
  }

  const port = Number(rawPort);
  if (Number.isNaN(port) || port <= 0) {
    throw new Error(`Invalid PORT value: "${rawPort}"`);
  }
  return { port, basePath };
}

export default defineConfig(async ({ command }) => {
  const { port, basePath } = resolveEnv(command);

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      runtimeErrorOverlay(),
      sitemapPlugin(),
      ...(command !== "build" &&
      process.env.NODE_ENV !== "production" &&
      process.env.REPL_ID !== undefined
        ? [
            await import("@replit/vite-plugin-cartographer").then((m) =>
              m.cartographer({
                root: path.resolve(import.meta.dirname, ".."),
              }),
            ),
            await import("@replit/vite-plugin-dev-banner").then((m) =>
              m.devBanner(),
            ),
          ]
        : []),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "src"),
        "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
      },
      dedupe: ["react", "react-dom"],
    },
    root: path.resolve(import.meta.dirname),
    build: {
      outDir: path.resolve(import.meta.dirname, "dist/public"),
      emptyOutDir: true,
    },
    server: {
      port,
      strictPort: true,
      host: "0.0.0.0",
      allowedHosts: true,
      fs: {
        strict: true,
      },
      // Opt-in proxy used by Playwright e2e (E2E_API_PROXY=http://...).
      // The deployed app fronts api-server via the artifact router on the
      // same origin, so production has no proxy. In e2e we boot all three
      // services on different localhost ports and need the frontend's
      // /api/* calls forwarded to the real api-server.
      proxy: process.env.E2E_API_PROXY
        ? { "/api": { target: process.env.E2E_API_PROXY, changeOrigin: true } }
        : undefined,
    },
    preview: {
      port,
      host: "0.0.0.0",
      allowedHosts: true,
    },
  };
});
