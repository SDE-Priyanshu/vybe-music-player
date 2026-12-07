/**
 * ui.js — everything the listener sees and touches.
 * Renders screens, reacts to clicks, and keeps the player bar, Now Playing
 * screen and queue in sync with player.js events. It never creates audio.
 */
(function (M) {
  'use strict';

  M.createUI = function (player, playlists, downloads) {
    var icons = M.icons;
    var views = M.views;
    var formatTime = M.format.time;

    var viewEl = document.getElementById('view');
    var nowPlayingEl = document.getElementById('now-playing');
    var queueEl = document.getElementById('queue-panel');
    var queueBodyEl = document.getElementById('queue-body');
    var queueScrimEl = document.getElementById('queue-scrim');
    var modalRoot = document.getElementById('modal-root');
    var toastsEl = document.getElementById('toasts');

    var ROUTES = ['home', 'discover', 'library', 'playlists', 'playlist', 'album', 'recent', 'downloads'];
    var route = { name: 'home', id: null };
    // Discover page state. `tracks` holds the latest results from Jamendo.
    var discover = { query: '', genre: '', mood: '', onlyDownloadable: false, status: 'idle', error: '', tracks: [], label: '' };
    var searchTimer = null;
    var searchToken = 0;          // ignores answers that arrive after a newer search started
    var isSeeking = false;          // true while the listener drags a progress bar
    var modalOpener = null;

    function all(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }
    function bound(name) { return all('[data-bind="' + name + '"]'); }

    // ---------- helpers ----------

    function toast(message, kind) {
      var el = document.createElement('div');
      el.className = 'toast' + (kind ? ' toast--' + kind : '');
      el.textContent = message;
      while (toastsEl.children.length >= 2) toastsEl.firstChild.remove();   // never pile up messages
      toastsEl.appendChild(el);
      setTimeout(function () { el.classList.add('is-leaving'); }, 3200);
      setTimeout(function () { el.remove(); }, 3600);
    }

    /** Songs already on this device (bundled or downloaded) that match the Discover search. */
    function localMatches() {
      var query = discover.query.trim().toLowerCase();
      // Only when the listener is looking for something; bundled songs carry no mood information.
      if (discover.mood || (!query && !discover.genre)) return [];
      var pool = M.tracks.concat(downloads.list().filter(function (t) { return M.tracks.indexOf(t) === -1; }));
      return pool.filter(function (track) {
        var matchesGenre = !discover.genre || String(track.genre).toLowerCase().replace(/[^a-z]/g, '') === discover.genre;
        var text = (track.title + ' ' + track.artist + ' ' + (track.album || '') + ' ' + track.genre).toLowerCase();
        return matchesGenre && (!query || text.indexOf(query) !== -1);
      });
    }

    /** Online results as currently shown (after the "Downloadable only" switch). */
    function shownResults() {
      return discover.onlyDownloadable ? discover.tracks.filter(function (t) { return !!t.downloadUrl; }) : discover.tracks;
    }

    function searchTerms() {
      var query = discover.query.trim();
      if (query) return '“' + query + '”';
      var tags = [discover.genre, discover.mood].filter(Boolean);
      return tags.length ? tags.join(' + ') : '';
    }

    function resultsModel() {
      var status = !M.jamendo.isConfigured() ? 'setup' : (navigator.onLine === false ? 'offline' : discover.status);
      return {
        status: status, error: discover.error, tracks: shownResults(), label: discover.label,
        filtered: discover.onlyDownloadable && discover.tracks.length > 0,
        canResetId: M.jamendo.usesSavedId()
      };
    }

    function renderLocalMatches() {
      var el = document.getElementById('discover-local');
      if (el) { el.innerHTML = views.discoverLocal(localMatches()); highlightCurrent(); syncDownloads(); }
    }

    function renderResults() {
      var el = document.getElementById('discover-results');
      if (el) { el.innerHTML = views.discoverResults(resultsModel()); highlightCurrent(); syncDownloads(); }
    }

    /** Ask Jamendo for songs matching the current search box and filters. */
    function runSearch() {
      clearTimeout(searchTimer);
      if (!M.jamendo.isConfigured() || navigator.onLine === false) { renderResults(); return; }
      var token = ++searchToken;
      discover.status = 'loading';
      discover.error = '';
      renderResults();
      M.jamendo.search({ query: discover.query, genre: discover.genre, mood: discover.mood }).then(function (tracks) {
        if (token !== searchToken) return;
        discover.tracks = tracks.map(function (track) { return M.catalog.register(track); });
        var terms = searchTerms();
        discover.label = discover.query.trim() ? 'Results for ' + terms : (terms ? 'Popular in ' + terms : 'Popular this week');
        discover.status = 'ready';
        renderResults();
      }).catch(function (error) {
        if (token !== searchToken || (error && error.name === 'AbortError')) return;
        discover.tracks = [];
        discover.error = (error && error.message) || 'Something went wrong. Please try again.';
        // A rejected ID typed in the browser is forgotten so the setup card comes back.
        if (error && error.code === 'auth' && M.jamendo.usesSavedId()) { M.jamendo.setClientId(''); discover.status = 'idle'; }
        else discover.status = 'error';
        renderResults();
      });
    }

    function rememberSearch(query) {
      query = query.trim();
      if (query.length < 2) return;
      var list = M.storage.get('searches', []).filter(function (q) { return q.toLowerCase() !== query.toLowerCase(); });
      M.storage.set('searches', [query].concat(list).slice(0, 6));
    }

    /** Turn a `data-ctx` value into the list of songs it stands for. */
    function resolveContext(ctx) {
      var parts = (ctx || 'all').split(':');
      var kind = parts[0];
      var id = parts.slice(1).join(':');
      if (kind === 'popular') return { ids: M.popularIds.slice(), label: 'Popular tracks' };
      if (kind === 'recent') return { ids: player.recentIds(), label: 'Recently played' };
      if (kind === 'discover') return { ids: localMatches().map(function (t) { return t.id; }), label: 'Discover' };
      if (kind === 'jamendo') return { ids: shownResults().map(function (t) { return t.id; }), label: 'Jamendo · ' + (searchTerms() || 'Popular this week') };
      if (kind === 'downloads') return { ids: downloads.list().map(function (t) { return t.id; }), label: 'Downloads' };
      if (kind === 'album') {
        var album = M.albums.filter(function (a) { return a.id === id; })[0];
        if (album) return { ids: album.trackIds.slice(), label: 'Album · ' + album.title };
      }
      if (kind === 'playlist') {
        var playlist = playlists.get(id);
        if (playlist) return { ids: playlist.trackIds.slice(), label: 'Playlist · ' + playlist.name };
      }
      return { ids: M.tracks.map(function (t) { return t.id; }), label: 'All songs' };
    }

    // ---------- routing (plain hash links, so the Back button works normally) ----------

    function parseHash() {
      var parts = location.hash.replace(/^#\/?/, '').split('/');
      var name = parts[0] || 'home';
      if (ROUTES.indexOf(name) === -1) name = 'home';
      return { name: name, id: parts[1] ? decodeURIComponent(parts[1]) : null };
    }

    function renderView() {
      var html;
      if (route.name === 'playlist') html = views.playlist({ playlist: playlists.get(route.id) });
      else if (route.name === 'album') html = views.album({ album: M.albums.filter(function (a) { return a.id === route.id; })[0] });
      else if (route.name === 'discover') html = views.discover({ discover: discover, recentSearches: M.storage.get('searches', []), local: localMatches(), results: resultsModel() });
      else if (route.name === 'downloads') html = views.downloads({ downloads: downloads.list(), bytes: downloads.totalBytes(), supported: downloads.supported, sizeOf: downloads.sizeOf });
      else if (route.name === 'recent') html = views.recent({ recentIds: player.recentIds() });
      else if (route.name === 'library') html = views.library({ playlists: playlists.all(), downloads: downloads.list(), downloadBytes: downloads.totalBytes(), recentCount: player.recentIds().length });
      else if (route.name === 'playlists') html = views.playlists({ playlists: playlists.all() });
      else html = views.home({ recentIds: player.recentIds(), playlists: playlists.all(), downloads: downloads.list() });
      viewEl.innerHTML = html;
      highlightCurrent();
      syncDownloads();
      if (route.name === 'downloads') syncStorage();
    }

    /** Re-render the current screen without losing the scroll position. */
    function rerenderInPlace() {
      var scroll = viewEl.scrollTop;
      renderView();
      viewEl.scrollTop = scroll;
    }

    function onRouteChange() {
      route = parseHash();
      var navName = route.name === 'playlist' ? 'playlists' : (route.name === 'album' ? 'library' : route.name);
      all('[data-nav]').forEach(function (link) {
        if (link.getAttribute('data-nav') === navName) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      renderView();
      viewEl.scrollTop = 0;
      renderSidebarPlaylists();
      // First visit to Discover: show what is popular right now.
      if (route.name === 'discover' && discover.status === 'idle') runSearch();
    }

    function renderSidebarPlaylists() {
      var list = document.getElementById('sidebar-playlists');
      list.innerHTML = playlists.all().map(function (playlist) {
        var active = route.name === 'playlist' && route.id === playlist.id;
        return '<li><a href="#/playlist/' + encodeURIComponent(playlist.id) + '"' + (active ? ' aria-current="page"' : '') + '>' + M.format.esc(playlist.name) + '</a></li>';
      }).join('');
    }

    // ---------- keeping the player UI in sync ----------

    /** Mark the song that is playing wherever it appears on screen. */
    function highlightCurrent() {
      var track = player.current();
      all('[data-track]').forEach(function (el) {
        var isCurrent = !!track && el.getAttribute('data-track') === track.id;
        el.classList.toggle('is-current', isCurrent);
        el.classList.toggle('is-playing', isCurrent && player.state.isPlaying);
      });
    }

    /**
     * Download buttons and "saved offline" marks. Each button shows one of:
     * download · progress (tap to cancel) · downloaded.
     */
    function syncDownloads() {
      all('[data-download-id]').forEach(function (button) {
        var id = button.getAttribute('data-download-id');
        var title = button.getAttribute('data-title');
        var done = downloads.isDownloaded(id);
        var busy = !done && downloads.isDownloading(id);
        var fraction = busy ? downloads.progressOf(id) : null;
        var percent = fraction === null ? null : Math.round(fraction * 100);
        var state = (done ? 'done' : busy ? 'busy' : 'idle') + ':' + percent;
        if (button.getAttribute('data-state') === state) return;
        button.setAttribute('data-state', state);
        button.classList.toggle('is-done', done);
        button.classList.toggle('is-busy', busy);
        button.style.setProperty('--p', percent === null ? 0 : percent);
        button.innerHTML = done ? icons.downloaded : busy ? (percent === null ? icons.spinner : '<span class="dl-btn__pct">' + percent + '</span>') : icons.download;
        button.setAttribute('aria-label', done ? title + ' is downloaded'
          : busy ? 'Cancel download of ' + title + (percent === null ? '' : ' (' + percent + '%)')
          : 'Download ' + title);
      });
      all('[data-track]').forEach(function (el) {
        el.classList.toggle('is-offline-ready', downloads.isDownloaded(el.getAttribute('data-track')));
      });
    }

    /** "12 MB used by downloads · 1.2 GB of 60 GB used on this device" where the browser reports it. */
    function syncStorage() {
      downloads.estimate().then(function (estimate) {
        var el = document.getElementById('storage-usage');
        if (!el) return;
        var text = M.format.bytes(downloads.totalBytes()) + ' used by downloads';
        if (estimate && estimate.quota) text += ' · ' + M.format.bytes(estimate.usage || 0) + ' of ' + M.format.bytes(estimate.quota) + ' browser storage in use';
        el.textContent = text;
      });
    }

    /** Online / offline indicator. */
    function syncNet(announce) {
      var offline = navigator.onLine === false;
      document.body.classList.toggle('is-offline', offline);
      bound('net').forEach(function (el) { el.classList.toggle('is-offline', offline); });
      bound('net-text').forEach(function (el) { el.textContent = offline ? 'Offline' : 'Online'; });
      if (!announce) return;
      toast(offline ? 'You\'re offline. Downloaded songs still play.' : 'Back online');
      if (route.name === 'discover') { if (offline || discover.status === 'ready') renderResults(); else runSearch(); }
    }

    function startDownload(id) {
      var track = M.tracksById[id];
      if (!track) return;
      if (downloads.isDownloaded(id)) { toast('“' + track.title + '” is already in your downloads'); return; }
      if (downloads.isDownloading(id)) { downloads.cancel(id); return; }
      M.catalog.remember(track, true);
      toast('Downloading “' + track.title + '”…');
      downloads.start(track).then(function (saved) {
        if (saved) toast('Downloaded “' + track.title + '”. It now plays offline.');
      }).catch(function (error) {
        if (error.message === 'Download cancelled.') toast('Download cancelled');
        else toast('Couldn\'t download “' + track.title + '”. ' + error.message, 'error');
      });
    }

    function syncTrack() {
      var track = player.current();
      bound('title').forEach(function (el) { el.textContent = track ? track.title : 'Nothing playing yet'; });
      bound('artist').forEach(function (el) { el.textContent = track ? track.artist : 'Pick a song to start listening'; });
      bound('cover').forEach(function (el) { el.src = track ? track.cover : 'assets/icons/logo-192.png'; el.alt = track ? 'Artwork for ' + track.title : ''; });
      bound('context').forEach(function (el) { el.textContent = player.state.contextLabel || 'Meloop'; });
      bound('np-backdrop').forEach(function (el) { el.style.backgroundImage = track ? 'url("' + track.cover + '")' : 'none'; });
      document.title = track ? track.title + ' · ' + track.artist + ' — Meloop' : 'Meloop — Music Discovery & Offline Player';
      highlightCurrent();
    }

    function syncPlayState() {
      var playing = player.state.isPlaying;
      var loading = player.state.isLoading;
      bound('play-btn').forEach(function (button) {
        button.setAttribute('aria-label', playing ? 'Pause' : 'Play');
        button.classList.toggle('is-loading', loading);
      });
      bound('play-icon').forEach(function (el) { el.innerHTML = loading ? icons.spinner : (playing ? icons.pause : icons.play); });
      document.body.classList.toggle('is-playing', playing);
      highlightCurrent();
    }

    function setRange(input, fraction) {
      var max = Number(input.max);
      input.value = String(Math.round(fraction * max));
      input.style.setProperty('--fill', (fraction * 100).toFixed(2) + '%');
    }

    function syncTime() {
      var duration = player.state.duration;
      var time = Math.min(player.state.currentTime, duration || player.state.currentTime);
      var fraction = duration > 0 ? Math.min(1, time / duration) : 0;
      bound('time-total').forEach(function (el) { el.textContent = formatTime(duration); });
      bound('progress-line').forEach(function (el) { el.style.width = (fraction * 100).toFixed(2) + '%'; });
      if (isSeeking) return;      // don't fight the listener's finger
      bound('time-current').forEach(function (el) { el.textContent = formatTime(time); });
      bound('seek').forEach(function (input) {
        setRange(input, fraction);
        input.setAttribute('aria-valuetext', formatTime(time) + ' of ' + formatTime(duration));
      });
    }

    function syncModes() {
      var repeat = player.state.repeat;
      bound('shuffle-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(player.state.shuffle));
        button.classList.toggle('is-active', player.state.shuffle);
      });
      bound('repeat-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(repeat !== 'off'));
        button.setAttribute('aria-label', 'Repeat: ' + repeat);
        button.classList.toggle('is-active', repeat !== 'off');
      });
      bound('repeat-icon').forEach(function (el) { el.innerHTML = repeat === 'one' ? icons.repeatOne : icons.repeat; });
    }

    function syncVolume() {
      var muted = player.state.muted || player.state.volume === 0;
      var shown = player.state.muted ? 0 : player.state.volume;
      bound('volume').forEach(function (input) { setRange(input, shown); });
      bound('mute-btn').forEach(function (button) { button.setAttribute('aria-label', muted ? 'Unmute' : 'Mute'); });
      bound('volume-icon').forEach(function (el) {
        el.innerHTML = muted ? icons.mute : (player.state.volume < 0.5 ? icons.volumeLow : icons.volume);
      });
    }

    // ---------- Now Playing screen, queue panel, modal ----------

    function setNowPlayingOpen(open) {
      nowPlayingEl.classList.toggle('is-open', open);
      nowPlayingEl.inert = !open;
      if (open) nowPlayingEl.querySelector('[data-action="close-np"]').focus();
    }

    function renderQueue() {
      if (!queueEl.classList.contains('is-open')) return;
      var upcoming = player.upcomingIds().map(function (id) { return M.tracksById[id]; }).filter(Boolean);
      queueBodyEl.innerHTML = views.queue(player.current(), upcoming, player.state.repeat);
      highlightCurrent();
      syncDownloads();
    }

    function setQueueOpen(open) {
      queueEl.classList.toggle('is-open', open);
      queueEl.inert = !open;
      queueScrimEl.hidden = !open;
      bound('queue-btn').forEach(function (button) {
        button.setAttribute('aria-pressed', String(open));
        button.classList.toggle('is-active', open);
      });
      if (open) { renderQueue(); queueEl.querySelector('[data-action="close-queue"]').focus(); }
    }

    function openModal(html) {
      if (!modalRoot.firstChild) modalOpener = document.activeElement;
      modalRoot.innerHTML = '<div class="modal-scrim" data-action="close-modal"></div>' +
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' + html + '</div>';
      var focusTarget = modalRoot.querySelector('input, .menu__item, .btn');
      if (focusTarget) focusTarget.focus();
    }

    function closeModal() {
      if (!modalRoot.firstChild) return;
      modalRoot.innerHTML = '';
      if (modalOpener && document.contains(modalOpener)) modalOpener.focus();
      modalOpener = null;
    }

    function openTrackMenu(trackId) {
      var track = M.tracksById[trackId];
      if (track) openModal(views.trackMenu(track, playlists.all(), playlists.has, { downloaded: downloads.isDownloaded(track.id), downloading: downloads.isDownloading(track.id) }));
    }

    // ---------- actions (one handler per data-action) ----------

    var actions = {
      'toggle-play': function () { player.togglePlay(); },
      'next': function () { player.next(); },
      'prev': function () { player.previous(); },
      'shuffle': function () {
        player.toggleShuffle();
        toast(player.state.shuffle ? 'Shuffle on' : 'Shuffle off');
      },
      'repeat': function () {
        player.cycleRepeat();
        toast({ off: 'Repeat off', all: 'Repeating the whole queue', one: 'Repeating this song' }[player.state.repeat]);
      },
      'mute': function () { player.toggleMute(); },
      'open-np': function () { setNowPlayingOpen(true); },
      'close-np': function () { setNowPlayingOpen(false); },
      'toggle-queue': function () { setQueueOpen(!queueEl.classList.contains('is-open')); },
      'close-queue': function () { setQueueOpen(false); },
      'close-modal': closeModal,

      'play-track': function (el) {
        var id = el.getAttribute('data-track-id');
        var ctx = el.getAttribute('data-ctx');
        if (ctx === 'queue') { player.jumpTo(id); return; }
        var context = resolveContext(ctx);
        // Songs found online are remembered so the queue and history survive a reload.
        if (ctx === 'jamendo') M.catalog.remember(shownResults());
        var current = player.current();
        // Tapping the song that is already playing from the same list toggles play/pause.
        if (current && current.id === id && player.state.contextLabel === context.label && !player.state.error) {
          player.togglePlay();
          return;
        }
        player.playList(context.ids, id, context.label);
      },

      'play-ctx': function (el) {
        var context = resolveContext(el.getAttribute('data-ctx'));
        if (!context.ids.length) { toast('There are no songs here yet.'); return; }
        if (player.current() && player.state.contextLabel === context.label && !player.state.error) { player.togglePlay(); return; }
        player.playList(context.ids, null, context.label);
      },

      'shuffle-ctx': function (el) {
        var context = resolveContext(el.getAttribute('data-ctx'));
        if (!context.ids.length) { toast('There are no songs here yet.'); return; }
        player.setShuffle(true);
        player.playList(context.ids, null, context.label);
      },

      'track-menu': function (el) { openTrackMenu(el.getAttribute('data-track-id')); },
      'current-menu': function () {
        var track = player.current();
        if (track) openTrackMenu(track.id); else toast('Play a song first.');
      },

      'play-next': function (el) {
        var track = M.tracksById[el.getAttribute('data-track-id')];
        M.catalog.remember(track);
        player.playNext(track.id);
        closeModal();
        toast('“' + track.title + '” will play next');
      },

      'add-queue': function (el) {
        var track = M.tracksById[el.getAttribute('data-track-id')];
        M.catalog.remember(track);
        var added = player.addToQueue(track.id);
        closeModal();
        toast(added ? 'Added “' + track.title + '” to the queue' : '“' + track.title + '” is already in the queue');
      },

      'queue-remove': function (el) { player.removeFromQueue(el.getAttribute('data-track-id')); },
      'clear-upcoming': function () { player.clearUpcoming(); },

      'toggle-in-playlist': function (el) {
        var playlistId = el.getAttribute('data-playlist-id');
        var trackId = el.getAttribute('data-track-id');
        var playlist = playlists.get(playlistId);
        if (playlists.has(playlistId, trackId)) {
          playlists.removeTrack(playlistId, trackId);
          toast('Removed from ' + playlist.name);
        } else {
          M.catalog.remember(M.tracksById[trackId], true);
          playlists.addTrack(playlistId, trackId);
          toast('Added to ' + playlist.name);
        }
        openTrackMenu(trackId);   // refresh the tick marks
      },

      'add-to-playlist': function (el) {
        var playlist = playlists.get(el.getAttribute('data-playlist-id'));
        if (playlist && playlists.addTrack(playlist.id, el.getAttribute('data-track-id'))) toast('Added to ' + playlist.name);
      },

      'remove-from-playlist': function (el) {
        var playlist = playlists.get(el.getAttribute('data-playlist-id'));
        if (playlist && playlists.removeTrack(playlist.id, el.getAttribute('data-track-id'))) toast('Removed from ' + playlist.name);
      },

      'new-playlist': function (el) { openModal(views.newPlaylistForm(el.getAttribute('data-track-id'))); },

      'delete-playlist': function (el) {
        var playlist = playlists.get(el.getAttribute('data-playlist-id'));
        if (playlist) openModal(views.confirmDelete(playlist));
      },

      'confirm-delete-playlist': function (el) {
        var playlist = playlists.get(el.getAttribute('data-playlist-id'));
        closeModal();
        if (!playlist) return;
        playlists.remove(playlist.id);
        toast('Deleted “' + playlist.name + '”');
        location.hash = '#/playlists';
      },

      'clear-recent': function () { player.clearRecent(); toast('Listening history cleared'); },

      // ----- Discover -----
      'set-genre': function (el) {
        var value = el.getAttribute('data-value');
        discover.genre = discover.genre === value ? '' : value;
        rerenderInPlace();
        runSearch();
      },
      'set-mood': function (el) {
        var value = el.getAttribute('data-value');
        discover.mood = discover.mood === value ? '' : value;
        rerenderInPlace();
        runSearch();
      },
      'toggle-downloadable': function () {
        discover.onlyDownloadable = !discover.onlyDownloadable;
        rerenderInPlace();
      },
      'suggest': function (el) {
        discover.query = el.getAttribute('data-value');
        rememberSearch(discover.query);
        rerenderInPlace();
        runSearch();
      },
      'clear-searches': function () { M.storage.set('searches', []); rerenderInPlace(); },
      'retry-search': runSearch,
      'reset-jamendo': function () {
        M.jamendo.setClientId('');
        discover.status = 'idle';
        discover.tracks = [];
        discover.error = '';
        renderResults();
      },

      // ----- Downloads -----
      'download': function (el) { startDownload(el.getAttribute('data-download-id')); },
      'menu-download': function (el) { closeModal(); startDownload(el.getAttribute('data-track-id')); },
      'remove-download': function (el) {
        var track = M.tracksById[el.getAttribute('data-track-id')];
        closeModal();
        if (!track) return;
        downloads.remove(track.id).then(function (removed) {
          if (removed) toast('Removed “' + track.title + '” from downloads');
        }).catch(function () { toast('Couldn\'t remove “' + track.title + '”. Please try again.', 'error'); });
      }
    };

    function bindEvents() {
      document.addEventListener('click', function (event) {
        var el = event.target.closest('[data-action]');
        if (!el || el.disabled) return;
        var handler = actions[el.getAttribute('data-action')];
        if (handler) handler(el);
      });

      // Progress bars: preview the time while dragging, seek on release.
      bound('seek').forEach(function (input) {
        input.addEventListener('input', function () {
          isSeeking = true;
          var fraction = Number(input.value) / Number(input.max);
          input.style.setProperty('--fill', (fraction * 100).toFixed(2) + '%');
          bound('time-current').forEach(function (el) { el.textContent = formatTime(fraction * player.state.duration); });
        });
        input.addEventListener('change', function () {
          var fraction = Number(input.value) / Number(input.max);
          isSeeking = false;
          player.seek(fraction * player.state.duration);
        });
      });

      bound('volume').forEach(function (input) {
        input.addEventListener('input', function () { player.setVolume(Number(input.value) / 100); });
      });

      // Discover search: only the results are re-rendered so the field keeps focus.
      viewEl.addEventListener('input', function (event) {
        if (event.target.id !== 'discover-search') return;
        discover.query = event.target.value;
        renderLocalMatches();
        clearTimeout(searchTimer);
        if (M.jamendo.isConfigured()) searchTimer = setTimeout(runSearch, 500);   // search as you type, gently
      });

      viewEl.addEventListener('submit', function (event) {
        if (event.target.id === 'discover-form') {
          event.preventDefault();
          discover.query = document.getElementById('discover-search').value;
          rememberSearch(discover.query);
          renderLocalMatches();
          runSearch();
        }
        if (event.target.id === 'jamendo-form') {
          event.preventDefault();
          var value = document.getElementById('jamendo-client-id').value.trim();
          if (!value) { discover.error = 'Please paste your Jamendo client ID.'; renderResults(); return; }
          M.jamendo.setClientId(value);
          runSearch();
        }
      });

      // Artwork that fails to load (offline, removed by its host) falls back to a neutral cover.
      document.addEventListener('error', function (event) {
        var el = event.target;
        if (!el || el.tagName !== 'IMG' || el.getAttribute('data-fallback')) return;
        el.setAttribute('data-fallback', '1');
        el.src = 'assets/cover-fallback.svg';
      }, true);

      window.addEventListener('online', function () { syncNet(true); });
      window.addEventListener('offline', function () { syncNet(true); });

      // New playlist form
      modalRoot.addEventListener('submit', function (event) {
        if (event.target.id !== 'new-playlist-form') return;
        event.preventDefault();
        var input = document.getElementById('playlist-name');
        var errorEl = document.getElementById('playlist-name-error');
        var name = input.value.trim();
        var taken = playlists.all().some(function (p) { return p.name.toLowerCase() === name.toLowerCase(); });
        if (!name || taken) {
          errorEl.textContent = name ? 'You already have a playlist with that name.' : 'Please enter a name.';
          errorEl.hidden = false;
          input.focus();
          return;
        }
        var trackId = event.target.getAttribute('data-track-id');
        var playlist = playlists.create(name);
        if (trackId && M.tracksById[trackId]) playlists.addTrack(playlist.id, trackId);
        closeModal();
        toast('Created “' + playlist.name + '”');
        location.hash = '#/playlist/' + encodeURIComponent(playlist.id);
      });

      // Keyboard: Escape closes the top layer, Space plays/pauses, M mutes.
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          if (modalRoot.firstChild) closeModal();
          else if (queueEl.classList.contains('is-open')) setQueueOpen(false);
          else if (nowPlayingEl.classList.contains('is-open')) setNowPlayingOpen(false);
          return;
        }
        var tag = event.target.tagName;
        var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A';
        if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === ' ') { event.preventDefault(); player.togglePlay(); }
        if (event.key === 'm' || event.key === 'M') player.toggleMute();
      });

      window.addEventListener('hashchange', onRouteChange);
    }

    function bindPlayer() {
      player.on('track', function () { syncTrack(); syncTime(); });
      player.on('playstate', syncPlayState);
      player.on('loading', syncPlayState);
      player.on('time', syncTime);
      player.on('duration', syncTime);
      player.on('modes', function () { syncModes(); renderQueue(); });
      player.on('volume', syncVolume);
      player.on('queue', renderQueue);
      player.on('notice', function (message) { toast(message); });
      player.on('error', function (info) {
        toast('Couldn\'t play “' + info.track.title + '”. ' + info.message + (info.skipping ? ' Skipping to the next song…' : ' Press play to try again.'), 'error');
        syncPlayState();
      });
      player.on('recent', function () {
        if (route.name === 'recent') renderView();
        var homeRecent = document.getElementById('home-recent');
        if (homeRecent) { homeRecent.innerHTML = views.recentSection(player.recentIds(), 6); highlightCurrent(); }
      });
      playlists.onChange(function () {
        renderSidebarPlaylists();
        if (['home', 'library', 'playlists', 'playlist'].indexOf(route.name) !== -1) rerenderInPlace();
      });
      downloads.on('progress', syncDownloads);
      downloads.on('change', function () {
        if (['home', 'library', 'downloads'].indexOf(route.name) !== -1) rerenderInPlace();
        else if (route.name === 'discover') renderLocalMatches();
        syncDownloads();
        syncTrack();              // artwork may now come from this device
        renderQueue();
      });
    }

    return {
      start: function () {
        all('[data-icon]').forEach(function (el) { el.innerHTML = icons[el.getAttribute('data-icon')] || ''; });
        bindEvents();
        bindPlayer();
        syncTrack(); syncPlayState(); syncTime(); syncModes(); syncVolume(); syncNet(false);
        onRouteChange();
      },
      /** Redraw after data loaded in the background (e.g. the offline library). */
      refresh: function () { rerenderInPlace(); syncTrack(); },
      toast: toast
    };
  };
})(globalThis.Meloop = globalThis.Meloop || {});
