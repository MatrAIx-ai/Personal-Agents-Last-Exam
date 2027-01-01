'use strict';
// Browser tests of the body area: Targets + Profile (energy, macros, weight goal, energy used, nutrients, profile), Macro Scheduler,
// Display Settings and the biometric dialog. Run as gui.test.cjs is run; each test also runs on its own.
const test = require('node:test');
const assert = require('node:assert/strict');
const {startMorselog} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, writesSince} = require('./support/browser.cjs');

const TODAY = '2026-11-18', WIDTHS = [1920, 1280, 390];
let host, browser, context, page;

const call = (name, args = {}) => host.agent.call('morselog.' + name, args);
const dlg = title => page.locator('dialog.modal[open]').filter({has: page.locator('.modal-title', {hasText: title})});
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
const act = async locator => { await locator.click(); await idle(page); };
const go = path => visit(page, host.url, path);
const code = scope => scope.locator('.form-error').getAttribute('data-code');
const card = name => page.locator('.' + name + '-card');
async function committed(name, action) {
  const m = mark(page);
  await action();
  await idle(page);
  const w = writesSince(page, m).filter(c => c.name === 'morselog.' + name).pop();
  assert.ok(w, 'the page sent ' + name);
  assert.equal(w.result.status, 'committed', name + ': ' + JSON.stringify(w.result).slice(0, 300));
  return w;
}
// Nothing is wider than the window, at each width; tables may scroll inside their card.
async function fits(what) {
  for (const width of WIDTHS) {
    await page.setViewportSize({width, height: width < 500 ? 844 : 1000});
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const d = document.querySelector('dialog[open]'), box = d && d.getBoundingClientRect(), body = d && d.querySelector('.modal-body');
      return {page: document.documentElement.scrollWidth - innerWidth, dialog: d ? Math.max(-box.left, box.right - innerWidth, body.scrollWidth - body.clientWidth) : 0,
        small: [...(d || document.getElementById('page')).querySelectorAll('select, input:not([type="checkbox"], [type="radio"]), button, h2, h3')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).length};
    });
    assert.ok(r.page <= 0 && r.dialog <= 1 && r.small === 0, what + ' at ' + width + ' px: ' + JSON.stringify(r));
  }
  await page.setViewportSize({width: 1600, height: 1000});
}

test.before(async () => {
  host = await startMorselog({seed: 'default'});
  browser = await launch();
  context = await browser.newContext({viewport: {width: 1600, height: 1000}});
  page = await openPage(context);
  await page.goto(host.accessUrl);
  await idle(page);
});
test.after(async () => {
  assert.deepEqual(page.morselog.errors, [], 'no console error');
  assert.deepEqual(page.morselog.strays, [], 'no stray null, undefined or NaN');
  if (browser) await browser.close();
  if (host) await host.close();
});

test('layout: the three pages and the dialogs fit at 1920, 1280 and 390 px, with no disabled control left', async () => {
  for (const [path, title, cards] of [['/targets', 'Targets + Profile', ['Energy and Macros', 'Your Weight Goal', 'Energy You Use', 'Nutrient Targets', 'Profile', 'Target History']],
    ['/more/macros', 'Macro Scheduler', ['Weekly Schedule', 'Templates', 'The Next Two Weeks']], ['/more/display', 'Display Settings', ['Units', 'Diary', 'Diary Groups', 'Highlighted Nutrients', 'Nutrients in the Diary']]]) {
    await go(path);
    assert.equal(await page.locator('h1.page-title').innerText(), title);
    assert.deepEqual(await page.locator('#page h2').allInnerTexts(), cards);
    assert.equal(await page.locator('.rail .is-active').count() > 0, true, title + ' is marked in the rail');
    await fits(title);
  }
  assert.equal(await page.locator('#page button:disabled:not(.key-list button, .pick-tools button)').count(), 0);
  // A date before the first weight and target: the cards say what is missing.
  await go('/targets?date=2024-06-01');
  assert.match(await card('expenditure').innerText(), /Needs a weight[\s\S]*Log a weight in the card above/);
  assert.match(await card('macro').innerText(), /Default for women aged/);
  await btn(card('macro'), 'SEE HOW IT ADDS UP').click();
  await fits('Targets before the first weight');
  await go('/targets');
  for (const [open, title] of [[() => btn(card('weight'), 'Update goal weight'), 'Set a Weight Goal'], [() => btn(card('expenditure'), 'Update baseline activity'), 'Baseline Activity'],
    [() => btn(card('profile'), 'Update body fat'), 'Body Fat'], [() => btn(card('macro'), 'CHANGE ENERGY TARGET'), 'Edit Energy and Macro Targets']]) {
    await act(open());
    assert.ok(await dlg(title).isVisible(), title);
    await fits(title);
    await page.keyboard.press('Escape');
    assert.equal(await dlg(title).count(), 0, 'Escape closes ' + title);
  }
});

test('macros: ratios from a common split, a sum off 100, fixed grams and the keto split are saved as target versions', async () => {
  await go('/targets');
  const box = card('macro');
  assert.deepEqual(await box.locator('.seg').allInnerTexts(), ['Ratios', 'Fixed Targets', 'Keto Calculator']);
  await box.getByLabel('Start from a common split').selectOption('higher_protein');
  await box.getByLabel('Protein, percent of energy').fill('35');
  await act(btn(box, 'SAVE RATIOS'));
  assert.equal(await code(box), 'invalid_range');
  assert.match(await box.locator('.macro-panel .page-notices').innerText(), /add up to 105%/);
  await box.getByLabel('Protein, percent of energy').fill('30');
  let w = await committed('targets.set', () => btn(box, 'SAVE RATIOS').click());
  assert.deepEqual(w.args.macros, {mode: 'percent', protein: 30, carbs: 40, fat: 30});
  assert.equal(await box.getByLabel('Start from a common split').inputValue(), 'higher_protein');
  await act(btn(box, 'SAVE RATIOS'));
  assert.equal(await code(box), 'no_change');

  await box.getByLabel('Protein, percent of energy').fill('70');
  await act(btn(box, 'SAVE RATIOS'));
  assert.equal(await code(box), 'invalid_range');
  await act(box.getByRole('tab', {name: 'Fixed Targets'}));
  await act(btn(dlg('Discard what you typed?'), 'Discard'));
  assert.equal(await box.locator('.page-notices:visible').count(), 0, 'the message about the ratios stays with them');
  assert.equal(new URL(page.url()).searchParams.get('macro'), 'grams');
  for (const [label, grams] of [['Protein', '120'], ['Carbs', '190'], ['Fat', '65']]) await box.getByLabel(label + ', grams').fill(grams);
  w = await committed('targets.set', () => btn(box, 'SAVE FIXED TARGETS').click());
  assert.deepEqual((await call('targets.get')).macros.grams, {protein: 120, carbs: 190, fat: 65});

  await act(box.getByRole('tab', {name: 'Keto Calculator'}));
  const early = mark(page);
  await box.getByLabel('Net Carbs limit in grams').fill('600');
  await act(btn(box, 'USE THIS SPLIT'));
  assert.match(await box.locator('.macro-panel .page-notices').innerText(), /Nothing is left for fat: 600 g of carbs/);
  assert.equal(writesSince(page, early).length, 0);
  await box.getByLabel('Net Carbs limit in grams').fill('30');
  w = await committed('targets.set', () => btn(box, 'USE THIS SPLIT').click());
  const {kcal} = (await call('targets.get')).energy, m = w.args.macros;
  assert.equal(m.carbs, 30);
  assert.ok(Math.abs(4 * (m.protein + m.carbs) + 9 * m.fat - kcal) <= 9, 'fat fills the rest of the energy target');
  await page.reload(); await idle(page);
  assert.equal(await box.getByRole('tab', {name: 'Keto Calculator'}).getAttribute('aria-selected'), 'true', 'a reload keeps the tab');

  await act(btn(box, 'SEE HOW IT ADDS UP'));
  assert.match(await box.locator('.breakdown').innerText(), /Keeps your weight[\s\S]*Energy target/);
  await box.locator('.advanced summary').click();
  const parts = box.getByRole('group', {name: 'Net carbs leave out'});
  assert.deepEqual(await parts.getByRole('checkbox').evaluateAll(all => all.map(x => x.checked)), [true, true, false, false]);
  await committed('settings.update', () => parts.getByLabel('Fructose').check());
  assert.deepEqual((await call('settings.get')).settings.net_carbs_without, ['fiber', 'sugar_alcohol', 'fructose']);
  await committed('settings.update', () => parts.getByLabel('Fructose').uncheck());
  await committed('settings.update', () => box.getByLabel('Total carbs').check());
  assert.match(await box.locator('.macro-row[data-macro="carbs"]').innerText(), /^Carbs/, 'the macro is named after what it counts');
  await committed('settings.update', () => box.getByRole('switch', {name: 'Exercise raises the target'}).click());
  const {settings} = await call('settings.get');
  assert.deepEqual([settings.carbs, settings.energy.add_exercise], ['total', true]);
  // The page names both numbers: the target, and what the day aims for with its exercise, as the diary has it.
  const day = (await call('diary.get')).energy;
  assert.ok(day.exercise > 0);
  assert.match(await box.locator('.energy-box').innerText(), new RegExp(kcal.toLocaleString('en-US') + ' kcal before exercise[\\s\\S]*With the exercise logged today: ' + Math.round(day.target).toLocaleString('en-US') + ' kcal'));

  // Another mode in the dialog keeps the split: shares become their grams, and come back as they were.
  await call('targets.set', {effective_from: TODAY, energy: {kcal: 2000}, macros: {mode: 'percent', protein: 25, carbs: 45, fat: 30}, request_id: 'body-mode-1', expected_version: (await call('targets.get')).version});
  await go('/targets');
  await act(btn(box, 'CHANGE ENERGY TARGET'));
  const d = dlg('Edit Energy and Macro Targets'), numbers = async () => { const out = []; for (const x of ['Protein', 'Carbs', 'Fat']) out.push(await d.getByLabel(x, {exact: true}).inputValue()); return out; };
  await d.getByLabel('Macro mode').selectOption('grams');
  assert.deepEqual(await numbers(), ['125', '225', '66.7']);
  await d.getByLabel('Macro mode').selectOption('percent');
  assert.deepEqual(await numbers(), ['25', '45', '30']);
  await d.getByLabel('Effective from').fill('');
  await act(btn(d, 'SAVE TARGETS'));
  assert.equal(await code(d), 'no_change');
  await d.getByLabel('Macro mode').selectOption('grams');
  await act(btn(d, 'SAVE TARGETS'));
  assert.match(await d.locator('.form-error').innerText(), /Enter a date/);
  await act(btn(d, 'CANCEL'));
});

test('weight goal: too fast a rate is refused, a goal sets the energy target, and it can be ended', async () => {
  await go('/targets');
  const box = card('weight'), before = await call('goals.get');
  await act(btn(box, 'Update goal weight'));
  let d = dlg('Set a Weight Goal');
  await d.getByLabel('Goal weight in kg').fill('62');
  await d.getByLabel('Weekly rate in kg').fill('0.9');
  assert.match(await d.locator('.goal-preview').innerText(), /less than your body uses at rest/);
  await act(btn(d, 'SAVE GOAL'));
  assert.equal(await code(d), 'invalid_range');
  await d.getByLabel('Weekly rate in kg').fill('0.25');
  const shown = Number((await d.locator('.goal-kcal strong').innerText()).replace(/\D/g, ''));
  const w = await committed('goals.set', () => btn(d, 'SAVE GOAL').click());
  assert.equal(w.result.goal.energy_kcal, shown, 'the preview is what the App saves');
  assert.match(await page.locator('.energy-value').innerText(), new RegExp(shown.toLocaleString('en-US')));
  assert.match(await box.locator('.weight-box').innerText(), /Lose weight to 62 kg[\s\S]*of the way/);
  assert.equal((await call('goals.get')).past.length, before.past.length + (before.goal ? 1 : 0));
  await act(btn(box, 'END THIS GOAL'));
  d = dlg('End This Goal');
  await committed('goals.end', () => btn(d, 'END GOAL').click());
  const after = await call('goals.get');
  assert.deepEqual([after.goal, (await call('targets.get')).energy.kcal], [null, after.maintenance_kcal]);
  assert.match(await box.locator('.weight-box').innerText(), /No weight goal/);
  await act(btn(box, 'SET A GOAL'));
  assert.ok(await dlg('Set a Weight Goal').isVisible());
  await act(btn(dlg('Set a Weight Goal'), 'CANCEL'));
  await act(btn(box, 'Add weight'));
  await dlg('Add Biometric').getByLabel('Weight', {exact: true}).fill('67.1');
  await dlg('Add Biometric').getByLabel('Time').fill('08:20');
  await committed('biometrics.add', () => btn(dlg('Add Biometric'), 'ADD TO DIARY').click());
  assert.match(await box.locator('.weight-box').innerText(), /67\.1 kg/);
});

test('energy used: baseline activity, a BMR of one’s own and digestion change the day’s total', async () => {
  await go('/targets');
  const box = card('expenditure'), total = async () => Number((await box.locator('.use-total strong').innerText()).replace(/\D/g, ''));
  await act(btn(box, 'Update baseline activity'));
  await dlg('Baseline Activity').getByText('Moderately active').click();
  await committed('profile.update', () => btn(dlg('Baseline Activity'), 'SAVE').click());
  let x = (await call('profile.get')).expenditure;
  assert.deepEqual([x.baseline_level, await total()], ['moderate', x.total]);
  await box.getByLabel('Your own', {exact: true}).check();
  await box.getByLabel('Your BMR in kcal').fill('90');
  await act(btn(box, 'SAVE BMR'));
  assert.equal(await code(box), 'invalid_range');
  await box.getByLabel('Your BMR in kcal').fill('1450');
  await committed('settings.update', () => btn(box, 'SAVE BMR').click());
  await committed('settings.update', () => box.getByRole('switch').click());
  x = (await call('profile.get')).expenditure;
  assert.deepEqual([x.bmr, x.formula, x.tef > 0, await total()], [1450, 'entered', true, x.total]);
  assert.equal(await box.getByRole('switch').evaluate(e => e === document.activeElement), true, 'the switch keeps the focus');
  await committed('settings.update', () => box.getByLabel('Worked out').check());
  assert.equal((await call('settings.get')).settings.energy.bmr_kcal, null);
});

test('nutrient targets: the Visible switch saves, a professional limit needs a reason, defaults can be put back', async () => {
  await page.setViewportSize({width: 390, height: 844});
  for (const tab of ['general', 'vitamins', 'minerals', 'carbohydrates', 'lipids', 'protein']) {
    await go('/targets?tab=' + tab);
    assert.ok(await page.locator('.nutrient-targets-card .table-scroll').evaluate(x => x.scrollWidth <= x.clientWidth), tab + ' fits a phone with its switches');
  }
  await page.setViewportSize({width: 1600, height: 1000});
  await go('/targets?tab=minerals');
  const box = card('nutrient-targets'), row = id => box.locator('tr[data-nutrient="' + id + '"]');
  const w = await committed('settings.update', () => row('iodine').getByRole('switch').click());
  assert.deepEqual(w.args.visible_nutrients, {iodine: true});
  await committed('settings.update', () => row('zinc').getByRole('switch').click());
  assert.deepEqual((await call('settings.get')).settings.visible_nutrients, {...w.result.settings.visible_nutrients, zinc: false});
  await act(btn(row('sodium'), 'Edit Sodium target'));
  let d = dlg('Edit Target: Sodium');
  await d.getByLabel('Maximum').fill('2300');
  await act(btn(d, 'SAVE TARGET'));
  assert.equal(await code(d), 'override_reason_required');
  await d.getByLabel('Reason').fill('Cleared with my cardiologist by phone.');
  await committed('targets.set', () => btn(d, 'SAVE TARGET').click());
  assert.match(await row('sodium').innerText(), /2,300[\s\S]*override/);
  await act(btn(row('potassium'), 'Edit Potassium target'));
  d = dlg('Edit Target: Potassium');
  await d.getByRole('button', {name: 'FILL IN THE DEFAULTS'}).click();
  await committed('targets.set', () => btn(d, 'SAVE TARGET').click());
  const p = (await call('targets.get')).rows.find(r => r.nutrient === 'potassium');
  assert.equal(p.minimum, p.default_minimum);
  await go('/targets?tab=minerals');
  assert.deepEqual([await row('iodine').getByRole('switch').isChecked(), await row('zinc').getByRole('switch').isChecked()], [true, false], 'kept after a reload');
});

test('profile: the form saves what changed, checks it, and the page follows', async () => {
  await go('/targets');
  const box = card('profile');
  await act(btn(box, 'SAVE PROFILE'));
  assert.equal(await code(box), 'no_change');
  await box.getByLabel('Height in centimeters').fill('168');
  assert.equal(await box.getByLabel('Height, inches').inputValue(), '6', 'feet and inches follow the centimeters');
  await box.getByLabel('Height in centimeters').fill('20');
  assert.equal(await box.getByLabel('Height, feet').inputValue(), '5', 'they stay while the centimeters are no height');
  await act(btn(box, 'SAVE PROFILE'));
  assert.match(await box.locator('.page-notices').innerText(), /height from 50 to 272 cm/);
  assert.equal(await box.getByLabel('Height in centimeters').getAttribute('aria-invalid'), 'true');
  await box.getByLabel('Height in centimeters').fill('168');
  assert.equal(await box.locator('.page-notices:visible, [aria-invalid="true"]').count(), 0);
  await box.getByLabel('lb, in, °F').check();
  let w = await committed('profile.update', () => btn(box, 'SAVE PROFILE').click());
  assert.deepEqual([w.args.height_cm, w.args.units, w.args.sex], [168, {mass: 'oz', glucose: 'mg/dL'}, undefined]);
  assert.match(await card('weight').locator('.weight-box').innerText(), /\d lb/, 'weights are now in pounds');
  await box.getByLabel('Birth year').fill('2015');
  await act(btn(box, 'SAVE PROFILE'));
  assert.equal(await code(box), 'invalid_range');
  await box.getByLabel('Birth year').fill('1991');
  await btn(box, 'ADD A PERIOD').click();
  await box.getByLabel('Kind of period').selectOption('lactation');
  await box.getByLabel('First day').fill('2026-09-01');
  w = await committed('profile.update', () => btn(box, 'SAVE PROFILE').click());
  assert.deepEqual(w.args, {birth_date: '1991-04-12', life_stages: [{kind: 'lactation', from: '2026-09-01', to: null}], request_id: w.args.request_id, expected_version: w.args.expected_version});
  await card('nutrient-targets').locator('.defaults summary').click();
  assert.match(await card('nutrient-targets').locator('.defaults').innerText(), /breastfeeding, aged/);
  await box.getByLabel('Male', {exact: true}).check();
  assert.equal(await box.getByLabel('First day').count() && await box.getByLabel('First day').isVisible(), false, 'periods belong to a female profile');
  w = await committed('profile.update', () => btn(box, 'SAVE PROFILE').click());
  assert.deepEqual([w.args.sex, w.args.life_stages], ['male', []]);
  await act(btn(box, 'Update body fat'));
  await dlg('Body Fat').getByLabel('Body fat in percent').fill('28');
  await committed('profile.update', () => btn(dlg('Body Fat'), 'SAVE').click());
  assert.match(await box.locator('[data-field="body-fat"]').innerText(), /Entered by you[\s\S]*28%/);
});

test('stale form: a change made elsewhere is shown as a conflict, and nothing is overwritten', async () => {
  await go('/more/display');
  const other = await call('settings.get');
  await call('settings.update', {diary: {start_week_on: 'mon'}, request_id: 'body-stale-1', expected_version: other.version});
  const box = page.locator('.diary-card-settings'), ring = box.getByLabel('Balance');
  await act(ring);
  assert.match(await box.locator('.page-notices').innerText(), /Changed elsewhere/);
  assert.equal(await ring.isChecked(), false, 'the choice goes back');
  await act(btn(box, 'Reload and review'));
  assert.equal(await box.getByLabel('Monday').isChecked(), true, 'the other change shows');
  await committed('settings.update', () => box.getByLabel('Balance').check());
  assert.equal((await call('settings.get')).settings.energy.third_ring, 'balance');
});

test('macro schedule: create, schedule, change one day, edit and archive a template', async () => {
  await go('/more/macros');
  const day = date => page.locator('tr[data-date="' + date + '"]');
  await act(page.getByRole('button', {name: 'NEW TEMPLATE'}));
  let d = dlg('New Template');
  await btn(d, 'SAVE TEMPLATE').click();
  assert.equal(await code(d), 'required');
  await d.getByLabel('Template name').fill('Long Run Day');
  for (const [label, v] of [['Protein', '40'], ['Carbs', '40'], ['Fat', '70']]) await d.getByLabel(label, {exact: true}).fill(v);
  await act(btn(d, 'SAVE TEMPLATE'));
  assert.equal(await code(d), 'invalid_range');
  await d.getByLabel('Macros').selectOption('grams');
  assert.equal(await d.locator('.form-error:visible').count(), 0, 'grams need not make 100%');
  assert.equal(await d.getByLabel('Fat', {exact: true}).inputValue(), '70');
  await d.getByLabel('Macros').selectOption('percent');
  await d.getByLabel('Energy in kcal').fill('2400');
  await d.getByLabel('Start from a common split').selectOption('endurance');
  assert.match(await d.locator('.total-note').innerText(), /100%: 90 g protein, 360 g carbs, 67 g fat/);
  const w = await committed('macros.save_template', () => btn(d, 'SAVE TEMPLATE').click()), id = w.result.template.id;
  await page.getByLabel('Sunday').selectOption(id);
  await page.getByLabel('Schedule starts on').fill('2026-11-20');
  await committed('macros.set_schedule', () => btn(page, 'SAVE SCHEDULE').click());
  assert.match(await day('2026-11-22').innerText(), /Long Run Day · weekly schedule[\s\S]*2,400 kcal/);
  await act(btn(day('2026-11-21'), 'Change the targets of Sat, Nov 21, 2026'));
  d = dlg('Targets for This Day');
  await fits('Targets for This Day');
  await d.getByText('Long Run Day').click();
  await committed('macros.set_day', () => btn(d, 'SAVE').click());
  assert.match(await day('2026-11-21').innerText(), /chosen for this day/);
  await act(btn(page, 'Archive Long Run Day'));
  assert.equal(await page.locator('dialog.modal[open]').count(), 0, 'no question about something that cannot be done');
  assert.match(await card('templates').locator('.page-notices').innerText(), /“Long Run Day” is in use on Sunday in the schedule from Nov 20, 2026 and on Nov 21, 2026\./);
  await act(btn(page, 'Edit Long Run Day'));
  await dlg('Edit Template').getByLabel('Energy in kcal').fill('2500');
  await committed('macros.save_template', () => btn(dlg('Edit Template'), 'SAVE TEMPLATE').click());
  assert.match(await day('2026-11-22').innerText(), /2,500 kcal/);
  await act(btn(day('2026-11-21'), 'Change the targets of Sat, Nov 21, 2026'));
  d = dlg('Targets for This Day');
  await d.getByText('Your usual targets').click();
  await committed('macros.set_day', () => btn(d, 'SAVE').click());
  await page.getByLabel('Schedule starts on').fill('2026-11-20');
  assert.equal(await page.getByLabel('Sunday').locator('option:checked').innerText(), 'Long Run Day', 'a later start date shows the schedule of that date');
  await page.getByLabel('Sunday').selectOption('');
  await committed('macros.set_schedule', () => btn(page, 'SAVE SCHEDULE').click());
  await act(btn(page, 'Archive Long Run Day'));
  await committed('macros.archive_template', () => btn(dlg('Archive “Long Run Day”?'), 'Archive').click());
  assert.equal(await page.locator('.template', {hasText: 'Long Run Day'}).count(), 0);
});

test('display settings: units, layout, group names, highlighted nutrients and the nutrient list are saved', async () => {
  await go('/more/display');
  // Stone is for the body weight alone, with two decimals.
  await committed('profile.update', () => page.getByLabel('stone, cm, °C').check());
  await go('/targets');
  assert.match(await page.locator('.goal-settings').innerText(), /Present Weight\s+\d+\.\d{1,2} st on/);
  await go('/dashboard');
  assert.match(await page.locator('main').innerText(), /Latest weight\s+\d+\.\d{1,2} st\b/);
  await go('/more/display');
  await committed('profile.update', () => page.getByLabel('kg, cm, °C').check());
  await committed('profile.update', () => page.getByLabel('mmol/L').check());
  await committed('settings.update', () => page.getByLabel('ml', {exact: true}).check());
  await committed('settings.update', () => page.getByRole('switch', {name: 'Macros in Group Headers'}).click());
  await page.getByLabel('Snacks group name').fill('Treats');
  let w = await committed('settings.update', () => btn(page, 'SAVE NAMES').click());
  assert.deepEqual(w.args.diary, {groups: {snacks: 'Treats'}});
  const keys = page.locator('.keys-card');
  const first = await keys.locator('li').first().getAttribute('data-nutrient');
  await keys.locator('li').first().getByRole('button', {name: /^Remove/}).click();
  await keys.getByLabel('Add a highlighted nutrient').selectOption('zinc');
  await btn(keys, 'Move Zinc up').click();
  w = await committed('settings.update', () => btn(keys, 'SAVE HIGHLIGHTED NUTRIENTS').click());
  assert.ok(!w.args.highlighted.includes(first) && w.args.highlighted.indexOf('zinc') === w.args.highlighted.length - 2);
  const shown = page.locator('.shown-card');
  await shown.locator('details[data-group="protein"] summary').click();
  await btn(shown.locator('details[data-group="protein"]'), 'SHOW ALL').click();
  await committed('settings.update', () => btn(shown, 'SAVE NUTRIENTS').click());
  const {settings} = await call('settings.get');
  assert.deepEqual([settings.water.unit, settings.diary.show_macros, settings.diary.groups.snacks, settings.visible_nutrients.alanine], ['ml', false, 'Treats', true]);
  await page.getByLabel('Snacks group name').fill('');
  await committed('settings.update', () => btn(page, 'SAVE NAMES').click());
  assert.equal((await call('settings.get')).settings.diary.groups.snacks, undefined);
  await page.reload(); await idle(page);
  assert.equal(await page.getByLabel('mmol/L').isChecked(), true);
});

test('biometrics: categories, a measure with its range, and a measure of one’s own', async () => {
  await go('/targets');
  await act(btn(card('profile'), 'Update weight'));
  const d = dlg('Add Biometric');
  await act(d.getByRole('button', {name: 'Back'}));
  assert.equal(await d.getAttribute('data-step'), 'picker');
  await d.getByRole('tab', {name: 'BROWSE ALL'}).click();
  const kinds = () => d.locator('.measure-row').evaluateAll(rs => rs.map(r => r.dataset.kind));
  assert.ok((await kinds()).length >= 40);
  await btn(d, 'Labs').click();
  assert.ok((await kinds()).includes('hba1c') && !(await kinds()).includes('waist'));
  await btn(d, 'All categories').click();
  await d.getByRole('searchbox').fill('fever');
  assert.deepEqual(await kinds(), ['body_temperature']);
  await fits('the measure picker');
  await act(d.locator('.measure-row'));
  await d.getByLabel('Unit', {exact: true}).selectOption('°F');
  await d.getByLabel('Body Temperature').fill('37');
  await act(btn(d, 'ADD TO DIARY'));
  assert.equal(await code(d), 'implausible_value', '37 °F is not a body temperature');
  await d.getByLabel('Body Temperature').fill('98.6');
  await fits('the reading form');
  const w = await committed('biometrics.add', () => btn(d, 'ADD TO DIARY').click());
  assert.deepEqual([w.args.value, w.args.unit, w.result.reading.name], [98.6, '°F', 'Body Temperature']);

  await act(btn(card('profile'), 'Update weight'));
  await act(d.getByRole('button', {name: 'Back'}));
  await btn(d, 'ADD CUSTOM BIOMETRIC').click();
  await fits('the custom measure form');
  await d.getByLabel('Measure name').fill('Grip Strength');
  await d.getByLabel('Measure unit').fill('kg');
  await d.getByLabel('Highest value').fill('120');
  await committed('measures.create', () => btn(d, 'SAVE MEASURE').click());
  assert.equal(await d.getAttribute('data-step'), 'form', 'it opens at once for its first reading');
  await d.getByLabel('Grip Strength').fill('41');
  await committed('biometrics.add', () => btn(d, 'ADD TO DIARY').click());
  await act(btn(card('profile'), 'Update weight'));
  await act(d.getByRole('button', {name: 'Back'}));
  assert.match(await d.locator('.measure-row', {hasText: 'Grip Strength'}).innerText(), /custom[\s\S]*41 kg · Nov 18, 2026/);
  await act(d.locator('.measure-row', {hasText: 'Grip Strength'}));
  await act(btn(d, 'ARCHIVE THIS MEASURE'));
  await committed('measures.archive', () => btn(dlg('Archive “Grip Strength”?'), 'Archive').click());
  assert.equal(await d.locator('.measure-row', {hasText: 'Grip Strength'}).count(), 0);
  await act(btn(d, 'CANCEL'));
});
