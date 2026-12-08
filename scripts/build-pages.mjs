/**
 * build-pages.mjs — builds the fully static site for GitHub Pages into dist/client.
 *
 *   bun run build:pages
 *
 * STATIC_BASE is the path the site is served from (default "/vybe-music-player/").
 * vite.config.ts reads it and switches to a static build with no server code.
 */
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";

const raw = (process.env.STATIC_BASE ?? "/vybe-music-player/").trim().replace(/^\/+|\/+$/g, "");
const base = raw ? `/${raw}/` : "/";

rmSync("dist", { recursive: true, force: true });

const build = spawnSync("bunx", ["vite", "build"], {
  stdio: "inherit",
  env: { ...process.env, STATIC_BASE: base },
  shell: process.platform === "win32",
});
if (build.status !== 0) process.exit(build.status ?? 1);

// Only static files are published; the server bundle was needed just to render the home page.
rmSync("dist/server", { recursive: true, force: true });

// GitHub Pages serves 404.html for every unknown address. Send the visitor to the player
// instead of a dead end (the player's own pages are #/… addresses, which never 404).
const player = `${base}meloop/index.html`;
writeFileSync(
  "dist/client/404.html",
  `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Meloop</title>
  <script>location.replace(${JSON.stringify(player)} + location.hash);</script>
  <meta http-equiv="refresh" content="0; url=${player}">
  <style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08080c;color:#b9b6c9;font:15px/1.5 system-ui,sans-serif}a{color:inherit}</style>
</head>
<body>
  <a href="${player}">Open Meloop</a>
</body>
</html>
`,
);

// Tells GitHub Pages to publish the files as they are (no Jekyll processing).
writeFileSync("dist/client/.nojekyll", "");

console.log(`\nStatic site ready in dist/client (served from ${base})`);
