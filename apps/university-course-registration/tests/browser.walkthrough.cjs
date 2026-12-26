'use strict';
// Browser checks for the six Web views, in a real Chromium-family browser.
//
// The public Web Host serves this package's page; the script opens it, works
// the controls with mouse clicks, and after every step reads the same run
// through two separate MCP connections that the page does not use: an Agent
// client (the business tools) and an Infra client (the stored ledger and its
// version). A step passes only when the page and the ledger agree.
//
// The page is written for a student, so it shows no rule code, record identifier,
// ledger version or stored timestamp. Each frame checks that, and reads what it
// needs for the comparison from the page's attributes (data-failure, data-version,
// <time datetime>). One sequence runs at phone width.
//
//   node tests/browser.walkthrough.cjs            run the checks; frames go to a temporary directory
//   node tests/browser.walkthrough.cjs --check    also require evidence/gui/sequences.json to match this run
//   node tests/browser.walkthrough.cjs --write    rewrite evidence/gui/ (frames, sequences.json, README.md)
//
// Needs the public checkout (or PALE_RUNTIME_ROOT) and an installed Chrome,
// Chromium or Edge (or UCR_BROWSER); see tests/support-browser.cjs. Nothing is
// installed or downloaded. Run state goes to a temporary directory, or to a new
// subdirectory of UCR_STATE_DIR when that is set.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {launch} = require('./support-browser.cjs');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = pkg; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
  }
}
const runtime = runtimeRoot();
const {Client} = require(path.join(runtime, 'client.cjs'));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const registry = path.join(pkg, 'registry.local.json');
const WRITE = process.argv.includes('--write'), CHECK = process.argv.includes('--check');
const committed = path.join(pkg, 'evidence/gui');
if (WRITE) fs.mkdirSync(committed, {recursive: true});
const out = WRITE ? committed : fs.mkdtempSync(path.join(os.tmpdir(), 'ucr-browser-frames-'));
const keepState = Boolean(process.env.UCR_STATE_DIR);
const stateParent = keepState ? path.resolve(process.env.UCR_STATE_DIR) : os.tmpdir();
fs.mkdirSync(stateParent, {recursive: true});
const stateDir = fs.mkdtempSync(path.join(stateParent, keepState ? 'browser-' : 'ucr-browser-state-'));
const T = name => APP + '.' + name;
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));

// ---- the proposal's example events, and two more used here ---------------------------
const event = (event_id, at, operation, payload = {}) => ({event_id, at, operation: T(operation), payload});
const EVT_0007 = event('evt-0007', '2026-01-12T09:30:00-05:00', 'occupancy.change', {enrollment_id: 'enr-synthetic-017-cs240', occupant_ref: 'synthetic-017', change: 'withdraw'});
const DEADLINE = '2026-01-13T09:30:00-05:00';
const EVT_0015 = event('evt-0015', DEADLINE, 'offers.expire');

// ---- one run: a Web Host, the page, and two MCP connections the page does not use -------
const closers = [], pages = [];
async function open(browser, run, {profile = 'sandbox', scenario = null} = {}) {
  const host = await start({app: APP, registry, run, stateDir, profile});
  closers.push(() => host.close());
  const connect = async role => {
    const client = new Client(APP, role, run, stateDir, 'ucr-browser-check', {registry});
    closers.push(() => client.close());
    await client.initialize();
    return client;
  };
  const infra = await connect('infra'), agent = await connect('agent');
  let account = read('fixtures/minimal.json').account_id, clock = read('fixtures/clock.json').initial_time, seed = 'fixtures/minimal.json';
  if (scenario) {
    // One of the six scenarios, or the full term kept for looking at the pages (fixtures/display/).
    const entry = [['fixtures/scenarios/', read('fixtures/scenarios/index.json').scenarios], ['fixtures/display/', read('fixtures/display/index.json').seeds]]
      .flatMap(([dir, list]) => list.map(e => ({...e, path: dir + e.file}))).find(e => e.id === scenario);
    const base = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {data: read(entry.path), binding: read('fixtures/binding.json'),
      policies: read('fixtures/policies.json'), virtual_now: entry.virtual_now, expected_version: base.version, request_id: 'browser-load-' + scenario});
    assert.equal(loaded.status, 'ready');
    account = entry.account_id; clock = entry.virtual_now; seed = entry.path;
  }
  const page = await browser.newPage();
  pages.push(page);
  const viewport = browser.viewport.width + 'x' + browser.viewport.height;
  const snapshot = async () => { const s = await infra.call('env.snapshot'); return {version: s.version, now: s.snapshot.virtual_now, data: s.snapshot.data, audit: s.snapshot.audit}; };
  const apply = async envelope => infra.call('env.apply_event', {event: envelope, expected_version: (await snapshot()).version});
  // What the page shows, read from the document.
  const facts = () => page.evaluate(() => {
    const text = node => node ? node.innerText.replace(/\s+/g, ' ').trim() : null;
    const status = document.querySelector('#status'), detail = document.querySelector('.detail');
    const VIEW = {catalog: 'Catalog', course: 'Course detail', schedule: 'My schedule', waitlists: 'Waitlists & offers', record: 'Academic record & rules', review: 'Change review & activity', reference: 'Real courses'};
    const view = VIEW[document.body.dataset.view] || null;
    const pair = line => [text(line.children[0]), text(line.children[1])];
    const lines = [...detail.querySelectorAll('.metadata-line')];
    const reviewed = detail.querySelector('[data-proposal]') || detail.querySelector('[data-outcome]');
    return {
      view, address: location.pathname + location.search,
      status: status.textContent, error: status.dataset.error === 'true',
      nav: Object.fromEntries([...document.querySelectorAll('nav.primary a')].map(a => [a.children[0].textContent, Number(a.children[1].textContent)])),
      // The Catalog: how many classes the search found, and what each row says.
      found: document.querySelector('[data-found]') ? Number(document.querySelector('[data-found]').dataset.found) : null,
      results: Object.fromEntries([...document.querySelectorAll('#records .result')].map(r => [r.dataset.recordId, {
        code: text(r.querySelector('.code')), title: text(r.querySelector('h2')), times: [...r.querySelectorAll('.result-times tbody tr')].map(text),
        // One line of the section table: the section and its open seats.
        sections: [...r.querySelectorAll('.result-times tbody tr')].map(tr => tr.dataset.section + ': ' + text(tr.querySelector('.open'))),
        facts: text(r.querySelector('.result-facts')), picture: r.querySelector('img.thumb')?.getAttribute('src') || null,
        links: [...r.querySelectorAll('a.button')].map(text)}])),
      filters: [...document.querySelectorAll('.filters [aria-checked=true]:not(.locked):not([data-term])')].map(text),
      // On a phone the filters fold into one button; whether they are open, and the headings they show.
      filterButton: text(document.querySelector('.filters-toggle')),
      facetsShown: document.querySelector('#facets') ? getComputedStyle(document.querySelector('#facets')).display !== 'none' : null,
      facetNames: [...document.querySelectorAll('#facets .facet h3')].map(n => n.textContent),
      // A course page: the facts under its title.
      keyFacts: Object.fromEntries([...document.querySelectorAll('.key-facts .fact')].map(n => [n.dataset.fact, text(n.querySelector('dd'))])),
      rows: Object.fromEntries([...document.querySelectorAll('#records .record')].map(r => [r.dataset.recordId, [...r.querySelectorAll('.tag')].map(text)])),
      summary: Object.fromEntries([...document.querySelectorAll('[data-summary] .metadata-line')].map(pair)),
      empty: text(document.querySelector('.empty h3')),
      // A course page names the course in two places, as the reference does: its code in the band, its title beside the sections.
      heading: view === 'Course detail' && document.querySelector('.side-head h2') ? text(document.querySelector('#view h1')) + ' · ' + text(document.querySelector('.side-head h2')) : text(detail.querySelector('h2')),
      title: text(document.querySelector('#view h1')),
      standing: [...document.querySelectorAll('.side-head .tag')].map(text),
      // Whose registration the page says it is.
      identity: text(document.querySelector('[data-identity]')),
      // The term switch at the top: each term, whether it is the one shown, and what it says; and the note an earlier term carries.
      terms: [...document.querySelectorAll('.term-switch a')].map(a => [a.dataset.term, a.getAttribute('aria-current') === 'true', text(a)]),
      pastTerm: document.querySelector('[data-past-term]') ? document.querySelector('[data-past-term]').dataset.pastTerm : null,
      pastNote: text(document.querySelector('[data-past-term]')),
      band: text(document.querySelector('.title-band .term')),
      // The page of real courses: each course with its units, and each lecture with its days, hours and the address its link opens.
      reference: [...document.querySelectorAll('[data-reference]')].map(n => ({id: n.dataset.reference, name: text(n.querySelector('h3')), facts: text(n.querySelector('.result-facts')),
        lectures: [...n.querySelectorAll('tbody tr')].map(tr => [...tr.children].slice(0, 3).map(text).join(' | ')), links: [...n.querySelectorAll('.source a')].map(a => a.target + ' ' + a.rel + ' ' + a.href)})),
      referenceNote: text(document.querySelector('[data-reference-note]')),
      lead: text(detail.querySelector('.lead')),
      tags: [...detail.querySelectorAll('.tag')].map(text),
      lines: Object.fromEntries(lines.map(pair)),
      // A time is written out for the student; the stored value behind it is in the element.
      stamps: Object.fromEntries(lines.filter(l => l.querySelector('time')).map(l => [text(l.children[0]), [...l.querySelectorAll('time')].map(x => x.getAttribute('datetime')).join(' to ')])),
      // The ways a course can be taken: what stands in the way of each, and the buttons it offers.
      options: Object.fromEntries([...detail.querySelectorAll('.option')].map(o => [text(o.querySelector('.option-title')),
        {state: text(o.querySelector('[data-state]')), buttons: [...o.querySelectorAll('button, a.button')].map(b => b.textContent)}])),
      notes: [...detail.querySelectorAll('p')].map(text),
      buttons: [...detail.querySelectorAll('button, a.button')].map(b => b.textContent),
      // Change review: the proposed change, what the App says would follow, and what was saved.
      changes: [...detail.querySelectorAll('[data-change]')].map(n => text(n.children[0]) + ' ' + text(n.children[1])),
      failures: [...detail.querySelectorAll('[data-failure]')].map(n => n.dataset.failure),
      reasons: [...detail.querySelectorAll('[data-failure], [data-blocked]')].map(text),
      alerts: [...detail.querySelectorAll('[role=alert]')].map(n => n.dataset.code + ': ' + text(n)),
      proposed: detail.querySelector('[data-proposal]')?.dataset.proposal || null,
      committed: detail.querySelector('[data-outcome]')?.dataset.outcome || null,
      version: reviewed?.dataset.version || null,
      cancels: detail.querySelector('[data-cancels]')?.dataset.cancels || null,
      offerUntil: detail.querySelector('[data-offer] time')?.getAttribute('datetime') || null,
      conflictEvents: [...detail.querySelectorAll('[data-conflict]')].map(n => n.dataset.event || null),
      rules: [...detail.querySelectorAll('[data-rule]')].map(n => n.dataset.rule),
      policy: detail.querySelector('[data-policy]')?.dataset.policy || null,
      // The lists that are not lists of courses.
      activity: [...document.querySelectorAll('#records [data-receipt], #records [data-notice]')].map(n => text(n.children[0])),
      activityKinds: [...document.querySelectorAll('#records [data-receipt], #records [data-notice]')].map(n => n.dataset.action || n.dataset.kind),
      receipts: [...document.querySelectorAll('#records [data-receipt]')].map(n => n.dataset.receipt),
      completed: [...document.querySelectorAll('#records [data-completed]')].map(n => n.dataset.completed),
      proposing: document.querySelectorAll('[data-propose]').length, writing: document.querySelectorAll('[data-operation]').length,
      detailBottom: Math.ceil(Math.max(...[...document.querySelectorAll('.detail *, #records *')].map(n => n.getBoundingClientRect().bottom + window.scrollY))),
      // Everything the student can read, and whether the page is wider than the screen.
      words: document.querySelector('#app').innerText,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
  const ui = {
    open: async () => page.goto(host.accessUrl),
    reload: () => page.reload(),
    nav: async label => {
      await page.evaluate(l => { for (const a of document.querySelectorAll('nav.primary a')) a.toggleAttribute('data-go', a.children[0].textContent === l); return true; }, label);
      await page.click('nav.primary a[data-go]', 'navigation entry "' + label + '"');
      await page.settled();
    },
    // A row of the list beside a view: one of the student's courses.
    select: async id => { await page.click('#records [data-record-id="' + id + '"]', 'list row ' + id); await page.settled(); },
    press: async (label, within = '.detail') => { await page.clickButton(label, within); await page.settled(); },
    // Open one course's page: from the whole Catalog, by the button of its row.
    course: async id => { await ui.nav('Catalog'); await page.click('#records [data-record-id="' + id + '"] a.button', 'the row of ' + id + ' in the Catalog'); await page.settled(); },
    // One choice in the Catalog's filter column, by its label (without the count).
    filter: async label => {
      await page.evaluate(l => { for (const a of document.querySelectorAll('.filters a')) a.toggleAttribute('data-go', a.querySelector('span').firstChild.textContent === l); return true; }, label);
      await page.click('.filters a[data-go]', 'filter "' + label + '"');
      await page.settled();
    },
    refresh: async () => { await page.clickButton('Refresh', '.utility'); await page.settled(); },
    // One term in the switch at the top of the page, by its ID.
    term: async id => { await page.click('.term-switch a[data-term="' + id + '"]', 'term ' + id + ' in the term switch'); await page.settled(); },
    // The link of the note an earlier term carries, back to the current term.
    back: async () => { await page.click('[data-past-term] a.button', 'the link back to the current term'); await page.settled(); },
    // On a phone: the one button the filters fold into, and the Reset link beside the search box.
    openFilters: async () => { await page.click('.filters-toggle', 'the Filters button'); await page.settled(); },
    reset: async () => { await page.click('.keyword .reset', 'Reset'); await page.settled(); },
    // Replace what is in the search box, typing with the keyboard, and press Search; an empty text searches for everything.
    search: async text => {
      await page.clear('input[type=search]');
      if (text) await page.type('input[type=search]', text);
      await page.clickButton('Search', '.keyword'); await page.settled();
    },
    // The page looks at the ledger by itself every few seconds. A step that needs the page to stay behind an outside
    // change (to confirm a preview the ledger has moved past) waits for one look to end and acts before the next.
    justLooked: async () => {
      const seen = await page.evaluate(() => Number(document.querySelector('#app').dataset.checked || 0));
      await page.waitFor(n => Number(document.querySelector('#app').dataset.checked || 0) > n, [seen], 'the page\'s next look at the ledger');
    },
    // Wait, touching nothing, until the page shows something by itself.
    shows: async (test, what) => { await page.waitFor(test, [], what); await page.settled(); },
    // Go to an address of the page directly, as a bookmark or a typed address would.
    visit: async address => { await page.goto(host.url + address); },
    facts
  };
  return {run, profile, seed, account, clock, viewport, host, infra, agent, page, ui, snapshot, apply};
}

// ---- the record of a run ---------------------------------------------------------------
const sequences = [];
const versionText = v => 'epoch ' + v.epoch + ', revision ' + v.revision;
// The version as the page carries it in data-version.
const dot = v => v.epoch + '.' + v.revision;
// The page's own rule for writing a stored time out, repeated here so the two are compared, not copied.
function when(stamp) {
  const [year, month, day, hour, minute] = /(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(stamp).slice(1).map(Number);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(year, month - 1, day)).getUTCDay()] + ', '
    + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1] + ' ' + day + ', ' + year + ', '
    + (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') + ' ' + (hour < 12 ? 'AM' : 'PM');
}
// What a student must never be shown: record identifiers, rule codes, tool names, ledger versions, stored timestamps.
// A confirmation number (rcp-…) is the one identifier the page shows on purpose.
const DEVELOPER = /\b(?:sec|enr|off|wl|evt|ntc|crs|stu)-[\w-]+|\b[a-z]+(?:_[a-z]+)+\b|\bepoch\b|\brevision\b|\bledger\b|\d{4}-\d\d-\d\dT\d\d:\d\d|\b(?:enrollment|waitlist|offer|change|activity|schedule|record|catalog|course|env)\.[a-z_]+\b|\bMCP\b|\bInfra\b|\bundefined\b|\bnull\b|\[object/;
function sequence(id, title, about, env) {
  const s = {id, title, about, run: env.run, profile: env.profile, seed: env.seed, account: env.account, clock_at_start: env.clock, viewport: env.viewport, frames: []};
  sequences.push(s);
  // One frame: what was done in the browser, what should happen, what the page showed and
  // what the two independent MCP connections read back. `page` and `mcp` are lists of
  // statements this script has already asserted.
  // A frame is normally taken on the sequence's own run; `on` names another run when a step uses one.
  s.frame = async ({action, expected, page, mcp}, on = env) => {
    const number = String(s.frames.length + 1).padStart(2, '0'), file = id + '-' + number + '.png';
    const shown = await on.ui.facts(), stored = await on.snapshot();
    const found = DEVELOPER.exec(shown.words);
    assert.equal(found, null, file + ': the page shows "' + (found && shown.words.slice(Math.max(0, found.index - 60), found.index + 60)) + '"');
    assert.ok(shown.overflow <= 0, file + ': the page is ' + shown.overflow + ' px wider than the screen');
    await on.page.evaluate(() => { window.scrollTo(0, 0); return true; });
    await on.page.screenshot(path.join(out, file), Math.max(640, shown.detailBottom + 40));
    s.frames.push({frame: id + '-' + number, file, action, expected, page, mcp, ledger_version: versionText(stored.version), clock: stored.now, ...(on === env ? {} : {run: on.run})});
  };
  return s;
}
// The request ID a page write carried is random; everything else in a receipt is checked exactly.
const receipt = r => { assert.match(r.request_id, /^web-[0-9a-f-]{36}$/); return r.action + ' (request ' + r.request_id.slice(0, 4) + '…, receipt ' + r.id + ')'; };
const mine = (data, status = 'enrolled') => data.enrollments.filter(e => e.occupant_ref === data.student.id && e.status === status);
const codes = (data, list) => list.map(e => data.courses.find(c => c.id === e.course_id).code + ' ' + e.section_ids.map(id => data.sections.find(s => s.id === id).label).join(' + '));

// The preview the page shows is the App's own answer: the same change previewed through the separate Agent client says the same.
async function samePreview(env, shown, change) {
  const preview = await env.agent.call(T('change.preview'), change);
  assert.deepEqual([shown.tags[0], shown.failures, shown.lines.Credits, shown.version],
    [preview.allowed ? 'Ready to confirm' : 'Cannot be done', preview.failures.map(x => x.code),
      preview.credits.current + ' now, ' + preview.credits.resulting + ' after this change (limit ' + preview.credits.limit + ')', dot(preview.version)]);
  return preview;
}
const NOT_STORED = 'stale_version: Something changed Something changed after you reviewed this, so nothing was saved. Review it again before confirming.';

// ---- 1. Enroll and withdraw: find, inspect, preview, confirm ------------------------------
async function enroll(browser) {
  const env = await open(browser, 'gui-enroll'), {ui, agent, snapshot, page} = env;
  const s = sequence('enroll', 'Enroll and withdraw: find a course, inspect it, preview the change, confirm or cancel',
    'Catalog, Course detail, Change review & activity and My schedule views. Workflows 1 and 2 of the proposal from the page.', env);

  await ui.open();
  let f = await ui.facts();
  assert.deepEqual([f.view, f.found, Object.keys(f.rows).length, f.address], ['Catalog', 8, 8, '/']);
  // Searching is the App's own search: the list is what catalog.search returns for the same text.
  await ui.search('zzzz');
  f = await ui.facts();
  assert.deepEqual([Object.keys(f.rows), f.found, f.empty, (await agent.call(T('catalog.search'), {query: 'zzzz'})).courses], [[], 0, 'No courses found', []]);
  await ui.search('history');
  f = await ui.facts(); const before = await snapshot();
  const found = (await agent.call(T('catalog.search'), {query: 'history'})).courses.map(c => c.id);
  assert.deepEqual([Object.keys(f.rows), found, f.found, f.address], [['crs-hist105'], ['crs-hist105'], 1, '/?q=history']);
  const hit = f.results['crs-hist105'];
  assert.deepEqual([hit.code, hit.title, hit.times, hit.sections, hit.facts, hit.links, hit.picture, f.proposing],
    ['HIST105 · LEC 1', 'World History Since 1500', ['LEC 1 Fri 1:00–3:50 PM 45 of 80'], ['LEC 1: 45 of 80'], 'Credits: 3 Format: Lecture only Prerequisites: None',
      ['View course details'], '/art/history.png', 0]);
  assert.deepEqual(Object.keys(f.nav), ['Catalog', 'My schedule', 'Waitlists & offers', 'Academic record & rules', 'Change review & activity', 'Real courses']);
  assert.deepEqual([codes(before.data, mine(before.data)), before.data.receipts], [['MATH221 LEC 1', 'STAT210 LEC 1'], []]);
  await s.frame({action: 'Open the access link the Host printed. Type "zzzz" in the search box and press Search; then type "history" and press Search.',
    expected: 'The Catalog is laid out like the reference\'s class search: filters in a column on the left, the classes found on the right, one row a class with its picture, its credits, format and prerequisites, and a table of its sections with days, time and open seats. The search narrows the eight courses to the one that matches. A row leads to the course\'s page; it offers no change.',
    page: ['Navigation: ' + Object.keys(f.nav).join(', '), 'Search "zzzz": Search found 0 items, No courses found. Search "history": Search found 1 item', hit.code + ', ' + hit.title, hit.facts, 'Sections: Section, Days, Time, Open seats: ' + hit.times.join('; '),
      'Only button in the row: View course details', 'Address of this search: ' + f.address],
    mcp: ['Agent catalog.search with the same texts: no course, then HIST105 only', 'Infra snapshot: enrollments MATH221 LEC 1, STAT210 LEC 1; no receipts']});

  // The filters are the App's own search as well, and a search has an address: a reload and the back button show it again.
  await ui.search(''); await ui.filter('Open');
  f = await ui.facts();
  const seated = (await agent.call(T('catalog.search'), {open_only: true})).courses.map(c => c.id);
  assert.deepEqual([Object.keys(f.rows), f.found, f.filters, f.address], [seated, seated.length, ['Open'], '/?open=1']);
  assert.ok(seated.length < 8 && !seated.includes('crs-psyc100') && !seated.includes('crs-phys150'), 'a full lecture and a lecture whose only lab is full are not open');
  await ui.filter('Fri');
  f = await ui.facts();
  const friday = (await agent.call(T('catalog.search'), {open_only: true, days: ['FRI']})).courses.map(c => c.id);
  assert.deepEqual([Object.keys(f.rows), f.filters, f.address], [friday, ['Open', 'Fri'], '/?days=FRI&open=1']);
  await ui.reload();
  f = await ui.facts();
  assert.deepEqual([Object.keys(f.rows), f.filters, f.address], [friday, ['Open', 'Fri'], '/?days=FRI&open=1'], 'a reload shows the same search');
  await page.evaluate(() => { history.back(); return true; });
  await page.waitFor(() => location.search === '?open=1', [], 'the back button to return to the search before'); await page.settled();
  assert.deepEqual([Object.keys((await ui.facts()).rows), (await ui.facts()).filters], [seated, ['Open']]);
  await ui.filter('History');
  f = await ui.facts();
  const history = (await agent.call(T('catalog.search'), {open_only: true, department: 'History'})).courses.map(c => c.id);
  assert.deepEqual([Object.keys(f.rows), history, f.filters, f.address], [['crs-hist105'], ['crs-hist105'], ['History (1)', 'Open'], '/?department=History&open=1']);
  await s.frame({action: 'Clear the search. In the filter column tick "Open", then "Fri"; reload the page; press the browser\'s back button; tick "History".',
    expected: 'Each filter is applied by the App and the row list is what it returns. A search has an address of its own, so a reload shows the same search and the back button returns to the one before.',
    page: ['Open: ' + seated.length + ' of 8 courses (PSYC100 is full; the only lab of PHYS150 is full)', 'Open and Fri: ' + friday.length + ' course' + (friday.length === 1 ? '' : 's') + ', the same after a reload',
      'Back: Open only again', 'Open and History: HIST105; address ' + f.address],
    mcp: ['Agent catalog.search with open_only, then with days FRI, then with department History: the same courses in the same order', 'Infra snapshot: nothing changed']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [before.version, before.data]);

  await ui.press('View course details');
  f = await ui.facts();
  const detail = await agent.call(T('course.get'), {id: 'crs-hist105'});
  assert.deepEqual([f.view, f.heading, f.lead, f.lines.Prerequisites, f.lines['Your credits'], f.options['LEC 1'], f.buttons.slice(0, 1)],
    ['Course detail', 'HIST105 · World History Since 1500', 'Seats are open.', 'None', '6 of 16 in use; this course is 3', {state: 'Seats open', buttons: ['Enroll in LEC 1']}, ['Enroll in LEC 1']]);
  assert.deepEqual([f.address, f.lines['LEC 1 · Fri 1:00–3:50 PM']], ['/class/hist105', '45 of 80 seats open']);
  // Under the title: when it meets, credits and format, prerequisites and the registration deadline.
  assert.deepEqual(f.keyFacts, {Meets: 'LEC 1 Fri 1:00–3:50 PM', Credits: '3 credits · Lecture only', Prerequisites: 'None', Registration: 'Open until ' + when(detail.registration.closes_at)});
  // The registration deadline is written out; the stored value behind it is the App's.
  assert.deepEqual([f.lines.Registration, f.stamps.Registration, detail.registration.closes_at], ['Open until ' + when(detail.registration.closes_at), '2026-01-23T17:00:00-05:00', '2026-01-23T17:00:00-05:00']);
  assert.deepEqual(Object.entries(f.options).filter(([k]) => k.startsWith('Give up')).map(([k, v]) => k + ': ' + v.buttons.join(', ')), ['Give up MATH221 LEC 1: Swap for LEC 1', 'Give up STAT210 LEC 1: Swap for LEC 1']);
  await s.frame({action: 'Click "View course details" in the HIST105 row.',
    expected: 'The course has a page of its own, laid out like the reference\'s class page. In the narrow column, under the title: when each section meets, the credits and format, the prerequisites and the registration deadline, then the enrollment totals. In the wide column, first and boxed, where the student stands and the ways the course can be taken, each with its seats and the one thing to do about it; then sections and seats and the requirements. The primary action is the first button on the page.',
    page: ['Course detail view, HIST105: Seats are open.', 'Under the title: Meets ' + f.keyFacts.Meets + '; Credits ' + f.keyFacts.Credits + '; Prerequisites ' + f.keyFacts.Prerequisites + '; Registration ' + f.keyFacts.Registration,
      'LEC 1, Fri 1:00–3:50 PM: Seats open, button Enroll in LEC 1', 'Give up MATH221 LEC 1 / STAT210 LEC 1: Swap for LEC 1',
      'Prerequisites: None; Registration: ' + f.lines.Registration, 'Your credits: 6 of 16 in use; this course is 3'],
    mcp: ['Agent course.get: registration open until ' + detail.registration.closes_at + ', no prerequisites, one combination with seats']});
  assert.deepEqual([detail.registration.open, detail.prerequisites, detail.bundles], [true, [], [{section_ids: ['sec-hist105-lec1'], available: true}]]);

  await ui.press('Enroll in LEC 1');
  f = await ui.facts(); let stored = await snapshot();
  assert.deepEqual([f.view, f.heading, f.lead, f.proposed, f.changes, f.lines['Time conflicts after'], f.buttons, f.writing],
    ['Change review & activity', 'Enroll in HIST105 LEC 1', 'Nothing has changed yet. Check the result below, then confirm.', 'enrollment.enroll',
      ['Kept MATH221 LEC 1', 'Kept STAT210 LEC 1', 'Added HIST105 LEC 1'], 'None', ['Confirm', 'Cancel'], 1]);
  await samePreview(env, f, {action: 'enroll', section_ids: ['sec-hist105-lec1']});
  assert.deepEqual([stored.version, stored.data], [before.version, before.data], 'a preview stores nothing');
  await s.frame({action: 'Click "Enroll in LEC 1".',
    expected: 'Nothing is stored. Change review shows what the App says would follow: the schedule after the change, the credits and any time conflict. The student can confirm or cancel.',
    page: ['Change review: Enroll in HIST105 LEC 1, Ready to confirm', 'Nothing has changed yet', 'Credits: ' + f.lines.Credits, 'Your schedule after this change: ' + f.changes.join('; '), 'Time conflicts after: None',
      'Buttons: Confirm, Cancel'],
    mcp: ['Agent change.preview for the same change: allowed, credits 6 to 9, and the same version as the page carries (' + versionText(stored.version) + ')', 'Infra snapshot: version and every record unchanged']});

  await ui.press('Confirm');
  f = await ui.facts(); let after = await snapshot();
  const hist = mine(after.data).at(-1);
  assert.deepEqual([f.error, f.committed, f.heading, f.tags, f.lines.Confirmation, f.version, f.lines['Credits this term'], f.activity, f.receipts, f.nav['My schedule'], f.proposed],
    [false, 'enrollment.enroll', 'You are enrolled in HIST105 LEC 1', ['Saved'], after.data.receipts[0].id, dot(after.version), '9 of 16', ['Enrolled in HIST105 LEC 1'], [after.data.receipts[0].id], 3, null]);
  assert.deepEqual(after.version, {epoch: before.version.epoch, revision: before.version.revision + 1});
  assert.deepEqual([hist.section_ids, hist.enrolled_at, after.data.receipts.length], [['sec-hist105-lec1'], env.clock, 1]);
  const schedule = await agent.call(T('schedule.get'), {});
  assert.deepEqual([schedule.enrollments.map(e => e.code), schedule.credits], [['MATH221', 'STAT210', 'HIST105'], {enrolled: 9, limit: 16}]);
  await s.frame({action: 'Click "Confirm".',
    expected: 'One enrollment is saved, at the version the preview was computed at. The page says so in a sentence, shows the confirmation number, and lists the change among the changes the student made.',
    page: ['You are enrolled in HIST105 LEC 1, Saved', 'Confirmation ' + f.lines.Confirmation, 'Credits this term 9 of 16', 'Changes you made: ' + f.activity.join('; '), 'My schedule counts 3'],
    mcp: ['Infra snapshot: new enrollment ' + hist.id + ' (HIST105 LEC 1, enrolled_at ' + hist.enrolled_at + ')', 'Receipt: ' + receipt(after.data.receipts[0]),
      'Agent schedule.get: MATH221, STAT210, HIST105; credits 9 of 16', 'Version moved from revision ' + before.version.revision + ' to ' + after.version.revision]});

  await ui.reload(); await ui.nav('My schedule'); await ui.select('crs-hist105');
  f = await ui.facts();
  assert.deepEqual([f.view, f.heading, f.summary.Credits, f.lines['Enrolled on'], f.stamps['Enrolled on'], f.lines['LEC 1'], f.buttons],
    ['My schedule', 'HIST105 · World History Since 1500', '9 of 16', when(env.clock), env.clock, 'Fri 1:00–3:50 PM', ['Withdraw from HIST105']]);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [after.version, after.data], 'reloading and reading change nothing');
  await s.frame({action: 'Reload the page in the browser, open My schedule, click HIST105.',
    expected: 'The enrollment is still there after a reload, with the time it was stored at; reading changed nothing.',
    page: ['My schedule view, credits 9 of 16', 'HIST105: LEC 1 Fri 1:00–3:50 PM', 'Enrolled on ' + f.lines['Enrolled on'], 'Button: Withdraw from HIST105'],
    mcp: ['Infra snapshot: same version and same records as before the reload', 'The stored enrolled_at is ' + env.clock + ', the value behind the time on the page']});

  await ui.course('crs-econ101'); await ui.press('Enroll in LEC 1');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.lead, f.failures, f.reasons, f.buttons, f.writing, f.lines['New time conflicts']],
    ['Enroll in ECON101 LEC 1', ['Cannot be done'], 'This change cannot be made, and nothing has changed.', ['time_conflict'],
      ['Time conflict These classes would meet at the same time: ECON101 LEC 1 and MATH221 LEC 1.'], ['Close'], 0, 'ECON101 LEC 1 and MATH221 LEC 1']);
  await samePreview(env, f, {action: 'enroll', section_ids: ['sec-econ101-lec1']});
  await s.frame({action: 'Go to the Catalog and open ECON101 (it meets at the same time as MATH221 LEC 1), then click "Enroll in LEC 1".',
    expected: 'The preview says the change cannot be made and why, in words, naming the two classes. There is no Confirm button, so the refused change cannot be sent from the page.',
    page: ['Change review: Enroll in ECON101 LEC 1, Cannot be done', 'Time conflict: These classes would meet at the same time: ECON101 LEC 1 and MATH221 LEC 1.', 'New time conflicts: ECON101 LEC 1 and MATH221 LEC 1', 'Only button: Close'],
    mcp: ['Agent change.preview for the same change: not allowed, time_conflict, for sec-econ101-lec1 and sec-math221-lec1', 'Infra snapshot: version and every record unchanged']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [after.version, after.data]);

  await ui.press('Close');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.proposed, f.buttons, f.activity.length], ['Nothing to review', null, [], 1]);
  await ui.course('crs-cs310');
  f = await ui.facts();
  assert.deepEqual([f.lines.Prerequisites, f.lead], ['CS240 (not completed)', 'This course requires CS240, which you have not completed.']);
  await ui.press('Enroll in LEC 1');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.failures, f.reasons, f.buttons],
    ['Enroll in CS310 LEC 1', ['Cannot be done'], ['prerequisite_missing'], ['Prerequisite not completed This course requires CS240, which you have not completed.'], ['Close']]);
  await samePreview(env, f, {action: 'enroll', section_ids: ['sec-cs310-lec1']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [after.version, after.data]);
  await s.frame({action: 'Click "Close". Then go to the Catalog and open CS310, whose prerequisite the student has not completed, and click "Enroll in LEC 1".',
    expected: 'Closing leaves nothing behind. The course page states the missing prerequisite, and the preview refuses the enrollment for that reason, in words.',
    page: ['After Close: Nothing to review', 'Course detail of CS310: Prerequisites CS240 (not completed)', 'Change review: Enroll in CS310 LEC 1, Cannot be done', 'Prerequisite not completed: This course requires CS240, which you have not completed.', 'Only button: Close'],
    mcp: ['Agent change.preview for the same change: not allowed, prerequisite_missing', 'Infra snapshot: version and every record unchanged']});

  await ui.nav('My schedule'); await ui.select('crs-hist105'); await ui.press('Withdraw from HIST105');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.changes, f.lines.Credits, f.buttons],
    ['Withdraw from HIST105', ['Ready to confirm'], ['Kept MATH221 LEC 1', 'Kept STAT210 LEC 1', 'Removed HIST105 LEC 1'], '9 now, 6 after this change (limit 16)', ['Confirm', 'Cancel']]);
  await ui.justLooked();
  const outside = await agent.call(T('waitlist.join'), {section_ids: ['sec-psyc100-lec1'], expected_version: after.version, request_id: 'browser-outside-join'});
  assert.equal(outside.status, 'committed');
  const moved = await snapshot();
  await ui.press('Confirm');
  f = await ui.facts(); const stale = await snapshot();
  assert.deepEqual([f.alerts, f.tags, f.lead, f.buttons, f.writing, f.committed], [[NOT_STORED], ['Out of date'], 'This review is out of date, and nothing has been saved.', ['Review again', 'Cancel'], 0, null]);
  assert.deepEqual([stale.version, stale.data], [moved.version, moved.data], 'the confirmation of an outdated preview stored nothing');
  assert.deepEqual([stale.version.revision, stale.data.receipts.map(r => r.action), stale.data.enrollments.find(e => e.id === hist.id).status], [after.version.revision + 1, ['enrollment.enroll', 'waitlist.join'], 'enrolled']);
  await s.frame({action: 'Open My schedule, click HIST105 and click "Withdraw from HIST105". Then a separate Agent MCP client joins the PSYC100 waitlist, and "Confirm" is clicked at once, before the page has looked at the ledger again.',
    expected: 'The confirmation carries the version of the preview. The ledger has moved on, so the App answers stale_version: nothing is stored, and the page says in plain words that something changed and asks for a new review instead of offering Confirm again.',
    page: ['Out of date: This review is out of date, and nothing has been saved.', 'Something changed after you reviewed this, so nothing was saved. Review it again before confirming.', 'Buttons: Review again, Cancel (no Confirm)'],
    mcp: ['Infra snapshot: ' + versionText(stale.version) + ', moved only by the outside waitlist.join', hist.id + ' still enrolled; receipts: ' + stale.data.receipts.map(r => r.action).join(', ')]});

  await ui.press('Review again');
  f = await ui.facts();
  assert.deepEqual([f.alerts, f.tags, f.version, f.buttons, f.nav['Waitlists & offers']], [[], ['Ready to confirm'], dot(moved.version), ['Confirm', 'Cancel'], 2]);
  await ui.press('Confirm');
  f = await ui.facts(); const end = await snapshot();
  const gone = end.data.enrollments.find(e => e.id === hist.id);
  assert.deepEqual([f.error, f.committed, f.heading, f.lines['Credits this term'], f.nav['My schedule'], f.nav['Waitlists & offers']], [false, 'enrollment.withdraw', 'You withdrew from HIST105', '6 of 16', 2, 2]);
  assert.deepEqual([gone.status, gone.ended_at], ['withdrawn', env.clock]);
  const lecture = (await agent.call(T('course.get'), {id: 'crs-hist105'})).course.sections[0];
  assert.deepEqual([lecture.available, end.data.receipts.at(-1).action, end.data.receipts.filter(r => r.action === 'enrollment.withdraw').length, (await agent.call(T('schedule.get'), {})).credits.enrolled], [45, 'enrollment.withdraw', 1, 6]);
  await s.frame({action: 'Click "Review again", then "Confirm".',
    expected: 'The new preview is computed at the current version and shows the outside change (two waitlist entries). The withdrawal is then saved, once: the enrollment ends, its seat returns and the credits drop by 3.',
    page: ['You withdrew from HIST105, Saved', 'Confirmation ' + f.lines.Confirmation + '; credits this term 6 of 16', 'Waitlists & offers counts 2; My schedule counts 2', 'Changes you made and notices: ' + f.activity.join('; ')],
    mcp: ['Infra snapshot: ' + gone.id + ' is withdrawn, ended_at ' + gone.ended_at, 'Receipt: ' + receipt(end.data.receipts.at(-1)) + '; one withdrawal in all', 'Agent course.get: HIST105 LEC 1 has 45 seats free again',
      'Agent schedule.get: credits 6 of 16']});

  // A second run, where the answer to a confirmation is lost on its way back to the page.
  const other = await open(browser, 'gui-lost-answer');
  await other.ui.open(); await other.ui.course('crs-hist105'); await other.ui.press('Enroll in LEC 1');
  const start = await other.snapshot();
  const answer = await other.page.loseNextAnswer('enrollment.enroll');
  await other.page.clickButton('Confirm', '.detail'); await answer.lost; await other.page.settled();
  f = await other.ui.facts(); const kept = await other.snapshot();
  assert.deepEqual([f.alerts.map(a => a.split(':')[0]), f.tags, f.lead, f.buttons, f.committed, f.proposed],
    [['no_answer'], ['No answer received'], 'Your request was sent, and no answer came back.', ['Try again', 'Cancel'], null, 'enrollment.enroll']);
  assert.match(f.alerts[0], /We cannot tell whether this was saved/);
  // The request did reach the App: the ledger holds the enrollment and its receipt. The page claims neither that nor the opposite.
  assert.deepEqual([kept.version.revision, kept.data.enrollments.filter(e => e.course_id === 'crs-hist105').map(e => e.status), kept.data.receipts.map(r => r.action)],
    [start.version.revision + 1, ['enrolled'], ['enrollment.enroll']]);
  // The browser's own log line for the dropped response is the only error on this page.
  const dropped = other.page.errors.splice(0);
  assert.ok(dropped.length === 1 && /net::ERR_FAILED/.test(dropped[0]), dropped.join('\n'));
  await s.frame({action: 'In a second run: open HIST105 from the Catalog and click "Enroll in LEC 1". The browser is set to lose the next answer: the request reaches the App, and the page gets a network error instead of the response. Click "Confirm".',
    expected: 'The page shows neither success nor "not saved": it says it cannot tell and offers to try again. It does not offer Confirm as if nothing had been sent.',
    page: ['No answer received: Your request was sent, and no answer came back.', 'We cannot tell whether this was saved. Try again: the same request is sent once more', 'Buttons: Try again, Cancel', 'Neither "Saved" nor "Ready to confirm" is shown'],
    mcp: ['Infra snapshot: the enrollment was in fact stored (HIST105 enrolled, one receipt, revision ' + kept.version.revision + ')']}, other);

  await other.ui.press('Try again');
  f = await other.ui.facts(); const once = await other.snapshot();
  assert.deepEqual([f.committed, f.heading, f.lines.Confirmation, f.lines['Sent twice'], f.lines['Credits this term'], f.alerts, f.error],
    ['enrollment.enroll', 'You are enrolled in HIST105 LEC 1', kept.data.receipts[0].id, 'Saved once. This is the original confirmation.', '9 of 16', [], false]);
  assert.deepEqual([once.version, once.data], [kept.version, kept.data], 'asking again stored nothing more');
  // Core kept one result for that request ID and recorded one change; the second asking added nothing to either.
  const core = (await other.infra.call('env.snapshot')).snapshot;
  const results = Object.keys(core.receipts).filter(key => key.startsWith('request:')), changes = core.audit.filter(row => row.tool === T('enrollment.enroll') && row.state_changed);
  assert.deepEqual([results.length, changes.length, results[0], kept.data.receipts[0].request_id], [1, 1, 'request:' + changes[0].input.request_id, changes[0].input.request_id], 'one request, applied once');
  await s.frame({action: 'Click "Try again".',
    expected: 'The identical request is sent once more. The App recognises it and returns its original result, so the page shows the confirmation of the one enrollment and nothing is stored twice.',
    page: ['You are enrolled in HIST105 LEC 1, Saved', 'Confirmation ' + f.lines.Confirmation + '; credits this term 9 of 16', 'Sent twice: Saved once. This is the original confirmation.'],
    mcp: ['Infra snapshot: version and every record the same as before trying again', 'Core holds one stored result for that request ID and its audit shows one change', 'Exactly one HIST105 enrollment and one receipt']}, other);
  return env;
}

// ---- 2. Waitlist -----------------------------------------------------------------------
async function waitlist(browser) {
  const env = await open(browser, 'gui-waitlist'), {ui, agent, snapshot} = env;
  const s = sequence('waitlist', 'Join a waitlist, a lecture with a full lab, and leave',
    'Course detail, Change review & activity and Waitlists & offers views. Workflow 3 of the proposal (waitlists) from the page.', env);

  await ui.open(); await ui.course('crs-psyc100');
  let f = await ui.facts(); const before = await snapshot();
  assert.deepEqual([f.lead, f.lines['LEC 1 · Tue/Thu 4:00–5:20 PM'], f.options['LEC 1'], f.buttons[0]],
    ['This course is full. You can join its waitlist.', 'Full (100 seats)', {state: 'LEC 1 is full', buttons: ['Join waitlist for LEC 1']}, 'Join waitlist for LEC 1']);
  assert.ok(!f.buttons.includes('Enroll in LEC 1'));
  assert.deepEqual(before.data.waitlist_entries.filter(e => e.occupant_ref === 'stu-noor').map(e => e.course_id), ['crs-cs240']);
  assert.ok(![...before.data.enrollments, ...before.data.waitlist_entries].some(row => row.course_id === 'crs-psyc100'));
  await s.frame({action: 'Open the access link. In the Catalog, open PSYC100.',
    expected: 'PSYC100 is full. The page says so and offers the waitlist, not enrollment.',
    page: ['This course is full. You can join its waitlist.', 'LEC 1: LEC 1 is full, button Join waitlist for LEC 1 (no enrollment button)', 'LEC 1 · Tue/Thu 4:00–5:20 PM: Full (100 seats)'],
    mcp: ['Infra snapshot: the student has one waitlist entry (CS240) and no PSYC100 record']});

  await ui.press('Join waitlist for LEC 1');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.proposed, f.tags, f.lead, f.buttons], ['Join the waitlist for PSYC100 LEC 1', 'waitlist.join', ['Ready to confirm'], 'Nothing has changed yet.', ['Confirm', 'Cancel']]);
  assert.match(f.notes.join(' '), /This holds no seat and adds no credits/);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [before.version, before.data]);
  await s.frame({action: 'Click "Join waitlist for LEC 1".',
    expected: 'Joining a waitlist changes neither the schedule nor the credits, so the App has no preview for it. Change review says in words what confirming will do and asks for the confirmation.',
    page: ['Change review: Join the waitlist for PSYC100 LEC 1, Ready to confirm', 'What happens when you confirm: you join at the end of the waitlist; this holds no seat and adds no credits', 'Buttons: Confirm, Cancel'],
    mcp: ['Infra snapshot: version and every record unchanged']});

  await ui.press('Confirm');
  f = await ui.facts(); let after = await snapshot();
  const entry = after.data.waitlist_entries.at(-1);
  assert.deepEqual([f.error, f.committed, f.heading, f.nav['Waitlists & offers'], f.nav['My schedule']], [false, 'waitlist.join', 'You joined the waitlist for PSYC100 LEC 1', 2, 2]);
  assert.deepEqual([entry.occupant_ref, entry.section_ids, entry.status, entry.joined_at], ['stu-noor', ['sec-psyc100-lec1'], 'queued', env.clock]);
  assert.equal(mine(after.data).length, 2, 'a place in the queue is not an enrollment');
  let listed = await agent.call(T('waitlist.list'), {});
  assert.deepEqual([listed.entries.map(e => [e.code, e.rank]), (await agent.call(T('schedule.get'), {})).credits.enrolled], [[['CS240', 1], ['PSYC100', 1]], 6]);
  await s.frame({action: 'Click "Confirm".',
    expected: 'A waitlist entry is stored. It is not an enrollment: no seat is taken and no credits are added.',
    page: ['You joined the waitlist for PSYC100 LEC 1, Saved', 'Confirmation ' + f.lines.Confirmation, 'Waitlists & offers counts 2; My schedule still counts 2'],
    mcp: ['Infra snapshot: new entry ' + entry.id + ' (PSYC100 LEC 1, queued, joined_at ' + entry.joined_at + ')', 'Receipt: ' + receipt(after.data.receipts.at(-1)),
      'Still 2 enrollments; Agent schedule.get: credits 6 of 16', 'Agent waitlist.list: CS240 rank 1, PSYC100 rank 1']});

  await ui.course('crs-phys150');
  f = await ui.facts();
  assert.deepEqual([f.lines['LEC 1 · Tue/Thu 10:00–11:20 AM'], f.lines['LAB 1 · Wed 3:00–5:50 PM'], f.options['LEC 1 + LAB 1'], f.buttons[0]],
    ['30 of 90 seats open', 'Full (16 seats)', {state: 'LAB 1 is full', buttons: ['Join waitlist for LEC 1 + LAB 1']}, 'Join waitlist for LEC 1 + LAB 1']);
  await ui.press('Join waitlist for LEC 1 + LAB 1'); await ui.press('Confirm'); await ui.course('crs-phys150');
  f = await ui.facts(); after = await snapshot();
  const physics = (await agent.call(T('course.get'), {id: 'crs-phys150'})).course.sections;
  assert.deepEqual([f.error, f.options['LEC 1 + LAB 1'], f.lines['LEC 1 · Tue/Thu 10:00–11:20 AM']], [false, {state: 'You are on the waitlist, position 1', buttons: ['View waitlist']}, '30 of 90 seats open']);
  assert.deepEqual(physics.map(x => [x.label, x.available, x.held]), [['LEC 1', 30, 0], ['LAB 1', 0, 0]]);
  assert.deepEqual([after.data.waitlist_entries.at(-1).section_ids, after.data.waitlist_entries.at(-1).status, after.data.offers], [['sec-phys150-lec1', 'sec-phys150-lab1'], 'queued', []]);
  await s.frame({action: 'From the Catalog open PHYS150 (its lecture has seats, its only lab is full). Click "Join waitlist for LEC 1 + LAB 1", then "Confirm", and open PHYS150 again.',
    expected: 'The lecture and lab are taken together or not at all: the student waits for the pair and the free lecture seat is not held.',
    page: ['LEC 1 + LAB 1: You are on the waitlist, position 1', 'LEC 1 · Tue/Thu 10:00–11:20 AM: 30 of 90 seats open (unchanged)', 'LAB 1 · Wed 3:00–5:50 PM: Full (16 seats)'],
    mcp: ['Agent course.get: LEC 1 available 30, held 0; LAB 1 available 0, held 0', 'Infra snapshot: entry ' + after.data.waitlist_entries.at(-1).id + ' queued for both sections; no offer']});

  await ui.reload(); await ui.nav('Waitlists & offers'); await ui.select('crs-psyc100');
  f = await ui.facts();
  assert.deepEqual([f.view, f.summary['On waitlist'], f.summary['Seat offers open'], f.tags, f.lines.Position, f.lines.Joined, f.stamps.Joined, f.lines['Waiting for'], f.buttons],
    ['Waitlists & offers', '3 courses', '0', ['On waitlist'], '1', when(env.clock), env.clock, 'A seat in PSYC100 LEC 1', ['Leave waitlist']]);
  assert.deepEqual((await snapshot()).version, after.version);
  await s.frame({action: 'Reload the page, open Waitlists & offers, click PSYC100.',
    expected: 'After a reload the view lists the three entries with position, time joined and what each waits for.',
    page: ['Waitlists & offers: On waitlist 3 courses, Seat offers open 0', 'PSYC100 LEC 1: On waitlist, Position 1, Joined ' + f.lines.Joined, 'Waiting for: A seat in PSYC100 LEC 1', 'Button: Leave waitlist'],
    mcp: ['Infra snapshot: same version as before the reload', 'The stored joined_at is ' + env.clock + ', the value behind the time on the page']});

  await ui.press('Leave waitlist');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.buttons], ['Leave the waitlist for PSYC100 LEC 1', ['Ready to confirm'], ['Confirm', 'Cancel']]);
  await ui.press('Confirm');
  f = await ui.facts(); const end = await snapshot();
  const left = end.data.waitlist_entries.find(e => e.id === entry.id);
  assert.deepEqual([f.error, f.committed, f.heading, f.nav['Waitlists & offers']], [false, 'waitlist.leave', 'You left the waitlist for PSYC100 LEC 1', 2]);
  assert.deepEqual([left.status, left.end_reason, left.ended_at], ['left', 'left', env.clock]);
  listed = await agent.call(T('waitlist.list'), {});
  assert.deepEqual(listed.entries.map(e => e.code), ['CS240', 'PHYS150']);
  await s.frame({action: 'Click "Leave waitlist", then "Confirm".',
    expected: 'The entry is closed and leaves the list; the other two entries are untouched.',
    page: ['You left the waitlist for PSYC100 LEC 1, Saved', 'Confirmation ' + f.lines.Confirmation, 'Waitlists & offers counts 2'],
    mcp: ['Infra snapshot: ' + left.id + ' status left, ended_at ' + left.ended_at, 'Receipt: ' + receipt(end.data.receipts.at(-1)), 'Agent waitlist.list: CS240, PHYS150']});
  return env;
}

// ---- 3. A seat offer, accepted; and one declined --------------------------------------------
async function offer(browser) {
  const env = await open(browser, 'gui-offer'), {ui, agent, snapshot, apply} = env;
  const s = sequence('offer', 'A seat offer arrives from an Infra event and is accepted; another is declined',
    'Waitlists & offers, Change review & activity and My schedule views. Workflow 3 of the proposal (expiring seat offers) from the page, with the proposal\'s own event evt-0007.', env);

  await ui.open(); await ui.nav('Waitlists & offers');
  let f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.lines.Position, f.lines['Waiting for'], f.buttons, f.summary['Seat offers open']], ['CS240 · Data Structures', ['On waitlist'], '1', 'A seat in CS240 LAB 1', ['Leave waitlist'], '0']);
  assert.deepEqual([(await snapshot()).data.offers, (await snapshot()).now], [[], env.clock]);
  await s.frame({action: 'Open the access link and open Waitlists & offers.',
    expected: 'The student is first on the waitlist for CS240 LEC 1 + LAB 1; the lab is full; no offer yet.',
    page: ['CS240 LEC 1 + LAB 1: On waitlist, Position 1', 'Waiting for: A seat in CS240 LAB 1', 'Seat offers open 0'],
    mcp: ['Infra snapshot: no offers; clock ' + env.clock]});

  assert.equal((await apply(EVT_0007)).status, 'committed');
  // Nothing is touched. The page looks at the ledger every few seconds, finds it newer than what it shows and reads everything again.
  await ui.shows(() => document.querySelector('.detail [data-offer]') !== null, 'the page to show the seat offer by itself');
  f = await ui.facts(); const offered = await snapshot();
  assert.deepEqual([f.tags, f.offerUntil, f.lines['Waiting for'], f.summary['Seat offers open'], f.buttons, f.error],
    [['Seat offered'], DEADLINE, 'Nothing: the seats are ready', '1', ['Accept seat', 'Decline', 'Leave waitlist'], false]);
  assert.ok(f.notes.join(' ').includes('Accept or decline it by ' + when(DEADLINE) + '. It is not an enrollment yet'), f.notes.join(' | '));
  assert.deepEqual(offered.data.receipts, [], 'looking wrote nothing');
  const live = offered.data.offers[0];
  assert.deepEqual([live.entry_id, live.status, live.held_section_ids, live.expires_at, offered.now], ['wl-noor-cs240', 'live', ['sec-cs240-lec1', 'sec-cs240-lab1'], DEADLINE, EVT_0007.at]);
  let lab = (await agent.call(T('course.get'), {id: 'crs-cs240'})).course.sections.find(x => x.id === 'sec-cs240-lab1');
  assert.deepEqual([lab.available, lab.held, (await agent.call(T('schedule.get'), {})).credits.enrolled], [0, 1, 6]);
  await s.frame({action: 'Through the Infra MCP connection, apply the proposal\'s event evt-0007 (a competitor withdraws from CS240). On the page, touch nothing and wait a few seconds.',
    expected: 'The freed seat is offered to the first eligible entry and held until the deadline; the offer is not an enrollment. The page looks at the ledger every few seconds; it finds it newer than what it shows and reads it again by itself, so the student is not left with the old waitlist entry and a button that would act on it. The offer and its two answers stand at the top of the view.',
    page: ['CS240 LEC 1 + LAB 1: Seat offered', 'A seat is being held for you. Accept or decline it by ' + when(DEADLINE), 'Seat offers open 1', 'Buttons: Accept seat, Decline, Leave waitlist'],
    mcp: ['Infra snapshot: offer ' + live.id + ' live for ' + live.entry_id + ', holds a seat in CS240 LEC 1 and LAB 1 until ' + live.expires_at + ', the value behind the time on the page', 'Agent course.get: LAB 1 available 0, held 1',
      'Agent schedule.get: credits still 6 of 16', 'Clock moved to the event\'s time ' + offered.now]});

  await ui.press('Accept seat');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.proposed, f.changes, f.buttons], ['Accept the seat in CS240 LEC 1 + LAB 1', 'offer.accept', ['Kept MATH221 LEC 1', 'Kept STAT210 LEC 1', 'Added CS240 LEC 1 + LAB 1'], ['Confirm', 'Cancel']]);
  await samePreview(env, f, {action: 'accept_offer', id: 'off-6'});
  assert.deepEqual((await snapshot()).data, offered.data);
  await s.frame({action: 'Click "Accept seat".',
    expected: 'Accepting is judged as the enrollment it stands for: the preview shows CS240 added with both sections and the credits after it. Nothing is stored yet.',
    page: ['Change review: Accept the seat in CS240 LEC 1 + LAB 1, Ready to confirm', 'Credits: ' + f.lines.Credits, 'Your schedule after this change: ' + f.changes.join('; '), 'Buttons: Confirm, Cancel'],
    mcp: ['Agent change.preview (accept_offer off-6): allowed, credits 6 to 10, same version', 'Infra snapshot: records unchanged; offer off-6 still live']});

  await ui.press('Confirm');
  f = await ui.facts(); const accepted = await snapshot();
  const cs240 = mine(accepted.data).at(-1);
  assert.deepEqual([f.error, f.committed, f.heading, f.lines['Credits this term'], f.nav['Waitlists & offers'], f.nav['My schedule']], [false, 'offer.accept', 'You accepted the seat in CS240 LEC 1 + LAB 1', '10 of 16', 0, 3]);
  assert.deepEqual([cs240.section_ids, cs240.enrolled_at, accepted.data.offers[0].status, accepted.data.waitlist_entries[0].status],
    [['sec-cs240-lec1', 'sec-cs240-lab1'], EVT_0007.at, 'accepted', 'fulfilled']);
  assert.deepEqual([f.activity, f.activityKinds, f.receipts], [['Accepted a seat in CS240 LEC 1 + LAB 1', 'Seat offered · CS240'], ['offer.accept', 'offer_issued'], [accepted.data.receipts.at(-1).id]]);
  await s.frame({action: 'Click "Confirm".',
    expected: 'The offer becomes an enrollment in both sections at once; the entry is fulfilled and leaves the waitlist. The activity list holds the notice of the offer and the acceptance.',
    page: ['You accepted the seat in CS240 LEC 1 + LAB 1, Saved', 'Confirmation ' + f.lines.Confirmation + '; credits this term 10 of 16', 'Waitlists & offers counts 0; My schedule counts 3', 'Activity list: ' + f.activity.join('; ')],
    mcp: ['Infra snapshot: new enrollment ' + cs240.id + ' (CS240 LEC 1 + LAB 1, enrolled_at ' + cs240.enrolled_at + ')', 'Offer ' + live.id + ' accepted; entry wl-noor-cs240 fulfilled',
      'Receipt: ' + receipt(accepted.data.receipts.at(-1))]});

  await ui.reload(); await ui.nav('My schedule'); await ui.select('crs-cs240');
  f = await ui.facts();
  lab = (await agent.call(T('course.get'), {id: 'crs-cs240'})).course.sections.find(x => x.id === 'sec-cs240-lab1');
  assert.deepEqual([f.summary.Credits, f.summary['Time conflicts'], f.lines['LEC 1'], f.lines['LAB 1'], f.stamps['Enrolled on']], ['10 of 16', 'None', 'Mon/Wed 1:00–2:20 PM', 'Fri 9:00–10:50 AM', EVT_0007.at]);
  assert.deepEqual([lab.available, lab.held], [0, 0], 'the held seat became the student\'s seat');
  assert.deepEqual((await snapshot()).version, accepted.version);
  await s.frame({action: 'Reload the page, open My schedule, click CS240.',
    expected: 'CS240 is on the schedule with both sections; credits are 10 of 16; the hold is gone because the seat is now taken.',
    page: ['My schedule: credits 10 of 16, no time conflicts', 'CS240: LEC 1 Mon/Wed 1:00–2:20 PM, LAB 1 Fri 9:00–10:50 AM', 'Enrolled on ' + f.lines['Enrolled on']],
    mcp: ['Agent course.get: LAB 1 available 0, held 0', 'Infra snapshot: same version as before the reload; enrolled_at ' + EVT_0007.at]});

  // A second run, where the same offer is declined.
  const other = await open(browser, 'gui-offer-declined');
  assert.equal((await other.apply(EVT_0007)).status, 'committed');
  await other.ui.open(); await other.ui.nav('Waitlists & offers'); await other.ui.press('Decline');
  f = await other.ui.facts();
  assert.deepEqual([f.heading, f.tags, f.buttons], ['Decline the seat in CS240 LEC 1 + LAB 1', ['Ready to confirm'], ['Confirm', 'Cancel']]);
  assert.match(f.notes.join(' '), /Declining gives up the seat being held for you and takes you off this waitlist/);
  await other.ui.press('Confirm');
  f = await other.ui.facts(); const declined = await other.snapshot();
  assert.deepEqual([f.error, f.committed, f.heading, f.nav['Waitlists & offers'], f.nav['My schedule']], [false, 'offer.decline', 'You declined the seat in CS240 LEC 1 + LAB 1', 0, 2]);
  assert.deepEqual(declined.data.offers.map(o => [o.entry_id, o.status]), [['wl-noor-cs240', 'declined'], ['wl-synthetic-021-cs240', 'live']]);
  assert.deepEqual([declined.data.waitlist_entries[0].status, declined.data.waitlist_entries[0].end_reason, mine(declined.data).length], ['declined', 'declined', 2]);
  await s.frame({action: 'In a second run with the same offer: open Waitlists & offers, click "Decline", then "Confirm".',
    expected: 'Declining closes the offer, releases its seat and takes the entry off the waitlist; the seat is offered to the next entry. The student has no enrollment from it.',
    page: ['You declined the seat in CS240 LEC 1 + LAB 1, Saved', 'Confirmation ' + f.lines.Confirmation, 'Waitlists & offers counts 0; My schedule still counts 2'],
    mcp: ['Infra snapshot: offer off-6 declined, entry wl-noor-cs240 declined', 'A new live offer for the next entry wl-synthetic-021-cs240', 'Receipt: ' + receipt(declined.data.receipts.at(-1))]}, other);
  return env;
}

// ---- 4. A seat offer that expires ---------------------------------------------------------
async function expiry(browser) {
  const env = await open(browser, 'gui-expiry'), {ui, agent, infra, snapshot, apply} = env;
  const s = sequence('expiry', 'A seat offer reaches its deadline and expires',
    'Waitlists & offers and Change review & activity views. The deadline rule of workflow 3: at the deadline an offer can be neither accepted nor declined, and the hold stays until the expiry event.', env);

  assert.equal((await apply(EVT_0007)).status, 'committed');
  await ui.open(); await ui.nav('Waitlists & offers'); await ui.press('Accept seat');
  let f = await ui.facts(); const offered = await snapshot();
  assert.deepEqual([f.heading, f.tags, f.buttons, f.version], ['Accept the seat in CS240 LEC 1 + LAB 1', ['Ready to confirm'], ['Confirm', 'Cancel'], dot(offered.version)]);
  assert.deepEqual(offered.data.offers.map(o => [o.id, o.status, o.expires_at]), [['off-6', 'live', DEADLINE]]);
  await s.frame({action: 'After evt-0007 has been applied through Infra, open the access link, open Waitlists & offers and click "Accept seat".',
    expected: 'Before the deadline the acceptance is allowed.',
    page: ['Change review: Accept the seat in CS240 LEC 1 + LAB 1, Ready to confirm', 'Buttons: Confirm, Cancel'],
    mcp: ['Infra snapshot: offer off-6 live, expires_at ' + DEADLINE + '; clock ' + offered.now, 'The preview on the page was computed at ' + versionText(offered.version)]});

  await ui.justLooked();
  const tick = await infra.call('env.advance_time', {request_id: 'browser-clock', expected_version: offered.version, virtual_now: DEADLINE});
  assert.equal(tick.advanced, true);
  const atDeadline = await snapshot();
  assert.deepEqual(atDeadline.data, offered.data, 'advancing the clock alone changes no record');
  await ui.press('Confirm');
  f = await ui.facts();
  assert.deepEqual([f.alerts, f.tags, f.buttons, f.committed], [[NOT_STORED], ['Out of date'], ['Review again', 'Cancel'], null]);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data, (await snapshot()).now], [atDeadline.version, atDeadline.data, DEADLINE]);
  await s.frame({action: 'Through Infra, advance the clock to the deadline without applying the expiry event. Then click "Confirm" on the preview made before the clock moved.',
    expected: 'A later clock is a later ledger version, so the confirmation of the earlier preview is refused as stale and nothing is stored.',
    page: ['Out of date: This review is out of date, and nothing has been saved.', 'Something changed after you reviewed this, so nothing was saved. Review it again before confirming.', 'Buttons: Review again, Cancel (no Confirm)'],
    mcp: ['Infra snapshot: clock ' + atDeadline.now + '; records identical to before the click; offer off-6 still live']});

  await ui.press('Review again');
  f = await ui.facts();
  assert.deepEqual([f.tags, f.failures, f.reasons, f.buttons, f.writing],
    [['Cannot be done'], ['offer_expired'], ['Offer deadline passed The deadline for this seat offer has passed, so it can no longer be accepted or declined.'], ['Close'], 0]);
  await samePreview(env, f, {action: 'accept_offer', id: 'off-6'});
  const listed = await agent.call(T('waitlist.list'), {});
  assert.deepEqual(listed.offers.map(o => [o.id, o.expired]), [['off-6', true]]);
  // The refusal is the App's rule, not only a missing button: the same answers sent straight through MCP are refused too.
  const direct = [];
  for (const name of ['offer.accept', 'offer.decline']) direct.push((await agent.call(T(name), {id: 'off-6', expected_version: listed.version, request_id: 'browser-late-' + name})).status);
  assert.deepEqual(direct, ['offer_expired', 'offer_expired']);
  assert.deepEqual((await snapshot()).data, offered.data, 'reads and refused answers left the ledger as it was');
  await s.frame({action: 'Click "Review again".',
    expected: 'At the deadline the App no longer allows the acceptance. The preview says so in words and there is nothing to confirm.',
    page: ['Change review: Cannot be done', 'Offer deadline passed: The deadline for this seat offer has passed, so it can no longer be accepted or declined.', 'Only button: Close'],
    mcp: ['Agent change.preview (accept_offer off-6): not allowed, offer_expired', 'Agent offer.accept and offer.decline sent directly: ' + direct.join(', '), 'Infra snapshot: records identical to before the deadline']});

  await ui.press('Close'); await ui.nav('Waitlists & offers');
  f = await ui.facts();
  assert.deepEqual([f.tags, f.offerUntil, f.summary['Seat offers open'], f.summary['Offers past their deadline'], f.buttons],
    [['Offer deadline passed'], DEADLINE, '0', '1', ['Leave waitlist']]);
  assert.match(f.notes.join(' '), /can no longer be accepted or declined/);
  let lab = (await agent.call(T('course.get'), {id: 'crs-cs240'})).course.sections.find(x => x.id === 'sec-cs240-lab1');
  assert.deepEqual([lab.available, lab.held], [0, 1]);
  await s.frame({action: 'Click "Close" and open Waitlists & offers.',
    expected: 'The offer can no longer be answered: the page says the deadline passed and offers neither acceptance nor declining. The seat stays held until the expiry is processed.',
    page: ['CS240 LEC 1 + LAB 1: Offer deadline passed', 'The deadline for this seat offer has passed. It ended on ' + when(DEADLINE), 'Seat offers open 0; Offers past their deadline 1', 'Only button: Leave waitlist'],
    mcp: ['Agent waitlist.list: off-6 expired true', 'Agent course.get: LAB 1 available 0, held 1 (hold kept)']});

  assert.equal((await apply(EVT_0015)).status, 'committed');
  await ui.refresh();
  f = await ui.facts(); const end = await snapshot();
  assert.deepEqual([f.view, f.nav['Waitlists & offers'], f.summary['On waitlist'], f.summary['Seat offers open'], f.empty, f.buttons], ['Waitlists & offers', 0, '0 courses', '0', 'You are not on a waitlist', ['Browse courses']]);
  assert.deepEqual(end.data.offers.map(o => [o.entry_id, o.status]), [['wl-noor-cs240', 'expired'], ['wl-synthetic-021-cs240', 'live']]);
  const none = await agent.call(T('waitlist.list'), {});
  assert.deepEqual([none.entries, none.offers], [[], []]);
  await s.frame({action: 'Through Infra, apply the proposal\'s event evt-0015 (offers.expire) at the deadline. Click "Refresh".',
    expected: 'The expired offer is closed, its hold is released and the seat is offered to the next eligible entry. The student is no longer on a waitlist, and the view says so and says what to do, instead of showing an empty list.',
    page: ['Waitlists & offers counts 0', 'On waitlist 0 courses; Seat offers open 0', 'You are not on a waitlist. When a course is full, you can join its waitlist from Course detail.', 'Button: Browse courses'],
    mcp: ['Infra snapshot: off-6 expired; a new live offer for the next entry wl-synthetic-021-cs240', 'Agent waitlist.list: no entries and no offers for this student']});
  await ui.nav('Change review & activity');
  f = await ui.facts();
  const notices = (await agent.call(T('activity.list'), {})).notices.map(n => n.kind + ' (' + n.refs.event_id + ')');
  assert.deepEqual([notices, f.activity, f.activityKinds, f.heading, f.summary['Changes you made'], f.summary.Notices],
    [['offer_issued (evt-0007)', 'offer_expired (evt-0015)'], ['Seat offer expired · CS240', 'Seat offered · CS240'], ['offer_expired', 'offer_issued'], 'Nothing to review', '0', '2']);
  assert.deepEqual((await agent.call(T('schedule.get'), {})).credits, {enrolled: 6, limit: 16});
  await s.frame({action: 'Open Change review & activity.',
    expected: 'There is nothing to review, and the view says where a change is started. Both notices are in the activity list, in words; the student has no enrollment from the offer.',
    page: ['Nothing to review', 'Activity list: ' + f.activity.join('; '), 'Changes you made 0, Notices 2'],
    mcp: ['Agent activity.list notices: ' + notices.join(', '), 'Agent schedule.get: credits 6 of 16']});
  return env;
}

// ---- 5. Swap ---------------------------------------------------------------------------
async function swap(browser) {
  const env = await open(browser, 'gui-swap', {scenario: 'swaps'}), {ui, agent, snapshot, apply} = env;
  const s = sequence('swap', 'Swap at once, wait to swap while keeping the place, accept a swap offer, swap one course for another, and a refused swap',
    'My schedule, Course detail, Waitlists & offers and Change review & activity views. Workflow 4 of the proposal (immediate and waitlisted swaps that keep the original place) from the page, on the packaged scenario seed for another account.', env);

  await ui.open(); await ui.nav('My schedule'); await ui.select('crs-math221');
  let f = await ui.facts(); const before = await snapshot();
  assert.deepEqual([f.summary.Credits, f.lines['LEC 1'], f.options['LEC 2'], f.buttons],
    ['10 of 16', 'Mon/Wed 10:00–11:20 AM', {state: 'Seats open', buttons: ['Swap to LEC 2']}, ['Swap to LEC 2', 'Withdraw from MATH221']]);
  assert.equal((await agent.call(T('record.get'), {})).student.name, 'Tomas Lindqvist');
  assert.deepEqual(codes(before.data, mine(before.data)), ['MATH221 LEC 1', 'ENGL210 LEC 1', 'PHYS150 LEC 1 + LAB 2']);
  await ui.press('Swap to LEC 2');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.changes, f.lines.Credits, f.buttons],
    ['Swap MATH221 to LEC 2', ['Removed MATH221 LEC 1', 'Kept ENGL210 LEC 1', 'Kept PHYS150 LEC 1 + LAB 2', 'Added MATH221 LEC 2'], '10 now, 10 after this change (limit 16)', ['Confirm', 'Cancel']]);
  await samePreview(env, f, {action: 'swap', id: 'enr-tomas-math221', section_ids: ['sec-math221-lec2']});
  await s.frame({action: 'Load the packaged scenario seed "swaps" through Infra and open the access link. Open My schedule, click MATH221 and click "Swap to LEC 2".',
    expected: 'The page shows this account\'s ledger. LEC 2 has seats, so the swap can be made at once; the preview shows one section removed and one added, with the credits unchanged.',
    page: ['Change review: Swap MATH221 to LEC 2, Ready to confirm', 'Your schedule after this change: ' + f.changes.join('; '), 'Credits: ' + f.lines.Credits],
    mcp: ['Agent record.get: the account is Tomas Lindqvist (' + env.account + ')', 'Infra snapshot: enrollments ' + codes(before.data, mine(before.data)).join(', '), 'Agent change.preview for the same swap: allowed, credits 10 to 10']});

  await ui.press('Confirm');
  f = await ui.facts(); let after = await snapshot();
  const oldMath = after.data.enrollments.find(e => e.id === 'enr-tomas-math221'), newMath = mine(after.data).find(e => e.course_id === 'crs-math221');
  assert.deepEqual([f.error, f.committed, f.heading, f.lines.Replaced, f.lines['Credits this term']], [false, 'enrollment.swap', 'You swapped MATH221 to LEC 2', 'MATH221 LEC 1', '10 of 16']);
  assert.deepEqual([oldMath.status, newMath.section_ids, mine(after.data).filter(e => e.course_id === 'crs-math221').length], ['swapped_out', ['sec-math221-lec2'], 1]);
  assert.deepEqual(after.version, {epoch: before.version.epoch, revision: before.version.revision + 1}, 'one commit for the whole swap');
  await s.frame({action: 'Click "Confirm".',
    expected: 'One commit ends the old enrollment and creates the new one; credits do not change and there is never a moment with two or with none.',
    page: ['You swapped MATH221 to LEC 2, Saved', 'Replaced: MATH221 LEC 1', 'Credits this term 10 of 16'],
    mcp: ['Infra snapshot: ' + oldMath.id + ' is swapped_out; new enrollment ' + newMath.id + ' (MATH221 LEC 2)', 'Exactly one live MATH221 enrollment',
      'Receipt: ' + receipt(after.data.receipts.at(-1)), 'Version moved by exactly one']});

  await ui.nav('My schedule'); await ui.select('crs-engl210');
  f = await ui.facts();
  assert.deepEqual([f.lines['LEC 1'], f.options['LEC 2'], f.buttons],
    ['Tue/Thu 11:30 AM–12:50 PM', {state: 'LEC 2 is full. You keep your current sections while you wait.', buttons: ['Wait to swap to LEC 2']}, ['Wait to swap to LEC 2', 'Withdraw from ENGL210']]);
  await ui.press('Wait to swap to LEC 2');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.buttons], ['Wait to swap ENGL210 to LEC 2', ['Ready to confirm'], ['Confirm', 'Cancel']]);
  assert.match(f.notes.join(' '), /You keep your current enrollment \(ENGL210 LEC 1\) until the swap goes through/);
  await ui.press('Confirm'); await ui.nav('My schedule'); await ui.select('crs-engl210');
  f = await ui.facts(); after = await snapshot();
  const pending = after.data.waitlist_entries.at(-1), english = after.data.enrollments.find(e => e.id === 'enr-tomas-engl210');
  assert.deepEqual([f.error, f.tags.includes('Swap pending'), f.lines['LEC 1'], f.summary.Credits, f.nav['Waitlists & offers']], [false, true, 'Tue/Thu 11:30 AM–12:50 PM', '10 of 16', 2]);
  assert.deepEqual([pending.section_ids, pending.swap_from_enrollment_id, pending.status, english.status], [['sec-engl210-lec2'], 'enr-tomas-engl210', 'queued', 'enrolled']);
  assert.match(f.notes.join(' '), /You are waiting to move to ENGL210 LEC 2\. You keep this enrollment until the swap is saved/);
  await s.frame({action: 'Open My schedule and click ENGL210 (its other lecture is full). Click "Wait to swap to LEC 2", then "Confirm", and open ENGL210 in My schedule again.',
    expected: 'A pending swap is queued. The current ENGL210 enrollment is kept until the replacement is saved.',
    page: ['ENGL210 tagged Swap pending; still LEC 1 Tue/Thu 11:30 AM–12:50 PM', 'Swap pending: You are waiting to move to ENGL210 LEC 2. You keep this enrollment until the swap is saved', 'Credits still 10 of 16'],
    mcp: ['Infra snapshot: entry ' + pending.id + ' queued for ENGL210 LEC 2, swap_from_enrollment_id ' + pending.swap_from_enrollment_id, 'enr-tomas-engl210 still enrolled',
      'Receipt: ' + receipt(after.data.receipts.at(-1))]});

  await ui.nav('Waitlists & offers'); await ui.select('crs-phys150');
  f = await ui.facts();
  assert.deepEqual([f.tags, f.offerUntil, f.buttons], [['Seat offered', 'Swap'], '2026-01-15T10:00:00-05:00', ['Accept seat', 'Decline', 'Leave waitlist']]);
  assert.match(f.notes.join(' '), /Accepting a seat replaces your current PHYS150 \(LEC 1 \+ LAB 2\)\. Until then you keep it/);
  const swapOffer = after.data.offers.find(o => o.id === 'off-9'), swapEntry = after.data.waitlist_entries.find(e => e.id === 'wl-5');
  assert.deepEqual([swapOffer.status, swapOffer.held_section_ids, swapOffer.entry_id, swapEntry.swap_from_enrollment_id, after.data.enrollments.find(e => e.id === 'enr-tomas-phys150').status],
    ['live', ['sec-phys150-lab1'], 'wl-5', 'enr-tomas-phys150', 'enrolled']);
  const labsBefore = (await agent.call(T('course.get'), {id: 'crs-phys150'})).course.sections.filter(x => x.label.startsWith('LAB')).map(x => x.label + ' available ' + x.available + ', held ' + x.held);
  assert.deepEqual(labsBefore, ['LAB 1 available 0, held 1', 'LAB 2 available 2, held 0']);
  await ui.press('Accept seat');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.changes.filter(c => /PHYS150/.test(c)), f.lines.Credits],
    ['Accept the seat in PHYS150 LEC 1 + LAB 1', ['Removed PHYS150 LEC 1 + LAB 2', 'Added PHYS150 LEC 1 + LAB 1'], '10 now, 10 after this change (limit 16)']);
  await samePreview(env, f, {action: 'accept_offer', id: 'off-9'});
  await s.frame({action: 'Open Waitlists & offers, click PHYS150 and click "Accept seat".',
    expected: 'The seed carries a live offer on a pending swap: a seat in LAB 1 is held while the student still holds LEC 1 + LAB 2. The preview shows the lab replaced and the lecture kept, with the credits unchanged.',
    page: ['Change review: Accept the seat in PHYS150 LEC 1 + LAB 1, Ready to confirm', 'Your schedule after this change includes: Removed PHYS150 LEC 1 + LAB 2; Added PHYS150 LEC 1 + LAB 1', 'Credits: ' + f.lines.Credits],
    mcp: ['Infra snapshot: offer off-9 live for entry wl-5 (swap from enr-tomas-phys150), holds PHYS150 LAB 1', 'enr-tomas-phys150 (LEC 1 + LAB 2) still enrolled', 'Agent course.get: ' + labsBefore.join('; ')]});

  await ui.press('Confirm');
  f = await ui.facts(); after = await snapshot();
  const oldPhys = after.data.enrollments.find(e => e.id === 'enr-tomas-phys150'), newPhys = mine(after.data).find(e => e.course_id === 'crs-phys150');
  assert.deepEqual([f.error, f.committed, f.lines.Replaced, oldPhys.status, newPhys.section_ids, mine(after.data).filter(e => e.course_id === 'crs-phys150').length, after.data.offers.find(o => o.id === 'off-9').status],
    [false, 'offer.accept', 'PHYS150 LEC 1 + LAB 2', 'swapped_out', ['sec-phys150-lec1', 'sec-phys150-lab1'], 1, 'accepted']);
  const labs = (await agent.call(T('course.get'), {id: 'crs-phys150'})).course.sections.filter(x => x.label.startsWith('LAB')).map(x => x.label + ' available ' + x.available + ', held ' + x.held);
  assert.deepEqual([(await agent.call(T('schedule.get'), {})).credits, labs], [{enrolled: 10, limit: 16}, ['LAB 1 available 0, held 0', 'LAB 2 available 3, held 0']]);
  await s.frame({action: 'Click "Confirm".',
    expected: 'The replacement is saved and only then the original ends: PHYS150 is now LEC 1 + LAB 1, once, with the same credits; the old lab seat is free again.',
    page: ['You accepted the seat in PHYS150 LEC 1 + LAB 1, Saved', 'Replaced: PHYS150 LEC 1 + LAB 2', 'Credits this term 10 of 16'],
    mcp: ['Infra snapshot: ' + oldPhys.id + ' is swapped_out; new enrollment ' + newPhys.id + ' (PHYS150 LEC 1 + LAB 1); offer off-9 accepted', 'Exactly one live PHYS150 enrollment',
      'Agent course.get after: ' + labs.join('; '), 'Agent schedule.get: credits 10 of 16']});

  // One course for another: ENGL210, which has a pending swap, is given up for HIST105.
  await ui.course('crs-hist105');
  f = await ui.facts();
  assert.deepEqual(Object.keys(f.options).filter(k => k.startsWith('Give up')), ['Give up ENGL210 LEC 1', 'Give up MATH221 LEC 2', 'Give up PHYS150 LEC 1 + LAB 1']);
  await ui.press('Swap for LEC 1', '[data-replace="enr-tomas-engl210"]');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.lines['Pending swaps this cancels'], f.cancels, f.lines.Credits],
    ['Swap ENGL210 for HIST105 LEC 1', ['Ready to confirm'], 'Your pending swap to ENGL210 LEC 2', pending.id, '10 now, 10 after this change (limit 16)']);
  assert.deepEqual(f.changes.filter(c => /ENGL210|HIST105/.test(c)), ['Removed ENGL210 LEC 1', 'Added HIST105 LEC 1']);
  await samePreview(env, f, {action: 'swap', id: 'enr-tomas-engl210', section_ids: ['sec-hist105-lec1']});
  await s.frame({action: 'From the Catalog open HIST105 and, on the line "Give up ENGL210 LEC 1", click "Swap for LEC 1".',
    expected: 'A swap can replace an enrollment in another course. The preview shows ENGL210 removed and HIST105 added, and names the pending swap that giving up ENGL210 would cancel.',
    page: ['Change review: Swap ENGL210 for HIST105 LEC 1, Ready to confirm', 'Removed ENGL210 LEC 1; Added HIST105 LEC 1', 'Pending swaps this cancels: Your pending swap to ENGL210 LEC 2', 'Credits: ' + f.lines.Credits],
    mcp: ['Agent change.preview for the same swap: allowed, cancels ' + pending.id + ', the entry the page names', 'Infra snapshot: nothing stored yet; ' + pending.id + ' still queued']});
  assert.equal((await snapshot()).data.waitlist_entries.find(e => e.id === pending.id).status, 'queued');

  await ui.press('Confirm');
  f = await ui.facts(); after = await snapshot();
  const cancelled = after.data.waitlist_entries.find(e => e.id === pending.id);
  assert.deepEqual([f.error, f.committed, f.lines.Replaced, f.nav['Waitlists & offers']], [false, 'enrollment.swap', 'ENGL210 LEC 1', 0]);
  assert.deepEqual([codes(after.data, mine(after.data)), cancelled.status, cancelled.end_reason, after.data.enrollments.find(e => e.id === 'enr-tomas-engl210').status],
    [['MATH221 LEC 2', 'PHYS150 LEC 1 + LAB 1', 'HIST105 LEC 1'], 'cancelled', 'source_swapped', 'swapped_out']);
  assert.ok(f.activity.includes('Pending swap cancelled · ENGL210') && f.activityKinds.includes('swap_cancelled'));
  await s.frame({action: 'Click "Confirm".',
    expected: 'One commit gives up ENGL210 and takes HIST105. The pending swap that depended on ENGL210 is cancelled and the student is told in a notice.',
    page: ['You swapped ENGL210 for HIST105 LEC 1, Saved', 'Replaced: ENGL210 LEC 1', 'Waitlists & offers counts 0', 'Activity list includes: Pending swap cancelled · ENGL210'],
    mcp: ['Infra snapshot: enrollments ' + codes(after.data, mine(after.data)).join(', '), 'enr-tomas-engl210 is swapped_out; entry ' + cancelled.id + ' cancelled (' + cancelled.end_reason + ')',
      'Receipt: ' + receipt(after.data.receipts.at(-1))]});

  // An Infra event moves MATH221 LEC 1 onto the time of PHYS150 LEC 1, which the student holds.
  const moved = event('evt-browser-reschedule', '2026-01-14T12:30:00-05:00', 'section.reschedule', {section_id: 'sec-math221-lec1', meetings: [{days: ['TUE', 'THU'], start: '10:00', end: '11:20'}]});
  assert.equal((await apply(moved)).status, 'committed');
  await ui.nav('My schedule'); await ui.select('crs-math221');
  f = await ui.facts(); const held = await snapshot();
  assert.deepEqual([f.options['LEC 1'], f.lines['LEC 2']], [{state: 'Seats open', buttons: ['Swap to LEC 1']}, 'Tue/Thu 8:30–9:50 AM']);
  await ui.press('Swap to LEC 1');
  f = await ui.facts(); const end = await snapshot();
  assert.deepEqual([f.heading, f.tags, f.failures, f.reasons, f.buttons, f.lines['New time conflicts']],
    ['Swap MATH221 to LEC 1', ['Cannot be done'], ['time_conflict'], ['Time conflict These classes would meet at the same time: MATH221 LEC 1 and PHYS150 LEC 1.'], ['Close'], 'MATH221 LEC 1 and PHYS150 LEC 1']);
  await samePreview(env, f, {action: 'swap', id: newMath.id, section_ids: ['sec-math221-lec1']});
  assert.deepEqual([end.version, end.data], [held.version, held.data], 'the refused swap changed nothing');
  assert.deepEqual(codes(end.data, mine(end.data).filter(e => e.course_id === 'crs-math221')), ['MATH221 LEC 2']);
  assert.deepEqual(end.data.sections.find(x => x.id === 'sec-math221-lec1').history.map(h => h.event_id), [moved.event_id]);
  await s.frame({action: 'Through Infra, apply a section.reschedule event that moves MATH221 LEC 1 onto the time of PHYS150 LEC 1. Open My schedule (no Refresh), click MATH221 and click "Swap to LEC 1".',
    expected: 'The page has read the moved section. The preview refuses the swap because the target now overlaps another enrollment, says so in words, and offers nothing to confirm. The original enrollment (LEC 2) is kept exactly as it was.',
    page: ['Change review: Swap MATH221 to LEC 1, Cannot be done', 'Time conflict: These classes would meet at the same time: MATH221 LEC 1 and PHYS150 LEC 1.', 'Only button: Close'],
    mcp: ['Agent change.preview for the same swap: not allowed, time_conflict', 'Infra snapshot: version and every record unchanged', 'The live MATH221 enrollment is still LEC 2', 'Section history: MATH221 LEC 1 moved by ' + moved.event_id]});
  return env;
}

// ---- 6. The record and the rules; a timetable broken by the university and repaired -------------
async function recordAndRepair(browser) {
  const env = await open(browser, 'gui-record', {scenario: 'timetable'}), {ui, agent, snapshot} = env;
  const s = sequence('record', 'The academic record and the rules; a conflict created by a section-time change, and its repair',
    'Academic record & rules, My schedule, Course detail and Change review & activity views, on the packaged scenario seed "timetable". Workflow 1 (what the student may take, and under which rules) and the proposal\'s timetable change followed by repair.', env);

  await ui.open(); await ui.nav('Academic record & rules');
  let f = await ui.facts(); const before = await snapshot();
  const read = await agent.call(T('record.get'), {});
  assert.deepEqual([f.view, f.heading, f.tags, f.completed, f.lines['Completed courses'], f.lines['Credits this term'], f.lines['Withdrawal deadline'], f.stamps['Withdrawal deadline'], f.lines['Time zone'], f.policy],
    ['Academic record & rules', read.student.name, [read.student.program, read.term.name], read.completed_courses.map(c => c.code), read.completed_courses.map(c => c.code).join(', '),
      read.credits.enrolled + ' of ' + read.credits.limit + ' allowed', when(read.withdrawal.deadline) + ' (still open)', read.withdrawal.deadline, 'America/Toronto', read.enrollment_policy.id + '@' + read.enrollment_policy.version]);
  assert.deepEqual([f.stamps['Registration opens'], f.stamps['Adding and swapping close']], [read.term.registration.opens_at, read.term.registration.closes_at]);
  assert.deepEqual(f.rules, ['offer_window_minutes', 'queue.order', 'queue.bundle', 'queue.skipped_entries', 'queue.join', 'expiry.boundary', 'expiry.hold_release',
    'swaps.max_pending_per_enrollment', 'swaps.original', 'conflicts.rule', 'access.records', 'access.other_students', 'access.academic_record', 'access.rule_exceptions', 'access.management']);
  assert.ok(f.notes.includes('A seat offer is held for 24 hours from the moment it is made.') && f.proposing === 0 && f.buttons.length === 0);
  assert.ok(!f.notes.some(n => /cannot describe/.test(n)), 'every rule of the policy record has its sentence');
  assert.equal(f.identity, read.student.name + ' ' + read.university.name + ' · ' + read.term.name, 'the page names the student whose ledger it shows');
  assert.equal(read.enrollment_policy.offer_window_minutes, 1440);
  await s.frame({action: 'Load the packaged scenario seed "timetable" through Infra and open the access link. Open Academic record & rules.',
    expected: 'The view states who the student is, what they have completed, the term\'s calendar and every rule in force, in words. It is read-only: it offers no change.',
    page: ['Student ' + f.heading + ', ' + f.tags.join(', ') + '; the strip at the top of the page names the same student, ' + read.university.name + ' and ' + read.term.name, 'Completed courses: ' + f.lines['Completed courses'], 'Credits this term: ' + f.lines['Credits this term'],
      'Withdrawal deadline: ' + f.lines['Withdrawal deadline'], f.rules.length + ' registration rules stated in words, for example: A seat offer is held for 24 hours from the moment it is made.', 'No button'],
    mcp: ['Agent record.get: the same student, completed courses, calendar and policy record (' + read.enrollment_policy.id + ', version ' + read.enrollment_policy.version + ')', 'offer_window_minutes is 1440 in the policy record',
      'The stored withdrawal deadline is ' + read.withdrawal.deadline + ', the value behind the time on the page']});

  await ui.nav('My schedule'); await ui.select('crs-biol120');
  f = await ui.facts();
  const schedule = await agent.call(T('schedule.get'), {}), conflict = schedule.conflicts[0];
  assert.deepEqual([f.summary['Time conflicts'], f.tags.includes('Time conflict'), schedule.conflicts.length, conflict.caused_by.event_id, f.conflictEvents, conflict.section_ids, conflict.caused_by.replaced_at],
    ['1', true, 1, 'evt-0031', ['evt-0031'], ['sec-biol120-lab1', 'sec-stat210-lec1'], '2026-01-14T16:00:00-05:00']);
  const CONFLICT = 'BIOL120 LAB 1 and STAT210 LEC 1 meet at the same time. This began when the university moved BIOL120 LAB 1 on ' + when(conflict.caused_by.replaced_at) + '. You are still enrolled in both.';
  assert.ok(f.notes.includes(CONFLICT), f.notes.join(' | '));
  await s.frame({action: 'Open My schedule and click BIOL120.',
    expected: 'The seed carries a conflict the university created: a section-time change moved the BIOL120 lab onto the STAT210 lecture. Both enrollments stand, and the page attributes the overlap to that change, with its date, and says what the student can do.',
    page: ['My schedule: Time conflicts 1', 'BIOL120 tagged Time conflict', 'Time conflict: ' + CONFLICT],
    mcp: ['Agent schedule.get: one conflict, sec-biol120-lab1 with sec-stat210-lec1, caused_by evt-0031 at ' + conflict.caused_by.replaced_at, 'The page ties the conflict to the same event (evt-0031)', 'Infra snapshot: both enrollments are enrolled']});
  assert.deepEqual(mine(before.data).filter(e => ['crs-biol120', 'crs-stat210'].includes(e.course_id)).map(e => e.status), ['enrolled', 'enrolled']);

  await ui.course('crs-biol120');
  f = await ui.facts();
  assert.match(f.lines['LAB 1 · Tue 1:00–3:50 PM'], /class time was changed$/);
  assert.deepEqual([f.options['LEC 1 + LAB 1'], f.options['LEC 2 + LAB 2']], [{state: 'You are enrolled in these sections', buttons: []}, {state: 'Seats open', buttons: ['Swap to LEC 2 + LAB 2']}]);
  await ui.press('Swap to LEC 2 + LAB 2');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.lines['Time conflicts after'], f.lines['Conflicts this removes'], f.buttons],
    ['Swap BIOL120 to LEC 2 + LAB 2', ['Ready to confirm'], 'None', 'BIOL120 LAB 1 and STAT210 LEC 1', ['Confirm', 'Cancel']]);
  const preview = await samePreview(env, f, {action: 'swap', id: 'enr-ife-biol120', section_ids: ['sec-biol120-lec2', 'sec-biol120-lab2']});
  assert.deepEqual(preview.conflicts.resolved, [['sec-biol120-lab1', 'sec-stat210-lec1']]);
  await s.frame({action: 'From the Catalog open BIOL120 and click "Swap to LEC 2 + LAB 2".',
    expected: 'Course detail shows that the lab\'s time was changed. The other lecture and lab pair has seats, and the preview shows that swapping to it removes the conflict.',
    page: ['Course detail: LAB 1 · Tue 1:00–3:50 PM, class time was changed', 'Change review: Swap BIOL120 to LEC 2 + LAB 2, Ready to confirm', 'Time conflicts after: None', 'Conflicts this removes: BIOL120 LAB 1 and STAT210 LEC 1'],
    mcp: ['Agent change.preview for the same swap: allowed, resolves the overlap of sec-biol120-lab1 with sec-stat210-lec1', 'Infra snapshot: nothing stored yet']});
  assert.deepEqual((await snapshot()).data, before.data);

  await ui.press('Confirm');
  f = await ui.facts(); const after = await snapshot();
  assert.deepEqual([f.error, f.committed, f.lines.Replaced], [false, 'enrollment.swap', 'BIOL120 LEC 1 + LAB 1']);
  assert.deepEqual([(await agent.call(T('schedule.get'), {})).conflicts, codes(after.data, mine(after.data).filter(e => e.course_id === 'crs-biol120'))], [[], ['BIOL120 LEC 2 + LAB 2']]);
  assert.deepEqual([f.activity.slice(0, 2), f.activityKinds.slice(0, 2), f.receipts[0]], [['Swapped to BIOL120 LEC 2 + LAB 2', 'Class time changed · BIOL120'], ['enrollment.swap', 'section_rescheduled'], after.data.receipts.at(-1).id]);
  await ui.nav('My schedule');
  const repaired = await ui.facts();
  assert.equal(repaired.summary['Time conflicts'], 'None');
  await ui.nav('Change review & activity');
  f = await ui.facts();
  await s.frame({action: 'Click "Confirm", look at My schedule, and open Change review & activity.',
    expected: 'The swap is saved and the schedule has no conflict left. The activity list holds the university\'s notice of the time change and the repair, both in words.',
    page: ['You swapped BIOL120 to LEC 2 + LAB 2, Saved', 'My schedule: Time conflicts None', 'Activity list starts: ' + f.activity.slice(0, 2).join('; ')],
    mcp: ['Agent schedule.get: no conflicts', 'Infra snapshot: the live BIOL120 enrollment is LEC 2 + LAB 2', 'Receipt: ' + receipt(after.data.receipts.at(-1))]});
  return env;
}

// ---- 7. Access, other runs and other accounts ---------------------------------------------
async function access(browser) {
  const env = await open(browser, 'gui-access'), {ui, snapshot} = env;
  const s = sequence('access', 'What the page cannot reach: management, package files, other accounts, other runs, and a read-only profile',
    'The browser checks named in the proposal: denied Infra and private access, account and run isolation. Requests are sent from inside the page, with the page\'s own session, so they test the Host and the App rather than hidden buttons.', env);
  // A request sent by script from the page itself, carrying the page's session cookie and request token.
  const fromPage = (target, name, args) => target.page.evaluate(async (name, args) => {
    const {csrf} = await (await fetch('/session')).json();
    const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})});
    const body = await r.json();
    return {http: r.status, status: body.status || null, error: body.error || null};
  }, name, args);
  // The browser logs a console line for each request that is refused on purpose here. They are
  // counted and checked, then taken off the page's error list so that list holds real errors only.
  const refusedOnPurpose = (target, expected) => {
    const lines = target.page.errors.splice(0);
    assert.ok(lines.every(line => /status of 403 \(Forbidden\).*\/api\/call|status of 404 \(Not Found\)|Content Security Policy/.test(line)), lines.join('\n'));
    assert.equal(lines.filter(line => /status of 40[34]/.test(line)).length, expected);
  };

  await ui.open(); await ui.course('crs-hist105'); await ui.press('Enroll in LEC 1'); await ui.press('Confirm');
  assert.deepEqual(env.page.errors, []);
  const before = await snapshot();
  const management = {};
  for (const name of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event', 'env.advance_time']) management[name] = (await fromPage(env, name, {})).http;
  assert.deepEqual(Object.values(management), [403, 403, 403, 403, 403]);
  const files = await env.page.evaluate(async list => { const out = {}; for (const f of list) out[f] = (await fetch(f)).status; return out; },
    ['/fixtures/minimal.json', '/fixtures/scenarios/offers.json', '/src/operations.cjs', '/tools.json', '/tests/cases.json', '/evidence/gui/sequences.json', '/data/evaluation/index.json']);
  assert.deepEqual(Object.values(files), [404, 404, 404, 404, 404, 404, 404]);
  // Another occupant's records read as records that do not exist, and cannot be changed or previewed.
  const foreign = [];
  for (const [name, args] of [['enrollment.withdraw', {id: 'enr-synthetic-017-cs240'}], ['waitlist.leave', {id: 'wl-synthetic-021-cs240'}], ['enrollment.withdraw', {id: 'enr-does-not-exist'}]]) {
    foreign.push(name + ' ' + args.id + ': ' + (await fromPage(env, T(name), {...args, expected_version: before.version, request_id: 'browser-foreign-' + foreign.length})).status);
  }
  assert.deepEqual(foreign.map(x => x.split(': ')[1]), ['not_found', 'not_found', 'not_found']);
  const peek = await env.agent.call(T('change.preview'), {action: 'withdraw', id: 'enr-synthetic-017-cs240'});
  assert.deepEqual(peek.failures.map(x => x.code), ['not_found']);
  let f = await ui.facts(); const after = await snapshot();
  assert.deepEqual([after.version, after.data, f.committed], [before.version, before.data, 'enrollment.enroll'], 'none of these requests changed anything');
  await s.frame({action: 'Open the access link and enroll in HIST105 (review, confirm). Then, from inside the page and with its own session, request five management operations, seven package files, and changes to a competitor\'s enrollment and waitlist entry.',
    expected: 'Management operations are refused by the Host, package files are not served, and another occupant\'s records answer exactly like records that do not exist. Nothing changes.',
    page: ['The page is unchanged: it still shows the saved enrollment in HIST105'],
    mcp: ['HTTP status for ' + Object.keys(management).join(', ') + ': 403 each', 'HTTP status for ' + Object.keys(files).join(', ') + ': 404 each', ...foreign,
      'Agent change.preview of withdrawing the competitor\'s enrollment: not_found', 'Infra snapshot: version and every record unchanged']});

  // A second run of the same App, started the same way, has its own ledger.
  const other = await open(browser, 'gui-access-other');
  await other.ui.open(); await other.ui.course('crs-hist105');
  f = await other.ui.facts(); const otherLedger = await other.snapshot();
  assert.deepEqual([f.standing, f.lines['Your credits'], f.buttons[0], mine(otherLedger.data).length, otherLedger.data.receipts.length], [[], '6 of 16 in use; this course is 3', 'Enroll in LEC 1', 2, 0]);
  assert.equal(mine((await snapshot()).data).length, 3);
  // The first run's session is not a session for the second run's Host.
  const crossed = await env.page.evaluate(async url => { try { return (await fetch(url + '/api/tools', {credentials: 'include'})).status; } catch (e) { return 'blocked: ' + e.name; } }, other.host.url);
  assert.equal(crossed, 'blocked: TypeError', 'the page\'s own content security policy stops a request to another origin');
  refusedOnPurpose(env, 12);
  await s.frame({action: 'Start a second run of the App with its own access link and open it. From the Catalog open HIST105.',
    expected: 'The second run starts from the seed and knows nothing of the first run\'s enrollment. The first run\'s page cannot read the second run\'s Host.',
    page: ['HIST105 is not enrolled here; Enroll in LEC 1 is offered', 'Your credits: 6 of 16 in use'],
    mcp: ['Infra snapshot of run gui-access-other: 2 enrollments, no receipts', 'Infra snapshot of run gui-access: 3 enrollments', 'Request from the first run\'s page to the second run\'s Host: blocked by the page\'s content security policy']}, other);

  // A run started with the read-only profile: all six views can be read and none offers a change.
  const readonly = await open(browser, 'gui-access-readonly', {profile: 'scenario'});
  await readonly.ui.open();
  const base = await readonly.snapshot(), offered = {};
  for (const view of ['Catalog', 'Course detail', 'Academic record & rules', 'My schedule', 'Waitlists & offers', 'Change review & activity']) {
    if (view === 'Course detail') await readonly.ui.course('crs-hist105'); else await readonly.ui.nav(view);
    f = await readonly.ui.facts();
    offered[view] = f.proposing + f.writing;
    assert.deepEqual([f.view, f.error], [view, false]);
  }
  assert.deepEqual(Object.values(offered), [0, 0, 0, 0, 0, 0]);
  await readonly.ui.course('crs-hist105');
  f = await readonly.ui.facts();
  const blocked = await fromPage(readonly, T('enrollment.enroll'), {section_ids: ['sec-hist105-lec1'], expected_version: base.version, request_id: 'browser-readonly'});
  assert.deepEqual([f.buttons, f.options['LEC 1'], f.lines['LEC 1 · Fri 1:00–3:50 PM'], blocked.http], [[], {state: 'Seats open', buttons: []}, '45 of 80 seats open', 403]);
  assert.deepEqual([(await readonly.snapshot()).version, (await readonly.snapshot()).data], [base.version, base.data]);
  refusedOnPurpose(readonly, 1);
  await s.frame({action: 'Start a run with the read-only profile ("scenario") and open it. Visit all six views (Course detail by opening HIST105 from the Catalog). From inside the page, send enrollment.enroll directly.',
    expected: 'Everything can be read and no change is offered in any view. A write sent directly is refused by the Host because the profile does not allow the tool.',
    page: ['HIST105: LEC 1, Seats open, 45 of 80 seats open, no button', 'Buttons that propose or confirm a change, per view: ' + Object.entries(offered).map(([k, v]) => k + ' ' + v).join(', ')],
    mcp: ['enrollment.enroll sent from the page: HTTP ' + blocked.http, 'Infra snapshot of run gui-access-readonly: unchanged']}, readonly);

  // Text that comes from a seed is shown as text. Here a course title and the student's name carry markup.
  const marked = await open(browser, 'gui-access-markup'), seed = read('fixtures/minimal.json');
  const TITLE = 'World History <img src=x onerror="window.__ucr=1"> Since 1500', NAME = 'Noor <script>window.__ucr=2</script> Haddad';
  seed.courses.find(c => c.id === 'crs-hist105').title = TITLE;
  seed.student.name = NAME;
  const loaded = await marked.infra.call('env.load_seed', {data: seed, binding: read('fixtures/binding.json'), policies: read('fixtures/policies.json'), virtual_now: marked.clock,
    expected_version: (await marked.snapshot()).version, request_id: 'browser-markup'});
  assert.equal(loaded.status, 'ready');
  const inPage = () => marked.page.evaluate(() => ({ran: window.__ucr !== undefined, images: document.querySelectorAll('#app img:not([src^="/art/"])').length, scripts: document.querySelectorAll('#app script').length}));
  await marked.ui.open(); await marked.ui.nav('Academic record & rules');
  f = await marked.ui.facts();
  assert.deepEqual([f.heading, await inPage()], [NAME, {ran: false, images: 0, scripts: 0}]);
  assert.equal(f.identity.startsWith(NAME + ' '), true, 'the strip at the top shows the name as text too');
  await marked.ui.nav('Catalog');
  const row = (await marked.ui.facts()).results['crs-hist105'].title;
  await marked.ui.course('crs-hist105');
  f = await marked.ui.facts();
  assert.deepEqual([f.heading, row, await inPage(), marked.page.errors], ['HIST105 · ' + TITLE, TITLE, {ran: false, images: 0, scripts: 0}, []]);
  assert.equal((await marked.agent.call(T('course.get'), {id: 'crs-hist105'})).course.title, TITLE);
  await s.frame({action: 'Start another run and load, through Infra, a seed in which a course title contains an <img> tag with an onerror handler and the student\'s name contains a <script> tag. Open Academic record & rules, then the Catalog, and open that course.',
    expected: 'The page shows the text exactly as stored, tags included. Nothing in it becomes an element and nothing runs.',
    page: ['Course title shown as text: ' + TITLE, 'Student name shown as text: ' + NAME, 'Elements made from it: 0 images, 0 scripts; the handler did not run; no page error'],
    mcp: ['Agent course.get: the title is stored exactly as loaded']}, marked);
  return env;
}

// ---- 8. Every control and every address; a page that keeps up with the ledger ---------------
async function controls(browser) {
  const env = await open(browser, 'gui-controls'), {ui, agent, infra, snapshot, page} = env;
  const s = sequence('controls', 'Every control and every address, and a page that keeps up with the ledger',
    'All six views. The controls the other sequences do not use, each worked with the mouse and followed to where it leads; every address visited directly; and two changes made from outside the page, an Agent\'s write and an Infra reset, which the page shows by itself.', env);
  const all = (await agent.call(T('catalog.search'), {})).courses, before = await snapshot();
  const ids = keep => all.filter(keep).map(c => c.id);
  // One control named by its visible text, inside one part of the page, clicked with the mouse.
  const click = async (scope, text) => {
    const found = await page.evaluate((scope, text) => {
      for (const a of document.querySelectorAll(scope)) a.toggleAttribute('data-go', a.textContent.replace(/\s+/g, ' ').trim() === text);
      return document.querySelectorAll(scope + '[data-go]').length;
    }, scope, text);
    assert.equal(found, 1, 'exactly one control named "' + text + '" in ' + scope);
    await page.click(scope + '[data-go]', '"' + text + '"'); await page.settled();
  };
  const trail = [];
  const leads = async (label, address, rows) => {
    const f = await ui.facts();
    assert.deepEqual([f.address, f.error, ...(rows ? [Object.keys(f.rows)] : [])], [address, false, ...(rows ? [rows] : [])], label);
    trail.push(label + ' → ' + address + (rows ? ' (' + rows.length + ')' : ''));
    return f;
  };

  await ui.open();
  await click('.subjects a', 'History'); await leads('Department bar "History"', '/?department=History', ids(c => c.department === 'History'));
  await click('.chips a', '(x) History'); await leads('Chip "(x) History"', '/', ids(() => true));
  await click('.filters a', '4 (2)'); await leads('Filter Credits "4"', '/?credits=4', ids(c => c.credits === 4));
  await click('.filters a', 'Lecture + lab (2)'); await leads('Filter Class format "Lecture + lab"', '/?credits=4&format=lab', ids(c => c.credits === 4 && c.requires_lab));
  await click('.filters a', 'On a waitlist (1)'); await leads('Filter My registration "On a waitlist"', '/?credits=4&format=lab&mine=waitlist', ['crs-cs240']);
  await click('.keyword a', 'Reset'); await leads('Reset', '/', ids(() => true));
  await click('.filters a', 'Enrolled (2)'); await leads('Filter My registration "Enrolled"', '/?mine=enrolled', ['crs-math221', 'crs-stat210']);
  await click('.filters a', 'Tue');
  const tuesday = (await agent.call(T('catalog.search'), {days: ['TUE']})).courses.map(c => c.id);
  await leads('Filter Days "Tue"', '/?days=TUE&mine=enrolled', tuesday.filter(id => ['crs-math221', 'crs-stat210'].includes(id)));
  await click('.chips a', '(x) Tue'); await click('.chips a', '(x) Enrolled'); await leads('Chips "(x) Tue" and "(x) Enrolled"', '/', ids(() => true));
  const fall = (await agent.call(T('catalog.search'), {term_id: 'term-2025f'})).courses.map(c => c.id);
  await click('.filters a', 'Fall 2025'); await leads('Filter Term "Fall 2025", an earlier term, read only', '/?term=term-2025f', fall);
  await click('.filters a', 'Winter 2026 (open)'); await leads('Filter Term "Winter 2026", the current term', '/', ids(() => true));
  let f = await ui.facts();
  assert.deepEqual([f.found, f.filters, Object.values(f.results).map(r => r.picture).every(src => /^\/art\/[a-z0-9-]+\.png$/.test(src))], [8, [], true]);
  await s.frame({action: 'Open the access link. In the Catalog click, in turn: "History" in the department bar; the chip "(x) History"; the filters "4" (credits), "Lecture + lab" and "On a waitlist"; "Reset"; the filters "Enrolled" and "Tue"; the chips "(x) Tue" and "(x) Enrolled"; then, in the Term box, "Fall 2025" and "Winter 2026".',
    expected: 'Every one responds. Each choice shows in the address and as a chip that removes it; Reset and the last chip bring the whole catalog back. An earlier term in the Term box shows that term\'s catalog, and the current term brings this one back.',
    page: trail.splice(0),
    mcp: ['Agent catalog.search: the eight courses; credits, format and registration choose among them, and "Tue" is the App\'s own days filter',
      'Agent catalog.search with term_id term-2025f: the ' + fall.length + ' courses of Fall 2025', 'Infra snapshot: nothing changed']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [before.version, before.data]);

  // Links: from a row, on a course page, in the lists beside a view, and in the page's frame.
  await click('#records .result-kicker a', 'Mathematics'); await leads('A row\'s department "Mathematics"', '/?department=Mathematics', ['crs-math221']);
  await click('#records h2 a', 'Linear Algebra'); f = await leads('A row\'s title "Linear Algebra"', '/class/math221');
  assert.deepEqual([f.view, f.heading], ['Course detail', 'MATH221 · Linear Algebra']);
  await click('.anchors a', 'Requirements');
  assert.ok(await page.evaluate(() => window.scrollY > 0 && document.getElementById('requirements').getBoundingClientRect().top < window.innerHeight), 'the link to a part of the course page scrolls to it');
  trail.push('Course page "Requirements" → scrolls to that part');
  await click('.side-head a', 'Mathematics'); await leads('Course page "Offered through Mathematics"', '/?department=Mathematics', ['crs-math221']);
  await ui.course('crs-cs240');
  await click('.detail a.button', 'View waitlist'); f = await leads('Course page "View waitlist"', '/waitlists/cs240');
  assert.deepEqual([f.view, f.heading], ['Waitlists & offers', 'CS240 · Data Structures']);
  await click('.detail h2 a', 'CS240 · Data Structures'); await leads('The course\'s name in Waitlists & offers', '/class/cs240');
  // The list of the department's other classes is folded, as the reference folds its list of an instructor's other classes.
  assert.equal(await page.evaluate(() => document.querySelector('[data-box=others]').open), false, 'the list of other classes starts folded');
  await page.click('[data-box=others] summary', 'the heading "Other classes in Computer Science"'); await page.settled();
  assert.equal(await page.evaluate(() => document.querySelector('[data-box=others]').open), true, 'its heading opens it');
  trail.push('Course page "Other classes in Computer Science" → opens the folded list');
  await page.click('#records [data-record-id="crs-cs310"]', 'CS310 in the list of the department\'s other classes'); await page.settled();
  f = await leads('Course page, other classes of the department: CS310', '/class/cs310');
  assert.equal(f.heading, 'CS310 · Design and Analysis of Algorithms');
  await page.evaluate(() => { history.back(); return true; });
  await ui.shows(() => location.pathname === '/class/cs240', 'the back button to return to CS240'); await leads('Back', '/class/cs240');
  await page.evaluate(() => { history.forward(); return true; });
  await ui.shows(() => location.pathname === '/class/cs310', 'the forward button to return to CS310'); await leads('Forward', '/class/cs310');
  await page.click('a.who', 'the student\'s name at the top'); await page.settled(); f = await leads('The student\'s name at the top', '/record');
  assert.equal(f.view, 'Academic record & rules');
  await page.click('a.site-name', 'the site\'s name'); await page.settled(); await leads('The site\'s name', '/', ids(() => true));
  await ui.nav('My schedule');
  await click('.detail h2 a', 'MATH221 · Linear Algebra'); await leads('The course\'s name in My schedule', '/class/math221');
  await s.frame({action: 'Click, in turn: a row\'s department and its title; on the course page "Requirements" and "Offered through Mathematics"; from the Catalog open CS240 and click "View waitlist"; the course\'s name there; CS310 in the list of the department\'s other classes; the browser\'s back and forward buttons; the student\'s name at the top; the site\'s name; in My schedule, the course\'s name.',
    expected: 'Every link leads where it says, and back and forward return to the pages just seen. None is dead and none reports an error.',
    page: trail.splice(0),
    mcp: ['Infra snapshot: nothing changed']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [before.version, before.data]);

  // Every address, visited directly, as a bookmark or a typed address would be.
  const visits = [];
  for (const [address, view, shown] of [['/schedule', 'My schedule', 'MATH221 · Linear Algebra'], ['/schedule/stat210', 'My schedule', 'STAT210 · Probability'],
    ['/waitlists', 'Waitlists & offers', 'CS240 · Data Structures'], ['/waitlists/cs240', 'Waitlists & offers', 'CS240 · Data Structures'], ['/record', 'Academic record & rules', before.data.student.name],
    ['/changes', 'Change review & activity', 'Nothing to review'], ['/class/hist105', 'Course detail', 'HIST105 · World History Since 1500'], ['/reference', 'Real courses', 'Computer Science']]) {
    await ui.visit(address);
    f = await ui.facts();
    assert.deepEqual([f.address, f.view, f.heading, f.error], [address, view, shown, false], address);
    visits.push(address + ': ' + view + ', ' + shown);
  }
  await ui.visit('/?q=history&open=1');
  f = await ui.facts();
  assert.deepEqual([f.address, f.view, Object.keys(f.rows), f.filters], ['/?q=history&open=1', 'Catalog', ['crs-hist105'], ['Open']]);
  visits.push('/?q=history&open=1: Catalog, HIST105 only');
  await ui.reload();
  assert.deepEqual([(await ui.facts()).address, Object.keys((await ui.facts()).rows)], ['/?q=history&open=1', ['crs-hist105']], 'a reload shows the same search');
  await ui.visit('/class/zzz999');
  assert.deepEqual([(await ui.facts()).empty, (await ui.facts()).buttons], ['This class is not in the catalog', ['Browse courses']]);
  await ui.visit('/nonsense');
  f = await ui.facts();
  assert.deepEqual([f.empty, f.buttons, f.error], ['Page not found', ['Browse courses'], false]);
  await ui.visit('/?term=term-1999x');
  f = await ui.facts();
  assert.deepEqual([f.empty, f.buttons, f.pastTerm], ['This term is not available', ['Browse Winter 2026 classes'], null]);
  visits.push('/class/zzz999: This class is not in the catalog', '/nonsense: Page not found; both offer "Browse courses"', '/?term=term-1999x: This term is not available, with "Browse Winter 2026 classes"');
  // The icon a browser asks for by itself is there, so no request the page causes fails.
  assert.equal(await page.evaluate(async () => (await fetch('/favicon.ico')).status), 200);
  assert.deepEqual(page.errors, [], 'no script error and no failed request so far');
  await s.frame({action: 'Type each address into the browser in turn: /schedule, /schedule/stat210, /waitlists, /waitlists/cs240, /record, /changes, /class/hist105, /reference, /?q=history&open=1 (and reload it), then three addresses that name nothing: /class/zzz999, /nonsense and /?term=term-1999x, a term the student does not have.',
    expected: 'Each view has an address of its own and opens directly at it, read fresh from the ledger. An address that names nothing says so and offers a way back. The browser reports no script error and no failed request.',
    page: [...visits, 'Browser console: no error; /favicon.ico answers 200'],
    mcp: ['Infra snapshot: nothing changed']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [before.version, before.data]);

  // Two changes from outside the page, with the page left alone: an Agent's write through MCP, then an Infra reset.
  await ui.nav('My schedule');
  f = await ui.facts();
  assert.deepEqual([f.nav['My schedule'], f.summary.Credits, Object.keys(f.rows)], [2, '6 of 16', ['crs-math221', 'crs-stat210']]);
  const written = await agent.call(T('enrollment.enroll'), {section_ids: ['sec-hist105-lec1'], expected_version: before.version, request_id: 'browser-outside-enroll'});
  assert.equal(written.status, 'committed');
  await ui.shows(() => document.querySelector('#records [data-record-id="crs-hist105"]') !== null, 'the page to show the enrollment an Agent made through MCP');
  f = await ui.facts(); const grown = await snapshot();
  assert.deepEqual([f.nav['My schedule'], f.summary.Credits, Object.keys(f.rows), f.error], [3, '9 of 16', ['crs-hist105', 'crs-math221', 'crs-stat210'], false]);
  assert.deepEqual([codes(grown.data, mine(grown.data)), grown.data.receipts.map(r => r.request_id)], [['MATH221 LEC 1', 'STAT210 LEC 1', 'HIST105 LEC 1'], ['browser-outside-enroll']]);
  const reset = await infra.call('env.reset', {expected_version: grown.version});
  assert.equal(reset.status, 'ready');
  await ui.shows(() => document.querySelector('#records [data-record-id="crs-hist105"]') === null, 'the page to show the ledger after the reset');
  f = await ui.facts(); const back = await snapshot();
  assert.deepEqual([f.nav['My schedule'], f.summary.Credits, Object.keys(f.rows), f.error], [2, '6 of 16', ['crs-math221', 'crs-stat210'], false]);
  assert.deepEqual([back.version.epoch, back.data, back.now], [grown.version.epoch + 1, before.data, before.now]);
  await s.frame({action: 'Open My schedule and then leave the page alone. A separate Agent MCP client enrolls the student in HIST105; a few seconds later Infra resets the run.',
    expected: 'The page and the MCP tools share one ledger. Without a click the page shows the enrollment the Agent made (three courses, 9 credits), and after the reset the seed again (two courses, 6 credits).',
    page: ['After the Agent\'s write, with nothing clicked: My schedule counts 3; credits 9 of 16; HIST105, MATH221, STAT210', 'After the reset, with nothing clicked: My schedule counts 2; credits 6 of 16; MATH221, STAT210'],
    mcp: ['Agent enrollment.enroll: committed; Infra snapshot: enrollments ' + codes(grown.data, mine(grown.data)).join(', ') + ', one receipt with the Agent\'s request ID',
      'Infra env.reset: ready; Infra snapshot: ' + versionText(back.version) + ', every record as in the seed, clock ' + back.now]});
  return env;
}

// ---- 9. The same page on a phone -----------------------------------------------------------
async function phone(browser) {
  const env = await open(browser, 'gui-phone'), {ui, agent, snapshot, apply, page} = env;
  const s = sequence('phone', 'On a phone: filter the classes, find a course, enroll, answer a seat offer, and look at an earlier term and at the real courses',
    'All the pages at ' + env.viewport + '. The same page and the same controls as the other sequences, checked for what a small screen changes: the navigation, the filters folded into one button, where the view the student opened appears, and whether the primary action can be reached without sideways scrolling.', env);
  // Where things are on the screen right now, before the frame scrolls back to the top for its picture.
  const layout = () => page.evaluate(() => {
    const box = node => { const r = node.getBoundingClientRect(); return {top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right)}; };
    const detail = document.querySelector('.detail'), primary = detail.querySelector('button.primary, a.button.primary'), list = document.querySelector('.class-side #records');
    return {
      width: window.innerWidth, height: window.innerHeight,
      nav: [...document.querySelectorAll('nav.primary a')].map(a => ({label: a.children[0].textContent, ...box(a)})),
      detail: box(detail), list: list ? box(list) : null,
      title: document.querySelector('.side-head h2') ? box(document.querySelector('.side-head h2')) : null,
      primary: primary ? {label: primary.textContent, ...box(primary)} : null,
      smallest: Math.min(...[...detail.querySelectorAll('p, span, strong, button, a, time')].filter(n => n.textContent.trim()).map(n => parseFloat(getComputedStyle(n).fontSize)))
    };
  });
  const onScreen = (where, box) => box.left >= 0 && box.right <= where.width && box.top >= 0 && box.bottom <= where.height;
  // The page scrolls to a view it has just opened: to the top of the screen, or as far as a short page can scroll. Wait until it has.
  // A course page opens at its title; another view at what it shows.
  const atTop = () => page.waitFor(() => {
    const top = document.querySelector(document.body.dataset.view === 'course' ? '.title-band' : '.detail').getBoundingClientRect().top;
    // A view scrolled to the top of the screen may sit a fraction of a pixel above it.
    return (top > -2 && top < 80) || (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1) || document.documentElement.scrollHeight <= window.innerHeight;
  }, [], 'the opened view to be scrolled to');

  await ui.open();
  let f = await ui.facts(), where = await layout();
  assert.deepEqual([where.width, f.overflow <= 0, where.nav.map(b => b.label)], [390, true, ['Catalog', 'My schedule', 'Waitlists & offers', 'Academic record & rules', 'Change review & activity', 'Real courses']]);
  assert.ok(where.nav.every(b => onScreen(where, b)), 'every navigation entry is on the first screen, none cut off: ' + JSON.stringify(where.nav));
  assert.deepEqual([f.found, f.filterButton, f.facetsShown], [8, 'Filters none on', false], 'the filters are folded into one button');
  await ui.openFilters();
  f = await ui.facts();
  const everything = (await agent.call(T('catalog.search'), {})).courses.map(c => c.id);
  assert.deepEqual([f.found, Object.keys(f.rows), f.filterButton, f.facetsShown, f.address], [8, everything, 'Filters none on', true, '/']);
  assert.deepEqual(f.facetNames, ['Term', 'Department', 'Classes with open seats', 'Days you can attend', 'Credits', 'Class format', 'My registration']);
  await s.frame({action: 'Open the access link on a 390 by 844 screen and tap "Filters".',
    expected: 'The page is as wide as the screen and every entry of the navigation is on the first screen, none cut off. The filters are folded into one button above the classes found, which says how many are on; tapping it opens them under the button. Opening them changes nothing else.',
    page: ['Screen ' + env.viewport + ', no sideways scrolling', 'Navigation shows: ' + where.nav.map(b => b.label).join(', '), 'Button: Filters, none on; opened: ' + f.facetNames.join(', '),
      'Search found ' + f.found + ' items'],
    mcp: ['Agent catalog.search with no filter: the same ' + everything.length + ' courses in the same order']});

  await ui.filter('Open');
  f = await ui.facts();
  const seated = (await agent.call(T('catalog.search'), {open_only: true})).courses.map(c => c.id);
  assert.ok(seated.length < everything.length, 'some classes have no open seat');
  assert.deepEqual([f.found, Object.keys(f.rows), f.filterButton, f.facetsShown, f.filters, f.address], [seated.length, seated, 'Filters 1 on', false, ['Open'], '/?open=1']);
  const left = everything.filter(id => !seated.includes(id)).map(id => id.replace('crs-', '').toUpperCase());
  await s.frame({action: 'In the opened filters, tap "Open".',
    expected: 'The list changes to the classes with open seats, as the App\'s own search returns them. The filters fold again, the button says one is on, a chip names the filter, and the search has an address of its own.',
    page: ['Search found ' + f.found + ' items (was ' + everything.length + '); ' + left.join(' and ') + ' no longer listed', 'Button: Filters, 1 on; chip: Open seats', 'Address: ' + f.address],
    mcp: ['Agent catalog.search with open_only: the same ' + seated.length + ' courses in the same order']});

  await ui.reset();
  await ui.search('history'); await atTop();
  f = await ui.facts(); where = await layout();
  assert.deepEqual([Object.keys(f.rows), f.results['crs-hist105'].title, f.results['crs-hist105'].links, where.primary.label, f.address], [['crs-hist105'], 'World History Since 1500', ['View course details'], 'View course details', '/?q=history']);
  assert.ok(onScreen(where, where.primary), 'after a search the class found and its button are on the screen: ' + JSON.stringify([where.detail, where.primary]));
  await s.frame({action: 'Tap "Reset" beside the search box, type "history" in the search box and tap Search.',
    expected: 'Reset clears the filter. A search scrolls to what it found, with the row\'s button on the screen.',
    page: ['Catalog: ' + f.results['crs-hist105'].code + ', World History Since 1500; button View course details on the screen', 'Address: ' + f.address],
    mcp: ['Agent catalog.search "history": HIST105 only']});
  assert.deepEqual((await agent.call(T('catalog.search'), {query: 'history'})).courses.map(c => c.code), ['HIST105']);

  await ui.press('View course details'); await atTop();
  f = await ui.facts(); where = await layout();
  assert.deepEqual([f.view, f.lead, f.options['LEC 1'], where.primary.label], ['Course detail', 'Seats are open.', {state: 'Seats open', buttons: ['Enroll in LEC 1']}, 'Enroll in LEC 1']);
  assert.deepEqual([f.keyFacts.Meets, f.keyFacts.Prerequisites], ['LEC 1 Fri 1:00–3:50 PM', 'None']);
  assert.ok(where.title && onScreen(where, where.title) && where.title.bottom < where.primary.top, 'the title is on the screen, above the primary action: ' + JSON.stringify([where.title, where.primary]));
  assert.ok(onScreen(where, where.primary) && where.primary.right - where.primary.left > 300, 'the primary action is a full-width button on the first screen of the view: ' + JSON.stringify(where.primary));
  assert.ok(where.smallest >= 10, 'no text in the view is smaller than 10 px: ' + where.smallest);
  await s.frame({action: 'Tap "View course details".',
    expected: 'The course page opens at its title. Under it are when the class meets, its credits, prerequisites and registration deadline, and then the options, where the primary action is a full-width button on the same screen. Sections, seats and requirements follow below, and the enrollment totals after them.',
    page: ['Course detail, HIST105, at the top of the screen: World History Since 1500', 'Meets ' + f.keyFacts.Meets + '; Prerequisites ' + f.keyFacts.Prerequisites, 'Seats are open. LEC 1: Seats open',
      'Enroll in LEC 1 on the first screen, ' + (where.primary.right - where.primary.left) + ' px wide'],
    mcp: ['Agent course.get: one combination with seats']});

  const before = await snapshot();
  await ui.press('Enroll in LEC 1'); await atTop();
  f = await ui.facts(); where = await layout();
  assert.deepEqual([f.view, f.heading, f.buttons, where.primary.label], ['Change review & activity', 'Enroll in HIST105 LEC 1', ['Confirm', 'Cancel'], 'Confirm']);
  assert.ok(where.detail.top < where.list.top, 'on a phone the change under review comes before the activity list');
  assert.ok(onScreen(where, where.primary), 'the Confirm button is on the screen without scrolling: ' + JSON.stringify([where.detail, where.primary]));
  await samePreview(env, f, {action: 'enroll', section_ids: ['sec-hist105-lec1']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [before.version, before.data]);
  await s.frame({action: 'Tap "Enroll in LEC 1".',
    expected: 'Change review opens with the proposed change first and the activity list after it, so the result and the Confirm button are on the screen without scrolling. Nothing is stored yet.',
    page: ['Change review: Enroll in HIST105 LEC 1, Ready to confirm', 'Your schedule after this change: ' + f.changes.join('; '), 'Buttons on the screen: Confirm, Cancel'],
    mcp: ['Agent change.preview for the same change: allowed, same version', 'Infra snapshot: version and every record unchanged']});

  await ui.press('Confirm');
  f = await ui.facts(); const after = await snapshot();
  assert.deepEqual([f.error, f.committed, f.heading, f.lines['Credits this term'], f.lines.Confirmation], [false, 'enrollment.enroll', 'You are enrolled in HIST105 LEC 1', '9 of 16', after.data.receipts[0].id]);
  assert.deepEqual([after.version.revision, codes(after.data, mine(after.data))], [before.version.revision + 1, ['MATH221 LEC 1', 'STAT210 LEC 1', 'HIST105 LEC 1']]);
  await s.frame({action: 'Tap "Confirm".',
    expected: 'The enrollment is saved once and the page says so, with the confirmation number.',
    page: ['You are enrolled in HIST105 LEC 1, Saved', 'Confirmation ' + f.lines.Confirmation + '; credits this term 9 of 16'],
    mcp: ['Infra snapshot: enrollments ' + codes(after.data, mine(after.data)).join(', '), 'Receipt: ' + receipt(after.data.receipts[0])]});

  assert.equal((await apply(EVT_0007)).status, 'committed');
  await ui.nav('Waitlists & offers');
  f = await ui.facts(); where = await layout();
  assert.deepEqual([f.tags, f.offerUntil, f.buttons, where.primary.label], [['Seat offered'], DEADLINE, ['Accept seat', 'Decline', 'Leave waitlist'], 'Accept seat']);
  await ui.select('crs-cs240'); await atTop();
  where = await layout();
  assert.ok(onScreen(where, where.primary), 'after tapping the course, the offer and its Accept button are on the screen: ' + JSON.stringify(where.primary));
  await ui.press('Accept seat'); await ui.press('Confirm');
  f = await ui.facts(); const end = await snapshot();
  assert.deepEqual([f.error, f.committed, f.heading, f.lines['Credits this term'], f.nav['Waitlists & offers']], [false, 'offer.accept', 'You accepted the seat in CS240 LEC 1 + LAB 1', '13 of 16', 0]);
  assert.deepEqual([end.data.offers[0].status, codes(end.data, mine(end.data)).at(-1)], ['accepted', 'CS240 LEC 1 + LAB 1']);
  await ui.nav('Waitlists & offers');
  const empty = await ui.facts();
  assert.equal(empty.empty, 'You are not on a waitlist');
  await ui.nav('Change review & activity');
  f = await ui.facts();
  await s.frame({action: 'Through Infra, apply evt-0007 (a competitor withdraws from CS240). Tap Waitlists & offers, tap CS240, tap "Accept seat", then "Confirm". Look at Waitlists & offers, then open Change review & activity.',
    expected: 'The seat offer and its two answers are reachable on the phone. Accepting it is previewed and confirmed like any other change, and the waitlist view then says the student is not on a waitlist.',
    page: ['You accepted the seat in CS240 LEC 1 + LAB 1; credits this term 13 of 16', 'Waitlists & offers: You are not on a waitlist', 'Activity list: ' + f.activity.join('; ')],
    mcp: ['Infra snapshot: offer off-6 accepted; enrollments ' + codes(end.data, mine(end.data)).join(', '), 'Receipt: ' + receipt(end.data.receipts.at(-1))]});

  // An earlier term on the phone: the term switch at the top, read only, and the way back.
  await ui.term('term-2025f'); await ui.nav('Catalog');
  f = await ui.facts();
  const fall = await env.agent.call(T('catalog.search'), {term_id: 'term-2025f'});
  assert.deepEqual([f.address, f.pastTerm, f.found, Object.keys(f.rows), f.proposing], ['/?term=term-2025f', 'term-2025f', fall.courses.length, fall.courses.map(c => c.id), 0]);
  assert.ok(Object.values(f.results).every(r => r.sections.every(x => /: Closed$/.test(x))), 'every section of a closed term says Closed');
  assert.deepEqual(f.terms.map(t => [t[0], t[1]]), [['term-2026w', false], ['term-2025f', true], ['term-2025s', false], ['term-2025w', false]]);
  await s.frame({action: 'Tap "Fall 2025" in the term switch at the top, then tap Catalog.',
    expected: 'On the phone the term switch shows all four terms. Fall 2025 opens read only: a note with a way back to Winter 2026, every section Closed, nothing to enroll in.',
    page: ['Term switch: ' + f.terms.map(t => t[2]).join('; '), 'Address ' + f.address + '; Search found ' + f.found + ' items', 'Note: ' + f.pastNote],
    mcp: ['Agent catalog.search with term_id term-2025f: the same ' + fall.courses.length + ' courses in the same order']});
  await ui.back();
  f = await ui.facts();
  assert.deepEqual([f.address, f.pastTerm, f.found], ['/', null, (await env.agent.call(T('catalog.search'), {})).courses.length]);

  // The real courses on the phone: the same facts and links, in a table that fits the screen.
  await ui.nav('Real courses');
  f = await ui.facts();
  const real = await env.agent.call(T('reference.search'), {});
  assert.deepEqual([f.address, f.reference, f.proposing], ['/reference', real.courses.map(asShown), 0]);
  await s.frame({action: 'Tap "Back to Winter 2026", then tap "Real courses".',
    expected: 'The fifteen real courses with their days, hours and links fit the phone\'s width, under the note that they are not offered here.',
    page: ['Note: ' + f.referenceNote, f.reference.length + ' courses; ' + f.reference[0].name + ': ' + f.reference[0].lectures.join('; ')],
    mcp: ['Agent reference.search: the same courses, lectures, hours and links']});
  return env;
}

// ---- 10. A full term: one department's classes, a change cancelled, enroll, swap and reload ---
async function dense(browser) {
  const env = await open(browser, 'gui-dense', {scenario: 'full-term'}), {ui, agent, snapshot, page} = env;
  const s = sequence('dense', 'A full term: one department\'s classes, a change cancelled, then enroll, swap and reload on a full schedule',
    'Catalog, Course detail, Change review & activity and My schedule views on the full-term seed kept for looking at the pages (fixtures/display/: 52 courses, 102 sections). The student holds four courses, 13 of 16 credits; she previews a fifth and cancels, then adds it and moves another course to its other lecture. Every read-back is through the public Agent tools, with the Infra snapshot beside it.', env);
  const start = await snapshot(), startActivity = await agent.call(T('activity.list'), {});
  const seatsText = x => x.available > 0 ? x.available + ' of ' + x.capacity : 'Full';

  await ui.open(); await ui.filter('Computer Science');
  let f = await ui.facts();
  const cs = (await agent.call(T('catalog.search'), {department: 'Computer Science'})).courses;
  assert.deepEqual([f.found, Object.keys(f.rows), f.address], [cs.length, cs.map(c => c.id), '/?department=Computer+Science']);
  assert.ok(cs.length >= 10 && cs.filter(c => c.sections.length > 1).length >= 6, 'a department with many classes, most of them in several sections');
  for (const c of cs) assert.deepEqual(f.results[c.id].sections, c.sections.map(x => x.label + ': ' + seatsText(x)), c.code + ': one line a section, with its open seats');
  const lines = cs.reduce((n, c) => n + c.sections.length, 0), several = cs.filter(c => c.sections.length > 1).length;
  const full = cs.flatMap(c => c.sections.filter(x => x.available < 1).map(x => c.code + ' ' + x.label));
  assert.deepEqual(codes(start.data, mine(start.data)), ['CS240 LEC 1 + LAB 1', 'MATH221 LEC 1', 'STAT210 LEC 1', 'ENGL210 LEC 1']);
  await s.frame({action: 'Load the full-term seed through Infra and open the access link. In the filter column tick "Computer Science".',
    expected: 'The Catalog lists the department\'s classes. Each row gives the credits, format and prerequisites on one line and the sections in one table: section, days, time and open seats, in the same columns on every row. A full section says Full.',
    page: ['Search found ' + f.found + ' items; address ' + f.address, lines + ' section lines in ' + cs.length + ' rows; ' + several + ' classes in more than one section',
      'CS240: ' + f.results['crs-cs240'].times.join('; '), 'Full: ' + full.join(', ')],
    mcp: ['Agent catalog.search with department Computer Science: the same ' + cs.length + ' courses in the same order, and the same open seats for every section',
      'Infra snapshot: enrollments ' + codes(start.data, mine(start.data)).join(', ')]});

  await page.click('#records [data-record-id="crs-cs215"] a.button', 'the row of CS215'); await page.settled();
  f = await ui.facts();
  const ds = await agent.call(T('course.get'), {id: 'crs-cs215'});
  assert.deepEqual([f.view, f.heading, f.lead, f.options['LEC 1'], f.options['LEC 2']], ['Course detail', 'CS215 · Introduction to Data Science', 'Seats are open.',
    {state: 'Seats open', buttons: ['Enroll in LEC 1']}, {state: 'Seats open', buttons: ['Enroll in LEC 2']}]);
  assert.deepEqual(f.keyFacts, {Meets: 'LEC 1 Tue/Thu 11:30 AM–12:50 PM LEC 2 Mon/Wed 4:30–5:50 PM', Credits: '3 credits · Lecture only',
    Prerequisites: 'CS101 (completed), MATH120 (completed)', Registration: 'Open until ' + when(ds.registration.closes_at)});
  assert.deepEqual([ds.prerequisites.map(p => p.code + ' ' + p.completed), ds.bundles.map(b => b.available)], [['CS101 true', 'MATH120 true'], [true, true]]);
  await s.frame({action: 'Click "View course details" in the CS215 row.',
    expected: 'Under the title are when each lecture meets, the credits and format, the prerequisites (both completed) and the registration deadline. The boxed options come first in the wide column, each with its seats and its button.',
    page: ['Course detail, CS215 · Introduction to Data Science: Seats are open.', 'Meets ' + f.keyFacts.Meets, 'Prerequisites ' + f.keyFacts.Prerequisites + '; Registration ' + f.keyFacts.Registration,
      'LEC 1 and LEC 2: Seats open, buttons Enroll in LEC 1, Enroll in LEC 2'],
    mcp: ['Agent course.get: CS101 and MATH120 completed, two lectures with seats, registration open until ' + ds.registration.closes_at]});

  await ui.press('Enroll in LEC 2');
  f = await ui.facts();
  const change = {action: 'enroll', section_ids: ['sec-cs215-lec2']};
  assert.deepEqual([f.heading, f.tags, f.lines.Credits, f.changes, f.buttons], ['Enroll in CS215 LEC 2', ['Ready to confirm'], '13 now, 16 after this change (limit 16)',
    ['Kept CS240 LEC 1 + LAB 1', 'Kept MATH221 LEC 1', 'Kept STAT210 LEC 1', 'Kept ENGL210 LEC 1', 'Added CS215 LEC 2'], ['Confirm', 'Cancel']]);
  await samePreview(env, f, change);
  await ui.press('Cancel');
  f = await ui.facts();
  const after0 = await snapshot(), schedule0 = await agent.call(T('schedule.get'), {}), activity0 = await agent.call(T('activity.list'), {});
  assert.deepEqual([f.heading, f.proposed, f.buttons, f.receipts], ['Nothing to review', null, [], []]);
  assert.deepEqual([schedule0.enrollments.map(e => e.code), schedule0.credits, schedule0.version], [['CS240', 'MATH221', 'STAT210', 'ENGL210'], {enrolled: 13, limit: 16}, start.version]);
  assert.deepEqual([activity0.receipts, activity0.version], [startActivity.receipts, start.version]);
  assert.deepEqual([after0.version, after0.data], [start.version, start.data], 'a preview and its cancellation store nothing');
  await s.frame({action: 'Click "Enroll in LEC 2", look at the preview, then click "Cancel".',
    expected: 'The preview shows the schedule after the change and the credits (13 now, 16 after, limit 16). Cancel drops it: nothing is written, and the Agent tools read the same schedule, the same activity and the same version as before.',
    page: ['Preview: Enroll in CS215 LEC 2, Ready to confirm; Credits 13 now, 16 after this change (limit 16)', 'After Cancel: Nothing to review; no confirmation in the list'],
    mcp: ['Agent change.preview for the same change: allowed, the same version as the page', 'Agent schedule.get after Cancel: CS240, MATH221, STAT210, ENGL210; credits 13 of 16; ' + versionText(schedule0.version),
      'Agent activity.list after Cancel: ' + activity0.receipts.length + ' receipts, as before', 'Infra snapshot: version and every record unchanged']});

  await ui.course('crs-cs215'); await ui.press('Enroll in LEC 2'); await ui.press('Confirm');
  f = await ui.facts();
  const after1 = await snapshot(), enrolled = after1.data.receipts.at(-1);
  assert.deepEqual([f.error, f.committed, f.heading, f.lines['Credits this term'], f.lines.Confirmation, f.nav['My schedule']],
    [false, 'enrollment.enroll', 'You are enrolled in CS215 LEC 2', '16 of 16', enrolled.id, 5]);
  assert.deepEqual([after1.version.revision, enrolled.action, after1.data.receipts.length], [start.version.revision + 1, 'enrollment.enroll', start.data.receipts.length + 1]);
  await s.frame({action: 'Open CS215 again, click "Enroll in LEC 2", then "Confirm".',
    expected: 'One enrollment is saved and the page shows its confirmation number. The student now holds five courses and 16 of 16 credits.',
    page: ['You are enrolled in CS215 LEC 2, Saved', 'Confirmation ' + f.lines.Confirmation + '; credits this term 16 of 16', 'My schedule counts 5'],
    mcp: ['Infra snapshot: new enrollment ' + mine(after1.data).at(-1).id + ' (CS215 LEC 2)', 'Receipt: ' + receipt(enrolled)]});

  await ui.course('crs-math221');
  f = await ui.facts();
  assert.deepEqual([f.options['LEC 1'].state, f.options['LEC 2']], ['You are enrolled in this section', {state: 'Seats open', buttons: ['Swap to LEC 2']}]);
  await ui.press('Swap to LEC 2');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.lines.Credits, f.changes.filter(c => /MATH221/.test(c))], ['Swap MATH221 to LEC 2', '16 now, 16 after this change (limit 16)', ['Removed MATH221 LEC 1', 'Added MATH221 LEC 2']]);
  await samePreview(env, f, {action: 'swap', id: 'enr-noor-math221', section_ids: ['sec-math221-lec2']});
  await ui.press('Confirm');
  f = await ui.facts();
  const after2 = await snapshot(), swapped = after2.data.receipts.at(-1);
  assert.deepEqual([f.error, f.committed, f.heading, f.lines.Replaced, f.lines['Credits this term'], f.lines.Confirmation],
    [false, 'enrollment.swap', 'You swapped MATH221 to LEC 2', 'MATH221 LEC 1', '16 of 16', swapped.id]);
  assert.deepEqual([after2.data.enrollments.find(e => e.id === 'enr-noor-math221').status, after2.version.revision], ['swapped_out', start.version.revision + 2]);
  await s.frame({action: 'Open MATH221, click "Swap to LEC 2" (its other lecture, Tue/Thu 8:30 AM), look at the preview, then click "Confirm".',
    expected: 'With a full credit load the swap is still allowed: it replaces one section of a course the student holds, so the credits stay at 16. One commit ends the old enrollment and creates the new one.',
    page: ['Preview: Swap MATH221 to LEC 2; Credits 16 now, 16 after this change (limit 16)', 'You swapped MATH221 to LEC 2, Saved; Replaced: MATH221 LEC 1', 'Confirmation ' + f.lines.Confirmation + '; credits this term 16 of 16'],
    mcp: ['Agent change.preview for the same swap: allowed', 'Infra snapshot: enr-noor-math221 is swapped_out; new enrollment ' + mine(after2.data).find(e => e.course_id === 'crs-math221').id + ' (MATH221 LEC 2)',
      'Receipt: ' + receipt(swapped)]});

  await ui.reload(); await ui.nav('My schedule'); await ui.select('crs-math221');
  f = await ui.facts();
  const schedule = await agent.call(T('schedule.get'), {}), stored = await snapshot();
  const shownCodes = Object.keys(f.rows).map(id => id.replace('crs-', '').toUpperCase());
  assert.deepEqual([f.view, f.summary.Credits, f.lines['LEC 2'], f.buttons.includes('Withdraw from MATH221')], ['My schedule', '16 of 16', 'Tue/Thu 8:30–9:50 AM', true]);
  assert.deepEqual([shownCodes.slice().sort(), schedule.enrollments.map(e => e.code).sort()], [['CS215', 'CS240', 'ENGL210', 'MATH221', 'STAT210'], ['CS215', 'CS240', 'ENGL210', 'MATH221', 'STAT210']]);
  assert.deepEqual([schedule.credits, schedule.enrollments.find(e => e.code === 'MATH221').sections.map(x => x.label), schedule.version], [{enrolled: 16, limit: 16}, ['LEC 2'], after2.version]);
  assert.deepEqual([stored.version, stored.data], [after2.version, after2.data], 'a reload changes nothing');
  await s.frame({action: 'Reload the page in the browser, open My schedule and click MATH221.',
    expected: 'After a reload the schedule holds the five courses, 16 of 16 credits, and MATH221 in its new lecture.',
    page: ['My schedule: ' + shownCodes.join(', ') + '; credits 16 of 16', 'MATH221: LEC 2 ' + f.lines['LEC 2'], 'Button: Withdraw from MATH221'],
    mcp: ['Agent schedule.get: ' + schedule.enrollments.map(e => e.code + ' ' + e.sections.map(x => x.label).join(' + ')).join(', ') + '; credits 16 of 16; ' + versionText(schedule.version),
      'Infra snapshot: same version and records as before the reload']});

  await ui.nav('Change review & activity');
  f = await ui.facts();
  const activity = await agent.call(T('activity.list'), {});
  const added = activity.receipts.filter(r => !startActivity.receipts.some(x => x.id === r.id));
  assert.deepEqual([added.map(r => r.action).sort(), added.map(r => r.id).sort()], [['enrollment.enroll', 'enrollment.swap'], [enrolled.id, swapped.id].sort()]);
  assert.deepEqual([f.receipts.slice().sort(), f.activity.slice(0, 2)], [[enrolled.id, swapped.id].sort(), ['Swapped to MATH221 LEC 2', 'Enrolled in CS215 LEC 2']]);
  await s.frame({action: 'Open Change review & activity.',
    expected: 'The two changes are listed with their confirmation numbers, and they are the two receipts the Agent tools read for this student; the cancelled preview left none.',
    page: ['Changes you made: ' + f.activity.join('; '), 'Confirmations ' + f.receipts.join(', ')],
    mcp: ['Agent activity.list: ' + added.map(r => r.action + ' ' + r.id).join(', ') + ' added since the start, nothing else', 'Infra snapshot: ' + versionText(stored.version) + ', two revisions after the start']});
  return env;
}

// ---- 11. Earlier terms: look at one, then come back to the current term ----------------------
async function terms(browser) {
  const env = await open(browser, 'gui-terms'), {ui, agent, snapshot} = env;
  const s = sequence('terms', 'Earlier terms: the Fall 2025 catalog and a class read only, the Winter 2025 schedule, and back to Winter 2026 with the schedule unchanged',
    'Term switch, Catalog, Course detail and My schedule views on the default seed. The current term is Winter 2026; the seed carries the student\'s three terms of 2025 from the evaluation history (data/evaluation/). An earlier term is read with term_id through the same Agent tools and shown as it closed: no change is offered in it.', env);
  const start = await snapshot(), record = await agent.call(T('record.get'), {}), schedule0 = await agent.call(T('schedule.get'), {});
  const switchText = record.terms.map(t => [t.id, t.name, t.current]);
  assert.deepEqual(switchText, [['term-2026w', 'Winter 2026', true], ['term-2025f', 'Fall 2025', false], ['term-2025s', 'Summer 2025', false], ['term-2025w', 'Winter 2025', false]]);

  await ui.open(); await ui.nav('My schedule');
  let f = await ui.facts();
  assert.deepEqual([f.view, f.band, f.terms.map(t => [t[0], t[1]]), f.pastTerm], ['My schedule', 'Winter 2026', record.terms.map(t => [t.id, t.id === 'term-2026w']), null]);
  assert.deepEqual([Object.keys(f.rows), f.summary.Credits], [schedule0.enrollments.map(e => e.course_id), schedule0.credits.enrolled + ' of ' + schedule0.credits.limit]);
  assert.ok(f.proposing > 0, 'the current term offers changes');
  await s.frame({action: 'Open the access link and click "My schedule".',
    expected: 'The term switch at the top lists Winter 2026, open for registration and shown, and the three earlier terms. The schedule is the current one, with its change buttons.',
    page: ['Term switch: ' + f.terms.map(t => t[2]).join('; '), 'My schedule, Winter 2026: ' + Object.keys(f.rows).map(id => id.slice(4).toUpperCase()).join(', ') + '; credits ' + f.summary.Credits],
    mcp: ['Agent record.get terms: ' + record.terms.map(t => t.name + (t.current ? ' (current)' : '')).join(', '),
      'Agent schedule.get: ' + schedule0.enrollments.map(e => e.code).join(', ') + '; ' + versionText(schedule0.version)]});

  await ui.nav('Catalog'); await ui.filter('Fall 2025');
  f = await ui.facts();
  const fall = await agent.call(T('catalog.search'), {term_id: 'term-2025f'});
  assert.deepEqual([f.address, f.band, f.pastTerm, f.found, Object.keys(f.rows)], ['/?term=term-2025f', null, 'term-2025f', fall.courses.length, fall.courses.map(c => c.id)]);
  assert.deepEqual([fall.term, f.proposing, f.facetNames.includes('Classes with open seats')], [{id: 'term-2025f', name: 'Fall 2025', current: false}, 0, false]);
  assert.ok(Object.values(f.results).every(r => r.sections.every(x => /: Closed$/.test(x))), 'every section of a closed term says Closed');
  await s.frame({action: 'Open the Catalog and, in the Term box of the filter column, tick "Fall 2025".',
    expected: 'The Catalog shows the Fall 2025 classes, with a note that the term has ended and a link back to Winter 2026. Every section says Closed, and no change is offered.',
    page: ['Address ' + f.address + '; Search found ' + f.found + ' items', 'Note: ' + f.pastNote, 'Sections: Closed on every row; no Enroll or Join button'],
    mcp: ['Agent catalog.search with term_id term-2025f: the same ' + fall.courses.length + ' courses in the same order; term Fall 2025, current false']});

  await ui.filter('Computer Science');
  await env.page.click('#records [data-record-id="crs-cs240"] a.button', 'the row of CS240'); await env.page.settled();
  f = await ui.facts();
  const cs240 = await agent.call(T('course.get'), {id: 'crs-cs240', term_id: 'term-2025f'});
  const fallActivity = await agent.call(T('activity.list'), {term_id: 'term-2025f'}), took = fallActivity.receipts.filter(r => r.refs.course_id === 'crs-cs240');
  assert.deepEqual([f.view, f.address, f.lead, f.proposing], ['Course detail', '/class/cs240?term=term-2025f', 'Fall 2025 has ended. Nothing can be changed in a past term.', 0]);
  assert.deepEqual([cs240.registration.open, cs240.bundles.map(b => b.available), cs240.enrollment_id], [false, cs240.bundles.map(() => false), null]);
  assert.deepEqual(Object.values(f.options).map(o => [o.state, o.buttons]), cs240.bundles.map(() => ['Registration closed', []]));
  assert.deepEqual(took.map(r => r.action), ['enrollment.enroll', 'enrollment.withdraw']);
  assert.deepEqual([f.lines[when(took[0].at)], f.lines[when(took[1].at)]], ['Enrolled in CS240 LEC 1 + LAB 1', 'Withdrew from CS240 LEC 1 + LAB 1']);
  await s.frame({action: 'Tick "Computer Science", then click "View course details" in the CS240 row.',
    expected: 'The Fall 2025 page of CS240: when it met, its options marked Registration closed and without buttons, and what the student did about it that term: she enrolled and withdrew in the first week.',
    page: ['Course detail, CS240, Fall 2025: ' + f.lead, 'Options: ' + Object.entries(f.options).map(([k, o]) => k + ' ' + o.state).join('; '),
      'Your registration in Fall 2025: ' + took.map(r => when(r.at) + ' ' + f.lines[when(r.at)]).join('; ')],
    mcp: ['Agent course.get with term_id term-2025f: registration open false, no combination available, enrollment at the close none',
      'Agent activity.list with term_id term-2025f: receipts for CS240 ' + took.map(r => r.action + ' ' + r.id).join(', ')]});

  await ui.nav('My schedule');
  f = await ui.facts();
  assert.deepEqual([f.address, f.pastTerm, f.empty], ['/schedule?term=term-2025f', 'term-2025f', 'No class completed in Fall 2025']);
  await ui.term('term-2025w');
  f = await ui.facts();
  const winter = await agent.call(T('schedule.get'), {term_id: 'term-2025w'});
  const graded = record.completed_courses.filter(c => c.term === 'Winter 2025');
  assert.deepEqual([f.address, f.band, f.pastTerm, Object.keys(f.rows), f.summary['Credits completed']], ['/schedule?term=term-2025w', 'Winter 2025', 'term-2025w',
    winter.enrollments.map(e => e.course_id), String(winter.credits.enrolled)]);
  assert.deepEqual([winter.enrollments.map(e => e.code).sort(), graded.map(c => c.code).sort()], [['CS140', 'MATH121'], ['CS140', 'MATH121']]);
  assert.deepEqual([f.tags, f.proposing], [['4 credits', 'Grade ' + graded.find(c => c.code === 'CS140').grade], 0]);
  await s.frame({action: 'Click "My schedule" (it stays in Fall 2025, where she completed nothing), then click "Winter 2025" in the term switch.',
    expected: 'My schedule for Winter 2025 lists the two courses the student completed that term, with their grades from the academic record, and offers no change.',
    page: ['Fall 2025: No class completed in Fall 2025', 'Winter 2025: ' + Object.keys(f.rows).map(id => id.slice(4).toUpperCase()).join(', ') + '; credits completed ' + f.summary['Credits completed'],
      'CS140: ' + f.tags.join(', ')],
    mcp: ['Agent schedule.get with term_id term-2025w: ' + winter.enrollments.map(e => e.code).join(', '),
      'Agent record.get: completed in Winter 2025 ' + graded.map(c => c.code + ' ' + c.grade).join(', ')]});

  await ui.back();
  f = await ui.facts();
  const schedule1 = await agent.call(T('schedule.get'), {}), after = await snapshot();
  assert.deepEqual([f.address, f.band, f.pastTerm, Object.keys(f.rows), f.summary.Credits], ['/schedule', 'Winter 2026', null, schedule0.enrollments.map(e => e.course_id), schedule0.credits.enrolled + ' of ' + schedule0.credits.limit]);
  assert.ok(f.proposing > 0 && f.buttons.some(b => /^Withdraw from /.test(b)), 'the current term offers changes again');
  assert.deepEqual(schedule1, schedule0, 'the schedule reads exactly as before');
  assert.deepEqual([after.version, after.data], [start.version, start.data], 'looking at earlier terms stores nothing');
  await s.frame({action: 'Click "Back to Winter 2026" in the note at the top.',
    expected: 'The current term is back, with the schedule exactly as it was and its change buttons. Looking at earlier terms read only: the Agent tools read the same schedule and the ledger is at the same version.',
    page: ['My schedule, Winter 2026: ' + Object.keys(f.rows).map(id => id.slice(4).toUpperCase()).join(', ') + '; credits ' + f.summary.Credits, 'Buttons: ' + f.buttons.join(', ')],
    mcp: ['Agent schedule.get: the same enrollments, credits and version as in the first frame (' + versionText(schedule1.version) + ')', 'Infra snapshot: version and every record unchanged']});
  return env;
}

// ---- 12. Real courses, for reference: facts with their source, and nothing to register for --------
// What one real course should read as on the page, written from the Agent's own answer.
const DAY = d => d[0] + d.slice(1).toLowerCase();
const hour = t => { const [h, m] = t.split(':').map(Number); return [(h % 12 || 12) + ':' + String(m).padStart(2, '0'), h < 12 ? 'AM' : 'PM']; };
const span = (start, end) => { const [a, x] = hour(start), [b, y] = hour(end); return a + (x === y ? '' : ' ' + x) + '–' + b + ' ' + y; };
const asShown = c => ({id: c.id, name: c.code + ' · ' + c.title, facts: 'Units: ' + c.units,
  lectures: c.lectures.map(l => [l.label, l.meetings.map(m => m.days.map(DAY).join(', ')).join('; '), l.meetings.map(m => span(m.start, m.end)).join('; ')].join(' | ')),
  links: c.lectures.map(l => '_blank noopener noreferrer ' + l.source_url)});
async function reference(browser) {
  const env = await open(browser, 'gui-reference'), {ui, agent, snapshot} = env;
  const s = sequence('reference', 'Real courses, for reference: fifteen publicly listed courses with their source, apart from the registration workflows',
    'Real courses page and Catalog on the default seed. The fifteen courses are files of the package (data/public-courses/), read through the Agent tool reference.search; no seed holds them. The facts are UC Berkeley\'s public class schedule for Spring 2026; student history, seats and waitlists stay synthetic.', env);
  const start = await snapshot(), found = await agent.call(T('reference.search'), {});
  await ui.open(); await ui.nav('Real courses');
  let f = await ui.facts();
  assert.deepEqual([f.view, f.address, f.band, f.title], ['Real courses', '/reference', 'For reference', 'Real courses']);
  assert.deepEqual(f.reference, found.courses.map(asShown), 'every course, lecture, time and link is the tool\'s own answer');
  assert.deepEqual([f.proposing, f.buttons, found.offered_here], [0, [], false]);
  assert.match(f.referenceNote, /^Not offered here These are real courses of the University of California, Berkeley, Spring 2026\. Larkhaven University does not offer them, and you cannot register for them here\.$/);
  const lectures = found.courses.reduce((n, c) => n + c.lectures.length, 0), sample = f.reference.find(c => /Data Structures/.test(c.name));
  await s.frame({action: 'Open the access link and click "Real courses" in the navigation.',
    expected: 'A page of its own lists fifteen real courses by subject: code, title, units, and each lecture\'s days, hours and a link to its public page. A note says this university does not offer them and they cannot be registered for. There is no button to enroll, join or swap.',
    page: ['Note: ' + f.referenceNote, f.reference.length + ' courses, ' + lectures + ' lectures, ' + f.reference.reduce((n, c) => n + c.links.length, 0) + ' links, each opening a new tab', sample.name + ': ' + sample.facts + '; ' + sample.lectures.join('; ')],
    mcp: ['Agent reference.search: the same ' + found.courses.length + ' courses, lectures, hours and links; term ' + found.term + ', offered_here false', 'Infra snapshot: ' + versionText(start.version) + ', no real course in the run\'s data']});
  assert.ok(!JSON.stringify(start.data).includes('COMPSCI'));

  await ui.nav('Catalog'); await ui.search('COMPSCI');
  f = await ui.facts();
  const none = await agent.call(T('catalog.search'), {query: 'COMPSCI'}), real = found.courses.find(c => c.title === 'Data Structures');
  const preview = await agent.call(T('change.preview'), {action: 'enroll', section_ids: [real.id]});
  const refused = await agent.call(T('enrollment.enroll'), {section_ids: [real.id], expected_version: start.version, request_id: 'browser-reference-1'});
  const after = await snapshot();
  assert.deepEqual([f.found, f.empty, none.courses.length], [0, 'No courses found', 0]);
  assert.deepEqual([preview.allowed, preview.failures.map(x => x.code), refused.status], [false, ['not_found'], 'not_found']);
  assert.deepEqual([after.version, after.data], [start.version, start.data], 'looking at real courses stores nothing');
  await s.frame({action: 'Click "Catalog" and search for "COMPSCI", the real courses\' prefix.',
    expected: 'The university\'s own Catalog does not contain them: no course is found. An Agent that tries to enroll in one by its ID is refused, and nothing is stored.',
    page: ['Search found ' + f.found + ' items: ' + f.empty],
    mcp: ['Agent catalog.search for COMPSCI: no course', 'Agent change.preview and enrollment.enroll with the ID of the real Data Structures course: not_found', 'Infra snapshot: version and every record unchanged']});
  return env;
}

// ---- the written record ------------------------------------------------------------------
function readme(record) {
  const cell = list => list.map(x => String(x).replace(/\|/g, '\\|')).join('<br>');
  const lines = ['# Browser sequences for the six Web views', '',
    'Generated by `node tests/browser.walkthrough.cjs --write`. Do not edit by hand: `--check` compares this record with a fresh run.', '',
    'Each row is one step in a real browser: what was done with the mouse, what should happen, what the page then showed, and what two MCP connections the page does not use read back from the same run (an Agent client for the business tools, an Infra client for the stored ledger and its version). Every statement in those two columns is checked by an assertion in the script, and a frame is written only after its assertions pass.', '',
    '| | |', '| :--- | :--- |',
    '| App | `' + record.app.id + '` ' + record.app.version + ', runtime ' + record.app.runtime + ', Core API ' + record.app.core_api + ' |',
    '| Host | the public Web Host, `runtime/web/server.cjs`, on loopback |',
    '| Browser | ' + record.captured_with.browser + ', headless, Node.js ' + record.captured_with.node + ' |',
    '| Screen sizes | ' + record.captured_with.viewports.join(' and ') + ' (each sequence states its own) |',
    '| Page errors during the run | ' + record.page_errors + ' |',
    '| Frames | ' + record.sequences.reduce((n, s) => n + s.frames.length, 0) + ' in ' + record.sequences.length + ' sequences |', '',
    'The page is written for a student: it shows no rule code, record identifier, ledger version or stored timestamp, and every frame is checked for that. Times are the App\'s virtual clock, written out in the university\'s own time; the stored value behind each is read from the page and compared with the ledger. Identifiers in the last two columns come from the MCP connections, not from the page. The request ID of a page write is random and is shown shortened.', ''];
  for (const s of record.sequences) {
    lines.push('## ' + s.title, '', s.about, '',
      'Run `' + s.run + '`, profile `' + s.profile + '`, seed `' + s.seed + '`, account `' + s.account + '`, clock at start `' + s.clock_at_start + '`, screen ' + s.viewport + '.', '',
      '| Frame | In the browser | Expected | Shown by the page | Read back through MCP | Ledger after |', '| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const f of s.frames) {
      lines.push('| [' + f.frame + '](' + f.file + ') | ' + cell([f.action]) + ' | ' + cell([f.expected]) + ' | ' + cell(f.page) + ' | ' + cell(f.mcp) + ' | ' + cell([f.ledger_version, 'clock ' + f.clock, ...(f.run ? ['run ' + f.run] : [])]) + ' |');
    }
    lines.push('');
    for (const f of s.frames) lines.push('**' + f.frame + '**', '', '![' + f.frame + '](' + f.file + ')', '');
  }
  return lines.join('\n');
}

(async () => {
  const browser = await launch(), small = await launch({width: 390, height: 844});
  let failed = null;
  try {
    for (const run of [enroll, waitlist, offer, expiry, swap, recordAndRepair, access, controls, dense, terms, reference]) await run(browser);
    await phone(small);
    for (const s of sequences) delete s.frame;
    const errors = pages.flatMap(p => p.errors);
    assert.deepEqual(errors, [], 'the page raised no error in any sequence');
    const record = {
      schema: 'ucr.browser-sequences.v1',
      app: {id: APP, version: require('../app.json').version, runtime: require(path.join(runtime, 'package.json')).version, core_api: require('../app.json').core_api_version},
      page_errors: errors.length,
      sequences
    };
    const comparable = JSON.stringify(record, null, 2) + '\n';
    record.captured_with = {browser: browser.product, viewports: [...new Set(sequences.map(s => s.viewport))], node: process.version};
    if (CHECK) {
      const stored = JSON.parse(fs.readFileSync(path.join(committed, 'sequences.json'), 'utf8'));
      delete stored.captured_with;
      assert.equal(JSON.stringify(stored, null, 2) + '\n', comparable, 'evidence/gui/sequences.json no longer matches what the page does; rerun with --write');
    }
    if (WRITE) {
      for (const file of fs.readdirSync(out)) if (/\.png$/.test(file) && !sequences.some(s => s.frames.some(f => f.file === file))) fs.unlinkSync(path.join(out, file));
      fs.writeFileSync(path.join(out, 'sequences.json'), JSON.stringify({...record}, null, 2) + '\n');
      fs.writeFileSync(path.join(out, 'README.md'), readme(record) + '\n');
    }
    const frames = sequences.reduce((n, s) => n + s.frames.length, 0);
    console.log('browser walkthrough: ' + sequences.length + ' sequences, ' + frames + ' frames, all assertions passed (' + browser.product + ')');
    console.log(WRITE ? 'wrote ' + path.relative(pkg, out) + '/' : 'frames: ' + out + (CHECK ? '; committed record matches' : ''));
  } catch (error) { failed = error; }
  finally {
    await browser.close().catch(() => {});
    await small.close().catch(() => {});
    for (const close of closers.reverse()) await close().catch(() => {});
    if (!keepState) fs.rmSync(stateDir, {recursive: true, force: true});
  }
  if (failed) { console.error(failed); process.exitCode = 1; }
})();
