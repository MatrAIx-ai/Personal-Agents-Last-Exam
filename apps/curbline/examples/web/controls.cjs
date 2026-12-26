'use strict';
// Control check for the GUI standard's part 4: on every Curbline page, open the address directly and reload
// it (the same page must come back), then operate each visible control from the same starting state and
// record what it did: moved to another address, changed the page, opened a dialog, or redrew the map. A
// control that changes nothing is reported as dead. After a link, Back and Forward must return the same
// pages. Console errors and failed requests are collected for every page. Infra resets the run before
// each control, so a write made by one control does not change the next one's starting state.
//
//   node examples/web/controls.cjs [out_dir]        (writes controls.json and controls.md)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '../..'), repo = path.resolve(pkg, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {launch} = require('./start.cjs');
const {Client} = require(path.join(process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime'), 'client.cjs'));
const out = path.resolve(process.argv[2] || path.join(pkg, 'evidence/gui'));
// The household pack's rides each page shows: the upcoming ride without and with a flight, the last completed and
// the last cancelled one (taken from the pack, so the pages follow the data).
const RIDE = (() => {
  const B = JSON.parse(fs.readFileSync(path.join(pkg, 'examples/packs/household/seed.json'))).bookings, last = st => B.filter(b => b.status === st).slice(-1)[0].booking_id;
  const up = B.filter(b => b.status === 'scheduled');
  return {reserved: up.find(b => !b.flight).booking_id, flight: up.find(b => b.flight).booking_id, completed: last('completed'), cancelled: last('cancelled')};
})();

const Q = 'from=pl-maya-home&to=pl-jfk-t5&date=2026-12-04&time=06:00';
const PAGES = [
  ['Get a ride', '/'], ['Get a ride, places chosen', '/?from=pl-maya-home&to=pl-jfk-t5'],
  ['When to be picked up', '/reserve?' + Q], ['When, airport pickup with a flight', '/reserve?from=pl-lga-b&to=pl-maya-home&date=2026-12-05&time=14:30&mode=flight&flight=AA2178'],
  ['Choose a ride', '/choose?' + Q], ['Confirm', '/confirm?' + Q + '&ride=standard'],
  ['Trips, upcoming', '/trips'], ['Trips, past', '/trips/past'],
  ['Trip detail, reserved', '/trips/' + RIDE.reserved], ['Trip detail, airport pickup with a flight', '/trips/' + RIDE.flight],
  ['Change pickup', `/trips/${RIDE.flight}/change`], ['Flight', `/trips/${RIDE.flight}/flight`], ['Share trip status', `/trips/${RIDE.flight}/share`], ['Cancel ride', `/trips/${RIDE.flight}/cancel`],
  ['Trip detail, completed', '/trips/' + RIDE.completed], ['Receipt', `/trips/${RIDE.completed}/receipt`], ['Help', `/trips/${RIDE.completed}/help`],
  ['Trip detail, cancelled', '/trips/' + RIDE.cancelled], ['Activity', '/activity'], ['Unknown address', '/no-such-page']];

const TAG = `() => {
  const vis = n => { const r = n.getBoundingClientRect(), s = getComputedStyle(n); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && !n.closest('[hidden]'); };
  const list = [...document.querySelectorAll('a[href], button, select, input, textarea, summary')].filter(vis);
  list.forEach((n, i) => n.setAttribute('data-cid', i));
  return list.map(n => ({tag: n.tagName.toLowerCase(), type: n.type || '', disabled: !!n.disabled, title: n.title || '',
    name: (n.getAttribute('aria-label') || n.innerText || n.value || n.placeholder || '').replace(/\\s+/g, ' ').trim().slice(0, 70),
    checked: !!n.checked || n.getAttribute('aria-selected') === 'true' || n.getAttribute('aria-pressed') === 'true', value: n.value || '', href: n.getAttribute('href') || ''}));
}`;
// What a person sees: the address, the page's markup, form values, open dialogs and the map pixels.
const STATE = `() => {
  const values = [...document.querySelectorAll('input, select, textarea')].map(n => n.type === 'radio' || n.type === 'checkbox' ? n.checked : n.value).join('|');
  const maps = [...document.querySelectorAll('canvas')].map(c => { try { return c.toDataURL().length + ':' + c.toDataURL().slice(-64); } catch { return ''; } }).join('|');
  const main = document.querySelector('#app'); const html = main ? main.innerHTML.replace(/ data-cid="\\d+"/g, '') : '';
  return {url: location.pathname + location.search, path: location.pathname, entries: history.length, h1: document.querySelector('h1')?.innerText || '', html, values, maps,
    dialog: !!document.querySelector('dialog[open]'), menu: !!document.querySelector('[role=menu]:not([hidden])')};
}`;
const only = (process.env.CONTROLS_ONLY || '').split(',').filter(Boolean);
const digest = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const host = await launch({pack: 'household'});
  const infra = new Client('curbline', 'infra', host.run, host.stateDir, 'curbline-controls-infra', {registry: host.registry});
  await infra.initialize();
  // A reset can meet the App briefly locked by the page's last write; retry it a few times.
  const reset = async (tries = 5) => {
    try { const v = (await infra.call('env.snapshot')).version; const r = await infra.call('env.reset', {expected_version: v}); if (r.status !== 'ready') throw Error(JSON.stringify(r)); }
    catch (e) { if (tries > 1 && /locked/.test(e.message)) { await new Promise(ok => setTimeout(ok, 1000)); return reset(tries - 1); } throw e; }
  };
  const browser = await chromium.launch({headless: true});
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
  // Each control starts in a new tab: a browser keeps at most 50 history entries per tab, and Back and Forward
  // are only meaningful with the tab's own history.
  let page, pageErrors = [];
  const fresh = async () => {
    if (page) await page.close();
    page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => pageErrors.push('script error: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') pageErrors.push('console: ' + m.text()); });
    page.on('response', r => { if (r.status() >= 400) pageErrors.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`); });
    page.on('requestfailed', r => pageErrors.push('failed request ' + new URL(r.url()).pathname));
    page.on('dialog', d => d.dismiss());
  };
  await fresh();
  const idle = async () => { await page.locator('#app[aria-busy=false]').waitFor({timeout: 15000}); await page.waitForTimeout(200); };
  const open = async url => { await page.goto(host.url + url); await idle(); };
  await page.goto(host.accessUrl); await idle();
  const report = {schema: 'curbline.gui-controls.v1', checked_at: new Date().toISOString(), browser: 'Chromium ' + browser.version(), viewport: '1280x900',
    data: 'examples/packs/household at 2026-12-03T19:00:00-05:00, reset through Infra before each control', pages: []};
  try {
    // CONTROLS_ONLY="Flight,Share trip status" checks only the pages with those titles.
    for (const [title, url] of PAGES.filter(([t]) => !only.length || only.includes(t))) {
      await reset(); pageErrors = []; await fresh();
      await open(url);
      const first = await page.evaluate(`(${STATE})()`);
      await page.reload(); await idle();
      const again = await page.evaluate(`(${STATE})()`);
      const entry = {title, url, h1: first.h1, reload_same: first.url === again.url && first.h1 === again.h1 && digest(first.html) === digest(again.html), controls: [], errors: []};
      const controls = await page.evaluate(`(${TAG})()`);
      for (const [i, c] of controls.entries()) {
        const row = {control: c.name || `(${c.tag})`, kind: c.tag === 'a' ? 'link' : c.tag === 'input' ? `input ${c.type}` : c.tag};
        if (c.disabled) { row.result = 'disabled' + (c.title ? ': ' + c.title : ' in this state'); entry.controls.push(row); continue; }
        if (c.checked) { row.result = 'already selected'; entry.controls.push(row); continue; }
        // The tab comes from Trips, so Back after a form that replaces itself lands on a page, as for a person.
        await reset(); await fresh(); await open('/trips'); await open(url); await page.evaluate(`(${TAG})()`);
        const before = await page.evaluate(`(${STATE})()`), el = page.locator(`[data-cid="${i}"]`);
        try {
          if (c.tag === 'select') { const n = await el.evaluate(s => [s.options.length, s.selectedIndex]); await el.selectOption({index: (n[1] + 1) % n[0]}); }
          else if (c.tag === 'textarea') await el.fill('Please wait at the side entrance.');
          else if (c.tag === 'input' && ['radio', 'checkbox'].includes(c.type)) await el.check();
          else if (c.tag === 'input' && c.type === 'date') await el.fill('2026-12-06');
          else if (c.tag === 'input' && c.type === 'number') await el.fill('5');
          else if (c.tag === 'input') { const sample = /flight/i.test(c.name) ? (c.value.replace(/\s/g, '') === 'AA2178' ? 'AA 903' : 'AA 2178') : /memo/i.test(c.name) ? 'Client visit' : 'Gar'; await el.click(); await el.fill(sample); await page.waitForTimeout(400); }
          else await el.click();
          await idle().catch(() => {});
          await page.waitForTimeout(250);
          const after = await page.evaluate(`(${STATE})()`);
          if (after.url !== before.url && after.entries === before.entries && after.path === before.path) row.result = 'updates the page and its address';
          else if (after.url !== before.url && after.entries === before.entries) {
            // A finished write replaces its form in history, so Back goes to the page before the form.
            row.result = 'done; opens ' + after.url.split('?')[0] + ' in place of this form';
            await page.goBack(); await page.waitForTimeout(800); // the tab opened on the form, so Back leaves the App
            const back = await page.evaluate(`(${STATE})()`);
            row.back_forward = back.url !== before.url ? 'Back skips the finished form' : 'DIFFERENT: Back returned to the finished form';
          } else if (after.url !== before.url) {
            row.result = 'opens ' + after.url.split('?')[0];
            await page.goBack(); await idle();
            const back = await page.evaluate(`(${STATE})()`);
            await page.goForward(); await idle();
            const fwd = await page.evaluate(`(${STATE})()`);
            row.back_forward = back.url === before.url && back.h1 === before.h1 && fwd.url === after.url && fwd.h1 === after.h1 ? 'same pages' : `DIFFERENT: back ${back.url}, forward ${fwd.url}`;
          } else if (after.dialog && !before.dialog) row.result = 'opens a dialog';
          else if (after.menu && !before.menu) row.result = 'opens a menu';
          else if (after.html !== before.html) row.result = 'changes the page';
          else if (after.values !== before.values) row.result = 'takes the input';
          else if (after.maps !== before.maps) row.result = 'redraws the map';
          else if (c.tag === 'a' && c.href.split('?')[0] === before.path) row.result = 'links to this page (already open)';
          else row.result = 'NO CHANGE';
        } catch (e) { row.result = 'ERROR: ' + e.message.split('\n')[0]; }
        entry.controls.push(row);
      }
      entry.errors = [...new Set(pageErrors)];
      report.pages.push(entry);
      console.log(`${title}: ${entry.controls.length} controls, ${entry.controls.filter(r => /NO CHANGE|ERROR|DIFFERENT/.test(r.result + (r.back_forward || ''))).length} problems, ${entry.errors.length} errors, reload ${entry.reload_same ? 'same' : 'DIFFERENT'}`);
    }
  } finally { await browser.close(); await infra.close(); await host.close(); }
  // CONTROLS_MERGE=<controls.json> keeps that report's other pages and replaces the pages checked now.
  if (process.env.CONTROLS_MERGE) {
    const prev = JSON.parse(fs.readFileSync(process.env.CONTROLS_MERGE));
    report.pages = PAGES.map(([t]) => report.pages.find(p => p.title === t) || prev.pages.find(p => p.title === t)).filter(Boolean);
    report.merged = {from: prev.checked_at, rechecked: only};
  }
  const all = report.pages.flatMap(p => p.controls);
  report.summary = {pages: report.pages.length, controls: all.length, dead: all.filter(r => r.result === 'NO CHANGE').length, failed: all.filter(r => r.result.startsWith('ERROR')).length,
    back_forward_mismatch: all.filter(r => (r.back_forward || '').startsWith('DIFFERENT')).length, reload_mismatch: report.pages.filter(p => !p.reload_same).length,
    pages_with_errors: report.pages.filter(p => p.errors.length).length};
  fs.writeFileSync(path.join(out, 'controls.json'), JSON.stringify(report, null, 2) + '\n');
  const md = [`# Control check`, '', `Generated by \`examples/web/controls.cjs\` on ${report.checked_at.slice(0, 10)} (${report.browser}, ${report.viewport}). Data: ${report.data}.`, '',
    `Every page was opened by its address and reloaded; each visible control was then operated from the same starting state. ` +
    `**${report.summary.controls} controls on ${report.summary.pages} pages: ${report.summary.dead} with no effect, ${report.summary.failed} failed, ${report.summary.back_forward_mismatch} back/forward mismatches, ` +
    `${report.summary.reload_mismatch} reload mismatches, ${report.summary.pages_with_errors} pages with console errors or failed requests.**`, '',
    'For a link, Back/Forward says whether Back returned the page it was clicked on and Forward the page it opened; after a finished write the form is replaced in history, so Back goes to the page before it. "Disabled in this state" is a control that does not apply yet, such as Search before both places are chosen.', ''];
  for (const p of report.pages) {
    md.push(`## ${p.title}`, '', `\`${p.url}\` · heading “${p.h1}” · reload: ${p.reload_same ? 'same page' : '**different**'} · console errors and failed requests: ${p.errors.length ? p.errors.join('; ') : 'none'}`, '',
      '| Control | Kind | Result | Back / Forward |', '| --- | --- | --- | --- |', ...p.controls.map(r => `| ${r.control.replace(/\|/g, '/')} | ${r.kind} | ${r.result} | ${r.back_forward || ''} |`), '');
  }
  fs.writeFileSync(path.join(out, 'controls.md'), md.join('\n'));
  console.log(JSON.stringify(report.summary));
})().catch(e => { console.error(e); process.exit(1); });
