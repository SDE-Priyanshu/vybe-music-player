/**
 * audio-engine.js — the ONE HTML5 Audio element of the app.
 * It is created once at start-up and never recreated, so navigation and
 * UI updates can never interrupt or duplicate playback.
 * This file knows nothing about tracks, playlists or the DOM.
 */
(function (M) {
  'use strict';

  M.createAudioEngine = function () {
    var audio = new Audio();
    audio.preload = 'metadata';

    var listeners = {};
    var pendingStartTime = 0;

    function emit(name, payload) {
      (listeners[name] || []).forEach(function (fn) { fn(payload); });
    }

    /** Turn a MediaError into a friendly sentence. */
    function describeError() {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return 'You appear to be offline.';
      }
      var code = audio.error ? audio.error.code : 0;
      if (code === 2) return 'A network problem interrupted the download.';
      if (code === 3) return 'This audio file seems to be damaged.';
      if (code === 4) return 'The audio file is missing or not supported by this browser.';
      return 'The audio could not be loaded.';
    }

    audio.addEventListener('loadstart', function () { emit('buffering', true); });
    audio.addEventListener('waiting', function () { emit('buffering', true); });
    audio.addEventListener('canplay', function () { emit('buffering', false); });
    audio.addEventListener('playing', function () { emit('buffering', false); emit('playing'); });
    audio.addEventListener('loadedmetadata', function () {
      if (pendingStartTime > 0 && pendingStartTime < audio.duration) audio.currentTime = pendingStartTime;
      pendingStartTime = 0;
      emit('buffering', false);
      emit('duration', audio.duration);
    });
    audio.addEventListener('durationchange', function () { emit('duration', audio.duration); });
    audio.addEventListener('timeupdate', function () { emit('time', audio.currentTime); });
    audio.addEventListener('seeked', function () { emit('time', audio.currentTime); emit('seeked'); });
    audio.addEventListener('play', function () { emit('playstate', true); });
    audio.addEventListener('pause', function () { emit('playstate', false); });
    audio.addEventListener('ended', function () { emit('ended'); });
    audio.addEventListener('volumechange', function () { emit('volume', { volume: audio.volume, muted: audio.muted }); });
    audio.addEventListener('error', function () {
      emit('buffering', false);
      emit('error', describeError());
    });

    return {
      on: function (name, fn) { (listeners[name] = listeners[name] || []).push(fn); },

      /** Swap the source of the single audio element. `startAt` resumes from a saved position. */
      load: function (src, startAt) {
        pendingStartTime = startAt > 0 ? startAt : 0;
        audio.src = src;
        audio.load();
      },

      /** Start playback. Autoplay blocks are reported as 'blocked', never thrown. */
      play: function () {
        var promise = audio.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(function (error) {
            if (error && error.name === 'NotAllowedError') emit('blocked');
            // AbortError (source changed mid-request) and load failures are
            // handled by the next play() call and the 'error' event.
          });
        }
      },

      pause: function () { audio.pause(); },

      seek: function (seconds) {
        var duration = audio.duration;
        if (!isFinite(duration) || duration <= 0) { pendingStartTime = Math.max(0, seconds); return; }
        audio.currentTime = Math.min(Math.max(0, seconds), Math.max(0, duration - 0.05));
      },

      setVolume: function (value) { audio.volume = Math.min(1, Math.max(0, value)); },
      setMuted: function (muted) { audio.muted = !!muted; },

      get currentTime() { return audio.currentTime || 0; },
      get duration() { return isFinite(audio.duration) ? audio.duration : 0; },
      get paused() { return audio.paused; },
      get playbackRate() { return audio.playbackRate; },
      get hasSource() { return !!audio.getAttribute('src'); }
    };
  };
})(globalThis.Meloop = globalThis.Meloop || {});
