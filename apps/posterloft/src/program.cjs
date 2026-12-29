'use strict';
// The program as an index over one account's data: lookups, slots at a revision, and the views
// that several tools share. Nothing here writes.
const {fail, at} = require('./util.cjs');
const {utc, local} = require('./time.cjs');

const byId = records => new Map(records.map(record => [record.id, record]));
const group = (records, key) => {
  const out = new Map();
  for (const record of records) {
    const k = key(record);
    if (k === null) continue;
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(record);
  }
  return out;
};

function index(data) {
  const ix = {
    data,
    editions: byId(data.editions), rooms: byId(data.rooms), sessions: byId(data.sessions), people: byId(data.people),
    papers: byId(data.papers), presentations: byId(data.presentations),
    ofPaper: group(data.presentations, p => p.paper_id),
    inSession: group(data.presentations, p => p.session_id),
    revisions: group(data.revisions, r => r.edition_id),
    registration: new Map(data.registrations.map(r => [`${r.edition_id}|${r.person_id}`, r.mode])),
    starred: {paper: new Set(), session: new Set()},
    stars: new Map(data.stars.map(s => [`${s.target_type}|${s.target_id}`, s])),
  };
  for (const s of data.stars) ix.starred[s.target_type].add(s.target_id);
  for (const list of ix.revisions.values()) list.sort((a, b) => a.number - b.number);
  return ix;
}

function need(map, id, what) {
  const record = map.get(id);
  if (!record) fail('not_found', `${what} ${id} is not in this account's conference data.`);
  return record;
}
const edition = (ix, id) => need(ix.editions, id, 'Edition');
const currentRevision = (ix, editionId) => ix.revisions.get(editionId).at(-1).number;
function revisionRecord(ix, editionId, number) {
  const record = ix.revisions.get(editionId).find(r => r.number === number);
  if (!record) fail('unknown_revision', `Revision ${number} of ${editionId} was never published. The current revision is ${currentRevision(ix, editionId)}.`);
  return record;
}
// The slot a presentation had at a revision: the first earlier slot replaced after it, else today's.
function slotAt(presentation, revision) {
  const earlier = revision === undefined ? undefined : presentation.previous_slots.find(s => s.replaced_in_revision > revision);
  const s = earlier || presentation;
  return s.session_id === null ? null : {session_id: s.session_id, board: s.board, start: s.start, end: s.end};
}
const changedIn = presentation => (presentation.previous_slots.length ? presentation.previous_slots.at(-1).replaced_in_revision : null);
const withdrawnAt = (paper, revision) => paper.withdrawn_in_revision !== null && (revision === undefined || paper.withdrawn_in_revision <= revision);

// A slot as tools return it: the session's title and room, and both clocks. A poster stands for
// its whole session; a talk has its own time inside it.
function slotView(ix, slot) {
  if (!slot) return null;
  const session = ix.sessions.get(slot.session_id), ed = ix.editions.get(session.edition_id);
  const start = slot.start || session.start, end = slot.end || session.end;
  return {session_id: session.id, session_title: session.title, room: ix.rooms.get(session.room_id).name, board: slot.board,
    start: utc(start), end: utc(end), start_local: local(ed, start), end_local: local(ed, end)};
}
const sessionSlot = session => ({session_id: session.id, board: null, start: null, end: null});
function personView(ix, editionId, personId) {
  const person = ix.people.get(personId);
  return {person_id: person.id, name: person.name, affiliation: person.affiliation, registration: ix.registration.get(`${editionId}|${personId}`) || null};
}
const inPerson = (ix, editionId, personId) => ix.registration.get(`${editionId}|${personId}`) === 'in_person';
const flags = (ix, paper) => (paper.status === 'accepted' && !inPerson(ix, paper.edition_id, paper.presenter_id) ? ['presenter_not_in_person'] : []);
function sessionStatus(ctx, session) {
  const now = at(ctx.virtual_now);
  return now < at(session.start) ? 'upcoming' : now < at(session.end) ? 'live' : 'past';
}

// Which kind of session a presentation belongs in.
const POSTER_KIND = {main_poster: 'poster', oral: 'poster', workshop_poster: 'workshop', consortium: 'consortium'};
const TALK_KIND = {oral: 'oral', consortium: 'consortium', main_poster: 'oral', workshop_poster: 'workshop'};
const fits = (session, paper, format) => session.kind === (format === 'poster' ? POSTER_KIND : TALK_KIND)[paper.type];
function boardLabels(session) {
  const labels = [];
  for (const range of session.boards) for (let n = range.first; n <= range.last; n += 1) labels.push(range.prefix + String(n).padStart(range.width, '0'));
  return labels;
}
function hasBoard(session, board) {
  return session.boards.some(range => {
    if (!board.startsWith(range.prefix)) return false;
    const digits = board.slice(range.prefix.length);
    return /^\d+$/.test(digits) && digits.length === Math.max(range.width, String(Number(digits)).length) && Number(digits) >= range.first && Number(digits) <= range.last;
  });
}

module.exports = {index, need, edition, currentRevision, revisionRecord, slotAt, changedIn, withdrawnAt, slotView, sessionSlot, personView, inPerson, flags,
  sessionStatus, fits, boardLabels, hasBoard};
