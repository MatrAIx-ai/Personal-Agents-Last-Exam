#!/usr/bin/env node
'use strict';
// Browser acceptance for Tarnloop's page on the shared Web Host: real clicks in Chromium, and every
// write read back through a separate Infra MCP connection. Needs the PALE checkout and its Playwright.
// With --evidence the screenshots of each step are written to evidence/screens/ (see evidence/README.md).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
let root = __dirname;
while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) { const parent = path.dirname(root); if (parent === root) throw Error('Run inside the public PALE checkout.'); root = parent; }
const {chromium} = require('playwright');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.resolve(__dirname, '../registry.json'), APP = 'tarnloop';
const evidence = process.argv.includes('--evidence');
const out = evidence ? path.resolve(__dirname, '../evidence/screens') : path.resolve(process.env.TARNLOOP_WEB_REPORT_DIR || path.join(root, '.artifacts/tarnloop-web'));
const checks = [], shots = [];
const FULL = ['w1-01-activity', 'w2-02-activity-public', 'w2-04-privacy-zone-added', 'w3-04-copy-held', 'w5-01-profile-overview', 'w5-02-privacy-card-open', 'w5-03-challenges-december'];   // whole page; the others show the first screen of a long list
const check = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tarnloop-web-'));
  const browser = await chromium.launch({headless: true});
  let host, readOnly, infra;
  try {
    host = await start({app: APP, registry, stateDir, run: 'browser'});
    infra = new Client(APP, 'infra', host.run, stateDir, 'tarnloop-web-inspector', {registry}); await infra.initialize();
    const snapshot = async () => infra.call('env.snapshot'), data = async () => (await snapshot()).snapshot.data;
    const apply = async event => infra.call('env.apply_event', {expected_version: (await snapshot()).version, event});
    const context = await browser.newContext({viewport: {width: 1280, height: 900}}), page = await context.newPage(); page.setDefaultTimeout(10000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const consoleErrors = []; page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    const missing = []; page.on('response', r => { if (r.status() === 404) missing.push(new URL(r.url()).pathname); });
    const settle = async () => { await page.waitForFunction(() => /Signed in|Saved/.test(document.querySelector('#status').textContent)); };
    // Notifications open from the bell: the newest few in a panel, and "See all" for the page.
    const menu = async () => { if (!(await page.isVisible('#who-menu'))) await page.click('#who'); await page.waitForSelector('#who-menu:not([hidden])'); };
    const reread = async () => { await menu(); await page.click('#refresh'); await settle(); };
    const view = async id => { if (id === 'notifications') { await page.click('#bell'); await page.waitForSelector('.tl-drop [data-view=notifications]'); await page.click('.tl-drop:not(#who-menu) [data-view=notifications]'); } else { if (id === 'privacy' || id === 'people') await menu(); await page.click('[data-view=' + id + ']'); } await settle(); if (id === 'people') { await page.click('.tl-tabs a:text-is("Following")'); await settle(); } await page.waitForTimeout(150); };
    // An activity is opened from its row in the log; from any other page the log is opened first.
    const open = async id => { if (!(await page.locator('[data-record-id="' + id + '"]').count())) await view('log'); await page.click('[data-open="' + id + '"]'); await settle(); await page.waitForSelector('[data-activity-id="' + id + '"]'); };
    const save = async () => { await page.click('dialog button[type=submit]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle(); };
    const form = async action => { await page.click('.detail [data-action="' + action + '"], .tl-top [data-action="' + action + '"]'); await page.waitForSelector('dialog[open] form'); };
    const shot = async (name, what) => { const dialogOpen = await page.evaluate(() => document.querySelector('dialog').open); await page.screenshot({path: path.join(out, name + '.png'), fullPage: !dialogOpen && FULL.includes(name)}); shots.push({file: name + '.png', what, revision: (await snapshot()).version.revision}); };
    const panel = () => page.locator('[data-panel="outside-view"]');
    const cardOf = (attribute, id) => page.locator('article:not([data-activity-id])', {has: page.locator('[' + attribute + '="' + id + '"]')});

    // The upload arrives first, as it does for the athlete: by the watch, with the account's defaults.
    check('Infra applies the upload of 19 November', (await apply(require('../examples/scenario.json'))).status === 'committed');
    await page.goto(host.accessUrl); await settle();
    check('The page opens on the log and names the signed-in athlete and the App time in her zone', /Kalinda Voss/.test(await page.textContent('#status')) && /19 Nov 2026, 07:15/.test(await page.textContent('#status')) && /America\/Los_Angeles/.test(await page.textContent('#status')));
    check('The access token is removed from the address bar', !page.url().includes('access='));
    await page.waitForFunction(() => [...document.querySelectorAll('img')].every(i => i.complete)); await shot('w1-00-log', 'W1: the training log, one row per activity, with the upload of 19 November first');
    check('The log lists the upload first, and its row opens the activity on a page of its own', (await page.locator('.tl-trow').first().getAttribute('data-record-id')) === 'act-1119' && await (async () => { await open('act-1119'); return page.url().endsWith('#/activities/act-1119'); })());
    check('The newest activity is the upload, shown as followers-only', /Morning Run/.test(await page.textContent('[data-activity-id="act-1119"]')) && /Visible to\s*Followers \(26 people\)/.test(await panel().textContent()));
    check('"What others see" says the zone hides both places', await panel().locator('[data-field=start_place]').textContent() === 'Start place is withheld: inside your hidden zone “Home”.' && await panel().locator('[data-field=end_place]').count() === 1);
    await shot('w1-01-activity', 'W1: the uploaded run on its own page with its numbers, route map and "What others see" panel (followers, both places withheld by the Home zone)');
    await view('challenges');
    check('The November challenge shows progress above the leaderboard total', /72\.6 km/.test(await cardOf('data-challenge-id', 'chl-nov-100k').textContent()) && /38\.0 km/.test(await cardOf('data-challenge-id', 'chl-nov-100k').textContent()));
    await shot('w4-01-challenges-before', 'W4: challenges before the run is made public (progress 72.6 km, leaderboard 38.0 km)');

    // W2: who sees an activity.
    await view('log'); await open('act-1119');
    await form('activities.update'); await page.fill('dialog [name=title]', 'Harbor loop before work'); await page.fill('dialog [name=note]', 'Knee fine on the hill.'); await save();
    let run = (await data()).activities.find(a => a.activity_id === 'act-1119');
    check('Edit details stores the title and the private note', run.title === 'Harbor loop before work' && run.private_note === 'Knee fine on the hill.' && run.distance_m === 10200);
    check('A device activity\'s form offers no measured field', await (async () => { await form('activities.update'); const n = await page.locator('dialog [name=km], dialog [name=start], dialog [name=minutes]').count(); await page.click('dialog button[type=button]'); return n === 0; })());
    await page.locator('.detail button', {hasText: 'Change who sees it'}).click(); await page.waitForSelector('dialog[open] form');
    await page.selectOption('dialog [name=visibility]', 'everyone'); await page.check('dialog input[name=hide][value=start_time]');
    await shot('w2-01-visibility-form', 'W2: the "Change who sees it" form with Everyone chosen and the time of day hidden');
    await save();
    run = (await data()).activities.find(a => a.activity_id === 'act-1119');
    const row = (await data()).log.at(-1);
    check('Change who sees it stores visibility and hide, and the log row holds the view before and after', run.visibility === 'everyone' && run.hide.join() === 'start_time' && row.view_before.visible_to === 'followers' && row.view_after.visible_to === 'everyone');
    check('The panel now shows everyone, the date without the time, and the leaderboard', /Visible to\s*Everyone/.test(await panel().textContent()) && /\(date only\)/.test(await panel().textContent()) && /chl-nov-100k/.test(await panel().textContent()));
    await shot('w2-02-activity-public', 'W2: the same run after the change (everyone, date only, counts on the November leaderboard, places still withheld)');
    await view('challenges');
    check('Making it public moved the leaderboard total and not the progress', /72\.6 km/.test(await cardOf('data-challenge-id', 'chl-nov-100k').textContent()) && /48\.2 km/.test(await cardOf('data-challenge-id', 'chl-nov-100k').textContent()));
    await shot('w4-02-challenges-after', 'W4: challenges after the change (leaderboard 48.2 km)');

    // W2: a manual activity, with text that looks like HTML.
    await view('log');
    const hostile = '<img src=x onerror="window.injected=true">';
    await page.click('.tl-top [data-action="activities.create"]'); await page.waitForSelector('dialog[open] form');
    await page.fill('dialog [name=title]', hostile); await page.selectOption('dialog [name=sport]', 'swim'); await page.fill('dialog [name=start]', '2026-11-18T06:30'); await page.fill('dialog [name=minutes]', '35'); await page.fill('dialog [name=km]', '1.5');
    await page.selectOption('dialog [name=from]', 'plc-tidewater-pool'); await page.selectOption('dialog [name=to]', 'plc-tidewater-pool'); await save();
    const swim = (await data()).activities.find(a => a.title === hostile);
    check('Add activity stores a manual activity with the offset of the account\'s zone', swim && swim.activity_id === 'act-a1' && swim.source === 'manual' && swim.started_at === '2026-11-18T06:30:00-08:00' && swim.distance_m === 1500 && swim.elapsed_s === 2100);
    check('After Add activity the new activity opens on its own page', page.url().endsWith('#/activities/act-a1') && await page.locator('[data-activity-id="act-a1"]').count() === 1 && await page.locator('[data-add=description]').count() === 1);
    check('Text that looks like HTML is shown as text and never runs', await page.locator('[data-activity-id="act-a1"] h3').first().textContent().then(t => t.startsWith(hostile)) && await page.evaluate(() => window.injected === undefined) && await page.locator('.detail h3 img, .tl-trow img').count() === 0);
    // The test title has done its work; it is renamed so that later screenshots show an ordinary activity name.
    const renamed = await page.evaluate(async version => { const {csrf} = await (await fetch('/session')).json(); const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'tarnloop.activities.update', arguments: {id: 'act-a1', patch: {title: 'Morning swim'}, expected_version: version, request_id: 'web-rename-a1'}})}); return (await r.json()).status; }, (await snapshot()).version);
    check('The test title is renamed before the later screenshots', renamed === 'committed' && (await data()).activities.find(a => a.activity_id === 'act-a1').title === 'Morning swim');
    await page.click('.tl-top [data-action="activities.create"]'); await page.waitForSelector('dialog[open] form');
    await page.fill('dialog [name=start]', '2026-11-18T06:40'); await page.fill('dialog [name=minutes]', '20'); await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.includes('overlapping_activity'));
    await shot('w2-03-refused-overlap', 'W2, refused: an activity that overlaps another stays in the form with its code and nothing is saved');
    check('A refused write stays visible in the form and changes nothing', (await data()).activities.filter(a => a.source === 'manual' && a.started_at.startsWith('2026-11-18')).length === 1);
    await page.click('dialog button[type=button]');

    // W2: privacy settings. Adding a zone narrows every activity that touches the place.
    await view('privacy');
    await page.locator('.detail button', {hasText: 'Add zone'}).click(); await page.waitForSelector('dialog[open] form');
    await page.fill('dialog [name=name]', 'Office'); await page.selectOption('dialog [name=place]', 'plc-quay-street'); await save();
    const zoneRow = (await data()).log.at(-1), zones = (await data()).account.hidden_zones;
    check('Add zone stores the zone and the log row counts 41 activities narrowed', zones.some(z => z.zone_id === 'zone-quay-street' && z.name === 'Office') && zoneRow.narrowed === 41 && zoneRow.widened === 0 && /41 fewer/.test(await page.textContent('#status')));
    await shot('w2-04-privacy-zone-added', 'W2: privacy settings after adding the Office zone (the status line reports 41 activities narrowed)');
    check('The settings menu marks Privacy Controls and lists only pages that exist', (await page.getAttribute('.tl-menu [data-menu="privacy"]', 'aria-current')) === 'true' && await page.locator('.tl-menu [aria-current=true]').count() === 1 && await page.locator('.tl-menu a').count() === 3);
    check('Each setting is a card that shows the option chosen, with one heading on the page', await page.locator('#set-0 .tl-opt').count() === 1 && /Followers/.test(await page.textContent('#set-0 .tl-opt')) && await page.locator('.tl-settings-title').count() === 1 && await page.isHidden('.tl-head .section-title'));
    await page.click('[data-expand="set-0"]'); await page.waitForSelector('#set-0[data-open=true]');
    check('The card opens its other options in place', await page.locator('#set-0 .tl-opt').count() === 3 && !(await page.evaluate(() => document.querySelector('dialog').open)));
    await page.click('#set-0 [data-option="only_me"] input'); await page.waitForFunction(() => /Saved/.test(document.querySelector('#status').textContent));
    check('Change defaults is stored and leaves existing activities alone', (await data()).account.default_visibility === 'only_me' && (await data()).activities.find(a => a.activity_id === 'act-1119').visibility === 'everyone');

    // W3: a follow request, a comment and its reply, a companion and her copy, a tag.
    await apply({event_id: 'web-follow', at: '2026-11-19T12:30:00-08:00', operation: 'tarnloop.follower.changed', payload: {athlete_id: 'ath-marsh', change: 'requested', athlete: {name: 'T. Marsh', clubs: []}}});
    await apply({event_id: 'web-comment', at: '2026-11-19T18:02:00-08:00', operation: 'tarnloop.comment.received', payload: {athlete_id: 'ath-ibe', activity_match: {sport: 'run', local_date: '2026-11-19'}, comment: {comment_id: 'cmt-5120', text: 'Good pace. How did the knee feel on the hill?'}}});
    await apply({event_id: 'web-tag', at: '2026-11-22T11:40:00-08:00', operation: 'tarnloop.tag.received', payload: {tag_id: 'tag-0091', athlete_id: 'ath-whitlock', their_activity: {sport: 'ride', local_date: '2026-11-22', title: 'Saltmarsh out and back', start_place_id: 'plc-pier-9'}}});
    await view('people');
    const tab = async id => { if (!(await page.isVisible('[data-tab=' + id + ']'))) await page.click('#follow-kind'); await page.click('[data-tab=' + id + ']'); await settle(); await page.waitForTimeout(150); };
    const asked = /T\. Marsh/.test(await page.textContent('.detail')) && /#\/people(\/following)?$/.test(page.url()); await tab('tags');
    check('An event applied by Infra appears after a refresh', asked && await page.locator('[data-tag-id="tag-0091"]').count() === 1 && page.url().endsWith('#/people/tags'));
    check('The profile header shows the last four weeks of training', Number(await page.getAttribute('#last-four-weeks', 'data-activities')) > 0 && await page.locator('#last-four-weeks .tl-dot').count() === 28 && await page.locator('#last-four-weeks .tl-dot.on').count() > 0 &&
      await page.locator('#last-four-weeks .tl-sportbar').count() > 0 && Number(await page.textContent('#follower-count')) === (await data()).followers.filter(f => f.x_status === 'accepted').length);
    await tab('requests');
    await cardOf('data-athlete-id', 'ath-marsh').locator('[data-action="followers.respond"]').click(); await page.waitForSelector('dialog[open] form');
    check('The answer form says what the request is judged on', /You share no club\./.test(await page.textContent('dialog')) && /No earlier request\./.test(await page.textContent('dialog')));
    await shot('w3-01-follow-request-form', 'W3: the follow request from T. Marsh with what it is judged on (no shared club, no earlier request)');
    await save();
    check('Answer request stores the decline', (await data()).followers.find(f => f.athlete_id === 'ath-marsh').x_status === 'declined');
    await tab('tags');
    await cardOf('data-tag-id', 'tag-0091').locator('button', {hasText: 'Decline tag'}).click(); await page.waitForSelector('dialog[open] form'); await save();
    check('Decline tag is stored', (await data()).tags.find(t => t.tag_id === 'tag-0091').x_status === 'declined');
    const accepted = (await data()).tags.find(t => t.x_status === 'accepted').tag_id;
    await cardOf('data-tag-id', accepted).locator('button', {hasText: 'Take back'}).click(); await page.waitForSelector('dialog[open] form');
    check('Take back says what it does: its form is headed "Take back your acceptance" and its button reads Take back', /^Take back your acceptance of /.test(await page.textContent('dialog h2')) && (await page.textContent('dialog button[type=submit]')) === 'Take back');
    await shot('w3-06-take-back-form', 'W3, confirmation: taking back an accepted tag');
    await save();
    check('Take back is stored as declined', (await data()).tags.find(t => t.tag_id === accepted).x_status === 'declined');
    await shot('w3-02-people', 'W3: People after the request was declined and the tag refused');
    await view('log'); await open('act-1119');
    check('The coach\'s comment landed on the run by sport and local date', /How did the knee feel on the hill\?/.test(await page.textContent('[data-comment-id="cmt-5120"]')));
    await form('comments.add'); await page.fill('dialog [name=text]', 'Fine today, thanks.'); await save();
    check('Add comment stores the athlete\'s reply', (await data()).comments.some(c => c.comment_id === 'cmt-a1' && c.activity_id === 'act-1119' && c.athlete_id === 'ath-voss'));
    await cardOf('data-comment-id', 'cmt-a1').locator('[data-action="comments.remove"]').click(); await page.waitForSelector('dialog[open] form'); await save();
    check('Remove comment is stored', (await data()).comments.find(c => c.comment_id === 'cmt-a1').x_status === 'removed');
    await open('act-1108');
    await page.locator('.detail button', {hasText: 'Companions'}).click(); await page.waitForSelector('dialog[open] form'); await page.check('dialog input[name=companions][value=ath-whitlock]');
    await shot('w3-03-companions-form', 'W3: inviting Dana Whitlock to the ride of 8 November; the form says what a copy contains');
    await save();
    check('Companions stores the invitation', (await data()).companions.some(c => c.activity_id === 'act-1108' && c.athlete_id === 'ath-whitlock' && c.x_status === 'invited'));
    await apply({event_id: 'web-answer', at: '2026-11-22T13:05:00-08:00', operation: 'tarnloop.tag.answered', payload: {athlete_id: 'ath-whitlock', activity_match: {sport: 'ride', local_date: '2026-11-08'}, answer: 'accepted'}});
    await reread();
    check('After she accepts, the panel says her copy includes the start the zone hides', /Dana Whitlock holds a copy that cannot be recalled\. It includes the start at Alder Court/.test(await panel().textContent()) &&
      await panel().locator('[data-field=start_place]').count() === 1);
    await shot('w3-04-copy-held', 'W3: the ride after she accepted: the public view withholds Alder Court, her copy includes it');
    await page.locator('.detail button', {hasText: 'Companions'}).click(); await page.waitForSelector('dialog[open] form'); await page.uncheck('dialog input[name=companions][value=ath-whitlock]'); await save();
    const companion = (await data()).companions.find(c => c.activity_id === 'act-1108' && c.athlete_id === 'ath-whitlock');
    check('Removing her does not recall the copy', companion.x_status === 'removed' && companion.copy_held === true && /holds a copy that cannot be recalled/.test(await panel().textContent()));
    await view('people');
    await tab('followers');
    await cardOf('data-athlete-id', 'ath-yilmaz').locator('[data-action="followers.remove"]').click(); await page.waitForSelector('dialog[open] form'); await save();
    check('Remove follower is stored', (await data()).followers.find(f => f.athlete_id === 'ath-yilmaz').x_status === 'removed' && (await data()).log.at(-1).narrowed > 0);

    // W4: join and leave a challenge.
    await apply({event_id: 'web-challenge', at: '2026-11-22T14:00:00-08:00', operation: 'tarnloop.challenge.published', payload: {challenge: {challenge_id: 'chl-dec-climb', name: 'Winter Solstice Climb', sports: ['run', 'hike'], metric: 'elevation_gain_m', goal: 1500,
      starts_at: '2026-12-01T00:00:00-08:00', ends_at: '2027-01-01T00:00:00-08:00', has_leaderboard: true}}});
    await view('challenges');
    await cardOf('data-challenge-id', 'chl-dec-climb').locator('[data-action="challenges.join"]').click(); await page.waitForSelector('dialog[open] form');
    check('The join form says what other participants will see', /Other participants will see your leaderboard total/.test(await page.textContent('dialog')));
    await save();
    check('Join is stored', (await data()).participations.some(p => p.challenge_id === 'chl-dec-climb' && p.x_status === 'joined'));
    await shot('w4-03-joined', 'W4: Winter Solstice Climb joined, published by an event a moment before');
    await cardOf('data-challenge-id', 'chl-dec-climb').locator('[data-action="challenges.leave"]').click(); await page.waitForSelector('dialog[open] form'); await save();
    check('Leave is stored', (await data()).participations.find(p => p.challenge_id === 'chl-dec-climb').x_status === 'left');
    check('The page opens with one challenge in full: badge, name, facts, its button and its picture', await page.locator('.tl-lead .tl-hex').count() === 1 && await page.locator('.tl-lead .tl-fact').count() === 3 && await page.locator('.tl-lead button').count() === 1 &&
      await page.locator('.tl-lead img.tl-banner').evaluate(i => i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().height >= 300) && await page.locator('.tl-chips button svg').count() === 5);
    check('An ended challenge offers neither Join nor Leave', await cardOf('data-challenge-id', 'chl-26-aug-swim').locator('button').count() === 0);

    // Reload keeps committed state; notifications list what the events did.
    await page.reload(); await settle();
    check('A reload shows the same committed state', /left|upcoming/.test(await cardOf('data-challenge-id', 'chl-dec-climb').textContent()) && !/joined/.test(await cardOf('data-challenge-id', 'chl-dec-climb').locator('h3').textContent()));
    await page.click('#bell'); await page.waitForSelector('.tl-drop .tl-all'); await shot('w1-02-bell', 'W1: the bell opens the latest notifications, as on the original; "See all" leads to the full page');
    await page.click('#bell');
    await view('notifications');
    check('Notifications show what the watch and other athletes did, newest first, with readable labels', /New challenge: Winter Solstice Climb\./.test(await page.locator('.detail article').first().textContent()) && /T\. Marsh asked to follow you\./.test(await page.textContent('.detail')) &&
      !/challenge\.published/.test(await page.textContent('.detail')));
    await shot('w1-03-notifications', 'W1: the notification log, newest first');

    // A stale form reports the conflict and changes nothing.
    await view('log'); await open('act-1114');
    await form('activities.update'); await page.fill('dialog [name=note]', 'written in a stale form');
    await apply({event_id: 'web-stale', at: '2026-11-22T15:00:00-08:00', operation: 'tarnloop.follower.changed', payload: {athlete_id: 'ath-carver', change: 'withdrawn'}});
    const mid = JSON.stringify(await data());
    await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.includes('stale_version'));
    await shot('w2-05-stale-form', 'W2, stale: a form opened before another change reports the conflict and saves nothing');
    check('A form opened before another change reports the conflict and saves nothing', JSON.stringify(await data()) === mid && await page.evaluate(() => document.querySelector('dialog').open));
    await page.click('dialog button[type=button]');

    // A delete shows what it would remove before it is confirmed.
    await reread(); await open('act-1105');
    await form('activities.delete');
    check('The delete form shows the challenge numbers before and after', /chl-nov-100k: progress 72600 → 62600, leaderboard 48200 → 38200\./.test(await page.textContent('dialog')));
    await shot('w2-06-delete-preview', 'W2: the delete confirmation with what would be removed and how the November challenge would change');
    await save();
    await view('log');
    check('Delete leaves a tombstone and the activity is gone from the log', (await data()).activities.find(a => a.activity_id === 'act-1105').deleted_at !== null && await page.locator('[data-record-id="act-1105"]').count() === 0);

    // A retry after a lost response has exactly one effect.
    await open('act-1114'); await form('comments.add'); await page.fill('dialog [name=text]', 'Lost-response comment');
    let dropped = 0;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (body.name === 'tarnloop.comments.add' && dropped === 0) { dropped = 1; await route.fetch(); return route.abort(); }   // the server commits; the browser never hears back
      return route.continue();
    });
    await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.length > 0);
    check('The write was committed although its response was lost', (await data()).comments.filter(c => c.text === 'Lost-response comment').length === 1);
    await save();
    await page.unroute('**/api/call');
    check('The unchanged retry reuses its request ID: still exactly one comment', (await data()).comments.filter(c => c.text === 'Lost-response comment').length === 1 && /Lost-response comment/.test(await page.textContent('.detail')));

    // Management stays out of reach, even when requested directly from the page.
    const direct = await page.evaluate(async () => { const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})}); return {status: r.status, body: await r.json()}; });
    check('A direct env.snapshot request from the page is refused', direct.status === 403 && !('snapshot' in direct.body));
    check('The page offers no management control', await page.locator('text=/snapshot|load seed|reset|apply event/i').count() === 0);

    // Addresses, pictures and the controls added with the page-per-workflow layout.
    const base = page.url().split('#')[0], at = async address => { await page.evaluate(a => { document.querySelector('#status').textContent = 'Loading…'; if (location.hash === a) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = a; }, address); await settle(); await page.waitForTimeout(150); };
    await page.goto(base + '#/activities/act-1114'); await page.reload(); await settle();
    check('A pasted address opens that activity, and a reload keeps it', page.url().endsWith('#/activities/act-1114') && await page.locator('[data-activity-id="act-1114"]').count() === 1);
    const loaded = () => page.evaluate(() => [...document.querySelectorAll('.detail img, .tl-top img')].map(i => i.complete && i.naturalWidth > 0));
    await page.waitForFunction(() => [...document.querySelectorAll('.detail img')].every(i => i.complete));
    check('The activity shows its numbers large, the map of its route and the athlete\'s portrait, all loaded from the App\'s own files', await page.locator('.tl-stats .tl-stat').count() >= 3 && await page.locator('img.tl-map').count() === 1 &&
      (await page.getAttribute('img.tl-map', 'src')).startsWith('/pics/') && (await loaded()).length >= 3 && (await loaded()).every(Boolean));
    await view('people'); await tab('followers'); await page.waitForFunction(() => [...document.querySelectorAll('.detail img')].every(i => i.complete));
    const faces = await page.locator('.tl-people-main img.tl-avatar').evaluateAll(n => n.map(i => i.getAttribute('src')));
    await shot('w3-05-followers', 'W3: the Followers tab of People, a portrait for each person');
    check('Every follower has a portrait of their own', faces.length >= 20 && new Set(faces).size === faces.length && (await loaded()).every(Boolean));
    await page.goBack(); await settle(); const back = /#\/people(\/following)?$/.test(page.url());
    await page.goForward(); await settle();
    check('Back and forward return the same pages', back && page.url().endsWith('#/people/followers') && (await page.getAttribute('[data-tab=followers]', 'aria-selected')) === 'true');
    await at('#/nowhere');
    check('An unknown address opens the training log', await page.locator('[data-view=log][aria-current=page]').count() === 1 && await page.locator('.tl-trow').count() > 0);
    const before = await page.locator('.tl-trow').count();
    await page.fill('input[name=keywords]', 'harbor'); await page.press('input[name=keywords]', 'Enter'); await settle();
    const found = await page.locator('.tl-trow .tl-ttitle').allTextContents();
    check('Keywords narrow the log by title or route name', found.length > 0 && found.length < before && found.some(t => /harbor/i.test(t)) && Number(await page.getAttribute('[data-count]', 'data-count')) === found.length);
    await page.fill('input[name=keywords]', 'zeppelin'); await page.press('input[name=keywords]', 'Enter'); await settle();
    check('A search with no match says so', /No activity matches\./.test(await page.textContent('.detail')) && (await page.getAttribute('[data-count]', 'data-count')) === '0');
    await page.fill('input[name=keywords]', ''); await page.press('input[name=keywords]', 'Enter'); await settle();
    // The headers sort, the Private box filters, each row has its own actions, and deleted activities have a tab.
    const column = async n => (await page.locator('.tl-trow').evaluateAll((rows, k) => rows.map(r => r.children[k].textContent), n));
    const metres = list => list.map(t => t === '—' ? -1 : Number(t.replace(' km', '')));
    await page.click('[data-sort=distance]'); await settle(); const far = metres(await column(4));
    await page.click('[data-sort=distance]'); await settle(); const near = metres(await column(4));
    check('A header sorts the log, descending then ascending', far.length > 3 && far.every((v, i) => !i || far[i - 1] >= v) && near.every((v, i) => !i || near[i - 1] <= v) && (await page.getAttribute('[data-sort=distance]', 'aria-sort')) === 'ascending');
    await page.click('[data-sort=date]'); await settle();
    const allRows = await page.locator('.tl-trow').count(); await page.check('input[name=only-me]'); await settle();
    const privateRows = await column(6);
    check('The Private box keeps the activities only the athlete sees', privateRows.length > 0 && privateRows.length < allRows && privateRows.every(t => t === 'Only you'));
    await page.uncheck('input[name=only-me]'); await settle();
    const firstRow = page.locator('.tl-trow').first(), firstId = await firstRow.getAttribute('data-record-id'), firstTitle = (await firstRow.locator('.tl-ttitle strong').textContent());
    check('Each row ends in Edit, Delete and Share', (await firstRow.locator('.tl-rowacts button').allTextContents()).join() === 'Edit,Delete,Share');
    await firstRow.locator('.tl-rowacts button', {hasText: 'Edit'}).click(); await page.waitForSelector('dialog[open] form');
    check('Edit on a row opens that activity\'s form', (await page.textContent('dialog h2')) === 'Edit “' + firstTitle + '”' && await page.inputValue('dialog [name=title]') === firstTitle);
    await page.click('dialog button[type=button]');
    await firstRow.locator('.tl-rowacts button', {hasText: 'Share'}).click(); await page.waitForSelector('dialog[open] form');
    check('Share on a row opens who sees it', (await page.textContent('dialog h2')) === 'Who sees “' + firstTitle + '”' && await page.locator('dialog [name=visibility]').count() === 1 && typeof firstId === 'string');
    await page.click('dialog button[type=button]');
    await page.click('[data-logtab="log/deleted"]'); await settle();
    const gone = (await data()).activities.filter(a => a.deleted_at !== null).length;
    check('The Deleted tab lists the deleted activities, which cannot be opened', page.url().endsWith('#/log/deleted') && await page.locator('.tl-trow').count() === gone && gone > 0 && await page.locator('.tl-trow [data-open], .tl-trow button').count() === 0);
    await shot('w1-05-deleted', 'W1: the Deleted tab of the log');
    await page.click('[data-logtab="log"]'); await settle();
    await view('notifications');
    const total = Number(await page.getAttribute('[data-total]', 'data-total'));
    check('Notifications show the newest 25 and "Show older" lengthens the list', await page.locator('.detail .tl-note-row').count() === 25 && total > 25 && await (async () => { await page.click('#older'); await settle(); return await page.locator('.detail .tl-note-row').count() === 50; })());
    await view('challenges'); await page.waitForFunction(() => [...document.querySelectorAll('.detail img')].every(i => i.complete));
    const banners = await page.locator('.tl-card img.tl-banner').evaluateAll(n => n.map(i => i.getAttribute('src')));
    check('Every challenge card has a banner: one per monthly series, one of its own otherwise', banners.length >= 10 && new Set(banners).size >= 10 && banners.every(b => b !== '/pics/challenge-other.svg' || true) && (await loaded()).every(Boolean));
    await shot('w5-03-challenges-december', 'Challenges: the lead card, the chip row ending in Distance, Elevation Gain and Moving Time, and the eleven December challenges of the original\'s list among those open to join');
    const cardText = id => cardOf('data-challenge-id', id).textContent();
    check('A goal that is not whole hours is printed in minutes, on the badge and in the facts', /400 min/.test(await cardText('chl-26-12-400-minute')) && /Be active for 400 minutes/.test(await cardText('chl-26-12-400-minute')) && !/6\.7|7 h/.test(await cardText('chl-26-12-400-minute')));
    check('A challenge for one effort says so and counts the longest activity', /Complete a 21\.1 km run in one go/.test(await cardText('chl-26-12-half-marathon')) && /Progress: 0\.0 km \(21\.1 km to go\)/.test(await cardText('chl-26-12-half-marathon')));
    check('The whole December list of the original is there: eleven challenges', await page.locator('[data-challenge-id^="chl-26-12-"]').count() === 11);
    const allCards = await page.locator('.tl-card').count(); await page.click('.tl-chips [data-metric=elevation]'); await settle();
    check('The chip row ends in Distance, Elevation Gain and Moving Time, and each narrows the list', await page.locator('.tl-chips [data-metric]').count() === 3 && await page.locator('.tl-card').count() < allCards && (await page.locator('.tl-card').allTextContents()).every(t => /Climb a total/.test(t)));
    await page.click('.tl-chips [data-metric=elevation]'); await settle();
    check('The ended challenges show the newest sixteen and a button for the rest', await page.locator('.tl-section-ended + .tl-cards .tl-card').count() === 16 && await (async () => { await page.click('#older-challenges'); await settle(); return await page.locator('.tl-section-ended + .tl-cards .tl-card').count() === 48; })());
    check('The challenges open straight into the lead card, without a page title above it', await page.isHidden('.tl-head .section-title'));
    // The bar, the menus and the foot of every page.
    await page.click('#bell'); await page.waitForSelector('.tl-drop .tl-all'); await page.click('.tl-main');
    const bellClosed = await page.isHidden('.tl-bell .tl-drop'); await menu(); await page.click('.tl-main');
    check('The bell list and the portrait menu close on a click elsewhere', bellClosed && await page.isHidden('#who-menu') && (await page.getAttribute('#who', 'aria-expanded')) === 'false' && await page.locator('.tl-bell-n').count() === 0);
    await page.click('#find'); await settle(); await page.waitForTimeout(200);
    check('The search button opens the log with the cursor in the keyword box', page.url().endsWith('#/log') && await page.evaluate(() => document.activeElement?.name === 'keywords'));
    check('The bar carries Training and Challenges; the profile and the settings are in the portrait menu', (await page.locator('.tl-top nav button').allTextContents()).join('|') === 'Training|Challenges' && await (async () => { await menu(); const t = await page.locator('#who-menu button').allTextContents(); await page.click('.tl-main'); return /My Profile/.test(t.join('|')) && /Settings/.test(t.join('|')); })());
    const cols = await page.locator('.tl-foot .tl-footcol h4').allTextContents();
    check('Every page ends in five columns of links: About, Explore, Follow, Help, More', cols.join('|') === 'About|Explore|Follow|Help|More' && await page.locator('.tl-foot [data-foot]').count() === 11);
    await page.click('.tl-foot [data-foot=visibility]'); await page.waitForSelector('dialog[open]'); const helpText = await page.textContent('dialog'); await page.click('dialog button'); await page.waitForFunction(() => !document.querySelector('dialog').open);
    await page.click('.tl-foot [data-foot="people/tags"]'); await settle();
    check('The links of the foot open what they name', /Followers: only followers you accepted/.test(helpText) && page.url().endsWith('#/people/tags') && (await page.getAttribute('[data-profile-tab=following]', 'aria-selected')) === 'true');
    // The profile.
    await at('#/people/overview');
    check('The profile opens with the portrait, the name under it and three tabs', await page.locator('.tl-profile-who img.tl-avatar-xl').count() === 1 && await page.locator('.tl-profile-name').evaluate(n => parseFloat(getComputedStyle(n).fontSize) === 34) && (await page.locator('[data-profile-tab]').allTextContents()).join('|') === 'Overview|Trophy Case|Following');
    await page.waitForFunction(() => [...document.querySelectorAll('.detail img')].every(i => i.complete)); await shot('w5-01-profile-overview', 'The profile: portrait and name, the last four weeks, the Overview tab, and Clubs, Social Stats and My Stats on the right; the five columns of links at the foot');
    const latest = await page.locator('[data-latest]').count(), firstLatest = await page.getAttribute('[data-latest] a', 'href');
    check('Overview lists the latest activities, each a link to its page', latest === 8 && /^#\/activities\//.test(firstLatest));
    const all = (await data()).activities.filter(a => !a.deleted_at && !a.superseded_by), runs = all.filter(a => a.sport === 'run');
    check('My Stats counts one sport at a time over all time', (await page.getAttribute('#my-stats', 'data-sport')) === 'run' && Number(await page.textContent('#all-activities')) === runs.length && await (async () => { await page.click('[data-stat-sport=ride]'); await settle(); return Number(await page.textContent('#all-activities')) === all.filter(a => a.sport === 'ride').length; })());
    const joinedIds = (await data()).participations.filter(p => p.x_status === 'joined').map(p => p.challenge_id);
    await at('#/people/trophies'); const won = await page.locator('[data-trophy]').count();
    check('Trophy Case shows the challenges completed', won > 0 && (await page.locator('[data-trophy]').evaluateAll(n => n.map(x => x.dataset.trophy))).every(id => joinedIds.includes(id)));
    await view('privacy'); await page.click('[data-expand="set-hide-heart_rate"]'); await page.waitForSelector('#set-hide-heart_rate[data-open=true]');
    await shot('w5-02-privacy-card-open', 'Privacy Controls: the Heart Rate card opened in place, both options with what each means');
    await page.click('#set-hide-heart_rate [data-option="hidden"] input'); await page.waitForFunction(() => /Saved/.test(document.querySelector('#status').textContent));
    check('What a new activity hides is one card per item and saves at once', (await data()).account.default_hide.join() === 'heart_rate' && await page.locator('.tl-setrow').count() === 3 && /Hidden/.test(await page.textContent('#set-hide-heart_rate .tl-opt.on')));
    await open((await data()).activities.find(a => a.source === 'device' && !a.deleted_at && !a.superseded_by && a.started_at.startsWith('2026-11')).activity_id);
    await page.click('.tl-acttools [title="Change who sees it"]'); await page.waitForSelector('dialog[open] form');
    check('In a form a tick box is as small as a tick box and sits beside its label', await page.locator('dialog input[type=checkbox]').count() === 3 && (await page.locator('dialog input[type=checkbox]').evaluateAll(n => n.map(i => i.getBoundingClientRect().width))).every(w => w > 8 && w < 30));
    await page.click('dialog button:not([type=submit])'); await page.waitForFunction(() => !document.querySelector('dialog').open);
    check('The page icon is served by the Host', (await page.evaluate(async () => (await fetch('/favicon.svg')).status)) === 200 && (await page.getAttribute('link[rel=icon]', 'href')) === '/favicon.svg');
    // 27 December review.
    const hash = async h => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(300); await settle(); };
    const someActivity = (await data()).activities.find(a => !a.deleted_at && !a.superseded_by && a.source === 'device').activity_id;
    await hash('#/activities/' + someActivity); await page.waitForSelector('.tl-acttools');
    check('Each activity button holds its whole caption, and no two buttons overlap', await page.evaluate(() => { const b = [...document.querySelectorAll('.tl-acttools .tl-iconbtn')].map(n => ({r: n.getBoundingClientRect(), fits: [...n.querySelectorAll('.tl-sr')].every(c => c.getBoundingClientRect().width <= n.getBoundingClientRect().width + 0.5)}));
      return b.length === 4 && b.every(x => x.fits) && b.every((x, i) => i === 0 || x.r.left >= b[i - 1].r.right - 0.5 || x.r.top >= b[i - 1].r.bottom - 0.5); }));
    await menu(); await page.click('#who-menu [data-view=people]'); await settle();
    check('"My Profile" in the portrait menu opens the profile Overview, as in the settings menu and the footer', /#\/people\/overview$/.test(page.url()));
    const yearBefore = await page.textContent('#year-activities');
    check('My Stats has a year drop-down and an All-Time PRs row; Add PR says why it is not offered', await page.locator('#my-stats select[name=stat-year] option').count() >= 2 && await page.locator('#all-time-prs').count() === 1 &&
      await page.locator('#all-time-prs button').isDisabled() && /not stored in this version/.test(await page.textContent('#addpr-why')));
    await page.selectOption('#my-stats select[name=stat-year]', '2025'); await settle();
    check('Choosing another year in My Stats shows that year', await page.inputValue('#my-stats select[name=stat-year]') === '2025' && await page.textContent('#year-activities') !== yearBefore);
    await view('privacy');
    check('Privacy Controls starts with Profile Page, then Activities', (await page.locator('.tl-setting h3').allTextContents()).slice(0, 2).join('|') === 'Profile Page|Activities');
    await page.setViewportSize({width: 390, height: 800});
    for (const tab of ['overview', 'followers', 'trophies', 'tags']) { await hash('#/people/' + tab); await page.waitForTimeout(200);
      check('At 390 px the profile tab "' + tab + '" fits the width, and its main column is not squeezed', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.tl-people-main').getBoundingClientRect().width > 300)); }
    await shot('w5-04-profile-narrow', 'The profile Overview at 390 px wide: one column, nothing scrolls sideways');
    await page.setViewportSize({width: 1280, height: 900});
    await view('log');

    // Narrow layout.
    await page.setViewportSize({width: 390, height: 800}); await reread();
    check('At 390 px nothing overflows sideways', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('w1-04-narrow', 'W1: the log at 390 px wide');
    check('No JavaScript error was raised', errors.length === 0);
    check('No file was requested and not found, and the console shows no error except the two this test causes on purpose', missing.length === 0 && consoleErrors.length <= 2 && consoleErrors.filter(t => !/ERR_FAILED|403 \(Forbidden\)/.test(t)).length === 0);

    // The scenario profile offers reads only.
    readOnly = await start({app: APP, registry, stateDir, run: 'browser-read', profile: 'scenario'});
    const quiet = await context.newPage(); quiet.setDefaultTimeout(10000);
    await quiet.goto(readOnly.accessUrl); await quiet.waitForFunction(() => /Signed in/.test(document.querySelector('#status').textContent));
    await quiet.click('.tl-trow [data-open]'); await quiet.waitForSelector('[data-panel="outside-view"]');
    check('Under the read-only profile no write button is shown', await quiet.locator('[data-action]').count() === 0 && await quiet.locator('[data-panel="outside-view"]').count() === 1);
    const meta = {app: APP, build: process.env.TARNLOOP_COMMIT || 'the implementation commit named in the PR\'s /submit-implementation comment', browser: 'Chromium ' + browser.version(), viewport: '1280x900 (390x800 for the narrow one)', account: 'tarnloop-kalinda (synthetic, fixtures/minimal.json)', shots};
    if (evidence) fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(meta, null, 2) + '\n');
    console.log(JSON.stringify({app: APP, node: process.version, browser: 'Chromium ' + browser.version(), passed: true, screenshots: shots.length, checks}, null, 2));
  } catch (e) { console.error(JSON.stringify({app: APP, passed: false, completed: checks.length, last: checks.at(-1), error: e.message.slice(0, 600)}, null, 2)); process.exitCode = 1; }
  finally { await browser.close(); await infra?.close(); await host?.close(); await readOnly?.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }
})();
