'use strict';
// Shopping lists and labels, through the shared Web Host, on a new run per check and width.
//   node tests/web-f2.cjs --group p5
const assert = require('node:assert/strict');
const path = require('node:path');
const {sleep, WAIT, P} = require('./web-session.cjs');
const {runtimeDir} = require('../scripts/locate.cjs');
const {Client} = require(path.join(runtimeDir(), 'client.cjs'));
const {unreadable} = require('../scripts/check-fixtures.cjs');

const overview = '#/shopping-lists', main = overview + '/current', labels = '#/labels';
const get = async (s, name, args = {}) => {
  const r = await s.mcp.call(P + name, args);
  assert.equal(r.status, 'ok', r.message);
  return r;
};
const listsOf = async s => (await get(s, 'shopping.lists.get')).lists;
const listOf = async (s, id) => (await get(s, 'shopping.lists.get', {id})).list;
const planList = async s => (await get(s, 'shopping.get')).list;
const labelsOf = async s => (await get(s, 'labels.list')).labels;
const version = async s => (await get(s, 'labels.list')).version;
let serial = 0;
async function elsewhere(s, name, args) {
  const r = await s.mcp.call(P + name, {...args, expected_version: await version(s), request_id: 'other-' + ++serial});
  assert.equal(r.status, 'committed', r.message);
  return r.id;
}

// web-session exposes an event helper but no seed or profile switch. Use a separate Infra
// connection to its run, with the same registry and state directory as its independent Agent.
// The existing minimal fixture has labels, two manual lists and no generated plan list.
async function example(s, scenario = false) {
  const argv = s.mcp.child.spawnargs;
  const arg = flag => argv[argv.indexOf(flag) + 1];
  const infra = new Client('platewright', 'infra', arg('--run'), arg('--state-dir'), 'shopping-check', {registry: arg('--registry')});
  try {
    await infra.initialize();
    if (scenario) {
      const reset = await infra.call('env.reset', {expected_version: await version(s), profile: 'scenario'});
      assert.equal(reset.status, 'ready', reset.message);
    }
    const loaded = await infra.call('env.load_seed', {data: require('../fixtures/minimal.json'), virtual_now: '2026-11-08T08:00:00-05:00',
      expected_version: await version(s), request_id: 'shopping-example'});
    assert.equal(loaded.status, 'ready', loaded.message);
    assert.equal((await listsOf(s)).length, 3);
  } finally { await infra.close(); }
}

const byName = (root, name) => root.getByRole('button', {name, exact: true});
const row = (s, id) => s.page.locator('.pw-row[data-line-id="' + id + '"]');
const labelRow = (s, id) => s.page.locator('tr[data-label-id="' + id + '"]');
async function press(s, loc) {
  if (s.phone) await loc.tap(WAIT);
  else await loc.click(WAIT);
}
async function at(s, hash, selector) {
  await s.page.waitForFunction(hash => location.hash === hash, hash, WAIT);
  await s.page.locator(selector).first().waitFor(WAIT);
  await s.idle();
}
async function dialog(s, op) {
  const d = s.page.locator('dialog[open][data-operation="' + P + op + '"]');
  await d.waitFor(WAIT);
  assert.equal((await s.forms()).length, 1);
  return d;
}
async function close(s, d, action = 'save') {
  if (action === 'enter') await s.page.keyboard.press('Enter');
  else if (action === 'escape') await s.page.keyboard.press('Escape');
  else await press(s, action === 'save' ? d.locator('button[type=submit]') : byName(d, 'Cancel'));
  await d.waitFor({...WAIT, state: 'detached'});
  await s.idle();
}
async function refused(s, d, code, words) {
  const before = await version(s);
  await press(s, d.locator('button[type=submit]'));
  const error = d.locator('.form-error[data-code="' + code + '"]');
  await error.waitFor(WAIT);
  const message = await error.innerText();
  assert.match(message, words);
  assert.equal(unreadable(message), null);
  assert.deepEqual(await version(s), before, 'a refusal writes nothing');
  assert.equal(await d.locator('button[type=submit]').isEnabled(), true);
}
async function menu(s, name) {
  const trigger = s.page.locator('.pw-listhead .pw-kebab > button');
  await press(s, trigger);
  const popup = s.page.locator('.pw-listhead [role=menu]');
  await popup.waitFor(WAIT);
  if (name) await press(s, popup.getByRole('menuitem', {name, exact: true}));
  return popup;
}
async function createInDrawer(s, name) {
  if (s.phone) await press(s, s.page.locator('.pw-burger'));
  await press(s, s.page.locator('.pw-create > button'));
  const items = s.page.locator('.pw-create [role=menuitem]');
  const names = await items.allInnerTexts();
  assert.deepEqual(names.slice(-2).map(t => t.split('\n')[0]), ['Shopping list', 'Label']);
  // Each Create item carries its hint under the name (the frame's menu): pick the item whose first line is the name.
  const at = names.findIndex(t => t.split('\n')[0] === name);assert.ok(at >= 0, name + ' in Create');
  await press(s, items.nth(at));
}
async function fit(s, where) {
  const {width, height} = s.page.viewportSize();
  const problems = await s.page.evaluate(() => {
    const bad = [];
    if (document.documentElement.scrollWidth > innerWidth) bad.push('page width ' + document.documentElement.scrollWidth);
    for (const node of document.querySelectorAll('#records button, #records td, #records th, #records .pw-row, dialog[open], dialog[open] .field, dialog[open] .fields')) {
      if (node.getClientRects().length && node.scrollWidth > node.clientWidth + 1) bad.push(node.className || node.tagName);
    }
    return bad;
  });
  assert.deepEqual(problems, [], where + ' at ' + width + '×' + height + ' overflowed ' + problems);
  const visible = await s.page.locator('body').innerText();
  assert.deepEqual(visible.split('\n').map(unreadable).filter(Boolean), [], where);
  assert.doesNotMatch(visible, /\b(?:list|lbl|li)-\d{4}\b/);
}
async function shot(s, name) {
  await fit(s, name);
  if (process.env.PW_P5_SHOTS) {
    const file = (s.phone ? 'm-' : 'd-') + name + '.png';
    // Let the native tap highlight and any previous confirmation fade before capturing
    // the resting view. Keep the actual saving and refusal states in their own captures.
    if (s.phone) await sleep(300);
    if (['52-list-menu', '55-plan'].includes(name)) await s.page.locator('#status.pw-show').waitFor({state: 'hidden', ...WAIT});
    await s.page.screenshot({path: path.join(process.env.PW_P5_SHOTS, file), scale: 'css'});
  }
}
function check(fn) {
  return async s => {
    s.page.on('response', r => { if (r.status() >= 400) s.errors.push(r.status() + ' ' + r.url()); });
    s.page.on('requestfailed', r => {
      if (r.failure()?.errorText !== 'net::ERR_ABORTED') s.errors.push('failed ' + r.url() + ' ' + r.failure()?.errorText);
    });
    const detail = await fn(s);
    await fit(s, 'end');
    return [true, detail];
  };
}

// Hold only the named requests while checking progress, double presses and navigation.
// Every request is then forwarded unchanged to the real Host.
async function pauseCalls(s, tool, action) {
  let resume, ready, timer;
  const first = new Promise((resolve, reject) => {
    ready = resolve;
    timer = setTimeout(() => reject(new Error('Missing request for ' + tool)), WAIT.timeout);
  });
  const gate = new Promise(resolve => { resume = resolve; }), calls = [];
  const match = r => r.url().endsWith('/api/call') && r.postDataJSON()?.name === P + tool;
  const handler = async route => {
    if (match(route.request())) {
      calls.push(route.request().postDataJSON().arguments);
      ready();
      await gate;
    }
    await route.continue();
  };
  await s.page.route('**/api/call', handler);
  try {
    await Promise.all([first, action(first, calls)]);
  } finally {
    clearTimeout(timer);
    resume();
    await s.page.unrouteAll({behavior: 'wait'});
  }
}

const CHECKS = {
  'overview, list and item addresses, Copy and Manage Labels': check(async s => {
    await example(s);
    await s.go('#/recipes');
    if (s.phone) await press(s, s.page.locator('.pw-searchbtn'));
    await s.page.fill('.toolbar input[type=search]', 'soup');
    await s.idle();
    await s.nav('Shopping Lists');
    const lists = await listsOf(s), cards = s.page.locator('.pw-listcard');
    assert.equal(await cards.count(), lists.length);
    await at(s, overview, '.pw-listcard');
    assert.equal(await s.page.inputValue('.toolbar input[type=search]'), '');
    if (s.phone) {
      assert.equal(await s.page.locator('.toolbar input[type=search]').isVisible(), false);
      assert.equal(await s.page.locator('.pw-searchbtn').getAttribute('aria-expanded'), 'false');
    }
    assert.equal(await s.page.locator('.pw-title h2').innerText(), 'Shopping Lists');
    assert.equal(await s.page.locator('.pw-title img.pw-illus').evaluate(i => i.complete && i.naturalWidth > 0), true);
    assert.deepEqual(await cards.evaluateAll(rows => rows.map(r => r.dataset.listId)), lists.map(l => l.id));
    for (const [i, list] of lists.entries()) {
      const card = cards.nth(i);
      assert.ok((await card.innerText()).includes(list.name));
      assert.ok((await card.innerText()).includes(list.needed_count + ' to buy'));
      assert.equal(await card.locator('svg').count(), 1);
    }
    assert.equal(await byName(s.page.locator('#records'), 'Create').locator('svg').count(), 1);
    await shot(s, '50-lists');
    const party = lists.find(l => l.name === 'Party'), url = overview + '/' + party.id;
    await pauseCalls(s, 'shopping.lists.get', async (request, calls) => {
      await s.twice(cards.last()); await request;
      assert.equal(calls.length, 1, 'only one list opens');
      await s.page.waitForFunction(() => document.querySelector('#status').textContent === 'Opening list…', null, WAIT);
    });
    await at(s, url, '.pw-listhead');
    assert.equal(await s.page.locator('.pw-listhead h3').innerText(), party.name);
    assert.equal(await s.page.locator('.pw-linked, .pw-banner, .pw-row.excluded').count(), 0);
    assert.equal(await s.page.locator('.pw-basket').evaluate(d => d.open), false);
    assert.equal(await s.page.locator('.pw-row.needed').count(), party.needed_count);
    assert.equal(await s.page.locator('.pw-quickadd svg').count(), 2);
    const add = await s.page.locator('.pw-quickadd input').boundingBox();
    assert.ok(s.phone ? add.y > 740 && add.y + add.height <= 844 : add.y < 240 && add.width > 800, JSON.stringify(add));
    await shot(s, '51-list');
    const data = await listOf(s, party.id);
    const line = data.lines.find(l => l.state === 'needed' && l.ingredient_id);
    const item = url + '/' + line.id;
    await press(s, row(s, line.id).locator('strong'));
    await at(s, item, '.detail h2');
    assert.equal(await s.page.locator('.detail h2').innerText(), line.name);
    await s.page.reload();
    await at(s, item, '.detail h2');
    await s.page.goBack();
    await at(s, url, '.pw-quickadd');
    await s.page.goForward();
    await at(s, item, '.detail h2');
    await press(s, s.page.locator('.detail .pw-back'));
    await at(s, url, '.pw-quickadd');
    await s.page.reload();
    await at(s, url, '.pw-quickadd');
    await s.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await press(s, byName(s.page, 'Copy'));
    await s.page.waitForFunction(() => /Copied/.test(document.querySelector('#status').textContent), null, WAIT);
    const copy = await s.page.evaluate(() => navigator.clipboard.readText());
    assert.equal(copy.split('\n').length, party.needed_count);
    for (const l of data.lines) assert.equal(copy.includes(l.name), l.state === 'needed');
    assert.match(copy, /6 Lime/);
    const popup = await menu(s);
    assert.deepEqual(await popup.getByRole('menuitem').allInnerTexts(), ['Manage Labels', 'Rename', 'Delete list']);
    assert.equal(await popup.locator('button svg').count(), 3);
    await shot(s, '52-list-menu');
    await s.page.keyboard.press('Escape');
    assert.ok(await s.page.locator('.pw-listhead .pw-kebab > button').evaluate(b => document.activeElement === b));
    await menu(s, 'Manage Labels');
    await at(s, labels, '.pw-lbl-table');
    assert.equal(await s.page.locator('.pw-lbl-table tbody tr').count(), (await labelsOf(s)).length);
    await s.page.reload();
    await at(s, labels, '.pw-lbl-table');
    await s.page.goBack();
    await at(s, url, '.pw-quickadd');
    await s.page.goForward();
    await at(s, labels, '.pw-lbl-table');
    await shot(s, '35-labels');
    return {lists: lists.map(l => l.name), copy, item};
  }),

  'names, conflicts, Enter, duplicate presses and deleting a manual list': check(async s => {
    await example(s);
    await s.go(overview);
    const create = byName(s.page.locator('#records'), 'Create');
    assert.equal(await create.count(), 1);
    await s.twice(create);
    const d = await dialog(s, 'shopping.lists.set'), name = d.getByLabel('Name', {exact: true});
    await name.fill(' ');
    await refused(s, d, 'form_check', /name/i);
    await name.fill('x'.repeat(81));
    await refused(s, d, 'form_check', /name.*80/i);
    await name.fill(' paRtY ');
    await refused(s, d, 'conflict', /already.*Party/);
    assert.equal(await name.inputValue(), ' paRtY ');
    await shot(s, '53-name-conflict');
    await name.fill('Weekend');
    await close(s, d, 'enter');
    const lists = await listsOf(s), own = lists.find(l => l.name === 'Weekend');
    assert.equal(lists.length, 4);
    assert.equal(own.line_count, 0);
    await at(s, overview + '/' + own.id, '.pw-listhead');
    assert.equal(await byName(s.page, 'Copy').isDisabled(), true);
    assert.match(await s.page.locator('.pw-list-empty').innerText(), /No items yet/);
    await menu(s, 'Rename');
    const edit = await dialog(s, 'shopping.lists.set'), field = edit.getByLabel('Name', {exact: true});
    assert.equal(await field.inputValue(), own.name);
    await field.fill('Shopping list');
    await refused(s, edit, 'conflict', /already.*Shopping list/);
    await field.fill('Weekend supplies');
    await close(s, edit, 'enter');
    assert.equal((await listOf(s, own.id)).name, 'Weekend supplies');
    assert.equal(await s.page.locator('.pw-listhead h3').innerText(), 'Weekend supplies');
    await s.page.waitForSelector('.pw-listhead .pw-kebab > button:focus', WAIT);
    await menu(s, 'Delete list');
    const del = await dialog(s, 'shopping.lists.remove');
    assert.match(await del.locator('h2').innerText(), /Weekend supplies/);
    assert.ok(await del.evaluate(node => node.classList.contains('pw-danger')));
    await close(s, del, 'cancel');
    assert.equal((await listsOf(s)).length, 4);
    await menu(s, 'Delete list');
    await close(s, await dialog(s, 'shopping.lists.remove'));
    await at(s, overview, '.pw-listcard');
    assert.deepEqual(await listsOf(s), lists.filter(l => l.id !== own.id));
    assert.equal(await s.page.locator('.pw-listcard').count(), 3);
    await press(s, s.page.locator('.pw-listcard').first());
    await at(s, main, '.pw-listhead');
    const menuMain = await menu(s), rename = menuMain.getByRole('menuitem', {name: /Rename/});
    await shot(s, '62-plan-menu');
    assert.ok(await rename.isDisabled());
    assert.equal(await rename.getAttribute('title'), "The plan's list keeps its name");
    assert.equal(await menuMain.getByText('Delete list').count(), 0);
    assert.equal(await s.page.getByText('Check all').count(), 0);
    await s.page.keyboard.press('Escape');
    await press(s, byName(s.page, 'All Lists'));
    await at(s, overview, '.pw-listcard');
    return {created: own.name, renamed: 'Weekend supplies', remaining: 3};
  }),

  'manual items, editing, labels, refusal and moving between lists': check(async s => {
    await example(s);
    const [, hardware, party] = await listsOf(s), url = overview + '/' + party.id;
    await s.go(url);
    assert.equal(await s.page.locator('.pw-listhead h3').innerText(), party.name);
    const list = () => listOf(s, party.id);
    const orig = await list();
    const checkItem = orig.lines.find(l => l.state === 'ticked'), ice = orig.lines.find(l => !l.label_id);
    await press(s, s.page.locator('.pw-basket summary'));
    await press(s, row(s, checkItem.id).locator('.edit'));
    let d = await dialog(s, 'shopping.item.set');
    await d.getByLabel('Move to list').selectOption(hardware.id);
    d = await dialog(s, 'shopping.item.move');
    await refused(s, d, 'invalid_state', /ticked.*needed lines/i);
    assert.equal(await d.getByLabel('Move to list').inputValue(), hardware.id);
    assert.deepEqual(await list(), orig);
    await close(s, d, 'escape');
    await press(s, row(s, ice.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    const household = (await labelsOf(s)).find(l => l.name === 'Household');
    assert.equal(await d.getByLabel('Quantity').inputValue(), '');
    await d.getByLabel('Label', {exact: true}).selectOption(household.id);
    await close(s, d);
    const assigned = (await list()).lines.find(l => l.id === ice.id);
    assert.deepEqual([assigned.quantity, assigned.unit, assigned.label_id, assigned.history.at(-1).action], [null, null, household.id, 'labelled']);
    await row(s, ice.id).locator('button.edit:focus').waitFor(WAIT);
    await press(s, row(s, ice.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    await d.locator('input[placeholder^="e.g."]').fill('Ice bags');
    await d.getByLabel('Quantity').fill('0');
    await refused(s, d, 'form_check', /quantity.*zero/i);
    await d.getByLabel('Quantity').fill('3');
    await d.getByLabel('Label', {exact: true}).selectOption('');
    await d.getByLabel('Move to list').selectOption(hardware.id);
    d = await dialog(s, 'shopping.item.move');
    await refused(s, d, 'form_check', /save your edits/i);
    await d.getByLabel('Move to list').selectOption('');
    d = await dialog(s, 'shopping.item.set');
    assert.equal(await d.getByLabel('Quantity').inputValue(), '3');
    assert.equal(await d.locator('input[placeholder^="e.g."]').inputValue(), 'Ice bags');
    await close(s, d);
    const edited = (await list()).lines.find(l => l.id === ice.id);
    assert.deepEqual([edited.name, edited.quantity, edited.label_id], ['Ice bags', 3, null]);
    await press(s, row(s, ice.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    await d.getByLabel('Move to list').selectOption(hardware.id);
    d = await dialog(s, 'shopping.item.move');
    await close(s, d);
    assert.ok(!(await list()).lines.some(l => l.id === ice.id));
    assert.deepEqual((await listOf(s, hardware.id)).lines.find(l => l.id === ice.id), edited);
    assert.equal(await row(s, ice.id).count(), 0);
    assert.match((await s.status()).text, /Moved Ice bags to Hardware store/);
    const input = s.page.locator('.pw-quickadd input');
    await input.fill('Garlic clove'); await input.press('Enter');
    d = await dialog(s, 'shopping.item.set');
    assert.equal(await d.locator('select[aria-label="Ingredient"] option:checked').innerText(), 'Garlic clove');
    await d.getByLabel('Quantity').fill('4');
    await d.getByLabel('Label', {exact: true}).selectOption(household.id);
    await shot(s, '54-add-item');
    await close(s, d);
    const garlic = (await list()).lines.find(l => l.name === 'Garlic clove');
    assert.equal(garlic.quantity, 4);
    assert.equal(garlic.label_id, household.id);
    await at(s, url + '/' + garlic.id, '.detail h2');
    assert.match(await s.page.locator('.detail').innerText(), /Household/);
    await press(s, byName(s.page.locator('.detail'), 'Remove'));
    d = await dialog(s, 'shopping.item.remove');
    assert.match(await d.locator('h2').innerText(), /Garlic clove/);
    await close(s, d);
    await at(s, url, '.pw-quickadd');
    assert.ok(!(await list()).lines.some(l => l.id === garlic.id));
    await press(s, s.page.locator('.pw-quickadd button'));
    d = await dialog(s, 'shopping.item.set');
    await refused(s, d, 'form_check', /Choose an ingredient or type an item/);
    await d.locator('input[placeholder^="e.g."]').fill('Packs of napkins');
    await d.getByLabel('Quantity').fill('');
    await close(s, d);
    const extra = (await list()).lines.find(l => l.name === 'Packs of napkins');
    assert.deepEqual([extra.quantity, extra.unit], [null, null]);
    await at(s, url + '/' + extra.id, '.detail h2');
    await press(s, s.page.locator('.detail .pw-back'));
    await at(s, url, '.pw-quickadd');
    const free = await elsewhere(s, 'shopping.item.set', {list_id: party.id, text: 'Paper plates', quantity: 12});
    await press(s, s.page.locator('.pw-refresh')); await s.idle();
    await press(s, row(s, free).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    assert.equal(await d.getByLabel('Unit', {exact: true}).inputValue(), '');
    await d.getByLabel('Label', {exact: true}).selectOption(household.id);
    await close(s, d);
    const relabelled = (await list()).lines.find(l => l.id === free);
    assert.deepEqual([relabelled.quantity, relabelled.unit, relabelled.label_id], [12, null, household.id]);
    assert.equal(await planList(s), null);
    return {moved: edited.name, addedAndRemoved: garlic.name, target: hardware.name};
  }),

  'plan generation, label order, folds, derived copy and putting a line back': check(async s => {
    await example(s);
    await s.go(overview);
    assert.equal(await s.page.locator('.pw-listcard').count(), 3);
    const [base,, party] = await listsOf(s);
    assert.equal(await planList(s), null);
    await press(s, s.page.locator('.pw-listcard').first());
    await at(s, main, '.pw-listhead');
    assert.match(await s.page.locator('#records').innerText(), /hasn’t been made/);
    await press(s, byName(s.page, 'All Lists'));
    await at(s, overview, '.pw-listcard');
    await pauseCalls(s, 'plan.get', async (request, calls) => {
      await s.twice(byName(s.page, 'Make from the plan')); await request;
      assert.equal(calls.length, 1);
      await s.page.waitForFunction(() => document.querySelector('#status').textContent === 'Loading the plan…', null, WAIT);
    });
    let d = await dialog(s, 'shopping.generate');
    await d.getByLabel('From').fill('2026-11-09');
    await d.getByLabel('To').fill('2026-11-08');
    await refused(s, d, 'invalid_window', /before|earlier|follow|after|order/i);
    assert.equal(await d.getByLabel('From').inputValue(), '2026-11-09');
    await d.getByLabel('To').fill('2026-11-14');
    await close(s, d);
    await at(s, main, '.pw-list-group');
    let plan = await planList(s);
    assert.deepEqual([plan.id, plan.start, plan.end, plan.generation], [base.id, '2026-11-09', '2026-11-14', 1]);
    const sections = async list => {
      const needed = list.lines.filter(l => l.state === 'needed');
      const expected = list.groups.map(g => [g.label_id, g.label_id ? g.name : 'No Label', g.color,
        g.line_ids.filter(k => needed.some(l => l.id === k))]).filter(([, , , lines]) => lines.length);
      const actual = await s.page.locator('.pw-list-group').evaluateAll(groups => groups.map(g => [
        g.dataset.labelId || null, g.querySelector('h4 span').textContent, g.querySelector('rect').getAttribute('fill'),
        [...g.querySelectorAll('.pw-row')].map(x => x.dataset.lineId)]));
      assert.deepEqual(actual, expected);
      assert.equal(actual.at(-1)[1], 'No Label');
      assert.equal(actual.flatMap(g => g[3]).length, needed.length);
      return actual;
    };
    assert.ok((await sections(plan)).length >= 3);
    assert.ok(await s.page.locator('.pw-linked img').count());
    for (const o of plan.optional_lines) assert.ok((await s.page.locator('#records').innerText()).includes(o.name));
    await shot(s, '55-plan');
    const first = s.page.locator('.pw-list-fold').first();
    await press(s, first);
    assert.equal(await first.getAttribute('aria-expanded'), 'false');
    assert.equal(await s.page.locator('.pw-list-group').first().locator('.pw-row:visible').count(), 0);
    await press(s, first);
    assert.equal(await first.getAttribute('aria-expanded'), 'true');
    const source = plan.lines.find(l => !l.label_id), other = (await labelsOf(s)).find(l => l.name === 'Household');
    await press(s, row(s, source.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    assert.equal(await d.locator('input[type=number]').count(), 0);
    await d.getByLabel('Label', {exact: true}).selectOption(other.id);
    await close(s, d);
    plan = await planList(s);
    const labelled = plan.lines.find(l => l.id === source.id);
    assert.equal(labelled.label_id, other.id);
    assert.equal(labelled.history.at(-1).action, 'labelled');
    assert.equal(labelled.quantity, source.quantity);
    assert.equal((await sections(plan)).length, 4);
    await press(s, row(s, source.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    await d.getByLabel('Move to list').selectOption(party.id);
    d = await dialog(s, 'shopping.item.move');
    assert.match(await d.innerText(), /A copy goes to Party. This line is left off the plan list/);
    await shot(s, '56-move');
    await close(s, d);
    const moved = (await planList(s)).lines.find(l => l.id === source.id);
    assert.deepEqual([moved.state, moved.excluded_reason, moved.label_id, moved.slots], ['excluded', 'Moved to Party', other.id, source.slots]);
    const target = await listOf(s, party.id), copy = target.lines.at(-1);
    assert.deepEqual([copy.kind, copy.state, copy.name, copy.quantity, copy.unit, copy.label_id, target.line_count],
      ['manual', 'needed', source.name, source.quantity, source.unit, other.id, party.line_count + 1]);
    assert.match(await row(s, source.id).innerText(), /Moved to Party/);
    await press(s, row(s, source.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    await d.getByLabel('Move to list').selectOption(party.id);
    d = await dialog(s, 'shopping.item.move');
    await refused(s, d, 'invalid_state', /excluded.*needed lines/);
    assert.equal(await d.getByLabel('Move to list').inputValue(), party.id);
    assert.deepEqual(await listOf(s, party.id), target);
    await close(s, d, 'cancel');
    await press(s, row(s, source.id).locator('strong'));
    await at(s, main + '/' + source.id, '.detail h2');
    assert.match(await s.page.locator('.detail').innerText(), /Moved to Party/);
    await shot(s, '57-moved-line');
    await press(s, byName(s.page, 'Buy it after all'));
    await close(s, await dialog(s, 'shopping.item.set'));
    assert.equal((await planList(s)).lines.find(l => l.id === source.id).state, 'needed');
    await press(s, byName(s.page, 'Not buying'));
    d = await dialog(s, 'shopping.item.set');
    await refused(s, d, 'form_check', /Give a reason/);
    await d.getByLabel('Reason').fill('Already packed');
    await close(s, d, 'enter');
    assert.equal((await planList(s)).lines.find(l => l.id === source.id).excluded_reason, 'Already packed');
    return {changed: source.name, copiedTo: party.name, reason: moved.excluded_reason};
  }),

  'label names, colour swatches and hex, ingredient defaults, order and deletion': check(async s => {
    await example(s);
    await s.go(labels);
    const {page} = s;
    const original = await labelsOf(s), [produce, dairy, , , household] = original;
    const table = page.locator('.pw-lbl-table'), displayed = async () => table.locator('tbody tr').evaluateAll(rows => rows.map(r => [
      r.dataset.labelId, r.querySelector('th').innerText, r.querySelector('rect').getAttribute('fill'), Number(r.cells[1].innerText), Number(r.cells[2].innerText)]));
    const verify = async () => {
      const all = await labelsOf(s);
      assert.deepEqual(await displayed(), all.map(l => [l.id, l.name, l.color, l.ingredient_ids.length, l.position]));
      return all;
    };
    assert.equal(await table.count(), 1);
    await verify();
    assert.equal(await page.locator('.pw-title h2').innerText(), 'Labels');
    assert.ok(await page.locator('.pw-title .pw-illus').isVisible());
    assert.equal(await page.locator('.sidebar nav button:visible').filter({hasText: /^Labels$/}).count(), 0);
    assert.ok(await byName(table, 'Move Produce up').isDisabled());
    assert.ok(await byName(table, 'Move Household down').isDisabled());
    await s.twice(byName(page.locator('#records'), 'Create'));
    let d = await dialog(s, 'labels.set');
    const input = d.getByLabel('Name', {exact: true}), hex = d.getByLabel('Colour', {exact: true});
    const picker = d.getByLabel('Default ingredients', {exact: true});
    assert.equal(await d.locator('.pw-lbl-swatch').count(), 12);
    await input.fill('Frozen');
    await hex.fill('#ffg');
    await refused(s, d, 'form_check', /six hex digits/i);
    await press(s, byName(d, 'Use #4055a8'));
    assert.equal(await hex.inputValue(), '#4055a8');
    await picker.selectOption({label: 'Egg'});
    await picker.selectOption({label: 'Lime'});
    await refused(s, d, 'conflict', /Lime already defaults to.*Produce/);
    assert.equal(await input.inputValue(), 'Frozen');
    assert.equal(await d.locator('.pw-chip').count(), 2);
    await press(s, byName(d, 'Remove Lime'));
    await input.fill('dAiRy');
    await refused(s, d, 'conflict', /already.*Dairy/);
    assert.equal(await hex.inputValue(), '#4055a8');
    assert.equal(await d.locator('.pw-chip').innerText(), 'Egg');
    await input.fill('Frozen');
    assert.equal(await d.locator('.form-error').innerText(), '');
    await shot(s, '58-new-label');
    await close(s, d);
    let all = await verify();
    assert.equal(all.length, original.length + 1);
    const added = all.at(-1);
    assert.deepEqual([added.name, added.color, added.ingredient_ids], ['Frozen', '#4055a8', ['ing-egg']]);
    await press(s, byName(table, 'Edit Frozen'));
    d = await dialog(s, 'labels.set');
    assert.equal(await d.locator('.pw-chip').innerText(), 'Egg');
    await d.getByLabel('Name', {exact: true}).fill('Cold storage');
    await d.getByLabel('Colour', {exact: true}).fill('#F3E5B2');
    await press(s, byName(d, 'Remove Egg'));
    await d.getByLabel('Default ingredients', {exact: true}).selectOption({label: 'Bay leaf'});
    await shot(s, '59-edit-label');
    await close(s, d);
    const edited = (await verify()).find(l => l.id === added.id);
    assert.deepEqual([edited.name, edited.color, edited.ingredient_ids.length], ['Cold storage', '#f3e5b2', 1]);
    assert.ok((await get(s, 'ingredients.search', {limit: 100})).items.some(i => i.id === edited.ingredient_ids[0] && i.name === 'Bay leaf'));
    await labelRow(s, added.id).locator('button:focus[aria-label="Edit Cold storage"]').waitFor(WAIT);
    assert.equal(await labelRow(s, added.id).locator('.pw-lbl-chip').evaluate(n => getComputedStyle(n).color), 'rgb(0, 0, 0)');
    const shift = async name => {
      await press(s, byName(table, name));
      await page.waitForFunction(() => /^Moved /.test(document.querySelector('#status').textContent) && !document.querySelector('.pw-lbl-table [aria-busy=true]'), null, WAIT);
      await s.idle();
      return verify();
    };
    all = await shift('Move Dairy up');
    assert.deepEqual(all.map(l => l.id), [dairy, produce, ...original.slice(2), edited].map(l => l.id));
    await byName(table, 'Move Dairy up').evaluate(b => { if (!b.disabled) throw Error('first row still moves up'); });
    await labelRow(s, dairy.id).locator('button:focus[aria-label="Move Dairy down"]').waitFor(WAIT);
    all = await shift('Move Dairy down');
    assert.deepEqual(all.map(l => l.id), [...original, edited].map(l => l.id));
    assert.ok(all.every((l, i) => !i || l.position > all[i - 1].position));
    await s.go(overview);
    await press(s, byName(page, 'Make from the plan'));
    d = await dialog(s, 'shopping.generate');
    await d.getByLabel('From').fill('2026-11-09');
    await d.getByLabel('To').fill('2026-11-14');
    await close(s, d);
    await at(s, main, '.pw-list-group');
    assert.equal((await planList(s)).lines.find(l => l.name === 'Bay leaf').label_id, edited.id);
    await menu(s, 'Manage Labels');
    await at(s, labels, '.pw-lbl-table');
    const allLists = await listsOf(s);
    const usage = async id => {
      const used = [];
      for (const list of allLists) {
        for (const l of (await listOf(s, list.id)).lines) if (l.label_id === id) used.push([list.id, l]);
      }
      return used;
    };
    for (const lab of [household, edited]) {
      const before = await usage(lab.id);
      if (lab === household) {
        assert.ok(before.some(([, l]) => l.state === 'ticked'));
        assert.equal(new Set(before.map(([id]) => id)).size, 2);
      }
      await press(s, byName(table, 'Delete ' + lab.name));
      d = await dialog(s, 'labels.remove');
      assert.ok((await d.locator('h2').innerText()).includes(lab.name));
      assert.ok((await d.innerText()).includes(before.length + (before.length === 1 ? ' line will lose' : ' lines will lose')));
      if (lab === household) await shot(s, '60-delete-label');
      await close(s, d);
      assert.ok(!(await verify()).some(l => l.id === lab.id));
      for (const [list, line] of before) {
        const after = (await listOf(s, list)).lines.find(l => l.id === line.id);
        assert.deepEqual([after.state, after.label_id, after.history.at(-1).action], [line.state, null, 'labelled']);
      }
    }
    return {order: all.map(l => l.name), deleted: [household.name, edited.name]};
  }),

  'drawer creates, no plan list, and list, label and line stale versions': check(async s => {
    await example(s);
    const {page} = s, [base, hardware, party] = await listsOf(s);
    await s.go('#/recipes');
    await createInDrawer(s, 'Shopping list item');
    let d = await dialog(s, 'shopping.item.set');
    await d.locator('input[placeholder^="e.g."]').fill('Birthday candles');
    await refused(s, d, 'no_list', /Generate.*shopping list first/i);
    assert.equal(await d.locator('input[placeholder^="e.g."]').inputValue(), 'Birthday candles');
    assert.equal(await planList(s), null);
    await close(s, d, 'cancel');
    await createInDrawer(s, 'Label');
    d = await dialog(s, 'labels.set');
    await d.getByLabel('Name', {exact: true}).fill('Garden');
    await close(s, d);
    await at(s, labels, '.pw-lbl-table');
    const garden = (await labelsOf(s)).find(l => l.name === 'Garden');
    assert.equal(garden.color, '#959595');
    await press(s, byName(page, 'Edit Garden'));
    d = await dialog(s, 'labels.set');
    await d.getByLabel('Name', {exact: true}).fill('Flower bed');
    await elsewhere(s, 'labels.set', {id: garden.id, name: 'Garden', color: '#012345'});
    await refused(s, d, 'stale_version', /colour.*Garden.*#012345/i);
    assert.equal(await d.getByLabel('Name', {exact: true}).inputValue(), 'Flower bed');
    assert.equal((await labelsOf(s)).find(l => l.id === garden.id).color, '#012345');
    await close(s, d, 'cancel');
    await createInDrawer(s, 'Shopping list');
    d = await dialog(s, 'shopping.lists.set');
    await d.getByLabel('Name', {exact: true}).fill('Outdoor');
    await close(s, d, 'enter');
    const own = (await listsOf(s)).find(l => l.name === 'Outdoor');
    await at(s, overview + '/' + own.id, '.pw-listhead');
    await menu(s, 'Rename');
    d = await dialog(s, 'shopping.lists.set');
    await d.getByLabel('Name', {exact: true}).fill('Picnic');
    await elsewhere(s, 'shopping.lists.set', {id: own.id, name: 'Hike'});
    await refused(s, d, 'stale_version', /Outdoor.*renamed.*Hike/);
    assert.equal(await d.getByLabel('Name', {exact: true}).inputValue(), 'Picnic');
    assert.equal((await listOf(s, own.id)).name, 'Hike');
    await close(s, d, 'cancel');
    await press(s, page.locator('.pw-refresh'));
    await s.idle();
    await menu(s, 'Delete list');
    d = await dialog(s, 'shopping.lists.remove');
    const id = await elsewhere(s, 'shopping.item.set', {list_id: own.id, text: 'Trail mix'});
    await refused(s, d, 'stale_version', /Trail mix.*added/);
    assert.equal((await listOf(s, own.id)).lines[0].id, id);
    await close(s, d, 'cancel');
    await s.go(overview + '/' + party.id);
    const ice = (await listOf(s, party.id)).lines.find(l => l.name === 'Ice');
    await press(s, row(s, ice.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    await d.getByLabel('Move to list').selectOption(base.id);
    d = await dialog(s, 'shopping.item.move');
    await refused(s, d, 'no_list', /Generate.*shopping list first/i);
    assert.equal(await d.getByLabel('Move to list').inputValue(), base.id);
    await d.getByLabel('Move to list').selectOption(hardware.id);
    d = await dialog(s, 'shopping.item.move');
    await elsewhere(s, 'shopping.lists.set', {id: hardware.id, name: 'Supplies'});
    await refused(s, d, 'stale_version', /Hardware store.*renamed.*Supplies/);
    assert.equal(await d.getByLabel('Move to list').inputValue(), hardware.id);
    assert.deepEqual((await listOf(s, party.id)).lines.find(l => l.id === ice.id), ice);
    assert.equal((await listOf(s, hardware.id)).line_count, hardware.line_count);
    await close(s, d, 'escape');
    await press(s, row(s, ice.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    await d.getByLabel('Quantity').fill('7');
    await elsewhere(s, 'shopping.item.set', {id: ice.id, list_id: party.id, quantity: 4, unit: 'each'});
    await refused(s, d, 'stale_version', /Ice.*changed elsewhere.*4/);
    assert.equal(await d.getByLabel('Quantity').inputValue(), '7');
    assert.equal((await listOf(s, party.id)).lines.find(l => l.id === ice.id).quantity, 4);
    await close(s, d, 'cancel');
    await press(s, page.locator('.pw-refresh')); await s.idle();
    await press(s, row(s, ice.id).locator('.edit'));
    d = await dialog(s, 'shopping.item.set');
    await d.getByLabel('Quantity').fill('8');
    await elsewhere(s, 'shopping.lists.set', {id: own.id, name: 'Another hike'});
    await close(s, d);
    assert.equal((await listOf(s, party.id)).lines.find(l => l.id === ice.id).quantity, 8);
    return {conflicts: ['colour', 'name', 'new line', 'destination', 'quantity'], unrelatedChange: 'saved'};
  }),

  'read-only policy keeps navigation and Copy while hiding every write control': check(async s => {
    await example(s, true);
    await s.go(overview);
    const {page} = s;
    assert.equal(await page.locator('.pw-listcard').count(), (await listsOf(s)).length);
    assert.equal(await page.locator('.pw-create, .pw-lists .pw-bar button').count(), 0);
    const [, , party] = await listsOf(s);
    await press(s, page.locator('.pw-listcard').last());
    await at(s, overview + '/' + party.id, '.pw-listhead');
    assert.equal(await page.locator('.pw-quickadd, .pw-row button.edit, .pw-row input:enabled').count(), 0);
    assert.equal(await page.locator('.pw-row input:disabled').count(), party.line_count);
    assert.ok(await byName(page, 'Copy').isEnabled());
    await press(s, page.locator('.pw-row.needed strong').first());
    await at(s, overview + '/' + party.id + '/' + (await listOf(s, party.id)).lines.find(l => l.state === 'needed').id, '.detail h2');
    assert.equal(await page.locator('.detail .pw-actions button').count(), 0);
    await press(s, page.locator('.detail .pw-back'));
    const popup = await menu(s);
    assert.deepEqual(await popup.getByRole('menuitem').allInnerTexts(), ['Manage Labels']);
    await press(s, popup.getByRole('menuitem'));
    await at(s, labels, '.pw-lbl-table');
    assert.equal(await page.locator('#records button, .pw-create').count(), 0);
    assert.equal(await page.locator('.pw-lbl-chip').count(), (await labelsOf(s)).length);
    return {list: party.name, profile: 'scenario'};
  }),

  'ticks are optimistic, count every press and keep a refusal while the next item saves': check(async s => {
    await example(s);
    const party = (await listsOf(s)).at(-1), url = overview + '/' + party.id;
    await s.go(url);
    const {page} = s, list = () => listOf(s, party.id);
    assert.equal(await page.locator('.pw-listhead h3').innerText(), party.name);
    const [first, second] = (await list()).lines.filter(l => l.state === 'needed');
    const box = l => row(s, l.id).locator('input[type=checkbox]');
    const before = await version(s), sent = [];
    page.on('request', req => {
      if (!req.url().endsWith('/api/call')) return;
      const {name, arguments: args} = req.postDataJSON();
      if (name === P + 'shopping.item.set') sent.push([args.list_id, args.id, args.ticked]);
    });
    await pauseCalls(s, 'shopping.item.set', async request => {
      await press(s, box(first)); await request;
      assert.ok(await box(first).isChecked());
      assert.equal((await s.status()).text, 'Saving…');
      await press(s, box(first));
      assert.equal(await box(first).isChecked(), false);
      assert.equal(sent.length, 1, 'a second write waits for the first');
    });
    await page.waitForFunction(() => /^Unticked /.test(document.querySelector('#status').textContent), null, WAIT);
    await s.idle();
    const after = (await list()).lines.find(l => l.id === first.id);
    assert.deepEqual(after.history.slice(-2).map(h => h.action), ['ticked', 'unticked']);
    assert.equal(after.state, 'needed');
    assert.equal((await version(s)).revision, before.revision + 2);
    assert.deepEqual(sent, [[party.id, first.id, true], [party.id, first.id, false]]);
    assert.equal(await box(first).isChecked(), false);
    assert.ok(await box(first).evaluate(b => b === document.activeElement));
    await elsewhere(s, 'shopping.item.set', {id: first.id, list_id: party.id, quantity: 11, unit: first.unit});
    const stale = await list(), then = await version(s);
    await pauseCalls(s, 'shopping.item.set', async request => {
      await press(s, box(first)); await request;
      await press(s, box(second));
      assert.ok(await box(first).isChecked() && await box(second).isChecked());
    });
    await page.waitForFunction(id => document.querySelector('.pw-basket [data-line-id="' + id + '"]') &&
      document.querySelector('#status[data-error=true]'), second.id, WAIT);
    await s.idle();
    const result = (await list()).lines;
    assert.equal(result.find(l => l.id === first.id).quantity, 11);
    assert.equal(result.find(l => l.id === first.id).state, 'needed');
    assert.equal(result.find(l => l.id === second.id).state, 'ticked');
    assert.equal(await box(first).isChecked(), false);
    assert.match((await s.status()).text, /changed elsewhere.*11/);
    // With no refresh after the refusal, the second press also carries the old version.
    // Only that untouched line may be retried. It must have just one new history entry.
    assert.deepEqual(sent.slice(2), [[party.id, first.id, true], [party.id, second.id, true], [party.id, second.id, true]]);
    assert.equal((await version(s)).revision, then.revision + 1);
    assert.deepEqual(result.find(l => l.id === first.id), stale.lines.find(l => l.id === first.id));
    assert.equal(result.find(l => l.id === second.id).history.length, second.history.length + 1);
    return {sent, after: after.state, refusal: (await s.status()).text};
  }),

  'a pending read loses to navigation, a pending save cannot be submitted twice': check(async s => {
    await example(s);
    const {page} = s, [, , party] = await listsOf(s);
    await s.go(labels);
    assert.equal(await page.locator('.pw-lbl-table').count(), 1);
    await pauseCalls(s, 'ingredients.search', async (request, calls) => {
      await s.twice(byName(page, 'Edit Produce'));
      await request;
      assert.equal(calls.length, 1);
      await page.waitForFunction(() => document.querySelector('#status').textContent === 'Loading ingredients…', null, WAIT);
      await page.evaluate(hash => { location.hash = hash; }, overview + '/' + party.id);
      await page.waitForSelector('body[data-pw-view=shopping]', WAIT);
    });
    await at(s, overview + '/' + party.id, '.pw-quickadd');
    assert.deepEqual(await s.forms(), []);
    await pauseCalls(s, 'labels.list', async (request, calls) => {
      await s.twice(page.locator('.pw-row.needed .edit').first());
      await request;
      assert.equal(calls.length, 1);
      await page.waitForFunction(() => document.querySelector('#status').textContent === 'Loading item options…', null, WAIT);
      await press(s, byName(page, 'All Lists'));
    });
    await at(s, overview, '.pw-listcard');
    await page.waitForLoadState('networkidle');
    assert.deepEqual(await s.forms(), []);
    const v = await version(s);
    await press(s, byName(page.locator('#records'), 'Create'));
    const d = await dialog(s, 'shopping.lists.set');
    await d.getByLabel('Name', {exact: true}).fill('Tea party');
    const submit = d.locator('button[type=submit]');
    await pauseCalls(s, 'shopping.lists.set', async (request, calls) => {
      await s.twice(submit); await request;
      assert.equal(await d.getAttribute('aria-busy'), 'true');
      assert.ok(await submit.isDisabled());
      assert.ok(await byName(d, 'Cancel').isDisabled());
      await page.keyboard.press('Escape');
      assert.ok(await d.isVisible());
      assert.equal(await submit.innerText(), 'Saving…');
      assert.equal(await submit.evaluate(b => getComputedStyle(b).opacity), '1', 'Saving text remains at full contrast');
      assert.equal((await s.status()).text, 'Saving…');
      assert.equal(calls.length, 1);
      await shot(s, '61-saving');
    });
    await d.waitFor({...WAIT, state: 'detached'});
    const own = (await listsOf(s)).filter(l => l.name === 'Tea party');
    assert.equal(own.length, 1);
    await at(s, overview + '/' + own[0].id, '.pw-quickadd');
    assert.equal((await version(s)).revision, v.revision + 1);
    return {formsLeftOpen: await s.forms(), created: own[0].name};
  }),

  'place and focus after saving in a long list or labels table': check(async s => {
    const {page} = s;
    const list = await planList(s), needed = list.lines.filter(l => l.state === 'needed');
    await s.go(main);
    const destinationCount = (await listsOf(s)).length - 1;
    if (!(await labelsOf(s)).length && !destinationCount) {
      await press(s, row(s, needed[0].id).locator('.edit'));
      const empty = await dialog(s, 'shopping.item.set');
      assert.ok(await empty.getByLabel('Label', {exact: true}).isDisabled());
      assert.ok(await empty.getByLabel('Move to list').isDisabled());
      assert.ok(await empty.locator('button[type=submit]').isDisabled());
      assert.match(await empty.innerText(), /Create a label or another list/);
      await close(s, empty, 'cancel');
      await menu(s, 'Manage Labels'); await at(s, labels, '.pw-lbl-empty');
      assert.equal(await page.locator('.pw-lbl-table tbody tr').count(), 0);
      await shot(s, '65-empty-labels');
      await page.goBack(); await at(s, main, '.pw-listhead');
    }
    const label = await elsewhere(s, 'labels.set', {name: 'Shopping bags', color: '#00707f'});
    assert.ok(needed.length > 15);
    const chosen = needed[15], pencil = row(s, chosen.id).locator('.edit');
    await pencil.evaluate(b => b.scrollIntoView({block: 'center'}));
    const y = await page.evaluate(() => scrollY);
    assert.ok(y > 100);
    await press(s, pencil);
    let d = await dialog(s, 'shopping.item.set');
    await d.getByLabel('Label', {exact: true}).selectOption(label);
    await close(s, d);
    assert.equal((await planList(s)).lines.find(l => l.id === chosen.id).label_id, label);
    await row(s, chosen.id).locator('button.edit:focus').waitFor(WAIT);
    assert.ok(Math.abs((await page.evaluate(() => scrollY)) - y) < 50);
    assert.equal(await page.evaluate(() => document.body.dataset.pwDetail), 'closed');
    await page.evaluate(() => scrollTo(0, 0));
    await menu(s, 'Manage Labels');
    await at(s, labels, '.pw-lbl-table');
    // Enough labels for a real scroll at both widths. Use the public tools on this run only.
    for (let i = 1; i <= 15; i++) await elsewhere(s, 'labels.set', {name: 'Section ' + i, position: i * 10000});
    await press(s, page.locator('.pw-refresh')); await s.idle();
    const all = await labelsOf(s), target = all.at(-2);
    assert.equal(await page.locator('tbody tr').count(), all.length);
    // Positions can be sparse. Keep both full-size targets inside their own cell even with six digits.
    const positions = await page.locator('.pw-lbl-position').evaluateAll(boxes => boxes.map(box => {
      const cell = box.closest('td').getBoundingClientRect();
      const arrows = [...box.querySelectorAll('button')].map(b => b.getBoundingClientRect());
      return [box.textContent.trim(), arrows.length, arrows.every(b =>
        b.width >= 40 && b.height >= 40 && b.left >= cell.left && b.right <= cell.right)];
    }));
    assert.deepEqual(positions, all.map(l => [String(l.position), 2, true]));
    const edit = byName(page, 'Edit ' + target.name);
    await edit.evaluate(b => b.scrollIntoView({block: 'center'}));
    const ly = await page.evaluate(() => scrollY);
    assert.ok(ly > 100);
    await press(s, edit);
    d = await dialog(s, 'labels.set');
    const long = 'Oversized' + 'x'.repeat(71);
    await d.getByLabel('Name', {exact: true}).fill(long);
    await close(s, d);
    assert.equal((await labelsOf(s)).find(l => l.id === target.id).name, long);
    await labelRow(s, target.id).locator('button[aria-label^="Edit "]:focus').waitFor(WAIT);
    assert.ok(Math.abs((await page.evaluate(() => scrollY)) - ly) < 50);
    const beforeShift = await page.evaluate(() => scrollY);
    await press(s, byName(page, 'Move ' + long + ' up'));
    await page.waitForFunction(() => /^Moved /.test(document.querySelector('#status').textContent), null, WAIT);
    await s.idle();
    assert.equal((await labelsOf(s)).at(-3).id, target.id);
    await labelRow(s, target.id).locator('button[aria-label$=" up"]:focus').waitFor(WAIT);
    assert.ok(Math.abs((await page.evaluate(() => scrollY)) - beforeShift) < 50);
    return {listScroll: y, labelsScroll: ly};
  }),

  'tied positions, pressing Move twice and a changed label count before Delete': check(async s => {
    await example(s);
    const {page} = s, [produce, dairy] = await labelsOf(s), party = (await listsOf(s)).at(-1);
    // A name tie-break currently places Dairy before Produce. A single write of the
    // neighbouring value would leave these two rows in exactly the same order.
    await elsewhere(s, 'labels.set', {id: dairy.id, name: dairy.name, position: produce.position});
    const ice = (await listOf(s, party.id)).lines.find(l => l.name === 'Ice');
    await elsewhere(s, 'shopping.item.set', {list_id: party.id, id: ice.id, label_id: dairy.id});
    const old = await labelsOf(s);
    assert.deepEqual(old.slice(0, 2).map(l => l.id), [dairy.id, produce.id]);
    await s.go(labels);
    const table = page.locator('.pw-lbl-table');
    assert.equal(await table.count(), 1);
    const before = await version(s);
    await pauseCalls(s, 'labels.set', async (request, calls) => {
      await s.twice(byName(table, 'Move Produce up'));
      await request;
      assert.equal(await table.locator('.pw-lbl-position button:enabled').count(), 0);
      assert.equal(await byName(table, 'Move Produce up').getAttribute('aria-busy'), 'true');
      assert.equal(calls.length, 1);
      assert.equal((await s.status()).text, 'Saving…');
    });
    await page.waitForFunction(() => /^Moved Produce up/.test(document.querySelector('#status').textContent), null, WAIT);
    await s.idle();
    const ordered = await labelsOf(s);
    assert.deepEqual(ordered.map(l => l.id), [produce, dairy, ...old.slice(2)].map(l => l.id));
    assert.ok(ordered.every((l, i) => !i || l.position > ordered[i - 1].position));
    const changed = ordered.filter(l => l.position !== old.find(o => o.id === l.id).position);
    assert.equal((await version(s)).revision, before.revision + changed.length);
    await s.nav('Shopping Lists');
    await press(s, page.locator('.pw-listcard').last());
    await at(s, overview + '/' + party.id, '.pw-list-group');
    assert.deepEqual(await page.locator('.pw-list-group').evaluateAll(rows => rows.map(r => r.dataset.labelId)), [produce.id, dairy.id]);
    await menu(s, 'Manage Labels');
    await at(s, labels, '.pw-lbl-table');
    const del = byName(table, 'Delete Produce');
    await pauseCalls(s, 'shopping.lists.get', async (request, calls) => {
      await s.twice(del); await request;
      assert.equal(calls.length, 1);
      assert.equal(await del.getAttribute('aria-busy'), 'true');
      await page.waitForFunction(() => document.querySelector('#status').textContent === 'Counting items…', null, WAIT);
    });
    const d = await dialog(s, 'labels.remove');
    const used = Number((await d.innerText()).match(/(\d+) lines? will lose/)[1]);
    await elsewhere(s, 'shopping.item.set', {id: ice.id, list_id: party.id, label_id: produce.id});
    await refused(s, d, 'stale_version', new RegExp('Produce.*changed elsewhere.*' + (used + 1) + ' lines'));
    assert.deepEqual(await labelsOf(s), ordered);
    assert.equal((await listOf(s, party.id)).lines.find(l => l.id === ice.id).label_id, produce.id);
    await close(s, d, 'cancel');
    await press(s, page.locator('.pw-refresh')); await s.idle();
    const v = await version(s);
    await elsewhere(s, 'labels.set', {id: dairy.id, name: 'Chilled'});
    await press(s, byName(table, 'Move Produce down'));
    await page.waitForSelector('#status[data-error=true]', WAIT);
    await s.idle();
    assert.match((await s.status()).text, /Dairy was renamed to Chilled/);
    assert.equal((await version(s)).revision, v.revision + 1, 'the refused exchange must not send its second write');
    assert.deepEqual((await labelsOf(s)).map(l => l.id), ordered.map(l => l.id));
    return {original: old.map(l => l.name), after: ordered.map(l => l.name), used, writes: changed.length};
  }),

  'a stale plan with a note, updating it, and moving a manual line to and from the plan': check(async s => {
    await example(s);
    const {page} = s, [base, hardware, party] = await listsOf(s);
    const dates = {start: '2026-11-09', end: '2026-11-14'};
    await elsewhere(s, 'shopping.generate', dates);
    const original = await planList(s), meal = original.lines.find(l => l.slots.length === 1).slots[0];
    await elsewhere(s, 'plan.slot.set', {id: meal, dishes: [], title: 'Dinner with friends'});
    const stale = await planList(s);
    assert.equal(stale.stale, true);
    assert.deepEqual(stale.lines, original.lines);
    await s.go(overview);
    assert.equal(await page.locator('.pw-listcard').count(), 3);
    assert.match(await page.locator('.pw-listcard').first().innerText(), /changed since/);
    assert.equal(await page.locator('.pw-listcard').filter({hasText: 'changed since'}).count(), 1);
    await shot(s, '63-stale-overview');
    await press(s, page.locator('.pw-listcard').first());
    await at(s, main, '.pw-banner');
    assert.match(await page.locator('.pw-banner').innerText(), /changed since/);
    const note = page.locator('.pw-linked .pw-prow-mini').filter({hasText: 'Dinner with friends'});
    assert.equal(await note.count(), 1);
    assert.equal(await note.locator('img').count(), 0);
    assert.equal(await note.locator('svg').count(), 1);
    await shot(s, '64-stale-list');
    await press(s, byName(page, 'All Lists'));
    await at(s, overview, '.pw-listcard');
    await press(s, page.locator('.pw-listcard').last());
    const source = (await listOf(s, party.id)).lines.find(l => l.name === 'Lime');
    await at(s, overview + '/' + party.id, '.pw-quickadd');
    async function moveFromDetail(l, list, target) {
      await press(s, row(s, l.id).locator('strong'));
      await at(s, list + '/' + l.id, '.detail .pw-list-detail');
      await press(s, byName(page.locator('.detail'), 'Edit item'));
      const form = await dialog(s, 'shopping.item.set');
      await form.getByLabel('Move to list').selectOption(target.id);
      const send = await dialog(s, 'shopping.item.move');
      assert.ok((await send.innerText()).includes('Move ' + l.name + ' to ' + target.name));
      await close(s, send);
      await at(s, list, '.pw-quickadd');
      assert.equal(await row(s, l.id).count(), 0);
    }
    await moveFromDetail(source, overview + '/' + party.id, base);
    const moved = (await planList(s)).lines.find(l => l.kind === 'manual' && l.name === source.name);
    const info = l => [l.name, l.text, l.quantity, l.unit, l.state, l.label_id, l.history];
    assert.deepEqual(info(moved), info(source));
    assert.ok(!(await listOf(s, party.id)).lines.some(l => l.id === source.id));
    await press(s, byName(page, 'All Lists')); await at(s, overview, '.pw-listcard');
    await press(s, page.locator('.pw-listcard').first()); await at(s, main, '.pw-banner');
    await press(s, byName(page, 'Update the list'));
    const d = await dialog(s, 'shopping.generate');
    assert.match(await d.innerText(), /items, ticks and exclusions are kept/);
    await close(s, d);
    const fresh = await planList(s);
    assert.equal(fresh.stale, false);
    assert.equal(fresh.generation, stale.generation + 1);
    assert.deepEqual([fresh.start, fresh.end], [dates.start, dates.end]);
    assert.deepEqual(fresh.lines.find(l => l.id === moved.id), moved);
    assert.equal(await page.locator('.pw-banner').count(), 0);
    assert.equal(await note.count(), 0);
    await moveFromDetail(moved, main, hardware);
    assert.ok(!(await planList(s)).lines.some(l => l.id === moved.id));
    const received = (await listOf(s, hardware.id)).lines.at(-1);
    assert.deepEqual(info(received), info(source));
    return {note: 'Dinner with friends', manual: moved.name, received: hardware.name, generation: fresh.generation};
  }),
};

module.exports = {CHECKS};
