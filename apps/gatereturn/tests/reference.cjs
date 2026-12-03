'use strict';

// Read-only capture of the original pages GateReturn is compared with (the SEA, SFO and Delta lost-and-found services)
// and of the public SEA pages its real-data partition cites. Every non-GET request is aborted; nothing is typed or
// submitted. For each page it saves an MHTML snapshot, screenshots, the visible text and the form option lists to
// GATERETURN_ORIGINALS (default .artifacts/gatereturn-originals, outside the repository: an MHTML holds the whole
// third-party page), and copies the viewport and full-page screenshots of the GUI reference pages to
// evidence/reference/ with captures.json (URL, capture time, HTTP status, hashes).
// Usage: node apps/gatereturn/tests/reference.cjs                    capture the live pages (GET only)
//        node apps/gatereturn/tests/reference.cjs --from-originals   rebuild evidence/reference/ from the last capture
//                                                                     run in GATERETURN_ORIGINALS, without the network
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const out = path.resolve(process.env.GATERETURN_ORIGINALS || path.join(repo, '.artifacts/gatereturn-originals'));
const evidence = path.resolve(process.env.GATERETURN_REFERENCE_EVIDENCE || path.join(appRoot, 'evidence/reference'));
const sha = data => crypto.createHash('sha256').update(data).digest('hex');

const PAGES = [
  {name: 'sea-lost-and-found', url: 'https://www.portseattle.org/services-amenities/lost-and-found', gui: 'W1 home, desk hours, FAQ'},
  {name: 'odin-lost-item-inquiry', url: 'https://sea.odinlf.com/lost-item-inquiry', gui: 'W1 report form'},
  {name: 'sfo-lost-and-found', url: 'https://www.flysfo.com/lost-and-found', gui: 'W1 who handles what (desks page)'},
  {name: 'delta-landing', url: 'https://app.nettracer.aero/lf-pax/delta/landing', gui: 'W1 airline desk entry; W4 "Manage my report" (sign-in, not captured)'},
  {name: 'delta-report', url: 'https://app.nettracer.aero/lf-pax/delta/report', gui: 'W1 airline desk report form and transfer'},
  {name: 'delta-faq', url: 'https://app.nettracer.aero/lf-pax/delta/faq', gui: 'W2-W4 text reference (match notice, verification, shipping checkout)'},
  {name: 'sea-blog-bigger-bolder', url: 'https://www.portseattle.org/blog/bigger-bolder-and-better-sea-airport-lost-found', gui: null},
  {name: 'sea-blog-help-i-lost', url: 'https://www.portseattle.org/blog/help-i-lost-something-airport', gui: null},
  {name: 'sea-blog-top-five', url: 'https://www.portseattle.org/blog/what-are-top-five-items-lost-sea-tac-airport', gui: null}
];

// A GUI reference page as evidence: its viewport screenshot (what a visitor first sees) and its full-page screenshot
// (every part of the page or form), both from the same capture, with hashes.
const pngSize = file => { const png = fs.readFileSync(file); return png.readUInt32BE(16) + 'x' + png.readUInt32BE(20); };
function evidenceRecord(entry, gui) {
  const file = entry.name + '.png';
  const full = entry.name + '.full.png';
  fs.copyFileSync(path.join(out, entry.name + '.viewport.png'), path.join(evidence, file));
  fs.copyFileSync(path.join(out, entry.name + '.full.png'), path.join(evidence, full));
  return {file, url: entry.url, final_url: entry.final_url, title: entry.title, captured_at: entry.captured_at, http_status: entry.http_status,
    gui, kind: 'viewport screenshot, 1280x900, page as served (cookie banners left as served, no consent given)', sha256: sha(fs.readFileSync(path.join(evidence, file))),
    text_sha256: entry.text_sha256, mhtml_sha256: entry.mhtml_sha256,
    full_page: {file: full, size: pngSize(path.join(evidence, full)), sha256: sha(fs.readFileSync(path.join(evidence, full)))}};
}
function writeCaptures(browserName, viewport, captures) {
  fs.writeFileSync(path.join(evidence, 'captures.json'), JSON.stringify({
    schema: 'gatereturn.reference-captures.v3', browser: browserName, viewport,
    captured_by: 'Contributor, automated GET-only Playwright run of tests/reference.cjs; every non-GET request aborted; nothing typed or submitted',
    personal_data: 'None entered or shown. Public pages only. The SEA page photo shows a traveler from behind, as published on the official page.',
    originals_kept_outside_repository: 'MHTML snapshots and page text in .artifacts/gatereturn-originals/ (not committed)',
    not_captured: 'Odin\'s failed required-field check, and the Odin and Delta submit confirmations: they appear only after pressing Submit on the public form or sending a real report, and this capture submits nothing.',
    captures
  }, null, 2) + '\n');
}

// Rebuilds evidence/reference/ from the capture run already saved in GATERETURN_ORIGINALS.
function fromOriginals() {
  const index = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8'));
  fs.mkdirSync(evidence, {recursive: true});
  for (const f of fs.readdirSync(evidence)) if (/\.png$/.test(f)) fs.rmSync(path.join(evidence, f));
  const captures = PAGES.filter(row => row.gui).map(({name, gui}) => {
    const entry = index.pages.find(row => row.name === name && row.status === 'captured');
    if (!entry) throw new Error('No captured page ' + name + ' in ' + path.join(out, 'index.json'));
    return evidenceRecord(entry, gui);
  });
  writeCaptures(index.browser, index.viewport, captures);
  const times = captures.map(row => row.captured_at).sort();
  console.log('evidence/reference rebuilt from the saved capture run: ' + captures.length + ' pages captured ' + times[0] + ' to ' + times.at(-1));
}

async function main() {
  if (process.argv.includes('--from-originals')) return fromOriginals();
  fs.mkdirSync(out, {recursive: true});
  fs.mkdirSync(evidence, {recursive: true});
  const browser = await chromium.launch();
  const index = {browser: 'Chromium ' + browser.version(), started_at: new Date().toISOString(), viewport: {width: 1280, height: 900}, pages: []};
  const captures = [];
  try {
    for (const {name, url, gui} of PAGES) {
      const context = await browser.newContext({viewport: index.viewport, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
      const page = await context.newPage();
      const aborted = [];
      await page.route('**/*', route => {
        const method = route.request().method();
        if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return route.continue();
        aborted.push(method + ' ' + route.request().url());
        return route.abort();
      });
      const entry = {name, url, captured_at: new Date().toISOString(), aborted};
      try {
        const response = await page.goto(url, {waitUntil: 'load', timeout: 60000});
        entry.http_status = response && response.status();
        await page.waitForTimeout(4000);
        Object.assign(entry, {final_url: page.url(), title: await page.title()});
        const cdp = await context.newCDPSession(page);
        const {data} = await cdp.send('Page.captureSnapshot', {format: 'mhtml'});
        fs.writeFileSync(path.join(out, name + '.mhtml'), data);
        entry.mhtml_sha256 = sha(data);
        await page.screenshot({path: path.join(out, name + '.viewport.png')});
        await page.screenshot({path: path.join(out, name + '.full.png'), fullPage: true});
        const facts = await page.evaluate(() => ({
          text: document.body.innerText,
          selects: [...document.querySelectorAll('select')].map(s => ({name: s.name || s.id || '', options: [...s.options].map(o => o.textContent.trim())}))
        }));
        fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(facts, null, 1));
        fs.writeFileSync(path.join(out, name + '.txt'), facts.text);
        entry.text_sha256 = sha(facts.text);
        entry.status = 'captured';
        if (gui) captures.push(evidenceRecord(entry, gui));
      } catch (error) {
        Object.assign(entry, {status: 'failed', error: String(error.message || error).split('\n')[0]});
      }
      index.pages.push(entry);
      console.log(name, entry.status, entry.http_status || '', entry.title || entry.error || '');
      await context.close();
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
  writeCaptures(index.browser, index.viewport, captures);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
