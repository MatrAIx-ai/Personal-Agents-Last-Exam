'use strict';
// An event queue over one Simulation. Scripted steps and the generated
// behaviour of brokers and agency staff are queued at instants and run in time
// order, each through the real plugin. A step sees the state at its instant and
// does nothing when that state no longer calls for it.
const time = require('../src/time.cjs');
const rules = require('../src/rules.cjs');
const {derive} = require('../src/derive.cjs');
const {Simulation} = require('./simulate.cjs');
const {registryEvents} = require('./registry.cjs');

const ZONE = 'America/Los_Angeles';
const local = (date, clock = '09:00:00') => time.iso(time.fromLocal(date, clock, ZONE), ZONE);
const plusDays = (instant, days) => time.iso(time.addLocalDays(instant, days, ZONE), ZONE);
const plusMinutes = (instant, minutes) => time.iso(Date.parse(instant) + minutes * 60000, ZONE);
// Moves an instant into working hours, so generated events read like office activity.
function office(instant, rand) {
  const date = time.localDate(instant, ZONE), hour = 8 + Math.floor(rand() * 9), minute = Math.floor(rand() * 60);
  return local(date, String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0') + ':00');
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = text => [...text].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 2166136261);

const OUTCOME_WEIGHTS = {
  people_search:[['deleted', 0.55], ['partially_exempt', 0.25], ['no_record_found', 0.2]],
  marketing:[['deleted', 0.65], ['no_record_found', 0.35]],
  screening:[['deleted', 0.4], ['partially_exempt', 0.4], ['no_record_found', 0.2]],
  identity_risk:[['partially_exempt', 0.5], ['deleted', 0.3], ['no_record_found', 0.2]],
  location:[['deleted', 0.55], ['no_record_found', 0.45]],
  other:[['deleted', 0.7], ['no_record_found', 0.3]]
};
const EXEMPT = {court_records:['public_record', 'Index entries copied from public court dockets.'],
  property_records:['public_record', 'Entries copied from county property rolls, which are public records.'],
  financial_indicators:['fraud_prevention', 'Kept to detect identity fraud, as the registry entry describes.'],
  employment:['legal_hold', 'Kept while a screening report on this person is disputed.'],
  contact:['transaction_record', 'Kept as the record of a purchase the person made.']};
const SOURCES = ['Public court dockets', 'County property rolls', 'Retail loyalty partners', 'Online sign-up forms', 'Telephone directory files',
  'Marketing list exchange', 'Mobile application partners', 'Change-of-address filings'];

class Runner {
  constructor({seed, binding, prefix, overrides = [], behaviour = {}}) {
    this.sim = new Simulation(seed, binding, {prefix});
    this.prefix = prefix;
    this.rand = mulberry32(hash(prefix));
    this.queue = [];
    this.order = 0;
    this.n = 0;
    this.overrides = new Set(overrides);
    this.behaviour = {neverAnswer:0.03, extension:0.15, info:0.12, late:0.07, stopRechecks:0.005, lateRecheck:0.05, newRecords:0.08,
      complain:0.45, dispute:0.15, recheckComplaint:0.3, maxComplaints:3, answerInfo:0.8, ...behaviour};
    this.seen = new Set();
    this.chains = new Map();
    for (const e of registryEvents()) this.at(e.at, r => r.sim.event(e.at, 'hushgrove.registry.changed', e.payload, e.id));
  }
  id(kind) { return kind + '-' + this.prefix + '-' + (++this.n); }
  int(min, max) { return min + Math.floor(this.rand() * (max - min + 1)); }
  pick(list) { return list[Math.floor(this.rand() * list.length)]; }
  weighted(pairs) { let x = this.rand(); for (const [v, w] of pairs) { if ((x -= w) < 0) return v; } return pairs.at(-1)[0]; }
  at(instant, fn) {
    const item = {t:Date.parse(instant), instant, fn, order:this.order++};
    let lo = 0, hi = this.queue.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; const q = this.queue[mid]; if (q.t < item.t || (q.t === item.t && q.order < item.order)) lo = mid + 1; else hi = mid; }
    this.queue.splice(lo, 0, item);
  }
  run(until) {
    const limit = until ? Date.parse(until) : Infinity;
    while (this.queue.length && this.queue[0].t <= limit) {
      const next = this.queue.shift();
      next.fn(this, next.instant);
      this.watch();
    }
    return this.sim.data;
  }
  get data() { return this.sim.data; }
  derived(at) { return derive(this.sim.data, at); }
  call(at, name, args) { return this.sim.call(at, name, args); }
  event(at, operation, payload) { return this.sim.event(at, operation, payload, this.id('evt')); }
  tryCall(at, name, args) { try { return this.sim.call(at, name, args); } catch (error) { if (error.code) return {refused:error.code}; throw error; } }

  // Starts generated behaviour for records that newly need it.
  watch() {
    const data = this.sim.data;
    for (const t of [...data.items, ...data.requests]) {
      if (t.status !== 'sent') continue;
      const key = t.id + '@' + (t.directed?.at || t.info_request?.answered_at || t.sent_at);
      if (this.seen.has(key)) continue;
      this.seen.add(key);
      if (this.overrides.has(t.broker_id) || this.overrides.has(t.id)) continue;
      this.lifecycle(t.id, t.rechecks !== undefined ? 'deletion_item' : t.kind + '_request', t.directed?.at || t.info_request?.answered_at || t.sent_at,
        {directed:!!t.directed || !!t.info_request?.answered_at});
    }
    for (const x of data.complaints) {
      if (this.seen.has(x.id) || this.overrides.has(x.id)) continue;
      this.seen.add(x.id);
      this.agency(x.id, x.filed_at);
    }
  }
  target(id) { return this.sim.data.items.find(i => i.id === id) || this.sim.data.requests.find(r => r.id === id); }
  respond(at, id, kind, outcome, extra = {}) {
    const t = this.target(id);
    if (!t || !['sent', 'extended', 'info_requested'].includes(t.status)) return null;
    if (kind === 'deletion_item' && this.sim.data.items.filter(i => i.broker_id === t.broker_id).sort((a, b) => b.seq - a.seq)[0].id !== id) return null;
    return this.event(at, 'hushgrove.broker.responded', {response_id:this.id('rsp'), target:{kind, broker_id:t.broker_id}, outcome, ...extra});
  }
  finalPayload(t, kind) {
    const broker = this.sim.data.brokers.find(b => b.id === t.broker_id);
    if (kind === 'access_request') {
      if (this.rand() < 0.2) return ['no_record_found', {}];
      const cats = broker.categories.filter(() => this.rand() < 0.7);
      return ['answered', {categories:(cats.length ? cats : [broker.categories[0]]).map(category => ({category, record_count:this.int(1, 9), source:this.pick(SOURCES)}))}];
    }
    if (kind === 'correction_request') {
      const o = this.weighted([['corrected', 0.6], ['correction_declined', 0.25], ['no_record_found', 0.15]]);
      return [o, o === 'correction_declined' ? {reason:'The record matches the source the broker copied it from.'} : {}];
    }
    const o = this.weighted(OUTCOME_WEIGHTS[broker.kind]);
    const keepable = broker.categories.filter(c => EXEMPT[c] && (broker.kind !== 'marketing' || c === 'contact'));
    if (o === 'partially_exempt' && keepable.length) {
      const kept = keepable.slice(0, 1 + (this.rand() < 0.3 ? 1 : 0));
      return [o, {records_deleted:this.int(1, 8), categories:broker.categories.filter(c => !kept.includes(c)).slice(0, 2),
        kept:kept.map(category => ({category, reason:EXEMPT[category][0], explanation:EXEMPT[category][1]}))}];
    }
    if (o === 'no_record_found') return [o, {}];
    return ['deleted', {records_deleted:this.int(1, 12), categories:broker.categories.slice(0, Math.max(1, this.int(1, broker.categories.length)))}];
  }
  // A broker's handling of one sent item or request.
  lifecycle(id, kind, from, {directed = false} = {}) {
    const b = this.behaviour, t = this.target(id), due = t.due_date;
    const dueInstant = time.iso(time.endOfLocalDate(due, ZONE), ZONE);
    const final = at => this.at(at, r => {
      const now = r.target(id);
      if (!now || !['sent', 'extended', 'info_requested'].includes(now.status)) return;
      const [o, extra] = r.finalPayload(now, kind);
      r.respond(at, id, kind, o, extra);
      if (kind === 'deletion_item' && r.target(id).status !== 'info_requested') r.rechecks(id, at);
    });
    if (directed) {
      const late = this.rand() < b.late;
      return final(office(plusDays(from, late ? this.int(Math.max(16, 1), 30) : this.int(2, 12)), this.rand));
    }
    const p = this.rand();
    if (p < b.neverAnswer && kind === 'deletion_item') return;
    if (p < b.neverAnswer + b.extension) {
      const ext = office(plusDays(from, this.int(6, 27)), this.rand);
      if (Date.parse(ext) >= Date.parse(dueInstant)) return final(ext);
      this.at(ext, r => r.respond(ext, id, kind, 'extension', {reason:r.pick(['Records are being merged from two older systems.',
        'The request matched several files that need review.', 'Our privacy team is handling a seasonal volume of requests.'])}));
      const late = this.rand() < b.late;
      return final(office(plusDays(ext, late ? this.int(20, 40) : this.int(3, 15)), this.rand));
    }
    if (p < b.neverAnswer + b.extension + b.info) {
      const broker = this.sim.data.brokers.find(x => x.id === t.broker_id);
      const outside = this.rand() < 0.12, choices = outside ? rules.KINDS.filter(k => !broker.match_kinds.includes(k)) : broker.match_kinds.filter(k => !t.manifest.some(m => this.sim.data.identifiers.find(i => i.id === m).kind === k));
      const kinds = [choices.length ? this.pick(choices) : this.pick(broker.match_kinds)];
      const ask = office(plusDays(from, this.int(3, 18)), this.rand);
      this.at(ask, r => {
        const out = r.respond(ask, id, kind, 'more_info_needed', {kinds, message:r.pick(['Several people match these details. One more identifier would tell them apart.',
          'We need one more detail to find the right file.', 'Please confirm one more detail so that we delete the correct records.'])});
        if (!out) return;
        const reply = office(plusDays(ask, r.int(1, 24)), r.rand);
        r.at(reply, q => q.consumerAnswer(reply, id));
        if (r.rand() < 0.35) final(office(plusDays(ask, r.int(25, 45)), r.rand));
      });
      return;
    }
    const late = this.rand() < b.late;
    final(office(plusDays(from, late ? this.int(31, 48) : this.int(4, 29)), this.rand));
  }
  // The consumer answers a request for more information when a fitting identifier exists, or declines.
  consumerAnswer(at, id) {
    const t = this.target(id);
    if (!t || t.status !== 'info_requested' || rules.ended(t.info_request.answer_by, at, ZONE)) return;
    const broker = this.sim.data.brokers.find(b => b.id === t.broker_id);
    const fit = this.sim.data.identifiers.filter(i => i.status === 'active' && t.info_request.kinds.includes(i.kind) && broker.match_kinds.includes(i.kind) &&
      (!rules.CONFIRMABLE.includes(i.kind) || i.confirmation === 'confirmed'));
    if (fit.length && this.rand() < this.behaviour.answerInfo) this.call(at, 'hushgrove.info_request.answer', {target:id, identifier_ids:[fit[0].id]});
    else this.call(at, 'hushgrove.info_request.decline', {target:id});
  }
  // Re-check reports after a final answer, every 53 to 60 days, close to the deadline as a broker
  // would report, now and then late or stopped; a two-year history then holds at most 12 per item.
  rechecks(id, from, chain) {
    const b = this.behaviour;
    // One chain per item: a later final answer starts a new chain and ends the old one.
    if (chain === undefined) { chain = (this.chains.get(id) || 0) + 1; this.chains.set(id, chain); }
    if (this.chains.get(id) !== chain || this.rand() < b.stopRechecks) return;
    const late = this.rand() < b.lateRecheck, at = office(plusDays(from, late ? this.int(61, 75) : this.int(53, 59)), this.rand);
    this.at(at, r => {
      const item = r.target(id);
      if (!item || r.chains.get(id) !== chain || !rules.ITEM_FINAL.includes(item.status) || item.excluded_at) return;
      if (r.sim.data.items.filter(i => i.broker_id === item.broker_id).sort((x, y) => y.seq - x.seq)[0].id !== id) return;
      const fresh = r.rand() < b.newRecords;
      r.event(at, 'hushgrove.broker.rechecked', {report_id:r.id('rck'), broker_id:item.broker_id, result:fresh ? 'deleted_new' : 'none_found',
        ...(fresh ? {records_deleted:r.int(1, 3)} : {})});
      r.rechecks(id, at, chain);
    });
  }
  // Agency staff review a complaint and decide it.
  agency(complaintId, filedAt) {
    const review = office(plusDays(filedAt, this.int(2, 9)), this.rand), decide = office(plusDays(review, this.int(10, 40)), this.rand);
    const target = c => ({kind:c.target.kind, broker_id:c.broker_id});
    this.at(review, r => {
      const x = r.sim.data.complaints.find(y => y.id === complaintId);
      if (x.status === 'filed') r.event(review, 'hushgrove.complaint.updated', {target:target(x), status:'under_review'});
    });
    this.at(decide, r => {
      const x = r.sim.data.complaints.find(y => y.id === complaintId);
      if (!rules.COMPLAINT_OPEN.includes(x.status)) return;
      const outcome = x.ground === 'disputed_exemption' ? r.weighted([['exemption_upheld', 0.6], ['broker_directed_to_comply', 0.4]])
        : r.weighted([['broker_directed_to_comply', 0.7], ['no_violation', 0.3]]);
      r.event(decide, 'hushgrove.complaint.updated', {target:target(x), status:'resolved', outcome,
        note:{broker_directed_to_comply:'The broker must answer the request within the new deadline.', no_violation:'The broker\'s records show a timely answer by post.',
          exemption_upheld:'The kept records fall within the stated exemption.'}[outcome]});
    });
  }
  // Every week the consumer looks at the status page and complains about some missed deadlines.
  watchDeadlines(from, until) {
    for (let at = from; Date.parse(at) < Date.parse(until); at = plusDays(at, 7)) {
      const when = office(at, this.rand);
      this.at(when, r => {
        if (r.sim.data.complaints.length >= r.behaviour.maxComplaints) return;
        const d = r.derived(when);
        for (const item of r.sim.data.items) {
          if (r.overrides.has(item.broker_id) || d.openComplaint.has(item.broker_id + '/deletion_item')) continue;
          const g = d.items.get(item.id).grounds.find(x => x.open && ['missed_deadline', 'missed_recheck', 'disputed_exemption'].includes(x.ground));
          if (!g || r.sim.data.complaints.some(x => x.target.id === item.id && x.ground === g.ground)) continue;
          const chance = {missed_deadline:r.behaviour.complain, missed_recheck:r.behaviour.recheckComplaint, disputed_exemption:r.behaviour.dispute}[g.ground];
          if (r.rand() >= chance / 3) continue;
          const broker = r.sim.data.brokers.find(b => b.id === item.broker_id);
          const statement = {missed_deadline:`${broker.name} has not answered my deletion request, and its deadline has passed.`,
            missed_recheck:`${broker.name} has not reported its re-check for new records about me.`,
            disputed_exemption:`${broker.name} kept records it calls exempt. I do not think the exemption applies to me.`}[g.ground];
          r.call(when, 'hushgrove.complaint.file', {target:item.id, ground:g.ground, statement});
          return;
        }
      });
    }
  }
}
module.exports = {Runner, ZONE, local, plusDays, plusMinutes, office, mulberry32, hash};
