/**
 * queue.js — pure queue rules (no DOM, no audio), so they are easy to test.
 * Repeat modes: 'off' | 'all' | 'one'.
 */
(function (M) {
  'use strict';

  M.queue = {
    /**
     * Index to play after `index`, or -1 when playback should stop.
     * `isAuto` is true when the current track finished by itself:
     * only then does "repeat one" replay the same track.
     */
    nextIndex: function (index, length, repeat, isAuto) {
      if (length <= 0) return -1;
      if (isAuto && repeat === 'one') return index;
      if (index + 1 < length) return index + 1;
      return repeat === 'all' ? 0 : -1;
    },

    /** Index to play before `index`. Wraps to the end only with "repeat all". */
    previousIndex: function (index, length, repeat) {
      if (length <= 0) return -1;
      if (index > 0) return index - 1;
      return repeat === 'all' ? length - 1 : 0;
    },

    /** Shuffled copy of `ids` with `currentId` kept first, so the playing song is not interrupted. */
    shuffleKeepingCurrent: function (ids, currentId, random) {
      var rng = random || Math.random;
      var rest = ids.filter(function (id) { return id !== currentId; });
      for (var i = rest.length - 1; i > 0; i--) {
        var j = Math.floor(rng() * (i + 1));
        var tmp = rest[i]; rest[i] = rest[j]; rest[j] = tmp;
      }
      return ids.indexOf(currentId) === -1 ? rest : [currentId].concat(rest);
    },

    /**
     * Put `id` right after position `index` (it is moved if already queued).
     * Returns the new list and the new position of the current item.
     */
    insertAfter: function (ids, index, id) {
      var currentId = ids[index];
      if (currentId === id) return { ids: ids.slice(), index: index };
      var next = ids.filter(function (other) { return other !== id; });
      var newIndex = next.indexOf(currentId);
      next.splice(newIndex + 1, 0, id);
      return { ids: next, index: newIndex };
    }
  };
})(globalThis.Meloop = globalThis.Meloop || {});
