'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const app = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(app, rel), 'utf8');

test('pale.web files exist, routes cover the notice deep links, app.js parses and calls only declared tools', () => {
  const gui = JSON.parse(read('contribution/gui.json'));
  const web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  for (const ref of [web.page, web.controller, web.style, web.icon, gui.renderer_ref]) assert.ok(fs.existsSync(path.join(app, ref)), ref);
  const routes = gui.routes.map(r => r.route_id);
  for (const id of ['recording', 'summary', 'shared', 'meeting']) assert.ok(routes.includes(id), id);
  assert.deepEqual(routes, ['meetings', 'meeting', 'schedule', 'recording', 'history', 'recordings', 'shared', 'summary', 'settings']);
  const source = read(web.controller);
  // The controller is an ES module (import, top-level await): node --check parses a .mjs copy without running it.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quorumble-gui-test-')), copy = path.join(dir, 'app.mjs');
  try {
    fs.writeFileSync(copy, source);
    const parsed = spawnSync(process.execPath, ['--check', copy], {encoding:'utf8'});
    assert.equal(parsed.status, 0, parsed.stderr);
  } finally {fs.rmSync(dir, {recursive:true, force:true});}
  const pages = gui.routes.filter(r => r.route_id !== 'shared').map(r => r.route_id);
  assert.ok(source.includes("const PAGES=" + JSON.stringify(pages).replace(/"/g, "'") + ';'));
  const tools = new Set(JSON.parse(read('tools.json')).map(t => t.name));
  const used = new Set([...source.matchAll(/T\+'([a-z_.]+)'/g)].map(m => 'quorumble.' + m[1]));
  assert.ok(used.size >= 14, [...used].join(' '));
  assert.deepEqual([...used].filter(n => !tools.has(n)), []);
  assert.ok(!/env\./.test(source));
});
