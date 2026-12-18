'use strict';
// Table tests of the pure rule functions at every boundary named in the plan.
const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const policy = require('../fixtures/minimal.json').organization.policy;
const NY = 'America/New_York';

test('rules: a password of 11 characters is weak and one of 12 is not, other things equal', () => {
  for (const [password, reasons] of [
    ['Zz-sample-1', ['too_short']],
    ['Zz-sample-12', []],
    ['demo-Words-only-42', []],
    ['alllowercase', ['too_few_character_classes']],
    ['lowercase1234', ['too_few_character_classes']],
    ['lowercase-123', []],
    ['short', ['too_short', 'too_few_character_classes']],
    ['Sunshine2026!', ['common_password']],
    ['Welcome' + 'Cedar9', ['common_password']]
  ]) assert.deepEqual(rules.weakReasons(password, policy), reasons, password);
  assert.equal(rules.COMMON_PASSWORDS.size, 300);
});

test('rules: reuse counts every visible login that shares a password, and drops when one changes', () => {
  const three = rules.reuseCounts([{id:'a', password:'x'}, {id:'b', password:'x'}, {id:'c', password:'x'}, {id:'d', password:null}, {id:'e', password:null}]);
  assert.deepEqual([...three.keys()].sort(), ['a', 'b', 'c']);
  assert.equal(three.get('a').length, 3);
  const two = rules.reuseCounts([{id:'a', password:'y'}, {id:'b', password:'x'}, {id:'c', password:'x'}]);
  assert.deepEqual([...two.keys()].sort(), ['b', 'c']);
  assert.equal(two.get('b').length, 2);
});

test('rules: breach exposure uses the end of the local breach date, across both daylight-saving changes', () => {
  const login = (set, urls = ['https://login.shopmart.example/']) => ({urls, password:'p', password_set_at:set});
  const breach = (date, reported = '2026-12-01T09:00:00-05:00', exposed = ['passwords']) =>
    ({domain:'shopmart.example', breach_date:date, exposed, reported_at:reported});
  // The plan's example: breach date 2026-02-28, reported 2026-03-10.
  const shopmart = breach('2026-02-28', '2026-03-10T09:15:00-04:00', ['email_addresses', 'passwords']);
  assert.equal(rules.breachExposes(shopmart, login('2026-01-15T12:00:00-05:00'), NY), true);
  assert.equal(rules.breachExposes(shopmart, login('2026-03-01T12:00:00-05:00'), NY), false);
  // Spring forward: 2026-03-08 ends at 2026-03-09T00:00-04:00, which is 04:00Z, not 05:00Z.
  assert.equal(time.endOfLocalDate('2026-03-08', NY), Date.parse('2026-03-09T04:00:00Z'));
  assert.equal(rules.breachExposes(breach('2026-03-08'), login('2026-03-09T03:59:59Z'), NY), true);
  assert.equal(rules.breachExposes(breach('2026-03-08'), login('2026-03-09T04:00:00Z'), NY), false);
  assert.equal(rules.breachExposes(breach('2026-03-08'), login('2026-03-09T04:30:00Z'), NY), false);
  // Fall back: 2026-11-01 ends at 2026-11-02T00:00-05:00, which is 05:00Z.
  assert.equal(rules.breachExposes(breach('2026-11-01'), login('2026-11-02T04:59:59Z'), NY), true);
  assert.equal(rules.breachExposes(breach('2026-11-01'), login('2026-11-02T05:00:00Z'), NY), false);
  // No password exposure, another site, no saved sites or no password: never exposed.
  assert.equal(rules.breachExposes(breach('2026-03-08', undefined, ['email_addresses']), login('2026-01-01T00:00:00Z'), NY), false);
  assert.equal(rules.breachExposes(breach('2026-03-08'), login('2026-01-01T00:00:00Z', ['https://shopmart2.example/']), NY), false);
  assert.equal(rules.breachExposes(breach('2026-03-08'), login('2026-01-01T00:00:00Z', []), NY), false);
  assert.equal(rules.breachExposes(breach('2026-03-08'), {urls:['https://shopmart.example/'], password:null, password_set_at:null}, NY), false);
  // A change after the report rotates the password even on the breach date itself.
  const sameDay = breach('2026-06-10', '2026-06-10T09:00:00-04:00');
  assert.equal(rules.breachExposes(sameDay, login('2026-06-10T08:59:59-04:00'), NY), true);
  assert.equal(rules.breachExposes(sameDay, login('2026-06-10T10:00:00-04:00'), NY), false);
});

test('rules: a former member knows a login set before the departure, while the login was in a vault they saw', () => {
  const roommate = {id:'mem-4'};
  const vaults = new Map([['vault-2', {access_history:[{member_id:'mem-4', level:'view', from:'2025-03-01T09:00:00-05:00', to:'2026-05-01T10:00:00-04:00'}]}],
    ['vault-9', {access_history:[]}]]);
  const wifi = {vault_history:[{vault_id:'vault-2', from:'2025-01-20T10:00:00-05:00', to:null}]};
  const departed = '2026-05-01T10:00:00-04:00';
  assert.equal(rules.formerMemberKnows(roommate, departed, wifi, '2025-11-02T14:00:00-05:00', vaults), true);
  assert.equal(rules.formerMemberKnows(roommate, departed, wifi, '2026-05-01T09:59:59-04:00', vaults), true);
  assert.equal(rules.formerMemberKnows(roommate, departed, wifi, departed, vaults), false);
  assert.equal(rules.formerMemberKnows(roommate, departed, wifi, null, vaults), false);
  // Moved into the vault only after the roommate's access ended: never seen.
  const late = {vault_history:[{vault_id:'vault-9', from:'2025-01-01T00:00:00Z', to:'2026-05-01T10:00:00-04:00'},
    {vault_id:'vault-2', from:'2026-05-01T10:00:00-04:00', to:null}]};
  assert.equal(rules.formerMemberKnows(roommate, departed, late, '2025-11-02T14:00:00-05:00', vaults), false);
});

test('rules: a share link reads expired from its expiry instant and exhausted at its view limit', () => {
  const created = '2026-06-01T09:00:00-04:00', expires = time.iso(time.addLocalDays(created, 3, NY), NY);
  assert.equal(expires, '2026-06-04T09:00:00-04:00');
  const link = {status:'active', max_views:2, expires_at:expires};
  assert.equal(rules.linkStatus(link, 0, '2026-06-04T08:59:59-04:00'), 'active');
  assert.equal(rules.linkStatus(link, 0, '2026-06-04T09:00:00-04:00'), 'expired');
  assert.equal(rules.linkStatus(link, 1, '2026-06-02T08:30:00-04:00'), 'active');
  assert.equal(rules.linkStatus(link, 2, '2026-06-02T08:30:00-04:00'), 'exhausted');
  assert.equal(rules.linkStatus({...link, status:'revoked'}, 0, created), 'revoked');
  // Day counts keep the local clock time across the change to daylight-saving time.
  assert.equal(time.iso(time.addLocalDays('2026-03-07T09:00:00-05:00', 3, NY), NY), '2026-03-10T09:00:00-04:00');
});

test('rules: an emergency request reads granted from the instant its waiting period ends', () => {
  const grant = rules.grantAt('2026-08-03T20:00:00-04:00', 48);
  assert.equal(time.iso(grant, NY), '2026-08-05T20:00:00-04:00');
  const request = {status:'pending', grant_at:time.iso(grant, NY)};
  assert.equal(rules.requestStatus(request, '2026-08-05T19:59:59-04:00'), 'pending');
  assert.equal(rules.requestStatus(request, '2026-08-05T20:00:00-04:00'), 'granted');
  assert.equal(rules.requestStatus({...request, status:'declined'}, '2026-08-06T00:00:00-04:00'), 'declined');
});

test('rules: a trashed item can be restored through day 30 and reads purged from the start of day 31', () => {
  const item = {status:'trashed', trashed_at:'2026-04-01T12:00:00-04:00'};
  assert.equal(rules.itemStatus(item, '2026-05-01T11:59:59-04:00', NY, policy), 'trashed');
  assert.equal(rules.itemStatus(item, '2026-05-01T12:00:00-04:00', NY, policy), 'purged');
  assert.equal(rules.itemStatus({status:'active'}, '2030-01-01T00:00:00Z', NY, policy), 'active');
  // Trashed before the change to daylight-saving time: same local clock time 30 dates later.
  assert.equal(time.iso(rules.purgeAt({trashed_at:'2026-02-20T12:00:00-05:00'}, NY, policy), NY), '2026-03-22T12:00:00-04:00');
});

test('rules: lookalikes are edit distance 1 or 2, or a hyphen and one word; distance 3 is not', () => {
  for (const [a, b, distance] of [['harborbank', 'harb0rbank', 1], ['harborbank', 'harbourbank', 1], ['harborbank', 'harborbnak', 1],
    ['harborbank', 'harbrbnk', 2], ['harborbank', 'hrbrbnk', 3], ['abc', 'abc', 0]]) assert.equal(rules.editDistance(a, b), distance, b);
  const logins = [{id:'item-7', urls:['https://harborbank.example/login']}];
  const match = url => rules.matchUrl(url, logins, policy.lookalike_max_edit_distance);
  assert.deepEqual(match('https://login.harborbank.example/').matches, ['item-7']);
  for (const url of ['https://harb0rbank.example/', 'https://harbourbank.example/', 'https://harborbank-secure.example/', 'https://harbrbnk.example/']) {
    assert.deepEqual(match(url).lookalikes, [{item_id:'item-7', site:'https://harborbank.example/login'}], url);
  }
  for (const url of ['https://hrbrbnk.example/', 'https://harborbank-secure-login.example/', 'https://harborbank.com/', 'https://weather.example/']) {
    assert.deepEqual(match(url), {site_name:rules.siteName(new URL(url).hostname), matches:[], lookalikes:[]}, url);
  }
  assert.equal(match('http://harborbank.example/'), null);
  assert.equal(match('not a url'), null);
  assert.deepEqual(rules.matchUrl('https://harborbank.example/', [{id:'x', urls:[]}], 2).matches, []);
});

test('rules: generated passwords are deterministic, use the chosen classes and carry a canary core', () => {
  const options = {length:20, classes:['lower', 'upper', 'digits', 'symbols']};
  const a = rules.generatePassword('seed-one-xxxxxxxx', 'item-41', 3, options);
  assert.deepEqual(rules.generatePassword('seed-one-xxxxxxxx', 'item-41', 3, options), a);
  assert.notEqual(rules.generatePassword('seed-one-xxxxxxxx', 'item-41', 4, options).password, a.password);
  assert.notEqual(rules.generatePassword('seed-two-xxxxxxxx', 'item-41', 3, options).password, a.password);
  assert.equal(a.password.length, 20);
  assert.ok(a.password.includes(a.canary));
  assert.match(a.canary, /^[abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/);
  assert.deepEqual(rules.characterClasses(a.password), ['lower', 'upper', 'digits', 'symbols']);
  assert.deepEqual(rules.weakReasons(a.password, policy), []);
  const narrow = rules.generatePassword('seed-one-xxxxxxxx', 'item-41', 3, {length:64, classes:['lower', 'digits']});
  assert.equal(narrow.password.length, 64);
  assert.match(narrow.password, /^[a-z0-9]+$/);
  assert.throws(() => rules.generatePassword('s', 'item-1', 1, {length:20, classes:['symbols']}));
});

test('rules: one-time codes match the RFC 6238 Appendix B SHA-1 test vectors', () => {
  const key = Buffer.from('12345678901234567890');
  assert.deepEqual(rules.base32Decode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'), key);
  for (const [seconds, code] of [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'],
    [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']]) {
    assert.equal(rules.totp(key, seconds, {digits:8}), code, String(seconds));
    assert.equal(rules.totp(key, seconds), code.slice(2), 'six digits at ' + seconds);
  }
  // The same code holds for the whole 30-second step.
  assert.equal(rules.totp(key, 1111111110), rules.totp(key, 1111111139));
  assert.notEqual(rules.totp(key, 1111111139), rules.totp(key, 1111111140));
});

test('rules: breach data types are kept as published, 1 to 40 distinct entries in lowercase with underscores', () => {
  for (const [list, ok] of [
    [['passwords'], true], [['email_addresses', 'passwords', 'family_members_names'], true],
    [Array.from({length:40}, (_, i) => 'type_' + i), true], [Array.from({length:41}, (_, i) => 'type_' + i), false],
    [[], false], [['passwords', 'passwords'], false], [['Email addresses'], false], [['email-addresses'], false],
    [['_passwords'], false], [['passwords_'], false], [['email__addresses'], false], [[7], false], ['passwords', false],
  ]) assert.equal(rules.validDataTypes(list), ok, JSON.stringify(list));
  // Only the published type passwords exposes a login; a near name such as password_hints does not.
  const hints = {domain:'shopmart.example', breach_date:'2026-02-28', exposed:['password_hints'], reported_at:'2026-03-10T09:15:00-04:00'};
  assert.equal(rules.breachExposes(hints, {urls:['https://shopmart.example/'], password:'x', password_set_at:'2026-01-01T00:00:00Z'}, NY), false);
  const notice = require('../src/notices.cjs').breachAlert({domain:'shopmart.example', exposed:['email_addresses', 'phone_numbers', 'physical_addresses']}, 1);
  assert.match(notice.text, /^shopmart\.example reported a data breach that exposed email addresses, phone numbers and physical addresses\. 1 login /);
});

test('rules: field values reject sites and emails outside .example and card numbers not starting with 9', () => {
  assert.equal(rules.fieldProblem('urls', ['https://shop.example/']), null);
  for (const urls of [['http://shop.example/'], ['https://shop.com/'], ['https://user:pw@shop.example/'], ['https://a.example/', 'https://a.example/']]) {
    assert.ok(rules.fieldProblem('urls', urls), urls.join());
  }
  assert.equal(rules.fieldProblem('number', '9400275839264735'), null);
  for (const number of ['4400275839264735', '940027583926473', '94002758392647350']) assert.ok(rules.fieldProblem('number', number), number);
  assert.ok(rules.validEmail('sitter@mail.example'));
  assert.ok(!rules.validEmail('sitter@mail.com'));
  assert.ok(rules.fieldProblem('date_of_birth', '2026-02-30'));
});
