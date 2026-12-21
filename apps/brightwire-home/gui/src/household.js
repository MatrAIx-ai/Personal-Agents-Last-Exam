export const state = {devices: [], rooms: [], members: [], scenes: [], routines: [], confirmations: []};
export const cap = (value) => String(value ?? '').replace(/^./, (c) => c.toUpperCase());
export const words = (value) => cap(String(value ?? '').replaceAll('_', ' '));
export const types = {
  light: 'Lights',
  switch: 'Switches',
  blind: 'Blinds',
  lock: 'Locks',
  camera: 'Cameras',
  speaker: 'Speakers',
  thermostat: 'Thermostats',
  garage: 'Garage doors',
  contact: 'Contact sensors',
  temperature: 'Temperature sensors',
  motion: 'Motion sensors',
  leak: 'Leak sensors',
  smoke: 'Smoke sensors'
};
export const commands = {
  light: ['turn_on', 'turn_off', 'set_brightness', 'set_color_temperature'],
  switch: ['turn_on', 'turn_off'],
  blind: ['open', 'close', 'set_position'],
  lock: ['lock', 'unlock'],
  garage: ['open', 'close'],
  thermostat: ['set_mode', 'set_setpoint'],
  camera: ['set_privacy'],
  speaker: ['set_volume', 'announce']
};
export const parameters = {
  set_brightness: {key: 'brightness', label: 'Brightness', min: 1, max: 100, unit: '%'},
  set_color_temperature: {
    key: 'color_temperature',
    label: 'Colour temperature',
    min: 2200,
    max: 6500,
    unit: ' K'
  },
  set_position: {key: 'position', label: 'Position', min: 0, max: 100, unit: '%'},
  set_setpoint: {key: 'setpoint', label: 'Target temperature', min: 40, max: 95, unit: ' °F'},
  set_volume: {key: 'volume', label: 'Volume', min: 0, max: 100, unit: '%'},
  set_mode: {key: 'mode', label: 'Thermostat mode', values: {heat: 'Heating', cool: 'Cooling', off: 'Off'}},
  set_privacy: {key: 'privacy', label: 'Privacy mode', values: {privacy_on: 'On', privacy_off: 'Off'}},
  announce: {key: 'text', label: 'Announcement'}
};
export const commandName = (cmd) =>
  ({
    set_setpoint: 'Set temperature',
    set_mode: 'Set mode',
    set_color_temperature: 'Set colour temperature',
    set_privacy: 'Set privacy mode'
  })[cmd] || words(cmd);
export const device = (id) => state.devices.find((d) => d.device_id === id);
export const room = (id) => state.rooms.find((r) => r.room_id === id);
export const member = (id) => state.members.find((m) => m.person_id === id);
export const owner = () => state.members.find((m) => m.role === 'owner');
export function roomName(r) {
  if (!r) return 'Unassigned room';
  if (/^bed-\d+$/.test(r.name)) return 'Bedroom ' + r.name.slice(4);
  return (
    {hall: 'Hallway', living: 'Living room', primary: 'Primary bedroom'}[r.name] ||
    cap(r.name.replaceAll('-', ' '))
  );
}
export function deviceName(d) {
  if (!d) return 'Household device';
  if (d.name !== d.device_id) return cap(d.name);
  const parts = d.name.replace(/^[a-z]-/, '').split('-');
  const kind = parts.shift();
  const area = parts.join(' ').replace(/^bed\b/, 'bedroom');
  return cap(
    [
      area,
      {
        thermo: 'thermostat',
        contact: 'contact sensor',
        motion: 'motion sensor',
        leak: 'leak sensor',
        smoke: 'smoke sensor'
      }[kind] || kind
    ]
      .filter(Boolean)
      .join(' ')
  );
}
export function stateText(d) {
  const s = d.observed;
  switch (d.type) {
    case 'light':
      return s.power === 'on' ? 'On · ' + s.brightness + '% brightness' : 'Off';
    case 'switch':
      return cap(s.power);
    case 'blind':
      return s.position + '% open';
    case 'thermostat':
      return s.thermo_mode === 'off'
        ? 'Climate control off'
        : (s.thermo_mode === 'cool' ? 'Cooling' : 'Heating') + ' to ' + s.setpoint + ' °F';
    case 'lock':
      return words(s.lock);
    case 'garage':
      return words(s.garage);
    case 'camera':
      return 'Privacy mode ' + (s.privacy === 'privacy_on' ? 'on' : 'off');
    case 'speaker':
      return 'Volume ' + s.volume + '%';
    case 'temperature':
      return (s.sensor_value ?? d.sensor_value ?? 'Unknown') + '°';
    default:
      return (
        {wet: 'Water detected', motion: 'Motion detected', alarm: 'Alarm active', clear: 'Clear'}[s.sensor] ||
        words(s.sensor) ||
        'No reading'
      );
  }
}
export const roomDevices = (r) => state.devices.filter((d) => d.room_id === r.room_id);
export function roomSummary(r) {
  const devices = roomDevices(r);
  const light = devices.filter((d) => d.type === 'light' && d.observed.power === 'on').length;
  const climate = devices.find((d) => d.current_temperature != null);
  const lines = [];
  if (climate) lines.push(climate.current_temperature + ' °F');
  if (light) lines.push(light + (light === 1 ? ' light on' : ' lights on'));
  if (!lines.length && devices.length) {
    const d =
      devices.find((d) => ['lock', 'garage', 'camera', 'speaker', 'blind'].includes(d.type)) || devices[0];
    lines.push(deviceName(d) + ' · ' + stateText(d));
  }
  return lines.join(' · ') || 'No devices in this room.';
}
export function roomIcon(r) {
  const key = r.room_id;
  if (
    ['living', 'hallway', 'nursery', 'kitchen', 'primary', 'garage', 'bedroom', 'bath', 'entry', 'office'].includes(key)
  )
    return key;
  if (key === 'hall') return 'hallway';
  if (key.startsWith('bed')) return 'bedroom';
  return null;
}
export const roomUrl = (r) => '/rooms?room=' + encodeURIComponent(r.room_id);
export const deviceUrl = (d) => '/devices/' + encodeURIComponent(d.device_id);
export function localStamp(instant) {
  const offset = state.utc_offset;
  const minutes =
    (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6))) * (offset[0] === '-' ? -1 : 1);
  return new Date(Number(instant) + minutes * 60000).toISOString().slice(0, 19) + offset;
}
export function dateText(at, kind = 'full') {
  if (!at) return '';
  const date = new Date(localStamp(Date.parse(at)).slice(0, 19) + 'Z');
  const options =
    kind === 'time'
      ? {hour: 'numeric', minute: '2-digit'}
      : kind === 'day'
        ? {weekday: 'long', month: 'long', day: 'numeric'}
        : {weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'};
  return date.toLocaleString('en-US', {timeZone: 'UTC', ...options});
}
export const clockText = (t) =>
  new Date('2000-01-01T' + t + 'Z').toLocaleTimeString('en-US', {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit'
  });
export function readable(text) {
  let out = String(text || '');
  for (const d of state.devices) out = out.replaceAll(d.device_id, deviceName(d));
  for (const m of state.members)
    out = out.replaceAll(m.person_id === 'assistant' ? 'Household assistant' : m.person_id, m.name);
  return cap(out.replaceAll('_', ' ').replace(/\b(\d\d:\d\d)\b/g, (_, t) => clockText(t)));
}
function requestedAction(command, name, args = {}) {
  const parameter = parameters[command];
  if (!parameter) return words(command).toLowerCase() + ' ' + name;
  if (command === 'announce') return 'play an announcement on ' + name;
  const value = args[parameter.key];
  const target = value == null ? '' : ' to ' + (parameter.values?.[value] || String(value) + (parameter.unit || ''));
  return 'change ' + name + ' ' + parameter.label.toLowerCase() + target;
}
function requestedSummary(summary) {
  const [command, ...target] = summary.split(' ');
  const d = state.devices.find(d => d.name === target.join(' '));
  if (d && commands[d.type]?.includes(command)) return requestedAction(command, deviceName(d));
  return readable(summary).replace(/^./, c => c.toLowerCase());
}
// Use the values recorded with the event, including when the device has since changed.
export function eventSentence(entry) {
  const {command, summary = '', after = {}, args = {}} = entry;
  const values = after || args;
  const d = device(entry.device_id);
  const name = d ? deviceName(d) : entry.device_id || 'Device';
  const value = key => values[key] ?? args[key];
  const changed = (label, key, unit) => value(key) == null
    ? name + ' ' + label + ' changed'
    : name + ' ' + label + ' set to ' + value(key) + unit;
  if (entry.outcome && entry.outcome !== 'applied') {
    const action = entry.device_id ? requestedAction(command, name, args) : 'change the home mode';
    if (entry.outcome === 'confirmation_required') return 'Confirmation required to ' + action;
    return 'Could not ' + action + ' (' + words(entry.outcome).toLowerCase() + ')';
  }
  switch (command) {
    case 'set_brightness': return changed('brightness', 'brightness', '%');
    case 'set_color_temperature': return changed('colour temperature', 'color_temperature', ' K');
    case 'set_volume': return changed('volume', 'volume', '%');
    case 'set_setpoint': return value('setpoint') == null ? name + ' target temperature changed' : name + ' set to ' + value('setpoint') + ' °F';
    case 'set_position': return value('position') == null ? name + ' position changed' :
      name + (value('position') === 0 ? ' closed' : ' opened to ' + value('position') + '%');
    case 'set_mode': {
      if (!entry.device_id) return 'Home mode changed to ' + (value('home_mode') || entry.mode);
      const mode = value('thermo_mode') || value('mode');
      return name + (mode ? ' switched to ' + (parameters.set_mode.values[mode] || mode).toLowerCase() : ' mode changed');
    }
    case 'set_privacy': return name + ' privacy mode turned ' + (value('privacy') === 'privacy_on' ? 'on' : 'off');
    case 'turn_on': return name + ' turned on';
    case 'turn_off': return name + ' turned off';
    case 'lock': return name + ' locked';
    case 'unlock': return entry.actor_kind === 'guest_code' ? readable(summary) : name + ' unlocked';
    case 'open': return name + ' opened';
    case 'close': return name + ' closed';
    case 'announce': return name + ' played an announcement';
    case 'camera_share_start': return name + ' sharing started';
    case 'camera_share_stop': return name + ' sharing ended';
    case 'fault_inject': return name + ' ' + ({offline: 'went offline', jammed: 'jammed', obstructed: 'was obstructed'}[value('fault') || summary] || 'reported a fault');
    case 'fault_clear': return name + (entry.before?.fault === 'offline' && value('online') ? ' came back online' : ' fault cleared');
    case 'sensor_change': {
      if (d?.type === 'temperature' && value('sensor_value') != null) return name + ' measured ' + value('sensor_value') + ' °F';
      return name + ' ' + ({open: 'opened', closed: 'closed', wet: 'detected water', dry: 'reported dry conditions',
        motion: 'detected motion', alarm: 'sounded the alarm', clear: 'reported all clear'}[value('sensor')] || 'reported ' + value('sensor'));
    }
    case 'code_denied': return name + ' denied code access' + readable(summary).replace(/^Code use denied/i, '');
    case 'routine_fire': return readable(summary).replace(/ fired$/, ' ran');
    case 'access_code_create': return readable(summary) + ' was created';
    case 'presence': return readable(summary).replace(/ home$/, ' arrived home').replace(/ away$/, ' left home');
    case 'confirmation_required': return 'Confirmation requested to ' + requestedSummary(summary);
    case 'confirmation_approved': return 'Approved the request to ' + requestedSummary(summary);
    case 'confirmation_denied': return 'Declined the request to ' + requestedSummary(summary);
    case 'confirmation_failed': return 'The approved action failed (' + readable(summary).toLowerCase() + ')';
    default: {
      const match = /^(scene|routine)_(create|update|enable|disable|delete)$/.exec(command);
      if (match) return cap(match[1]) + ' “' + readable(values.name || entry.before?.name) + '” was ' + match[2] + 'd';
      return readable(summary) || 'Household settings changed';
    }
  }
}
export function errorText(error) {
  if (error.message === 'Failed to fetch') return 'The connection was interrupted. Try again.';
  if (error.code === 'stale_version')
    return 'Your home has changed. Refresh to get the latest settings, then try again.';
  return words(error.message || error.code || 'The request could not be completed.');
}
export const command = (d, name, args = {}) =>
  state.write('devices.command', {device_id: d.device_id, command: name, args});
