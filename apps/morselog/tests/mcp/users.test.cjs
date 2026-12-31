'use strict';
// Every synthetic user of seeds/index.json, loaded once through real Core (Infra MCP, env.load_seed) with the binding that is
// theirs, and read back as an Agent: tools/load-seed.cjs --user does both and compares the stored data with the file.
// Run from the repository root (not part of `npm test`, which runs the App alone):
//   node --test apps/morselog/tests/mcp/users.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {loadAll} = require('../../tools/users/coverage.cjs');
const {users} = require('../../seeds/index.json');

const cities = [...new Set(users.map(u => u.city))], results = new Map();
test.before(() => loadAll(users, (u, r) => results.set(u.id, r)));

for (const city of cities) test('users: ' + city + ': each seed loads through Core and reads back as it was written', () => {
  for (const u of users.filter(x => x.city === city)) {
    const r = results.get(u.id);
    assert.equal(r.status, 'ok', u.id + ': ' + r.status);
    assert.deepEqual([r.stored_equals_seed, r.records, r.seed_sha256, r.loaded], [true, u.records, u.sha256, r.app_objects], u.id);
    assert.ok(r.agent_view.comparison_day.entries > 0, u.id);
  }
});
