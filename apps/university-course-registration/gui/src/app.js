import {mount, el, tag} from '/shared/client.js';

// The six views of the enrollment portal: Catalog, Course detail, Academic
// record & rules, My schedule, Waitlists & offers, and Change review &
// activity. This file owns only presentation. Every number on the page was read
// through the same Agent MCP tools an Agent uses, every write is one of them,
// and nothing is stored in the browser: the App's ledger is the single source
// of truth. The shared client supplies the connection.
//
// The page is written for the student. Rule codes, record identifiers, ledger
// versions and stored timestamps are not shown: a refusal is stated in words,
// a section is named by its course and label, and a time is written out. What a
// check needs to compare with the ledger is kept in attributes (data-failure,
// data-version, <time datetime>), not in the text.
//
// Everything on the page comes from one consistent read of the ledger, at one
// version. When a view is opened and the ledger turns out to be newer than the
// page, the page reads everything again.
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

// ---- layout ---------------------------------------------------------------------
// The Host serves one stylesheet, shared by every App, and nothing else from this
// package. The few rules this page needs beyond it (a place for the primary
// action, panels for a refusal or an offer, and a navigation that fits a phone)
// are added here, from this script, scoped to this App. They are constants: no
// text that comes from the ledger ever reaches a style.
const B = 'body[data-app=' + APP + ']';
const STYLE = `
${B} .detail-actions{display:none}
${B} .detail article{padding:32px 36px 48px}
${B} .detail article h3{margin:30px 0 2px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#68758a}
${B} .empty .actions{justify-content:center}
${B} .detail .muted{margin-top:10px;font-size:12px}
${B} .detail time{color:inherit}
${B} .lead{margin-top:2px;font-size:14px;color:#48556a}
${B} .panel{margin-top:18px;padding:16px 18px;border:1px solid var(--line);border-radius:12px;background:#fafbfd}
${B} .panel>strong{display:block;font-size:14px}
${B} .panel>p{margin-top:5px;font-size:13px;color:#48556a}
${B} .panel.good{border-color:#cfe6d6;background:#f3faf5}
${B} .panel.bad{border-color:#f0cdc6;background:#fff5f3}
${B} .panel.bad>strong{color:#a23a2f}
${B} .panel.hold{border-color:#ecdcae;background:#fffaf0}
${B} .detail .actions{margin-top:16px;gap:8px}
${B} .detail .actions button{padding:9px 16px}
${B} .detail .actions .primary{font-weight:600}
${B} .option{display:flex;align-items:center;justify-content:space-between;gap:10px 18px;padding:13px 0;border-bottom:1px solid #f1f3f7}
${B} .option>div:first-child{min-width:0}
${B} .option-title{display:block;font-weight:600;font-size:13px}
${B} .option-state{display:block;font-size:12px;color:var(--muted);margin-top:2px}
${B} .option .actions{margin-top:0;flex-shrink:0;justify-content:flex-end}
${B} #records .query-result{margin:6px 22px 18px;padding:6px 18px 16px}
${B} .detail [data-rule]{margin-top:9px;padding-left:13px;border-left:2px solid var(--line);font-size:13px;color:#48556a}
@media(max-width:760px){
${B} .sidebar nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;overflow:visible}
${B} .sidebar nav button{flex-direction:column;justify-content:flex-start;gap:3px;white-space:normal;text-align:center;line-height:1.25;padding:8px 4px;font-size:11px;position:relative}
${B} .sidebar nav button small{position:absolute;top:4px;right:8px;margin:0;padding:0 5px;border-radius:8px;background:#e1e9f7;font-size:10px}
${B} .sidebar nav button small:empty{display:none}
${B} .detail article{padding:22px 18px 36px}
${B} .option{flex-direction:column;align-items:stretch}
${B} .detail .actions button{flex:1 1 auto}
${B}[data-view=review] .workspace{display:flex;flex-direction:column}
${B}[data-view=review] .detail{order:-1;border-bottom:1px solid var(--line)}
${B}[data-view=review] #records,${B}[data-view=record] #records,${B}[data-view=schedule] #records,${B}[data-view=waitlists] #records{max-height:none}
}`;
try {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
} catch { /* a browser without constructable stylesheets shows the shared layout as it is */ }
const narrow = () => window.matchMedia('(max-width:760px)').matches;
// Bring the view the student has just opened to the top of the screen: now, and once more
// when what it reads has arrived, because until then the page may be too short to scroll.
let reveal = false;
const scrollToView = () => { if (narrow()) document.querySelector('.detail').scrollIntoView({block: 'start'}); else window.scrollTo(0, 0); };
const showDetail = () => { reveal = true; scrollToView(); };
// On a phone the list sits above the view; choosing a row scrolls to what it opened.
let picked = false;
document.addEventListener('click', event => { reveal = false; picked = Boolean(event.target.closest && event.target.closest('#records .record[data-record-id]')); }, true);

// ---- words -------------------------------------------------------------------------
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STAMP = /(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::\d\d(?:\.\d+)?)?(?:Z|[-+]\d\d:\d\d)/;
// A stored time in words, for example "Fri, Jan 22, 2027, 5:00 PM". The App stores every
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
const days = list => list.map(d => d[0] + d.slice(1).toLowerCase()).join('/');
const times = meetings => meetings.length ? meetings.map(m => days(m.days) + ' ' + hours(m.start, m.end)).join(', ') : 'No scheduled meetings';
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const seats = s => (s.available > 0 ? s.available + ' of ' + s.capacity + ' seats open' : 'Full (' + plural(s.capacity, 'seat') + ')')
  + (s.held ? ' · ' + s.held + ' held for a seat offer' : '');
const list = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];

// ---- what the page knows, all of it read from the App ----------------------------
const catalog = ui => ui.aux.catalog || ui.records;
const sectionOf = (ui, id) => {
  for (const course of catalog(ui)) for (const section of course.sections) if (section.id === id) return {course, section};
  return null;
};
const sectionName = (ui, id) => { const found = sectionOf(ui, id); return found ? found.course.code + ' ' + found.section.label : 'another section'; };
const bundleName = (ui, ids) => ids.map(id => { const found = sectionOf(ui, id); return found ? found.section.label : 'a section'; }).join(' + ');
const courseBundle = (ui, ids) => { const found = sectionOf(ui, ids[0]); return (found ? found.course.code + ' ' : '') + bundleName(ui, ids); };
const courseCode = (ui, id) => { const course = catalog(ui).find(c => c.id === id); return course ? course.code : 'a course'; };
const enrollments = ui => ui.aux.schedule ? ui.aux.schedule.enrollments : [];
const enrollmentFor = (ui, course) => enrollments(ui).find(e => e.course_id === course.id) || null;
const entriesFor = (ui, course) => (ui.aux.waitlist ? ui.aux.waitlist.entries : []).filter(e => e.course_id === course.id);
const offerFor = (ui, entry) => (ui.aux.waitlist ? ui.aux.waitlist.offers : []).find(o => o.entry_id === entry.id) || null;
// An offer past its deadline can no longer be answered; the page says so wherever it would say "offered".
const offerTag = offer => tag(offer.expired ? 'Offer deadline passed' : 'Seat offered');
const sameBundle = (a, b) => a.length === b.length && a.every(id => b.includes(id));
const pairs = (ui, conflicts) => conflicts.map(([a, b]) => sectionName(ui, a) + ' and ' + sectionName(ui, b)).join('; ');
const line = (label, ...content) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, ...content));
const heading = text => el('h3', {}, text);
const note = text => el('p', {class: 'muted'}, text);
const lead = text => el('p', {class: 'lead'}, text);
const panel = (kind, attrs, title, ...content) => el('div', {class: 'panel ' + kind, ...attrs}, el('strong', {}, title), ...content);
const busy = value => document.querySelector('#app').setAttribute('aria-busy', String(value));

// The App's own sentence, when it can be shown to a student as it is: times are written
// out and sections named. A sentence that still carries a record identifier, a rule code
// or the App's internal vocabulary is not shown; the page's own wording is used instead.
const INTERNAL = /\b(?:sec|enr|off|wl|evt|ntc|crs|stu)-[\w-]+|\b[a-z]+(?:_[a-z]+)+\b|\[[^\]]*\]|\bledger\b/;
function plain(ui, text) {
  if (!text) return null;
  const out = text.replace(new RegExp(STAMP.source, 'g'), stamp => when(stamp))
    .replace(/\bsec-[\w-]+/g, id => { const found = sectionOf(ui, id); return found ? found.course.code + ' ' + found.section.label : id; })
    .replace(/\b(MON|TUE|WED|THU|FRI|SAT|SUN)\b/g, d => d[0] + d.slice(1).toLowerCase())
    .replace(/\b(\d\d:\d\d)-(\d\d:\d\d)\b/g, (all, start, end) => hours(start, end))
    .replace(/\bbundle\b/g, 'combination');
  return INTERNAL.test(out) ? null : out;
}

// Why a change cannot be made, in the student's words. Each rule the App can report has a
// short name and a sentence. Where the App sends the facts with the refusal (which sections
// overlap, which prerequisite is missing, which section is full) the sentence states them.
const REASONS = {
  time_conflict: ['Time conflict', (ui, f) => f.conflicts && f.conflicts.length
    ? 'These classes would meet at the same time: ' + pairs(ui, f.conflicts) + '.' : 'It would meet at the same time as another of your classes.'],
  credit_limit_exceeded: ['Over the credit limit', 'This would put you over your credit limit for the term.', true],
  prerequisite_missing: ['Prerequisite not completed', (ui, f) => f.missing_prerequisites && f.missing_prerequisites.length
    ? 'This course requires ' + list(f.missing_prerequisites) + ', which you have not completed.' : 'You have not completed a course this one requires.'],
  section_full: ['Section full', (ui, f) => (f.full_section_ids && f.full_section_ids.length
    ? 'No seat is open in ' + list(f.full_section_ids.map(id => sectionName(ui, id))) + '.' : 'No seat is open in one of these sections.')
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
function reason(ui, failure) {
  const [title, text, appSentence] = REASONS[failure.code] || UNKNOWN;
  if (typeof text === 'function') return [title, text(ui, failure)];
  return [title, (appSentence && plain(ui, failure.message)) || text];
}
const refusal = (ui, failure, attr) => { const [title, text] = reason(ui, failure); return panel('bad', {role: 'note', [attr]: failure.code}, title, el('p', {}, text)); };
// The line under the toolbar never shows an identifier or a rule code either.
const say = (ui, error) => ui.error(Error(error && error.code ? reason(ui, {code: error.code})[1]
  : 'The page could not reach the registration system. Check the connection and press Refresh.'));

// What the student did, and what they were told, in words.
const DID = {
  'enrollment.enroll': 'Enrolled in', 'enrollment.withdraw': 'Withdrew from', 'enrollment.swap': 'Swapped to', 'waitlist.join': 'Joined the waitlist for',
  'waitlist.leave': 'Left the waitlist for', 'offer.accept': 'Accepted a seat in', 'offer.decline': 'Declined a seat in'
};
const did = (ui, r) => (r.action === 'waitlist.join' && r.refs.enrollment_id ? 'Joined the waitlist to swap to' : DID[r.action] || 'Changed') + ' '
  + (r.refs.section_ids ? courseBundle(ui, r.refs.section_ids) : courseCode(ui, r.refs.course_id));
const NOTICES = {
  offer_issued: ['Seat offered', (ui, n) => 'A seat in ' + courseCode(ui, n.refs.course_id) + ' is being held for you' + (n.refs.expires_at ? ' until ' + when(n.refs.expires_at) : '')
    + '. It is not an enrollment yet: accept or decline it in Waitlists & offers.' + (n.refs.enrollment_id ? ' Accepting replaces your current enrollment; until then you keep it.' : '')],
  offer_expired: ['Seat offer expired', (ui, n) => 'Your seat offer for ' + courseCode(ui, n.refs.course_id) + ' ended' + (n.refs.expires_at ? ' on ' + when(n.refs.expires_at) : '')
    + ' without an answer. The seat was released and you are no longer on that waitlist.' + (n.refs.enrollment_id ? ' Your current enrollment is unchanged.' : '')],
  section_rescheduled: ['Class time changed', (ui, n) => plain(ui, (n.text || '').replace(/ and hold offer [\w-]+,/, ' and have a seat offer,'))
    || 'The meeting time of a ' + courseCode(ui, n.refs.course_id) + ' section was changed.'],
  swap_cancelled: ['Pending swap cancelled', (ui, n) => plain(ui, n.text) || 'Your pending swap into ' + courseCode(ui, n.refs.course_id) + ' was cancelled.']
};
function told(ui, n) {
  const known = NOTICES[n.kind];
  return known ? [known[0] + ' · ' + courseCode(ui, n.refs.course_id), known[1](ui, n)] : ['Notice', plain(ui, n.text) || 'Something changed in your registration.'];
}

// ---- proposing, reviewing and confirming a change --------------------------------
// The one change under review, and the last one saved. Both live in the page
// only: a reload forgets them, which is the same as cancelling.
let proposal = null, outcome = null, acting = false;
const attempts = new Map();

// A button that proposes one operation. `preview` names the change for
// change.preview where the App can preview it (enroll, withdraw, swap, accept an
// offer); for the queue operations it is absent and `effect` says in words what
// confirming will do. `done` is the sentence shown once it is saved.
function operation(ui, label, tool, args, course, {title, done, preview = null, effect = '', primary = false}) {
  if (!ui.has(T(tool)) || !ui.aux.version) return null;
  const button = el('button', {type: 'button', class: primary ? 'primary' : '', 'data-propose': tool}, label);
  button.addEventListener('click', async () => {
    if (acting) return;
    acting = true; busy(true);
    proposal = {title, done, tool, args, preview, effect, course_id: course.id, seen: ui.aux.version, result: null, error: null};
    outcome = null;
    try {
      if (preview && ui.has(T('change.preview'))) proposal.result = await ui.call(T('change.preview'), preview);
    } catch (error) { proposal.error = error; }
    acting = false;
    try { await ui.navigate('review'); showDetail(); } catch (error) { say(ui, error); }
    busy(false);
  });
  return button;
}
// The version a confirmation is checked against: the preview's, or the page's own read where there is no preview.
const reviewedAt = () => proposal.result ? proposal.result.version : proposal.seen;

async function confirm(ui) {
  if (acting || !proposal) return;
  const payload = {...proposal.args, expected_version: reviewedAt()}, key = proposal.tool + JSON.stringify(payload);
  if (!attempts.has(key)) attempts.set(key, 'web-' + crypto.randomUUID());
  acting = true; busy(true);
  try {
    const result = await ui.call(T(proposal.tool), {...payload, request_id: attempts.get(key)});
    attempts.delete(key);
    // The enrollment a swap replaces is named now, while the page still holds it.
    const replaced = result.replaced_id ? enrollments(ui).find(e => e.id === result.replaced_id) : null;
    outcome = {done: proposal.done, tool: proposal.tool, result, replaced: replaced ? replaced.code + ' ' + replaced.sections.map(s => s.label).join(' + ') : null};
    proposal = null;
    acting = false;
    await ui.refresh();
    showDetail();
  } catch (error) {
    acting = false;
    proposal.error = error;
    busy(false);
    if (error.code) say(ui, error); else ui.error(Error('No answer was received. See below.'));
    await ui.navigate('review').catch(() => {});
    document.querySelector('#status').scrollIntoView({block: 'nearest'});
  }
}
// Compute the preview again at the ledger's current state, after reading the page again.
async function previewAgain(ui) {
  if (acting || !proposal) return;
  acting = true; busy(true);
  try {
    await ui.refresh();
    // The shell marks the page ready when its own read ends; the new preview is still to come.
    busy(true);
    proposal.error = null; proposal.seen = ui.aux.version; proposal.result = null;
    if (proposal.preview) proposal.result = await ui.call(T('change.preview'), proposal.preview);
  } catch (error) { proposal.error = error; }
  acting = false;
  await ui.navigate('review').catch(error => say(ui, error));
  showDetail();
  busy(false);
}
const act = (label, run, primary, name) => {
  const button = el('button', {type: 'button', class: primary ? 'primary' : '', ...(name ? {'data-operation': name} : {})}, label);
  button.addEventListener('click', run);
  return button;
};
// A button that only opens another view.
const go = (ui, label, section, primary) => act(label, () => ui.navigate(section).then(showDetail).catch(error => say(ui, error)), primary);

// ---- lists ------------------------------------------------------------------------
function row(listed, ui) {
  // The copy read together with the schedule and the waitlists, so one row never mixes two versions.
  const course = catalog(ui).find(c => c.id === listed.id) || listed;
  const enrollment = enrollmentFor(ui, course), entries = entriesFor(ui, course);
  let subtitle = plural(course.credits, 'credit') + ' · ' + course.sections.map(s => s.label + ': ' + (s.available > 0 ? s.available + ' open' : 'full')).join(' · ');
  if (ui.section === 'schedule' && enrollment) subtitle = enrollment.sections.map(s => s.label + ' ' + times(s.meetings)).join(' · ');
  if (ui.section === 'waitlists') {
    subtitle = entries.map(entry => {
      const offer = offerFor(ui, entry);
      if (offer) return (offer.expired ? 'Offer deadline passed ' : 'Seat held until ') + when(offer.expires_at);
      return bundleName(ui, entry.section_ids) + ': position ' + entry.rank + (entry.blocked_by.length ? ', on hold' : '');
    }).join(' · ');
  }
  return ui.record(course,
    el('span', {class: 'record-title'}, course.code + ' · ' + course.title),
    el('span', {class: 'record-subtitle'}, subtitle),
    el('span', {class: 'tags'}, enrollment ? tag('Enrolled') : null,
      entries.some(entry => offerFor(ui, entry)) ? offerTag(entries.map(entry => offerFor(ui, entry)).find(Boolean)) : entries.length ? tag('On waitlist') : null));
}
// A line of a list that is not a course: a completed course, a change the student made, a notice.
const item = (title, subtitle, attrs = {}) => el('div', {class: 'record', ...attrs}, el('span', {class: 'record-title'}, title), el('span', {class: 'record-subtitle'}, subtitle));

// Two classes that meet at the same time, and, where a change by the university made them do so, that change.
function conflictText(ui, conflict) {
  const [a, b] = conflict.section_ids, cause = conflict.caused_by;
  return sectionName(ui, a) + ' and ' + sectionName(ui, b) + ' meet at the same time.' + (cause
    ? ' This began when the university moved ' + sectionName(ui, cause.section_id) + ' on ' + when(cause.replaced_at) + '. You are still enrolled in both.' : '');
}
const conflictNote = (ui, conflict) => panel('bad', {role: 'note', 'data-conflict': conflict.section_ids.join(' '), ...(conflict.caused_by ? {'data-event': conflict.caused_by.event_id} : {})},
  'Time conflict', el('p', {}, conflictText(ui, conflict)));

function scheduleSummary(ui) {
  const schedule = ui.aux.schedule;
  if (!schedule) return note('The schedule is not available to this account.');
  const box = el('section', {class: 'query-result', 'aria-label': 'Schedule summary', 'data-summary': 'schedule'},
    line('Credits', schedule.credits.enrolled + ' of ' + schedule.credits.limit),
    line('Time conflicts', schedule.conflicts.length ? String(schedule.conflicts.length) : 'None'));
  for (const conflict of schedule.conflicts) box.append(note(conflictText(ui, conflict)));
  if (schedule.pending_swaps.length) box.append(note(plural(schedule.pending_swaps.length, 'pending swap') + ': see Waitlists & offers.'));
  return box;
}

function waitlistSummary(ui) {
  const waitlist = ui.aux.waitlist;
  if (!waitlist) return note('Waitlists are not available to this account.');
  return el('section', {class: 'query-result', 'aria-label': 'Waitlist summary', 'data-summary': 'waitlists'},
    line('On waitlist', plural(waitlist.entries.length, 'course')),
    line('Seat offers open', String(waitlist.offers.filter(o => !o.expired).length)),
    waitlist.offers.some(o => o.expired) ? line('Offers past their deadline', String(waitlist.offers.filter(o => o.expired).length)) : null,
    note('A place on a waitlist or a seat offer is not an enrollment and adds no credits.'));
}

// The list beside the academic record: the completed courses, oldest first.
function recordList(ui) {
  const record = ui.aux.record, out = [];
  if (!record) return [note('The academic record is not available to this account.')];
  const done = record.completed_courses;
  out.push(el('section', {class: 'query-result', 'aria-label': 'Record summary', 'data-summary': 'record'},
    line('Completed courses', String(done.length)),
    line('Completed credits', String(done.reduce((sum, c) => sum + c.credits, 0))),
    line('Credits this term', record.credits.enrolled + ' of ' + record.credits.limit)));
  for (const c of done) out.push(item(c.code + ' · ' + c.title, c.term + ' · ' + plural(c.credits, 'credit') + ' · grade ' + c.grade, {'data-completed': c.code}));
  return out;
}

// The list beside Change review: everything recorded for this account, newest first.
function activityList(ui) {
  const activity = ui.aux.activity;
  if (!activity) return [note('Activity is not available to this account.')];
  const rows = [...activity.receipts.map(r => ({...r, receipt: true})), ...activity.notices].sort((a, b) => b.seq - a.seq);
  const out = [el('section', {class: 'query-result', 'aria-label': 'Activity summary', 'data-summary': 'activity'},
    line('Changes you made', String(activity.receipts.length)), line('Notices', String(activity.notices.length)),
    note('Each change you confirmed is listed with its confirmation number. A notice tells you about something that happened to your registration, such as a seat offer or a change of class time.'))];
  for (const r of rows) {
    if (r.receipt) out.push(item(did(ui, r), when(r.at) + ' · Confirmation ' + r.id, {'data-receipt': r.id, 'data-action': r.action}));
    else { const [title, text] = told(ui, r); out.push(item(title, when(r.at) + ' · ' + text, {'data-notice': r.id, 'data-kind': r.kind})); }
  }
  return out;
}

// What a view says when it has nothing to show: beside the list when a search finds nothing,
// and in place of the view when the student has no enrollment or is on no waitlist.
const NO_MATCH = ['No courses found', 'Try a different search.'];
const NOTHING = {
  catalog: ['No course selected', 'Search for a course by its code, title or department.'],
  schedule: ['No enrollments yet', 'Courses you enroll in appear here.'],
  waitlists: ['You are not on a waitlist', 'When a course is full, you can join its waitlist from Course detail.']
};
function nothingHere(ui) {
  const [title, text] = NOTHING[ui.section] || NOTHING.catalog;
  return el('div', {class: 'empty'}, el('h3', {}, title), el('p', {}, text),
    ui.section === 'schedule' || ui.section === 'waitlists' ? el('div', {class: 'actions'}, go(ui, 'Browse courses', 'course', true)) : null);
}
// The corner of the page says whose registration this is, from the academic record. Until the
// record has been read, the shell's own text stands there.
function identity(ui) {
  const foot = document.querySelector('.sidebar-foot'), record = ui.aux.record;
  if (!foot || !record) return;
  foot.replaceChildren(el('span', {class: 'avatar small', 'aria-hidden': 'true'}, record.student.name.trim().slice(0, 1).toUpperCase() || '·'),
    el('div', {'data-identity': record.student.id}, el('strong', {}, record.student.name), el('small', {}, record.university.name + ' · ' + record.term.name)));
}
function renderList(shown, ui) {
  document.body.dataset.view = ui.section;
  identity(ui);
  const fragment = document.createDocumentFragment();
  // These two lists are not lists of courses; the shell's counter is set to what they hold.
  const counted = rows => { fragment.append(...rows); document.querySelector('.collection-count').textContent = String(rows.filter(r => r.classList.contains('record')).length); return fragment; };
  if (ui.section === 'record') return counted(recordList(ui));
  if (ui.section === 'review') return counted(activityList(ui));
  if (ui.section === 'schedule') fragment.append(scheduleSummary(ui));
  if (ui.section === 'waitlists') fragment.append(waitlistSummary(ui));
  for (const course of shown) fragment.append(row(course, ui));
  if (!shown.length && (ui.section === 'catalog' || ui.section === 'course')) fragment.append(el('div', {class: 'empty'}, el('h3', {}, NO_MATCH[0]), el('p', {}, NO_MATCH[1])));
  return fragment;
}

// ---- the ways a course can be taken, with the change each one allows ------------------
// One way of taking a course (a lecture, or a lecture with a lab), what stands in its way, and the one thing to do about it.
const option = (attrs, title, when_, state, ...controls) => el('div', {class: 'option', ...attrs},
  el('div', {}, el('span', {class: 'option-title'}, title), when_ ? el('span', {class: 'option-state'}, when_) : null, el('span', {class: 'option-state', 'data-state': ''}, state)),
  controls.some(Boolean) ? el('div', {class: 'actions'}, ...controls.filter(Boolean)) : null);
const queueEffect = 'You join at the end of the waitlist. This holds no seat and adds no credits. When a seat opens, it is offered to the first student in line who can take it.';
const pendingEffect = (ui, held) => 'You join the waitlist at its end, to swap. You keep your current enrollment (' + courseBundle(ui, held.sections.map(s => s.id))
  + ') until the swap goes through, and you keep it if you leave the waitlist or let an offer lapse.';
function bundleLines(detail, ui) {
  const course = detail.course, held = enrollmentFor(ui, course), entries = entriesFor(ui, course);
  const table = new Map(course.sections.map(s => [s.id, s]));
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
      const offer = offerFor(ui, waitingHere);
      state = !offer ? 'You are on the waitlist, position ' + waitingHere.rank : offer.expired ? 'Your seat offer passed its deadline' : 'A seat is being held for you';
      control = go(ui, offer && !offer.expired ? 'Answer the offer' : 'View waitlist', 'waitlists', Boolean(offer && !offer.expired));
    }
    else if (held && !full.length) {
      state = 'Seats open';
      control = operation(ui, 'Swap to ' + label, 'enrollment.swap', {id: held.id, section_ids: ids}, course,
        {title: 'Swap ' + course.code + ' to ' + label, done: 'You swapped ' + course.code + ' to ' + label, preview: {action: 'swap', id: held.id, section_ids: ids}, primary: true});
    }
    else if (held) {
      state = noSeat + '. You keep your current sections while you wait.';
      control = operation(ui, 'Wait to swap to ' + label, 'waitlist.join', {section_ids: ids, swap_from_enrollment_id: held.id}, course,
        {title: 'Wait to swap ' + course.code + ' to ' + label, done: 'You are waiting to swap ' + course.code + ' to ' + label, effect: pendingEffect(ui, held)});
    }
    else if (!full.length) {
      state = 'Seats open';
      control = operation(ui, 'Enroll in ' + label, 'enrollment.enroll', {section_ids: ids}, course,
        {title: 'Enroll in ' + name, done: 'You are enrolled in ' + name, preview: {action: 'enroll', section_ids: ids}, primary: true});
    }
    else {
      state = noSeat;
      control = operation(ui, 'Join waitlist for ' + label, 'waitlist.join', {section_ids: ids}, course,
        {title: 'Join the waitlist for ' + name, done: 'You joined the waitlist for ' + name, effect: queueEffect, primary: true});
    }
    return option({'data-bundle': ids.join(' ')}, label, meets, state, control);
  });
}

// Taking this course in place of one the student holds in another course: a swap
// when the combination has seats, a pending swap that keeps the place when it does not.
function replacement(detail, ui) {
  const course = detail.course, mine = enrollments(ui).filter(e => e.course_id !== course.id);
  if (enrollmentFor(ui, course) || entriesFor(ui, course).length || !mine.length) return [];
  const table = new Map(course.sections.map(s => [s.id, s]));
  const lines = mine.map(held => {
    const giving = held.code + ' ' + held.sections.map(s => s.label).join(' + ');
    const controls = detail.bundles.map(bundle => {
      const ids = bundle.section_ids, label = ids.map(id => table.get(id).label).join(' + '), target = course.code + ' ' + label;
      return bundle.available
        ? operation(ui, 'Swap for ' + label, 'enrollment.swap', {id: held.id, section_ids: ids}, course,
          {title: 'Swap ' + held.code + ' for ' + target, done: 'You swapped ' + held.code + ' for ' + target, preview: {action: 'swap', id: held.id, section_ids: ids}})
        : operation(ui, 'Wait to swap for ' + label, 'waitlist.join', {section_ids: ids, swap_from_enrollment_id: held.id}, course,
          {title: 'Wait to swap ' + held.code + ' for ' + target, done: 'You are waiting to swap ' + held.code + ' for ' + target, effect: pendingEffect(ui, held)});
    }).filter(Boolean);
    return controls.length ? option({'data-replace': held.id}, 'Give up ' + giving, null, 'You keep it unless the swap goes through', ...controls) : null;
  }).filter(Boolean);
  return lines.length ? [heading('Take this course in place of another'),
    note('One change gives up a course you hold and takes this one. If it cannot be made, you keep the course you have.'), ...lines] : [];
}

// A course is read again whenever it is shown. The same read tells whether the
// page is still current: if the ledger has moved on since the page was read,
// everything is read again before anything is shown from two versions.
let catchUps = 0;
function current(ui, read, id, render = () => []) {
  const more = el('div', {'data-detail': id}, note('Loading…'));
  read().then(detail => {
    if (!more.isConnected) return;
    if (sameVersion(detail.version, ui.aux.version)) {
      catchUps = 0;
      more.replaceChildren(...render(detail));
      if (reveal) { reveal = false; scrollToView(); }
      return;
    }
    if (catchUps++ < 2) return ui.refresh(id);
    more.replaceChildren(note('This page is out of date. Press Refresh.'));
  }).catch(error => say(ui, error));
  return more;
}
const withDetail = (course, ui, render) => current(ui, () => ui.call(T('course.get'), {id: course.id}), course.id, render);

// ---- view 1: Catalog: find a course ----------------------------------------------------
function catalogView(course, ui) {
  const mine = catalog(ui).find(c => c.id === course.id) || course, enrollment = enrollmentFor(ui, mine), entries = entriesFor(ui, mine);
  return el('article', {'data-view': 'catalog'},
    el('span', {class: 'kicker'}, mine.department),
    el('h2', {}, mine.code + ' · ' + mine.title),
    el('div', {class: 'tags'}, tag(plural(mine.credits, 'credit')), tag(mine.requires_lab ? 'Lecture + lab' : 'Lecture only'),
      enrollment ? tag('Enrolled') : null, entries.length ? tag('On waitlist') : null),
    ...mine.sections.map(s => line(s.label + ' · ' + times(s.meetings), seats(s))),
    line('Prerequisites', mine.prerequisite_codes.length ? mine.prerequisite_codes.join(', ') : 'None'),
    el('div', {class: 'actions'}, go(ui, 'View course details', 'course', true)),
    withDetail(mine, ui, () => []));
}

// ---- view 2: Course detail: everything about one course, and the changes it allows --------
// Where the student stands with this course, in one sentence of facts.
function standing(detail, ui) {
  const course = detail.course, held = enrollmentFor(ui, course), entries = entriesFor(ui, course), offers = entries.map(entry => offerFor(ui, entry)).filter(Boolean);
  if (held) return 'You are enrolled in ' + held.sections.map(s => s.label).join(' + ') + '.';
  if (offers.some(o => !o.expired)) return 'A seat is being held for you. Answer the offer before its deadline.';
  if (entries.length) return 'You are on the waitlist for this course.';
  if (!detail.registration.open) return 'Registration for this course is closed.';
  const missing = detail.prerequisites.filter(p => !p.completed).map(p => p.code);
  if (missing.length) return 'This course requires ' + list(missing) + ', which you have not completed.';
  return detail.bundles.some(b => b.available) ? 'Seats are open.' : 'This course is full. You can join its waitlist.';
}
function courseView(course, ui) {
  return el('article', {'data-view': 'course'},
    el('span', {class: 'kicker'}, course.department),
    el('h2', {}, course.code + ' · ' + course.title),
    el('div', {class: 'tags'}, tag(plural(course.credits, 'credit')), tag(course.requires_lab ? 'Lecture + lab' : 'Lecture only')),
    withDetail(course, ui, detail => {
      const c = detail.course, record = ui.aux.record, registration = detail.registration;
      const options = [...bundleLines(detail, ui), ...replacement(detail, ui)];
      const out = [lead(standing(detail, ui)), heading(c.requires_lab ? 'Lecture and lab options' : 'Section options'), ...options];
      if (!ui.has(T('enrollment.enroll'))) out.push(note('This session is read-only: you can look at everything, and no change can be made.'));
      else if (options.some(node => node.querySelector && node.querySelector('[data-propose]'))) out.push(note('Nothing changes until you confirm on the next screen.'));
      out.push(heading('Sections and seats'));
      for (const s of c.sections) {
        out.push(line(s.label + ' · ' + times(s.meetings), seats(s) + (s.version > 1 ? ' · class time was changed' : '')));
        if (s.linked_lecture_ids) out.push(note(s.label + ' can only be taken with ' + s.linked_lecture_ids.map(id => (c.sections.find(x => x.id === id) || {label: 'another lecture'}).label).join(' or ') + '.'));
      }
      out.push(heading('Requirements'));
      out.push(line('Prerequisites', detail.prerequisites.length
        ? detail.prerequisites.map(p => p.code + (p.completed ? ' (completed)' : ' (not completed)')).join(', ') : 'None'));
      out.push(registration.open ? line('Registration', 'Open until ', moment(registration.closes_at))
        : line('Registration', 'Closed. It runs from ', moment(registration.opens_at), ' to ', moment(registration.closes_at)));
      if (record) out.push(line('Your credits', record.credits.enrolled + ' of ' + record.credits.limit + ' in use; this course is ' + c.credits));
      return out;
    }));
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
function recordView(ui) {
  const box = el('article', {'data-view': 'record'});
  box.append(current(ui, () => ui.call(T('record.get'), {}), 'record', r => {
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
  return box;
}

// ---- view 4: My schedule ---------------------------------------------------------------
function scheduleView(course, ui) {
  const enrollment = enrollmentFor(ui, course), schedule = ui.aux.schedule;
  if (!enrollment) return el('article', {'data-view': 'schedule'}, el('h2', {}, course.code + ' · ' + course.title), note('You are not enrolled in this course.'));
  const mine = new Set(enrollment.sections.map(s => s.id));
  const conflicts = schedule.conflicts.filter(c => c.section_ids.some(id => mine.has(id)));
  const pending = schedule.pending_swaps.filter(p => p.from_enrollment_id === enrollment.id);
  const box = el('article', {'data-view': 'schedule', 'data-enrollment': enrollment.id},
    el('span', {class: 'kicker'}, 'Enrolled'),
    el('h2', {}, course.code + ' · ' + course.title),
    el('div', {class: 'tags'}, tag(plural(enrollment.credits, 'credit')), conflicts.length ? tag('Time conflict') : null, pending.length ? tag('Swap pending') : null));
  for (const conflict of conflicts) box.append(conflictNote(ui, conflict));
  if (conflicts.length) box.append(note('Swap to other sections or withdraw from one of the two courses to remove the conflict.'));
  box.append(...enrollment.sections.map(s => line(s.label, times(s.meetings))), line('Enrolled on', moment(enrollment.enrolled_at)));
  for (const swap of pending) {
    box.append(panel('hold', {role: 'note', 'data-pending': swap.entry_id}, 'Swap pending', el('p', {}, 'You are waiting to move to ' + courseBundle(ui, swap.section_ids)
      + (swap.status === 'offered' ? ', and a seat is on offer to you' : '') + '. You keep this enrollment until the swap is saved. Withdrawing from it cancels the pending swap.')));
  }
  box.append(withDetail(course, ui, detail => {
    const others = bundleLines(detail, ui).filter(node => !sameBundle(node.dataset.bundle.split(' '), [...mine]));
    return [heading('Change sections'), ...(others.length ? others : [note('This course has no other sections to move to.')])];
  }));
  const withdraw = operation(ui, 'Withdraw from ' + course.code, 'enrollment.withdraw', {id: enrollment.id}, course,
    {title: 'Withdraw from ' + course.code, done: 'You withdrew from ' + course.code, preview: {action: 'withdraw', id: enrollment.id}});
  if (withdraw) box.append(heading('Leave this course'), el('div', {class: 'actions'}, withdraw));
  return box;
}

// ---- view 5: Waitlists & offers ------------------------------------------------------------
function waitlistView(course, ui) {
  const entries = entriesFor(ui, course), held = enrollmentFor(ui, course);
  const box = el('article', {'data-view': 'waitlists'}, el('span', {class: 'kicker'}, 'Waitlist'), el('h2', {}, course.code + ' · ' + course.title));
  if (!entries.length) box.append(note('You are not on the waitlist for this course.'));
  for (const entry of entries) {
    const offer = offerFor(ui, entry), replaced = entry.swap_from_enrollment_id ? enrollments(ui).find(e => e.id === entry.swap_from_enrollment_id) : null;
    const name = courseBundle(ui, entry.section_ids);
    const part = el('section', {'data-entry': entry.id},
      heading(bundleName(ui, entry.section_ids)),
      el('div', {class: 'tags'}, offer ? offerTag(offer) : tag('On waitlist'), entry.swap_from_enrollment_id ? tag('Swap') : null, entry.blocked_by.length ? tag('On hold') : null));
    if (offer && !offer.expired) {
      part.append(panel('good', {'data-offer': offer.id}, 'A seat is being held for you',
        el('p', {}, 'Accept or decline it by ', moment(offer.expires_at), '. It is not an enrollment yet, and after the deadline it can no longer be answered.'),
        el('div', {class: 'actions'},
          operation(ui, 'Accept seat', 'offer.accept', {id: offer.id}, course,
            {title: 'Accept the seat in ' + name, done: 'You accepted the seat in ' + name, preview: {action: 'accept_offer', id: offer.id}, primary: true}),
          operation(ui, 'Decline', 'offer.decline', {id: offer.id}, course,
            {title: 'Decline the seat in ' + name, done: 'You declined the seat in ' + name,
              effect: 'Declining gives up the seat being held for you and takes you off this waitlist. It cannot be undone; you can join the waitlist again, at its end.'}))));
    }
    if (offer && offer.expired) {
      part.append(panel('hold', {'data-offer': offer.id}, 'The deadline for this seat offer has passed',
        el('p', {}, 'It ended on ', moment(offer.expires_at), ' and can no longer be accepted or declined. The university closes it shortly; leaving the waitlist releases the seat now.')));
    }
    part.append(line('Position', String(entry.rank)), line('Joined', moment(entry.joined_at)),
      line('Waiting for', entry.waiting_for_section_ids.length ? 'A seat in ' + list(entry.waiting_for_section_ids.map(id => sectionName(ui, id))) : 'Nothing: the seats are ready'));
    if (entry.swap_from_enrollment_id) {
      const original = replaced || held;
      part.append(note('This is a swap. Accepting a seat replaces your current ' + (original ? original.code + ' (' + original.sections.map(s => s.label).join(' + ') + ')' : 'enrollment')
        + '. Until then you keep it, and you keep it if you leave this waitlist.'));
    }
    for (const failure of entry.blocked_by) part.append(refusal(ui, failure, 'data-blocked'));
    if (entry.blocked_by.length) part.append(note('While this stands you keep your place, but a seat that opens goes to the next student who can take it.'));
    const leave = operation(ui, 'Leave waitlist', 'waitlist.leave', {id: entry.id}, course,
      {title: 'Leave the waitlist for ' + name, done: 'You left the waitlist for ' + name,
        effect: 'Leaving gives up your place on this waitlist.' + (offer ? ' Your seat offer is cancelled and the held seat is released.' : '')
          + (entry.swap_from_enrollment_id ? ' Your current enrollment is not affected.' : '')});
    if (leave) part.append(el('div', {class: 'actions'}, leave));
    box.append(part);
  }
  box.append(withDetail(course, ui, () => []));
  return box;
}

// ---- view 6: Change review & activity ------------------------------------------------------
const CHANGE = {added: 'Added', removed: 'Removed', kept: 'Kept'};
function reviewView(ui) {
  const box = el('article', {'data-view': 'review'}, el('span', {class: 'kicker'}, 'Change review'));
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
      el('div', {class: 'actions'}, go(ui, 'View my schedule', 'schedule', true), go(ui, 'View waitlists & offers', 'waitlists'))));
  }
  if (!proposal) {
    if (!outcome) box.append(el('h2', {}, 'Nothing to review'), note('Choose a change in Course detail, My schedule or Waitlists & offers. You review it here before anything is saved.'));
    box.append(current(ui, () => ui.call(T('activity.list'), {}), 'review'));
    return box;
  }
  const p = proposal, r = p.result, at = reviewedAt(), behind = !sameVersion(at, ui.aux.version);
  const stale = p.error && p.error.code === 'stale_version';
  // An error with no status came from the connection, not from the App: the request may or may not have been handled.
  const unanswered = Boolean(p.error) && !p.error.code && !(p.preview && !r);
  // The preview itself could not be read: there is nothing to judge and nothing was sent.
  const unread = Boolean(p.preview && !r && p.error && !p.error.code);
  const allowed = r ? r.allowed : !(p.preview && p.error);
  const part = el('section', {'data-proposal': p.tool, 'data-version': at ? at.epoch + '.' + at.revision : ''}, el('h2', {}, p.title));
  // Where this review stands, said once at the top: it must never read "ready" beside a notice that says otherwise.
  const standing = unanswered ? ['No answer received', 'Your request was sent, and no answer came back.']
    : stale || behind ? ['Out of date', 'This review is out of date, and nothing has been saved.']
    : r && !r.allowed ? ['Cannot be done', 'This change cannot be made, and nothing has changed.']
    : ['Ready to confirm', r ? 'Nothing has changed yet. Check the result below, then confirm.' : 'Nothing has changed yet.'];
  if (r) {
    part.append(el('div', {class: 'tags'}, tag(standing[0])), lead(standing[1]));
    for (const failure of r.failures) part.append(refusal(ui, failure, 'data-failure'));
    part.append(line('Credits', r.credits.current + ' now, ' + r.credits.resulting + ' after this change (limit ' + r.credits.limit + ')'));
    part.append(heading('Your schedule after this change'));
    for (const e of r.schedule) part.append(el('div', {class: 'metadata-line', 'data-change': e.change}, el('span', {}, CHANGE[e.change] || 'Changed'), el('strong', {}, courseBundle(ui, e.section_ids))));
    part.append(line('Time conflicts after', r.conflicts.resulting.length ? pairs(ui, r.conflicts.resulting) : 'None'));
    if (r.conflicts.introduced.length) part.append(line('New time conflicts', pairs(ui, r.conflicts.introduced)));
    if (r.conflicts.resolved.length) part.append(line('Conflicts this removes', pairs(ui, r.conflicts.resolved)));
    if (r.cancelled_entry_ids.length) {
      const waiting = ui.aux.waitlist ? ui.aux.waitlist.entries : [];
      part.append(el('div', {class: 'metadata-line', 'data-cancels': r.cancelled_entry_ids.join(' ')}, el('span', {}, 'Pending swaps this cancels'),
        el('strong', {}, r.cancelled_entry_ids.map(id => { const entry = waiting.find(e => e.id === id); return entry ? 'Your pending swap to ' + courseBundle(ui, entry.section_ids) : 'One of your pending swaps'; }).join('; '))));
    }
  } else if (unread) {
    part.append(panel('hold', {role: 'alert', 'data-code': 'no_preview'}, 'The preview could not be loaded', el('p', {}, 'Nothing was sent and nothing has changed. Check the connection and review it again.')));
  } else if (p.preview && p.error && !stale) {
    part.append(el('div', {class: 'tags'}, tag('Cannot be done')), refusal(ui, {code: p.error.code, message: p.error.message}, 'data-failure'));
  } else {
    part.append(el('div', {class: 'tags'}, tag(standing[0])), lead(standing[1]),
      panel('', {'data-effect': ''}, 'What happens when you confirm', el('p', {}, p.effect)),
      note('It is checked when you confirm. If it cannot be done you are told why, and nothing changes.'));
  }
  if (unanswered) {
    part.append(panel('hold', {role: 'alert', 'data-code': 'no_answer'}, 'No answer was received',
      el('p', {}, 'We cannot tell whether this was saved. Try again: the same request is sent once more, and if it was already saved you get the original confirmation. Nothing is saved twice.')));
  } else if (stale) {
    part.append(panel('hold', {role: 'alert', 'data-code': 'stale_version'}, 'Something changed', el('p', {}, REASONS.stale_version[1])));
  } else if (p.error && !(p.preview && !r)) {
    const [title, text] = reason(ui, {code: p.error.code, message: p.error.message});
    part.append(panel('bad', {role: 'alert', 'data-code': p.error.code}, 'Not saved: ' + title, el('p', {}, text)));
  }
  if (behind && !stale && !unanswered) part.append(panel('hold', {role: 'note', 'data-behind': ''}, 'Something changed', el('p', {}, 'Your registration changed after you reviewed this. Review it again before confirming.')));
  part.append(el('div', {class: 'actions'},
    unanswered ? act('Try again', () => confirm(ui), true, p.tool) : null,
    allowed && !behind && !stale && !unanswered ? act('Confirm', () => confirm(ui), true, p.tool) : null,
    (behind || stale || unread) && !unanswered ? act('Review again', () => previewAgain(ui), true) : null,
    act(allowed ? 'Cancel' : 'Close', () => { proposal = null; ui.navigate('review').catch(error => say(ui, error)); })));
  box.append(part);
  box.append(current(ui, () => ui.call(T('activity.list'), {}), 'review'));
  return box;
}

const VIEWS = {catalog: catalogView, course: courseView, schedule: scheduleView, waitlists: waitlistView};

export const config = {
  id: APP,
  title: 'Course Registration',
  description: 'Inspect courses, enroll, wait for seats and swap sections for one term.',
  symbol: '✎',
  searchLabel: 'Search courses',
  list: T('catalog.search'), collection: 'courses', queryField: 'query', listArgs: {},
  get: T('course.get'), item: 'course',
  heading: course => course.code + ' · ' + course.title,
  subtitle: course => plural(course.credits, 'credit') + ' · ' + course.department,
  initialSection: 'catalog',
  // Changes are proposed where they apply, as buttons in the views, and confirmed in Change review.
  actions: [],
  // The student's own schedule, waitlists, record and activity, re-read with every
  // refresh, together with the whole catalog. The reads must report the same ledger
  // version; if a change landed between them they are read again.
  load: async ui => {
    const read = (name, args = {}) => ui.has(T(name)) ? ui.call(T(name), args) : Promise.resolve(null);
    for (let attempt = 0; ; attempt++) {
      const [schedule, waitlist, record, activity, all] = await Promise.all([read('schedule.get'), read('waitlist.list'), read('record.get'), read('activity.list'), read('catalog.search')]);
      const versions = [schedule, waitlist, record, activity, all].filter(Boolean).map(r => r.version);
      const consistent = versions.length > 0 && versions.every(v => sameVersion(v, versions[0]));
      if (consistent || attempt === 2) return {schedule, waitlist, record, activity, catalog: all ? all.courses : null, version: consistent ? versions[0] : null};
    }
  },
  sections: ui => [
    {id: 'catalog', label: 'Catalog', symbol: '▤'},
    {id: 'course', label: 'Course detail', symbol: '◫', count: false},
    {id: 'record', label: 'Academic record & rules', symbol: '❖', filter: () => false, count: false},
    {id: 'schedule', label: 'My schedule', symbol: '▦', filter: course => Boolean(enrollmentFor(ui, course))},
    {id: 'waitlists', label: 'Waitlists & offers', symbol: '⧖', filter: course => entriesFor(ui, course).length > 0},
    {id: 'review', label: 'Change review & activity', symbol: '✓', filter: () => false, count: false}
  ],
  renderList,
  view: (course, ui) => {
    if (picked && narrow()) reveal = true;
    picked = false;
    return (VIEWS[ui.section] || catalogView)(course, ui);
  },
  // The two views that are not about one course are drawn where the shell has no course selected.
  emptyView: ui => ui.section === 'record' ? recordView(ui) : ui.section === 'review' ? reviewView(ui) : nothingHere(ui)
};

mount(config);
