'use strict';
// Run with node tests/web-f2.cjs --group p1. A fresh shared Web Host and a separate MCP reader per case.
// The runner repeats every case at 1280 with a mouse and at 390 with touch and DPR 2.
const assert = require('node:assert/strict');
const path = require('node:path');
const {WAIT, P} = require('./web-session.cjs');
const {unreadable} = require('../scripts/check-fixtures.cjs');
const {Client} = require(path.join(require('../scripts/locate.cjs').runtimeDir(), 'client.cjs'));
const DEFAULT = {order_by: 'created', order_direction: 'desc'};
const SORT = '.pw-home-sort>button', FILTER = '.pw-home-filter>button', VIEW = '.pw-home-view>button';
const CARD = '.pw-rgrid .pw-rcard', INPUT = '.pw-rsearch-input', BAR = '.toolbar input[type=search]';
const ids = rows => rows.map(r => r.id);
const cards = s => s.page.locator(CARD).evaluateAll(es => es.map(e => e.dataset.recordId));
const card = (s, id) => s.page.locator(CARD + '[data-record-id="' + id + '"]');
const recipe = (s, id) => s.mcp.call(P + 'recipes.get', {id});
const hash = s => s.page.evaluate(() => location.hash);
const search = async (s, args = {}) => (await s.mcp.call(P + 'recipes.search', {...DEFAULT, limit: 32, ...args})).items;
// The tool returns at most 100 rows a call; the reference household has more recipes than that.
const searchAll = async (s, args = {}) => {
  const rows = [];
  for (;;) {
    const items = await search(s, {...args, limit: 100, offset: rows.length});
    rows.push(...items);if (items.length < 100) return rows;
  }
};
const click = async (s, which) => {
  const target = typeof which === 'string' ? s.page.locator(which) : which;
  if (s.phone) await target.tap(WAIT); else await target.click(WAIT);
};
const idle = async s => {
  await s.idle();
  // A stale retry may briefly leave the shared client idle while its footer is still waiting.
  // The last press releases the footer just as the Host starts refreshing the recipe list.
  await s.page.waitForFunction(() => !document.querySelector(
    '#app[aria-busy=true],.pw-home-grid[aria-busy=true],.pw-home-foot[aria-busy=true],.pw-home-form[aria-busy=true]'
  ) && !/^Saving/.test(document.querySelector('#status').textContent), null, WAIT);
};
const checkPage = async s => {
  const {width, overflow, text, open} = await s.page.evaluate(() => ({
    width: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth,
    text: document.body.innerText, open: document.querySelectorAll('dialog[open]').length
  }));
  assert.equal(width, s.phone ? 390 : 1280);
  assert.equal(overflow, 0, 'horizontal overflow');
  assert.ok(open <= 1, 'at most one dialog');
  assert.deepEqual(text.split('\n').map(unreadable).filter(Boolean), [], 'no IDs, keys, ISO dates or missing values');
};
const checked = fn => async s => {
  const failed = [], calls = [];
  s.page.on('request', r => {
    if (r.url().endsWith('/api/call')) calls.push(r.postDataJSON());
    if (!/^(http:\/\/127\.0\.0\.1:\d+\/|about:)/.test(r.url())) failed.push(r.url());
  });
  s.page.on('response', r => { if (r.status() >= 400) failed.push([r.url(), r.status()]); });
  // The test's own full reload cancels outstanding background reads from the old document.
  s.page.on('requestfailed', r => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') failed.push([r.url(), r.failure()?.errorText]); });
  s.calls = key => calls.filter(c => c.name === P + key).map(c => c.arguments);
  const detail = await fn(s);
  await idle(s);await checkPage(s);
  assert.deepEqual(failed, []);
  return [true, detail];
};
const match = async (s, args = {}) => {
  await idle(s);
  const expected = await search(s, args);
  assert.deepEqual(await cards(s), ids(expected));
  await checkPage(s);
  return expected;
};
const menu = async (s, opener) => {
  await click(s, opener);
  const popup = s.page.getByRole('menu');
  await popup.waitFor(WAIT);
  assert.equal(await popup.count(), 1);
  await checkPage(s);
  return popup.getByRole('menuitem').allInnerTexts();
};
const choose = (s, label) => click(s, s.page.getByRole('menuitem', {name: label, exact: true}));
const sort = async (s, label) => { await menu(s, SORT);await choose(s, label);await idle(s); };
const field = async (s, label) => {
  await menu(s, FILTER);await choose(s, label);
  const d = s.page.getByRole('dialog', {name: label, exact: true});await d.waitFor(WAIT);
  await checkPage(s);
  return d;
};
const apply = async (s, d) => {
  await click(s, d.locator('button[type=submit]'));
  await d.waitFor({...WAIT, state: 'detached'});await idle(s);
};
const removeChip = async (s, text) => {
  await click(s, s.page.locator('.pw-fchips .pw-chip').filter({hasText: text}).getByRole('button'));
  await idle(s);
};
const focus = (s, selector) => s.page.waitForFunction(sel => document.activeElement?.matches(sel), selector, WAIT);
const refresh = async s => { await click(s, '.pw-refresh');await idle(s); };
const submitted = async (s, name, args) => {
  const {version} = await s.mcp.call(P + 'household.get', {});
  const r = await s.mcp.call(P + name, {...args, expected_version: version, request_id: 'setup-' + version.revision});
  assert.equal(r.status, 'committed', r.message);
  return r;
};

// Hold the first real HTTP call until the visible in-flight state has been checked. The Host still
// executes the request. For otherwise unreachable refusals, send an invalid value to the real tool.
async function intercept(s, name, action, change) {
  let release, forwarded, ready, timer;
  const gate = new Promise(resolve => { release = resolve; });
  const pending = new Promise((resolve, reject) => {
    ready = resolve;timer = setTimeout(() => reject(Error(name + ' did not start')), WAIT.timeout);
  });
  const handler = async route => {
    const request = route.request().postDataJSON();
    if (request.name !== P + name || forwarded) return route.continue();
    forwarded = gate.then(() => {
      if (change) change(request.arguments);
      return route.continue(change ? {postData: JSON.stringify(request)} : {});
    });
    ready();
    return forwarded;
  };
  await s.page.route('**/api/call', handler);
  try { await Promise.all([action(pending), pending]); }
  finally {
    clearTimeout(timer);release();
    // Wait for Chromium to resume the request before removing its handler.
    await forwarded;
    await s.page.unroute('**/api/call', handler);
  }
  await idle(s);
  assert.ok(forwarded, name + ' reached the Host');
}
const CHECKS = {
  'layout, accessible card controls, pictures and descriptions': checked(async s => {
    await s.go('#/recipes');
    const expected = await match(s), p = s.page;
    const layout = await p.evaluate(() => {
      const box = e => { const b = e.getBoundingClientRect();return [b.x, b.y, b.width, b.height].map(Math.round); };
      const page = ['.pw-rsearch-input', '.pw-home-filter>button', '.pw-home-sort>button', '.pw-home-reset',
        '.pw-rhead-bar h3', '.pw-home-random', '.pw-home-view>button'].map(sel => box(document.querySelector(sel)));
      const rows = [...document.querySelectorAll('.pw-rgrid .pw-rcard')].map(e => {
        const title = e.querySelector('strong'), footer = e.querySelector('footer'), pic = e.querySelector('img');
        return {card: box(e), picture: box(pic.parentElement), title: box(title), footer: box(footer),
          text: title.textContent, shown: title.clientHeight >= title.scrollHeight && getComputedStyle(title).textOverflow === 'ellipsis',
          file: pic.getAttribute('src'), complete: pic.complete && pic.naturalWidth > 0,
          legacy: !!e.querySelector('.tag,small'), nested: !!e.querySelector('button button'),
          controls: [...footer.querySelectorAll('button')].map(b => [b.getAttribute('aria-label'), !!b.querySelector('svg')])};
      });
      return {page, rows};
    });
    const [input, add, order, reset, heading, random, more] = layout.page;
    assert.equal(await p.locator(INPUT).getAttribute('placeholder'), 'Search recipes…');
    assert.ok(input[2] >= (s.phone ? 370 : 900) && input[3] === 56);
    assert.equal(input[0], add[0]);assert.equal(input[0] + input[2], reset[0] + reset[2]);
    assert.ok(add[1] > input[1] + input[3] && add[0] + add[2] < order[0] && order[0] + order[2] < reset[0]);
    assert.equal(add[1], order[1]);assert.equal(order[1], reset[1]);
    assert.equal(await p.locator('.pw-rhead-bar h3').innerText(), 'Recipes');
    assert.ok(heading[0] < random[0] && random[0] < more[0] && Math.abs(heading[1] - more[1]) <= 12);
    assert.equal(await p.locator('.pw-home-top svg,.pw-home-heading svg').count(), 7);
    assert.equal(await p.locator('.pw-home-heading').getByRole('button', {name: /new recipe/i}).count(), 0);
    const across = s.phone ? 1 : 3;
    assert.equal(layout.rows.filter(r => r.card[1] === layout.rows[0].card[1]).length, across);
    for (const [i, row] of layout.rows.entries()) {
      const r = expected[i], [x, y, w, h] = row.card;
      assert.equal(row.text, r.title);assert.ok(row.shown && row.complete && !row.legacy && !row.nested, r.title);
      assert.ok(Math.abs(w - (s.phone ? 358 : 301)) <= 1);assert.equal(h, s.phone ? 150 : 325);
      assert.deepEqual(row.picture, [x, y, s.phone ? 125 : w, s.phone ? 150 : 200]);
      assert.ok(row.title[0] >= x + (s.phone ? 125 : 0) && row.title[1] >= y + (s.phone ? 0 : 200));
      assert.ok(row.footer[1] >= row.title[1] + row.title[3] && row.footer[1] + row.footer[3] <= y + h);
      assert.ok(row.file === '/illustrations/no-picture.svg' || !r.variant_of && row.file === '/pictures/' + r.id + '.jpg');
      assert.deepEqual(row.controls, [r.favourite ? 'Remove from favourites' : 'Add to favourites',
        ...[1, 2, 3, 4, 5].map(n => 'Rate ' + n + ' of 5 stars'), 'More actions for ' + r.title].map(name => [name, true]));
    }
    const described = expected.find(r => r.description), item = card(s, described.id);
    const copy = item.locator('.pw-home-description');
    assert.equal(await copy.textContent(), described.description);
    if (!s.phone) {
      await p.mouse.move(5, 5);assert.equal(await copy.isVisible(), false);await item.hover();
      assert.ok(await copy.evaluate(e => getComputedStyle(e).color === 'rgb(255, 255, 255)' &&
        getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)' && e.getBoundingClientRect().height === 200));
    } else {
      assert.equal(await copy.locator('span').evaluate(e => getComputedStyle(e).webkitLineClamp), '2');
    }
    assert.ok(await copy.isVisible());
    return {page: layout.page, first: layout.rows[0].card, across, count: expected.length};
  }),

  'menus, keyboard and view choice on reload and Back': checked(async s => {
    await s.go('#/recipes');
    const p = s.page, button = p.locator(FILTER);
    await s.twice(button);assert.deepEqual(await s.forms(), ['Add Filter']);
    assert.deepEqual(await p.getByRole('menuitem').allInnerTexts(),
      ['Categories', 'Tags', 'Tools', 'Favorites', 'Total Time', 'Free of allergens', 'Diet', 'Keywords']);
    await p.keyboard.press('Escape');await focus(s, FILTER);
    await click(s, '.pw-rsearch-input');await click(s, SORT);
    await p.keyboard.press('ArrowDown');assert.equal(await p.locator(':focus').innerText(), 'Alphabetical');
    // The sort choices cover the view button. Switching directly to the filter menu closes sort.
    assert.equal((await menu(s, FILTER))[0], 'Categories');
    assert.equal(await p.locator(SORT).getAttribute('aria-expanded'), 'false');
    assert.deepEqual(await menu(s, VIEW), ['Toggle View']);
    await click(s, INPUT);assert.equal(await p.getByRole('menu').count(), 0);
    await menu(s, VIEW);await choose(s, 'Toggle View');await idle(s);
    await focus(s, VIEW);
    assert.equal(await hash(s), '#/recipes?view=list');
    const size = () => p.locator(CARD).first().locator('.pw-thumb').evaluate(e => [e.clientWidth, e.clientHeight]);
    const toggled = await size();assert.deepEqual(toggled, s.phone ? [358, 200] : [125, 150]);
    await p.reload();await idle(s);assert.deepEqual(await size(), toggled);
    await p.goBack();await p.waitForSelector('.pw-home-grid:not(.pw-home-list)', WAIT);await idle(s);
    assert.equal(await hash(s), '#/recipes');assert.deepEqual(await size(), s.phone ? [125, 150] : [301, 200]);
    await p.goForward();await p.waitForSelector('.pw-home-grid.pw-home-list', WAIT);await idle(s);
    assert.deepEqual(await size(), toggled);
    await menu(s, VIEW);await choose(s, 'Toggle View');await match(s);
    assert.equal(await hash(s), '#/recipes');
    return {toggled};
  }),

  'all seven orders, directions and paging in the tool order': checked(async s => {
    await s.go('#/recipes');
    const p = s.page;
    assert.deepEqual(await menu(s, SORT), ['Sort Ascending', 'Alphabetical', 'Created', 'Last Made', 'Rating', 'Total Time', 'Updated', 'Random']);
    await choose(s, 'Sort Ascending');await match(s, {order_direction: 'asc'});
    assert.equal(await hash(s), '#/recipes?order=created&dir=asc');
    await sort(s, 'Sort Descending');await match(s);assert.equal(await hash(s), '#/recipes');
    for (const [label, key] of [['Alphabetical', 'name'], ['Created', 'created'], ['Last Made', 'last_made'],
      ['Rating', 'rating'], ['Total Time', 'total_time'], ['Updated', 'updated']]) {
      await sort(s, label);const dir = key === 'name' ? 'asc' : 'desc';
      assert.equal(await p.locator(SORT).getAttribute('aria-label'), label);
      await match(s, {order_by: key, order_direction: dir});
      assert.equal(await hash(s), key === 'created' ? '#/recipes' : '#/recipes?order=' + key + '&dir=' + dir);
    }
    await sort(s, 'Random');
    const firstSeed = s.calls('recipes.search').at(-1).seed;
    await sort(s, 'Random');
    const seed = s.calls('recipes.search').at(-1).seed;
    assert.match(firstSeed, /^[0-9a-f]{16}$/);assert.match(seed, /^[0-9a-f]{16}$/);assert.notEqual(firstSeed, seed);
    await match(s, {order_by: 'random', seed});
    const all = await searchAll(s, {order_by: 'random', seed});
    const more = p.locator('.pw-more-recipes button');
    while (await more.count()) {
      const old = await more.getAttribute('data-next');
      await more.scrollIntoViewIfNeeded();
      await p.waitForFunction(n => document.querySelector('.pw-more-recipes button')?.dataset.next !== n, old, WAIT);
    }
    assert.deepEqual(await cards(s), ids(all));
    const pages = s.calls('recipes.search').filter(a => a.seed === seed);
    assert.ok(pages.length > 1 && pages.every((a, i) => a.offset === i * 32 && a.limit === 32 &&
      a.order_by === 'random' && a.order_direction === 'desc'));
    return {count: all.length, offsets: pages.map(a => a.offset)};
  }),

  'paging, scroll and keyboard focus after a save and a visit': checked(async s => {
    await s.go('#/recipes?order=name&dir=asc');
    const p = s.page, all = await searchAll(s, {order_by: 'name', order_direction: 'asc'});
    assert.deepEqual(await cards(s), ids(all.slice(0, 32)));
    await p.locator('.pw-more-recipes button').scrollIntoViewIfNeeded();
    const pick = all[39], selected = card(s, pick.id), heart = selected.locator('.pw-heart');
    await selected.waitFor(WAIT);await selected.evaluate(e => e.scrollIntoView({block: 'center'}));
    const scroll = () => p.evaluate(() => Math.round(scrollY));
    const y = await scroll();assert.ok(y > 100);
    await heart.focus();await p.keyboard.press('Enter');await idle(s);
    assert.equal((await recipe(s, pick.id)).recipe.favourite, !pick.favourite);
    await focus(s, '[data-record-id="' + pick.id + '"] .pw-heart');
    const saved = await scroll();assert.ok(Math.abs(saved - y) <= 4, [saved, y]);
    await selected.locator('.pw-home-open').focus();await p.keyboard.press('Enter');
    await p.waitForFunction(id => location.hash === '#/recipes/' + id, pick.id, WAIT);
    await p.goBack();await p.waitForSelector('.pw-rgrid', WAIT);await idle(s);
    await focus(s, '[data-record-id="' + pick.id + '"] .pw-home-open');
    const back = await scroll();assert.ok(Math.abs(back - y) <= 4, [back, y]);
    assert.equal(await hash(s), '#/recipes?order=name&dir=asc');
    // The two pages read before the visit come back, in the tool order; the rest stay behind Load more.
    assert.ok(all.length > 64);assert.deepEqual(await cards(s), ids(all.slice(0, 64)));
    return {y, saved, back, title: pick.title};
  }),

  'two-way search, allergen strictness, diet, time, keywords and Reset': checked(async s => {
    await s.go('#/recipes');
    const p = s.page;
    await p.fill(INPUT, 'soup');await match(s, {query: 'soup'});await focus(s, INPUT);
    assert.equal(await p.inputValue(BAR), 'soup');
    if (s.phone) await click(s, '.pw-searchbtn');
    await p.fill(BAR, 'curry');await match(s, {query: 'curry'});
    assert.equal(await p.inputValue(INPUT), 'curry');
    if (s.phone) await p.keyboard.press('Escape');
    await p.fill(INPUT, '');await match(s);
    const allergies = await field(s, 'Free of allergens');
    await click(s, allergies.getByLabel('Tree nut'));await click(s, allergies.getByLabel(/Strict/));await apply(s, allergies);
    const args = {allergen_free: ['tree_nut'], strict: true};
    await match(s, args);assert.match(await p.locator('.pw-chip').first().innerText(), /tree nut \(strict\)/i);
    const diet = await field(s, 'Diet');await click(s, diet.getByLabel('Vegetarian'));await apply(s, diet);
    args.diet = ['vegetarian'];await match(s, args);
    const time = await field(s, 'Total Time'), minutes = time.getByLabel('At most minutes in all');
    const reads = s.calls('recipes.search').length;
    await minutes.fill('-2');await minutes.press('Enter');
    await time.locator('.form-error[data-code=form_check]').waitFor(WAIT);
    assert.equal(await minutes.inputValue(), '-2');assert.equal(s.calls('recipes.search').length, reads);
    await minutes.fill('60');await minutes.press('Enter');await time.waitFor({...WAIT, state: 'detached'});
    args.max_total_minutes = 60;await match(s, args);
    // The real recipes carry two keywords; 'batch' is on the curried squash stew and its chickpea variant.
    const keywords = await field(s, 'Keywords');
    await click(s, keywords.getByLabel('batch', {exact: true}));await apply(s, keywords);
    args.tags = ['batch'];assert.ok((await match(s, args)).length > 0);
    assert.equal(await p.locator('.pw-fchips .pw-chip').count(), 4);
    await removeChip(s, 'tree nut');delete args.allergen_free;delete args.strict;
    await match(s, args);assert.ok(!('strict' in s.calls('recipes.search').at(-1)));
    await sort(s, 'Alphabetical');await p.fill(INPUT, 'soup');
    await match(s, {...args, query: 'soup', order_by: 'name', order_direction: 'asc'});
    await click(s, '.pw-home-reset');await match(s);
    assert.equal(await p.inputValue(INPUT), '');assert.equal(await p.inputValue(BAR), '');
    assert.equal(await p.locator('.pw-fchips').count(), 0);assert.equal(await hash(s), '#/recipes');
    assert.deepEqual(s.calls('recipes.search').at(-1), {limit: 32, offset: 0, ...DEFAULT});
    return {reset: await cards(s).then(x => x.length)};
  }),

  'categories, tags and tools match any or all, with named chips': checked(async s => {
    await s.go('#/recipes');
    const organizers = await s.mcp.call(P + 'organizers.list', {}), results = {};
    for (const [label, key] of [['Categories', 'category_ids'], ['Tags', 'tag_ids'], ['Tools', 'tool_ids']]) {
      const kind = label.toLowerCase(), records = organizers[kind].filter(o => o.recipe_count > 0).slice(0, 2);
      assert.equal(records.length, 2);
      const picker = await field(s, label);
      for (const r of records) await click(s, picker.getByLabel(r.name, {exact: true}));
      await apply(s, picker);
      const any = await match(s, {[key]: ids(records)});
      const chip = s.page.locator('.pw-fchips .pw-chip');
      const shown = await chip.innerText();
      assert.ok(shown.includes('any of') && records.every(r => shown.includes(r.name)));
      const second = await field(s, label);
      assert.equal(await second.locator('input:checked').count(), 2);
      await click(s, second.getByRole('switch'));await apply(s, second);
      const all = await match(s, {[key]: ids(records), ['require_all_' + kind]: true});
      assert.match(await chip.innerText(), /all of/);
      assert.ok(any.length > 0 && any.length >= all.length);
      assert.equal(s.calls('recipes.search').at(-1)['require_all_' + kind], true);
      await removeChip(s, label);await match(s);
      results[label] = [any.length, all.length];
    }
    return results;
  }),

  'heart and stars are immediate, reversible and queued in press order': checked(async s => {
    await s.go('#/recipes');
    const pick = (await search(s)).find(r => !r.favourite && r.my_rating == null);
    const item = card(s, pick.id), heart = item.locator('.pw-heart'), stars = item.locator('button.pw-star');
    const saved = async (favourite, rating) => {
      await idle(s);
      const r = await recipe(s, pick.id);
      assert.deepEqual([r.recipe.favourite, r.recipe.my_rating], [favourite, rating]);
      assert.equal(await heart.getAttribute('aria-pressed'), String(favourite));
      assert.equal(await heart.getAttribute('aria-label'), favourite ? 'Remove from favourites' : 'Add to favourites');
      assert.deepEqual(await stars.evaluateAll(bs => bs.map(b => b.getAttribute('aria-pressed') === 'true')), [1, 2, 3, 4, 5].map(n => n === rating));
      return r.version.revision;
    };
    const before = await saved(false, null);
    await intercept(s, 'recipes.rate', async pending => {
      await click(s, heart);await pending;
      assert.equal(await heart.getAttribute('aria-pressed'), 'true');
      assert.equal(await item.locator('footer').getAttribute('aria-busy'), 'true');
      assert.equal((await s.status()).text, 'Saving…');
      assert.equal((await recipe(s, pick.id)).recipe.favourite, false);
    });
    assert.equal(await saved(true, null), before + 1);
    await click(s, heart);assert.equal(await saved(false, null), before + 2);
    await intercept(s, 'recipes.rate', async pending => {
      await s.twice(heart, 60);await pending;
      assert.equal(await heart.getAttribute('aria-pressed'), 'false');
      assert.equal(await item.locator('footer').getAttribute('aria-busy'), 'true');
      assert.equal(s.calls('recipes.rate').length, 3, 'the second write waits');
    });
    assert.equal(await saved(false, null), before + 4);
    await intercept(s, 'recipes.rate', async pending => {
      await click(s, stars.nth(3));await pending;
      assert.equal(await stars.nth(3).getAttribute('aria-pressed'), 'true');
      const paths = await stars.evaluateAll(bs => bs.map(b => b.querySelector('path').getAttribute('d')));
      assert.ok(paths.slice(0, 4).every(d => d === paths[0]) && paths[4] !== paths[0]);
      assert.equal((await recipe(s, pick.id)).recipe.my_rating, null);
    });
    assert.equal(await saved(false, 4), before + 5);
    await click(s, stars.nth(3));assert.equal(await saved(false, null), before + 6);
    await intercept(s, 'recipes.rate', async pending => {
      await click(s, stars.first());await pending;await click(s, heart);await click(s, stars.last());
      assert.equal(await stars.last().getAttribute('aria-pressed'), 'true');
    });
    assert.equal(await saved(true, 5), before + 9);
    const presses = s.calls('recipes.rate').map(a => 'rating' in a ? a.rating : a.favourite);
    assert.deepEqual(presses, [true, false, true, false, 4, null, 1, true, 5]);
    assert.equal((await s.status()).error, false);
    return {title: pick.title, presses};
  }),

  'household averages, stale ratings and a refusal ahead of a saved press': checked(async s => {
    await s.go('#/recipes');
    const rows = await search(s);
    // In the real household the only half-star average without a rating of mine (Quick and Easy Pizza)
    // is on a later page: load pages until its card is shown.
    const average = (await searchAll(s)).find(r => r.my_rating == null && r.rating % 1 === 0.5);
    const more = s.page.locator('.pw-more-recipes button');
    while (!await card(s, average.id).count()) {
      const old = await more.getAttribute('data-next');await more.scrollIntoViewIfNeeded();
      await s.page.waitForFunction(n => document.querySelector('.pw-more-recipes button')?.dataset.next !== n, old, WAIT);
    }
    await idle(s);
    const averageStars = card(s, average.id).locator('.pw-stars');
    assert.ok(await averageStars.evaluate(e => e.classList.contains('pw-home-average')));
    assert.equal(new Set(await averageStars.locator('path').evaluateAll(es => es.map(e => e.getAttribute('d')))).size, 2);
    const pick = rows.find(r => !r.favourite && r.my_rating == null && r.rating == null), item = card(s, pick.id);
    const stars = item.locator('button.pw-star'), heart = item.locator('.pw-heart');
    await submitted(s, 'recipes.rate', {id: pick.id, rating: 2});
    await intercept(s, 'recipes.rate', async pending => {
      await click(s, stars.nth(3));await pending;await click(s, heart);
    });
    const status = await s.status(), now = await recipe(s, pick.id);
    assert.equal(status.error, true);assert.match(status.text, /changed to 2 stars elsewhere.*nothing was saved/);
    assert.deepEqual([now.recipe.my_rating, now.recipe.favourite], [2, true]);
    assert.equal(await stars.nth(1).getAttribute('aria-pressed'), 'true');
    await submitted(s, 'recipes.rate', {id: pick.id, favourite: false});
    await click(s, heart);await idle(s);
    assert.match((await s.status()).text, /removed from your favourites elsewhere/);
    assert.equal(await heart.getAttribute('aria-pressed'), 'true', 'refused optimistic toggle restored');
    assert.equal((await recipe(s, pick.id)).recipe.favourite, false);
    await refresh(s);
    // A different field on the same record changing does not block the stale retry.
    await submitted(s, 'recipes.rate', {id: pick.id, favourite: true});
    await click(s, stars.nth(2));await idle(s);
    const last = await recipe(s, pick.id);
    assert.deepEqual([last.recipe.my_rating, last.recipe.favourite], [3, true]);
    assert.equal((await s.status()).error, false);
    return {average: average.rating, refusal: status.text, committed: last.recipe.my_rating};
  }),

  'refused writes revert, a refused read keeps order and a refused form keeps input': checked(async s => {
    await s.go('#/recipes');
    const pick = (await search(s)).find(r => !r.favourite && r.my_rating == null), item = card(s, pick.id);
    const before = await recipe(s, pick.id);
    await intercept(s, 'recipes.rate', async pending => {
      await click(s, item.locator('.pw-heart'));await pending;
    }, args => { args.favourite = false; });
    assert.equal(await item.locator('.pw-heart').getAttribute('aria-pressed'), 'false');
    assert.match((await s.status()).text, /is not one of your favourites/);
    await intercept(s, 'recipes.rate', async pending => {
      await click(s, item.locator('.pw-star').first());await pending;
    }, args => { args.id = 'missing'; });
    assert.equal(await item.locator('.pw-star[aria-pressed=true]').count(), 0);
    const notFound = await s.status();assert.ok(notFound.error && notFound.text.length > 4);
    assert.deepEqual((await recipe(s, pick.id)).version, before.version);
    await sort(s, 'Alphabetical');
    const order = await cards(s);
    const wrongSeed = a => { a.seed = 'invalid-with-this-order'; };
    await intercept(s, 'recipes.search', async pending => {
      await menu(s, SORT);await choose(s, 'Updated');await pending;
      assert.equal(await s.page.locator('.pw-home-grid').getAttribute('aria-busy'), 'true');
    }, wrongSeed);
    assert.equal(await hash(s), '#/recipes?order=name&dir=asc');
    assert.equal(await s.page.locator(SORT).getAttribute('aria-label'), 'Alphabetical');
    assert.deepEqual(await cards(s), order);assert.match((await s.status()).text, /seed only applies to the random order/);
    const d = await field(s, 'Total Time'), minutes = d.locator('input');
    await minutes.fill('25');
    await intercept(s, 'recipes.search', async pending => {
      await minutes.press('Enter');await pending;
      assert.equal(await d.getAttribute('aria-busy'), 'true');
      assert.equal(await d.locator('[type=submit]').innerText(), 'Applying…');
    }, wrongSeed);
    assert.equal(await d.locator('.form-error').getAttribute('data-code'), 'invalid_arguments');
    assert.equal(await minutes.inputValue(), '25');assert.deepEqual(await cards(s), order);
    await apply(s, d);await match(s, {max_total_minutes: 25, order_by: 'name', order_direction: 'asc'});
    return {notFound, kept: 25};
  }),

  'Favorite Recipes opens directly, survives reload and empties on the last removal': checked(async s => {
    await s.go('#/recipes');
    const p = s.page, owner = (await s.mcp.call(P + 'household.get', {})).members.find(m => m.account_holder);
    const args = {favourites_of: owner.person_id};
    await menu(s, FILTER);await choose(s, 'Favorites');
    const expected = await match(s, args);
    assert.ok(expected.length > 0 && expected.every(r => r.favourite));
    assert.equal(await hash(s), '#/recipes?favourites=1');
    assert.equal(await p.locator('.pw-rhead-bar h3').innerText(), 'Favorite Recipes');
    assert.equal(await p.locator('.pw-fchips .pw-chip').innerText(), 'Favorites is one of ' + owner.display_name);
    await p.reload();await match(s, args);
    await removeChip(s, 'Favorites');await match(s);assert.equal(await hash(s), '#/recipes');
    await s.go('#/recipes?favourites=1');await match(s, args);
    for (const r of expected) {
      await click(s, card(s, r.id).locator('.pw-heart'));await match(s, args);
      assert.equal((await recipe(s, r.id)).recipe.favourite, false);
    }
    assert.equal(await p.locator('#records .empty p').innerText(), 'No favourites yet: press the heart on a recipe.');
    await removeChip(s, 'Favorites');await match(s);
    return {holder: owner.display_name, removed: expected.length};
  }),

  'Random makes one filtered pick per action and reports no match': checked(async s => {
    await s.go('#/recipes');
    const p = s.page;
    const tags = await field(s, 'Tags');
    const tag = (await s.mcp.call(P + 'organizers.list', {kind: 'tag'})).tags.find(r => r.recipe_count > 0);
    await click(s, tags.getByLabel(tag.name, {exact: true}));await apply(s, tags);
    const rows = await match(s, {tag_ids: [tag.id]});
    const query = rows[0].title.split(' ')[0], args = {query, tag_ids: [tag.id]};
    await p.fill(INPUT, query);await match(s, args);
    await sort(s, 'Total Time');
    const random = p.locator('.pw-home-random');
    await intercept(s, 'recipes.random', async pending => {
      await s.twice(random, 70);await pending;
      assert.ok(await random.isDisabled());assert.equal(s.calls('recipes.random').length, 1);
    });
    await p.waitForFunction(() => /^#\/recipes\/[^?]+$/.test(location.hash), null, WAIT);
    const seed = await p.locator('body').getAttribute('data-pw-seed');assert.match(seed, /^[0-9a-f]{16}$/);
    assert.deepEqual(s.calls('recipes.random'), [{...args, seed}]);
    const picked = (await s.mcp.call(P + 'recipes.random', {...args, seed})).recipe;
    assert.equal(await hash(s), '#/recipes/' + picked.id);
    assert.equal(await p.locator('.pw-recipe h2').first().innerText(), picked.title);
    await p.goBack();await p.waitForSelector(CARD, WAIT);await idle(s);
    assert.equal(await p.inputValue(INPUT), query);assert.ok((await p.locator('.pw-fchips').innerText()).includes(tag.name));
    assert.equal(await hash(s), '#/recipes?order=total_time&dir=desc');
    await click(s, '.pw-home-reset');await idle(s);
    const time = await field(s, 'Total Time');await time.locator('input').fill('0');await apply(s, time);
    assert.equal((await match(s, {max_total_minutes: 0})).length, 0);
    await click(s, random);await p.waitForSelector('#status[data-error=true]', WAIT);
    const noMatch = await s.status();
    assert.deepEqual(noMatch, {error: true, text: 'No recipe matches the search and filters.'});
    const other = await p.locator('body').getAttribute('data-pw-seed');assert.notEqual(seed, other);
    assert.deepEqual(s.calls('recipes.random').at(-1), {max_total_minutes: 0, seed: other});
    assert.equal((await s.mcp.call(P + 'recipes.random', {max_total_minutes: 0, seed: other})).status, 'no_match');
    assert.ok(await random.isEnabled());assert.equal(await hash(s), '#/recipes');
    return {picked: picked.title, noMatch};
  }),

  'card actions plan the chosen dish in one dialog': checked(async s => {
    await s.go('#/recipes');
    const p = s.page, pick = (await search(s))[0];
    const opener = card(s, pick.id).locator('.pw-home-actions>button');
    assert.deepEqual(await menu(s, opener), ['Plan this', 'Add to List']);
    await p.keyboard.press('Escape');await focus(s, '.pw-home-actions>button');
    await menu(s, opener);await choose(s, 'Plan this');
    const d = p.locator('dialog[open][data-operation="' + P + 'plan.slot.set"]');
    await d.waitFor(WAIT);assert.equal((await s.forms()).length, 1);
    assert.ok((await d.locator('.pw-chosen').first().innerText()).includes(pick.title));
    const date = '2026-11-12', day = {start: date, end: date};
    const slots = (await s.mcp.call(P + 'plan.get', day)).slots;
    const meal = ['snack', 'breakfast', 'lunch', 'dinner'].find(m => !slots.some(slot => slot.meal === m));
    assert.ok(meal);
    await d.locator('input[type=date]').fill(date);
    await d.locator('label:has-text("Meal") select').first().selectOption(meal);
    await apply(s, d);
    const slot = (await s.mcp.call(P + 'plan.get', day)).slots.find(row => row.meal === meal);
    assert.equal(slot.state, 'planned');assert.deepEqual(slot.dishes.map(dish => dish.recipe_id), [pick.id]);
    assert.equal(s.calls('plan.slot.set').length, 1);
    return {dish: pick.title, meal};
  }),

  'Add to List chooses a list, checks lines and saves the selected amounts once': checked(async s => {
    const made = await submitted(s, 'shopping.lists.set', {name: 'Weekend groceries'});
    const overview = (await s.mcp.call(P + 'shopping.lists.get', {})).lists;
    assert.ok(overview.some(l => l.id === made.id));
    await s.go('#/recipes');
    const pick = (await search(s))[0], r = (await recipe(s, pick.id)).recipe;
    await menu(s, card(s, pick.id).locator('.pw-home-actions>button'));await choose(s, 'Add to List');
    const d = s.page.getByRole('dialog', {name: 'Add to List', exact: true});await d.waitFor(WAIT);
    assert.equal((await s.forms()).length, 1);
    assert.deepEqual(await d.locator('select option').allInnerTexts(), overview.map(l => l.name));
    assert.equal(await d.locator('select').inputValue(), overview.find(l => l.main).id);
    await d.locator('select').selectOption({label: 'Weekend groceries'});
    const boxes = d.locator('input[type=checkbox]');
    assert.equal(await boxes.count(), r.lines.length);
    assert.equal(await d.locator('input:checked').count(), r.lines.length);
    for (let i = 2; i < r.lines.length; i++) await click(s, boxes.nth(i));
    const submit = d.locator('button[type=submit]');await submit.scrollIntoViewIfNeeded();
    await intercept(s, 'shopping.item.set', async pending => {
      await s.twice(submit);await pending;
      assert.equal(await d.getAttribute('aria-busy'), 'true');assert.match(await submit.innerText(), /Saving/);
    });
    await d.waitFor({...WAIT, state: 'detached'});await idle(s);
    const list = (await s.mcp.call(P + 'shopping.lists.get', {id: made.id})).list;
    assert.deepEqual(list.lines.map(l => [l.ingredient_id, l.quantity, l.unit]),
      r.lines.slice(0, 2).map(l => [l.ingredient_id, l.as_written.quantity, l.as_written.unit]));
    const main = (await s.mcp.call(P + 'shopping.lists.get', {})).lists.find(l => l.main);
    assert.equal(main.line_count, overview.find(l => l.main).line_count);
    assert.equal(s.calls('shopping.item.set').length, 2);
    await focus(s, '.pw-home-actions>button');
    return {title: r.title, list: list.name, lines: list.line_count};
  }),

  'archive cards keep ratings and Restore changes only the chosen recipe': checked(async s => {
    await s.go('#/archived');
    const p = s.page;
    const archived = async () => (await search(s, {include_archived: true, limit: 100})).filter(r => r.state === 'archived');
    const rows = await archived();assert.ok(rows.length > 0);
    assert.deepEqual(await cards(s), ids(rows));
    const pick = rows[0], item = card(s, pick.id), star = pick.my_rating === 3 ? 4 : 3;
    await click(s, item.locator('.pw-star').nth(star - 1));await idle(s);
    assert.equal((await recipe(s, pick.id)).recipe.my_rating, star);
    await click(s, item.locator('.pw-heart'));await idle(s);
    assert.equal((await recipe(s, pick.id)).recipe.favourite, !pick.favourite);
    const opener = item.locator('.pw-home-actions>button');
    assert.deepEqual(await menu(s, opener), ['Restore']);await choose(s, 'Restore');
    const d = p.getByRole('dialog', {name: 'Restore ' + pick.title + '?', exact: true});await d.waitFor(WAIT);
    await click(s, d.getByRole('button', {name: 'Cancel'}));await focus(s, '.pw-home-actions>button');
    assert.equal((await recipe(s, pick.id)).recipe.state, 'archived');
    await menu(s, opener);await choose(s, 'Restore');await apply(s, d);
    const saved = (await recipe(s, pick.id)).recipe;
    assert.deepEqual([saved.state, saved.my_rating, saved.favourite], ['active', star, !pick.favourite]);
    assert.deepEqual(await cards(s), ids(await archived()));assert.equal(await item.count(), 0);
    return {restored: pick.title, left: await p.locator(CARD).count()};
  }),

  'leaving while a picker, card dialog or Random is loading wins': checked(async s => {
    await s.go('#/recipes');
    const p = s.page, pick = (await search(s))[0];
    const cases = [
      ['organizers.list', async () => { await menu(s, FILTER);await choose(s, 'Categories'); }],
      ['recipes.get', async () => { await menu(s, card(s, pick.id).locator('.pw-home-actions>button'));await choose(s, 'Add to List'); }],
      ['recipes.random', () => click(s, '.pw-home-random')]
    ];
    for (const [name, open] of cases) {
      await p.waitForLoadState('networkidle');
      await intercept(s, name, async pending => {
        await open();await pending;
        await p.evaluate(() => { location.hash = '#/pantry'; });
        await p.waitForSelector('.pw-dtable', WAIT);
      });
      await p.waitForLoadState('networkidle');
      assert.equal(await hash(s), '#/pantry');assert.deepEqual(await s.forms(), []);
      assert.equal(await p.locator('.pw-recipe:visible').count(), 0);
      await s.nav('Recipes');await p.waitForSelector(CARD, WAIT);
    }
    return {reads: cases.map(([name]) => name)};
  }),

  'scenario policy offers static stars and read-only search options': checked(async s => {
    // The shared runner exposes the Agent, not its Infra client. Connect to the same fresh run using
    // the paths passed to the Agent process, then change the profile through the real Infra interface.
    const flags = s.mcp.child.spawnargs, option = name => flags[flags.indexOf(name) + 1];
    const admin = new Client('platewright', 'infra', option('--run'), option('--state-dir'), 'p1-policy', {registry: option('--registry')});
    try {
      await admin.initialize();
      const {version} = await admin.call('env.snapshot', {});
      assert.equal((await admin.call('env.reset', {expected_version: version, profile: 'scenario'})).status, 'ready');
    } finally { await admin.close(); }
    await s.go('#/recipes');
    const p = s.page, rows = await match(s);
    const ratings = await p.locator(CARD + ' footer [role=img].pw-stars').evaluateAll(es => es.map(e => [e.getAttribute('aria-label'), e.querySelectorAll('svg').length]));
    assert.deepEqual(ratings, rows.map(r => {
      const v = r.my_rating ?? r.rating;
      return [(r.my_rating == null ? 'Household rating' : 'Your rating') + ': ' +
        (v == null ? 'not rated' : Math.round(v * 2) / 2 + ' of 5'), 5];
    }));
    assert.equal(await p.locator('.pw-create,.pw-rcard footer button').count(), 0);
    assert.ok(await p.locator('.pw-home-random').isEnabled());
    await sort(s, 'Rating');await match(s, {order_by: 'rating'});
    await s.go('#/archived');await p.waitForSelector(CARD, WAIT);
    assert.equal(await p.locator('.pw-rcard footer button').count(), 0);
    assert.equal(s.calls('recipes.rate').length, 0);
    return {staticGroups: ratings.length};
  }),

  'partial Add to List failure keeps only refused ingredients for retry': checked(async s => {
    await s.go('#/recipes');
    const p = s.page, pick = (await search(s))[0], {lines} = (await recipe(s, pick.id)).recipe;
    const main = async () => (await s.mcp.call(P + 'shopping.get', {})).list.lines;
    const original = new Set(ids(await main()));
    const added = async () => (await main()).filter(l => !original.has(l.id));
    const expected = l => [l.ingredient_id, l.as_written.quantity, l.as_written.unit];
    const values = l => [l.ingredient_id, l.quantity, l.unit];
    await menu(s, card(s, pick.id).locator('.pw-home-actions>button'));await choose(s, 'Add to List');
    const d = p.getByRole('dialog', {name: 'Add to List', exact: true});await d.waitFor(WAIT);
    const checkboxes = d.locator('input[type=checkbox]'), submit = d.locator('button[type=submit]');
    for (let i = 0; i < lines.length; i++) await click(s, checkboxes.nth(i));
    await click(s, submit);
    await d.locator('.form-error[data-code="form_check"]').waitFor(WAIT);
    assert.equal(s.calls('shopping.item.set').length, 0);
    await click(s, checkboxes.first());await click(s, checkboxes.nth(1));
    await intercept(s, 'shopping.item.set', async pending => {
      await click(s, submit);await pending;
    }, args => { args.list_id = 'missing'; });
    const error = d.locator('.form-error[data-code=not_found]');await error.waitFor(WAIT);
    const status = await s.status();
    assert.ok(status.error && status.text.includes('1 of 2 added') && status.text.includes(lines[0].name));
    assert.equal(await error.innerText(), status.text);
    assert.equal(await d.locator('input:checked').count(), 1);assert.ok(await checkboxes.first().isChecked());
    assert.deepEqual((await added()).map(values), [expected(lines[1])]);
    await checkPage(s);await apply(s, d);
    const both = await added();
    assert.deepEqual(both.map(values).sort(), lines.slice(0, 2).map(expected).sort());
    assert.ok(both.every(l => l.kind === 'manual'));
    assert.deepEqual(s.calls('shopping.item.set').map(a => a.ingredient_id), [0, 1, 0].map(i => lines[i].ingredient_id));
    assert.equal((await s.status()).error, false);
    return {retried: lines[0].name, added: both.length};
  }),

  'archived recipe restored elsewhere leaves the confirmation open with the change': checked(async s => {
    await s.go('#/archived');
    const pick = (await search(s, {include_archived: true, limit: 100})).find(r => r.state === 'archived');
    await menu(s, card(s, pick.id).locator('.pw-home-actions>button'));await choose(s, 'Restore');
    const d = s.page.getByRole('dialog', {name: 'Restore ' + pick.title + '?', exact: true});await d.waitFor(WAIT);
    await submitted(s, 'recipes.update', {id: pick.id, patch: {archived: false}});
    const other = await recipe(s, pick.id);assert.equal(other.recipe.state, 'active');
    await click(s, d.locator('button[type=submit]'));
    const error = d.locator('.form-error[data-code=stale_version]');await error.waitFor(WAIT);
    const message = await error.innerText();
    assert.ok(message.includes(pick.title) && /was restored elsewhere.*nothing was saved/.test(message));
    assert.deepEqual((await recipe(s, pick.id)).version, other.version);
    await checkPage(s);await click(s, d.getByText('Cancel', {exact: true}));await refresh(s);
    assert.equal(await card(s, pick.id).count(), 0);
    return {message};
  }),

  'keyword limits keep all selections, and Clear search keeps the filter': checked(async s => {
    // The real recipes carry only two keywords. Give one recipe ten more through the real tool so the
    // dialog offers more than the limit of ten.
    await submitted(s, 'recipes.update', {id: 'rec-quick-chili', patch: {tags: ['weeknight', 'one pot', 'make ahead',
      'spicy', 'family', 'budget', 'game day', 'leftovers', 'high fibre', 'winter']}});
    await s.go('#/recipes');
    const p = s.page, d = await field(s, 'Keywords'), boxes = d.locator('input[type=checkbox]');
    const before = s.calls('recipes.search').length;
    for (let i = 0; i < 11; i++) await click(s, boxes.nth(i));
    await click(s, d.locator('button[type=submit]'));
    const message = d.locator('.form-error[data-code=form_check]');
    assert.equal(await message.innerText(), 'Choose at most 10 keywords.');
    assert.equal(await d.locator('input:checked').count(), 11);assert.equal(s.calls('recipes.search').length, before);
    for (let i = 10; i > 0; i--) await click(s, boxes.nth(i));
    const tag = await boxes.first().inputValue();
    await apply(s, d);await match(s, {tags: [tag]});
    await p.fill(INPUT, 'Unlisted recipe with no matches');await idle(s);
    assert.equal(await p.locator(CARD).count(), 0);
    assert.ok((await p.locator('#records .empty p').innerText()).includes('Unlisted recipe with no matches'));
    await click(s, p.getByRole('button', {name: 'Clear search', exact: true}));
    await match(s, {tags: [tag]});await focus(s, INPUT);
    assert.equal(await p.inputValue(INPUT), '');assert.equal(await p.inputValue(BAR), '');
    assert.equal(await p.locator('.pw-fchips .pw-chip').count(), 1);
    return {keyword: tag};
  }),

  'a second tap on a dismissed menu item cannot activate the control beneath it': checked(async s => {
    await s.go('#/recipes');
    const p = s.page, pick = (await search(s))[0];
    const twiceItem = async label => {
      await s.twice(p.getByRole('menuitem', {name: label, exact: true}), 70);
      await p.evaluate(() => new Promise(requestAnimationFrame));
    };
    await menu(s, card(s, pick.id).locator('.pw-home-actions>button'));
    const start = s.calls('recipes.get').length;
    await intercept(s, 'recipes.get', async pending => {
      await twiceItem('Add to List');await pending;
      assert.equal(s.calls('recipes.get').length, start + 1);
    });
    const d = p.getByRole('dialog', {name: 'Add to List', exact: true});await d.waitFor(WAIT);
    assert.equal(await hash(s), '#/recipes');assert.equal((await s.forms()).length, 1);
    await click(s, d.getByText('Cancel', {exact: true}));await focus(s, '.pw-home-actions>button');
    for (const [which, label] of [[VIEW, 'Toggle View'], [SORT, 'Alphabetical']]) {
      await menu(s, which);
      const gets = s.calls('recipes.get').length;
      await intercept(s, 'recipes.search', async pending => {
        await twiceItem(label);await pending;
        assert.equal(s.calls('recipes.get').length, gets);
        assert.equal(s.calls('recipes.random').length, 0);
      });
      assert.equal(await p.locator('.pw-home-grid.pw-home-list:visible').count(), 1);
    }
    await match(s, {order_by: 'name', order_direction: 'asc'});
    assert.equal(await hash(s), '#/recipes?order=name&dir=asc&view=list');
    return {checked: ['Add to List', 'Toggle View', 'Alphabetical']};
  }),

  'opening another recipe during a heart save keeps the newer address': checked(async s => {
    await s.go('#/recipes');
    const p = s.page, [changed, opened] = await search(s);
    const address = '#/recipes/' + opened.id;
    await intercept(s, 'recipes.rate', async pending => {
      await click(s, card(s, changed.id).locator('.pw-heart'));await pending;
      await click(s, card(s, opened.id).locator('.pw-home-open'));
      await p.waitForFunction(url => location.hash === url, address, WAIT);
      assert.equal(await p.locator('.pw-recipe h2').first().innerText(), opened.title);
    });
    await p.waitForLoadState('networkidle');await idle(s);
    assert.equal((await recipe(s, changed.id)).recipe.favourite, !changed.favourite);
    assert.equal(await hash(s), address);
    assert.equal(await p.locator('.pw-recipe h2').first().innerText(), opened.title);
    await p.goBack();await p.waitForSelector(CARD, WAIT);await idle(s);
    assert.equal(await hash(s), '#/recipes');
    await focus(s, '[data-record-id="' + opened.id + '"] .pw-home-open');
    assert.equal(await card(s, changed.id).locator('.pw-heart').getAttribute('aria-pressed'), String(!changed.favourite));
    return {saved: changed.title, opened: opened.title};
  }),
};

module.exports = {CHECKS};
