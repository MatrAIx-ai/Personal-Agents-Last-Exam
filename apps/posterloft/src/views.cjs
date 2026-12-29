'use strict';
// Read tools. Nothing here writes: what depends on the clock (a passed cutoff, a locked file slot,
// a session that is live) is derived for the answer and the stored records stay as they were.
const {APP, DEADLINES} = require('./constants.cjs');
const {fail, copy, at} = require('./util.cjs');
const {utc, local, localDate, offsetAt} = require('./time.cjs');
const P = require('./program.cjs');
const agenda = require('./agenda.cjs');
const calendar = require('./calendar.cjs');
const rules = require('./rules.cjs');

const mine = (data, paper) => paper.author_ids.includes(data.owner_person_id) || paper.presenter_id === data.owner_person_id;
const byNumber = (a, b) => a.number.localeCompare(b.number, 'en', {numeric: true});

function conference(ctx, data, ix, ed) {
  const revision = ix.revisions.get(ed.id).at(-1);
  return {
    id: ed.id, series: ed.series, name: ed.name, city: ed.city, venue: ed.venue, timezone: ed.timezone, utc_offset_now: offsetAt(ed, ctx.virtual_now),
    starts_on: ed.starts_on, ends_on: ed.ends_on, revision: revision.number, revision_published_at: utc(revision.published_at),
    deadlines: Object.fromEntries(DEADLINES.map(name => [name, {time: utc(ed.deadlines[name]), local: local(ed, ed.deadlines[name]), passed: at(ctx.virtual_now) > at(ed.deadlines[name])}])),
    max_file_bytes: ed.max_file_bytes, registration: ix.registration.get(`${ed.id}|${data.owner_person_id}`) || null,
  };
}
function sessionSummary(ctx, ix, session, count) {
  const ed = ix.editions.get(session.edition_id);
  return {id: session.id, edition_id: session.edition_id, kind: session.kind, title: session.title, room: ix.rooms.get(session.room_id).name,
    start: utc(session.start), end: utc(session.end), start_local: local(ed, session.start), end_local: local(ed, session.end),
    status: P.sessionStatus(ctx, session), presentations: count, starred: ix.starred.session.has(session.id)};
}
// Every presentation of an edition with the slot it had at one revision.
function program(ix, editionId, revision) {
  const rows = [];
  for (const paper of ix.data.papers) {
    if (paper.edition_id !== editionId) continue;
    const withdrawn = P.withdrawnAt(paper, revision);
    for (const pres of ix.ofPaper.get(paper.id) || []) rows.push({paper, pres, slot: withdrawn ? null : P.slotAt(pres, revision), status: withdrawn ? 'withdrawn' : 'accepted'});
  }
  return rows;
}
const startOf = (ix, row) => (row.slot ? at(row.slot.start || ix.sessions.get(row.slot.session_id).start) : Infinity);
const inOrder = ix => (a, b) => startOf(ix, a) - startOf(ix, b) || String(a.slot?.board).localeCompare(String(b.slot?.board), 'en', {numeric: true}) || byNumber(a.paper, b.paper);

function search(ctx, data, ix, args) {
  const ed = P.edition(ix, args.edition_id);
  const revision = args.revision === undefined ? P.currentRevision(ix, ed.id) : P.revisionRecord(ix, ed.id, args.revision).number;
  if (args.room_id !== undefined) P.need(ix.rooms, args.room_id, 'Room');
  const text = args.text === undefined ? null : args.text.toLowerCase();
  const sessionFits = s => s.edition_id === ed.id && (args.day === undefined || localDate(ed, s.start) === args.day) && (args.kind === undefined || s.kind === args.kind) &&
    (args.room_id === undefined || s.room_id === args.room_id);
  const filtered = args.day !== undefined || args.kind !== undefined || args.room_id !== undefined;
  const names = paper => paper.author_ids.map(id => ix.people.get(id).name).join('\n');
  const rows = program(ix, ed.id, revision).filter(row =>
    (!filtered || (row.slot && sessionFits(ix.sessions.get(row.slot.session_id)))) &&
    (args.track === undefined || row.paper.track.toLowerCase() === args.track.toLowerCase()) &&
    (text === null || `${row.paper.number}\n${row.paper.title}\n${names(row.paper)}`.toLowerCase().includes(text))).sort(inOrder(ix));
  const counts = new Map();
  for (const row of program(ix, ed.id, revision)) if (row.slot) counts.set(row.slot.session_id, (counts.get(row.slot.session_id) || 0) + 1);
  const sessions = data.sessions.filter(s => sessionFits(s) && (text === null || s.title.toLowerCase().includes(text)))
    .sort((a, b) => at(a.start) - at(b.start) || (a.id < b.id ? -1 : 1)).map(s => sessionSummary(ctx, ix, s, counts.get(s.id) || 0));
  const offset = args.offset || 0;
  return {edition_id: ed.id, revision, total: rows.length, offset, sessions, presentations: rows.slice(offset, offset + (args.limit || 25)).map(row => ({
    presentation_id: row.pres.id, paper_id: row.paper.id, number: row.paper.number, title: row.paper.title, track: row.paper.track, type: row.paper.type,
    format: row.pres.format, status: row.status, starred: ix.starred.paper.has(row.paper.id), slot: P.slotView(ix, row.slot)}))};
}

function changes(ix, args) {
  const ed = P.edition(ix, args.edition_id);
  const from = P.revisionRecord(ix, ed.id, args.from_revision).number;
  const to = args.to_revision === undefined ? P.currentRevision(ix, ed.id) : P.revisionRecord(ix, ed.id, args.to_revision).number;
  if (to < from) fail('invalid_arguments', 'to_revision must not be earlier than from_revision.');
  const span = ix.revisions.get(ed.id).filter(r => r.number > from && r.number <= to);
  const paperOf = id => ix.papers.get(ix.presentations.get(id).paper_id);
  return {edition_id: ed.id, from_revision: from, to_revision: to, revisions: span.map(r => ({number: r.number, published_at: utc(r.published_at), note: r.note})),
    moves: span.flatMap(r => r.moves.map(m => ({presentation_id: m.presentation_id, paper_id: paperOf(m.presentation_id).id, number: paperOf(m.presentation_id).number,
      title: paperOf(m.presentation_id).title, revision: r.number, from: P.slotView(ix, m.from), to: P.slotView(ix, m.to)}))),
    withdrawals: span.flatMap(r => r.withdrawals.map(id => ({paper_id: id, number: ix.papers.get(id).number, title: ix.papers.get(id).title, revision: r.number})))};
}

function session(ctx, ix, args) {
  const s = P.need(ix.sessions, args.id, 'Session');
  const revision = args.revision === undefined ? P.currentRevision(ix, s.edition_id) : P.revisionRecord(ix, s.edition_id, args.revision).number;
  const rows = program(ix, s.edition_id, revision).filter(row => row.slot && row.slot.session_id === s.id).sort(inOrder(ix));
  return {revision, session: {...sessionSummary(ctx, ix, s, rows.length), presentations: rows.map(row => {
    const view = P.slotView(ix, row.slot);
    return {presentation_id: row.pres.id, paper_id: row.paper.id, number: row.paper.number, title: row.paper.title, format: row.pres.format,
      presenter: ix.people.get(row.paper.presenter_id).name, board: view.board, start: view.start, end: view.end, start_local: view.start_local, end_local: view.end_local,
      starred: ix.starred.paper.has(row.paper.id)};
  })}};
}

function paper(data, ix, args) {
  const p = P.need(ix.papers, args.id, 'Paper');
  const author = p.author_ids.includes(data.owner_person_id), name = id => ix.people.get(id).name;
  return {revision: P.currentRevision(ix, p.edition_id), paper: {
    id: p.id, edition_id: p.edition_id, number: p.number, title: p.title, abstract: p.abstract, track: p.track, type: p.type, status: p.status,
    withdrawn_in_revision: p.withdrawn_in_revision, authors: p.author_ids.map(id => P.personView(ix, p.edition_id, id)), presenter: P.personView(ix, p.edition_id, p.presenter_id),
    flags: P.flags(ix, p), starred: ix.starred.paper.has(p.id), is_author: author, is_presenter: p.presenter_id === data.owner_person_id,
    presentations: (ix.ofPaper.get(p.id) || []).map(pres => ({id: pres.id, format: pres.format, slot: P.slotView(ix, P.slotAt(pres)), changed_in_revision: P.changedIn(pres),
      previous: pres.previous_slots.map(s => ({...P.slotView(ix, s), replaced_in_revision: s.replaced_in_revision}))})),
    // The note on a presenter change is addressed to the program office; only the paper's authors see it.
    presenter_history: author ? p.presenter_history.map(c => ({at: utc(c.at), from: name(c.from_person_id), to: name(c.to_person_id), by: name(c.by_person_id), note: c.note, revision: c.revision})) : [],
  }};
}

function authored(ctx, data, ix, args) {
  if (args.edition_id !== undefined) P.edition(ix, args.edition_id);
  const me = data.owner_person_id;
  return {papers: data.papers.filter(p => mine(data, p) && (args.edition_id === undefined || p.edition_id === args.edition_id)).sort(byNumber).map(p => {
    const author = p.author_ids.indexOf(me), presenter = p.presenter_id === me;
    const slots = p.status === 'accepted' ? rules.checklist(ctx, data, ix, p, false)?.slots || [] : [];
    const missing = slots.filter(s => s.requirement === 'required' && s.status === 'missing');
    return {id: p.id, edition_id: p.edition_id, number: p.number, title: p.title, type: p.type, status: p.status,
      role: author >= 0 && presenter ? 'author_and_presenter' : presenter ? 'presenter' : 'author', author_position: author >= 0 ? author + 1 : null,
      presenter: P.personView(ix, p.edition_id, p.presenter_id), flags: P.flags(ix, p),
      presentations: (ix.ofPaper.get(p.id) || []).map(pres => ({id: pres.id, format: pres.format, slot: P.slotView(ix, P.slotAt(pres))})),
      files: {required: slots.filter(s => s.requirement === 'required').length, required_missing: missing.length,
        next_deadline: missing.length ? missing.map(s => s.deadline).sort()[0] : null}};
  })};
}

function requests(data, ix, args) {
  if (args.edition_id !== undefined) P.edition(ix, args.edition_id);
  return {requests: data.requests.filter(r => args.edition_id === undefined || r.edition_id === args.edition_id).map(r => {
    const pres = ix.presentations.get(r.presentation_id), p = ix.papers.get(pres.paper_id), target = P.slotView(ix, P.sessionSlot(ix.sessions.get(r.target_session_id)));
    return {...copy(r), number: p.number, title: p.title, current: P.slotView(ix, P.slotAt(pres)),
      target: {session_id: target.session_id, session_title: target.session_title, start: target.start, end: target.end, start_local: target.start_local, end_local: target.end_local}};
  })};
}

function policy(ctx, data, ix, args) {
  const ed = P.edition(ix, args.edition_id);
  const versions = rules.versionsOf(data, ed.id, args.topic, args.presentation_type);
  const inForce = when => rules.inForce(versions, when);
  const found = args.version !== undefined ? versions.find(p => p.version === args.version) : inForce(args.as_of || ctx.virtual_now);
  if (!found) fail('no_policy', `${ed.name} has no rule "${args.topic}" for ${args.presentation_type}${args.version !== undefined ? ` in version ${args.version}` : args.as_of ? ' at that time' : ''}.`);
  const earlier = versions.filter(p => p.version < found.version).at(-1);
  return {policy: {...copy(found), replaces_version: earlier ? earlier.version : null, in_force: inForce(ctx.virtual_now) === found}};
}

function read(ctx, data, name, args) {
  if (!name.startsWith(APP + '.')) return undefined;
  const tool = name.slice(APP.length + 1);
  if (!['account.get', 'conferences.list', 'program.search', 'program.changes', 'sessions.get', 'papers.get', 'agenda.get', 'agenda.export_ics', 'author.papers',
    'deliverables.list', 'requests.list', 'policy.get', 'announcements.list', 'notices.list', 'activity.list'].includes(tool)) return undefined;
  const ix = P.index(data);
  switch (tool) {
    case 'account.get': {
      const me = ix.people.get(data.owner_person_id);
      return {attendee: {person_id: me.id, name: me.name, affiliation: me.affiliation}, editions: data.editions.map(ed => ({
        edition_id: ed.id, name: ed.name, starts_on: ed.starts_on, ends_on: ed.ends_on, registration: ix.registration.get(`${ed.id}|${me.id}`) || null,
        authored_papers: data.papers.filter(p => p.edition_id === ed.id && mine(data, p)).length,
        stars: data.stars.filter(s => (s.target_type === 'paper' ? ix.papers : ix.sessions).get(s.target_id).edition_id === ed.id).length,
        unacknowledged_changes: agenda.build(data, ix, ed.id).changes.length,
        pending_requests: data.requests.filter(r => r.edition_id === ed.id && r.status === 'pending').length}))};
    }
    case 'conferences.list': return {conferences: data.editions.map(ed => conference(ctx, data, ix, ed))};
    case 'program.search': return search(ctx, data, ix, args);
    case 'program.changes': return changes(ix, args);
    case 'sessions.get': return session(ctx, ix, args);
    case 'papers.get': return paper(data, ix, args);
    case 'agenda.get': {
      P.edition(ix, args.edition_id);
      return {edition_id: args.edition_id, revision: P.currentRevision(ix, args.edition_id), ...agenda.build(data, ix, args.edition_id)};
    }
    case 'agenda.export_ics': return calendar.exportIcs(data, ix, args);
    case 'author.papers': return authored(ctx, data, ix, args);
    case 'deliverables.list': {
      const p = P.need(ix.papers, args.paper_id, 'Paper');
      if (!mine(data, p)) fail('not_author', `Only an author or the presenter of paper ${p.number} can see its files.`);
      return rules.checklist(ctx, data, ix, p, true);
    }
    case 'requests.list': return requests(data, ix, args);
    case 'policy.get': return policy(ctx, data, ix, args);
    case 'announcements.list': {
      P.edition(ix, args.edition_id);
      return {announcements: copy(data.announcements.filter(a => a.edition_id === args.edition_id)).sort((a, b) => at(b.published_at) - at(a.published_at) || (a.id < b.id ? 1 : -1))};
    }
    case 'notices.list': return {notices: copy(data.notices)};
    default: return {activity: copy(data.activity)};
  }
}

module.exports = {read, mine};
