'use strict';
// Browser checks of the recipe page and editor: header, round buttons, menu, comments, timeline, I Made This, cook mode, JSON, image (group P2).
// Each entry: async (s) => [ok, detail], s being the session of tests/web-session.cjs (page, mcp, go, press, twice,
// nav, idle, status, forms, event, phone). Run with: node tests/web-f2.cjs --group p2
const {sleep, WAIT, P} = require('./web-session.cjs');

const CHECKS = {
};

module.exports = {CHECKS};
