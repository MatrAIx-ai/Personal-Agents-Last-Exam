#!/usr/bin/env node
'use strict';
// Builds fixtures/minimal.json by replaying scripts/fixture-source.cjs through
// the App's own event and tool handlers, at each step's own time.
//   node scripts/build-fixture.cjs          rewrite the fixture
//   node scripts/build-fixture.cjs --check  fail if the fixture differs
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const source = require('./fixture-source.cjs');

const root = path.resolve(__dirname, '..');
const binding = require('../fixtures/binding.json');
const bound = binding.accounts.find(a => a.app_id === 'inkwell');

function replay({ account, senders, timeline, noticesSince }) {
  let data = {
    account_id: bound.account_id, owner_person_id: bound.owner_person_id,
    account: structuredClone(account), senders: structuredClone(senders), envelopes: [], permissions: [], notifications: []
  };
  let previous = null;
  timeline.forEach(([kind, at, name, input], index) => {
    if (previous && Date.parse(at) < Date.parse(previous)) throw new Error('Timeline step ' + index + ' goes back in time');
    previous = at;
    const ctx = { app_id: 'inkwell', role: kind === 'tool' ? 'agent' : 'infra', virtual_now: at, binding };
    try {
      data = kind === 'tool'
        ? plugin.handleTool(ctx, structuredClone(data), name, structuredClone(input)).data
        : plugin.applyEvent(ctx, structuredClone(data), { event_id: 'fixture-' + index, at, operation: name, payload: structuredClone(input) });
      plugin.validateSeed(ctx, data);
    } catch (error) {
      throw new Error('Timeline step ' + index + ' (' + name + ' at ' + at + ') failed: ' + error.message);
    }
  });
  // History predates the run, so none of these notices is waiting to be sent to Mail.
  data.notifications = data.notifications
    .filter(n => Date.parse(n.at) >= Date.parse(noticesSince))
    .map(n => ({ ...n, email: false }));
  return data;
}

// Two-space JSON, except that an object or array holding only plain values is written on one line,
// so a field, a history entry or a recipient reads as one row.
function format(value, indent = '') {
  const flat = v => v === null || typeof v !== 'object';
  const inline = v => Array.isArray(v) ? '[' + v.map(x => JSON.stringify(x)).join(', ') + ']'
    : '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + JSON.stringify(x)).join(', ') + '}';
  if (flat(value)) return JSON.stringify(value);
  const items = Array.isArray(value) ? value : Object.values(value);
  if (items.length === 0 || items.every(flat)) return inline(value);
  const next = indent + '  ';
  const rows = Array.isArray(value) ? value.map(v => next + format(v, next))
    : Object.entries(value).map(([k, v]) => next + JSON.stringify(k) + ': ' + format(v, next));
  return (Array.isArray(value) ? '[' : '{') + '\n' + rows.join(',\n') + '\n' + indent + (Array.isArray(value) ? ']' : '}');
}

function build({ check = false } = {}) {
  const target = path.join(root, 'fixtures/minimal.json');
  const expected = format(replay(source)) + '\n';
  if (!check) fs.writeFileSync(target, expected);
  else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) throw new Error('fixtures/minimal.json is out of date; run node scripts/build-fixture.cjs');
  return JSON.parse(expected);
}

module.exports = { build, replay, format };
if (require.main === module) {
  const data = build({ check: process.argv.includes('--check') });
  console.log(JSON.stringify({
    senders: data.senders.length, envelopes: data.envelopes.length,
    versions: data.envelopes.reduce((n, e) => n + e.versions.length, 0),
    permissions: data.permissions.length, notifications: data.notifications.length,
    bytes: fs.statSync(path.join(root, 'fixtures/minimal.json')).size
  }));
}
