#!/usr/bin/env node
'use strict';

// Starts the public PALE Web Host for TableRound and, through a separate local
// Infra MCP connection on the same run, loads a scenario and plays desk/peer
// events. The browser only ever talks to the Host's business interface.
//
//   node apps/tableround/examples/web.cjs                      # fixtures/minimal.json (Inez, Copper, seat 4)
//   node apps/tableround/examples/web.cjs --scenario last-seat # one seat left
//   node apps/tableround/examples/web.cjs --scenario november-inez --events reschedule
//   node apps/tableround/examples/web.cjs --scenario history     # the whole 2025-2026 history (24 past leagues)
//
// While it runs, type desk commands on stdin (Infra connection, not the page):
//   event <name>     apply an envelope from examples/lib/events.cjs (key or event_id), e.g. "event mei-yes"
//   advance <iso>    move the virtual clock, e.g. "advance 2026-11-07T13:45:00-08:00"
//   scenario <id>    load another scenario from fixtures/scenarios
//   state            print the clock and Core version
//   quit

const path = require('node:path');
const fs = require('node:fs');
const readline = require('node:readline');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const {start} = require(path.join(ROOT, 'runtime', 'web', 'server.cjs'));
const {Client} = require(path.join(ROOT, 'runtime', 'client.cjs'));
const events = require('./lib/events.cjs');

function parse(argv) {
  const out = {run: 'tableround-web', scenario: null, events: [], at: null, port: 0, stateDir: null};
  for (let i = 0; i < argv.length; i += 2) {
    const [k, v] = [argv[i], argv[i + 1]];
    if (!v) throw Error('Missing value for ' + k);
    if (k === '--run') out.run = v;
    else if (k === '--scenario') out.scenario = v;
    else if (k === '--events') out.events = v.split(',').filter(Boolean);
    else if (k === '--at') out.at = v;
    else if (k === '--port') out.port = Number(v);
    else if (k === '--state-dir') out.stateDir = path.resolve(v);
    else throw Error('Usage: web.cjs [--scenario ID|history] [--events a,b] [--at ISO] [--run NAME] [--state-dir DIR] [--port N]');
  }
  out.stateDir = out.stateDir || path.join(ROOT, '.artifacts', 'tableround-web', out.run);
  return out;
}

// The four half-year partitions of fixtures/history loaded as one seed (editions and public events concatenated; binding and clock of
// the last partition), so the pages can be paged through the whole delivered history.
function historySeed() {
  const parts = ['2025h1', '2025h2', '2026h1', '2026h2'].map(id => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'history', 'partitions', id + '.json'), 'utf8')));
  const last = parts[parts.length - 1];
  return {data: {...last.data, editions: parts.flatMap(p => p.data.editions), public_events: parts.flatMap(p => p.data.public_events)}, binding: last.binding, virtual_now: last.as_of};
}

function envelope(name) {
  const all = Object.values(events).filter(e => e && e.event_id);
  const found = events[name] && events[name].event_id ? events[name] : all.find(e => e.event_id === name);
  if (!found) throw Error('Unknown event ' + name + '. Known: ' + all.map(e => e.event_id).join(', '));
  return found;
}

async function desk(infra) {
  const version = async () => (await infra.call('env.snapshot', {})).version;
  let n = 0;
  return {
    async scenario(id) {
      const f = id === 'history' ? historySeed() : JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'scenarios', id + '.json'), 'utf8'));
      const r = await infra.call('env.load_seed', {expected_version: await version(), data: f.data, binding: f.binding, virtual_now: f.virtual_now, request_id: `web-load-${id}-${Date.now()}`});
      if (r.status !== 'ready') throw Error('Scenario did not load: ' + JSON.stringify(r).slice(0, 400));
      return r;
    },
    async event(name) {
      const e = envelope(name);
      const r = await infra.call('env.apply_event', {expected_version: await version(), event: e});
      return {event_id: e.event_id, status: r.status, message: r.message};
    },
    async advance(at) {
      const r = await infra.call('env.advance_time', {expected_version: await version(), virtual_now: at, request_id: 'web-clock-' + (++n) + '-' + Date.now()});
      return {status: r.status, virtual_now: at, message: r.message};
    },
    async state() {
      const s = await infra.call('env.snapshot', {});
      return {virtual_now: s.snapshot && (s.snapshot.virtual_now || s.snapshot.clock), version: s.version};
    }
  };
}

async function main() {
  const opt = parse(process.argv.slice(2));
  fs.mkdirSync(opt.stateDir, {recursive: true});
  const registry = path.join(__dirname, '..', 'registry.json');
  const host = await start({app: 'tableround', registry, run: opt.run, stateDir: opt.stateDir, profile: 'sandbox', port: opt.port});
  const infra = new Client('tableround', 'infra', opt.run, opt.stateDir, 'tableround-web-desk', {registry});
  await infra.initialize();
  const d = await desk(infra);
  if (opt.scenario) await d.scenario(opt.scenario);
  for (const e of opt.events) console.log('event', JSON.stringify(await d.event(e)));
  if (opt.at) console.log('advance', JSON.stringify(await d.advance(opt.at)));
  console.log('Open ' + host.accessUrl);
  console.log(`TableRound business pages on run ${opt.run} (state ${path.relative(ROOT, opt.stateDir) || opt.stateDir}). Desk commands: event <name> | advance <iso> | scenario <id> | state | quit`);
  const stop = async () => { await infra.close(); await host.close(); process.exit(0); };
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);
  const rl = readline.createInterface({input: process.stdin});
  rl.on('line', async line => {
    const [cmd, arg] = line.trim().split(/\s+/);
    try {
      if (!cmd) return;
      if (cmd === 'quit' || cmd === 'exit') return stop();
      if (cmd === 'event') console.log(JSON.stringify(await d.event(arg)));
      else if (cmd === 'advance') console.log(JSON.stringify(await d.advance(arg)));
      else if (cmd === 'scenario') console.log(JSON.stringify({status: (await d.scenario(arg)).status, scenario: arg}));
      else if (cmd === 'state') console.log(JSON.stringify(await d.state()));
      else console.log('Unknown command. event <name> | advance <iso> | scenario <id> | state | quit');
    } catch (error) { console.log('error: ' + error.message); }
  });
  rl.on('close', () => { if (!process.stdin.isTTY) return; stop(); });
}

main().catch(error => { console.error(error); process.exitCode = 1; });
