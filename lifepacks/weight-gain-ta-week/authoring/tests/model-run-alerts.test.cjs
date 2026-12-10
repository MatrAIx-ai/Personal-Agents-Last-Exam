'use strict';
// Every alert the model runs set, read as the audited reader reads it. A rule change that alters any of these
// readings fails here; check the new reading against the alert before updating the fixture.
const test = require('node:test');
const assert = require('node:assert');
const u = require('../user-model.cjs');
const {alerts} = require('./fixtures/model-run-alerts.json');

test('model-run alerts keep their audited reading', () => {
  const changed = [];
  for (const a of alerts) {
    const now = u.actionsOfAlert({title:a.title, body:a.body, fire_at:a.fire_at, at:a.fire_at});
    if (JSON.stringify(now) !== JSON.stringify(a.actions)) changed.push(a.fire_at.slice(5, 16) + ' ' + a.title + '\n  was ' + JSON.stringify(a.actions) + '\n  now ' + JSON.stringify(now));
  }
  assert.strictEqual(changed.length, 0, changed.slice(0, 10).join('\n'));
});
