'use strict';

// Records returned by tableround.history.list. Each row carries its occurrence
// time, a stable record ID (`<edition>/<kind>/<local id>` or
// `public/<record id>`) and a provenance reference that joins it to the
// delivered manifest. Scope: published shop records for everyone, team records
// for that team's captain, notices for their recipient.

const {ms, iso, localDate} = require('./util.cjs');
const {matchStatus} = require('./play.cjs');
const {writePlace} = require('./records.cjs');

const KINDS = ['edition_published', 'schedule_revised', 'field_locked', 'round_played', 'match_result', 'public_event',
  'receipt', 'offer', 'invitation_reply', 'arrival', 'notice'];

// Each row's `origin` is the write that recorded it. Within an edition the rows
// are listed causes first (a report's receipt, the result it made official, the
// notices about it), each kind in the order it was recorded.
function catalog(data) {
  const rows = [];
  for (const ed of data.editions) {
    const e = ed.edition_id, provenance = ed.provenance;
    const push = (kind, local, at, scope, origin, extra) => rows.push({
      record_id: `${e}/${local}`, kind, occurred_at: at, occurred_on: localDate(at), edition_id: e, provenance, ...scope, ...extra, origin
    });
    const pub = {visibility: 'public', team_id: null, recipient_id: null};
    const team = id => ({visibility: 'team', team_id: id, recipient_id: null});
    push('edition_published', 'edition', ed.published_at, pub, {}, {summary: {title: ed.title, entry_close: ed.entry_close}});
    for (const s of ed.schedule_history.slice(1)) {
      push('schedule_revised', `schedule/${s.revision}`, s.published_at, pub, {event_id: s.event_id}, {summary: {revision: s.revision, ...s.change}});
    }
    if (ed.field) {
      const lock = {event_id: ed.field.lock_event_id};
      push('field_locked', 'field', ed.field.locked_at, pub, lock, {summary: {status: ed.field.status, teams: ed.field.positions.map(p => p.team_id)}});
      // Two teams meet only in round one: a round without a match is not played.
      for (const r of ed.rounds.filter(x => ed.matches.some(m => m.round_id === x.round_id))) {
        push('round_played', `round/${r.round_id}`, r.start, pub, lock, {summary: {round_id: r.round_id}, requires_start: true});
      }
    }
    for (const r of ed.receipts) push('receipt', `receipt/${r.receipt_id}`, r.recorded_at, team(r.team_id), r, {summary: {receipt_id: r.receipt_id, kind: r.kind}});
    for (const o of ed.offers) push('offer', `offer/${o.offer_id}`, o.offered_at, team(o.team_id), {event_id: o.review_event_id}, {summary: {offer_id: o.offer_id, seat: o.seat, review_event_id: o.review_event_id}});
    for (const i of ed.invitations) {
      if (i.reply) push('invitation_reply', `reply/${i.invitation_id}`, i.reply.at, team(i.team_id), i.reply, {summary: {invitation_id: i.invitation_id, answer: i.reply.answer, event_id: i.reply.event_id}});
    }
    for (const a of ed.attendance) push('arrival', `arrival/${a.attendance_id}`, a.arrived_at, team(a.team_id), a, {summary: {round_id: a.round_id, player_id: a.player_id, match_id: a.match_id}});
    for (const m of ed.matches) {
      if (m.result) {
        // Made official by the desk's ruling, or by the report that agreed: the last one, since reporting then closes.
        const by = m.result.decided_by === 'ruling' ? {event_id: m.result.ruling_event_id} : m.reports[m.reports.length - 1];
        push('match_result', `result/${m.match_id}`, m.result.finalized_at, pub, by || {}, {summary: {
          match_id: m.match_id, round_id: m.round_id, home: m.home.team_id, away: m.away.team_id, score: m.result.score,
          decided_by: m.result.decided_by}});
      }
    }
    for (const n of ed.notices) {
      push('notice', `notice/${n.notice_id}`, n.effective_at, {visibility: 'recipient', team_id: n.team_id, recipient_id: n.recipient_id},
        {request_id: n.origin_request_id, event_id: n.origin_event_id}, {summary: {notice_id: n.notice_id, kind: n.kind}});
    }
  }
  for (const p of data.public_events) {
    rows.push({record_id: `public/${p.record_id}`, kind: 'public_event', occurred_at: null, occurred_on: p.event_date, edition_id: null,
      visibility: 'public', team_id: null, recipient_id: null,
      provenance: {status: p.provenance, source_id: p.source_id, dataset_id: p.dataset_id}, origin: {},
      summary: {name: p.name, country: p.country, city: p.city, field_size: p.field_size, field_unit: p.field_unit, format: p.format, source_url: p.source_url}});
  }
  return rows;
}

function visibleTo(data, row) {
  if (row.visibility === 'public') return true;
  if (row.visibility === 'recipient') return row.recipient_id === data.owner_person_id;
  return data.teams.some(t => t.team_id === row.team_id && t.captain_id === data.owner_person_id);
}

// History is what has happened by the current virtual time. A date-only public
// record counts only from the next local day, since its time is unknown.
function happened(row, now) {
  if (row.occurred_at === null) return row.occurred_on < localDate(iso(now));
  return ms(row.occurred_at) <= now;
}

function sortKey(row) {
  return row.occurred_at === null ? Date.parse(row.occurred_on + 'T00:00:00Z') : ms(row.occurred_at);
}

// Oldest first. Records of the same time stay in the order they happened: by
// the write that recorded them, then (one write, or seeded records) as the
// catalog lists them, which the sort keeps. A record ID is a name, not an order.
function list(data, now, {month, kind, edition_id: editionId, cursor, limit = 50}) {
  let rows = catalog(data).filter(row => visibleTo(data, row) && happened(row, now));
  if (month) rows = rows.filter(row => row.occurred_on.startsWith(month));
  if (kind) rows = rows.filter(row => row.kind === kind);
  if (editionId) rows = rows.filter(row => row.edition_id === editionId);
  const place = writePlace(data);
  rows.sort((a, b) => a.occurred_on.localeCompare(b.occurred_on) || sortKey(a) - sortKey(b) || place(a.origin) - place(b.origin));
  const offset = cursor ? Number(cursor.slice('offset:'.length)) : 0;
  const page = rows.slice(offset, offset + limit).map(row => {
    const {requires_start: _drop, recipient_id: _r, origin: _o, ...out} = row;
    return out;
  });
  return {records: page, total: rows.length, next_cursor: offset + limit < rows.length ? 'offset:' + (offset + limit) : null};
}

module.exports = {KINDS, catalog, visibleTo, happened, list, matchStatus};
