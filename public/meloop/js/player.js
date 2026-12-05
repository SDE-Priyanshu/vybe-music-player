/**
 * player.js — playback controller.
 * Owns the play queue, shuffle/repeat, volume, "recently played" and the
 * saved session. It drives the audio engine and announces changes through
 * events; it never touches the DOM (that is ui.js's job).
 *
 * Events: track, playstate, loading, time, duration, queue, modes, volume,
 *         recent, error, notice
 */
(function (M) {
  'use strict';

  var MAX_RECENT = 20;
  var REPEAT_ORDER = ['off', 'all', 'one'];

  M.createPlayer = function (engine, storage, tracksById) {
    var listeners = {};
    var prefs = storage.get('prefs', {});
    var state = {
      list: [],            // track ids in the order they will play
      original: [],        // the same ids in their un-shuffled order
      index: -1,           // position of the current track in `list`
      contextLabel: '',    // e.g. "Playlist · Deep Focus"
      shuffle: !!prefs.shuffle,
      repeat: REPEAT_ORDER.indexOf(prefs.repeat) !== -1 ? prefs.repeat : 'off',
      volume: typeof prefs.volume === 'number' ? prefs.volume : 0.8,
      muted: !!prefs.muted,
      isPlaying: false,
      isLoading: false,
      currentTime: 0,
      duration: 0,
      error: null
    };
    var recent = storage.get('recent', []).filter(function (id) { return !!tracksById[id]; });

    var wantsToPlay = false;      // the listener asked for sound (used for the loading spinner)
    var isBuffering = false;
    var failedInARow = 0;         // stops endless skipping when every file fails
    var skipTimer = null;
    var lastSessionSave = 0;

    function emit(name, payload) {
      (listeners[name] || []).forEach(function (fn) { fn(payload); });
    }

    function currentTrack() {
      return state.index >= 0 ? tracksById[state.list[state.index]] || null : null;
    }

    function savePrefs() {
      storage.set('prefs', { shuffle: state.shuffle, repeat: state.repeat, volume: state.volume, muted: state.muted });
    }

    function saveSession() {
      lastSessionSave = Date.now();
      storage.set('session', {
        list: state.list, original: state.original, index: state.index,
        contextLabel: state.contextLabel, time: state.currentTime
      });
    }

    function refreshLoading() {
      var loading = wantsToPlay && isBuffering;
      if (loading !== state.isLoading) { state.isLoading = loading; emit('loading', loading); }
    }

    /** Load the track at `index` into the single audio element. */
    function loadIndex(index, autoplay, startAt) {
      clearTimeout(skipTimer);
      state.index = index;
      var track = currentTrack();
      if (!track) return;
      state.error = null;
      state.currentTime = startAt || 0;
      state.duration = track.duration;
      wantsToPlay = !!autoplay;
      // Downloaded songs play from this device; everything else streams.
      var localUrl = M.downloads ? M.downloads.localUrl(track.id) : null;
      var unreachable = !localUrl && track.remote && typeof navigator !== 'undefined' && navigator.onLine === false;
      if (unreachable) engine.pause(); else engine.load(localUrl || track.src, startAt || 0);
      emit('track', track);
      emit('time', state.currentTime);
      emit('duration', state.duration);
      emit('queue');
      if (unreachable) handleFailure('This song isn\'t downloaded, so it needs an internet connection.');
      else if (autoplay) engine.play();
      saveSession();
    }

    function rememberAsRecent(id) {
      if (recent[0] === id) return;
      recent = [id].concat(recent.filter(function (other) { return other !== id; })).slice(0, MAX_RECENT);
      storage.set('recent', recent);
      emit('recent');
    }

    // ---------- audio engine events ----------

    engine.on('buffering', function (value) { isBuffering = value; refreshLoading(); });
    engine.on('playstate', function (playing) {
      state.isPlaying = playing;
      emit('playstate', playing);
    });
    engine.on('playing', function () {
      failedInARow = 0;
      var track = currentTrack();
      if (track) rememberAsRecent(track.id);
    });
    engine.on('time', function (seconds) {
      state.currentTime = seconds;
      emit('time', seconds);
      if (Date.now() - lastSessionSave > 5000) saveSession();
    });
    engine.on('duration', function (seconds) {
      if (isFinite(seconds) && seconds > 0) { state.duration = seconds; emit('duration', seconds); }
    });
    engine.on('seeked', function () { emit('seeked'); });
    engine.on('blocked', function () {
      wantsToPlay = false;
      refreshLoading();
      emit('notice', 'Your browser paused autoplay. Press play to start listening.');
    });

    // Autoplay: when a song finishes, move on according to the repeat mode.
    engine.on('ended', function () {
      var next = M.queue.nextIndex(state.index, state.list.length, state.repeat, true);
      if (next === -1) { wantsToPlay = false; refreshLoading(); return; }
      if (next === state.index) { engine.seek(0); engine.play(); return; }
      loadIndex(next, true);
    });

    // A file failed: tell the listener, then try the next song (but never loop forever).
    function handleFailure(message) {
      var failed = currentTrack();
      if (!failed) return;
      var shouldContinue = wantsToPlay;
      state.error = message;
      wantsToPlay = false;
      refreshLoading();
      failedInARow += 1;
      var next = M.queue.nextIndex(state.index, state.list.length, state.repeat === 'one' ? 'off' : state.repeat, false);
      var canSkip = shouldContinue && next !== -1 && next !== state.index && failedInARow < Math.min(3, state.list.length);
      emit('error', { track: failed, message: message, skipping: canSkip });
      if (canSkip) {
        skipTimer = setTimeout(function () {
          if (currentTrack() === failed) loadIndex(next, true);
        }, 1800);
      }
    }
    engine.on('error', handleFailure);

    // ---------- public API ----------

    var player = {
      state: state,
      on: function (name, fn) { (listeners[name] = listeners[name] || []).push(fn); },
      current: currentTrack,
      recentIds: function () { return recent.slice(); },

      clearRecent: function () {
        recent = [];
        storage.set('recent', recent);
        emit('recent');
      },

      /** Replace the queue with `ids` and start playing at `startId` (or the first / a random one). */
      playList: function (ids, startId, label) {
        ids = ids.filter(function (id) { return !!tracksById[id]; });
        if (!ids.length) return;
        if (!startId || ids.indexOf(startId) === -1) {
          startId = state.shuffle ? ids[Math.floor(Math.random() * ids.length)] : ids[0];
        }
        state.original = ids.slice();
        state.list = state.shuffle ? M.queue.shuffleKeepingCurrent(ids, startId) : ids.slice();
        state.contextLabel = label || '';
        failedInARow = 0;
        loadIndex(state.list.indexOf(startId), true);
      },

      togglePlay: function () {
        var track = currentTrack();
        if (!track) { player.playList(M.tracks.map(function (t) { return t.id; }), null, 'All songs'); return; }
        if (state.error) { loadIndex(state.index, true); return; }   // retry a failed file
        if (engine.paused) player.play(); else player.pause();
      },

      play: function () {
        if (!currentTrack()) { player.togglePlay(); return; }
        wantsToPlay = true;
        refreshLoading();
        engine.play();
      },

      pause: function () {
        wantsToPlay = false;
        refreshLoading();
        engine.pause();
        saveSession();
      },

      next: function () {
        if (!currentTrack()) return;
        var next = M.queue.nextIndex(state.index, state.list.length, state.repeat, false);
        if (next === -1) { emit('notice', 'You\'ve reached the end of the queue.'); return; }
        loadIndex(next, true);
      },

      /** Like most players: restart the song first, go back only near its start. */
      previous: function () {
        if (!currentTrack()) return;
        var previous = M.queue.previousIndex(state.index, state.list.length, state.repeat);
        if (state.currentTime > 3 || previous === state.index) { player.seek(0); return; }
        loadIndex(previous, true);
      },

      seek: function (seconds) {
        if (!currentTrack()) return;
        engine.seek(seconds);
        state.currentTime = seconds;
        emit('time', seconds);
      },

      setVolume: function (value) {
        state.volume = Math.min(1, Math.max(0, value));
        if (state.volume > 0 && state.muted) { state.muted = false; engine.setMuted(false); }
        engine.setVolume(state.volume);
        savePrefs();
        emit('volume');
      },

      toggleMute: function () {
        if (!state.muted && state.volume === 0) { player.setVolume(0.5); return; }
        state.muted = !state.muted;
        engine.setMuted(state.muted);
        savePrefs();
        emit('volume');
      },

      toggleShuffle: function () {
        state.shuffle = !state.shuffle;
        var track = currentTrack();
        if (track) {
          state.list = state.shuffle ? M.queue.shuffleKeepingCurrent(state.original, track.id) : state.original.slice();
          state.index = state.list.indexOf(track.id);
          saveSession();
        }
        savePrefs();
        emit('modes');
        emit('queue');
      },

      setShuffle: function (on) { if (state.shuffle !== !!on) player.toggleShuffle(); },

      /** off → repeat all → repeat one → off */
      cycleRepeat: function () {
        state.repeat = REPEAT_ORDER[(REPEAT_ORDER.indexOf(state.repeat) + 1) % REPEAT_ORDER.length];
        savePrefs();
        emit('modes');
      },

      /** Queue a track to play right after the current one. */
      playNext: function (id) {
        if (!tracksById[id]) return;
        if (!currentTrack()) { player.playList([id], id, 'Queue'); return; }
        var result = M.queue.insertAfter(state.list, state.index, id);
        state.list = result.ids;
        state.index = result.index;
        state.original = M.queue.insertAfter(state.original, state.original.indexOf(state.list[state.index]), id).ids;
        saveSession();
        emit('queue');
      },

      /** Add a track to the end of the queue. Returns false if it is already queued. */
      addToQueue: function (id) {
        if (!tracksById[id]) return false;
        if (!currentTrack()) { player.playList([id], id, 'Queue'); return true; }
        if (state.list.indexOf(id) !== -1) return false;
        state.list.push(id);
        state.original.push(id);
        saveSession();
        emit('queue');
        return true;
      },

      removeFromQueue: function (id) {
        var track = currentTrack();
        if (!track || track.id === id) return;
        state.list = state.list.filter(function (other) { return other !== id; });
        state.original = state.original.filter(function (other) { return other !== id; });
        state.index = state.list.indexOf(track.id);
        saveSession();
        emit('queue');
      },

      /** Drop everything that would play after the current track. */
      clearUpcoming: function () {
        var track = currentTrack();
        if (!track) return;
        var keep = state.list.slice(0, state.index + 1);
        state.list = keep;
        state.original = state.original.filter(function (id) { return keep.indexOf(id) !== -1; });
        saveSession();
        emit('queue');
      },

      /** Jump to a track that is already in the queue. */
      jumpTo: function (id) {
        var index = state.list.indexOf(id);
        if (index !== -1) loadIndex(index, true);
      },

      /** Upcoming track ids, in play order. */
      upcomingIds: function () { return state.list.slice(state.index + 1); },

      /** Bring back the last session (paused) so the listener can pick up where they left off. */
      restore: function () {
        engine.setVolume(state.volume);
        engine.setMuted(state.muted);
        var session = storage.get('session', null);
        if (!session || !Array.isArray(session.list)) return;
        var currentId = session.list[session.index];
        var list = session.list.filter(function (id) { return !!tracksById[id]; });
        if (!list.length || list.indexOf(currentId) === -1) return;
        state.list = list;
        state.original = (Array.isArray(session.original) ? session.original : list)
          .filter(function (id) { return list.indexOf(id) !== -1; });
        if (state.original.length !== list.length) state.original = list.slice();
        state.contextLabel = session.contextLabel || '';
        loadIndex(list.indexOf(currentId), false, typeof session.time === 'number' ? session.time : 0);
      },

      saveSession: saveSession
    };

    return player;
  };
})(globalThis.Meloop = globalThis.Meloop || {});
