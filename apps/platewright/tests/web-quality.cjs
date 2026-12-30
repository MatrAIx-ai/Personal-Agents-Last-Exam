'use strict';
// Browser checks for how the page behaves when a person double-clicks, types ahead, comes back to a list or works
// while other members change the household (not part of `npm test`; needs the repository's pinned Playwright,
// like tests/web-browser.cjs). Each check runs at 1280 x 900 with a mouse and at 390 x 844 as a phone (touch,
// device pixel ratio 2), each on a fresh Host run, and confirms results with an independent Agent MCP connection;
// other members' changes are sent as Infra events.
//   node tests/web-quality.cjs [--runtime DIR] [--output DIR] [--only NAME,...]
const {runChecks, sleep, WAIT, P} = require('./web-session.cjs');

const PANTRY_EVENT = {items: [{ingredient_id: 'ing-milk', quantity: 2000, unit: 'ml', use_by: '2026-11-15'}], by: 'person-eli', note: 'Market run'};
const ticked = async s => (await s.mcp.call(P + 'shopping.get', {})).list.lines.filter(l => l.state === 'ticked').length;

// One entry per finding of the click-through audit of 29 December 2026; each returns [ok, detail].
const CHECKS = {
  async 'F1 the recipe search narrows only the recipes'(s) {
    await s.go('#/recipes');
    if (s.phone) await s.page.click('.pw-searchbtn');
    await s.page.fill('.toolbar input[type=search]', 'soup'); await sleep(1200); await s.idle();
    const pantry = (await s.mcp.call(P + 'pantry.list', {include_out: true})).items.length, members = (await s.mcp.call(P + 'household.get', {})).members.length;
    await s.nav('Pantry');
    const rows = await s.page.locator('.pw-prow:not(.head):not(.ghead)').count(), box = await s.page.inputValue('.toolbar input[type=search]');
    await s.nav('Household');
    const people = await s.page.locator('tbody tr').count();
    await s.nav('Meal Planner');
    const banner = await s.page.locator('#records').innerText();
    return [rows === pantry && people === members && box === '' && !/· 0 meals/.test(banner), {rows, pantry, people, members, box}];
  },
  async 'F2 a write refused only for an unrelated change is saved with what was typed; a change to the record itself is named'(s) {
    await s.go('#/pantry');
    await s.press(s.page.locator('button:has-text("Add item")')); await s.page.waitForSelector('dialog[open][data-operation="platewright.pantry.set"]', WAIT);
    const d = s.page.locator('dialog[open]');
    await d.locator('select[aria-label=Ingredient]').selectOption({label: 'Egg'}); await d.locator('input[type=number]').fill('12');
    await s.event('member.updated', {member_id: 'person-ada', action: 'set', constraint: {kind: 'dislike', tag: 'spicy', note: 'Ada said so'}, by: 'person-evan'});
    await s.press(d.locator('button[type=submit]')); await d.waitFor({state: 'detached', ...WAIT}); await s.idle();
    const egg = (await s.mcp.call(P + 'pantry.list', {include_out: true})).items.find(i => i.ingredient_id === 'ing-egg');
    // The same form after the egg itself changed elsewhere: refused, the message names it, the typed amount stays.
    await s.go('#/pantry/ing-egg');
    await s.press(s.page.locator('.pw-page button:has-text("Update stock")')); await s.page.waitForSelector('dialog[open]', WAIT);
    const d2 = s.page.locator('dialog[open]'); await d2.locator('input[type=number]').fill('7');
    await s.event('pantry.changed', {items: [{ingredient_id: 'ing-egg', quantity: 6, unit: 'each'}], by: 'person-eli', note: 'Eggs used'});
    await s.press(d2.locator('button[type=submit]')); await s.page.waitForFunction(() => document.querySelector('dialog[open] .form-error')?.textContent, null, WAIT);
    const msg = await d2.locator('.form-error').textContent(), kept = await d2.locator('input[type=number]').inputValue();
    const egg2 = (await s.mcp.call(P + 'pantry.list', {include_out: true})).items.find(i => i.ingredient_id === 'ing-egg');
    await s.page.keyboard.press('Escape');
    // A tick after another member's unrelated change is saved, with no error.
    await s.go('#/shopping-lists/current');
    const before = await ticked(s);
    await s.event('pantry.changed', PANTRY_EVENT);
    await s.press(s.page.locator('.pw-row.needed input[type=checkbox]').first()); await sleep(500); await s.idle();
    const after = await ticked(s), st = await s.status();
    return [egg.quantity === 12 && /Egg/.test(msg) && /changed elsewhere/.test(msg) && kept === '7' && egg2.quantity === 6 && after === before + 1 && !st.error,
      {egg: egg.quantity, msg, kept, egg2: egg2.quantity, before, after, st}];
  },
  async 'F3 every press counts and an error is never replaced by All changes saved'(s) {
    await s.go('#/shopping-lists/current');
    const before = await ticked(s), boxes = s.page.locator('.pw-row.needed input[type=checkbox]');
    const ids = []; for (let i = 0; i < 4; i++) ids.push(await boxes.nth(i).evaluate(e => e.closest('[data-line-id]').dataset.lineId));
    for (const id of ids) { await s.press(s.page.locator(`[data-line-id="${id}"] input[type=checkbox]`)); await sleep(250); }
    await sleep(500); await s.idle();
    const after = await ticked(s);
    await s.go('#/mealplan');
    const plus = s.page.locator('.pw-sstep[aria-label^="More servings"]:not([disabled])').first();
    const slot = await plus.evaluate(e => e.closest('[data-slot-wrap]').dataset.slotWrap);
    const get = async () => (await s.mcp.call(P + 'plan.get', {start: slot.slice(0, 10), end: slot.slice(0, 10)})).slots.find(x => x.id === slot).dishes[0].servings;
    const v0 = await get();
    await s.twice(plus, s.phone ? 150 : 300); await sleep(500); await s.idle();
    const v1 = await get(), st = await s.status();
    // A refused press followed by one that saves: the refusal stays on screen.
    await s.go('#/shopping-lists/current');
    const rows = s.page.locator('.pw-row.needed'), a = await rows.nth(0).getAttribute('data-line-id'), b = await rows.nth(1).getAttribute('data-line-id');
    const list = await s.mcp.call(P + 'shopping.get', {});
    await s.mcp.call(P + 'shopping.item.set', {id: a, ticked: true, expected_version: list.version, request_id: 'quality-tick-' + a});
    await s.press(s.page.locator(`[data-line-id="${a}"] input[type=checkbox]`)); await sleep(250);
    await s.press(s.page.locator(`[data-line-id="${b}"] input[type=checkbox]`)); await sleep(500); await s.idle(); await sleep(500);
    // The refusal stays on screen while the second write runs, so the wait is for the second write itself.
    let bTicked = 'needed';
    for (let i = 0; i < 60 && bTicked !== 'ticked'; i++) { await sleep(250); bTicked = (await s.mcp.call(P + 'shopping.get', {})).list.lines.find(l => l.id === b).state; }
    await s.page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false', null, WAIT); await sleep(800);
    const st2 = await s.status();
    return [after === before + 4 && v1 === v0 + 2 && !/already in progress/.test(st.text) && !st.error && st2.error && /ticked elsewhere/.test(st2.text) && bTicked === 'ticked', {before, after, v0, v1, st, st2, bTicked}];
  },
  async 'F4 a double click or double tap on an opener opens one dialog'(s) {
    const res = {};
    // Plan this and Swap ingredients are items of the recipe's menu (Mealie's kebab): the menu is opened first.
    for (const [name, where, sel, menu] of [['Plan this', '#/recipes/rec-sweet-potato-hash-egg', '.pw-rp-menu [role=menuitem]:has-text("Plan this")', '.pw-rp-menu > button'], ['Swap ingredients', '#/recipes/rec-sweet-potato-hash-egg', '.pw-rp-menu [role=menuitem]:has-text("Swap ingredients")', '.pw-rp-menu > button'],
      ['Add Filter', '#/recipes', 'button:has-text("Add Filter")'], ['Day +', '#/mealplan', '.pw-day.today .pw-add'],
      ['Change meal', '#/mealplan?week=2026-11-09&meal=2026-11-14%3Adinner', 'dialog.pw-sheet button:has-text("Change meal")']]) {
      await s.go(where); if (menu) await s.press(s.page.locator(menu)); const loc = s.page.locator(sel).first(); await loc.scrollIntoViewIfNeeded();
      await s.twice(loc); await sleep(3500);
      res[name] = await s.page.evaluate(() => document.querySelectorAll('dialog[open]:not(.pw-sheet)').length);
      await s.page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
    }
    return [Object.values(res).every(n => n === 1), res];
  },
  async 'F5 a list keeps its place after a record is opened and closed'(s) {
    const res = {};
    await s.go('#/recipes');
    const card = s.page.locator('.pw-rcard').nth(s.phone ? 10 : 14); await card.scrollIntoViewIfNeeded(); await sleep(300);
    let y = await s.page.evaluate(() => scrollY); await s.press(card); await s.idle(); await sleep(600);
    await s.page.goBack(); await sleep(1200); await s.idle();
    res.recipesBack = [y, await s.page.evaluate(() => scrollY)];
    await s.press(card); await s.idle(); await sleep(600); await s.nav('Recipes'); await sleep(800);
    res.recipesDrawer = [y, await s.page.evaluate(() => scrollY)];
    await s.go('#/pantry');
    const row = s.page.locator('.pw-prow:not(.head):not(.ghead)').nth(12); await row.scrollIntoViewIfNeeded(); await sleep(300);
    y = await s.page.evaluate(() => scrollY); await s.press(row.locator('strong')); await s.idle(); await sleep(500);
    await s.press(s.page.locator('.pw-page .pw-back')); await s.idle(); await sleep(600);
    res.pantryBack = [y, await s.page.evaluate(() => scrollY)];
    const row2 = s.page.locator('.pw-prow:not(.head):not(.ghead)').nth(25); await row2.scrollIntoViewIfNeeded(); await sleep(300);
    y = await s.page.evaluate(() => scrollY);
    await s.press(row2.locator('button[aria-label^="Edit "]')); await s.page.waitForSelector('dialog[open]', WAIT);
    await s.press(s.page.locator('dialog[open] button[type=submit]')); await s.page.waitForSelector('dialog[open]', {state: 'detached', ...WAIT}); await s.idle(); await sleep(600);
    res.pantryPencilSave = [y, await s.page.evaluate(() => scrollY), await s.page.evaluate(() => document.body.dataset.pwDetail)];
    await s.go('#/shopping-lists/current');
    const line = s.page.locator('.pw-row').nth(14); await line.scrollIntoViewIfNeeded(); await sleep(300);
    y = await s.page.evaluate(() => scrollY); await s.press(line.locator('strong')); await s.idle(); await sleep(500);
    await s.press(s.page.locator('.pw-page .pw-back')); await s.idle(); await sleep(600);
    res.shoppingBack = [y, await s.page.evaluate(() => scrollY)];
    const near = ([a, b]) => a > 100 && Math.abs(a - b) <= 60;
    return [near(res.recipesBack) && near(res.recipesDrawer) && near(res.pantryBack) && near(res.pantryPencilSave) && res.pantryPencilSave[2] === 'closed' && near(res.shoppingBack), res];
  },
  async 'F6 focus returns to the page after a sheet closes or a form saves'(s) {
    const where = () => s.page.evaluate(() => document.activeElement === document.body ? 'body' : (document.activeElement.getAttribute('aria-label') || document.activeElement.className || document.activeElement.tagName));
    const res = {};
    await s.go('#/mealplan');
    const slot = s.page.locator('.pw-slot').first(); await slot.focus(); await s.page.keyboard.press('Enter'); await s.page.waitForSelector('dialog.pw-sheet[open]', WAIT);
    await s.page.keyboard.press('Escape'); await sleep(800); res.sheetEscape = await where();
    await s.press(s.page.locator('.pw-slot').first()); await s.page.waitForSelector('dialog.pw-sheet[open]', WAIT);
    await s.press(s.page.locator('dialog.pw-sheet header button:has-text("Close")')); await sleep(800); res.sheetClose = await where();
    await s.go('#/pantry/ing-egg'); await s.press(s.page.locator('.pw-page button:has-text("Update stock")')); await s.page.waitForSelector('dialog[open]', WAIT);
    await s.page.locator('dialog[open] input[type=number]').fill('9'); await s.page.keyboard.press('Enter'); await s.page.waitForSelector('dialog[open]', {state: 'detached', ...WAIT}); await s.idle(); await sleep(800);
    res.updateStock = await where();
    await s.go('#/household/person-evan');
    await s.press(s.page.locator('.pw-need button:has-text("End")').first()); await s.page.waitForSelector('dialog[open]', WAIT);
    await s.page.keyboard.type('done'); await s.page.keyboard.press('Enter'); await s.page.waitForSelector('dialog[open]', {state: 'detached', ...WAIT}); await s.idle(); await sleep(800);
    res.endNeed = await where();
    return [Object.values(res).every(x => x !== 'body') && /pw-slot/.test(res.sheetEscape) && /pw-slot/.test(res.sheetClose), res];
  },
  async 'F7 the recipe editor does not stay open over another view after an address change'(s) {
    await s.go('#/recipes');
    await s.go('#/recipes/rec-sweet-potato-hash-egg?edit=true'); await sleep(800);
    await s.page.evaluate(() => { location.hash = '#/archived'; }); await sleep(4000); await s.idle(); await sleep(500);
    const r = await s.page.evaluate(() => ({hash: location.hash, forms: document.querySelectorAll('section.pw-formpage').length, view: document.body.dataset.pwView}));
    return [r.hash === '#/archived' && r.forms === 0 && r.view === 'archived', r];
  },
  async 'F8 the recipe page picture fills the picture box (like Mealie) and is sharp when the large file exists'(s) {
    const res = {};
    const HERO = ['rec-baked-fish', 'rec-mango-shake'], SMALL = ['rec-minestrone-soup', 'rec-asparagus-lemon-sauce'], NONE = ['rec-sweet-potato-hash-egg'];
    for (const id of [...HERO, ...SMALL, ...NONE]) {
      await s.go('#/recipes/' + id); await s.page.waitForFunction(() => { const i = document.querySelector('.pw-rhead .pw-thumb.hero img'); return i && i.complete && i.naturalWidth > 0; }, null, WAIT);
      res[id] = await s.page.evaluate(() => { const i = document.querySelector('.pw-rhead .pw-thumb.hero img'), r = i.getBoundingClientRect(), box = i.parentElement.getBoundingClientRect();
        const fit = getComputedStyle(i).objectFit, scale = Math.max(box.width / i.naturalWidth, box.height / i.naturalHeight);
        // Covers the box: the image element spans the whole box (no frame, no letterbox) and object-fit is cover
        // (an svg drawing has no intrinsic aspect issue but must still span the box).
        const covers = Math.abs(r.width - box.width) <= 1 && Math.abs(r.height - box.height) <= 1 && box.width > 0 && box.height > 0 && (fit === 'cover' || /\.svg/.test(i.getAttribute('src')));
        return {src: i.getAttribute('src'), fit, natural: i.naturalWidth + 'x' + i.naturalHeight, box: Math.round(box.width) + 'x' + Math.round(box.height), shown: Math.round(r.width) + 'x' + Math.round(r.height), covers, deviceScale: +(scale * devicePixelRatio).toFixed(2), cssScale: +scale.toFixed(2)}; });
    }
    // Large file: covers the box and is sharp at 1280 (at most 1.0 device pixel per file pixel). At 390 (device pixel
    // ratio 2) the same file is required to cover the box at no more than 1.0 CSS pixel per file pixel.
    // 360 px file only: covers the box, CSS upscale at most 1.5. No photo: the drawing covers the box.
    const ok = HERO.every(k => res[k].src.includes('/hero/') && res[k].covers && (s.phone ? res[k].cssScale <= 1.0 : res[k].deviceScale <= 1.0))
      && SMALL.every(k => res[k].covers && res[k].cssScale <= 1.5) && NONE.every(k => res[k].src.includes('no-picture') && res[k].covers);
    return [ok, res];
  },
  async 'F9 a date with a five-digit year is stopped with words, not a schema message'(s) {
    await s.go('#/pantry/ing-egg');
    const before = (await s.mcp.call(P + 'pantry.list', {include_out: true})).items.find(i => i.ingredient_id === 'ing-egg');
    await s.press(s.page.locator('.pw-page button:has-text("Update stock")')); await s.page.waitForSelector('dialog[open]', WAIT);
    const p = s.page.locator('dialog[open]');
    await p.locator('input[type=date]').click(); await s.page.keyboard.type('11202026'); await s.page.keyboard.type('7');
    const typed = await p.locator('input[type=date]').inputValue();
    await s.press(p.locator('button[type=submit]')); await sleep(2000);
    const after = (await s.mcp.call(P + 'pantry.list', {include_out: true})).items.find(i => i.ingredient_id === 'ing-egg');
    const msg = await p.locator('.form-error').textContent().catch(() => ''), invalid = await p.locator('input[type=date]').evaluate(e => !e.checkValidity()).catch(() => null);
    return [!/inputSchema|Arguments do not match/.test(msg) && after.use_by === before.use_by && after.quantity === before.quantity && (invalid || /four-digit year/.test(msg)), {typed, msg, invalid, before: before.use_by, after: after.use_by}];
  },
  async 'F10 a variant does not show its base recipe\'s picture'(s) {
    const res = {};
    for (const id of ['rec-quick-chili-with-lentils', 'rec-turkey-bolognese']) { await s.go('#/recipes/' + id); res[id] = await s.page.locator('.pw-rhead .pw-thumb.hero img').getAttribute('src'); }
    await s.go('#/recipes'); const card = await s.page.locator('.pw-rcard[data-record-id="rec-quick-chili-with-lentils"] img').getAttribute('src').catch(() => null);
    return [Object.values(res).every(x => x.includes('no-picture')) && (card === null || card.includes('no-picture')), {...res, card}];
  },
  async 'F11 a long save shows that it is saving'(s) {
    await s.go('#/recipes/rec-sweet-potato-hash-egg');
    await s.press(s.page.locator('button[aria-label="Edit recipe"]')); await s.page.waitForSelector('section.pw-formpage', WAIT);
    await s.page.fill('section.pw-formpage input[type=text]', 'Sweet potato hash with feta');
    const seen = new Set(); let on = true;
    const watch = (async () => { while (on) { seen.add(await s.page.evaluate(() => (document.querySelector('section.pw-formpage button[type=submit]')?.textContent || '') + '|' + (document.querySelector('#status')?.textContent || '')).catch(() => '')); await sleep(40); } })();
    await s.press(s.page.locator('section.pw-formpage button[type=submit]')); await s.page.waitForSelector('section.pw-formpage', {state: 'detached', ...WAIT}); on = false; await watch; await s.idle();
    const r = (await s.mcp.call(P + 'recipes.get', {id: 'rec-sweet-potato-hash-egg'})).recipe.title;
    return [[...seen].some(x => /Saving/.test(x)) && r === 'Sweet potato hash with feta', {seen: [...seen].slice(0, 6), title: r}];
  },
};

runChecks(CHECKS, {schema: 'platewright.web-quality.v1', run: 'quality'});
