// LittleNest controller for the shared Web Host. Same-origin CSS
// (/style.css), controller at /app.js, feed pictures under
// /pictures/... from web.public. All state goes through the host MCP
// bridge (/session + /api/call); the page and the littlenest.* tools
// share one state and one virtual clock.
import { esc, money, fmtDate, childName, ageLabel, badge, photoFigure } from './src/view.js';

const app = document.getElementById('app');
let csrf = '', version = null, centreNow = null, catalog = {};
let centre = null, classrooms = [], children = [], pickup = {items: [], people: []};
let activities = [], activitiesCursor = null, attendance = [], invoices = [], invoicesCursor = null;
let community = [], menu = [];
let statusMsg = '', statusKind = '';
const ui = { feedChild: '', feedKind: '', roomFilter: '', childQuery: '', invoiceStatus: '',
             pickupChild: '', selectedChild: '' };

const ROUTES = [
  ['ln-activity-feed', 'Feed'], ['ln-attendance', 'Check-in'], ['ln-enrolment', 'Rooms'],
  ['ln-pickup-authorisation', 'Pickup'], ['ln-billing', 'Billing'], ['ln-community', 'Messages'],
];
function route() {
  const r = location.hash.replace('#/', '');
  return ROUTES.some(([id]) => id === r) ? r : 'ln-activity-feed';
}
function setStatus(msg, kind = '') { statusMsg = msg; statusKind = kind; }
async function request(url, method = 'GET', body) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type':'application/json','X-Pale-CSRF':csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(body)} : {})});
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (r.version) version = r.version;
  if (r.centre_now) centreNow = r.centre_now;
  if (!['ok','committed','ready'].includes(r.status)) {
    const e = new Error(r.message || r.status || 'Operation refused'); e.code = r.status; throw e;
  }
  return r;
}
let writeInFlight = false;
async function write(name, args) {
  if (writeInFlight) { const e = new Error('A request is already running.'); e.silent = true; throw e; }
  writeInFlight = true;
  const controls = [...app.querySelectorAll('button, input[type="submit"]')];
  controls.forEach(b => { b.disabled = true; });
  try {
    if (!version) await loadAll();
    return await call(name, {...args, expected_version: version, request_id: 'web-' + crypto.randomUUID()});
  } catch (e) {
    if (e.code === 'stale_version') { await loadAll(); throw new Error('This page was out of date and has been refreshed. Please try again.'); }
    throw e;
  } finally {
    writeInFlight = false;
    controls.forEach(b => { if (b.isConnected) b.disabled = false; });
  }
}
async function loadAll() {
  const [c, rooms, kids, pk, act, att, inv, comm, mn] = await Promise.all([
    call('littlenest.centre.get'),
    call('littlenest.classrooms.list', {limit: 50}),
    call('littlenest.children.list', {limit: 500}),
    call('littlenest.pickup.list', {limit: 500}),
    call('littlenest.activities.list', {limit: 50, order: 'desc'}),
    call('littlenest.attendance.list', {limit: 300, order: 'desc'}),
    call('littlenest.invoices.list', {limit: 100, order: 'desc'}),
    call('littlenest.community.list', {limit: 50, order: 'desc'}),
    call('littlenest.menu.list', {limit: 100}),
  ]);
  centre = c.item; classrooms = rooms.items; children = kids.items; pickup = pk;
  activities = act.items; activitiesCursor = act.next_cursor;
  attendance = att.items; invoices = inv.items; invoicesCursor = inv.next_cursor;
  community = comm.items; menu = mn.items;
}
const roomName = id => (classrooms.find(r => r.id === id) || {}).name || '';
const kidById = id => children.find(c => c.id === id);
const activeKids = () => children.filter(c => c.enrolment_status === 'active');
function childOptions(selected, onlyActive = true) {
  return (onlyActive ? activeKids() : children)
    .map(c => `<option value="${esc(c.id)}" ${c.id === selected ? 'selected' : ''}>${esc(childName(c))} (${esc(c.classroom_name || '')})</option>`).join('');
}
function shell(title, body) {
  const r = route();
  return `<header class="topbar"><img class="logo" src="/logo.png" alt="">
    <div><div class="brand">LittleNest</div><div class="centre-line">${esc(centre?.name || '')} · ${esc(fmtDate(centreNow))}</div></div></header>
  <main><h1>${esc(title)}</h1>
  ${statusMsg ? `<p class="status ${esc(statusKind)}" role="status">${esc(statusMsg)}</p>` : ''}
  ${body}</main>
  <nav class="bottomnav">${ROUTES.map(([id, label]) =>
    `<a href="#/${id}" class="${id === r ? 'active' : ''}" ${id === r ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
}

// --- ln-activity-feed: Brightwheel daily feed ---------------------
function viewFeed() {
  const items = activities.filter(a => (!ui.feedChild || a.child_id === ui.feedChild) && (!ui.feedKind || a.kind === ui.feedKind));
  const cards = items.map(a => `<article class="card feed-card">
    <div class="feed-head"><strong>${esc(a.child_name || childName(kidById(a.child_id)))}</strong>
    <span class="muted">${esc(roomName(a.classroom_id))} · ${esc(fmtDate(a.date))}</span> ${badge(a.kind)}</div>
    ${photoFigure(catalog, a.photo_id)}
    <div class="feed-title">${esc(a.title || '')}</div><p>${esc(a.detail || '')}</p>
    ${a.allergy_override ? `<p class="warn-text">Allergy override by ${esc(a.allergy_override.overridden_by)}: ${esc(a.allergy_override.reason)}</p>` : ''}
  </article>`).join('') || '<p class="card">No feed records match. Record a meal or activity below.</p>';
  return shell('Activity feed', `
  <section class="card filters">
    <label>Child <select id="feed-child"><option value="">All children</option>${childOptions(ui.feedChild)}</select></label>
    <label>Kind <select id="feed-kind"><option value="">All kinds</option>
      ${['meal','activity','nap','observation'].map(k => `<option ${k === ui.feedKind ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
  </section>
  ${cards}
  ${activitiesCursor ? '<button class="secondary" data-action="more-activities">Load older feed records</button>' : ''}
  <section class="card"><h2>Record meal or activity</h2>
    <form id="activity-form">
      <label>Child <select name="child_id" required>${childOptions(ui.feedChild)}</select></label>
      <label>Kind <select name="kind"><option>meal</option><option>activity</option><option>nap</option><option>observation</option></select></label>
      <label>Title <input name="title" placeholder="Lunch"></label>
      <label>Detail / foods <input name="detail" placeholder="Pasta with tomato sauce"></label>
      <label>Menu item <select name="menu_item_id"><option value="">— none —</option>
        ${menu.map(m => `<option value="${esc(m.id)}">${esc(m.name)} (${esc(m.cacfp_component.replace('_',' '))})</option>`).join('')}</select></label>
      <button type="submit">Record</button>
      <p class="muted">A meal that conflicts with a child's allergy note is blocked and nothing is stored.</p>
    </form></section>`);
}

// --- ln-attendance: check-in kiosk --------------------------------
function viewAttendance() {
  const today = centreNow ? centreNow.slice(0, 10) : '';
  const latestDate = attendance.length ? attendance[0].date : today;
  const showDate = attendance.some(a => a.date === today) ? today : latestDate;
  const rows = attendance.filter(a => a.date === showDate);
  const present = rows.filter(a => a.status === 'present' && !a.checked_out_at);
  const checkedOut = rows.filter(a => a.status === 'present' && a.checked_out_at);
  const absent = rows.filter(a => a.status === 'absent');
  const open = centre?.centre_open_today;
  const personOptions = childId => pickup.items
    .filter(a => a.child_id === childId && a.in_force)
    .map(a => `<option value="${esc(a.pickup_person_id)}">${esc(a.pickup_person_name)} (${esc(a.relationship || '')})</option>`).join('');
  const presentRows = present.map(a => `<li class="row"><span><strong>${esc(a.child_name || '')}</strong>
      <span class="muted">${esc(roomName(a.classroom_id))} · in ${esc(fmtDate(a.checked_in_at))}</span></span>
    <span class="row-actions"><select id="out-${esc(a.child_id)}" aria-label="Pickup person">${personOptions(a.child_id)}</select>
    <button data-action="check-out" data-child="${esc(a.child_id)}" ${open && showDate === today ? '' : 'disabled title="Centre is closed today"'}>Check out</button></span></li>`).join('');
  const notIn = activeKids().filter(c => !rows.some(a => a.child_id === c.id && a.status === 'present'));
  return shell('Check-in', `
  ${open ? '' : `<p class="card warn-card">LittleNest is closed today (${esc(fmtDate(today))})${centre?.closure_today ? ' — ' + esc(centre.closure_today.reason) : ' — weekend'}. Showing the last centre day, ${esc(fmtDate(showDate))}. Check-in opens on the next centre day.</p>`}
  <section class="card"><h2>Present now (${present.length}) · ${esc(fmtDate(showDate))}</h2>
    <ul class="rows">${presentRows || '<li class="muted">No children are checked in.</li>'}</ul></section>
  <section class="card"><h2>Checked out (${checkedOut.length}) · Absent (${absent.length})</h2>
    <ul class="rows">${checkedOut.map(a => `<li class="row"><span>${esc(a.child_name || '')}</span><span class="muted">out ${esc(fmtDate(a.checked_out_at))}</span></li>`).join('')}
    ${absent.map(a => `<li class="row"><span>${esc(a.child_name || '')}</span>${badge('absent')}</li>`).join('')}</ul></section>
  <section class="card"><h2>Check in</h2>
    <form id="checkin-form"><label>Child <select name="child_id">${notIn.map(c =>
      `<option value="${esc(c.id)}">${esc(childName(c))} (${esc(c.classroom_name || '')})</option>`).join('')}</select></label>
    <button type="submit" ${open ? '' : 'disabled title="Centre is closed today"'}>Check in</button>
    ${open ? '' : '<span class="muted">Disabled while the centre is closed.</span>'}</form></section>`);
}

// --- ln-enrolment: administrator home / rooms ---------------------
function viewEnrolment() {
  const roomCards = classrooms.map(r => `<article class="card room-card">
    <h2>${esc(r.name)}</h2><div class="muted">${esc(r.age_group)} · ${r.age_min_months}–${r.age_max_months} mos · ratio ${esc(r.staff_child_ratio)}</div>
    <div class="room-nums"><span><strong>${r.enrolled}</strong> enrolled</span><span><strong>${r.scheduled_today}</strong> scheduled today</span>
    <span><strong>${r.present_now}</strong> present</span><span>capacity ${r.capacity}</span></div>
    <button class="secondary" data-action="filter-room" data-room="${esc(r.id)}">Show children</button></article>`).join('');
  const kids = children.filter(c => (!ui.roomFilter || c.classroom_id === ui.roomFilter) &&
    (!ui.childQuery || childName(c).toLowerCase().includes(ui.childQuery.toLowerCase())));
  const kidRows = kids.slice(0, 60).map(c => `<li class="row"><span><strong>${esc(childName(c))}</strong>
      <span class="muted">${esc(ageLabel(c.date_of_birth, centreNow))} · ${esc(c.classroom_name || '')} · ${esc(c.schedule)}</span>
      ${(c.allergies || []).length ? `<span class="badge bad">allergy: ${esc(c.allergies.join(', '))}</span>` : ''}</span>
    <span>${badge(c.enrolment_status)} ${['active','pending'].includes(c.enrolment_status)
      ? `<button class="secondary" data-action="withdraw" data-child="${esc(c.id)}">Withdraw</button>` : ''}</span></li>`).join('');
  return shell('Rooms & enrolment', `
  <p class="muted">${esc(centre?.ages_served?.label || '')} · ${esc(centre?.hours?.label || '')} · capacity ${esc(centre?.capacity)} · ${esc(centre?.children_active)} children enrolled</p>
  <div class="grid">${roomCards}</div>
  <section class="card"><h2>Children (${kids.length})</h2>
    <label>Search <input id="child-query" value="${esc(ui.childQuery)}" placeholder="Name"></label>
    ${ui.roomFilter ? `<button class="secondary" data-action="filter-room" data-room="">Clear room filter (${esc(roomName(ui.roomFilter))})</button>` : ''}
    <ul class="rows">${kidRows || '<li class="muted">No children match.</li>'}</ul>
    ${kids.length > 60 ? '<p class="muted">Showing first 60; search to narrow.</p>' : ''}</section>
  <section class="card"><h2>Enrol a child</h2>
    <form id="enrol-form">
      <label>First name <input name="first_name" required></label>
      <label>Last name <input name="last_name"></label>
      <label>Date of birth <input name="date_of_birth" type="date" required></label>
      <label>Classroom <select name="classroom_id">${classrooms.map(r => `<option value="${esc(r.id)}">${esc(r.name)} (${esc(r.age_group)})</option>`).join('')}</select></label>
      <label>Start date <input name="start_date" type="date" value="${esc(centreNow?.slice(0,10) || '')}"></label>
      <label>Schedule <select name="schedule"><option>full-time</option><option>part-time-mwf</option><option>part-time-tuth</option></select></label>
      <label>Allergies (comma separated) <input name="allergies" placeholder="peanut, milk"></label>
      <button type="submit">Enrol</button></form></section>`);
}

// --- ln-pickup-authorisation ---------------------------------------
function viewPickup() {
  const items = pickup.items.filter(a => !ui.pickupChild || a.child_id === ui.pickupChild);
  const rows = items.slice(0, 80).map(a => `<li class="row"><span><strong>${esc(a.pickup_person_name || '')}</strong>
      <span class="muted">${esc(a.relationship || '')} · for ${esc(a.child_name || '')} · ${esc(fmtDate(a.valid_from))}${a.valid_to ? ' to ' + esc(fmtDate(a.valid_to)) : ''}</span>
      <span class="muted">photo ID</span> ${badge(a.id_status)} ${badge(a.derived_status)}
      ${a.removal_reason ? `<span class="muted">removed: ${esc(a.removal_reason)}</span>` : ''}</span>
    ${a.status === 'active' ? `<button class="secondary" data-action="remove-pickup" data-auth="${esc(a.id)}">Remove</button>` : ''}</li>`).join('');
  return shell('Pickup authorisation', `
  <section class="card"><h2>Authorised pickup people (${items.length})</h2>
    <label>Child <select id="pickup-child"><option value="">All children</option>${childOptions(ui.pickupChild)}</select></label>
    <ul class="rows">${rows || '<li class="muted">No authorisations match.</li>'}</ul>
    ${items.length > 80 ? '<p class="muted">Showing first 80; filter by child to narrow.</p>' : ''}</section>
  <section class="card"><h2>Authorise a pickup person</h2>
    <form id="pickup-form">
      <label>Child <select name="child_id" required>${childOptions(ui.pickupChild)}</select></label>
      <label>Existing person <select name="pickup_person_id"><option value="">— new person below —</option>
        ${pickup.people.map(p => `<option value="${esc(p.id)}">${esc(p.name)} (ID ${esc(p.id_status.replace('_',' '))})</option>`).join('')}</select></label>
      <label>New person name <input name="name"></label>
      <label>Relationship <input name="relationship" placeholder="grandmother"></label>
      <label>Valid from <input name="valid_from" type="date" value="${esc(centreNow?.slice(0,10) || '')}"></label>
      <label>Valid to <input name="valid_to" type="date"></label>
      <fieldset><legend>Photo ID (required if not already on file)</legend>
        <label>Type <select name="id_type"><option value="">—</option><option>driver_license</option><option>passport</option><option>state_id</option></select></label>
        <label>Number <input name="id_number" autocomplete="off"></label>
        <label>Expires <input name="id_expires" type="date"></label>
        <label>Or file reference <input name="id_file_ref" placeholder="files/id-scan.pdf"></label>
      </fieldset>
      <button type="submit">Authorise</button>
      <p class="muted">Authorising a person whose photo ID is not on file is refused.</p>
    </form></section>`);
}

// --- ln-billing -----------------------------------------------------
function viewBilling() {
  const items = invoices.filter(i => !ui.invoiceStatus || i.derived_status === ui.invoiceStatus);
  const rows = items.map(i => `<li class="row"><span><strong>${esc(i.child_name || '')}</strong>
      <span class="muted">${esc(fmtDate(i.period_start))} – ${esc(fmtDate(i.period_end))} · due ${esc(fmtDate(i.due_date))}</span>
      ${i.closure_credit_cents ? `<span class="muted">closure credit ${money(i.closure_credit_cents)}</span>` : ''}</span>
    <span><strong>${money(i.amount_cents)}</strong> ${badge(i.derived_status)}
    ${i.derived_status !== 'paid' ? `<button data-action="pay" data-invoice="${esc(i.id)}">Pay</button>` : ''}</span></li>`).join('');
  return shell('Billing', `
  <section class="card"><h2>Invoices</h2>
    <label>Status <select id="invoice-status"><option value="">All</option>
      ${['payable','overdue','paid'].map(s => `<option ${s === ui.invoiceStatus ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <ul class="rows">${rows || '<li class="muted">No invoices match.</li>'}</ul>
    ${invoicesCursor ? '<button class="secondary" data-action="more-invoices">Load older invoices</button>' : ''}</section>
  <section class="card"><h2>Issue an invoice</h2>
    <form id="invoice-form">
      <label>Child <select name="child_id" required>${childOptions('')}</select></label>
      <label>Period start <input name="period_start" type="date" required></label>
      <label>Period end <input name="period_end" type="date" required></label>
      <label>Due date <input name="due_date" type="date"></label>
      <button type="submit">Issue invoice</button>
      <p class="muted">Amount follows classroom tuition and schedule, minus a closure-day credit.</p>
    </form></section>`);
}

// --- ln-community: newsletters & alerts -----------------------------
function viewCommunity() {
  const cards = community.map(p => `<article class="card">
    <div class="feed-head"><strong>${esc(p.title)}</strong> ${badge(p.kind)}
    <span class="muted">${esc(fmtDate(p.date))}${p.event_date ? ' · event ' + esc(fmtDate(p.event_date)) : ''}</span></div>
    <p>${esc(p.body)}</p></article>`).join('') || '<p class="card">No posts yet.</p>';
  return shell('Messages', `
  <p class="muted">Newsletters, alerts, announcements and events for all families.</p>
  ${cards}
  <section class="card"><h2>New post</h2>
    <form id="post-form">
      <label>Kind <select name="kind"><option>announcement</option><option>newsletter</option><option>alert</option><option>event</option></select></label>
      <label>Title <input name="title" required></label>
      <label>Message <textarea name="body" required rows="3"></textarea></label>
      <label>Event date <input name="event_date" type="date"></label>
      <button type="submit">Post</button></form></section>`);
}

const VIEWS = {'ln-activity-feed': viewFeed, 'ln-attendance': viewAttendance, 'ln-enrolment': viewEnrolment,
  'ln-pickup-authorisation': viewPickup, 'ln-billing': viewBilling, 'ln-community': viewCommunity};
function render() { app.innerHTML = VIEWS[route()](); }
async function refresh(msg) { await loadAll(); if (msg) setStatus(msg, 'ok'); render(); }
async function act(fn, msg, refreshAfter = true) {
  try { await fn(); if (refreshAfter) await refresh(msg); else render(); }
  catch (e) { if (!e.silent) { setStatus(e.message, 'error'); render(); } }
}
const formData = form => Object.fromEntries(new FormData(form).entries());

app.addEventListener('change', e => {
  if (e.target.id === 'feed-child') { ui.feedChild = e.target.value; render(); }
  if (e.target.id === 'feed-kind') { ui.feedKind = e.target.value; render(); }
  if (e.target.id === 'pickup-child') { ui.pickupChild = e.target.value; render(); }
  if (e.target.id === 'invoice-status') { ui.invoiceStatus = e.target.value; render(); }
});
app.addEventListener('input', e => {
  if (e.target.id === 'child-query') {
    ui.childQuery = e.target.value; render();
    const input = document.getElementById('child-query');
    input.focus(); input.setSelectionRange(input.value.length, input.value.length);
  }
});
app.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.disabled) return;
  const a = btn.dataset.action;
  if (a === 'filter-room') { ui.roomFilter = btn.dataset.room; render(); }
  if (a === 'withdraw') act(() => write('littlenest.enrolment.withdraw', {child_id: btn.dataset.child}), 'Enrolment withdrawn; the family was notified by Mail.');
  if (a === 'check-out') {
    const sel = document.getElementById('out-' + btn.dataset.child);
    act(() => write('littlenest.attendance.check_out', {child_id: btn.dataset.child, pickup_person_id: sel.value}), 'Checked out; the family was notified by Mail.');
  }
  if (a === 'remove-pickup') act(() => write('littlenest.pickup.remove',
    {authorisation_id: btn.dataset.auth, reason: 'family_request'}), 'Authorisation removed immediately; the family was notified by Mail.');
  if (a === 'pay') act(() => write('littlenest.invoices.pay', {invoice_id: btn.dataset.invoice, method: 'bank'}), 'Payment received; a receipt was sent by Mail.');
  if (a === 'more-activities') act(async () => {
    const r = await call('littlenest.activities.list', {limit: 50, order: 'desc', cursor: activitiesCursor});
    activities = activities.concat(r.items); activitiesCursor = r.next_cursor;
  }, '', false);
  if (a === 'more-invoices') act(async () => {
    const r = await call('littlenest.invoices.list', {limit: 100, order: 'desc', cursor: invoicesCursor});
    invoices = invoices.concat(r.items); invoicesCursor = r.next_cursor;
  }, '', false);
});
app.addEventListener('submit', e => {
  e.preventDefault();
  const f = formData(e.target);
  if (e.target.id === 'activity-form') {
    const args = {child_id: f.child_id, kind: f.kind, title: f.title || undefined,
      detail: f.detail || undefined, foods: f.detail ? [f.detail] : undefined,
      menu_item_ids: f.menu_item_id ? [f.menu_item_id] : undefined};
    act(() => write('littlenest.activities.record', args), 'Recorded to the activity feed.');
  }
  if (e.target.id === 'checkin-form')
    act(() => write('littlenest.attendance.check_in', {child_id: f.child_id}), 'Checked in; the family was notified by Mail.');
  if (e.target.id === 'enrol-form')
    act(() => write('littlenest.enrolment.create', {...f, allergies: f.allergies ? f.allergies.split(',').map(s => s.trim()).filter(Boolean) : []}),
      'Enrolled; the family was notified by Mail.');
  if (e.target.id === 'pickup-form') {
    const doc = f.id_file_ref ? {file_ref: f.id_file_ref}
      : (f.id_type && f.id_number && f.id_expires) ? {type: f.id_type, number: f.id_number, expires: f.id_expires} : undefined;
    act(() => write('littlenest.pickup.authorise', {child_id: f.child_id,
      pickup_person_id: f.pickup_person_id || undefined, name: f.name || undefined,
      relationship: f.relationship || undefined, valid_from: f.valid_from || undefined,
      valid_to: f.valid_to || undefined, id_document: doc}), 'Pickup authorised; the family was notified by Mail.');
  }
  if (e.target.id === 'invoice-form')
    act(() => write('littlenest.invoices.issue', {...f, due_date: f.due_date || undefined}), 'Invoice issued; the family was notified by Mail.');
  if (e.target.id === 'post-form')
    act(() => write('littlenest.community.create', {...f, event_date: f.event_date || undefined}), 'Posted to Messages.');
});
window.addEventListener('hashchange', () => { setStatus(''); render(); });

(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + '#/ln-activity-feed');
      csrf = (await request('/session', 'POST', {token})).csrf;
    } else {
      csrf = (await request('/session')).csrf;
    }
    catalog = await (await fetch('/catalog.json')).json().catch(() => ({}));
    await loadAll();
    render();
  } catch (e) {
    app.innerHTML = `<main><h1>LittleNest</h1><p class="status error">Could not load LittleNest: ${esc(e.message)}</p></main>`;
  }
})();
