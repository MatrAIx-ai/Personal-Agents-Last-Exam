'use strict';
// Browser tests of the activity area: the fasting page, the exercise and fast dialogs, and the water card with its dialogs, at
// 1920, 1280 and 390 px. Run from the repository root, inside the Playwright image (see gui/README.md):
//
//   node --test apps/morselog/tests/browser/activity.test.cjs
//
// The run holds the default seed with this file's own exercise, water and fasts, so the numbers below do not move with the
// seed. The exercise dialog and the water card belong to the diary page; here each is opened by its own module, as the diary
// opens it. Every write is read back through a separate Agent MCP connection.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {startMorselog, APP_DIR} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, callsSince} = require('./support/browser.cjs');

const TODAY = '2026-11-18', RUNNING_FROM = '2026-11-17T20:30:00-08:00', HOUR = 3600000;
const WIDTHS = [[1920, 1000], [1280, 900], [390, 844]];
let host, browser, page, seedFile;

function seed() {
  const d = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'seeds', 'default.json'), 'utf8'));
  const id = (prefix, n, width) => prefix + String(n + 1).padStart(width, '0');
  d.exercise = [['2026-11-05', '02150', null, 45, null], ['2026-11-12', '01014', null, 45, 310], ['2026-11-13', null, 'Chasing the dog at the park', 30, 120]]
    .map(([date, code, name, minutes, kcal], i) => ({id: id('ex-', i, 6), date, code, name, minutes, kcal, logged_at: date + 'T18:30:00-08:00', rev: 1}));
  d.water = [[237, '07:20'], [355, '08:40']].map(([ml, at], i) => ({id: id('wat-', i, 6), date: TODAY, ml, at: TODAY + 'T' + at + ':00-08:00'}));
  // 24 ended fasts, two days apart: three of 16.5 h (goal 16) for each of 13.25 h (goal 14); then one that is running.
  d.fasts = Array.from({length: 24}, (_, i) => {
    const start = Date.parse('2026-09-28T03:00:00Z') + i * 48 * HOUR, short = i % 4 === 1;
    return {id: id('fast-', i, 4), preset: short ? '14-10' : '16-8', goal_hours: short ? 14 : 16, start_at: new Date(start).toISOString(),
      end_at: new Date(start + (short ? 13.25 : 16.5) * HOUR).toISOString(), note: '', rev: 1};
  });
  d.fasts.push({id: 'fast-0025', preset: '16-8', goal_hours: 16, start_at: RUNNING_FROM, end_at: null, note: 'After the late dinner', rev: 1});
  Object.assign(d.counters, {exercise: 3, water: 2, fast: 25});
  return d;
}

const call = (name, args = {}) => host.agent.call('morselog.' + name, args);
// A write by someone else (the assistant), so that a form the page has open becomes stale.
async function write(name, args) {
  const {version} = await call('water.get');
  const r = await call(name, {...args, request_id: 'elsewhere-' + crypto.randomUUID(), expected_version: version});
  assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
  return r;
}
const dialog = title => page.locator('dialog.modal[open]').filter({has: page.locator('.modal-title', {hasText: title})});
const button = (scope, name) => scope.getByRole('button', {name, exact: true});
async function click(locator) { await locator.click(); await idle(page); }
// Nothing sticks out sideways: not the page, and nothing in the open dialog or the page that is not made to scroll.
async function fits(label) {
  const wide = await page.evaluate(() => {
    const root = document.querySelector('dialog[open]') || document.getElementById('page'), out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('page ' + document.documentElement.scrollWidth);
    for (const e of root.querySelectorAll('*')) {
      const style = getComputedStyle(e);
      if (e.clientWidth && e.scrollWidth > e.clientWidth + 1 && style.overflowX !== 'auto' && style.display !== 'inline' && !e.closest('svg, select, .visually-hidden')) out.push(e.className || e.tagName);
    }
    return out;
  });
  assert.deepEqual(wide, [], label + ': nothing is cut off or sticks out');
}
async function atEveryWidth(label) {
  for (const [width, height] of WIDTHS) { await page.setViewportSize({width, height}); await fits(label + ' at ' + width); }
  await page.setViewportSize({width: 1280, height: 900});
}
// Opens a dialog of the diary as the diary does: by its module, with a refresh that renders the page again.
const open = (file, name, args) => page.evaluate(async ([file, name, args]) => {
  const [module, router] = await Promise.all([import('/src/dialogs/' + file + '.js'), import('/src/router.js')]);
  module[name]({...args, refresh: () => router.render({keepScroll: true})});
}, [file, name, args]).then(() => idle(page));

test.before(async () => {
  seedFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'morselog-activity-')), 'seed.json');
  fs.writeFileSync(seedFile, JSON.stringify(seed()));
  host = await startMorselog({seed: seedFile});
  browser = await launch();
  page = await openPage(await browser.newContext({viewport: {width: 1280, height: 900}}));
  await page.goto(host.accessUrl);
  await idle(page);
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
  if (seedFile) fs.rmSync(path.dirname(seedFile), {recursive: true, force: true});
});

test('fasting page: the running fast, the statistics and the history, at every width', async () => {
  await visit(page, host.url, '/more/fasting');
  assert.equal(await page.locator('.rail [data-nav="fasting"]').getAttribute('aria-current'), 'page');
  assert.equal(await page.locator('.fast-now .ring-value').textContent(), '12 h 30 min', 'from 8:30 PM to 9:00 AM on the App’s clock');
  const facts = await page.locator('.fast-facts').innerText();
  for (const text of ['16:8', 'Tue, Nov 17, 2026, 8:30 PM', 'Wed, Nov 18, 2026, 12:30 PM', '3 h 30 min']) assert.ok(facts.includes(text), text);
  assert.ok(await page.getByText('After the late dinner').isVisible());
  const {stats} = await call('fasting.get');
  assert.deepEqual([stats.completed, stats.goals_met, stats.longest_hours], [24, 18, 16.5]);
  const tile = id => page.locator('.stat[data-stat="' + id + '"]').innerText();
  assert.match(await tile('completed'), /24\s+18 reached the goal \(75%\)/);
  assert.match(await tile('longest'), /16 h 30 min/);
  assert.match(await tile('total'), new RegExp(Math.floor(stats.total_hours) + ' h'));
  assert.match(await tile('average'), /15 h 34 min/);   // the last seven: five of 16.5 h and two of 13.25 h
  await atEveryWidth('fasting page');

  assert.equal(await page.locator('.fast-list .fast-row').count(), 20);
  await click(button(page, 'SHOW OLDER FASTS'));
  assert.equal(await page.locator('.fast-list .fast-row').count(), 24);
  assert.equal(await page.getByRole('button', {name: 'SHOW OLDER FASTS'}).count(), 0);
  await page.reload();
  await idle(page);
  assert.equal(await page.locator('.fast-list .fast-row').count(), 24, 'a reload keeps the length of the list');
});

test('diary: a fast that began the day before shows its date', async () => {
  await visit(page, host.url, '/diary/' + TODAY);
  assert.equal(await page.locator('.entry-fast .e-time').innerText(), 'Nov 17, 8:30 PM');
  await page.setViewportSize({width: 390, height: 844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the row fits a phone');
  await page.setViewportSize({width: 1280, height: 900});
  await visit(page, host.url, '/diary/2026-11-17');
  assert.equal(await page.locator('.entry-fast .e-time').innerText(), '8:30 PM');
});

test('fasting: end, start from a pattern, schedule, start now, correct and delete', async () => {
  await visit(page, host.url, '/more/fasting');
  await click(button(page, 'END FAST'));
  let d = dialog('End fast');
  assert.match(await d.locator('.fast-summary').innerText(), /12 h 30 min of 16 h, 3 h 30 min short of the goal/);
  await d.getByLabel('End time').fill('07:00');
  assert.match(await d.locator('.fast-summary').innerText(), /^10 h 30 min of 16 h/);
  await d.getByLabel('End time').fill('10:00');
  await click(button(d, 'END FAST'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'implausible_value', 'an end in the future is refused');
  assert.match(await d.locator('.form-error').innerText(), /cannot end later than the current time/);
  await d.getByLabel('End time').fill('07:00');
  await d.getByLabel('Note').fill('Hungry early');
  await click(button(d, 'END FAST'));
  let list = await call('fasting.list', {limit: 1});
  assert.deepEqual([list.total, list.fasts[0].id, list.fasts[0].hours, list.fasts[0].note], [25, 'fast-0025', 10.5, 'Hungry early']);

  // No fast is running now: a pattern opens the form with that pattern chosen.
  assert.ok(await page.getByRole('heading', {name: 'No fast is running'}).isVisible());
  await atEveryWidth('fasting page without a fast');
  await click(page.locator('.quick-plan[data-preset="18-6"]'));
  d = dialog('Start a fast');
  assert.ok(await d.getByRole('radio', {name: /18:6/}).isChecked());
  assert.match(await d.locator('.fast-summary').innerText(), /^Goal: Nov 19, 2026, 3:00 AM/);
  await d.getByText('Own length').click();
  await d.getByLabel('Hours', {exact: true}).fill('80');
  await click(button(d, 'START'));
  assert.match(await d.locator('.form-error').innerText(), /from 1 to 72 hours/);
  await d.getByLabel('Hours', {exact: true}).fill('15');
  await d.getByLabel('Start time').fill('20:00');
  assert.match(await d.locator('.fast-summary').innerText(), /^Starts in 11 h\. Goal: Nov 19, 2026, 11:00 AM/);
  await atEveryWidth('start form');
  await click(button(d, 'SCHEDULE'));
  let {current} = await call('fasting.get');
  assert.deepEqual([current.preset, current.goal_hours, current.hours, Date.parse(current.start_at)], ['custom', 15, 0, Date.parse('2026-11-18T20:00:00-08:00')]);
  assert.ok(await page.getByRole('heading', {name: 'Your next fast'}).isVisible());

  await click(button(page, 'START NOW'));
  await click(button(dialog('Start now?'), 'START NOW'));
  ({current} = await call('fasting.get'));
  assert.equal(Date.parse(current.start_at), Date.parse('2026-11-18T09:00:00-08:00'));
  assert.ok(await page.getByRole('heading', {name: 'You are fasting'}).isVisible());

  // The diary's FAST button passes no fast: the dialog opens the one that is running.
  await open('fast', 'openFast', {fast: null});
  d = dialog('Your current fast');
  await click(button(d, 'DELETE'));
  await click(button(dialog('Delete this fast without ending it?'), 'Delete'));
  assert.equal((await call('fasting.get')).current, null);

  await click(page.locator('.fast-row[data-fast-id="fast-0025"] .icon-btn'));
  d = dialog('Edit fast');
  assert.equal(await d.getByLabel('End time').inputValue(), '07:00');
  await d.getByLabel('End time').fill('08:30');
  await click(button(d, 'SAVE'));
  list = await call('fasting.list', {limit: 1});
  assert.deepEqual([list.fasts[0].hours, list.fasts[0].rev], [12, 3]);
  await click(page.locator('.fast-row[data-fast-id="fast-0025"] .icon-btn'));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog[open]').count(), 0, 'Escape closes the dialog');
});

test('fasting: a form that went stale says so, reloads the fast and saves', async () => {
  await visit(page, host.url, '/more/fasting');
  await click(page.locator('.fast-row[data-fast-id="fast-0024"] .icon-btn'));
  const d = dialog('Edit fast');
  await write('fasting.update', {fast_id: 'fast-0024', note: 'Changed by the assistant'});
  await d.getByLabel('Note').fill('Mine');
  await click(button(d, 'SAVE'));
  assert.ok(await d.locator('.conflict').isVisible());
  await click(button(d, 'Reload and review'));
  assert.equal(await d.getByLabel('Note').inputValue(), 'Changed by the assistant');
  await d.getByLabel('Note').fill('Both');
  await click(button(d, 'SAVE'));
  assert.equal((await call('fasting.list', {limit: 5})).fasts.find(f => f.id === 'fast-0024').note, 'Both');
});

test('exercise: browse, search, live burn, add; recently used; custom; edit and delete', async () => {
  await visit(page, host.url, '/more/fasting');
  await open('exercise', 'openExercise', {date: TODAY});
  let d = dialog('Add Exercise');
  assert.equal(await d.locator('.ex-row[data-heading]').count(), 22, 'the 22 headings of the Compendium');
  await atEveryWidth('headings');
  await click(d.locator('.ex-row[data-heading="running"]'));
  const running = await call('exercise.search', {category: 'running', limit: 200});
  assert.equal(await d.locator('.ex-row[data-code]').count(), running.total);
  assert.equal(await d.getByLabel('Heading').inputValue(), 'running');
  await atEveryWidth('activities of a heading');
  await click(d.getByRole('button', {name: 'Every heading'}));
  await d.getByLabel('Search activities').fill('bicycling general');
  await page.waitForTimeout(300);
  await idle(page);
  assert.equal(new URL(page.url()).search, '?add=exercise&q=bicycling+general', 'the search is in the address');
  await click(d.locator('.ex-row[data-code="01014"]'));
  await d.getByLabel('Minutes').fill('40');
  const {weight_kg} = await call('exercise.search', {date: TODAY, limit: 1}), expected = 7 * weight_kg * 40 / 60;
  assert.equal(await d.locator('.ex-burn-value').innerText(), Math.round(expected) + ' kcal');
  assert.match(await d.locator('.ex-past').innerText(), /Thu, Nov 12, 2026\s+45 min\s+310 kcal/);
  await atEveryWidth('exercise form');
  let m = mark(page);
  await click(button(d, 'ADD TO DIARY'));
  assert.deepEqual(callsSince(page, m).filter(c => c.args.request_id).map(c => c.name), ['morselog.exercise.add']);
  const day = () => call('exercise.list', {from: TODAY, to: TODAY}).then(r => r.exercise);
  let [ride] = await day();
  assert.deepEqual([ride.code, ride.minutes, ride.entered_kcal, Math.round(ride.kcal)], ['01014', 40, false, Math.round(expected)], 'the App stored what the form showed');
  assert.equal(new URL(page.url()).search, '', 'closing the dialog clears its address');

  await open('exercise', 'openExercise', {date: TODAY, entry: ride});
  d = dialog('Edit Exercise');
  assert.equal(await d.getByLabel('Minutes').inputValue(), '40');
  await d.getByLabel('I know the energy burned').check();
  await d.getByLabel('Energy burned, kcal').fill('280');
  await click(button(d, 'SAVE'));
  [ride] = await day();
  assert.deepEqual([ride.kcal, ride.entered_kcal, ride.rev], [280, true, 2]);

  await open('exercise', 'openExercise', {date: TODAY});
  d = dialog('Add Exercise');
  await click(d.getByRole('tab', {name: 'Recently used'}));
  const recent = await d.locator('.ex-row .measure-name').allInnerTexts();
  assert.deepEqual(recent, ['Bicycling, general', 'Chasing the dog at the park', 'Yoga, Hatha'], 'each once, the latest first');
  await atEveryWidth('recently used');
  await click(d.locator('.ex-row').nth(1));
  assert.deepEqual([await d.getByLabel('Name').inputValue(), await d.getByLabel('Minutes').inputValue(), await d.getByLabel('Energy burned, kcal').inputValue()],
    ['Chasing the dog at the park', '30', '120'], 'filled from the last time');
  await d.getByLabel('Name').fill('Moving boxes for a friend');
  await d.getByLabel('Minutes').fill('700');
  await click(button(d, 'ADD TO DIARY'));
  assert.match(await d.locator('.form-error').innerText(), /from 1 to 600 minutes/);
  await d.getByRole('button', {name: '45', exact: true}).click();
  assert.equal(await d.locator('.form-error').isVisible(), false, 'a common length corrects the minutes');
  await d.getByLabel('Minutes').fill('50');
  await click(button(d, 'ADD TO DIARY'));
  const custom = (await day())[1];
  assert.deepEqual([custom.name, custom.code, custom.minutes, custom.kcal], ['Moving boxes for a friend', null, 50, 120]);

  await open('exercise', 'openExercise', {date: TODAY, entry: custom});
  d = dialog('Edit Exercise');
  await click(button(d, 'DELETE'));
  await click(button(dialog('Delete this exercise?'), 'Delete'));
  assert.equal((await day()).length, 1);

  // A search without a match offers a custom exercise with those words; a completed day refuses the entry.
  await open('exercise', 'openExercise', {date: '2026-11-17', query: 'zorbing'});
  d = dialog('Add Exercise');
  await click(button(d, 'Add it as a custom exercise'));
  assert.equal(await d.getByLabel('Name').inputValue(), 'zorbing');
  await d.getByLabel('Energy burned, kcal').fill('90');
  assert.equal((await call('diary.get', {date: '2026-11-17'})).day.status, 'completed');
  await click(button(d, 'ADD TO DIARY'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'day_completed');
  await page.keyboard.press('Escape');
});

test('water: fill and empty glasses, other amounts, entries, a locked day', async () => {
  // The card as the diary's side column holds it: 300 px wide, drawn again after every write.
  const mount = (locked = false) => page.evaluate(async ([date, locked]) => {
    const {waterCard} = await import('/src/dialogs/water.js'), {read} = await import('/src/bridge.js');
    const draw = async () => {
      const {water} = await read('water.get', {date}), box = document.createElement('div');
      box.append(waterCard({water, date, locked, refresh: draw, total: {ml: 1350, target_ml: 2700}}));
      document.getElementById('page').replaceChildren(box);
    };
    await draw();
  }, [TODAY, locked]).then(() => idle(page));
  await visit(page, host.url, '/more/fasting');
  await mount();
  const card = page.locator('.water-card'), ml = async () => (await call('water.get', {date: TODAY})).water.ml;
  assert.match(await card.locator('.water-sum').innerText(), /^20 \/ 64\.2 fl oz$/);
  assert.equal(await card.locator('.glass').count(), 8);
  assert.equal(await card.locator('.glass-remove').count(), 3, 'two full glasses and a part of the third');
  assert.match(await card.innerText(), /With food: 45\.6 \/ 91\.3 fl oz\s+50%/);
  await atEveryWidth('water card');
  await card.locator('.glass-add').first().focus();
  await page.keyboard.press('Enter');
  await idle(page);
  assert.equal(await ml(), 592 + 237);
  assert.ok(await card.locator('.glass-add').first().evaluate(e => e === document.activeElement), 'the keyboard stays on the next glass');
  await click(button(card, 'Add 16 fl oz'));
  assert.equal(await ml(), 592 + 237 + 473);
  await click(card.locator('.glass-remove').first());
  assert.equal(await ml(), 592 + 473);

  await click(button(card, 'ADD CUSTOM'));
  let d = dialog('Add water');
  assert.equal(await d.locator('.water-list li').count(), 3);
  await atEveryWidth('water amount');
  await click(d.locator('.water-list .icon-btn').first());
  assert.equal(await d.locator('.water-list li').count(), 2, 'the dialog stays open on the entries left');
  await click(button(d, 'ADD'));
  assert.match(await d.locator('.form-error').innerText(), /Enter how much you drank/);
  await d.getByLabel('Unit').selectOption('ml');
  await d.getByLabel('Amount').fill('6000');
  await click(button(d, 'ADD'));
  assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'invalid_amount');
  await d.getByLabel('Amount').fill('250');
  await click(button(d, 'ADD'));
  assert.equal(await page.locator('dialog[open]').count(), 0);
  const total = await ml();
  assert.ok((await call('water.get', {date: TODAY})).water.entries.some(e => e.ml === 250));

  // Someone else adds water: the card's next write is refused and nothing is overwritten.
  await write('water.add', {date: TODAY, ml: 100});
  await click(button(card, 'Add 8 fl oz'));
  assert.equal(await card.locator('.inline-error').getAttribute('data-code'), 'stale_version');
  assert.equal(await ml(), total + 100);
  await click(button(card, 'Reload and review'));
  await click(button(card, 'Add 8 fl oz'));
  assert.equal(await ml(), total + 337);

  await mount(true);
  assert.match(await card.locator('.water-sum').innerText(), /fl oz$/);
  assert.equal(await card.getByRole('button').count(), 0, 'a completed day shows the numbers and no controls');
});

test('water settings: unit, goal and sizes', async () => {
  await visit(page, host.url, '/more/fasting');
  await open('water', 'openWaterSettings', {});
  const d = dialog('Water settings');
  assert.equal(await d.getByLabel('Daily goal', {exact: true}).inputValue(), '64.2');
  await d.getByLabel('Daily goal', {exact: true}).fill('9000');
  await click(button(d, 'SAVE'));
  assert.equal(await d.locator('.form-error-text').innerText(), 'The water goal is more than 0 and at most 676 fl oz.', 'in the unit of the form');
  // Another unit draws the fields anew; what was typed is still asked about.
  await d.getByRole('radio', {name: 'Milliliters (ml)'}).click();
  await page.keyboard.press('Escape');
  await click(button(dialog('Discard what you typed?'), 'Discard'));
  assert.equal(await d.count(), 0);
  await open('water', 'openWaterSettings', {});
  await d.getByRole('radio', {name: 'Milliliters (ml)'}).click();
  assert.equal(await d.getByLabel('Daily goal', {exact: true}).inputValue(), '1900');
  await d.getByLabel('Daily goal', {exact: true}).fill('2200');
  await d.getByLabel('Size 1', {exact: true}).fill('250');
  await button(d, 'Remove size 3').click();
  await button(d, 'ADD A SIZE').click();
  await click(button(d, 'SAVE'));
  assert.match(await d.locator('.form-error').innerText(), /must be more than 0/);
  await d.getByLabel('Size 3', {exact: true}).fill('750');
  await d.getByLabel('Count this water').uncheck();
  await atEveryWidth('water settings');
  await click(button(d, 'SAVE'));
  assert.deepEqual((await call('settings.get')).settings.water, {unit: 'ml', goal_ml: 2200, sizes_ml: [250, 355, 750], count_in_totals: false});
});

test('no console errors and no stray text', () => {
  assert.deepEqual(page.morselog.errors, []);
  assert.deepEqual(page.morselog.strays, []);
});
