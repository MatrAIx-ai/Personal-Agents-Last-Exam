'use strict';
// Browser checks of the recipe home: cards with heart, stars and menu, sort, Reset, Random, favourites, Toggle View (group P1).
// Each entry: async (s) => [ok, detail], s being the session of tests/web-session.cjs (page, mcp, go, press, twice,
// nav, idle, status, forms, event, phone). Run with: node tests/web-f2.cjs --group p1
const {sleep, WAIT, P} = require('./web-session.cjs');

const CHECKS = {
};

module.exports = {CHECKS};
