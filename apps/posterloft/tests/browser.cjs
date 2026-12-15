'use strict';
// The four attendee pages in a real browser against a real Web Host and Core, as four ordered
// sequences. Each sequence starts from the seeded fixture in a run of its own and uses only the
// page's controls. After a change it reads the record, the version and the receipt back over a
// separate Agent MCP connection, and it ends with a reload and a direct visit of the address.
// Every step saves a screenshot of the window, scrolled to the part the step is about, with what was
// expected and what was seen.
// A fifth sequence carries the agenda from the page into the repository's real Calendar package, which runs
// as its own process on the same run: the file the page offers is what Calendar imports.
// Needs the repository's pinned Playwright and its Chromium (npm ci, npx playwright install chromium).
// Screenshots and report.json go to .artifacts/posterloft/ (or PALE_WEB_REPORT_DIR);
// dev/build-gui-evidence.cjs turns them into evidence/gui/.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');

const pkg = path.resolve(__dirname, '..');
const root = path.resolve(pkg, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.join(pkg, 'registry.local.json');
// The real Calendar package comes from the repository's own registry; the two Apps share only the run.
const calendarRegistry = path.join(root, 'apps.registry.json');
const E = 'lemma-2026';
const VIEWPORT = {width: 1440, height: 900};
const sha = buffer => crypto.createHash('sha256').update(buffer).digest('hex');
const pdf = text => Buffer.from(`%PDF-1.4\n% ${text}\n%%EOF\n`);
const PICTURE = {type: 'jpeg', quality: 80};

// One digest for the package as it was run: every file but evidence/ and node_modules/. The same as
//   cd apps/posterloft && find . -type f -not -path './evidence/*' -not -path './node_modules/*' | LC_ALL=C sort | xargs sha256sum | sha256sum
function packageDigest() {
  const files = [];
  const walk = dir => { for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name), rel = './' + path.relative(pkg, full).split(path.sep).join('/');
    if (rel === './evidence' || rel === './node_modules') continue;
    if (entry.isDirectory()) walk(full); else if (entry.isFile()) files.push(rel);
  } };
  walk(pkg);
  files.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  return sha(files.map(rel => `${sha(fs.readFileSync(path.join(pkg, rel)))}  ${rel}\n`).join(''));
}

(async () => {
  const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/posterloft'));
  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'posterloft-browser-'));
  const manifest = require(path.join(pkg, 'app.json'));
  const report = {schema: 'posterloft.browser-report.v3', passed: false, app: `${manifest.app_id} ${manifest.version}`, package_sha256: packageDigest(),
    host: `${require(path.join(root, 'package.json')).name} ${require(path.join(root, 'package.json')).version} (runtime/web/server.cjs)`, core_api: manifest.core_api_version,
    node: process.version, platform: `${os.type()} ${os.arch()}`, viewport: VIEWPORT, browser_time_zone: 'Asia/Tokyo', account: 'Maya Chen (person-maya), fixtures/minimal.json', sequences: []};
  const errors = [], failed = [], closers = [];
  let browser, current, total = 0;
  const check = (name, condition = true) => { assert.ok(condition, name); current.checks.push(name); total += 1; };

  // One sequence: its own run of the Host, its own Infra and Agent connections, its own browser session.
  async function sequence(id, title, body, {profile = 'sandbox', viewport = VIEWPORT, calendar = false} = {}) {
    current = {id, title, run: `browser-${id}`, profile, viewport, steps: [], mcp: [], checks: []};
    report.sequences.push(current);
    const seq = current;
    const host = await start({app: 'posterloft', registry, run: seq.run, stateDir, profile});
    closers.push(() => host.close());
    const infra = new Client('posterloft', 'infra', host.run, stateDir, 'posterloft-browser-infra', {registry});
    const agent = new Client('posterloft', 'agent', host.run, stateDir, 'posterloft-browser-agent', {registry});
    closers.push(() => infra.close(), () => agent.close());
    await infra.initialize();
    await agent.initialize();
    // A browser far from the conference: nothing on the pages may follow the browser's own zone or language.
    const context = await browser.newContext({viewport, timezoneId: 'Asia/Tokyo', locale: 'ja-JP', acceptDownloads: true});
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(`${id}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${id}: ${m.text()}`); });
    page.on('response', r => { if (r.status() >= 400) failed.push(`${id}: ${r.status()} ${r.url().replace(host.url, '')}`); });
    let n = 0;
    const mcp = (tool, args = {}) => agent.call('posterloft.' + tool, args);
    const tools = {
      host, infra, page, mcp,
      url: () => page.url().replace(host.url, ''),
      settled: async () => { await page.locator('#app:not([aria-busy])').waitFor(); await page.locator('#main > .page').waitFor(); },
      visit: async address => { await page.goto(host.url + address); await tools.settled(); },
      data: async () => (await infra.call('env.snapshot')).snapshot.data,
      // A write by another client, with the version that client read.
      other: async (tool, args) => mcp(tool, {...args, expected_version: (await mcp('account.get')).version, request_id: `${id}-other-${++n}`}),
      // The receipt of the latest change and the version it left, read over the Agent connection.
      proof: async (after, action) => {
        const log = await mcp('activity.list', {});
        const last = log.activity[log.activity.length - 1];
        seq.mcp.push({after, version: log.version, receipt: last.id, action: last.action, summary: last.summary});
        if (action) assert.equal(last.action, action, `${after}: the latest receipt is ${action}`);
        return last;
      },
      // The window as the person sees it after the step: at the top of the page, or with `focus` in the middle.
      shot: async (name, step, expected, observed, {focus = null, full = false} = {}) => {
        const file = `${id}-${String(seq.steps.length + 1).padStart(2, '0')}-${name}.jpg`;
        if (focus) await page.locator(focus).first().evaluate(node => node.scrollIntoView({block: 'center'}));
        else await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({path: path.join(out, file), ...PICTURE, fullPage: full});
        seq.steps.push({file, url: tools.url(), step, expected, observed, shows: full ? 'whole page' : focus ? `window at ${focus}` : 'window at the top of the page'});
      },
      // A named picture of a page in the state the layout comparison measures.
      pair: async name => { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({path: path.join(out, `pair-${name}.jpg`), ...PICTURE, fullPage: true}); (report.pairs ||= []).push({name, file: `pair-${name}.jpg`, sequence: id, url: tools.url()}); },
      status: () => page.locator('#status').innerText(),
      dialog: () => page.locator('dialog[open]'),
      submit: label => page.locator('dialog[open]').getByRole('button', {name: label, exact: true}).click(),
      formError: code => page.locator(`dialog[open] .form-error[data-code="${code}"]`).waitFor(),
      refresh: async () => { await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await tools.settled(); },
    };
    if (calendar) {
      // Calendar's own Infra and Agent connections on the Host's run. A write carries the version of a fresh read.
      const version = require(calendarRegistry).apps.find(a => a.app_id === 'calendar').version;
      const calInfra = new Client('calendar', 'infra', host.run, stateDir, 'posterloft-browser-calendar-infra', {registry: calendarRegistry, initialProfile: 'sandbox'});
      await calInfra.initialize();
      const calAgent = new Client('calendar', 'agent', host.run, stateDir, 'posterloft-browser-calendar-agent', {registry: calendarRegistry});
      await calAgent.initialize();
      closers.push(() => calInfra.close(), () => calAgent.close());
      seq.calendar = {package: `calendar ${version} (apps.registry.json)`, imports: []};
      tools.calendar = {
        data: async () => (await calInfra.call('env.snapshot')).snapshot.data,
        get: async eventId => (await calAgent.call('calendar.get', {id: eventId})).event,
        // Import a calendar text and note what Calendar answered and what it holds afterwards.
        import: async (after, text) => {
          const answer = await calAgent.call('calendar.import_ics', {text, expected_version: (await calAgent.call('calendar.list', {})).version, request_id: `${id}-calendar-${++n}`});
          const events = (await calInfra.call('env.snapshot')).snapshot.data.events;
          const event = answer.id ? events.find(e => e.id === answer.id) : null;
          seq.calendar.imports.push({after, status: answer.status, applied: answer.applied !== false, event_id: answer.id || null, uid: event ? event.uid : null, sequence: event ? event.sequence : null,
            start: event ? event.start : null, location: event ? event.location : null, events: events.length});
          return answer;
        },
      };
    }
    await page.goto(host.accessUrl);
    await tools.settled();
    await body(tools);
    await context.close();
  }

  try {
    browser = await chromium.launch({headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
    report.browser = `Chromium ${browser.version()}`;

    await sequence('s1', 'Schedule and paper: browse a day, filter, open a paper, a withdrawn paper', async t => {
      const {page, host} = t;
      check('The access link opens the schedule and leaves no token in the address', page.url() === host.url + '/program' && (await page.getByRole('heading', {level: 1}).innerText()) === 'LEMMA 2026 schedule');
      const slotted = (await t.mcp('program.search', {edition_id: E, limit: 1})).sessions.reduce((n, s) => n + s.presentations, 0);
      check('The full schedule has a column for each day with a session, and every session under its start time',
        await page.locator('section.day-col').count() === 4 && await page.locator('article.event').count() === 8 &&
        (await page.locator('section.day-col[data-day="2026-03-10"] p.time-head').allInnerTexts()).join() === '10:00 AM,3:30 PM' &&
        (await page.locator('article.event[data-session-id="ps-2"]').innerText()).replace(/\s+/g, ' ').includes('Poster Session 2 Hall B · 9 posters (ends 5:30 PM)'));
      await t.shot('schedule-opened', 'Open the access link', 'The whole LEMMA 2026 schedule, one column per day, with no token left in the address', `${t.url()}, heading “LEMMA 2026 schedule”, ${await page.locator('section.day-col').count()} day columns, ${await page.locator('article.event').count()} sessions`);
      await t.pair('program-week');
      await page.getByRole('button', {name: 'Show detail', exact: true}).click();
      await t.settled();
      check('“Show detail” lists every scheduled presentation under its session', t.url().includes('detail=1') && await page.locator('ul.event-items > li').count() === slotted && slotted === 48);
      await page.getByRole('button', {name: 'Hide detail', exact: true}).click();
      await t.settled();
      await page.locator('a[data-day="2026-03-10"]').click();
      await t.settled();
      const cards = page.locator('section.card.session');
      check('A day tab shows that day by the clock and as one card per session, and writes the day into the address',
        t.url().includes('day=2026-03-10') && await page.locator('a.grid-event').count() === 2 && await cards.count() === 2 &&
        await page.locator('section[data-session-id="ps-1"]').isVisible() && await page.locator('section[data-session-id="ps-2"]').isVisible() &&
        (await page.getByRole('heading', {level: 1}).innerText()) === 'Tuesday 10 March 2026');
      check('Session times are the conference’s, not the Tokyo browser’s', (await page.locator('section[data-session-id="ps-2"] .session-where').innerText()).startsWith('3:30 PM – 5:30 PM'));
      check('A session card previews its first posters and offers the rest', await page.locator('section[data-session-id="ps-2"] li.pres').count() === 3 && await page.getByRole('link', {name: 'Show 6 more posters', exact: true}).isVisible());
      await t.shot('day', 'Choose Tue 10 Mar', 'A time grid with two poster sessions at 10:00 AM and 3:30 PM conference time, the event filters, and a card per session', `${await page.locator('a.grid-event').count()} blocks in the grid, ${await cards.count()} session cards; ${t.url()}`);
      await t.pair('program-day');
      await page.getByRole('link', {name: 'Poster Session 2', exact: true}).click();
      await t.settled();
      const rows = page.locator('section[data-session-id="ps-2"] li.pres');
      check('Opening a session lists its posters with boards, presenters and a thumbnail each', await rows.count() === 9 && (await rows.first().innerText()).includes('Board 010') && (await rows.first().innerText()).includes('Presented by') && await page.locator('section[data-session-id="ps-2"] svg.thumb').count() === 9);
      const pictures = await page.locator('section[data-session-id="ps-2"] svg.thumb').evaluateAll(nodes => nodes.map(n => n.innerHTML));
      check('No two papers share a thumbnail', new Set(pictures).size === pictures.length);
      await page.locator('section[data-session-id="ps-2"]').scrollIntoViewIfNeeded();
      await t.shot('day-session-open', 'Open Poster Session 2', 'The session lists nine posters with board, presenter and a drawn thumbnail each', `${await rows.count()} posters, first row “${(await rows.first().locator('.pres-slot').innerText())}”; ${t.url()}`, {focus: 'section[data-session-id="ps-2"]'});
      await page.reload();
      await t.settled();
      check('Reload returns the same day and the open session', t.url().includes('open=ps-2') && await rows.count() === 9);
      await page.getByRole('button', {name: 'Poster', exact: true}).click();
      await t.settled();
      check('Turning an event type off hides its sessions and says so', await cards.count() === 0 && await page.locator('a.grid-event').count() === 0 && await page.getByText('Every session of this day is filtered out').isVisible());
      await t.shot('filtered', 'Turn the “Poster” event filter off', 'No session is listed and the page says the day is filtered out', `${await cards.count()} sessions; ${t.url()}`);
      await page.goBack();
      await t.settled();
      check('Back restores the filter as it was', await cards.count() === 2);
      await page.getByRole('button', {name: 'Clear all', exact: true}).click();
      await t.settled();
      const cleared = await cards.count();
      await page.getByRole('button', {name: 'Select all', exact: true}).click();
      await t.settled();
      check('“Clear all” turns every event type off and “Select all” brings them back', cleared === 0 && await cards.count() === 2 && !t.url().includes('hide='));
      await page.locator('a[data-tz="utc"]').click();
      await t.settled();
      check('The clock switch is kept in the address and named on the page', t.url().includes('tz=utc') && (await page.locator('.zone-note').first().innerText()) === 'Times are in UTC.');
      await page.locator('a[data-tz="conference"]').click();
      await t.settled();
      await page.getByRole('link', {name: 'What revision 2 changed', exact: true}).click();
      await t.settled();
      const box = await page.locator('.revision-box').innerText();
      check('The revision box lists what the revision moved and withdrew', box.includes('Paper 1425 moved from Poster Session 4, board 038 to Poster Session 2, board 107.') && box.includes('Paper 1422 was withdrawn.'));
      await page.getByRole('link', {name: 'revision 1', exact: true}).click();
      await t.settled();
      check('An earlier revision is readable and labelled', await page.locator('[data-revision="1"]').isVisible() && (await page.locator('section[data-session-id="ps-2"] .session-count').innerText()).startsWith('8 posters'));
      await t.visit('/program?rev=99');
      check('A revision that was never published shows the hub’s refusal and a way back', await page.locator('[data-code="unknown_revision"]').isVisible() && await page.getByRole('link', {name: 'Show the current program (revision 2)'}).isVisible());
      await page.getByRole('searchbox', {name: 'Search the program'}).fill('code-switching');
      await page.getByRole('button', {name: 'Search', exact: true}).click();
      await t.settled();
      check('Search finds papers by title across the edition, with slot or withdrawal', await page.locator('section.results').getAttribute('data-total') === '4' && (await page.locator('section.results').innerText()).includes('Withdrawn'));
      await t.shot('search', 'Search for “code-switching”', 'Four presentations of the edition, one of them withdrawn', `${await page.locator('section.results').getAttribute('data-total')} results; ${t.url()}`);
      await page.getByRole('searchbox', {name: 'Search the program'}).fill('zzzz-not-there');
      await page.getByRole('button', {name: 'Search', exact: true}).click();
      await t.settled();
      check('A search with no match says so', await page.getByText('Nothing matches').isVisible());
      await t.visit('/program?day=2026-03-10&open=ps-2');
      await page.getByRole('link', {name: 'Probing compound splitting in multilingual encoders', exact: true}).click();
      await t.settled();
      const paper = await page.locator('#main').innerText();
      check('A paper opened from its session shows slot, authors, presenter, earlier slot and thumbnail', t.url().startsWith('/paper?') && t.url().includes('id=paper-1425') && paper.includes('board 107') && paper.includes('moved in revision 2') && paper.includes('Elin Bergqvist') && paper.includes('Earlier slots') && paper.includes('board 038') && await page.locator('.paper-thumb svg.thumb').isVisible());
      await t.shot('paper', 'Open paper 1425 from the session', 'Its slot on Tue 10 Mar at board 107, moved in revision 2, with the earlier slot at board 038', `${t.url()}, heading “${await page.getByRole('heading', {level: 1}).innerText()}”`, {focus: '.paper-more'});
      await t.pair('paper-detail');
      await t.visit('/paper?id=paper-1425');
      check('A direct visit to the paper’s address shows the same paper', (await page.getByRole('heading', {level: 1}).innerText()) === 'Probing compound splitting in multilingual encoders');
      await t.visit('/paper?id=paper-nope');
      check('An unknown paper shows the hub’s not-found message', await page.locator('[data-code="not_found"]').isVisible());
      await t.visit('/paper?id=paper-1422');
      const star = page.locator('button[data-star="paper:paper-1422"]');
      check('A withdrawn paper says so, has no slot, and its star can still be removed', await page.locator('[data-state="withdrawn"]').isVisible() && (await page.locator('.paper-card .paper-slots').innerText()).includes('Withdrawn: no slot') && await star.getAttribute('aria-pressed') === 'true' && await star.isEnabled());
      await t.shot('withdrawn-starred', 'Open the withdrawn paper 1422, which is starred', 'A withdrawal notice, no slot, and a star that can be removed', `star pressed: ${await star.getAttribute('aria-pressed')}, enabled: ${await star.isEnabled()}`);
      await star.click();
      await page.locator('button[data-star="paper:paper-1422"][aria-pressed="false"]').waitFor();
      check('With the star removed, the star control is disabled and says why', await star.isDisabled() && (await page.locator('.paper-actions').innerText()).includes('A withdrawn paper cannot be starred.'));
      const receipt = await t.proof('remove the star from paper 1422', 'agenda.unstarred');
      const refused = await t.other('agenda.star', {target_type: 'paper', target_id: 'paper-1422'});
      check('Over MCP the same star is refused as paper_withdrawn and the paper stays unstarred', refused.status === 'paper_withdrawn' && (await t.mcp('papers.get', {id: 'paper-1422'})).paper.starred === false);
      await t.shot('withdrawn-star-disabled', 'Remove the star', 'The star is gone and the control is disabled with “A withdrawn paper cannot be starred.”; over MCP agenda.star answers paper_withdrawn', `disabled: ${await star.isDisabled()}; receipt ${receipt.id}; MCP agenda.star → ${refused.status}`);
      await page.reload();
      await t.settled();
      check('Reload keeps the withdrawn paper’s star disabled', await star.isDisabled());
    });

    await sequence('s2', 'My agenda: star, a revision while the page is open, moved flag, acknowledge, unstar, export', async t => {
      const {page, infra} = t;
      await t.visit('/program?day=2026-03-10&open=ps-2');
      await t.shot('schedule-before-star', 'Open Poster Session 2', 'Paper 1410 at board 024 is not starred', `star pressed: ${await page.locator('button[data-star="paper:paper-1410"]').getAttribute('aria-pressed')}`, {focus: 'li[data-paper-id="paper-1410"]'});
      await page.locator('button[data-star="paper:paper-1410"]').click();
      await page.locator('button[data-star="paper:paper-1410"][aria-pressed="true"]').waitFor();
      const starred = await t.proof('star paper 1410', 'agenda.starred');
      check('Starring a paper in the schedule commits the star MCP reads', (await t.data()).stars.some(s => s.target_id === 'paper-1410') && (await t.status()).includes('Starred paper 1410'));
      await t.shot('starred', 'Select the star of paper 1410', 'The star is on, the status line confirms it, and the hub holds the star', `status “${await t.status()}”; receipt ${starred.id}`, {focus: 'li[data-paper-id="paper-1410"]'});
      await page.getByRole('link', {name: /^My agenda/}).click();
      await t.settled();
      const item = page.locator('li[data-paper-id="paper-1410"]');
      check('The agenda lists own presentations and starred sessions by day, with the unacknowledged changes', await page.locator('article.entry').count() === 5 && await page.locator('article.entry.own').count() === 3 && await page.locator('.changes-box').getAttribute('data-unacknowledged') === '2' && await item.isVisible());
      await t.shot('agenda', 'Open My agenda', 'Five entries by day, three of them Maya’s own presentations; paper 1410 under Poster Session 2; two changes of revision 2 not yet acknowledged', `${await page.locator('article.entry').count()} entries, ${await page.locator('.changes-box').getAttribute('data-unacknowledged')} unacknowledged changes`);
      await t.pair('agenda');
      // The conference publishes revision 3 through Infra while the page is open: paper 1410 moves to Wednesday afternoon.
      const snap = await infra.call('env.snapshot');
      const revised = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'browser-revision-3', at: '2026-02-27T12:00:00+00:00', operation: 'posterloft.program.revise',
        payload: {edition_id: E, expected_revision: 2, moves: [{presentation_id: 'pres-1410-poster', session_id: 'ps-4', board: '088'}], withdrawals: [], note: 'Poster 1410 moved to Wednesday afternoon'}}});
      assert.equal(revised.status, 'committed', JSON.stringify(revised));
      await page.reload();
      await t.settled();
      const changes = await page.locator('.changes-box').innerText();
      check('After a reload the moved paper is flagged with its old and its new slot', await page.locator('.changes-box').getAttribute('data-unacknowledged') === '3' && changes.includes('Paper 1410') && changes.includes('Poster Session 2') && changes.includes('board 024') && changes.includes('Poster Session 4') && changes.includes('board 088') && await page.locator('li[data-paper-id="paper-1410"].is-moved').isVisible());
      await t.shot('revision-moved', 'Infra applies program revision 3 (paper 1410 to Poster Session 4, board 088); reload the page', 'Three unacknowledged changes; paper 1410 is flagged as moved from Tue 10 Mar, Poster Session 2, board 024 to Wed 11 Mar, Poster Session 4, board 088', `${await page.locator('.changes-box').getAttribute('data-unacknowledged')} unacknowledged changes; event ${revised.status}`);
      // Another client changes the hub while this page is open; the page's next write must be refused, not merged.
      assert.equal((await t.other('agenda.star', {target_type: 'session', target_id: 'ps-1'})).status, 'committed');
      const before = await t.data();
      await page.locator('.withdrawn-box button.star').click();
      await page.locator('#banner [data-code="stale_version"]').waitFor();
      check('A write from a page that is out of date is refused and nothing changes', JSON.stringify(await t.data()) === JSON.stringify(before));
      await t.shot('stale-refused', 'Another client stars Poster Session 1 over MCP; then remove a star on this page', 'The hub refuses the write as stale, the page says so and offers a reload, and nothing is changed', `banner “${await page.locator('#banner p').innerText()}”`);
      await page.getByRole('button', {name: 'Reload this page', exact: true}).click();
      await t.settled();
      check('Reload after the refusal shows the other client’s change', await page.locator('article.entry[data-entry-key="session:ps-1"]').isVisible() && await page.locator('#banner').isHidden());
      await page.locator('button[data-action="acknowledge"]').click();
      await t.shot('acknowledge-confirm', 'Select “Acknowledge these changes”', 'A confirmation step that names the revision', `dialog “${await t.dialog().getByRole('heading').innerText()}”`);
      await t.dialog().getByRole('button', {name: 'Cancel', exact: true}).click();
      check('Cancelling the acknowledgement changes nothing', (await t.mcp('agenda.get', {edition_id: E})).acknowledged_revision === 1 && await page.locator('.changes-box').isVisible());
      await page.locator('button[data-action="acknowledge"]').click();
      await t.submit('Acknowledge');
      await page.locator('.changes-box').waitFor({state: 'detached'});
      const acknowledged = await t.proof('acknowledge revision 3', 'agenda.acknowledged');
      check('Acknowledging clears the flagged changes and records the revision', (await t.mcp('agenda.get', {edition_id: E})).acknowledged_revision === 3 && (await t.status()).includes('Acknowledged'));
      await t.shot('acknowledged', 'Confirm', 'The changes box is gone and the hub records revision 3 as acknowledged', `status “${await t.status()}”; receipt ${acknowledged.id}`);
      await page.locator('li[data-paper-id="paper-1410"] button.star').click();
      await page.locator('li[data-paper-id="paper-1410"]').waitFor({state: 'detached'});
      const unstarred = await t.proof('remove the star from paper 1410', 'agenda.unstarred');
      check('Removing the star takes the paper off the agenda and out of the state', !(await t.data()).stars.some(s => s.target_id === 'paper-1410'));
      await t.shot('unstarred', 'Remove the star of paper 1410 on the agenda', 'Paper 1410 is no longer on the agenda', `receipt ${unstarred.id}; status “${await t.status()}”`, {focus: 'section.day[data-day="2026-03-10"]'});
      await page.locator('#by-paper').check();
      await page.getByRole('button', {name: 'Prepare the files', exact: true}).click();
      await t.settled();
      const exported = await t.mcp('agenda.export_ics', {edition_id: E, grouping: 'paper'});
      check('The export lists one file for each calendar text the tool returns', await page.locator('.export-list li').count() === exported.calendars.length && t.url().includes('export=paper'));
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.export-list li').first().getByRole('button', {name: 'Download .ics'}).click()]);
      check('A downloaded file is the tool’s calendar text, byte for byte', fs.readFileSync(await download.path(), 'utf8') === exported.calendars[0].text && download.suggestedFilename().endsWith('.ics'));
      await t.shot('export', 'Choose “each paper” and prepare the calendar files', 'One file per calendar text of agenda.export_ics, each downloadable', `${await page.locator('.export-list li').count()} files; first download ${download.suggestedFilename()}`, {focus: '.export-result'});
      const listed = await page.locator('article.entry').count();
      await t.visit('/agenda?export=paper');
      check('A direct visit to the agenda’s address shows the same entries and the same export', await page.locator('article.entry').count() === listed && await page.locator('.export-list li').count() === exported.calendars.length);
    });

    await sequence('s3', 'Author files: a refused file, upload, replace, withdraw, the deadline', async t => {
      const {page, infra} = t;
      await t.visit('/author?paper=paper-1417');
      const row = page.locator('tr[data-kind="eposter"]');
      check('Author tasks list the account’s papers with missing files and the cutoffs', await page.locator('a.paper-pick').count() === 3 && (await page.locator('a.paper-pick[data-paper-id="paper-1417"]').innerText()).includes('1 of 1 required file missing') && await page.locator('.cutoff-list li').count() === 6 && await row.getAttribute('data-status') === 'missing');
      await t.shot('checklist', 'Open Author tasks for paper 1417', 'Three papers; for 1417 the required e-poster is missing and uploads are open until the deadline', `e-poster row: ${await row.getAttribute('data-status')}`, {focus: '[data-section="files"]'});
      await t.pair('author-tasks');
      await row.locator('button[data-action="upload"]').click();
      await page.locator('#upload-file').setInputFiles({name: 'too-big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(800 * 1024, 0x20)});
      await t.submit('Upload the file');
      await t.formError('file_too_large');
      await page.locator('#upload-file').setInputFiles({name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a poster')});
      await t.submit('Upload the file');
      await t.formError('wrong_type');
      check('A file that is too large or of the wrong type is refused in the form and nothing is uploaded', !(await t.data()).deliverables.some(d => d.paper_id === 'paper-1417') && (await t.mcp('deliverables.list', {paper_id: 'paper-1417'})).slots.find(s => s.kind === 'eposter').status === 'missing');
      await t.shot('wrong-type-refused', 'Choose a text file for the e-poster slot and submit', 'The form refuses the file with the accepted types; the row stays missing', `form error “${await t.dialog().locator('.form-error').innerText()}”`, {focus: '[data-section="files"]'});
      const first = pdf('e-poster for paper 1417, first version'), second = pdf('e-poster for paper 1417, second version with the corrected figure');
      await page.locator('#upload-file').setInputFiles({name: 'lemma2026-1417-eposter.pdf', mimeType: 'application/pdf', buffer: first});
      await t.submit('Upload the file');
      await page.locator('tr[data-kind="eposter"][data-status="on_file"]').waitFor();
      const uploaded = await t.proof('upload the e-poster of paper 1417', 'deliverable.uploaded');
      let slot = (await t.mcp('deliverables.list', {paper_id: 'paper-1417'})).slots.find(s => s.kind === 'eposter');
      check('An uploaded e-poster is on file with the bytes’ own SHA-256', slot.file.version === 1 && slot.file.sha256 === sha(first) && slot.file.size_bytes === first.length && (await row.innerText()).includes('lemma2026-1417-eposter.pdf'));
      await t.shot('uploaded', 'Choose a PDF and submit', 'The slot is on file as version 1 with the name, size and SHA-256 of the bytes', `status “${await t.status()}”; sha256 ${slot.file.sha256.slice(0, 12)}…; receipt ${uploaded.id}`, {focus: '[data-section="files"]'});
      await row.locator('button[data-action="upload"]').click();
      await page.locator('#upload-file').setInputFiles({name: 'lemma2026-1417-eposter-v2.pdf', mimeType: 'application/pdf', buffer: second});
      await t.submit('Replace the file');
      await page.locator('tr[data-kind="eposter"] .file-name', {hasText: 'lemma2026-1417-eposter-v2.pdf'}).waitFor();
      const replaced = await t.proof('replace the e-poster of paper 1417', 'deliverable.uploaded');
      slot = (await t.mcp('deliverables.list', {paper_id: 'paper-1417'})).slots.find(s => s.kind === 'eposter');
      check('Replacing the file puts version 2 on file and keeps version 1 in the history', slot.file.version === 2 && slot.file.sha256 === sha(second) && (await row.locator('details.versions').innerText()).includes('1 earlier version'));
      await t.shot('replaced', 'Select “Replace”, choose a second PDF and submit', 'Version 2 is on file and version 1 is listed as an earlier version', `file ${slot.file.filename}, version ${slot.file.version}; receipt ${replaced.id}`, {focus: '[data-section="files"]'});
      await row.locator('button[data-action="withdraw"]').click();
      await t.shot('withdraw-confirm', 'Select “Withdraw”', 'A confirmation step that says the slot becomes missing', `dialog “${await t.dialog().getByRole('heading').innerText()}”`, {focus: '[data-section="files"]'});
      await t.submit('Withdraw the file');
      await page.locator('tr[data-kind="eposter"][data-status="missing"]').waitFor();
      const withdrawn = await t.proof('withdraw the e-poster of paper 1417', 'deliverable.withdrawn');
      check('Withdrawing the file leaves the slot missing and keeps both versions in the history', (await t.mcp('deliverables.list', {paper_id: 'paper-1417'})).slots.find(s => s.kind === 'eposter').status === 'missing' && (await row.locator('details.versions').innerText()).includes('2 earlier versions'));
      await t.shot('withdrawn', 'Confirm', 'The slot is missing again and both versions are in the history', `row: ${await row.getAttribute('data-status')}; receipt ${withdrawn.id}`, {focus: '[data-section="files"]'});
      await page.reload();
      await t.settled();
      await t.visit('/author?paper=paper-1417');
      check('Reload and a direct visit show the same checklist', await row.getAttribute('data-status') === 'missing' && (await row.locator('details.versions').innerText()).includes('2 earlier versions'));
      // The clock passes the upload deadline: the controls close and say why.
      const now = await infra.call('env.snapshot');
      assert.equal((await infra.call('env.advance_time', {expected_version: now.version, virtual_now: '2026-03-06T08:00:00+00:00', request_id: 'past-file-deadline'})).status, 'committed');
      await t.refresh();
      const late = await t.other('deliverables.upload', {paper_id: 'paper-1417', kind: 'eposter', file: {filename: 'late.pdf', mime_type: 'application/pdf', base64: first.toString('base64'), sha256: sha(first)}});
      check('After the deadline the upload control is disabled with its reason, and MCP answers past_deadline', await row.locator('button[data-action="upload"]').isDisabled() && (await row.innerText()).includes('The deadline has passed.') && late.status === 'past_deadline');
      await t.shot('after-deadline', 'Infra moves the clock to 6 Mar 2026, after the file deadline; refresh', 'Upload is disabled with “The deadline has passed.”; over MCP deliverables.upload answers past_deadline', `upload disabled: ${await row.locator('button[data-action="upload"]').isDisabled()}; MCP → ${late.status}`, {focus: '[data-section="files"]'});
    });

    await sequence('s4', 'Presenter and slot: change the presenter, a slot request, a stale form, the cutoff', async t => {
      const {page, infra} = t;
      await t.visit('/author?paper=paper-1417');
      check('Only the presenter may ask for another slot, and the page says so', await page.locator('button[data-action="request"]').isDisabled() && (await page.locator('[data-section="slot-change"]').innerText()).includes('Only the presenter on record may ask'));
      await t.shot('start', 'Open Author tasks for paper 1417', 'Alex Rivera is the presenter on record; Maya, a co-author, cannot ask for another slot', `presenter line “${(await page.locator('[data-section="presenter"] .presenter-line').innerText()).replace(/\s+/g, ' ')}”`, {focus: '[data-section="presenter"]'});
      // The first answer to the presenter change is lost after the hub commits it. Sending the form again must not apply it twice.
      let dropped = 0;
      await page.route('**/api/call', async route => {
        const request = route.request().postDataJSON();
        if (request.name === 'posterloft.presenter.set' && dropped === 0) { dropped += 1; await route.fetch(); await route.abort('failed'); } else await route.continue();
      });
      await page.locator('button[data-action="presenter"]').click();
      const options = await page.locator('#presenter-person option').evaluateAll(nodes => nodes.map(n => [n.value, n.disabled]));
      check('The presenter form offers the authors and disables the presenter on record', options.some(([v, d]) => v === 'person-alex' && d) && options.some(([v, d]) => v === 'person-maya' && !d));
      await page.locator('#presenter-person').selectOption('person-maya');
      await page.locator('#presenter-note').fill('<img src=x onerror="window.injected=true"> Alex cannot travel.');
      await t.shot('presenter-form', 'Select “Change the presenter”, choose Maya Chen and add a note', 'A form that names the presenter on record and the cutoff before anything is sent', `dialog “${await t.dialog().getByRole('heading').innerText()}”`, {focus: '[data-section="presenter"]'});
      await t.submit('Name this presenter');
      await t.formError('network');
      await t.submit('Name this presenter');
      await t.dialog().waitFor({state: 'detached'});
      await t.settled();
      await page.unroute('**/api/call');
      const changed = await t.proof('name Maya Chen the presenter of paper 1417', 'presenter.changed');
      const paper = (await t.mcp('papers.get', {id: 'paper-1417'})).paper;
      check('A lost answer is retried with the same request: the presenter changed exactly once', dropped === 1 && paper.presenter.person_id === 'person-maya' && paper.presenter_history.length === 1);
      check('The note is shown as text, never run as markup', (await page.locator('.history-note').innerText()).includes('<img src=x') && await page.evaluate(() => window.injected === undefined));
      await t.shot('presenter-changed', 'Submit; the first answer is dropped on the way back, so submit again', 'Maya Chen is the presenter on record, changed once, with the note shown as text', `MCP presenter ${paper.presenter.person_id}, ${paper.presenter_history.length} change; receipt ${changed.id}`, {focus: '[data-section="presenter"]'});
      await page.locator('button[data-action="request"]').click();
      await t.submit('Send the request');
      await t.formError('missing_target');
      await page.locator('#request-target').selectOption('ps-5');
      await page.locator('#reason-travel').check();
      await page.locator('#travel-direction').selectOption('departure');
      await page.locator('#travel-date').fill('2026-03-11');
      await page.locator('#travel-time').fill('09:30');
      await t.shot('request-form', 'Select “Ask to move this poster”; choose Poster Session 5 and a departure on 11 Mar at 9:30', 'A form with the sessions of the same kind and the travel time in conference time', `dialog “${await t.dialog().getByRole('heading').innerText()}”`, {focus: '[data-section="slot-change"]'});
      await t.submit('Send the request');
      await page.locator('tr[data-request-id][data-status="pending"]').waitFor();
      const filed = await t.proof('file a slot-change request for paper 1417', 'request.filed');
      let request = (await t.mcp('requests.list', {edition_id: E})).requests[0];
      check('A slot-change request is filed with the session, the reason and the travel time in conference time', request.status === 'pending' && request.target_session_id === 'ps-5' && request.reason === 'travel' && Date.parse(request.travel.time) === Date.parse('2026-03-11T09:30:00+00:00'));
      check('A second request for the same poster is not offered while one is waiting', await page.locator('button[data-action="request"]').isDisabled());
      await t.shot('request-pending', 'Submit', 'The request waits for the chairs and a second one is not offered', `MCP request ${request.id}: ${request.status}; receipt ${filed.id}`, {focus: '[data-section="requests"]'});
      await page.locator('button[data-action="withdraw-request"]').click();
      await t.submit('Withdraw the request');
      await page.locator('tr[data-request-id][data-status="withdrawn"]').waitFor();
      const recalled = await t.proof('withdraw the slot-change request', 'request.withdrawn');
      request = (await t.mcp('requests.list', {edition_id: E})).requests[0];
      check('Withdrawing the request is recorded', request.status === 'withdrawn');
      await t.shot('request-withdrawn', 'Select “Withdraw” on the request and confirm', 'The request is withdrawn and a new one can be filed', `MCP request ${request.id}: ${request.status}; receipt ${recalled.id}`, {focus: '[data-section="requests"]'});
      // A form that was opened before another client changed the hub: sending it is a conflict, not a merge.
      await page.locator('button[data-action="presenter"]').click();
      await page.locator('#presenter-person').selectOption('person-alex');
      assert.equal((await t.other('agenda.star', {target_type: 'paper', target_id: 'paper-1409'})).status, 'committed');
      await t.submit('Name this presenter');
      await t.formError('stale_version');
      check('A form sent after an independent MCP write is refused as a conflict and the presenter is unchanged', (await t.mcp('papers.get', {id: 'paper-1417'})).paper.presenter.person_id === 'person-maya');
      await t.shot('stale-form', 'Open the presenter form; another client stars a paper over MCP; submit the form', 'The hub refuses the form as stale, the form says so, and the presenter is still Maya Chen', `form error “${await t.dialog().locator('.form-error').innerText()}”`, {focus: '[data-section="presenter"]'});
      await t.dialog().getByRole('button', {name: 'Cancel', exact: true}).click();
      await t.refresh();
      // The clock passes the cutoffs: the controls close and say why.
      const now = await infra.call('env.snapshot');
      assert.equal((await infra.call('env.advance_time', {expected_version: now.version, virtual_now: '2026-03-07T08:00:00+00:00', request_id: 'past-cutoffs'})).status, 'committed');
      await t.refresh();
      const late = await t.other('presenter.set', {paper_id: 'paper-1417', person_id: 'person-alex'});
      check('After the cutoff the presenter control is disabled with its reason, and MCP answers past_cutoff', await page.locator('button[data-action="presenter"]').isDisabled() && (await page.locator('[data-section="presenter"]').innerText()).includes('The presenter cutoff passed') && await page.locator('.cutoff-list li.is-passed').count() === 6 && late.status === 'past_cutoff');
      await t.shot('after-cutoff', 'Infra moves the clock to 7 Mar 2026, after every cutoff; refresh', 'Every author control is disabled with its reason; over MCP presenter.set answers past_cutoff', `presenter control disabled: ${await page.locator('button[data-action="presenter"]').isDisabled()}; MCP → ${late.status}`, {focus: '[data-section="presenter"]'});
      await page.reload();
      await t.settled();
      await t.visit('/author?paper=paper-1417');
      check('Reload and a direct visit keep the controls closed', await page.locator('button[data-action="presenter"]').isDisabled() && await page.locator('button[data-action="request"]').isDisabled());
    });

    await sequence('s5', 'Agenda to Calendar: a starred paper exported from the page into the real Calendar, a revision, and a second paper in the same block', async t => {
      const {page, infra, calendar} = t;
      const P = 'paper:pres-1401-poster', Q = 'paper:pres-1415-poster';
      const row = key => page.locator(`.export-list li[data-key="${key}"]`);
      // The file the page hands to the person for one row of the export.
      const fileOf = async key => { const [download] = await Promise.all([page.waitForEvent('download'), row(key).getByRole('button', {name: 'Download .ics'}).click()]); return fs.readFileSync(await download.path(), 'utf8'); };
      const field = (text, name) => new RegExp(`^${name}:(.*)$`, 'm').exec(text)[1].trim();
      const instant = stamp => `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T${stamp.slice(9, 11)}:${stamp.slice(11, 13)}:${stamp.slice(13, 15)}Z`;
      const ownEvents = (await calendar.data()).events.length;

      await t.visit('/program?day=2026-03-10&open=ps-1');
      await page.locator('button[data-star="paper:paper-1401"]').click();
      await page.locator('button[data-star="paper:paper-1401"][aria-pressed="true"]').waitFor();
      const starred = await t.proof('star paper 1401', 'agenda.starred');
      await page.getByRole('link', {name: /^My agenda/}).click();
      await t.settled();
      check('Starring paper 1401 on the schedule commits the star and puts the paper on the agenda', (await t.data()).stars.some(s => s.target_id === 'paper-1401') && await page.locator('article.entry li[data-paper-id="paper-1401"]').isVisible());
      await page.locator('#by-paper').check();
      await page.getByRole('button', {name: 'Prepare the files', exact: true}).click();
      await t.settled();
      const first = await fileOf(P);
      const exported = (await t.mcp('agenda.export_ics', {edition_id: E, grouping: 'paper'})).calendars.find(c => c.key === P);
      check('The file the page offers for paper 1401 is the calendar text agenda.export_ics returns, byte for byte', first === exported.text && field(first, 'SEQUENCE') === '0');
      await t.shot('exported', 'Star paper 1401 in Poster Session 1, open My agenda, choose “each paper” and prepare the calendar files', 'One file per paper; the row of paper 1401 gives Tue 10 Mar, 10:00 UTC, Hall B, board 010',
        `row “${(await row(P).locator('.export-summary').innerText())}”, ${await row(P).locator('.pres-meta').innerText()}; receipt ${starred.id}`, {focus: '.export-result'});

      const hubBefore = JSON.stringify(await t.data());
      const one = await calendar.import('the file of paper 1401 from the page', first);
      const event = await calendar.get(one.id);
      check('The real Calendar imports that file as one event with the export’s UID, time, title and place, and the import changes nothing in Posterloft',
        one.status === 'committed' && event.uid === field(first, 'UID') && event.uid === exported.uid && event.title === exported.summary && event.location === exported.location && event.sequence === 0 && event.status === 'confirmed' &&
        Date.parse(event.start) === Date.parse('2026-03-10T10:00:00Z') && Date.parse(event.end) === Date.parse('2026-03-10T12:00:00Z') && (await calendar.data()).events.length === ownEvents + 1 && JSON.stringify(await t.data()) === hubBefore);
      await page.reload();
      await t.settled();
      const again = await fileOf(P);
      const held = await calendar.get(one.id);
      check('After a reload the page shows the same entry and offers the same file, and Calendar holds the same event under the same UID',
        t.url() === '/agenda?edition=lemma-2026&export=paper' && await page.locator('article.entry li[data-paper-id="paper-1401"]').isVisible() && again === first && (await row(P).locator('.export-summary').innerText()) === held.title &&
        (await row(P).locator('.pres-meta').innerText()).includes(held.location) && held.uid === field(again, 'UID') && JSON.stringify(held) === JSON.stringify(event));
      await t.shot('imported-reload', 'Calendar imports the downloaded file over its own MCP connection; reload the page', 'The agenda and the export row are as before; Calendar holds one event with the file’s UID, time, title and place',
        `calendar.import_ics → ${one.status}, event ${one.id}; calendar.get → UID ${held.uid}, sequence ${held.sequence}, ${held.start} to ${held.end}, “${held.title}”, “${held.location}”; Calendar events: ${ownEvents} of its own fixture + 1`, {focus: '.export-result'});

      // The conference publishes revision 3 while the page is open: paper 1401 moves to Wednesday morning.
      const snap = await infra.call('env.snapshot');
      const revised = await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'browser-calendar-revision-3', at: '2026-02-27T12:00:00+00:00', operation: 'posterloft.program.revise',
        payload: {edition_id: E, expected_revision: 2, moves: [{presentation_id: 'pres-1401-poster', session_id: 'ps-3', board: '052'}], withdrawals: [], note: 'Poster 1401 moved to Wednesday morning'}}});
      assert.equal(revised.status, 'committed', JSON.stringify(revised));
      await page.reload();
      await t.settled();
      const changes = await page.locator('.changes-box').innerText();
      const second = await fileOf(P);
      check('After revision 3 and a reload the page flags the move, and the file of paper 1401 carries the new slot under the same UID with a higher sequence',
        changes.includes('Paper 1401') && changes.includes('Poster Session 1') && changes.includes('board 010') && changes.includes('Poster Session 3') && changes.includes('board 052') && await page.locator('article.entry li[data-paper-id="paper-1401"].is-moved').isVisible() &&
        field(second, 'UID') === field(first, 'UID') && field(second, 'SEQUENCE') === '1' && instant(field(second, 'DTSTART')) === '2026-03-11T10:00:00Z' && (await row(P).locator('.pres-meta').innerText()).includes('Hall B, board 052'));
      await t.shot('revision-moved', 'Infra applies program revision 3 (paper 1401 to Poster Session 3, board 052); reload the page', 'Paper 1401 is flagged as moved from Tue 10 Mar, Poster Session 1, board 010 to Wed 11 Mar, Poster Session 3, board 052',
        `${await page.locator('.changes-box').getAttribute('data-unacknowledged')} unacknowledged changes; event ${revised.status}`);
      const two = await calendar.import('the file of paper 1401 after revision 3', second);
      const moved = await calendar.get(one.id);
      check('Importing the second file updates the same Calendar event and adds none',
        two.status === 'committed' && two.id === one.id && moved.uid === event.uid && moved.sequence === 1 && Date.parse(moved.start) === Date.parse('2026-03-11T10:00:00Z') && Date.parse(moved.end) === Date.parse('2026-03-11T12:00:00Z') &&
        moved.location === 'Hall B, board 052' && (await calendar.data()).events.length === ownEvents + 1);
      await t.shot('updated', 'Download the file of paper 1401 again; Calendar imports it', 'The same Calendar event, now on Wed 11 Mar at board 052 with sequence 1; no second event',
        `row ${await row(P).locator('.pres-meta').innerText()}; calendar.import_ics → ${two.status}, event ${two.id}; calendar.get → sequence ${moved.sequence}, ${moved.start}, “${moved.location}”; Calendar events: ${ownEvents} + 1`, {focus: '.export-result'});

      // A second paper in the block paper 1401 now sits in. Its event would overlap the one Calendar holds.
      await t.visit('/program?day=2026-03-11&open=ps-3');
      await page.locator('button[data-star="paper:paper-1415"]').click();
      await page.locator('button[data-star="paper:paper-1415"][aria-pressed="true"]').waitFor();
      await t.proof('star paper 1415', 'agenda.starred');
      await t.visit('/agenda?export=paper');
      const other = await fileOf(Q);
      const calendarBefore = JSON.stringify(await calendar.data());
      const three = await calendar.import('the file of paper 1415, same block', other);
      check('The file of a second paper in the same block is refused by Calendar as calendar_overlap; Calendar is unchanged and holds no second event',
        instant(field(other, 'DTSTART')) === '2026-03-11T10:00:00Z' && three.status === 'calendar_overlap' && three.applied === false && JSON.stringify(await calendar.data()) === calendarBefore && (await calendar.data()).events.length === ownEvents + 1);
      const eventsBefore = JSON.stringify((await calendar.data()).events);
      const four = await calendar.import('the file of paper 1401 once more', second);
      check('Importing the file of paper 1401 once more returns the same event and changes no event', four.status === 'committed' && four.id === one.id && JSON.stringify((await calendar.data()).events) === eventsBefore);
      await t.shot('overlap-refused', 'Star paper 1415, also in Poster Session 3; download its file; Calendar imports it, then the file of paper 1401 once more', 'Calendar refuses the second paper as an overlap and is unchanged; the first file again gives the same event',
        `row “${await row(Q).locator('.export-summary').innerText()}”; calendar.import_ics → ${three.status}, applied ${three.applied}; again for paper 1401 → ${four.status}, event ${four.id}; Calendar events: ${ownEvents} + 1`, {focus: '.export-result'});
      await page.reload();
      await t.settled();
      const rows = await page.locator('.export-list li').count();
      await t.visit('/agenda?export=paper');
      const stars = (await t.data()).stars.map(s => s.target_id);
      check('Calendar’s refusal changes nothing in the hub: after a reload and a direct visit both papers are on the agenda and in the export',
        await page.locator('article.entry li[data-paper-id="paper-1401"]').isVisible() && await page.locator('article.entry li[data-paper-id="paper-1415"]').isVisible() && await row(P).isVisible() && await row(Q).isVisible() && await page.locator('.export-list li').count() === rows &&
        ['paper-1401', 'paper-1415'].every(paper => stars.includes(paper)));
    }, {calendar: true});

    await sequence('x1', 'A phone-sized screen', async t => {
      await t.visit('/program?day=2026-03-10&open=ps-2');
      check('On a phone-sized screen the schedule has no sideways scroll', await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      await t.shot('narrow', 'Open the schedule at 390 px', 'One column with nothing cut off', `page width ${await t.page.evaluate(() => document.documentElement.scrollWidth)} px`, {full: true});
    }, {viewport: {width: 390, height: 844}});

    await sequence('x2', 'A policy that allows reading only', async t => {
      const {page} = t;
      await t.visit('/author?paper=paper-1417');
      check('Under a read-only policy the author controls are disabled with the reason and the reads still work',
        await page.locator('button[data-action="presenter"]').isDisabled() && await page.locator('tr[data-kind="eposter"] button[data-action="upload"]').isDisabled() &&
        (await page.locator('[data-section="files"]').innerText()).includes('The current policy does not allow uploads.') && await page.locator('a.paper-pick').count() === 3);
      await t.shot('read-only-author', 'Open Author tasks under the scenario profile', 'The page reads everything; each write control is disabled and says the policy does not allow it', `upload disabled: ${await page.locator('tr[data-kind="eposter"] button[data-action="upload"]').isDisabled()}`, {focus: '[data-section="files"]'});
      await t.visit('/program?day=2026-03-10&open=ps-2');
      check('Stars are disabled under a read-only policy', await page.locator('button[data-star="paper:paper-1410"]').isDisabled());
      check('Nothing was written in the read-only run', JSON.stringify(await t.data()) === JSON.stringify(require('../fixtures/minimal.json')));
    }, {profile: 'scenario'});

    current = {id: 'all', title: 'Every sequence', checks: []};
    report.sequences.push(current);
    const real = errors.filter(e => !/Failed to load resource|net::ERR_FAILED/.test(e));
    check('No script error and no failed request, other than the one answer dropped on purpose', real.length === 0 && failed.length === 0 && errors.length === 1);
    report.passed = true;
  } catch (e) {
    report.error = e.stack || String(e);
    process.exitCode = 1;
  } finally {
    report.console_errors = errors; report.failed_requests = failed; report.checks = total;
    report.checked_at = new Date().toISOString();
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify({passed: report.passed, checks: total, screenshots: report.sequences.reduce((n, s) => n + (s.steps || []).length, 0), failed_in: report.passed ? undefined : current && current.id, error: report.error, report: path.join(out, 'report.json')}, null, 2));
    await browser?.close();
    for (const close of closers.reverse()) await close().catch(() => {});
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
})();
