export const state = {devices: [], rooms: [], members: [], scenes: [], routines: [], confirmations: [], favorites: [], modes: [], locations: [], groups: [], hubs: [], alerts: [], codes: [], activity: [], invitations: [], removed_devices: []};

export const cap = v => String(v ?? '').replace(/^./, c => c.toUpperCase());
export const words = v => cap(String(v ?? '').replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/ ([A-Z])(?=[a-z])/g, (m, c) => ' ' + c.toLowerCase()));
export const device = id => state.devices.find(d => d.device_id === id);
export const room = id => state.rooms.find(r => r.room_id === id);
export const member = id => state.members.find(m => m.person_id === id);
export const people = () => state.members.filter(m => m.role !== 'assistant');
export const owner = () => state.members.find(m => m.role === 'owner');
export const here = () => state.locations.find(l => l.active) || {};
export const realRooms = () => state.rooms.filter(r => !r.unassigned);
export const roomName = id => room(id)?.name || 'No room assigned';
export const roomDevices = id => state.devices.filter(d => d.room_id === id);
export const isFav = id => state.favorites.includes(id);
export const scenes = () => state.scenes.filter(s => !s.deleted);
export const routines = () => state.routines.filter(r => !r.deleted);
export const modeLabel = id => state.modes.find(m => m.mode_id === id)?.label || cap(String(id || '').replaceAll('-', ' '));
export const SECURITY = {away: 'Armed (away)', stay: 'Armed (stay)', disarmed: 'Disarmed'};
export const byName = (a, b) => a.name.localeCompare(b.name, 'en', {sensitivity: 'base'});
export const deviceUrl = d => '/devices/' + encodeURIComponent(d.device_id);
export const nameOf = id => device(id)?.name || state.removed_devices.find(d => d.device_id === id)?.name || 'Removed device';
export const roomOptions = (none = 'No room assigned') => [['', none], ...realRooms().slice().sort(byName).map(r => [r.room_id, r.name])];
export const roomValue = id => (room(id) && !room(id).unassigned ? id : '');

// ---------- temperature
export const scale = () => here().temperature_scale || 'F';
export const fromF = f => (scale() === 'C' ? Math.round(((f - 32) * 5) / 9 * 2) / 2 : Math.round(f));
export const temp = f => (f == null ? '' : fromF(f) + ' °' + scale());
export const sensorF = c => (c == null ? null : (c * 9) / 5 + 32);

// ---------- time
const offsetMin = () => { const o = state.utc_offset || '+00:00'; return (Number(o.slice(1, 3)) * 60 + Number(o.slice(4, 6))) * (o[0] === '-' ? -1 : 1); };
export const localStamp = ms => new Date(ms + offsetMin() * 60000).toISOString().slice(0, 19) + state.utc_offset;
export const nowMs = () => Date.parse(state.local_now);
const fmt = {};
const FORMATS = {
  time: {hour: 'numeric', minute: '2-digit'},
  day: {month: 'short', day: 'numeric', year: 'numeric'},
  weekday: {weekday: 'short', month: 'short', day: 'numeric'},
  full: {month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}
};
export function dateText(at, kind = 'full') {
  if (!at) return '';
  fmt[kind] = fmt[kind] || new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...FORMATS[kind]});
  return fmt[kind].format(new Date(Date.parse(at) + offsetMin() * 60000)).replace(/\u202f/g, ' ');
}
export const dayKey = at => localStamp(Date.parse(at)).slice(0, 10);
export function dayLabel(at) {
  const k = dayKey(at);
  if (k === dayKey(state.local_now)) return 'Today';
  if (k === dayKey(localStamp(nowMs() - 86400000))) return 'Yesterday';
  return dateText(at, k.slice(0, 4) === state.local_now.slice(0, 4) ? 'weekday' : 'day');
}
export const clockText = t => dateText('2000-01-01T' + t + ':00' + (state.utc_offset || '+00:00'), 'time');
const DAYN = {SU: 'Sun', MO: 'Mon', TU: 'Tue', WE: 'Wed', TH: 'Thu', FR: 'Fri', SA: 'Sat'};
export function daysText(days = []) {
  const k = days.join();
  if (!days.length || days.length === 7) return 'Every day';
  if (k === 'MO,TU,WE,TH,FR') return 'Weekdays';
  if (k === 'SU,SA') return 'Weekends';
  return days.map(d => DAYN[d]).join(', ');
}

// ---------- devices
export const SENSORS = ['contact', 'motion', 'temperature', 'leak', 'smoke'];
export const controllable = d => !SENSORS.includes(d.type) && d.type !== 'monitor';
export const has = (d, ...caps) => !d.capabilities || !d.capabilities.length || caps.some(c => d.capabilities.includes(c));
export const feature = (d, name) => (d.features || []).find(f => f.feature === name);
export const TYPE_NAMES = {light: 'Light', switch: 'Switch', blind: 'Window shade', lock: 'Lock', camera: 'Camera', speaker: 'Speaker', thermostat: 'Thermostat', garage: 'Garage door', contact: 'Contact sensor', temperature: 'Temperature sensor', motion: 'Motion sensor', leak: 'Water leak sensor', smoke: 'Smoke detector', appliance: 'Appliance', monitor: 'Sensor'};
export const SENSOR_STATES = {
  contact: {open: 'Open', closed: 'Closed'},
  motion: {detected: 'Motion detected', clear: 'No motion'},
  leak: {wet: 'Wet', dry: 'Dry'},
  smoke: {alarm: 'Smoke detected', clear: 'Clear'}
};
export const THERMO = {heat: 'Heat', cool: 'Cool', off: 'Off'};
export const thermoModes = d => ['heat', 'cool', 'off'].filter(m => m === 'off' || (m === 'heat' ? has(d, 'thermostatHeatingSetpoint', 'temperatureSetpoint') : has(d, 'thermostatCoolingSetpoint')));
const VALUE_NAMES = {digitalTv: 'TV', sleepWind: 'Sleep wind', naturalWind: 'Natural wind', notPluggedIn: 'Not plugged in', pluggedInNoDemand: 'Plugged in', pluggedInCharging: 'Charging', homing: 'Return to dock', preset: 'Go to preset', ok: 'OK', run: 'Run', stop: 'Stop'};
export function valueText(f, v = f.value) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') return f.unit === '°F' ? temp(v) : v.toLocaleString('en-US') + (f.unit ? (f.unit === '%' ? '%' : ' ' + f.unit) : '');
  if (f.kind === 'color' || f.kind === 'text' || /^[A-Z]|^#|^(HDMI|Wi-Fi)/.test(v)) return v;
  return VALUE_NAMES[v] || words(v);
}
function lead(d) {
  const fs = d.features || [];
  return fs.find(f => /OperatingState|Movement|operationalState|evseState|^valve$|^alarm$|^switch$/.test(f.feature)) || fs.find(f => f.value !== null && f.value !== '' && f.feature !== 'battery') || fs[0];
}
export function stateText(d) {
  const s = d.observed;
  if (!d.online) return 'Offline';
  if (d.fault === 'jammed') return 'Jammed';
  if (d.fault === 'obstructed') return 'Obstructed';
  switch (d.type) {
    case 'light': case 'switch': return cap(s.power);
    case 'blind': return s.position + ' %';
    case 'thermostat': return temp(d.current_temperature);
    case 'lock': return cap(s.lock);
    case 'garage': return cap(s.garage);
    case 'camera': return s.privacy === 'privacy_on' ? 'Privacy on' : 'No motion';
    case 'speaker': { const m = feature(d, 'mediaPlayback'); return m ? cap(m.value) : 'Connected'; }
    case 'temperature': return temp(sensorF(s.sensor_value));
    case 'contact': case 'motion': case 'leak': case 'smoke': return SENSOR_STATES[d.type][s.sensor] || cap(s.sensor);
    default: {
      const f = lead(d);
      if (!f) return 'Connected';
      if (f.feature === 'alarm') return f.value === 'off' ? 'Off' : 'Alarm on';
      if (/OperatingState/.test(f.feature)) return {stop: 'Ready', run: 'Running', pause: 'Paused'}[f.value] || valueText(f);
      if (f.feature === 'robotCleanerMovement' && f.value === 'homing') return 'Docked';
      return valueText(f) || 'Connected';
    }
  }
}
export function isActive(d) {
  const s = d.observed;
  if (!d.online) return false;
  switch (d.type) {
    case 'light': case 'switch': return s.power === 'on';
    case 'lock': return s.lock !== 'locked';
    case 'garage': return s.garage === 'open';
    case 'blind': return s.position > 0;
    case 'camera': return s.privacy === 'privacy_off';
    case 'contact': return s.sensor === 'open';
    case 'motion': return s.sensor === 'detected';
    case 'leak': return s.sensor === 'wet';
    case 'smoke': return s.sensor === 'alarm';
    case 'appliance': { const f = feature(d, 'switch'); return f ? f.value === 'on' : true; }
    default: return true;
  }
}
// The one-tap control on a tile.
export function quick(d) {
  const s = d.observed;
  if (!d.online) return null;
  if (d.type === 'light' || d.type === 'switch') return {icon: 'power', label: (s.power === 'on' ? 'Turn off ' : 'Turn on ') + d.name, command: s.power === 'on' ? 'turn_off' : 'turn_on'};
  if (d.type === 'lock' && !d.fault) return {icon: 'circle', label: (s.lock === 'locked' ? 'Unlock ' : 'Lock ') + d.name, command: s.lock === 'locked' ? 'unlock' : 'lock'};
  if ((d.type === 'appliance' || d.type === 'speaker') && feature(d, 'switch')?.kind === 'toggle') {
    const on = feature(d, 'switch').value === 'on';
    return {icon: 'power', label: (on ? 'Turn off ' : 'Turn on ') + d.name, command: 'set_feature', args: {feature: 'switch', value: on ? 'off' : 'on'}};
  }
  return null;
}
export const command = (d, name, args = {}, opts) => state.write('devices.command', {device_id: d.device_id, command: name, args}, opts);

// Every command a device accepts, described once for the editors and the advanced page.
export function controls(d) {
  const s = d.observed, out = [];
  const pick = (key, label, capability, options, current) => out.push({key, label, capability, kind: 'choice', options: options.map(([value, text, cmd, args, api]) => ({value, text, cmd, args: args || {}, api})), current});
  const range = (key, label, capability, api, min, max, step, unit, current, make) => out.push({key, label, capability, api, kind: 'range', min, max, step, unit, current, make});
  const text = (key, label, capability, api, make) => out.push({key, label, capability, api, kind: 'text', current: '', make});
  if (!controllable(d)) return out;
  if (d.type === 'light' || d.type === 'switch') pick('power', 'Turn on or turn off', 'switch', [['on', 'Turn on', 'turn_on', {}, 'on'], ['off', 'Turn off', 'turn_off', {}, 'off']], s.power);
  if (d.type === 'light' && has(d, 'switchLevel')) range('brightness', 'Dimmer', 'switchLevel', 'setLevel', 1, 100, 1, '%', s.brightness, v => ['set_brightness', {brightness: v}]);
  if (d.type === 'light' && has(d, 'colorTemperature')) range('color_temperature', 'Color temperature', 'colorTemperature', 'setColorTemperature', 2200, 6500, 100, 'K', s.color_temperature || 2700, v => ['set_color_temperature', {color_temperature: v}]);
  if (d.type === 'blind') {
    pick('shade', 'Open or close', 'windowShade', [['open', 'Open', 'open'], ['close', 'Close', 'close']], s.position > 0 ? 'open' : 'close');
    if (has(d, 'windowShadeLevel', 'switchLevel')) range('position', 'Shade level', 'windowShadeLevel', 'setShadeLevel', 0, 100, 1, '%', s.position, v => ['set_position', {position: v}]);
  }
  if (d.type === 'lock') pick('lock', 'Lock or unlock', 'lock', [['lock', 'Lock', 'lock'], ['unlock', 'Unlock', 'unlock']], 'lock');
  if (d.type === 'garage') pick('garage', 'Open or close', 'doorControl', [['open', 'Open', 'open'], ['close', 'Close', 'close']], 'close');
  if (d.type === 'thermostat') {
    pick('mode', 'Thermostat mode', 'thermostatMode', thermoModes(d).map(m => [m, THERMO[m], 'set_mode', {mode: m}, m]), s.thermo_mode);
    range('setpoint', 'Set temperature', 'thermostatHeatingSetpoint', 'setHeatingSetpoint', Math.max(40, d.owner_min ?? 40), Math.min(95, d.owner_max ?? 95), 1, '°F', s.setpoint, v => ['set_setpoint', {setpoint: v}]);
  }
  if (d.type === 'camera') pick('privacy', 'Privacy mode', 'switch', [['privacy_on', 'Privacy on', 'set_privacy', {privacy: 'privacy_on'}, 'off'], ['privacy_off', 'Privacy off', 'set_privacy', {privacy: 'privacy_off'}, 'on']], s.privacy);
  if (d.type === 'speaker') {
    if (has(d, 'audioVolume')) range('volume', 'Volume', 'audioVolume', 'setVolume', 0, 100, 1, '%', s.volume, v => ['set_volume', {volume: v}]);
    if (has(d, 'audioNotification', 'speechSynthesis')) text('announce', 'Play message', 'audioNotification', 'playText', v => ['announce', {text: v}]);
  }
  for (const f of d.features || []) {
    const make = v => ['set_feature', {feature: f.feature, value: v}];
    const api = 'set' + cap(f.feature);
    if (f.kind === 'toggle' || f.kind === 'choice' || f.kind === 'action') pick(f.feature, f.label, f.feature, f.values.map(v => { const [c, a] = make(v); return [v, valueText(f, v), c, a, f.kind === 'choice' ? api : v]; }), f.value ?? f.values[0]);
    else if (f.kind === 'range') range(f.feature, f.label, f.feature, api, f.min, f.max, f.step || 1, f.unit || '', f.value ?? f.min, make);
    else if (f.kind === 'color') out.push({key: f.feature, label: f.label, capability: f.feature, api: 'setColor', kind: 'color', current: f.value, make});
    else if (f.kind === 'text') text(f.feature, f.label, f.feature, api, make);
  }
  return out;
}
export const unitText = (v, unit) => valueText({unit}, v);
// Finds the control and value an existing action stands for.
export function readAction(d, a) {
  const args = a.args || {};
  for (const c of controls(d)) {
    if (c.kind === 'choice') {
      const o = c.options.find(o => o.cmd === a.command && Object.entries(o.args).every(([k, v]) => args[k] === v));
      if (o) return {control: c, value: o.value};
    } else {
      const [cmd, sample] = c.make(0);
      if (cmd !== a.command || (cmd === 'set_feature' && sample.feature !== args.feature)) continue;
      return {control: c, value: args[cmd === 'set_feature' ? 'value' : Object.keys(sample)[0]]};
    }
  }
  return null;
}
export function buildAction(d, c, value) {
  if (c.kind === 'choice') { const o = c.options.find(o => o.value === value); return {kind: 'device', device_id: d.device_id, command: o.cmd, args: {...o.args}}; }
  const [cmd, args] = c.make(value);
  return {kind: 'device', device_id: d.device_id, command: cmd, args};
}
export function actionText(a) {
  if (a.kind === 'set_mode') return 'Change to ' + modeLabel(a.mode);
  if (a.kind === 'set_security') return 'Change to ' + SECURITY[a.security];
  if (a.kind === 'notify') return a.text;
  if (a.kind === 'run_scene') return 'Run ' + (state.scenes.find(s => s.scene_id === a.scene_id)?.name || 'scene');
  const d = device(a.device_id);
  const r = d && readAction(d, a);
  if (!r) return words(a.command);
  const c = r.control;
  if (c.kind === 'choice') { const t = c.options.find(o => o.value === r.value).text; return a.command === 'set_feature' || a.command === 'set_mode' ? c.label + ': ' + t : t; }
  if (c.kind === 'range') return c.label + ': ' + unitText(r.value, c.unit);
  return c.label + ': ' + r.value;
}
export function actionTitle(a) {
  return {set_mode: 'Location mode', set_security: 'Security mode', notify: 'Send notification to members', run_scene: 'Run routines'}[a.kind] || nameOf(a.device_id);
}

// States a device can be checked for.
export function states(d) {
  switch (d.type) {
    case 'light': case 'switch': return [['power', 'on', 'On'], ['power', 'off', 'Off']];
    case 'lock': return [['lock', 'locked', 'Locked'], ['lock', 'unlocked', 'Unlocked']];
    case 'garage': return [['garage', 'open', 'Open'], ['garage', 'closed', 'Closed']];
    case 'blind': return [['position', 100, 'Fully open'], ['position', 0, 'Closed']];
    case 'thermostat': return thermoModes(d).map(m => ['thermo_mode', m, THERMO[m]]);
    case 'camera': return [['privacy', 'privacy_on', 'Privacy on'], ['privacy', 'privacy_off', 'Privacy off']];
    case 'contact': case 'motion': case 'leak': case 'smoke': return Object.entries(SENSOR_STATES[d.type]).map(([v, t]) => ['sensor', v, t]);
    default: return [];
  }
}
export function equalsText(d, equals = {}) {
  const [k, v] = Object.entries(equals)[0] || [];
  if (!k) return 'Any change';
  return (d && states(d).find(s => s[0] === k && s[1] === v)?.[2]) || words(k) + ': ' + v;
}
const offsetText = (m, what) => (!m ? cap(what) : Math.abs(m) + ' minutes ' + (m < 0 ? 'before ' : 'after ') + what);
export function triggerText(t) {
  const d = device(t.device_id);
  switch (t.kind) {
    case 'clock': return [clockText(t.time), ''];
    case 'sunrise': case 'sunset': return [offsetText(t.offset_minutes, t.kind), ''];
    case 'sensor': return [nameOf(t.device_id), t.state ? (SENSOR_STATES[d?.type]?.[t.state] || cap(t.state)) : 'Any change'];
    case 'device_state': return [nameOf(t.device_id), equalsText(d, t.equals)];
    case 'member_arrives': return ['Member location', (t.person_id ? member(t.person_id)?.name || 'A member' : 'Anyone') + ' arrives'];
    case 'member_leaves': return ['Member location', (t.person_id ? member(t.person_id)?.name || 'A member' : 'Anyone') + ' leaves'];
    case 'mode_changed': return ['Location mode', modeLabel(t.mode)];
    case 'security_changed': return ['Security mode', SECURITY[t.security]];
    default: return ['Manually run', 'Tap the button to run the routine.'];
  }
}
export function conditionText(c) {
  switch (c.kind) {
    case 'time_window': return [clockText(c.start) + ' – ' + clockText(c.end), 'Time period'];
    case 'days': return [daysText(c.days), 'Repeat'];
    case 'home_mode': return ['Location mode', modeLabel(c.mode)];
    case 'security_mode': return ['Security mode', SECURITY[c.security]];
    case 'member_presence': return ['Member location', (member(c.person_id)?.name || 'A member') + (c.presence === 'home' ? ' is at home' : ' is away')];
    default: return [nameOf(c.device_id), equalsText(device(c.device_id), c.equals)];
  }
}
export const TRIGGER_ICONS = {clock: 'clock', sunrise: 'sunrise', sunset: 'sunset', time_window: 'clock', days: 'calendar', sensor: 'device', device_state: 'device', member_arrives: 'users', member_leaves: 'users', member_presence: 'users', mode_changed: 'pin', home_mode: 'pin', set_mode: 'pin', security_changed: 'shield', security_mode: 'shield', set_security: 'shield', manual: 'play', notify: 'bell', run_scene: 'playc', device: 'sliders'};
export const summaryLine = ([a, b]) => (b ? a + ': ' + b : a);

// ---------- events
const ATTR = {
  power: ['switch', 'switch', 'Switch'],
  brightness: ['switchLevel', 'level', 'Dimmer', '%'],
  color_temperature: ['colorTemperature', 'colorTemperature', 'Color temperature', 'K'],
  position: ['windowShadeLevel', 'shadeLevel', 'Shade level', '%'],
  thermo_mode: ['thermostatMode', 'thermostatMode', 'Thermostat mode'],
  lock: ['lock', 'lock', 'Lock'],
  garage: ['doorControl', 'door', 'Door'],
  privacy: ['switch', 'switch', 'Privacy mode'],
  volume: ['audioVolume', 'volume', 'Volume', '%'],
  online: ['healthCheck', 'DeviceWatch-DeviceStatus', 'Status']
};
const SENSOR_ATTR = {
  contact: ['contactSensor', 'contact', 'Contact sensor', {}],
  motion: ['motionSensor', 'motion', 'Motion sensor', {detected: 'active', clear: 'inactive'}],
  leak: ['waterSensor', 'water', 'Water sensor', {}],
  smoke: ['smokeDetector', 'smoke', 'Smoke detector', {alarm: 'detected'}]
};
const IMPLIED = {turn_on: 'power', turn_off: 'power', set_brightness: 'brightness', set_color_temperature: 'color_temperature', set_position: 'position', set_mode: 'thermo_mode', set_setpoint: 'setpoint', lock: 'lock', unlock: 'lock', set_privacy: 'privacy', set_volume: 'volume', sensor_change: 'sensor'};
const FEATURE_ATTR = {switch: 'switch', switchLevel: 'level', audioVolume: 'volume', audioMute: 'mute', mediaPlayback: 'playbackStatus', mediaInputSource: 'inputSource', colorControl: 'color', valve: 'valve', alarm: 'alarm', thermostatFanMode: 'thermostatFanMode', robotCleanerMovement: 'robotCleanerMovement', fanSpeed: 'fanSpeed'};
const attrName = c => FEATURE_ATTR[c] || (/OperatingState$/.test(c) ? 'machineState' : c);

function fieldEvent(key, after, d) {
  const v = after[key];
  const type = after.type || d?.type;
  if (key === 'setpoint') { const cool = after.thermo_mode === 'cool'; return {capability: cool ? 'thermostatCoolingSetpoint' : 'thermostatHeatingSetpoint', attribute: cool ? 'coolingSetpoint' : 'heatingSetpoint', value: fromF(v), text: (cool ? 'Cooling' : 'Heating') + ' setpoint: ' + temp(v)}; }
  if (key === 'sensor_value') { const f = fromF(sensorF(v)); return {capability: 'temperatureMeasurement', attribute: 'temperature', value: f, text: 'Temperature: ' + f + ' °' + scale()}; }
  if (key === 'sensor') {
    const m = SENSOR_ATTR[type];
    if (!m) return null;
    return {capability: m[0], attribute: m[1], value: m[3][v] || v, text: m[2] + ': ' + (SENSOR_STATES[type][v] || v).toLowerCase()};
  }
  if (key === 'privacy') return {capability: 'switch', attribute: 'switch', value: v === 'privacy_on' ? 'off' : 'on', text: 'Privacy mode: ' + (v === 'privacy_on' ? 'on' : 'off')};
  if (key === 'online') return {capability: ATTR.online[0], attribute: ATTR.online[1], value: v ? 'online' : 'offline', text: v ? 'Back online' : 'Offline'};
  if (key === 'fault') return v === 'obstructed' ? {capability: 'doorControl', attribute: 'door', value: 'unknown', text: 'Door obstructed'} : null;
  const m = ATTR[key];
  if (!m) return null;
  return {capability: m[0], attribute: m[1], value: v, text: m[2] + ': ' + v + (m[3] ? (m[3] === '%' ? '%' : ' ' + m[3]) : '')};
}
function featureEvent(e, d) {
  const i = e.summary.indexOf(': ');
  const rest = i < 0 ? e.summary : e.summary.slice(i + 2);
  const f = (d?.features || []).filter(f => rest.startsWith(f.label + ' ')).sort((a, b) => b.label.length - a.label.length)[0];
  if (!f) return {capability: 'refresh', attribute: 'status', value: rest, text: rest};
  let v = rest.slice(f.label.length + 1);
  if (f.kind === 'range' || (f.kind === 'reading' && /^-?\d+(\.\d+)?$/.test(v))) v = Number(v);
  const shown = valueText(f, v);
  return {capability: f.feature, attribute: attrName(f.feature), value: f.unit === '°F' ? fromF(v) : v, text: f.label + ': ' + (typeof v === 'number' || f.kind === 'text' || f.kind === 'color' ? shown : shown.toLowerCase())};
}
const DENIED = {outside_window: 'outside its schedule', revoked: 'code was deleted', no_matching_code: 'unknown code'};

// One row per value that changed.
export function deviceEvents(e) {
  if (!e.device_id) return [];
  const d = device(e.device_id) || state.removed_devices.find(x => x.device_id === e.device_id);
  const before = e.before || {}, after = e.after || {};
  const rows = [];
  const cmd = e.command || '';
  if (cmd === 'set_feature') rows.push(featureEvent(e, d));
  else if (cmd === 'motion_detected') rows.push({capability: 'motionSensor', attribute: 'motion', value: 'active', text: 'Motion sensor: motion detected'});
  else if (cmd === 'status_check') rows.push({capability: 'healthCheck', attribute: 'checkInterval', value: 7200, text: 'Checked in'});
  else if (cmd === 'code_denied') { const why = /\((.+)\)/.exec(e.summary)?.[1]; rows.push({capability: 'lockCodes', attribute: 'codeReport', value: 'denied', text: 'Code denied' + (DENIED[why] ? ' (' + DENIED[why] + ')' : '')}); }
  else if (cmd === 'announce') rows.push({capability: 'audioNotification', attribute: 'announcementState', value: 'speaking', text: 'Message played'});
  else if (cmd === 'camera_share_start' || cmd === 'camera_share_stop') { const on = cmd.endsWith('start'); rows.push({capability: 'videoStream', attribute: 'stream', value: on ? 'shared' : 'stopped', text: on ? 'Sharing started' : 'Sharing stopped'}); }
  else if (cmd.startsWith('device_')) return [];
  else {
    let keys = Object.keys(after).filter(k => k !== 'type' && after[k] !== null && after[k] !== undefined && after[k] !== before[k]);
    if (cmd === 'fault_clear' || cmd === 'fault_inject') keys = keys.filter(k => k !== 'fault' || after.fault === 'obstructed');
    if (cmd === 'fault_clear' && before.fault === 'obstructed') keys = ['garage'];
    if (!keys.length) {
      let k = IMPLIED[cmd] || ((cmd === 'open' || cmd === 'close') ? (after.type === 'blind' ? 'position' : 'garage') : null);
      if (k === 'sensor' && after.type === 'temperature') k = 'sensor_value';
      if (k && after[k] != null) keys = [k];
    }
    for (const k of keys) {
      const row = fieldEvent(k, after, d);
      if (!row) continue;
      if (e.actor_kind === 'guest_code') { const who = /^Code for (.+) unlocked/.exec(e.summary)?.[1]; if (who) row.text += ' by ' + who; }
      if (/auto-relock/.test(e.summary)) row.text += ' automatically';
      rows.push(row);
    }
  }
  return rows.map(r => ({...r, at: e.at, device_id: e.device_id, label: d?.name || 'Removed device', name: d ? d.product_title || TYPE_NAMES[d.type] || 'Device' : 'Device', gone: !device(e.device_id)}));
}

const VERBS = {turn_on: 'Turn on', turn_off: 'Turn off', lock: 'Lock', unlock: 'Unlock', open: 'Open', close: 'Close', set_brightness: 'Change the brightness of', set_color_temperature: 'Change the color temperature of', set_position: 'Move', set_mode: 'Change the mode of', set_setpoint: 'Change the temperature of', set_privacy: 'Change privacy mode on', set_volume: 'Change the volume of', announce: 'Play a message on', set_feature: 'Change', enable: 'Turn on', disable: 'Turn off', delete: 'Delete'};
export function requestText(summary = '') {
  const [first, ...rest] = summary.split(' ');
  if (VERBS[first]) return VERBS[first] + ' ' + rest.join(' ');
  return cap(summary.replace(/^Set mode to (.+)$/, (m, id) => 'Change location mode to ' + modeLabel(id)).replace(/^Revoke code/, 'Delete code').replace(/^Stop camera share/, 'Stop sharing the camera').replaceAll('_', ' '));
}
// A sentence for the history list.
export function eventText(e) {
  const cmd = e.command || '', s = e.summary || '';
  const rows = deviceEvents(e);
  if (rows.length) return rows.map(r => r.text).join(', ');
  if (cmd === 'set_mode' && e.after?.home_mode) return 'Location mode changed to ' + modeLabel(e.after.home_mode);
  if (cmd === 'routine_fire') return s.replace(/ fired$/, '') + ' ran';
  if (cmd === 'access_code_create') return s.replace(/^Code for/, 'Lock code added for');
  if (cmd === 'presence') return s.replace(/ arrived$/, ' arrived home').replace(/ left$/, ' left home');
  if (cmd === 'confirmation_required') return 'Approval requested: ' + requestText(s);
  if (cmd === 'confirmation_approved') return 'Approved: ' + requestText(s);
  if (cmd === 'confirmation_denied') return 'Declined: ' + requestText(s);
  if (cmd === 'confirmation_failed') return 'An approved request could not be completed';
  const m = /^(scene|routine)_(create|update|enable|disable|delete)$/.exec(cmd);
  if (m) return (e.after?.name || e.before?.name || cap(m[1])) + ' was ' + {create: 'created', update: 'edited', enable: 'turned on', disable: 'turned off', delete: 'deleted'}[m[2]];
  return cap(s.replaceAll('_', ' '));
}
export function actorText(e) {
  if (e.actor_kind === 'routine') return state.routines.find(r => r.routine_id === e.actor_id)?.name || 'Routine';
  if (e.actor_kind === 'member' || e.actor_kind === 'manual') return member(e.actor_id)?.name || '';
  return '';
}

const ERRORS = {
  scope_insufficient: "You don't have permission to do that in this location.",
  stale_version: 'Something changed in another window. The page is up to date now, so try again.',
  setpoint_outside_owner_range: 'That temperature is outside the limits set for this thermostat.',
  window_too_long: 'That schedule is longer than this location allows.',
  window_in_past: 'The start time has already passed.',
  code_limit_reached: 'You have reached the limit for lock codes.',
  device_offline: 'This device is offline.',
  jammed: 'The lock is jammed.',
  obstructed: 'Something is blocking the garage door.',
  device_not_found: 'That device is no longer in this location.',
  scene_not_found: 'That scene no longer exists.',
  routine_not_found: 'That routine no longer exists.',
  confirmation_expired: 'That request has expired.',
  permission_denied: "You don't have permission to do that.",
  partial: 'Some actions could not be completed.'
};
export function errorText(err) {
  const code = err.code || err;
  if (err.message === 'Failed to fetch') return 'The connection was interrupted. Try again.';
  if (err.message === 'Business operation not permitted') return ERRORS.permission_denied;
  if (code === 'scope_insufficient' && /^Only the owner/.test(err.message || '')) return err.message;
  if (code === 'window_too_long' && state.max_code_window_hours) return 'A schedule can last at most ' + state.max_code_window_hours + ' hours.';
  if (ERRORS[code]) return ERRORS[code];
  const msg = err.message || '';
  if (/inputSchema/.test(msg)) return 'Check what you entered and try again.';
  if (!msg || /^[a-z_]+$/.test(msg)) return 'Something went wrong. Try again.';
  return msg.replace(/assistant/g, 'account').replaceAll('_', ' ');
}
