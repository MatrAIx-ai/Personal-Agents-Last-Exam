'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(app, rel), 'utf8');

test('the pages call only declared tools (no env.*), and gui.json keeps reviewer on top with agent and user in pale.web', () => {
  const gui = JSON.parse(read('contribution/gui.json'));
  assert.deepEqual(gui.audience, ['reviewer']);
  const web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  assert.deepEqual(web.audience, ['agent', 'user']);
  for (const ref of [web.page, web.controller, web.style, web.icon, gui.renderer_ref]) assert.ok(fs.existsSync(path.join(app, ref)), ref);
  const source = read(web.controller), tools = new Map(JSON.parse(read('tools.json')).map(t => [t.name, t]));
  const used = new Set([...source.matchAll(/T\+'([a-z_.]+)'/g)].map(m => 'nomnibus.' + m[1]));
  assert.deepEqual([...used].filter(n => !tools.has(n)), []);
  for (const n of ['week.get', 'menu.get', 'dishes.get', 'orders.list', 'orders.get', 'budget.get', 'days.pick', 'days.confirm', 'days.skip', 'days.set_office', 'payment.set_default', 'payment.pay_due',
    'profile.get', 'profile.update', 'ratings.list', 'ratings.set', 'reports.list', 'orders.report'])
    assert.ok(used.has('nomnibus.' + n), n);
  assert.ok(!/env\./.test(source));
});
