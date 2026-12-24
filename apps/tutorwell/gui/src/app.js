// Tutorwell business page for the public PALE Web Host (pale.web v1, contribution/gui.json).
//
// The layout follows WCONLINE, the reference product named in the approved proposal: a centre banner and menu bar, a
// week schedule of tutors by hour in which an open time is booked, an appointment window to view, change or cancel,
// the student's appointments, session reports with their follow-ups, and the centre's policies. Tutorwell keeps its
// own name, look and synthetic data.
//
// The Host connects the page to the Agent MCP connection of one run and adds no Tutorwell logic. The page calls only
// Tutorwell's Agent tools, so whoever uses it (a person reproducing a flow, or an agent in a browser) acts as the
// student's assistant, and Core records each call as it records the same call over MCP:
//   reads  'tutorwell.services.list', 'tutorwell.tutors.list', 'tutorwell.slots.list',
//          'tutorwell.appointments.list', 'tutorwell.reports.list', 'tutorwell.profile.get'
//   writes 'tutorwell.appointments.book', 'tutorwell.appointments.update_intake',
//          'tutorwell.appointments.cancel', 'tutorwell.followups.set_status'
// Every page has its own address (#/schedule?week=…, #/appointments/<id>, #/reports/<id>, …). Each visit, reload, back
// or forward reads Tutorwell again; the browser keeps no business data. Each write carries the version of the reads its
// window was opened from, and an unchanged form sent again reuses its request ID, so a lost response never books,
// cancels or marks anything twice. Times are shown in the student's time zone, never the browser's. Tutorwell applies
// the centre's rules; the page explains them and shows Tutorwell's refusals in plain words.
import {el} from '/shared/client.js';

const TOOL = {
  services: 'tutorwell.services.list', tutors: 'tutorwell.tutors.list', slots: 'tutorwell.slots.list',
  appointments: 'tutorwell.appointments.list', reports: 'tutorwell.reports.list', profile: 'tutorwell.profile.get',
  book: 'tutorwell.appointments.book', intake: 'tutorwell.appointments.update_intake',
  cancel: 'tutorwell.appointments.cancel', followup: 'tutorwell.followups.set_status'
};
// status: [label, short label for lists, what it means, tone]
const STATUS = {
  booked: ['Booked', 'Booked', 'You can change the intake or cancel until the session starts.', ''],
  awaiting_outcome: ['Waiting for attendance', 'Awaiting attendance', 'The session has started. The centre has not recorded attendance yet.', ''],
  completed: ['Attended', 'Attended', 'The centre recorded this session as attended.', ''],
  no_show: ['Missed (no-show)', 'Missed', 'The centre recorded this session as missed.', 'warn'],
  cancelled: ['Cancelled', 'Cancelled', 'Cancelled before the cutoff, with no penalty.', 'muted'],
  late_cancel: ['Late cancellation (counts as a missed session)', 'Late cancellation', 'Cancelled after the cutoff, so it counts as a missed session.', 'warn'],
  cancelled_by_centre: ['Cancelled by the centre', 'Centre cancelled', 'The centre withdrew this time. There is no penalty.', 'muted']
};
const WORK = {homework: 'Homework', practice: 'Practice', draft: 'Writing draft', take_home_exam: 'Take-home exam'};
const MODE = {in_person: 'In person', online: 'Online'};
const KIND = {practice: 'Practice', revise: 'Revise your work', read: 'Reading', prepare: 'Prepare'};
const REF = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
const UPCOMING = ['booked', 'awaiting_outcome'];
const PAGES = [['schedule', 'Schedule'], ['appointments', 'My appointments'], ['reports', 'Session reports'], ['policies', 'Centre policies']];
const COLOURS = ['#2f6f63', '#8a4f7d', '#3f5f9a', '#9a6a2f', '#4d7a3a', '#a2493f', '#566070'];

const setBusy = value => document.querySelector('#app').setAttribute('aria-busy', String(value));
let csrf = '', zone = 'UTC', data = null, route = null, ticket = 0, busy = false, notice = null, openBox = null;
const retries = new Map();

// ---- Transport: the Host's session, request token and Agent tool calls.
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {http: r.status});
  return out;
}
async function call(name, args) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(r.message || r.status), {code: r.status});
  return r;
}
// A window keeps the version it was opened with; an unchanged retry reuses its request ID.
function writer(version) {
  let pending = null;
  return (name, args) => {
    const payload = {...args, expected_version: version}, signature = name + JSON.stringify(payload);
    if (!pending || pending.signature !== signature) pending = {signature, id: 'web-' + crypto.randomUUID()};
    return call(name, {...payload, request_id: pending.id});
  };
}
async function once(name, args) {
  const payload = {...args, expected_version: data.version}, signature = name + JSON.stringify(payload);
  if (!retries.has(signature)) retries.set(signature, 'web-' + crypto.randomUUID());
  const result = await call(name, {...payload, request_id: retries.get(signature)});
  retries.delete(signature);
  return result;
}

// ---- Times. Tutorwell writes instants with the student's offset; a date without a time is a calendar date.
const formats = new Map();
function fmt(options, timeZone = zone) {
  const key = timeZone + JSON.stringify(options);
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat('en-US', {timeZone, ...options}));
  return formats.get(key);
}
const day = iso => fmt({weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(iso));
const longDay = iso => fmt({weekday: 'long', month: 'long', day: 'numeric'}).format(new Date(iso));
const clock = iso => fmt({hour: 'numeric', minute: '2-digit'}).format(new Date(iso));
const at = iso => day(iso) + ', ' + clock(iso);
const hours = (start, end) => fmt({hour: 'numeric', minute: '2-digit'}).formatRange(new Date(start), new Date(end));
const zoneName = iso => fmt({timeZoneName: 'longGeneric'}).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName')?.value || zone;
const noon = date => new Date(date + 'T12:00:00Z');
const longDate = date => fmt({weekday: 'long', month: 'long', day: 'numeric'}, 'UTC').format(noon(date));
const plusDays = (date, n) => new Date(noon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const monday = date => plusDays(date, -((noon(date).getUTCDay() + 6) % 7));
const weekTitle = start => 'Week of ' + fmt({month: 'long', day: 'numeric', year: 'numeric'}, 'UTC').formatRange(noon(start), noon(plusDays(start, 6)));
const localDate = iso => iso.slice(0, 10);
const hourOf = iso => Number(iso.slice(11, 13));
const hourLabel = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const later = (a, b) => Date.parse(a) > Date.parse(b);

// ---- Addresses.
function parse() {
  const raw = location.hash.replace(/^#/, '') || '/schedule', [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return {page: parts[0] || 'schedule', parts, query: new URLSearchParams(query)};
}
const scheduleHref = (s, extra = '') => '#/schedule' + extra + '?' + new URLSearchParams(Object.entries(s).filter(([, v]) => v)).toString();
function go(hash, {replace = false} = {}) {
  if (replace) { history.replaceState(null, '', hash); render(); }
  else if (location.hash === hash) render();
  else location.hash = hash;
}

// ---- Reads. All reads come from one version, so a window never mixes two states.
const same = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
async function load() {
  const q = route.page === 'schedule' ? route.query : new URLSearchParams();
  for (let attempt = 0; attempt < 3; attempt++) {
    const [services, tutors, appointments, reports, profile] = await Promise.all([
      call(TOOL.services, {}), call(TOOL.tutors, {}), call(TOOL.appointments, {}), call(TOOL.reports, {}), call(TOOL.profile, {})]);
    const service = services.services.find(s => s.id === q.get('service')) || services.services[0];
    const skill = service?.skills.some(k => k.id === q.get('skill')) ? q.get('skill') : '';
    const tutor = tutors.tutors.some(t => t.id === q.get('tutor') && t.service_id === service?.id && (!skill || t.skill_ids.includes(skill))) ? q.get('tutor') : '';
    const filter = {...(service ? {service_id: service.id} : {}), ...(skill ? {skill_id: skill} : {}), ...(tutor ? {tutor_id: tutor} : {})};
    const slots = await call(TOOL.slots, filter);
    if ([services, tutors, appointments, reports, slots].every(r => same(r.version, profile.version))) {
      zone = profile.time_zone;
      const thisWeek = monday(localDate(profile.as_of)), asked = q.get('week') || '';
      const week = /^\d{4}-\d{2}-\d{2}$/.test(asked) && monday(asked) > thisWeek ? monday(asked) : thisWeek;
      return {services, tutors, appointments, reports, profile, slots, version: profile.version, thisWeek, schedule: {service: service?.id || '', tutor, skill, week}};
    }
  }
  throw Error('Tutorwell changed several times while this page was reading it. Select Refresh.');
}

// ---- Lookups and plain words.
const settings = () => data.services.settings;
const cap = () => data.profile.this_week.weekly_cap;
const skillName = id => data.services.services.flatMap(s => s.skills).find(k => k.id === id)?.title || 'A skill';
const tutorOf = id => data.tutors.tutors.find(t => t.id === id);
const tutorName = id => tutorOf(id)?.name || 'A tutor';
const serviceOf = id => data.services.services.find(s => s.id === id);
const weekCount = week => data.profile.weekly_counts.find(w => w.week_start === week)?.count || 0;
const upcoming = () => data.appointments.appointments.filter(a => UPCOMING.includes(a.status));
function explain(error) {
  const s = settings(), pause = data.profile.suspension;
  // A request that got no answer may or may not have been applied; sending the same form again is safe.
  if (!error.code && error instanceof TypeError) return 'The page lost contact with Tutorwell and could not confirm this change. Send it again: an unchanged form is never applied twice.';
  switch (error.code) {
    case 'weekly_cap': return `That week already has ${s.weekly_cap} appointments. The centre books at most ${s.weekly_cap} a week, so choose a time in another week.`;
    case 'suspended': return pause ? `New bookings are paused until ${at(pause.until)} after missed sessions.` : 'New bookings are paused after missed sessions.';
    case 'draft_required': return 'The writing centre needs a draft reference. Add the draft you want to discuss.';
    case 'not_tutorable': return 'The centre does not tutor take-home exam work. Choose another type of work, or book after the exam.';
    case 'slot_unavailable': return 'This time is no longer open. Close this window and choose another open time.';
    case 'stale_version': return 'Tutorwell changed while this window was open, for example someone took this time. Close the window to see the schedule as it is now.';
    case 'session_started': return 'This session has already started, so it can no longer be changed or cancelled.';
    case 'invalid_state': return 'This has already changed. Close the window to see where it stands now.';
    case 'permission_denied': return 'This action is not allowed for this account.';
    default: return 'Tutorwell could not complete this request. Close the window and try again.';
  }
}

// ---- Pictures and small parts.
const SVG = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, ...children) { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...children); return n; }
function avatar(name, colour) {
  const initials = name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return svg('svg', {viewBox: '0 0 40 40', class: 'tw-avatar', 'aria-hidden': 'true'}, svg('circle', {cx: 20, cy: 20, r: 20, fill: colour}),
    svg('text', {x: 20, y: 25, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, fill: '#fff', 'font-family': 'system-ui, sans-serif'}, initials));
}
const tutorColour = id => COLOURS[Math.max(0, data.tutors.tutors.findIndex(t => t.id === id)) % COLOURS.length];
const tutorAvatar = id => avatar(tutorName(id), tutorColour(id));
const put = (parent, ...parts) => { parent.append(...parts.flat(2).filter(x => x != null && x !== false)); return parent; };
const facts = pairs => el('dl', {class: 'tw-facts'}, pairs.filter(Boolean).flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
const chips = names => el('div', {class: 'tw-chips'}, names.map(n => el('span', {class: 'tw-chip'}, n)));
function badge(code, short) { const s = STATUS[code] || ['Unknown', 'Unknown', '', 'muted']; return el('span', {class: 'tw-badge' + (s[3] ? ' tw-' + s[3] : ''), 'data-status': code}, short ? s[1] : s[0]); }
function noticeFor(page) {
  const n = notice;
  return n && n.page === page ? el('div', {class: 'tw-notice' + (n.tone === 'ok' ? '' : ' tw-' + n.tone), role: 'status', 'data-code': n.code}, el('strong', {}, n.title), el('p', {}, n.text)) : null;
}
function pauseNote() {
  const pause = data.profile.suspension;
  return pause ? el('p', {class: 'tw-pause', role: 'note'}, `New bookings are paused until ${at(pause.until)} after missed sessions. Booked sessions stay booked.`) : null;
}
const pageHead = (title, line) => el('div', {class: 'tw-page-head'}, el('h1', {}, title), line ? el('p', {}, line) : null);

// ---- Frame: banner and menu bar.
function banner() {
  const p = data?.profile;
  return el('header', {class: 'tw-banner'},
    el('a', {class: 'tw-brand', href: '#/schedule'}, el('img', {class: 'tw-mark', src: '/favicon.svg', alt: ''}), el('span', {}, el('strong', {}, 'Tutorwell'), el('small', {}, 'Tutoring and Writing Centre'))),
    p ? el('div', {class: 'tw-user'}, el('span', {}, el('strong', {}, p.display_name), el('small', {}, `${at(p.as_of)} · ${zoneName(p.as_of)}`)), avatar(p.display_name, '#c58a1d')) : null);
}
function menu() {
  const count = data ? upcoming().length : 0;
  return el('nav', {class: 'tw-menu', 'aria-label': 'Tutorwell'},
    PAGES.map(([id, label]) => el('a', {href: '#/' + id, 'aria-current': route?.page === id ? 'page' : false}, label,
      id === 'appointments' && count ? el('span', {class: 'tw-count', 'aria-label': `${count} upcoming`}, String(count)) : null)),
    el('button', {type: 'button', class: 'tw-refresh', onclick: () => render()}, 'Refresh'));
}

// ---- Schedule: the week of open times, tutors by hour.
function schedulePage() {
  const s = data.schedule, service = serviceOf(s.service), link = patch => scheduleHref({...s, ...patch});
  const field = (label, name, options, value, onPick) => {
    const box = el('select', {name, onchange: e => onPick(e.target.value)}, options.map(([v, t]) => el('option', {value: v}, t)));
    box.value = value;
    return el('label', {class: 'tw-field'}, label, box);
  };
  const teach = data.tutors.tutors.filter(t => t.service_id === s.service && (!s.skill || t.skill_ids.includes(s.skill)));
  const shown = teach.filter(t => !s.tutor || t.id === s.tutor);
  const toolbar = el('div', {class: 'tw-toolbar'},
    field('Schedule', 'service', data.services.services.map(x => [x.id, x.title]), s.service, v => go(link({service: v, tutor: '', skill: ''}))),
    field('Tutor', 'tutor', [['', 'All tutors'], ...teach.map(t => [t.id, t.name])], s.tutor, v => go(link({tutor: v}))),
    field('Skill', 'skill', [['', 'All skills'], ...(service?.skills || []).map(k => [k.id, k.title])], s.skill, v => go(link({skill: v}))),
    el('div', {class: 'tw-weeknav'},
      s.week > data.thisWeek ? el('a', {href: link({week: plusDays(s.week, -7)})}, '‹ Previous week') : el('span', {'aria-disabled': 'true'}, '‹ Previous week'),
      el('a', {href: link({week: data.thisWeek})}, 'This week'),
      el('a', {href: link({week: plusDays(s.week, 7)})}, 'Next week ›')));
  const count = weekCount(s.week), full = count >= cap();
  const head = el('div', {class: 'tw-week'}, el('h2', {}, weekTitle(s.week)),
    el('p', {class: 'tw-limit' + (full ? ' tw-full' : '')}, `Your appointments ${s.week === data.thisWeek ? 'this' : 'that'} week: ${count} of ${cap()}${full ? ', the week is full' : ''}`));
  const legend = el('div', {class: 'tw-legend'}, el('span', {}, el('i', {class: 'tw-sw-open'}), 'Open: select to book'),
    el('span', {}, el('i', {class: 'tw-sw-mine'}), 'Your appointment'), el('span', {}, el('i', {class: 'tw-sw-off'}), 'Not available'));
  const inWeek = iso => monday(localDate(iso)) === s.week;
  const slots = data.slots.slots.filter(x => inWeek(x.start));
  const mine = upcoming().filter(a => inWeek(a.start) && shown.some(t => t.id === a.tutor_id));
  const hourSet = new Set([...data.slots.slots, ...mine].map(x => hourOf(x.start)));
  const lo = hourSet.size ? Math.min(...hourSet) : 8, hi = hourSet.size ? Math.max(...hourSet) : 18;
  const hoursShown = Array.from({length: hi - lo + 1}, (_, i) => lo + i);
  return [noticeFor('schedule'), pauseNote(), toolbar, head, legend,
    Array.from({length: 7}, (_, i) => dayBlock(plusDays(s.week, i), shown, hoursShown, slots, mine))];
}
function dayBlock(date, tutors, hoursShown, weekSlots, mine) {
  const slots = weekSlots.filter(x => localDate(x.start) === date), own = mine.filter(a => localDate(a.start) === date);
  const past = date < localDate(data.profile.as_of);
  const head = el('div', {class: 'tw-day-head'}, el('h3', {}, longDate(date)), el('span', {}, past ? 'Past' : `${slots.length} open`));
  if (!slots.length && !own.length) return el('section', {class: 'tw-day', 'data-date': date}, head, el('p', {class: 'tw-closed'}, past ? 'This day has passed.' : 'No open times.'));
  const book = slot => scheduleHref(data.schedule, '/book/' + slot.id);
  const grid = el('div', {class: 'tw-grid'}, el('div', {class: 'tw-corner'}), hoursShown.map(h => el('div', {class: 'tw-hour'}, hourLabel(h))));
  grid.style.setProperty('--cols', String(hoursShown.length));
  for (const t of tutors) {
    grid.append(el('div', {class: 'tw-tutor'}, tutorAvatar(t.id), el('span', {}, el('strong', {}, t.name), el('small', {}, t.modes.map(m => MODE[m]).join(' · ')))));
    for (const h of hoursShown) {
      const a = own.find(x => x.tutor_id === t.id && hourOf(x.start) === h), slot = slots.find(x => x.tutor_id === t.id && hourOf(x.start) === h);
      if (a) grid.append(el('a', {class: 'tw-cell tw-mine', href: '#/appointments/' + a.id, 'data-appointment': a.id, title: `Your appointment: ${hours(a.start, a.end)}`,
        'aria-label': `Your appointment with ${t.name}, ${day(a.start)} ${clock(a.start)}`}, 'You'));
      else if (slot) grid.append(el('a', {class: 'tw-cell tw-open', href: book(slot), 'data-slot': slot.id, title: `${hours(slot.start, slot.end)} · ${MODE[slot.mode]}`,
        'aria-label': `Book ${t.name}, ${day(slot.start)} ${clock(slot.start)}, ${MODE[slot.mode] || ''}`}));
      else grid.append(el('span', {class: 'tw-cell tw-off'}));
    }
  }
  const cards = [...own.map(a => ({start: a.start, node: el('a', {class: 'tw-slot-card tw-mine', href: '#/appointments/' + a.id, 'data-appointment-card': a.id},
      el('span', {}, el('strong', {}, hours(a.start, a.end)), el('small', {}, `${tutorName(a.tutor_id)} · your appointment`)), badge(a.status, true))})),
    ...slots.map(x => ({start: x.start, node: el('a', {class: 'tw-slot-card', href: book(x), 'data-slot-card': x.id},
      el('span', {}, el('strong', {}, hours(x.start, x.end)), el('small', {}, `${tutorName(x.tutor_id)} · ${MODE[x.mode] || ''}`)), el('span', {class: 'tw-badge'}, 'Book'))}))]
    .sort((p, q) => Date.parse(p.start) - Date.parse(q.start)).map(c => c.node);
  return el('section', {class: 'tw-day', 'data-date': date}, head, grid, el('div', {class: 'tw-daylist'}, cards));
}

// ---- Windows: book, view, change, cancel. Each has its own address; closing returns to the page beneath.
function openWindow({operation, title, subtitle, body, submit, danger = false, closeLabel = 'Close', collect, done, base, links = []}) {
  const alert = el('p', {role: 'alert', class: 'tw-alert'});
  const send = submit ? el('button', {type: 'submit', class: 'tw-btn ' + (danger ? 'tw-danger' : 'tw-primary')}, submit) : null;
  const close = el('button', {type: 'button', class: 'tw-btn'}, closeLabel);
  const form = el('form', {}, el('header', {class: 'tw-window-head'}, el('h2', {}, title), subtitle ? el('p', {}, subtitle) : null),
    put(el('div', {class: 'tw-window-body'}), body), alert, put(el('footer', {class: 'tw-window-foot'}), links, close, send));
  const box = el('dialog', {class: 'tw-window', 'aria-label': title, 'data-operation': operation || false}, form);
  const write = writer(structuredClone(data.version));
  close.addEventListener('click', () => box.close());
  box.addEventListener('close', () => { if (!box.dataset.silent) go(base, {replace: true}); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!send || busy) return;
    alert.textContent = ''; delete alert.dataset.code;
    let args;
    try { args = collect(); } catch (e) { alert.textContent = e.message; alert.dataset.code = 'invalid_input'; return; }
    busy = true; send.disabled = true; setBusy(true);
    let result;
    try { result = await write(operation, args); }
    catch (e) { alert.textContent = explain(e); alert.dataset.code = e.code || 'request_failed'; setBusy(false); return; }
    finally { busy = false; send.disabled = false; }
    box.dataset.silent = '1'; box.close();
    done(result);
  });
  document.querySelector('#app').append(box);
  openBox = box;
  box.showModal();
  form.querySelector('.tw-window-body input:not([type=checkbox]),.tw-window-body textarea,.tw-window-body select')?.focus();
}
function missing(title, text, base) { openWindow({title, body: [el('p', {}, text)], base}); }
function intakeFields({serviceId, tutorId, intake}) {
  const service = serviceOf(serviceId), taught = new Set(tutorOf(tutorId)?.skill_ids || []), chosen = new Set(intake?.skill_ids || []);
  const box = k => el('label', {class: 'tw-check'}, el('input', {type: 'checkbox', value: k.id, 'data-skill': k.id, checked: chosen.has(k.id)}), el('span', {}, k.title));
  const mine = service.skills.filter(k => taught.has(k.id)), others = service.skills.filter(k => !taught.has(k.id));
  const skills = el('fieldset', {class: 'tw-skills'}, el('legend', {}, 'Skills to work on *'), mine.map(box),
    others.length ? el('details', {open: others.some(k => chosen.has(k.id))}, el('summary', {}, mine.length ? `Other ${service.title.toLowerCase()} skills` : 'Skills'), others.map(box)) : null);
  const work = el('select', {'data-field': 'work_type', required: true}, Object.entries(WORK).map(([value, label]) => el('option', {value}, label)));
  work.value = intake?.work_type || (service.requires_draft ? 'draft' : 'homework');
  const questions = el('textarea', {'data-field': 'questions', rows: 3}); questions.value = (intake?.questions || []).join('\n');
  const refs = el('input', {type: 'text', 'data-field': 'item_refs', autocomplete: 'off'}); refs.value = (intake?.item_refs || []).join(', ');
  const draft = el('input', {type: 'text', 'data-field': 'draft_ref', autocomplete: 'off'}); draft.value = intake?.draft_ref || '';
  const share = el('input', {type: 'checkbox', 'data-field': 'share_accommodations', checked: !!intake?.share_accommodations});
  const accommodations = data.profile.accommodations;
  const body = [skills,
    el('label', {class: 'tw-form-field'}, el('span', {}, 'Type of work *'), work),
    el('label', {class: 'tw-form-field'}, el('span', {}, 'What would you like to work on?'), el('small', {}, 'Your questions for the tutor, one per line.'), questions),
    el('label', {class: 'tw-form-field'}, el('span', {}, 'Problem or assignment references'), el('small', {}, 'Separate them with commas, for example ps7-q6, ps7-q8.'), refs),
    el('label', {class: 'tw-form-field'}, el('span', {}, 'Draft reference' + (service.requires_draft ? ' *' : '')),
      el('small', {}, service.requires_draft ? 'The writing centre needs the draft you want to discuss, for example essay2-draft1.' : 'Only needed for writing centre sessions.'), draft),
    el('div', {class: 'tw-share'}, el('label', {class: 'tw-check'}, share, el('span', {}, 'Share the student’s accommodations with the tutor')),
      accommodations.length ? el('ul', {}, accommodations.map(a => el('li', {}, `${a.title}: the student has ${a.consent_to_share ? 'agreed' : 'not agreed'} to share this.`)))
        : el('small', {}, 'The student has no accommodations on file.'))];
  function read() {
    const skill_ids = [...skills.querySelectorAll('[data-skill]:checked')].map(i => i.value);
    if (!skill_ids.length) throw Error('Choose at least one skill to work on.');
    if (skill_ids.length > 10) throw Error('Choose at most 10 skills.');
    const qs = questions.value.split('\n').map(x => x.trim()).filter(Boolean);
    if (qs.length > 10) throw Error('Add at most 10 questions.');
    if (qs.some(q => q.length > 500)) throw Error('Keep each question under 500 characters.');
    const item_refs = [...new Set(refs.value.split(/[\s,]+/).filter(Boolean))];
    if (item_refs.length > 20) throw Error('Add at most 20 references.');
    if (item_refs.some(r => !REF.test(r))) throw Error('References can use letters, digits and . _ : - only, for example ps7-q6.');
    const d = draft.value.trim();
    if (d && !REF.test(d)) throw Error('A draft reference can use letters, digits and . _ : - only, for example essay2-draft1.');
    return {skill_ids, questions: qs, item_refs, work_type: work.value, draft_ref: d || null, share_accommodations: share.checked};
  }
  return {body, read};
}
function bookingWindow(slotId) {
  const base = scheduleHref(data.schedule), slot = data.slots.slots.find(x => x.id === slotId);
  if (!slot) return missing('This time is not open', 'It may have been booked, withdrawn or started. Choose another open time on the schedule.', base);
  const tutor = tutorOf(slot.tutor_id), service = serviceOf(slot.service_id), s = settings(), week = monday(localDate(slot.start));
  const form = intakeFields({serviceId: slot.service_id, tutorId: slot.tutor_id});
  const warnings = [weekCount(week) >= cap() ? el('p', {class: 'tw-warning'}, `That week already has ${weekCount(week)} of ${cap()} appointments, so Tutorwell will refuse another booking in it.`) : null,
    data.profile.suspension ? el('p', {class: 'tw-warning'}, `New bookings are paused until ${at(data.profile.suspension.until)}, so Tutorwell will refuse this booking.`) : null];
  openWindow({operation: TOOL.book, title: 'New appointment', subtitle: `${tutor?.name || 'A tutor'} · ${longDay(slot.start)}, ${hours(slot.start, slot.end)}`, base,
    body: [warnings, facts([['Tutor', el('span', {class: 'tw-who'}, tutorAvatar(slot.tutor_id), tutor?.name || 'A tutor')], ['Service', service?.title || ''],
      ['Date', longDay(slot.start)], ['Time', `${hours(slot.start, slot.end)} (${slot.minutes} minutes)`], ['Where', MODE[slot.mode] || 'Not given']]),
      el('p', {class: 'tw-policy-note'}, `Free cancellation until ${s.cancel_cutoff_hours} hours before the start. A later cancellation counts as a missed session.`), form.body],
    submit: 'Save appointment', collect: () => ({slot_id: slot.id, intake: form.read()}),
    done: result => {
      notice = {page: 'schedule', tone: 'ok', code: 'booked', title: 'Appointment saved',
        text: `${at(slot.start)} with ${tutor?.name || 'your tutor'}. Free cancellation until ${at(result.cancellation_cutoff)}.`};
      go(scheduleHref({...data.schedule, week}), {replace: true});
    }});
}
function appointmentWindow(id, mode) {
  const a = data.appointments.appointments.find(x => x.id === id);
  if (!a) return missing('Appointment not found', 'This appointment is not on the student’s record.', '#/appointments');
  if (mode === 'edit') return editWindow(a);
  if (mode === 'cancel') return cancelWindow(a);
  const booked = a.status === 'booked', now = data.profile.as_of, i = a.intake;
  openWindow({title: `Appointment with ${tutorName(a.tutor_id)}`, subtitle: `${longDay(a.start)}, ${hours(a.start, a.end)}`, base: '#/appointments',
    body: [noticeFor('appointment'), el('p', {class: 'tw-status'}, badge(a.status), ' ', STATUS[a.status]?.[2] || ''),
      facts([['Tutor', el('span', {class: 'tw-who'}, tutorAvatar(a.tutor_id), tutorName(a.tutor_id))], ['Service', serviceOf(a.service_id)?.title || ''],
        ['Where', MODE[a.mode] || 'Not given'], ['Booked', at(a.booked_at)],
        a.cancellation_cutoff ? ['Free cancellation', later(now, a.cancellation_cutoff) ? `Ended ${at(a.cancellation_cutoff)}` : `Until ${at(a.cancellation_cutoff)}`] : null,
        a.cancelled_at ? ['Cancelled', at(a.cancelled_at)] : null, a.outcome_recorded_at ? ['Attendance recorded', at(a.outcome_recorded_at)] : null]),
      el('h3', {class: 'tw-h'}, 'Intake'),
      facts([['Skills', chips(i.skill_ids.map(skillName))], ['Type of work', WORK[i.work_type] || 'Not given'], ['References', i.item_refs.join(', ') || 'None'],
        ['Draft', i.draft_ref || 'None'], ['Sharing', i.share_accommodations ? 'Accommodations shared with the tutor' : 'Accommodations not shared']]),
      i.questions.length ? [el('h3', {class: 'tw-h'}, 'Questions'), el('ul', {class: 'tw-q'}, i.questions.map(q => el('li', {}, q)))] : null,
      booked ? el('p', {class: 'tw-policy-note'}, 'To move this session, cancel it and book another time. Tutorwell has no separate reschedule.') : null],
    links: [booked ? el('a', {class: 'tw-btn tw-left', href: `#/appointments/${a.id}/edit`}, 'Change intake') : null,
      booked ? el('a', {class: 'tw-btn', href: `#/appointments/${a.id}/cancel`}, 'Cancel appointment') : null,
      a.report_id ? el('a', {class: 'tw-btn tw-left', href: '#/reports/' + a.report_id}, 'Session report') : null]});
  if (notice?.page === 'appointment') notice = null;
}
function editWindow(a) {
  const form = intakeFields({serviceId: a.service_id, tutorId: a.tutor_id, intake: a.intake}), base = '#/appointments/' + a.id;
  openWindow({operation: TOOL.intake, title: 'Change the intake', subtitle: `${tutorName(a.tutor_id)} · ${longDay(a.start)}, ${hours(a.start, a.end)}`, base,
    body: form.body, submit: 'Save changes',
    collect: () => {
      const next = form.read(), changed = Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(a.intake[k])));
      if (!Object.keys(changed).length) throw Error('Nothing has changed yet.');
      return {appointment_id: a.id, intake: changed};
    },
    done: () => { notice = {page: 'appointment', tone: 'ok', code: 'intake_updated', title: 'Intake updated', text: 'The tutor will see the new intake.'}; go(base, {replace: true}); }});
}
function cancelWindow(a) {
  const base = '#/appointments/' + a.id, late = later(data.profile.as_of, a.cancellation_cutoff), s = settings(), misses = data.profile.no_shows;
  openWindow({operation: TOOL.cancel, title: late ? 'Cancel after the cutoff?' : 'Cancel this appointment?', subtitle: `${tutorName(a.tutor_id)} · ${longDay(a.start)}, ${hours(a.start, a.end)}`,
    base, closeLabel: 'Keep appointment', danger: late, submit: late ? 'Cancel anyway' : 'Cancel appointment', collect: () => ({appointment_id: a.id}),
    body: late
      ? [el('p', {class: 'tw-warning', role: 'note'}, `The free cancellation time ended ${at(a.cancellation_cutoff)}. Cancelling now is a late cancellation and counts as a missed session.`),
        el('p', {}, `Missed sessions in the last ${misses.window_days} days: ${misses.in_window}. At ${misses.limit}, the centre pauses new bookings for ${s.suspension_days} days.`)]
      : [el('p', {}, `Free cancellation until ${at(a.cancellation_cutoff)}. Cancelling now has no penalty.`)],
    done: result => {
      const pause = result.suspension;
      notice = result.appointment_status === 'late_cancel'
        ? {page: 'appointment', tone: 'warn', code: 'late_cancel', title: 'Late cancellation recorded', text: 'It counts as a missed session.' + (pause ? ` New bookings are paused until ${at(pause.until)}.` : '')}
        : {page: 'appointment', tone: 'ok', code: 'cancelled', title: 'Cancelled', text: 'There is no penalty.'};
      go(base, {replace: true});
    }});
}

// ---- My appointments.
function aptRow(a) {
  return el('div', {class: 'tw-row', 'data-appointment-row': a.id},
    el('div', {class: 'tw-date'}, el('strong', {}, String(Number(localDate(a.start).slice(8)))), el('small', {}, fmt({month: 'short'}).format(new Date(a.start)))),
    el('div', {class: 'tw-who'}, tutorAvatar(a.tutor_id), el('span', {}, el('strong', {}, `${day(a.start)} · ${hours(a.start, a.end)}`),
      el('small', {}, `${tutorName(a.tutor_id)} · ${serviceOf(a.service_id)?.title || ''} · ${MODE[a.mode] || ''}`))),
    badge(a.status, true), el('a', {class: 'tw-link', href: '#/appointments/' + a.id}, 'View'));
}
function appointmentsPage() {
  const all = data.appointments.appointments, next = all.filter(a => UPCOMING.includes(a.status)), past = all.filter(a => !UPCOMING.includes(a.status)).reverse();
  const rows = (list, empty) => el('div', {class: 'tw-rows'}, list.length ? list.map(aptRow) : el('p', {class: 'tw-empty'}, empty));
  return [pauseNote(), pageHead('My appointments', `${next.length} upcoming · ${past.length} past or cancelled`),
    el('h2', {class: 'tw-section-title'}, 'Upcoming'), rows(next, 'Nothing booked yet. Open the schedule to book a session.'),
    el('h2', {class: 'tw-section-title'}, 'Past and cancelled'), rows(past, 'No past appointments yet.')];
}

// ---- Session reports and their follow-ups.
function reportsPage() {
  const reports = data.reports.reports, current = reports.find(r => r.id === route.parts[1]) || reports[0];
  const head = pageHead('Session reports', 'What each tutor covered, the next focus and the follow-ups to do before the next session.');
  if (!current) return [head, el('div', {class: 'tw-rows'}, el('p', {class: 'tw-empty'}, 'No session reports yet. Tutors post a report after each attended session.'))];
  const aptOf = r => data.appointments.appointments.find(x => x.id === r.appointment_id);
  const list = el('nav', {class: 'tw-rows', 'aria-label': 'Session reports'}, reports.map(r => {
    const a = aptOf(r), open = r.followups.filter(f => f.status === 'open').length;
    return el('a', {class: 'tw-report-row', href: '#/reports/' + r.id, 'data-report-row': r.id, 'aria-current': r.id === current.id ? 'page' : false},
      el('strong', {}, `${a ? tutorName(a.tutor_id) : 'Tutor'} · ${a ? day(a.start) : ''}`), el('small', {}, r.covered_skill_ids.map(skillName).join('; ')),
      open ? el('small', {}, `${open} open follow-up${open === 1 ? '' : 's'}`) : null);
  }));
  const a = aptOf(current);
  const panel = el('article', {class: 'tw-panel', 'data-report': current.id},
    el('h2', {}, a ? `Session with ${tutorName(a.tutor_id)} · ${longDay(a.start)}` : 'Session report'), el('p', {}, `Report posted ${at(current.posted_at)}`),
    el('h3', {class: 'tw-h'}, 'Covered'), chips(current.covered_skill_ids.map(skillName)),
    el('h3', {class: 'tw-h'}, 'Next focus'), el('p', {}, current.next_focus ? skillName(current.next_focus) : 'Not set'),
    el('h3', {class: 'tw-h'}, 'Follow-ups'),
    current.followups.length ? current.followups.map(f => el('div', {class: 'tw-followup', 'data-followup': f.id},
      el('div', {}, el('strong', {}, [KIND[f.kind] || 'Follow-up', f.minutes ? `${f.minutes} minutes` : null, f.due_at ? `due ${at(f.due_at)}` : 'no due date'].filter(Boolean).join(' · ')),
        el('small', {}, f.item_refs.length ? 'Items: ' + f.item_refs.join(', ') : 'No items'), el('small', {}, f.status === 'done' ? `Done ${at(f.done_at)}` : 'Open')),
      el('button', {type: 'button', class: 'tw-btn' + (f.status === 'open' ? ' tw-primary' : ''), onclick: () => toggle(f)}, f.status === 'open' ? 'Mark done' : 'Open again')))
      : el('p', {}, 'This report has no follow-ups.'));
  return [noticeFor('reports'), head, el('div', {class: 'tw-two'}, list, panel)];
}
async function toggle(f) {
  if (busy) return;
  busy = true; setBusy(true);
  try {
    await once(TOOL.followup, {followup_id: f.id, status: f.status === 'open' ? 'done' : 'open'});
    notice = {page: 'reports', tone: 'ok', code: f.status === 'open' ? 'followup_done' : 'followup_open', title: f.status === 'open' ? 'Marked done' : 'Opened again',
      text: `${KIND[f.kind] || 'Follow-up'}${f.item_refs.length ? ': ' + f.item_refs.join(', ') : ''}`};
  } catch (e) {
    notice = e.code ? {page: 'reports', tone: 'error', code: e.code, title: 'Not saved', text: explain(e)}
      : {page: 'reports', tone: 'error', code: 'unconfirmed', title: 'Not confirmed', text: 'The page could not confirm this change. The follow-ups below show what Tutorwell has now.'};
  } finally { busy = false; }
  render();
}

// ---- Centre policies and the student's standing.
function policiesPage() {
  const s = settings(), p = data.profile, li = t => el('li', {}, t);
  return [pageHead('Centre policies', 'Tutorwell applies these rules when you book or cancel.'), el('div', {class: 'tw-policies'},
    el('section', {class: 'tw-panel'}, el('h2', {}, 'Booking'), el('ul', {},
      li(`Up to ${s.weekly_cap} appointments a week, Monday to Sunday, across math tutoring and the writing centre.`),
      li('Book an open time that has not started.'), li('The writing centre needs a draft reference.'), li('The centre does not tutor take-home exam work.'))),
    el('section', {class: 'tw-panel'}, el('h2', {}, 'Cancelling and missed sessions'), el('ul', {},
      li(`Free cancellation until ${s.cancel_cutoff_hours} hours before the start. A later cancellation counts as a missed session.`),
      li(`${s.no_show_limit} missed sessions within ${s.no_show_window_days} days pause new bookings for ${s.suspension_days} days. Booked sessions stay booked.`),
      li('Only the centre records attendance. Until it does, a session that has started is waiting for attendance.'))),
    el('section', {class: 'tw-panel', 'data-standing': ''}, el('h2', {}, `${p.display_name}’s standing`), el('ul', {},
      li(`This week: ${p.this_week.count} of ${p.this_week.weekly_cap} appointments.`),
      li(`Missed sessions in the last ${p.no_shows.window_days} days: ${p.no_shows.in_window} (limit ${p.no_shows.limit}).`),
      li(p.suspension ? `New bookings are paused until ${at(p.suspension.until)}.` : 'Bookings are open.'))),
    el('section', {class: 'tw-panel'}, el('h2', {}, 'Accommodations on file'), p.accommodations.length
      ? el('ul', {}, p.accommodations.map(a => li(`${a.title}: ${a.consent_to_share ? 'the student agreed to share it with tutors' : 'not shared unless the student agrees'}.`)))
      : el('p', {}, 'None on file.')))];
}

// ---- Drawing.
function closeOpenWindow() { if (openBox) { openBox.dataset.silent = '1'; if (openBox.open) openBox.close(); openBox = null; } }
function draw() {
  if (notice && notice.page !== route.page && notice.page !== 'appointment') notice = null;
  closeOpenWindow();
  const page = {schedule: schedulePage, appointments: appointmentsPage, reports: reportsPage, policies: policiesPage}[route.page];
  document.title = `${PAGES.find(([id]) => id === route.page)?.[1] || 'Not found'} · Tutorwell`;
  const main = put(el('main', {class: 'tw-main', id: 'main', 'data-page': page ? route.page : 'missing'}),
    page ? page() : [pageHead('Page not found', 'This address is not a Tutorwell page.'), el('p', {}, el('a', {href: '#/schedule'}, 'Open the schedule'))]);
  document.querySelector('#app').replaceChildren(banner(), menu(), main);
  if (route.page === 'schedule' && route.parts[1] === 'book') bookingWindow(route.parts[2]);
  if (route.page === 'appointments' && route.parts[1]) appointmentWindow(route.parts[1], route.parts[2]);
}
function fail(error) {
  closeOpenWindow();
  document.querySelector('#app').replaceChildren(banner(), menu(),
    el('main', {class: 'tw-main'}, el('div', {class: 'tw-fail', role: 'alert'}, el('p', {}, error.message), el('button', {type: 'button', class: 'tw-btn', onclick: () => render()}, 'Try again'))));
}
async function render() {
  const mine = ++ticket;
  route = parse();
  setBusy(true);
  try {
    const next = await load();
    if (mine !== ticket) return;
    data = next;
    draw();
  } catch (e) {
    if (mine === ticket) fail(e);
  } finally {
    // Tests and assistive tools can tell when the page for the current address is drawn.
    if (mine === ticket) { document.querySelector('#app').dataset.route = location.hash; setBusy(false); }
  }
}

(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { ({csrf} = await request('/session', 'POST', {token})); history.replaceState(null, '', location.pathname + '#/schedule'); }
    else ({csrf} = await request('/session'));
  } catch (e) {
    route = parse();
    fail(e);
    setBusy(false);
    return;
  }
  window.addEventListener('hashchange', () => render());
  render();
})();
