import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import { sitemapPlugin } from "./vite-plugins/sitemap";

/*
 * Resolve PORT and BASE_PATH with command-aware fallbacks.
 *
 * `dev` and `serve` (preview) absolutely need real values: in development the
 * artifact host pins a specific port per artifact, and basing the dev server
 * at the wrong path silently breaks the iframe preview. So those commands
 * still fail fast if the env is missing.
 *
 * `build`, however, just emits static files. CI shouldn't have to know our
 * dev port assignment, and the production deploy ignores the dev server
 * config entirely. There we fall back to the artifact's mounted base ("/")
 * and a placeholder port that is never actually bound.
 */
function resolveEnv(command: "build" | "serve") {
  const rawPort = process.env.PORT;
  const basePath = process.env.BASE_PATH ?? (command === "build" ? "/" : undefined);

  if (!basePath) {
    throw new Error(
      "BASE_PATH environment variable is required for `vite dev` / `vite preview`.",
    );
  }

  if (!rawPort) {
    if (command === "build") return { port: 0, basePath };
    throw new Error(
      "PORT environment variable is required for `vite dev` / `vite preview`.",
    );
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
    },
    preview: {
      port,
      host: "0.0.0.0",
      allowedHosts: true,
    },
  };
});
