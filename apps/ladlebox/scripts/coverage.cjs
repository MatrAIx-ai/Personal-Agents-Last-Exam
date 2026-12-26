#!/usr/bin/env node
'use strict';
// Dataset coverage over the records actually loaded: the seed is loaded into
// real Core with env.load_seed at its own clock, read back with env.snapshot,
// and counted. Counting zone America/Los_Angeles; 2025-01-01 → 2026-12-31.
//   node scripts/coverage.cjs --seed fixtures/lb-hh2.json [--binding fixtures/binding.json] [--out evidence/data/coverage-lb-hh2]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {runtimeRoot} = require('./serve-web.cjs');
const {build} = require('../src/ledger.cjs');
const T = require('../src/time.cjs');
const ZONE = 'America/Los_Angeles';
const MONTHS = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(`${y}-${String(m).padStart(2, '0')}`);

async function load(seedFile, bindingFile) {
  const runtime = runtimeRoot();
  const {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(path.resolve(__dirname, '..'));
  const infra = new Client('ladlebox', 'infra', 'coverage', path.join(prepared.root, 'state'), 'coverage', {registry: prepared.registry});
  try {
    await infra.initialize();
    const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    const snap = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {expected_version: snap.version, request_id: 'coverage', data: seed,
      virtual_now: seed.seed_info.virtual_now, binding: JSON.parse(fs.readFileSync(bindingFile, 'utf8'))});
    if (loaded.status !== 'ready') throw Error('env.load_seed rejected the seed: ' + JSON.stringify(loaded));
    const after = (await infra.call('env.snapshot')).snapshot;
    return {seed, data: after.data, clock: after.virtual_now, loaded};
  } finally { await infra.close(); prepared.cleanup(); }
}

// Account-history records with their authoritative occurrence date.
function historyRecords(data, clock) {
  const out = [];
  const push = (source, id, at, provenance = 'synthetic') => out.push({source, id, at, provenance});
  const a = data.account;
  push('subscription_start', data.account_id, a.started_at);
  a.plan_revisions.slice(1).forEach((p, i) => push('plan_revision', `plan-${i + 2}`, p.at));
  a.preference_revisions.slice(1).forEach((p, i) => push('preference_revision', `pref-${i + 2}`, p.at));
  a.subscription_events.forEach((e, i) => push('subscription_event', `${e.kind}-${i + 1}`, e.at));
  for (const p of a.promos) { push('promo_issued', p.code, p.issued_at); if (p.redeemed_at) push('promo_redeemed', p.code, p.redeemed_at); }
  for (const b of data.boxes) {
    for (const r of b.revisions) push('box_change', `${b.box_id}-r${r.rev}`, r.at);
    for (const s of b.substitutions) push('substitution', s.event_id, s.at);
    for (const d of b.shipment.delays) push('shipment_delay', d.event_id, d.at);
    if (b.shipment.lost) push('shipment_lost', b.shipment.lost.event_id, b.shipment.lost.at);
  }
  for (const i of data.issues) push('issue', i.issue_id, i.at);
  for (const c of data.credits) push('credit', c.credit_id, c.at);
  for (const d of data.discounts) push('discount', d.discount_id, d.at);
  for (const n of data.notices) push('notice', n.notice_id, n.at);
  // Derived from stored revisions at the clock: one charge (at the cutoff) and one delivery per shipped box.
  const L = build(data, clock), money = L.allocate();
  for (const [w, m] of money.byWeek) if (m.charged && !m.empty) push('charge', L.boxId(w), m.charged_at);
  for (const w of L.allWeeks()) if (L.statusOf(w) === 'delivered') push('delivery', L.boxId(w), new Date(L.etaOf(w)).toISOString());
  return {records: out, L};
}
const day = at => T.localDate(Date.parse(at), ZONE);

function report({seed, data, clock, seedFile}) {
  const {records, L} = historyRecords(data, clock);
  const inWindow = records.filter(r => day(r.at) >= '2025-01-01' && day(r.at) <= '2026-12-31');
  const bySource = {};
  for (const r of inWindow) (bySource[r.source] ||= new Set()).add(day(r.at));
  const global = new Set(inWindow.map(r => day(r.at)));
  const month = d => d.slice(0, 7);
  const history = Object.fromEntries(MONTHS.map(m => [m, {records: 0, dates: new Set()}]));
  for (const r of inWindow) { const k = month(day(r.at)); history[k].records++; history[k].dates.add(day(r.at)); }
  // Catalog column: menus by the Monday of their delivery week; future weeks are forward-looking.
  const catalog = Object.fromEntries(MONTHS.map(m => [m, {menus: 0, recipe_slots: 0, real: 0}]));
  for (const m of data.catalog.menus) {
    const k = month(T.mondayOf(m.week_id));
    if (!catalog[k]) continue;
    catalog[k].menus++; catalog[k].recipe_slots += m.recipe_ids.length;
    if (m.provenance === 'real') catalog[k].real++;
  }
  const clockMonth = month(day(clock));
  const forward = {};
  for (const w of L.allWeeks()) {
    const st = L.statusOf(w), lock = L.lockOf(w);
    if (lock.locked <= L.now) continue;
    const k = month(lock.date);
    forward[k] ||= {open_boxes: 0, skipped_or_paused: 0, menus_published: 0};
    if (st === 'open') forward[k].open_boxes++; else forward[k].skipped_or_paused++;
    if (L.menuPublished(w)) forward[k].menus_published++;
  }
  const sha = crypto.createHash('sha256').update(fs.readFileSync(seedFile)).digest('hex');
  const rows = MONTHS.map(m => ({month: m, history_records: history[m].records, history_dates: history[m].dates.size,
    menus: catalog[m].menus, recipe_slots: catalog[m].recipe_slots, real_menus: catalog[m].real,
    state: m < clockMonth ? 'history' : m === clockMonth ? 'history to clock, then forward-looking' : 'forward-looking', forward: forward[m] || null}));
  const sorted = inWindow.map(r => r.at).sort((a, b) => Date.parse(a) - Date.parse(b));
  return {
    scope: `Environment coverage of ${path.basename(seedFile)} as loaded by env.load_seed`, seed: path.basename(seedFile), seed_sha256: sha,
    account_id: data.account_id, clock, counting_zone: ZONE, window: ['2025-01-01', '2026-12-31'],
    loaded_objects: null, totals: {history_records: inWindow.length, global_distinct_dates: global.size, earliest: sorted[0], latest: sorted.at(-1),
      recipes: data.catalog.recipes.length, menus: data.catalog.menus.length, ingredients: data.catalog.ingredients.length},
    date_fields: {subscription_start: 'account.started_at', plan_revision: 'plan_revisions[].at', preference_revision: 'preference_revisions[].at',
      subscription_event: 'subscription_events[].at', promo_issued: 'promos[].issued_at', promo_redeemed: 'promos[].redeemed_at', box_change: 'boxes[].revisions[].at',
      substitution: 'boxes[].substitutions[].at', shipment_delay: 'boxes[].shipment.delays[].at', shipment_lost: 'boxes[].shipment.lost.at', issue: 'issues[].at',
      credit: 'credits[].at', discount: 'discounts[].at', notice: 'notices[].at', charge: 'derived: box cutoff (lock) for each charged box',
      delivery: 'derived: arrival (window end or delayed ETA) for each delivered box', menu: 'catalog: Monday of the menu\'s delivery week'},
    exclusions: ['Cutoffs, ship times, ETAs and validity windows are deadlines, not occurrences, and are not counted as history dates.',
      'Menus and recipes are catalog records, reported in their own columns, not as account history.',
      'Months after the clock hold no history by design; their forward-looking state (open boxes, published menus) is reported instead of being backfilled.'],
    per_source: Object.fromEntries(Object.entries(bySource).map(([k, v]) => [k, {records: inWindow.filter(r => r.source === k).length, distinct_dates: v.size}])),
    months: rows
  };
}

function markdown(r) {
  const lines = [`# Coverage: ${r.seed}`, '', `${r.scope}. Account \`${r.account_id}\`, clock \`${r.clock}\`, counting zone ${r.counting_zone}, window ${r.window.join(' → ')}.`,
    `Seed SHA-256 \`${r.seed_sha256}\`.`, '',
    `- History records in the window: **${r.totals.history_records}** on **${r.totals.global_distinct_dates}** distinct dates (${r.totals.earliest} → ${r.totals.latest}).`,
    `- Catalog: ${r.totals.recipes} recipes, ${r.totals.menus} weekly menus, ${r.totals.ingredients} ingredients.`, '',
    '## By month', '', '| Month | History records | History dates | Menus (catalog) | Recipe slots | Real menus | State | Forward-looking |', '| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |'];
  for (const m of r.months) lines.push(`| ${m.month} | ${m.history_records} | ${m.history_dates} | ${m.menus} | ${m.recipe_slots} | ${m.real_menus} | ${m.state} | ${m.forward ? `${m.forward.open_boxes} open boxes, ${m.forward.skipped_or_paused} skipped/paused, ${m.forward.menus_published} menus published` : ''} |`);
  lines.push('', '## By source', '', '| Source | Date field | Records | Distinct dates |', '| --- | --- | ---: | ---: |');
  for (const [k, v] of Object.entries(r.per_source)) lines.push(`| ${k} | \`${r.date_fields[k]}\` | ${v.records} | ${v.distinct_dates} |`);
  lines.push('', '## Exclusions', '', ...r.exclusions.map(x => '- ' + x), '', 'Reproduce: `node apps/ladlebox/scripts/coverage.cjs --seed apps/ladlebox/fixtures/' + r.seed + '`.');
  return lines.join('\n') + '\n';
}

if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];
  if (!args.seed) throw Error('Usage: coverage.cjs --seed FILE [--binding FILE] [--out PREFIX]');
  const seedFile = path.resolve(args.seed), bindingFile = path.resolve(args.binding || path.join(__dirname, '../fixtures/binding.json'));
  load(seedFile, bindingFile).then(x => {
    const r = report({...x, seedFile});
    r.loaded_objects = x.loaded.loaded;
    const prefix = path.resolve(args.out || path.join(__dirname, '../evidence/data', 'coverage-' + path.basename(seedFile, '.json')));
    fs.mkdirSync(path.dirname(prefix), {recursive: true});
    fs.writeFileSync(prefix + '.json', JSON.stringify(r, null, 2) + '\n');
    fs.writeFileSync(prefix + '.md', markdown(r));
    console.log(`${r.totals.history_records} history records on ${r.totals.global_distinct_dates} dates; wrote ${path.relative(process.cwd(), prefix)}.{json,md}`);
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {report, historyRecords, load, markdown};
