import {el, box, span, p, btn, icon, iconBtn, link, fill, field, select, input, toggle, check, primary, secondary, confirmDialog, count, menuBtn, debounce} from './ui.js';
import {state, device, here, people, member, owner, realRooms, roomDevices, roomName, byName, modeLabel, SECURITY, dateText, dayLabel, dayKey, eventText, actorText, requestText, nameOf, localStamp, nowMs, cap, words, errorText} from './household.js';
import {shield, arm, monitorControls} from './home.js';
import {codeDialog, deleteCode, scheduleText, codeStatus, supportsCodes} from './devices.js';
import {addRoom, renameRoom, removeRoom, addMode, renameMode, removeMode, setMode, addLocation, editLocation, removeLocation, switchLocation, inviteMember, editMember, removeMember, ROLES, checklist, createGroup, openGroup, removeGroup} from './manage.js';

const page = (title, tools, ...body) => box('sheet', box('sheet-head', el('h1', {}, title), box('row', tools)), ...body);
const panel = (title, tools, ...body) => el('section', {class: 'panel'}, title ? box('panel-head', el('h2', {}, title), tools) : null, ...body);
const list = rows => el('ul', {class: 'rows'}, rows);
const row = (lead, title, sub, tools, attrs = {}) => el('li', attrs, lead, box('grow', el('strong', {}, title), [sub].flat().filter(Boolean).map(s => el('small', {}, s))), tools ? box('row-tools', tools) : null);
const none = text => p('none', text);
const avatar = name => span('avatar', name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase());
const dot = (ic, cls = '') => span('lead-icon ' + cls, icon(ic));
const small = (label, fn, attrs = {}) => btn(label, fn, {class: 'btn small', ...attrs});
const addBtn = (label, fn) => primary([icon('plus'), label], fn);
function byDay(items, at, draw) {
  const out = [];
  let day, ul;
  for (const it of items) {
    if (dayKey(at(it)) !== day) { day = dayKey(at(it)); ul = list([]); out.push(el('h3', {class: 'day'}, dayLabel(at(it))), ul); }
    ul.append(draw(it));
  }
  return out;
}

// ---------- location
function locationPage() {
  const l = here();
  const mode = select(state.modes.map(m => [m.mode_id, m.label]), state.home_mode, {'aria-label': 'Location mode', onchange: e => setMode(e.target.value)});
  return page(l.name, [secondary('Edit location', () => editLocation(l)), addBtn('Add location', () => addLocation())],
    box('sheet-cols',
      box('',
        panel('Location', null, list([
          row(dot('home'), 'Location mode', 'Routines can use the mode to decide when to run.', mode),
          row(dot('users'), 'Members', count(people().length, 'member'), link('/members', 'Manage', {class: 'btn small'})),
          row(dot('pin'), 'Geolocation', l.latitude != null ? l.latitude + ', ' + l.longitude + ' · ' + l.radius_m + ' m radius' : 'Not set', small('Edit', () => editLocation(l))),
          row(dot('clock'), 'Time zone', l.timezone, null)])),
        panel('Modes', small([icon('plus'), 'Add mode'], () => addMode()), list(state.modes.map(m => row(dot(m.current ? 'check' : 'circle', m.current ? 'good' : ''), m.label, m.current ? 'Current mode' : null,
          [m.current ? null : small('Set', () => setMode(m.mode_id), {'aria-label': 'Set mode to ' + m.label}), iconBtn('edit', 'Edit ' + m.label, () => renameMode(m)), iconBtn('trash', 'Delete ' + m.label, () => removeMode(m), {class: 'icon-btn danger-text'})]))))),
      box('',
        panel('Rooms', small([icon('plus'), 'Add room'], () => addRoom()), realRooms().length ? list(realRooms().slice().sort(byName).map(r => row(dot('rooms'), link('/rooms?room=' + encodeURIComponent(r.room_id), r.name), count(roomDevices(r.room_id).length, 'device'),
          [iconBtn('edit', 'Rename ' + r.name, () => renameRoom(r)), iconBtn('trash', 'Remove ' + r.name, () => removeRoom(r), {class: 'icon-btn danger-text'})]))) : none('No rooms yet.')),
        panel('Lighting groups', small([icon('plus'), 'Create group'], () => createGroup()), state.groups.length ? list(state.groups.map(g => row(dot('group'), g.name, g.device_ids.map(nameOf).join(', ') || 'No devices',
          [small('Open', () => openGroup(g.group_id)), iconBtn('trash', 'Delete ' + g.name, () => removeGroup(g), {class: 'icon-btn danger-text'})]))) : none('Control several lights together with a group.')),
        panel('All locations', null, list(state.locations.map(x => row(dot('pin'), x.name, count(x.device_count, 'device') + ' · ' + count(x.room_count, 'room'),
          [x.active ? span('tag active', 'Current') : small('Switch', () => switchLocation(x.location_id), {'aria-label': 'Switch to ' + x.name}), state.locations.length > 1 ? iconBtn('trash', 'Remove ' + x.name, () => removeLocation(x), {class: 'icon-btn danger-text'}) : null])))))));
}

// ---------- members
function membersPage() {
  const pending = state.invitations.filter(i => i.status === 'pending');
  const past = state.invitations.filter(i => i.status !== 'pending').reverse();
  return page('Members', addBtn('Invite member', inviteMember),
    panel(here().name, null, list(people().map(m => row(avatar(m.name), m.name, [[ROLES[m.role], m.email].filter(Boolean).join(' · ')],
      [span('tag ' + (m.presence === 'home' ? 'active' : ''), m.presence === 'home' ? 'At home' : 'Away'), iconBtn('edit', 'Edit ' + m.name, () => editMember(m)), m.role === 'owner' ? null : iconBtn('trash', 'Remove ' + m.name, () => removeMember(m), {class: 'icon-btn danger-text'})], {'data-member': m.person_id})))),
    panel('Invitations', null, pending.length ? list(pending.map(i => row(dot('mail'), i.name, [i.email + ' · ' + ROLES[i.role], 'Invited ' + dateText(i.created_at)],
      [small('Resend', () => state.write('invitations.resend', {invitation_id: i.invitation_id}, 'Invitation sent again')), small('Cancel', () => confirmDialog('Cancel invitation?', i.name + " won't be able to join with this invitation.", 'Cancel invitation', () => state.save('invitations.cancel', {invitation_id: i.invitation_id}, 'Invitation cancelled')))], {'data-invitation': i.invitation_id}))) : none('No pending invitations.')),
    past.length ? panel('Past invitations', null, list(past.map(i => row(dot('mail'), i.name, i.email, span('tag', cap(i.status)))))) : null);
}

// ---------- Home Monitor
function monitorPage() {
  const m = state.monitor;
  const sensors = state.devices.filter(d => d.type === 'contact' || d.type === 'motion');
  const items = sensors.map(d => [d.device_id, d.name, roomName(d.room_id)]);
  const away = checklist(items, m.settings.away_sensors, 'Armed (away)'), stay = checklist(items, m.settings.stay_sensors, 'Armed (stay)');
  const kinds = {intrusion: 'alert', leak: 'drop', smoke: 'alert', dismissed: 'check', settings: 'gear', state: 'shield'};
  const has = t => state.devices.some(d => d.type === t);
  const form = el('form', {class: 'form', onchange: e => e.currentTarget.setAttribute('data-dirty', ''), onsubmit: e => { e.preventDefault(); e.currentTarget.removeAttribute('data-dirty'); state.write('monitor.configure', {away_sensors: away.value, stay_sensors: stay.value}, 'Monitoring settings saved'); }},
    box('pair', away, stay), box('row end', el('button', {type: 'submit', class: 'btn primary'}, 'Save')));
  return page('Home Monitor', null, box('sheet-cols',
    box('',
      panel('Security', null, el('div', {class: 'sec-modes', role: 'radiogroup', 'aria-label': 'Security mode', 'data-monitor-state': m.state}, Object.entries(SECURITY).map(([k, l]) => btn([shield(k), span('', l)], () => arm(k), {role: 'radio', 'aria-checked': String(m.state === k), class: m.state === k ? 'on ' + k : ''}))),
        m.changed_at ? p('muted center', 'Since ' + dateText(m.changed_at)) : null),
      panel('Alarms', m.alarms.length > 1 ? small('Dismiss all', () => state.write('monitor.dismiss', {}, 'Alarms dismissed')) : null,
        m.alarms.length ? list(m.alarms.slice().reverse().map(a => row(dot('alert', 'bad'), a.summary, dateText(a.created_at), small('Dismiss', () => state.write('monitor.dismiss', {alert_id: a.alert_id}, 'Alarm dismissed')), {'data-alarm': a.alert_id}))) : none('No active alarms.')),
      panel('Monitored sensors', null, sensors.length ? form : none('Add a contact or motion sensor to watch for intrusion.'),
        list([row(dot('drop'), 'Leaks', has('leak') ? 'Watch water leak sensors' : 'No leak sensors in this location', toggle('Monitor leaks', m.settings.leak, () => state.write('monitor.configure', {leak: !m.settings.leak}))),
          row(dot('alert'), 'Smoke', has('smoke') ? 'Watch smoke detectors' : 'No smoke detectors in this location', toggle('Monitor smoke', m.settings.smoke, () => state.write('monitor.configure', {smoke: !m.settings.smoke})))]))),
    panel('History', null, m.history.length ? byDay(m.history.slice().reverse().slice(0, 100), e => e.at, e => row(dot(kinds[e.kind] || 'shield', ['intrusion', 'leak', 'smoke'].includes(e.kind) ? 'bad' : ''), e.summary, dateText(e.at, 'time'))) : none('No history yet.'))));
}

// ---------- guest access
function accessPage() {
  const locks = state.devices.filter(supportsCodes);
  const live = state.codes.filter(c => c.status === 'active' || c.status === 'scheduled'), old = state.codes.filter(c => !live.includes(c)).reverse();
  const item = (c, tools) => row(dot('key', c.status === 'active' ? 'good' : ''), c.holder_name, [(c.name !== c.holder_name ? c.name + ' · ' : '') + c.locks.map(nameOf).join(', '), scheduleText(c.schedule)], [span('tag ' + c.status, codeStatus(c)), tools], {'data-code-id': c.code_id});
  const uses = (state.code_uses || []).slice().reverse().slice(0, 15);
  return page('Guest access', locks.length ? addBtn('Add lock code', () => codeDialog(null)) : null,
    panel('Lock codes', null, !locks.length ? none(state.devices.some(d => d.type === 'lock') ? "Your locks don't support lock codes." : 'Add a smart lock to give guests their own code.')
      : live.length ? list(live.map(c => item(c, [small('Edit schedule', () => codeDialog(c), {'aria-label': 'Edit schedule for ' + c.holder_name}), iconBtn('trash', 'Delete code for ' + c.holder_name, () => deleteCode(c), {class: 'icon-btn danger-text'})]))) : none('No lock codes yet.')),
    uses.length ? panel('Recent use', null, list(uses.map(u => row(dot(u.outcome === 'unlocked' ? 'unlock' : 'lock', u.outcome === 'unlocked' ? '' : 'bad'), (u.holder_name || 'Unknown code') + (u.outcome === 'unlocked' ? ' unlocked ' : ' was denied at ') + nameOf(u.lock_device_id), dateText(u.at))))) : null,
    old.length ? panel('Past codes', null, list(old.slice(0, 20).map(c => item(c)))) : null);
}

// ---------- notifications
const ALERT_ICONS = {intrusion: 'alert', leak: 'drop', smoke: 'alert', camera_shared: 'camera', quiet_hours: 'moon', door_left_open: 'away', notification: 'bell'};
function notificationsPage() {
  const all = state.alerts.slice().reverse();
  const open = all.filter(a => a.status !== 'acknowledged'), done = all.filter(a => a.status === 'acknowledged');
  const lead = a => dot(ALERT_ICONS[a.kind] || 'bell', ['intrusion', 'leak', 'smoke'].includes(a.kind) ? 'bad' : '');
  const sub = a => [a.device_id ? nameOf(a.device_id) + ' · ' : '', dateText(a.created_at)].join('');
  return page('Notifications', open.length > 1 ? secondary('Mark all as read', async () => { for (const a of open) await state.write('alerts.acknowledge', {alert_id: a.alert_id}); }) : null,
    panel('New', null, open.length ? list(open.map(a => row(lead(a), a.summary, [sub(a), a.status === 'snoozed' ? 'Snoozed until ' + dateText(a.snooze_until, 'time') : null],
      [a.status === 'open' ? small('Snooze 1 hour', () => state.write('alerts.snooze', {alert_id: a.alert_id, until: localStamp(nowMs() + 3600000)})) : null, small('Acknowledge', () => state.write('alerts.acknowledge', {alert_id: a.alert_id}))], {'data-alert': a.alert_id}))) : none("You're all caught up.")),
    done.length ? panel('Earlier', null, list(done.slice(0, 50).map(a => row(lead(a), a.summary, sub(a), span('tag', 'Acknowledged'), {'data-alert': a.alert_id})))) : null);
}

// ---------- confirmations
function confirmationsPage() {
  const all = state.confirmations.slice().reverse();
  const waiting = all.filter(c => c.status === 'pending'), past = all.filter(c => c.status !== 'pending');
  const label = {approved: 'Approved', denied: 'Declined', cancelled: 'Cancelled', expired: 'Expired'};
  return page('Confirmations', null,
    panel('Waiting for approval', null, waiting.length ? list(waiting.map(c => row(dot('hourglass', 'warn'), requestText(c.summary), 'Requested ' + dateText(c.created_at, 'time') + ' · ' + (owner()?.name || 'The owner') + ' has until ' + dateText(c.expires_at, 'time') + ' to respond',
      small('Cancel request', () => state.write('confirmations.cancel', {confirmation_id: c.confirmation_id}, 'Request cancelled')), {id: 'request-' + c.confirmation_id, 'data-confirmation-id': c.confirmation_id}))) : none('There are no requests waiting for confirmation.')),
    past.length ? panel('Earlier requests', null, list(past.map(c => row(dot(c.status === 'approved' ? 'check' : 'close', c.status === 'approved' ? 'good' : ''), requestText(c.summary), dateText(c.resolved_at || c.created_at) + (member(c.by_person_id) ? ' · ' + member(c.by_person_id).name : ''), span('tag ' + c.status, label[c.status] || cap(c.status)))))) : null);
}

// ---------- history
const hist = {q: '', device: ''};
function historyPage() {
  const out = box('');
  const draw = () => {
    const term = hist.q.toLowerCase();
    const rows = state.activity.slice().reverse().filter(e => !hist.device || e.device_id === hist.device).map(e => ({e, title: e.device_id ? nameOf(e.device_id) : here().name, text: eventText(e), who: actorText(e)}))
      .filter(r => !term || (r.title + ' ' + r.text + ' ' + r.who).toLowerCase().includes(term));
    fill(out, rows.length ? byDay(rows, r => r.e.at, r => row(null, device(r.e.device_id) ? link('/devices/' + encodeURIComponent(r.e.device_id), r.title) : r.title, r.text + (r.who ? ' · ' + r.who : ''), el('time', {class: 'muted'}, dateText(r.e.at, 'time')))) : none('No activity found.'),
      state.activity.length < state.activity_total && state.activity.length < 5000 ? box('row center', secondary('Show more', () => state.more(Math.min(5000, state.activity.length + 200)))) : null);
  };
  if (hist.device && !device(hist.device)) hist.device = '';
  draw();
  return page('History', null, panel(null, null, box('filters',
    box('search-box', icon('search'), input({type: 'search', placeholder: 'Search history', 'aria-label': 'Search history', value: hist.q, oninput: debounce(e => { hist.q = e.target.value; draw(); }, 150)})),
    select([['', 'All devices'], ...state.devices.slice().sort(byName).map(d => [d.device_id, d.name])], hist.device, {'aria-label': 'Device', onchange: e => { hist.device = e.target.value; draw(); }})), out));
}

// ---------- energy
let span_ = 7;
function energyPage() {
  const out = box('', none('Loading…'));
  const range = select([['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['365', 'Last 12 months']], String(span_), {'aria-label': 'Period', onchange: e => { span_ = Number(e.target.value); load(); }});
  async function load() {
    try {
      const r = await state.call('energy.summary', {start: localStamp(nowMs() - span_ * 86400000), end: state.local_now});
      const rows = r.devices.slice().sort((a, b) => b.kwh - a.kwh), max = Math.max(0.001, ...rows.map(x => x.kwh));
      fill(out, rows.length ? [box('energy-total', span('big', r.total_kwh.toFixed(r.total_kwh < 10 ? 2 : 1) + ' kWh'), span('muted', 'used by plugs and switches')),
        list(rows.map(x => { const bar = span('bar'); bar.style.width = (x.kwh / max) * 100 + '%'; return el('li', {}, box('grow', el('strong', {}, link('/devices/' + encodeURIComponent(x.device_id), nameOf(x.device_id))), box('bar-track', bar)), span('', x.kwh.toFixed(2) + ' kWh')); }))]
        : none('Add a smart plug or switch to see energy use.'));
    } catch (err) { fill(out, none(errorText(err))); }
  }
  load();
  return page('Energy', range, panel(null, null, out));
}

export const pages = {
  location: ['Manage location', locationPage],
  members: ['Members', membersPage],
  monitor: ['Home Monitor', monitorPage],
  access: ['Guest access', accessPage],
  notifications: ['Notifications', notificationsPage],
  confirmations: ['Confirmations', confirmationsPage],
  history: ['History', historyPage],
  energy: ['Energy', energyPage]
};
