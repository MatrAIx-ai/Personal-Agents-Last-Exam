'use strict';
// A booked visit: move it, cancel it free or with a late fee, change its note, answers and way to pay, review it, put it in
// a calendar, and what the page shows when the office or an Agent changes something.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {Sequence} = require('../support/browser.cjs');
const {kit, call, ok, soon, event, fresh, esc, dayOf, dayLabel, localDateOf, timeText, timeRe, act, go, pathOf, paramsOf, h1, main, textOf, errorsMark, noNewErrors, lastCall, committed, bookCard, dayCell, gridLabels,
  openCount, savedIds, openDays, slotState, pickSlot, bookable, bookOne, intakeFor, holdOf, appointment, mark, callsSince, idle, vtext} = require('../support/kit.cjs');

const card = title => kit.page.locator('.ap-card').filter({has: kit.page.getByRole('heading', {name: title, exact: true})});
const upcoming = async () => (await ok('appointments.list', {when: 'upcoming'})).appointments.filter(a => a.status === 'booked');

test('reschedule: pick a new day and time, the time is held, move the visit; the old visit points to the new one and no fee is noted', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('reschedule', 'Move a visit to another time');
  const old = await bookOne(await bookable({after: 3}));
  let m = mark(page);
  await go('/appointments');
  await act(page, page.locator('[data-id="' + old.id + '"]').getByRole('link', {name: 'Reschedule'}));
  assert.equal(pathOf(), '/appointments/' + old.id + '/reschedule');
  assert.equal(await h1(), 'Reschedule your visit');
  await seq.step(page, 'pick', 'Appointments, Reschedule on the visit: the office’s open times for the next two weeks', {since: m});
  const to = await pickSlot(old.provider.id, old.location.id, {after: 5, visitType: old.visit_type});
  await act(page, dayCell(page.locator('.ap-card').first(), to.date));
  m = mark(page);
  await act(page, page.getByRole('button', {name: timeRe(to.slot.start)}).first());
  const hold = committed(page, m, 'slots.hold').result.hold;
  assert.equal(await slotState(to.slot.slot_id), 'held');
  const rows = await textOf(page.locator('.ap-card').first());
  assert.ok(rows.includes(timeText(old.start) + ' ' + old.tz_label) && rows.includes(timeText(to.slot.start) + ' ' + old.tz_label), 'the old and the new time side by side: ' + rows);
  assert.match(rows, new RegExp('hold this time for you until ' + esc(timeText(hold.expires_at) + ' ' + hold.tz_label)));
  await seq.step(page, 'confirm', 'Pick ' + to.date + ' at ' + timeText(to.slot.start) + ': the time is held and the page asks to move the visit', {since: m});
  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Move the visit'}));
  const w = committed(page, m, 'appointments.reschedule'), now = await appointment(w.result.appointment.id), was = await appointment(old.id);
  assert.equal(pathOf(), '/appointments/' + now.id);
  await page.getByRole('status').filter({hasText: 'Your visit has a new time'}).waitFor();
  assert.deepEqual([now.status, now.start, now.replaces, was.status, was.replaced_by], ['booked', to.slot.start, old.id, 'rescheduled', now.id]);
  assert.equal(was.fee, null, 'moving a visit notes no fee');
  assert.equal((await holdOf(hold.hold_id)).status, 'booked');
  assert.equal(await slotState(old.slot_id), 'open', 'the old time is open again');
  await seq.step(page, 'moved', 'Move the visit: the new visit with its confirmation', {since: m, readback: 'appointments.get ' + old.id + ': rescheduled, replaced by ' + now.id});
  // The new visit tells the whole story: its first booking, and the move with the time it left.
  const story = await page.locator('.history-item').allInnerTexts();
  assert.equal(story.length, was.history.length);
  assert.match(story[0], /Booked by /);
  assert.match(story[story.length - 1], new RegExp('Moved from .+ at ' + esc(timeText(old.start) + ' ' + old.tz_label) + ' by '));
  const first = await textOf(page.locator('.review-list').first());
  assert.ok(first.includes('Booked ' + dayOf(localDateOf(was.booked_at), {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'})), 'the day it was first booked: ' + first);
  await act(page, page.getByRole('link', {name: 'The earlier time'}));
  assert.equal(pathOf(), '/appointments/' + old.id);
  assert.ok(await page.getByRole('link', {name: 'See the new visit'}).isVisible());
  assert.equal(await page.getByRole('link', {name: 'Cancel visit'}).count(), 0, 'a moved visit offers no change');
  await go('/appointments/' + old.id + '/reschedule');
  assert.equal(await page.getByRole('button', {name: 'Move the visit'}).count(), 0, 'nor on its own address');
  noNewErrors(e0);
  seq.write();
});

test('cancel free: the page says until when it is free, takes a reason and a note, and the visit is canceled with no fee', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('cancel-free', 'Cancel a visit in time');
  const a = await bookOne(await bookable({after: 5}));
  let m = mark(page);
  await go('/appointments/' + a.id);
  await act(page, page.getByRole('link', {name: 'Cancel visit'}));
  assert.equal(pathOf(), '/appointments/' + a.id + '/cancel');
  assert.match(await textOf(main()), new RegExp('Canceling is free until .*' + esc(timeText(a.cancellation.free_until) + ' ' + a.tz_label)));
  await page.getByRole('radio', {name: 'I booked it by mistake'}).check();
  await page.getByRole('textbox', {name: 'Note for this visit'}).fill('Sorry, wrong week.');
  await seq.step(page, 'ask', 'Cancel visit: free until ' + a.cancellation.free_until + '; a reason and a note', {since: m});
  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Cancel this visit'}));
  const w = committed(page, m, 'appointments.cancel');
  assert.deepEqual([w.args.reason_code, w.args.note], ['booked_by_mistake', 'Sorry, wrong week.']);
  const got = await appointment(a.id);
  assert.deepEqual([got.status, got.cancel_reason.code, got.fee], ['cancelled_by_patient', 'booked_by_mistake', null]);
  await page.getByRole('status').filter({hasText: 'Your visit is canceled'}).waitFor();
  assert.equal(await slotState(a.slot_id), 'open', 'the time is open again');
  assert.ok(await page.getByRole('link', {name: 'Book again'}).isVisible());
  await seq.step(page, 'canceled', 'Cancel this visit: canceled, no fee', {since: m, readback: 'appointments.get: ' + got.status + ', fee none'});
  noNewErrors(e0);
  seq.write();
});

test('cancel with a fee: inside the late window the page names the fee before canceling, and the fee is on the Fees page', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('cancel-late-fee', 'Cancel late: the fee is named first, then noted');
  const a = await bookOne(await bookable({after: 2})), before = (await ok('fees.list')).fees.length;
  // The clock moves into the late window: one hour before the visit.
  const minutes = Math.round((Date.parse(a.start) - Date.parse((await kit.host.snapshot()).snapshot.virtual_now)) / 60000) - 60;
  assert.equal((await kit.host.advanceMinutes(minutes)).receipt.status, 'committed');
  const now = await appointment(a.id), cents = now.cancellation.fee_if_cancelled_now_cents;
  assert.ok(now.cancellation.inside_window && cents > 0, 'inside the late window: ' + JSON.stringify(now.cancellation));
  const dollars = '$' + (cents / 100).toFixed(cents % 100 ? 2 : 0);
  let m = mark(page);
  await go('/appointments/' + a.id + '/cancel');
  const said = await textOf(main());
  assert.ok(said.includes('late fee of ' + dollars), 'the fee is named before canceling: ' + said.slice(0, 300));
  assert.ok(!/policy of|charges/i.test(said), 'and is not called the office’s own policy');
  await seq.step(page, 'fee-named', 'Cancel one hour before the visit: the page names the ' + dollars + ' late fee', {since: m});
  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Cancel and accept the ' + dollars + ' fee'}));
  committed(page, m, 'appointments.cancel');
  const got = await appointment(a.id), fees = (await ok('fees.list')).fees;
  assert.deepEqual([got.status, got.fee.amount_cents, got.fee.status, fees.length], ['cancelled_by_patient', cents, 'recorded', before + 1]);
  await seq.step(page, 'canceled', 'Cancel and accept: canceled, the fee noted on the visit', {since: m, readback: 'fees.list: ' + fees.length + ' fees'});
  await go('/account/fees');
  const row = page.locator('[data-id="' + got.fee.id + '"]');
  assert.ok((await textOf(row)).includes(dollars) && (await textOf(row)).includes(a.provider.display_name));
  assert.match(await textOf(main()), /Visitwise’s own booking terms/);
  await seq.step(page, 'fees', 'Your account, Fees: the fee with its visit', {since: m});
  noNewErrors(e0);
  seq.write();
});

test('change a visit: the note, the answers and how it is paid, each read back from the App', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const a = await bookOne(await bookable({after: 5}));
  await go('/appointments/' + a.id);
  let m = mark(page);
  await act(page, card('Note for this visit').getByRole('button', {name: 'Add a note'}));
  await card('Note for this visit').getByRole('textbox').fill('Please call the mobile number.');
  await act(page, card('Note for this visit').getByRole('button', {name: 'Save'}));
  committed(page, m, 'appointments.update');
  assert.equal((await appointment(a.id)).note, 'Please call the mobile number.');
  assert.match(await textOf(card('Note for this visit')), /Please call the mobile number\./);
  const q = (await intakeFor(a.provider.id)).find(x => x.kind === 'text');
  if (q) {
    m = mark(page);
    await act(page, card('Your answers before the visit').getByRole('button', {name: 'Change your answers'}));
    await card('Your answers before the visit').getByRole('textbox', {name: q.label}).fill('A new answer');
    await act(page, card('Your answers before the visit').getByRole('button', {name: 'Save'}));
    committed(page, m, 'intake.update');
    assert.equal((await appointment(a.id)).intake_answers[q.id], 'A new answer');
  }
  m = mark(page);
  await act(page, card('Insurance').getByRole('button', {name: 'Change how you pay'}));
  await card('Insurance').getByRole('radio', {name: /paying for myself/}).check();
  await act(page, card('Insurance').getByRole('button', {name: 'Save'}));
  committed(page, m, 'appointments.update');
  assert.equal((await appointment(a.id)).coverage.kind, 'self_pay');
  assert.match(await textOf(card('Insurance')), /You pay for this visit yourself/);
  noNewErrors(e0);
});

test('review: rate a finished visit, see it under Reviews and on the profile as “Your review” outside the published rating, then edit it', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('review', 'Review a finished visit, then edit the review');
  const v = (await ok('reviews.mine')).to_review[0];
  assert.ok(v, 'the household has a finished visit without a review');
  const before = (await ok('providers.get', {provider_id: v.provider.id})).provider;
  let m = mark(page);
  await go('/appointments?tab=past');
  await act(page, page.locator('[data-id="' + v.appointment_id + '"]').getByRole('link', {name: 'Leave a review'}));
  const post = page.getByRole('button', {name: 'Post your review'});
  assert.equal(await post.isDisabled(), true, 'three ratings are needed');
  for (const [name, n] of [['Overall', 5], ['Bedside manner', 4], ['Wait time', 3]]) await page.getByRole('group', {name}).getByRole('radio', {name: n + ' stars'}).check();
  await page.getByRole('textbox', {name: 'Your review'}).fill('Listened and explained everything.');
  assert.equal(await post.isEnabled(), true);
  await seq.step(page, 'write', 'Past visits, Leave a review: three ratings and a few words', {since: m});
  m = mark(page);
  await act(page, post);
  const id = committed(page, m, 'reviews.submit').result.review.id;
  assert.equal(pathOf(), '/account/reviews');
  const mine = async () => (await ok('reviews.mine')).reviews.find(r => r.id === id);
  assert.deepEqual([(await mine()).ratings, (await mine()).text], [{overall: 5, bedside: 4, wait: 3}, 'Listened and explained everything.']);
  await seq.step(page, 'posted', 'Post your review: it is listed under Reviews', {since: m});
  await go('/doctor/' + v.provider.id);
  const own = page.locator('.review.is-mine').filter({hasText: 'Listened and explained everything.'});
  assert.match(await textOf(own), /Your review/);
  const after = (await ok('providers.get', {provider_id: v.provider.id})).provider;
  assert.deepEqual([after.rating, after.review_count], [before.rating, before.review_count], 'the published rating is unchanged');
  await own.scrollIntoViewIfNeeded();
  await seq.step(page, 'profile', 'The clinician’s profile: “Your review” above the published ones; the rating is unchanged');
  m = mark(page);
  await act(page, own.getByRole('link', {name: 'Edit'}));
  await page.getByRole('group', {name: 'Overall'}).getByRole('radio', {name: '4 stars'}).check();
  await act(page, page.getByRole('button', {name: 'Save your review'}));
  committed(page, m, 'reviews.update');
  assert.equal((await mine()).ratings.overall, 4);
  noNewErrors(e0);
  seq.write();
});

test('calendar: Add to calendar downloads a file with the visit’s own time and no visit reason', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark(), a = (await upcoming())[0];
  await go('/appointments/' + a.id);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Add to calendar'}).click()]);
  await idle(page);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  assert.match(dl.suggestedFilename(), /\.ics$/);
  assert.match(text, /^BEGIN:VCALENDAR/);
  assert.equal((text.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(text.replace(/\r?\n /g, '').replace(/\\,/g, ',').includes(a.provider.display_name), 'names the clinician');
  assert.ok(!text.includes(a.visit_reason.label), 'and not the reason');
  noNewErrors(e0);
});

test('the office changes a visit: a visit it moves shows the new time and is free to cancel; one it cancels says so', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const a = await bookOne(await bookable({after: 4})), to = await pickSlot(a.provider.id, a.location.id, {after: 7, visitType: a.visit_type});
  const n0 = (await ok('household.get')).unread_notices;
  await event('appointment.practice_rescheduled', {appointment_id: a.id, new_slot_id: to.slot.slot_id, reason_code: 'provider_unavailable'});
  await go('/appointments');
  const list = await upcoming(), moved = list.find(x => x.id === a.id && x.start === to.slot.start);
  assert.ok(moved, 'the visit has its new time');
  assert.ok((await textOf(page.locator('[data-id="' + moved.id + '"]'))).includes(timeText(to.slot.start)));
  assert.match(await page.getByRole('link', {name: /^Messages, \d+ unread$/}).first().getAttribute('aria-label'), new RegExp('^Messages, ' + (n0 + 1) + ' unread'), 'a new message in the header');
  await go('/appointments/' + moved.id + '/cancel');
  assert.match(await textOf(main()), /This visit was moved, so canceling is free until it starts/);
  await event('appointment.practice_cancelled', {appointment_id: moved.id, reason_code: 'provider_unavailable'});
  await go('/appointments/' + moved.id);
  const shown = await textOf(card('Visit'));
  assert.match(shown, /Status Canceled Why This was not canceled from your account\. No fee applies\./);
  assert.doesNotMatch(shown, /by the practice|the office (moved|canceled)/i, 'the office is not blamed');
  await go('/messages');
  assert.ok(await page.locator('.msg-row.is-unread').count() >= 2, 'both changes are unread messages');
  noNewErrors(e0);
});

test('visit history in words: every history row is a sentence from the App, with no action code and no id', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const all = [...(await ok('appointments.list', {when: 'upcoming'})).appointments, ...(await ok('appointments.list', {when: 'past'})).appointments];
  for (const st of [...new Set(all.map(a => a.status))]) {
    const a = await appointment(all.find(x => x.status === st).id);
    await go('/appointments/' + a.id);
    const rows = await page.locator('.history-item').allInnerTexts();
    assert.equal(rows.length, a.history.length, a.id + ' (' + st + ')');
    for (const r of rows) assert.ok(!/\b[a-z]+_[a-z_]+\b/.test(r) && !/\b(pat|appt|person|slot|hold)-/.test(r) && !/by visitwise\b/.test(r), a.id + ': ' + r);
  }
  noNewErrors(e0);
});

// What needs a practice, a file or a camera at the other end keeps its place, and a click says in plain words that it is not
// available here and what to do instead. Nothing is sent, and no file picker opens.
test('not available here: a message to the office, a form, a photo of the card, the video room and the app’s code each say so where they belong', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('not-available', 'What keeps its place and says that it is not available here');
  let pickers = 0;
  const picker = () => { pickers++; };
  page.on('filechooser', picker);
  const says = async (button, words, step) => {
    const before = page.url(), m = mark(page), open = await page.getByRole('dialog').count();
    await act(page, button);
    const d = page.getByRole('dialog').last(), text = await textOf(d);
    assert.equal(await page.getByRole('dialog').count(), open + 1);
    assert.match(text, /not available here/);
    for (const w of words) assert.match(text, w);
    assert.deepEqual([page.url(), callsSince(page, m).length], [before, 0], 'and does nothing else');
    if (step) await seq.step(page, ...step, {since: m});
    await d.getByRole('button', {name: 'OK'}).click();
  };
  const a = (await upcoming()).find(x => x.visit_type === 'in_person');
  await go('/appointments/' + a.id);
  assert.equal(await page.getByRole('button', {name: 'Join video visit'}).count(), 0, 'no video room on a visit in person');
  await says(page.getByRole('button', {name: 'Message the office'}), [/move it, cancel it/, /cannot look it up/], ['message', 'A visit, Message the office: what to do instead']);
  await says(card('Your answers before the visit').getByRole('button', {name: 'Upload a form'}), [/Type your answers/], ['form', 'Your answers before the visit, Upload a form']);
  await go('/messages');
  await says(page.getByRole('button', {name: 'Message an office'}), [/cannot read messages/]);
  await go('/account/insurance');
  await says(page.getByRole('button', {name: 'Upload a photo of your card'}), [/member ID and the group number/], ['card', 'Insurance, Upload a photo of your card']);
  await act(page, page.getByRole('button', {name: 'Add insurance'}));
  assert.equal(await page.getByRole('dialog', {name: 'Add insurance'}).getByRole('button', {name: /photo/}).count(), 0, 'the form itself asks for what it can take');
  await act(page, page.getByRole('dialog', {name: 'Add insurance'}).getByRole('button', {name: 'Never mind'}));
  await go('/');
  await says(page.getByRole('button', {name: 'QR code for the phone app'}).first(), [/runs in the browser/], ['code', 'The home page, the QR code of the phone app']);

  // A video visit, booked by an Agent, offers its room.
  const found = (await ok('search', {visit_type: 'video', metro: kit.H.metro.id})).results;
  let visit = null;
  for (const x of found) {
    const s = await pickSlot(x.provider.id, x.location.id, {after: 3, visitType: 'video'});
    if (!s) continue;
    const me = kit.H.patients[0], g = await ok('providers.get', {provider_id: x.provider.id, patient_id: me.id}), reason = g.visit_reasons.find(v => v.video_ok && v.new_patient_ok && !v.ages);
    if (!reason) continue;
    const write = async (name, args) => { const r = await call(name, {...args, request_id: 'gui-video-' + name, expected_version: (await ok('household.get')).version}); assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300)); return r; };
    const hold = (await write('slots.hold', {slot_id: s.slot.slot_id, patient_id: me.id, visit_reason_id: reason.id})).hold, answers = {};
    for (const q of (await intakeFor(x.provider.id)).filter(y => y.required)) answers[q.id] = q.kind === 'yes_no' ? false : q.kind === 'choice' ? q.options[0] : 'None';
    visit = (await write('appointments.book', {hold_id: hold.hold_id, patient_id: me.id, visit_reason_id: reason.id, self_pay: true, intake_answers: answers})).appointment;
    break;
  }
  assert.ok(visit, 'a video visit near home');
  await go('/appointments/' + visit.id);
  assert.match(await textOf(card('Visit')), /Video visit/);
  await says(card('Visit').getByRole('button', {name: 'Join video visit'}), [/no video room/, /move or cancel it here/], ['video', 'A video visit, Join video visit']);
  page.off('filechooser', picker);
  assert.equal(pickers, 0);
  noNewErrors(e0);
  seq.write();
});

test('independent update: Infra opens and closes slots and an Agent saves a provider while the page is open; the page shows them on its next read', async () => {
  await fresh();
  const {page, H, TODAY} = kit, e0 = errorsMark();
  const seq = new Sequence('independent-update', 'Changes made elsewhere: slot.opened, slot.closed and an MCP write appear when the page reads again');
  let prov = null, empty = null, busy = null;
  for (const x of (await ok('search', {zip: H.home_zip})).results.filter(r => !savedIds().includes(r.provider.id))) {
    const days = await openDays(x.provider.id, x.location.id);
    empty = days.find(d => d.date > TODAY && d.open.length === 0); busy = days.find(d => d.date > TODAY && d.open.length >= 2);
    if (empty && busy) { prov = x; break; }
  }
  assert.ok(prov, 'a provider with a day without openings and a day with some');
  const type = busy.open[0].visit_type;
  let m = mark(page);
  await go('/doctor/' + prov.provider.id + '?loc=' + prov.location.id);
  const labelOf = async d => (await gridLabels(bookCard())).find(l => l.startsWith(dayLabel(d) + ':'));
  assert.equal(await labelOf(empty.date), dayLabel(empty.date) + ': no open times');
  await seq.step(page, 'before', prov.provider.display_name + '’s profile: ' + empty.date + ' has no open times, ' + busy.date + ' has ' + busy.open.length, {since: m});
  const start = empty.date + 'T10:00:00' + busy.open[0].start.slice(-6), slotId = 'slot:' + prov.provider.id + ':' + prov.location.id + ':' + type + ':' + empty.date.replace(/-/g, '') + 'T1000';
  await event('slot.opened', {slot_id: slotId, provider_id: prov.provider.id, location_id: prov.location.id, start, visit_type: type});
  assert.equal(await slotState(slotId), 'open');
  assert.equal(await labelOf(empty.date), dayLabel(empty.date) + ': no open times', 'the open page does not change by itself');
  m = mark(page);
  await page.reload();
  await idle(page);
  assert.equal(await labelOf(empty.date), dayLabel(empty.date) + ': 1 open time');
  await act(page, dayCell(bookCard(), empty.date));
  assert.ok(await bookCard().getByRole('button', {name: timeRe(start)}).isVisible(), 'the new 10:00 time is offered');
  await seq.step(page, 'opened', 'Infra opens 10:00 on ' + empty.date + '; reload and pick the day: the new time is there', {since: m});
  const closing = busy.open[0];
  await event('slot.closed', {slot_id: closing.slot_id, reason: 'blocked'});
  m = mark(page);
  await act(page, dayCell(bookCard(), busy.date));
  assert.equal(await labelOf(busy.date), dayLabel(busy.date) + ': ' + openCount(busy.open.length - 1));
  assert.equal(await bookCard().getByRole('button', {name: timeRe(closing.start)}).count(), 0, 'the closed time is gone');
  await seq.step(page, 'closed', 'Infra closes ' + timeText(closing.start) + ' on ' + busy.date + '; pick the day (the page reads again): it is gone', {since: m});
  const before = await ok('household.get');
  const saved = await call('saved.add', {provider_id: prov.provider.id, request_id: 'gui-mcp-save-' + prov.provider.id, expected_version: before.version});
  assert.equal(saved.status, 'committed', JSON.stringify(saved).slice(0, 300));
  m = mark(page);
  await page.reload();
  await idle(page);
  assert.equal(await page.getByRole('dialog', {name: prov.provider.display_name}).getByRole('button', {name: 'Saved', exact: true}).getAttribute('aria-pressed'), 'true');
  await seq.step(page, 'mcp-saved', 'An Agent saves the clinician over MCP (version ' + vtext(saved.version) + '); reload: the profile shows Saved', {since: m});
  noNewErrors(e0);
  seq.write();
});
