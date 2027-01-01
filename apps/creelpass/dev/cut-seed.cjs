'use strict';
// Cuts a seed at an earlier time from the committed data/evaluation/seed.json,
// without the raw sources: reference records are taken from the full seed, rules are
// replayed as events in publication order, and the household plan is replayed up to
// the cut. Records dated after the cut are left out, so nothing later is exposed as history.
// Usage: node dev/cut-seed.cjs --as-of <instant> --out <dir>
const fs = require('node:fs'), path = require('node:path');
const t = require('../src/time.cjs');
const fx = require('./build-fixtures.cjs');
const root = path.resolve(__dirname, '..');
function cut(full, asOf) {
  const day = t.localDate(asOf);
  const base = {...structuredClone(full), emergency_rules: [], purchases: [], privileges: [], cards: [], cart: {items: [], updated_at: null}, quotes: [], previews: [],
    trips: [], alerts: [], notifications: [], reminders_read: {}, activity: [], counters: {},
    stocking: full.stocking.filter(s => s.released_on <= day), creel: full.creel.filter(s => s.survey_date <= day)};
  for (const w of base.waters) if (w.map) w.map = w.map;
  const events = [];
  for (const r of full.emergency_rules.filter(r => r.source === 'register')) {
    const {rescinded, label, recorded_at, ...rest} = r;
    const payload = {...structuredClone(rest)};
    if (payload.effective_until === null) delete payload.effective_until;
    if (!payload.reason) delete payload.reason;
    if (!payload.citation) delete payload.citation;
    events.push({event_id: 'wsr-pub-' + r.rule_id, at: r.recorded_at || r.published_at, operation: 'creelpass.rule.published', payload});
    if (rescinded) events.push({event_id: 'wsr-resc-' + r.rule_id, at: rescinded.published_at, operation: 'creelpass.rule.rescinded', payload: {rule_id: r.rule_id, effective_at: rescinded.effective_at, summary: rescinded.summary}});
  }
  events.sort((a, b) => t.ms(a.at) - t.ms(b.at) || (a.operation === 'creelpass.rule.published' ? -1 : 1));
  const {driver} = require('./driver.cjs');
  const d = driver(base, fx.binding, {schema: false});
  const log = require('./household.cjs').simulate(d, {dealers: base.dealers, ruleEvents: events, asOf});
  const seed = d.data;
  seed.quotes = []; seed.previews = []; seed.cart = {items: [], updated_at: null}; seed.activity = [];
  return {seed, log};
}
if (require.main === module) {
  const opt = k => process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null;
  const asOf = opt('--as-of'), out = path.resolve(opt('--out') || '.');
  if (!asOf) throw Error('Usage: node dev/cut-seed.cjs --as-of <instant> --out <dir>');
  const full = JSON.parse(fs.readFileSync(path.join(root, 'data/evaluation/seed.json'), 'utf8'));
  const {seed, log} = cut(full, asOf);
  require('../plugin.cjs').validateSeed({app_id: 'creelpass', binding: fx.binding, virtual_now: asOf}, seed);
  fs.mkdirSync(out, {recursive: true});
  fs.writeFileSync(path.join(out, 'seed.json'), JSON.stringify(seed) + '\n');
  fs.writeFileSync(path.join(out, 'clock.json'), JSON.stringify({virtual_now: asOf}, null, 2) + '\n');
  console.log(JSON.stringify({as_of: asOf, bytes: fs.statSync(path.join(out, 'seed.json')).size, rules: seed.emergency_rules.length, cards: seed.cards.length, entries: log.entries, failed: log.failed}));
}
module.exports = {cut};
