'use strict';
// Browser acceptance for Platewright's web interface (not part of `npm test`; needs the repository's
// pinned Playwright: `npm ci && npx playwright install chromium` at the repository root).
// Starts the shared Web Host for a fresh run, clicks through the real controls and confirms each
// result with an independent Agent MCP connection to the same run.
//   node tests/web-browser.cjs [--runtime DIR] [--output DIR]   (screenshots and report.json in DIR)
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const locate = require('../scripts/locate.cjs');
const runtime = locate.runtimeDir();
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [path.dirname(runtime)]}));
const registry = path.join(locate.packageDir, 'web.registry.json');
const out = locate.option('output') || path.join(path.dirname(runtime), '.artifacts/web/platewright');
const P = 'platewright.';
const HOSTILE = '<img src=x onerror="window.__pwned=1">Zoë & "Co"';
const WAIT = {timeout: 20000};
const {unreadable} = require('../scripts/check-fixtures.cjs');

// Areas: the checks of main() are grouped by the page area they exercise, each region opened by a line
// "// ---- area: <name> ----" (recipes-home, recipe-page, frame, planner, shopping, pantry, household, activity, shared);
// a page group edits only the regions of its area.
async function main() {
  // ---- area: shared ----
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'platewright-browser-'));
  const checks = [], errors = [];
  const check = (name, ok, detail) => { checks.push({name, passed: !!ok, ...(ok ? {} : {detail})}); if (!ok) throw new Error(name + ' ' + JSON.stringify(detail ?? '')); };
  let host, restricted, browser, mcp, infra;
  try {
    host = await start({app: 'platewright', registry, run: 'browser', stateDir, profile: 'sandbox'});
    mcp = new Client('platewright', 'agent', 'browser', stateDir, 'platewright-browser-check', {registry});
    await mcp.initialize();
    browser = await chromium.launch();
    const page = await browser.newPage({viewport: {width: 1280, height: 900}});
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    const idle = () => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && !document.querySelector('#records .empty h3')?.textContent.startsWith('Loading') && !document.querySelector('.pw-panel[aria-busy="true"]'), null, WAIT);
    // The plan form's recipe picker: type, then choose the option.
    const pickRecipe = async (form, query, id, nth = 0) => { await form.locator('input[aria-label="Find a recipe"]').nth(nth).fill(query); await form.locator(`[role=option][data-recipe-id="${id}"]`).first().click(); };
    // The drawer: on a phone it is an overlay the menu button opens (Mealie's temporary drawer).
    const nav = async label => { if (await page.evaluate(() => innerWidth <= 760 && !document.body.classList.contains('pw-drawer-open'))) await page.click('.pw-burger');
      await page.click(`nav button:has-text("${label}")`); await idle(); };
    const openList = async () => { await page.click('.pw-listcard'); await idle(); };
    // A form is a dialog, or a page of its own for the cook form; both carry the tool they send.
    const dialog = op => page.locator(`:is(dialog,section)[data-operation="${op}"]`);
    // A meal opens in a sheet over the week; it is closed before the page behind it is used.
    const sheet = page.locator('dialog.pw-sheet[open]');
    const closeSheet = async () => { if (await sheet.count()) { await sheet.locator('header button:has-text("Close")').click(); await page.locator('dialog.pw-sheet').waitFor({state: 'detached', ...WAIT}); } };
    const box = loc => loc.evaluate(e => { const r = e.getBoundingClientRect(); return {x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height)}; });
    const submit = async op => { await dialog(op).locator('button[type=submit]').click(); };
    const closed = op => dialog(op).waitFor({state: 'detached', ...WAIT});
    const shot = async name => { await page.screenshot({path: path.join(out, name + '.png'), fullPage: false}); };
    // What a person reads in a view: no record IDs, slot IDs, ISO dates, vocabulary keys or missing values.
    const readable = async where => {
      const lines = (await page.locator('#app').innerText()).split('\n').map(x => x.trim()).filter(Boolean);
      const bad = lines.map(unreadable).filter(Boolean);
      check(`${where}: the page shows names, dates and words, not IDs or keys`, !bad.length, bad.slice(0, 5));
    };
    // What a person can see and reach: an element is shown when it is rendered with a box (computed
    // display, client rects, width and height), and reachable when its control takes focus.
    const shown = loc => loc.evaluate(e => { const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0 && r.width > 0 && r.height > 0; });
    const reachable = loc => loc.evaluate(e => { const c = e.matches('input,select,textarea,button') ? e : e.querySelector('input,select,textarea,button'); if (!c) return false; c.focus(); const ok = document.activeElement === c; c.blur(); return ok; });
    // Elements a form hides with the hidden attribute that are still rendered or take focus.
    const hiddenLeaks = form => form.evaluate(d => [...d.querySelectorAll('[hidden]')].filter(e => {
      if (e.getClientRects().length || getComputedStyle(e).display !== 'none') return true;
      return [...e.querySelectorAll('input,select,textarea,button')].some(c => { c.focus(); const got = document.activeElement === c; c.blur(); return got; });
    }).map(e => e.textContent.trim().slice(0, 40) || e.tagName));
    const seen = async locs => Promise.all(locs.map(async l => [await shown(l), await reachable(l)]));

    await page.goto(host.accessUrl);
    await page.waitForSelector('.pw-rcard', WAIT); await idle();
    check('Host serves the App page; the access fragment is removed and the page opens on the recipe box (Mealie\'s home) at #/recipes',
      (await page.title()).startsWith('Platewright') && !page.url().includes('access=') && page.url().endsWith('#/recipes'), page.url());
    // ---- area: frame ----
    // Mealie's frame: an app bar of 48 px (drawer button, name, search pill), the 256 px drawer below it with the
    // account holder, Create and the items in Mealie's order, and one content container.
    const bookNames = (await mcp.call(P + 'cookbooks.list', {})).cookbooks.map(b => b.name);
    await page.waitForSelector('.pw-nav-books:not([aria-busy])', {state: 'attached', ...WAIT});
    const drawerItems = (await page.locator('.sidebar .pw-nav-rail button:visible').allInnerTexts()).map(t => t.trim());
    check('The drawer lists Mealie\'s items in order, then each cookbook, the archive, Pantry and Settings',
      JSON.stringify(drawerItems) === JSON.stringify(['Recipes', 'Recipe Finder', 'Meal Planner', 'Shopping Lists', 'Timeline', 'Cookbooks', 'Organizers',
        ...bookNames, 'Archived recipes', 'Pantry', 'Settings']) &&
      await page.locator('.sidebar .pw-nav-rail button:visible svg').count() >= drawerItems.length &&
      await page.locator('.sidebar .pw-nav-favorites').innerText() === 'Favorite Recipes' &&
      await page.locator('.sidebar .pw-create button').innerText().then(t => t.includes('Create')), drawerItems);
    await page.click('.pw-create button');
    const createMenu = await page.locator('.pw-menu').innerText();
    check('Create opens a menu of what can be created', ['Recipe', 'Meal', 'Shopping list item', 'Pantry item', 'Cookbook'].every(x => createMenu.includes(x)), createMenu);
    await page.click('.pw-create button');
    await nav('Meal Planner');
    check('The week opens on the loaded week at #/mealplan', (await page.textContent('.pw-bar h3')).includes('2 Nov') && page.url().endsWith('#/mealplan'), page.url());
    // ---- area: planner ----
    // The current week opens on today: the days before it fold into one line, which opens them.
    const firstDay = await page.locator('.pw-day').first().getAttribute('data-date');
    const fold = page.locator('.pw-past');
    check('The current week opens on today, the earlier days folded into one line', firstDay === '2026-11-08' && await fold.count() === 1 && await fold.getAttribute('aria-expanded') === 'false' && /11 meals/.test(await fold.innerText()), [firstDay, await fold.count()]);
    await fold.click(); await idle();
    check('The folded line opens the earlier days', await page.locator('.pw-day').count() === 7 && await page.locator('.pw-day').first().getAttribute('data-date') === '2026-11-02');
    const dayBoxes = await page.locator('.pw-day').evaluateAll(els => els.slice(0, 2).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.left), Math.round(r.width)]; }));
    const mealPicture = await box(page.locator('.pw-day .pw-slot .pw-thumb').first());
    check('The days are cards two across, each meal with a picture of at least 100 px', dayBoxes[0][0] === dayBoxes[1][0] && dayBoxes[1][1] > dayBoxes[0][1] + dayBoxes[0][2] - 2 && mealPicture.w >= 100 && mealPicture.h >= 100, [dayBoxes, mealPicture]);
    await page.locator('.pw-past').click(); await idle();
    // Plan cards: a meal-type chip, servings and the dish's tile.
    const dinnerCard = page.locator('[data-slot-wrap="2026-11-08:dinner"]');
    const dinnerPic = await box(dinnerCard.locator('.pw-slot .pw-thumb'));
    check('A meal shows its type above a horizontal card with the dish\'s picture (125 × 150), and its servings under it', await dinnerCard.locator('.pw-meal.dinner').count() === 1 && (await dinnerCard.locator('.pw-servrow').innerText()).includes('Serves 4') && dinnerPic.w === 125 && dinnerPic.h >= 150, dinnerPic);
    // The first block of the current week: "This week", from the App's own reads.
    const shop0 = (await mcp.call(P + 'shopping.get', {})).list;
    const panel = page.locator('#records .pw-panel');
    const panelText = await panel.innerText();
    const needed0 = shop0.lines.filter(l => l.state === 'needed').length;
    check('In the current week This week follows the days: today\'s meals, the list to buy with its stale notice, what expires before use, what was cooked most',
      await panel.locator('[data-panel=today] .pw-prow-mini').count() === 3 && (await panel.locator('[data-panel=shopping] .pw-big').innerText()) === String(needed0) &&
      (await panel.locator('[data-panel=shopping]').innerText()).includes('changed since') &&
      shop0.expiring_before_use.every(o => panelText.includes(o.name)) && await panel.locator('[data-panel=cooked] .pw-prow-mini').count() > 0, panelText.slice(0, 400));
    // ---- area: frame ----
    // The frame: a top bar across the whole page (name, search, the account holder and the household), the side
    // rail below it, and one content column: This week above the days, the days two across with their pictures.
    const foot = (await page.locator('.sidebar .pw-account').innerText()).replace(/\s+/g, ' ').trim();
    const statusShown = await shown(page.locator('#status'));
    check('The drawer starts with the account holder and the household, and no status line shows while nothing was written', foot.includes('Nora') && foot.includes('Arden-Okafor household') && !statusShown, [foot, statusShown]);
    const [topBar, rail, panelBox, firstDayBox] = [await box(page.locator('.toolbar')), await box(page.locator('.sidebar')), await box(panel), await box(page.locator('.pw-day').first())];
    check('An app bar of 48 px spans the page with the drawer button, the name and the search; the drawer (256 px) starts below it',
      topBar.x === 0 && topBar.y === 0 && topBar.w === 1280 && topBar.h === 48 && await page.locator('.toolbar .brand h1').innerText() === 'Platewright' && await page.locator('.toolbar .pw-burger').count() === 1 &&
      await page.locator('.toolbar input[type=search]').count() === 1 && rail.x === 0 && rail.y === topBar.h && rail.w === 256, [topBar, rail]);
    const lastDayBox = await box(page.locator('.pw-day').last()), bannerBox = await box(page.locator('.pw-weekbar'));
    check('One content column: the day cards start straight under the week banner and This week follows the days, nothing stands beside the list',
      panelBox.y > lastDayBox.y + lastDayBox.h - 2 && firstDayBox.y < bannerBox.y + bannerBox.h + 120 && firstDayBox.y < 900 && panelBox.w > 900 && !(await shown(page.locator('.detail'))), [panelBox, firstDayBox, bannerBox]);
    const dayHead = await page.locator('.pw-day.today > header').evaluate(e => getComputedStyle(e).borderLeftWidth);
    check('Each day is headed by a card with a left border, the week by a banner', dayHead === '4px' && await shown(page.locator('.pw-weekbar')), dayHead);
    check('This week is a statistics card: its figures side by side as tiles', await panel.locator('.pw-stats .pw-stat').count() === 5 && new Set(await panel.locator('.pw-stats .pw-stat').evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)))).size === 1);
    await readable('Meal plan with This week');
    await shot('01-week-1280');

    // ---- area: planner ----
    // Earlier meals keep the plan they started from: a meal another member cleared, one they changed
    // and one a guest joined show what was planned before.
    const back = async weeks => { for (let i = 0; i < weeks; i++) { await page.click('button[aria-label="Previous week"]'); await idle(); } };
    const slotHistory = async id => { await page.click(`[data-slot-id="${id}"]`); await idle(); await sheet.waitFor(WAIT); return sheet.locator('.pw-history').innerText(); };
    await back(10);
    const cleared = await slotHistory('2026-08-29:dinner');
    check('A meal opens in a sheet over the week, which stays in place behind it', await sheet.locator('.pw-slot-detail h2').count() === 1 && await shown(page.locator('.pw-days')) && await page.getAttribute('[data-slot-id="2026-08-29:dinner"]', 'aria-pressed') === 'true');
    await shot('01b-cleared-meal-1280');
    check('A meal without a recipe picture shows the fork-and-knife drawing, not initials', (await page.locator('[data-slot-id="2026-08-29:dinner"] img').getAttribute('src')) === '/illustrations/no-picture.svg' &&
      await page.locator('[data-slot-id="2026-08-29:dinner"] img').evaluate(i => i.complete && i.naturalWidth > 0));
    await closeSheet();
    check('Closing the sheet leaves the week with nothing selected', await page.getAttribute('[data-slot-id="2026-08-29:dinner"]', 'aria-pressed') === 'false');
    await back(2);
    const joined = await slotHistory('2026-08-15:dinner');
    await shot('01d-guest-meal-1280');
    await closeSheet();
    await back(7);
    const changed = await slotHistory('2026-06-28:dinner');
    await shot('01c-changed-meal-1280');
    const planned = text => (/Planned · .*\n.*[A-Za-z]/.exec(text) || [''])[0];
    check('A cleared earlier meal shows what was planned before it was cleared', cleared.startsWith('Cleared') && /Nothing planned/.test(cleared) && planned(cleared) && !/Nothing planned/.test(planned(cleared)), cleared);
    check('A changed earlier meal shows the plan it replaced', /^Cooked/.test(changed) && /Changed · .*Evan|Changed · .*Eli/.test(changed) && /Planned · /.test(changed), changed);
    check('A meal a guest joined shows the plan before the guest', /Guest added[^\n]*\n[^\n]*guests: /.test(joined) && /Planned · [^\n]*\n(?![^\n]*guests)/.test(joined), joined);
    await readable('An earlier week with a meal selected');
    await closeSheet();
    await page.click('.pw-bar button:has-text("This week")'); await idle();

    // Next week: Saturday's dinner shows the guests the check flags. On the real data its stew suits every guest, so
    // another member plans dishes the check flags for two of them first (Pea Pesto has walnuts: Maya's strict tree-nut
    // allergy; Quick Chili has beef: Ines is vegetarian), guests and attendees kept.
    const satRead = await mcp.call(P + 'plan.get', {start: '2026-11-14', end: '2026-11-14'}), sat0 = satRead.slots.find(s => s.id === '2026-11-14:dinner');
    check('Another member\'s plan for Saturday\'s dinner commits (MCP write)', (await mcp.call(P + 'plan.slot.set', {id: sat0.id, dishes: [{recipe_id: 'rec-pea-pesto'}, {recipe_id: 'rec-quick-chili'}], attendees: sat0.attendees,
      guests: sat0.guests, expected_version: satRead.version, request_id: 'browser-saturday-flags'})).status === 'committed');
    await page.click('button[aria-label="Next week"]'); await idle();
    await page.click('[data-slot-id="2026-11-14:dinner"]'); await idle();
    const detail = await sheet.textContent();
    check('A slot shows what the check found for each guest', detail.includes('Maya: Unsafe') && detail.includes('Ines: Unsuitable'), detail.slice(0, 300));
    await readable('Meal plan with a meal selected');
    await shot('02-slot-flags-1280');
    // W4: Saturday's dinner, whose guests have recorded needs, is changed through the form as it opens.
    const saturday = async () => (await mcp.call(P + 'plan.get', {start: '2026-11-14', end: '2026-11-14'})).slots.find(s => s.id === '2026-11-14:dinner');
    const satBefore = await saturday();
    await page.click('.pw-actions button:has-text("Change meal")');
    const satForm = dialog(P + 'plan.slot.set'); await satForm.waitFor(WAIT);
    await submit(P + 'plan.slot.set'); await closed(P + 'plan.slot.set'); await idle();
    const satAfter = await saturday();
    check('Changing a meal whose guests have recorded needs commits; guests, needs and dishes read back unchanged (MCP read)',
      JSON.stringify(satAfter.guests) === JSON.stringify(satBefore.guests) && satBefore.guests.some(g => g.constraints.length) &&
      JSON.stringify(satAfter.dishes) === JSON.stringify(satBefore.dishes) && satAfter.history.length === satBefore.history.length + 1 &&
      satAfter.history.at(-1).action === 'replaced', satAfter.history.at(-1));

    // W4: plan Tuesday's breakfast with a guest whose name is hostile text.
    await closeSheet();
    await page.click('button[aria-label^="Plan a meal on Tuesday"]');
    const plan = dialog(P + 'plan.slot.set'); await plan.waitFor(WAIT);
    // A dish shows the fields of its kind only: Recipe and Servings for a recipe, From and Portions for
    // leftovers; the other kind's fields are not rendered, cannot take focus and are not sent.
    const planBox = await box(plan), dishesBox = await box(plan.locator('.fields > :nth-child(2)')), whoBox = await box(plan.locator('.fields > :nth-child(3)'));
    const planBar = await plan.locator('form > h2').evaluate(e => getComputedStyle(e).backgroundColor), planActs = await plan.locator('.form-actions button').evaluateAll(b => b.map(x => [x.textContent, Math.round(x.getBoundingClientRect().left)]));
    check('The plan form is Mealie\'s planner dialog: a coloured title bar, one column, Cancel at the left and the action at the right',
      planBox.w <= 760 && whoBox.y > dishesBox.y && planBar !== 'rgba(0, 0, 0, 0)' && planActs[0][0] === 'Cancel' && planActs[1][1] > planActs[0][1] + 200, [planBox, planBar, planActs]);
    const dish = plan.locator('[data-dish]').first();
    const recipeFields = [dish.locator('.r').nth(0), dish.locator('.r').nth(1)], leftoverFields = [dish.locator('label.l').nth(0), dish.locator('label.l').nth(1)];
    const asRecipe = [await seen(recipeFields), await seen(leftoverFields), await hiddenLeaks(plan)];
    check('A recipe dish shows Recipe and Servings; From and Portions are not rendered and cannot take focus',
      JSON.stringify(asRecipe) === JSON.stringify([[[true, true], [true, true]], [[false, false], [false, false]], []]), asRecipe);
    await dish.locator('select[aria-label="Dish kind"]').selectOption('leftovers');
    const asLeftovers = [await seen(recipeFields), await seen(leftoverFields), await hiddenLeaks(plan)];
    check('A leftovers dish shows From and Portions; Recipe and Servings are not rendered and cannot take focus',
      JSON.stringify(asLeftovers) === JSON.stringify([[[false, false], [false, false]], [[true, true], [true, true]], []]), asLeftovers);
    await dish.locator('select[aria-label="Dish kind"]').selectOption('recipe');
    await plan.locator('select').nth(0).selectOption('breakfast');
    await pickRecipe(plan, 'banana', 'rec-banana-oatmeal-pancakes-lentils');
    check('The picker shows the chosen recipe as a card', (await plan.locator('.pw-chosen').first().innerText()).includes('Banana Oatmeal Pancakes with Lentils'));
    await plan.locator('button:has-text("+ Add a guest")').click();
    await plan.locator('input[aria-label="Guest name"]').fill(HOSTILE);
    await plan.locator('select[aria-label="Guest need"]').selectOption('allergy');
    const needValue = plan.locator('[data-guest] select').last();
    check('A guest need of kind allergy shows its allergen choice', (await seen([needValue]))[0].join() === 'true,true');
    await needValue.selectOption('egg');
    await plan.locator('button:has-text("Add need")').click();
    await page.waitForFunction(() => /: Unsafe/.test(document.querySelector('dialog[open] .pw-chosen')?.textContent || ''), null, WAIT);
    check('The chosen recipe\'s card shows how it checks for the table, the guest included', (await plan.locator('.pw-chosen').first().innerText()).includes(HOSTILE + ': Unsafe'));
    await submit(P + 'plan.slot.set'); await closed(P + 'plan.slot.set'); await idle();
    let slot = (await mcp.call(P + 'plan.get', {start: '2026-11-10', end: '2026-11-10'})).slots.find(s => s.id === '2026-11-10:breakfast');
    check('After a write the status shows as a banner saying it was saved', await shown(page.locator('#status')) && (await page.textContent('#status')).startsWith('Saved'), await page.textContent('#status'));
    check('Planning a meal in the page commits the slot (MCP read)', slot && slot.state === 'planned' && slot.dishes.length === 1 && slot.dishes[0].kind === 'recipe' && slot.dishes[0].recipe_id === 'rec-banana-oatmeal-pancakes-lentils' && slot.dishes[0].leftovers_of === undefined && slot.guests[0].name === HOSTILE, slot);
    check('Hostile text is shown as text, never as markup', await page.locator('.pw-slot-detail').innerText().then(t => t.includes(HOSTILE)) && await page.locator('img').evaluateAll(imgs => imgs.length > 0 && imgs.every(i => (i.src.startsWith(location.origin + '/pictures/') || i.src.startsWith(location.origin + '/illustrations/')) && i.complete && i.naturalWidth > 0)) && !(await page.evaluate(() => window.__pwned)));
    await shot('03-planned-with-guest-1280');

    // W4: guests with any name the schema accepts. The page gives each new guest an ID of its own, so
    // names in any script, a 120-character name, emoji, punctuation alone and two guests with one name
    // all commit; an existing guest keeps the ID the App returned when the meal is changed again.
    const LONG = ('Bartholomew Featherstonehaugh ').repeat(5).slice(0, 119) + 'z';
    const NAMES = ['李雷', '韩梅梅', LONG, 'Zoë 🎉🍰', '?!…', 'Sam', 'Sam'];
    await closeSheet();
    await page.click('button[aria-label^="Plan a meal on Wednesday"]');
    const many = dialog(P + 'plan.slot.set'); await many.waitFor(WAIT);
    await many.locator('select').nth(0).selectOption('lunch');
    await pickRecipe(many, 'banana', 'rec-banana-oatmeal-pancakes-lentils');
    for (const name of NAMES) {
      await many.locator('button:has-text("+ Add a guest")').click();
      await many.locator('input[aria-label="Guest name"]').last().fill(name);
    }
    await submit(P + 'plan.slot.set'); await closed(P + 'plan.slot.set'); await idle();
    const lunch = async () => (await mcp.call(P + 'plan.get', {start: '2026-11-11', end: '2026-11-11'})).slots.find(s => s.id === '2026-11-11:lunch');
    slot = await lunch();
    const ids = slot ? slot.guests.map(g => g.guest_id) : [];
    check('Guests named in any script, at 120 characters, with emoji, punctuation alone or one name twice all commit, each with an ID of its own (MCP read)',
      slot && slot.state === 'planned' && JSON.stringify(slot.guests.map(g => g.name)) === JSON.stringify(NAMES) && new Set(ids).size === NAMES.length, slot && slot.guests);
    await page.click('.pw-actions button:has-text("Change meal")');
    const again = dialog(P + 'plan.slot.set'); await again.waitFor(WAIT);
    await again.locator('button:has-text("+ Add a guest")').click();
    await again.locator('input[aria-label="Guest name"]').last().fill('Sam');
    await submit(P + 'plan.slot.set'); await closed(P + 'plan.slot.set'); await idle();
    slot = await lunch();
    const ids2 = slot.guests.map(g => g.guest_id);
    check('Changing the meal keeps each guest\'s ID and gives the new guest a fresh one (MCP read)',
      ids2.length === NAMES.length + 1 && JSON.stringify(ids2.slice(0, NAMES.length)) === JSON.stringify(ids) && !ids.includes(ids2.at(-1)) && slot.guests.at(-1).name === 'Sam', ids2);
    await readable('A meal with guests named in several scripts');
    await shot('03b-guests-any-name-1280');
    // A name longer than the schema allows is stopped in the form with a message that counts as the schema does.
    await page.click('.pw-actions button:has-text("Change meal")');
    const long = dialog(P + 'plan.slot.set'); await long.waitFor(WAIT);
    await long.locator('input[aria-label="Guest name"]').first().fill('🎉'.repeat(61));
    await submit(P + 'plan.slot.set');
    await page.waitForFunction(() => document.querySelector('dialog[data-operation="platewright.plan.slot.set"] .form-error')?.textContent, null, WAIT);
    const said = await long.locator('.form-error').textContent();
    check('A guest name over the limit is refused in the form with a true message, and nothing is written', /at most 120 characters \(an emoji/.test(said) && JSON.stringify((await lunch()).guests.map(g => g.guest_id)) === JSON.stringify(ids2), said);
    await long.locator('button:has-text("Cancel")').click(); await closed(P + 'plan.slot.set');

    // W4: mark Monday's dinner skipped.
    await closeSheet();
    await page.click('[data-slot-id="2026-11-09:dinner"]'); await idle();
    await page.click('.pw-actions button:has-text("Mark skipped")');
    await submit(P + 'plan.slot.mark'); await closed(P + 'plan.slot.mark'); await idle();
    slot = (await mcp.call(P + 'plan.get', {start: '2026-11-09', end: '2026-11-09'})).slots.find(s => s.id === '2026-11-09:dinner');
    check('Marking a meal skipped commits (MCP read)', slot.state === 'skipped', slot.state);

    // Mealie's − and + beside the Serves chip of a planned meal set the dish's servings with the meal's write.
    await closeSheet();
    const thu = async () => (await mcp.call(P + 'plan.get', {start: '2026-11-12', end: '2026-11-12'})).slots.find(s => s.id === '2026-11-12:dinner');
    const thu0 = await thu(), more = page.locator('[data-slot-wrap="2026-11-12:dinner"] .pw-sstep[aria-label^="More servings"]').first();
    await more.click(); await idle();
    const thu1 = await thu();
    check('+ beside Serves sets the dish\'s servings one higher through the meal\'s write; guests, attendees and the other dishes stay (MCP read)',
      thu1.dishes[0].servings === thu0.dishes[0].servings + 1 && thu1.dishes[0].servings_source === 'explicit' && JSON.stringify(thu1.attendees) === JSON.stringify(thu0.attendees) &&
      JSON.stringify(thu1.guests) === JSON.stringify(thu0.guests) && thu1.dishes.length === thu0.dishes.length && (await page.locator('[data-slot-wrap="2026-11-12:dinner"] .pw-servrow').innerText()).includes('Serves ' + thu1.dishes[0].servings), [thu0.dishes, thu1.dishes]);
    await page.locator('[data-slot-wrap="2026-11-12:dinner"] .pw-sstep[aria-label^="Fewer servings"]').first().click(); await idle();
    check('− beside Serves sets it back (MCP read)', (await thu()).dishes[0].servings === thu0.dishes[0].servings);
    const skippedStep = page.locator('[data-slot-wrap="2026-11-09:dinner"] .pw-sstep').first();
    check('A meal that can no longer change has its − and + disabled, the reason as the tooltip', await skippedStep.isDisabled() && /skipped/.test(await skippedStep.getAttribute('title')), await skippedStep.getAttribute('title'));

    // ---- area: shopping ----
    // W5: the shopping list; tick a line with its checkbox.
    await closeSheet();
    await nav('Shopping list');
    const shoppingLists = (await mcp.call(P + 'shopping.lists.get', {})).lists;
    const listCards = await page.locator('.pw-listcard').evaluateAll(cards => cards.map(c => [c.dataset.listId, c.innerText]));
    check('Shopping Lists opens every list as a card with its name and count, current list first',
      page.url().endsWith('#/shopping-lists') && shoppingLists[0].main && listCards.length === shoppingLists.length &&
      listCards.every(([id, text], i) => id === shoppingLists[i].id && text.includes(shoppingLists[i].name) && text.includes(shoppingLists[i].needed_count + ' to buy')) &&
      listCards[0][1].includes('changed since') && (await page.locator('.pw-title h2').innerText()) === 'Shopping Lists', listCards);
    await openList();
    // The address follows the view in a task after the drawing (scheduleSync); on a loaded machine that can come after
    // idle, so the check waits for it (up to WAIT) instead of reading the address at once.
    const urlIs = end => page.waitForFunction(e => location.href.endsWith(e), end, WAIT).catch(() => {});
    await urlIs('#/shopping-lists/current');
    check('The list opens on its own page at #/shopping-lists/current with a way back to all lists', page.url().endsWith('#/shopping-lists/current') && await shown(page.locator('.pw-listhead .pw-back')));
    const rowBox = await box(page.locator('.pw-row.needed').first());
    check('The list is one column at the full content width (rows of 900 px and more at 1280 px)', rowBox.w >= 900 && !(await shown(page.locator('.detail'))), rowBox);
    check('The list says it is stale', (await page.textContent('.pw-banner')).includes('changed since'));
    check('The list header has no second Add item: the field under it is the one way to add', await page.locator('.pw-listhead button:has-text("Add item")').count() === 0 && await page.locator('.pw-quickadd').count() === 1);
    // The first line still to buy other than sl-0001 (the lettuce for Monday's tacos, which later checks read as a line to buy).
    const lineId = await page.locator('.pw-row.needed:not([data-line-id="sl-0001"])').first().getAttribute('data-line-id');
    await page.locator(`.pw-row[data-line-id="${lineId}"] input[type=checkbox]`).click(); await idle();
    check('Ticking a line commits (MCP read)', (await mcp.call(P + 'shopping.get', {})).list.lines.find(l => l.id === lineId).state === 'ticked');
    // The labels in the shopping read replace ingredient aisles. Match every group and row in order.
    const shoppingGroups = await page.locator('.pw-list-group').evaluateAll(els => els.map(e => [e.dataset.labelId || null,
      e.querySelector('h4 span').innerText, e.querySelector('rect').getAttribute('fill'), [...e.querySelectorAll('.pw-row')].map(r => r.dataset.lineId)]));
    const shop1 = (await mcp.call(P + 'shopping.get', {})).list, byLine = new Map(shop1.lines.map(l => [l.id, l]));
    const expectedShoppingGroups = shop1.groups.map(g => [g.label_id, g.label_id ? g.name : 'No Label', g.color,
      g.line_ids.filter(id => byLine.get(id).state === 'needed')]).filter(g => g[3].length);
    check('Still to buy follows label order, colour and membership, including every needed line once',
      shoppingGroups.length > 0 && JSON.stringify(shoppingGroups) === JSON.stringify(expectedShoppingGroups) &&
      shoppingGroups.every(([label, , , ids]) => ids.every(id => byLine.get(id).label_id === label)) &&
      shoppingGroups.flatMap(g => g[3]).length === shop1.lines.filter(l => l.state === 'needed').length, shoppingGroups);
    check('The basket is folded with its count', await page.locator('.pw-basket').evaluate(d => !d.open && d.querySelector('summary').textContent.includes('In the basket · 3')));
    const cilantro = await page.locator('.pw-row[data-line-id="sl-0001"]').innerText();
    check('Each line names the dishes it is for', cilantro.includes('Terrific Bean Taco · Mon 9 Nov dinner'), cilantro);
    await page.click('.pw-basket summary');
    await page.click(`.pw-row[data-line-id="${lineId}"]`); await idle();
    check('An item opens on its own page in place of the list, with a way back', await shown(page.locator('.detail .pw-back')) && !(await shown(page.locator('.collection'))));
    await readable('Shopping list with an item selected');
    await shot('04-shopping-1280');
    await page.click('.detail .pw-back'); await idle();
    check('Back shows the list again', await shown(page.locator('.pw-quickadd')) && !(await shown(page.locator('.detail'))));

    // A lost response: the server commits, the page sees a network failure; sending the unchanged form
    // again reuses the request ID and nothing is added twice.
    // The field at the top of the list opens the add form with what was typed.
    await page.fill('.pw-quickadd input', 'Paper napkins'); await page.click('.pw-quickadd button');
    const add = dialog(P + 'shopping.item.set'); await add.waitFor(WAIT);
    check('The field at the top of the list opens the add form with the text typed', await add.locator('input[placeholder^="e.g."]').inputValue() === 'Paper napkins');
    let dropped = false;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (!dropped && body.name === P + 'shopping.item.set') { dropped = true; await route.fetch(); return route.abort('connectionreset'); }
      return route.continue();
    });
    await submit(P + 'shopping.item.set');
    await page.waitForFunction(() => document.querySelector('dialog[data-operation="platewright.shopping.item.set"] .form-error')?.textContent, null, WAIT);
    await page.unroute('**/api/call');
    await submit(P + 'shopping.item.set'); await closed(P + 'shopping.item.set'); await idle();
    const napkins = (await mcp.call(P + 'shopping.get', {})).list.lines.filter(l => l.text === 'Paper napkins');
    check('A retried form after a lost response commits once (same request ID)', dropped && napkins.length === 1, napkins.length);
        check('After Add item the page shows the item just added, not the line selected before',
      await page.textContent('.detail h2') === 'Paper napkins' && await shown(page.locator('.detail h2')) && await page.getAttribute(`.pw-row[data-line-id="${napkins[0].id}"]`, 'aria-pressed') === 'true' &&
      await page.getAttribute(`.pw-row[data-line-id="${lineId}"]`, 'aria-pressed') === 'false', await page.textContent('.detail h2'));
    // Both pencils edit the line. A plan amount stays read-only. The row still opens the item's page.
    await page.click('.detail .pw-back'); await idle();
    await page.click(`.pw-row[data-line-id="${napkins[0].id}"] .edit`);
    const editLine = dialog(P + 'shopping.item.set'); await editLine.waitFor(WAIT);
    check('The pencil on a row added by hand opens its edit dialog', (await editLine.locator('h2').innerText()) === 'Edit item' && await editLine.locator('input[type=number]').inputValue() === String(napkins[0].quantity));
    await editLine.locator('button:has-text("Cancel")').click(); await closed(P + 'shopping.item.set');
    await page.click('.pw-row[data-line-id="sl-0001"] .edit'); await idle();
    await editLine.waitFor(WAIT);
    check('A plan line pencil offers Label and Move to list while leaving its amount to the plan',
      await editLine.locator('select[aria-label="Label"]').isVisible() && await editLine.locator('select[aria-label="Move to list"]').isVisible() &&
      await editLine.locator('input[type=number]').count() === 0 && (await editLine.innerText()).includes(byLine.get('sl-0001').name));
    await editLine.locator('button:has-text("Cancel")').click(); await closed(P + 'shopping.item.set');
    await page.click('.pw-row[data-line-id="sl-0001"] strong'); await idle();
    await urlIs('#/shopping-lists/current/sl-0001');
    check('A line from the plan opens the line\'s page', await shown(page.locator('.detail .pw-page h2')) && page.url().endsWith('#/shopping-lists/current/sl-0001'), page.url());
    await page.click('.detail .pw-back'); await idle();

    // ---- area: pantry ----
    // W5: pantry; a stale form shows the conflict, then a fresh one saves.
    await nav('Pantry');
    // Counts per freshness group, rows tinted by status, a "Used up" button on each row in stock.
    const pantry0 = (await mcp.call(P + 'pantry.list', {include_out: true})).items;
    const summary = await page.locator('.pw-summary').innerText();
    const freshCount = pantry0.filter(i => i.state === 'in_stock' && i.freshness === 'fresh').length, soon = pantry0.filter(i => i.state === 'in_stock' && i.freshness === 'use_soon').length;
    check('The pantry heads its list with counts per freshness group', summary.includes(freshCount + ' fresh') && summary.includes(soon + ' use soon'), summary);
    check('Rows past use-by and to use soon are tinted', await page.locator('.pw-prow.expired').count() >= 1 && await page.locator('.pw-prow.use_soon').count() === soon);
    // Mealie's Foods table tools: a search field above the table and sorting on its headers.
    await page.fill('.pw-dsearch', 'egg'); await idle();
    const eggRows = await page.locator('.pw-dtable [data-item-id] strong').allInnerTexts();
    check('The search above the pantry table narrows it as one types, keeping the focus', eggRows.length > 0 && eggRows.every(t => /egg/i.test(t)) && eggRows.length === pantry0.filter(i => /egg/i.test(i.name)).length &&
      await page.evaluate(() => document.activeElement?.classList.contains('pw-dsearch')), eggRows);
    await page.fill('.pw-dsearch', ''); await idle();
    await page.click('.pw-prow.head button[aria-label="Sort by quantity"]'); await idle();
    await page.click('.pw-prow.head button[aria-label="Sort by quantity"]'); await idle();
    const byQty = await page.locator('.pw-dtable [data-item-id]').evaluateAll(els => els.map(e => e.dataset.itemId));
    const qtyOf = new Map(pantry0.map(i => [i.ingredient_id, i.state === 'out' ? -1 : i.quantity]));
    check('A header sorts the table by its column, again the other way round', byQty.length === pantry0.length && byQty.every((id, i) => i === 0 || qtyOf.get(byQty[i - 1]) >= qtyOf.get(id)) &&
      await page.getAttribute('.pw-prow.head [role=columnheader]:has(button[aria-label="Sort by quantity"])', 'aria-sort') === 'descending', byQty.slice(0, 5));
    await page.click('.pw-prow.head button[aria-label="Sort by ingredient"]'); await idle();
    const byName = await page.locator('.pw-dtable [data-item-id] strong').allInnerTexts();
    check('Sorting by ingredient gives the names in order', JSON.stringify(byName) === JSON.stringify([...byName].sort((a, b) => a.localeCompare(b))), byName.slice(0, 5));
    await page.click('[data-item-id="ing-lime"] button[aria-label="Edit Lime"]');
    const editStock = dialog(P + 'pantry.set'); await editStock.waitFor(WAIT);
    check('The pencil on a pantry row opens its stock dialog', (await editStock.locator('h2').innerText()) === 'Update Lime');
    await editStock.locator('button:has-text("Cancel")').click(); await closed(P + 'pantry.set');
    await nav('Pantry');
    await page.locator('.pw-summary button').first().click(); await idle();
    check('A freshness count brings the grouped table back', await page.locator('.pw-prow.ghead').count() >= 3 && await page.getAttribute('.pw-prow.head [role=columnheader]:has(button[aria-label="Sort by ingredient"])', 'aria-sort') === 'none');
    // "Used up" on a row: the confirmation names the item. Changed on 29 Dec 2026 (the click-through audit, finding 2):
    // the old checks expected any other write (here to the limes) to make this confirmation fail with "close and
    // refresh"; now a write that does not touch the item is saved, and only a change to the item itself refuses it,
    // saying what changed.
    const tofuRow = page.locator('[data-item-id="ing-tofu-firm"]');
    await tofuRow.locator('button:has-text("Used up")').click();
    const used = dialog(P + 'pantry.set'); await used.waitFor(WAIT);
    check('The row\'s Used up asks first and names the item', (await used.locator('h2').innerText()) === 'Mark Firm tofu used up?');
    const vu = (await mcp.call(P + 'pantry.list', {})).version;
    await mcp.call(P + 'pantry.set', {id: 'ing-tofu-firm', quantity: 300, unit: 'g', expected_version: vu, request_id: 'mcp-tofu-row'});
    await submit(P + 'pantry.set');
    await page.waitForFunction(() => document.querySelector('dialog[data-operation="platewright.pantry.set"] .form-error')?.dataset.code, null, WAIT);
    const usedMsg = await used.locator('.form-error').textContent();
    check('A row\'s Used up after the same item changed elsewhere says what changed and writes nothing (MCP read)', await used.locator('.form-error').getAttribute('data-code') === 'stale_version' &&
      /Firm tofu.*changed elsewhere.*300 g/.test(usedMsg) && (await mcp.call(P + 'pantry.list', {})).items.find(i => i.ingredient_id === 'ing-tofu-firm').state === 'in_stock', usedMsg);
    await used.locator('button:has-text("Cancel")').click(); await closed(P + 'pantry.set');
    await page.click('.toolbar button:has-text("Refresh")'); await idle();
    await page.locator('[data-item-id="ing-tofu-firm"] button:has-text("Used up")').click(); await used.waitFor(WAIT);
    const vl = (await mcp.call(P + 'pantry.list', {})).version;
    await mcp.call(P + 'pantry.set', {id: 'ing-lime', quantity: 6, unit: 'each', expected_version: vl, request_id: 'mcp-lime-row'});
    await submit(P + 'pantry.set'); await closed(P + 'pantry.set'); await idle();
    check('A row\'s Used up commits although another item changed meanwhile (MCP read)', (await mcp.call(P + 'pantry.list', {include_out: true})).items.find(i => i.ingredient_id === 'ing-tofu-firm').state === 'out');
    await page.click('[data-item-id="ing-egg"]'); await idle();
    await readable('Pantry with an item selected');
    await page.click('.pw-actions button:has-text("Update stock")');
    const set = dialog(P + 'pantry.set'); await set.waitFor(WAIT);
    await set.locator('input[type=number]').fill('18');
    const v = (await mcp.call(P + 'pantry.list', {})).version;
    check('An independent MCP write commits while the form is open',
      (await mcp.call(P + 'pantry.set', {id: 'ing-egg', quantity: 5, unit: 'each', expected_version: v, request_id: 'mcp-egg'})).status === 'committed');
    await submit(P + 'pantry.set');
    await page.waitForFunction(() => document.querySelector('dialog[data-operation="platewright.pantry.set"] .form-error')?.dataset.code, null, WAIT);
    const conflict = await set.locator('.form-error').textContent();
    const conflictCode = await set.locator('.form-error').getAttribute('data-code');
    check('The form whose item changed elsewhere says so, keeps what was typed and writes nothing', conflictCode === 'stale_version' && !conflict.includes('stale_version') && /Egg.*changed elsewhere/.test(conflict) &&
      await set.locator('input[type=number]').inputValue() === '18' && (await mcp.call(P + 'pantry.list', {})).items.find(i => i.ingredient_id === 'ing-egg').quantity === 5, conflict);
    await shot('05-stale-conflict-1280');
    await set.locator('button:has-text("Cancel")').click();
    await mcp.call(P + 'pantry.set', {id: 'ing-lime', quantity: 7, unit: 'each', expected_version: (await mcp.call(P + 'pantry.list', {})).version, request_id: 'mcp-lime'});
    await page.click('.toolbar button:has-text("Refresh")'); await idle();
    check('Refresh shows the independent change', (await page.textContent('[data-item-id="ing-lime"] .q')).trim() === '7');
    check('Refresh keeps the item open on its page', await page.textContent('.detail h2') === 'Egg' && await shown(page.locator('.detail h2')));
    await page.click('.pw-actions button:has-text("Update stock")');
    await set.locator('input[type=number]').fill('18');
    await submit(P + 'pantry.set'); await closed(P + 'pantry.set'); await idle();
    check('Updating stock commits (MCP read)', (await mcp.call(P + 'pantry.list', {})).items.find(i => i.ingredient_id === 'ing-egg').quantity === 18);
    // Adding an item while another is open shows the item just added.
    await page.click('.detail .pw-back'); await idle();
    await page.click('.pw-dtools button:has-text("Add item")');
    await set.waitFor(WAIT);
    await set.locator('select[aria-label="Ingredient"]').selectOption('ing-grapefruit');
    await set.locator('input[type=number]').fill('2');
    await submit(P + 'pantry.set'); await closed(P + 'pantry.set'); await idle();
    check('After Add item in the pantry the detail shows the item just added (MCP read)',
      (await mcp.call(P + 'pantry.list', {})).items.some(i => i.ingredient_id === 'ing-grapefruit' && i.quantity === 2) &&
      await page.textContent('.detail h2') === 'Grapefruit' && await page.getAttribute('[data-item-id="ing-grapefruit"]', 'aria-pressed') === 'true', await page.textContent('.detail h2'));

    // ---- area: household ----
    // W2: a need whose end is before its start is refused with the App's code; corrected, it saves.
    await nav('Household');
    check('The household is one table of members', await page.locator('table.pw-mtable tbody tr').count() === (await mcp.call(P + 'household.get', {})).members.length && (await box(page.locator('table.pw-mtable'))).w >= 900);
    await page.click('[data-member-id="person-evan"]'); await idle();
    await readable('Household with a member selected');
    await page.click('.pw-actions button:has-text("Add a need")');
    const need = dialog(P + 'members.constraint.set'); await need.waitFor(WAIT);
    // Each kind of need shows its own fields, and only those.
    const KIND_FIELDS = {allergy: ['Allergen', 'Strict (may-contain is unsafe too)'], medical: ['Must not have'], diet: ['Diet'], limit: ['Nutrient', 'At most per meal'], dislike: ['Ingredient', 'Tag']};
    const kindFields = {};
    for (const kind of Object.keys(KIND_FIELDS)) {
      await need.locator('select[aria-label="Kind"]').selectOption(kind);
      const labels = need.locator('.pw-inline').first().locator('label');
      kindFields[kind] = [];
      for (let i = 0; i < await labels.count(); i++) {
        const [vis, focus] = (await seen([labels.nth(i)]))[0];
        kindFields[kind].push((await labels.nth(i).innerText()).split('\n')[0].trim() + (vis && focus ? '' : ' (not shown)'));
      }
    }
    check('Each kind of need shows its own fields, and only those', JSON.stringify(kindFields) === JSON.stringify(KIND_FIELDS) && !(await hiddenLeaks(need)).length, kindFields);
    await need.locator('select[aria-label="Kind"]').selectOption('dislike');
    await need.locator('input[placeholder^="or a tag"]').fill('spicy');
    const [from, until] = [need.locator('input[type=date]').nth(0), need.locator('input[type=date]').nth(1)];
    await from.fill('2026-11-20'); await until.fill('2026-11-10');
    await need.locator('input[placeholder="Where this came from"]').fill('Asked at breakfast');
    await submit(P + 'members.constraint.set');
    await page.waitForFunction(() => document.querySelector('dialog[data-operation="platewright.members.constraint.set"] .form-error')?.dataset.code, null, WAIT);
    const refusal = await need.locator('.form-error').textContent();
    const refusalCode = await need.locator('.form-error').getAttribute('data-code');
    check('A refusal shows the App\'s message in words (its code stays on the element)', refusalCode === 'invalid_window' && refusal.length > 10 && !unreadable(refusal), refusal);
    await shot('06-refusal-1280');
    await until.fill('2026-11-30');
    await submit(P + 'members.constraint.set'); await closed(P + 'members.constraint.set'); await idle();
    const evan = (await mcp.call(P + 'household.get', {id: 'person-evan'})).members[0];
    check('Adding a need commits (MCP read)', evan.constraints.some(c => c.tag === 'spicy' && c.effective_from === '2026-11-20' && c.expires_on === '2026-11-30' && c.state === 'scheduled'));

    // ---- area: recipe-page ----
    // W1 and W3: edit a recipe (adds a revision), then save a variant from a previewed swap.
    await nav('Recipes');
    // A new recipe that its tool's schema would refuse is named in the form, before anything is sent.
    check('The recipe box has no New recipe button over the grid; Create is the way to a new recipe', await page.locator('.pw-rhead-bar button').count() === 0);
    await page.click('.pw-create button'); await page.click('.pw-menu button:has-text("Recipe")');
    const fresh = dialog(P + 'recipes.create'); await fresh.waitFor(WAIT);
    await fresh.locator('label.field:has-text("Title") input').fill('Weeknight omelette');
    await fresh.locator('select[aria-label="Ingredient"]').first().selectOption('ing-egg');
    await fresh.locator('input[aria-label="Quantity"]').first().fill('3');
    await fresh.locator('.pw-stepedit textarea').first().fill('Whisk and cook.');
    const formMessage = async () => { await submit(P + 'recipes.create'); await page.waitForFunction(() => document.querySelector('[data-operation="platewright.recipes.create"] .form-error')?.textContent, null, WAIT);
      const text = await fresh.locator('.form-error').textContent(); await fresh.locator('.form-error').evaluate(e => { e.textContent = ''; }); return text; };
    const noMethod = await formMessage();
    await fresh.locator('[data-picker=method] select').selectOption({index: 1});
    check('The method is chosen from a list and shown as a chip', await fresh.locator('[data-picker=method] .pw-chip').count() === 1);
    await fresh.locator('[data-picker=tags] input').fill('quick, ' + 'x'.repeat(41)); await fresh.locator('[data-picker=tags] input').press('Enter');
    // The box's tags, every recipe's (MCP reads, page by page); the real recipes carry two (batch, freezes well).
    const boxTags = new Set();
    for (let offset = 0, more = true; more; offset += 100) { const r = await mcp.call(P + 'recipes.search', {limit: 100, offset, include_archived: true}); r.items.forEach(i => i.tags.forEach(t => boxTags.add(t))); more = r.items.length === 100; }
    const tagOptions = await fresh.locator('[data-picker=tags] datalist option').evaluateAll(o => o.map(x => x.value));
    check('Tags are chosen from the box\'s tags or typed, each a chip', await fresh.locator('[data-picker=tags] .pw-chip').count() === 2 && boxTags.size > 0 &&
      JSON.stringify([...tagOptions].sort()) === JSON.stringify([...boxTags].sort()), [tagOptions, [...boxTags]]);
    const longTag = await formMessage();
    check('The recipe form names a missing method and a long tag instead of a schema error', noMethod === 'Choose at least one method.' && longTag === 'Each tag can be at most 40 characters.', [noMethod, longTag]);
    await fresh.locator('button:has-text("Cancel")').click(); await closed(P + 'recipes.create');
    check('Nothing was written by the refused form (MCP read)', !(await mcp.call(P + 'recipes.search', {query: 'omelette'})).items.length);
    // ---- area: recipes-home ----
    // The recipe box's own search field, and Add Filter with the filters recipes.search takes.
    const homeOrder = {order_by: 'created', order_direction: 'desc'};
    const curryMcp = (await mcp.call(P + 'recipes.search', {query: 'curry', limit: 32, ...homeOrder})).items.map(r => r.id);
    await page.locator('.pw-rsearch-input').fill('curry');
    await page.waitForFunction(n => document.querySelectorAll('.pw-rgrid .pw-rcard').length === n, curryMcp.length, WAIT).catch(() => {}); await idle();
    const curryCards = await page.locator('.pw-rgrid .pw-rcard').evaluateAll(els => els.map(e => e.dataset.recordId));
    check('The search field over the grid narrows the box as the app bar\'s search does, and keeps the focus', JSON.stringify(curryCards) === JSON.stringify(curryMcp) &&
      await page.evaluate(() => document.activeElement?.classList.contains('pw-rsearch-input')), [curryCards, curryMcp]);
    await page.locator('.pw-rsearch-input').fill('');
    await page.waitForFunction(() => document.querySelectorAll('.pw-rgrid .pw-rcard').length === 32, null, WAIT).catch(() => {}); await idle();
    const applyFilter = async (label, choose) => {
      await page.getByRole('button', {name: 'Add Filter'}).click();
      await page.getByRole('menuitem', {name: label, exact: true}).click();
      const filters = page.getByRole('dialog', {name: label, exact: true}); await filters.waitFor(WAIT);
      await choose(filters);
      await filters.locator('button[type=submit]').click();
      await filters.waitFor({state: 'detached', ...WAIT}); await idle();
    };
    await applyFilter('Free of allergens', d => d.locator('[data-filter=allergen_free] input[value="tree_nut"]').check());
    await applyFilter('Diet', d => d.locator('[data-filter=diet] input[value="vegetarian"]').check());
    await applyFilter('Total Time', d => d.locator('input[aria-label="At most minutes in all"]').fill('40'));
    const filtered = await page.locator('.pw-rgrid .pw-rcard').evaluateAll(els => els.map(e => e.dataset.recordId));
    const filteredMcp = (await mcp.call(P + 'recipes.search', {allergen_free: ['tree_nut'], diet: ['vegetarian'], max_total_minutes: 40, limit: 32, ...homeOrder})).items.map(r => r.id);
    check('Add Filter applies allergen-free, diet and time through recipes.search, shown as chips', filtered.length > 0 && JSON.stringify(filtered) === JSON.stringify(filteredMcp) && await page.locator('.pw-fchips .pw-chip').count() === 3, [filtered.length, filteredMcp.length]);
    await page.click('.pw-fchips button:has-text("Clear filters")'); await idle();
    check('Clear filters gives the whole box back', await page.locator('.pw-rgrid .pw-rcard').count() === 32 && await page.locator('.pw-fchips').count() === 0);
    await page.fill('.toolbar input[type=search]', 'curried squash'); await idle();
    const squashStews = (await mcp.call(P + 'recipes.search', {query: 'curried squash', limit: 32, ...homeOrder})).items.map(r => r.id);
    check('Searching narrows the recipe box to matching cards, each with a picture, heart, five stars and menu in place of the course label',
      squashStews.length > 0 && await page.locator('.pw-rgrid .pw-rcard').evaluateAll((els, ids) => els.length === ids.length && els.every((e, i) =>
        e.dataset.recordId === ids[i] && e.querySelector('.pw-thumb img') && !e.querySelector('.tag') && e.querySelector('footer .pw-heart') &&
        e.querySelectorAll('footer button.pw-star').length === 5 && e.querySelector('footer button[aria-haspopup=menu]')), squashStews));
    const cards = await page.locator('.pw-rgrid .pw-rcard').count();
    await page.fill('.toolbar input[type=search]', ''); await idle();
    // The recipe box pages as Mealie's recipe home does: 32 cards, then the next page as the end comes into view.
    // Every active recipe (121 on the real data, more than one read's limit of 100): read page by page.
    let allActive = 0;
    for (let offset = 0, more = true; more; offset += 100) { const n = (await mcp.call(P + 'recipes.search', {limit: 100, offset})).items.length; allActive += n; more = n === 100; }
    const firstPage = await page.locator('.pw-rgrid .pw-rcard').count();
    // Each scroll to the end loads exactly the next page (32 cards, the last page the rest), added after the cards
    // already shown, which stay where they were; when the last page is in, the Load more button goes.
    const steps = [];
    for (let shown = firstPage; shown < allActive && steps.length < 8;) {
      const last = page.locator('.pw-rgrid .pw-rcard').nth(shown - 1), lastId = await last.getAttribute('data-record-id');
      await page.locator('.pw-more-recipes button').scrollIntoViewIfNeeded();
      const want = shown + Math.min(32, allActive - shown);
      await page.waitForFunction(n => document.querySelectorAll('.pw-rgrid .pw-rcard').length >= n, want, WAIT); await idle();
      const after = await page.evaluate(({lastId, shown}) => { const els = [...document.querySelectorAll('.pw-rgrid .pw-rcard')];
        return {count: els.length, sameAt: els[shown - 1]?.dataset.recordId === lastId, notTop: scrollY > 0}; }, {lastId, shown});
      steps.push({from: shown, ...after}); shown = after.count;
      if (after.count !== want || !after.sameAt || !after.notTop) break;
    }
    const loaded = await page.locator('.pw-rgrid .pw-rcard').evaluateAll(els => els.map(e => e.dataset.recordId));
    const gone = await page.locator('.pw-more-recipes button').count() === 0;
    check('The recipe box loads 32 cards, then further pages (offset / next_offset) as the end of the grid is reached, every recipe once', firstPage === 32 && loaded.length === allActive && new Set(loaded).size === allActive && gone && steps.every(x => x.sameAt && x.notTop), [firstPage, loaded.length, allActive, steps]);
    await page.evaluate(() => window.scrollTo(0, 0));
    const across = await page.locator('.pw-rgrid .pw-rcard').evaluateAll(els => els.slice(0, 4).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }));
    check('Recipe cards are three across at 1280 px, about 300 px wide, the picture on top', across.length === 4 && across[0][0] === across[2][0] && across[3][0] > across[0][0] && across[0][1] >= 280 && across[0][1] <= 340 && (await box(page.locator('.pw-rcard .pw-thumb').first())).h >= 180, [across, cards]);
    await page.fill('.toolbar input[type=search]', 'curried squash'); await idle();
    await page.click('[data-record-id="rec-curried-squash-stew"]'); await idle();
    // ---- area: recipe-page ----
    // The recipe opens on the page's full width, ingredients beside the numbered steps.
    const cols = await page.locator('.pw-rcols > section').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.left), Math.round(r.width)]; }));
    check('A recipe opens on the full width, ingredients beside the numbered steps, with its time and servings row',
      await page.locator('#records').evaluate(e => getComputedStyle(e.closest('.collection')).display === 'none') && cols.length === 2 && cols[0][0] === cols[1][0] && cols[1][1] > cols[0][1] && (await box(page.locator('.pw-recipe .pw-thumb.hero'))).w >= 380 &&
      await page.locator('.pw-stepcards li').first().innerText().then(t => t.startsWith('Step: 1')) && (await page.locator('.pw-rp-facts').innerText()).includes('Total time') && (await page.locator('.pw-rp-facts').innerText()).includes('Yield') &&
      (await page.locator('.pw-recipe').innerText()).includes('Revision 2'), cols);
    // Mealie's recipe page: no back control and no eyebrow; round icon buttons under the picture, names as tooltips.
    const icons = await page.locator('.pw-recipe .pw-iconbar button').evaluateAll(bs => bs.map(b => [b.getAttribute('aria-label'), b.title, Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height), Math.round(b.getBoundingClientRect().top)]));
    check('The recipe page has round icon buttons in one row under the picture, each named by its tooltip, and no back pill or eyebrow',
      icons.length === 4 && icons.every(([l, t, w, h]) => l && l === t && w === h && w === 40) && new Set(icons.map(x => x[4])).size === 1 && await page.locator('.pw-recipe .pw-back, .pw-recipe .kicker').count() === 0, icons);
    const lm = page.locator('.pw-lastmade');
    check('Last Made is the recipe\'s last_made (MCP), its + is I Made This',
      /Last Made\s*30 Sept 2026/.test(await lm.innerText()) && (await mcp.call(P + 'recipes.get', {id: 'rec-curried-squash-stew'})).recipe.last_made.startsWith('2026-09-30') && !(await lm.locator('button').isDisabled()) && await lm.locator('button').getAttribute('aria-label') === 'I made this', await lm.innerText());
    await page.click('.pw-rp-menu > button'); await page.click('.pw-rp-menu [role=menuitem]:has-text("Archive")');
    const arch = dialog(P + 'recipes.update'); await arch.waitFor(WAIT);
    check('The archive confirmation names the recipe', (await arch.locator('h2').innerText()) === 'Archive Curried Squash Stew?');
    await arch.locator('button:has-text("Cancel")').click(); await closed(P + 'recipes.update');
    check('The recipe has its own address', page.url().endsWith('#/recipes/rec-curried-squash-stew'), page.url());
    await page.click('.pw-iconbar button[aria-label="Edit recipe"]');
    const edit = dialog(P + 'recipes.update'); await edit.waitFor(WAIT);
    check('The editor opens in place under the recipe\'s header, Close and Save in a row under it, at the address ?edit=true', await edit.evaluate(e => e.tagName === 'SECTION') &&
      await edit.locator('.pw-rhead h2').innerText() === 'Curried Squash Stew' && await edit.locator('.pw-rhead .pw-editbar .form-actions button[type=submit]').count() === 1 &&
      JSON.stringify(await edit.locator('.pw-editbar button').allInnerTexts()) === JSON.stringify(['Archive', 'JSON', 'Close', 'Save changes']) && page.url().endsWith('#/recipes/rec-curried-squash-stew?edit=true'), page.url());
    // Each step is its own card with a handle, a delete button and a menu; the method and the tags are pickers.
    const stepTexts = () => edit.locator('.pw-stepedit textarea').evaluateAll(t => t.map(x => x.value));
    const steps0 = await stepTexts();
    await edit.locator('.pw-stepcard').first().locator('button.menu').click(); await edit.locator('.pw-stepcard').first().locator('[role=menuitem]:has-text("Move down")').click();
    const moved = await stepTexts();
    await edit.locator('.pw-stepcard').nth(1).locator('button.menu').click(); await edit.locator('.pw-stepcard').nth(1).locator('[role=menuitem]:has-text("Move up")').click();
    await edit.locator('.pw-stepcard').first().locator('button.menu').click(); await edit.locator('.pw-stepcard').first().locator('[role=menuitem]:has-text("Add a step below")').click();
    const added = await stepTexts();
    await edit.locator('.pw-stepcard').nth(1).locator('button.del').click();
    check('Each step is a card with a handle, delete and a menu that moves it and adds a step; the order is what is sent',
      steps0.length === 4 && moved[0] === steps0[1] && moved[1] === steps0[0] && added.length === 5 && added[1] === '' && JSON.stringify(await stepTexts()) === JSON.stringify(steps0) &&
      await edit.locator('.pw-stepcard .handle').count() === 4 && await edit.locator('[data-picker=tags] .pw-chip').count() === 2, [steps0.length, moved.slice(0, 2), added.length]);
    await edit.locator('label.field:has-text("Title") input').fill('Curried Squash Stew for Saturdays');
    await submit(P + 'recipes.update'); await closed(P + 'recipes.update'); await idle();
    const curry = (await mcp.call(P + 'recipes.get', {id: 'rec-curried-squash-stew'})).recipe;
    check('Editing a recipe commits a new revision (MCP read)', curry.title === 'Curried Squash Stew for Saturdays' && curry.revision === 3, [curry.title, curry.revision]);
    check('The recipe view shows no empty placeholders', !/\bnull\b|undefined|\[object Object\]/.test(await page.textContent('.detail')));
    await page.locator('.pw-stepper input[aria-label="Servings"]').fill('5');
    await page.click('.pw-stepper button[aria-label="More servings"]');
    await page.waitForFunction(() => document.querySelector('.pw-recipe .pw-table')?.textContent.includes('21.75 oz'), null, WAIT);
    check('Scaling to 6 servings shows 21.75 oz of diced tomatoes (14.5 oz for 4)', true);
    // The real stew suits everyone at the table and has no ingredient a substitution rule covers; the check and the swap
    // are made on Quick Chili: its chili powder is spicy (Ada dislikes spicy food) and its beef has a rule (to turkey);
    // its box already holds one variant (with lentils), as the curry had one before.
    await page.goto(host.url + '/#/recipes/rec-quick-chili'); await page.waitForSelector('.pw-recipe .pw-rhead h2:text-is("Quick Chili")', WAIT); await idle();
    await page.click('.pw-recipe .pw-inline button:has-text("Check")');
    await page.waitForFunction(() => document.querySelector('.pw-recipe .pw-verdicts [data-verdict]'), null, WAIT);
    const verdicts = await page.textContent('.pw-recipe .pw-verdicts');
    check('The check for the table names the ingredient a finding is about', verdicts.includes('Chili powder') && !verdicts.includes('chili-powder'), verdicts);
    await readable('Recipe with the check for the table');
    await page.click('.pw-rp-menu > button'); await page.click('.pw-rp-menu [role=menuitem]:has-text("Swap ingredients")');
    const swap = dialog(P + 'recipes.variant.create'); await swap.waitFor(WAIT);
    await swap.locator('fieldset[aria-label="Swap for Lean ground beef"] input[value="rule-ground-beef-turkey"]').check();
    await swap.locator('button:has-text("Preview")').click();
    await page.waitForFunction(() => document.querySelector('dialog[data-operation="platewright.recipes.variant.create"] .pw-verdicts strong'), null, WAIT);
    check('The swap preview shows each person before and after', (await swap.locator('.pw-verdicts').textContent()).includes('→'));
    await shot('07-variant-preview-1280');
    await submit(P + 'recipes.variant.create'); await closed(P + 'recipes.variant.create'); await idle();
    const variants = (await mcp.call(P + 'recipes.search', {query: 'chili', limit: 100})).items.filter(r => r.variant_of === 'rec-quick-chili');
    check('Saving a variant commits (MCP read)', variants.length === 2, variants.map(r => r.id));
    await shot('08-recipe-1280');

    // ---- area: activity ----
    // An event from another member arrives through Infra; Refresh shows it in Activity.
    infra = new Client('platewright', 'infra', 'browser', stateDir, 'platewright-browser-infra', {registry});
    await infra.initialize();
    const snap = await infra.call('env.snapshot', {});
    const ev = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'ev-browser-1', at: '2026-11-08T09:00:00-05:00', operation: P + 'pantry.changed',
      payload: {items: [{ingredient_id: 'ing-low-fat-milk', quantity: 2000, unit: 'ml', use_by: '2026-11-15'}], by: 'person-eli', note: 'Market run'}}});
    check('An independent event commits', ev.status === 'committed', ev.status);
    await page.fill('.toolbar input[type=search]', ''); await idle();
    await nav('Timeline');
    check('Activity shows the other member\'s change after the view is read again', (await page.textContent('#records')).includes('Eli changed the pantry') || (await page.textContent('#records')).includes('Market run'), (await page.textContent('#records')).slice(0, 300));
    await readable('Activity');
    // Mealie's timeline: cards alternating on either side of a line; a card about a recipe or a planned meal
    // carries the recipe's picture.
    const sides = await page.locator('.pw-feed article.pw-act').evaluateAll(els => els.slice(0, 4).map(e => Math.round(e.getBoundingClientRect().left)));
    const pictured = await page.locator('.pw-feed article.pw-act').evaluateAll(els => els.map(e => [e.dataset.notificationId, !!e.querySelector('.pw-thumb img')]));
    const kinds = new Map((await mcp.call(P + 'notifications.list', {start: '2026-09-24'})).notifications.map(n => [n.id, n.kind]));
    const aboutRecipe = pictured.filter(([id]) => ['plan.changed', 'guest.changed', 'recipe.added'].includes(kinds.get(id)));
    check('The timeline alternates its cards on either side of the line, and every card about a recipe or a meal carries the recipe\'s picture',
      new Set(sides).size === 2 && aboutRecipe.length > 0 && aboutRecipe.every(([, pic]) => pic) && pictured.filter(([id]) => kinds.get(id) === 'pantry.changed').every(([, pic]) => !pic), [sides, aboutRecipe.length]);
    await shot('09-activity-1280');

    // ---- area: shared ----
    // Reload keeps committed state. The page reloads on Activity: the list is the last 45 days, as it says.
    await page.reload(); await page.waitForSelector('#records', WAIT); await idle();
    const recent = (await mcp.call(P + 'notifications.list', {start: '2026-09-24'})).notifications;
    const rows = await page.locator('#records [data-notification-id]').count();
    check('After a reload that lands on Activity, the list holds the last 45 days only', (await page.textContent('#records .pw-feedbar')).includes('last 45 days') && page.url().includes('#/timeline') && rows === recent.length &&
      !(await page.textContent('#records')).includes('2025'), [rows, recent.length]);
    await page.locator('select[aria-label="Who"]').selectOption('person-eli'); await idle();
    const eliRows = await page.locator('#records [data-notification-id] strong').allInnerTexts();
    check('Activity filters by person', eliRows.length > 0 && eliRows.length === recent.filter(n => n.by === 'person-eli').length, eliRows.length);
    await page.locator('select[aria-label="Who"]').selectOption('');
    await nav('Meal plan');
    await page.click('button[aria-label="Next week"]'); await idle();
    check('After reload the planned breakfast and the skipped dinner are still there',
      await page.locator('[data-slot-id="2026-11-10:breakfast"]').count() === 1 && (await page.getAttribute('[data-slot-id="2026-11-09:dinner"]', 'class')).includes('skipped'));

    // ---- area: planner ----
    // Mark today's dinner cooked, taking from the pantry: what was short is a note, not an error.
    await page.click('button:has-text("This week")'); await idle();
    // ---- area: recipe-page ----
    // Last Made on a recipe that is on today's plan: its + opens I Made This, which offers the cook dialog for that meal (cancelled here).
    await nav('Recipes'); await page.goto(host.url + '/#/recipes/rec-chicken-noodle-soup'); await page.waitForSelector('.pw-recipe .pw-lastmade', WAIT); await idle();
    const lmPlus = page.locator('.pw-lastmade button');
    check('Last Made shows when the recipe was last made; its + is enabled', !(await lmPlus.isDisabled()) && /\d{4}|Today|Never/.test(await page.locator('.pw-lastmade').innerText()), await page.locator('.pw-lastmade').innerText());
    await lmPlus.click();
    const madeFromRecipe = dialog(P + 'recipes.made'); await madeFromRecipe.waitFor(WAIT);
    await madeFromRecipe.locator('button:has-text("Mark today’s dinner cooked instead")').click();
    const markFromRecipe = dialog(P + 'plan.slot.mark'); await markFromRecipe.waitFor(WAIT);
    check('Last Made\'s + offers the cook dialog for today\'s meal in place of I Made This', (await markFromRecipe.locator('aside.pw-overview').innerText()).includes('Chicken Noodle Soup') && await page.locator('dialog[open]').count() === 1);
    await markFromRecipe.locator('button:has-text("Cancel")').click(); await closed(P + 'plan.slot.mark');
    await nav('Meal Planner');
    await page.click('[data-slot-id="2026-11-08:dinner"]'); await idle();
    await page.click('.pw-actions button:has-text("Mark cooked")');
    const mark = dialog(P + 'plan.slot.mark'); await mark.waitFor(WAIT);
    check('The cook dialog opens on its own: one dialog with one title bar, the meal\'s sheet closed', await page.locator('dialog[open]').count() === 1 && await sheet.count() === 0 && await mark.locator('h2').count() === 1);
    check('Marking a meal cooked is a dialog like Mealie\'s "Last Made", the meal it records at its top', await mark.evaluate(e => e.tagName === 'DIALOG') &&
      (await box(mark.locator('aside.pw-overview'))).y < (await box(mark.locator('label.pw-checks'))).y && (await mark.locator('aside.pw-overview').innerText()).includes('Chicken Noodle Soup'));
    await mark.locator('button:has-text("Cancel")').click(); await closed(P + 'plan.slot.mark'); await idle();
    await sheet.waitFor(WAIT);
    check('Cancel goes back to the week with the meal open', await shown(page.locator('.pw-days')) && await sheet.count() === 1);
    await page.click('.pw-actions button:has-text("Mark cooked")'); await mark.waitFor(WAIT);
    await mark.locator('label.pw-checks input[type=checkbox]').check();
    await submit(P + 'plan.slot.mark'); await closed(P + 'plan.slot.mark'); await idle();
    await page.waitForFunction(() => document.querySelector('#status')?.textContent.startsWith('Cooked.'), null, WAIT);
    const note = await page.evaluate(() => ({text: document.querySelector('#status').textContent, error: document.querySelector('#status').dataset.error || null}));
    const dinner = (await mcp.call(P + 'plan.get', {start: '2026-11-08', end: '2026-11-08'})).slots.find(s => s.id === '2026-11-08:dinner');
    check('Marking a meal cooked with a pantry shortfall shows the shortfall without the error styling (MCP read)',
      note.error === null && note.text.includes('Short in the pantry') && dinner.state === 'cooked' && dinner.cooked.deducted, note);

    // ---- area: shared ----
    // Every view has an address: a direct visit opens it, a reload keeps it, back and forward return to it, and
    // no word is broken across two lines on any of them, at 1280 px and at 390 px.
    await closeSheet();
    const ROUTES = [
      ['#/recipes', '.pw-rgrid .pw-rcard'], ['#/recipes/rec-sweet-potato-hash-egg', '.pw-recipe .pw-rhead h2:text-is("Sweet Potato Hash with Egg")'],
      ['#/recipes/rec-sweet-potato-hash-egg?edit=true', 'section[data-operation="platewright.recipes.update"] .pw-rhead h2:text-is("Sweet Potato Hash with Egg")'], ['#/archived', '.pw-rhead-bar h3:has-text("Archived recipes")'],
      ['#/mealplan', '.pw-day.today'], ['#/mealplan?week=2026-11-09', '.pw-plantop h3:has-text("9 Nov")'],
      ['#/mealplan?week=2026-11-09&meal=2026-11-14%3Adinner', 'dialog.pw-sheet[open] .pw-slot-detail'], ['#/shopping-lists', '.pw-listcard'],
      ['#/shopping-lists/current', '.pw-listhead'], ['#/shopping-lists/current/sl-0001', '.detail .pw-page h2'],
      ['#/pantry', '.pw-dtable'], ['#/pantry/ing-egg', '.detail .pw-page h2:text-is("Egg")'], ['#/household', 'table.pw-mtable'],
      ['#/household/person-evan', '.detail .pw-page h2:text-is("Evan")'], ['#/timeline', '.pw-feed .pw-act'], ['#/timeline?who=person-eli', '.pw-feed .pw-act']];
    const BROKEN = () => { const bad = []; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = walk.nextNode())) { const t = n.textContent; if (!t.trim()) continue; const re = /[^\s\-–—\/·]+/g; let m;
        while ((m = re.exec(t))) { if (m[0].length < 2) continue; const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
          if (new Set([...r.getClientRects()].filter(x => x.width > 0 && x.height > 0).map(x => Math.round(x.top))).size > 1) bad.push(m[0]); } }
      const over = [...document.querySelectorAll('td,th,button,label,.pw-stat,.pw-prow>span,.tag,.pw-warn,.pw-state')].filter(e => e.getClientRects().length && getComputedStyle(e).overflow === 'visible' && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim().slice(0, 30));
      return [...bad, ...over]; };
    // A second tab of the same session (the Host's session cookie).
    const rctx = await browser.newContext(); await rctx.addCookies(await page.context().cookies());
    const rp = await rctx.newPage();
    rp.on('pageerror', e => errors.push('pageerror: ' + e.message));
    const routeProblems = [];
    rp.on('console', m => { if (m.type() === 'error') routeProblems.push('console: ' + m.text()); });
    // A read still in flight when the test itself reloads or leaves the page is cancelled by the browser
    // (net::ERR_ABORTED); that is the test's navigation, not a failed request, and is not counted.
    rp.on('requestfailed', r => { if (!/^about:/.test(r.url()) && r.failure()?.errorText !== 'net::ERR_ABORTED') routeProblems.push('failed: ' + r.url() + ' ' + (r.failure()?.errorText || '')); });
    rp.on('response', r => { if (r.status() >= 400) routeProblems.push(r.status() + ' ' + r.url()); });
    const ridle = () => rp.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && !document.querySelector('#records .empty h3')?.textContent.startsWith('Loading') && !document.querySelector('.pw-panel[aria-busy="true"]'), null, WAIT);
    const at = async (route, sel) => { await rp.waitForSelector(sel, WAIT); await ridle(); return rp.evaluate(() => location.hash); };
    const routeResults = [], broken = new Map();
    for (const [w, h] of [[1280, 900], [390, 844]]) {
      await rp.setViewportSize({width: w, height: h});
      for (const [route, sel] of ROUTES) {
        await rp.goto('about:blank'); await rp.goto(host.url + '/' + route);
        const direct = await at(route, sel);
        for (const word of await rp.evaluate(BROKEN)) broken.set(word, `${route} at ${w}`);
        await rp.reload(); const reload = await at(route, sel);
        // Another view, then back and forward.
        const other = route.startsWith('#/household') ? '#/pantry' : '#/household';
        await rp.evaluate(h => { location.hash = h; }, other); await rp.waitForSelector(other === '#/pantry' ? '.pw-dtable' : 'table.pw-mtable', WAIT); await ridle();
        await rp.goBack(); const backHash = await at(route, sel);
        await rp.goForward(); await ridle(); const fwd = await rp.evaluate(() => location.hash);
        routeResults.push({route, w, ok: direct === route && reload === route && backHash === route && fwd !== route && /^#\/(pantry|household)$/.test(fwd), direct, reload, back: backHash, fwd});
      }
    }
    const failedRoutes = routeResults.filter(r => !r.ok);
    check(`Every view has an address: a direct visit, a reload, back and forward give the same view (${ROUTES.length} addresses at 1280 and 390 px)`, failedRoutes.length === 0, failedRoutes.slice(0, 4));
    check('No word is broken across two lines and no cell or tile overflows, on any view at 1280 and 390 px', broken.size === 0, [...broken].slice(0, 8));
    check('No console error and no failed or refused request on any address at 1280 and 390 px (the icon is served; reads cancelled by the test\'s own reloads aside)', routeProblems.length === 0, routeProblems.slice(0, 6));
    // The drawings above the titles of Members, Shopping Lists, Pantry and Timeline, as Mealie heads those pages.
    const drawn = [];
    for (const route of ['#/household', '#/shopping-lists', '#/pantry', '#/timeline']) {
      await rp.goto(host.url + '/' + route); await rp.waitForSelector('.pw-title img.pw-illus', WAIT); await ridle();
      drawn.push(await rp.evaluate(() => { const i = document.querySelector('.pw-title img.pw-illus'), h = document.querySelector('.pw-title h2'); return i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().bottom <= h.getBoundingClientRect().top && /\/illustrations\/[a-z]+\.svg$/.test(i.src); }));
    }
    check('Members, Shopping Lists, Pantry and Timeline open with a drawing above the title', drawn.length === 4 && drawn.every(Boolean), drawn);
    // history.back() from a second view stays inside the App.
    await rp.setViewportSize({width: 1280, height: 900});
    await rp.goto('about:blank'); await rp.goto(host.url + '/#/recipes'); await at('#/recipes', '.pw-rcard');
    await rp.click('nav button:has-text("Meal Planner")'); await rp.waitForSelector('.pw-day', WAIT); await ridle();
    await rp.evaluate(() => history.back()); await rp.waitForSelector('.pw-rcard', WAIT); await ridle();
    check('history.back() from a second view returns to the first view inside the App', rp.url() === host.url + '/#/recipes', rp.url());
    await rctx.close();

    // Layout at phone and desktop widths: no horizontal page overflow.
    await closeSheet();
    for (const [w, h, name] of [[390, 844, 'phone'], [1280, 900, 'desktop']]) {
      await page.setViewportSize({width: w, height: h});
      for (const [label, file] of [['Meal plan', 'week'], ['Shopping list', 'shopping'], ['Recipes', 'recipes']]) {
        await nav(label);
        if (label === 'Recipes' && w === 390) {
          await page.click('[data-record-id]').catch(() => {}); await idle();
          const hero = await box(page.locator('.pw-recipe .pw-thumb.hero')), row = await page.locator('.pw-recipe .pw-iconbar button').evaluateAll(bs => [...new Set(bs.map(b => Math.round(b.getBoundingClientRect().top)))].length);
          check('On a phone the recipe picture runs edge to edge and the action buttons stay on one row', hero.x === 0 && hero.w === w && row === 1, [hero, row]);
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(`${label} at ${w}px has no horizontal page overflow`, overflow <= 0, overflow);
        if (w === 390 && label === 'Meal plan') {
          const closedRail = await page.locator('.sidebar').boundingBox(), today = await page.locator('.pw-day.today').boundingBox();
          const phoneTop = await box(page.locator('.toolbar')), searchBox = await box(page.locator('.toolbar .pw-searchbtn'));
          const barButtons = await page.locator('.toolbar .pw-searchbtn, .toolbar .pw-refresh').evaluateAll(bs => bs.map(b => [b.getAttribute('aria-label'), Math.round(b.getBoundingClientRect().width), Math.round(b.querySelector('.lbl')?.getBoundingClientRect().width ?? 0)]));
          check('On a phone the app bar shows search and Refresh as icon buttons, named for assistive technology', JSON.stringify(barButtons.map(b => b[0])) === JSON.stringify(['Search', 'Refresh']) && barButtons.every(b => b[1] === 44 && b[2] <= 1) &&
            !(await shown(page.locator('.toolbar input[type=search]'))), barButtons);
          await page.click('.toolbar .pw-searchbtn');
          const opened = await box(page.locator('.toolbar input[type=search]'));
          check('The search button opens the field across the app bar', opened.w > 200 && opened.y >= 0 && opened.y + opened.h <= 48 && await page.evaluate(() => document.activeElement?.matches('.toolbar input[type=search]')), opened);
          await page.keyboard.press('Escape');
          check('On a phone the drawer is hidden, there is no bar at the bottom, and today is on the first screen', closedRail.x + closedRail.width <= 0 && today.y < h - 100, [closedRail, today]);
          check('On a phone the app bar with the menu button and the search is one bar of 48 px', phoneTop.y === 0 && phoneTop.w === w && phoneTop.h === 48 && searchBox.y >= 0 && searchBox.y + searchBox.h <= phoneTop.h, [phoneTop, searchBox]);
          await page.click('.pw-burger'); await page.waitForTimeout(300);
          const openRail = await page.locator('.sidebar').boundingBox();
          check('On a phone the menu button opens the drawer over the page', Math.round(openRail.x) === 0 && Math.round(openRail.width) === 256, openRail);
          await page.click('nav button:has-text("Household")'); await idle();
          check('On a phone the drawer opens the other views and closes', (await page.textContent('#records .pw-title h2')) === 'Members' && !(await page.evaluate(() => document.body.classList.contains('pw-drawer-open'))));
        }
        await page.screenshot({path: path.join(out, `10-${file}-${name}.png`), fullPage: w === 390});
      }
    }
    // The one network error is the response this test dropped on purpose above.
    const unexpected = errors.filter(e => !e.includes('ERR_CONNECTION_RESET'));
    check('No JavaScript errors in the console (apart from the deliberately dropped response)', unexpected.length === 0 && errors.length <= 1, errors);
    // With the page's session, only the published pictures are served from the App's files, never its sources.
    const fetchStatus = async route => (await page.context().request.get(host.url + route)).status();
    const sourceStatus = await Promise.all(['/src/controller.js', '/src/app.js', '/README.md', '/index.html', '/gui/src/controller.js'].map(fetchStatus));
    check('The page\'s sources are not served; its pictures are', sourceStatus.every(x => x !== 200) && await fetchStatus('/pictures/rec-minestrone-soup.jpg') === 200 && await fetchStatus('/favicon.svg') === 200 && await fetchStatus('/illustrations/pantry.svg') === 200, sourceStatus);
    errors.length = 0;
    await page.close();

    // Restricted profile: write controls are absent.
    restricted = await start({app: 'platewright', registry, run: 'browser-restricted', stateDir, profile: 'scenario'});
    const ro = await browser.newPage({viewport: {width: 1280, height: 900}});
    ro.on('pageerror', e => errors.push('restricted pageerror: ' + e.message));
    await ro.goto(restricted.accessUrl); await ro.waitForSelector('.pw-rcard', WAIT);
    await ro.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false', null, WAIT);
    const roRecipe = await ro.locator('.pw-create, .pw-rhead-bar button').count();
    await ro.click('nav button:has-text("Meal Planner")'); await ro.waitForSelector('.pw-day', WAIT);
    await ro.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false', null, WAIT);
    await ro.click('button[aria-label="Next week"]');
    await ro.waitForSelector('[data-slot-id="2026-11-14:dinner"]', WAIT);
    await ro.click('[data-slot-id="2026-11-14:dinner"]');
    await ro.waitForFunction(() => document.querySelector('dialog.pw-sheet[open] h2'), null, WAIT);
    let roButtons = roRecipe + await ro.locator('.pw-add, .pw-actions button, .pw-sstep:not([disabled])').count();
    await ro.click('dialog.pw-sheet[open] header button');
    for (const label of ['Shopping list', 'Pantry']) {
      await ro.click(`nav button:has-text("${label}")`);
      await ro.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && !document.querySelector('#records .empty h3') && !document.querySelector('.pw-panel[aria-busy="true"]'), null, WAIT);
      roButtons += await ro.locator('.pw-lists .pw-bar button').count();
      if (label === 'Shopping list') { await ro.click('.pw-listcard'); await ro.waitForSelector('.pw-listhead', WAIT); }
      roButtons += await ro.locator('.pw-create, .pw-quickadd, .pw-prow [data-item-id] button, .pw-prow:not(.head) button, .pw-dtools > button, .pw-listhead .acts button, .pw-banner button, #records input[type=checkbox]:not([disabled])').count();
    }
    check('Under the scenario profile no write controls are shown', roButtons === 0, roButtons);
    await ro.screenshot({path: path.join(out, '11-restricted-1280.png')});
    const status = await ro.evaluate(async () => { const s = await (await fetch('/session')).json(); return (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': s.csrf}, body: JSON.stringify({name: 'platewright.pantry.set', arguments: {id: 'ing-egg', quantity: 1, unit: 'each', expected_version: {epoch: 1, revision: 0}, request_id: 'x'}})})).status; });
    check('A direct write request from the restricted page is refused by the Host', status === 403, status);
    check('No JavaScript errors in the restricted page', errors.length === 0, errors);
    return {schema: 'platewright.web-browser.v1', node: process.version, browser: browser.version(), passed: true, checks};
  } catch (e) {
    return {schema: 'platewright.web-browser.v1', node: process.version, passed: false, error: e.message, checks, errors};
  } finally {
    await browser?.close(); await mcp?.close(); await infra?.close(); await host?.close(); await restricted?.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

main().then(report => {
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (!report.passed) process.exitCode = 1;
});
