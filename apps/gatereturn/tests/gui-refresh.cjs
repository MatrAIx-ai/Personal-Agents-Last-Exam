'use strict';

// The automatic refresh of the traveler pages, and the History of a report at every width, in a real browser on the
// public Web Host. A refresh must show what changed in GateReturn and leave alone what the traveler is in the middle of:
// the track box, the cursor and selection, open and closed answers, the focus, forms and dialogs.
// Every change is made over a separate local Agent or Infra MCP connection to the same run, and every check first waits
// until the page itself shows that change (the count of notices in the header, compared with notices.list), so nothing
// passes because no refresh happened. Each test has its own fresh sandbox run.
// Usage: node --test apps/gatereturn/tests/gui-refresh.cjs    (Playwright with Chromium; see evidence/README.md)

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {after, before, describe, it} = require('node:test');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(repo, 'runtime');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {scenarios} = require('../fixtures/scenarios.json');

const registry = path.join(appRoot, 'registry.json');
const headphones = scenarios['headphones-shipping'];
const umbrella = scenarios['umbrella-owner'];
const PAST = ['GR-250627-2199', 'GR-260422-5437', 'GR-260514-1089'];   // collected, delivered, withdrawn (default seed)

let browser;
let runs = 0;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

// On Windows the shared runtime now and then cannot take its lock at the moment another process releases it (mkdir answers
// EPERM), or waits for it too long on a busy computer. It has committed nothing then, so the same request is sent again.
// The runtime names the reason on stderr; any other error is a failure of the test.
const LOCKED = /mkdir '[^']*\.lock'|App is locked; retry later\. No write was committed\./;
function patient(client) {
  const request = client.request.bind(client);
  client.request = async (method, params) => {
    for (let attempt = 1; ; attempt++) {
      const logged = client.errors.length;
      const answer = await request(method, params);
      if (!answer.error || attempt === 5) return answer;
      await new Promise(resolve => setTimeout(resolve, 50));
      if (!LOCKED.test(client.errors.slice(logged))) return answer;
    }
  };
  return client;
}

// One fresh run: Host, browser page, Agent and Infra connections. The page must log no error in any test. The tests
// spend their time waiting for the four-second refresh, so they run side by side.
const checks = [];
const group = (title, define) => { const from = checks.length; define(); for (const row of checks.slice(from)) row.name = title + ': ' + row.name; };
function check(name, body) {
  checks.push({name, run: async () => {
    const run = 'gui-refresh-' + (++runs);
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gatereturn-refresh-'));
    const host = await start({app: 'gatereturn', registry, run, stateDir, profile: 'sandbox'});
    patient(host.client);
    const agent = patient(new Client('gatereturn', 'agent', run, stateDir, run + '-agent', {registry}));
    const infra = patient(new Client('gatereturn', 'infra', run, stateDir, run + '-infra', {registry}));
    const context = await browser.newContext({viewport: {width: 1280, height: 900}, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
    const errors = [];
    try {
      await agent.initialize();
      await infra.initialize();
      const s = session({host, agent, infra, context, errors});
      s.page = await s.tab(host.accessUrl);
      await body(s);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
      // The Host may still be answering a request of the closed page: let it finish before its MCP process ends.
      for (let idle = 0; idle < 3; idle = host.client.pending.size ? 0 : idle + 1) await new Promise(resolve => setTimeout(resolve, 50));
      await agent.close().catch(() => {});
      await infra.close().catch(() => {});
      await host.close().catch(() => {});
      fs.rmSync(stateDir, {recursive: true, force: true});
    }
  }});
}

function session(s) {
  let n = 0;
  s.read = (name, args = {}) => s.agent.call('gatereturn.' + name, args);
  s.confirm = async (kind, args) => {
    const {version} = await s.read('desks.list');
    const preview = await s.read(kind + '.preview', {...args, expected_version: version, request_id: 'preview-' + (++n)});
    assert.equal(preview.status, 'committed', JSON.stringify(preview));
    const done = await s.read(kind + '.confirm', {preview_id: preview.preview_id, expected_version: preview.version, request_id: 'confirm-' + n});
    assert.equal(done.status, 'committed', JSON.stringify(done));
    return done;
  };
  // Files a report over MCP: one more report and one more notice.
  s.file = async (name = 'Black headphones ' + (n + 1), more = {}) => (await s.confirm('reports', {action: 'file', category: 'headphones', location: headphones.location,
    loss_window: headphones.loss_window, description: 'Black headphones in a gray case.', item: {name, color: 'Black'}, preferred_return: 'pickup', ...more})).report;
  s.event = async row => {
    const {version} = await s.infra.call('env.snapshot', {});
    const result = await s.infra.call('env.apply_event', {expected_version: version, event: {event_id: row.event_id, at: row.at, operation: row.operation, payload: row.payload}});
    assert.equal(result.status, 'committed', JSON.stringify(result));
  };
  s.ready = async (page = s.page) => { await page.waitForFunction(() => document.getElementById('app')?.getAttribute('aria-busy') === 'false'); };
  s.tab = async url => {
    const page = await s.context.newPage();
    page.on('console', message => { if (['error', 'warning'].includes(message.type()) && !s.expectErrors) s.errors.push(message.text()); });
    page.on('pageerror', error => s.errors.push(error.message));
    page.on('response', async response => { if (response.status() >= 400 && !s.expectErrors) s.errors.push(response.status() + ' ' + response.url() + ' ' + await response.text().catch(() => '')); });
    await page.goto(url);
    await s.ready(page);
    return page;
  };
  s.go = async (route, page = s.page) => { await page.goto(s.host.url + route); await s.ready(page); };
  // The page has read GateReturn again: its header shows as many notices as notices.list has now.
  s.updated = async (page = s.page) => {
    const {total} = await s.read('notices.list', {limit: 1});
    await page.waitForFunction(count => document.querySelector('.utility .count')?.textContent === String(count) && document.getElementById('app').getAttribute('aria-busy') === 'false', total, {timeout: 20000})
      .catch(async error => { throw new Error('The page did not show ' + total + ' notices: ' + JSON.stringify([await page.evaluate(() => [document.querySelector('.utility .count')?.textContent, document.getElementById('app').getAttribute('aria-busy'), document.visibilityState]), s.errors]), {cause: error}); });
    return total;
  };
  s.shown = (page = s.page) => page.evaluate(() => Number(document.querySelector('.utility .count').textContent));
  // A change over MCP and the refresh that shows it. Marks <main> first, to prove that the page was really drawn again.
  s.change = async (make = () => s.file(), page = s.page) => {
    const shown = await s.shown(page);
    await page.evaluate(() => { document.querySelector('#main').dataset.before = 'yes'; });
    await make();
    const total = await s.updated(page);
    assert.ok(total > shown, 'the change adds a notice');
    assert.equal(await page.evaluate(() => document.querySelector('#main').dataset.before || null), null, 'the page was not drawn again');
    return total;
  };
  s.box = (page = s.page) => page.getByRole('searchbox', {name: 'Track a report by reference'});
  s.track = (page = s.page) => page.evaluate(() => { const box = document.querySelector('.track input');
    return {value: box.value, focused: document.activeElement === box, selection: [box.selectionStart, box.selectionEnd, box.selectionDirection]}; });
  s.answers = (page = s.page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('details[id]')].map(item => [item.id, item.open && item.querySelector('.faq-a, p').getBoundingClientRect().height > 0])));
  s.open = async (page = s.page) => Object.entries(await s.answers(page)).filter(([, open]) => open).map(([id]) => id);
  s.question = (id, page = s.page) => page.locator('#' + id + ' > summary');
  // Slows every answer of the Host down, so a test can act while a refresh is on its way.
  s.slow = (ms, page = s.page) => page.route('**/api/call', async route => { await new Promise(resolve => setTimeout(resolve, ms)); await route.continue(); });
  s.busy = (page = s.page) => page.waitForFunction(() => document.getElementById('app').getAttribute('aria-busy') === 'true', null, {timeout: 15000, polling: 10});
  // Only the window's focus event can refresh this page: the four-second timer is off.
  s.withoutTimer = async route => {
    const page = await s.context.newPage();
    await page.addInitScript(() => { const real = window.setInterval; window.setInterval = (fn, ms, ...rest) => ms === 4000 ? 0 : real(fn, ms, ...rest); });
    page.on('pageerror', error => s.errors.push(error.message));
    await s.go(route, page);
    return page;
  };
  s.refocus = page => page.evaluate(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')); });
  return s;
}

// What there must be exactly one of after any number of refreshes.
const landmarks = page => page.evaluate(() => ['.skip', '.site-header', '.site-nav', '.track', '#main', '.site-footer'].map(name => document.querySelectorAll(name).length));

group('History', () => {
  // The geometry of every entry as the browser laid it out.
  const measure = page => page.evaluate(() => {
    const list = document.querySelector('.timeline');
    const box = node => { const {left, right, top, bottom, width, height} = node.getBoundingClientRect(); return {left, right, top, bottom, width, height}; };
    const card = box(list.closest('.card'));
    const inner = box(list);
    return {page: document.documentElement.scrollWidth, card, inner, clipped: list.scrollWidth > list.clientWidth || getComputedStyle(list).overflow !== 'visible',
      rows: [...list.children].map(row => { const [date, title, text] = ['time', 'strong', 'p'].map(name => row.querySelector(name));
        const lines = document.createRange(); lines.selectNodeContents(text);
        return {date: box(date), body: box(date.nextElementSibling), title: title.innerText, text: text.innerText, at: date.getAttribute('datetime'), size: parseFloat(getComputedStyle(text).fontSize),
          lines: new Set([...lines.getClientRects()].map(rect => Math.round(rect.top))).size, right: Math.max(...[...lines.getClientRects()].map(rect => rect.right)), row: box(row)}; })};
  });
  const widths = [320, 360, 375, 390, 414, 480, 481, 584, 586, 600, 768, 900, 901, 969, 972, 1024, 1280, 1440];

  async function everyWidth(s, reference) {
    await s.go('/reports/' + reference);
    const {notices} = await s.read('notices.list', {report_id: reference, order: 'newest', limit: 100});
    const texts = {};
    for (const width of widths) {
      await s.page.setViewportSize({width, height: 844});
      const seen = await measure(s.page);
      const where = reference + ' at ' + width + ' px';
      // Same entries in the same order at every width, whole.
      assert.deepEqual(seen.rows.map(row => [row.at, row.title, row.text]), notices.map(row => [row.at, row.title, row.text]), where);
      assert.ok(seen.page <= width, where + ' scrolls sideways: ' + seen.page);
      assert.equal(seen.clipped, false, where);
      const above = seen.rows[0].date.bottom <= seen.rows[0].body.top;
      for (const [index, row] of seen.rows.entries()) {
        const what = where + ', entry ' + (index + 1) + ': ' + JSON.stringify(row);
        if (above) assert.ok(row.date.bottom <= row.body.top && row.date.left === row.body.left && row.body.width === seen.inner.width, what);
        else assert.ok(row.date.right <= row.body.left && row.date.top < row.body.bottom && row.body.width >= 300, what);
        for (const part of [row.date, row.body]) assert.ok(part.left >= seen.inner.left - .5 && part.right <= seen.inner.right + .5 && part.bottom <= row.row.bottom + .5, what);
        assert.ok(row.right <= seen.card.right && row.size >= 15, what);
        if (index) assert.ok(row.row.top >= seen.rows[index - 1].row.bottom - .5, what);
        // A line holds a phrase, not two or three words.
        if (row.lines > 1) assert.ok(row.text.split(/\s+/).length / row.lines >= 3.5 || /\S{40}/.test(row.text), what);
      }
      texts[width] = above;
    }
    assert.deepEqual([320, 360, 375, 390, 414, 480].map(width => texts[width]), Array(6).fill(true), 'the date stands above the text on phones');
    assert.deepEqual([600, 768, 900, 1024, 1280, 1440].map(width => texts[width]), Array(6).fill(false), 'the date stands beside the text where there is room');
    await s.page.setViewportSize({width: 390, height: 844});
    const phone = await measure(s.page);
    assert.ok(Math.min(...phone.rows.map(row => row.body.width)) >= 300, 'the text uses the card at 390 px');
    await s.page.setViewportSize({width: 1280, height: 900});
    const wide = await measure(s.page);
    assert.ok(wide.rows.every(row => row.body.left - row.date.left === 196), 'the desktop columns are as before: 180 px and a 16 px gap');
  }
  for (const [reference, state] of [[PAST[0], 'collected'], [PAST[1], 'delivered'], [PAST[2], 'withdrawn']]) {
    check('the text has room at every width: ' + state + ' report ' + reference, s => everyWidth(s, reference));
  }
  check('the text has room at every width: referred, matched, confirmed and return-booked reports, and words without a space', async s => {
    const referred = await s.file('Sony WH-1000XM5 headphones', {location: headphones.location, loss_window: headphones.loss_window});
    const matched = await s.file('Navy Totes compact umbrella', {category: 'umbrella', location: umbrella.location, loss_window: umbrella.loss_window, description: umbrella.description});
    await s.event(umbrella.events.candidates);
    await everyWidth(s, matched.reference);
    await s.event(headphones.events.referral);
    await everyWidth(s, referred.reference);
    await s.confirm('claims', {report_id: matched.reference, proof: umbrella.proof});
    await s.event(umbrella.events.review);
    await everyWidth(s, matched.reference);
    await s.confirm('returns', {action: 'arrange', report_id: matched.reference, method: 'personal', collector_id: 'person-01', pickup_window: umbrella.pickup_window});
    await everyWidth(s, matched.reference);
    // A place written without a space ("https://…") wraps inside the entry.
    const long = await s.file('Black headphones', {location: {kind: 'terminal', area: 'Baggage Claim', details: 'x'.repeat(200)}});
    await s.go('/reports/' + long.reference);
    for (const width of [320, 390, 1280]) {
      await s.page.setViewportSize({width, height: 844});
      const {rows, card, clipped} = await measure(s.page);
      assert.ok(!clipped && rows.every(row => row.right <= card.right), JSON.stringify(rows));
    }
  });
});

group('Track a report', () => {
  check('a part of a reference stays, with the focus and the cursor, on every page with the box', async s => {
    const matched = await s.file('Navy Totes compact umbrella', {category: 'umbrella', location: umbrella.location, loss_window: umbrella.loss_window, description: umbrella.description});
    await s.event(umbrella.events.candidates);
    const base = '/reports/' + matched.reference;
    const routes = ['/reports', '/', '/desks', '/help', '/notices', base, base + '/edit', base + '/matches', base + '/return', '/no-such-page'];
    const pages = await Promise.all(routes.map(route => s.tab(s.host.url + route)));
    for (const page of pages) {
      await s.box(page).click();
      await page.keyboard.type('GR-2506');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
    }
    // Two changes, each followed by the timer's own refresh.
    for (let round = 1; round <= 2; round++) {
      await s.file();
      for (const [index, page] of pages.entries()) {
        await s.updated(page);
        assert.deepEqual(await s.track(page), {value: 'GR-2506', focused: true, selection: [5, 5, 'forward']}, routes[index]);
      }
    }
    for (const [index, page] of pages.entries()) {
      await page.keyboard.type('1');
      assert.deepEqual(await s.track(page), {value: 'GR-25106', focused: true, selection: [6, 6, 'forward']}, routes[index]);
      assert.deepEqual(await landmarks(page), [1, 1, 1, 1, 1, 1], routes[index]);
    }
    const {total} = await s.read('reports.list', {status: ['open', 'verified', 'in_transit'], limit: 1});
    assert.equal(await pages[0].locator('.tab .count').first().innerText(), String(total));
  });

  check('a selection stays, in its direction, through several refreshes, and typing replaces it', async s => {
    await s.go('/reports');
    await s.box().fill('GR-250627-21');
    await s.box().evaluate(box => box.setSelectionRange(3, 9, 'backward'));
    for (let round = 0; round < 3; round++) {
      await s.change();
      assert.deepEqual(await s.track(), {value: 'GR-250627-21', focused: true, selection: [3, 9, 'backward']});
    }
    await s.page.keyboard.type('260422');
    assert.equal((await s.track()).value, 'GR-260422-21');
    await s.page.keyboard.press('End');
    await s.change();
    await s.page.keyboard.press('Backspace');
    await s.page.keyboard.press('Control+z');
    assert.equal((await s.track()).value, 'GR-260422-21', 'undo still works after a refresh');
  });

  check('the focus is never taken: text without focus, focus elsewhere, an emptied box', async s => {
    await s.go('/reports');
    await s.box().fill('GR-26');
    await s.box().blur();
    await s.change();
    assert.deepEqual([(await s.track()).value, (await s.track()).focused, await s.page.evaluate(() => document.activeElement.localName)], ['GR-26', false, 'body']);
    // On a link of the page, which is drawn again: the focus stays on that link.
    const focused = () => s.page.evaluate(() => [document.activeElement.localName, document.activeElement.innerText, document.activeElement.getAttribute('href')]);
    await s.page.getByRole('tab', {name: 'Closed'}).focus();
    const tab = await focused();
    await s.change(() => s.confirm('reports', {action: 'amend', report_id: 'GR-270202-3550', description: 'Black headphones, tiny scuff.'}));
    assert.deepEqual([await focused(), (await s.track()).value], [tab, 'GR-26']);
    await s.page.getByRole('link', {name: /^Notices \d/}).focus();
    await s.change();
    assert.equal((await focused())[2], '/notices', 'the focus stays on Notices although its count changed');
    await s.box().fill('');
    await s.change();
    assert.deepEqual([(await s.track()).value, (await s.track()).focused], ['', true]);
    await s.page.keyboard.type('GR');
    assert.equal((await s.track()).value, 'GR');
  });

  check('a refresh when the window gets the focus back keeps the box as well', async s => {
    const page = await s.withoutTimer('/reports');
    await s.box(page).fill('GR-2604');
    await s.box(page).evaluate(box => box.setSelectionRange(4, 4));
    const shown = await s.shown(page);
    await s.file();
    await page.waitForTimeout(4500);
    assert.equal(await s.shown(page), shown, 'the timer is off');
    await s.refocus(page);
    await s.updated(page);
    assert.deepEqual(await s.track(page), {value: 'GR-2604', focused: true, selection: [4, 4, 'forward']});
  });

  check('characters typed while a refresh is on its way are all kept, and so is an input method\'s composition', async s => {
    const page = await s.withoutTimer('/');
    await s.slow(120, page);
    await s.box(page).click();
    await s.file();
    await s.refocus(page);
    await s.busy(page);
    const busy = [];
    for (const key of 'GR-250627-2199') { busy.push(await page.evaluate(() => document.getElementById('app').getAttribute('aria-busy') === 'true')); await page.keyboard.type(key); await page.waitForTimeout(70); }
    await s.updated(page);
    assert.ok(busy.filter(Boolean).length > 3, 'typed during the refresh: ' + busy);
    assert.deepEqual(await s.track(page), {value: 'GR-250627-2199', focused: true, selection: [14, 14, 'forward']});
    // An unfinished composition (as an input method shows it before the word is chosen) goes on after the refresh.
    await s.box(page).fill('');
    const cdp = await s.context.newCDPSession(page);
    await page.evaluate(() => { window.composition = []; for (const type of ['compositionstart', 'compositionend']) document.querySelector('.track input').addEventListener(type, () => window.composition.push(type)); });
    await cdp.send('Input.imeSetComposition', {text: 'ni', selectionStart: 2, selectionEnd: 2});
    await s.file();
    await s.refocus(page);
    await s.updated(page);
    assert.deepEqual([await page.evaluate(() => window.composition), (await s.track(page)).value], [['compositionstart'], 'ni']);
    await cdp.send('Input.imeSetComposition', {text: 'nihao', selectionStart: 5, selectionEnd: 5});
    await cdp.send('Input.insertText', {text: '你好'});
    assert.deepEqual([await page.evaluate(() => window.composition), (await s.track(page)).value], [['compositionstart', 'compositionend'], '你好']);
  });

  check('Find works as before after refreshes: refusals, one visit per search, an empty box on the report', async s => {
    await s.go('/reports');
    const message = () => s.box().evaluate(box => box.validationMessage);
    await s.box().fill('gr-2506');
    await s.change();
    await s.page.getByRole('button', {name: 'Find'}).click();
    assert.match(await message(), /^Enter the whole reference/);
    await s.change();
    assert.match(await message(), /^Enter the whole reference/, 'the message is still there after a refresh');
    await s.box().fill('GR-250627-0000');
    assert.equal(await message(), '');
    await s.page.keyboard.press('Enter');
    await s.page.waitForFunction(() => /^There is no report GR-250627-0000/.test(document.querySelector('.track input').validationMessage));
    assert.equal(new URL(s.page.url()).pathname, '/reports');
    // A search sent just before a refresh still opens its report, once.
    await s.slow(60);
    await s.page.evaluate(() => { window.visits = 0; const push = history.pushState; history.pushState = function (...args) { window.visits++; return push.apply(this, args); }; });
    await s.file();
    await s.busy();
    await s.box().fill('gr 250627 2199');
    await s.page.keyboard.press('Enter');
    await s.page.waitForURL('**/reports/GR-250627-2199');
    await s.page.getByRole('heading', {name: 'History'}).waitFor();
    assert.deepEqual([await s.page.evaluate(() => window.visits), await s.track()], [1, {value: '', focused: false, selection: [0, 0, 'forward']}]);
  });

  check('what was typed stays on its page: another page starts with an empty box, at its top', async s => {
    await s.go('/desks');
    await s.question('faq-proof').click();
    await s.box().fill('GR-26');
    await s.page.evaluate(() => scrollTo(0, 700));
    // The refresh is on its way when the traveler opens another page: that page is an ordinary visit.
    await s.slow(80);
    await s.file();
    await s.busy();
    await s.page.evaluate(() => document.querySelector('.nav-links a[href="/"]').click());
    await s.page.getByRole('heading', {name: 'Airport Lost and Found', level: 1}).waitFor();
    await s.updated();
    assert.deepEqual([(await s.track()).value, await s.open(), await s.page.evaluate(() => scrollY)], ['', [], 0]);
    await s.page.goBack();
    await s.page.getByRole('heading', {name: 'Lost & Found desks'}).waitFor();
    assert.deepEqual([(await s.track()).value, await s.open()], ['', []]);
  });

  check('a refresh that corrects the page number keeps the box', async s => {
    const filed = [];
    for (let i = 0; i < 6; i++) filed.push(await s.file());
    await s.go('/reports?page=2');
    await s.box().fill('GR-2702');
    await s.confirm('reports', {action: 'withdraw', report_id: filed[0].reference});
    await s.page.waitForURL('**/reports');
    await s.updated();
    assert.deepEqual([await s.page.locator('.report-row').count(), await s.track()], [5, {value: 'GR-2702', focused: true, selection: [7, 7, 'forward']}]);
  });
});

group('Answers', () => {
  for (const [route, [first, second, third]] of [['/', ['faq-cost', 'faq-match', 'faq-found']], ['/desks', ['faq-updates', 'faq-proof', 'faq-someone']]]) {
    check(route + ': open answers stay open, closed ones closed, each for itself', async s => {
      await s.go(route);
      await s.question(first).click();
      await s.change();
      assert.deepEqual(await s.open(), [first]);
      await s.question(second).click();
      const scroll = await s.page.evaluate(() => scrollY);
      for (let round = 0; round < 2; round++) { await s.change(); assert.deepEqual(await s.open(), [first, second]); }
      assert.equal(await s.page.evaluate(() => scrollY), scroll, 'the reading position');
      await s.question(first).click();
      await s.change();
      assert.deepEqual(await s.open(), [second], 'the answer the traveler closed stays closed');
      await s.question(third).click();
      await s.question(second).click();
      await s.change();
      assert.deepEqual(await s.open(), [third]);
      if (route === '/') assert.match(await s.page.locator('.mini-reports li').first().innerText(), /^Black headphones/, 'the new report is on the page');
    });
    check(route + ': keyboard, and a refresh when the window gets the focus back', async s => {
      const page = await s.withoutTimer(route);
      const at = () => page.evaluate(() => [document.activeElement.localName, document.activeElement.closest('details')?.id || null]);
      const refresh = async () => { await s.file(); await s.refocus(page); await s.updated(page); };
      await s.question(second, page).focus();
      await page.keyboard.press('Enter');
      await refresh();
      assert.deepEqual([await s.open(page), await at()], [[second], ['summary', second]]);
      await page.keyboard.press('Space');
      await refresh();
      assert.deepEqual([await s.open(page), await at()], [[], ['summary', second]]);
      await page.keyboard.press('Enter');
      await refresh();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      assert.deepEqual([await s.open(page), await at()], [[second], ['summary', second]], 'Tab goes on from the question');
    });
  }

  check('what happens while a refresh is on its way counts: opening, closing and scrolling', async s => {
    const page = await s.withoutTimer('/desks');
    await s.question('faq-updates', page).click();
    await s.slow(150, page);
    await s.file();
    await s.refocus(page);
    await s.busy(page);
    await page.evaluate(() => { document.querySelector('#faq-updates > summary').click(); document.querySelector('#faq-someone > summary').click(); scrollTo(0, 333); });
    assert.equal(await page.evaluate(() => document.getElementById('app').getAttribute('aria-busy')), 'true');
    await s.updated(page);
    assert.deepEqual([await s.open(page), await page.evaluate(() => scrollY)], [['faq-someone'], 333]);
  });

  check('answers are not carried to another page or a later visit', async s => {
    await s.go('/');
    await s.question('faq-cost').click();
    await s.change();
    await s.page.locator('.nav-links').getByRole('link', {name: 'Desks & hours'}).click();
    await s.page.getByRole('heading', {name: 'Lost & Found desks'}).waitFor();
    assert.deepEqual(await s.open(), []);
    await s.question('faq-proof').click();
    await s.change();
    await s.page.locator('.nav-links').getByRole('link', {name: 'Home'}).click();
    await s.page.getByRole('heading', {name: 'FAQs'}).waitFor();
    assert.deepEqual(await s.open(), []);
  });

  check('the serial-number help of an empty report form stays open, and the focus in its field', async s => {
    await s.go('/report');
    const redrawn = async () => { await s.page.evaluate(() => { document.querySelector('#main').dataset.before = 'yes'; }); await s.file(); await s.page.waitForFunction(() => !document.querySelector('#main').dataset.before, null, {timeout: 15000}); };
    await s.page.locator('.serial-help > summary').click();
    await redrawn();
    assert.deepEqual(await s.open(), ['serial-help']);
    await s.page.locator('#f-item_name').click();
    await redrawn();
    await s.page.keyboard.type('Bose');
    assert.equal(await s.page.locator('#f-item_name').inputValue(), 'Bose');
  });
});

group('Together', () => {
  for (const [route, id] of [['/', 'faq-match'], ['/desks', 'faq-proof']]) {
    check(route + ': the track box, its cursor and the open answers, with new data on the page', async s => {
      await s.go(route);
      await s.question(id).click();
      await s.box().fill('GR-2604');
      await s.box().evaluate(box => box.setSelectionRange(4, 4));
      for (let round = 0; round < 3; round++) {
        await s.change();
        assert.deepEqual([await s.open(), await s.track()], [[id], {value: 'GR-2604', focused: true, selection: [4, 4, 'forward']}]);
        assert.deepEqual(await landmarks(s.page), [1, 1, 1, 1, 1, 1]);
      }
      await s.page.keyboard.type('5');
      assert.equal((await s.track()).value, 'GR-25604');
      const ids = await s.page.evaluate(() => [...document.querySelectorAll('[id]')].map(node => node.id));
      assert.equal(new Set(ids).size, ids.length, 'no element twice');
    });
  }

  const mark = s => s.page.evaluate(() => { document.querySelector('#main').dataset.before = 'yes'; });
  const drawn = s => s.page.evaluate(() => !document.querySelector('#main').dataset.before);
  check('a form with input is not drawn again; emptied, it is', async s => {
    const report = await s.file();
    await s.go('/reports/' + report.reference + '/edit');
    await s.page.fill('#f-color', 'Black with a red stripe');
    await mark(s);
    await s.file();
    await s.page.waitForTimeout(5000);
    assert.deepEqual([await drawn(s), await s.page.inputValue('#f-color')], [false, 'Black with a red stripe']);
    await s.page.fill('#f-color', 'Black');
    await s.updated();
    assert.equal(await drawn(s), true);
  });

  check('an open dialog and its opener are left alone', async s => {
    const report = await s.file();
    await s.go('/reports/' + report.reference);
    await s.page.getByRole('button', {name: 'Withdraw report'}).click();
    await mark(s);
    await s.file();
    await s.page.waitForTimeout(5000);
    assert.equal(await drawn(s), false);
    await s.page.getByRole('button', {name: 'Keep it'}).click();
    await s.updated();
    assert.equal(await s.page.evaluate(() => document.activeElement.textContent), 'Withdraw report', 'the focus is on the button that opened the dialog, also after the refresh');
  });

  check('a dialog opened while a refresh is on its way holds the page behind it', async s => {
    const report = await s.file();
    await s.go('/reports/' + report.reference);
    await s.slow(120);
    await s.file();
    await s.busy();
    await s.page.evaluate(() => [...document.querySelectorAll('button')].find(button => button.textContent === 'Withdraw report').click());
    await mark(s);
    await s.page.waitForTimeout(2500);
    assert.deepEqual([await drawn(s), await s.page.locator('dialog[open]').count()], [false, 1]);
    await s.page.getByRole('button', {name: 'Keep it'}).click();
    await s.updated();
    assert.equal(await s.page.locator('dialog').count(), 0);
  });

  check('typing in a form while a refresh is on its way is kept, and leaving still asks', async s => {
    await s.go('/report');
    await s.slow(120);
    await s.page.locator('#f-item_name').click();
    await s.page.evaluate(() => { document.querySelector('#main').dataset.before = 'yes'; });
    await s.file();
    await s.busy();
    await s.page.keyboard.type('Bose headphones', {delay: 30});
    await s.page.waitForTimeout(2000);
    assert.deepEqual(await s.page.evaluate(() => [document.querySelector('#f-item_name').value, document.activeElement.id, document.querySelector('#main').dataset.before]), ['Bose headphones', 'f-item_name', 'yes']);
    const asked = new Promise(resolve => s.page.once('dialog', dialog => { resolve(dialog.message()); dialog.dismiss(); }));
    await s.page.locator('.site-footer').getByRole('link', {name: 'Privacy policy'}).click();
    assert.match(await asked, /^Leave this page\?/);
    assert.equal(new URL(s.page.url()).pathname, '/report');
  });

  check('a date typed halfway and an open drop-down list wait; the page catches up afterwards', async s => {
    const report = await s.file();
    await s.go('/reports/' + report.reference + '/edit');
    await s.page.locator('#f-date').focus();
    await s.page.keyboard.press('Backspace');
    await s.page.evaluate(() => { document.querySelector('#main').dataset.before = 'yes'; });
    await s.file();
    await s.page.waitForTimeout(5000);
    assert.deepEqual(await s.page.evaluate(() => [document.querySelector('#main').dataset.before || null, document.activeElement.id]), ['yes', 'f-date']);
    await s.go('/notices');
    const shown = await s.shown();
    if (!await s.page.evaluate(() => CSS.supports('selector(select:open)'))) return;
    await s.page.locator('#n-report').click();
    await s.page.waitForFunction(() => document.querySelector('select:open'));
    await s.file();
    await s.page.waitForTimeout(5000);
    assert.deepEqual([await s.shown(), await s.page.evaluate(() => Boolean(document.querySelector('select:open')))], [shown, true]);
    await s.page.keyboard.press('Escape');
    await s.updated();
    assert.equal(await s.page.evaluate(() => document.activeElement.id), 'n-report');
  });

  check('the choice of a return keeps the focus, so the keyboard can go on', async s => {
    const report = await s.file('Navy Totes compact umbrella', {category: 'umbrella', location: umbrella.location, loss_window: umbrella.loss_window, description: umbrella.description});
    await s.event(umbrella.events.candidates);
    await s.confirm('claims', {report_id: report.reference, proof: umbrella.proof});
    await s.event(umbrella.events.review);
    await s.go('/reports/' + report.reference + '/return');
    const chosen = () => s.page.evaluate(() => [document.querySelector('[name=method]:checked').value, document.activeElement.value]);
    await s.page.locator('[name=method][value=personal]').focus();
    await s.page.keyboard.press('ArrowDown');
    await s.page.waitForFunction(() => document.querySelector('#r-collector'));
    await s.ready();
    assert.deepEqual(await chosen(), ['delegate', 'delegate']);
    await s.page.keyboard.press('ArrowDown');
    await s.page.getByText('Ship to', {exact: true}).waitFor();
    await s.ready();
    assert.deepEqual(await chosen(), ['shipping', 'shipping']);
  });

  check('a refresh without an answer leaves the page as it is, and the next one catches up', async s => {
    await s.go('/desks');
    await s.question('faq-proof').click();
    await s.box().fill('GR-26');
    s.expectErrors = true;
    let calls = 0;
    // The poll's own read is answered; the refresh it starts is cut off at its third read.
    await s.page.route('**/api/call', route => (++calls === 4 ? route.abort() : route.continue()));
    const cut = s.page.waitForEvent('requestfailed', {timeout: 15000});
    await s.file();
    await cut;
    await s.ready();
    assert.deepEqual([await s.page.getByRole('heading', {name: 'Lost & Found desks'}).count(), (await s.track()).value, await s.open()], [1, 'GR-26', ['faq-proof']]);
    await s.updated();
    assert.deepEqual([(await s.track()).value, await s.open()], ['GR-26', ['faq-proof']]);
  });

  check('a refresh that takes longer than the time between two polls is finished, not started over', async s => {
    await s.go('/reports');
    await s.box().fill('GR-26');
    // Seven reads of 800 ms each, against a poll every four seconds.
    await s.slow(800);
    await s.file('Slow headphones');
    await s.updated();
    assert.deepEqual([await s.page.locator('.report-main h2').first().innerText(), (await s.track()).value], ['Slow headphones', 'GR-26']);
  });

  check('a change that comes in between two reads of one refresh is shown as well', async s => {
    const page = await s.withoutTimer('/reports');
    let reads = 0;
    await page.route('**/api/call', async route => {
      // reads: 1 the poll, 2-4 the header (desks, account, notices), then the lists of the page.
      if (++reads === 5) await s.file('Late headphones');
      await route.continue();
    });
    await s.file('Early headphones');
    await s.refocus(page);
    await page.waitForFunction(() => document.querySelector('.report-main')?.innerText.startsWith('Late headphones'));
    await s.refocus(page);
    await s.updated(page);
    assert.equal(await page.locator('.tab .count').first().innerText(), '2');
  });
});

describe('GateReturn pages', {concurrency: Math.min(8, os.cpus().length)}, () => { for (const {name, run} of checks) it(name, run); });
