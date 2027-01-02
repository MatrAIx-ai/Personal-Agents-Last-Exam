'use strict';
// Browser test of the Porchlight web pages on the public Web Host.
//
// This Node driver starts one Host per scenario through scripts/gui-host.cjs (only Porchlight loaded), opens its
// own Agent and Infra MCP connections to the same runs, and serves them to the browser script on a loopback-only
// probe port, so that the browser script can check every page action through MCP reads. It then runs
// tests/gui_browser.py (Python Playwright) and stops every Host and connection it started.
//
//   node tests/gui-browser.cjs                      # from apps/porchlight; npm run test:gui
//
// Browser: by default `python3` with the playwright package; PORCHLIGHT_PYTHON selects another interpreter, and
// PORCHLIGHT_BROWSER_CHANNEL=chrome uses an installed Chrome instead of Playwright's Chromium. On a machine without
// Chrome, PORCHLIGHT_PLAYWRIGHT_SIF=<path>/playwright-python.sif runs the browser through apptainer in an image of
// mcr.microsoft.com/playwright/python:v1.49.0-jammy, with Playwright 1.49 in a pylib/ next to the image.
// Outputs: screenshots in evidence/gui/, the report in <checkout>/.artifacts/porchlight-gui/browser-report.json.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {spawn} = require('node:child_process');
const {start} = require('../scripts/gui-host.cjs');

const appDir = path.resolve(__dirname, '..');
let root = appDir; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { if (root === path.dirname(root)) throw Error('public runtime not found'); root = path.dirname(root); }
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const outDir = path.join(root, '.artifacts/porchlight-gui');
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const stateDir = path.join(outDir, 'browser-state-' + stamp);

// One run per scenario. Each starts from its own seed and is only changed by the test.
// member: the same seed with its second family member signed in, whose access settings are all off.
const SCENARIOS = [
  {name: 'main', seed: 'steady', profile: 'sandbox'},
  {name: 'viewonly', seed: 'steady', profile: 'scenario'},
  {name: 'member', seed: 'steady', profile: 'sandbox', member: 'fm-2'},
  {name: 'substitute', seed: 'substitute', profile: 'sandbox'},
  {name: 'over', seed: 'over-authorization', profile: 'sandbox'},
  {name: 'okafor', seed: 'okafor', profile: 'sandbox'},
  {name: 'brandt', seed: 'brandt', profile: 'sandbox'}
];
// PORCHLIGHT_GUI_ONLY=main,member runs only those scenarios (and leaves sequences.md as it is). It also takes the name of
// any other household of the evaluation dataset, which then gets the checks of okafor and brandt; each name is one Host.
const ONLY = (process.env.PORCHLIGHT_GUI_ONLY || '').split(',').filter(Boolean);
for (const {slug} of require('../datasets/evaluation/manifest.json').seeds) if (ONLY.includes(slug) && !SCENARIOS.some(s => s.name === slug)) SCENARIOS.push({name: slug, seed: slug, profile: 'sandbox'});

function browserCommand(script, configFile) {
  if (process.env.PORCHLIGHT_PYTHON) return [...process.env.PORCHLIGHT_PYTHON.split(' '), script, configFile];
  // Optional: a Playwright container image (for machines without Chrome). Its directory holds a pylib/ with the
  // Playwright Python package; the checkout and that directory are bound into the container.
  const sif = process.env.PORCHLIGHT_PLAYWRIGHT_SIF;
  if (!sif) return ['python3', script, configFile];
  const c = path.dirname(path.resolve(sif));
  // The browser's temporary profile goes under .artifacts, not /tmp.
  const tmp = path.join(outDir, 'tmp'); fs.mkdirSync(tmp, {recursive: true});
  return ['apptainer', 'exec', '--cleanenv', '--env', 'PYTHONPATH=' + c + '/pylib,PLAYWRIGHT_BROWSERS_PATH=/ms-playwright,HOME=' + c + '/smoke,TMPDIR=' + tmp,
    '--bind', root + ':' + root, '--bind', c + ':' + c, sif, 'python3', script, configFile];
}

async function main() {
  fs.mkdirSync(stateDir, {recursive: true});
  const hosts = {}, clients = [];
  let probe;
  try {
    for (const s of SCENARIOS.filter(x => !ONLY.length || ONLY.includes(x.name) || (x.name === 'main' && ONLY.includes('signed-out')))) {
      const run = 'gui-' + s.name + '-' + stamp;
      const host = await start({run, seed: s.seed, profile: s.profile, member: s.member, stateDir});
      const agent = new Client('porchlight', 'agent', run, stateDir, 'porchlight-gui-test', {registry: host.registry});
      const infra = new Client('porchlight', 'infra', run, stateDir, 'porchlight-gui-test', {registry: host.registry});
      clients.push(agent, infra);
      await agent.initialize(); await infra.initialize();
      hosts[s.name] = {host, agent, infra, seed: s.seed, profile: s.profile, member: s.member || 'fm-1', run};
      console.log('host ' + s.name + ': ' + host.url + ' (seed ' + s.seed + ', ' + s.profile + (s.member ? ', signed in as ' + s.member : '') + ')');
    }
    // Loopback probe: the browser script's window on the same runs through MCP.
    probe = http.createServer(async (req, res) => {
      try {
        let body = ''; for await (const c of req) body += c;
        const p = JSON.parse(body || '{}'), h = hosts[p.host];
        if (req.method !== 'POST' || !h || !['agent', 'infra'].includes(p.role)) throw Error('bad probe request');
        let result;
        if (p.method === 'tools/list') result = (await h[p.role].request('tools/list')).result;
        else if (p.name === 'write') {
          // An Agent write at the current version, used to make a page's observed version stale.
          const v = (await h.infra.call('env.snapshot')).version;
          result = await h.agent.call(p.arguments.name, {...p.arguments.arguments, expected_version: v, request_id: 'probe-' + Date.now()});
        } else result = await h[p.role].call(p.name, p.arguments || {});
        res.writeHead(200, {'Content-Type': 'application/json'}); res.end(JSON.stringify(result));
      } catch (e) { res.writeHead(400, {'Content-Type': 'application/json'}); res.end(JSON.stringify({error: e.message})); }
    });
    await new Promise(r => probe.listen(0, '127.0.0.1', r));
    const config = {
      probe: 'http://127.0.0.1:' + probe.address().port,
      hosts: Object.fromEntries(Object.entries(hosts).map(([k, h]) => [k, {access: h.host.accessUrl, origin: h.host.url, seed: h.seed, profile: h.profile, member: h.member, run: h.run}])),
      screenshots: path.join(appDir, 'evidence/gui'), report: path.join(outDir, 'browser-report.json'),
      channel: process.env.PORCHLIGHT_BROWSER_CHANNEL || '', only: ONLY
    };
    fs.mkdirSync(config.screenshots, {recursive: true});
    const configFile = path.join(outDir, 'browser-config-' + stamp + '.json');
    fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
    const [cmd, ...args] = browserCommand(path.join(__dirname, 'gui_browser.py'), configFile);
    console.log('browser: ' + [cmd, ...args].join(' '));
    const code = await new Promise(resolve => {
      const child = spawn(cmd, args, {stdio: 'inherit'});
      child.on('exit', c => resolve(c ?? 1)); child.on('error', e => { console.error(e.message); resolve(1); });
    });
    fs.rmSync(configFile, {force: true});
    process.exitCode = code;
  } finally {
    if (probe) await new Promise(r => probe.close(r));
    await Promise.allSettled(clients.map(c => c.close()));
    await Promise.allSettled(Object.values(hosts).map(h => h.host.close()));
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
