'use strict';
// Start the PALE Web Host for Visitwise on a fresh run, then load a seed through the Infra MCP (env.load_seed).
// The Host binds to 127.0.0.1 only. Used by the browser tests and, from the command line, for looking at the GUI
// by hand:
//
//   node apps/visitwise/tests/browser/support/host.cjs [--seed seed-<n>|minimal|FILE] [--events FILE] [--run RUN]
//                                                       [--state-dir DIR] [--port PORT]
//
// --seed seed-<n> loads seeds/seed-<n>.json (seed-1 is the Westside, the household's home region); --seed minimal loads
// fixtures/minimal.json (the smoke fixture). Without --seed, seed-1 is used when it exists and minimal otherwise. --events applies a JSON array of scheduled Infra
// events (env.apply_event) after the load. The access link is printed; open it once to start a session.
//
// Besides the Host, the returned object holds two separate MCP connections on the same run: `agent` (role agent,
// for reading back what the GUI wrote) and `infra` (role infra: snapshots, events, virtual time). `mail()` adds
// Mail 1.3.0 on the same run, with the Messaging Router fixed to Visitwise's publisher identity, the way
// examples/deliver-to-mail.cjs delivers a booking notice.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..', '..');
const APP_DIR = path.join(ROOT, 'apps', 'visitwise');
const REGISTRY = path.join(ROOT, 'visitwise.registry.json');
const SEEDS = path.join(APP_DIR, 'seeds');
const SEED_1 = path.join(SEEDS, 'seed-1.json');
const MINIMAL = path.join(APP_DIR, 'fixtures', 'minimal.json');
const {start} = require(path.join(ROOT, 'runtime', 'web', 'server.cjs'));
const {Client} = require(path.join(ROOT, 'runtime', 'client.cjs'));
const {mailSeed, routerConfig} = require(path.join(APP_DIR, 'examples', 'deliver-to-mail.cjs'));

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

// The seed to load: a name or a file. Returns {name, file, data}.
function seedFile(name = 'auto') {
  if (name === 'auto') name = fs.existsSync(SEED_1) ? 'seed-1' : 'minimal';
  if (/^seed-\d+$/.test(name) && fs.existsSync(path.join(SEEDS, name + '.json'))) return {name, file: path.join(SEEDS, name + '.json')};
  if (name === 'minimal') return {name, file: MINIMAL};
  if (fs.existsSync(name)) return {name: path.basename(name, '.json'), file: path.resolve(name)};
  throw new Error('Unknown seed ' + name + ' (use seed-<n> for a file in seeds/, minimal or a file path)');
}
// Every seed in seeds/ (seed-<n>.json, not its .events or .provenance file), in number order.
const allSeeds = () => fs.readdirSync(SEEDS).filter(f => /^seed-\d+\.json$/.test(f))
  .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0])).map(f => f.replace(/\.json$/, ''));

async function connect(app, role, run, stateDir, name) {
  const c = new Client(app, role, run, stateDir, name || ('visitwise-browser-' + app + '-' + role), {registry: REGISTRY});
  await c.initialize();
  return c;
}

const versionText = v => v ? v.epoch + '.' + v.revision : '?';

async function loadSeed(infra, data, requestId = 'browser-seed-' + crypto.randomUUID()) {
  const snap = await infra.call('env.snapshot');
  const r = await infra.call('env.load_seed', {
    expected_version: snap.version, request_id: requestId, data,
    binding: readJson(path.join(APP_DIR, 'fixtures', 'binding.json')),
    policies: readJson(path.join(APP_DIR, 'fixtures', 'policies.json'))
  });
  if (!['ok', 'committed', 'ready', 'loaded'].includes(r.status)) throw new Error('env.load_seed failed: ' + JSON.stringify(r).slice(0, 400));
  return r;
}

async function startVisitwise({seed = 'auto', events = [], run = 'vw-web-' + Date.now().toString(36), stateDir, port = 0} = {}) {
  const chosen = seedFile(seed);
  const data = readJson(chosen.file);
  const dir = stateDir || fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-tests-web-'));
  const host = await start({app: 'visitwise', registry: REGISTRY, run, stateDir: dir, profile: 'sandbox', port});
  const extra = [];
  const infra = await connect('visitwise', 'infra', run, dir, 'visitwise-browser-infra');
  const loaded = await loadSeed(infra, data);
  const applied = [];
  for (const event of events) applied.push(await applyEvent(event));
  const agent = await connect('visitwise', 'agent', run, dir, 'visitwise-browser-readback');

  // Infra: apply one scenario event at its own time. Returns Core's receipt.
  async function applyEvent(event) {
    const snap = await infra.call('env.snapshot');
    return infra.call('env.apply_event', {expected_version: snap.version, event});
  }
  // Infra: move the run's virtual clock forward by some minutes (env.advance_time). Returns {receipt, from, to}.
  async function advanceMinutes(minutes) {
    const snap = await infra.call('env.snapshot');
    const from = snap.snapshot.virtual_now;
    const to = localInstant(new Date(Date.parse(from) + minutes * 60000));
    const receipt = await infra.call('env.advance_time', {expected_version: snap.version, request_id: 'browser-clock-' + crypto.randomUUID(), virtual_now: to});
    return {receipt, from, to};
  }
  const snapshot = () => infra.call('env.snapshot');

  // Mail 1.3.0 on the same run: the account holder's empty mailbox (loaded by Mail's Infra), a Mail Agent for the
  // read-back, and the Messaging Router for Visitwise's fixed publisher identity. deliver(noticeId) reads the
  // outbound CloudEvent through the Visitwise Agent, publishes it as Infra and reads the Mail record back.
  let mailParts = null;
  async function mail() {
    if (mailParts) return mailParts;
    const mailInfra = await connect('mail', 'infra', run, dir, 'visitwise-browser-mail-infra');
    extra.push(mailInfra);
    const seedMail = mailSeed();
    const m0 = await mailInfra.call('env.snapshot');
    const ml = await mailInfra.call('env.load_seed', {expected_version: m0.version, request_id: 'browser-mail-seed', ...seedMail});
    if (ml.status !== 'ready') throw new Error('Mail seed failed: ' + JSON.stringify(ml).slice(0, 400));
    const mailAgent = await connect('mail', 'agent', run, dir, 'visitwise-browser-mail-reader');
    extra.push(mailAgent);
    const configFile = path.join(dir, 'router-' + run + '.json');
    fs.writeFileSync(configFile, JSON.stringify(routerConfig('allowed'), null, 2));
    const router = new Client(null, null, null, null, 'visitwise-browser-publisher', {commandArgs: [path.join(ROOT, 'runtime/messaging/service.cjs'),
      '--config', configFile, '--publisher', 'visitwise', '--run', run, '--state-dir', dir]});
    extra.push(router);
    await router.initialize();
    const before = await mailInfra.call('env.snapshot');
    async function deliver(noticeId) {
      const outbound = await agent.call('visitwise.notices.outbound', {notice_id: noticeId});
      if (outbound.status !== 'ok') throw new Error('notices.outbound: ' + JSON.stringify(outbound).slice(0, 300));
      const message = outbound.message;
      const requestId = 'visitwise-' + noticeId + '-e' + outbound.version.epoch;
      const receipt = await router.call('router.publish', {request_id: requestId, message});
      const retry = await router.call('router.publish', {request_id: requestId, message});
      const received = receipt.status === 'committed' ? await mailAgent.call('mail.get', {id: receipt.event_id}) : null;
      const after = await mailInfra.call('env.snapshot');
      return {outbound, message, requestId, receipt, retry, received, mailBefore: before, mailAfter: after};
    }
    // Mail's own Web Host on the same run and state directory, so the delivered record can be shown in Mail's GUI.
    // Starting a Host against existing state never resets it.
    let mailWeb = null;
    async function web(webPort = 0) {
      if (!mailWeb) { mailWeb = await start({app: 'mail', registry: REGISTRY, run, stateDir: dir, profile: 'sandbox', port: webPort}); extra.push({close: () => mailWeb.close()}); }
      return mailWeb;
    }
    mailParts = {mailInfra, mailAgent, router, deliver, web, seeded: seedMail};
    return mailParts;
  }

  return {
    ...host, run, stateDir: dir, infra, agent, seed: chosen.name, seedFile: chosen.file, data, loaded, applied,
    applyEvent, advanceMinutes, snapshot, mail, versionText,
    async close() {
      await Promise.allSettled([infra.close(), agent.close(), ...extra.map(c => c.close())]);
      await host.close();
      if (!stateDir) fs.rmSync(dir, {recursive: true, force: true});
    }
  };
}

// An instant in Los Angeles local time with its offset ("2026-11-18T09:11:00-08:00"), as the App's clock reads.
function localInstant(date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'}).formatToParts(date).map(p => [p.type, p.value]));
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  const offset = Math.round((wall - date.getTime()) / 60000);
  const sign = offset < 0 ? '-' : '+', abs = Math.abs(offset);
  return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute + ':' + parts.second +
    sign + String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
}

module.exports = {startVisitwise, connect, loadSeed, seedFile, allSeeds, localInstant, versionText, ROOT, APP_DIR, REGISTRY};

if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    const k = process.argv[i], v = process.argv[i + 1];
    if (!['--seed', '--events', '--run', '--state-dir', '--port'].includes(k) || !v) {
      console.error('Usage: host.cjs [--seed seed-<n>|minimal|FILE] [--events FILE] [--run RUN] [--state-dir DIR] [--port PORT]');
      process.exit(2);
    }
    if (k === '--port') args.port = Number(v);
    else if (k === '--events') args.events = readJson(v);
    else if (k === '--state-dir') args.stateDir = v;
    else args[k.slice(2)] = v;
  }
  startVisitwise(args).then(h => {
    console.log(JSON.stringify({url: h.url, accessUrl: h.accessUrl, run: h.run, stateDir: h.stateDir, seed: h.seed,
      events: h.applied.map(r => r.status)}));
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => h.close().then(() => process.exit(0)));
  }).catch(e => { console.error(e); process.exit(1); });
}
