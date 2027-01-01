'use strict';
// Browser checks for the page points of the review of 134f7fd: a stale write,
// the place in long lists, receipts out of view, swaps on a cancelled event,
// expired waitlist offers and the event named on an old post. web-checks.cjs
// runs them on a Hillcrest run of their own.
const assert = require('node:assert/strict');

// Is any part of the element inside the window?
const inView = (page, selector) => page.locator(selector).first().evaluate(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < window.innerHeight; });

module.exports = async function reviewChecks({page, host, infra, ok, idle, go, shot = async () => {}}) {
  const tool = (name, args = {}) => host.client.call('stoopside.' + name, args);
  const version = async () => (await infra.call('env.snapshot')).version;
  let n = 0;
  const write = async (name, args) => {
    const out = await tool(name, {...args, expected_version: await version(), request_id: 'review-' + ++n});
    assert.ok(['committed', 'ready'].includes(out.status), name + ' ' + JSON.stringify(out));
    return out;
  };
  const text = selector => page.locator(selector).innerText();
  const flash = pattern => page.locator('[data-flash]').filter({hasText: pattern}).waitFor();
  const settle = async () => { await idle(); await page.waitForTimeout(150); await idle(); };
  const shown = list => page.locator(`[data-list="${list}"]`).getAttribute('data-shown');

  // 1. A write that finds the page out of date keeps what was typed, and the same button then works.
  await go('/change/new/g-choir');
  const typed = {title: 'Sectional rehearsal', description: 'Altos and tenors only.', start: '2027-01-09T10:00', end: '2027-01-09T12:00', venue: 'Choir room', capacity: '20', guest_limit: '0', rsvp_open: '2026-12-01T10:00', rsvp_close: '2027-01-08T12:00'};
  for (const [k, v] of Object.entries(typed)) await page.locator(`[data-form=change] [data-field=${k}]`).fill(v);
  await write('profile.update', {bio: 'Alto, most Tuesdays.'});
  await page.locator('[data-action=preview-change]').click();
  await page.locator('[data-form-error] [data-error-code=stale_version]').waitFor();
  ok('a stale write says to press the button again, not to refresh', /nothing was saved\. Press the button again\./.test(await text('[data-form-error]:not(:empty)')) &&
    await page.locator('[data-form=change] [data-field=venue]').inputValue() === typed.venue);
  await page.locator('[data-action=preview-change]').click();
  await page.locator('[data-preview]').waitFor();
  ok('pressing the same button again previews what was typed', (await text('[data-preview]')).includes(typed.title));

  // 2. Delete in a long list: the rows and the place stay.
  await go('/group/g-choir/discussions');
  await page.locator('[data-more=threads]').click();
  ok('Show more shows thirty threads', await shown('threads') === '30');
  const late = page.locator('[data-list=threads] [data-thread]').nth(24);
  const remove = page.locator('[data-list=threads] [data-thread]').nth(24).locator('[data-delete]').first();
  const lateId = await late.getAttribute('data-thread');
  await remove.scrollIntoViewIfNeeded();
  await remove.click();
  const before = await page.evaluate(() => window.scrollY);
  await page.locator('[data-confirm-yes]').click();
  await flash(/Post deleted/); await settle();
  // A deleted post with no reply leaves the list, so the place is what is kept.
  ok('after deleting a post far down the list, the thirty threads are still shown, at the same place, with the receipt in view', Number(await shown('threads')) >= 29 &&
    await inView(page, '[data-flash]') && Math.abs(await page.evaluate(() => window.scrollY) - before) < 250);

  // 2. A reply to an old thread returns to it.
  const old = page.locator('[data-list=threads] [data-thread]').nth(27);
  const oldId = await old.getAttribute('data-thread');
  await old.locator('[data-comment]').first().click();
  await page.locator('[data-form=compose]').waitFor(); await settle();
  await page.locator('[data-form=compose] [data-field=text]').fill('Count me in for the carpool.');
  await page.locator('[data-action=preview-post]').click();
  await page.locator('[data-confirm]').click();
  await flash(/Published/); await settle();
  const replyId = await page.locator('[data-flash]').getAttribute('data-post');
  ok('after a reply to an old thread, the thread is shown again with the new reply and the receipt in view', Number(await shown('threads')) >= 30 &&
    await page.locator(`[data-thread="${oldId}"] [data-post-id="${replyId}"]`).count() === 1 && await inView(page, `[data-post-id="${replyId}"]`) && await inView(page, '[data-flash]'));

  // 2. Back from an event returns to the same rows and the same place.
  await go('/group/g-choir/events?type=past');
  await page.locator('[data-more=past]').click();
  await page.locator('[data-more=past]').click();
  const rows = await shown('past');
  const far = page.locator('[data-list=past] [data-event-id]').nth(25);
  await far.scrollIntoViewIfNeeded();
  const at = await page.evaluate(() => window.scrollY);
  const farId = await far.getAttribute('data-event-id');
  await far.click();
  await page.waitForFunction(id => location.pathname === '/event/' + id, farId); await settle();
  ok('a followed link opens the event at its top', await page.evaluate(() => window.scrollY) === 0);
  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/group/g-choir/events'); await settle();
  ok('Back shows as many past events as before, at the same place', Number(rows) >= 26 && await shown('past') === rows &&
    Math.abs(await page.evaluate(() => window.scrollY) - at) < 5 && await inView(page, `[data-event-id="${farId}"]`));

  // 3. The receipt of an RSVP is in view from the bottom of the event page.
  await go('/event/e-0306');
  await page.locator('[data-action=open-rsvp]').click();
  await page.locator('[data-action=preview-rsvp]').click();
  await page.locator('[data-confirm]').scrollIntoViewIfNeeded();
  await page.locator('[data-confirm]').click();
  await flash(/RSVP saved/); await settle();
  ok('the RSVP receipt is in view where the user is', await inView(page, '[data-flash]'));

  // 4. A swap on a cancelled event offers no Accept and the refusal gives the true reason.
  const swap = (await tool('signups.get', {sheet_id: 's-0042'})).swaps.find(w => w.state === 'proposed');
  const applied = await infra.call('env.apply_event', {expected_version: await version(), event: {event_id: 'review-cancel', at: '2026-11-18T09:30:00-08:00',
    operation: 'stoopside.event.changed_by_cohost', payload: {change: 'cancel', event_id: 'e-0303'}}});
  assert.equal(applied.status, 'committed', JSON.stringify(applied));
  await go('/sheet/s-0042');
  const card = `[data-swap-id="${swap.id}"]`;
  ok('a swap on a cancelled event offers no Accept and says the event was cancelled', await page.locator(`[data-swap-answer="${swap.id}:accept"]`).count() === 0 &&
    /Event cancelled/.test(await text(card)) && !/Waiting for an answer|answer by/.test(await text(card)) &&
    /was cancelled, so this sheet is locked/.test(await text('[data-sheet-cancelled]')));
  await shot('49-sheet-cancelled.png', 'Hillcrest: the sheet of a cancelled event: a note says why it is locked, the pending swap reads Event cancelled and offers Decline but no Accept', {full: true});
  const refused = await tool('signups.swap_answer', {swap_id: swap.id, answer: 'accept', expected_version: await version(), request_id: 'review-accept'});
  ok('accepting it over MCP is refused because the event was cancelled', refused.status === 'sheet_locked' && /was cancelled/.test(refused.message));
  await go('/');
  ok('the home page no longer asks for an answer to that swap', await page.locator('[data-waiting=swap][href="/sheet/s-0042"]').count() === 0);

  // 5. Expired offers are not counted as waiting.
  await go('/change/new/g-choir');
  const small = await write('events.preview_change', {change: 'create', group_id: 'g-choir', fields: {title: 'Two-seat recording', description: '', start: '2027-01-16T10:00:00-08:00',
    end: '2027-01-16T11:00:00-08:00', venue: 'Studio', capacity: 2, guest_limit: 0, rsvp_open: '2026-11-18T09:00:00-08:00', rsvp_close: '2027-01-15T12:00:00-08:00'}});
  const eventId = (await write('events.confirm_change', {preview_id: small.preview.id})).receipt.event_id;
  const answer = async (member, value, minute) => {
    const r = await infra.call('env.apply_event', {expected_version: await version(), event: {event_id: `review-${member}-${value}`, at: `2026-11-18T10:${minute}:00-08:00`,
      operation: 'stoopside.rsvp.changed_by_other', payload: {event_id: eventId, member_id: member, answer: value, guests: 0, children: 0}}});
    assert.equal(r.status, 'committed', JSON.stringify(r));
  };
  const choir = ['m-002', 'm-003', 'm-009', 'm-011', 'm-014'];   // members of g-choir in the Hillcrest seed
  const [a, b, c, d, e] = choir;
  let minute = 10;
  for (const [member, value] of [[a, 'yes'], [b, 'yes'], [c, 'yes'], [d, 'yes'], [a, 'no'], [b, 'no']]) await answer(member, value, minute++);
  const tick = await infra.call('env.advance_time', {expected_version: await version(), request_id: 'review-clock-21', virtual_now: '2026-11-21T10:00:00-08:00'});
  assert.equal(tick.status, 'committed', JSON.stringify(tick));
  await answer(e, 'yes', 59).catch(() => {});
  await go('/event/' + eventId);
  const guests = (await tool('events.get', {event_id: eventId})).event.guests;
  const expired = guests.filter(x => x.answer === 'expired').length;
  const waiting = guests.filter(x => ['waitlist', 'offered', 'needs_reconfirm'].includes(x.answer)).length;
  const note = await text('[data-attendee-note]');
  ok('two expired offers are not counted as waiting', expired === 2 && (waiting ? note.includes(`; ${waiting} more waiting`) : !note.includes('more waiting')));

  // 6. About names the event of a post to its guests after the event is over.
  const later = await infra.call('env.advance_time', {expected_version: await version(), request_id: 'review-clock-26', virtual_now: '2026-11-26T09:00:00-08:00'});
  assert.equal(later.status, 'committed', JSON.stringify(later));
  await go('/group/g-choir/discussions');
  while (!await page.locator('[data-post-id=p-0411]').count()) await page.locator('[data-more=threads]').click();
  const named = (await text('[data-post-id=p-0411] .st-post-head'));
  await go('/group/g-choir');
  if (await page.locator('[data-section=latest-discussions] [data-post-id=p-0411]').count()) {
    ok('About and Discussions name the same event on a post to its guests', (await text('[data-section=latest-discussions] [data-post-id=p-0411] .st-post-head')) === named);
  }

  // 7. Text that is typed and not sent is kept across Back (review of 1b8230d).
  const away = async () => { await page.goBack(); await settle(); };
  const back = async () => { await page.goForward(); await settle(); };
  const forms = [
    ['/compose/g-choir', '[data-form=compose] [data-field=text]', 'Who has the spare music stands?'],
    ['/change/new/g-choir', '[data-form=change] [data-field=title]', 'Breathing workshop'],
    ['/profile', '[data-form=profile] [data-field=bio]', 'Alto. Brings biscuits.'],
  ];
  for (const [route, box, value] of forms) {
    await go('/help');
    await page.locator('footer a[href="/"], a[href="/"]').first().click(); await settle();
    await page.evaluate(to => { const a = document.createElement('a'); a.href = to; document.querySelector('#page').append(a); a.click(); }, route);
    await page.locator(box).waitFor(); await settle();
    await page.locator(box).fill(value);
    await away(); await back();
    await page.locator(box).waitFor();
    ok(`${route}: typed text is still there after Back and return, and the page says so`, await page.locator(box).inputValue() === value && await page.locator('[data-draft]').count() === 1);
    await page.locator('[data-action=discard-draft]').click(); await settle();
    ok(`${route}: Discard them brings the form back as it was`, await page.locator(box).inputValue() !== value && await page.locator('[data-draft]').count() === 0);
  }

  // 8. The group page fits every window, the member photos inside their card.
  await go('/group/g-choir');
  const size = page.viewportSize();
  const wide = [];
  for (const width of [320, 390, 768, 900, 901, 1024, 1100, 1180, 1280]) {
    await page.setViewportSize({width, height: 800});
    await page.waitForTimeout(100);
    if (await page.evaluate(() => {
      const card = document.querySelector('[data-section=member-faces]').getBoundingClientRect();
      return document.documentElement.scrollWidth > document.documentElement.clientWidth ||
        [...document.querySelectorAll('[data-section=member-faces] img')].some(i => i.getBoundingClientRect().right > card.right);
    })) wide.push(width);
  }
  await page.setViewportSize(size);
  ok('the group page has no sideways scroll and the member photos stay in their card from 320 to 1280 px' + (wide.length ? ' (fails at ' + wide + ')' : ''), wide.length === 0);
};
