'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { runtimeDigest, hostRevision } = require('./digest.cjs');
const { WORKFLOWS, NONE, STEP_WORDS } = require('./comparison.cjs');
const { FIELDS } = require('./options.cjs');

const appDir = path.resolve(__dirname, '..', '..');
const root = path.resolve(appDir, '..', '..');
const EV = path.join(appDir, 'evidence');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const CONTRACT = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/6933c430942c64f94874083815829e4a4b20920a/docs/submission-evidence.md';
const GUI_REQUEST = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/64';
const PROPOSAL_REV = 'c0f566a3c5be418cd0c971d58e4144cb8085d25a';
const PROPOSAL = 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/' + PROPOSAL_REV + '/proposals/environment/larkfield-health.md';
const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const n = x => x.toLocaleString('en-US');
const vstr = v => v.epoch + '.' + v.revision;
const slug = t => t.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');

function main() {
  const run = read(path.join(EV, 'gui/run.json')), run390 = read(path.join(EV, 'gui-390/run.json'));
  const seqs = read(path.join(EV, 'gui/sequences.json')).sequences, seqs390 = read(path.join(EV, 'gui-390/sequences.json')).sequences;
  const states = read(path.join(EV, 'states/states.json'));
  const store = read(path.join(EV, 'store-images/references.json'));
  const mail = read(path.join(EV, 'mail/demo.json'));
  const ds = read(path.join(EV, 'dataset/dataset.json'));
  const refs = read(path.join(EV, 'reference/references.json'));
  const cov = read(path.join(appDir, 'dataset/COVERAGE.json'));
  const app = read(path.join(appDir, 'app.json'));
  const digest = runtimeDigest(appDir), host = hostRevision(root);
  assert.equal(run.width, 1280); assert.equal(run390.width, 390);
  assert.equal(run.app_load_digest.sha256, digest.sha256, 'gui/ was captured from another App load digest');
  assert.equal(run390.app_load_digest.sha256, digest.sha256, 'gui-390/ was captured from another App load digest');
  assert.equal(states.app_load_digest, digest.sha256, 'states/ was captured from another App load digest');
  assert.equal(mail.larkfield_load_digest, digest.sha256, 'mail/ was captured from another App load digest');
  assert.equal(ds.app_load_digest, digest.sha256, 'dataset/ was captured from another App load digest');
  assert.deepEqual(seqs.map(s => s.id + ':' + s.steps.map(x => x.title).join('|')), seqs390.map(s => s.id + ':' + s.steps.map(x => x.title).join('|')), 'The sequences differ between the two widths');

  const step = id => { const [a, b] = id.split('.'); const s = seqs.find(x => x.id.startsWith(a + '-')); const st = s && s.steps.find(x => x.step === Number(b)); assert.ok(st, 'No step ' + id); const s2 = seqs390.find(x => x.id === s.id); return { s, st, st390: s2.steps.find(x => x.step === Number(b)) }; };
  const state = id => { const r = states.records.find(x => x.id === id); assert.ok(r, 'No state ' + id); return r; };
  const byId = id => seqs.find(s => s.id.replace(/^\d+-/, '') === id);
  const stepLink = (s, st, dir = 'gui') => '[' + s.id.slice(0, 2) + '.' + st.step + ' ' + cell(st.title) + '](' + dir + '/' + st.screenshot + ')';
  const stepLinks = s => s.steps.map(st => '[' + st.step + ' ' + cell(st.title) + '](gui/' + st.screenshot + ')' + (st.frames ? ' (frames inside it, in order: ' + st.frames.map(f => '[' + f.frame + '](gui/' + f.screenshot + ')').join(', ') + ', then the end)' : '')).join(' → ');
  const framed = (id, st, dir) => (st.frames ? st.frames.map(f => '[' + id + ' frame ' + f.frame + '](' + dir + '/' + f.screenshot + ')').join(' → ') + ' → [' + id + ' end](' : '[' + id + '](') + dir + '/' + st.screenshot + ')';
  const checksOf = list => list.reduce((a, s) => a + s.steps.reduce((b, st) => b + st.acceptance_checks.length, 0), 0);
  const helpOf = codes => (codes || []).map(c => { const e = refs.references.find(x => x.file.startsWith(c + '-')); assert.ok(e, 'No help page ' + c); return '[' + c + '](reference/' + e.file + ')'; }).join(' ');
  const storeIn = w => [...new Set(w.rows.filter(r => r.matches).map(r => r.ref || '').join(' ').match(/store-images\/[a-z0-9-]+\.png/g) || [])];

  const L = [];
  L.push('# Larkfield delivery evidence', '',
    'Delivery evidence index for Larkfield Health Plan ' + app.version + ' in the format of the submission evidence contract, [`docs/submission-evidence.md` at `6933c43`](' + CONTRACT + '). It is delivery work added to the approved scope of the environment proposal ([`proposals/environment/larkfield-health.md` at `' + PROPOSAL_REV.slice(0, 7) + '`](' + PROPOSAL + '), PR #64); the scope itself is unchanged. The approved proposal planned no GUI; the business GUI on the shared Web Host is an addition made at the platform reviewer\'s request on this proposal\'s own PR ([comment of November 24, 2026 on PR #64](' + GUI_REQUEST + '): “Environments now need a GUI/Website. The App owns the pages and they are served through the shared Web Host”), and its business behaviour is the approved one. Every page screenshot, sequence and receipt below was produced by the scripts in [tools/](tools/) from a fresh run, and this index is written by `tools/index.cjs` from their output; nothing is edited by hand. Reference product: the UnitedHealthcare member app, compared with ' + store.images.length + ' covered images from the publisher\'s own public store listings ([store-images/](store-images/)); the help pages ([reference/](reference/)) are public pages and documents of the reference product, read as text. The approved proposal names the reference product\'s member web portal; the pages follow its member app instead, because the portal opens only for a member enrolled in one of its plans and the publisher\'s store images show the app. The maintainer agreed on December 8, 2026 to three items: this change of reference, N/A for every layout pair ([layout/README.md](layout/README.md)) and labelled synthetic history in place of a November 2026 real-source anchor ([`dataset/COVERAGE.md`](../dataset/COVERAGE.md)).', '',
    'The pages are reviewed against the repository\'s GUI standard, [`docs/gui-standard.md`](../../../docs/gui-standard.md): section 1 (the same layout, pages, pictures and data as the original) in the comparison tables below and in [dataset/](dataset/README.md), where the main page of each workflow is filled from the delivery dataset; section 2 (collected material kept local): the App loads no collected data or pictures, its icons and card drawing are its own, and the only material taken from the reference product is the covered store images and help-page screenshots kept here as review evidence; section 3 (layout evaluation) in [layout/README.md](layout/README.md); section 4 (every control works, routes, reload, Back and Forward) in the workflow sequences and the browser acceptance (`tests/web.browser.cjs`, `tests/web/pages.cjs`).', '',
    '## Scope and versions', '', '| Item | Value |', '| --- | --- |',
    '| App | `apps/larkfield-health` ' + app.version + ', Core API ' + run.core_api_version + '. **App load digest** `' + digest.sha256 + '`: SHA-256 over each file\'s package-relative path, a NUL byte and its bytes, the paths sorted as whole strings with JavaScript\'s localeCompare, over the ' + digest.files + ' files Core and the Host load: ' + digest.includes.map(x => '`' + x + '`').join(', ') + '. It leaves out ' + digest.excludes.map(x => '`' + x.name + '` (' + x.why + ')').join(', ') + ', so it does not change when this evidence is regenerated; `node apps/larkfield-health/evidence/tools/digest.cjs` recomputes it, and every capture below records the digest it was made from. The verifier\'s digest of the whole package cannot be written inside the package it covers; it is recorded in [`docs/validation/larkfield-health-v1.0.0.json`](../../../docs/validation/larkfield-health-v1.0.0.json) |',
    '| Host | public runtime ' + host.runtime_version + ' in this repository, runtime tree digest `' + host.runtime_tree_sha256 + '` (same algorithm over `runtime/`); business GUI on the shared Web Host `runtime/web/server.cjs` with `apps.registry.json`, with Larkfield\'s own page, stylesheet and icon (`gui/index.html`, `gui/style.css`, `gui/icon.svg`); SHA-256 of the Host, client, stylesheet, Router and registry files in [gui/run.json](gui/run.json) |',
    '| Browser | ' + run.browser + ' through the repository\'s pinned Playwright ' + run.playwright + '; the GUI sequences run twice, at 1280 × 900 ([gui/](gui/README.md)) and at 390 × 844 ([gui-390/](gui-390/README.md)); the page states ([states/](states/README.md)) are opened and pictured at 1280 × 900, then opened again and pictured at 390 × 844; locale ' + run.browser_locale + ' (' + FIELDS + '); software rasterization on one thread; browser time zone ' + run.browser_timezone + ' while the account\'s is America/New_York; the Mail captures ([mail/README.md](mail/README.md)) run in ' + mail.gui.browser_timezone + ' at ' + mail.gui.viewport.replace('x', ' × ') + '; the help pages were taken with locale ' + refs.locale + ' in America/New_York |',
    '| Runs and account | runs ' + run.runs.map(r => '`' + r + '`').join(' and ') + ' (GUI sequences, at each width), `' + states.run + '` (page states), `' + mail.gui.run + '` and `' + mail.refusal.run + '` (Mail), profile `sandbox`, synthetic account `' + run.account.app_account + '` held by the synthetic person `' + run.account.owner_person + '` (Jordan Hale), seed `' + run.account.seed_id + '`, starting Wednesday 18 November 2026, 12:00 in New York |',
    '| Dependency | Mail ' + mail.participants.mail.version + ' (`examples/apps/mail`), optional receiver of Larkfield\'s notices through the Messaging Router; package SHA-256 `' + mail.participants.mail.package_sha256 + '` |',
    '| Node | ' + run.node + ' for the captures; the validation report lists the Node versions of the package\'s tests |',
    '| Captured | GUI ' + run.captured_on + ' (1280 px) and ' + run390.captured_on + ' (390 px), page states ' + states.captured_on + ', Mail ' + mail.captured_on + '; store images ' + [...new Set(store.images.map(i => i.captured_at.slice(0, 10)))].join(', ') + '; help pages ' + [...new Set(refs.references.map(e => e.captured_at.slice(0, 10)))].join(', ') + ' |', '');

  const rows = [
    { workflow: 'Family access and grants', group: 'Family access and grants', scope: 'Approved workflow W1', seqs: ['w1-grants', 'w5-visibility'], tests: 'T15–T17 (business tests); MCP checks', dependency: 'Notices go only to people who may see the member; checked in the Mail integration run' },
    { workflow: 'Claims and the plan\'s questions', group: 'Claims and the plan’s questions', scope: 'Approved workflows W2 and W4 (explanation-of-benefits versions)', seqs: ['claims-lines', 'eob-versions', 'w2-claims-info', 'w9-two-questions'], partial: [{ seq: 'w0-page', titles: ['Open the page', 'What a first-time user needs explained'] }], tests: 'T01–T05, T09, T17, T21 (business tests); MCP checks', dependency: 'Explanation-of-benefits, information-request and claim-denied notices delivered to Mail' },
    { workflow: 'Other coverage', group: 'Other coverage', scope: 'Approved workflow W2', seqs: ['w7-coverage'], tests: 'T03, T04, T17 (business tests); MCP checks', dependency: 'Information-requested notices delivered to Mail' },
    { workflow: 'Prior authorizations and expedite', group: 'Prior authorizations and expedite', scope: 'Approved workflow W3', seqs: ['w3-pa'], tests: 'T05–T08 (business tests); MCP checks', dependency: 'PA-decision and decision-overdue notices delivered to Mail' },
    { workflow: 'Appeals with statement and withdraw', group: 'Appeals with statement and withdraw', scope: 'Approved workflow W4', seqs: ['w4-appeals'], tests: 'T09–T14, T17 (business tests); MCP checks', dependency: 'Appeal-received, appeal-information, appeal-decision and window-closing notices delivered to Mail' },
    { workflow: 'Plan & costs', group: 'Plan & costs', scope: 'Approved workflow W2 (accumulators)', seqs: ['plan-accumulators'], tests: 'T02, T21 (business tests); MCP checks', dependency: 'None' },
    { workflow: 'Home, member cards and Menu', group: 'Home, member cards and Menu', scope: 'The pages that lead to the workflows', seqs: [], tests: 'browser checks of the pages run (`tests/web/pages.cjs`: home-layout, card-fields, menu-links, search-home, count-match, amounts-source, family-access)', dependency: 'None' }
  ];
  L.push('## Delivery evidence index', '',
    'Business tests are `tests/business.test.cjs` (App-only); `npm test` runs them with the fixture checks (`tests/t31-fixture-checks.test.cjs`) and the delivery dataset tests (`tests/t32-dataset.test.cjs`); MCP is `tests/mcp.integration.cjs` (`npm run mcp`); Mail is `tests/mail.integration.cjs` (`npm run mail`); the browser acceptance is `tests/web.browser.cjs`, run at 1280 px and with `--width 390`, whose third run (`tests/web/pages.cjs`) checks the pages themselves. GUI sequences: [gui/README.md](gui/README.md) (1280 px) and [gui-390/README.md](gui-390/README.md) (390 px), with the expected and observed state, the MCP calls of each step with their arguments and results (all writes, previews, Agent, Infra and forced calls and every refused or failed read; reads answered with status `ok` are owned but not listed, and replies the test supplied are labelled), the version, the virtual time and the checks of `tests/web.browser.cjs` each step passed. Page states that no sequence stops at (Home, the lists and record pages in each status, empty and refused pages): [states/README.md](states/README.md). References: [store-images/](store-images/) with [store-images/references.json](store-images/references.json) (listing URL, publisher, update date, saving time, original and copy SHA-256, and every covered field), and the help pages in [reference/](reference/) with [reference/references.json](reference/references.json). Each workflow has one comparison table below ([References and pages, by workflow](#references-and-pages-by-workflow)), with every step and state, its reference or the reason why there is none, the page at both widths, what matches and what still differs. The verdict column separates the implementation from the reference comparison. Layout measurement is N/A for every pair ([layout/README.md](layout/README.md)).', '',
    '| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of rows) {
    const w = WORKFLOWS.find(x => x.name === r.group);
    const list = r.seqs.map(byId);
    assert.ok(list.every(Boolean), 'A sequence named in the index is missing: ' + r.seqs.join(', '));
    const parts = (r.partial || []).map(x => { const q = byId(x.seq); const st = x.titles.map(t => q.steps.find(y => y.title === t)); assert.ok(st.every(Boolean)); return { ...q, steps: st }; });
    const stepsHere = list.concat(parts).reduce((a, s) => a + s.steps.length, 0);
    const shotStates = [...new Set(w.rows.flatMap(x => x.shots || []))];
    const imgs = storeIn(w);
    const refCell = (imgs.length ? 'Store images: ' + imgs.map(f => '[' + store.images.find(i => 'store-images/' + i.file === f).store.replace(/ \(US\)$/, '') + ' ' + store.images.find(i => 'store-images/' + i.file === f).screenshot_number + '](' + f + ')').join(' ') + ' (phone and tablet screens, covered)' : 'Store images: none shows this workflow') + (w.help ? '; help pages (text only): ' + helpOf(w.help) : '') + '; [comparison table](#' + slug(w.name) + ')';
    const seqCell = list.map(s => '**' + s.title + '**' + (s.evidence_only ? ' (evidence script only)' : '') + ': ' + stepLinks(s)).concat(parts.map(s => '**' + s.title + '** (some steps): ' + stepLinks(s))).concat(shotStates.length ? ['Page states: ' + shotStates.map(id => '[' + id + '](states/' + state(id).screenshots[1280] + ')').join(', ')] : []).join('<br>') + '<br>The same steps at 390 px in [gui-390/](gui-390/README.md); the states at 390 px in [states/](states/README.md)';
    const refVerdict = imgs.length ? 'Reference: the store images show phone and tablet screens of the listing, compared row by row; no image shows a page at 1280 px.' : 'Reference: no store image shows this workflow.';
    L.push('| ' + r.workflow + ' | ' + r.scope + '; GUI added at the platform reviewer\'s request | ' + refCell + ' | ' + seqCell + ' | ' + r.tests + (list.length + parts.length ? '; browser checks in these sequences: ' + checksOf(list.concat(parts)) + ' at each width' : '') + '; page-state checks: ' + shotStates.length + ' | ' + r.dependency + ' | N/A (no Task history) | Implementation passed (' + (stepsHere ? stepsHere + (stepsHere === 1 ? ' step' : ' steps') + ' at 1280 and 390 px, ' : '') + shotStates.length + ' page states at both widths). ' + refVerdict + ' Layout measurement: N/A ([layout/README.md](layout/README.md)) |');
  }
  const reloads = [], independent = [], infra = [];
  for (const s of seqs) for (const st of s.steps) {
    const link = stepLink(s, st);
    if (/reload/i.test(st.action + st.title)) reloads.push(link);
    if (st.mcp_calls.some(c => /Host/.test(c.client) && c.kind === 'write' && c.result && c.result.status === 'committed')) independent.push(link);
    if (st.mcp_calls.some(c => c.kind === 'event' || c.kind === 'clock')) infra.push(link);
  }
  const platform = byId('w8-platform'), restricted = byId('restricted'), resets = byId('w6-resets'), page = byId('w0-page');
  L.push('| Shared state, reload and independent updates | Required (GUI) | N/A | Each step reads the persisted state and version through a separate Infra MCP client ([gui/sequences.json](gui/sequences.json)). Reloads: ' + (reloads.join(', ') || 'none') + '. Committed writes made outside the page between page reads (sent by the test through the Web Host\'s own business client, the page\'s MCP session called in-process, standing in for a change made elsewhere; not a second session): ' + (independent.join(', ') || 'none') + '. Infra events, confirmations and clock moves followed by Refresh: ' + infra.length + ' steps, for example ' + infra.slice(0, 4).join(', ') + '. **' + resets.title + '**: ' + stepLinks(resets) + ' | MCP checks; browser checks | None | N/A | Passed at 1280 and 390 px |');
  L.push('| Business-only access, addresses and layout | Required (GUI) | N/A | **' + page.title + '**: ' + stepLinks(page) + '<br>**' + platform.title + '**: ' + stepLinks(platform) + '<br>**' + restricted.title + '** (second fresh run): ' + stepLinks(restricted) + '<br>Page states opened by their addresses: every state in [states/](states/README.md), among them ' + ['route-missing', 'claims-not-allowed', 'plan-not-allowed', 'family-blocked'].map(id => '[' + id + '](states/' + state(id).screenshots[1280] + ')').join(', ') + ' | browser checks: ' + checksOf([page, platform, restricted]) + ' in these sequences at each width (403 for management and dropped tools from the page session, policies without `appeals.add_statement`, `claims.info.confirm` and `plan.get`, every page at 390 px), and the pages run\'s routes, route-hidden, clean-load, access-link and narrow-text checks | None | N/A | Passed at 1280 and 390 px |');
  const g = mail.gui, f = mail.refusal;
  const kinds = [...new Set(g.stages.local_commit.notices.map(x => x.kind))].sort();
  const HELD = { no_mail_account: 'for a recipient without a Mail account (Riley, a minor)', access_changed: 'whose recipient lost access to the member before the sender ran' };
  const by = {}; for (const h of g.stages.receiver_commit.held) (by[h.reason] = by[h.reason] || []).push(h);
  const held = Object.entries(by).map(([reason, list]) => list.length + ' ' + (list.length === 1 ? 'entry' : 'entries') + ' ' + (HELD[reason] || 'held') + ', held in Larkfield\'s log as `' + reason + '` (' + [...new Set(list.map(h => h.recipient_id))].join(', ') + ')').join(' and ');
  L.push('| Optional Mail notifications | Delivered optional connection; Larkfield ' + app.version + ' → Mail ' + mail.participants.mail.version + ' through the Messaging Router (runtime ' + mail.participants.runtime.version + '), one Router session per recipient Mail account | N/A (Mail is a PALE App) | ' + g.steps.map(s => '[' + s.step + ' ' + cell(s.app) + '](mail/' + s.screenshot + ')').join(' → ') + ' | `tests/mail.integration.cjs` (' + mail.integration.checks.length + ' checks) | [mail/README.md](mail/README.md): all ' + kinds.length + ' notice kinds (' + kinds.map(k => k.replace('notice.', '')).join(', ') + ') as ' + g.stages.receiver_commit.receipts.length + ' deliveries with request IDs, Router receipts, Mail record IDs, Mail\'s own event receipts and the text read back; ' + held + '; duplicate retry; a refusal before dispatch (`' + f.refused.map(x => x.code).join(', ') + '`) with both Apps\' state compared before and after; local commit, receiver commit and business confirmation (not claimed) kept apart | N/A | Passed; business confirmation not claimed |');
  const load = cov.loading && cov.loading.instants ? cov.loading.instants : [];
  const stated = (cov.gaps || []).filter(x => x.status && /stated gap/.test(x.status));
  L.push('| Environment dataset coverage | Required: delivery dataset `' + cov.dataset_id + '`, window ' + cov.window.from + ' to ' + cov.window.to + ' inclusive, counted in ' + cov.time_zone + ' | N/A | ' + (load.length ? 'Loading and query: as-of selections at ' + load.length + ' instants loaded through real Core over MCP (' + load.map(i => i.as_of).join(', ') + ')' : 'See the coverage report') + ' | `tests/t32-dataset.test.cjs` (in `npm test`); from `apps/larkfield-health`: `node dataset/generate.cjs --check`, `node dataset/coverage.cjs --check --runtime ../../runtime` | Sources `dataset/base.json`, `dataset/replay.json`, `dataset/full.json`; provenance in `contribution/dataset.json`; hashes in [COVERAGE.md](../dataset/COVERAGE.md) | [dataset/COVERAGE.md](../dataset/COVERAGE.md): ' + n(cov.totals.counted) + ' dated entries on **' + cov.distinct_dates.coverage + '** distinct dates | ' + (stated.length ? 'Passed except ' + stated.map(x => x.kind === 'real_data_anchor' ? 'the real-data anchor (N/A, ' + x.status.replace(/^stated gap, /, '') + ')' : x.kind === 'mail_history' ? 'Mail history for the notices (not included, Mail being optional; ' + x.status + ')' : x.kind === 'unused_authorizations' ? 'authorizations approved and never used (' + (x.pa_ids || []).join(', ') + '; ' + x.status + ')' : x.kind.replace(/_/g, ' ') + ' (' + x.status + ')').reduce((a, t, i, l) => a + (i === 0 ? '' : i === l.length - 1 ? ' and ' : ', ') + t, '') : 'Passed') + ' |');
  const tools = read(path.join(appDir, 'tools.json')).map(x => x.name);
  const textStep = seqs.flatMap(s => s.steps.filter(st => st.acceptance_checks.some(c => /shown as text, never run/.test(c))).map(st => ({ s, st })));
  assert.ok(textStep.length, 'No step checks that untrusted text is shown as text');
  L.push('| Files and content | Where supported (GUI checklist) | N/A | Files: **N/A**, Larkfield stores and serves no files: none of its ' + tools.length + ' tools takes or returns file bytes, and the approved proposal has no uploads, downloads or attachments. Untrusted text: ' + textStep.map(x => stepLink(x.s, x.st)).join(', ') + ', where an expedite reason holding an HTML image tag with an `onerror` handler is committed and, after Refresh, shown as text and never run | browser check “' + textStep[0].st.acceptance_checks.find(c => /shown as text, never run/.test(c)) + '” | None | N/A | Files N/A (not in the approved scope); untrusted text passed |');
  L.push('| Task history depth | Not applicable to an Environment App | N/A | N/A | N/A | N/A | N/A | N/A: Tasks report their own selected history |', '');

  L.push('## References', '', '### Store images (phone and tablet screens)', '',
    store.what + ' ' + store.changes + ' Covered: ' + store.covered.charAt(0).toLowerCase() + store.covered.slice(1) + ' Left visible: ' + store.left_visible.charAt(0).toLowerCase() + store.left_visible.slice(1) + ' ' + store.limits + ' The App copies no branding, text or images from them.', '',
    '| Image | Store and listing | Saved (UTC) | Version or update | What it shows | Covered boxes |', '| --- | --- | --- | --- | --- | ---: |');
  for (const i of store.images) L.push('| [' + i.store.replace(/ \(US\)$/, '') + ' ' + i.screenshot_number + '](store-images/' + i.file + ') | ' + i.store + ', [listing](' + i.listing_url + '), screenshot ' + i.screenshot_number + ' | ' + i.captured_at + ' | ' + cell(i.version_or_update_date) + ' | ' + cell(i.shows) + ' | ' + i.covered.length + ' |');
  L.push('', '### Help pages (text only)', '',
    'Public pages and documents of the reference product, opened without signing in on ' + [...new Set(refs.references.map(e => e.captured_at.slice(0, 10)))].join(', ') + ': member resource pages, health insurance articles, two consumer news articles, the start pages of its member forms and the member PDFs those pages link to. They describe the workflows in words; none shows a page of the member account, so they are not compared with the pages. PDF pages are rendered with ' + refs.pdf_renderer.library + ', whose two files are checked against pinned SHA-256 values before use. Placeholders on the sample statement are covered by grey boxes. References 04 and 05 are labelled “' + Object.keys(refs.labels)[0] + '”.', '',
    '| Help page | Source | Captured | Topic |', '| --- | --- | --- | --- |');
  for (const e of refs.references) L.push('| [' + e.file.slice(0, 2) + ' ' + cell(e.article_title) + '](reference/' + e.file + ') | [source](' + e.source_url + ')' + (e.label ? ' (' + e.label + ')' : '') + ' | ' + e.captured_at + ' | ' + cell(WORKFLOWS.find(w => (w.help || []).includes(e.file.slice(0, 2))).name) + ' |');

  let total = 0, withImage = 0;
  const tables = [];
  for (const w of WORKFLOWS) {
    tables.push('### ' + w.name, '');
    if (w.help) tables.push('Help pages about this topic (text only): ' + helpOf(w.help) + '.', '');
    tables.push('| Step or state | Reference | Page at 1280 px | Page at 390 px | What matches | What still differs, and why |', '| --- | --- | --- | --- | --- | --- |');
    for (const r of w.rows) {
      total += 1;
      const ref = r.ref || w.none;
      if (r.matches) withImage += 1;
      let name, p1280, p390;
      if (r.step) {
        const { s, st, st390 } = step(r.step);
        name = r.step + ' ' + st.title;
        const phone = st.viewport !== '1280x900';
        p1280 = framed(r.step, st, 'gui') + (phone ? ' (phone capture, taken at ' + st.viewport.replace('x', ' × ') + ')' : '');
        p390 = framed(r.step, st390, 'gui-390') + (phone ? ' (phone capture)' : '');
        void s;
      } else {
        name = r.row;
        p1280 = r.shots.map(id => '[' + id + '](states/' + state(id).screenshots[1280] + ')').join(' ');
        p390 = r.shots.map(id => '[' + id + '](states/' + state(id).screenshots[390] + ')').join(' ');
      }
      tables.push('| ' + cell(name) + ' | ' + cell(ref) + ' | ' + p1280 + ' | ' + p390 + ' | ' + cell(r.matches || NONE) + ' | ' + cell(r.differs || w.differs) + ' |');
    }
    tables.push('');
  }
  const statesUsed = new Set(WORKFLOWS.flatMap(w => w.rows.flatMap(r => r.shots || [])));
  assert.deepEqual(states.records.map(r => r.id).filter(id => !statesUsed.has(id)), [], 'A page state has no row in the comparison tables');
  const stepsUsed = new Set(WORKFLOWS.flatMap(w => w.rows.filter(r => r.step).map(r => r.step)));
  const allSteps = seqs.flatMap(s => s.steps.map(st => s.id.slice(0, 2) + '.' + st.step));
  assert.deepEqual(allSteps.filter(x => !stepsUsed.has(x)), [], 'A step has no row in the comparison tables');
  L.push('', '## References and pages, by workflow', '',
    'One table for each workflow: ' + total + ' rows in all, ' + withImage + ' of them compared with a store image. **The store images are phone and tablet screens; no image shows a signed-in web page or a desktop page,** so no reference can be compared with a page at 1280 px as a whole.', '',
    '- Each image is used only for what it really shows. Covered fields aren\'t evidence for anything, and “What matches” names only parts that can be seen in both the image and the linked pictures. App Store 1 and 2 are tilted and cut off.',
    '- “None” means that no image shows that step or state.',
    '- A row that starts with a number is a step of the recorded sequences: its pictures are the step\'s own screenshots at 1280 px ([gui/](gui/README.md)) and at 390 px ([gui-390/](gui-390/README.md)), with the element the step checks outlined in orange; a step that passes through states it then leaves also has frames taken inside it, linked in order before its end; ' + STEP_WORDS + ' The other rows are page states captured by [`tools/states.cjs`](tools/states.cjs) ([states/](states/README.md)), each named by its state; the outline marks the part the row is about.',
    '- The help pages that concern a workflow are named above its table.', '', ...tables);

  L.push('## Pages with the delivery dataset', '', 'Every other picture of Larkfield\'s pages in this folder (the workflow sequences in [gui/](gui/README.md) and [gui-390/](gui-390/README.md), the page states in [states/](states/README.md) and the Mail pictures in [mail/](mail/README.md)) uses the smoke fixture (`fixtures/minimal.json`); the store images in [store-images/](store-images/) and the help pages in [reference/](reference/) are the reference product\'s own public material. [dataset/README.md](dataset/README.md) shows the main page of each workflow filled from the delivery dataset instead: ' + ds.pages + ' pages at 1280 and 390 px (' + ds.screenshots + ' pictures, ' + ds.checks_passed + ' checks passed: the two loads, each page against the App\'s own reads, and no console errors), from ' + ds.loads.length + ' selections: ' + ds.loads.map(l => '`' + l.id + '` (' + l.steps_applied + ' of ' + (l.steps_applied + l.steps_withheld) + ' replay steps, clock ' + l.core_clock + ')').join(' and ') + '. Each selection is loaded on the shared Web Host with the command in [`gui/README.md`](../gui/README.md#the-delivery-dataset), `node apps/larkfield-health/dev/load-dataset.cjs`, which the capture tool runs.', '');
  L.push('## Layout measurement', '', 'N/A for every pair: the original pages are pages of a member account (a private record), and none was made. The planned pairs, one per web workflow, the versions they would be measured with, and an alternative proposed for each workflow (the tables above, with the publisher\'s covered store images where one shows the workflow, otherwise the help pages\' text) are in [layout/README.md](layout/README.md); N/A for every pair was agreed by the maintainer on December 8, 2026.', '');

  const steps = seqs.reduce((a, s) => a + s.steps.length, 0);
  const injected = [], relayed = [], altered = [];
  for (const s of seqs) for (const st of s.steps) for (const c of st.mcp_calls) {
    const what = stepLink(s, st) + ', `' + c.tool.replace(/^larkfield-health\./, '') + '`';
    if (c.injected) injected.push(what + ': the page was shown ' + (c.result && c.result.status ? '`' + c.result.status + '`' : 'a reply') + (c.result && c.result.version ? ' at version ' + vstr(c.result.version) : '') + ', while the App, which never received the call, ended the step at ' + st.version);
    if (c.relayed) relayed.push(what);
    if (c.altered) altered.push(what);
  }
  L.push('## Workflow sequences, state and tests', '',
    '[gui/README.md](gui/README.md) and [gui-390/README.md](gui-390/README.md) each list ' + seqs.length + ' sequences, ' + steps + ' steps, on two runs (the second loads policies that drop tools). The steps are those of `tests/web.browser.cjs`, run unchanged inside the recorder ([tools/recorder.cjs](tools/recorder.cjs)), plus ' + seqs.filter(s => s.evidence_only).length + ' evidence-only sequences for the read-only claim, explanation-of-benefits and plan pages; at each width ' + run.checks_passed + ' and ' + run390.checks_passed + ' checks passed (' + (run.checks_passed - run.evidence_only_checks) + ' of them the browser acceptance\'s own), of which ' + run.run_level_checks.length + ' are run-level checks of `tests/web/harness.cjs`, listed in each README and `run.json` (`run_level_checks`). For every step the table records the action, the expected result, the element the step checks (outlined in orange in the screenshot), every record that changed since the previous step, read through a separate Infra MCP client from the frozen state, the MCP calls the recorder lists for the step, the version, the virtual time and the checks passed. Every call, in every tab of the browser context, is owned by the step open when it is sent; a step is frozen before anything is taken from it and stops the script if the version moved between its check and its freeze; each call has exactly one terminal outcome; a failure stops the script unless the test induced it; and a forced call carries a token bound to its exact tool and arguments. Before capturing, `gui.cjs` runs the ' + run.recorder_probes.length + ' recorder probes in [tools/probes.cjs](tools/probes.cjs), each on a fresh page. The page states ([states/README.md](states/README.md)): ' + states.states + ' states, ' + states.screenshots + ' pictures, ' + states.checks_passed + ' checks passed, each against the App\'s own reads.', '',
    '**Replies supplied by the test.** ' + (injected.length ? 'Injected (built by the test with Playwright `route.fulfill`; the call never reached the Web Host, so nothing in the reply was committed, and the step does not count as submitting): ' + injected.join('; ') + '.' : 'No reply was injected.') + (relayed.length ? ' Relayed (the Web Host\'s own reply, fetched by the test and passed on unchanged): ' + relayed.join('; ') + '.' : '') + (altered.length ? ' Altered (the Web Host\'s reply, changed by the test): ' + altered.join('; ') + '.' : '') + ' Each is labelled in [gui/sequences.json](gui/sequences.json) (`injected`, `relayed`, `altered`) and in [gui/README.md](gui/README.md), and the same at 390 px.', '',
    'The browser acceptance `tests/web.browser.cjs` remains the full GUI test; App-only business tests and real MCP tests are separate. Browser automation demonstrates controls and state; it is not a model-agent evaluation.', '',
    '## Not covered', '',
    '- No store image shows a signed-in web page or a desktop page, and no help page shows the member account; the layout measurement is N/A for every pair, agreed by the maintainer on December 8, 2026 ([layout/README.md](layout/README.md)).',
    '- Provider, plan reviewer and claims-office screens are not part of the approved scope; their actions are Infra events.',
    '- Business confirmation of a Mail notice is not claimed.', '',
    '## Regenerate', '', 'From the repository root, after `npm ci` and `npx playwright install chromium`:', '', '```sh',
    'node apps/larkfield-health/evidence/tools/regenerate.cjs   # gui/, gui-390/, states/, mail/, dataset/ and this index, then the App load digest; add --captured-on YYYY-MM-DD to record another capture date',
    'node apps/larkfield-health/evidence/tools/reference.cjs    # reference/ (needs the reference product\'s public pages and cdnjs)',
    '```', '',
    '`regenerate.cjs` runs `tools/gui.cjs` (at 1280 px, then with `--width 390`; each run first runs the recorder probes), `tools/states.cjs`, `tools/mail.cjs` (which also runs `tests/mail.integration.cjs`), `tools/dataset.cjs`, `tools/index.cjs` and `tools/digest.cjs` in that order and stops at the first failure; `index.cjs` refuses captures made from another App load digest. `gui.cjs`, `states.cjs`, `mail.cjs`, `dataset.cjs` and `reference.cjs` write their captures to a temporary folder and replace the committed files only after the whole run has passed. The capture tools launch Chromium with software rasterization on one thread (`--disable-gpu --num-raster-threads=1 --disable-partial-raster`), take screenshots with animations disabled and replace the page\'s random request IDs with a counter, so that repeated captures can be compared; on another machine or Chromium build, anti-aliased edges can differ by a few pixels. [store-images/](store-images/) is not written by any tool here. The help pages depend on the reference product\'s pages and documents still answering as they did: `reference.cjs` refuses a capture whose rendering mode, scale or size differs from the committed manifest and replaces nothing unless run with `--update`, keeps an entry\'s `captured_at` while its bytes are unchanged, and `node apps/larkfield-health/evidence/tools/reference.cjs --self-check` exercises these rules offline with stubbed captures of the committed files.', '');
  fs.writeFileSync(path.join(EV, 'README.md'), L.join('\n'));
  console.log('index: ' + rows.length + ' workflow rows, ' + total + ' comparison rows (' + withImage + ' with a store image), ' + seqs.length + ' sequences, ' + steps + ' steps, ' + states.states + ' states');
}

main();
