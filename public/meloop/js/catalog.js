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
  var FIELDS = ['id', 'title', 'artist', 'album', 'genre', 'duration', 'src', 'cover', 'downloadUrl', 'remote', 'provider', 'licenseUrl', 'pageUrl'];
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

    /** Register a streamed track and keep its details across reloads. */
    remember: function (track) {
      var known = M.catalog.register(track);
      if (!known || !known.remote) return known;
      delete remembered[known.id];
      remembered[known.id] = toMeta(known);
      var ids = Object.keys(remembered);
      if (ids.length > MAX_REMEMBERED) delete remembered[ids[0]];
      M.storage.set('remote-tracks', remembered);
      return known;
    },

    /** Remember several tracks with a single save (e.g. a whole list of search results being played). */
    rememberAll: function (tracks) {
      tracks.forEach(function (track) {
        if (!track || !track.remote) return;
        delete remembered[track.id];
        remembered[track.id] = toMeta(track);
      });
      var ids = Object.keys(remembered);
      ids.slice(0, Math.max(0, ids.length - MAX_REMEMBERED)).forEach(function (id) { delete remembered[id]; });
      M.storage.set('remote-tracks', remembered);
    }
  };

  Object.keys(remembered).forEach(function (id) { M.catalog.register(remembered[id]); });
})(globalThis.Meloop = globalThis.Meloop || {});
