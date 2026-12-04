'use strict';
// Combined scenarios: waitlists, swaps and timetable changes acting on one
// another over several steps, on the packaged scenario seeds. Each rule is
// tested on its own elsewhere; these follow a whole story and check the stored
// ledger after every step. Loaded by business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, read, rejected, event, seatsOf, entryOf, offerOf, enrollmentOf} = require('./support.cjs');

const index = read('fixtures/scenarios/index.json');
const load = id => {
  const entry = index.scenarios.find(s => s.id === id);
  return fixture({data: read('fixtures/scenarios/' + entry.file), now: entry.virtual_now});
};
const preview = (f, action, args) => f.call('change.preview', {action, ...args});
const codes = result => result.failures.map(x => x.code);
const self = f => f.data.student.id;
const held = f => f.call('schedule.get').enrollments.map(e => e.code + ' ' + e.sections.map(s => s.label).join('+'));
const waiting = (f, course) => f.data.waitlist_entries.filter(e => e.course_id === course && ['queued', 'offered'].includes(e.status)).map(e => [e.occupant_ref, e.status]);
const meet = (days, start, end) => [{days, start, end}];

test('combined: an offered swap is refused while a timetable change makes its target clash, and commits once the student clears the clash', () => {
  // The student holds PHYS150 LEC 1 + LAB 2 and has a live offer to swap into LAB 1; two competitors wait behind him.
  const f = load('swaps'), before = f.data;
  assert.deepEqual([offerOf(f, 'off-9').status, entryOf(f, 'wl-5').swap_from_enrollment_id, seatsOf(f, 'sec-phys150-lab1').held], ['live', 'enr-tomas-phys150', 1]);

  // The university moves the offered lab onto his MATH221 lecture.
  f.event(event('evt-c1-move', '2026-01-14T13:00:00-05:00', 'section.reschedule', {section_id: 'sec-phys150-lab1', meetings: meet(['MON', 'WED'], '10:00', '11:20')}));
  assert.deepEqual([offerOf(f, 'off-9').status, seatsOf(f, 'sec-phys150-lab1').held], ['live', 1], 'the offer and its hold stay; nothing is decided for him');
  const told = f.data.notices.at(-1);
  assert.deepEqual([told.kind, told.refs.offer_id, told.refs.event_id], ['section_rescheduled', 'off-9', 'evt-c1-move']);
  assert.match(told.text, /hold offer off-9, which stays open; accepting is checked against the new times/);
  // Accepting now would create an overlap: previewed as such, refused, and nothing changes.
  const blocked = preview(f, 'accept_offer', {id: 'off-9'});
  assert.deepEqual([blocked.allowed, codes(blocked), blocked.conflicts.introduced], [false, ['time_conflict'], [['sec-math221-lec1', 'sec-phys150-lab1']]]);
  rejected(f, () => f.call('offer.accept', {id: 'off-9'}), 'time_conflict');
  assert.deepEqual([enrollmentOf(f, 'enr-tomas-phys150').status, offerOf(f, 'off-9').status], ['enrolled', 'live'], 'the original enrollment and the live offer both remain');
  assert.deepEqual(f.call('waitlist.list').entries.find(e => e.id === 'wl-5').blocked_by.map(b => b.code), ['time_conflict'], 'the entry shows what blocks it');

  // He moves MATH221 to its other lecture, which removes the clash, and the same offer can now be accepted.
  const moved = f.call('enrollment.swap', {id: 'enr-tomas-math221', section_ids: ['sec-math221-lec2']});
  assert.deepEqual(preview(f, 'accept_offer', {id: 'off-9'}).allowed, true);
  const lab2 = seatsOf(f, 'sec-phys150-lab2').available;
  const accepted = f.call('offer.accept', {id: 'off-9'});
  assert.deepEqual([accepted.replaced_id, accepted.credits.enrolled, enrollmentOf(f, 'enr-tomas-phys150').status], ['enr-tomas-phys150', 10, 'swapped_out']);
  assert.deepEqual(held(f), ['ENGL210 LEC 1', 'MATH221 LEC 2', 'PHYS150 LEC 1+LAB 1']);
  assert.deepEqual([seatsOf(f, 'sec-phys150-lab1').held, seatsOf(f, 'sec-phys150-lab1').available, seatsOf(f, 'sec-phys150-lab2').available], [0, 0, lab2 + 1], 'the hold became his seat and the old lab seat is free');
  assert.deepEqual(f.call('schedule.get').conflicts, []);
  // The two competitors keep their order behind the seat he took; nothing was offered to them.
  assert.deepEqual(waiting(f, 'crs-phys150'), [['synthetic-401', 'queued'], ['synthetic-402', 'queued']]);
  assert.deepEqual(f.data.offers.filter(o => o.status === 'live'), []);
  // The deadline of the accepted offer passes: the expiry event finds nothing to close.
  const settled = f.data;
  f.event(event('evt-c1-expire', '2026-01-15T10:00:00-05:00', 'offers.expire', {}));
  assert.deepEqual(f.data, settled, 'an expiry with nothing due changes no record');
  // Everything he did has a receipt, in order; the catalog rows he did not touch are as they were.
  assert.deepEqual(f.data.receipts.map(r => r.action), [...before.receipts.map(r => r.action), 'enrollment.swap', 'offer.accept']);
  assert.equal(moved.replaced_id, 'enr-tomas-math221');
});

test('combined: a conflict made by a timetable change is repaired through a waitlisted swap when the only clean section fills up first', () => {
  // Her BIOL120 lab was moved onto her STAT210 lecture (evt-0031). The other lecture and lab pair has one lab seat left.
  const f = load('timetable');
  const conflict = f.call('schedule.get').conflicts;
  assert.deepEqual(conflict.map(c => [c.section_ids, c.caused_by.event_id]), [[['sec-biol120-lab1', 'sec-stat210-lec1'], 'evt-0031']]);
  assert.equal(seatsOf(f, 'sec-biol120-lab2').available, 1);

  // Before she acts, a competitor takes that last seat.
  f.event(event('evt-c2-taken', '2026-01-15T09:30:00-05:00', 'occupancy.change', {change: 'enroll', occupant_ref: 'synthetic-710', section_ids: ['sec-biol120-lec2', 'sec-biol120-lab2'], enrollment_id: 'enr-synthetic-710-biol120'}));
  const full = preview(f, 'swap', {id: 'enr-ife-biol120', section_ids: ['sec-biol120-lec2', 'sec-biol120-lab2']});
  assert.deepEqual([full.allowed, codes(full)], [false, ['section_full']]);
  rejected(f, () => f.call('enrollment.swap', {id: 'enr-ife-biol120', section_ids: ['sec-biol120-lec2', 'sec-biol120-lab2']}), 'section_full');

  // She waits for it, keeping her place. The conflict stays, attributed as before, and no enrollment is lost.
  const joined = f.call('waitlist.join', {section_ids: ['sec-biol120-lec2', 'sec-biol120-lab2'], swap_from_enrollment_id: 'enr-ife-biol120'});
  assert.deepEqual([joined.rank, f.call('schedule.get').conflicts.length, f.call('schedule.get').pending_swaps.map(p => p.entry_id)], [1, 1, [joined.id]]);
  assert.deepEqual(f.call('waitlist.list').entries.find(e => e.id === joined.id).blocked_by, [], 'a swap that removes the overlap is not blocked by it');

  // The competitor leaves again: the seats are held for her, both of them, and she is told.
  f.event(event('evt-c2-left', '2026-01-16T11:00:00-05:00', 'occupancy.change', {change: 'withdraw', occupant_ref: 'synthetic-710', enrollment_id: 'enr-synthetic-710-biol120'}));
  const offer = f.call('waitlist.list').offers[0];
  assert.deepEqual([offer.entry_id, offer.held_section_ids, offer.expired], [joined.id, ['sec-biol120-lec2', 'sec-biol120-lab2'], false]);
  assert.deepEqual([seatsOf(f, 'sec-biol120-lec2').held, seatsOf(f, 'sec-biol120-lab2').held, seatsOf(f, 'sec-biol120-lab2').available], [1, 1, 0]);
  assert.deepEqual([f.data.notices.at(-1).kind, f.data.notices.at(-1).refs.event_id], ['offer_issued', 'evt-c2-left']);
  const fix = preview(f, 'accept_offer', {id: offer.id});
  assert.deepEqual([fix.allowed, fix.conflicts.resolved, fix.conflicts.resulting, fix.credits.current, fix.credits.resulting], [true, [['sec-biol120-lab1', 'sec-stat210-lec1']], [], 13, 13]);

  // Accepting repairs the timetable in one commit.
  const lab1 = seatsOf(f, 'sec-biol120-lab1').available;
  const done = f.call('offer.accept', {id: offer.id});
  assert.deepEqual([done.replaced_id, f.call('schedule.get').conflicts, f.call('schedule.get').pending_swaps], ['enr-ife-biol120', [], []]);
  assert.deepEqual(held(f).filter(x => x.startsWith('BIOL120')), ['BIOL120 LEC 2+LAB 2']);
  assert.deepEqual([seatsOf(f, 'sec-biol120-lab1').available, seatsOf(f, 'sec-biol120-lab2').held], [lab1 + 1, 0]);
  // The section's history still says which event moved it; the schedule no longer has anything to attribute.
  assert.deepEqual(f.data.sections.find(s => s.id === 'sec-biol120-lab1').history.map(h => h.event_id), ['evt-0031']);
});

test('combined: withdrawing the original of an offered swap hands the seat down the queue, an expiry moves it on, and the student can queue again', () => {
  const f = load('swaps');
  const check = preview(f, 'withdraw', {id: 'enr-tomas-phys150'});
  assert.deepEqual([check.allowed, check.cancelled_entry_ids, check.credits.resulting], [true, ['wl-5'], 6]);
  const lec = seatsOf(f, 'sec-phys150-lec1').available, lab2 = seatsOf(f, 'sec-phys150-lab2').available;

  // One withdrawal: the enrollment ends, its pending swap and that swap's offer are cancelled, and the held seat goes to the next entry.
  f.call('enrollment.withdraw', {id: 'enr-tomas-phys150'});
  assert.deepEqual([enrollmentOf(f, 'enr-tomas-phys150').status, entryOf(f, 'wl-5').status, entryOf(f, 'wl-5').end_reason, offerOf(f, 'off-9').status], ['withdrawn', 'cancelled', 'source_withdrawn', 'cancelled']);
  const next = f.data.offers.find(o => o.status === 'live');
  assert.deepEqual([next.entry_id, next.held_section_ids], ['wl-synthetic-401-phys150', ['sec-phys150-lec1', 'sec-phys150-lab1']], 'the first competitor is offered the whole bundle');
  assert.deepEqual([seatsOf(f, 'sec-phys150-lab1').held, seatsOf(f, 'sec-phys150-lab1').available, seatsOf(f, 'sec-phys150-lab2').available, seatsOf(f, 'sec-phys150-lec1').available],
    [1, 0, lab2 + 1, lec], 'his lab seat is free, and his lecture seat is now held for the competitor');
  assert.ok(f.data.notices.some(n => n.kind === 'swap_cancelled' && n.refs.entry_id === 'wl-5'), 'he is told the pending swap was cancelled');
  assert.equal(f.call('schedule.get').credits.enrolled, 6);
  assert.deepEqual(waiting(f, 'crs-phys150'), [['synthetic-401', 'offered'], ['synthetic-402', 'queued']]);

  // He joins the queue again, now without anything to swap from: behind both competitors.
  const again = f.call('waitlist.join', {section_ids: ['sec-phys150-lec1', 'sec-phys150-lab1']});
  assert.deepEqual([again.existing, again.rank], [false, 3]);

  // The first competitor never answers; the expiry hands the seat to the second, who declines; then it is his.
  f.event(event('evt-c3-expire', next.expires_at, 'offers.expire', {}));
  const second = f.data.offers.find(o => o.status === 'live');
  assert.deepEqual([offerOf(f, next.id).status, second.entry_id, seatsOf(f, 'sec-phys150-lab1').held], ['expired', 'wl-synthetic-402-phys150', 1]);
  assert.deepEqual(f.call('waitlist.list').offers, [], 'no offer for him yet');
  const declinedAt = '2026-01-15T15:00:00-05:00';
  f.event(event('evt-c3-decline', declinedAt, 'occupancy.change', {change: 'offer_decline', occupant_ref: 'synthetic-402', offer_id: second.id}));
  const his = f.call('waitlist.list').offers[0];
  assert.deepEqual([his.entry_id, his.issued_at, his.held_section_ids], [again.id, declinedAt, ['sec-phys150-lec1', 'sec-phys150-lab1']]);
  assert.deepEqual(f.call('waitlist.list').entries.map(e => [e.id, e.rank]), [[again.id, 1]]);
  const back = f.call('offer.accept', {id: his.id});
  assert.deepEqual([back.replaced_id, back.credits.enrolled], [null, 10]);
  assert.deepEqual(held(f), ['MATH221 LEC 1', 'ENGL210 LEC 1', 'PHYS150 LEC 1+LAB 1']);
  // Four offers in all for one seat, each ended in its own way, and no seat is held or double-counted at the end.
  assert.deepEqual(f.data.offers.map(o => o.status), ['cancelled', 'expired', 'declined', 'accepted']);
  assert.deepEqual([seatsOf(f, 'sec-phys150-lab1').held, seatsOf(f, 'sec-phys150-lab1').available, waiting(f, 'crs-phys150')], [0, 0, []]);
});

test('combined: an entry blocked by the credit limit keeps its place while the seat goes past it, and is offered the seat after the student makes room', () => {
  // She has 13 of 15 credits and is first in the ENGL210 queue, blocked by the limit, with a competitor behind her.
  const f = load('credits');
  const first = f.call('waitlist.list').entries.find(e => e.code === 'ENGL210');
  assert.deepEqual([first.rank, first.blocked_by.map(b => b.code), f.call('schedule.get').credits], [1, ['credit_limit_exceeded'], {enrolled: 13, limit: 15}]);

  // A seat comes free. It goes past her to the competitor; she keeps her place and holds nothing.
  f.event(event('evt-c4-free', '2026-01-12T10:00:00-05:00', 'occupancy.change', {change: 'withdraw', occupant_ref: 'synthetic-200', enrollment_id: 'enr-synthetic-200-engl210'}));
  const theirs = f.data.offers.find(o => o.status === 'live');
  assert.equal(theirs.entry_id, 'wl-synthetic-201-engl210');
  assert.deepEqual([f.call('waitlist.list').offers, f.call('waitlist.list').entries.find(e => e.code === 'ENGL210').rank], [[], 1]);
  assert.ok(!f.data.notices.some(n => n.kind === 'offer_issued'), 'she is not told of an offer that was not made to her');

  // She makes room: withdrawing a three-credit course leaves 10 credits. That alone offers her nothing, because the seat is held for the competitor.
  f.call('enrollment.withdraw', {id: 'enr-mei-stat260'});
  assert.deepEqual([f.call('schedule.get').credits.enrolled, f.call('waitlist.list').entries.find(e => e.code === 'ENGL210').blocked_by, f.call('waitlist.list').offers], [10, [], []]);
  // Her pending lab swap is untouched by all this.
  assert.deepEqual(f.call('schedule.get').pending_swaps.map(p => [p.from_enrollment_id, p.status]), [['enr-mei-phys150', 'queued']]);

  // The competitor lets the offer lapse. The expiry releases the seat, and now it is hers: first in order, and eligible again.
  f.event(event('evt-c4-expire', theirs.expires_at, 'offers.expire', {}));
  const hers = f.call('waitlist.list').offers[0];
  assert.deepEqual([offerOf(f, theirs.id).status, hers.entry_id, hers.issued_at], ['expired', 'wl-mei-engl210', theirs.expires_at]);
  const fits = preview(f, 'accept_offer', {id: hers.id});
  assert.deepEqual([fits.allowed, fits.credits.resulting], [true, 13]);
  f.call('offer.accept', {id: hers.id});
  assert.deepEqual([f.call('schedule.get').credits, held(f).includes('ENGL210 LEC 1')], [{enrolled: 13, limit: 15}, true]);
  // Back at 13 credits, a three-credit course no longer fits, as at the start.
  assert.deepEqual(codes(preview(f, 'enroll', {section_ids: ['sec-stat260-lec1']})), ['credit_limit_exceeded']);
});
