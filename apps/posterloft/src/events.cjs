'use strict';
// What the conference does on its own schedule. A Task decides when an event happens; this file
// decides what it does to the records that exist at that moment. An event that does not hold is
// rejected as a whole (invalid_event) before anything is written.
const {APP, MAX_REVISIONS, MAX_ANNOUNCEMENTS, MAX_POLICIES, MAX_PREVIOUS_SLOTS} = require('./constants.cjs');
const {fail, at, log, nextId, notice, conferenceReceipt, label} = require('./util.cjs');
const {utc, local} = require('./time.cjs');
const P = require('./program.cjs');
const {track} = require('./calendar.cjs');
const requests = require('./requests.cjs');
const {mine} = require('./views.cjs');

const invalid = message => fail('invalid_event', message);
const DEADLINE_NAMES = {presenter_change: 'presenter changes', slot_change: 'slot-change requests', eposter: 'e-poster uploads', thumbnail: 'thumbnail uploads',
  slides: 'slide uploads', recording: 'recorded-talk uploads'};
const editionOf = (ix, id) => ix.editions.get(id) || invalid(`Unknown edition ${id}.`);
// A list the conference adds to has a fixed size. An event that would overflow it is rejected before it writes.
const room = (list, max, what) => { if (list.length >= max) invalid(`This account's data holds at most ${max} ${what}.`); };
// A presentation keeps its last earlier slots; the oldest goes when a new one comes in.
function remember(pres, slot, revision) {
  if (pres.previous_slots.length >= MAX_PREVIOUS_SLOTS) pres.previous_slots.shift();
  pres.previous_slots.push({...slot, replaced_in_revision: revision});
}
// "Poster Session 2, board 041" or "Doctoral Consortium: talks, 09:40".
function describe(ix, slot) {
  const view = P.slotView(ix, slot);
  return view.session_title + (view.board ? `, board ${view.board}` : slot.start ? `, ${view.start_local.slice(11, 16)}` : '');
}
// How a change to a paper touches this account: its own presentation, a star, or a paper it co-authors.
function touches(data, ix, paper) {
  if (paper.presenter_id === data.owner_person_id) return 'own';
  if (ix.starred.paper.has(paper.id)) return 'starred';
  return paper.author_ids.includes(data.owner_person_id) ? 'author' : null;
}

// Publishes the next revision of an edition: validated moves and withdrawals, applied together.
function publish(data, ix, ed, when, moves, withdrawals, note, approved = new Set()) {
  const number = P.currentRevision(ix, ed.id) + 1, records = [], affected = new Set();
  for (const {pres, paper, to} of moves) {
    const from = P.slotAt(pres), how = touches(data, ix, paper);
    remember(pres, from, number);
    Object.assign(pres, to);
    records.push({presentation_id: pres.id, from, to});
    affected.add(pres.id);
    if (how === 'author') notice(data, when, 'paper_moved', 'paper', paper.id, `Revision ${number} moved paper ${label(paper.number)}, which you co-author, from ${describe(ix, from)} to ${describe(ix, to)}.`);
    else if (how) notice(data, when, 'agenda_moved', 'paper', paper.id, `Revision ${number} moved ${how === 'own' ? `your ${pres.format} for` : 'starred'} paper ${label(paper.number)} from ${describe(ix, from)} to ${describe(ix, to)}.`);
  }
  for (const paper of withdrawals) {
    const how = touches(data, ix, paper);
    Object.assign(paper, {status: 'withdrawn', withdrawn_in_revision: number});
    for (const pres of ix.ofPaper.get(paper.id) || []) {
      remember(pres, P.slotAt(pres), number);
      Object.assign(pres, {session_id: null, board: null, start: null, end: null});
      affected.add(pres.id);
    }
    if (how === 'author') notice(data, when, 'paper_withdrawn', 'paper', paper.id, `Paper ${label(paper.number)}, which you co-author, was withdrawn in revision ${number}.`);
    else if (how) notice(data, when, 'agenda_withdrawn', 'paper', paper.id, `${how === 'own' ? 'Your' : 'Starred'} paper ${label(paper.number)} was withdrawn in revision ${number}.`);
  }
  data.revisions.push({edition_id: ed.id, number, published_at: when, note: note || '', moves: records, withdrawals: withdrawals.map(p => p.id)});
  // A request for a presentation that the program moved on its own no longer describes the program.
  for (const r of data.requests) {
    if (r.status !== 'pending' || !affected.has(r.presentation_id) || approved.has(r.id)) continue;
    Object.assign(r, {status: 'superseded', decided_at: when, decided_in_revision: number});
    notice(data, when, 'request_superseded', 'request', r.id, `Revision ${number} moved the presentation of request ${r.id}; the request is closed.`);
    conferenceReceipt(data, when, 'request.superseded', 'request', r.id, `Revision ${number} superseded the slot-change request.`);
  }
}

function revise(data, when, p) {
  const ix = P.index(data), ed = editionOf(ix, p.edition_id);
  const current = P.currentRevision(ix, ed.id);
  if (p.expected_revision !== current) invalid(`${ed.name} is at revision ${current}, not ${p.expected_revision}.`);
  room(data.revisions, MAX_REVISIONS, 'program revisions');
  const gone = new Map();
  for (const id of p.withdrawals || []) {
    const paper = ix.papers.get(id);
    if (!paper || paper.edition_id !== ed.id) invalid(`Unknown paper ${id}.`);
    if (paper.status === 'withdrawn') invalid(`Paper ${id} is already withdrawn.`);
    gone.set(id, paper);
  }
  const planned = new Map();
  for (const m of p.moves || []) {
    const pres = ix.presentations.get(m.presentation_id), paper = pres && ix.papers.get(pres.paper_id);
    if (!pres || paper.edition_id !== ed.id) invalid(`Unknown presentation ${m.presentation_id}.`);
    if (planned.has(pres.id)) invalid(`Presentation ${pres.id} is moved twice.`);
    if (paper.status === 'withdrawn' || gone.has(paper.id)) invalid(`Presentation ${pres.id} belongs to a withdrawn paper.`);
    const session = ix.sessions.get(m.session_id);
    if (!session || session.edition_id !== ed.id) invalid(`Unknown session ${m.session_id}.`);
    if (!P.fits(session, paper, pres.format)) invalid(`A ${paper.type} ${pres.format} does not belong in session ${session.id}.`);
    let to;
    if (pres.format === 'poster') {
      if (m.board === undefined || m.start !== undefined || m.end !== undefined) invalid(`A poster move names a board and no time: ${pres.id}.`);
      if (!P.hasBoard(session, m.board)) invalid(`Session ${session.id} has no board ${m.board}.`);
      to = {session_id: session.id, board: m.board, start: null, end: null};
    } else {
      if (m.board !== undefined || m.start === undefined || m.end === undefined) invalid(`A talk move names a start and an end and no board: ${pres.id}.`);
      if (!(at(m.start) < at(m.end) && at(m.start) >= at(session.start) && at(m.end) <= at(session.end))) invalid(`The new time of ${pres.id} lies outside session ${session.id}.`);
      to = {session_id: session.id, board: null, start: m.start, end: m.end};
    }
    const from = P.slotAt(pres);
    if (from.session_id === to.session_id && from.board === to.board && (pres.format === 'poster' || (at(from.start) === at(to.start) && at(from.end) === at(to.end)))) invalid(`Presentation ${pres.id} is already in that slot.`);
    planned.set(pres.id, {pres, paper, to});
  }
  // Boards are checked against the program as it will be once every move and withdrawal is applied.
  const holders = new Set();
  for (const pres of data.presentations) {
    const slot = planned.has(pres.id) ? planned.get(pres.id).to : pres;
    if (slot.session_id === null || slot.board === null || gone.has(pres.paper_id) || ix.sessions.get(slot.session_id).edition_id !== ed.id) continue;
    const key = `${slot.session_id}|${slot.board}`;
    if (holders.has(key)) invalid(`Board ${slot.board} in session ${slot.session_id} would hold two presentations.`);
    holders.add(key);
  }
  publish(data, ix, ed, when, [...planned.values()], [...gone.values()], p.note);
}

// One review run: every pending slot-change request of the edition, in filing order.
function review(data, when, p) {
  const ix = P.index(data), ed = editionOf(ix, p.edition_id);
  const order = id => Number(/(\d+)$/.exec(id)?.[1] || 0);
  const pending = data.requests.filter(r => r.edition_id === ed.id && r.status === 'pending').sort((a, b) => at(a.filed_at) - at(b.filed_at) || order(a.id) - order(b.id));
  if (!pending.length) return;
  room(data.revisions, MAX_REVISIONS, 'program revisions');
  const taken = new Map(data.sessions.map(s => [s.id, new Set()]));
  for (const pres of data.presentations) if (pres.session_id !== null && pres.board !== null) taken.get(pres.session_id).add(pres.board);
  const number = P.currentRevision(ix, ed.id) + 1, moves = [], approved = new Set();
  for (const r of pending) {
    const pres = ix.presentations.get(r.presentation_id), paper = ix.papers.get(pres.paper_id), target = ix.sessions.get(r.target_session_id);
    const board = P.boardLabels(target).find(b => !taken.get(target.id).has(b));
    const reason = at(r.filed_at) > at(ed.deadlines.slot_change) ? 'filed_late' : !requests.supported(data, ix, r) ? 'reason_not_supported' : board === undefined ? 'no_free_board' : null;
    r.decided_at = when;
    if (reason) {
      Object.assign(r, {status: 'declined', decline_reason: reason});
      notice(data, when, 'request_declined', 'request', r.id, `The chairs declined your request to move paper ${label(paper.number)} to ${target.title}: ${reason}.`);
      conferenceReceipt(data, when, 'request.declined', 'request', r.id, `The chairs declined the slot-change request (${reason}).`);
      continue;
    }
    Object.assign(r, {status: 'approved', decided_in_revision: number});
    taken.get(pres.session_id).delete(pres.board);
    taken.get(target.id).add(board);
    moves.push({pres, paper, to: {session_id: target.id, board, start: null, end: null}});
    approved.add(r.id);
    notice(data, when, 'request_approved', 'request', r.id, `The chairs approved your request: paper ${label(paper.number)} moves to ${target.title}, board ${board}, in revision ${number}.`);
    conferenceReceipt(data, when, 'request.approved', 'request', r.id, `The chairs approved the slot-change request; revision ${number} publishes the move.`);
  }
  if (moves.length) publish(data, ix, ed, when, moves, [], 'Slot changes approved by the chairs', approved);
}

function announce(data, when, edition_id, kind, title, body) {
  data.announcements.push({id: nextId(data.announcements, 'ann-sys'), edition_id, kind, title: title.slice(0, 200), body: body.slice(0, 4000), published_at: when});
}
function moveDeadline(data, when, p) {
  const ix = P.index(data), ed = editionOf(ix, p.edition_id);
  const old = ed.deadlines[p.deadline], name = DEADLINE_NAMES[p.deadline];
  if (at(when) > at(old)) invalid(`The deadline for ${name} passed at ${old}.`);
  if (at(p.new_time) <= at(when)) invalid('The new time must be after the time of the event.');
  room(data.announcements, MAX_ANNOUNCEMENTS, 'announcements');
  ed.deadlines[p.deadline] = p.new_time;
  const text = `The deadline for ${name} at ${ed.name} moved from ${utc(old)} (${local(ed, old)} conference time) to ${utc(p.new_time)} (${local(ed, p.new_time)} conference time).`;
  announce(data, when, ed.id, 'deadline', `Deadline moved: ${name}`, `${text} Reason: ${p.reason}`);
  if (data.papers.some(paper => paper.edition_id === ed.id && mine(data, paper))) notice(data, when, 'deadline_moved', 'edition', ed.id, text);
}
function publishPolicy(data, when, p) {
  const ix = P.index(data), ed = editionOf(ix, p.edition_id);
  const versions = data.policies.filter(x => x.edition_id === ed.id && x.topic === p.topic && x.presentation_type === p.presentation_type).sort((a, b) => a.version - b.version);
  if (versions.some(x => x.version === p.version)) invalid(`Version ${p.version} of rule "${p.topic}" for ${p.presentation_type} already exists.`);
  if (!Object.keys(p.rule).length || (p.topic === 'files' && !p.rule.files)) invalid('The rule is empty, or a "files" rule does not say which files it asks for.');
  const earlier = versions.filter(x => x.version < p.version).at(-1);
  if (earlier && at(p.effective_at) < at(earlier.effective_at)) invalid(`Version ${p.version} cannot take effect before version ${earlier.version}, which it replaces.`);
  room(data.policies, MAX_POLICIES, 'rule versions');
  room(data.announcements, MAX_ANNOUNCEMENTS, 'announcements');
  const title = p.title || (earlier ? earlier.title : p.topic.charAt(0).toUpperCase() + p.topic.slice(1).replace(/_/g, ' '));
  data.policies.push({id: nextId(data.policies, 'pol'), edition_id: ed.id, topic: p.topic, presentation_type: p.presentation_type, version: p.version, title,
    effective_at: p.effective_at, published_at: when, rule: p.rule});
  announce(data, when, ed.id, 'policy', `Rule updated: ${title}`,
    `Version ${p.version} of the rule "${title}" for ${p.presentation_type === 'all' ? 'all presentation types' : p.presentation_type} is in force from ${utc(p.effective_at)}.`);
}
function publishAnnouncement(data, when, p) {
  editionOf(P.index(data), p.edition_id);
  if (data.announcements.some(a => a.id === p.id)) invalid(`Announcement ${p.id} already exists.`);
  room(data.announcements, MAX_ANNOUNCEMENTS, 'announcements');
  data.announcements.push({id: p.id, edition_id: p.edition_id, kind: 'general', title: p.title, body: p.body, published_at: when});
}
function updateRegistration(data, when, p) {
  const ix = P.index(data), ed = editionOf(ix, p.edition_id);
  const person = ix.people.get(p.person_id) || invalid(`Unknown person ${p.person_id}.`);
  const row = data.registrations.find(r => r.edition_id === ed.id && r.person_id === person.id);
  if (row && row.mode === p.mode) return;
  if (row) row.mode = p.mode; else data.registrations.push({edition_id: ed.id, person_id: person.id, mode: p.mode});
  if (p.mode !== 'in_person') {
    for (const paper of data.papers) {
      if (paper.edition_id !== ed.id || paper.presenter_id !== person.id || paper.status !== 'accepted' || !mine(data, paper)) continue;
      notice(data, when, 'presenter_not_in_person', 'paper', paper.id, `${person.name}, the presenter on record of paper ${label(paper.number)}, is no longer registered in person for ${ed.name}.`);
    }
  }
  if (person.id === data.owner_person_id) notice(data, when, 'registration_changed', 'edition', ed.id, `Your registration for ${ed.name} is now ${p.mode}.`);
}

const HANDLERS = {
  'program.revise': revise, 'chairs.review': review, 'deadline.move': moveDeadline, 'policy.publish': publishPolicy,
  'announcement.publish': publishAnnouncement, 'registration.update': updateRegistration,
};
function applyEvent(ctx, data, event) {
  const handler = event.operation.startsWith(APP + '.') ? HANDLERS[event.operation.slice(APP.length + 1)] : undefined;
  if (!handler) invalid('Unsupported operation: ' + event.operation);
  // Whatever an event does to the agenda is recorded for the calendar export.
  try {
    track(data, event.at, () => handler(data, event.at, event.payload));
  } catch (error) {
    // The calendar ledger is account data too: an event that cannot record what it did to the agenda does not happen.
    if (error.code === 'too_many_calendar_entries') invalid(error.message);
    throw error;
  }
  log(ctx, 'posterloft.event_prepared', {event_id: event.event_id, operation: event.operation});
  return data;
}
module.exports = {applyEvent};
