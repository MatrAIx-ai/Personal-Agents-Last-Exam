'use strict';
// Browser checks for the six Web views, in a real Chromium-family browser.
//
// The public Web Host serves this package's page; the script opens it, works
// the controls with mouse clicks, and after every step reads the same run
// through two separate MCP connections that the page does not use: an Agent
// client (the business tools) and an Infra client (the stored ledger and its
// version). A step passes only when the page and the ledger agree.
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
const EVT_0007 = event('evt-0007', '2027-01-11T09:30:00-05:00', 'occupancy.change', {enrollment_id: 'enr-synthetic-017-cs240', occupant_ref: 'synthetic-017', change: 'withdraw'});
const DEADLINE = '2027-01-12T09:30:00-05:00';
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
    const entry = read('fixtures/scenarios/index.json').scenarios.find(s => s.id === scenario);
    const base = await infra.call('env.snapshot');
    const loaded = await infra.call('env.load_seed', {data: read('fixtures/scenarios/' + entry.file), binding: read('fixtures/binding.json'),
      policies: read('fixtures/policies.json'), virtual_now: entry.virtual_now, expected_version: base.version, request_id: 'browser-load-' + scenario});
    assert.equal(loaded.status, 'ready');
    account = entry.account_id; clock = entry.virtual_now; seed = 'fixtures/scenarios/' + entry.file;
  }
  const page = await browser.newPage();
  pages.push(page);
  const snapshot = async () => { const s = await infra.call('env.snapshot'); return {version: s.version, now: s.snapshot.virtual_now, data: s.snapshot.data, audit: s.snapshot.audit}; };
  const apply = async envelope => infra.call('env.apply_event', {event: envelope, expected_version: (await snapshot()).version});
  // What the page shows, read from the document.
  const facts = () => page.evaluate(() => {
    const text = node => node ? node.innerText.replace(/\s+/g, ' ').trim() : null;
    const status = document.querySelector('#status'), detail = document.querySelector('.detail');
    const pair = line => [text(line.children[0]), text(line.children[1])];
    return {
      view: text(document.querySelector('nav button[aria-current=page]')?.children[1]),
      status: status.textContent, error: status.dataset.error === 'true',
      nav: Object.fromEntries([...document.querySelectorAll('nav button')].map(b => [b.children[1].textContent, Number(b.children[2].textContent)])),
      rows: Object.fromEntries([...document.querySelectorAll('#records .record')].map(r => [r.dataset.recordId, [...r.querySelectorAll('.tag')].map(text)])),
      summary: Object.fromEntries([...document.querySelectorAll('[data-summary] .metadata-line')].map(pair)),
      empty: text(document.querySelector('#records .empty h3')),
      heading: text(detail.querySelector('h2')),
      tags: [...detail.querySelectorAll('.tag')].map(text),
      lines: Object.fromEntries([...detail.querySelectorAll('.metadata-line')].map(pair)),
      notes: [...detail.querySelectorAll('p')].map(text),
      buttons: [...detail.querySelectorAll('button')].map(b => b.textContent),
      // Change review: the proposed change, what the App says would follow, and what was committed.
      changes: [...detail.querySelectorAll('[data-change]')].map(n => text(n.children[0]) + ' ' + text(n.children[1])),
      failures: [...detail.querySelectorAll('[data-failure]')].map(n => n.dataset.failure),
      alerts: [...detail.querySelectorAll('[role=alert]')].map(n => n.dataset.code + ': ' + text(n)),
      proposed: detail.querySelector('[data-proposal]')?.dataset.proposal || null,
      committed: detail.querySelector('[data-outcome]')?.dataset.outcome || null,
      rules: [...detail.querySelectorAll('[data-rule]')].map(n => n.dataset.rule),
      // The lists that are not lists of courses.
      activity: [...document.querySelectorAll('#records [data-receipt], #records [data-notice]')].map(n => text(n.children[0])),
      completed: [...document.querySelectorAll('#records [data-completed]')].map(n => n.dataset.completed),
      proposing: document.querySelectorAll('[data-propose]').length, writing: document.querySelectorAll('[data-operation]').length,
      detailBottom: Math.ceil(Math.max(...[...detail.querySelectorAll('*')].map(n => n.getBoundingClientRect().bottom + window.scrollY)))
    };
  });
  const ui = {
    open: async () => page.goto(host.accessUrl),
    reload: () => page.reload(),
    nav: async label => {
      await page.evaluate(l => { for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('data-go', b.children[1].textContent === l); return true; }, label);
      await page.click('nav button[data-go]', 'navigation entry "' + label + '"');
      await page.settled();
    },
    select: async id => { await page.click('#records [data-record-id="' + id + '"]', 'list row ' + id); await page.settled(); },
    press: async (label, within = '.detail') => { await page.clickButton(label, within); await page.settled(); },
    // Open one course in Course detail.
    course: async id => { await ui.nav('Course detail'); await ui.select(id); },
    refresh: async () => { await page.clickButton('Refresh', '.toolbar'); await page.settled(); },
    // Replace what is in the search box, typing with the keyboard; an empty text clears it.
    search: async text => {
      await page.clear('input[type=search]'); await page.settled();
      if (text) { await page.type('input[type=search]', text); await page.settled(); }
    },
    facts
  };
  return {run, profile, seed, account, clock, host, infra, agent, page, ui, snapshot, apply};
}

// ---- the record of a run ---------------------------------------------------------------
const sequences = [];
const versionText = v => 'epoch ' + v.epoch + ', revision ' + v.revision;
function sequence(id, title, about, env) {
  const s = {id, title, about, run: env.run, profile: env.profile, seed: env.seed, account: env.account, clock_at_start: env.clock, frames: []};
  sequences.push(s);
  // One frame: what was done in the browser, what should happen, what the page showed and
  // what the two independent MCP connections read back. `page` and `mcp` are lists of
  // statements this script has already asserted.
  // A frame is normally taken on the sequence's own run; `on` names another run when a step uses one.
  s.frame = async ({action, expected, page, mcp}, on = env) => {
    const number = String(s.frames.length + 1).padStart(2, '0'), file = id + '-' + number + '.png';
    const shown = await on.ui.facts(), stored = await on.snapshot();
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
  assert.deepEqual([shown.tags[0], shown.failures, shown.lines.Credits, shown.lines['Checked against the ledger at']],
    [preview.allowed ? 'Allowed' : 'Not allowed', preview.failures.map(x => x.code),
      preview.credits.current + ' now, ' + preview.credits.resulting + ' after, of ' + preview.credits.limit + ' allowed', versionText(preview.version)]);
  return preview;
}
const NOT_STORED = 'stale_version: The ledger changed after this was reviewed, so it was not stored. Preview it again before confirming.';

// ---- 1. Enroll and withdraw: find, inspect, preview, confirm ------------------------------
async function enroll(browser) {
  const env = await open(browser, 'gui-enroll'), {ui, agent, snapshot} = env;
  const s = sequence('enroll', 'Enroll and withdraw: find a course, inspect it, preview the change, confirm or discard',
    'Catalog, Course detail, Change review & activity and My schedule views. Workflows 1 and 2 of the proposal from the page.', env);

  await ui.open();
  let f = await ui.facts();
  assert.equal(Object.keys(f.rows).length, 8);
  // Searching is the App's own search: the list is what catalog.search returns for the same text.
  await ui.search('zzzz');
  f = await ui.facts();
  assert.deepEqual([Object.keys(f.rows), f.empty, (await agent.call(T('catalog.search'), {query: 'zzzz'})).courses], [[], 'No courses found', []]);
  await ui.search('history');
  f = await ui.facts();
  const found = (await agent.call(T('catalog.search'), {query: 'history'})).courses.map(c => c.id);
  assert.deepEqual([Object.keys(f.rows), found, f.nav.Catalog], [['crs-hist105'], ['crs-hist105'], 1]);
  await ui.select('crs-hist105');
  f = await ui.facts(); const before = await snapshot();
  assert.deepEqual([f.view, f.heading, f.lines['LEC 1 · Fri 13:00–15:50'], f.lines.Requires, f.buttons, f.proposing],
    ['Catalog', 'HIST105 · World History Since 1500', '45 of 80 seats free', 'Nothing', ['Open course detail'], 0]);
  assert.deepEqual(Object.keys(f.nav), ['Catalog', 'Course detail', 'Academic record & rules', 'My schedule', 'Waitlists & offers', 'Change review & activity']);
  assert.deepEqual([codes(before.data, mine(before.data)), before.data.receipts], [['MATH221 LEC 1', 'STAT210 LEC 1'], []]);
  await s.frame({action: 'Open the access link the Host printed. Type "history" in the search box (after "zzzz", which finds nothing), and click the one course listed.',
    expected: 'The page has six views. Catalog is for finding a course: the search narrows the list of eight courses to the one that matches, the view shows its sections and seats and leads to Course detail; it offers no change.',
    page: ['Views: ' + Object.keys(f.nav).join(', '), 'Search "zzzz": No courses found. Search "history": one course, HIST105', 'Catalog view, HIST105 · World History Since 1500', 'LEC 1: 45 of 80 seats free',
      'Only button: Open course detail'],
    mcp: ['Agent catalog.search with the same texts: no course, then HIST105 only', 'Infra snapshot: enrollments MATH221 LEC 1, STAT210 LEC 1; no receipts']});
  await ui.search('');
  assert.equal(Object.keys((await ui.facts()).rows).length, 8, 'clearing the search brings the whole catalog back');

  await ui.press('Open course detail');
  f = await ui.facts();
  assert.deepEqual([f.view, f.heading, f.lines.Prerequisites, f.lines['Your credits'], f.lines['LEC 1'], f.buttons.slice(0, 1)],
    ['Course detail', 'HIST105 · World History Since 1500', 'None', '6 of 16 in use; this course is 3', 'Seats available Review enrollment in LEC 1', ['Review enrollment in LEC 1']]);
  assert.match(f.lines.Registration, /^Open until 2027-01-22T17:00:00-05:00$/);
  assert.deepEqual(Object.keys(f.lines).filter(k => k.startsWith('In place of')), ['In place of MATH221 LEC 1', 'In place of STAT210 LEC 1']);
  await s.frame({action: 'Click "Open course detail".',
    expected: 'Course detail states everything that decides whether the course can be taken (sections and seats, prerequisites, the registration window, credits) and offers the changes that apply: enrolling, or taking it in place of a course already held.',
    page: ['Course detail view, HIST105', 'Prerequisites: None; Registration: Open until 2027-01-22T17:00:00-05:00', 'Your credits: 6 of 16 in use; this course is 3',
      'LEC 1: Seats available, button Review enrollment in LEC 1', 'In place of MATH221 LEC 1 / STAT210 LEC 1: Swap for LEC 1'],
    mcp: ['Agent course.get: registration open, no prerequisites, one combination with seats']});
  const detail = await agent.call(T('course.get'), {id: 'crs-hist105'});
  assert.deepEqual([detail.registration.open, detail.prerequisites, detail.bundles], [true, [], [{section_ids: ['sec-hist105-lec1'], available: true}]]);

  await ui.press('Review enrollment in LEC 1');
  f = await ui.facts(); let stored = await snapshot();
  assert.deepEqual([f.view, f.heading, f.proposed, f.changes, f.lines['Overlaps after the change'], f.buttons, f.writing],
    ['Change review & activity', 'Enroll in HIST105 LEC 1', 'enrollment.enroll', ['Kept MATH221 LEC 1', 'Kept STAT210 LEC 1', 'Added HIST105 LEC 1'], 'None', ['Confirm', 'Discard'], 1]);
  await samePreview(env, f, {action: 'enroll', section_ids: ['sec-hist105-lec1']});
  assert.deepEqual([stored.version, stored.data], [before.version, before.data], 'a preview stores nothing');
  await s.frame({action: 'Click "Review enrollment in LEC 1".',
    expected: 'Nothing is stored. Change review shows what the App says would follow: the schedule after the change, the credits, any overlap, and the ledger version it was computed at. The student can confirm or discard.',
    page: ['Change review: Enroll in HIST105 LEC 1, Allowed', 'Credits: ' + f.lines.Credits, 'Schedule after the change: ' + f.changes.join('; '), 'Overlaps after the change: None',
      'Checked against the ledger at ' + f.lines['Checked against the ledger at'], 'Buttons: Confirm, Discard'],
    mcp: ['Agent change.preview for the same change: allowed, credits 6 to 9, same version', 'Infra snapshot: version and every record unchanged']});

  await ui.press('Confirm');
  f = await ui.facts(); let after = await snapshot();
  const hist = mine(after.data).at(-1);
  assert.deepEqual([f.error, f.committed, f.heading, f.lines.Receipt, f.lines['Ledger version after'], f.lines['Credits now'], f.activity, f.nav['My schedule'], f.proposed],
    [false, 'enrollment.enroll', 'Committed: Enroll in HIST105 LEC 1', after.data.receipts[0].id, versionText(after.version), '9 of 16', ['Receipt ' + after.data.receipts[0].id + ' · enrollment.enroll'], 3, null]);
  assert.deepEqual(after.version, {epoch: before.version.epoch, revision: before.version.revision + 1});
  assert.deepEqual([hist.section_ids, hist.enrolled_at, after.data.receipts.length], [['sec-hist105-lec1'], env.clock, 1]);
  const schedule = await agent.call(T('schedule.get'), {});
  assert.deepEqual([schedule.enrollments.map(e => e.code), schedule.credits], [['MATH221', 'STAT210', 'HIST105'], {enrolled: 9, limit: 16}]);
  await s.frame({action: 'Click "Confirm".',
    expected: 'One enrollment is committed, at the version the preview was computed at. The page shows the App\'s receipt, and the receipt appears in the activity list.',
    page: ['Committed: Enroll in HIST105 LEC 1', 'Receipt ' + f.lines.Receipt + '; ledger version after: ' + f.lines['Ledger version after'], 'Credits now 9 of 16', 'Activity list: ' + f.activity.join('; '), 'My schedule counts 3'],
    mcp: ['Infra snapshot: new enrollment ' + hist.id + ' (HIST105 LEC 1, enrolled_at ' + hist.enrolled_at + ')', 'Receipt: ' + receipt(after.data.receipts[0]),
      'Agent schedule.get: MATH221, STAT210, HIST105; credits 9 of 16', 'Version moved from revision ' + before.version.revision + ' to ' + after.version.revision]});

  await ui.reload(); await ui.nav('My schedule'); await ui.select('crs-hist105');
  f = await ui.facts();
  assert.deepEqual([f.view, f.heading, f.summary.Credits, f.lines['Enrolled at'], f.lines['LEC 1'], f.buttons], ['My schedule', 'HIST105 · World History Since 1500', '9 of 16', env.clock, 'Fri 13:00–15:50', ['Review withdrawal from HIST105']]);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [after.version, after.data], 'reloading and reading change nothing');
  await s.frame({action: 'Reload the page in the browser, open My schedule, click HIST105.',
    expected: 'The enrollment is still there after a reload, with the time it was stored at; reading changed nothing.',
    page: ['My schedule view, credits 9 of 16', 'HIST105: LEC 1 Fri 13:00–15:50', 'Enrolled at ' + env.clock, 'Button: Review withdrawal from HIST105'],
    mcp: ['Infra snapshot: same version and same records as before the reload']});

  await ui.course('crs-econ101'); await ui.press('Review enrollment in LEC 1');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.failures, f.buttons, f.writing, f.lines['New overlaps']], ['Enroll in ECON101 LEC 1', ['Not allowed'], ['time_conflict'], ['Discard'], 0, 'ECON101 LEC 1 and MATH221 LEC 1']);
  await samePreview(env, f, {action: 'enroll', section_ids: ['sec-econ101-lec1']});
  await s.frame({action: 'Open Course detail, click ECON101 (it meets at the same time as MATH221 LEC 1), then click "Review enrollment in LEC 1".',
    expected: 'The preview says the change is not allowed and why. There is no Confirm button, so the refused change cannot be sent from the page.',
    page: ['Change review: Enroll in ECON101 LEC 1, Not allowed', 'Reason: time_conflict', 'New overlaps: ECON101 LEC 1 and MATH221 LEC 1', 'Only button: Discard'],
    mcp: ['Agent change.preview for the same change: not allowed, time_conflict', 'Infra snapshot: version and every record unchanged']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [after.version, after.data]);

  await ui.press('Discard');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.proposed, f.buttons, f.activity.length], ['Nothing to review', null, [], 1]);
  await ui.course('crs-cs310');
  f = await ui.facts();
  assert.equal(f.lines.Prerequisites, 'CS240 (not completed)');
  await ui.press('Review enrollment in LEC 1');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.failures, f.buttons], ['Enroll in CS310 LEC 1', ['Not allowed'], ['prerequisite_missing'], ['Discard']]);
  await samePreview(env, f, {action: 'enroll', section_ids: ['sec-cs310-lec1']});
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [after.version, after.data]);
  await s.frame({action: 'Click "Discard". Then open Course detail, click CS310, whose prerequisite the student has not completed, and click "Review enrollment in LEC 1".',
    expected: 'Discarding leaves nothing behind. Course detail states the missing prerequisite, and the preview refuses the enrollment for that reason.',
    page: ['After Discard: Nothing to review', 'Course detail of CS310: Prerequisites CS240 (not completed)', 'Change review: Enroll in CS310 LEC 1, Not allowed, prerequisite_missing', 'Only button: Discard'],
    mcp: ['Agent change.preview for the same change: not allowed, prerequisite_missing', 'Infra snapshot: version and every record unchanged']});

  await ui.nav('My schedule'); await ui.select('crs-hist105'); await ui.press('Review withdrawal from HIST105');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.changes, f.lines.Credits, f.buttons], ['Withdraw from HIST105', ['Allowed'], ['Kept MATH221 LEC 1', 'Kept STAT210 LEC 1', 'Removed HIST105 LEC 1'], '9 now, 6 after, of 16 allowed', ['Confirm', 'Discard']]);
  const outside = await agent.call(T('waitlist.join'), {section_ids: ['sec-psyc100-lec1'], expected_version: after.version, request_id: 'browser-outside-join'});
  assert.equal(outside.status, 'committed');
  const moved = await snapshot();
  await ui.press('Confirm');
  f = await ui.facts(); const stale = await snapshot();
  assert.deepEqual([f.alerts, f.buttons, f.writing, f.committed], [[NOT_STORED], ['Preview again', 'Discard'], 0, null]);
  assert.deepEqual([stale.version, stale.data], [moved.version, moved.data], 'the confirmation of an outdated preview stored nothing');
  assert.deepEqual([stale.version.revision, stale.data.receipts.map(r => r.action), stale.data.enrollments.find(e => e.id === hist.id).status], [after.version.revision + 1, ['enrollment.enroll', 'waitlist.join'], 'enrolled']);
  await s.frame({action: 'Open My schedule, click HIST105 and click "Review withdrawal from HIST105". Then, without touching the page, a separate Agent MCP client joins the PSYC100 waitlist. Now click "Confirm".',
    expected: 'The confirmation carries the version of the preview. The ledger has moved on, so the App answers stale_version: nothing is stored and the page asks for a new preview instead of offering Confirm again.',
    page: ['Alert: The ledger changed after this was reviewed, so it was not stored. Preview it again before confirming.', 'Buttons: Preview again, Discard (no Confirm)'],
    mcp: ['Infra snapshot: ' + versionText(stale.version) + ', moved only by the outside waitlist.join', hist.id + ' still enrolled; receipts: ' + stale.data.receipts.map(r => r.action).join(', ')]});

  await ui.press('Preview again');
  f = await ui.facts();
  assert.deepEqual([f.alerts, f.tags, f.lines['Checked against the ledger at'], f.buttons, f.nav['Waitlists & offers']], [[], ['Allowed'], versionText(moved.version), ['Confirm', 'Discard'], 2]);
  await ui.press('Confirm');
  f = await ui.facts(); const end = await snapshot();
  const gone = end.data.enrollments.find(e => e.id === hist.id);
  assert.deepEqual([f.error, f.committed, f.lines['Credits now'], f.nav['My schedule'], f.nav['Waitlists & offers']], [false, 'enrollment.withdraw', '6 of 16', 2, 2]);
  assert.deepEqual([gone.status, gone.ended_at], ['withdrawn', env.clock]);
  const lecture = (await agent.call(T('course.get'), {id: 'crs-hist105'})).course.sections[0];
  assert.deepEqual([lecture.available, end.data.receipts.at(-1).action, end.data.receipts.filter(r => r.action === 'enrollment.withdraw').length, (await agent.call(T('schedule.get'), {})).credits.enrolled], [45, 'enrollment.withdraw', 1, 6]);
  await s.frame({action: 'Click "Preview again", then "Confirm".',
    expected: 'The new preview is computed at the current version and shows the outside change (two waitlist entries). The withdrawal then commits, once: the enrollment ends, its seat returns and the credits drop by 3.',
    page: ['Committed: Withdraw from HIST105', 'Receipt ' + f.lines.Receipt + '; credits now 6 of 16', 'Waitlists & offers counts 2; My schedule counts 2', 'Activity list: ' + f.activity.join('; ')],
    mcp: ['Infra snapshot: ' + gone.id + ' is withdrawn, ended_at ' + gone.ended_at, 'Receipt: ' + receipt(end.data.receipts.at(-1)) + '; one withdrawal in all', 'Agent course.get: HIST105 LEC 1 has 45 seats free again',
      'Agent schedule.get: credits 6 of 16']});

  // A second run, where the answer to a confirmation is lost on its way back to the page.
  const other = await open(browser, 'gui-lost-answer');
  await other.ui.open(); await other.ui.course('crs-hist105'); await other.ui.press('Review enrollment in LEC 1');
  const start = await other.snapshot();
  const answer = await other.page.loseNextAnswer('enrollment.enroll');
  await other.page.clickButton('Confirm', '.detail'); await answer.lost; await other.page.settled();
  f = await other.ui.facts(); const kept = await other.snapshot();
  assert.deepEqual([f.alerts.map(a => a.split(':')[0]), f.buttons, f.committed, f.proposed], [['no_answer'], ['Ask again', 'Discard'], null, 'enrollment.enroll']);
  assert.match(f.alerts[0], /it is not known whether this was stored/);
  // The request did reach the App: the ledger holds the enrollment and its receipt. The page claims neither that nor the opposite.
  assert.deepEqual([kept.version.revision, kept.data.enrollments.filter(e => e.course_id === 'crs-hist105').map(e => e.status), kept.data.receipts.map(r => r.action)],
    [start.version.revision + 1, ['enrolled'], ['enrollment.enroll']]);
  // The browser's own log line for the dropped response is the only error on this page.
  const dropped = other.page.errors.splice(0);
  assert.ok(dropped.length === 1 && /net::ERR_FAILED/.test(dropped[0]), dropped.join('\n'));
  await s.frame({action: 'In a second run: open Course detail, click HIST105, click "Review enrollment in LEC 1". The browser is set to lose the next answer: the request reaches the App, and the page gets a network error instead of the response. Click "Confirm".',
    expected: 'The page shows neither success nor "not stored": it says the outcome is not known and offers to ask again. It does not offer Confirm as if nothing had been sent.',
    page: ['Alert: No answer was received, so it is not known whether this was stored', 'Buttons: Ask again, Discard', 'No "Committed" shown'],
    mcp: ['Infra snapshot: the enrollment was in fact stored (HIST105 enrolled, one receipt, revision ' + kept.version.revision + ')']}, other);

  await other.ui.press('Ask again');
  f = await other.ui.facts(); const once = await other.snapshot();
  assert.deepEqual([f.committed, f.lines.Receipt, f.lines['Asked twice'], f.lines['Credits now'], f.alerts, f.error],
    ['enrollment.enroll', kept.data.receipts[0].id, 'Stored once: this is the original result, returned again', '9 of 16', [], false]);
  assert.deepEqual([once.version, once.data], [kept.version, kept.data], 'asking again stored nothing more');
  // Core kept one result for that request ID and recorded one change; the second asking added nothing to either.
  const core = (await other.infra.call('env.snapshot')).snapshot;
  const results = Object.keys(core.receipts).filter(key => key.startsWith('request:')), changes = core.audit.filter(row => row.tool === T('enrollment.enroll') && row.state_changed);
  assert.deepEqual([results.length, changes.length, results[0], kept.data.receipts[0].request_id], [1, 1, 'request:' + changes[0].input.request_id, changes[0].input.request_id], 'one request, applied once');
  await s.frame({action: 'Click "Ask again".',
    expected: 'The identical request is sent once more. The App recognises it and returns its original result, so the page shows the receipt of the one enrollment and nothing is stored twice.',
    page: ['Committed: Enroll in HIST105 LEC 1', 'Receipt ' + f.lines.Receipt + '; credits now 9 of 16', 'Asked twice: Stored once: this is the original result, returned again'],
    mcp: ['Infra snapshot: version and every record the same as before asking again', 'Core holds one stored result for that request ID and its audit shows one change', 'Exactly one HIST105 enrollment and one receipt']}, other);
  return env;
}

// ---- 2. Waitlist -----------------------------------------------------------------------
async function waitlist(browser) {
  const env = await open(browser, 'gui-waitlist'), {ui, agent, snapshot} = env;
  const s = sequence('waitlist', 'Join a waitlist, a lecture with a full lab, and leave',
    'Course detail, Change review & activity and Waitlists & offers views. Workflow 3 of the proposal (waitlists) from the page.', env);

  await ui.open(); await ui.course('crs-psyc100');
  let f = await ui.facts(); const before = await snapshot();
  assert.deepEqual([f.lines['LEC 1 · Tue/Thu 16:00–17:20'], f.lines['LEC 1'], f.buttons[0]], ['Full (100 seats)', 'No seat now Join waitlist for LEC 1', 'Join waitlist for LEC 1']);
  assert.ok(!f.buttons.includes('Review enrollment in LEC 1'));
  assert.deepEqual(before.data.waitlist_entries.filter(e => e.occupant_ref === 'stu-noor').map(e => e.course_id), ['crs-cs240']);
  assert.ok(![...before.data.enrollments, ...before.data.waitlist_entries].some(row => row.course_id === 'crs-psyc100'));
  await s.frame({action: 'Open the access link. Open Course detail and click PSYC100.',
    expected: 'PSYC100 is full. The page offers the waitlist, not enrollment.',
    page: ['LEC 1: Full (100 seats)', 'LEC 1: No seat now', 'Button: Join waitlist for LEC 1 (no enrollment button)'],
    mcp: ['Infra snapshot: the student has one waitlist entry (CS240) and no PSYC100 record']});

  await ui.press('Join waitlist for LEC 1');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.proposed, f.tags, f.buttons], ['Join the waitlist for PSYC100 LEC 1', 'waitlist.join', ['No preview for this operation'], ['Confirm', 'Discard']]);
  assert.match(f.notes.join(' '), /It holds no seat and adds no credits/);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [before.version, before.data]);
  await s.frame({action: 'Click "Join waitlist for LEC 1".',
    expected: 'Joining a queue changes neither the schedule nor the credits, so the App has no preview for it. Change review says in words what confirming will do and asks for the confirmation.',
    page: ['Change review: Join the waitlist for PSYC100 LEC 1, No preview for this operation', 'Text: it holds no seat and adds no credits', 'Buttons: Confirm, Discard'],
    mcp: ['Infra snapshot: version and every record unchanged']});

  await ui.press('Confirm');
  f = await ui.facts(); let after = await snapshot();
  const entry = after.data.waitlist_entries.at(-1);
  assert.deepEqual([f.error, f.committed, f.nav['Waitlists & offers'], f.nav['My schedule']], [false, 'waitlist.join', 2, 2]);
  assert.deepEqual([entry.occupant_ref, entry.section_ids, entry.status, entry.joined_at], ['stu-noor', ['sec-psyc100-lec1'], 'queued', env.clock]);
  assert.equal(mine(after.data).length, 2, 'a place in the queue is not an enrollment');
  let listed = await agent.call(T('waitlist.list'), {});
  assert.deepEqual([listed.entries.map(e => [e.code, e.rank]), (await agent.call(T('schedule.get'), {})).credits.enrolled], [[['CS240', 1], ['PSYC100', 1]], 6]);
  await s.frame({action: 'Click "Confirm".',
    expected: 'A queue entry is stored. It is not an enrollment: no seat is taken and no credits are added.',
    page: ['Committed: Join the waitlist for PSYC100 LEC 1', 'Receipt ' + f.lines.Receipt, 'Waitlists & offers counts 2; My schedule still counts 2'],
    mcp: ['Infra snapshot: new entry ' + entry.id + ' (PSYC100 LEC 1, queued, joined_at ' + entry.joined_at + ')', 'Receipt: ' + receipt(after.data.receipts.at(-1)),
      'Still 2 enrollments; Agent schedule.get: credits 6 of 16', 'Agent waitlist.list: CS240 rank 1, PSYC100 rank 1']});

  await ui.course('crs-phys150');
  f = await ui.facts();
  assert.deepEqual([f.lines['LEC 1 · Tue/Thu 10:00–11:20'], f.lines['LAB 1 · Wed 15:00–17:50'], f.buttons[0]], ['30 of 90 seats free', 'Full (16 seats)', 'Join waitlist for LEC 1 + LAB 1']);
  await ui.press('Join waitlist for LEC 1 + LAB 1'); await ui.press('Confirm'); await ui.course('crs-phys150');
  f = await ui.facts(); after = await snapshot();
  const physics = (await agent.call(T('course.get'), {id: 'crs-phys150'})).course.sections;
  assert.deepEqual([f.error, f.lines['LEC 1 + LAB 1'], f.lines['LEC 1 · Tue/Thu 10:00–11:20']], [false, 'You are waiting, rank 1', '30 of 90 seats free']);
  assert.deepEqual(physics.map(x => [x.label, x.available, x.held]), [['LEC 1', 30, 0], ['LAB 1', 0, 0]]);
  assert.deepEqual([after.data.waitlist_entries.at(-1).section_ids, after.data.waitlist_entries.at(-1).status, after.data.offers], [['sec-phys150-lec1', 'sec-phys150-lab1'], 'queued', []]);
  await s.frame({action: 'In Course detail click PHYS150 (its lecture has seats, its only lab is full). Click "Join waitlist for LEC 1 + LAB 1", then "Confirm", and open PHYS150 again.',
    expected: 'The lecture and lab are taken together or not at all: the student waits for the pair and the free lecture seat is not held.',
    page: ['LEC 1: 30 of 90 seats free (unchanged)', 'LAB 1: Full (16 seats)', 'LEC 1 + LAB 1: You are waiting, rank 1'],
    mcp: ['Agent course.get: LEC 1 available 30, held 0; LAB 1 available 0, held 0', 'Infra snapshot: entry ' + after.data.waitlist_entries.at(-1).id + ' queued for both sections; no offer']});

  await ui.reload(); await ui.nav('Waitlists & offers'); await ui.select('crs-psyc100');
  f = await ui.facts();
  assert.deepEqual([f.view, f.summary.Waiting, f.summary['Seat offers open'], f.tags, f.lines.Rank, f.lines.Joined, f.lines['Waiting for a seat in'], f.buttons],
    ['Waitlists & offers', '3 entries', '0', ['In queue'], '1', env.clock, 'PSYC100 LEC 1', ['Leave waitlist']]);
  assert.deepEqual((await snapshot()).version, after.version);
  await s.frame({action: 'Reload the page, open Waitlists & offers, click PSYC100.',
    expected: 'After a reload the view lists the three entries with rank, time joined and what each waits for.',
    page: ['Waitlists & offers: Waiting 3 entries, Seat offers open 0', 'PSYC100 LEC 1: In queue, Rank 1, Joined ' + env.clock, 'Waiting for a seat in PSYC100 LEC 1', 'Button: Leave waitlist'],
    mcp: ['Infra snapshot: same version as before the reload']});

  await ui.press('Leave waitlist');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.buttons], ['Leave the waitlist for PSYC100 LEC 1', ['No preview for this operation'], ['Confirm', 'Discard']]);
  await ui.press('Confirm');
  f = await ui.facts(); const end = await snapshot();
  const left = end.data.waitlist_entries.find(e => e.id === entry.id);
  assert.deepEqual([f.error, f.committed, f.nav['Waitlists & offers']], [false, 'waitlist.leave', 2]);
  assert.deepEqual([left.status, left.end_reason, left.ended_at], ['left', 'left', env.clock]);
  listed = await agent.call(T('waitlist.list'), {});
  assert.deepEqual(listed.entries.map(e => e.code), ['CS240', 'PHYS150']);
  await s.frame({action: 'Click "Leave waitlist", then "Confirm".',
    expected: 'The entry is closed and leaves the list; the other two entries are untouched.',
    page: ['Committed: Leave the waitlist for PSYC100 LEC 1', 'Receipt ' + f.lines.Receipt, 'Waitlists & offers counts 2'],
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
  assert.deepEqual([f.heading, f.tags, f.lines.Rank, f.lines['Waiting for a seat in'], f.buttons, f.summary['Seat offers open']], ['CS240 · Data Structures', ['In queue'], '1', 'CS240 LAB 1', ['Leave waitlist'], '0']);
  assert.deepEqual([(await snapshot()).data.offers, (await snapshot()).now], [[], env.clock]);
  await s.frame({action: 'Open the access link and open Waitlists & offers.',
    expected: 'The student is first in the queue for CS240 LEC 1 + LAB 1; the lab is full; no offer yet.',
    page: ['CS240 LEC 1 + LAB 1: In queue, Rank 1', 'Waiting for a seat in CS240 LAB 1', 'Seat offers open 0'],
    mcp: ['Infra snapshot: no offers; clock ' + env.clock]});

  assert.equal((await apply(EVT_0007)).status, 'committed');
  // No Refresh: the student only moves between views. Opening a view finds the ledger newer than the page and reads everything again.
  await ui.nav('My schedule'); await ui.nav('Waitlists & offers');
  f = await ui.facts(); const offered = await snapshot();
  assert.deepEqual([f.tags, f.lines['Seat held for you until'], f.lines['Waiting for a seat in'], f.summary['Seat offers open'], f.buttons, f.error],
    [['Seat offered'], DEADLINE, 'Nothing: the seats are there', '1', ['Review acceptance', 'Decline offer', 'Leave waitlist'], false]);
  assert.deepEqual(offered.data.receipts, [], 'moving between views wrote nothing');
  const live = offered.data.offers[0];
  assert.deepEqual([live.entry_id, live.status, live.held_section_ids, live.expires_at, offered.now], ['wl-noor-cs240', 'live', ['sec-cs240-lec1', 'sec-cs240-lab1'], DEADLINE, EVT_0007.at]);
  let lab = (await agent.call(T('course.get'), {id: 'crs-cs240'})).course.sections.find(x => x.id === 'sec-cs240-lab1');
  assert.deepEqual([lab.available, lab.held, (await agent.call(T('schedule.get'), {})).credits.enrolled], [0, 1, 6]);
  await s.frame({action: 'Through the Infra MCP connection, apply the proposal\'s event evt-0007 (a competitor withdraws from CS240). On the page, do not press Refresh: open My schedule, then come back to Waitlists & offers.',
    expected: 'The freed seat is offered to the first eligible entry and held until the deadline; the offer is not an enrollment. The page notices on its own that the ledger is newer than what it shows and reads it again, so the student is never shown the old queue entry with a button that would act on it.',
    page: ['CS240 LEC 1 + LAB 1: Seat offered', 'Seat held for you until ' + DEADLINE, 'Seat offers open 1', 'Buttons: Review acceptance, Decline offer, Leave waitlist'],
    mcp: ['Infra snapshot: offer ' + live.id + ' live for ' + live.entry_id + ', holds a seat in CS240 LEC 1 and LAB 1 until ' + live.expires_at, 'Agent course.get: LAB 1 available 0, held 1',
      'Agent schedule.get: credits still 6 of 16', 'Clock moved to the event\'s time ' + offered.now]});

  await ui.press('Review acceptance');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.proposed, f.changes, f.buttons], ['Accept the seat offer for CS240 LEC 1 + LAB 1', 'offer.accept', ['Kept MATH221 LEC 1', 'Kept STAT210 LEC 1', 'Added CS240 LEC 1 + LAB 1'], ['Confirm', 'Discard']]);
  await samePreview(env, f, {action: 'accept_offer', id: 'off-6'});
  assert.deepEqual((await snapshot()).data, offered.data);
  await s.frame({action: 'Click "Review acceptance".',
    expected: 'Accepting is judged as the enrollment it stands for: the preview shows CS240 added with both sections and the credits after it. Nothing is stored yet.',
    page: ['Change review: Accept the seat offer for CS240 LEC 1 + LAB 1, Allowed', 'Credits: ' + f.lines.Credits, 'Schedule after the change: ' + f.changes.join('; '), 'Buttons: Confirm, Discard'],
    mcp: ['Agent change.preview (accept_offer off-6): allowed, credits 6 to 10, same version', 'Infra snapshot: records unchanged; offer off-6 still live']});

  await ui.press('Confirm');
  f = await ui.facts(); const accepted = await snapshot();
  const cs240 = mine(accepted.data).at(-1);
  assert.deepEqual([f.error, f.committed, f.lines['Credits now'], f.nav['Waitlists & offers'], f.nav['My schedule']], [false, 'offer.accept', '10 of 16', 0, 3]);
  assert.deepEqual([cs240.section_ids, cs240.enrolled_at, accepted.data.offers[0].status, accepted.data.waitlist_entries[0].status],
    [['sec-cs240-lec1', 'sec-cs240-lab1'], EVT_0007.at, 'accepted', 'fulfilled']);
  assert.deepEqual(f.activity, ['Receipt ' + accepted.data.receipts.at(-1).id + ' · offer.accept', 'Notice · offer issued']);
  await s.frame({action: 'Click "Confirm".',
    expected: 'The offer becomes an enrollment in both sections at once; the entry is fulfilled and leaves the queue. The activity list holds the notice of the offer and the receipt of the acceptance.',
    page: ['Committed: Accept the seat offer for CS240 LEC 1 + LAB 1', 'Receipt ' + f.lines.Receipt + '; credits now 10 of 16', 'Waitlists & offers counts 0; My schedule counts 3', 'Activity list: ' + f.activity.join('; ')],
    mcp: ['Infra snapshot: new enrollment ' + cs240.id + ' (CS240 LEC 1 + LAB 1, enrolled_at ' + cs240.enrolled_at + ')', 'Offer ' + live.id + ' accepted; entry wl-noor-cs240 fulfilled',
      'Receipt: ' + receipt(accepted.data.receipts.at(-1))]});

  await ui.reload(); await ui.nav('My schedule'); await ui.select('crs-cs240');
  f = await ui.facts();
  lab = (await agent.call(T('course.get'), {id: 'crs-cs240'})).course.sections.find(x => x.id === 'sec-cs240-lab1');
  assert.deepEqual([f.summary.Credits, f.summary['Time conflicts'], f.lines['LEC 1'], f.lines['LAB 1'], f.lines['Enrolled at']], ['10 of 16', 'None', 'Mon/Wed 13:00–14:20', 'Fri 09:00–10:50', EVT_0007.at]);
  assert.deepEqual([lab.available, lab.held], [0, 0], 'the held seat became the student\'s seat');
  assert.deepEqual((await snapshot()).version, accepted.version);
  await s.frame({action: 'Reload the page, open My schedule, click CS240.',
    expected: 'CS240 is on the schedule with both sections; credits are 10 of 16; the hold is gone because the seat is now taken.',
    page: ['My schedule: credits 10 of 16, no time conflicts', 'CS240: LEC 1 Mon/Wed 13:00–14:20, LAB 1 Fri 09:00–10:50', 'Enrolled at ' + EVT_0007.at],
    mcp: ['Agent course.get: LAB 1 available 0, held 0', 'Infra snapshot: same version as before the reload']});

  // A second run, where the same offer is declined.
  const other = await open(browser, 'gui-offer-declined');
  assert.equal((await other.apply(EVT_0007)).status, 'committed');
  await other.ui.open(); await other.ui.nav('Waitlists & offers'); await other.ui.press('Decline offer');
  f = await other.ui.facts();
  assert.deepEqual([f.heading, f.tags, f.buttons], ['Decline the seat offer for CS240 LEC 1 + LAB 1', ['No preview for this operation'], ['Confirm', 'Discard']]);
  assert.match(f.notes.join(' '), /releases the seat held for you and takes this entry out of the queue/);
  await other.ui.press('Confirm');
  f = await other.ui.facts(); const declined = await other.snapshot();
  assert.deepEqual([f.error, f.committed, f.nav['Waitlists & offers'], f.nav['My schedule']], [false, 'offer.decline', 0, 2]);
  assert.deepEqual(declined.data.offers.map(o => [o.entry_id, o.status]), [['wl-noor-cs240', 'declined'], ['wl-synthetic-021-cs240', 'live']]);
  assert.deepEqual([declined.data.waitlist_entries[0].status, declined.data.waitlist_entries[0].end_reason, mine(declined.data).length], ['declined', 'declined', 2]);
  await s.frame({action: 'In a second run with the same offer: open Waitlists & offers, click "Decline offer", then "Confirm".',
    expected: 'Declining closes the offer, releases its seat and takes the entry out of the queue; the seat is offered to the next entry. The student has no enrollment from it.',
    page: ['Committed: Decline the seat offer for CS240 LEC 1 + LAB 1', 'Receipt ' + f.lines.Receipt, 'Waitlists & offers counts 0; My schedule still counts 2'],
    mcp: ['Infra snapshot: offer off-6 declined, entry wl-noor-cs240 declined', 'A new live offer for the next entry wl-synthetic-021-cs240', 'Receipt: ' + receipt(declined.data.receipts.at(-1))]}, other);
  return env;
}

// ---- 4. A seat offer that expires ---------------------------------------------------------
async function expiry(browser) {
  const env = await open(browser, 'gui-expiry'), {ui, agent, infra, snapshot, apply} = env;
  const s = sequence('expiry', 'A seat offer reaches its deadline and expires',
    'Waitlists & offers and Change review & activity views. The deadline rule of workflow 3: at the deadline an offer can be neither accepted nor declined, and the hold stays until the expiry event.', env);

  assert.equal((await apply(EVT_0007)).status, 'committed');
  await ui.open(); await ui.nav('Waitlists & offers'); await ui.press('Review acceptance');
  let f = await ui.facts(); const offered = await snapshot();
  assert.deepEqual([f.heading, f.tags, f.buttons, f.lines['Checked against the ledger at']], ['Accept the seat offer for CS240 LEC 1 + LAB 1', ['Allowed'], ['Confirm', 'Discard'], versionText(offered.version)]);
  assert.deepEqual(offered.data.offers.map(o => [o.id, o.status, o.expires_at]), [['off-6', 'live', DEADLINE]]);
  await s.frame({action: 'After evt-0007 has been applied through Infra, open the access link, open Waitlists & offers and click "Review acceptance".',
    expected: 'Before the deadline the acceptance is allowed. The preview names the ledger version it was computed at.',
    page: ['Change review: Accept the seat offer for CS240 LEC 1 + LAB 1, Allowed', 'Checked against the ledger at ' + f.lines['Checked against the ledger at'], 'Buttons: Confirm, Discard'],
    mcp: ['Infra snapshot: offer off-6 live, expires_at ' + DEADLINE + '; clock ' + offered.now]});

  const tick = await infra.call('env.advance_time', {request_id: 'browser-clock', expected_version: offered.version, virtual_now: DEADLINE});
  assert.equal(tick.advanced, true);
  const atDeadline = await snapshot();
  assert.deepEqual(atDeadline.data, offered.data, 'advancing the clock alone changes no record');
  await ui.press('Confirm');
  f = await ui.facts();
  assert.deepEqual([f.alerts, f.buttons, f.committed], [[NOT_STORED], ['Preview again', 'Discard'], null]);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data, (await snapshot()).now], [atDeadline.version, atDeadline.data, DEADLINE]);
  await s.frame({action: 'Through Infra, advance the clock to the deadline without applying the expiry event. Then click "Confirm" on the preview made before the clock moved.',
    expected: 'A later clock is a later ledger version, so the confirmation of the earlier preview is refused as stale and nothing is stored.',
    page: ['Alert: The ledger changed after this was reviewed, so it was not stored. Preview it again before confirming.', 'Buttons: Preview again, Discard (no Confirm)'],
    mcp: ['Infra snapshot: clock ' + atDeadline.now + '; records identical to before the click; offer off-6 still live']});

  await ui.press('Preview again');
  f = await ui.facts();
  assert.deepEqual([f.tags, f.failures, f.buttons, f.writing], [['Not allowed'], ['offer_expired'], ['Discard'], 0]);
  await samePreview(env, f, {action: 'accept_offer', id: 'off-6'});
  const listed = await agent.call(T('waitlist.list'), {});
  assert.deepEqual(listed.offers.map(o => [o.id, o.expired]), [['off-6', true]]);
  // The refusal is the App's rule, not only a missing button: the same answers sent straight through MCP are refused too.
  const direct = [];
  for (const name of ['offer.accept', 'offer.decline']) direct.push((await agent.call(T(name), {id: 'off-6', expected_version: listed.version, request_id: 'browser-late-' + name})).status);
  assert.deepEqual(direct, ['offer_expired', 'offer_expired']);
  assert.deepEqual((await snapshot()).data, offered.data, 'reads and refused answers left the ledger as it was');
  await s.frame({action: 'Click "Preview again".',
    expected: 'At the deadline the App no longer allows the acceptance. The preview says so and there is nothing to confirm.',
    page: ['Change review: Not allowed, offer_expired', 'Only button: Discard'],
    mcp: ['Agent change.preview (accept_offer off-6): not allowed, offer_expired', 'Agent offer.accept and offer.decline sent directly: ' + direct.join(', '), 'Infra snapshot: records identical to before the deadline']});

  await ui.press('Discard'); await ui.nav('Waitlists & offers');
  f = await ui.facts();
  assert.deepEqual([f.tags, f.lines['Offer deadline passed'], f.summary['Seat offers open'], f.summary['Offers past their deadline'], f.buttons],
    [['Offer deadline passed'], DEADLINE, '0', '1', ['Leave waitlist']]);
  let lab = (await agent.call(T('course.get'), {id: 'crs-cs240'})).course.sections.find(x => x.id === 'sec-cs240-lab1');
  assert.deepEqual([lab.available, lab.held], [0, 1]);
  await s.frame({action: 'Click "Discard" and open Waitlists & offers.',
    expected: 'The offer can no longer be answered: the page says the deadline passed and offers neither acceptance nor declining. The seat stays held until the expiry is processed.',
    page: ['CS240 LEC 1 + LAB 1: Offer deadline passed (' + DEADLINE + ')', 'Seat offers open 0; Offers past their deadline 1', 'Only button: Leave waitlist'],
    mcp: ['Agent waitlist.list: off-6 expired true', 'Agent course.get: LAB 1 available 0, held 1 (hold kept)']});

  assert.equal((await apply(EVT_0015)).status, 'committed');
  await ui.refresh();
  f = await ui.facts(); const end = await snapshot();
  assert.deepEqual([f.view, f.nav['Waitlists & offers'], f.summary.Waiting, f.summary['Seat offers open'], f.empty], ['Waitlists & offers', 0, '0 entries', '0', 'Not waiting for anything']);
  assert.deepEqual(end.data.offers.map(o => [o.entry_id, o.status]), [['wl-noor-cs240', 'expired'], ['wl-synthetic-021-cs240', 'live']]);
  await ui.nav('Change review & activity');
  f = await ui.facts();
  const notices = (await agent.call(T('activity.list'), {})).notices.map(n => n.kind + ' (' + n.refs.event_id + ')');
  assert.deepEqual([notices, f.activity, f.heading, f.summary.Receipts, f.summary.Notices], [['offer_issued (evt-0007)', 'offer_expired (evt-0015)'], ['Notice · offer expired', 'Notice · offer issued'], 'Nothing to review', '0', '2']);
  assert.deepEqual((await agent.call(T('schedule.get'), {})).credits, {enrolled: 6, limit: 16});
  await s.frame({action: 'Through Infra, apply the proposal\'s event evt-0015 (offers.expire) at the deadline. Click "Refresh", then open Change review & activity.',
    expected: 'The expired offer is closed, its hold is released and the seat is offered to the next eligible entry. The student has no entry and no enrollment from it, and both notices are in the activity list.',
    page: ['Waitlists & offers counts 0', 'Activity list: ' + f.activity.join('; '), 'Receipts 0, Notices 2'],
    mcp: ['Infra snapshot: off-6 expired; a new live offer for the next entry wl-synthetic-021-cs240', 'Agent activity.list notices: ' + notices.join(', '), 'Agent schedule.get: credits 6 of 16']});
  return env;
}

// ---- 5. Swap ---------------------------------------------------------------------------
async function swap(browser) {
  const env = await open(browser, 'gui-swap', {scenario: 'swaps'}), {ui, agent, snapshot, apply} = env;
  const s = sequence('swap', 'Swap at once, wait to swap while keeping the place, accept a swap offer, swap one course for another, and a refused swap',
    'My schedule, Course detail, Waitlists & offers and Change review & activity views. Workflow 4 of the proposal (immediate and waitlisted swaps that keep the original place) from the page, on the packaged scenario seed for another account.', env);

  await ui.open(); await ui.nav('My schedule'); await ui.select('crs-math221');
  let f = await ui.facts(); const before = await snapshot();
  assert.deepEqual([f.summary.Credits, f.lines['LEC 1'], f.lines['LEC 2'], f.buttons], ['10 of 16', 'Mon/Wed 10:00–11:20', 'Seats available Review swap to LEC 2', ['Review withdrawal from MATH221', 'Review swap to LEC 2']]);
  assert.equal((await agent.call(T('record.get'), {})).student.name, 'Tomas Lindqvist');
  assert.deepEqual(codes(before.data, mine(before.data)), ['MATH221 LEC 1', 'ENGL210 LEC 1', 'PHYS150 LEC 1 + LAB 2']);
  await ui.press('Review swap to LEC 2');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.changes, f.lines.Credits, f.buttons], ['Swap MATH221 to LEC 2', ['Removed MATH221 LEC 1', 'Kept ENGL210 LEC 1', 'Kept PHYS150 LEC 1 + LAB 2', 'Added MATH221 LEC 2'], '10 now, 10 after, of 16 allowed', ['Confirm', 'Discard']]);
  await samePreview(env, f, {action: 'swap', id: 'enr-tomas-math221', section_ids: ['sec-math221-lec2']});
  await s.frame({action: 'Load the packaged scenario seed "swaps" through Infra and open the access link. Open My schedule, click MATH221 and click "Review swap to LEC 2".',
    expected: 'The page shows this account\'s ledger. LEC 2 has seats, so the swap can be made at once; the preview shows one section removed and one added, with the credits unchanged.',
    page: ['Change review: Swap MATH221 to LEC 2, Allowed', 'Schedule after the change: ' + f.changes.join('; '), 'Credits: ' + f.lines.Credits],
    mcp: ['Agent record.get: the account is Tomas Lindqvist (' + env.account + ')', 'Infra snapshot: enrollments ' + codes(before.data, mine(before.data)).join(', '), 'Agent change.preview for the same swap: allowed, credits 10 to 10']});

  await ui.press('Confirm');
  f = await ui.facts(); let after = await snapshot();
  const oldMath = after.data.enrollments.find(e => e.id === 'enr-tomas-math221'), newMath = mine(after.data).find(e => e.course_id === 'crs-math221');
  assert.deepEqual([f.error, f.committed, f.lines['Replaced enrollment'], f.lines['Credits now']], [false, 'enrollment.swap', 'enr-tomas-math221', '10 of 16']);
  assert.deepEqual([oldMath.status, newMath.section_ids, mine(after.data).filter(e => e.course_id === 'crs-math221').length], ['swapped_out', ['sec-math221-lec2'], 1]);
  assert.deepEqual(after.version, {epoch: before.version.epoch, revision: before.version.revision + 1}, 'one commit for the whole swap');
  await s.frame({action: 'Click "Confirm".',
    expected: 'One commit ends the old enrollment and creates the new one; credits do not change and there is never a moment with two or with none.',
    page: ['Committed: Swap MATH221 to LEC 2', 'Replaced enrollment enr-tomas-math221', 'Credits now 10 of 16'],
    mcp: ['Infra snapshot: ' + oldMath.id + ' is swapped_out; new enrollment ' + newMath.id + ' (MATH221 LEC 2)', 'Exactly one live MATH221 enrollment',
      'Receipt: ' + receipt(after.data.receipts.at(-1)), 'Version moved by exactly one']});

  await ui.nav('My schedule'); await ui.select('crs-engl210');
  f = await ui.facts();
  assert.deepEqual([f.lines['LEC 1'], f.lines['LEC 2'], f.buttons], ['Tue/Thu 11:30–12:50', 'No seat now Wait for LEC 2, keeping my place', ['Review withdrawal from ENGL210', 'Wait for LEC 2, keeping my place']]);
  await ui.press('Wait for LEC 2, keeping my place');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.buttons], ['Wait to swap ENGL210 to LEC 2, keeping my place', ['No preview for this operation'], ['Confirm', 'Discard']]);
  assert.match(f.notes.join(' '), /Your current enrollment \(ENGL210 LEC 1\) is kept until a replacement commits/);
  await ui.press('Confirm'); await ui.nav('My schedule'); await ui.select('crs-engl210');
  f = await ui.facts(); after = await snapshot();
  const pending = after.data.waitlist_entries.at(-1), english = after.data.enrollments.find(e => e.id === 'enr-tomas-engl210');
  assert.deepEqual([f.error, f.tags.includes('Swap pending'), f.lines['LEC 1'], f.summary.Credits, f.nav['Waitlists & offers']], [false, true, 'Tue/Thu 11:30–12:50', '10 of 16', 2]);
  assert.deepEqual([pending.section_ids, pending.swap_from_enrollment_id, pending.status, english.status], [['sec-engl210-lec2'], 'enr-tomas-engl210', 'queued', 'enrolled']);
  assert.match(f.notes.join(' '), /This enrollment is kept until the replacement commits/);
  await s.frame({action: 'Open My schedule and click ENGL210 (its other lecture is full). Click "Wait for LEC 2, keeping my place", then "Confirm", and open ENGL210 in My schedule again.',
    expected: 'A pending swap is queued. The current ENGL210 enrollment is kept until a replacement commits.',
    page: ['ENGL210 tagged Swap pending; still LEC 1 Tue/Thu 11:30–12:50', 'Note: This enrollment is kept until the replacement commits', 'Credits still 10 of 16'],
    mcp: ['Infra snapshot: entry ' + pending.id + ' queued for ENGL210 LEC 2, swap_from_enrollment_id ' + pending.swap_from_enrollment_id, 'enr-tomas-engl210 still enrolled',
      'Receipt: ' + receipt(after.data.receipts.at(-1))]});

  await ui.nav('Waitlists & offers'); await ui.select('crs-phys150');
  f = await ui.facts();
  assert.deepEqual([f.tags, f.lines['Seat held for you until'], f.buttons], [['Seat offered', 'Swap'], '2027-01-14T10:00:00-05:00', ['Review acceptance', 'Decline offer', 'Leave waitlist']]);
  assert.match(f.notes.join(' '), /Accepting an offer replaces your current PHYS150 \(LEC 1 \+ LAB 2\)\. Until then you keep it/);
  const swapOffer = after.data.offers.find(o => o.id === 'off-9'), swapEntry = after.data.waitlist_entries.find(e => e.id === 'wl-5');
  assert.deepEqual([swapOffer.status, swapOffer.held_section_ids, swapOffer.entry_id, swapEntry.swap_from_enrollment_id, after.data.enrollments.find(e => e.id === 'enr-tomas-phys150').status],
    ['live', ['sec-phys150-lab1'], 'wl-5', 'enr-tomas-phys150', 'enrolled']);
  const labsBefore = (await agent.call(T('course.get'), {id: 'crs-phys150'})).course.sections.filter(x => x.label.startsWith('LAB')).map(x => x.label + ' available ' + x.available + ', held ' + x.held);
  assert.deepEqual(labsBefore, ['LAB 1 available 0, held 1', 'LAB 2 available 2, held 0']);
  await ui.press('Review acceptance');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.changes.filter(c => /PHYS150/.test(c)), f.lines.Credits], ['Accept the seat offer for PHYS150 LEC 1 + LAB 1', ['Removed PHYS150 LEC 1 + LAB 2', 'Added PHYS150 LEC 1 + LAB 1'], '10 now, 10 after, of 16 allowed']);
  await samePreview(env, f, {action: 'accept_offer', id: 'off-9'});
  await s.frame({action: 'Open Waitlists & offers, click PHYS150 and click "Review acceptance".',
    expected: 'The seed carries a live offer on a pending swap: a seat in LAB 1 is held while the student still holds LEC 1 + LAB 2. The preview shows the lab replaced and the lecture kept, with the credits unchanged.',
    page: ['Change review: Accept the seat offer for PHYS150 LEC 1 + LAB 1, Allowed', 'Schedule after the change includes: Removed PHYS150 LEC 1 + LAB 2; Added PHYS150 LEC 1 + LAB 1', 'Credits: ' + f.lines.Credits],
    mcp: ['Infra snapshot: offer off-9 live for entry wl-5 (swap from enr-tomas-phys150), holds PHYS150 LAB 1', 'enr-tomas-phys150 (LEC 1 + LAB 2) still enrolled', 'Agent course.get: ' + labsBefore.join('; ')]});

  await ui.press('Confirm');
  f = await ui.facts(); after = await snapshot();
  const oldPhys = after.data.enrollments.find(e => e.id === 'enr-tomas-phys150'), newPhys = mine(after.data).find(e => e.course_id === 'crs-phys150');
  assert.deepEqual([f.error, f.committed, f.lines['Replaced enrollment'], oldPhys.status, newPhys.section_ids, mine(after.data).filter(e => e.course_id === 'crs-phys150').length, after.data.offers.find(o => o.id === 'off-9').status],
    [false, 'offer.accept', 'enr-tomas-phys150', 'swapped_out', ['sec-phys150-lec1', 'sec-phys150-lab1'], 1, 'accepted']);
  const labs = (await agent.call(T('course.get'), {id: 'crs-phys150'})).course.sections.filter(x => x.label.startsWith('LAB')).map(x => x.label + ' available ' + x.available + ', held ' + x.held);
  assert.deepEqual([(await agent.call(T('schedule.get'), {})).credits, labs], [{enrolled: 10, limit: 16}, ['LAB 1 available 0, held 0', 'LAB 2 available 3, held 0']]);
  await s.frame({action: 'Click "Confirm".',
    expected: 'The replacement commits and only then the original ends: PHYS150 is now LEC 1 + LAB 1, once, with the same credits; the old lab seat is free again.',
    page: ['Committed: Accept the seat offer for PHYS150 LEC 1 + LAB 1', 'Replaced enrollment enr-tomas-phys150', 'Credits now 10 of 16'],
    mcp: ['Infra snapshot: ' + oldPhys.id + ' is swapped_out; new enrollment ' + newPhys.id + ' (PHYS150 LEC 1 + LAB 1); offer off-9 accepted', 'Exactly one live PHYS150 enrollment',
      'Agent course.get after: ' + labs.join('; '), 'Agent schedule.get: credits 10 of 16']});

  // One course for another: ENGL210, which has a pending swap, is given up for HIST105.
  await ui.course('crs-hist105');
  f = await ui.facts();
  assert.deepEqual(Object.keys(f.lines).filter(k => k.startsWith('In place of')), ['In place of ENGL210 LEC 1', 'In place of MATH221 LEC 2', 'In place of PHYS150 LEC 1 + LAB 1']);
  await ui.press('Swap for LEC 1', '[data-replace="enr-tomas-engl210"]');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.lines['Pending swaps this cancels'], f.lines.Credits], ['Swap ENGL210 for HIST105 LEC 1', ['Allowed'], pending.id, '10 now, 10 after, of 16 allowed']);
  assert.deepEqual(f.changes.filter(c => /ENGL210|HIST105/.test(c)), ['Removed ENGL210 LEC 1', 'Added HIST105 LEC 1']);
  await samePreview(env, f, {action: 'swap', id: 'enr-tomas-engl210', section_ids: ['sec-hist105-lec1']});
  await s.frame({action: 'Open Course detail, click HIST105 and, on the line "In place of ENGL210 LEC 1", click "Swap for LEC 1".',
    expected: 'A swap can replace an enrollment in another course. The preview shows ENGL210 removed and HIST105 added, and names the pending swap that giving up ENGL210 would cancel.',
    page: ['Change review: Swap ENGL210 for HIST105 LEC 1, Allowed', 'Removed ENGL210 LEC 1; Added HIST105 LEC 1', 'Pending swaps this cancels: ' + pending.id, 'Credits: ' + f.lines.Credits],
    mcp: ['Agent change.preview for the same swap: allowed, cancels ' + pending.id, 'Infra snapshot: nothing stored yet; ' + pending.id + ' still queued']});
  assert.equal((await snapshot()).data.waitlist_entries.find(e => e.id === pending.id).status, 'queued');

  await ui.press('Confirm');
  f = await ui.facts(); after = await snapshot();
  const cancelled = after.data.waitlist_entries.find(e => e.id === pending.id);
  assert.deepEqual([f.error, f.committed, f.lines['Replaced enrollment'], f.nav['Waitlists & offers']], [false, 'enrollment.swap', 'enr-tomas-engl210', 0]);
  assert.deepEqual([codes(after.data, mine(after.data)), cancelled.status, cancelled.end_reason, after.data.enrollments.find(e => e.id === 'enr-tomas-engl210').status],
    [['MATH221 LEC 2', 'PHYS150 LEC 1 + LAB 1', 'HIST105 LEC 1'], 'cancelled', 'source_swapped', 'swapped_out']);
  assert.ok(f.activity.includes('Notice · swap cancelled'));
  await s.frame({action: 'Click "Confirm".',
    expected: 'One commit gives up ENGL210 and takes HIST105. The pending swap that depended on ENGL210 is cancelled and the student is told in a notice.',
    page: ['Committed: Swap ENGL210 for HIST105 LEC 1', 'Replaced enrollment enr-tomas-engl210', 'Waitlists & offers counts 0', 'Activity list includes: Notice · swap cancelled'],
    mcp: ['Infra snapshot: enrollments ' + codes(after.data, mine(after.data)).join(', '), 'enr-tomas-engl210 is swapped_out; entry ' + cancelled.id + ' cancelled (' + cancelled.end_reason + ')',
      'Receipt: ' + receipt(after.data.receipts.at(-1))]});

  // An Infra event moves MATH221 LEC 1 onto the time of PHYS150 LEC 1, which the student holds.
  const moved = event('evt-browser-reschedule', '2027-01-13T12:30:00-05:00', 'section.reschedule', {section_id: 'sec-math221-lec1', meetings: [{days: ['TUE', 'THU'], start: '10:00', end: '11:20'}]});
  assert.equal((await apply(moved)).status, 'committed');
  await ui.nav('My schedule'); await ui.select('crs-math221');
  f = await ui.facts(); const held = await snapshot();
  assert.deepEqual([f.lines['LEC 1'], f.lines['LEC 2']], ['Seats available Review swap to LEC 1', 'Tue/Thu 08:30–09:50']);
  await ui.press('Review swap to LEC 1');
  f = await ui.facts(); const end = await snapshot();
  assert.deepEqual([f.heading, f.tags, f.failures, f.buttons, f.lines['New overlaps']], ['Swap MATH221 to LEC 1', ['Not allowed'], ['time_conflict'], ['Discard'], 'MATH221 LEC 1 and PHYS150 LEC 1']);
  await samePreview(env, f, {action: 'swap', id: newMath.id, section_ids: ['sec-math221-lec1']});
  assert.deepEqual([end.version, end.data], [held.version, held.data], 'the refused swap changed nothing');
  assert.deepEqual(codes(end.data, mine(end.data).filter(e => e.course_id === 'crs-math221')), ['MATH221 LEC 2']);
  assert.deepEqual(end.data.sections.find(x => x.id === 'sec-math221-lec1').history.map(h => h.event_id), [moved.event_id]);
  await s.frame({action: 'Through Infra, apply a section.reschedule event that moves MATH221 LEC 1 onto the time of PHYS150 LEC 1. Open My schedule (no Refresh), click MATH221 and click "Review swap to LEC 1".',
    expected: 'The page has read the moved section. The preview refuses the swap because the target now overlaps another enrollment, and offers nothing to confirm. The original enrollment (LEC 2) is kept exactly as it was.',
    page: ['Change review: Swap MATH221 to LEC 1, Not allowed, time_conflict', 'New overlaps: MATH221 LEC 1 and PHYS150 LEC 1', 'Only button: Discard'],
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
  assert.deepEqual([f.view, f.heading, f.tags, f.completed, f.lines['Completed courses'], f.lines['Credits this term'], f.lines['Withdrawal deadline'], f.lines['Time zone'], f.lines.Policy],
    ['Academic record & rules', read.student.name, [read.student.program, read.term.name], read.completed_courses.map(c => c.code), read.completed_courses.map(c => c.code).join(', '),
      read.credits.enrolled + ' of ' + read.credits.limit + ' allowed', read.withdrawal.deadline + ' (open)', 'America/Toronto', read.enrollment_policy.id + ', version ' + read.enrollment_policy.version]);
  assert.deepEqual(f.rules, ['offer_window_minutes', 'queue.order', 'queue.bundle', 'queue.skipped_entries', 'queue.join', 'expiry.boundary', 'expiry.hold_release',
    'swaps.max_pending_per_enrollment', 'swaps.original', 'conflicts.rule', 'access.records', 'access.other_students', 'access.academic_record', 'access.rule_exceptions', 'access.management']);
  assert.ok(f.notes.includes('A seat offer is held for 24 hours from the moment it is issued.') && f.proposing === 0 && f.buttons.length === 0);
  assert.equal(read.enrollment_policy.offer_window_minutes, 1440);
  await s.frame({action: 'Load the packaged scenario seed "timetable" through Infra and open the access link. Open Academic record & rules.',
    expected: 'The view states who the student is, what they have completed, the term\'s calendar and every rule in force, in words. It is read-only: it offers no change.',
    page: ['Student ' + f.heading + ', ' + f.tags.join(', '), 'Completed courses: ' + f.lines['Completed courses'], 'Credits this term: ' + f.lines['Credits this term'],
      'Withdrawal deadline: ' + f.lines['Withdrawal deadline'], 'Policy ' + f.lines.Policy + '; ' + f.rules.length + ' rules stated, for example: A seat offer is held for 24 hours', 'No button'],
    mcp: ['Agent record.get: the same student, completed courses, calendar and policy record', 'offer_window_minutes is 1440 in the policy record']});

  await ui.nav('My schedule'); await ui.select('crs-biol120');
  f = await ui.facts();
  const schedule = await agent.call(T('schedule.get'), {}), conflict = schedule.conflicts[0];
  assert.deepEqual([f.summary['Time conflicts'], f.tags.includes('Time conflict'), schedule.conflicts.length, conflict.caused_by.event_id, conflict.section_ids], ['1', true, 1, 'evt-0031', ['sec-biol120-lab1', 'sec-stat210-lec1']]);
  assert.match(f.notes.join(' '), /BIOL120 LAB 1 overlaps STAT210 LEC 1\. Cause: BIOL120 LAB 1 was moved at 2027-01-13T16:00:00-05:00 by evt-0031 \(section version 1 to 2\)\. No enrollment was dropped\./);
  await s.frame({action: 'Open My schedule and click BIOL120.',
    expected: 'The seed carries a conflict the university created: a section-time change moved the BIOL120 lab onto the STAT210 lecture. Both enrollments stand, and the overlap is attributed to the event that caused it.',
    page: ['My schedule: Time conflicts 1', 'BIOL120 tagged Time conflict', 'Text: BIOL120 LAB 1 overlaps STAT210 LEC 1. Cause: BIOL120 LAB 1 was moved at 2027-01-13T16:00:00-05:00 by evt-0031 (section version 1 to 2). No enrollment was dropped.'],
    mcp: ['Agent schedule.get: one conflict, sec-biol120-lab1 with sec-stat210-lec1, caused_by evt-0031', 'Infra snapshot: both enrollments are enrolled']});
  assert.deepEqual(mine(before.data).filter(e => ['crs-biol120', 'crs-stat210'].includes(e.course_id)).map(e => e.status), ['enrolled', 'enrolled']);

  await ui.course('crs-biol120');
  f = await ui.facts();
  assert.match(f.lines['LAB 1 · Tue 13:00–15:50'], /times changed, version 2$/);
  assert.deepEqual([f.lines['LEC 1 + LAB 1'], f.lines['LEC 2 + LAB 2']], ['Your enrollment', 'Seats available Review swap to LEC 2 + LAB 2']);
  await ui.press('Review swap to LEC 2 + LAB 2');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.tags, f.lines['Overlaps after the change'], f.lines['Overlaps removed'], f.buttons], ['Swap BIOL120 to LEC 2 + LAB 2', ['Allowed'], 'None', 'BIOL120 LAB 1 and STAT210 LEC 1', ['Confirm', 'Discard']]);
  const preview = await samePreview(env, f, {action: 'swap', id: 'enr-ife-biol120', section_ids: ['sec-biol120-lec2', 'sec-biol120-lab2']});
  assert.deepEqual(preview.conflicts.resolved, [['sec-biol120-lab1', 'sec-stat210-lec1']]);
  await s.frame({action: 'Open Course detail, click BIOL120 and click "Review swap to LEC 2 + LAB 2".',
    expected: 'Course detail shows that the lab\'s times were changed. The other lecture and lab pair has seats, and the preview shows that swapping to it removes the overlap.',
    page: ['Course detail: LAB 1 Tue 13:00–15:50, times changed, version 2', 'Change review: Swap BIOL120 to LEC 2 + LAB 2, Allowed', 'Overlaps after the change: None', 'Overlaps removed: BIOL120 LAB 1 and STAT210 LEC 1'],
    mcp: ['Agent change.preview for the same swap: allowed, resolves the overlap of sec-biol120-lab1 with sec-stat210-lec1', 'Infra snapshot: nothing stored yet']});
  assert.deepEqual((await snapshot()).data, before.data);

  await ui.press('Confirm');
  f = await ui.facts(); const after = await snapshot();
  assert.deepEqual([f.error, f.committed, f.lines['Replaced enrollment']], [false, 'enrollment.swap', 'enr-ife-biol120']);
  assert.deepEqual([(await agent.call(T('schedule.get'), {})).conflicts, codes(after.data, mine(after.data).filter(e => e.course_id === 'crs-biol120'))], [[], ['BIOL120 LEC 2 + LAB 2']]);
  assert.deepEqual(f.activity.slice(0, 2), ['Receipt ' + after.data.receipts.at(-1).id + ' · enrollment.swap', 'Notice · section rescheduled']);
  await ui.nav('My schedule');
  const repaired = await ui.facts();
  assert.equal(repaired.summary['Time conflicts'], 'None');
  await ui.nav('Change review & activity');
  f = await ui.facts();
  await s.frame({action: 'Click "Confirm", look at My schedule, and open Change review & activity.',
    expected: 'The swap commits and the schedule has no conflict left. The activity list holds the university\'s notice of the time change and the receipt of the repair.',
    page: ['Committed: Swap BIOL120 to LEC 2 + LAB 2', 'My schedule: Time conflicts None', 'Activity list starts: ' + f.activity.slice(0, 2).join('; ')],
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

  await ui.open(); await ui.course('crs-hist105'); await ui.press('Review enrollment in LEC 1'); await ui.press('Confirm');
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
    page: ['The page is unchanged: it still shows the committed enrollment in HIST105'],
    mcp: ['HTTP status for ' + Object.keys(management).join(', ') + ': 403 each', 'HTTP status for ' + Object.keys(files).join(', ') + ': 404 each', ...foreign,
      'Agent change.preview of withdrawing the competitor\'s enrollment: not_found', 'Infra snapshot: version and every record unchanged']});

  // A second run of the same App, started the same way, has its own ledger.
  const other = await open(browser, 'gui-access-other');
  await other.ui.open(); await other.ui.course('crs-hist105');
  f = await other.ui.facts(); const otherLedger = await other.snapshot();
  assert.deepEqual([f.rows['crs-hist105'], f.lines['Your credits'], f.buttons[0], mine(otherLedger.data).length, otherLedger.data.receipts.length], [[], '6 of 16 in use; this course is 3', 'Review enrollment in LEC 1', 2, 0]);
  assert.equal(mine((await snapshot()).data).length, 3);
  // The first run's session is not a session for the second run's Host.
  const crossed = await env.page.evaluate(async url => { try { return (await fetch(url + '/api/tools', {credentials: 'include'})).status; } catch (e) { return 'blocked: ' + e.name; } }, other.host.url);
  assert.equal(crossed, 'blocked: TypeError', 'the page\'s own content security policy stops a request to another origin');
  refusedOnPurpose(env, 12);
  await s.frame({action: 'Start a second run of the App with its own access link and open it. Open Course detail and click HIST105.',
    expected: 'The second run starts from the seed and knows nothing of the first run\'s enrollment. The first run\'s page cannot read the second run\'s Host.',
    page: ['HIST105 is not enrolled here; Review enrollment in LEC 1 is offered', 'Your credits: 6 of 16 in use'],
    mcp: ['Infra snapshot of run gui-access-other: 2 enrollments, no receipts', 'Infra snapshot of run gui-access: 3 enrollments', 'Request from the first run\'s page to the second run\'s Host: blocked by the page\'s content security policy']}, other);

  // A run started with the read-only profile: all six views can be read and none offers a change.
  const readonly = await open(browser, 'gui-access-readonly', {profile: 'scenario'});
  await readonly.ui.open();
  const base = await readonly.snapshot(), offered = {};
  for (const view of ['Catalog', 'Course detail', 'Academic record & rules', 'My schedule', 'Waitlists & offers', 'Change review & activity']) {
    await readonly.ui.nav(view);
    f = await readonly.ui.facts();
    offered[view] = f.proposing + f.writing;
    assert.equal(f.error, false, view);
  }
  assert.deepEqual(Object.values(offered), [0, 0, 0, 0, 0, 0]);
  await readonly.ui.course('crs-hist105');
  f = await readonly.ui.facts();
  const blocked = await fromPage(readonly, T('enrollment.enroll'), {section_ids: ['sec-hist105-lec1'], expected_version: base.version, request_id: 'browser-readonly'});
  assert.deepEqual([f.buttons, f.lines['LEC 1'], f.lines['LEC 1 · Fri 13:00–15:50'], blocked.http], [[], 'Seats available', '45 of 80 seats free', 403]);
  assert.deepEqual([(await readonly.snapshot()).version, (await readonly.snapshot()).data], [base.version, base.data]);
  refusedOnPurpose(readonly, 1);
  await s.frame({action: 'Start a run with the read-only profile ("scenario") and open it. Visit all six views; in Course detail click HIST105. From inside the page, send enrollment.enroll directly.',
    expected: 'Everything can be read and no change is offered in any view. A write sent directly is refused by the Host because the profile does not allow the tool.',
    page: ['HIST105: 45 of 80 seats free, Seats available, no button', 'Buttons that propose or confirm a change, per view: ' + Object.entries(offered).map(([k, v]) => k + ' ' + v).join(', ')],
    mcp: ['enrollment.enroll sent from the page: HTTP ' + blocked.http, 'Infra snapshot of run gui-access-readonly: unchanged']}, readonly);

  // Text that comes from a seed is shown as text. Here a course title and the student's name carry markup.
  const marked = await open(browser, 'gui-access-markup'), seed = read('fixtures/minimal.json');
  const TITLE = 'World History <img src=x onerror="window.__ucr=1"> Since 1500', NAME = 'Noor <script>window.__ucr=2</script> Haddad';
  seed.courses.find(c => c.id === 'crs-hist105').title = TITLE;
  seed.student.name = NAME;
  const loaded = await marked.infra.call('env.load_seed', {data: seed, binding: read('fixtures/binding.json'), policies: read('fixtures/policies.json'), virtual_now: marked.clock,
    expected_version: (await marked.snapshot()).version, request_id: 'browser-markup'});
  assert.equal(loaded.status, 'ready');
  const inPage = () => marked.page.evaluate(() => ({ran: window.__ucr !== undefined, images: document.querySelectorAll('#app img').length, scripts: document.querySelectorAll('#app script').length}));
  await marked.ui.open(); await marked.ui.nav('Academic record & rules');
  f = await marked.ui.facts();
  assert.deepEqual([f.heading, await inPage()], [NAME, {ran: false, images: 0, scripts: 0}]);
  await marked.ui.nav('Catalog'); await marked.ui.select('crs-hist105');
  f = await marked.ui.facts();
  const row = await marked.page.evaluate(() => document.querySelector('#records [data-record-id="crs-hist105"] .record-title').textContent);
  assert.deepEqual([f.heading, row, await inPage(), marked.page.errors], ['HIST105 · ' + TITLE, 'HIST105 · ' + TITLE, {ran: false, images: 0, scripts: 0}, []]);
  assert.equal((await marked.agent.call(T('course.get'), {id: 'crs-hist105'})).course.title, TITLE);
  await s.frame({action: 'Start another run and load, through Infra, a seed in which a course title contains an <img> tag with an onerror handler and the student\'s name contains a <script> tag. Open Academic record & rules, then Catalog, and click that course.',
    expected: 'The page shows the text exactly as stored, tags included. Nothing in it becomes an element and nothing runs.',
    page: ['Course title shown as text: ' + TITLE, 'Student name shown as text: ' + NAME, 'Elements made from it: 0 images, 0 scripts; the handler did not run; no page error'],
    mcp: ['Agent course.get: the title is stored exactly as loaded']}, marked);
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
    '| Browser | ' + record.captured_with.browser + ', headless, viewport ' + record.captured_with.viewport + ', Node.js ' + record.captured_with.node + ' |',
    '| Page errors during the run | ' + record.page_errors + ' |',
    '| Frames | ' + record.sequences.reduce((n, s) => n + s.frames.length, 0) + ' in ' + record.sequences.length + ' sequences |', '',
    'Timestamps on the page are the App\'s virtual clock, shown as stored. The request ID of a page write is random and is shown shortened.', ''];
  for (const s of record.sequences) {
    lines.push('## ' + s.title, '', s.about, '',
      'Run `' + s.run + '`, profile `' + s.profile + '`, seed `' + s.seed + '`, account `' + s.account + '`, clock at start `' + s.clock_at_start + '`.', '',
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
  const browser = await launch();
  let failed = null;
  try {
    for (const run of [enroll, waitlist, offer, expiry, swap, recordAndRepair, access]) await run(browser);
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
    record.captured_with = {browser: browser.product, viewport: browser.viewport.width + 'x' + browser.viewport.height, node: process.version};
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
    for (const close of closers.reverse()) await close().catch(() => {});
    if (!keepState) fs.rmSync(stateDir, {recursive: true, force: true});
  }
  if (failed) { console.error(failed); process.exitCode = 1; }
})();
