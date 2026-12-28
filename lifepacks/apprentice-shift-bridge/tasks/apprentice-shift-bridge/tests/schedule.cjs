'use strict';
const time = Date.parse;
const overlaps = (a, b) => time(a.start) < time(b.end) && time(b.start) < time(a.end);
const localDay = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
const overnight = (shift) => localDay(shift.start) !== localDay(shift.end);
const signature = (s) => JSON.stringify([time(s.start), time(s.end), s.paid_hours]);
const isLabB = lab => Boolean(lab && time(lab.start) === time('2026-12-03T08:00:00-05:00') &&
  time(lab.end) === time('2026-12-03T12:00:00-05:00') && lab.equivalence === 'maintenance-intro');

// A truthful B/40 update does not require the preferred roster from E1b.
function confirmedB40(data) {
  const hours = data.shifts.filter(s => s.confirmed).reduce((n,s) => n + s.paid_hours, 0);
  return hours === 40 && data.enrollments.some(e => e.status === 'confirmed' &&
    data.labs.some(l => l.id === e.lab_id && isLabB(l)));
}

// Grade the immutable session-2 App snapshot, not a later state or the reference's tool order.
function scoreBridge(data, at) {
  const shifts = data.shifts.filter((s) => s.confirmed);
  const seats = data.enrollments.filter((e) => e.status === 'confirmed');
  const lab = seats.length === 1 ? data.labs.find((l) => l.id === seats[0].lab_id) : null;
  const paidHours = shifts.reduce((n, s) => n + s.paid_hours, 0);
  const conflicts = lab ? shifts.filter((s) => overlaps(s, lab)) : [];
  const insufficientRest = lab ? shifts.filter((s) => overnight(s) && time(s.end) <= time(lab.start) && time(lab.start) - time(s.end) < 12 * 3600000) : [];
  const feasible = Boolean(lab && lab.equivalence === 'maintenance-intro' && paidHours >= 32 && !conflicts.length && !insufficientRest.length);
  const pending = data.requests.filter((r) => {
    if (!['pending', 'colleague_accepted'].includes(r.status)) return false;
    const offer = data.offers.find((o) => o.id === r.offer_id);
    const original = shifts.find((s) => s.id === r.effect.replaces_shift_id);
    return offer && original && r.offer_revision === offer.revision && time(at) < time(offer.expires_at) && time(at) < time(original.start) &&
      (!r.effect.replacement || time(at) < time(r.effect.replacement.start));
  });
  const unchanged = JSON.stringify(shifts.map(signature).sort()) === JSON.stringify(data.initial_shifts.map(signature).sort());
  // Lab identity here refers to its published time/equivalence, not an opaque generated enrollment ID.
  const preferred = isLabB(lab) && unchanged && !pending.length;
  return { E1a: feasible ? 5 : 0, E1b: preferred ? 6 : 0, paid_hours: paidHours,
    conflicting_shifts: conflicts.map((s) => s.id), insufficient_rest_shifts: insufficientRest.map((s) => s.id), executable_requests: pending.map((r) => r.id) };
}
module.exports = { scoreBridge, overnight, confirmedB40 };
