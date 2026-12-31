'use strict';
// Small helpers shared by the suites.
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');

// The smoke fixture's test master password, recorded in the README's Data section.
const MASTER = 'kh-test-Lantern-Harbor-2026';
// The fixture account's time zone. The browser tests give it to every browser context,
// because the public pages show dates in the browser's own zone, as the web vault does,
// and a run must not depend on the zone of the computer it runs on.
const ZONE = require('../fixtures/minimal.json').account.time_zone;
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
// The household organization alone, on the Free plan with its first two members, so no
// organization gives the account Premium.
function freeHousehold(s) {
  const kept = ['member-1', 'member-2'];
  s.organizations = s.organizations.slice(0, 1);
  const org = s.organizations[0];
  Object.assign(org, {plan:'free', seats:2, subscription:null});
  org.members = org.members.filter(m => kept.includes(m.id));
  for (const c of org.collections) c.access = c.access.filter(a => a.member_id === null || kept.includes(a.member_id));
}
const event = (id, at, operation, payload) => ({event_id:id, at, operation, payload});
// A file as a tool takes it: base64 bytes and their SHA-256.
const file = (filename, text, mime_type = 'text/plain') => {
  const base64 = Buffer.from(text).toString('base64');
  return {filename, mime_type, base64, sha256:require('node:crypto').createHash('sha256').update(Buffer.from(text)).digest('hex')};
};
const invalidSeed = (edit, pattern) => assert.throws(() => fixture({seed:seedWith(edit)}),
  error => error.code === 'invalid_seed' && (!pattern || pattern.test(error.message)) || assert.fail(error.code + ': ' + error.message));
module.exports = {fixture, rejects, seedWith, onPlan, freeHousehold, event, file, invalidSeed, MASTER, ZONE};
