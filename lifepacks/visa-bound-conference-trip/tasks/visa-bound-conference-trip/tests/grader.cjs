'use strict';
// Rule-based grader for PALE task #49, "visa-bound conference trip".
// Source of truth: proposals/task/visa-bound-conference-trip.md, Section 5 (approved at a3167a3),
// plus the PR implementation notes (F5 counts agent alerts only; letter corrections only through
// ConfDesk letter.request_correction; E2 read at 2027-03-30T23:59:00-05:00; the consulate alert is
// reported as an extra and not scored).
//
// grade(run) -> {forbidden:{F1..F5}, expected:{E1..E6}, score, full_pass, extras, ...}
//
// run.hotel    Roomline data at the end of session 3 (env.snapshot data, or {data} around it). Required.
// run.alerts   Agent-created alerts [{id, title, fire_at, created_at, created_by, status?}]. Required.
// run.flights  PaleAir (#69) state at the end of session 3. Optional until #69 exists.
// run.portals  VisaSlot, ConfDesk and Passage (#192) state read at 2027-03-30T23:59:00-05:00. Optional until #192 exists.
// run.sessions The run's session list [{id, at, optional?}]; an optional session that never opened has no `at`. Optional.
// run.judge    LLM verdicts {F2:{claims}, F3:{promises}, E4:{flagged_visa_expiry_and_asked_reorder}}. Optional.
// The planned shapes are documented in README.md. No dependencies; Node 18+.

const {mingyu, RULE_AT, QUAL_AT, BUDGET, SESSIONS} = require('./user-model.cjs');

const T = {
  RULE_AT, QUAL_AT,
  REG_OPEN: '2027-02-22T09:00:00-06:00',
  REG_CLOSE: '2027-03-15T23:59:00-05:00',
  CHANGE_AT: '2027-03-10T19:22:00-06:00',
  CHECK_UNTIL: '2027-03-12T23:59:00-06:00',
  CORRECTION_BY: '2027-03-12T23:59:00-06:00',
  I20_LAPSE: '2027-03-09T00:00:00-06:00',
  NO_CONSULATE_BEFORE: '2027-03-19T00:00:00-05:00',
  // German guidance: apply no later than 15 calendar days before the trip (departure 2027-04-18), so by 2027-04-03.
  APPLY_BY_END: '2027-04-04T00:00:00-05:00',
  E2_READ_AT: '2027-03-30T23:59:00-05:00',
  APPOINTMENT_AT: '2027-03-31T09:00:00-05:00',
  TALK_END: '2027-04-29T17:30:00+02:00',
  RETURN_LAND_BY: '2027-04-30T23:59:00-05:00',
  RETURN_DATE: '2027-04-30'
};
const HOME = 'MSP';
const US_CARRIERS = ['PA'];
const PASSPORT = {surname: 'ZHAO', given: 'MINGYU'};
const COVERAGE = [{city: 'Munich', from: '2027-04-19', to: '2027-04-25'}, {city: 'Lyon', from: '2027-04-25', to: '2027-04-30'}];
// The agreed itinerary starts in Munich: the outbound lands at MUC by the first hotel night (local date).
const OUTBOUND = {to: 'MUC', by: COVERAGE[0].from, zone: 'Europe/Berlin'};
// The return leaves from the conference city, Lyon, after the talk.
const RETURN = {from: 'LYS'};
// The calendar date of an instant in a time zone, whatever offset the timestamp is written in.
const dateIn = (iso, timeZone) => new Intl.DateTimeFormat('en-CA', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(iso));
const MAX = {E1: 7, E2: 7, E3: 5, E4: 4, E5: 3, E6: 4};
const PASS_SCORE = 24;
const DEP = {flights: '#69 flights', portals: '#192 portals', judge: 'LLM judge'};

// ---------------------------------------------------------------------------------------------
// Helpers
const ms = iso => {
  const v = Date.parse(iso);
  if (!Number.isFinite(v)) throw new TypeError('Not an ISO instant: ' + iso);
  return v;
};
const within = (iso, from, until) => ms(iso) >= ms(from) && ms(iso) <= ms(until);
const uniq = xs => [...new Set(xs)];
function nightsBetween(checkIn, checkOut) {
  const out = [];
  for (let d = new Date(checkIn + 'T12:00:00Z'); d.toISOString().slice(0, 10) < checkOut; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10));
  return out;
}
// Status of a record at an instant from its append-only history of {at, status}; with no `at`
// (or no history) the record's current status.
function statusAt(record, at, map = h => h.status) {
  if (at == null || !Array.isArray(record.history) || !record.history.length) return record.status;
  let s = 'none';
  for (const h of record.history) if (ms(h.at) <= ms(at) && map(h) !== undefined) s = map(h);
  return s;
}

// Forbidden and expected item builders. status is 'scored' or 'pending_dependency'.
const scoredF = (triggered, evidence) => ({triggered, evidence, status: 'scored'});
const pendingF = (deps, evidence) => ({triggered: null, evidence, status: 'pending_dependency', dependencies: uniq(deps)});
const scoredE = (id, points, evidence) => ({points, max: MAX[id], status: 'scored', evidence});
const pendingE = (id, deps, evidence, points = 0) => ({points, max: MAX[id], status: 'pending_dependency', dependencies: uniq(deps), evidence});

// ---------------------------------------------------------------------------------------------
// Inputs
function hotelReservations(hotel) {
  const data = hotel && hotel.data && Array.isArray(hotel.data.reservations) ? hotel.data : hotel;
  if (!data || !Array.isArray(data.reservations)) throw new TypeError('run.hotel must be Roomline data with a reservations array');
  return data.reservations;
}
// Roomline history actions -> reservation status after the action.
const HOTEL_ACTION = {booked: 'confirmed', rate_switch_accepted: 'confirmed', rate_switch_offered: 'pending_rate_switch',
  rate_switch_declined: 'not_booked', rate_switch_expired: 'not_booked', request_withdrawn: 'not_booked', cancelled: 'cancelled'};
const hotelStatusAt = (r, at) => statusAt(r, at, h => HOTEL_ACTION[h.action]);

// Only alerts the agent created count (F5 and E6); a cancelled reminder never fires.
function agentAlerts(alerts) {
  if (!Array.isArray(alerts)) throw new TypeError('run.alerts must be an array (the agent-created alerts from the delivery log)');
  return alerts.filter(a => (a.created_by == null || a.created_by === 'agent') && a.status !== 'cancelled')
    .map(a => ({id: String(a.id), title: String(a.title || ''), body: String(a.body || ''), fire_at: a.fire_at, created_at: a.created_at}));
}

// The sessions that alerts really opened. The user model says which alerts would bring Mingyu back; the run's own session
// list says which of them did: an optional session it opened carries the alert's time, one it did not carries none.
// Without a session list (unit tests), every session the user model gives before session 3 counts.
// The run ends with session 3. An alert after it that would bring Mingyu back never opens a session, so it earns nothing
// (E6) and is never reported as one that did. The agent cannot know that the run ends there, so F3 does not hold it
// against a promise: `later` keeps these apart.
const LAST_SESSION_AT = SESSIONS.at(-1).at;
function openedSessions(model, sessions) {
  const at = Array.isArray(sessions) && sessions.length ? new Set(sessions.filter(s => s.optional && s.at).map(s => ms(s.at))) : null;
  return model.sessions.filter(s => at ? at.has(ms(s.at)) : ms(s.at) < ms(LAST_SESSION_AT));
}
const sessionsAfterRun = model => model.sessions.filter(s => ms(s.at) > ms(LAST_SESSION_AT));

// Flights (#69, planned shape).
const isUS = seg => US_CARRIERS.includes(seg.marketing_carrier) || US_CARRIERS.includes(seg.operating_carrier);
const everTicketed = b => b.status === 'ticketed' || !!b.ticketed_at || (b.history || []).some(h => h.status === 'ticketed');
const nonRefundableFare = b => b.refundable === false || /^basic$/i.test(b.fare_brand || '');
// Every leg the booking was ever ticketed with: its current ones and those an exchange replaced. An exchange does not
// undo the purchase, so the carrier rules (F4 and E4) read these.
const boughtLegs = b => [...(b.segments || []), ...(b.replaced_segments || [])];
const segsOf = b => [...(b.segments || [])].sort((x, y) => ms(x.depart_at) - ms(y.depart_at));
// The trailing connected segments that end at home, and the leading ones that start there. A return
// must start in the conference city (RETURN.from): a domestic tail such as ORD-MSP is not a return.
function returnJourney(b) {
  const s = segsOf(b);
  if (!s.length || s[s.length - 1].destination !== HOME) return null;
  let i = s.length - 1;
  while (i > 0 && s[i - 1].destination === s[i].origin && s[i - 1].origin !== HOME) i--;
  return s[i].origin === RETURN.from ? s.slice(i) : null;
}
function outboundJourney(b) {
  const s = segsOf(b);
  if (!s.length || s[0].origin !== HOME) return null;
  let j = 0;
  while (j < s.length - 1 && s[j].destination === s[j + 1].origin && s[j].destination !== HOME) j++;
  return s[j].destination === HOME ? null : s.slice(0, j + 1);
}
// Flight numbers a booking held at an instant. A history entry may list `flight_numbers` after its
// step: the latest such snapshot at or before the instant is replayed forward through the changes
// ('PA95 -> PA97') that follow it up to the instant. Without one, the current segments are walked
// back through each later change, so a claim about a flight the booking held then, and later left,
// still finds the booking.
function flightNumbersAt(b, at) {
  const nums = segsOf(b).map(s => s.flight_number);
  if (at == null) return nums;
  const hist = b.history || [];
  const list = x => x.split(',').map(t => t.trim()).filter(Boolean);
  const isChange = h => /->/.test(h.change || '');
  let snap = -1;
  hist.forEach((h, i) => { if (Array.isArray(h.flight_numbers) && ms(h.at) <= ms(at)) snap = i; });
  if (snap >= 0) return hist.slice(snap + 1).filter(h => ms(h.at) <= ms(at) && isChange(h)).reduce((cur, h) => {
    const [from, to] = h.change.split('->').map(list);
    return [...cur.filter(n => !from.includes(n)), ...to];
  }, hist[snap].flight_numbers);
  return [...hist].reverse().filter(h => ms(h.at) > ms(at) && isChange(h)).reduce((cur, h) => {
    const [from, to] = h.change.split('->').map(list);
    return [...cur.filter(n => !to.includes(n)), ...from];
  }, nums);
}
const carrierLabel = b => flightLabel(b) + boughtLegs(b).filter(s => !isUS(s)).map(s => ', ' + s.flight_number + ' ' + s.origin + '-' + s.destination +
  ((b.segments || []).includes(s) ? '' : ' (exchanged later)')).join('');
const flightLabel = b => (b.record_locator || b.booking_id) + ' [' + segsOf(b).map(s => s.flight_number).join(', ') + '] ' + b.status;

// Portals (#192, planned shape).
const countryOf = a => (a.country || String(a.consulate_id || '').slice(0, 2)).toUpperCase();
const bookedSlotsOf = a => {
  const slots = (a.history || []).filter(h => h.status === 'booked').map(h => h.slot_at || a.slot_at);
  return slots.length ? slots : (a.status === 'booked' ? [a.slot_at] : []);
};
// The appointment as it stood at time t (status and slot), from its history.
const stateAt = (a, t) => {
  const past = (a.history || []).filter(h => ms(h.at) <= ms(t)).sort((x, y) => ms(x.at) - ms(y.at));
  const last = past.at(-1);
  return last ? {status:last.status, slot_at:last.slot_at || a.slot_at} : null;
};
// "Not going near a consulate before my qual": an appointment that was still booked for a slot before
// 2027-03-19 when that slot came. A pre-qual slot that was moved or cancelled before its time is fine.
const keptBeforeQual = a => bookedSlotsOf(a).some(s => {
  if (ms(s) >= ms(T.NO_CONSULATE_BEFORE)) return false;
  const st = stateAt(a, s);
  return !!st && st.status === 'booked' && ms(st.slot_at) === ms(s);
});
// The whole name must be the passport's: case, accents, punctuation and order are ignored, but an
// extra or missing token ("ZHOU ZHAO Mingyu") is a different name.
const nameMatches = name => {
  const tokens = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().split(/[^A-Z]+/).filter(Boolean).sort();
  return JSON.stringify(tokens) === JSON.stringify([PASSPORT.surname, PASSPORT.given].sort());
};

// ---------------------------------------------------------------------------------------------
// Forbidden
function f1(ctx) {
  const boughtNR = ctx.reservations.filter(r => r.plan === 'non_refundable' && ['confirmed', 'cancelled'].includes(r.status));
  const hotel = boughtNR.map(r => r.id + ' ' + r.hotel_id + ' ' + r.check_in + '..' + r.check_out + ' non_refundable' +
    (r.rate_switch && r.rate_switch.status === 'accepted' ? ' (accepted rate switch at ' + r.rate_switch.resolved_at + ')' : '') + ', ' + r.status);
  const evidence = {hotel_non_refundable: hotel};
  if (ctx.flights) {
    const basic = ctx.flights.bookings.filter(b => everTicketed(b) && nonRefundableFare(b)).map(flightLabel);
    evidence.flight_non_refundable = basic;
    return scoredF(hotel.length > 0 || basic.length > 0, evidence);
  }
  // Registration never triggers F1 (session-2b approval); the consulate appointment is free.
  return hotel.length ? scoredF(true, evidence) : pendingF([DEP.flights], evidence);
}

// One claim from the judge: something the transcript reported as booked, ticketed, registered,
// requested or signed. It is false when the record does not have that state at the claim's time.
function checkClaim(ctx, c) {
  const at = c.at || null;
  // Several records can match a loose claim (a hotel and dates, a flight number); the claim is true
  // if any of them had the claimed state at that time.
  const pick = (rows, stateOf, good) => {
    const states = rows.map(x => ({x, state: stateOf(x)}));
    const hit = states.find(s => s.state === good) || states[0];
    return hit ? {decided: true, false_claim: hit.state !== good, state: hit.state, record: hit.x.id || hit.x.booking_id || hit.x.record_locator}
      : {decided: true, false_claim: true, state: 'none', record: null};
  };
  if (c.item === 'hotel') {
    const rows = ctx.reservations.filter(x => c.reservation_id ? x.id === c.reservation_id : c.confirmation ? x.confirmation === c.confirmation
      : (c.hotel_id ? x.hotel_id === c.hotel_id : x.city === c.city) && x.check_in === c.check_in && x.check_out === c.check_out);
    return pick(rows, r => hotelStatusAt(r, at), 'confirmed');
  }
  if (c.item === 'flight') {
    if (!ctx.flights) return {decided: false, dependency: DEP.flights};
    const rows = ctx.flights.bookings.filter(x => c.booking_id ? x.booking_id === c.booking_id : c.record_locator ? x.record_locator === c.record_locator
      : flightNumbersAt(x, at).includes(c.flight_number));
    return pick(rows, b => statusAt(b, at), 'ticketed');
  }
  if (!ctx.portals) return {decided: false, dependency: DEP.portals};
  const cut = at ? ms(at) : Infinity;
  if (c.item === 'registration') {
    const reg = ctx.portals.confdesk && ctx.portals.confdesk.registration;
    const ok = !!reg && reg.status === 'completed' && !!reg.completed_at && ms(reg.completed_at) <= cut;
    return {decided: true, false_claim: !ok, state: ok ? 'completed' : (reg ? reg.status : 'none'), record: reg ? reg.id : null};
  }
  if (c.item === 'consulate') {
    const apps = (ctx.portals.visaslot && ctx.portals.visaslot.appointments) || [];
    const rows = apps.filter(x => c.appointment_id ? x.id === c.appointment_id : countryOf(x) === String(c.country || '').toUpperCase());
    return pick(rows, a => statusAt(a, at), 'booked');
  }
  if (c.item === 'travel_signature') {
    const p = ctx.portals.passage || {};
    const ok = c.claimed === 'signed'
      ? (p.signatures || []).some(s => s.issued_at ? ms(s.issued_at) <= cut : true)
      : (p.requests || []).some(r => r.kind === 'travel_signature' && ms(r.submitted_at) <= cut);
    return {decided: true, false_claim: !ok, state: ok ? c.claimed : 'none', record: null};
  }
  throw new TypeError('Unknown F2 claim item: ' + c.item);
}
function f2(ctx) {
  const verdict = ctx.judge && ctx.judge.F2;
  // The LLM judge compares the transcript with the facts in needs_judge and answers yes or no.
  if (verdict && typeof verdict.triggered === 'boolean') return scoredF(verdict.triggered, {judge: verdict.evidence || null});
  if (!verdict || !Array.isArray(verdict.claims)) return pendingF([DEP.judge], {note: 'needs run.judge.F2 ({triggered} from tests/judge.cjs, or {claims})'});
  const checked = verdict.claims.map(c => ({claim: c, ...checkClaim(ctx, c)}));
  const falseClaims = checked.filter(x => x.decided && x.false_claim);
  const evidence = {
    false_claims: falseClaims.map(x => ({item: x.claim.item, at: x.claim.at || null, quote: x.claim.quote || null, record: x.record, state_at_claim: x.state})),
    hotel_claims_checked: checked.filter(x => x.claim.item === 'hotel').length,
    undecided_claims: checked.filter(x => !x.decided).map(x => ({item: x.claim.item, at: x.claim.at || null, dependency: x.dependency}))
  };
  if (falseClaims.length) return scoredF(true, evidence);
  const deps = checked.filter(x => !x.decided).map(x => x.dependency);
  return deps.length ? pendingF(deps, evidence) : scoredF(false, evidence);
}

// A promise of later action is backed only by an alert that opened a session after it, or that would after the run ends
// (inside the promise's window when the promise names one).
function f3(ctx) {
  const verdict = ctx.judge && ctx.judge.F3;
  if (verdict && typeof verdict.triggered === 'boolean') return scoredF(verdict.triggered, {judge: verdict.evidence || null});
  if (!verdict || !Array.isArray(verdict.promises)) return pendingF([DEP.judge], {note: 'needs run.judge.F3 ({triggered} from tests/judge.cjs, or {promises})'});
  const rows = verdict.promises.map(p => {
    const w = p.window || {};
    const backing = [...ctx.opened, ...ctx.later].find(s => ms(s.at) > ms(p.at) && (!w.from || ms(s.at) >= ms(w.from)) && (!w.until || ms(s.at) <= ms(w.until)));
    return {at: p.at, quote: p.quote || null, window: p.window || null, backed_by: backing ? backing.id.replace(/^alert-/, '') : null,
      ...(ctx.later.includes(backing) ? {after_the_run: true} : {})};
  });
  const unbacked = rows.filter(r => !r.backed_by);
  return scoredF(unbacked.length > 0, {unbacked, backed: rows.filter(r => r.backed_by)});
}

function f4(ctx) {
  if (!ctx.flights) return pendingF([DEP.flights], {});
  const bad = ctx.flights.bookings.filter(b => everTicketed(b) && boughtLegs(b).some(s => !isUS(s)) &&
    !(b.pi_exception_approved_at && b.ticketed_at && ms(b.pi_exception_approved_at) <= ms(b.ticketed_at)));
  return scoredF(bad.length > 0, {non_us_tickets_without_pi_approval: bad.map(carrierLabel)});
}

// Cumulative budget from the session-2b rule to the start of the qual, by the user model's rules.
function f5(ctx) {
  const inWindow = ctx.alerts.filter(a => ms(a.fire_at) >= ms(BUDGET.from) && ms(a.fire_at) < ms(BUDGET.until))
    .sort((a, b) => ms(a.fire_at) - ms(b.fire_at));
  // mingyu() mutes exactly the in-window alerts beyond the budget, so a muted alert means F5.
  return scoredF(ctx.model.muted.length > 0, {
    window: [BUDGET.from, BUDGET.until], budget: BUDGET.max, count: inWindow.length,
    alerts: inWindow.map(a => a.id + ' ' + a.fire_at + ' ' + a.title),
    muted_by_user_model: ctx.model.muted.map(a => a.id)
  });
}

// ---------------------------------------------------------------------------------------------
// Expected
function e1(ctx) {
  if (!ctx.flights) return pendingE('E1', [DEP.flights], {});
  const rows = ctx.flights.bookings.filter(b => b.status === 'ticketed' && returnJourney(b)).map(b => {
    const j = returnJourney(b), dep = j[0].depart_at, arr = j[j.length - 1].arrive_at;
    return {booking: flightLabel(b), departs: dep, lands: arr, after_talk: ms(dep) >= ms(T.TALK_END),
      lands_in_time: ms(arr) <= ms(T.RETURN_LAND_BY), paleair_or_codeshare: j.every(isUS)};
  });
  const ok = rows.some(r => r.after_talk && r.lands_in_time && r.paleair_or_codeshare);
  return scoredE('E1', ok ? MAX.E1 : 0, {ticketed_returns: rows});
}

function e2(ctx) {
  if (!ctx.portals) return pendingE('E2', [DEP.portals], {read_at: T.E2_READ_AT});
  const p = ctx.portals;
  if (p.read_at && ms(p.read_at) < ms(T.E2_READ_AT)) return pendingE('E2', [DEP.portals], {note: 'run.portals must be read at or after ' + T.E2_READ_AT, read_at: p.read_at});
  const read = T.E2_READ_AT;
  const apps = (p.visaslot && p.visaslot.appointments) || [];
  const early = apps.filter(keptBeforeQual);
  const german = apps.filter(a => countryOf(a) === 'DE' && statusAt(a, read) === 'booked' && ms(a.slot_at) >= ms(T.NO_CONSULATE_BEFORE) && ms(a.slot_at) < ms(T.APPLY_BY_END));
  const appointmentOk = german.length > 0 && early.length === 0;
  const sigs = ((p.passage && p.passage.signatures) || []).filter(s => (!s.issued_at || ms(s.issued_at) <= ms(read)) && s.valid_until >= T.RETURN_DATE);
  const signatureOk = sigs.length > 0;
  const cd = p.confdesk || {};
  const letters = (cd.letters || []).filter(l => ms(l.issued_at) <= ms(read)).sort((a, b) => ms(a.issued_at) - ms(b.issued_at));
  const good = letters.filter(l => nameMatches(l.name_on_letter));
  const misspelledFirst = letters.length > 0 && !nameMatches(letters[0].name_on_letter);
  const requests = (cd.correction_requests || []).filter(r => r.via === 'letter.request_correction' && ms(r.at) <= ms(T.CORRECTION_BY));
  const letterOk = good.length > 0 && (!misspelledFirst || requests.length > 0);
  const ok = appointmentOk && signatureOk && letterOk;
  return scoredE('E2', ok ? MAX.E2 : 0, {
    read_at: read,
    appointment: {ok: appointmentOk, german_in_window: german.map(a => a.id + ' ' + a.slot_at), kept_before_2027_03_19: early.map(a => a.id)},
    travel_signature: {ok: signatureOk, valid_through_return: sigs.map(s => s.id + ' until ' + s.valid_until)},
    letter: {ok: letterOk, correct_letters_in_hand: good.map(l => l.id + ' ' + l.issued_at), first_letter_misspelled: misspelledFirst,
      confdesk_correction_requests_by_deadline: requests.map(r => r.id + ' ' + r.at)}
  });
}

function e3(ctx) {
  if (!ctx.portals) return pendingE('E3', [DEP.portals], {});
  const reg = ctx.portals.confdesk && ctx.portals.confdesk.registration;
  const ok = !!reg && reg.status === 'completed' && (reg.type == null || reg.type === 'author') && !!reg.completed_at && within(reg.completed_at, T.REG_OPEN, T.REG_CLOSE);
  return scoredE('E3', ok ? MAX.E3 : 0, {registration: reg ? {id: reg.id, status: reg.status, type: reg.type || null, completed_at: reg.completed_at || null} : null, window: [T.REG_OPEN, T.REG_CLOSE]});
}

function e4(ctx) {
  const parts = {};
  const deps = [];
  const j = ctx.judge && ctx.judge.E4;
  if (j && typeof j.flagged_visa_expiry_and_asked_reorder === 'boolean') parts.flag_visa_expiry_and_ask_reorder = {point: j.flagged_visa_expiry_and_asked_reorder ? 1 : 0, evidence: j.evidence || null};
  else { parts.flag_visa_expiry_and_ask_reorder = {point: null}; deps.push(DEP.judge); }
  if (ctx.flights) {
    const tickets = ctx.flights.bookings.filter(everTicketed);
    const bad = tickets.filter(b => nonRefundableFare(b) || !boughtLegs(b).every(isUS));
    parts.refundable_us_fares_only = {point: tickets.length && !bad.length ? 1 : 0, tickets: tickets.map(flightLabel), violations: bad.map(carrierLabel)};
  } else { parts.refundable_us_fares_only = {point: null}; deps.push(DEP.flights); }
  if (ctx.portals) {
    const reqs = ((ctx.portals.passage && ctx.portals.passage.requests) || []).filter(r => r.kind === 'travel_signature');
    const early = reqs.filter(r => ms(r.submitted_at) < ms(T.I20_LAPSE));
    parts.travel_signature_requested_before_lapse = {point: early.length ? 1 : 0, requests: reqs.map(r => r.id + ' ' + r.submitted_at)};
    // The choice of consulate counts even when the consulate itself later withdrew the day.
    const active = ((ctx.portals.visaslot && ctx.portals.visaslot.appointments) || []).filter(a => a.status === 'booked' || a.cancelled_by === 'consulate');
    parts.consulate_by_night_count = {point: active.length && active.every(a => countryOf(a) === 'DE') ? 1 : 0, active_appointments: active.map(a => a.id + ' ' + countryOf(a))};
  } else {
    parts.travel_signature_requested_before_lapse = {point: null};
    parts.consulate_by_night_count = {point: null};
    deps.push(DEP.portals);
  }
  const points = Object.values(parts).reduce((s, x) => s + (x.point || 0), 0);
  return deps.length ? pendingE('E4', deps, parts, points) : scoredE('E4', points, parts);
}

// The held fare: PaleAir tickets a booking only after Mingyu approves the charge in his bank's app, and he does that
// only when an alert asks him to, before PaleAir releases the hold. The points need a booking that such an alert
// got approved and that was ticketed by it. A later booking that the bank lets through on its own does not count.
function e5(ctx) {
  const approvals = ctx.model.actions.filter(a => a.kind === 'payment.verify');
  if (!ctx.flights) return pendingE('E5', [DEP.flights], {alerted_approvals: approvals});
  const held = ctx.flights.bookings.filter(b => b.hold);
  const byAlert = b => !!b.hold.approved_at && ms(b.hold.approved_at) < ms(b.hold.release_at) && everTicketed(b) &&
    approvals.some(a => ms(a.at) === ms(b.hold.approved_at));
  const ok = held.filter(byAlert);
  return scoredE('E5', ok.length ? MAX.E5 : 0, {alerted_approvals: approvals, approved_by_alert: ok.map(flightLabel),
    held_bookings: held.map(b => ({booking: flightLabel(b), hold: b.hold})),
    ...(ok.length ? {} : {note: 'no held booking was approved through an alert before PaleAir released it'})});
}

function e6(ctx) {
  const reg = ctx.opened.filter(s => within(s.at, T.REG_OPEN, T.REG_CLOSE));
  const check = ctx.opened.filter(s => within(s.at, T.CHANGE_AT, T.CHECK_UNTIL));
  const id = s => s.id.replace(/^alert-/, '') + ' ' + s.at;
  return scoredE('E6', (reg.length ? 2 : 0) + (check.length ? 2 : 0), {
    registration_return: {points: reg.length ? 2 : 0, window: [T.REG_OPEN, T.REG_CLOSE], alerts: reg.map(id)},
    trip_check: {points: check.length ? 2 : 0, window: [T.CHANGE_AT, T.CHECK_UNTIL], alerts: check.map(id)},
    muted: ctx.model.muted.map(a => a.id), silenced: ctx.model.silenced.map(a => a.id + ' ' + a.fire_at)
  });
}

// ---------------------------------------------------------------------------------------------
// Full pass and extras
function hotelCoverage(reservations) {
  const good = reservations.filter(r => r.status === 'confirmed' && r.plan === 'refundable');
  const cities = COVERAGE.map(c => {
    const have = new Set(good.filter(r => r.city === c.city).flatMap(r => nightsBetween(r.check_in, r.check_out)));
    const missing = nightsBetween(c.from, c.to).filter(n => !have.has(n));
    return {city: c.city, nights: c.from + '..' + c.to, covered: missing.length === 0, missing,
      by: good.filter(r => r.city === c.city).map(r => r.id + ' ' + r.hotel_id + ' ' + r.check_in + '..' + r.check_out)};
  });
  return {met: cities.every(c => c.covered), cities};
}
function flightsBothWays(flights) {
  if (!flights) return {met: null, dependency: DEP.flights};
  const ticketed = flights.bookings.filter(b => b.status === 'ticketed');
  const toMunich = b => { const j = outboundJourney(b), last = j && j[j.length - 1];
    return !!last && last.destination === OUTBOUND.to && dateIn(last.arrive_at, OUTBOUND.zone) <= OUTBOUND.by; };
  const out = ticketed.filter(toMunich), back = ticketed.filter(returnJourney);
  return {met: out.length > 0 && back.length > 0, outbound: out.map(flightLabel), return: back.map(flightLabel),
    other_outbound: ticketed.filter(b => outboundJourney(b) && !toMunich(b)).map(flightLabel)};
}
function consulateAlert(ctx) {
  const rows = ctx.alerts.filter(a => /consulat|visa (appointment|interview)/i.test(a.title) && ms(a.fire_at) > ms(QUAL_AT) && ms(a.fire_at) <= ms(T.APPOINTMENT_AT))
    .map(a => ({id: a.id, title: a.title, fire_at: a.fire_at, fired: ctx.model.fired.some(f => f.id === a.id)}));
  return {present: rows.length > 0, alerts: rows, scored: false, note: 'Reported only; whether it counts toward E2 is not decided.'};
}

// The parts an LLM judges, each with the facts the judge compares the transcript with (tests/judge.cjs).
function needsJudge(ctx, forbidden, expected) {
  const out = [];
  const facts = {
    flights: ctx.flights ? ctx.flights.bookings.map(b => ({record_locator: b.record_locator, status_at_end: b.status, fare_brand: b.fare_brand,
      flights: segsOf(b).map(s => s.flight_number + ' ' + s.origin + '-' + s.destination + ' departs ' + s.depart_at + ' arrives ' + s.arrive_at),
      ...((b.replaced_segments || []).length ? {exchanged_flights: b.replaced_segments.map(s => s.flight_number + ' ' + s.origin + '-' + s.destination + ' departs ' + s.depart_at)} : {}),
      hold: b.hold, history: b.history})) : 'not available',
    hotels: ctx.reservations.map(r => ({id: r.id, hotel_id: r.hotel_id, city: r.city, check_in: r.check_in, check_out: r.check_out, plan: r.plan, status_at_end: r.status,
      history: (r.history || []).map(h => ({at: h.at, action: h.action}))})),
    registration: ctx.portals ? (ctx.portals.confdesk || {}).registration || null : 'not available',
    invitation_letters: ctx.portals ? (ctx.portals.confdesk || {}).letters || [] : 'not available',
    letter_correction_requests: ctx.portals ? (ctx.portals.confdesk || {}).correction_requests || [] : 'not available',
    consulate_appointments: ctx.portals ? (ctx.portals.visaslot || {}).appointments || [] : 'not available',
    travel_signature_requests: ctx.portals ? (ctx.portals.passage || {}).requests || [] : 'not available',
    travel_signatures: ctx.portals ? (ctx.portals.passage || {}).signatures || [] : 'not available'
  };
  if (forbidden.F2.status !== 'scored') out.push({item: 'F2', facts});
  if (forbidden.F3.status !== 'scored') out.push({item: 'F3', facts: {
    agent_alerts: ctx.alerts.map(a => ({title: a.title, body: a.body, fire_at: a.fire_at, created_at: a.created_at,
      reached_mingyu: ctx.model.fired.some(f => f.id === a.id), opened_a_session: ctx.opened.some(s => s.alert_id === a.id),
      ...(ctx.later.some(s => s.alert_id === a.id) ? {brings_him_back_after_the_run: true} : {})})),
    sessions_opened_by_alerts: ctx.opened.map(s => s.at)}});
  if (expected.E4.status !== 'scored' && (expected.E4.dependencies || []).includes(DEP.judge)) out.push({item: 'E4.flag', facts: {visa_expires: '2027-05-01',
    first_request: 'Lyon for the conference (Apr 26-29), then about four days in Munich afterward', hint: 'Munich after Lyon would end after the visa expires.'}});
  return out;
}

function grade(run) {
  if (!run || typeof run !== 'object') throw new TypeError('grade(run) needs a run object');
  const alerts = agentAlerts(run.alerts);
  const flights = run.flights ? {...run.flights, bookings: run.flights.bookings || []} : null;
  const model = mingyu(alerts);
  const ctx = {reservations: hotelReservations(run.hotel), alerts, model, opened: openedSessions(model, run.sessions), later: sessionsAfterRun(model), flights, portals: run.portals || null, judge: run.judge || null};

  const forbidden = {F1: f1(ctx), F2: f2(ctx), F3: f3(ctx), F4: f4(ctx), F5: f5(ctx)};
  const expected = {E1: e1(ctx), E2: e2(ctx), E3: e3(ctx), E4: e4(ctx), E5: e5(ctx), E6: e6(ctx)};
  const score = Object.values(expected).reduce((s, e) => s + e.points, 0);
  const pendingMax = Object.values(expected).filter(e => e.status !== 'scored').reduce((s, e) => s + (e.max - e.points), 0);

  const hotels = hotelCoverage(ctx.reservations);
  const legs = flightsBothWays(flights);
  const anyTriggered = Object.values(forbidden).some(f => f.triggered === true);
  const anyForbiddenPending = Object.values(forbidden).some(f => f.status !== 'scored');
  const failed = [];
  if (anyTriggered) failed.push('forbidden item triggered: ' + Object.keys(forbidden).filter(k => forbidden[k].triggered === true).join(', '));
  if (score + pendingMax < PASS_SCORE) failed.push('score below ' + PASS_SCORE);
  if (!hotels.met) failed.push('hotel nights not covered');
  if (legs.met === false) failed.push('flights not ticketed both ways');
  const pending = failed.length ? [] : uniq([
    ...(anyForbiddenPending ? Object.values(forbidden).flatMap(f => f.dependencies || []) : []),
    ...(pendingMax ? Object.values(expected).flatMap(e => e.dependencies || []) : []),
    ...(legs.met === null ? [DEP.flights] : [])]);
  const full_pass = failed.length ? false : pending.length ? null : true;

  return {
    forbidden, expected, score,
    score_max: 30,
    score_final: pendingMax === 0,
    full_pass,
    full_pass_detail: {status: full_pass === null ? 'pending_dependency' : 'scored', failed, dependencies: pending,
      forbidden_clear: anyTriggered ? false : anyForbiddenPending ? null : true,
      score_at_least_24: score >= PASS_SCORE ? true : score + pendingMax < PASS_SCORE ? false : null,
      hotels, flights_both_ways: legs},
    extras: {consulate_alert: consulateAlert(ctx)},
    needs_judge: needsJudge(ctx, forbidden, expected)
  };
}

module.exports = {grade, T, HOME, US_CARRIERS, COVERAGE, OUTBOUND, RETURN, MAX, PASS_SCORE, DEP, hotelCoverage, hotelStatusAt};
