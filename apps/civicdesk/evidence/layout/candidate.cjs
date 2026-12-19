#!/usr/bin/env node
'use strict';
// Measures the CivicDesk pages for the layout comparison: starts the public Web Host on a fresh sandbox run of the
// committed fixture, then runs measure.cjs with the Host's access link as --first so every page is measured in that
// session, at the evidence viewport (1280 x 900). Usage: node apps/civicdesk/evidence/layout/candidate.cjs [OUT.json]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '../../../..'), appDir = path.resolve(__dirname, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const PAGES = [['home', '/'], ['search', '/search'], ['docket', '/docket/EPA-HQ-OAR-2025-0163'], ['docket-documents', '/docket/EPA-HQ-OAR-2025-0163/document'], ['document', '/document/EPA-HQ-OAR-2025-0163/EPA-HQ-OAR-2025-0163-0001'],
  ['comment-form', '/commenton/EPA-HQ-OAR-2025-0163'], ['comment', '/comment/OSHA-2025-0072-0046'], ['my-comments', '/comments']];
async function main() {
  const out = path.resolve(process.argv[2] || path.join(__dirname, 'candidate.json')), shots = path.join(path.dirname(out), 'shots-app');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-layout-state-'));
  const host = await start({app:'civicdesk', registry:path.join(appDir, 'registry.json'), run:'layout-sandbox', stateDir, profile:'sandbox'});
  try {
    const args = [path.join(__dirname, 'measure.cjs'), out, '--width', '1280', '--height', '900', '--first', host.accessUrl, '--shots', shots, ...PAGES.map(([name, p]) => name + '=' + host.url + p)];
    console.log('host ' + host.url + ' run ' + host.run);
    // The Host runs in this process, so the measurement must run without blocking the event loop.
    const status = await new Promise(resolve => spawn(process.execPath, args, {stdio:'inherit'}).on('exit', resolve));
    if (status) process.exitCode = status;
  } finally {await host.close(); try {fs.rmSync(stateDir, {recursive:true, force:true});} catch {}}
}
main().catch(e => {console.error(e.message); process.exitCode = 1;});
