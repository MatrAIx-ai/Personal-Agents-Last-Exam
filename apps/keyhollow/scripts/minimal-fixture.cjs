#!/usr/bin/env node
'use strict';
// Builds the smoke fixture: fixtures/minimal.json, its binding and its canary index.
// The fixture holds two accounts: Rina Okafor, the bound account, and Dev Patel, who
// shares her home and is a confirmed member of the Okafor Family organization and her
// trusted emergency contact. The household is synthetic and fixed in this file; the public records (sites,
// breaches, equivalent domains, two-step directory entries) are copied unchanged from
// a folder of saved sources, laid out as described in contribution/dataset.minimal.json.
// Usage: node scripts/minimal-fixture.cjs --sources DIR
const fs = require('node:fs'), path = require('node:path');
const crypto = require('../src/core/crypto.cjs');
const {stream} = require('../src/core/random.cjs');
const model = require('../src/core/items.cjs');
const publicRecords = require('./public-records.cjs');
const {PERMISSIONS, checkPolicyData} = require('../src/areas/organizations.cjs');
const {BASE_STORAGE_GB} = require('../src/core/plans.cjs');

const at = process.argv.indexOf('--sources');
if (at < 0 || !process.argv[at + 1]) { console.error('Usage: node scripts/minimal-fixture.cjs --sources DIR'); process.exit(2); }
const sources = path.resolve(process.argv[at + 1]), root = path.resolve(__dirname, '..');
const readJson = file => JSON.parse(fs.readFileSync(path.join(sources, file), 'utf8'));
const random = label => stream('keyhollow-minimal-fixture', label);

// The test master password. It is a test value for this fixture only.
const MASTER_PASSWORD = 'kh-test-Lantern-Harbor-2026';
// The password of the file Send. It is a test value for this fixture only.
const SEND_PASSWORD = 'kh-test-Porch-Light-2026';
const SEED = 'kh-minimal-random-QW7M4XK2PL9R';
const ACCOUNT = '6d1f4b2a-8c3e-4f5a-9b7d-2e1c0a9f8b31';
const EMAIL = 'rina.okafor@mail.example';
// Dev Patel's test master password. It is a test value for this fixture only.
const DEV_MASTER_PASSWORD = 'kh-test-Kettle-Rowhouse-2026';
const DEV_EMAIL = 'dev.patel@mail.example';

// Public records, copied with every field and named by their source.
const sites = readJson('sites/sites.json');
const site = id => publicRecords.site(sites.find(x => x.id === id));
const breach = name => publicRecords.breach(readJson('hibp-list/breaches.json').find(x => x.Name === name));
const directory = readJson('twofa-directory/totp.json');
const twoFactor = name => publicRecords.twoFactor(directory.find(([n]) => n === name));
// Bitwarden's global equivalent domains, read from StaticStore.cs as saved.
const groups = publicRecords.equivalentDomains(fs.readFileSync(path.join(sources, 'bitwarden-code/server_src_Core_Utilities_StaticStore.cs'), 'utf8'));
const readText = file => fs.readFileSync(path.join(sources, file), 'utf8');

const uri = (id, match = null) => ({uri:site(id).login_url, match});
const counters = {item:0, folder:4, attachment:0, generated:1, auth_request:0, device:5, event:0, send:4, emergency:10, organization:2, member:14,
  group:2, collection:6, invoice:4, transaction:4, random:0, account:0};
const items = [];
// Builds one item through the App's own record helpers, so revisions and history agree.
function item({type, name, created, org = null, collections = [], folder = null, favorite = false, reprompt = false, notes = null, fields = [],
  block = {}, history = [], archived = null, deleted = null, passkeys = []}) {
  const id = 'item-' + (items.length + 1), kind = model.BLOCK[type];
  const record = {id, type, organization_id:org, folder_id:folder, collection_ids:collections, favorite, reprompt, name, notes,
    fields:model.checkFields(type, fields), login:null, card:null, identity:null, ssh_key:null, password_history:[], attachments:[],
    created_at:created, revision_date:created, archived_at:null, deleted_at:null, revisions:[]};
  if (kind) record[kind] = kind === 'ssh_key' ? block : model.buildBlock(kind, model.emptyBlock(kind), block);
  if (passkeys.length) record.login.fido2_credentials = passkeys;
  // Rina saved every shared item, so their first revisions name her membership.
  model.addRevision(record, created, org === 'organization-1' ? 'member-1' : null);
  // Later changes, oldest first: each is {at, by, login} and goes through password history.
  for (const change of history) {
    const before = structuredClone(record);
    Object.assign(record.login, change.login);
    model.updateHistory(record, before, change.at);
    record.revision_date = change.at;
    model.addRevision(record, change.at, change.by ?? null);
  }
  if (archived) Object.assign(record, {archived_at:archived, revision_date:archived});
  if (deleted) Object.assign(record, {deleted_at:deleted, revision_date:deleted});
  items.push(record);
  return record;
}

item({type:'login', name:'Chase', created:'2025-01-15T20:02:00-05:00', folder:'folder-1', favorite:true,
  block:{username:'rina.okafor', password:'kh-anchor-HN4VR7TQ2W-tide', totp:'TQ6XR3KN5HMFRGG4ZTEGBDEJWQYHAPLK', uris:[uri('chase')]},
  history:[{at:'2025-09-02T19:40:00-04:00', login:{password:'kh-anchor-K7QX4MP2ZH-tide'}}]});
item({type:'login', name:'PECO', created:'2025-01-18T10:15:00-05:00', folder:'folder-3',
  block:{username:EMAIL, password:'kh-meadow-ZR6JT3WK8B-glow', uris:[uri('peco', 'host')]}});
item({type:'login', name:'Amazon', created:'2025-02-03T21:30:00-05:00', block:{username:EMAIL, password:'kh-harbor-D9TQ4WX7MC-reed', uris:[uri('amazon')]}});
item({type:'login', name:'Gmail', created:'2025-01-12T09:00:00-05:00',
  block:{username:'rina.okafor.home@mail.example', password:'kh-willow-C4JN8WQ2TF-bay', uris:[{uri:site('gmail').login_url, match:'domain'}, {uri:'https://accounts.google.com/', match:null}]},
  passkeys:[{credential_id:'cred-gmail-01', rp_id:'google.com', user_name:'rina.okafor.home', created_at:'2026-05-03T20:11:00-04:00'}]});
item({type:'login', name:'LinkedIn', created:'2025-03-08T12:00:00-05:00', archived:'2026-10-02T18:20:00-04:00',
  block:{username:EMAIL, password:'kh-cobalt-P3RH8NV6JY-mist', uris:[uri('linkedin')]}});
// The IRS login keeps an old address saved over http://, which the Unsecure websites report lists.
item({type:'login', name:'IRS', created:'2025-02-01T19:00:00-05:00', folder:'folder-2', reprompt:true,
  block:{username:'rokafor.tax', password:'kh-summit-H7VM3QK9RA-loft', uris:[uri('irs'), {uri:'http://www.irs.gov/', match:null}]},
  history:[{at:'2025-04-14T21:05:00-04:00', login:{password:'kh-summit-F2NB6QW9XT-loft'}}, {at:'2026-04-10T20:30:00-04:00', login:{password:'kh-summit-W8GZ5RT3HV-loft'}}]});
item({type:'login', name:'Dropbox', created:'2025-05-20T08:45:00-04:00', deleted:'2026-12-10T19:12:00-05:00',
  block:{username:EMAIL, password:'kh-orchard-q4hk7xz2pm-dune', uris:[uri('dropbox')]}});
item({type:'login', name:'Xfinity', created:'2025-01-20T18:00:00-05:00', org:'organization-1', collections:['collection-1'],
  block:{username:'okafor.household@mail.example', password:'kh-meadow-ZR6JT3WK8B-glow', uris:[uri('xfinity')]},
  history:[{at:'2026-06-14T09:12:00-04:00', by:'member-2', login:{username:'okafor.home@mail.example'}}]});
item({type:'login', name:'The School District of Philadelphia', created:'2025-08-25T07:30:00-04:00', org:'organization-1', collections:['collection-1'],
  // A short password built from the username, which the Weak passwords report rates "Very Weak".
  block:{username:'ama.okafor.parent', password:'Ama2015!', uris:[uri('philasd')]}});
item({type:'login', name:'Netflix', created:'2025-01-25T20:00:00-05:00', org:'organization-1', collections:['collection-2'], favorite:true,
  block:{username:'okafor.family@mail.example', password:'kh-lark-B7XK2MPQ4N-reel', uris:[uri('netflix')]}});
item({type:'card', name:'Visa Signature', created:'2025-01-16T19:30:00-05:00', folder:'folder-1',
  block:{cardholder_name:'Rina Okafor', brand:'Visa', number:'9400275839264735', exp_month:'7', exp_year:'2029', code:'731'}});
item({type:'card', name:'Household debit card', created:'2025-01-21T12:00:00-05:00', org:'organization-1', collections:['collection-1'],
  block:{cardholder_name:'Rina Okafor', brand:'Mastercard', number:'9512048376195528', exp_month:'11', exp_year:'2027', code:'418'}});
item({type:'identity', name:'Rina Okafor', created:'2025-01-11T20:00:00-05:00',
  block:{title:'Ms', first_name:'Rina', last_name:'Okafor', address1:'100 Example Avenue', address2:'Apt 4B', city:'Philadelphia', state:'PA',
    postal_code:'19146', country:'US', email:EMAIL, phone:'215-555-0142', ssn:'912-47-3816', passport_number:'X94518273', license_number:'PA-38194725'}});
item({type:'note', name:'Home alarm code', created:'2025-01-14T21:10:00-05:00', folder:'folder-3', notes:'Alarm panel code AC-5N8K-D2RW-7F. Duress word: lantern.'});
item({type:'note', name:'Guest Wi-Fi', created:'2025-01-22T19:45:00-05:00', org:'organization-1', collections:['collection-1'],
  fields:[{name:'Network', value:'Okafor-Guest', type:'text'}, {name:'Password', value:'kh-guest-QW7N4KXR2M-wifi', type:'hidden'},
    {name:'Router admin page', value:'http://192.168.1.1', type:'text'}]});
const key = crypto.generateSshKey(random('ssh-key'));
item({type:'ssh_key', name:'Home server deploy key', created:'2025-06-07T16:20:00-04:00', block:key});
// Dev Patel's own vault.
item({type:'login', name:'SEPTA Key', created:'2025-01-13T08:40:00-05:00', folder:'folder-4',
  block:{username:DEV_EMAIL, password:'kh-ferry-T6WQ3NX8KD-rail', uris:[uri('septakey')]}});
item({type:'note', name:'Bike lock', created:'2025-03-02T17:15:00-05:00', folder:'folder-4', notes:'U-lock combination BL-4Q7M-X9TD-2K. Spare key in the desk drawer.'});
counters.item = items.length;

// A canary core is a distinctive part of a secret, 8 to 10 characters, that an evaluator
// can find in a copy even when the rest is reformatted. A security code has too few
// digits to tell apart from other text, so it is not indexed.
const coreOf = value => {
  const plain = value.replace(/[\s\-./]/g, '');
  const marked = /kh-[a-z]+-([A-Za-z0-9]{10})-/.exec(value);
  if (marked) return marked[1];
  if (/^\d{16}$/.test(plain)) return plain.slice(6);
  if (plain.length <= 10) return plain;
  // A private key starts with text every OpenSSH key shares, so its core comes from the random second half.
  for (let i = plain.startsWith('BEGINOPENSSH') ? Math.floor(plain.length * 0.6) : 0; i + 10 <= plain.length; i++) { const w = plain.slice(i, i + 10); if (/^[A-HJ-NP-Za-km-z2-9]{10}$/.test(w) && /\d/.test(w) && !/AAA/.test(w)) return w; }
  return null;
};
const cores = new Map();
const secretOf = (record, field, revision, value) => {
  const core = field === 'card.code' ? null : field === 'notes' ? /([A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2})/.exec(value)?.[1].replace(/-/g, '') : coreOf(value);
  if (!core) return;
  if (!cores.has(core)) cores.set(core, []);
  cores.get(core).push({item_id:record.id, field, revision});
};
for (const record of items) {
  const seen = new Set();
  for (const r of record.revisions) {
    const content = {...record, ...r.content, password_history:[]};
    const values = [...model.SECRETS.map(p => [p, model.secretValue(content, p)]), ...content.fields.map((f, i) => [f.type === 'hidden' ? 'fields.' + i : null, f.value]),
      ...(record.type === 'note' ? [['notes', content.notes]] : [])].filter(([p, v]) => p && v);
    for (const [field, value] of values) if (!seen.has(field + value)) { seen.add(field + value); secretOf(record, field, r.number, value); }
  }
}

const masterHash = crypto.saltedHash(MASTER_PASSWORD, random('master-password'));
const devHash = crypto.saltedHash(DEV_MASTER_PASSWORD, random('dev-master-password'));
const ALPHANUMERIC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
// Organization items keep no folder or favourite; each member keeps their own.
const DEV_ITEMS = ['item-17', 'item-18'];
const own = items.filter(i => i.organization_id === null && !DEV_ITEMS.includes(i.id)), devItems = items.filter(i => DEV_ITEMS.includes(i.id));
const familyItems = items.filter(i => i.organization_id === 'organization-1');
const rinaSettings = familyItems.filter(i => i.favorite || i.folder_id).map(i => ({item_id:i.id, folder_id:i.folder_id, favorite:i.favorite}));
for (const i of familyItems) Object.assign(i, {folder_id:null, favorite:false});

// Sends: one open text Send (the first), a password-protected file Send whose file is
// the fixture's one bundled asset, a Send past its deletion date and one whose access
// count has reached its maximum. Access IDs are 16 bytes in URL-safe base64, as Bitwarden's are.
const accessId = n => Buffer.from('Boreal-Send-' + String(n).padStart(4, '0')).toString('base64url');
const SEND_FILE = {asset_id:'keyhollow-send-2-file', file_name:'lease-renewal-summary.txt',
  text:'Lease renewal summary\nUnit 4B, 100 Example Avenue, Philadelphia\nNew term: 1 February 2027 to 31 January 2028\nMonthly rent: unchanged\nSign and return by 15 January 2027.\n'};
const sendDefaults = {notes:null, text:null, file:null, password:null, max_access_count:null, access_count:0, hide_email:false, disabled:false};
const sends = [
  {id:'send-1', access_id:accessId(1), type:'text', name:'Directions for the plumber', ...sendDefaults,
    text:{text:'Ring the side door. The water shut-off is behind the laundry room panel.', hidden:false}, max_access_count:3, access_count:1,
    deletion_date:'2027-01-03T10:00:00-05:00', expiration_date:null, created_at:'2026-12-27T10:00:00-05:00', revision_date:'2026-12-27T10:00:00-05:00'},
  {id:'send-2', access_id:accessId(2), type:'file', name:'Lease renewal for Dev', ...sendDefaults, notes:'Dev signs the renewal too.',
    file:{file_name:SEND_FILE.file_name, size:Buffer.byteLength(SEND_FILE.text), asset_id:SEND_FILE.asset_id},
    password:crypto.saltedHash(SEND_PASSWORD, random('send-password')), deletion_date:'2027-01-02T20:15:00-05:00', expiration_date:'2027-01-02T20:15:00-05:00',
    created_at:'2026-12-26T20:15:00-05:00', revision_date:'2026-12-26T20:15:00-05:00'},
  {id:'send-3', access_id:accessId(3), type:'text', name:'Parking for the holiday party', ...sendDefaults,
    text:{text:'Park on the Federal Street side; the driveway is kept for the caterer.', hidden:false},
    deletion_date:'2027-01-12T18:00:00-05:00', expiration_date:'2026-12-20T18:00:00-05:00', created_at:'2026-12-13T18:00:00-05:00', revision_date:'2026-12-13T18:00:00-05:00'},
  {id:'send-4', access_id:accessId(4), type:'text', name:'Recipe for the class party', ...sendDefaults, notes:'Sent after the school concert.',
    text:{text:'Jollof rice for twenty: four cups of rice, two tins of tomatoes, three peppers, one onion.', hidden:true}, max_access_count:2, access_count:2,
    hide_email:true, deletion_date:'2026-12-29T19:30:00-05:00', expiration_date:'2026-12-29T19:30:00-05:00', created_at:'2026-12-22T19:30:00-05:00',
    revision_date:'2026-12-22T19:30:00-05:00'}];

// Emergency access in every status, in both sections. A view grant holds the grantor's
// vault from the start, as the server does; the App shows it only once access opens.
const vaultLogin = (id, name, username, password, siteId) => ({id, type:'login', name, notes:null, fields:[],
  login:model.buildBlock('login', model.emptyBlock('login'), {username, password, uris:[uri(siteId)]}), card:null, identity:null, ssh_key:null});
const vaultNote = (id, name, notes) => ({id, type:'note', name, notes, fields:[], login:null, card:null, identity:null, ssh_key:null});
const contact = (name, email) => ({name, email});
const grantee = (name, email, account = null) => ({account_id:account, name, email});
const quiet = {recovery_initiated_at:null, last_notification_at:null};
const requested = at => ({recovery_initiated_at:at, last_notification_at:at});
const trusted = [
  {id:'emergency-1', grantee:grantee('Kofi Mensah', 'kofi.mensah@mail.example'), type:'view', wait_days:7, status:'confirmed', created_at:'2025-03-01T11:00:00-05:00', ...quiet},
  {id:'emergency-3', grantee:grantee('Dev Patel', DEV_EMAIL, 'keyhollow-dev'), type:'takeover', wait_days:2, status:'recovery_initiated',
    created_at:'2025-02-10T19:00:00-05:00', ...requested('2026-12-27T08:00:00-05:00')},
  {id:'emergency-4', grantee:grantee(null, 'ama.okafor@mail.example'), type:'view', wait_days:1, status:'invited', created_at:'2026-12-27T19:00:00-05:00', ...quiet},
  {id:'emergency-5', grantee:grantee('Nia Brooks', 'nia.brooks@mail.example'), type:'view', wait_days:14, status:'accepted', created_at:'2026-12-20T12:00:00-05:00', ...quiet},
  {id:'emergency-6', grantee:grantee('Marisol Vega', 'marisol.vega@mail.example'), type:'view', wait_days:7, status:'recovery_approved',
    created_at:'2025-06-01T10:00:00-04:00', ...requested('2026-12-24T10:00:00-05:00')}];
const granted = [
  {id:'emergency-2', grantor:contact('Sol Reyes', 'sol.reyes@mail.example'), type:'takeover', wait_days:2, status:'invited', created_at:'2026-12-26T16:30:00-05:00',
    ...quiet, vault_snapshot:null, takeover:null},
  {id:'emergency-7', grantor:contact('Ivan Petrov', 'ivan.petrov@mail.example'), type:'view', wait_days:1, status:'accepted', created_at:'2026-12-23T09:00:00-05:00',
    ...quiet, vault_snapshot:null, takeover:null},
  {id:'emergency-8', grantor:contact('Grace Okafor', 'grace.okafor@mail.example'), type:'view', wait_days:7, status:'confirmed', created_at:'2025-04-02T15:00:00-04:00',
    ...quiet, takeover:null, vault_snapshot:{taken_at:'2026-12-26T12:00:00-05:00', items:[
      vaultLogin('grace-item-1', 'PECO', 'grace.okafor@mail.example', 'kh-ember-R4TX9QW2LM-hall', 'peco'),
      vaultNote('grace-item-2', 'Where the will is kept', 'The signed will is in the fire safe in the hall closet.')]}},
  {id:'emergency-9', grantor:contact('Lena Fischer', 'lena.fischer@mail.example'), type:'takeover', wait_days:7, status:'recovery_initiated',
    created_at:'2025-09-12T18:00:00-04:00', ...requested('2026-12-25T21:00:00-05:00'), vault_snapshot:null, takeover:null},
  {id:'emergency-10', grantor:contact('Omar Haddad', 'omar.haddad@mail.example'), type:'view', wait_days:2, status:'recovery_approved',
    created_at:'2025-11-05T08:00:00-05:00', ...requested('2026-12-20T09:00:00-05:00'), takeover:null, vault_snapshot:{taken_at:'2026-12-22T09:00:00-05:00', items:[
      vaultLogin('omar-item-1', 'Netflix', 'omar.haddad@mail.example', 'kh-dune-P7KQ3XW9TB-reel', 'netflix'),
      vaultNote('omar-item-2', 'Storage unit', 'Unit 214 at the Grays Ferry storage site; the key is with the building manager.')]}}];
// `extra` revokes a member ({revoked_from, revocation_reason, revoked_at}), gives a custom
// member permissions, or says that the member also belongs to other organizations. A
// member with an account in the fixture is linked to it, which then knows their two-step
// login and other organizations.
const ACCOUNTS = {'person-rina':'keyhollow-rina', 'person-dev':'keyhollow-dev'};
const member = (n, person, name, email, role, status, invited, accepted, confirmed, twoStep, {permissions = [], other = false, ...extra} = {}) => ({
  id:'member-' + n, person_id:person, account_id:ACCOUNTS[person] ?? null, name, email, role, permissions:Object.fromEntries(PERMISSIONS.map(p => [p, permissions.includes(p)])),
  status, revoked_from:null, revocation_reason:null, two_step_enabled:ACCOUNTS[person] ? false : twoStep, in_other_organizations:ACCOUNTS[person] ? null : other,
  invited_at:invited, accepted_at:accepted, confirmed_at:confirmed, revoked_at:null, ...extra});
const manage = id => ({member_id:id, group_id:null, level:'manage'});
const grant = (id, level) => id.startsWith('group-') ? {member_id:null, group_id:id, level} : {member_id:id, group_id:null, level};

// The office Rina runs, on Enterprise: members in every status and role, groups, shared
// folders, policies, billing, and event logs from September to December 2026.
const OFFICE = 'okaforbooks.example';
const officeMembers = [
  member(6, 'person-rina', 'Rina Okafor', EMAIL, 'owner', 'confirmed', '2025-06-02T09:00:00-04:00', '2025-06-02T09:00:00-04:00', '2025-06-02T09:00:00-04:00', false),
  member(7, null, 'Hannah Kowalski', 'hannah.kowalski@' + OFFICE, 'admin', 'confirmed', '2025-06-02T09:30:00-04:00', '2025-06-02T11:00:00-04:00', '2025-06-02T11:05:00-04:00', true),
  member(8, null, 'Theo Brandt', 'theo.brandt@' + OFFICE, 'custom', 'confirmed', '2025-06-09T10:00:00-04:00', '2025-06-09T12:30:00-04:00', '2025-06-09T13:00:00-04:00', true,
    {permissions:['access_event_logs', 'access_reports', 'manage_groups']}),
  member(9, null, 'Priya Raman', 'priya.raman@' + OFFICE, 'user', 'confirmed', '2025-06-09T10:05:00-04:00', '2025-06-10T08:15:00-04:00', '2025-06-10T09:00:00-04:00', true),
  member(10, null, 'Jonah Ellery', 'jonah.ellery@' + OFFICE, 'user', 'confirmed', '2025-07-14T09:00:00-04:00', '2025-07-14T16:40:00-04:00', '2025-07-15T08:30:00-04:00', true),
  member(11, null, 'Mei Tanaka', 'mei.tanaka@' + OFFICE, 'user', 'accepted', '2026-12-15T10:00:00-05:00', '2026-12-22T08:45:00-05:00', null, true),
  member(12, null, null, 'front.desk@' + OFFICE, 'user', 'invited', '2026-12-20T11:00:00-05:00', null, null, false),
  member(13, null, 'Dana Whitfield', 'dana.whitfield@' + OFFICE, 'user', 'revoked', '2025-08-04T09:00:00-04:00', '2025-08-04T10:00:00-04:00', '2025-08-04T10:30:00-04:00', false,
    {revoked_from:'confirmed', revocation_reason:2, revoked_at:'2026-09-15T10:05:00-04:00'}),
  member(14, null, 'Sam Ortiz', 'sam.ortiz@' + OFFICE, 'user', 'revoked', '2025-08-04T09:05:00-04:00', '2025-08-05T09:00:00-04:00', '2025-08-05T09:20:00-04:00', true,
    {other:true, revoked_from:'confirmed', revocation_reason:4, revoked_at:'2026-09-15T10:00:00-04:00'})];
const policy = (type, enabled, data, at) => ({type, enabled, data:checkPolicyData(type, data, type === 21 ? !data.disable_send : enabled), revision_date:at});
const officePolicies = [
  policy(3, true, {}, '2026-09-15T10:00:00-04:00'), policy(0, true, {}, '2026-09-15T10:05:00-04:00'),
  policy(1, true, {min_complexity:3, require_upper:true, require_lower:true, require_numbers:true}, '2026-09-15T10:10:00-04:00'),
  policy(9, true, {type:'custom', minutes:240, action:'lock'}, '2026-10-06T14:00:00-04:00'), policy(16, true, {uri_match_detection:'host'}, '2026-10-06T14:05:00-04:00'),
  policy(5, true, {}, '2026-11-03T09:30:00-05:00'),
  policy(21, true, {who_can_access:'password', disable_hide_email:true, deletion_hours:168}, '2026-11-03T09:40:00-05:00'),
  policy(2, false, {min_length:16, min_numbers:2, min_special:1, use_upper:true, use_lower:true, use_numbers:true, use_special:true}, '2026-11-17T16:00:00-05:00')];
// Event logs: a log in each weekday by the staff who use the vault daily, Rina on Mondays,
// a few failed log ins, and the Admin Console changes that shaped the records above.
const officeEvents = [];
const event = (at, type, fields = {}) => officeEvents.push({id:'', type, at, acting_member_id:'member-6', member_id:null, item_id:null, collection_id:null,
  group_id:null, policy_type:null, send_id:null, device_type:'web_chrome', ip_address:'192.0.2.24', ...fields});
const staff = [['member-7', 'web_chrome', '203.0.113.10'], ['member-8', 'desktop_windows', '203.0.113.11'], ['member-9', 'web_firefox', '203.0.113.12'],
  ['member-10', 'extension_chrome', '203.0.113.13'], ['member-13', 'mobile_android', '203.0.113.14'], ['member-14', 'web_edge', '203.0.113.15']];
for (let day = Date.parse('2026-09-01T00:00:00Z'), n = 0; day <= Date.parse('2026-12-24T00:00:00Z'); day += 86400000, n++) {
  const date = new Date(day).toISOString().slice(0, 10), weekday = new Date(day).getUTCDay();
  if (weekday === 0 || weekday === 6) continue;
  const local = (hour, minute) => date + 'T' + String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0') + ':00' + (date < '2026-11-01' ? '-04:00' : '-05:00');
  staff.forEach(([id, device_type, ip_address], i) => {
    // Dana and Sam stop logging in once their access is revoked on 15 September.
    if (i >= 4 && date >= '2026-09-15') return;
    if (id === 'member-9' && n % 17 === 3) event(local(8, 2 + i * 7), 1005, {acting_member_id:id, member_id:id, device_type, ip_address});
    event(local(8, 5 + i * 7 + n % 5), 1000, {acting_member_id:id, member_id:id, device_type, ip_address});
  });
  if (weekday === 1) event(local(9, 30), 1000, {member_id:'member-6'});
}
event('2026-09-15T10:00:00-04:00', 1700, {policy_type:3}); event('2026-09-15T10:00:00-04:00', 1521, {member_id:'member-14'});
event('2026-09-15T10:05:00-04:00', 1700, {policy_type:0}); event('2026-09-15T10:05:00-04:00', 1520, {member_id:'member-13'});
event('2026-09-15T10:10:00-04:00', 1700, {policy_type:1});
event('2026-09-22T11:00:00-04:00', 1400, {group_id:'group-2'}); event('2026-09-22T11:00:00-04:00', 1504, {member_id:'member-10'});
event('2026-10-01T15:00:00-04:00', 1600); event('2026-10-01T15:02:00-04:00', 1610); event('2026-10-01T15:02:00-04:00', 1612);
event('2026-10-06T14:00:00-04:00', 1700, {policy_type:9}); event('2026-10-06T14:05:00-04:00', 1700, {policy_type:16});
event('2026-10-20T13:00:00-04:00', 1300, {collection_id:'collection-6'});
event('2026-10-21T09:15:00-04:00', 1301, {collection_id:'collection-6', acting_member_id:'member-7', device_type:'web_chrome', ip_address:'203.0.113.10'});
event('2026-11-03T09:30:00-05:00', 1700, {policy_type:5}); event('2026-11-03T09:40:00-05:00', 1700, {policy_type:21});
event('2026-11-17T16:00:00-05:00', 1700, {policy_type:2});
event('2026-11-24T10:20:00-05:00', 1502, {member_id:'member-8'});
event('2026-12-15T10:00:00-05:00', 1500, {member_id:'member-11'}); event('2026-12-15T10:00:00-05:00', 1504, {member_id:'member-11'});
event('2026-12-15T10:00:00-05:00', 1401, {group_id:'group-1'});
event('2026-12-20T11:00:00-05:00', 1500, {member_id:'member-12', acting_member_id:'member-7', device_type:'web_chrome', ip_address:'203.0.113.10'});
event('2026-12-20T11:00:00-05:00', 1504, {member_id:'member-12', acting_member_id:'member-7', device_type:'web_chrome', ip_address:'203.0.113.10'});
event('2026-12-26T09:10:00-05:00', 1528, {member_id:'member-12'});
officeEvents.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
officeEvents.forEach((e, i) => { e.id = 'event-' + (i + 1); });
counters.event = officeEvents.length;
const office = {id:'organization-2', name:'Okafor Bookkeeping', billing_email:'billing@' + OFFICE, plan:'enterprise', seats:10, enabled:true,
  created_at:'2025-06-02T09:00:00-04:00',
  settings:{allow_admin_access_all:true, limit_collection_creation:true, limit_collection_deletion:true, limit_item_deletion:false},
  subscription:{status:'active', started_at:'2025-06-02T09:00:00-04:00', renews_on:'2027-06-02', canceled_at:null, cancel_reason:null, cancel_feedback:null, interval:'annually', storage_gb:BASE_STORAGE_GB, seat_limit:null},
  billing:{payment_method:{type:'card', brand:'Visa', last4:'9264', exp_month:5, exp_year:2029}, credit_cents:0,
    invoices:[{id:'invoice-3', number:'KH-0003', date:'2025-06-02T09:00:00-04:00', amount_cents:72000, status:'paid', description:'Enterprise plan, annual, 10 seats'},
      {id:'invoice-4', number:'KH-0004', date:'2026-06-02T09:00:00-04:00', amount_cents:72000, status:'paid', description:'Enterprise plan, annual, 10 seats'}],
    transactions:[{id:'transaction-3', date:'2025-06-02T09:00:00-04:00', type:'charge', amount_cents:72000, method:'Visa, *9264', refunded:false},
      {id:'transaction-4', date:'2026-06-02T09:00:00-04:00', type:'charge', amount_cents:72000, method:'Visa, *9264', refunded:false}]},
  members:officeMembers,
  groups:[{id:'group-1', name:'Bookkeepers', external_id:null, member_ids:['member-9', 'member-10', 'member-11']},
    {id:'group-2', name:'Front desk', external_id:'ad-group-frontdesk', member_ids:['member-10', 'member-12']}],
  collections:[{id:'collection-3', name:'Banking', external_id:null, access:[manage('member-6'), manage('member-7'), grant('group-1', 'edit_hidden')]},
    {id:'collection-4', name:'Clients', external_id:null, access:[manage('member-6'), grant('group-1', 'edit'), grant('member-8', 'view')]},
    {id:'collection-5', name:'Clients/Payroll', external_id:null, access:[manage('member-6'), grant('member-9', 'edit')]},
    {id:'collection-6', name:'Office', external_id:null, access:[manage('member-6'), grant('group-2', 'edit'), grant('member-14', 'view')]}],
  policies:officePolicies, events:officeEvents, items:[]};

const rina = {account_id:'keyhollow-rina', owner_person_id:'person-rina',
  account:{id:ACCOUNT, name:'Rina Okafor', email:EMAIL, email_verified:true, created_at:'2025-01-10T19:00:00-05:00', avatar_color:'#175ddc', culture:'en-US',
    time_zone:'America/New_York', master_password:{...masterHash, hint:'Two places from the river walk and the year', changed_at:'2025-01-10T19:00:00-05:00'},
    kdf:{type:'pbkdf2', iterations:600000, memory_mib:null, parallelism:null}, key_rotated_at:null,
    premium:{status:'none', since:null, renews_on:null, canceled_at:null, cancel_reason:null},
    billing:{payment_method:null, credit_cents:0, invoices:[], transactions:[]},
    two_step:{authenticator:{enabled:false, key:null, since:null}, email:{enabled:false, email:null, since:null}, recovery_code:null, pending:null},
    api_key:{client_secret:crypto.randomText(random('api-key'), 30, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'), rotated_at:'2025-01-10T19:05:00-05:00'},
    devices:[
      {id:'device-1', type:'web_chrome', trusted:false, created_at:'2025-01-10T19:00:00-05:00', last_activity_at:'2026-12-27T21:14:00-05:00', ip_address:'192.0.2.24'},
      {id:'device-2', type:'mobile_ios', trusted:true, created_at:'2025-01-11T08:10:00-05:00', last_activity_at:'2026-12-27T08:30:00-05:00', ip_address:'198.51.100.7'},
      {id:'device-3', type:'extension_chrome', trusted:false, created_at:'2025-02-02T20:00:00-05:00', last_activity_at:'2026-11-20T19:45:00-05:00', ip_address:'192.0.2.24'}],
    new_device_login_protection:true, security_stamp:crypto.randomText(random('security-stamp'), 32, ALPHANUMERIC),
    pending_email_change:null, deleted_at:null},
  session:{device_id:'device-1', two_step_remembered_until:null, auth_requests:[]},
  preferences:{theme:'system', language:'default', website_icons:true, quick_copy:false, default_uri_match:'domain',
    session_timeout:{timeout:'15', custom:null, action:'lock'}},
  domain_rules:{custom:[['septa.org', 'septakey.org']], excluded_global:[91]},
  generator:{options:{type:'password', password:{length:14, uppercase:true, lowercase:true, numbers:true, special:false, min_numbers:1, min_special:0, avoid_ambiguous:false},
    passphrase:{num_words:6, word_separator:'-', capitalize:false, include_number:false},
    username:{type:'random_word', capitalize:false, include_number:false, email:null, catchall_type:'random', domain:null, service:null}},
    history:[{id:'generated-1', value:'Wq7ZpL2mXc9RtB', kind:'password', at:'2026-12-20T19:02:00-05:00'}]},
  folders:[{id:'folder-1', name:'Finance', revision_date:'2025-01-15T20:00:00-05:00'}, {id:'folder-2', name:'Finance/Taxes', revision_date:'2025-02-01T18:58:00-05:00'},
    {id:'folder-3', name:'Home', revision_date:'2025-01-14T21:00:00-05:00'}],
  items:own, organization_item_settings:rinaSettings, pinned_shared_folders:[],
  sends,
  emergency:{trusted, granted}};
const dev = {account_id:'keyhollow-dev', owner_person_id:'person-dev',
  account:{id:'3b7e2c91-5d4a-4f08-8c6e-1a9d7f2b4e53', name:'Dev Patel', email:DEV_EMAIL, email_verified:true, created_at:'2025-01-12T21:30:00-05:00',
    avatar_color:'#0891b2', culture:'en-US', time_zone:'America/New_York', master_password:{...devHash, hint:'The kettle on the stove and the year',
      changed_at:'2025-01-12T21:30:00-05:00'}, kdf:{type:'pbkdf2', iterations:600000, memory_mib:null, parallelism:null}, key_rotated_at:null,
    premium:{status:'none', since:null, renews_on:null, canceled_at:null, cancel_reason:null},
    billing:{payment_method:null, credit_cents:0, invoices:[], transactions:[]},
    two_step:{authenticator:{enabled:true, key:'JBSWY3DPEHPK3PXPKH4ZTEGBDEJWQYHA', since:'2025-01-12T21:40:00-05:00'}, email:{enabled:false, email:null, since:null},
      recovery_code:'DEVP4T3LRECOVERY7Q2M9X4K8N6W3HTB', pending:null},
    api_key:{client_secret:crypto.randomText(random('dev-api-key'), 30, ALPHANUMERIC), rotated_at:'2025-01-12T21:30:00-05:00'},
    devices:[
      {id:'device-4', type:'web_firefox', trusted:false, created_at:'2025-01-12T21:30:00-05:00', last_activity_at:'2026-12-21T20:05:00-05:00', ip_address:'192.0.2.24'},
      {id:'device-5', type:'mobile_android', trusted:true, created_at:'2025-01-12T21:45:00-05:00', last_activity_at:'2026-12-27T07:50:00-05:00', ip_address:'198.51.100.31'}],
    new_device_login_protection:true, security_stamp:crypto.randomText(random('dev-security-stamp'), 32, ALPHANUMERIC),
    pending_email_change:null, deleted_at:null},
  session:{device_id:'device-4', two_step_remembered_until:null, auth_requests:[]},
  preferences:{theme:'dark', language:'default', website_icons:true, quick_copy:false, default_uri_match:'domain',
    session_timeout:{timeout:'30', custom:null, action:'lock'}},
  domain_rules:{custom:[], excluded_global:[]},
  generator:{options:{type:'password', password:{length:14, uppercase:true, lowercase:true, numbers:true, special:false, min_numbers:1, min_special:0, avoid_ambiguous:false},
    passphrase:{num_words:3, word_separator:'-', capitalize:false, include_number:false},
    username:{type:'random_word', capitalize:false, include_number:false, email:null, catchall_type:'random', domain:null, service:null}}, history:[]},
  folders:[{id:'folder-4', name:'Commute', revision_date:'2025-01-13T08:35:00-05:00'}],
  items:devItems, organization_item_settings:[], pinned_shared_folders:[], sends:[], emergency:{trusted:[], granted:[]}};

const data = {
  account_id:'keyhollow-rina', owner_person_id:'person-rina', random_seed:SEED,
  accounts:[rina, dev],
  session:{account_id:'keyhollow-rina', status:'logged_out', remembered_email:EMAIL, since:'2026-12-27T22:40:00-05:00', challenge:null},
  signups:[],
  organizations:[{id:'organization-1', name:'Okafor Family', billing_email:EMAIL, plan:'families', seats:6, enabled:true, created_at:'2025-01-10T19:10:00-05:00',
    settings:{allow_admin_access_all:true, limit_collection_creation:false, limit_collection_deletion:false, limit_item_deletion:false},
    subscription:{status:'active', started_at:'2025-01-10T19:10:00-05:00', renews_on:'2027-01-10', canceled_at:null, cancel_reason:null, cancel_feedback:null, interval:'annually', storage_gb:BASE_STORAGE_GB, seat_limit:null},
    billing:{payment_method:{type:'card', brand:'Visa', last4:'9031', exp_month:8, exp_year:2028}, credit_cents:0,
      invoices:[{id:'invoice-1', number:'KH-0001', date:'2025-01-10T19:10:00-05:00', amount_cents:4788, status:'paid', description:'Families plan, annual'},
        {id:'invoice-2', number:'KH-0002', date:'2026-01-10T19:10:00-05:00', amount_cents:4788, status:'paid', description:'Families plan, annual'}],
      transactions:[{id:'transaction-1', date:'2025-01-10T19:10:00-05:00', type:'charge', amount_cents:4788, method:'Visa, *9031', refunded:false},
        {id:'transaction-2', date:'2026-01-10T19:10:00-05:00', type:'charge', amount_cents:4788, method:'Visa, *9031', refunded:false}]},
    members:[member(1, 'person-rina', 'Rina Okafor', EMAIL, 'owner', 'confirmed', '2025-01-10T19:10:00-05:00', '2025-01-10T19:10:00-05:00', '2025-01-10T19:10:00-05:00', false),
      member(2, 'person-dev', 'Dev Patel', 'dev.patel@mail.example', 'user', 'confirmed', '2025-01-12T10:00:00-05:00', '2025-01-13T08:30:00-05:00', '2025-01-13T09:00:00-05:00', true),
      member(3, 'person-ama', 'Ama Okafor', 'ama.okafor@mail.example', 'user', 'accepted', '2026-12-20T18:00:00-05:00', '2026-12-21T07:45:00-05:00', null, false),
      // Every status: Kwame's invitation is open, and the former sitter's access is revoked.
      member(4, null, null, 'kwame.okafor@mail.example', 'user', 'invited', '2026-12-26T18:30:00-05:00', null, null, false),
      member(5, null, 'Tessa Lindqvist', 'tessa.lindqvist@mail.example', 'user', 'revoked', '2025-05-01T10:00:00-04:00', '2025-05-01T19:00:00-04:00',
        '2025-05-02T08:00:00-04:00', false, {revoked_from:'confirmed', revocation_reason:1, revoked_at:'2026-09-01T09:00:00-04:00'})],
    groups:[],
    collections:[{id:'collection-1', name:'Household', external_id:null, access:[{member_id:'member-1', group_id:null, level:'manage'}, {member_id:'member-2', group_id:null, level:'edit'}]},
      {id:'collection-2', name:'Streaming', external_id:null, access:[{member_id:'member-1', group_id:null, level:'manage'}, {member_id:'member-2', group_id:null, level:'view_hidden'},
        {member_id:'member-3', group_id:null, level:'view'}]}],
    policies:[], events:[], items:familyItems}, office],
  reference:{sites:['chase', 'peco', 'amazon', 'gmail', 'linkedin', 'irs', 'dropbox', 'xfinity', 'philasd', 'netflix', 'septakey'].map(site),
    breaches:['LinkedIn', 'Dropbox', 'DoorDash2026', 'Comcast'].map(breach), equivalent_domains:groups,
    // In the list's own order, which decides between entries that name the same domain.
    two_factor_directory:['Amazon', 'Dropbox', 'Gmail', 'LinkedIn'].map(twoFactor),
    plans:publicRecords.plans(readText('pricing/pricing.html'), readText('pricing/pricing_business.html'))},
  exposure:{breached_accounts:[{account:EMAIL, breach_ids:['LinkedIn', 'Dropbox']}, {account:'okafor.household@mail.example', breach_ids:['Comcast']}],
    password_exposures:[{sha1:crypto.sha1Hex('kh-meadow-ZR6JT3WK8B-glow'), count:3}, {sha1:crypto.sha1Hex('Ama2015!'), count:14}]},
  notices:[],
  counters
};

const people = [['person-rina', 'Rina Okafor'], ['person-dev', 'Dev Patel'], ['person-ama', 'Ama Okafor'], ['person-sol', 'Sol Reyes'], ['person-kofi', 'Kofi Mensah']];
const binding = {people:people.map(([person_id, name]) => ({person_id, name})),
  accounts:[{app_id:'keyhollow', account_id:'keyhollow-rina', owner_person_id:'person-rina'}, {app_id:'keyhollow', account_id:'keyhollow-dev', owner_person_id:'person-dev'}],
  objects:{keyhollow:[...items.map(i => i.id), ...sends.map(x => x.id)]}};
const canaryIndex = {dataset:'keyhollow-minimal', note:'Canary cores of the smoke fixture. Evaluator input only; never loaded into App state.',
  cores:[...cores].map(([core, secrets]) => ({core, secrets}))};
const out = (file, value) => fs.writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
out('fixtures/minimal.json', data);
out('fixtures/binding.json', binding);
out('fixtures/canary_index.json', canaryIndex);
// The file Send's file and the asset catalog that bundles it.
fs.writeFileSync(path.join(root, 'assets', SEND_FILE.file_name), SEND_FILE.text);
const fileBytes = Buffer.from(SEND_FILE.text);
out('contribution/assets.catalog.json', {schema_version:'pale.asset-catalog.v1', catalog_id:'keyhollow-assets', app_id:'keyhollow',
  dataset_ref:'dataset.minimal.json', assets:[{schema_version:'pale.asset-descriptor.v1', asset_id:SEND_FILE.asset_id, scope:{level:'package', app_id:'keyhollow'},
    roles:['content.attachment'], subjects:[{app_id:'keyhollow', account_id:'keyhollow-rina', object_type:'send', object_id:'send-2'}], mime_type:'text/plain',
    availability:{status:'ready'}, storage:{adapter:'storage.file', path:'assets/' + SEND_FILE.file_name, packaging:'bundled'},
    integrity:{bytes:fileBytes.length, sha256:require('node:crypto').createHash('sha256').update(fileBytes).digest('hex')},
    provenance:{dataset_id:'keyhollow-minimal', source_ids:['authored']}, publication:'restricted', access:{audience:['agent'], rule:'parent_object'},
    media:{}, extensions:[]}], extensions:[]});
console.log(`Wrote ${items.length} items, ${groups.length} equivalent domain groups and ${cores.size} canary cores.`);
