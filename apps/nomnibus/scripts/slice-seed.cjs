'use strict';
// The slicer (proposal §4 "Slices and fixtures"). A timeline is a base seed plus ordered steps: events exactly as Infra applies them
// with env.apply_event ({event_id, at, operation, payload}), and insert steps ({step:'insert', id, at, records:{<collection>:[...]}}) for
// records no event produces. The seed at a clock is the base after every step at or before the clock, applied with the App's own
// applyEvent, then settled at the clock (due cutoffs stored) and checked with the seed schema and validateSeed. The later steps,
// in at order, are its staged schedule; they must all be events.
//   node scripts/slice-seed.cjs --clock <instant> [--base SEED --events EVENTS] [--out FILE] [--schedule-out FILE] [--every]
// Without --base the timeline is the dataset's, rebuilt in memory by scripts/generate-dataset.cjs (fixed seed). --every validates
// after each step as Core does after each env.apply_event. Prints one JSON line: counts, sizes and the env.load_seed request size.
const fs = require('node:fs'), path = require('node:path');
const {root, readJson, sha256} = require('./lib.cjs');

const APP = 'nomnibus';
const LINE_LIMIT = 2 * 1024 * 1024; // runtime/core/mcp.cjs refuses a request line over this many bytes
const SCHEDULE_SCHEMA = 'nomnibus.schedule.v1';
const ms = v => Date.parse(v);
// Paths relative to the repository root; a file outside it is named by its base name only.
const rel = p => {const r = path.relative(path.resolve(root, '../..'), path.resolve(p)); return r.startsWith('..') || path.isAbsolute(r) ? path.basename(p) : r.split(path.sep).join('/');};
const copy = v => structuredClone(v);

let cached = null;
function app() {
  if (cached) return cached;
  const plugin = require('../plugin.cjs'), settle = require('../src/settle.cjs');
  const {compile} = require('../tests/schema-validator.cjs');
  const file = path.join(root, 'schemas/seed.schema.json');
  const schema = fs.existsSync(file) ? readJson(file) : require('./contracts.cjs').SEED;
  const events = path.join(root, 'schemas/events.schema.json');
  cached = {plugin, settle, schema, compile, valid:compile(schema, path.join(root, 'schemas')), event:compile(fs.existsSync(events) ? readJson(events) : require('./contracts.cjs').EVENT_SCHEMA, path.join(root, 'schemas')),
    policy:require('./contracts.cjs').POLICIES.scenario};
  return cached;
}
// The trusted binding of a seed (as fixtures/binding.json): Iris, her account and every object ID.
const bindingFor = (seed, objects = true) => ({people:[{person_id:seed.owner_person_id, name:seed.employee.name}],
  accounts:[{app_id:APP, account_id:seed.account_id, owner_person_id:seed.owner_person_id}], objects:objects ? {[APP]:app().plugin.objects(seed)} : {}});
const context = (clock, seed) => ({app_id:APP, run_id:'dataset', role:'infra', binding:bindingFor(seed, false), policy:app().policy, virtual_now:clock});

// Seed schema, then validateSeed at the clock (Core's validateData); throws with the failing check.
function check(seed, clock) {
  const {plugin, valid} = app();
  if (!valid(seed)) throw Object.assign(new Error('The seed at ' + clock + ' fails schemas/seed.schema.json at ' + schemaProblem(seed) + '.'), {code:'invalid_seed'});
  plugin.validateSeed(context(clock, seed), seed);
  return seed;
}
// The first top-level key, record and field that fails the seed schema.
function schemaProblem(seed) {
  const {schema, compile} = app(), dir = path.join(root, 'schemas');
  for (const [key, sub] of Object.entries(schema.properties)) {
    if (compile(sub, dir)(seed[key])) continue;
    if (!Array.isArray(seed[key]) || !sub.items) return key;
    const i = seed[key].findIndex(x => !compile(sub.items, dir)(x)), item = seed[key][i], props = sub.items.properties || {};
    const field = item && typeof item === 'object' ? Object.keys(item).find(f => !props[f] || !compile(props[f], dir)(item[f])) : null;
    return key + '[' + i + '] ' + JSON.stringify(item).slice(0, 80) + (field ? ' field ' + field + '=' + JSON.stringify(item[field]).slice(0, 200) : '');
  }
  return 'the top level';
}
const isEvent = s => typeof s.operation === 'string';
const stepId = s => isEvent(s) ? s.event_id : s.id;
function applyStep(data, step) {
  const ctx = context(step.at, data);
  if (isEvent(step)) {
    if (!app().event(step)) throw Object.assign(new Error('The event does not match schemas/events.schema.json.'), {code:'invalid_event'});
    return app().plugin.applyEvent(ctx, data, copy(step));
  }
  if (step.step === 'insert') {
    app().settle.settle(ctx, data);
    for (const [key, list] of Object.entries(step.records || {})) {
      if (!Array.isArray(data[key])) throw new Error('Insert step ' + step.id + ' names an unknown collection ' + key + '.');
      data[key].push(...copy(list));
    }
    return data;
  }
  throw new Error('Unknown timeline step ' + JSON.stringify(stepId(step)));
}
// The seed at a clock and the later steps (its staged schedule). Steps must be in at order; the base is never changed. A later
// insert step cannot be staged: with partial the schedule ends before it (until = its at), else the cut is refused.
function slice(timeline, clock, {every = false, validate = true, partial = false} = {}) {
  const clockMs = ms(clock);
  if (!Number.isFinite(clockMs)) throw new Error('The clock ' + clock + ' is not a valid instant.');
  let data = copy(timeline.base), applied = 0, previous = -Infinity;
  const later = [];
  for (const step of timeline.steps) {
    const at = ms(step.at);
    if (!Number.isFinite(at) || at < previous) throw new Error('Step ' + stepId(step) + ' is out of at order (' + step.at + ').');
    previous = at;
    if (at > clockMs) {later.push(step); continue;}
    try {data = applyStep(data, step);} catch (e) {throw new Error('Step ' + stepId(step) + ' (' + (step.operation || step.step) + ') at ' + step.at + ' failed: ' + (e.code || '') + ' ' + e.message);}
    if (every) check(data, step.at);
    applied++;
  }
  const stop = later.findIndex(s => !isEvent(s));
  if (stop >= 0 && !partial) throw new Error((later.length - stop) + ' steps after ' + clock + ' include a non-event step (' + stepId(later[stop]) + '); it cannot be staged.');
  app().settle.settle(context(clock, data), data);
  if (validate) check(data, clock);
  const events = (stop >= 0 ? later.slice(0, stop) : later).map(copy);
  return {seed:data, clock, applied, events, until:stop >= 0 ? {at:later[stop].at, step:stepId(later[stop]), steps_not_staged:later.length - stop} : null};
}
// Applies staged events to a copy of the seed in order, as Infra would; throws on the first refusal.
function replay(seed, clock, events) {
  return slice({base:seed, steps:events}, events.length ? events[events.length - 1].at : clock).seed;
}
const eventsOf = json => Array.isArray(json) ? json : json && Array.isArray(json.events) ? json.events : [];
const scheduleFile = (clock, seedPath, events, note) => ({schema:SCHEDULE_SCHEMA, clock, seed:seedPath, note, events});
const scheduleNote = r => 'Events after the clock in at order; apply each with env.apply_event to the seed.' + (r.until ? ' The schedule ends before ' + r.until.at +
  ': the decisive weeks (scripts/decisive.cjs) are records, not events, and data/default-seed.json carries them with the rest of the history.' : '');

// The env.load_seed request (seed, binding, bundle, clock) as one JSON-RPC line, the unit Core's 2 MiB limit applies to.
function bundleFor(seed) {
  const file = path.join(root, 'contribution/dataset.json');
  if (!fs.existsSync(file)) return null;
  const dataset = readJson(file), cat = path.join(root, 'contribution/assets.catalog.json');
  dataset.expected_counts = {...dataset.expected_counts, records:app().plugin.records(seed).length, assets:0};
  return {dataset, catalog:fs.existsSync(cat) ? readJson(cat) : {schema_version:'pale.asset-catalog.v1', catalog_id:APP + '-assets', app_id:APP, dataset_ref:'dataset.json', assets:[], extensions:[]}, blobs:{}};
}
function loadArguments(seed, clock, request_id = 'load-seed', expected_version = {epoch:1, revision:0}) {
  const bundle = bundleFor(seed), args = {expected_version, request_id, data:seed, binding:bindingFor(seed), virtual_now:clock};
  if (bundle) args.bundle = bundle;
  return args;
}
const requestLineBytes = args => Buffer.byteLength(JSON.stringify({jsonrpc:'2.0', id:1, method:'tools/call', params:{name:'env.load_seed', arguments:args}}));
function sizeReport(seed, clock) {
  const text = JSON.stringify(seed) + '\n', line = requestLineBytes(loadArguments(seed, clock));
  return {bytes:Buffer.byteLength(text), sha256:sha256(text), records:app().plugin.records(seed).length, objects:app().plugin.objects(seed).length,
    load_seed_line_bytes:line, line_limit_bytes:LINE_LIMIT, fits_one_request:line <= LINE_LIMIT};
}
function write(file, value) {
  const text = JSON.stringify(value) + '\n';
  fs.mkdirSync(path.dirname(path.resolve(file)), {recursive:true});
  fs.writeFileSync(file, text);
  return text;
}
function datasetTimeline() {
  const G = require('./generate-dataset.cjs');
  return G.timeline();
}

function main(argv) {
  const opt = name => {const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null;};
  const clock = opt('--clock');
  if (!clock) {console.error('usage: node scripts/slice-seed.cjs --clock <instant> [--base SEED --events EVENTS] [--out FILE] [--schedule-out FILE] [--every]'); return 64;}
  const t0 = Date.now(), base = opt('--base');
  const timeline = base ? {base:readJson(base), steps:opt('--events') ? eventsOf(readJson(opt('--events'))) : []} : datasetTimeline();
  const r = slice(timeline, clock, {every:argv.includes('--every'), partial:!base});
  const out = opt('--out'), scheduleOut = opt('--schedule-out');
  if (out) write(out, r.seed);
  if (scheduleOut) write(scheduleOut, scheduleFile(clock, out ? rel(out) : null, r.events, scheduleNote(r)));
  console.log(JSON.stringify({clock, steps_applied:r.applied, events_after:r.events.length, until:r.until, seed_schema:'passed', validateSeed:'passed', ...sizeReport(r.seed, clock),
    ms:Date.now() - t0, written:[out, scheduleOut].filter(Boolean).map(rel)}));
  return 0;
}

module.exports = {APP, LINE_LIMIT, SCHEDULE_SCHEMA, app, bindingFor, context, check, isEvent, applyStep, slice, replay, eventsOf, scheduleFile, scheduleNote, bundleFor, loadArguments,
  requestLineBytes, sizeReport, write, rel};
if (require.main === module) {
  try {process.exitCode = main(process.argv.slice(2));} catch (e) {console.error(e.message); process.exitCode = 1;}
}
