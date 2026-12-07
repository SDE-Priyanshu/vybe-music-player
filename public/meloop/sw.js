/**
 * sw.js — Meloop service worker.
 * Caches the app shell (pages, styles, scripts, fonts, artwork) so Meloop
 * opens without a connection. Music is NOT cached here: offline songs are
 * the ones the listener downloaded, stored in IndexedDB by js/downloads.js.
 *
 * Strategy
 *   pages, CSS, JS, manifest  → network first, cache as fallback (never stale while online)
 *   fonts, artwork, icons     → cache first
 *   audio, other websites     → not handled (go straight to the network)
 */
var CACHE = 'meloop-shell-v3';

var SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/base.css', 'css/layout.css', 'css/components.css', 'css/player.css', 'css/discover.css',
  'js/config.js', 'js/data.js', 'js/storage.js', 'js/catalog.js', 'js/queue.js', 'js/audio-engine.js',
  'js/playlists.js', 'js/downloads.js', 'js/jamendo.js', 'js/player.js', 'js/media-session.js',
  'js/icons.js', 'js/views.js', 'js/ui.js', 'js/pwa.js', 'js/app.js',
  'assets/fonts/sora.woff2', 'assets/fonts/jakarta.woff2',
  'assets/icons/mark-96.png', 'assets/icons/logo-192.png', 'assets/icons/logo-512.png',
  'assets/cover-fallback.svg', 'assets/photos/hero.jpg', 'assets/photos/discover.jpg',
  'assets/covers/carefree.jpg', 'assets/covers/wallpaper.jpg', 'assets/covers/night-on-the-docks-sax.jpg',
  'assets/covers/lobby-time.jpg', 'assets/covers/local-forecast-elevator.jpg',
  'assets/covers/deep-haze.jpg', 'assets/covers/dreamy-flashback.jpg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // Add files one by one so a single missing file cannot block the install.
      return Promise.all(SHELL.map(function (path) {
        return cache.add(new Request(path, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (name) {
        return name.indexOf('meloop-shell-') === 0 && name !== CACHE;
      }).map(function (name) { return caches.delete(name); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function networkFirst(request) {
  return fetch(request).then(function (response) {
    if (response && response.ok) {
      var copy = response.clone();
      caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
    }
    return response;
  }).catch(function () {
    return caches.match(request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      if (request.mode === 'navigate') return caches.match('index.html');
      return Response.error();
    });
  });
}

function cacheFirst(request) {
  return caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
      }
      return response;
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;                 // other sites (e.g. Jamendo): untouched
  if (url.pathname.indexOf(new URL(self.registration.scope).pathname) !== 0) return;
  if (request.headers.has('range') || /\/assets\/audio\//.test(url.pathname)) return;   // audio streams: untouched

  if (/\.(woff2|png|jpe?g|svg|webp)$/.test(url.pathname)) event.respondWith(cacheFirst(request));
  else event.respondWith(networkFirst(request));
});
