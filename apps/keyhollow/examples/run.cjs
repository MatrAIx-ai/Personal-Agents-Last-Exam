'use strict';
// Applies examples/scenario.json to the default seed, the family dataset, without a host
// and shows what changed: Marcus Castillo changes the shared PECO password from his
// phone, so the old password moves into the item's password history and a revision names him.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const app = require('../app.json');
const f = fixture({seed:require('../' + app.fixtures.seed), binding:require('../' + app.fixtures.binding), now:require('../fixtures/clock.json').initial_time});
const id = require('./scenario.json').payload.item_id;
const before = f.call('keyhollow.item.get', {id}).item;
f.event(require('./scenario.json'));
const after = f.call('keyhollow.item.get', {id}).item;
assert.notDeepEqual(after, before);
console.log(JSON.stringify({app:'keyhollow', event:require('./scenario.json').event_id, item:after.id,
  revision:after.revisions.at(-1), password_history:after.password_history, revision_date:after.revision_date}, null, 2));
