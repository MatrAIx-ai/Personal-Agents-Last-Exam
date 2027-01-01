#!/usr/bin/env node
'use strict';
// Writes tools.json, schemas/seed.schema.json, schemas/events.schema.json and the
// derived operation/event lists in app.json and contribution/contribution.json.
const fs = require('node:fs'), path = require('node:path');
const {seed, events, tools, EVENT_PAYLOADS} = require('./defs.cjs');
const root = path.resolve(__dirname, '..'), check = process.argv.includes('--check');
const ADMIN = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'];

function write(rel, value) {
  const file = path.join(root, rel), text = JSON.stringify(value, null, 2) + '\n';
  if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) throw Error('Generated file drift: ' + rel); return; }
  fs.writeFileSync(file, text);
}
const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

write('tools.json', tools);
write('schemas/seed.schema.json', seed);
write('schemas/events.schema.json', events);

const app = read('app.json');
app.event_types = Object.keys(EVENT_PAYLOADS);
write('app.json', app);

const c = read('contribution/contribution.json');
for (const surface of c.interfaces) {
  if (surface.audience[0] === 'agent') surface.operations = tools.map(t => ({name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent'}));
  if (surface.audience[0] === 'infra') surface.operations = ADMIN.map(name => ({name, effect: 'admin', caller: 'infra'}));
}
c.events.accepts = Object.keys(EVENT_PAYLOADS).map(type => ({type, schema_ref: 'schemas/events.schema.json', status: 'implemented'}));
write('contribution/contribution.json', c);
console.log(check ? 'Generated files match dev/defs.cjs.' : 'Wrote ' + tools.length + ' tools and ' + Object.keys(EVENT_PAYLOADS).length + ' event types.');
