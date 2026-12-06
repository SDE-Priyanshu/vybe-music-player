/**
 * data.js — the music catalogue.
 * All audio is by Kevin MacLeod (incompetech.com), licensed CC BY 4.0.
 * Album groupings and playlists are Meloop's own demo collections.
 */
(function (M) {
  'use strict';

  var AUDIO = 'assets/audio/';
  var COVERS = 'assets/covers/';
  var ARTIST = 'Kevin MacLeod';

  /** Build one track record. `duration` is in seconds (used before metadata loads). */
  function track(id, title, genre, albumId, duration) {
    return {
      id: id,
      title: title,
      artist: ARTIST,
      genre: genre,
      albumId: albumId,
      duration: duration,
      src: AUDIO + id + '.mp3',
      // CC BY 4.0 allows copies, so the bundled songs can be saved for offline listening too.
      downloadUrl: AUDIO + id + '.mp3',
      cover: COVERS + id + '.jpg'
    };
  }

  M.tracks = [
    track('carefree', 'Carefree', 'Acoustic', 'daylight', 205),
    track('wallpaper', 'Wallpaper', 'Electronic', 'daylight', 220),
    track('night-on-the-docks-sax', 'Night on the Docks – Sax', 'Jazz', 'after-hours', 174),
    track('lobby-time', 'Lobby Time', 'Jazz', 'after-hours', 193),
    track('local-forecast-elevator', 'Local Forecast – Elevator', 'Lounge', 'after-hours', 189),
    track('deep-haze', 'Deep Haze', 'Ambient', 'drift', 122),
    track('dreamy-flashback', 'Dreamy Flashback', 'Ambient', 'drift', 127)
  ];

  M.tracksById = {};
  M.tracks.forEach(function (t) { M.tracksById[t.id] = t; });

  M.albums = [
    { id: 'after-hours', title: 'After Hours', subtitle: 'Smoky jazz and lounge', cover: COVERS + 'night-on-the-docks-sax.jpg' },
    { id: 'daylight', title: 'Daylight', subtitle: 'Bright and easygoing', cover: COVERS + 'carefree.jpg' },
    { id: 'drift', title: 'Drift', subtitle: 'Ambient and dreamlike', cover: COVERS + 'deep-haze.jpg' }
  ];
  M.albums.forEach(function (album) {
    album.artist = ARTIST;
    album.trackIds = M.tracks.filter(function (t) { return t.albumId === album.id; }).map(function (t) { t.album = album.title; return t.id; });
  });

  /** Order shown in the "Popular tracks" section. */
  M.popularIds = ['wallpaper', 'night-on-the-docks-sax', 'carefree', 'local-forecast-elevator', 'dreamy-flashback'];

  /** Sample playlists used on first run; afterwards the saved copy in localStorage wins. */
  M.defaultPlaylists = [
    { id: 'late-night-lounge', name: 'Late Night Lounge', description: 'Low lights, slow sax, no rush.', isDefault: true,
      trackIds: ['night-on-the-docks-sax', 'lobby-time', 'local-forecast-elevator'] },
    { id: 'deep-focus', name: 'Deep Focus', description: 'Calm textures to help you concentrate.', isDefault: true,
      trackIds: ['deep-haze', 'dreamy-flashback', 'wallpaper'] },
    { id: 'sunny-side-up', name: 'Sunny Side Up', description: 'Easy, upbeat tunes for a good morning.', isDefault: true,
      trackIds: ['carefree', 'local-forecast-elevator', 'wallpaper', 'lobby-time'] },
    { id: 'meloop-essentials', name: 'Meloop Essentials', description: 'Every demo track in one place.', isDefault: true,
      trackIds: M.tracks.map(function (t) { return t.id; }) }
  ];
})(globalThis.Meloop = globalThis.Meloop || {});
