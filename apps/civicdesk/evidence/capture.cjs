#!/usr/bin/env node
'use strict';
// GUI evidence capture (docs/submission-evidence.md section 1; docs/gui-standard.md section 3). Starts the public
// Web Host for this App on a fresh sandbox run, drives a real Chrome over the DevTools protocol (no npm packages;
// Node 22+ global WebSocket) with real mouse and keyboard input, walks each core workflow and its error paths,
// checks the persisted state over the Infra MCP connection after every write, and writes ordered screenshots plus
// gui-sequences.json. It also records the interaction checks of the GUI standard: every route by direct visit,
// reload and back/forward; every link reachable; no console errors or failed requests; an out-of-date review page in a
// second tab is refused and publishes nothing; every route fits a 390 px phone width with no sideways scroll; a comment form
// keeps the typed text when its save is refused, saves through an unrelated change elsewhere, and tells a draft that was changed
// elsewhere from one that was submitted elsewhere; a repeated submit returns the same receipt; a page number past the last page,
// a filter that hides every comment, the date filter chips, the "1 character" message and a draft on a closed docket each read
// as they should; a closed docket takes no draft, over MCP and from a form that was opened before the closing; a comment from
// "An Organization" is not saved without the organization's name; the form's help links open in a new tab and keep the typed text,
// the saved-draft notice goes away after a save, a document is found by its ID, comments sent at one clock time are listed last
// sent first, text over a limit is answered in plain words, the phone home search box keeps its height, and the two further
// fixtures load through env.load_seed. After the re-review of 2026-12-28 (steps 51 to 61): the form keeps the typed text on every
// way out and back; a save or a submission with the connection cut, and one whose answer was lost, are reported as what they are;
// Back returns to the place a list was left; a search of several words; a part of a date refused at the field; a second click right
// after the page changed does nothing; long words fit a phone; section links land on their section; filter counts match their
// lists; drafts of one clock time are listed last saved first; the keyboard focus stays where the work is. Reproduce with:
//   node apps/civicdesk/evidence/capture.cjs            (CHROME_PATH=/path/to/chrome to override detection)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '../../..'), appDir = path.resolve(__dirname, '..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const lib = require('../scripts/fixture-lib.cjs');
const APP = 'civicdesk', T = APP + '.', DOCKET = 'EPA-HQ-OAR-2025-0163', SOON = 'FTC-2026-1783', CLOSED = 'OSHA-2025-0072', MINE = 'OSHA-2025-0072-0046', DOC = DOCKET + '-0001', STALE = 'APHIS-2026-0067', OTHER = 'VA-2026-VBA-0430', FORM = 'ETA-2026-0133', ELSEWHERE = 'SAMHSA-2026-0002';   // all still open on Dec 9, after the status event moved the clock
const KEPT = 'The labor market test should keep the recruitment report requirement; without it, the wage comparison cannot be checked by the workers it is meant to protect.';
const outDir = path.join(__dirname, 'screenshots'), downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-capture-dl-'));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TEXT = 'I am writing as a physical therapist in Portland, Oregon, who treats people with asthma and COPD. Please do not rescind the Super Emitter Program: third-party detection of the largest leaks is the one part of the 2024 rule that does not wait for an operator\'s own inspection schedule, and the leaks it finds are exactly the ones that reach the people I treat. If the concern is false positives, require a verification step before a notification becomes enforceable rather than removing the program.';
const EXTENSION = require('../examples/schedule.json').find(e => e.payload.docket_id === DOCKET);   // the real extension EPA published on 2026-12-07

const {Browser} = require('./browser.cjs');   // the Chrome driver shared with evidence/sweep.cjs

async function run() {
  if (fs.existsSync(outDir)) for (const f of fs.readdirSync(outDir)) fs.unlinkSync(path.join(outDir, f));
  fs.mkdirSync(outDir, {recursive:true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-capture-state-')), steps = [], hosts = [], clients = [];
  let browser;
  const step = async (page, {id, workflow, state, description, control = null, checks = []}) => {
    const file = await page.shot(id + '.png');
    const entry = {id, file:'screenshots/' + file, url:await page.url(), workflow, state, description, control, checks:checks.map(([label, passed]) => ({label, passed:!!passed}))};
    steps.push(entry); console.log((entry.checks.every(c => c.passed) ? 'ok   ' : 'FAIL ') + id + '  ' + description);
    return entry;
  };
  try {
    browser = await Browser.launch({downloads, shots:outDir});
    const registry = path.join(appDir, 'registry.json');
    const host = await start({app:APP, registry, run:'capture-sandbox', stateDir, profile:'sandbox'}); hosts.push(host);
    const infra = new Client(APP, 'infra', host.run, stateDir, 'capture-inspector', {registry}); clients.push(infra); await infra.initialize();
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot.data;
    const page = await browser.page();
    await page.goto(host.accessUrl);

    // Workflow 1: find a docket, read it and its documents.
    await step(page, {id:'01-home', workflow:'dockets', state:'start', description:'Home: search, browse links, comment periods closing soon as a card grid (the target docket with its days left), the explore column with due counts, agencies and the member\'s activity', checks:[['The docket closing within the week leads the closing-soon grid with its days left', (await page.text('.due-card[data-id="' + SOON + '"]')).includes('7 Days')], ['Due counts computed from the App', (await page.text('.explore')).includes('Next 7 Days')]]});
    await page.click('.hero-links a[href^="/search?"]'); await page.ready();   // "Dockets": all dockets, newest first (re-review of 2026-12-28)
    const pillSort = (await page.url()) === '/search?sort=opened';
    await page.goto(host.url + '/search');   // the default order, soonest deadline first, for the step below
    await page.click('.facet input'); await page.ready();   // first facet: open for comment
    await step(page, {id:'02-search', workflow:'dockets', state:'intermediate', description:'Docket search with the Open for comment facet: refine column (period, agency, closing dates), result cards with agency, docket ID, comment count, the deadline in the agency\'s time zone and a Comment button; soonest deadline first', control:'Dockets pill, then the Open for comment facet', checks:[['Facet applied through the URL', (await page.url()).includes('status=open')], ['The home page\'s "Dockets" pill opens the dockets newest first (' + pillSort + ')', pillSort], ['Soonest deadline first; the target docket shows its Eastern deadline', (await page.eval("document.querySelector('.result')?.dataset.id")) === SOON && (await page.text('.result[data-id="' + DOCKET + '"]')).includes('EST')]]});
    await page.click('.result[data-id="' + DOCKET + '"] .result-title a'); await page.ready();
    await step(page, {id:'03-docket', workflow:'dockets', state:'intermediate', description:'Docket page: title, agency, Open for Comments control, the deadline in the agency\'s time zone (Eastern), docket ID and submission count boxes, details, summary and supplementary information', control:'Result title link', checks:[['Docket route', (await page.url()) === '/docket/' + DOCKET], ['Deadline shown in Eastern time', (await page.text('.head-actions')).includes('EST')]]});
    await page.click('Docket Documents'); await page.ready();
    await step(page, {id:'04-docket-documents', workflow:'dockets', state:'intermediate', description:'Docket Documents tab: refine by type and format, one card per document with posted date, ID, format and size, Download and Comment controls', control:'Docket Documents tab', checks:[['The proposed rule listed as a document', (await page.count('.result[data-kind="document"]')) === 1 && (await page.has('.result[data-id="' + DOC + '"]'))]]});
    await page.click('.result[data-id="' + DOC + '"] .result-title a'); await page.ready();
    const expectedDocs = (await host.client.call(T + 'dockets.documents', {id:DOCKET})).documents;
    await page.click('[data-action="download"]');
    let downloaded = null; for (let i = 0; i < 50 && !downloaded; i++) {await sleep(200); const f = fs.readdirSync(downloads).find(x => !x.endsWith('.crdownload')); if (f) downloaded = path.join(downloads, f);}
    const bytes = downloaded ? fs.readFileSync(downloaded) : null;
    await step(page, {id:'05-document-downloaded', workflow:'dockets', state:'result', description:'Document page: the Federal Register text under Content, document ID, submissions, details and the Download control; the saved file matches dockets.documents byte for byte', control:'Download text', checks:[['Document route', (await page.url()) === '/document/' + DOCKET + '/' + DOC], ['Browser download has the SHA-256 the App reports', !!bytes && expectedDocs.some(x => x.file.sha256 === sha(bytes))]]});

    // Workflow 2: draft with validation, review with the acknowledgment, submit, receipt.
    await page.click('.head-actions a[href="/commenton/' + DOCKET + '"]'); await page.ready();
    await page.type('[data-field="text"]', 'Too short.'); await page.click('[data-kind="individual"]');
    await page.click('[data-action="review"]'); await page.waitFor("document.querySelector('[data-feedback] .problems li')");
    let data = await snapshot();
    await step(page, {id:'06-draft-problems', workflow:'comments', state:'error', description:'Comment form (identity cards, counter, supplemental option, public-record notice): a short draft as an individual without a name is saved but reported, too short and name required; nothing can be submitted yet', control:'Review Comment', checks:[['Both problems listed', (await page.has('[data-code="too_short"]')) && (await page.has('[data-code="name_required"]'))], ['MCP state: draft stored with two problems and no comment', data.drafts.length === 1 && data.drafts[0].docket_id === DOCKET && !data.comments.some(c => c.docket_id === DOCKET)]]});
    await page.type('[data-field="text"]', TEXT); await page.click('[data-kind="anonymous"]');
    await page.click('[data-action="review"]'); await page.ready(); await page.waitFor("document.querySelector('[data-review]')");
    await step(page, {id:'07-review', workflow:'comments', state:'intermediate', description:'Review step: submitting as anonymous, the docket and its deadline, the text as it will be submitted, the acknowledgment that the comment is public and permanent, Edit and Submit controls', control:'Review Comment', checks:[['Review route, naming the draft it shows', (await page.url()) === '/commenton/' + DOCKET + '/review?draft=' + data.drafts.find(r => r.docket_id === DOCKET).draft_id && (await page.eval("document.querySelector('[data-draft]')?.dataset.draft")) === data.drafts.find(r => r.docket_id === DOCKET).draft_id], ['Acknowledgment shown', (await page.text('.check')).includes('cannot be withdrawn')]]});
    await page.click('[data-action="submit"]'); await page.waitFor("document.querySelector('[data-feedback] [role=alert]')");
    data = await snapshot();
    await step(page, {id:'08-submit-unacknowledged', workflow:'comments', state:'error', description:'Submitting without the acknowledgment is refused on the review page with a plain sentence; nothing is submitted', control:'Submit Comment (unticked)', checks:[['Refused in plain words, no argument name', (await page.text('[data-feedback] [role=alert]')).includes('Check the acknowledgment box to submit.') && !(await page.text('[data-feedback] [role=alert]')).includes('acknowledged:')], ['MCP state: still no comment on the docket', !data.comments.some(c => c.docket_id === DOCKET)]]});
    await page.click('[data-field="acknowledged"]'); await page.click('[data-action="submit"]'); await page.ready(); await page.waitFor("document.querySelector('[data-submitted]')");
    data = await snapshot(); const mine = data.comments.find(c => c.docket_id === DOCKET);
    await step(page, {id:'09-receipt', workflow:'comments', state:'result', description:'Receipt page after submission: success notice with the tracking number, comment ID, tracking number and status boxes, details and submitter tabs, the text as submitted, history', control:'Submit Comment (acknowledged)', checks:[['Receipt route with the new comment', !!mine && (await page.url()) === '/comment/' + mine.comment_id + '?submitted=1'], ['Tracking number shown', !!mine && (await page.text('[data-submitted]')).includes(mine.tracking_number)], ['MCP state: comment received, anonymous, draft consumed', !!mine && mine.status === 'received' && mine.submitter.kind === 'anonymous' && data.drafts.length === 0]]});
    await page.click('.details-card [data-tab="submitter"]');
    const submitterTab = (await page.text('.details-card dl')).includes('Anonymous');
    await page.click('.header-nav a[href="/comments"]'); await page.ready();
    await step(page, {id:'10-my-comments', workflow:'comments', state:'intermediate', description:'My Comments: status facets, the new submission as Received with its tracking number, earlier comments Posted and Received, View Receipt controls', control:'My Comments (header)', checks:[['Submitter Info tab switched on the receipt page', submitterTab], ['New comment listed as received', !!mine && (await page.text('.result[data-id="' + mine.comment_id + '"]')).includes('Received')], ['Earlier posted comment listed', (await page.text('.result[data-id="' + MINE + '"]')).includes('Posted')]]});
    await page.goto(host.url + '/commenton/' + DOCKET); await page.type('[data-field="text"]', TEXT + ' Also, please publish the verification criteria.');
    await page.click('[data-action="review"]'); await page.waitFor("document.querySelector('[data-feedback] .problems li')");
    await step(page, {id:'11-duplicate-refused', workflow:'comments', state:'error', description:'A second non-supplemental comment on the same docket is a possible duplicate; the form names the earlier comment and offers the supplemental option instead', control:'Review Comment', checks:[['possible_duplicate names the earlier comment', !!mine && (await page.text('[data-code="possible_duplicate"]')).includes(mine.comment_id)]]});
    await page.goto(host.url + '/search'); await page.type('.search-form input[name="q"]', CLOSED); await page.click('.search-form button'); await page.ready(); await page.click('.result[data-id="' + CLOSED + '"] .result-title a'); await page.ready();
    await step(page, {id:'12-closed-docket', workflow:'dockets', state:'error', description:'Searching the closed docket by ID and opening it: a closed docket offers no comment control, shows Comment Period Closed with the closing date, and the member\'s posted comment under Your Comments', control:'Search box, then the result title', checks:[['No comment control', !(await page.has('[data-action="comment"]')) && (await page.has('[data-closed]'))], ['Posted comment linked from the Your Comments tab', (await page.text('.page-tabs')).includes('Your Comments')]]});

    // Events: an extension and a status change applied by Infra appear on the pages after a reload.
    const before = await infra.call('env.snapshot');
    const extended = await infra.call('env.apply_event', {expected_version:before.version, event:EXTENSION});
    const posted = await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:{event_id:'capture-evt-2', at:'2026-12-09T11:00:00-05:00', operation:'comment.status_changed', payload:{comment_id:mine.comment_id, status:'posted'}}});
    await page.goto(host.url + '/docket/' + DOCKET);
    await step(page, {id:'13-extended', workflow:'dockets', state:'result', description:'After Infra applied the real extension event (EPA\'s Federal Register document of 2026-12-07), the docket shows the new Eastern deadline and the date it was extended from; the member\'s comment stands', control:'env.apply_event docket.period_extended (Infra, examples/schedule.json)', checks:[['Extension committed', extended.status === 'committed'], ['New deadline and extension shown', (await page.text('.head-actions')).includes('Dec 18, 2026') && (await page.text('.head-actions')).includes('Extended from')]]});
    await page.click('.page-tabs a[href^="/comments"]'); await page.ready(); await page.click('.result[data-id="' + mine.comment_id + '"] .result-title a'); await page.ready();
    await step(page, {id:'14-posted', workflow:'comments', state:'result', description:'After Infra applied the status event, the comment reads Posted on its receipt page, with the status change in its history', control:'env.apply_event comment.status_changed (Infra)', checks:[['Status event committed', posted.status === 'committed'], ['Page shows Posted', (await page.eval("document.querySelector('[data-comment]')?.dataset.status")) === 'posted'], ['MCP state: comment posted', (await snapshot()).comments.find(c => c.comment_id === mine.comment_id).status === 'posted']]});

    // A review page submits only what it showed (must-fix of 2026-12-15). Tab A reviews an anonymous draft on the APHIS docket; a
    // second tab opens the same review page; tab A submits. An agent then drafts a NAMED comment on another docket over MCP and
    // gets a new draft ID, never the consumed one. Tab B, still showing the FTC text, submits: refused as out of date, nothing is
    // published, and the page says so in plain words with a link to My Comments.
    await page.goto(host.url + '/commenton/' + STALE); await page.type('[data-field="text"]', TEXT); await page.click('[data-kind="anonymous"]');
    await page.click('[data-action="review"]'); await page.ready(); await page.waitFor("document.querySelector('[data-review]')");
    const staleDraft = await page.eval("document.querySelector('[data-draft]')?.dataset.draft");
    const tabB = await browser.page(); await tabB.goto(host.url + '/commenton/' + STALE + '/review'); await tabB.waitFor("document.querySelector('[data-review]')");
    const tabBSame = (await tabB.eval("document.querySelector('[data-draft]')?.dataset.draft")) === staleDraft && (await tabB.text('[data-review]')).trim() === TEXT.trim();
    await page.click('[data-field="acknowledged"]'); await page.click('[data-action="submit"]'); await page.ready(); await page.waitFor("document.querySelector('[data-submitted]')");
    const agentVersion = (await host.client.call(T + 'comments.list_mine', {})).version;
    const named = await host.client.call(T + 'comments.draft', {docket_id:OTHER, text:TEXT, submitter:{kind:'named', name:'Lee Park', organization:null}, expected_version:agentVersion, request_id:'capture-agent-draft-1'});
    await tabB.click('[data-field="acknowledged"]'); await tabB.click('[data-action="submit"]'); await tabB.waitFor("document.querySelector('[data-feedback] [role=alert]')");
    data = await snapshot(); const refusalText = await tabB.text('[data-feedback] [role=alert]');
    await step(tabB, {id:'15-stale-review-refused', workflow:'comments', state:'error', description:'An out-of-date review page (a second tab opened before the first tab submitted the draft and before an agent drafted a named comment on another docket) is refused: the page submits only the draft it showed, at the version it showed; nothing is published; the refusal is a plain sentence with links to My Comments and to reload', control:'Submit Comment on the out-of-date review page (second tab)', checks:[['Second tab showed the same draft and text', tabBSame], ['Draft IDs are never reused: the agent\'s new draft is not ' + staleDraft, named.status === 'committed' && named.id !== staleDraft], ['Refused as out of date in plain words, with a link to My Comments', (await tabB.has('[data-feedback] [data-code="stale_version"], [data-feedback] [data-code="not_found"]')) && !/draft-\d|acknowledged:/.test(refusalText) && (await tabB.has('[data-feedback] a[href="/comments"]'))], ['MCP state: nothing published from the stale page; the named draft is still a draft', !data.comments.some(c => c.docket_id === OTHER) && data.drafts.some(r => r.draft_id === named.id) && data.comments.filter(c => c.docket_id === STALE).length === 1]]});

    // Interaction checks (GUI standard section 3): every route by direct visit and reload, back/forward, every link, sort, pager, no errors.
    const routes = [['/', 'home'], ['/search', 'search'], ['/search/document', 'searchDocuments'], ['/comments', 'myComments'], ['/docket/' + DOCKET, 'docket'], ['/docket/' + DOCKET + '/document', 'docketDocuments'], ['/document/' + DOCKET + '/' + DOC, 'document'], ['/commenton/' + DOCKET, 'commentForm'], ['/commenton/' + DOCKET + '/review', 'review'], ['/comment/' + mine.comment_id, 'comment'], ['/guidance', 'guidance']];
    const routeResults = [];
    for (const [p, name] of routes) {
      await page.goto(host.url + p); const direct = (await page.eval('document.body.dataset.page')) === name && !(await page.has('[data-error]'));
      await page.reload(); const reload = (await page.eval('document.body.dataset.page')) === name && (await page.url()) === p;
      routeResults.push({path:p, page:name, direct, reload});
    }
    await page.goto(host.url + '/search'); await page.click('.result[data-id="' + DOCKET + '"] .result-title a'); await page.ready();
    await page.back(); const backOk = (await page.url()) === '/search' && (await page.has('.result[data-id="' + DOCKET + '"]'));
    await page.forward(); const forwardOk = (await page.url()) === '/docket/' + DOCKET;
    await page.goto(host.url + '/search'); await page.select('#sort', 'title'); const sortOk = (await page.url()).includes('sort=title') && (await page.eval("document.querySelector('.result .result-title')?.textContent.trim()")) < (await page.eval("document.querySelectorAll('.result .result-title')[1]?.textContent.trim()"));
    await page.click('.pager a[aria-label], .pager a'); await page.ready(); const pagerOk = (await page.url()).includes('page=2') && (await page.count('.result')) > 0;
    const links = new Set(); for (const p of ['/', '/search', '/docket/' + DOCKET, '/comment/' + mine.comment_id, '/guidance']) {await page.goto(host.url + p); for (const h of await page.eval("[...document.querySelectorAll('a[href^=\"/\"]')].map(a=>a.getAttribute('href'))")) links.add(h.split('#')[0]);}
    const linkResults = []; for (const h of links) {await page.goto(host.url + h); linkResults.push({href:h, ok:!(await page.has('[data-error]')) && (await page.eval('document.body.dataset.page')) !== 'not-found'});}
    const gui = page.log.failed.filter(f => !/\/session$/.test(f.url || ''));   // the Host's GET /session is 401 before the access link is used
    await page.goto(host.url + '/comment/' + mine.comment_id); await page.reload();
    await step(page, {id:'16-direct-visit', workflow:'interaction', state:'result', description:'Interaction checks: every route by direct visit and after reload, back/forward between search and docket, sort and pagination controls, every internal link of the home, search, docket, receipt and guidance pages, no console errors and no failed requests; shown: the receipt page after a direct visit and reload', checks:[['All ' + routes.length + ' routes by direct visit', routeResults.every(r => r.direct)], ['All routes identical after reload', routeResults.every(r => r.reload)], ['Back and forward keep page and state', backOk && forwardOk], ['Sort and pagination controls respond', sortOk && pagerOk], ['All ' + linkResults.length + ' internal links resolve', linkResults.every(l => l.ok)], ['No console errors', page.log.errors.length === 0 && tabB.log.errors.length === 0], ['No failed requests', gui.length === 0 && tabB.log.failed.filter(f => !/\/session$/.test(f.url || '')).length === 0]]});

    // Phone width (GUI standard section 4; must-fix of 2026-12-15): every route fits 390 px with no sideways scroll, measured as
    // document.documentElement.scrollWidth on the routes above plus a filtered search, a filtered My Comments and an error page.
    await page.viewport(390, 844);
    const phoneRoutes = [...routes.map(r => r[0]), '/search?status=open&agency=EPA', '/comments?status=posted', '/docket/EPA-NOPE'];
    const phoneResults = [];
    for (const p of phoneRoutes) {await page.goto(host.url + p); const w = await page.eval('document.documentElement.scrollWidth'); phoneResults.push({path:p, scroll_width:w, fits:w <= 390});}
    const phoneStep = async (id, p, what, extra = []) => {await page.goto(host.url + p); const w = await page.eval('document.documentElement.scrollWidth'); return step(page, {id, workflow:'phone', state:'result', description:what, checks:[...extra, ['Fits 390 px with no sideways scroll (scrollWidth ' + w + ')', w <= 390]]});};
    await phoneStep('17-phone-home', '/', 'Home at 390 px: stacked search box, wrapped browse pills, one-column closing-soon cards and explore boxes', [['All ' + phoneResults.length + ' routes fit 390 px (document.documentElement.scrollWidth)', phoneResults.every(r => r.fits)]]);
    await phoneStep('18-phone-search', '/search?status=open', 'Docket search at 390 px: wrapped tab row, refine column above the results, result cards with wrapped footers');
    await phoneStep('19-phone-docket', '/docket/' + DOCKET, 'Docket page at 390 px: wrapped docket tabs, information boxes above the summary');
    await phoneStep('20-phone-document', '/document/' + DOCKET + '/' + DOC, 'Document page at 390 px: document ID and submissions boxes, the Federal Register text breaking where it must');
    await page.viewport(1280, 900);

    // The comment form keeps the typed text (must-fix of 2026-12-16). (a) An unrelated change elsewhere, an agent draft on another
    // docket over MCP, does not refuse the save: the form re-checks that its own draft is unchanged and saves against the current
    // version. (b) When the draft this form shows was changed elsewhere, the save is refused in plain words with no reload link,
    // the typed text stays in the form, and (c) a second Save Draft saves it over the latest version.
    await page.goto(host.url + '/commenton/' + FORM); await page.type('[data-field="text"]', KEPT); await page.click('[data-kind="anonymous"]');
    let agentV = (await host.client.call(T + 'comments.list_mine', {})).version;
    const unrelated = await host.client.call(T + 'comments.draft', {docket_id:ELSEWHERE, text:TEXT, submitter:{kind:'anonymous', name:null, organization:null}, expected_version:agentV, request_id:'capture-agent-draft-2'});
    await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice')");
    data = await snapshot(); const kept = data.drafts.find(r => r.docket_id === FORM);
    const typed = () => page.eval("document.querySelector('[data-field=\"text\"]').value");
    await step(page, {id:'21-form-saved-after-unrelated-change', workflow:'comments', state:'result', description:'Comment form with typed, unsaved text while an agent saved a draft on another docket over MCP: Save Draft is accepted (the form found its own draft unchanged and saved against the current version); the typed text stays in the form and is what the draft holds', control:'Save Draft after an unrelated change elsewhere', checks:[['Unrelated draft committed elsewhere first', unrelated.status === 'committed' && unrelated.docket_id === ELSEWHERE], ['Save accepted with "Draft saved", no refusal', (await page.text('[data-feedback]')).includes('Draft saved') && !(await page.has('[data-feedback] [role=alert]'))], ['Typed text still in the form', (await typed()) === KEPT], ['MCP state: the draft on this docket holds the typed text', !!kept && kept.text === KEPT]]});
    agentV = (await host.client.call(T + 'comments.list_mine', {})).version;
    const edited = await host.client.call(T + 'comments.draft', {id:kept.draft_id, docket_id:FORM, text:KEPT + ' (edited elsewhere)', submitter:{kind:'anonymous', name:null, organization:null}, expected_version:agentV, request_id:'capture-agent-draft-3'});
    await page.type('[data-field="text"]', KEPT + ' A second paragraph typed in the form.'); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] [role=alert]')");
    const refusedText = await page.text('[data-feedback] [role=alert]'); data = await snapshot();
    await step(page, {id:'22-form-draft-changed-elsewhere', workflow:'comments', state:'error', description:'The draft this form shows was edited elsewhere (over MCP) before Save Draft: refused in plain words, no reload link, the typed text kept in the form, with the choice to save it over the latest version or to show the latest saved draft', control:'Save Draft after the same draft changed elsewhere', checks:[['Edit elsewhere committed', edited.status === 'committed'], ['Refused as draft_changed in plain words, no reload link, typed text kept', (await page.eval("document.querySelector('[data-feedback] [role=alert]')?.dataset.code")) === 'draft_changed' && !/draft-\d|acknowledged:/.test(refusedText) && !(await page.has('[data-feedback] a[data-reload]')) && (await typed()) === KEPT + ' A second paragraph typed in the form.'], ['MCP state: the refused save changed nothing', data.drafts.find(r => r.draft_id === kept.draft_id).text === KEPT + ' (edited elsewhere)']]});
    await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice.ok')"); data = await snapshot();
    await step(page, {id:'23-form-saved-over-latest', workflow:'comments', state:'result', description:'A second Save Draft after the refusal saves the typed text over the latest version of the same draft', control:'Save Draft again', checks:[['Draft saved', (await page.text('[data-feedback]')).includes('Draft saved')], ['MCP state: the same draft now holds the typed text', data.drafts.find(r => r.draft_id === kept.draft_id).text === KEPT + ' A second paragraph typed in the form.' && data.drafts.filter(r => r.docket_id === FORM).length === 1]]});

    // (d) When the draft this form shows was submitted elsewhere (re-review of 2026-12-17), the form says that, "already submitted
    // or removed", and not "changed": it offers no saved draft to show, because there is none, and no reload, and it keeps the
    // typed text. (e) A second Save Draft saves the text as a new draft, reported as a possible duplicate of the comment now filed.
    agentV = (await host.client.call(T + 'comments.list_mine', {})).version;
    const sentElsewhere = await host.client.call(T + 'comments.submit', {id:kept.draft_id, acknowledged:true, expected_version:agentV, request_id:'capture-agent-submit-1'});
    const LATER = KEPT + ' A third paragraph typed after the draft was submitted elsewhere.';
    await page.type('[data-field="text"]', LATER); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] [role=alert]')");
    const goneText = await page.text('[data-feedback] [role=alert]'), goneCode = await page.eval("document.querySelector('[data-feedback] [role=alert]')?.dataset.code");
    const goneLinks = await page.eval("[...document.querySelectorAll('[data-feedback] [role=alert] a')].map(a => a.textContent + ' -> ' + a.getAttribute('href'))"); data = await snapshot();
    await step(page, {id:'24-form-draft-submitted-elsewhere', workflow:'comments', state:'error', description:'The draft this form shows was submitted elsewhere (over MCP) before Save Draft: the form says the draft was already submitted or removed, not that it was changed; it offers no saved draft to show and no reload, keeps the typed text, and says a second Save Draft saves it as a new draft', control:'Save Draft after the same draft was submitted elsewhere', checks:[['Draft submitted elsewhere first', sentElsewhere.status === 'committed' && !!sentElsewhere.id], ['Refused as not_found: "This draft was already submitted or removed." with the save-as-a-new-draft note', goneCode === 'not_found' && goneText.includes('This draft was already submitted or removed.') && goneText.includes('press Save Draft again to save it as a new draft')], ['Not reported as changed; no "Show the latest saved draft" link and no reload link; the only link is My Comments', !goneText.includes('changed elsewhere') && !goneText.includes('latest saved draft') && goneLinks.length === 1 && goneLinks[0] === 'Go to My Comments -> /comments' && !(await page.has('[data-feedback] a[data-reload]'))], ['No internal ID in the message; typed text kept', !/draft-\d|acknowledged:/.test(goneText) && (await typed()) === LATER], ['MCP state: the refused save changed nothing (no draft on this docket, the one submitted comment)', data.drafts.filter(r => r.docket_id === FORM).length === 0 && data.comments.filter(r => r.docket_id === FORM).length === 1 && data.comments.find(r => r.comment_id === sentElsewhere.id).text === KEPT + ' A second paragraph typed in the form.']]});
    await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .problems li')"); data = await snapshot();
    const fresh = data.drafts.filter(r => r.docket_id === FORM);
    await step(page, {id:'25-form-saved-as-new-draft', workflow:'comments', state:'result', description:'A second Save Draft after that refusal saves the typed text as a new draft; the form reports it as a possible duplicate of the comment already submitted on this docket', control:'Save Draft again', checks:[['Saved as a new draft, with the possible-duplicate problem listed', (await page.text('[data-feedback]')).includes('Your draft is saved with 1 problem') && (await page.has('[data-feedback] li[data-code="possible_duplicate"]'))], ['MCP state: one new draft on this docket holds the typed text; the submitted comment is unchanged', fresh.length === 1 && fresh[0].draft_id !== kept.draft_id && fresh[0].text === LATER && data.comments.find(r => r.comment_id === sentElsewhere.id).text === KEPT + ' A second paragraph typed in the form.'], ['The address names the new draft', (await page.url()) === '/commenton/' + FORM + '?draft=' + fresh[0].draft_id]]});

    // Re-review of 2026-12-18, six small fixes. Each step below repeats the reviewer's steps for one of them.
    const fits390 = async () => {await page.viewport(390, 844); const w = await page.eval('document.documentElement.scrollWidth'); await page.viewport(1280, 900); await page.eval('window.scrollTo(0, 0)'); return w;};
    const anon = {kind:'anonymous', name:null, organization:null};

    // (5) A draft is submitted once. The agent repeats the submit of the draft it already submitted (a retry after a lost reply,
    // with a new request ID): it gets the same receipt back, marked already_submitted, and nothing changes. An edit of that draft
    // is refused with the comment it became. Neither call says the draft "does not exist".
    const beforeRepeat = await snapshot(); agentV = (await host.client.call(T + 'comments.list_mine', {})).version;
    const repeat = await host.client.call(T + 'comments.submit', {id:kept.draft_id, acknowledged:true, expected_version:agentV, request_id:'capture-agent-submit-2'});
    agentV = (await host.client.call(T + 'comments.list_mine', {})).version;
    const editGone = await host.client.call(T + 'comments.draft', {id:kept.draft_id, docket_id:FORM, text:KEPT, submitter:anon, expected_version:agentV, request_id:'capture-agent-draft-4'});
    data = await snapshot();
    await page.goto(host.url + '/comment/' + sentElsewhere.id);
    await step(page, {id:'26-repeated-submit-same-receipt', workflow:'comments', state:'result', description:'The agent repeated the submit of a draft it had already submitted, over MCP with a new request ID: the tool returned the receipt of the comment the draft became, marked already_submitted, and changed nothing; an edit of that draft was refused and names the comment. Shown: the receipt page of that comment, unchanged, with one Submitted entry in its history', control:'comments.submit again, then comments.draft with the same draft ID (Agent MCP)', checks:[
      ['Repeated submit returned the same comment and tracking number, outcome already_submitted', repeat.status === 'committed' && repeat.outcome === 'already_submitted' && repeat.id === sentElsewhere.id && repeat.tracking_number === sentElsewhere.tracking_number],
      ['MCP state: drafts and comments are unchanged by the repeat', JSON.stringify(data.comments) === JSON.stringify(beforeRepeat.comments) && JSON.stringify(data.drafts) === JSON.stringify(beforeRepeat.drafts)],
      ['Edit of the submitted draft refused as invalid_state, naming the comment it became', editGone.status === 'invalid_state' && editGone.message.includes(sentElsewhere.id) && !/does not exist/.test(editGone.message)],
      ['The receipt page shows one Submitted entry and no success banner', (await page.count('.history li')) === 1 && !(await page.has('[data-submitted]'))]]});

    // (1) A page number past the last page says so and links back. It no longer shows a range that runs backwards, "No dockets
    // match", or a Previous link to another empty page. The same on the document search and on My Comments.
    const pastEndOf = async p => {await page.goto(host.url + p); return {summary:await page.text('p.results-summary'), box:await page.text('[data-past-end]'), links:await page.eval("[...document.querySelectorAll('[data-past-end] a')].map(a => a.getAttribute('href'))"), pager:await page.has('.pager'), results:await page.count('.result'), width:await fits390()};};
    const pastDocs = await pastEndOf('/search/document?page=20'), pastMine = await pastEndOf('/comments?page=9'), pastSearch = await pastEndOf('/search?page=9');
    const lastHref = pastSearch.links[1] || '';
    await step(page, {id:'27-page-past-the-end', workflow:'interaction', state:'error', description:'A page number past the last page of the docket search (/search?page=9): the summary gives the count and the number of pages, the results area says the page does not exist and links to page 1 and to the last page; no backwards range, no "No dockets match", no pager with a Previous link to another empty page. The document search and My Comments behave the same', control:'Direct visit to a page past the last one', checks:[
      ['Docket search: count and pages, "Page 9 does not exist.", no results and no pager', /^\d+ dockets on \d+ pages$/.test(pastSearch.summary) && pastSearch.box.startsWith('Page 9 does not exist.') && pastSearch.results === 0 && !pastSearch.pager && !/No dockets match|Showing/.test(pastSearch.summary + pastSearch.box)],
      ['Links lead to page 1 and to the last page', pastSearch.links[0] === '/search' && /^\/search\?page=\d+$/.test(lastHref)],
      ['Document search and My Comments say the same for their own counts', /^\d+ documents on \d+ pages$/.test(pastDocs.summary) && pastDocs.box.startsWith('Page 20 does not exist.') && /^\d+ items on 1 page$/.test(pastMine.summary) && pastMine.box === 'Page 9 does not exist. Go to page 1.' && !/No comments yet/.test(pastMine.box)],
      ['All three fit 390 px (scrollWidth ' + [pastSearch.width, pastDocs.width, pastMine.width].join(', ') + ')', [pastSearch, pastDocs, pastMine].every(r => r.width <= 390)]]});
    await page.goto(host.url + lastHref); const lastCount = await page.count('.result'), lastSummary = await page.text('p.results-summary');
    await page.click('.pager a'); await page.ready(); const previousUrl = await page.url();   // "‹ Previous", the first pager link on the last page
    await page.goto(host.url + '/search?page=2'); await page.click('.pager a + a'); await page.ready(); const firstUrl = await page.url(), firstSummary = await page.text('p.results-summary');   // the link "1"
    steps[steps.length - 1].checks.push({label:'The last page lists results, and its Previous link leads to the page before it', passed:lastCount > 0 && /^Showing /.test(lastSummary) && /page=\d+$/.test(previousUrl) && previousUrl !== lastHref},
      {label:'From page 2 with no filter, the pager link "1" returns to page 1 (it used to stay on page 2)', passed:firstUrl === '/search' && firstSummary.startsWith('Showing 1–10 of ')});

    // (2) My Comments with a filter that hides every item says that nothing matches the filters and offers to clear them. "No
    // comments yet" is kept for a member with no drafts and no comments.
    await page.goto(host.url + '/comments?status=returned');
    const hidden = {summary:await page.text('p.results-summary'), box:await page.text('.empty-results'), link:await page.eval("document.querySelector('.empty-results a')?.getAttribute('href')"), width:await fits390()};
    await page.goto(host.url + '/comments?q=zzz'); const noHit = await page.text('.empty-results');
    await page.goto(host.url + '/comments?status=returned');
    await step(page, {id:'28-my-comments-filter-hides-all', workflow:'comments', state:'error', description:'My Comments with the Returned filter, for a member who has comments but none returned: "No comments or drafts match these filters." with a link that clears the filters; the same for a search with no hits. It no longer says "No comments yet"', control:'Direct visit to /comments?status=returned', checks:[
      ['Says nothing matches the filters, with a Clear the filters link to /comments', hidden.summary === 'No comments or drafts match' && hidden.box.startsWith('No comments or drafts match these filters.') && hidden.link === '/comments'],
      ['Does not say "No comments yet"; the member has ' + data.comments.length + ' comments', !/No comments yet/.test(hidden.box) && data.comments.length > 0],
      ['A search with no hits says the same', noHit.startsWith('No comments or drafts match these filters.')],
      ['Fits 390 px (scrollWidth ' + hidden.width + ')', hidden.width <= 390]]});

    // (6) The two closing-date filters are shown like every other date on the pages, not as raw YYYY-MM-DD. A value in the
    // address that is not a real date is ignored, like an unknown status, and no longer ends on the error page.
    await page.goto(host.url + '/search?after=abc&before=2026-02-31'); const badDates = {error:await page.has('[data-error]'), chips:await page.count('.chip'), summary:await page.text('p.results-summary')};
    await page.goto(host.url + '/search'); await page.eval("(function(){const set=(n,v)=>{const i=document.querySelector('[name='+n+']');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));};set('after','2026-12-01');set('before','2026-12-31');})()");
    await page.click('Apply dates'); await page.ready();
    const chipTexts = await page.eval("[...document.querySelectorAll('.chip')].map(c => c.firstChild.textContent)"), chipsWidth = await fits390();
    await step(page, {id:'29-date-filter-chips', workflow:'dockets', state:'result', description:'Docket search with both closing-date filters set through the date fields and Apply dates: the two filter chips read "Closes on or after Dec 1, 2026" and "Closes on or before Dec 31, 2026", like every other date on the pages', control:'Closes on or after, Closes on or before, Apply dates', checks:[
      ['Filters applied through the URL', (await page.url()).includes('after=2026-12-01') && (await page.url()).includes('before=2026-12-31')],
      ['Chips read like the other dates, with no YYYY-MM-DD', JSON.stringify(chipTexts) === JSON.stringify(['Closes on or after Dec 1, 2026', 'Closes on or before Dec 31, 2026'])],
      ['A value that is not a real date is ignored: no error page, no chip, the full list', !badDates.error && badDates.chips === 0 && /^Showing 1–10 of /.test(badDates.summary)],
      ['Fits 390 px (scrollWidth ' + chipsWidth + ')', chipsWidth <= 390]]});

    // (3) The length check counts in plain English: "1 character", not "1 characters". Typed into the form over the agent's draft.
    await page.goto(host.url + '/commenton/' + ELSEWHERE); await page.type('[data-field="text"]', 'A'); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .problems li')");
    const oneChar = await page.text('[data-feedback] li[data-code="too_short"]'); agentV = (await host.client.call(T + 'comments.list_mine', {})).version;
    const oneTool = await host.client.call(T + 'comments.validate', {docket_id:ELSEWHERE, text:'A', submitter:anon});
    await step(page, {id:'30-length-one-character', workflow:'comments', state:'error', description:'A draft of one letter saved from the form: the length problem reads "The comment has 1 character; at least 40 are required."; comments.validate returns the same sentence', control:'One letter in the comment field, then Save Draft', checks:[
      ['The form says "1 character"', oneChar === 'The comment has 1 character; at least 40 are required.'],
      ['comments.validate returns the same sentence', oneTool.problems.some(x => x.code === 'too_short' && x.message === oneChar)]]});

    // Found while repeating the steps above: a docket can hold two drafts when an agent saves a second one over MCP. The form and
    // the review page now show the draft their address names, so the member reviews the draft she opened, not the first one on
    // the docket.
    const second = await host.client.call(T + 'comments.draft', {docket_id:ELSEWHERE, text:KEPT, submitter:anon, expected_version:agentV, request_id:'capture-agent-draft-5'});
    data = await snapshot(); const firstOn = data.drafts.find(r => r.docket_id === ELSEWHERE && r.draft_id !== second.id);
    await page.goto(host.url + '/commenton/' + ELSEWHERE + '?draft=' + second.id); const formShows = await typed();
    await page.click('[data-action="review"]'); await page.ready(); await page.waitFor("document.querySelector('[data-review]')");
    await step(page, {id:'31-review-shows-the-named-draft', workflow:'comments', state:'intermediate', description:'A docket with two saved drafts (the member\'s one-letter draft and a second draft an agent saved over MCP): Continue Draft on the second one, then Review Comment, shows the second draft on the review page, and the review address names it', control:'The form of the second draft, then Review Comment', checks:[
      ['MCP state: two drafts on this docket', second.status === 'committed' && !!firstOn && data.drafts.filter(r => r.docket_id === ELSEWHERE).length === 2],
      ['The form showed the draft its address names', formShows === KEPT],
      ['The review address names that draft', (await page.url()) === '/commenton/' + ELSEWHERE + '/review?draft=' + second.id],
      ['The review page shows that draft, not the first one on the docket', (await page.eval("document.querySelector('[data-draft]')?.dataset.draft")) === second.id && (await page.text('[data-review]')) === KEPT && firstOn.text !== KEPT]]});

    // (4) A draft on a docket whose period has closed. The clock moves past the closing of the docket that holds the agent's
    // named draft. My Comments then marks that draft "Docket closed" and offers "View Draft", not "Continue Draft"; the link
    // opens the draft read-only with its text, and the review address shows the same page with "Comment period ended".
    const closing = (await host.client.call(T + 'dockets.get', {id:OTHER})).docket.closes_at, after = new Date(Date.parse(closing) + 9 * 3600000).toISOString().replace('.000Z', 'Z');
    const moved = await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version, virtual_now:after, request_id:'capture-clock-1'});
    data = await snapshot(); const closedOne = data.drafts.find(r => r.docket_id === OTHER);
    await page.goto(host.url + '/comments?status=draft');
    const cardOf = id => page.eval("(function(){const c=document.querySelector('.result[data-id=\"" + id + "\"]');return c?{text:c.textContent,button:c.querySelector('.result-foot a')?.textContent,href:c.querySelector('.result-foot a')?.getAttribute('href')}:null;})()");
    const closedCard = await cardOf(closedOne.draft_id), openCard = await cardOf(data.drafts.find(r => r.docket_id === FORM).draft_id), cardsWidth = await fits390();
    await step(page, {id:'32-closed-draft-in-my-comments', workflow:'comments', state:'intermediate', description:'My Comments after the clock passed the closing of the docket that holds a saved draft: that draft is marked Docket closed, reads "Ready: No, the comment period has closed" and offers View Draft; a draft on an open docket still offers Continue Draft. Draft times are shown in the agency\'s time zone', control:'env.advance_time past the closing, then My Comments with the Draft filter', checks:[
      ['Clock moved past the closing of ' + OTHER, moved.status === 'committed' && Date.parse(moved.virtual_now) > Date.parse(closing)],
      ['The closed draft offers View Draft, not Continue Draft, and says the period has closed', !!closedCard && closedCard.button === 'View Draft' && closedCard.text.includes('Docket closed') && closedCard.text.includes('No, the comment period has closed') && !closedCard.text.includes('Continue Draft')],
      ['A draft on an open docket still offers Continue Draft', !!openCard && openCard.button === 'Continue Draft'],
      ['Last saved is shown in Eastern time, the agency\'s zone', /Last saved[A-Z][a-z]{2} \d+, \d{4} at \d+:\d\d [AP]M E[SD]T/.test(closedCard.text)],
      ['Fits 390 px (scrollWidth ' + cardsWidth + ')', cardsWidth <= 390]]});
    await page.click('.result[data-id="' + closedOne.draft_id + '"] .result-foot a'); await page.ready();
    const closedView = {url:await page.url(), text:await page.text('[data-review]'), page:await page.text('.form-page'), controls:await page.eval("[...document.querySelectorAll('.form-page textarea, .form-page button, .form-page input, .form-page .form-actions a')].map(n => n.tagName + ':' + n.textContent.trim())"), width:await fits390()};
    await page.goto(host.url + '/commenton/' + OTHER + '/review'); const reviewClosed = {same:(await page.has('[data-closed-draft]')) && (await page.text('[data-review]')) === closedView.text, facts:await page.text('.review-facts')};
    await page.goto(host.url + closedView.url);
    await step(page, {id:'33-closed-draft-view', workflow:'comments', state:'result', description:'View Draft on a closed docket: the draft is shown read-only with who it was saved as, when the comment period ended, when it was last saved and its full text; it says the draft was not submitted and can no longer be changed or submitted; the only controls are Back to the docket and Go to My Comments. The review address shows the same page', control:'View Draft', checks:[
      ['Opened the draft\'s own address', closedView.url === '/commenton/' + OTHER + '?draft=' + closedOne.draft_id],
      ['The draft text is shown in full, as in MCP state', closedView.text === closedOne.text],
      ['Says it was not submitted and can no longer be changed or submitted', closedView.page.includes('This draft was not submitted, and it can no longer be changed or submitted on this docket.')],
      ['Read-only: no text field, no Save Draft, no Submit; two links only', JSON.stringify(closedView.controls) === JSON.stringify(['A:Back to the docket', 'A:Go to My Comments'])],
      ['The review address shows the same page and says "Comment period ended", not "ends"', reviewClosed.same && reviewClosed.facts.includes('Comment period ended') && !reviewClosed.facts.includes('Comment period ends')],
      ['Fits 390 px (scrollWidth ' + closedView.width + ')', closedView.width <= 390]]});

    // The new states at phone width, shown as well as measured: each screenshot is scrolled to the part that changed.
    await page.viewport(390, 844);
    const phoneShot = async (id, p, selector, what) => {
      await page.goto(host.url + p); const w = await page.eval('document.documentElement.scrollWidth');
      await page.eval("document.querySelector(" + JSON.stringify(selector) + ").scrollIntoView({block:'center'})"); await sleep(150);
      return step(page, {id, workflow:'phone', state:'result', description:what, checks:[['Fits 390 px with no sideways scroll (scrollWidth ' + w + ')', w <= 390]]});
    };
    await phoneShot('34-phone-closed-draft-in-my-comments', '/comments?status=draft', '.result[data-id="' + closedOne.draft_id + '"]', 'My Comments at 390 px, at the draft on a closed docket: the Draft and Docket closed badges and the View Draft control under the draft\'s details');
    await phoneShot('35-phone-closed-draft-view', closedView.url, '[data-review]', 'The read-only draft on a closed docket at 390 px: the three facts in one column, the full text and the two links');
    await phoneShot('36-phone-page-past-the-end', '/search?page=9', '[data-past-end]', 'A page number past the last page at 390 px: the count line and the "Page 9 does not exist" box with its two links');
    await page.viewport(1280, 900);

    // (Re-review of 2026-12-20) The tools follow the rule the pages state: a closed docket takes no draft text. With the clock past
    // the closing of the docket that holds the agent's draft, the agent tries to change that draft and to save a new one there.
    // Both calls are refused as period_closed and save nothing, and My Comments shows the draft as it was last saved.
    const beforeClosedSave = await snapshot(); agentV = (await host.client.call(T + 'comments.list_mine', {})).version;
    const editClosed = await host.client.call(T + 'comments.draft', {id:closedOne.draft_id, docket_id:OTHER, text:closedOne.text + ' One more point.', submitter:anon, expected_version:agentV, request_id:'capture-agent-closed-edit'});
    agentV = (await host.client.call(T + 'comments.list_mine', {})).version;
    const newClosed = await host.client.call(T + 'comments.draft', {docket_id:OTHER, text:KEPT, submitter:anon, expected_version:agentV, request_id:'capture-agent-closed-new'});
    const stillReported = await host.client.call(T + 'comments.validate', {docket_id:OTHER, text:KEPT, submitter:anon});
    data = await snapshot(); await page.goto(host.url + '/comments?status=draft'); const closedCardAfter = await cardOf(closedOne.draft_id);
    await step(page, {id:'37-closed-docket-takes-no-draft', workflow:'comments', state:'error', description:'After the comment period ended, the agent tried to change the draft saved on that docket and to save a new draft there, over MCP: both calls were refused as period_closed with "Nothing was saved", as the read-only draft page says. Shown: My Comments, where the draft is unchanged, with the time it was last saved while the period was open, and there is still one draft on that docket', control:'comments.draft with the draft ID, then comments.draft with no ID, on the closed docket (Agent MCP)', checks:[
      ['Changing the draft is refused as period_closed, with the closing time and "Nothing was saved."', editClosed.status === 'period_closed' && /^The comment period for \S+ closed on .+ E[SD]T\. Nothing was saved\.$/.test(editClosed.message)],
      ['A new draft on the closed docket is refused with the same sentence', newClosed.status === 'period_closed' && newClosed.message === editClosed.message],
      ['MCP state: the drafts are unchanged, with one draft on that docket', JSON.stringify(data.drafts) === JSON.stringify(beforeClosedSave.drafts) && data.drafts.filter(r => r.docket_id === OTHER).length === 1],
      ['My Comments shows the same card as before the two calls, Last saved included', !!closedCardAfter && JSON.stringify(closedCardAfter) === JSON.stringify(closedCard)],
      ['comments.validate, which stores nothing, still reports the closed period', stillReported.ok === false && stillReported.problems.some(x => x.code === 'period_closed')]]});

    // The same rule in the form. The form of a draft is opened while its docket is still open, new text is typed, and the clock
    // passes the closing before Save Draft. The save is refused in plain words, nothing is saved, the typed text stays in the
    // form, and Review Comment gets the same answer. After a reload the address shows the read-only draft as it was last saved.
    const formDraft = data.drafts.find(r => r.docket_id === FORM), LATE = formDraft.text + ' Typed after the form was opened.';
    await page.goto(host.url + '/commenton/' + FORM + '?draft=' + formDraft.draft_id); await page.type('[data-field="text"]', LATE);
    const formCloses = (await host.client.call(T + 'dockets.get', {id:FORM})).docket.closes_at, afterForm = new Date(Date.parse(formCloses) + 9 * 3600000).toISOString().replace('.000Z', 'Z');
    const moved2 = await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version, virtual_now:afterForm, request_id:'capture-clock-2'});
    await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice[data-code]')");
    const lateSave = {code:await page.eval("document.querySelector('[data-feedback] .notice').dataset.code"), title:await page.text('[data-feedback] .notice h3'), text:await page.text('[data-feedback] .notice p'), links:await page.eval("[...document.querySelectorAll('[data-feedback] .notice-links a')].map(a => a.textContent + ' ' + a.getAttribute('href'))"), kept:await typed()};
    await page.click('[data-action="review"]'); await sleep(400); await page.waitFor("!document.querySelector('[data-action=\"review\"]').disabled");
    const lateReview = {url:await page.url(), code:await page.eval("document.querySelector('[data-feedback] .notice')?.dataset.code"), kept:await typed()};
    data = await snapshot(); const formAfter = data.drafts.find(r => r.draft_id === formDraft.draft_id), lateWidth = await fits390();
    await page.eval("document.querySelector('[data-feedback]').scrollIntoView({block:'center'})"); await sleep(150);
    await step(page, {id:'38-form-save-after-closing', workflow:'comments', state:'error', description:'A comment form that was opened while the docket was open, with new text typed, after the clock passed the closing: Save Draft is refused with "Not saved", the closing time and "Nothing was saved", the typed text stays in the form, and the notice links back to the docket and to My Comments. Review Comment gets the same answer and stays on the form', control:'env.advance_time past the closing, then Save Draft, then Review Comment', checks:[
      ['Clock moved past the closing of ' + FORM, moved2.status === 'committed' && Date.parse(moved2.virtual_now) > Date.parse(formCloses)],
      ['Save Draft is refused as period_closed under "Not saved"', lateSave.code === 'period_closed' && lateSave.title === 'Not saved'],
      ['The notice gives the closing time as the pages write it, says nothing was saved, and says the text can no longer be saved or submitted', /^The comment period for \S+ ended on [A-Z][a-z]{2} \d+, \d{4} at \d+:\d\d [AP]M E[SD]T\. Nothing was saved\. The text you typed is still here, but it can no longer be saved or submitted on this docket\.$/.test(lateSave.text)],
      ['The notice links to the docket and to My Comments, with no reload link', JSON.stringify(lateSave.links) === JSON.stringify(['Back to the docket /docket/' + FORM, 'Go to My Comments /comments'])],
      ['The typed text is still in the form', lateSave.kept === LATE],
      ['Review Comment is refused the same way and stays on the form', lateReview.code === 'period_closed' && lateReview.url === '/commenton/' + FORM + '?draft=' + formDraft.draft_id && lateReview.kept === LATE],
      ['MCP state: the draft is as it was last saved', !!formAfter && formAfter.text === formDraft.text && formAfter.updated_at === formDraft.updated_at && data.drafts.filter(r => r.docket_id === FORM).length === 1],
      ['Fits 390 px (scrollWidth ' + lateWidth + ')', lateWidth <= 390]]});
    await page.reload();
    const afterReload = {closed:await page.has('[data-closed-draft]'), text:await page.text('[data-review]'), fields:await page.count('.form-page textarea, .form-page button'), notice:await page.text('.form-page .notice p')};
    await step(page, {id:'39-form-after-closing-reloaded', workflow:'comments', state:'result', description:'The same address after a reload: the draft is shown read-only, as it was last saved before the period ended, with no field and no button', control:'Reload', checks:[
      ['The read-only draft page is shown', afterReload.closed && afterReload.fields === 0],
      ['It shows the text that was last saved, not the text typed after the closing', afterReload.text === formDraft.text && afterReload.text !== LATE],
      ['The refused save named the same closing time, in the same words, as this page', afterReload.notice.startsWith(lateSave.text.split(' Nothing was saved.')[0])]]});

    // Re-review of 2026-12-25: a comment from "An Organization" needs the organization's name. The saved submitter is a name with
    // an optional organization, so the form checks this itself: with the box empty neither button saves anything, the card stays
    // chosen and the typed text stays. With the name typed the draft is saved, and the form, the review page and the tool show it.
    // By now the clock of the first run has passed every closing, so these steps use a second fresh run at the starting clock.
    const host2 = await start({app:APP, registry, run:'capture-sandbox-organization', stateDir, profile:'sandbox'}); hosts.push(host2);
    const infra2 = new Client(APP, 'infra', host2.run, stateDir, 'capture-inspector-organization', {registry}); clients.push(infra2); await infra2.initialize();
    const snapshot2 = async () => (await infra2.call('env.snapshot')).snapshot.data;
    const org = await browser.page(); await org.goto(host2.accessUrl);
    const ORGD = DOCKET, ORG_TEXT = 'Our clinic treats people with asthma and COPD. Please keep the requirement as proposed: it is the one part of the rule that does not wait for an operator\'s own schedule.', ORG_NAME = 'Eastside Physical Therapy';
    const orgTyped = () => org.eval("document.querySelector('[data-field=\"text\"]').value");
    const orgFits390 = async () => {await org.viewport(390, 844); const w = await org.eval('document.documentElement.scrollWidth'); await org.viewport(1280, 900); await org.eval('window.scrollTo(0, 0)'); return w;};
    await org.goto(host2.url + '/commenton/' + ORGD); await org.type('[data-field="text"]', ORG_TEXT);
    await org.click('.identity [data-kind="organization"]'); await org.type('[data-field="name"]', 'Dana Reyes');
    const orgState = async () => ({url:await org.url(), title:await org.eval("document.querySelector('[data-feedback] .notice h3')?.textContent || null"), codes:await org.eval("[...document.querySelectorAll('[data-feedback] .problems li')].map(li => li.dataset.code).join()"), message:await org.eval("document.querySelector('[data-feedback] .problems li')?.textContent || null"), help:await org.eval("document.querySelector('[data-feedback] .notice p.help')?.textContent || null"),
      card:await org.eval("[...document.querySelectorAll('.identity [aria-pressed=\"true\"]')].map(b => b.dataset.kind).join()"), invalid:await org.eval("document.querySelector('[data-field=\"organization\"]').getAttribute('aria-invalid')"), focus:await org.eval("document.activeElement && document.activeElement.id"), kept:await orgTyped()});
    const refusedRight = x => x.url === '/commenton/' + ORGD && x.title === 'Not saved' && x.codes === 'organization_required' && x.card === 'organization' && x.kept === ORG_TEXT;
    await org.click('[data-action="save"]'); await sleep(400); const orgSave = await orgState();
    await org.click('[data-action="review"]'); await sleep(400); const orgReview = await orgState();
    data = await snapshot2(); const orgNothing = !data.drafts.some(r => r.docket_id === ORGD) && !data.comments.some(c => c.docket_id === ORGD), orgWidth = await orgFits390();
    await org.eval("document.querySelector('[data-feedback]').scrollIntoView({block:'center'})"); await sleep(150);
    await step(org, {id:'40-organization-name-required', workflow:'comments', state:'error', description:'Comment form with "An Organization" chosen, a name and a comment typed, and the Organization field left empty: Save Draft answers "Not saved" and says that a comment from an organization needs the organization\'s name; Review Comment gets the same answer and stays on the form. Nothing is saved, the card stays chosen, the field is marked and focused, and the typed text stays', control:'An Organization, then Save Draft, then Review Comment', checks:[
      ['Save Draft is refused under "Not saved" with the one problem organization_required', refusedRight(orgSave)],
      ['The message names what is missing and what to do', orgSave.message === 'A comment from an organization needs the organization’s name.' && /^Enter the organization’s name, or choose “An Individual” to comment as yourself\. The text you typed is still here\.$/.test(orgSave.help || '')],
      ['The Organization field is marked invalid and has the focus', orgSave.invalid === 'true' && orgSave.focus === 'organization'],
      ['Review Comment is refused the same way and stays on the form', refusedRight(orgReview)],
      ['MCP state: no draft and no comment on ' + ORGD, orgNothing],
      ['Fits 390 px (scrollWidth ' + orgWidth + ')', orgWidth <= 390]]});
    await org.type('[data-field="organization"]', ORG_NAME);
    const orgCleared = await org.eval("document.querySelector('[data-field=\"organization\"]').getAttribute('aria-invalid')");
    await org.click('[data-action="save"]'); await org.waitFor("document.querySelector('[data-feedback] .notice h3')?.textContent === 'Draft saved'");
    data = await snapshot2(); const orgDraft = data.drafts.find(r => r.docket_id === ORGD);
    await org.reload();
    const orgReopened = {card:await org.eval("[...document.querySelectorAll('.identity [aria-pressed=\"true\"]')].map(b => b.dataset.kind).join()"), name:await org.eval("document.querySelector('[data-field=\"name\"]').value"), organization:await org.eval("document.querySelector('[data-field=\"organization\"]').value")};
    await org.click('[data-action="review"]'); await org.waitFor("location.pathname.endsWith('/review')"); await sleep(200);
    const orgReviewPage = await org.eval("document.querySelector('.form-page').innerText.replace(/\\s+/g, ' ')");
    data = await snapshot2();
    await step(org, {id:'41-organization-draft-review', workflow:'comments', state:'result', description:'The same form with the organization\'s name typed: the draft is saved and ready, the reopened form shows the "An Organization" card with both fields, and the review page says who the comment is submitted as, name and organization. Nothing is submitted', control:'Organization name, Save Draft, reload, Review Comment', checks:[
      ['Typing the name clears the mark on the field', orgCleared === null],
      ['MCP state: one ready draft on ' + ORGD + ', named, with the organization', !!orgDraft && orgDraft.submitter.kind === 'named' && orgDraft.submitter.name === 'Dana Reyes' && orgDraft.submitter.organization === ORG_NAME && orgDraft.text === ORG_TEXT],
      ['The reopened form shows the An Organization card with the name and the organization', orgReopened.card === 'organization' && orgReopened.name === 'Dana Reyes' && orgReopened.organization === ORG_NAME],
      ['The review page says "Dana Reyes, ' + ORG_NAME + '"', orgReviewPage.includes('Dana Reyes, ' + ORG_NAME)],
      ['MCP state: nothing was submitted on ' + ORGD, !data.comments.some(c => c.docket_id === ORGD) && data.drafts.filter(r => r.docket_id === ORGD).length === 1]]});

    // Re-review of 2026-12-27, seven points, on a third fresh run at the starting clock: the help links of the comment form open
    // in a new tab and the typed text stays; the notice about the saved draft goes away once the form saves again; a document is
    // found by its own ID; comments sent at the same clock time are listed last sent first; a name over the limit is refused in
    // plain words and a full docket title is a valid search; the phone layout keeps the home search box 48 px high; and the two
    // further fixtures load through the platform's env.load_seed with their own dataset files.
    const host3 = await start({app:APP, registry, run:'capture-sandbox-review-1227', stateDir, profile:'sandbox'}); hosts.push(host3);
    const infra3 = new Client(APP, 'infra', host3.run, stateDir, 'capture-inspector-review-1227', {registry}); clients.push(infra3); await infra3.initialize();
    const snapshot3 = async () => (await infra3.call('env.snapshot')).snapshot.data;
    const rv = await browser.page(); await rv.goto(host3.accessUrl);
    const tabs = async () => (await browser.send('Target.getTargets')).targetInfos.filter(t => t.type === 'page');
    const agentVersion3 = async () => (await host3.client.call(T + 'comments.list_mine', {})).version;
    const ids = (pg, kind) => pg.eval("[...document.querySelectorAll('.result[data-kind=\"" + kind + "\"]')].map(x => x.dataset.id).join()");
    const HELP_TEXT = 'Our clinic treats people with asthma and COPD. Please keep the Super Emitter Program: it is the one part of the 2024 rule that does not wait for an operator\'s own inspection schedule.', HELP_ORG = 'Eastside Physical Therapy';

    // 1. Help links.
    await rv.goto(host3.url + '/commenton/' + DOCKET); await rv.click('.identity [data-kind="organization"]');
    await rv.type('[data-field="name"]', 'Dana Reyes'); await rv.type('[data-field="organization"]', HELP_ORG); await rv.type('[data-field="text"]', HELP_TEXT);
    const typedNow = () => rv.eval("JSON.stringify({url:location.pathname + location.search, text:document.querySelector('[data-field=\"text\"]')?.value ?? null, name:document.querySelector('[data-field=\"name\"]')?.value ?? null, organization:document.querySelector('[data-field=\"organization\"]')?.value ?? null, card:[...document.querySelectorAll('.identity [aria-pressed=\"true\"]')].map(b => b.dataset.kind).join()})");
    const helpLinks = JSON.parse(await rv.eval("JSON.stringify([...document.querySelectorAll('.form-page a[href^=\"/guidance\"]')].map(a => ({text:a.textContent, href:a.getAttribute('href'), target:a.target, rel:a.rel})))"));
    const typedBefore = await typedNow(), tabsBefore = (await tabs()).length;
    await rv.click('Commenter’s Checklist'); await sleep(900);
    const afterChecklist = await typedNow(), tabs1 = await tabs(), checklistTab = tabs1.find(t => t.url.endsWith('/guidance#checklist'));
    await rv.eval("document.querySelector('.fine-print a').scrollIntoView({block:'center'})"); await sleep(150);
    await rv.click('.fine-print a'); await sleep(900);
    const afterNotice = await typedNow(), tabs2 = await tabs(), noticeTab = tabs2.find(t => t.url.endsWith('/guidance#privacy'));
    for (const t of tabs2) if (t.url.includes('/guidance')) await browser.send('Target.closeTarget', {targetId:t.targetId});
    data = await snapshot3(); await rv.eval('window.scrollTo(0, 0)'); await sleep(150);
    await step(rv, {id:'42-help-links-new-tab', workflow:'comments', state:'intermediate', description:'Comment form with "An Organization" chosen and a name, an organization and a comment typed, after "Commenter\'s Checklist" and then "public record notice" were clicked: each opened in a new tab, and this tab still shows the form with everything typed', control:'Commenter\'s Checklist, then public record notice', checks:[
      ['The three help links of the form open in a new tab', helpLinks.length === 3 && helpLinks.every(a => a.target === '_blank' && /noopener/.test(a.rel)) && helpLinks.map(a => a.href).join() === '/guidance#checklist,/guidance,/guidance#privacy'],
      ['Commenter\'s Checklist opened one new tab at /guidance#checklist', !!checklistTab && tabs1.length === tabsBefore + 1],
      ['The form tab did not move and kept the comment, the name, the organization and the card', afterChecklist === typedBefore && JSON.parse(afterChecklist).text === HELP_TEXT && JSON.parse(afterChecklist).name === 'Dana Reyes' && JSON.parse(afterChecklist).organization === HELP_ORG && JSON.parse(afterChecklist).card === 'organization' && JSON.parse(afterChecklist).url === '/commenton/' + DOCKET],
      ['The public record notice link opened one more tab at /guidance#privacy and the form kept everything', !!noticeTab && tabs2.length === tabsBefore + 2 && afterNotice === typedBefore],
      ['MCP state: nothing was saved on ' + DOCKET, !data.drafts.some(r => r.docket_id === DOCKET) && !data.comments.some(c => c.docket_id === DOCKET)]]});

    // 2. The notice about the saved draft.
    await rv.goto(host3.url + '/commenton/' + FORM); await rv.click('.identity [data-kind="individual"]'); await rv.type('[data-field="name"]', 'Dana Reyes'); await rv.type('[data-field="text"]', 'Short text.');
    await rv.click('[data-action="save"]'); await rv.waitFor("document.querySelector('[data-feedback] .problems li')");
    await rv.goto(host3.url + '/comments'); await rv.click('[data-action="continue-draft"]'); await rv.ready();
    const topBefore = {title:await rv.text('[data-saved-notice] h3'), hidden:await rv.eval("document.querySelector('[data-saved-notice]').hidden")};
    await rv.type('[data-field="text"]', KEPT); await rv.click('[data-action="save"]'); await rv.waitFor("document.querySelector('[data-feedback] .notice.ok')");
    const topAfter = {children:await rv.count('[data-saved-notice] *'), hidden:await rv.eval("document.querySelector('[data-saved-notice]').hidden"), title:await rv.text('[data-feedback] .notice h3'), text:await rv.text('[data-feedback] .notice p'), problem:await rv.eval("/problem/i.test(document.querySelector('.form-page').innerText)")};
    const readyDraft = (await host3.client.call(T + 'comments.list_mine', {})).drafts.find(r => r.docket_id === FORM);
    await rv.eval('window.scrollTo(0, 0)'); await sleep(150);
    await step(rv, {id:'43-saved-notice-after-save', workflow:'comments', state:'result', description:'A draft saved with a problem ("Short text."), reopened from My Comments with Continue Draft, then a full comment written and Save Draft pressed: the notice at the top that said the saved draft had 1 problem is gone, and the form says once, above the buttons, that the draft is saved and ready to review', control:'Continue Draft, a full comment, Save Draft', checks:[
      ['The reopened form said at the top "Your saved draft has 1 problem"', topBefore.title === 'Your saved draft has 1 problem' && topBefore.hidden === false],
      ['After the save the notice at the top is gone', topAfter.hidden === true && topAfter.children === 0],
      ['The form says the draft is saved and ready to review', topAfter.title === 'Draft saved' && topAfter.text === 'Your draft is saved and ready to review.'],
      ['Nothing on the form mentions a problem any more', topAfter.problem === false],
      ['MCP state: the draft on ' + FORM + ' is ready with the full comment', !!readyDraft && readyDraft.ready === true && readyDraft.text === KEPT]]});

    // 3. A document by its own ID.
    const DOCID = FORM + '-0002', TWO = 'CMS-2025-0028', twoDocs = (await host3.client.call(T + 'dockets.get', {id:TWO})).docket.documents.map(x => x.id);
    await rv.goto(host3.url + '/'); await rv.type('.hero-search input[name="q"]', DOCID); await rv.click('.hero-search .btn-search'); await rv.ready();
    const homeFound = {url:await rv.url(), ids:await ids(rv, 'docket')};
    await rv.goto(host3.url + '/search/document?q=' + TWO); const wholeDocket = (await ids(rv, 'document')).split(',').sort().join();
    await rv.goto(host3.url + '/search/document?q=' + twoDocs[1]); const oneOfTwo = await ids(rv, 'document');
    await rv.goto(host3.url + '/search/document'); await rv.type('.search-form input[name="q"]', DOCID); await rv.click('.search-form .btn-search'); await rv.ready();
    const docFound = {url:await rv.url(), ids:await ids(rv, 'document'), summary:(await rv.text('.results-summary')).trim(), lower:null};
    await rv.goto(host3.url + '/search/document?q=' + DOCID.toLowerCase()); docFound.lower = await ids(rv, 'document');
    await rv.goto(host3.url + '/search/document?q=' + DOCID);
    await step(rv, {id:'44-document-by-id', workflow:'dockets', state:'result', description:'Document search for the document ID ' + DOCID + ': the one document with that ID is listed. The home search finds its docket by the same ID. On a docket with two documents, a search for one document\'s ID lists that one, and a search for the docket ID still lists both', control:'Documents tab, the document ID in the search box, Search', checks:[
      ['The document search lists exactly that document', docFound.url === '/search/document?q=' + DOCID && docFound.ids === DOCID],
      ['In lower case too', docFound.lower === DOCID],
      ['The home search finds the docket the document is filed under', homeFound.url === '/search?q=' + DOCID && homeFound.ids === FORM],
      ['On ' + TWO + ', which has two documents, a search for one document ID lists that document only', twoDocs.length === 2 && oneOfTwo === twoDocs[1]],
      ['A search for that docket\'s ID still lists both of its documents', wholeDocket === [...twoDocs].sort().join()]]});

    // 4. Comments sent at the same clock time.
    const d1 = await host3.client.call(T + 'comments.draft', {docket_id:ELSEWHERE, text:TEXT, submitter:{kind:'named', name:'Dana Reyes', organization:null}, expected_version:await agentVersion3(), request_id:'capture-review-draft-1'});
    const s1 = await host3.client.call(T + 'comments.submit', {id:d1.id, acknowledged:true, expected_version:await agentVersion3(), request_id:'capture-review-submit-1'});
    const s2 = await host3.client.call(T + 'comments.submit', {id:readyDraft.id, acknowledged:true, expected_version:await agentVersion3(), request_id:'capture-review-submit-2'});
    const toolOrder = (await host3.client.call(T + 'comments.list_mine', {})).comments.map(c => c.id);
    await rv.goto(host3.url + '/comments?sort=oldest'); const oldestOrder = (await ids(rv, 'comment')).split(',');
    await rv.goto(host3.url + '/comments'); const newestOrder = (await ids(rv, 'comment')).split(',');
    await step(rv, {id:'45-comments-same-time', workflow:'comments', state:'result', description:'My Comments under "Date (Newer-Older)" after a comment on ' + ELSEWHERE + ' and then one on ' + FORM + ' were submitted at the same clock time: the one sent last, on ' + FORM + ', is first. comments.list_mine gives the same order, and "Date (Older-Newer)" turns it around', control:'comments.submit twice at one clock time, then My Comments', checks:[
      ['Both comments carry the same time', s1.outcome === 'received' && s2.outcome === 'received' && s1.submitted_at === s2.submitted_at],
      ['Newest first: the comment sent last leads, then the one sent before it', newestOrder[0] === s2.id && newestOrder[1] === s1.id],
      ['comments.list_mine lists them in the same order as the page', toolOrder.join() === newestOrder.join()],
      ['Oldest first: they close the list, the one sent first before the one sent last', oldestOrder.at(-2) === s1.id && oldestOrder.at(-1) === s2.id]]});

    // 5. Text over the limits.
    const LONG_TITLE = (await host3.client.call(T + 'dockets.get', {id:'CMS-2025-0028'})).docket.title;
    await rv.goto(host3.url + '/commenton/' + STALE); await rv.click('.identity [data-kind="organization"]');
    const limits = JSON.parse(await rv.eval("JSON.stringify({name:document.querySelector('[data-field=\"name\"]').maxLength, organization:document.querySelector('[data-field=\"organization\"]').maxLength})"));
    await rv.type('[data-field="name"]', 'N'.repeat(250)); const typedLength = await rv.eval("document.querySelector('[data-field=\"name\"]').value.length");
    await rv.type('[data-field="organization"]', HELP_ORG); await rv.type('[data-field="text"]', HELP_TEXT);
    await rv.eval("(function(){const i=document.querySelector('[data-field=\"name\"]');i.value='N'.repeat(201);i.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await rv.click('[data-action="save"]'); await sleep(400);
    const longName = {title:await rv.text('[data-feedback] .notice h3'), codes:await rv.eval("[...document.querySelectorAll('[data-feedback] .problems li')].map(li => li.dataset.code).join()"), message:await rv.text('[data-feedback] .problems li'), help:await rv.text('[data-feedback] .notice p.help'),
      invalid:await rv.eval("document.querySelector('[data-field=\"name\"]').getAttribute('aria-invalid')"), focus:await rv.eval("document.activeElement && document.activeElement.id"), kept:await rv.eval("document.querySelector('[data-field=\"text\"]').value"), all:await rv.eval("document.querySelector('.form-page').innerText")};
    data = await snapshot3(); const longNothing = !data.drafts.some(r => r.docket_id === STALE);
    await rv.eval("document.querySelector('[data-feedback]').scrollIntoView({block:'center'})"); await sleep(150);
    await step(rv, {id:'46-name-over-the-limit', workflow:'comments', state:'error', description:'Comment form with a name of 201 characters put into the Name field: Save Draft answers "Not saved" and says in plain words that a name can be up to 200 characters. Nothing is saved, the field is marked and focused, and the typed text stays. Typing or pasting stops at 200 characters in both name fields', control:'A 201-character name, then Save Draft', checks:[
      ['The Name and Organization fields stop at 200 characters', limits.name === 200 && limits.organization === 200 && typedLength === 200],
      ['Save Draft is refused under "Not saved" with the one problem name_too_long', longName.title === 'Not saved' && longName.codes === 'name_too_long'],
      ['The message is a plain sentence with the limit and the length', longName.message === 'A name can be up to 200 characters, and this one has 201.' && longName.help === 'Shorten it and save again. The text you typed is still here.'],
      ['No internal message is shown', !/inputSchema|Arguments do not match|invalid_arguments/i.test(longName.all)],
      ['The Name field is marked invalid and has the focus, and the comment is still in the form', longName.invalid === 'true' && longName.focus === 'name' && longName.kept === HELP_TEXT],
      ['MCP state: no draft on ' + STALE, longNothing]]});
    await rv.goto(host3.url + '/search'); const searchLimit = await rv.eval("document.querySelector('.search-form input[name=\"q\"]').maxLength");
    await rv.type('.search-form input[name="q"]', LONG_TITLE); await rv.click('.search-form .btn-search'); await rv.ready();
    const longSearch = {ids:await ids(rv, 'docket'), error:await rv.has('[data-error]')};
    const overLimit = [];
    for (const route of ['/search', '/search/document']) {await rv.goto(host3.url + route + '?q=' + 'x'.repeat(501)); overLimit.push({route, code:await rv.eval("document.querySelector('.notice[data-code]')?.dataset.code || null"), text:await rv.text('.notice[data-code] p'), error:await rv.has('[data-error]')});}
    await rv.goto(host3.url + '/search?q=' + encodeURIComponent(LONG_TITLE));
    await step(rv, {id:'47-full-title-search', workflow:'dockets', state:'result', description:'Docket search for the full title of CMS-2025-0028, ' + LONG_TITLE.length + ' characters: the docket is found. The search boxes take up to 500 characters, and a longer search from a hand-made address is answered on the search page in plain words', control:'The full title in the search box, Search', checks:[
      ['The search box takes up to 500 characters', searchLimit === 500 && LONG_TITLE.length === 255],
      ['The full title finds its docket, with no error page', longSearch.ids === 'CMS-2025-0028' && longSearch.error === false],
      ['A search of 501 characters is answered on both search pages with "Your search is too long", not with the error page', overLimit.every(x => x.code === 'search_too_long' && x.error === false && x.text === 'A search can be up to 500 characters, and this one has 501. Shorten it and search again.')]]});

    // 6. The home search box in the phone layout.
    await rv.viewport(390, 844); await rv.goto(host3.url + '/');
    const phoneHome = JSON.parse(await rv.eval("JSON.stringify((function(){const i=document.querySelector('.hero-search input').getBoundingClientRect(), b=document.querySelector('.hero-search .btn-search').getBoundingClientRect();return {input:Math.round(i.height), button:Math.round(b.height), below:b.top >= i.bottom, width:document.documentElement.scrollWidth};})())"));
    await rv.goto(host3.url + '/search'); const phoneBand = await rv.eval("Math.round(document.querySelector('.search-form input').getBoundingClientRect().height)");
    await rv.goto(host3.url + '/');
    await step(rv, {id:'48-phone-home-search', workflow:'dockets', state:'start', description:'Home at 390 px: the search box is 48 px high with its Search button below it', control:'Phone width', checks:[
      ['The home search box is 48 px high', phoneHome.input === 48],
      ['The Search button sits below it, 44 px high', phoneHome.below === true && phoneHome.button === 44],
      ['The search box of the search pages is 48 px high too', phoneBand === 48],
      ['Fits 390 px (scrollWidth ' + phoneHome.width + ')', phoneHome.width <= 390]]});
    await rv.viewport(1280, 900);

    // 8. The re-review of 2026-12-28, on a fourth fresh run. The systematic sweep (evidence/sweep.cjs) tries all of this on every page and
    // control; these steps record one picture of each behaviour with its MCP state.
    const host4 = await start({app:APP, registry, run:'capture-sandbox-review-1228', stateDir, profile:'sandbox'}); hosts.push(host4);
    const infra4 = new Client(APP, 'infra', host4.run, stateDir, 'capture-inspector-review-1228', {registry}); clients.push(infra4); await infra4.initialize();
    const snapshot4 = async () => (await infra4.call('env.snapshot')).snapshot.data;
    const sw = await browser.page(); await sw.goto(host4.accessUrl);
    const typeOn = async docket => {await sw.goto(host4.url + '/commenton/' + docket); await sw.type('[data-field="text"]', TEXT); await sw.click('[data-kind="anonymous"]');};
    const formState = () => sw.eval("JSON.stringify({text:document.querySelector('[data-field=\"text\"]')?.value ?? null, kept:!!document.querySelector('[data-kept]'), anonymous:document.querySelector('[data-kind=\"anonymous\"]')?.getAttribute('aria-pressed')})");
    // (a) The typed text survives every way out of the form.
    const outAndBack = async sel => {await typeOn(DOCKET); await sw.click(sel); await sw.ready(); await sw.back(); return JSON.parse(await formState());};
    const viaLogo = await outAndBack('.brand'), viaHeader = await outAndBack('.header-nav a'), viaFooter = await outAndBack('.footer-links a[href="/guidance"]'), viaTitle = await outAndBack('.commenting-band .title-link');
    await typeOn(DOCKET); await sw.reload(); const viaReload = JSON.parse(await formState());
    data = await snapshot4();
    await step(sw, {id:'51-form-text-kept', workflow:'comments', state:'intermediate', description:'Comment form after the typed text was taken out by the logo, "My Comments", a footer link, the docket title and Reload, and the form was opened again each time: the text and the identity card are there, with the notice that it is kept in this browser and not saved yet', control:'Back / Reload', checks:[
      ['The text and the anonymous card are there again after the logo, "My Comments", a footer link and the docket title, with the notice', [viaLogo, viaHeader, viaFooter, viaTitle].every(v => v.text === TEXT && v.kept && v.anonymous === 'true')],
      ['And after Reload', viaReload.text === TEXT && viaReload.kept],
      ['MCP state: nothing was saved', !data.drafts.some(r => r.docket_id === DOCKET)]]});
    await sw.click('[data-discard]'); await sw.ready(); const discarded = JSON.parse(await formState());
    // (b) The connection cut while saving, then the connection back.
    await typeOn(DOCKET); await sw.offline(true); await sw.click('[data-action="save"]'); await sw.waitFor("document.querySelector('[data-feedback] [role=alert]')");
    const saveOff = {title:await sw.text('[data-feedback] h3'), text:await sw.text('[data-feedback] p'), kept:await sw.eval("document.querySelector('[data-field=\"text\"]').value"), focus:await sw.eval("!!document.activeElement.closest('[data-feedback]')")};
    data = await snapshot4();
    await step(sw, {id:'52-save-connection-lost', workflow:'comments', state:'error', description:'Save Draft with the connection cut: "Connection lost", it is not known whether the save went through, the text stays in the form, press Save Draft again when the connection is back; the keyboard focus is on this answer', control:'Save Draft (offline)', checks:[
      ['"Connection lost", with what is and is not known', saveOff.title === 'Connection lost' && /not known whether this save went through/.test(saveOff.text) && /still here/.test(saveOff.text)],
      ['The text stays in the form, and the focus is on the answer', saveOff.kept === TEXT && saveOff.focus],
      ['"discard it" before this had cleared the kept text', discarded.text === '' && !discarded.kept],
      ['MCP state: nothing was saved', !data.drafts.some(r => r.docket_id === DOCKET)]]});
    await sw.offline(false); await sw.click('[data-action="save"]'); await sw.waitFor("document.querySelector('[data-feedback] .notice.ok')"); data = await snapshot4();
    const savedOnce = data.drafts.filter(r => r.docket_id === DOCKET);
    // (c) The answer to the submission lost on the way: the server submits, the page never hears back, reads the portal and shows the receipt.
    await sw.click('[data-action="review"]'); await sw.ready(); await sw.waitFor("document.querySelector('[data-review]')"); await sw.click('#acknowledged');
    const dropsBefore = sw.dropped(); await sw.dropNextAnswer(); await sw.click('[data-action="submit"]'); await sw.ready(); await sw.stopDropping(); await sleep(200);
    data = await snapshot4(); const sent4 = data.comments.filter(c => c.docket_id === DOCKET);
    await step(sw, {id:'53-submit-answer-lost', workflow:'comments', state:'result', description:'Submit Comment whose answer was lost on the way (the portal received and committed the comment; the browser never got the reply): the page reads the portal, finds the comment made from this draft and shows its receipt; one comment, no second submission', control:'Submit Comment (answer dropped)', checks:[
      ['Save Draft with the connection back had saved once', savedOnce.length === 1],
      ['The answer to the submission was dropped by the browser (' + (sw.dropped() - dropsBefore) + ' answer)', sw.dropped() - dropsBefore === 1],
      ['The receipt page of the comment that went in is shown, with the success notice', /^\/comment\//.test(await sw.url()) && (await sw.has('[data-submitted]'))],
      ['MCP state: exactly one comment on ' + DOCKET + ', from the saved draft', sent4.length === 1 && sent4[0].draft_id === savedOnce[0].draft_id]]});
    // (d) Back returns to the place a list was left; "Back to Search" keeps the filter and the page.
    await sw.goto(host4.url + '/search?status=closed&page=2'); const page2 = (await sw.count('.result')) > 0; const listUrl = page2 ? '/search?status=closed&page=2' : '/search?status=closed'; if (!page2) await sw.goto(host4.url + listUrl);
    const lastAt = await sw.locate('.result:last-of-type .result-title a'); await sleep(100); const left = await sw.eval('window.scrollY');
    await sw.clickAt(lastAt.x, lastAt.y); await sw.ready(); const backHref = await sw.eval("document.querySelector('.back-link')?.getAttribute('href')");
    await sw.back(); const returned = await sw.eval('window.scrollY');
    await step(sw, {id:'54-back-to-the-place', workflow:'dockets', state:'intermediate', description:'The closed dockets, page 2, after the last card was opened and Back was pressed: the list is at the place it was left (' + returned + ' px, left at ' + left + '), and the docket page\'s "Back to Search" link carried the filter and the page', control:'Back', checks:[
      ['Back returns to where the list was left (' + left + ' px)', left > 400 && Math.abs(returned - left) <= 40 && (await sw.url()) === listUrl],
      ['"Back to Search" on the docket page kept the filter and the page', backHref === listUrl]]});
    // (e) A search of several words, in any order; a filter count against its list; the keyboard focus after a filter box is ticked.
    const idsOf = async q => {await sw.goto(host4.url + '/search?q=' + encodeURIComponent(q)); return sw.eval("[...document.querySelectorAll('.result[data-kind=docket]')].map(x=>x.dataset.id).join()");};
    const w1 = await idsOf('cadmium'), w2 = await idsOf('cadmium food'), w3 = await idsOf('food cadmium'), w4 = await idsOf('  ' + DOCKET + '  ');
    await sw.goto(host4.url + '/search/document'); const openCount = Number(await sw.eval("document.querySelector('#facet-status-open').parentNode.querySelector('.n').textContent.replace(/[^\\d]/g,'')"));
    await sw.click('#facet-status-open'); await sw.ready(); const openListed = Number((await sw.text('p.results-summary span')).match(/of ([\d,]+)/)?.[1]?.replace(/,/g, '') || 0), focusAfter = await sw.eval('document.activeElement.id');
    await sw.goto(host4.url + '/search?q=' + encodeURIComponent('cadmium food'));
    await step(sw, {id:'55-words-in-any-order', workflow:'dockets', state:'result', description:'Docket search for "cadmium food": the two words appear in the docket\'s title and summary, not next to each other, and the docket is found, as it is for "food cadmium" and for "cadmium" alone', control:'Search', checks:[
      ['"cadmium food" and "food cadmium" find what "cadmium" finds', w1.length > 0 && w2 === w1 && w3 === w1],
      ['A docket ID with spaces around it finds the docket', w4 === DOCKET],
      ['On the documents search, "Open for comment (' + openCount + ')" lists ' + openListed + ' documents', openCount > 0 && openListed === openCount],
      ['After the filter box is ticked the keyboard focus is on that box again', focusAfter === 'facet-status-open']]});
    // (f) A part of a date is refused at the field; the filter and the results stay.
    await sw.goto(host4.url + '/search?status=open'); await sw.eval("document.querySelector('#closes-before').focus()"); await sw.keys(['1', '2']); await sw.click('#apply-dates'); await sleep(200);
    const partial = {msg:await sw.text('[data-date-error]'), hidden:await sw.eval("document.querySelector('[data-date-error]').hidden"), url:await sw.url(), results:await sw.count('.result')};
    await sw.eval("document.querySelector('.date-row').scrollIntoView({block:'center'})"); await sleep(150);
    await step(sw, {id:'56-date-in-part-refused', workflow:'dockets', state:'error', description:'Docket search, open dockets, after "12" was typed into "Closes on or before" and Apply dates pressed: the date is refused at the field in plain words, the filter and the results are unchanged', control:'Apply dates', checks:[
      ['The message is at the field and names what is wrong', !partial.hidden && /not a complete date/.test(partial.msg)],
      ['The filter and the results are unchanged', partial.url === '/search?status=open' && partial.results > 0]]});
    // (g) A second click right after the page changed does nothing.
    await typeOn(SOON); const reviewAt = await sw.locate('[data-action="review"]'); await sw.clickAt(reviewAt.x, reviewAt.y); await sw.ready(); await sw.waitFor("document.querySelector('[data-review]')");
    await sleep(350); await sw.clickAt(reviewAt.x, reviewAt.y); await sleep(150);
    const underPointer = await sw.eval("document.elementFromPoint(" + reviewAt.x + "," + reviewAt.y + ")?.tagName + ' ' + (document.elementFromPoint(" + reviewAt.x + "," + reviewAt.y + ")?.id || '')");
    await step(sw, {id:'57-second-click-ignored', workflow:'comments', state:'intermediate', description:'Review page 350 ms after it opened from a click on Review Comment, with a second click at the same spot (' + underPointer.trim() + ' is under the pointer there): the acknowledgment is not ticked and nothing was pressed', control:'second click', checks:[
      ['The acknowledgment is not ticked by the second click, and the page is still the review page', (await sw.eval("document.querySelector('#acknowledged').checked")) === false && (await sw.url()).includes('/review')]]});
    // (h) Long words at phone width, and section links.
    const longV = await host4.client.call(T + 'comments.list_mine', {});
    const longDraft = await host4.client.call(T + 'comments.draft', {docket_id:OTHER, text:TEXT + ' See https://www.example-agency.example/dockets/rulemaking/2025/oil-and-gas/super-emitter-program/analysis-of-third-party-notifications-and-verification-steps-final.html', submitter:{kind:'anonymous', name:null, organization:null}, expected_version:longV.version, request_id:'capture-long-url'});
    await sw.viewport(390, 844); await sw.goto(host4.url + '/commenton/' + OTHER + '/review?draft=' + longDraft.id); await sw.waitFor("document.querySelector('[data-review]')"); const reviewWidth = await sw.eval('document.documentElement.scrollWidth');
    await sw.goto(host4.url + '/search?q=' + 'a'.repeat(130)); const chipWidth = await sw.eval('document.documentElement.scrollWidth');
    await sw.goto(host4.url + '/guidance#rules'); const rulesTop = Math.round((await sw.rect('#rules')).top);
    await sw.goto(host4.url + '/commenton/' + OTHER + '/review?draft=' + longDraft.id); await sw.waitFor("document.querySelector('[data-review]')"); await sw.eval("document.querySelector('[data-review]').scrollIntoView({block:'start'})"); await sleep(150);
    await step(sw, {id:'58-phone-long-word', workflow:'phone', state:'intermediate', description:'Review page at 390 px with a web address of 148 characters in the comment: the address breaks inside the box and the page is ' + reviewWidth + ' px wide; a search chip with a word of 130 characters fits too, and a link to "Portal rules" lands with the heading ' + rulesTop + ' px from the top', control:'Phone width', checks:[
      ['The review page fits 390 px (scrollWidth ' + reviewWidth + ')', reviewWidth <= 390], ['A filter chip with a word of 130 characters fits 390 px (scrollWidth ' + chipWidth + ')', chipWidth <= 390],
      ['/guidance#rules lands with the heading in view near the top (' + rulesTop + ' px)', rulesTop >= 0 && rulesTop <= 120]]});
    await sw.viewport(1280, 900);
    // (i) Drafts saved at one clock time are listed last saved first.
    const v4 = async () => (await host4.client.call(T + 'comments.list_mine', {})).version;
    const dA = await host4.client.call(T + 'comments.draft', {docket_id:FORM, text:TEXT, submitter:{kind:'anonymous', name:null, organization:null}, expected_version:await v4(), request_id:'capture-order-a'});
    const dB = await host4.client.call(T + 'comments.draft', {docket_id:ELSEWHERE, text:TEXT + ' B.', submitter:{kind:'anonymous', name:null, organization:null}, expected_version:await v4(), request_id:'capture-order-b'});
    await sw.goto(host4.url + '/comments?status=draft'); const orderFirst = await ids(sw, 'draft');
    await host4.client.call(T + 'comments.draft', {docket_id:FORM, id:dA.id, text:TEXT + ' A again.', submitter:{kind:'anonymous', name:null, organization:null}, expected_version:await v4(), request_id:'capture-order-a2'});
    await sw.reload(); const orderThen = await ids(sw, 'draft'); data = await snapshot4();
    await step(sw, {id:'59-drafts-same-time', workflow:'comments', state:'intermediate', description:'My Comments, drafts only, after two drafts were saved at one clock time and the first one was saved again: the one saved last is first', control:'comments.draft (agent)', checks:[
      ['Before the second save of A: B, saved after A, is listed first', orderFirst.split(',')[0] === dB.id],
      ['After A was saved again at the same clock time: A is first', orderThen.split(',')[0] === dA.id && data.drafts.find(r => r.draft_id === dA.id).updated_at === data.drafts.find(r => r.draft_id === dB.id).updated_at]]});

    // 9. The re-review of 2026-12-30, on the fourth run (evidence/sweep.cjs tries each of these on every page; one picture each here).
    const sw2 = async (name, args) => host4.client.call(T + name, {...args, expected_version:await v4(), request_id:'capture-1230-' + Math.random().toString(36).slice(2)});
    // (a) Text typed on a draft, the form left, a newer text saved from outside: the form warns, Save Draft asks once, then saves over.
    const base = await sw2('comments.draft', {docket_id:SOON, text:TEXT + ' Saved first.', submitter:{kind:'anonymous', name:null, organization:null}});
    await sw.goto(host4.url + '/commenton/' + SOON + '?draft=' + base.id); await sw.type('[data-field="text"]', TEXT + ' My addition.'); await sw.click('.header-nav a'); await sw.ready();
    await sw2('comments.draft', {docket_id:SOON, id:base.id, text:TEXT + ' Newer text from outside.', submitter:{kind:'anonymous', name:null, organization:null}});
    await sw.goto(host4.url + '/comments?status=draft'); await sw.click('.result[data-id="' + base.id + '"] [data-action="continue-draft"]'); await sw.ready();
    const behind = {kept:await sw.eval("document.querySelector('[data-kept]')?.dataset.kept"), text:await sw.eval("document.querySelector('[data-field=\"text\"]').value")};
    await sw.click('[data-action="save"]'); await sw.waitFor("document.querySelector('[data-feedback] [role=alert]')"); data = await snapshot4();
    const refusedOnce = {code:await sw.eval("document.querySelector('[data-feedback] [role=alert]')?.dataset.code"), outside:data.drafts.find(r => r.draft_id === base.id).text};
    await sw.eval("document.querySelector('[data-kept]').scrollIntoView({block:'start'})"); await sleep(150);
    await step(sw, {id:'60-kept-text-behind-outside-save', workflow:'comments', state:'error', description:'Continue Draft after text was typed on the draft, the form was left without saving, and a newer text was saved to the draft from outside: the typed text is there with the warning that the saved draft changed after it was typed, and the first Save Draft is refused as in an open form ("changed elsewhere", with the link to the latest draft); the newer draft is untouched', control:'Continue Draft, Save Draft', checks:[
      ['The typed text is there, with the warning that the saved draft is newer', behind.kept === 'behind' && behind.text === TEXT + ' My addition.'],
      ['The first Save Draft is refused as "changed elsewhere", and the newer draft is untouched', refusedOnce.code === 'draft_changed' && refusedOnce.outside === TEXT + ' Newer text from outside.']]});
    await sw.click('[data-action="save"]'); await sw.waitFor("document.querySelector('[data-feedback] .notice.ok')"); data = await snapshot4(); const savedOver = data.drafts.find(r => r.draft_id === base.id).text === TEXT + ' My addition.';
    await sw.type('[data-field="text"]', TEXT + ' Typed again.'); await sw2('comments.draft', {docket_id:SOON, id:base.id, text:TEXT + ' Outside once more.', submitter:{kind:'anonymous', name:null, organization:null}});
    await sw.click('[data-action="save"]'); await sw.waitFor("document.querySelector('[data-feedback] [role=alert]')"); await sw.click('Show the latest saved draft (replaces the text here)'); await sw.ready();
    const latestShown = {text:await sw.eval("document.querySelector('[data-field=\"text\"]').value"), kept:await sw.has('[data-kept]')};
    // (b) Review, Edit, type, Back: the review page warns, and Submit sends nothing until the text is saved or dropped.
    await typeOn(OTHER); await sw.click('[data-action="review"]'); await sw.ready(); await sw.waitFor("document.querySelector('[data-review]')");
    await sw.click('Edit Comment'); await sw.ready(); await sw.type('[data-field="text"]', TEXT + ' An addition after review.'); await sw.back();
    const warned = await sw.has('[data-unsaved]'); await sw.click('#acknowledged'); await sw.click('[data-action="submit"]'); await sleep(300); data = await snapshot4();
    await step(sw, {id:'61-review-warns-of-unsaved-text', workflow:'comments', state:'error', description:'Review page reached by Back after more text was typed into the form: it says the form holds text that is not in this draft, and Submit sends nothing until that text is saved from the form or discarded; the second Save Draft before this had saved the typed text over the newer draft, and "Show the latest saved draft" had shown the latest draft with no kept text over it', control:'Back, Submit Comment', checks:[
      ['Save Draft pressed again had saved the typed text over the newer draft, as the warning said', savedOver],
      ['"Show the latest saved draft" showed the latest saved draft, with no kept text coming back over it', latestShown.text === TEXT + ' Outside once more.' && !latestShown.kept],
      ['The review page warns about the unsaved text, and Submit sends nothing', warned && !data.comments.some(c => c.docket_id === OTHER) && (await sw.url()).includes('/review')]]});
    await sw.click('Back to the form to save it'); await sw.ready(); await sw.click('[data-action="review"]'); await sw.ready(); await sw.waitFor("document.querySelector('[data-review]')");
    const reviewedAgain = {warned:await sw.has('[data-unsaved]'), text:(await sw.text('[data-review]')).trim()};
    // (c) Filter counts under a filter of another group; (d) the filters folded on a narrow screen.
    await sw.goto(host4.url + '/search?status=closed'); const agencyBoxes = await sw.eval("[...document.querySelectorAll('.facet input[id^=facet-agency-]')].map(i=>({id:i.id,count:Number((i.parentNode.querySelector('.n')?.textContent||'').replace(/[^\\d]/g,''))}))");
    const wrongCounts = [];
    for (const b of agencyBoxes.slice(0, 8)) {await sw.goto(host4.url + '/search?status=closed'); await sw.click('#' + b.id); await sw.ready(); const total = Number((await sw.text('p.results-summary span')).match(/of ([\d,]+)/)?.[1]?.replace(/,/g, '') || 0); if (total !== b.count) wrongCounts.push({box:b.id, shown:b.count, listed:total});}
    await sw.goto(host4.url + '/search?agency=FDA'); const openCountFDA = Number(await sw.eval("document.querySelector('#facet-status-open').parentNode.querySelector('.n').textContent.replace(/[^\\d]/g,'')")); await sw.click('#facet-status-open'); await sw.ready(); const openListedFDA = Number((await sw.text('p.results-summary span')).match(/of ([\d,]+)/)?.[1]?.replace(/,/g, '') || 0);
    await sw.goto(host4.url + '/search?status=closed'); await sw.eval("document.querySelector('#facet-agency-aphis').scrollIntoView({block:'center'})"); await sleep(150);
    await step(sw, {id:'62-counts-under-another-filter', workflow:'dockets', state:'intermediate', description:'Docket search with "Closed" ticked: each agency box now counts the closed dockets of that agency, so the number is what ticking it lists (on the reviewed build the Animal and Plant Health Inspection Service showed 1 and listed none); with FDA ticked, "Open for comment" counts FDA\'s open dockets', control:'filter boxes', checks:[
      ['Each of the first ' + Math.min(agencyBoxes.length, 8) + ' agency boxes under "Closed" lists the number it shows', wrongCounts.length === 0],
      ['Under FDA, "Open for comment (' + openCountFDA + ')" lists ' + openListedFDA, openCountFDA === openListedFDA],
      ['The review page after the addition was saved shows it and warns no more', !reviewedAgain.warned && reviewedAgain.text === TEXT + ' An addition after review.']]});
    await sw.viewport(390, 844); await sw.goto(host4.url + '/'); await sw.type('.hero-search input', 'food'); await sw.click('.hero-search .btn-search'); await sw.ready();
    const narrow = {folded:await sw.eval("getComputedStyle(document.querySelector('.refine')).display === 'none'"), button:await sw.eval("getComputedStyle(document.querySelector('.refine-toggle')).display !== 'none'"), firstTop:Math.round((await sw.rect('.result')).top), results:await sw.count('.result')};
    await sw.click('.refine-toggle'); await sleep(100); await sw.click('#facet-status-open'); await sw.ready();
    const narrowTicked = {open:await sw.eval("getComputedStyle(document.querySelector('.refine')).display !== 'none'"), resultsTop:Math.round((await sw.rect('[data-results]')).top), firstTop:Math.round((await sw.rect('.result')).top)};
    await step(sw, {id:'63-phone-filters-folded', workflow:'phone', state:'intermediate', description:'Docket search at 390 px after a search for "food" from Home and "Open for comment" ticked from the opened Filters panel: the panel stays open and the page stands at the results (' + narrowTicked.resultsTop + ' px from the top), the first result ' + narrowTicked.firstTop + ' px down; before the panel was opened the filters were folded behind the Filters button and the first result was ' + narrow.firstTop + ' px down', control:'Filters button, filter box', checks:[
      ['After the search the filters are folded behind a Filters button and the first result is in view', narrow.folded && narrow.button && narrow.results > 0 && narrow.firstTop < 844],
      ['A filter ticked from the open panel keeps it open and brings the results into view', narrowTicked.open && narrowTicked.resultsTop >= -40 && narrowTicked.resultsTop <= 120 && narrowTicked.firstTop < 844]]});
    await sw.viewport(1280, 900);

    // 10. The audit of 2026-12-30 (evidence/README.md section 16): an answer that is not a result is said as what it is, never as "not found".
    // (a) The Host fails (a 5xx status) while a page is opened.
    await sw.goto(host4.url + '/docket/' + SOON + '/document'); await sw.answerNextWith(500, {error:'boom'}); await sw.click('Docket Details'); await sw.ready(); await sw.stopDropping();
    const e500 = {code:await sw.eval("document.querySelector('[data-error]')?.dataset.error"), h1:await sw.text('main h1'), again:await sw.has('[data-reload]')};
    await step(sw, {id:'64-portal-error-page', workflow:'dockets', state:'error', description:'Docket page whose request the portal answered with a server error (status 500): the page says the portal answered with an error, that nothing was changed, and offers "Try again" and the homepage; it is not the "not found" page', checks:[
      ['The page names a portal error, not a missing docket', e500.code === 'http' && /answered with an error/.test(e500.h1)],
      ['It offers "Try again"', e500.again]]});
    // (b) The session is gone (status 401) while a page is opened.
    await sw.goto(host4.url + '/docket/' + SOON + '/document'); await sw.answerNextWith(401, {error:'Open the access link printed by the Host'}); await sw.click('Docket Details'); await sw.ready(); await sw.stopDropping();
    const e401 = {code:await sw.eval("document.querySelector('[data-error]')?.dataset.error"), h1:await sw.text('main h1'), lead:await sw.text('.error-body')};
    await step(sw, {id:'65-session-ended-page', workflow:'dockets', state:'error', description:'Docket page opened after the session ended (the portal answered 401): the page says the session has ended and points to the access link the Web Host printed; it is not the "not found" page', checks:[
      ['The page names the ended session', e401.code === 'session' && /session has ended/.test(e401.h1)],
      ['It points to the access link', /access link/.test(e401.lead)]]});
    // (c) The Host fails while a draft is saved: refused in plain words, the outcome called unknown, the text kept, and the next save a plain save.
    await sw.goto(host4.url + '/commenton/' + SOON); await sw.type('[data-field="text"]', TEXT + ' Through a server error.'); await sw.eval("document.querySelector('[data-feedback]').replaceChildren()");
    await sw.answerNextWith(500, {error:'boom'}, {tool:T + 'comments.draft'}); await sw.click('[data-action="save"]'); await sw.waitFor("document.querySelector('[data-feedback] [role=alert]')"); await sw.stopDropping();   // the Host fails before the portal sees the save
    const s500 = {title:await sw.text('[data-feedback] h3'), text:await sw.text('[data-feedback] p'), kept:await sw.eval("document.querySelector('[data-field=\"text\"]').value")};
    await step(sw, {id:'66-save-refused-by-portal-error', workflow:'comments', state:'error', description:'Save Draft answered by the portal with a server error: "Not saved", the portal answered with an error so it is not known whether the save went through, the text is still in the form, and Save Draft again is the way on', checks:[
      ['Refused in plain words, with the outcome called unknown', /^Not saved/.test(s500.title) && /answered with an error/.test(s500.text) && /not known whether/.test(s500.text)],
      ['The typed text is kept', s500.kept === TEXT + ' Through a server error.']]});
    await sw.eval("document.querySelector('[data-feedback]').replaceChildren()"); await sw.click('[data-action="save"]'); await sw.waitFor("document.querySelector('[data-feedback] .notice')"); data = await snapshot4();
    const s500then = {title:await sw.text('[data-feedback] h3'), saved:data.drafts.some(r => r.docket_id === SOON && r.text === TEXT + ' Through a server error.')};
    if (!(/saved/i.test(s500then.title) && s500then.saved)) throw new Error('the save after a server error did not go through as a plain save: ' + JSON.stringify(s500then));

    // 7. The two further fixtures, loaded the way the README describes: env.load_seed with the arguments scripts/bundle.cjs writes.
    const profilePages = [];
    for (const [n, name] of [['49', 'marcus'], ['50', 'priya']]) {
      const profile = require('../scripts/profiles/' + name + '.cjs'), args = lib.loadSeedArguments(profile);
      const h = await start({app:APP, registry, run:'capture-sandbox-' + name, stateDir, profile:'sandbox'}); hosts.push(h);
      const inf = new Client(APP, 'infra', h.run, stateDir, 'capture-inspector-' + name, {registry}); clients.push(inf); await inf.initialize();
      const loaded = await inf.call('env.load_seed', {expected_version:(await inf.call('env.snapshot')).version, request_id:'seed-' + name, ...args});
      const failed = (loaded.quality?.checks || []).filter(x => x.status === 'fail').map(x => x.name);
      const snap = (await inf.call('env.snapshot')).snapshot;
      const pg = await browser.page(); profilePages.push(pg); await pg.goto(h.accessUrl);
      await pg.goto(h.url + '/comments'); const mineShown = (await ids(pg, 'comment')).split(',').sort().join();
      await pg.goto(h.url + '/search'); const summary = (await pg.text('.results-summary')).trim(), firstPage = (await ids(pg, 'docket')).split(',');
      await pg.goto(h.url + '/');
      await step(pg, {id:n + '-fixture-' + name, workflow:'dockets', state:'start', description:'The ' + name + ' fixture (' + profile.member.name + ') after env.load_seed with its own seed, binding, clock, dataset file, catalog and document files: Home shows that member\'s dockets at that fixture\'s clock', control:'env.load_seed with the arguments of scripts/bundle.cjs ' + name, checks:[
        ['env.load_seed answers ready and every bundle check passes (dataset ' + args.bundle.dataset.dataset_id + ')', loaded.status === 'ready' && failed.length === 0 && args.bundle.dataset.dataset_id === 'civicdesk-' + name],
        ['The run holds that member\'s account at the fixture\'s clock', snap.data.account_id === profile.account_id && Date.parse(snap.virtual_now) === Date.parse(profile.clock)],
        ['The search page counts the fixture\'s ' + args.data.dockets.length + ' dockets, all of them the fixture\'s', summary.includes(String(args.data.dockets.length)) && firstPage.length > 0 && firstPage.every(id => args.data.dockets.some(d => d.docket_id === id))],
        ['My Comments lists the member\'s ' + args.data.comments.length + ' comments', mineShown === args.data.comments.map(c => c.comment_id).sort().join()]]});
    }

    const report = {schema:'pale.gui-sequences.v1', app_id:APP, captured_at:new Date().toISOString(), node:process.version, browser:await browser.version(), viewport:{width:1280, height:900},
      hosts:hosts.map(h => ({run:h.run, profile:'sandbox', url:h.url})), passed:steps.every(s => s.checks.every(c => c.passed)), steps,
      interaction:{routes:routeResults, history:{back:backOk, forward:forwardOk}, controls:{sort:sortOk, pager:pagerOk}, links:linkResults, console_errors:[...page.log.errors, ...tabB.log.errors, ...org.log.errors, ...rv.log.errors, ...sw.log.errors.filter(e => !/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_ABORTED/.test(e.text)),   // steps 52 and 53 cut the connection on purpose
         ...profilePages.flatMap(p => p.log.errors)], failed_requests:gui},
      phone:{viewport:{width:390, height:844}, routes:phoneResults}};
    fs.writeFileSync(path.join(__dirname, 'gui-sequences.json'), JSON.stringify(report, null, 2) + '\n');
    console.log((report.passed ? 'PASS: ' : 'FAIL: ') + steps.length + ' screenshots, ' + steps.reduce((s, x) => s + x.checks.length, 0) + ' checks → ' + path.relative(root, outDir));
    if (page.log.errors.length) console.log('console errors: ' + JSON.stringify(page.log.errors).slice(0, 600));
    if (gui.length) console.log('failed requests: ' + JSON.stringify(gui).slice(0, 600));
    if (!report.passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    for (const c of clients) await c.close().catch(() => {});
    for (const h of hosts) await h.close().catch(() => {});
    try {fs.rmSync(stateDir, {recursive:true, force:true}); fs.rmSync(downloads, {recursive:true, force:true});} catch {}
  }
}
run().catch(e => {console.error(e); process.exitCode = 1;});
