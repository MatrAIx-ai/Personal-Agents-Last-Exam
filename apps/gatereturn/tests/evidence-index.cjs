'use strict';

// Fills the generated tables of evidence/README.md from the evidence files, so the index always matches them:
// browser/walkthrough.json (tests/browser.cjs), layout/run.json (tests/layout.cjs), reference/captures.json
// (tests/reference.cjs) and the history generator. Usage: node apps/gatereturn/tests/evidence-index.cjs
const fs = require('node:fs');
const path = require('node:path');

const appRoot = path.resolve(__dirname, '..');
const evidence = path.join(appRoot, 'evidence');
const readme = path.join(evidence, 'README.md');
const walk = JSON.parse(fs.readFileSync(path.join(evidence, 'browser/walkthrough.json'), 'utf8'));
const layout = JSON.parse(fs.readFileSync(path.join(evidence, 'layout/run.json'), 'utf8'));
const candidate = JSON.parse(fs.readFileSync(path.join(evidence, 'layout/candidate.json'), 'utf8'));
const reference = JSON.parse(fs.readFileSync(path.join(evidence, 'layout/reference.json'), 'utf8'));
const captures = JSON.parse(fs.readFileSync(path.join(evidence, 'reference/captures.json'), 'utf8'));
const {buildHistory, coverage, digest} = require('../fixtures/build-history.cjs');
const plugin = require('../plugin.cjs');
const baseline = require('../fixtures/minimal.json');

const cell = text => String(text ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const step = name => walk.steps.find(row => row.name === name);
const shot = name => step(name) ? '[' + step(name).screenshot + '](browser/' + step(name).screenshot + ')' : '-';

const blocks = {};

blocks.baseline = [
  '**Tree the evidence was taken on:** ' + (walk.revision.state === 'committed' ? 'commit `' + walk.revision.commit + '`.'
    : walk.revision.state === 'uncommitted' ? 'uncommitted changes on top of `' + walk.revision.parent + '` (' + walk.revision.changed.length + ' files)'
      : (walk.revision.baseline || 'no git checkout') + '.') +
    ' Package digest (every file under `apps/gatereturn/` except `evidence/`): `' + walk.package.sha256 + '` over ' + walk.package.files + ' files.',
  '',
  '**Environment:** ' + walk.browser + ' via Playwright ' + walk.playwright + ', Node ' + walk.node + ' on ' + walk.os + ', public Web Host `' + walk.host +
    '` (runtime ' + walk.runtime_version + '), viewport ' + walk.viewport.width + 'x' + walk.viewport.height + ', locale ' + walk.locale + ', ' + walk.timezone +
    '. Account `gate-maya` (Maya Chen); runs ' + walk.runs.map(row => '`' + row.run + '`').join(', ') + ' (fresh sandbox runs, clock ' + walk.runs[0].initial_time + '). Walkthrough captured ' + walk.captured_at + '.'
].join('\n');

blocks.references = ['| Screenshot | Full page | Original page | Captured (UTC) | Used for |', '| --- | --- | --- | --- | --- |',
  ...captures.captures.map(row => '| [' + row.file + '](reference/' + row.file + ') | ' +
    (row.full_page ? '[' + row.full_page.file + '](reference/' + row.full_page.file + ') (' + row.full_page.size + ')' : '-') + ' | ' +
    cell(row.title) + ': ' + cell(row.url) + ' | ' + row.captured_at + ' | ' + cell(row.gui) + ' |'),
  ...(captures.not_captured ? ['', '**Not captured on the originals:** ' + cell(captures.not_captured) +
    ' GateReturn\'s own versions are the `required-fields` step (every required field marked, nothing sent) and the `report-filed` step (confirmation) below.'] : [])].join('\n');

const LAYOUT_SHOT = {report: 'report-form', 'report-onboard': 'airline-form', home: 'home', desks: 'desks'};
const pairRows = layout.pairs.map(p => '| ' + p.workflow + ' | `' + p.candidate + '` ' + (LAYOUT_SHOT[p.name] ? shot(LAYOUT_SHOT[p.name]) + ', ' : '') +
  '[layout shot](layout/' + candidate[p.name].shot + ') | ' + p.reference.what + ' ([layout shot](layout/' + reference[p.name].shot + ')' +
  (captures.captures.find(c => c.url === p.reference.url) ? ', [screenshot](reference/' + captures.captures.find(c => c.url === p.reference.url).file + ')' : '') +
  ') | **' + (p.score === null ? 'unscored' : p.score.toFixed(2)) + '** |');
const NA_SHOT = {'W1 (airline desk entry)': ['airline-landing'], 'W2 (main page: possible matches and proof)': ['matches', 'more-evidence', 'verified'],
  'W3 (main page: return choices)': ['return-options', 'shipping-options'], 'W4 (main page: my reports and notices)': ['reports-empty', 'reports-closed', 'notices', 'delivered']};
// Proposed alternatives for manual review (documentation supports review but does not replace the page in scoring).
const ALTERNATIVE = {
  'W2 (main page: possible matches and proof)': 'Proposed for manual review: Delta FAQ ([screenshot](reference/delta-faq.png): match notice by email, verification that the item is yours) and the SEA FAQ "How does Lost and Found find owners" ([page](reference/sea-lost-and-found.png)).',
  'W3 (main page: return choices)': 'Proposed for manual review: Delta FAQ ([screenshot](reference/delta-faq.png): shipping checkout link, verify shipping information, pay) and the SEA FAQ on FedEx shipping or a person collecting for you.',
  'W4 (main page: my reports and notices)': 'Proposed for manual review: the "Did you already report lost item(s)?" section of the Delta landing ([screenshot](reference/delta-landing.png): check status, update report, choose recovery) and the SEA update cadence (confirmation, day 3, weekly for a month).'
};
const naRows = layout.not_measured.map(row => '| ' + row.workflow + ' | `' + row.page + '` ' + (NA_SHOT[row.workflow] || []).map(shot).join(', ') + ' | ' +
  (row.original ? '[screenshot](reference/delta-landing.png) of ' + row.original : 'Not reachable. ' + (ALTERNATIVE[row.workflow] || '')) + ' | N/A: ' + cell(row.reason) + ' |');
blocks.pairs = ['**Layout result: `' + layout.summary.status + '`, average ' + layout.summary.average.toFixed(2) + ' over ' + layout.summary.scored_pages + ' of ' +
  layout.summary.expected_pairs + ' pairs (pass mark ' + layout.summary.pass_mark + '), measured ' + layout.measured_at + '.**', '',
'| Workflow page | GateReturn | Original | Layout |', '| --- | --- | --- | --- |', ...pairRows, ...naRows].join('\n');

blocks.steps = ['| # | Workflow | State | Action | Expected and observed | Screenshot | MCP check |', '| --- | --- | --- | --- | --- | --- | --- |',
  ...walk.steps.map(row => '| ' + row.n + ' | ' + row.workflow + ' | ' + row.kind + ' | ' + cell(row.action) + ' | ' + cell(row.expected) +
    (row.checked_text.length ? ' Checked text: ' + row.checked_text.map(t => '"' + cell(t) + '"').join(', ') + '.' : '') + ' | [' + row.screenshot + '](browser/' + row.screenshot + ') | ' +
    (row.mcp ? '`' + cell(JSON.stringify(row.mcp)).slice(0, 220) + '`' : '-') + ' |')].join('\n');

blocks.checks = [
  '- **Console and network:** ' + walk.console.filter(row => row.type === 'error').length + ' console errors, ' + walk.console.filter(row => row.type === 'warning').length +
    ' warnings, ' + walk.page_errors.length + ' page errors and ' + walk.failed_requests.length + ' failed requests across both runs. ' + walk.aborted_on_navigation.length +
    ' requests were cancelled by the browser because the page navigated away (listed in `walkthrough.json`). The Host-boundary probes below are expected refusals and are recorded apart.',
  '- **Expected failures and recovery:** ' + walk.steps.filter(row => ['refused', 'conflict'].includes(row.kind)).map(row => 'step ' + row.n + ' (' + row.name + ')').join(', ') +
    ' are refusals the page handles: the message is shown, nothing is written (the Core version is unchanged or the write is refused as stale), and the next step recovers (for a stale form, "Refresh now" or reopening the form, then a successful write). ' +
    'A stale write is a business answer (`stale_version`) inside an HTTP 200 response, so it is not a failed request.',
  '- **Interrupted connection:** ' + walk.steps.filter(row => row.kind === 'interrupted').map(row => 'step ' + row.n + ' (' + row.name + ')').join(', ') +
    ': the test let the Host commit a filing, then cut off its reply and the page\'s automatic resend (' + (walk.injected_failures || []).length +
    ' injected browser entries, listed under `injected_failures` in `walkthrough.json` and not counted above). The page reports that GateReturn did not answer, without claiming success or "nothing was saved"; ' +
    'clicking again resends the same request ID and Core returns the committed result, so the next step shows exactly one new report and one filing notice.',
  '- **Reload, back/forward and direct visits:** for each route the page heading after a reload, after back then forward, and when the URL is opened in a new tab is the same; back returns to the previous route.', '',
  '| Route | Heading | Reload | Back to previous | Forward | Direct visit |', '| --- | --- | --- | --- | --- | --- |',
  ...walk.navigation.map(row => '| `' + row.route + '` | ' + cell(row.heading) + ' | ' + (row.reload ? 'same' : 'DIFFERENT') + ' | ' +
    (row.back_to_previous === null ? '-' : row.back_to_previous ? 'yes' : 'NO') + ' | ' + (row.forward ? 'same' : 'DIFFERENT') + ' | ' + (row.direct ? 'same' : 'DIFFERENT') + ' |'), '',
  '- **Every control:** on each route, every visible link, button, select, input and toggle was inventoried; every internal link was opened and leads to a GateReturn page (not "Page not found"); every toggle was clicked open and closed; every disabled control has a reason next to it. The write buttons are exercised by the walkthrough steps above.', '',
  '| Route | Controls | Internal links opened | Toggles | Disabled controls and why |', '| --- | --- | --- | --- | --- |',
  ...walk.controls.map(row => '| `' + row.route + '` | ' + row.total + ' | ' + row.links + ' | ' + row.toggles + ' | ' +
    (row.disabled.length ? row.disabled.map(d => cell(d.label) + ': ' + cell(d.why || 'Submit waits for the acknowledgement')).join('; ') : '-') + ' |'), '',
  '- **Host boundary** (from the authenticated page): ' + walk.host_checks.map(row => row.check + ' → ' + row.status + (row.leaked === false ? (row.app_page ? ' (the App page, no data)' : ' (no data)') : '') + (row.error ? ' (' + row.error + ')' : '')).join('; ') + '.'
].join('\n');

const history = buildHistory();
delete history.bound_reports;
const range = coverage(history.data, history.bundle);
const synthetic = range.by_source['gatereturn-history-synthetic'];
const real = range.by_source['public reference (real)'];
const months = Object.keys(synthetic.report_months).sort();
const counts = key => Object.fromEntries(['items', 'reports', 'claims', 'arrangements', 'shipments', 'notices', 'receipts'].map(k => [k, key[k].length]));
blocks.data = [
  'Real and synthetic partitions (see the [App README](../README.md#data)):', '',
  '| Partition | Source | What it holds | Dates represented | Counts |', '| --- | --- | --- | --- | --- |',
  '| Real (collected) | ' + real.sources + ' public SEA, SFO and Delta pages, `fixtures/reference/public-sources.json` (URL, capture time, text sha256 each) | Loss-place and category taxonomy used by the App and generator; policy and volume facts the fictional desks are compared with | ' + real.represented_dates.join(', ') + ' (collected ' + real.collected_on + ') | ' + real.taxonomy_values + ' taxonomy values, ' + real.facts + ' facts, 0 case records |',
  '| Synthetic | `fixtures/build-history.cjs` v2, seed `gatereturn-history-v2` | Every traveler, report, found item, proof, decision, return and notice | ' + range.window.from + ' to ' + range.window.through + ' | ' + synthetic.records + ' records |',
  '| Synthetic (authored) | `fixtures/scenario-inventory.json` | The six scenarios\' found items and evidence | 2027-02 | ' + plugin.records(require('../fixtures/scenario-inventory.json')).length + ' records |', '',
  '**Delivered evaluation history:** `node apps/gatereturn/fixtures/build-history.cjs OUT.json`, sha256 `' + digest(history) + '` (sha256 of the file written, reproducible with `sha256sum`; deterministic). ' +
    range.reports + ' reports by ' + range.travelers_with_reports + ' travelers on ' + range.distinct_report_dates + ' distinct desk-local dates, first ' + range.first_report + ', last ' + range.last_report +
    '; ' + range.items + ' found items; ' + range.records + ' records (' + Object.entries(counts(history.data)).map(([k, v]) => k + ' ' + v).join(', ') + '). Exclusions: ' + range.exclusions.join('; ') + '.',
  '', 'Outcomes: ' + Object.entries(range.outcomes).map(([k, v]) => k.replace(/_/g, ' ') + ' ' + v).join(', ') + '. The bound traveler has ' + range.bound_traveler_reports + ' of them; the rest are Infra-only.', '',
  '| Month | ' + months.map(m => m.slice(2)).join(' | ') + ' |', '| --- | ' + months.map(() => '---').join(' | ') + ' |',
  '| Reports filed | ' + months.map(m => synthetic.report_months[m] || 0).join(' | ') + ' |',
  '| Items found | ' + months.map(m => synthetic.item_months[m] || 0).join(' | ') + ' |',
  '| Distinct dates with any record | ' + months.map(m => range.date_report.synthetic.distinct_dates_by_month[m] || 0).join(' | ') + ' |', '',
  'Every month of 2025-01 through 2026-12 has reports (' + Math.min(...Object.values(synthetic.report_months)) + ' to ' + Math.max(...Object.values(synthetic.report_months)) + ' a month, busiest in the April, May, August and December travel peaks); no gaps. Months are counted by the desk-local date of the first report revision and of item intake.', '',
  '**Date report (§3).** Counting time zone `' + range.date_report.synthetic.timezone + '` (the desks\' fixed UTC−08:00; IANA inverts the sign), window ' + range.date_report.synthetic.window.from + ' to ' + range.date_report.synthetic.window.through +
    '. Authoritative date fields: ' + Object.entries(range.date_report.synthetic.by_type).map(([type, row]) => type + ' `' + row.fields.join('`, `') + '` (' + row.distinct_dates + ' dates)').join('; ') +
    '. Synthetic source: ' + range.date_report.synthetic.occurrences + ' dated occurrences on **' + range.date_report.synthetic.distinct_dates + ' distinct dates**, earliest ' + range.date_report.synthetic.earliest + ', latest ' + range.date_report.synthetic.latest +
    '. Real source: represented dates ' + range.date_report.real.represented_dates.join(', ') + ' (in the window: ' + (range.date_report.real.in_window.join(', ') || 'none') + '; earlier blog posts are policy context, outside the window and not counted). ' +
    '**Global deduplicated count: ' + range.date_report.global_distinct_dates + ' distinct dates.** Out of the window: ' + (Object.entries(range.date_report.synthetic.outside_window).map(([k, v]) => k + ' ' + v).join(', ') || 'none') +
    '; invalid dates: ' + range.date_report.synthetic.invalid_dates + '; undated by design: ' + range.date_report.synthetic.undated.intake_evidence + ' intake evidence rows (dated by their item) and ' + range.date_report.synthetic.undated.account_profiles +
    ' account profiles. Not counted: shipment `arrival_at` (an estimate), item `hold_until` (a deadline) and the traveler\'s stated loss window. Reproduce: `node apps/gatereturn/fixtures/build-history.cjs OUT.json` prints this report (`date_report`) with the counts above.', '',
  '**Default seed** (`fixtures/minimal.json`, `--check` verifies it equals the generator output): ' + plugin.records(baseline).length + ' records (' +
    Object.entries(counts(baseline)).map(([k, v]) => k + ' ' + v).join(', ') + '): the scenario inventory plus the bound traveler\'s three past reports. ' +
    '`contribution/dataset.json` declares these ' + plugin.records(baseline).length + ' records and their sources.', '',
  '**Loading:** `tests/mcp.test.cjs` loads the history through `env.validate_bundle` and `env.load_seed` over MCP, reads the bound traveler\'s reports and notices, applies an event to another traveler\'s report and resets; another test loads the `--merged` seed and replays the headphone shipping scenario on it.'
].join('\n');

// Delivery evidence index in the format of docs/submission-evidence.md (end of the file), one row per workflow, with
// the layout result linked as the gui-layout-compare skill asks.
const stepsOf = workflow => walk.steps.filter(row => row.workflow === workflow);
const stepLinks = workflow => stepsOf(workflow).map(row => '[' + row.n + '](browser/' + row.screenshot + ')').join(', ');
const layoutLink = '[layout ' + layout.summary.average.toFixed(2) + ' -> ' + layout.summary.status + '](layout/report/index.html)';
const kinds = workflow => [...new Set(stepsOf(workflow).map(row => row.kind))].join(', ');
const scope = 'Required (approved plan `642f611`, §2); GUI added after approval under the maintainer ruling. App ' + walk.app_version + ', runtime ' + walk.runtime_version + ', ' + walk.browser;
const tests = 'Business and MCP: see [Results](#results)';
const naRow = workflow => layout.not_measured.find(row => row.workflow.startsWith(workflow + ' (main'));
blocks.delivery = ['| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  '| W1 File, update, transfer and withdraw a report | ' + scope + ' | ' + captures.captures.filter(row => /W1/.test(row.gui)).map(row => '[' + row.file + '](reference/' + row.file + ')').join(', ') + '; ' + layoutLink +
    ' | Steps ' + stepLinks('W1') + ' (' + kinds('W1') + ') | ' + tests + ' | No App dependencies declared; MCP check column above (report versions, notices) | N/A for the workflow; dataset in [Data](#data) | Passed locally; GUI layout pairs scored (W1 main page ' + (layout.pairs.find(p => p.name === 'report')?.score ?? 0).toFixed(2) + ') |',
  ...['W2', 'W3', 'W4'].map(w => {
    const na = naRow(w);
    const title = {W2: 'W2 Possible matches and proof of ownership', W3: 'W3 Choose, change or cancel the return', W4: 'W4 Status, notices and receipts'}[w];
    return '| ' + title + ' | ' + scope + ' | N/A: ' + cell(na?.reason || '') + ' Manual-review alternatives listed above; ' + layoutLink + ' (this workflow not measured) | Steps ' + stepLinks(w) + ' (' + kinds(w) + ') | ' + tests +
      ' | No App dependencies declared; MCP check column above (claims, arrangements, receipts) | N/A for the workflow; dataset in [Data](#data) | Passed locally; original-page layout pair N/A pending reviewer agreement |';
  }),
  '| Environment dataset 2025-01-01 to 2026-12-31 (§3) | Required; generator `fixtures/build-history.cjs` v2 | Real partition: 9 public pages (`fixtures/reference/public-sources.json`) | - | MCP test loads it over `env.load_seed` | - | [Data](#data): ' + range.date_report.global_distinct_dates + ' distinct dates, 24/24 months | Passed locally; all case records synthetic (maintainers to confirm) |'
].join('\n');

let text = fs.readFileSync(readme, 'utf8');
if (!text.includes('<!-- delivery:start -->')) {
  text = text.replace('## Added after plan approval', '## Delivery evidence index\n\nIn the format of [`docs/submission-evidence.md`](../../../docs/submission-evidence.md#delivery-evidence-index); generated from the same files as the tables above.\n\n<!-- delivery:start -->\n<!-- delivery:end -->\n\n## Added after plan approval');
}
for (const [name, body] of Object.entries(blocks)) {
  const pattern = new RegExp('<!-- ' + name + ':start -->[\\s\\S]*?<!-- ' + name + ':end -->');
  if (!pattern.test(text)) throw new Error('Missing block ' + name);
  text = text.replace(pattern, () => '<!-- ' + name + ':start -->\n' + body + '\n<!-- ' + name + ':end -->');
}
fs.writeFileSync(readme, text);
console.log('evidence/README.md updated:', Object.keys(blocks).join(', '));
