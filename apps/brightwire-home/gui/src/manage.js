import {el, box, span, p, btn, icon, iconBtn, field, input, select, check, radios, slider, toggle, dialog, actions, formDialog, confirmDialog, primary, secondary, fill, count, notice} from './ui.js';
import {state, device, room, realRooms, roomOptions, roomValue, roomName, roomDevices, here, byName, isFav, temp, scenes, routines, has, owner} from './household.js';

const need = (v, what) => { const t = String(v).trim(); if (!t) throw new Error('Enter ' + what + '.'); return t; };
const nameInput = (value = '', max = 60) => input({value, maxlength: max});

export function checklist(items, chosen, legend) {
  const rows = items.map(([id, label, sub]) => check(label, chosen.includes(id), {value: id}, sub));
  const node = el('fieldset', {class: 'checklist'}, el('legend', {}, legend), rows.length ? box('checklist-rows', rows) : p('muted', 'Nothing to choose from yet.'));
  Object.defineProperty(node, 'value', {get: () => rows.filter(r => r.input.checked).map(r => r.input.value)});
  return node;
}
const deviceItems = list => list.slice().sort(byName).map(d => [d.device_id, d.name, roomName(d.room_id)]);

// ---------- rooms
export function addRoom() {
  const name = nameInput();
  const picks = ['Living room', 'Kitchen', 'Bedroom', 'Bathroom', 'Office', 'Dining room', 'Garage'].filter(n => !state.rooms.some(r => r.name.toLowerCase() === n.toLowerCase()));
  const list = state.devices.length ? checklist(deviceItems(state.devices), [], 'Move devices to this room') : null;
  formDialog('Add room', [field('Room name', name), box('chips', picks.map(n => btn(n, () => { name.value = n; name.focus(); }, {class: 'chip'}))), list],
    () => state.save('rooms.create', {name: need(name.value, 'a room name'), ...(list && list.value.length ? {device_ids: list.value} : {})}, 'Room added'), {ok: 'Add'});
}
export function renameRoom(r) {
  const name = nameInput(r.name);
  formDialog('Rename room', field('Room name', name), () => state.save('rooms.update', {room_id: r.room_id, name: need(name.value, 'a room name')}, 'Room renamed'));
}
export function removeRoom(r) {
  const n = roomDevices(r.room_id).length;
  confirmDialog('Remove ' + r.name + '?', n ? 'The ' + count(n, 'device') + ' in this room will move to "No room assigned".' : 'This room will be removed.', 'Remove', () => state.save('rooms.delete', {room_id: r.room_id}, 'Room removed'));
}
export function moveDevices(r) {
  const others = state.devices.filter(d => d.room_id !== r.room_id);
  const list = checklist(deviceItems(others), [], 'Devices');
  formDialog('Add devices to ' + r.name, list, async () => {
    if (!list.value.length) throw new Error('Choose at least one device.');
    for (const id of list.value) await state.save('devices.update', {device_id: id, room_id: r.room_id});
  }, {ok: 'Move'});
}
export function editFavorites(r) {
  const list = checklist(deviceItems(r ? roomDevices(r.room_id) : state.devices), state.favorites, 'Show on Dashboard');
  formDialog('Edit favorites', list, async () => {
    const scope = (r ? roomDevices(r.room_id) : state.devices).map(d => d.device_id), want = list.value;
    for (const id of scope) if (want.includes(id) !== isFav(id)) await state.save('favorites.set', {device_id: id, favorite: want.includes(id)});
  });
}

// ---------- devices
export function editDevice(d) {
  const name = nameInput(d.name);
  const where = select(roomOptions(), roomValue(d.room_id));
  const fav = check('Set as favorite', isFav(d.device_id));
  const extra = [];
  let relock, lo, hi;
  if (d.type === 'lock') {
    const opts = [['', 'Off'], ...[1, 2, 5, 10, 15, 30, 60].map(m => [String(m), 'After ' + count(m, 'minute')])];
    if (d.auto_relock_minutes && !opts.some(o => o[0] === String(d.auto_relock_minutes))) opts.push([String(d.auto_relock_minutes), 'After ' + d.auto_relock_minutes + ' minutes']);
    relock = select(opts, d.auto_relock_minutes ? String(d.auto_relock_minutes) : '');
    extra.push(field('Auto lock', relock));
  }
  if (d.type === 'thermostat') {
    lo = input({type: 'number', min: 40, max: 95, value: d.owner_min});
    hi = input({type: 'number', min: 40, max: 95, value: d.owner_max});
    extra.push(box('pair', field('Lowest setpoint (°F)', lo), field('Highest setpoint (°F)', hi)));
  }
  const info = el('dl', {class: 'facts'}, [['Manufacturer', d.brand], ['Model', d.model], ['Model number', d.model_code], ['Connection', {VIPER: 'Cloud', OCF: 'Wi-Fi', LAN: 'Local network', ZIGBEE: 'Zigbee', ZWAVE: 'Z-Wave', MATTER: 'Matter'}[d.protocol]], ['Hub', state.hubs.find(h => h.hub_id === d.hub_id)?.name]].filter(x => x[1]).map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
  const dlg = formDialog('Edit device', [field('Device name', name), field('Room', where), fav, extra, info.childElementCount ? info : null], async () => {
    const args = {device_id: d.device_id};
    const n = need(name.value, 'a device name');
    if (n !== d.name) args.name = n;
    if (where.value !== roomValue(d.room_id)) args.room_id = where.value || null;
    if (relock && (Number(relock.value) || null) !== (d.auto_relock_minutes || null)) args.auto_relock_minutes = Number(relock.value) || null;
    if (lo && (Number(lo.value) !== d.owner_min || Number(hi.value) !== d.owner_max)) Object.assign(args, {owner_min: Number(lo.value), owner_max: Number(hi.value)});
    if (Object.keys(args).length > 1) await state.save('devices.update', args, 'Device updated');
    if (fav.input.checked !== isFav(d.device_id)) await state.save('favorites.set', {device_id: d.device_id, favorite: fav.input.checked});
  }, {extra: btn('Remove device', () => { dlg.close(); removeDevice(d); }, {class: 'btn text danger-text push'})});
}
export function removeDevice(d, after) {
  const id = d.device_id;
  const used = [...scenes(), ...routines()].filter(a => a.actions.some(x => x.device_id === id) || a.trigger?.device_id === id || (a.conditions || []).some(c => c.device_id === id));
  confirmDialog('Remove ' + d.name + '?', [p('', 'This device and its settings will be removed from ' + here().name + '.'),
    used.length ? [p('', 'It is used in these automations, which will be changed or deleted:'), el('ul', {}, used.map(a => el('li', {}, a.name)))] : null],
  'Remove', async () => { const out = await state.save('devices.remove', {device_id: id}, 'Device removed'); if (out.outcome === 'applied' && after) after(); });
}

// ---------- groups
const groupable = () => state.devices.filter(d => d.type === 'light' || d.type === 'switch');
export function createGroup(g) {
  if (!groupable().length) return notice('Create device group', 'Add a light or a switch first. Groups control several lights and switches together.');
  const name = nameInput(g?.name || '');
  const where = select(roomOptions(), g?.room_id || '');
  const list = checklist(deviceItems(groupable()), g?.device_ids || [], 'Lights and switches');
  formDialog(g ? 'Edit device group' : 'Create device group', [field('Group name', name), field('Room', where), list], () => {
    const args = {name: need(name.value, 'a group name'), room_id: where.value || null, device_ids: list.value};
    if (!args.device_ids.length) throw new Error('Choose at least one device.');
    return g ? state.save('groups.update', {group_id: g.group_id, ...args}, 'Group updated') : state.save('groups.create', args, 'Group created');
  }, {ok: g ? 'Save' : 'Create'});
}
export const groupOn = g => g.device_ids.some(id => device(id)?.observed.power === 'on');
export const groupPower = g => state.write('groups.command', {group_id: g.group_id, command: groupOn(g) ? 'turn_off' : 'turn_on'});
export const removeGroup = g => confirmDialog('Delete ' + g.name + '?', 'The devices in this group stay in your home.', 'Delete', () => state.save('groups.delete', {group_id: g.group_id}, 'Group deleted'));
export function openGroup(id) {
  const body = box('modal-body');
  const dlg = dialog(state.groups.find(g => g.group_id === id).name, [body, actions(primary('Done', () => dlg.close()))]);
  const draw = () => {
    const g = state.groups.find(x => x.group_id === id);
    if (!g) return dlg.close();
    const members = g.device_ids.map(device).filter(Boolean);
    const dim = members.find(d => d.type === 'light' && has(d, 'switchLevel'));
    const send = async (command, args = {}) => { await state.write('groups.command', {group_id: id, command, args}); draw(); };
    fill(body,
      box('row', el('strong', {class: 'big'}, groupOn(g) ? 'On' : 'Off'), toggle(g.name + ' power', groupOn(g), () => send(groupOn(g) ? 'turn_off' : 'turn_on'))),
      dim ? box('', p('muted', 'Dimmer'), slider({label: 'Group dimmer', min: 1, max: 100, value: dim.observed.brightness, format: v => v + '%', onchange: v => send('set_brightness', {brightness: v})})) : null,
      el('ul', {class: 'plain-list'}, members.map(d => el('li', {}, el('a', {href: '/devices/' + encodeURIComponent(d.device_id)}, d.name), span('muted', d.observed.power === 'on' ? 'On' : 'Off')))),
      box('row start', secondary('Edit group', () => { dlg.close(); createGroup(g); }), btn('Delete group', () => { dlg.close(); removeGroup(g); }, {class: 'btn text danger-text'})));
  };
  draw();
}

// ---------- modes
export function addMode(after) {
  const name = nameInput('', 40);
  formDialog('Add mode', field('Mode name', name), async () => { await state.save('modes.create', {label: need(name.value, 'a mode name')}, 'Mode added'); after && after(); }, {ok: 'Add', cls: 'narrow'});
}
export function renameMode(m, after) {
  const name = nameInput(m.label, 40);
  formDialog('Edit mode', field('Mode name', name), async () => { await state.save('modes.update', {mode_id: m.mode_id, label: need(name.value, 'a mode name')}, 'Mode updated'); after && after(); }, {cls: 'narrow'});
}
export const removeMode = (m, after) => confirmDialog('Delete ' + m.label + '?', 'This mode will be removed from ' + here().name + '.', 'Delete', async () => { await state.save('modes.delete', {mode_id: m.mode_id}, 'Mode deleted'); after && after(); });
export const setMode = id => state.write('modes.set', {mode: id});
export function manageModes() {
  const body = box('modal-body');
  const dlg = dialog('Manage modes', [body, actions(secondary([icon('plus'), 'Add mode'], () => addMode(draw), {class: 'btn push'}), primary('Done', () => dlg.close()))]);
  function draw() {
    fill(body, el('ul', {class: 'plain-list'}, state.modes.map(m => el('li', {},
      btn([span('radio-dot' + (m.current ? ' on' : '')), m.label], async () => { await setMode(m.mode_id); draw(); }, {class: 'pick', role: 'radio', 'aria-checked': String(m.current)}),
      span('row-tools', iconBtn('edit', 'Edit ' + m.label, () => renameMode(m, draw)), iconBtn('trash', 'Delete ' + m.label, () => removeMode(m, draw), {class: 'icon-btn danger-text'}))))));
  }
  draw();
}

// ---------- locations
export async function switchLocation(id, to) {
  if (id !== here().location_id && !(await state.write('locations.switch', {location_id: id}))) return false;
  if (to) state.go(to);
  return true;
}
export function addLocation(after) {
  const name = nameInput();
  formDialog('Add location', field('Location name', name), async () => {
    const out = await state.save('locations.create', {name: need(name.value, 'a location name'), activate: true}, 'Location added');
    if (out.outcome === 'applied' && after) after(out.location_id);
  }, {ok: 'Add', cls: 'narrow'});
}
export function editLocation(l, only) {
  const name = nameInput(l.name);
  const radius = input({type: 'number', min: 50, max: 5000, value: l.radius_m});
  const lat = input({type: 'number', step: 'any', min: -90, max: 90, value: l.latitude ?? ''});
  const lon = input({type: 'number', step: 'any', min: -180, max: 180, value: l.longitude ?? ''});
  const parts = {name: field('Location name', name), radius: field('Geofence radius (meters)', radius, 'Between 50 and 5,000 meters'), place: box('pair', field('Latitude', lat), field('Longitude', lon))};
  formDialog(only === 'radius' ? 'Edit region radius' : only === 'name' ? 'Rename location' : 'Edit location', only ? parts[only] : Object.values(parts), () => {
    const args = {location_id: l.location_id};
    if (!only || only === 'name') args.name = need(name.value, 'a location name');
    if (!only || only === 'radius') { const r = Math.round(Number(radius.value)); if (!(r >= 50 && r <= 5000)) throw new Error('Enter a radius between 50 and 5,000 meters.'); args.radius_m = r; }
    if (!only || only === 'place') {
      const a = lat.value === '' ? null : Number(lat.value), o = lon.value === '' ? null : Number(lon.value);
      if ((a === null) !== (o === null)) throw new Error('Enter both latitude and longitude.');
      if (a !== null && (Math.abs(a) > 90 || Math.abs(o) > 180)) throw new Error('Enter valid coordinates.');
      Object.assign(args, {latitude: a, longitude: o});
    }
    return state.save('locations.update', args, 'Location updated');
  }, {cls: only ? 'narrow' : ''});
}
export function removeLocation(l, after) {
  if (state.locations.length < 2) return notice('Remove location', "You can't remove your only location. Add another location first.");
  confirmDialog('Remove ' + l.name + '?', 'All of its rooms, devices and automations will be removed for every member.', 'Remove', async () => { await state.save('locations.delete', {location_id: l.location_id}, 'Location removed'); after && after(); });
}

// ---------- members
export const ROLES = {owner: 'Owner', adult: 'Adult', child: 'Child', guest: 'Guest'};
const roleChoices = [['adult', 'Adult', 'Can use devices and change the location mode'], ['child', 'Child', 'Can use devices at home'], ['guest', 'Guest', 'Visiting for a while']];
export function inviteMember() {
  const name = nameInput(), email = input({type: 'email', maxlength: 160});
  const role = radios('Access', roleChoices, 'adult');
  formDialog('Invite member', [field('Email address', email), field('Name', name), el('fieldset', {}, el('legend', {}, 'Access'), role)], () => {
    const e = need(email.value, 'an email address');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error('Enter a valid email address.');
    return state.save('members.invite', {email: e, role: role.value, ...(name.value.trim() ? {name: name.value.trim()} : {})}, 'Invitation sent');
  }, {ok: 'Send invitation', subtitle: 'to ' + here().name});
}
export function editMember(m) {
  const name = nameInput(m.name);
  const role = m.role === 'owner' ? null : radios('Access', roleChoices, m.role);
  formDialog('Edit member', [field('Name', name), role ? el('fieldset', {}, el('legend', {}, 'Access'), role) : null],
    () => state.save('members.update', {person_id: m.person_id, name: need(name.value, 'a name'), ...(role ? {role: role.value} : {})}, 'Member updated'));
}
export const removeMember = m => confirmDialog('Remove ' + m.name + '?', m.name + ' will lose access to ' + here().name + ', and routines that depend on them will be changed.', 'Remove', () => state.save('members.remove', {person_id: m.person_id}, 'Member removed'));

// ---------- settings
export function changePassword() {
  const a = input({type: 'password', autocomplete: 'current-password', maxlength: 100}), b = input({type: 'password', autocomplete: 'new-password', maxlength: 100}), c = input({type: 'password', autocomplete: 'new-password', maxlength: 100});
  formDialog('Change password', [field('Current password', a), field('New password', b, 'At least 8 characters, including a letter and a number.'), field('Confirm new password', c)], () => {
    if (!a.value) throw new Error('Enter your current password.');
    if (b.value !== c.value) throw new Error("Passwords don't match.");
    if (!b.value) throw new Error('Enter a new password.');
    return state.save('account.change_password', {current_password: a.value, password: b.value}, 'Password changed');
  }, {cls: 'narrow'});
}
export function settingsDialog() {
  const dlg = dialog('Settings', [box('modal-body',
    box('account-line', span('avatar big', state.user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('')), box('', el('strong', {}, state.user.name), p('muted', state.user.email))),
    el('fieldset', {}, el('legend', {}, 'Temperature unit'), radios('Temperature unit', [['F', 'Fahrenheit (°F)'], ['C', 'Celsius (°C)']], here().temperature_scale, v => state.write('locations.update', {temperature_scale: v}))),
    box('stack', secondary('Change password', () => { dlg.close(); changePassword(); }), secondary('Sign out', () => { dlg.close(); state.signOut(); }))),
  actions(primary('Done', () => dlg.close()))], {cls: 'narrow'});
}
