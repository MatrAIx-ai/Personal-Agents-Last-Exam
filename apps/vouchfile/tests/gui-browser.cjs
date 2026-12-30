'use strict';
// Browser test of the Vouchfile web pages on the public Web Host.
//
//   node tests/gui-browser.cjs            # from apps/vouchfile; npm run test:gui
//
// Starts one Host per scenario through scripts/gui-host.cjs, opens its own Agent and Infra connections to the same runs,
// and serves them to tests/gui_browser.py on a loopback port, so that the browser script checks every page action through
// MCP reads. Needs python3 with Playwright and Google Chrome; VOUCHFILE_PYTHON chooses another interpreter and
// VOUCHFILE_BROWSER=chromium uses Playwright's own Chromium. Pictures and the ordered sequences go to evidence/gui/, the
// report to <checkout>/.artifacts/vouchfile-gui/browser-report.json.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {spawn} = require('node:child_process');
const {start, findRoot, REGISTRY} = require('../scripts/gui-host.cjs');

const appDir = path.resolve(__dirname, '..'), root = findRoot(), {Client} = require(path.join(root, 'runtime/client.cjs'));
const outDir = path.join(root, '.artifacts/vouchfile-gui'), stamp = Date.now().toString(36), stateDir = path.join(outDir, 'state-' + stamp);
const SCENARIOS = {main: {seed: 'tavish'}, viewonly: {seed: 'tavish', profile: 'scenario'}, smoke: {seed: 'smoke'}, kofi: {seed: 'kofi'}};

async function main() {
  fs.mkdirSync(stateDir, {recursive: true});
  const hosts = {}, clients = []; let probe;
  try {
    for (const [name, options] of Object.entries(SCENARIOS)) {
      const run = 'gui-' + name + '-' + stamp, host = await start({...options, run, stateDir});
      hosts[name] = {host};
      for (const role of ['agent', 'infra']) { const c = new Client('vouchfile', role, run, stateDir, 'vouchfile-gui-test', {registry: REGISTRY}); clients.push(c); await c.initialize(); hosts[name][role] = c; }
    }
    probe = http.createServer(async (req, res) => {
      try {
        let body = ''; for await (const part of req) body += part;
        const {host, role, name, args} = JSON.parse(body), h = hosts[host];
        let result;
        if (role === 'write') result = await h.agent.call(name, {...args, expected_version: (await h.infra.call('env.snapshot')).version, request_id: 'probe-' + Date.now()});
        else if (role === 'event') result = await h.infra.call('env.apply_event', {expected_version: (await h.infra.call('env.snapshot')).version, event: args});
        else result = await h[role].call(name, args || {});
        res.end(JSON.stringify(result));
      } catch (error) { res.statusCode = 400; res.end(JSON.stringify({error: error.message})); }
    });
    await new Promise(done => probe.listen(0, '127.0.0.1', done));
    const config = path.join(outDir, 'config-' + stamp + '.json');
    fs.writeFileSync(config, JSON.stringify({probe: 'http://127.0.0.1:' + probe.address().port, hosts: Object.fromEntries(Object.entries(hosts).map(([k, h]) => [k, {access: h.host.accessUrl, origin: h.host.url}])),
      app: appDir, pictures: path.join(appDir, 'evidence/gui'), report: path.join(outDir, 'browser-report.json'), browser: process.env.VOUCHFILE_BROWSER || 'chrome'}));
    const [command, ...rest] = (process.env.VOUCHFILE_PYTHON || 'python3').split(' ');
    process.exitCode = await new Promise(done => spawn(command, [...rest, path.join(__dirname, 'gui_browser.py'), config], {stdio: 'inherit'}).on('exit', code => done(code ?? 1)).on('error', error => { console.error(error.message); done(1); }));
    fs.rmSync(config, {force: true});
  } finally {
    if (probe) await new Promise(done => probe.close(done));
    await Promise.allSettled(clients.map(c => c.close())); await Promise.allSettled(Object.values(hosts).map(h => h.host.close()));
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
