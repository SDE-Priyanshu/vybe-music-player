/**
 * media-session.js — lock-screen / notification / headset controls.
 * Uses the Media Session API where the browser has it and quietly does
 * nothing where it does not. Every call is guarded because support for
 * individual actions differs between browsers.
 */
(function (M) {
  'use strict';

  M.setupMediaSession = function (player, engine) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return { supported: false };
    }
    var session = navigator.mediaSession;

    function absoluteUrl(path) {
      try { return new URL(path, document.baseURI).href; } catch (error) { return path; }
    }

    /** Show title, artist and artwork on the lock screen / notification. */
    function updateMetadata(track) {
      if (!track || typeof MediaMetadata === 'undefined') return;
      var album = M.albums.filter(function (a) { return a.id === track.albumId; })[0];
      var art = absoluteUrl(track.cover);
      try {
        session.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: album ? album.title : 'Meloop',
          artwork: [96, 192, 256, 512].map(function (size) {
            return { src: art, sizes: size + 'x' + size, type: 'image/jpeg' };
          })
        });
      } catch (error) { /* metadata is optional */ }
    }

    /** Keep the system scrubber in sync (not supported everywhere). */
    function updatePosition() {
      if (typeof session.setPositionState !== 'function') return;
      var duration = engine.duration;
      if (!duration) return;
      try {
        session.setPositionState({
          duration: duration,
          playbackRate: engine.playbackRate || 1,
          position: Math.min(engine.currentTime, duration)
        });
      } catch (error) { /* ignore invalid or unsupported state */ }
    }

    /** Register one action; unsupported actions throw, which we swallow. */
    function handle(action, handler) {
      try { session.setActionHandler(action, handler); } catch (error) { /* not supported here */ }
    }

    handle('play', function () { player.play(); });
    handle('pause', function () { player.pause(); });
    handle('stop', function () { player.pause(); });
    handle('nexttrack', function () { player.next(); });
    handle('previoustrack', function () { player.previous(); });
    handle('seekto', function (details) {
      if (details && typeof details.seekTime === 'number') player.seek(details.seekTime);
    });
    handle('seekbackward', function (details) {
      player.seek(Math.max(0, engine.currentTime - ((details && details.seekOffset) || 10)));
    });
    handle('seekforward', function (details) {
      player.seek(Math.min(engine.duration, engine.currentTime + ((details && details.seekOffset) || 10)));
    });

    player.on('track', updateMetadata);
    player.on('playstate', function (playing) {
      try { session.playbackState = playing ? 'playing' : 'paused'; } catch (error) { /* optional */ }
      updatePosition();
    });
    player.on('duration', updatePosition);
    player.on('seeked', updatePosition);

    updateMetadata(player.current());
    return { supported: true };
  };
})(globalThis.Meloop = globalThis.Meloop || {});
