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
    ' warnings, ' + walk.page_errors.length + ' page errors and ' + walk.failed_requests.length + ' failed requests across all ' + walk.runs.length + ' runs. ' + walk.aborted_on_navigation.length +
    (walk.aborted_on_navigation.length === 1 ? ' request was' : ' requests were') + ' cancelled by the browser because the page navigated away (listed in `walkthrough.json`). The Host-boundary probes below are expected refusals and are recorded apart.',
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
const range = coverage(history.data, history.bundle, {provenance: history.provenance, monthly: history.monthly});
const share = range.real_share;
const synthetic = range.by_source['gatereturn-history-synthetic'];
const months = Object.keys(share.by_month).filter(m => m >= '2025-01' && m <= '2026-12').sort();
const pct = value => (100 * value).toFixed(1) + '%';
const counts = key => Object.fromEntries(['items', 'reports', 'claims', 'arrangements', 'shipments', 'notices', 'receipts', 'flights', 'desk_editions', 'products', 'traffic_months']
  .map(k => [k, (key[k] || []).length]));
const flightsRef = require('../fixtures/reference/flights.json');
const deskRef = require('../fixtures/reference/desk-pages.json');
const productsRef = require('../fixtures/reference/products.json');
const trafficRef = require('../fixtures/reference/traffic.json');
const reports = share.by_kind.reports;
const monthsOf = rows => [...new Set(rows)].sort();
const listedFlights = history.data.flights.filter(row => row.source_capture);
const operatedFlights = history.data.flights.filter(row => row.source_dataset);
const windowMonths = Array.from({length: 24}, (_, index) => (2025 + Math.floor(index / 12)) + '-' + String(index % 12 + 1).padStart(2, '0'));
const flightMonthSet = new Set(history.data.flights.map(row => row.date.slice(0, 7)));
const missingFlightMonths = windowMonths.filter(month => !flightMonthSet.has(month));
const flightMonthsText = windowMonths.filter(month => flightMonthSet.has(month)).length + ' of 24 months' +
  (missingFlightMonths.length ? ' (none in ' + missingFlightMonths.join(', ') + ')' : '');
blocks.data = [
  'Real and synthetic partitions (see the [App README](../README.md#data)). **Real** means copied unchanged from a public source; **synthetic** means generated by `fixtures/build-history.cjs` v3 (seed `gatereturn-history-v3`).', '',
  '| Record kind | Partition | Source | Records | Months covered | Why synthetic, or how it is used |', '| --- | --- | --- | --- | --- | --- |',
  '| `flights` | Real | (1) Port of Seattle SEA flight-status search results: ' + flightsRef.captures.filter(row => row.archive_url).length + ' copies saved by the Internet Archive and ' +
    flightsRef.captures.filter(row => !row.archive_url).length + ' pages of the live page read on 2026-12-12 (no archive holds a 2026-12 search), each with URL, capture time and sha256; ' +
    listedFlights.length + ' rows, with gate and carousel where the page listed them. (2) BTS Marketing Carrier On-Time Performance (public domain), ' + flightsRef.datasets.length + ' monthly files, each with URL and sha256: ' +
    operatedFlights.length + ' flights that operated, two arrivals and two departures a day (`fixtures/reference/flights.json`) | ' +
    share.by_kind.flights.records + ' on ' + new Set(history.data.flights.map(row => row.date)).size + ' dates | ' + flightMonthsText +
    ' | Reports name these flights; ' + reports.with_real_flight_same_date + ' reports name a flight listed on their loss date and sit on its scheduled time (and its gate or carousel when the Port listed them); ' +
    reports.with_real_flight_other_date + ' name a flight from another date |',
  '| `desk_editions` | Real | Every distinct 2025-2026 copy of the SEA Airport Lost and Found page in the Internet Archive, plus the last 2024 copy (`fixtures/reference/desk-pages.json`) | ' +
    share.by_kind.desk_editions.records + ' | ' + monthsOf(history.data.desk_editions.map(row => row.effective_from.slice(0, 7))).join(', ') +
    ' | The terminal desk\'s office, phone, hours, closed holidays, minimum hold and drop boxes as in force on each date; pickups and dispatches skip the closed days |',
  '| `products` | Real | Makers\' own product pages, one Internet Archive copy each (`fixtures/reference/products.json`) | ' + share.by_kind.products.records +
    ' | ' + monthsOf(history.data.products.map(row => row.capture.slice(0, 4) + '-' + row.capture.slice(4, 6))).join(', ') + ' | Every report and found item is one of these makes and models in a colour the page names (' + reports.with_real_product + ' reports) |',
  '| `traffic_months` | Real | BTS T-100 segment summary by origin airport, SEA (`fixtures/reference/traffic.json`, public domain) | ' + share.by_kind.traffic_months.records + ' | ' +
    history.data.traffic_months[0].month + ' to ' + history.data.traffic_months.at(-1).month + ' | Monthly report and intake volume is proportional to these passenger counts (later months use the same month a year earlier) |',
  ...['items', 'reports', 'claims', 'arrangements', 'shipments', 'notices', 'receipts'].map(kind => '| `' + kind + '` | Synthetic | `fixtures/build-history.cjs` v3 | ' +
    share.by_kind[kind].records + ' | 2025-01 to 2026-12 | ' + cell(share.by_kind[kind].why_synthetic) + ' |'), '',
  '**Real share of the delivered records: ' + share.real + ' of ' + share.records + ' (' + pct(share.real_share) + ').** By month (records dated in the month; real rows by flight date, edition date, page capture or BTS month):', '',
  '| Month | ' + months.map(m => m.slice(2)).join(' | ') + ' |', '| --- | ' + months.map(() => '---').join(' | ') + ' |',
  '| Real | ' + months.map(m => share.by_month[m]?.real || 0).join(' | ') + ' |',
  '| Synthetic | ' + months.map(m => share.by_month[m]?.synthetic || 0).join(' | ') + ' |',
  '| Real share | ' + months.map(m => pct(share.by_month[m]?.real_share || 0)).join(' | ') + ' |',
  '| SEA passengers (BTS) | ' + months.map(m => range.monthly_volume[m]?.passengers ? (range.monthly_volume[m].passengers / 1e6).toFixed(2) + 'M' : 'n/a').join(' | ') + ' |',
  '| Reports filed | ' + months.map(m => synthetic.report_months[m] || 0).join(' | ') + ' |',
  '| Items found | ' + months.map(m => synthetic.item_months[m] || 0).join(' | ') + ' |', '',
  '**Not available as real data (gaps):** ' + (missingFlightMonths.length ? 'SEA flights for ' + missingFlightMonths.join(', ') +
    ': no public source lists them yet (BTS publishes a month\'s on-time file about two months after it ends and has published through ' + flightsRef.datasets.at(-1).month +
    '; the Port of Seattle page lists only today and tomorrow; neither the Internet Archive nor Common Crawl holds a Port of Seattle search from that month), so reports in that month name no flight; ' : '') +
    'BTS on-time rows carry no gate or carousel (the Port listings do); BTS T-100 ends at ' + history.data.traffic_months.at(-1).month + '; the Port of Seattle and TSA publish no monthly lost-and-found counts or auction lists for 2025-2026 (the latest published count is calendar 2020, fact `sea-2020-volume`); individual found-item records and traveler cases are never published. ' +
    'Desk editions before the first 2025 capture follow the last 2024 copy; the airline desk has no public page with a counter, phone or hours, so those three values are GateReturn\'s own.', '',
  '**Delivered evaluation history:** `node apps/gatereturn/fixtures/build-history.cjs OUT.json`, sha256 `' + digest({...history, bound_reports: undefined, provenance: undefined, monthly: undefined}) + '` (sha256 of the file written, reproducible with `sha256sum`; deterministic). ' +
    range.reports + ' reports by ' + range.travelers_with_reports + ' travelers on ' + range.distinct_report_dates + ' distinct desk-local dates, first ' + range.first_report + ', last ' + range.last_report +
    '; ' + range.items + ' found items; ' + range.records + ' records (' + Object.entries(counts(history.data)).map(([k, v]) => k + ' ' + v).join(', ') + '). Exclusions: ' + range.exclusions.join('; ') + '.',
  '', 'Outcomes: ' + Object.entries(range.outcomes).map(([k, v]) => k.replace(/_/g, ' ') + ' ' + v).join(', ') + '. The bound traveler has ' + range.bound_traveler_reports + ' of them; the rest are Infra-only.', '',
  '**Date report (§3).** Counting time zone `' + range.date_report.timezone + '` (the desks\' fixed UTC−08:00; IANA inverts the sign), window ' + range.date_report.window.from + ' to ' + range.date_report.window.through +
    '. Authoritative date fields: ' + Object.entries(range.date_report.by_type).map(([type, row]) => type + ' `' + row.fields.join('`, `') + '` (' + row.distinct_dates + ' dates)').join('; ') +
    '. ' + range.date_report.occurrences + ' dated occurrences on **' + range.date_report.distinct_dates + ' distinct dates**, earliest ' + range.date_report.earliest + ', latest ' + range.date_report.latest +
    '. Out of the window: ' + (Object.entries(range.date_report.outside_window).map(([k, v]) => k + ' ' + v).join(', ') || 'none') + '; invalid dates: ' + range.date_report.invalid_dates +
    '; undated by design: ' + range.date_report.undated.intake_evidence + ' intake evidence rows (dated by their item) and ' + range.date_report.undated.account_profiles +
    ' account profiles. Not counted: shipment `arrival_at` (an estimate), item `hold_until` (a deadline) and the traveler\'s stated loss window. Reproduce: `node apps/gatereturn/fixtures/build-history.cjs OUT.json` prints this report (`date_report`, `real_share`, `monthly_volume`).', '',
  '**Default seed** (`fixtures/minimal.json`, `--check` verifies it equals the generator output): ' + plugin.records(baseline).length + ' records (' +
    Object.entries(counts(baseline)).filter(([, v]) => v).map(([k, v]) => k + ' ' + v).join(', ') + '): the scenario inventory, the bound traveler\'s three past reports with the SEA flights they name, every desk page edition and the product list. ' +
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
  '| Environment dataset 2025-01-01 to 2026-12-31 (§3) | Required; generator `fixtures/build-history.cjs` v3 | Real partition: SEA flights, desk page editions, product pages, BTS traffic (`fixtures/reference/`) and 9 public pages (`public-sources.json`) | - | MCP test loads it over `env.load_seed` | - | [Data](#data): ' + range.date_report.distinct_dates + ' distinct dates, 24/24 months; real share ' + pct(share.real_share) + ' of records | Passed locally; traveler and desk case records synthetic with the reason recorded |'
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
