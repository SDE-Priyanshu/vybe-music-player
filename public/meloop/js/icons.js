/**
 * icons.js — inline SVG icons (no icon font, no network request).
 */
(function (M) {
  'use strict';

  function stroke(paths) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  function solid(paths) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">' + paths + '</svg>';
  }

  var NEXT = '<path d="M6 5.5v13a.8.8 0 0 0 1.25.66L16 13.2V18a1 1 0 0 0 2 0V6a1 1 0 0 0-2 0v4.8L7.25 4.84A.8.8 0 0 0 6 5.5z"/>';
  var REPEAT = '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>';
  var SPEAKER = '<path d="M11 5 6 9H2v6h4l5 4V5z"/>';

  M.icons = {
    play: solid('<path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.98-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14z"/>'),
    pause: solid('<rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/>'),
    next: solid(NEXT),
    prev: solid('<g transform="matrix(-1 0 0 1 24 0)">' + NEXT + '</g>'),
    shuffle: stroke('<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>'),
    repeat: stroke(REPEAT),
    repeatOne: stroke(REPEAT + '<path d="M11 10h1v4"/>'),
    volume: stroke(SPEAKER + '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'),
    volumeLow: stroke(SPEAKER + '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>'),
    mute: stroke(SPEAKER + '<path d="m22 9-6 6"/><path d="m16 9 6 6"/>'),
    queue: stroke('<path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/>'),
    home: stroke('<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22v-9h6v9"/>'),
    compass: stroke('<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>'),
    library: stroke('<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>'),
    playlist: stroke('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
    clock: stroke('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
    plus: stroke('<path d="M5 12h14"/><path d="M12 5v14"/>'),
    x: stroke('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    more: solid('<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>'),
    chevronDown: stroke('<path d="m6 9 6 6 6-6"/>'),
    search: stroke('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    check: stroke('<path d="M20 6 9 17l-5-5"/>'),
    trash: stroke('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
    download: stroke('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>'),
    downloaded: stroke('<circle cx="12" cy="12" r="10"/><path d="m8 12.5 3 3 5-6"/>'),
    external: stroke('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
    offline: stroke('<path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.7"/><path d="M19 12.9a10 10 0 0 0-2-1.5"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/><path d="M22 8.8a15 15 0 0 0-11.3-3.6"/><path d="m2 2 20 20"/>'),
    spinner: '<svg class="spinner" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.2-8.56"/></svg>'
  };
})(globalThis.Meloop = globalThis.Meloop || {});
