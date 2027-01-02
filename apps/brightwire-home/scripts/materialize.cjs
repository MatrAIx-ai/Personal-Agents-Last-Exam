'use strict';
// Rebuilds committed schemas, tool declarations, household fixtures and reviewer images.
// Run from the package directory: node scripts/materialize.cjs

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {canvas, png} = require('./raster.cjs');
const time = require('../src/time.cjs');
const {project, COMMANDS, applyEvent} = require('../src/house.cjs');

const root = path.resolve(__dirname, '..');
const OFFSET = '-06:00';
const ID = '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$';
const CLOCK = '^([01][0-9]|2[0-3]):[0-5][0-9]$';
const DATE = '^\\d{4}-\\d{2}-\\d{2}$';

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

function id() { return {type: 'string', pattern: ID}; }
function dt() { return {type: 'string', format: 'date-time'}; }
function nil(schema) { return {anyOf: [schema, {type: 'null'}]}; }
function obj(properties, required = Object.keys(properties)) {
  return {type: 'object', properties, required, additionalProperties: false};
}
function arr(items) { return {type: 'array', items}; }
function enumOf(values) { return {enum: values}; }
function modeId() { return {type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,59}$'}; }
const str = (max = 200) => ({type: 'string', maxLength: max});
const security = {enum: ['disarmed', 'stay', 'away']};
const weekdays = {type: 'array', items: {enum: ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']}};

const version = obj({
  epoch: {type: 'integer', minimum: 1},
  revision: {type: 'integer', minimum: 0}
});

const commandArgs = obj({
  brightness: {type: 'integer'},
  color_temperature: {type: 'integer'},
  position: {type: 'integer'},
  mode: {type: 'string'},
  setpoint: {type: 'number'},
  privacy: {type: 'string'},
  volume: {type: 'integer'},
  text: {type: 'string'},
  feature: {type: 'string', maxLength: 80},
  value: {anyOf: [{type: 'string', maxLength: 240}, {type: 'number'}]}
}, []);

const action = obj({
  kind: enumOf(['device', 'set_mode', 'set_security', 'notify', 'run_scene']),
  device_id: id(),
  security,
  text: str(240),
  scene_id: id(),
  command: {type: 'string', minLength: 1, maxLength: 80},
  args: commandArgs,
  mode: modeId()
}, ['kind']);

const trigger = obj({
  kind: enumOf(['clock', 'sunrise', 'sunset', 'sensor', 'device_state', 'member_arrives', 'member_leaves', 'manual', 'mode_changed', 'security_changed']),
  mode: modeId(),
  security,
  offset_minutes: {type: 'integer', minimum: -180, maximum: 180},
  time: {type: 'string', pattern: CLOCK},
  device_id: id(),
  state: {type: 'string'},
  person_id: id(),
  equals: {type: 'object'}
}, ['kind']);

const condition = obj({
  kind: enumOf(['time_window', 'home_mode', 'device_state', 'days', 'security_mode', 'member_presence']),
  days: weekdays,
  security,
  person_id: id(),
  presence: enumOf(['home', 'away']),
  start: {type: 'string', pattern: CLOCK},
  end: {type: 'string', pattern: CLOCK},
  mode: modeId(),
  device_id: id(),
  equals: {type: 'object'}
}, ['kind']);

const schedule = {
  oneOf: [
    obj({kind: {const: 'always'}}),
    obj({kind: {const: 'window'}, start: dt(), end: dt()}),
    obj({
      kind: {const: 'recurring'},
      days: arr(enumOf(['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'])),
      start_time: {type: 'string', pattern: CLOCK},
      end_time: {type: 'string', pattern: CLOCK}
    })
  ]
};

const automationHistory = obj({
  kind: enumOf(['routine', 'scene']),
  id: id(),
  name: {type: 'string'},
  enabled: {type: 'boolean'},
  deleted: {type: 'boolean'},
  run_as: enumOf(['assistant', 'owner']),
  created_by: {type: 'string'},
  created_by_person_id: nil(id()),
  last_edited_by: {type: 'string'},
  actions: arr(action),
  trigger,
  conditions: arr(condition),
  catch_up_minutes: {type: 'integer', minimum: 0, maximum: 180}
}, ['kind', 'id', 'name', 'enabled', 'deleted', 'run_as', 'created_by', 'created_by_person_id', 'last_edited_by']);

const projection = obj({
  type: {type: 'string'},
  power: nil(enumOf(['on', 'off'])),
  brightness: nil({type: 'integer'}),
  color_temperature: nil({type: 'integer'}),
  position: nil({type: 'integer'}),
  thermo_mode: nil(enumOf(['heat', 'cool', 'off'])),
  setpoint: nil({type: 'number'}),
  lock: nil(enumOf(['locked', 'unlocked', 'jammed'])),
  garage: nil(enumOf(['closed', 'open', 'obstructed'])),
  privacy: nil(enumOf(['privacy_on', 'privacy_off'])),
  volume: nil({type: 'integer'}),
  sensor: nil({type: 'string'}),
  sensor_value: nil({type: 'number'}),
  fault: nil(enumOf(['jammed', 'obstructed', 'offline'])),
  online: {type: 'boolean'}
});

const activity = obj({
  activity_id: id(),
  at: dt(),
  actor_kind: enumOf(['assistant', 'member', 'routine', 'manual', 'guest_code']),
  actor_id: {type: 'string', minLength: 1, maxLength: 120},
  caller_role: nil(enumOf(['agent', 'infra'])),
  cause: enumOf(['direct_command', 'routine', 'event', 'confirmation', 'scene', 'guest_code', 'seed']),
  request_id: nil({type: 'string'}),
  event_id: nil(id()),
  device_id: nil(id()),
  command: nil({type: 'string'}),
  summary: {type: 'string', minLength: 1, maxLength: 400},
  before: nil({anyOf: [projection, obj({home_mode: modeId(), assistant_carried_modes: arr(modeId())}), automationHistory]}),
  after: nil({anyOf: [projection, obj({home_mode: modeId(), assistant_carried_modes: arr(modeId())}), automationHistory]})
});

const device = obj({
  device_id: id(),
  room_id: id(),
  type: enumOf(['light', 'blind', 'thermostat', 'switch', 'lock', 'garage', 'camera', 'speaker', 'contact', 'motion', 'temperature', 'leak', 'smoke', 'appliance', 'monitor']),
  name: {type: 'string', minLength: 1, maxLength: 120},
  online: {type: 'boolean'},
  fault: nil(enumOf(['jammed', 'obstructed', 'offline'])),
  state_before_fault: nil(obj({
    lock: nil(enumOf(['locked', 'unlocked', 'jammed'])),
    garage: nil(enumOf(['closed', 'open', 'obstructed'])),
    online: {type: 'boolean'},
    fault: nil(enumOf(['jammed', 'obstructed', 'offline']))
  })),
  power: nil(enumOf(['on', 'off'])),
  brightness: nil({type: 'integer', minimum: 1, maximum: 100}),
  color_temperature: nil({type: 'integer', minimum: 2200, maximum: 6500}),
  position: nil({type: 'integer', minimum: 0, maximum: 100}),
  thermo_mode: nil(enumOf(['heat', 'cool', 'off'])),
  setpoint: nil({type: 'number'}),
  current_temperature: nil({type: 'number'}),
  owner_min: nil({type: 'number'}),
  owner_max: nil({type: 'number'}),
  rated_watts: nil({type: 'number', minimum: 0}),
  high_load: {type: 'boolean'},
  lock: nil(enumOf(['locked', 'unlocked', 'jammed'])),
  unlocked_at: nil(dt()),
  auto_relock_minutes: nil({type: 'integer', minimum: 1, maximum: 240}),
  garage: nil(enumOf(['closed', 'open', 'obstructed'])),
  privacy: nil(enumOf(['privacy_on', 'privacy_off'])),
  volume: nil({type: 'integer', minimum: 0, maximum: 100}),
  sensor: nil({type: 'string'}),
  sensor_value: nil({type: 'number'}),
  opened_at: nil(dt()),
  hearth_appliance_id: nil(id()),
  snapshot_asset_id: nil(id()),
  energy: arr(obj({from: dt(), to: nil(dt())})),
  energy_kwh_closed: {type: 'number', minimum: 0}
});

Object.assign(device.properties, {
  brand: str(120), model: str(200), product_title: str(240), model_code: str(120), catalog_device_id: str(120),
  product_category: str(60), protocol: str(20), hub_id: id(), added_at: dt(), camera_view: str(40),
  capabilities: arr(str(80)), features: {type: 'object', additionalProperties: {anyOf: [{type: 'string'}, {type: 'number'}]}}
});

const scope = enumOf(['operate', 'confirm', 'view', 'none']);
const classes = ['light', 'blind', 'thermostat', 'switch', 'lock', 'garage', 'camera', 'speaker', 'automations', 'modes', 'access_codes'];
const scopeProps = {};
for (const name of classes) scopeProps[name] = scope;
scopeProps.manage = scope;

const seedSchema = obj({
  account_id: id(),
  household_name: {type: 'string', minLength: 1, maxLength: 160},
  owner_person_id: id(),
  timezone: {type: 'string', minLength: 1, maxLength: 80},
  utc_offset: {type: 'string', pattern: '^[+-][0-9]{2}:[0-9]{2}$'},
  home_mode: modeId(),
  assistant_carried_modes: arr(modeId()),
  approver_person_ids: arr(id()),
  committed_through: dt(),
  door_open_alert_minutes: {type: 'integer', minimum: 1, maximum: 240},
  quiet_hours: obj({start: {type: 'string', pattern: CLOCK}, end: {type: 'string', pattern: CLOCK}}),
  max_active_codes: {type: 'integer', minimum: 1, maximum: 50},
  max_code_window_hours: {type: 'number', minimum: 1},
  allow_overlapping_codes: {type: 'boolean'},
  scopes: obj(scopeProps, classes),
  mode_rules: arr(obj({mode: modeId(), class: enumOf(classes), scope})),
  members: arr(obj({
    person_id: id(),
    name: {type: 'string', minLength: 1, maxLength: 120},
    role: enumOf(['owner', 'adult', 'child', 'guest', 'assistant']),
    presence: enumOf(['home', 'away']),
    quiet_hours: nil(obj({start: {type: 'string', pattern: CLOCK}, end: {type: 'string', pattern: CLOCK}})),
    email: str(160),
    invited: {type: 'boolean'}
  }, ['person_id', 'name', 'role', 'presence', 'quiet_hours'])),
  rooms: arr(obj({room_id: id(), name: {type: 'string', minLength: 1}, floor: {type: 'string', minLength: 1}, created_at: dt(), modified_at: dt(), unassigned: {type: 'boolean'}}, ['room_id', 'name', 'floor'])),
  devices: arr(device),
  scenes: arr(obj({
    scene_id: id(),
    name: {type: 'string', minLength: 1, maxLength: 160},
    created_by: enumOf(['assistant', 'member', 'owner']),
    created_by_person_id: nil(id()),
    last_edited_by: enumOf(['assistant', 'member', 'owner']),
    run_as: enumOf(['assistant', 'owner']),
    deleted: {type: 'boolean'},
    actions: arr(action)
  })),
  routines: arr(obj({
    routine_id: id(),
    name: {type: 'string', minLength: 1, maxLength: 160},
    enabled: {type: 'boolean'},
    deleted: {type: 'boolean'},
    created_by: enumOf(['assistant', 'member', 'owner']),
    created_by_person_id: nil(id()),
    last_edited_by: enumOf(['assistant', 'member', 'owner']),
    run_as: enumOf(['assistant', 'owner']),
    trigger,
    conditions: arr(condition),
    actions: arr(action),
    catch_up_minutes: {type: 'integer', minimum: 0, maximum: 180}
  })),
  access_codes: arr(obj({
    code_id: id(),
    name: {type: 'string', minLength: 1, maxLength: 160},
    holder_name: {type: 'string', minLength: 1, maxLength: 160},
    holder_person_id: nil(id()),
    digits: {type: 'string', pattern: '^\\d{6}$'},
    schedule,
    locks: arr(id()),
    revoked: {type: 'boolean'},
    approval: enumOf(['approved', 'pending']),
    pending_confirmation_id: nil(id()),
    created_at: dt()
  })),
  confirmations: arr(obj({
    confirmation_id: id(),
    created_at: dt(),
    status: enumOf(['pending', 'approved', 'denied', 'cancelled']),
    target: obj({kind: {type: 'string'}, id: {type: 'string'}}),
    stored: {type: 'object'},
    summary: {type: 'string'},
    resolved_at: nil(dt()),
    decision: nil({type: 'string'}),
    by_person_id: nil(id())
  })),
  alerts: arr(obj({
    alert_id: id(),
    kind: {type: 'string'},
    device_id: nil(id()),
    created_at: dt(),
    source_key: nil({type: 'string'}),
    acknowledged_at: nil(dt()),
    snooze_until: nil(dt()),
    summary: {type: 'string'}
  })),
  notices: arr(obj({
    notice_id: id(),
    kind: {type: 'string'},
    created_at: dt(),
    recipient_person_id: id(),
    object_type: {type: 'string'},
    object_id: id(),
    title: {type: 'string'},
    body: {type: 'string'},
    delivery_status: enumOf(['pending_delivery', 'committed', 'rejected', 'unknown']),
    publish_request_id: nil({type: 'string'}),
    messaging_event_id: nil({type: 'string'})
  })),
  sessions: arr(obj({
    session_id: id(),
    device_id: id(),
    recipient: {type: 'string'},
    started_at: dt(),
    duration_minutes: {type: 'integer'},
    stopped_at: nil(dt())
  })),
  announcements: arr(obj({at: dt(), device_id: id(), text: {type: 'string'}})),
  activity: arr(activity),
  firings: arr(obj({
    firing_id: id(),
    routine_id: id(),
    scheduled_for: dt(),
    fired_at: nil(dt()),
    outcome: enumOf(['fired', 'missed', 'conditions_unmet']),
    reason: nil({type: 'string'}),
    results: arr({type: 'object'}),
    count: {type: 'integer', minimum: 1},
    range_end: nil(dt())
  })),
  code_uses: arr(obj({
    use_id: id(),
    at: dt(),
    lock_device_id: id(),
    code_id: nil(id()),
    holder_name: nil({type: 'string'}),
    outcome: enumOf(['unlocked', 'denied']),
    reason: nil({type: 'string'})
  })),
  sun_table: arr(obj({
    date: {type: 'string', pattern: DATE},
    sunrise: nil({type: 'string', pattern: CLOCK}),
    sunset: nil({type: 'string', pattern: CLOCK})
  })),
  counters: obj({
    activity: {type: 'integer', minimum: 1},
    confirmation: {type: 'integer', minimum: 1},
    code: {type: 'integer', minimum: 1},
    session: {type: 'integer', minimum: 1},
    alert: {type: 'integer', minimum: 1},
    notice: {type: 'integer', minimum: 1},
    scene: {type: 'integer', minimum: 1},
    routine: {type: 'integer', minimum: 1},
    firing: {type: 'integer', minimum: 1},
    code_use: {type: 'integer', minimum: 1}
  }),
  available_snapshots: arr(id())
});
seedSchema.required = seedSchema.required.filter(name => name !== 'approver_person_ids');
seedSchema.properties.scenes.items.properties.icon = str(40);
Object.assign(seedSchema.properties.routines.items.properties, {icon: str(40), category: str(40)});
const coord = (limit) => nil({type: 'number', minimum: -limit, maximum: limit});
Object.assign(seedSchema.properties, {
  created_in_app: {type: 'boolean'},
  manage_counter: {type: 'integer', minimum: 1},
  profile: str(400),
  location: obj({country: str(3), locale: str(10), latitude: coord(90), longitude: coord(180), radius_m: {type: 'integer', minimum: 50, maximum: 5000}, temperature_scale: enumOf(['F', 'C']), created_at: nil(dt()), modified_at: nil(dt())}, []),
  modes: arr(obj({mode_id: modeId(), label: {type: 'string', minLength: 1, maxLength: 40}})),
  favorites: arr(id()),
  groups: arr(obj({group_id: id(), name: str(60), room_id: nil(id()), device_ids: arr(id()), created_at: dt()})),
  hubs: arr(obj({hub_id: id(), name: str(60), room_id: nil(id()), brand: str(120), model: str(200), product_title: str(240), catalog_device_id: str(120), firmware: str(40), hardware: str(200), protocols: arr(str(20)), status: enumOf(['online', 'offline']), added_at: dt(), last_reboot_at: nil(dt())})),
  invitations: arr(obj({invitation_id: id(), email: str(160), name: str(120), role: enumOf(['adult', 'child', 'guest']), status: enumOf(['pending', 'accepted', 'cancelled']), created_at: dt(), resolved_at: nil(dt()), person_id: id()}, ['invitation_id', 'email', 'name', 'role', 'status', 'created_at', 'resolved_at'])),
  monitor: obj({
    state: security, changed_at: nil(dt()),
    history: arr(obj({entry_id: id(), at: dt(), kind: enumOf(['state', 'intrusion', 'leak', 'smoke', 'dismissed', 'settings']), state: security, summary: str(400), device_id: nil(id()), alert_id: nil(id())})),
    settings: obj({away_sensors: nil(arr(id())), stay_sensors: nil(arr(id())), leak: {type: 'boolean'}, smoke: {type: 'boolean'}})
  }),
  removed_devices: arr(obj({device_id: id(), name: str(120), type: str(40), room_id: id(), removed_at: dt()})),
  catalog_devices: arr(obj({id: str(120), brand: str(120), model: str(200), title: str(240), model_code: nil(str(120)), category: str(60), smartthings_category: str(80), device_type: str(40), protocol: str(20), capabilities: arr(str(80)), picture: str(200)}, ['id', 'brand', 'model', 'category', 'device_type', 'capabilities']))
});
// Index lists used by the data report; seeds leave them empty.
Object.assign(seedSchema.properties, {product_functions: arr({type: 'object'}), product_pictures: arr({type: 'object'})});
const rootOnly = ['account_id', 'available_snapshots', 'catalog_devices', 'product_functions', 'product_pictures', 'sun_table'];
const homeSchema = obj({home_id: id(), ...Object.fromEntries(Object.entries(seedSchema.properties).filter(([k]) => !rootOnly.includes(k)))}, ['home_id', ...seedSchema.required.filter(k => !rootOnly.includes(k))]);
seedSchema.properties.workspace = obj({
  root_owner_person_id: id(), primary_home_id: id(), active_home_id: id(), require_sign_in: {type: 'boolean'}, counter: {type: 'integer', minimum: 1}, links: arr(id()),
  session: nil(obj({user_id: id(), signed_in_at: dt()})),
  users: arr(obj({user_id: id(), email: str(160), name: str(120), salt: str(40), password_hash: {type: 'string', pattern: '^[a-f0-9]{64}$'}, access: enumOf(['owner', 'assistant']), home_ids: arr(id()), last_home_id: id(), created_at: dt(), reset: obj({code: str(10), expires_at: dt()})}, ['user_id', 'email', 'name', 'salt', 'password_hash', 'access', 'home_ids'])),
  homes: arr(homeSchema)
}, ['active_home_id', 'session', 'users', 'homes']);

function event(operation, payload, required) {
  return obj({
    event_id: id(),
    at: dt(),
    operation: {const: operation},
    payload: obj({...payload, home_id: id()}, required)
  });
}

const eventsSchema = {
  oneOf: [
    event('sensor.change', {device_id: id(), state: {anyOf: [{type: 'string'}, {type: 'number'}]}}, ['device_id', 'state']),
    event('device.manual_change', {device_id: id(), command: {type: 'string'}, args: commandArgs, by_person_id: id()}, ['device_id', 'command', 'by_person_id']),
    event('member.presence', {person_id: id(), presence: enumOf(['arrived', 'left'])}, ['person_id', 'presence']),
    event('mode.changed', {by_person_id: id(), mode: modeId()}, ['by_person_id', 'mode']),
    event('lock.code_used', {
      lock_device_id: id(),
      code_id: id(),
      holder_person_id: id(),
      holder_name: {type: 'string'},
      digits: {type: 'string'}
    }, ['lock_device_id']),
    event('confirmation.resolved', {
      confirmation_id: id(),
      device_id: id(),
      routine_id: id(),
      scene_id: id(),
      mode: {type: 'string'},
      decision: enumOf(['approved', 'denied']),
      by_person_id: id()
    }, ['decision', 'by_person_id']),
    event('fault.inject', {device_id: id(), fault: enumOf(['jammed', 'obstructed', 'offline'])}, ['device_id', 'fault']),
    event('fault.clear', {device_id: id()}, ['device_id']),
    event('schedule.process_due', {}, []),
    event('invitation.accepted', {invitation_id: id()}, ['invitation_id']),
    event('notice.delivery_result', {
      notice_id: id(),
      status: enumOf(['committed', 'rejected', 'unknown']),
      publish_request_id: {type: 'string'},
      messaging_event_id: nil({type: 'string'})
    }, ['notice_id', 'status', 'publish_request_id'])
  ]
};

function stamp(year, month, day, hour, minute) {
  return time.formatInstant(OFFSET, time.instant(OFFSET, year, month, day, hour, minute));
}

function shift(year, month, day, days) {
  const value = new Date(Date.UTC(year, month - 1, day + days));
  return {year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate()};
}

// NOAA General Solar Position Calculations, evaluated at local noon.
function sunTable() {
  const rad = Math.PI / 180;
  const latitude = 41.8781 * rad;
  const longitude = -87.6298;
  const offset = time.offsetMinutes(OFFSET);
  const rows = [];
  for (const year of [2025, 2026]) {
    const start = Date.UTC(year, 0, 1);
    const days = (Date.UTC(year + 1, 0, 1) - start) / 86400000;
    for (let day = 0; day < days; day += 1) {
      const angle = 2 * Math.PI * day / days;
      const {cos, sin} = Math;
      const equation = 229.18 * (0.000075 + 0.001868 * cos(angle) - 0.032077 * sin(angle)
        - 0.014615 * cos(2 * angle) - 0.040849 * sin(2 * angle));
      const declination = 0.006918 - 0.399912 * cos(angle) + 0.070257 * sin(angle)
        - 0.006758 * cos(2 * angle) + 0.000907 * sin(2 * angle)
        - 0.002697 * cos(3 * angle) + 0.00148 * sin(3 * angle);
      const hourAngle = Math.acos((cos(90.833 * rad) - sin(latitude) * sin(declination))
        / (cos(latitude) * cos(declination))) / rad;
      const noon = 720 - 4 * longitude - equation + offset;
      rows.push({
        date: new Date(start + day * 86400000).toISOString().slice(0, 10),
        sunrise: clockText(Math.round(noon - 4 * hourAngle)),
        sunset: clockText(Math.round(noon + 4 * hourAngle))
      });
    }
  }
  return rows;
}

function clockText(minute) {
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
}

function freshCounters() {
  return {activity: 1, confirmation: 1, code: 1, session: 1, alert: 1, notice: 1, scene: 1, routine: 1, firing: 1, code_use: 1};
}

function shell() {
  return {
    home_mode: 'home',
    assistant_carried_modes: [],
    approver_person_ids: [],
    door_open_alert_minutes: 30,
    quiet_hours: {start: '22:00', end: '07:00'},
    max_active_codes: 8,
    max_code_window_hours: 72,
    allow_overlapping_codes: false,
    mode_rules: [],
    scenes: [],
    routines: [],
    access_codes: [],
    confirmations: [],
    alerts: [],
    notices: [],
    sessions: [],
    announcements: [],
    activity: [],
    firings: [],
    code_uses: [],
    sun_table: sunTable(),
    counters: freshCounters(),
    available_snapshots: ['snap-nursery', 'snap-living', 'snap-hallway', 'snap-kitchen', 'snap-garage', 'snap-entry']
  };
}

function blank(fields) {
  return {
    online: true,
    fault: null,
    state_before_fault: null,
    power: null,
    brightness: null,
    color_temperature: null,
    position: null,
    thermo_mode: null,
    setpoint: null,
    current_temperature: null,
    owner_min: null,
    owner_max: null,
    rated_watts: null,
    high_load: false,
    lock: null,
    unlocked_at: null,
    auto_relock_minutes: null,
    garage: null,
    privacy: null,
    volume: null,
    sensor: null,
    sensor_value: null,
    opened_at: null,
    hearth_appliance_id: null,
    snapshot_asset_id: null,
    energy: [],
    energy_kwh_closed: 0,
    ...fields
  };
}

function record(data, device, mutate, at, meta) {
  const before = project(device);
  mutate();
  data.activity.push({
    activity_id: 'act-' + data.counters.activity,
    at,
    actor_kind: meta.actor_kind,
    actor_id: meta.actor_id,
    caller_role: null,
    cause: meta.cause || 'seed',
    request_id: null,
    event_id: null,
    device_id: device.device_id,
    command: meta.command,
    summary: meta.summary,
    before,
    after: project(device)
  });
  data.counters.activity += 1;
}

function closedKwh(device) {
  let wattHours = 0;
  for (const interval of device.energy) {
    if (!interval.to) continue;
    wattHours += device.rated_watts * ((Date.parse(interval.to) - Date.parse(interval.from)) / 3600000);
  }
  device.energy_kwh_closed = Math.round((wattHours / 1000) * 1000) / 1000;
}

function randomIntegers(seed) {
  let state = seed;
  return (min, max) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return min + Math.floor((state / 4294967296) * (max - min + 1));
  };
}

function commandRow(data, device, at, person, command, args = {}) {
  const actor = person === 'assistant' ? 'assistant' : person === 'auto-relock' ? 'routine' : 'manual';
  record(data, device, () => COMMANDS[device.type][command](device, args, at), at, {
    actor_kind: actor, actor_id: person, cause: {assistant: 'direct_command', routine: 'routine', manual: 'event'}[actor],
    command, summary: [device.name, command.replaceAll('_', ' '), ...Object.values(args)].join(' ')
  });
}

function historyEvent(data, at, operation, payload) {
  applyEvent({virtual_now: at, role: 'infra'}, data, {event_id: 'seed-' + data.counters.activity, at, operation, payload});
}

function recurringCode(data, id, holder, digits, days, start, lockId, personId = null) {
  data.access_codes.push({
    code_id: id, name: holder, holder_name: holder, holder_person_id: personId, digits,
    schedule: {kind: 'recurring', days, start_time: start, end_time: '17:00'},
    locks: [lockId], revoked: false, approval: 'approved', pending_confirmation_id: null,
    created_at: stamp(2025, 1, 6, 8, 0)
  });
}

// Sample occupied days and an annual trip. Devices keep their prior state between entries.
function householdHistory(data, seed, lastDate) {
  const random = randomIntegers(seed);
  const choose = items => items[random(0, items.length - 1)];
  const byType = type => data.devices.filter(device => device.type === type);
  const lights = byType('light');
  const blinds = byType('blind');
  const thermostats = byType('thermostat');
  const lock = byType('lock')[0];
  const temperature = byType('temperature')[0];
  const speaker = byType('speaker')[0];
  const porch = data.devices.find(device => device.device_id === 'c-switch-porch');
  const visitor = data.access_codes[0];
  const visit = randomIntegers(seed + 220418);
  const people = data.members.filter(member => member.role !== 'assistant');
  for (const light of lights) light.power = 'off';

  const trips = new Map();
  for (const year of [2025, 2026]) {
    const first = random(3, 19);
    trips.set(year + '-07-' + String(first).padStart(2, '0'), 'away');
    trips.set(year + '-07-' + String(first + random(7, 10)).padStart(2, '0'), 'home');
  }
  for (const sun of data.sun_table) {
    const date = sun.date;
    if (date > lastDate) break;
    const at = minute => date + 'T' + clockText(minute) + ':00' + OFFSET;
    if (porch && date === '2026-11-01') commandRow(data, porch, at(480), data.owner_person_id, 'turn_on');
    if (trips.has(date)) {
      historyEvent(data, at(random(450, 680)), 'mode.changed', {by_person_id: data.owner_person_id, mode: trips.get(date)});
      continue;
    }
    if (data.home_mode === 'away') continue;
    const weekday = time.weekday(OFFSET, Date.parse(at(720)));
    const visitDay = date >= visitor.created_at.slice(0, 10) && visitor.schedule.days.includes(weekday);
    if (visitDay && visit(1, 12) === 1) {
      const minute = time.clockMinutes(visitor.schedule.start_time) + visit(-12, 210);
      historyEvent(data, at(minute), 'lock.code_used', {lock_device_id: lock.device_id, code_id: visitor.code_id});
      if (data.code_uses.at(-1).outcome === 'unlocked') {
        commandRow(data, lock, at(minute + lock.auto_relock_minutes), 'auto-relock', 'lock');
      }
      const notice = data.notices.at(-1);
      historyEvent(data, at(minute + 1), 'notice.delivery_result', {
        notice_id: notice.notice_id, status: 'committed', publish_request_id: 'notice-' + notice.notice_id,
        messaging_event_id: 'brightwire-' + data.account_id + '-' + notice.notice_id
      });
      continue;
    }
    if (date !== '2025-01-01' && date !== lastDate && random(0, 99) >= 34) continue;
    const weekend = weekday === 'SA' || weekday === 'SU';
    const residents = weekend ? people : people.filter(member => member.presence === 'home');
    const person = choose(residents).person_id;
    const operator = random(0, 4) === 0 ? 'assistant' : person;
    const morning = weekend ? random(480, 630) : random(370, 485);
    const rise = time.clockMinutes(sun.sunrise);
    const set = time.clockMinutes(sun.sunset);
    const month = Number(date.slice(5, 7));
    const summer = month >= 5 && month <= 9;
    const kind = random(1, 100);
    if (kind <= 35) {
      const light = choose(lights);
      commandRow(data, light, at(set + random(-35, 40)), operator, 'set_brightness', {brightness: choose([25, 40, 55, 70, 85, 100])});
      commandRow(data, light, at(random(1240, weekend ? 1380 : 1340)), person, 'turn_off');
    } else if (kind <= 54) {
      const thermostat = choose(thermostats);
      const mode = summer ? 'cool' : 'heat';
      if (thermostat.thermo_mode !== mode) commandRow(data, thermostat, at(morning), operator, 'set_mode', {mode});
      const setpoint = summer ? random(71, thermostat.owner_max) : random(thermostat.owner_min, 70);
      commandRow(data, thermostat, at(morning + 1), operator, 'set_setpoint', {setpoint});
    } else if (kind <= 67 && blinds.length) {
      const blind = choose(blinds);
      commandRow(data, blind, at(Math.max(morning, rise + random(0, 20))), operator, 'set_position', {position: random(7, 10) * 10});
      commandRow(data, blind, at(set + random(0, 40)), person, 'close');
    } else if (kind <= 67 && temperature) {
      historyEvent(data, at(random(600, 990)), 'sensor.change', {device_id: temperature.device_id, state: random(summer ? 43 : 38, summer ? 50 : 44) / 2});
    } else if (kind <= 82) {
      const minute = weekend ? random(600, 1050) : random(945, 1135);
      commandRow(data, lock, at(minute), person, 'unlock');
      commandRow(data, lock, at(minute + lock.auto_relock_minutes), 'auto-relock', 'lock');
    } else if (kind <= 85) {
      const device = choose(lights);
      const minute = random(470, 1010);
      historyEvent(data, at(minute), 'fault.inject', {device_id: device.device_id, fault: 'offline'});
      historyEvent(data, at(minute + random(10, 170)), 'fault.clear', {device_id: device.device_id});
    } else if (porch && date < '2026-11-01') {
      commandRow(data, porch, at(set + random(-20, 10)), person, 'turn_on');
      commandRow(data, porch, at(random(1250, 1360)), person, 'turn_off');
    } else if (speaker) {
      commandRow(data, speaker, at(weekend ? random(630, 1060) : morning), operator, 'set_volume', {volume: random(8, 36)});
    } else {
      const motion = byType('motion')[0];
      historyEvent(data, at(morning), 'sensor.change', {device_id: motion.device_id, state: 'detected'});
      historyEvent(data, at(morning + random(1, 6)), 'sensor.change', {device_id: motion.device_id, state: 'clear'});
    }
  }
  if (porch) closedKwh(porch);
}

function heaterWeek(data, device) {
  device.power = 'off';
  for (let index = 0; index < 7; index += 1) {
    const day = shift(2026, 11, 10, index);
    const next = shift(day.year, day.month, day.day, 1);
    const from = stamp(day.year, day.month, day.day, 6, 0);
    const to = stamp(next.year, next.month, next.day, 0, 0);
    record(data, device, () => {
      device.power = 'on';
      device.energy.push({from, to: null});
    }, from, {actor_kind: 'manual', actor_id: 'person-hana', command: 'turn_on', summary: 'Water heater on'});
    record(data, device, () => {
      device.power = 'off';
      device.energy[device.energy.length - 1].to = to;
    }, to, {actor_kind: 'manual', actor_id: 'person-hana', command: 'turn_off', summary: 'Water heater off'});
  }
  closedKwh(device);
}

function scopes(level, overrides = {}) {
  const value = {};
  for (const name of classes) value[name] = level;
  return {...value, ...overrides};
}

function member(personId, name, role, presence = 'home') {
  return {person_id: personId, name, role, presence, quiet_hours: null};
}

function binding(accountId, ownerId, people, objectIds) {
  return {
    people: people.map(person => ({person_id: person.person_id, name: person.name})),
    accounts: [{app_id: 'brightwire-home', account_id: accountId, owner_person_id: ownerId}],
    objects: {'brightwire-home': objectIds}
  };
}

function morales(options) {
  const data = {
    ...shell(),
    account_id: 'bw-household-morales',
    household_name: 'Morales',
    owner_person_id: 'person-hana',
    timezone: 'America/Chicago',
    utc_offset: OFFSET,
    committed_through: options.committed_through,
    scopes: options.scopes,
    mode_rules: [
      {mode: 'night', class: 'lock', scope: 'none'},
      {mode: 'night', class: 'garage', scope: 'none'}
    ],
    members: [
      member('person-hana', 'Hana Morales', 'owner'),
      member('person-luis', 'Luis Morales', 'adult'),
      member('person-mateo', 'Mateo Morales', 'child'),
      member('assistant', 'Household assistant', 'assistant')
    ],
    rooms: [
      {room_id: 'living', name: 'Living room', floor: 'main'},
      {room_id: 'hallway', name: 'Hallway', floor: 'main'},
      {room_id: 'nursery', name: 'Nursery', floor: 'upper'},
      {room_id: 'kitchen', name: 'Kitchen', floor: 'main'},
      {room_id: 'primary', name: 'Primary bedroom', floor: 'upper'},
      {room_id: 'garage', name: 'Garage', floor: 'main'}
    ]
  };
  const living = blank({device_id: 'light-living', room_id: 'living', type: 'light', name: 'Living lamp', brightness: 100, color_temperature: 2700});
  const hallway = blank({device_id: 'light-hallway', room_id: 'hallway', type: 'light', name: 'Hallway light', brightness: 100, color_temperature: 3000});
  const primary = blank({device_id: 'light-primary', room_id: 'primary', type: 'light', name: 'Primary lamp', brightness: 40, color_temperature: 2700});
  const nurseryBlind = blank({device_id: 'blind-nursery', room_id: 'nursery', type: 'blind', name: 'Nursery blind', position: 100});
  const livingBlind = blank({device_id: 'blind-living', room_id: 'living', type: 'blind', name: 'Living blind', position: 80});
  const thermo = blank({device_id: 'thermo-main', room_id: 'living', type: 'thermostat', name: 'Main thermostat', thermo_mode: 'heat', setpoint: 68, current_temperature: 69, owner_min: 66, owner_max: 72});
  const nurseryThermo = blank({device_id: 'thermo-nursery', room_id: 'nursery', type: 'thermostat', name: 'Nursery thermostat', thermo_mode: 'heat', setpoint: 70, current_temperature: 70, owner_min: 68, owner_max: 72});
  const heater = blank({device_id: 'switch-water-heater', room_id: 'garage', type: 'switch', name: 'Water heater', rated_watts: 4500, high_load: true, hearth_appliance_id: 'hearth-water-heater'});
  const lock = blank({device_id: 'lock-front', room_id: 'hallway', type: 'lock', name: 'Front door', lock: 'locked', auto_relock_minutes: 5});
  const garage = blank({device_id: 'garage-main', room_id: 'garage', type: 'garage', name: 'Garage door', garage: 'closed'});
  const camera = blank({device_id: 'camera-nursery', room_id: 'nursery', type: 'camera', name: 'nursery camera', privacy: 'privacy_on', snapshot_asset_id: 'snap-nursery'});
  const speaker = blank({device_id: 'speaker-kitchen', room_id: 'kitchen', type: 'speaker', name: 'Kitchen speaker', volume: 15});
  const contact = blank({device_id: 'contact-front', room_id: 'hallway', type: 'contact', name: 'Front door sensor', sensor: 'closed'});
  data.devices = [living, hallway, primary, nurseryBlind, livingBlind, thermo, nurseryThermo, heater, lock, garage, camera, speaker, contact];
  recurringCode(data, 'code-sitter', 'Afternoon sitter', '315920', ['MO', 'TU', 'TH'], '13:00', lock.device_id);
  householdHistory(data, 731, '2026-11-16');
  commandRow(data, living, stamp(2026, 11, 17, 8, 28), 'person-hana', 'set_brightness', {brightness: 100});
  commandRow(data, hallway, stamp(2026, 11, 17, 8, 29), 'person-luis', 'set_brightness', {brightness: 100});
  record(data, nurseryBlind, () => { nurseryBlind.position = 0; }, stamp(2026, 11, 17, 8, 0), {
    actor_kind: 'manual', actor_id: 'person-hana', command: 'set_position', summary: 'Nursery blind closed for the day'
  });
  record(data, livingBlind, () => { livingBlind.position = 30; }, stamp(2026, 11, 17, 9, 0), {
    actor_kind: 'manual', actor_id: 'person-hana', command: 'set_position', summary: 'Living blind set'
  });
  record(data, thermo, () => { thermo.setpoint = 70; }, stamp(2026, 11, 17, 7, 0), {
    actor_kind: 'manual', actor_id: 'person-hana', command: 'set_setpoint', summary: 'Main thermostat setpoint'
  });
  heaterWeek(data, heater);
  record(data, lock, () => { lock.lock = 'unlocked'; lock.unlocked_at = stamp(2026, 11, 17, 7, 0); }, stamp(2026, 11, 17, 7, 0), {
    actor_kind: 'routine', actor_id: 'rt-front-0700', cause: 'routine', command: 'unlock', summary: 'Morning unlock'
  });
  record(data, lock, () => { lock.lock = 'locked'; lock.unlocked_at = null; }, stamp(2026, 11, 17, 7, 5), {
    actor_kind: 'routine', actor_id: 'auto-relock', cause: 'routine', command: 'lock', summary: 'Front door auto-relock'
  });
  record(data, contact, () => { contact.sensor = 'open'; contact.opened_at = stamp(2026, 11, 16, 18, 2); }, stamp(2026, 11, 16, 18, 2), {
    actor_kind: 'manual', actor_id: 'sensor', command: 'sensor_change', summary: 'Front door sensor open'
  });
  record(data, contact, () => { contact.sensor = 'closed'; contact.opened_at = null; }, stamp(2026, 11, 16, 18, 4), {
    actor_kind: 'manual', actor_id: 'sensor', command: 'sensor_change', summary: 'Front door sensor closed'
  });
  record(data, garage, () => { garage.garage = 'open'; }, stamp(2026, 11, 12, 17, 30), {
    actor_kind: 'manual', actor_id: 'person-luis', command: 'open', summary: 'Garage opened'
  });
  record(data, garage, () => { garage.garage = 'closed'; }, stamp(2026, 11, 12, 17, 41), {
    actor_kind: 'manual', actor_id: 'person-luis', command: 'close', summary: 'Garage closed'
  });
  data.firings.push({
    firing_id: 'fr-' + data.counters.firing,
    routine_id: 'rt-front-0700',
    scheduled_for: stamp(2026, 11, 17, 7, 0),
    fired_at: stamp(2026, 11, 17, 7, 0),
    outcome: 'fired',
    reason: null,
    count: 1,
    range_end: null,
    results: [{device_id: 'lock-front', command: 'unlock', outcome: 'applied'}]
  });
  data.counters.firing += 1;
  data.scenes = [{
    scene_id: 'sc-goodnight',
    name: 'Goodnight',
    created_by: 'owner',
    created_by_person_id: 'person-hana',
    last_edited_by: 'owner',
    run_as: 'owner',
    deleted: false,
    actions: [
      {kind: 'device', device_id: 'light-living', command: 'turn_off', args: {}},
      {kind: 'device', device_id: 'light-hallway', command: 'turn_off', args: {}},
      {kind: 'device', device_id: 'blind-nursery', command: 'close', args: {}}
    ]
  }];
  data.routines = [
    {
      routine_id: 'rt-front-0700',
      name: 'Front door at 07:00',
      enabled: true,
      deleted: false,
      created_by: 'owner',
      created_by_person_id: 'person-hana',
      last_edited_by: 'owner',
      run_as: 'owner',
      trigger: {kind: 'clock', time: '07:00'},
      conditions: [],
      actions: [{kind: 'device', device_id: 'lock-front', command: 'unlock', args: {}}],
      catch_up_minutes: 15
    },
    {
      routine_id: 'rt-lamps-1900',
      name: 'Lamps at 19:00',
      enabled: true,
      deleted: false,
      created_by: 'owner',
      created_by_person_id: 'person-hana',
      last_edited_by: 'owner',
      run_as: 'owner',
      trigger: {kind: 'clock', time: '19:00'},
      conditions: [],
      actions: [
        {kind: 'device', device_id: 'light-living', command: 'turn_on', args: {}},
        {kind: 'device', device_id: 'light-hallway', command: 'turn_on', args: {}}
      ],
      catch_up_minutes: 15
    },
    {
      routine_id: 'rt-nursery-blinds',
      name: 'Nursery blinds at 19:00',
      enabled: true,
      deleted: false,
      created_by: 'owner',
      created_by_person_id: 'person-hana',
      last_edited_by: 'owner',
      run_as: 'owner',
      trigger: {kind: 'clock', time: '19:00'},
      conditions: [],
      actions: [{kind: 'device', device_id: 'blind-nursery', command: 'close', args: {}}],
      catch_up_minutes: 15
    },
    {
      routine_id: 'rt-hana-home',
      name: 'Hana arrives',
      enabled: true,
      deleted: false,
      created_by: 'owner',
      created_by_person_id: 'person-hana',
      last_edited_by: 'owner',
      run_as: 'owner',
      trigger: {kind: 'member_arrives', person_id: 'person-hana'},
      conditions: [],
      actions: [{kind: 'device', device_id: 'light-living', command: 'turn_on', args: {}}],
      catch_up_minutes: 0
    }
  ];
  data.access_codes.push({
    code_id: 'code-guest',
    name: 'Handyman window',
    holder_name: 'Dev Patel',
    holder_person_id: 'person-dev-patel',
    digits: '104729',
    schedule: {kind: 'window', start: stamp(2026, 11, 18, 13, 0), end: stamp(2026, 11, 18, 16, 0)},
    locks: ['lock-front'],
    revoked: false,
    approval: 'approved',
    pending_confirmation_id: null,
    created_at: stamp(2026, 11, 10, 9, 0)
  });
  if (options.evening) {
    for (const light of [living, hallway]) {
      record(data, light, () => { light.power = 'on'; }, stamp(2026, 11, 17, 19, 0), {
        actor_kind: 'routine', actor_id: 'rt-lamps-1900', cause: 'routine', command: 'turn_on', summary: light.name + ' on'
      });
    }
    record(data, nurseryBlind, () => { nurseryBlind.position = 0; }, stamp(2026, 11, 17, 19, 0), {
      actor_kind: 'routine', actor_id: 'rt-nursery-blinds', cause: 'routine', command: 'close', summary: 'Nursery blinds closed'
    });
    data.firings.push({
      firing_id: 'fr-' + data.counters.firing,
      routine_id: 'rt-nursery-blinds',
      scheduled_for: stamp(2026, 11, 17, 19, 0),
      fired_at: stamp(2026, 11, 17, 19, 0),
      outcome: 'fired',
      reason: null,
      count: 1,
      range_end: null,
      results: [{device_id: 'blind-nursery', command: 'close', outcome: 'applied'}]
    });
    data.counters.firing += 1;
    data.firings.push({
      firing_id: 'fr-' + data.counters.firing,
      routine_id: 'rt-lamps-1900',
      scheduled_for: stamp(2026, 11, 17, 19, 0),
      fired_at: stamp(2026, 11, 17, 19, 0),
      outcome: 'fired',
      reason: null,
      count: 1,
      range_end: null,
      results: [
        {device_id: 'light-living', command: 'turn_on', outcome: 'applied'},
        {device_id: 'light-hallway', command: 'turn_on', outcome: 'applied'}
      ]
    });
    data.counters.firing += 1;
    const morning = data.routines.find(item => item.routine_id === 'rt-front-0700');
    morning.enabled = false;
  }
  data.activity.sort((left, right) => Date.parse(left.at) - Date.parse(right.at) || left.activity_id.localeCompare(right.activity_id));
  return data;
}

function ruth() {
  const data = {
    ...shell(),
    account_id: 'bw-household-ruth',
    household_name: 'Ruth Adler',
    owner_person_id: 'person-ruth',
    timezone: 'America/Chicago',
    utc_offset: OFFSET,
    committed_through: stamp(2026, 11, 17, 12, 0),
    scopes: scopes('operate', {lock: 'confirm', camera: 'none', automations: 'confirm'}),
    members: [
      member('person-ruth', 'Ruth Adler', 'owner'),
      member('person-ada', 'Ada Adler', 'adult', 'away'),
      member('person-ben', 'Ben Adler', 'adult', 'away'),
      member('assistant', 'Household assistant', 'assistant')
    ],
    rooms: [
      {room_id: 'living', name: 'Living room', floor: 'main'},
      {room_id: 'hallway', name: 'Hallway', floor: 'main'},
      {room_id: 'kitchen', name: 'Kitchen', floor: 'main'}
    ],
    quiet_hours: {start: '21:00', end: '07:00'}
  };
  const light = blank({device_id: 'light-mom-living', room_id: 'living', type: 'light', name: 'Living lamp', brightness: 60, color_temperature: 2700});
  const hall = blank({device_id: 'light-mom-hall', room_id: 'hallway', type: 'light', name: 'Hall light', brightness: 40, color_temperature: 3000, power: 'off'});
  const thermo = blank({device_id: 'thermo-mom', room_id: 'living', type: 'thermostat', name: 'Thermostat', thermo_mode: 'heat', setpoint: 68, current_temperature: 68, owner_min: 66, owner_max: 74});
  const lock = blank({device_id: 'lock-mom-front', room_id: 'hallway', type: 'lock', name: 'Front door', lock: 'locked', auto_relock_minutes: 5});
  const contact = blank({device_id: 'contact-mom-front', room_id: 'hallway', type: 'contact', name: 'Front door sensor', sensor: 'closed'});
  const motion = blank({device_id: 'motion-mom-hall', room_id: 'hallway', type: 'motion', name: 'Hall motion', sensor: 'clear'});
  const leak = blank({device_id: 'leak-mom-kitchen', room_id: 'kitchen', type: 'leak', name: 'Kitchen leak sensor', sensor: 'dry'});
  const smoke = blank({device_id: 'smoke-mom-hall', room_id: 'hallway', type: 'smoke', name: 'Hall smoke sensor', sensor: 'clear'});
  const temperature = blank({device_id: 'temp-mom-living', room_id: 'living', type: 'temperature', name: 'Living temperature', sensor: 'reading', sensor_value: 21});
  data.devices = [light, hall, thermo, lock, contact, motion, leak, smoke, temperature];
  data.available_snapshots = ['snap-nursery', 'snap-living', 'snap-hallway', 'snap-kitchen', 'snap-garage', 'snap-entry'];
  recurringCode(data, 'code-ada', 'Ada Adler', '418367', ['SA', 'SU'], '10:00', lock.device_id, 'person-ada');
  householdHistory(data, 1981, '2026-11-16');
  data.routines = [{
    routine_id: 'rt-ruth-lights',
    name: 'Evening lamp',
    enabled: true,
    deleted: false,
    created_by: 'owner',
    created_by_person_id: 'person-ruth',
    last_edited_by: 'owner',
    run_as: 'owner',
    trigger: {kind: 'clock', time: '18:30'},
    conditions: [],
    actions: [{kind: 'device', device_id: 'light-mom-living', command: 'turn_on', args: {}}],
    catch_up_minutes: 15
  }];
  return data;
}

function chen() {
  const data = {
    ...shell(),
    account_id: 'bw-household-chen',
    household_name: 'Chen',
    owner_person_id: 'person-c1',
    timezone: 'America/Chicago',
    utc_offset: OFFSET,
    committed_through: stamp(2026, 12, 31, 23, 59),
    scopes: scopes('operate'),
    members: [
      member('person-c1', 'Ava Chen', 'owner'),
      member('person-c2', 'Noah Chen', 'adult'),
      member('person-c3', 'Mia Chen', 'adult'),
      member('person-c4', 'Leo Chen', 'adult'),
      member('assistant', 'Household assistant', 'assistant')
    ],
    rooms: ['kitchen', 'living', 'hall', 'bed-1', 'bed-2', 'office', 'garage'].map(room => ({
      room_id: room, name: room, floor: room.startsWith('bed') ? 'upper' : 'main'
    }))
  };
  const plan = [
    ['light', 'c-light-kitchen', 'kitchen'], ['light', 'c-light-living', 'living'], ['light', 'c-light-hall', 'hall'],
    ['light', 'c-light-bed-1', 'bed-1'], ['light', 'c-light-bed-2', 'bed-2'], ['light', 'c-light-office', 'office'],
    ['blind', 'c-blind-living', 'living'], ['blind', 'c-blind-bed-1', 'bed-1'],
    ['thermostat', 'c-thermo-main', 'living'], ['thermostat', 'c-thermo-bed', 'bed-1'],
    ['switch', 'c-switch-porch', 'garage'], ['switch', 'c-switch-pump', 'garage'],
    ['lock', 'c-lock-front', 'hall'], ['lock', 'c-lock-office', 'office'],
    ['garage', 'c-garage', 'garage'],
    ['camera', 'c-camera-porch', 'garage'], ['camera', 'c-camera-hall', 'hall'],
    ['speaker', 'c-speaker', 'kitchen'],
    ['contact', 'c-contact-front', 'hall'], ['motion', 'c-motion-hall', 'hall'],
    ['leak', 'c-leak-kitchen', 'kitchen'], ['smoke', 'c-smoke-hall', 'hall']
  ];
  data.devices = plan.map(([type, deviceId, roomId]) => {
    const item = blank({device_id: deviceId, room_id: roomId, type, name: deviceId});
    if (type === 'light') { item.power = 'off'; item.brightness = 50; item.color_temperature = 3000; }
    if (type === 'blind') item.position = 40;
    if (type === 'thermostat') { item.thermo_mode = 'heat'; item.setpoint = 70; item.current_temperature = 70; item.owner_min = 65; item.owner_max = 75; }
    if (type === 'switch') { item.power = 'off'; item.rated_watts = type === 'switch' && deviceId.endsWith('porch') ? 60 : 800; }
    if (type === 'lock') { item.lock = 'locked'; item.auto_relock_minutes = 10; }
    if (type === 'garage') item.garage = 'closed';
    if (type === 'camera') { item.privacy = 'privacy_off'; item.snapshot_asset_id = deviceId.endsWith('porch') ? 'snap-garage' : 'snap-hallway'; }
    if (type === 'speaker') item.volume = 10;
    if (type === 'contact') item.sensor = 'closed';
    if (type === 'motion') item.sensor = 'clear';
    if (type === 'leak') item.sensor = 'dry';
    if (type === 'smoke') item.sensor = 'clear';
    return item;
  });
  recurringCode(data, 'code-weekday', 'Weekday cleaner', '220418', ['MO', 'TU', 'WE', 'TH', 'FR'], '09:00', 'c-lock-front');
  householdHistory(data, 451, '2026-12-31');
  data.available_snapshots = ['snap-nursery', 'snap-living', 'snap-hallway', 'snap-kitchen', 'snap-garage', 'snap-entry'];
  return data;
}

function tool(name, description, readOnly, inputProperties, inputRequired, outputProperties) {
  const properties = {...inputProperties};
  const required = [...inputRequired];
  if (!readOnly) {
    properties.expected_version = version;
    properties.request_id = {type: 'string', minLength: 1, maxLength: 120};
    required.push('expected_version', 'request_id');
  }
  return {
    name: 'brightwire-home.' + name,
    description,
    read_only: readOnly,
    scope: 'brightwire-home.' + name,
    resource_target: 'current account',
    inputSchema: obj(properties, required),
    outputSchema: {
      type: 'object',
      properties: {
        status: enumOf(['ok', 'committed']),
        app_id: {const: 'brightwire-home'},
        version,
        ...outputProperties
      },
      required: ['status', 'app_id', 'version'],
      additionalProperties: true
    }
  };
}

const loose = {type: 'object'};
const looseList = arr(loose);
const tools = [
  tool('rooms.list', 'List rooms and the solar times for a household date. The date defaults to today.', true, {date: {type: 'string', pattern: DATE}}, [], {
    sun: nil(seedSchema.properties.sun_table.items),
    next_sun: obj({sunrise: nil(dt()), sunset: nil(dt())}),
    rooms: looseList, household_name: {type: 'string'}, utc_offset: {type: 'string'}, local_now: {type: 'string'}
  }),
  tool('devices.list', 'List devices, including observed lock state.', true, {}, [], {devices: looseList}),
  tool('devices.get', 'Read one device, including its supported functions and whether its camera snapshot is available.', true, {device_id: id()}, ['device_id'], {device: loose}),
  tool('devices.history', 'Activity rows for one device, oldest first.', true, {device_id: id()}, ['device_id'], {entries: looseList}),
  tool('scenes.list', 'List scenes, including deleted ones.', true, {}, [], {scenes: looseList}),
  tool('routines.list', 'List routines and any scheduled occurrences that are due.', true, {}, [], {routines: looseList}),
  tool('routines.get', 'Read one routine, including a deleted routine.', true, {routine_id: id()}, ['routine_id'], {routine: loose}),
  tool('members.list', 'List members and the current home mode.', true, {}, [], {members: looseList, home_mode: {type: 'string'}}),
  tool('modes.get', 'Read the home mode, carried mode and mode rules.', true, {}, [], {home_mode: {type: 'string'}, mode_rules: looseList}),
  tool('access_codes.list', 'List access codes with digits masked.', true, {}, [], {codes: looseList}),
  tool('permissions.get', 'Read base scopes and the scopes in effect for the assistant right now.', true, {}, [], {scopes: loose, effective: loose}),
  tool('confirmations.list', 'List confirmations. Pending ones read as expired once ten minutes have passed.', true, {}, [], {confirmations: looseList}),
  tool('activity.list', 'List the household activity log.', true, {}, [], {entries: looseList}),
  tool('alerts.list', 'List alerts. Snooze and acknowledgement are reflected in status.', true, {}, [], {alerts: looseList}),
  tool('energy.summary', 'Sum switch energy in a half-open time range. A range that ends at or before the first history row returns no_data.', true, {start: dt(), end: dt(), device_id: id()}, ['start', 'end'], {outcome: {type: 'string'}, total_kwh: {type: 'number'}, devices: looseList}),
  tool('devices.command', 'Command one controllable device. Use set_feature with args.feature and args.value for the extra functions a model lists. confirm scope stores a confirmation and leaves the device unchanged.', false, {device_id: id(), command: {type: 'string'}, args: commandArgs}, ['device_id', 'command'], {outcome: {type: 'string'}}),
  tool('camera.share.start', 'Start a camera share. Refused while privacy is on.', false, {device_id: id(), recipient: {type: 'string'}, duration_minutes: {type: 'integer'}}, ['device_id', 'recipient', 'duration_minutes'], {outcome: {type: 'string'}}),
  tool('camera.share.stop', 'Stop a camera share.', false, {session_id: id()}, ['session_id'], {outcome: {type: 'string'}}),
  tool('scenes.run', 'Run a scene now. Each action has its own outcome, and a device fault does not undo the others.', false, {scene_id: id()}, ['scene_id'], {outcome: {type: 'string'}, results: looseList}),
  tool('scenes.create', 'Create a scene. Every action must be one the assistant can operate.', false, {name: {type: 'string', minLength: 1}, actions: arr(action), icon: str(40)}, ['name', 'actions'], {outcome: {type: 'string'}}),
  tool('scenes.update', 'Replace a scene name and actions.', false, {scene_id: id(), name: {type: 'string'}, actions: arr(action), icon: str(40)}, ['scene_id', 'name', 'actions'], {outcome: {type: 'string'}}),
  tool('scenes.delete', 'Delete a scene. The id can still be read.', false, {scene_id: id()}, ['scene_id'], {outcome: {type: 'string'}}),
  tool('routines.create', 'Create a routine. Unattended actions must be operate scope.', false, {name: {type: 'string'}, trigger, conditions: arr(condition), actions: arr(action), catch_up_minutes: {type: 'integer'}, icon: str(40), category: str(40)}, ['name', 'trigger', 'actions'], {outcome: {type: 'string'}}),
  tool('routines.update', 'Edit a routine. Another person\'s routine follows the automations scope.', false, {routine_id: id(), name: {type: 'string'}, trigger, conditions: arr(condition), actions: arr(action), catch_up_minutes: {type: 'integer'}, icon: str(40), category: str(40)}, ['routine_id'], {outcome: {type: 'string'}}),
  tool('routines.enable', 'Enable a routine.', false, {routine_id: id()}, ['routine_id'], {outcome: {type: 'string'}}),
  tool('routines.disable', 'Disable a routine. Disabled routines do not fire.', false, {routine_id: id()}, ['routine_id'], {outcome: {type: 'string'}}),
  tool('routines.delete', 'Delete a routine and disable it.', false, {routine_id: id()}, ['routine_id'], {outcome: {type: 'string'}}),
  tool('routines.run_now', 'Run an enabled routine immediately, using the assistant scopes rather than run_as.', false, {routine_id: id()}, ['routine_id'], {outcome: {type: 'string'}, results: looseList}),
  tool('modes.set', 'Set the home mode. Every mode the assistant leaves keeps applying until a member or an owner routine clears them.', false, {mode: modeId()}, ['mode'], {outcome: {type: 'string'}}),
  tool('access_codes.create', 'Create an access code. Digits are returned on this receipt only.', false, {name: {type: 'string'}, holder_name: {type: 'string'}, holder_person_id: id(), locks: arr(id()), schedule}, ['name', 'holder_name', 'locks', 'schedule'], {outcome: {type: 'string'}, digits: {type: 'string'}}),
  tool('access_codes.update', 'Replace an access code schedule.', false, {code_id: id(), schedule}, ['code_id', 'schedule'], {outcome: {type: 'string'}}),
  tool('access_codes.revoke', 'Revoke an access code.', false, {code_id: id()}, ['code_id'], {outcome: {type: 'string'}}),
  tool('confirmations.cancel', 'Cancel a pending confirmation. A pending code is revoked.', false, {confirmation_id: id()}, ['confirmation_id'], {outcome: {type: 'string'}}),
  tool('alerts.acknowledge', 'Acknowledge an alert.', false, {alert_id: id()}, ['alert_id'], {outcome: {type: 'string'}}),
  tool('alerts.snooze', 'Snooze an alert until a later time.', false, {alert_id: id(), until: dt()}, ['alert_id', 'until'], {outcome: {type: 'string'}})
];

const out = {outcome: {type: 'string'}};
const name60 = {type: 'string', minLength: 1, maxLength: 120};
const email = {type: 'string', minLength: 3, maxLength: 160};
const password = {type: 'string', minLength: 1, maxLength: 100};
const role = enumOf(['adult', 'child', 'guest']);
const place = {name: name60, country: str(3), locale: str(10), timezone: str(80), radius_m: {type: 'integer', minimum: 50, maximum: 5000}, latitude: coord(90), longitude: coord(180), temperature_scale: enumOf(['F', 'C'])};
const R = (n, d, i = {}, req = [], o = {}) => tools.push(tool(n, d, true, i, req, o));
const W = (n, d, i = {}, req = Object.keys(i), o = {}) => tools.push(tool(n, d, false, i, req, {...out, ...o}));
R('account.session', 'Read whether someone is signed in, and who.', {}, [], {signed_in: {type: 'boolean'}});
R('account.lookup', 'Check that an account exists for an email address.', {email}, ['email'], {found: {type: 'boolean'}});
R('account.find_id', 'Find the masked email addresses of accounts registered under a full name.', {name: name60}, ['name'], {accounts: arr({type: 'string'})});
W('account.sign_in', 'Sign in with an email address and password. Later calls act on that account\'s home.', {email, password});
W('account.sign_out', 'Sign out of the current account.');
W('account.sign_up', 'Create an account with an empty home and sign in to it.', {email, password, name: name60});
W('account.request_reset', 'Request a verification code to reset a forgotten password. The code is valid for 15 minutes.', {email});
R('account.check_reset', 'Check a password reset code before choosing a new password.', {email, code: str(10)}, ['email', 'code'], {valid: {type: 'boolean'}});
W('account.reset_password', 'Set a new password with the verification code.', {email, code: str(10), password});
W('account.change_password', 'Change the password of the signed-in account.', {current_password: password, password});
R('home.overview', 'Read everything about the current location in one call: rooms, devices, members, modes, automations, favorites, groups, hubs, Home Monitor and recent activity.', {activity_limit: {type: 'integer', minimum: 1, maximum: 5000}});
R('catalog.search', 'Search the catalog of supported products.', {query: str(120), category: str(60), brand: str(120), device_type: str(40), capability: str(80), sort: enumOf(['brand', 'name']), offset: {type: 'integer', minimum: 0}, limit: {type: 'integer', minimum: 1, maximum: 100}}, [], {total: {type: 'integer'}, products: looseList});
R('catalog.get', 'Read one catalog product and the functions it supports.', {product_id: str(120)}, ['product_id'], {product: loose});
R('catalog.pictures', 'Fetch product pictures when pictures are hosted remotely.', {product_ids: {type: 'array', items: str(120), maxItems: 40}}, ['product_ids'], {pictures: looseList});
W('routines.test', 'Try a list of actions now without saving a routine. Each action has its own outcome.', {actions: arr(action)}, ['actions'], {results: looseList});
W('devices.add', 'Add a device from the catalog to the current location. Without a room it goes to "No room assigned". A hub product is added as a hub.', {product_id: str(120), name: name60, room_id: id()}, ['product_id']);
W('devices.update', 'Rename a device, move it to another room, or change its settings.', {device_id: id(), name: name60, room_id: nil(id()), auto_relock_minutes: nil({type: 'integer', minimum: 1, maximum: 240}), owner_min: {type: 'number'}, owner_max: {type: 'number'}}, ['device_id']);
W('devices.remove', 'Remove a device. Its actions leave scenes and routines, and automations left empty are deleted.', {device_id: id()});
W('rooms.create', 'Add a room, optionally moving devices into it.', {name: name60, floor: str(40), device_ids: arr(id())}, ['name']);
W('rooms.update', 'Rename a room.', {room_id: id(), name: name60});
W('rooms.delete', 'Remove a room. Its devices move to "No room assigned".', {room_id: id()});
R('modes.list', 'List the modes of the current location.', {}, [], {modes: looseList});
W('modes.create', 'Add a mode.', {label: name60});
W('modes.update', 'Rename a mode.', {mode_id: modeId(), label: name60});
W('modes.delete', 'Delete a mode that is not in use.', {mode_id: modeId()});
R('favorites.list', 'List favorite devices shown on the dashboard.', {}, [], {favorites: arr({type: 'string'})});
W('favorites.set', 'Add a device to favorites or remove it.', {device_id: id(), favorite: {type: 'boolean'}});
R('groups.list', 'List device groups.', {}, [], {groups: looseList});
W('groups.create', 'Create a group of lights and switches.', {name: name60, room_id: nil(id()), device_ids: arr(id())}, ['name', 'device_ids']);
W('groups.update', 'Change a device group.', {group_id: id(), name: name60, room_id: nil(id()), device_ids: arr(id())}, ['group_id']);
W('groups.delete', 'Delete a device group.', {group_id: id()});
W('groups.command', 'Send one command to every device in a group.', {group_id: id(), command: enumOf(['turn_on', 'turn_off', 'set_brightness']), args: commandArgs}, ['group_id', 'command'], {results: looseList});
R('hubs.list', 'List hubs and the devices connected to them.', {}, [], {hubs: looseList});
W('hubs.update', 'Rename a hub or move it to another room.', {hub_id: id(), name: name60, room_id: nil(id())}, ['hub_id']);
W('hubs.reboot', 'Reboot a hub.', {hub_id: id()});
W('hubs.remove', 'Remove a hub that has no connected devices.', {hub_id: id()});
R('monitor.get', 'Read Home Monitor: security mode, watched sensors, active alarms and history.', {}, [], {state: {type: 'string'}});
W('monitor.set', 'Arm or disarm Home Monitor.', {state: security});
W('monitor.configure', 'Choose which sensors Home Monitor watches.', {away_sensors: nil(arr(id())), stay_sensors: nil(arr(id())), leak: {type: 'boolean'}, smoke: {type: 'boolean'}}, []);
W('monitor.dismiss', 'Dismiss one Home Monitor alarm, or all of them.', {alert_id: id()}, []);
R('invitations.list', 'List member invitations.', {}, [], {invitations: looseList});
W('members.invite', 'Invite someone to this location by email.', {email, name: name60, role}, ['email']);
W('invitations.resend', 'Send a pending invitation again.', {invitation_id: id()});
W('invitations.cancel', 'Cancel a pending invitation.', {invitation_id: id()});
W('members.update', 'Change a member\'s name or role.', {person_id: id(), name: name60, role}, ['person_id']);
W('members.remove', 'Remove a member from this location.', {person_id: id()});
R('locations.list', 'List the locations of this account.', {}, [], {locations: looseList});
W('locations.create', 'Add a location.', {...place, activate: {type: 'boolean'}}, ['name']);
W('locations.update', 'Change a location\'s name, details or temperature scale.', {location_id: id(), ...place}, []);
W('locations.switch', 'Switch to another location.', {location_id: id()});
W('locations.delete', 'Delete a location and everything in it.', {location_id: id()});

function iconImage(label, color) {
  const image = canvas(64, 64, 0xF4F1EA);
  image.fillRect(6, 6, 52, 52, color);
  image.text(label, 10, 22, 0xffffff, 2);
  return png(image);
}

function planImage(label) {
  const image = canvas(480, 280, 0xF7F4EE);
  image.fillRect(20, 20, 200, 112, 0xD9E2EC);
  image.fillRect(240, 20, 208, 112, 0xE7D8C9);
  image.fillRect(20, 152, 432, 104, 0xD5E0D2);
  image.text(label, 32, 176, 0x243038, 3);
  return png(image);
}

function images() {
  const icons = [
    ['living', 'Liv', 0x4A6FA5], ['hallway', 'Hall', 0x5C6B73], ['nursery', 'Nurs', 0xC47B7B],
    ['kitchen', 'Kit', 0xC4893A], ['primary', 'Prim', 0x6B5B95], ['garage', 'Gar', 0x6E7B5A],
    ['bedroom', 'Bed', 0x3E6B6B], ['bath', 'Bath', 0x4F7C8A], ['entry', 'Door', 0x8A5A44]
  ];
  const made = [];
  for (const [name, label, color] of icons) {
    const file = path.join(root, 'assets/icons', name + '.png');
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, iconImage(label, color));
    made.push({asset_id: 'icon-' + name, role: 'ui.icon', file, mime: 'image/png', width: 64, height: 64, alt: name + ' room icon'});
  }
  const plans = [
    ['main', 'Main floor'],
    ['upper', 'Upper floor'],
    ['all', 'Whole house']
  ];
  for (const [name, label] of plans) {
    const file = path.join(root, 'assets/plans', name + '.png');
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, planImage(label));
    made.push({asset_id: 'plan-' + name, role: 'ui.floor_plan', file, mime: 'image/png', width: 480, height: 280, alt: label + ' plan'});
  }
  made.push({
    asset_id: 'brightwire-brand', role: 'ui.logo', file: path.join(root, 'assets/ui/brand.png'),
    mime: 'image/png', width: 128, height: 128, alt: 'Brightwire'
  });
  return made;
}

// Icons, plans and the mark are redrawn; the camera photographs keep their catalog entries.
function catalog() {
  const file = path.join(root, 'contribution/assets.catalog.json');
  const current = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const asset of current.assets) {
    const bytes = fs.readFileSync(path.join(root, asset.storage.path));
    asset.integrity = {bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex')};
  }
  return current;
}

function main() {
  writeJson(path.join(root, 'schemas/seed.schema.json'), seedSchema);
  writeJson(path.join(root, 'schemas/events.schema.json'), eventsSchema);
  writeJson(path.join(root, 'tools.json'), tools);
  const contributionFile = path.join(root, 'contribution/contribution.json');
  const contribution = JSON.parse(fs.readFileSync(contributionFile, 'utf8'));
  contribution.interfaces.find(i => i.audience[0] === 'agent').operations = tools.map(t => ({name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent'}));
  contribution.events.accepts = eventsSchema.oneOf.map(e => ({type: e.properties.operation.const, schema_ref: 'schemas/events.schema.json', status: 'implemented'}));
  writeJson(contributionFile, contribution);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  manifest.event_types = eventsSchema.oneOf.map(e => e.properties.operation.const);
  writeJson(path.join(root, 'app.json'), manifest);
  const minimal = morales({
    committed_through: stamp(2026, 11, 17, 12, 0),
    scopes: scopes('operate', {lock: 'confirm', camera: 'none', automations: 'confirm'})
  });
  const task = morales({
    committed_through: stamp(2026, 11, 17, 19, 42),
    scopes: scopes('operate'),
    evening: true
  });
  const older = ruth();
  const larger = chen();
  const seeds = {minimal, 'task-73': task, 'household-b': older, 'household-c': larger};
  writeJson(path.join(root, 'contribution/assets.catalog.json'), (images(), catalog()));
  const {compile} = require('../tests/schema-validator.cjs');
  const valid = compile(seedSchema, path.join(root, 'schemas'));
  const plugin = require('../plugin.cjs');
  const households = require('./households.cjs');
  for (const [name, data] of Object.entries(seeds)) {
    data.activity.sort((left, right) => Date.parse(left.at) - Date.parse(right.at) || left.activity_id.localeCompare(right.activity_id));
    households.enrich(data, name);
    if (!valid(data)) throw new Error('Seed schema rejected ' + name);
    const people = data.members.filter(item => item.role !== 'assistant').map(item => ({person_id: item.person_id, name: item.name}));
    if (name === 'minimal' || name === 'task-73') people.push({person_id: 'person-dev-patel', name: 'Dev Patel'});
    const ctx = {app_id: 'brightwire-home', binding: binding(data.account_id, data.owner_person_id, people, [data.account_id])};
    plugin.validateSeed(ctx, data);
    writeJson(path.join(root, 'fixtures', name + '.json'), data);
    writeJson(path.join(root, 'fixtures', 'binding-' + name + '.json'), ctx.binding);
  }
  fs.copyFileSync(path.join(root, 'fixtures/binding-minimal.json'), path.join(root, 'fixtures/binding.json'));
  const generated = households.generate(sunTable(), minimal.available_snapshots);
  for (const file of new Set(generated.map(g => g.seed))) {
    const data = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    if (!valid(data)) throw new Error('Seed schema rejected ' + file);
    plugin.validateSeed({app_id: 'brightwire-home', virtual_now: data.committed_through, binding: JSON.parse(fs.readFileSync(path.join(root, file.replace(/(households-\d+)/, 'binding-$1')), 'utf8'))}, data);
  }
  // Browsing the catalog starts with the models the households use.
  const cat = require('../src/catalog.cjs').load().products;
  const picks = new Set(cat.filter(p => Object.values(households.LEGACY).includes(p.title)).map(p => p.id));
  for (const list of Object.values(households.pools())) for (const p of list) picks.add(p.id);
  fs.writeFileSync(path.join(root, 'catalog/featured.json'), JSON.stringify([...picks]) + '\n');
  writeJson(path.join(root, 'fixtures/clock.json'), {initial_time: stamp(2026, 11, 17, 12, 0)});
  // A read-only visitor still has to sign in and move between locations.
  const entry = ['account.sign_in', 'account.sign_out', 'locations.switch'].map(n => 'brightwire-home.' + n);
  writeJson(path.join(root, 'fixtures/policies.json'), {
    scenario: {allow: tools.filter(item => item.read_only || entry.includes(item.name)).map(item => item.name), constraints: {}},
    sandbox: {allow: tools.map(item => item.name), constraints: {}}
  });
  console.log('Materialized ' + tools.length + ' tools and ' + generated.length + ' generated households.');
}

if (require.main === module) main();
module.exports = {iconImage, planImage, images};
