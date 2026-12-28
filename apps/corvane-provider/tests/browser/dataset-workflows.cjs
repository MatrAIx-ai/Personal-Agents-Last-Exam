'use strict';
// Workflows W4 to W6 on the delivered dataset: estimates, claims, and Provider Services
// messages with notices and the practice's details. Each has its main path and an error path,
// in order, with a named screenshot at each step (w4-..., w5-..., w6-...). Writes are sent from
// the pages; Corvane's side arrives as events (env.apply_event) and shows after Refresh. Every
// page is compared with the operations' own answers (support/dataset.cjs), and each write's
// request ID, answer and state version, and each event's receipt, are kept in the report
// (t.record) with the record read back over MCP.
const { isDeepStrictEqual } = require('node:util');
const { step } = require('./support/dataset.cjs');
const { fullName, money, printed } = require('./support/pages.cjs');

const heading = (page) => page.getByRole('heading', { level: 1 }).innerText();
const refreshButton = (page) => page.getByRole('button', { name: 'Refresh', exact: true });
const flashStatus = (page, text) => page.locator('#flash').getByRole('status').filter({ hasText: text });
const flashAlert = (page) => page.locator('#flash').getByRole('alert');
// After the last event of the dataset (its clock is 2026-12-31T18:00:00-07:00).
const at = (minute) => `2026-12-31T18:${String(minute).padStart(2, '0')}:00-07:00`;

// The Practice account page marks no read on its values; they are practice.get's.
const PRACTICE_READ = { name: 'practice.get', arguments: {} };

const ESTIMATE = { form: 'Estimate request', date: 'Planned date', send: 'Send estimate request', receipt: 'Estimate request sent', base: '/estimates' };
const CLAIM = { form: 'Claim', date: 'Date of service', send: 'Submit claim', receipt: 'Claim submitted', base: '/claims' };

// Clicks Refresh and waits for the page drawn again.
async function refreshed(t) {
  await t.page.locator('#page .page-body').evaluate((element) => { element.dataset.stale = ''; });
  await refreshButton(t.page).click();
  await t.page.locator('#page .page-body:not([data-stale])').waitFor();
  await t.ready();
}

// Fills a new claim or estimate form: provider, date and lines ({procedure_id, tooth, fee_cents}).
async function fillRequest(page, kind, { provider, date, lines }) {
  const form = page.getByRole('form', { name: kind.form, exact: true });
  await form.getByLabel('Treating provider').selectOption(provider);
  await form.getByLabel(kind.date).fill(date);
  for (const [index, line] of lines.entries()) {
    const n = index + 1;
    if ((await form.getByLabel(`Line ${n} procedure`).count()) === 0) await form.getByRole('button', { name: 'Add a line' }).click();
    await form.getByLabel(`Line ${n} procedure`).selectOption(line.procedure_id);
    await form.getByLabel(`Line ${n} tooth`).fill(line.tooth || '');
    await form.getByLabel(`Line ${n} fee`).fill(money(line.fee_cents));
  }
  return form;
}

// Sends the form and waits for the new record's page and its receipt.
async function sent(t, kind) {
  const form = t.page.getByRole('form', { name: kind.form, exact: true });
  await form.getByRole('button', { name: kind.send, exact: true }).click();
  await t.page.waitForURL((url) => url.pathname.startsWith(`${kind.base}/`) && !url.pathname.endsWith('/new'));
  await flashStatus(t.page, kind.receipt).waitFor();
  await t.ready();
  return t.page.url().split('/').pop();
}

// The page's sends of an operation and the answers it got, in order.
const sends = (t, name) => t.requests.filter((call) => call.name === fullName(name));
const answers = (t, name) => t.responses.filter((response) => response.name === fullName(name));

// Keeps the last send of a write and its answer in the report.
function recordWrite(t, step, name, extra = {}) {
  const call = sends(t, name).slice(-1)[0];
  const answer = answers(t, name).slice(-1)[0];
  t.record(step, { operation: fullName(name), request_id: call.arguments.request_id, expected_version: call.arguments.expected_version,
    status: answer.body.status, version: answer.body.version, duplicate: answer.body.duplicate === true, ...extra });
}

async function event(t, step, envelope) {
  const result = await t.event(envelope);
  t.record(step, { event: envelope.operation, event_id: result.event_id, status: result.status, version: result.version });
  return result;
}

// Reloads the page of a new record and checks that the receipt is not repeated; the step after it compares the page with the operations.
async function reloaded(t, label) {
  await t.reload();
  t.check(`${label}: after a reload the page shows the record again and the receipt is not repeated`, (await t.page.locator('#flash').getByRole('status').count()) === 0);
}

// The column headings of the lines table of a claim or an estimate page.
const lineHeadings = (page) => page.locator('#page table').first().locator('thead th').allInnerTexts();

module.exports = [
  {
    name: 'Dataset W4, estimates: a request sent from a patient\'s page is pending with its receipt; after estimate.decided and Refresh it is answered under "Corvane would pay" and "Patient would owe", and no total changes',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const member = 'm-1245';
      await t.open(`/patients/${member}/eligibility`);
      await page.locator('#page .patient-header').getByRole('link', { name: 'New estimate', exact: true }).click();
      await page.waitForURL(`**/estimates/new?member=${member}`);
      await t.ready();
      const request = { provider: 'prov-okafor', date: '2027-01-20', lines: [{ procedure_id: 'crown', tooth: '30', fee_cents: 130000 }, { procedure_id: 'filling', tooth: '19', fee_cents: 16500 }] };
      await fillRequest(page, ESTIMATE, request);
      await step(t, 'w4-01-new-estimate-request');

      const id = await sent(t, ESTIMATE);
      const pending = (await t.read('estimates.get', { estimate_id: id })).estimate;
      t.check('One request was sent with the typed lines, and the estimate is pending', sends(t, 'estimates.request').length === 1
        && isDeepStrictEqual(sends(t, 'estimates.request')[0].arguments.lines, request.lines.map(({ procedure_id, tooth, fee_cents }) => ({ procedure_id, tooth, fee_cents })))
        && pending.status === 'pending' && pending.member.member_id === member);
      t.check('The page is the new estimate', (await heading(page)) === `Estimate ${id}`);
      recordWrite(t, 'w4-02 estimates.request sent from the page', 'estimates.request', { estimate_id: id, read_back: { status: pending.status } });
      await step(t, 'w4-02-estimate-pending-with-its-receipt', { label: 'The new estimate' });
      await reloaded(t, 'The estimate');
      await step(t, 'w4-03-estimate-after-a-reload', { label: 'The estimate after a reload' });

      const totals = { member_id: member, date: request.date };
      const before = await t.read('totals.get', totals);
      await event(t, 'w4-04 estimate.decided', { event_id: 'browser-dataset-estimate', at: at(10), operation: 'estimate.decided', payload: { estimate_id: id, network: 'corvane-select' } });
      t.check('The page does not change by itself', (await page.locator('#page [data-field="estimate.status"]').getAttribute('data-value')) === 'pending');
      await refreshed(t);
      const answered = (await t.read('estimates.get', { estimate_id: id })).estimate;
      t.check('After Refresh the estimate is answered under the network named, valid until its date', answered.status === 'answered'
        && answered.network.id === 'corvane-select' && (await page.locator('#page').innerText()).includes(printed(answered.valid_until)));
      const estimateColumns = await lineHeadings(page);
      t.check('The lines are headed "Corvane would pay" and "Patient would owe"', ['Corvane would pay', 'Patient would owe'].every((label) => estimateColumns.includes(label)));
      t.check('Each line is priced', answered.lines.every((line) => line.outcome === 'paid' || line.outcome === 'denied'));
      const after = await t.read('totals.get', totals);
      t.check('No total changes', isDeepStrictEqual(after.figures, before.figures));
      t.record('w4-04 read back over MCP', { estimate_id: id, status: answered.status, network: answered.network.id, totals: answered.totals });
      await step(t, 'w4-04-estimate-answered-after-refresh', { label: 'The answered estimate' });
    },
  },
  {
    name: 'Dataset W4, error path: a line without a tooth is refused and nothing is stored, and an empty row is dropped before sending with the focus kept in the form; a cancelled estimate stays cancelled when a decision arrives; a request after the data changed elsewhere is refused as stale and sent again',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const member = 'm-1245';
      const listed = async () => (await t.read('estimates.list', { member_id: member })).estimates.length;
      const count = await listed();
      await t.open(`/estimates/new?member=${member}`);
      const form = page.getByRole('form', { name: ESTIMATE.form, exact: true });
      const rowCount = () => form.getByLabel(/^Line \d+ procedure$/).count();
      const focused = (locator) => locator.evaluate((element) => element === document.activeElement);
      // An empty first row, then a crown without a tooth. Enter in the empty row sends the form.
      await form.getByLabel('Treating provider').selectOption('prov-okafor');
      await form.getByLabel(ESTIMATE.date).fill('2027-01-20');
      await form.getByRole('button', { name: 'Add a line' }).click();
      await form.getByLabel('Line 2 procedure').selectOption('crown');
      await form.getByLabel('Line 2 fee').fill(money(130000));
      await form.getByLabel('Line 1 fee').press('Enter');
      await form.getByRole('alert').filter({ hasText: 'a tooth is required for this procedure' }).waitFor();
      await t.ready();
      t.check('The empty row is dropped before sending, and the focus moves to the row that takes its place', (await rowCount()) === 1
        && (await form.getByLabel('Line 1 procedure').inputValue()) === 'crown' && await focused(form.getByLabel('Line 1 procedure')));
      t.check('The refusal gives the portal\'s reason for that line', answers(t, 'estimates.request').slice(-1)[0].body.status === 'invalid_input'
        && isDeepStrictEqual(sends(t, 'estimates.request').slice(-1)[0].arguments.lines, [{ procedure_id: 'crown', fee_cents: 130000 }]));
      // An empty last row: Enter in it sends the form again, and the focus moves to Add a line.
      await form.getByRole('button', { name: 'Add a line' }).click();
      const again = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/call'
        && response.request().postDataJSON().name === fullName('estimates.request'));
      await form.getByLabel('Line 2 tooth').press('Enter');
      await again;
      await t.ready();
      t.check('Enter in an empty last row drops it and leaves the focus on Add a line', (await rowCount()) === 1
        && await focused(form.getByRole('button', { name: 'Add a line' })) && sends(t, 'estimates.request').length === 2);
      t.check('Nothing is stored', (await listed()) === count);
      await step(t, 'w4-05-line-without-a-tooth-refused');

      const pending = 'es-57';
      t.check('The estimate to cancel is pending', (await t.read('estimates.get', { estimate_id: pending })).estimate.status === 'pending');
      await t.open(`/estimates/${pending}`);
      await page.getByRole('button', { name: 'Cancel estimate', exact: true }).click();
      await flashStatus(page, 'Estimate cancelled').waitFor();
      await t.ready();
      const cancelled = (await t.read('estimates.get', { estimate_id: pending })).estimate;
      t.check('The estimate is cancelled and Cancel estimate is gone', cancelled.status === 'cancelled'
        && (await page.getByRole('button', { name: 'Cancel estimate' }).count()) === 0);
      recordWrite(t, 'w4-06 estimates.cancel sent from the page', 'estimates.cancel', { estimate_id: pending, read_back: { status: cancelled.status } });
      await step(t, 'w4-06-estimate-cancelled');
      await event(t, 'w4-07 estimate.decided on the cancelled estimate', { event_id: 'browser-dataset-late-decision', at: at(10), operation: 'estimate.decided', payload: { estimate_id: pending, network: 'corvane-select' } });
      await refreshed(t);
      t.check('A decision after the cancel commits and changes nothing', isDeepStrictEqual((await t.read('estimates.get', { estimate_id: pending })).estimate, cancelled));
      await step(t, 'w4-07-decision-after-cancel-has-no-effect', { label: 'The cancelled estimate after a decision' });

      await t.open(`/estimates/new?member=${member}`);
      await fillRequest(page, ESTIMATE, { provider: 'prov-lindqvist', date: '2027-02-02', lines: [{ procedure_id: 'filling', tooth: '3', fee_cents: 16500 }] });
      await t.bumpVersion();
      await page.getByRole('form', { name: ESTIMATE.form, exact: true }).getByRole('button', { name: ESTIMATE.send, exact: true }).click();
      await flashAlert(page).waitFor();
      await t.ready();
      t.check('The send is refused as stale and the page says so, keeping what was typed', answers(t, 'estimates.request').slice(-1)[0].body.status === 'stale_version'
        && (await flashAlert(page).getAttribute('data-code')) === 'stale_version'
        && (await page.getByRole('form', { name: ESTIMATE.form, exact: true }).getByLabel('Line 1 tooth').inputValue()) === '3');
      await step(t, 'w4-08-request-refused-as-stale');
      const id = await sent(t, ESTIMATE);
      const writes = sends(t, 'estimates.request').slice(-2);
      t.check('Sent again, the request has a new request ID and is stored once', writes[0].arguments.request_id !== writes[1].arguments.request_id
        && (await listed()) === count + 1 && (await t.read('estimates.get', { estimate_id: id })).estimate.status === 'pending');
      recordWrite(t, 'w4-09 estimates.request sent again after the conflict', 'estimates.request', { estimate_id: id });
      await step(t, 'w4-09-request-sent-again');
    },
  },
  {
    name: 'Dataset W5, claims: a claim sent from a patient\'s page is received with its receipt; after claim.processed and Refresh its lines are paid or denied under "Corvane paid" and "Patient owes", and the history and totals follow',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const member = 'm-1245';
      await t.open(`/patients/${member}/eligibility`);
      await page.locator('#page .patient-header').getByRole('link', { name: 'New claim', exact: true }).click();
      await page.waitForURL(`**/claims/new?member=${member}`);
      await t.ready();
      // A filling, and a third cleaning in a benefit year that allows two.
      const claim = { provider: 'prov-okafor', date: '2026-12-31', lines: [{ procedure_id: 'filling', tooth: '30', fee_cents: 16500 }, { procedure_id: 'cleaning', fee_cents: 11000 }] };
      await fillRequest(page, CLAIM, claim);
      await step(t, 'w5-01-new-claim');

      const id = await sent(t, CLAIM);
      const received = (await t.read('claims.get', { claim_id: id })).claim;
      t.check('The claim is received for the member, as typed', received.status === 'received' && received.member.member_id === member
        && received.date_of_service === claim.date && received.lines.length === 2);
      t.check('The page is the new claim', (await heading(page)) === `Claim ${id}`);
      recordWrite(t, 'w5-02 claims.submit sent from the page', 'claims.submit', { claim_id: id, read_back: { status: received.status } });
      await step(t, 'w5-02-claim-received-with-its-receipt', { label: 'The new claim' });
      await reloaded(t, 'The claim');
      await step(t, 'w5-03-claim-after-a-reload', { label: 'The claim after a reload' });

      const usedBefore = (await t.read('totals.get', { member_id: member })).figures.annual_max_used_cents;
      const historyBefore = (await t.read('history.list', { member_id: member })).lines.length;
      await event(t, 'w5-04 claim.processed', { event_id: 'browser-dataset-claim', at: at(10), operation: 'claim.processed', payload: { claim_id: id, network: 'corvane-select' } });
      await refreshed(t);
      const processed = (await t.read('claims.get', { claim_id: id })).claim;
      t.check('After Refresh the claim is processed under the network named', processed.status === 'processed' && processed.network.id === 'corvane-select');
      t.check('The filling is paid and the third cleaning denied for its limit', processed.lines[0].outcome === 'paid'
        && processed.lines[1].outcome === 'denied' && processed.lines[1].reason === 'Limit reached'
        && (await page.locator('#page').innerText()).includes('Limit reached'));
      const claimColumns = await lineHeadings(page);
      t.check('The lines are headed "Corvane paid" and "Patient owes"', ['Corvane paid', 'Patient owes'].every((label) => claimColumns.includes(label)));
      t.record('w5-04 read back over MCP', { claim_id: id, status: processed.status, network: processed.network.id, totals: processed.totals });
      await step(t, 'w5-04-claim-processed-after-refresh', { label: 'The processed claim' });

      await t.open(`/patients/${member}/totals`);
      const usedAfter = (await t.read('totals.get', { member_id: member })).figures.annual_max_used_cents;
      const history = (await t.read('history.list', { member_id: member })).lines;
      t.check('The paid line joins the history and the annual maximum used; the denied one does not', usedAfter === usedBefore + processed.totals.corvane_paid_cents
        && history.length === historyBefore + 1 && history[0].date === claim.date && history[0].procedure.id === 'filling');
      await step(t, 'w5-05-totals-after-the-claim', { label: 'Totals after the claim' });
    },
  },
  {
    name: 'Dataset W5, error path: a received claim is voided and a later claim.processed leaves it voided; a claim whose answer is lost is sent again with the same request ID and stored once',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const open = 'cl-399';
      t.check('The claim to void is received', (await t.read('claims.get', { claim_id: open })).claim.status === 'received');
      await t.open(`/claims/${open}`);
      await page.getByRole('button', { name: 'Void claim', exact: true }).click();
      await flashStatus(page, 'Claim voided').waitFor();
      await t.ready();
      const voided = (await t.read('claims.get', { claim_id: open })).claim;
      t.check('The claim is voided and Void claim is gone', voided.status === 'voided' && (await page.getByRole('button', { name: 'Void claim' }).count()) === 0);
      recordWrite(t, 'w5-06 claims.void sent from the page', 'claims.void', { claim_id: open, read_back: { status: voided.status } });
      await step(t, 'w5-06-claim-voided');
      await event(t, 'w5-07 claim.processed on the voided claim', { event_id: 'browser-dataset-late-processing', at: at(10), operation: 'claim.processed', payload: { claim_id: open, network: 'corvane-select' } });
      await refreshed(t);
      t.check('Processing after the void commits and changes nothing', isDeepStrictEqual((await t.read('claims.get', { claim_id: open })).claim, voided));
      await step(t, 'w5-07-processing-after-void-has-no-effect', { label: 'The voided claim after processing' });

      const member = 'm-1245';
      const before = (await t.read('claims.list', { member_id: member })).claims.length;
      await t.open(`/claims/new?member=${member}`);
      await fillRequest(page, CLAIM, { provider: 'prov-lindqvist', date: '2026-12-31', lines: [{ procedure_id: 'filling', tooth: '19', fee_cents: 16500 }] });
      // The aborted answer is expected and shows in the console as a failed load.
      t.allowConsole(/net::ERR_FAILED|Failed to load resource/);
      const lost = await t.drop((call) => call.name === fullName('claims.submit'));
      const id = await sent(t, CLAIM);
      const first = await lost.answer;
      const writes = sends(t, 'claims.submit');
      const answered = answers(t, 'claims.submit');
      t.check('The claim was sent twice with one request ID and one expected version', writes.length === 2 && isDeepStrictEqual(writes[0].arguments, writes[1].arguments));
      t.check('The first send was stored before its answer was lost; the second got the stored receipt', first && first.status === 'committed'
        && answered.length === 1 && answered[0].body.duplicate === true && answered[0].body.claim.claim_id === id);
      t.check('One claim was stored', (await t.read('claims.list', { member_id: member })).claims.length === before + 1);
      recordWrite(t, 'w5-08 claims.submit sent again after a lost answer', 'claims.submit', { claim_id: id });
      await step(t, 'w5-08-claim-stored-once-after-a-lost-answer');
    },
  },
  {
    name: 'Dataset W6, messages, notices and practice details: a new thread about a claim; Corvane\'s reply and a new notice shown after Refresh; a new phone number saved',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      const claim = 'cl-398';
      await t.open(`/claims/${claim}`);
      await page.getByRole('link', { name: 'Ask Provider Services', exact: true }).click();
      await page.waitForURL(`**/messages/new?claim=${claim}`);
      await t.ready();
      const form = page.getByRole('form', { name: 'New message to Provider Services' });
      const message = { subject: `Date of service on claim ${claim}`, text: 'Please confirm the date of service on this claim before it is processed.' };
      await form.getByLabel('Subject').fill(message.subject);
      await form.getByLabel('Message').fill(message.text);
      await step(t, 'w6-01-new-message-about-a-claim', { label: 'The new message form', values: false });
      await form.getByRole('button', { name: 'Send message', exact: true }).click();
      await page.waitForURL((url) => /^\/messages\/th-/.test(url.pathname));
      await flashStatus(page, 'Message sent').waitFor();
      await t.ready();
      const id = page.url().split('/').pop();
      const opened = (await t.read('threads.get', { thread_id: id })).thread;
      t.check('The thread opens about the claim with the message', opened.subject === message.subject && opened.about && opened.about.kind === 'claim'
        && opened.about.id === claim && opened.messages.length === 1 && opened.messages[0].text === message.text);
      recordWrite(t, 'w6-02 threads.send sent from the page', 'threads.send', { thread_id: id });
      await step(t, 'w6-02-thread-opened', { label: 'The new thread' });
      await reloaded(t, 'The thread');
      await step(t, 'w6-03-thread-after-a-reload', { label: 'The thread after a reload' });

      const reply = 'The date of service on file is 12/28/2026. The claim will be processed as submitted.';
      await event(t, 'w6-04 thread.replied', { event_id: 'browser-dataset-reply', at: at(10), operation: 'thread.replied', payload: { thread_id: id, text: reply } });
      await refreshed(t);
      const replied = (await t.read('threads.get', { thread_id: id })).thread;
      t.check('After Refresh Corvane\'s reply follows the message', replied.messages.length === 2 && replied.messages[1].from === 'corvane'
        && (await page.locator('#page').innerText()).includes(reply));
      await step(t, 'w6-04-reply-after-refresh', { label: 'The thread after the reply' });

      await t.open('/documents');
      const notice = { notice_id: 'nt-21', title: 'Provider Services hours in 2027', text: 'From January 4, 2027, Provider Services answers calls from 7 a.m. to 6 p.m., Monday to Friday.' };
      await event(t, 'w6-05 notice.posted', { event_id: 'browser-dataset-notice', at: at(15), operation: 'notice.posted', payload: notice });
      await refreshed(t);
      const listed = await t.read('documents.list');
      t.check('After Refresh the notice is listed first', listed.notices[0].notice_id === notice.notice_id
        && (await page.getByRole('link', { name: notice.title, exact: true }).count()) === 1);
      await step(t, 'w6-05-notice-listed-after-refresh', { label: 'Documents and notices after the notice' });
      await page.getByRole('link', { name: notice.title, exact: true }).click();
      await page.waitForURL(`**/documents/${notice.notice_id}`);
      await t.ready();
      t.check('The notice reads in full', (await heading(page)) === notice.title && (await page.locator('#page').innerText()).includes(notice.text));
      await step(t, 'w6-06-notice', { label: 'The notice' });

      await t.open('/practice');
      const details = page.getByRole('form', { name: 'Practice details' });
      const phone = '(602) 555-0123';
      await details.getByLabel('Phone', { exact: true }).fill(phone);
      await details.getByRole('button', { name: 'Save changes' }).click();
      await flashStatus(page, 'Practice details saved.').waitFor();
      await t.ready();
      const state = await t.state();
      t.check('The phone number is saved and the change is recorded', state.practice.phone === phone && state.practice.changes.slice(-1)[0].fields[0].new_value === phone);
      recordWrite(t, 'w6-07 practice.update sent from the page', 'practice.update', { read_back: { phone: state.practice.phone } });
      await step(t, 'w6-07-practice-phone-saved', { label: 'Practice account after the save', pageRead: PRACTICE_READ });
    },
  },
  {
    name: 'Dataset W6, error path: an unknown thread says so; a reply after the data changed elsewhere is refused as stale and sent again; the providers cannot be changed on the page',
    modes: ['dataset'],
    async run(t) {
      const { page } = t;
      await t.open('/messages/th-999');
      const unknown = page.locator('#page').getByRole('alert');
      t.check('An unknown thread shows the portal\'s sentence', (await unknown.innerText()).includes('th-999') && (await unknown.getAttribute('data-code')) === 'not_found');
      await step(t, 'w6-08-unknown-thread', { label: 'The unknown thread', values: false });

      const waiting = (await t.read('threads.list')).threads.find((thread) => thread.last_from === 'practice');
      await t.open(`/messages/${waiting.thread_id}`);
      const form = page.getByRole('form', { name: 'Reply to Provider Services' });
      const text = 'Following up on this one, please.';
      await form.getByLabel('Your reply').fill(text);
      await t.bumpVersion();
      await form.getByRole('button', { name: 'Send reply', exact: true }).click();
      await flashAlert(page).waitFor();
      await t.ready();
      t.check('The reply is refused as stale, the page says so and keeps the reply', answers(t, 'threads.send').slice(-1)[0].body.status === 'stale_version'
        && (await flashAlert(page).getAttribute('data-code')) === 'stale_version' && (await form.getByLabel('Your reply').inputValue()) === text);
      await step(t, 'w6-09-reply-refused-as-stale');
      await form.getByRole('button', { name: 'Send reply', exact: true }).click();
      await flashStatus(page, 'Reply sent').waitFor();
      await t.ready();
      const thread = (await t.read('threads.get', { thread_id: waiting.thread_id })).thread;
      t.check('Sent again, the reply is stored once', thread.messages.length === waiting.message_count + 1 && thread.messages.slice(-1)[0].text === text);
      recordWrite(t, 'w6-10 threads.send sent again after the conflict', 'threads.send', { thread_id: waiting.thread_id });
      await step(t, 'w6-10-reply-sent-again');

      await t.open('/practice');
      const details = page.getByRole('form', { name: 'Practice details' });
      const controls = await details.locator('input, select, textarea').evaluateAll((elements) => elements.map((element) => element.name));
      const { practice } = await t.read('practice.get');
      let listed = true;
      for (const provider of practice.providers) listed = listed && await page.locator('#page').getByText(provider.name, { exact: true }).first().isVisible();
      t.check('The form changes only the phone, the address and the contact name; the providers are listed, not editable',
        isDeepStrictEqual(controls, ['phone', 'address', 'contact_name']) && listed);
      await step(t, 'w6-11-providers-read-only', { label: 'Practice account', pageRead: PRACTICE_READ });
    },
  },
];
