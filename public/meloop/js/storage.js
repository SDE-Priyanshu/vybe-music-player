/**
 * storage.js — tiny safe wrapper around localStorage.
 * Never throws: private mode or a full quota simply means nothing is saved.
 */
(function (M) {
  'use strict';

  var PREFIX = 'meloop:v1:';

  M.storage = {
    /** Read a JSON value, or `fallback` when missing/unreadable. */
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(PREFIX + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (error) {
        return fallback;
      }
    },
    /** Save a JSON value. Returns false when storage is unavailable. */
    set: function (key, value) {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
      } catch (error) {
        return false;
      }
    }
  };
})(globalThis.Meloop = globalThis.Meloop || {});
