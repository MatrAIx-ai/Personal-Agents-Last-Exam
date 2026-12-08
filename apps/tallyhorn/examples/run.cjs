'use strict';
// App-only walkthrough: apply the approved injury-update example (Tobias Oyelaran, questionable at 3:10 pm on Monday
// 30 November) and show how he and his Monday game read before and after it.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const tobias = () => {
  const p = f.call('tallyhorn.players.get', {player_id: 'pl-tobias-oyelaran'}).player;
  return {injury_status: p.injury.status, note: p.injury.note, updated_at: p.injury.updated_at, fantasy_team: p.fantasy.fantasy_team_name};
};
const before = tobias();
f.event(require('./scenario.json'));
const after = tobias();
assert.equal(before.injury_status, 'active');
assert.equal(after.injury_status, 'questionable');
const game = f.call('tallyhorn.games.list', {team_id: 'tm-grebes', date: '2026-11-30'}).games[0];
console.log(JSON.stringify({
  app: 'tallyhorn', clock: f.ctx.virtual_now,
  tobias_oyelaran: {before, after},
  his_next_game: {game_id: game.game_id, teams: game.away_team.name + ' at ' + game.home_team.name, status: game.status, local_starts_at: game.local_starts_at,
    fantasy_week: game.fantasy_week},
  activity: f.data.activity.map(r => ({seq: r.seq, at: r.at, actor: r.actor, action: r.action, object_id: r.object_id, event_id: r.event_id})),
}, null, 2));
