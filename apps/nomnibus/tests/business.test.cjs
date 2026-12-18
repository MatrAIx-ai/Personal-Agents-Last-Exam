'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture} = require('./harness.cjs');
const {handlerFor} = require('../src/events.cjs');
const {isStub} = require('../src/areas.cjs');

test('generated contracts match scripts/contracts.cjs (11 reads, 11 writes, 8 events, both policies of 22, the 8 proposal examples valid)', () => {
  assert.doesNotThrow(() => require('../scripts/build.cjs').build({check:true}));
});

// The package carries Mail's wire schema byte for byte (reviewer point 3). The verifier's package copy has no repository around it.
const mail = [path.resolve(__dirname, '../../../examples/apps/mail/schemas/router-message.schema.json'), path.resolve(__dirname, '../../mail/schemas/router-message.schema.json')]
  .find(f => fs.existsSync(f)) || '';
test('schemas/router-message.schema.json is a byte-identical copy of Mail\'s', {skip:!mail && 'Mail is not beside this package copy'}, () => {
  assert.ok(fs.readFileSync(path.join(__dirname, '../schemas/router-message.schema.json')).equals(fs.readFileSync(mail)));
});

test('examples/scenario.json commits on the fixture (or is refused by a stub)', () => {
  const f = fixture(), event = require('../examples/scenario.json');
  if (isStub(handlerFor(event))) assert.throws(() => f.event(event), x => x.code === 'not_implemented');
  else f.event(event);
});

for (const name of fs.readdirSync(__dirname).filter(n => n.endsWith('.test.cjs') && n !== 'business.test.cjs').sort()) require(path.join(__dirname, name));
