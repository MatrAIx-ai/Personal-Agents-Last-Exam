'use strict';
// Browser checks of the shopping lists and labels: several lists, label sections, Move to list, the labels page (group P5).
// Each entry: async (s) => [ok, detail], s being the session of tests/web-session.cjs (page, mcp, go, press, twice,
// nav, idle, status, forms, event, phone). Run with: node tests/web-f2.cjs --group p5
const {sleep, WAIT, P} = require('./web-session.cjs');

const CHECKS = {
};

module.exports = {CHECKS};
