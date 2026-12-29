'use strict';
// Applies the example event (Marek's 14...Bxh2+) to fresh fixture data and shows the
// resulting state change and the fair-play lock.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const before = f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game;
f.event(require('./scenario.json'));
const after = f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game;
assert.equal(after.moves.length, before.moves.length + 1);
let locked = null;
try { f.call('kingsrow.analysis.position', {game_id: 'g-marek-09'}); } catch (e) { locked = e.code; }
assert.equal(locked, 'position_from_ongoing_game');
console.log(JSON.stringify({app: 'kingsrow', before: {ply: before.ply, last_move: before.last_move, my_turn: before.my_turn},
  after: {ply: after.ply, last_move: after.last_move, my_turn: after.my_turn, move_deadline: after.move_deadline, analysis: locked}}, null, 2));
