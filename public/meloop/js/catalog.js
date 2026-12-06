/**
 * catalog.js — the registry of every track Meloop knows about.
 * Bundled demo tracks come from data.js. Tracks found through Jamendo are
 * registered here when they are used (played, queued, added to a playlist,
 * downloaded) and their details are remembered in localStorage, so playlists,
 * history and the queue still make sense after a reload.
 */
(function (M) {
  'use strict';

  var MAX_REMEMBERED = 400;
  var FIELDS = ['id', 'title', 'artist', 'album', 'albumId', 'genre', 'duration', 'src', 'cover', 'downloadUrl', 'remote', 'provider', 'licenseUrl', 'pageUrl', 'pinned'];
  var remembered = M.storage.get('remote-tracks', {});

  /** Plain copy of a track that is safe to save (never a temporary blob: address). */
  function toMeta(track) {
    var meta = {};
    FIELDS.forEach(function (field) { if (track[field] !== undefined) meta[field] = track[field]; });
    if (track.coverRemote) meta.cover = track.coverRemote;
    return meta;
  }

  M.catalog = {
    toMeta: toMeta,

    /** Make a track known to the player. Returns the one shared object for that id. */
    register: function (track) {
      if (!track || !track.id) return null;
      if (!M.tracksById[track.id]) M.tracksById[track.id] = track;
      return M.tracksById[track.id];
    },

    /**
     * Register streamed tracks and keep their details across reloads.
     * `pin` marks tracks the listener chose to keep (e.g. added to a playlist):
     * pinned tracks are never dropped when the remembered list is trimmed.
     */
    remember: function (tracks, pin) {
      [].concat(tracks).forEach(function (track) {
        var known = M.catalog.register(track);
        if (!known || !known.remote) return;
        if (pin) known.pinned = true;
        delete remembered[known.id];            // re-insert so the newest are last
        remembered[known.id] = toMeta(known);
      });
      var ids = Object.keys(remembered);
      var extra = ids.length - MAX_REMEMBERED;
      for (var i = 0; i < ids.length && extra > 0; i++) {
        if (!remembered[ids[i]].pinned) { delete remembered[ids[i]]; extra -= 1; }
      }
      M.storage.set('remote-tracks', remembered);
    }
  };

  Object.keys(remembered).forEach(function (id) { M.catalog.register(remembered[id]); });
})(globalThis.Meloop = globalThis.Meloop || {});
