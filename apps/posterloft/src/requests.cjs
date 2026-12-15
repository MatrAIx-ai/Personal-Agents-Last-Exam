'use strict';
// Slot-change requests: the presenter asks the chairs to move a poster to another session. The
// chairs decide in a review run (see events.cjs); the same rules are used there.
const {APP, MAX_REQUESTS} = require('./constants.cjs');
const {fail, at, nextId, receipt, label} = require('./util.cjs');
const P = require('./program.cjs');

// The start and end of a slot, in milliseconds.
function span(ix, slot) {
  const session = ix.sessions.get(slot.session_id);
  return [at(slot.start || session.start), at(slot.end || session.end)];
}
// Whether the stated reason rules out the presentation's current slot.
function supported(data, ix, request) {
  const pres = ix.presentations.get(request.presentation_id), paper = ix.papers.get(pres.paper_id);
  const [start, end] = span(ix, P.slotAt(pres));
  if (request.reason === 'travel') {
    const time = at(request.travel.time);
    return request.travel.direction === 'arrival' ? time > start : time < end;
  }
  // presenter_clash: the program shows another presentation by the same presenter that overlaps this one.
  return data.papers.some(other => other.edition_id === paper.edition_id && other.presenter_id === paper.presenter_id && other.status === 'accepted' &&
    (ix.ofPaper.get(other.id) || []).some(p => {
      if (p.id === pres.id || p.session_id === null) return false;
      const [s, e] = span(ix, P.slotAt(p));
      return s < end && start < e;
    }));
}
// The lowest board of a session that no presentation holds, or null.
function freeBoard(ix, session) {
  const taken = new Set((ix.inSession.get(session.id) || []).map(p => p.board));
  return P.boardLabels(session).find(board => !taken.has(board)) || null;
}

function handle(ctx, data, name, args) {
  const now = ctx.virtual_now;
  switch (name) {
    case `${APP}.requests.create`: {
      const ix = P.index(data);
      const pres = P.need(ix.presentations, args.presentation_id, 'Presentation');
      const paper = ix.papers.get(pres.paper_id), ed = ix.editions.get(paper.edition_id);
      if (paper.status === 'withdrawn') fail('paper_withdrawn', `Paper ${paper.number} was withdrawn.`);
      if (paper.presenter_id !== data.owner_person_id) fail('not_presenter', `Only the presenter on record of paper ${paper.number} can ask for a slot change.`);
      if (pres.format !== 'poster') fail('invalid_target', 'Only a poster presentation can be moved by request. A talk moves only by a program revision.');
      const target = P.need(ix.sessions, args.target_session_id, 'Session');
      if (target.edition_id !== ed.id || target.id === pres.session_id || !P.fits(target, paper, 'poster')) {
        fail('invalid_target', `Session ${target.id} is not another session of ${ed.name} that takes this kind of poster.`);
      }
      if ((args.reason === 'travel') !== (args.travel !== undefined)) fail('invalid_arguments', 'Give travel with reason "travel", and only with it.');
      if (at(now) > at(ed.deadlines.slot_change)) fail('past_cutoff', `Slot-change requests for ${ed.name} closed at ${ed.deadlines.slot_change}. There is no late path.`);
      if (data.requests.some(r => r.presentation_id === pres.id && r.status === 'pending')) fail('request_pending', 'A request for this presentation is already pending.');
      if (data.requests.length >= MAX_REQUESTS) fail('too_many_requests', `An account files at most ${MAX_REQUESTS} requests.`);
      const request = {id: nextId(data.requests, 'req'), edition_id: ed.id, presentation_id: pres.id, target_session_id: target.id, reason: args.reason,
        travel: args.travel || null, status: 'pending', decline_reason: null, filed_at: now, decided_at: null, decided_in_revision: null};
      data.requests.push(request);
      return {id: request.id, request_status: 'pending',
        receipt_id: receipt(data, now, 'request.filed', 'request', request.id, `Asked to move paper ${label(paper.number)} to ${target.title} (${args.reason}).`)};
    }
    case `${APP}.requests.withdraw`: {
      const request = data.requests.find(r => r.id === args.id);
      if (!request) fail('not_found', `Request ${args.id} does not exist in this account.`);
      if (request.status !== 'pending') fail('invalid_state', `Request ${request.id} is ${request.status}; only a pending request can be withdrawn.`);
      Object.assign(request, {status: 'withdrawn', decided_at: now});
      return {id: request.id, receipt_id: receipt(data, now, 'request.withdrawn', 'request', request.id, 'Withdrew the slot-change request.')};
    }
    default:
      return undefined;
  }
}
module.exports = {handle, supported, freeBoard};
