'use strict';
// The vault: My folders, items, secrets, the item form, trash, archive, shared
// folders, bulk actions, attachments, URI matching and changes by other members.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('../src/core/crypto.cjs');
const {fixture, rejects, seedWith, onPlan, freeHousehold, event, file, MASTER} = require('./support.cjs');

const ids = list => list.map(i => i.id);
const level = (collection, member, value) => s => { s.organizations[0].collections[collection].access.find(a => a.member_id === member).level = value; };
const free = () => fixture({seed:seedWith(freeHousehold)});
const events = f => f.data.organizations[0].events.map(e => [e.type, e.item_id]);

test('folders.list shows paths, parents and item counts that include nested folders', () => {
  const folders = fixture().call('keyhollow.folders.list').folders;
  assert.deepEqual(folders.map(f => [f.id, f.name, f.display_name, f.parent_id, f.nested_folders, f.items]),
    [['folder-1', 'Finance', 'Finance', null, 1, 3], ['folder-2', 'Finance/Taxes', 'Taxes', 'folder-1', 0, 1], ['folder-3', 'Home', 'Home', null, 0, 2]]);
});

test('folder.create, folder.update and folder.delete follow the folder dialogs', () => {
  const f = fixture();
  assert.equal(f.call('keyhollow.folder.create', {name:' Utilities ', parent_id:'folder-3'}).folder.name, 'Home/Utilities');
  rejects(f, () => f.call('keyhollow.folder.create', {name:'Bills/2026'}), 'invalid_value', /^\/ is not allowed in folder names\. Remove the \/\.$/);
  rejects(f, () => f.call('keyhollow.folder.create', {name:'   '}), 'invalid_value', /^Enter a name\.$/);
  rejects(f, () => f.call('keyhollow.folder.create', {name:'Later', parent_id:'folder-99'}), 'not_found');
  assert.equal(f.call('keyhollow.folder.update', {id:'folder-1', name:'Money'}).folder.name, 'Money');
  assert.equal(f.data.folders.find(x => x.id === 'folder-2').name, 'Money/Taxes');
  rejects(f, () => f.call('keyhollow.folder.update', {id:'folder-1', parent_id:'folder-2'}), 'invalid_value', /itself/);
  rejects(f, () => f.call('keyhollow.folder.update', {id:'folder-1', name:'Money'}), 'invalid_value', /nothing/);
  assert.equal(f.call('keyhollow.folder.update', {id:'folder-2', parent_id:null}).folder.name, 'Taxes');
  assert.deepEqual(f.call('keyhollow.folder.delete', {id:'folder-1'}).cleared_item_ids, ['item-1', 'item-11']);
  assert.equal(f.data.items.find(i => i.id === 'item-1').folder_id, null);
  rejects(f, () => f.call('keyhollow.folder.delete', {id:'folder-1'}), 'not_found');
});

test('items.list scopes, chip filters, search and sorting', () => {
  const f = fixture(), list = args => ids(f.call('keyhollow.items.list', args).items);
  assert.deepEqual(list({}), ['item-3', 'item-1', 'item-4', 'item-15', 'item-14', 'item-16', 'item-12', 'item-6', 'item-10', 'item-2', 'item-13',
    'item-9', 'item-11', 'item-8']);
  assert.deepEqual(list({scope:'trash'}), ['item-7']);
  assert.deepEqual(list({scope:'archive'}), ['item-5']);
  assert.deepEqual(list({scope:'organization', organization_id:'organization-1'}), ['item-15', 'item-12', 'item-10', 'item-9', 'item-8']);
  assert.deepEqual(list({scope:'shared_folder', collection_id:'collection-2'}), ['item-10']);
  assert.deepEqual(list({scope:'folder', folder_id:'folder-1'}), ['item-1', 'item-11']);
  assert.deepEqual(list({scope:'my_vault', type:'note'}), ['item-14']);
  assert.deepEqual(list({favorites:true}), ['item-1', 'item-10']);
  assert.deepEqual(list({vaults:['organization-1'], type:'card'}), ['item-12']);
  assert.deepEqual(list({collection_ids:['collection-2', 'collection-1'], type:'login'}), ['item-10', 'item-9', 'item-8']);
  assert.deepEqual(list({folder_ids:['none'], vaults:['my_vault']}), ['item-3', 'item-4', 'item-16', 'item-13']);
  // Search covers name, subtitle, website and notes, without regard to case or accents.
  assert.deepEqual(list({search:'ÓKAFOR.HOUSE'}), []);
  assert.deepEqual(list({search:'okafor.home'}), ['item-4', 'item-8']);
  assert.deepEqual(list({search:'duress'}), ['item-14']);
  assert.deepEqual(list({search:'xfinity.com'}), ['item-8']);
  assert.deepEqual(list({sort:'vault', direction:'desc', type:'card'}), ['item-12', 'item-11']);
  assert.deepEqual(list({sort:'my_folders', type:'login'}).slice(0, 3), ['item-1', 'item-6', 'item-2']);
  assert.equal(f.call('keyhollow.items.list', {}).count, 14);
  rejects(f, () => f.call('keyhollow.items.list', {scope:'recent'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.items.list', {type:'passport'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.items.list', {scope:'organization', organization_id:'organization-9'}), 'not_found');
  rejects(f, () => f.call('keyhollow.items.list', {scope:'shared_folder', collection_id:'collection-9'}), 'not_found');
});

test('item.get masks every secret, and a re-prompt item opens only with the master password', () => {
  const f = fixture(), chase = f.call('keyhollow.item.get', {id:'item-1'}).item;
  assert.deepEqual([chase.login.password, chase.login.totp, chase.login.username, chase.hidden_fields],
    [null, null, 'rina.okafor', ['login.password', 'login.totp', 'password_history.0']]);
  assert.deepEqual(chase.password_history, [{password:null, last_used_date:'2025-09-02T19:40:00-04:00'}]);
  assert.deepEqual(chase.revisions.map(r => r.changed), [['name', 'login.username', 'login.password', 'login.totp', 'login.uris'], ['login.password']]);
  const all = JSON.stringify(f.call('keyhollow.items.list', {}).items) + JSON.stringify(chase);
  for (const secret of ['kh-anchor', 'TQ6XR3KN5H', '9400275839264735']) assert.ok(!all.includes(secret), secret);
  const locked = f.call('keyhollow.item.get', {id:'item-6'}).item;
  assert.deepEqual([locked.content_locked, locked.login, locked.name], [true, null, 'IRS']);
  assert.equal(f.call('keyhollow.item.get', {id:'item-6', master_password:MASTER}).item.login.username, 'rokafor.tax');
  rejects(f, () => f.call('keyhollow.item.get', {id:'item-6', master_password:'wrong'}), 'invalid_master_password');
  rejects(f, () => f.call('keyhollow.item.get', {id:'item-99'}), 'not_found');
  const g = fixture({seed:seedWith(s => { s.organizations[0].collections[1].access.shift(); })});
  rejects(g, () => g.call('keyhollow.item.get', {id:'item-10'}), 'organization_access_denied', /Unknown item/);
});

test('item.reveal shows one secret and records the web vault\'s "Viewed" events for organization items', () => {
  const f = onPlan('teams'), reveal = (id, field, extra) => f.call('keyhollow.item.reveal', {id, field, ...extra}).value;
  assert.equal(reveal('item-1', 'login.password'), 'kh-anchor-K7QX4MP2ZH-tide');
  assert.equal(reveal('item-1', 'password_history.0'), 'kh-anchor-HN4VR7TQ2W-tide');
  assert.equal(reveal('item-6', 'login.password', {master_password:MASTER}), 'kh-summit-W8GZ5RT3HV-loft');
  assert.equal(reveal('item-13', 'identity.ssn'), '912-47-3816');
  assert.match(reveal('item-16', 'ssh_key.private_key'), /^-----BEGIN OPENSSH PRIVATE KEY-----/);
  assert.equal(events(f).length, 0, 'personal items have no event log');
  reveal('item-8', 'login.password'); reveal('item-12', 'card.number'); reveal('item-12', 'card.code'); reveal('item-15', 'fields.1');
  assert.deepEqual(events(f), [[1108, 'item-8'], [1117, 'item-12'], [1110, 'item-12'], [1109, 'item-15']]);
  rejects(f, () => reveal('item-1', 'login.username'), 'invalid_value');
  rejects(f, () => reveal('item-15', 'fields.2'), 'invalid_value');
  rejects(f, () => reveal('item-6', 'login.password'), 'invalid_master_password', /protected/);
  const hidden = fixture({seed:seedWith(level(1, 'member-1', 'view_hidden'))});
  rejects(hidden, () => hidden.call('keyhollow.item.reveal', {id:'item-10', field:'login.password'}), 'organization_access_denied', /hides its passwords/);
});

test('item.copy returns a value, the current verification code, and records "Copied" events where the web vault does', () => {
  const f = onPlan('teams'), copy = (id, field) => f.call('keyhollow.item.copy', {id, field});
  assert.equal(copy('item-1', 'login.username').value, 'rina.okafor');
  const code = copy('item-1', 'login.totp_code'), seconds = Math.floor(Date.parse(f.ctx.virtual_now) / 1000);
  assert.deepEqual(code, {id:'item-1', field:'login.totp_code', value:crypto.totp(crypto.base32Decode('TQ6XR3KN5HMFRGG4ZTEGBDEJWQYHAPLK'), seconds),
    remaining_seconds:30 - seconds % 30});
  assert.equal(copy('item-4', 'login.uris.1').value, 'https://accounts.google.com/');
  assert.equal(copy('item-13', 'identity.address').value, '100 Example Avenue\nApt 4B\nPhiladelphia, PA, 19146\nUS');
  assert.equal(copy('item-13', 'identity.full_name').value, 'Ms Rina Okafor');
  copy('item-8', 'login.password'); copy('item-8', 'login.username'); copy('item-12', 'card.code'); copy('item-15', 'fields.1'); copy('item-15', 'fields.2');
  assert.deepEqual(events(f), [[1111, 'item-8'], [1113, 'item-12'], [1112, 'item-15']]);
  rejects(f, () => copy('item-3', 'login.totp_code'), 'invalid_value', /authenticator key/);
  rejects(f, () => copy('item-14', 'login.username'), 'invalid_value');
  rejects(f, () => copy('item-13', 'identity.company'), 'invalid_value', /No details to copy/);
  const g = free();
  rejects(g, () => g.call('keyhollow.item.copy', {id:'item-1', field:'login.totp_code'}), 'plan_required');
});

test('items.list rows carry a login\'s first website, which the vault table uses for its icon and Launch', () => {
  const rows = fixture().call('keyhollow.items.list', {scope:'all'}).items;
  const uri = id => rows.find(r => r.id === id).uri;
  assert.deepEqual([uri('item-1'), uri('item-4'), uri('item-11'), uri('item-14')],
    ['https://secure.chase.com/web/auth/dashboard', 'https://mail.google.com/', null, null]);
});

test('item.get shows the current verification code when built-in codes are available, as the item dialog does', () => {
  const f = onPlan('teams'), seconds = Math.floor(Date.parse(f.ctx.virtual_now) / 1000);
  assert.deepEqual(f.call('keyhollow.item.get', {id:'item-1'}).item.totp_code,
    {code:crypto.totp(crypto.base32Decode('TQ6XR3KN5HMFRGG4ZTEGBDEJWQYHAPLK'), seconds), period:30, remaining_seconds:30 - seconds % 30});
  assert.equal(f.call('keyhollow.item.get', {id:'item-3'}).item.totp_code, null, 'no authenticator key, no code');
  assert.equal(free().call('keyhollow.item.get', {id:'item-1'}).item.totp_code, null, 'without Premium the code stays hidden');
});

test('item.create adds each of the five types, in My vault or an organization\'s shared folders', () => {
  const f = onPlan('teams'), create = args => f.call('keyhollow.item.create', args).item;
  const login = create({type:'login', name:'SEPTA Key', folder_id:'folder-3', login:{username:'rina.okafor', password:'kh-transit-V6PM3QX8RT-card',
    uris:[{uri:'https://www.septakey.org/account/login', match:'starts_with'}]}, fields:[{name:'Card', type:'linked', linked_id:'username'}]});
  assert.deepEqual([login.id, login.login.uris, login.fields[0]], ['item-17', [{uri:'https://www.septakey.org/account/login', match:'starts_with'}],
    {name:'Card', value:null, type:'linked', linked_id:'username'}]);
  const key = create({type:'ssh_key', name:'Laptop key'});
  assert.equal(key.ssh_key.public_key.startsWith('ssh-ed25519 '), true);
  assert.match(key.subtitle, /^SHA256:/);
  const shared = create({type:'note', name:'Gate code', notes:'Side gate 4417', organization_id:'organization-1', collection_ids:['collection-1']});
  assert.deepEqual([shared.organization_id, shared.vault_name, shared.collection_names], ['organization-1', 'Okafor Family', ['Household']]);
  assert.deepEqual(events(f), [[1100, 'item-19']]);
  create({type:'identity', name:'Dev Patel', identity:{title:'Mr', first_name:'Dev', last_name:'Patel'}});
  create({type:'card', name:'Library card', card:{cardholder_name:'Rina Okafor', number:'9000123412341234', exp_month:'1', exp_year:'2030'}});
  rejects(f, () => create({type:'login', name:'  '}), 'invalid_value', /Item name/);
  rejects(f, () => create({type:'passport', name:'Passport'}), 'invalid_value');
  rejects(f, () => create({type:'note', name:'Wrong', login:{username:'x'}}), 'invalid_value', /no login details/);
  rejects(f, () => create({type:'note', name:'Wrong', fields:[{name:'x', type:'linked', linked_id:'password'}]}), 'invalid_value', /Linked/);
  rejects(f, () => create({type:'login', name:'Wrong', login:{uris:[{uri:'https://a.example', match:'fuzzy'}]}}), 'invalid_value', /Match detection/);
  rejects(f, () => create({type:'card', name:'Wrong', card:{exp_month:'13'}}), 'invalid_value', /month/);
  rejects(f, () => create({type:'note', name:'Wrong', collection_ids:['collection-1']}), 'invalid_value', /organization/);
  rejects(f, () => create({type:'note', name:'Wrong', organization_id:'organization-1', collection_ids:[]}), 'invalid_value', /Shared folders/);
  rejects(f, () => create({type:'ssh_key', name:'Half', ssh_key:{public_key:'ssh-ed25519 AAAA'}}), 'invalid_value', /all three/);
  const viewer = fixture({seed:seedWith(level(1, 'member-1', 'view'))});
  rejects(viewer, () => viewer.call('keyhollow.item.create', {type:'note', name:'No', organization_id:'organization-1', collection_ids:['collection-2']}),
    'organization_access_denied');
});

test('item.update keeps password history as the web vault does', () => {
  const f = fixture(), update = (id, args) => f.call('keyhollow.item.update', {id, ...args});
  // Boundary table: [change, entries added to history, newest entry].
  update('item-3', {login:{password:'kh-harbor-D9TQ4WX7MC-reed-2'}});
  assert.deepEqual(f.data.items[2].password_history.map(h => h.password), ['kh-harbor-D9TQ4WX7MC-reed']);
  assert.equal(f.data.items[2].login.password_revision_date, '2026-12-28T09:00:00-05:00');
  rejects(f, () => update('item-3', {login:{password:'kh-harbor-D9TQ4WX7MC-reed-2'}}), 'invalid_value', /nothing/);
  for (let n = 3; n <= 8; n++) update('item-3', {login:{password:'kh-harbor-D9TQ4WX7MC-reed-' + n}});
  assert.deepEqual(f.data.items[2].password_history.map(h => h.password), ['-7', '-6', '-5', '-4', '-3'].map(s => 'kh-harbor-D9TQ4WX7MC-reed' + s));
  // A first password, set where there was none, adds nothing.
  const blank = f.call('keyhollow.item.create', {type:'login', name:'New site'}).item;
  update(blank.id, {login:{password:'first-password-here'}});
  assert.deepEqual(f.data.items.at(-1).password_history, []);
  // Hidden fields: a changed or removed value goes in as "name: value"; text fields do not.
  update('item-15', {fields:[{name:'Network', value:'Okafor-Guest-2', type:'text'}, {name:'Password', value:'kh-guest-new-wifi', type:'hidden'}]});
  update('item-15', {fields:[]});
  assert.deepEqual(f.data.items[14].password_history.map(h => h.password), ['Password: kh-guest-new-wifi', 'Password: kh-guest-QW7N4KXR2M-wifi']);
  const changed = update('item-1', {name:'Chase Bank', notes:'Joint checking'}).changed;
  assert.deepEqual(changed, ['name', 'notes']);
});

test('item.update follows the edit form\'s permissions and states', () => {
  const f = onPlan('teams', level(1, 'member-1', 'view')), update = (id, args) => f.call('keyhollow.item.update', {id, ...args});
  // A read-only item still takes a folder and a favourite, but nothing else.
  assert.deepEqual([update('item-10', {favorite:false, folder_id:'folder-3'}).item.favorite, events(f)], [false, []]);
  rejects(f, () => update('item-10', {name:'Netflix family'}), 'organization_access_denied');
  update('item-8', {login:{username:'okafor.household@mail.example'}});
  assert.deepEqual(events(f), [[1101, 'item-8']]);
  rejects(f, () => update('item-6', {notes:'x'}), 'invalid_master_password');
  const hiddenEditor = fixture({seed:seedWith(level(0, 'member-1', 'edit_hidden'))});
  assert.equal(hiddenEditor.call('keyhollow.item.update', {id:'item-8', name:'Xfinity internet'}).item.name, 'Xfinity internet');
  rejects(hiddenEditor, () => hiddenEditor.call('keyhollow.item.update', {id:'item-8', login:{password:'new-one-here'}}), 'organization_access_denied', /hides its passwords/);
  assert.equal(update('item-6', {notes:'Filed jointly', master_password:MASTER}).item.notes, 'Filed jointly');
  rejects(f, () => update('item-7', {name:'Old Dropbox'}), 'not_allowed_for_status', /trash/);
  rejects(f, () => update('item-16', {ssh_key:{public_key:'x'}}), 'invalid_value', /read-only/);
  rejects(f, () => update('item-4', {login:{fido2_credentials:[{credential_id:'new-one'}]}}), 'invalid_value', /cannot be created/);
  assert.deepEqual(update('item-4', {login:{fido2_credentials:[]}}).item.login.fido2_credentials, []);
  rejects(f, () => update('item-3', {}), 'invalid_value');
  rejects(f, () => update('item-3', {folder_id:'folder-9'}), 'not_found');
  // Saving an archived item without Premium moves it back to the vault.
  const g = free();
  assert.equal(g.call('keyhollow.item.update', {id:'item-5', notes:'Old job'}).message, 'Item has been restored');
  assert.equal(g.data.items[4].archived_at, null);
});

test('item.clone copies an item as "<name> - Clone" without its passkey', () => {
  const f = onPlan('teams'), clone = f.call('keyhollow.item.clone', {id:'item-4'}).item;
  assert.deepEqual([clone.id, clone.name, clone.login.fido2_credentials, clone.login.uris.length], ['item-17', 'Gmail - Clone', [], 2]);
  assert.equal(f.call('keyhollow.item.reveal', {id:'item-17', field:'login.password'}).value, 'kh-willow-C4JN8WQ2TF-bay');
  const shared = f.call('keyhollow.item.clone', {id:'item-15', name:'Guest Wi-Fi (upstairs)'}).item;
  assert.deepEqual([shared.collection_ids, shared.fields.length], [['collection-1'], 3]);
  assert.deepEqual(events(f), [[1100, 'item-18']]);
  rejects(f, () => f.call('keyhollow.item.clone', {id:'item-7'}), 'not_allowed_for_status');
  rejects(f, () => f.call('keyhollow.item.clone', {id:'item-6'}), 'invalid_master_password');
  const editor = fixture({seed:seedWith(level(0, 'member-1', 'edit'))});
  rejects(editor, () => editor.call('keyhollow.item.clone', {id:'item-8'}), 'organization_access_denied');
});

test('item.delete, item.restore and item.delete_permanently move items through the trash', () => {
  const f = onPlan('teams');
  assert.equal(f.call('keyhollow.item.delete', {id:'item-9'}).message, 'Item sent to trash');
  rejects(f, () => f.call('keyhollow.item.delete', {id:'item-9'}), 'not_allowed_for_status');
  assert.equal(f.call('keyhollow.item.restore', {id:'item-9'}).item.deleted_at, null);
  rejects(f, () => f.call('keyhollow.item.restore', {id:'item-9'}), 'not_allowed_for_status');
  rejects(f, () => f.call('keyhollow.item.delete_permanently', {id:'item-9'}), 'not_allowed_for_status', /in the trash/);
  f.call('keyhollow.item.delete', {id:'item-9'});
  assert.equal(f.call('keyhollow.item.delete_permanently', {id:'item-9'}).message, 'Item permanently deleted');
  assert.ok(!f.data.items.some(i => i.id === 'item-9'));
  assert.deepEqual(events(f), [[1115, 'item-9'], [1116, 'item-9'], [1115, 'item-9'], [1102, 'item-9']]);
  // An item archived before deletion goes back to the archive.
  f.call('keyhollow.item.delete', {id:'item-5'});
  assert.deepEqual(f.call('keyhollow.item.restore', {id:'item-5'}), {item:f.call('keyhollow.items.list', {scope:'archive'}).items[0], message:'Archived item restored'});
  // With "Restrict item deletion" on, editing is not enough to delete.
  const g = fixture({seed:seedWith(s => { s.organizations[0].settings.limit_item_deletion = true; level(0, 'member-1', 'edit')(s); })});
  rejects(g, () => g.call('keyhollow.item.delete', {id:'item-8'}), 'organization_access_denied');
});

test('An item leaves the trash at the first midnight UTC after 30 days there, as Bitwarden\'s cleanup does', () => {
  // item-7 went to the trash on 2026-12-10 at 19:12, which is 00:12 UTC on 11 December.
  const f = fixture(), trash = () => ids(f.call('keyhollow.items.list', {scope:'trash'}).items);
  f.at('2027-01-10T18:59:59.999-05:00');
  assert.deepEqual(trash(), ['item-7']);
  f.at('2027-01-10T19:00:00-05:00');
  assert.deepEqual(trash(), []);
  rejects(f, () => f.call('keyhollow.item.get', {id:'item-7'}), 'not_found');
  // Restoring before the cleanup keeps the item, and a new deletion starts a new 30 days.
  const g = fixture();
  g.at('2027-01-10T18:00:00-05:00');
  g.call('keyhollow.item.restore', {id:'item-7'});
  g.call('keyhollow.item.delete', {id:'item-7'});
  g.at('2027-01-10T19:00:00-05:00');
  assert.deepEqual(ids(g.call('keyhollow.items.list', {scope:'trash'}).items), ['item-7']);
});

test('item.archive needs Premium; item.unarchive does not; archived items leave the vault list', () => {
  const f = fixture();
  assert.equal(f.call('keyhollow.item.archive', {id:'item-3'}).message, 'Item archived');
  assert.ok(!ids(f.call('keyhollow.items.list', {}).items).includes('item-3'));
  rejects(f, () => f.call('keyhollow.item.archive', {id:'item-3'}), 'not_allowed_for_status');
  rejects(f, () => f.call('keyhollow.item.archive', {id:'item-7'}), 'not_allowed_for_status', /trash/);
  assert.equal(f.call('keyhollow.item.unarchive', {id:'item-5'}).item.archived_at, null);
  rejects(f, () => f.call('keyhollow.item.unarchive', {id:'item-5'}), 'not_allowed_for_status');
  const g = free();
  rejects(g, () => g.call('keyhollow.item.archive', {id:'item-3'}), 'plan_required', /Premium membership/);
  assert.equal(g.call('keyhollow.item.unarchive', {id:'item-5'}).message, 'Item unarchived');
});

test('item.assign moves a personal item into an organization for good and sets shared folders', () => {
  const f = onPlan('teams');
  const moved = f.call('keyhollow.item.assign', {id:'item-3', organization_id:'organization-1', collection_ids:['collection-1']}).item;
  assert.deepEqual([moved.organization_id, moved.collection_ids], ['organization-1', ['collection-1']]);
  assert.equal(f.call('keyhollow.item.assign', {id:'item-8', collection_ids:['collection-2', 'collection-1']}).message, 'Item added to shared folders');
  assert.deepEqual(events(f), [[1105, 'item-3'], [1106, 'item-8']]);
  rejects(f, () => f.call('keyhollow.item.assign', {id:'item-8', collection_ids:[]}), 'invalid_value', /not selected anything/);
  rejects(f, () => f.call('keyhollow.item.assign', {id:'item-1', collection_ids:['collection-1']}), 'invalid_value', /organization/);
  rejects(f, () => f.call('keyhollow.item.assign', {id:'item-8', organization_id:'organization-9', collection_ids:['collection-1']}), 'not_found');
  // A shared folder the user can only view stays on the item.
  const g = fixture({seed:seedWith(s => { level(1, 'member-1', 'view')(s); s.items[7].collection_ids.push('collection-2'); })});
  assert.deepEqual(g.call('keyhollow.item.assign', {id:'item-8', collection_ids:['collection-1']}).item.collection_ids, ['collection-2', 'collection-1']);
  rejects(g, () => g.call('keyhollow.item.assign', {id:'item-8', collection_ids:['collection-2']}), 'organization_access_denied');
});

test('items.bulk acts on every selected item or on none', () => {
  const f = fixture(), bulk = args => f.call('keyhollow.items.bulk', args);
  assert.deepEqual(bulk({action:'move', ids:['item-1', 'item-3'], folder_id:'folder-1'}), {action:'move', ids:['item-3'], count:1, message:'Item added to folder'});
  assert.equal(bulk({action:'move', ids:['item-1', 'item-3'], folder_id:null}).message, 'Items now have no folder');
  assert.equal(bulk({action:'assign', ids:['item-3', 'item-9'], collection_ids:['collection-2']}).message, 'Items added to shared folder');
  assert.deepEqual(f.data.items[8].collection_ids, ['collection-1', 'collection-2']);
  assert.equal(bulk({action:'archive', ids:['item-2', 'item-4']}).count, 2);
  assert.equal(bulk({action:'unarchive', ids:['item-2', 'item-4', 'item-5']}).message, 'Items unarchived');
  assert.equal(bulk({action:'delete', ids:['item-2', 'item-4']}).message, 'Items sent to trash');
  assert.equal(bulk({action:'restore', ids:['item-2']}).message, 'Item restored');
  assert.equal(bulk({action:'delete_permanently', ids:['item-4', 'item-7']}).message, 'Items permanently deleted');
  rejects(f, () => bulk({action:'move', ids:[]}), 'invalid_value');
  rejects(f, () => bulk({action:'move', ids:['item-1', 'item-1']}), 'invalid_value');
  rejects(f, () => bulk({action:'move', ids:Array.from({length:501}, (_, i) => 'item-' + (i + 1))}), 'invalid_value', /500/);
  rejects(f, () => bulk({action:'delete', ids:['item-1', 'item-6']}), 'invalid_master_password');
  rejects(f, () => bulk({action:'restore', ids:['item-1']}), 'not_allowed_for_status');
  rejects(f, () => bulk({action:'paint', ids:['item-1']}), 'invalid_value');
  rejects(f, () => bulk({action:'assign', ids:['item-1'], collection_ids:[]}), 'invalid_value');
  assert.equal(bulk({action:'delete', ids:['item-1', 'item-6'], master_password:MASTER}).count, 2);
});

test('item.attachment.add, read and delete store files through Core and keep plan rules', () => {
  const f = onPlan('teams'), receipt = file('receipt.txt', 'Furnace service, 12 December 2026.');
  const added = f.call('keyhollow.item.attachment.add', {id:'item-12', file:receipt});
  assert.deepEqual(added.attachment, {id:'attachment-1', file_name:'receipt.txt', size:34});
  const back = f.call('keyhollow.item.attachment.read', {id:'item-12', attachment_id:'attachment-1'}).attachment;
  assert.deepEqual([back.base64, back.mime_type], [receipt.base64, 'text/plain']);
  rejects(f, () => f.call('keyhollow.item.attachment.add', {id:'item-12', file:receipt}), 'invalid_value', /same file name/);
  rejects(f, () => f.call('keyhollow.item.attachment.add', {id:'item-3', file:{...file('a.txt', 'x'), sha256:'0'.repeat(64)}}), 'invalid_attachment');
  rejects(f, () => f.call('keyhollow.item.attachment.read', {id:'item-6', attachment_id:'attachment-1'}), 'not_found');
  assert.equal(f.call('keyhollow.item.attachment.delete', {id:'item-12', attachment_id:'attachment-1'}).message, 'Deleted attachment');
  rejects(f, () => f.call('keyhollow.item.attachment.delete', {id:'item-12', attachment_id:'attachment-1'}), 'not_found');
  assert.deepEqual(events(f), [[1103, 'item-12'], [1104, 'item-12']]);
  const g = free();
  rejects(g, () => g.call('keyhollow.item.attachment.add', {id:'item-3', file:receipt}), 'plan_required', /Premium/);
  rejects(g, () => g.call('keyhollow.item.attachment.add', {id:'item-12', file:receipt}), 'plan_required', /free organizations/);
});

test('items.match applies each website\'s match detection and the equivalent domains', () => {
  const f = fixture(), match = url => f.call('keyhollow.items.match', {url}).matches.map(m => [m.item.id, m.uris.map(u => u.strategy).join()]);
  // Boundary table: page address, then the logins it matches.
  const table = [
    ['https://www.chase.com/personal', [['item-1', 'domain']]],
    ['https://secure.peco.com/accounts/login', [['item-2', 'host']]],
    ['https://www.peco.com/', []],
    ['https://www.amazon.co.uk/ap/signin', [['item-3', 'domain']]],
    ['https://www.comcast.net/', [['item-8', 'domain']]],
    ['https://www.youtube.com/', [['item-4', 'domain,domain']]],
    ['https://script.google.com/home', []],
    ['https://www.linkedin.com/login', []],
    ['https://www.dropbox.com/login', []]];
  for (const [url, expected] of table) assert.deepEqual(match(url), expected, url);
  const result = f.call('keyhollow.items.match', {url:'https://xfinity.com'});
  assert.deepEqual([result.base_domain, result.equivalent_domains], ['xfinity.com', ['comcast.com', 'comcast.net', 'xfinity.com']]);
  // Excluding the Google group, and a custom group, change base domain matching.
  f.call('keyhollow.domain_rules.set', {excluded_global:[0]});
  assert.deepEqual(match('https://www.youtube.com/'), []);
  f.call('keyhollow.item.create', {type:'login', name:'SEPTA', login:{uris:[{uri:'https://www.septakey.org/'}]}});
  assert.deepEqual(match('https://www5.septa.org/'), [['item-17', 'domain']]);
  rejects(f, () => f.call('keyhollow.items.match', {url:'   '}), 'invalid_value');
});

test('keyhollow.item.changed_by_member records another member\'s edit with history and an event', () => {
  const f = onPlan('teams');
  f.event(event('ev-1', '2026-12-28T10:00:00-05:00', 'keyhollow.item.changed_by_member', {item_id:'item-8', member_id:'member-2',
    changes:{login:{password:'kh-meadow-new-from-dev'}}, device_type:'mobile_android'}));
  const item = f.data.items[7];
  assert.deepEqual([item.password_history[0].password, item.revisions.at(-1).actor_member_id, item.revisions.at(-1).changed],
    ['kh-meadow-ZR6JT3WK8B-glow', 'member-2', ['login.password']]);
  assert.deepEqual(f.data.organizations[0].events.map(e => [e.type, e.acting_member_id, e.device_type]), [[1101, 'member-2', 'mobile_android']]);
  const change = (id, payload) => f.event(event(id, '2026-12-28T11:00:00-05:00', 'keyhollow.item.changed_by_member', payload));
  rejects(f, () => change('ev-2', {item_id:'item-3', member_id:'member-2', changes:{name:'x'}}), 'invalid_value', /organization item/);
  rejects(f, () => change('ev-3', {item_id:'item-8', member_id:'member-1', changes:{name:'x'}}), 'invalid_value', /another member/);
  rejects(f, () => change('ev-4', {item_id:'item-10', member_id:'member-2', changes:{name:'x'}}), 'organization_access_denied');
  rejects(f, () => change('ev-5', {item_id:'item-10', member_id:'member-3', changes:{name:'x'}}), 'organization_access_denied');
  rejects(f, () => change('ev-6', {item_id:'item-8', member_id:'member-2', changes:{login:{password:'kh-meadow-new-from-dev'}}}), 'invalid_value', /repeats/);
});
