'use strict';
/*
 * Seed validation and the record hooks Core calls. Core runs validateSeed after its JSON Schema
 * check (schemas/seed.schema.json) at load, and again after every write and event; any failure
 * throws invalid_seed and the state stays as it was. The steps:
 *   1. account_id and owner_person_id match the binding; every person_id is a bound person;
 *   2. IDs are unique across the seed and every reference resolves;
 *   3. common services, plan versions, rules and members' coverage dates are consistent (checkPlans);
 *   4-5. paid lines lie inside coverage and keep their limits and age bands (checkPaidLines);
 *   6. claim and estimate fields agree with their status (checkStatuses).
 * Step 6 runs right after step 2, so that steps 4-5 read only well-formed claim lines.
 */
const {fail, OUT_OF_NETWORK, limitText} = require('./contract.cjs');
const {isDate} = require('./engine/dates.cjs');
const plan = require('./engine/plan.cjs');
const coverage = require('./engine/coverage.cjs');
const history = require('./engine/history.cjs');
const payable = require('./engine/payable.cjs');

const invalid = message => fail('invalid_seed', message);

/** Every business record that carries an id, in a fixed order. */
function records(data) {
  return [...data.members, ...data.services, ...data.claims, ...data.estimates, ...data.threads,
    ...data.documents, ...data.notices];
}

/** The IDs of records(data), same length and order. */
function objects(data) {
  return records(data).map(r => r.id);
}

/**
 * Every ID in the seed: the practice, its providers, the networks, procedures, plans and plan
 * versions, and every record. Step 2 requires them to be unique, and a new object's ID
 * (contract.nextId) is chosen outside them.
 */
function allIds(data) {
  return [data.practice, ...data.practice.providers, ...data.networks, ...data.procedures, ...data.plans,
    ...data.plans.flatMap(p => p.versions), ...records(data)].map(x => x.id);
}

/** No record points into another App. */
function references() {
  return [];
}

/** Plan booklets are text; the App has no assets. */
function assetReferences() {
  return [];
}

// Step 1 ---------------------------------------------------------------------------------------
function checkBinding(ctx, data) {
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  const bound = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id &&
    a.owner_person_id === data.owner_person_id);
  if (!bound || !people.has(data.owner_person_id)) invalid('The practice account and its portal user must be declared in the binding.');
  for (const holder of [...data.practice.providers, ...data.members]) {
    if (holder.person_id !== undefined && !people.has(holder.person_id)) invalid(holder.id + ' names a person who is not in the binding.');
  }
}

// Step 2 ---------------------------------------------------------------------------------------
function checkReferences(data) {
  try {
    new Intl.DateTimeFormat('en-US', {timeZone: data.timezone});
  } catch {
    invalid('timezone ' + data.timezone + ' is not an IANA time zone.');
  }
  const seen = new Set();
  for (const id of allIds(data)) {
    if (seen.has(id)) invalid('The ID ' + id + ' is used twice.');
    seen.add(id);
  }
  if (seen.has(OUT_OF_NETWORK)) invalid(OUT_OF_NETWORK + ' is reserved for the out-of-network view.');

  const byId = list => new Map(list.map(x => [x.id, x]));
  const procedures = byId(data.procedures), networks = byId(data.networks), plans = byId(data.plans);
  const members = byId(data.members), providers = byId(data.practice.providers);
  const claims = byId(data.claims), estimates = byId(data.estimates);
  const need = (map, id, where) => {
    if (!map.has(id)) invalid(where + ' names ' + id + ', which does not exist.');
    return map.get(id);
  };

  data.insurer.common_service_ids.forEach(id => need(procedures, id, 'insurer.common_service_ids'));
  const planViews = new Map();
  for (const plan of data.plans) {
    plan.network_ids.forEach(id => need(networks, id, plan.id));
    const views = new Set([...plan.network_ids, OUT_OF_NETWORK]);
    planViews.set(plan.id, views);
    const inViews = (keys, where) => keys.forEach(k => { if (!views.has(k)) invalid(where + ' names ' + k + ', which is not a view of ' + plan.id + '.'); });
    for (const version of plan.versions) {
      inViews(Object.keys(version.views), version.id);
      for (const [procedureId, rule] of Object.entries(version.rules)) {
        need(procedures, procedureId, version.id + ' rules');
        inViews(Object.keys(rule.allowed_cents), version.id + ' ' + procedureId);
        inViews(Object.keys(rule.pct_override || {}), version.id + ' ' + procedureId);
      }
    }
  }
  for (const m of data.members) {
    need(plans, m.plan_id, m.id);
    const subscriber = need(members, m.subscriber_id, m.id);
    if ((m.relationship === 'subscriber') !== (m.subscriber_id === m.id) || subscriber.subscriber_id !== subscriber.id) {
      invalid(m.id + ': a subscriber carries its own ID as subscriber_id, and every other member a subscriber\'s ID.');
    }
  }
  for (const s of data.services) {
    need(members, s.member_id, s.id);
    need(procedures, s.procedure_id, s.id);
  }
  for (const x of [...data.claims, ...data.estimates]) {
    const member = need(members, x.member_id, x.id);
    need(providers, x.provider_id, x.id);
    x.lines.forEach(l => need(procedures, l.procedure_id, x.id));
    if (x.network_id !== undefined && !planViews.get(member.plan_id).has(x.network_id)) {
      invalid(x.id + ' was priced under ' + x.network_id + ', which is not a view of the member\'s plan.');
    }
  }
  const about = {member: members, claim: claims, estimate: estimates};
  for (const t of data.threads) if (t.about) need(about[t.about.kind], t.about.id, t.id);
  for (const d of data.documents) need(plans, d.plan_id, d.id);
}

// Steps 3 to 5 ------------------------------------------------------------------------------------
const calendarDay = (value, where) => {
  if (!isDate(value)) invalid(where + ' is not a calendar date: ' + value + '.');
};
const underAge = age => (age === null ? 'no age limit' : 'under age ' + age);

/**
 * Step 3: the insurer's common services are distinct; each plan's versions start on different
 * calendar dates and have figures for every view of the plan; every rule has an allowed amount and a
 * rate in every view (orthodontic terms, for an orthodontic procedure), a count unless its period is
 * none and months exactly when its period is rolling; each view's orthodontic age limit is the
 * orthodontic rule's max_age + 1 (or both are absent), and a view has orthodontic terms only when a
 * rule is orthodontic, and has no min_age; min_age is not above max_age; a procedure's limit stays per member or per
 * tooth in every version; a member's dates are calendar dates, date_of_birth is not after
 * effective_on, effective_on is not before the plan's first version and terminated_on is not before
 * effective_on; a dependent is on the subscriber's plan.
 */
function checkPlans(data) {
  const common = data.insurer.common_service_ids;
  common.forEach((id, i) => { if (common.indexOf(id) !== i) invalid('insurer.common_service_ids lists ' + id + ' twice.'); });
  const procedures = new Map(data.procedures.map(p => [p.id, p]));
  const firstStart = new Map();
  for (const p of data.plans) {
    const views = plan.viewIds(p);
    const starts = new Set(), perOf = new Map();
    for (const version of p.versions) {
      calendarDay(version.effective_from, version.id + ' effective_from');
      if (starts.has(version.effective_from)) invalid(p.id + ' has two versions starting on ' + version.effective_from + '.');
      starts.add(version.effective_from);
      for (const view of views) {
        if (!Object.hasOwn(version.views, view)) invalid(version.id + ' has no figures for the view ' + view + '.');
      }
      for (const [procedureId, rule] of Object.entries(version.rules)) {
        const where = version.id + ' ' + procedureId;
        const procedure = procedures.get(procedureId);
        for (const view of views) {
          if (!Object.hasOwn(rule.allowed_cents, view)) invalid(where + ' has no allowed amount for the view ' + view + '.');
          if (procedure.orthodontic && !version.views[view].ortho) invalid(where + ': the view ' + view + ' has no orthodontic terms.');
          if (plan.corvanePct(version, view, procedure) === null) invalid(where + ' has no rate for the view ' + view + '.');
        }
        const limit = rule.limit, rolling = limit.period === 'rolling_months';
        if (limit.min_age != null && limit.max_age != null && limit.min_age > limit.max_age) {
          invalid(where + ': min_age ' + limit.min_age + ' is above max_age ' + limit.max_age + '.');
        }
        if (perOf.has(procedureId) && perOf.get(procedureId) !== limit.per) {
          invalid(where + ' is limited per ' + limit.per + ', but an earlier version limits it per ' + perOf.get(procedureId) + '.');
        }
        perOf.set(procedureId, limit.per);
        if (limit.period !== 'none' && limit.count == null) invalid(where + ': a limit per ' + limit.period + ' needs a count.');
        if (limit.period === 'none' && limit.count != null) invalid(where + ': a limit with period none takes no count.');
        if (rolling && limit.months == null) invalid(where + ': a rolling limit needs months.');
        if (!rolling && limit.months != null) invalid(where + ': only a rolling limit takes months.');
      }
      // The orthodontic age limit is stored twice: the view's age_limit, which the summary prints, and
      // the orthodontic rule's max_age, which the engine applies. age_limit is max_age + 1, or both are absent.
      const orthodontic = Object.keys(version.rules).filter(id => procedures.get(id).orthodontic);
      for (const id of orthodontic) {
        if (version.rules[id].limit.min_age != null) invalid(version.id + ' ' + id + ': an orthodontic rule takes no min_age.');
      }
      for (const view of views) {
        const terms = version.views[view].ortho;
        if (terms && !orthodontic.length) invalid(version.id + ' ' + view + ' has orthodontic terms, but no orthodontic procedure is covered.');
        for (const id of orthodontic) {
          const ageLimit = terms.age_limit ?? null, maxAge = version.rules[id].limit.max_age ?? null;
          if (ageLimit === (maxAge === null ? null : maxAge + 1)) continue;
          invalid(version.id + ' ' + view + ': the orthodontic terms say ' + underAge(ageLimit) + ', but ' + id + ' says ' +
            underAge(maxAge === null ? null : maxAge + 1) + '.');
        }
      }
    }
    firstStart.set(p.id, [...starts].sort()[0]);
  }
  const plansOf = new Map(data.members.map(m => [m.id, m.plan_id]));
  for (const m of data.members) {
    if (m.plan_id !== plansOf.get(m.subscriber_id)) {
      invalid(m.id + ' is on ' + m.plan_id + ', but its subscriber ' + m.subscriber_id + ' is on ' + plansOf.get(m.subscriber_id) + '.');
    }
    calendarDay(m.date_of_birth, m.id + ' date_of_birth');
    calendarDay(m.effective_on, m.id + ' effective_on');
    if (m.date_of_birth > m.effective_on) invalid(m.id + ' is covered from ' + m.effective_on + ', before birth on ' + m.date_of_birth + '.');
    if (m.terminated_on !== undefined) calendarDay(m.terminated_on, m.id + ' terminated_on');
    const first = firstStart.get(m.plan_id);
    if (m.effective_on < first) invalid(m.id + ' is covered from ' + m.effective_on + ', before its plan starts on ' + first + '.');
    if (m.terminated_on !== undefined && m.terminated_on < m.effective_on) {
      invalid(m.id + ' ends coverage on ' + m.terminated_on + ', before it starts on ' + m.effective_on + '.');
    }
  }
}

/** A paid line as messages name it: the service ID, or the claim ID and line number. */
const source = line => line.source.id + (line.source.kind === 'claim' ? ' line ' + line.source.line_no : '');

/**
 * Steps 4 and 5, member by member. Step 4: every paid line (history.paidLines) lies inside the
 * member's coverage and has a rule in the member's plan version on its date, and a service's paid
 * and deductible amounts together do not exceed its allowed amount. Step 5: the lines are
 * grouped by procedure, and by tooth under a per-tooth limit (a line with no tooth under such a limit
 * is a group of its own), and every group passes payable.groupHolds. Each member is read from a slice
 * of data holding only that member's services and claims, so the pass stays linear.
 */
function checkPaidLines(data) {
  const slices = new Map(data.members.map(m => [m.id, {services: [], claims: []}]));
  for (const s of data.services) slices.get(s.member_id).services.push(s);
  for (const c of data.claims) slices.get(c.member_id).claims.push(c);
  const plans = new Map(data.plans.map(p => [p.id, p]));
  for (const member of data.members) {
    const slice = {...data, ...slices.get(member.id)};
    const memberPlan = plans.get(member.plan_id);
    const ruleOn = line => {
      const version = plan.versionOn(memberPlan, line.date);
      return version && plan.procedureRule(version, line.procedure_id);
    };
    const groups = new Map();
    for (const line of history.paidLines(slice, member.id)) {
      calendarDay(line.date, source(line) + ' date');
      if (coverage.statusOn(member, line.date) !== 'active') {
        invalid(source(line) + ' was paid on ' + line.date + ', outside the coverage of ' + member.id + '.');
      }
      if (line.source.kind === 'service' && line.paid_cents + line.deductible_cents > line.allowed_cents) {
        invalid(source(line) + ' pays ' + line.paid_cents + ' and applies ' + line.deductible_cents + ' to the deductible, more than its allowed ' +
          line.allowed_cents + ' cents.');
      }
      const rule = ruleOn(line);
      if (!rule) invalid(source(line) + ': the plan of ' + member.id + ' has no rule for ' + line.procedure_id + ' on ' + line.date + '.');
      const key = rule.limit.per !== 'tooth' ? line.procedure_id : line.tooth === null ? line : line.procedure_id + ' ' + line.tooth;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(line);
    }
    for (const group of groups.values()) {
      const held = payable.groupHolds(slice, member, group);
      if (held.ok) continue;
      const line = held.line, limit = ruleOn(line).limit;
      invalid(source(line) + ': ' + line.procedure_id + ' on ' + line.date + (held.reason === 'age'
        ? ' is outside the age limit of ' + member.id + ' (' + limitText(limit) + ').'
        : ' breaks the limit of ' + member.id + ' (' + limitText(limit) + ').'));
    }
  }
}

// Step 6 ---------------------------------------------------------------------------------------
const PRICED = ['outcome', 'allowed_cents', 'deductible_cents', 'paid_cents', 'patient_cents'];
const DECISION = [...PRICED, 'reason', 'note'];

function checkLines(owner, priced) {
  owner.lines.forEach((line, i) => {
    const where = owner.id + ' line ' + (i + 1);
    if (!priced) {
      if (DECISION.some(k => line[k] !== undefined)) invalid(where + ' has a priced field before a decision.');
      return;
    }
    if (PRICED.some(k => line[k] === undefined)) invalid(where + ' lacks its outcome or amounts.');
    if (line.outcome === 'denied' && (line.reason === undefined || line.note !== undefined)) invalid(where + ' is denied: it needs a reason and no note.');
    if (line.outcome === 'paid' && line.reason !== undefined) invalid(where + ' is paid: it cannot have a denial reason.');
  });
}

// shape: field -> whether the status requires it (true) or forbids it (false). Lines are priced
// exactly when network_id is required.
function checkStatus(owner, shape) {
  for (const [field, present] of Object.entries(shape)) {
    if ((owner[field] !== undefined) !== present) invalid(owner.id + ' is ' + owner.status + ': ' + field + (present ? ' is required.' : ' must be absent.'));
  }
  checkLines(owner, shape.network_id);
}

function checkStatuses(data) {
  const claim = {
    received: {processed_at: false, voided_at: false, network_id: false},
    processed: {processed_at: true, voided_at: false, network_id: true},
    voided: {processed_at: false, voided_at: true, network_id: false}
  };
  const estimate = {
    pending: {decided_at: false, cancelled_at: false, network_id: false},
    answered: {decided_at: true, cancelled_at: false, network_id: true},
    cancelled: {decided_at: false, cancelled_at: true, network_id: false}
  };
  for (const c of data.claims) checkStatus(c, claim[c.status]);
  for (const e of data.estimates) checkStatus(e, estimate[e.status]);
}

/**
 * Throws invalid_seed with a sentence naming the record when data breaks a rule the JSON Schema
 * cannot express. ctx carries the binding and app_id (Core's context).
 */
function validateSeed(ctx, data) {
  checkBinding(ctx, data);
  checkReferences(data);
  checkStatuses(data);
  checkPlans(data);
  checkPaidLines(data);
}

module.exports = {validateSeed, records, objects, allIds, references, assetReferences};
