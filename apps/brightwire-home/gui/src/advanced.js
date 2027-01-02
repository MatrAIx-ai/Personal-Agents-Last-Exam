import {el, box, span, p, btn, icon, iconBtn, link, fill, input, select, field, slider, radios, formDialog, confirmDialog, primary, secondary, copy, csv, count, toast, unavailable, dialog, actions, notice} from './ui.js';
import {state, device, room, here, realRooms, roomDevices, roomName, roomOptions, dateText, deviceEvents, controls, buildAction, unitText, fromF, sensorF, has, thermoModes, scenes, routines, modeLabel, SECURITY, actionText, actionTitle, triggerText, conditionText, summaryLine, TRIGGER_ICONS, nameOf, cap, words, byName, TYPE_NAMES, owner} from './household.js';
import {glyph, picture} from './pictures.js';
import {addDevice} from './catalog.js';
import {editDevice, removeDevice, createGroup, removeGroup, groupPower, groupOn, openGroup, addRoom, renameRoom, removeRoom, addMode, renameMode, removeMode, setMode, manageModes, addLocation, editLocation, removeLocation, switchLocation} from './manage.js';
import {badge, runScene, runRoutine, flip, removeAuto, whenText} from './scenes.js';

export const RAIL = [
  ['locations', 'Locations', 'pin', '/advanced/locations'],
  ['hubs', 'Hubs', 'hub', '/advanced/hubs'],
  ['devices', 'Devices', 'light', '/advanced/devices'],
  ['scenes', 'Scenes', 'scenes', '/advanced/scenes'],
  ['rules', 'Rules', 'rules', '/advanced/rules'],
  ['apps', 'Installed Apps', 'layers', '/advanced/apps'],
  ['web', 'My Brightwire', 'grid', '/home']
];

// A stable identifier in the same shape as the ones the App reports.
function fakeId(seed) {
  let h = 2166136261, out = '';
  for (let i = 0; out.length < 32; i++) { for (const ch of seed + i) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); out += (h >>> 0).toString(16).padStart(8, '0'); }
  return [out.slice(0, 8), out.slice(8, 12), '4' + out.slice(13, 16), 'a' + out.slice(17, 20), out.slice(20, 32)].join('-');
}
const locId = () => here().location_id;
const locLink = () => link('/advanced/locations/' + encodeURIComponent(locId()), here().name);
const devLink = id => (device(id) ? link('/advanced/devices/' + encodeURIComponent(id), nameOf(id)) : nameOf(id));
const copyBtn = (v, what) => iconBtn('copy', 'Copy ' + what, () => copy(v), {class: 'icon-btn tool'});
const editBtn = (what, fn) => iconBtn('edit', 'Edit ' + what, fn, {class: 'icon-btn tool'});
const delBtn = (what, fn) => iconBtn('trash', 'Delete ' + what, fn, {class: 'icon-btn tool del'});
const addBtn = (label, fn) => (typeof fn === 'string' ? link(fn, [icon('plus'), label], {class: 'adv-btn'}) : btn([icon('plus'), label], fn, {class: 'adv-btn'}));
const idCell = (v, what) => box('cell', span('id', v), copyBtn(v, what));
const nameCell = (label, ...tools) => box('cell', span('grow', label), tools);
const view = (title, ...node) => ({title, node});
const head = (title, ...tools) => box('adv-head', el('h1', {}, title), box('row', tools));
const crumbs = (label, href, name) => el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, link(href, label), icon('chevron'), span('', name));
const sectionHead = (title, ...tools) => box('adv-head sub', el('h2', {}, title), box('row', tools));
const fact = (label, value, tool, info) => box('fact', box('fact-label', label, info ? iconBtn('info', info, () => notice(label, info), {class: 'icon-btn info'}) : null), box('fact-value', span('', value ?? '—'), tool));

// ---------- table with search, sorting, paging and download
const memory = {};
function table(key, {label, noun = label, columns, rows, size = 25, tools, filters, empty = 'No ' + (noun || label).toLowerCase() + ' found', sort = [0, 1], rowAttrs, below, search = true}) {
  const m = (memory[key] = memory[key] || {q: '', sort: sort[0], dir: sort[1], page: 0, size});
  const val = (c, r) => (c.value ? c.value(r) : '') ?? '';
  const body = el('tbody'), thead = el('thead'), foot = box('pager');
  const visible = () => {
    const term = m.q.toLowerCase();
    const c = columns[m.sort];
    return rows.filter(r => !term || columns.some(col => String(val(col, r)).toLowerCase().includes(term)))
      .sort((a, b) => { const x = val(c, a), y = val(c, b); return m.dir * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en', {numeric: true, sensitivity: 'base'})); });
  };
  function draw() {
    const all = visible(), pages = Math.max(1, Math.ceil(all.length / m.size));
    m.page = Math.min(m.page, pages - 1);
    fill(thead, el('tr', {}, columns.map((c, i) => el('th', {scope: 'col', 'aria-sort': i === m.sort ? (m.dir > 0 ? 'ascending' : 'descending') : null, class: c.cls},
      c.value ? btn([c.title, icon(i === m.sort ? (m.dir > 0 ? 'up' : 'down') : 'sort')], () => { m.dir = m.sort === i ? -m.dir : 1; m.sort = i; draw(); }, {'data-sort': c.title}) : c.title))));
    const slice = all.slice(m.page * m.size, (m.page + 1) * m.size);
    fill(body, slice.length ? slice.map(r => el('tr', rowAttrs ? rowAttrs(r) : {}, columns.map(c => el('td', {class: c.cls}, c.cell ? c.cell(r) : String(val(c, r)))))) : el('tr', {class: 'blank'}, el('td', {colspan: columns.length}, empty)));
    const from = all.length ? m.page * m.size + 1 : 0, to = Math.min(all.length, (m.page + 1) * m.size);
    const sizes = [...new Set([10, 25, 50, 100, size])].sort((a, b) => a - b);
    const nums = [];
    for (let i = Math.max(0, m.page - 2); i < Math.min(pages, Math.max(0, m.page - 2) + 5); i++) nums.push(i);
    fill(foot, box('row', span('muted', 'Show'), select(sizes.map(n => [String(n), n + ' rows']), String(m.size), {'aria-label': 'Rows per page', onchange: e => { m.size = Number(e.target.value); m.page = 0; draw(); }}), span('muted', (all.length > m.size ? from + '–' + to : all.length) + ' of ' + all.length)),
      box('row pages', iconBtn('back', 'Previous page', () => { m.page--; draw(); }, {disabled: m.page === 0}), nums.map(i => btn(String(i + 1), () => { m.page = i; draw(); }, {class: i === m.page ? 'on' : '', 'aria-label': 'Page ' + (i + 1)})), iconBtn('chevron', 'Next page', () => { m.page++; draw(); }, {disabled: m.page >= pages - 1})));
  }
  const dl = iconBtn('download', 'Download ' + noun, () => { const cols = columns.filter(c => c.value); csv(noun.toLowerCase().replace(/\s+/g, '-') + '.csv', cols.map(c => c.title), visible().map(r => cols.map(c => (c.text ? c.text(r) : val(c, r))))); }, {class: 'adv-round'});
  draw();
  return box('adv-table',
    box('toolbar', search ? box('adv-search', input({type: 'search', placeholder: 'Search ' + noun, 'aria-label': 'Search ' + noun, value: m.q, 'data-key': 'q-' + key, oninput: e => { m.q = e.target.value; m.page = 0; draw(); }}), icon('search')) : span(''), box('row', filters, tools, dl)),
    box('scroll', el('table', {'aria-label': label}, thead, body)), foot, below);
}
const when = (title, get) => ({title, value: r => Date.parse(get(r)) || 0, text: r => dateText(get(r)), cell: r => dateText(get(r)) || '—'});
const locFilter = () => select([['all', 'All Locations'], ...state.locations.map(l => [l.location_id, l.name])], state.locations.length > 1 ? locId() : 'all', {class: 'adv-select', 'aria-label': 'Location', onchange: e => { if (e.target.value !== 'all') switchLocation(e.target.value); }});

// ---------- events
function events(key, entries, scoped) {
  const rows = entries.flatMap(deviceEvents);
  const cols = [
    {...when('Time', r => r.at), cell: r => btn(dateText(r.at), () => eventDialog(r), {class: 'linkish'})},
    {title: 'Device Label', value: r => r.label, cell: r => (r.gone ? r.label : devLink(r.device_id))},
    {title: 'Device Name', value: r => r.name, cls: 'clip'},
    {title: 'Location', value: () => here().name},
    {title: 'Component', value: () => 'main'},
    {title: 'Component Label', value: () => 'main'},
    {title: 'Capability', value: r => r.capability},
    {title: 'Attribute', value: r => r.attribute},
    {title: 'Value', value: r => (typeof r.value === 'string' ? '"' + r.value + '"' : String(r.value)), cell: r => box('cell', span('grow clip', typeof r.value === 'string' ? '"' + r.value + '"' : String(r.value)), copyBtn(JSON.stringify({time: r.at, device: r.label, capability: r.capability, attribute: r.attribute, value: r.value}), 'event'))}
  ];
  const more = !scoped && state.activity.length < state.activity_total && state.activity.length < 5000;
  return table(key, {label: 'Events', columns: cols, rows, size: 10, sort: [0, -1], empty: 'No events found',
    tools: scoped ? null : [btn('Load More', () => state.more(Math.min(5000, state.activity.length + 200)), {class: 'adv-btn', disabled: !more}), btn('Load All', () => state.more(5000), {class: 'adv-btn', disabled: !more})]});
}
function eventDialog(r) {
  const dlg = dialog('Event', [box('modal-body', el('dl', {class: 'facts'}, [['Time', dateText(r.at)], ['Device', r.label], ['Device name', r.name], ['Location', here().name], ['Component', 'main'], ['Capability', r.capability], ['Attribute', r.attribute], ['Value', String(r.value)]].map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))), actions(primary('Close', () => dlg.close()))], {cls: 'narrow'});
}
function withJump(sections, ...top) {
  return box('with-jump', box('jump-main', el('span', {id: 'top'}), top, sections.filter(Boolean).map(([id, title, ...body]) => el('section', {id, class: 'adv-section', 'aria-label': title}, body))),
    el('aside', {class: 'jump', 'aria-label': 'Jump To Section'}, el('strong', {}, 'Jump To Section'), el('ul', {}, [['top', 'Top'], ...sections.filter(Boolean)].map(([id, title]) => el('li', {}, link('#' + id, title))))));
}

// ---------- devices
const execOf = d => (d.hub_id ? 'Local' : 'Cloud');
const battery = d => d.features?.find(f => f.feature === 'battery')?.value;
const hubOf = d => state.hubs.find(h => h.hub_id === d.hub_id);
const roomOf = d => (room(d.room_id) && !room(d.room_id).unassigned ? room(d.room_id).name : '');
function devicesPage(id) {
  if (id) return devicePage(id);
  const params = new URLSearchParams(location.search);
  const only = params.get('room') || '';
  const rows = state.devices.filter(d => !only || d.room_id === only);
  const filter = select([['', 'All Rooms'], ...state.rooms.slice().sort(byName).map(r => [r.room_id, r.name])], room(only) ? only : '', {class: 'adv-select', 'aria-label': 'Room', onchange: e => state.go('/advanced/devices' + (e.target.value ? '?room=' + encodeURIComponent(e.target.value) : ''), true)});
  return view('Devices', head('Devices', addBtn('Add Device', () => addDevice({room: room(only) && !room(only).unassigned ? only : ''})), addBtn('Create Device Group', () => createGroup())),
    table('devices', {label: 'Devices', rows, filters: [locFilter(), filter], empty: 'No devices found', rowAttrs: d => ({'data-device-id': d.device_id}), columns: [
      {title: 'Device Label', value: d => d.name, cell: d => nameCell(devLink(d.device_id), editBtn(d.name, () => editDevice(d)), delBtn(d.name, () => removeDevice(d))), cls: 'strong'},
      {title: 'Device ID', value: d => d.uuid, cell: d => idCell(d.uuid, 'ID of ' + d.name)},
      {title: 'Location', value: () => here().name, cell: locLink},
      {title: 'Hub', value: d => hubOf(d)?.name || '', cell: d => (hubOf(d) ? link('/advanced/hubs/' + hubOf(d).hub_id, hubOf(d).name) : '')},
      {title: 'Room', value: roomOf},
      {title: 'Type', value: d => d.protocol || 'VIRTUAL'},
      {title: 'Exec', value: execOf},
      {title: 'Battery', value: d => (battery(d) != null ? battery(d) + '%' : '')},
      {title: 'Status', value: d => (d.online ? 'ONLINE' : 'OFFLINE')},
      when('Last Updated', d => d.last_updated)]}),
    state.groups.length ? el('section', {class: 'adv-section', id: 'groups'}, sectionHead('Device Groups'), table('groups', {label: 'Device Groups', noun: 'Groups', rows: state.groups, size: 10, columns: [
      {title: 'Group Name', value: g => g.name, cls: 'strong', cell: g => nameCell(btn(g.name, () => openGroup(g.group_id), {class: 'linkish'}), editBtn(g.name, () => createGroup(g)), delBtn(g.name, () => removeGroup(g)))},
      {title: 'Group ID', value: g => fakeId(locId() + g.group_id), cell: g => idCell(fakeId(locId() + g.group_id), 'group ID')},
      {title: 'Location', value: () => here().name, cell: locLink},
      {title: 'Room', value: g => (g.room_id ? roomName(g.room_id) : '')},
      {title: 'Devices', value: g => g.device_ids.length},
      {title: 'State', value: g => (groupOn(g) ? 'on' : 'off')},
      {title: 'Control', cell: g => btn(groupOn(g) ? 'Turn off' : 'Turn on', () => groupPower(g), {class: 'outline'})}]})) : null);
}
function attributes(d) {
  const s = d.observed, out = [];
  const add = (capability, attribute, value) => { if (value !== null && value !== undefined) out.push({capability, attribute, value}); };
  add('switch', 'switch', s.power);
  if (d.type === 'light' && has(d, 'switchLevel')) add('switchLevel', 'level', s.brightness);
  if (d.type === 'light' && has(d, 'colorTemperature')) add('colorTemperature', 'colorTemperature', s.color_temperature);
  if (d.type === 'blind') { add('windowShade', 'windowShade', s.position === 0 ? 'closed' : s.position === 100 ? 'open' : 'partially open'); if (has(d, 'windowShadeLevel', 'switchLevel')) add('windowShadeLevel', 'shadeLevel', s.position); }
  if (d.type === 'thermostat') { add('temperatureMeasurement', 'temperature', fromF(d.current_temperature)); add('thermostatMode', 'thermostatMode', s.thermo_mode); add(s.thermo_mode === 'cool' ? 'thermostatCoolingSetpoint' : 'thermostatHeatingSetpoint', s.thermo_mode === 'cool' ? 'coolingSetpoint' : 'heatingSetpoint', fromF(s.setpoint)); }
  add('lock', 'lock', s.lock);
  add('doorControl', 'door', s.garage);
  if (d.type === 'camera') add('switch', 'switch', s.privacy === 'privacy_on' ? 'off' : 'on');
  if (d.type === 'speaker' && has(d, 'audioVolume')) add('audioVolume', 'volume', s.volume);
  if (d.type === 'contact') add('contactSensor', 'contact', s.sensor);
  if (d.type === 'motion') add('motionSensor', 'motion', s.sensor === 'detected' ? 'active' : 'inactive');
  if (d.type === 'leak') add('waterSensor', 'water', s.sensor);
  if (d.type === 'smoke') add('smokeDetector', 'smoke', s.sensor === 'alarm' ? 'detected' : 'clear');
  if (d.type === 'temperature') add('temperatureMeasurement', 'temperature', fromF(sensorF(s.sensor_value)));
  const names = {switch: 'switch', switchLevel: 'level', audioVolume: 'volume', audioMute: 'mute', mediaPlayback: 'playbackStatus', temperatureMeasurement: 'temperature', relativeHumidityMeasurement: 'humidity', powerMeter: 'power', energyMeter: 'energy', motionSensor: 'motion', colorControl: 'color', illuminanceMeasurement: 'illuminance', accelerationSensor: 'acceleration', contactSensor: 'contact'};
  for (const f of d.features || []) if (f.value !== '' && f.value !== null) add(f.feature, names[f.feature] || (/OperatingState$/.test(f.feature) ? 'machineState' : f.feature), f.unit === '°F' ? fromF(f.value) : f.value);
  return out;
}
function commandRows(d) {
  const send = (c, v) => { const a = buildAction(d, c, v); return {device_id: a.device_id, command: a.command, args: a.args}; };
  const rows = [{capability: 'refresh', command: 'refresh', run: async () => { await state.refresh(); toast('Refreshed'); }}];
  for (const c of controls(d)) {
    if (c.kind === 'choice') {
      if (c.options[0].api === c.options[1]?.api) rows.push({capability: c.capability, command: c.options[0].api, run: () => { const r = radios(c.label, c.options.map(o => [o.value, o.text]), c.current); formDialog(c.options[0].api, r, () => state.save('devices.command', send(c, r.value), 'Command sent'), {ok: 'Send', cls: 'narrow'}); }});
      else for (const o of c.options) rows.push({capability: c.capability, command: o.api || o.value, run: () => state.write('devices.command', send(c, o.value), 'Command sent')});
    } else rows.push({capability: c.capability, command: c.api, run: () => {
      let v = c.current;
      const ed = c.kind === 'range' ? slider({label: c.label, min: c.min, max: c.max, step: c.step, value: v, format: x => unitText(x, c.unit), oninput: x => { v = x; }, onchange: x => { v = x; }})
        : field(c.label, input({type: c.kind === 'color' ? 'color' : 'text', value: v, maxlength: 240, oninput: e => { v = e.target.value; }}));
      formDialog(c.api, ed, () => { if (v === '') throw new Error('Enter a value.'); return state.save('devices.command', send(c, v), 'Command sent'); }, {ok: 'Send', cls: 'narrow'});
    }});
  }
  return rows;
}
function devicePage(id) {
  const d = device(id);
  if (!d) return null;
  const h = hubOf(d);
  const used = [...scenes(), ...routines()].filter(a => a.actions.some(x => x.device_id === id) || a.trigger?.device_id === id || (a.conditions || []).some(c => c.device_id === id));
  return view(d.name, withJump([
    ['summary', 'Summary', sectionHead('Summary', addBtn('Add Device', () => addDevice()), btn('Delete Device', () => removeDevice(d, () => state.go('/advanced/devices', true)), {class: 'adv-btn danger'})),
      box('facts-grid',
        fact('Device Label', d.name, editBtn('device label', () => editDevice(d))),
        fact('Device Name', d.product_title || TYPE_NAMES[d.type]),
        fact('Device ID', d.uuid, copyBtn(d.uuid, 'device ID'), 'The unique identifier of this device.'),
        fact('Location', locLink()),
        fact('Room', roomOf(d) || 'No room assigned', editBtn('room', () => editDevice(d))),
        fact('Manufacturer', d.brand || '—'),
        fact('Model', d.model_code || d.model || '—'),
        fact('Type', d.protocol || 'VIRTUAL'),
        fact('Execution', execOf(d)),
        fact('Hub', h ? link('/advanced/hubs/' + h.hub_id, h.name) : '—'),
        fact('Status', d.online ? 'ONLINE' : 'OFFLINE'),
        fact('Category', TYPE_NAMES[d.type]),
        fact('Created', dateText(d.added_at) || '—'),
        fact('Last Updated', dateText(d.last_updated) || '—'),
        fact('Controls', link('/devices/' + encodeURIComponent(id), 'Open in My Brightwire')))],
    ['attributes', 'Attributes', sectionHead('Attributes'), table('attrs', {label: 'Attributes', rows: attributes(d), size: 25, columns: [{title: 'Component', value: () => 'main'}, {title: 'Capability', value: r => r.capability}, {title: 'Attribute', value: r => r.attribute}, {title: 'Value', value: r => String(r.value)}]})],
    ['commands', 'Commands', sectionHead('Commands'), table('cmds', {label: 'Commands', rows: commandRows(d), size: 25, columns: [{title: 'Component', value: () => 'main'}, {title: 'Capability', value: r => r.capability}, {title: 'Command', value: r => r.command, cell: r => btn(r.command, r.run, {class: 'outline'})}]})],
    used.length && ['used', 'Used By', sectionHead('Used By'), table('used', {label: 'Used By', noun: 'Automations', rows: used, size: 10, columns: [{title: 'Name', value: a => a.name, cell: a => link(autoUrl(a), a.name)}, {title: 'Type', value: a => (a.scene_id ? 'Scene' : 'Rule')}]})],
    ['events', 'Events', sectionHead('Events'), events('devevents', state.history || [], true)]
  ], crumbs('Devices', '/advanced/devices', d.name), box('adv-head', box('row', d.picture ? picture(d, 'pic head-pic', true) : null, el('h1', {}, d.name)))));
}

// ---------- locations
function locationsPage(id) {
  if (!id) return view('Locations', head('Locations', addBtn('Add Location', () => addLocation(n => state.go('/advanced/locations/' + n)))),
    table('locations', {label: 'Locations', rows: state.locations, columns: [
      {title: 'Name', value: l => l.name, cls: 'strong', cell: l => nameCell(btn(l.name, () => switchLocation(l.location_id, '/advanced/locations/' + encodeURIComponent(l.location_id)), {class: 'linkish'}), editBtn(l.name, () => editLocation(l)), state.locations.length > 1 ? delBtn(l.name, () => removeLocation(l)) : null)},
      {title: 'Location ID', value: l => l.uuid, cell: l => idCell(l.uuid, 'location ID')},
      {title: 'Latitude, Longitude', value: l => (l.latitude != null ? l.latitude + ', ' + l.longitude : '')},
      {title: 'Country Code', value: l => l.country},
      {title: 'Time Zone', value: l => l.timezone},
      {title: 'Devices', value: l => l.device_count},
      {title: 'Rooms', value: l => l.room_count},
      when('Modified', l => l.modified_at), when('Created', l => l.created_at)]}));
  const l = id === 'current' ? here() : state.locations.find(x => x.location_id === id);
  if (!l) return null;
  if (!l.active) { switchLocation(l.location_id); return view(l.name, p('', 'Loading…')); }
  const assigned = state.devices.filter(roomOf).length;
  const unit = (v, t) => el('label', {class: 'check inline'}, el('input', {type: 'radio', name: 'scale', checked: l.temperature_scale === v, onchange: () => state.write('locations.update', {temperature_scale: v})}), t);
  return view(l.name, withJump([
    ['summary', 'Summary', sectionHead('Summary', addBtn('Add Location', () => addLocation(n => state.go('/advanced/locations/' + n)))),
      box('facts-grid',
        fact('Location Name', l.name, editBtn('location name', () => editLocation(l, 'name')), 'The name everyone in this location sees.'),
        fact('Location ID', l.uuid, copyBtn(l.uuid, 'location ID'), 'The unique identifier of this location.'),
        fact('Owner', l.owner, null, 'The account that created this location.'),
        fact('Latitude, Longitude', l.latitude != null ? l.latitude + ', ' + l.longitude : '—', editBtn('coordinates', () => editLocation(l, 'place'))),
        fact('Region Radius', l.radius_m, editBtn('region radius', () => editLocation(l, 'radius'))),
        fact('Country Code', l.country), fact('Locale', l.locale), fact('Time Zone ID', l.timezone),
        fact('Modified', dateText(l.modified_at) || '—'), fact('Created', dateText(l.created_at) || '—'),
        fact('Devices Count', link('/advanced/devices', l.device_count + ' (' + (assigned === l.device_count ? 'all' : assigned) + ' assigned to a room)')),
        fact('Rooms Count', link('#rooms', String(l.room_count))),
        box('fact', box('fact-label', 'Temperature Scale'), box('row', unit('F', 'F°'), unit('C', 'C°'))),
        box('fact', el('label', {class: 'fact-label', for: 'current-mode'}, 'Current Mode'), select(state.modes.map(m => [m.mode_id, m.label]), state.home_mode, {id: 'current-mode', class: 'adv-select', onchange: e => setMode(e.target.value)}), btn([icon('edit'), 'Manage Modes'], manageModes, {class: 'outline'})))],
    ['modes', 'Modes', sectionHead('Modes', addBtn('Add Mode', () => addMode())), table('modes', {label: 'Modes', rows: state.modes, size: 10, columns: [
      {title: 'Label', value: m => m.label, cls: 'strong', cell: m => nameCell(m.label, editBtn(m.label, () => renameMode(m)), delBtn(m.label, () => removeMode(m)))},
      {title: 'Name', value: m => cap(m.mode_id)},
      {title: 'ID', value: m => m.uuid, cell: m => idCell(m.uuid, 'mode ID')}]})],
    ['rooms', 'Rooms', sectionHead('Rooms', addBtn('Add Room', () => addRoom())), table('rooms', {label: 'Rooms', rows: realRooms(), size: 10, columns: [
      {title: 'Name', value: r => r.name, cls: 'strong', cell: r => nameCell(r.name, editBtn(r.name, () => renameRoom(r)), delBtn(r.name, () => removeRoom(r)))},
      {title: 'Room ID', value: r => r.uuid, cell: r => idCell(r.uuid, 'room ID')},
      {title: 'Devices', value: r => roomDevices(r.room_id).length, cell: r => link('/advanced/devices?room=' + encodeURIComponent(r.room_id), String(roomDevices(r.room_id).length))},
      when('Modified', r => r.modified_at || l.modified_at), when('Created', r => r.created_at || l.created_at)]})],
    ['events', 'Events', sectionHead('Events'), events('events', state.activity)]
  ], crumbs('Locations', '/advanced/locations', l.name), head(l.name)));
}

// ---------- hubs
const DRIVERS = {light: 'Switch', switch: 'Switch', lock: 'Lock', contact: 'Contact', motion: 'Motion Sensor', leak: 'Water Leak Sensor', smoke: 'Smoke Detector', temperature: 'Thing Module', thermostat: 'Thermostat', blind: 'Window Treatment', garage: 'Garage Door Opener', appliance: 'Thing Module', monitor: 'Sensor'};
const driverOf = d => ({ZIGBEE: 'Zigbee ', ZWAVE: 'Z-Wave ', MATTER: 'Matter '}[d.protocol] || '') + (d.capabilities?.includes('alarm') && d.type === 'appliance' ? 'Siren' : DRIVERS[d.type] || 'Thing Module');
function hubsPage(id) {
  const add = addBtn('Add Hub', () => addDevice({category: 'hubs'}));
  const edit = h => { const n = input({value: h.name, maxlength: 60}), r = select(roomOptions(), h.room_id || ''); formDialog('Edit hub', [field('Hub name', n), field('Room', r)], () => { if (!n.value.trim()) throw new Error('Enter a hub name.'); return state.save('hubs.update', {hub_id: h.hub_id, name: n.value.trim(), room_id: r.value || null}, 'Hub updated'); }, {cls: 'narrow'}); };
  const del = h => confirmDialog('Remove ' + h.name + '?', 'This hub will be removed from ' + here().name + '.', 'Remove', async () => { const o = await state.save('hubs.remove', {hub_id: h.hub_id}, 'Hub removed'); if (o.outcome === 'applied') state.go('/advanced/hubs', true); });
  if (!id) return view('Hubs', head('Hubs', add), table('hubs', {label: 'Hubs', rows: state.hubs, filters: locFilter(), empty: 'No hubs in this location', columns: [
    {title: 'Hub Name', value: h => h.name, cls: 'strong', cell: h => nameCell(link('/advanced/hubs/' + h.hub_id, h.name), editBtn(h.name, () => edit(h)), delBtn(h.name, () => del(h)))},
    {title: 'Hub ID', value: h => h.uuid, cell: h => idCell(h.uuid, 'hub ID')},
    {title: 'Location', value: () => here().name, cell: locLink},
    {title: 'Hardware', value: h => h.product_title},
    {title: 'Firmware Version', value: h => h.firmware},
    {title: 'Devices', value: h => h.device_ids.length},
    {title: 'Status', value: h => h.status.toUpperCase()}]}));
  const h = state.hubs.find(x => x.hub_id === id);
  if (!h) return null;
  const kids = h.device_ids.map(device).filter(Boolean);
  const drivers = [...new Set(kids.map(driverOf))].map(name => ({name, n: kids.filter(d => driverOf(d) === name).length, id: fakeId('driver' + name)}));
  const hex = h.uuid.replace(/-/g, '').toUpperCase();
  const serial = 'D0' + hex.slice(0, 14), mac = hex.slice(14, 26).match(/../g).join(':'), ip = '192.168.1.' + (20 + (parseInt(hex.slice(26, 28), 16) % 200));
  return view(h.name, withJump([
    ['summary', 'Summary', sectionHead('Summary', btn('Reboot Hub', () => confirmDialog('Reboot ' + h.name + '?', 'Connected devices will be unavailable for a minute or two.', 'Reboot', () => state.save('hubs.reboot', {hub_id: h.hub_id}, 'Hub rebooted'), false), {class: 'adv-btn'}), btn('Remove Hub', () => del(h), {class: 'adv-btn danger'})),
      box('facts-grid', fact('Hub Name', h.name, editBtn('hub name', () => edit(h))), fact('Hub ID', h.uuid, copyBtn(h.uuid, 'hub ID')), fact('Serial Number', serial, copyBtn(serial, 'serial number')), fact('Location', locLink()), fact('Room', h.room_id ? roomName(h.room_id) : '—', editBtn('hub room', () => edit(h))),
        fact('Firmware Version', h.firmware, copyBtn(h.firmware, 'firmware version')), fact('MAC Address', mac, copyBtn(mac, 'MAC address')), fact('Local IP Address', ip, copyBtn(ip, 'IP address')), fact('Hardware Type', h.hardware), fact('Model', h.product_title),
        fact('Status', h.status.toUpperCase()), fact('Added', dateText(h.added_at)), fact('Last Reboot', dateText(h.last_reboot_at) || 'Never'))],
    ['radios', 'Characteristics', sectionHead('Characteristics'), box('facts-grid', h.protocols.map(x => fact(x + ' Radio', h.status === 'online' ? 'Functional' : 'Unavailable')), fact('Connected Devices', String(kids.length)), fact('Driver Count Limit', 'OK'))],
    ['connected', 'Connected Devices', sectionHead('Connected Devices'), table('hubdevs', {label: 'Connected Devices', noun: 'Devices', rows: kids, size: 10, columns: [{title: 'Device Label', value: d => d.name, cell: d => devLink(d.device_id)}, {title: 'Room', value: roomOf}, {title: 'Type', value: d => d.protocol}, {title: 'Driver', value: driverOf}, {title: 'Status', value: d => (d.online ? 'ONLINE' : 'OFFLINE')}]})],
    ['channels', 'Driver Channels', sectionHead('Driver Channels'), table('channels', {label: 'Driver Channels', noun: 'Channels', rows: [{name: 'Brightwire Drivers', id: fakeId('channel')}], size: 10, columns: [{title: 'Channel Name', value: c => c.name, cell: c => btn(c.name, () => unavailable('The driver sharing portal'), {class: 'linkish'})}, {title: 'Channel ID', value: c => c.id, cell: c => idCell(c.id, 'channel ID')}]})],
    ['drivers', 'Installed Drivers', sectionHead('Installed Drivers'), table('drivers', {label: 'Installed Drivers', noun: 'Drivers', rows: drivers, size: 10, empty: 'No drivers installed', columns: [{title: 'Driver Name', value: x => x.name}, {title: 'Version', value: () => h.firmware}, {title: 'Devices', value: x => x.n}, {title: 'Driver ID', value: x => x.id, cell: x => idCell(x.id, 'driver ID')}]})]
  ], crumbs('Hubs', '/advanced/hubs', h.name), box('adv-head', box('row', h.picture ? picture(h, 'pic head-pic', true) : null, el('h1', {}, h.name)))));
}

// ---------- scenes and rules
const autoUrl = a => (a.scene_id ? '/advanced/scenes/' : '/advanced/rules/') + encodeURIComponent(a.scene_id || a.routine_id);
const autoEdit = a => (a.scene_id ? '/automations/scene/' : '/automations/routine/') + encodeURIComponent(a.scene_id || a.routine_id) + '?from=advanced';
const autoId = a => fakeId(locId() + (a.scene_id || a.routine_id));
const autoExec = a => { const ds = a.actions.filter(x => x.kind === 'device').map(x => device(x.device_id)); return ds.length && ds.length === a.actions.length && ds.every(d => d?.hub_id) ? 'Local' : 'Cloud'; };
const block = (kind, title, lead, rows) => box('rule-block', lead, box('grow', el('small', {}, kind), el('h3', {}, title), rows ? el('table', {class: 'mini'}, el('thead', {}, el('tr', {}, Object.keys(rows).map(k => el('th', {}, k)))), el('tbody', {}, el('tr', {}, Object.values(rows).map(v => el('td', {}, String(v)))))) : null));
const actionBlock = a => {
  const d = device(a.device_id);
  if (!d) return block({set_mode: 'Change mode', set_security: 'Change security', notify: 'Notification', run_scene: 'Run scene'}[a.kind] || 'Command', actionTitle(a), icon(TRIGGER_ICONS[a.kind]), {Action: actionText(a)});
  return block('Run command', devLink(d.device_id), glyph(d), {Component: 'main', Command: a.command.replace(/_(\w)/g, (m, c) => c.toUpperCase()), Arguments: Object.values(a.args || {}).join(', ') || '—', Result: actionText(a)});
};
const condBlock = c => { const d = device(c.device_id), [a, b] = c.kind in {clock: 1, sunrise: 1, sunset: 1, sensor: 1, member_arrives: 1, member_leaves: 1, manual: 1, mode_changed: 1, security_changed: 1} ? triggerText(c) : conditionText(c); return block(d ? 'Device' : {clock: 'Schedule', sunrise: 'Schedule', sunset: 'Schedule', time_window: 'Time period', days: 'Repeat', member_arrives: 'Presence', member_leaves: 'Presence', member_presence: 'Presence'}[c.kind] || 'Condition', d ? devLink(d.device_id) : a, d ? glyph(d) : icon(TRIGGER_ICONS[c.kind]), b ? {Comparison: 'equals', Value: b} : null); };

function scenesPage(id) {
  const add = addBtn('Add Scene', '/automations/new-scene?from=advanced');
  const run = s => btn([icon('playc'), 'Run Scene'], () => runScene(s), {class: 'outline', 'aria-label': 'Run ' + s.name});
  if (!id) return view('Scenes', head('Scenes', add), table('scenes', {label: 'Scenes', rows: scenes(), filters: locFilter(), empty: 'No scenes in this location', columns: [
    {title: 'Scene Name', value: s => s.name, cls: 'strong', cell: s => nameCell(box('row', badge(s), link(autoUrl(s), s.name)), link(autoEdit(s), icon('edit'), {class: 'icon-btn tool', 'aria-label': 'Edit ' + s.name}), delBtn(s.name, () => removeAuto(s)))},
    {title: 'Scene ID', value: autoId, cell: s => idCell(autoId(s), 'scene ID')},
    {title: 'Location', value: () => here().name, cell: locLink},
    {title: 'Actions', value: s => s.actions.length},
    {title: 'Exec', value: autoExec},
    {title: 'Execute', cell: run}]}));
  const s = scenes().find(x => x.scene_id === id);
  if (!s) return null;
  return view(s.name, withJump([
    ['summary', 'Summary', sectionHead('Summary', link(autoEdit(s), 'Edit Scene', {class: 'adv-btn'}), btn('Delete Scene', () => removeAuto(s, () => state.go('/advanced/scenes', true)), {class: 'adv-btn danger'})),
      box('facts-grid', fact('Scene Name', s.name), fact('Scene ID', autoId(s), copyBtn(autoId(s), 'scene ID')), fact('Location', locLink()), fact('Execution', autoExec(s)), fact('Execute', run(s)))],
    ['actions', 'Actions', sectionHead('Actions'), s.actions.map(actionBlock)]
  ], crumbs('Scenes', '/advanced/scenes', s.name), head(s.name)));
}
function rulesPage(id) {
  const add = addBtn('Add Rule', '/automations/new?from=advanced');
  const status = r => (r.enabled ? 'Enabled' : 'Disabled');
  if (!id) return view('Rules', head('Rules', add), table('rules', {label: 'Rules', rows: routines(), filters: locFilter(), empty: 'No rules in this location', columns: [
    {title: 'Rule Name', value: r => r.name, cls: 'strong', cell: r => nameCell(link(autoUrl(r), r.name), link(autoEdit(r), icon('edit'), {class: 'icon-btn tool', 'aria-label': 'Edit ' + r.name}), delBtn(r.name, () => removeAuto(r)))},
    {title: 'Rule ID', value: autoId, cell: r => idCell(autoId(r), 'rule ID')},
    {title: 'Location', value: () => here().name, cell: locLink},
    {title: 'Trigger', value: whenText, cls: 'clip'},
    {title: 'Source', value: () => 'Routines'},
    {title: 'Exec', value: autoExec},
    {title: 'Status', value: status},
    {title: 'Control', cell: r => btn(r.enabled ? 'Disable' : 'Enable', () => flip(r), {class: 'outline', 'aria-label': (r.enabled ? 'Disable ' : 'Enable ') + r.name})}]}));
  const r = routines().find(x => x.routine_id === id);
  if (!r) return null;
  const runs = (state.firings || []).filter(f => f.routine_id === id);
  return view(r.name, withJump([
    ['summary', 'Summary', sectionHead('Summary', r.enabled ? btn('Run Now', () => runRoutine(r), {class: 'adv-btn'}) : null, btn(r.enabled ? 'Disable' : 'Enable', () => flip(r), {class: 'adv-btn'}), link(autoEdit(r), 'Edit Rule', {class: 'adv-btn'}), btn('Delete Rule', () => removeAuto(r, () => state.go('/advanced/rules', true)), {class: 'adv-btn danger'})),
      box('facts-grid', fact('Rule Name', r.name), fact('Rule ID', autoId(r), copyBtn(autoId(r), 'rule ID')), fact('Location', locLink()), fact('Status', status(r)), fact('Execution', autoExec(r)), fact('Source', 'Routines'), fact('Allowed Delay', r.catch_up_minutes + ' minutes'))],
    ['if', 'If Conditions', sectionHead('If Conditions'), [r.trigger, ...r.conditions].map(condBlock)],
    ['then', 'Then Actions', sectionHead('Then Actions'), r.actions.map(actionBlock)],
    ['runs', 'Execution History', sectionHead('Execution History'), table('runs', {label: 'Execution History', noun: 'Runs', rows: runs, size: 10, sort: [0, -1], empty: 'No recent runs', columns: [when('Time', f => f.fired_at || f.scheduled_for), {title: 'Outcome', value: f => ({fired: 'Executed', missed: 'Missed', conditions_unmet: 'Conditions not met'})[f.outcome]}, {title: 'Actions Completed', value: f => f.results.filter(x => x.outcome === 'applied').length + ' of ' + f.results.length}]})]
  ], crumbs('Rules', '/advanced/rules', r.name), head(r.name)));
}

// ---------- installed apps
function installed() {
  const apps = [{id: 'monitor', name: 'Brightwire Home Monitor', icon: 'shield', href: '/monitor', about: 'Watches your sensors for intrusion, leaks and smoke.', facts: [['Security Mode', state.monitor.label], ['Active Alarms', state.monitor.alarms.length], ['Sensors (Away)', state.monitor.settings.away_sensors.length], ['Sensors (Stay)', state.monitor.settings.stay_sensors.length]]}];
  if (state.devices.some(d => d.type === 'lock')) apps.push({id: 'locks', name: 'Smart Lock Guest Access', icon: 'key', href: '/access', about: 'Gives guests their own codes for your locks.', facts: [['Locks', state.devices.filter(d => d.type === 'lock').length], ['Active Codes', state.codes.filter(c => c.status === 'active' || c.status === 'scheduled').length]]});
  if (state.devices.some(d => d.type === 'switch')) apps.push({id: 'energy', name: 'Brightwire Energy', icon: 'bolt', href: '/energy', about: 'Tracks the energy your plugs and switches use.', facts: [['Metered Devices', state.devices.filter(d => d.type === 'switch').length]]});
  apps.push({id: 'approvals', name: 'Approval Requests', icon: 'check', href: '/confirmations', about: 'Holds sensitive actions until the owner approves them.', facts: [['Approver', owner()?.name || '—'], ['Waiting', state.confirmations.filter(c => c.status === 'pending').length]]});
  return apps.map(a => ({...a, iid: fakeId(locId() + a.id), aid: fakeId('app' + a.id)}));
}
function appsPage(id) {
  const apps = installed();
  if (!id) return view('Installed Apps', head('Installed Apps'), table('apps', {label: 'Installed Apps', rows: apps, filters: locFilter(), columns: [
    {title: 'App Name', value: a => a.name, cls: 'strong', cell: a => box('row', icon(a.icon), link('/advanced/apps/' + a.id, a.name))},
    {title: 'Location', value: () => here().name, cell: locLink},
    {title: 'Installed App ID', value: a => a.iid, cell: a => idCell(a.iid, 'installed app ID')},
    {title: 'App ID', value: a => a.aid, cell: a => idCell(a.aid, 'app ID')},
    {title: 'Type', value: () => 'WEBHOOK_SMART_APP'},
    {title: 'Status', value: () => 'AUTHORIZED'}]}));
  const a = apps.find(x => x.id === id);
  if (!a) return null;
  return view(a.name, crumbs('Installed Apps', '/advanced/apps', a.name), head(a.name, link(a.href, 'Open', {class: 'adv-btn'})), p('muted', a.about), sectionHead('Summary'),
    box('facts-grid', fact('App Name', a.name), fact('Installed App ID', a.iid, copyBtn(a.iid, 'installed app ID')), fact('App ID', a.aid, copyBtn(a.aid, 'app ID')), fact('Location', locLink()), fact('Status', 'AUTHORIZED'), a.facts.map(([k, v]) => fact(k, String(v)))));
}

function welcome() {
  const n = state.locations.reduce((s, l) => s + l.device_count, 0);
  const card = (href, ic, title, text) => link(href, [icon(ic), el('h2', {}, title), p('', text)], {class: 'welcome-card'});
  return view('Home', box('welcome', el('h1', {}, 'Welcome to Brightwire Advanced'), p('', 'You have ' + count(n, 'device') + ' registered in ' + count(state.locations.length, 'location') + '.'),
    box('welcome-grid',
      card('/advanced/locations', 'pin', 'Manage your locations', 'Edit locations, rooms and modes, and search events.'),
      card('/advanced/hubs', 'hub', 'Explore your hubs', 'See hub details, connected devices and drivers.'),
      card('/advanced/devices', 'light', 'Control your devices', 'Add devices, inspect attributes and send commands.'),
      card('/advanced/scenes', 'scenes', 'Run your scenes', 'View and run scenes.'),
      card('/advanced/rules', 'rules', 'Review your rules', 'Inspect what triggers each routine.'),
      card('/advanced/apps', 'layers', 'Installed apps', 'See the services running in your location.'))));
}

export const advancedPages = {home: welcome, locations: locationsPage, hubs: hubsPage, devices: devicesPage, scenes: scenesPage, rules: rulesPage, apps: appsPage};
