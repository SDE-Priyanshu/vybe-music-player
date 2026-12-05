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
