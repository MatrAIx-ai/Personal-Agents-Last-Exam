'use strict';
// The shared core: one-time codes, hashing, keys, randomness, plans, access levels
// and the wording of organization events.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('../src/core/crypto.cjs');
const {stream} = require('../src/core/random.cjs');
const plans = require('../src/core/plans.cjs');
const access = require('../src/core/access.cjs');
const orgEvents = require('../src/core/org-events.cjs');
const items = require('../src/core/items.cjs');
const WORDS = require('../src/wordlist.cjs');
const {seedWith, inView} = require('./support.cjs');

test('one-time codes: RFC 6238 test vectors for SHA-1, SHA-256 and SHA-512', () => {
  const keys = {sha1:'12345678901234567890', sha256:'12345678901234567890123456789012', sha512:'1234567890123456789012345678901234567890123456789012345678901234'};
  const table = [[59, '94287082', '46119246', '90693936'], [1111111109, '07081804', '68084774', '25091201'], [1111111111, '14050471', '67062674', '99943326'],
    [1234567890, '89005924', '91819424', '93441116'], [2000000000, '69279037', '90698825', '38618901'], [20000000000, '65353130', '77737706', '47863826']];
  for (const [time, ...codes] of table) {
    ['sha1', 'sha256', 'sha512'].forEach((algorithm, i) => assert.equal(crypto.totp(Buffer.from(keys[algorithm]), time, {digits:8, algorithm}), codes[i], algorithm + ' at ' + time));
  }
});

test('one-time codes: keys and otpauth URIs as the authenticator key field takes them, and the drift window', () => {
  const key = 'JBSWY3DPEHPK3PXP', at = '2026-12-28T09:00:10-05:00', seconds = Date.parse(at) / 1000;
  assert.deepEqual(crypto.totpCode('jbsw y3dp ehpk 3pxp', at), {code:crypto.totp(crypto.base32Decode(key), seconds), period:30, remaining:20});
  const uri = crypto.parseTotp('otpauth://totp/Bank:rina?secret=' + key + '&digits=8&period=60&algorithm=SHA256');
  assert.deepEqual([uri.digits, uri.period, uri.algorithm], [8, 60, 'sha256']);
  for (const bad of ['', 'otpauth://hotp/x?secret=' + key, 'otpauth://totp/x?secret=' + key + '&digits=5', 'not base32 1!']) assert.equal(crypto.parseTotp(bad), null, bad);
  // Codes one step either side count; two steps away do not.
  const code = step => crypto.totp(crypto.base32Decode(key), seconds + step * 30);
  assert.deepEqual([-2, -1, 0, 1, 2].map(step => crypto.totpMatches(key, at, code(step))), [false, true, true, true, false]);
  assert.equal(crypto.base32Encode(crypto.base32Decode(key)), key);
});

test('hashes, fingerprint phrases and SSH keys', () => {
  const random = stream('test-seed', 'hash'), record = crypto.saltedHash('correct horse', random);
  assert.deepEqual([crypto.verifySecret('correct horse', record), crypto.verifySecret('correct horse ', record), crypto.verifySecret(undefined, record)], [true, false, false]);
  assert.equal(crypto.sha1Hex('password'), '5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8');
  const phrase = crypto.fingerprintPhrase('account:x');
  assert.ok(phrase.split('-').length === 5 && phrase.split('-').every(w => WORDS.includes(w)) && phrase === crypto.fingerprintPhrase('account:x'));
  // RFC 8032's first test key: the all-zero seed has a known public key.
  const key = crypto.sshKeyFromSeed(Buffer.alloc(32), 7), blob = Buffer.from(key.public_key.split(' ')[1], 'base64');
  assert.equal(blob.subarray(-32).toString('hex'), '3b6a27bcceb6a42d62a3a8d02a6f0d73653215771de243a63ac048a18b59da29');
  assert.match(key.private_key, /^-----BEGIN OPENSSH PRIVATE KEY-----\n([A-Za-z0-9+/=]{1,70}\n)+-----END OPENSSH PRIVATE KEY-----\n$/);
  assert.match(key.fingerprint, /^SHA256:[A-Za-z0-9+/]{43}$/);
});

test('randomness is a fixed stream per label, uniform over the range asked for', () => {
  const a = stream('seed', 'label'), b = stream('seed', 'label'), c = stream('seed', 'other');
  const draws = s => Array.from({length:50}, () => s.int(7));
  const first = draws(a);
  assert.deepEqual(first, draws(b));
  assert.notDeepEqual(first, draws(c));
  assert.ok(first.every(n => n >= 0 && n < 7));
  assert.ok(Array.from({length:200}, () => a.int(100000)).every(n => n < 100000));
});

test('Premium comes from a personal subscription or an organization plan that gives it', () => {
  const now = '2026-12-28T09:00:00-05:00';
  inView(structuredClone(require('../fixtures/minimal.json')), data => {
  assert.equal(plans.premiumSource(data, now), 'organization');
  for (const org of data.organizations) org.plan = 'free';
  assert.equal(plans.premiumSource(data, now), null);
  data.account.premium = {status:'pending_cancellation', since:'2026-01-02T00:00:00-05:00', renews_on:'2027-01-02', canceled_at:now, cancel_reason:'other'};
  assert.equal(plans.premiumSource(data, now), 'personal');
  assert.equal(plans.personalPremiumStatus(data.account.premium, '2027-01-02T00:00:00-05:00', 'America/New_York'), 'canceled');
  assert.equal(plans.personalPremiumStatus(data.account.premium, '2027-01-01T23:59:59-05:00', 'America/New_York'), 'pending_cancellation');
  });
  assert.deepEqual(Object.keys(plans.PLANS).filter(p => plans.PLANS[p].events), ['teams', 'enterprise']);
});

test('access levels combine as the server combines a member\'s direct and group entries', () => {
  const seed = seedWith(s => {
    const o = s.organizations[0];
    o.plan = 'teams';
    o.groups = [{id:'group-1', name:'Parents', external_id:null, member_ids:['member-1']}];
  });
  inView(seed, () => {
  const org = seed.organizations[0];
  // Boundary table: [direct level, group level, read only, hide passwords, manage].
  const table = [['view', null, true, false, false], ['view_hidden', 'view', true, false, false], ['view_hidden', 'edit_hidden', false, true, false],
    ['view', 'edit', false, false, false], ['edit_hidden', 'manage', false, false, true], [null, 'view_hidden', true, true, false], [null, null]];
  for (const [direct, group, ...expected] of table) {
    const collection = {id:'collection-9', name:'x', external_id:null, access:[...(direct ? [{member_id:'member-1', group_id:null, level:direct}] : []),
      ...(group ? [{member_id:null, group_id:'group-1', level:group}] : [])]};
    const got = access.collectionAccess(org, collection);
    assert.deepEqual(got && [got.read_only, got.hide_passwords, got.manage], expected.length ? expected : null, direct + '+' + group);
  }
  });
  assert.deepEqual(Object.values(access.LEVELS).map(l => l.label), ['View items, hidden passwords', 'View items', 'Edit items, hidden passwords', 'Edit items', 'Manage']);
});

test('organization events read as the Event logs page writes them', () => {
  const org = {name:'Okafor Family'}, e = (type, fields) => orgEvents.describe({type, item_id:null, member_id:null, collection_id:null, group_id:null,
    policy_type:null, send_id:null, ...fields}, org);
  assert.equal(e(1000), 'Logged in');
  assert.equal(e(1107, {item_id:'item-12'}), 'Viewed item item-12.');
  assert.equal(e(1105, {item_id:'item-3'}), 'Moved item item-3 to Okafor Family vault.');
  assert.equal(e(1511, {member_id:'member-3'}), 'Revoked Okafor Family vault access for member-3.');
  assert.equal(e(1300, {collection_id:'collection-12'}), 'Created shared folder collection-12.');
  assert.equal(e(1118, {item_id:'item-1'}), '');
  assert.equal(e(2510, {send_id:'send-1', member_id:'member-1'}), 'Accessed text Send send-1 created by member-1');
  // Two-digit counters stay whole, so member-12 never reads as member-1.
  assert.ok(e(2510, {send_id:'send-12', member_id:'member-12'}).endsWith('send-12 created by member-12'));
  assert.deepEqual([orgEvents.deviceName('mobile_ios'), orgEvents.clientName('web_chrome')], ['Mobile - iOS', 'Web vault - Chrome']);
});

test('a card number sets the brand when its pattern matches', () => {
  const table = [['4111 1111 1111 1111', 'Visa'], ['378282246310005', 'Amex'], ['5555555555554444', 'Mastercard'], ['2223000048400011', 'Mastercard'],
    ['6011111111111117', 'Discover'], ['36227206271667', 'Diners Club'], ['3530111333300000', 'JCB'], ['9400275839264735', null]];
  for (const [number, brand] of table) assert.equal(items.cardBrand(number), brand, number);
});
