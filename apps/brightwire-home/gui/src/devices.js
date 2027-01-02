import {el, box, span, p, btn, icon, iconBtn, fill, toggle, slider, select, input, field, formDialog, confirmDialog, segmented, dayPicker, radios, toast, check, dialog, actions, primary, secondary} from './ui.js';
import {state, device, roomName, has, command, temp, scale, fromF, sensorF, SENSOR_STATES, THERMO, thermoModes, valueText, deviceEvents, dayLabel, dayKey, dateText, clockText, daysText, localStamp, nowMs, nameOf, cap} from './household.js';
import {cameraView, picture} from './pictures.js';
import {editDevice, checklist} from './manage.js';

const card = (label, ...content) => el('section', {class: 'ctl'}, el('h3', {}, label), ...content);
const big = (text, control) => box('ctl-row', span('big', text), control);
const read = (label, text) => card(label, big(text));
const pair = (...b) => box('ctl-buttons', ...b);
const cbtn = (label, fn, on, attrs = {}) => btn(label, fn, {class: 'cbtn' + (on ? ' on' : ''), ...attrs});
const pct = v => v + '%';

function textControl(label, action, send, value = '') {
  const t = input({maxlength: 240, placeholder: 'Enter a message', 'aria-label': label, value});
  return el('form', {class: 'inline-form', oninput: e => e.currentTarget.setAttribute('data-dirty', ''), onsubmit: async e => {
    e.preventDefault();
    const v = t.value.trim();
    if (!v) { toast('Enter a message first.', {kind: 'error'}); return; }
    e.currentTarget.removeAttribute('data-dirty');
    await send(v);
  }}, t, el('button', {type: 'submit', class: 'cbtn'}, action));
}

const SWATCHES = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#30c5d2', '#0a84ff', '#8e5cf7', '#ff4fa3', '#ffb46b', '#ffffff'];
function featureCard(d, f) {
  const set = value => command(d, 'set_feature', {feature: f.feature, value});
  const show = v => valueText(f, v);
  let node;
  switch (f.kind) {
    case 'toggle': node = card(f.label, big(show(f.value), toggle(f.label, f.value === f.values[0], () => set(f.value === f.values[0] ? f.values[1] : f.values[0]), {'data-key': f.feature}))); break;
    case 'range': node = card(f.label, slider({label: f.label, min: f.min, max: f.max, step: f.step || 1, value: f.value, format: show, onchange: set})); break;
    case 'choice':
      node = card(f.label, f.values.length <= 3
        ? pair(f.values.map(v => cbtn(show(v), () => set(v), v === f.value, {'aria-pressed': String(v === f.value)})))
        : select(f.values.map(v => [v, show(v)]), f.value, {'aria-label': f.label, onchange: e => set(e.target.value)}));
      break;
    case 'action': node = card(f.label, pair(f.values.map(v => cbtn(f.values.length === 1 ? f.label : show(v), () => command(d, 'set_feature', {feature: f.feature, value: v}, f.label + ': ' + show(v).toLowerCase()))))); break;
    case 'color': node = card(f.label, box('swatches', SWATCHES.map(c => { const b = btn('', () => set(c), {class: 'swatch' + (c === f.value ? ' on' : ''), 'aria-label': 'Color ' + c}); b.style.background = c; return b; }),
      el('input', {type: 'color', value: f.value, 'aria-label': 'Custom color', onchange: e => set(e.target.value)}))); break;
    case 'text': node = card(f.label, textControl(f.label, 'Play', v => command(d, 'set_feature', {feature: f.feature, value: v}, 'Message sent'))); break;
    default: node = read(f.label, show(f.value) || '—');
  }
  node.dataset.feature = f.feature;
  return node;
}

function coreCards(d) {
  const s = d.observed, c = (name, args) => () => command(d, name, args);
  switch (d.type) {
    case 'light': case 'switch': return [
      card('Power', big(cap(s.power), toggle(d.name + ' power', s.power === 'on', c(s.power === 'on' ? 'turn_off' : 'turn_on'), {'data-key': 'power'}))),
      d.type === 'light' && has(d, 'switchLevel') && card('Dimmer', slider({label: 'Dimmer', min: 1, max: 100, value: s.brightness, format: pct, onchange: v => command(d, 'set_brightness', {brightness: v})})),
      d.type === 'light' && has(d, 'colorTemperature') && card('Color temperature', slider({label: 'Color temperature', min: 2200, max: 6500, step: 100, value: s.color_temperature || 2700, format: v => v + ' K', onchange: v => command(d, 'set_color_temperature', {color_temperature: v})})),
      d.type === 'switch' && !d.capabilities && read('Power usage', (s.power === 'on' ? d.rated_watts : 0) + ' W')];
    case 'blind': return [
      card('Window shade', big(s.position === 0 ? 'Closed' : s.position === 100 ? 'Open' : 'Partially open'), pair(cbtn('Open', c('open'), s.position === 100), cbtn('Close', c('close'), s.position === 0))),
      has(d, 'windowShadeLevel', 'switchLevel') && card('Shade level', slider({label: 'Shade level', min: 0, max: 100, value: s.position, format: pct, onchange: v => command(d, 'set_position', {position: v})}))];
    case 'lock': return [
      card('Lock', big(cap(s.lock), icon(s.lock === 'locked' ? 'lock' : 'unlock', 'large')), pair(cbtn('Lock', c('lock'), s.lock === 'locked', {'data-action': 'lock'}), cbtn('Unlock', c('unlock'), s.lock === 'unlocked', {'data-action': 'unlock'})),
        d.auto_relock_minutes ? p('muted small', 'Locks automatically after ' + d.auto_relock_minutes + ' min') : null)];
    case 'garage': return [card('Garage door', big(d.fault === 'obstructed' ? 'Obstructed' : cap(s.garage), icon('garage', 'large')), pair(cbtn('Open', c('open'), s.garage === 'open'), cbtn('Close', c('close'), s.garage === 'closed')))];
    case 'thermostat': {
      const lo = Math.max(40, d.owner_min ?? 40), hi = Math.min(95, d.owner_max ?? 95);
      const stepBy = n => c('set_setpoint', {setpoint: Math.min(hi, Math.max(lo, Math.round(s.setpoint) + n))});
      return [
        read('Temperature', temp(d.current_temperature)),
        card('Thermostat mode', pair(thermoModes(d).map(m => cbtn(THERMO[m], c('set_mode', {mode: m}), s.thermo_mode === m, {'aria-pressed': String(s.thermo_mode === m)})))),
        s.thermo_mode !== 'off' && card(s.thermo_mode === 'cool' ? 'Cooling setpoint' : 'Heating setpoint',
          box('stepper', iconBtn('minus', 'Lower temperature', stepBy(-1), {class: 'round', disabled: s.setpoint <= lo, 'data-key': 'lower'}), span('big', temp(s.setpoint)), iconBtn('plus', 'Raise temperature', stepBy(1), {class: 'round', disabled: s.setpoint >= hi, 'data-key': 'raise'})),
          p('muted small center', 'Allowed range ' + fromF(lo) + '–' + temp(hi)))];
    }
    case 'camera': {
      const hidden = s.privacy === 'privacy_on';
      return [card('Privacy mode', big(hidden ? 'On' : 'Off', toggle('Privacy mode', hidden, c('set_privacy', {privacy: hidden ? 'privacy_off' : 'privacy_on'}), {'data-key': 'privacy'})))];
    }
    case 'speaker': return [
      has(d, 'audioVolume') && card('Volume', slider({label: 'Volume', min: 0, max: 100, value: s.volume, format: pct, onchange: v => command(d, 'set_volume', {volume: v})})),
      has(d, 'audioNotification', 'speechSynthesis') && card('Play message', textControl('Announcement', 'Play', v => command(d, 'announce', {text: v}, 'Message played')),
        d.announcements?.length ? p('muted small', 'Last: “' + d.announcements[d.announcements.length - 1].text + '”') : null)];
    case 'temperature': return [read('Temperature', temp(sensorF(s.sensor_value)))];
    case 'contact': return [read('Contact sensor', SENSOR_STATES.contact[s.sensor])];
    case 'motion': return [read('Motion sensor', SENSOR_STATES.motion[s.sensor])];
    case 'leak': return [read('Water sensor', SENSOR_STATES.leak[s.sensor])];
    case 'smoke': return [read('Smoke detector', SENSOR_STATES.smoke[s.sensor])];
    default: return [];
  }
}

function cameraPanel(d) {
  if (!d.online) return box('camera off', icon('camera'), p('', 'Camera is offline'));
  if (d.observed.privacy === 'privacy_on') return box('camera off', icon('eyeoff'), p('', 'Privacy mode is on'), p('small', 'Turn off privacy mode to see the camera.'));
  const src = cameraView(d);
  if (!src || d.snapshot_status === 'asset_missing') return box('camera off', icon('camera'), p('', 'No picture available'));
  return box('camera', el('img', {src, alt: 'View from ' + d.name, width: 640, height: 360}), span('live', 'Live'));
}
function shareCard(d) {
  const live = (d.sessions || []).filter(x => x.status === 'active');
  const hidden = d.observed.privacy === 'privacy_on';
  return card('Share camera',
    live.map(x => box('mini-row', span('', 'Shared until ' + dateText(localStamp(Date.parse(x.started_at) + x.duration_minutes * 60000), 'time')), btn('Stop', () => state.write('camera.share.stop', {session_id: x.session_id}, 'Sharing stopped'), {class: 'cbtn small', 'data-action': 'stop-share'}))),
    hidden ? p('muted small', 'Turn off privacy mode to share this camera.') : pair(cbtn([icon('share'), 'Share'], () => {
      const to = input({type: 'email', maxlength: 200});
      const len = select([['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour'], ['240', '4 hours'], ['1440', '24 hours']], '60');
      formDialog('Share ' + d.name, [field('Share with', to, 'Email address of the person who can watch'), field('For how long', len)], () => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.value.trim())) throw new Error('Enter a valid email address.');
        return state.save('camera.share.start', {device_id: d.device_id, recipient: to.value.trim(), duration_minutes: Number(len.value)}, 'Camera shared');
      }, {ok: 'Share', cls: 'narrow'});
    })));
}

// ---------- lock codes
export const supportsCodes = d => d.type === 'lock' && has(d, 'lockCodes');
export function scheduleText(s) {
  if (s.kind === 'always') return 'Always';
  if (s.kind === 'recurring') return daysText(s.days) + ', ' + clockText(s.start_time) + ' – ' + clockText(s.end_time);
  return dateText(s.start) + ' – ' + (dayKey(s.start) === dayKey(s.end) ? dateText(s.end, 'time') : dateText(s.end));
}
export const CODE_STATUS = {active: 'Active', scheduled: 'Scheduled', expired: 'Expired', revoked: 'Deleted'};
export const codeStatus = c => (c.approval === 'pending' && c.status === 'scheduled' ? 'Waiting for approval' : CODE_STATUS[c.status]);
export function codeDialog(code, lockId) {
  const s = code?.schedule || {kind: 'window'};
  const startDefault = localStamp(Math.ceil((nowMs() + 60000) / 1800000) * 1800000);
  const endDefault = localStamp(Date.parse(startDefault) + 4 * 3600000);
  const a = s.kind === 'window' && s.start ? localStamp(Date.parse(s.start)) : startDefault;
  const b = s.kind === 'window' && s.end ? localStamp(Date.parse(s.end)) : endDefault;
  const who = input({maxlength: 80, value: code?.holder_name || ''});
  const label = input({maxlength: 80, value: code?.name || '', placeholder: 'Optional'});
  const locks = state.devices.filter(supportsCodes);
  const which = checklist(locks.map(l => [l.device_id, l.name, roomName(l.room_id)]), [lockId || locks[0]?.device_id], 'Locks');
  const sd = input({type: 'date', value: a.slice(0, 10)}), st = input({type: 'time', value: a.slice(11, 16)});
  const ed = input({type: 'date', value: b.slice(0, 10)}), et = input({type: 'time', value: b.slice(11, 16)});
  const days = dayPicker(s.days || ['MO', 'TU', 'WE', 'TH', 'FR']);
  const rs = input({type: 'time', value: s.start_time || '09:00'}), re = input({type: 'time', value: s.end_time || '17:00'});
  const area = box('stack');
  const draw = k => fill(area, k === 'window' ? [box('pair', field('Start date', sd), field('Start time', st)), box('pair', field('End date', ed), field('End time', et))]
    : k === 'recurring' ? [days, box('pair', field('From', rs), field('Until', re))] : p('muted', 'This code works at any time until you delete it.'));
  const kind = segmented('Access', [['window', 'One time'], ['recurring', 'Repeating'], ['always', 'Always']], s.kind, draw);
  draw(s.kind);
  formDialog(code ? 'Edit schedule' : 'Add lock code', [code ? null : [field('Guest name', who), field('Label', label), locks.length > 1 ? which : null], box('field', span('label', 'Access'), kind), area], async () => {
    let schedule = {kind: kind.value};
    if (kind.value === 'window') {
      if (!sd.value || !st.value || !ed.value || !et.value) throw new Error('Enter a start and an end.');
      schedule = {kind: 'window', start: sd.value + 'T' + st.value + ':00' + state.utc_offset, end: ed.value + 'T' + et.value + ':00' + state.utc_offset};
      if (Date.parse(schedule.end) <= Date.parse(schedule.start)) throw new Error('The end must be after the start.');
    }
    if (kind.value === 'recurring') {
      if (!days.value.length) throw new Error('Choose at least one day.');
      if (!rs.value || !re.value) throw new Error('Enter a start and an end time.');
      schedule = {kind: 'recurring', days: days.value, start_time: rs.value, end_time: re.value};
    }
    if (code) return state.save('access_codes.update', {code_id: code.code_id, schedule}, 'Schedule updated');
    const holder = who.value.trim();
    if (!holder) throw new Error("Enter the guest's name.");
    if (!which.value.length) throw new Error('Choose at least one lock.');
    const out = await state.save('access_codes.create', {name: label.value.trim() || holder, holder_name: holder, locks: which.value, schedule});
    setTimeout(() => {
      const dlg = dialog('Lock code for ' + holder, [box('modal-body center', el('p', {class: 'digits'}, out.digits), p('', scheduleText(schedule)), p('muted', out.outcome === 'applied' ? "Share this code with your guest. For security, it won't be shown again." : 'This code will work once the owner approves it. It won\'t be shown again.')), actions(primary('Done', () => dlg.close()))], {cls: 'narrow'});
    });
  }, {ok: code ? 'Save' : 'Create code', subtitle: code ? code.holder_name : null});
}
export const deleteCode = c => confirmDialog('Delete this code?', c.holder_name + ' will no longer be able to use it.', 'Delete', () => state.save('access_codes.revoke', {code_id: c.code_id}, 'Code deleted'));
function codesCard(d) {
  const codes = state.codes.filter(c => c.locks.includes(d.device_id) && c.status !== 'revoked');
  return card('Lock codes',
    codes.length ? el('ul', {class: 'code-list'}, codes.map(c => el('li', {'data-code-id': c.code_id},
      box('', el('strong', {}, c.holder_name), el('small', {}, scheduleText(c.schedule)), el('small', {class: 'tag ' + c.status}, codeStatus(c))),
      span('row-tools', iconBtn('edit', 'Edit schedule for ' + c.holder_name, () => codeDialog(c)), iconBtn('trash', 'Delete code for ' + c.holder_name, () => deleteCode(c)))))) : p('muted small', 'No codes yet.'),
    pair(cbtn([icon('plus'), 'Add code'], () => codeDialog(null, d.device_id))));
}

export function historyList(entries, limit) {
  const rows = [];
  for (let i = entries.length - 1; i >= 0 && rows.length < limit; i--) rows.push(...deviceEvents(entries[i]));
  const out = [];
  let day = null, list;
  for (const r of rows.slice(0, limit)) {
    if (dayKey(r.at) !== day) { day = dayKey(r.at); list = el('ul', {class: 'timeline'}); out.push(el('h4', {}, dayLabel(r.at)), list); }
    list.append(el('li', {}, span('', r.text), el('time', {datetime: r.at}, dateText(r.at, 'time'))));
  }
  return {nodes: out.length ? out : [p('muted', 'No recent activity')], more: rows.length > limit};
}

export function openDevice(id, close) {
  let limit = 8;
  const node = el('dialog', {class: 'device-dialog', 'aria-modal': 'true'});
  const shut = () => { node.remove(); close(); };
  node.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  node.addEventListener('mousedown', e => { if (e.target === node) { const r = node.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut(); } });
  function update() {
    const d = device(id);
    if (!d) return;
    const keep = [...node.querySelectorAll('.dev-left, .dev-right, .dev-body')].map(n => n.scrollTop);
    const focus = node.contains(document.activeElement) ? document.activeElement.getAttribute('data-key') || document.activeElement.getAttribute('aria-label') : null;
    const toastNode = node.querySelector('#status');
    node.setAttribute('aria-label', d.name);
    const all = d.features || [];
    const fs = all.filter(f => !(d.type === 'lock' && ['lockUsers', 'lockSchedules'].includes(f.feature)) && !(f.feature === 'powerConsumptionReport' && all.some(x => x.feature === 'energyMeter')));
    const lead = fs.filter(f => f.feature === 'switch'), rest = fs.filter(f => f.feature !== 'switch');
    const act = rest.filter(f => f.kind !== 'reading'), reads = rest.filter(f => f.kind === 'reading');
    const controls = box('dev-controls', lead.map(f => featureCard(d, f)), coreCards(d),
      d.type === 'camera' && shareCard(d), supportsCodes(d) && codesCard(d),
      act.map(f => featureCard(d, f)), reads.map(f => featureCard(d, f)));
    if (!d.online) { controls.inert = true; controls.classList.add('disabled'); }
    const h = historyList(state.history || [], limit);
    fill(node,
      box('dev-head', box('', el('h1', {}, d.name), p('sub', roomName(d.room_id))), iconBtn('gear', 'Device settings', () => editDevice(device(id)))),
      box('dev-body',
        d.type === 'camera' ? cameraPanel(d) : null,
        box('dev-cols',
          box('dev-left',
            !d.online ? card('Status', big('Offline'), p('muted small', 'Check that the device has power and is connected.')) : null,
            controls,
            card('Refresh', box('ctl-row end', iconBtn('nodes', 'Refresh', async () => { await state.refresh(); toast('Refreshed'); }, {class: 'round big-round', 'data-key': 'refresh'}))),
            el('section', {class: 'ctl about'}, d.picture ? picture(d, 'pic', true) : null, box('', el('strong', {}, d.product_title || d.name), el('small', {}, d.uuid)))),
          el('section', {class: 'dev-right', 'aria-label': 'Activity history'}, el('h3', {}, 'Activity history'), h.nodes,
            h.more ? btn('More', () => { limit += 20; update(); }, {class: 'more-link'}) : null))),
      box('dev-foot', btn('Done', shut, {class: 'done'})));
    if (toastNode) node.append(toastNode);
    [...node.querySelectorAll('.dev-left, .dev-right, .dev-body')].forEach((n, i) => { if (keep[i]) n.scrollTop = keep[i]; });
    if (focus) (node.querySelector('[data-key="' + CSS.escape(focus) + '"]') || node.querySelector('[aria-label="' + CSS.escape(focus) + '"]'))?.focus({preventScroll: true});
  }
  update();
  document.body.append(node);
  node.showModal();
  node.tabIndex = -1;
  node.focus();
  return {node, update};
}
