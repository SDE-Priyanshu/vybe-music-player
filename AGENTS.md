<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The music player is a standalone vanilla HTML/CSS/JS app in `public/meloop/` (classic scripts on a single `Meloop` global, no modules, no build step, no frameworks, no backend). Why: the owner requires it to run by itself outside this project, even from the file system.
- `src/` is only a thin host: `src/routes/index.tsx` redirects `/` to `/meloop/index.html`. Do not move player features into React/TypeScript. Why: keeps the deliverable portable.
- Player layering: `audio-engine.js` (the single `Audio` element, created once) → `player.js` (queue/state, no DOM) → `ui.js` + `views.js` (DOM only); `media-session.js` listens to the player. Why: playback must never be interrupted or duplicated by UI changes.
- Audio, covers and fonts live as local files under `public/meloop/assets/` (not Lovable-hosted asset pointers), and every audio file's source and licence is listed in `README.md`. Why: portability and licensing.
- Pure queue rules live in `public/meloop/js/queue.js` and are tested by `src/test/queue.test.ts`.
- Online music comes only from the official Jamendo tracks API (`js/jamendo.js`); the client ID lives in `js/config.js` (public identifier, never the client secret). Why: owner allows only authorised sources and no private credentials in code.
- A track gets `downloadUrl` (and so a Download button) only when its provider permits downloads; for Jamendo that is `audiodownload_allowed === true`. The rule lives in `jamendo.toTrack` and is tested by `src/test/jamendo.test.ts`. Why: never download restricted music.
- Offline audio is stored as Blobs in IndexedDB by `js/downloads.js`, and `player.js` prefers that local copy over the stream. The service worker (`sw.js`) caches only the app shell, never audio, and when a shell file is added its path is added to `SHELL` and the cache name is bumped. Why: offline must reflect what the listener actually downloaded.
- `js/pwa.js` is the only place that registers the service worker, and it refuses inside frames, Lovable preview hosts and with `?sw=off`. Why: a cached shell breaks editor previews.
- Remote tracks used by the listener are registered through `js/catalog.js` (`remember`, pinned when in a playlist or downloaded). Why: playlists, queue and history must survive reloads.
- Artwork is real photography under an open licence, stored locally, with each photo credited in `README.md`; no AI-generated covers. Why: owner requirement and licence terms.
- `public/meloop` is the deploy root for static hosts (see its `vercel.json`); keep every path in the app relative. Why: must deploy on Vercel and run from any folder.
- `/` forwards to the player in the page itself (meta refresh + `location.replace`), never with a server redirect, and every host URL is built from `import.meta.env.BASE_URL`. Why: the site must also work as static files under a sub-path.
- The GitHub Pages build is `bun run build:pages` (`scripts/build-pages.mjs`): it sets `STATIC_BASE`, which makes `vite.config.ts` drop the server (no nitro) and prerender `/`; output is `dist/client`, published by `.github/workflows/deploy.yml`. The normal build stays untouched when `STATIC_BASE` is unset. Why: Lovable hosting and GitHub Pages need different outputs from one codebase.
