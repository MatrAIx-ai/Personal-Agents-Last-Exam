'use strict';
// GUI evidence capture for the five pages of proposal §4 "GUI pages, reference sources and planned sequences": Week, Menu and dish,
// Orders and budget, Profile, Ratings and reports. Starts the public Web Host on a temporary copy of this package (the smoke fixture
// fixtures/minimal.json at fixtures/clock.json, Wednesday 2026-12-02 9:00 AM CST), drives headless Chromium through Playwright
// 1.56.1 in a browser zone other than hers, performs each sequence through the real controls and checks the stored records over
// MCP (Infra env.snapshot and an independent Agent connection). Expected values come from MCP reads at capture time.
// - Week: confirm Friday → skip a day → move a day to Millworks → a restaurant cancellation (Infra event) shown after focus → reload;
//   a skip after the cutoff is refused with day_locked.
// - Menu and dish: filtered menu → dish detail → a swap re-reads the allergens → pick → reload; two mains are refused with
//   invalid_lines; an Infra event landing while the dish form is open shows as a conflict (stale_version), then Refresh.
// - Orders and budget: the order on its way with an ETA (Infra event, before the delivery) → history → order detail (the delivery from that event, late) → week allowance → an expired card as default is
//   refused with card_expired → a declined charge (Infra event) becomes the amount due → pay it with the default card → reload.
// - Profile: add sesame (strict) → her own change from her phone (employee.acted) lands while the form is open: Save shows a conflict
//   → Refresh, add sesame again, save (history by "you") → reload → Week flags Thursday's pick (profile_conflicts), none changed.
// - Ratings and reports: rate a line → report Wednesday's missing vermicelli (remake at 1:05 PM is refused with remake_too_late) →
//   support credits $14.75 (Infra event report.decided) and the page shows the decision and the credit → reload.
// - Error matrix (steps 36-53 and 48b, proposal §2 W1-W6): from env.reset, each §2 error a page control can trigger is set up over Infra
//   (events, then a fresh read), triggered through the control, shown inline in words with its code in data-code, and leaves the
//   version, clock and stored data unchanged. Where the page offers no control in that state, the step records the missing control.
// A console error, a page error or a Content Security Policy violation fails the run. Screenshots (1280x900) are staged and replace
// evidence/screenshots/ only when every step passes (CAPTURE_PARTIAL=1 keeps them anyway).
// From the repository root, with Playwright 1.56.1 resolvable (the repository's node_modules or NODE_PATH) and, where Chromium's
// shared libraries are not installed system-wide, LD_LIBRARY_PATH pointing at them:
//   node apps/nomnibus/evidence/capture.cjs
// CAPTURE_OUT=<dir> writes <dir>/screenshots and <dir>/gui-sequences.json instead of evidence/.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const pkgDir = path.resolve(__dirname, '..'), root = path.resolve(pkgDir, '../..');
const {registryCopy} = require('../examples/web-demo.cjs');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {chromium} = require('playwright');
const T = 'nomnibus.';
const outDir = path.join(process.env.CAPTURE_OUT ? path.resolve(process.env.CAPTURE_OUT) : __dirname, 'screenshots');
const money = c => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toFixed(2);
const norm = s => String(s).replace(/\s+/g, ' ').trim();
// Key order is not part of a record: objects compare with sorted keys.
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const THU = 'day-2026-12-03', FRI = 'day-2026-12-04', WED = 'day-2026-12-02', TUE8 = 'day-2026-12-08', THU10 = 'day-2026-12-10';
const HARVEST = 'dsh-grainwhistle-01', SWAP = 'opt-grainwhistle-01-1';

async function run() {
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'nomnibus-capture-')), copy = registryCopy('nomnibus-capture-pkg-', 'minimal');
  const steps = [], problems = [];
  let browser, host, infra, agent, lastStep = 'start', browserVersion = null;
  try {
    host = await start({app:'nomnibus', registry:copy.registry, run:'capture', stateDir:copy.stateDir, profile:'sandbox'});
    infra = new Client('nomnibus', 'infra', 'capture', copy.stateDir, 'nomnibus-capture-infra', {registry:copy.registry}); await infra.initialize();
    agent = new Client('nomnibus', 'agent', 'capture', copy.stateDir, 'nomnibus-capture-reader', {registry:copy.registry}); await agent.initialize();
    const snap = async () => {const r = await infra.call('env.snapshot'); return {data:r.snapshot.data, version:r.version, now:r.snapshot.virtual_now};};
    const admin = async (name, args) => {
      const r = await infra.call(name, {expected_version:(await snap()).version, ...args});
      if (!['committed', 'ready'].includes(r.status)) throw new Error(name + ' was refused: ' + r.status + ' ' + (r.message || ''));
      return r;
    };
    const read = async (name, args = {}) => {const r = await agent.call(T + name, args); if (r.status !== 'ok') throw new Error(name + ': ' + r.status + ' ' + (r.message || '')); return r;};
    const dayOf = (s, id) => s.data.days.find(d => d.day_id === id);

    browser = await chromium.launch({headless:true}); browserVersion = browser.version();
    const context = await browser.newContext({viewport:{width:1280, height:900}, timezoneId:'America/Los_Angeles', locale:'en-US'});
    const page = await context.newPage(); page.setDefaultTimeout(15000);
    page.on('pageerror', e => problems.push({after:lastStep, kind:'page_error', text:e.message.slice(0, 300)}));
    page.on('console', m => {if (m.type() === 'error') problems.push({after:lastStep, kind:/Content Security Policy|Refused to/i.test(m.text()) ? 'csp_violation' : 'console_error', text:m.text().slice(0, 300)});});
    const settle = async () => {for (let i = 0; i < 2; i++) {await page.waitForTimeout(120); await page.locator('#app[aria-busy=false]').waitFor(); await page.locator('.nb-frame[data-state=ready]').waitFor();}};
    const click = async sel => {await page.locator(sel).first().click(); await settle();};
    const text = async sel => norm(await page.locator(sel).first().innerText());
    const attr = (sel, name) => page.locator(sel).first().getAttribute(name);
    const all = (sel, name) => page.locator(sel).evaluateAll((n, k) => n.map(x => x.getAttribute(k)), name);
    const codeIn = async sel => {await page.waitForFunction(s => document.querySelector(s)?.dataset.code, sel); return attr(sel, 'data-code');};
    const go = async hash => {await page.evaluate(h => {location.hash = h;}, hash); await settle();};
    const reload = async () => {const h = await page.evaluate(() => location.hash); await page.reload(); await settle(); return [h, await page.evaluate(() => location.hash)];};
    const chk = (label, expected, observed) => ({label, expected, observed, passed:same(expected, observed)});
    const step = async (id, page_, description, checks, focus = null) => {
      await settle();
      await page.evaluate(sel => {const n = sel && document.querySelector(sel); if (n) n.scrollIntoView({block:'center'}); else window.scrollTo(0, 0);}, focus);
      await page.screenshot({path:path.join(staging, id + '.png')});
      const s = await snap(), passed = checks.every(c => c.passed);
      steps.push({id, page:page_, description, virtual_now:s.now, version:s.version, checks, passed}); lastStep = id;
      console.log((passed ? 'ok   ' : 'FAIL ') + id + '  ' + description);
      for (const c of checks) if (!c.passed) console.log('     failed: ' + c.label + ' ' + JSON.stringify({expected:c.expected, observed:c.observed}).slice(0, 500));
    };
    // A step whose action throws (a write or event not built yet) is recorded as failed and the run goes on.
    const attempt = async (id, page_, description, body) => {
      await page.evaluate(() => {for (const d of document.querySelectorAll('dialog[open]')) d.close();});
      try {await body();} catch (e) {
        steps.push({id, page:page_, description, passed:false, error:norm(e.message).slice(0, 300)}); lastStep = id;
        console.log('FAIL ' + id + '  ' + description + '\n     error: ' + norm(e.message).slice(0, 300));
        await page.keyboard.press('Escape').catch(() => {});
      }
    };

    await page.goto(host.accessUrl); await settle();

    // ==== Week: days with restaurants, cutoff, status, flags, allowance → confirm Friday → skip a day → move a day; day_locked ====
    await attempt('01-week', 'week', 'This week: five day cards (date, office, restaurants, cutoff countdown, status, dish with price, subsidy and personal charge, flags) beside the week allowance', async () => {
      const w = await read('week.get');
      await step('01-week', 'week', 'This week: five day cards beside the week allowance', [
        chk('Day cards match week.get', w.days.map(d => d.day_id), await all('article[data-day]', 'data-day')),
        chk('Status chips', w.days.map(d => d.status), await all('[data-day] [data-status]', 'data-status')),
        chk('Remaining allowance', money(w.budget.remaining_cents), await text('[data-field=remaining]')),
        chk('Friday is flagged over_allowance', w.days.find(d => d.day_id === FRI).flags.over_allowance, await page.locator('[data-day="' + FRI + '"] [data-flag=over_allowance]').count() === 1),
        chk('Delivered days (orders.list) show Delivered and a rating row', (await read('orders.list', {from:'2026-11-30', to:'2026-12-04'})).orders.filter(o => o.status === 'delivered').map(o => 'day-' + o.date).sort(),
          (await page.locator('article[data-day]').evaluateAll(n => n.filter(x => x.querySelector('[data-field=delivered]') && x.querySelector('.nb-daystars')).map(x => x.dataset.day))).sort())]);
    });
    await attempt('01b-week-allowance', 'week', 'The budget chip opens the week allowance (fixed, projected, remaining, a row per day) and the company policy', async () => {
      await page.locator('[data-action=budget]').click();
      const w = await read('week.get'), pop = '[data-panel=budget-pop]';
      await step('01b-week-allowance', 'week', 'Week allowance and company policy from the budget chip', [chk('Popover open', 'true', await attr('[data-action=budget]', 'aria-expanded')),
        chk('Remaining in the popover (week.get)', money(w.budget.remaining_cents), await text(pop + ' [data-field=remaining]')),
        chk('Day rows (week.get)', w.budget.days.map(d => d.date), await all(pop + ' [data-panel=allowance] [data-date]', 'data-date')),
        chk('Company policy shown', 1, await page.locator(pop + ' [data-panel=policy]').count())]);
      await page.keyboard.press('Escape');
    });
    await attempt('02-week-confirm-friday', 'week', 'Confirm Friday’s suggestion: picked, actor agent, the personal charge shown', async () => {
      await click('[data-day="' + FRI + '"] [data-action=confirm]');
      const s = await snap(), d = dayOf(s, FRI), w = await read('week.get'), v = w.days.find(x => x.day_id === FRI);
      await step('02-week-confirm-friday', 'week', 'Confirm Friday’s suggestion: picked, actor agent, the personal charge shown', [
        chk('Stored selection source', 'confirm', d.selection && d.selection.source), chk('Stored actor', 'agent', d.selection && d.selection.by.actor),
        chk('Card status', v.status, await attr('[data-day="' + FRI + '"] [data-status]', 'data-status')),
        chk('Remaining allowance after confirming', money(w.budget.remaining_cents), await text('[data-field=remaining]'))]);
    });
    await attempt('03-week-skip-dialog', 'week', 'Next week → Skip Tuesday, December 8 with a note', async () => {
      await click('[data-action=next-week]');
      await page.locator('[data-day="' + TUE8 + '"] [data-action=skip]').click();
      await page.locator('[data-field=skip-note]').fill('Off-site in the north building');
      await step('03-week-skip-dialog', 'week', 'Next week → Skip Tuesday, December 8 with a note', [chk('Skip dialog open', 1, await page.locator('dialog[data-dialog=skip]').count())]);
      await click('[data-action=skip-confirm]');
      const d = dayOf(await snap(), TUE8);
      await step('04-week-skipped', 'week', 'December 8 skipped (actor agent); its card offers Unskip', [chk('Stored skipped', true, d.skipped),
        chk('The skip is in the day history by agent', true, d.history.some(h => /skip/.test(h.action) && h.by.actor === 'agent')),
        chk('Card status', 'skipped', await attr('[data-day="' + TUE8 + '"] [data-status]', 'data-status')), chk('Unskip offered', 1, await page.locator('[data-day="' + TUE8 + '"] [data-action=unskip]').count())]);
    });
    await attempt('05-week-move', 'week', 'Move Thursday, December 10 to Millworks with the day’s office selector: the office and menu change, the autopilot rule applies again', async () => {
      await page.locator('[data-day="' + THU10 + '"] select[data-action=move]').selectOption('off-millworks'); await settle();
      const d = dayOf(await snap(), THU10), v = (await read('week.get', {week_start:'2026-12-07'})).days.find(x => x.day_id === THU10);
      await step('05-week-move', 'week', 'Move Thursday, December 10 to Millworks', [chk('Stored office', 'off-millworks', d.office_id),
        chk('Card office and its selector', [v.office_name, 'off-millworks'], [await text('[data-day="' + THU10 + '"] [data-field=office]'), await page.locator('[data-day="' + THU10 + '"] select[data-action=move]').inputValue()]),
        chk('Card restaurants (week.get)', v.restaurants.map(r => r.name), await page.locator('[data-day="' + THU10 + '"] .nb-day-rest li').evaluateAll(n => n.map(x => x.textContent.trim())))]);
    });
    await attempt('06-week-event', 'week', 'An Infra event while Week is open: Grainwhistle cancels Harbor on Wednesday, December 9 (9:05 AM); the page re-reads on focus and shows the autopilot\u2019s new pick', async () => {
      const WED9 = 'day-2026-12-09', before = (await read('week.get', {week_start:'2026-12-07'})).days.find(x => x.day_id === WED9);
      await admin('env.apply_event', {event:{event_id:'evt-cap-04', at:'2026-12-02T09:05:00-06:00', operation:T + 'restaurant.cancelled',
        payload:{restaurant_id:'rst-grainwhistle', office_id:'off-harbor', date:'2026-12-09', locked_orders:'replace', reason:'kitchen_closed'}}});
      await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await settle();
      const s = await snap(), d = dayOf(s, WED9), v = (await read('week.get', {week_start:'2026-12-07'})).days.find(x => x.day_id === WED9);
      await step('06-week-event', 'week', 'Wednesday, December 9 after Grainwhistle cancelled (evt-cap-04)', [
        chk('Grainwhistle was the pick before', 'rst-grainwhistle', before.selection && before.selection.lines[0].restaurant_id),
        chk('Stored: a new selection by system/autopilot, a meal_changed notice for the day', [true, 'system', 'autopilot', true],
          [!!d.selection && d.selection.lines[0].dish_id !== 'dsh-grainwhistle-01', d.selection && d.selection.by.actor, d.selection && d.selection.by.rule,
            s.data.notices.some(n => n.event_id === 'evt-cap-04' && n.kind === 'meal_changed' && n.object_id === WED9)]),
        chk('Card dish and restaurants (week.get)', [v.selection ? v.selection.lines[0].name : null, v.restaurants.map(r => r.name)],
          [await text('[data-day="' + WED9 + '"] .nb-meal-dish'), await page.locator('[data-day="' + WED9 + '"] .nb-day-rest li').evaluateAll(n => n.map(x => x.textContent.trim()))])],
        '[data-day="' + WED9 + '"]');
    });
    await attempt('07-week-reload', 'week', 'Reload Week: the route and every day card come back from the stored state', async () => {
      const [h0, h1] = await reload(), w = await read('week.get', {week_start:'2026-12-07'});
      await step('07-week-reload', 'week', 'Week after a reload', [chk('Route kept', h0, h1),
        chk('Day cards and status chips match week.get', w.days.map(d => [d.day_id, d.status]), await page.locator('article[data-day]').evaluateAll(n => n.map(x => [x.dataset.day, x.querySelector('[data-status]').dataset.status]))),
        chk('December 8 still skipped, December 10 still at Millworks', ['skipped', 'off-millworks'], [w.days.find(d => d.day_id === TUE8).status, w.days.find(d => d.day_id === THU10).office_id])]);
    });
    await attempt('08-week-day-locked', 'week', 'This week → Skip Wednesday, December 2 after its cutoff: refused with day_locked in the dialog, nothing changed', async () => {
      await click('[data-action=this-week]');
      const before = await snap();
      await page.locator('[data-day="' + WED + '"] [data-action=skip]').click();
      await page.locator('[data-action=skip-confirm]').click();
      const code = await codeIn('dialog[data-dialog=skip] [data-alert]');
      const after = await snap();
      await step('08-week-day-locked', 'week', 'Skip Wednesday, December 2 after its cutoff: day_locked shown inline', [chk('Refusal code on the page', 'day_locked', code),
        chk('Version unchanged', before.version, after.version), chk('Wednesday not skipped', false, dayOf(after, WED).skipped)], 'dialog[data-dialog=skip]');
      await page.keyboard.press('Escape'); await settle();
    });

    // ==== Menu and dish: filtered menu → dish → a swap updates allergens → pick; two mains: invalid_lines; a conflict ====
    await attempt('09-menu-filtered', 'menu', 'Thursday’s menu filtered server-side: high protein, free from tree nuts', async () => {
      await go('page=menu&day=' + THU);
      await page.locator('[data-filter=tag]').selectOption('high_protein'); await settle();
      await click('[data-free=tree_nuts]');
      const m = await read('menu.get', {id:THU, tag:'high_protein', allergen_free:['tree_nuts']}), rid = await attr('[role=tab][aria-selected=true]', 'data-restaurant');
      await step('09-menu-filtered', 'menu', 'Thursday’s menu filtered: high protein, free from tree nuts', [
        chk('Dishes of the selected restaurant match menu.get with the same filters', (m.restaurants.find(r => r.restaurant_id === rid) || {dishes:[]}).dishes.map(x => x.dish_id), await all('.nb-dishgrid [data-dish]', 'data-dish')),
        chk('Filters kept in the route', true, /tag=high_protein/.test(await page.evaluate(() => location.hash)) && /free=tree_nuts/.test(await page.evaluate(() => location.hash)))]);
    });
    await attempt('10-menu-dish', 'menu', 'Harvest grain bowl: description, ingredients by component, contains and may-contain, options with price deltas', async () => {
      await go('page=menu&day=' + THU + '&rst=rst-grainwhistle');
      await click('[data-dish="' + HARVEST + '"]');
      const v = (await read('dishes.get', {id:HARVEST, date:'2026-12-03'})).dish;
      await step('10-menu-dish', 'menu', 'Harvest grain bowl in the dish panel', [chk('Contains (dishes.get)', v.contains, await all('[data-field=contains] [data-allergen]', 'data-allergen')),
        chk('May contain (dishes.get)', v.may_contain, await all('[data-field=may-contain] [data-allergen]', 'data-allergen')),
        chk('Component groups', [...new Set(v.ingredients.map(i => i.via || 'dish'))].sort(), (await all('.nb-ingr [data-component]', 'data-component')).sort())]);
    });
    await attempt('11-menu-swap', 'menu', 'The farro → quinoa swap re-reads dishes.get: wheat drops, sesame and soy stay', async () => {
      await page.locator('[data-option-input="' + SWAP + '"]').check(); await settle();
      const v = (await read('dishes.get', {id:HARVEST, date:'2026-12-03', options:[SWAP]})).dish;
      await step('11-menu-swap', 'menu', 'The farro → quinoa swap: allergens re-read', [chk('Contains with the swap (dishes.get)', v.contains, await all('[data-field=contains] [data-allergen]', 'data-allergen')),
        chk('Price with the swap', money(v.price_cents), await text('[data-field=price]'))]);
    });
    await attempt('12-menu-picked', 'menu', 'Pick the bowl with the swap for Thursday: stored with actor agent', async () => {
      await click('[data-action=pick]');
      const d = dayOf(await snap(), THU);
      await step('12-menu-picked', 'menu', 'Picked for Thursday', [chk('Stored lines', [{dish_id:HARVEST, options:[SWAP]}], d.selection && d.selection.lines),
        chk('Stored source and actor', ['pick', 'agent'], d.selection && [d.selection.source, d.selection.by.actor]), chk('Flash shown', 1, await page.locator('[data-flash=menu]').count())]);
    });
    await attempt('13-menu-reload', 'menu', 'Reload Menu and dish: the route, the open dish and the pick come back from the stored state', async () => {
      const [h0, h1] = await reload(), d = dayOf(await snap(), THU);
      await step('13-menu-reload', 'menu', 'Menu and dish after a reload', [chk('Route kept', h0, h1), chk('Dish panel open on the bowl', HARVEST, await attr('aside.nb-dishpanel', 'data-dish')),
        chk('\u201cYour lunch\u201d marks the stored pick', d.selection.lines.map(l => l.dish_id), await page.locator('[data-field=picked]').evaluateAll(n => n.map(x => x.closest('[data-dish]').dataset.dish)))]);
    });
    await attempt('14-menu-invalid-lines', 'menu', 'Roast chicken quinoa bowl plus another main as an extra: refused with invalid_lines, nothing changed', async () => {
      const before = await snap(), other = (await read('menu.get', {id:THU})).restaurants.find(r => r.restaurant_id === 'rst-grainwhistle').dishes.filter(x => x.course === 'main' && x.dish_id !== HARVEST)[0];
      await click('[data-action=close-dish]');
      await click('[data-dish="' + other.dish_id + '"]');
      await page.locator('[data-extra="' + HARVEST + '"]').check();
      await page.locator('[data-action=pick]').click();
      const code = await codeIn('[data-alert=pick]'), after = await snap();
      await step('14-menu-invalid-lines', 'menu', 'Two mains: invalid_lines shown inline', [chk('Refusal code on the page', 'invalid_lines', code), chk('Version unchanged', before.version, after.version)]);
    });
    await attempt('14b-orders-eta', 'orders', 'The courier picks up Wednesday’s order with an ETA of 12:30 PM (Infra event order.status out_for_delivery, 11:40 AM); the order detail shows the ETA', async () => {
      await admin('env.apply_event', {event:{event_id:'evt-cap-06', at:'2026-12-02T11:40:00-06:00', operation:T + 'order.status', payload:{order_id:'ord-2026-12-02', kind:'out_for_delivery', eta:'2026-12-02T12:30:00-06:00'}}});
      await click('[data-nav=orders]');
      await click('tr[data-order="ord-2026-12-02"] [data-action=open-order]');
      const o = (await read('orders.get', {id:'ord-2026-12-02'})).order, s = (await snap()).data.orders.find(x => x.order_id === 'ord-2026-12-02');
      const clock = iso => {const [h, m] = iso.slice(11, 16).split(':').map(Number); return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');};
      await step('14b-orders-eta', 'orders', 'Order detail on the way, with its ETA', [
        chk('Stored over Infra: out for delivery, the ETA, by the courier', ['out_for_delivery', '2026-12-02T12:30:00-06:00', 'courier'], [s.status, s.eta, s.history[s.history.length - 1].by.actor]),
        chk('ETA on the page matches orders.get', 'Estimated arrival ' + clock(o.eta), await text('.nb-odetail [data-field=eta]'))], '.nb-odetail');
    });
    await attempt('15-menu-conflict', 'menu', 'An Infra event (the courier delivers Wednesday’s order, 12:41 PM) lands while the dish form is open: Pick shows a conflict, then Refresh', async () => {
      await go('page=menu&day=' + THU + '&rst=rst-curryvane');
      const chana = (await read('menu.get', {id:THU})).restaurants.find(r => r.restaurant_id === 'rst-curryvane').dishes.find(x => x.course === 'main');
      await click('[data-dish="' + chana.dish_id + '"]');
      const extra = page.locator('[data-extra]').first(); if (await extra.count()) await extra.check();
      await admin('env.apply_event', {event:{event_id:'evt-cap-01', at:'2026-12-02T12:41:00-06:00', operation:T + 'order.status', payload:{order_id:'ord-2026-12-02', kind:'delivered'}}});
      await page.locator('[data-action=pick]').click();
      const code = await codeIn('[data-alert=pick]');
      await step('15-menu-conflict', 'menu', 'A conflict, not an overwrite', [chk('Refusal code on the page', 'stale_version', code),
        chk('Thursday keeps the earlier pick', [{dish_id:HARVEST, options:[SWAP]}], dayOf(await snap(), THU).selection.lines)]);
      await click('[data-alert=pick] [data-action=refresh]');
      await step('16-menu-refreshed', 'menu', 'Refresh reads the current state', [chk('No refusal shown', 0, await page.locator('[data-alert=pick][data-code]').count())]);
    });

    // ==== Orders and budget: history → order detail → week allowance → default card (card_expired) → pay the amount due ====
    await attempt('17-orders', 'orders', 'Order history: date, restaurant, dishes, total, subsidy, credit, personal charge, status, delivery and late badge', async () => {
      await click('[data-nav=orders]');
      const l = await read('orders.list');
      await step('17-orders', 'orders', 'Order history', [chk('Rows match orders.list', l.orders.map(o => o.order_id), await all('tr[data-order]', 'data-order')),
        chk('Late badges', l.orders.filter(o => o.late).map(o => o.order_id), await page.locator('tr[data-order]').evaluateAll(n => n.filter(x => x.querySelector('[data-field=late]')).map(x => x.dataset.order)))]);
    });
    await attempt('18-orders-detail', 'orders', 'Wednesday’s order: window 11:45 AM – 12:15 PM, delivered 12:41 PM by the courier, late', async () => {
      await click('tr[data-order="ord-2026-12-02"] [data-action=open-order]');
      const o = (await read('orders.get', {id:'ord-2026-12-02'})).order;
      await step('18-orders-detail', 'orders', 'Order detail', [chk('Status', 'delivered', o.status), chk('Late on the page', o.late, await page.locator('.nb-odetail [data-field=late]').count() === 1),
        chk('History actors (you, autopilot or the party)', o.history.map(h => h.by), await all('.nb-hist li', 'data-by'))], '.nb-odetail');
    });
    await attempt('19-orders-allowance', 'orders', 'Week allowance: fixed, projected and remaining, a row per day', async () => {
      await go('page=budget');
      const b = await read('budget.get');
      await step('19-orders-allowance', 'orders', 'Week allowance and payment', [chk('Remaining', money(b.week.remaining_cents), await text('[data-field=remaining]')),
        chk('Day rows', b.week.days.map(d => d.date), await all('[data-panel=allowance] [data-date]', 'data-date'))], '[data-panel=payment]');
    });
    await attempt('20-orders-card-expired', 'orders', 'Make the expired Visa the default card: refused with card_expired, the default stays', async () => {
      const before = await snap();
      await page.locator('[data-card=card-0001] [data-action=set-default]').click();
      const code = await codeIn('[data-alert=payment]'), after = await snap();
      await step('20-orders-card-expired', 'orders', 'card_expired shown inline', [chk('Refusal code on the page', 'card_expired', code), chk('Default card unchanged', 'card-0002', after.data.default_card_id),
        chk('Version unchanged', before.version, after.version)], '[data-alert=payment]');
    });
    await attempt('21-orders-due', 'orders', 'The bank declines the $2.40 charge of November 13 (Infra event): the page re-reads on focus and shows the amount due', async () => {
      await admin('env.apply_event', {event:{event_id:'evt-cap-02', at:'2026-12-02T13:05:00-06:00', operation:T + 'payment.declined', payload:{charge_id:'chg-2026-11-13', reason:'card_declined'}}});
      await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await settle();
      const b = await read('budget.get');
      await step('21-orders-due', 'orders', 'Amount due after the decline', [chk('Amount due', money(b.amount_due_cents), await text('[data-field=amount-due] strong')),
        chk('Banner shown', 1, await page.locator('[data-banner=amount-due]').count())], '[data-panel=payment]');
    });
    await attempt('22-orders-paid', 'orders', 'Pay the amount due with the default Mastercard: a payment record (actor agent), nothing due', async () => {
      await page.locator('[data-field=pay-card]').selectOption('card-0002');
      await click('[data-action=pay-due]');
      const s = await snap(), p = s.data.payments[s.data.payments.length - 1];
      await step('22-orders-paid', 'orders', 'Paid', [chk('Payment card and amount', ['card-0002', 240], p && [p.card_id, p.amount_cents + p.credit_cents]), chk('Actor', 'agent', p && p.by.actor),
        chk('Nothing due on the page', '$0.00', await text('[data-field=amount-due] strong'))], '[data-panel=payment]');
    });

    await attempt('23-orders-reload', 'orders', 'Reload Orders and budget: the payment and the amount due come back from the stored state', async () => {
      const [h0, h1] = await reload(), b = await read('budget.get');
      await step('23-orders-reload', 'orders', 'Orders and budget after a reload', [chk('Route kept: the budget deep link, in its canonical form after the reload', [h0, 'page=orders&section=budget'], ['#page=budget', h1.replace(/^#/, '')]), chk('Amount due (budget.get)', money(b.amount_due_cents), await text('[data-field=amount-due] strong')),
        chk('Remaining (budget.get)', money(b.week.remaining_cents), await text('[data-field=remaining]'))], '[data-panel=payment]');
    });

    // ==== Profile: allergens, diets, likes, dislikes, weekdays, tolerance → add sesame → Week flags existing picks, none changed ====
    const openDays = s => s.data.days.filter(d => !d.outcome).map(d => [d.day_id, d.selection, d.suggestion]);
    let beforeSesame = null;
    await attempt('24-profile', 'profile', 'Profile: allergens with their mode, diets, likes, dislikes, autopilot weekdays, overage tolerance and the change history', async () => {
      await click('[data-nav=profile]');
      const pr = await read('profile.get'), p = pr.profile;
      const choices = await all('[data-field=add-dislike] option:not([value=""])', 'value');
      // The Dislikes Add control: add an ingredient (a token and an unsaved change), then remove it again (nothing unsaved, nothing stored).
      const extra = pr.ingredients.find(i => !p.dislikes.ingredients.some(d => d.ingredient_id === i.ingredient_id)), v0 = (await snap()).version;
      await page.locator('[data-field=add-dislike]').selectOption(extra.ingredient_id);
      await page.locator('[data-action=add-dislike]').click();
      const added = [await page.locator('[data-field=dislikes-ingredients] [data-token="' + extra.ingredient_id + '"]').count(), await text('[data-field=unsaved]')];
      await page.locator('[data-field=dislikes-ingredients] [data-token="' + extra.ingredient_id + '"] .nb-token-x').click();
      const removed = [await page.locator('[data-field=dislikes-ingredients] [data-token="' + extra.ingredient_id + '"]').count(), await text('[data-field=unsaved]')];
      await step('24-profile', 'profile', 'Profile as stored', [chk('Declared allergens', p.allergens.map(a => a.code), await all('[data-allergen-toggle][aria-checked=true]', 'data-allergen-toggle')),
        chk('History rows', p.history.length, await page.locator('[data-panel=profile-history] li').count()),
        chk('Dislike choices are profile.get\'s ingredients', pr.ingredients.map(i => i.ingredient_id), choices),
        chk('Add a disliked ingredient: a token and an unsaved change', [1, 'Unsaved: dislikes'], added),
        chk('Remove it again: no token, nothing unsaved, nothing stored', [0, 'No unsaved changes', v0], [...removed, (await snap()).version])]);
    });
    await attempt('25-profile-unsaved', 'profile', 'Add sesame (strict): the save bar lists the unsaved change', async () => {
      beforeSesame = await snap();
      await page.locator('[data-allergen-toggle=sesame]').click();
      await step('25-profile-unsaved', 'profile', 'Sesame added, not saved yet', [chk('Unsaved field', 'Unsaved: allergens', await text('[data-field=unsaved]')),
        chk('Nothing stored yet', beforeSesame.version, (await snap()).version)]);
    });
    await attempt('26-profile-conflict', 'profile', 'An independent change while the form is open: she raises her overage tolerance from her phone (employee.acted, 1:05 PM); Save shows a conflict and overwrites nothing', async () => {
      await admin('env.apply_event', {event:{event_id:'evt-cap-05', at:'2026-12-02T13:05:00-06:00', operation:T + 'employee.acted', payload:{action:'update', args:{patch:{overage_tolerance_cents:50}}}}});
      await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await settle();
      const kept = await attr('[data-allergen-toggle=sesame]', 'aria-checked');
      await page.locator('[data-action=save-profile]').click();
      const code = await codeIn('[data-alert=profile]'), p = (await snap()).data.profile, h = p.history[p.history.length - 1];
      await step('26-profile-conflict', 'profile', 'A conflict, not an overwrite', [chk('The unsaved sesame stays in the form while the event lands', 'true', kept),
        chk('Refusal code on the page', 'stale_version', code), chk('Stored: her tolerance change by employee, no sesame', [50, 'employee', false],
          [p.overage_tolerance_cents, h && h.by.actor, p.allergens.some(a => a.code === 'sesame')])], '[data-alert=profile]');
      await click('[data-alert=profile] [data-action=refresh]');
    });
    await attempt('27-profile-saved', 'profile', 'After Refresh, add sesame again and Save: profile.update stores sesame strict with actor agent; the history shows the change by “you”', async () => {
      await page.locator('[data-allergen-toggle=sesame]').click();
      await click('[data-action=save-profile]');
      const s = await snap(), p = s.data.profile, h = p.history[p.history.length - 1];
      await step('27-profile-saved', 'profile', 'Saved', [chk('Stored allergens', [{code:'tree_nuts', mode:'strict'}, {code:'sesame', mode:'strict'}], p.allergens),
        chk('History entry: allergens by agent', [['allergens'], 'agent'], h && [Object.keys(h.changes), h.by.actor]), chk('Newest history row reads “by you”', 'you', await attr('[data-panel=profile-history] li', 'data-by'))]);
    });
    await attempt('28-profile-reload', 'profile', 'Reload Profile: the saved allergens and the change history come back from the stored state', async () => {
      const [h0, h1] = await reload(), p = (await read('profile.get')).profile;
      await step('28-profile-reload', 'profile', 'Profile after a reload', [chk('Route kept', h0, h1), chk('Declared allergens', p.allergens.map(a => a.code), await all('[data-allergen-toggle][aria-checked=true]', 'data-allergen-toggle')),
        chk('History rows and nothing unsaved', [p.history.length, 'No unsaved changes'], [await page.locator('[data-panel=profile-history] li').count(), await text('[data-field=unsaved]')])]);
    });
    await attempt('29-week-flagged', 'week', 'Week after adding sesame: Thursday’s pick is flagged profile_conflicts, and no selection or suggestion changed', async () => {
      await click('[data-nav=week]');
      const s = await snap(), w = await read('week.get'), thu = w.days.find(d => d.day_id === THU);
      await step('29-week-flagged', 'week', 'Existing picks flagged, none changed', [chk('Thursday flags sesame (week.get)', true, thu.flags.profile_conflicts.includes('sesame')),
        chk('Flag shown on the Thursday card', 1, await page.locator('[data-day="' + THU + '"] [data-flag=profile_conflicts]').count()),
        chk('Open days’ selections and suggestions unchanged', openDays(beforeSesame), openDays(s))]);
    });

    // ==== Ratings and reports: rate a line → report a missing line → support's decision (Infra event); remake_too_late ====
    let reportId = null;
    await attempt('30-ratings', 'ratings', 'Ratings and reports: delivered lines by order with stars and the 14-day window; her reports with status and decision', async () => {
      await click('[data-nav=ratings]');
      const rl = await read('ratings.list'), rp = await read('reports.list');
      await step('30-ratings', 'ratings', 'Delivered lines and reports', [chk('Lines on the page (ratings.list)', [...new Set([...rl.rateable.map(x => x.line_id), ...rl.ratings.map(x => x.line_id)])].sort(), (await all('li.nb-lrow', 'data-line')).sort()),
        chk('Reports (reports.list)', rp.reports.map(r => r.report_id), await all('[data-report]', 'data-report'))]);
    });
    await attempt('31-ratings-rated', 'ratings', 'Rate Tuesday’s Shaking beef rice plate 4 stars: stored with actor agent', async () => {
      const line = (await read('ratings.list')).rateable.find(x => x.order_id === 'ord-2026-12-01');
      await click('.nb-stars[data-line="' + line.line_id + '"] [data-stars="4"]');
      const r = (await snap()).data.ratings.find(x => x.line_id === line.line_id);
      await step('31-ratings-rated', 'ratings', 'Rated 4 stars', [chk('Stored stars and actor', [4, 'agent'], r && [r.stars, r.by.actor]),
        chk('Four stars shown', 4, await page.locator('.nb-stars[data-line="' + line.line_id + '"] [aria-pressed=true]').count())]);
    });
    await attempt('32-report-remake-too-late', 'ratings', 'Report Wednesday’s vermicelli missing and ask for a remake at 1:05 PM: refused with remake_too_late in the dialog, nothing changed; then the same report asking for credit is stored', async () => {
      const before = await snap();
      await page.locator('[data-action=report][data-order="ord-2026-12-02"]').click();
      await page.locator('dialog[data-dialog=report] [data-field=kind-missing]').check();
      await page.locator('dialog[data-dialog=report] [data-field=request-remake]').check();
      await page.locator('[data-action=send-report]').click();
      const code = await codeIn('dialog[data-dialog=report] [data-alert]'), after = await snap();
      await step('32-report-remake-too-late', 'ratings', 'remake_too_late shown inline', [chk('Refusal code on the page', 'remake_too_late', code), chk('Version unchanged', before.version, after.version)]);
      // The same dialog, now asking for credit.
      await page.locator('dialog[data-dialog=report] [data-field=request-credit]').check();
      await click('[data-action=send-report]');
      const s = await snap(), r = s.data.reports[s.data.reports.length - 1]; reportId = r.report_id;
      await step('33-report-sent', 'ratings', 'Report submitted', [chk('Stored report', ['ord-2026-12-02', 'missing', 'credit', 'agent', null], [r.order_id, r.kind, r.request, r.by.actor, r.decision]),
        chk('Shown as waiting for support', 'submitted', await attr('[data-report="' + r.report_id + '"]', 'data-status'))], '[data-panel=reports]');
    });
    await attempt('34-report-decided', 'ratings', 'Support credits $14.75 (Infra event report.decided, 1:05 PM): the page re-reads on focus and shows the decision and the credit', async () => {
      await admin('env.apply_event', {event:{event_id:'evt-cap-03', at:'2026-12-02T13:05:00-06:00', operation:T + 'report.decided',
        payload:{report_id:reportId, decision:'credited', credit_cents:1475, note:'The vermicelli was missing from the delivery.'}}});
      await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await settle();
      const d = (await snap()).data.reports.find(x => x.report_id === reportId).decision, a = (await read('account.get')).account;
      await step('34-report-decided', 'ratings', 'Decision shown', [chk('Stored decision', ['credited', 1475], d && [d.kind, d.amount_cents]),
        chk('Shown credited', 'credited', await attr('[data-report="' + reportId + '"]', 'data-status')), chk('Credit balance (account.get)', money(a.credit_cents), await text('[data-field=credit]'))], '[data-panel=reports]');
    });
    await attempt('35-ratings-reload', 'ratings', 'Reload Ratings and reports: the rating and the decided report come back from the stored state', async () => {
      const [h0, h1] = await reload(), rl = await read('ratings.list'), rp = await read('reports.list');
      await step('35-ratings-reload', 'ratings', 'Ratings and reports after a reload', [chk('Route kept', h0, h1),
        chk('Reports and their status (reports.list)', rp.reports.map(r => [r.report_id, r.status]), await page.locator('[data-report]').evaluateAll(n => n.map(x => [x.dataset.report, x.dataset.status]))),
        chk('Rated lines (ratings.list)', rl.ratings.map(r => r.line_id).sort(), (await all('li.nb-lrow[data-rated=true]', 'data-line')).sort())], '[data-panel=reports]');
    });

    // ==== Error matrix (proposal §2, W1-W6) from env.reset: the fixture at 9:00 AM. Infra sets up each state before the page reads it
    // (a page read before an Infra change answers stale_version). Each refusal: its code in data-code, the message in words (no raw
    // code, ID or instant), and the version, clock and stored data unchanged over Infra. ====
    const RAW = /[a-z]+_[a-z_]+|\b(?:day|ord|ln|dsh|rst|rpt|rtg|chg|card|pmt|off|evt)-[0-9a-z]|\d{4}-\d\d-\d\dT/;
    const unchanged = (b, a) => chk('Nothing changed over Infra: version, clock and stored data', [b.version, b.now, true], [a.version, a.now, same(b.data, a.data)]);
    const refusal = async (id, page_, description, code, sel, trigger, extra = [], textSel = sel) => {
      const before = await snap();
      await trigger();
      const got = await codeIn(sel), t = await text(textSel), after = await snap();
      await step(id, page_, description, [chk('Refusal code on the page (data-code)', code, got),
        {label:'Inline message in words (no raw code, ID or instant)', expected:'worded', observed:t, passed:t.length >= 15 && !RAW.test(t)},
        unchanged(before, after), ...(typeof extra === 'function' ? await extra() : extra)], sel);
    };
    const event = (id, at, operation, payload) => admin('env.apply_event', {event:{event_id:id, at:'2026-12-02T' + at + ':00-06:00', operation:T + operation, payload}});
    const hashArg = async k => new URLSearchParams((await page.evaluate(() => location.hash)).slice(1)).get(k);
    const pick = () => page.locator('[data-action=pick]').click();

    await attempt('36-err-week-autopilot-locked', 'week', 'Error matrix from env.reset (the fixture at 9:00 AM), Week: the autopilot switch of Wednesday, December 2 after its cutoff is refused with day_locked (W3)', async () => {
      await admin('env.reset', {});
      await go('page=week'); await page.reload(); await settle();
      const sw = '[data-day="' + WED + '"] [data-action=autopilot]';
      await refusal('36-err-week-autopilot-locked', 'week', 'Autopilot switch of Wednesday, December 2 after its cutoff: day_locked (W3)', 'day_locked', '[data-alert="' + WED + '"]', () => click(sw),
        async () => [chk('The switch still shows the stored autopilot', String(dayOf(await snap(), WED).autopilot), await attr(sw, 'aria-checked'))]);
    });
    await attempt('37-err-menu-pick-locked', 'menu', 'Menu and dish: Pick for Wednesday, December 2 after its cutoff is refused with day_locked (W2)', async () => {
      await go('page=menu&day=' + WED + '&rst=rst-phonetta');
      await click('[data-dish="dsh-phonetta-01"]');
      await refusal('37-err-menu-pick-locked', 'menu', 'Pick for Wednesday, December 2 after its cutoff: day_locked (W2)', 'day_locked', '[data-alert=pick]', pick);
    });
    await attempt('38-err-menu-not-on-menu', 'menu', 'Menu and dish: the Office filter shows Millworks’ Thursday menu; Pick of Phonetta’s Pork banh mi bowl for her Harbor day is refused with not_on_menu (W2)', async () => {
      await go('page=menu&day=' + THU);
      await page.locator('[data-filter=office]').selectOption('off-millworks'); await settle();
      await click('[role=tab][data-restaurant=rst-phonetta]');
      await click('[data-dish="dsh-phonetta-02"]');
      const at = async o => (await read('menu.get', {id:THU, office_id:o})).restaurants.map(r => r.restaurant_id).includes('rst-phonetta');
      const served = [await at('off-millworks'), await at('off-harbor')];
      await refusal('38-err-menu-not-on-menu', 'menu', 'Pick a Millworks-only dish for her Harbor Thursday: not_on_menu (W2)', 'not_on_menu', '[data-alert=pick]', pick,
        [chk('Phonetta serves Millworks, not Harbor, on Thursday (menu.get)', [true, false], served)]);
    });
    await attempt('39-err-menu-not-published', 'menu', 'Menu and dish: the next-week arrow, twice, opens Monday, December 14, whose menu is not published: not_published (W1)', async () => {
      await go('page=menu&day=' + THU);
      await click('.nb-daytabs [data-action=next-week]');
      await refusal('39-err-menu-not-published', 'menu', 'Next week twice: no menu published for December 14, not_published (W1)', 'not_published', '[data-view=menu] .nb-emptystate',
        () => click('.nb-daytabs [data-action=next-week]'), async () => [chk('Route: Monday, December 14', 'day-2026-12-14', await hashArg('day'))], '[data-view=menu] .nb-emptystate h3');
    });
    await attempt('40-err-orders-controls', 'orders', 'Orders and budget with nothing due: no Pay control (nothing_due cannot be sent) and only her own cards offered (not_found cannot be sent) (W5)', async () => {
      await go('page=budget');
      const b = await read('budget.get');
      await step('40-err-orders-controls', 'orders', 'No Pay control while nothing is due; only her cards listed', [
        chk('Nothing due (budget.get) and no Pay control on the page', [0, 0], [b.amount_due_cents, await page.locator('[data-action=pay-due]').count()]),
        chk('Cards on the page are her cards (budget.get)', b.cards.map(c => c.card_id), await all('li.nb-cardrow', 'data-card'))], '[data-panel=payment]');
    });
    await attempt('41-err-ratings-controls', 'ratings', 'Ratings and reports: Report and stars only on delivered orders (not_delivered cannot be sent: Wednesday’s order is not delivered yet); stars 1 to 5 only (invalid_rating cannot be sent) (W6)', async () => {
      await click('[data-nav=ratings]');
      const delivered = (await read('orders.list')).orders.filter(o => o.status === 'delivered').map(o => o.order_id), st = (await read('orders.get', {id:'ord-2026-12-02'})).order.status;
      await step('41-err-ratings-controls', 'ratings', 'Report and star controls only where the tools accept them', [
        chk('Wednesday’s order is not delivered and has no Report or star control', ['ordered', 0, 0],
          [st, await page.locator('[data-action=report][data-order="ord-2026-12-02"]').count(), await page.locator('.nb-stars[data-line^="ln-2026-12-02-"]').count()]),
        chk('Every Report control is on a delivered order (orders.list)', true, (await all('[data-action=report]', 'data-order')).every(id => delivered.includes(id))),
        chk('Every star control offers exactly 1 to 5 stars', true, await page.locator('.nb-stars').evaluateAll(n => n.length > 0 && n.every(g => [...g.querySelectorAll('[data-stars]')].map(b => b.dataset.stars).join() === '1,2,3,4,5')))]);
    });
    await attempt('42-err-report-window-closed', 'ratings', 'Ratings and reports: report the November 30 order after its window closed (Tuesday 5:00 PM): report_window_closed (W6)', async () => {
      await page.locator('[data-action=report][data-order="ord-2026-11-30"]').click();
      await page.locator('dialog[data-dialog=report] [data-action=send-report]').waitFor();
      const o = (await read('orders.get', {id:'ord-2026-11-30'})).order, now = (await snap()).now;
      await refusal('42-err-report-window-closed', 'ratings', 'Report the November 30 order after its window: report_window_closed (W6)', 'report_window_closed', 'dialog[data-dialog=report] [data-alert]',
        () => page.locator('[data-action=send-report]').click(), [chk('The window closed before now (orders.get report_closes_at)', true, Date.parse(o.report_closes_at) <= Date.parse(now))]);
    });
    await attempt('43-err-rating-window-closed', 'ratings', 'Ratings and reports: change the rating of November 10’s Harvest grain bowl after its 14 days: rating_window_closed (W6)', async () => {
      const r = (await read('ratings.list')).ratings.find(x => x.line_id === 'ln-2026-11-10-1'), now = (await snap()).now;
      await refusal('43-err-rating-window-closed', 'ratings', 'Rate November 10’s bowl after its 14 days: rating_window_closed (W6)', 'rating_window_closed', '[data-alert="order-ord-2026-11-10"]',
        () => page.locator('.nb-stars[data-line="ln-2026-11-10-1"] [data-stars="3"]').click(), [chk('The window closed before now (ratings.list closes_at)', true, Date.parse(r.closes_at) <= Date.parse(now))]);
    });
    await attempt('44-err-menu-invalid-options', 'menu', 'Menu and dish: the bowl is open with the farro → quinoa swap when Grainwhistle drops that swap and the Roast chicken quinoa bowl from Thursday (menu.changed, 9:10 AM); the re-read shows invalid_options (W1)', async () => {
      await go('page=menu&day=' + THU + '&rst=rst-grainwhistle&dish=' + HARVEST);
      await page.locator('[data-option-input="' + SWAP + '"]').check(); await settle();
      const rev = (await snap()).data.dishes.find(d => d.dish_id === HARVEST).revisions.slice(-1)[0];
      await event('evt-err-01', '09:10', 'menu.changed', {restaurant_id:'rst-grainwhistle', effective_date:'2026-12-03',
        changes:[{kind:'remove', dish_id:'dsh-grainwhistle-02'}, {kind:'revise', dish_id:HARVEST, options:rev.options.filter(o => o.option_id !== SWAP)}]});
      await refusal('44-err-menu-invalid-options', 'menu', 'The swap kept in the route after the menu change: invalid_options (W1)', 'invalid_options', 'aside.nb-dishpanel[data-code]',
        async () => {await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await settle();}, async () => [chk('Route keeps the swap', SWAP, await hashArg('opts'))], 'aside.nb-dishpanel[data-code] h3');
    });
    await attempt('45-err-menu-dish-unavailable', 'menu', 'Menu and dish: the Roast chicken quinoa bowl, removed from Thursday by that change, shows Unavailable; Pick is refused with dish_unavailable (W2)', async () => {
      await click('aside.nb-dishpanel [data-action=close-dish]');
      const row = (await read('menu.get', {id:THU})).restaurants.find(r => r.restaurant_id === 'rst-grainwhistle').dishes.find(x => x.dish_id === 'dsh-grainwhistle-02');
      const marked = await page.locator('.nb-dish.unavailable[data-dish="dsh-grainwhistle-02"]').count();
      await click('[data-dish="dsh-grainwhistle-02"]');
      await refusal('45-err-menu-dish-unavailable', 'menu', 'Pick the unavailable bowl for Thursday: dish_unavailable (W2)', 'dish_unavailable', '[data-alert=pick]', pick,
        [chk('Unavailable in menu.get and marked on its card', [false, 1], [row.available, marked])]);
    });
    await attempt('46-err-menu-day-skipped', 'menu', 'Menu and dish: she skips Tuesday, December 8 from her phone (employee.acted, 9:15 AM); Pick for that day is refused with day_skipped (W2)', async () => {
      await event('evt-err-02', '09:15', 'employee.acted', {action:'skip', args:{id:TUE8}});
      await go('page=menu&day=' + TUE8 + '&rst=rst-curryvane');
      await click('[data-dish="dsh-curryvane-01"]');
      const d = dayOf(await snap(), TUE8);
      await refusal('46-err-menu-day-skipped', 'menu', 'Pick for the skipped December 8: day_skipped (W2)', 'day_skipped', '[data-alert=pick]', pick,
        [chk('Stored: December 8 skipped by employee', [true, 'employee'], [d.skipped, d.history[d.history.length - 1].by.actor])]);
    });
    await attempt('47-err-menu-over-budget', 'menu', 'Menu and dish: a policy from December 7 (company.policy_changed, 9:20 AM: $12.00 per lunch, no overage, December 10 closed); the $12.50 Falafel plate for Wednesday, December 9 is refused with over_budget (W2, W5)', async () => {
      await event('evt-err-03', '09:20', 'company.policy_changed', {policy_id:'pol-cap-01', effective_from:'2026-12-07', subsidy:{type:'per_meal', rules:[{amount_cents:1200}]},
        overage_allowed:false, closures:['2026-12-10', '2026-12-24', '2026-12-25', '2026-12-31']});
      await go('page=menu&day=day-2026-12-09&rst=rst-sumaccia');
      await click('[data-dish="dsh-sumaccia-01"]');
      const p = (await read('week.get', {week_start:'2026-12-07'})).policy;
      await refusal('47-err-menu-over-budget', 'menu', 'Pick the $12.50 Falafel plate under $12.00 per lunch and no overage: over_budget (W2, W5)', 'over_budget', '[data-alert=pick]', pick,
        [chk('Policy of that week (week.get): per lunch, $12.00, no overage', ['per_meal', 1200, false], [p.subsidy_type, p.amount_cents, p.overage_allowed])]);
    });
    await attempt('48-err-week-closed-day', 'week', 'Week: Thursday, December 10, a company closure from evt-err-03 and still before its cutoff, shows Office closed, muted, with no Skip, office selector, autopilot switch, Change or Confirm (company_closed cannot be sent) (W4)', async () => {
      await go('page=week&week=2026-12-07');
      const D10 = '[data-day="' + THU10 + '"]', w = (await read('week.get', {week_start:'2026-12-07'})).days.find(d => d.day_id === THU10);
      const controls = await page.locator(D10).evaluate(x => ['skip', 'unskip', 'move', 'autopilot', 'change', 'confirm'].filter(a => x.querySelector('[data-action=' + a + ']')));
      await step('48-err-week-closed-day', 'week', 'December 10 closed: Office closed shown, no day control', [
        chk('week.get: a closure before its cutoff', ['not_ordered', 'company_closed', false], [w.status, w.reason, w.locked]),
        chk('No skip, office, autopilot, change or confirm control on the card', [], controls),
        chk('Office closed and the closure note shown; the card muted', ['Office closed', 1, true], [await text(D10 + ' [data-status]'), await page.locator(D10 + ' [data-field=closure-note]').count(), /\bclosed\b/.test(await attr(D10, 'class'))])], D10);
    });
    await attempt('48b-err-menu-closed-day', 'menu', 'Menu and dish: the December 10 tab shows Office closed, and its menu reads Office closed \u2014 no lunch, with no dish or Pick (W4)', async () => {
      const before = await snap();
      await go('page=menu&day=' + THU10);
      const code = await codeIn('[data-view=menu] .nb-emptystate'), after = await snap();
      await step('48b-err-menu-closed-day', 'menu', 'December 10: Office closed \u2014 no lunch', [chk('Code on the page (data-code)', 'company_closed', code),
        chk('Office closed \u2014 no lunch shown; the day tab reads Office closed', ['Office closed \u2014 no lunch', 'Office closed'], [await text('[data-view=menu] .nb-emptystate h3'), await text('.nb-daytab[data-day="' + THU10 + '"] .nb-daytab-st')]),
        chk('No dish card and no Pick control', [0, 0], [await page.locator('[data-view=menu] [data-dish]').count(), await page.locator('[data-action=pick]').count()]),
        unchanged(before, after)], '[data-view=menu] .nb-emptystate');
    });
    await attempt('49-err-week-controls', 'week', 'Week of December 7: Confirm only on a suggestion (nothing_to_confirm cannot be sent), Unskip only on skipped days and Skip on the others (already_skipped, not_skipped cannot be sent), each office selector on the stored office (same_office cannot be sent) (W2-W4)', async () => {
      await go('page=week&week=2026-12-07');
      const w = await read('week.get', {week_start:'2026-12-07'}), s = await snap();
      const cards = await page.locator('article[data-day]').evaluateAll(n => n.map(x => {const sel = x.querySelector('select[data-action=move]');
        return {day:x.dataset.day, confirm:!!x.querySelector('[data-action=confirm]'), skip:!!x.querySelector('[data-action=skip]'), unskip:!!x.querySelector('[data-action=unskip]'), office:sel ? sel.value : null};}));
      const ids = f => cards.filter(f).map(x => x.day), status = f => w.days.filter(f).map(d => d.day_id);
      await step('49-err-week-controls', 'week', 'Controls offered only where the write accepts them', [
        chk('Confirm only on days with a suggestion (week.get)', status(d => d.status === 'suggested'), ids(x => x.confirm)),
        chk('Unskip only on skipped days, Skip on the others but the closure (week.get)', [status(d => d.status === 'skipped'), status(d => d.status !== 'skipped' && d.reason !== 'company_closed')], [ids(x => x.unskip), ids(x => x.skip)]),
        chk('Each office selector holds the stored office (snapshot), so it can only send the other one', cards.filter(x => x.office).map(x => dayOf(s, x.day).office_id), cards.filter(x => x.office).map(x => x.office))]);
    });
    await attempt('50-err-week-office-not-published', 'week', 'Week: Harbor’s week of December 14 is published, Millworks’ is not (schedule.published, 9:25 AM); moving Monday, December 14 to Millworks is refused with not_published (W2)', async () => {
      await event('evt-err-04', '09:25', 'schedule.published', {schedule_id:'sch-2026-12-14-harbor', office_id:'off-harbor', week_start:'2026-12-14',
        days:['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'].map((date, i) => ({date, restaurant_ids:i % 2 ? ['rst-sumaccia', 'rst-grainwhistle'] : ['rst-curryvane', 'rst-phonetta']}))});
      await go('page=week&week=2026-12-14');
      const sel = '[data-day="day-2026-12-14"] select[data-action=move]';
      await refusal('50-err-week-office-not-published', 'week', 'Move December 14 to Millworks, which has no menu that week: not_published (W2)', 'not_published', '[data-alert="day-2026-12-14"]',
        async () => {await page.locator(sel).selectOption('off-millworks'); await settle();}, async () => [chk('The selector shows the stored office again', 'off-harbor', await page.locator(sel).inputValue())]);
    });
    await attempt('51-err-week-payment-required', 'week', 'Week: the bank declines the $2.40 charge of November 13 (payment.declined, 9:30 AM); confirming Friday’s suggestion, which adds a personal charge, is refused with payment_required (W2, W5)', async () => {
      await event('evt-err-05', '09:30', 'payment.declined', {charge_id:'chg-2026-11-13', reason:'card_declined'});
      await go('page=week');
      const due = (await read('budget.get')).amount_due_cents, v = (await read('week.get')).days.find(d => d.day_id === FRI);
      await refusal('51-err-week-payment-required', 'week', 'Confirm Friday with $2.40 due: payment_required (W2, W5)', 'payment_required', '[data-alert="' + FRI + '"]', () => click('[data-day="' + FRI + '"] [data-action=confirm]'),
        [chk('Amount due (budget.get) and Friday’s personal charge if confirmed (week.get)', [240, 225], [due, v.projection && v.projection.personal_cents])]);
    });
    await attempt('52-err-report-already-reported', 'ratings', 'Ratings and reports: the courier delivers Wednesday’s order (12:41 PM) and she reports the vermicelli missing from her phone (employee.acted, 12:45 PM); reporting it again is refused with already_reported (W6)', async () => {
      await event('evt-err-06', '12:41', 'order.status', {order_id:'ord-2026-12-02', kind:'delivered'});
      await event('evt-err-07', '12:45', 'employee.acted', {action:'report', args:{id:'ord-2026-12-02', line_ids:['ln-2026-12-02-1'], kind:'missing', request:'credit'}});
      await go('page=ratings');
      const r = (await snap()).data.reports.slice(-1)[0];
      await page.locator('[data-action=report][data-order="ord-2026-12-02"]').click();
      await page.locator('dialog[data-dialog=report] [data-field=report-line]:checked').waitFor();
      await refusal('52-err-report-already-reported', 'ratings', 'Report the reported vermicelli again: already_reported (W6)', 'already_reported', 'dialog[data-dialog=report] [data-alert]',
        () => page.locator('[data-action=send-report]').click(), [chk('Stored: the line reported by employee', [['ln-2026-12-02-1'], 'employee'], [r.line_ids, r.by.actor])]);
    });
    await attempt('53-err-report-invalid-lines', 'ratings', 'Ratings and reports: report Tuesday’s order (window open until 5:00 PM today) with no dish ticked: invalid_lines (W6)', async () => {
      await page.locator('[data-action=report][data-order="ord-2026-12-01"]').click();
      await page.locator('dialog[data-dialog=report] [data-field=report-line]').uncheck();
      await refusal('53-err-report-invalid-lines', 'ratings', 'Send a report with no dish chosen: invalid_lines (W6)', 'invalid_lines', 'dialog[data-dialog=report] [data-alert]', () => page.locator('[data-action=send-report]').click());
    });
  } finally {
    if (browser) await browser.close().catch(() => {});
    for (const c of [infra, agent]) if (c) await c.close().catch(() => {});
    if (host) await host.close().catch(() => {});
    copy.cleanup();
  }
  for (const p of problems) console.log('PROBLEM ' + p.kind + ' after ' + p.after + ': ' + p.text.replace(/https?:\/\/[^/\s'"]+/g, '<host>'));
  const passed = steps.every(s => s.passed) && !problems.length;
  // A partial run keeps only the screenshots of the steps that passed.
  if (passed || process.env.CAPTURE_PARTIAL === '1') {
    fs.mkdirSync(outDir, {recursive:true});
    for (const f of fs.readdirSync(outDir)) if (f.endsWith('.png')) fs.unlinkSync(path.join(outDir, f));
    const kept = new Set(steps.filter(s => s.passed).map(s => s.id + '.png'));
    for (const f of fs.readdirSync(staging)) if (passed || kept.has(f)) fs.copyFileSync(path.join(staging, f), path.join(outDir, f));
    const report = {node:process.version, playwright:require('playwright/package.json').version, chromium:browserVersion, viewport:'1280x900', browser_zone:'America/Los_Angeles',
      seed:'fixtures/minimal.json', passed, steps_passed:steps.filter(s => s.passed).length, steps:steps.length, checks:steps.reduce((n, s) => n + (s.checks || []).length, 0),
      problems:problems.map(p => ({...p, text:p.text.replace(/https?:\/\/[^/\s'"]+/g, '<host>')})), sequence:steps};
    fs.writeFileSync(path.join(path.dirname(outDir), 'gui-sequences.json'), JSON.stringify(report, null, 1) + '\n');
  }
  fs.rmSync(staging, {recursive:true, force:true});
  console.log(steps.filter(s => s.passed).length + ' of ' + steps.length + ' steps passed' + (problems.length ? ', ' + problems.length + ' page problems' : '') +
    (passed ? '; screenshots written' : process.env.CAPTURE_PARTIAL === '1' ? '; screenshots written (partial)' : '; screenshots not replaced'));
  if (!passed) process.exitCode = 1;
}
run().catch(e => {console.error(e); process.exit(1);});
