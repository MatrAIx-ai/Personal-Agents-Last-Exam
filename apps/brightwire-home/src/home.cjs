'use strict';
// Managing a home: devices, rooms, modes, favorites, groups, hubs, members,
// locations and Home Monitor.
const crypto = require('node:crypto');
const {fail, copy} = require('./domain-utils.cjs');
const catalog = require('./catalog.cjs');
const features = require('./features.cjs');
const account = require('./account.cjs');

const H = () => require('./house.cjs').internals;
const SECURITY = {disarmed: 'Disarmed', stay: 'Armed (stay)', away: 'Armed (away)'};
const VIEWS = ['living', 'lounge', 'den', 'dining', 'kitchen', 'hallway', 'entry', 'bedroom', 'office', 'nursery', 'garage', 'driveway', 'frontyard', 'backyard', 'deck'];
const CLASSES = ['light', 'blind', 'thermostat', 'switch', 'lock', 'garage', 'camera', 'speaker', 'automations', 'modes', 'access_codes'];

function next(data, prefix) {
  let n = data.manage_counter || 1;
  const taken = new Set([...data.devices.map(d => d.device_id), ...data.rooms.map(r => r.room_id), ...(data.removed_devices || []).map(d => d.device_id)]);
  let id;
  do { id = prefix + '-' + n; n += 1; } while (taken.has(id));
  data.manage_counter = n;
  return id;
}

function clean(value, what, max = 60) {
  const text = String(value == null ? '' : value).trim().replace(/\s+/g, ' ');
  if (!text) fail('invalid_arguments', 'Enter a ' + what + '.');
  if (text.length > max) fail('invalid_arguments', 'The ' + what + ' can have at most ' + max + ' characters.');
  return text;
}
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

function log(ctx, data, command, summary, deviceId) {
  H().activity(ctx, data, {actor_kind: 'assistant', actor_id: 'assistant', cause: ctx.cause || 'direct_command', request_id: ctx.request_id || null, event_id: ctx.event_id || null, device_id: deviceId || null, command, summary: summary.slice(0, 400)});
}

function touch(ctx, data) {
  if (data.location) data.location.modified_at = ctx.virtual_now;
}

// ---- defaults for seeds written before these fields existed
function modes(data) {
  return Array.isArray(data.modes) && data.modes.length ? data.modes : [{mode_id: 'away', label: 'Away'}, {mode_id: 'home', label: 'Home'}, {mode_id: 'night', label: 'Night'}];
}
function ensureModes(data) { if (!Array.isArray(data.modes) || !data.modes.length) data.modes = modes(data); return data.modes; }
function location(data) {
  return {country: 'USA', locale: 'en', latitude: null, longitude: null, radius_m: 250, temperature_scale: 'F', created_at: null, modified_at: null, ...(data.location || {})};
}
function monitor(data) {
  const m = data.monitor || {};
  return {state: m.state || 'disarmed', changed_at: m.changed_at || null, history: m.history || [], settings: {away_sensors: null, stay_sensors: null, leak: true, smoke: true, ...(m.settings || {})}};
}
function ensureMonitor(data) { data.monitor = monitor(data); return data.monitor; }
const list = (data, key) => data[key] || (data[key] = []);

function uuid(seed) {
  const s = crypto.createHash('sha1').update(String(seed)).digest('hex').slice(0, 32).split('');
  // Break long runs of digits, so an identifier never reads as a phone number.
  for (let i = 4; i < 32; i += 5) s[i] = 'abcdef'[parseInt(s[i], 16) % 6];
  s[12] = '4';
  const t = s.join('');
  return [t.slice(0, 8), t.slice(8, 12), t.slice(12, 16), t.slice(16, 20), t.slice(20, 32)].join('-');
}

// ---- permissions
function manageClass(data) {
  if (data.scopes.manage) return 'manage';
  const {effectiveScope} = require('./house.cjs');
  if (!CLASSES.some(c => ['operate', 'confirm'].includes(effectiveScope(data, c)))) fail('scope_insufficient', 'You do not have permission to change this home.');
  return null;
}
function guarded(ctx, data, op, args, className, target, summary) {
  const {request_id, expected_version, ...rest} = args;
  const cls = className || manageClass(data);
  if (cls) {
    const held = H().scopeOrConfirm(ctx, data, cls, {kind: 'manage', op, args: rest}, target, summary, () => OPS[op](ctx, copy(data), rest));
    if (held) return held;
  }
  return OPS[op](ctx, data, rest);
}

// ---- devices
function room(data, id) {
  const r = data.rooms.find(x => x.room_id === id);
  if (!r) fail('room_not_found', 'That room does not exist.');
  return r;
}
function unassigned(ctx, data) {
  let r = data.rooms.find(x => x.unassigned);
  if (!r) { r = {room_id: next(data, 'room'), name: 'No room assigned', floor: 'main', unassigned: true, created_at: ctx.virtual_now, modified_at: ctx.virtual_now}; data.rooms.push(r); }
  return r;
}
function dropEmptyUnassigned(data) {
  data.rooms = data.rooms.filter(r => !r.unassigned || data.devices.some(d => d.room_id === r.room_id));
}

function viewFor(roomName, product) {
  const t = (roomName + ' ' + (product ? product.model : '')).toLowerCase();
  const r = roomName.toLowerCase();
  const pairs = [[/nurs|baby|nursery/, 'nursery'], [/garage/, 'garage'], [/drive/, 'driveway'], [/back ?yard|garden|yard/, 'backyard'], [/patio|deck|porch|terrace|balcony/, 'deck'],
    [/kitchen/, 'kitchen'], [/dining/, 'dining'], [/office|study|den/, 'office'], [/bed/, 'bedroom'], [/hall|stair|landing/, 'hallway'], [/entr|foyer|front door/, 'entry'], [/family|lounge/, 'lounge']];
  if (product && product.category === 'doorbells') return /back/.test(r) ? 'backyard' : 'frontyard';
  for (const [re, v] of pairs) if (re.test(r)) return v;
  if (/outdoor|flood|spot/.test(t)) return 'driveway';
  return 'living';
}

function blankDevice() {
  return {online: true, fault: null, state_before_fault: null, power: null, brightness: null, color_temperature: null, position: null, thermo_mode: null, setpoint: null,
    current_temperature: null, owner_min: null, owner_max: null, rated_watts: null, high_load: false, lock: null, unlocked_at: null, auto_relock_minutes: null,
    garage: null, privacy: null, volume: null, sensor: null, sensor_value: null, opened_at: null, hearth_appliance_id: null, snapshot_asset_id: null, energy: [], energy_kwh_closed: 0};
}

function watts(product) {
  const t = product.model.toLowerCase();
  if (/heavy|40a|water heater/.test(t)) return 3000;
  return product.category === 'plugs' ? 60 : 40;
}

function describeProduct(device, product) {
  Object.assign(device, {brand: product.brand, model: product.model, product_title: product.title, catalog_device_id: product.id, product_category: product.category, protocol: product.protocol, capabilities: product.capabilities.slice()});
  if (product.model_code) device.model_code = product.model_code;
  device.features = features.initial(device.type, device.capabilities, device.device_id + product.id + ' ' + product.title);
  return device;
}

function newDevice(id, product, name, where, at) {
  const d = {...blankDevice(), device_id: id, room_id: where.room_id, type: product.device_type, name, added_at: at};
  const caps = product.capabilities;
  switch (d.type) {
    case 'light': Object.assign(d, {power: 'off', brightness: 100, color_temperature: caps.includes('colorTemperature') ? 2700 : null}); break;
    case 'switch': Object.assign(d, {power: 'off', rated_watts: watts(product), high_load: watts(product) >= 1500}); break;
    case 'blind': d.position = 100; break;
    case 'thermostat': Object.assign(d, {thermo_mode: caps.includes('thermostatHeatingSetpoint') || caps.includes('temperatureSetpoint') ? 'heat' : 'cool', setpoint: 70, current_temperature: 70, owner_min: 60, owner_max: 85}); break;
    case 'lock': d.lock = 'locked'; break;
    case 'garage': d.garage = 'closed'; break;
    case 'camera': Object.assign(d, {privacy: 'privacy_off', camera_view: viewFor(where.name, product)}); break;
    case 'speaker': d.volume = 25; break;
    case 'contact': d.sensor = 'closed'; break;
    case 'motion': case 'smoke': d.sensor = 'clear'; break;
    case 'leak': d.sensor = 'dry'; break;
    case 'temperature': Object.assign(d, {sensor: 'reading', sensor_value: 21}); break;
    default: break;
  }
  return describeProduct(d, product);
}

const hubBound = protocol => ['ZIGBEE', 'ZWAVE'].includes(protocol);
function newHub(id, product, name, where, at) {
  const t = product.model.toLowerCase();
  const protocols = /station|m3|hub 2|v3|smart home hub|smartthings hub/.test(t) ? ['Zigbee', 'Z-Wave', 'Matter', 'Thread'] : /hue|bridge/.test(t) ? ['Zigbee'] : /m2|aqara/.test(t) ? ['Zigbee', 'Matter'] : ['Matter', 'Thread'];
  const n = Math.floor(features.hash(id + product.id) * 900) + 100;
  return {hub_id: id, name, room_id: where ? where.room_id : null, brand: product.brand, model: product.model, product_title: product.title, catalog_device_id: product.id,
    firmware: '000.05' + (6 + (n % 3)) + '.000' + (10 + (n % 30)), hardware: product.model_code || product.model, protocols: /station|hub 2/.test(t) ? ['Zigbee', 'Matter', 'Thread'] : protocols, status: 'online', added_at: at, last_reboot_at: null};
}

function usesDevice(record, id) {
  return (record.actions || []).some(a => a.device_id === id) || (record.trigger && record.trigger.device_id === id) || (record.conditions || []).some(c => c.device_id === id);
}

function detach(ctx, data, id) {
  const affected = [];
  for (const [kind, rows] of [['scene', data.scenes], ['routine', data.routines]]) {
    for (const r of rows) {
      if (!usesDevice(r, id)) continue;
      if (!r.deleted) affected.push({kind, id: r.scene_id || r.routine_id, name: r.name});
      r.actions = r.actions.filter(a => a.device_id !== id);
      let broken = !r.actions.length;
      if (kind === 'routine') {
        r.conditions = r.conditions.filter(c => c.device_id !== id);
        if (r.trigger.device_id === id) { r.trigger = {kind: 'manual'}; broken = true; }
      }
      if (broken) { r.deleted = true; if (kind === 'routine') r.enabled = false; }
    }
  }
  for (const code of data.access_codes) {
    if (!code.locks.includes(id)) continue;
    if (code.locks.length > 1) code.locks = code.locks.filter(l => l !== id);
    else code.revoked = true;
  }
  for (const s of data.sessions) if (s.device_id === id && !s.stopped_at) s.stopped_at = ctx.virtual_now;
  for (const c of data.confirmations) {
    if (c.status === 'pending' && c.target.kind === 'device' && c.target.id === id) Object.assign(c, {status: 'cancelled', decision: 'cancelled', resolved_at: ctx.virtual_now});
  }
  if (data.favorites) data.favorites = data.favorites.filter(f => f !== id);
  for (const g of data.groups || []) g.device_ids = g.device_ids.filter(x => x !== id);
  if (data.monitor && data.monitor.settings) for (const k of ['away_sensors', 'stay_sensors']) if (Array.isArray(data.monitor.settings[k])) data.monitor.settings[k] = data.monitor.settings[k].filter(x => x !== id);
  return affected;
}

// ---- Home Monitor
function watched(data, m, state) {
  const sensors = data.devices.filter(d => d.type === 'contact' || d.type === 'motion');
  if (state === 'away') return m.settings.away_sensors || sensors.map(d => d.device_id);
  if (state === 'stay') return m.settings.stay_sensors || sensors.filter(d => d.type === 'contact').map(d => d.device_id);
  return [];
}
function remember(data, m, entry) {
  m.history.push({entry_id: next(data, 'mon'), ...entry});
  if (m.history.length > 300) m.history.splice(0, m.history.length - 300);
}
function setSecurity(ctx, data, state, meta = {}) {
  if (!SECURITY[state]) fail('invalid_arguments', 'Choose disarmed, stay or away.');
  const m = ensureMonitor(data);
  if (m.state === state) return m;
  const at = meta.at || ctx.virtual_now;
  const before = m.state;
  m.state = state;
  m.changed_at = at;
  remember(data, m, {at, kind: 'state', state, summary: SECURITY[state], device_id: null, alert_id: null});
  const routine = meta.actor_kind === 'routine';
  H().activity(ctx, data, {at, actor_kind: routine ? 'routine' : 'assistant', actor_id: routine ? meta.actor_id : 'assistant', cause: routine ? 'routine' : (meta.cause || ctx.cause || 'direct_command'),
    request_id: meta.request_id || ctx.request_id || null, event_id: meta.event_id || ctx.event_id || null, command: 'security_' + state, summary: 'Home Monitor changed from ' + SECURITY[before] + ' to ' + SECURITY[state]});
  H().fireTriggered(ctx, data, t => t.kind === 'security_changed' && t.security === state, {...meta, at});
  return m;
}
function watch(ctx, data, device) {
  const m = ensureMonitor(data);
  const last = data.alerts[data.alerts.length - 1];
  const fresh = last && last.device_id === device.device_id && last.created_at === ctx.virtual_now ? last : null;
  if ((device.type === 'leak' && device.sensor === 'wet' && m.settings.leak) || (device.type === 'smoke' && device.sensor === 'alarm' && m.settings.smoke)) {
    remember(data, m, {at: ctx.virtual_now, kind: device.type, state: m.state, summary: (device.type === 'leak' ? 'Moisture detected: ' : 'Smoke detected: ') + device.name, device_id: device.device_id, alert_id: fresh ? fresh.alert_id : null});
    return;
  }
  const tripped = (device.type === 'contact' && device.sensor === 'open') || (device.type === 'motion' && device.sensor === 'detected');
  if (!tripped || !watched(data, m, m.state).includes(device.device_id)) return;
  const summary = 'Intrusion detected: ' + device.name + (device.type === 'contact' ? ' opened' : ' detected motion');
  const alert = H().raiseAlert(ctx, data, {kind: 'intrusion', device_id: device.device_id, title: 'Brightwire: intrusion detected', summary});
  remember(data, m, {at: ctx.virtual_now, kind: 'intrusion', state: m.state, summary, device_id: device.device_id, alert_id: alert.alert_id});
}

// ---- invitations
function acceptInvitation(ctx, data, id) {
  const inv = (data.invitations || []).find(i => i.invitation_id === id);
  if (!inv || inv.status !== 'pending') fail('invitation_not_found', 'That invitation is no longer pending.');
  inv.status = 'accepted';
  inv.resolved_at = ctx.virtual_now;
  const member = {person_id: next(data, 'member'), name: inv.name, role: inv.role, presence: 'away', quiet_hours: null, email: inv.email, invited: true};
  data.members.push(member);
  inv.person_id = member.person_id;
  H().activity(ctx, data, {actor_kind: ctx.event_id ? 'member' : 'assistant', actor_id: ctx.event_id ? member.person_id : 'assistant', cause: ctx.event_id ? 'event' : 'direct_command', request_id: ctx.request_id || null, event_id: ctx.event_id || null, command: 'member_joined', summary: member.name + ' joined ' + data.household_name});
  return member;
}

function groupDevices(data, ids) {
  if (!Array.isArray(ids) || !ids.length) fail('invalid_arguments', 'Choose at least one device for the group.');
  const unique = [...new Set(ids)];
  for (const id of unique) {
    const d = H().requireDevice(data, id);
    if (!['light', 'switch'].includes(d.type)) fail('invalid_arguments', 'Only lights and switches can be grouped.');
  }
  return unique;
}
function group(data, id) { const g = (data.groups || []).find(x => x.group_id === id); if (!g) fail('group_not_found', 'That device group does not exist.'); return g; }
function hub(data, id) { const h = (data.hubs || []).find(x => x.hub_id === id); if (!h) fail('hub_not_found', 'That hub does not exist.'); return h; }
function mode(data, id) { const m = ensureModes(data).find(x => x.mode_id === id); if (!m) fail('mode_not_found', 'That mode does not exist.'); return m; }
function member(data, id) { const m = data.members.find(x => x.person_id === id && x.role !== 'assistant'); if (!m) fail('member_not_found', 'That member does not exist.'); return m; }

function applyLocation(ctx, home, args) {
  const loc = location(home);
  if (args.name != null) home.household_name = clean(args.name, 'location name');
  if (args.country != null) { if (!/^[A-Za-z]{2,3}$/.test(args.country)) fail('invalid_arguments', 'Use a country code such as USA.'); loc.country = args.country.toUpperCase(); }
  if (args.locale != null) loc.locale = clean(args.locale, 'locale', 10);
  if (args.timezone != null) home.timezone = clean(args.timezone, 'time zone', 80);
  if (args.radius_m != null) loc.radius_m = args.radius_m;
  if (args.latitude !== undefined) loc.latitude = args.latitude;
  if (args.longitude !== undefined) loc.longitude = args.longitude;
  if (args.temperature_scale) loc.temperature_scale = args.temperature_scale;
  loc.modified_at = ctx.virtual_now;
  home.location = loc;
}
function target(data, id) {
  const homeId = id || account.activeId(data);
  if (!account.locations(data).includes(homeId)) fail('location_not_found', 'That location does not exist.');
  return homeId;
}

const OPS = {
  'devices.add'(ctx, data, args) {
    const product = catalog.get(args.product_id, data);
    if (!product) fail('product_not_found', 'That product is not in the catalog.');
    if (data.devices.length >= 300) fail('limit_reached', 'This location has reached its device limit.');
    const name = clean(args.name || product.title.slice(0, 60), 'device name');
    const where = args.room_id ? room(data, args.room_id) : null;
    if (product.device_type === 'hub') {
      const h = newHub(next(data, 'hub'), product, name, where, ctx.virtual_now);
      list(data, 'hubs').push(h);
      log(ctx, data, 'hub_added', 'Added hub ' + name);
      touch(ctx, data);
      return {outcome: 'applied', hub_id: h.hub_id};
    }
    const known = ['light', 'blind', 'thermostat', 'switch', 'lock', 'garage', 'camera', 'speaker', 'contact', 'motion', 'temperature', 'leak', 'smoke', 'appliance', 'monitor'];
    if (!known.includes(product.device_type)) fail('unsupported_command', 'This product cannot be added.');
    const d = newDevice(next(data, 'dev'), product, name, where || unassigned(ctx, data), ctx.virtual_now);
    if (hubBound(product.protocol) && (data.hubs || []).length) d.hub_id = data.hubs[0].hub_id;
    data.devices.push(d);
    log(ctx, data, 'device_added', 'Added ' + name, d.device_id);
    touch(ctx, data);
    return {outcome: 'applied', device_id: d.device_id, room_id: d.room_id};
  },
  'devices.update'(ctx, data, args) {
    const d = H().requireDevice(data, args.device_id);
    const changes = [];
    if (args.name != null) { const n = clean(args.name, 'device name'); if (n !== d.name) { changes.push('Renamed ' + d.name + ' to ' + n); d.name = n; } }
    if (args.room_id !== undefined) {
      const r = args.room_id ? room(data, args.room_id) : unassigned(ctx, data);
      if (r.room_id !== d.room_id) { d.room_id = r.room_id; r.modified_at = ctx.virtual_now; changes.push('Moved ' + d.name + ' to ' + r.name); dropEmptyUnassigned(data); }
    }
    if (args.auto_relock_minutes !== undefined) {
      if (d.type !== 'lock') fail('unsupported_command', 'Auto lock is only for locks.');
      d.auto_relock_minutes = args.auto_relock_minutes;
      changes.push(d.name + ' auto lock ' + (args.auto_relock_minutes ? 'set to ' + args.auto_relock_minutes + ' min' : 'turned off'));
    }
    if (args.owner_min != null || args.owner_max != null) {
      if (d.type !== 'thermostat') fail('unsupported_command', 'Temperature limits are only for thermostats.');
      if (!account.ownerAccess(data)) fail('scope_insufficient', 'Only the owner can change temperature limits.');
      const lo = args.owner_min != null ? args.owner_min : d.owner_min, hi = args.owner_max != null ? args.owner_max : d.owner_max;
      if (lo < 40 || hi > 95 || lo > d.setpoint || hi < d.setpoint) fail('value_out_of_range', 'The limits must include the current setpoint of ' + d.setpoint + '°F.');
      d.owner_min = lo; d.owner_max = hi;
      changes.push(d.name + ' limits set to ' + lo + '–' + hi + '°F');
    }
    for (const c of changes) log(ctx, data, 'device_updated', c, d.device_id);
    if (changes.length) touch(ctx, data);
    return {outcome: 'applied', device_id: d.device_id};
  },
  'devices.remove'(ctx, data, args) {
    const d = H().requireDevice(data, args.device_id);
    const affected = detach(ctx, data, d.device_id);
    data.devices = data.devices.filter(x => x !== d);
    list(data, 'removed_devices').push({device_id: d.device_id, name: d.name, type: d.type, room_id: d.room_id, removed_at: ctx.virtual_now});
    dropEmptyUnassigned(data);
    log(ctx, data, 'device_removed', 'Removed ' + d.name, d.device_id);
    touch(ctx, data);
    return {outcome: 'applied', device_id: d.device_id, affected};
  },
  'rooms.create'(ctx, data, args) {
    const name = clean(args.name, 'room name');
    if (data.rooms.some(r => same(r.name, name))) fail('already_exists', 'A room with that name already exists.');
    if (data.rooms.length >= 60) fail('limit_reached', 'This location has reached its room limit.');
    const r = {room_id: next(data, 'room'), name, floor: args.floor || 'main', created_at: ctx.virtual_now, modified_at: ctx.virtual_now};
    data.rooms.push(r);
    for (const id of args.device_ids || []) H().requireDevice(data, id).room_id = r.room_id;
    dropEmptyUnassigned(data);
    log(ctx, data, 'room_added', 'Added room ' + name);
    touch(ctx, data);
    return {outcome: 'applied', room_id: r.room_id};
  },
  'rooms.update'(ctx, data, args) {
    const r = room(data, args.room_id);
    if (r.unassigned) fail('invalid_arguments', 'This group of devices cannot be renamed.');
    const name = clean(args.name, 'room name');
    if (data.rooms.some(x => x !== r && same(x.name, name))) fail('already_exists', 'A room with that name already exists.');
    log(ctx, data, 'room_updated', 'Renamed room ' + r.name + ' to ' + name);
    r.name = name; r.modified_at = ctx.virtual_now;
    touch(ctx, data);
    return {outcome: 'applied', room_id: r.room_id};
  },
  'rooms.delete'(ctx, data, args) {
    const r = room(data, args.room_id);
    if (r.unassigned) fail('invalid_arguments', 'Move or remove these devices first.');
    const inside = data.devices.filter(d => d.room_id === r.room_id);
    if (inside.length) { const u = unassigned(ctx, data); for (const d of inside) d.room_id = u.room_id; }
    for (const g of data.groups || []) if (g.room_id === r.room_id) g.room_id = null;
    for (const h of data.hubs || []) if (h.room_id === r.room_id) h.room_id = null;
    data.rooms = data.rooms.filter(x => x !== r);
    log(ctx, data, 'room_removed', 'Removed room ' + r.name);
    touch(ctx, data);
    return {outcome: 'applied', room_id: r.room_id, moved_devices: inside.length};
  },
  'modes.create'(ctx, data, args) {
    const label = clean(args.label, 'mode name', 40);
    const all = ensureModes(data);
    if (all.some(m => same(m.label, label))) fail('already_exists', 'A mode with that name already exists.');
    if (all.length >= 20) fail('limit_reached', 'This location has reached its mode limit.');
    let id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'mode';
    const base = id; let n = 2;
    while (all.some(m => m.mode_id === id)) id = base + '-' + n++;
    all.push({mode_id: id, label});
    log(ctx, data, 'mode_added', 'Added mode ' + label);
    touch(ctx, data);
    return {outcome: 'applied', mode_id: id};
  },
  'modes.update'(ctx, data, args) {
    const m = mode(data, args.mode_id);
    const label = clean(args.label, 'mode name', 40);
    if (data.modes.some(x => x !== m && same(x.label, label))) fail('already_exists', 'A mode with that name already exists.');
    log(ctx, data, 'mode_updated', 'Renamed mode ' + m.label + ' to ' + label);
    m.label = label;
    touch(ctx, data);
    return {outcome: 'applied', mode_id: m.mode_id};
  },
  'modes.delete'(ctx, data, args) {
    const m = mode(data, args.mode_id);
    const id = m.mode_id;
    if (data.home_mode === id) fail('mode_in_use', 'Switch to another mode before deleting the current one.');
    if (data.mode_rules.some(r => r.mode === id) || (data.assistant_carried_modes || []).includes(id)) fail('mode_in_use', 'This mode has permission rules and cannot be deleted right now.');
    const user = [...data.scenes, ...data.routines].find(r => !r.deleted && ((r.actions || []).some(a => a.kind === 'set_mode' && a.mode === id) || (r.trigger && r.trigger.mode === id) || (r.conditions || []).some(c => c.mode === id)));
    if (user) fail('mode_in_use', 'This mode is used by "' + user.name + '".');
    data.modes = data.modes.filter(x => x !== m);
    log(ctx, data, 'mode_removed', 'Removed mode ' + m.label);
    touch(ctx, data);
    return {outcome: 'applied', mode_id: id};
  },
  'favorites.set'(ctx, data, args) {
    const d = H().requireDevice(data, args.device_id);
    const favs = favorites(data).filter(f => f !== d.device_id);
    if (args.favorite) favs.push(d.device_id);
    data.favorites = favs;
    return {outcome: 'applied', favorites: favs.slice()};
  },
  'groups.create'(ctx, data, args) {
    const name = clean(args.name, 'group name');
    if ((data.groups || []).some(g => same(g.name, name))) fail('already_exists', 'A group with that name already exists.');
    const g = {group_id: next(data, 'group'), name, room_id: args.room_id ? room(data, args.room_id).room_id : null, device_ids: groupDevices(data, args.device_ids), created_at: ctx.virtual_now};
    list(data, 'groups').push(g);
    log(ctx, data, 'group_added', 'Created device group ' + name);
    return {outcome: 'applied', group_id: g.group_id};
  },
  'groups.update'(ctx, data, args) {
    const g = group(data, args.group_id);
    if (args.name != null) g.name = clean(args.name, 'group name');
    if (args.room_id !== undefined) g.room_id = args.room_id ? room(data, args.room_id).room_id : null;
    if (args.device_ids) g.device_ids = groupDevices(data, args.device_ids);
    log(ctx, data, 'group_updated', 'Updated device group ' + g.name);
    return {outcome: 'applied', group_id: g.group_id};
  },
  'groups.delete'(ctx, data, args) {
    const g = group(data, args.group_id);
    data.groups = data.groups.filter(x => x !== g);
    log(ctx, data, 'group_removed', 'Deleted device group ' + g.name);
    return {outcome: 'applied', group_id: g.group_id};
  },
  'hubs.update'(ctx, data, args) {
    const h = hub(data, args.hub_id);
    if (args.name != null) h.name = clean(args.name, 'hub name');
    if (args.room_id !== undefined) h.room_id = args.room_id ? room(data, args.room_id).room_id : null;
    log(ctx, data, 'hub_updated', 'Updated hub ' + h.name);
    return {outcome: 'applied', hub_id: h.hub_id};
  },
  'hubs.reboot'(ctx, data, args) {
    const h = hub(data, args.hub_id);
    if (h.status !== 'online') fail('device_offline', 'The hub is offline.');
    h.last_reboot_at = ctx.virtual_now;
    log(ctx, data, 'hub_rebooted', 'Rebooted hub ' + h.name);
    return {outcome: 'applied', hub_id: h.hub_id, last_reboot_at: h.last_reboot_at};
  },
  'hubs.remove'(ctx, data, args) {
    const h = hub(data, args.hub_id);
    const attached = data.devices.filter(d => d.hub_id === h.hub_id);
    if (attached.length) fail('hub_in_use', 'Remove the ' + attached.length + ' devices connected to this hub first.');
    data.hubs = data.hubs.filter(x => x !== h);
    log(ctx, data, 'hub_removed', 'Removed hub ' + h.name);
    return {outcome: 'applied', hub_id: h.hub_id};
  },
  'monitor.set'(ctx, data, args) {
    setSecurity(ctx, data, args.state);
    return {outcome: 'applied', state: data.monitor.state};
  },
  'monitor.configure'(ctx, data, args) {
    const m = ensureMonitor(data);
    for (const k of ['away_sensors', 'stay_sensors']) {
      if (args[k] === undefined) continue;
      if (args[k]) for (const id of args[k]) { const d = H().requireDevice(data, id); if (!['contact', 'motion'].includes(d.type)) fail('invalid_arguments', 'Only contact and motion sensors can watch for intrusion.'); }
      m.settings[k] = args[k] ? [...new Set(args[k])] : null;
    }
    for (const k of ['leak', 'smoke']) if (args[k] != null) m.settings[k] = args[k];
    remember(data, m, {at: ctx.virtual_now, kind: 'settings', state: m.state, summary: 'Monitoring settings updated', device_id: null, alert_id: null});
    return {outcome: 'applied', settings: copy(m.settings)};
  },
  'monitor.dismiss'(ctx, data, args) {
    const m = ensureMonitor(data);
    const ids = new Set(m.history.map(e => e.alert_id).filter(Boolean));
    let count = 0;
    for (const a of data.alerts) {
      if (!ids.has(a.alert_id) || a.acknowledged_at || (args.alert_id && a.alert_id !== args.alert_id)) continue;
      a.acknowledged_at = ctx.virtual_now; a.snooze_until = null; count += 1;
    }
    if (args.alert_id && !count) fail('alert_not_found', 'That alarm is not active.');
    if (count) remember(data, m, {at: ctx.virtual_now, kind: 'dismissed', state: m.state, summary: count === 1 ? 'Alarm dismissed' : count + ' alarms dismissed', device_id: null, alert_id: null});
    return {outcome: 'applied', dismissed: count};
  },
  'members.invite'(ctx, data, args) {
    const email = account.fold(args.email);
    if (!account.validEmail(email)) fail('invalid_arguments', 'Enter a valid email address.');
    const name = clean(args.name || email.split('@')[0], 'name');
    if (data.members.some(m => m.email && account.fold(m.email) === email)) fail('already_exists', 'That person is already a member.');
    const invs = list(data, 'invitations');
    if (invs.some(i => i.status === 'pending' && i.email === email)) fail('already_exists', 'An invitation to that address is already pending.');
    const inv = {invitation_id: next(data, 'inv'), email, name, role: args.role || 'adult', status: 'pending', created_at: ctx.virtual_now, resolved_at: null};
    invs.push(inv);
    log(ctx, data, 'member_invited', 'Invited ' + name);
    return {outcome: 'applied', invitation_id: inv.invitation_id};
  },
  'invitations.cancel'(ctx, data, args) {
    const inv = (data.invitations || []).find(i => i.invitation_id === args.invitation_id);
    if (!inv || inv.status !== 'pending') fail('invitation_not_found', 'That invitation is no longer pending.');
    inv.status = 'cancelled'; inv.resolved_at = ctx.virtual_now;
    log(ctx, data, 'invitation_cancelled', 'Cancelled the invitation for ' + inv.name);
    return {outcome: 'applied', invitation_id: inv.invitation_id};
  },
  'invitations.resend'(ctx, data, args) {
    const inv = (data.invitations || []).find(i => i.invitation_id === args.invitation_id);
    if (!inv || inv.status !== 'pending') fail('invitation_not_found', 'That invitation is no longer pending.');
    inv.created_at = ctx.virtual_now;
    log(ctx, data, 'member_invited', 'Sent the invitation to ' + inv.name + ' again');
    return {outcome: 'applied', invitation_id: inv.invitation_id};
  },
  'members.update'(ctx, data, args) {
    const m = member(data, args.person_id);
    if (args.name != null) m.name = clean(args.name, 'name');
    if (args.role) { if (m.role === 'owner') fail('invalid_arguments', "The owner's role cannot be changed."); m.role = args.role; }
    log(ctx, data, 'member_updated', 'Updated member ' + m.name);
    return {outcome: 'applied', person_id: m.person_id};
  },
  'members.remove'(ctx, data, args) {
    const m = member(data, args.person_id);
    if (m.role === 'owner' || m.person_id === data.owner_person_id) fail('invalid_arguments', 'The owner cannot be removed.');
    data.members = data.members.filter(x => x !== m);
    if (data.approver_person_ids) data.approver_person_ids = data.approver_person_ids.filter(p => p !== m.person_id);
    for (const r of data.routines) {
      r.conditions = r.conditions.filter(c => c.person_id !== m.person_id);
      if (r.trigger.person_id === m.person_id) { r.trigger = {kind: 'manual'}; r.enabled = false; r.deleted = true; }
    }
    log(ctx, data, 'member_removed', 'Removed member ' + m.name);
    return {outcome: 'applied', person_id: m.person_id};
  },
  'locations.create'(ctx, data, args) {
    const name = clean(args.name, 'location name');
    const ids = account.locations(data);
    if (ids.length >= 10) fail('limit_reached', 'An account can have at most 10 locations.');
    if (ids.some(id => same(account.homeById(data, id).household_name, name))) fail('already_exists', 'A location with that name already exists.');
    const owner = data.members.find(m => m.person_id === data.owner_person_id);
    const id = account.serial(data, 'home');
    const home = {home_id: id, ...account.emptyHome(ctx, data, {name, ownerId: data.owner_person_id, ownerName: owner.name, scopes: data.scopes})};
    if (owner.email) home.members[0].email = owner.email;
    applyLocation(ctx, home, args);
    account.workspace(data).homes.push(home);
    account.attach(data, id);
    if (args.activate) account.activate(data, id);
    return {outcome: 'applied', location_id: id};
  },
  'locations.update'(ctx, data, args) {
    const id = target(data, args.location_id);
    applyLocation(ctx, account.homeById(data, id), args);
    return {outcome: 'applied', location_id: id};
  },
  'locations.delete'(ctx, data, args) {
    const id = target(data, args.location_id);
    const ids = account.locations(data);
    if (ids.length < 2) fail('invalid_arguments', 'Your only location cannot be deleted.');
    const w = data.workspace;
    if (w.active_home_id === id) account.activate(data, ids.find(x => x !== id));
    w.homes = w.homes.filter(h => h.home_id !== id);
    for (const u of w.users) u.home_ids = u.home_ids.filter(x => x !== id);
    if (w.links) w.links = w.links.filter(x => x !== id);
    if (w.primary_home_id === id) w.primary_home_id = w.active_home_id;
    return {outcome: 'applied', location_id: id};
  }
};

function locationView(data, id) {
  const h = account.homeById(data, id);
  const owner = h.members.find(m => m.person_id === h.owner_person_id);
  return {location_id: id, uuid: uuid('loc:' + data.account_id + id), name: h.household_name, active: id === account.activeId(data), timezone: h.timezone, utc_offset: h.utc_offset,
    owner: owner ? owner.name : '', home_mode: h.home_mode, device_count: h.devices.length, room_count: h.rooms.filter(r => !r.unassigned).length, ...location(h)};
}
function monitorView(data, nowMs) {
  const m = monitor(data);
  const ids = new Set(m.history.map(e => e.alert_id).filter(Boolean));
  const alarms = data.alerts.filter(a => ids.has(a.alert_id) && !a.acknowledged_at).map(a => ({...copy(a), status: H().alertStatus(a, nowMs)}));
  return {state: m.state, label: SECURITY[m.state], changed_at: m.changed_at, settings: {...copy(m.settings), away_sensors: watched(data, m, 'away'), stay_sensors: watched(data, m, 'stay')}, alarms, history: copy(m.history)};
}
function pictureOf(data, item) {
  const p = item.catalog_device_id ? catalog.get(item.catalog_device_id, data) : null;
  return p ? p.picture : '';
}
function hubView(data, h) {
  return {...copy(h), picture: pictureOf(data, h), uuid: uuid('hub:' + account.activeId(data) + h.hub_id), device_ids: data.devices.filter(d => d.hub_id === h.hub_id).map(d => d.device_id)};
}
function modeViews(data) {
  return modes(data).map(m => ({...m, uuid: uuid('mode:' + account.activeId(data) + m.mode_id), current: m.mode_id === data.home_mode}));
}

const present = (data, ids) => (ids || []).filter(id => data.devices.some(d => d.device_id === id));
const favorites = data => present(data, data.favorites);
const groups = data => (data.groups || []).map(g => ({...copy(g), device_ids: present(data, g.device_ids)}));

function read(ctx, data, name, args) {
  const nowMs = Date.parse(ctx.virtual_now);
  switch (name) {
    case 'catalog.search': return {...catalog.search(args, data), picture_source: catalog.pictureSource()};
    case 'catalog.get': {
      const p = catalog.get(args.product_id, data);
      if (!p) fail('product_not_found', 'That product is not in the catalog.');
      return {product: p, functions: p.capabilities.map(c => ({capability: c, label: (features.spec(c) || {label: 'Refresh'}).label}))};
    }
    case 'catalog.pictures': return catalog.pictures(args.product_ids, data);
    case 'favorites.list': return {favorites: favorites(data)};
    case 'groups.list': return {groups: groups(data)};
    case 'hubs.list': return {hubs: (data.hubs || []).map(h => hubView(data, h))};
    case 'modes.list': return {home_mode: data.home_mode, modes: modeViews(data)};
    case 'monitor.get': return monitorView(data, nowMs);
    case 'invitations.list': return {invitations: copy(data.invitations || [])};
    case 'locations.list': return {active_location_id: account.activeId(data), locations: account.locations(data).map(id => locationView(data, id))};
    case 'home.overview': {
      const r = (n, a = {}) => H().reads(ctx, data, n, a);
      const rooms = r('rooms.list');
      const last = {};
      for (const e of data.activity) if (e.device_id) last[e.device_id] = e.at;
      const prefix = data.account_id + account.activeId(data);
      const limit = args.activity_limit || 200;
      return {
        ...rooms,
        session: account.handle(ctx, data, 'account.session', {}),
        rooms: rooms.rooms.map(x => ({...x, uuid: uuid('room:' + prefix + x.room_id)})),
        devices: r('devices.list').devices.map(d => ({...d, uuid: uuid('dev:' + prefix + d.device_id), last_updated: last[d.device_id] || d.added_at || null, picture: pictureOf(data, d)})),
        removed_devices: copy(data.removed_devices || []),
        members: r('members.list').members,
        invitations: copy(data.invitations || []),
        home_mode: data.home_mode, modes: modeViews(data),
        scenes: r('scenes.list').scenes, routines: r('routines.list').routines,
        codes: r('access_codes.list').codes, alerts: r('alerts.list').alerts, confirmations: r('confirmations.list').confirmations,
        favorites: favorites(data), groups: groups(data), hubs: (data.hubs || []).map(h => hubView(data, h)),
        monitor: monitorView(data, nowMs),
        locations: account.locations(data).map(id => locationView(data, id)),
        permissions: r('permissions.get').effective,
        activity: copy(data.activity.slice(-limit)), activity_total: data.activity.length,
        picture_source: catalog.pictureSource(),
        max_code_window_hours: data.max_code_window_hours,
        code_uses: copy(data.code_uses.slice(-50)),
        firings: copy(data.firings.slice(-100))
      };
    }
    default: return null;
  }
}

function write(ctx, data, name, args) {
  if (name === 'locations.switch') {
    const id = target(data, args.location_id);
    account.activate(data, id);
    const user = account.currentUser(data);
    if (user) user.last_home_id = id;
    return {outcome: 'applied', location_id: id};
  }
  if (name === 'groups.command') {
    const g = group(data, args.group_id);
    const results = present(data, g.device_ids).map(id => {
      const d = data.devices.find(x => x.device_id === id);
      let command = args.command, a = args.args || {};
      if (command === 'set_brightness' && d && (d.type !== 'light' || features.missing(d, command, a))) { command = 'turn_on'; a = {}; }
      return H().runAction(ctx, data, {kind: 'device', device_id: id, command, args: a}, {at: ctx.virtual_now, actor_kind: 'assistant', actor_id: 'assistant', cause: 'direct_command', interactive: true, run_as: 'assistant', request_id: ctx.request_id});
    });
    return {outcome: results.every(x => x.outcome === 'applied') ? 'applied' : 'partial', group_id: g.group_id, results};
  }
  if (!OPS[name]) return null;
  if (name === 'favorites.set') return OPS[name](ctx, data, args);
  if (name === 'locations.update' && Object.keys(args).every(k => ['temperature_scale', 'location_id', 'request_id', 'expected_version'].includes(k))) return OPS[name](ctx, data, args);
  let cls = null, tgt = {kind: 'home', id: account.activeId(data)}, summary = 'Change home settings';
  if (name === 'devices.remove' || name === 'devices.update') {
    const d = H().requireDevice(data, args.device_id);
    tgt = {kind: 'device', id: d.device_id};
    summary = (name === 'devices.remove' ? 'Remove ' : 'Change settings of ') + d.name;
    if (name === 'devices.remove' || args.auto_relock_minutes !== undefined || args.owner_min != null || args.owner_max != null) cls = H().deviceClass(d);
    if (cls && data.scopes.manage && require('./house.cjs').effectiveScope(data, cls) === 'operate') cls = 'manage';
  } else if (name.startsWith('monitor.')) { cls = 'modes'; summary = name === 'monitor.set' ? 'Set Home Monitor to ' + (SECURITY[args.state] || args.state) : 'Change Home Monitor'; }
  else if (name.startsWith('modes.')) { cls = 'modes'; summary = 'Change the list of modes'; }
  else summary = {'devices.add': 'Add a device', 'rooms.create': 'Add a room', 'rooms.update': 'Rename a room', 'rooms.delete': 'Remove a room', 'members.invite': 'Invite a member', 'members.remove': 'Remove a member', 'locations.create': 'Add a location', 'locations.delete': 'Delete a location'}[name] || summary;
  return guarded(ctx, data, name, args, cls, tgt, summary);
}

function apply(ctx, data, op, args) {
  if (!OPS[op]) fail('unknown_tool', 'Unknown change.');
  return OPS[op](ctx, data, args);
}

module.exports = {read, write, apply, setSecurity, watch, acceptInvitation, newDevice, newHub, describeProduct, blankDevice, viewFor, hubBound, VIEWS, uuid};
