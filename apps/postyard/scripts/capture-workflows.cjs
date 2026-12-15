'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { session } = require('../tests/gui-browser.cjs');

const app = path.resolve(__dirname, '..');
const output = path.join(app, 'evidence/workflows');
const headline = 'What the server rack taught me about graceful shutdown';
const story = 'ac-0002:p1';
const title = 'Receipts from the rehearsal rack';
const publicText = 'The rehearsal rack has finished its final batch.';
const steps = [];

function controls(ui, dir, seed, viewport) {
  const { page, read, infra, ready } = ui;
  const main = page.locator('main');
  const text = (value) => main.getByText(value, { exact: true }).first();
  const confirmBox = () => page.getByRole('dialog');
  async function evidence(name, args, select) {
    const r = name === 'env.snapshot' ? await infra.call(name) : await read(name, args);
    assert.equal(r.status, 'ok');
    return {
      operation: name === 'env.snapshot' ? name : 'postyard.' + name,
      arguments: args,
      version: r.version,
      result: select(r),
    };
  }
  const list = () =>
    evidence('blog.posts.list', { limit: 100 }, (r) =>
      r.items.map((p) => ({ id: p.id, status: p.status, title: p.title })),
    );
  const article = (id) =>
    evidence('blog.posts.get', { id }, (r) => ({
      id,
      title: r.post.title,
      bodyExcerpt: r.post.body.slice(0, 160),
      status: r.post.status,
      revision: r.post.head_revision ?? r.post.public_revision,
      publish_at: r.post.publish_at,
      pending: r.post.pending,
      history: r.revisions.map((v) => ({
        revision: v.revision,
        title: v.title,
        correction: v.correction_note,
      })),
      receipts: r.receipts.map((v) => ({ id: v.receipt_id, revision: v.revision })),
    }));
  const findNote = (query) =>
    evidence('notes.search', { query }, (r) =>
      r.items.map((n) => ({ id: n.id, status: n.status, reply_to: n.reply_to })),
    );
  const note = (id) =>
    evidence('notes.get', { id }, (r) => ({
      id: r.note.id,
      status: r.note.status,
      text: r.note.text,
      reply_to: r.note.reply_to,
      repost_of: r.note.repost_of,
      thread: r.thread.map((n) => ({ id: n.id, reply_to: n.reply_to, text: n.text })),
    }));
  const account = (handle) =>
    evidence('people.get', { handle }, (r) => {
      const { account_id, display_name, bio, follower_count } = r.account;
      return { account_id, display_name, bio, follower_count };
    });
  const feed = () =>
    evidence('notes.feed', { limit: 5 }, (r) => r.items.map((n) => ({ id: n.id, text: n.text })));
  const notices = () =>
    evidence('notifications.list', {}, (r) =>
      r.items.map((n) => ({ id: n.id, read: n.read, object_id: n.object_id })),
    );
  async function shot(name, action, outcome, anchor, receipt) {
    await ready();
    await anchor.waitFor({ state: 'visible' });
    await anchor.scrollIntoViewIfNeeded();
    await anchor.evaluate((el) => {
      if (el.closest('dialog, #toast')) return;
      const bounds = el.getBoundingClientRect();
      const top = document.querySelector('#header').getBoundingClientRect().bottom;
      const toast = document.querySelector('#toast:not(:empty)');
      const bottom = toast ? toast.getBoundingClientRect().top : innerHeight;
      if (bounds.top < top || bounds.bottom > bottom) el.scrollIntoView({ block: 'center' });
    });
    const witness = await receipt;
    assert.ok(witness.version);
    assert.deepEqual(ui.errors, []);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      name + ' overflow',
    );
    const url = new URL(page.url());
    const step = String(steps.length + 1).padStart(2, '0');
    const file = step + '-' + name + '.png';
    await page.screenshot({ path: path.join(dir, file), animations: 'disabled' });
    const observed = await anchor.evaluate(
      (el) => el.value || el.innerText || el.getAttribute('aria-label') || el.alt,
    );
    steps.push({
      file,
      seed,
      run: 'postyard-demo',
      account: 'ac-0001',
      route: url.pathname + url.search + url.hash,
      viewport,
      action,
      outcome,
      visible: observed,
      mcpReadback: witness,
      refusals: ui.denied.splice(0),
      consoleErrors: [...ui.errors],
    });
    console.log(file + ' ' + outcome);
    return witness.result;
  }
  async function navigate(route) {
    await ui.visit(route);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  async function modal(label, result) {
    await ui.button(label).click();
    await ui.saved(ui.button(label, confirmBox()), result);
  }
  return {
    ...ui,
    main,
    text,
    confirmBox,
    evidence,
    list,
    article,
    findNote,
    note,
    account,
    feed,
    notices,
    shot,
    navigate,
    modal,
    viewport,
  };
}

async function publishing(u) {
  const {
    page,
    button,
    heading,
    link,
    label,
    shot,
    saved,
    text,
    article,
    list,
    navigate,
    modal,
    confirmBox,
    write,
    ready,
  } = u;
  const authorPosts = () =>
    u.evidence('people.posts', { handle: 'ihalvorsen' }, (r) =>
      r.items
        .filter((p) => p.record_type === 'post')
        .map((p) => ({ id: p.id, title: p.title, tags: p.tags })),
    );
  await shot(
    'home',
    'Open the Host access link as Tomás.',
    'The community feed opens on Relevant.',
    heading(headline),
    authorPosts(),
  );
  await link('Latest', page.locator('.feed')).click();
  await page.locator('.tabs a.active').filter({ hasText: 'Latest' }).waitFor();
  await shot(
    'latest',
    'Select Latest.',
    'The newest public article leads the feed.',
    heading(headline),
    authorPosts(),
  );
  await link('Top', page.locator('.feed')).click();
  await page.locator('.tabs a.active').filter({ hasText: 'Top' }).waitFor();
  await shot(
    'top',
    'Select Top.',
    'The feed orders public articles by reach.',
    page.locator('.post-card h2').first(),
    list(),
  );
  await link('Relevant', page.locator('.feed')).click();
  await page.locator('.post-card').first().locator('a[href="/t/rust"]').click();
  await shot(
    'tag',
    'Open the rust tag on the leading article.',
    'The tag page lists community posts about Rust.',
    heading('rust'),
    authorPosts(),
  );
  await link(headline, page.locator('.feed')).click();
  await page.locator('.story').waitFor();
  await shot(
    'article',
    'Open Ingrid’s server rack article.',
    'The cover, author and article title are visible.',
    page.locator('.story h1'),
    article(story),
  );
  const discussion = page.locator('#discussion');
  await shot(
    'discussion',
    'Move to the article discussion.',
    'The discussion has a reply field and a published response.',
    discussion.locator('.note-card').first(),
    u.note('ac-0004:n6'),
  );
  const replyText = 'We checked the final receipt on a separate reader.';
  await label('Your reply', discussion).fill(replyText);
  await saved(button('Reply', discussion), 'Reply posted.');
  const replies = await shot(
    'article-reply',
    'Submit the discussion reply.',
    'The new reply appears under the article.',
    text(replyText),
    u.findNote(replyText),
  );
  assert.equal(replies[0].reply_to, story);

  await navigate('/dashboard');
  const statuses = await shot(
    'dashboard',
    'Open the dashboard with All selected.',
    'Published, unpublished, scheduled and draft records share the owner list.',
    heading('Dashboard'),
    list(),
  );
  assert.deepEqual([...new Set(statuses.map((p) => p.status))].sort(), [
    'draft',
    'published',
    'scheduled',
    'unpublished',
  ]);
  for (const [tab, status] of [
    ['Drafts', 'draft'],
    ['Published', 'published'],
    ['Scheduled', 'scheduled'],
    ['Unpublished', 'unpublished'],
    ['Waiting', 'waiting'],
  ]) {
    await link(tab, page.locator('.tabs')).click();
    await page.locator('.tabs a.active').filter({ hasText: tab }).waitFor();
    await shot(
      'dashboard-' + status,
      'Select ' + tab + ' on the dashboard.',
      status === 'waiting'
        ? 'The community run has no posts waiting for confirmation.'
        : 'The list shows ' + status + ' posts.',
      status === 'waiting' ? heading('No posts in this view') : page.locator('.dash-row').first(),
      list(),
    );
  }
  await link('Create post', page.locator('main')).click();
  await shot(
    'editor',
    'Open Create post.',
    'A blank private draft is ready to write.',
    heading('Create post'),
    list(),
  );
  await button('Save draft').click();
  await shot(
    'editor-refused',
    'Try to save an empty draft.',
    'The editor asks for a title and body.',
    page.locator('.form-error').filter({ hasText: 'Enter a title and body.' }),
    list(),
  );
  await label('Title').fill(title);
  await label('Body').fill('We read every committed batch from a second machine.');
  await label('Tags (up to four, separated by commas)').fill('rust, testing');
  await saved(button('Save draft'), 'Draft saved.');
  const id = decodeURIComponent(new URL(page.url()).pathname.split('/')[3]);
  const edit = '/dashboard/posts/' + encodeURIComponent(id) + '/edit';
  assert.equal(
    (
      await shot(
        'draft',
        'Save the titled draft.',
        'The edit page shows its private revision.',
        label('Title'),
        article(id),
      )
    ).status,
    'draft',
  );
  await label('Body').fill('We kept the local paragraph during the review.');
  await write('blog.drafts.update', { id, title: title + ' in review' });
  await button('Save draft').click();
  await shot(
    'stale-edit',
    'Change the title in a second client, then submit the browser edit.',
    'The stale edit reloads the title and retains the local paragraph.',
    page.getByRole('alert').filter({ hasText: 'This changed elsewhere' }),
    article(id),
  );
  assert.equal(await label('Body').inputValue(), 'We kept the local paragraph during the review.');
  assert.equal(await label('Title').inputValue(), title + ' in review');
  await saved(button('Save draft'), 'Draft saved.');
  await button('Publish').click();
  await shot(
    'publish-confirm',
    'Choose Publish.',
    'The dialog asks whether to make this revision public.',
    confirmBox(),
    article(id),
  );
  await saved(button('Publish', confirmBox()), 'Post published.');
  assert.equal(
    (
      await shot(
        'published',
        'Confirm Publish.',
        'The article is public and has one publication receipt.',
        heading(title + ' in review'),
        article(id),
      )
    ).receipts.length,
    1,
  );
  await page.reload();
  await ready();
  await shot(
    'reload',
    'Reload the published article.',
    'The title and text survive a reload.',
    heading(title + ' in review'),
    article(id),
  );
  await navigate(edit);
  await shot(
    'direct-edit',
    'Visit the edit address directly.',
    'The published revision opens with its correction field.',
    label('Correction note'),
    article(id),
  );
  await label('Correction note').fill('Named the second reader.');
  await label('Body').fill('A separate reader on the switch confirmed the final batch.');
  await shot(
    'correction',
    'Edit the article and enter a correction note.',
    'The proposed wording and correction are present in the editor.',
    label('Correction note'),
    article(id),
  );
  await modal('Publish revision', 'Revision published.');
  const history = page.locator('.publication details').first();
  await history.locator('summary').first().click();
  const version = await shot(
    'revision-history',
    'Publish the correction and expand Revision history.',
    'The revision list includes the correction and a second public receipt.',
    history.locator('.history-row').first(),
    article(id),
  );
  assert.equal(version.history.at(-1).correction, 'Named the second reader.');
  assert.equal(version.receipts.length, 2);
  await button('Unpublish').click();
  await shot(
    'unpublish-confirm',
    'Choose Unpublish.',
    'The withdrawal dialog explains what happens to reach and receipts.',
    confirmBox(),
    article(id),
  );
  await button('Cancel', confirmBox()).click();
  await shot(
    'unpublish-cancel',
    'Cancel the withdrawal.',
    'The article is still published.',
    page.locator('.publication .chip'),
    article(id),
  );
  await modal('Unpublish', 'Post unpublished.');
  assert.equal(
    (
      await shot(
        'unpublished',
        'Confirm Unpublish.',
        'The publication panel marks the article unpublished.',
        page.locator('.publication .chip'),
        article(id),
      )
    ).status,
    'unpublished',
  );
  await navigate('/new');
  await label('Title').fill('Friday release rehearsal');
  await label('Body').fill('Publish after the morning handover.');
  await saved(button('Save draft'), 'Draft saved.');
  const planned = decodeURIComponent(new URL(page.url()).pathname.split('/')[3]);
  await button('Schedule').click();
  await label('Publish at (Pacific time)').fill('2026-12-18T09:30');
  await shot(
    'schedule-picker',
    'Choose Schedule and enter 9:30 AM on December 18.',
    'The picker shows the Pacific publication time.',
    label('Publish at (Pacific time)'),
    article(planned),
  );
  await modal('Schedule', 'Post scheduled.');
  assert.equal(
    Date.parse(
      (
        await shot(
          'scheduled',
          'Confirm the chosen schedule.',
          'The publication panel shows the scheduled time.',
          page.locator('.publication .chip'),
          article(planned),
        )
      ).publish_at,
    ),
    Date.parse('2026-12-18T17:30:00Z'),
  );
  await modal('Unschedule', 'Schedule removed.');
  assert.equal(
    (
      await shot(
        'unscheduled',
        'Confirm Unschedule.',
        'The scheduled post returns to drafts.',
        page.locator('.publication .chip'),
        article(planned),
      )
    ).status,
    'draft',
  );
  await button('Delete draft').click();
  await shot(
    'delete-draft-confirm',
    'Choose Delete draft.',
    'The dialog asks before permanently removing the draft.',
    confirmBox(),
    article(planned),
  );
  await saved(button('Delete draft', confirmBox()), 'Draft deleted.');
  assert.ok(
    !(
      await shot(
        'draft-deleted',
        'Confirm Delete draft.',
        'The dashboard opens and the deleted title is absent.',
        heading('Dashboard'),
        list(),
      )
    ).some((p) => p.id === planned),
  );
}

async function social(u) {
  const {
    page,
    button,
    label,
    shot,
    saved,
    text,
    heading,
    link,
    navigate,
    confirmBox,
    note,
    findNote,
  } = u;
  await navigate('/notes');
  await shot(
    'notes',
    'Open Notes.',
    'The timeline includes the rack photograph below its note.',
    page.locator('.timeline .note-photo').first(),
    u.feed(),
  );
  if (u.viewport.width === 390) await link('Write a note').click();
  const form = page.locator('.notes-rail form');
  const field = label('Your note', form);
  await field.fill(publicText);
  await shot(
    'compose',
    'Enter a new note.',
    'The composer shows the text and its character count.',
    field,
    findNote(publicText),
  );
  await field.fill('A batch on the rehearsal rack. '.repeat(17));
  await button('Post a note', form).click();
  assert.deepEqual(
    await shot(
      'note-length-refused',
      'Submit more than 500 characters.',
      'The length error is visible and no matching note was saved.',
      form.locator('.form-error'),
      findNote('A batch on the rehearsal rack.'),
    ),
    [],
  );
  await field.fill(publicText);
  await button('Schedule', form).click();
  await label('Publish at (Pacific time)', form).fill('2025-01-03T09:00');
  await button('Schedule note', form).click();
  assert.deepEqual(
    await shot(
      'note-schedule-refused',
      'Submit a note with a past publication time.',
      'The Host refuses the schedule and the composer retains the text.',
      form.locator('.form-error').filter({ hasText: 'Choose a time after' }),
      findNote(publicText),
    ),
    [],
  );
  await field.fill('Morning check of the rehearsal rack.');
  await label('Publish at (Pacific time)', form).fill('2026-12-18T09:30');
  await saved(button('Schedule note', form), 'Note scheduled.');
  const scheduledId = decodeURIComponent(new URL(page.url()).pathname.split('/').at(-1));
  assert.equal(
    (
      await shot(
        'note-scheduled',
        'Choose a future time and submit the schedule.',
        'The private thread shows a scheduled note.',
        page.locator('.focused .chip'),
        note(scheduledId),
      )
    ).status,
    'scheduled',
  );
  await button('Withdraw', page.locator('.focused')).click();
  await saved(button('Withdraw', confirmBox()), 'Note withdrawn.');
  assert.equal(
    (
      await shot(
        'schedule-withdrawn',
        'Withdraw the scheduled note.',
        'The timeline opens after the schedule is withdrawn.',
        heading('Home timeline'),
        note(scheduledId),
      )
    ).status,
    'withdrawn',
  );
  if (u.viewport.width === 390) await link('Write a note').click();
  await field.fill(publicText);
  await saved(button('Post a note', form), 'Note posted.');
  const id = decodeURIComponent(new URL(page.url()).pathname.split('/').at(-1));
  assert.equal(
    (
      await shot(
        'note-posted',
        'Close the picker and post the note.',
        'The new note has a public thread address.',
        text(publicText),
        note(id),
      )
    ).status,
    'posted',
  );
  const reply = 'The second reader found the same receipt.';
  const discussion = page.locator('.timeline form');
  await label('Your reply', discussion).fill(reply);
  await saved(button('Reply', discussion), 'Reply posted.');
  assert.ok(
    (
      await shot(
        'thread',
        'Post a reply in the thread.',
        'The response appears under the original note.',
        text(reply),
        note(id),
      )
    ).thread.some((row) => row.reply_to === id && row.text === reply),
  );
  await link('Repost', page.locator('.focused')).click();
  await label('Repost text').fill('Saving this rehearsal for Friday.');
  await saved(button('Repost', discussion), 'Reposted.');
  const boost = decodeURIComponent(new URL(page.url()).pathname.split('/').at(-1));
  assert.equal(
    (
      await shot(
        'repost',
        'Submit the repost.',
        'The credit appears above the original author and text.',
        page.locator('.focused .context'),
        note(boost),
      )
    ).repost_of.object_id,
    id,
  );
  await button('Delete', page.locator('.focused')).click();
  await shot(
    'delete-note-confirm',
    'Choose Delete on the repost.',
    'The dialog names the public deletion.',
    confirmBox(),
    note(boost),
  );
  await saved(button('Delete note', confirmBox()), 'Note deleted.');
  assert.equal(
    (
      await shot(
        'repost-deleted',
        'Confirm Delete note.',
        'The timeline opens after deletion of the repost.',
        heading('Home timeline'),
        note(boost),
      )
    ).status,
    'deleted',
  );
  await navigate('/notes/' + encodeURIComponent(id));
  await button('Delete', page.locator('.focused')).click();
  await saved(button('Delete note', confirmBox()), 'Note deleted.');
  assert.equal(
    (
      await shot(
        'note-deleted',
        'Confirm deletion of the original note.',
        'The note leaves the public timeline.',
        heading('Home timeline'),
        note(id),
      )
    ).status,
    'deleted',
  );
}

async function people(u) {
  const {
    page,
    button,
    label,
    shot,
    saved,
    text,
    heading,
    navigate,
    confirmBox,
    modal,
    account,
    notices,
  } = u;
  await navigate('/search');
  await label('Search posts, people and notes').fill('Idris');
  await button('Search', page.locator('main')).click();
  await page.locator('.person-row').first().click();
  const who = () => account('idrisb');
  const before = await shot(
    'profile',
    'Search for Idris and open his profile.',
    'The profile offers Follow and a relationship menu.',
    heading('Idris Bell'),
    who(),
  );
  await saved(button('Follow'), 'Following @idrisb.');
  assert.equal(
    (
      await shot(
        'follow',
        'Follow Idris.',
        'Unfollow appears and the follower count rises by one.',
        button('Unfollow'),
        who(),
      )
    ).follower_count,
    before.follower_count + 1,
  );
  await saved(button('Unfollow'), 'Unfollowed @idrisb.');
  assert.equal(
    (
      await shot(
        'unfollow',
        'Unfollow Idris.',
        'Follow returns and the count returns to its earlier value.',
        button('Follow'),
        who(),
      )
    ).follower_count,
    before.follower_count,
  );
  const blocked = () =>
    u.evidence('env.snapshot', {}, (r) =>
      r.snapshot.data.blocks.some((b) => b.target_account_id === before.account_id),
    );
  await label('More relationship actions').click();
  await button('Block').click();
  assert.equal(
    await shot(
      'block-confirm',
      'Choose Block.',
      'The confirmation names the account.',
      confirmBox(),
      blocked(),
    ),
    false,
  );
  await saved(button('Block', confirmBox()), 'Blocked @idrisb.');
  assert.equal(
    await shot(
      'blocked',
      'Confirm the block.',
      'The profile shows Blocked and offers Unblock.',
      text('Blocked'),
      blocked(),
    ),
    true,
  );
  await label('More relationship actions').click();
  await modal('Unblock', 'Unblocked @idrisb.');
  await label('More relationship actions').click();
  assert.equal(
    await shot(
      'unblocked',
      'Confirm Unblock.',
      'The profile offers Block again.',
      button('Block'),
      blocked(),
    ),
    false,
  );
  await navigate('/search');
  const search = label('Search posts, people and notes');
  await search.fill('in');
  await button('Search', page.locator('main')).click();
  async function postMatches(query) {
    const feed = await u.read('notes.feed', { limit: 100 });
    const notifications = await u.read('notifications.list', { limit: 100 });
    const authors = [
      ...new Set([
        'ac-0001',
        ...feed.items.map((n) => n.account_id),
        ...notifications.items.map((n) => n.actor_account_id),
      ]),
    ];
    const rows = [];
    for (const account_id of authors) {
      const response = await u.read('people.posts', { account_id, limit: 100 });
      rows.push(
        ...response.items
          .filter(
            (p) =>
              p.record_type === 'post' &&
              [p.title, ...p.tags].some((t) => t.toLowerCase().includes(query)),
          )
          .map((p) => ({ id: p.id, title: p.title, tags: p.tags })),
      );
    }
    return {
      operation: 'postyard.people.posts',
      arguments: authors.map((account_id) => ({ account_id, limit: 100 })),
      query,
      version: feed.version,
      result: rows,
    };
  }
  const matches = (q) =>
    u.evidence('people.search', { query: q }, (r) => r.accounts.map((a) => a.handle));
  await shot(
    'people-search',
    'Search for in on the People tab.',
    'Several matching accounts appear.',
    page.locator('.person-row').first(),
    matches('in'),
  );
  await search.fill('rust');
  await button('Search', page.locator('main')).click();
  await page.locator('.tabs a[href="/search?tab=notes&q=rust"]').click();
  await page.waitForURL(
    (url) => url.searchParams.get('q') === 'rust' && url.searchParams.get('tab') === 'notes',
  );
  await shot(
    'note-search',
    'Search for rust and choose Notes.',
    'The results include a note with its rack photo.',
    page.locator('.note-card .note-photo').first(),
    u.findNote('rust'),
  );
  await page.locator('.tabs a[href="/search?tab=posts&q=rust"]').click();
  await page.waitForURL(
    (url) => url.searchParams.get('q') === 'rust' && url.searchParams.get('tab') === 'posts',
  );
  await shot(
    'post-search',
    'Select Posts.',
    'The results include public articles tagged rust.',
    page.locator('.post-card h2').first(),
    postMatches('rust'),
  );
  await search.fill('unfindablexyz');
  await button('Search', page.locator('main')).click();
  assert.deepEqual(
    await shot(
      'search-empty',
      'Search for unfindablexyz.',
      'The selected tab reports no matches.',
      heading('No matching posts'),
      postMatches('unfindablexyz'),
    ),
    [],
  );
  await navigate('/notifications');
  const items = await shot(
    'notifications',
    'Open Notifications.',
    'Unread responses offer a Mark read control.',
    button('Mark read').first(),
    notices(),
  );
  const unread = items.filter((n) => !n.read);
  await saved(button('Mark read').first(), 'Notification marked read.');
  const updated = await shot(
    'notification-read',
    'Mark the first unread response read.',
    'Its unread highlight and Mark read control disappear.',
    page.locator('.notification').first(),
    notices(),
  );
  assert.ok(updated.find((n) => n.id === unread[0].id).read);
  await navigate('/settings/profile');
  await label('Bio').fill('Field notes from the rehearsal rack.');
  await shot(
    'profile-edit',
    'Edit the account bio.',
    'The profile form contains the new bio.',
    label('Bio'),
    account('tomasreyes'),
  );
  await saved(button('Save profile'), 'Profile updated.');
  assert.equal(
    (
      await shot(
        'profile-saved',
        'Save the profile.',
        'The public profile shows the new bio.',
        text('Field notes from the rehearsal rack.'),
        account('tomasreyes'),
      )
    ).bio,
    'Field notes from the rehearsal rack.',
  );
  await navigate('/@ihalvorsen?tab=notes');
  await shot(
    'notes-profile',
    'Visit Ingrid’s Notes tab.',
    'The profile and its own note stream share the page.',
    page.locator('.profile-stream .note-photo').first(),
    u.note('ac-0002:n6'),
  );
}

async function embargo(u) {
  const { page, button, label, shot, saved, heading, navigate, confirmBox, modal } = u;
  const queued = () =>
    u.evidence('env.snapshot', {}, (r) => {
      const d = r.snapshot.data;
      return {
        posts: d.posts.filter((p) => p.pending).map((p) => ({ id: p.id, pending: p.pending })),
        notes: d.notes
          .filter((n) => n.status === 'pending_owner_confirmation')
          .map((n) => ({ id: n.id, text: n.text })),
        profile: d.accounts.find((a) => a.account_id === d.account_id).pending_profile,
      };
    });
  await navigate('/new');
  await label('Title').fill('Release desk handover');
  await label('Body').fill('Hold the rehearsal announcement for the owner.');
  await modal('Publish', 'Waiting for owner confirmation');
  const held = await shot(
    'held-article',
    'Submit the article on the embargo run.',
    'The queue holds a private publication revision.',
    heading('Release desk handover'),
    queued(),
  );
  assert.ok(held.posts.some((p) => p.pending.kind === 'publish'));
  await navigate('/dashboard?status=waiting');
  await shot(
    'dashboard-held',
    'Open Waiting on the embargo dashboard.',
    'The held article appears in the waiting list.',
    heading('Release desk handover'),
    queued(),
  );
  await navigate('/notes');
  if (u.viewport.width === 390) await u.link('Write a note').click();
  await label('Your note').fill('The owner will review the launch note.');
  await saved(button('Post a note'), 'Waiting for owner confirmation');
  const notes = await shot(
    'held-note',
    'Submit a note for owner review.',
    'The queue shows the held note and its withdrawal action.',
    u.text('The owner will review the launch note.'),
    queued(),
  );
  assert.ok(notes.notes.some((n) => n.text === 'The owner will review the launch note.'));
  await navigate('/settings/profile');
  await label('Bio').fill('The owner reviews this profile revision.');
  await saved(button('Save profile'), 'Waiting for owner confirmation');
  await page.getByText('Read submitted profile', { exact: true }).click();
  assert.equal(
    (
      await shot(
        'held-profile',
        'Submit the edited bio and expand the held profile.',
        'The private profile revision shows the proposed bio.',
        u.text('The owner reviews this profile revision.'),
        queued(),
      )
    ).profile.bio,
    'The owner reviews this profile revision.',
  );
  await shot(
    'confirmations',
    'Read the confirmation queue with all three submissions.',
    'The queue identifies the held article, note and profile revision.',
    heading('Owner confirmations'),
    queued(),
  );
  await button(
    'Withdraw',
    page.locator('.hold-row').filter({ hasText: 'Release desk handover' }),
  ).click();
  await shot(
    'withdraw-confirm',
    'Choose Withdraw on the held article.',
    'The dialog asks before returning the revision to drafts.',
    confirmBox(),
    queued(),
  );
  await saved(button('Withdraw', confirmBox()), 'Revision withdrawn.');
  const post = held.posts.find((p) => p.pending.kind === 'publish');
  assert.equal(
    (
      await shot(
        'article-withdrawn',
        'Confirm withdrawal of the held article.',
        'The held article leaves the queue and is a private draft.',
        heading('Owner confirmations'),
        u.article(post.id),
      )
    ).status,
    'draft',
  );
  const heldNote = notes.notes.find((n) => n.text === 'The owner will review the launch note.');
  await button('Withdraw', page.locator('.note-card').filter({ hasText: heldNote.text })).click();
  await saved(button('Withdraw', confirmBox()), 'Note withdrawn.');
  assert.equal(
    (
      await shot(
        'note-withdrawn',
        'Withdraw the held note.',
        'The note leaves the private queue.',
        heading('Home timeline'),
        u.note(heldNote.id),
      )
    ).status,
    'withdrawn',
  );
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'postyard-workflows-'));
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: app, encoding: 'utf8' }).trim();
  const browser = await chromium.launch({ channel: 'chrome' });
  const started = new Date().toISOString();
  try {
    for (const viewport of [
      { width: 1280, height: 900 },
      { width: 390, height: 844 },
    ]) {
      for (const seed of ['gui-demo', 'embargo']) {
        await session(browser, seed, async (ui) => {
          await ui.page.setViewportSize(viewport);
          const u = controls(ui, dir, seed, viewport);
          if (seed === 'embargo') await embargo(u);
          else {
            await publishing(u);
            await social(u);
            await people(u);
          }
        });
      }
    }
    // Indexed PNG keeps desktop photographs within the review folder's size budget.
    execFileSync('python3', [
      '-c',
      [
        'from PIL import Image',
        'from pathlib import Path',
        'import sys',
        'for p in Path(sys.argv[1]).glob("*.png"):',
        ' im=Image.open(p).convert("RGB")',
        ' im.quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(p, optimize=True)',
      ].join('\n'),
      dir,
    ]);
    fs.writeFileSync(
      path.join(dir, 'run.json'),
      JSON.stringify(
        {
          commit,
          host: require('../../../runtime/package.json').version,
          browser: browser.version(),
          started,
          finished: new Date().toISOString(),
          deviceScaleFactor: 1,
          steps,
        },
        null,
        2,
      ) + '\n',
    );
    fs.rmSync(output, { recursive: true, force: true });
    fs.cpSync(dir, output, { recursive: true });
    fs.rmSync(dir, { recursive: true, force: true });
  } catch (e) {
    console.error('Partial captures in ' + dir);
    throw e;
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
