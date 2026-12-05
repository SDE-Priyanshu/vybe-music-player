/**
 * ui.js — everything the listener sees and touches.
 * Renders screens, reacts to clicks, and keeps the player bar, Now Playing
 * screen and queue in sync with player.js events. It never creates audio.
 */
(function (M) {
  'use strict';

  M.createUI = function (player, playlists) {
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

    var route = { name: 'home', id: null };
    var discover = { query: '', genre: 'All' };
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

    function discoverResults() {
      var query = discover.query.trim().toLowerCase();
      return M.tracks.filter(function (track) {
        var matchesGenre = discover.genre === 'All' || track.genre === discover.genre;
        var text = (track.title + ' ' + track.artist + ' ' + track.genre).toLowerCase();
        return matchesGenre && (!query || text.indexOf(query) !== -1);
      });
    }

    /** Turn a `data-ctx` value into the list of songs it stands for. */
    function resolveContext(ctx) {
      var parts = (ctx || 'all').split(':');
      var kind = parts[0];
      var id = parts.slice(1).join(':');
      if (kind === 'popular') return { ids: M.popularIds.slice(), label: 'Popular tracks' };
      if (kind === 'recent') return { ids: player.recentIds(), label: 'Recently played' };
      if (kind === 'discover') return { ids: discoverResults().map(function (t) { return t.id; }), label: 'Discover' };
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
      if (!views[name] || name === 'queue' || name === 'discoverResults') name = 'home';
      return { name: name, id: parts[1] ? decodeURIComponent(parts[1]) : null };
    }

    function renderView() {
      var html;
      if (route.name === 'playlist') html = views.playlist({ playlist: playlists.get(route.id) });
      else if (route.name === 'album') html = views.album({ album: M.albums.filter(function (a) { return a.id === route.id; })[0] });
      else if (route.name === 'discover') html = views.discover({ query: discover.query, genre: discover.genre, results: discoverResults() });
      else if (route.name === 'recent') html = views.recent({ recentIds: player.recentIds() });
      else if (route.name === 'library') html = views.library({ playlists: playlists.all() });
      else if (route.name === 'playlists') html = views.playlists({ playlists: playlists.all() });
      else html = views.home({ recentIds: player.recentIds(), playlists: playlists.all() });
      viewEl.innerHTML = html;
      highlightCurrent();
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

    function syncTrack() {
      var track = player.current();
      bound('title').forEach(function (el) { el.textContent = track ? track.title : 'Nothing playing yet'; });
      bound('artist').forEach(function (el) { el.textContent = track ? track.artist : 'Pick a song to start listening'; });
      bound('cover').forEach(function (el) { el.src = track ? track.cover : 'assets/favicon.svg'; el.alt = track ? 'Artwork for ' + track.title : ''; });
      bound('context').forEach(function (el) { el.textContent = player.state.contextLabel || 'Meloop'; });
      bound('np-backdrop').forEach(function (el) { el.style.backgroundImage = track ? 'url("' + track.cover + '")' : 'none'; });
      document.title = track ? track.title + ' · ' + track.artist + ' — Meloop' : 'Meloop — Music Player';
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
      if (track) openModal(views.trackMenu(track, playlists.all(), playlists.has));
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
        player.playNext(track.id);
        closeModal();
        toast('“' + track.title + '” will play next');
      },

      'add-queue': function (el) {
        var track = M.tracksById[el.getAttribute('data-track-id')];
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

      'set-genre': function (el) {
        discover.genre = el.getAttribute('data-genre');
        renderView();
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
        document.getElementById('discover-results').innerHTML = views.discoverResults(discoverResults());
        highlightCurrent();
      });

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
        if (['home', 'library', 'playlists', 'playlist'].indexOf(route.name) !== -1) {
          var scroll = viewEl.scrollTop;
          renderView();
          viewEl.scrollTop = scroll;
        }
      });
    }

    return {
      start: function () {
        all('[data-icon]').forEach(function (el) { el.innerHTML = icons[el.getAttribute('data-icon')] || ''; });
        bindEvents();
        bindPlayer();
        syncTrack(); syncPlayState(); syncTime(); syncModes(); syncVolume();
        onRouteChange();
      },
      toast: toast
    };
  };
})(globalThis.Meloop = globalThis.Meloop || {});
