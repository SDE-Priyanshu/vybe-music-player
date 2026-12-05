/**
 * pwa.js — registers the service worker (sw.js) that keeps the app shell
 * available offline. It deliberately does nothing inside editor previews
 * and embedded frames, where a cached copy would only get in the way.
 * Add ?sw=off to the address to switch the service worker off.
 */
(function (M) {
  'use strict';

  function isPreviewHost(host) {
    var label = host.split('.')[0];
    var lovableDomain = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
    if (lovableDomain && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)) return true;
    if (lovableDomain && /^project--.+-dev$/.test(label)) return true;
    return /(^|\.)lovableproject(-dev)?\.com$/.test(host) || /(^|\.)beta\.lovable\.dev$/.test(host);
  }

  function isEmbedded() {
    try { return window.self !== window.top; } catch (error) { return true; }
  }

  function unregisterOurs() {
    navigator.serviceWorker.getRegistrations().then(function (registrations) {
      registrations.forEach(function (registration) {
        var worker = registration.active || registration.waiting || registration.installing;
        if (worker && /\/sw\.js$/.test(new URL(worker.scriptURL).pathname)) registration.unregister();
      });
    }).catch(function () {});
  }

  M.pwa = { status: 'unsupported' };

  if (!('serviceWorker' in navigator) || !window.isSecureContext || location.protocol === 'file:') return;

  var host = location.hostname.toLowerCase();
  var switchedOff = /[?&]sw=off(&|$)/.test(location.search);
  if (switchedOff || isEmbedded() || isPreviewHost(host)) {
    M.pwa.status = 'disabled';
    unregisterOurs();
    return;
  }

  M.pwa.status = 'registering';
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { scope: './' })
      .then(function () { M.pwa.status = 'active'; })
      .catch(function () { M.pwa.status = 'failed'; });
  });
})(globalThis.Meloop = globalThis.Meloop || {});
