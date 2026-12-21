#!/usr/bin/env node
'use strict';
// Measures the Cadence pages for the layout comparison: starts the public Web Host on a fresh sandbox run of the
// committed fixture, then runs measure.cjs with the Host's access link as --first so every page is measured in that
// session, at the evidence viewport (1280 x 900). Usage: node apps/cadence/evidence/layout/candidate.cjs [OUT.json]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '../../../..'), appDir = path.resolve(__dirname, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
// The four pairs that have a public reference page. The home pair is measured too, into its own file: the skill cannot
// score it (see README.md), so it is kept beside the run and not in it.
const PAGES = [['search', '/search'], ['studio', '/studio/studio-velloway'], ['plan', '/plan'], ['how-it-works', '/how-it-works']], HOME = [['home', '/']];
async function main() {
  const out = path.resolve(process.argv[2] || path.join(__dirname, 'candidate.json')), shots = path.join(path.dirname(out), 'shots-app');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-layout-state-'));
  const host = await start({app:'cadence', registry:path.join(appDir, 'registry.json'), run:'layout-sandbox', stateDir, profile:'sandbox'});
  try {
    const args = [path.join(__dirname, 'measure.cjs'), out, '--width', '1280', '--height', '900', '--settle-ms', '6000', '--first', host.accessUrl, '--shots', shots, ...PAGES.map(([name, p]) => name + '=' + host.url + p)];
    console.log('host ' + host.url + ' run ' + host.run);
    // The Host runs in this process, so the measurement must run without blocking the event loop.
    const status = await new Promise(resolve => spawn(process.execPath, args, {stdio:'inherit'}).on('exit', resolve));
    if (status) process.exitCode = status;
    const homeArgs = [path.join(__dirname, 'measure.cjs'), path.join(path.dirname(out), 'candidate-home-unscored.json'), '--width', '1280', '--height', '900', '--settle-ms', '6000', '--first', host.accessUrl, '--shots', shots, ...HOME.map(([name, p]) => name + '=' + host.url + p)];
    const homeStatus = await new Promise(resolve => spawn(process.execPath, homeArgs, {stdio:'inherit'}).on('exit', resolve));
    if (homeStatus) process.exitCode = homeStatus;
  } finally {await host.close(); try {fs.rmSync(stateDir, {recursive:true, force:true});} catch {}}
}
main().catch(e => {console.error(e.message); process.exitCode = 1;});
