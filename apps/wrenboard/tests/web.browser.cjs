#!/usr/bin/env node
'use strict';
// Browser acceptance for Wrenboard's page on the shared Web Host: real clicks in Chromium, and every
// write read back through a separate Infra MCP connection. Needs the PALE checkout and its Playwright.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
let root = __dirname;
while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) { const parent = path.dirname(root); if (parent === root) throw Error('Run inside the public PALE checkout.'); root = parent; }
const {chromium} = require('playwright');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.resolve(__dirname, '../registry.json'), APP = 'wrenboard';
// With --evidence the screenshots of each workflow step are written to evidence/screens with an index.
const evidence = process.argv.includes('--evidence');
const out = evidence ? path.resolve(__dirname, '../evidence/screens') : path.resolve(process.env.WRENBOARD_WEB_REPORT_DIR || path.join(root, '.artifacts/wrenboard-web'));
const shots = [], checks = [];
const check = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrenboard-web-'));
  const browser = await chromium.launch({headless: true});
  let host, readOnly, infra;
  try {
    host = await start({app: APP, registry, stateDir, run: 'browser'});
    infra = new Client(APP, 'infra', host.run, stateDir, 'wrenboard-web-inspector', {registry}); await infra.initialize();
    const snap = async () => infra.call('env.snapshot');
    const data = async () => (await snap()).snapshot.data;
    const revision = async () => (await snap()).version.revision;
    let en = 0;
    const event = async (operation, at, payload) => { const r = await infra.call('env.apply_event', {expected_version: (await snap()).version, event: {event_id: 'web-ev-' + (++en), at, operation: APP + '.' + operation, payload}}); assert.equal(r.status, 'committed', operation + ': ' + r.message); };
    const advance = async to => assert.equal((await infra.call('env.advance_time', {expected_version: (await snap()).version, virtual_now: to, request_id: 'web-clock-' + (++en)})).status, 'committed');
    const context = await browser.newContext({viewport: {width: 1280, height: 900}}), page = await context.newPage(); page.setDefaultTimeout(8000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const consoleErrors = []; page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    const settle = async () => { await page.waitForFunction(() => /^Signed in as |^Saved/.test(document.querySelector('#status').textContent)); await page.waitForTimeout(150); };
    let base;
    const at = async address => { await page.evaluate(a => { document.querySelector('#status').textContent = 'Loading…'; if (location.hash === a) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = a; }, address); await settle(); };
    const view = async id => { await page.click('[data-view=' + id + ']'); await settle(); };
    const open = async id => { await page.click('[data-record-id="' + id + '"]'); await settle(); };
    const refresh = async () => { await page.click('#refresh'); await settle(); };
    const save = async () => { await page.click('dialog button[type=submit]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle(); };
    const refusal = async code => { await page.click('dialog button[type=submit]'); await page.waitForFunction(c => document.querySelector('dialog [role=alert]').textContent.includes(c), code); };
    const closeForm = () => page.click('dialog button[type=button]');
    const text = selector => page.textContent(selector);
    const shot = async (name, what, full = false) => { const dialogOpen = await page.evaluate(() => document.querySelector('dialog').open); if (full && !dialogOpen) await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({path: path.join(out, name + '.png'), fullPage: full && !dialogOpen}); shots.push({file: name + '.png', what, revision: await revision()}); };
    await page.goto(host.accessUrl); await settle(); base = page.url().split('#')[0];
    const seeded = await data();

    // W1 The search as the candidate sees it (read-only).
    check('The page opens on Jobs and names the signed-in candidate, the setting, the App time and its zone', /^Signed in as Maren Adeyemo · Open to recruiters · App time Nov 18, 2026, 11:00 AM \(Chicago\)$/.test(await text('#status')) && page.url().endsWith('#/jobs'));
    check('Jobs lists every posting in the catalog, newest first, with a picture for each employer', Number(await text('.collection-count')) === seeded.postings.length && await page.locator('.collection .wb-job .wb-logo').count() === 25);
    const sealCount = await page.locator('.collection .wb-job img.wb-seal').count();
    check('A federal employer shows the seal of its department, a picture file that loads; an invented employer shows a drawn mark', sealCount > 0 && await page.locator('.collection .wb-job svg.wb-logo').count() === 25 - sealCount &&
      await page.locator('.collection img.wb-seal').evaluateAll(n => n.every(i => i.complete && i.naturalWidth > 0 && /^Seal of the Department of /.test(i.alt))));
    await shot('w1-01-jobs', 'W1: Jobs at the fixture clock, the newest posting selected');
    await page.fill('input[name=query]', 'analyst'); await page.press('input[name=query]', 'Enter'); await settle();
    await page.selectOption('select[name=work-mode]', 'remote'); await settle(); await page.selectOption('select[name=salary-floor]', '100000'); await settle(); await page.selectOption('select[name=state]', 'open'); await settle();
    check('Search and filters are in the address and narrow the list to the four open remote analyst postings paying 100,000 or more', page.url().endsWith('#/jobs?q=analyst&mode=remote&min=100000&state=open') && await text('.collection-count') === '4' &&
      (await page.locator('.collection .wb-job').evaluateAll(n => n.map(x => x.dataset.recordId).sort())).join() === 'post-gw-140,post-mw-077,post-ot-221,post-uc-031');
    await open('post-ot-221');
    check('A posting shows its questions, its closing time and that it is saved', (await text('.detail h2')).startsWith('Data Analyst, Network Planning') && await page.locator('.wb-questions li').count() === 2 && /closes Dec 8, 2026, 11:59 PM/.test(await text('.detail')) &&
      await text('[data-action="postings.save"]') === 'Saved' && /\$98K\/yr – \$113K\/yr/.test(await text('.wb-jobhead .wb-chips')));
    await shot('w1-02-posting', 'W1: a search with filters and the posting chosen from it');
    // Save is one click and survives a reload.
    const savedBefore = (await data()).saved_postings.length;
    await open('post-uc-031'); await page.click('[data-action="postings.save"]'); await settle();
    check('Save is one click: the posting is stored as saved and the button reads Saved', (await data()).saved_postings.length === savedBefore + 1 && (await data()).saved_postings.at(-1).posting_id === 'post-uc-031' && await text('[data-action="postings.save"]') === 'Saved' && /^Saved\. Posting saved\./.test(await text('#status')));
    await page.reload(); await settle();
    check('After a reload the same search, the same posting and its saved state are shown', page.url().endsWith('#/jobs/post-uc-031?q=analyst&mode=remote&min=100000&state=open') && await text('[data-action="postings.save"]') === 'Saved' && await page.locator('[data-record-id="post-uc-031"] .tag', {hasText: 'Saved'}).count() === 1);
    await page.click('[data-action="postings.save"]'); await settle();
    check('A second click removes it again', (await data()).saved_postings.length === savedBefore && await text('[data-action="postings.save"]') === 'Save');
    await page.fill('input[name=query]', 'zeppelin'); await page.press('input[name=query]', 'Enter'); await settle();
    check('A search with no match says so', /No postings match\./.test(await text('.collection')) && await text('.collection-count') === '0');
    await shot('w1-03-empty-search', 'W1: a search with no match');
    const federal = seeded.postings.find(p => p.source === 'usajobs' && p.telework_eligible) || seeded.postings.find(p => p.source === 'usajobs');
    await at('#/jobs/' + federal.posting_id + '?source=usajobs');
    check('A federal announcement is marked browse-only: no Apply form, the source note, and a button that opens the official announcement', await page.locator('[data-action=apply]').count() === 0 && /not operated, sponsored or endorsed by OPM/.test(await text('.wb-federal')) &&
      (await page.getAttribute('[data-official]', 'href')) === 'https://www.usajobs.gov/job/' + federal.source_record.control_number && /^Browse only\. /.test((await text('[data-browse-only]')).trim()) && await text('[data-official]') === 'Apply on USAJOBS');
    const fr = federal.source_record, shown = await text('.wb-federal');
    check('It shows the real details of its source record', shown.includes(fr.agency) && shown.includes(fr.announcement_number) && [fr.sub_agency, fr.appointment_type, fr.work_schedule, fr.travel, fr.security_clearance].filter(Boolean).every(v => shown.includes(v)) &&
      await page.locator('#hiring-paths .wb-chip').count() === fr.hiring_paths.length);
    await page.goto(base + '#/jobs/post-ot-221/apply'); await page.reload(); await settle(); await at('#/jobs/' + federal.posting_id + '/apply');
    check('The apply address of a federal announcement opens no form', await page.locator('[data-action="applications.submit"]').count() === 0 && /^Browse only\./.test(await text('#no-apply .wb-banner')));
    await at('#/jobs/' + federal.posting_id + '?source=usajobs');
    await shot('w1-04-federal-posting', 'W1: a federal announcement kept for reference');
    await view('applications'); await open('app-0398');
    check('An application shows the copy the employer received and that a newer résumé version exists', /What Hollowmere Labs received/.test(await text('#received')) && /Analytics, version 3 \(a newer version exists; this application keeps version 3\)/.test(await text('#received')) &&
      /leaves open: 5 other live applications, 1 interview rounds and 0 other offers/.test(await text('[data-offer-id="off-0007"]')));
    await shot('w1-05-application', 'W1: an application with the copy the employer received', true);
    await view('notifications');
    check('Notifications are listed newest first', await page.locator('.wb-note').count() === Math.min(200, seeded.notifications.length));
    await shot('w1-06-notifications', 'W1: notifications');

    // W2 Profile, visibility and résumés.
    await view('profile');
    check('The profile says who can see that the candidate is looking, with the affiliates that are still shown', (await page.getAttribute('.wb-openview', 'data-audience')) === 'recruiters' && await page.locator('#visibility [data-excluded-id="emp-calder"]').count() === 1 &&
      (await page.locator('#visibility [data-affiliate-id]').evaluateAll(n => n.map(x => x.dataset.affiliateId))).join() === 'emp-calder-group,emp-finchline' && /Wrenboard's own rule/.test(await text('#visibility')));
    await shot('w2-01-visibility', 'W2: who can see that I am looking');
    check('The profile card says open to work, for what and to whom', (await page.getAttribute('#open-to-work', 'data-search-status')) === 'open_to_recruiters' && /Remote, Hybrid · Halden · from \$95,000/.test(await text('#open-to-work')) && /Shown to recruiters only/.test(await text('#open-to-work')));
    await page.click('#visibility [data-action="account.update"]'); await settle();
    check('Open to work has a page of its own', page.url().endsWith('#/profile/open-to-work') && await text('.detail h2') === 'Open to work' && await page.isChecked('input[name=status][value=open_to_recruiters]') && await page.isChecked('input[name=modes][value=remote]'));
    await shot('w2-01b-open-to-work', 'W2: the open-to-work page as it opens', true);
    await page.click('label:has(input[name=hidden][value="emp-finchline"])');
    await page.waitForFunction(() => document.querySelectorAll('#visibility-preview [data-affiliate-id]').length === 1);
    check('The result on the page follows the choices and stores nothing', (await data()).account.hidden_from_employer_ids.length === 0 && await page.locator('#visibility-preview [data-excluded-id="emp-finchline"]').count() === 1);
    await page.click('label:has(input[name=modes][value=on_site])');
    await shot('w2-02-visibility-preview', 'W2: the result of a proposed hidden list, before saving', true);
    const beforeUpdate = await revision(); await page.click('.wb-otw-form [data-action="account.update"]'); await page.waitForFunction(() => location.hash === '#/profile'); await settle();
    let d = await data(), row = d.log.at(-1);
    check('Saving stores the hidden list and the work modes in one commit, and the log row holds open_view before and after', d.account.hidden_from_employer_ids.join() === 'emp-finchline' && d.account.preferences.work_modes.join() === 'remote,hybrid,on_site' && await revision() === beforeUpdate + 1 && row.action === 'account.update' &&
      row.details.open_view_before.affiliates_not_excluded.length === 2 && row.details.open_view_after.affiliates_not_excluded.length === 1 && await page.locator('#visibility [data-affiliate-id]').count() === 1);
    await page.reload(); await settle();
    check('After a reload the profile shows the saved setting', await page.locator('#visibility [data-excluded-id="emp-finchline"]').count() === 1 && /Remote, Hybrid, On-site/.test(await text('#open-to-work')));
    await shot('w2-03-visibility-after', 'W2: after the hidden list is saved');
    await page.click('.wb-me [data-action="account.update"]'); await page.waitForSelector('dialog[open]');
    await page.fill('dialog [name=headline]', 'x'.repeat(121)); await refusal('text_too_long');
    check('A refused headline stays in the form with its reason and saves nothing', /121 characters; the limit is 120/.test(await text('dialog [role=alert]')) && (await data()).account.headline === seeded.account.headline);
    await shot('w2-04-refused-headline', 'W2: a headline over its limit is refused in the form');
    await page.fill('dialog [name=headline]', '<img src=x onerror=alert(1)> Analyst'); await save();
    check('A headline that looks like HTML is shown as text', await text('#headline') === '<img src=x onerror=alert(1)> Analyst' && await page.locator('#headline img, .wb-me img').count() === 0 && (await data()).account.headline === '<img src=x onerror=alert(1)> Analyst');
    await page.click('[data-resume-id="res-analytics"] [data-action="resumes.create"]'); await page.waitForSelector('dialog[open]');
    await refusal('no_change');
    check('A new version identical to the latest is refused', (await data()).resumes.find(r => r.resume_id === 'res-analytics').versions.length === 4);
    await page.fill('dialog [name=summary]', 'Senior data analyst in freight with a planning focus.'); await save();
    d = await data();
    check('A new résumé version is stored as version 5 and version 4 is unchanged', d.resumes.find(r => r.resume_id === 'res-analytics').versions.length === 5 && JSON.stringify(d.resumes.find(r => r.resume_id === 'res-analytics').versions[3]) === JSON.stringify(seeded.resumes.find(r => r.resume_id === 'res-analytics').versions[3]) &&
      /Version 5/.test(await text('[data-resume-id="res-analytics"]')));
    await shot('w2-05-resumes', 'W2: résumés after a new version', true);
    await at('#/jobs?q=planner&mode=hybrid');
    check('A search without an alert shows the switch off', (await page.getAttribute('.wb-switch', 'aria-checked')) === 'false');
    await page.click('[data-action="searches.create"]'); await settle();
    d = await data();
    check('Switching the alert on stores the search with its criteria in one click', d.searches.length === seeded.searches.length + 1 && JSON.stringify(d.searches.at(-1).criteria) === JSON.stringify({query: 'planner', work_mode: 'hybrid'}) && d.searches.at(-1).alerts === true && d.searches.at(-1).search_id === 'srch-a1' &&
      (await page.getAttribute('.wb-switch', 'aria-checked')) === 'true');
    await shot('w1-09-alert-on', 'W1: the alert of a search switched on');
    await page.reload(); await settle();
    check('After a reload the switch is still on for this search', (await page.getAttribute('.wb-switch', 'aria-checked')) === 'true' && (await page.getAttribute('.wb-alert', 'data-alert')) === 'srch-a1');

    // W3 Applications.
    await at('#/jobs/post-ot-221');
    await page.click('[data-action=apply]'); await settle();
    check('Applying has a page of its own, in three steps, with its own address', page.url().endsWith('#/jobs/post-ot-221/apply') && (await text('.detail h2')) === 'Apply: Data Analyst, Network Planning' && await page.locator('.wb-step').count() === 3 &&
      await page.locator('.wb-step:not([hidden])').count() === 1 && /Analytics, version 5/.test(await text('#resume-shown')) && await page.isChecked('.wb-apply input[name=resume][value=res-analytics]') &&
      await page.locator('.wb-apply input[name=resume]').count() === (await data()).resumes.filter(r => !r.archived).length);
    await shot('w3-00-apply-resume', 'W3: step 1 of applying, the résumé and its version');
    await page.click('#next'); await settle();
    check('Next opens the questions; the step and the résumé are in the address', page.url().endsWith('#/jobs/post-ot-221/apply?step=2&resume=res-analytics') && await page.isVisible('.wb-apply [name="q:q1"]'));
    await page.click('#preview-button'); await settle(); await page.waitForSelector('#preview [data-unanswered]');
    check('The review names what the employer will receive, who learns of the search, and what is still to answer', /What Otterline Supply will receive/.test(await text('#preview')) && /Analytics, version 5/.test(await text('#preview')) &&
      (await page.getAttribute('#preview [data-discloses]', 'data-discloses')) === 'emp-otterline' && (await page.getAttribute('#preview [data-unanswered]', 'data-unanswered')) === '2');
    await page.click('[data-action="applications.submit"]'); await page.waitForFunction(() => document.querySelector('.wb-apply [role=alert]').textContent.includes('invalid_answers'));
    check('A submit without the required answers is refused on the page and stores nothing', (await data()).applications.length === seeded.applications.length);
    await shot('w3-01-refused-application', 'W3: the review step, refused without its required answers', true);
    await page.goBack(); await settle(); await page.goBack(); await settle();
    check('Back returns through the steps', page.url().endsWith('#/jobs/post-ot-221/apply') && await page.isVisible('.wb-apply [name=version]'));
    await page.selectOption('.wb-apply [name=version]', '4'); await settle();
    check('Choosing a version shows it and puts it in the address', page.url().endsWith('?step=1&resume=res-analytics&v=4') && /Analytics, version 4/.test(await text('#resume-shown')));
    await page.reload(); await settle();
    check('A reload keeps the step, the résumé and the chosen version', page.url().endsWith('?step=1&resume=res-analytics&v=4') && await page.inputValue('.wb-apply [name=version]') === '4');
    await page.click('#next'); await settle();
    await page.selectOption('.wb-apply [name="q:q1"]', 'true'); await page.fill('.wb-apply [name="q:q2"]', 'The late-delivery dashboard: dispatch stopped phoning depots once delays were shown by cause.');
    await page.fill('.wb-apply [name=cover]', 'Network planning is what I do today.');
    await shot('w3-01b-apply-questions', 'W3: step 2 of applying, the questions answered', true);
    await page.click('#preview-button'); await settle(); await page.waitForFunction(() => /Every required question is answered/.test(document.querySelector('#preview').textContent));
    const previewed = await text('#preview');
    await shot('w3-02-application-preview', 'W3: step 3, the review of exactly what the employer will receive', true);
    await page.click('#back'); await settle();
    check('Back from the review keeps what was typed', await page.inputValue('.wb-apply [name="q:q2"]') === 'The late-delivery dashboard: dispatch stopped phoning depots once delays were shown by cause.' && await page.inputValue('.wb-apply [name=cover]') === 'Network planning is what I do today.');
    await page.click('#preview-button'); await settle();
    await page.click('[data-action="applications.submit"]'); await page.waitForFunction(() => location.hash === '#/applications/app-a1'); await settle();
    d = await data(); row = d.log.at(-1);
    check('The application is stored as a fixed copy of the chosen version, and the log row names the employer and the version', d.applications.at(-1).application_id === 'app-a1' && d.applications.at(-1).resume_version === 4 && d.applications.at(-1).received_copy.cover_note === 'Network planning is what I do today.' &&
      d.applications.at(-1).received_copy.answers.length === 2 && row.details.employer_id === 'emp-otterline' && row.details.resume_version === 4 && /Analytics, version 4/.test(previewed));
    check('The page opens the new application and shows the copy that was sent', /What Otterline Supply received/.test(await text('#received')) && /keeps version 4/.test(await text('#received')));
    check('It says the application was sent and where it stands', await page.locator('[data-sent]').count() === 1 && (await page.getAttribute('.wb-track', 'data-status')) === 'submitted' && (await text('.wb-track li.now')).trim() === 'Submitted' &&
      (await text('.collection [data-record-id="app-a1"]')).includes('Submitted'));
    await shot('w3-03-application-sent', 'W3: the application after it was sent', true);
    await page.reload(); await settle();
    check('After a reload My Applications still shows it as submitted', page.url().endsWith('#/applications/app-a1') && (await page.getAttribute('.wb-track', 'data-status')) === 'submitted' && /keeps version 4/.test(await text('#received')));
    await at('#/jobs/post-ot-221');
    check('A posting that has an application offers no second one', await page.locator('[data-action=apply]').count() === 0 && (await page.getAttribute('[data-application-id]', 'data-application-id')) === 'app-a1');
    // An event applied by Infra appears after a refresh.
    await at('#/applications/app-a1');
    await event('application.updated', '2026-11-20T15:12:00-06:00', {posting_id: 'post-ot-221', x_status: 'in_review'});
    await refresh();
    check('An employer\'s answer applied by Infra appears after a refresh, and the stages move on', /In review/.test(await text('.detail h2')) && (await text('.wb-track li.now')).trim() === 'In review' && await page.locator('.wb-track li.done').count() === 2 && /App time Nov 20, 2026, 3:12 PM/.test(await text('#status')));
    // A form opened before another change reports the conflict and saves nothing.
    await page.click('[data-action="applications.update"]'); await page.waitForSelector('dialog[open]'); await page.fill('dialog [name=note]', 'Written in a stale form.');
    await event('message.received', '2026-11-20T15:30:00-06:00', {recruiter_id: 'rec-ines-brandt', message: {message_id: 'msg-7741', text: 'Saw your profile. Are you free for a short call this week about a role on our analytics team?'}});
    await refusal('stale_version');
    check('A form opened before another change reports the conflict and saves nothing', (await data()).applications.at(-1).private_note === null);
    await shot('w3-04-stale-form', 'W3: a form opened before another change reports the conflict');
    await closeForm(); await refresh();
    // A retry after a lost response has exactly one effect.
    await page.click('[data-action="applications.update"]'); await page.waitForSelector('dialog[open]'); await page.fill('dialog [name=note]', 'Called the recruiter on Friday.');
    let dropped = 0;
    await page.route('**/api/call', async route => { const body = route.request().postDataJSON();
      if (body.name === 'wrenboard.applications.update' && dropped === 0) { dropped = 1; await route.fetch(); return route.abort(); }   // the server commits; the browser never hears back
      return route.continue(); });
    await page.click('dialog button[type=submit]'); await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.length > 0);
    const rows = async () => (await data()).log.filter(r => r.action === 'applications.update').length;
    check('The write was committed although its response was lost', await rows() === 1 && (await data()).applications.at(-1).private_note === 'Called the recruiter on Friday.');
    const committed = await revision(); await save(); await page.unroute('**/api/call');
    check('The unchanged retry reuses its request ID: still one log row and no second commit', await rows() === 1 && await revision() === committed && await text('#private-note') === 'Called the recruiter on Friday.');

    // W4 Interviews, offers and messages.
    await event('interview.updated', '2026-11-21T09:05:00-06:00', {posting_id: 'post-ot-221', round: 1, change: 'proposed', interview: {interview_id: 'int-0101', mode: 'video', respond_by: '2026-11-24T17:00:00-06:00',
      slots: [{slot_id: 's1', starts_at: '2026-11-26T14:00:00-06:00', ends_at: '2026-11-26T14:45:00-06:00'}, {slot_id: 's2', starts_at: '2026-11-27T09:30:00-06:00', ends_at: '2026-11-27T10:15:00-06:00'}]}});
    await view('interviews');
    const round = '[data-interview-id="int-0101"]';
    check('A proposed round shows its slots in the candidate\'s time and the time to answer by', /Thu, Nov 26, 2:00 PM – 2:45 PM/.test(await text(round)) && /Answer before Nov 24, 2026, 5:00 PM/.test(await text(round)) && await page.locator(round + ' [data-slot-id]').count() === 2);
    await shot('w4-01-interview-proposed', 'W4: an interview round with the slots the employer offered');
    await page.click(round + ' [data-slot-id=s1] [data-action="interviews.respond"]'); await page.waitForSelector('dialog[open]');
    await shot('w4-02-slot-confirm', 'W4: the confirmation before a slot is taken');
    await save();
    d = await data();
    check('Choosing a slot schedules the round, and the log row holds the answer and the respond_by it met', d.interviews.at(-1).x_status === 'scheduled' && d.interviews.at(-1).chosen_slot_id === 's1' && d.log.at(-1).details.respond_by === '2026-11-24T17:00:00-06:00' &&
      /Can be changed until Nov 25, 2026, 2:00 PM/.test(await text(round)));
    await page.click(round + ' [data-slot-id=s2] [data-action="interviews.respond"]'); await page.waitForSelector('dialog[open]'); await save();
    check('The chosen slot can be changed to another offered one', (await data()).interviews.at(-1).chosen_slot_id === 's2' && await page.locator(round + ' [data-slot-id=s2].chosen').count() === 1);
    await shot('w4-03-interview-scheduled', 'W4: the round after the slot was changed');
    // A round whose time to answer has passed reads lapsed after a refresh, and its button is refused.
    await event('interview.updated', '2026-11-23T14:00:00-06:00', {posting_id: 'post-hr-027', round: 1, change: 'proposed', interview: {interview_id: 'int-0102', mode: 'video', respond_by: '2026-11-25T17:00:00-06:00',
      slots: [{slot_id: 's1', starts_at: '2026-11-30T09:30:00-06:00', ends_at: '2026-11-30T10:15:00-06:00'}]}});
    await event('offer.updated', '2026-11-23T16:40:00-06:00', {application_id: 'app-0398', change: 'extended', offer: {offer_id: 'off-0008', salary: 121000, start_date: '2027-01-11', respond_by: '2026-11-27T17:00:00-06:00'}});
    await refresh();
    check('A revised offer replaces the earlier one', /superseded/.test(await text('[data-offer-id="off-0007"]')) && /\$121,000 a year/.test(await text('[data-offer-id="off-0008"]')) && await page.locator('[data-offer-id="off-0007"] [data-action]').count() === 0);
    await page.click('[data-interview-id="int-0102"] [data-slot-id=s1] [data-action="interviews.respond"]'); await page.waitForSelector('dialog[open]');
    await advance('2026-11-25T17:00:00-06:00');
    await refusal('stale_version'); await closeForm(); await refresh();
    check('After the clock passes respond_by the round reads lapsed with no stored change', /lapsed/.test(await text('[data-interview-id="int-0102"]')) && /The time to answer passed at Nov 25, 2026, 5:00 PM/.test(await text('[data-interview-id="int-0102"]')) &&
      (await data()).interviews.at(-1).x_status === 'proposed');
    await page.click('[data-interview-id="int-0102"] [data-slot-id=s1] [data-action="interviews.respond"]'); await page.waitForSelector('dialog[open]'); await refusal('deadline_passed');
    check('…and its button is refused with the current time', /current time is 2026-11-25T17:00:00-06:00/.test(await text('dialog [role=alert]')) && (await data()).interviews.at(-1).x_status === 'proposed');
    await shot('w4-04-refused-lapsed', 'W4: an answer after the time to answer is refused');
    await closeForm();
    const others = async () => { const x = await data(); return JSON.stringify([x.applications.filter(a => a.application_id !== 'app-0398'), x.interviews.filter(i => i.application_id !== 'app-0398'), x.offers.filter(o => o.offer_id !== 'off-0008')]); };
    const untouched = await others();
    await page.click('[data-offer-id="off-0008"] [data-action="offers.respond"]:first-of-type'); await page.waitForSelector('dialog[open]');
    check('Before accepting, the form says what stays open', /Nothing else is withdrawn: 6 other applications stay live/.test(await text('dialog')) && /3 interview rounds stay open/.test(await text('dialog')));
    await shot('w4-05-accept-confirm', 'W4: the confirmation before an offer is accepted');
    await save();
    d = await data(); row = d.log.at(-1);
    check('Accepting changes the offer and its application and nothing else', d.offers.at(-1).x_status === 'accepted' && d.applications.find(a => a.application_id === 'app-0398').x_status === 'accepted' && await others() === untouched &&
      row.details.left_open.application_ids.length === 6 && row.details.left_open.interview_ids.length === 3);
    await shot('w4-06-offer-accepted', 'W4: after the acceptance the other applications and rounds are as they were', true);
    await view('messages'); await open('thr-ines-brandt');
    check('A recruiter\'s message delivered by Infra opened a thread', (await text('.detail h2')) === 'Ines Brandt' && /Saw your profile/.test(await text('.wb-messages')) && /is not shown that you are looking/.test(await text('.detail')));
    await page.fill('.wb-reply textarea', 'Thank you. Please use this thread only.'); await page.click('[data-action="threads.reply"]'); await page.waitForFunction(() => /^Saved/.test(document.querySelector('#status').textContent)); await page.waitForTimeout(150);
    d = await data();
    check('A reply is stored in the thread as written', d.threads.at(-1).messages.at(-1).text === 'Thank you. Please use this thread only.' && d.threads.at(-1).messages.at(-1).message_id === 'msg-a1' && await page.locator('.wb-message.candidate').count() === 1);
    await shot('w4-07-thread', 'W4: a recruiter thread with the reply');
    await page.fill('.wb-reply textarea', 'y'.repeat(2001)); await page.click('[data-action="threads.reply"]'); await page.waitForFunction(() => document.querySelector('.wb-reply [role=alert]').textContent.includes('text_too_long'));
    check('A reply over 2000 characters is refused', (await data()).threads.at(-1).messages.length === 2);
    await at('#/applications/app-a1');
    await page.click('[data-action="applications.withdraw"]'); await page.waitForSelector('dialog[open]');
    await shot('w3-05-withdraw-confirm', 'W3: the confirmation before a withdrawal');
    await save();
    d = await data();
    check('A withdrawal is final, cancels the open round and leaves the received copy', d.applications.at(-1).x_status === 'withdrawn' && d.interviews.find(i => i.interview_id === 'int-0101').x_status === 'cancelled' && /Withdrawn/.test(await text('.detail h2')) &&
      /What Otterline Supply received/.test(await text('#received')) && await page.locator('[data-action="applications.withdraw"]').count() === 0);
    await shot('w3-06-withdrawn', 'W3: the withdrawn application still shows what the employer received', true);

    // Addresses and the controls of the bar.
    await page.goto(base + '#/applications/app-0398'); await page.reload(); await settle();
    check('A reload returns the same page with the committed state', page.url().endsWith('#/applications/app-0398') && /Accepted/.test(await text('.detail h2')));
    await view('interviews'); await page.goBack(); await settle(); const back = page.url().endsWith('#/applications/app-0398') && /Lead Data Analyst/.test(await text('.detail h2'));
    await page.goForward(); await settle();
    check('Back and forward return the same pages', back && page.url().endsWith('#/interviews') && await page.locator('[data-offer-id]').count() >= 4);
    await at('#/nowhere/at-all');
    check('An unknown address opens Jobs', await page.locator('[data-view=jobs][aria-current=page]').count() === 1 && await page.locator('.collection .wb-job').count() === 25);
    await page.click('#more'); await settle();
    check('“Show more postings” lengthens the list', await page.locator('.collection .wb-job').count() === 50);
    await at('#/credits');
    check('Sources and credits names the source and license of every seal', await page.locator('#seals [data-logo]').count() === 17 && await page.locator('#seals [data-logo] a[href^="https://commons.wikimedia.org/wiki/File:"]').count() === 17 && /Public domain/.test(await text('#seals')) &&
      await page.locator('#seals img').evaluateAll(n => n.every(i => i.complete && i.naturalWidth > 0)));
    await shot('w1-10-credits', 'W1: sources and credits', true);
    await at('#/jobs');
    await page.selectOption('select[name=source]', 'usajobs'); await settle(); await page.click('.wb-clear'); await settle();
    check('“Clear all” removes the filters', page.url().endsWith('#/jobs') && Number(await text('.collection-count')) === (await data()).postings.length);
    await view('profile'); await page.click('[data-search-id="srch-a1"] a'); await settle();
    check('A saved search opens Jobs with its criteria', page.url().endsWith('#/jobs?q=planner&mode=hybrid'));

    // Management stays out of reach, even when requested directly from the page.
    const direct = await page.evaluate(async () => { const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})}); return {status: r.status, body: await r.json()}; });
    check('A direct env.snapshot request from the page is refused', direct.status === 403 && !('snapshot' in direct.body));
    for (const v of ['jobs', 'applications', 'interviews', 'messages', 'notifications', 'profile']) { await view(v); assert.equal(await page.locator('text=/snapshot|load seed|\\breset\\b|apply event|advance time/i').count(), 0, 'no management control on ' + v); }
    check('The page offers no management control');

    // Narrow layout.
    await page.setViewportSize({width: 390, height: 800});
    for (const v of ['profile', 'interviews', 'applications', 'jobs']) { await view(v); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no sideways overflow on ' + v); }
    check('At 390 px nothing overflows sideways');
    await at('#/jobs?q=analyst');
    check('At 390 px a search shows the list alone', await page.isVisible('.collection .wb-job') && !(await page.isVisible('.detail')));
    await shot('w1-07-narrow', 'W1: a search at 390 px wide');
    await page.click('.collection .wb-job >> nth=0'); await settle();
    check('…a chosen posting shows alone with its buttons, and Back returns to the results', await page.isVisible('.detail h2') && !(await page.isVisible('.collection')) && await page.isVisible('.detail .wb-actions') && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await shot('w1-07b-narrow-posting', 'W1: the chosen posting at 390 px wide', true);
    await page.click('.wb-back'); await settle();
    check('Back to results shows the list again', page.url().endsWith('#/jobs?q=analyst') && await page.isVisible('.collection .wb-job'));
    for (const a of ['#/profile/open-to-work', '#/jobs/post-uc-031/apply', '#/applications/app-a1']) { await at(a); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways overflow on ' + a); }
    await at('#/profile/open-to-work'); await shot('w2-06-narrow-open-to-work', 'W2: open to work at 390 px wide', true);
    await at('#/jobs/post-uc-031/apply'); await shot('w3-07-narrow-apply', 'W3: applying at 390 px wide', true);
    await at('#/jobs');
    await page.setViewportSize({width: 1280, height: 900});
    check('No JavaScript error was raised', errors.length === 0);
    check('The browser console shows no error except the two this test causes on purpose', consoleErrors.length <= 2 && consoleErrors.filter(t => !/ERR_FAILED|403 \(Forbidden\)/.test(t)).length === 0);

    // The read-only policy: the same page offers no write.
    readOnly = await start({app: APP, registry, stateDir, run: 'browser-readonly', profile: 'scenario'});
    const quiet = await context.newPage(); await quiet.goto(readOnly.accessUrl); await quiet.waitForFunction(() => /^Signed in as /.test(document.querySelector('#status').textContent));
    let writes = await quiet.locator('[data-action]').count();
    for (const address of ['#/profile', '#/interviews', '#/applications/app-0398', '#/messages', '#/jobs/post-ot-221']) { await quiet.evaluate(a => { location.hash = a; }, address); await quiet.waitForTimeout(900); writes += await quiet.locator('[data-action]').count(); }
    await quiet.screenshot({path: path.join(out, 'w1-08-read-only.png')}); shots.push({file: 'w1-08-read-only.png', what: 'W1: under the read-only profile a posting offers no write button', revision: 0});
    check('Under the read-only profile the page offers no write button', writes === 0);

    const report = {schema: 'wrenboard.web-acceptance.v1', app: APP, node: process.version, browser: browser.version(), passed: true, checks};
    if (evidence) fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({app: APP, browser: 'Chromium ' + browser.version(), viewport: '1280x900 (390x800 for the narrow ones)', account: 'wrenboard-maren (synthetic candidate, fixtures/minimal.json)', shots}, null, 2) + '\n');
    else fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report, null, 2));
  } catch (e) { console.error(JSON.stringify({app: APP, passed: false, completed: checks.length, last: checks.at(-1), error: e.message.slice(0, 900)}, null, 2)); process.exitCode = 1; }
  finally { await browser.close(); await infra?.close(); await host?.close(); await readOnly?.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }
})();
