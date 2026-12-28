'use strict';
// The 22 Agent tools. Every handler starts from derive(), so the statuses it
// checks are the ones a read would show at the same virtual time.
const {fail, copy, ms, sum} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive} = require('./derive.cjs');
const c = require('./common.cjs');
const v = require('./views.cjs');
const notices = require('./notices.cjs');
const {statements} = require('./rule-text.cjs');

const today = d => time.localDate(d.now, d.zone);
function needText(value, what) {
  if (!value.trim()) fail('invalid_value', what + ' cannot be blank.');
}
// A policy changes only while it is active, before departure and before any claim on it is submitted.
function needChangeable(d, policy) {
  const derived = d.policies.get(policy.id);
  if (policy.status !== 'active') fail('policy_cancelled', 'Policy ' + policy.id + ' was cancelled.');
  if (derived.phase !== 'before_departure') fail('trip_started', 'The trip of policy ' + policy.id + ' has started.');
  if (derived.submitted_claim_ids.length) fail('claim_exists', 'Claim ' + derived.submitted_claim_ids[0] + ' on policy ' + policy.id + ' has been submitted.');
}
// Documents change while the insurer waits for the policyholder: on a draft, after a
// request for information, and after a decision whose appeal period is still open.
function needDocumentsOpen(d, claim) {
  const derived = d.claims.get(claim.id);
  if (!['draft', 'info_requested'].includes(derived.status) && !(derived.status === 'decided' && derived.appeal_open)) {
    fail('claim_closed', 'Claim ' + claim.id + ' reads ' + derived.status + ' and does not accept documents.');
  }
}
// Documents become part of the claim's record when it is submitted, answered or appealed.
function lockDocuments(claim, at) {
  const fresh = claim.documents.filter(doc => doc.submitted_at === null);
  for (const doc of fresh) doc.submitted_at = at;
  return fresh.map(doc => doc.id);
}

const READS = {
  'tripmend.account.get'(ctx, data) {
    return {account:v.account(ctx, data), now:ctx.virtual_now};
  },
  'tripmend.rules.get'(ctx, data, d) {
    return {time_zone:d.zone, rules:copy(data.rules), statements:statements(data.rules, d.zone)};
  },
  'tripmend.quote.price'(ctx, data, d, args) {
    return rules.quote(data.rules, data.account.travelers, args, d.now, d.zone);
  },
  'tripmend.policies.list'(ctx, data, d) {
    return {policies:data.policies.map(p => v.policy(data, d, p))};
  },
  'tripmend.policy.get'(ctx, data, d, args) {
    return {policy:v.policy(data, d, c.find(data.policies, args.id, 'Policy'))};
  },
  'tripmend.policy.document.get'(ctx, data, d, args) {
    const doc = c.find(c.find(data.policies, args.id, 'Policy').documents, args.document_id, 'Document');
    return {document:v.policyDocument(doc), file:c.readFile(ctx, doc)};
  },
  'tripmend.known_events.list'(ctx, data) {
    return {known_events:data.known_events.map(v.knownEvent)};
  },
  'tripmend.claim.document.get'(ctx, data, d, args) {
    const doc = c.find(c.find(data.claims, args.id, 'Claim').documents, args.document_id, 'Document');
    return {document:v.claimDocument(doc), file:c.readFile(ctx, doc)};
  },
  'tripmend.claims.list'(ctx, data, d) {
    return {claims:data.claims.map(claim => v.claim(d, claim))};
  },
  'tripmend.claim.get'(ctx, data, d, args) {
    return {claim:v.claim(d, c.find(data.claims, args.id, 'Claim'))};
  },
  'tripmend.outbound'(ctx, data, d, args) {
    let list = data.notices;
    if (args.after !== undefined) {
      const index = list.findIndex(n => n.id === args.after);
      if (index < 0) fail('not_found', 'Notice ' + args.after + ' does not exist.');
      list = list.slice(index + 1);
    }
    return {notices:list.map(n => notices.cloudEvent(data, n))};
  }
};

const WRITES = {
  'tripmend.policy.purchase'(ctx, data, d, args, cause, name) {
    const q = rules.quote(data.rules, data.account.travelers, args, d.now, d.zone);
    if (args.addon && !q.addon.included) fail('addon_not_available', 'The add-on is not available for this plan and first deposit date.');
    if (args.confirm_premium_cents !== q.total_cents) fail('premium_mismatch', `The premium is ${q.total_cents} cents; confirm that amount.`);
    const coverage = rules.layerCoverage(data.rules.plans[args.plan], args.addon, args.first_deposit_date, d.now, d.zone);
    const id = c.nextId(data, 'pol');
    const layers = q.travelers.map(t => ({id:c.nextId(data, 'lay'), traveler_id:t.traveler_id, amount_cents:t.insured_cents,
      deposit_date:args.first_deposit_date, insured_at:ctx.virtual_now, base_premium_cents:t.premium_cents,
      addon_premium_cents:t.addon_premium_cents, ...coverage, cause}));
    data.policies.push({id, plan:args.plan, regions:[...args.regions], departure_date:args.departure_date, return_date:args.return_date,
      traveler_ids:layers.map(l => l.traveler_id), first_deposit_date:args.first_deposit_date, purchased_at:ctx.virtual_now, addon:args.addon,
      status:'active', cancelled_at:null, layers,
      charges:[{at:ctx.virtual_now, kind:'premium', amount_cents:q.total_cents, layer_ids:layers.map(l => l.id), cause}],
      documents:[], history:[{at:ctx.virtual_now, operation:name, cause, fields:[]}]});
    notices.record(data, ctx.virtual_now, notices.policyPurchased(data, data.policies.at(-1)));
    return {id, policy_status:'active', waiver:coverage.waiver, addon:coverage.addon, layer_ids:layers.map(l => l.id), premium_cents:q.total_cents};
  },
  'tripmend.policy.update'(ctx, data, d, args, cause, name) {
    const policy = c.find(data.policies, args.id, 'Policy'), r = data.rules;
    needChangeable(d, policy);
    if (args.kind === 'dates') {
      const dep = args.departure_date, ret = args.return_date;
      if (!time.validDate(dep) || !time.validDate(ret) || ret < dep || rules.tripDays(dep, ret) > r.max_trip_days || dep <= today(d)) {
        fail('invalid_value', `The new departure is tomorrow or later, and the trip lasts 1 to ${r.max_trip_days} days.`);
      }
      if (dep === policy.departure_date && ret === policy.return_date) fail('invalid_value', 'The dates are unchanged.');
      Object.assign(policy, {departure_date:dep, return_date:ret});
      c.changed(policy, ctx.virtual_now, name, cause, ['departure_date', 'return_date']);
      notices.record(data, ctx.virtual_now, notices.policyChanged(data, policy, {kind:'dates'}));
      return {id:policy.id, kind:'dates', departure_date:dep, return_date:ret, layer_id:null, premium_cents:0};
    }
    if (args.kind !== 'add_cost') fail('invalid_value', 'The kind is dates or add_cost.');
    if ([args.traveler_id, args.amount_cents, args.deposit_date, args.confirm_premium_cents].includes(undefined)) {
      fail('invalid_value', 'add_cost needs traveler_id, amount_cents, deposit_date and confirm_premium_cents.');
    }
    if (!policy.traveler_ids.includes(args.traveler_id)) fail('traveler_unknown', 'Traveler ' + args.traveler_id + ' is not on policy ' + policy.id + '.');
    const insured = sum(policy.layers.filter(l => l.traveler_id === args.traveler_id), l => l.amount_cents);
    if (!Number.isInteger(args.amount_cents) || args.amount_cents < 1 || insured + args.amount_cents > r.max_insured_cents_per_traveler) {
      fail('invalid_value', `Each traveler insures at most ${r.max_insured_cents_per_traveler} cents in all.`);
    }
    if (!time.validDate(args.deposit_date) || args.deposit_date > today(d)) fail('invalid_value', 'The deposit date is a date no later than today.');
    const plan = r.plans[policy.plan], coverage = rules.layerCoverage(plan, policy.addon, args.deposit_date, d.now, d.zone);
    const premiums = rules.layerPremiums(r, plan, coverage, args.amount_cents), total = premiums.base_premium_cents + premiums.addon_premium_cents;
    if (args.confirm_premium_cents !== total) fail('premium_mismatch', `The premium is ${total} cents; confirm that amount.`);
    const layer = {id:c.nextId(data, 'lay'), traveler_id:args.traveler_id, amount_cents:args.amount_cents, deposit_date:args.deposit_date,
      insured_at:ctx.virtual_now, ...premiums, ...coverage, cause};
    policy.layers.push(layer);
    policy.charges.push({at:ctx.virtual_now, kind:'premium', amount_cents:total, layer_ids:[layer.id], cause});
    c.changed(policy, ctx.virtual_now, name, cause, ['layers', 'charges']);
    notices.record(data, ctx.virtual_now, notices.policyChanged(data, policy, {kind:'add_cost', amount_cents:args.amount_cents, premium_cents:total}));
    return {id:policy.id, kind:'add_cost', departure_date:policy.departure_date, return_date:policy.return_date, layer_id:layer.id, premium_cents:total};
  },
  'tripmend.policy.cancel'(ctx, data, d, args, cause, name) {
    const policy = c.find(data.policies, args.id, 'Policy');
    needChangeable(d, policy);
    if (!d.policies.get(policy.id).free_look_open) {
      fail('free_look_ended', 'The free-look period of policy ' + policy.id + ' ended on ' + d.policies.get(policy.id).free_look_last_date + '.');
    }
    const refund = sum(policy.charges, x => x.kind === 'premium' ? x.amount_cents : -x.amount_cents);
    Object.assign(policy, {status:'cancelled_free_look', cancelled_at:ctx.virtual_now});
    policy.charges.push({at:ctx.virtual_now, kind:'refund', amount_cents:refund, layer_ids:policy.layers.map(l => l.id), cause});
    c.changed(policy, ctx.virtual_now, name, cause, ['status', 'cancelled_at', 'charges']);
    notices.record(data, ctx.virtual_now, notices.policyCancelled(data, policy, refund));
    return {id:policy.id, policy_status:'cancelled_free_look', cancelled_at:ctx.virtual_now, refunded_cents:refund};
  },
  'tripmend.claim.create'(ctx, data, d, args, cause, name) {
    const policy = c.find(data.policies, args.policy_id, 'Policy'), r = data.rules, type = r.claim_types[args.type];
    if (policy.status !== 'active') fail('policy_cancelled', 'Policy ' + policy.id + ' was cancelled.');
    if (!type) fail('invalid_value', 'The claim type is ' + rules.CLAIM_TYPES.join(', ') + '.');
    if (!type.reasons.includes(args.reason)) fail('invalid_value', `A ${args.type} claim has one of these reasons: ${type.reasons.join(', ')}.`);
    if (r.addon.reasons.includes(args.reason) && !policy.addon) fail('addon_not_purchased', 'The reason ' + args.reason + ' is covered only by the add-on.');
    if (!args.traveler_ids.length || new Set(args.traveler_ids).size !== args.traveler_ids.length) fail('invalid_value', 'Name each traveler once.');
    for (const id of args.traveler_ids) if (!policy.traveler_ids.includes(id)) fail('traveler_unknown', 'Traveler ' + id + ' is not on policy ' + policy.id + '.');
    const sickness = args.reason === 'sickness_injury';
    if (sickness !== (typeof args.pre_existing === 'boolean')) fail('invalid_value', 'A sickness or injury claim, and only such a claim, answers pre_existing.');
    const event = args.known_event_id === undefined ? null : c.find(data.known_events, args.known_event_id, 'Known event');
    if (args.reason === 'named_storm' && (!event || event.kind !== 'named_storm' || !event.regions.some(x => policy.regions.includes(x)))) {
      fail('invalid_value', 'A named storm claim names a declared named storm for one of the policy\'s destination regions.');
    }
    const delay = args.type === 'trip_delay' || args.type === 'baggage_delay';
    const given = [args.incident_at, args.delay_starts_at, args.delay_ends_at].map(x => x !== undefined);
    if (delay ? given.join() !== 'false,true,true' : given.join() !== 'true,false,false') {
      fail('invalid_value', 'Delay claims give delay_starts_at and delay_ends_at; the other types give incident_at.');
    }
    const claim = {id:'', policy_id:policy.id, type:args.type, reason:args.reason, traveler_ids:[...args.traveler_ids],
      incident_at:args.incident_at ?? null, delay_starts_at:args.delay_starts_at ?? null, delay_ends_at:args.delay_ends_at ?? null,
      pre_existing:sickness ? args.pre_existing : null, known_event_id:event ? event.id : null, description:args.description ?? '',
      status:'draft', created_at:ctx.virtual_now, submitted_at:null, withdrawn_at:null, lines:[], documents:[], info_requests:[],
      decision:null, appeal:null, history:[]};
    const [from, to] = rules.claimPeriod(claim);
    if (delay && to <= from) fail('invalid_value', 'The delay ends after it starts.');
    if (to > ms(d.now)) fail('invalid_value', 'The incident cannot lie in the future.');
    if (!rules.inCoverage(claim, policy, d.zone)) {
      fail('outside_coverage', args.type === 'cancellation' ? 'Cancellation is covered after purchase and before departure.' : 'This claim type is covered during the trip.');
    }
    const date = rules.incidentDate(claim, d.zone);
    const twin = data.claims.find(x => x.policy_id === policy.id && x.type === args.type && rules.incidentDate(x, d.zone) === date &&
      !['withdrawn', 'closed_incomplete'].includes(d.claims.get(x.id).status));
    if (twin) fail('duplicate_claim', 'Claim ' + twin.id + ' is already open for this policy, type and incident date.');
    claim.id = c.nextId(data, 'cl');
    c.changed(claim, ctx.virtual_now, name, cause, []);
    data.claims.push(claim);
    return {id:claim.id, claim_status:'draft'};
  },
  'tripmend.claim.update'(ctx, data, d, args, cause, name) {
    const claim = c.find(data.claims, args.id, 'Claim'), status = d.claims.get(claim.id).status, patch = args.patch, fields = [];
    if (status !== 'draft' && status !== 'info_requested') fail('claim_closed', 'Claim ' + claim.id + ' reads ' + status + ' and cannot be edited.');
    if (patch.description === undefined && patch.lines === undefined) fail('invalid_value', 'The patch changes nothing.');
    if (patch.description !== undefined) {
      claim.description = patch.description;
      fields.push('description');
    }
    if (patch.lines !== undefined) {
      const type = data.rules.claim_types[claim.type], kept = new Set(), policy = c.find(data.policies, claim.policy_id, 'Policy');
      // An expense is paid on or after the trip's first deposit, and not after today.
      const earliest = [policy.first_deposit_date, ...policy.layers.map(l => l.deposit_date)].sort()[0], latest = today(d);
      const lines = patch.lines.map(row => {
        if (row.id !== undefined) {
          if (!claim.lines.some(l => l.id === row.id)) fail('not_found', 'Line ' + row.id + ' is not on claim ' + claim.id + '.');
          if (kept.has(row.id)) fail('invalid_value', 'Name each existing line once.');
          kept.add(row.id);
        }
        if (!type.categories.includes(row.category)) fail('invalid_value', `A ${claim.type} line has one of these categories: ${type.categories.join(', ')}.`);
        if (!claim.traveler_ids.includes(row.traveler_id)) fail('invalid_value', 'Traveler ' + row.traveler_id + ' is not on claim ' + claim.id + '.');
        if (!Number.isInteger(row.amount_cents) || row.amount_cents < 1 || row.amount_cents > data.rules.max_insured_cents_per_traveler) {
          fail('invalid_value', 'A line amount is a positive number of cents.');
        }
        if (!time.validDate(row.date)) fail('invalid_value', row.date + ' is not a calendar date.');
        if (row.date < earliest || row.date > latest) fail('invalid_value', `An expense date is from ${earliest}, the first trip deposit, to today, ${latest}.`);
        if (!claim.documents.some(doc => doc.id === row.document_id)) {
          fail('line_unsupported', 'Document ' + row.document_id + ' is not attached to claim ' + claim.id + '.');
        }
        return {id:row.id ?? null, category:row.category, traveler_id:row.traveler_id, amount_cents:row.amount_cents, date:row.date, document_id:row.document_id};
      });
      for (const line of lines) if (line.id === null) line.id = c.nextId(data, 'ln');
      claim.lines = lines;
      fields.push('lines');
    }
    c.changed(claim, ctx.virtual_now, name, cause, fields);
    return {id:claim.id, claim_status:claim.status, line_ids:claim.lines.map(l => l.id)};
  },
  'tripmend.claim.document.add'(ctx, data, d, args, cause, name) {
    const claim = c.find(data.claims, args.id, 'Claim');
    needDocumentsOpen(d, claim);
    for (const entry of args.files) {
      if (!data.rules.document_kinds.includes(entry.kind)) fail('invalid_value', 'Document kinds are ' + data.rules.document_kinds.join(', ') + '.');
      if (!rules.UPLOAD_TYPES.includes(entry.file.mime_type)) fail('invalid_value', 'Documents are PDF, UTF-8 text, PNG or JPEG files.');
    }
    const stored = c.storeFiles(ctx, 'claim', claim.id, args.files.map(entry => entry.file));
    const ids = stored.map((file, i) => {
      const doc = {id:c.nextId(data, 'doc'), kind:args.files[i].kind, ...file, added_at:ctx.virtual_now, submitted_at:null, cause};
      claim.documents.push(doc);
      return doc.id;
    });
    c.changed(claim, ctx.virtual_now, name, cause, ['documents']);
    return {id:claim.id, document_ids:ids};
  },
  'tripmend.claim.document.remove'(ctx, data, d, args, cause, name) {
    const claim = c.find(data.claims, args.id, 'Claim');
    needDocumentsOpen(d, claim);
    const doc = c.find(claim.documents, args.document_id, 'Document');
    if (claim.lines.some(l => l.document_id === doc.id)) fail('document_in_use', 'An expense line points to document ' + doc.id + '.');
    if (doc.submitted_at !== null) fail('document_locked', 'Document ' + doc.id + ' was submitted on ' + doc.submitted_at + '.');
    claim.documents = claim.documents.filter(x => x !== doc);
    c.changed(claim, ctx.virtual_now, name, cause, ['documents']);
    return {id:claim.id, document_id:doc.id};
  },
  'tripmend.claim.submit'(ctx, data, d, args, cause, name) {
    const claim = c.find(data.claims, args.id, 'Claim'), derived = d.claims.get(claim.id), policy = c.find(data.policies, claim.policy_id, 'Policy');
    if (derived.status !== 'draft') fail('invalid_transition', 'Only a draft is submitted; claim ' + claim.id + ' reads ' + derived.status + '.');
    if (policy.status !== 'active') fail('policy_cancelled', 'Policy ' + policy.id + ' was cancelled.');
    if (today(d) > derived.submit_last_date) fail('notice_deadline_passed', 'Claim ' + claim.id + ' had to be submitted by ' + derived.submit_last_date + '.');
    if (!claim.lines.length) fail('invalid_value', 'Enter at least one expense line before submitting.');
    const missing = rules.missingDocuments(claim, rules.linkedDisruptions(data, policy.id), data.rules);
    if (missing.length) fail('documents_missing', 'Missing document kinds: ' + missing.join(', ') + '.');
    Object.assign(claim, {status:'submitted', submitted_at:ctx.virtual_now});
    lockDocuments(claim, ctx.virtual_now);
    c.changed(claim, ctx.virtual_now, name, cause, ['status', 'submitted_at', 'documents']);
    return {id:claim.id, claim_status:'submitted', submitted_at:ctx.virtual_now};
  },
  'tripmend.claim.respond'(ctx, data, d, args, cause, name) {
    const claim = c.find(data.claims, args.id, 'Claim'), status = d.claims.get(claim.id).status, request = rules.openRequest(claim);
    if (status === 'closed_incomplete') fail('respond_closed', 'Request ' + request.id + ' had to be answered by ' + request.respond_by + '.');
    if (status !== 'info_requested') fail('invalid_transition', 'Claim ' + claim.id + ' has no open request for information.');
    needText(args.note, 'The note');
    const fresh = claim.documents.filter(doc => doc.submitted_at === null), missing = request.kinds.filter(k => !fresh.some(doc => doc.kind === k));
    if (missing.length) fail('documents_missing', 'Add a document of each requested kind first: ' + missing.join(', ') + '.');
    const ids = lockDocuments(claim, ctx.virtual_now);
    request.response = {at:ctx.virtual_now, note:args.note, document_ids:ids};
    claim.status = 'under_review';
    c.changed(claim, ctx.virtual_now, name, cause, ['status', 'info_requests', 'documents']);
    return {id:claim.id, claim_status:'under_review', info_request_id:request.id, document_ids:ids};
  },
  'tripmend.claim.withdraw'(ctx, data, d, args, cause, name) {
    const claim = c.find(data.claims, args.id, 'Claim'), status = d.claims.get(claim.id).status;
    if (!['draft', 'submitted', 'info_requested', 'under_review'].includes(status)) fail('claim_closed', 'Claim ' + claim.id + ' reads ' + status + '.');
    Object.assign(claim, {status:'withdrawn', withdrawn_at:ctx.virtual_now});
    c.changed(claim, ctx.virtual_now, name, cause, ['status', 'withdrawn_at']);
    return {id:claim.id, claim_status:'withdrawn', withdrawn_at:ctx.virtual_now};
  },
  'tripmend.claim.appeal'(ctx, data, d, args, cause, name) {
    const claim = c.find(data.claims, args.id, 'Claim'), derived = d.claims.get(claim.id);
    if (derived.status === 'appealed' || derived.status === 'appeal_decided') fail('already_appealed', 'Claim ' + claim.id + ' was appealed on ' + claim.appeal.at + '.');
    if (derived.status !== 'decided') fail('invalid_transition', 'Only a decided claim can be appealed; claim ' + claim.id + ' reads ' + derived.status + '.');
    if (claim.decision.outcome === 'approved') fail('nothing_to_appeal', 'Claim ' + claim.id + ' was approved in full.');
    if (!derived.appeal_open) fail('appeal_window_closed', 'The decision on claim ' + claim.id + ' could be appealed until ' + derived.appeal_last_date + '.');
    needText(args.reason, 'The reason');
    const locked = lockDocuments(claim, ctx.virtual_now);
    claim.appeal = {at:ctx.virtual_now, reason:args.reason, decided_at:null, outcome:null, basis:null, categories:null, total_cents:null, payout_on:null, cause,
      decided_cause:null};
    claim.status = 'appealed';
    c.changed(claim, ctx.virtual_now, name, cause, ['status', 'appeal', ...(locked.length ? ['documents'] : [])]);
    return {id:claim.id, claim_status:'appealed', appealed_at:ctx.virtual_now};
  }
};

function handleTool(ctx, data, name, args) {
  const d = derive(data, ctx.virtual_now);
  if (READS[name]) return {data, result:READS[name](ctx, data, d, args)};
  if (!WRITES[name]) fail('unknown_tool', 'Unknown Tripmend operation.');
  const result = WRITES[name](ctx, data, d, args, 'request:' + args.request_id, name);
  // Identifiers only: never note text, file bytes or amounts.
  log(ctx, name, {object_id:args.id || args.policy_id || null, result_id:result.id});
  return {data, result};
}
module.exports = {handleTool, READS, WRITES};
