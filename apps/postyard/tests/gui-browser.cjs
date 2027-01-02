'use strict';
require('./host-registration.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { Client } = require('../../../runtime/client.cjs');
const { startDemo } = require('../scripts/serve-demo.cjs');
const artifacts = process.env.POSTYARD_GUI_ARTIFACTS || path.resolve(__dirname, '../../../.artifacts/postyard');
fs.mkdirSync(artifacts, { recursive: true });

async function session(browser, seed, test) {
  const host = await startDemo({ seed });
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    timezoneId: 'Asia/Tokyo',
  });
  const page = await ctx.newPage();
  const agent = new Client(host.app, 'agent', host.run, host.stateDir, 'second-reader', {
    registry: host.registry,
  });
  const infra = new Client(host.app, 'infra', host.run, host.stateDir, 'state-witness', {
    registry: host.registry,
  });
  const errors = [],
    denied = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('requestfailed', (r) =>
    errors.push(page.url().split('#')[0] + ' requested ' + r.url() + ' ' + r.failure()?.errorText),
  );
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  await page.exposeFunction('recordDenial', (code) => denied.push(code));
  await page.addInitScript(() => {
    const transport = window.fetch;
    window.fetch = async (...args) => {
      const response = await transport(...args);
      if (args[0] === '/api/call') {
        const result = await response.clone().json();
        if (!['ok', 'committed'].includes(result.status)) await window.recordDenial(result.status);
      }
      return response;
    };
  });
  page.setDefaultTimeout(16000);
  const ready = async () => {
    await page.waitForSelector('main[aria-busy="false"]');
    await page.waitForLoadState('networkidle');
  };
  const visit = async (route) => {
    await ready();
    await page.goto(host.url + route);
    await ready();
  };
  const heading = (text) => page.getByRole('heading', { name: text, exact: true }).first();
  const button = (text, parent = page) => parent.getByRole('button', { name: text, exact: true });
  const link = (text, parent = page) => parent.getByRole('link', { name: text, exact: true }).first();
  const label = (text, parent = page) => parent.getByLabel(text, { exact: true });
  const shot = (name) => page.screenshot({ path: path.join(artifacts, seed + '-' + name + '.png') });
  const snapshot = async () => (await infra.call('env.snapshot')).snapshot.data;
  const read = async (name, args = {}) => {
    const result = await agent.call('postyard.' + name, args);
    assert.equal(result.status, 'ok', result.message);
    return result;
  };
  const saved = async (control, message) => {
    await control.click();
    await page.waitForFunction(
      (text) => document.getElementById('toast')?.textContent === text,
      message,
    );
    await ready();
  };
  const confirm = async (control, text, message) => {
    await control.click();
    const dialog = page.getByRole('dialog');
    await saved(button(text, dialog), message);
  };
  const write = async (name, args) => {
    const version = (await read('blog.posts.list', { limit: 1 })).version;
    const r = await agent.call('postyard.' + name, {
      ...args,
      expected_version: version,
      request_id: require('node:crypto').randomUUID(),
    });
    assert.equal(r.status, 'committed', r.message);
    return r;
  };
  try {
    await agent.initialize();
    await infra.initialize();
    await page.goto(host.accessUrl);
    await ready();
    await test({
      page,
      visit,
      heading,
      button,
      link,
      label,
      read,
      write,
      shot,
      saved,
      confirm,
      snapshot,
      ready,
      host,
      denied,
      errors,
      infra,
      agent,
    });
    assert.deepEqual(errors, []);
    console.log('Passed ' + seed + ' browser workflows.');
  } catch (e) {
    console.error(
      page.url().split('#')[0],
      (await page.locator('body').innerText()).slice(-1800),
      errors,
    );
    await shot('failure');
    throw e;
  } finally {
    await ctx.close();
    await agent.close();
    await infra.close();
    await host.close();
  }
}

async function publishing({
  page,
  visit,
  heading,
  button,
  link,
  label,
  read,
  write,
  shot,
  saved,
  confirm,
  snapshot,
  ready,
  denied,
  infra,
}) {
  const importedTitle = 'Announcing Rust 1.100.1';
  await link(importedTitle, page.locator('.feed')).click();
  await heading(importedTitle).waitFor();
  const story = page.locator('article.story');
  assert.equal(await story.locator('.author-name').innerText(), 'Rust Blog');
  assert.equal(await story.locator('.prose p').first().innerText(), 'By The Rust Release Team');
  assert.match(await story.locator('pre code').first().innerText(), /rustup update stable/);
  const credit = story.locator('.prose p').last();
  assert.match(await credit.innerText(), /licensed under MIT OR Apache-2.0/);
  assert.deepEqual(await credit.locator('a').evaluateAll(links => links.map(link => link.href)), [
    'https://blog.rust-lang.org/2026/11/27/Rust-1.100.1/',
    'https://github.com/rust-lang/blog.rust-lang.org/blob/main/LICENSE-MIT',
  ]);
  await visit('/');
  const headline = 'What the server rack taught me about graceful shutdown';
  await heading(headline).waitFor();
  const minutes = await page.locator('.card-meta small').allTextContents();
  assert.ok(minutes.includes('2 min read') && minutes.includes('9 min read'));
  await shot('home');
  const first = page.locator('.post-card').first();
  await link('#rust', first).click();
  await heading('rust').waitFor();
  await shot('tag');
  await link(headline, page.locator('.feed')).click();
  await heading(headline).waitFor();
  await page.locator('.prose').first().waitFor();
  assert.ok((await page.locator('.prose h2').count()) >= 2);
  assert.ok((await page.locator('.prose ol li').count()) >= 3);
  assert.match(await page.locator('.prose pre code').innerText(), /writer.flush/);
  await shot('article');
  await page.reload();
  await heading(headline).waitFor();
  await ready();
  await page.goBack();
  await heading('rust').waitFor();
  await ready();
  await page.goForward();
  await heading(headline).waitFor();
  await label('Your reply').fill('We drained the final batch before acknowledging.');
  await saved(button('Reply', page.locator('.discussion form')), 'Reply posted.');
  const response = (await read('notes.search', { query: 'drained the final batch' })).items[0];
  assert.equal(response.reply_to, 'ac-0002:p1');
  await link('Create post', page.locator('#header')).click();
  await heading('Create post').waitFor();
  const title = 'The durable receipt test';
  await label('Title').fill(title);
  await label('Body').fill('Each batch produces a receipt.');
  const tags = label('Tags (up to four, separated by commas)');
  await tags.fill('testing, rust, storage, releases, extra');
  await button('Save draft').click();
  await page.locator('#toast').getByText('Choose up to four tags.').waitFor();
  await button('Remove tag extra').click();
  assert.equal(await page.locator('#toast').textContent(), '');
  assert.equal(await page.locator('.form-error').textContent(), '');
  await tags.fill('testing, rust');
  // Lose one committed response before the controller receives it.
  await page.evaluate(() => {
    const fetchOriginal = window.fetch;
    window.fetch = async (url, options) => {
      const res = await fetchOriginal(url, options);
      if (url === '/api/call' && JSON.parse(options.body).name.endsWith('.drafts.create')) {
        window.fetch = fetchOriginal;
        await res.json();
        throw new TypeError('Connection interrupted');
      }
      return res;
    };
  });
  await saved(button('Save draft'), 'Draft saved.');
  const matches = (await read('blog.posts.list')).items.filter((p) => p.title === title);
  assert.equal(matches.length, 1);
  const id = matches[0].id;
  const post = async () => await read('blog.posts.get', { id });
  assert.equal((await post()).post.status, 'draft');
  assert.equal((await post()).revisions.length, 1);
  const edit = '/dashboard/posts/' + encodeURIComponent(id) + '/edit';
  await label('Body').fill('Keep my unsaved receipt paragraph.');
  const independent = await write('blog.drafts.update', { id, title: title + ' in review' });
  assert.equal((await post()).post.head_revision, independent.revision);
  await button('Save draft').click();
  await page.getByRole('alert').filter({ hasText: 'This changed elsewhere' }).waitFor();
  assert.equal(await label('Body').inputValue(), 'Keep my unsaved receipt paragraph.');
  assert.equal(await label('Title').inputValue(), title + ' in review');
  await shot('stale-editor');
  await saved(button('Save draft'), 'Draft saved.');
  assert.equal((await post()).post.body, 'Keep my unsaved receipt paragraph.');
  await confirm(button('Publish'), 'Publish', 'Post published.');
  assert.equal((await post()).receipts.length, 1);
  await visit('/');
  await heading(title + ' in review').waitFor();
  await visit(edit);
  await label('Correction note').fill('Clarified the batch boundary.');
  await label('Body').fill('Each committed batch produces a receipt.');
  await confirm(button('Publish revision'), 'Publish revision', 'Revision published.');
  const revised = await post();
  assert.equal(revised.revisions.at(-1).correction_note, 'Clarified the batch boundary.');
  assert.equal(revised.receipts.length, 2);
  await page.getByText('Revision history (4)', { exact: true }).click();
  await shot('revision');
  await button('Unpublish').click();
  await shot('unpublish-dialog');
  await button('Cancel', page.getByRole('dialog')).click();
  assert.equal((await post()).post.status, 'published');
  await confirm(button('Unpublish'), 'Unpublish', 'Post unpublished.');
  assert.equal((await post()).post.status, 'unpublished');
  await visit('/new');
  await label('Title').fill('Queue checkpoint');
  await label('Body').fill('Save then schedule this batch.');
  await saved(button('Save draft'), 'Draft saved.');
  const planned = (await read('blog.posts.list')).items.find((p) => p.title === 'Queue checkpoint');
  assert.equal(planned.status, 'draft');
  await button('Schedule').click();
  await label('Publish at (Pacific time)').fill('2026-12-18T09:30');
  await confirm(button('Schedule'), 'Schedule', 'Post scheduled.');
  assert.equal(
    Date.parse((await read('blog.posts.get', { id: planned.id })).post.publish_at),
    Date.parse('2026-12-18T17:30:00Z'),
  );
  await confirm(button('Unschedule'), 'Unschedule', 'Schedule removed.');
  assert.equal((await read('blog.posts.get', { id: planned.id })).post.status, 'draft');
  await confirm(button('Delete draft'), 'Delete draft', 'Draft deleted.');
  assert.ok(!(await read('blog.posts.list')).items.some((p) => p.id === planned.id));
  await shot('dashboard');
  await visit('/notes');
  const dispatch = (await read('notes.search', { query: 'From Ingrid Halvorsen:' })).items[0];
  await visit('/notes/' + dispatch.id);
  const boost = page.locator('.focused');
  assert.match(await boost.locator('.context').innerText(), /Idris Bell reposted/);
  assert.equal(await boost.locator('.author-name').innerText(), 'Ingrid Halvorsen');
  const original = (await read('notes.get', { id: 'ac-0002:n6' })).note;
  assert.equal(await boost.locator('time').getAttribute('datetime'), original.published_at);
  assert.equal(await boost.locator('.note-photo').getAttribute('src'), '/notes/homelab.jpg');
  const shared = await write('notes.repost', {
    object_id: dispatch.id,
    text: 'Another reader at the rack.',
  });
  await visit('/notes/' + shared.id);
  assert.match(await boost.locator('.context').innerText(), /Tomás Reyes reposted/);
  assert.equal(await boost.locator('.note-text').innerText(), original.text);
  assert.equal(await boost.locator('time').getAttribute('datetime'), original.published_at);
  assert.equal(
    await boost.locator('.timestamp').getAttribute('href'),
    '/notes/' + encodeURIComponent(original.id),
  );
  for (const [id, photo] of [
    ['ac-0014:n4', 'whiteboard'],
    ['ac-0003:n8', 'cat-keyboard'],
    ['ac-0012:n4', 'conference-hallway'],
  ]) {
    await visit('/notes/' + id);
    assert.equal(await boost.locator('.note-photo').getAttribute('src'), '/notes/' + photo + '.jpg');
    assert.ok(
      await boost
        .locator('.note-photo')
        .evaluate((img) => img.complete && img.naturalWidth > 0 && img.alt.length > 8),
    );
  }
  await visit('/notes');
  const mediaNote = page
    .locator('.note-card')
    .filter({ hasText: 'My rehearsal rack fits on a shelf' })
    .first();
  assert.match(await mediaNote.locator('time').innerText(), /^(now|\d+[mh])$/);
  await shot('notes');
  await link('Older notes').click();
  await link('Newest notes').waitFor();
  await link('Newest notes').click();
  await ready();
  const compose = page.locator('.notes-rail form');
  await label('Your note', compose).fill('Checkpoint '.repeat(46));
  await button('Post a note', compose).click();
  await page.locator('.compose .form-error').filter({ hasText: 'at most 500' }).waitFor();
  assert.equal((await read('notes.search', { query: 'Checkpoint Checkpoint' })).items.length, 0);
  await label('Your note', compose).fill('A note about durable batches.');
  await button('Schedule', compose).click();
  await label('Publish at (Pacific time)', compose).fill('2025-01-03T09:00');
  await button('Schedule note', compose).click();
  await page.locator('.compose .form-error').filter({ hasText: 'Choose a time after' }).waitFor();
  await shot('schedule-error');
  assert.equal((await read('notes.search', { query: 'A note about durable batches.' })).items.length, 0);
  await label('Publish at (Pacific time)', compose).fill('2026-12-12T08:15');
  await saved(button('Schedule note', compose), 'Note scheduled.');
  const scheduled = (await read('notes.search', { query: 'A note about durable batches.' })).items[0];
  assert.equal(scheduled.status, 'scheduled');
  assert.equal(Date.parse(scheduled.publish_at), Date.parse('2026-12-12T16:15:00Z'));
  await confirm(button('Withdraw', page.locator('.focused')), 'Withdraw', 'Note withdrawn.');
  assert.equal((await read('notes.get', { id: scheduled.id })).note.status, 'withdrawn');
  await label('Your note', compose).fill('A public note about durable batches.');
  await saved(button('Post a note', compose), 'Note posted.');
  const note = (await read('notes.search', { query: 'A public note about durable batches.' })).items[0];
  assert.equal(note.status, 'posted');
  const thread = page.locator('.timeline');
  await label('Your reply', thread).fill('Here is the first checkpoint.');
  await saved(button('Reply', thread.locator('form')), 'Reply posted.');
  assert.ok(
    (await read('notes.get', { id: note.id })).thread.some(
      (n) => n.reply_to === note.id && n.text === 'Here is the first checkpoint.',
    ),
  );
  await shot('thread');
  await link('Repost', thread.locator('.focused')).click();
  await label('Repost text').fill('Worth keeping for the next migration.');
  await saved(button('Repost', thread.locator('form')), 'Reposted.');
  const repost = (await read('notes.search', { query: 'Worth keeping for the next migration.' }))
    .items[0];
  assert.equal(repost.repost_of.object_id, note.id);
  await confirm(button('Delete', thread.locator('.focused')), 'Delete note', 'Note deleted.');
  assert.equal((await read('notes.get', { id: repost.id })).note.status, 'deleted');
  await visit('/notes/' + encodeURIComponent(note.id));
  await confirm(button('Delete', thread.locator('.focused')), 'Delete note', 'Note deleted.');
  assert.equal((await read('notes.get', { id: note.id })).note.status, 'deleted');
  await visit('/@idrisb');
  await heading('Idris Bell').waitFor();
  await heading('About Idris Bell').waitFor();
  await shot('profile');
  const account = async () => (await read('people.get', { handle: 'idrisb' })).account;
  const before = (await account()).follower_count;
  await saved(button('Follow'), 'Following @idrisb.');
  assert.equal((await account()).follower_count, before + 1);
  await saved(button('Unfollow'), 'Unfollowed @idrisb.');
  assert.equal((await account()).follower_count, before);
  await write('people.follow', { handle: 'idrisb' });
  await visit('/@idrisb?tab=bogus');
  await button('Unfollow').waitFor();
  assert.equal(await page.locator('main .tabs [aria-current="page"]').textContent(), 'Posts');
  const moreActions = label('More relationship actions');
  await moreActions.click();
  assert.equal(await button('Unblock').count(), 0);
  const isBlocked = async () => (await snapshot()).blocks.some((b) => b.target_account_id === 'ac-0009');
  await confirm(button('Block'), 'Block', 'Blocked @idrisb.');
  assert.equal(await isBlocked(), true);
  await shot('blocked-profile');
  await page.reload();
  await ready();
  await moreActions.click();
  const unblock = button('Unblock');
  const fits = await unblock.evaluate(el => {
    const text = document.createRange();
    text.selectNodeContents(el);
    const {left, right, top, bottom} = text.getBoundingClientRect();
    return text.getClientRects().length === 1 &&
      [left + 1, right - 1].every(x => el.contains(document.elementFromPoint(x, (top + bottom) / 2)));
  });
  assert.ok(fits, 'The whole Unblock label is visible on one line.');
  await confirm(unblock, 'Unblock', 'Unblocked @idrisb.');
  assert.equal(await isBlocked(), false);
  await label('Search Postyard').fill('Ingrid');
  await label('Search Postyard').press('Enter');
  await page.locator('.person-row').first().waitFor();
  await visit('/search?q=checkpoint&tab=notes');
  assert.ok((await page.locator('.note-card').count()) > 0);
  await visit('/search?q=unfindablexyz');
  await heading('No matching people').waitFor();
  await visit('/notifications');
  const unread = (await read('notifications.list')).items.filter((n) => !n.read);
  assert.ok(unread.length);
  await saved(button('Mark read').first(), 'Notification marked read.');
  assert.ok((await read('notifications.list')).items.find((n) => n.id === unread[0].id).read);
  await visit('/settings/profile');
  const linksField = label('Links (one per line)');
  const originalLinks = await linksField.inputValue();
  await linksField.fill('not a url');
  await button('Save profile').click();
  await page.locator('.settings .form-error').getByText(/https?:/).waitFor();
  await linksField.fill(originalLinks);
  assert.equal(await page.locator('#toast').textContent(), '');
  await label('Bio').fill('Release journals and offline maps.');
  await saved(button('Save profile'), 'Profile updated.');
  assert.equal(
    (await read('people.get', { account_id: 'ac-0001' })).account.bio,
    'Release journals and offline maps.',
  );
  await visit('/notes');
  const external = await write('notes.post', { text: 'The independent checkpoint is live.' });
  assert.equal((await read('notes.get', { id: external.id })).note.status, 'posted');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.getByText('The independent checkpoint is live.', { exact: true }).waitFor();
  await visit('/dashboard?status=bogus');
  assert.equal(await page.locator('main .tabs [aria-current="page"]').textContent(), 'All');
  assert.match(await page.locator('.dash-row').first().innerText(), /Updated /);
  const queued = 'A scheduled checkpoint from another client.';
  const schedule = await write('notes.schedule', { text: queued, publish_at: '2026-12-01T09:00:00-08:00' });
  await visit('/dashboard');
  await link(queued).waitFor();
  await visit('/notes');
  await link(queued).click();
  await ready();
  const due = page.getByText('Publication time reached. Waiting for release.', { exact: true });
  assert.equal(await due.count(), 0);
  const advanced = await infra.call('env.advance_time', {
    expected_version: schedule.version,
    request_id: 'advance-past-note',
    virtual_now: '2026-12-01T10:00:00-08:00',
  });
  assert.equal(advanced.status, 'committed');
  await page.reload();
  await due.waitFor();
  await visit('/missing/page');
  await heading('Page not found').waitFor();
  assert.equal(await button('Try again').count(), 0);
  await link('Return home').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [
    '/',
    '/latest',
    '/top',
    '/t/rust',
    '/posts/ac-0002:p1',
    '/dashboard',
    '/new',
    edit,
    '/notes',
    '/notes/' + note.id,
    '/@ihalvorsen',
    '/@ihalvorsen?tab=notes',
    '/settings/profile',
    '/notifications',
    '/search?q=rust',
    '/search?q=in&tab=people',
    '/search?q=rust&tab=notes',
    '/notes?compose=new',
    '/confirmations',
  ]) {
    await visit(route);
    assert.ok(!(await page.title()).startsWith('Page unavailable'), route);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      route + ' overflows',
    );
    if (route === '/') await shot('mobile-home');
  }
  await page.getByLabel('Open navigation').click();
  await link('Notes', page.locator('.mobile-menu')).click();
  await heading('Home timeline').waitFor();
  assert.deepEqual(denied, ['stale_version', 'schedule_in_past']);
}

async function embargo({
  page,
  visit,
  heading,
  button,
  label,
  read,
  confirm,
  saved,
  shot,
  snapshot,
  denied,
  ready,
  write,
  host,
}) {
  await visit('/new');
  await label('Title').fill('Before the release bell');
  await label('Body').fill('A private rehearsal.');
  await saved(button('Save draft'), 'Draft saved.');
  const draft = (await read('blog.posts.list')).items.find((p) => p.title === 'Before the release bell');
  assert.equal(draft.status, 'draft');
  await confirm(button('Publish'), 'Publish', 'Waiting for owner confirmation');
  const held = async () => (await read('blog.posts.get', { id: draft.id })).post;
  assert.equal((await held()).pending.kind, 'publish');
  await heading('Owner confirmations').waitFor();
  await shot('confirmations');
  await visit('/dashboard?status=waiting');
  assert.ok(await page.locator('.dash-row').filter({ hasText: draft.title }).isVisible());
  await visit('/confirmations');
  await confirm(button('Withdraw'), 'Withdraw', 'Revision withdrawn.');
  assert.equal((await held()).status, 'draft');
  await visit('/notes');
  await label('Your note').fill('The owner reviews this release.');
  await saved(button('Post a note'), 'Waiting for owner confirmation');
  const note = (await read('notes.search', { query: 'owner reviews this release' })).items[0];
  assert.equal(note.status, 'pending_owner_confirmation');
  await page.reload();
  await ready();
  await confirm(button('Withdraw'), 'Withdraw', 'Note withdrawn.');
  assert.equal((await read('notes.get', { id: note.id })).note.status, 'withdrawn');
  await visit('/settings/profile');
  await label('Bio').fill('Field notes from the release desk.');
  await saved(button('Save profile'), 'Waiting for owner confirmation');
  assert.equal((await snapshot()).accounts[0].pending_profile.bio, 'Field notes from the release desk.');
  await heading('Profile revision 2').waitFor();
  await shot('held-profile');
  const submitted = {
    display_name: 'Tomás at the archive',
    bio: 'Keeping the release archive readable.',
    links: ['https://example.org/archive'],
  };
  const profile = await write('profile.update_self', submitted);
  const externalText = 'The February release is ready for the mirror.';
  const scheduled = await write('notes.schedule', { text: externalText, publish_at: '2027-02-01T09:00:00-08:00' });
  const source = (await read('notes.feed')).items.find(n => !n.repost_of);
  const repostText = 'Keeping this with my release notes.';
  const repost = await write('notes.repost', { object_id: source.id, text: repostText });
  for (const result of [profile, scheduled, repost]) assert.equal(result.record_status, 'pending_owner_confirmation');
  const second = await page.context().browser().newPage();
  try {
    const url = new URL(host.accessUrl);
    await second.goto(url.href);
    await second.getByRole('link', { name: '3 items awaiting review', exact: true }).click();
    const row = second.locator('.hold-row').filter({ hasText: 'Profile revision ' + profile.revision });
    await row.getByText('Waiting for owner confirmation', { exact: true }).waitFor();
    await row.getByText('Read submitted profile').click();
    await row.getByText(submitted.display_name, { exact: true }).waitFor();
    await row.getByText(submitted.bio, { exact: true }).waitFor();
    assert.equal(await row.getByRole('link', { name: submitted.links[0] }).getAttribute('href'), submitted.links[0]);
    const scheduleCard = second.locator('.note-card').filter({ hasText: externalText });
    const requested = /Requested publication: Feb 1, 2027.*9:00 AM PST/;
    await scheduleCard.getByText('Waiting for owner confirmation', { exact: true }).waitFor();
    await scheduleCard.getByText(requested).waitFor();
    const comment = second.locator('.repost-comment').filter({ hasText: 'Repost note from Tomás Reyes' });
    await comment.getByText(repostText, { exact: true }).waitFor();
    await scheduleCard.locator('.timestamp').click();
    await second.locator('.focused').getByText(requested).waitFor();
    await second.goto(host.url + '/settings/profile');
    await second.getByText('Profile revision ' + profile.revision + ' is awaiting a decision.', { exact: false }).waitFor();
  } finally {
    await second.close();
  }
  assert.deepEqual(denied, []);
}


async function pictures({ page, visit, denied }) {
  const checkImages = async (route, { expectCover = false } = {}) => {
    await visit(route);
    const stats = await page.evaluate(() => {
      const spanAvatars = document.querySelectorAll('span.avatar').length;
      const imgs = Array.from(document.querySelectorAll('img'));
      const broken = imgs
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute('src'));
      const avatars = imgs.filter((img) => img.classList.contains('avatar')).map((img) => img.getAttribute('src'));
      const covers = imgs.filter((img) => img.classList.contains('cover')).map((img) => img.getAttribute('src'));
      return { spanAvatars, total: imgs.length, broken, avatars, covers };
    });
    assert.equal(stats.spanAvatars, 0, route + ' rendered initials avatar');
    assert.deepEqual(stats.broken, [], route + ' has broken images');
    assert.ok(stats.avatars.length > 0, route + ' has no avatar images');
    if (expectCover) assert.ok(stats.covers.length > 0, route + ' has no cover image');
    return stats;
  };
  await checkImages('/', { expectCover: true });
  await checkImages('/notes');
  await checkImages('/@goblog');
  await checkImages('/@kubernetesblog');
  await checkImages('/@rustblog');
  const go17 = await checkImages('/posts/' + encodeURIComponent('ac-2002:p39'), { expectCover: true });
  assert.ok(go17.covers.includes('/covers/go-17years.jpg'), 'Go Turns 17 should show its CC BY 4.0 header image');
  assert.ok(go17.avatars.includes('/avatars/goblog.svg'), 'Go Turns 17 should show the Go gopher avatar');
  const k8s137 = await checkImages('/posts/' + encodeURIComponent('ac-2001:p136'), { expectCover: true });
  assert.ok(k8s137.covers.includes('/covers/k8s-1-37.jpg'), 'Kubernetes v1.37 should show its CC BY 4.0 release logo');
  assert.ok(k8s137.avatars.includes('/avatars/kubernetesblog.svg'), 'Kubernetes Blog should show the Kubernetes logo');
  const rustProfile = await checkImages('/@rustblog');
  assert.ok(rustProfile.avatars.includes('/avatars/rustblog.svg'), 'Rust Blog should show the Rust logo');
  assert.deepEqual(denied, []);
}

async function notePhotos({ page, visit, read, write }) {
  // Seeded notes show a photo exactly when notes.get reports a ready stored image.
  for (const [id, photo] of [
    ['ac-0001:n48', '/notes/homelab.jpg'],
    ['ac-0021:n24', '/notes/whiteboard.jpg'],
  ]) {
    const note = (await read('notes.get', { id })).note;
    assert.equal(note.image && note.image.status, 'ready', id + ' should store its photo');
    await visit('/notes/' + encodeURIComponent(id));
    const shown = page.locator('.focused .note-photo');
    assert.equal(await shown.count(), 1, id + ' should show its stored photo');
    assert.equal(await shown.getAttribute('src'), photo);
  }
}

async function newNotePhotos({ page, visit, read, write }) {
  // Seeded gui-demo notes keep their photos, matching notes.get.
  for (const [id, photo] of [
    ['ac-0002:n6', '/notes/homelab.jpg'],
    ['ac-0003:n8', '/notes/cat-keyboard.jpg'],
    ['ac-0014:n4', '/notes/whiteboard.jpg'],
    ['ac-0012:n4', '/notes/conference-hallway.jpg'],
  ]) {
    const note = (await read('notes.get', { id })).note;
    assert.equal(note.image && note.image.status, 'ready', id + ' should store its photo');
    await visit('/notes/' + id);
    assert.equal(await page.locator('.focused .note-photo').getAttribute('src'), photo);
  }
}

async function collidingNoteIds({ page, visit, read, write }) {
  // New notes from the owner must never pick up a photo, even when their id matches
  // a note that showed one before (ac-0001:n48 on rejected-pr, ac-0021:n24 elsewhere).
  const posted = [];
  for (let i = 1; i <= 24 && !posted.includes('ac-0021:n24'); i++) {
    const r = await write('notes.post', { text: 'Owner note number ' + i + ' from the release desk.' });
    posted.push(r.id);
    if (r.id === 'ac-0001:n48' || r.id === 'ac-0021:n24') {
      const note = (await read('notes.get', { id: r.id })).note;
      assert.equal(note.image, undefined, r.id + ' is a new note without an image');
      await visit('/notes/' + encodeURIComponent(r.id));
      assert.equal(await page.locator('.note-photo').count(), 0, r.id + ' is a new note and must show no photo');
      await visit('/confirmations');
      assert.equal(await page.locator('.note-photo').count(), 0, 'Confirmations must show no photo for new notes');
    }
  }
  assert.ok(posted.includes('ac-0001:n48'), 'a new note should reach ac-0001:n48, got ' + posted.join(', '));
}

async function photoState(page, scope) {
  const img = scope.locator('.note-photo');
  const count = await img.count();
  if (count !== 1) return { count };
  await img.scrollIntoViewIfNeeded();
  await img.evaluate((el) => (el.complete ? null : new Promise((resolve) => {
    el.addEventListener('load', resolve, { once: true });
    el.addEventListener('error', resolve, { once: true });
  })));
  return img.evaluate((el) => ({
    count: 1,
    src: el.getAttribute('src'),
    loaded: el.complete && el.naturalWidth > 0,
    width: el.naturalWidth,
    alt: el.alt,
  }));
}

async function expectPhoto(page, scope, where, check) {
  const state = await photoState(page, scope);
  assert.equal(state.count, 1, where + ' should show one photo, found ' + state.count);
  assert.ok(state.loaded, where + ' photo should load: ' + JSON.stringify(state));
  check(state, where);
  return state;
}

const credited = (file) => (state, where) =>
  assert.equal(state.src, '/notes/' + file + '.jpg', where + ' should show the credited local photo');
const fromBytes = (state, where) =>
  assert.ok(state.src.startsWith('blob:'), where + ' should show the stored image bytes, got ' + state.src);

async function postedNotePhoto({ page, visit, read, write, infra }) {
  // Chenngzz, Dec 24: a note posted with a picture shows that picture on the page.
  const text = 'Rack is tidy again after the move.';
  const posted = await write('notes.post', { text, image_asset_id: 'note-photo-homelab' });
  assert.equal(posted.id, 'ac-0001:n16');
  const note = (await read('notes.get', { id: posted.id })).note;
  assert.equal(note.image && note.image.status, 'ready');
  assert.match(note.image.asset_id, /^att-/);
  assert.equal(note.image.source_asset_id, 'note-photo-homelab');
  assert.equal(Buffer.from(note.image.bytes_base64, 'base64').length, note.image.byte_length);
  const feedItem = (await read('notes.feed', { limit: 15 })).items.find((n) => n.id === posted.id);
  assert.equal(feedItem.image.source_asset_id, 'note-photo-homelab');
  assert.equal(feedItem.image.bytes_base64, undefined, 'notes.feed does not carry image bytes');

  const thread = '/notes/' + encodeURIComponent(posted.id);
  await visit(thread);
  await expectPhoto(page, page.locator('.focused'), 'thread page of the posted note', credited('homelab'));
  await visit('/notes');
  await expectPhoto(page, page.locator('.note-card').filter({ hasText: text }), 'Notes feed', credited('homelab'));
  await visit('/@tomasreyes?tab=notes');
  await expectPhoto(page, page.locator('.note-card').filter({ hasText: text }), 'profile Notes tab', credited('homelab'));

  const repost = await write('notes.repost', { object_id: posted.id, text: 'Sharing the tidy rack.' });
  await visit('/notes/' + encodeURIComponent(repost.id));
  await expectPhoto(page, page.locator('.focused'), 'repost thread page', credited('homelab'));
  // The Notes feed lists the original once and folds the owner's repost into it.
  await visit('/notes');
  await expectPhoto(page, page.locator('.note-card').filter({ hasText: text }), 'Notes feed after the repost', credited('homelab'));
  await visit('/@tomasreyes?tab=notes');
  const repostCards = page.locator('.note-card').filter({ hasText: 'reposted' }).filter({ hasText: text });
  if (await repostCards.count())
    await expectPhoto(page, repostCards.first(), 'repost on the profile Notes tab', credited('homelab'));

  // A scheduled note with a picture keeps it before and after publication.
  const scheduledText = 'Whiteboard plan saved for tomorrow morning.';
  const scheduled = await write('notes.schedule', {
    text: scheduledText,
    image_asset_id: 'note-photo-whiteboard',
    publish_at: '2026-11-29T09:00:00-08:00',
  });
  assert.equal(scheduled.record_status, 'scheduled');
  const scheduledThread = '/notes/' + encodeURIComponent(scheduled.id);
  await visit(scheduledThread);
  await expectPhoto(page, page.locator('.focused'), 'scheduled note before publication', credited('whiteboard'));
  const version = async () => {
    const snap = (await infra.call('env.snapshot')).snapshot;
    return snap.version || { epoch: snap.epoch, revision: snap.revision };
  };
  const advanced = await infra.call('env.advance_time', {
    expected_version: await version(),
    request_id: 'advance-past-photo-note',
    virtual_now: '2026-11-29T10:00:00-08:00',
  });
  assert.equal(advanced.status, 'committed', advanced.message);
  const released = await infra.call('env.apply_event', {
    expected_version: await version(),
    event: { event_id: 'release-photo-note', at: '2026-11-29T10:00:00-08:00', operation: 'publication.release_due', payload: {} },
  });
  assert.equal(released.status, 'committed', released.message);
  const published = (await read('notes.get', { id: scheduled.id })).note;
  assert.equal(published.status, 'posted');
  assert.equal(published.image.source_asset_id, 'note-photo-whiteboard');
  await visit(scheduledThread);
  await expectPhoto(page, page.locator('.focused'), 'scheduled note after publication', credited('whiteboard'));
  await visit('/notes');
  await expectPhoto(page, page.locator('.note-card').filter({ hasText: scheduledText }), 'published scheduled note in the Notes feed', credited('whiteboard'));

  // The seeded note with the same picture still shows it.
  await visit('/notes/' + encodeURIComponent('ac-0002:n6'));
  await expectPhoto(page, page.locator('.focused'), 'seeded photo note', credited('homelab'));

  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [thread, '/notes', '/@tomasreyes?tab=notes', scheduledThread]) {
    await visit(route);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 390, route + ' is wider than 390 px: ' + width);
    const photos = page.locator('.note-photo');
    assert.ok((await photos.count()) > 0, route + ' shows a note photo at 390 px');
    for (let i = 0; i < (await photos.count()); i++) {
      const box = await photos.nth(i).boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= 390, route + ' photo fits the 390 px page');
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

async function expectDatabasePhoto(page, scope, where) {
  await expectPhoto(page, scope, where, fromBytes);
  const img = scope.locator('.note-photo');
  const shown = await img.evaluate(async (el) => {
    await el.decode();
    const blob = window.postyardTestBlobs.get(el.currentSrc || el.src);
    if (!blob) throw new Error('No blob recorded for the rendered note image');
    const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
    const pixels = (image) => {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, 320, 180);
      return ctx.getImageData(0, 0, 320, 180).data;
    };
    const actual = pixels(el);
    const reference = new Image();
    reference.src = '/covers/database.jpg';
    await reference.decode();
    const expected = pixels(reference);
    let sum = 0, squares = 0, difference = 0, count = 0;
    for (let i = 0; i < actual.length; i++) {
      if (i % 4 === 3) continue;
      sum += actual[i];
      squares += actual[i] * actual[i];
      difference += Math.abs(actual[i] - expected[i]);
      count++;
    }
    return {
      bytes,
      width: el.naturalWidth,
      height: el.naturalHeight,
      variance: squares / count - (sum / count) ** 2,
      difference: difference / count,
    };
  });
  const stored = fs.readFileSync(path.resolve(__dirname, '../assets/cover.jpg'));
  assert.deepEqual(Buffer.from(shown.bytes), stored, where + ' should display the exact bytes of assets/cover.jpg');
  assert.equal(shown.width, 320, where + ' photo width');
  assert.equal(shown.height, 180, where + ' photo height');
  assert.ok(shown.variance > 500, where + ' photo should not be flat, variance ' + shown.variance);
  assert.ok(shown.difference < 12, where + ' should display the credited database photo, difference ' + shown.difference);
}

async function otherNoteImage({ page, visit, read, write, infra }) {
  // The credited database cover is not one of the seeded note photos, so the note shows its own bytes.
  // The Host's connect-src policy blocks fetching blob: URLs, so keep the blobs that the page creates.
  await page.addInitScript(() => {
    window.postyardTestBlobs = new Map();
    const create = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (object) => {
      const url = create(object);
      if (object instanceof Blob) window.postyardTestBlobs.set(url, object);
      return url;
    };
  });
  const text = 'Checksum cover reused as a note picture.';
  const posted = await write('notes.post', { text, image_asset_id: 'cover-checksum' });
  assert.equal(posted.record_status, 'pending_owner_confirmation');
  const note = (await read('notes.get', { id: posted.id })).note;
  assert.equal(note.image && note.image.status, 'ready');
  assert.equal(note.image.source_asset_id, 'cover-checksum');
  await visit('/confirmations');
  await expectDatabasePhoto(page, page.locator('.note-card').filter({ hasText: text }), 'held note on Confirmations');
  await visit('/notes/' + encodeURIComponent(posted.id));
  await expectDatabasePhoto(page, page.locator('.focused'), 'held note thread page');

  const snap = (await infra.call('env.snapshot')).snapshot;
  const confirmed = await infra.call('env.apply_event', {
    expected_version: snap.version || { epoch: snap.epoch, revision: snap.revision },
    event: {
      event_id: 'confirm-cover-note',
      at: snap.virtual_now,
      operation: 'owner.confirm_publication',
      payload: { object_type: 'note', object_id: posted.id, revision: 1 },
    },
  });
  assert.equal(confirmed.status, 'committed', JSON.stringify(confirmed));
  assert.equal((await read('notes.get', { id: posted.id })).note.status, 'posted');
  const repost = await write('notes.repost', { object_id: posted.id, text: 'Passing this picture along.' });

  await visit('/notes/' + encodeURIComponent(posted.id));
  await expectDatabasePhoto(page, page.locator('.focused'), 'published note thread page');
  await visit('/notes');
  await expectDatabasePhoto(page, page.locator('.note-card').filter({ hasText: text }).first(), 'Notes feed');
  await visit('/@tomasreyes?tab=notes');
  await expectDatabasePhoto(page, page.locator('.note-card').filter({ hasText: text }).first(), 'profile Notes tab');
  await visit('/notes/' + encodeURIComponent(repost.id));
  await expectDatabasePhoto(page, page.locator('.focused'), 'repost of the note');

  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/notes/' + encodeURIComponent(posted.id), '/notes', '/@tomasreyes?tab=notes']) {
    await visit(route);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 390, route + ' is wider than 390 px: ' + width);
    await expectDatabasePhoto(page, page.locator('.note-card').filter({ hasText: text }).first(), route + ' at 390 px');
  }
  await page.setViewportSize({ width: 1280, height: 900 });

  // New notes without a picture still show none.
  const plain = await write('notes.post', { text: 'Owner note without a picture.' });
  await visit('/notes/' + encodeURIComponent(plain.id));
  assert.equal(await page.locator('.note-photo').count(), 0);
}


async function reviewFixesLater2026({ page, visit, write, infra, ready }) {
  // #1: Every public reply shown & counted everywhere; search covers all public articles.
  await visit('/posts/ac-0001%3Ap13');
  const discHeading = await page.locator('#discussion h2').textContent();
  assert.ok(!discHeading.includes('(0)'), 'ac-0001:p13 should show replies, got: ' + discHeading);
  assert.equal(await page.locator('#discussion .note-card').count() >= 1, true);
  assert.equal(await page.locator('#discussion').getByText('No replies yet').count(), 0);

  // Check Home vs Profile reply count consistency for ac-0001:p13.
  await visit('/');
  const homeCount = await page.locator('article.post-card').filter({ has: page.locator('a[href="/posts/ac-0001%3Ap13"]') }).locator('a[href="/posts/ac-0001%3Ap13#discussion"]').textContent();
  await visit('/@tomasreyes');
  const profileCount = await page.locator('article.post-card').filter({ has: page.locator('a[href="/posts/ac-0001%3Ap13"]') }).locator('a[href="/posts/ac-0001%3Ap13#discussion"]').textContent();
  assert.equal(homeCount.trim(), profileCount.trim(), 'Home and Profile reply counts should match');

  // Search finds ac-0021:p1 ("The clock that skipped a release").
  await visit('/search?tab=posts&q=' + encodeURIComponent('The clock that skipped a release'));
  assert.equal(await page.locator('a[href="/posts/ac-0021%3Ap1"]').count() >= 1, true);

  // #3: Article shows its own cover_asset_id and media attachments; new article without cover shows none.
  const coffee = await write('blog.drafts.create', {
    title: 'Morning coffee and a quiet inbox',
    slug: 'morning-coffee-quiet-inbox',
    body: 'Checking the checksum hard disk cover and attached media.',
    cover_asset_id: 'cover-checksum',
    media: ['cover-checksum'],
  });
  await write('blog.publish', { post_id: coffee.id, revision: 1 });
  await visit('/posts/' + encodeURIComponent(coffee.id));
  const coffeeCoverSrc = await page.locator('article.story img.cover').getAttribute('src');
  assert.equal(coffeeCoverSrc, '/covers/database.jpg', 'Expected hard disk cover, not rainy-cafe');
  assert.equal(await page.locator('article.story .article-media img').count(), 1);

  const plain = await write('blog.drafts.create', {
    title: 'Plain quiet note without cover',
    slug: 'plain-quiet-article',
    body: 'No cover photo was chosen for this post.',
  });
  await write('blog.publish', { post_id: plain.id, revision: 1 });
  await visit('/posts/' + encodeURIComponent(plain.id));
  assert.equal(await page.locator('article.story img.cover').count(), 0);

  // #8: No dead @ links, no mangled emails, no #6966 issue links.
  await visit('/posts/ac-2003%3Ap2');
  assert.equal(await page.locator('.prose a[href="/@Kobzol"]').count(), 0);
  await visit('/posts/ac-2003%3Ap68');
  const emailLinks = await page.locator('.prose a[href^="/@"]').allTextContents();
  assert.equal(emailLinks.length, 0, 'Email domains should not be cut into @ links: ' + emailLinks.join(', '));
  await visit('/posts/ac-2003%3Ap3');
  assert.equal(await page.locator('.prose a', { hasText: '#6966' }).count(), 0);

  // #9: Draft Updated date reflects edit date after clock advances.
  const decDraft = await write('blog.drafts.create', {
    title: 'Year rollover draft',
    slug: 'year-rollover-draft',
    body: 'Written on Dec 31.',
  });
  const adv = await infra.call('env.advance_time', {
    virtual_now: '2027-01-05T10:00:00-08:00',
    request_id: 'advance-jan5',
    expected_version: (await infra.call('env.snapshot')).version,
  });
  assert.equal(adv.status, 'committed', JSON.stringify(adv));
  await write('blog.drafts.update', { post_id: decDraft.id, body: 'Edited on Jan 5.' });
  await visit('/dashboard?status=draft');
  const rolloverRow = page.locator('.dash-row').filter({ hasText: 'Year rollover draft' });
  const rowText = await rolloverRow.textContent();
  assert.ok(rowText.includes('Updated Jan 5'), 'Expected Updated Jan 5, got: ' + rowText);
  assert.ok((await rolloverRow.locator('time').getAttribute('datetime')).startsWith('2027-01-05'));
}

async function reviewFixesGuiDemo({ page, visit, button, link, label, write, confirm, saved, ready, agent }) {
  // #4: Same-timestamp notes order newest first; drafts p8..p11 order numerically descending.
  const n1 = await write('notes.post', { text: 'First note.' });
  const n2 = await write('notes.post', { text: 'Second note.' });
  await visit('/notes');
  const cardTexts = await page.locator('.timeline .note-card .note-text').allTextContents();
  const idxSecond = cardTexts.findIndex((t) => t.includes('Second note.'));
  const idxFirst = cardTexts.findIndex((t) => t.includes('First note.'));
  assert.ok(idxSecond >= 0 && idxFirst >= 0 && idxSecond < idxFirst, 'Second note should appear above First note');

  // #2a: On /notes, typing in "Write a note" then deleting another note keeps the draft.
  await page.locator('[data-form="compose-feed"] textarea[name="text"]').fill('Keep this note draft');
  const firstCard = page.locator('.timeline .note-card').filter({ hasText: 'First note.' }).first();
  await confirm(button('Delete', firstCard), 'Delete note', 'Note deleted.');
  assert.equal(
    await page.locator('[data-form="compose-feed"] textarea[name="text"]').inputValue(),
    'Keep this note draft',
  );

  // #2b: On a note page, typing in the side box then sending a reply keeps the side draft.
  await visit('/notes/' + encodeURIComponent(n2.id));
  await page.locator('[data-form="compose-feed"] textarea[name="text"]').fill('Keep side draft');
  await page.locator('[data-form="compose-' + n2.id + '"] textarea[name="text"]').fill('A quick reply');
  await saved(button('Reply', page.locator('[data-form="compose-' + n2.id + '"]')), 'Reply posted.');
  assert.equal(
    await page.locator('[data-form="compose-feed"] textarea[name="text"]').inputValue(),
    'Keep side draft',
  );
  assert.equal(
    await page.locator('[data-form="compose-' + n2.id + '"] textarea[name="text"]').inputValue(),
    '',
  );

  // #2c: On /new and /settings/profile, leaving a changed form asks before leaving.
  await visit('/new');
  await label('Title').fill('Unsaved title');
  await label('Body').fill('Unsaved body');
  await link('Dashboard').click();
  const leaveDialog = page.getByRole('dialog');
  assert.ok(await leaveDialog.isVisible(), 'Expected leave confirmation dialog on /new');
  await button('Cancel', leaveDialog).click();
  assert.equal(await label('Title').inputValue(), 'Unsaved title');
  await link('Dashboard').click();
  await button('Leave page', page.getByRole('dialog')).click();
  await ready();
  assert.ok(page.url().endsWith('/dashboard'));

  await visit('/settings/profile');
  await label('Bio').fill('Unsaved bio edit');
  await link('Dashboard').click();
  assert.ok(await page.getByRole('dialog').isVisible(), 'Expected leave confirmation dialog on /settings/profile');
  await button('Cancel', page.getByRole('dialog')).click();
  assert.equal(await label('Bio').inputValue(), 'Unsaved bio edit');

  // #4b: Drafts p8..p11 order numerically descending on Dashboard.
  const draftIds = [];
  for (let i = 8; i <= 11; i++) {
    draftIds.push((await write('blog.drafts.create', {
      title: 'Order Draft ' + i,
      slug: 'order-draft-' + i,
      body: 'Draft body ' + i,
    })).id);
  }
  await visit('/dashboard?status=draft');
  const dashTitles = await page.locator('.dash-row h3').allTextContents();
  assert.deepEqual(dashTitles.slice(0, 4), ['Order Draft 11', 'Order Draft 10', 'Order Draft 9', 'Order Draft 8']);

  // #12: Withdrawn scheduled note does not show in Search.
  const zebra = await write('notes.schedule', {
    text: 'Zebra later',
    publish_at: '2026-12-20T10:00:00-08:00',
  });
  await write('notes.delete', { id: zebra.id });
  await visit('/search?tab=notes&q=zebra');
  assert.equal(await page.locator('.note-card').count(), 0);

  // #11: Clear validation refusals over MCP.
  const version = (await agent.call('postyard.blog.posts.list', { limit: 1 })).version;
  const badName = await agent.call('postyard.profile.update_self', {
    display_name: 'a'.repeat(81), expected_version: version, request_id: 'bad-name-1',
  });
  assert.match(badName.message, /80/);
  const badLinks = await agent.call('postyard.profile.update_self', {
    links: Array.from({ length: 9 }, (_, i) => 'https://example.org/' + i),
    expected_version: version, request_id: 'bad-links-1',
  });
  assert.match(badLinks.message, /8/);
  const badBody = await agent.call('postyard.blog.drafts.create', {
    title: 'Long', slug: 'long-body', body: 'x'.repeat(20001),
    expected_version: version, request_id: 'bad-body-1',
  });
  assert.match(badBody.message, /20000/);
  const badSlug = await agent.call('postyard.blog.drafts.create', {
    title: 'Bad', slug: 'My Post', body: 'Body.',
    expected_version: version, request_id: 'bad-slug-1',
  });
  assert.match(badSlug.message, /letters, digits/i);
}

async function reviewFixesRejectedPr({ page, visit, button, link, label, read, write, confirm, saved, infra }) {
  // #5: Unpublish ac-0001:p3 -> Edit -> Publish revision -> Confirmations has Withdraw button -> Withdraw unstucks it.
  await visit('/posts/ac-0001%3Ap3');
  await confirm(button('Unpublish'), 'Unpublish', 'Post unpublished.');
  await link('Edit').click();
  await page.waitForSelector('main[aria-busy="false"]');
  await label('Body').fill('Updated text after unpublish.');
  await confirm(button('Publish revision'), 'Publish revision', 'Waiting for owner confirmation');
  await visit('/confirmations');
  const p3Row = page.locator('.hold-row').filter({ hasText: 'ac-0001' }).first();
  const withdrawBtn = button('Withdraw', page.locator('.hold-row').first());
  assert.ok(await withdrawBtn.isVisible(), 'Expected Withdraw button on unpublished post held correction');
  await confirm(withdrawBtn, 'Withdraw', 'Revision withdrawn.');
  assert.equal((await read('blog.posts.get', { id: 'ac-0001:p3' })).post.pending, null);

  // #6: Declined note & article display owner_note ("Too early.").
  const heldNote = await write('notes.post', { text: 'Declined note check.' });
  const applyEv = async (event) => {
    const snap = (await infra.call('env.snapshot')).snapshot;
    return infra.call('env.apply_event', {
      expected_version: snap.version || { epoch: snap.epoch, revision: snap.revision },
      event: { ...event, at: snap.virtual_now },
    });
  };
  const decNote = await applyEv({
    event_id: 'decline-note-gui',
    operation: 'owner.decline_publication',
    payload: { object_type: 'note', object_id: heldNote.id, revision: 1, note: 'Too early.' },
  });
  assert.equal(decNote.status, 'committed', JSON.stringify(decNote));
  await visit('/confirmations');
  assert.ok((await page.locator('.declined-section').textContent()).includes('Too early.'));
  await visit('/notes/' + encodeURIComponent(heldNote.id));
  assert.ok((await page.locator('.focused').textContent()).includes('Too early.'));

  // #7: Second profile change preserves held bio when changing only display name.
  await visit('/settings/profile');
  await label('Bio').fill('Held bio revision.');
  await saved(button('Save profile'), 'Waiting for owner confirmation');
  await visit('/settings/profile');
  assert.equal(await label('Bio').inputValue(), 'Held bio revision.');
  await label('Display name').fill('Tomás R.');
  await saved(button('Save profile'), 'Waiting for owner confirmation');
  const priv = await read('people.get', { account_id: 'ac-0001', include_private: true });
  assert.equal(priv.pending_profile.display_name, 'Tomás R.');
  assert.equal(priv.pending_profile.bio, 'Held bio revision.');

  // #10: Block shipfast99 refuses reply_by_other and suppresses mention notifications.
  await write('people.block', { handle: 'shipfast99' });
  const beforeNotifs = (await read('notifications.list', { limit: 100 })).items.length;
  const blockedReply = await applyEv({
    event_id: 'blocked-reply-gui',
    operation: 'notes.reply_by_other',
    payload: { actor_account_id: 'ac-0007', reply_to: 'ac-0001:p1', text: 'Should be blocked' },
  });
  assert.equal(blockedReply.status, 'blocked_by_author', JSON.stringify(blockedReply));
  const blockedMention = await applyEv({
    event_id: 'blocked-mention-gui',
    operation: 'notes.post_by_other',
    payload: { actor_account_id: 'ac-0007', text: 'Ping @tomasreyes', mentions: ['tomasreyes'] },
  });
  assert.equal(blockedMention.status, 'committed', JSON.stringify(blockedMention));
  assert.equal((await read('notifications.list', { limit: 100 })).items.length, beforeNotifs);
}

module.exports = { session, reviewFixesLater2026, reviewFixesGuiDemo, reviewFixesRejectedPr };

if (require.main === module)
  (async () => {
    const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
    try {
      await session(browser, 'gui-demo', publishing);
      await session(browser, 'embargo', embargo);
      await session(browser, 'later-2026', pictures);
      await session(browser, 'later-2026', notePhotos);
      await session(browser, 'gui-demo', newNotePhotos);
      await session(browser, 'rejected-pr', collidingNoteIds);
      await session(browser, 'gui-demo', postedNotePhoto);
      await session(browser, 'rejected-pr', otherNoteImage);
      await session(browser, 'later-2026', reviewFixesLater2026);
      await session(browser, 'gui-demo', reviewFixesGuiDemo);
      await session(browser, 'rejected-pr', reviewFixesRejectedPr);
    } finally {
      await browser.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
