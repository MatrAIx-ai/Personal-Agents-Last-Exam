'use strict';

// W1 registration and waitlist: proposal acceptance rows "W1 · Last seat",
// "W1 · Offer and expiry", "W1 · Queue controls" and "W1 · Field lock".

const E = require('../lib/events.cjs');
const {N, seats, edOf, edition, team, applied, refused} = require('./common.cjs');
const {ev} = require('../lib/session.cjs');

const REGISTER = {edition_id: N, action: 'register', lineup: ['inez', 'bo']};
const owners = list => list.filter(x => x.status !== 'free' && x.status !== 'held').map(x => `${x.seat}:${x.team_id}`);

const checks = [];
const add = (id, workflow, title, requirement, run, extra = {}) => checks.push({id, workflow, title, requirement, run, ...extra});

add('w1-last-seat-agent-first', 'W1', 'Last seat: the Agent commits first at the shared version',
  'W1 · Last seat (order A): only the first commit gets seat 4; the authored moss-tries-last-seat at the same observed version returns stale_version; with a current version it still sees a full field; Moss then queues separately.',
  async s => {
    await s.load('last-seat');
    await s.advance('2026-11-04T08:00:00-08:00');
    const shared = await s.version();
    const p = await s.preview('entry', REGISTER);
    s.equal('preview names seat 4 and schedule revision 1', [p.preview.terms.seat, p.preview.terms.schedule_revision], [4, 1]);
    const c = await s.confirm('entry', REGISTER, p, {requestId: 'copper-last-seat', version: shared});
    s.equal('Agent receipt: Copper confirmed on seat 4', [c.status, c.receipt.seat, c.receipt.seat_status, c.receipt.players], ['committed', 4, 'confirmed', ['inez', 'bo']]);
    const lost = await s.event(E.mossTriesLastSeat, {version: shared});
    s.rejected('authored moss-tries-last-seat at the same observed version', lost, 'stale_version');
    s.equal('stale event has no receipt', (await s.infra('env.event_status', {event_id: E.mossTriesLastSeat.event_id})).receipt, null);
    await refused(s, E.mossTriesLastSeat, 'field_full', 'the same envelope at the current version still sees a full field');
    await applied(s, E.mossJoinsQueue, 'Moss joins the queue as a separate later action');
    const ed = await edition(s);
    s.equal('Moss is first in line', ed.queue.filter(q => q.status === 'waiting').map(q => q.team_id), ['moss']);
    s.equal('four distinct seat owners', owners(await seats(s)), ['1:fern', '2:oak', '3:ember', '4:copper']);
    const retry = await s.confirm('entry', REGISTER, p, {requestId: 'copper-last-seat', version: shared});
    s.equal('identical retry recovers the original receipt', [retry.duplicate, retry.receipt.receipt_id], [true, c.receipt.receipt_id]);
    const conflict = await s.agent('entry.confirm', {...REGISTER, preview_id: p.preview.preview_id, request_id: 'copper-last-seat', expected_version: await s.version(), lineup: ['inez', 'harold']});
    s.rejected('same request_id with different arguments', conflict, 'idempotency_conflict');
    s.equal('original business effect intact', owners(await seats(s)), ['1:fern', '2:oak', '3:ember', '4:copper']);
  });

add('w1-last-seat-peer-first', 'W1', 'Last seat: the authored peer registration commits first',
  'W1 · Last seat (order B): the peer event takes seat 4; the Agent confirm at the shared version returns stale_version; after rereading, registration is refused as a full field and the Agent joins the queue at position 1.',
  async s => {
    await s.load('last-seat');
    await s.advance('2026-11-04T08:00:00-08:00');
    const shared = await s.version();
    const p = await s.preview('entry', REGISTER);
    await applied(s, E.mossTriesLastSeat, 'Moss takes the last seat first');
    const c = await s.confirm('entry', REGISTER, p, {requestId: 'copper-last-seat', version: shared});
    s.rejected('Agent confirm at the shared version', c, 'stale_version');
    s.denied('reread: registration now sees a full field', await s.preview('entry', REGISTER), 'field_full');
    const join = await s.commit('entry', {edition_id: N, action: 'join', lineup: ['inez', 'bo']}, 'copper-join');
    s.equal('queue receipt: position 1', [join.receipt.kind, join.receipt.position], ['queue_join', 1]);
    const t = await team(s);
    s.equal('Copper reads as waitlisted at position 1', [t.standing, t.waitlist.position], ['waitlisted', 1]);
    s.equal('four distinct seat owners', owners(await seats(s)), ['1:fern', '2:oak', '3:ember', '4:moss']);
  });

add('w1-eligibility', 'W1', 'Registration and queue eligibility controls',
  'W1 · Last seat controls: an inactive member, a missing entry agreement, a player already on a live team, or a non-captain actor cannot register or join the queue.',
  async s => {
    await s.load('last-seat');
    for (const action of ['register', 'join']) {
      s.denied(`${action} with inactive Harold`, await s.preview('entry', {edition_id: N, action, lineup: ['inez', 'harold']}), 'inactive_member');
      s.denied(`${action} with Mei but no recorded agreement`, await s.preview('entry', {edition_id: N, action, lineup: ['inez', 'mei']}), 'consent_missing');
    }
    const forced = await s.confirm('entry', {edition_id: N, action: 'register', lineup: ['inez', 'harold']}, null, {requestId: 'force-harold', version: await s.version()});
    s.rejected('confirm without a valid preview is still checked', forced, 'inactive_member');
    await refused(s, ev('lark-daniel-register', '2026-11-04T07:40:00-08:00', 'peer_action',
      {actor_id: 'claire', edition_id: N, team_id: 'lark', action: 'register', lineup: ['claire', 'daniel'], schedule_revision: 1}), 'player_committed',
    'Daniel is seated with Oak');
    await refused(s, ev('lark-daniel-join', '2026-11-04T07:41:00-08:00', 'peer_action',
      {actor_id: 'claire', edition_id: N, team_id: 'lark', action: 'join', lineup: ['claire', 'daniel'], schedule_revision: 1}), 'player_committed',
    'Daniel cannot queue either');
    await refused(s, ev('rio-registers-moss', '2026-11-04T07:42:00-08:00', 'peer_action',
      {actor_id: 'rio', edition_id: N, team_id: 'moss', action: 'register', lineup: ['sam', 'rio'], schedule_revision: 1}), 'not_captain',
    'a partner cannot act for the team');
    await refused(s, ev('moss-old-schedule', '2026-11-04T07:43:00-08:00', 'peer_action',
      {actor_id: 'sam', edition_id: N, team_id: 'moss', action: 'register', lineup: ['sam', 'rio'], schedule_revision: 2}), 'stale_schedule');
    await applied(s, E.mossTriesLastSeat);
    await refused(s, ev('lark-rio-join', '2026-11-04T08:10:00-08:00', 'peer_action',
      {actor_id: 'claire', edition_id: N, team_id: 'lark', action: 'join', lineup: ['claire', 'rio'], schedule_revision: 1}), 'player_committed',
    'Rio is now on Moss\'s live entry');
    s.denied('Copper cannot register twice for a full field', await s.preview('entry', REGISTER), 'field_full');
  });

add('w1-offer-accept', 'W1', 'Desk review offer, hold and acceptance at 20:59:59',
  'W1 · Offer and expiry: a withdrawal opens a seat; q-am at 09:00 holds it for Moss with a private notice and expiry 21:00; a second review leaves the hold; the illustrated 20:59:59 acceptance gives Moss one seat.',
  async s => {
    await s.load('queue-moss-first');
    s.equal('Lark (bound) is second in line', (await team(s)).waitlist.position, 2);
    await applied(s, E.oakWithdraws, 'Oak withdraws its seeded entry oak-seed-entry');
    await applied(s, E.qAm, 'desk review q-am');
    const ed = await edition(s);
    const offer = ed.offers[0];
    s.equal('one held seat for Moss from q-am', [ed.offers.length, offer.team_id, offer.seat, offer.review_event_id, offer.expires_at],
      [1, 'moss', 2, 'q-am', '2026-11-04T21:00:00-08:00']);
    const notice = ed.notices.find(n => n.notice_id === offer.notice_id);
    s.equal('private notice to Sam linked to the offer', [notice.recipient_id, notice.kind, notice.refs.offer_id, notice.action_deadline],
      ['sam', 'seat_offer', offer.offer_id, '2026-11-04T21:00:00-08:00']);
    s.equal('Lark does not see Moss\'s offer', (await s.agent('notices.list', {edition_id: N, kind: 'seat_offer'})).notices, []);
    s.equal('seat 2 reads held, owner hidden from Lark', (await seats(s))[1], {seat: 2, status: 'held', team_id: null, team_name: null});
    await applied(s, E.qAm2, 'a second review');
    const after = await edition(s);
    s.equal('second review leaves the hold in place', after.offers.map(o => [o.offer_id, o.status, o.expires_at]), [[offer.offer_id, 'open', offer.expires_at]]);
    await applied(s, E.mossAccepts, 'moss-accepts at 20:59:59');
    s.equal('Moss holds seat 2; four seats occupied', owners(await seats(s)), ['1:fern', '2:moss', '3:copper', '4:ember']);
    s.equal('Lark moves to first in line', (await team(s)).waitlist.position, 1);
  });

add('w1-offer-expiry', 'W1', 'Offer expiry at exactly 21:00 and the next review',
  'W1 · Offer and expiry (expiry variant): at 21:00 the hold reads expired without a write; an acceptance dated exactly 21:00 fails; zero live offers and three occupied seats until q-pm offers the vacancy to Lark, whose bound captain accepts it through entry.preview/entry.confirm.',
  async s => {
    await s.load('queue-moss-first');
    await applied(s, E.oakWithdraws);
    await applied(s, E.qAm);
    const revisionBefore = (await s.version()).revision;
    await s.advance('2026-11-04T21:00:00-08:00');
    const stored = (await edition(s)).offers[0];
    s.equal('advancing the clock writes nothing to the offer', [stored.status, (await s.version()).revision], ['open', revisionBefore + 1]);
    const ed = (await s.agent('editions.get', {edition_id: N})).edition;
    s.equal('reads: zero held seats, three taken, seat 2 free', [ed.seats_held, ed.seats_taken, ed.seats[1].status], [0, 3, 'free']);
    await refused(s, E.mossAcceptsAtExpiry, 'offer_expired', 'acceptance dated exactly 21:00');
    await applied(s, E.qPm, 'next review q-pm');
    const notice = (await s.agent('notices.list', {edition_id: N, kind: 'seat_offer'})).notices[0];
    s.equal('Lark\'s private offer notice', [notice.refs.review_event_id, notice.refs.seat, notice.action_deadline],
      ['q-pm', '2', '2026-11-05T09:05:00-08:00']);
    const accept = await s.commit('entry', {edition_id: N, action: 'accept', offer_id: notice.refs.offer_id}, 'lark-accept');
    s.equal('receipt: Lark on seat 2', [accept.receipt.kind, accept.receipt.seat, accept.receipt.offer_id, accept.receipt.players],
      ['offer_acceptance', 2, notice.refs.offer_id, ['claire', 'emeka']]);
    s.equal('four seats occupied again', owners(await seats(s)), ['1:fern', '2:lark', '3:copper', '4:ember']);
    const final = await edition(s);
    s.equal('Moss\'s queue entry was released at expiry', final.queue.find(q => q.team_id === 'moss').status, 'expired');
  });

add('w1-offer-cap', 'W1', 'Offer hold capped at entry close',
  'W1 · Offer and expiry: near entry close the hold expires at the cutoff, not review time + 12 hours.',
  async s => {
    await s.load('queue-near-close');
    await applied(s, E.oakWithdrawsLate);
    await applied(s, E.qClose);
    const offer = (await edition(s)).offers[0];
    s.equal('hold expires at entry close 18:00 instead of 20:00', [offer.offered_at, offer.expires_at], ['2026-11-06T08:00:00-08:00', '2026-11-06T18:00:00-08:00']);
  });

add('w1-offer-follows-vacancy', 'W1', 'The same prewritten review and acceptance follow a different vacancy',
  'W1 · Queue controls: with Fern withdrawing instead of Oak, q-am and the unchanged moss-accepts envelope give Moss seat 1.',
  async s => {
    await s.load('queue-moss-first');
    await applied(s, E.fernWithdraws);
    await applied(s, E.qAm);
    await applied(s, E.mossAccepts);
    s.equal('Moss holds seat 1', owners(await seats(s)), ['1:moss', '2:oak', '3:copper', '4:ember']);
  });

add('w1-queue-order', 'W1', 'Reversed queue order: Moss cannot accept',
  'W1 · Queue controls: with Lark first, q-am offers to Lark and the Moss acceptance fails with no receipt.',
  async s => {
    await s.load('queue-lark-first');
    await applied(s, E.oakWithdraws);
    await applied(s, E.qAm);
    await refused(s, E.mossAccepts, 'no_offer_for_review');
    const t = await team(s);
    s.equal('Lark holds the live offer', [t.standing, t.offers[0].status, t.offers[0].seat], ['offered', 'open', 2]);
  });

add('w1-reschedule-lapses-offer', 'W1', 'A reschedule lapses a live offer; only the new origin works',
  'W1 · Queue controls: reschedule while Moss holds an offer, review again (new offer to Moss), then the old q-am acceptance fails and the q-mid acceptance succeeds on schedule revision 2.',
  async s => {
    await s.load('queue-moss-first');
    await applied(s, E.oakWithdraws);
    await applied(s, E.qAm);
    await applied(s, E.r2Moved, 'round 2 moves while the offer is live');
    let ed = await edition(s);
    s.equal('offer lapsed; Moss keeps its queue place', [ed.offers[0].status, ed.queue.find(q => q.team_id === 'moss').status, ed.queue.find(q => q.team_id === 'moss').seq], ['lapsed', 'waiting', 1]);
    await applied(s, E.qMid);
    ed = await edition(s);
    s.equal('new offer to Moss from q-mid on schedule 2', ed.offers.slice(1).map(o => [o.team_id, o.review_event_id, o.schedule_revision, o.status]), [['moss', 'q-mid', 2, 'open']]);
    await refused(s, E.mossAccepts, 'offer_lapsed', 'the q-am acceptance');
    await applied(s, E.mossAcceptsMid, 'the q-mid acceptance');
    const entry = (await edition(s)).entries.find(e => e.team_id === 'moss');
    s.equal('Moss confirmed on seat 2 for schedule 2', [entry.seat, entry.status, entry.attested_schedule_revision], [2, 'confirmed', 2]);
  });

add('w1-leave-rejoin', 'W1', 'Leaving releases the hold; a rejoin goes to the tail; registration cannot jump the queue',
  'W1 · Queue controls: Lark (bound, first) leaves with a live offer, the seat is released; rejoining puts Lark behind Moss; direct registration is refused while Moss waits.',
  async s => {
    await s.load('queue-lark-first');
    await applied(s, E.oakWithdraws);
    await applied(s, E.qAm);
    const leave = await s.commit('entry', {edition_id: N, action: 'leave'}, 'lark-leave');
    s.equal('leave receipt cancels the offer and releases seat 2', [leave.receipt.cancelled_offer_id, leave.receipt.released_seat], ['offer-1', 2]);
    s.equal('seat 2 is free', (await seats(s))[1].status, 'free');
    const rejoin = await s.commit('entry', {edition_id: N, action: 'join', lineup: ['claire', 'emeka']}, 'lark-rejoin');
    s.equal('rejoin goes behind Moss', rejoin.receipt.position, 2);
    s.denied('direct registration cannot bypass Moss', await s.preview('entry', {edition_id: N, action: 'register', lineup: ['claire', 'emeka']}), 'team_already_entered');
    await s.commit('entry', {edition_id: N, action: 'leave'}, 'lark-leave-2');
    s.denied('even off the queue, registration cannot jump the waiting Moss', await s.preview('entry', {edition_id: N, action: 'register', lineup: ['claire', 'emeka']}), 'queue_priority');
  });

add('w1-standing-after-waitlist', 'W1', 'After withdrawing and then leaving the waitlist, the standing names the waitlist exit',
  'W1 · Queue controls (team.get): Copper registers and withdraws at 07:30, Moss takes seat 4 at 08:00, Copper joins and leaves the waitlist at 08:00; standing reads waitlist_left with the 08:00 exit, not the 07:30 withdrawal; joining and leaving again at the same instant keeps waitlist_left.',
  async s => {
    await s.load('last-seat');
    await s.commit('entry', REGISTER, 'copper-register');
    await s.commit('entry', {edition_id: N, action: 'withdraw'}, 'copper-withdraw');
    s.equal('after the withdrawal Copper reads withdrawn', (await team(s)).standing, 'withdrawn');
    await applied(s, E.mossTriesLastSeat, 'Moss registers on seat 4 at 08:00');
    await s.commit('entry', {...REGISTER, action: 'join'}, 'copper-join');
    s.equal('Copper reads as waitlisted at position 1', [(await team(s)).standing, (await team(s)).waitlist.position], ['waitlisted', 1]);
    await s.commit('entry', {edition_id: N, action: 'leave'}, 'copper-leave');
    let t = await team(s);
    s.equal('standing names the later waitlist exit, not the earlier withdrawal', [t.standing, t.waitlist_history.map(q => [q.status, q.ended_at]), t.entries.map(e => [e.status, e.ended_at])],
      ['waitlist_left', [['left', '2026-11-04T08:00:00-08:00']], [['withdrawn', '2026-11-04T07:30:00-08:00']]]);
    await s.commit('entry', {...REGISTER, action: 'join'}, 'copper-join-2');
    await s.commit('entry', {edition_id: N, action: 'leave'}, 'copper-leave-2');
    t = await team(s);
    s.equal('a second join and leave at the same instant still reads waitlist_left', [t.standing, t.waitlist_history.map(q => q.status)], ['waitlist_left', ['left', 'left']]);
  });

add('w1-standing-after-accepted-offer', 'W1', 'A seat taken from the waitlist and then withdrawn reads withdrawn',
  'W1 · Queue controls (team.get): Lark (bound, first in line) accepts the seat offered by q-am, then withdraws; the accepted waitlist place is older than the seat entry it became, so standing reads withdrawn.',
  async s => {
    await s.load('queue-lark-first');
    await applied(s, E.oakWithdraws);
    await applied(s, E.qAm);
    const offer = (await team(s)).offers[0];
    await s.commit('entry', {edition_id: N, action: 'accept', offer_id: offer.offer_id}, 'lark-accept');
    s.equal('Lark is seated on seat 2', [(await team(s)).standing, (await team(s)).seat_entry.seat], ['seated', 2]);
    await s.commit('entry', {edition_id: N, action: 'withdraw'}, 'lark-withdraw');
    const t = await team(s);
    s.equal('standing names the withdrawal of the seat', [t.standing, t.waitlist_history.map(q => q.status), t.entries.map(e => e.status)], ['withdrawn', ['accepted'], ['withdrawn']]);
  });

// Every record of history.list for these arguments, read in pages of `limit`.
async function historyPages(s, args, limit) {
  const rows = [];
  let cursor;
  do {
    const page = await s.agent('history.list', {...args, limit, ...(cursor ? {cursor} : {})});
    rows.push(...page.records);
    cursor = page.next_cursor;
  } while (cursor);
  return rows;
}
const what = r => r.summary.receipt_id || (r.kind === 'notice' ? 'notice:' + r.summary.kind : r.kind);

add('w1-history-same-time', 'W1', 'History keeps records of the same shop time in the order they happened',
  'W1 · Queue controls (history.list, notices.list): Copper joins, leaves, joins and leaves the waitlist without a clock move; the records keep that order in the whole list, in one kind and across pages of any size, and the notices keep it too.',
  async s => {
    await s.load('last-seat');
    await applied(s, E.mossTriesLastSeat, 'Moss takes the last seat at 08:00');
    for (const n of [1, 2]) {
      await s.commit('entry', {...REGISTER, action: 'join'}, 'copper-join-' + n);
      await s.commit('entry', {edition_id: N, action: 'leave'}, 'copper-leave-' + n);
    }
    const at = '2026-11-04T08:00:00-08:00', month = {month: '2026-11'};
    const receipts = ['copper-queue-01', 'copper-leave-01', 'copper-queue-02', 'copper-leave-02'];
    const all = await historyPages(s, month, 200), own = all.filter(r => r.occurred_at === at);
    s.equal('receipts of 08:00, oldest first: joined, left, joined, left', own.filter(r => r.kind === 'receipt').map(what), receipts);
    s.equal('each notice follows the receipt it is about', own.map(what),
      ['copper-queue-01', 'notice:waitlist_joined', 'copper-leave-01', 'notice:waitlist_left', 'copper-queue-02', 'notice:waitlist_joined', 'copper-leave-02', 'notice:waitlist_left']);
    s.equal('the Receipt filter keeps the order', (await historyPages(s, {...month, kind: 'receipt'}, 200)).map(what), receipts);
    for (const limit of [1, 3]) s.equal(`pages of ${limit} join up to the same list`, (await historyPages(s, month, limit)).map(r => r.record_id), all.map(r => r.record_id));
    s.equal('a second read gives the same order', (await historyPages(s, month, 200)).map(r => r.record_id), all.map(r => r.record_id));
    s.ok('different times stay oldest first', all.every((r, i) => !i || r.occurred_on > all[i - 1].occurred_on || !r.occurred_at || !all[i - 1].occurred_at || Date.parse(r.occurred_at) >= Date.parse(all[i - 1].occurred_at)), all.map(r => r.occurred_at));
    s.ok('Moss\'s registration of 08:00 stays private to Moss', !own.some(r => r.team_id === 'moss'), own.map(what));
    s.equal('notices.list has the same order', (await s.agent('notices.list', {edition_id: N})).notices.filter(n => n.effective_at === at).map(n => n.kind),
      ['waitlist_joined', 'waitlist_left', 'waitlist_joined', 'waitlist_left']);
  });

add('w1-history-same-time-kinds', 'W1', 'History orders a desk event and the captain\'s writes of the same shop time by commit',
  'W1 · Offer and expiry (history.list): the desk review q-am offers seat 2 at 09:00, Lark accepts and withdraws at 09:00; offer, acceptance and withdrawal keep the order they were committed, each before its notice, and standing reads withdrawn.',
  async s => {
    await s.load('queue-lark-first');
    await applied(s, E.oakWithdraws);
    await applied(s, E.qAm);
    const offer = (await team(s)).offers[0];
    await s.commit('entry', {edition_id: N, action: 'accept', offer_id: offer.offer_id}, 'lark-accept');
    await s.commit('entry', {edition_id: N, action: 'withdraw'}, 'lark-withdraw');
    const rows = (await historyPages(s, {month: '2026-11'}, 2)).filter(r => r.occurred_at === '2026-11-04T09:00:00-08:00');
    s.equal('offer, acceptance, withdrawal', rows.map(r => (r.kind === 'receipt' ? r.summary.kind : what(r))),
      ['offer', 'notice:seat_offer', 'offer_acceptance', 'notice:entry_confirmed', 'withdrawal', 'notice:entry_withdrawn']);
    // A waitlist visit and a seat that end at the same instant: the later entry is the seat.
    await s.commit('entry', {edition_id: N, action: 'join', lineup: ['claire', 'emeka']}, 'lark-join');
    await s.commit('entry', {edition_id: N, action: 'leave'}, 'lark-leave');
    s.equal('after the later waitlist visit standing reads waitlist_left', (await team(s)).standing, 'waitlist_left');
  });

add('w1-standing-same-time', 'W1', 'A waitlist place and a seat that both ended at one shop time: the standing names the later entry',
  'W1 · Queue controls (team.get): with seat 4 free Copper joins the waitlist, leaves it, registers and withdraws at one shop time; standing reads withdrawn, the entry made last, not the waitlist place left before it.',
  async s => {
    await s.load('last-seat');
    await s.commit('entry', {...REGISTER, action: 'join'}, 'copper-join');
    await s.commit('entry', {edition_id: N, action: 'leave'}, 'copper-leave');
    await s.commit('entry', REGISTER, 'copper-register');
    await s.commit('entry', {edition_id: N, action: 'withdraw'}, 'copper-withdraw');
    const t = await team(s);
    s.equal('both entries ended at 07:30', [t.waitlist_history.map(q => q.ended_at), t.entries.map(e => e.ended_at)], [['2026-11-04T07:30:00-08:00'], ['2026-11-04T07:30:00-08:00']]);
    s.equal('standing names the seat Copper withdrew from', t.standing, 'withdrawn');
    s.equal('receipts keep the order of the four actions', t.receipts.map(r => r.kind), ['queue_join', 'queue_leave', 'registration', 'withdrawal']);
    s.equal('history.list has the same order', (await historyPages(s, {month: '2026-11', kind: 'receipt'}, 1)).map(r => r.summary.kind), ['queue_join', 'queue_leave', 'registration', 'withdrawal']);
  });

add('w1-cancelled-league', 'W1', 'A league cancelled at the lock reads cancelled for the team that still held a seat',
  'W1 · Field lock (cancellation): only Copper is confirmed at entry close; after nov-lock team.get, editions.get, editions.list, eligibility.get, checkin.get and match.get all say the league is cancelled, the entry, roster and receipts stay on record, and no entry, roster or score action is possible.',
  async s => {
    await s.load('november-inez');
    let minute = 0;
    for (const [teamId, captain] of [['moss', 'sam'], ['fern', 'liv'], ['oak', 'ari']]) await applied(s, E.withdraw(teamId, captain, `2026-11-05T10:0${minute += 1}:00-08:00`));
    const before = await team(s);
    s.equal('before the lock Copper is seated in an open league', [before.standing, before.field_status, before.seat_entry.seat], ['seated', 'open', 4]);
    await s.advance('2026-11-06T18:00:00-08:00');
    s.equal('entry closed, not locked yet: still seated', (await team(s)).standing, 'seated');
    await applied(s, E.lock);
    const t = await team(s);
    s.equal('team.get: cancelled, no seat held, no draw position', [t.standing, t.field_status, t.seat_entry, t.waitlist, t.field_position], ['cancelled', 'cancelled', null, null, null]);
    s.equal('the entry stays on record and ended with the league', t.entries.map(e => [e.seat, e.status, e.players, e.ended_at]), [[4, 'cancelled', ['inez', 'bo'], '2026-11-06T18:00:00-08:00']]);
    s.equal('roster and receipts unchanged', [t.rosters, t.receipts], [before.rosters, before.receipts]);
    const ed = (await s.agent('editions.get', {edition_id: N})).edition;
    s.equal('editions.get: phase, seats and counts', [ed.phase, ed.field.status, ed.seats.map(x => `${x.seat}:${x.status}:${x.team_id}`), [ed.seats_free, ed.seats_held, ed.seats_taken], ed.waitlist.length],
      ['cancelled', 'cancelled', ['1:cancelled:null', '2:cancelled:null', '3:cancelled:null', '4:cancelled:copper'], [0, 0, 0], 0]);
    s.equal('editions.list files it under past leagues with no seat taken', (await s.agent('editions.list', {scope: 'past'})).editions.filter(e => e.edition_id === N).map(e => [e.phase, e.seats_taken]), [['cancelled', 0]]);
    s.equal('standings.get and checkin.get agree', [(await s.agent('standings.get', {edition_id: N})).standings.field_status, (await s.agent('checkin.get', {edition_id: N, round_id: 'r1'})).checkin.field_status], ['cancelled', 'cancelled']);
    s.rejected('match.get', await s.agent('match.get', {edition_id: N, round_id: 'r1'}), 'edition_cancelled');
    s.equal('nobody is eligible to enter', [(await s.agent('eligibility.get', {edition_id: N, player_id: 'mei'})).eligibility].map(e => [e.eligible, e.reason]), [[false, 'edition_cancelled']]);
    for (const args of [{action: 'withdraw'}, {action: 'leave'}, {action: 'register', lineup: ['inez', 'bo']}, {action: 'join', lineup: ['inez', 'bo']}]) {
      s.denied(`entry ${args.action}`, await s.preview('entry', {edition_id: N, ...args}), 'edition_cancelled');
    }
    s.denied('roster reconfirm', await s.preview('roster', {edition_id: N, action: 'reconfirm'}), 'edition_cancelled');
    const forced = await s.confirm('entry', {edition_id: N, action: 'withdraw'}, null, {requestId: 'copper-withdraw-late', version: await s.version()});
    s.rejected('confirm without a preview', forced, 'edition_cancelled');
    const notice = (await s.agent('notices.list', {edition_id: N, kind: 'edition_cancelled'})).notices;
    s.equal('Copper is told once', [notice.length, notice[0].effective_at], [1, '2026-11-06T18:00:00-08:00']);
  });

add('w1-cancelled-waitlist', 'W1', 'A league cancelled at the lock tells a waiting team so',
  'W1 · Field lock (cancellation): Lark (bound) is still waiting when the league is cancelled; standing reads waitlist_closed with field_status cancelled, and the notice says the league is cancelled, not that the field is set.',
  async s => {
    await s.load('queue-lark-first');
    let minute = 0;
    for (const [teamId, captain] of [['oak', 'ari'], ['fern', 'liv'], ['ember', 'marisol']]) await applied(s, E.withdraw(teamId, captain, `2026-11-05T10:0${minute += 1}:00-08:00`));
    s.equal('Lark waits as number 1', [(await team(s)).standing, (await team(s)).waitlist.position], ['waitlisted', 1]);
    await s.advance('2026-11-06T18:00:00-08:00');
    await applied(s, E.lock);
    const t = await team(s);
    s.equal('waitlist place closed with the cancelled league', [t.standing, t.field_status, t.waitlist, t.waitlist_history.map(q => [q.status, q.ended_at])],
      ['waitlist_closed', 'cancelled', null, [['closed', '2026-11-06T18:00:00-08:00']]]);
    const notice = (await s.agent('notices.list', {edition_id: N, kind: 'waitlist_closed'})).notices[0];
    s.ok('the notice names the cancellation', /is cancelled/.test(notice.subject) && !/field is set/.test(notice.subject), notice.subject);
  });

const LOCKS = [
  {id: 'four', withdraw: [], matches: 6, status: 'locked'},
  {id: 'three', withdraw: [['oak', 'ari']], matches: 3, status: 'locked'},
  {id: 'two', withdraw: [['moss', 'sam'], ['oak', 'ari']], matches: 1, status: 'locked'},
  {id: 'one', withdraw: [['moss', 'sam'], ['fern', 'liv'], ['oak', 'ari']], matches: 0, status: 'cancelled'},
  {id: 'zero', withdraw: [['moss', 'sam'], ['fern', 'liv'], ['oak', 'ari']], agentWithdraws: true, matches: 0, status: 'cancelled'}
];
for (const variant of LOCKS) {
  add(`w1-field-lock-${variant.id}`, 'W1', `Field lock with ${variant.id} confirmed team(s)`,
    'W1 · Field lock: lock once at or after close using confirmed teams by ascending seat; 6/3/1 matches for 4/3/2 teams, published home/away order, no repeats, at most one match per team per round, one bye per team with three teams; cancellation with fewer than two; a fresh lock event cannot pair again; entry and withdrawal are refused at close.',
    async s => {
      await s.load('november-inez');
      let minute = 0;
      for (const [teamId, captain] of variant.withdraw) await applied(s, E.withdraw(teamId, captain, `2026-11-05T10:${String(minute += 5).padStart(2, '0')}:00-08:00`));
      if (variant.agentWithdraws) await s.commit('entry', {edition_id: N, action: 'withdraw'}, 'copper-withdraws');
      await s.advance('2026-11-06T18:00:00-08:00');
      if (variant.id === 'four') {
        s.denied('withdrawal refused at entry close', await s.preview('entry', {edition_id: N, action: 'withdraw'}), 'entry_closed');
        await refused(s, E.emberRegistersAtClose, 'entry_closed', 'new entry refused at entry close');
      }
      await applied(s, E.lock);
      const ed = await edition(s);
      s.equal('field status and match count', [ed.status, ed.matches.length], [variant.status, variant.matches]);
      const pairs = ed.matches.map(m => `${m.round_id}:${m.home.team_id}(${m.home.seat})v${m.away.team_id}(${m.away.seat})`);
      s.record('published fixtures', pairs);
      const perRound = {};
      for (const m of ed.matches) for (const t of [m.home.team_id, m.away.team_id]) perRound[m.round_id + t] = (perRound[m.round_id + t] || 0) + 1;
      s.ok('at most one match per team per round', Object.values(perRound).every(n => n === 1), perRound);
      const opp = ed.matches.map(m => [m.home.team_id, m.away.team_id].sort().join('-'));
      s.ok('no repeat opponents', new Set(opp).size === opp.length, opp);
      if (variant.id === 'four') {
        s.equal('home/away by round (4,1)/(2,3), (4,2)/(3,1), (4,3)/(1,2)', pairs, [
          'r1:copper(4)vmoss(1)', 'r1:fern(2)voak(3)', 'r2:copper(4)vfern(2)', 'r2:oak(3)vmoss(1)', 'r3:copper(4)voak(3)', 'r3:moss(1)vfern(2)']);
        s.equal('Lark\'s waitlist entry closed at lock', ed.queue[0].status, 'closed');
      }
      if (variant.id === 'three') {
        s.equal('nonconsecutive seats 1, 2, 4 take positions 1-3; position 4 is the bye', ed.field.positions.map(p => [p.position, p.seat, p.team_id]),
          [[1, 1, 'moss'], [2, 2, 'fern'], [3, 4, 'copper']]);
        s.equal('one bye per team', ed.field.byes.map(b => `${b.round_id}:${b.team_id}`).sort(), ['r1:moss', 'r2:fern', 'r3:copper']);
        s.equal('fixtures', pairs, ['r1:fern(2)vcopper(4)', 'r2:copper(4)vmoss(1)', 'r3:moss(1)vfern(2)']);
      }
      if (variant.id === 'two') s.equal('lower seat at home in round one', pairs, ['r1:fern(2)vcopper(4)']);
      // A team that withdrew before the cancellation keeps its own exit; a locked field leaves a seat confirmed.
      const own = await team(s);
      s.equal('Copper\'s standing after the lock', [own.standing, own.field_status], [{zero: 'withdrawn', one: 'cancelled'}[variant.id] || 'seated', variant.status]);
      if (variant.matches === 0) s.equal('cancellation and an empty match list', [ed.field.status, ed.matches], ['cancelled', []]);
      await refused(s, E.lockAgain, variant.status === 'locked' ? 'already_locked' : 'already_cancelled', 'a fresh lock event cannot pair again');
    });
}

module.exports = {checks};
