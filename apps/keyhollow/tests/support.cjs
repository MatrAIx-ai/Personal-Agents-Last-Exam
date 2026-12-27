'use strict';
// Small helpers shared by the suites.
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');

// The smoke fixture's test master password, recorded in the README's Data section.
const MASTER = 'kh-test-Lantern-Harbor-2026';
// A rejected call or event must name the App's code and leave the data as it was.
function rejects(f, fn, code, pattern) {
  const before = f.data;
  assert.throws(fn, error => {
    if (error.code !== code) assert.fail('Expected ' + code + ', got ' + error.code + ': ' + error.message);
    if (pattern && !pattern.test(error.message)) assert.fail('Message "' + error.message + '" does not match ' + pattern);
    return true;
  });
  assert.deepEqual(f.data, before);
}
// A variant of the packaged seed, changed by `edit`.
function seedWith(edit) {
  const seed = structuredClone(require('../fixtures/minimal.json'));
  edit(seed);
  return seed;
}
// The fixture with its organization on another plan, so event logs and other abilities apply.
const onPlan = (plan, edit = () => {}) => fixture({seed:seedWith(s => { s.organizations[0].plan = plan; s.organizations[0].seats = 6; edit(s); })});
const event = (id, at, operation, payload) => ({event_id:id, at, operation, payload});
// A file as a tool takes it: base64 bytes and their SHA-256.
const file = (filename, text, mime_type = 'text/plain') => {
  const base64 = Buffer.from(text).toString('base64');
  return {filename, mime_type, base64, sha256:require('node:crypto').createHash('sha256').update(Buffer.from(text)).digest('hex')};
};
const invalidSeed = (edit, pattern) => assert.throws(() => fixture({seed:seedWith(edit)}),
  error => error.code === 'invalid_seed' && (!pattern || pattern.test(error.message)) || assert.fail(error.code + ': ' + error.message));
module.exports = {fixture, rejects, seedWith, onPlan, event, file, invalidSeed, MASTER};
