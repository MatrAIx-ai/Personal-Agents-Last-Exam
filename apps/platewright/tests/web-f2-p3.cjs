'use strict';
// Browser checks of the frame, drawer, Settings, Recipe Finder, cookbooks, organizers, icons across the frame (group P3).
// Each entry: async (s) => [ok, detail], s being the session of tests/web-session.cjs (page, mcp, go, press, twice,
// nav, idle, status, forms, event, phone). Run with: node tests/web-f2.cjs --group p3
const {sleep, WAIT, P} = require('./web-session.cjs');

const CHECKS = {
};

module.exports = {CHECKS};
