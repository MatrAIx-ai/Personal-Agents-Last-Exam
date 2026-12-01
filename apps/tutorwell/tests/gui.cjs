'use strict';
// The business page's package files, checked without a browser (the browser checks are tests/web.browser.cjs):
// the optional pale.web extension points at files inside the package, the page loads only the Host's files, the
// controller uses only Tutorwell's declared tools, never writes HTML from data, and never reads the browser's clock zone.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
const tools = () => { const t = JSON.parse(read('tools.json')); return (Array.isArray(t) ? t : t.tools).map(x => x.name); };

test('the pale.web extension declares a page and controller inside the package for the public Host', () => {
  const gui = JSON.parse(read('contribution/gui.json'));
  const web = gui.extensions.filter(e => e.namespace === 'pale.web');
  assert.equal(web.length, 1);
  assert.deepEqual({version: web[0].version, required: web[0].required}, {version: '1', required: false});
  assert.deepEqual(web[0].data, {page: 'gui/index.html', controller: 'gui/src/app.js', audience: ['agent', 'user'],
    host: 'runtime/web/server.cjs', transport: 'agent-mcp-bridge', status: 'implemented'});
  for (const f of [web[0].data.page, web[0].data.controller]) assert.ok(fs.statSync(path.join(APP, f)).isFile(), f);
  assert.equal(gui.renderer_ref, 'gui/src/view.js', 'The reviewer renderer stays declared');
  assert.equal(gui.state_connection.authoritative_state, 'app_runtime');
});

test('the page loads only the Host stylesheet and the controller', () => {
  const html = read('gui/index.html');
  assert.deepEqual([...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map(m => m[1]), ['/shared/style.css', '/app.js']);
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html) && !/\bstyle=/.test(html) && !/\bon[a-z]+=/.test(html), 'No inline script, style or handler');
});

test('the controller calls only declared Tutorwell tools and names each of them', () => {
  const js = read('gui/src/app.js'), declared = tools();
  const named = [...js.matchAll(/'(tutorwell\.[a-z_.]+)'/g)].map(m => m[1]);
  assert.deepEqual([...new Set(named)].sort(), [...declared].sort());
  assert.deepEqual([...js.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]), ['/shared/client.js']);
  assert.ok(!/\benv\.[a-z_]+/.test(js), 'No management operation');
});

test('the controller writes data as text and formats times only in the student’s zone', () => {
  const js = read('gui/src/app.js');
  for (const banned of [/\.innerHTML\b/, /\.outerHTML\b/, /insertAdjacentHTML/, /document\.write/, /\beval\(/, /new Function\b/, /https?:\/\//,
    /\.get(?:Hours|Minutes|Seconds|Date|Day|Month|FullYear)\(/, /toLocale(?:Date|Time)?String/, /getTimezoneOffset/]) {
    assert.ok(!banned.test(js), String(banned));
  }
  const formats = [...js.matchAll(/new Intl\.DateTimeFormat\(([^)]*)\)/g)].map(m => m[1]);
  assert.ok(formats.length > 0 && formats.every(f => f.includes('timeZone')), 'Every date format names its time zone');
});
