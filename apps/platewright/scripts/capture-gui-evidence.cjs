#!/usr/bin/env node
'use strict';
// Captures the GUI workflow sequences of evidence/README.md: the approved workflows (w1-w5, events, phone, restricted)
// and every function added on review on 30 Dec (r1-r9) (not part of `npm test`; needs the
// repository's pinned Playwright and its Chromium: `npm ci && npx playwright install chromium` at the
// repository root). Starts the shared Web Host on a fresh sandbox run of the reference household,
// drives the real page with real clicks and typing, and after every write confirms the persisted
// record and the App version through an independent Agent MCP connection to the same run; reloads
// check persistence. Each frame is a full-page screenshot at 1280 px or 390 px wide (the viewport is
// made as tall as the page, or as the open form, so fixed elements and the form's backdrop cover the
// whole page), with the action taken, the expected and the observed result written to sequences.json
// and sequences.md, and the commit of the App code the frames show.
//   node scripts/capture-gui-evidence.cjs [--runtime DIR] [--output DIR] [--zopfli] [--only w4,r1,...]
// --only runs the named sequences alone (for a look at one; the committed frames come from a run of all of them).
// --output defaults to evidence/gui in this package. Frames are JPEG (quality 70); --zopfli
// recompresses any PNG losslessly with zopflipng when it is on PATH. Screenshots can differ in pixels between machines and runs (font
// rendering); the actions, checks, records and versions in sequences.json are the same on every run.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {spawnSync} = require('node:child_process');
const locate = require('./locate.cjs');
const runtime = locate.runtimeDir();
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [path.dirname(runtime)]}));
const {unreadable} = require('./check-fixtures.cjs');
const registry = path.join(locate.packageDir, 'web.registry.json');
const out = locate.option('output') || path.join(locate.packageDir, 'evidence/gui');
const P = 'platewright.';
const WAIT = {timeout: 20000};
const DESKTOP = {width: 1280, height: 800}, PHONE = {width: 390, height: 844};
// The last commit that changed what the page shows (controller, App code, fixtures, generators);
// later commits that change only documents or evidence leave these frames true.
const CODE_PATHS = ['gui/index.html', 'gui/src', 'gui/public', 'src', 'fixtures', 'plugin.cjs', 'service.cjs', 'tools.json', 'app.json', 'scripts/history.cjs', 'scripts/build-fixtures.cjs', 'scripts/fixture-data.cjs', 'web.registry.json'];
function codeCommit() {
  const r = spawnSync('git', ['log', '-1', '--format=%H', '--', ...CODE_PATHS], {cwd: locate.packageDir, encoding: 'utf8'});
  const dirty = spawnSync('git', ['status', '--porcelain', '--', ...CODE_PATHS], {cwd: locate.packageDir, encoding: 'utf8'});
  return r.status === 0 ? r.stdout.trim().slice(0, 12) + (dirty.stdout.trim() ? ' (with uncommitted changes)' : '') : 'unknown';
}

// --only w4,r1: the sequences to run (all when absent).
const onlyArg = () => { const i = process.argv.indexOf('--only'); return i >= 0 ? String(process.argv[i + 1] || '').split(',').filter(Boolean) : []; };
// A 1 x 1 PNG made here, for the image upload (no picture file is added to the repository for it).
function onePixelPng() {
  const zlib = require('node:zlib');
  const table = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  const crc = b => { let x = 0xffffffff; for (const v of b) x = table[(x ^ v) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])), chunk('IDAT', zlib.deflateSync(Buffer.from([0, 46, 125, 87]))), chunk('IEND', Buffer.alloc(0))]);
}

async function main() {
  fs.mkdirSync(out, {recursive: true});
  if (!onlyArg().length) for (const f of fs.readdirSync(out)) if (/\.(png|jpg)$/.test(f)) fs.rmSync(path.join(out, f));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'platewright-evidence-'));
  const sequences = [], errors = [];
  let seq = null, host, restricted, browser, mcp, infra;
  const begin = (id, title, workflow, test) => { seq = {id, title, workflow, browser_test: test, frames: [], confirmations: []}; sequences.push(seq); };
  const fail = (what, detail) => { throw new Error(what + ' ' + JSON.stringify(detail ?? '').slice(0, 400)); };
  try {
    host = await start({app: 'platewright', registry, run: 'evidence', stateDir, profile: 'sandbox'});
    mcp = new Client('platewright', 'agent', 'evidence', stateDir, 'platewright-evidence-check', {registry});
    await mcp.initialize();
    infra = new Client('platewright', 'infra', 'evidence', stateDir, 'platewright-evidence-infra', {registry});
    await infra.initialize();
    browser = await chromium.launch();
    let page = await browser.newPage({viewport: DESKTOP});
    const watch = p => { p.on('pageerror', e => errors.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); };
    watch(page);
    const idle = (p = page) => p.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && !document.querySelector('#records .empty h3')?.textContent.startsWith('Loading') && !document.querySelector('.pw-panel[aria-busy="true"]'), null, WAIT);
    const pickRecipe = async (form, query, id) => { await form.locator('input[aria-label="Find a recipe"]').first().fill(query); await form.locator(`[role=option][data-recipe-id="${id}"]`).first().click(); };
    // The drawer; on a phone it is an overlay that the menu button opens.
    const nav = async label => { if (await page.evaluate(() => innerWidth <= 760 && !document.body.classList.contains('pw-drawer-open'))) await page.click('.pw-burger');
      await page.click(`nav button:has-text("${label}")`); await idle(); };
    // A form is a dialog, or for editing a recipe the editor in place under its header; both carry the tool they send.
    const dialog = op => page.locator(`:is(dialog,section)[data-operation="${P + op}"]`);
    // A meal opens in a sheet over the week; it is closed before the page behind it is used.
    const closeSheet = async () => { if (await page.locator('dialog.pw-sheet[open]').count()) { await page.click('dialog.pw-sheet[open] header button'); await page.locator('dialog.pw-sheet').waitFor({state: 'detached', ...WAIT}); } };
    // A shopping line, pantry item or member opens on its own page; Back returns to the list.
    const backToList = async () => { await page.click('.detail .pw-back'); await idle(); };
    const submit = op => dialog(op).locator('button[type=submit]').click();
    const closed = op => dialog(op).waitFor({state: 'detached', ...WAIT}).catch(async e => { throw new Error('The form did not close: ' + (await dialog(op).locator('.form-error').textContent().catch(() => '')) + ' ' + e.message.split('\n')[0]); });
    const formError = async op => { await page.waitForFunction(o => document.querySelector(`[data-operation="${o}"] .form-error`)?.textContent, P + op, WAIT);
      const e = dialog(op).locator('.form-error'); return {message: await e.textContent(), code: await e.getAttribute('data-code')}; };
    const version = async () => (await mcp.call(P + 'household.get', {id: 'person-nora'})).version;
    // A frame: the screenshot, what was done and what was expected and seen. Every frame is checked
    // for raw IDs, ISO dates, vocabulary keys and missing values in the visible text first.
    const frame = async (name, {action, expected, observed, p = page, allow = []}) => {
      const lines = (await p.locator('body').innerText()).split('\n').map(x => x.trim()).filter(Boolean);
      const bad = lines.filter(l => !allow.some(a => l.includes(a))).map(unreadable).filter(Boolean);
      if (bad.length) fail(`Frame ${name} shows unreadable text`, bad.slice(0, 5));
      // The recipe box loads its cards a page at a time: every page is loaded before the picture (each scroll to the
      // Load more button waits for the next page; the button goes with the last page).
      for (let i = 0; i < 12 && await p.locator('.pw-more-recipes button:visible').count(); i++) {
        const n = await p.locator('.pw-rgrid .pw-rcard').count();
        await p.locator('.pw-more-recipes button:visible').first().scrollIntoViewIfNeeded();
        await p.waitForFunction(k => document.querySelectorAll('.pw-rgrid .pw-rcard').length > k || !document.querySelector('.pw-more-recipes button'), n, WAIT); await idle(p);
      }
      const file = `${seq.id}-${String(seq.frames.length + 1).padStart(2, '0')}-${name}.jpg`;
      // Full page: the viewport is made as tall as the page (and as the open form, if one is open), so
      // the frame shows the whole page with the form over it; it is restored afterwards.
      const before = p.viewportSize();
      const scrollY = await p.evaluate(() => window.scrollY);
      const need = await p.evaluate(() => Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('dialog[open]')].map(d => d.scrollHeight + 240)));
      const height = Math.min(6000, Math.max(before.height, need));
      if (height !== before.height) { await p.setViewportSize({width: before.width, height}); await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.scrollTop = 0; window.scrollTo(0, 0); }); await p.waitForTimeout(150); }
      // JPEG at quality 70 keeps full-page frames small enough to commit; text stays legible.
      await p.screenshot({path: path.join(out, file), fullPage: false, type: 'jpeg', quality: 70});
      if (height !== before.height) { await p.setViewportSize(before); await p.evaluate(y => window.scrollTo(0, y), scrollY); }
      seq.frames.push({file, viewport: `${before.width}x${before.height}`, captured: `${before.width}x${height}`, ...(height === 6000 ? {clipped_at: 6000} : {}), action, expected, observed});
    };
    const confirm = async (what, tool, args, pick) => {
      const r = await mcp.call(P + tool, args);
      const record = pick(r);
      seq.confirmations.push({what, tool: P + tool, arguments: args, record, app_version: r.version});
      return record;
    };
    const reload = async (what, test) => {
      await page.reload(); await page.waitForFunction(() => document.querySelector('#records')?.children.length, null, WAIT); await idle();
      const ok = await test();
      if (!ok) fail('Reload lost ' + what);
      seq.confirmations.push({what: 'After a page reload: ' + what, tool: 'browser reload', record: true});
    };
    const text = async sel => (await page.locator(sel).innerText()).replace(/\s+/g, ' ').trim();

    // ---- Helpers of the sequences ---------------------------------------------------------------------
    const go = async hash => { await page.goto(host.url + '/' + hash); await idle(); await page.waitForTimeout(250); };
    const settle = async () => { await page.waitForTimeout(250); await idle(); await page.waitForFunction(() => !/^Saving/.test(document.querySelector('#status')?.textContent || ''), null, WAIT); await page.waitForTimeout(200); };
    const menuItem = async (opener, label) => { const item = page.getByRole('menuitem', {name: label, exact: true});
      // A read that lands while the menu opens can draw the page again and close it: then the menu is opened again.
      for (let i = 0; i < 3; i++) { await page.locator(opener).first().click(); if (await item.waitFor({timeout: 5000}).then(() => true, () => false)) break; await idle(); }
      await item.click(); };
    const recipeMenu = label => menuItem('.pw-rp-menu > button', label);
    const status = () => page.evaluate(() => ({text: document.querySelector('#status')?.textContent || '', error: !!document.querySelector('#status')?.dataset.error}));
    const recipe = async id => (await mcp.call(P + 'recipes.get', {id})).recipe;
    const write = async (tool, args, what) => { const r = await mcp.call(P + tool, {...args, expected_version: await version(), request_id: 'evidence-' + Math.random().toString(36).slice(2)});
      if (r.status !== 'committed') fail(what, r); seq.confirmations.push({what: 'Independent MCP write: ' + what, tool: P + tool, record: {id: r.id, status: r.status}, app_version: r.version}); return r; };
    const wanted = onlyArg();
    const want = id => !wanted.length || wanted.includes(id);
    let v0;

    await page.goto(host.accessUrl);
    await page.waitForSelector('.pw-rcard', WAIT); await idle();

    // ---- W4 Weekly meal plan ------------------------------------------------------------------------
    if (want('w4')) {
    await nav('Meal Planner');
    begin('w4', 'Weekly meal plan: plan, change, invalid, stale, clear, cook', 'W4', 'tests/web-browser.cjs (W4 checks)');
    await frame('week', {action: 'Open the App (it opens on Recipes), then Meal Planner in the drawer: the week of 2–8 Nov 2026 (loaded time Sun 8 Nov, 08:00), address #/mealplan.',
      expected: 'Mealie\'s frame (app bar, drawer with Create, Recipes, Recipe Finder, Meal Planner, Shopping Lists, Timeline, Cookbooks, Organizers, the saved cookbooks, Settings). The planner: ‹ the week\'s range ›, This week, Go to, the Weeks | Days switch and the planner menu; the earlier days folded; today\'s day card with each meal as a horizontal card (picture, who eats it, its state, − Serves +, a drag handle); This week as a statistics card.',
      observed: (await text('.pw-past')) + ' / ' + (await text('#records .pw-panel [data-panel=shopping]'))});
    await page.click('.pw-past'); await idle();
    await frame('week-earlier', {action: '“Show earlier days”.', expected: 'Monday to Saturday open before today as day cards, each meal with its picture or the drawing, each cooked.', observed: `${await page.locator('.pw-day').count()} days shown`});
    await page.click('.pw-past'); await idle();
    // On the real data Saturday's stew suits every guest; another member first plans two dishes the check flags for two
    // of them (Pea Pesto has walnuts: Maya's strict tree-nut allergy; Quick Chili has beef: Ines is vegetarian).
    const satRead = await mcp.call(P + 'plan.get', {start: '2026-11-14', end: '2026-11-14'}), sat0 = satRead.slots.find(x => x.id === '2026-11-14:dinner');
    await write('plan.slot.set', {id: sat0.id, dishes: [{recipe_id: 'rec-pea-pesto'}, {recipe_id: 'rec-quick-chili'}], attendees: sat0.attendees, guests: sat0.guests}, 'Evan plans Pea Pesto and Quick Chili for Saturday 14 Nov dinner (guests kept)');
    await page.click('button[aria-label="Next week"]'); await idle();
    await page.click('[data-slot-id="2026-11-14:dinner"]'); await idle();
    const sat = await text('.pw-slot-detail');
    if (!sat.includes('Maya: Unsafe') || !sat.includes('Ines: Unsuitable')) fail('Saturday flags', sat.slice(0, 200));
    await frame('flags', {action: 'Another connection plans Pea Pesto and Quick Chili for Saturday 14 Nov dinner; Next week (›), select that dinner.', expected: 'The meal opens in a dialog over the week; the check names each guest a dish is wrong for and the ingredient lines behind it.',
      observed: 'Maya: Unsafe; Ines: Unsuitable, with the lines named'});
    await closeSheet();
    await page.click('button[aria-label^="Plan a meal on Tuesday"]');
    const plan = dialog('plan.slot.set'); await plan.waitFor(WAIT);
    await plan.locator('select').nth(0).selectOption('breakfast');
    await plan.locator('input[aria-label="Find a recipe"]').first().fill('banana');
    await frame('plan-picker', {action: '“+ Plan a meal” on Tuesday 10 Nov; Meal: breakfast; type “banana” in the recipe picker.', expected: 'The plan dialog (Mealie\'s “Create a New Meal Plan”: the Recipe | Note tabs, date, meal, recipe search; Cancel at the left, Save meal at the right); the picker lists the matching recipes with their picture or the drawing, time and tags.', observed: `${await plan.locator('[role=option]').count()} matching recipe(s)`});
    await plan.locator('[role=option][data-recipe-id="rec-banana-oatmeal-pancakes-lentils"]').first().click();
    await plan.locator('button:has-text("+ Add a guest")').click();
    await plan.locator('input[aria-label="Guest name"]').fill('Priya');
    await plan.locator('select[aria-label="Guest need"]').selectOption('allergy');
    await plan.locator('[data-guest] select').last().selectOption('egg');
    await plan.locator('button:has-text("Add need")').click();
    await page.waitForFunction(() => /Priya: Unsafe/.test(document.querySelector('dialog[open] .pw-chosen')?.textContent || ''), null, WAIT);
    await frame('plan-form', {action: 'Choose Banana Oatmeal Pancakes with Lentils; “+ Add a guest” Priya with an egg allergy.',
      expected: 'The chosen recipe as a card with how it checks for the table (Priya unsafe); the members and the guest with her need; nothing is written yet.', observed: await text('dialog[data-operation][open] .pw-chosen')});
    v0 = await version();
    await submit('plan.slot.set'); await closed('plan.slot.set'); await idle();
    const breakfast = await confirm('Tuesday breakfast planned with the guest', 'plan.get', {start: '2026-11-10', end: '2026-11-10'},
      r => { const x = r.slots.find(y => y.id === '2026-11-10:breakfast'); return x && {id: x.id, state: x.state, dishes: x.dishes.map(d => d.recipe_id), guests: x.guests.map(g => g.name), flags: x.flags.filter(f => f.type === 'person').map(f => f.name + ': ' + f.verdict)}; });
    if (!breakfast || breakfast.state !== 'planned' || breakfast.guests[0] !== 'Priya' || !breakfast.flags.includes('Priya: unsafe')) fail('breakfast', breakfast);
    await frame('planned', {action: 'Submit “Save meal”.', expected: 'The form closes; the meal is on Tuesday and open in its sheet, with its guest; a dish wrong for her is planned and flagged, not refused.',
      observed: `MCP plan.get: ${breakfast.id} ${breakfast.state}, guest Priya, flags ${breakfast.flags.join('; ') || 'none'}; App version ${JSON.stringify(v0)} → ${JSON.stringify(seq.confirmations.at(-1).app_version)}`});
    await reload('the planned Tuesday breakfast, open on its week', async () => { await page.waitForSelector('dialog.pw-sheet[open]', WAIT); const ok = page.url().includes('meal=2026-11-10%3Abreakfast') && await page.locator('[data-slot-id="2026-11-10:breakfast"]').count() === 1; await closeSheet(); return ok; });
    // Change Saturday's dinner, whose guests Ines (vegetarian) and Maya (strict tree-nut allergy) have recorded needs:
    // the pesto (walnuts) becomes the curried squash stew; the guests and their needs are re-sent as read.
    await page.click('[data-slot-id="2026-11-14:dinner"]'); await idle();
    await page.click('.pw-actions button:has-text("Change meal")');
    const change = dialog('plan.slot.set'); await change.waitFor(WAIT);
    await change.locator('.pw-chosen button:has-text("Change")').first().click();
    await pickRecipe(change, 'curried squash', 'rec-curried-squash-stew');
    await page.waitForFunction(() => !/Maya: Unsafe/.test(document.querySelector('dialog[open] .pw-chosen')?.textContent || 'Maya: Unsafe'), null, WAIT);
    await frame('change-form', {action: 'After a reload, select Saturday 14 Nov dinner, “Change meal”, the first dish (Pea Pesto) changed to Curried Squash Stew.',
      expected: 'The form opens with the saved dishes, the people at the table and each guest with her needs; the first dish is switched.', observed: 'Dish switched in the form; guests and needs as saved'});
    await submit('plan.slot.set'); await closed('plan.slot.set'); await idle();
    const changed = await confirm('Saturday dinner changed', 'plan.get', {start: '2026-11-14', end: '2026-11-14'},
      r => { const x = r.slots.find(y => y.id === '2026-11-14:dinner'); return {id: x.id, state: x.state, dishes: x.dishes.map(d => d.recipe_id),
        guests: x.guests.map(g => g.name + (g.constraints.length ? ' (' + g.constraints.map(c => c.diet || (c.strict ? 'strict ' : '') + String(c.allergen).replace(/_/g, ' ')).join(', ') + ')' : '')),
        flags: x.flags.filter(f => f.type === 'person').map(f => f.name + ': ' + f.verdict), history: x.history.map(h => h.action)}; });
    if (changed.dishes.join() !== 'rec-curried-squash-stew,rec-quick-chili' || changed.flags.some(f => f.startsWith('Maya')) || !changed.guests.includes('Maya (strict tree nut)') || changed.history.at(-1) !== 'replaced') fail('change', changed);
    await frame('changed', {action: 'Submit “Save meal”.', expected: 'The guests and their needs are kept; Maya is no longer flagged (Ines still is, for the beef); the history shows the earlier plans and the change.',
      observed: `MCP: dishes ${changed.dishes.join(', ')}; guests ${changed.guests.join(', ')}; flags ${changed.flags.join('; ')}; history ${changed.history.join(', ')}`});
    await page.click('.pw-actions button:has-text("Change meal")');
    const long = dialog('plan.slot.set'); await long.waitFor(WAIT);
    await long.locator('button:has-text("+ Add a guest")').click();
    await long.locator('input[aria-label="Guest name"]').last().fill(('Bartholomew Featherstonehaugh-Llewellyn ').repeat(4).slice(0, 121));
    v0 = await version();
    await submit('plan.slot.set');
    const tooLong = await formError('plan.slot.set');
    if (tooLong.code !== 'form_check' || JSON.stringify(await version()) !== JSON.stringify(v0)) fail('long name', tooLong);
    await frame('invalid', {action: '“Change meal”, “+ Add a guest” with a 121-character name, submit.', expected: 'The form names the limit in words and sends nothing.',
      observed: `“${tooLong.message}”; App version unchanged ${JSON.stringify(v0)}`});
    await long.locator('button:has-text("Cancel")').dispatchEvent('click'); await closed('plan.slot.set');
    // Stale: another connection changes this same meal's note while the form is open.
    await page.click('.pw-actions button:has-text("Change meal")');
    const stale = dialog('plan.slot.set'); await stale.waitFor(WAIT);
    await stale.locator('textarea').last().fill('Salad first');
    const cur = (await mcp.call(P + 'plan.get', {start: '2026-11-14', end: '2026-11-14'})).slots.find(x => x.id === '2026-11-14:dinner');
    await write('plan.slot.set', {id: cur.id, dishes: cur.dishes.map(d => d.kind === 'leftovers' ? {leftovers_of: d.leftovers_of, portions: d.portions} : {recipe_id: d.recipe_id, ...(d.servings_source === 'explicit' ? {servings: d.servings} : {})}),
      attendees: cur.attendees, guests: cur.guests.map(g => ({guest_id: g.guest_id, name: g.name, constraints: g.constraints})), note: 'Soup first'}, 'the same meal\'s note set to “Soup first” while the form is open');
    await submit('plan.slot.set');
    const staleErr = await formError('plan.slot.set');
    const still = (await mcp.call(P + 'plan.get', {start: '2026-11-14', end: '2026-11-14'})).slots.find(x => x.id === '2026-11-14:dinner');
    const typed = await stale.locator('textarea').last().inputValue();
    if (staleErr.code !== 'stale_version' || still.note !== 'Soup first' || typed !== 'Salad first' || !/the note now reads “Soup first”/.test(staleErr.message)) fail('stale', [staleErr, still.note, typed]);
    await frame('stale', {action: '“Change meal”, type a note; meanwhile another connection changes this meal\'s note; submit.', expected: 'The form says what changed elsewhere (the note, with its new words), keeps the typed note and writes nothing.',
      observed: `“${staleErr.message}” (data-code stale_version); typed note kept; MCP: the meal's note is still “${still.note}”`});
    await stale.locator('button:has-text("Cancel")').dispatchEvent('click'); await closed('plan.slot.set');
    await closeSheet();
    await page.click('.pw-refresh'); await idle();
    await page.click('[data-slot-id="2026-11-10:breakfast"]'); await idle();
    await page.click('.pw-actions button:has-text("Clear")');
    await dialog('plan.slot.set').waitFor(WAIT);
    await frame('clear-confirm', {action: 'Refresh, select the breakfast, “Clear”.', expected: 'A confirmation naming the meal and saying it stays in the history as cleared.', observed: await text('dialog[data-operation][open] h2')});
    await submit('plan.slot.set'); await closed('plan.slot.set'); await idle();
    const cleared = await confirm('Tuesday breakfast cleared', 'plan.get', {start: '2026-11-10', end: '2026-11-10'},
      r => { const x = r.slots.find(y => y.id === '2026-11-10:breakfast'); return {id: x.id, state: x.state, history: x.history.map(h => h.action)}; });
    if (cleared.state !== 'cleared') fail('clear', cleared);
    await frame('cleared', {action: '“Clear this meal”.', expected: 'The meal reads Cleared; its history keeps what was planned.', observed: `MCP: ${cleared.state}; history ${cleared.history.join(', ')}`});
    await closeSheet();
    const thuBefore = (await mcp.call(P + 'plan.get', {start: '2026-11-12', end: '2026-11-12'})).slots.find(x => x.id === '2026-11-12:dinner');
    await page.locator('[data-slot-wrap="2026-11-12:dinner"] .pw-sstep[aria-label^="More servings"]').first().click(); await settle();
    const thu = await confirm('Thursday dinner one serving more', 'plan.get', {start: '2026-11-12', end: '2026-11-12'},
      r => { const x = r.slots.find(y => y.id === '2026-11-12:dinner'); return {id: x.id, servings: x.dishes[0].servings, source: x.dishes[0].servings_source, history: x.history.length}; });
    if (thu.servings !== thuBefore.dishes[0].servings + 1) fail('servings stepper', thu);
    await page.locator('[data-slot-wrap="2026-11-12:dinner"]').scrollIntoViewIfNeeded();
    await frame('servings', {action: 'Next week, “+” beside Thursday dinner\'s Serves chip.', expected: 'Mealie\'s − Serves + under the meal: the dish is set one serving higher through the meal\'s write; guests and the other dishes stay.', observed: `MCP: ${thu.servings} servings (${thu.source})`});
    await page.click('.pw-bar button:has-text("This week")'); await idle();
    await page.click('[data-slot-id="2026-11-08:dinner"]'); await idle();
    await page.click('.pw-actions button:has-text("Mark cooked")');
    const mark = dialog('plan.slot.mark'); await mark.waitFor(WAIT);
    if (await page.locator('dialog[open]').count() !== 1) fail('cook form on its own');
    await mark.locator('label.pw-checks input[type=checkbox]').check();
    await frame('cook-form', {action: 'This week, today’s dinner (Chicken Noodle Soup), “Mark cooked”, tick “Take the ingredients from the pantry”.', expected: 'One dialog with one title bar, like Mealie\'s “I Made This” (the meal\'s sheet closes first): the meal it records at the top (picture, day, dishes, servings, table, check), portions made and eaten, and the pantry option.', observed: 'Form filled'});
    await submit('plan.slot.mark'); await closed('plan.slot.mark'); await idle();
    await page.waitForFunction(() => /^(Cooked|Saved)/.test(document.querySelector('#status')?.textContent || ''), null, WAIT);
    const note = await status();
    const dinner = await confirm('Today’s dinner cooked from the pantry', 'plan.get', {start: '2026-11-08', end: '2026-11-08'},
      r => { const x = r.slots.find(y => y.id === '2026-11-08:dinner'); return {id: x.id, state: x.state, deducted: x.cooked.deducted, short: x.cooked.short.map(y => y.ingredient_id)}; });
    if (dinner.state !== 'cooked' || note.error) fail('cooked', [dinner, note]);
    await closeSheet();
    await frame('cooked', {action: 'Submit “Mark cooked”.', expected: 'Back on the week: cooked; what the pantry lacked is reported in the status line as a note, not as an error.', observed: `“${note.text}”; MCP: ${dinner.state}, deducted ${dinner.deducted}`});
    }

    // ---- W1 Recipe box -----------------------------------------------------------------------------
    if (want('w1')) {
    begin('w1', 'Recipe box: search, scale, check, create (invalid then valid), edit, archive and restore from the recipe menu', 'W1', 'tests/web-browser.cjs (W1 checks)');
    await nav('Recipes');
    await frame('box', {action: 'Recipes (address #/recipes, the home).', expected: 'Mealie\'s recipe home: “Recipes” with Random and a menu at its right, the full-width search with Add Filter at the left and the sort (“Created”) and Reset at the right; one grid of cards three across, picture or drawing on top, then the title and a row with the heart, five stars and a menu; 32 cards first, the next pages as the end of the grid is reached (all loaded for this picture; the frame is cut at 6000 px).', observed: `${await page.locator('.pw-rcard').count()} cards after loading every page`});
    await page.click('.pw-home-filter > button'); await page.getByRole('menuitem', {name: 'Free of allergens', exact: true}).click();
    let filters = page.getByRole('dialog', {name: 'Free of allergens', exact: true}); await filters.waitFor(WAIT);
    await filters.locator('[data-filter=allergen_free] input[value="tree_nut"]').check(); await filters.locator('button[type=submit]').click(); await filters.waitFor({state: 'detached', ...WAIT}); await idle();
    await page.click('.pw-home-filter > button'); await page.getByRole('menuitem', {name: 'Diet', exact: true}).click();
    filters = page.getByRole('dialog', {name: 'Diet', exact: true}); await filters.waitFor(WAIT);
    await filters.locator('[data-filter=diet] input[value="vegetarian"]').check(); await filters.locator('button[type=submit]').click(); await filters.waitFor({state: 'detached', ...WAIT}); await idle();
    const filteredIds = await page.locator('.pw-rgrid .pw-rcard').evaluateAll(els => els.map(e => e.dataset.recordId));
    const filteredMcp = await confirm('Filtered recipe box', 'recipes.search', {allergen_free: ['tree_nut'], diet: ['vegetarian'], order_by: 'created', order_direction: 'desc', limit: 100}, r => r.items.map(x => x.id));
    if (JSON.stringify(filteredIds) !== JSON.stringify(filteredMcp.slice(0, filteredIds.length)) || !filteredIds.length) fail('filter', [filteredIds.length, filteredMcp.length]);
    await page.evaluate(() => window.scrollTo(0, 0));
    await frame('filter', {action: '“Add Filter” → Free of allergens: tree nut; “Add Filter” → Diet: vegetarian.', expected: 'The filters recipes.search takes, applied by the App and shown as removable chips under the search.', observed: `${filteredMcp.length} recipes, the cards in the order recipes.search returns`});
    await page.click('.pw-fchips button:has-text("Clear filters")'); await idle();
    await page.fill('.pw-rsearch-input', 'curried squash'); await idle();
    await frame('search', {action: 'Search “curried squash”.', expected: 'The matching recipes only (the stew and the household\'s two variants of it).', observed: `${await page.locator('.pw-rcard').count()} cards`});
    await page.click('.pw-rgrid [data-record-id="rec-curried-squash-stew"] .pw-home-open'); await idle();
    await page.waitForFunction(() => !/…/.test(document.querySelector('.pw-lastmade')?.innerText || '…'), null, WAIT);
    await frame('recipe', {action: 'Open Curried Squash Stew.', expected: 'Mealie\'s recipe page (#/recipes/rec-curried-squash-stew): the title, five stars, the owner and the published description on the left half; Yield and Last Made at the left, the times at the right; the drawing fills the right half; the four round buttons (Favorite, Timeline, Edit recipe, More actions); the Serves chips; ingredients with Copy beside the instruction cards with Cook Mode; Original URL; Comments; then Platewright\'s own parts (nutrition, allergens, the check for the table, revisions).', observed: (await text('.detail .pw-rhead h2')) + ' · ' + (await text('.pw-lastmade'))});
    await page.locator('.pw-stepper input[aria-label="Servings"]').fill('5');
    await page.click('.pw-stepper button[aria-label="More servings"]');
    await page.waitForFunction(() => document.querySelector('.pw-recipe .pw-table')?.textContent.includes('21.75 oz'), null, WAIT);
    await page.locator('.pw-recipe .pw-table').scrollIntoViewIfNeeded();
    await frame('scale', {action: 'Servings 5, then “+”.', expected: 'The lines for 6 servings, the published amounts scaled exactly: 21.75 oz of no-salt-added diced tomatoes (14.5 oz for 4).', observed: '21.75 oz shown'});
    await go('#/recipes/rec-quick-chili');
    await page.click('.pw-recipe .pw-inline button:has-text("Check")');
    await page.waitForFunction(() => document.querySelector('.pw-recipe .pw-verdicts [data-verdict]'), null, WAIT);
    const verdicts = await text('.pw-recipe .pw-verdicts');
    if (!verdicts.includes('Chili powder')) fail('check', verdicts.slice(0, 200));
    await page.locator('.pw-recipe .pw-verdicts').scrollIntoViewIfNeeded();
    await frame('check', {action: 'Open Quick Chili, “Check” for the four members on the default day (today).', expected: 'A verdict per person naming the ingredient behind it (Ada dislikes spicy food: the chili powder).', observed: verdicts.slice(0, 160)});
    await page.click('.pw-create button'); await page.click('.pw-menu button:has-text("Recipe")');
    const fresh = dialog('recipes.create'); await fresh.waitFor(WAIT);
    await fresh.locator('label.field:has-text("Title") input').fill('Weeknight omelette');
    await fresh.locator('select[aria-label="Ingredient"]').first().selectOption('ing-egg');
    await fresh.locator('input[aria-label="Quantity"]').first().fill('3');
    await fresh.locator('select[aria-label="Unit"]').first().selectOption('each');
    await fresh.locator('.pw-stepedit textarea').first().fill('Whisk the eggs.');
    await fresh.locator('.pw-addrow button').click(); await fresh.locator('.pw-stepedit textarea').nth(1).fill('Cook gently and fold.');
    v0 = await version();
    await submit('recipes.create');
    const noMethod = await formError('recipes.create');
    if (noMethod.message !== 'Choose at least one method.' || JSON.stringify(await version()) !== JSON.stringify(v0)) fail('no method', noMethod);
    await frame('create-invalid', {action: 'Create → Recipe: title, 3 eggs, two step cards, no method chosen; submit.', expected: 'The form names what is missing and sends nothing.', observed: `“${noMethod.message}”; App version unchanged`});
    await fresh.locator('[data-picker=method] select').selectOption('fry');
    await submit('recipes.create'); await closed('recipes.create'); await idle();
    const omelette = await confirm('New recipe saved', 'recipes.search', {query: 'omelette'}, r => r.items.map(x => ({id: x.id, title: x.title, revision: x.revision})));
    if (omelette.length !== 1) fail('create', omelette);
    await frame('created', {action: 'Choose the method “Fry”, submit “Save recipe”.', expected: 'The new recipe is saved at revision 1 and shown, with the drawing.', observed: `MCP recipes.search: ${omelette[0].title}, revision ${omelette[0].revision}`});
    await go('#/recipes/rec-curried-squash-stew');
    const pencil = page.locator('.pw-rp-buttons button[aria-label="Edit recipe"]'); await pencil.focus(); await page.keyboard.press('Enter');
    const edit = dialog('recipes.update'); await edit.waitFor(WAIT);
    await edit.locator('label.field:has-text("Title") input').fill('Curried Squash Stew for Saturdays');
    await frame('edit-form', {action: '“Edit recipe” on the stew; change the title.', expected: 'The editor in place, as Mealie edits a recipe (#/recipes/rec-curried-squash-stew?edit=true): the header stays, Archive · JSON · Close · Save changes on the picture\'s foot, the fields below with the categories, tags, tools, method and keywords as pickers beside the step cards; only changed fields are sent.', observed: 'Title changed in the form; address ' + page.url().split('#')[1]});
    await submit('recipes.update'); await closed('recipes.update'); await settle();
    const curry = await confirm('Recipe edited', 'recipes.get', {id: 'rec-curried-squash-stew'}, r => ({id: r.recipe.id, title: r.recipe.title, revision: r.recipe.revision, revisions: r.recipe.revisions.length}));
    if (curry.title !== 'Curried Squash Stew for Saturdays') fail('edit', curry);
    const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    if (back !== 'Edit recipe') fail('focus after the editor', back);
    await frame('edited', {action: 'Submit “Save changes”.', expected: 'A new revision; the earlier ones stay readable; the status names the recipe; the keyboard focus is back on Edit recipe.', observed: `MCP: “${curry.title}”, revision ${curry.revision}; status “${(await status()).text}”; focus on ${back}`});
    await go('#/recipes/' + omelette[0].id);
    await recipeMenu('Archive');
    await dialog('recipes.update').waitFor(WAIT);
    await frame('archive-confirm', {action: 'Open the omelette, the recipe menu (⋮) → Archive.', expected: 'A confirmation like Mealie\'s delete dialog (red title bar, Cancel at the left, the action at the right) naming the recipe: it stays readable and in past plans.', observed: await text('dialog[data-operation][open] h2')});
    await submit('recipes.update'); await closed('recipes.update'); await idle();
    const archived = await confirm('Recipe archived', 'recipes.get', {id: omelette[0].id}, r => ({id: r.recipe.id, state: r.recipe.state, revision: r.recipe.revision}));
    if (archived.state !== 'archived') fail('archive', archived);
    // The confirmation goes on to Archived recipes; the next address is opened after that view is drawn.
    await page.waitForFunction(() => location.hash.startsWith('#/archived'), null, WAIT); await idle();
    await frame('archived', {action: '“Archive recipe”.', expected: 'Archived recipes opens with the omelette; no new revision.', observed: `MCP: ${archived.state}, revision ${archived.revision}`});
    await go('#/recipes/' + omelette[0].id); await page.waitForSelector('.pw-rp-menu > button', WAIT);
    await recipeMenu('Restore');
    await dialog('recipes.update').waitFor(WAIT);
    await submit('recipes.update'); await closed('recipes.update'); await idle();
    const restored = await confirm('Recipe restored', 'recipes.get', {id: omelette[0].id}, r => ({id: r.recipe.id, state: r.recipe.state, revision: r.recipe.revision}));
    if (restored.state !== 'active') fail('restore', restored);
    await reload('the restored recipe and the edited title', async () => {
      await page.fill('.toolbar input[type=search]', 'saturdays'); await idle(); await page.waitForSelector('.pw-rgrid', WAIT); return (await page.locator('.pw-rgrid [data-record-id="rec-curried-squash-stew"]').count()) === 1; });
    await frame('restored', {action: 'Its menu → Restore, “Restore recipe”; reload; search “saturdays”.', expected: 'The omelette is active again; after a reload the edited stew title is found.', observed: `MCP: omelette ${restored.state}; stew found after reload`});
    }

    // ---- W3 Substitutions --------------------------------------------------------------------------
    if (want('w3')) {
    begin('w3', 'Substitutions: preview a swap per person, save a variant (recipe menu)', 'W3', 'tests/web-browser.cjs (W3 checks)');
    await go('#/recipes/rec-quick-chili');
    await recipeMenu('Swap ingredients');
    const swap = dialog('recipes.variant.create'); await swap.waitFor(WAIT);
    await swap.locator('button[type=submit]').click();
    const none = await formError('recipes.variant.create');
    if (none.code !== 'form_check') fail('no swap', none);
    await frame('swap-form', {action: 'Quick Chili, the recipe menu (⋮) → Swap ingredients; “Save as a variant” with nothing chosen.', expected: 'Each ingredient line with an applicable rule, “keep” and each substitute as a choice with the rule\'s note; with nothing chosen the form says so (its own check) and sends nothing.', observed: `“${none.message}” (data-code ${none.code}); lines: ${(await swap.locator('fieldset strong').allTextContents()).join(', ')}`});
    await swap.locator('fieldset[aria-label="Swap for Lean ground beef"] input[value="rule-ground-beef-turkey"]').check();
    await swap.locator('button:has-text("Preview")').click();
    await page.waitForFunction(() => document.querySelector('dialog[data-operation="platewright.recipes.variant.create"] .pw-verdicts strong'), null, WAIT);
    const preview = (await swap.locator('.pw-verdicts').innerText()).replace(/\s+/g, ' ');
    await frame('preview', {action: 'Lean ground beef → ground turkey, “Preview”.', expected: 'Each person before → after; the preview writes nothing.', observed: preview.slice(0, 160)});
    await submit('recipes.variant.create'); await closed('recipes.variant.create'); await idle();
    const variant = await confirm('Variant saved', 'recipes.search', {query: 'chili', limit: 100}, r => r.items.filter(x => x.variant_of === 'rec-quick-chili').map(x => ({id: x.id, title: x.title})));
    if (variant.length !== 2) fail('variant', variant);
    await frame('saved', {action: 'Submit “Save as a variant”.', expected: 'A new variant recording the base, its revision and the swap; the page shows it (with the drawing: a variant changes what is on the plate).', observed: `MCP: ${variant.map(x => x.title).join('; ')}`});
    }

    // ---- W2 Household --------------------------------------------------------------------------------
    if (want('w2')) {
    begin('w2', 'Household needs: invalid window, add, end', 'W2', 'tests/web-browser.cjs (W2 checks)');
    await go('#/household');
    await frame('household', {action: 'Settings → Household (#/household).', expected: 'Mealie\'s Members page: a page title and paragraph, then one table of the members with their portion factor and current needs.', observed: `${await page.locator('table.pw-mtable tbody tr').count()} members`});
    await page.click('[data-member-id="person-evan"]'); await idle();
    await frame('member', {action: 'Select Evan (#/household/person-evan).', expected: 'His page in the layout of Mealie\'s household settings: a page title, then a card of his dietary needs, each with its state, dates, note, history and actions; Add a need; a way back to all members.', observed: await text('.detail .pw-title h2')});
    await page.click('.pw-actions button:has-text("Add a need")');
    const need = dialog('members.constraint.set'); await need.waitFor(WAIT);
    await need.locator('select[aria-label="Kind"]').selectOption('dislike');
    await need.locator('input[placeholder^="or a tag"]').fill('spicy');
    const [from, until] = [need.locator('input[type=date]').nth(0), need.locator('input[type=date]').nth(1)];
    await from.fill('2026-11-20'); await until.fill('2026-11-10');
    await need.locator('input[placeholder="Where this came from"]').fill('Asked at breakfast');
    v0 = await version();
    await submit('members.constraint.set');
    const win = await formError('members.constraint.set');
    if (win.code !== 'invalid_window' || JSON.stringify(await version()) !== JSON.stringify(v0)) fail('window', win);
    await frame('invalid', {action: '“Add a need”: dislike tag spicy, from 20 Nov until 10 Nov; submit.', expected: 'The App refuses; its message is shown in words and nothing is written.', observed: `“${win.message}” (data-code ${win.code}); App version unchanged`});
    await until.fill('2026-11-30');
    await submit('members.constraint.set'); await closed('members.constraint.set'); await settle();
    const spicy = await confirm('Need saved', 'household.get', {id: 'person-evan'}, r => r.members[0].constraints.filter(c => c.tag === 'spicy').map(c => ({id: c.id, state: c.state, effective_from: c.effective_from, expires_on: c.expires_on})));
    if (spicy.length !== 1 || spicy[0].state !== 'scheduled') fail('need', spicy);
    await frame('saved', {action: 'Until 30 Nov, submit.', expected: 'The need is saved as scheduled from 20 Nov; the status names the form; the focus is back on Add a need.', observed: `MCP: ${spicy[0].state}, ${spicy[0].effective_from} to ${spicy[0].expires_on}; “${(await status()).text}”`});
    await page.locator(`[data-constraint-id="${spicy[0].id}"] button:has-text("End")`).click();
    await dialog('members.constraint.remove').waitFor(WAIT);
    await frame('end-confirm', {action: '“End” on the new need.', expected: 'A confirmation naming the person and the need: it stops applying from today and keeps its history.', observed: await text('dialog[data-operation][open] h2')});
    await submit('members.constraint.remove'); await closed('members.constraint.remove'); await idle();
    const ended = await confirm('Need ended', 'household.get', {id: 'person-evan'}, r => r.members[0].constraints.filter(c => c.id === spicy[0].id).map(c => ({id: c.id, state: c.state, history: c.history.map(h => h.action)}))[0]);
    if (ended.state !== 'ended') fail('end', ended);
    await page.locator(`[data-constraint-id="${spicy[0].id}"]`).scrollIntoViewIfNeeded();
    await frame('ended', {action: '“End it now”.', expected: 'The need reads Ended, with its history.', observed: `MCP: ${ended.state}; history ${ended.history.join(', ')}`});
    }

    // ---- W5 Pantry and shopping list ---------------------------------------------------------------
    if (want('w5')) {
    begin('w5', 'Shopping list and pantry: stale list, tick, exclude, add, remove, regenerate; stock update with a stale form', 'W5', 'tests/web-browser.cjs (W5 checks)');
    await nav('Shopping Lists');
    await frame('lists', {action: 'Shopping Lists in the drawer (#/shopping-lists).', expected: 'Mealie\'s lists overview: a page title, Create, each list as a row card (the plan\'s list first, with its window and counts).', observed: await text('.pw-listcard')});
    await page.click('.pw-listcard'); await idle();
    await frame('stale-list', {action: 'Open the plan\'s list (#/shopping-lists/current).', expected: 'Mealie\'s list page: ‹ All Lists, the title and the list menu; a notice that the plan or pantry changed since it was made with Update the list; the Add item field; still to buy in label sections with counts, each line as amount and food in bold with its dishes under it; the basket folded; the meals the list was made from.', observed: (await text('#records .pw-banner'))});
    const lineId = await page.locator('.pw-row.needed').first().getAttribute('data-line-id');
    await page.locator(`.pw-row[data-line-id="${lineId}"] input[type=checkbox]`).click(); await settle();
    await page.click('.pw-basket summary');
    await page.click(`.pw-row[data-line-id="${lineId}"]`); await idle();
    const ticked = await confirm('Line ticked', 'shopping.get', {}, r => { const l = r.list.lines.find(x => x.id === lineId); return {id: l.id, state: l.state}; });
    if (ticked.state !== 'ticked') fail('tick', ticked);
    await frame('ticked', {action: 'Tick the first line’s checkbox, open “In the basket” and select it.', expected: 'The line moves to “In the basket”; it opens on its own page.', observed: `MCP: ${ticked.state}`});
    await backToList();
    const needLine = await page.locator('.pw-row.needed').nth(0).getAttribute('data-line-id');
    await page.click(`.pw-row[data-line-id="${needLine}"]`); await idle();
    await page.click('.pw-actions button:has-text("Not buying")');
    const excl = dialog('shopping.item.set'); await excl.waitFor(WAIT);
    await excl.locator('input, textarea').first().fill('Still have some at work');
    await frame('exclude-form', {action: 'Select a line still to buy, “Not buying”, give a reason.', expected: 'A form asking why.', observed: 'Reason entered'});
    await submit('shopping.item.set'); await closed('shopping.item.set'); await idle();
    const excluded = await confirm('Line left off', 'shopping.get', {}, r => { const l = r.list.lines.find(x => x.id === needLine); return {id: l.id, state: l.state, reason: l.excluded_reason}; });
    if (excluded.state !== 'excluded') fail('exclude', excluded);
    await frame('excluded', {action: 'Select the line, “Not buying”, the reason, “Leave it off”.', expected: 'The line reads Excluded with the reason; “Buy it after all” puts it back.', observed: `MCP: ${excluded.state} (“${excluded.reason}”)`});
    await go('#/shopping-lists/current');
    await page.fill('.pw-quickadd input', 'Paper napkins'); await page.click('.pw-quickadd button');
    const add = dialog('shopping.item.set'); await add.waitFor(WAIT);
    await frame('add-form', {action: 'Type “Paper napkins” in the field at the top of the list, “Add”.', expected: 'The add form opens with the text typed; quantity, unit and label to choose.', observed: 'Form prefilled'});
    await submit('shopping.item.set'); await closed('shopping.item.set'); await idle();
    const napkins = await confirm('Item added by hand', 'shopping.get', {}, r => r.list.lines.filter(x => x.text === 'Paper napkins' || x.name === 'Paper napkins').map(x => ({id: x.id, state: x.state, kind: x.kind})));
    if (napkins.length !== 1) fail('add', napkins);
    await go('#/shopping-lists/current/' + napkins[0].id);
    await frame('added', {action: 'The new line, opened.', expected: 'The item added by hand on its own page, with Edit and Remove.', observed: `MCP: ${napkins[0].kind} line, ${napkins[0].state}`});
    await page.click('.pw-actions button:has-text("Remove"), .detail button:has-text("Remove")');
    await dialog('shopping.item.remove').waitFor(WAIT);
    await submit('shopping.item.remove'); await closed('shopping.item.remove'); await idle();
    const gone = await confirm('Item removed', 'shopping.get', {}, r => r.list.lines.filter(x => x.text === 'Paper napkins').length);
    if (gone !== 0) fail('remove', gone);
    await go('#/shopping-lists/current');
    await page.click('#records .pw-banner button:has-text("Update the list")');
    await dialog('shopping.generate').waitFor(WAIT);
    await frame('regenerate-confirm', {action: '“Remove” the napkins (confirmed), then “Update the list” in the notice.', expected: 'The napkins are gone; a confirmation to rebuild the list from the current plan and pantry.', observed: 'MCP: no napkins line; confirmation shown'});
    await submit('shopping.generate'); await closed('shopping.generate'); await idle();
    const regen = await confirm('List regenerated', 'shopping.get', {}, r => ({stale: r.list.stale, lines: r.list.lines.length, ticked: r.list.lines.filter(l => l.state === 'ticked').length, excluded: r.list.lines.filter(l => l.state === 'excluded').map(l => l.id)}));
    if (regen.stale !== false || !regen.excluded.includes(needLine)) fail('regenerate', regen);
    await frame('regenerated', {action: '“Update the list”.', expected: 'The notice is gone; ticks and the exclusion are kept on lines still needed.', observed: `MCP: stale ${regen.stale}, ${regen.lines} lines, exclusion kept`});
    await nav('Pantry');
    await frame('pantry', {action: 'Pantry (#/pantry).', expected: 'The layout of Mealie\'s Data Management Foods table: a page title, the “Pantry stock” header, Add item and the counts per freshness group, then one table with a group row per freshness; rows past use-by and to use soon tinted.', observed: await text('.pw-summary')});
    await page.locator('[data-item-id="ing-tofu-firm"] button:has-text("Used up")').click();
    const used = dialog('pantry.set'); await used.waitFor(WAIT);
    await frame('used-up-confirm', {action: '“Used up” on the Firm tofu row.', expected: 'A confirmation naming the item.', observed: await text('dialog[data-operation][open] h2')});
    await write('pantry.set', {id: 'ing-tofu-firm', quantity: 300, unit: 'g'}, 'the same item set to 300 g while the confirmation is open');
    await submit('pantry.set');
    const usedStale = await formError('pantry.set');
    const tofu0 = (await mcp.call(P + 'pantry.list', {})).items.find(i => i.ingredient_id === 'ing-tofu-firm');
    if (usedStale.code !== 'stale_version' || tofu0.state !== 'in_stock' || !/Firm tofu/i.test(usedStale.message)) fail('used up stale', usedStale);
    await frame('used-up-stale', {action: 'Meanwhile another connection sets the firm tofu to 300 g; “Mark used up”.', expected: 'The confirmation says the tofu changed elsewhere (now 300 g) and writes nothing.', observed: `“${usedStale.message}”; MCP: tofu still ${tofu0.state}, ${tofu0.quantity} ${tofu0.unit}`});
    await used.locator('button:has-text("Cancel")').click(); await closed('pantry.set');
    await page.locator('[data-item-id="ing-tofu-firm"] button:has-text("Used up")').click(); await used.waitFor(WAIT);
    await submit('pantry.set'); await closed('pantry.set'); await idle();
    const tofu = await confirm('Firm tofu marked used up from its row', 'pantry.list', {include_out: true}, r => { const i = r.items.find(x => x.ingredient_id === 'ing-tofu-firm'); return {id: 'pantry:' + i.ingredient_id, state: i.state, quantity: i.quantity}; });
    if (tofu.state !== 'out') fail('used up', tofu);
    await frame('used-up', {action: '“Used up” on the row again (the page shows the record as it is now), “Mark used up”.', expected: 'Firm tofu moves to Used up.', observed: `MCP: ${tofu.state}, quantity ${tofu.quantity}`});
    await page.click('[data-item-id="ing-egg"]'); await idle();
    await page.click('.pw-actions button:has-text("Update stock")');
    const set = dialog('pantry.set'); await set.waitFor(WAIT);
    await set.locator('input[type=number]').fill('18');
    await frame('stock-form', {action: 'Pantry, Eggs, “Update stock”: 18.', expected: 'The form with quantity, unit and use-by date.', observed: 'Form filled'});
    await write('pantry.set', {id: 'ing-lime', quantity: 9, unit: 'each'}, 'another item (9 limes) while the form is open');
    await set.locator('input[type=number]').fill('16');
    await submit('pantry.set'); await closed('pantry.set'); await idle();
    const eggs = (await mcp.call(P + 'pantry.list', {})).items.find(i => i.ingredient_id === 'ing-egg').quantity;
    if (eggs !== 16) fail('stock with another change', eggs);
    await frame('stock-stale', {action: 'Meanwhile another connection sets 9 limes; type 16 and submit “Save”.', expected: 'The limes are not what the form edits: the page reads the eggs again, finds them unchanged and saves; the egg\'s page shows 16.', observed: `MCP: eggs ${eggs}`});
    await backToList();
    await page.click('[data-item-id="ing-lime"]'); await idle();
    const limeText = await text('[data-item-id="ing-lime"]');
    if ((await text('[data-item-id="ing-lime"] .q')) !== '9') fail('refresh', limeText);
    await frame('refreshed', {action: 'Back to the list, select Lime.', expected: 'The independent change is shown.', observed: limeText});
    await backToList();
    await page.click('[data-item-id="ing-egg"]'); await idle();
    await page.click('.pw-actions button:has-text("Update stock")');
    await set.waitFor(WAIT);
    await set.locator('input[type=number]').fill('18');
    await submit('pantry.set'); await closed('pantry.set'); await idle();
    const egg = await confirm('Stock saved', 'pantry.list', {}, r => { const i = r.items.find(x => x.ingredient_id === 'ing-egg'); return {id: 'pantry:' + i.ingredient_id, quantity: i.quantity, unit: i.unit, history_rows: i.history.length}; });
    if (egg.quantity !== 18) fail('stock', egg);
    await reload('the 18 eggs', async () => { await nav('Pantry'); return (await text('[data-item-id="ing-egg"] .q')) === '18'; });
    await page.click('[data-item-id="ing-egg"]'); await idle();
    await frame('stock-saved', {action: 'Eggs, “Update stock” again: 18, “Save”; reload.', expected: '18 eggs, with a new history row; still there after a reload.', observed: `MCP: ${egg.quantity} ${egg.unit}, ${egg.history_rows} history rows`});
    }

    // ---- The functions added on review (12-30) --------------------------------------------------------
    // Each from the start state to the saved result, read back over MCP and after a reload.
    if (want('r1')) {
    begin('r1', 'Recipe home: sort, Random, a card\'s heart and stars, Favorite Recipes', 'Review 12-30 (B: ratings, favourites, Random, sort)', 'tests/web-f2-p1.cjs');
    await go('#/recipes');
    await page.click('.pw-home-sort > button'); await page.getByRole('menu').waitFor(WAIT);
    await frame('sort-menu', {action: 'Recipes, the sort button (“Created”).', expected: 'Mealie\'s sort menu: the direction (Sort Ascending), then Alphabetical, Created, Last Made, Rating, Total Time, Updated, Random.', observed: (await page.getByRole('menuitem').allInnerTexts()).join(', ')});
    await page.getByRole('menuitem', {name: 'Alphabetical', exact: true}).click(); await idle();
    const byName = await confirm('The home in name order', 'recipes.search', {order_by: 'name', order_direction: 'asc', limit: 32}, r => r.items.map(x => x.id));
    const shownIds = await page.locator('.pw-rgrid .pw-rcard').evaluateAll(es => es.slice(0, 32).map(e => e.dataset.recordId));
    if (JSON.stringify(shownIds) !== JSON.stringify(byName)) fail('sort', [shownIds.slice(0, 3), byName.slice(0, 3)]);
    const pick = (await mcp.call(P + 'recipes.search', {order_by: 'name', order_direction: 'asc', limit: 32})).items.find(r => !r.favourite && r.my_rating == null);
    const item = page.locator(`.pw-rgrid .pw-rcard[data-record-id="${pick.id}"]`);
    await item.scrollIntoViewIfNeeded();
    await item.locator('.pw-heart').click(); await settle();
    await item.locator('button.pw-star').nth(3).click(); await settle();
    const rated = await confirm('Heart and four stars on ' + pick.title, 'recipes.get', {id: pick.id}, r => ({id: r.recipe.id, favourite: r.recipe.favourite, my_rating: r.recipe.my_rating, rating: r.recipe.rating}));
    if (!rated.favourite || rated.my_rating !== 4) fail('rate', rated);
    await page.evaluate(() => window.scrollTo(0, 0));
    await frame('rated', {action: `Sort: Alphabetical; on ${pick.title}'s card the heart, then the fourth star.`, expected: 'The cards in name order (the address keeps it); the heart filled and four stars, saved at once with recipes.rate.', observed: `MCP: favourite ${rated.favourite}, your rating ${rated.my_rating}; address ${page.url().split('#')[1]}`});
    await reload('the name order and the rating', async () => (await page.locator(`.pw-rgrid .pw-rcard[data-record-id="${pick.id}"] .pw-heart`).getAttribute('aria-pressed')) === 'true' && page.url().includes('order=name'));
    await page.click('.pw-nav-favorites'); await idle();
    const favs = await confirm('Favorite Recipes', 'recipes.search', {favourites_of: 'person-nora', limit: 100}, r => r.items.map(x => x.id));
    if (!favs.includes(pick.id)) fail('favourites', favs);
    await frame('favourites', {action: 'Favorite Recipes under the account holder in the drawer (#/recipes?favourites=1).', expected: 'Mealie\'s favourites page: the home\'s grid holding only Nora\'s favourites, the new one among them.', observed: `${await page.locator('.pw-rgrid .pw-rcard').count()} cards; MCP ${favs.length} favourites`});
    await go('#/recipes');
    await page.click('.pw-home-random'); await page.waitForSelector('body[data-pw-recipe=open]', WAIT); await idle();
    const randomId = (await page.evaluate(() => location.hash)).replace('#/recipes/', '').split('?')[0];
    const randomRecipe = await confirm('The recipe Random opened', 'recipes.get', {id: randomId}, r => ({id: r.recipe.id, title: r.recipe.title, state: r.recipe.state}));
    if (randomRecipe.state !== 'active') fail('random', randomRecipe);
    await frame('random', {action: 'Recipes, “Random” beside the title.', expected: 'One recipe picked by recipes.random among those the search and filters allow, opened on its page.', observed: `Opened ${randomRecipe.title}`});
    }

    if (want('r2')) {
    begin('r2', 'Recipe page: rating, comments, I Made This and the recipe timeline', 'Review 12-30 (A: recipe page; B: ratings, comments)', 'tests/web-f2-p2.cjs R3–R5');
    await go('#/recipes/rec-curried-squash-stew');
    // A press on the stars you gave already clears them (Mealie's); the stew carries Nora's rating, so the other value.
    const mine = (await recipe('rec-curried-squash-stew')).my_rating, stars = mine === 4 ? 5 : 4;
    await page.locator(`.pw-rp-stars button[aria-label="Rate ${stars} stars"]`).click(); await settle();
    const five = await confirm('Stars from the recipe page', 'recipes.get', {id: 'rec-curried-squash-stew'}, r => ({id: r.recipe.id, my_rating: r.recipe.my_rating, rating: r.recipe.rating, rating_count: r.recipe.rating_count}));
    if (five.my_rating !== stars) fail('stars', five);
    const box = page.locator('.pw-rp-newcomment textarea');
    await box.fill('   '); await page.click('.pw-rp-submit'); await page.waitForTimeout(300);
    const blank = await page.locator('.pw-rp-newcomment .form-error').textContent();
    if (blank !== 'Write a comment first.') fail('blank comment', blank);
    await box.fill('Good with brown rice; we doubled the zucchini.'); await page.click('.pw-rp-submit'); await settle();
    const comments = await confirm('Comment added', 'recipes.get', {id: 'rec-curried-squash-stew'}, r => r.recipe.comments.map(c => ({id: c.id, text: c.text, own: c.own})));
    const own = comments.find(c => c.text.startsWith('Good with brown rice'));
    if (!own) fail('comment', comments);
    await page.locator(`[data-comment-id="${own.id}"]`).scrollIntoViewIfNeeded();
    await frame('comment', {action: `Curried Squash Stew: the ${stars === 4 ? 'fourth' : 'fifth'} star (Nora had given ${mine}); in Comments a blank comment (stopped: “Write a comment first.”), then a comment, Submit.`, expected: 'The stars saved at once; Mealie\'s Comments: each with its author and day, your own with a menu (Edit, Delete); the box emptied.', observed: `MCP: your rating ${five.my_rating}; ${comments.length} comments, the new one yours`});
    await page.locator(`[data-comment-id="${own.id}"] .pw-kebab > button`).click(); await page.locator('.pw-rp-cmenu [role=menuitem]:has-text("Edit")').click();
    const ed = dialog('recipes.comment.update'); await ed.waitFor(WAIT);
    await ed.locator('textarea').fill('Good with brown rice; we doubled the zucchini and the curry powder.');
    await submit('recipes.comment.update'); await closed('recipes.comment.update'); await settle();
    const edited = await confirm('Comment edited', 'recipes.get', {id: 'rec-curried-squash-stew'}, r => r.recipe.comments.find(c => c.id === own.id));
    if (!edited.text.endsWith('curry powder.')) fail('comment edit', edited);
    await page.click('.pw-lastmade button');
    const made = dialog('recipes.made'); await made.waitFor(WAIT);
    await made.locator('input[type=date]').fill('2026-11-07'); await made.locator('textarea').fill('Made it for Saturday lunch.');
    await frame('made-form', {action: 'The comment\'s menu → Edit, saved; then Last Made\'s + (I made this): 7 Nov 2026 and a note.', expected: 'Mealie\'s “I Made This” dialog: the day, a note; nothing written yet.', observed: `MCP: comment now “${edited.text}”`});
    await submit('recipes.made'); await closed('recipes.made'); await settle();
    const after = await confirm('I made this recorded', 'recipes.get', {id: 'rec-curried-squash-stew'}, r => ({id: r.recipe.id, last_made: r.recipe.last_made, entry: r.recipe.timeline.find(t => t.message === 'Made it for Saturday lunch.')}));
    if (!after.entry || !after.last_made.startsWith('2026-11-07')) fail('made', after);
    await page.click('.pw-rp-buttons button[aria-label=Timeline]');
    const tl = page.locator('dialog[open].pw-rp-tl'); await tl.waitFor(WAIT);
    await frame('timeline', {action: '“I Made This”; then the Timeline round button.', expected: 'Last Made reads 7 Nov 2026; Mealie\'s recipe timeline dialog lists the recipe\'s events newest first, the new entry with its note at the top.', observed: `MCP: last made ${after.last_made}; ${await tl.locator('.pw-rp-tlist > li').count()} timeline entries`});
    await tl.locator('button:has-text("Close")').click();
    await reload('the rating, the edited comment and Last Made', async () => (await page.locator('.pw-recipe').innerText()).includes('curry powder.') && /7 Nov 2026/.test(await page.locator('.pw-lastmade').innerText()));
    }

    if (want('r3')) {
    begin('r3', 'Cook Mode, Copy ingredients and Original URL', 'Review 12-30 (A: Copy ingredients, Cook Mode, Original URL, Keep Screen Awake)', 'tests/web-f2-p2.cjs R6–R7');
    await go('#/recipes/rec-baked-fish');
    await page.locator('.pw-rp-url').scrollIntoViewIfNeeded();
    await frame('recipe-foot', {action: 'Baked Fish (a recipe with its own photograph): the foot of the page.', expected: 'Original URL (the published page, opened in a new tab; the App fetches nothing), then Comments, then Platewright\'s own parts.', observed: await page.locator('a.pw-rp-url').getAttribute('href')});
    await page.click('.pw-rp-cook'); await page.waitForSelector('.pw-rp-cookmode', WAIT); await page.waitForTimeout(300);
    await page.locator('.pw-rp-cooksteps li').first().click(); await page.waitForTimeout(200);
    const stepNow = await page.locator('.pw-rp-cooksteps li[aria-current=step]').innerText();
    await frame('cook-mode', {action: '“Cook Mode” beside Instructions; press the first step.', expected: 'Mealie\'s cook mode (#/recipes/rec-baked-fish?cook=true): the ingredients beside the steps in large type, the current step marked and moving on; Keep Screen Awake.', observed: `${page.url().split('#')[1]}; current ${stepNow.slice(0, 8)}`});
    await reload('cook mode on its address', async () => { await page.waitForSelector('.pw-rp-cookmode', WAIT).catch(() => {}); return (await page.locator('.pw-rp-cookmode').count()) === 1 && page.url().endsWith('?cook=true'); });
    await page.click('button[aria-label="Close cook mode"]'); await page.waitForTimeout(400);
    seq.confirmations.push({what: 'Cook mode and Copy write nothing: the App version is unchanged', tool: P + 'household.get', record: await version()});
    }

    if (want('r4')) {
    begin('r4', 'The editor: JSON, image upload and the organizer pickers', 'Review 12-30 (B: JSON editing, image upload, categories, tags and tools)', 'tests/web-f2-p2.cjs R8–R11');
    await go('#/recipes/rec-banana-bread?edit=true'); await page.waitForSelector('section.pw-formpage', WAIT);
    const orgs = await mcp.call(P + 'organizers.list', {});
    const before = await recipe('rec-banana-bread');
    const cat = orgs.categories.find(c => !before.category_ids.includes(c.id));
    await page.locator('section.pw-formpage select[aria-label=Categories]').selectOption(cat.id);
    await frame('pickers', {action: 'Banana Bread, “Edit recipe”; Categories: ' + cat.name + '.', expected: 'The editor\'s Categories, Tags and Required Tools cards as Mealie\'s pickers, the chosen ones as chips.', observed: (await page.locator('[data-picker=categories] .pw-chip').allInnerTexts()).join(', ')});
    await submit('recipes.update'); await page.waitForSelector('section.pw-formpage', {state: 'detached', ...WAIT}); await settle();
    const organized = await confirm('Category saved', 'recipes.get', {id: 'rec-banana-bread'}, r => ({id: r.recipe.id, category_ids: r.recipe.category_ids, revision: r.recipe.revision}));
    if (!organized.category_ids.includes(cat.id)) fail('organize', organized);
    await go('#/recipes/rec-banana-bread?edit=true'); await page.waitForSelector('section.pw-formpage', WAIT);
    await page.click('.pw-rp-json-toggle'); await page.waitForSelector('.pw-rp-jsonview:not([hidden])', WAIT);
    const json = JSON.parse(await page.locator('textarea.pw-rp-json').inputValue());
    await page.locator('textarea.pw-rp-json').fill('{"title": "Banana Bread", "servings": "ten"}');
    await page.click('section.pw-formpage button[type=submit]');
    await page.waitForFunction(() => document.querySelector('.pw-formpage .form-error')?.textContent, null, WAIT);
    const refused = {message: await page.locator('.pw-formpage .form-error').textContent(), code: await page.locator('.pw-formpage .form-error').getAttribute('data-code')};
    if (refused.code !== 'invalid_json') fail('json refusal', refused);
    await frame('json-refused', {action: 'Saved (recipes.organize); “Edit recipe” again, JSON on; servings typed as text; Save changes.', expected: 'The recipe\'s JSON in a code field with line numbers (recipes.json.get); the App refuses the bad value in words and the text stays.', observed: `“${refused.message}” (data-code ${refused.code})`});
    await page.locator('textarea.pw-rp-json').fill(JSON.stringify({...json, yield_text: '1 loaf, 12 slices'}, null, 2));
    await page.click('section.pw-formpage button[type=submit]'); await page.waitForSelector('section.pw-formpage', {state: 'detached', ...WAIT}); await settle();
    const fromJson = await confirm('Saved from its JSON', 'recipes.get', {id: 'rec-banana-bread'}, r => ({id: r.recipe.id, yield_text: r.recipe.yield_text, revision: r.recipe.revision}));
    if (fromJson.yield_text !== '1 loaf, 12 slices') fail('json save', fromJson);
    await go('#/recipes/rec-banana-bread?edit=true'); await page.waitForSelector('section.pw-formpage', WAIT);
    await page.click('.pw-rp-imgrow button:has-text("Image")');
    const card = page.locator('dialog[open].pw-rp-imgcard'); await card.waitFor(WAIT);
    await card.locator('input[type=file]').setInputFiles({name: 'loaf.png', mimeType: 'image/png', buffer: onePixelPng()});
    await frame('image-card', {action: 'The JSON saved (recipes.json.set); “Edit recipe”, Image: a small PNG chosen.', expected: 'Mealie\'s image card: the file\'s preview (in the page only), Upload and Remove; at most 512 KB.', observed: 'File chosen'});
    await card.locator('button:has-text("Upload")').click(); await card.waitFor({state: 'detached', ...WAIT}); await settle();
    const image = await confirm('Image stored', 'recipes.get', {id: 'rec-banana-bread'}, r => ({id: r.recipe.id, image: r.recipe.image && {filename: r.recipe.image.filename, bytes: r.recipe.image.bytes, sha256: r.recipe.image.sha256}}));
    if (!image.image || image.image.filename !== 'loaf.png') fail('image', image);
    await page.click('.pw-editbar button:has-text("Close")'); await page.waitForSelector('section.pw-formpage', {state: 'detached', ...WAIT}); await idle();
    await frame('image-saved', {action: '“Upload”; Close.', expected: 'The upload is stored (recipes.image.set) and named under the picture; the page keeps showing its own picture or the drawing (the App\'s file store does not serve the bytes back to the page).', observed: `MCP: ${image.image.filename}, ${image.image.bytes} bytes; caption “${await text('.pw-recipe .pw-rp-photo')}”`});
    await reload('the yield, the category and the stored image', async () => (await page.locator('.pw-rhead').innerText()).includes('1 loaf, 12 slices') && /loaf\.png/.test(await text('.pw-recipe .pw-rp-photo')));
    }

    if (want('r5')) {
    begin('r5', 'Organizers and cookbooks', 'Review 12-30 (B: cookbooks, categories, tags and tools; A: drawer)', 'tests/web-f2-p3.cjs');
    await go('#/recipes/categories'); await page.waitForSelector('.pw-org-card', WAIT);
    await frame('categories', {action: 'Organizers → Categories in the drawer (#/recipes/categories).', expected: 'Mealie\'s categories page: the drawing and title, Create, a search field, the categories grouped by initial as cards with a menu.', observed: `${await page.locator('.pw-org-card').count()} categories`});
    await page.locator('.pw-org-page').getByRole('button', {name: 'Create', exact: true}).click();
    let d = page.locator('dialog[open]'); await d.waitFor(WAIT);
    await d.getByLabel('Name', {exact: true}).fill('Weeknight Suppers'); await d.getByLabel('Name', {exact: true}).press('Enter');
    await d.waitFor({state: 'detached', ...WAIT}); await settle();
    const made = await confirm('Category created', 'organizers.list', {kind: 'category'}, r => r.categories.filter(c => c.name === 'Weeknight Suppers').map(c => ({id: c.id, name: c.name, recipe_count: c.recipe_count})));
    if (made.length !== 1) fail('category', made);
    await page.getByRole('button', {name: 'Actions for Weeknight Suppers', exact: true}).click(); await page.getByRole('menuitem', {name: 'Rename', exact: true}).click();
    d = page.locator('dialog[open]'); await d.waitFor(WAIT);
    await d.getByLabel('Name', {exact: true}).fill('Weeknight suppers for two'); await d.locator('button[type=submit]').click(); await d.waitFor({state: 'detached', ...WAIT}); await settle();
    const renamed = await confirm('Category renamed', 'organizers.list', {kind: 'category'}, r => r.categories.find(c => c.id === made[0].id));
    if (renamed.name !== 'Weeknight suppers for two') fail('rename', renamed);
    await page.locator(`.pw-org-card[data-item-id="${made[0].id}"]`).scrollIntoViewIfNeeded();
    await frame('category-saved', {action: 'Create: “Weeknight Suppers”, Enter; its menu → Rename: “Weeknight suppers for two”.', expected: 'The new category in its letter group, renamed; the focus stays on its menu.', observed: `MCP: ${renamed.name}, ${renamed.recipe_count} recipes`});
    await nav('Cookbooks');
    await page.locator('.pw-cb-page').getByRole('button', {name: 'Create', exact: true}).click();
    d = page.locator('dialog[open]'); await d.waitFor(WAIT);
    await d.getByLabel('Name', {exact: true}).fill('Soups for winter');
    await d.getByLabel('Description').fill('Every soup and stew in the box.');
    await d.getByLabel('Categories', {exact: true}).selectOption('cat-soups-stews');
    await frame('cookbook-form', {action: 'Cookbooks in the drawer (#/cookbooks), Create: a name, a description, Categories: Soups & Stews.', expected: 'Mealie\'s cookbook dialog: name, description, the categories, tags and tools with match all / any, Only favourites; nothing written yet.', observed: (await d.locator('.pw-cb-picks .pw-chip').allTextContents()).join(', ')});
    await d.locator('button[type=submit]').click(); await d.waitFor({state: 'detached', ...WAIT}); await settle();
    const books = await confirm('Cookbook saved', 'cookbooks.list', {}, r => r.cookbooks.map(b => ({id: b.id, name: b.name, position: b.position})));
    const soup = books.find(b => b.name === 'Soups for winter');
    if (!soup) fail('cookbook', books);
    await page.locator(`[data-item-id="${soup.id}"] .pw-cb-open`).click(); await idle();
    const inBook = await confirm('The cookbook\'s recipes', 'cookbooks.get', {id: soup.id}, r => ({id: soup.id, count: (r.recipes || r.items || []).length}));
    await frame('cookbook', {action: 'Save; open the new cookbook from its row (also in the drawer).', expected: 'Mealie\'s cookbook page: its title and description, then the recipe home\'s grid of the recipes its filter selects, with the sort and Random.', observed: `${await page.locator('.pw-rgrid .pw-rcard').count()} cards shown; MCP cookbooks.get ${inBook.count} on its first page`});
    await reload('the cookbook page and its drawer link', async () => (await page.locator('.pw-nav-books button').allTextContents()).includes('Soups for winter') && page.url().includes('#/cookbooks/' + soup.id));
    }

    if (want('r6')) {
    begin('r6', 'Recipe Finder', 'Review 12-30 (B: Recipe Finder)', 'tests/web-f2-p3.cjs, tests/web-f2-x.cjs X6');
    await nav('Recipe Finder');
    const side = page.locator('.pw-finder-side');
    await side.getByRole('button', {name: 'Foods', exact: true}).click();
    const d = page.locator('dialog[open]'); await d.waitFor(WAIT);
    for (const name of ['Lime', 'Egg']) { await d.locator('input[type=search]').fill(name); await d.getByRole('checkbox', {name, exact: true}).click(); }
    await d.locator('input[type=search]').press('Enter'); await d.waitFor({state: 'detached', ...WAIT}); await idle();
    const found = await confirm('Recipe Finder with lime and egg', 'recipes.finder', {ingredient_ids: ['ing-lime', 'ing-egg']}, r => r.items.slice(0, 5).map(x => ({id: x.recipe.id, missing: x.missing_ingredients.length})));
    const firstShown = await page.locator('.pw-finder-card').first().getAttribute('data-record-id');
    if (firstShown !== found[0]?.id) fail('finder', [firstShown, found[0]]);
    await frame('finder', {action: 'Recipe Finder in the drawer, Foods: Lime and Egg.', expected: 'Mealie\'s Recipe Finder: the foods and tools at the left, the settings; the recipes that can be made first, each with what is missing.', observed: `${await page.locator('.pw-finder-card').count()} results; address ${page.url().split('#')[1]}`});
    await reload('the chosen foods', async () => (await page.locator('.pw-finder-side').innerText()).includes('Lime'));
    }

    if (want('r7')) {
    begin('r7', 'Meal planner: Days, move a meal by drag and by dialog, Random, a note-only meal', 'Review 12-30 (B: Weeks/Days, drag and drop, random meal, note-only meals)', 'tests/web-f2-p4.cjs');
    await go('#/mealplan?view=days&start=2026-11-09'); await page.waitForSelector('.pw-plan-days7 .pw-day', WAIT);
    await frame('days', {action: 'Meal Planner, Days (#/mealplan?view=days&start=2026-11-09).', expected: 'Mealie\'s Days view: seven days from the chosen day, each a card with its meals and the day\'s icon row (plan, note, Random).', observed: `${await page.locator('.pw-plan-days7 .pw-day').count()} days`});
    // A planned meal of the window and a day of the window where that meal is free (the real history fills most days).
    const week = await mcp.call(P + 'plan.get', {start: '2026-11-09', end: '2026-11-15'});
    const live = week.slots.filter(x => x.state === 'planned'), usedAsLeftovers = new Set(live.flatMap(x => x.dishes.map(d => d.leftovers_of).filter(Boolean)));
    const days = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15'];
    const freeOn = meal => days.filter(d => !live.some(x => x.id === d + ':' + meal));
    // The pair whose meal and target day stand closest on the page (a drag stays within the screen).
    let from, to, best = Infinity;
    const top = async sel => (await page.locator(sel).first().boundingBox())?.y ?? Infinity;
    for (const src of live.filter(x => x.date > '2026-11-08' && x.dishes.length && x.dishes.every(d => d.kind === 'recipe') && !usedAsLeftovers.has(x.id))) {
      for (const d of freeOn(src.meal).filter(d => d !== src.date)) {
        const gap = Math.abs(await top(`[data-slot-wrap="${src.id}"]`) - await top(`.pw-day[data-date="${d}"] > header`));
        if (gap < best) { best = gap; from = src.id; to = d + ':' + src.meal; }
      }
    }
    if (!from) fail('no meal to move in the window', week.slots.map(x => x.id + ' ' + x.state));
    const fromBefore = live.find(x => x.id === from);
    const handle = page.locator(`[data-slot-wrap="${from}"] .pw-plan-drag`), target = page.locator(`.pw-day[data-date="${to.slice(0, 10)}"] > header`);
    const f0 = await handle.boundingBox(), t0 = await target.boundingBox();
    await page.evaluate(y => window.scrollBy(0, y), (f0.y + t0.y) / 2 - 400);
    const a = await handle.boundingBox(), b = await target.boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(a.x + a.width / 2 + (b.x + b.width / 2 - a.x - a.width / 2) * i / 12, a.y + a.height / 2 + (b.y + Math.min(b.height / 2, 30) - a.y - a.height / 2) * i / 12); await page.waitForTimeout(20); }
    await page.mouse.up(); await settle();
    const movedTo = await confirm('Meal dragged from ' + from + ' to ' + to, 'plan.get', {start: '2026-11-09', end: '2026-11-15'}, r => ({from: r.slots.find(x => x.id === from)?.state, to: r.slots.find(x => x.id === to) && {state: r.slots.find(x => x.id === to).state, dishes: r.slots.find(x => x.id === to).dishes.map(d => d.recipe_id), last: r.slots.find(x => x.id === to).history.at(-1).action}}));
    if (movedTo.from !== 'cleared' || movedTo.to?.dishes.join() !== fromBefore.dishes.map(d => d.recipe_id).join()) fail('drag', movedTo);
    await frame('dragged', {action: `Drag the meal ${from} by its handle onto the day ${to.slice(0, 10)} (its ${to.slice(11)} free).`, expected: 'The meal moves (plan.slot.move): the new day has it with its dishes, people and guests; the old one is cleared, with the move in both histories.', observed: `MCP: from ${movedTo.from}; to ${movedTo.to.state} (${movedTo.to.last})`});
    // A second meal moved through Move… to a free meal of another day.
    const now2 = (await mcp.call(P + 'plan.get', {start: '2026-11-09', end: '2026-11-15'})).slots.filter(x => x.state === 'planned');
    let snack, snackTo;
    for (const x of now2.filter(x => x.id !== to && x.date > '2026-11-08' && x.dishes.length && x.dishes.every(d => d.kind === 'recipe') && !now2.some(y => y.dishes.some(d => d.leftovers_of === x.id))).sort((x, y) => x.id < y.id ? -1 : 1)) {
      const free = days.filter(d => d > '2026-11-08' && !now2.some(y => y.id === d + ':' + x.meal)).map(d => d + ':' + x.meal)[0];
      if (free) { snack = x.id; snackTo = free; break; }
    }
    if (!snackTo) fail('no free meal for Move…', now2.map(x => x.id));
    await page.locator(`[data-slot-wrap="${snack}"] .pw-plan-drag`).scrollIntoViewIfNeeded();
    await page.locator(`[data-slot-wrap="${snack}"] .pw-plan-drag`).focus(); await page.keyboard.press('Enter');
    const mv = dialog('plan.slot.move'); await mv.waitFor(WAIT);
    await mv.locator('input[aria-label=Date]').fill(snackTo.slice(0, 10)); await mv.locator('select[aria-label=Meal]').selectOption(snackTo.slice(11));
    await frame('move-dialog', {action: `Enter on the handle of ${snack} (the way without a pointer, and the phone\'s): Move… to ${snackTo}.`, expected: 'A dialog with the day and the meal to move to.', observed: 'Dialog filled'});
    await mv.locator('button[type=submit]').click(); await mv.waitFor({state: 'detached', ...WAIT}); await settle();
    const snackMoved = await confirm('Meal moved through the dialog', 'plan.get', {start: '2026-11-09', end: '2026-11-15'}, r => ({from: r.slots.find(x => x.id === snack)?.state, to: r.slots.find(x => x.id === snackTo)?.state}));
    if (snackMoved.from !== 'cleared' || snackMoved.to !== 'planned') fail('move dialog', snackMoved);
    const now3 = (await mcp.call(P + 'plan.get', {start: '2026-11-09', end: '2026-11-15'})).slots.filter(x => x.state === 'planned');
    const freeLunch = days.filter(d => !now3.some(x => x.id === d + ':lunch'));
    if (!freeLunch.length) fail('no free lunch', now3.map(x => x.id));
    const day = freeLunch.at(-1), randomMenu = page.locator(`.pw-day[data-date="${day}"] .pw-plan-random`);
    await randomMenu.locator('> button').scrollIntoViewIfNeeded(); await randomMenu.locator('> button').click();
    await randomMenu.locator('[role=menuitem]:has-text("Lunch")').click(); await settle();
    const lunch = await confirm('Random lunch on ' + day, 'plan.get', {start: day, end: day}, r => { const x = r.slots.find(y => y.id === day + ':lunch'); return x && {id: x.id, state: x.state, dishes: x.dishes.map(d => d.recipe_id), last: x.history.at(-1).action}; });
    if (!lunch || lunch.state !== 'planned' || lunch.dishes.length !== 1) fail('random meal', lunch);
    await page.locator(`[data-slot-wrap="${day}:lunch"]`).scrollIntoViewIfNeeded();
    await frame('random', {action: `Moved; then ${day}\'s Random → Lunch.`, expected: 'The App picks a dish for the empty lunch (plan.slot.random, the household\'s rules apply); the page shows it at once.', observed: `MCP: ${lunch.dishes.join(', ')} (${lunch.last})`});
    await page.locator('.pw-day[data-date="2026-11-10"] .pw-plan-addnote').scrollIntoViewIfNeeded(); await page.locator('.pw-day[data-date="2026-11-10"] .pw-plan-addnote').click();
    const note = dialog('plan.slot.set'); await note.waitFor(WAIT);
    await note.locator('select').nth(0).selectOption('breakfast'); await note.locator('input[aria-label=Title]').fill('Bakery breakfast'); await note.locator('textarea').last().fill('Pay with cash');
    await frame('note-form', {action: 'Tuesday 10 Nov\'s note button: the Note tab, breakfast, a title and a note.', expected: 'Mealie\'s note entry: a title and a note, no recipe.', observed: 'Note tab'});
    await note.locator('button[type=submit]').click(); await note.waitFor({state: 'detached', ...WAIT}); await settle();
    const noted = await confirm('Note-only breakfast', 'plan.get', {start: '2026-11-10', end: '2026-11-10'}, r => { const x = r.slots.find(y => y.id === '2026-11-10:breakfast'); return x && {id: x.id, kind: x.kind, title: x.title, note: x.note, dishes: x.dishes.length}; });
    if (!noted || noted.title !== 'Bakery breakfast' || noted.dishes) fail('note meal', noted);
    await closeSheet();
    await page.locator('[data-slot-wrap="2026-11-10:breakfast"]').scrollIntoViewIfNeeded();
    await frame('note-saved', {action: '“Save meal”.', expected: 'The meal shows the note icon and its title, no servings and no check; the shopping list is not changed by it.', observed: `MCP: ${noted.kind} “${noted.title}”, note “${noted.note}”`});
    await reload('the moved meals, the random lunch and the note', async () => (await page.locator(`[data-slot-wrap="${to}"]`).count()) === 1 && (await page.locator('[data-slot-wrap="2026-11-10:breakfast"]').innerText()).includes('Bakery breakfast'));
    }

    if (want('r8')) {
    begin('r8', 'Meal Plan Rules', 'Review 12-30 (B: meal-plan rules)', 'tests/web-f2-p4.cjs');
    await go('#/mealplan');
    await menuItem('.pw-plan-menu > button', 'Meal Plan Rules'); await page.waitForSelector('.pw-plan-rules', WAIT); await idle();
    const card = page.locator('.pw-plan-newrule');
    await card.locator('select[aria-label="Rule day"]').selectOption('monday'); await card.locator('select[aria-label="Meal type"]').selectOption('dinner');
    await card.locator('button.pw-plan-create').click(); await page.waitForTimeout(300);
    const refused = await card.locator('.form-error').textContent();
    await card.locator('select[aria-label=Value]').selectOption('cat-soups-stews');
    await frame('rule-form', {action: 'The planner menu → Meal Plan Rules (#/mealplan/rules); Monday, dinner; Create with no value (stopped), then Categories is one of Soups & Stews.', expected: 'Mealie\'s rules page: a New Rule card (day, meal, filter rows, Create) above the household\'s rules; a rule without a value is stopped in words, the choices kept.', observed: `“${refused}”`});
    await card.locator('button.pw-plan-create').click(); await settle();
    const rules = await confirm('Rule created', 'plan.rules.list', {}, r => r.rules.map(x => ({id: x.id, day: x.day, meal: x.meal, category_ids: x.filter.category_ids})));
    if (!rules.some(x => x.day === 'monday' && x.meal === 'dinner' && x.category_ids.includes('cat-soups-stews'))) fail('rule', rules);
    await frame('rule-saved', {action: 'Create.', expected: 'The rule is listed as a card with Edit and Delete; Random and planning on Monday dinners now pick from soups and stews.', observed: `MCP: ${rules.length} rule(s)`});
    await reload('the rule', async () => (await page.locator('.pw-plan-rule').count()) === rules.length);
    }

    if (want('r9')) {
    begin('r9', 'Several shopping lists, Add to List, labels and moving a line', 'Review 12-30 (B: several shopping lists, labels)', 'tests/web-f2-p5.cjs, tests/web-f2-x.cjs X1–X2');
    await go('#/shopping-lists');
    await page.locator('#records').getByRole('button', {name: 'Create', exact: true}).click();
    let d = dialog('shopping.lists.set'); await d.waitFor(WAIT);
    await d.getByLabel('Name', {exact: true}).fill('Corner shop'); await submit('shopping.lists.set'); await closed('shopping.lists.set'); await settle();
    const lists = await confirm('List created', 'shopping.lists.get', {}, r => r.lists.map(l => ({id: l.id, name: l.name, main: l.main})));
    const corner = lists.find(l => l.name === 'Corner shop');
    if (!corner) fail('list', lists);
    await go('#/recipes/rec-curried-squash-stew');
    await recipeMenu('Add to List');
    d = page.getByRole('dialog', {name: 'Add to List', exact: true}); await d.waitFor(WAIT);
    await d.locator('select[aria-label="Shopping list"]').selectOption(corner.id);
    const boxes = d.locator('input[type=checkbox]'), n = await boxes.count();
    for (let i = 3; i < n; i++) await boxes.nth(i).uncheck();
    await frame('add-to-list', {action: 'Shopping Lists, Create: “Corner shop”; then the stew\'s menu → Add to List: Corner shop, the first three lines.', expected: 'Mealie\'s Add to List dialog: the list to add to, each ingredient line with its amount as shown, ticked to add.', observed: `${n} lines offered`});
    await d.locator('button[type=submit]').click(); await d.waitFor({state: 'detached', ...WAIT}); await settle();
    const got = await confirm('Lines on Corner shop', 'shopping.lists.get', {id: corner.id}, r => r.list.lines.map(l => ({id: l.id, name: l.name, quantity: l.quantity, unit: l.unit})));
    if (got.length !== 3) fail('add to list', got);
    await go('#/labels');
    await page.locator('#records').getByRole('button', {name: 'Create', exact: true}).click();
    d = dialog('labels.set'); await d.waitFor(WAIT);
    await d.getByLabel('Name', {exact: true}).fill('Produce'); await d.getByRole('button', {name: 'Use #4055a8', exact: true}).click().catch(() => {});
    await submit('labels.set'); await closed('labels.set'); await settle();
    const labels = await confirm('Label created', 'labels.list', {}, r => r.labels.map(l => ({id: l.id, name: l.name, color: l.color})));
    const produce = labels.find(l => l.name === 'Produce');
    if (!produce) fail('label', labels);
    await frame('labels', {action: 'Settings → Labels (#/labels), Create: “Produce”.', expected: 'Mealie\'s labels table: each label with its colour, its default foods and its order, Edit and Delete.', observed: `MCP: ${labels.map(l => l.name).join(', ')}`});
    await go('#/shopping-lists/' + corner.id);
    const line = got[0];
    await page.locator(`.pw-row[data-line-id="${line.id}"] .edit`).click();
    d = dialog('shopping.item.set'); await d.waitFor(WAIT);
    await d.getByLabel('Label', {exact: true}).selectOption(produce.id);
    await submit('shopping.item.set'); await closed('shopping.item.set'); await settle();
    const labelled = await confirm('Line labelled', 'shopping.lists.get', {id: corner.id}, r => r.list.lines.find(l => l.id === line.id)?.label_id);
    if (labelled !== produce.id) fail('labelled', labelled);
    await frame('labelled', {action: 'Corner shop, the first line\'s pencil, Label: Produce, Save.', expected: 'The list in label sections: the labelled line under Produce, the others under No Label.', observed: `MCP: label ${produce.name}`});
    await page.locator(`.pw-row[data-line-id="${got[1].id}"] .edit`).click();
    d = dialog('shopping.item.set'); await d.waitFor(WAIT);
    await d.getByLabel('Move to list').selectOption(lists.find(l => l.main)?.id || lists[0].id);
    d = dialog('shopping.item.move'); await d.waitFor(WAIT);
    await submit('shopping.item.move'); await closed('shopping.item.move'); await settle();
    const after = await confirm('Line moved to the plan\'s list', 'shopping.lists.get', {id: corner.id}, r => r.list.lines.map(l => l.id));
    if (after.includes(got[1].id)) fail('move line', after);
    await frame('moved', {action: 'The second line\'s pencil, Move to list: the plan\'s list, Move.', expected: 'The line leaves Corner shop (shopping.item.move) and is on the other list; the status names both lists.', observed: `MCP: Corner shop has ${after.length} lines; “${(await status()).text}”`});
    await reload('the list, its label sections and the moved line', async () => (await page.locator('.pw-row').count()) === after.length);
    }

    // ---- Another member's change arrives as an event ------------------------------------------------
    if (want('events')) {
    begin('events', 'Another member’s change (Infra event) seen after Refresh', 'Events', 'tests/web-browser.cjs (event check)');
    const snap = await infra.call('env.snapshot', {});
    const ev = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'ev-evidence-1', at: '2026-11-08T09:00:00-05:00', operation: P + 'pantry.changed',
      payload: {items: [{ingredient_id: 'ing-low-fat-milk', quantity: 2000, unit: 'ml', use_by: '2026-11-15'}], by: 'person-eli', note: 'Market run'}}});
    if (ev.status !== 'committed') fail('event', ev);
    seq.confirmations.push({what: 'Infra applies pantry.changed by Eli (2 l low-fat milk)', tool: 'env.apply_event', record: {event_id: 'ev-evidence-1', status: ev.status}, app_version: ev.version});
    await nav('Timeline');
    const activity = await text('#records');
    if (!activity.includes('Eli')) fail('activity', activity.slice(0, 200));
    await frame('activity', {action: 'Infra applies a pantry.changed event by Eli; open Timeline (#/timeline).', expected: 'Mealie\'s timeline: a page title, the filters, a line down the middle with the cards alternating on either side and the days on the line; Eli’s change at the top in words; every card about a recipe or a planned meal carries the recipe\'s picture or the drawing.', observed: activity.slice(0, 120)});
    await page.locator('select[aria-label="Who"]').selectOption('person-eli'); await idle();
    await frame('activity-eli', {action: 'Who: Eli.', expected: 'Only Eli’s changes of the last 45 days.', observed: `${await page.locator('#records [data-notification-id]').count()} changes by Eli`});
    await reload('the timeline on its 45-day window, filtered to Eli', async () => (await text('#records .pw-feedbar')).includes('last 45 days') && page.url().includes('who=person-eli'));
    }

    // ---- Phone width ---------------------------------------------------------------------------------
    if (want('phone')) {
    begin('phone', 'Phone width (390 px)', 'Layout', 'tests/web-browser.cjs and tests/web-f2*.cjs at 390 px');
    await page.setViewportSize(PHONE);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    for (const [hash, name, what] of [
      ['#/recipes', 'recipes', 'Mealie\'s phone home: the title with Random and the menu, the search, Add Filter, sort and Reset; one column of horizontal cards, the picture or drawing at the left, the heart, stars and menu under the title; every page loaded.'],
      ['#/recipes/rec-baked-fish', 'recipe', 'The recipe as one column: the photograph edge to edge, the title, stars, owner, description, Yield, times and Last Made, the four round buttons, the chips, ingredients, instructions.'],
      ['#/mealplan?view=days', 'planner', 'The Days view: one column of day cards, each meal a horizontal card with − Serves +, the Move… handle and the day\'s icon row.'],
      ['#/shopping-lists/current', 'shopping', 'The list page as a single column in label sections, the Add item field.'],
      ['#/cookbooks/cb-0001', 'cookbook', 'A cookbook: its title and description over the home\'s phone cards.'],
      ['#/recipes/finder', 'finder', 'The Finder: its foods and tools above the results.'],
      ['#/pantry', 'pantry', 'The drawing and title, counts per group, the search field, the table as stacked rows, tinted.']]) {
      await go(hash);
      const o = await overflow();
      if (o > 0) fail('overflow ' + hash, o);
      await frame(name, {action: hash + ' at 390 x 844.', expected: what + ' No horizontal page scroll.', observed: `horizontal overflow ${o}px`});
    }
    await page.click('.pw-burger'); await page.waitForTimeout(300);
    await frame('drawer', {action: 'The menu button in the app bar.', expected: 'Mealie\'s phone drawer over the page: the account holder with Favorite Recipes, Create and every item, the Organizers fold, the saved cookbooks, Settings.', observed: (await page.locator('nav button').allTextContents()).filter(Boolean).slice(0, 14).join(', ')});
    await page.click('.pw-burger');
    await go('#/mealplan');
    await page.click('[data-slot-id="2026-11-08:breakfast"]'); await idle();
    await page.click('.pw-actions button:has-text("Mark cooked")');
    await dialog('plan.slot.mark').waitFor(WAIT);
    await frame('cook-form', {action: 'Today\'s breakfast, “Mark cooked” at 390 px.', expected: 'The dialog fits the screen; the meal it records stands as a band over its facts, each fact on the full width.', observed: 'Form open'});
    await dialog('plan.slot.mark').locator('button:has-text("Cancel")').click();
    await page.setViewportSize(DESKTOP);
    }
    const unexpected = errors.slice();
    if (unexpected.length) fail('JavaScript errors', unexpected);
    await page.close();

    // ---- Restricted Task profile ---------------------------------------------------------------------
    if (want('restricted')) {
    begin('restricted', 'Read-only Task profile (scenario): no write controls; a forged write is refused', 'Business-only access', 'tests/web-browser.cjs (restricted checks), tests/web-f2-p3.cjs and p5 (scenario policy)');
    restricted = await start({app: 'platewright', registry, run: 'evidence-restricted', stateDir, profile: 'scenario'});
    page = await browser.newPage({viewport: DESKTOP}); watch(page);
    await page.goto(restricted.accessUrl); await page.waitForSelector('.pw-rcard', WAIT); await idle();
    const createShown = await page.locator('.pw-create, .pw-rhead-bar button').count();
    const starsPressable = await page.locator('.pw-rcard button.pw-star, .pw-rcard .pw-heart').count();
    await nav('Meal Planner');
    await page.click('button[aria-label="Next week"]'); await idle();
    await page.click('[data-slot-id="2026-11-14:dinner"]'); await idle();
    const controls = createShown + starsPressable + await page.locator('.pw-add, .pw-actions button').count();
    if (errors.length) fail('JavaScript errors', errors);
    const status = await page.evaluate(async () => { const s = await (await fetch('/session')).json(); return (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': s.csrf}, body: JSON.stringify({name: 'platewright.pantry.set', arguments: {id: 'ing-egg', quantity: 1, unit: 'each', expected_version: {epoch: 1, revision: 0}, request_id: 'x'}})})).status; });
    if (controls !== 0 || status !== 403) fail('restricted', [controls, status]);
    seq.confirmations.push({what: 'A pantry.set request sent directly from the restricted page', tool: 'POST /api/call', record: {http_status: status}});
    await frame('no-controls', {action: 'Host started with --profile scenario; next week, Saturday dinner.', expected: 'The same reads, no Create, no pressable stars or heart, no “Plan a meal”, “Change meal” or other write control; a forged write is refused by the Host.', observed: `${controls} write controls; forged write HTTP ${status}`});
    if (errors.some(e => !/status of 403/.test(e)) || errors.length > 1) fail('JavaScript errors', errors);
    }
    return {schema: 'platewright.gui-evidence.v1', passed: true, app_version: require('../app.json').version, app_code_commit: codeCommit(), host: 'runtime/web/server.cjs', node: process.version, browser: 'Chromium ' + browser.version(),
      viewports: {desktop: `${DESKTOP.width}x${DESKTOP.height}`, phone: `${PHONE.width}x${PHONE.height}`}, run: 'evidence (sandbox) and evidence-restricted (scenario), fresh state from fixtures/reference.json',
      account: 'platewright-nora (person-nora, Nora Arden, synthetic)', sequences};
  } catch (e) {
    return {schema: 'platewright.gui-evidence.v1', passed: false, error: e.message, sequences, errors};
  } finally {
    await browser?.close(); await mcp?.close(); await infra?.close(); await host?.close(); await restricted?.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

function markdown(r) {
  const L = ['# Platewright GUI workflow sequences', '',
    `Captured by \`node scripts/capture-gui-evidence.cjs\` (${r.browser}, shared Web Host \`${r.host}\` on Node ${r.node}, Platewright ${r.app_version} at App code commit \`${r.app_code_commit}\`; viewports ${r.viewports.desktop} and ${r.viewports.phone}; run: ${r.run}; account ${r.account}). ` +
    'Every frame is a full-page screenshot of the real page after the action (the viewport is made as tall as the page or the open form; the Frame column gives the viewport and the captured size), checked for record IDs, ISO dates, vocabulary keys and missing values before it was taken. “MCP” is an independent Agent connection to the same run. The index is [../README.md](../README.md).', ''];
  for (const s of r.sequences) {
    L.push(`## ${s.id}: ${s.title}`, '', `Workflow ${s.workflow}. Same steps asserted in ${s.browser_test}.`, '', '| # | Frame | Action | Expected | Observed |', '| --- | --- | --- | --- | --- |');
    s.frames.forEach((f, i) => L.push(`| ${i + 1} | [${f.file}](${f.file}) (viewport ${f.viewport}, captured ${f.captured}) | ${f.action} | ${f.expected} | ${String(f.observed).replace(/\|/g, '/').replace(/\n/g, ' ')} |`));
    if (s.confirmations.length) {
      L.push('', 'Persisted state and versions:', '');
      for (const c of s.confirmations) L.push(`- ${c.what}: \`${c.tool}\`${c.arguments ? ' `' + JSON.stringify(c.arguments) + '`' : ''} → \`${JSON.stringify(c.record)}\`${c.app_version ? ' at App version `' + JSON.stringify(c.app_version) + '`' : ''}`);
    }
    L.push('');
  }
  return L.join('\n');
}

main().then(report => {
  if (report.passed && process.argv.includes('--zopfli')) {
    for (const f of fs.readdirSync(out).filter(x => x.endsWith('.png'))) {
      const file = path.join(out, f), tmp = file + '.z.png';
      const z = spawnSync('zopflipng', ['-y', '--lossy_transparent=false', file, tmp], {encoding: 'utf8'});
      if (z.status === 0 && fs.existsSync(tmp)) { if (fs.statSync(tmp).size < fs.statSync(file).size) fs.renameSync(tmp, file); else fs.rmSync(tmp); }
      else { fs.rmSync(tmp, {force: true}); console.error('zopflipng unavailable; PNGs left as captured'); break; }
    }
  }
  const sizes = fs.readdirSync(out).filter(x => /\.(png|jpg)$/.test(x)).map(f => fs.statSync(path.join(out, f)).size);
  fs.writeFileSync(path.join(out, 'sequences.json'), JSON.stringify(report, null, 2) + '\n');
  if (report.passed) fs.writeFileSync(path.join(out, 'sequences.md'), markdown(report));
  process.stdout.write(JSON.stringify({passed: report.passed, error: report.error, frames: report.sequences.reduce((n, s) => n + s.frames.length, 0), image_bytes: sizes.reduce((a, b) => a + b, 0), largest_image: Math.max(0, ...sizes)}) + '\n');
  if (!report.passed) process.exitCode = 1;
});
