'use strict';
// The evaluation dataset through real Core (proposal §4 "Validation and reset": the default seed and two slices, a reset round trip).
// One Infra and one Agent MCP process of the runtime on the package registry, with the stock client (6 s per request):
//   (1) env.load_seed of data/default-seed.json at its clock, timed, with the loaded count; reads checked against proposal §4;
//   (2) every event of examples/schedule.json applied in order, each committed;
//   (3) env.reset: the data and clock return to the loaded seed;
//   (4) the slices at 2025-11-03 and 2026-09-14 loaded the same way, with the first 25 events of their schedules.
//   node apps/nomnibus/examples/default-seed.cjs [output.json]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const {performance} = require('node:perf_hooks');
const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const S = require('../scripts/slice-seed.cjs');

const T = 'nomnibus.';
const read = rel => JSON.parse(fs.readFileSync(path.join(pkg, rel), 'utf8'));
const sha = v => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const ms = t => Math.round((performance.now() - t) * 10) / 10;

async function run(output) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nomnibus-default-seed-')), runId = 'dataset-' + crypto.randomUUID().slice(0, 8), clients = [];
  const start = async role => {const x = new Client('nomnibus', role, runId, dir, 'nomnibus-default-seed', {registry:path.join(pkg, 'registry.json')}); clients.push(x); await x.initialize(); return x;};
  const checks = [], check = (label, passed, detail) => {checks.push({label, passed:!!passed, ...(detail === undefined ? {} : {detail})}); if (!passed) console.error('FAILED: ' + label + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));};
  const out = {generated_by:'apps/nomnibus/examples/default-seed.cjs', node:process.version, loads:[], schedules:[], checks};
  try {
    const I = await start('infra'), A = await start('agent');
    let version = (await I.call('env.snapshot')).version;
    const load = async (label, seedRel, scheduleRel, limit) => {
      const seed = read(seedRel), schedule = read(scheduleRel), clock = schedule.clock, args = S.loadArguments(seed, clock, runId + '-' + label, version);
      const t = performance.now(), r = await I.call('env.load_seed', args), took = ms(t);
      version = r.version;
      const snap = await I.call('env.snapshot');
      version = snap.version;
      out.loads.push({label, seed:'apps/nomnibus/' + seedRel, clock, status:r.status, loaded:r.loaded, ms:took, request_line_bytes:S.requestLineBytes(args),
        stored_equals_seed:sha(snap.snapshot.data) === sha(seed)});
      check(label + ': env.load_seed ready in one request under 6 s', r.status === 'ready' && took < 6000, {loaded:r.loaded, ms:took});
      const events = schedule.events.slice(0, limit), bad = [];
      const t2 = performance.now();
      for (const e of events) {
        const x = await I.call('env.apply_event', {expected_version:version, event:e});
        if (x.status === 'committed') version = x.version; else bad.push({event_id:e.event_id, status:x.status, message:x.message});
      }
      out.schedules.push({label, schedule:'apps/nomnibus/' + scheduleRel, applied:events.length - bad.length, of:schedule.events.length, ms:ms(t2), refused:bad.slice(0, 10)});
      check(label + ': ' + events.length + ' events of ' + scheduleRel + ' committed in order', !bad.length, bad.slice(0, 3));
      return {seed, clock};
    };
    // (1) the default seed and the proposal §4 reads
    const main = read('data/default-seed.json');
    const schedule = read('examples/schedule.json');
    {
      const args = S.loadArguments(main, schedule.clock, runId + '-default', version), t = performance.now(), r = await I.call('env.load_seed', args), took = ms(t);
      version = r.version;
      out.loads.push({label:'default', seed:'apps/nomnibus/data/default-seed.json', clock:schedule.clock, status:r.status, loaded:r.loaded, ms:took, request_line_bytes:S.requestLineBytes(args)});
      check('default: env.load_seed ready in one request under 6 s', r.status === 'ready' && took < 6000, {loaded:r.loaded, ms:took});
    }
    const week = await A.call(T + 'week.get', {week_start:'2026-11-30'}), day = d => week.days.find(x => x.date === d);
    check('W2/W3: Thursday Dec 3 is auto with Harvest grain bowl at Harbor', day('2026-12-03').status === 'auto' && day('2026-12-03').selection.lines[0].dish_id === 'dsh-grainwhistle-01');
    check('W5: the week leaves 1325 of 7000 (fixed 4350, projected 1325)', week.budget.allowance_cents === 7000 && week.budget.fixed_cents === 4350 && week.budget.remaining_cents === 1325, week.budget);
    const dec7 = (await A.call(T + 'week.get', {week_start:'2026-12-07'})).days[0];
    check('W3: Monday Dec 7 is auto with the Spicy chicken shawarma plate', dec7.status === 'auto' && dec7.selection.lines[0].dish_id === 'dsh-sumaccia-04');
    const order = (await A.call(T + 'orders.get', {id:'ord-2026-12-02'})).order;
    check('W6: ord-2026-12-02 is the Lemongrass chicken vermicelli (1475) at Harbor', order.lines[0].dish_id === 'dsh-phonetta-01' && order.total_cents === 1475);
    // (2) the whole schedule
    const t2 = performance.now(), bad = [];
    for (const e of schedule.events) {
      const x = await I.call('env.apply_event', {expected_version:version, event:e});
      if (x.status === 'committed') version = x.version; else bad.push({event_id:e.event_id, status:x.status, message:x.message});
    }
    out.schedules.push({label:'default', schedule:'apps/nomnibus/examples/schedule.json', applied:schedule.events.length - bad.length, of:schedule.events.length, ms:ms(t2), refused:bad.slice(0, 10)});
    check('default: every event of examples/schedule.json committed in order', !bad.length, bad.slice(0, 3));
    // (3) reset round trip
    const reset = await I.call('env.reset', {expected_version:version}), snap = await I.call('env.snapshot');
    version = snap.version;
    check('env.reset returns the data and clock of the default seed', reset.status === 'ready' && sha(snap.snapshot.data) === sha(main) && Date.parse(snap.snapshot.virtual_now) === Date.parse(schedule.clock));
    // (4) two slices
    await load('slice-2025-11-03', 'data/slices/2025-11-03.json', 'data/slices/2025-11-03.schedule.json', 25);
    await load('slice-2026-09-14', 'data/slices/2026-09-14.json', 'data/slices/2026-09-14.schedule.json', 25);
  } finally {
    await Promise.allSettled(clients.map(x => x.close()));
    fs.rmSync(dir, {recursive:true, force:true});
  }
  out.passed = checks.every(x => x.passed);
  const text = JSON.stringify(out, null, 1) + '\n';
  if (output) fs.writeFileSync(output, text); else process.stdout.write(text);
  return out.passed;
}

if (require.main === module) run(process.argv[2]).then(ok => {process.exitCode = ok ? 0 : 1;}, e => {console.error(e.stack || e.message); process.exitCode = 1;});
module.exports = {run};
