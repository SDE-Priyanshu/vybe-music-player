/**
 * config.js — settings you may edit.
 *
 * jamendoClientId: your free Jamendo API client ID.
 *   1. Create an account at https://devportal.jamendo.com
 *   2. Open "My applications", create an app and copy its "Client ID"
 *   3. Paste it between the quotes below
 *
 * The client ID is a public identifier (it is sent in every search request
 * from the browser). Never put the Jamendo "client secret" here.
 * If this stays empty, Meloop asks for the ID on the Discover page and
 * remembers it in this browser only.
 */
(function (M) {
  'use strict';

  M.config = {
    jamendoClientId: '207bbb9f',
    jamendoApiBase: 'https://api.jamendo.com/v3.0',
    searchPageSize: 30
  };
})(globalThis.Meloop = globalThis.Meloop || {});
