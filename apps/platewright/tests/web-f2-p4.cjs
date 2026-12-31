'use strict';
// Browser checks of the planner: Weeks and Days, drag and Move, Random, note-only meals, meal-plan rules (group P4).
// Each entry: async (s) => [ok, detail], s being the session of tests/web-session.cjs (page, mcp, go, press, twice,
// nav, idle, status, forms, event, phone). Run with: node tests/web-f2.cjs --group p4
// The household's today is Sunday 8 November 2026 (its week runs Monday to Sunday). Every write is confirmed over the
// independent Agent MCP connection; the desktop runs drag with the mouse, the phone moves through Move… with taps.
const crypto = require('node:crypto');
const {sleep, WAIT, P} = require('./web-session.cjs');

const TODAY = '2026-11-08';
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const plan = async (s, start, end = start) => (await s.mcp.call(P + 'plan.get', {start, end}));
const slotOf = async (s, id) => (await plan(s, id.slice(0, 10))).slots.find(x => x.id === id) || null;
// What a meal holds, for comparing two reads (dishes, people, note, title).
const content = x => x && x.state === 'planned' ? JSON.stringify([x.dishes.map(d => [d.kind, d.recipe_id, d.leftovers_of || null]), x.attendees, x.guests.map(g => g.guest_id), x.note || null, x.title || null]) : null;
// Two future meals of the Days window that can move (planned, no later meal takes their leftovers, none of their
// dishes is leftovers) and an empty meal of the same type on another future day; of the possible pairs, the one whose
// two places stand closest on the page (a drag with the mouse covers them without scrolling).
async function movable(s) {
  const p = await plan(s, TODAY, addDays(TODAY, 6));
  const taken = new Set(p.slots.flatMap(x => x.dishes.filter(d => d.leftovers_of).map(d => d.leftovers_of)));
  const free = p.slots.filter(x => x.state === 'planned' && x.date > TODAY && !taken.has(x.id) && x.dishes.length && x.dishes.every(d => d.kind === 'recipe'));
  const ids = new Set(p.slots.map(x => x.id));
  const top = async sel => (await s.page.locator(sel).first().boundingBox()).y;
  let best = null;
  for (const a of free) {
    const ya = await top(`[data-slot-wrap="${a.id}"]`);
    for (const d of p.days.map(x => x.date).filter(d => d > TODAY && d !== a.date && !ids.has(d + ':' + a.meal))) {
      const far = Math.abs(await top(`.pw-day[data-date="${d}"] > header`) - ya);
      for (const b of free.filter(x => x !== a)) {
        const score = far + Math.abs(await top(`[data-slot-wrap="${b.id}"]`) - ya);
        if (!best || score < best.score) best = {a, b, empty: d + ':' + a.meal, score};
      }
    }
  }
  if (!best) throw new Error('no movable meal in the Days window');
  return best;
}
const wrapIn = (s, id) => s.page.locator(`[data-slot-wrap="${id}"]`);
const handle = (s, id) => s.page.locator(`[data-slot-wrap="${id}"] .pw-plan-drag`);
// A real drag with the mouse: press on the handle, move in steps, release over the target.
async function drag(s, from, to) {
  const f0 = await from.boundingBox(), t0 = await to.boundingBox();
  await s.page.evaluate(y => window.scrollBy(0, y), (f0.y + t0.y) / 2 - 450 + 20);
  const a2 = await from.boundingBox(), b = await to.boundingBox();
  await s.page.mouse.move(a2.x + a2.width / 2, a2.y + a2.height / 2); await s.page.mouse.down();
  const x0 = a2.x + a2.width / 2, y0 = a2.y + a2.height / 2, x1 = b.x + b.width / 2, y1 = b.y + Math.min(b.height / 2, 30);
  for (let i = 1; i <= 12; i++) { await s.page.mouse.move(x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); await sleep(20); }
  await s.page.mouse.up();
}
// Move… with presses (the phone's way, and the keyboard's): a tap on the handle opens it.
async function moveDialog(s, id) {
  await handle(s, id).scrollIntoViewIfNeeded();
  await tap(s, handle(s, id));
  const d = s.page.locator('dialog[open][data-operation="platewright.plan.slot.move"]'); await d.waitFor(WAIT);
  return d;
}
async function fillMove(s, d, to) { await d.locator('input[aria-label=Date]').fill(to.slice(0, 10)); await d.locator('select[aria-label=Meal]').selectOption(to.slice(11)); }
const formError = async d => { await d.page().waitForFunction(() => document.querySelector('dialog[open] .form-error')?.textContent, null, WAIT); return [await d.locator('.form-error').textContent(), await d.locator('.form-error').getAttribute('data-code')]; };
// The App's random pick for a seed: the active recipe with the lowest sha256(seed \0 id), ties by ID (no rules apply).
async function pickFor(s, seed) {
  const ids = []; let offset = 0;
  while (offset !== null) { const r = await s.mcp.call(P + 'recipes.search', {limit: 100, offset}); ids.push(...r.items.map(x => x.id)); offset = r.next_offset; }
  const key = id => crypto.createHash('sha256').update(seed + '\0' + id).digest('hex');
  return ids.sort((x, y) => key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : x < y ? -1 : 1)[0];
}
// A press as the session makes it, on a control first scrolled into view (a tap off screen reaches nothing).
const tap = async (s, loc) => { await loc.scrollIntoViewIfNeeded(); await s.press(loc); };
const openDays = async (s, start) => { await s.go('#/mealplan?view=days' + (start ? '&start=' + start : '')); await s.page.waitForSelector('.pw-plan-days7 .pw-day', WAIT); await s.idle(); };

const CHECKS = {
  async 'Weeks and Days: the switch, seven days from today or a chosen date, the address, reload and back'(s) {
    await s.go('#/mealplan');
    const seg = await s.page.locator('.pw-plan-seg button').allInnerTexts();
    await tap(s, s.page.locator('.pw-plan-seg button:has-text("Days")')); await s.idle(); await sleep(500);
    const days = await s.page.locator('.pw-day').evaluateAll(e => e.map(x => x.dataset.date));
    const hash1 = await s.page.evaluate(() => location.hash);
    const p = await plan(s, TODAY, addDays(TODAY, 6));
    const shownMeals = await s.page.locator('.pw-day [data-slot-wrap]').evaluateAll(e => e.map(x => x.dataset.slotWrap).sort());
    await s.page.reload(); await s.idle(); await sleep(400);
    const afterReload = [await s.page.evaluate(() => location.hash), await s.page.locator('.pw-plan-segbtn[aria-pressed=true]').innerText(), await s.page.locator('.pw-day').count()];
    await openDays(s, '2026-11-03');
    const chosen = await s.page.locator('.pw-day').evaluateAll(e => e.map(x => x.dataset.date));
    const fold = await s.page.locator('.pw-past').count();
    await tap(s, s.page.locator('.pw-plan-seg button:has-text("Weeks")')); await s.idle(); await sleep(500);
    const weeks = [await s.page.locator('.pw-weekbar').innerText(), await s.page.evaluate(() => location.hash)];
    await s.page.goBack(); await s.idle(); await sleep(800);
    const back = await s.page.locator('.pw-day').first().getAttribute('data-date');
    const want = [...Array(7)].map((_, i) => addDays(TODAY, i));
    const ok = seg.join() === 'Weeks,Days' && JSON.stringify(days) === JSON.stringify(want) && /view=days/.test(hash1) &&
      JSON.stringify(p.days.map(d => d.date)) === JSON.stringify(want) && JSON.stringify(shownMeals) === JSON.stringify(p.slots.map(x => x.id).sort()) &&
      /view=days&start=2026-11-08/.test(afterReload[0]) && afterReload[1] === 'Days' && afterReload[2] === 7 &&
      chosen[0] === '2026-11-03' && chosen.length === 7 && chosen[6] === '2026-11-09' && fold === 0 &&
      /^Monday 2 Nov/.test(weeks[0]) && !/view=days/.test(weeks[1]) && back === '2026-11-03';
    return [ok, {seg, days, hash1, afterReload, chosen, fold, weeks, back}];
  },
  async 'A meal moves to an empty meal: dragged with the mouse, or through Move… on the phone; both meals read back (MCP)'(s) {
    await openDays(s);
    const {a, empty} = await movable(s);
    const before = content(a);
    if (s.phone) { const d = await moveDialog(s, a.id); await fillMove(s, d, empty); await tap(s, d.locator('button[type=submit]')); await d.waitFor({state: 'detached', ...WAIT}); }
    else await drag(s, handle(s, a.id), s.page.locator(`.pw-day[data-date="${empty.slice(0, 10)}"] > header`));
    await s.idle(); await sleep(600);
    const [from, to] = [await slotOf(s, a.id), await slotOf(s, empty)];
    const shown = await s.page.locator(`.pw-day[data-date="${empty.slice(0, 10)}"] [data-slot-wrap="${empty}"]`).count();
    const focused = await s.page.evaluate(() => document.activeElement?.closest('[data-slot-wrap]')?.dataset.slotWrap || document.activeElement?.dataset.slotId || null);
    const st = await s.status();
    const ok = from.state === 'cleared' && content(to) === before && to.history.at(-1).action === 'moved_in' && to.history.at(-1).moved === a.id &&
      shown === 1 && focused === empty && /^Moved /.test(st.text) && !st.error;
    return [ok, {from: from.state, to: content(to), before, shown, focused, st}];
  },
  async 'Move… without a pointer: Enter on a meal\'s handle opens it, Escape gives the focus back, the sheet offers it too'(s) {
    await openDays(s);
    const {a} = await movable(s);
    await handle(s, a.id).focus(); await s.page.keyboard.press('Enter');
    const d = s.page.locator('dialog[open][data-operation="platewright.plan.slot.move"]'); await d.waitFor(WAIT);
    const fields = [await d.locator('input[aria-label=Date]').inputValue(), await d.locator('select[aria-label=Meal]').inputValue()];
    await s.page.keyboard.press('Escape'); await d.waitFor({state: 'detached', ...WAIT}); await sleep(300);
    const back = await s.page.evaluate(() => document.activeElement?.closest('[data-slot-wrap]')?.dataset.slotWrap || null);
    await tap(s, s.page.locator(`[data-slot-id="${a.id}"]`)); await s.page.waitForSelector('dialog.pw-sheet[open]', WAIT);
    const btn = s.page.locator('dialog.pw-sheet .pw-actions button:has-text("Move")');
    const enabled = !(await btn.isDisabled());
    await tap(s, btn); await d.waitFor(WAIT);
    const one = await s.page.locator('dialog[open]').count();
    const ok = fields[0] === a.date && fields[1] === a.meal && back === a.id && enabled && one === 1 && JSON.stringify(await slotOf(s, a.id).then(content)) === JSON.stringify(content(a));
    return [ok, {fields, back, enabled, one}];
  },
  async 'A drop on a planned meal asks to swap: Cancel changes nothing, Swap exchanges the two (MCP)'(s) {
    await openDays(s);
    const {a, b} = await movable(s);
    const ask = async () => {
      if (s.phone) { const d = await moveDialog(s, a.id); await fillMove(s, d, b.id); await tap(s, d.locator('button[type=submit]')); return d; }
      await drag(s, handle(s, a.id), wrapIn(s, b.id).locator('.pw-slot'));
      const d = s.page.locator('dialog[open][data-operation="platewright.plan.slot.move"]'); await d.waitFor(WAIT); return d;
    };
    let d = await ask();
    const [said, code] = s.phone ? await formError(d) : [await d.innerText(), null];
    const typed = s.phone ? await d.locator('input[aria-label=Date]').inputValue() : null;
    await tap(s, d.locator('button:has-text("Cancel")')); await d.waitFor({state: 'detached', ...WAIT}); await sleep(300);
    const unchanged = content(await slotOf(s, a.id)) === content(a) && content(await slotOf(s, b.id)) === content(b);
    d = await ask();
    if (s.phone) { await formError(d); await d.locator('input[aria-label="Swap the two meals"]').check(); await tap(s, d.locator('button[type=submit]')); }
    else await tap(s, d.locator('button[type=submit]'));
    await d.waitFor({state: 'detached', ...WAIT}); await s.idle(); await sleep(500);
    const [a2, b2] = [await slotOf(s, a.id), await slotOf(s, b.id)];
    const ok = /already has/.test(said) && (s.phone ? code === 'conflict' && typed === b.id.slice(0, 10) : /Swap the two meals\?/.test(said)) && unchanged &&
      content(a2) === content(b) && content(b2) === content(a);
    return [ok, {said, code, typed, unchanged, a2: content(a2), b2: content(b2)}];
  },
  async 'A move to a past day is refused with the reason and the meal stays; a cooked meal cannot move and says why'(s) {
    await openDays(s, '2026-11-05');
    const src = '2026-11-08:dinner', before = content(await slotOf(s, src));
    let said, code = null;
    if (s.phone) {
      const d = await moveDialog(s, src); await fillMove(s, d, '2026-11-07:dinner'); await tap(s, d.locator('button[type=submit]'));
      [said, code] = await formError(d); await tap(s, d.locator('button:has-text("Cancel")')); await d.waitFor({state: 'detached', ...WAIT});
    } else {
      await drag(s, handle(s, src), s.page.locator('.pw-day[data-date="2026-11-07"] > header'));
      await s.page.waitForFunction(() => document.querySelector('#status')?.dataset.error, null, WAIT); said = (await s.status()).text; await s.idle(); await sleep(500);
    }
    const back = await s.page.locator(`.pw-day[data-date="2026-11-08"] [data-slot-wrap="${src}"]`).count();
    const after = content(await slotOf(s, src)), past = await slotOf(s, '2026-11-07:dinner');
    // A cooked meal of an earlier day: the handle is greyed with the reason; a press says it; its sheet's Move… is disabled.
    const cooked = (await plan(s, '2026-11-05', '2026-11-07')).slots.find(x => x.state === 'cooked');
    const h = handle(s, cooked.id), title = await h.getAttribute('title'), disabled = await h.getAttribute('aria-disabled');
    await h.scrollIntoViewIfNeeded(); await tap(s, h); await sleep(300);
    const pressed = await s.status();
    await tap(s, s.page.locator(`[data-slot-id="${cooked.id}"]`)); await s.page.waitForSelector('dialog.pw-sheet[open]', WAIT);
    const moveBtn = s.page.locator('dialog.pw-sheet .pw-actions button:has-text("Move")');
    const sheet = [await moveBtn.isDisabled(), await s.page.locator('dialog.pw-sheet .pw-plan-why').innerText()];
    const ok = /has passed/.test(said) && (s.phone ? code === 'past_slot' : true) && back === 1 && after === before && content(past) !== before &&
      /cooked/.test(title) && disabled === 'true' && pressed.error && /cooked/.test(pressed.text) && sheet[0] && /cooked/.test(sheet[1]);
    return [ok, {said, code, back, same: after === before, title, pressed, sheet}];
  },
  async 'Random adds the App\'s pick for the page\'s seed; two quick presses add one dish each, in order (MCP)'(s) {
    await s.go('#/mealplan?week=2026-11-09');
    if ((await s.mcp.call(P + 'plan.rules.list', {})).rules.length) return [false, 'the reference household has rules; the expected pick ignores them'];
    const p = await plan(s, '2026-11-09', '2026-11-15'), used = new Set(p.slots.map(x => x.id));
    const id = ['2026-11-13', '2026-11-12', '2026-11-11', '2026-11-15'].flatMap(d => ['snack', 'breakfast'].map(m => d + ':' + m)).find(x => !used.has(x));
    const menu = s.page.locator(`.pw-day[data-date="${id.slice(0, 10)}"] .pw-plan-random`);
    const choose = async label => { await menu.locator('> button').scrollIntoViewIfNeeded(); await tap(s, menu.locator('> button')); const item = menu.locator(`[role=menuitem]:has-text("${label}")`); await item.waitFor(WAIT); await tap(s, item); };
    await choose(id.slice(11).replace(/^./, c => c.toUpperCase())); await s.idle(); await sleep(500);
    const one = await slotOf(s, id);
    const want1 = await pickFor(s, id + '#0');
    // Two presses one after the other, the second while the first may still be saving.
    const h1 = one.history.length;
    const more = 'Add a random dish to ' + id.slice(11);
    await choose(more); await sleep(60); await choose(more); await sleep(800); await s.idle(); await sleep(800);
    const three = await slotOf(s, id);
    const want2 = await pickFor(s, id + '#' + h1), want3 = await pickFor(s, id + '#' + (h1 + 1));
    const got = three.dishes.map(d => d.recipe_id), st = await s.status();
    const ok = one.state === 'planned' && one.dishes.length === 1 && one.dishes[0].recipe_id === want1 && got.length === 3 && got[0] === want1 && got[1] === want2 && got[2] === want3 && !st.error;
    return [ok, {id, want: [want1, want2, want3], got, st}];
  },
  async 'Random is greyed for a past day and for a cooked meal, with the reason'(s) {
    // Today's dinner is marked cooked by the agent; its item in today's Random menu is then disabled with the reason.
    const v = (await plan(s, TODAY)).version;
    await s.mcp.call(P + 'plan.slot.mark', {id: TODAY + ':dinner', status: 'cooked', expected_version: v, request_id: 'p4-cooked-' + Date.now()});
    await openDays(s, '2026-11-05');
    const past = s.page.locator('.pw-day[data-date="2026-11-06"] .pw-plan-random');
    const pastTitle = await past.getAttribute('title');
    await tap(s, past); await sleep(300);
    const said = await s.status();
    const before = (await plan(s, '2026-11-06')).slots.map(content);
    const menu = s.page.locator(`.pw-day[data-date="${TODAY}"] .pw-plan-random`);
    await tap(s, menu.locator('> button'));
    const item = menu.locator('[role=menuitem]').filter({hasText: 'inner'});
    await item.waitFor(WAIT);
    const cooked = [await item.isDisabled(), await item.getAttribute('title')];
    await s.page.keyboard.press('Escape');
    const ok = /passed/.test(pastTitle) && said.error && /has passed/.test(said.text) && await s.page.locator('.pw-day[data-date="2026-11-06"] [role=menuitem]').count() === 0 &&
      JSON.stringify((await plan(s, '2026-11-06')).slots.map(content)) === JSON.stringify(before) && cooked[0] && /cooked/.test(cooked[1]);
    return [ok, {pastTitle, said, cooked}];
  },
  async 'A note-only meal through the Note tab: the note icon and its title, no servings or checks, the shopping list unchanged; marked eaten without portions (MCP)'(s) {
    await s.go('#/mealplan');
    const shop0 = JSON.stringify((await s.mcp.call(P + 'shopping.get', {})).list.lines);
    // Today's snack is empty: the Recipe tab is switched to Note in the plan dialog.
    await tap(s, s.page.locator('.pw-day.today .pw-add')); const d = s.page.locator('dialog[open][data-operation="platewright.plan.slot.set"]'); await d.waitFor(WAIT);
    const tabs = await d.locator('[role=tab]').allInnerTexts();
    await tap(s, d.locator('[role=tab]:has-text("Note")'));
    const noteShown = [await d.locator('input[aria-label=Title]').isVisible(), await d.locator('[data-dish]').first().isVisible()];
    await d.locator('select').nth(0).selectOption('snack');
    await tap(s, d.locator('button[type=submit]'));
    const [said, code] = await formError(d);
    await d.locator('input[aria-label=Title]').fill('Market stall lunch'); await d.locator('textarea[aria-label=Note]').fill('Pay cash');
    await tap(s, d.locator('button[type=submit]')); await d.waitFor({state: 'detached', ...WAIT}); await s.idle(); await sleep(500);
    const id = TODAY + ':snack', got = await slotOf(s, id);
    const card = s.page.locator(`[data-slot-wrap="${id}"]`);
    const look = [await card.locator('.pw-plan-noteic svg').count(), (await card.innerText()).includes('Market stall lunch'), await card.locator('.pw-servstep, .pw-warn').count(), await card.locator('img').count()];
    // Add a note from the day's own button: tomorrow's breakfast, upcoming in This week.
    // A saved meal opens in its sheet over the week (as every planned meal does); it is closed first.
    const closeSheet = async () => { const c = s.page.locator('dialog.pw-sheet[open] header button'); if (await c.count()) { await tap(s, c); await sleep(300); } };
    await closeSheet();
    await tap(s, s.page.locator('button[aria-label^="Next week"]')); await s.idle();
    await tap(s, s.page.locator('.pw-day[data-date="2026-11-09"] .pw-plan-addnote')); const d2 = s.page.locator('dialog[open][data-operation="platewright.plan.slot.set"]'); await d2.waitFor(WAIT);
    const selected = await d2.locator('[role=tab][aria-selected=true]').innerText();
    await d2.locator('select').nth(0).selectOption('breakfast'); await d2.locator('input[aria-label=Title]').fill('Bakery breakfast');
    await tap(s, d2.locator('button[type=submit]')); await d2.waitFor({state: 'detached', ...WAIT}); await s.idle();
    const shop1 = JSON.stringify((await s.mcp.call(P + 'shopping.get', {})).list.lines);
    await closeSheet();
    await tap(s, s.page.locator('.pw-bar button:has-text("This week")')); await s.idle();
    await s.page.waitForSelector('.pw-panel[aria-busy="false"]', WAIT);
    const panel = await s.page.locator('.pw-panel [data-panel=next]').innerText(), panelNote = await s.page.locator('.pw-panel [data-panel=next] .pw-plan-noteic').count();
    // Marked eaten: no portions, no pantry option.
    await tap(s, s.page.locator(`[data-slot-id="${id}"]`)); await s.page.waitForSelector('dialog.pw-sheet[open]', WAIT);
    await tap(s, s.page.locator('dialog.pw-sheet .pw-actions button:has-text("Mark eaten")'));
    const m = s.page.locator('dialog[open][data-operation="platewright.plan.slot.mark"]'); await m.waitFor(WAIT);
    const pantryBox = await m.locator('label.pw-checks').count();
    await tap(s, m.locator('button[type=submit]')); await m.waitFor({state: 'detached', ...WAIT}); await s.idle();
    const eaten = await slotOf(s, id);
    const ok = tabs.join() === 'Recipe,Note' && noteShown[0] && !noteShown[1] && /title/.test(said) && code === 'form_check' &&
      got.kind === 'note' && got.title === 'Market stall lunch' && got.note === 'Pay cash' && got.dishes.length === 0 && got.state === 'planned' &&
      look[0] === 1 && look[1] && look[2] === 0 && look[3] === 0 && selected === 'Note' && shop1 === shop0 &&
      /Bakery breakfast/.test(panel) && panelNote === 1 && pantryBox === 0 && eaten.state === 'cooked' && eaten.cooked.portions.length === 0;
    return [ok, {tabs, noteShown, said, code, got: got && [got.kind, got.title, got.note, got.state], look, selected, same: shop1 === shop0, panel, panelNote, pantryBox, eaten: eaten && [eaten.state, eaten.cooked?.portions]}];
  },
  async 'Meal Plan Rules: opened from the planner menu; create (a double press makes one), a refused form keeps its choices, edit and delete round-trip (MCP)'(s) {
    await s.go('#/mealplan');
    await tap(s, s.page.locator('.pw-plan-menu > button')); await tap(s, s.page.locator('[role=menuitem]:has-text("Meal Plan Rules")'));
    await s.page.waitForSelector('.pw-plan-rules', WAIT); await s.idle();
    const hash = await s.page.evaluate(() => location.hash);
    const rules0 = (await s.mcp.call(P + 'plan.rules.list', {})).rules;
    const cats = (await s.mcp.call(P + 'organizers.list', {kind: 'category'})).categories;
    const card = s.page.locator('.pw-plan-newrule');
    await card.locator('select[aria-label="Rule day"]').selectOption('monday'); await card.locator('select[aria-label="Meal type"]').selectOption('dinner');
    // No value chosen: refused in the form, the day and meal stay.
    await tap(s, card.locator('button.pw-plan-create')); await sleep(300);
    const refused = [await card.locator('.form-error').textContent(), await card.locator('.form-error').getAttribute('data-code'), await card.locator('select[aria-label="Rule day"]').inputValue()];
    await card.locator('select[aria-label=Value]').selectOption(cats[0].id);
    await card.locator('button.pw-plan-create').scrollIntoViewIfNeeded(); await s.twice(card.locator('button.pw-plan-create'), 60); await sleep(1500); await s.idle();
    const rules1 = (await s.mcp.call(P + 'plan.rules.list', {})).rules, made = rules1.filter(r => !rules0.some(x => x.id === r.id));
    const listed = await s.page.locator('.pw-plan-rule').count();
    // Edit: the meal becomes lunch.
    await s.page.reload(); await s.idle(); await s.page.waitForSelector('.pw-plan-rule', WAIT);
    const reloaded = await s.page.locator('.pw-plan-rules h2').innerText();
    const rule = s.page.locator(`.pw-plan-rule[data-record-id="${made[0]?.id}"]`);
    await tap(s, rule.locator('button[aria-label^="Edit"]'));
    const e = s.page.locator('dialog[open][data-operation="platewright.plan.rules.set"]'); await e.waitFor(WAIT);
    await e.locator('select[aria-label="Meal type"]').selectOption('lunch'); await tap(s, e.locator('button[type=submit]')); await e.waitFor({state: 'detached', ...WAIT}); await s.idle();
    const edited = (await s.mcp.call(P + 'plan.rules.list', {})).rules.find(r => r.id === made[0]?.id);
    await tap(s, s.page.locator(`.pw-plan-rule[data-record-id="${made[0]?.id}"] button[aria-label^="Delete"]`));
    const c = s.page.locator('dialog[open][data-operation="platewright.plan.rules.remove"]'); await c.waitFor(WAIT);
    await tap(s, c.locator('button[type=submit]')); await c.waitFor({state: 'detached', ...WAIT}); await s.idle();
    const rules3 = (await s.mcp.call(P + 'plan.rules.list', {})).rules;
    const ok = hash === '#/mealplan/rules' && /value/.test(refused[0]) && refused[1] === 'form_check' && refused[2] === 'monday' &&
      made.length === 1 && made[0].day === 'monday' && made[0].meal === 'dinner' && JSON.stringify(made[0].filter.category_ids) === JSON.stringify([cats[0].id]) &&
      listed === rules0.length + 1 && reloaded === 'Meal Plan Rules' && edited?.meal === 'lunch' && edited.day === 'monday' &&
      JSON.stringify(edited.filter.category_ids) === JSON.stringify([cats[0].id]) && rules3.length === rules0.length && !rules3.some(r => r.id === made[0].id);
    return [ok, {hash, refused, made, listed, reloaded, edited, rules3: rules3.length}];
  },
  async 'A meal with a rule: Random picks among the recipes the rule allows (MCP)'(s) {
    const cats = (await s.mcp.call(P + 'organizers.list', {kind: 'category'})).categories.filter(c => c.recipe_count > 1);
    const cat = cats[0];
    const v = (await s.mcp.call(P + 'plan.rules.list', {})).version;
    await s.mcp.call(P + 'plan.rules.set', {day: 'any', meal: 'snack', filter: {category_ids: [cat.id]}, expected_version: v, request_id: 'p4-rule-' + Date.now()});
    await s.go('#/mealplan?week=2026-11-09');
    const id = '2026-11-13:snack';
    if (await slotOf(s, id)) return [false, id + ' is not empty in this household'];
    const menu = s.page.locator('.pw-day[data-date="2026-11-13"] .pw-plan-random');
    await menu.locator('> button').scrollIntoViewIfNeeded(); await tap(s, menu.locator('> button')); await tap(s, menu.locator('[role=menuitem]:has-text("Snack")')); await s.idle(); await sleep(500);
    const got = await slotOf(s, id);
    const allowed = new Set(); let offset = 0;
    while (offset !== null) { const r = await s.mcp.call(P + 'recipes.search', {limit: 100, offset, category_ids: [cat.id]}); r.items.forEach(x => allowed.add(x.id)); offset = r.next_offset; }
    const st = await s.status();
    return [got?.dishes.length === 1 && allowed.has(got.dishes[0].recipe_id) && /rule/.test(st.text), {got: got?.dishes, allowed: allowed.size, st}];
  }
};

module.exports = {CHECKS};
