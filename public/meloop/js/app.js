/**
 * app.js — start-up. Creates each part exactly once and wires them together.
 *
 *   audio-engine  →  player  →  ui
 *                      ↘  media-session (lock screen / headset controls)
 *   downloads (IndexedDB) feeds the player with local files for offline songs
 */
(function (M) {
  'use strict';

  var engine = M.createAudioEngine();          // the single <audio> element for the whole app
  var playlists = M.createPlaylistStore(M.storage, M.defaultPlaylists, M.tracksById);
  var downloads = M.createDownloads(M.catalog);
  M.downloads = downloads;
  var player = M.createPlayer(engine, M.storage, M.tracksById);
  var ui = M.createUI(player, playlists, downloads);

  downloads.setInUseCheck(function (id) {
    var current = player.current();
    return !!current && current.id === id;
  });

  ui.start();
  M.mediaSession = M.setupMediaSession(player, engine);

  // Offline files must be known before the last song is restored,
  // so a downloaded song resumes from this device and not from the network.
  downloads.init().then(function () {
    player.restore();                          // bring back the last song (paused)
    ui.refresh();
  });

  // Remember the position when the tab is hidden or closed.
  window.addEventListener('pagehide', player.saveSession);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') player.saveSession();
  });

  M.player = player;
})(globalThis.Meloop = globalThis.Meloop || {});
