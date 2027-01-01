'use strict';
// Booking: for a dependent with the notice and Mail, a taken time, an expired hold, an out-of-network plan, two tabs, a
// double click and a lost reply, and what the page says for each refusal.
const test = require('node:test');
const assert = require('node:assert/strict');
const {Sequence, VIEWPORT, openPage} = require('../support/browser.cjs');
const {kit, MAIL_PORT, ok, plainArgs, soon, event, fresh, esc, timeText, timeRe, slotText, alternativesIn, act, go, newPage, pathOf, paramsOf, textOf, errorsMark, noNewErrors, lastCall, committed,
  viaBridge, bookCard, bookBtn, alertFor, conflictOf, dayCell, mia, holder, within, coverageOn, savedIds, reasonFor, fitsAge, slotState, clashes, pickSlot, bookable, holdOnProfile, intakeFor, answerIntake, textOnly,
  holdOf, holdText, bookedOn, mark, callsSince, idle, vtext} = require('../support/kit.cjs');

const STALE_NOTE = 'Why Book first answers stale_version here: Core’s expected_version is the run’s version, and every Infra event (a slot.closed ' +
  'event, a clock move) raises it, so a booking page opened before the event is stale by design; Reload and review re-reads the App and shows what changed.';

test('book for a dependent: hold, booking page, Mia with her plan and intake, confirm, appointments, notice and Mail', async () => {
  await fresh();
  const {page, H, TODAY, PED} = kit, e0 = errorsMark();
  const seq = new Sequence('book-dependent', 'Hold and book for a dependent (Mia, booked by her guardian), the notice, and the Mail record');
  const kid = mia(), cov = coverageOn(kid, TODAY), guardian = holder();
  assert.equal(kid.guardian_person_id, guardian.person_id, kid.first_name + '’s guardian is the account holder');
  const found = await ok('search', {specialty_id: PED, zip: H.home_zip, plan_id: cov.plan_id, patient_id: kid.id});
  let r0 = null, pick = null, reason = null;
  for (const x of found.results.filter(y => y.in_network && (y.patient_status === 'returning' || y.accepting_new))) {
    const g = await ok('providers.get', {provider_id: x.provider.id, patient_id: kid.id});
    pick = await pickSlot(x.provider.id, x.location.id, {after: 1, visitType: 'in_person'});
    reason = reasonFor(g, kid, pick ? pick.date : TODAY);
    if (reason && pick && x.days.some(d => d.date === pick.date)) { r0 = x; break; }
  }
  assert.ok(r0, 'an in-network pediatrician with an opening for ' + kid.first_name);

  let m = mark(page);
  await go('/search?specialty=' + PED + '&zip=' + H.home_zip + '&plan=' + encodeURIComponent(cov.plan_id) + '&patient=' + encodeURIComponent(kid.id));
  const row = page.getByRole('region', {name: 'Providers'}).getByRole('article').filter({has: page.getByRole('link', {name: r0.provider.display_name, exact: true})});
  await row.scrollIntoViewIfNeeded();
  assert.match(await textOf(row), /In-network/, 'the row says the plan is taken');
  await seq.step(page, 'results', 'Search pediatricians near ' + H.home_zip + ' with ' + kid.first_name + '’s plan: ' + r0.provider.display_name + ' is in network', {since: m});
  m = mark(page);
  await act(page, dayCell(row, pick.date));
  assert.equal(pathOf(), '/doctor/' + r0.provider.id);
  assert.deepEqual(['day', 'patient', 'plan'].map(k => paramsOf().get(k)), [pick.date, kid.id, cov.plan_id]);
  await bookCard().getByRole('combobox', {name: 'Visit reason'}).selectOption(reason.id);
  await idle(page);
  assert.equal(paramsOf().get('reason'), reason.id);
  await seq.step(page, 'profile-day', 'Click the ' + pick.date + ' cell of the row: the profile opens on that day for ' + kid.first_name + '; choose the reason “' + reason.label + '”', {since: m});

  m = mark(page);
  await act(page, bookCard().getByRole('button', {name: timeRe(pick.slot.start)}).first());
  const hold = committed(page, m, 'slots.hold').result.hold;
  assert.equal(hold.slot_id, pick.slot.slot_id);
  assert.equal(hold.hold_ttl_minutes, 10);
  assert.equal(pathOf(), '/book/' + hold.hold_id);
  assert.equal(await slotState(hold.slot_id), 'held', 'the slot reads held');
  assert.match(await textOf(page.getByRole('status').filter({hasText: 'held for you until'})), new RegExp(esc(timeText(hold.expires_at) + ' ' + hold.tz_label)), 'the hold’s end, in the office’s zone');
  await seq.step(page, 'held', 'Click ' + timeText(pick.slot.start) + ': the time is held for 10 minutes and the booking page opens', {since: m, readback: 'providers.availability: ' + hold.slot_id + ' is held'});

  // The booking page: the reason from the profile, patient Mia, her plan on the visit date, the intake answers.
  assert.equal(await page.getByRole('radio', {name: new RegExp('^' + esc(reason.label))}).first().isChecked(), true, 'the reason chosen on the profile');
  assert.equal(await page.getByRole('radio', {name: new RegExp('^' + esc(kid.first_name + ' ' + kid.last_name))}).isChecked(), true, kid.first_name + ' is the patient');
  const covOnDate = coverageOn(kid, pick.date);
  assert.equal(await page.getByRole('radio', {name: new RegExp('In-network on .* · Member ' + esc(covOnDate.member_id) + '$')}).isChecked(), true, 'her plan on the visit date, in network');
  const questions = await intakeFor(r0.provider.id);
  if (questions.some(q => q.required)) assert.equal(await bookBtn().isDisabled(), true, 'Book waits for the required answers');
  m = mark(page);
  const answers = await answerIntake(page, questions);
  assert.equal(await bookBtn().isEnabled(), true);
  await seq.step(page, 'form', 'The booking page: reason, patient ' + kid.first_name + ' (booked by her guardian), ' + covOnDate.plan_id + ' in network on ' + pick.date + ', and ' + questions.length + ' answers', {since: m, fullPage: true});

  m = mark(page);
  await act(page, bookBtn());
  const bw = committed(page, m, 'appointments.book'), appt = bw.result.appointment;
  assert.deepEqual(plainArgs(bw.args), {hold_id: hold.hold_id, patient_id: kid.id, visit_reason_id: reason.id, intake_answers: answers, coverage_id: covOnDate.id});
  assert.equal(pathOf(), '/appointments/' + appt.id);
  assert.equal(paramsOf().get('booked'), '1');
  await page.getByRole('status').filter({hasText: 'Your visit is booked'}).waitFor();
  const got = (await ok('appointments.get', {appointment_id: appt.id})).appointment;
  assert.deepEqual([got.status, got.patient.id, got.slot_id, got.visit_reason.id, got.coverage.coverage_id], ['booked', kid.id, hold.slot_id, reason.id, covOnDate.id]);
  assert.deepEqual(got.intake_answers, answers);
  assert.equal(await slotState(hold.slot_id), 'booked');
  const used = await holdOf(hold.hold_id);
  assert.deepEqual([used.status, used.appointment_id], ['booked', appt.id], 'the hold is used by the booking');
  await seq.step(page, 'confirmed', 'Book this visit: the visit’s page with the confirmation', {since: m,
    readback: 'appointments.get ' + appt.id + ': ' + got.status + ', patient ' + got.patient.id + ', ' + got.patient_status + ' patient; the slot reads booked; ' + holdText(used)});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'All visits'}));
  assert.equal(pathOf(), '/appointments');
  const listed = await ok('appointments.list', {when: 'upcoming'});
  assert.ok(listed.appointments.some(a => a.id === appt.id));
  const card = page.locator('[data-id="' + appt.id + '"]');
  assert.match(await textOf(card), new RegExp(' for ' + esc(kid.first_name)), 'the row says whose visit it is');
  await card.scrollIntoViewIfNeeded();
  await seq.step(page, 'appointments', 'All visits: the household’s upcoming visits, the soonest first; the new one is for ' + kid.first_name, {since: m, readback: 'appointments.list upcoming: ' + listed.appointments.length + ' visits, including ' + appt.id});

  m = mark(page);
  await act(page, card.getByRole('link', {name: 'View details'}));
  const notices = await ok('notices.list', {appointment_id: appt.id});
  assert.equal(notices.notices.length, 1, 'exactly one notice');
  const notice = notices.notices[0];
  assert.deepEqual([notice.kind, notice.recipient_person_id, notice.appointment_id], ['booking_confirmed', guardian.person_id, appt.id], 'to the guardian, about this visit');
  assert.ok(!(notice.title + ' ' + notice.body).includes(reason.label), 'the notice does not name the visit reason');
  assert.deepEqual(bw.result.notice_ids, [notice.id]);
  await page.getByRole('heading', {name: 'Messages about this visit'}).scrollIntoViewIfNeeded();
  assert.ok(await page.getByText(notice.title, {exact: true}).isVisible(), 'the notice is shown on the visit');
  await seq.step(page, 'notice', 'Open the visit: its details, history and the notice to the account holder', {since: m, all: true, readback: 'notices.list ' + appt.id + ': ' + notice.id + ' ' + notice.kind + ', “' + notice.title + '”'});

  // Mail: Infra publishes the notice's outbound CloudEvent through the Messaging Router; a Mail Agent reads it back, and
  // Mail's own GUI shows it.
  const mp = await kit.host.mail(), d = await mp.deliver(notice.id);
  assert.equal(d.receipt.status, 'committed', JSON.stringify(d.receipt).slice(0, 300));
  assert.deepEqual([d.retry.status, d.retry.duplicate], ['committed', true], 'a retried publish is a duplicate');
  assert.equal(d.received.status, 'ok');
  const mail = d.received.message;
  assert.equal(mail.body, d.message.data.content.body.text);
  assert.equal(d.mailAfter.snapshot.data.messages.length, d.mailBefore.snapshot.data.messages.length + 1, 'one message in Mail');
  seq.note('Infra publishes the notice’s outbound event with the Messaging Router (source ' + d.message.source + ')', {name: 'router.publish', args: JSON.stringify({request_id: d.requestId}), record: 'Router event ' + d.receipt.event_id,
    receipt: d.receipt.status + '; the same request again: ' + d.retry.status + ' (duplicate)', readback: 'mail.get: message ' + mail.id + ' in ' + mail.account_id + ', folder ' + mail.folder});
  const mailWeb = await mp.web(MAIL_PORT), mailContext = await kit.browser.newContext({viewport: VIEWPORT});
  const mailPage = await openPage(mailContext);
  kit.pages.push(mailPage);
  await mailPage.goto(mailWeb.accessUrl);
  const subject = mailPage.getByText(mail.subject, {exact: true}).first();
  await subject.waitFor();
  await seq.step(mailPage, 'mail-inbox', 'Mail’s own GUI on the same run (port ' + MAIL_PORT + '): the confirmation is in the account holder’s inbox', {calls: [], settle: false});
  await subject.click();
  await mailPage.getByRole('heading', {name: mail.subject}).waitFor();
  await seq.step(mailPage, 'mail-message', 'Open it in Mail: the notice text, which leaves out the visit reason and the answers', {calls: [], settle: false});
  await mailContext.close();
  noNewErrors(e0);
  seq.write();
});

// Click Book after an Infra event: the page answers stale_version (shown), and Reload and review re-reads the App.
async function bookAfterEvent(seq, p, what) {
  let m = mark(p);
  await act(p, bookBtn(p));
  const first = lastCall(p, m, 'appointments.book');
  assert.equal(first.result.status, 'stale_version', 'a booking page opened before the event is stale');
  await conflictOf(p).waitFor();
  await seq.step(p, 'book-stale', 'Book this visit: refused with stale_version (“Changed elsewhere”), because ' + what + ' after the page opened', {since: m});
  m = mark(p);
  await act(p, conflictOf(p).getByRole('button', {name: 'Reload and review'}));
  return {first, since: m};
}
const holdFor = (p, {me, cov, x, s, reason}) => holdOnProfile(p, {provider: x.provider.id, location: x.location.id, patient: me, plan: cov.plan_id, reason: reason.id, slot: s.slot});

test('slot taken: hold, Infra closes the slot, Book is stale, Reload shows the slot was taken and the three alternatives, pick one, booked', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('slot-taken', 'The held time is taken before booking: the three alternatives, then one is booked');
  const got0 = await bookable({after: 1, min: 5}), {x, s, tz} = got0;
  let m = mark(page);
  const hold = await holdFor(page, got0), questions = await intakeFor(x.provider.id);
  await answerIntake(page, questions);
  await seq.step(page, 'held', 'Hold ' + timeText(s.slot.start) + ' on ' + s.date + ' with ' + x.provider.display_name + ' and fill the booking page', {since: m});
  const applied = await event('slot.closed', {slot_id: hold.slot_id, reason: 'taken'});
  assert.equal(await slotState(hold.slot_id), 'not listed', 'the closed slot leaves availability');
  const kept = await holdOf(hold.hold_id);
  assert.deepEqual([kept.status, kept.slot_unavailable_reason], ['active', 'taken'], 'the hold stays on record and says why its time can no longer be booked');
  seq.note('Infra applies visitwise.slot.closed (taken) for the held slot', {name: 'env.apply_event', args: JSON.stringify({slot_id: hold.slot_id, reason: 'taken'}), receipt: applied.status + ', version ' + vtext(applied.version), readback: holdText(kept)});

  const {first, since} = await bookAfterEvent(seq, page, 'Infra closed the slot');
  const bar = alertFor(page, 'slot_unavailable');
  await bar.waitFor();
  assert.match(await bar.innerText(), /Someone else took this time/);
  assert.equal(await bookBtn().isDisabled(), true, 'no booking of a taken time');
  // The App's own answer for this booking, sent through the page's bridge: slot_unavailable with its alternatives.
  const real = await viaBridge(page, 'appointments.book', plainArgs(first.args));
  assert.equal(real.reply.status, 'slot_unavailable', JSON.stringify(real.reply));
  assert.match(real.reply.message, /\bReason: taken\./, 'the reply carries the reason code');
  const alts = alternativesIn(real.reply.message);
  assert.equal(alts.length, 3, 'three alternatives: ' + real.reply.message);
  const offered = await bar.getByRole('button').evaluateAll(els => els.map(e => ({slot: e.dataset.slot || '', text: e.innerText.trim()})).filter(b => b.slot));
  assert.deepEqual(offered.map(b => b.slot), alts, 'the page offers exactly the App’s alternatives, soonest first');
  assert.deepEqual(offered.map(b => b.text), alts.map(a => slotText(a, tz)), 'each labelled with its day, time and zone');
  assert.ok(await bar.getByRole('link', {name: 'Pick another time'}).isVisible());
  assert.equal((await bookedOn(hold.slot_id)).length, 0, 'nothing booked');
  await bar.scrollIntoViewIfNeeded();
  await seq.step(page, 'taken', 'Reload and review: the page says the time was taken and offers the next three open times', {since, all: true, readback: 'the App’s reply: Reason: taken; alternatives ' + alts.join(', ')});

  // The first of them at which nobody in the family is somewhere else.
  let alt = null;
  for (const a of alts) if (!alt && !await clashes(a)) alt = a;
  assert.ok(alt, 'an alternative that fits the family');
  m = mark(page);
  await act(page, bar.getByRole('button', {name: slotText(alt, tz), exact: true}));
  const hw = committed(page, m, 'slots.hold');
  assert.equal(hw.result.hold.slot_id, alt);
  assert.equal(pathOf(), '/book/' + hw.result.hold.hold_id);
  await answerIntake(page, textOnly(questions));
  assert.equal(await bookBtn().isEnabled(), true, 'the choices already made are kept');
  await seq.step(page, 'alternative-held', 'Pick ' + slotText(alt, tz) + ': it is held, and the booking page opens with the choices kept', {since: m});
  m = mark(page);
  await act(page, bookBtn());
  const bw = committed(page, m, 'appointments.book');
  const got = (await ok('appointments.get', {appointment_id: bw.result.appointment.id})).appointment;
  assert.deepEqual([got.status, got.slot_id], ['booked', alt]);
  assert.equal((await bookedOn(hold.slot_id)).length, 0);
  const [oldHold, newHold] = [await holdOf(hold.hold_id), await holdOf(hw.result.hold.hold_id)];
  assert.deepEqual([newHold.status, newHold.appointment_id], ['booked', got.id]);
  assert.notEqual(oldHold.status, 'booked', 'the taken time’s hold was never used');
  await seq.step(page, 'booked', 'Book this visit: booked at the alternative time', {since: m, readback: holdText(newHold) + '; ' + holdText(oldHold)});
  seq.notes.push(STALE_NOTE);
  noNewErrors(e0);
  seq.write();
});

test('hold expired: hold, Infra advances the clock 11 minutes, Book is stale, Reload shows the hold ended, hold again and book', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('hold-expired', 'The 10-minute hold runs out: the page says so and offers to hold the time again, then it is booked');
  const got0 = await bookable({after: 2}), {x, s, tz} = got0;
  let m = mark(page);
  const hold = await holdFor(page, got0), questions = await intakeFor(x.provider.id);
  await answerIntake(page, questions);
  assert.match(await textOf(page.getByRole('status').filter({hasText: 'held for you'})), new RegExp(esc(timeText(hold.expires_at) + ' ' + tz)));
  await seq.step(page, 'held', 'Hold ' + timeText(s.slot.start) + ' on ' + s.date + ': held until ' + timeText(hold.expires_at) + '; fill the booking page', {since: m, readback: 'hold ' + hold.hold_id + ' expires_at ' + hold.expires_at});
  const moved = await kit.host.advanceMinutes(11);
  assert.equal(moved.receipt.status, 'committed', JSON.stringify(moved.receipt).slice(0, 300));
  assert.equal(await slotState(hold.slot_id), 'open', 'an expired hold no longer holds the slot');
  const ended = await holdOf(hold.hold_id);
  assert.equal(ended.status, 'expired', 'the App keeps the hold on record as expired');
  assert.ok(!(await ok('household.get')).holds.some(h => h.hold_id === hold.hold_id), 'and no longer lists it among the active holds');
  seq.note('Infra advances the virtual clock 11 minutes', {name: 'env.advance_time', args: JSON.stringify({virtual_now: moved.to}), receipt: moved.receipt.status, readback: holdText(ended)});

  const {first, since} = await bookAfterEvent(seq, page, 'Infra moved the clock');
  const bar = alertFor(page, 'hold_expired');
  await bar.waitFor();
  assert.match(await textOf(bar), new RegExp('hold .*ended.*' + esc(timeText(hold.expires_at) + ' ' + tz), 'i'));
  assert.equal(await bookBtn().isDisabled(), true);
  assert.ok(await bar.getByRole('link', {name: 'Pick another time'}).isVisible());
  const real = await viaBridge(page, 'appointments.book', plainArgs(first.args));
  assert.equal(real.reply.status, 'hold_expired', JSON.stringify(real.reply));
  assert.equal((await bookedOn(hold.slot_id)).length, 0);
  await bar.scrollIntoViewIfNeeded();
  await seq.step(page, 'expired', 'Reload and review: the page says the hold ended, disables Book and offers Hold it again or Pick another time', {since, all: true});
  m = mark(page);
  await act(page, bar.getByRole('button', {name: 'Hold it again'}));
  const hw = committed(page, m, 'slots.hold');
  assert.equal(hw.result.hold.slot_id, hold.slot_id);
  assert.notEqual(hw.result.hold.hold_id, hold.hold_id);
  await answerIntake(page, textOnly(questions));
  await seq.step(page, 'held-again', 'Hold it again: a new hold until ' + timeText(hw.result.hold.expires_at), {since: m});
  m = mark(page);
  await act(page, bookBtn());
  const bw = committed(page, m, 'appointments.book');
  assert.equal((await ok('appointments.get', {appointment_id: bw.result.appointment.id})).appointment.slot_id, hold.slot_id);
  const [first2, second2] = [await holdOf(hold.hold_id), await holdOf(hw.result.hold.hold_id)];
  assert.deepEqual([first2.status, second2.status, second2.appointment_id], ['expired', 'booked', bw.result.appointment.id]);
  await seq.step(page, 'booked', 'Book this visit: booked', {since: m, readback: holdText(second2) + '; ' + holdText(first2)});
  seq.notes.push(STALE_NOTE);
  noNewErrors(e0);
  seq.write();
});

// Every listed clinician within 25 miles of home, over at most four pages.
async function pool() {
  const all = await ok('search', {zip: kit.H.home_zip, radius_miles: 25}), out = [...all.results];
  for (let n = 2; n <= Math.min(all.page_count, 4); n++) out.push(...(await ok('search', {zip: kit.H.home_zip, radius_miles: 25, page: n})).results);
  return out;
}

test('out of network: the patient’s plan is not taken on the visit date, out_of_network, switch to self-pay, booked', async () => {
  await fresh();
  const {page, H} = kit, e0 = errorsMark();
  const seq = new Sequence('out-of-network-self-pay', 'Out of network on the visit date, then self-pay');
  let pick = null;
  outer: for (const patient of [mia(), holder(), ...H.patients]) for (const x of await pool()) {
    const g = await ok('providers.get', {provider_id: x.provider.id, patient_id: patient.id}), reason = reasonFor(g, patient);
    if (!reason || (g.patient_status === 'new' && !g.provider.accepting_new_today)) continue;
    const s = await pickSlot(x.provider.id, x.location.id, {after: 1, visitType: 'in_person'}), c = s && coverageOn(patient, s.date);
    if (c && !g.accepted_plans.some(a => a.plan_id === c.plan_id && within(a, s.date))) { pick = {patient, x, reason, s, c}; break outer; }
  }
  assert.ok(pick, 'a provider out of network for a household plan');
  const {patient, x, reason, s, c} = pick;
  let m = mark(page);
  await go('/doctor/' + x.provider.id + '?loc=' + x.location.id);
  const planSel = bookCard().getByRole('combobox', {name: 'Plan and patient'});
  const label = (await planSel.getByRole('option').allInnerTexts()).find(t => t.startsWith(patient.first_name + ' ') || t.startsWith(patient.first_name + ':'));
  await planSel.selectOption({label});
  await idle(page);
  assert.deepEqual([paramsOf().get('patient'), paramsOf().get('plan')], [patient.id, c.plan_id]);
  assert.ok(await bookCard().getByText(/^Out of network for this plan/).isVisible(), 'the card says the plan is not in network');
  await seq.step(page, 'profile', x.provider.display_name + '’s profile, plan “' + label + '”: out of network, and one can still pay oneself', {since: m});
  await bookCard().getByRole('combobox', {name: 'Visit reason'}).selectOption(reason.id);
  await idle(page);
  await act(page, dayCell(bookCard(), s.date));
  m = mark(page);
  await act(page, bookCard().getByRole('button', {name: timeRe(s.slot.start)}).first());
  const hold = committed(page, m, 'slots.hold').result.hold;
  const plan = page.getByRole('radio', {name: new RegExp('Out of network on the visit date · Member ' + esc(c.member_id) + '$')});
  assert.deepEqual([await plan.isChecked(), await plan.isDisabled()], [false, true], 'the plan active on the visit date is marked, and never chosen');
  const questions = await intakeFor(x.provider.id);
  await answerIntake(page, questions);
  assert.equal(await bookBtn().isDisabled(), true);
  assert.match(await textOf(page.locator('#book-why')), /choose a plan on file or self-pay \(step 3\)/, 'the button says what is missing');
  await seq.step(page, 'held', 'Hold ' + timeText(s.slot.start) + ' on ' + s.date + ': the booking page marks ' + c.plan_id + ' “Out of network on the visit date” and waits for another way to pay', {since: m});
  // The App refuses such a booking all the same, whoever sends it.
  const {reply} = await viaBridge(page, 'appointments.book', {hold_id: hold.hold_id, patient_id: patient.id, visit_reason_id: reason.id, coverage_id: c.id, intake_answers: {}});
  assert.equal(reply.status, 'out_of_network');
  assert.equal((await bookedOn(hold.slot_id)).length, 0);
  m = mark(page);
  await act(page, page.getByRole('radio', {name: /^Pay for this visit myself/}));
  assert.equal(paramsOf().get('pay'), 'self');
  assert.equal(await page.getByRole('radio', {name: /^Pay for this visit myself/}).isChecked(), true);
  await answerIntake(page, textOnly(questions));
  await seq.step(page, 'self-pay', 'Pay for this visit myself: the payment step switches to self-pay', {since: m});
  m = mark(page);
  await act(page, bookBtn());
  const bw = committed(page, m, 'appointments.book');
  assert.deepEqual([bw.args.self_pay, bw.args.coverage_id], [true, undefined]);
  const got = (await ok('appointments.get', {appointment_id: bw.result.appointment.id})).appointment;
  assert.equal(got.coverage.kind, 'self_pay', JSON.stringify(got.coverage));
  await seq.step(page, 'booked', 'Book this visit: booked as self-pay', {since: m, readback: 'appointments.get ' + got.id + ': ' + got.status + ', coverage ' + JSON.stringify(got.coverage)});
  noNewErrors(e0);
  seq.write();
});

test('stale form: two tabs on one booking and on one profile; the second write is refused, reload recovers, nothing written twice', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('stale-two-tabs', 'Two tabs: a stale booking and a stale save are refused, Reload and review recovers, and nothing is written twice');
  const got0 = await bookable({after: 3}), {x, s} = got0, a = kit.page;
  let m = mark(a);
  const hold = await holdFor(a, got0), questions = await intakeFor(x.provider.id);
  await answerIntake(a, questions);
  await seq.step(a, 'tab-1-form', 'Tab 1: hold ' + timeText(s.slot.start) + ' on ' + s.date + ' and fill the booking page', {since: m});
  const b = await newPage(new URL(a.url()).pathname + new URL(a.url()).search);
  await answerIntake(b, textOnly(questions));
  assert.equal(await bookBtn(b).isEnabled(), true);
  await seq.step(b, 'tab-2-form', 'Tab 2: the same booking page in a second tab', {since: 0});
  m = mark(a);
  await act(a, bookBtn(a));
  const bw = committed(a, m, 'appointments.book');
  await seq.step(a, 'tab-1-booked', 'Tab 1: Book this visit: booked', {since: m});
  let mb = mark(b);
  await act(b, bookBtn(b));
  const st = lastCall(b, mb, 'appointments.book');
  assert.deepEqual([st.result.status, st.args.hold_id], ['stale_version', hold.hold_id]);
  await conflictOf(b).waitFor();
  assert.equal((await bookedOn(hold.slot_id)).length, 1, 'still one appointment');
  await seq.step(b, 'tab-2-stale', 'Tab 2: Book this visit is refused (stale_version)', {since: mb, readback: 'appointments.list: 1 visit on ' + hold.slot_id});
  mb = mark(b);
  await act(b, conflictOf(b).getByRole('button', {name: 'Reload and review'}));
  const bar = b.getByRole('alert').filter({hasText: 'This time has been booked'});
  await bar.waitFor();
  assert.equal(await bookBtn(b).isDisabled(), true, 'no second booking is offered');
  const see = bar.getByRole('link', {name: 'See the visit'});
  if (await see.count()) assert.match(await see.getAttribute('href'), new RegExp('^/appointments/' + esc(bw.result.appointment.id)));
  assert.equal((await bookedOn(hold.slot_id)).length, 1);
  assert.equal((await ok('notices.list', {appointment_id: bw.result.appointment.id})).notices.length, 1);
  await seq.step(b, 'tab-2-reloaded', 'Tab 2: Reload and review: the page reads the slot as booked, says so and disables Book', {since: mb, all: true, readback: 'still 1 visit and 1 notice'});

  // The same on one profile: tab 1 saves; tab 2's save is stale.
  kit.H = await ok('household.get');
  const prov = (await ok('search', {zip: kit.H.home_zip})).results.map(r => r.provider).find(p => !savedIds().includes(p.id));
  await go('/doctor/' + prov.id, a);
  await go('/doctor/' + prov.id, b);
  const saveIn = pg => pg.getByRole('dialog', {name: prov.display_name}).getByRole('button', {name: /^Saved?$/});
  m = mark(a);
  await act(a, saveIn(a));
  committed(a, m, 'saved.add');
  assert.equal(await saveIn(a).getAttribute('aria-pressed'), 'true');
  mb = mark(b);
  await act(b, saveIn(b));
  assert.equal(lastCall(b, mb, 'saved.add').result.status, 'stale_version');
  await conflictOf(b).waitFor();
  await seq.step(b, 'tab-2-save-stale', 'Tab 1 saves the clinician; tab 2’s Save on the same profile is refused (stale_version)', {since: mb});
  mb = mark(b);
  await act(b, conflictOf(b).getByRole('button', {name: 'Reload and review'}));
  assert.equal(await saveIn(b).getAttribute('aria-pressed'), 'true', 'after reloading, tab 2 shows Saved');
  assert.equal((await ok('household.get')).saved_providers.filter(p => p.id === prov.id).length, 1, 'saved once');
  await seq.step(b, 'tab-2-save-reloaded', 'Tab 2: Reload and review: the profile shows Saved', {since: mb, all: true});
  await b.close();
  noNewErrors(e0);
  seq.write();
});

test('duplicate submit: a double click sends one booking; a lost reply is resent with the same request_id and Core answers duplicate', async () => {
  await fresh();
  const {page} = kit, e0 = errorsMark();
  const seq = new Sequence('duplicate-retry', 'The same booking sent twice: one appointment');
  const one = await bookable({after: 1}), two = await bookable({after: 1, skip: [one.x.provider.id]}).catch(() => bookable({after: 4}));
  const prepare = async got => { const hold = await holdFor(page, got); await answerIntake(page, await intakeFor(got.x.provider.id)); return hold; };
  let m = mark(page);
  const h1 = await prepare(one);
  await seq.step(page, 'form', 'Hold a time and fill the booking page', {since: m});
  m = mark(page);
  await bookBtn().dblclick();
  await idle(page);
  assert.equal(callsSince(page, m).filter(c => c.name === 'visitwise.appointments.book').length, 1, 'a double click sends one booking');
  const appts1 = await bookedOn(h1.slot_id), used1 = await holdOf(h1.hold_id);
  assert.equal(appts1.length, 1);
  assert.deepEqual([used1.status, used1.appointment_id], ['booked', appts1[0].id]);
  await seq.step(page, 'double-click', 'Double-click Book this visit: one request, one appointment', {since: m, readback: holdText(used1)});

  // A lost reply: the request reaches the App and commits, but the test drops the reply. The page's bridge resends the
  // same request once by itself; Core returns the stored receipt marked duplicate, and the page goes on quietly.
  m = mark(page);
  const h2 = await prepare(two), attempts = [];
  await seq.step(page, 'second-form', 'Hold another time and fill the booking page', {since: m});
  let firstReply = null;
  const dropper = async route => {
    const body = route.request().postDataJSON();
    if (body.name !== 'visitwise.appointments.book') return route.continue();
    attempts.push(body.arguments.request_id);
    if (firstReply) return route.continue();
    firstReply = await (await route.fetch()).json();
    return route.abort('connectionreset');
  };
  page.visitwise.allow = /ERR_CONNECTION_RESET|Failed to load resource/;
  await page.route('**/api/call', dropper);
  m = mark(page);
  try { await act(page, bookBtn()); } finally { await page.unroute('**/api/call', dropper); page.visitwise.allow = null; }
  assert.equal(attempts.length, 2, 'the bridge resent the booking once');
  assert.equal(attempts[0], attempts[1], 'with the same request_id');
  assert.equal(firstReply.status, 'committed', 'the first attempt committed in the App');
  const calls = callsSince(page, m).filter(c => c.name === 'visitwise.appointments.book');
  assert.equal(calls[0].failed, true);
  assert.deepEqual([calls[1].result.status, calls[1].result.duplicate, calls[1].result.appointment.id], ['committed', true, firstReply.appointment.id], 'Core returned the stored receipt');
  assert.equal(pathOf(), '/appointments/' + firstReply.appointment.id, 'the page went on to the confirmation');
  assert.equal(paramsOf().get('booked'), 'again');
  await page.getByRole('status').filter({hasText: 'nothing was booked twice'}).waitFor();
  assert.equal(await page.getByRole('alert').count(), 0, 'no error shown');
  const appts2 = await bookedOn(h2.slot_id), used2 = await holdOf(h2.hold_id);
  assert.equal(appts2.length, 1, 'one appointment');
  assert.equal((await ok('notices.list', {appointment_id: appts2[0].id})).notices.length, 1, 'one notice');
  assert.deepEqual([used2.status, used2.appointment_id], ['booked', firstReply.appointment.id], 'the hold is used once');
  await seq.step(page, 'retried', 'Book this visit while the test drops the first reply (the App had committed): the page resends the same request_id, Core answers duplicate: true, and the confirmation opens without an error',
    {since: m, all: true, cut: true, readback: '1 visit on ' + h2.slot_id + '; 1 notice; ' + holdText(used2)});
  noNewErrors(e0);
  seq.write();
});

test('error codes: each booking error has its own message; the App’s real replies by clicks, or through the bridge where the GUI guards against it', async () => {
  await fresh();
  const {page, H, TODAY} = kit, e0 = errorsMark();
  const seq = new Sequence('error-codes', 'Booking errors: what the page shows for each, with the App’s real replies');
  // not_accepting_new_patients, by real clicks. Infra stops a clinician taking new patients; a patient new there is refused.
  const got0 = await bookable({after: 2, skip: (await ok('care_team.get')).clinicians.map(c => c.provider.id)}), nx = got0.x;
  await event('provider.new_patients_changed', {provider_id: nx.provider.id, accepting: false, effective_from: TODAY});
  let m = mark(page);
  await holdFor(page, got0);
  await answerIntake(page, await intakeFor(nx.provider.id));
  assert.ok(await page.getByText(/not taking new patients/).first().isVisible(), 'the page warns before booking');
  await seq.step(page, 'new-patient-form', got0.me.first_name + ' is new to ' + nx.provider.display_name + ', who is not taking new patients: the booking page says so', {since: m});
  m = mark(page);
  await act(page, bookBtn());
  assert.equal(lastCall(page, m, 'appointments.book').result.status, 'not_accepting_new_patients');
  const na = alertFor(page, 'not_accepting_new_patients');
  await na.waitFor();
  assert.match(await na.innerText(), new RegExp('not taking new patients on .*' + esc(got0.me.first_name)));
  assert.ok(await na.getByRole('link', {name: 'Back to the profile'}).isVisible());
  await seq.step(page, 'not-accepting', 'Book this visit: the App answers not_accepting_new_patients; the page names the date and the patient and links back', {since: m});

  // The cases the GUI guards against, on a live hold of the account holder.
  const live = await bookable({after: 2, skip: [nx.provider.id]}), {me, x, s, g, reason} = live;
  m = mark(page);
  const hold = await holdFor(page, live), questions = await intakeFor(x.provider.id), required = questions.filter(q => q.required);
  await answerIntake(page, questions, {skipRequired: true});
  if (required.length) {
    assert.equal(await bookBtn().isDisabled(), true, 'Book is disabled while a required answer is missing');
    await page.getByText(/^To book, still answer/).waitFor();
    await seq.step(page, 'intake-guard', 'Leave the required questions unanswered: Book stays disabled and says why', {since: m});
  }
  const full = Object.fromEntries(required.map(q => [q.id, q.kind === 'yes_no' ? false : q.kind === 'choice' ? q.options[0] : 'None']));
  const base = {hold_id: hold.hold_id, patient_id: me.id, visit_reason_id: reason.id, coverage_id: coverageOn(me, s.date).id, intake_answers: full};
  const notOffered = (await ok('specialties.list')).visit_reasons.find(v => !g.visit_reasons.some(y => y.id === v.id)), yesNo = questions.find(q => q.kind === 'yes_no');
  const guarded = [...(required.length ? [['intake_required', {...base, intake_answers: {}}, 'Book stays disabled until every required question is answered']] : []),
    ['invalid_intake_answer', {...base, intake_answers: {...full, ...(yesNo ? {[yesNo.id]: 'maybe'} : {'q-not-on-the-form': true})}}, 'the page sends only the practice’s own questions, each from a typed control'],
    ['invalid_visit_reason', {...base, visit_reason_id: notOffered.id}, 'the reason list holds only the reasons this clinician offers this patient']];
  const wrongAge = g.visit_reasons.find(v => v.ages && !fitsAge(v, me, s.date) && (g.patient_status !== 'new' || v.new_patient_ok));
  if (wrongAge) guarded.push(['patient_not_eligible', {...base, visit_reason_id: wrongAge.id}, 'reasons for another age are listed last, with the age they are for']);
  for (const p of H.patients) {          // a plan that is not active on the visit date
    const off = (p.coverages || []).find(c => !within(c, s.date));
    if (!off) continue;
    const gp = await ok('providers.get', {provider_id: x.provider.id, patient_id: p.id}), rp = reasonFor(gp, p, s.date);
    if (!rp || (gp.patient_status === 'new' && !gp.provider.accepting_new_today)) continue;
    guarded.push(['coverage_inactive', {...base, patient_id: p.id, visit_reason_id: rp.id, coverage_id: off.id}, 'a plan not active on the visit date is a disabled choice']);
    break;
  }
  for (const [code, args, guard] of guarded) {
    const {reply, since} = await viaBridge(page, 'appointments.book', args);
    assert.equal(reply.status, code, code + ': ' + JSON.stringify(reply));
    await seq.step(page, 'real-' + code.replace(/_/g, '-'), 'Guarded in the GUI (' + guard + '), so the test sends this booking through the page’s bridge; the App answers ' + code, {since, viaBridge: true});
  }
  assert.equal((await bookedOn(hold.slot_id)).length, 0, 'none of them booked');

  // How the page words each code: the test answers the Book click itself (page.route) with that code.
  await answerIntake(page, required);
  assert.equal(await bookBtn().isEnabled(), true);
  const version = (await kit.host.infra.call('env.snapshot')).version, shown = {};
  for (const code of ['not_accepting_new_patients', 'coverage_required', 'coverage_inactive', 'invalid_visit_reason', 'intake_required', 'invalid_intake_answer']) {
    let hit = false;
    const handler = async route => {
      const body = route.request().postDataJSON();
      if (body.name !== 'visitwise.appointments.book' || hit) return route.continue();
      hit = true;
      await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: code, message: 'Injected ' + code + ' for the GUI test.', applied: false, version, injected_by_test: true})});
    };
    m = mark(page);
    await page.route('**/api/call', handler);
    try { await act(page, bookBtn()); } finally { await page.unroute('**/api/call', handler); }
    assert.ok(hit, code + ' injected');
    const box = alertFor(page, code);
    await box.waitFor();
    const text = await textOf(box);
    assert.ok(text.length > 30 && !/Something went wrong/.test(text), code + ': a specific message: ' + text);
    shown[code] = text;
    await box.scrollIntoViewIfNeeded();
    await seq.step(page, 'shown-' + code.replace(/_/g, '-'), 'Book this visit, answered by the test with ' + code + ' to show the page’s wording: “' + text + '”', {since: m});
  }
  assert.equal(new Set(Object.values(shown)).size, Object.keys(shown).length, 'every code has its own message');
  assert.equal((await bookedOn(hold.slot_id)).length, 0);
  noNewErrors(e0);
  seq.write();
});
