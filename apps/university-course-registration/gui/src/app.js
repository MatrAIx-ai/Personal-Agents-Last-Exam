// The class schedule and registration pages: Catalog, Course detail, My schedule,
// Waitlists & offers, Academic record & rules, and Change review & activity.
//
// The page frame, the Catalog and the Course detail page follow the structure of
// the reference product's public class schedule: a strip of account links, a
// banner, a navigation bar; a filter column beside wide result rows; a narrow
// column of facts beside a wide column of sections. Each view has an address of
// its own, so a reload, the back button and a direct visit all show it again.
//
// This file owns only presentation. Every number on the page was read through
// the same Agent MCP tools an Agent uses, every write is one of them, and
// nothing is stored in the browser: the App's ledger is the single source of
// truth, and the address says which view of it is open.
//
// The page is written for the student. Rule codes, record identifiers, ledger
// versions and stored timestamps are not shown: a refusal is stated in words,
// a section is named by its course and label, and a time is written out. What a
// check needs to compare with the ledger is kept in attributes (data-failure,
// data-version, <time datetime>), not in the text.
//
// Everything on the page comes from one consistent read of the ledger, at one
// version. When a view is opened and the ledger turns out to be newer than the
// page, the page reads everything again. The ledger is shared with the MCP
// tools, so the page also looks at it every few seconds and when its window
// gets the focus, and follows a change made elsewhere without a click.
//
// No button writes at once. A button proposes a change; Change review shows
// what the App says would follow from it (change.preview: the resulting
// schedule, credits, overlaps and any rule it fails) and the student confirms
// or cancels it. The write then carries the version the preview was computed
// at, so a confirmation of something the ledger has since moved past is
// refused by the App (stale_version) and stores nothing. If no answer to a
// confirmation arrives, the page does not claim either outcome: it offers to
// send the identical request once more, which the App answers with its original
// result if it was stored, and stores nothing twice.
const APP = 'university-course-registration';
const T = name => APP + '.' + name;
const sameVersion = (a, b) => Boolean(a && b) && a.epoch === b.epoch && a.revision === b.revision;

// ---- building blocks ---------------------------------------------------------------
const fill = (node, attrs, children) => {
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class' && !(node instanceof SVGElement)) node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
};
const el = (name, attrs = {}, ...children) => fill(document.createElement(name), attrs, children);
const svg = (name, attrs = {}, ...children) => fill(document.createElementNS('http://www.w3.org/2000/svg', name), attrs, children);
const tag = text => el('span', {class: 'tag'}, text);
const link = (href, attrs, ...children) => el('a', {href, ...attrs}, ...children);
const line = (label, ...content) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, ...content));
const heading = text => el('h3', {}, text);
const note = text => el('p', {class: 'muted'}, text);
const lead = text => el('p', {class: 'lead'}, text);
const panel = (kind, attrs, title, ...content) => el('div', {class: 'panel ' + kind, ...attrs}, el('strong', {}, title), ...content);
const narrow = () => window.matchMedia('(max-width:760px)').matches;

// ---- the connection: the Host's session and its two routes -----------------------------
let csrf = '', tools = [];
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
// A refusal by the App carries its rule code; a failure of the connection carries none.
async function call(name, args) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(r.message || r.status), {code: r.status});
  return r;
}
const has = name => tools.some(t => t.name === T(name));

// ---- words -------------------------------------------------------------------------
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STAMP = /(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::\d\d(?:\.\d+)?)?(?:Z|[-+]\d\d:\d\d)/;
// A stored time in words, for example "Fri, Jan 23, 2026, 5:00 PM". The App stores every
// time with the university's own offset, so the date and hour written in it are the
// university's wall clock; nothing is converted to the browser's zone.
function when(stamp) {
  const m = STAMP.exec(stamp || '');
  if (!m) return stamp || '';
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  return WEEKDAY[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] + ', ' + MONTH[month - 1] + ' ' + day + ', ' + year + ', '
    + (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') + ' ' + (hour < 12 ? 'AM' : 'PM');
}
// The same, as an element that still carries the stored value.
const moment = stamp => el('time', {datetime: stamp}, when(stamp));
const clock = text => { const [h, m] = text.split(':').map(Number); return [(h % 12 || 12) + ':' + String(m).padStart(2, '0'), h < 12 ? 'AM' : 'PM']; };
const hours = (start, end) => { const [a, x] = clock(start), [b, y] = clock(end); return a + (x === y ? '' : ' ' + x) + '–' + b + ' ' + y; };
const dayName = d => d[0] + d.slice(1).toLowerCase();
const days = list => list.map(dayName).join('/');
const times = meetings => meetings.length ? meetings.map(m => days(m.days) + ' ' + hours(m.start, m.end)).join(', ') : 'No scheduled meetings';
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const seats = s => (s.available > 0 ? s.available + ' of ' + s.capacity + ' seats open' : 'Full (' + plural(s.capacity, 'seat') + ')')
  + (s.held ? ' · ' + s.held + ' held for a seat offer' : '');
const list = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];

// ---- what the page knows, all of it read from the App ----------------------------
// One consistent read: the student's schedule, waitlists, record and activity and the
// whole catalog, all at one version of the ledger.
let snapshot = {schedule: null, waitlist: null, record: null, activity: null, catalog: null, version: null};
// An earlier term on screen, read with term_id as it stood when it closed: {term, catalog, schedule, activity}.
// While one is shown, the page reads from it, and nothing in it can be changed.
let reading = null;
const catalog = () => (reading ? reading.catalog : snapshot.catalog) || [];
const sectionOf = id => {
  for (const course of catalog()) for (const section of course.sections) if (section.id === id) return {course, section};
  return null;
};
const sectionName = id => { const found = sectionOf(id); return found ? found.course.code + ' ' + found.section.label : 'another section'; };
const bundleName = ids => ids.map(id => { const found = sectionOf(id); return found ? found.section.label : 'a section'; }).join(' + ');
const courseBundle = ids => { const found = sectionOf(ids[0]); return (found ? found.course.code + ' ' : '') + bundleName(ids); };
const courseCode = id => { const course = catalog().find(c => c.id === id); return course ? course.code : 'a course'; };
const enrollments = () => reading ? reading.schedule.enrollments : snapshot.schedule ? snapshot.schedule.enrollments : [];
const enrollmentFor = course => enrollments().find(e => e.course_id === course.id) || null;
const entriesFor = course => (snapshot.waitlist && !reading ? snapshot.waitlist.entries : []).filter(e => e.course_id === course.id);
const offerFor = entry => (snapshot.waitlist ? snapshot.waitlist.offers : []).find(o => o.entry_id === entry.id) || null;
// An offer past its deadline can no longer be answered; the page says so wherever it would say "offered".
const offerTag = offer => tag(offer.expired ? 'Offer deadline passed' : 'Seat offered');
const sameBundle = (a, b) => a.length === b.length && a.every(id => b.includes(id));
const pairs = conflicts => conflicts.map(([a, b]) => sectionName(a) + ' and ' + sectionName(b)).join('; ');
// Where the student stands with a course, as the tags shown beside it.
function standingTags(course) {
  // In an earlier term what the student held at its close is what they completed.
  if (reading) return [enrollmentFor(course) ? tag('Completed') : null];
  const enrollment = enrollmentFor(course), entries = entriesFor(course), offer = entries.map(offerFor).find(Boolean);
  return [enrollment ? tag('Enrolled') : null, offer ? offerTag(offer) : entries.length ? tag('On waitlist') : null];
}

// The App's own sentence, when it can be shown to a student as it is: times are written
// out and sections named. A sentence that still carries a record identifier, a rule code
// or the App's internal vocabulary is not shown; the page's own wording is used instead.
const INTERNAL = /\b(?:sec|enr|off|wl|evt|ntc|crs|stu)-[\w-]+|\b[a-z]+(?:_[a-z]+)+\b|\[[^\]]*\]|\bledger\b/;
function plain(text) {
  if (!text) return null;
  const out = text.replace(new RegExp(STAMP.source, 'g'), stamp => when(stamp))
    .replace(/\bsec-[\w-]+/g, id => { const found = sectionOf(id); return found ? found.course.code + ' ' + found.section.label : id; })
    .replace(/\b(MON|TUE|WED|THU|FRI|SAT|SUN)\b/g, dayName)
    .replace(/\b(\d\d:\d\d)-(\d\d:\d\d)\b/g, (all, start, end) => hours(start, end))
    .replace(/\bbundle\b/g, 'combination');
  return INTERNAL.test(out) ? null : out;
}

// Why a change cannot be made, in the student's words. Each rule the App can report has a
// short name and a sentence. Where the App sends the facts with the refusal (which sections
// overlap, which prerequisite is missing, which section is full) the sentence states them.
const REASONS = {
  time_conflict: ['Time conflict', f => f.conflicts && f.conflicts.length
    ? 'These classes would meet at the same time: ' + pairs(f.conflicts) + '.' : 'It would meet at the same time as another of your classes.'],
  credit_limit_exceeded: ['Over the credit limit', 'This would put you over your credit limit for the term.', true],
  prerequisite_missing: ['Prerequisite not completed', f => f.missing_prerequisites && f.missing_prerequisites.length
    ? 'This course requires ' + list(f.missing_prerequisites) + ', which you have not completed.' : 'You have not completed a course this one requires.'],
  section_full: ['Section full', f => (f.full_section_ids && f.full_section_ids.length
    ? 'No seat is open in ' + list(f.full_section_ids.map(sectionName)) + '.' : 'No seat is open in one of these sections.')
    + (f.offer_id ? ' A seat is being held for your seat offer: accept it in Waitlists & offers.' : '')],
  duplicate_enrollment: ['Already enrolled', 'You are already enrolled in this course. To change sections, use a swap.', true],
  swap_required: ['Already enrolled', 'You are enrolled in this course. To change its sections, start a swap from My schedule.'],
  pending_swap_exists: ['A swap is already pending', 'This enrollment already has a pending swap. Leave that waitlist before starting another.'],
  seats_available: ['Seats are open', 'There is nothing to wait for: a seat is open now. Enroll or swap directly.'],
  registration_closed: ['Registration closed', 'Registration for this course is not open now.', true],
  withdrawal_closed: ['Withdrawal deadline passed', 'The deadline to withdraw from or swap out of a course has passed.', true],
  invalid_bundle: ['Sections do not go together', 'These sections cannot be taken together as chosen.', true],
  offer_expired: ['Offer deadline passed', 'The deadline for this seat offer has passed, so it can no longer be accepted or declined.'],
  offer_not_live: ['Offer no longer open', 'This seat offer has already been answered or closed.'],
  not_found: ['Not available', 'This is not available in your account.'],
  invalid_state: ['Cannot be changed now', 'This cannot be changed right now. Press Refresh to see where things stand.'],
  stale_version: ['Something changed', 'Something changed after you reviewed this, so nothing was saved. Review it again before confirming.'],
  permission_denied: ['Not permitted', 'Your account is not allowed to do this.']
};
const UNKNOWN = ['Cannot be done', 'The registration system did not allow this.'];
function reason(failure) {
  const [title, text, appSentence] = REASONS[failure.code] || UNKNOWN;
  if (typeof text === 'function') return [title, text(failure)];
  return [title, (appSentence && plain(failure.message)) || text];
}
const refusal = (failure, attr) => { const [title, text] = reason(failure); return panel('bad', {role: 'note', [attr]: failure.code}, title, el('p', {}, text)); };

// What the student did, and what they were told, in words.
const DID = {
  'enrollment.enroll': 'Enrolled in', 'enrollment.withdraw': 'Withdrew from', 'enrollment.swap': 'Swapped to', 'waitlist.join': 'Joined the waitlist for',
  'waitlist.leave': 'Left the waitlist for', 'offer.accept': 'Accepted a seat in', 'offer.decline': 'Declined a seat in'
};
const did = r => (r.action === 'waitlist.join' && r.refs.enrollment_id ? 'Joined the waitlist to swap to' : DID[r.action] || 'Changed') + ' '
  + (r.refs.section_ids ? courseBundle(r.refs.section_ids) : courseCode(r.refs.course_id));
const NOTICES = {
  offer_issued: ['Seat offered', n => 'A seat in ' + courseCode(n.refs.course_id) + ' is being held for you' + (n.refs.expires_at ? ' until ' + when(n.refs.expires_at) : '')
    + '. It is not an enrollment yet: accept or decline it in Waitlists & offers.' + (n.refs.enrollment_id ? ' Accepting replaces your current enrollment; until then you keep it.' : '')],
  offer_expired: ['Seat offer expired', n => 'Your seat offer for ' + courseCode(n.refs.course_id) + ' ended' + (n.refs.expires_at ? ' on ' + when(n.refs.expires_at) : '')
    + ' without an answer. The seat was released and you are no longer on that waitlist.' + (n.refs.enrollment_id ? ' Your current enrollment is unchanged.' : '')],
  section_rescheduled: ['Class time changed', n => plain((n.text || '').replace(/ and hold offer [\w-]+,/, ' and have a seat offer,'))
    || 'The meeting time of a ' + courseCode(n.refs.course_id) + ' section was changed.'],
  swap_cancelled: ['Pending swap cancelled', n => plain(n.text) || 'Your pending swap into ' + courseCode(n.refs.course_id) + ' was cancelled.']
};
function told(n) {
  const known = NOTICES[n.kind];
  return known ? [known[0] + ' · ' + courseCode(n.refs.course_id), known[1](n)] : ['Notice', plain(n.text) || 'Something changed in your registration.'];
}

// ---- the page frame ----------------------------------------------------------------
const app = document.querySelector('#app');
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const who = link('/record', {class: 'who', hidden: ''});
const siteName = link('/', {class: 'site-name'}, 'Class Schedule');
const termNow = el('nav', {class: 'term-switch', 'aria-label': 'Term'});
const nav = el('nav', {class: 'primary', 'aria-label': 'Registration'}, el('div', {class: 'wrap'}));
const view = el('main', {id: 'view'});
const foot = el('footer', {}, el('div', {class: 'wrap'}));
const NAV = [['catalog', 'Catalog', '/'], ['schedule', 'My schedule', '/schedule'], ['waitlists', 'Waitlists & offers', '/waitlists'],
  ['record', 'Academic record & rules', '/record'], ['review', 'Change review & activity', '/changes'], ['reference', 'Real courses', '/reference']];
// The pending reads and writes; the page says it is busy until the last one has ended.
let pending = 0;
const begin = () => { pending++; app.setAttribute('aria-busy', 'true'); };
const end = () => { pending = Math.max(0, pending - 1); if (!pending) app.setAttribute('aria-busy', 'false'); };
function showError(error) { status.textContent = error.message; status.dataset.error = 'true'; }
// The line at the top never shows an identifier or a rule code either.
const say = error => showError(Error(error && error.code ? reason({code: error.code})[1]
  : 'The page could not reach the registration system. Check the connection and press Refresh.'));
function frame() {
  app.replaceChildren(
    el('div', {class: 'site-head'},
      el('div', {class: 'utility'}, el('div', {class: 'wrap'}, status, who,
        el('button', {type: 'button', onclick: () => refresh()}, 'Refresh'))),
      el('div', {class: 'masthead'}, el('div', {class: 'wrap'}, siteName, termNow)),
      nav),
    view, foot);
}
// Whose registration this is, which university and which term: from the academic record.
function identity(current) {
  const record = snapshot.record;
  if (record) {
    who.hidden = false;
    who.dataset.identity = record.student.id;
    who.replaceChildren(el('strong', {}, record.student.name), el('small', {}, record.university.name + ' · ' + record.term.name));
    siteName.replaceChildren(el('small', {}, record.university.name), 'Class Schedule');
    foot.firstChild.replaceChildren(record.university.name + ' · ' + shownTerm().name + ' · All times are ' + record.university.timezone.replace(/_/g, ' ').replace(/^.*\//, '') + ' time.');
  }
  // The counts beside the navigation are the current term's; an earlier term shows none, so the two are never mixed.
  const counts = reading ? {} : {schedule: enrollments().length, waitlists: new Set((snapshot.waitlist ? snapshot.waitlist.entries : []).map(e => e.course_id)).size};
  // While an earlier term is shown, the views it has stay in it; Waitlists and the academic record belong to the current term.
  nav.firstChild.replaceChildren(...NAV.map(([id, label, href]) => link(TERM_VIEWS.has(id) ? inTerm(href) : href, {'aria-current': id === current ? 'page' : false, 'data-nav': id},
    el('span', {}, label), el('small', {}, counts[id] ? String(counts[id]) : ''))));
}

// ---- terms ------------------------------------------------------------------------------
// The terms record.get lists: the current one, open for registration, then earlier ones, newest
// first. An earlier term is read once with term_id and kept: it closed, so it does not change.
const terms = () => snapshot.record && snapshot.record.terms ? snapshot.record.terms : [];
const currentTerm = () => terms().find(t => t.current) || (snapshot.record ? {...snapshot.record.term, current: true} : null);
const shownTerm = () => reading ? reading.term : currentTerm();
// The views an earlier term can be looked at in: its catalog, a class, the student's schedule and record of changes.
const TERM_VIEWS = new Set(['catalog', 'course', 'schedule', 'review']);
const PAST = new Map();
function readTerm(id) {
  const asked = Promise.all(['catalog.search', 'schedule.get', 'activity.list'].map(name => call(T(name), {term_id: id})))
    .then(([found, schedule, activity]) => {
      const done = {term: {...terms().find(t => t.id === id), ...found.term}, catalog: found.courses, schedule, activity};
      PAST.set(id, done);
      return done;
    }, error => { PAST.delete(id); throw error; });
  PAST.set(id, asked);
  return asked;
}
// The same view in another term. Waitlists and the academic record belong to the current term,
// so from them an earlier term opens at its catalog.
function termHref(r, term) {
  const q = term.current ? '' : '?term=' + encodeURIComponent(term.id);
  if (r.view === 'course') return '/class/' + encodeURIComponent(r.code) + q;
  if (r.view === 'schedule') return '/schedule' + q;
  if (r.view === 'review') return '/changes' + q;
  if (term.current && r.view !== 'catalog') return location.pathname;
  return '/' + q;
}
function termSwitch(r) {
  const shown = shownTerm();
  termNow.replaceChildren(el('span', {class: 'label'}, 'Term'), ...terms().map(t => link(termHref(r, t),
    {'data-term': t.id, 'aria-current': shown && shown.id === t.id ? 'true' : false},
    el('span', {}, t.name), el('small', {}, t.current ? 'Registration closes ' + when(t.registration.closes_at) : 'Ended'))));
}
// Said at the top of every view of an earlier term.
const pastNote = r => el('div', {class: 'wrap past-note'}, panel('hold', {role: 'note', 'data-past-term': reading.term.id}, reading.term.name + ' has ended',
  el('p', {}, 'You are looking at ' + reading.term.name + ' as it was when it closed: its classes and your own registration. Nothing in it can be changed.'),
  el('div', {class: 'actions'}, open('Back to ' + currentTerm().name, termHref(r, currentTerm()), true))));

// ---- addresses -------------------------------------------------------------------------
// One address per view. Catalog filters are in the query, so a search can be reloaded,
// linked and gone back to.
const WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const slug = code => encodeURIComponent(String(code).toLowerCase());
const inTerm = href => href + (reading ? (href.includes('?') ? '&' : '?') + 'term=' + encodeURIComponent(reading.term.id) : '');
const classUrl = course => inTerm('/class/' + slug(course.code));
const courseBy = code => catalog().find(c => c.code.toLowerCase() === String(code || '').toLowerCase()) || null;
function route() {
  let parts;
  try { parts = location.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { return {view: 'missing'}; }
  const q = new URLSearchParams(location.search), term = q.get('term') || null;
  return {...viewOf(parts, q), term};
}
function viewOf(parts, q) {
  if (!parts.length) {
    return {view: 'catalog', filters: {query: (q.get('q') || '').trim().slice(0, 100), department: q.get('department') || '',
      days: (q.get('days') || '').split(',').filter(d => WEEK.includes(d)), open: q.get('open') === '1',
      credits: q.get('credits') || '', format: ['lab', 'lecture'].includes(q.get('format')) ? q.get('format') : '',
      mine: ['enrolled', 'waitlist'].includes(q.get('mine')) ? q.get('mine') : ''}};
  }
  if (parts[0] === 'class' && parts.length === 2) return {view: 'course', code: parts[1]};
  if (parts[0] === 'schedule' && parts.length < 3) return {view: 'schedule', code: parts[1] || null};
  if (parts[0] === 'waitlists' && parts.length < 3) return {view: 'waitlists', code: parts[1] || null};
  if (parts[0] === 'record' && parts.length === 1) return {view: 'record'};
  if (parts[0] === 'changes' && parts.length === 1) return {view: 'review'};
  if (parts[0] === 'reference' && parts.length === 1) return {view: 'reference'};
  return {view: 'missing'};
}
// A link stays in the term on screen unless it names another; the current term needs no name.
function catalogUrl(f) {
  const q = new URLSearchParams(), term = f.term !== undefined ? f.term : reading ? reading.term.id : '';
  if (term) q.set('term', term);
  if (f.query) q.set('q', f.query);
  if (f.department) q.set('department', f.department);
  if (f.days.length) q.set('days', WEEK.filter(d => f.days.includes(d)).join(','));
  if (f.open) q.set('open', '1');
  if (f.credits) q.set('credits', f.credits);
  if (f.format) q.set('format', f.format);
  if (f.mine) q.set('mine', f.mine);
  const text = q.toString();
  return '/' + (text ? '?' + text : '');
}
// Bring the view the student has just opened to the top of the screen: now, and once more
// when what it reads has arrived, because until then the page may be too short to scroll.
let reveal = false;
// On a phone a course page opens at its title, which its facts and its options follow; another view opens at what it shows.
const scrollToView = () => {
  const target = narrow() && document.querySelector(document.body.dataset.view === 'course' ? '.title-band' : '.detail');
  if (target) target.scrollIntoView({block: 'start'}); else window.scrollTo(0, 0);
};
function go(path, {replace = false, show = true} = {}) {
  if (path !== location.pathname + location.search) history[replace ? 'replaceState' : 'pushState'](null, '', path);
  render();
  reveal = show;
  if (show) scrollToView();
}
// Anything the student does next ends the wish to scroll for the view opened before.
document.addEventListener('click', () => { reveal = false; keep = null; }, true);
// A link to another view of this page changes the address and draws the view; it does not load the page again.
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const a = event.target.closest && event.target.closest('a[href]');
  if (!a || a.target || a.origin !== location.origin) return;
  event.preventDefault();
  if (a.classList.contains('locked')) return;
  if (a.dataset.jump) { const target = document.getElementById(a.dataset.jump); if (target) target.scrollIntoView({block: 'start'}); return; }
  // A filter keeps the reader where they are; opening a page or a row of a list shows what it opened.
  go(a.pathname + a.search, {show: !a.closest('.filters, .chips, .subjects')});
});
window.addEventListener('popstate', () => render());

// ---- reading the ledger ------------------------------------------------------------------
// The reads must report the same ledger version; if a change landed between them they are read again.
async function load() {
  const read = (name, args = {}) => has(name) ? call(T(name), args) : Promise.resolve(null);
  for (let attempt = 0; ; attempt++) {
    const [schedule, waitlist, record, activity, all] = await Promise.all([read('schedule.get'), read('waitlist.list'), read('record.get'), read('activity.list'), read('catalog.search')]);
    const versions = [schedule, waitlist, record, activity, all].filter(Boolean).map(r => r.version);
    const consistent = versions.length > 0 && versions.every(v => sameVersion(v, versions[0]));
    if (consistent || attempt === 2) return {schedule, waitlist, record, activity, catalog: all ? all.courses : null, version: consistent ? versions[0] : null};
  }
}
async function refresh() {
  begin();
  try {
    tools = (await request('/api/tools')).tools;
    snapshot = await load();
    render();
    status.textContent = 'All changes saved';
    delete status.dataset.error;
  } catch (error) { say(error); }
  finally { end(); }
}
// The ledger is shared: an Agent working through MCP, or an event the university applies,
// can change it while a page is open. So the page looks at it again every few seconds while
// it is visible, and when its window gets the focus, with one small read; only when the
// ledger has moved on does it read everything again, keeping the reader where they were.
// It does not look while the student is typing or while a read or a write is under way.
// The number of looks is kept in an attribute, for a check that must act between two.
const LOOK_EVERY = 3000;
let looking = false, keep = null;
async function look() {
  const typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
  // A confirmation with no answer waits for the student to try again or cancel; the page does not move under it.
  const waiting = Boolean(proposal && proposal.error && !proposal.error.code);
  if (looking || pending || acting || typing || waiting || !tools.length || !has('schedule.get') || document.visibilityState !== 'visible') return;
  looking = true;
  try {
    const seen = await call(T('schedule.get'), {});
    if (!pending && !acting && !sameVersion(seen.version, snapshot.version)) {
      keep = window.scrollY;
      await refresh();
      if (keep != null) window.scrollTo(0, keep);
    }
  } catch { /* a look that fails says nothing; the next thing the student does reports the connection */ }
  finally { looking = false; app.dataset.checked = String(Number(app.dataset.checked || 0) + 1); }
}
setInterval(look, LOOK_EVERY);
window.addEventListener('focus', look);
document.addEventListener('visibilitychange', look);

// A part of a view that is read when it is shown. The same read tells whether the page is
// still current: if the ledger has moved on since the page was read, everything is read
// again before anything is shown from two versions.
let catchUps = 0;
function current(read, id, draw = () => []) {
  const more = el('div', {'data-detail': id}, note('Loading…'));
  begin();
  read().then(detail => {
    if (!more.isConnected) return undefined;
    if (sameVersion(detail.version, snapshot.version)) {
      catchUps = 0;
      more.replaceChildren(...draw(detail));
      if (reveal) { reveal = false; scrollToView(); }
      else if (keep != null) window.scrollTo(0, keep);
      return undefined;
    }
    if (catchUps++ < 2) return refresh();
    more.replaceChildren(note('This page is out of date. Press Refresh.'));
    return undefined;
  }).catch(say).finally(end);
  return more;
}
const withTerm = args => reading ? {...args, term_id: reading.term.id} : args;
const withDetail = (course, draw) => current(() => call(T('course.get'), withTerm({id: course.id})), course.id, draw);

// ---- proposing, reviewing and confirming a change --------------------------------
// The one change under review, and the last one saved. Both live in the page
// only: a reload forgets them, which is the same as cancelling.
let proposal = null, outcome = null, acting = false;
const attempts = new Map();

// A button that proposes one operation. `preview` names the change for
// change.preview where the App can preview it (enroll, withdraw, swap, accept an
// offer); for the queue operations it is absent and `effect` says in words what
// confirming will do. `done` is the sentence shown once it is saved.
function operation(label, tool, args, course, {title, done, preview = null, effect = '', primary = false}) {
  if (reading || !has(tool) || !snapshot.version) return null;
  const button = el('button', {type: 'button', class: primary ? 'primary' : '', 'data-propose': tool}, label);
  button.addEventListener('click', async () => {
    if (acting) return;
    acting = true; begin();
    proposal = {title, done, tool, args, preview, effect, course_id: course.id, seen: snapshot.version, result: null, error: null};
    outcome = null;
    try {
      if (preview && has('change.preview')) proposal.result = await call(T('change.preview'), preview);
    } catch (error) { proposal.error = error; }
    acting = false;
    go('/changes');
    end();
  });
  return button;
}
// The version a confirmation is checked against: the preview's, or the page's own read where there is no preview.
const reviewedAt = () => proposal.result ? proposal.result.version : proposal.seen;

async function confirm() {
  if (acting || !proposal) return;
  const payload = {...proposal.args, expected_version: reviewedAt()}, key = proposal.tool + JSON.stringify(payload);
  if (!attempts.has(key)) attempts.set(key, 'web-' + crypto.randomUUID());
  acting = true; begin();
  try {
    const result = await call(T(proposal.tool), {...payload, request_id: attempts.get(key)});
    attempts.delete(key);
    // The enrollment a swap replaces is named now, while the page still holds it.
    const replaced = result.replaced_id ? enrollments().find(e => e.id === result.replaced_id) : null;
    outcome = {done: proposal.done, tool: proposal.tool, result, replaced: replaced ? replaced.code + ' ' + replaced.sections.map(s => s.label).join(' + ') : null};
    proposal = null;
    acting = false;
    await refresh();
    reveal = true; scrollToView();
  } catch (error) {
    acting = false;
    proposal.error = error;
    if (error.code) say(error); else showError(Error('No answer was received. See below.'));
    render();
  }
  end();
}
// Compute the preview again at the ledger's current state, after reading the page again.
async function previewAgain() {
  if (acting || !proposal) return;
  acting = true; begin();
  try {
    await refresh();
    proposal.error = null; proposal.seen = snapshot.version; proposal.result = null;
    if (proposal.preview) proposal.result = await call(T('change.preview'), proposal.preview);
  } catch (error) { proposal.error = error; }
  acting = false;
  render();
  reveal = true; scrollToView();
  end();
}
const act = (label, run, primary, name) => el('button', {type: 'button', class: primary ? 'primary' : '', ...(name ? {'data-operation': name} : {}), onclick: run}, label);
// A link, drawn as a button, that only opens another view.
const open = (label, href, primary) => link(href, {class: 'button' + (primary ? ' primary' : '')}, label);

// ---- parts shared by the views ------------------------------------------------------------
// The band under the navigation: the term, and what this page is.
const titleBand = name => el('div', {class: 'title-band'},
  el('span', {class: 'term'}, shownTerm() ? shownTerm().name : 'This term'), el('h1', {class: 'page-code'}, name));
// A page in two columns: a narrow one of facts and lists, a wide one for what is selected.
const twoColumns = (name, side, main, anchors = null) => el('div', {class: 'wrap'}, titleBand(name), anchors,
  el('div', {class: 'class-layout'}, el('div', {class: 'class-side'}, ...side), el('div', {class: 'class-main detail'}, main)));
// A row of a list: a course of the student's, a completed course, a change, a notice.
const item = (title, subtitle, attrs = {}, ...more) => el(attrs.href ? 'a' : 'div', {class: 'record', ...attrs},
  el('span', {class: 'record-title'}, title), el('span', {class: 'record-subtitle'}, subtitle), ...more);
const sideList = (label, rows) => el('div', {class: 'side-list', id: 'records', 'aria-label': label}, ...rows);

// Two classes that meet at the same time, and, where a change by the university made them do so, that change.
function conflictText(conflict) {
  const [a, b] = conflict.section_ids, cause = conflict.caused_by;
  return sectionName(a) + ' and ' + sectionName(b) + ' meet at the same time.' + (cause
    ? ' This began when the university moved ' + sectionName(cause.section_id) + ' on ' + when(cause.replaced_at) + '. You are still enrolled in both.' : '');
}
const conflictNote = conflict => panel('bad', {role: 'note', 'data-conflict': conflict.section_ids.join(' '), ...(conflict.caused_by ? {'data-event': conflict.caused_by.event_id} : {})},
  'Time conflict', el('p', {}, conflictText(conflict)));

// What a view says when it has nothing to show.
const NO_MATCH = ['No courses found', 'Try a different search.'];
const NOTHING = {
  schedule: ['No enrollments yet', 'Courses you enroll in appear here.'],
  waitlists: ['You are not on a waitlist', 'When a course is full, you can join its waitlist from its course page.']
};
const nothingHere = which => el('div', {class: 'empty'}, el('h3', {}, NOTHING[which][0]), el('p', {}, NOTHING[which][1]),
  el('div', {class: 'actions'}, open('Browse courses', '/', true)));

// ---- the ways a course can be taken, with the change each one allows ------------------
// One way of taking a course (a lecture, or a lecture with a lab), what stands in its way, and the one thing to do about it.
// The row says first where the student stands with it, then when it meets and how many seats are open.
const option = (attrs, title, when_, state, ...controls) => el('div', {class: 'option', ...attrs},
  el('div', {}, el('span', {class: 'option-title'}, title), el('span', {class: 'option-state standing', 'data-state': ''}, state), when_ ? el('span', {class: 'option-state'}, when_) : null),
  controls.some(Boolean) ? el('div', {class: 'actions'}, ...controls.filter(Boolean)) : null);
const queueEffect = 'You join at the end of the waitlist. This holds no seat and adds no credits. When a seat opens, it is offered to the first student in line who can take it.';
const pendingEffect = held => 'You join the waitlist at its end, to swap. You keep your current enrollment (' + courseBundle(held.sections.map(s => s.id))
  + ') until the swap goes through, and you keep it if you leave the waitlist or let an offer lapse.';
function bundleLines(detail) {
  const course = detail.course, held = enrollmentFor(course), entries = entriesFor(course);
  const table = new Map(course.sections.map(s => [s.id, s]));
  // An earlier term: the ways the course could be taken then, which one the student took, and no change.
  if (reading) {
    return detail.bundles.map(bundle => {
      const ids = bundle.section_ids, label = ids.map(id => table.get(id).label).join(' + ');
      const meets = ids.map(id => (ids.length > 1 ? table.get(id).label + ' ' : '') + times(table.get(id).meetings)).join(' · ');
      const took = held && sameBundle(held.sections.map(s => s.id), ids);
      return option({'data-bundle': ids.join(' ')}, label, [meets], took ? 'You completed the course in ' + (ids.length === 1 ? 'this section' : 'these sections') : 'Registration closed');
    });
  }
  return detail.bundles.map(bundle => {
    const ids = bundle.section_ids, label = ids.map(id => table.get(id).label).join(' + '), name = course.code + ' ' + label;
    const meets = ids.map(id => (ids.length > 1 ? table.get(id).label + ' ' : '') + times(table.get(id).meetings)).join(' · ');
    const waitingHere = entries.find(entry => sameBundle(entry.section_ids, ids));
    // For a swap only the sections not already held need a seat.
    const needed = held ? ids.filter(id => !held.sections.some(s => s.id === id)) : ids;
    const full = needed.filter(id => table.get(id).available < 1).map(id => table.get(id).label);
    const noSeat = list(full) + (full.length === 1 ? ' is full' : ' are full');
    let state, control = null;
    if (held && sameBundle(held.sections.map(s => s.id), ids)) state = 'You are enrolled in ' + (ids.length === 1 ? 'this section' : 'these sections');
    else if (waitingHere) {
      const offer = offerFor(waitingHere);
      state = !offer ? 'You are on the waitlist, position ' + waitingHere.rank : offer.expired ? 'Your seat offer passed its deadline' : 'A seat is being held for you';
      control = open(offer && !offer.expired ? 'Answer the offer' : 'View waitlist', '/waitlists/' + slug(course.code), Boolean(offer && !offer.expired));
    }
    else if (held && !full.length) {
      state = 'Seats open';
      control = operation('Swap to ' + label, 'enrollment.swap', {id: held.id, section_ids: ids}, course,
        {title: 'Swap ' + course.code + ' to ' + label, done: 'You swapped ' + course.code + ' to ' + label, preview: {action: 'swap', id: held.id, section_ids: ids}, primary: true});
    }
    else if (held) {
      state = noSeat + '. You keep your current sections while you wait.';
      control = operation('Wait to swap to ' + label, 'waitlist.join', {section_ids: ids, swap_from_enrollment_id: held.id}, course,
        {title: 'Wait to swap ' + course.code + ' to ' + label, done: 'You are waiting to swap ' + course.code + ' to ' + label, effect: pendingEffect(held)});
    }
    else if (!full.length) {
      state = 'Seats open';
      control = operation('Enroll in ' + label, 'enrollment.enroll', {section_ids: ids}, course,
        {title: 'Enroll in ' + name, done: 'You are enrolled in ' + name, preview: {action: 'enroll', section_ids: ids}, primary: true});
    }
    else {
      state = noSeat;
      control = operation('Join waitlist for ' + label, 'waitlist.join', {section_ids: ids}, course,
        {title: 'Join the waitlist for ' + name, done: 'You joined the waitlist for ' + name, effect: queueEffect, primary: true});
    }
    const open_ = ids.map(id => { const s = table.get(id); return s.label + ': ' + (s.available > 0 ? s.available + ' of ' + s.capacity + ' seats open' : 'full'); }).join(' · ');
    return option({'data-bundle': ids.join(' ')}, label, [meets, el('span', {class: 'option-seats'}, open_)], state, control);
  });
}

// Taking this course in place of one the student holds in another course: a swap
// when the combination has seats, a pending swap that keeps the place when it does not.
function replacement(detail) {
  const course = detail.course, mine = enrollments().filter(e => e.course_id !== course.id);
  if (reading || enrollmentFor(course) || entriesFor(course).length || !mine.length) return [];
  const table = new Map(course.sections.map(s => [s.id, s]));
  const lines = mine.map(held => {
    const giving = held.code + ' ' + held.sections.map(s => s.label).join(' + ');
    const controls = detail.bundles.map(bundle => {
      const ids = bundle.section_ids, label = ids.map(id => table.get(id).label).join(' + '), target = course.code + ' ' + label;
      return bundle.available
        ? operation('Swap for ' + label, 'enrollment.swap', {id: held.id, section_ids: ids}, course,
          {title: 'Swap ' + held.code + ' for ' + target, done: 'You swapped ' + held.code + ' for ' + target, preview: {action: 'swap', id: held.id, section_ids: ids}})
        : operation('Wait to swap for ' + label, 'waitlist.join', {section_ids: ids, swap_from_enrollment_id: held.id}, course,
          {title: 'Wait to swap ' + held.code + ' for ' + target, done: 'You are waiting to swap ' + held.code + ' for ' + target, effect: pendingEffect(held)});
    }).filter(Boolean);
    return controls.length ? option({'data-replace': held.id}, 'Give up ' + giving, null, 'You keep it unless the swap goes through', ...controls) : null;
  }).filter(Boolean);
  return lines.length ? [heading('Take this course in place of another'),
    note('One change gives up a course you hold and takes this one. If it cannot be made, you keep the course you have.'), ...lines] : [];
}

// ---- view 1: Catalog: a filter column beside the classes found ---------------------------
// A picture stands beside each class, one per department, as the reference shows one per
// subject. The pictures are drawn by dev/generate-artwork.cjs; a department without one
// of its own gets one of four spares, always the same one.
const ART = ['biology', 'chemistry', 'computer-science', 'economics', 'english', 'history', 'mathematics', 'music', 'philosophy', 'physics', 'psychology', 'statistics'];
function picture(department) {
  const name = department.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (ART.includes(name)) return '/art/' + name + '.png';
  let sum = 0;
  for (const ch of name) sum = (sum * 31 + ch.charCodeAt(0)) % 1000;
  return '/art/spare-' + (sum % 4 + 1) + '.png';
}
const FORMAT = {lab: 'Lecture + lab', lecture: 'Lecture only'};
const formatOf = course => course.requires_lab ? 'lab' : 'lecture';
// The filters the App applies itself (text, department, days, open seats) are sent to it;
// the rest are facts already on the page and are applied here.
// In an earlier term nothing is open and nothing is the student's to change, so those two filters do not apply.
const searchArgs = f => withTerm({...(f.query ? {query: f.query} : {}), ...(f.department ? {department: f.department} : {}),
  ...(f.days.length ? {days: f.days} : {}), ...(f.open && !reading ? {open_only: true} : {})});
const kept = (f, course) => (!f.credits || String(course.credits) === f.credits) && (!f.format || formatOf(course) === f.format)
  && (!f.mine || reading || (f.mine === 'enrolled' ? Boolean(enrollmentFor(course)) : entriesFor(course).length > 0));
const tally = (courses, of) => { const counts = new Map(); for (const c of courses) counts.set(of(c), (counts.get(of(c)) || 0) + 1); return [...counts].sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'en', {numeric: true})); };

function resultRow(listed) {
  // The copy read together with the schedule and the waitlists, so one row never mixes two versions.
  const course = catalog().find(c => c.id === listed.id) || listed, term = shownTerm() ? shownTerm().name : '';
  const lectures = course.sections.filter(s => s.kind === 'lecture'), href = classUrl(course);
  return el('li', {class: 'result record', 'data-record-id': course.id},
    el('img', {class: 'thumb', src: picture(course.department), alt: '', width: '154', height: '115', loading: 'lazy'}),
    el('p', {class: 'result-kicker'}, el('span', {class: 'term'}, term),
      link(href, {class: 'code'}, course.code + ' · ' + (lectures.length === 1 ? lectures[0].label : plural(lectures.length, 'lecture'))),
      ' offered through ', link(catalogUrl({...NO_FILTERS, department: course.department}), {}, course.department)),
    el('h2', {}, link(href, {}, course.title)),
    el('div', {class: 'tags'}, ...standingTags(course)),
    el('p', {class: 'result-facts'}, el('span', {}, 'Credits: ', el('b', {}, String(course.credits))), el('span', {}, 'Format: ', el('b', {}, FORMAT[formatOf(course)])),
      el('span', {'data-prerequisites': ''}, 'Prerequisites: ', el('b', {}, course.prerequisite_codes.length ? course.prerequisite_codes.join(', ') : 'None'))),
    // Every section on a line of its own, in the same four columns on every row of the list.
    el('table', {class: 'result-times'}, el('caption', {}, 'Sections of ' + course.code),
      el('thead', {}, el('tr', {}, ...['Section', 'Days', 'Time', 'Open seats'].map(name => el('th', {scope: 'col'}, name)))),
      el('tbody', {}, ...course.sections.map(s => el('tr', {'data-section': s.label, class: s.available > 0 ? null : 'full'},
        el('th', {scope: 'row', class: 'label'}, s.label), el('td', {class: 'days'}, s.meetings.map(m => m.days.map(dayName).join(', ')).join('; ') || 'No scheduled meetings'),
        el('td', {class: 'hours'}, s.meetings.map(m => hours(m.start, m.end)).join('; ')),
        el('td', {class: 'open'}, reading ? 'Closed' : s.available > 0 ? s.available + ' of ' + s.capacity : 'Full'))))),
    el('div', {class: 'actions'}, open('View course details', href, true)));
}
const NO_FILTERS = {query: '', department: '', days: [], open: false, credits: '', format: '', mine: ''};
function catalogPage(r) {
  const f = r.filters, all = catalog(), term = shownTerm() ? shownTerm().name : 'This term';
  // One choice of a filter: a link to the same search with that choice switched.
  const choice = (label, count, on, next) => link(catalogUrl({...f, ...next}), {role: 'checkbox', 'aria-checked': String(on)}, el('span', {}, label, count == null ? null : el('small', {}, ' (' + count + ')')));
  const facet = (title, name, ...content) => el('section', {class: 'facet', 'data-facet': name}, el('h3', {}, title), ...content);
  // On a phone the filters fold into one button above the classes found; it says how many are on.
  const applied = [f.department, f.open && !reading, ...f.days, f.credits, f.format, f.mine && !reading].filter(Boolean).length;
  const filters = el('aside', {class: 'filters', 'aria-label': 'Filter classes', 'data-open': 'false'},
    el('button', {type: 'button', class: 'filters-toggle', 'aria-expanded': 'false', 'aria-controls': 'facets', onclick: event => {
      const box = event.currentTarget.parentNode, now = box.dataset.open !== 'true';
      box.dataset.open = String(now); event.currentTarget.setAttribute('aria-expanded', String(now));
    }}, el('span', {}, 'Filters'), el('small', {}, applied ? applied + ' on' : 'none on')),
    el('div', {id: 'facets'},
      // One term at a time: the current one, open for registration, or an earlier one, shown as it closed.
      facet('Term', 'term', ...terms().map(t => link(catalogUrl({...f, term: t.current ? '' : t.id, open: false, mine: ''}),
        {role: 'radio', 'aria-checked': String(shownTerm().id === t.id), 'data-term': t.id},
        el('span', {}, t.name, el('small', {}, shownTerm().id === t.id ? ' (' + all.length + ')' : t.current ? ' (open)' : '')))),
        note('Earlier terms are shown as they were when registration closed. Only ' + (currentTerm() ? currentTerm().name : 'the current term') + ' can be changed.')),
      facet('Department', 'department', ...tally(all, c => c.department).map(([name, n]) => choice(name, n, f.department === name, {department: f.department === name ? '' : name}))),
      reading ? null : facet('Classes with open seats', 'open', choice('Open', null, f.open, {open: !f.open}),
        note('A lecture whose only labs are full does not count as open.')),
      facet('Days you can attend', 'days', ...WEEK.slice(0, 5).map(d => choice(dayName(d), null, f.days.includes(d), {days: f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d]})),
        note('Tick days to see classes that meet on those days only.')),
      facet('Credits', 'credits', ...tally(all, c => c.credits).map(([n, k]) => choice(String(n), k, f.credits === String(n), {credits: f.credits === String(n) ? '' : String(n)}))),
      facet('Class format', 'format', ...tally(all, formatOf).map(([key, k]) => choice(FORMAT[key], k, f.format === key, {format: f.format === key ? '' : key}))),
      reading ? null : facet('My registration', 'mine', choice('Enrolled', all.filter(c => enrollmentFor(c)).length, f.mine === 'enrolled', {mine: f.mine === 'enrolled' ? '' : 'enrolled'}),
        choice('On a waitlist', all.filter(c => entriesFor(c).length).length, f.mine === 'waitlist', {mine: f.mine === 'waitlist' ? '' : 'waitlist'}))));
  const chip = (label, next) => link(catalogUrl({...f, ...next}), {'aria-label': 'Remove filter: ' + label}, el('b', {}, '(x) '), label);
  const chips = el('div', {class: 'chips'}, link(catalogUrl(f), {class: 'locked', 'aria-disabled': 'true'}, term),
    f.query ? chip('“' + f.query + '”', {query: ''}) : null, f.department ? chip(f.department, {department: ''}) : null, f.open && !reading ? chip('Open seats', {open: false}) : null,
    ...f.days.map(d => chip(dayName(d), {days: f.days.filter(x => x !== d)})), f.credits ? chip(plural(Number(f.credits), 'credit'), {credits: ''}) : null,
    f.format ? chip(FORMAT[f.format], {format: ''}) : null, f.mine && !reading ? chip(f.mine === 'enrolled' ? 'Enrolled' : 'On a waitlist', {mine: ''}) : null);
  const found = el('p', {class: 'found', 'data-found': ''}, 'Searching…');
  const input = el('input', {type: 'search', name: 'q', placeholder: 'Enter keywords', 'aria-label': 'Search courses', maxlength: '100', value: f.query});
  // On a small screen the classes found are below the filters, so a search scrolls to them.
  const search = () => go(catalogUrl({...f, query: input.value.trim()}), {show: narrow()});
  const keyword = el('form', {class: 'keyword', role: 'search', onsubmit: event => { event.preventDefault(); search(); }}, input,
    el('button', {type: 'submit'}, 'Search'), link('/', {class: 'reset'}, 'Reset'));
  // Clearing the box with its own cross searches again at once.
  input.addEventListener('search', () => { if (!input.value && f.query) search(); });
  const rows = courses => {
    const shown = courses.filter(c => kept(f, c));
    found.textContent = 'Search found ' + plural(shown.length, 'item');
    found.dataset.found = String(shown.length);
    return [shown.length ? el('ol', {class: 'result-list', id: 'records'}, ...shown.map(resultRow))
      : el('div', {class: 'empty', id: 'records'}, el('h3', {}, NO_MATCH[0]), el('p', {}, NO_MATCH[1]))];
  };
  const sent = searchArgs(f);
  const body = Object.keys(sent).length ? current(() => call(T('catalog.search'), sent), 'catalog', result => rows(result.courses)) : el('div', {'data-detail': 'catalog'}, ...rows(all));
  return [
    el('div', {class: 'subjects'}, el('div', {class: 'wrap'}, el('span', {}, 'Browse by department:'),
      ...tally(all, c => c.department).map(([name]) => link(catalogUrl({...NO_FILTERS, department: name}), {'aria-current': f.department === name ? 'true' : false}, name)))),
    el('div', {class: 'wrap search-layout'}, filters,
      el('section', {class: 'results detail', 'aria-label': 'Classes'}, el('div', {class: 'results-head'}, found, chips, keyword), body))];
}

// ---- view 2: Course detail: everything about one course, and the changes it allows --------
// Where the student stands with this course, in one sentence of facts.
function standing(detail) {
  const course = detail.course, held = enrollmentFor(course), entries = entriesFor(course), offers = entries.map(offerFor).filter(Boolean);
  if (reading) return held ? 'You completed this course in ' + reading.term.name + ', in ' + held.sections.map(s => s.label).join(' + ') + '.'
    : reading.term.name + ' has ended. Nothing can be changed in a past term.';
  if (held) return 'You are enrolled in ' + held.sections.map(s => s.label).join(' + ') + '.';
  if (offers.some(o => !o.expired)) return 'A seat is being held for you. Answer the offer before its deadline.';
  if (entries.length) return 'You are on the waitlist for this course.';
  if (!detail.registration.open) return 'Registration for this course is closed.';
  const missing = detail.prerequisites.filter(p => !p.completed).map(p => p.code);
  if (missing.length) return 'This course requires ' + list(missing) + ', which you have not completed.';
  return detail.bundles.some(b => b.available) ? 'Seats are open.' : 'This course is full. You can join its waitlist.';
}
// The seats of each section as a picture: enrolled, held for a seat offer, open.
function seatChart(sections) {
  const W = 660, ROW = 56, TOP = 34, left = 96, right = 22, most = Math.max(...sections.map(s => s.capacity), 1), scale = (W - left - right) / most;
  const H = TOP + sections.length * ROW + 30, step = most <= 20 ? 5 : most <= 60 ? 10 : most <= 150 ? 25 : 50;
  const chart = svg('svg', {class: 'seat-chart', viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img',
    'aria-label': 'Seats by section: ' + sections.map(s => s.label + ', ' + s.enrolled + ' enrolled, ' + s.held + ' held, ' + s.available + ' open of ' + s.capacity).join('; ')});
  for (let n = 0; n <= most; n += step) {
    const x = left + n * scale;
    chart.append(svg('line', {x1: x, y1: TOP - 8, x2: x, y2: H - 26, stroke: '#d9d6d2', 'stroke-width': 1}), svg('text', {class: 'axis', x, y: H - 9, 'text-anchor': 'middle'}, String(n)));
  }
  chart.append(svg('rect', {x: left, y: 8, width: 12, height: 12, fill: '#2c5b63'}), svg('text', {x: left + 18, y: 19}, 'Enrolled'),
    svg('rect', {x: left + 96, y: 8, width: 12, height: 12, fill: '#c58a00'}), svg('text', {x: left + 114, y: 19}, 'Held for a seat offer'),
    svg('rect', {x: left + 268, y: 8, width: 12, height: 12, fill: '#fff', stroke: '#9a968f'}), svg('text', {x: left + 286, y: 19}, 'Open'));
  sections.forEach((s, i) => {
    const y = TOP + i * ROW + 8, h = ROW - 20, taken = s.enrolled * scale, held = s.held * scale;
    chart.append(svg('text', {x: 14, y: y + h / 2 + 5, 'font-weight': 700}, s.label),
      svg('rect', {x: left, y, width: s.capacity * scale, height: h, fill: '#fff', stroke: '#9a968f'}),
      svg('rect', {x: left, y, width: taken, height: h, fill: '#2c5b63'}),
      svg('rect', {x: left + taken, y, width: held, height: h, fill: '#c58a00'}),
      taken > 90 ? svg('text', {class: 'on-bar', x: left + 8, y: y + h / 2 + 5}, s.enrolled + ' enrolled') : null,
      svg('text', {x: Math.min(left + s.capacity * scale + 6, W - 4), y: y + h / 2 + 5, 'text-anchor': left + s.capacity * scale + 70 > W ? 'end' : 'start',
        ...(left + s.capacity * scale + 70 > W ? {x: W - 6, y: y - 3} : {})}, s.available > 0 ? s.available + ' open' : 'Full'));
  });
  return chart;
}
function coursePage(r) {
  const course = courseBy(r.code);
  if (!course) {
    return [el('div', {class: 'wrap detail'}, el('div', {class: 'empty'}, el('h3', {}, 'This class is not in the catalog'), el('p', {}, 'It may belong to another term.'),
      el('div', {class: 'actions'}, open('Browse courses', '/', true))))];
  }
  const others = catalog().filter(c => c.department === course.department && c.id !== course.id);
  const seatsTitle = reading ? 'Enrollment at the close' : 'Current enrollment';
  const enrollment = el('section', {class: 'side-box', 'data-box': 'enrollment'}, el('h3', {}, seatsTitle), note('Loading…'));
  // Under the title, as the reference has them: when each section meets, the credits and format, what the course
  // requires and until when it can be taken. The last two come with the course's own read.
  const fact = (name, ...value) => el('div', {class: 'fact', 'data-fact': name}, el('dt', {}, name), el('dd', {}, ...value));
  const requires = fact('Prerequisites', course.prerequisite_codes.length ? course.prerequisite_codes.join(', ') : 'None'), until = fact('Registration', 'Loading…');
  const side = [
    el('div', {class: 'side-head'}, el('h2', {class: 'course-title'}, course.title),
      el('p', {}, 'Offered through ', link(catalogUrl({...NO_FILTERS, department: course.department}), {}, course.department)),
      el('div', {class: 'tags'}, ...standingTags(course)),
      el('dl', {class: 'key-facts'},
        fact('Meets', ...course.sections.map(s => el('span', {class: 'meets', 'data-section': s.label}, el('b', {}, s.label), ' ', times(s.meetings)))),
        fact('Credits', plural(course.credits, 'credit') + ' · ' + FORMAT[formatOf(course)]), requires, until)),
    enrollment,
    // Folded, as the reference folds its list of an instructor's other classes: a department can have many.
    others.length ? el('details', {class: 'side-box', 'data-box': 'others'}, el('summary', {}, el('h3', {}, 'Other classes in ' + course.department), el('small', {}, String(others.length))),
      sideList('Other classes in ' + course.department, others.map(c => item(c.code + ' · ' + c.title,
        plural(c.credits, 'credit') + ' · ' + c.sections.map(s => s.label + ': ' + (s.available > 0 ? s.available + ' open' : 'full')).join(' · '),
        {href: classUrl(c), 'data-record-id': c.id}, el('span', {class: 'tags'}, ...standingTags(c)))))) : null];
  const main = el('article', {'data-view': 'course'}, withDetail(course, detail => {
    const c = detail.course, record = snapshot.record, registration = detail.registration;
    requires.lastChild.replaceChildren(...(detail.prerequisites.length ? detail.prerequisites.flatMap((p, i) => [...(i ? [', '] : []),
      el('span', {class: p.completed ? 'met' : 'missing'}, p.code + (p.completed ? ' (completed)' : ' (not completed)'))]) : ['None']));
    until.lastChild.replaceChildren(...(registration.open ? ['Open until ', moment(registration.closes_at)]
      : ['Closed. It runs from ', moment(registration.opens_at), ' to ', moment(registration.closes_at)]));
    const options = [...bundleLines(detail), ...replacement(detail)];
    const first = el('section', {class: 'options block', id: 'options'}, el('h2', {}, c.requires_lab ? 'Lecture and lab options' : 'Section options'), lead(standing(detail)), ...options);
    // In an earlier term, what the student did about this course then, from that term's own record.
    if (reading) {
      const done = reading.activity.receipts.filter(r => r.refs.course_id === c.id);
      first.append(heading('Your registration in ' + reading.term.name),
        ...(done.length ? done.map(r => line(when(r.at), did(r))) : [note('You did not register for this course in ' + reading.term.name + '.')]));
    } else if (!has('enrollment.enroll')) first.append(note('This session is read-only: you can look at everything, and no change can be made.'));
    else if (options.some(node => node.querySelector && node.querySelector('[data-propose]'))) first.append(note('Nothing changes until you confirm on the next screen.'));
    const second = el('section', {class: 'sections block', id: 'sections'}, el('h2', {}, reading ? 'Sections and seats at the close of registration' : 'Sections and seats'));
    for (const s of c.sections) {
      second.append(line(s.label + ' · ' + times(s.meetings), seats(s) + (s.version > 1 ? ' · class time was changed' : '')));
      if (s.linked_lecture_ids) second.append(note(s.label + ' can only be taken with ' + s.linked_lecture_ids.map(id => (c.sections.find(x => x.id === id) || {label: 'another lecture'}).label).join(' or ') + '.'));
    }
    second.append(seatChart(c.sections));
    const third = el('section', {class: 'requirements block', id: 'requirements'}, el('h2', {}, 'Requirements'),
      line('Prerequisites', detail.prerequisites.length ? detail.prerequisites.map(p => p.code + (p.completed ? ' (completed)' : ' (not completed)')).join(', ') : 'None'),
      registration.open ? line('Registration', 'Open until ', moment(registration.closes_at))
        : line('Registration', 'Closed. It runs from ', moment(registration.opens_at), ' to ', moment(registration.closes_at)),
      record && !reading ? line('Your credits', record.credits.enrolled + ' of ' + record.credits.limit + ' in use; this course is ' + c.credits) : null);
    // The same read fills the box of totals beside the sections.
    const lectures = c.sections.filter(s => s.kind === 'lecture'), sum = (rows, key) => rows.reduce((total, s) => total + s[key], 0);
    enrollment.replaceChildren(el('h3', {}, seatsTitle),
      line('Open lecture seats', String(sum(lectures, 'available'))), line('Enrolled', String(sum(lectures, 'enrolled'))), line('Capacity', String(sum(lectures, 'capacity'))),
      line('Held for seat offers', String(sum(c.sections, 'held'))),
      ...c.sections.filter(s => s.kind !== 'lecture').map(s => line(s.label, s.enrolled + ' enrolled of ' + s.capacity)),
      note('A place on a waitlist or a seat offer is not an enrollment.'));
    return [first, second, third];
  }));
  const anchors = el('div', {class: 'anchors'}, link('#options', {'data-jump': 'options'}, course.requires_lab ? 'Lecture and lab options' : 'Section options'),
    link('#sections', {'data-jump': 'sections'}, 'Sections and seats'), link('#requirements', {'data-jump': 'requirements'}, 'Requirements'));
  return [twoColumns(course.code, side, main, anchors)];
}

// ---- view 3: Academic record & rules ---------------------------------------------------
// The policy record in words.
const RULES = [
  ['offer_window_minutes', v => 'A seat offer is held for ' + (v % 60 ? v + ' minutes' : plural(v / 60, 'hour')) + ' from the moment it is made.'],
  ['queue.order', {join_sequence: 'A waitlist is served in the order students joined it.'}],
  ['queue.bundle', {all_sections_or_none: 'A lecture and its lab are offered together or not at all.'}],
  ['queue.skipped_entries', {keep_position_without_hold: 'If you cannot take a seat when it opens (for example, because of a time conflict), you keep your place and no seat is held for you; the seat can go to the next student who can take it.'}],
  ['queue.join', {only_when_target_bundle_is_unavailable: 'A waitlist can be joined only when the sections have no open seat.'}],
  ['expiry.boundary', {invalid_at_or_after_expires_at: 'From its deadline on, a seat offer can be neither accepted nor declined.'}],
  ['expiry.hold_release', {on_offers_expire_event: 'The seat of an unanswered offer is released once the university closes the expired offer.'}],
  ['swaps.max_pending_per_enrollment', v => 'An enrollment can have ' + plural(v, 'pending swap') + ' at a time.'],
  ['swaps.original', {kept_until_replacement_commits: 'In a swap you keep your original enrollment until the replacement is saved.'}],
  ['conflicts.rule', {no_new_conflicts: 'A change may not create a new time conflict. It may remove one, and a conflict that already exists does not block an unrelated change.'}],
  ['access.records', {own_account_only: 'You see and change your own records only.'}],
  ['access.other_students', {section_totals_only: 'Other students appear only as seat totals.'}],
  ['access.academic_record', {read_only: 'The academic record can be read here and cannot be changed.'}],
  ['access.rule_exceptions', {none: 'No rule has an exception or an override.'}],
  ['access.management', {infra_only: 'Administrative functions are not available in this portal.'}]
];
function recordPage() {
  const record = snapshot.record, done = record ? record.completed_courses : [];
  const side = record ? [
    el('section', {class: 'side-box query-result', 'aria-label': 'Record summary', 'data-summary': 'record'}, el('h3', {}, 'Summary'),
      line('Completed courses', String(done.length)), line('Completed credits', String(done.reduce((sum, c) => sum + c.credits, 0))),
      line('Credits this term', record.credits.enrolled + ' of ' + record.credits.limit)),
    el('section', {class: 'side-box'}, el('h3', {}, 'Completed courses'),
      sideList('Completed courses', done.map(c => item(c.code + ' · ' + c.title, c.term + ' · ' + plural(c.credits, 'credit') + ' · grade ' + c.grade, {'data-completed': c.code}))))]
    : [note('The academic record is not available to this account.')];
  const main = el('article', {'data-view': 'record'}, current(() => call(T('record.get'), {}), 'record', r => {
    const window = r.term.registration, policy = r.enrollment_policy, out = [
      el('span', {class: 'kicker'}, r.university.name),
      el('h2', {}, r.student.name),
      el('div', {class: 'tags'}, tag(r.student.program), tag(r.term.name)),
      heading('Academic record'),
      line('Completed courses', r.completed_courses.length ? r.completed_courses.map(c => c.code).join(', ') : 'None'),
      line('Credits this term', r.credits.enrolled + ' of ' + r.credits.limit + ' allowed'),
      note('A prerequisite is met by a completed course. A course you are only enrolled in this term does not count.'),
      heading('Term calendar'),
      line('Registration opens', moment(window.opens_at)),
      line('Adding and swapping close', moment(window.closes_at)),
      line('Withdrawal deadline', moment(r.withdrawal.deadline), r.withdrawal.open ? ' (still open)' : ' (passed)'),
      line('Time zone', r.university.timezone.replace(/_/g, ' ')),
      el('h3', {'data-policy': policy.id + '@' + policy.version}, 'Registration rules')];
    for (const [path, text] of RULES) {
      const value = path.split('.').reduce((at, key) => at == null ? undefined : at[key], policy);
      if (value === undefined) continue;
      const words = typeof text === 'function' ? text(value) : text[value];
      out.push(el('p', {role: 'note', 'data-rule': path}, words || 'Another rule applies that this page cannot describe. Ask the registrar.'));
    }
    out.push(note('These are the rules the registration system applies. Whether a course is the right one for you is your decision.'));
    return out;
  }));
  return [twoColumns('Academic record & rules', side, main)];
}

// ---- view 4: My schedule ---------------------------------------------------------------
// The rows of a list of the student's own courses, with the one that is open marked.
function courseRows(courses, base, chosen, subtitle) {
  return courses.map(course => item(course.code + ' · ' + course.title, subtitle(course),
    {href: inTerm(base + '/' + slug(course.code)), 'data-record-id': course.id, 'aria-current': chosen && chosen.id === course.id ? 'true' : false},
    el('span', {class: 'tags'}, ...standingTags(course))));
}
// A course the student held when an earlier term closed: when it met, and the grade the record gives it.
function pastDetail(course) {
  const enrollment = enrollmentFor(course), term = reading.term;
  const graded = snapshot.record ? snapshot.record.completed_courses.find(c => c.code === course.code && c.term === term.name) : null;
  if (!enrollment) return el('article', {'data-view': 'schedule'}, el('h2', {}, course.code + ' · ' + course.title), note('You did not complete this course in ' + term.name + '.'));
  return el('article', {'data-view': 'schedule', 'data-enrollment': enrollment.id, 'data-term': term.id},
    el('span', {class: 'kicker'}, 'Completed in ' + term.name),
    el('h2', {}, link(classUrl(course), {}, course.code + ' · ' + course.title)),
    el('div', {class: 'tags'}, tag(plural(enrollment.credits, 'credit')), graded ? tag('Grade ' + graded.grade) : null),
    ...enrollment.sections.map(s => line(s.label, times(s.meetings))), line('Enrolled on', moment(enrollment.enrolled_at)),
    graded ? line('Grade', graded.grade) : null,
    note('This term has ended. Its classes cannot be changed.'));
}
function scheduleDetail(course) {
  if (reading) return pastDetail(course);
  const enrollment = enrollmentFor(course), schedule = snapshot.schedule;
  if (!enrollment) return el('article', {'data-view': 'schedule'}, el('h2', {}, course.code + ' · ' + course.title), note('You are not enrolled in this course.'));
  const mine = new Set(enrollment.sections.map(s => s.id));
  const conflicts = schedule.conflicts.filter(c => c.section_ids.some(id => mine.has(id)));
  const waiting = schedule.pending_swaps.filter(p => p.from_enrollment_id === enrollment.id);
  const box = el('article', {'data-view': 'schedule', 'data-enrollment': enrollment.id},
    el('span', {class: 'kicker'}, 'Enrolled'),
    el('h2', {}, link(classUrl(course), {}, course.code + ' · ' + course.title)),
    el('div', {class: 'tags'}, tag(plural(enrollment.credits, 'credit')), conflicts.length ? tag('Time conflict') : null, waiting.length ? tag('Swap pending') : null));
  for (const conflict of conflicts) box.append(conflictNote(conflict));
  if (conflicts.length) box.append(note('Swap to other sections or withdraw from one of the two courses to remove the conflict.'));
  box.append(...enrollment.sections.map(s => line(s.label, times(s.meetings))), line('Enrolled on', moment(enrollment.enrolled_at)));
  for (const swap of waiting) {
    box.append(panel('hold', {role: 'note', 'data-pending': swap.entry_id}, 'Swap pending', el('p', {}, 'You are waiting to move to ' + courseBundle(swap.section_ids)
      + (swap.status === 'offered' ? ', and a seat is on offer to you' : '') + '. You keep this enrollment until the swap is saved. Withdrawing from it cancels the pending swap.')));
  }
  box.append(withDetail(course, detail => {
    const others = bundleLines(detail).filter(node => !sameBundle(node.dataset.bundle.split(' '), [...mine]));
    return [heading('Change sections'), ...(others.length ? others : [note('This course has no other sections to move to.')])];
  }));
  const withdraw = operation('Withdraw from ' + course.code, 'enrollment.withdraw', {id: enrollment.id}, course,
    {title: 'Withdraw from ' + course.code, done: 'You withdrew from ' + course.code, preview: {action: 'withdraw', id: enrollment.id}});
  if (withdraw) box.append(heading('Leave this course'), el('div', {class: 'actions'}, withdraw));
  return box;
}
function schedulePage(r) {
  const schedule = reading ? reading.schedule : snapshot.schedule, mine = catalog().filter(c => enrollmentFor(c));
  if (!schedule) return [twoColumns('My schedule', [note('The schedule is not available to this account.')], el('article', {'data-view': 'schedule'}))];
  const chosen = r.code ? courseBy(r.code) : mine[0] || null;
  if (reading) {
    const term = reading.term, changed = reading.activity.receipts.length;
    const side = [el('section', {class: 'side-box query-result', 'aria-label': 'Schedule summary', 'data-summary': 'schedule'}, el('h3', {}, 'Summary'),
      line('Credits completed', String(schedule.credits.enrolled)), line('Changes you made', String(changed)),
      note('What you held when ' + term.name + ' closed is what you completed in it.')),
      el('section', {class: 'side-box'}, el('h3', {}, 'Completed courses'),
        sideList('Completed courses', courseRows(mine, '/schedule', chosen, course => enrollmentFor(course).sections.map(s => s.label + ' ' + times(s.meetings)).join(' · '))))];
    const main = chosen ? scheduleDetail(chosen) : el('div', {class: 'empty'},
      el('h3', {}, changed ? 'No class completed in ' + term.name : 'You did not register in ' + term.name),
      el('p', {}, changed ? 'You registered this term and withdrew from every class. What you did is listed in Change review & activity.' : 'There is nothing to show for this term.'),
      el('div', {class: 'actions'}, open(changed ? 'View ' + term.name + ' activity' : 'Browse ' + term.name + ' classes', inTerm(changed ? '/changes' : '/'), true)));
    return [twoColumns('My schedule', side, main)];
  }
  const summary = el('section', {class: 'side-box query-result', 'aria-label': 'Schedule summary', 'data-summary': 'schedule'}, el('h3', {}, 'Summary'),
    line('Credits', schedule.credits.enrolled + ' of ' + schedule.credits.limit),
    line('Time conflicts', schedule.conflicts.length ? String(schedule.conflicts.length) : 'None'));
  for (const conflict of schedule.conflicts) summary.append(note(conflictText(conflict)));
  if (schedule.pending_swaps.length) summary.append(note(plural(schedule.pending_swaps.length, 'pending swap') + ': see Waitlists & offers.'));
  const side = [summary, el('section', {class: 'side-box'}, el('h3', {}, 'Enrolled courses'),
    sideList('Enrolled courses', courseRows(mine, '/schedule', chosen, course => enrollmentFor(course).sections.map(s => s.label + ' ' + times(s.meetings)).join(' · '))))];
  const main = chosen ? scheduleDetail(chosen) : r.code ? el('article', {'data-view': 'schedule'}, el('h2', {}, 'Not in the catalog'), note('This course is not in the catalog.'))
    : nothingHere('schedule');
  return [twoColumns('My schedule', side, main)];
}

// ---- view 5: Waitlists & offers ------------------------------------------------------------
function waitlistDetail(course) {
  const entries = entriesFor(course), held = enrollmentFor(course);
  const box = el('article', {'data-view': 'waitlists'}, el('span', {class: 'kicker'}, 'Waitlist'), el('h2', {}, link(classUrl(course), {}, course.code + ' · ' + course.title)));
  if (!entries.length) box.append(note('You are not on the waitlist for this course.'));
  for (const entry of entries) {
    const offer = offerFor(entry), replaced = entry.swap_from_enrollment_id ? enrollments().find(e => e.id === entry.swap_from_enrollment_id) : null;
    const name = courseBundle(entry.section_ids);
    const part = el('section', {'data-entry': entry.id},
      heading(bundleName(entry.section_ids)),
      el('div', {class: 'tags'}, offer ? offerTag(offer) : tag('On waitlist'), entry.swap_from_enrollment_id ? tag('Swap') : null, entry.blocked_by.length ? tag('On hold') : null));
    if (offer && !offer.expired) {
      part.append(panel('good', {'data-offer': offer.id}, 'A seat is being held for you',
        el('p', {}, 'Accept or decline it by ', moment(offer.expires_at), '. It is not an enrollment yet, and after the deadline it can no longer be answered.'),
        el('div', {class: 'actions'},
          operation('Accept seat', 'offer.accept', {id: offer.id}, course,
            {title: 'Accept the seat in ' + name, done: 'You accepted the seat in ' + name, preview: {action: 'accept_offer', id: offer.id}, primary: true}),
          operation('Decline', 'offer.decline', {id: offer.id}, course,
            {title: 'Decline the seat in ' + name, done: 'You declined the seat in ' + name,
              effect: 'Declining gives up the seat being held for you and takes you off this waitlist. It cannot be undone; you can join the waitlist again, at its end.'}))));
    }
    if (offer && offer.expired) {
      part.append(panel('hold', {'data-offer': offer.id}, 'The deadline for this seat offer has passed',
        el('p', {}, 'It ended on ', moment(offer.expires_at), ' and can no longer be accepted or declined. The university closes it shortly; leaving the waitlist releases the seat now.')));
    }
    part.append(line('Position', String(entry.rank)), line('Joined', moment(entry.joined_at)),
      line('Waiting for', entry.waiting_for_section_ids.length ? 'A seat in ' + list(entry.waiting_for_section_ids.map(sectionName)) : 'Nothing: the seats are ready'));
    if (entry.swap_from_enrollment_id) {
      const original = replaced || held;
      part.append(note('This is a swap. Accepting a seat replaces your current ' + (original ? original.code + ' (' + original.sections.map(s => s.label).join(' + ') + ')' : 'enrollment')
        + '. Until then you keep it, and you keep it if you leave this waitlist.'));
    }
    for (const failure of entry.blocked_by) part.append(refusal(failure, 'data-blocked'));
    if (entry.blocked_by.length) part.append(note('While this stands you keep your place, but a seat that opens goes to the next student who can take it.'));
    const leave = operation('Leave waitlist', 'waitlist.leave', {id: entry.id}, course,
      {title: 'Leave the waitlist for ' + name, done: 'You left the waitlist for ' + name,
        effect: 'Leaving gives up your place on this waitlist.' + (offer ? ' Your seat offer is cancelled and the held seat is released.' : '')
          + (entry.swap_from_enrollment_id ? ' Your current enrollment is not affected.' : '')});
    if (leave) part.append(el('div', {class: 'actions'}, leave));
    box.append(part);
  }
  box.append(withDetail(course, () => []));
  return box;
}
function waitlistsPage(r) {
  const waitlist = snapshot.waitlist, mine = catalog().filter(c => entriesFor(c).length);
  if (!waitlist) return [twoColumns('Waitlists & offers', [note('Waitlists are not available to this account.')], el('article', {'data-view': 'waitlists'}))];
  const chosen = r.code ? courseBy(r.code) : mine[0] || null;
  const summary = el('section', {class: 'side-box query-result', 'aria-label': 'Waitlist summary', 'data-summary': 'waitlists'}, el('h3', {}, 'Summary'),
    line('On waitlist', plural(waitlist.entries.length, 'course')),
    line('Seat offers open', String(waitlist.offers.filter(o => !o.expired).length)),
    waitlist.offers.some(o => o.expired) ? line('Offers past their deadline', String(waitlist.offers.filter(o => o.expired).length)) : null,
    note('A place on a waitlist or a seat offer is not an enrollment and adds no credits.'));
  const side = [summary, el('section', {class: 'side-box'}, el('h3', {}, 'Your waitlists'),
    sideList('Your waitlists', courseRows(mine, '/waitlists', chosen, course => entriesFor(course).map(entry => {
      const offer = offerFor(entry);
      if (offer) return (offer.expired ? 'Offer deadline passed ' : 'Seat held until ') + when(offer.expires_at);
      return bundleName(entry.section_ids) + ': position ' + entry.rank + (entry.blocked_by.length ? ', on hold' : '');
    }).join(' · '))))];
  const main = chosen ? waitlistDetail(chosen) : r.code ? el('article', {'data-view': 'waitlists'}, el('h2', {}, 'Not in the catalog'), note('This course is not in the catalog.'))
    : nothingHere('waitlists');
  return [twoColumns('Waitlists & offers', side, main)];
}

// ---- view 6: Change review & activity ------------------------------------------------------
const CHANGE = {added: 'Added', removed: 'Removed', kept: 'Kept'};
// Everything recorded for this account, newest first.
function activityList() {
  const activity = reading ? reading.activity : snapshot.activity;
  if (!activity) return [note('Activity is not available to this account.')];
  const rows = [...activity.receipts.map(r => ({...r, receipt: true})), ...activity.notices].sort((a, b) => b.seq - a.seq);
  return [
    el('section', {class: 'side-box query-result', 'aria-label': 'Activity summary', 'data-summary': 'activity'}, el('h3', {}, 'Summary'),
      line('Changes you made', String(activity.receipts.length)), line('Notices', String(activity.notices.length)),
      note('Each change you confirmed is listed with its confirmation number. A notice tells you about something that happened to your registration, such as a seat offer or a change of class time.')),
    el('section', {class: 'side-box'}, el('h3', {}, 'Changes and notices'), sideList('Changes and notices', rows.map(r => {
      if (r.receipt) return item(did(r), when(r.at) + ' · Confirmation ' + r.id, {'data-receipt': r.id, 'data-action': r.action});
      const [title, text] = told(r);
      return item(title, when(r.at) + ' · ' + text, {'data-notice': r.id, 'data-kind': r.kind});
    })))];
}
function reviewDetail() {
  const box = el('article', {'data-view': 'review'}, el('span', {class: 'kicker'}, 'Change review'));
  const listed = () => current(() => call(T('activity.list'), withTerm({})), 'review');
  // An earlier term: its record is listed beside; changes are made in the current term only.
  if (reading) {
    const now = currentTerm();
    box.append(el('h2', {}, 'Changes are made in ' + (now ? now.name : 'the current term')),
      note(reading.term.name + ' has ended. The changes you made in it and the notices you were sent are listed beside, as they were recorded. None of them can be changed now.'),
      el('div', {class: 'actions'}, open('Back to ' + (now ? now.name : 'the current term'), '/changes', true)), listed());
    return box;
  }
  if (outcome) {
    const r = outcome.result;
    box.append(el('section', {'data-outcome': outcome.tool, 'data-version': r.version.epoch + '.' + r.version.revision},
      el('h2', {}, outcome.done),
      el('div', {class: 'tags'}, tag('Saved')),
      line('Confirmation', r.receipt_id),
      r.credits ? line('Credits this term', r.credits.enrolled + ' of ' + r.credits.limit) : null,
      outcome.replaced ? line('Replaced', outcome.replaced) : null,
      r.duplicate ? line('Sent twice', 'Saved once. This is the original confirmation.') : null,
      note('This change is in the list of changes you made. Nothing further is needed.'),
      el('div', {class: 'actions'}, open('View my schedule', '/schedule', true), open('View waitlists & offers', '/waitlists'))));
  }
  if (!proposal) {
    if (!outcome) box.append(el('h2', {}, 'Nothing to review'), note('Choose a change on a course page, in My schedule or in Waitlists & offers. You review it here before anything is saved.'));
    box.append(listed());
    return box;
  }
  const p = proposal, r = p.result, at = reviewedAt(), behind = !sameVersion(at, snapshot.version);
  const stale = p.error && p.error.code === 'stale_version';
  // An error with no status came from the connection, not from the App: the request may or may not have been handled.
  const unanswered = Boolean(p.error) && !p.error.code && !(p.preview && !r);
  // The preview itself could not be read: there is nothing to judge and nothing was sent.
  const unread = Boolean(p.preview && !r && p.error && !p.error.code);
  const allowed = r ? r.allowed : !(p.preview && p.error);
  const part = el('section', {'data-proposal': p.tool, 'data-version': at ? at.epoch + '.' + at.revision : ''}, el('h2', {}, p.title));
  // Where this review stands, said once at the top: it must never read "ready" beside a notice that says otherwise.
  const standsAt = unanswered ? ['No answer received', 'Your request was sent, and no answer came back.']
    : stale || behind ? ['Out of date', 'This review is out of date, and nothing has been saved.']
    : r && !r.allowed ? ['Cannot be done', 'This change cannot be made, and nothing has changed.']
    : ['Ready to confirm', r ? 'Nothing has changed yet. Check the result below, then confirm.' : 'Nothing has changed yet.'];
  if (r) {
    part.append(el('div', {class: 'tags'}, tag(standsAt[0])), lead(standsAt[1]));
    for (const failure of r.failures) part.append(refusal(failure, 'data-failure'));
    part.append(line('Credits', r.credits.current + ' now, ' + r.credits.resulting + ' after this change (limit ' + r.credits.limit + ')'));
    part.append(heading('Your schedule after this change'));
    for (const e of r.schedule) part.append(el('div', {class: 'metadata-line', 'data-change': e.change}, el('span', {}, CHANGE[e.change] || 'Changed'), el('strong', {}, courseBundle(e.section_ids))));
    part.append(line('Time conflicts after', r.conflicts.resulting.length ? pairs(r.conflicts.resulting) : 'None'));
    if (r.conflicts.introduced.length) part.append(line('New time conflicts', pairs(r.conflicts.introduced)));
    if (r.conflicts.resolved.length) part.append(line('Conflicts this removes', pairs(r.conflicts.resolved)));
    if (r.cancelled_entry_ids.length) {
      const waiting = snapshot.waitlist ? snapshot.waitlist.entries : [];
      part.append(el('div', {class: 'metadata-line', 'data-cancels': r.cancelled_entry_ids.join(' ')}, el('span', {}, 'Pending swaps this cancels'),
        el('strong', {}, r.cancelled_entry_ids.map(id => { const entry = waiting.find(e => e.id === id); return entry ? 'Your pending swap to ' + courseBundle(entry.section_ids) : 'One of your pending swaps'; }).join('; '))));
    }
  } else if (unread) {
    part.append(panel('hold', {role: 'alert', 'data-code': 'no_preview'}, 'The preview could not be loaded', el('p', {}, 'Nothing was sent and nothing has changed. Check the connection and review it again.')));
  } else if (p.preview && p.error && !stale) {
    part.append(el('div', {class: 'tags'}, tag('Cannot be done')), refusal({code: p.error.code, message: p.error.message}, 'data-failure'));
  } else {
    part.append(el('div', {class: 'tags'}, tag(standsAt[0])), lead(standsAt[1]),
      panel('', {'data-effect': ''}, 'What happens when you confirm', el('p', {}, p.effect)),
      note('It is checked when you confirm. If it cannot be done you are told why, and nothing changes.'));
  }
  if (unanswered) {
    part.append(panel('hold', {role: 'alert', 'data-code': 'no_answer'}, 'No answer was received',
      el('p', {}, 'We cannot tell whether this was saved. Try again: the same request is sent once more, and if it was already saved you get the original confirmation. Nothing is saved twice.')));
  } else if (stale) {
    part.append(panel('hold', {role: 'alert', 'data-code': 'stale_version'}, 'Something changed', el('p', {}, REASONS.stale_version[1])));
  } else if (p.error && !(p.preview && !r)) {
    const [title, text] = reason({code: p.error.code, message: p.error.message});
    part.append(panel('bad', {role: 'alert', 'data-code': p.error.code}, 'Not saved: ' + title, el('p', {}, text)));
  }
  if (behind && !stale && !unanswered) part.append(panel('hold', {role: 'note', 'data-behind': ''}, 'Something changed', el('p', {}, 'Your registration changed after you reviewed this. Review it again before confirming.')));
  part.append(el('div', {class: 'actions'},
    unanswered ? act('Try again', () => confirm(), true, p.tool) : null,
    allowed && !behind && !stale && !unanswered ? act('Confirm', () => confirm(), true, p.tool) : null,
    (behind || stale || unread) && !unanswered ? act('Review again', () => previewAgain(), true) : null,
    act(allowed ? 'Cancel' : 'Close', () => { proposal = null; render(); })));
  box.append(part, listed());
  return box;
}
const reviewPage = () => [twoColumns('Change review & activity', activityList(), reviewDetail())];

// ---- view 7: Real courses, for reference ---------------------------------------------------
// Courses that another, real university listed publicly: facts with a link to the page each was
// read from. They are no part of this university's catalog, so nothing here offers a change, and
// the page says so before it lists anything.
function referencePage() {
  const day = stamp => { const [y, m, d] = stamp.split('-').map(Number); return MONTH[m - 1] + ' ' + d + ', ' + y; };
  const course = c => el('section', {class: 'reference-course', 'data-reference': c.id},
    el('h3', {}, c.code + ' · ' + c.title), el('p', {class: 'result-facts'}, el('span', {}, 'Units: ', el('b', {}, String(c.units)))),
    el('table', {class: 'result-times'}, el('caption', {}, 'Lectures of ' + c.code),
      el('thead', {}, el('tr', {}, ...['Lecture', 'Days', 'Time', 'Source'].map(name => el('th', {scope: 'col'}, name)))),
      el('tbody', {}, ...c.lectures.map(l => el('tr', {'data-section': l.label},
        el('th', {scope: 'row', class: 'label'}, l.label), el('td', {class: 'days'}, l.meetings.map(m => m.days.map(dayName).join(', ')).join('; ')),
        el('td', {class: 'hours'}, l.meetings.map(m => hours(m.start, m.end)).join('; ')),
        el('td', {class: 'source'}, link(l.source_url, {target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Public class page of ' + c.code + ' ' + l.label + ' (opens in a new tab)'}, 'Class page')))))));
  const body = !has('reference.search') ? note('Real courses are not available to this account.')
    : current(() => call(T('reference.search'), {}), 'reference', found => [
      panel('hold', {role: 'note', 'data-reference-note': ''}, 'Not offered here',
        el('p', {}, 'These are real courses of the ' + found.institution + ', ' + found.term + '. '
          + (snapshot.record ? snapshot.record.university.name : 'This university') + ' does not offer them, and you cannot register for them here.')),
      lead(plural(found.courses.length, 'course') + ', as the public class schedule listed them on ' + day(found.collected_on) + '. Each lecture links to its own page there.'),
      ...[...new Set(found.courses.map(c => c.subject))].flatMap(subject => [el('h2', {}, subject), ...found.courses.filter(c => c.subject === subject).map(course)])]);
  return [el('div', {class: 'wrap'}, el('div', {class: 'title-band'}, el('span', {class: 'term'}, 'For reference'), el('h1', {class: 'page-code'}, 'Real courses')),
    el('article', {class: 'detail reference', 'data-view': 'reference'}, body))];
}

// ---- drawing the view the address names ---------------------------------------------------
const PAGES = {catalog: catalogPage, course: coursePage, schedule: schedulePage, waitlists: waitlistsPage, record: recordPage, review: reviewPage, reference: referencePage};
const TITLES = {catalog: 'Catalog', course: 'Course detail', schedule: 'My schedule', waitlists: 'Waitlists & offers', record: 'Academic record & rules', review: 'Change review & activity', reference: 'Real courses'};
function render() {
  const r = route(), now = currentTerm();
  document.body.dataset.app = APP;
  document.body.dataset.view = r.view;
  const wanted = r.term && now && r.term !== now.id && TERM_VIEWS.has(r.view) ? r.term : null;
  reading = null;
  if (wanted) {
    const known = terms().find(t => t.id === wanted), got = PAST.get(wanted);
    if (!known || !got || typeof got.then === 'function') {
      document.title = 'Class Schedule';
      identity(r.view === 'course' ? 'catalog' : r.view);
      termSwitch(r);
      if (!known) {
        view.replaceChildren(el('div', {class: 'wrap detail'}, el('div', {class: 'empty'}, el('h3', {}, 'This term is not available'),
          el('p', {}, 'The terms you can look at are listed at the top of the page.'), el('div', {class: 'actions'}, open('Browse ' + now.name + ' classes', '/', true)))));
        return;
      }
      view.replaceChildren(el('div', {class: 'wrap detail'}, note('Loading ' + known.name + '…')));
      if (!got) { begin(); readTerm(wanted).then(() => render(), say).finally(end); }
      return;
    }
    reading = got;
  }
  document.title = (TITLES[r.view] || 'Page not found') + (reading ? ' · ' + reading.term.name : '') + ' · Class Schedule';
  identity(r.view === 'course' ? 'catalog' : r.view);
  termSwitch(r);
  view.replaceChildren(...(reading ? [pastNote(r)] : []), ...(PAGES[r.view] ? PAGES[r.view](r)
    : [el('div', {class: 'wrap detail'}, el('div', {class: 'empty'}, el('h3', {}, 'Page not found'), el('p', {}, 'This address is not a page of the class schedule.'),
      el('div', {class: 'actions'}, open('Browse courses', '/', true))))]));
}

// ---- start --------------------------------------------------------------------------------
frame();
begin();
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
    await refresh();
  } catch (error) { showError(Error('This page needs its access link. Open the link you were given for this session.')); }
  finally { end(); }
})();
