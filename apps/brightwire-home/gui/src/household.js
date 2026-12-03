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
    ['living', 'hallway', 'nursery', 'kitchen', 'primary', 'garage', 'bedroom', 'bath', 'entry'].includes(key)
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
export function errorText(error) {
  if (error.message === 'Failed to fetch') return 'The connection was interrupted. Try again.';
  if (error.code === 'stale_version')
    return 'Your home has changed. Refresh to get the latest settings, then try again.';
  return words(error.message || error.code || 'The request could not be completed.');
}
export const command = (d, name, args = {}) =>
  state.write('devices.command', {device_id: d.device_id, command: name, args});
