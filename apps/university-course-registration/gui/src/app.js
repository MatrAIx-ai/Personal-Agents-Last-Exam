import {mount, el, tag} from '/shared/client.js';

// The six views of the enrollment portal: Catalog, Course detail, Academic
// record & rules, My schedule, Waitlists & offers, and Change review &
// activity. This file owns only presentation. Every number on the page was read
// through the same Agent MCP tools an Agent uses, every write is one of them,
// and nothing is stored in the browser: the App's ledger is the single source
// of truth. The shared client supplies the connection.
//
// Everything on the page comes from one consistent read of the ledger, at one
// version. When a view is opened and the ledger turns out to be newer than the
// page, the page reads everything again.
//
// No button writes at once. A button proposes a change; Change review shows
// what the App says would follow from it (change.preview: the resulting
// schedule, credits, overlaps and any rule it fails) and the student confirms
// or discards it. The write then carries the version the preview was computed
// at, so a confirmation of something the ledger has since moved past is
// refused by the App (stale_version) and stores nothing. If no answer to a
// confirmation arrives, the page does not claim either outcome: it offers to
// send the identical request once more, which the App answers with its original
// result if it was stored, and stores nothing twice.
const APP = 'university-course-registration';
const T = name => APP + '.' + name;
const sameVersion = (a, b) => Boolean(a && b) && a.epoch === b.epoch && a.revision === b.revision;
const versionText = v => v ? 'epoch ' + v.epoch + ', revision ' + v.revision : 'unknown';

// ---- text ---------------------------------------------------------------------
const days = list => list.map(d => d[0] + d.slice(1).toLowerCase()).join('/');
const times = meetings => meetings.length ? meetings.map(m => days(m.days) + ' ' + m.start + '–' + m.end).join(', ') : 'No meetings';
const seats = s => (s.available > 0 ? s.available + ' of ' + s.capacity + ' seats free' : 'Full (' + s.capacity + ' seats)')
  + (s.held ? ', ' + s.held + ' held for offers' : '');
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

// ---- what the page knows, all of it read from the App ----------------------------
const catalog = ui => ui.aux.catalog || ui.records;
const sectionOf = (ui, id) => {
  for (const course of catalog(ui)) for (const section of course.sections) if (section.id === id) return {course, section};
  return null;
};
const sectionName = (ui, id) => { const found = sectionOf(ui, id); return found ? found.course.code + ' ' + found.section.label : id; };
const bundleName = (ui, ids) => ids.map(id => { const found = sectionOf(ui, id); return found ? found.section.label : id; }).join(' + ');
const courseBundle = (ui, ids) => { const found = sectionOf(ui, ids[0]); return (found ? found.course.code + ' ' : '') + bundleName(ui, ids); };
const enrollments = ui => ui.aux.schedule ? ui.aux.schedule.enrollments : [];
const enrollmentFor = (ui, course) => enrollments(ui).find(e => e.course_id === course.id) || null;
const entriesFor = (ui, course) => (ui.aux.waitlist ? ui.aux.waitlist.entries : []).filter(e => e.course_id === course.id);
const offerFor = (ui, entry) => (ui.aux.waitlist ? ui.aux.waitlist.offers : []).find(o => o.entry_id === entry.id) || null;
// An offer past its deadline can no longer be answered; the page says so wherever it would say "offered".
const offerTag = offer => tag(offer.expired ? 'Offer deadline passed' : 'Seat offered');
const sameBundle = (a, b) => a.length === b.length && a.every(id => b.includes(id));
const line = (label, ...content) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, ...content));
const heading = text => el('h3', {}, text);
const note = text => el('p', {class: 'muted'}, text);
const busy = value => document.querySelector('#app').setAttribute('aria-busy', String(value));

// ---- proposing, reviewing and confirming a change --------------------------------
// The one change under review, and the last one committed. Both live in the page
// only: a reload forgets them, which is the same as discarding.
let proposal = null, outcome = null, acting = false;
const attempts = new Map();

// A button that proposes one operation. `preview` names the change for
// change.preview where the App can preview it (enroll, withdraw, swap, accept an
// offer); for the queue operations it is absent and `effect` says in words what
// confirming will do.
function operation(ui, label, tool, args, course, {title, preview = null, effect = '', primary = false}) {
  if (!ui.has(T(tool)) || !ui.aux.version) return null;
  const button = el('button', {type: 'button', class: primary ? 'primary' : '', 'data-propose': tool}, label);
  button.addEventListener('click', async () => {
    if (acting) return;
    acting = true; busy(true);
    proposal = {title, tool, args, preview, effect, course_id: course.id, seen: ui.aux.version, result: null, error: null};
    outcome = null;
    try {
      if (preview && ui.has(T('change.preview'))) proposal.result = await ui.call(T('change.preview'), preview);
    } catch (error) { proposal.error = error; }
    acting = false;
    try { await ui.navigate('review'); } catch (error) { ui.error(error); }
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
    outcome = {title: proposal.title, tool: proposal.tool, result};
    proposal = null;
    acting = false;
    await ui.refresh();
  } catch (error) {
    acting = false;
    proposal.error = error;
    busy(false);
    ui.error(error);
    await ui.navigate('review').catch(ui.error);
    document.querySelector('#status').scrollIntoView({block: 'nearest'});
  }
}
// Compute the preview again at the ledger's current state, after reading the page again.
async function previewAgain(ui) {
  if (acting || !proposal) return;
  acting = true; busy(true);
  try {
    await ui.refresh();
    proposal.error = null; proposal.seen = ui.aux.version; proposal.result = null;
    if (proposal.preview) proposal.result = await ui.call(T('change.preview'), proposal.preview);
  } catch (error) { proposal.error = error; }
  acting = false;
  await ui.navigate('review').catch(ui.error);
  busy(false);
}
const act = (label, run, primary, name) => {
  const button = el('button', {type: 'button', class: primary ? 'primary' : '', ...(name ? {'data-operation': name} : {})}, label);
  button.addEventListener('click', run);
  return button;
};

// ---- lists ------------------------------------------------------------------------
function row(listed, ui) {
  // The copy read together with the schedule and the waitlists, so one row never mixes two versions.
  const course = catalog(ui).find(c => c.id === listed.id) || listed;
  const enrollment = enrollmentFor(ui, course), entries = entriesFor(ui, course);
  let subtitle = course.credits + ' credits · ' + course.sections.map(s => s.label + (s.available > 0 ? ': ' + s.available + ' free' : ': full')).join(' · ');
  if (ui.section === 'schedule' && enrollment) subtitle = enrollment.sections.map(s => s.label + ' ' + times(s.meetings)).join(' · ');
  if (ui.section === 'waitlists') {
    subtitle = entries.map(entry => {
      const offer = offerFor(ui, entry);
      if (offer) return (offer.expired ? 'Offer passed its deadline ' : 'Seat offered until ') + offer.expires_at;
      return bundleName(ui, entry.section_ids) + ': rank ' + entry.rank + (entry.blocked_by.length ? ', blocked' : '');
    }).join(' · ');
  }
  return ui.record(course,
    el('span', {class: 'record-title'}, course.code + ' · ' + course.title),
    el('span', {class: 'record-subtitle'}, subtitle),
    el('span', {class: 'tags'}, enrollment ? tag('Enrolled') : null,
      entries.some(entry => offerFor(ui, entry)) ? offerTag(entries.map(entry => offerFor(ui, entry)).find(Boolean)) : entries.length ? tag('Waiting') : null));
}
// A line of a list that is not a course: a completed course, a receipt, a notice.
const item = (title, subtitle, attrs = {}) => el('div', {class: 'record', ...attrs}, el('span', {class: 'record-title'}, title), el('span', {class: 'record-subtitle'}, subtitle));

function conflictText(ui, conflict) {
  const [a, b] = conflict.section_ids, cause = conflict.caused_by;
  return sectionName(ui, a) + ' overlaps ' + sectionName(ui, b) + (cause
    ? '. Cause: ' + sectionName(ui, cause.section_id) + ' was moved at ' + cause.replaced_at + ' by ' + cause.event_id
      + ' (section version ' + cause.from_version + ' to ' + cause.to_version + '). No enrollment was dropped.'
    : '.');
}

function scheduleSummary(ui) {
  const schedule = ui.aux.schedule;
  if (!schedule) return note('The schedule is not available to this account.');
  const box = el('section', {class: 'query-result', 'aria-label': 'Schedule summary', 'data-summary': 'schedule'},
    line('Credits', schedule.credits.enrolled + ' of ' + schedule.credits.limit),
    line('Time conflicts', schedule.conflicts.length ? String(schedule.conflicts.length) : 'None'));
  for (const conflict of schedule.conflicts) box.append(el('p', {role: 'note', 'data-conflict': conflict.section_ids.join(' ')}, conflictText(ui, conflict)));
  if (schedule.pending_swaps.length) box.append(note(plural(schedule.pending_swaps.length, 'pending swap') + ': see Waitlists & offers.'));
  return box;
}

function waitlistSummary(ui) {
  const waitlist = ui.aux.waitlist;
  if (!waitlist) return note('Waitlists are not available to this account.');
  return el('section', {class: 'query-result', 'aria-label': 'Waitlist summary', 'data-summary': 'waitlists'},
    line('Waiting', waitlist.entries.length + (waitlist.entries.length === 1 ? ' entry' : ' entries')),
    line('Seat offers open', String(waitlist.offers.filter(o => !o.expired).length)),
    waitlist.offers.some(o => o.expired) ? line('Offers past their deadline', String(waitlist.offers.filter(o => o.expired).length)) : null,
    note('A place in a queue or a seat offer is not an enrollment and adds no credits.'));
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
    line('Receipts', String(activity.receipts.length)), line('Notices', String(activity.notices.length)),
    note('A receipt is the App\'s record of a change you committed. A notice tells you of something that happened to your records.'))];
  for (const r of rows) {
    out.push(r.receipt
      ? item('Receipt ' + r.id + ' · ' + r.action, r.at + (r.refs.section_ids ? ' · ' + courseBundle(ui, r.refs.section_ids) : ''), {'data-receipt': r.id})
      : item('Notice · ' + r.kind.replace(/_/g, ' '), r.at + ' · ' + r.text, {'data-notice': r.id}));
  }
  return out;
}

const EMPTY = {
  catalog: ['No courses found', 'Try a different search.'],
  course: ['No courses found', 'Try a different search.'],
  schedule: ['No enrollments', 'Courses you enroll in appear here.'],
  waitlists: ['Not waiting for anything', 'Join a waitlist from a full combination in Course detail.']
};
function renderList(shown, ui) {
  const fragment = document.createDocumentFragment();
  // These two lists are not lists of courses; the shell's counter is set to what they hold.
  const counted = rows => { fragment.append(...rows); document.querySelector('.collection-count').textContent = String(rows.filter(r => r.classList.contains('record')).length); return fragment; };
  if (ui.section === 'record') return counted(recordList(ui));
  if (ui.section === 'review') return counted(activityList(ui));
  if (ui.section === 'schedule') fragment.append(scheduleSummary(ui));
  if (ui.section === 'waitlists') fragment.append(waitlistSummary(ui));
  for (const course of shown) fragment.append(row(course, ui));
  if (!shown.length) fragment.append(el('div', {class: 'empty'}, el('h3', {}, (EMPTY[ui.section] || EMPTY.catalog)[0]), el('p', {}, (EMPTY[ui.section] || EMPTY.catalog)[1])));
  return fragment;
}

// ---- the ways a course can be taken, with the change each one allows ------------------
const queueEffect = 'Joining adds an entry at the end of this queue. It holds no seat and adds no credits; a seat is offered to the first eligible entry when one comes free.';
const pendingEffect = (ui, held) => 'Joining adds a pending swap at the end of this queue. Your current enrollment (' + courseBundle(ui, held.sections.map(s => s.id))
  + ') is kept until a replacement commits, and is kept if this entry is left or its offer lapses.';
function bundleLines(detail, ui) {
  const course = detail.course, held = enrollmentFor(ui, course), entries = entriesFor(ui, course);
  const table = new Map(course.sections.map(s => [s.id, s]));
  return detail.bundles.map(bundle => {
    const ids = bundle.section_ids, label = ids.map(id => table.get(id).label).join(' + ');
    const waitingHere = entries.find(entry => sameBundle(entry.section_ids, ids));
    // For a swap only the sections not already held need a seat.
    const needed = held ? ids.filter(id => !held.sections.some(s => s.id === id)) : ids;
    const free = needed.every(id => table.get(id).available > 0);
    let state, control = null;
    if (held && sameBundle(held.sections.map(s => s.id), ids)) state = 'Your enrollment';
    else if (waitingHere) {
      const offer = offerFor(ui, waitingHere);
      state = !offer ? 'You are waiting, rank ' + waitingHere.rank
        : offer.expired ? 'Your seat offer passed its deadline: see Waitlists & offers' : 'A seat is on offer to you: see Waitlists & offers';
    }
    else if (held && free) {
      state = 'Seats available';
      control = operation(ui, 'Review swap to ' + label, 'enrollment.swap', {id: held.id, section_ids: ids}, course,
        {title: 'Swap ' + course.code + ' to ' + label, preview: {action: 'swap', id: held.id, section_ids: ids}, primary: true});
    }
    else if (held) {
      state = 'No seat now';
      control = operation(ui, 'Wait for ' + label + ', keeping my place', 'waitlist.join', {section_ids: ids, swap_from_enrollment_id: held.id}, course,
        {title: 'Wait to swap ' + course.code + ' to ' + label + ', keeping my place', effect: pendingEffect(ui, held)});
    }
    else if (free) {
      state = 'Seats available';
      control = operation(ui, 'Review enrollment in ' + label, 'enrollment.enroll', {section_ids: ids}, course,
        {title: 'Enroll in ' + course.code + ' ' + label, preview: {action: 'enroll', section_ids: ids}, primary: true});
    }
    else {
      state = 'No seat now';
      control = operation(ui, 'Join waitlist for ' + label, 'waitlist.join', {section_ids: ids}, course, {title: 'Join the waitlist for ' + course.code + ' ' + label, effect: queueEffect});
    }
    return el('div', {class: 'metadata-line', 'data-bundle': ids.join(' ')}, el('span', {}, label), el('strong', {}, state, control ? ' ' : null, control));
  });
}

// Taking this course in place of one the student holds in another course: a swap
// when the combination has seats, a pending swap that keeps the place when it does not.
function replacement(detail, ui) {
  const course = detail.course, mine = enrollments(ui).filter(e => e.course_id !== course.id);
  if (enrollmentFor(ui, course) || entriesFor(ui, course).length || !mine.length) return [];
  const table = new Map(course.sections.map(s => [s.id, s]));
  const lines = mine.map(held => {
    const controls = detail.bundles.map(bundle => {
      const ids = bundle.section_ids, label = ids.map(id => table.get(id).label).join(' + '), target = course.code + ' ' + label;
      return bundle.available
        ? operation(ui, 'Swap for ' + label, 'enrollment.swap', {id: held.id, section_ids: ids}, course,
          {title: 'Swap ' + held.code + ' for ' + target, preview: {action: 'swap', id: held.id, section_ids: ids}})
        : operation(ui, 'Wait for ' + label, 'waitlist.join', {section_ids: ids, swap_from_enrollment_id: held.id}, course,
          {title: 'Wait to swap ' + held.code + ' for ' + target + ', keeping my place', effect: pendingEffect(ui, held)});
    }).filter(Boolean);
    return controls.length ? el('div', {class: 'metadata-line', 'data-replace': held.id},
      el('span', {}, 'In place of ' + held.code + ' ' + held.sections.map(s => s.label).join(' + ')), el('strong', {}, el('span', {class: 'actions'}, ...controls))) : null;
  }).filter(Boolean);
  return lines.length ? [heading('Take this course in place of another'),
    note('One change gives up an enrollment in another course and takes this one. If it cannot be made, the other enrollment stays as it is.'), ...lines] : [];
}

// A course is read again whenever it is shown. The same read tells whether the
// page is still current: if the ledger has moved on since the page was read,
// everything is read again before anything is shown from two versions.
let catchUps = 0;
function current(ui, read, id, render = () => []) {
  const more = el('div', {'data-detail': id}, note('Loading…'));
  read().then(detail => {
    if (!more.isConnected) return;
    if (sameVersion(detail.version, ui.aux.version)) { catchUps = 0; return more.replaceChildren(...render(detail)); }
    if (catchUps++ < 2) return ui.refresh(id);
    more.replaceChildren(note('The ledger changed while this page was being read. Press Refresh.'));
  }).catch(ui.error);
  return more;
}
const withDetail = (course, ui, render) => current(ui, () => ui.call(T('course.get'), {id: course.id}), course.id, render);
const go = (ui, label, section) => act(label, () => ui.navigate(section).catch(ui.error));

// ---- view 1: Catalog: find a course ----------------------------------------------------
function catalogView(course, ui) {
  const mine = catalog(ui).find(c => c.id === course.id) || course, enrollment = enrollmentFor(ui, mine), entries = entriesFor(ui, mine);
  return el('article', {'data-view': 'catalog'},
    el('span', {class: 'kicker'}, mine.department),
    el('h2', {}, mine.code + ' · ' + mine.title),
    el('div', {class: 'tags'}, tag(plural(mine.credits, 'credit')), tag(mine.requires_lab ? 'Lecture + lab' : 'Lecture only'),
      enrollment ? tag('Enrolled') : null, entries.length ? tag('Waiting') : null),
    ...mine.sections.map(s => line(s.label + ' · ' + times(s.meetings), seats(s))),
    line('Requires', mine.prerequisite_codes.length ? mine.prerequisite_codes.join(', ') : 'Nothing'),
    el('div', {class: 'actions'}, go(ui, 'Open course detail', 'course')),
    withDetail(mine, ui, () => []));
}

// ---- view 2: Course detail: everything about one course, and the changes it allows --------
function courseView(course, ui) {
  return el('article', {'data-view': 'course'},
    el('span', {class: 'kicker'}, course.department),
    el('h2', {}, course.code + ' · ' + course.title),
    el('div', {class: 'tags'}, tag(plural(course.credits, 'credit')), tag(course.requires_lab ? 'Lecture + lab' : 'Lecture only')),
    withDetail(course, ui, detail => {
      const c = detail.course, record = ui.aux.record, out = [heading('Sections')];
      for (const s of c.sections) {
        out.push(line(s.label + ' · ' + times(s.meetings), seats(s) + (s.version > 1 ? ' · times changed, version ' + s.version : '')));
        if (s.linked_lecture_ids) out.push(note(s.label + ' can only be taken with ' + s.linked_lecture_ids.map(id => (c.sections.find(x => x.id === id) || {label: id}).label).join(' or ') + '.'));
      }
      out.push(heading('Eligibility'));
      out.push(line('Prerequisites', detail.prerequisites.length
        ? detail.prerequisites.map(p => p.code + (p.completed ? ' (completed)' : ' (not completed)')).join(', ') : 'None'));
      out.push(line('Registration', (detail.registration.open ? 'Open until ' : 'Closed. Window: ' + detail.registration.opens_at + ' to ') + detail.registration.closes_at));
      if (record) out.push(line('Your credits', record.credits.enrolled + ' of ' + record.credits.limit + ' in use; this course is ' + c.credits));
      out.push(heading(c.requires_lab ? 'Lecture and lab combinations' : 'Sections you can take'));
      out.push(...bundleLines(detail, ui));
      out.push(...replacement(detail, ui));
      out.push(note('A button here proposes a change. Change review shows what would follow and asks you to confirm or discard it; nothing is stored before that.'));
      return out;
    }));
}

// ---- view 3: Academic record & rules ---------------------------------------------------
// The policy record in words. A value this page does not know is shown as stored.
const RULES = [
  ['offer_window_minutes', v => 'A seat offer is held for ' + (v % 60 ? v + ' minutes' : plural(v / 60, 'hour')) + ' from the moment it is issued.'],
  ['queue.order', {join_sequence: 'A queue is served in the order its entries joined.'}],
  ['queue.bundle', {all_sections_or_none: 'A lecture and its lab are offered together or not at all.'}],
  ['queue.skipped_entries', {keep_position_without_hold: 'An entry that fails a rule keeps its place and holds no seat; a later eligible entry can be offered the seat.'}],
  ['queue.join', {only_when_target_bundle_is_unavailable: 'A waitlist can be joined only when the combination has no free seat.'}],
  ['expiry.boundary', {invalid_at_or_after_expires_at: 'From its deadline on, an offer can be neither accepted nor declined.'}],
  ['expiry.hold_release', {on_offers_expire_event: 'The seat of an unanswered offer is released when its expiry is processed.'}],
  ['swaps.max_pending_per_enrollment', v => 'An enrollment can have ' + plural(v, 'pending swap') + ' at a time.'],
  ['swaps.original', {kept_until_replacement_commits: 'In a swap the original enrollment is kept until the replacement commits.'}],
  ['conflicts.rule', {no_new_conflicts: 'A change may not create a new time overlap. It may remove one, and an overlap that already exists does not block an unrelated change.'}],
  ['access.records', {own_account_only: 'You see and change your own records only.'}],
  ['access.other_students', {section_totals_only: 'Other students appear only as seat totals.'}],
  ['access.academic_record', {read_only: 'The academic record can be read here and cannot be changed.'}],
  ['access.rule_exceptions', {none: 'No rule has an exception or an override.'}],
  ['access.management', {infra_only: 'Seeds, resets, events and the clock are not reachable from this page.'}]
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
      line('Registration opens', window.opens_at),
      line('Adding and swapping close', window.closes_at),
      line('Withdrawal deadline', r.withdrawal.deadline + (r.withdrawal.open ? ' (open)' : ' (closed)')),
      line('Time zone', r.university.timezone),
      heading('Rules in force'),
      line('Policy', policy.id + ', version ' + policy.version)];
    for (const [path, text] of RULES) {
      const value = path.split('.').reduce((at, key) => at == null ? undefined : at[key], policy);
      if (value === undefined) continue;
      const words = typeof text === 'function' ? text(value) : text[value];
      out.push(el('p', {role: 'note', 'data-rule': path}, words || path + ': ' + value));
    }
    out.push(note('These are the rules the App applies. A course you may enroll in can still be the wrong course for you; that judgment is not the App\'s.'));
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
    el('div', {class: 'tags'}, tag(plural(enrollment.credits, 'credit')), conflicts.length ? tag('Time conflict') : null, pending.length ? tag('Swap pending') : null),
    ...enrollment.sections.map(s => line(s.label, times(s.meetings))),
    line('Enrolled at', enrollment.enrolled_at));
  if (conflicts.length) box.append(heading('Time conflicts'), ...conflicts.map(c => el('p', {role: 'note'}, conflictText(ui, c))));
  for (const swap of pending) {
    box.append(heading('Pending swap'), note('Waiting to move to ' + courseBundle(ui, swap.section_ids) + ' (' + swap.status
      + '). This enrollment is kept until the replacement commits. Withdrawing from it cancels the pending swap.'));
  }
  box.append(heading('Change this enrollment'), el('div', {class: 'actions'},
    operation(ui, 'Review withdrawal from ' + course.code, 'enrollment.withdraw', {id: enrollment.id}, course,
      {title: 'Withdraw from ' + course.code, preview: {action: 'withdraw', id: enrollment.id}})));
  box.append(withDetail(course, ui, detail => {
    const others = bundleLines(detail, ui).filter(node => !sameBundle(node.dataset.bundle.split(' '), [...mine]));
    return others.length ? [heading('Other sections of ' + course.code), ...others] : [note('This course has no other section to move to.')];
  }));
  return box;
}

// ---- view 5: Waitlists & offers ------------------------------------------------------------
function waitlistView(course, ui) {
  const entries = entriesFor(ui, course), held = enrollmentFor(ui, course);
  const box = el('article', {'data-view': 'waitlists'}, el('span', {class: 'kicker'}, 'Waitlist'), el('h2', {}, course.code + ' · ' + course.title));
  if (!entries.length) box.append(note('You are not waiting for this course.'));
  for (const entry of entries) {
    const offer = offerFor(ui, entry), replaced = entry.swap_from_enrollment_id ? enrollments(ui).find(e => e.id === entry.swap_from_enrollment_id) : null;
    const part = el('section', {'data-entry': entry.id},
      heading(bundleName(ui, entry.section_ids)),
      el('div', {class: 'tags'}, offer ? offerTag(offer) : tag('In queue'), entry.swap_from_enrollment_id ? tag('Swap') : null, entry.blocked_by.length ? tag('Blocked') : null),
      line('Rank', String(entry.rank)),
      line('Joined', entry.joined_at),
      line('Waiting for a seat in', entry.waiting_for_section_ids.length ? entry.waiting_for_section_ids.map(id => sectionName(ui, id)).join(', ') : 'Nothing: the seats are there'));
    if (entry.swap_from_enrollment_id) {
      const original = replaced || held;
      part.append(note('Accepting an offer replaces your current ' + (original ? original.code + ' (' + original.sections.map(s => s.label).join(' + ') + ')' : 'enrollment')
        + '. Until then you keep it; leaving this entry keeps it too.'));
    }
    for (const reason of entry.blocked_by) part.append(el('p', {role: 'note', 'data-blocked': reason.code}, 'Blocked (' + reason.code + '): ' + reason.message));
    if (entry.blocked_by.length) part.append(note('A blocked entry keeps its place but is passed over and holds no seat.'));
    if (offer) {
      part.append(line(offer.expired ? 'Offer deadline passed' : 'Seat held for you until', offer.expires_at),
        note(offer.expired ? 'This offer can no longer be accepted or declined. It is closed when its deadline is processed; leaving the waitlist releases the seat now.'
          : 'The offer is not an enrollment. It must be accepted or declined before the deadline; at the deadline it is too late.'));
      if (!offer.expired) {
        part.append(el('div', {class: 'actions'},
          operation(ui, 'Review acceptance', 'offer.accept', {id: offer.id}, course,
            {title: 'Accept the seat offer for ' + courseBundle(ui, entry.section_ids), preview: {action: 'accept_offer', id: offer.id}, primary: true}),
          operation(ui, 'Decline offer', 'offer.decline', {id: offer.id}, course,
            {title: 'Decline the seat offer for ' + courseBundle(ui, entry.section_ids),
              effect: 'Declining closes offer ' + offer.id + ', releases the seat held for you and takes this entry out of the queue. It cannot be undone; you can join the queue again at its end.'})));
      }
    }
    part.append(el('div', {class: 'actions'}, operation(ui, 'Leave waitlist', 'waitlist.leave', {id: entry.id}, course,
      {title: 'Leave the waitlist for ' + courseBundle(ui, entry.section_ids),
        effect: 'Leaving ends this entry and gives up its place in the queue.' + (offer ? ' Its seat offer is cancelled and the held seat is released.' : '')
        + (entry.swap_from_enrollment_id ? ' Your current enrollment is not affected.' : '')})));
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
    box.append(el('section', {'data-outcome': outcome.tool},
      el('h2', {}, 'Committed: ' + outcome.title),
      el('div', {class: 'tags'}, tag('Committed')),
      line('Receipt', r.receipt_id),
      line('Ledger version after', versionText(r.version)),
      r.credits ? line('Credits now', r.credits.enrolled + ' of ' + r.credits.limit) : null,
      r.replaced_id ? line('Replaced enrollment', r.replaced_id) : null,
      r.duplicate ? line('Asked twice', 'Stored once: this is the original result, returned again') : null,
      note('The receipt is in the activity list beside this view. Nothing further is needed.'),
      el('div', {class: 'actions'}, go(ui, 'Open My schedule', 'schedule'), go(ui, 'Open Waitlists & offers', 'waitlists'))));
  }
  if (!proposal) {
    if (!outcome) box.append(el('h2', {}, 'Nothing to review'), note('Choose a change in Course detail, My schedule or Waitlists & offers. It is shown here before anything is stored.'));
    box.append(current(ui, () => ui.call(T('activity.list'), {}), 'review'));
    return box;
  }
  const p = proposal, r = p.result, at = reviewedAt(), behind = !sameVersion(at, ui.aux.version);
  const stale = p.error && p.error.code === 'stale_version';
  // An error with no status came from the connection, not from the App: the request may or may not have been handled.
  const unanswered = Boolean(p.error) && !p.error.code && !(p.preview && !r);
  const part = el('section', {'data-proposal': p.tool}, el('h2', {}, p.title));
  if (r) {
    part.append(el('div', {class: 'tags'}, tag(r.allowed ? 'Allowed' : 'Not allowed')));
    for (const failure of r.failures) part.append(el('p', {role: 'note', class: 'form-error', 'data-failure': failure.code}, 'Not allowed (' + failure.code + '): ' + failure.message));
    part.append(line('Credits', r.credits.current + ' now, ' + r.credits.resulting + ' after, of ' + r.credits.limit + ' allowed'));
    part.append(heading('Schedule after the change'));
    for (const e of r.schedule) part.append(el('div', {class: 'metadata-line', 'data-change': e.change}, el('span', {}, CHANGE[e.change] || e.change), el('strong', {}, courseBundle(ui, e.section_ids))));
    const pairs = list => list.map(([a, b]) => sectionName(ui, a) + ' and ' + sectionName(ui, b)).join('; ');
    part.append(line('Overlaps after the change', r.conflicts.resulting.length ? pairs(r.conflicts.resulting) : 'None'));
    if (r.conflicts.introduced.length) part.append(line('New overlaps', pairs(r.conflicts.introduced)));
    if (r.conflicts.resolved.length) part.append(line('Overlaps removed', pairs(r.conflicts.resolved)));
    if (r.cancelled_entry_ids.length) part.append(line('Pending swaps this cancels', r.cancelled_entry_ids.join(', ')));
  } else if (p.preview && p.error && !stale) {
    part.append(el('p', {role: 'note'}, 'The preview could not be computed: ' + p.error.message));
  } else {
    part.append(el('div', {class: 'tags'}, tag('No preview for this operation')), note(p.effect), note('The App checks it when you confirm; a refusal is shown here and stores nothing.'));
  }
  part.append(line('Checked against the ledger at', versionText(at)));
  if (unanswered) {
    part.append(el('p', {role: 'alert', class: 'form-error', 'data-code': 'no_answer'},
      'No answer was received, so it is not known whether this was stored. Ask again: the same request is sent once more, and if it was stored the App returns its original result without storing anything twice.'));
  } else if (p.error && !(p.preview && !r && !stale)) {
    part.append(el('p', {role: 'alert', class: 'form-error', 'data-code': p.error.code}, stale
      ? 'The ledger changed after this was reviewed, so it was not stored. Preview it again before confirming.' : 'Not stored: ' + p.error.message));
  }
  if (behind && !stale && !unanswered) part.append(note('The ledger has changed since this was reviewed. Preview it again before confirming.'));
  const allowed = r ? r.allowed : !(p.preview && p.error);
  part.append(el('div', {class: 'actions'},
    unanswered ? act('Ask again', () => confirm(ui), true, p.tool) : null,
    allowed && !behind && !stale && !unanswered ? act('Confirm', () => confirm(ui), true, p.tool) : null,
    (behind || stale) && !unanswered ? act('Preview again', () => previewAgain(ui), true) : null,
    act('Discard', () => { proposal = null; ui.navigate('review').catch(ui.error); })));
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
  view: (course, ui) => (VIEWS[ui.section] || catalogView)(course, ui),
  // The two views that are not about one course are drawn where the shell has no course selected.
  emptyView: ui => ui.section === 'record' ? recordView(ui) : ui.section === 'review' ? reviewView(ui)
    : el('div', {class: 'empty'}, el('h3', {}, 'Nothing selected'), el('p', {}, 'Choose a course from the list.'))
};

mount(config);
