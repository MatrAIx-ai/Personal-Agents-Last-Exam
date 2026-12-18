#!/usr/bin/env node
'use strict';
/*
 * Checks the delivered dataset.
 *   node tools/check-dataset.cjs    checks the committed files; exit 1 on any FAIL
 * Each check prints PASS or FAIL. tools/build-dataset.cjs runs the same checks on a fresh build and
 * writes nothing when one fails.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const b = require('./build-dataset.cjs');
const {cutSeed, validate} = require('./cut-seed.cjs');
const {localDate, benefitYear} = require('../src/engine/dates.cjs');
const {REASONS, NOTES} = require('../src/contract.cjs');
const history = require('../src/engine/history.cjs');
const payable = require('../src/engine/payable.cjs');
const coverage = require('../src/engine/coverage.cjs');
const planEngine = require('../src/engine/plan.cjs');
const totals = require('../src/engine/totals.cjs');

const MIB = 1024 * 1024;
const RECORDS = ['members', 'services', 'claims', 'estimates', 'threads', 'documents', 'notices'];
const plural = (k, one, many) => k + ' ' + (k === 1 ? one : many);
const bareLines = lines => lines.map(l => ({procedure_id: l.procedure_id, ...(l.tooth ? {tooth: l.tooth} : {}), fee_cents: l.fee_cents}));

/** The committed dataset in the shape build() returns. */
function committed() {
  const read = rel => fs.readFileSync(path.join(b.root, rel), 'utf8');
  const text = read(b.FILES.seed), dataset = read(b.FILES.dataset), ref = b.reference();
  return {seed: JSON.parse(text), text, sha256: crypto.createHash('sha256').update(text).digest('hex'), dataset, coverage: read(b.FILES.coverage),
    meta: {bytes: Buffer.byteLength(text), window: ref.portal.window,
      virtualNow: ref.portal.virtual_now, caseMembers: ref.cases.flatMap(c => c.members.map(m => m.id))}};
}

/** The seed restricted to one family: enough to price that family's claims and estimates. */
function family(seed, member) {
  const ids = new Set(seed.members.filter(m => m.subscriber_id === member.subscriber_id).map(m => m.id));
  const mine = list => list.filter(x => ids.has(x.member_id));
  return {...seed, members: seed.members.filter(m => ids.has(m.id)), services: mine(seed.services), claims: mine(seed.claims),
    estimates: mine(seed.estimates), threads: [], documents: [], notices: []};
}

/**
 * Every processed claim and answered estimate, priced again on the seed as it stood just before its
 * decision (tools/cut-seed.cjs): claims processed later are back to received and service lines dated
 * after that day are gone, so a dataset processed out of date order reprices the same.
 */
function reprice(seed) {
  const members = new Map(seed.members.map(m => [m.id, m])), wrong = [];
  const decided = [...seed.claims.filter(c => c.status === 'processed').map(c => [c, c.processed_at, c.date_of_service]),
    ...seed.estimates.filter(e => e.status === 'answered').map(e => [e, e.decided_at, e.planned_date])];
  for (const [owner, at, date] of decided) {
    const before = cutSeed(family(seed, members.get(owner.member_id)), new Date(Date.parse(at) - 1).toISOString());
    const priced = b.priceLines(before, before.members.find(m => m.id === owner.member_id), owner.network_id, date, bareLines(owner.lines));
    owner.lines.forEach((l, i) => {
      const p = priced[i], again = {outcome: p.outcome, allowed_cents: p.allowed_cents, deductible_cents: p.deductible_cents, paid_cents: p.paid_cents,
        patient_cents: p.patient_cents, reason: p.reason ? REASONS[p.reason] : undefined, note: p.note ? NOTES[p.note] : undefined};
      if (Object.keys(again).some(k => again[k] !== l[k])) wrong.push(owner.id + ' line ' + (i + 1));
    });
  }
  if (wrong.length) return ['FAIL', plural(wrong.length, 'line differs', 'lines differ') + ', first ' + wrong.slice(0, 5).join(', ')];
  return ['PASS', decided.length + ' claims and estimates priced again by the engine give the stored amounts'];
}

/** Steps 4 and 5 with the engine: each paid line inside coverage with a rule; every group holds. */
function paidLines(seed) {
  const plans = new Map(seed.plans.map(p => [p.id, p])), problems = [];
  let groups = 0;
  for (const m of seed.members) {
    const byGroup = new Map();
    for (const line of history.paidLines(seed, m.id)) {
      const rule = planEngine.procedureRule(planEngine.versionOn(plans.get(m.plan_id), line.date), line.procedure_id);
      if (coverage.statusOn(m, line.date) !== 'active' || !rule) problems.push(m.id + ' ' + line.procedure_id + ' ' + line.date);
      else {
        const key = line.procedure_id + (rule.limit.per === 'tooth' ? '|' + line.tooth : '');
        if (!byGroup.has(key)) byGroup.set(key, []);
        byGroup.get(key).push(line);
      }
    }
    for (const [key, lines] of byGroup) {
      groups++;
      const held = payable.groupHolds(seed, m, lines);
      if (!held.ok) problems.push(m.id + ' ' + key + ': ' + held.reason + ' on ' + held.line.date);
    }
  }
  return problems.length ? ['FAIL', plural(problems.length, 'problem', 'problems') + ', first ' + problems.slice(0, 5).join('; ')] : ['PASS', groups + ' groups of paid lines hold'];
}

/**
 * Runs every check on a dataset in the shape build() returns and prints the results.
 * options.determinism: also build afresh and compare the bytes of the three files.
 * @returns {boolean} false when a check fails
 */
function run(built, {determinism = true, files = true, print = true} = {}) {
  const seed = built.seed, results = [], zone = seed.timezone, now = Date.parse(built.meta.virtualNow), win = built.meta.window;
  const check = (name, fn) => {
    let r;
    try { r = fn(); } catch (e) { r = ['FAIL', String((e && e.message) || e)]; }
    if (r === true) r = ['PASS', ''];
    else if (typeof r === 'string') r = ['FAIL', r];
    results.push([r[0], name, r[1]]);
  };
  const ref = b.reference();

  check('schema and seed validation (validateSeed)', () => validate(seed, built.meta.virtualNow) || true);
  check('steps 4 and 5 through the engine: paid lines inside coverage with a rule, every group of paid lines holds', () => paidLines(seed));
  check('re-pricing of processed claims and answered estimates', () => reprice(seed));
  check('size under 1 MiB', () => (built.meta.bytes < MIB ? ['PASS', built.meta.bytes + ' bytes'] : built.meta.bytes + ' bytes'));
  check('no two records alike once their IDs are removed', () => {
    const twins = [];
    for (const k of RECORDS) {
      const seen = new Map();
      for (const r of seed[k]) {
        const {id, ...rest} = r, key = JSON.stringify(rest);
        if (seen.has(key)) twins.push(seen.get(key) + '=' + id);
        seen.set(key, id);
      }
    }
    return twins.length ? plural(twins.length, 'pair', 'pairs') + ', first ' + twins.slice(0, 5).join(', ') : true;
  });
  check('dates inside the window (coverage may start the day after it); instants at or before the clock, in the portal time zone; no claim submitted before its date of service', () => {
    const bad = [], firstDayAfter = b.plusDays(win.to, 1);
    const date = (d, where) => { if (d < win.from || d > win.to) bad.push(where + ' ' + d); };
    const instant = (t, where) => { if (Date.parse(t) > now || localDate(t, zone) !== t.slice(0, 10)) bad.push(where + ' ' + t); };
    seed.members.forEach(m => { if (m.effective_on < win.from || m.effective_on > firstDayAfter) bad.push(m.id + ' ' + m.effective_on); });
    seed.services.forEach(s => date(s.date, s.id));
    seed.claims.forEach(c => {
      date(c.date_of_service, c.id);
      ['submitted_at', 'processed_at', 'voided_at'].forEach(k => c[k] && instant(c[k], c.id));
      if (c.date_of_service > localDate(c.submitted_at, zone)) bad.push(c.id + ' submitted before ' + c.date_of_service);
    });
    seed.estimates.forEach(e => ['requested_at', 'decided_at', 'cancelled_at'].forEach(k => e[k] && instant(e[k], e.id)));
    seed.threads.forEach(t => t.messages.forEach(m => instant(m.at, t.id)));
    seed.notices.forEach(n => instant(n.posted_at, n.id));
    seed.practice.changes.forEach(c => instant(c.at, 'practice change'));
    return bad.length ? plural(bad.length, 'problem', 'problems') + ', first ' + bad.slice(0, 5).join(', ') : true;
  });
  check('decision instants are unique and follow submission', () => {
    const decisions = [...seed.claims.map(c => [c.id, c.submitted_at, c.processed_at || c.voided_at]),
      ...seed.estimates.map(e => [e.id, e.requested_at, e.decided_at || e.cancelled_at])].filter(x => x[2]);
    const at = new Set(decisions.map(x => Date.parse(x[2])));
    const order = decisions.filter(([, from, to]) => Date.parse(to) <= Date.parse(from)).map(x => x[0]);
    return at.size !== decisions.length ? 'two decisions share an instant' : order.length ? 'decided before submitted: ' + order.join(', ') : ['PASS', decisions.length + ' decisions'];
  });
  check('no paid line outside the member\'s coverage', () => {
    const members = new Map(seed.members.map(m => [m.id, m]));
    const out = (memberId, d) => { const m = members.get(memberId); return d < m.effective_on || (m.terminated_on !== undefined && d > m.terminated_on); };
    const bad = [...seed.services.filter(s => out(s.member_id, s.date)).map(s => s.id),
      ...seed.claims.filter(c => c.lines.some(l => l.outcome === 'paid') && out(c.member_id, c.date_of_service)).map(c => c.id)];
    return bad.length ? bad.join(', ') : true;
  });
  check('claims and estimates priced under their provider\'s network on the date of service', () => {
    const bad = [...seed.claims.filter(c => c.network_id && c.network_id !== b.networkOn(ref.portal, c.provider_id, c.date_of_service)),
      ...seed.estimates.filter(e => e.network_id && e.network_id !== b.networkOn(ref.portal, e.provider_id, e.planned_date))];
    return bad.length ? bad.map(x => x.id).join(', ') : true;
  });
  check('no message or notice names a network; no booklet names a provider', () => {
    const networks = seed.networks.flatMap(n => [n.id, n.name]), providers = seed.practice.providers.flatMap(p => [p.name, p.name.replace(/^Dr\. /, '')]);
    const short = new RegExp('\\b(' + seed.networks.map(n => n.name.split(' ').pop()).join('|') + ') network\\b', 'i');
    const texts = [...seed.threads.flatMap(t => [t.subject, ...t.messages.map(m => m.text)]), ...seed.notices.flatMap(n => [n.title, n.text])];
    const named = texts.filter(t => networks.some(n => t.includes(n)) || short.test(t));
    const booklets = seed.documents.filter(d => JSON.stringify(d).match(new RegExp(providers.map(p => p.replace(/[.]/g, '\\.')).join('|'))));
    return named.length || booklets.length ? named.concat(booklets.map(d => d.id)).slice(0, 5).join(' | ') : true;
  });
  check('every denial reason occurs on a claim line', () => {
    const n = new Map(Object.values(REASONS).map(text => [text, 0]));
    for (const c of seed.claims) for (const l of c.lines) if (l.reason) n.set(l.reason, (n.get(l.reason) || 0) + 1);
    const missing = Object.values(REASONS).filter(text => !n.get(text));
    return missing.length ? 'no line denied for: ' + missing.join(', ') : ['PASS', [...n].map(([text, k]) => text + ' ' + k).join(', ')];
  });
  check('no two threads share a subject and what they are about', () => {
    const seen = new Map(), twins = [];
    for (const t of seed.threads) {
      const key = t.subject + '|' + JSON.stringify(t.about || null);
      if (seen.has(key)) twins.push(seen.get(key) + '=' + t.id);
      seen.set(key, t.id);
    }
    return twins.length ? twins.join(', ') : ['PASS', seed.threads.length + ' threads'];
  });
  check('records for the test points at the clock: coverage not yet started (T03), 5 pending estimates (T13), received and voided claims (T16), a thread awaiting a reply (T17)', () => {
    const today = localDate(built.meta.virtualNow, zone);
    const counts = [['member not yet effective', 'members not yet effective', seed.members.filter(m => m.effective_on > today).length, 1],
      ['member whose coverage ended', 'members whose coverage ended', seed.members.filter(m => m.terminated_on !== undefined && m.terminated_on < today).length, 1],
      ['pending estimate', 'pending estimates', seed.estimates.filter(e => e.status === 'pending').length, 5],
      ['received claim', 'received claims', seed.claims.filter(c => c.status === 'received').length, 1],
      ['voided claim', 'voided claims', seed.claims.filter(c => c.status === 'voided').length, 1],
      ['thread awaiting a reply', 'threads awaiting a reply', seed.threads.filter(t => t.messages[t.messages.length - 1].from === 'practice').length, 1]];
    const text = counts.map(([one, many, k]) => plural(k, one, many)).join(', ');
    return counts.some(([, , k, least]) => k < least) ? 'too few: ' + text : ['PASS', text];
  });
  check('T10: a family deductible met in one network and not in the other, on the clock date', () => {
    const plans = new Map(seed.plans.map(p => [p.id, p])), today = localDate(built.meta.virtualNow, zone), found = [];
    for (const m of seed.members) {
      if (coverage.statusOn(m, today) !== 'active') continue;
      const plan = plans.get(m.plan_id), views = Object.values(planEngine.versionOn(plan, today).views);
      const used = totals.usage(seed, m, benefitYear(today, plan.benefit_year_start_month));
      const met = views.map(v => v.deductible_family_cents <= used.deductible_paid_family_cents);
      if (met.includes(true) && met.includes(false)) found.push(m.id);
    }
    return found.length ? ['PASS', plural(found.length, 'member', 'members') + ', first ' + found.slice(0, 3).join(', ')] : 'no member';
  });
  check('the practice\'s details agree with their change history', () => {
    const last = {};
    for (const c of seed.practice.changes) {
      for (const f of c.fields) {
        if (last[f.field] !== undefined && last[f.field] !== f.old_value) return f.field + ' changed from a value it did not have at ' + c.at;
        last[f.field] = f.new_value;
      }
    }
    const off = Object.keys(last).filter(k => seed.practice[k] !== last[k]);
    return off.length ? off.join(', ') + ' differ from the last change' : true;
  });
  check('the 12 cases: members and the records their assertions name', () => {
    const ids = new Set(seed.members.map(m => m.id)), missing = built.meta.caseMembers.filter(id => !ids.has(id));
    const claimsOf = ref.cases.map(c => c.check.arguments.claim_id).filter(x => x && x.$claim)
      .filter(({$claim}) => !seed.claims.some(c => c.member_id === $claim.member_id && c.date_of_service === $claim.date_of_service));
    return missing.length || claimsOf.length || ref.cases.length !== 12 ? 'missing ' + missing.concat(claimsOf.map(x => JSON.stringify(x))).join(', ') : ['PASS', ref.cases.length + ' cases'];
  });
  check('data/dataset.json: valid declaration; counts and hash match the seed', () => {
    const declared = JSON.parse(built.dataset), records = RECORDS.reduce((n, k) => n + seed[k].length, 0);
    const valid = require('../tests/schema-validator.cjs').compile(b.readJson('schemas/dataset.schema.json'), path.join(b.root, 'schemas'));
    if (!valid(declared)) return 'does not match schemas/dataset.schema.json';
    const p = declared.sources[0].generation.parameters;
    if (declared.expected_counts.records !== records) return 'expected_counts.records ' + declared.expected_counts.records + ', seed ' + records;
    if (p.sha256 !== built.sha256) return 'sha256 differs from the seed file';
    return ['PASS', records + ' records'];
  });
  if (files) check('data/coverage.md matches a report of the seed', () => built.coverage === require('./coverage-report.cjs').report(seed, {...built.meta, sha256: built.sha256, seedFile: b.FILES.seed, generator: b.GENERATOR}) || 'out of date');
  if (determinism) {
    check('determinism: a fresh build gives the same bytes', () => {
      const fresh = b.build();
      const differ = b.outputs(fresh).filter(o => o.text !== {[b.FILES.seed]: built.text, [b.FILES.dataset]: built.dataset, [b.FILES.coverage]: built.coverage}[o.file]);
      return differ.length ? differ.map(o => o.file).join(', ') + ' differ from a fresh build' : ['PASS', 'sha256 ' + fresh.sha256 + ' on Node ' + process.versions.node];
    });
  }
  if (print) for (const [status, name, detail] of results) console.log(status.padEnd(8) + name + (detail ? ': ' + detail : ''));
  return results.every(r => r[0] !== 'FAIL');
}

module.exports = {run, committed, reprice, family};

if (require.main === module) {
  if (!run(committed())) process.exitCode = 1;
}
