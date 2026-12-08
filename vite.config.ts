// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// GitHub Pages build (`bun run build:pages`): a fully static site with no server code,
// served from a sub-path. STATIC_BASE is that sub-path, e.g. "/vybe-music-player/".
// Without STATIC_BASE the build is the normal one and nothing below applies.
const staticBase = normalizeBase(process.env["STATIC_BASE"]);

function normalizeBase(value: string | undefined): string | undefined {
  const trimmed = value?.trim().replace(/^\/+|\/+$/g, "");
  if (value === undefined || value.trim() === "") return undefined;
  return trimmed ? `/${trimmed}/` : "/";
}

export default defineConfig(
  staticBase
    ? {
        // No server bundle is deployed: the home page is rendered to HTML at build time.
        nitro: false,
        vite: { base: staticBase },
        tanstackStart: {
          server: { entry: "server" },
          pages: [{ path: "/" }],
          prerender: { enabled: true, autoStaticPathsDiscovery: false },
        },
      }
    : {
        tanstackStart: {
          // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
          // nitro/vite builds from this
          server: { entry: "server" },
        },
      },
);
