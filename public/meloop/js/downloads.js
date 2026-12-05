/**
 * downloads.js — the offline library.
 * Saves authorised audio files (and their artwork) as Blobs in IndexedDB,
 * together with title / artist / duration, so they play with no connection
 * and without the original streaming address.
 *
 * Events: change (list changed), progress ({ id })
 */
(function (M) {
  'use strict';

  var DB_NAME = 'meloop-offline';
  var STORE = 'tracks';

  M.createDownloads = function (catalog) {
    var supported = typeof indexedDB !== 'undefined';
    var dbPromise = null;
    var items = {};       // id -> { meta, size, savedAt, audioUrl, coverUrl }
    var active = {};      // id -> { fraction (0..1 or null), controller }
    var listeners = {};
    var isInUse = function () { return false; };

    function emit(name, payload) {
      (listeners[name] || []).forEach(function (fn) { fn(payload); });
    }

    function openDb() {
      if (!dbPromise) {
        dbPromise = new Promise(function (resolve, reject) {
          var request = indexedDB.open(DB_NAME, 1);
          request.onupgradeneeded = function () { request.result.createObjectStore(STORE, { keyPath: 'id' }); };
          request.onsuccess = function () { resolve(request.result); };
          request.onerror = function () { reject(request.error); };
        });
      }
      return dbPromise;
    }

    /** Run one IndexedDB request and resolve with its result. */
    function run(mode, work) {
      return openDb().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(STORE, mode);
          var request = work(tx.objectStore(STORE));
          tx.oncomplete = function () { resolve(request ? request.result : undefined); };
          tx.onerror = tx.onabort = function () { reject(tx.error || new Error('Storage error')); };
        });
      });
    }

    /** Make a saved record playable: local addresses for audio and artwork. */
    function adopt(record) {
      var track = catalog.register(record.meta);
      var coverUrl = record.cover ? URL.createObjectURL(record.cover) : null;
      if (coverUrl && track.remote) {
        track.coverRemote = record.meta.cover;
        track.cover = coverUrl;
      }
      items[record.id] = {
        track: track,
        size: record.size || (record.audio ? record.audio.size : 0),
        savedAt: record.savedAt || 0,
        audioUrl: URL.createObjectURL(record.audio),
        coverUrl: coverUrl
      };
    }

    function friendly(error) {
      if (error && error.name === 'AbortError') return 'Download cancelled.';
      if (error && error.name === 'QuotaExceededError') return 'There isn\'t enough storage space on this device.';
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You\'re offline. Connect to the internet to download.';
      return (error && error.friendly) || 'The download didn\'t finish. Please try again.';
    }

    return {
      supported: supported,
      on: function (name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
      /** Lets the player say which song is in use so its file is not pulled away mid-play. */
      setInUseCheck: function (fn) { isInUse = fn; },

      /** Load everything saved earlier. Never rejects. */
      init: function () {
        if (!supported) return Promise.resolve();
        return run('readonly', function (store) { return store.getAll(); })
          .then(function (records) { (records || []).forEach(adopt); emit('change'); })
          .catch(function () { supported = false; });
      },

      isDownloaded: function (id) { return !!items[id]; },
      isDownloading: function (id) { return !!active[id]; },
      /** 0..1 while downloading, or null when the size is unknown. */
      progressOf: function (id) { return active[id] ? active[id].fraction : null; },
      /** Local address of a downloaded song's audio, or null. */
      localUrl: function (id) { return items[id] ? items[id].audioUrl : null; },
      sizeOf: function (id) { return items[id] ? items[id].size : 0; },

      /** Downloaded tracks, newest first. */
      list: function () {
        return Object.keys(items)
          .sort(function (a, b) { return items[b].savedAt - items[a].savedAt; })
          .map(function (id) { return items[id].track; });
      },

      totalBytes: function () {
        return Object.keys(items).reduce(function (sum, id) { return sum + items[id].size; }, 0);
      },

      /** Browser's storage estimate ({ usage, quota } in bytes) or null where unsupported. */
      estimate: function () {
        if (typeof navigator === 'undefined' || !navigator.storage || !navigator.storage.estimate) return Promise.resolve(null);
        return navigator.storage.estimate().catch(function () { return null; });
      },

      /**
       * Download one track for offline listening.
       * Resolves true when saved, false when it was already saved or in progress
       * (no duplicate downloads). Rejects with an Error whose message is user-friendly.
       */
      start: function (track) {
        if (!supported) return Promise.reject(new Error('This browser can\'t store music for offline listening.'));
        if (!track || !track.downloadUrl) return Promise.reject(new Error('This song isn\'t available for download.'));
        if (items[track.id] || active[track.id]) return Promise.resolve(false);

        var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        active[track.id] = { fraction: 0, controller: controller };
        emit('progress', { id: track.id });

        var meta = catalog.toMeta(track);

        return fetch(track.downloadUrl, controller ? { signal: controller.signal } : undefined)
          .then(function (response) {
            if (!response.ok) { var e = new Error('HTTP ' + response.status); e.friendly = 'The music provider refused this download (error ' + response.status + ').'; throw e; }
            var total = Number(response.headers.get('Content-Length')) || 0;
            if (!response.body || !response.body.getReader) return response.blob();
            var reader = response.body.getReader();
            var chunks = [];
            var received = 0;
            function pump() {
              return reader.read().then(function (step) {
                if (step.done) return new Blob(chunks, { type: 'audio/mpeg' });
                chunks.push(step.value);
                received += step.value.length;
                if (active[track.id]) {
                  active[track.id].fraction = total ? Math.min(1, received / total) : null;
                  emit('progress', { id: track.id });
                }
                return pump();
              });
            }
            return pump();
          })
          .then(function (audio) {
            if (!audio.size) { var e = new Error('empty'); e.friendly = 'The downloaded file was empty.'; throw e; }
            if (audio.type !== 'audio/mpeg') audio = audio.slice(0, audio.size, 'audio/mpeg');
            // Artwork is a nice-to-have: a failure here must not lose the song.
            return fetch(meta.cover).then(function (r) { return r.ok ? r.blob() : null; }).catch(function () { return null; })
              .then(function (cover) {
                var record = { id: track.id, meta: meta, audio: audio, cover: cover, size: audio.size, savedAt: Date.now() };
                return run('readwrite', function (store) { return store.put(record); }).then(function () { return record; });
              });
          })
          .then(function (record) {
            delete active[track.id];
            adopt(record);
            if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
            emit('change');
            return true;
          })
          .catch(function (error) {
            delete active[track.id];
            emit('progress', { id: track.id });
            throw new Error(friendly(error));
          });
      },

      /** Stop a download that is in progress. */
      cancel: function (id) {
        if (active[id] && active[id].controller) active[id].controller.abort();
      },

      /** Delete a downloaded song from this device. */
      remove: function (id) {
        var item = items[id];
        if (!item) return Promise.resolve(false);
        return run('readwrite', function (store) { return store.delete(id); }).then(function () {
          delete items[id];
          if (item.track.coverRemote) { item.track.cover = item.track.coverRemote; delete item.track.coverRemote; }
          if (!isInUse(id)) {
            URL.revokeObjectURL(item.audioUrl);
            if (item.coverUrl) URL.revokeObjectURL(item.coverUrl);
          }
          emit('change');
          return true;
        });
      }
    };
  };
})(globalThis.Meloop = globalThis.Meloop || {});
