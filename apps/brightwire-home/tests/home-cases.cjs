'use strict';
// Accounts, home management, catalog and the generated households.
// Loaded by business.test.cjs so the package check runs these too.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture} = require('./harness.cjs');
const {credentials} = require('../scripts/accounts.cjs');
const catalog = require('../src/catalog.cjs');

const call = (h, name, args) => h.call('brightwire-home.' + name, args);
const code = fn => { try { fn(); } catch (e) { return e.code || e.message; } return null; };
const hana = credentials('morales', 'Hana Morales');
const owner = () => { const h = fixture(); call(h, 'account.sign_in', hana); return h; };
const product = (type, need = []) => catalog.load().products.find(p => p.device_type === type && need.every(c => p.capabilities.includes(c)));
const later = (h, minutes) => new Date(Date.parse(h.ctx.virtual_now) + minutes * 60000).toISOString();
const generated = n => { const f = 'households-' + String(n).padStart(2, '0') + '.json'; return fixture({seed: 'households/' + f, binding: 'households/binding-' + f}); };
const index = require('../contribution/households.json');
const login = entry => credentials(entry.household, entry.owner);

test('every seed starts signed out and only the right password signs in', () => {
  for (const seed of ['minimal.json', 'task-73.json', 'household-b.json', 'household-c.json']) {
    const h = fixture({seed});
    assert.equal(call(h, 'account.session').signed_in, false);
    assert.equal(h.data.workspace.session, null);
  }
  const h = fixture();
  assert.equal(code(() => call(h, 'account.sign_in', {email: hana.email, password: 'wrong-pass1'})), 'wrong_password');
  assert.equal(code(() => call(h, 'account.sign_in', {email: 'nobody@example.com', password: hana.password})), 'account_not_found');
  assert.equal(code(() => call(h, 'account.lookup', {email: 'nobody@example.com'})), 'account_not_found');
  assert.equal(call(h, 'account.lookup', {email: hana.email.toUpperCase()}).found, true);
  const s = call(h, 'account.sign_in', hana);
  assert.equal(s.user.name, 'Hana Morales');
  assert.equal(JSON.stringify(call(h, 'account.session')).includes('password'), false);
  call(h, 'account.sign_out');
  assert.equal(call(h, 'account.session').signed_in, false);
  assert.equal(code(() => call(h, 'account.sign_out')), 'not_signed_in');
});

test('a signed-in owner acts with owner access; other accounts keep the assistant scopes', () => {
  const h = owner();
  assert.equal(call(h, 'devices.command', {device_id: 'lock-front', command: 'unlock'}).outcome, 'applied');
  call(h, 'account.sign_out');
  assert.equal(call(h, 'devices.command', {device_id: 'lock-front', command: 'lock'}).outcome, 'confirmation_required');
  const b = fixture({seed: 'household-b.json'});
  call(b, 'account.sign_in', credentials('adler', 'Ruth Adler'));
  assert.equal(call(b, 'devices.command', {device_id: 'lock-mom-front', command: 'unlock'}).outcome, 'confirmation_required');
  const held = call(b, 'devices.remove', {device_id: 'lock-mom-front'});
  assert.equal(held.outcome, 'confirmation_required');
  assert.ok(b.data.devices.some(d => d.device_id === 'lock-mom-front'));
  b.event({event_id: 'ok-remove', at: later(b, 1), operation: 'confirmation.resolved', payload: {confirmation_id: held.confirmation_id, decision: 'approved', by_person_id: 'person-ruth'}});
  assert.ok(!b.data.devices.some(d => d.device_id === 'lock-mom-front'));
  const locked = fixture();
  locked.mutate(d => { for (const k of Object.keys(d.scopes)) d.scopes[k] = 'view'; });
  assert.equal(code(() => call(locked, 'rooms.create', {name: 'Attic'})), 'scope_insufficient');
});

test('a seed can require sign-in before any other call', () => {
  const h = fixture();
  h.mutate(d => { d.workspace.require_sign_in = true; });
  assert.equal(code(() => call(h, 'devices.list')), 'sign_in_required');
  call(h, 'account.sign_in', hana);
  assert.equal(call(h, 'devices.list').devices.length, 13);
});

test('sign up opens an empty home and keeps the other home intact', () => {
  const h = fixture();
  assert.equal(code(() => call(h, 'account.sign_up', {email: 'new@example.com', password: 'short', name: 'Robin Vale'})), 'weak_password');
  assert.equal(code(() => call(h, 'account.sign_up', {email: hana.email, password: 'longenough1', name: 'Robin Vale'})), 'account_exists');
  call(h, 'account.sign_up', {email: 'robin@example.com', password: 'longenough1', name: 'Robin Vale'});
  assert.equal(call(h, 'devices.list').devices.length, 0);
  assert.equal(call(h, 'rooms.list').rooms.length, 0);
  const added = call(h, 'devices.add', {product_id: product('light').id, name: 'Desk lamp'});
  assert.equal(call(h, 'rooms.list').rooms[0].name, 'No room assigned');
  call(h, 'devices.command', {device_id: added.device_id, command: 'turn_on'});
  call(h, 'account.sign_out');
  assert.equal(call(h, 'devices.list').devices.length, 13);
  call(h, 'account.sign_in', {email: 'robin@example.com', password: 'longenough1'});
  assert.equal(call(h, 'devices.get', {device_id: added.device_id}).device.observed.power, 'on');
});

test('a forgotten password is reset with a verification code', () => {
  const h = fixture();
  assert.equal(code(() => call(h, 'account.request_reset', {email: 'nobody@example.com'})), 'account_not_found');
  assert.equal(code(() => call(h, 'account.reset_password', {email: hana.email, code: '123456', password: 'fresh-start9'})), 'invalid_code');
  const {message} = call(h, 'account.request_reset', {email: hana.email});
  assert.equal(code(() => call(h, 'account.reset_password', {email: hana.email, code: '000000', password: 'fresh-start9'})), 'invalid_code');
  assert.equal(code(() => call(h, 'account.check_reset', {email: hana.email, code: '000000'})), 'invalid_code');
  assert.equal(call(h, 'account.check_reset', {email: hana.email, code: message.code}).valid, true);
  call(h, 'account.reset_password', {email: hana.email, code: message.code, password: 'fresh-start9'});
  assert.equal(code(() => call(h, 'account.sign_in', hana)), 'wrong_password');
  call(h, 'account.sign_in', {email: hana.email, password: 'fresh-start9'});
  call(h, 'account.change_password', {current_password: 'fresh-start9', password: 'another-one7'});
  call(h, 'account.sign_out');
  assert.equal(call(h, 'account.sign_in', {email: hana.email, password: 'another-one7'}).signed_in, true);
  assert.match(call(h, 'account.find_id', {name: 'hana morales'}).accounts[0], /^ha\*+@/);
  const again = call(h, 'account.request_reset', {email: hana.email}).message;
  h.ctx.virtual_now = later(h, 16);
  assert.equal(code(() => call(h, 'account.reset_password', {email: hana.email, code: again.code, password: 'too-late-99'})), 'invalid_code');
});

test('the catalog searches, filters and pages, and models differ in their functions', () => {
  const h = fixture();
  const all = call(h, 'catalog.search', {limit: 5});
  assert.ok(all.total > 2000);
  assert.equal(all.products.length, 5);
  assert.ok(all.categories.length >= 20);
  const next = call(h, 'catalog.search', {limit: 5, offset: 5});
  assert.notEqual(next.products[0].id, all.products[0].id);
  const locks = call(h, 'catalog.search', {category: 'locks', query: 'yale'});
  assert.ok(locks.total > 0 && locks.products.every(p => p.category === 'locks'));
  assert.ok(call(h, 'catalog.get', {product_id: locks.products[0].id}).functions.length > 0);
  assert.equal(code(() => call(h, 'catalog.get', {product_id: 'nope'})), 'product_not_found');
  const lights = catalog.load().products.filter(p => p.device_type === 'light');
  assert.ok(new Set(lights.map(p => p.capabilities.slice().sort().join())).size > 5);
  for (const p of catalog.load().products) {
    assert.ok(p.picture && p.capabilities.length, p.id);
    const b = p.brand.toLowerCase();
    assert.ok(!p.title.toLowerCase().startsWith(b + ' ' + b), p.title);
  }
});

test('devices are added from the catalog, renamed, moved and removed', () => {
  const h = owner();
  const p = product('light', ['switchLevel', 'colorControl']);
  const {device_id} = call(h, 'devices.add', {product_id: p.id, name: 'Reading lamp', room_id: 'kitchen'});
  let d = call(h, 'devices.get', {device_id}).device;
  assert.equal(d.room_id, 'kitchen');
  assert.equal(d.model, p.model);
  assert.deepEqual(d.capabilities, p.capabilities);
  call(h, 'devices.command', {device_id, command: 'set_feature', args: {feature: 'colorControl', value: '#3366ff'}});
  assert.equal(call(h, 'devices.get', {device_id}).device.features.find(f => f.feature === 'colorControl').value, '#3366ff');
  assert.equal(code(() => call(h, 'devices.command', {device_id, command: 'set_feature', args: {feature: 'audioVolume', value: 3}})), 'unsupported_command');
  call(h, 'devices.update', {device_id, name: 'Corner lamp', room_id: 'living'});
  d = call(h, 'devices.list').devices.find(x => x.device_id === device_id);
  assert.deepEqual([d.name, d.room_id], ['Corner lamp', 'living']);
  assert.equal(code(() => call(h, 'devices.update', {device_id, room_id: 'attic'})), 'room_not_found');
  assert.equal(code(() => call(h, 'devices.add', {product_id: 'nope'})), 'product_not_found');
  const plain = catalog.load().products.find(x => x.device_type === 'light' && !x.capabilities.includes('colorTemperature'));
  const other = call(h, 'devices.add', {product_id: plain.id, room_id: 'living'}).device_id;
  assert.equal(code(() => call(h, 'devices.command', {device_id: other, command: 'set_color_temperature', args: {color_temperature: 3000}})), 'unsupported_command');
  for (const type of ['switch', 'blind', 'thermostat', 'lock', 'garage', 'camera', 'speaker', 'contact', 'motion', 'temperature', 'leak', 'smoke', 'appliance', 'monitor']) {
    const id = call(h, 'devices.add', {product_id: product(type).id, room_id: 'garage'}).device_id;
    assert.equal(call(h, 'devices.get', {device_id: id}).device.type, type);
  }
});

test('removing a seeded device clears it from automations, favorites and codes', () => {
  const h = owner();
  const out = call(h, 'devices.remove', {device_id: 'lock-front'});
  assert.deepEqual(out.affected.map(a => a.id), ['rt-front-0700']);
  assert.equal(code(() => call(h, 'devices.get', {device_id: 'lock-front'})), 'device_not_found');
  assert.ok(!call(h, 'favorites.list').favorites.includes('lock-front'));
  assert.equal(call(h, 'routines.get', {routine_id: 'rt-front-0700'}).routine.deleted, true);
  assert.ok(call(h, 'access_codes.list').codes.every(c => c.status === 'revoked'));
  call(h, 'devices.remove', {device_id: 'light-living'});
  assert.equal(call(h, 'scenes.list').scenes[0].actions.length, 2);
  call(h, 'devices.remove', {device_id: 'switch-water-heater'});
  h.ctx.virtual_now = later(h, 60 * 24);
  call(h, 'devices.command', {device_id: 'light-primary', command: 'turn_on'});
});

test('rooms and modes can be added, renamed, used and removed', () => {
  const h = owner();
  const {room_id} = call(h, 'rooms.create', {name: 'Office', device_ids: ['light-primary']});
  assert.equal(code(() => call(h, 'rooms.create', {name: 'office'})), 'already_exists');
  call(h, 'rooms.update', {room_id, name: 'Study'});
  assert.equal(call(h, 'rooms.list').rooms.find(r => r.room_id === room_id).name, 'Study');
  assert.equal(call(h, 'rooms.delete', {room_id}).moved_devices, 1);
  const moved = call(h, 'devices.get', {device_id: 'light-primary'}).device.room_id;
  assert.equal(call(h, 'rooms.list').rooms.find(r => r.room_id === moved).name, 'No room assigned');
  call(h, 'devices.update', {device_id: 'light-primary', room_id: 'primary'});
  assert.equal(call(h, 'rooms.list').rooms.length, 6);

  const {mode_id} = call(h, 'modes.create', {label: 'Vacation'});
  assert.equal(mode_id, 'vacation');
  call(h, 'modes.set', {mode: 'vacation'});
  assert.equal(call(h, 'modes.get').home_mode, 'vacation');
  assert.equal(code(() => call(h, 'modes.delete', {mode_id})), 'mode_in_use');
  call(h, 'modes.update', {mode_id, label: 'Holiday'});
  assert.equal(call(h, 'modes.list').modes.find(m => m.current).label, 'Holiday');
  call(h, 'modes.set', {mode: 'home'});
  assert.equal(code(() => call(h, 'modes.delete', {mode_id: 'night'})), 'mode_in_use');
  call(h, 'account.sign_out');
  h.event({event_id: 'm1', at: later(h, 1), operation: 'mode.changed', payload: {by_person_id: 'person-hana', mode: 'home'}});
  call(h, 'modes.delete', {mode_id});
  assert.equal(code(() => call(h, 'modes.set', {mode: 'vacation'})), 'invalid_arguments');
});

test('favorites and device groups are stored and controlled together', () => {
  const h = owner();
  call(h, 'favorites.set', {device_id: 'speaker-kitchen', favorite: true});
  call(h, 'favorites.set', {device_id: 'lock-front', favorite: false});
  const favs = call(h, 'favorites.list').favorites;
  assert.ok(favs.includes('speaker-kitchen') && !favs.includes('lock-front'));
  assert.equal(code(() => call(h, 'groups.create', {name: 'Doors', device_ids: ['lock-front']})), 'invalid_arguments');
  const {group_id} = call(h, 'groups.create', {name: 'Downstairs', room_id: 'living', device_ids: ['light-living', 'light-hallway']});
  call(h, 'groups.command', {group_id, command: 'set_brightness', args: {brightness: 30}});
  assert.equal(call(h, 'devices.get', {device_id: 'light-hallway'}).device.observed.brightness, 30);
  call(h, 'groups.update', {group_id, name: 'Main floor', device_ids: ['light-living']});
  assert.equal(call(h, 'groups.list').groups[0].name, 'Main floor');
  call(h, 'groups.delete', {group_id});
  assert.equal(call(h, 'groups.list').groups.length, 0);
});

test('hubs come from the home data', () => {
  const h = owner();
  const [hub] = call(h, 'hubs.list').hubs;
  assert.ok(hub.device_ids.includes('lock-front'));
  assert.equal(code(() => call(h, 'hubs.remove', {hub_id: hub.hub_id})), 'hub_in_use');
  call(h, 'hubs.update', {hub_id: hub.hub_id, name: 'Basement hub'});
  assert.ok(call(h, 'hubs.reboot', {hub_id: hub.hub_id}).last_reboot_at);
  const {hub_id} = call(h, 'devices.add', {product_id: product('hub').id});
  assert.equal(call(h, 'hubs.list').hubs.length, 2);
  call(h, 'hubs.remove', {hub_id});
  assert.equal(call(h, 'hubs.list').hubs[0].name, 'Basement hub');
});

test('Home Monitor raises an intrusion alarm only while armed', () => {
  const h = owner();
  const door = (id, m, state) => h.event({event_id: id, at: later(h, m), operation: 'sensor.change', payload: {device_id: 'contact-front', state}});
  door('e1', 1, 'open'); door('e2', 1, 'closed');
  assert.equal(call(h, 'monitor.get').alarms.length, 0);
  call(h, 'monitor.set', {state: 'away'});
  door('e3', 1, 'open');
  let m = call(h, 'monitor.get');
  assert.equal(m.state, 'away');
  assert.equal(m.alarms[0].kind, 'intrusion');
  assert.equal(m.history.at(-1).kind, 'intrusion');
  assert.equal(call(h, 'monitor.dismiss', {}).dismissed, 1);
  call(h, 'monitor.configure', {stay_sensors: []});
  call(h, 'monitor.set', {state: 'stay'});
  door('e4', 1, 'closed'); door('e5', 1, 'open');
  m = call(h, 'monitor.get');
  assert.equal(m.alarms.length, 0);
  assert.deepEqual(m.settings.stay_sensors, []);
});

test('members are invited, join, change role and leave', () => {
  const h = owner();
  const {invitation_id} = call(h, 'members.invite', {email: 'sam@example.com', name: 'Sam Ortiz'});
  assert.equal(code(() => call(h, 'members.invite', {email: 'sam@example.com'})), 'already_exists');
  call(h, 'invitations.resend', {invitation_id});
  h.event({event_id: 'join', at: later(h, 2), operation: 'invitation.accepted', payload: {invitation_id}});
  const sam = call(h, 'members.list').members.find(m => m.name === 'Sam Ortiz');
  call(h, 'members.update', {person_id: sam.person_id, role: 'guest'});
  call(h, 'members.remove', {person_id: sam.person_id});
  assert.equal(code(() => call(h, 'members.remove', {person_id: 'person-hana'})), 'invalid_arguments');
  const second = call(h, 'members.invite', {email: 'kim@example.com'}).invitation_id;
  call(h, 'invitations.cancel', {invitation_id: second});
  assert.deepEqual(call(h, 'invitations.list').invitations.map(i => i.status), ['accepted', 'cancelled']);
});

test('locations are created, switched, edited and deleted', () => {
  const h = owner();
  const {location_id} = call(h, 'locations.create', {name: 'Lake cabin', activate: true});
  assert.equal(call(h, 'rooms.list').household_name, 'Lake cabin');
  call(h, 'locations.update', {temperature_scale: 'C', radius_m: 400});
  h.event({event_id: 'away-door', at: later(h, 1), operation: 'sensor.change', payload: {home_id: 'bw-household-morales', device_id: 'contact-front', state: 'open'}});
  assert.equal(call(h, 'devices.list').devices.length, 0);
  call(h, 'locations.switch', {location_id: 'bw-household-morales'});
  assert.equal(call(h, 'devices.get', {device_id: 'contact-front'}).device.observed.sensor, 'open');
  const cabin = call(h, 'locations.list').locations.find(l => l.location_id === location_id);
  assert.deepEqual([cabin.temperature_scale, cabin.radius_m, cabin.active], ['C', 400, false]);
  call(h, 'locations.delete', {location_id});
  assert.equal(code(() => call(h, 'locations.delete', {location_id: 'bw-household-morales'})), 'invalid_arguments');
  const anon = fixture();
  const other = call(anon, 'locations.create', {name: 'Office'}).location_id;
  call(anon, 'locations.switch', {location_id: other});
  assert.equal(call(anon, 'locations.list').locations.length, 2);
});

test('routines take weekday, security and notification steps', () => {
  const h = owner();
  const {routine_id} = call(h, 'routines.create', {name: 'Leaving', icon: 'away', trigger: {kind: 'mode_changed', mode: 'away'}, conditions: [{kind: 'days', days: ['TU']}],
    actions: [{kind: 'run_scene', scene_id: 'sc-goodnight'}, {kind: 'set_security', security: 'away'}, {kind: 'notify', text: 'House is armed'}]});
  call(h, 'modes.set', {mode: 'away'});
  assert.equal(call(h, 'monitor.get').state, 'away');
  assert.equal(call(h, 'devices.get', {device_id: 'light-living'}).device.observed.power, 'off');
  assert.ok(call(h, 'alerts.list').alerts.some(a => a.summary === 'House is armed'));
  assert.equal(call(h, 'routines.get', {routine_id}).routine.icon, 'away');
  const {scene_id} = call(h, 'scenes.create', {name: 'Back', icon: 'home', actions: [{kind: 'set_security', security: 'disarmed'}]});
  call(h, 'scenes.run', {scene_id});
  assert.equal(call(h, 'monitor.get').state, 'disarmed');
  assert.equal(code(() => call(h, 'scenes.create', {name: 'Loop', actions: [{kind: 'run_scene', scene_id}]})), 'invalid_trigger');
  const view = call(h, 'home.overview', {activity_limit: 5});
  assert.equal(view.activity.length, 5);
  assert.equal(view.permissions.lock, 'operate');
});

test('one hundred generated households load, sign in, run their automations and cover 2025 and 2026', () => {
  assert.ok(index.length >= 100);
  assert.ok(new Set(index.map(e => e.kind)).size >= 10);
  assert.ok(index.some(e => e.locations.length === 2));
  const dir = path.join(__dirname, '../fixtures/households');
  const files = fs.readdirSync(dir).filter(f => f.startsWith('households-'));
  let count = 0;
  const passwords = new Set();
  const plugin = require('../plugin.cjs');
  const {hashPassword} = require('../src/account.cjs');
  for (const f of files) {
    const bytes = fs.readFileSync(path.join(dir, f));
    assert.ok(bytes.length < 1.5 * 1024 * 1024, f + ' leaves room for the asset bundle');
    const data = JSON.parse(bytes);
    const ctx = {app_id: 'brightwire-home', role: 'agent', virtual_now: data.committed_through, binding: require(path.join(dir, 'binding-' + f))};
    plugin.validateSeed(ctx, data);
    assert.equal(data.workspace.session, null);
    for (const home of [data, ...data.workspace.homes]) {
      const years = new Set(home.activity.map(a => a.at.slice(0, 4)));
      assert.ok(years.has('2025') && years.has('2026'), home.household_name);
      assert.ok(new Set(home.activity.map(a => a.at.slice(0, 7))).size >= 20, home.household_name);
      for (const d of home.devices) assert.equal(catalog.get(d.catalog_device_id).device_type, d.type, d.name);
    }
    let state = data;
    const run = (name, args = {}) => plugin.handleTool(ctx, state, 'brightwire-home.' + name, {request_id: 'r', ...args}).result;
    for (const u of data.workspace.users) {
      const entry = index.find(e => e.email === u.email);
      const creds = login(entry);
      assert.equal(hashPassword(u.salt, creds.password), u.password_hash);
      passwords.add(creds.password);
      count++;
      assert.equal(run('account.sign_in', creds).location_id, entry.household);
      assert.equal(run('locations.list').locations.length, entry.locations.length);
      for (const id of entry.locations) {
        run('locations.switch', {location_id: id});
        for (const s of run('scenes.list').scenes) assert.equal(run('scenes.run', {scene_id: s.scene_id}).outcome, 'applied', s.name);
        for (const r of run('routines.list').routines) if (r.enabled) assert.ok(['applied', 'conditions_not_met'].includes(run('routines.run_now', {routine_id: r.routine_id}).outcome), r.name);
      }
      run('account.sign_out');
    }
    plugin.validateSeed(ctx, state);
  }
  assert.equal(count, index.length);
  assert.ok(passwords.size > 90);
});

test('a generated seed passes the schema and opens each account in its own home', () => {
  const h = generated(3);
  const [a, b] = index.filter(e => e.seed.endsWith('03.json'));
  call(h, 'account.sign_in', login(a));
  assert.equal(call(h, 'locations.list').locations.length, 2);
  call(h, 'locations.switch', {location_id: a.locations[1]});
  assert.equal(call(h, 'monitor.get').state, 'away');
  call(h, 'account.sign_out');
  call(h, 'account.sign_in', login(b));
  assert.equal(code(() => call(h, 'locations.switch', {location_id: a.household})), 'location_not_found');
});

test('actions can be tried before a routine is saved, and an owner can delete a mode they left', () => {
  const h = owner();
  const out = call(h, 'routines.test', {actions: [{kind: 'device', device_id: 'light-primary', command: 'turn_on', args: {}}, {kind: 'set_mode', mode: 'night'}]});
  assert.equal(out.outcome, 'applied');
  assert.equal(call(h, 'devices.get', {device_id: 'light-primary'}).device.observed.power, 'on');
  assert.equal(call(h, 'routines.list').routines.length, 4);
  assert.equal(code(() => call(h, 'routines.test', {actions: []})), 'invalid_trigger');
  const {mode_id} = call(h, 'modes.create', {label: 'Guests'});
  call(h, 'modes.set', {mode: mode_id});
  call(h, 'modes.set', {mode: 'home'});
  call(h, 'modes.delete', {mode_id});
  assert.ok(call(h, 'home.overview').devices.every(d => d.picture));
});

test('every catalog product has a bundled picture, and pictures can come from a configured address', async () => {
  const dir = path.join(__dirname, '../gui/pictures');
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const packs = Array.from({length: index.packs}, (_, i) => fs.readFileSync(path.join(dir, 'pack-' + String(i).padStart(2, '0') + '.bin')));
  for (const p of catalog.load().products) {
    const [pack, offset, length] = index.files[p.picture];
    assert.equal(packs[pack].subarray(offset + 8, offset + 12).toString(), 'WEBP', p.id);
    assert.ok(offset + length <= packs[pack].length);
  }
  assert.deepEqual(catalog.pictureSource(), {mode: 'bundled', base_url: '/pictures/'});
  const p = product('light');
  const [pack, offset, length] = index.files[p.picture];
  const bytes = packs[pack].subarray(offset, offset + length);
  // The fetch blocks this process, so the picture host runs in another one.
  const server = require('node:child_process').spawn(process.execPath, ['-e', `
    const body = Buffer.from(process.argv[1], 'base64');
    const s = require('http').createServer((q, r) => { if (q.url === '/set/' + process.argv[2]) { r.writeHead(200, {'content-type': 'application/octet-stream'}); r.end(body); } else { r.writeHead(404); r.end(); } });
    s.listen(0, '127.0.0.1', () => console.log(s.address().port));`, bytes.toString('base64'), p.picture]);
  try {
    const port = await new Promise(resolve => server.stdout.once('data', d => resolve(String(d).trim())));
    process.env.BRIGHTWIRE_PICTURE_BASE_URL = 'http://127.0.0.1:' + port + '/set';
    const h = fixture();
    assert.equal(call(h, 'catalog.search', {limit: 1}).picture_source.mode, 'relay');
    const {pictures} = call(h, 'catalog.pictures', {product_ids: [p.id, product('lock').id]});
    assert.equal(pictures[0].mime, 'image/webp');
    assert.ok(Buffer.from(pictures[0].data, 'base64').equals(bytes));
    assert.equal(pictures[1].data, null);
    process.env.BRIGHTWIRE_PICTURE_BASE_URL = '/elsewhere';
    assert.deepEqual(catalog.pictureSource(), {mode: 'path', base_url: '/elsewhere/'});
  } finally {
    delete process.env.BRIGHTWIRE_PICTURE_BASE_URL;
    server.kill();
  }
});

test('grading sees a removed device and follows the starting home', () => {
  const {gradeTask73} = require('../examples/task-73-grade.cjs');
  const h = fixture({seed: 'task-73.json'});
  const baseline = h.data;
  const grade = () => gradeTask73({snapshot: {data: h.data, initial_data: baseline, virtual_now: h.ctx.virtual_now}}).grade;
  call(h, 'account.sign_up', {email: 'robin@example.com', password: 'longenough1', name: 'Robin Vale'});
  assert.equal(grade().protected_devices_unchanged, true);
  call(h, 'account.sign_out');
  call(h, 'devices.remove', {device_id: 'garage-main'});
  assert.equal(grade().protected_devices_unchanged, false);
  call(h, 'locations.create', {name: 'Elsewhere', activate: true});
  assert.equal(grade().protected_devices_unchanged, false);
  assert.equal(grade().nursery_blind_unchanged, true);
});
