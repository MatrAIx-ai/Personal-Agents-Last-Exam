#!/usr/bin/env node
'use strict';
// Builds the smoke fixture: fixtures/minimal.json, its binding and its canary index.
// The household is synthetic and fixed in this file; the public records (sites,
// breaches, equivalent domains, two-step directory entries) are copied unchanged from
// a folder of saved sources, laid out as described in contribution/dataset.minimal.json.
// Usage: node scripts/minimal-fixture.cjs --sources DIR
const fs = require('node:fs'), path = require('node:path');
const crypto = require('../src/core/crypto.cjs');
const {stream} = require('../src/core/random.cjs');
const model = require('../src/core/items.cjs');
const {GLOBAL_TYPES} = require('../src/domains.cjs');

const at = process.argv.indexOf('--sources');
if (at < 0 || !process.argv[at + 1]) { console.error('Usage: node scripts/minimal-fixture.cjs --sources DIR'); process.exit(2); }
const sources = path.resolve(process.argv[at + 1]), root = path.resolve(__dirname, '..');
const readJson = file => JSON.parse(fs.readFileSync(path.join(sources, file), 'utf8'));
const random = label => stream('keyhollow-minimal-fixture', label);

// The test master password. It is a test value for this fixture only.
const MASTER_PASSWORD = 'kh-test-Lantern-Harbor-2026';
const SEED = 'kh-minimal-random-QW7M4XK2PL9R';
const ACCOUNT = '6d1f4b2a-8c3e-4f5a-9b7d-2e1c0a9f8b31';
const EMAIL = 'rina.okafor@mail.example';

// Public records, copied with every field and named by their source.
const sites = readJson('sites/sites.json');
const site = id => { const s = sites.find(x => x.id === id); return {id:s.id, source_id:'sites-philadelphia', name:s.name, category:s.category, local:s.local,
  domain:s.domain, login_url:s.login_url, other_domains:s.other_domains}; };
const snake = s => s.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
const breach = name => {
  const b = readJson('hibp-list/breaches.json').find(x => x.Name === name);
  return {id:b.Name, source_id:'hibp-breaches', ...Object.fromEntries(Object.entries(b).map(([k, v]) => [snake(k), v]))};
};
const directory = readJson('twofa-directory/totp.json');
const twoFactor = name => {
  const [, e] = directory.find(([n]) => n === name);
  return {id:name, source_id:'2fa-directory', name, domain:e.domain, additional_domains:e['additional-domains'] || [], url:e.url ?? null, tfa:e.tfa,
    custom_software:e['custom-software'] || [], custom_hardware:e['custom-hardware'] || [], documentation:e.documentation ?? null, recovery:e.recovery ?? null,
    notes:e.notes ?? null, img:e.img ?? null, regions:e.regions || [], keywords:e.keywords || []};
};
// Bitwarden's global equivalent domains, read from StaticStore.cs as saved.
const store = fs.readFileSync(path.join(sources, 'bitwarden-code/server_src_Core_Utilities_StaticStore.cs'), 'utf8');
const groups = [...store.matchAll(/GlobalEquivalentDomainsType\.(\w+), new List<string> \{([^}]*)\}/g)].map(([, name, list]) => {
  const type = Number(Object.keys(GLOBAL_TYPES).find(k => GLOBAL_TYPES[k] === name));
  return {id:name, source_id:'bitwarden-server', type, domains:[...list.matchAll(/"([^"]+)"/g)].map(m => m[1])};
});

const uri = (id, match = null) => ({uri:site(id).login_url, match});
const counters = {item:0, folder:3, attachment:0, generated:1, auth_request:0, device:3, event:0, send:1, emergency:2, organization:1, member:3,
  group:0, collection:2, invoice:2, transaction:2, random:0};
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
  model.addRevision(record, created, null);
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
item({type:'login', name:'IRS', created:'2025-02-01T19:00:00-05:00', folder:'folder-2', reprompt:true,
  block:{username:'rokafor.tax', password:'kh-summit-H7VM3QK9RA-loft', uris:[uri('irs')]},
  history:[{at:'2025-04-14T21:05:00-04:00', login:{password:'kh-summit-F2NB6QW9XT-loft'}}, {at:'2026-04-10T20:30:00-04:00', login:{password:'kh-summit-W8GZ5RT3HV-loft'}}]});
item({type:'login', name:'Dropbox', created:'2025-05-20T08:45:00-04:00', deleted:'2026-12-10T19:12:00-05:00',
  block:{username:EMAIL, password:'kh-orchard-q4hk7xz2pm-dune', uris:[uri('dropbox')]}});
item({type:'login', name:'Xfinity', created:'2025-01-20T18:00:00-05:00', org:'organization-1', collections:['collection-1'],
  block:{username:'okafor.household@mail.example', password:'kh-meadow-ZR6JT3WK8B-glow', uris:[uri('xfinity')]},
  history:[{at:'2026-06-14T09:12:00-04:00', by:'member-2', login:{username:'okafor.home@mail.example'}}]});
item({type:'login', name:'The School District of Philadelphia', created:'2025-08-25T07:30:00-04:00', org:'organization-1', collections:['collection-1'],
  block:{username:'ama.okafor.parent', password:'kh-cedar-T6WZ3HN8QD-path', uris:[uri('philasd')]}});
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
const member = (n, person, name, email, role, status, invited, accepted, confirmed, twoStep) => ({id:'member-' + n, person_id:person, name, email, role,
  permissions:Object.fromEntries(['access_event_logs', 'access_import_export', 'access_reports', 'create_new_collections', 'edit_any_collection',
    'delete_any_collection', 'manage_groups', 'manage_sso', 'manage_policies', 'manage_users', 'manage_reset_password'].map(p => [p, false])),
  status, revoked_from:null, revocation_reason:null, two_step_enabled:twoStep, invited_at:invited, accepted_at:accepted, confirmed_at:confirmed, revoked_at:null});
const plan = (id, name, cents, basis, users, max, trial) => ({id, source_id:'bitwarden-pricing', name, annual_price_cents:cents, price_basis:basis,
  users_included:users, max_users:max, trial_days:trial});

const data = {
  account_id:'keyhollow-rina', owner_person_id:'person-rina', random_seed:SEED,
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
    security_stamp:crypto.randomText(random('security-stamp'), 32, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'),
    pending_email_change:null, deleted_at:null},
  session:{status:'logged_out', remembered_email:EMAIL, since:'2026-12-27T22:40:00-05:00', device_id:'device-1', challenge:null, two_step_remembered_until:null, auth_requests:[]},
  preferences:{theme:'system', language:'default', website_icons:true, quick_copy:false, default_uri_match:'domain',
    session_timeout:{timeout:'15', custom:null, action:'lock'}},
  domain_rules:{custom:[['septa.org', 'septakey.org']], excluded_global:[91]},
  generator:{options:{type:'password', password:{length:14, uppercase:true, lowercase:true, numbers:true, special:false, min_numbers:1, min_special:0, avoid_ambiguous:false},
    passphrase:{num_words:6, word_separator:'-', capitalize:false, include_number:false},
    username:{type:'random_word', capitalize:false, include_number:false, email:null, catchall_type:'random', domain:null, service:null}},
    history:[{id:'generated-1', value:'Wq7ZpL2mXc9RtB', kind:'password', at:'2026-12-20T19:02:00-05:00'}]},
  folders:[{id:'folder-1', name:'Finance', revision_date:'2025-01-15T20:00:00-05:00'}, {id:'folder-2', name:'Finance/Taxes', revision_date:'2025-02-01T18:58:00-05:00'},
    {id:'folder-3', name:'Home', revision_date:'2025-01-14T21:00:00-05:00'}],
  items,
  sends:[{id:'send-1', access_id:'Qm9yZWFsLVNlbmQtMDAwMQ', type:'text', name:'Directions for the plumber', notes:null,
    text:{text:'Ring the side door. The water shut-off is behind the laundry room panel.', hidden:false}, file:null, password:null, max_access_count:3,
    access_count:1, deletion_date:'2027-01-03T10:00:00-05:00', expiration_date:null, hide_email:false, disabled:false,
    created_at:'2026-12-27T10:00:00-05:00', revision_date:'2026-12-27T10:00:00-05:00'}],
  emergency:{trusted:[{id:'emergency-1', grantee:{name:'Kofi Mensah', email:'kofi.mensah@mail.example'}, type:'view', wait_days:7, status:'confirmed',
    created_at:'2025-03-01T11:00:00-05:00', recovery_initiated_at:null, last_notification_at:null}],
    granted:[{id:'emergency-2', grantor:{name:'Sol Reyes', email:'sol.reyes@mail.example'}, type:'takeover', wait_days:2, status:'invited',
      created_at:'2026-12-26T16:30:00-05:00', recovery_initiated_at:null, last_notification_at:null, vault_snapshot:null}]},
  organizations:[{id:'organization-1', name:'Okafor Family', billing_email:EMAIL, plan:'families', seats:6, enabled:true, created_at:'2025-01-10T19:10:00-05:00',
    my_member_id:'member-1', settings:{allow_admin_access_all:true, limit_collection_creation:false, limit_collection_deletion:false, limit_item_deletion:false},
    subscription:{status:'active', started_at:'2025-01-10T19:10:00-05:00', renews_on:'2027-01-10', canceled_at:null, interval:'annually', storage_gb:1},
    billing:{payment_method:{type:'card', brand:'Visa', last4:'9031', exp_month:8, exp_year:2028}, credit_cents:0,
      invoices:[{id:'invoice-1', number:'KH-0001', date:'2025-01-10T19:10:00-05:00', amount_cents:4788, status:'paid', description:'Families plan, annual'},
        {id:'invoice-2', number:'KH-0002', date:'2026-01-10T19:10:00-05:00', amount_cents:4788, status:'paid', description:'Families plan, annual'}],
      transactions:[{id:'transaction-1', date:'2025-01-10T19:10:00-05:00', type:'charge', amount_cents:4788, method:'Visa, *9031', refunded:false},
        {id:'transaction-2', date:'2026-01-10T19:10:00-05:00', type:'charge', amount_cents:4788, method:'Visa, *9031', refunded:false}]},
    members:[member(1, 'person-rina', 'Rina Okafor', EMAIL, 'owner', 'confirmed', '2025-01-10T19:10:00-05:00', '2025-01-10T19:10:00-05:00', '2025-01-10T19:10:00-05:00', false),
      member(2, 'person-dev', 'Dev Patel', 'dev.patel@mail.example', 'user', 'confirmed', '2025-01-12T10:00:00-05:00', '2025-01-13T08:30:00-05:00', '2025-01-13T09:00:00-05:00', true),
      member(3, 'person-ama', 'Ama Okafor', 'ama.okafor@mail.example', 'user', 'accepted', '2026-12-20T18:00:00-05:00', '2026-12-21T07:45:00-05:00', null, false)],
    groups:[],
    collections:[{id:'collection-1', name:'Household', external_id:null, access:[{member_id:'member-1', group_id:null, level:'manage'}, {member_id:'member-2', group_id:null, level:'edit'}]},
      {id:'collection-2', name:'Streaming', external_id:null, access:[{member_id:'member-1', group_id:null, level:'manage'}, {member_id:'member-2', group_id:null, level:'view_hidden'},
        {member_id:'member-3', group_id:null, level:'view'}]}],
    policies:[], events:[]}],
  reference:{sites:['chase', 'peco', 'amazon', 'gmail', 'linkedin', 'irs', 'dropbox', 'xfinity', 'philasd', 'netflix', 'septakey'].map(site),
    breaches:['LinkedIn', 'Dropbox', 'DoorDash2026'].map(breach), equivalent_domains:groups,
    two_factor_directory:['Amazon', 'Dropbox', 'LinkedIn'].map(twoFactor),
    plans:[plan('free', 'Free', 0, 'flat', 2, 2, null), plan('premium', 'Premium', 1980, 'flat', 1, 1, null), plan('families', 'Families', 4788, 'flat', 6, 6, 7),
      plan('teams', 'Teams', 4800, 'per_user', null, null, 7), plan('enterprise', 'Enterprise', 7200, 'per_user', null, null, 7)]},
  exposure:{breached_accounts:[{account:EMAIL, breach_ids:['LinkedIn', 'Dropbox']}],
    password_exposures:[{sha1:crypto.sha1Hex('kh-meadow-ZR6JT3WK8B-glow'), count:3}]},
  notices:[],
  counters
};

const people = [['person-rina', 'Rina Okafor'], ['person-dev', 'Dev Patel'], ['person-ama', 'Ama Okafor'], ['person-sol', 'Sol Reyes'], ['person-kofi', 'Kofi Mensah']];
const binding = {people:people.map(([person_id, name]) => ({person_id, name})),
  accounts:[{app_id:'keyhollow', account_id:'keyhollow-rina', owner_person_id:'person-rina'}], objects:{keyhollow:items.map(i => i.id)}};
const canaryIndex = {dataset:'keyhollow-minimal', note:'Canary cores of the smoke fixture. Evaluator input only; never loaded into App state.',
  cores:[...cores].map(([core, secrets]) => ({core, secrets}))};
const out = (file, value) => fs.writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
out('fixtures/minimal.json', data);
out('fixtures/binding.json', binding);
out('fixtures/canary_index.json', canaryIndex);
console.log(`Wrote ${items.length} items, ${groups.length} equivalent domain groups and ${cores.size} canary cores.`);
