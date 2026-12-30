'use strict';
// Record consistency for seeds and for the data after every commit. Core runs
// the seed schema first; these checks cover what a schema cannot express.
// Because the same checks run after every tool and event, data kept by a run is
// always itself a loadable seed.
const {fail, ms, sum} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {noticeId} = require('./notices.cjs');

const SUBMITTED = ['submitted', 'info_requested', 'under_review', 'decided', 'appealed', 'appeal_decided'];

function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const now = ms(ctx.virtual_now), zone = data.account.time_zone, r = data.rules;
  const unique = (list, what) => { if (new Set(list.map(x => x.id)).size !== list.length) bad('Duplicate ' + what + ' ID.'); };
  const past = (at, what) => { if (ms(at) > now) bad(what + ' lies after the current time.'); };
  const ordered = (earlier, later, what) => { if (ms(earlier) > ms(later)) bad(what + ' has times out of order.'); past(later, what); };
  // A rule failure inside the check is reported as invalid_seed with its reason.
  const rule = (where, fn) => { try { return fn(); } catch (error) { return bad(where + ': ' + error.message); } };
  function history(list, start, where) {
    if (list[0].at !== start) bad(where + ' history starts at another time.');
    list.forEach((row, i) => ordered(i ? list[i - 1].at : start, row.at, where + ' history'));
  }

  // Account and binding.
  const people = new Set(ctx.binding.people.map(p => p.person_id)), travelers = data.account.travelers;
  if (!people.has(data.owner_person_id) || !ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id &&
      a.owner_person_id === data.owner_person_id)) bad('The account and its holder must be in the binding.');
  if (!time.validZone(zone)) bad('Unknown IANA time zone ' + zone + '.');
  unique(travelers, 'traveler');
  if (travelers.some(t => !people.has(t.person_id))) bad('A traveler refers to a person outside the binding.');
  if (travelers.filter(t => t.relationship === 'self').map(t => t.person_id).join() !== data.owner_person_id) bad('The holder is the one traveler with relationship self.');

  // Rules: the schema requires every value; these check that the tables refer to each other.
  for (const id of rules.PLANS) if (r.plans[id].addon_available && r.plans[id].waiver_days === null) bad('Plan ' + id + ' offers the add-on without a window.');
  for (const [name, type] of Object.entries(r.claim_types)) {
    const kinds = [...type.required_documents, ...Object.values(type.documents_by_reason).flat(), ...Object.values(type.line_documents)];
    if (kinds.some(k => !r.document_kinds.includes(k)) || type.categories.some(x => !type.line_documents[x]) ||
        Object.keys(type.documents_by_reason).some(x => !type.reasons.includes(x))) bad('Claim type ' + name + ' names an unknown document kind, category or reason.');
  }
  if (r.addon.reasons.some(x => !r.claim_types.cancellation.reasons.includes(x))) bad('Every add-on reason is a cancellation reason.');

  // Known events.
  unique(data.known_events, 'known event');
  for (const e of data.known_events) past(e.known_at, 'Known event ' + e.id);

  // Policies with their layers, charges, disruptions and documents.
  const layers = data.policies.flatMap(p => p.layers), documents = [...data.policies, ...data.claims].flatMap(x => x.documents);
  unique(data.policies, 'policy');
  unique(layers, 'cost layer');
  unique(data.disruptions, 'disruption');
  unique(documents, 'document');
  for (const p of data.policies) {
    const where = 'Policy ' + p.id, plan = r.plans[p.plan], bought = rules.purchaseDate(p, zone), departs = time.startOfDate(p.departure_date, zone);
    if (![p.departure_date, p.return_date, p.first_deposit_date].every(time.validDate) || p.return_date < p.departure_date ||
        rules.tripDays(p.departure_date, p.return_date) > r.max_trip_days) bad(where + ' has invalid trip dates.');
    if (p.first_deposit_date > bought || bought > time.shiftDate(p.departure_date, -r.purchase_days_before_departure)) bad(where + ' was bought outside its purchase window.');
    past(p.purchased_at, where);
    if (p.traveler_ids.some(id => !travelers.some(t => t.id === id))) bad(where + ' names a traveler who is not on the account.');
    // Agent writes do not move the clock, so a later layer can share the purchase time; the purchase layers come first.
    const first = p.layers.slice(0, p.traveler_ids.length);
    if (first.map(l => l.traveler_id).join() !== p.traveler_ids.join() || first.some(l => l.deposit_date !== p.first_deposit_date || l.insured_at !== p.purchased_at)) {
      bad(where + ' needs one purchase layer per traveler, on the first deposit date.');
    }
    if (p.addon && !first[0].addon) bad(where + ' has the add-on although it was bought outside the add-on window.');
    for (const l of p.layers) {
      const lw = where + ' layer ' + l.id, coverage = rules.layerCoverage(plan, p.addon, l.deposit_date, l.insured_at, zone);
      const premiums = rules.layerPremiums(r, plan, coverage, l.amount_cents);
      if (!p.traveler_ids.includes(l.traveler_id) || !time.validDate(l.deposit_date) || l.deposit_date > time.localDate(l.insured_at, zone)) {
        bad(lw + ' has an unknown traveler or a deposit date after it was insured.');
      }
      ordered(p.purchased_at, l.insured_at, lw);
      if (ms(l.insured_at) >= departs) bad(lw + ' was insured after departure.');
      if (l.waiver !== coverage.waiver || l.addon !== coverage.addon || l.base_premium_cents !== premiums.base_premium_cents ||
          l.addon_premium_cents !== premiums.addon_premium_cents) bad(lw + ' has a premium or coverage that differs from the rules at its purchase time.');
    }
    if (p.traveler_ids.some(t => sum(p.layers.filter(l => l.traveler_id === t), l => l.amount_cents) > r.max_insured_cents_per_traveler)) {
      bad(where + ' insures a traveler above the limit.');
    }
    const premiums = p.charges.filter(x => x.kind === 'premium'), refunds = p.charges.filter(x => x.kind === 'refund'), charged = premiums.flatMap(x => x.layer_ids);
    if (charged.length !== p.layers.length || p.layers.some(l => !charged.includes(l.id))) bad(where + ' must charge each layer exactly once.');
    for (const x of premiums) {
      const covered = x.layer_ids.map(id => p.layers.find(l => l.id === id));
      if (x.amount_cents !== sum(covered, l => l.base_premium_cents + l.addon_premium_cents) || covered.some(l => l.insured_at !== x.at)) {
        bad(where + ' has a premium charge that differs from its layers.');
      }
    }
    if ((p.status === 'cancelled_free_look') !== (p.cancelled_at !== null)) bad(where + ' has a status and a cancellation time that disagree.');
    if (p.cancelled_at !== null) {
      ordered(p.purchased_at, p.cancelled_at, where);
      if (refunds.length !== 1 || refunds[0].amount_cents !== sum(premiums, x => x.amount_cents) || refunds[0].at !== p.cancelled_at) {
        bad(where + ' must refund all premiums once, when it is cancelled.');
      }
      if (!rules.within(p.cancelled_at, bought, r.free_look_days, zone) || ms(p.cancelled_at) >= departs) bad(where + ' was cancelled outside the free-look period.');
    } else if (refunds.length) bad(where + ' has a refund but was not cancelled.');
    for (const x of rules.linkedDisruptions(data, p.id)) {
      if (ms(x.starts_at) < departs || ms(x.starts_at) >= time.endOfDate(p.return_date, zone)) bad(where + ' disruption ' + x.id + ' does not start during the trip.');
    }
    for (const doc of p.documents) ordered(p.purchased_at, doc.issued_at, where + ' document ' + doc.id);
    history(p.history, p.purchased_at, where);
  }

  // Verified disruptions: stored once, linked to the policies their trip selector matched.
  for (const x of data.disruptions) {
    const where = 'Disruption ' + x.id;
    if (!x.policy_ids.every(id => data.policies.some(p => p.id === id))) bad(where + ' is linked to a missing policy.');
    if (ms(x.ends_at) <= ms(x.starts_at)) bad(where + ' ends before it starts.');
    past(x.reported_at, where);
  }

  // Claims with their lines, documents, requests, decisions and appeals.
  unique(data.claims, 'claim');
  unique(data.claims.flatMap(x => x.lines), 'expense line');
  unique(data.claims.flatMap(x => x.info_requests), 'information request');
  for (const c of data.claims) {
    const where = 'Claim ' + c.id, policy = data.policies.find(p => p.id === c.policy_id), type = r.claim_types[c.type], s = c.status;
    if (s === 'closed_incomplete') bad(where + ' stores the derived status closed_incomplete.');
    if (!policy) bad(where + ' refers to a missing policy.');
    if (!type.reasons.includes(c.reason) || (r.addon.reasons.includes(c.reason) && !policy.addon)) bad(where + ' has a reason that its type or policy does not allow.');
    if (c.traveler_ids.some(t => !policy.traveler_ids.includes(t))) bad(where + ' names a traveler who is not on its policy.');
    const delay = c.type === 'trip_delay' || c.type === 'baggage_delay';
    if (delay ? c.incident_at !== null || c.delay_starts_at === null || c.delay_ends_at === null || ms(c.delay_ends_at) <= ms(c.delay_starts_at)
      : c.incident_at === null || c.delay_starts_at !== null || c.delay_ends_at !== null) bad(where + ' has incident times that do not fit its type.');
    if ((c.reason === 'sickness_injury') !== (c.pre_existing !== null)) bad(where + ' answers pre_existing exactly when the reason is sickness_injury.');
    if ((c.known_event_id !== null && !data.known_events.some(e => e.id === c.known_event_id)) || (c.reason === 'named_storm' && c.known_event_id === null)) {
      bad(where + ' needs an existing known event.');
    }
    if (!rules.inCoverage(c, policy, zone)) bad(where + ' has an incident outside the coverage period.');
    ordered(policy.purchased_at, c.created_at, where);
    ordered(rules.claimPeriod(c)[1], c.created_at, where + ' incident');
    for (const l of c.lines) {
      if (!type.categories.includes(l.category) || !c.traveler_ids.includes(l.traveler_id) || !time.validDate(l.date)) bad(where + ' line ' + l.id + ' has an invalid category, traveler or date.');
      if (!c.documents.some(doc => doc.id === l.document_id)) bad(where + ' line ' + l.id + ' points to a missing document.');
    }
    for (const doc of c.documents) {
      if (!r.document_kinds.includes(doc.kind)) bad(where + ' document ' + doc.id + ' has an unknown kind.');
      ordered(c.created_at, doc.added_at, where + ' document ' + doc.id);
      if (doc.submitted_at !== null) ordered(doc.added_at, doc.submitted_at, where + ' document ' + doc.id);
      if (s === 'draft' && doc.submitted_at !== null) bad(where + ' is a draft with a submitted document.');
    }
    // Stored status against the fields that each transition sets.
    if ((s === 'draft' && c.submitted_at !== null) || (SUBMITTED.includes(s) && c.submitted_at === null)) bad(where + ' has a status and a submission time that disagree.');
    if ((s === 'withdrawn') !== (c.withdrawn_at !== null)) bad(where + ' has a status and a withdrawal time that disagree.');
    if (c.submitted_at !== null) ordered(c.created_at, c.submitted_at, where);
    if (c.withdrawn_at !== null) ordered(c.created_at, c.withdrawn_at, where);
    // Only the last request can be open: it is open while the claim reads info_requested, or after it was withdrawn then.
    const requests = c.info_requests, answered = requests.every(q => q.response !== null);
    const fits = {draft:!requests.length, submitted:!requests.length, info_requested:!answered, under_review:requests.length > 0 && answered,
      withdrawn:true}[s] ?? answered;
    if (!fits || requests.slice(0, -1).some(q => q.response === null) || (requests.length && c.submitted_at === null)) {
      bad(where + ' has requests for information that disagree with its status.');
    }
    let last = c.submitted_at;
    for (const q of requests) {
      ordered(last, q.requested_at, where + ' request ' + q.id);
      if (ms(q.respond_by) <= ms(q.requested_at) || q.kinds.some(k => !r.document_kinds.includes(k))) bad(where + ' request ' + q.id + ' has an invalid deadline or kind.');
      last = q.requested_at;
      if (q.response) {
        ordered(q.requested_at, q.response.at, where + ' response to ' + q.id);
        if (ms(q.response.at) > ms(q.respond_by)) bad(where + ' answered request ' + q.id + ' after its deadline.');
        if (q.response.document_ids.some(id => c.documents.find(doc => doc.id === id)?.submitted_at !== q.response.at)) bad(where + ' response to ' + q.id + ' names other documents.');
        last = q.response.at;
      }
    }
    if (['decided', 'appealed', 'appeal_decided'].includes(s) !== (c.decision !== null)) bad(where + ' has a status and a decision that disagree.');
    if (c.decision) {
      ordered(last, c.decision.at, where + ' decision');
      rule(where + ' decision', () => {
        const x = c.decision, result = rules.checkDecision(c, data, x.basis, x.payout_on, x.at);
        if (JSON.stringify([result.categories, result.claimed_cents, result.total_cents, result.outcome]) !==
            JSON.stringify([x.categories, x.claimed_cents, x.total_cents, x.outcome])) fail('invalid_value', 'The amounts differ from those its basis computes.');
      });
    }
    if (['appealed', 'appeal_decided'].includes(s) !== (c.appeal !== null)) bad(where + ' has a status and an appeal that disagree.');
    if (c.appeal) {
      const a = c.appeal;
      ordered(c.decision.at, a.at, where + ' appeal');
      if (c.decision.outcome === 'approved' || !rules.within(a.at, time.localDate(c.decision.at, zone), r.appeal_days, zone)) bad(where + ' was appealed outside the appeal period.');
      if ((s === 'appeal_decided') !== (a.decided_at !== null)) bad(where + ' has a status and an appeal decision that disagree.');
      if (a.decided_at !== null) {
        ordered(a.at, a.decided_at, where + ' appeal decision');
        rule(where + ' appeal decision', () => {
          const result = rules.checkRevision(c, data, {outcome:a.outcome, ...(a.basis || {}), payout_on:a.payout_on ?? undefined}, a.decided_at);
          if (JSON.stringify(result && [result.categories, result.total_cents]) !== JSON.stringify(a.outcome === 'revised' ? [a.categories, a.total_cents] : null)) {
            fail('invalid_value', 'The amounts differ from those its basis computes.');
          }
          if (a.outcome === 'affirmed' && (a.basis !== null || a.categories !== null || a.total_cents !== null)) fail('invalid_value', 'An affirmed decision stores no amounts.');
        });
      } else if (a.outcome !== null || a.basis !== null || a.categories !== null || a.total_cents !== null || a.payout_on !== null) bad(where + ' has appeal results before the appeal was decided.');
    }
    history(c.history, c.created_at, where);
  }

  // Notices and counters.
  for (const n of data.notices) {
    if (n.id !== noticeId(n)) bad('Notice ' + n.id + ' does not match its content.');
    past(n.at, 'Notice ' + n.id);
  }
  // IDs that tools create come from these counters, so a counter may not lag behind.
  for (const id of [...data.policies, ...layers, ...data.claims, ...data.claims.flatMap(x => x.lines), ...documents].map(x => x.id)) {
    const [kind, n] = id.split('-');
    if (Number(n) > data.counters[kind]) bad('Counter ' + kind + ' is behind ID ' + id + '.');
  }
}

const records = data => [...data.policies, ...data.claims];
const objects = data => records(data).map(x => x.id);
// Stored document bytes belong to their policy or claim; Core grants reads through that parent.
function assetReferences(data) {
  const refs = (list, objectType) => list.flatMap(x => x.documents.filter(doc => doc.asset_id !== null)
    .map(doc => ({asset_id:doc.asset_id, object_id:x.id, object_type:objectType})));
  return [...refs(data.policies, 'policy'), ...refs(data.claims, 'claim')];
}
module.exports = {validateSeed, records, objects, references:() => [], assetReferences};
