'use strict';
require('./host-registration.cjs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { session } = require('./gui-browser.cjs');

const LOST = 'Could not reach Postyard. Check your connection and try again.';

// Lets the server apply a write and then drops its answer inside the page.
async function installFaults(page) {
  await page.evaluate(() => {
    const transport = window.fetch;
    const faults = (window.faults = { tool: null, lose: 0, drop: 0, failReads: false, sent: [] });
    window.fetch = async (url, init) => {
      if (url !== '/api/call') return transport(url, init);
      const { name, arguments: args } = JSON.parse(init.body);
      if (!args.request_id) {
        if (faults.failReads) throw new TypeError('Failed to fetch');
        return transport(url, init);
      }
      faults.sent.push({ name, args });
      const hit = name === 'postyard.' + faults.tool;
      if (hit && faults.drop > 0) {
        faults.drop--;
        throw new TypeError('Failed to fetch');
      }
      const response = await transport(url, init);
      if (hit && faults.lose > 0) {
        faults.lose--;
        throw new TypeError('Failed to fetch');
      }
      if (hit && faults.failReadsAfter) {
        faults.failReadsAfter = false;
        faults.failReads = true;
      }
      return response;
    };
  });
}
const faults = (page, patch) => page.evaluate((p) => Object.assign(window.faults, p), patch);
const sent = (page) => page.evaluate(() => window.faults.sent);

async function lostThenRetry(page, tool, press, between) {
  await faults(page, { tool, lose: 2, sent: [] });
  await press();
  await page.waitForFunction((t) => document.getElementById('toast').textContent === t, LOST);
  assert.equal((await sent(page)).filter((s) => s.name === 'postyard.' + tool).length, 2, tool + ' was tried twice');
  if (between) await between();
  await press();
}
async function toastIs(page, ready, text) {
  await page.waitForFunction((t) => document.getElementById('toast').textContent === t, text);
  await ready();
}
async function sameEnvelope(page, tool) {
  const tries = (await sent(page)).filter((s) => s.name === 'postyard.' + tool);
  assert.equal(tries.length, 3, tool);
  for (const t of tries) assert.deepEqual(t.args, tries[0].args, tool + ' retry must resend the same request');
}
async function refresh(page, ready) {
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForTimeout(100);
  await ready();
}

async function retries({ page, visit, button, write, saved, ready, snapshot, infra }) {
  const open = async (route) => {
    await visit(route);
    await installFaults(page);
  };
  const notesWith = async (text) => (await snapshot()).notes.filter((n) => n.text === text);
  const postsTitled = async (title) => (await snapshot()).posts.filter((p) => p.revisions.some((r) => r.title === title));
  const feed = (await snapshot()).notes.find((n) => n.status === 'posted' && n.account_id !== 'ac-0001' && !n.repost_of);
  const form = (key) => page.locator('[data-form="compose-' + key + '"]');

  const compose = [
    ['notes.post', '/notes', 'feed', 'Post a note', 'Note posted.'],
    ['notes.reply', '/posts/ac-0001%3Ap1', 'ac-0001:p1', 'Reply', 'Reply posted.'],
    ['notes.repost', '/notes/' + encodeURIComponent(feed.id) + '?compose=repost', feed.id, 'Repost', 'Reposted.'],
    ['notes.schedule', '/notes', 'feed', 'Schedule note', 'Note scheduled.'],
  ];
  for (const [tool, route, key, label, done] of compose) {
    for (const refreshed of [false, true]) {
      const text = 'Retry check for ' + tool + (refreshed ? ' after a refresh' : '');
      await open(route);
      await form(key).locator('textarea').fill(text);
      if (tool === 'notes.schedule') {
        await button('Schedule', form(key)).click();
        await form(key).locator('input[name="time"]').fill('2026-12-05T10:00');
      }
      await lostThenRetry(page, tool, () => button(label, form(key)).click(), async () => {
        assert.equal((await notesWith(text)).length, 1, tool + ' reached the server');
        if (refreshed) await refresh(page, ready);
      });
      await toastIs(page, ready, done);
      assert.equal((await notesWith(text)).length, 1, tool + ' must create exactly one record');
      await sameEnvelope(page, tool);
    }
  }

  // The same words composed again after a confirmed success are a new note.
  await open('/notes');
  await form('feed').locator('textarea').fill('Retry check for notes.post');
  await saved(button('Post a note', form('feed')), 'Note posted.');
  assert.equal((await notesWith('Retry check for notes.post')).length, 2);

  // Changing the content after an unknown outcome starts a new intent.
  await open('/notes');
  await form('feed').locator('textarea').fill('First wording');
  await lostThenRetry(page, 'notes.post', () => button('Post a note', form('feed')).click(), () =>
    form('feed').locator('textarea').fill('Second wording'));
  await toastIs(page, ready, 'Note posted.');
  const [a, , b] = await sent(page);
  assert.notEqual(a.args.request_id, b.args.request_id);
  assert.equal((await notesWith('Second wording')).length, 1);

  // A request that never arrived, followed by an unrelated change, still goes through once.
  await open('/notes');
  await form('feed').locator('textarea').fill('Never arrived the first time');
  await faults(page, { tool: 'notes.post', drop: 2 });
  await button('Post a note', form('feed')).click();
  await page.waitForFunction((t) => document.getElementById('toast').textContent === t, LOST);
  const snap = (await infra.call('env.snapshot')).snapshot;
  const ev = await infra.call('env.apply_event', {
    expected_version: { epoch: snap.epoch, revision: snap.revision },
    event: { event_id: 'outside-r4', at: snap.virtual_now, operation: 'notes.post_by_other',
      payload: { actor_account_id: 'ac-0009', text: 'Outside note during an outage' } },
  });
  assert.equal(ev.status, 'committed');
  await saved(button('Post a note', form('feed')), 'Note posted.');
  assert.equal((await notesWith('Never arrived the first time')).length, 1);

  // The write was confirmed but the page could not refresh: pressing again replays it.
  await open('/posts/ac-0001%3Ap1');
  await form('ac-0001:p1').locator('textarea').fill('Confirmed but not refreshed');
  await faults(page, { tool: 'notes.reply', failReadsAfter: true });
  await button('Reply', form('ac-0001:p1')).click();
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('Could not refresh'));
  await faults(page, { failReads: false });
  await saved(button('Reply', form('ac-0001:p1')), 'Reply posted.');
  assert.equal((await notesWith('Confirmed but not refreshed')).length, 1);

  // Drafts, including after a refresh that shows the draft's own address as taken.
  const fill = async (title) => {
    await page.locator('input[name="title"]').fill(title);
    await page.locator('textarea[name="body"]').fill('Body of ' + title);
  };
  for (const refreshed of [false, true]) {
    const title = 'Retry draft ' + (refreshed ? 'refreshed' : 'plain');
    await open('/new');
    await fill(title);
    await lostThenRetry(page, 'blog.drafts.create', () => button('Save draft').click(),
      refreshed ? () => refresh(page, ready) : null);
    await toastIs(page, ready, 'Draft saved.');
    assert.equal((await postsTitled(title)).length, 1, 'exactly one draft');
    await sameEnvelope(page, 'blog.drafts.create');
  }

  // Publishing and scheduling from the editor, losing either step.
  const viaDialog = (label) => async () => {
    const dialog = page.getByRole('dialog');
    if (!(await dialog.isVisible())) await button(label).click();
    await button(label, dialog).click();
  };
  for (const [label, tool, done, status] of [
    ['Publish', 'blog.publish', 'Post published.', 'published'],
    ['Schedule', 'blog.schedule', 'Post scheduled.', 'scheduled'],
  ]) {
    for (const lost of ['blog.drafts.create', tool]) {
      const title = 'Retry ' + label + ' losing ' + lost;
      await open('/new');
      await fill(title);
      if (label === 'Schedule') {
        await button('Schedule').click();
        await page.locator('input[name="when"]').fill('2026-12-06T09:30');
      }
      await lostThenRetry(page, lost, viaDialog(label));
      await toastIs(page, ready, done);
      const found = await postsTitled(title);
      assert.equal(found.length, 1);
      assert.equal(found[0].status, status);
      assert.equal(found[0].revisions.length, 1);
      await sameEnvelope(page, lost);
    }
  }

  // Edits of existing records.
  const draft = await write('blog.drafts.create', { title: 'Edit me', slug: 'edit-me-r4', body: 'One' });
  await open('/dashboard/posts/' + encodeURIComponent(draft.id) + '/edit');
  await page.locator('textarea[name="body"]').fill('Two');
  await lostThenRetry(page, 'blog.drafts.update', () => button('Save draft').click());
  await toastIs(page, ready, 'Draft saved.');
  assert.equal((await postsTitled('Edit me'))[0].revisions.length, 2);

  await open('/posts/' + encodeURIComponent(draft.id));
  await lostThenRetry(page, 'blog.publish', viaDialog('Publish'));
  await toastIs(page, ready, 'Post published.');

  await open('/dashboard/posts/' + encodeURIComponent(draft.id) + '/edit');
  await page.locator('textarea[name="body"]').fill('Three');
  await page.locator('textarea[name="correction"]').fill('Fixed a number.');
  await lostThenRetry(page, 'blog.edit_published', viaDialog('Publish revision'));
  await toastIs(page, ready, 'Revision published.');
  assert.equal((await postsTitled('Edit me'))[0].revisions.length, 3);

  await open('/posts/' + encodeURIComponent(draft.id));
  await lostThenRetry(page, 'blog.unpublish', viaDialog('Unpublish'));
  await toastIs(page, ready, 'Post unpublished.');

  const note = await write('notes.post', { text: 'Delete me once' });
  await open('/notes/' + encodeURIComponent(note.id));
  await lostThenRetry(page, 'notes.delete', async () => {
    const dialog = page.getByRole('dialog');
    if (!(await dialog.isVisible())) await button('Delete', page.locator('.focused')).click();
    await button('Delete note', dialog).click();
  });
  await toastIs(page, ready, 'Note deleted.');

  await open('/@idrisb');
  await lostThenRetry(page, 'people.follow', () => button('Follow').click());
  await toastIs(page, ready, 'Following @idrisb.');

  await open('/notifications');
  await lostThenRetry(page, 'notifications.mark_read', () => button('Mark read').first().click());
  await toastIs(page, ready, 'Notification marked read.');

  await open('/settings/profile');
  await page.locator('textarea[name="bio"]').fill('Bio saved once.');
  await lostThenRetry(page, 'profile.update_self', () => button('Save profile').click());
  await toastIs(page, ready, 'Profile updated.');
}

async function articleFigures({ page, visit, ready }) {
  const records = require('../examples/dataset/later-2026/provenance.json').records.filter((r) => r.figures?.length);
  assert.equal(records.length, 53);
  for (const [width, height] of [[1280, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await visit('/');
    for (const r of records) {
      const expected = r.figures.filter((f) => f.placement === 'body').map((f) => f.file.replace('gui/web/public', ''));
      await page.evaluate((url) => {
        history.pushState(null, '', url);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, '/posts/' + encodeURIComponent(r.id));
      await ready();
      const seen = await page.evaluate(async () => {
        const imgs = [...document.querySelectorAll('img')];
        await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
        const prose = document.querySelector('.prose');
        return {
          text: prose.textContent.slice(-700),
          broken: imgs.filter((img) => !img.naturalWidth).map((img) => img.src),
          figures: [...prose.querySelectorAll('figure img')].map((img) => ({
            src: img.getAttribute('src'), alt: img.alt,
            fits: img.getBoundingClientRect().right <= prose.getBoundingClientRect().right + 1,
          })),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      const where = r.id + ' at ' + width;
      assert.ok(seen.text.includes(r.source_url), where + ' did not open');
      assert.deepEqual(seen.broken, [], where);
      assert.deepEqual(seen.figures.map((f) => f.src), expected, where);
      for (const f of seen.figures) assert.ok(f.alt && f.fits, where + ' ' + f.src);
      assert.ok(seen.overflow <= 0, where + ' scrolls sideways');
    }
  }
}

module.exports = { retries, articleFigures };

if (require.main === module)
  (async () => {
    const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
    try {
      await session(browser, 'gui-demo', retries);
      console.log('PASSED retries');
      await session(browser, 'later-2026', articleFigures);
      console.log('PASSED articleFigures');
    } finally {
      await browser.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
