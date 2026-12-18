'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..', '..', '..', '..');
const TOOL = path.join(root, 'skills/env/skills/gui-layout-compare/scripts');
const OUT = path.join(__dirname, 'facts-snippet.js');
const SETTLE_MS = 1200;

function skill() {
  return JSON.parse(execFileSync('python3', ['-I', '-B', '-c',
    'import json, sys; sys.path.insert(0, sys.argv[1]); import layout_facts as f; print(json.dumps({"facts": f.FACTS, "challenge": f.CHALLENGE.pattern}))',
    TOOL], { encoding: 'utf8' }));
}

function build() {
  const { facts, challenge } = skill();
  return [
    '(async () => {',
    'const PAGE = \'stores\';',
    'const FACTS = ' + facts + ';',
    'const CHALLENGE = new RegExp(' + JSON.stringify(challenge) + ', \'i\');',
    'await document.fonts.ready;',
    'await new Promise(done => setTimeout(done, ' + SETTLE_MS + '));',
    'const seen = (document.title + \' \' + (document.body ? document.body.innerText : \'\')).slice(0, 2000);',
    'const facts = CHALLENGE.test(seen) ? { facts_version: 9, url: location.href, measurement_error: \'the page is a bot check or queue, not the page itself\' } : FACTS();',
    'facts.url = location.origin + location.pathname;',
    'facts.measured_in = { width: innerWidth, height: innerHeight, device_pixel_ratio: devicePixelRatio, at: new Date().toISOString(), by: \'facts-snippet.js\' };',
    'const text = JSON.stringify({ [PAGE]: facts }, null, 1) + \'\\n\';',
    'const link = document.createElement(\'a\');',
    'link.href = URL.createObjectURL(new Blob([text], { type: \'application/json\' }));',
    'link.download = \'facts-\' + PAGE + \'.json\';',
    'document.body.append(link);',
    'link.click();',
    'link.remove();',
    'if (innerWidth !== 1280 || innerHeight !== 900) console.warn(\'This window is \' + innerWidth + \' x \' + innerHeight + \' CSS px; Mendwell was measured at 1280 x 900.\');',
    'console.log(\'facts-\' + PAGE + \'.json: \' + (facts.measurement_error || \'columns \' + facts.columns.n + \', content column \' + (facts.content ? facts.content.w + \' px\' : \'none\') + \', card grid \' + (facts.cards ? facts.cards.cols + \' x \' + facts.cards.w + \' px\' : \'none\') + \', list \' + (facts.rows ? facts.rows.cells + \' cells\' : \'none\')) + \', at \' + innerWidth + \' x \' + innerHeight);',
    'return facts;',
    '})();',
    ''].join('\n');
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const strip = f => { const x = { ...f }; for (const k of ['url', 'shot', 'measured_in']) delete x[k]; return x; };

async function tryIt() {
  const { chromium } = require('playwright');
  const { start } = require(path.join(root, 'runtime/web/server.cjs'));
  const { facts: FACTS } = skill();
  const route = process.argv.includes('--route') ? process.argv[process.argv.indexOf('--route') + 1] : '#/stores';
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mendwell-snippet-'));
  const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'mendwell-snippet-download-'));
  let host, browser;
  try {
    host = await start({ app: 'mendwell-pharmacy', stateDir, run: 'mendwell-pharmacy-snippet', profile: 'sandbox', registry: path.join(root, 'apps.registry.json') });
    browser = await chromium.launch({ headless: true, args: ['--lang=en-US'] });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block', acceptDownloads: true });
    await context.route('**/*', r => { const u = r.request().url(); return u === host.url || u.startsWith(host.url + '/') || /^(data|blob):/i.test(u) ? r.continue() : r.abort('blockedbyclient'); });
    const first = await context.newPage();
    await first.goto(host.accessUrl, { waitUntil: 'domcontentloaded' });
    await first.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
    await first.close();
    const page = await context.newPage();
    await page.goto(host.url + '/' + route, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && document.getElementById('status')?.textContent === 'All changes saved');
    try { await page.waitForLoadState('networkidle', { timeout: 20000 }); } catch {}
    await page.evaluate('document.fonts.ready');
    await page.waitForTimeout(SETTLE_MS);
    const node = await page.evaluate('(' + FACTS + ')()');
    const code = fs.readFileSync(OUT, 'utf8');
    const [download, returned] = await Promise.all([page.waitForEvent('download'), page.evaluate(code)]);
    const file = path.join(downloads, download.suggestedFilename());
    await download.saveAs(file);
    const saved = JSON.parse(fs.readFileSync(file, 'utf8')), name = Object.keys(saved)[0], got = saved[name];
    const diff = Object.keys({ ...strip(node), ...strip(got) }).filter(k => !same(strip(node)[k], strip(got)[k]));
    console.log('page ' + route + ' at 1280 x 900; download ' + download.suggestedFilename() + ' with the page name "' + name + '"');
    console.log('Node (layout.cjs method): ' + JSON.stringify(strip(node)));
    console.log('snippet: ' + JSON.stringify(strip(got)));
    console.log('snippet extra: measured_in ' + JSON.stringify(got.measured_in) + ', url ' + got.url.replace(host.url, 'http://127.0.0.1:PORT'));
    console.log('returned value equals the download: ' + same(returned, got));
    console.log(diff.length ? 'facts differ in: ' + diff.join(', ') : 'identical facts');
    if (diff.length || !same(returned, got) || got.measured_in.width !== 1280 || got.measured_in.height !== 900) process.exitCode = 1;
  } finally {
    await browser?.close().catch(() => {});
    await host?.close().catch(() => {});
    fs.rmSync(stateDir, { recursive: true, force: true });
    fs.rmSync(downloads, { recursive: true, force: true });
  }
}

if (process.argv.includes('--try')) tryIt().catch(e => { console.error(e.name + ' ' + String(e.message).slice(0, 300)); process.exit(1); });
else if (process.argv.includes('--check')) {
  const ok = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === build();
  console.log(ok ? 'facts-snippet.js embeds the FACTS of layout_facts.py as it is' : 'facts-snippet.js differs from layout_facts.py; run node apps/mendwell-pharmacy/evidence/tools/facts-snippet.cjs');
  if (!ok) process.exitCode = 1;
} else {
  fs.writeFileSync(OUT, build());
  console.log('wrote ' + path.relative(root, OUT));
}
