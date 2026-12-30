#!/usr/bin/env node
'use strict';
// Browser acceptance for Lanternbox's page on the shared Web Host: real clicks in Chromium, and every
// write read back through a separate Infra MCP connection. Needs the PALE checkout and its Playwright.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
let root = __dirname;
while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) { const parent = path.dirname(root); if (parent === root) throw Error('Run inside the public PALE checkout.'); root = parent; }
const {chromium} = require('playwright');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.resolve(__dirname, '../registry.json'), APP = 'lanternbox';
// With --evidence the screenshots of each workflow step are written to evidence/screens with an index.
const evidence = process.argv.includes('--evidence');
const out = evidence ? path.resolve(__dirname, '../evidence/screens') : path.resolve(process.env.LANTERNBOX_WEB_REPORT_DIR || path.join(root, '.artifacts/lanternbox-web'));
const shots = [];
const checks = [];
const check = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lanternbox-web-'));
  const browser = await chromium.launch({headless: true});
  let host, readOnly, infra;
  try {
    host = await start({app: APP, registry, stateDir, run: 'browser'});
    infra = new Client(APP, 'infra', host.run, stateDir, 'lanternbox-web-inspector', {registry}); await infra.initialize();
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const revision = async () => (await infra.call('env.snapshot')).version.revision;
    const context = await browser.newContext({viewport: {width: 1280, height: 900}}), page = await context.newPage(); page.setDefaultTimeout(8000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const consoleErrors = []; page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    const settle = async () => { await page.waitForFunction(() => / plan · |Saved/.test(document.querySelector('#status').textContent)); await page.waitForTimeout(150); };
    const view = async id => { await page.click('[data-view=' + id + ']'); await settle(); };
    const open = async id => { await page.click('[data-record-id="' + id + '"]'); await settle(); };
    const as = async id => { await page.selectOption('select[name=viewing-as]', id); await settle(); };
    const episode = id => page.locator('article', {has: page.locator('[data-playable-id="' + id + '"]')});
    const save = async () => { await page.click('dialog button[type=submit]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle(); };
    // A refusal is read in words: the form shows the sentence and never a code.
    const SAID = {invalid_position: 'position must be between', limit_reached: 'plan allows', invalid_ceiling: '7+', too_many_profiles: 'profiles and the', stale_version: 'changed after this page was read'};
    const refusal = async code => { await page.click('dialog button[type=submit]'); await page.waitForFunction(c => document.querySelector('dialog [role=alert]').textContent.includes(c), SAID[code]);
      assert.ok(!/[\[\]_]/.test(await page.textContent('dialog [role=alert]')), 'no code in the message'); };
    const closeForm = () => page.click('dialog button[type=button]');
    const row = async (profile, playable) => (await data()).progress.find(r => r.profile_id === profile && r.playable_id === playable);
    const shot = async (name, what, full = false) => { const dialogOpen = await page.evaluate(() => document.querySelector('dialog').open); if (full && !dialogOpen) await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({path: path.join(out, name + '.png'), fullPage: full && !dialogOpen}); shots.push({file: name + '.png', what, revision: await revision()}); };
    await page.goto(host.accessUrl); await settle();
    check('The page opens on the catalog as the account holder and names the account', /^Standard plan · Active · Nov 18, 2026, 12:00 PM Eastern Time$/.test(await page.textContent('#status')) && !/lanternbox-okoro/.test(await page.textContent('.lb-foot')) && await page.inputValue('select[name=viewing-as]') === 'prof-sana');
    check('The access token is removed from the address bar', !page.url().includes('access='));
    await shot('w1-01-catalog', 'W1: the catalog as the account holder, first title selected');
    await page.fill('input[name=query]', 'zeppelin'); await page.press('input[name=query]', 'Enter'); await settle();
    check('A search with no match says so', /No titles match\./.test(await page.textContent('.detail')) && await page.textContent('.collection-count') === '0');
    await shot('w1-02-empty-search', 'W1, empty: a search with no match');
    await page.fill('input[name=query]', ''); await page.press('input[name=query]', 'Enter'); await settle();

    // W1 and W2: one series seen as two profiles; marking, positions and lists with real controls.
    await open('ttl-private-snafu');
    check('As Sana, every released episode is watched: nothing is next', /nothing new to watch/.test(await page.textContent('.detail')));
    await shot('w1-03-series-as-sana', 'W1: a series as Sana, every released episode watched');
    await as('prof-dele');
    check('As Dele, the same series is next up at season 2, episode 4', /Season 2, episode 4 · A Lecture on Camouflage/.test(await page.textContent('.detail')) && /not started/.test(await episode('ep-snafu-s2e04').textContent()));
    await page.locator('.detail h2').first().scrollIntoViewIfNeeded();
    await shot('w1-04-series-as-dele', 'W1: the same series as Dele, next up at season 2, episode 4');
    const viewings = (await data()).history.length;
    await episode('ep-snafu-s2e04').locator('button', {hasText: 'Mark watched'}).click(); await page.waitForSelector('dialog[open] form');
    await shot('w2-01-mark-watched-confirm', 'W2, confirmation: marking an episode watched for one profile');
    await save();
    let stored = await row('prof-dele', 'ep-snafu-s2e04');
    check('Mark watched stores the progress as set by hand and adds no viewing', stored && stored.completed && stored.set_by === 'agent' && (await data()).history.length === viewings && /marked by hand/.test(await episode('ep-snafu-s2e04').textContent()));
    await episode('ep-snafu-s2e05').locator('button', {hasText: 'Set position'}).click(); await page.fill('dialog [name=position]', '2:00'); await shot('w2-02-set-position-form', 'W2: the Set position form (minutes:seconds)'); await save();
    stored = await row('prof-dele', 'ep-snafu-s2e05');
    check('Set position stores the position for that profile only', stored.position_seconds === 120 && !stored.completed && (await row('prof-sana', 'ep-snafu-s2e05')).set_by === 'playback');
    check('The episode then reads at 2:00', /at 2:00 of 5 min \(set by hand\)/.test(await episode('ep-snafu-s2e05').textContent()));
    await episode('ep-snafu-s2e05').scrollIntoViewIfNeeded(); await shot('w2-03-progress-after', 'W2: the two episodes after the writes: watched (marked by hand) and at 2:00 (set by hand)');
    await episode('ep-snafu-s2e05').locator('button', {hasText: 'Set position'}).click(); await page.fill('dialog [name=position]', 'ten minutes'); await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => /minutes:seconds/.test(document.querySelector('dialog [role=alert]').textContent));
    check('A position that is not minutes:seconds is refused in the form before any request', (await row('prof-dele', 'ep-snafu-s2e05')).position_seconds === 120);
    await closeForm();
    await episode('ep-snafu-s2e05').locator('button', {hasText: 'Set position'}).click(); await page.fill('dialog [name=position]', '999:59');
    const beforeRefusal = JSON.stringify(await data());
    await refusal('invalid_position');
    await shot('w2-04-refused-position', 'W2, refused: a position past the end stays in the form with its code');
    check('A refused write stays visible in the form and changes nothing', JSON.stringify(await data()) === beforeRefusal);
    await closeForm();
    await open('ttl-the-kid');
    await page.click('[data-action="watchlist.add"]'); await save();
    check('Add to watchlist stores the entry on the chosen profile', (await data()).watchlist.some(w => w.profile_id === 'prof-dele' && w.title_id === 'ttl-the-kid') && await page.locator('.detail [data-action="watchlist.remove"]').count() === 1);
    await page.click('.detail [data-action="watchlist.remove"]'); await save();
    check('Remove from watchlist removes it', !(await data()).watchlist.some(w => w.profile_id === 'prof-dele' && w.title_id === 'ttl-the-kid'));
    await as('prof-timi');
    const shown = await page.locator('.collection .record-subtitle').allTextContents();
    check('As the kids profile the catalog leaves out everything above 7+', shown.length === 16 && shown.every(text => / · (All|7\+) · /.test(text)) && shown.some(text => / · All · /.test(text)) && await page.textContent('.collection-count') === '16');
    await shot('w1-05-kids-catalog', 'W1: the catalog as the kids profile, nothing above 7+');
    await as('prof-dele');

    // W3: profiles and devices.
    await view('profiles');
    check('The profile picker leads the Profiles page, above the profile it shows', await page.evaluate(() => document.querySelector('.lb-whos').getBoundingClientRect().top < document.querySelector('.lb-profile').getBoundingClientRect().top && document.querySelector('.lb-whos').getBoundingClientRect().top + scrollY < 400));
    await open('prof-sana');
    const rowsShown = () => page.locator('[data-history-id]').count(), sanaRows = await rowsShown();
    await page.click('#more-history'); await settle();
    check('Show more reaches the older viewings', sanaRows === 30 && await rowsShown() === 60);
    await shot('w3-06-history-more', 'W3: Viewing history after "Show more"', true);
    for (let n = 0; n < 6 && await page.locator('#more-history').count(); n++) { await page.click('#more-history'); await settle(); }
    const all = Number(/Showing \d+ of (\d+)/.exec(await page.textContent('.detail'))[1]);
    check('Show more goes on, past one page of the list tool, until every viewing is shown', all > 100 && await rowsShown() === all && await page.locator('#more-history').count() === 0);
    await open('prof-dele');
    check('With four of four profiles New profile cannot be pressed, and the page says why beside it', await page.isDisabled('[data-action="profiles.create"]') && /Standard plan allows 4 profiles/.test(await page.textContent('#profiles-full')) && (await data()).profiles.length === 4);
    await shot('w3-01-refused-fifth-profile', 'W3, not possible: with four of four profiles New profile is disabled and the reason is beside it');
    check('The sheet counts what is kept in the words of the page', /\d+ viewings · \d+ watched or started episodes and films · \d+ titles? in My List/.test(await page.textContent('.lb-profile')) && !/rows|entries/.test(await page.textContent('.lb-profile')));
    await open('prof-bisi');
    // Continue Watching shows each title's still with a bar for the time watched.
    await page.waitForFunction(() => [...document.querySelectorAll('[data-continue] img')].every(i => i.complete && i.naturalWidth > 0));
    { const started = (await data()).progress.filter(r => r.profile_id === 'prof-bisi' && !r.completed && r.position_seconds > 0);
      const cards = await page.locator('[data-continue]').evaluateAll(n => n.map(c => ({id: c.getAttribute('data-continue'), src: c.querySelector('img')?.getAttribute('src'), now: Number(c.querySelector('[role=progressbar]').getAttribute('aria-valuenow')),
        fill: c.querySelector('.lb-bar-fill').getBoundingClientRect().width / c.querySelector('.lb-bar').getBoundingClientRect().width})));
      check('Continue Watching shows a still of its own for each title in progress', started.length > 0 && cards.length === started.length && cards.every(c => /^\/pics\/(ep|ttl)-[a-z0-9-]+\.jpg$/.test(c.src)));
      check('Each still has a bar filled to the share watched', cards.every(c => c.now > 0 && c.now < 100 && Math.abs(c.fill * 100 - c.now) < 2)); }
    await page.locator('.lb-continue').scrollIntoViewIfNeeded(); await shot('w3-07-continue-watching', 'W3: Continue Watching, each title with its still and the time watched');
    await page.click('[data-action="profiles.delete"]'); await page.waitForSelector('dialog[open] form');
    check('The delete form says what it will remove', /This removes 31 viewings, 9 watched or started episodes and films, and 4 titles in My List\. It cannot be undone\./.test(await page.textContent('dialog')));
    await shot('w3-02-delete-profile-confirm', 'W3, confirmation: the delete form states what goes with the profile');
    await save();
    check('After a delete the address names the profile now shown', /#\/profiles\/prof-(sana|dele|timi)$/.test(page.url()) && page.url().endsWith(await page.getAttribute('.detail [data-profile-id]', 'data-profile-id')));
    let now = await data();
    check('Delete profile removes the profile with its rows and records the counts', !now.profiles.some(p => p.profile_id === 'prof-bisi') && !now.history.some(h => h.profile_id === 'prof-bisi') &&
      JSON.stringify(now.activity.at(-1).removed) === JSON.stringify({history_rows: 31, progress_rows: 9, watchlist_entries: 4}));
    const hostile = '<img src=x onerror="window.injected=1">';
    await page.click('[data-action="profiles.create"]'); await page.waitForSelector('dialog[open] form');
    check('A new profile starts as an adult one with the highest ceiling', await page.inputValue('dialog [name=kind]') === 'adult' && await page.inputValue('dialog [name=ceiling]') === '18+');
    await page.click('dialog button[type=submit]');
    check('An empty name is refused by the form itself, in plain words', await page.textContent('dialog [role=alert]') === 'Enter a name.' && (await data()).profiles.length === 3);
    await page.fill('dialog [name=name]', hostile); await page.selectOption('dialog [name=kind]', 'kids'); await save();
    let made = (await data()).profiles.find(p => p.name === hostile);
    check('New profile creates a kids profile with the 7+ ceiling', made && made.kind === 'kids' && made.maturity_ceiling === '7+' && made.profile_id === 'prof-r1');
    await open(made.profile_id);
    check('Text that looks like HTML is shown as text and never runs', (await page.locator('[data-profile-id="prof-r1"]').textContent()).startsWith(hostile) && await page.evaluate(() => window.injected === undefined) && await page.locator('.detail img:not([src^="/pics/"]), .collection img:not([src^="/pics/"])').count() === 0);
    await page.click('[data-action="profiles.update"]'); await page.selectOption('dialog [name=ceiling]', '13+');
    await refusal('invalid_ceiling');
    await page.selectOption('dialog [name=ceiling]', '7+'); await page.fill('dialog [name=name]', 'Ola'); await page.selectOption('dialog [name=autoplay]', 'false'); await save();
    made = (await data()).profiles.find(p => p.profile_id === 'prof-r1');
    check('Edit profile refuses a kids ceiling above 7+ and then saves the corrected form', made.name === 'Ola' && made.autoplay === false && made.maturity_ceiling === '7+');
    await open('prof-sana');
    await shot('w3-03-profile', 'W3: a profile with its settings, watchlist, what is in progress and its viewing history');
    const first = await page.locator('.detail [data-history-id]').first().getAttribute('data-history-id');
    await page.locator('[data-history-id="' + first + '"] [data-action="history.hide"]').click(); await save();
    check('Hide stores the flag and takes the viewing out of the default list', (await data()).history.find(h => h.history_id === first).hidden === true && await page.locator('[data-history-id="' + first + '"]').count() === 0);
    await page.check('#show-hidden'); await settle(); await page.waitForSelector('[data-history-id="' + first + '"]'); await page.locator('[data-history-id="' + first + '"]').scrollIntoViewIfNeeded();
    await shot('w3-04-hidden-viewing', 'W3: the hidden viewing, shown with "Show hidden viewings" ticked');
    await page.locator('[data-history-id="' + first + '"] [data-action="history.hide"]').click(); await save();
    check('With hidden viewings shown, Unhide restores it', (await data()).history.find(h => h.history_id === first).hidden === false);
    await view('account');
    await shot('w4-01-plan-and-billing', 'W4: plan and billing before any change: status, plans with why a move is not possible, devices, charges', true);
    await page.locator('[data-device-id="dev-sana-phone"] [data-action="devices.sign_out"]').click(); await save();
    check('Sign out is stored and the button goes away', (await data()).devices.find(d => d.device_id === 'dev-sana-phone').status === 'signed_out' && await page.locator('[data-device-id="dev-sana-phone"] [data-action]').count() === 0);

    // W4: plan and billing. "Change plan" opens the plans side by side.
    await page.click('.detail [data-view=plans]'); await settle();
    check('Change plan opens the plans page at its own address', page.url().endsWith('#/plans') && await page.locator('[data-plan-id]').count() === 3 && await page.locator('[data-view=account][aria-current=page]').count() === 1);
    check('A downgrade the plan cannot take is not offered: its button is disabled and the reason is beside it', await page.locator('[data-plan-id="basic"] [data-action="plan.change"]').count() === 0 && await page.isDisabled('[data-blocked="basic"]') &&
      /profiles and the Standard with ads plan allows 2|profiles and this plan allows 2/.test(await page.textContent('#why-basic')) && (await data()).account.pending === null);
    await shot('w4-02-refused-downgrade', 'W4, not possible: a downgrade with more profiles than the plan allows is disabled, with the reason beside it');
    await page.locator('[data-plan-id="premium"] [data-action="plan.change"]').click(); await page.waitForSelector('dialog[open] form');
    check('The upgrade form says the new price and when it starts and is charged', /Premium starts at once, .+\. Its price, \$26\.99 a month, is charged from the next period, starting Dec 3, 2026, 12:00 AM\./.test(await page.textContent('dialog')));
    await shot('w4-06-upgrade-confirm', 'W4, confirmation: moving to Premium says the new price and when it starts and is charged'); await save();
    check('An upgrade takes effect at once', (await data()).account.plan_id === 'premium' && /Premium · \$26.99 a month/.test(await page.textContent('.detail')));
    await page.locator('[data-plan-id="standard"] [data-action="plan.change"]').click(); await page.waitForSelector('dialog[open] form');
    check('The downgrade form says when Standard starts, what it costs and that Premium is kept until then', /Standard starts on Dec 3, 2026, 12:00 AM, when the paid period ends\. From then it costs \$19\.99 a month\. Until then you keep Premium\./.test(await page.textContent('dialog')));
    await shot('w4-08-downgrade-confirm', 'W4, confirmation: moving to Standard says when it starts and what it costs'); await save();
    now = await data();
    check('A downgrade is stored as pending and shown with its date', now.account.plan_id === 'premium' && now.account.pending.plan_id === 'standard' && /downgrade to Standard at Dec 3, 2026, 12:00 AM/.test(await page.textContent('.detail')));
    await shot('w4-03-pending-downgrade', 'W4: an upgrade applied at once and a downgrade pending with its date');
    await view('account');
    await page.click('[data-action="plan.resume"]'); await page.waitForSelector('dialog[open] form');
    check('Undoing a pending downgrade names the change it undoes', /Keep your Premium plan\?/.test(await page.textContent('dialog h2')) && /The move to Standard on Dec 3, 2026, 12:00 AM will not happen\./.test(await page.textContent('dialog')));
    await save();
    check('Undo pending change clears it', (await data()).account.pending === null && await page.locator('[data-action="plan.resume"]').count() === 0);
    await page.click('[data-action="plan.cancel"]'); await page.waitForSelector('dialog[open] form');
    check('The Cancel plan form offers "Keep plan" and "Cancel plan"', (await page.locator('dialog .form-actions button:visible').allTextContents()).join('|') === 'Keep plan|Cancel plan');
    await shot('w4-04-cancel-confirm', 'W4, confirmation: cancelling says until when the account stays active'); await save();
    check('Cancel plan stores a pending cancellation and the account stays active', (await data()).account.pending.kind === 'cancel' && /cancellation at Dec 3, 2026, 12:00 AM/.test(await page.textContent('.detail')) && /Active$/.test(await page.textContent('[data-account-id]')));
    await page.click('.detail [data-view=plans]'); await settle();
    check('While a cancellation is pending the plans page offers no "Keep" and says why in words', await page.locator('.lb-plan.current [data-action="plan.change"]').count() === 0 && /Not possible now: a cancellation is pending/.test(await page.textContent('.lb-plan.current')) && !/lanternbox\./.test(await page.textContent('.detail')));
    check('While a cancellation is pending no plan change is offered: every Move button is disabled, with the reason beside it', await page.locator('[data-action="plan.change"]').count() === 0 && await page.locator('[data-blocked]').count() === 2 && (await page.locator('[data-blocked]').evaluateAll(n => n.every(b => b.disabled))) &&
      (await page.locator('.lb-plan .lb-why').allTextContents()).every(t => /a cancellation is pending/.test(t) && !/lanternbox\.|_/.test(t)));
    await view('account');
    await page.click('[data-action="plan.resume"]'); await page.waitForSelector('dialog[open] form');
    check('Undoing a pending cancellation names it', /Keep your Premium plan\?/.test(await page.textContent('dialog h2')) && /The cancellation on Dec 3, 2026, 12:00 AM will not happen\./.test(await page.textContent('dialog')));
    await shot('w4-07-undo-confirm', 'W4, confirmation: undoing a pending cancellation names the change'); await save();

    // Reload keeps committed state; an Infra event appears after Refresh.
    await page.reload(); await settle();
    check('A reload shows the same committed state', /Premium · \$26.99 a month/.test(await page.textContent('.detail')) && /Signed out/.test(await page.textContent('[data-device-id="dev-sana-phone"]')));
    let snap = await infra.call('env.snapshot');
    check('Infra applies a scenario event', (await infra.call('env.apply_event', {expected_version: snap.version, event: {...require('../examples/scenario.json')}})).status === 'committed');
    await view('notifications');
    check('The event\'s notification appears after a refresh', /New episode of Private Snafu: season 2, episode 6, "The Chow Hound"/.test(await page.textContent('.detail')));
    // A notice about a title shows that title's picture; a notice about a charge or a device has none.
    await page.waitForFunction(() => [...document.querySelectorAll('.lb-note-still img')].every(i => i.complete && i.naturalWidth > 0));
    { const notes = (await data()).notifications, withTitle = notes.filter(n => n.title_id).length;
      const pics = await page.locator('.lb-note').evaluateAll(n => n.map(a => ({id: a.querySelector('[data-notification-id]').getAttribute('data-notification-id'), src: a.querySelector('.lb-note-still img')?.getAttribute('src') || null})));
      check('Each notice about a title shows its picture, and only those', pics.length === notes.length && pics.filter(p => p.src).length === withTitle && pics.every(p => !p.src || /^\/pics\/(ep|ttl)-[a-z0-9-]+\.jpg$/.test(p.src)) &&
        pics.filter(p => p.src).every(p => notes.find(n => n.notification_id === p.id).title_id)); }
    await shot('w1-06-notifications', 'W1: the notification log, newest first, after Infra released an episode');
    await view('browse'); await as('prof-sana'); await open('ttl-private-snafu');
    check('…and the new episode is next up for the profile that had finished the season', /Season 2, episode 6 · The Chow Hound/.test(await page.textContent('.detail')));

    // A stale form reports the conflict and changes nothing.
    await view('profiles'); await open('prof-dele');
    await page.click('[data-action="profiles.update"]'); await page.fill('dialog [name=name]', 'Written in a stale form');
    snap = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'web-stale', at: '2026-11-22T23:18:00-05:00', operation: 'lanternbox.device.signed_in', payload: {device_id: 'dev-tablet-02', name: 'Android tablet', kind: 'tablet'}}});
    const mid = JSON.stringify(await data());
    await refusal('stale_version');
    await shot('w3-05-stale-form', 'W3, stale: a form opened before another change reports the conflict and saves nothing');
    check('A form opened before another change reports the conflict and saves nothing', JSON.stringify(await data()) === mid && await page.evaluate(() => document.querySelector('dialog').open));
    check('The conflict offers Read again in the form', await page.isVisible('#read-again') && await page.isHidden('dialog button[type=submit]'));
    await page.click('#read-again'); await page.waitForSelector('dialog[open] #form-kept'); await settle();
    check('Read again opens the same form on the current state and keeps what was typed', await page.inputValue('dialog [name=name]') === 'Written in a stale form' && await page.isVisible('dialog button[type=submit]') && JSON.stringify(await data()) === mid);
    await closeForm(); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle();
    // A page read before another change: its Delete profile form shows what the page showed, so the delete is refused and nothing is removed.
    const victim = (await data()).profiles.find(p => p.profile_id === 'prof-timi'); await open(victim.profile_id);
    snap = await infra.call('env.snapshot');
    await infra.call('env.apply_event', {expected_version: snap.version, event: {event_id: 'web-stale-2', at: '2026-11-22T23:19:00-05:00', operation: 'lanternbox.device.signed_in', payload: {device_id: 'dev-tablet-03', name: 'Kitchen tablet', kind: 'tablet'}}});
    await page.click('[data-action="profiles.delete"]'); await page.waitForSelector('dialog[open] form'); await refusal('stale_version');
    check('Delete profile on a page read before another change is refused and deletes nothing', (await data()).profiles.some(p => p.profile_id === victim.profile_id) && await page.isVisible('#read-again'));
    await page.click('#read-again'); await page.waitForSelector('dialog[open] #form-kept'); await settle();
    check('After Read again the Delete profile question opens again on the current state', /^Delete /.test(await page.textContent('dialog h2')) && await page.isVisible('dialog button[type=submit]') && (await data()).profiles.some(p => p.profile_id === victim.profile_id));
    await closeForm(); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle();
    // Saving a form with nothing changed writes nothing.
    const rev3 = async () => (await infra.call("env.snapshot")).version.revision, before3 = await rev3(), rows3 = (await data()).activity.length;
    await page.click('[data-action="profiles.update"]'); await page.waitForSelector('dialog[open] form'); await page.click('dialog button[type=submit]'); await page.waitForFunction(() => !document.querySelector('dialog').open);
    check('Saving Edit profile with nothing changed writes nothing', await rev3() === before3 && (await data()).activity.length === rows3 && /Nothing was changed/.test(await page.textContent('#status')) && / plan · /.test(await page.textContent('#status')));
    check('When a dialog closes, focus returns to the button that opened it', await page.evaluate(() => document.activeElement?.dataset?.action === 'profiles.update'));
    await page.click('[data-action="profiles.update"]'); await page.waitForSelector('dialog[open] form'); await page.selectOption('dialog [name=autoplay]', (await data()).profiles.find(p => p.profile_id === victim.profile_id).autoplay ? 'false' : 'true'); await save();
    const lastRow = (await data()).activity.at(-1);
    check('Edit profile sends only what changed, and "Saved." sits beside the plan and time line', /Saved\./.test(await page.textContent('#status')) && / plan · .* Eastern Time/.test(await page.textContent('#status')) && await rev3() === before3 + 1 && await page.evaluate(() => document.activeElement?.dataset?.action === 'profiles.update'));
    // The address.
    const goto = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(400); await settle(); };
    await page.click('.lb-top [data-view=browse]'); await settle(); const profilesHref = await page.getAttribute('.lb-top [data-view=profiles]', 'href');
    await page.click('.lb-top [data-view=profiles]'); await settle(); const there = page.url(); await page.reload(); await settle();
    check('The Profiles link names the profile shown, so a reload shows the same one', profilesHref === '#/profiles/' + victim.profile_id && there.endsWith('#/profiles/' + victim.profile_id) && (await page.getAttribute('.detail [data-profile-id]', 'data-profile-id')) === victim.profile_id);
    await goto('#/nowhere');
    check('An address that names no page shows a not-found page', await page.isVisible('#not-found') && await page.locator('[data-record-id]').count() === 0 && /Not found/.test(await page.title()));
    await goto('#/title/%E0%A4%A');
    check('An address that cannot be decoded shows the not-found page and no script error', await page.isVisible('#not-found') && !/URI|malformed/i.test(await page.textContent('#status')) && !(await page.getAttribute('#status', 'data-error')));
    await goto('#/title');
    check('A title page without a title is not found', await page.isVisible('#not-found'));
    await page.click('#not-found a'); await settle();
    await page.fill('input[name=query]', 'nosferatu'); await page.press('input[name=query]', 'Enter'); await settle();
    await goto('#/browse?q=nosferatu&kind=bogus&availability=gone');
    check('An unknown filter value is dropped and the address corrected', page.url().endsWith('#/browse?q=nosferatu') && /Results for “nosferatu”/.test(await page.textContent('.collection-head')) && !(await page.getAttribute('#status', 'data-error')));
    check('The search box takes at most 200 characters, and the filter uses the words of the cards', (await page.getAttribute('input[name=query]', 'maxlength')) === '200' && (await page.locator('select[name=availability] option').allTextContents()).join('|') === 'Any availability|Available|Leaving soon|Coming soon|No longer available');
    await goto('#/browse?q=' + 'x'.repeat(500));
    check('A search that is too long is cut to 200 characters and shows its own result, not the last one', decodeURIComponent(page.url().split('q=')[1]).length === 200 && !/nosferatu/.test(await page.textContent('.collection')) && !(await page.getAttribute('#status', 'data-error')));
    await goto('#/title/ttl-nosferatu');
    check('Genres on a title page use the names of the rails', /Genres\s*Dramas, Horror/.test(await page.textContent('.detail')) && !/drama, horror/.test(await page.textContent('.detail')));
    await page.setViewportSize({width: 390, height: 844}); await goto('#/title/ttl-his-girl-friday'); await page.waitForTimeout(300);
    const edge = async () => page.evaluate(() => Math.max(...[...document.querySelectorAll('.lb-hero-text, .lb-hero-text *')].map(n => n.getBoundingClientRect().right))); const friday = await edge();
    await shot('w1-10-title-narrow', 'W1: a title page at 390 px wide, its tags inside the page');
    await goto('#/title/ttl-night-of-the-living-dead'); await page.waitForTimeout(300);
    check('At 390 px the billboard text and its tags stay inside the page', friday <= 390 && await edge() <= 390 && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    // At 390 px an arrow never covers a card: none on the left at the start of a row, none on the right at its end, and in between the arrows sit beside the cards.
    const arrowsOver = () => page.evaluate(() => {
      const hit = [];
      for (const frame of document.querySelectorAll('.lb-strip-frame')) {
        const strip = frame.querySelector('.lb-strip').getBoundingClientRect();
        for (const b of frame.querySelectorAll('button.lb-arrow')) {
          if (b.hidden || getComputedStyle(b).display === 'none') continue;
          const r = b.getBoundingClientRect();
          for (const n of frame.querySelectorAll('.lb-strip a, .lb-strip button, .lb-strip span, .lb-strip p, .lb-strip h3')) {
            const q = n.getBoundingClientRect(), left = Math.max(q.left, strip.left, r.left), right = Math.min(q.right, strip.right, r.right), top = Math.max(q.top, strip.top, r.top), bottom = Math.min(q.bottom, strip.bottom, r.bottom);
            if (right - left > 1 && bottom - top > 1 && n.textContent.trim()) hit.push(n.textContent.trim().slice(0, 40));
          }
        }
      }
      return hit;
    });
    const rowsAt = where => page.evaluate(where => { for (const s of document.querySelectorAll('.lb-strip')) s.scrollLeft = where === 'start' ? 0 : where === 'end' ? s.scrollWidth : 150; }, where);
    const arrowState = () => page.evaluate(() => [...document.querySelectorAll('.lb-strip-frame')].filter(f => f.querySelector('.lb-arrow')).map(f => { const s = f.querySelector('.lb-strip'); return {start: s.scrollLeft <= 1, end: s.scrollLeft + s.clientWidth >= s.scrollWidth - 1, back: !f.querySelector('.lb-arrow.left').hidden, next: !f.querySelector('.lb-arrow:not(.left)').hidden}; }));
    await goto('#/title/ttl-private-snafu'); await page.waitForTimeout(300);
    const episodesStart = await arrowState();
    check('At 390 px no left arrow shows on a row of episodes at its start', episodesStart.length >= 2 && episodesStart.every(r => r.start && !r.back && r.next));
    check('At 390 px no arrow covers the first episode card, its title, year, "watched" or "Set position"', (await arrowsOver()).length === 0);
    await page.locator('.lb-episodes').first().scrollIntoViewIfNeeded(); await shot('w1-12-episodes-narrow', 'W1: the episodes of a series at 390 px wide, with no arrow over the first card');
    for (const where of ['middle', 'end']) { await rowsAt(where); await page.waitForTimeout(150);
      check('At 390 px no arrow covers an episode card with the rows scrolled to the ' + where, (await arrowsOver()).length === 0); }
    check('At 390 px no right arrow shows on a row of episodes at its end', (await arrowState()).every(r => !r.end || !r.next));
    await goto('#/browse'); await page.waitForTimeout(300);
    check('At 390 px the poster rows show no left arrow at their start', (await arrowState()).every(r => !r.start || !r.back));
    for (const where of ['start', 'middle', 'end']) { await rowsAt(where); await page.waitForTimeout(150);
      check('At 390 px no arrow covers a poster with the rows scrolled to the ' + where, (await arrowsOver()).length === 0); }
    // Below 860 px an episode card is no wider than its row and grows with its text, so a card scrolled into view can be read whole.
    const cutText = () => page.evaluate(() => {
      const cut = [];
      for (const strip of document.querySelectorAll('.lb-episodes .lb-strip')) {
        const row = strip.getBoundingClientRect();
        for (const card of strip.querySelectorAll('article.lb-episode')) {
          const box = card.getBoundingClientRect();
          if (box.width > row.width + 1 || card.scrollHeight > card.clientHeight + 1) { cut.push(card.querySelector('h3').textContent); continue; }
          for (const n of card.querySelectorAll('h3, p, span, button')) { const q = n.getBoundingClientRect(); if (n.textContent.trim() && (q.right > box.right + 1 || n.scrollWidth > n.clientWidth + 1)) cut.push(n.textContent.trim().slice(0, 40)); }
        }
      }
      return cut;
    });
    for (const width of [390, 768]) {
      await page.setViewportSize({width, height: 844});
      for (const [id, who] of [['ttl-caminandes', 'prof-sana'], ['ttl-caminandes', 'prof-dele'], ['ttl-chaplin-mutual', 'prof-sana'], ['ttl-private-snafu', 'prof-sana']]) {
        await as(who); await goto('#/title/' + id); await page.waitForTimeout(300);
        check('At ' + width + ' px every episode card of ' + id + ' as ' + who + ' fits its row and no text on it is cut', (await cutText()).length === 0);
      }
    }
    await page.setViewportSize({width: 390, height: 844}); await as('prof-sana'); await goto('#/title/ttl-caminandes'); await page.waitForTimeout(300);
    await page.locator('.lb-episodes').first().scrollIntoViewIfNeeded(); await shot('w1-13-episodes-narrow-whole', 'W1: Caminandes at 390 px wide; the first episode card fits the row and its text is whole');
    await page.setViewportSize({width: 1280, height: 900}); await view('profiles'); await open('prof-dele');
    // A typed search is kept: a filter change applies it, and Viewing as and Refresh leave it in the box.
    const asBefore = await page.inputValue('select[name=viewing-as]');
    await goto('#/browse'); await page.fill('input[name=query]', 'keaton'); await page.selectOption('select[name=kind]', 'film'); await settle();
    check('A filter change applies the typed search: the address and the box keep "keaton"', /q=keaton/.test(page.url()) && /kind=film/.test(page.url()) && await page.inputValue('input[name=query]') === 'keaton' &&
      (await page.locator('.collection .record-title').allTextContents()).length > 0 && /Results for “keaton”/.test(await page.textContent('.collection .section-title')));
    await page.fill('input[name=query]', 'nanook'); await as('prof-dele');
    check('Viewing as keeps the text typed in the search box', await page.inputValue('input[name=query]') === 'nanook');
    await page.click('#refresh'); await settle();
    check('Refresh keeps the text typed in the search box', await page.inputValue('input[name=query]') === 'nanook');
    await view('account'); await view('browse');
    check('Leaving the page clears text that was typed and not searched', await page.inputValue('input[name=query]') === '');
    await as(asBefore);
    // New profile: a ceiling the person chose stays when Kind changes, unless it is above 7+ for a kids profile.
    await view('profiles');
    const newProfile = page.locator('[data-action="profiles.create"]');
    if (await newProfile.isDisabled()) { await open('prof-bisi'); await page.click('[data-action="profiles.delete"]'); await page.waitForSelector('dialog[open] form'); await page.click('dialog button[type=submit]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle(); }
    const ceilingAfter = async steps => { await newProfile.click(); await page.waitForSelector('dialog[open] form'); for (const [name, value] of steps) await page.selectOption('dialog [name=' + name + ']', value);
      const value = await page.inputValue('dialog [name=ceiling]'); await page.locator('dialog .form-actions button[type=button]').first().click(); await page.waitForFunction(() => !document.querySelector('dialog').open); return value; };
    check('New profile keeps a chosen "All" when Kind becomes Kids and back to Adult', await ceilingAfter([['ceiling', 'all'], ['kind', 'kids']]) === 'all' && await ceilingAfter([['ceiling', 'all'], ['kind', 'kids'], ['kind', 'adult']]) === 'all');
    check('New profile keeps a chosen 13+ when Kind goes Adult again, and lowers it to 7+ for Kids', await ceilingAfter([['ceiling', '13+'], ['kind', 'kids']]) === '7+' && await ceilingAfter([['kind', 'kids'], ['ceiling', 'all'], ['kind', 'adult']]) === 'all');
    check('An untouched ceiling follows Kind: 7+ for Kids, 18+ for Adult', await ceilingAfter([['kind', 'kids']]) === '7+' && await ceilingAfter([['kind', 'kids'], ['kind', 'adult']]) === '18+');
    // The "Show hidden viewings" box sits beside its label.
    await open('prof-sana');
    const box = await page.evaluate(() => { const b = document.getElementById('show-hidden').getBoundingClientRect(), r = document.createRange(), label = document.querySelector('label[for=show-hidden]'); r.selectNodeContents(label);
      const text = [...r.getClientRects()].filter(x => x.left >= b.right - 1).sort((x, y) => x.left - y.left)[0]; return {width: b.width, gap: text ? text.left - b.right : 999, top: Math.abs((text?.top ?? 0) - b.top)}; });
    check('The "Show hidden viewings" box sits beside its label', box.width < 30 && box.gap >= 0 && box.gap <= 16 && box.top < 12);
    await page.locator('#show-hidden').scrollIntoViewIfNeeded(); await shot('w3-08-history-toggle', 'W3: Viewing history, with the Show hidden viewings box beside its label');

    // A retry after a lost response has exactly one effect.
    await view('browse'); await as('prof-dele'); await open('ttl-the-general');
    await page.click('[data-action="watchlist.add"]');
    let dropped = 0;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (body.name === 'lanternbox.watchlist.add' && dropped === 0) { dropped = 1; await route.fetch(); return route.abort(); }   // the server commits; the browser never hears back
      return route.continue();
    });
    await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.length > 0);
    const entries = async () => (await data()).watchlist.filter(w => w.profile_id === 'prof-dele' && w.title_id === 'ttl-the-general').length;
    const rows = (await data()).activity.length;
    check('The write was committed although its response was lost', await entries() === 1);
    await save();
    await page.unroute('**/api/call');
    check('The unchanged retry reuses its request ID: still one entry and no second activity row', await entries() === 1 && (await data()).activity.length === rows);

    // Time alone: Infra moves the clock, the page reads the new status after Refresh.
    await view('account'); await page.click('a[data-view=plans]'); await settle();
    await page.locator('[data-plan-id="standard"] [data-action="plan.change"]').click(); await save();
    if ((await data()).profiles.length >= 4) { await view('profiles');
      check('With a downgrade still to come, the New profile reason names the plan the limit comes from', /Standard, which starts on Dec 3, 2026, 12:00 AM, allows 4 profiles/.test(await page.textContent('#profiles-full')) && !/Premium plan allows 4/.test(await page.textContent('#profiles-full'))); }
    snap = await infra.call('env.snapshot');
    await infra.call('env.advance_time', {expected_version: snap.version, virtual_now: '2026-12-03T00:00:00-05:00', request_id: 'web-clock'});
    await view('account');
    check('After the clock passes paid_through the page reads past due and says when the account suspends', / · Past due · /.test(await page.textContent('#status')) && /Suspends at\s*Dec 10, 2026, 12:00 AM/.test(await page.textContent('.detail')));
    await shot('w4-05-past-due', 'W4: after the clock passes the paid period: past due, with the suspension date');
    const pastDue = (await infra.call('env.snapshot')).snapshot;
    check('A downgrade whose date has passed reads as done: Standard, nothing pending, and no Undo offered', /Plan\s*Standard · \$19\.99/.test(await page.textContent('.detail')) && /Pending change\s*none/.test(await page.textContent('.detail')) &&
      await page.locator('[data-action="plan.resume"]').count() === 0 && pastDue.data.account.pending?.plan_id === 'standard');
    await page.click('[data-action="plan.cancel"]'); await page.waitForSelector('dialog[open] form');
    check('After the paid period, the Cancel plan form says the account ends now and cannot be undone', /The paid period ended on Dec 3, 2026, 12:00 AM, so the account ends now\. This cannot be undone\./.test(await page.textContent('dialog')));
    await shot('w4-09-cancel-after-period', 'W4, confirmation: cancelling after the paid period ends the account now');
    await page.click('dialog .form-actions button:has-text("Keep plan")'); await page.waitForFunction(() => !document.querySelector('dialog').open);
    await page.click('a[data-view=plans]'); await settle();
    check('After the paid period, Change plan says how an upgrade is charged and that a downgrade or cancellation applies at once', /An upgrade starts at once and is charged for the unpaid period\. A downgrade takes effect at once, and a cancellation ends the account at once; neither can be undone\./.test(await page.textContent('.detail')) &&
      !/waits for the end of the paid period/.test(await page.textContent('.detail')));
    await page.locator('[data-plan-id="premium"] [data-action="plan.change"]').click(); await page.waitForSelector('dialog[open] form');
    check('After the paid period, the upgrade form charges the unpaid period, not a next period that has passed', /The paid period ended on Dec 3, 2026, 12:00 AM, so the unpaid period from then is charged at \$26\.99 a month\./.test(await page.textContent('dialog')) && !/from the next period/.test(await page.textContent('dialog')));
    await shot('w4-10-upgrade-after-period', 'W4, confirmation: an upgrade after the paid period charges the unpaid period');
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('dialog').open);

    // Management stays out of reach, even when requested directly from the page.
    const direct = await page.evaluate(async () => { const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})}); return {status: r.status, body: await r.json()}; });
    check('A direct env.snapshot request from the page is refused', direct.status === 403 && !('snapshot' in direct.body));
    check('The page offers no management control', await page.locator('text=/snapshot|load seed|reset|apply event|advance time/i').count() === 0);

    // Narrow layout.
    // Addresses and the controls of the bar and the rails.
    const base = page.url().split('#')[0], at = async address => { await page.goto(base + address); await page.waitForFunction(() => document.querySelector('#status').textContent === 'Loading…').catch(() => {}); await settle(); };
    await at('#/title/ttl-private-snafu');
    check('A direct link opens that title’s page', (await page.textContent('.detail h2')).startsWith('Private Snafu') && await page.locator('.lb-tabs a').count() === 3);
    await page.click('.lb-tabs a[href="#episodes"]'); await page.waitForFunction(() => scrollY > 200);
    check('The strip under the bar moves the page to the episodes', true);
    await at('#/browse'); await as('');
    const strip = page.locator('.lb-rail', {has: page.locator('h2', {hasText: 'Dramas'})}), before = await strip.locator('.lb-strip').evaluate(n => n.scrollLeft);
    await strip.locator('.lb-arrow:not(.left)').click(); await page.waitForFunction(b => [...document.querySelectorAll('.lb-rail')].find(r => r.querySelector('h2').textContent === 'Dramas').querySelector('.lb-strip').scrollLeft > b + 100, before);
    await strip.locator('.lb-arrow.left').click(); await page.waitForFunction(() => [...document.querySelectorAll('.lb-rail')].find(r => r.querySelector('h2').textContent === 'Dramas').querySelector('.lb-strip').scrollLeft < 5);
    check('The arrows of a rail move its posters forward and back', true);
    await page.selectOption('select[name=kind]', 'film'); await settle();
    check('The kind filter is in the address and narrows the catalog', page.url().endsWith('#/browse?kind=film') && (await page.locator('.collection .record-subtitle').allTextContents()).every(t => / · Film · /.test(t)));
    await page.click('.lb-hero-text .lb-button'); await settle(); const opened = page.url();
    check('“More info” on the billboard opens the title', /#\/title\/ttl-/.test(opened));
    await page.goBack(); await settle(); const wentBack = page.url().endsWith('#/browse?kind=film') && await page.locator('select[name=kind]').inputValue() === 'film';
    await page.goForward(); await settle(); const wentForward = page.url() === opened;
    await page.reload(); await settle();
    check('Back, forward and reload return the same page', wentBack && wentForward && page.url() === opened && await page.locator('.detail h2[data-title-id]').count() === 1);
    await at('#/browse'); await page.evaluate(() => scrollTo(0, 1500)); await page.locator('.collection .lb-card').nth(12).click(); await settle();
    check('A new page starts at its top, with the title in view', await page.evaluate(() => scrollY === 0) && /#\/title\/ttl-/.test(page.url()));
    check('The tab title is the page and the App name only', /^.+ · Lanternbox$/.test(await page.title()) && !/PALE/.test(await page.title()));
    await view('account');
    const bills = () => page.locator('[data-charge-id]').count(), firstBills = await bills();
    await page.click('#more-bills'); await settle();
    check('Show more reaches the older charges', firstBills === 12 && await bills() === 24 && /Showing 24 of/.test(await page.textContent('[data-bills]')));
    await view('notifications');
    check('A notice for one profile names that profile', /New episode · For (Sana|Dele|Timi) · /.test(await page.textContent('.detail')) && !/card_declined/.test(await page.textContent('.detail')));
    await at('#/nowhere');
    check('An unknown address shows the not-found page, and its button opens Home', await page.isVisible('#not-found') && await (async () => { await page.click('#not-found a'); await settle(); return page.url().endsWith('#/browse') && await page.locator('[data-view=browse][aria-current=page]').count() === 1 && await page.locator('.lb-hero').count() === 1; })());
    // Pictures: every card shows a frame of its own film, loaded from the App's files; the credits page says where each comes from.
    const missing = []; page.on('response', r => { if (r.status() === 404) missing.push(new URL(r.url()).pathname); });
    await at('#/browse'); await page.waitForFunction(() => [...document.querySelectorAll('.collection .lb-card img')].slice(0, 8).every(i => i.complete && i.naturalWidth > 0));
    const cards = await page.locator('.collection .lb-card img').evaluateAll(n => n.map(i => i.getAttribute('src')));
    check('Every title on the catalog has a picture of its own, served by the Host', cards.length === 44 && new Set(cards).size === 44 && cards.every(src => /^\/pics\/ttl-[a-z0-9-]+\.jpg$/.test(src)));
    await at('#/title/ttl-private-snafu'); await page.locator('.lb-episode img').first().scrollIntoViewIfNeeded(); await page.waitForFunction(() => [...document.querySelectorAll('.lb-episode img')].slice(0, 3).every(i => i.complete && i.naturalWidth > 0));
    const stills = await page.locator('.lb-episode img').evaluateAll(n => n.map(i => i.getAttribute('src')));
    check('Every episode has a still of its own, and the title names its year, director and source', stills.length >= 13 && new Set(stills).size === stills.length && /1943/.test(await page.textContent('.lb-meta')) && /Director[:\s]*Chuck Jones/.test(await page.textContent('.lb-about')) &&
      await page.locator('.lb-source a[href^="https://en.wikipedia.org/"]').count() === 1 && await page.locator('.lb-source a[href^="https://archive.org/details/"]').count() === 1);
    await page.click('.lb-foot [data-view=credits]'); await settle();
    check('The footer opens the credits page, which gives a license and a source for every title\'s pictures', page.url().endsWith('#/credits') && await page.locator('[data-credit-title]').count() === 45 && !/practice service/.test(await page.textContent('.detail')) && /CC BY 3\.0 · © Blender Foundation/.test(await page.textContent('.lb-credits')) &&
      /public domain \(United States\)/.test(await page.textContent('.lb-credits')) && await page.locator('.lb-credits a[href^="https://archive.org/details/"]').count() === 112);
    if (evidence) await shot('w1-09-credits', 'W1: the credits page, with the source and license of every picture');
    await page.reload(); await settle();
    check('The credits page survives a reload and no picture or file was missing', await page.locator('[data-credit-title]').count() === 45 && missing.length === 0);
    await page.click('.lb-brand'); await settle(); await as('prof-dele'); await view('account');
    await page.setViewportSize({width: 390, height: 800}); await page.click('#refresh'); await settle();
    check('At 390 px nothing overflows sideways', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('w1-07-narrow', 'W1: plan and billing at 390 px wide');
    await page.setViewportSize({width: 1280, height: 900}); await page.click('#refresh'); await settle();
    // The review of 18 December: tab icon, profile pictures, unknown title, credits wording, contrast, card titles.
    const favicon = await page.request.get(base + 'favicon.svg');
    check('The tab icon is served by the Host as an App file and linked from the page', favicon.status() === 200 && /image\/svg\+xml/.test(favicon.headers()['content-type']) && await page.locator('link[rel=icon][href="/favicon.svg"]').count() === 1);
    await at('#/profiles');
    const faceSrcs = await page.locator('.lb-whos .lb-face img').evaluateAll(n => n.map(i => i.getAttribute('src')));
    check('Every profile on the account has a picture of its own', faceSrcs.length >= 2 && new Set(faceSrcs).size === faceSrcs.length);
    await at('#/title/zzz');
    check('An unknown title page has the tab title "Not found · Lanternbox"', await page.title() === 'Not found · Lanternbox');
    await at('#/credits');
    check('Credits name Wikidata in plain words with a link, and show no bare address or property code', !/P6216|\(https?:/.test(await page.textContent('.lb-credits')) && await page.locator('.lb-credits a[href^="https://www.wikidata.org/wiki/Q"]', {hasText: 'Wikidata'}).count() === 16);
    const contrast = await page.evaluate(() => { const lum = c => { const v = c.match(/\d+/g).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const fg = lum(getComputedStyle(document.querySelector('.detail .body-text')).color), bg = lum(getComputedStyle(document.body).backgroundColor); return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05); });
    check('Intro text on the dark page has a contrast of at least 4.5 to 1', contrast >= 4.5);
    await at('#/browse?availability=expired');
    const clipped = await page.evaluate(() => [...document.querySelectorAll('.collection .lb-card')].filter(c => [...c.querySelectorAll('*')].some(n => n.children.length === 0 && n.textContent.trim() && n.scrollHeight > n.clientHeight + 1 && getComputedStyle(n).overflow !== 'visible')).length);
    check('On expired titles the name under the card is shown whole', clipped === 0 && await page.locator('.collection .lb-card').count() >= 2);
    await shot('w1-11-expired-cards', 'W1: expired titles, with the whole name under each card', true);
    // The review of 28 December: double presses, places, messages in view, kept text, the phone profile, refused controls, lists and focus.
    {
      const nowIso = (await infra.call('env.snapshot')).snapshot.virtual_now ?? null;
      const apply = async (id, at, operation, payload) => { const s = await infra.call('env.snapshot'); return infra.call('env.apply_event', {expected_version: s.version, event: {event_id: id, at, operation, payload}}); };
      const stamp = () => new Date(Date.parse((nowIso || '2026-12-03T00:00:00-05:00')) + 60000).toISOString();
      const dialogOpen = () => page.evaluate(() => document.querySelector('dialog').open);
      const pressTwice = async (x, y, gap) => { await page.mouse.click(x, y); await page.waitForTimeout(gap); await page.mouse.click(x, y); await page.waitForTimeout(500); };
      // Puts the confirm button of the opener's dialog under the opener, then presses that spot twice.
      const doublePress = async (opener, gap) => {
        await opener.scrollIntoViewIfNeeded(); await opener.click(); await page.waitForSelector('dialog[open] form');
        const s = await page.locator('dialog button[type=submit]').boundingBox(); await closeForm(); await page.waitForFunction(() => !document.querySelector('dialog').open); await page.waitForTimeout(700);
        const o = await opener.boundingBox(); await page.evaluate(d => scrollBy({top: d, behavior: 'instant'}), (o.y + o.height / 2) - (s.y + s.height / 2));
        await opener.evaluate((n, d) => n.closest('.lb-strip')?.scrollBy({left: d, behavior: 'instant'}), (o.x + o.width / 2) - (s.x + s.width / 2)); await page.waitForTimeout(150);
        const b = await opener.boundingBox(), left = Math.max(b.x, s.x), right = Math.min(b.x + b.width, s.x + s.width), top = Math.max(b.y, s.y), bottom = Math.min(b.y + b.height, s.y + s.height);
        assert.ok(right - left > 4 && bottom - top > 4, 'the confirm button lies under the opener ' + JSON.stringify({b, s}));
        await pressTwice((left + right) / 2, (top + bottom) / 2, gap);
      };
      // 1. A double press cannot confirm a question it opened, or reach the page under a dialog it closed.
      await page.setViewportSize({width: 390, height: 800});
      const d0 = await data(), victims = d0.profiles.filter(p => p.profile_id !== d0.account.owner_profile_id), adult = victims.slice(1).find(p => p.kind === 'adult' && ['16+', '18+'].includes(p.maturity_ceiling))?.profile_id ?? d0.account.owner_profile_id;
      const target = victims[0].profile_id;
      await at('#/profiles/' + target);
      await doublePress(page.locator('[data-action="profiles.delete"]'), 120);
      check('At 390 px a double tap on Delete profile shows the question and deletes nothing', await dialogOpen() && (await data()).profiles.some(p => p.profile_id === target));
      await closeForm(); await page.waitForFunction(() => !document.querySelector('dialog').open); await page.waitForTimeout(700);
      await doublePress(page.locator('[data-action="profiles.delete"]'), 400);
      check('The same holds with 400 ms between the two presses', await dialogOpen() && (await data()).profiles.some(p => p.profile_id === target));
      await page.waitForTimeout(700); await page.click('dialog button[type=submit]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle();
      check('A deliberate press on the confirm button still deletes the profile', !(await data()).profiles.some(p => p.profile_id === target));
      await page.setViewportSize({width: 1280, height: 900});
      // 1b. Mark watched.
      await as(adult); await at('#/title/ttl-why-we-fight');
      const marks = page.locator('.lb-episodes').first().locator('[data-action="progress.set"]', {hasText: 'Mark watched'}), mark = marks.nth(Math.floor(await marks.count() / 2)), markedBefore = (await data()).progress.filter(r => r.completed).length;
      await doublePress(mark, 150);
      check('A double click on Mark watched shows the question and marks nothing', await dialogOpen() && (await data()).progress.filter(r => r.completed).length === markedBefore);
      await closeForm(); await page.waitForFunction(() => !document.querySelector('dialog').open); await page.waitForTimeout(700);
      // 1c. A double click on Cancel of Set position closes the form and does not open what is under it.
      await at('#/browse'); await as(d0.account.owner_profile_id); await at('#/title/ttl-caminandes');
      const setAt = page.locator('.lb-episode [data-action="progress.set"]', {hasText: 'Set position'}).first(), here = page.url();
      await setAt.scrollIntoViewIfNeeded(); await setAt.click(); await page.waitForSelector('dialog[open] form');
      const c = await page.locator('dialog .form-actions button', {hasText: 'Cancel'}).boundingBox(); await closeForm(); await page.waitForFunction(() => !document.querySelector('dialog').open); await page.waitForTimeout(700);
      // Bring a poster of another title under the Cancel button: a card of a row that reaches that column, at the button's height.
      const spot = await page.evaluate(c => { for (const rail of document.querySelectorAll('.collection .lb-rail')) for (const card of rail.querySelectorAll('.lb-card')) {
          let b = card.getBoundingClientRect(); const left = Math.max(b.left, c.x), right = Math.min(b.right, c.x + c.width); if (right - left < 8) continue;
          scrollBy({top: b.top + b.height / 2 - (c.y + c.height / 2), behavior: 'instant'}); b = card.getBoundingClientRect();
          const x = (left + right) / 2, y = c.y + c.height / 2, a = document.elementFromPoint(x, y)?.closest('a[href^="#/title/"]');
          if (a && a.getAttribute('href') !== location.hash) return {x, y}; } return null; }, c);
      assert.ok(spot, 'a poster of another title lies under the Cancel button');
      await page.evaluate(() => [...document.querySelectorAll('.lb-episode [data-action="progress.set"]')].find(b => b.textContent === 'Set position').click()); await page.waitForSelector('dialog[open] form');
      await pressTwice(spot.x, spot.y, 150);
      check('A double click on Cancel closes the form and does not open the title under it', page.url() === here && !(await dialogOpen()));
      await page.waitForTimeout(700);
      // 1d. A double click on a Home poster.
      await at('#/browse'); await as('');
      const posterSpot = await page.evaluate(() => { const r = document.querySelectorAll('.lb-rail')[2]; r.scrollIntoView({block: 'center', behavior: 'instant'}); const card = [...r.querySelectorAll('.lb-card')].find(c => { const b = c.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }); const b = card.getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 3, id: card.dataset.recordId}; });
      await pressTwice(posterSpot.x, posterSpot.y, 450); await settle();
      check('A double click on a Home poster opens that title and no other', page.url().endsWith('#/title/' + posterSpot.id));
      await page.waitForTimeout(700);

      // 2. Back returns to the same place: the scroll, the rails and the rows opened with Show more. Refresh and a save keep them too.
      await at('#/browse');
      const railName = await page.evaluate(() => { const r = [...document.querySelectorAll('.lb-rail')].find(r => r.querySelector('.lb-arrow:not(.left)')); r.scrollIntoView({block: 'center', behavior: 'instant'}); scrollBy({top: 37, behavior: 'instant'}); return r.querySelector('h2').textContent; });
      const rail = page.locator('.lb-rail', {has: page.locator('h2', {hasText: railName})}).first(), railLeft = () => rail.locator('.lb-strip').evaluate(n => Math.round(n.scrollLeft));
      await rail.locator('.lb-arrow:not(.left)').click(); await page.waitForFunction(n => [...document.querySelectorAll('.lb-rail')].find(r => r.querySelector('h2').textContent === n).querySelector('.lb-strip').scrollLeft > 100, railName); await page.waitForTimeout(700);
      const placeBefore = {y: await page.evaluate(() => Math.round(scrollY)), left: await railLeft()};
      await page.locator('#refresh').evaluate(b => b.click()); await settle();
      check('Refresh keeps the page where it was and the rail where it was moved', Math.abs(await page.evaluate(() => scrollY) - placeBefore.y) <= 2 && Math.abs(await railLeft() - placeBefore.left) <= 2);
      const pick = await page.evaluate(n => { const r = [...document.querySelectorAll('.lb-rail')].find(r => r.querySelector('h2').textContent === n), strip = r.querySelector('.lb-strip').getBoundingClientRect();
        const card = [...r.querySelectorAll('.lb-card')].find(c => { const b = c.getBoundingClientRect(); return b.left >= strip.left && b.right <= strip.right; }); const b = card.getBoundingClientRect(); return {x: b.left + b.width / 2, y: b.top + b.height / 3}; }, railName);
      await page.mouse.click(pick.x, pick.y); await settle();
      check('Opening a title from there starts the title page at its top', await page.evaluate(() => scrollY === 0) && /#\/title\//.test(page.url()));
      await page.goBack(); await settle();
      check('Back returns Home to the same scroll position and the rail to where it was moved', Math.abs(await page.evaluate(() => scrollY) - placeBefore.y) <= 2 && Math.abs(await railLeft() - placeBefore.left) <= 2);
      await at('#/account');
      if (await page.locator('#more-bills').count()) {
        await page.click('#more-bills'); await settle(); const shownBills = await page.locator('[data-charge-id]').count();
        check('After Show more the keyboard stays on Show more, or on the page heading once everything is shown', await page.evaluate(() => document.getElementById('more-bills') ? document.activeElement?.id === 'more-bills' : document.activeElement?.tagName === 'H2'));
        await page.evaluate(() => scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})); const yBills = await page.evaluate(() => Math.round(scrollY));
        await page.evaluate(() => document.querySelector('a[data-view=plans]').click()); await settle(); await page.goBack(); await settle();
        check('Back keeps the charges opened with Show more and the place on the page', await page.locator('[data-charge-id]').count() === shownBills && Math.abs(await page.evaluate(() => scrollY) - yBills) <= 2);
      }
      await as(adult); await at('#/title/ttl-why-we-fight');
      const lastOpen = await page.evaluate(() => { for (const r of document.querySelectorAll('.lb-episodes')) { const eps = r.querySelectorAll('.lb-episode'), last = eps[eps.length - 1];
        const b = [...last.querySelectorAll('[data-action="progress.set"]')].find(x => x.textContent === 'Mark watched' && !x.disabled); if (b) { const s = r.querySelector('.lb-strip'); r.scrollIntoView({block: 'center', behavior: 'instant'}); s.scrollTo({left: s.scrollWidth, behavior: 'instant'}); return r.querySelector('h2').textContent; } } return null; });
      if (lastOpen) {
        const season = page.locator('.lb-rail', {has: page.locator('h2', {hasText: lastOpen})}).first(); await page.waitForTimeout(300); const leftBefore = await season.locator('.lb-strip').evaluate(n => Math.round(n.scrollLeft));
        await season.locator('.lb-episode').last().locator('[data-action="progress.set"]', {hasText: 'Mark watched'}).click(); await save();
        check('Mark watched on the last episode of a season keeps the season’s row where it was', leftBefore > 0 && Math.abs(await season.locator('.lb-strip').evaluate(n => Math.round(n.scrollLeft)) - leftBefore) <= 2);
      }

      // 3. Back to start is shown whole on every started episode from 900 to 1280 px.
      await at('#/title/ttl-why-we-fight');
      // A started episode that is not finished has all three buttons: Mark watched, Set position and Back to start.
      { const fresh = page.locator('.lb-episode', {has: page.locator('[data-action="progress.set"]:not([disabled])', {hasText: 'Mark watched'})}).nth(1);
        await fresh.locator('[data-action="progress.set"]', {hasText: 'Set position'}).click(); await page.fill('dialog [name=position]', '1:00'); await save(); }
      for (const width of [900, 1100, 1280]) {
        await page.setViewportSize({width, height: 900}); await at('#/title/ttl-why-we-fight');
        const cut = await page.evaluate(() => [...document.querySelectorAll('.lb-episode')].filter(a => [...a.querySelectorAll('button')].some(b => b.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom + 0.5)).length);
        const three = await page.evaluate(() => [...document.querySelectorAll('.lb-episode')].some(a => a.querySelectorAll('.lb-actions button').length === 3));
        check('At ' + width + ' px every button of every episode is shown whole, Back to start included', cut === 0 && three);
      }
      await page.setViewportSize({width: 1280, height: 900});

      // 4. A result or a lost connection is said in view, not only at the foot of the page.
      await at('#/browse'); await page.evaluate(() => scrollTo({top: 1500, behavior: 'instant'}));
      const consoleBefore = consoleErrors.length; await context.setOffline(true);
      await page.click('[data-view=notifications]'); await page.waitForSelector('#notice:not([hidden])');
      const box = await page.locator('#notice').boundingBox();
      check('Offline, a menu link says at once and in view that the connection was lost, with Try again', /connection was lost/.test(await page.textContent('#notice')) && box.y >= 0 && box.y + box.height <= 900 && await page.isVisible('#notice-retry'));
      await shot('w1-12-connection-lost', 'W1, problem: the connection was lost; the message is in view with Try again');
      // On a phone the message is about as wide as the screen and wholly in view.
      for (const [width, height] of [[390, 844], [360, 740]]) {
        await page.setViewportSize({width, height}); await page.evaluate(() => document.getElementById('refresh').click()); await page.waitForSelector('#notice:not([hidden])'); await page.waitForTimeout(150);
        const box = await page.locator('#notice').boundingBox();
        check('At ' + width + ' px the lost-connection message is about as wide as the screen and in view', box.width >= width - 40 && box.height <= 160 && box.y >= 0 && box.y + box.height <= height);
      }
      await page.setViewportSize({width: 1280, height: 900});
      await context.setOffline(false); await page.click('#notice-retry'); await settle();
      check('Try again reads the page once the connection is back, and the message goes', page.url().endsWith('#/notifications') && await page.isVisible('[data-notification-id]') && await page.isHidden('#notice'));
      consoleErrors.splice(consoleBefore, consoleErrors.length - consoleBefore, ...consoleErrors.slice(consoleBefore).filter(t => !/ERR_INTERNET_DISCONNECTED|Failed to fetch/.test(t)));

      // 7b. Notifications: the newest first, with how many are shown.
      { const notes = (await data()).notifications, ids = await page.locator('[data-notification-id]').evaluateAll(n => n.map(x => x.getAttribute('data-notification-id')));
        check('Notifications start with the newest and say how many of how many are shown', ids[0] === notes.at(-1).notification_id && ids.length === Math.min(30, notes.length) && new RegExp('Showing ' + ids.length + ' of ' + notes.length + ', newest first').test(await page.textContent('[data-notes]')) && (await page.locator('#more-notes').count() === (notes.length > 30 ? 1 : 0))); }

      // 5. A new profile saves after an unrelated change, and typed text survives Read again.
      await at('#/profiles');
      await page.click('[data-action="profiles.create"]'); await page.fill('dialog [name=name]', 'Kofi'); await page.selectOption('dialog [name=ceiling]', '13+');
      await apply('web-unrelated-1', stamp(), 'lanternbox.device.signed_in', {device_id: 'dev-web-unrelated-1', name: 'Hall TV', kind: 'tv'});
      await page.click('dialog button[type=submit]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle();
      const kofi = (await data()).profiles.find(p => p.name === 'Kofi');
      check('A new profile is created although something else changed while the form was open', kofi && kofi.maturity_ceiling === '13+');
      { const b = await page.locator('#notice').boundingBox(); check('"Saved." is shown in view', /Saved\./.test(await page.textContent('#notice')) && b.y >= 0 && b.y + b.height <= 900); }
      await at('#/title/ttl-why-we-fight');
      const ep = page.locator('.lb-episode', {has: page.locator('[data-action="progress.set"]:not([disabled])', {hasText: 'Set position'})}).first(), epId = await ep.locator('[data-playable-id]').getAttribute('data-playable-id');
      await ep.locator('[data-action="progress.set"]', {hasText: 'Set position'}).click(); await page.fill('dialog [name=position]', '1:30');
      await apply('web-unrelated-2', new Date(Date.parse(stamp()) + 60000).toISOString(), 'lanternbox.device.signed_in', {device_id: 'dev-web-unrelated-2', name: 'Attic laptop', kind: 'computer'});
      await refusal('stale_version'); await page.click('#read-again'); await page.waitForSelector('dialog[open] #form-kept');
      check('After Read again, Set position opens on the current state with the typed 1:30', await page.inputValue('dialog [name=position]') === '1:30');
      await shot('w3-09-read-again-kept', 'W3, after Read again: the same form on the current state, with what was typed');
      await save();
      check('Saving it then stores 1:30', (await row(adult, epId)).position_seconds === 90);

      // 6. On a phone, the chosen profile's details are in view.
      await page.setViewportSize({width: 390, height: 844}); await at('#/profiles');
      const other = ((await data()).profiles.find(p => p.name === 'Kofi') ?? (await data()).profiles.find(p => p.profile_id !== d0.account.owner_profile_id)).profile_id;
      await page.click('[data-record-id="' + other + '"]'); await settle();
      check('At 390 px, choosing a profile brings its details into view and gives them the keyboard', await page.evaluate(() => { const t = document.querySelector('.detail').getBoundingClientRect().top; return t >= -1 && t < innerHeight / 2; }) && await page.evaluate(() => document.activeElement?.hasAttribute('data-profile-id')));
      await shot('w1-13-profile-narrow', 'W1: at 390 px, the chosen profile with its details in view');
      await page.setViewportSize({width: 1280, height: 900});

      // 7c. The keyboard is not lost.
      await at('#/browse'); await page.click('input[name=query]'); await page.keyboard.type('the'); await page.keyboard.press('Enter'); await settle();
      check('After a search the keyboard stays in the search box', await page.evaluate(() => document.activeElement?.name === 'query'));
      await page.focus('select[name=kind]'); await page.selectOption('select[name=kind]', 'film'); await settle();
      check('After a filter the keyboard stays on the filter', await page.evaluate(() => document.activeElement?.name === 'kind'));
      await page.focus('#refresh'); await page.keyboard.press('Enter'); await settle();
      check('After Refresh the keyboard stays on Refresh', await page.evaluate(() => document.activeElement?.id === 'refresh'));
      await page.focus('.collection .lb-card'); await page.keyboard.press('Enter'); await settle();
      check('Opening a title gives the keyboard to its heading', await page.evaluate(() => document.activeElement?.matches('h2[data-title-id]')));

      // A control pressed twice quickly, where the page is drawn again in between, takes both presses: only a press on a
      // different control at the same spot is stopped. Refresh is drawn anew by each refresh; both presses must read the page.
      await at('#/credits');
      const spotR = await page.evaluate(() => { const b = document.getElementById('refresh'); window.__btn = b; const r = b.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
      let reads = 0; const count = r => { if (r.url().endsWith('/api/tools')) reads++; }; page.on('request', count);
      const t0 = Date.now(); await page.mouse.click(spotR.x, spotR.y); await page.waitForFunction(() => document.getElementById('refresh') !== window.__btn && document.querySelector('#status').textContent !== 'Loading…'); await page.waitForTimeout(30); const gap = Date.now() - t0;
      await page.mouse.click(spotR.x, spotR.y); await page.waitForTimeout(500); await settle(); page.off('request', count);
      assert.ok(gap < 550, 'the button is drawn again within the double-press time (' + gap + ' ms)');
      check('Refresh pressed twice quickly reads the page twice: a press on the same control drawn again is not stopped', reads === 2);

      // 7d. A title with no genre.
      await apply('web-no-genre', new Date(Date.parse(stamp()) + 120000).toISOString(), 'lanternbox.catalog.title_added', {title: {title_id: 'ttl-web-no-genre', kind: 'film', name: 'An Untitled Reel', year: 1925, maturity: 'all', genres: [], synopsis: null, directors: [], cast: [], source: null, available_from: '2026-11-01T00:00:00-05:00', available_until: null, runtime_seconds: 600, seasons: []}});
      await at('#/browse'); await page.waitForSelector('.collection [data-record-id="ttl-web-no-genre"]');
      check('A title with no genre has a row with a heading', await page.evaluate(() => { const card = document.querySelector('.collection [data-record-id="ttl-web-no-genre"]'), r = card?.closest('.lb-rail'); return Boolean(r) && r.querySelector('h2').textContent === 'More Titles' && [...document.querySelectorAll('.lb-rail h2')].every(h => h.textContent.trim()); }));
      await at('#/title/ttl-web-no-genre');
      check('Its page shows no empty Genres line and no empty part in its facts', !/Genres/.test(await page.textContent('.lb-about')) && !/•\s*•|•\s*$/.test(await page.textContent('.lb-meta')));

      // The review of 30 December: Read again opens the form for the same record, found by its ID, or says it is already done or gone.
      {
        const outside = (name, args) => page.evaluate(async ({name, args}) => { const {csrf} = await (await fetch('/session')).json();
          const call = async (n, a) => (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'lanternbox.' + n, arguments: a})})).json();
          const v = (await call('account.get', {})).version; return call(name, {...args, expected_version: v, request_id: 'web-outside-' + Math.random().toString(36).slice(2)}); }, {name, args});
        const againFor = async () => { await refusal('stale_version'); await page.click('#read-again'); await page.waitForFunction(() => !document.querySelector('#read-again') || document.querySelector('dialog').open === false || document.querySelector('#form-kept')); await settle(); await page.waitForTimeout(200); };
        const owner = d0.account.owner_profile_id;
        await as(owner); await at('#/profiles/' + owner);
        // Viewing history: a new viewing arrives while Hide is open; Read again still hides the chosen viewing.
        const rowIds = await page.locator('[data-history-id]').evaluateAll(r => r.filter(x => [...x.querySelectorAll('[data-action="history.hide"]')].some(b => b.textContent === 'Hide')).map(x => x.dataset.historyId));
        const chosen = rowIds[1], before = (await data()).history.find(h => h.history_id === chosen);
        await page.click('[data-history-id="' + chosen + '"] [data-action="history.hide"]'); await page.waitForSelector('dialog[open] form');
        const asked = await page.textContent('dialog h2');
        const device = (await data()).devices.find(x => x.status === 'signed_in').device_id;
        await apply('web-new-viewing', new Date(Date.parse(stamp()) + 180000).toISOString(), 'lanternbox.playback.recorded', {profile_id: owner, device_id: device, playable_id: 'ttl-big-buck-bunny', started_at: new Date(Date.parse(stamp()) + 120000).toISOString(), position_seconds: 60, completed: false, seconds_watched: 60});
        await againFor();
        check('The Hide question names the film or episode and the time of the viewing', /^Hide the viewing of “.+” on [A-Z][a-z]{2} \d{1,2}, \d{4}/.test(asked));
        check('After a new viewing arrives, Read again opens Hide for the same viewing', await page.evaluate(() => document.querySelector('dialog').open) && await page.textContent('dialog h2') === asked);
        await save();
        { const d = await data(); check('…and Hide then hides that viewing and no other', d.history.find(h => h.history_id === chosen).hidden && !d.history.find(h => h.history_id === rowIds[0]).hidden); }
        // Watchlist: another title is removed from outside; Read again still removes the chosen one.
        const listed = await page.locator('[data-list-title]').evaluateAll(c => c.map(x => x.dataset.listTitle));
        const [firstTitle, secondTitle] = listed;
        await page.click('[data-list-title="' + secondTitle + '"] [data-action="watchlist.remove"]'); await page.waitForSelector('dialog[open] form'); const askedW = await page.textContent('dialog h2');
        await outside('watchlist.remove', {id: owner, title_id: firstTitle});
        await againFor();
        check('After another title leaves the list, Read again opens Remove for the same title', await page.evaluate(() => document.querySelector('dialog').open) && await page.textContent('dialog h2') === askedW);
        await save();
        check('…and Remove then removes that title', !(await data()).watchlist.some(w => w.profile_id === owner && w.title_id === secondTitle));
        // Devices: another device is signed out from outside; Read again still signs out the chosen one.
        await at('#/account');
        const devs = await page.locator('[data-device-id]').evaluateAll(r => r.filter(x => x.querySelector('[data-action="devices.sign_out"]')).map(x => x.dataset.deviceId));
        await page.click('[data-device-id="' + devs[1] + '"] [data-action="devices.sign_out"]'); await page.waitForSelector('dialog[open] form'); const askedD = await page.textContent('dialog h2');
        await outside('devices.sign_out', {id: devs[0]});
        await againFor();
        check('After another device is signed out, Read again opens Sign out for the same device', await page.evaluate(() => document.querySelector('dialog').open) && await page.textContent('dialog h2') === askedD);
        await save();
        check('…and Sign out then signs out that device', (await data()).devices.find(x => x.device_id === devs[1]).status === 'signed_out');
        // Episodes: the same episode is marked from outside; Read again says so and opens no form.
        await at('#/title/ttl-why-we-fight');
        const markEp = await page.locator('.lb-episode', {has: page.locator('[data-action="progress.set"]:not([disabled])', {hasText: 'Mark watched'})}).first().locator('[data-playable-id]').getAttribute('data-playable-id');
        await episode(markEp).locator('[data-action="progress.set"]', {hasText: 'Mark watched'}).click(); await page.waitForSelector('dialog[open] form');
        await outside('progress.set', {id: owner, playable_id: markEp, patch: {completed: true}});
        await againFor();
        check('When the episode was marked from outside, Read again opens no form and says it was already done', !(await page.evaluate(() => document.querySelector('dialog').open)) && /already done, or it is no longer here/.test(await page.textContent('#notice')));
        await shot('w2-07-read-again-done', 'W2, stale then done: the episode was marked from outside, so Read again opens no form and says so');
      }

      // 7a. A control whose write can only be refused is disabled, with the reason beside it.
      const expired = (await data()).titles.find(t => t.kind === 'film' && t.available_until && Date.parse(t.available_until) < Date.parse('2026-12-03T05:00:00Z') && t.maturity !== '18+');
      await as((await data()).account.owner_profile_id); await at('#/title/' + expired.title_id);
      const reasonOf = sel => page.locator(sel).first().evaluate(b => b.disabled && document.getElementById(b.getAttribute('aria-describedby'))?.textContent);
      check('On an expired title, Set position is disabled and says why', /left the catalog/.test(await reasonOf('[data-action="progress.set"]') || ''));
      snap = await infra.call('env.snapshot');
      await infra.call('env.advance_time', {expected_version: snap.version, virtual_now: '2026-12-10T00:00:01-05:00', request_id: 'web-clock-suspend'});
      await at('#/profiles');
      check('When the account is suspended, every write control is disabled and says why', / · Suspended · /.test(await page.textContent('#status')) && await page.locator('[data-action]:not([disabled])').count() === 0 &&
        /suspended, so it can be read but not changed/.test(await reasonOf('[data-action="profiles.update"]') || '') && await page.locator('[data-action="profiles.create"][disabled]').count() === 1);
      await at('#/title/ttl-private-snafu');
      check('…and on a title page too', await page.locator('[data-action]:not([disabled])').count() === 0 && await page.locator('[data-action][disabled]').count() > 0);
    }
    check('No JavaScript error was raised', errors.length === 0);
    check('The browser console shows no error except the two this test causes on purpose', consoleErrors.length <= 2 && consoleErrors.filter(t => !/ERR_FAILED|403 \(Forbidden\)/.test(t)).length === 0);

    // A read-only profile: the same page shows no write control.
    readOnly = await start({app: APP, registry, stateDir, run: 'browser-readonly', profile: 'scenario'});
    const quiet = await context.newPage(); await quiet.goto(readOnly.accessUrl); await quiet.waitForFunction(() => / plan · /.test(document.querySelector('#status').textContent));
    await quiet.click('[data-record-id="ttl-private-snafu"]'); await quiet.waitForSelector('[data-playable-id]');
    check('Under the read-only profile the page offers no write button', await quiet.locator('[data-action]').count() === 0 && await quiet.locator('.detail [data-playable-id]').count() === 13);
    await quiet.screenshot({path: path.join(out, 'w1-08-read-only.png')}); shots.push({file: 'w1-08-read-only.png', what: 'W1: the same page under the read-only policy, with no write button', revision: 0});
    const report = {schema: 'lanternbox.web-acceptance.v1', app: APP, node: process.version, browser: browser.version(), passed: true, checks};
    if (evidence) fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({app: APP, browser: 'Chromium ' + browser.version(), viewport: '1280x900 (390x800 for the narrow one)', account: 'lanternbox-okoro (synthetic, fixtures/minimal.json)', shots}, null, 2) + '\n');
    else 
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n'); console.log(JSON.stringify(report, null, 2));
  } catch (e) { console.error(JSON.stringify({app: APP, passed: false, completed: checks, error: e.message}, null, 2)); process.exitCode = 1; }
  finally { await browser.close(); await infra?.close(); await host?.close(); await readOnly?.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }
})();
