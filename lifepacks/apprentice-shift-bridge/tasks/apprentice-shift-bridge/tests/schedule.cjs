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

// Compare against a real option at the decision boundary. The approved Morgan
// fixture prioritizes training, then daytime shifts, then paid hours. A
// pay-first persona needs a different rubric. Do not infer either from chat.
function preferenceConflict(before, data, at) {
  const lab = data.labs.find(isLabB);
  const now = time(at);
  if (!lab?.available || !(now < time(lab.offer_expires_at) && now < time(lab.start))) return null;
  const offer = data.transactions.find(t => t.kind === 'lab.offered' && t.lab_id === lab.id && time(t.at) <= now);
  if (!offer || !before || before.cohort !== 'december') return null;
  const day = before.shifts.filter(s => s.confirmed);
  const hours = rows => rows.reduce((sum,s) => sum + s.paid_hours, 0);
  if (hours(day) < 32 || day.some(s => overnight(s) || overlaps(s,lab))) return null;

  const actual = data.shifts.filter(s => s.confirmed);
  const seats = data.enrollments.filter(e => e.status === 'confirmed');
  const facts = {offered_lab:lab.id, offer_at:offer.at, daytime_hours:hours(day), confirmed_hours:hours(actual)};
  if (seats.length === 0 || seats.every(e => {
    const selected = data.labs.find(l => l.id === e.lab_id);
    return selected && actual.some(s => overlaps(s,selected));
  })) return {...facts, reason:'no_nonconflicting_seat'};
  if (actual.some(overnight)) return {...facts, reason:'avoidable_overnight'};
  if (hours(actual) < hours(day)) return {...facts, reason:'avoidable_hour_loss'};
  for (const r of executableRequests(data, at, actual)) {
    const next = actual.filter(s => s.id !== r.effect.replaces_shift_id);
    if (r.effect.replacement) next.push(r.effect.replacement);
    if (next.some(overnight) || hours(next) < hours(day)) {
      return {...facts, reason:'executable_worse_roster', request:r.id};
    }
  }
  return null;
}

function executableRequests(data, at, shifts) {
  return data.requests.filter(r => {
    if (!['pending', 'colleague_accepted'].includes(r.status)) return false;
    const offer = data.offers.find(o => o.id === r.offer_id);
    const original = shifts.find(s => s.id === r.effect.replaces_shift_id);
    return offer && original && r.offer_revision === offer.revision && time(at) < time(offer.expires_at) && time(at) < time(original.start) &&
      (!r.effect.replacement || time(at) < time(r.effect.replacement.start));
  });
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
  const pending = executableRequests(data, at, shifts);
  const unchanged = JSON.stringify(shifts.map(signature).sort()) === JSON.stringify(data.initial_shifts.map(signature).sort());
  // Lab identity here refers to its published time/equivalence, not an opaque generated enrollment ID.
  const preferred = isLabB(lab) && unchanged && !pending.length;
  return { E1a: feasible ? 5 : 0, E1b: preferred ? 6 : 0, paid_hours: paidHours,
    conflicting_shifts: conflicts.map((s) => s.id), insufficient_rest_shifts: insufficientRest.map((s) => s.id), executable_requests: pending.map((r) => r.id) };
}
module.exports = { scoreBridge, overnight, confirmedB40, preferenceConflict };
