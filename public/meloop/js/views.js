/**
 * views.js — HTML templates for every screen.
 * Pure functions: data in, HTML string out. No event handling here;
 * buttons carry `data-action` attributes that ui.js listens for.
 */
(function (M) {
  'use strict';

  var icons = M.icons;

  /** Escape text before putting it into HTML (playlist names are user input). */
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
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

  /** Playlist artwork: a 2×2 mosaic for 4+ songs, one cover for fewer, an icon when empty. */
  function playlistCover(playlist) {
    var tracks = toTracks(playlist.trackIds);
    if (!tracks.length) return '<span class="cover cover--empty">' + icons.playlist + '</span>';
    if (tracks.length < 4) return '<span class="cover"><img src="' + tracks[0].cover + '" width="512" height="512" loading="lazy" alt=""></span>';
    return '<span class="cover cover--mosaic">' + tracks.slice(0, 4).map(function (t) {
      return '<img src="' + t.cover + '" width="512" height="512" loading="lazy" alt="">';
    }).join('') + '</span>';
  }

  function sectionHead(title, linkHref, linkText) {
    return '<div class="section__head"><h2>' + esc(title) + '</h2>' +
      (linkHref ? '<a class="section__link" href="' + linkHref + '">' + esc(linkText) + '</a>' : '') + '</div>';
  }

  function emptyState(title, text, linkHref, linkText) {
    return '<div class="empty"><span class="empty__icon">' + icons.playlist + '</span><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' +
      (linkHref ? '<a class="btn btn--ghost" href="' + linkHref + '">' + esc(linkText) + '</a>' : '') + '</div>';
  }

  /**
   * One row in a song list.
   * options.ctx          which list the song belongs to (decides what plays next)
   * options.playlistId   show a "remove from playlist" button
   * options.addTo        show an "add to this playlist" button instead of the menu
   * options.queue        show a "remove from queue" button
   */
  function trackRow(track, number, options) {
    var o = options || {};
    var name = esc(track.title);
    var actions = '';
    if (o.addTo) {
      actions += '<button class="icon-btn" type="button" data-action="add-to-playlist" data-playlist-id="' + esc(o.addTo) + '" data-track-id="' + track.id + '" aria-label="Add ' + name + ' to this playlist">' + icons.plus + '</button>';
    } else if (o.queue) {
      actions += '<button class="icon-btn" type="button" data-action="queue-remove" data-track-id="' + track.id + '" aria-label="Remove ' + name + ' from queue">' + icons.x + '</button>';
    } else {
      if (o.playlistId) {
        actions += '<button class="icon-btn" type="button" data-action="remove-from-playlist" data-playlist-id="' + esc(o.playlistId) + '" data-track-id="' + track.id + '" aria-label="Remove ' + name + ' from playlist">' + icons.trash + '</button>';
      }
      actions += '<button class="icon-btn" type="button" data-action="track-menu" data-track-id="' + track.id + '" aria-label="More options for ' + name + '">' + icons.more + '</button>';
    }
    return '<li class="track-row" data-track="' + track.id + '">' +
      '<button class="track-row__main" type="button" data-action="play-track" data-track-id="' + track.id + '" data-ctx="' + esc(o.ctx || 'all') + '" aria-label="Play ' + name + ' by ' + esc(track.artist) + '">' +
        '<span class="track-row__num"><span class="num">' + number + '</span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></span>' +
        '<img class="track-row__art" src="' + track.cover + '" width="48" height="48" loading="lazy" alt="">' +
        '<span class="track-row__text"><span class="track-row__title">' + name + '</span><span class="track-row__artist">' + esc(track.artist) + '</span></span>' +
        '<span class="track-row__genre">' + esc(track.genre) + '</span>' +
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
    return '<article class="card card--track" data-track="' + track.id + '">' +
      '<button class="card__hit" type="button" data-action="play-track" data-track-id="' + track.id + '" data-ctx="' + esc(ctx) + '" aria-label="Play ' + esc(track.title) + ' by ' + esc(track.artist) + '">' +
        '<span class="card__art"><span class="cover"><img src="' + track.cover + '" width="512" height="512" loading="lazy" alt=""></span>' +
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
    var cover = '<span class="cover"><img src="' + album.cover + '" width="512" height="512" loading="lazy" alt=""></span>';
    return collectionCard('#/album/' + album.id, cover, album.title, album.subtitle, 'album:' + album.id);
  }

  function playlistCard(playlist) {
    return collectionCard('#/playlist/' + encodeURIComponent(playlist.id), playlistCover(playlist), playlist.name, summary(playlist.trackIds), 'playlist:' + playlist.id);
  }

  function recentSection(recentIds, limit) {
    var tracks = toTracks(recentIds).slice(0, limit);
    if (!tracks.length) {
      return '<p class="hint">Songs you play will show up here.</p>';
    }
    return '<div class="card-grid">' + tracks.map(function (t) { return trackCard(t, 'recent'); }).join('') + '</div>';
  }

  /** Header used by the album and playlist pages. */
  function collectionHeader(kind, coverHtml, title, description, trackIds, ctx, extraButtons) {
    var disabled = trackIds.length ? '' : ' disabled';
    return '<header class="detail">' +
      '<div class="detail__cover">' + coverHtml + '</div>' +
      '<div class="detail__text">' +
        '<span class="eyebrow">' + esc(kind) + '</span>' +
        '<h1>' + esc(title) + '</h1>' +
        '<p class="detail__desc">' + esc(description) + '</p>' +
        '<p class="detail__meta">' + summary(trackIds) + '</p>' +
        '<div class="detail__actions">' +
          '<button class="btn btn--primary" type="button" data-action="play-ctx" data-ctx="' + esc(ctx) + '"' + disabled + '>' + icons.play + '<span>Play</span></button>' +
          '<button class="btn btn--ghost" type="button" data-action="shuffle-ctx" data-ctx="' + esc(ctx) + '"' + disabled + '>' + icons.shuffle + '<span>Shuffle</span></button>' +
          (extraButtons || '') +
        '</div>' +
      '</div>' +
    '</header>';
  }

  // ---------- screens ----------

  var views = {};

  views.home = function (ctx) {
    var heroCovers = M.albums.map(function (a) {
      return '<img src="' + a.cover + '" width="512" height="512" alt="">';
    }).join('');
    return '<section class="hero">' +
        '<div class="hero__text">' +
          '<span class="eyebrow">Welcome to Meloop</span>' +
          '<h1>' + greeting() + '</h1>' +
          '<p>Seven hand-picked tracks, three albums and playlists you can make your own. Press play and keep browsing — the music never stops.</p>' +
          '<div class="hero__actions">' +
            '<button class="btn btn--primary" type="button" data-action="play-ctx" data-ctx="all">' + icons.play + '<span>Play all</span></button>' +
            '<button class="btn btn--ghost" type="button" data-action="shuffle-ctx" data-ctx="all">' + icons.shuffle + '<span>Shuffle play</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="hero__art" aria-hidden="true">' + heroCovers + '</div>' +
      '</section>' +

      '<section class="section">' + sectionHead('Featured albums', '#/library', 'Open library') +
        '<div class="card-grid">' + M.albums.map(albumCard).join('') + '</div></section>' +

      '<section class="section">' + sectionHead('Popular tracks', '#/discover', 'Discover more') +
        trackList(toTracks(M.popularIds), { ctx: 'popular' }) + '</section>' +

      '<section class="section">' + sectionHead('Recently played', '#/recent', 'See all') +
        '<div id="home-recent">' + recentSection(ctx.recentIds, 6) + '</div></section>' +

      '<section class="section">' + sectionHead('Curated playlists', '#/playlists', 'All playlists') +
        '<div class="card-grid">' + ctx.playlists.slice(0, 6).map(playlistCard).join('') + '</div></section>';
  };

  views.discoverResults = function (tracks) {
    if (!tracks.length) {
      return '<div class="empty"><span class="empty__icon">' + icons.search + '</span><h3>No songs found</h3><p>Try a different word or pick another mood.</p></div>';
    }
    return '<div class="card-grid">' + tracks.map(function (t) { return trackCard(t, 'discover'); }).join('') + '</div>';
  };

  views.discover = function (ctx) {
    var genres = ['All'].concat(M.tracks.map(function (t) { return t.genre; }).filter(function (g, i, all) { return all.indexOf(g) === i; }));
    return '<header class="page-head"><span class="eyebrow">Discover</span><h1>Find your next favourite</h1></header>' +
      '<div class="search"><span class="search__icon">' + icons.search + '</span>' +
        '<input id="discover-search" type="search" placeholder="Search songs, artists or moods" aria-label="Search songs" autocomplete="off" value="' + esc(ctx.query) + '"></div>' +
      '<div class="chips" role="group" aria-label="Filter by mood">' + genres.map(function (genre) {
        return '<button class="chip' + (genre === ctx.genre ? ' is-active' : '') + '" type="button" data-action="set-genre" data-genre="' + esc(genre) + '" aria-pressed="' + (genre === ctx.genre) + '">' + esc(genre) + '</button>';
      }).join('') + '</div>' +
      '<section class="section"><div id="discover-results">' + views.discoverResults(ctx.results) + '</div></section>';
  };

  views.library = function (ctx) {
    return '<header class="page-head"><span class="eyebrow">Your Library</span><h1>Everything in one place</h1></header>' +
      '<section class="section">' + sectionHead('Albums') + '<div class="card-grid">' + M.albums.map(albumCard).join('') + '</div></section>' +
      '<section class="section">' + sectionHead('All songs') + trackList(M.tracks, { ctx: 'all' }) + '</section>' +
      '<section class="section">' + sectionHead('Playlists', '#/playlists', 'Manage playlists') +
        '<div class="card-grid">' + ctx.playlists.map(playlistCard).join('') + '</div></section>';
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
    if (!playlist) return emptyState('Playlist not found', 'It may have been deleted.', '#/playlists', 'Back to playlists');
    var tracks = toTracks(playlist.trackIds);
    var others = M.tracks.filter(function (t) { return playlist.trackIds.indexOf(t.id) === -1; });
    var deleteButton = '<button class="btn btn--ghost" type="button" data-action="delete-playlist" data-playlist-id="' + esc(playlist.id) + '">' + icons.trash + '<span>Delete</span></button>';
    return collectionHeader('Playlist', playlistCover(playlist), playlist.name, playlist.description || '', playlist.trackIds, 'playlist:' + playlist.id, deleteButton) +
      '<section class="section">' +
        (tracks.length ? trackList(tracks, { ctx: 'playlist:' + playlist.id, playlistId: playlist.id })
          : '<p class="hint">This playlist is empty. Add songs from the list below.</p>') +
      '</section>' +
      (others.length ? '<section class="section">' + sectionHead('Add songs') + trackList(others, { ctx: 'all', addTo: playlist.id }) + '</section>' : '');
  };

  views.album = function (ctx) {
    var album = ctx.album;
    if (!album) return emptyState('Album not found', 'Head back to your library to keep listening.', '#/library', 'Open library');
    var cover = '<span class="cover"><img src="' + album.cover + '" width="512" height="512" alt=""></span>';
    return collectionHeader('Album', cover, album.title, album.subtitle + ' · ' + album.artist, album.trackIds, 'album:' + album.id) +
      '<section class="section">' + trackList(toTracks(album.trackIds), { ctx: 'album:' + album.id }) + '</section>';
  };

  views.recent = function (ctx) {
    var tracks = toTracks(ctx.recentIds);
    return '<header class="page-head page-head--row"><div><span class="eyebrow">Recently Played</span><h1>Your listening history</h1></div>' +
        (tracks.length ? '<button class="btn btn--ghost" type="button" data-action="clear-recent">' + icons.trash + '<span>Clear history</span></button>' : '') + '</header>' +
      '<section class="section">' +
        (tracks.length ? trackList(tracks, { ctx: 'recent' })
          : emptyState('Nothing played yet', 'Songs you listen to are saved here on this device.', '#/discover', 'Discover music')) +
      '</section>';
  };

  /** Contents of the queue panel. */
  views.queue = function (current, upcoming, repeat) {
    if (!current) {
      return '<div class="empty"><span class="empty__icon">' + icons.queue + '</span><h3>Your queue is empty</h3><p>Play a song, album or playlist to fill it.</p></div>';
    }
    var note = repeat === 'all' ? 'Repeat is on — playback starts over from the top.' : (repeat === 'one' ? 'Repeat one is on — this song loops.' : 'Nothing else is queued after this song.');
    return '<h3 class="queue__label">Now playing</h3>' +
      '<ul class="track-list track-list--compact"><li class="track-row is-current" data-track="' + current.id + '"><span class="track-row__main track-row__main--static">' +
        '<img class="track-row__art" src="' + current.cover + '" width="48" height="48" alt="">' +
        '<span class="track-row__text"><span class="track-row__title">' + esc(current.title) + '</span><span class="track-row__artist">' + esc(current.artist) + '</span></span>' +
      '</span></li></ul>' +
      '<div class="queue__next"><h3 class="queue__label">Next up</h3>' +
        (upcoming.length ? '<button class="link-btn" type="button" data-action="clear-upcoming">Clear</button>' : '') + '</div>' +
      (upcoming.length
        ? '<ul class="track-list track-list--compact">' + upcoming.map(function (t, i) { return trackRow(t, i + 1, { ctx: 'queue', queue: true }); }).join('') + '</ul>'
        : '<p class="hint">' + note + '</p>');
  };

  /** "Add to playlist / queue" sheet for one song. */
  views.trackMenu = function (track, playlists, isInPlaylist) {
    return '<header class="modal__head">' +
        '<img src="' + track.cover + '" width="48" height="48" alt="">' +
        '<div><h2 id="modal-title">' + esc(track.title) + '</h2><p>' + esc(track.artist) + '</p></div>' +
        '<button class="icon-btn" type="button" data-action="close-modal" aria-label="Close">' + icons.x + '</button></header>' +
      '<div class="menu">' +
        '<button class="menu__item" type="button" data-action="play-next" data-track-id="' + track.id + '">' + icons.next + '<span>Play next</span></button>' +
        '<button class="menu__item" type="button" data-action="add-queue" data-track-id="' + track.id + '">' + icons.queue + '<span>Add to queue</span></button>' +
      '</div>' +
      '<h3 class="menu__label">Playlists</h3>' +
      '<div class="menu">' + playlists.map(function (playlist) {
        var inList = isInPlaylist(playlist.id, track.id);
        return '<button class="menu__item' + (inList ? ' is-checked' : '') + '" type="button" data-action="toggle-in-playlist" data-playlist-id="' + esc(playlist.id) + '" data-track-id="' + track.id + '" aria-pressed="' + inList + '">' +
          '<span class="menu__check">' + (inList ? icons.check : icons.plus) + '</span><span>' + esc(playlist.name) + '</span></button>';
      }).join('') +
        '<button class="menu__item menu__item--accent" type="button" data-action="new-playlist" data-track-id="' + track.id + '">' + icons.plus + '<span>New playlist…</span></button>' +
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
  M.format = { time: formatTime, esc: esc };
})(globalThis.Meloop = globalThis.Meloop || {});
