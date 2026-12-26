'use strict';
// Builds the evaluation dataset: Maren Holt's account from 2025-01-01 to the clock 2026-12-03T07:40:00-07:00, simulated
// day by day through the App's own handlers and events (scripts/gen/), with fixed random streams keyed by day, month and
// record, so a run stopped at an earlier clock is an exact prefix (scripts/slice-seed.cjs). Writes data/default-seed.json
// (compact), data/text/briefs.json and examples/schedule.json; reads data/text/bank.json (provisional text now, drafted
// text later) and data/sources/*.json (agent-collected source facts) when present. The summary carries the SHA-256 of the
// four outputs, so runs on other Node versions can be compared with --check-only (which writes nothing).
//   node scripts/generate-dataset.cjs [--write-bank] [--check-only] [--text-dir DIR]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), {execFileSync} = require('node:child_process');
const c = require('../src/common.cjs');
const model = require('../src/model.cjs');
const plugin = require('../plugin.cjs');
const {createText, words} = require('./gen/text.cjs');
const {buildStory, CLOCK} = require('./gen/story.cjs');
const {BINDING} = require('./gen/engine.cjs');
const schedule = require('./gen/schedule.cjs');

const root = path.resolve(__dirname, '..');
const has = flag => process.argv.includes(flag);
const arg = flag => {const i = process.argv.indexOf(flag); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null;};
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const SIZE_LIMIT = 1900000, LINE_LIMIT = 2050000;
const RANGES = {stores:[10, 10], items:[55, 65], options:[70, 90], ingredients:[90, 120], price_lists:[4, 4], seasons:[8, 8], calendar:[30, 40], closures:[5, 7],
  orders:[380, 460], order_lines:[900, 1300], office_runs:[45, 60], cancellations:[13, 23], unclaimed:[2, 4], check_in_expiries:[1, 3], reports:[8, 12],
  register_purchases:[60, 90], points_entries:[750, 950], expiries:[10, 16], gift_cards:[3, 3], egifts:[2, 2], card_transactions:[300, 380], offers:[70, 100],
  saved_orders:[10, 14]};

// Runs the simulation to `clock`, validating the seed schema and validateSeed at every month end and at the clock.
function generate({clock = CLOCK, write = false, checkpoints = true, textDir = null} = {}) {
  const text = createText(textDir || path.join(root, 'data/text'), {write});
  const story = buildStory(root, text, {clock});
  const seedValid = c.compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
  const validate = at => {
    if (!seedValid(story.data)) throw new Error('The state at ' + c.iso(at) + ' does not match schemas/seed.schema.json');
    model.validateSeed(Object.freeze({app_id:'mochadillo', virtual_now:c.iso(at), binding:BINDING}), story.data);
  };
  const clockMs = c.parse(clock);
  let mark = c.atLocal('2025-02-01', '00:00'), checks = 0;
  story.E.run(clockMs, checkpoints ? step => {
    while (step.t > mark && mark <= clockMs) {
      validate(mark);
      checks++;
      const d = c.localDate(mark), y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7));
      mark = c.atLocal((m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0')) + '-01', '00:00');
    }
  } : null);
  validate(clockMs);
  return {story, text, checks:checks + 1};
}

function counts(data, stats) {
  const cancelled = data.orders.filter(o => o.status === 'cancelled');
  return {stores:data.stores.length, items:data.menu.items.length, options:data.menu.options.length, ingredients:data.menu.ingredients.length,
    price_lists:data.menu.price_lists.length, seasons:data.menu.seasons.length, calendar:data.calendar.length, closures:data.closures.length, orders:data.orders.length,
    order_lines:data.orders.reduce((s, o) => s + o.lines.length, 0), office_runs:data.orders.filter(o => o.lines.filter(l => l.label !== null).length >= 3).length,
    cancellations:cancelled.length, unclaimed:data.orders.filter(o => o.status === 'unclaimed').length,
    check_in_expiries:cancelled.filter(o => o.cancellation.by === 'check_in_expired').length, reports:data.orders.reduce((s, o) => s + o.reports.length, 0),
    register_purchases:data.purchases.length, points_entries:data.ledger.length, expiries:data.ledger.filter(e => e.kind === 'expired').length,
    gift_cards:data.gift_cards.length, egifts:data.egifts.length, card_transactions:data.card_txns.length, offers:data.offers.length,
    saved_orders:data.saved.filter(s => s.deleted_at === null).length};
}

// Office runs carry 3-8 labelled lines (DESIGN section 11): no order may carry more than eight.
const labelled = o => o.lines.filter(l => l.label !== null).length;
// Deficit episodes: a reversal or negative adjustment that takes more than the lots hold opens one when the deficit is 0;
// deficit_repaid entries pay it back.
function deficitEpisodes(data) {
  let deficit = 0, episodes = 0;
  for (const e of data.ledger) {
    if ((e.kind === 'reversed' || e.kind === 'adjusted') && e.points < 0) {
      const shortfall = -e.points + e.lots.reduce((s, [, n]) => s + n, 0);
      if (shortfall > 0) {if (deficit === 0) episodes++; deficit += shortfall;}
    } else if (e.kind === 'deficit_repaid') deficit -= e.points;
  }
  return {episodes, deficit};
}

function storyline(data) {
  const runs = data.orders.filter(o => labelled(o) >= 3), placedOn = o => c.localDate(o.placed_at);
  const pickupOn = o => (o.timing.window_start ? c.localDate(o.timing.window_start) : placedOn(o));
  const pct = list => Math.round(list.filter(o => placedOn(o) < '2026-07-01').length / list.length * 1000) / 10;
  const thursdays = runs.filter(o => o.store_id === 'st-larch' && pickupOn(o) >= '2026-07-01' && c.weekday(pickupOn(o)) === 'thu').map(pickupOn).sort();
  return {orders_before_july_pct:pct(data.orders), office_runs_before_july_pct:pct(runs), first_thursday_run_back:thursdays[0] || null};
}

// Everything the generator writes, as strings, plus the summary. Nothing is written here.
function produce({write = false, textDir = null} = {}) {
  const t0 = Date.now();
  const {story, text, checks} = generate({write, textDir});
  const data = story.data;
  // validateSeed holds at any later clock too (Core re-runs it on every request).
  model.validateSeed(Object.freeze({app_id:'mochadillo', virtual_now:'2099-01-01T00:00:00Z', binding:BINDING}), data);
  const due = plugin.effectiveState(data, CLOCK);
  const settled = JSON.stringify(due) === JSON.stringify(data);
  const n = counts(data, story.stats);
  const outside = Object.entries(RANGES).filter(([k, [lo, hi]]) => n[k] < lo || n[k] > hi).map(([k, [lo, hi]]) => k + ' ' + n[k] + ' (' + lo + '-' + hi + ')');
  const maxLabelled = Math.max(...data.orders.map(labelled));
  if (maxLabelled > 8) outside.push('an order with ' + maxLabelled + ' labelled lines (office runs have 3-8)');
  const deficit = deficitEpisodes(data);
  if (deficit.episodes !== 1 || deficit.deficit !== data.deficit) outside.push(deficit.episodes + ' deficit episodes (one designed)');
  // The Fairgrove storyline (DESIGN section 11): at least 85% of orders and of office runs placed before 2026-07-01, and the
  // Thursday office runs at Larch & 3rd back on 2026-11-05.
  const plot = storyline(data);
  if (plot.orders_before_july_pct < 85 || plot.office_runs_before_july_pct < 85) outside.push('orders or office runs before 2026-07-01 under 85%: ' + JSON.stringify(plot));
  if (plot.first_thursday_run_back !== '2026-11-05') outside.push('the first Thursday office run at Larch & 3rd after June is ' + plot.first_thursday_run_back + ', not 2026-11-05');
  const ledgerKinds = data.ledger.reduce((m, e) => {m[e.kind] = (m[e.kind] || 0) + 1; return m;}, {});
  const json = JSON.stringify(data);
  const bytes = Buffer.byteLength(json);

  // ---- the approved examples on this seed (W1-W5 and the reference Thursday run) ---------------------------------------------
  const examples = require('./gen/examples.cjs').check(data);
  // ---- examples/schedule.json: all ten event types after the clock, valid on this seed ------------------------------------------
  const sched = schedule.build(data);

  const briefs = text.briefsFile();
  const files = {'data/default-seed.json':json + '\n', 'data/text/briefs.json':JSON.stringify(briefs, null, 1) + '\n', 'data/text/bank.json':text.bankText(),
    'examples/schedule.json':JSON.stringify(sched.events, null, 1) + '\n'};
  const summary = {generated_by:'apps/mochadillo/scripts/generate-dataset.cjs', node:process.version, clock:CLOCK, seed_bytes:bytes, size_limit:SIZE_LIMIT,
    records:model.records(data).length, validated_at:checks + ' month ends and the clock', settled_at_clock:settled, counts:n, outside_ranges:outside,
    max_labelled_lines:maxLabelled, deficit_episodes:deficit.episodes, storyline:plot, ledger_kinds:ledgerKinds, stats:story.stats, tuning:story.meta.tuning, deficit_episode:story.meta.deficitSeen,
    sources:story.app.sourcesUsed,
    text:{briefs:text.stats.briefs, from_bank:text.stats.from_bank, provisional_added:text.stats.provisional_added, stale:text.stats.stale.length, missing:text.stats.missing.length,
      words:text.stats.words, target_words:briefs.target_words}, examples, schedule:{events:sched.events.length, types:[...new Set(sched.events.map(e => e.operation))].length},
    sha256:Object.fromEntries(Object.entries(files).map(([k, v]) => [k, sha256(v)])), ms:Date.now() - t0};
  return {data, text, files, summary, sched};
}

function main() {
  const write = has('--write-bank'), textDir = arg('--text-dir');
  if (textDir && !has('--check-only')) throw new Error('--text-dir is for comparisons: use it with --check-only');
  const {text, files, summary} = produce({write, textDir:textDir ? path.resolve(textDir) : null});
  delete summary.ms;
  if (text.stats.missing.length) {
    console.error(text.stats.missing.length + ' briefs have no bank entry (rerun with --write-bank to add provisional text): ' + text.stats.missing.slice(0, 5).join(', '));
    process.exit(2);
  }
  if (has('--check-only')) {
    console.log(JSON.stringify(summary, null, 1));
    return;
  }
  if (summary.outside_ranges.length) throw new Error('Outside the design ranges: ' + summary.outside_ranges.join('; '));
  if (summary.seed_bytes > SIZE_LIMIT) throw new Error('data/default-seed.json would be ' + summary.seed_bytes + ' bytes, over the ' + SIZE_LIMIT + '-byte budget');
  fs.mkdirSync(path.join(root, 'data/text'), {recursive:true});
  for (const [rel, body] of Object.entries(files)) {
    if (rel === 'data/text/bank.json' && !write) continue;
    fs.writeFileSync(path.join(root, rel), body);
  }
  // DESIGN.md section 8 on the written seed (scripts/check-pinned.cjs is the main session's gate).
  let pinned;
  try {
    pinned = execFileSync(process.execPath, [path.join(root, 'scripts/check-pinned.cjs'), path.join(root, 'data/default-seed.json')], {encoding:'utf8'});
  } catch (e) {
    console.error(e.stdout || e.message);
    throw new Error('scripts/check-pinned.cjs failed on data/default-seed.json');
  }
  summary.pinned = JSON.parse(pinned.trim().split('\n').pop());
  const n = summary.counts;
  console.log(JSON.stringify(summary, null, 1));
  console.log('Default seed: ' + summary.seed_bytes + ' bytes, ' + summary.records + ' records; ' + n.orders + ' orders, ' + n.order_lines + ' lines, ' + n.points_entries + ' points entries, ' +
    n.card_transactions + ' card transactions; pinned ' + summary.pinned.checks + ' checks, ' + summary.pinned.failed + ' failed; outside ranges: ' + (summary.outside_ranges.join(', ') || 'none') + '.');
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(e.stack || e.message); process.exit(1); }
}
module.exports = {generate, produce, counts, RANGES, CLOCK};
