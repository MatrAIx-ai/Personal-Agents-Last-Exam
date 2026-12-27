'use strict';
// Import data and Export vault.
const test = require('node:test');
const assert = require('node:assert/strict');
const formats = require('../src/formats.cjs');
const {fixture, rejects, seedWith, onPlan, MASTER} = require('./support.cjs');

const exportAs = (f, args) => f.call('keyhollow.vault.export', {master_password:MASTER, ...args});
const importAs = (f, args) => f.call('keyhollow.vault.import', args);

test('vault.export writes Bitwarden JSON for My vault, without items in the trash', () => {
  const f = onPlan('teams'), out = exportAs(f, {format:'json'}), file = JSON.parse(out.contents);
  assert.deepEqual([out.file_name, out.mime_type, out.item_count], ['bitwarden_export_20261228090000.json', 'application/json', 10]);
  assert.deepEqual(file.folders.map(x => x.name), ['Finance', 'Finance/Taxes', 'Home']);
  const chase = file.items.find(i => i.name === 'Chase');
  assert.deepEqual([chase.type, chase.reprompt, chase.login.password, chase.login.uris[0].match, chase.passwordHistory.length], [1, 0, 'kh-anchor-K7QX4MP2ZH-tide', null, 1]);
  assert.deepEqual(file.items.find(i => i.name === 'PECO').login.uris[0].match, 1);
  assert.deepEqual(file.items.find(i => i.name === 'Home server deploy key').sshKey.publicKey.slice(0, 11), 'ssh-ed25519');
  assert.equal(file.items.find(i => i.name === 'Home alarm code').secureNote.type, 0);
  assert.ok(!file.items.some(i => i.name === 'Dropbox'));
  assert.deepEqual(f.data.organizations[0].events.map(e => e.type), [1007]);
  rejects(f, () => exportAs(f, {format:'json', master_password:'wrong'}), 'invalid_master_password');
  rejects(f, () => exportAs(f, {format:'xml'}), 'invalid_value');
  rejects(f, () => exportAs(f, {format:'encrypted_json'}), 'invalid_value', /File password/);
});

test('vault.export writes Bitwarden CSV with logins and notes only, and an organization\'s vault', () => {
  const f = onPlan('teams');
  const rows = formats.parseCsv(exportAs(f, {format:'csv'}).contents);
  assert.deepEqual(rows.map(r => [r.type, r.name]), [['login', 'Chase'], ['login', 'PECO'], ['login', 'Amazon'], ['login', 'Gmail'], ['login', 'LinkedIn'],
    ['login', 'IRS'], ['note', 'Home alarm code']]);
  assert.deepEqual([rows[0].folder, rows[0].favorite, rows[3].login_uri, rows[5].reprompt], ['Finance', '1', 'https://mail.google.com/,https://accounts.google.com/', '1']);
  const org = exportAs(f, {format:'csv', organization_id:'organization-1'});
  assert.equal(org.file_name, 'bitwarden_org_export_20261228090000.csv');
  assert.deepEqual(formats.parseCsv(org.contents).map(r => [r.collections, r.name]),
    [['Household', 'Xfinity'], ['Household', 'The School District of Philadelphia'], ['Streaming', 'Netflix'], ['Household', 'Guest Wi-Fi']]);
  assert.deepEqual(JSON.parse(exportAs(f, {format:'json', organization_id:'organization-1'}).contents).collections.map(c => c.name), ['Household', 'Streaming']);
  assert.deepEqual(f.data.organizations[0].events.map(e => e.type), [1007, 1602, 1602]);
  const member = fixture({seed:seedWith(s => { s.organizations[0].members[0].role = 'user'; s.organizations[0].members[1].role = 'owner'; s.organizations[0].collections.forEach(c => { c.access[0].level = 'edit'; }); })});
  rejects(member, () => exportAs(member, {format:'json', organization_id:'organization-1'}), 'organization_access_denied');
});

test('a password-protected export reads back only with its file password', () => {
  const f = fixture(), out = exportAs(f, {format:'encrypted_json', file_password:'file-pass-2026'}), file = JSON.parse(out.contents);
  assert.deepEqual([out.file_name, file.encrypted, file.passwordProtected, file.kdfType, file.kdfIterations], ['bitwarden_encrypted_export_20261228090000.json', true, true, 0, 600000]);
  assert.match(file.data, /^2\.[^|]+\|[^|]+\|[^|]+$/);
  assert.ok(!out.contents.includes('kh-anchor'));
  const g = fixture();
  rejects(g, () => importAs(g, {format:'bitwarden_json', contents:out.contents, file_password:'not-it'}), 'invalid_value', /file password is not correct/);
  rejects(g, () => importAs(g, {format:'bitwarden_json', contents:out.contents}), 'invalid_value', /password-protected/);
  const result = importAs(g, {format:'bitwarden_json', contents:out.contents, file_password:'file-pass-2026', folder_id:'folder-3'});
  assert.deepEqual(result.imported, {login:6, card:1, identity:1, note:1, ssh_key:1, folders:3});
  assert.deepEqual(g.data.folders.slice(3).map(x => x.name), ['Home/Finance', 'Home/Finance/Taxes', 'Home/Home']);
  const copy = g.data.items.find(i => i.id === 'item-17');
  assert.deepEqual([copy.name, copy.folder_id, copy.login.password, copy.password_history.map(h => h.password)], ['Chase', 'folder-4', 'kh-anchor-K7QX4MP2ZH-tide',
    ['kh-anchor-HN4VR7TQ2W-tide']]);
});

test('vault.import reads Bitwarden CSV and Chrome CSV, skipping what the format cannot hold', () => {
  const f = fixture();
  const csv = 'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n' +
    'Travel,1,login,Amtrak,,"Member: 4417\nSeat: aisle",0,"https://www.amtrak.com/,https://amtrak.com",rina.okafor,kh-rail-T3MZ8KQ4VN-car,\n' +
    ',,note,Passport renewal,Mail by March,,1,,,,\n' + ',,identity,Someone,,,0,,,,\n';
  const result = importAs(f, {format:'bitwarden_csv', contents:csv});
  assert.deepEqual([result.total, result.imported.folders, result.skipped], [2, 1, [{identifier:'Someone', description:'Bitwarden CSV files hold only logins and secure notes.'}]]);
  const amtrak = f.data.items.find(i => i.name === 'Amtrak');
  assert.deepEqual([amtrak.favorite, amtrak.login.uris.length, amtrak.fields.map(x => x.name), f.data.folders.at(-1).name], [true, 2, ['Member', 'Seat'], 'Travel']);
  assert.equal(f.data.items.find(i => i.name === 'Passport renewal').reprompt, true);
  const chrome = 'name,url,username,password,note\nSEPTA Key,https://www.septakey.org/account/login,rina.okafor,kh-key-R7TQ2MX9WN-pass,Transit card\n';
  assert.equal(importAs(f, {format:'chrome_csv', contents:chrome}).message, 'A total of 1 items were imported.');
  assert.equal(f.data.items.at(-1).notes, 'Transit card');
  rejects(f, () => importAs(f, {format:'chrome_csv', contents:'a,b\n1,2\n'}), 'invalid_value', /Chrome/);
  rejects(f, () => importAs(f, {format:'bitwarden_csv', contents:'name\n"open'}), 'invalid_value', /not closed/);
  rejects(f, () => importAs(f, {format:'lastpass', contents:'x'}), 'invalid_value', /format/);
  rejects(f, () => importAs(f, {format:'bitwarden_json', contents:'  '}), 'invalid_value', /Select a file/);
  rejects(f, () => importAs(f, {format:'bitwarden_json', contents:'{not json'}), 'invalid_value', /not valid JSON/);
  rejects(f, () => importAs(f, {format:'bitwarden_json', contents:'{"encrypted":true,"data":"x"}'}), 'not_supported', /account restricted/);
});

test('vault.import into an organization puts every item in a shared folder', () => {
  const f = fixture(), json = JSON.stringify({encrypted:false, collections:[{id:'c1', name:'Utilities'}],
    items:[{type:2, name:'Water account', notes:'Water Revenue Bureau', secureNote:{type:0}, collectionIds:['c1']}, {type:2, name:'Loose note', notes:'x', secureNote:{type:0}}]});
  rejects(f, () => importAs(f, {format:'bitwarden_json', contents:json, organization_id:'organization-1'}), 'invalid_value', /unassigned items/);
  const result = importAs(f, {format:'bitwarden_json', contents:json, organization_id:'organization-1', collection_id:'collection-1'});
  assert.deepEqual([result.total, result.imported.collections], [2, 1]);
  const org = f.data.organizations[0];
  assert.deepEqual(org.collections.at(-1), {id:'collection-3', name:'Household/Utilities', external_id:null, access:[{member_id:'member-1', group_id:null, level:'manage'}]});
  assert.deepEqual(f.data.items.slice(-2).map(i => i.collection_ids), [['collection-3'], ['collection-1']]);
  rejects(f, () => importAs(f, {format:'bitwarden_json', contents:json, organization_id:'organization-1', folder_id:'folder-1'}), 'invalid_value', /My folders/);
  rejects(f, () => importAs(f, {format:'bitwarden_json', contents:json, collection_id:'collection-1'}), 'invalid_value', /organization/);
  const member = fixture({seed:seedWith(s => { s.organizations[0].members[0].role = 'user'; s.organizations[0].members[1].role = 'owner'; })});
  rejects(member, () => importAs(member, {format:'bitwarden_json', contents:json, organization_id:'organization-1', collection_id:'collection-1'}), 'organization_access_denied');
  // A Free organization holds at most two shared folders.
  const free = fixture({seed:seedWith(s => { const o = s.organizations[0]; Object.assign(o, {plan:'free', seats:2, subscription:null}); o.members.pop(); o.collections[1].access.pop(); })});
  rejects(free, () => importAs(free, {format:'bitwarden_json', contents:json, organization_id:'organization-1', collection_id:'collection-1'}), 'plan_required', /up to 2 shared folders/);
});
