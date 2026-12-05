# Meloop — Music Player

Meloop is a premium, dark-themed music player that runs entirely in the browser. It is built with plain **HTML5, CSS3 and vanilla JavaScript** — no framework, no build step, no backend, no accounts and no API keys. Playback uses the native **HTML5 Audio API**, and lock-screen / headset controls use the **Media Session API**.

## Features

**Playback**
- Play / pause, next / previous, seeking on an interactive progress bar
- Current time and total duration, volume slider and mute
- Shuffle, repeat one, repeat all, and automatic play of the next song
- One persistent audio element: music keeps playing while you browse Home, Discover, Library, Playlists and Recently Played, and while you open or close the Now Playing screen
- Loading indicator, friendly error messages, and automatic skip when a file cannot be loaded

**Library**
- Featured albums, popular tracks, curated playlists and a searchable Discover page with mood filters
- Create and delete playlists, add and remove songs
- Queue panel with "Play next", "Add to queue", remove and clear
- Recently played history
- The song that is playing is highlighted everywhere it appears

**System integration**
- Media Session API: title, artist and artwork on the lock screen / notification, with play, pause, next, previous and seek actions, headset buttons and position updates where the browser supports them
- Preferences (volume, mute, shuffle, repeat), playlists, history and the last session are saved in `localStorage`

**Design**
- Deep black and charcoal UI with violet, purple and electric-blue accents, soft glass surfaces and restrained motion
- Desktop: sidebar, content area and a persistent player bar
- Mobile: compact top navigation, mini-player and a full-screen Now Playing view with touch-sized controls
- Keyboard: `Space` play/pause, `M` mute, `Esc` closes the top panel

## Technologies

- HTML5, CSS3 (custom properties, grid, container query units), vanilla JavaScript (ES5-style classic scripts on a single `Meloop` namespace)
- HTML5 Audio API, Media Session API, `localStorage`
- No runtime dependencies. Fonts, artwork and audio are bundled locally.

## Project structure

```
public/meloop/              ← the whole app; copy this folder anywhere
├── index.html
├── css/
│   ├── base.css            design tokens, fonts, resets
│   ├── layout.css          sidebar, mobile top bar, content area
│   ├── components.css      buttons, cards, song rows, modal, toasts
│   └── player.css          player bar, sliders, Now Playing, queue
├── js/
│   ├── data.js             tracks, albums, sample playlists
│   ├── storage.js          safe localStorage wrapper
│   ├── queue.js            pure queue rules (next/previous/shuffle)
│   ├── audio-engine.js     the single HTML5 Audio element
│   ├── playlists.js        playlist data and persistence
│   ├── player.js           playback controller (no DOM)
│   ├── media-session.js    lock-screen and headset controls
│   ├── icons.js            inline SVG icons
│   ├── views.js            HTML templates for every screen
│   ├── ui.js               rendering, events, UI sync
│   └── app.js              start-up wiring
└── assets/
    ├── audio/              demo tracks (MP3)
    ├── covers/             album artwork (JPG)
    ├── fonts/              Sora, Plus Jakarta Sans (WOFF2)
    └── favicon.svg         logo
```

Audio logic (`audio-engine.js`, `player.js`, `queue.js`) is fully separate from UI logic (`views.js`, `ui.js`).

The rest of this repository (`src/`, `package.json`, …) is only a small hosting shell used by the online preview: its home page redirects to `/meloop/index.html`. The player does not depend on it.

## Run locally

The app is static, so any of these work:

1. **Double-click** `public/meloop/index.html` (it uses classic scripts, so it also runs from `file://`).
2. **VS Code**: open `public/meloop` and start the *Live Server* extension.
3. **Any static server**, for example:
   ```sh
   cd public/meloop
   python3 -m http.server 5500
   # open http://localhost:5500
   ```

To use the hosting shell instead: `npm install && npm run dev`, then open the printed address.

Tests for the queue rules: `npx vitest run`.

## Audio and asset licensing

All music is by **Kevin MacLeod** ([incompetech.com](https://incompetech.com)), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Files were downloaded from incompetech.com and re-encoded to 112 kbps MP3 to keep the repository small; the music itself is unedited.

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

- **Albums and playlists** ("After Hours", "Daylight", "Drift", "Late Night Lounge", …) are demo groupings made for Meloop; they are not official Kevin MacLeod releases. Genre labels are Meloop's own descriptions.
- **Artwork** in `assets/covers/` was AI-generated for this project and is not official artwork for these tracks.
- **Fonts**: Sora and Plus Jakarta Sans, both under the SIL Open Font License 1.1.

## Background playback: what to expect

Meloop does everything a web page can do to keep music going: one long-lived audio element, Media Session metadata and actions, and position updates. The final decision always belongs to the browser and the operating system:

- **Desktop browsers**: playback continues in a background tab or minimised window. Hardware media keys work in Chrome, Edge, Firefox and Safari.
- **Android (Chrome and others)**: playback normally continues when you switch apps or lock the screen, with a media notification showing artwork and controls.
- **iPhone / iPad (Safari)**: playback usually continues on the lock screen with Control Centre controls, but iOS may pause web audio when the browser is in the background for a while or under memory pressure. The volume slider has no effect on iOS because the system only allows the hardware buttons to change volume.
- **Everywhere**: music stops if the tab or the browser is closed, or if the operating system suspends or terminates the browser (battery saver, low memory). A web page cannot prevent this.
- Browsers block sound until you interact with the page, so after a reload the last song is restored paused; press play to continue.
- Some Media Session features (seek actions, position state) are missing in older browsers; Meloop detects this and simply skips them.
- Meloop does not intercept the browser's Back button. Navigation uses normal `#/…` links, so Back and Forward behave as usual.
