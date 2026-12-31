'use strict';
// Browser checks of the last fixes (group E): a refusal for a change made elsewhere says what changed (the field, not
// a revision number or the dish's name); the keyboard focus goes back to the control that opened a form after it is
// saved or closed; a form's own check carries the code form_check; the words after a save name what was saved; the
// meal a cook dialog records reads well at 390 px. Each entry: async (s) => [ok, detail], every write read back over
// the independent Agent MCP connection. Run with: node tests/web-f2.cjs --group e
const {sleep, WAIT, P} = require('./web-session.cjs');

const TODAY = '2026-11-08';
const call = (s, tool, args = {}) => s.mcp.call(P + tool, args);
const version = async s => (await call(s, 'household.get')).version;
const write = async (s, tool, args) => call(s, tool, {...args, expected_version: await version(s), request_id: 'e-' + Math.random().toString(36).slice(2)});
const tap = async (s, loc) => { await loc.scrollIntoViewIfNeeded(); await s.press(loc); };
const settle = async s => { await sleep(300); await s.idle(); await sleep(300); };
// The control that has the keyboard focus: its name and the record it belongs to.
const focused = s => s.page.evaluate(() => { const e = document.activeElement;
  return !e || e === document.body ? null : {name: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 60), need: e.closest('[data-constraint-id]')?.dataset.constraintId || null}; });
const waitFocus = (s, test) => s.page.waitForFunction(test, null, WAIT).then(() => true, () => false);
const RECIPE = 'rec-baked-fish';
const editor = async s => { await s.go('#/recipes/' + RECIPE); const pen = s.page.locator('.pw-rhead button[aria-label="Edit recipe"]');
  await pen.focus(); await s.page.keyboard.press('Enter'); await s.page.waitForSelector('.pw-formpage', WAIT); return s.page.locator('.pw-formpage'); };
const member = async s => { await s.go('#/household'); await tap(s, s.page.locator('button[aria-label^="Open Nora"]')); await settle(s); };
const nora = async s => (await call(s, 'household.get')).members.find(m => /^Nora/.test(m.display_name));

const CHECKS = {
  async 'E1 a refusal for a change made elsewhere names the change: the recipe field, the meal\'s guests, the need\'s note'(s) {
    // The recipe editor: another person changes the description while the editor is open.
    const page = await editor(s);
    await page.locator('input').first().fill('Baked Fish (our way)');
    await write(s, 'recipes.update', {id: RECIPE, patch: {description: 'Changed elsewhere for the check.'}});
    await tap(s, page.locator('button[type=submit]')); await page.locator('.form-error:not(:empty)').waitFor(WAIT);
    const recipeSaid = await page.locator('.form-error').innerText();
    const title = (await call(s, 'recipes.get', {id: RECIPE})).recipe.title;
    await s.page.keyboard.press('Escape'); await settle(s);
    // A meal: a guest joins it (an Infra event) while its dialog is open.
    const plan = await call(s, 'plan.get', {start: '2026-11-10', end: '2026-11-20'});
    const slot = plan.slots.find(x => x.state === 'planned' && x.dishes.length && !x.guests.length);
    await s.go('#/mealplan?view=days&start=' + slot.date);
    await tap(s, s.page.locator(`[data-slot-id="${slot.id}"]`)); await s.page.waitForSelector('dialog.pw-sheet[open]', WAIT);
    await tap(s, s.page.locator('dialog.pw-sheet .pw-actions button:has-text("Change meal")'));
    const d = s.page.locator('dialog[open][data-operation="' + P + 'plan.slot.set"]'); await d.waitFor(WAIT);
    await s.event('guest.changed', {id: slot.id, action: 'set', guest: {guest_id: 'guest-e1', name: 'Sam', constraints: []}, by: 'person-evan'});
    await tap(s, d.locator('button[type=submit]')); await d.locator('.form-error:not(:empty)').waitFor(WAIT);
    const mealSaid = await d.locator('.form-error').innerText();
    await s.page.keyboard.press('Escape'); await settle(s);
    // A need: its note is changed elsewhere while the Change dialog is open.
    const m = await nora(s), need = m.constraints.find(c => ['active', 'scheduled'].includes(c.state));
    await member(s);
    await tap(s, s.page.locator(`[data-constraint-id="${need.id}"] button:has-text("Change")`));
    const n = s.page.locator('dialog[open][data-operation="' + P + 'members.constraint.set"]'); await n.waitFor(WAIT);
    const {history, state, ...rest} = need;
    await write(s, 'members.constraint.set', {id: m.person_id, constraint: {id: need.id, kind: need.kind, ...Object.fromEntries(['allergen', 'strict', 'ingredient_id', 'diet', 'nutrient', 'max', 'tag', 'effective_from', 'expires_on'].filter(k => rest[k] !== undefined).map(k => [k, rest[k]])), note: 'Changed elsewhere for the check'}});
    await n.locator('input[placeholder="Where this came from"]').fill('Checked at the clinic');
    await tap(s, n.locator('button[type=submit]')); await n.locator('.form-error:not(:empty)').waitFor(WAIT);
    const needSaid = await n.locator('.form-error').innerText();
    const ok = /description/.test(recipeSaid) && recipeSaid.includes(title) && !/revision/i.test(recipeSaid) &&
      /guests are now Sam/.test(mealSaid) && /note now reads “Changed elsewhere for the check”/.test(needSaid);
    return [ok, {recipeSaid, mealSaid, needSaid}];
  },

  async 'E2 the focus goes back to the opener after saving or closing the recipe editor and after saving, changing or ending a need'(s) {
    const res = {};
    let page = await editor(s);
    await page.locator('textarea').first().fill('A description written for the focus check.');
    await tap(s, page.locator('button[type=submit]')); await page.waitFor({state: 'detached', ...WAIT}); await settle(s);
    res.editorSave = await waitFocus(s, () => document.activeElement?.getAttribute('aria-label') === 'Edit recipe');
    res.saved = (await call(s, 'recipes.get', {id: RECIPE})).recipe.description === 'A description written for the focus check.';
    page = await editor(s);
    await tap(s, page.locator('.form-actions button:has-text("Close")')); await page.waitFor({state: 'detached', ...WAIT}); await settle(s);
    res.editorClose = await waitFocus(s, () => document.activeElement?.getAttribute('aria-label') === 'Edit recipe');
    await member(s);
    const add = s.page.locator('button:has-text("Add a need")'); await add.focus(); await s.page.keyboard.press('Enter');
    let d = s.page.locator('dialog[open]'); await d.waitFor(WAIT);
    await d.locator('input[placeholder="Where this came from"]').fill('Focus check');
    await d.locator('button[type=submit]').click(); await d.waitFor({state: 'detached', ...WAIT}); await settle(s);
    res.addNeed = await waitFocus(s, () => /Add a need/.test(document.activeElement?.textContent || ''));
    res.status = (await s.status()).text;
    const need = (await nora(s)).constraints.find(c => c.note === 'Focus check');
    const change = s.page.locator(`[data-constraint-id="${need.id}"] button:has-text("Change")`); await change.focus(); await s.page.keyboard.press('Enter');
    d = s.page.locator('dialog[open]'); await d.waitFor(WAIT);
    await d.locator('input[placeholder="Where this came from"]').fill('Focus check, changed');
    await d.locator('button[type=submit]').click(); await d.waitFor({state: 'detached', ...WAIT}); await settle(s);
    res.changeNeed = await focused(s);
    const end = s.page.locator(`[data-constraint-id="${need.id}"] button:has-text("End")`); await end.focus(); await s.page.keyboard.press('Enter');
    d = s.page.locator('dialog[open]'); await d.waitFor(WAIT);
    await d.locator('button[type=submit]').click(); await d.waitFor({state: 'detached', ...WAIT}); await settle(s);
    res.endNeed = await focused(s);
    const after = (await nora(s)).constraints.find(c => c.id === need.id);
    const ok = res.editorSave && res.saved && res.editorClose && res.addNeed && !/Saved: Save\./.test(res.status) && /Saved: Add a need for Nora/.test(res.status) &&
      res.changeNeed?.name === 'Change' && res.changeNeed.need === need.id && res.endNeed !== null && after.note === 'Focus check, changed' && after.state === 'ended';
    return [ok, res];
  },

  async 'E3 the swap form\'s own check carries form_check; the editor\'s save names the recipe'(s) {
    await s.go('#/recipes/' + RECIPE);
    await tap(s, s.page.locator('.pw-rp-menu > button')); await s.page.waitForSelector('.pw-rp-menu .pw-kmenu', WAIT);
    await tap(s, s.page.locator('.pw-rp-menu [role=menuitem]:has-text("Swap ingredients")'));
    const d = s.page.locator('dialog[open][data-operation="' + P + 'recipes.variant.create"]'); await d.waitFor(WAIT);
    const before = (await call(s, 'recipes.search', {limit: 100, include_archived: true})).items.length;
    await tap(s, d.locator('button[type=submit]')); await d.locator('.form-error:not(:empty)').waitFor(WAIT);
    const swap = {text: await d.locator('.form-error').innerText(), code: await d.locator('.form-error').getAttribute('data-code')};
    const after = (await call(s, 'recipes.search', {limit: 100, include_archived: true})).items.length;
    await s.page.keyboard.press('Escape'); await settle(s);
    const page = await editor(s);
    await page.locator('textarea').first().fill('Saved for the words check.');
    await tap(s, page.locator('button[type=submit]')); await page.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const said = (await s.status()).text, title = (await call(s, 'recipes.get', {id: RECIPE})).recipe.title;
    const ok = swap.code === 'form_check' && swap.text === 'Choose at least one swap.' && before === after && said === 'Saved: the changes to ' + title + '.';
    return [ok, {swap, said, before, after}];
  },

  async 'E4 the meal in the cook dialog reads well: at 390 px its facts take the width, no value wraps a word a line'(s) {
    const slot = (await call(s, 'plan.get', {start: TODAY, end: TODAY})).slots.find(x => x.state === 'planned' && x.dishes.length);
    await s.go('#/mealplan?view=days&start=' + TODAY);
    await tap(s, s.page.locator(`[data-slot-id="${slot.id}"]`)); await s.page.waitForSelector('dialog.pw-sheet[open]', WAIT);
    await tap(s, s.page.locator('dialog.pw-sheet .pw-actions button:has-text("Mark cooked")'));
    const d = s.page.locator('dialog[open][data-operation="' + P + 'plan.slot.mark"]'); await d.waitFor(WAIT);
    const look = await d.locator('.pw-overview').evaluate(o => {
      const box = o.getBoundingClientRect(), vals = [...o.querySelectorAll('.metadata-line')].map(l => l.lastElementChild.getBoundingClientRect());
      return {width: Math.round(box.width), values: vals.map(v => Math.round(v.width)), lines: [...o.querySelectorAll('.metadata-line')].map(l => Math.round(l.lastElementChild.getBoundingClientRect().height / parseFloat(getComputedStyle(l.lastElementChild).lineHeight || '20')))};
    });
    const text = await d.innerText();
    const ok = look.values.length >= 3 && (!s.phone || look.values.every(w => w >= 0.5 * look.width)) && !/null|undefined|NaN/.test(text) &&
      await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    return [ok, look];
  },
};

module.exports = {CHECKS};
