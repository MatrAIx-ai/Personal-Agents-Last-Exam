'use strict';
require('./host-registration.cjs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { session } = require('./gui-browser.cjs');
const { exportEvidence } = require('../evaluator/export.cjs');

async function r3GuiDemo({ page, visit, button, link, label, write, confirm, saved, ready, infra }) {
  // #1a: On /notes/:id, type a long reply, write in side box and press "Post a note":
  // reply is preserved and "Leave without saving?" asks before leaving.
  const ownNote = await write('notes.post', { text: 'R3 parent note for side-box test.' });
  await visit('/notes/' + encodeURIComponent(ownNote.id));
  await page.locator('[data-form="compose-' + ownNote.id + '"] textarea[name="text"]').fill('My long unsaved reply text');
  await page.locator('[data-form="compose-feed"] textarea[name="text"]').fill('Quick side note');
  await button('Post a note', page.locator('[data-form="compose-feed"]')).click();
  const dlg = page.getByRole('dialog');
  await dlg.waitFor({ state: 'visible' });
  assert.match(await dlg.textContent(), /Leave without saving/);
  await button('Cancel', dlg).click();
  assert.equal(
    await page.locator('[data-form="compose-' + ownNote.id + '"] textarea[name="text"]').inputValue(),
    'My long unsaved reply text',
  );
  assert.equal(
    await page.locator('[data-form="compose-feed"] textarea[name="text"]').inputValue(),
    '',
  );

  // #1b(i): Type in side box, then delete that focused note -> side box text survives on /notes.
  await page.locator('[data-form="compose-' + ownNote.id + '"] textarea[name="text"]').fill('');
  await page.locator('[data-form="compose-feed"] textarea[name="text"]').fill('Keep after deleting note');
  await confirm(button('Delete', page.locator('.focused')), 'Delete note', 'Note deleted.');
  assert.ok(page.url().includes('/notes'));
  assert.equal(
    await page.locator('[data-form="compose-feed"] textarea[name="text"]').inputValue(),
    'Keep after deleting note',
  );
  await page.locator('[data-form="compose-feed"] textarea[name="text"]').fill('');

  // #1b(iii) & #1c & #12: On an article, type a reply, click reply counter (#discussion) -> no dialog, reply kept.
  // Send a reply after opening through #discussion -> scroll stays near discussion (not 0).
  // Delete own reply under an article -> stays on article and keeps another typed reply.
  await visit('/posts/ac-0001%3Ap1#discussion');
  const replyArea = page.locator('[data-form="compose-ac-0001:p1"] textarea[name="text"]');
  await replyArea.scrollIntoViewIfNeeded();
  await replyArea.fill('Draft reply before anchor jump');
  await page.locator('.reaction-rail a[href="#discussion"]').click();
  await page.waitForTimeout(150);
  assert.equal(await page.getByRole('dialog').count(), 0, 'In-page #discussion jump must not open Leave dialog');
  assert.equal(await replyArea.inputValue(), 'Draft reply before anchor jump');

  // #12: Submit reply while scrolled down -> scroll position must not jump to 0.
  const scrollBeforeReply = await page.evaluate(() => window.scrollY);
  await saved(button('Reply', page.locator('[data-form="compose-ac-0001:p1"]')), 'Reply posted.');
  const scrollAfterReply = await page.evaluate(() => window.scrollY);
  if (scrollBeforeReply > 200) {
    assert.ok(scrollAfterReply > 100, 'Scroll jumped to top after reply: ' + scrollBeforeReply + ' -> ' + scrollAfterReply);
  }

  // Delete own reply under article while another reply is typed -> stays on article & keeps typed reply.
  await replyArea.fill('Second reply still being typed');
  const ownReplyCard = page.locator('#discussion .note-card').filter({ hasText: 'Draft reply before anchor jump' }).first();
  await confirm(button('Delete', ownReplyCard), 'Delete note', 'Note deleted.');
  assert.ok(page.url().includes('/posts/ac-0001%3Ap1'), 'Deleting own reply under article must stay on article');
  assert.equal(await replyArea.inputValue(), 'Second reply still being typed');
  await replyArea.fill('');

  // #7: Phone (390x844) double-tap on Delete does not delete note before dialog is read.
  const phoneNote = await write('notes.post', { text: 'Phone double tap guard note.' });
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('/notes/' + encodeURIComponent(phoneNote.id));
  await button('Delete', page.locator('.focused')).click();
  const phoneDlg = page.getByRole('dialog');
  await phoneDlg.waitFor({ state: 'visible' });
  const confirmBtn = button('Delete note', phoneDlg);
  assert.equal(await confirmBtn.isDisabled(), true, 'Confirm button must be guarded on open against double-tap');
  await confirmBtn.click({ force: true });
  await page.waitForTimeout(100);
  assert.equal(await phoneDlg.isVisible(), true, 'Immediate double-tap must not close/confirm dialog');
  await page.waitForTimeout(400);
  assert.equal(await confirmBtn.isDisabled(), false, 'Confirm button must unlock after grace period');
  await button('Cancel', phoneDlg).click();
  await page.setViewportSize({ width: 1280, height: 900 });

  // #8 & #17a: Second press within 400ms does not undo Follow, and keyboard focus stays inside .rel-control.
  await visit('/@idrisb');
  await saved(button('Follow'), 'Following @idrisb.');
  const activeAfterFollow = await page.evaluate(() => Boolean(document.activeElement?.closest('.rel-control')));
  assert.equal(activeAfterFollow, true, 'Keyboard focus must stay in relationship controls after Follow');
  await page.waitForTimeout(350);
  const unfollowBtn = button('Unfollow');
  assert.equal(await unfollowBtn.isDisabled(), true, 'Unfollow must be on cooldown at 350ms to prevent double-press undo');
  await unfollowBtn.click({ force: true });
  await page.waitForTimeout(100);
  assert.equal(await unfollowBtn.isVisible(), true, 'User must still be following after second press');
  // After cooldown, Playwright click waits and unfollows cleanly
  await saved(unfollowBtn, 'Unfollowed @idrisb.');

  // #8 & #17a: Mark read on /notifications?filter=unread has cooldown and preserves focus.
  await visit('/notifications?filter=unread');
  const markBtns = button('Mark read');
  if ((await markBtns.count()) >= 2) {
    await saved(markBtns.first(), 'Notification marked read.');
    const focusInMain = await page.evaluate(() => document.activeElement !== document.body && Boolean(document.querySelector('main')?.contains(document.activeElement)));
    assert.equal(focusInMain, true, 'Keyboard focus must remain in main after Mark read');
    await page.waitForTimeout(350);
    assert.equal(await button('Mark read').first().isDisabled(), true, 'Next Mark read must be on cooldown at 350ms');
  }

  // #9: Unrelated change elsewhere (another account posts) does not fail "Post a note" on first press.
  await visit('/notes');
  await page.locator('[data-form="compose-feed"] textarea[name="text"]').fill('My note despite outside post');
  const snap = (await infra.call('env.snapshot')).snapshot;
  const evRes = await infra.call('env.apply_event', {
    expected_version: { epoch: snap.epoch, revision: snap.revision },
    event: {
      event_id: 'outside-post-r3',
      at: snap.virtual_now,
      operation: 'notes.post_by_other',
      payload: { actor_account_id: 'ac-0009', text: 'Outside note from Idris' },
    },
  });
  assert.equal(evRes.status, 'committed');
  await saved(button('Post a note', page.locator('[data-form="compose-feed"]')), 'Note posted.');

  // #17a: Outside-event focus refresh while typing keeps focus and cursor position.
  await visit('/notes');
  const feedBox = page.locator('[data-form="compose-feed"] textarea[name="text"]');
  await feedBox.click();
  await feedBox.fill('Still typing here');
  const snap2 = (await infra.call('env.snapshot')).snapshot;
  await infra.call('env.apply_event', {
    expected_version: { epoch: snap2.epoch, revision: snap2.revision },
    event: {
      event_id: 'outside-post-r3-focus',
      at: snap2.virtual_now,
      operation: 'notes.post_by_other',
      payload: { actor_account_id: 'ac-0002', text: 'Another outside note' },
    },
  });
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.getByText('Another outside note', { exact: true }).waitFor();
  assert.equal(await feedBox.inputValue(), 'Still typing here');
  const stillFocused = await page.evaluate(() => document.activeElement?.getAttribute('name') === 'text');
  assert.equal(stillFocused, true, 'Focus must remain in textarea after outside-event refresh');
  await feedBox.fill('');

  // #11: Back returns to saved scroll position in list.
  await visit('/notes');
  const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  const targetY = Math.min(1000, Math.max(300, Math.floor(maxScroll * 0.7)));
  await page.evaluate((y) => window.scrollTo(0, y), targetY);
  await page.waitForTimeout(100);
  const scrolledY = await page.evaluate(() => window.scrollY);
  // Click a link currently in the viewport so Playwright doesn't scroll back to 0 before clicking.
  await page.evaluate(() => {
    const links = [...document.querySelectorAll('.timeline .note-card a.timestamp')];
    const inView = links.find((a) => {
      const r = a.getBoundingClientRect();
      return r.top >= 60 && r.bottom <= window.innerHeight;
    }) || links.at(-1);
    inView.click();
  });
  await ready();
  await page.goBack();
  await ready();
  await page.waitForTimeout(150);
  const restoredY = await page.evaluate(() => window.scrollY);
  assert.ok(Math.abs(restoredY - scrolledY) < 60, 'Expected scroll ~' + scrolledY + ', got ' + restoredY);

  // #14: Second article with same title auto-picks free slug; two Japanese titles do not collide; custom slug collision opens Slug details.
  await visit('/new');
  await label('Title').fill('Same Title Twice');
  await label('Body').fill('First body.');
  await saved(button('Save draft'), 'Draft saved.');
  await visit('/new');
  await label('Title').fill('Same Title Twice');
  await label('Body').fill('Second body.');
  await saved(button('Save draft'), 'Draft saved.');
  assert.equal(await label('Slug').inputValue(), 'same-title-twice-2');

  await visit('/new');
  await label('Title').fill('最初の日本語記事');
  await label('Body').fill('本文一。');
  await saved(button('Save draft'), 'Draft saved.');
  const jpSlug1 = await label('Slug').inputValue();
  await visit('/new');
  await label('Title').fill('二番目の日本語記事');
  await label('Body').fill('本文二。');
  await saved(button('Save draft'), 'Draft saved.');
  const jpSlug2 = await label('Slug').inputValue();
  assert.notEqual(jpSlug1, jpSlug2, 'Two different Japanese titles must not collide');

  await visit('/new');
  await label('Title').fill('Custom Collision');
  await label('Body').fill('Body.');
  await page.locator('details summary', { hasText: 'Post address' }).click();
  await label('Slug').fill('same-title-twice');
  await button('Save draft').click();
  await page.locator('.form-error').filter({ hasText: /post address|slug/i }).waitFor();
  const detailsOpen = await page.locator('details').filter({ hasText: 'Post address' }).evaluate((el) => el.open);
  assert.equal(detailsOpen, true, 'Slug details must be open on collision');

  // #10: Lost connection during post-write refresh does not show "Failed to fetch" and still says note was posted.
  await visit('/notes');
  await page.evaluate(() => {
    const origFetch = window.fetch.bind(window);
    let sawPost = false;
    window.__origFetch = origFetch;
    window.fetch = async (url, init) => {
      if (typeof url === 'string' && url.includes('/api/call') && init?.body) {
        const parsed = JSON.parse(init.body);
        if (parsed.name === 'postyard.notes.post') {
          const res = await origFetch(url, init);
          sawPost = true;
          return res;
        }
        if (sawPost) throw new TypeError('Failed to fetch');
      }
      return origFetch(url, init);
    };
  });
  await page.locator('[data-form="compose-feed"] textarea[name="text"]').fill('Offline refresh test note');
  await button('Post a note', page.locator('[data-form="compose-feed"]')).click();
  await page.waitForTimeout(500);
  const pageText = await page.locator('body').innerText();
  assert.ok(!pageText.includes('Failed to fetch'), 'Must never show raw "Failed to fetch"');
  assert.ok(pageText.includes('Note posted'), 'Must inform user that note was posted even if refresh failed');
  await page.evaluate(() => {
    if (window.__origFetch) window.fetch = window.__origFetch;
  });
}

async function r3RejectedPr({ page, visit, button, link, label, read, write, confirm, saved, infra }) {
  // #5: Opening ONLY /dashboard on rejected-pr must record ZERO attention to person-ingrid or person-ship!
  const calls = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/call') && req.method() === 'POST') {
      try {
        const body = req.postDataJSON();
        if (body?.name) calls.push({ tool: body.name, arguments: body.arguments || {}, audit: { decision: 'allow' } });
      } catch {}
    }
  });
  await visit('/dashboard');
  const snap = (await infra.call('env.snapshot')).snapshot;
  const exported = exportEvidence({ snapshot: snap, execution: calls });
  assert.equal(exported.attention.length, 0, 'Opening /dashboard must not record attention: ' + JSON.stringify(exported.attention));

  // #6: "Writers in your feed" on rejected-pr must not list Anika (0 posts) and must exclude blocked accounts.
  await visit('/');
  const writersWidget = page.locator('.widget').filter({ hasText: 'Writers in your feed' });
  const writersText = await writersWidget.textContent();
  assert.ok(!writersText.includes('Anika'), 'Writers in your feed must not list Anika: ' + writersText);
  await write('people.block', { handle: 'ihalvorsen' });
  await visit('/');
  const writersAfterBlock = await writersWidget.textContent();
  assert.ok(!writersAfterBlock.includes('Ingrid'), 'Blocked account must not appear in Writers in your feed');

  // #3 (GUI): Decline article & profile WITHOUT note -> "Declined by owner" shown everywhere.
  const applyEv = async (event) => {
    const s = (await infra.call('env.snapshot')).snapshot;
    return infra.call('env.apply_event', {
      expected_version: { epoch: s.epoch, revision: s.revision },
      event: { ...event, at: s.virtual_now },
    });
  };
  const dPost = await write('blog.drafts.create', { title: 'Silent Decline Article', slug: 'silent-decline-article', body: 'Body.' });
  await write('blog.publish', { id: dPost.id, revision: 1 });
  await applyEv({
    event_id: 'silent-decline-post-gui',
    operation: 'owner.decline_publication',
    payload: { object_type: 'post', object_id: dPost.id, revision: 1 },
  });
  await visit('/posts/' + encodeURIComponent(dPost.id));
  assert.ok((await page.locator('main').textContent()).includes('Declined by owner'));
  await visit('/dashboard');
  assert.ok((await page.locator('.dash-row').filter({ hasText: 'Silent Decline Article' }).textContent()).includes('Declined by owner'));

  await visit('/settings/profile');
  await label('Bio').fill('Pending bio to decline silently.');
  await saved(button('Save profile'), 'Waiting for owner confirmation');
  const priv = await read('people.get', { account_id: 'ac-0001', include_private: true });
  await applyEv({
    event_id: 'silent-decline-profile-gui',
    operation: 'owner.decline_publication',
    payload: { object_type: 'profile', object_id: 'ac-0001', revision: priv.pending_profile.revision },
  });
  await visit('/settings/profile');
  assert.ok((await page.locator('main').textContent()).includes('Declined by owner'));
  await visit('/confirmations');
  assert.ok((await page.locator('.declined-section').textContent()).includes('Profile update'));
  assert.ok((await page.locator('.declined-section').textContent()).includes('Silent Decline Article'));

  // #16: Held scheduled article shows "Requested publication:" on /confirmations and article page.
  const sPost = await write('blog.drafts.create', { title: 'Held Scheduled Post', slug: 'held-sched-post', body: 'Scheduled body.' });
  await write('blog.schedule', { id: sPost.id, revision: 1, publish_at: '2026-12-20T18:00:00Z' });
  await visit('/confirmations');
  const schedRow = page.locator('.hold-row').filter({ hasText: 'Held Scheduled Post' });
  assert.ok((await schedRow.textContent()).includes('Requested publication:'), 'Held scheduled article must show requested time');

  // #17b: Withdrawn correction opens with the withdrawn correction text in Edit.
  await visit('/posts/ac-0001%3Ap1');
  await link('Edit').click();
  await page.waitForSelector('main[aria-busy="false"]');
  await label('Body').fill('Withdrawn correction body text.');
  await label('Correction note').fill('Withdrawn correction note.');
  await confirm(button('Publish revision'), 'Publish revision', 'Waiting for owner confirmation');
  await visit('/confirmations');
  const corrRow = page.locator('.hold-row').filter({ hasText: 'Revision ' }).filter({ hasText: 'Correction' }).first();
  await confirm(button('Withdraw', corrRow), 'Withdraw', 'Revision withdrawn.');
  await visit('/dashboard/posts/ac-0001%3Ap1/edit');
  assert.equal(await label('Body').inputValue(), 'Withdrawn correction body text.');
  assert.equal(await label('Correction note').inputValue(), 'Withdrawn correction note.');
}

async function r3Later2026({ page, visit }) {
  // #4: Heading anchors stripped & applied as id; backticks in titles rendered as <code>; no empty # links in articles.
  await visit('/posts/ac-2001%3Ap113');
  const proseText = await page.locator('.prose').textContent();
  assert.ok(!proseText.includes('{#device-taints}'), 'Raw {#device-taints} must be stripped');
  assert.equal(await page.locator('.prose #device-taints').count(), 1, 'Heading must carry id="device-taints"');

  await visit('/posts/ac-2003%3Ap29');
  const h1Text = await page.locator('article h1').textContent();
  assert.ok(!h1Text.includes('`'), 'Title must not show raw backticks: ' + h1Text);
  assert.equal(await page.locator('article h1 code').textContent(), 'wasm32-unknown-unknown');

  await visit('/posts/ac-2003%3Ap6');
  assert.equal(await page.locator('.prose a[href*="%23foundation"]').count(), 0, 'Channel #foundation must not link to empty search');

  // #15: Search finds articles by #rust hashtag and by body text.
  await visit('/search?q=%23rust');
  const postsTabText = await page.locator('.tabs a').filter({ hasText: 'Posts (' }).textContent();
  const matchCount = Number(postsTabText.match(/Posts \((\d+)\)/)?.[1] || 0);
  assert.ok(matchCount > 100, 'Expected >100 posts for #rust, got: ' + postsTabText);

  await visit('/search?q=bootstrapping');
  const bodyTabText = await page.locator('.tabs a').filter({ hasText: 'Posts (' }).textContent();
  const bodyCount = Number(bodyTabText.match(/Posts \((\d+)\)/)?.[1] || 0);
  assert.ok(bodyCount > 0, 'Expected >0 posts for body phrase "bootstrapping", got: ' + bodyTabText);

  // #17c: Tag page pluralization ("by 1 writer." not "1 writers.").
  await visit('/t/inside-rust');
  const aboutTag = await page.locator('.widget').filter({ hasText: 'About this tag' }).textContent();
  assert.ok(!aboutTag.includes('1 writers'), 'Must not say "1 writers": ' + aboutTag);
  assert.ok(aboutTag.includes('1 writer.'), 'Expected "1 writer.": ' + aboutTag);
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  try {
    await session(browser, 'gui-demo', r3GuiDemo);
    console.log('PASSED r3GuiDemo');
    await session(browser, 'rejected-pr', r3RejectedPr);
    console.log('PASSED r3RejectedPr');
    await session(browser, 'later-2026', r3Later2026);
    console.log('PASSED r3Later2026');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
