'use strict';

// Read-only capture of the start.gg reference pages for TableRound's GUI comparison.
// For each page: load it in Chromium at 1280x900 (en-US, America/Los_Angeles), save an MHTML of the rendered page
// (CDP Page.captureSnapshot) OUTSIDE the repository, and a redacted first-screen screenshot into
// evidence/reference/ with captures.json (URL, capture date, browser, request tally, redaction).
//
// Read-only: GET and HEAD go through; a POST goes through only to start.gg's GraphQL endpoint when every operation in
// it is a `query` (the page reads its data that way); every other request (analytics, RUM beacons, consent logs,
// any mutation) is aborted and counted. Nothing is clicked, typed, submitted or signed in. The cookie notice is not
// answered: its elements are removed from the local copy before the snapshot.
//
// Redaction (screenshots only; the MHTML stays local and is never committed): entrant and player names, event names in
// event lists, the venue address, every link that leaves start.gg (maps, Discord, forms, social profiles) and every
// photograph, avatar and background picture are blurred. Layout is unchanged by the blur.
//
// --from-originals: no network at all. Re-render the redacted screenshots from the MHTML files already saved (their
// SHA-256 must match captures.json), keeping each capture's date and request tally; used when the redaction changes.
//
//   TABLEROUND_ORIGINALS  where the MHTML files go (default .artifacts/tableround-originals, git-ignored)
// Usage: node apps/tableround/tests/reference.cjs [--from-originals] [evidence-dir]

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const fromOriginals = process.argv.includes('--from-originals');
const out = path.resolve(process.argv.slice(2).find(a => !a.startsWith('--')) || path.join(appRoot, 'evidence/reference'));
const originals = path.resolve(process.env.TABLEROUND_ORIGINALS || path.join(repo, '.artifacts/tableround-originals'));
const viewport = {width: 1280, height: 900};
const SETTLE = 3000;

const PAGES = require('./reference-pages.json').pages;

const CONSENT = '.cky-consent-container, .cky-overlay, .cky-btn-revisit-wrapper, .cky-modal';
const REDACT = [
  '[class*="-name"], [class*="gamerTag"], [class*="-prefix"], [class*="memberDisplay"], [class*="-body2"], .rr-player-name,',
  '[class*="standingCells"] a, p.text-slate-600 span, a[href*="/user/"], [class*="admin"] { filter: blur(6px) !important; }',
  'img, picture, video, canvas, [style*="background-image"], [class*="avatar"], [class*="Avatar"] { filter: blur(14px) !important; }',
  'a[href^="http"]:not([href*="start.gg"]):not([href*="intercom.help/startgg"]), a[href^="mailto:"], a[href^="tel:"], [class*="AdditionalInfo"], [class*="detail-"], [class*="EventItem"] [class*="name"], a.font-bold[href*="/event/"] { filter: blur(6px) !important; }'
].join('\n');

function readOnlyQuery(request) {
  if (request.method() !== 'POST' || !/^https:\/\/www\.start\.gg\/api\/-\/gql(\?|$)/.test(request.url())) return false;
  let body;
  try { body = JSON.parse(request.postData() || ''); } catch { return false; }
  const ops = Array.isArray(body) ? body : [body];
  return ops.length > 0 && ops.every(op => op && typeof op.query === 'string' && /^\s*query\b/.test(op.query) && !/\bmutation\b/.test(op.query));
}

const sha = buffer => crypto.createHash('sha256').update(buffer).digest('hex');

const REDACTION = 'Screenshots blur entrant and player names (name, gamer tag, prefix, team member and table name cells, round-robin labels, the sidebar winner line, user links), event names in event lists, the venue address, every link that leaves start.gg (maps, Discord, forms, social profiles) and every photograph, avatar and background picture. MHTML files are kept outside the repository and never committed.';

// Offline: re-render each redacted first-screen screenshot from its saved MHTML; nothing leaves the machine.
async function rerender() {
  const record = JSON.parse(fs.readFileSync(path.join(out, 'captures.json'), 'utf8'));
  const browser = await chromium.launch();
  record.redaction = REDACTION;
  record.screenshots_rendered = {at: new Date().toISOString(), browser: 'Chromium ' + browser.version(), from: 'the saved MHTML of each capture, offline (every non-file request aborted)', note: 'Icon fonts that start.gg loads at run time are not stored in the MHTML, so icons show as empty boxes, as in the layout report pictures.'};
  try {
    for (const row of record.pages) {
      const file = path.join(originals, row.mhtml);
      if (sha(fs.readFileSync(file)) !== row.mhtml_sha256) throw new Error(row.name + ': ' + row.mhtml + ' differs from the capture recorded in captures.json');
      const context = await browser.newContext({viewport, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
      let blocked = 0;
      await context.route('**/*', route => (route.request().url().startsWith('file:') ? route.continue() : (blocked++, route.abort())));
      const page = await context.newPage();
      await page.goto('file:///' + file.split(path.sep).join('/'));
      await page.waitForTimeout(SETTLE);
      const shot = await page.screenshot({style: REDACT});
      fs.writeFileSync(path.join(out, row.name + '.png'), shot);
      row.screenshot_sha256 = sha(shot);
      console.log('rendered ' + row.name + ' from ' + row.mhtml + ' (network requests blocked: ' + blocked + ')');
      await context.close();
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, 'captures.json'), JSON.stringify(record, null, 2) + '\n');
  fs.writeFileSync(path.join(originals, 'index.json'), JSON.stringify(record, null, 2) + '\n');
}

async function main() {
  if (fromOriginals) return rerender();
  fs.mkdirSync(out, {recursive: true});
  fs.mkdirSync(originals, {recursive: true});
  const browser = await chromium.launch();
  const record = {schema: 'tableround.reference-captures.v1', captured_at: new Date().toISOString(), browser: 'Chromium ' + browser.version(),
    playwright: require(require.resolve('playwright/package.json', {paths: [repo, process.cwd()]})).version, viewport,
    locale: 'en-US', timezone: 'America/Los_Angeles', settle_ms: SETTLE,
    policy: 'GET/HEAD only, plus start.gg GraphQL POSTs whose every operation is a query; everything else aborted. No clicks, typing, sign-in or form submission. Cookie notice not answered (removed from the local copy).',
    redaction: REDACTION,
    originals_dir: '<repo>/' + path.relative(repo, originals).split(path.sep).join('/'), pages: []};
  try {
    for (const p of PAGES) {
      const context = await browser.newContext({viewport, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
      const tally = {get: 0, graphql_queries: 0, blocked: 0, blocked_hosts: {}};
      await context.route('**/*', route => {
        const r = route.request();
        if (['GET', 'HEAD'].includes(r.method())) { tally.get++; return route.continue(); }
        if (readOnlyQuery(r)) { tally.graphql_queries++; return route.continue(); }
        tally.blocked++;
        const host = new URL(r.url()).host;
        tally.blocked_hosts[host] = (tally.blocked_hosts[host] || 0) + 1;
        return route.abort();
      });
      const page = await context.newPage();
      const row = {name: p.name, url: p.url, workflow: p.workflow, what: p.what, state: p.state};
      try {
        const response = await page.goto(p.url, {waitUntil: 'domcontentloaded', timeout: 90000});
        row.status = response && response.status();
        await page.waitForLoadState('networkidle', {timeout: 25000}).catch(() => {});
        await page.waitForTimeout(SETTLE);
        row.final_url = page.url();
        row.title = await page.title();
        row.captured_at = new Date().toISOString();
        await page.evaluate(selector => { for (const el of document.querySelectorAll(selector)) el.remove(); document.body.style.overflow = ''; }, CONSENT);
        const cdp = await context.newCDPSession(page);
        const {data} = await cdp.send('Page.captureSnapshot', {format: 'mhtml'});
        const mhtml = Buffer.from(data);
        fs.writeFileSync(path.join(originals, p.name + '.mhtml'), mhtml);
        row.mhtml = p.name + '.mhtml';
        row.mhtml_sha256 = sha(mhtml);
        row.mhtml_bytes = mhtml.length;
        const shot = await page.screenshot({style: REDACT});
        fs.writeFileSync(path.join(out, p.name + '.png'), shot);
        row.screenshot = p.name + '.png';
        row.screenshot_sha256 = sha(shot);
      } catch (error) {
        row.error = error.message.split('\n')[0];
      }
      row.requests = tally;
      record.pages.push(row);
      console.log((row.error ? 'FAILED ' : 'captured ') + p.name + ' ' + (row.title || '') + ' ' + (row.error || '') + ' ' + JSON.stringify({get: tally.get, gql: tally.graphql_queries, blocked: tally.blocked}));
      await context.close();
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, 'captures.json'), JSON.stringify(record, null, 2) + '\n');
  fs.writeFileSync(path.join(originals, 'index.json'), JSON.stringify(record, null, 2) + '\n');
  if (record.pages.some(p => p.error)) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
