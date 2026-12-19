'use strict';
// What a valid Posterloft account looks like beyond its JSON shape: identities, references between
// records, slots and boards. Core calls validateSeed on every load and after every committed tool
// call or event, so a handler cannot leave the account in a contradictory state.
const {fail, at} = require('./util.cjs');
const {validTimeZone} = require('./time.cjs');
const {fits, hasBoard} = require('./program.cjs');

const need = (condition, message) => { if (!condition) fail('invalid_seed', message); };

function unique(records, label, key = record => record.id) {
  const map = new Map();
  for (const record of records) {
    const k = key(record);
    need(!map.has(k), `Duplicate ${label}: ${k}.`);
    map.set(k, record);
  }
  return map;
}

function validateSeed(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  need(person && account, 'Account and owner must exist in the supplied binding.');

  const editions = unique(data.editions, 'edition');
  const rooms = unique(data.rooms, 'room');
  const sessions = unique(data.sessions, 'session');
  const people = unique(data.people, 'person');
  const papers = unique(data.papers, 'paper');
  const presentations = unique(data.presentations, 'presentation');
  need(people.has(data.owner_person_id), 'The account holder must be in the attendee directory.');

  for (const ed of data.editions) {
    need(validTimeZone(ed.timezone), `Edition ${ed.id}: unknown time zone.`);
    need(ed.starts_on <= ed.ends_on, `Edition ${ed.id}: ends before it starts.`);
    for (let i = 1; i < ed.utc_offsets.length; i += 1) need(at(ed.utc_offsets[i].from) > at(ed.utc_offsets[i - 1].from), `Edition ${ed.id}: the offset table is out of order.`);
  }
  const revisions = new Map(data.editions.map(ed => [ed.id, []]));
  for (const r of data.revisions) {
    need(revisions.has(r.edition_id), `Revision ${r.number}: unknown edition.`);
    revisions.get(r.edition_id).push(r);
  }
  for (const [id, list] of revisions) {
    need(list.length > 0, `Edition ${id}: the program has no first revision.`);
    list.forEach((r, i) => {
      need(r.number === i + 1, `Edition ${id}: revisions are numbered from 1 without gaps, in order.`);
      need(i === 0 || at(r.published_at) >= at(list[i - 1].published_at), `Edition ${id}: revision ${r.number} is published before the one it follows.`);
    });
  }

  for (const room of data.rooms) need(editions.has(room.edition_id), `Room ${room.id}: unknown edition.`);
  for (const s of data.sessions) {
    need(editions.has(s.edition_id) && rooms.get(s.room_id)?.edition_id === s.edition_id, `Session ${s.id}: unknown edition or room.`);
    need(at(s.start) < at(s.end), `Session ${s.id}: ends before it starts.`);
    for (const range of s.boards) need(range.first <= range.last, `Session ${s.id}: a board range runs backwards.`);
  }
  unique(data.registrations, 'registration', r => `${r.edition_id}|${r.person_id}`);
  for (const r of data.registrations) need(editions.has(r.edition_id) && people.has(r.person_id), `Registration of ${r.person_id}: unknown edition or person.`);

  for (const p of data.papers) {
    need(editions.has(p.edition_id), `Paper ${p.id}: unknown edition.`);
    need(p.author_ids.every(id => people.has(id)) && people.has(p.presenter_id), `Paper ${p.id}: unknown author or presenter.`);
    need((p.status === 'withdrawn') === (p.withdrawn_in_revision !== null), `Paper ${p.id}: withdrawn_in_revision belongs to a withdrawn paper.`);
    need(p.withdrawn_in_revision === null || p.withdrawn_in_revision <= revisions.get(p.edition_id).length, `Paper ${p.id}: withdrawn in a revision that was never published.`);
    for (const change of p.presenter_history) need([change.from_person_id, change.to_person_id, change.by_person_id].every(id => people.has(id)), `Paper ${p.id}: unknown person in the presenter history.`);
  }
  unique(data.papers, 'paper number in an edition', p => `${p.edition_id}|${p.number}`);

  const boards = new Set();
  for (const pres of data.presentations) {
    const paper = papers.get(pres.paper_id);
    need(paper, `Presentation ${pres.id}: unknown paper.`);
    const count = revisions.get(paper.edition_id).length;
    let last = 1;
    for (const slot of pres.previous_slots) {
      need(sessions.get(slot.session_id)?.edition_id === paper.edition_id, `Presentation ${pres.id}: an earlier slot is in an unknown session.`);
      need(slot.replaced_in_revision >= last && slot.replaced_in_revision <= count, `Presentation ${pres.id}: earlier slots are out of order or name an unpublished revision.`);
      last = slot.replaced_in_revision;
    }
    if (pres.session_id === null) {
      need(paper.status === 'withdrawn' && pres.board === null && pres.start === null && pres.end === null, `Presentation ${pres.id}: only a withdrawn paper is without a slot.`);
      continue;
    }
    need(paper.status === 'accepted', `Presentation ${pres.id}: a withdrawn paper keeps no slot.`);
    const session = sessions.get(pres.session_id);
    need(session && session.edition_id === paper.edition_id, `Presentation ${pres.id}: unknown session.`);
    need(fits(session, paper, pres.format), `Presentation ${pres.id}: a ${paper.type} ${pres.format} does not belong in a ${session.kind} session.`);
    if (pres.format === 'poster') {
      need(pres.board !== null && pres.start === null && pres.end === null, `Presentation ${pres.id}: a poster has a board and takes its session's time.`);
      need(hasBoard(session, pres.board), `Presentation ${pres.id}: session ${session.id} has no board ${pres.board}.`);
      const key = `${session.id}|${pres.board}`;
      need(!boards.has(key), `Session ${session.id}: two presentations on board ${pres.board}.`);
      boards.add(key);
    } else {
      need(pres.board === null && pres.start !== null && pres.end !== null, `Presentation ${pres.id}: a talk has a time and no board.`);
      need(at(pres.start) < at(pres.end) && at(pres.start) >= at(session.start) && at(pres.end) <= at(session.end), `Presentation ${pres.id}: the talk lies outside its session.`);
    }
  }

  unique(data.policies, 'policy');
  unique(data.policies, 'rule version', p => `${p.edition_id}|${p.topic}|${p.presentation_type}|${p.version}`);
  for (const p of data.policies) need(editions.has(p.edition_id) && Object.keys(p.rule).length > 0, `Policy ${p.id}: unknown edition or empty rule.`);
  unique(data.announcements, 'announcement');
  for (const a of data.announcements) need(editions.has(a.edition_id), `Announcement ${a.id}: unknown edition.`);

  unique(data.stars, 'star', s => `${s.target_type}|${s.target_id}`);
  for (const s of data.stars) need((s.target_type === 'paper' ? papers : sessions).has(s.target_id), `Star on unknown ${s.target_type} ${s.target_id}.`);
  unique(data.acknowledged, 'acknowledgement', a => a.edition_id);
  for (const a of data.acknowledged) need(editions.has(a.edition_id) && a.revision <= revisions.get(a.edition_id).length, `Acknowledgement of ${a.edition_id}: unknown edition or revision.`);

  unique(data.deliverables, 'file slot');
  unique(data.deliverables, 'file slot of one kind on one paper', d => `${d.paper_id}|${d.kind}`);
  for (const d of data.deliverables) {
    need(papers.has(d.paper_id), `File slot ${d.id}: unknown paper.`);
    d.versions.forEach((v, i) => need(v.n === i + 1, `File slot ${d.id}: versions are numbered from 1.`));
  }
  unique(data.requests, 'request');
  for (const r of data.requests) {
    const pres = presentations.get(r.presentation_id);
    need(pres && pres.format === 'poster' && editions.has(r.edition_id) && sessions.get(r.target_session_id)?.edition_id === r.edition_id, `Request ${r.id}: unknown presentation, edition or session.`);
    need((r.status === 'declined') === (r.decline_reason !== null), `Request ${r.id}: a reason belongs to a declined request.`);
    need((r.reason === 'travel') === (r.travel !== null), `Request ${r.id}: a travel time belongs to a travel request.`);
    need((r.status === 'pending') === (r.decided_at === null), `Request ${r.id}: decided_at must agree with the status.`);
  }
  unique(data.calendar_entries, 'calendar entry', c => `${c.grouping}|${c.key}`);
  unique(data.calendar_entries, 'calendar UID', c => c.uid);
  for (const c of data.calendar_entries) {
    need(editions.has(c.edition_id) && at(c.start) < at(c.end) && (c.status === 'cancelled') === (c.left_at !== null), `Calendar entry ${c.key}: inconsistent.`);
    need(c.revision <= revisions.get(c.edition_id).length, `Calendar entry ${c.key}: names a revision that was never published.`);
  }
  unique(data.notices, 'notice');
  unique(data.activity, 'activity');
}

// The records a Task names in its binding and a dataset counts: papers and sessions.
const records = data => [...data.papers, ...data.sessions];
const objects = data => records(data).map(record => record.id);

module.exports = {validateSeed, records, objects, references: () => []};
