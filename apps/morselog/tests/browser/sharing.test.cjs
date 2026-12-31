'use strict';
// Browser tests of Sharing, the share preview, Your Account, Sync a Device, Referrals, Plans, Support and About, at
// 1920, 1280 and 390 px. Run inside the Playwright image from the repository root, as gui/README.md shows:
//   node --test apps/morselog/tests/browser/sharing.test.cjs
// One Web Host serves seeds/default.json. Every write made in the page is read back through a separate Agent connection.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {startMorselog} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, callsSince, writesSince} = require('./support/browser.cjs');

const ANA = 'person-dietitian-rivera', ALEX = 'person-alex', SHARE = 'share-0003';       // Ana Rivera's active share in the seed
const WIDTHS = [[1920, 1080], [1280, 900], [390, 844]];
let host, browser, context, page, seq = 0;
const pages = [];
const app = (name, args = {}) => host.agent.call('morselog.' + name, args);
const version = async () => (await host.infra.call('env.snapshot')).version;
const elsewhere = async (name, args) => { const r = await app(name, {...args, request_id: 'test-' + ++seq, expected_version: await version()}); assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300)); return r; };
async function event(operation, payload) {
  const s = await host.infra.call('env.snapshot');
  const r = await host.infra.call('env.apply_event', {expected_version: s.version, event: {event_id: 'evt-test-' + ++seq, at: s.snapshot.virtual_now, operation: 'morselog.' + operation, payload}});
  assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
}
const dialog = p => p.locator('dialog.modal[open]');
const btn = (scope, name) => scope.getByRole('button', {name, exact: true});
const act = async (p, target) => { await target.click(); await idle(p); };
const sharedWith = async personId => (await app('shares.list')).shares.find(s => s.person.person_id === personId && ['invited', 'active'].includes(s.status));
function committed(p, since, name) {
  const w = writesSince(p, since).at(-1);
  assert.deepEqual([w && w.name, w && w.result.status], ['morselog.' + name, 'committed'], JSON.stringify(w && w.result).slice(0, 300));
  return w;
}

test.before(async () => {
  host = await startMorselog({seed: 'default'});
  browser = await launch();
  context = await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write']});
  page = await openPage(context);
  pages.push(page);
  await page.goto(host.accessUrl);
  await idle(page);
});
test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

const PAGES = [['/more/sharing', 'Sharing', 'sharing'], ['/more/sharing/preview/' + SHARE + '?date=2026-11-16', 'What Ana Rivera Sees', 'sharing'], ['/more/account', 'Your Account', 'account'], ['/more/devices', 'Sync a Device', 'devices'],
  ['/more/referrals', 'Referrals', 'referrals'], ['/plans', 'Plans', 'plans'], ['/support', 'Support', 'support'], ['/about/privacy', 'Privacy', 'privacy'], ['/about/terms', 'Terms of Service', 'terms'],
  ['/about/sources', 'Data Sources', 'sources'], ['/about/morselog', 'About Us', 'about-us'], ['/about/blog', 'Blog', 'blog'], ['/about/forums', 'Forums', 'forums'], ['/about/support', 'Support', 'help']];
test('sharing layout: every page fits 1920, 1280 and 390 px, with its title and its place in the rail', async () => {
  for (const [url, title, nav] of PAGES) {
    await visit(page, host.url, url);
    assert.equal(await page.getByRole('heading', {level: 1}).innerText(), title);
    assert.equal(await page.locator('.rail [aria-current="page"]').getAttribute('data-nav'), nav);
    for (const [width, height] of WIDTHS) {
      await page.setViewportSize({width, height});
      await page.waitForTimeout(120);
      const wide = await page.evaluate(() => {
        const over = [...document.querySelectorAll('#page *')].filter(e => !e.closest('.table-scroll, svg') && e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1);
        return {page: document.documentElement.scrollWidth - innerWidth, over: over.slice(0, 3).map(e => e.className + ': ' + e.textContent.slice(0, 40))};
      });
      assert.deepEqual(wide, {page: 0, over: []}, url + ' at ' + width + ' px');
    }
  }
  await page.setViewportSize({width: 1280, height: 900});
});

test('sharing: invite with chosen measurements, then change and end the share', async () => {
  await visit(page, host.url, '/more/sharing');
  await act(page, btn(page, '+ INVITE A PROFESSIONAL'));
  const d = dialog(page);
  assert.match(await d.locator('.share-people').innerText(), /Alex Rivera/);
  assert.doesNotMatch(await d.locator('.share-people').innerText(), /Ana Rivera|Maya Chen/, 'nobody with an open share, and not the owner');
  await page.keyboard.press('Escape');
  assert.equal(await d.count(), 0, 'Escape closes the dialog');
  await act(page, btn(page, '+ INVITE A PROFESSIONAL'));
  let m = mark(page);
  await btn(d, 'SEND INVITATION').click();
  assert.match(await d.locator('.form-error').innerText(), /Choose who to invite/);
  await d.getByLabel('Alex Rivera').check();
  await d.getByLabel('Role').selectOption('coach');
  await d.locator('[data-scope="diary"] input').first().uncheck();
  await btn(d, 'SEND INVITATION').click();
  assert.match(await d.locator('.form-error').innerText(), /at least one part/);
  await d.locator('[data-scope="exercise"] input').check();
  await d.locator('[data-scope="biometrics"] > label input').check();
  await btn(d, 'SEND INVITATION').click();
  assert.match(await d.locator('.form-error').innerText(), /at least one measurement/);
  assert.equal(writesSince(page, m).length, 0, 'nothing is sent until the form is complete');
  await d.getByLabel('Search measurements').fill('resting');
  await d.getByLabel('Resting Heart Rate').check();
  await d.getByLabel('Last day of access').fill('2027-01-31');
  assert.match(await d.locator('.share-summary').innerText(), /Alex Rivera can read: Biometrics: Resting Heart Rate; Exercise\. .*until Jan 31, 2027\. Your weight stays private, so burned energy, which would give it away, is left out\./);
  await act(page, btn(d, 'SEND INVITATION'));
  const {result} = committed(page, m, 'shares.invite'), id = result.share.id, row = page.locator('[data-share="' + id + '"]');
  assert.deepEqual([(await sharedWith(ALEX)).status, result.share.biometric_kinds], ['invited', ['resting_heart_rate']]);
  assert.match(await row.innerText(), /Alex Rivera\s+Coach\s+Invited[\s\S]*Biometrics: Resting Heart Rate[\s\S]*no answer yet/);
  await row.locator('summary').click();
  assert.match(await row.innerText(), /Maya Chen invites you to read Morselog records/, 'the Mail notice as written');
  // The invitation is previewed before it is accepted, then accepted by an event.
  await act(page, row.getByRole('link', {name: /^Preview/}));
  assert.match(await page.locator('.preview-page .banner').innerText(), /has not accepted yet/);
  assert.deepEqual(await page.locator('.preview-card').evaluateAll(list => list.map(x => x.id)), ['preview-readings', 'preview-exercise']);
  await event('share.accepted', {grant_id: id});
  await visit(page, host.url, '/more/sharing');
  assert.equal(await row.getAttribute('data-status'), 'active');

  m = mark(page);
  await act(page, row.getByRole('button', {name: /^Change/}));
  await d.locator('[data-scope="exercise"] input').uncheck();
  await act(page, btn(d, 'SAVE CHANGES'));
  assert.deepEqual(committed(page, m, 'shares.update_scope').result.share.scopes, ['biometrics']);
  m = mark(page);
  await act(page, row.getByRole('button', {name: 'End access'}));
  await act(page, btn(d, 'END ACCESS'));
  committed(page, m, 'shares.revoke');
  assert.equal(await sharedWith(ALEX), undefined);
  await page.locator('.share-past > summary').click();
  assert.match(await row.innerText(), /Ended/);
  await visit(page, host.url, '/more/sharing/preview/' + id);
  assert.match(await page.locator('.preview-page').innerText(), /This share is ended, so Alex Rivera sees nothing/);
  assert.equal(await page.locator('.preview-card').count(), 0);
  // Taken back before an answer: the share never gave access.
  const second = (await elsewhere('shares.invite', {person_id: ALEX, role: 'coach', scopes: ['exercise'], from: '2026-11-01', expires_on: '2026-12-31'})).share.id;
  await visit(page, host.url, '/more/sharing');
  await act(page, page.locator('[data-share="' + second + '"]').getByRole('button', {name: 'Withdraw'}));
  await act(page, btn(d, 'WITHDRAW'));
  await page.locator('.share-past > summary').click();
  assert.match(await page.locator('[data-share="' + second + '"]').innerText(), /Withdrawn[\s\S]*before an answer/);
});

test('sharing: a share changed elsewhere shows a conflict, and saving after a reload keeps both the version and the choices', async () => {
  await visit(page, host.url, '/more/sharing');
  await act(page, page.getByRole('button', {name: 'Change what Ana Rivera sees'}));
  const d = dialog(page), before = await sharedWith(ANA);
  await d.locator('[data-scope="notes"] input').check();
  await elsewhere('shares.update_scope', {grant_id: SHARE, expires_on: '2027-02-15'});
  await act(page, btn(d, 'SAVE CHANGES'));
  assert.match(await d.locator('.conflict').innerText(), /Nothing was saved/);
  await act(page, btn(d, 'Reload and review'));
  assert.match(await d.locator('.form-note').first().innerText(), /Saved now: .*until Feb 15, 2027/);
  await d.getByLabel('Last day of access').fill('2027-02-15');
  const m = mark(page);
  await act(page, btn(d, 'SAVE CHANGES'));
  const {share} = committed(page, m, 'shares.update_scope').result;
  assert.deepEqual([share.version, share.expires_on, share.scopes.includes('notes')], [before.version + 2, '2027-02-15', true]);
  await elsewhere('shares.update_scope', {grant_id: SHARE, scopes: before.scopes});
});

test('preview: the page shows what the App lets the professional read, day by day, and nothing else', async () => {
  const m = mark(page);
  await visit(page, host.url, '/more/sharing/preview/' + SHARE + '?date=2026-11-16');
  const p = await app('shares.preview', {grant_id: SHARE, date: '2026-11-16'}), text = await page.locator('#page').innerText();
  assert.deepEqual([...new Set(callsSince(page, m).map(c => c.name))].filter(n => n !== 'morselog.diary.get'), ['morselog.shares.preview'], 'the page is drawn from the preview alone');
  assert.equal(await page.locator('.preview-foods tbody tr:not(.group-row)').count(), p.day.totals.entries);
  assert.equal(await page.locator('#preview-readings tbody tr').count(), p.readings.length);
  assert.ok(p.readings.every(r => r.kind === 'blood_pressure'));
  assert.equal(await page.locator('#preview-notes').count(), 0);
  const own = await app('diary.get', {date: '2026-11-16'}), kg = (await app('targets.get', {date: '2026-11-16'})).profile.weight_kg;
  if (own.day.note) assert.ok(!text.includes(own.day.note), 'the note of the day is not shown');
  assert.ok(!text.includes(String(kg)), 'the weight is not shown');
  assert.doesNotMatch(text, /Burned\n|kcal burned/i);
  await act(page, page.getByRole('tab', {name: 'Protein'}));
  assert.match(await page.locator('tr[data-nutrient="protein"]').innerText(), p.targets.limits.find(l => l.nutrient === 'protein').withheld ? /which is not shared/ : /\d/);
  assert.match(page.url(), /tab=protein/);
  await act(page, page.getByRole('link', {name: 'Next day'}));
  assert.match(page.url(), /date=2026-11-17.*tab=protein/);
  await act(page, page.getByRole('link', {name: 'Next day'}));
  assert.equal(await page.getByRole('link', {name: 'Next day'}).count(), 0, 'no day after today');
  await visit(page, host.url, '/more/sharing/preview/' + SHARE + '?date=2026-09-30');
  assert.ok(!page.url().includes('date='), 'a day outside the share opens the latest one');
  assert.match(await page.locator('.preview-days').innerText(), /Wed, Nov 18, 2026[\s\S]*Ana Rivera cannot see Sep 30, 2026/);
  // The date field: a picked day opens at once, a typed one when it is finished, and a day outside the share is refused.
  const jump = page.getByLabel('Go to a day'), address = page.url();
  await jump.fill('2026-12-24');
  assert.match(await page.locator('.preview-outside').innerText(), /cannot see Dec 24, 2026/);
  assert.equal(page.url(), address);
  await jump.focus();
  await page.keyboard.type('1110');                 // the share lies in one year, so the field fixes the year
  await page.waitForTimeout(150);
  assert.equal(page.url(), address, 'typing does not open every valid date on the way');
  await page.keyboard.press('Enter');
  await idle(page);
  assert.match(page.url(), /date=2026-11-10/);
  assert.match(await page.locator('.preview-days').innerText(), /Tue, Nov 10, 2026/);
  await visit(page, host.url, '/more/sharing/preview/share-9999');
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), 'Share not found');
});

test('proposals: accept one and decline another; each decision is kept with its note', async () => {
  await event('proposal.received', {proposal_id: 'prop-0901', grant_id: SHARE, nutrient: 'fiber', minimum: {value: 33, unit: 'g'}, maximum: null, effective_from: '2026-11-25', note: 'Try beans twice a week.'});
  await event('proposal.received', {proposal_id: 'prop-0902', grant_id: SHARE, nutrient: 'magnesium', minimum: {value: 340, unit: 'mg'}, maximum: null, effective_from: '2026-11-25', note: ''});
  await visit(page, host.url, '/more/sharing');
  const row = id => page.locator('[data-proposal="' + id + '"]'), d = dialog(page);
  assert.match(await row('prop-0901').innerText(), /Fiber: at least 33 g\s+Waiting for you[\s\S]*Your target now: at least [\d.]+ g[\s\S]*Try beans twice a week/);
  let m = mark(page);
  await act(page, page.getByRole('button', {name: 'Accept the Fiber target'}));
  assert.match(await d.innerText(), /Proposed\s+at least 33 g\s+Starts\s+Nov 25, 2026/);
  await act(page, btn(d, 'ACCEPT TARGET'));
  const accepted = committed(page, m, 'proposals.accept').result;
  assert.deepEqual([accepted.target_version.set_by, accepted.target_version.effective_from], ['professional', '2026-11-25']);
  assert.equal((await app('targets.get', {date: '2026-11-25'})).rows.find(r => r.nutrient === 'fiber').minimum, 33);
  assert.match(await row('prop-0901').innerText(), /Accepted[\s\S]*starts Nov 25, 2026/);
  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Decline the Magnesium target'}));
  await d.locator('textarea').fill('After my next visit.');
  await act(page, btn(d, 'DECLINE'));
  assert.equal(committed(page, m, 'proposals.decline').result.proposal.status, 'declined');
  assert.match(await row('prop-0902').innerText(), /Declined[\s\S]*After my next visit\./);
});

test('sharing: the research answer is saved, and a recipe is copied as text that reads back the same', async () => {
  await visit(page, host.url, '/more/sharing');
  const answer = page.getByRole('switch', {name: 'Yes, I would take part'}), was = await answer.isChecked(), m = mark(page);
  await act(page, answer);
  committed(page, m, 'settings.update');
  assert.equal((await app('shares.list')).research_opt_in, !was);
  assert.equal(await answer.isChecked(), !was);
  await act(page, answer);

  await act(page, btn(page, '+ SHARE A RECIPE'));
  const d = dialog(page), {recipes} = await app('recipes.list'), chosen = recipes[2];
  await d.locator('select').selectOption(chosen.id);
  await idle(page);
  await btn(d, 'COPY TEXT').click();
  const text = await page.evaluate(() => navigator.clipboard.readText()), {recipe} = await app('recipes.get', {recipe_id: chosen.id});
  assert.deepEqual(text.split('\n').slice(0, 2), [recipe.name, 'Serves ' + recipe.servings]);
  const back = await app('recipes.import', {text});
  assert.deepEqual([back.status, back.name, back.servings, back.items.length], ['ok', recipe.name, recipe.servings, recipe.ingredients.length]);
  assert.deepEqual(back.items.map(i => i.grams), recipe.ingredients.map(i => i.grams), 'the same weights');
});

test('account: record counts, the CSV download, devices and the way to enter a reading', async () => {
  await visit(page, host.url, '/more/account');
  const a = await app('account.get');
  for (const [id, n] of Object.entries(a.counts)) assert.equal(await page.locator('[data-count="' + id + '"] strong').innerText(), n.toLocaleString('en-US'), id);
  assert.match(await page.locator('#account-card').innerText(), new RegExp('Maya Chen[\\s\\S]*Diary since\\s+Jan 2, 2025[\\s\\S]*' + a.app_version.replace(/\./g, '\\.')));
  await page.getByLabel('What to export').selectOption('biometrics');
  const [file] = await Promise.all([page.waitForEvent('download'), btn(page, 'Download CSV').click()]);
  await idle(page);
  const csv = fs.readFileSync(await file.path(), 'utf8'), want = await app('reports.export', {kind: 'biometrics', from: '2026-10-20', to: '2026-11-18'});
  assert.deepEqual([file.suggestedFilename(), csv], [want.filename, want.text]);
  await page.getByLabel('From').fill('2024-01-01');
  await act(page, btn(page, 'Download CSV'));
  assert.match(await page.locator('#export-card .inline-error').innerText(), /shorter period/);

  await visit(page, host.url, '/more/devices');
  assert.deepEqual(await page.locator('[data-device]').evaluateAll(list => list.map(x => x.dataset.device)), a.devices.map(x => x.label));
  await act(page, page.getByRole('link', {name: 'Enter a reading from a blood pressure cuff'}));
  assert.match(await dialog(page).innerText(), /Blood Pressure/);
  await page.keyboard.press('Escape');
});

test('referrals and support: copy a message; search help, open a topic and keep both in the address', async () => {
  await visit(page, host.url, '/more/referrals');
  await page.getByLabel('Message to a friend').fill('Try this diary.');
  await btn(page, 'Copy message').click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Try this diary.');
  await page.getByLabel('Message to a friend').fill('');
  await btn(page, 'Copy message').click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Try this diary.', 'an empty message is not copied');
  await btn(page, 'Start over').click();
  assert.match(await page.getByLabel('Message to a friend').inputValue(), /^I keep my food diary/);

  await visit(page, host.url, '/support');
  const all = await page.locator('.help-topic').count();
  await page.getByLabel('Search help topics').fill('without my weight');
  assert.equal(await page.locator('.help-topic').count(), 1);
  assert.ok(await page.locator('#help-hide-weight').evaluate(d => d.open), 'the one match is open');
  await page.reload();
  await idle(page);
  assert.equal(await page.getByLabel('Search help topics').inputValue(), 'without my weight');
  await page.getByLabel('Search help topics').fill('zeppelin');
  assert.match(await page.locator('.support-page').innerText(), /Nothing matches/);
  await page.getByLabel('Search help topics').fill('');
  assert.equal(await page.locator('.help-topic').count(), all);
  await visit(page, host.url, '/support?topic=preview');
  assert.ok(await page.locator('#help-preview').evaluate(d => d.open));
  // Opening a topic moves only what is below it.
  await visit(page, host.url, '/support');
  const topic = page.locator('#help-hide-weight'), top = () => topic.evaluate(d => Math.round(d.getBoundingClientRect().top + scrollY)), before = await top();
  await topic.locator('summary').click();
  assert.equal(await top(), before);
});

test('navigation: Back and a reload return to the same place on the page, and a tab keeps it', async () => {
  const y = () => page.evaluate(() => Math.round(scrollY)), settle = () => page.waitForTimeout(250);
  await visit(page, host.url, '/more/sharing');
  await page.evaluate(() => scrollTo(0, 420));
  await settle();
  await page.locator('a[href="/more/devices"]').first().evaluate(a => a.click());
  await idle(page);
  assert.equal(await y(), 0, 'a new page opens at its top');
  await page.goBack();
  await idle(page);
  assert.equal(await y(), 420);
  await page.reload();
  await idle(page);
  assert.equal(await y(), 420);
  await visit(page, host.url, '/more/sharing/preview/' + SHARE);
  const tab = page.getByRole('tab', {name: 'Vitamins'});
  await tab.evaluate(t => t.scrollIntoView({block: 'center'}));
  await settle();
  const at = await y();
  await act(page, tab);
  assert.ok(at > 0 && Math.abs(await y() - at) < 3, 'the tab stays in view');
  assert.ok(await page.getByRole('tab', {name: 'Vitamins'}).evaluate(t => t === document.activeElement), 'and keeps the focus');
  // Back closes an open dialog and leaves the address of the page before alone.
  await visit(page, host.url, '/support?q=weight');
  await page.locator('a[href="/more/devices"]').first().evaluate(a => a.click());
  await idle(page);
  await act(page, page.getByRole('link', {name: 'Enter a reading from a bathroom scale'}));
  assert.match(await dialog(page).innerText(), /Add Biometric/);
  await page.goBack();
  await idle(page);
  assert.match(page.url(), /\/more\/devices$/);
  assert.equal(await dialog(page).count(), 0);
  await page.goBack();
  await idle(page);
  assert.match(page.url(), /\/support\?q=weight$/);
  for (const [from, to] of [['/more', '/more/account'], ['/about', '/about/morselog']]) {
    await visit(page, host.url, from);
    assert.equal(new URL(page.url()).pathname, to);
  }
});

test('sharing links: every link on these pages opens a page', async () => {
  const links = new Set();
  for (const [url] of PAGES) {
    await visit(page, host.url, url);
    for (const href of await page.locator('#page a[data-link]').evaluateAll(list => list.map(a => a.getAttribute('href')))) if (!href.includes('/preview/')) links.add(href);
  }
  assert.ok(links.size > 20, links.size);
  const missing = [];
  for (const href of links) {
    await visit(page, host.url, href);
    if (/^Page (not found|could not be loaded)/.test(await page.title())) missing.push(href);
  }
  assert.deepEqual(missing, []);
});

test('no console error and no stray "null", "undefined" or "NaN" on any of these pages', () => {
  for (const p of pages) assert.deepEqual([p.morselog.errors, p.morselog.strays], [[], []]);
});
