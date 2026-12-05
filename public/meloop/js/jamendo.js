/**
 * jamendo.js — search the Jamendo catalogue of independent, legally shared music.
 * Uses only the official tracks endpoint: https://developer.jamendo.com/v3.0/tracks
 * Nothing here plays or stores audio; it only turns API results into Meloop tracks.
 */
(function (M) {
  'use strict';

  var currentRequest = null;

  function clientId() {
    return (M.config.jamendoClientId || M.storage.get('jamendo-client-id', '') || '').trim();
  }

  function titleCase(text) {
    return String(text).replace(/(^|[\s-])([a-z])/g, function (m, sep, ch) { return sep + ch.toUpperCase(); });
  }

  /**
   * Convert one Jamendo result into a Meloop track.
   * `downloadUrl` is set ONLY when Jamendo says the artist allows downloads
   * (audiodownload_allowed) — that field alone decides whether a Download
   * button is ever shown.
   */
  function toTrack(result) {
    if (!result || !result.id || !result.audio) return null;
    var tags = (result.musicinfo && result.musicinfo.tags) || {};
    var genre = (tags.genres && tags.genres[0]) || (tags.vartags && tags.vartags[0]) || '';
    var allowed = result.audiodownload_allowed === true && !!result.audiodownload;
    return {
      id: 'jm-' + result.id,
      remote: true,
      provider: 'jamendo',
      title: result.name || 'Untitled',
      artist: result.artist_name || 'Unknown artist',
      album: result.album_name || '',
      genre: genre ? titleCase(genre) : 'Jamendo',
      duration: Number(result.duration) || 0,
      src: result.audio,
      cover: result.image || result.album_image || 'assets/cover-fallback.svg',
      downloadUrl: allowed ? result.audiodownload : null,
      licenseUrl: result.license_ccurl || '',
      pageUrl: result.shareurl || result.shorturl || ''
    };
  }

  function fail(message, code) {
    var error = new Error(message);
    error.code = code;
    return error;
  }

  M.jamendo = {
    toTrack: toTrack,

    genres: ['pop', 'rock', 'electronic', 'hiphop', 'jazz', 'indie', 'lounge', 'chillout', 'ambient', 'classical', 'folk', 'metal', 'soundtrack'],
    moods: ['happy', 'relaxing', 'energetic', 'romantic', 'dreamy', 'melancholic', 'dark', 'upbeat'],
    suggestions: ['lofi', 'synthwave', 'piano', 'acoustic guitar', 'chill beats', 'summer', 'cinematic', 'night drive'],

    isConfigured: function () { return clientId().length > 0; },
    usesSavedId: function () { return !M.config.jamendoClientId && clientId().length > 0; },
    setClientId: function (value) { M.storage.set('jamendo-client-id', String(value || '').trim()); },

    /**
     * Search tracks. `query` matches title, artist, album and tags;
     * `genre` and `mood` narrow by tag. With nothing set, returns this week's popular tracks.
     * Resolves with an array of Meloop tracks; rejects with a friendly Error (code: auth | network | api).
     */
    search: function (options) {
      var id = clientId();
      if (!id) return Promise.reject(fail('Add your Jamendo client ID to search.', 'auth'));
      if (currentRequest) currentRequest.abort();
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      currentRequest = controller;

      var params = {
        client_id: id,
        format: 'json',
        limit: M.config.searchPageSize,
        include: 'musicinfo',
        audioformat: 'mp32',
        imagesize: 300
      };
      var query = (options.query || '').trim();
      var tags = [options.genre, options.mood].filter(Boolean);
      if (query) params.search = query; else params.order = 'popularity_week';
      if (tags.length) params.tags = tags.join('+');

      var url = M.config.jamendoApiBase + '/tracks/?' + Object.keys(params).map(function (key) {
        return key + '=' + encodeURIComponent(params[key]).replace(/%2B/g, '+');
      }).join('&');

      return fetch(url, controller ? { signal: controller.signal } : undefined)
        .then(function (response) {
          if (!response.ok) throw fail('Jamendo is not responding right now (error ' + response.status + '). Please try again.', 'api');
          return response.json();
        }, function (error) {
          if (error && error.name === 'AbortError') throw error;
          throw fail(navigator.onLine === false ? 'You\'re offline. Connect to the internet to search.' : 'Couldn\'t reach Jamendo. Check your connection and try again.', 'network');
        })
        .then(function (body) {
          var headers = (body && body.headers) || {};
          if (headers.status !== 'success') {
            if (headers.code === 5) throw fail('Jamendo didn\'t accept that client ID. Please check it and try again.', 'auth');
            throw fail(headers.error_message || 'Jamendo returned an error. Please try again.', 'api');
          }
          return (body.results || []).map(toTrack).filter(Boolean);
        });
    }
  };
})(globalThis.Meloop = globalThis.Meloop || {});
