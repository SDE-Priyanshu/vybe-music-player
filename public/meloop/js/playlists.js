/**
 * playlists.js — playlist data (create, delete, add/remove tracks), saved in localStorage.
 */
(function (M) {
  'use strict';

  M.createPlaylistStore = function (storage, defaults, tracksById) {
    var listeners = [];
    var saved = storage.get('playlists', null);

    // First run: start from the sample playlists. Afterwards the saved copy wins.
    var playlists = Array.isArray(saved) ? saved : JSON.parse(JSON.stringify(defaults));
    playlists.forEach(function (playlist) {
      playlist.trackIds = (playlist.trackIds || []).filter(function (id) { return !!tracksById[id]; });
    });

    function commit() {
      storage.set('playlists', playlists);
      listeners.forEach(function (fn) { fn(); });
    }

    function find(id) {
      for (var i = 0; i < playlists.length; i++) if (playlists[i].id === id) return playlists[i];
      return null;
    }

    return {
      onChange: function (fn) { listeners.push(fn); },
      all: function () { return playlists; },
      get: find,

      create: function (name) {
        var playlist = {
          id: 'pl-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
          name: name,
          description: 'Created by you',
          isDefault: false,
          trackIds: []
        };
        playlists.push(playlist);
        commit();
        return playlist;
      },

      remove: function (id) {
        playlists = playlists.filter(function (p) { return p.id !== id; });
        commit();
      },

      has: function (playlistId, trackId) {
        var playlist = find(playlistId);
        return !!playlist && playlist.trackIds.indexOf(trackId) !== -1;
      },

      addTrack: function (playlistId, trackId) {
        var playlist = find(playlistId);
        if (!playlist || playlist.trackIds.indexOf(trackId) !== -1) return false;
        playlist.trackIds.push(trackId);
        commit();
        return true;
      },

      removeTrack: function (playlistId, trackId) {
        var playlist = find(playlistId);
        if (!playlist) return false;
        var before = playlist.trackIds.length;
        playlist.trackIds = playlist.trackIds.filter(function (id) { return id !== trackId; });
        if (playlist.trackIds.length === before) return false;
        commit();
        return true;
      }
    };
  };
})(globalThis.Meloop = globalThis.Meloop || {});
