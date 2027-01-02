'use strict';
// Per-model functions. Each capability a product lists becomes either one of the
// core commands of its device type or an extra control or reading kept in device.features.

const toggle = (label, on = 'on', off = 'off', initial = off) => ({kind: 'toggle', label, values: [on, off], initial});
const range = (label, min, max, initial, unit = '', step = 1) => ({kind: 'range', label, min, max, initial, unit, step});
const choice = (label, values, initial = values[0]) => ({kind: 'choice', label, values, initial});
const reading = (label, initial, unit = '', spread = 0) => ({kind: 'reading', label, initial, unit, spread});
const press = (label, values) => ({kind: 'action', label, values});

const FEATURES = {
  switch: toggle('Power'),
  switchLevel: range('Dimmer', 1, 100, 60, '%'),
  colorControl: {kind: 'color', label: 'Color', initial: '#ffb46b'},
  colorTemperature: range('Color temperature', 2200, 6500, 3000, 'K', 100),
  audioVolume: range('Volume', 0, 100, 20, '%'),
  audioMute: toggle('Mute', 'muted', 'unmuted'),
  mediaPlayback: choice('Playback', ['stopped', 'playing', 'paused']),
  mediaTrackControl: press('Track', ['previous', 'next']),
  mediaInputSource: choice('Source', ['HDMI1', 'HDMI2', 'digitalTv', 'Bluetooth', 'Wi-Fi']),
  mediaPresets: choice('Preset', ['Preset 1', 'Preset 2', 'Preset 3', 'Preset 4']),
  mediaGroup: toggle('Group with other speakers'),
  audioTrackData: reading('Now playing', 'Nothing playing'),
  audioNotification: {kind: 'text', label: 'Play message', initial: ''},
  speechSynthesis: {kind: 'text', label: 'Speak text', initial: ''},
  tvChannel: range('Channel', 1, 999, 7),
  keypadInput: press('Remote', ['up', 'down', 'left', 'right', 'ok', 'back', 'home']),
  alarm: choice('Alarm', ['off', 'siren', 'strobe', 'both']),
  chime: press('Chime', ['chime']),
  tone: press('Beep', ['beep']),
  momentary: press('Push', ['push']),
  valve: toggle('Valve', 'open', 'closed'),
  doorControl: toggle('Door', 'open', 'closed'),
  garageDoorControl: toggle('Garage door', 'open', 'closed'),
  lock: toggle('Lock', 'unlocked', 'locked'),
  windowShade: choice('Window shade', ['closed', 'open', 'partially open']),
  windowShadeLevel: range('Shade level', 0, 100, 50, '%'),
  windowShadePreset: press('Preset position', ['preset']),
  windowShadeTiltLevel: range('Tilt', 0, 100, 50, '%'),
  fanSpeed: range('Fan speed', 0, 4, 2),
  fanSpeedPercent: range('Fan speed', 0, 100, 50, '%'),
  fanMode: choice('Fan mode', ['auto', 'low', 'medium', 'high']),
  windMode: choice('Wind', ['sleepWind', 'naturalWind']),
  fanOscillationMode: choice('Oscillation', ['fixed', 'horizontal', 'vertical', 'all']),
  airConditionerMode: choice('Air conditioner mode', ['cool', 'dry', 'wind', 'auto', 'heat']),
  airConditionerFanMode: choice('Fan mode', ['auto', 'low', 'medium', 'high']),
  airPurifierFanMode: choice('Purifier mode', ['auto', 'sleep', 'low', 'medium', 'high']),
  humidifierMode: choice('Humidifier mode', ['auto', 'manual']),
  thermostatFanMode: choice('Fan mode', ['auto', 'on', 'circulate']),
  thermostatMode: choice('Thermostat mode', ['off', 'heat', 'cool', 'auto']),
  thermostatHeatingSetpoint: range('Heating setpoint', 40, 90, 68, '°F'),
  thermostatCoolingSetpoint: range('Cooling setpoint', 40, 95, 74, '°F'),
  thermostatOperatingState: reading('Operating state', 'idle'),
  temperatureSetpoint: range('Target temperature', 40, 140, 120, '°F'),
  temperatureLevel: range('Temperature level', 1, 9, 3),
  mode: choice('Mode', ['normal', 'eco', 'quick']),
  refrigeration: toggle('Rapid cooling'),
  rapidCooling: toggle('Rapid cooling'),
  washerOperatingState: choice('Washer', ['stop', 'run', 'pause']),
  washerMode: choice('Wash cycle', ['regular', 'heavy', 'rinse']),
  dryerOperatingState: choice('Dryer', ['stop', 'run', 'pause']),
  dryerMode: choice('Dry cycle', ['regular', 'lowHeat', 'highHeat']),
  dishwasherOperatingState: choice('Dishwasher', ['stop', 'run', 'pause']),
  dishwasherMode: choice('Dishwasher cycle', ['auto', 'quick', 'rinse']),
  ovenOperatingState: choice('Oven', ['stop', 'run', 'pause']),
  ovenMode: choice('Oven mode', ['heating', 'grill', 'warming']),
  ovenSetpoint: range('Oven temperature', 150, 550, 350, '°F', 5),
  cookTime: range('Cook time', 0, 120, 5, 'min'),
  operationalState: choice('Operation', ['stopped', 'running', 'paused']),
  riceCooker: choice('Rice cooker', ['stop', 'run', 'keepWarm']),
  robotCleanerMovement: choice('Robot cleaner', ['homing', 'cleaning', 'pause', 'charging']),
  robotCleanerCleaningMode: choice('Cleaning mode', ['auto', 'part', 'repeat', 'manual', 'stop']),
  robotCleanerTurboMode: choice('Suction', ['off', 'on', 'silence']),
  feederOperatingState: choice('Feeder', ['idle', 'feeding']),
  feederPortion: range('Portion', 1, 10, 2),
  evseState: choice('Charging', ['notPluggedIn', 'pluggedInNoDemand', 'pluggedInCharging']),
  evseChargingSession: reading('Charging session', 'none'),
  nightVision: choice('Night vision', ['auto', 'on', 'off']),
  cameraPreset: choice('Camera position', ['Home', 'Left', 'Right', 'Door']),
  cameraViewportSettings: reading('Viewport', 'default'),
  videoCapture: press('Record clip', ['capture']),
  imageCapture: press('Take picture', ['take']),
  videoStream: reading('Live view', 'available'),
  videoStreamSettings: reading('Stream quality', 'high'),
  webrtc: toggle('Two-way talk'),
  battery: reading('Battery', 85, '%', 14),
  powerMeter: reading('Power', 0, 'W'),
  energyMeter: reading('Energy', 12, 'kWh', 10),
  powerConsumptionReport: reading('Energy used', 8, 'kWh', 6),
  voltageMeasurement: reading('Voltage', 120, 'V', 3),
  currentMeasurement: reading('Current', 0.4, 'A', 0.3),
  temperatureMeasurement: reading('Temperature', 70, '°F', 3),
  relativeHumidityMeasurement: reading('Humidity', 45, '%', 10),
  illuminanceMeasurement: reading('Illuminance', 240, 'lux', 150),
  atmosphericPressureMeasurement: reading('Pressure', 101, 'kPa', 1),
  ultravioletIndex: reading('UV index', 2, '', 2),
  airQualitySensor: reading('Air quality', 24, '', 12),
  airQualityHealthConcern: reading('Air quality', 'good'),
  dustSensor: reading('Dust', 18, 'µg/m³', 10),
  fineDustSensor: reading('Fine dust', 9, 'µg/m³', 6),
  veryFineDustSensor: reading('Ultrafine dust', 6, 'µg/m³', 4),
  odorSensor: reading('Odor', 1, '', 1),
  tvocMeasurement: reading('TVOC', 180, 'ppb', 80),
  carbonDioxideMeasurement: reading('CO₂', 620, 'ppm', 150),
  carbonMonoxideMeasurement: reading('CO', 0, 'ppm'),
  formaldehydeMeasurement: reading('Formaldehyde', 12, 'ppb', 5),
  nitrogenDioxideMeasurement: reading('NO₂', 8, 'ppb', 4),
  ozoneMeasurement: reading('Ozone', 20, 'ppb', 8),
  filterStatus: reading('Filter', 'normal'),
  filterState: reading('Filter', 'good'),
  motionSensor: reading('Motion', 'inactive'),
  presenceSensor: reading('Presence', 'present'),
  occupancySensor: reading('Occupancy', 'unoccupied'),
  contactSensor: reading('Contact', 'closed'),
  waterSensor: reading('Water', 'dry'),
  smokeDetector: reading('Smoke', 'clear'),
  carbonMonoxideDetector: reading('Carbon monoxide', 'clear'),
  gasDetector: reading('Gas', 'clear'),
  soundSensor: reading('Sound', 'not detected'),
  accelerationSensor: reading('Vibration', 'inactive'),
  threeAxis: reading('Orientation', 'level'),
  tamperAlert: reading('Tamper', 'clear'),
  temperatureAlarm: reading('Temperature alarm', 'cleared'),
  lockAlarm: reading('Lock alarm', 'clear'),
  lockUsers: reading('Lock users', 'supported'),
  lockCodes: reading('Lock codes', 'supported'),
  lockSchedules: reading('Lock schedules', 'supported'),
  lockAliro: reading('Digital key', 'supported'),
  button: reading('Button', 'idle'),
  holdableButton: reading('Hold', 'supported'),
  knob: reading('Knob', 'idle'),
  signalStrength: reading('Signal', -62, 'dBm', 10),
  geolocation: reading('Location', 'At home'),
  geofence: reading('Geofence', 'inside'),
  vehicleInformation: reading('Vehicle', 'Parked'),
  vehicleOdometer: reading('Odometer', 24000, 'mi', 15000),
  vehicleRange: reading('Range', 210, 'mi', 60),
  bodyWeightMeasurement: reading('Last weight', 72, 'kg', 12),
  sleepSensor: reading('Sleep', 'not sleeping'),
  activitySensor: reading('Activity', 'still'),
  bridge: reading('Bridge', 'connected'),
  wifiInformation: reading('Wi-Fi', 'connected'),
  wifiMeshRouter: reading('Mesh network', 'active'),
  threadBorderRouter: reading('Thread network', 'active'),
  remoteControlStatus: reading('Remote control', 'enabled')
};

// Capabilities each device type already serves through its core commands.
const CORE = {
  light: ['switch', 'switchLevel', 'colorTemperature'],
  switch: ['switch'],
  blind: ['windowShade', 'windowShadeLevel', 'doorControl', 'switchLevel'],
  thermostat: ['thermostatMode', 'thermostatHeatingSetpoint', 'thermostatCoolingSetpoint', 'temperatureMeasurement', 'airConditionerMode', 'switch', 'temperatureSetpoint'],
  lock: ['lock', 'lockCodes'],
  garage: ['doorControl', 'garageDoorControl'],
  camera: ['switch', 'videoStream', 'webrtc'],
  speaker: ['audioVolume', 'audioNotification', 'speechSynthesis'],
  contact: ['contactSensor'],
  motion: ['motionSensor', 'presenceSensor', 'occupancySensor'],
  temperature: ['temperatureMeasurement'],
  leak: ['waterSensor'],
  smoke: ['smokeDetector', 'carbonMonoxideDetector'],
  appliance: [],
  monitor: []
};
const HIDDEN = ['refresh', 'configuration', 'healthCheck'];

function spec(capability) {
  if (FEATURES[capability]) return FEATURES[capability];
  if (HIDDEN.includes(capability)) return null;
  const label = capability.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
  return reading(label.replace(/ (\w)/g, (m, c) => ' ' + c.toLowerCase()), /HealthConcern$/.test(capability) ? 'good' : 'normal');
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

function extras(type, capabilities) {
  const core = CORE[type] || [];
  return (capabilities || []).filter(c => !core.includes(c) && spec(c));
}

function initial(type, capabilities, seed) {
  const out = {};
  for (const c of extras(type, capabilities)) {
    const s = spec(c);
    if (s.kind === 'action') continue;
    let value = s.initial;
    if (s.kind === 'reading' && typeof value === 'number' && s.spread) {
      value = value + (hash(seed + c) * 2 - 1) * s.spread;
      value = s.spread < 2 ? Math.round(value * 10) / 10 : Math.round(value);
      if (c === 'battery') value = Math.min(100, value);
      if (value < 0 && s.initial >= 0) value = 0;
    }
    if (type === 'appliance' && c === 'thermostatCoolingSetpoint') value = 40;
    if (type === 'appliance' && c === 'switch' && capabilities.includes('refrigeration')) value = 'on';
    if (type === 'appliance' && c === 'valve' && /shut|main|valve robot|titan|leaksmart|fortrezz|dome|va4220/i.test(seed)) value = 'open';
    if (type === 'appliance' && c === 'temperatureMeasurement' && capabilities.includes('refrigeration')) value = 38;
    out[c] = value;
  }
  return out;
}

function controllable(type, capability) {
  const s = spec(capability);
  return Boolean(s) && s.kind !== 'reading' && type !== 'monitor';
}

// Returns the stored value, or throws a message through fail.
function coerce(capability, value, fail) {
  const s = spec(capability);
  if (s.kind === 'toggle' || s.kind === 'choice' || s.kind === 'action') {
    if (!s.values.includes(value)) fail('value_out_of_range', s.label + ' must be one of ' + s.values.join(', ') + '.');
    return value;
  }
  if (s.kind === 'range') {
    const n = Number(value);
    if (value === '' || value === null || !Number.isFinite(n) || n < s.min || n > s.max) fail('value_out_of_range', s.label + ' must be between ' + s.min + ' and ' + s.max + '.');
    return n;
  }
  if (s.kind === 'color') {
    if (!/^#[0-9a-fA-F]{6}$/.test(String(value))) fail('value_out_of_range', 'Color must look like #ff8800.');
    return String(value).toLowerCase();
  }
  if (typeof value !== 'string' || !value.trim() || value.length > 240) fail('value_out_of_range', s.label + ' needs 1 to 240 characters.');
  return value;
}

// Which capability a core command needs when the device lists its model's capabilities.
function missing(device, command, args = {}) {
  const caps = device.capabilities;
  if (!Array.isArray(caps) || !caps.length) return null;
  const has = (...names) => names.some(n => caps.includes(n));
  if (device.type === 'light' && command === 'set_brightness' && !has('switchLevel')) return 'dimming';
  if (device.type === 'light' && command === 'set_color_temperature' && !has('colorTemperature')) return 'color temperature';
  if (device.type === 'blind' && command === 'set_position' && !has('windowShadeLevel', 'switchLevel')) return 'position control';
  if (device.type === 'speaker' && command === 'announce' && !has('audioNotification', 'speechSynthesis')) return 'announcements';
  if (device.type === 'speaker' && command === 'set_volume' && !has('audioVolume')) return 'volume';
  if (device.type === 'thermostat' && command === 'set_mode') {
    if (args.mode === 'heat' && !has('thermostatHeatingSetpoint', 'temperatureSetpoint')) return 'heating';
    if (args.mode === 'cool' && !has('thermostatCoolingSetpoint')) return 'cooling';
  }
  return null;
}

function describe(device) {
  return extras(device.type, device.capabilities).map(c => {
    const s = spec(c);
    const view = {feature: c, label: s.label, kind: controllable(device.type, c) ? s.kind : 'reading'};
    if (s.values) view.values = s.values;
    if (s.kind === 'range') Object.assign(view, {min: s.min, max: s.max, step: s.step});
    if (s.unit) view.unit = s.unit;
    const stored = device.features && device.features[c];
    view.value = stored === undefined ? (s.initial === undefined ? null : s.initial) : stored;
    if (c === 'powerMeter' && device.type === 'switch') view.value = device.power === 'on' ? device.rated_watts : 0;
    if ((c === 'energyMeter' || c === 'powerConsumptionReport') && device.type === 'switch') view.value = Math.round((device.energy_kwh_closed || 0) * 100) / 100;
    if (c === 'thermostatOperatingState' && device.type === 'thermostat') {
      view.value = device.thermo_mode === 'heat' && device.current_temperature < device.setpoint ? 'heating'
        : device.thermo_mode === 'cool' && device.current_temperature > device.setpoint ? 'cooling' : 'idle';
    }
    return view;
  });
}

module.exports = {FEATURES, CORE, spec, extras, initial, controllable, coerce, missing, describe, hash};
