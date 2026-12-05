/**
 * views.js — HTML templates for every screen.
 * Pure functions: data in, HTML string out. No event handling here;
 * buttons carry `data-action` attributes that ui.js listens for.
 * Everything that comes from outside (API results, playlist names) is escaped.
 */
(function (M) {
  'use strict';

  var icons = M.icons;

  /** Escape text before putting it into HTML. */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /** 205 -> "3:25" */
  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) seconds = 0;
    var whole = Math.floor(seconds);
    var secs = whole % 60;
    return Math.floor(whole / 60) + ':' + (secs < 10 ? '0' : '') + secs;
  }

  /** 12345678 -> "11.8 MB" */
  function formatBytes(bytes) {
    if (!bytes) return '0 MB';
    if (bytes >= 1073741824) return (bytes / 1073741824).toFixed(1) + ' GB';
    return (bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0) + ' MB';
  }

  /** "3 songs · 9 min" */
  function summary(trackIds) {
    var total = trackIds.reduce(function (sum, id) { return sum + (M.tracksById[id] ? M.tracksById[id].duration : 0); }, 0);
    var count = trackIds.length + (trackIds.length === 1 ? ' song' : ' songs');
    return trackIds.length ? count + ' · ' + Math.max(1, Math.round(total / 60)) + ' min' : 'No songs yet';
  }

  function toTracks(ids) {
    return ids.map(function (id) { return M.tracksById[id]; }).filter(Boolean);
  }

  function greeting() {
    var hour = new Date().getHours();
    if (hour < 5) return 'Good night';
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  // ---------- small building blocks ----------

  function img(src, size, eager) {
    return '<img src="' + esc(src) + '" width="' + size + '" height="' + size + '"' + (eager ? '' : ' loading="lazy"') + ' decoding="async" alt="">';
  }

  /** Playlist artwork: a 2×2 mosaic for 4+ songs, one cover for fewer, an icon when empty. */
  function playlistCover(playlist) {
    var tracks = toTracks(playlist.trackIds);
    if (!tracks.length) return '<span class="cover cover--empty">' + icons.playlist + '</span>';
    if (tracks.length < 4) return '<span class="cover">' + img(tracks[0].cover, 600) + '</span>';
    return '<span class="cover cover--mosaic">' + tracks.slice(0, 4).map(function (t) { return img(t.cover, 600); }).join('') + '</span>';
  }

  function sectionHead(title, linkHref, linkText) {
    return '<div class="section__head"><h2>' + esc(title) + '</h2>' +
      (linkHref ? '<a class="section__link" href="' + linkHref + '">' + esc(linkText) + '</a>' : '') + '</div>';
  }

  function emptyState(icon, title, text, linkHref, linkText) {
    return '<div class="empty"><span class="empty__icon">' + icon + '</span><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' +
      (linkHref ? '<a class="btn btn--ghost" href="' + linkHref + '">' + esc(linkText) + '</a>' : '') + '</div>';
  }

  /**
   * Download button. Rendered ONLY for tracks that carry a download address,
   * i.e. the provider explicitly allows downloading. ui.js fills in its
   * icon / progress / label according to the current state.
   */
  function downloadButton(track) {
    if (!track.downloadUrl) return '';
    return '<button class="icon-btn dl-btn" type="button" data-action="download" data-download-id="' + esc(track.id) + '" data-title="' + esc(track.title) + '"></button>';
  }

  /**
   * One row in a song list.
   * options.ctx             which list the song belongs to (decides what plays next)
   * options.playlistId      show a "remove from playlist" button
   * options.addTo           show an "add to this playlist" button instead of the menu
   * options.queue           show a "remove from queue" button
   * options.removeDownload  show a "remove from downloads" button
   * options.showAlbum       add the album name after the artist
   * options.note            text for the middle column (defaults to the genre)
   */
  function trackRow(track, number, options) {
    var o = options || {};
    var name = esc(track.title);
    var id = esc(track.id);
    var actions = '';
    if (o.addTo) {
      actions += '<button class="icon-btn" type="button" data-action="add-to-playlist" data-playlist-id="' + esc(o.addTo) + '" data-track-id="' + id + '" aria-label="Add ' + name + ' to this playlist">' + icons.plus + '</button>';
    } else if (o.queue) {
      actions += '<button class="icon-btn" type="button" data-action="queue-remove" data-track-id="' + id + '" aria-label="Remove ' + name + ' from queue">' + icons.x + '</button>';
    } else {
      if (o.playlistId) {
        actions += '<button class="icon-btn" type="button" data-action="remove-from-playlist" data-playlist-id="' + esc(o.playlistId) + '" data-track-id="' + id + '" aria-label="Remove ' + name + ' from playlist">' + icons.trash + '</button>';
      } else if (o.removeDownload) {
        actions += '<button class="icon-btn" type="button" data-action="remove-download" data-track-id="' + id + '" aria-label="Remove ' + name + ' from downloads">' + icons.trash + '</button>';
      } else {
        actions += downloadButton(track);
      }
      actions += '<button class="icon-btn" type="button" data-action="track-menu" data-track-id="' + id + '" aria-label="More options for ' + name + '">' + icons.more + '</button>';
    }
    var byline = esc(track.artist) + (o.showAlbum && track.album ? ' · ' + esc(track.album) : '');
    return '<li class="track-row" data-track="' + id + '">' +
      '<button class="track-row__main" type="button" data-action="play-track" data-track-id="' + id + '" data-ctx="' + esc(o.ctx || 'all') + '" aria-label="Play ' + name + ' by ' + esc(track.artist) + '">' +
        '<span class="track-row__num"><span class="num">' + number + '</span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></span>' +
        '<img class="track-row__art" src="' + esc(track.cover) + '" width="48" height="48" loading="lazy" decoding="async" alt="">' +
        '<span class="track-row__text"><span class="track-row__title">' + name + '</span><span class="track-row__artist"><span class="offline-tag" aria-hidden="true">' + icons.downloaded + '</span>' + byline + '</span></span>' +
        '<span class="track-row__genre">' + esc(o.note ? o.note(track) : track.genre) + '</span>' +
        '<span class="track-row__time">' + formatTime(track.duration) + '</span>' +
      '</button>' +
      '<span class="track-row__actions">' + actions + '</span>' +
    '</li>';
  }

  function trackList(tracks, options) {
    return '<ul class="track-list">' + tracks.map(function (t, i) { return trackRow(t, i + 1, options); }).join('') + '</ul>';
  }

  /** Square card that plays a single song. */
  function trackCard(track, ctx) {
    var id = esc(track.id);
    return '<article class="card card--track" data-track="' + id + '">' +
      '<button class="card__hit" type="button" data-action="play-track" data-track-id="' + id + '" data-ctx="' + esc(ctx) + '" aria-label="Play ' + esc(track.title) + ' by ' + esc(track.artist) + '">' +
        '<span class="card__art"><span class="cover">' + img(track.cover, 600) + '</span>' +
          '<span class="card__play" aria-hidden="true">' + icons.play + '</span><span class="eq eq--badge" aria-hidden="true"><i></i><i></i><i></i></span></span>' +
        '<span class="card__title">' + esc(track.title) + '</span><span class="card__sub">' + esc(track.artist) + ' · ' + esc(track.genre) + '</span>' +
      '</button></article>';
  }

  /** Card for an album or playlist: the card opens it, the round button plays it. */
  function collectionCard(href, coverHtml, title, sub, ctx) {
    return '<article class="card">' +
      '<a class="card__hit" href="' + href + '">' +
        '<span class="card__art">' + coverHtml + '</span>' +
        '<span class="card__title">' + esc(title) + '</span><span class="card__sub">' + esc(sub) + '</span>' +
      '</a>' +
      '<button class="card__play card__play--float" type="button" data-action="play-ctx" data-ctx="' + esc(ctx) + '" aria-label="Play ' + esc(title) + '">' + icons.play + '</button>' +
    '</article>';
  }

  function albumCard(album) {
    return collectionCard('#/album/' + album.id, '<span class="cover">' + img(album.cover, 600) + '</span>', album.title, album.subtitle, 'album:' + album.id);
  }

  function playlistCard(playlist) {
    return collectionCard('#/playlist/' + encodeURIComponent(playlist.id), playlistCover(playlist), playlist.name, summary(playlist.trackIds), 'playlist:' + playlist.id);
  }

  function cardGrid(tracks, ctx) {
    return '<div class="card-grid">' + tracks.map(function (t) { return trackCard(t, ctx); }).join('') + '</div>';
  }

  function recentSection(recentIds, limit) {
    var tracks = toTracks(recentIds).slice(0, limit);
    return tracks.length ? cardGrid(tracks, 'recent') : '<p class="hint">Songs you play will show up here.</p>';
  }

  /** Header used by the album, playlist and downloads pages. */
  function collectionHeader(kind, coverHtml, title, description, metaHtml, hasTracks, ctx, extraButtons) {
    var disabled = hasTracks ? '' : ' disabled';
    return '<header class="detail">' +
      '<div class="detail__cover">' + coverHtml + '</div>' +
      '<div class="detail__text">' +
        '<span class="eyebrow">' + esc(kind) + '</span>' +
        '<h1>' + esc(title) + '</h1>' +
        '<p class="detail__desc">' + esc(description) + '</p>' +
        '<p class="detail__meta">' + metaHtml + '</p>' +
        '<div class="detail__actions">' +
          '<button class="btn btn--primary" type="button" data-action="play-ctx" data-ctx="' + esc(ctx) + '"' + disabled + '>' + icons.play + '<span>Play</span></button>' +
          '<button class="btn btn--ghost" type="button" data-action="shuffle-ctx" data-ctx="' + esc(ctx) + '"' + disabled + '>' + icons.shuffle + '<span>Shuffle</span></button>' +
          (extraButtons || '') +
        '</div>' +
      '</div>' +
    '</header>';
  }

  function chip(action, value, label, active) {
    return '<button class="chip' + (active ? ' is-active' : '') + '" type="button" data-action="' + action + '" data-value="' + esc(value) + '" aria-pressed="' + !!active + '">' + esc(label) + '</button>';
  }

  // ---------- screens ----------

  var views = {};

  views.home = function (ctx) {
    var offline = ctx.downloads.slice(0, 6);
    return '<section class="hero hero--photo">' +
        '<img class="hero__bg" src="assets/photos/hero.jpg" width="1600" height="800" decoding="async" alt="">' +
        '<div class="hero__text">' +
          '<span class="eyebrow">Welcome to Meloop</span>' +
          '<h1>' + greeting() + '</h1>' +
          '<p>Discover independent music, keep your favourites in playlists and download the songs artists share freely — so the music plays even without a connection.</p>' +
          '<div class="hero__actions">' +
            '<button class="btn btn--primary" type="button" data-action="play-ctx" data-ctx="all">' + icons.play + '<span>Play all</span></button>' +
            '<button class="btn btn--ghost" type="button" data-action="shuffle-ctx" data-ctx="all">' + icons.shuffle + '<span>Shuffle play</span></button>' +
            '<a class="btn btn--ghost" href="#/discover">' + icons.search + '<span>Discover music</span></a>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section">' + sectionHead('Featured albums', '#/library', 'Open library') +
        '<div class="card-grid">' + M.albums.map(albumCard).join('') + '</div></section>' +

      '<section class="section">' + sectionHead('Popular tracks', '#/discover', 'Discover more') +
        trackList(toTracks(M.popularIds), { ctx: 'popular' }) + '</section>' +

      (offline.length ? '<section class="section">' + sectionHead('Ready offline', '#/downloads', 'All downloads') + cardGrid(offline, 'downloads') + '</section>' : '') +

      '<section class="section">' + sectionHead('Recently played', '#/recent', 'See all') +
        '<div id="home-recent">' + recentSection(ctx.recentIds, 6) + '</div></section>' +

      '<section class="section">' + sectionHead('Curated playlists', '#/playlists', 'All playlists') +
        '<div class="card-grid">' + ctx.playlists.slice(0, 6).map(playlistCard).join('') + '</div></section>';
  };

  /** Matches from the bundled library, shown above the online results. */
  views.discoverLocal = function (tracks) {
    return tracks.length ? '<section class="section">' + sectionHead('In your library') + cardGrid(tracks, 'discover') + '</section>' : '';
  };

  /** The online results area: setup, offline, loading, error, empty or the list. */
  views.discoverResults = function (d) {
    if (d.status === 'setup') {
      return '<section class="section"><div class="setup">' +
        '<span class="empty__icon">' + icons.search + '</span>' +
        '<div class="setup__text"><h3>Connect Jamendo to search online</h3>' +
        '<p>Meloop searches Jamendo, a catalogue of independent music that artists share legally. It needs a free client ID: sign up at ' +
        '<a href="https://devportal.jamendo.com" target="_blank" rel="noopener">devportal.jamendo.com</a>, create an application and paste its Client ID here.</p>' +
        '<form class="setup__form" id="jamendo-form" novalidate>' +
          '<label class="sr-only" for="jamendo-client-id">Jamendo client ID</label>' +
          '<input id="jamendo-client-id" type="text" inputmode="latin" autocomplete="off" spellcheck="false" placeholder="Jamendo client ID" maxlength="64">' +
          '<button class="btn btn--primary" type="submit">Save and search</button>' +
        '</form>' +
        (d.error ? '<p class="form__error" role="alert">' + esc(d.error) + '</p>' : '') +
        '<p class="setup__note">The ID is stored only in this browser. Developers can set it in <code>js/config.js</code> instead.</p></div></div></section>';
    }
    if (d.status === 'offline') {
      return '<section class="section">' + emptyState(icons.offline, 'You\'re offline', 'Online search needs a connection. Your downloaded songs are still ready to play.', '#/downloads', 'Open downloads') + '</section>';
    }
    if (d.status === 'loading') {
      var row = '<li class="skeleton-row"><span></span><span></span><span></span></li>';
      return '<section class="section" aria-busy="true"><p class="sr-only" role="status">Searching Jamendo…</p><ul class="track-list">' + row + row + row + row + row + row + '</ul></section>';
    }
    if (d.status === 'error') {
      return '<section class="section"><div class="empty"><span class="empty__icon">' + icons.offline + '</span><h3>Search didn\'t work</h3><p>' + esc(d.error) + '</p>' +
        '<button class="btn btn--ghost" type="button" data-action="retry-search">Try again</button></div></section>';
    }
    if (d.status !== 'ready') return '';
    var foot = '<p class="provider-note">Music from <a href="https://www.jamendo.com" target="_blank" rel="noopener">Jamendo</a>. ' +
      'A download button appears only on songs whose artists allow downloading.' +
      (d.canResetId ? ' <button class="link-btn" type="button" data-action="reset-jamendo">Change client ID</button>' : '') + '</p>';
    if (!d.tracks.length) {
      return '<section class="section"><div class="empty"><span class="empty__icon">' + icons.search + '</span><h3>No songs found</h3><p>' +
        (d.filtered ? 'None of these results can be downloaded. Turn off “Downloadable only” to see them all.' : 'Try another word, or a different genre or mood.') + '</p></div>' + foot + '</section>';
    }
    return '<section class="section">' + sectionHead(d.label) +
      trackList(d.tracks, { ctx: 'jamendo', showAlbum: true }) + foot + '</section>';
  };

  views.discover = function (ctx) {
    var d = ctx.discover;
    var recents = ctx.recentSearches;
    return '<header class="banner">' +
        '<img class="banner__bg" src="assets/photos/discover.jpg" width="1600" height="800" decoding="async" alt="">' +
        '<div class="banner__text"><span class="eyebrow">Discover</span><h1>Find your next favourite</h1>' +
        '<p>Search independent music by song, artist, album, genre or mood.</p></div>' +
        '<form class="search search--hero" id="discover-form" role="search">' +
          '<span class="search__icon">' + icons.search + '</span>' +
          '<input id="discover-search" type="search" placeholder="Songs, artists, albums, genres, moods" aria-label="Search music" autocomplete="off" enterkeyhint="search" value="' + esc(d.query) + '">' +
          '<button class="btn btn--primary" type="submit">Search</button>' +
        '</form>' +
      '</header>' +

      '<div class="filters">' +
        '<div class="chips" role="group" aria-label="Search suggestions"><span class="chips__label">' + (recents.length ? 'Recent' : 'Try') + '</span>' +
          (recents.length ? recents : M.jamendo.suggestions).map(function (term) { return chip('suggest', term, term, false); }).join('') +
          (recents.length ? '<button class="link-btn" type="button" data-action="clear-searches">Clear</button>' : '') + '</div>' +
        '<div class="chips" role="group" aria-label="Filter by genre"><span class="chips__label">Genre</span>' +
          M.jamendo.genres.map(function (g) { return chip('set-genre', g, g === 'hiphop' ? 'Hip-hop' : g.charAt(0).toUpperCase() + g.slice(1), d.genre === g); }).join('') + '</div>' +
        '<div class="chips" role="group" aria-label="Filter by mood"><span class="chips__label">Mood</span>' +
          M.jamendo.moods.map(function (m) { return chip('set-mood', m, m.charAt(0).toUpperCase() + m.slice(1), d.mood === m); }).join('') +
          '<span class="chips__gap"></span>' + chip('toggle-downloadable', '1', 'Downloadable only', d.onlyDownloadable) + '</div>' +
      '</div>' +

      '<div id="discover-local">' + views.discoverLocal(ctx.local) + '</div>' +
      '<div id="discover-results">' + views.discoverResults(ctx.results) + '</div>';
  };

  views.library = function (ctx) {
    function tile(href, icon, title, text) {
      return '<a class="tile" href="' + href + '"><span class="tile__icon">' + icon + '</span><span class="tile__text"><strong>' + esc(title) + '</strong><span>' + esc(text) + '</span></span></a>';
    }
    var count = ctx.downloads.length;
    return '<header class="page-head"><span class="eyebrow">Your Library</span><h1>Everything in one place</h1></header>' +
      '<div class="tiles">' +
        tile('#/downloads', icons.download, 'Downloads', count ? count + (count === 1 ? ' song' : ' songs') + ' · ' + formatBytes(ctx.downloadBytes) : 'Nothing saved yet') +
        tile('#/playlists', icons.playlist, 'Playlists', ctx.playlists.length + (ctx.playlists.length === 1 ? ' playlist' : ' playlists')) +
        tile('#/recent', icons.clock, 'Recently played', ctx.recentCount ? ctx.recentCount + (ctx.recentCount === 1 ? ' song' : ' songs') : 'No history yet') +
      '</div>' +
      '<section class="section">' + sectionHead('Albums') + '<div class="card-grid">' + M.albums.map(albumCard).join('') + '</div></section>' +
      '<section class="section">' + sectionHead('All songs') + trackList(M.tracks, { ctx: 'all' }) + '</section>' +
      '<section class="section">' + sectionHead('Playlists', '#/playlists', 'Manage playlists') +
        '<div class="card-grid">' + ctx.playlists.map(playlistCard).join('') + '</div></section>';
  };

  views.downloads = function (ctx) {
    var tracks = ctx.downloads;
    var cover = tracks.length ? '<span class="cover">' + img(tracks[0].cover, 600, true) + '</span>' : '<span class="cover cover--empty">' + icons.download + '</span>';
    var meta = (tracks.length ? esc(summary(tracks.map(function (t) { return t.id; }))) + ' · ' : '') + '<span id="storage-usage">' + esc(formatBytes(ctx.bytes)) + ' used by downloads</span>';
    var body;
    if (!ctx.supported) {
      body = emptyState(icons.offline, 'Offline storage isn\'t available', 'This browser (or private mode) doesn\'t let Meloop store music on the device.');
    } else if (!tracks.length) {
      body = emptyState(icons.download, 'No downloads yet', 'Tap the download button next to a song to keep it on this device. Only songs whose artists allow it can be downloaded.', '#/discover', 'Find music to download');
    } else {
      body = trackList(tracks, { ctx: 'downloads', removeDownload: true, showAlbum: true, note: function (t) { return formatBytes(ctx.sizeOf(t.id)); } });
    }
    return collectionHeader('Downloads', cover, 'Offline library', 'Songs saved on this device. They play without an internet connection.', meta, tracks.length > 0, 'downloads') +
      '<section class="section">' + body + '</section>';
  };

  views.playlists = function (ctx) {
    return '<header class="page-head page-head--row"><div><span class="eyebrow">Playlists</span><h1>Your playlists</h1></div>' +
        '<button class="btn btn--primary" type="button" data-action="new-playlist">' + icons.plus + '<span>New playlist</span></button></header>' +
      '<section class="section">' + (ctx.playlists.length
        ? '<div class="card-grid">' + ctx.playlists.map(playlistCard).join('') + '</div>'
        : '<p class="hint">You have no playlists yet. Create one to start collecting songs.</p>') + '</section>';
  };

  views.playlist = function (ctx) {
    var playlist = ctx.playlist;
    if (!playlist) return emptyState(icons.playlist, 'Playlist not found', 'It may have been deleted.', '#/playlists', 'Back to playlists');
    var tracks = toTracks(playlist.trackIds);
    var others = M.tracks.filter(function (t) { return playlist.trackIds.indexOf(t.id) === -1; });
    var deleteButton = '<button class="btn btn--ghost" type="button" data-action="delete-playlist" data-playlist-id="' + esc(playlist.id) + '">' + icons.trash + '<span>Delete</span></button>';
    return collectionHeader('Playlist', playlistCover(playlist), playlist.name, playlist.description || '', esc(summary(playlist.trackIds)), tracks.length > 0, 'playlist:' + playlist.id, deleteButton) +
      '<section class="section">' +
        (tracks.length ? trackList(tracks, { ctx: 'playlist:' + playlist.id, playlistId: playlist.id })
          : '<p class="hint">This playlist is empty. Add songs from the list below, or from Discover.</p>') +
      '</section>' +
      (others.length ? '<section class="section">' + sectionHead('Add songs') + trackList(others, { ctx: 'all', addTo: playlist.id }) + '</section>' : '');
  };

  views.album = function (ctx) {
    var album = ctx.album;
    if (!album) return emptyState(icons.playlist, 'Album not found', 'Head back to your library to keep listening.', '#/library', 'Open library');
    var cover = '<span class="cover">' + img(album.cover, 600, true) + '</span>';
    return collectionHeader('Album', cover, album.title, album.subtitle + ' · ' + album.artist, esc(summary(album.trackIds)), true, 'album:' + album.id) +
      '<section class="section">' + trackList(toTracks(album.trackIds), { ctx: 'album:' + album.id }) + '</section>';
  };

  views.recent = function (ctx) {
    var tracks = toTracks(ctx.recentIds);
    return '<header class="page-head page-head--row"><div><span class="eyebrow">Recently Played</span><h1>Your listening history</h1></div>' +
        (tracks.length ? '<button class="btn btn--ghost" type="button" data-action="clear-recent">' + icons.trash + '<span>Clear history</span></button>' : '') + '</header>' +
      '<section class="section">' +
        (tracks.length ? trackList(tracks, { ctx: 'recent' })
          : emptyState(icons.clock, 'Nothing played yet', 'Songs you listen to are saved here on this device.', '#/discover', 'Discover music')) +
      '</section>';
  };

  /** Contents of the queue panel. */
  views.queue = function (current, upcoming, repeat) {
    if (!current) {
      return '<div class="empty"><span class="empty__icon">' + icons.queue + '</span><h3>Your queue is empty</h3><p>Play a song, album or playlist to fill it.</p></div>';
    }
    var note = repeat === 'all' ? 'Repeat is on — playback starts over from the top.' : (repeat === 'one' ? 'Repeat one is on — this song loops.' : 'Nothing else is queued after this song.');
    return '<h3 class="queue__label">Now playing</h3>' +
      '<ul class="track-list track-list--compact"><li class="track-row is-current" data-track="' + esc(current.id) + '"><span class="track-row__main track-row__main--static">' +
        '<img class="track-row__art" src="' + esc(current.cover) + '" width="48" height="48" alt="">' +
        '<span class="track-row__text"><span class="track-row__title">' + esc(current.title) + '</span><span class="track-row__artist">' + esc(current.artist) + '</span></span>' +
      '</span></li></ul>' +
      '<div class="queue__next"><h3 class="queue__label">Next up</h3>' +
        (upcoming.length ? '<button class="link-btn" type="button" data-action="clear-upcoming">Clear</button>' : '') + '</div>' +
      (upcoming.length
        ? '<ul class="track-list track-list--compact">' + upcoming.map(function (t, i) { return trackRow(t, i + 1, { ctx: 'queue', queue: true }); }).join('') + '</ul>'
        : '<p class="hint">' + note + '</p>');
  };

  /** "Add to playlist / queue / download" sheet for one song. */
  views.trackMenu = function (track, playlists, isInPlaylist, download) {
    var id = esc(track.id);
    var offlineItem = '';
    if (download.downloaded) {
      offlineItem = '<button class="menu__item" type="button" data-action="remove-download" data-track-id="' + id + '">' + icons.trash + '<span>Remove download</span></button>';
    } else if (track.downloadUrl && !download.downloading) {
      offlineItem = '<button class="menu__item" type="button" data-action="menu-download" data-track-id="' + id + '">' + icons.download + '<span>Download for offline</span></button>';
    }
    var links = '';
    if (track.pageUrl) links += '<a class="menu__item" href="' + esc(track.pageUrl) + '" target="_blank" rel="noopener">' + icons.external + '<span>View on Jamendo</span></a>';
    if (track.licenseUrl) links += '<a class="menu__item" href="' + esc(track.licenseUrl) + '" target="_blank" rel="noopener">' + icons.external + '<span>Licence details</span></a>';
    return '<header class="modal__head">' +
        '<img src="' + esc(track.cover) + '" width="48" height="48" alt="">' +
        '<div><h2 id="modal-title">' + esc(track.title) + '</h2><p>' + esc(track.artist) + '</p></div>' +
        '<button class="icon-btn" type="button" data-action="close-modal" aria-label="Close">' + icons.x + '</button></header>' +
      '<div class="menu">' +
        '<button class="menu__item" type="button" data-action="play-next" data-track-id="' + id + '">' + icons.next + '<span>Play next</span></button>' +
        '<button class="menu__item" type="button" data-action="add-queue" data-track-id="' + id + '">' + icons.queue + '<span>Add to queue</span></button>' +
        offlineItem + links +
      '</div>' +
      '<h3 class="menu__label">Playlists</h3>' +
      '<div class="menu">' + playlists.map(function (playlist) {
        var inList = isInPlaylist(playlist.id, track.id);
        return '<button class="menu__item' + (inList ? ' is-checked' : '') + '" type="button" data-action="toggle-in-playlist" data-playlist-id="' + esc(playlist.id) + '" data-track-id="' + id + '" aria-pressed="' + inList + '">' +
          '<span class="menu__check">' + (inList ? icons.check : icons.plus) + '</span><span>' + esc(playlist.name) + '</span></button>';
      }).join('') +
        '<button class="menu__item menu__item--accent" type="button" data-action="new-playlist" data-track-id="' + id + '">' + icons.plus + '<span>New playlist…</span></button>' +
      '</div>';
  };

  views.newPlaylistForm = function (trackId) {
    return '<header class="modal__head"><div><h2 id="modal-title">New playlist</h2><p>Give it a name you\'ll recognise.</p></div>' +
        '<button class="icon-btn" type="button" data-action="close-modal" aria-label="Close">' + icons.x + '</button></header>' +
      '<form class="form" id="new-playlist-form" data-track-id="' + esc(trackId || '') + '" novalidate>' +
        '<label for="playlist-name">Playlist name</label>' +
        '<input id="playlist-name" name="name" type="text" maxlength="40" placeholder="e.g. Sunday Morning" autocomplete="off" required>' +
        '<p class="form__error" id="playlist-name-error" role="alert" hidden></p>' +
        '<div class="form__actions"><button class="btn btn--ghost" type="button" data-action="close-modal">Cancel</button>' +
        '<button class="btn btn--primary" type="submit">Create playlist</button></div>' +
      '</form>';
  };

  views.confirmDelete = function (playlist) {
    return '<header class="modal__head"><div><h2 id="modal-title">Delete playlist?</h2><p>“' + esc(playlist.name) + '” will be removed from this device. The songs themselves stay in your library.</p></div></header>' +
      '<div class="form__actions"><button class="btn btn--ghost" type="button" data-action="close-modal">Cancel</button>' +
      '<button class="btn btn--danger" type="button" data-action="confirm-delete-playlist" data-playlist-id="' + esc(playlist.id) + '">Delete</button></div>';
  };

  M.views = views;
  M.views.recentSection = recentSection;
  M.format = { time: formatTime, bytes: formatBytes, esc: esc };
})(globalThis.Meloop = globalThis.Meloop || {});
