'use strict';
// Reports: the five vault health reports with their plan and visibility rules, Data
// breach, member access, and the event that adds a Have I Been Pwned breach.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, onPlan, event, invalidSeed, MASTER} = require('./support.cjs');
const {HIBP_FIELDS, snake} = require('../src/areas/reference.cjs');

const EMAIL = 'rina.okafor@mail.example';
const VAULT_KINDS = ['exposed_passwords', 'reused_passwords', 'weak_passwords', 'unsecured_websites', 'inactive_two_step'];
const report = (f, args) => f.call('keyhollow.report.get', args).report;
const rows = (f, kind, extra = {}) => report(f, {kind, ...extra}).rows.map(r => r.item_id);
// The family organization on the Free plan with its two confirmed members, and any other
// organization disabled, so no Premium reaches the account.
const freeSeed = s => {
  const [org, ...others] = s.organizations;
  for (const o of others) o.enabled = false;
  Object.assign(org, {plan:'free', seats:2, subscription:null});
  org.members = org.members.filter(m => ['confirmed', 'revoked'].includes(m.status));
  for (const c of org.collections) c.access = c.access.filter(a => org.members.some(m => m.id === a.member_id));
};
const card = {card_number:'9111 2222 3333 4444', exp_month:12, exp_year:2028, security_code:'123', country:'US', postal_code:'19146'};
const access = (collection, level) => s => { s.organizations[0].collections[collection].access.find(a => a.member_id === 'member-1').level = level; };
// Changes a login's saved values in the seed, keeping its newest revision equal to them.
const setLogin = (s, id, patch) => {
  const item = s.items.find(i => i.id === id);
  Object.assign(item.login, patch);
  Object.assign(item.revisions.at(-1).content.login, patch);
};
const login = (f, name, password, uris = [], extra = {}) =>
  f.call('keyhollow.item.create', {type:'login', name, login:{username:null, password, uris:uris.map(uri => ({uri})), ...extra}}).item.id;
// A breach from the fixture, as Have I Been Pwned's API publishes it.
const published = id => {
  const record = require('../fixtures/minimal.json').reference.breaches.find(b => b.id === id);
  return Object.fromEntries(HIBP_FIELDS.map(k => [k, structuredClone(record[snake(k)])]));
};
// The fixture without DoorDash2026, so an event can report it as new.
const withoutDoorDash = (edit = () => {}) => fixture({seed:seedWith(s => {
  s.reference.breaches = s.reference.breaches.filter(b => b.id !== 'DoorDash2026');
  edit(s);
})});
const reported = (id, at, payload) => event(id, at, 'keyhollow.breach.reported', payload);

test('keyhollow.report.get: each vault report lists the fixture\'s logins with its own column, banner and owner filter', () => {
  const f = fixture();
  const exposed = report(f, {kind:'exposed_passwords'});
  assert.deepEqual(exposed.rows.map(r => [r.item_id, r.vault_name, r.times_exposed]),
    [['item-9', 'Okafor Family vault', 14], ['item-2', 'My vault', 3], ['item-8', 'Okafor Family vault', 3]]);
  assert.deepEqual(exposed.banner, {variant:'danger', title:'Exposed passwords found',
    text:'We found 3 items in your vaults that have passwords that were exposed in known data breaches. You should change them to use a new password.'});
  assert.deepEqual(exposed.owner_filter, [{id:'all', label:'All', count:3}, {id:'my_vault', label:'My vault', count:1},
    {id:'organization-1', label:'Okafor Family vault', count:2}]);
  assert.deepEqual(exposed.rows[1], {item_id:'item-2', name:'PECO', subtitle:EMAIL, organization_id:null, vault_name:'My vault', has_attachments:false,
    reprompt:false, can_open:true, times_exposed:3, times_reused:null, weakness:null, instructions_url:null});
  const reused = report(f, {kind:'reused_passwords'});
  assert.deepEqual(reused.rows.map(r => [r.item_id, r.times_reused]), [['item-2', 2], ['item-8', 2]]);
  assert.equal(reused.banner.text, 'We found 2 passwords that are being reused in your vaults. You should change them to a unique value.');
  const weak = report(f, {kind:'weak_passwords'});
  assert.deepEqual(weak.rows.map(r => [r.item_id, r.weakness]), [['item-9', {score:1, label:'Very Weak', variant:'danger'}]]);
  assert.deepEqual([weak.owner_filter, weak.banner.text], [null,
    'We found 1 items in your vault with passwords that are not strong. You should update them to use stronger passwords.']);
  // The IRS login asks for the master password before it opens, but its row is listed like any other.
  const unsecured = report(f, {kind:'unsecured_websites'});
  assert.deepEqual(unsecured.rows.map(r => [r.item_id, r.reprompt, r.subtitle]), [['item-6', true, 'rokafor.tax']]);
  assert.equal(unsecured.title, 'Unsecure websites');
  assert.equal(unsecured.banner.title, 'Unsecured websites found');
  // LinkedIn is archived and still checked; Dropbox is in the trash and is not.
  const twoStep = report(f, {kind:'inactive_two_step'});
  assert.deepEqual(twoStep.rows.map(r => [r.item_id, r.instructions_url]), [['item-3', 'https://www.amazon.com/gp/help/customer/display.html?nodeId=G3PWZPU52FKN7PW4'],
    ['item-4', 'https://safety.google/authentication/'], ['item-5', 'https://www.linkedin.com/help/linkedin/answer/544']]);
  assert.equal(twoStep.banner.text, 'We found 3 website(s) in your vault that may not be configured with two-step login (according to 2fa.directory). ' +
    'To further protect these accounts, you should set up two-step login.');
  // Rows never carry a password.
  for (const kind of VAULT_KINDS) assert.ok(!/kh-|Ama2015/.test(JSON.stringify(report(f, {kind}))), kind);
});

test('keyhollow.report.get: a report with no rows shows "Good news" and its own all-clear text', () => {
  const f = fixture();
  for (const id of ['item-2', 'item-8']) f.call('keyhollow.item.update', {id, login:{password:'kh-fresh-' + id + '-Q7ZK2MX9WT'}});
  f.call('keyhollow.item.update', {id:'item-9', login:{password:'kh-cedar-T6WZ3HN8QD-path'}});
  f.call('keyhollow.item.update', {id:'item-6', master_password:MASTER, login:{uris:[{uri:'https://sa.www4.irs.gov/ola/'}]}});
  for (const id of ['item-3', 'item-4', 'item-5']) f.call('keyhollow.item.update', {id, login:{totp:'JBSWY3DPEHPK3PXP'}});
  const none = {exposed_passwords:'No items in your vault have passwords that have been exposed in known data breaches.',
    reused_passwords:'No logins in your vault have passwords that are being reused.', weak_passwords:'No items in your vault have weak passwords.',
    unsecured_websites:'No items in your vault have unsecured URIs.',
    inactive_two_step:'No websites were found in your vault with a missing two-step login configuration.'};
  for (const kind of VAULT_KINDS) {
    const r = report(f, {kind});
    assert.deepEqual([r.rows, r.count, r.owner_filter, r.banner], [[], 0, null, {variant:'success', title:'Good news', text:none[kind]}], kind);
  }
});

test('keyhollow.report.get: the vault reports need Premium from any source; Data breach is free', () => {
  const g = fixture({seed:seedWith(freeSeed)});
  for (const kind of VAULT_KINDS) rejects(g, () => g.call('keyhollow.report.get', {kind}), 'plan_required', /Premium membership/);
  assert.equal(report(g, {kind:'data_breach'}).count, 2);
  // Premium of the account's own unlocks them, with the Free organization's items, as does a paid organization in the fixture.
  g.call('keyhollow.premium.start', {payment_method:card});
  assert.deepEqual(rows(g, 'exposed_passwords'), ['item-9', 'item-2', 'item-8']);
  assert.deepEqual(rows(fixture(), 'unsecured_websites'), ['item-6']);
});

test('keyhollow.report.get: an organization\'s reports read all of its items, need a paid plan and the right to access reports', () => {
  const f = fixture(), org = {organization_id:'organization-1'};
  const exposed = report(f, {kind:'exposed_passwords', ...org});
  assert.deepEqual([exposed.organization_id, exposed.owner_filter, exposed.rows.map(r => [r.item_id, r.vault_name, r.times_exposed])],
    ['organization-1', null, [['item-9', null, 14], ['item-8', null, 3]]]);
  assert.equal(exposed.banner.text, 'We found 2 items in your vault that have passwords that were exposed in known data breaches. You should change them to use a new password.');
  // Personal items are left out, so the shared password is used once in the organization.
  assert.deepEqual([rows(f, 'reused_passwords', org), rows(f, 'weak_passwords', org), rows(f, 'unsecured_websites', org), rows(f, 'inactive_two_step', org)],
    [[], ['item-9'], [], []]);
  // Plan, role and organization rules, each on its own variant.
  const g = fixture({seed:seedWith(freeSeed)});
  rejects(g, () => g.call('keyhollow.report.get', {kind:'weak_passwords', ...org}), 'plan_required', /^Close security gaps with monitoring reports/);
  const user = fixture({seed:seedWith(s => { s.organizations[0].members[0].role = 'user'; s.organizations[0].members[1].role = 'owner'; })});
  rejects(user, () => user.call('keyhollow.report.get', {kind:'weak_passwords', ...org}), 'organization_access_denied', /^Access denied/);
  const custom = (allowed) => onPlan('enterprise', s => { const m = s.organizations[0].members; m[1].role = 'owner';
    Object.assign(m[0], {role:'custom'}); m[0].permissions.access_reports = allowed; });
  assert.deepEqual(rows(custom(true), 'weak_passwords', org), ['item-9']);
  const denied = custom(false);
  rejects(denied, () => denied.call('keyhollow.report.get', {kind:'weak_passwords', ...org}), 'organization_access_denied');
  rejects(f, () => f.call('keyhollow.report.get', {kind:'weak_passwords', organization_id:'organization-9'}), 'not_found');
  rejects(f, () => f.call('keyhollow.report.get', {kind:'data_breach', ...org}), 'invalid_value', /not part of the organization reports/);
  rejects(f, () => f.call('keyhollow.report.get', {kind:'weak_passwords', email:EMAIL}), 'invalid_value', /Only the Data breach report/);
});

test('keyhollow.report.get: visibility rules, as a table of access levels and shared folders', () => {
  // Rina's access to Household, which holds Xfinity (item-8) and the school district login (item-9, here saved
  // over http://), then the rows of the personal reports. Unsecure websites needs no visible password.
  const table = [
    ['manage', {exposed_passwords:['item-9', 'item-2', 'item-8'], reused_passwords:['item-2', 'item-8'], weak_passwords:['item-9'], unsecured_websites:['item-6', 'item-9']}],
    ['edit_hidden', {exposed_passwords:['item-2'], reused_passwords:[], weak_passwords:[], unsecured_websites:['item-6', 'item-9']}],
    ['view', {exposed_passwords:['item-2'], reused_passwords:[], weak_passwords:[], unsecured_websites:['item-6']}]];
  for (const [level, expected] of table) {
    const f = fixture({seed:seedWith(s => { access(0, level)(s); setLogin(s, 'item-9', {uris:[{uri:'http://www.philasd.org/login', match:null}]}); })});
    for (const [kind, ids] of Object.entries(expected)) assert.deepEqual(rows(f, kind), ids, level + ' ' + kind);
    // The organization's own report reads every item, whatever the account holder's level.
    assert.deepEqual(rows(f, 'unsecured_websites', {organization_id:'organization-1'}), ['item-9'], level);
  }
  // A shared folder the account holder cannot see: its items stay out of the personal reports, and in the
  // organization's report they open only when admins may reach every item.
  const hidden = allow => fixture({seed:seedWith(s => {
    const org = s.organizations[0];
    org.collections[1].access = org.collections[1].access.filter(a => a.member_id !== 'member-1');
    org.settings.allow_admin_access_all = allow;
    setLogin(s, 'item-10', {password:'kh-meadow-ZR6JT3WK8B-glow'});
  })});
  const f = hidden(true), g = hidden(false);
  assert.deepEqual(report(f, {kind:'reused_passwords'}).rows.map(r => [r.item_id, r.times_reused]), [['item-2', 2], ['item-8', 2]]);
  assert.deepEqual(report(f, {kind:'reused_passwords', organization_id:'organization-1'}).rows.map(r => [r.item_id, r.times_reused, r.can_open]),
    [['item-10', 2, true], ['item-8', 2, true]]);
  assert.deepEqual(report(g, {kind:'reused_passwords', organization_id:'organization-1'}).rows.map(r => [r.item_id, r.can_open]),
    [['item-10', false], ['item-8', true]]);
});

test('keyhollow.report.get: weak password bands and the reused count, as boundary tables', () => {
  const f = fixture();
  // Password, then its zxcvbn-style score; scores of 3 and 4 are never listed.
  const bands = [['password', 0], ['19871987', 1], ['Abacus7!', 2], ['Harbor#2019', 3], ['Quartz-Fern-8', 4]];
  const ids = bands.map(([password], i) => login(f, 'Band ' + i, password));
  const weak = report(f, {kind:'weak_passwords'}).rows.filter(r => ids.includes(r.item_id));
  assert.deepEqual(weak.map(r => [r.name, r.weakness.score, r.weakness.label, r.weakness.variant]),
    [['Band 0', 0, 'Very Weak', 'danger'], ['Band 1', 1, 'Very Weak', 'danger'], ['Band 2', 2, 'Weak', 'warning']]);
  // The username's pieces count against the password.
  const named = f.call('keyhollow.item.create', {type:'login', name:'Named', login:{username:'okafor.r@mail.example', password:'Okafor2015'}}).item.id;
  const unnamed = login(f, 'Unnamed', 'Okafor2015');
  const listed = rows(f, 'weak_passwords');
  assert.deepEqual([listed.includes(named), listed.includes(unnamed)], [true, false]);
  // Uses of one password, then the count each row shows; one use is not listed, and case matters.
  const g = fixture();
  const uses = [['Shared-Secret-1', 3], ['Shared-Secret-2', 2], ['Shared-Secret-3', 1], ['shared-secret-1', 1]];
  const made = uses.map(([password, count]) => Array.from({length:count}, (_, i) => login(g, password + ' ' + i, password)));
  const reused = new Map(report(g, {kind:'reused_passwords'}).rows.map(r => [r.item_id, r.times_reused]));
  assert.deepEqual(made.map(list => list.map(id => reused.get(id) ?? null)), [[3, 3, 3], [2, 2], [null], [null]]);
  // An item in the trash no longer counts.
  g.call('keyhollow.item.delete', {id:made[1][0]});
  assert.equal(new Map(report(g, {kind:'reused_passwords'}).rows.map(r => [r.item_id, r.times_reused])).get(made[1][1]), undefined);
});

test('keyhollow.report.get: http:// websites and the two-step directory, as boundary tables', () => {
  const f = fixture();
  // Websites saved on a login, then whether Unsecure websites lists it.
  const websites = [[['http://www.septakey.org/'], true], [['https://www.septakey.org/', 'http://www.septakey.org/'], true],
    [['https://www.septakey.org/'], false], [['HTTP://WWW.SEPTAKEY.ORG/'], false], [['www.septakey.org'], false], [[], false]];
  const unsecured = websites.map(([uris], i) => login(f, 'Site ' + i, 'kh-site-W7QX3MZ9KT-' + i, uris));
  const listed = rows(f, 'unsecured_websites');
  assert.deepEqual(unsecured.map(id => listed.includes(id)), websites.map(([, expected]) => expected));
  // Website, authenticator key, then the instructions link the Inactive two-step login report shows, or null when not listed.
  const amazon = 'https://www.amazon.com/gp/help/customer/display.html?nodeId=G3PWZPU52FKN7PW4';
  const directory = [['https://www.amazon.co.uk/ap/signin', null, amazon], ['https://www.amazon.com/', 'JBSWY3DPEHPK3PXP', null],
    ['https://mail.google.com/mail/u/0/', null, 'https://safety.google/authentication/'], ['https://www.netflix.com/login', null, null], ['https://www.chase.com/', null, null]];
  const g = fixture();
  const made = directory.map(([uri, totp], i) => login(g, 'Login ' + i, 'kh-login-Z8MK4QW2TX-' + i, [uri], {totp}));
  const docs = new Map(report(g, {kind:'inactive_two_step'}).rows.map(r => [r.item_id, r.instructions_url]));
  assert.deepEqual(made.map(id => docs.get(id) ?? null), directory.map(([, , expected]) => expected));
  // Adding an authenticator key removes the row; an entry with no documentation link is skipped.
  g.call('keyhollow.item.update', {id:'item-3', login:{totp:'JBSWY3DPEHPK3PXP'}});
  assert.ok(!rows(g, 'inactive_two_step').includes('item-3'));
  const h = fixture({seed:seedWith(s => { s.reference.two_factor_directory.find(e => e.id === 'Amazon').documentation = null; })});
  assert.deepEqual(rows(h, 'inactive_two_step'), ['item-4', 'item-5']);
});

test('keyhollow.report.get: Data breach finds an address or not, as a boundary table', () => {
  const f = fixture();
  // Address checked, then the breaches listed; the address is lower-cased first.
  const table = [[undefined, ['LinkedIn', 'Dropbox']], ['Rina.Okafor@Mail.Example', ['LinkedIn', 'Dropbox']],
    ['okafor.household@mail.example', ['Comcast']], ['nobody@mail.example', []]];
  for (const [email, expected] of table) {
    const r = report(f, {kind:'data_breach', ...(email === undefined ? {} : {email})});
    assert.deepEqual(r.breaches.map(b => b.id), expected, String(email));
  }
  const found = report(f, {kind:'data_breach', email:'Rina.Okafor@Mail.Example'});
  assert.deepEqual([found.email, found.banner], [EMAIL, {variant:'danger', title:'Breached accounts found',
    text:'rina.okafor@mail.example was found in 2 different data breaches online.'}]);
  // Each breach is the published record, every field kept.
  assert.deepEqual(found.breaches[0], require('../fixtures/minimal.json').reference.breaches.find(b => b.id === 'LinkedIn'));
  assert.deepEqual(report(f, {kind:'data_breach', email:'nobody@mail.example'}).banner,
    {variant:'success', title:'Good news', text:'nobody@mail.example was not found in any known data breaches.'});
  rejects(f, () => f.call('keyhollow.report.get', {kind:'data_breach', email:''}), 'invalid_value', /Input is required/);
  rejects(f, () => f.call('keyhollow.report.get', {kind:'data_breach', email:'rina.okafor'}), 'invalid_value', /Input is not an email address/);
  // Have I Been Pwned never returns a sensitive, retired or unverified breach for an address.
  for (const flag of ['is_sensitive', 'is_retired', 'is_verified']) {
    const g = fixture({seed:seedWith(s => { const b = s.reference.breaches.find(x => x.id === 'Dropbox'); b[flag] = !b[flag]; })});
    assert.deepEqual(report(g, {kind:'data_breach'}).breaches.map(b => b.id), ['LinkedIn'], flag);
  }
});

test('keyhollow.member_access.report lists each member\'s groups, shared folders and items on Enterprise', () => {
  // The family organization on Enterprise, with a "Parents" group on Household, a "Kids" group with no shared
  // folder, and a newly invited member with no access. New IDs follow the seed's counters.
  let parents, kids, invited;
  const f = onPlan('enterprise', s => {
    const org = s.organizations[0];
    [parents, kids, invited] = ['group-' + (s.counters.group + 1), 'group-' + (s.counters.group + 2), 'member-' + (s.counters.member + 1)];
    org.groups.push({id:parents, name:'Parents', external_id:null, member_ids:['member-1', 'member-2']}, {id:kids, name:'Kids', external_id:null, member_ids:['member-3']});
    org.collections[0].access.push({member_id:null, group_id:parents, level:'edit'});
    org.members.push({...structuredClone(org.members[2]), id:invited, person_id:'person-kofi', name:null, email:'kofi.mensah@mail.example', status:'invited',
      accepted_at:null, invited_at:'2026-12-22T18:00:00-05:00'});
    Object.assign(org, {seats:50});
    Object.assign(s.counters, {group:s.counters.group + 2, member:s.counters.member + 1});
  });
  const r = f.call('keyhollow.member_access.report', {organization_id:'organization-1'});
  // Every member, sorted by email; a group with no shared folder is not counted, and a member with no access shows zeros.
  const emails = r.members.map(m => m.email);
  assert.deepEqual([emails.length, emails], [f.data.organizations[0].members.length, [...emails].sort()]);
  const known = ['member-3', 'member-2', invited, 'member-1'];
  assert.deepEqual(r.members.filter(m => known.includes(m.member_id)).map(m => [m.member_id, m.name, m.groups, m.shared_folders, m.items]), [
    ['member-3', 'Ama Okafor', 0, 1, 1], ['member-2', 'Dev Patel', 1, 2, 5], [invited, 'kofi.mensah@mail.example', 0, 0, 0], ['member-1', 'Rina Okafor', 1, 2, 5]]);
  const people = ['ama.okafor@mail.example', 'dev.patel@mail.example', 'kofi.mensah@mail.example'];
  assert.deepEqual(r.export_rows.filter(x => people.includes(x.email)).map(x => [x.name, x.two_step_login, x.group, x.shared_folder, x.permission, x.total_items]), [
    ['Ama Okafor', 'Off', '(No Group)', 'Streaming', 'View items', '1'],
    ['Dev Patel', 'On', '(No Group)', 'Household', 'Edit items', '4'], ['Dev Patel', 'On', 'Parents', 'Household', 'Edit items', '4'],
    ['Dev Patel', 'On', '(No Group)', 'Streaming', 'View items, hidden passwords', '1'],
    ['kofi.mensah@mail.example', 'Off', '(No Group)', '(No Collection)', '(No Collection Permission)', '0']]);
  // Items in the trash are not counted.
  f.call('keyhollow.item.delete', {id:'item-15'});
  assert.equal(f.call('keyhollow.member_access.report', {organization_id:'organization-1'}).members.find(m => m.member_id === 'member-1').items, 4);
  const families = fixture();
  rejects(families, () => families.call('keyhollow.member_access.report', {organization_id:'organization-1'}), 'plan_required', /^Identify security risks/);
  const user = onPlan('enterprise', s => { s.organizations[0].members[0].role = 'user'; s.organizations[0].members[1].role = 'owner'; });
  rejects(user, () => user.call('keyhollow.member_access.report', {organization_id:'organization-1'}), 'organization_access_denied', /^Access denied/);
  rejects(f, () => f.call('keyhollow.member_access.report', {organization_id:'organization-77'}), 'not_found');
});

test('keyhollow.breach.reported adds the published breach, links the named accounts and notifies the account holder', () => {
  const f = withoutDoorDash();
  f.event(reported('ev-br-1', '2026-12-28T10:00:00-05:00', {breach:published('DoorDash2026'),
    accounts:['Rina.Okafor@mail.example', 'okafor.family@mail.example', 'kofi.mensah@mail.example']}));
  const data = f.data, fixtureRecord = require('../fixtures/minimal.json').reference.breaches.find(b => b.id === 'DoorDash2026');
  assert.deepEqual(data.reference.breaches.at(-1), fixtureRecord);
  assert.deepEqual(data.exposure.breached_accounts.map(a => [a.account, a.breach_ids]), [[EMAIL, ['LinkedIn', 'Dropbox', 'DoorDash2026']],
    ['okafor.household@mail.example', ['Comcast']], ['okafor.family@mail.example', ['DoorDash2026']], ['kofi.mensah@mail.example', ['DoorDash2026']]]);
  // The account email and the Netflix login's username are the account holder's; Kofi's address is not. Dev Patel, whose
  // account sees the shared Netflix login too, hears about that address in his own Mail.
  assert.deepEqual(data.notices.map(n => [n.type, n.object_type, n.seq, n.title, n.account_id, n.person_id]),
    [['breach_reported', 'account', 1, 'Your accounts were found in the DoorDash (2026) data breach', 'keyhollow-rina', 'person-rina'],
      ['breach_reported', 'account', 1, 'Your account was found in the DoorDash (2026) data breach', 'keyhollow-dev', 'person-dev']]);
  assert.equal(data.notices[0].object_id, data.account.id);
  assert.match(data.notices[1].text, /It includes your account okafor\.family@mail\.example\./);
  assert.deepEqual(f.call('keyhollow.outbound', {person_id:'person-dev'}).notices.map(n => n.data.recipient.id), ['person-dev']);
  assert.equal(data.notices[0].text, 'Have I Been Pwned added the DoorDash (2026) data breach (doordash.com) on 2026-12-07. ' +
    'It includes your accounts rina.okafor@mail.example and okafor.family@mail.example. The breach occurred on 2026-10-22. ' +
    'Compromised data: Email addresses, Names, Phone numbers, Physical addresses. ' +
    'Run the Data breach report to see the details, and change the password of every login that uses these addresses.');
  assert.deepEqual(report(f, {kind:'data_breach'}).breaches.map(b => b.id), ['LinkedIn', 'Dropbox', 'DoorDash2026']);
  assert.equal(f.call('keyhollow.outbound').notices[0].data.content.title, 'Your accounts were found in the DoorDash (2026) data breach');
  // Refused events change nothing: a breach already listed, an account named twice, or dates out of order.
  rejects(f, () => f.event(reported('ev-br-2', '2026-12-28T11:00:00-05:00', {breach:published('LinkedIn'), accounts:[]})), 'invalid_value', /already/);
  const g = withoutDoorDash();
  rejects(g, () => g.event(reported('ev-br-3', '2026-12-28T11:00:00-05:00', {breach:published('DoorDash2026'), accounts:[EMAIL, 'RINA.OKAFOR@mail.example']})),
    'invalid_value', /named twice/);
  rejects(g, () => g.event(reported('ev-br-4', '2026-12-28T11:00:00-05:00', {breach:{...published('DoorDash2026'), BreachDate:'2026-12-20'}, accounts:[]})),
    'invalid_value', /on or after the date it occurred/);
  const early = fixture({seed:seedWith(s => { s.reference.breaches = s.reference.breaches.filter(b => b.id !== 'DoorDash2026'); }), now:'2026-12-01T09:00:00-05:00'});
  rejects(early, () => early.event(reported('ev-br-5', '2026-12-02T09:00:00-05:00', {breach:published('DoorDash2026'), accounts:[EMAIL]})),
    'invalid_value', /before Have I Been Pwned added/);
});

test('keyhollow.breach.reported sends no notice for someone else\'s address or a breach the report would not show', () => {
  const f = withoutDoorDash();
  f.event(reported('ev-br-6', '2026-12-28T10:00:00-05:00', {breach:published('DoorDash2026'), accounts:['kofi.mensah@mail.example']}));
  assert.deepEqual([f.data.notices, f.data.exposure.breached_accounts.at(-1)], [[], {account:'kofi.mensah@mail.example', breach_ids:['DoorDash2026']}]);
  const g = withoutDoorDash();
  g.event(reported('ev-br-7', '2026-12-28T10:00:00-05:00', {breach:{...published('DoorDash2026'), IsSensitive:true}, accounts:[EMAIL]}));
  assert.deepEqual([g.data.notices, report(g, {kind:'data_breach'}).breaches.map(b => b.id)], [[], ['LinkedIn', 'Dropbox']]);
  // A login in the trash no longer makes its username the account holder's.
  const h = withoutDoorDash();
  h.call('keyhollow.item.delete', {id:'item-10'});
  h.event(reported('ev-br-8', '2026-12-28T10:00:00-05:00', {breach:published('DoorDash2026'), accounts:['okafor.family@mail.example']}));
  assert.deepEqual(h.data.notices, []);
});

test('validateSeed: a breached account is an email address listed once, and a directory entry lists authenticator codes', () => {
  invalidSeed(s => { s.exposure.breached_accounts[1].account = 'okafor.household'; }, /not an email address/);
  invalidSeed(s => { s.exposure.breached_accounts[1].account = 'Rina.Okafor@mail.example'; }, /listed twice/);
  invalidSeed(s => { s.reference.two_factor_directory[0].tfa = ['sms']; }, /authenticator codes/);
});
