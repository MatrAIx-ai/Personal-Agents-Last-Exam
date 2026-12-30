'use strict';
// The pages when things do not go smoothly: refused and stale saves, lost connections,
// double clicks, closed forms, contradicting states, other counties and a phone screen.
// tests/browser.check.cjs drives the ordinary workflows.
//
//   node apps/venire/tests/states.check.cjs [--output report.json] [--shots dir]
//
// Three parts run side by side, each on its own run and browser context.
const fs = require('fs');
const os = require('os');
const path = require('path');

const APP_DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(APP_DIR, '../..');
const { prepare } = require(path.join(ROOT, 'runtime/prepare.cjs'));
const { start } = require(path.join(ROOT, 'runtime/web/server.cjs'));
const { Client } = require(path.join(ROOT, 'runtime/client.cjs'));
const { chromium } = require(require.resolve('playwright', { paths: [ROOT] }));

const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? path.resolve(process.argv[i + 1]) : null; };
const OUTPUT = arg('--output'), SHOTS = arg('--shots');
const SMN = 'smn-000002';
const at = (date, time) => date + 'T' + time + ':00-05:00';
const read = file => JSON.parse(fs.readFileSync(path.join(APP_DIR, file), 'utf8'));
const ANSWERS = {
  email: 'amara.lindqvist@example.com', date_of_birth: '1988-07-14', mobile_phone: '609-555-0143', text_opt_out: false,
  part1: { county_resident: true, us_citizen: true, age_18_or_older: true, reads_english: true, able_to_serve: true, no_disqualifying_conviction: true },
  part2: { occupation: 'Pharmacy technician', employer_type: 'private', served_before: true, last_service_date: '2025-03-10', accommodation_needed: false, accommodation_note: '' },
};
const results = [];
const check = (name, ok, detail) => { if (process.env.VERBOSE) console.error((ok ? 'ok   ' : 'NOT  ') + (performance.now() / 1000).toFixed(1) + ' ' + name); results.push({ name, ok: !!ok, ...(ok || detail === undefined ? {} : { detail: String(detail) }) }); if (!ok) console.error('FAIL ' + name + (detail !== undefined ? ': ' + detail : '')); };
const INTERNAL = /\d{4}-\d{2}-\d{2}T|venire\.\w|inputSchema|Failed to fetch|[{}]/;

// One run of Venire with its page, an Infra client and a second Agent client.
async function open(part, prepared, stateDir, browser, viewport = { width: 1280, height: 900 }) {
  const host = await start({ app: 'venire', registry: prepared.registry, stateDir, run: 'venire-states-' + part, profile: 'sandbox' });
  const client = async role => { const c = new Client('venire', role, host.run, stateDir, 'venire-states-' + part + '-' + role, { registry: host.registry }); await c.initialize(); return c; };
  const infra = await client('infra'), agent = await client('agent');
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const origin = new URL(host.accessUrl).origin;
  const problems = [];
  page.on('pageerror', e => problems.push(e.message));
  const pending = new Set(); // requests without an answer, named when a page does not settle
  page.on('request', r => pending.add(r));
  for (const event of ['requestfinished', 'requestfailed']) page.on(event, r => pending.delete(r));
  let n = 0;
  const t = {
    host, infra, agent, context, page, problems,
    version: async () => (await infra.call('env.snapshot')).version,
    data: async () => (await infra.call('env.snapshot')).snapshot.data,
    async event(when, operation, payload) {
      const r = await infra.call('env.apply_event', { expected_version: await t.version(), event: { event_id: 'evt-' + part + '-' + (++n), at: when, operation, payload } });
      if (r.status !== 'committed') throw new Error(operation + ': ' + r.status + ' ' + r.message);
    },
    async advance(when) {
      const r = await infra.call('env.advance_time', { expected_version: await t.version(), virtual_now: when, request_id: 'clock-' + (++n) });
      if (r.status !== 'committed') throw new Error('advance_time: ' + r.status);
    },
    async reset() { await infra.call('env.reset', { expected_version: await t.version(), profile: 'sandbox' }); },
    async load(seed) {
      const entry = read('fixtures/evaluation/index.json').accounts.find(a => a.seed.endsWith('/' + seed + '.json'));
      const all = read('fixtures/evaluation/binding.json'), data = read(entry.seed);
      const binding = { people: all.people.filter(p => p.person_id === data.owner_person_id), accounts: all.accounts.filter(a => a.account_id === data.account_id), objects: {} };
      const r = await infra.call('env.load_seed', { expected_version: await t.version(), data, binding, virtual_now: entry.clock });
      if (r.status !== 'ready') throw new Error('load_seed: ' + JSON.stringify(r).slice(0, 400));
      return data;
    },
    async write(name, args) {
      const r = await agent.call(name, { ...args, expected_version: await t.version(), request_id: 'other-' + (++n) });
      if (r.status !== 'committed') throw new Error(name + ': ' + r.status + ' ' + r.message);
      return r;
    },
    async answered({ orientation = true } = {}) {
      await t.write('venire.questionnaire.save', { id: SMN, patch: ANSWERS });
      await t.write('venire.questionnaire.submit', { id: SMN, certify: true });
      if (orientation) await t.write('venire.orientation.certify', { id: SMN, certify: true });
    },
    ready: () => page.waitForSelector('#app[aria-busy=false]'),
    async goto(route) { await page.goto(origin + route); await t.ready(); },
    async act(fn) {
      const renders = () => page.evaluate(() => Number(document.querySelector('#app').dataset.renders || 0));
      const before = await renders();
      await fn();
      await page.waitForFunction(b => Number(document.querySelector('#app').dataset.renders || 0) > b && document.querySelector('#app').getAttribute('aria-busy') === 'false' && !document.querySelector('#main button:disabled'), before, { timeout: 15000 }).catch(async error => {
        const state = await page.evaluate(() => ({ path: location.pathname, busy: document.querySelector('#app').getAttribute('aria-busy'), renders: document.querySelector('#app').dataset.renders, disabled: document.querySelectorAll('#main button:disabled').length, message: document.querySelector('#messages')?.innerText }));
        throw new Error('the page did not settle: ' + JSON.stringify({ before, ...state, open: [...pending].map(r => (r.postData() || r.url()).slice(0, 100)) }) + error.stack.split('\n').slice(1).join('\n'));
      });
    },
    click: selector => t.act(() => page.click(selector)),
    text: async selector => (await page.locator(selector).first().innerText()).trim(),
    message: async () => (await page.locator('#messages').innerText()).trim(),
    count: selector => page.locator(selector).count(),
    where: () => new URL(page.url()).pathname,
    async signIn(participant = '0004471029', zip = '08891', last = 'Lindqvist') {
      await page.goto(host.accessUrl); await t.ready();
      if (t.where() !== '/') await t.goto('/');
      await page.fill('#participant', participant); await page.fill('#zip', zip); await page.fill('#last-name', last);
      await t.click('#login button[type=submit]');
    },
    async shot(name) { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 70, fullPage: true }); } },
    // Two presses in the same place, as a double click arrives.
    async twice(selector, gap) {
      await page.locator(selector).scrollIntoViewIfNeeded();
      const box = await page.locator(selector).boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.click(x, y); await page.waitForTimeout(gap); await page.mouse.click(x, y);
      await page.waitForTimeout(500); await t.ready();
    },
    // Lets writes reach Venire but drops their answers, `times` times.
    async dropAnswers(name, times) {
      let left = times;
      await page.route('**/api/call', async route => {
        if (left && route.request().postDataJSON().name === name) { left--; await route.fetch(); await route.abort('failed'); } else await route.continue();
      });
    },
    async close() { await context.close(); await agent.close(); await infra.close(); await host.close(); },
  };
  return t;
}

// ---- typed text, documents and lost connections ------------------------------------------------
async function typing(t) {
  const { page, context } = t;
  await t.signIn();
  // 4. a refused save
  await t.goto('/portal/profile/edit');
  await page.fill('#p-email', 'amara.new@example.com'); await page.fill('#p-line1', '7 Quarry Lane'); await page.fill('#p-county', 'Rowan');
  await t.click('#profile-save');
  const typed = async () => [await page.inputValue('#p-email'), await page.inputValue('#p-line1'), await page.inputValue('#p-county')].join('|');
  check('a refused profile save shows why and keeps every typed field', /serves Calder County only/.test(await t.message()) && await typed() === 'amara.new@example.com|7 Quarry Lane|Rowan', await typed());
  await t.shot('refused-profile-save');
  await t.write('venire.profile.update', { patch: { mobile_phone: '609-555-0199' } });
  await page.fill('#p-county', 'Calder');
  await t.click('#profile-save');
  check('a stale save keeps the typed fields and refreshes the untouched one', await typed() === 'amara.new@example.com|7 Quarry Lane|Calder' && await page.inputValue('#p-mobile') === '609-555-0199');
  // 13. only what changed
  await t.click('#profile-save');
  let note = (await t.data()).notifications.at(-1);
  check('the notice names the email and address only', /^Your email address and mailing address were updated/.test(note.text), note.text);
  const before = await t.version();
  await t.goto('/portal/profile/edit');
  await t.click('#profile-save');
  check('saving without a change stores nothing and says so', /no changes/.test(await t.message()) && JSON.stringify(await t.version()) === JSON.stringify(before));

  // the questionnaire
  await t.goto('/portal/questionnaire/required');
  await page.fill('#q-dob', '1988-07-14'); await page.fill('#q-mobile', '609-555-0111');
  await t.write('venire.profile.update', { patch: { text_opt_out: true } });
  await t.click('#q-required button[type=submit]');
  check('the questionnaire keeps typed answers after a stale save', /changed since/.test(await t.message()) && await page.inputValue('#q-dob') === '1988-07-14' && await page.inputValue('#q-mobile') === '609-555-0111');
  await page.fill('#q-dob', '2031-01-01'); await page.fill('#q-mobile', 'abc');
  await t.click('#q-required button[type=submit]');
  check('an impossible answer is refused in words and stays to be corrected', /mobile phone number/.test(await t.message()) && await page.inputValue('#q-mobile') === 'abc', await t.message());
  await page.fill('#q-mobile', '609-555-0111');
  await t.click('#q-required button[type=submit]');
  check('so is a date of birth in the future', /must be a date in the past/.test(await t.message()) && t.where().endsWith('/required'), await t.message());
  await page.fill('#q-dob', '1988-07-14');

  // 7. offline: a message, nothing lost, nothing applied behind the juror's back
  await t.goto('/portal/profile/edit');
  const stored = (await t.data()).profile.mailing_address.line1;
  await page.fill('#p-line1', '1 Abandoned Road');
  await context.setOffline(true);
  await t.click('#profile-save');
  check('an offline save says the answer was lost and keeps the text', /connection was lost/.test(await t.message()) && await page.inputValue('#p-line1') === '1 Abandoned Road', await t.message());
  await t.shot('offline-save');
  await t.click('.message-action');
  check('Check again while still offline says the same', /connection was lost/.test(await t.message()));
  await t.click('#profile-cancel');
  check('a link while offline leaves the page and its text in place', /cannot be reached/.test(await t.message()) && t.where() === '/portal/profile/edit' && await page.inputValue('#p-line1') === '1 Abandoned Road', await t.message());
  await context.setOffline(false);
  await t.click('#profile-cancel');
  check('back online, Cancel drops the change and says it was not saved', /not saved/.test(await t.message()) && t.where() === '/portal/profile' && (await t.data()).profile.mailing_address.line1 === stored, await t.message());
  await t.goto('/portal/profile/edit');
  await page.fill('#p-line1', '1 Abandoned Road');
  await context.setOffline(true); await t.click('#profile-save'); await context.setOffline(false);
  const count = (await t.data()).notifications.length;
  await page.fill('#p-line1', '2 Chosen Road');
  await t.click('#profile-save');
  check('another address typed after a lost save is the only one stored', (await t.data()).profile.mailing_address.line1 === '2 Chosen Road' && (await t.data()).notifications.length === count + 1);
  await t.goto('/portal/profile/edit');
  await page.fill('#p-line1', '3 Retry Road');
  await context.setOffline(true); await t.click('#profile-save'); await context.setOffline(false);
  await t.click('.message-action');
  check('Check again says a save that never arrived was not saved, and keeps the text', /was not saved/.test(await t.message()) && await page.inputValue('#p-line1') === '3 Retry Road', await t.message());
  await t.click('#profile-save');
  check('and it can be sent again', (await t.data()).profile.mailing_address.line1 === '3 Retry Road');

  // 5. document names
  await t.reset(); await t.answered();
  await t.goto('/portal/requests/new');
  await t.act(() => page.check('input[name=kind][value=excuse]'));
  await page.fill('#excuse-docs', 'half-typed.pdf');
  await t.act(() => page.selectOption('#excuse-reason', 'prior_service'));
  check('choosing the reason keeps a typed document name', await page.inputValue('#excuse-docs') === 'half-typed.pdf');
  await page.press('#excuse-docs', 'Enter');
  check('Enter attaches the document and sends nothing', await t.count('#excuse-docs-list li') === 1 && (await t.data()).service_requests.length === 0);
  await page.fill('#excuse-docs', 'second.pdf');
  await t.click('#excuse-submit');
  check('a name left in the box stops the request with an explanation', /"second\.pdf" is not attached yet/.test(await t.message()) && (await t.data()).service_requests.length === 0 && await page.inputValue('#excuse-docs') === 'second.pdf');
  // One failed read must not sign the juror out or drop the draft.
  await page.route('**/api/call', route => route.abort('failed'), { times: 1 });
  await t.click('.portal-links a[href="/portal/history"]');
  check('a failed read says so and keeps the juror signed in', /cannot be reached/.test(await t.message()) && t.where() === '/portal/requests/new', await t.message());
  await t.click('.message-action');
  check('Try again opens the page', t.where() === '/portal/history');
  await t.goto('/portal/requests/new');
  check('and the unsent request is still there', await t.count('#excuse-docs-list li') === 1);
  // 6. an excuse's documents are not part of a deferral
  await t.act(() => page.selectOption('#excuse-reason', 'medical'));
  await t.act(() => page.check('input[name=kind][value=deferral]'));
  await page.locator('#deferral-dates input').first().check();
  await page.selectOption('#deferral-reason', 'employment');
  await t.click('#deferral-next');
  // 3. the court changes the seats: words, then the new terms, then it goes through
  const quote = await page.evaluate(() => JSON.parse(sessionStorage.getItem('venire-request-draft')).quote);
  await t.event(at('2026-11-02', '10:00'), 'venire.date.fill', { date_id: quote.date_id, courthouse_id: 'ch-calder', seats_left: 3 });
  const seats = async () => /Seats left on that date\s*3/.test(await page.innerText('.portal-main'));
  await t.click('#deferral-submit');
  check('a Submit on old terms is refused and the review shows the new ones', /changed since/.test(await t.message()) && await seats());
  // After a reload the page is at the current version but the draft still holds older terms.
  await page.evaluate(() => { const d = JSON.parse(sessionStorage.getItem('venire-request-draft')); d.quote.seats_left = 9; sessionStorage.setItem('venire-request-draft', JSON.stringify(d)); });
  await page.reload(); await t.ready();
  await t.click('#deferral-submit');
  check('changed terms are explained in words and shown', /08:00 on .* with 3 seats left/.test(await t.message()) && !INTERNAL.test(await t.message()) && await seats(), await t.message());
  await t.shot('changed-terms');
  await t.click('#deferral-submit');
  const first = (await t.data()).service_requests[0];
  check('after the seats change, one more Submit on the new terms files the deferral', first && first.kind === 'deferral');
  check('the stored deferral carries no document of the excuse', first && first.documents.length === 0);
  await t.shot('deferral-without-documents');

  // Send documents
  await t.event(at('2026-11-03', '10:00'), 'venire.request.decide', { service_request_id: first.id, decision: 'more_info_needed', documents_by: at('2026-11-20', '12:00'), note: 'Send proof.' });
  await t.goto('/portal/requests/' + first.id);
  await t.click('#send-docs');
  check('Send documents without one asks for one', /Attach at least one document/.test(await t.message()));
  await page.fill('#more-docs', 'proof.pdf');
  await t.click('#send-docs');
  check('a typed name that is not attached is explained and stays', /"proof\.pdf" is not attached yet/.test(await t.message()) && await page.inputValue('#more-docs') === 'proof.pdf');
  await page.press('#more-docs', 'Enter');
  await t.write('venire.profile.update', { patch: { text_opt_out: true } });
  await t.click('#send-docs');
  check('a refused send keeps the attached document', /changed since/.test(await t.message()) && await t.count('#more-docs-list li') === 1);
  await t.click('#send-docs');
  check('and it is sent once accepted', (await t.data()).service_requests[0].documents.map(d => d.name).join() === 'proof.pdf');

  // 7. the answer to an excuse is lost twice, but the request is stored
  await t.reset(); await t.answered();
  await t.goto('/portal/requests/new');
  await t.act(() => page.check('input[name=kind][value=excuse]'));
  await t.act(() => page.selectOption('#excuse-reason', 'prior_service'));
  await t.dropAnswers('venire.excuse.submit', 2);
  await t.click('#excuse-submit');
  const lost = await t.message();
  check('a lost answer is not called a failure', /cannot tell whether your change was saved/.test(lost) && !INTERNAL.test(lost), lost);
  await t.click('.message-action');
  check('Check again finds the stored request and opens it', /submitted/.test(await t.message()) && /^\/portal\/requests\/sr-/.test(t.where()) && (await t.data()).service_requests.length === 1, await t.message());
  await page.unroute('**/api/call');
  check('the draft of the stored request is gone', await page.evaluate(() => sessionStorage.getItem('venire-request-draft')) === null);
}

// ---- double clicks, closed forms and order ------------------------------------------------------
async function states(t) {
  const { page } = t;
  await t.signIn();
  const slow = ms => page.route('**/api/call', async route => { await new Promise(r => setTimeout(r, ms)); await route.continue(); });
  // 8. double clicks
  for (const [gap, delay] of [[60, 0], [60, 100], [200, 100]]) {
    await t.reset();
    await t.write('venire.questionnaire.save', { id: SMN, patch: ANSWERS });
    await t.goto('/portal/questionnaire/review');
    await page.check('#q-certify');
    if (delay) await slow(delay);
    await t.twice('#q-accept', gap);
    await page.waitForFunction(() => location.pathname === '/portal' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, { timeout: 8000 }).catch(() => {});
    check('Accept twice ' + gap + ' ms apart with answers ' + delay + ' ms late shows the success once', /submitted/.test(await t.message()) && t.where() === '/portal', t.where() + ' ' + await t.message());
    await page.unroute('**/api/call');
  }
  // 12. the newest of notices with the same time
  await t.write('venire.orientation.certify', { id: SMN, certify: true });
  await t.goto('/portal');
  check('Latest notice is the newest although the clock has not moved', /Juror orientation completed/.test(await page.innerText('#app')));
  await t.goto('/portal/notices');
  const listed = await page.$$eval('#notices li .strong', els => els.map(e => e.textContent));
  check('Notices lists the later of two with the same time first', listed[0] === 'Juror orientation completed' && /^Questionnaire received/.test(listed[1]), listed.slice(0, 2));

  // 14. closed forms
  const quoteFor = async id => (await t.agent.call('venire.deferral.preview', { id: SMN, date_id: id })).quote;
  await t.write('venire.deferral.confirm', { id: SMN, date_id: 'dt-2027-01-11', reason: 'employment', quote: await quoteFor('dt-2027-01-11') });
  await t.write('venire.service_requests.withdraw', { id: 'sr-000001' });
  await t.goto('/portal/requests/new');
  await t.act(() => page.check('input[name=kind][value=deferral]'));
  check('with the deferral used the form is replaced by an explanation', /already used the one deferral/.test(await t.text('#deferral-used')) && await t.count('#deferral-dates, #deferral-next') === 0);
  await t.shot('deferral-used');
  await t.write('venire.excuse.submit', { id: SMN, reason: 'medical', documents: [{ name: 'Physician certification' }] });
  await t.event(at('2026-11-05', '10:00'), 'venire.request.decide', { service_request_id: 'sr-000002', decision: 'more_info_needed', documents_by: at('2026-11-20', '12:00'), note: 'Send a signed copy.' });
  await t.advance(at('2026-11-21', '09:00'));
  await t.goto('/portal/requests/sr-000002');
  check('a request denied for missing documents offers no form to send them', await t.count('#deadline-denied') === 1 && await t.count('#add-docs') === 0);
  await t.advance(at('2026-11-27', '08:00'));
  await t.goto('/portal/questionnaire/part-1');
  check('after its due time a submitted questionnaire is read-only', /can no longer change online/.test(await t.text('#questionnaire-locked')) && await t.count('#app form') === 0 && !/still change an answer/.test(await page.innerText('#app')));
  await t.shot('submitted-questionnaire-closed');

  // 10. the instruction for a date a deferral has moved
  await t.reset(); await t.answered();
  await t.write('venire.deferral.confirm', { id: SMN, date_id: 'dt-2027-01-11', reason: 'employment', quote: await quoteFor('dt-2027-01-11') });
  await t.event(at('2026-11-20', '15:00'), 'venire.reporting.post', { summons_id: SMN, instruction: 'report', report_at: at('2026-11-30', '08:00'), room: 'Room 210', message: 'Report on November 30.' });
  await t.event(at('2026-11-23', '10:00'), 'venire.request.decide', { service_request_id: 'sr-000001', decision: 'granted', documents_by: null, note: '' });
  await t.goto('/portal/reporting');
  check('after a granted deferral the page drops the old instruction', /01\/11\/2027/.test(await page.innerText('#app')) && /No reporting instruction has been sent yet/.test(await t.text('#instruction')) && !/November 30/.test(await page.innerText('.portal-main')));

  // 9 and 2. an excused juror of another county
  const soren = await t.load('soren-lachance');
  const summons = soren.summonses.at(-1), zip = soren.profile.mailing_address.postal_code;
  await t.goto('/jurors/reporting');
  for (const route of ['/', '/jurors/reporting', '/jurors/excusal-requests', '/jurors/rescheduling-requests', '/jurors/contact', '/no/such/page']) {
    await t.goto(route);
    const all = await page.innerText('#app') + (await page.$$eval('[alt], [aria-label]', els => els.map(e => (e.getAttribute('alt') || '') + ' ' + (e.getAttribute('aria-label') || '')).join(' ')));
    check(route + ' names the juror\'s own county and no other', /Iverton County Courts/.test(await t.text('.masthead')) && /Iverton County/.test(await t.text('.footer')) && !/Calder/.test(all));
  }
  for (const file of ['postcard-front.svg', 'postcard-back.svg', 'index.html']) check(file + ' names no county', !/Calder|Larkfield/i.test(fs.readFileSync(path.join(APP_DIR, 'gui', file), 'utf8')));
  await t.goto('/');
  await page.fill('#participant', summons.participant_id); await page.fill('#zip', zip); await page.fill('#last-name', 'Lachance');
  await t.click('#login button[type=submit]');
  const home = await page.innerText('.portal-main');
  check('an excused juror\'s home says they do not need to report and asks for no video', summons.status === 'excused' && /do not need to report/.test(home) && !/Watch the mandatory/.test(home), summons.status);
  await t.shot('excused-home');
  await t.goto('/portal/reporting');
  check('the reporting page agrees', /You are excused/.test(await t.text('#instruction')) && !/date stands/.test(await page.innerText('.portal-main')));
  await t.goto('/portal/orientation');
  check('and the orientation page asks for no certification', await t.count('#o-closed') === 1 && await t.count('#o-form') === 0);
}

// ---- a phone ---------------------------------------------------------------------------------
async function phone(t) {
  const { page } = t;
  await t.signIn();
  await t.answered({ orientation: false });
  await t.goto('/portal/orientation');
  await page.check('#o-certify');
  await t.twice('#o-form button[type=submit]', 60);
  check('at 390 px a double click on orientation Submit shows the success', /Orientation certified/.test(await t.message()) && t.where() === '/portal', t.where() + ' ' + await t.message());
  await t.write('venire.excuse.submit', { id: SMN, reason: 'medical', documents: [{ name: 'Physician certification.pdf' }] });
  await t.goto('/portal/requests/sr-000001');
  await t.twice('#withdraw', 60);
  check('at 390 px a double click on Withdraw shows the success', /withdrawn/.test(await t.message()) && t.where() === '/portal/requests/sr-000001', t.where() + ' ' + await t.message());
  for (const route of ['/', '/jurors/reporting', '/jurors/excusal-requests', '/jurors/rescheduling-requests', '/jurors/contact', '/portal', '/portal/questionnaire/required', '/portal/questionnaire/part-1',
    '/portal/questionnaire/part-2', '/portal/questionnaire/review', '/portal/orientation', '/portal/requests', '/portal/requests/new', '/portal/requests/sr-000001', '/portal/reporting', '/portal/history',
    '/portal/profile', '/portal/profile/edit', '/portal/resources', '/portal/notices']) {
    await t.goto(route);
    const [over, out] = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      return [document.documentElement.scrollWidth - width, [...document.querySelectorAll('#main button, #main a')].filter(e => e.offsetParent && e.getBoundingClientRect().right > width + 1).length];
    });
    check('at 390 px ' + route + ' does not scroll sideways', over <= 0 && out === 0, over + ' px, ' + out + ' controls outside');
    if (['/jurors/contact', '/portal/requests', '/portal/questionnaire/review'].includes(route)) await t.shot('phone' + route.replace(/\//g, '-'));
  }
  await t.goto('/portal');
  await page.locator('a[href="/portal/notices"]').last().scrollIntoViewIfNeeded();
  await t.act(() => page.locator('.card a[href="/portal/notices"]').click());
  check('a followed link opens the new page at its top', await page.evaluate(() => scrollY) === 0 && t.where() === '/portal/notices', await page.evaluate(() => scrollY));
}

(async () => {
  const prepared = prepare(APP_DIR);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'venire-states-'));
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
  try {
    await Promise.all([['typing', typing], ['states', states], ['phone', phone, { width: 390, height: 844 }]].map(async ([name, run, viewport]) => {
      const t = await open(name, prepared, stateDir, browser, viewport);
      try { await run(t); check(name + ': no page error', t.problems.length === 0, t.problems.join(' | ')); }
      catch (error) { check(name + ': part completed', false, error.stack); }
      finally { await t.close(); }
    }));
  } finally {
    await browser.close();
    prepared.cleanup(); fs.rmSync(stateDir, { recursive: true, force: true });
  }
  const passed = results.filter(r => r.ok).length;
  if (OUTPUT) { fs.mkdirSync(path.dirname(OUTPUT), { recursive: true }); fs.writeFileSync(OUTPUT, JSON.stringify({ app: 'venire', checks: results.length, passed, failed: results.length - passed, results }, null, 2) + '\n'); }
  console.log(passed + ' of ' + results.length + ' state checks passed');
  process.exitCode = passed === results.length ? 0 : 1;
})();
