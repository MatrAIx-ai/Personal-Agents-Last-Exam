'use strict';
// Browser checks of the planner: Weeks and Days, drag and Move, Random, note-only meals, meal-plan rules (group P4).
// Each entry: async (s) => [ok, detail], s being the session of tests/web-session.cjs (page, mcp, go, press, twice,
// nav, idle, status, forms, event, phone). Run with: node tests/web-f2.cjs --group p4
const {sleep, WAIT, P} = require('./web-session.cjs');

const CHECKS = {
};

module.exports = {CHECKS};
