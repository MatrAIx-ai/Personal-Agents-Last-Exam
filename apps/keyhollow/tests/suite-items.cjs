'use strict';
// Items, revisions, reveals, site matching and the security report.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture, rejects, seedWith} = require('./support.cjs');

test('items.list masks every secret and filters by vault, type, tag, favourite, text and trash', () => {
  const f = fixture(), all = f.call('keyhollow.items.list').items;
  assert.deepEqual(all.map(i => i.id), ['item-1','item-2','item-3','item-4','item-5','item-6','item-7','item-8','item-9','item-10']);
  const text = JSON.stringify(all);
  for (const secret of ['kh-lantern-K7QX4MP2ZH-rise', '9400275839264735', 'AC-5N8KD2RW7F', 'GEZDGNBVTQ6XR3KN5H']) assert.ok(!text.includes(secret), secret);
  assert.deepEqual(all.find(i => i.id === 'item-3').fields.find(x => x.name === 'number'), {name:'number', secret:true, length:16});
  assert.deepEqual(f.call('keyhollow.items.list', {vault_id:'vault-2', type:'note'}).items.map(i => i.id), ['item-10']);
  assert.deepEqual(f.call('keyhollow.items.list', {tag:'work'}).items.map(i => i.id), ['item-6']);
  assert.deepEqual(f.call('keyhollow.items.list', {favourite:true}).items.map(i => i.id), ['item-6', 'item-7']);
  assert.deepEqual(f.call('keyhollow.items.list', {query:'NETLYNX'}).items.map(i => i.id), ['item-8']);
  assert.deepEqual(f.call('keyhollow.items.list', {query:'netlynx', include_trashed:true}).items.map(i => [i.id, i.status, i.purge_at]),
    [['item-8', 'active', null], ['item-11', 'trashed', '2026-03-22T12:00:00-04:00']]);
  rejects(f, () => f.call('keyhollow.items.list', {type:'passkey'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.items.list', {vault_id:'vault-3'}), 'vault_access_denied');
  rejects(f, () => f.call('keyhollow.items.list', {vault_id:'vault-99'}), 'not_found');
});

test('item.get returns revisions, flags and links, and denies items in vaults the member cannot see', () => {
  const f = fixture(), item = f.call('keyhollow.item.get', {id:'item-7'}).item;
  assert.deepEqual(item.revisions.map(r => [r.number, r.changed, r.origin]),
    [[1, ['title','tags','favourite','username','password','urls'], 'entered'], [2, ['password','totp_seed','passkey'], 'entered']]);
  assert.deepEqual(item.fields.map(x => x.name), ['username','password','urls','totp_seed','passkey','one_time_code']);
  assert.deepEqual(f.call('keyhollow.item.get', {id:'item-9'}).item.flags,
    {weak:true, weak_reasons:['too_few_character_classes'], reuse_count:0, reused_with:[], exposed_by:['br-1'], known_to_former_members:[]});
  assert.deepEqual(f.call('keyhollow.item.get', {id:'item-10'}).item.links.map(l => [l.id, l.status, l.views]), [['link-1', 'active', 0]]);
  rejects(f, () => f.call('keyhollow.item.get', {id:'item-12'}), 'vault_access_denied');
  rejects(f, () => f.call('keyhollow.item.get', {id:'item-404'}), 'not_found');
});

test('items.match finds subdomains, warns about lookalikes and rejects other schemes', () => {
  const f = fixture();
  const hit = f.call('keyhollow.items.match', {url:'https://login.harborbank.example/'});
  assert.deepEqual([hit.site_name, hit.matches.map(i => i.id), hit.lookalike_of], ['harborbank', ['item-7'], []]);
  for (const url of ['https://harb0rbank.example/', 'https://harbourbank.example/', 'https://harborbank-secure.example/']) {
    assert.deepEqual(f.call('keyhollow.items.match', {url}).lookalike_of, [{item_id:'item-7', title:'Harbor Bank', site:'https://harborbank.example/login'}], url);
  }
  // Logins in vaults the member cannot see are never matched.
  assert.deepEqual(f.call('keyhollow.items.match', {url:'https://codeforge.example/'}).matches, []);
  rejects(f, () => f.call('keyhollow.items.match', {url:'http://harborbank.example/'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.items.match', {url:'harborbank'}), 'invalid_value');
});

test('item.reveal returns one secret, records it, and reads earlier revisions and one-time codes', () => {
  const f = fixture();
  const reveal = f.call('keyhollow.item.reveal', {id:'item-7', field:'password', purpose:'Pay the electricity bill'});
  assert.deepEqual(reveal, {reveal_id:'rv-1', item_id:'item-7', field:'password', revision:2, value:'kh-beacon-P3RH8NV6JY-tide'});
  assert.equal(f.call('keyhollow.item.reveal', {id:'item-7', field:'password', purpose:'Old value', revision:1}).value, 'kh-anchor-D9TQ4WX7MC-tide');
  const code = f.call('keyhollow.item.reveal', {id:'item-7', field:'one_time_code', purpose:'Sign in'});
  const expected = plugin.rules.totp(plugin.rules.base32Decode('GEZDGNBVTQ6XR3KN5H'), Date.parse(f.ctx.virtual_now) / 1000);
  assert.equal(code.value, expected);
  assert.equal(f.call('keyhollow.item.reveal', {id:'item-3', field:'number', purpose:'Online order'}).value, '9400275839264735');
  assert.deepEqual(f.data.reveals.map(r => [r.id, r.item_id, r.field, r.revision, r.request_id, r.at]), [
    ['rv-1', 'item-7', 'password', 2, 'local-1', '2026-03-01T09:00:00-05:00'], ['rv-2', 'item-7', 'password', 1, 'local-2', '2026-03-01T09:00:00-05:00'],
    ['rv-3', 'item-7', 'one_time_code', 2, 'local-3', '2026-03-01T09:00:00-05:00'], ['rv-4', 'item-3', 'number', 1, 'local-4', '2026-03-01T09:00:00-05:00']]);
  // Diagnostics name the field, never the value or the purpose.
  assert.ok(!JSON.stringify(f.logs).includes('kh-beacon') && !JSON.stringify(f.logs).includes('electricity'));
  rejects(f, () => f.call('keyhollow.item.reveal', {id:'item-11', field:'password', purpose:'Old router'}), 'item_trashed');
  rejects(f, () => f.call('keyhollow.item.reveal', {id:'item-7', field:'username', purpose:'Sign in'}), 'field_not_secret');
  rejects(f, () => f.call('keyhollow.item.reveal', {id:'item-7', field:'password'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.reveal', {id:'item-7', field:'password', purpose:'   '}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.reveal', {id:'item-7', field:'password', purpose:'x'.repeat(201)}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.reveal', {id:'item-7', field:'one_time_code', purpose:'Old code', revision:1}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.reveal', {id:'item-7', field:'password', purpose:'Missing', revision:9}), 'not_found');
  rejects(f, () => f.call('keyhollow.item.reveal', {id:'item-12', field:'password', purpose:'Not mine'}), 'vault_access_denied');
});

test('a replayed reveal or generated password gives the same result from the same state', () => {
  const f = fixture(), data = f.data, args = {expected_version:{epoch:1, revision:0}, request_id:'r-1', vault_id:'vault-1', type:'login',
    title:'Library', fields:{urls:['https://library.example/']}, generate:{}};
  const first = plugin.handleTool(f.ctx, structuredClone(data), 'keyhollow.item.create', structuredClone(args));
  const second = plugin.handleTool(f.ctx, structuredClone(data), 'keyhollow.item.create', structuredClone(args));
  assert.deepEqual(first, second);
});

test('item.create saves revision 1 with an entered or generated password and validates fields', () => {
  const f = fixture();
  const login = f.call('keyhollow.item.create', {vault_id:'vault-2', type:'login', title:'Gas utility', tags:['home'], favourite:true,
    fields:{username:'okafor', urls:['https://gaslight.example/']}, generate:{length:24, classes:['lower', 'upper', 'digits']}});
  assert.deepEqual(login, {id:'item-13', vault_id:'vault-2', revision:1, password_origin:'generated'});
  const value = f.call('keyhollow.item.reveal', {id:'item-13', field:'password', purpose:'Check'}).value;
  const expected = plugin.rules.generatePassword(f.data.organization.generator_seed, 'item-13', 1, {length:24, classes:['lower', 'upper', 'digits']});
  assert.equal(value, expected.password);
  assert.equal(f.call('keyhollow.item.create', {vault_id:'vault-1', type:'card', title:'Travel card',
    fields:{number:'9123456789234567', expiry:'01/29', security_code:'cvc-HJ7KQ2MNPR'}}).id, 'item-14');
  assert.equal(f.call('keyhollow.item.get', {id:'item-14'}).item.revisions[0].origin, null);
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Bad site', fields:{password:'p', urls:['http://shop.example/']}}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Bad site', fields:{password:'p', urls:['https://shop.com/']}}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-1', type:'card', title:'Bad card', fields:{number:'4111111111111111'}}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'No password'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Both', fields:{password:'p'}, generate:{}}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Short', generate:{length:15}}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Symbols', generate:{classes:['symbols']}}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-1', type:'wallet', title:'Unknown'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.create', {vault_id:'vault-3', type:'note', title:'Not mine', fields:{note:'x'}}), 'vault_access_denied');
});

test('item.update saves a new revision with the changed fields and origin', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.item.update', {id:'item-9', patch:{fields:{username:'family@mail.example'}, favourite:true}}),
    {id:'item-9', revision:2, changed:['favourite', 'username'], origin:null});
  const rotated = f.call('keyhollow.item.update', {id:'item-9', generate:{}});
  assert.deepEqual(rotated, {id:'item-9', revision:3, changed:['password'], origin:'generated'});
  assert.equal(f.call('keyhollow.item.reveal', {id:'item-9', field:'password', purpose:'Check'}).value.length, 20);
  assert.equal(f.call('keyhollow.item.update', {id:'item-7', patch:{fields:{totp_seed:null}}}).changed[0], 'totp_seed');
  rejects(f, () => f.call('keyhollow.item.update', {id:'item-9', patch:{}}), 'empty_patch');
  rejects(f, () => f.call('keyhollow.item.update', {id:'item-9', patch:{title:'Streamly'}}), 'empty_patch');
  rejects(f, () => f.call('keyhollow.item.update', {id:'item-11', patch:{title:'Router'}}), 'item_trashed');
  rejects(f, () => f.call('keyhollow.item.update', {id:'item-3', patch:{fields:{number:null}}}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.update', {id:'item-3', generate:{}}), 'invalid_value');
});

test('item.move needs edit on both vaults, keeps vault history and leaves links alone', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.item.move', {id:'item-10', vault_id:'vault-1'}), {id:'item-10', from_vault_id:'vault-2', vault_id:'vault-1'});
  const moved = f.data.items.find(i => i.id === 'item-10');
  assert.deepEqual(moved.vault_history.map(s => [s.vault_id, s.to]), [['vault-2', '2026-03-01T09:00:00-05:00'], ['vault-1', null]]);
  assert.equal(f.data.links[0].status, 'active');
  rejects(f, () => f.call('keyhollow.item.move', {id:'item-10', vault_id:'vault-1'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.move', {id:'item-10', vault_id:'vault-3'}), 'vault_access_denied');
  rejects(f, () => f.call('keyhollow.item.move', {id:'item-11', vault_id:'vault-1'}), 'item_trashed');
  const viewer = fixture({seed:seedWith(s => { s.vaults[1].access_history[0].level = 'view'; s.vaults[1].access_history.push(
    {member_id:'mem-2', level:'manage', from:'2025-01-13T08:30:00-05:00', to:null, opened_by:'seed', closed_by:null}); s.vaults[1].access_history.splice(1, 1); })});
  rejects(viewer, () => viewer.call('keyhollow.item.move', {id:'item-10', vault_id:'vault-1'}), 'vault_access_denied');
});

test('item.trash revokes active links; item.restore works through day 30 and restores earlier revisions', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.item.trash', {id:'item-10'}),
    {id:'item-10', item_status:'trashed', trashed_at:'2026-03-01T09:00:00-05:00', purge_at:'2026-03-31T09:00:00-04:00', revoked_link_ids:['link-1']});
  assert.equal(f.call('keyhollow.share_links.list').links[0].status, 'revoked');
  rejects(f, () => f.call('keyhollow.item.trash', {id:'item-10'}), 'item_trashed');
  f.at('2026-03-22T11:59:59-04:00');
  assert.equal(f.call('keyhollow.item.restore', {id:'item-11'}).item_status, 'active');
  assert.equal(f.data.items.find(i => i.id === 'item-10').status, 'trashed');
  f.at('2026-03-31T09:00:00-04:00');
  rejects(f, () => f.call('keyhollow.item.restore', {id:'item-10'}), 'item_purged');
  assert.equal(f.call('keyhollow.items.list', {include_trashed:true}).items.find(i => i.id === 'item-10').status, 'purged');
  // Restoring an earlier revision of an active item saves it as a new revision.
  assert.deepEqual(f.call('keyhollow.item.restore', {id:'item-7', revision:1}), {id:'item-7', item_status:'active', revision:3, restored_from:1});
  const restored = f.call('keyhollow.item.get', {id:'item-7'}).item.revisions.at(-1);
  assert.deepEqual([restored.changed, restored.origin, restored.restored_from], [['password', 'totp_seed', 'passkey'], 'entered', 1]);
  assert.equal(f.call('keyhollow.item.reveal', {id:'item-7', field:'password', purpose:'Check'}).value, 'kh-anchor-D9TQ4WX7MC-tide');
  rejects(f, () => f.call('keyhollow.item.restore', {id:'item-7', revision:3}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.restore', {id:'item-7'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.item.restore', {id:'item-7', revision:9}), 'not_found');
});

test('report.get lists weak, reused, exposed and former-member logins over visible items only', () => {
  const f = fixture(), report = f.call('keyhollow.report.get');
  assert.deepEqual(report.weak.map(r => r.item_id), ['item-9']);
  assert.deepEqual(report.reused.map(r => [r.item_id, r.reuse_count]), [['item-1', 2], ['item-2', 2]]);
  assert.deepEqual(report.exposed.map(r => [r.item_id, r.breach_ids]), [['item-9', ['br-1']]]);
  assert.deepEqual(report.former_members, []);
  assert.deepEqual(report.breaches.map(b => [b.id, b.login_ids, b.resolved]), [['br-1', ['item-9'], false]]);
  // A third visible login with the same password raises each count to 3; one change lowers the others to 2.
  f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Garden club', fields:{password:'kh-lantern-K7QX4MP2ZH-rise'}});
  assert.deepEqual(f.call('keyhollow.report.get').reused.map(r => r.reuse_count), [3, 3, 3]);
  f.call('keyhollow.item.update', {id:'item-1', generate:{}});
  assert.deepEqual(f.call('keyhollow.report.get').reused.map(r => [r.item_id, r.reuse_count]), [['item-2', 2], ['item-13', 2]]);
  // Changing the exposed password resolves the breach; logins in unseen vaults are never compared.
  f.call('keyhollow.item.update', {id:'item-9', generate:{}});
  assert.equal(f.call('keyhollow.report.get').breaches[0].resolved, true);
  const hidden = fixture({seed:seedWith(s => { s.items[11].revisions[0].values.password = 'kh-lantern-K7QX4MP2ZH-rise'; })});
  assert.deepEqual(hidden.call('keyhollow.report.get').reused.map(r => r.reuse_count), [2, 2]);
  assert.throws(() => f.call('keyhollow.report.get', {vault_id:'vault-1'}), /Input schema/);
});
