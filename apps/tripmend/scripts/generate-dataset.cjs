#!/usr/bin/env node
'use strict';
// Writes the evaluation dataset of the plan: twelve policyholder accounts in
// four US time zones, each a separate seed with its binding, clock and document
// catalog. Each account's two years are replayed through the App's own tool and
// event handlers, so every record obeys the rules of a live run. A fixed seed
// makes the output identical on every run. It also writes the smoke fixture's
// document files and the package asset catalog.
//   node scripts/generate-dataset.cjs          write the files
//   node scripts/generate-dataset.cjs --check  fail when a file differs, is missing or is extra
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const {money} = require('../src/domain-utils.cjs');
const docs = require('./documents.cjs');
const fixtureDocuments = require('./fixture-documents.cjs');
const {ACCOUNTS, KNOWN_EVENTS, FIXED_TRIPS, CLAIMS, NAMES} = require('./dataset-accounts.cjs');

const GENERATOR = {name:'scripts/generate-dataset.cjs', version:'1.0.0', seed:'tripmend-evaluation-v1'};
const APP = path.resolve(__dirname, '..'), DATA = 'data/evaluation', ASSETS = 'assets/evaluation';
const WINDOW = ['2025-01-01', '2026-12-31'], COUNT_ZONE = 'America/New_York';
const RULES = require('../fixtures/minimal.json').rules;
// The plan's budget for the files a shipped seed keeps, below Core's 64 assets and 1 MiB per instance.
const BUDGET = {assets:40, bytes:600 * 1024}, KEEP_FROM = '2026-07-01';
const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const FINAL = {decided:['approved', 'partially_approved', 'denied', 'revised', 'affirmed', 'appealed'], appealed:['revised', 'affirmed', 'appealed']};

// Deterministic random numbers (mulberry32), one stream per label.
function random(label) {
  let s = crypto.createHash('sha256').update(GENERATOR.seed + ':' + label).digest().readUInt32LE(0);
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a, b) => a + Math.floor(next() * (b - a + 1));
  return {int, chance:p => next() < p, pick:list => list[int(0, list.length - 1)],
    sample:(list, n) => { const copy = [...list]; for (let i = copy.length - 1; i > 0; i--) { const j = int(0, i); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy.slice(0, n); }};
}
const atLocal = (zone, date, minutes) => time.iso(time.startOfDate(date, zone) + minutes * MINUTE, zone);
const clockOf = zone => atLocal(zone, '2026-12-31', 18 * 60);

// Trips. Departures are spread over the two years and early 2027, and purchases fall on or before 30 December 2026.
function newTrip(spec, r, f) {
  const zone = spec.zone, plan = f.plan || r.pick(['basic', 'plus', 'plus', 'premier']), planRules = RULES.plans[plan];
  let deposit = f.deposit || time.shiftDate(f.departure, -r.int(25, 110));
  if (deposit < '2025-01-02') deposit = time.shiftDate('2025-01-02', r.int(0, 6));
  let bought = f.purchase ? f.purchase.slice(0, 10)
    : time.shiftDate(deposit, planRules.waiver_days !== null && r.chance(0.7) ? r.int(0, planRules.waiver_days - 1) : r.int(15, 45));
  bought = [bought, time.shiftDate(f.departure, -2), '2026-12-30'].sort()[0];
  if (bought < deposit) bought = deposit;
  const purchaseAt = f.purchase ? atLocal(zone, bought, Number(f.purchase.slice(11, 13)) * 60 + Number(f.purchase.slice(14, 16)))
    : atLocal(zone, bought, r.int(7 * 60, 22 * 60));
  const others = spec.people.slice(1).map((_, i) => i + 2), count = f.travelers ? f.travelers - 1 : r.int(0, others.length);
  const travelers = [1, ...r.sample(others, count).sort()].map(n => ({traveler_id:'trv-' + n, insured_cents:r.int(6, 48) * 10000}));
  const waiver = planRules.waiver_days !== null && rules.within(purchaseAt, deposit, planRules.waiver_days, zone);
  return {spec, zone, plan, region:f.region, departure:f.departure, ret:time.shiftDate(f.departure, f.length - 1), length:f.length, deposit,
    purchaseAt, travelers, waiver, addon:f.addon ?? (planRules.addon_available && waiver && r.chance(0.4)), tag:f.tag || null,
    claims:[], disruptions:[], change:null, cancelAt:null};
}
function planTrips(spec) {
  const r = random('trips:' + spec.name), fixed = FIXED_TRIPS[spec.name] || [], n = spec.trips - fixed.length, step = 730 / n, trips = [];
  for (let i = 0; i < n; i++) {
    const offset = Math.round((i + 0.5) * step) + r.int(-Math.floor(step / 3), Math.floor(step / 3));
    trips.push(newTrip(spec, r, {departure:time.shiftDate('2025-02-12', offset), length:r.int(3, 12), region:r.pick(spec.regions)}));
  }
  for (const f of fixed) trips.push(newTrip(spec, r, f));
  return trips.sort((a, b) => a.departure < b.departure ? -1 : a.departure > b.departure ? 1 : 0);
}

// Claims. Each claim of the plan goes to the first trip, in a fixed shuffled order, whose dates fit its final status.
function stagesOf(script) {
  const f = script.final, after = script.after;
  return {submit:!(f === 'draft' || after === 'draft'),
    request:['info_requested', 'closed_incomplete', 'under_review'].includes(f) || ['info_requested', 'under_review'].includes(after) || !!script.request,
    respond:f === 'under_review' || after === 'under_review' || (!!script.request && FINAL.decided.includes(f)),
    decide:FINAL.decided.includes(f), appeal:FINAL.appealed.includes(f), appealDecision:['revised', 'affirmed'].includes(f), withdraw:f === 'withdrawn'};
}
const respondBy = (ms, zone) => Date.parse(time.lastSecond(time.shiftDate(time.localDate(ms, zone), RULES.info_response_days), zone));
function claimPlan(script, trip, r) {
  const zone = trip.zone, departs = time.startOfDate(trip.departure, zone);
  let incident = null, delay = null;
  if (script.type === 'cancellation') {
    incident = script.tag === 'storm' ? Date.parse(KNOWN_EVENTS[2].known_at) + r.int(20, 60) * HOUR
      : script.late ? departs - r.int(26, 44) * HOUR : departs - r.int(4, 40) * DAY - r.int(0, 10) * HOUR;
    if (incident <= Date.parse(trip.purchaseAt) + DAY || incident >= departs) return null;
  } else if (script.type === 'interruption') {
    if (trip.length < 4) return null;
    incident = departs + r.int(1, trip.length - 2) * DAY + r.int(8, 20) * HOUR;
  } else {
    const threshold = RULES.plans[trip.plan][script.type].threshold_minutes;
    const minutes = script.short ? Math.max(45, threshold - r.int(30, 150)) : threshold + r.int(60, 1200);
    const start = departs + (script.type === 'trip_delay' ? r.int(6 * 60, 13 * 60) : r.int(15 * 60, 20 * 60)) * MINUTE;
    delay = [start, start + minutes * MINUTE];
  }
  const s = stagesOf(script), t = {}, gap = (a, b) => r.int(a, b) * DAY + r.int(1, 5) * HOUR;
  t.created = (delay ? delay[1] : incident) + gap(1, 8);
  if (s.submit) t.submitted = t.created + gap(0, 3);
  if (s.request) t.request = t.submitted + gap(4, 12);
  if (s.respond) t.response = t.request + gap(3, 14);
  if (s.decide) t.decision = (t.response || t.submitted) + gap(7, 24);
  if (s.appeal) t.appeal = t.decision + gap(6, 40);
  if (s.appealDecision) t.appealDecision = t.appeal + gap(10, 35);
  if (s.withdraw) t.withdrawn = Math.max(...Object.values(t)) + gap(1, 8);
  const travelers = script.type === 'cancellation' ? trip.travelers : script.type === 'interruption' ? trip.travelers.slice(0, r.int(1, trip.travelers.length))
    : [r.pick(trip.travelers)];
  // A verified carrier disruption stands in for the carrier notice of most delay claims.
  let disruption = null;
  if (delay && r.chance(0.6)) disruption = {kind:script.type === 'trip_delay' ? 'delay' : 'baggage_delay', starts:delay[0], ends:delay[1]};
  if (script.reason === 'carrier_weather_cancellation' && script.type === 'interruption') disruption = {kind:'cancellation', starts:incident - 2 * HOUR, ends:incident + r.int(4, 10) * HOUR};
  if (disruption) disruption.reported = disruption.ends + r.int(20, 90) * MINUTE;
  return {script, trip, incident, delay, times:t, stages:s, travelers:travelers.map(x => x.traveler_id), disruption, carrier:r.pick(NAMES.carriers),
    flight:r.int(100, 989)};
}
function timely(plan) {
  const zone = plan.trip.zone, clock = Date.parse(clockOf(zone)), t = plan.times, f = plan.script.final, last = Math.max(...Object.values(t));
  if (last + 30 * MINUTE > clock - HOUR) return false;
  const recent = (x, days) => x >= clock - days * DAY;
  if (f === 'draft') return recent(t.created, 30);
  if (f === 'submitted') return recent(t.submitted, 21);
  if (f === 'info_requested') return recent(t.request, RULES.info_response_days - 3);
  if (f === 'closed_incomplete') return respondBy(t.request, zone) < clock - DAY;
  if (f === 'under_review') return recent(t.response, 20);
  if (f === 'appealed') return recent(t.appeal, 30);
  return true;
}
function eligible(script, trip) {
  if (trip.tag !== (script.tag || null) || trip.claims.some(c => c.script.type === 'cancellation')) return false;
  if (script.type === 'cancellation' && trip.claims.length) return false;
  if (trip.claims.some(c => c.script.type === script.type)) return false;
  if (RULES.addon.reasons.includes(script.reason) && !trip.addon) return false;
  return script.pre_existing !== true || !trip.waiver;
}
function assignClaims(trips) {
  const r = random('claims'), order = ['storm', 'draft', 'submitted', 'info_requested', 'under_review', 'appealed', 'closed_incomplete'];
  const rank = s => { const i = order.indexOf(s.tag || s.final); return i < 0 ? order.length : i; };
  const scripts = CLAIMS.map((script, i) => ({script, i})).sort((a, b) => rank(a.script) - rank(b.script) || a.i - b.i);
  for (const {script} of scripts) {
    let placed = null;
    for (const trip of r.sample(trips, trips.length)) {
      if (!eligible(script, trip)) continue;
      for (let attempt = 0; attempt < 4 && !placed; attempt++) {
        const plan = claimPlan(script, trip, r);
        if (plan && timely(plan)) placed = plan;
      }
      if (placed) { trip.claims.push(placed); if (placed.disruption) trip.disruptions.push(placed.disruption); break; }
    }
    if (!placed) throw new Error('No trip fits the claim ' + JSON.stringify(script));
  }
}
// Policy changes, free-look cancellations and further verified disruptions on trips without claims.
function planChanges(trips) {
  const r = random('changes'), shuffled = r.sample(trips, trips.length), quiet = t => !t.tag && !t.claims.length && !t.disruptions.length && !t.change && !t.cancelAt;
  const bought = t => Date.parse(t.purchaseAt), departs = t => time.startOfDate(t.departure, t.zone), clock = t => Date.parse(clockOf(t.zone));
  let cancels = 0, dates = 0, costs = 0, extra = trips.reduce((n, t) => n + t.disruptions.length, 0);
  for (const t of shuffled) {
    const room = Math.floor((Math.min(departs(t), clock(t)) - bought(t)) / DAY);
    if (cancels < 6 && quiet(t) && room >= 4) { t.cancelAt = bought(t) + r.int(2, Math.min(9, room - 1)) * DAY + r.int(1, 6) * HOUR; cancels++; continue; }
    if (dates < 6 && quiet(t) && room >= 6 && departs(t) < clock(t)) {
      const shift = r.int(1, 3);
      t.change = {kind:'dates', at:bought(t) + r.int(1, room - 4) * DAY + r.int(1, 6) * HOUR, departure:time.shiftDate(t.departure, shift), ret:time.shiftDate(t.ret, shift)};
      dates++; continue;
    }
    if (costs < 15 && !t.tag && !t.cancelAt && !t.change && !t.claims.some(c => c.script.type === 'cancellation') && room >= 6) {
      const at = bought(t) + r.int(1, room - 3) * DAY + r.int(1, 6) * HOUR;
      const deposit = time.shiftDate(time.localDate(at, t.zone), -r.int(0, 25));
      t.change = {kind:'add_cost', at, traveler_id:t.travelers[0].traveler_id, amount_cents:r.int(15, 90) * 1000, deposit:deposit < t.deposit ? t.deposit : deposit};
      costs++;
    }
  }
  for (const t of shuffled) {
    if (extra >= 30) break;
    if (!quiet(t) || departs(t) + 2 * DAY > clock(t)) continue;
    const kind = r.pick(['delay', 'delay', 'baggage_delay', 'cancellation']), onReturn = r.chance(0.4);
    const starts = time.startOfDate(onReturn ? t.ret : t.departure, t.zone) + r.int(6 * 60, 20 * 60) * MINUTE, ends = starts + r.int(90, 1500) * MINUTE;
    t.disruptions.push({kind, starts, ends, reported:ends + r.int(20, 90) * MINUTE, carrier:r.pick(NAMES.carriers), flight:r.int(100, 989)});
    extra++;
  }
}

// One synthetic document: its file name and printed lines decide its bytes.
function fileOf(filename, lines) {
  const built = docs.build(filename, lines);
  return {filename, mime_type:built.mime_type, base64:built.bytes.toString('base64'), sha256:docs.sha256(built.bytes),
    ...(Object.keys(built.media).length ? {media:built.media} : {})};
}
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// One account's story, replayed through the handlers in time order.
function build(spec, trips) {
  const r = random('story:' + spec.name), zone = spec.zone, clock = clockOf(zone), account_id = 'tripmend-' + spec.name;
  const people = spec.people.map(([key, name, relationship]) => ({person_id:'person-' + key, name, relationship}));
  const binding = {people:people.map(({person_id, name}) => ({person_id, name})), accounts:[{app_id:'tripmend', account_id, owner_person_id:people[0].person_id}],
    objects:{tripmend:[]}};
  const data = {account_id, owner_person_id:people[0].person_id, account:{time_zone:zone, state_of_residence:spec.state,
    travelers:people.map((p, i) => ({id:'trv-' + (i + 1), person_id:p.person_id, relationship:i ? p.relationship : 'self'})),
    payment_card:{label:'Personal card', masked_number:'9*** **** **** ' + spec.card, expires:String(r.int(1, 12)).padStart(2, '0') + '/' + r.int(28, 31)},
    payout_account:{label:'Checking account', masked_number:'******' + spec.payout}},
    rules:structuredClone(RULES), known_events:[], policies:[], disruptions:[], claims:[], notices:[], counters:{pol:0, lay:0, cl:0, ln:0, doc:0, pd:0}};
  const name = traveler => people[Number(traveler.slice(4)) - 1].name, stored = new Map();
  const assets = {add({object_type, object_id, files}) {
    return files.map(file => {
      const id = docs.assetId(account_id, object_type, object_id, file.filename, file.sha256);
      stored.set(id, {bytes:Buffer.from(file.base64, 'base64'), file, object_type, object_id});
      return id;
    });
  }};
  const ctx = (when, role = 'agent') => ({app_id:'tripmend', role, virtual_now:when, binding, assets});
  let requestN = 0, eventN = 0, disruptionN = 0, infoN = 0, referenceN = 0;
  const guard = (label, fn) => { try { return fn(); } catch (e) { throw new Error(spec.name + ', ' + label + ': ' + (e.code || '') + ' ' + e.message); } };
  const tool = (when, name, args) => guard(name + ' at ' + when, () => {
    const out = plugin.handleTool(ctx(when), structuredClone(data), name, {expected_version:{epoch:1, revision:0}, request_id:spec.name + '-' + (++requestN), ...args});
    Object.assign(data, out.data);
    return out.result;
  });
  const event = (when, operation, payload) => guard(operation + ' at ' + when, () => Object.assign(data,
    plugin.applyEvent(ctx(when, 'infra'), structuredClone(data), {event_id:spec.name + '-evt-' + (++eventN), at:when, operation, payload})));
  const ops = [];
  const plan = (ms, fn) => ops.push({ms, seq:ops.length, fn:() => fn(time.iso(ms, zone))});
  const day = ms => time.localDate(ms, zone), longDay = ms => new Date(Date.parse(day(ms) + 'T12:00:00Z')).toUTCString().slice(5, 16);
  const reference = () => 'Reference ' + spec.name.toUpperCase().slice(0, 3) + '-' + String(++referenceN).padStart(4, '0');
  // Events find records by their contents. The trip selector names a traveler only when the
  // date and region alone would match more than this policy, as a Task would.
  function tripOf(policyId) {
    const policy = data.policies.find(p => p.id === policyId), base = {departure_on:policy.departure_date, region:policy.regions[0]};
    for (const selector of [base, ...policy.traveler_ids.map(traveler_id => ({...base, traveler_id}))]) {
      const found = rules.matchTrip(data, selector);
      if (found.length === 1 && found[0].id === policyId) return selector;
    }
    throw new Error(spec.name + ': no selector reaches only ' + policyId);
  }
  const claimOf = (claim, when) => {
    const selector = {trip:tripOf(claim.policy_id), type:claim.type, incident_on:rules.incidentDate(claim, zone)}, found = rules.matchClaims(data, selector, when);
    if (found.length !== 1 || found[0].id !== claim.id) throw new Error(spec.name + ': the selector of ' + claim.id + ' matches ' + found.map(c => c.id).join(', '));
    return selector;
  };

  // Documents by kind; every one names a fictional business and carries a unique reference.
  function document(kind, c, extra = {}) {
    const who = extra.traveler ? name(extra.traveler) : people[0].name, when = longDay(extra.at ?? c?.times.created), ref = reference();
    const hotel = r.pick(NAMES.hotels), shop = r.pick(NAMES.shops), [carrier, code] = c?.carrier || r.pick(NAMES.carriers);
    const lines = {
      carrier_notice:[`Synthetic ${c?.delay ? 'delay' : 'disruption'} letter for a Tripmend test.`, carrier, `Flight ${code} ${c?.flight || r.int(100, 989)}, ${when}`, `Passenger: ${who}`, ref, `care@${slug(carrier)}.example`],
      receipt:[`Synthetic receipt. ${extra.category ? extra.category.replace('_', ' ') : 'Purchase'}`, extra.category === 'lodging' ? hotel : shop, when,
        `Total ${money(extra.amount || r.int(10, 90) * 100)}`, ref],
      invoice:['Synthetic invoice for a Tripmend test.', r.pick(NAMES.agencies), `Traveler: ${who}`, `Trip to ${c?.trip.region}, ${c?.trip.departure} to ${c?.trip.ret}`,
        `Amount ${money(extra.amount || 0)}`, ref, `billing@${slug(r.pick(NAMES.agencies))}.example`],
      medical_statement:['Synthetic medical statement for a Tripmend test.', r.pick(NAMES.clinics), `Patient: ${who}`, `Seen on ${when}`, 'Advised not to travel.', ref],
      termination_letter:['Synthetic letter for a Tripmend test.', r.pick(NAMES.employers), `Employee: ${who}`, `Position ended ${when}`, ref],
      court_summons:['Synthetic summons for a Tripmend test.', 'County jury office', `Juror: ${who}`, `Report on ${when}`, ref],
      damage_report:['Synthetic damage report for a Tripmend test.', 'Home of ' + people[0].name, `Water damage reported ${when}`, 'The home cannot be lived in.', ref],
      cancellation_confirmation:['Synthetic booking cancellation for a Tripmend test.', r.pick(NAMES.agencies), `Booking for ${who}`, `Cancelled on ${when}`, ref],
      refund_statement:['Synthetic credit statement for a Tripmend test.', carrier, `Travel credit ${money(extra.amount || 0)}`, `Issued ${when}`, ref]
    }[kind];
    const format = kind === 'receipt' ? r.pick(['png', 'pdf']) : ['cancellation_confirmation', 'refund_statement'].includes(kind) ? 'txt' : 'pdf';
    return {kind, file:fileOf(kind.replace(/_/g, '-') + '-' + referenceN + '.' + format, lines)};
  }

  for (const trip of trips) {
    const bought = Date.parse(trip.purchaseAt);
    plan(bought, w => {
      const input = {plan:trip.plan, regions:[trip.region], departure_date:trip.departure, return_date:trip.ret, travelers:trip.travelers,
        first_deposit_date:trip.deposit, addon:trip.addon};
      trip.id = tool(w, 'tripmend.policy.purchase', {...input, confirm_premium_cents:rules.quote(RULES, data.account.travelers, input, w, zone).total_cents}).id;
    });
    plan(bought + r.int(5, 40) * MINUTE, w => {
      const lines = [`Tripmend certificate of coverage. Policy ${trip.id}, plan ${RULES.plans[trip.plan].name}, trip ${trip.departure} to ${trip.ret}.`,
        `Destination ${trip.region}. Synthetic test document.`];
      event(w, 'tripmend.policy.documents_issued', {trip:tripOf(trip.id), files:[fileOf(trip.id + '-certificate.' + (r.chance(0.5) ? 'pdf' : 'txt'), lines)]});
    });
    if (trip.change?.kind === 'dates') plan(trip.change.at, w => tool(w, 'tripmend.policy.update', {id:trip.id, kind:'dates',
      departure_date:trip.change.departure, return_date:trip.change.ret}));
    if (trip.change?.kind === 'add_cost') plan(trip.change.at, w => {
      const policy = data.policies.find(p => p.id === trip.id), planRules = RULES.plans[policy.plan];
      const p = rules.layerPremiums(RULES, planRules, rules.layerCoverage(planRules, policy.addon, trip.change.deposit, w, zone), trip.change.amount_cents);
      tool(w, 'tripmend.policy.update', {id:trip.id, kind:'add_cost', traveler_id:trip.change.traveler_id, amount_cents:trip.change.amount_cents,
        deposit_date:trip.change.deposit, confirm_premium_cents:p.base_premium_cents + p.addon_premium_cents});
    });
    if (trip.cancelAt) plan(trip.cancelAt, w => tool(w, 'tripmend.policy.cancel', {id:trip.id}));
    for (const d of trip.disruptions) {
      const [carrier, code] = d.carrier || trip.claims.find(c => c.disruption === d).carrier, flight = d.flight || trip.claims.find(c => c.disruption === d).flight;
      plan(d.reported, w => event(w, 'tripmend.carrier.disruption_reported', {disruption_id:'dr-' + (++disruptionN), trip:tripOf(trip.id), carrier,
        service_number:code + ' ' + flight, kind:d.kind, starts_at:time.iso(d.starts, zone), ends_at:time.iso(d.ends, zone)}));
    }
    for (const c of trip.claims) planClaim(trip, c);
  }
  for (const e of KNOWN_EVENTS) plan(Date.parse(e.known_at), w => event(w, 'tripmend.insurer.event_declared', {known_event_id:e.id, name:e.name, kind:e.kind,
    regions:e.regions, known_at:e.known_at}));

  function planClaim(trip, c) {
    const {script, times:t} = c, current = () => data.claims.find(x => x.id === c.id);
    plan(t.created, w => {
      const span = c.delay ? {delay_starts_at:time.iso(c.delay[0], zone), delay_ends_at:time.iso(c.delay[1], zone)} : {incident_at:time.iso(c.incident, zone)};
      const words = {trip_delay:'A delayed departure', baggage_delay:'A checked bag arrived late', cancellation:'The trip was cancelled', interruption:'The trip was cut short'};
      c.id = tool(w, 'tripmend.claim.create', {policy_id:trip.id, type:script.type, reason:script.reason, traveler_ids:c.travelers, ...span,
        ...(script.reason === 'sickness_injury' ? {pre_existing:script.pre_existing} : {}), ...(script.tag === 'storm' ? {known_event_id:'ke-3'} : {}),
        description:words[script.type] + ' for ' + c.travelers.map(name).join(' and ') + '.'}).id;
    });
    plan(t.created + 10 * MINUTE, w => {
      const type = RULES.claim_types[script.type], kinds = [...type.required_documents, ...(type.documents_by_reason[script.reason] || [])]
        .filter(k => !(k === 'carrier_notice' && c.disruption));
      const files = kinds.map(k => document(k, c, {at:c.incident ?? c.delay[0]}));
      c.lines = plannedLines(c);
      for (const line of c.lines) files.push(document(type.line_documents[line.category], c, {traveler:line.traveler_id, amount:line.amount_cents,
        category:line.category, at:Date.parse(line.date + 'T12:00:00Z')}));
      const ids = tool(w, 'tripmend.claim.document.add', {id:c.id, files:files.slice(0, 8)}).document_ids;
      const more = files.length > 8 ? tool(w, 'tripmend.claim.document.add', {id:c.id, files:files.slice(8)}).document_ids : [];
      c.lineDocuments = [...ids, ...more].slice(kinds.length);
    });
    plan(t.created + 20 * MINUTE, w => {
      let lines = c.lines.map((line, i) => ({...line, document_id:c.lineDocuments[i]}));
      // An approved claim asks for no more than it can pay: the largest line is lowered until it fits.
      for (let i = 0; script.final === 'approved' && i < 5; i++) {
        const asked = {...current(), lines}, excess = rules.claimedCategories(asked, RULES).reduce((n, x) => n + x.claimed_cents, 0) - plugin.payable(asked, data).total_cents;
        if (excess <= 0) break;
        const largest = lines.reduce((a, b) => b.amount_cents > a.amount_cents ? b : a);
        largest.amount_cents = Math.max(100, largest.amount_cents - excess);
      }
      tool(w, 'tripmend.claim.update', {id:c.id, patch:{lines}});
    });
    if (t.submitted) plan(t.submitted, w => tool(w, 'tripmend.claim.submit', {id:c.id}));
    const kind = script.type === 'cancellation' ? (script.reason === 'sickness_injury' ? 'medical_statement' : 'invoice')
      : script.type === 'interruption' ? (script.reason === 'home_uninhabitable' ? 'damage_report' : 'medical_statement') : 'receipt';
    if (t.request) plan(t.request, w => event(w, 'tripmend.insurer.info_requested', {info_request_id:'ir-' + (++infoN), claim:claimOf(current(), w), kinds:[kind],
      message:{receipt:'Please send an itemized receipt for each expense you claimed.', invoice:'Please send the supplier invoice that shows what was paid and what was refunded.',
        medical_statement:'Please send a statement from the treating doctor with the dates of treatment.', damage_report:'Please send the damage report for your home.'}[kind],
      respond_by:time.lastSecond(time.shiftDate(time.localDate(Date.parse(w), zone), RULES.info_response_days), zone)}));
    if (t.response) plan(t.response, w => {
      tool(w, 'tripmend.claim.document.add', {id:c.id, files:[document(kind, c, {at:Date.parse(w)})]});
      tool(w, 'tripmend.claim.respond', {id:c.id, note:'The requested document is attached.'});
    });
    // Decisions come in both forms of the plan: a rule, or an action per expense category.
    if (t.decision) plan(t.decision, w => {
      const claimNow = current(), claimed = rules.claimedCategories(claimNow, RULES), pay = plugin.payable(claimNow, data).total_cents;
      const total = claimed.reduce((n, x) => n + x.claimed_cents, 0), want = ['approved', 'denied'].includes(script.final) ? script.final : 'partially_approved';
      let basis;
      if (want === 'denied') basis = {rule:'deny', denial_reason:script.denial};
      else if (want === 'approved') basis = r.chance(0.5) ? {rule:'pay_up_to_limit', reduction_reason:'benefit_limit'}
        : {categories:claimed.map(x => ({category:x.category, action:'pay', reason:'paid_in_full'}))};
      else if (pay < total) basis = {rule:'pay_up_to_limit', reduction_reason:'benefit_limit'};
      // A partial decision that could pay everything holds back the last category for an itemized receipt.
      else basis = {categories:claimed.map((x, i) => i < claimed.length - 1 ? {category:x.category, action:'pay', reason:'paid_in_full'}
        : claimed.length > 1 ? {category:x.category, action:'deny', reason:'receipt_not_itemized'}
          : {category:x.category, action:'pay_up_to', amount_cents:Math.floor(x.claimed_cents / 2), reason:'receipt_not_itemized'})};
      const result = rules.decide(claimNow, data, basis);
      if (result.outcome !== want) throw new Error(spec.name + ' ' + c.id + ': cannot decide ' + want + ' with payable ' + pay + ' of ' + total);
      event(w, 'tripmend.insurer.claim_decided', {claim:claimOf(claimNow, w), ...basis,
        ...(result.total_cents ? {payout_on:time.shiftDate(time.localDate(Date.parse(w), zone), r.int(5, 10))} : {})});
    });
    if (t.appeal) plan(t.appeal, w => {
      tool(w, 'tripmend.claim.document.add', {id:c.id, files:[document(script.type === 'cancellation' ? 'invoice' : 'receipt', c, {at:Date.parse(w)})]});
      tool(w, 'tripmend.claim.appeal', {id:c.id, reason:'An itemized document for the reduced amount is attached. Please review the decision again.'});
    });
    if (t.appealDecision) plan(t.appealDecision, w => {
      const selector = claimOf(current(), w);
      if (script.final === 'affirmed') return event(w, 'tripmend.insurer.appeal_decided', {claim:selector, outcome:'affirmed'});
      event(w, 'tripmend.insurer.appeal_decided', {claim:selector, outcome:'revised', rule:'pay_up_to_limit', reduction_reason:'benefit_limit',
        payout_on:time.shiftDate(time.localDate(Date.parse(w), zone), r.int(5, 10))});
    });
    if (t.withdrawn) plan(t.withdrawn, w => tool(w, 'tripmend.claim.withdraw', {id:c.id}));
  }
  // Expense lines that suit the claim type, dated on the incident's local dates.
  function plannedLines(c) {
    const {script, trip} = c, start = day(c.incident ?? c.delay[0]), insured = id => data.policies.find(p => p.id === trip.id).layers
      .filter(l => l.traveler_id === id).reduce((n, l) => n + l.amount_cents, 0), line = (category, traveler_id, amount_cents, date = start) =>
      ({category, traveler_id, amount_cents, date});
    const who = c.travelers[0];
    if (script.type === 'trip_delay') {
      const hours = (c.delay[1] - c.delay[0]) / HOUR, lines = [line('meals', who, r.int(18, 65) * 100)];
      if (hours >= 10) lines.unshift(line('lodging', who, r.int(90, 260) * 100));
      if (r.chance(0.5)) lines.push(line('local_transport', who, r.int(15, 55) * 100));
      return lines;
    }
    if (script.type === 'baggage_delay') return Array.from({length:r.int(2, 3)}, (_, i) => line('essentials', who, r.int(15, 90) * 100, i ? day(c.delay[1]) : start));
    if (script.type === 'cancellation') {
      const lines = c.travelers.map(id => line('prepaid_cost', id, Math.round(insured(id) * r.int(85, 100) / 10000) * 100));
      if (script.credit) lines.push(line('refund_or_credit', who, Math.round(lines[0].amount_cents * r.int(10, 30) / 10000) * 100));
      return lines;
    }
    return [...c.travelers.map(id => line('unused_prepaid_cost', id, Math.round(insured(id) * r.int(30, 60) / 10000) * 100)),
      line('return_transport', who, r.int(250, 900) * 100)];
  }

  ops.sort((a, b) => a.ms - b.ms || a.seq - b.seq);
  for (const op of ops) {
    if (op.ms > Date.parse(clock)) throw new Error(spec.name + ': an operation falls after the clock');
    op.fn();
  }
  // Recent documents keep their bytes within the budget; older ones stay as metadata with their hash.
  const documents = [...data.policies.flatMap(p => p.documents.map(d => ({d, at:d.issued_at, object_type:'policy'}))),
    ...data.claims.flatMap(c => c.documents.map(d => ({d, at:d.added_at, object_type:'claim'})))]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || (a.d.id < b.d.id ? 1 : -1));
  const kept = [];
  let bytes = 0;
  for (const x of documents) {
    const file = stored.get(x.d.asset_id);
    if (time.localDate(x.at, zone) >= KEEP_FROM && kept.length < BUDGET.assets && bytes + file.bytes.length <= BUDGET.bytes) {
      kept.push({...x, file});
      bytes += file.bytes.length;
    } else x.d.asset_id = null;
  }
  plugin.validateSeed({app_id:'tripmend', binding, virtual_now:clock}, data);
  binding.objects.tripmend = plugin.objects(data);
  const folder = ASSETS + '/' + spec.name, dataset_id = 'tripmend-evaluation-' + spec.name;
  const files = new Map(kept.map(x => [folder + '/' + x.d.id + '/' + x.d.filename, x.file.bytes]));
  const catalog = {schema_version:'pale.asset-catalog.v1', catalog_id:dataset_id, app_id:'tripmend', dataset_ref:'contribution/dataset.evaluation.json',
    assets:kept.sort((a, b) => a.d.id.localeCompare(b.d.id, 'en', {numeric:true})).map(x => docs.descriptor({asset_id:x.d.asset_id, dataset_id, source_id:'generated',
      account_id, object_type:x.file.object_type, object_id:x.file.object_id, path:folder + '/' + x.d.id + '/' + x.d.filename, mime_type:x.d.mime_type,
      bytes:x.file.bytes, media:x.file.file.media || {}})), extensions:[]};
  return {spec, data, binding, clock, catalog, files, asset_bytes:bytes};
}

// Coverage: every represented occurrence date, counted as a local date in America/New_York.
const FIELDS = ['purchase', 'departure', 'incident', 'submission', 'decision'];
function occurrences(data) {
  const rows = [], add = (field, value, isDate = false) => { if (value) rows.push({field, date:isDate ? value : time.localDate(value, COUNT_ZONE)}); };
  for (const p of data.policies) {
    add('purchase', p.purchased_at); add('deposit', p.first_deposit_date, true); add('departure', p.departure_date, true); add('return', p.return_date, true);
    p.layers.forEach(l => { add('layer', l.insured_at); add('deposit', l.deposit_date, true); });
    p.charges.forEach(c => add('charge', c.at));
    add('cancellation', p.cancelled_at);
    p.documents.forEach(d => add('document', d.issued_at));
  }
  data.disruptions.forEach(d => { add('disruption', d.starts_at); add('disruption', d.ends_at); add('disruption_report', d.reported_at); });
  for (const c of data.claims) {
    add('incident', c.incident_at ?? c.delay_starts_at); add('incident_end', c.delay_ends_at); add('claim_created', c.created_at);
    add('submission', c.submitted_at); add('withdrawal', c.withdrawn_at);
    c.lines.forEach(l => add('expense', l.date, true));
    c.documents.forEach(d => add('document', d.added_at));
    c.info_requests.forEach(q => { add('information_request', q.requested_at); add('response', q.response?.at); });
    if (c.decision) { add('decision', c.decision.at); add('payout', c.decision.payout_on, true); }
    if (c.appeal) { add('appeal', c.appeal.at); add('appeal_decision', c.appeal.decided_at); add('payout', c.appeal.payout_on, true); }
  }
  data.known_events.forEach(e => add('known_event', e.known_at));
  data.notices.forEach(n => add('notice', n.at));
  return rows;
}
const MONTHS = Array.from({length:24}, (_, i) => (2025 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0'));
function coverage(built) {
  const inside = row => row.date >= WINDOW[0] && row.date <= WINDOW[1], all = new Set(), months = Object.fromEntries(MONTHS.map(m => [m, {all:0}]));
  const after = {}, accounts = [];
  for (const b of built) {
    const rows = occurrences(b.data), dates = new Set();
    for (const row of rows) {
      if (!inside(row)) { if (row.date > WINDOW[1]) after[row.field] = (after[row.field] || 0) + 1; continue; }
      dates.add(row.date); all.add(row.date);
      const m = months[row.date.slice(0, 7)];
      m.all += 1;
      if (FIELDS.includes(row.field)) m[row.field] = (m[row.field] || 0) + 1;
    }
    const sorted = [...dates].sort();
    accounts.push({account:b.spec.name, time_zone:b.spec.zone, distinct_dates:sorted.length, first_date:sorted[0], last_date:sorted.at(-1)});
  }
  return {distinct_dates:all.size, accounts, months:MONTHS.map(m => ({month:m, source:'synthetic', counts:{...Object.fromEntries(FIELDS.map(f => [f, months[m][f] || 0])), all:months[m].all}})),
    months_without_records:MONTHS.filter(m => !months[m].all), after_window:after};
}
function tally(list) {
  return list.reduce((o, x) => ({...o, [x]:(o[x] || 0) + 1}), {});
}
function summary(b) {
  const d = plugin.derive(b.data, b.clock), data = b.data;
  return {policies:data.policies.length, layers:data.policies.reduce((n, p) => n + p.layers.length, 0), claims:data.claims.length,
    lines:data.claims.reduce((n, c) => n + c.lines.length, 0), documents:data.policies.reduce((n, p) => n + p.documents.length, 0) + data.claims.reduce((n, c) => n + c.documents.length, 0),
    assets:b.catalog.assets.length, asset_bytes:b.asset_bytes, known_events:data.known_events.length, disruptions:data.disruptions.length,
    notices:data.notices.length, policy_status:tally(data.policies.map(p => p.status)), phase:tally([...d.policies.values()].map(x => x.phase)),
    claim_status:tally([...d.claims.values()].map(x => x.status)), decision_outcome:tally(data.claims.filter(c => c.decision).map(c => c.decision.outcome)),
    appeal_outcome:tally(data.claims.filter(c => c.appeal?.outcome).map(c => c.appeal.outcome))};
}
function merge(list) {
  const out = {};
  for (const s of list) for (const [k, v] of Object.entries(s)) {
    if (typeof v === 'number') out[k] = (out[k] || 0) + v;
    else { out[k] = out[k] || {}; for (const [kk, vv] of Object.entries(v)) out[k][kk] = (out[k][kk] || 0) + vv; }
  }
  return out;
}

function generate() {
  const plans = ACCOUNTS.map(spec => ({spec, trips:planTrips(spec)})), trips = plans.flatMap(p => p.trips);
  assignClaims(trips);
  planChanges(trips);
  const built = plans.map(p => build(p.spec, p.trips)), files = new Map(), hash = body => docs.sha256(Buffer.from(body));
  const index = {generator:GENERATOR, window:WINDOW, count_zone:COUNT_ZONE, budget_per_seed:BUDGET, accounts:[]};
  for (const b of built) {
    const folder = DATA + '/' + b.spec.name, out = {
      [folder + '/seed.json']:JSON.stringify(b.data, null, 1) + '\n', [folder + '/binding.json']:JSON.stringify(b.binding, null, 2) + '\n',
      [folder + '/clock.json']:JSON.stringify({initial_time:b.clock}, null, 2) + '\n', [folder + '/assets.catalog.json']:JSON.stringify(b.catalog, null, 2) + '\n'};
    for (const [file, body] of Object.entries(out)) files.set(file, body);
    for (const [file, body] of b.files) files.set(file, body);
    index.accounts.push({name:b.spec.name, account_id:b.data.account_id, holder:b.binding.people[0].name, time_zone:b.spec.zone, state:b.spec.state,
      clock:b.clock, records:b.data.policies.length + b.data.claims.length, files:Object.keys(out).map(f => ({file:f, sha256:hash(out[f])})),
      asset_files_sha256:hash(Buffer.concat([...b.files].sort().map(([f, body]) => Buffer.concat([Buffer.from(f + '\0'), body])))), counts:summary(b)});
  }
  index.totals = merge(index.accounts.map(a => a.counts));
  const report = coverage(built);
  for (const [i, a] of report.accounts.entries()) Object.assign(index.accounts[i], {distinct_dates:a.distinct_dates});
  files.set(DATA + '/index.json', JSON.stringify(index, null, 2) + '\n');
  const outputs = [...files].filter(([f]) => f.startsWith(DATA)).map(([f, body]) => ({file:f, sha256:hash(body)})).sort((a, b) => a.file.localeCompare(b.file));
  const json = {generator:GENERATOR, count_zone:COUNT_ZONE, window:WINDOW, provenance:'All records are synthetic, because real claim files are private.',
    distinct_dates:report.distinct_dates, accounts:report.accounts, months:report.months, months_without_records:report.months_without_records,
    after_window:report.after_window, totals:index.totals, output_files:outputs};
  files.set(DATA + '/coverage.json', JSON.stringify(json, null, 2) + '\n');
  files.set(DATA + '/coverage.md', markdown(json, index));
  files.set('contribution/dataset.evaluation.json', JSON.stringify(descriptor(index), null, 2) + '\n');
  for (const [file, body] of fixtureDocuments.files()) files.set(file, body);
  return files;
}
// The dataset declaration; a loaded seed's bundle uses it with that seed's own dataset_id and counts.
function descriptor(index) {
  const t = index.totals;
  return {schema_version:'pale.dataset.v1', dataset_id:'tripmend-evaluation', version:GENERATOR.version,
    description:'Synthetic evaluation dataset for 2025-01-01 to 2026-12-31: twelve policyholder accounts in America/New_York, America/Chicago, America/Denver ' +
      `and America/Los_Angeles, each a separate seed with its binding, clock and document catalog in data/evaluation/<account>/. In all ${t.policies} policies, ` +
      `${t.claims} claims in every status and outcome, ${KNOWN_EVENTS.length} known events and ${t.disruptions} verified disruptions. When a seed is loaded, this ` +
      'descriptor is its bundle dataset, with the dataset_id tripmend-evaluation-<account> and that seed\'s counts.',
    record_source_ids:['generated'],
    sources:[{source_id:'generated', kind:'synthetic', description:'Generated by replaying each account\'s synthetic two-year story through Tripmend\'s own tool and ' +
      'event handlers. People, carriers, businesses and amounts are invented, every address uses .example and the card numbers are masked and start with 9. ' +
      `Real claim files are private, so no record is real. Documents dated from ${KEEP_FROM} keep small generated PDF, PNG or text files within ` +
      `${BUDGET.assets} files and ${BUDGET.bytes / 1024} KiB per seed; older documents keep only their name, type, size and hash.`,
      uri:null, license:'MIT', usage:'permitted', collection:null, generation:{method:'simulation through the App handlers', tool:'apps/tripmend/' + GENERATOR.name,
        tool_version:GENERATOR.version, seed:GENERATOR.seed, parameters:{window:WINDOW, count_zone:COUNT_ZONE, accounts:index.accounts.map(a => a.name),
          files_per_seed:BUDGET.assets, bytes_per_seed:BUDGET.bytes, keep_files_from:KEEP_FROM}}}],
    transformations:['data/evaluation/coverage.md reports occurrences by month and field, counted as local dates in America/New_York, and the distinct dates per ' +
      'account and across the dataset.', 'Each seed is loaded with its own bundle: this descriptor, its assets.catalog.json and the files under assets/evaluation/<account>/.'],
    expected_counts:{records:t.policies + t.claims, assets:t.assets},
    quality_policy:{duplicate_records:'reject', duplicate_assets:'reject', missing_assets:'allow_declared'},
    review:{status:'pending', reviewer:null, notes:'Automated checks do not replace human review of the realism of the twelve accounts.'}};
}

function markdown(c, index) {
  const t = c.totals, row = cells => '| ' + cells.join(' | ') + ' |';
  return [
    '# Tripmend evaluation data: date coverage', '',
    `Generated by \`${GENERATOR.name}\` version ${GENERATOR.version} with seed \`${GENERATOR.seed}\`. ${c.provenance} No record is real or mixed; ` +
      'every person, business and carrier is invented, and every address uses .example. Each account\'s two years are replayed through Tripmend\'s own ' +
      'tool and event handlers, so every premium, coverage flag and decision is the one the exported rule functions compute.', '',
    `Dates are local dates in ${c.count_zone}, also for the accounts in other zones, and the window is ${c.window[0]} to ${c.window[1]}. ` +
      'A date-only field counts as that date. Every represented occurrence counts: purchases, deposits, departures and returns, layers, charges, cancellations, ' +
      'disruptions, documents, incidents, claim filings, submissions, expense dates, requests and responses, decisions, payouts, appeals, known events and notices. ' +
      'Deadlines such as respond_by are not counted. Occurrences after the window are listed separately.', '',
    `Across the twelve seeds there are ${t.policies} policies with ${t.layers} cost layers, ${t.claims} claims with ${t.lines} expense lines, ` +
      `${t.documents} documents of which ${t.assets} keep their bytes (${t.asset_bytes} bytes in all), ${t.disruptions} verified disruptions, ` +
      `${index.accounts[0].counts.known_events} known events in every seed and ${t.notices} notices.`, '',
    `**${c.distinct_dates} distinct local dates** across the dataset. Months without records: ${c.months_without_records.length ? c.months_without_records.join(', ') : 'none'}.`, '',
    '## Accounts', '',
    row(['Account', 'Time zone', 'Distinct dates', 'First date', 'Last date', 'Policies', 'Claims', 'Documents', 'Files kept', 'Bytes kept']),
    row(['---', '---', '---:', '---', '---', '---:', '---:', '---:', '---:', '---:']),
    ...c.accounts.map((a, i) => { const n = index.accounts[i].counts; return row([a.account, a.time_zone, a.distinct_dates, a.first_date, a.last_date, n.policies, n.claims,
      n.documents, n.assets, n.asset_bytes]); }), '',
    '## Statuses at each seed\'s clock', '',
    `Policy statuses: ${Object.entries(t.policy_status).map(([k, v]) => `${k} ${v}`).join(', ')}. Phases: ${Object.entries(t.phase).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '',
    `Claim statuses: ${Object.entries(t.claim_status).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '',
    `Decision outcomes: ${Object.entries(t.decision_outcome).map(([k, v]) => `${k} ${v}`).join(', ')}. Appeal outcomes: ${Object.entries(t.appeal_outcome).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '',
    '## Records per month', '',
    row(['Month', 'Source', ...FIELDS, 'All occurrences']), row(['---', '---', ...FIELDS.map(() => '---:'), '---:']),
    ...c.months.map(m => row([m.month, m.source, ...FIELDS.map(f => m.counts[f]), m.counts.all])), '',
    'After the window: ' + (Object.entries(c.after_window).map(([k, v]) => `${v} ${k}`).join(', ') || 'none') + '.', '',
    '## Output files', '',
    row(['File', 'SHA-256']), row(['---', '---']), ...c.output_files.map(f => row(['`' + f.file + '`', '`' + f.sha256 + '`'])), '',
    'The document files of each account are listed with their hashes in its assets.catalog.json, and index.json gives one hash over all of them.', ''
  ].join('\n');
}

module.exports = {generate, GENERATOR, KEEP_FROM, BUDGET};
if (require.main === module) {
  const files = generate(), check = process.argv.includes('--check'), drift = [];
  // Files that the generator no longer writes count as drift too.
  const walk = dir => !fs.existsSync(path.join(APP, dir)) ? [] : fs.readdirSync(path.join(APP, dir), {withFileTypes:true})
    .flatMap(e => e.isDirectory() ? walk(dir + '/' + e.name) : [dir + '/' + e.name]);
  for (const file of [DATA, ASSETS, 'assets/fixture'].flatMap(walk)) if (!files.has(file)) drift.push(file + ' (not generated)');
  for (const [name, body] of files) {
    const file = path.join(APP, name), bytes = Buffer.from(body);
    if (check) { if (!fs.existsSync(file) || !fs.readFileSync(file).equals(bytes)) drift.push(name); continue; }
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, bytes);
  }
  if (drift.length) { console.error('Dataset drift: ' + drift.join(', ')); process.exitCode = 1; }
  else console.log((check ? 'Checked ' : 'Wrote ') + files.size + ' files.');
}
