'use strict';

// Side-by-side pictures for the visual check the review asked for (comments 7395360625 and 7512452304):
// the home page, the Wash & Fold and Dry Cleaning pages and an order, each beside the Rinse capture already in evidence/ at
// the same width. Reference pictures are the pixelated copies in evidence/layout/report/shots/
// (first 2400 px of the live page) and the App Store images R13 and R12; nothing is fetched.
// Usage: node tests/side-by-side.cjs        (writes evidence/side-by-side/)

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(repo, 'runtime');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {appRevision} = require('./revision.cjs');

const evidence = path.join(appRoot, 'evidence');
const out = path.join(evidence, 'side-by-side');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const dataUrl = (bytes, type) => 'data:' + type + ';base64,' + bytes.toString('base64');

async function main() {
  const reference = JSON.parse(fs.readFileSync(path.join(evidence, 'layout/reference.json'), 'utf8'));
  const layoutRun = JSON.parse(fs.readFileSync(path.join(evidence, 'layout/run.json'), 'utf8'));
  const measured = (layoutRun.reference_measured_at || layoutRun.measured_at).slice(0, 10);
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'brightfold-side-'));
  const host = await start({app: 'brightfold', registry: path.join(appRoot, 'registry.json'), run: 'brightfold-side-by-side', stateDir: state, profile: 'sandbox'});
  const browser = await chromium.launch();
  const record = {schema: 'brightfold.side-by-side.v1', made_at: new Date().toISOString(), app_revision: appRevision(appRoot), browser: 'Chromium ' + browser.version(),
    seed: 'fixtures/minimal.json (default), clock 2026-11-25T10:00:00-08:00', pictures: []};
  try {
    const shoot = async (route, viewport, {clip, orderHead} = {}) => {
      const page = await browser.newPage({viewport, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
      try {
        await page.goto(host.accessUrl);
        await page.waitForFunction(() => document.getElementById('customer').textContent !== 'Connecting…');
        await page.goto(host.url + '/' + route);
        await page.waitForTimeout(800);
        if (orderHead) await page.evaluate(() => { const top = document.querySelector('.bf-top').offsetHeight; window.scrollTo(0, document.querySelector('.bf-orderhead').getBoundingClientRect().top + scrollY - top - 12); });
        else await page.evaluate(() => window.scrollTo(0, 0));
        return await (clip ? page.screenshot({fullPage: true, clip}) : page.screenshot());
      } finally {
        await page.close();
      }
    };
    const compose = async (file, panes) => {
      // Each pane is shown at half its pixel width, so two 1280 px pages sit side by side at 640 px.
      const html = '<!doctype html><meta charset=utf-8><style>body{margin:0;font:600 14px system-ui,sans-serif;background:#fff;color:#222}' +
        '.row{display:flex;gap:10px;padding:10px;align-items:flex-start}figure{margin:0}figcaption{padding:0 0 6px}img{display:block;border:1px solid #ccc}</style><div class=row>' +
        panes.map(p => '<figure><figcaption>' + p.caption + '</figcaption><img src="' + dataUrl(p.bytes, p.type) + '" width="' + p.width / 2 + '"></figure>').join('') + '</div>';
      const page = await browser.newPage({viewport: {width: 10 + panes.reduce((n, p) => n + p.width / 2 + 12, 0), height: 400}, deviceScaleFactor: 1});
      try {
        await page.setContent(html);
        await page.waitForFunction(() => [...document.images].every(i => i.complete));
        await page.screenshot({path: path.join(out, file), fullPage: true, type: 'jpeg', quality: 82});
      } finally {
        await page.close();
      }
      record.pictures.push({file, panes: panes.map(p => ({caption: p.caption, source: p.source, sha256: sha(p.bytes)}))});
    };
    fs.mkdirSync(out, {recursive: true});
    for (const f of fs.readdirSync(out)) if (f.endsWith('.jpg')) fs.rmSync(path.join(out, f));
    const desktop = {width: 1280, height: 900};
    const firstScreens = {x: 0, y: 0, width: 1280, height: 2400};
    for (const [file, name, route, label] of [['home.jpg', 'W1-home', '#/', 'home'], ['wash-fold.jpg', 'W1-wash-fold', '#/services/wash-fold', 'Wash & Fold'],
      ['dry-cleaning.jpg', 'W1-dry-cleaning', '#/services/dry-cleaning', 'Dry Cleaning']]) {
      const refFile = path.join(evidence, 'layout', reference[name].shot);
      await compose(file, [
        {caption: 'Rinse ' + label + ' (live page measured ' + measured + ', first 2400 px, pixelated)', source: 'evidence/layout/' + reference[name].shot, bytes: fs.readFileSync(refFile), type: 'image/jpeg', width: 1280},
        {caption: 'BrightFold ' + label + ' (' + route + ', first 2400 px)', source: 'Web Host ' + route + ' at 1280 x 900', bytes: await shoot(route, desktop, {clip: firstScreens}), type: 'image/png', width: 1280}]);
    }
    await compose('order.jpg', [
      {caption: 'Rinse app: pickup scheduled (R13)', source: 'evidence/reference/R13-app-pickup-scheduled.jpg', bytes: fs.readFileSync(path.join(evidence, 'reference/R13-app-pickup-scheduled.jpg')), type: 'image/jpeg', width: 600},
      {caption: 'Rinse app: track pickup (R12)', source: 'evidence/reference/R12-app-track-pickup.jpg', bytes: fs.readFileSync(path.join(evidence, 'reference/R12-app-track-pickup.jpg')), type: 'image/jpeg', width: 600},
      {caption: 'BrightFold order (#/orders/order-005, 600 px wide)', source: 'Web Host #/orders/order-005 at 600 x 1298', bytes: await shoot('#/orders/order-005', {width: 600, height: 1298}, {orderHead: true}), type: 'image/png', width: 600}]);
    for (const p of record.pictures) p.sha256 = sha(fs.readFileSync(path.join(out, p.file)));
    fs.writeFileSync(path.join(out, 'side-by-side.json'), JSON.stringify(record, null, 1) + '\n');
    console.log('side-by-side pictures: ' + record.pictures.map(p => p.file).join(', ') + ' -> ' + path.relative(process.cwd(), out));
  } finally {
    await browser.close();
    await host.close();
    fs.rmSync(state, {recursive: true, force: true});
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
