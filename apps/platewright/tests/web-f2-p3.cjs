'use strict';
// Browser checks of the frame, drawer, Settings, Recipe Finder, cookbooks, organizers and icons (P3).
// Run with node tests/web-f2.cjs --group p3. Each check has its own household and a second MCP reader.
const assert = require('node:assert/strict');
const {WAIT, P} = require('./web-session.cjs');
const {unreadable} = require('../scripts/check-fixtures.cjs');

const names = rows => rows.map(row => row.name);
const ids = rows => rows.map(row => row.id);
const title = name => name[0].toUpperCase() + name.slice(1);
// Each kind's organizer is one that a reference cookbook filters on (Weeknight: Main Dishes + Stovetop;
// Vegetarian: the Vegetarian tag), so deleting it is refused.
const kinds = [['category', 'categories', 'cat-main-dishes'], ['tag', 'tags', 'tag-vegetarian'], ['tool', 'tools', 'tool-stovetop']];
// A tool the household does not have on hand (the Finder reports it missing).
const TOOL = 'tool-grill', TOOL_NAME = 'Grill';
// Every organizer and cookbook identifier of the reference household (none may be displayed).
const FIXTURE_IDS = (f => ['categories', 'tags', 'kitchen_tools', 'cookbooks'].flatMap(k => f[k].map(x => x.id)))(require('../fixtures/reference.json'));
const book = '#/cookbooks/cb-0001';
const finder = '#/recipes/finder';

// Use the actual Host, including for clicks that are slow or refused. Observe the outgoing tool names
// to distinguish e.g. one reorder from several writes that happened to end in the same order.
function controls(s) {
  const p = s.page, requests = [], failures = [];
  const call = (name, args = {}) => s.mcp.call(P + name, args);
  p.on('request', r => {
    if (new URL(r.url()).pathname === '/api/call') requests.push(r.postDataJSON());
  });
  p.on('requestfailed', r => failures.push([r.method() === 'POST' ? r.postDataJSON().name : new URL(r.url()).pathname, r.failure().errorText]));
  p.on('response', r => { if (r.status() >= 400) failures.push([new URL(r.url()).pathname, r.status()]); });
  const calls = name => requests.filter(r => r.name === P + name).map(r => r.arguments);
  const click = async target => {
    const loc = typeof target === 'string' ? p.locator(target) : target;
    if (s.phone) await loc.tap(); else await loc.click();
  };
  const btn = (label, root = p) => root.getByRole('button', {name: label, exact: true});
  const menu = label => click(p.getByRole('menuitem', {name: label, exact: true}));
  const wait = async (hash, selector) => {
    if (hash) await p.waitForFunction(h => location.hash === h, hash, WAIT);
    if (selector) await p.waitForSelector(selector, WAIT);
    await s.idle();
    await p.waitForSelector('.pw-nav-books:not([aria-busy])', {state: 'attached', ...WAIT});
  };
  const go = async (hash, selector) => { await s.go(hash); await wait(hash, selector); };
  const drawer = async () => {
    if (s.phone && !await p.locator('body.pw-drawer-open').count()) await click('.pw-burger');
    await p.waitForFunction(() => document.querySelector('.sidebar').getBoundingClientRect().x >= 0, null, WAIT);
  };
  const rail = p.locator('.pw-nav-rail');
  const nav = async (label, hash, selector) => {
    await drawer();
    await click(btn(label, rail));
    await wait(hash, selector);
    assert.equal(await p.locator('body.pw-drawer-open').count(), 0);
  };
  const dialog = p.locator('dialog[open]');
  const opened = async label => {
    await dialog.waitFor(WAIT);
    assert.deepEqual(await s.forms(), [label]);
    assert.equal(await p.locator('dialog[open]').count(), 1);
  };
  const closed = async () => { await dialog.waitFor({state: 'detached', ...WAIT}); await s.idle(); };
  const submit = () => click(dialog.locator('button[type=submit]'));
  const refused = async (code, words) => {
    const error = dialog.locator('.form-error[data-code="' + code + '"]');
    await error.waitFor(WAIT);
    assert.match(await error.innerText(), words);
    // A visible DOM node can still be behind the actions of a tall dialog.
    assert.ok(await error.evaluate(e => {
      const box = e.getBoundingClientRect(), d = e.closest('dialog'), actions = d.querySelector('.form-actions');
      const middle = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return box.top >= d.getBoundingClientRect().top - 1 && box.bottom <= actions.getBoundingClientRect().top + 1 &&
        box.bottom <= innerHeight && e.contains(middle);
    }), 'the whole refusal is readable above the dialog actions');
    assert.equal(await dialog.getAttribute('aria-busy'), null);
    assert.equal(await dialog.locator('[type=submit]').isEnabled(), true);
    await checkPage();
  };
  const books = async () => (await call('cookbooks.list')).cookbooks;
  const orgs = async (kind, key) => (await call('organizers.list', {kind}))[key];
  const grid = () => p.locator('#records .pw-rgrid [data-record-id]').evaluateAll(nodes => nodes.map(n => n.dataset.recordId));
  const checkPage = async () => {
    const issues = await p.evaluate(() => {
      const problems = [];
      for (const e of [document.documentElement, ...document.querySelectorAll('dialog[open], .sidebar')]) {
        if (e.scrollWidth > e.clientWidth + 1) problems.push([e.className, e.scrollWidth, e.clientWidth]);
      }
      const symbols = /[❦▦☑◷▣▥☺☰↻✎⇄◔♨✓✗‹›✕＋◒⠿⋮↺⌕★☆▾▲▼➜↑↓]/;
      for (const e of document.querySelectorAll('[aria-hidden=true],button,.ic,.nav-symbol,.handle,.brand-mark')) {
        if (symbols.test(e.textContent) || /^[+−]$/.test(e.textContent.trim())) problems.push(e.outerHTML.slice(0, 140));
      }
      for (const e of document.querySelectorAll('dialog[open]>form>h2,.pw-quickadd')) {
        if (symbols.test(getComputedStyle(e, '::before').content)) problems.push('text icon in ' + e.className);
      }
      return problems;
    });
    assert.deepEqual(issues, [], p.url());
    const lines = (await p.locator('body').innerText()).split('\n').map(x => x.trim()).filter(Boolean);
    assert.deepEqual(lines.map(unreadable).filter(Boolean), []);
    assert.deepEqual(lines.filter(x => /\b(?:cb|cat|tag|tool)-\d+\b/.test(x) || FIXTURE_IDS.some(id => new RegExp('\\b' + id + '\\b').test(x))), []);
    assert.deepEqual(failures, []);
  };
  const done = async detail => { await checkPage(); return [true, detail]; };
  return {p, call, calls, click, btn, menu, wait, go, drawer, rail, nav, dialog, opened, closed, submit, refused, books, orgs, grid, checkPage, done};
}

const CHECKS = {
  async 'drawer order, account, Settings destinations, Create, menu dismissal and drawer cache'(s) {
    const {p, go, drawer, rail, click, call, calls, books, nav, wait, menu, opened, closed, done} = controls(s);
    await go('#/recipes', '.pw-rcard');
    const {members, household} = await call('household.get'), owner = members.find(m => m.account_holder);
    const namesInDrawer = names(await books());
    await drawer();
    const main = ['Recipes', 'Recipe Finder', 'Meal Planner', 'Shopping Lists', 'Timeline', 'Cookbooks', 'Organizers'];
    const tail = [...namesInDrawer, 'Archived recipes', 'Pantry', 'Settings'];
    const labels = async () => (await rail.locator('button:visible').allInnerTexts()).map(x => x.trim());
    assert.equal(await p.locator('.pw-nav-person strong').innerText(), owner.display_name);
    assert.equal(await p.locator('.pw-nav-house').innerText(), household.name);
    assert.equal(await p.locator('.pw-nav-favorites').innerText(), 'Favorite Recipes');
    assert.equal(await p.getAttribute('.pw-nav-favorites', 'href'), '#/recipes?favourites=1');
    assert.deepEqual(await labels(), [...main, ...tail]);
    assert.equal(await p.locator('.pw-nav-divider + .pw-nav-books').count(), 1);
    assert.equal(await p.locator('.toolbar .pw-burger svg,.toolbar .pw-nav-search svg,.toolbar .pw-refresh svg').count(), 3);
    assert.equal(await p.locator('.sidebar .pw-create>button svg,.pw-nav-favorites svg,.pw-nav-house svg').count(), 3);
    assert.equal((await p.locator('.sidebar').boundingBox()).width, 256);
    assert.equal((await p.locator('.toolbar').boundingBox()).height, 48);
    await click('.pw-nav-fold');
    assert.deepEqual(await labels(), [...main, 'Categories', 'Tags', 'Tools', ...tail]);
    assert.ok(await rail.locator('button').evaluateAll(nodes => nodes.every(n => n.querySelector('svg.pw-icon path'))));
    const footer = p.locator('.pw-nav-settings>button'), beforeScroll = await footer.boundingBox();
    assert.ok(beforeScroll.y + beforeScroll.height <= p.viewportSize().height, 'Settings stays at the foot of the drawer');
    await rail.getByRole('button', {name: 'Archived recipes', exact: true}).scrollIntoViewIfNeeded();
    assert.deepEqual(await footer.boundingBox(), beforeScroll);
    assert.ok(await p.locator('.pw-nav-rail .pw-foot').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
    await click('.pw-nav-fold');
    assert.equal(await p.getAttribute('.pw-nav-fold', 'aria-expanded'), 'false');
    await click('.pw-create>button');
    const createLabels = await p.locator('.pw-create [role=menuitem]').evaluateAll(ns => ns.map(n => n.querySelector('span').firstChild.textContent));
    assert.deepEqual(createLabels.slice(0, 5), ['Recipe', 'Meal', 'Shopping list item', 'Pantry item', 'Cookbook']);
    assert.ok(!createLabels.includes('Import'));
    await click('.pw-nav-settings>button');
    assert.equal(await p.locator('[role=menu]').count(), 1);
    const settings = await p.locator('.pw-nav-settings [role=menuitem]').allInnerTexts();
    const destinations = new Map([['User Settings', '#/household/' + owner.person_id], ['Household', '#/household'],
      ['Meal Plan Rules', '#/mealplan/rules'], ['Labels', '#/labels']]);
    // Rules and Labels are supplied by the P4 and P5 registries at merge.
    assert.deepEqual(settings.slice(0, 2), ['User Settings', 'Household']);
    assert.deepEqual(settings, [...destinations.keys()].filter(label => settings.includes(label)));
    assert.equal(await p.locator('.pw-nav-settings [role=menuitem] svg').count(), settings.length);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.pw-nav-settings>button:focus').count(), 1);
    await click('.pw-create>button');
    await click('.toolbar .brand');
    assert.equal(await p.locator('[role=menu]').count(), 0);
    assert.equal(await p.locator('.pw-create>button:focus').count(), 1);
    await click('.pw-create>button');
    await click(p.locator('.pw-create [role=menuitem]').filter({hasText: 'Cookbook'}));
    await opened('Create cookbook');
    await p.keyboard.press('Escape'); await closed();
    for (const item of settings) {
      await drawer(); await click('.pw-nav-settings>button'); await menu(item);
      await wait(destinations.get(item));
      assert.equal(await p.locator('.pw-drawer-open,[role=menu]').count(), 0);
      if (s.phone) assert.equal(await p.locator('.sidebar').evaluate(e => getComputedStyle(e).boxShadow), 'none');
      if (item === 'User Settings') assert.ok((await p.locator('.detail').innerText()).includes(owner.display_name));
      if (item === 'Household') assert.equal(await p.locator('#records .pw-title h2').innerText(), 'Members');
    }
    await drawer(); await click('.pw-nav-person'); await wait(destinations.get('User Settings'));
    await drawer(); await click('.pw-nav-favorites'); await wait('#/recipes?favourites=1');
    await nav('Recipe Finder', finder, '.pw-finder-page');
    assert.equal(calls('cookbooks.list').length, 1, 'the drawer keeps the initial list while visiting other sections');
    await nav(namesInDrawer[0], book, '.pw-cb-grid');
    await drawer();
    assert.equal(await rail.locator('[aria-current=page]').innerText(), namesInDrawer[0]);
    return done({main, settings, createLabels, namesInDrawer});
  },

  async 'address opens, reloads, goes back and forward, including each kind of organizer'(s) {
    const {p, go, wait, grid, call, orgs, checkPage, done} = controls(s);
    const places = [[finder + '?ing=ing-lime%2Cing-egg&tool=' + TOOL + '&max=1', '.pw-finder-page', 'Recipe Finder'],
      ['#/cookbooks', '.pw-cb-page', 'Cookbooks'], [book, '.pw-cb-grid', 'Weeknight']];
    for (const [kind, page, id] of kinds) {
      const rows = await orgs(kind, page), name = rows.find(r => r.id === id).name;
      places.push(['#/recipes/' + page, '.pw-org-page', title(page)]);
      places.push(['#/recipes/' + kind + '/' + id, '.pw-org-grid', name]);
    }
    await go('#/recipes');
    const root = new URL(p.url()).origin;
    for (const [hash, selector, heading] of places) {
      // A hard navigation (the Host access token is already gone) exercises initial applyRoute.
      await p.waitForLoadState('networkidle');
      await p.goto('about:blank'); await p.goto(root + '/' + hash);
      const see = async () => {
        await wait(hash, selector);
        assert.equal(await p.locator(selector + ' h2').first().innerText(), heading);
        if (selector.startsWith('.pw-org')) assert.equal(await p.getAttribute('.pw-nav-fold', 'aria-expanded'), 'true');
        if (selector === '.pw-finder-page') {
          assert.deepEqual(await p.locator('.pw-finder-side section>div>span').allInnerTexts(),
            ['Lime', 'Egg', TOOL_NAME, 'Max missing ingredients: 1']);
        }
        if (selector === '.pw-org-grid') {
          const [, , kind, id] = hash.split('/');
          // The grid shows the first page of 32 (later pages load on demand), as in the drawer Create check.
          const r = await call('recipes.search', {[kind + '_ids']: [id], offset: 0, limit: 32});
          assert.deepEqual(await grid(), ids(r.items));
        }
        await checkPage();
      };
      await see(); await p.waitForLoadState('networkidle'); await p.reload(); await see();
      await go('#/pantry', '.pw-prow[data-item-id]');
      await p.goBack(); await see();
      await p.goForward(); await wait('#/pantry', '.pw-prow[data-item-id]');
    }
    return done(places.map(([hash]) => hash));
  },

  async 'icons and readable names on 20 addresses, including existing views'(s) {
    const {p, go, call, checkPage, done} = controls(s);
    const {members} = await call('household.get');
    const {items} = await call('recipes.search', {});
    const paths = ['recipes', 'recipes/' + items[0].id, 'archived', 'mealplan', 'shopping-lists', 'shopping-lists/current',
      'pantry', 'pantry/ing-egg', 'household', 'household/' + members[0].person_id, 'timeline', 'recipes/finder',
      'cookbooks', 'cookbooks/cb-0001', ...kinds.flatMap(([kind, page, id]) => ['recipes/' + page, 'recipes/' + kind + '/' + id])];
    assert.equal(paths.length, 20);
    for (const path of paths) {
      await go('#/' + path);
      assert.equal(await p.locator('.pw-nav-rail button:not(:has(svg))').count(), 0);
      assert.ok(await p.locator('.pw-nav-rail button svg').count() >= 14);
      assert.ok((await p.locator('.workspace').innerText()).trim());
      await checkPage();
    }
    return done(paths);
  },

  async 'finder food and tool pickers, limits, settings, removable filters, empty state and exact MCP results'(s) {
    const {p, go, nav, wait, btn, click, dialog, opened, closed, submit, refused, call, calls, checkPage, done} = controls(s);
    const side = p.locator('.pw-finder-side');
    const control = name => click(btn(name, side));
    const read = async args => {
      const {items} = await call('recipes.finder', args);
      const actual = await p.locator('.pw-finder-card').evaluateAll(rows => rows.map(row => ({
        id: row.dataset.recordId, name: row.querySelector('strong').textContent,
        missing: [...row.querySelectorAll('.pw-finder-chip')].map(chip => chip.textContent),
        ready: !!row.querySelector('.pw-finder-ready')
      })));
      assert.deepEqual(actual, items.map(({recipe, missing_ingredients: food, missing_tools: tools}) => ({
        id: recipe.id, name: recipe.title,
        missing: [food.length && 'Missing: ' + names(food).join(', '), tools.length && 'Tools missing: ' + names(tools).join(', ')].filter(Boolean),
        ready: !food.length && !tools.length
      })));
      await checkPage();
      return actual.length;
    };
    await go('#/recipes');
    if (s.phone) await click('.pw-searchbtn');
    await p.fill('.toolbar input[type=search]', 'tacos');
    const tacos = (await call('recipes.search', {query: 'tacos'})).items;
    await p.waitForFunction(n => document.querySelectorAll('#records .pw-rcard').length === n, tacos.length, WAIT);
    assert.deepEqual((await p.locator('#records [data-record-id]').evaluateAll(cards => cards.map(n => n.dataset.recordId))).sort(), ids(tacos).sort());
    await nav('Recipe Finder', finder, '.pw-finder-page');
    assert.equal(await p.inputValue('.toolbar input[type=search]'), '');
    const count = await read({});
    assert.ok(count > 0);
    const image = await p.locator('.pw-finder-card').first().locator('img').first().boundingBox();
    assert.deepEqual([image.width, image.height], [125, 150]);
    const results = await p.locator('.pw-finder-results').boundingBox(), sidebar = await side.boundingBox();
    assert.ok(s.phone ? sidebar.y + sidebar.height <= results.y : sidebar.x + sidebar.width <= results.x);
    await s.twice(btn('Foods', side), 30); await opened('Foods');
    const search = dialog.locator('input[type=search]');
    await search.fill('no matching food');
    assert.match(await dialog.innerText(), /No matching foods/);
    for (const name of ['Lime', 'Egg']) {
      await search.fill(name);
      await click(dialog.getByRole('checkbox', {name, exact: true}));
    }
    const ingredients = ['ing-lime', 'ing-egg'];
    const before = calls('recipes.finder').length;
    await search.press('Enter'); await closed(); await wait(finder + '?ing=ing-lime%2Cing-egg');
    assert.equal(calls('recipes.finder').length, before + 1);
    assert.deepEqual(await side.locator('section>div>span').allInnerTexts(), ['Lime', 'Egg']);
    const two = await read({ingredient_ids: ingredients});
    await control('Tools'); await opened('Tools');
    await search.fill(TOOL_NAME); await click(dialog.getByRole('checkbox', {name: TOOL_NAME}));
    await submit(); await closed();
    assert.deepEqual(await side.locator('section>div>span').allInnerTexts(), ['Lime', 'Egg', TOOL_NAME]);
    await control('Settings'); await opened('Settings');
    const boxes = dialog.locator('input[type=checkbox]'), limits = dialog.locator('input[type=number]');
    assert.deepEqual(await boxes.evaluateAll(nodes => nodes.map(n => n.checked)), [true, true, false]);
    assert.deepEqual(await limits.evaluateAll(nodes => nodes.map(n => n.value)), ['5', '5']);
    for (let i = 0; i < 3; i++) await click(boxes.nth(i));
    const n = calls('recipes.finder').length;
    await limits.first().fill('51'); await submit(); await refused('form_check', /0 to 50.*ingredients/);
    assert.equal(await limits.first().inputValue(), '51');
    await limits.first().fill('50'); await limits.last().fill('0.5'); await submit(); await refused('form_check', /0 to 50.*tools/);
    assert.equal(calls('recipes.finder').length, n);
    await limits.last().fill('0'); await submit(); await closed();
    const args = {ingredient_ids: ingredients, tool_ids: [TOOL], max_missing_ingredients: 50, max_missing_tools: 0,
      use_pantry: false, use_tools_on_hand: false, include_archived: true};
    await wait(finder + '?ing=ing-lime%2Cing-egg&tool=' + TOOL + '&max=50&maxTools=0&pantry=0&onhand=0&archived=1');
    await read(args);
    await control('Add Filter'); await opened('Add Filter');
    await limits.first().fill('0'); await submit(); await closed();
    assert.equal(await read({...args, max_missing_ingredients: 0}), 0);
    assert.match(await p.locator('.pw-finder-results').innerText(), /No recipes found\s+Try adding more ingredients/);
    for (const label of ['Lime', 'Egg', TOOL_NAME, 'Max missing ingredients: 0', 'Max missing tools: 0', 'Ignore pantry stock',
      'Ignore tools on hand', 'Include archived']) {
      await control('Remove ' + label); await s.idle();
      assert.equal(await btn('Remove ' + label, side).count(), 0);
    }
    await wait(finder);
    assert.equal(await read({}), count);
    const last = p.locator('.pw-finder-card').last();
    await last.scrollIntoViewIfNeeded();
    const id = await last.getAttribute('data-record-id'), at = await p.evaluate(() => scrollY);
    await click(last); await wait('#/recipes/' + id, 'body[data-pw-recipe=open]');
    await p.goBack(); await wait(finder, '.pw-finder-page');
    await p.waitForFunction(y => Math.abs(scrollY - y) < 4 && document.activeElement?.matches('.pw-finder-card'), at, WAIT);
    return done({count, two});
  },

  async 'cookbook create, all or any filters, chips, conflict, edit, cancel deletion and delete'(s) {
    const {p, go, click, btn, dialog, opened, closed, submit, refused, books, calls, call, wait, checkPage, done} = controls(s);
    await go('#/cookbooks', '.pw-cb-row');
    const initial = await books(), list = p.locator('.pw-cb-page'), name = dialog.getByLabel('Name', {exact: true});
    const description = dialog.getByLabel('Description'), text = dialog.getByLabel('Search text');
    const select = (label, value) => dialog.getByLabel(label, {exact: true}).selectOption(value);
    const picks = dialog.locator('.pw-cb-picks .pw-chip');
    const drawerMatches = async rows => assert.deepEqual(await p.locator('.pw-nav-books button').allTextContents(), names(rows));
    await s.twice(btn('Create', list), 30); await opened('Create cookbook');
    await submit(); await refused('form_check', /name for the cookbook/);
    await name.fill('weeknight'); await description.fill('a'.repeat(501)); await submit();
    await refused('form_check', /500 characters/);
    await description.fill('Quick meals for two');
    await select('Categories', 'cat-main-dishes'); await select('Categories', 'cat-soups-stews'); await select('Tags', 'tag-vegetarian'); await select('Tools', TOOL);
    for (const [, page] of kinds) await select('Match ' + page, 'all');
    assert.deepEqual(await picks.allTextContents(), ['Main Dishes', 'Soups & Stews', 'Vegetarian', TOOL_NAME]);
    await click(btn('Remove Soups & Stews', dialog));
    await text.fill('a'.repeat(201)); await submit(); await refused('form_check', /200 characters/);
    assert.equal(calls('cookbooks.set').length, 0);
    await text.fill('lime'); await click(dialog.getByRole('checkbox', {name: 'Only favourites of me'}));
    await submit(); await refused('conflict', /already.*Weeknight/);
    assert.equal(await name.inputValue(), 'weeknight');
    assert.equal(await description.inputValue(), 'Quick meals for two');
    assert.deepEqual(await picks.allTextContents(), ['Main Dishes', 'Vegetarian', TOOL_NAME]);
    assert.equal(await text.inputValue(), 'lime');
    assert.deepEqual(await books(), initial);
    await name.fill('Table for two');
    await Promise.all([
      p.waitForFunction(() => document.querySelector('dialog[open][aria-busy=true] [type=submit]:disabled')?.textContent === 'Saving…', null, WAIT),
      s.twice(dialog.locator('[type=submit]'), 35)
    ]);
    await closed(); assert.match((await s.status()).text, /Saved/);
    assert.equal(calls('cookbooks.set').length, 2);
    const created = await books(), added = created.find(b => b.name === 'Table for two');
    assert.equal(created.length, initial.length + 1);
    assert.equal(added.description, 'Quick meals for two');
    assert.deepEqual(added.filter, {query: 'lime', category_ids: ['cat-main-dishes'], tag_ids: ['tag-vegetarian'], tool_ids: [TOOL], require_all_categories: true,
      require_all_tags: true, require_all_tools: true, favourites_of: (await call('household.get')).members.find(m => m.account_holder).person_id});
    await drawerMatches(created);
    const row = list.locator('[data-item-id="' + added.id + '"]'), edit = row.locator('.pw-cb-edit');
    await click(edit); await opened('Edit cookbook'); await checkPage();
    assert.equal(await name.inputValue(), added.name);
    assert.equal(await text.inputValue(), 'lime');
    assert.deepEqual(await picks.allTextContents(), ['Main Dishes', 'Vegetarian', TOOL_NAME]);
    await name.fill('Weekend lunches'); await text.fill('');
    await select('Match tags', 'any'); await click(btn('Remove ' + TOOL_NAME, dialog)); await click(dialog.getByRole('checkbox'));
    await click('.pw-cb-delete'); await opened('Delete Table for two?');
    await click(btn('Cancel', dialog)); await p.waitForSelector('.pw-cb-dialog[open]', WAIT);
    assert.equal(await name.inputValue(), 'Weekend lunches');
    assert.deepEqual(await picks.allTextContents(), ['Main Dishes', 'Vegetarian']);
    await submit(); await closed();
    const edited = await books(), changed = edited.find(b => b.id === added.id);
    assert.equal(changed.name, 'Weekend lunches');
    assert.deepEqual(changed.filter, {...added.filter, tool_ids: [], query: null, favourites_of: null, require_all_tags: false});
    await drawerMatches(edited);
    await p.waitForSelector('.pw-cb-edit:focus', WAIT);
    assert.ok(await edit.evaluate(b => b === document.activeElement));
    await click(row.locator('.pw-cb-open')); await wait('#/cookbooks/' + added.id, '.pw-cb-desc');
    assert.equal(await p.locator('.pw-cb-desc').innerText(), added.description);
    await p.goBack(); await wait('#/cookbooks', '.pw-cb-page');
    await click(edit); await opened('Edit cookbook'); await click('.pw-cb-delete'); await opened('Delete Weekend lunches?');
    await submit(); await closed();
    assert.deepEqual(await books(), initial); await drawerMatches(initial);
    assert.equal(calls('cookbooks.remove').length, 1);
    assert.equal(await row.count(), 0);
    return done({created: added.name, edited: changed.name, after: names(initial)});
  },

  async 'reorder by drag, keyboard and menu, one persisted write each, same handle focused'(s) {
    const {p, go, click, menu, books, calls, done} = controls(s);
    await go('#/cookbooks', '.pw-cb-row');
    const original = await books(), first = original[0].id, second = original[1].id;
    const handle = id => p.locator('.pw-cb-row[data-item-id="' + id + '"] .pw-cb-move>button');
    const center = async id => {
      const {x, y, width, height} = await handle(id).boundingBox();
      return {x: x + width / 2, y: y + height / 2};
    };
    const check = async (id, order, writes) => {
      await p.waitForFunction(first => document.querySelector('.pw-cb-row')?.dataset.itemId === first, order[0], WAIT);
      await s.idle();
      const rows = await books();
      assert.deepEqual(ids(rows), order);
      assert.deepEqual(await p.locator('.pw-nav-books button').allTextContents(), names(rows));
      assert.equal(calls('cookbooks.set').length, writes);
      assert.ok(await handle(id).evaluate(n => n === document.activeElement), 'focus on the moved cookbook');
      assert.equal(await p.locator('[role=menu]').count(), 0);
    };
    const a = await center(second), b = await center(first);
    if (s.phone) {
      const touch = await p.context().newCDPSession(p);
      const move = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', {type, touchPoints});
      await move('touchStart', a);
      await move('touchMove', {x: a.x, y: a.y - 16}); await move('touchMove', b);
      await move('touchEnd'); await touch.detach();
    } else {
      await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, {steps: 8}); await p.mouse.up();
    }
    await check(second, [second, first], 1);
    await p.keyboard.press('ArrowDown'); await check(second, [first, second], 2);
    await click(handle(first)); assert.equal(await p.getByRole('menuitem', {name: 'Move up'}).isDisabled(), true);
    await menu('Move down'); await check(first, [second, first], 3);
    await click(handle(first)); assert.equal(await p.getByRole('menuitem', {name: 'Move down'}).isDisabled(), true);
    await menu('Move up'); await check(first, [first, second], 4);
    await p.reload(); await p.waitForSelector('.pw-cb-row', WAIT);
    assert.deepEqual(await p.locator('.pw-cb-row').evaluateAll(rows => rows.map(r => r.dataset.itemId)), ids(original));
    return done({before: names(original), moves: calls('cookbooks.set').map(c => [c.id, c.position])});
  },

  async 'a crowded position and a concurrent rename leave the saved order and move focus intact'(s) {
    const {p, go, call, calls, click, menu, checkPage, done} = controls(s);
    // With Weeknight 1, Vegetarian 2, Veggie meals 3, Apple cake 4, neither side of the swap of Veggie meals with
    // Vegetarian has a legal integer position: a tie at either end would put two names in the wrong order
    // (Apple cake < Vegetarian < Veggie meals < Weeknight). The reference cookbooks sort Vegetarian < Weeknight,
    // so the crowded pair is made below them.
    const first = await call('cookbooks.list');
    const wok = await call('cookbooks.set', {name: 'Veggie meals', position: 3, expected_version: first.version, request_id: 'p3-crowded-veggie'});
    assert.equal(wok.status, 'committed');
    const mid = await call('cookbooks.list');
    const add = await call('cookbooks.set', {name: 'Apple cake', position: 4, expected_version: mid.version, request_id: 'p3-crowded'});
    assert.equal(add.status, 'committed');
    const before = await call('cookbooks.list'), second = before.cookbooks[2];
    assert.deepEqual(before.cookbooks.map(b => [b.name, b.position]), [['Weeknight', 1], ['Vegetarian', 2], ['Veggie meals', 3], ['Apple cake', 4]]);
    await go('#/cookbooks', '.pw-cb-row');
    const handle = p.locator('.pw-cb-row[data-item-id="' + second.id + '"] .pw-cb-move>button');
    await click(handle); await menu('Move up');
    await p.waitForSelector('#status[data-error]', WAIT);
    assert.match((await s.status()).text, /no free position for Veggie meals.*neighbouring cookbook/);
    assert.equal(calls('cookbooks.set').length, 0);
    assert.deepEqual((await call('cookbooks.list')).cookbooks, before.cookbooks);
    assert.ok(await handle.evaluate(e => e === document.activeElement));
    await checkPage();
    const edit = await call('cookbooks.set', {id: second.id, name: 'Veggie suppers', expected_version: before.version, request_id: 'p3-rename-before-move'});
    assert.equal(edit.status, 'committed');
    const other = await call('cookbooks.list');
    assert.equal(other.cookbooks[2].name, 'Veggie suppers');
    await p.keyboard.press('ArrowDown');
    await p.waitForFunction(() => document.querySelector('#status[data-error]')?.textContent.includes('renamed'), null, WAIT);
    await s.idle();
    assert.match((await s.status()).text, /Veggie meals was renamed to “Veggie suppers”.*nothing was saved/);
    assert.ok(await handle.evaluate(e => e === document.activeElement));
    assert.equal(calls('cookbooks.set').length, 1);
    const after = await call('cookbooks.list');
    assert.deepEqual(after.cookbooks, other.cookbooks);
    assert.deepEqual(after.version, other.version);
    assert.deepEqual(await p.locator('.pw-cb-row').evaluateAll(rows => rows.map(r => r.dataset.itemId)), ids(after.cookbooks));
    return done({positions: after.cookbooks.map(b => b.position), renamed: after.cookbooks[2].name});
  },

  async 'organizers grouped by initial, local search, create and rename with Enter, conflicts and counted deletion'(s) {
    const {p, go, orgs, calls, click, btn, menu, opened, closed, submit, refused, dialog, checkPage, done} = controls(s);
    const field = dialog.getByLabel('Name', {exact: true}), search = p.locator('.pw-org-search input');
    const actions = async (name, label) => { await click(btn('Actions for ' + name)); await menu(label); };
    const results = [];
    for (const [kind, page, id] of kinds) {
      await go('#/recipes/' + page, '.pw-org-card');
      const rows = await orgs(kind, page), linked = rows.find(row => row.id === id);
      assert.deepEqual(await p.locator('.pw-org-card strong').allInnerTexts(), names(rows));
      assert.deepEqual(await p.locator('.pw-org-groups h3').allInnerTexts(), [...new Set(names(rows).map(name => name[0].toUpperCase()))]);
      await search.fill('nothing matches this');
      assert.match(await p.locator('.pw-org-groups').innerText(), /No .* found/);
      await search.fill(linked.name.toLowerCase());
      assert.deepEqual(await p.locator('.pw-org-card strong').allInnerTexts(), [linked.name]);
      assert.equal(await p.inputValue('.toolbar input[type=search]'), '');
      await actions(linked.name, 'Delete'); await opened('Delete ' + linked.name + '?');
      assert.ok((await dialog.innerText()).includes(linked.recipe_count + ' recipes'));
      await submit(); await refused('conflict', kind === 'tag' ? /cookbook “Vegetarian”/ : /cookbook “Weeknight”/);
      assert.deepEqual(await orgs(kind, page), rows);
      await p.keyboard.press('Escape'); await closed();
      assert.equal(await search.inputValue(), linked.name.toLowerCase());
      await search.fill('');
      const total = calls('organizers.set').length;
      await click(btn('Create', p.locator('.pw-org-page'))); await opened('Create ' + kind);
      await field.fill('a'.repeat(81)); await field.press('Enter'); await refused('form_check', /80 characters/);
      assert.equal(calls('organizers.set').length, total);
      await field.fill(linked.name.toUpperCase()); await submit(); await refused('conflict', new RegExp('already.*' + linked.name));
      assert.equal(await field.inputValue(), linked.name.toUpperCase());
      const entered = 'Zest <b>& café ' + kind;
      await field.fill(entered); await field.press('Enter'); await closed();
      const addedRows = await orgs(kind, page), added = addedRows.find(r => r.name === entered);
      assert.equal(addedRows.length, rows.length + 1);
      assert.equal(added.recipe_count, 0);
      const card = p.locator('.pw-org-card[data-item-id="' + added.id + '"]');
      assert.equal(await card.locator('strong').innerText(), entered);
      assert.equal(await card.locator('b').count(), 0);
      await card.scrollIntoViewIfNeeded();
      await actions(entered, 'Rename'); await opened('Rename ' + kind);
      const place = () => card.evaluate(c => ({y: scrollY, page: document.documentElement.scrollHeight, card: c.getBoundingClientRect().height, top: c.getBoundingClientRect().top + scrollY}));
      const was = await place();
      assert.equal(await field.inputValue(), entered);
      const renamed = 'Zucchini ' + kind;
      await field.fill(renamed); await field.press('Enter'); await closed();
      assert.equal((await orgs(kind, page)).find(row => row.id === added.id).name, renamed);
      // The place in the list is kept: the scroll position is the same and the card has not moved. The renamed card
      // can be one line shorter (it is the last card on the page with 11 categories); when the page got shorter than
      // the old position allows, the page ends at its foot, and the check then requires that the page got shorter by
      // exactly what the card lost (nothing else moved), that the card stands where it stood, and that it is in view.
      await p.waitForFunction(() => document.activeElement?.matches('.pw-org-card .pw-kebab>button'), null, WAIT);
      await p.waitForFunction(y => { const max = document.documentElement.scrollHeight - innerHeight; return Math.abs(scrollY - Math.min(y, max)) < 4; }, was.y, WAIT);
      const now = await place(), max = now.page - await p.evaluate(() => innerHeight);
      const kept = max >= was.y ? Math.abs(now.y - was.y) < 4
        : Math.abs((was.page - now.page) - (was.card - now.card)) <= 2 && Math.abs(now.y - max) < 4 && now.top + now.card <= now.y + await p.evaluate(() => innerHeight) && now.top >= now.y;
      assert.ok(kept && Math.abs(now.top - was.top) < 4, 'place kept ' + JSON.stringify({was, now, max}));
      assert.equal(await card.locator(':focus').count(), 1);
      await checkPage();
      await actions(renamed, 'Delete'); await opened('Delete ' + renamed + '?');
      assert.match(await dialog.innerText(), /0 recipes/);
      await submit(); await closed();
      assert.deepEqual(await orgs(kind, page), rows);
      assert.equal(await card.count(), 0);
      results.push([kind, linked.name, linked.recipe_count]);
    }
    return done(results);
  },

  async 'on hand is optimistic, every press commits in order, stale change stays visible and reverts'(s) {
    const {p, go, call, orgs, calls, click, done} = controls(s);
    await go('#/recipes/tools', '.pw-org-card');
    const [a, b] = await orgs('tool', 'tools');
    const box = row => p.getByRole('checkbox', {name: 'On hand: ' + row.name, exact: true});
    const tool = row => p.locator('.pw-org-card[data-item-id="' + row.id + '"] input');
    const settled = async () => {
      await p.waitForFunction(() => !document.querySelector('.pw-org-stock input[aria-busy=true]') &&
        !document.querySelector('#app[aria-busy=true]'), null, WAIT);
      await s.idle();
    };
    await click(box(a));
    assert.equal(await box(a).isChecked(), !a.on_hand);
    assert.equal(await box(a).getAttribute('aria-busy'), 'true');
    assert.match((await s.status()).text, /Saving/);
    await click(box(b)); await click(box(a));
    await settled();
    const after = await call('organizers.list', {kind: 'tool'});
    assert.deepEqual(calls('organizers.set').map(c => [c.id, c.on_hand]), [[a.id, !a.on_hand], [b.id, !b.on_hand], [a.id, a.on_hand]]);
    assert.equal(after.tools.find(t => t.id === a.id).on_hand, a.on_hand);
    assert.equal(after.tools.find(t => t.id === b.id).on_hand, !b.on_hand);
    assert.equal(after.version.revision, 3);
    assert.equal(await tool(a).isChecked(), a.on_hand);
    assert.equal(await tool(b).isChecked(), !b.on_hand);
    const rename = await call('organizers.set', {kind: 'tool', id: a.id, name: 'Kitchen blender',
      expected_version: after.version, request_id: 'p3-other-tool'});
    assert.equal(rename.status, 'committed');
    await click(box(a)); await click(box(b));
    await settled();
    const latest = await call('organizers.list', {kind: 'tool'});
    const change = latest.tools.find(t => t.id === a.id);
    assert.equal(change.name, 'Kitchen blender');
    assert.equal(change.on_hand, a.on_hand);
    assert.equal(latest.tools.find(t => t.id === b.id).on_hand, b.on_hand);
    assert.equal(latest.version.revision, after.version.revision + 2);
    assert.equal(await tool(a).isChecked(), a.on_hand);
    const status = await s.status();
    assert.ok(status.error); assert.match(status.text, new RegExp(a.name.replace(/[/.*+?^${}()|[\]\\]/g, '\\$&') + ' was renamed to “Kitchen blender”.*nothing was saved'));
    return done({order: calls('organizers.set').map(c => c.name), message: status.text});
  },

  async 'stale organizer and cookbook dialogs retain drafts, unrelated changes retry once'(s) {
    const {p, go, call, books, orgs, click, btn, menu, opened, closed, dialog, submit, refused, done} = controls(s);
    await go('#/recipes/tags', '.pw-org-page');
    await click(btn('Actions for Vegetarian')); await menu('Rename'); await opened('Rename tag');
    const name = dialog.getByLabel('Name', {exact: true});
    await name.fill('Twenty minutes');
    const tags = await call('organizers.list', {kind: 'tag'});
    const edit = await call('organizers.set', {kind: 'tag', id: 'tag-vegetarian', name: 'Fast', expected_version: tags.version, request_id: 'p3-other-tag'});
    assert.equal(edit.status, 'committed');
    await submit(); await refused('stale_version', /Vegetarian was renamed to “Fast”.*nothing was saved/);
    assert.equal(await name.inputValue(), 'Twenty minutes');
    assert.equal((await orgs('tag', 'tags')).find(t => t.id === 'tag-vegetarian').name, 'Fast');
    await p.keyboard.press('Escape'); await closed();
    await go('#/cookbooks', '.pw-cb-row');
    await click(btn('Edit Weeknight')); await opened('Edit cookbook');
    await name.fill('My draft');
    const read = await call('cookbooks.list');
    const update = await call('cookbooks.set', {id: read.cookbooks[0].id, name: 'Weeknight', description: 'Changed by another cook',
      expected_version: read.version, request_id: 'p3-other-book'});
    assert.equal(update.status, 'committed');
    await submit(); await refused('stale_version', /Weeknight.*description “Changed by another cook”.*nothing was saved/);
    assert.equal(await name.inputValue(), 'My draft');
    assert.equal((await books())[0].description, 'Changed by another cook');
    await p.keyboard.press('Escape'); await closed();
    await click(btn('Edit Vegetarian')); await opened('Edit cookbook');
    await name.fill('Hot wok');
    await s.event('pantry.changed', {items: [{ingredient_id: 'ing-egg', quantity: 6, unit: 'each'}], by: 'person-eli', note: 'Eggs used'});
    await submit(); await closed();
    const final = await books();
    assert.equal(final[0].description, 'Changed by another cook'); assert.equal(final[1].name, 'Hot wok');
    assert.equal((await s.status()).error, false);
    return done({names: names(final)});
  },

  async 'cookbook filters, every sort, deterministic Random, search and a return to the same card'(s) {
    const {p, go, wait, call, click, menu, calls, grid, checkPage, done} = controls(s);
    const id = 'cb-0001';
    await go(book, '.pw-cb-grid');
    const read = async (order_by, order_direction) => {
      const q = new URL(p.url().replace('#/', '')).searchParams;
      const args = {id, order_by, order_direction, offset: 0, limit: 32}; // the first page of 32
      if (order_by === 'random') {
        assert.match(q.get('seed'), /^[a-f0-9]{16}$/); args.seed = q.get('seed');
      }
      const expected = await call('cookbooks.get', args);
      assert.deepEqual(await grid(), ids(expected.items));
      return expected;
    };
    const start = await read('created', 'desc');
    await click('.pw-cb-sort>button');
    const orders = new Map([['Alphabetical', 'name'], ['Created', 'created'], ['Last Made', 'last_made'], ['Rating', 'rating'],
      ['Total Time', 'total_time'], ['Updated', 'updated'], ['Random', 'random']]);
    assert.deepEqual(await p.locator('.pw-cb-sort [role=menuitem]').allInnerTexts(), ['Sort Ascending', ...orders.keys()]);
    await menu('Sort Ascending'); await wait(book + '?order=created&dir=asc');
    await read('created', 'asc');
    await click('.pw-cb-sort>button'); await menu('Sort Descending'); await wait(book);
    await read('created', 'desc');
    for (const [label, key] of orders) {
      await click('.pw-cb-sort>button'); await menu(label);
      const dir = key === 'name' ? 'asc' : 'desc';
      await p.waitForFunction(label => document.querySelector('.pw-cb-sort>button')?.textContent === label, label, WAIT);
      await wait(key === 'created' ? book : key === 'random' ? null : book + '?order=' + key + '&dir=' + dir);
      await read(key, dir);
    }
    const randomOrder = new URL(p.url()).hash, cards = await grid();
    await p.reload(); await wait(randomOrder, '.pw-cb-grid');
    assert.deepEqual(await grid(), cards);
    const card = p.locator('.pw-cb-grid [data-record-id]').last();
    await card.scrollIntoViewIfNeeded();
    const last = await card.getAttribute('data-record-id'), at = await p.evaluate(() => scrollY);
    await click(card); await wait('#/recipes/' + last, 'body[data-pw-recipe=open]');
    await p.goBack(); await wait(randomOrder, '.pw-cb-grid');
    await p.waitForFunction(({last, at}) => Math.abs(scrollY - at) < 4 && document.activeElement?.closest('[data-record-id]')?.dataset.recordId === last,
      {last, at}, WAIT);
    if (s.phone) await click('.pw-searchbtn');
    const search = p.locator('.toolbar input[type=search]');
    await search.fill('no recipe has this whole title');
    await wait(null, '.pw-cb-grid .empty');
    await click('.pw-cb-random');
    await p.waitForSelector('#status[data-error]', WAIT);
    assert.equal((await s.status()).text, 'No recipe matches the search and filters.');
    const match = start.items[0];
    await search.fill(match.title);
    await wait(null, '.pw-cb-grid [data-record-id]');
    assert.deepEqual(await grid(), [match.id]);
    await checkPage();
    const rand = p.locator('.pw-cb-random');
    await rand.scrollIntoViewIfNeeded();
    await s.twice(rand, 20);
    await wait('#/recipes/' + match.id, 'body[data-pw-recipe=open]');
    const seed = await p.getAttribute('body', 'data-pw-seed');
    assert.match(seed, /^[a-f0-9]{16}$/);
    const filters = Object.fromEntries(Object.entries(start.cookbook.filter).filter(([, value]) => value != null));
    assert.equal(calls('recipes.random').length, 2);
    assert.deepEqual(calls('recipes.random')[1], {...filters, query: match.title, seed});
    assert.equal((await call('recipes.random', {...filters, query: match.title, seed})).recipe.id, match.id);
    await p.goBack(); await wait(randomOrder, '.pw-cb-grid');
    await p.waitForSelector('.pw-cb-random:focus', WAIT);
    assert.equal(await search.inputValue(), match.title);
    assert.deepEqual(await grid(), [match.id]);
    return done({sorts: [...orders.keys()], recipes: start.total, random: match.title});
  },

  async 'organizer card opens its filtered recipes and Back restores search, focus and scroll'(s) {
    const {p, go, wait, call, click, btn, grid, done} = controls(s);
    await go('#/recipes/categories', '.pw-org-page');
    const search = p.locator('.pw-org-search input');
    await search.fill('stew');
    const soups = (await call('organizers.list', {kind: 'category'})).categories.find(c => c.id === 'cat-soups-stews');
    const dinner = btn(soups.name + ', ' + soups.recipe_count + ' recipes');
    await click(dinner);
    const hash = '#/recipes/category/cat-soups-stews';
    await wait(hash, '.pw-org-grid');
    const matches = await call('recipes.search', {category_ids: ['cat-soups-stews']});
    assert.deepEqual(await grid(), ids(matches.items));
    const card = p.locator('.pw-org-grid [data-record-id]').last();
    await card.scrollIntoViewIfNeeded();
    const id = await card.getAttribute('data-record-id'), at = await p.evaluate(() => scrollY);
    // The shared card (recipe home) opens from its picture-and-title button; heart, stars and menu are separate.
    await card.locator('.pw-home-open').focus(); await p.keyboard.press('Enter');
    await wait('#/recipes/' + id, 'body[data-pw-recipe=open]');
    await p.goBack(); await wait(hash, '.pw-org-grid');
    await p.waitForFunction(({id, at}) => document.activeElement?.closest('[data-record-id]')?.dataset.recordId === id && Math.abs(scrollY - at) < 4, {id, at}, WAIT);
    await p.goBack(); await wait('#/recipes/categories', '.pw-org-page');
    assert.equal(await search.inputValue(), 'stew');
    await p.waitForSelector('.pw-org-open:focus', WAIT);
    assert.ok(await dinner.evaluate(n => n === document.activeElement));
    return done({id, at});
  },

  async 'a new address cancels pending openers and a pending Random pick'(s) {
    const {p, go, btn, click, calls, wait, drawer, opened, closed, done} = controls(s);
    // Slow the localhost connection so a second press and an address change land during each real read.
    const network = await p.context().newCDPSession(p);
    const latency = ms => network.send('Network.emulateNetworkConditions', {offline: false, latency: ms,
      downloadThroughput: -1, uploadThroughput: -1});
    await network.send('Network.enable');
    const leave = async (opener, operation) => {
      await opener.scrollIntoViewIfNeeded();
      const before = calls(operation).length;
      await latency(500);
      const response = p.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON().name === P + operation, WAIT);
      await s.twice(opener, 40);
      assert.equal(await opener.getAttribute('aria-busy'), 'true');
      await p.evaluate(() => { location.hash = '#/pantry'; });
      await (await response).finished();
      await latency(0);
      await wait('#/pantry', '.pw-prow[data-item-id]');
      assert.equal(calls(operation).length, before + 1);
      assert.deepEqual(await s.forms(), []);
    };
    // The menu items vanish on the first click. The second must not open what was behind them.
    await go('#/recipes'); await drawer(); await click('.pw-create>button');
    await latency(500);
    await s.twice(p.locator('.pw-create [role=menuitem]').filter({hasText: 'Cookbook'}), 60);
    await opened('Create cookbook'); await s.idle();
    assert.equal(new URL(p.url()).hash, '#/recipes');
    assert.equal(calls('organizers.list').length, 1);
    await p.keyboard.press('Escape'); await closed();
    await latency(0); await go(book);
    await click('.pw-cb-sort>button'); await latency(500);
    await s.twice(p.getByRole('menuitem', {name: 'Alphabetical'}), 60);
    assert.equal(await p.getAttribute('.pw-cb-grid .pw-rgrid', 'aria-busy'), 'true');
    await wait(book + '?order=name&dir=asc', '.pw-cb-grid');
    assert.equal(calls('cookbooks.get').filter(a => a.order_by === 'name').length, 1);
    await latency(0);
    await go(finder);
    await leave(btn('Tools', p.locator('.pw-finder-controls')), 'organizers.list');
    await go('#/cookbooks');
    await leave(p.locator('.pw-cb-edit').first(), 'organizers.list');
    await go(book);
    await leave(p.locator('.pw-cb-random'), 'recipes.random');
    await network.detach();
    return done('Tools, edit cookbook and Random stayed closed');
  },

  async 'scenario policy shows the collections and Finder with no write controls'(s) {
    // The second run lives in this check's temporary state directory, as in web-browser.cjs.
    const path = require('node:path'), locate = require('../scripts/locate.cjs');
    const {start} = require(path.join(locate.runtimeDir(), 'web/server.cjs'));
    const args = s.mcp.child.spawnargs, at = args.indexOf('--state-dir');
    assert.ok(at >= 0);
    const options = {app: 'platewright', registry: path.join(locate.packageDir, 'web.registry.json'),
      run: 'p3-restricted', stateDir: args[at + 1], profile: 'scenario'};
    let host;
    for (let i = 0; !host; i++) {
      try { host = await start({...options, port: 20001 + Math.floor(Math.random() * 40000)}); }
      catch (e) { if (e.code !== 'EADDRINUSE' || i >= 5) throw e; }
    }
    try {
      const {p, wait, click, drawer, btn, checkPage, done} = controls(s);
      await p.goto(host.accessUrl); await wait('#/recipes', '.pw-rcard');
      const visit = async (label, hash, selector) => {
        await drawer();
        if (['Tools', 'Categories', 'Tags'].includes(label) && await p.getAttribute('.pw-nav-fold', 'aria-expanded') === 'false') {
          await click('.pw-nav-fold');
        }
        await click(btn(label, p.locator('.pw-nav-rail'))); await wait(hash, selector);
        assert.equal(await p.locator('.pw-create,.pw-org-head button,.pw-org-card .pw-kebab,.pw-org-stock input,.pw-cb-edit,.pw-cb-move,.pw-cb-page>button').count(), 0);
        await checkPage();
      };
      await visit('Cookbooks', '#/cookbooks', '.pw-cb-open');
      await visit('Weeknight', book, '.pw-cb-grid .pw-rcard');
      assert.equal(await p.locator('.pw-cb-grid button.pw-heart,.pw-cb-grid button.pw-star').count(), 0);
      for (const [, page] of kinds) await visit(title(page), '#/recipes/' + page, '.pw-org-card');
      assert.match(await p.locator('.pw-org-stock').first().innerText(), /[Oo]n hand/);
      await visit('Recipe Finder', finder, '.pw-finder-card');
      assert.equal(await p.locator('.pw-finder-controls button').count(), 4);
      return await done('scenario');
    } finally { await host.close(); }
  },

  async 'drawer Create refreshes cookbook links, later pages preserve sort and Back returns to the last recipe'(s) {
    const {p, go, click, drawer, opened, closed, submit, books, calls, call, nav, grid, wait, done} = controls(s);
    await go('#/recipes/categories');
    const before = await books();
    await drawer(); await click('.pw-create>button');
    await click(p.locator('.pw-create [role=menuitem]').filter({hasText: 'Cookbook'})); await opened('Create cookbook');
    await p.locator('dialog[open] [aria-label=Name]').fill('Our recipes'); await submit(); await closed();
    const after = await books(), made = after.find(row => row.name === 'Our recipes');
    assert.equal(after.length, before.length + 1);
    assert.ok(made.recipe_count > 32);
    await p.waitForSelector('.pw-nav-books [data-cookbook-id="' + made.id + '"]', {state: 'attached', ...WAIT});
    assert.deepEqual(await p.locator('.pw-nav-books button').allTextContents(), names(after));
    const hash = '#/cookbooks/' + made.id;
    await nav(made.name, hash, '.pw-cb-grid');
    const args = {id: made.id, order_by: 'created', order_direction: 'desc'};
    const expected = [];
    for (let offset = 0; offset != null;) {
      const page = await call('cookbooks.get', {...args, offset, limit: 32});
      expected.push(...ids(page.items));
      await p.waitForFunction(n => document.querySelectorAll('.pw-cb-grid [data-record-id]').length === n, expected.length, WAIT);
      assert.deepEqual(await grid(), expected);
      offset = page.next_offset;
      if (offset != null) await p.locator('.pw-cb-grid .pw-more-recipes').scrollIntoViewIfNeeded();
    }
    const reads = calls('cookbooks.get').filter(r => r.id === made.id);
    assert.ok(reads.every(r => r.order_by === 'created' && r.order_direction === 'desc'));
    assert.deepEqual(reads.map(r => r.offset), Array.from({length: Math.ceil(expected.length / 32)}, (_, i) => i * 32));
    const last = p.locator('.pw-cb-grid [data-record-id]').last();
    await last.scrollIntoViewIfNeeded();
    const at = await p.evaluate(() => scrollY);
    await click(last); await wait('#/recipes/' + expected.at(-1), 'body[data-pw-recipe=open]');
    await p.goBack(); await wait(hash, '.pw-cb-grid');
    await p.waitForFunction(({at, id}) => Math.abs(scrollY - at) < 4 && document.activeElement?.closest('[data-record-id]')?.dataset.recordId === id,
      {at, id: expected.at(-1)}, WAIT);
    assert.deepEqual(await grid(), expected);
    return done({offsets: reads.map(r => r.offset), total: expected.length, scrollY: at});
  },

  async 'removed choices, plan rule conflict and a filter removed while a cookbook was open'(s) {
    const {p, go, click, menu, btn, dialog, opened, closed, call, submit, refused, books, checkPage, done} = controls(s);
    let current = await call('plan.rules.list');
    const rule = await call('plan.rules.set', {day: 'tuesday', meal: 'lunch', filter: {category_ids: ['cat-sandwiches']},
      expected_version: current.version, request_id: 'p3-rule'});
    assert.equal(rule.status, 'committed');
    current = await call('plan.rules.list');
    assert.deepEqual(current.rules.find(r => r.id === rule.id).filter.category_ids, ['cat-sandwiches']);
    await go('#/recipes/categories');
    await click(btn('Actions for Sandwiches')); await menu('Delete'); await opened('Delete Sandwiches?');
    assert.match(await dialog.innerText(), /1 recipe\./);
    await submit(); await refused('conflict', /meal plan rule for lunch on Tuesday/);
    assert.ok((await call('organizers.list', {kind: 'category'})).categories.some(c => c.id === 'cat-sandwiches'));
    await p.keyboard.press('Escape'); await closed();
    const tag = await call('organizers.set', {kind: 'tag', name: 'For a party', expected_version: current.version, request_id: 'p3-other-add'});
    assert.equal(tag.status, 'committed');
    const {tags, version} = await call('organizers.list', {kind: 'tag'});
    assert.equal(tags.find(t => t.id === tag.id).name, 'For a party');
    await go('#/cookbooks', '.pw-cb-row');
    await click(btn('Create', p.locator('.pw-cb-page'))); await opened('Create cookbook');
    const name = dialog.getByLabel('Name', {exact: true});
    await name.fill('A celebration'); await dialog.getByLabel('Tags', {exact: true}).selectOption(tag.id);
    const removed = await call('organizers.remove', {kind: 'tag', id: tag.id, expected_version: version, request_id: 'p3-other-delete'});
    assert.equal(removed.status, 'committed');
    assert.ok(!(await call('organizers.list', {kind: 'tag'})).tags.some(t => t.id === tag.id));
    await submit(); await refused('not_found', /For a party.*removed elsewhere/);
    assert.equal(await name.inputValue(), 'A celebration');
    assert.ok(!(await books()).some(b => b.name === 'A celebration'));
    await checkPage();
    await click(btn('Remove For a party', dialog)); await submit(); await closed();
    assert.deepEqual((await books()).find(b => b.name === 'A celebration').filter.tag_ids, []);
    return done('Both conflicts named the affected filter, and the corrected draft saved');
  },

  async 'a deleted drawer book, organizer card and Finder choice recover without repeating the failed read'(s) {
    const {p, go, drawer, click, call, calls, wait, checkPage, dialog, opened, submit, refused, closed, done} = controls(s);
    await go('#/recipes');
    const first = await call('cookbooks.list'), book = first.cookbooks[0];
    const removed = await call('cookbooks.remove', {id: book.id, expected_version: first.version, request_id: 'p3-removed-book'});
    assert.equal(removed.status, 'committed');
    const remaining = await call('cookbooks.list');
    assert.ok(!ids(remaining.cookbooks).includes(book.id));
    await drawer(); await click('.pw-nav-books button[data-cookbook-id="' + book.id + '"]');
    await wait('#/cookbooks', '.pw-cb-page .pw-org-notice');
    assert.equal(await p.locator('.pw-org-notice').innerText(), '“' + book.name + '” is no longer available.');
    assert.deepEqual(await p.locator('.pw-nav-books button').allTextContents(), names(remaining.cookbooks));
    assert.equal(calls('cookbooks.get').length, 1);
    await checkPage();

    const makeTool = async (name, key) => {
      const {version} = await call('organizers.list', {kind: 'tool'});
      const added = await call('organizers.set', {kind: 'tool', name, expected_version: version, request_id: 'p3-add-' + key});
      assert.equal(added.status, 'committed');
      const current = await call('organizers.list', {kind: 'tool'});
      assert.equal(current.tools.find(t => t.id === added.id).name, name);
      return async () => {
        const gone = await call('organizers.remove', {kind: 'tool', id: added.id, expected_version: current.version, request_id: 'p3-gone-' + key});
        assert.equal(gone.status, 'committed');
        assert.ok(!ids((await call('organizers.list', {kind: 'tool'})).tools).includes(added.id));
      };
    };
    const removeCard = await makeTool('Apple corer', 'card');
    await go('#/recipes/tools', '.pw-org-page');
    const card = p.locator('.pw-org-open').filter({hasText: 'Apple corer'});
    assert.equal(await card.count(), 1);
    await removeCard();
    const searches = calls('recipes.search').length;
    await click(card); await wait('#/recipes/tools', '.pw-org-page .pw-org-notice');
    assert.match(await p.locator('.pw-org-notice').innerText(), /tool is no longer available/);
    assert.equal(await card.count(), 0);
    assert.equal(calls('recipes.search').length, searches + 1);
    await checkPage();

    const removeChoice = await makeTool('Spiralizer', 'choice');
    await go(finder, '.pw-finder-page');
    await click('.pw-finder-controls button:has-text("Tools")'); await opened('Tools');
    const search = dialog.locator('input[type=search]'), box = dialog.getByRole('checkbox', {name: 'Spiralizer'});
    await search.fill('Spiral'); await click(box); await removeChoice();
    const reads = calls('recipes.finder').length;
    await submit(); await refused('not_found', /Spiralizer.*removed elsewhere/);
    assert.equal(await search.inputValue(), 'Spiral');
    assert.ok(await box.isChecked());
    assert.equal(calls('recipes.finder').length, reads + 1);
    await click(box); await submit(); await closed(); await wait(finder);
    assert.deepEqual(calls('recipes.finder').at(-1).tool_ids, []);
    assert.deepEqual(await p.locator('.pw-finder-card').evaluateAll(ns => ns.map(n => n.dataset.recordId)),
      (await call('recipes.finder')).items.map(r => r.recipe.id));
    return done('Each unavailable item was reported once and the other choices stayed usable');
  },

  async 'obsolete addresses explain what is gone without displaying identifiers and have a working return'(s) {
    const {p, go, click, wait, checkPage, done} = controls(s);
    await go('#/recipes');
    const root = new URL(p.url()).origin;
    const cases = [
      ['#/cookbooks/cb-9999', /cookbook is no longer available/i, '#/cookbooks', '.pw-cb-page'],
      ['#/recipes/tag/tag-9999', /tag is no longer available/i, '#/recipes/tags', '.pw-org-page'],
      [finder + '?ing=ing-lime%2Cing-unknown', /ingredient is no longer available/, finder + '?ing=ing-lime', '.pw-finder-page'],
      [finder + '?tool=tool-9999&max=1', /tool is no longer available/, finder + '?max=1', '.pw-finder-page']
    ];
    for (const [hash, message, destination, selector] of cases) {
      await p.waitForLoadState('networkidle');
      await p.goto('about:blank'); await p.goto(root + '/' + hash);
      await p.waitForSelector('.pw-org-missing', WAIT);
      assert.match((await s.status()).text, message);
      await checkPage();
      await click('.pw-org-missing button'); await wait(destination, selector);
      assert.equal((await s.status()).error, false);
      if (destination.includes('ing=')) assert.equal(await p.locator('.pw-finder-side section>div>span').innerText(), 'Lime');
    }
    return done(cases.map(([hash]) => hash));
  },

  async 'maximum names and description wrap in cards, the cookbook filter, confirmation and refusal'(s) {
    const {p, go, click, btn, menu, opened, closed, submit, dialog, books, orgs, wait, checkPage, refused, done} = controls(s);
    const toolName = 'Z'.repeat(80), bookName = 'A'.repeat(80), description = 'x'.repeat(500);
    await go('#/recipes/tools');
    await click(btn('Create', p.locator('.pw-org-page'))); await opened('Create tool');
    await dialog.getByLabel('Name', {exact: true}).fill(toolName);
    await submit(); await closed();
    const tool = (await orgs('tool', 'tools')).find(t => t.name === toolName);
    assert.ok(tool); await checkPage();
    await go('#/cookbooks');
    await click(btn('Create', p.locator('.pw-cb-page'))); await opened('Create cookbook');
    await dialog.getByLabel('Name', {exact: true}).fill(bookName);
    await dialog.getByLabel('Description').fill(description);
    await dialog.getByLabel('Tools', {exact: true}).selectOption(tool.id);
    await checkPage();
    await submit(); await closed();
    const made = (await books()).find(row => row.name === bookName);
    assert.deepEqual(made.filter.tool_ids, [tool.id]); assert.equal(made.description, description);
    await checkPage();
    await click(p.locator('.pw-cb-row[data-item-id="' + made.id + '"] .pw-cb-open'));
    await wait('#/cookbooks/' + made.id, '.pw-cb-grid .empty');
    assert.equal(await p.locator('.pw-cb-desc').innerText(), description);
    await checkPage();
    await go(finder + '?tool=' + tool.id, '.pw-finder-side');
    assert.equal(await p.locator('.pw-finder-side section>div>span').innerText(), toolName);
    await checkPage();
    await go('#/recipes/tools');
    await click(btn('Actions for ' + toolName)); await menu('Delete'); await opened('Delete ' + toolName + '?');
    await checkPage(); await submit(); await refused('conflict', new RegExp(bookName));
    assert.ok((await orgs('tool', 'tools')).some(t => t.id === tool.id));
    return done({name: bookName.length, description: description.length});
  },
};

module.exports = {CHECKS};
