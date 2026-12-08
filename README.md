# Meloop — Music Discovery & Offline Player

Meloop is a premium, dark-themed music app that runs entirely in the browser: search independent music on Jamendo, build playlists, download the songs artists allow, and keep listening with no connection. It is built with plain **HTML5, CSS3 and vanilla JavaScript** — no framework, no build step, no backend and no accounts.

## Features

**Discover**
- Search the Jamendo catalogue by song, artist, album, genre or mood (official `tracks` API)
- Genre and mood filters, search suggestions, recent searches, "Downloadable only" switch
- Real title, artist, album, artwork and duration for every result
- Tap a result to play or pause it in the persistent player; the result list becomes the queue
- Loading, empty, offline and error states; a wrong client ID is explained

**Downloads and offline**
- A Download button appears **only** when the provider allows it (Jamendo `audiodownload_allowed`)
- Progress ring with percentage, tap to cancel, success and error messages, no duplicate downloads
- Audio and artwork are stored as files in **IndexedDB**, with title, artist, album and duration
- Downloads page: play, remove, storage used (plus the browser's storage estimate where supported)
- Downloaded songs play from the device — the streaming address is not needed
- Online / offline indicator; a song that was not downloaded says so when you are offline
- **PWA**: a service worker caches the app shell so Meloop opens without a connection, and a web app manifest makes it installable

**Player**
- Play / pause, next / previous, seek, time and duration, volume and mute
- Shuffle, repeat one, repeat all, autoplay of the next song, queue with "Play next" and "Add to queue"
- Playlists (create, delete, add and remove songs), recently played, current-song highlight
- One persistent audio element: music continues across Home, Discover, Library, Playlists, Downloads and the Now Playing screen
- Media Session API: lock-screen / notification artwork and controls, headset buttons, position updates
- Preferences, playlists, history and the last session are saved in `localStorage`

**Design**
- Black and charcoal UI with violet, purple and electric-blue accents, real photography, restrained motion
- Desktop: sidebar, content area and a compact player bar
- Mobile: top navigation, mini-player and a full-screen Now Playing view with touch-sized controls
- Keyboard: `Space` play/pause, `M` mute, `Esc` closes the top panel

## Technologies

- **Project and build:** React + TypeScript + Vite + TanStack Start. This is the small host around the player: it provides the dev server, the tests, the production build and the home page that opens the player.
- **The player itself (`public/meloop/`):** HTML5, CSS3 and vanilla JavaScript (classic scripts on a single `Meloop` namespace — no modules, no framework), so it also runs on its own without the build.
- **Browser features:** HTML5 Audio API, Media Session API, IndexedDB, `localStorage`, Service Worker, Web App Manifest
- **Music search:** Jamendo API v3.0. No other runtime dependency; fonts, artwork and demo audio are bundled.

## Project structure

```
public/meloop/              ← the whole app; copy or deploy this folder
├── index.html
├── manifest.webmanifest    install metadata (PWA)
├── sw.js                   service worker: caches the app shell
├── vercel.json             Vercel settings
├── css/
│   ├── base.css            design tokens, fonts, resets
│   ├── layout.css          sidebar, mobile top bar, content area
│   ├── components.css      buttons, cards, song rows, modal, toasts
│   ├── player.css          player bar, sliders, Now Playing, queue
│   └── discover.css        photo hero, search, filters, download button
├── js/
│   ├── config.js           ← Jamendo client ID goes here
│   ├── data.js             bundled tracks, albums, sample playlists
│   ├── storage.js          safe localStorage wrapper
│   ├── catalog.js          registry of every known track
│   ├── queue.js            pure queue rules (next/previous/shuffle)
│   ├── audio-engine.js     the single HTML5 Audio element
│   ├── playlists.js        playlist data and persistence
│   ├── downloads.js        offline library (IndexedDB)
│   ├── jamendo.js          Jamendo search → Meloop tracks
│   ├── player.js           playback controller (no DOM)
│   ├── media-session.js    lock-screen and headset controls
│   ├── icons.js            inline SVG icons
│   ├── views.js            HTML templates for every screen
│   ├── ui.js               rendering, events, UI sync
│   ├── pwa.js              service-worker registration
│   └── app.js              start-up wiring
└── assets/
    ├── audio/              bundled demo tracks (MP3)
    ├── covers/             cover photos (JPG)
    ├── photos/             banner photos (JPG)
    ├── icons/              logo and app icons (PNG)
    └── fonts/              Sora, Plus Jakarta Sans (WOFF2)
```

Audio logic (`audio-engine.js`, `player.js`, `queue.js`), data (`catalog.js`, `playlists.js`, `downloads.js`, `jamendo.js`) and UI (`views.js`, `ui.js`) are kept separate.

The rest of this repository (`src/`, `package.json`, …) is only a small hosting shell used by the online preview: its home page redirects to `/meloop/index.html`. The app does not depend on it.

## Jamendo API setup

1. Create a free account at <https://devportal.jamendo.com>.
2. Open **My applications**, create an application and copy its **Client ID**.
3. Paste it into `public/meloop/js/config.js`:
   ```js
   jamendoClientId: 'your-client-id',
   ```

Notes:
- The client ID is a **public identifier**: it is sent by the browser with every search, so it is fine to commit. Never put the Jamendo **client secret** in this project — Meloop does not need it.
- If `jamendoClientId` is left empty, the Discover page shows a small form to paste an ID, which is then kept in that browser only.
- Free Jamendo keys are for non-commercial use and are rate-limited (see Jamendo's API terms).
- Meloop only shows what Jamendo returns. It does not, and cannot, search commercial catalogues.

## Run locally

The app is static, so any of these work:

1. **VS Code**: open `public/meloop` and start the *Live Server* extension.
2. **Any static server**:
   ```sh
   cd public/meloop
   python3 -m http.server 5500
   # open http://localhost:5500
   ```
3. **Double-click** `index.html`: playback, playlists and search work from `file://`, but browsers do not allow service workers there, and some restrict downloads — use a local server to try offline mode.

To use the hosting shell instead: `npm install && npm run dev`. Tests: `npx vitest run`.

## Deploy on Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Set **Root Directory** to `public/meloop`, **Framework Preset** to *Other*, and leave the build command empty.
3. Deploy. `vercel.json` in that folder keeps the service worker from being cached by the CDN.

Any other static host (Netlify, Cloudflare Pages) works the same way: serve the `public/meloop` folder over HTTPS.

## Deploy on GitHub Pages

The repository is set up to publish to <https://sde-priyanshu.github.io/vybe-music-player/>.

1. Push the project to the `vybe-music-player` repository on GitHub, branch `main`.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions** (one time only).
3. Every push to `main` runs `.github/workflows/deploy.yml`, which installs with bun, runs `bun run build:pages` and publishes the `dist/client` folder.

What the Pages build does:

- It is fully static: the home page is rendered to HTML at build time and no server code is deployed.
- Everything is built for the `/vybe-music-player/` path. To publish under another repository name, change `STATIC_BASE` in the workflow (use `/` for a custom domain).
- The player lives at `/vybe-music-player/meloop/`; its manifest and service worker use relative paths, so install and offline mode work there unchanged.
- A `404.html` sends any unknown address back to the player (the player's own pages use `#/…` addresses, so refreshing them always works).

To try it locally: `bun run build:pages`, then serve `dist/client` under that path, e.g. with `bunx vite preview --base /vybe-music-player/ --outDir dist/client`.

## Offline listening: how it works and what to expect

- **App shell** — on a normal HTTPS site (or `localhost`) `sw.js` caches pages, styles, scripts, fonts and bundled artwork. Pages and scripts are fetched network-first, so an online visitor always gets the newest version.
- **Songs** — only songs you downloaded are available offline. Their audio is stored in IndexedDB and played from there. The service worker never caches streamed audio.
- **Try it**: open the deployed site, download a song, switch on aeroplane mode, reload, open *Downloads* and press play.
- The service worker is deliberately **switched off** inside the Lovable editor preview and inside embedded frames, and when the address contains `?sw=off`. Downloads and offline playback of downloaded songs still work there while the page stays open; reopening the app with no connection needs a deployed copy.
- Storage belongs to the browser. Clearing site data removes downloads; private windows discard them on close; browsers may evict data under storage pressure (Meloop asks for persistent storage where supported). Safari can clear script-written storage for sites not used for a while unless the app is added to the Home Screen.
- Downloads are per browser and per device. They are not synced.

## Music licensing

**Jamendo catalogue.** Tracks found through search are streamed from Jamendo and belong to their artists, who publish them under Creative Commons licences. Each track's menu links to its Jamendo page and licence. Meloop offers a download only when Jamendo's `audiodownload_allowed` field is true, and downloads the file Jamendo provides for that purpose. Downloads are for personal listening; any other use must follow the track's licence (many are non-commercial and require attribution).

**Bundled demo tracks.** All by **Kevin MacLeod** ([incompetech.com](https://incompetech.com)), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Files were re-encoded to 112 kbps MP3 to keep the repository small; the music is unedited.

| Track | File |
| --- | --- |
| "Carefree" | `assets/audio/carefree.mp3` |
| "Wallpaper" | `assets/audio/wallpaper.mp3` |
| "Night on the Docks – Sax" | `assets/audio/night-on-the-docks-sax.mp3` |
| "Lobby Time" | `assets/audio/lobby-time.mp3` |
| "Local Forecast – Elevator" | `assets/audio/local-forecast-elevator.mp3` |
| "Deep Haze" | `assets/audio/deep-haze.mp3` |
| "Dreamy Flashback" | `assets/audio/dreamy-flashback.mp3` |

Required attribution, per track: *"[Title]" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/*

The albums and playlists ("After Hours", "Daylight", "Drift", "Late Night Lounge", …) are demo groupings made for Meloop, not official releases, and the genre labels are Meloop's own.

## Image attribution

All artwork is real photography under open licences, found through [Openverse](https://openverse.org). Photos were cropped (square for covers, wide for banners) and resized; no other changes were made. They are illustrations chosen for Meloop, not official artwork for the tracks.

| File | Photo | Author | Licence |
| --- | --- | --- | --- |
| `covers/night-on-the-docks-sax.jpg` | [Purple, blue and pink neon Prezzo Pizza Pasta sign](https://www.flickr.com/photos/185524041@N02/49092082957) | WikiConnections | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `covers/carefree.jpg` | [Chile – Cochamó climbing 21 – mountain sunset](https://www.flickr.com/photos/56796376@N00/6873692988) | mckaysavage | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `covers/deep-haze.jpg` | [Foggy Forest Fun: A Game of Hide-and-Seek with Nature](https://www.flickr.com/photos/58411470@N00/54318843373) | kewl | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `covers/dreamy-flashback.jpg` | [Morning Mist](https://www.flickr.com/photos/26811962@N05/11567824906) | Steve Wilson | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `photos/discover.jpg` | [Vinyl](https://www.flickr.com/photos/8767978@N04/8429211498) | radargeek | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `covers/wallpaper.jpg` | [Cyberpunk](https://www.flickr.com/photos/151537301@N05/31958931197) | bloodlessbaron | Public Domain Mark 1.0 |
| `photos/hero.jpg` | [Cyberpunk](https://www.flickr.com/photos/151537301@N05/46175452224) | bloodlessbaron | Public Domain Mark 1.0 |
| `covers/local-forecast-elevator.jpg` | [Neon Tokyo](https://stocksnap.io/photo/neon-tokyo-VWWBOFQBGZ) | Burst (StockSnap) | CC0 1.0 |
| `covers/lobby-time.jpg` | [Vinyl record turntable](https://www.rawpixel.com/image/5924680/photo-image-public-domain-vintage-retro) | rawpixel | CC0 1.0 |

- Artwork for Jamendo tracks is loaded from Jamendo and belongs to the respective artists.
- The Meloop logo and app icons (`assets/icons/`) were designed for this project; the symbol was drafted with an AI image tool.
- Fonts: Sora and Plus Jakarta Sans, both under the SIL Open Font License 1.1.

## Background playback: what to expect

Meloop does everything a web page can do to keep music going: one long-lived audio element, Media Session metadata and actions, and position updates. The final decision always belongs to the browser and the operating system:

- **Desktop browsers**: playback continues in a background tab or minimised window. Hardware media keys work in Chrome, Edge, Firefox and Safari.
- **Android (Chrome and others)**: playback normally continues when you switch apps or lock the screen, with a media notification showing artwork and controls.
- **iPhone / iPad (Safari)**: playback usually continues on the lock screen with Control Centre controls, but iOS may pause web audio when the browser is in the background for a while or under memory pressure. The volume slider has no effect on iOS because the system only allows the hardware buttons to change volume.
- **Everywhere**: music stops if the tab or the browser is closed, or if the operating system suspends or terminates the browser. A web page cannot prevent this.
- Browsers block sound until you interact with the page, so after a reload the last song is restored paused; press play to continue.
- Some Media Session features (seek actions, position state) are missing in older browsers; Meloop detects this and skips them.
- Meloop does not intercept the browser's Back button. Navigation uses normal `#/…` links.
