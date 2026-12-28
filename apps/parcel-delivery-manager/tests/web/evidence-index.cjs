'use strict';
// Writes evidence/README.md from what evidence.cjs observed (evidence/sequences.json), from the
// record of the reference captures (evidence/reference/references.json) and from what the layout
// comparison measured (evidence/layout). Nothing here is typed in by hand except the comparison
// notes; every claim in a step comes from an assertion that passed.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert');

const out = path.resolve(__dirname, '../../evidence');
// How each workflow compares with the reference pages, and where it differs on purpose.
// `implemented` names the steps to look at next to the reference.
const COMPARISON = {
  W1: {implemented: [1, 2, 3, 14, 16],
    reference: 'A recipient changes a delivery that is on its way: another day, another address, or a hold until they are back.',
    same: 'The same three changes, started from the parcel, each limited by what that delivery allows. Parcels are listed by what is arriving; a parcel has a page of its own that leads with the estimated delivery date, a status icon and a progress bar; each change is a page of its own; a delivered parcel says where it was left or who signed.',
    differs: 'A change here is a request that the carrier decides separately: the plan changes only when it is applied, and one request can be pending at a time. A date is chosen from the days the policy allows and can be moved later, not to a time slot. There are no fees, accounts or one-time passcodes; the acting person is set by the environment.'},
  W2: {implemented: [1, 2, 4, 5],
    reference: 'A parcel heading to a home address is redirected to a staffed location and held there to be collected.',
    same: 'Redirecting a parcel that is already on its way to a pickup location the recipient chooses from cards with each location\'s address, distance and opening hours, with a map that has a numbered pin for each. The page that lists the pickup points is laid out as the carrier\'s location finder is: the list lies over the left of a map that fills the page.',
    differs: 'The map is one stored picture of a real map, on which the App\'s invented pickup points are placed: it has no search by address or postcode, no zoom and no directions. The cards are ordered by straight-line distance from the delivery address, and say so. The points offered depend on the parcel\'s policy. The applied redirect and the parcel\'s arrival are separate events: arrival starts a pickup deadline and issues a pass. A closed point cannot hand over a parcel and does not extend the deadline.'},
  W3: {implemented: [2, 3, 4, 5],
    reference: 'After a redirect to a pickup location, someone else can collect the package for the recipient with a code instead of the recipient\'s ID. Packages that require an adult signature are excluded.',
    same: 'Another person collects in the recipient\'s place with a code, only at a pickup location, and not where the delivery requires a signature.',
    differs: 'The collector is a named person the recipient has saved, and gets a pass of their own, not a forwarded code. The authorization ends at an hour the recipient chooses, no later than the pickup deadline, and can be replaced or revoked. The collector sees only the pickup details.'},
  W4: {implemented: [1, 2, 3],
    reference: 'After a failed attempt the recipient finds out what happened and asks for another delivery or a redirect. Only eligible options are offered.',
    same: 'A failed attempt is shown with what can be done next, and recovery uses the same changes as an ordinary delivery.',
    differs: 'The failure carries an explicit deadline for choosing. If nothing is chosen, return to the sender starts only when the deadline event arrives, never by time passing alone, and a later event completes it. There is no option to reject a shipment or to edit an address in place: an address change picks one of the recipient\'s saved, verified addresses.'}
};
const TESTS = 'tests/web/acceptance.cjs';

function write() {
  const record = JSON.parse(fs.readFileSync(path.join(out, 'sequences.json'), 'utf8'));
  const refs = JSON.parse(fs.readFileSync(path.join(out, 'reference/references.json'), 'utf8'));
  const captures = refs.manual.pages.flatMap(p => p.captures.map(c => ({...c, url: p.url, product: p.product})));
  const forWorkflow = id => captures.filter(c => c.workflows.includes(id));
  // Screens of the products in use. A live page's picture is the one the layout report keeps, under the name the report gives it.
  const plan = refs.layout, inLayout = f => path.join(out, 'layout', f);
  const facts = f => fs.existsSync(inLayout(f)) ? JSON.parse(fs.readFileSync(inLayout(f), 'utf8')) : null;
  const candidate = facts('candidate.json'), reference = facts('reference.json');
  const reportShot = (side, sideFacts, name) => 'layout/report/shots/' + side + '-' + crypto.createHash('sha256').update(name + '\0' + sideFacts[name].shot).digest('hex') + path.extname(sideFacts[name].shot);
  const inUse = refs.in_use.screens.map(x => ({...x, picture: x.kind === 'live' ? (reference && reference[x.layout_pair] && reference[x.layout_pair].shot ? reportShot('ref', reference, x.layout_pair) : null) : 'reference/' + x.file}));
  const inUseFor = id => inUse.filter(x => x.workflows.includes(id) && x.picture);
  const useLink = x => '[' + x.id + '](' + x.picture + ')';
  const refLink = c => '[' + c.file.replace(/\.webp$/, '') + '](reference/' + c.file + ')';
  // Any reference picture by its id: a screen of a product in use, or a capture of a service page.
  const pictureLink = id => { const u = inUse.find(x => x.id === id); if (u) return useLink(u); const c = captures.find(x => x.file === id + '.webp'); assert(c, 'no reference picture ' + id); return refLink(c); };
  // The layout comparison, read from what the gui-layout-compare skill wrote into evidence/layout.
  const result = reference && fs.existsSync(inLayout('layout-compare.txt')) ? fs.readFileSync(inLayout('layout-compare.txt'), 'utf8') : '';
  const score = name => (result.match(new RegExp('^' + name + ' +([\\d.]+) +\\(similarity', 'm')) || [])[1];
  const verdict = result.match(/^average ([\d.-]+) over (\d+) page\(s\), pass mark ([\d.]+) +-> +(\w+)/m);
  const scored = plan.pairs.filter(pair => score(pair.name));
  const complete = verdict && scored.length === plan.pairs.length && candidate && reference;
  // The facts of a pair that agree least, as the skill printed them.
  const lowest = name => {
    const block = result.split(/\n(?=\S)/).find(b => b.startsWith(name + ' ')) || '';
    return block.split('\n').map(l => l.match(/^ {3}(\S.*?) {2,}(\S+) +(\S+) +(\d+)%/)).filter(Boolean).filter(m => Number(m[4]) < 100)
      .sort((a, b) => a[4] - b[4]).slice(0, 3).map(m => m[1] + ' ' + m[2] + ' against ' + (m[3] === '-' ? 'none' : m[3]) + ', agree ' + m[4] + '%');
  };
  const pairsOf = id => plan.pairs.filter(pair => pair.workflows.includes(id) && score(pair.name));
  const measuredLayout = id => pairsOf(id).length
    ? 'Measured layout: [layout ' + pairsOf(id).map(pair => score(pair.name)).join(' and ') + ' -> ' + verdict[4] + '](layout/report/index.html), the public ' + pairsOf(id).map(pair => pair.reference.split(',')[0]).join(' and ') + '; the pages behind a sign-in are N/A'
    : 'Measured layout: N/A, the pages are behind a sign-in or show a private record';
  const na = refs.not_available, naFor = id => na.screens.filter(x => x.implemented.some(([w]) => w === id));
  const L = [];
  const table = (head, rows) => { L.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.join(' | ') + ' |'), ''); };
  const core = record.workflows.filter(w => /^W/.test(w.id)), data = record.workflows.filter(w => /^D/.test(w.id)), review = record.workflows.filter(w => /^R/.test(w.id));
  // What each follow-up sequence answers and which checks hold it.
  const FOLLOW_UP = {
    R1: {scope: 'Follow-up to a review: the pages it named, on the catalog seeds it named',
      tests: '`' + TESTS + '` (the checks under "The review of 27 December 2026"), `tests/w1-home-delivery.test.cjs`, `tests/w3-delegation.test.cjs`, `tests/business.test.cjs`'},
    R2: {scope: 'Found by the author\'s own testing after that review: states in which a deadline, an estimate or a requested day is behind the clock and the carrier has not acted',
      tests: '`' + TESTS + '` (the checks under "A date that passes before the carrier acts"), `tests/w1-home-delivery.test.cjs`, `tests/fuzz.test.cjs`'}
  };
  const link = (w, n) => { const s = w.steps.find(x => x.n === n); return '[' + w.id + '.' + n + '](' + s.screenshot + ')'; };
  const stepOf = ([id, n]) => { const w = record.workflows.find(x => x.id === id); assert(w && w.steps.some(x => x.n === n), 'no step ' + id + '.' + n); return {w, s: w.steps.find(x => x.n === n)}; };

  L.push('# GUI evidence index', '', '<!-- Generated by tests/web/evidence.cjs and tests/web/evidence-index.cjs. Do not edit; run `npm run evidence`. -->', '',
    'Ordered demonstrations of the four workflows in the business Web App, with the reference pages they are compared against. Each step is one screenshot of the App\'s own page as the shared Web Host serves it, ' +
    'the address the page was at, the control that was used, what was expected, what the page showed, and what an independent Agent or Infra MCP connection read from the same run. ' +
    'A step is written here only if every one of its checks passed when the screenshots were taken.', '',
    'Screenshots do not prove that controls work. The same flows are asserted, without screenshots, by the browser acceptance (`' + TESTS + '`), the real-MCP check (`tests/mcp/workflows.cjs`) and the App-only tests; ' +
    'each step names the acceptance checks that cover it.', '', '## Capture', '');
  table(['Item', 'Value'], [['App', '`' + record.app_id + '` ' + record.app_version], ['App code', 'commit `' + record.code_commit + '`; the App\'s code, page and data are unchanged since'],
    ['Host', record.host + ', public runtime ' + record.runtime_version], ['Browser', record.browser + ' (Playwright), Node.js ' + record.node],
    ['Viewport', record.viewport + '; device scale factor ' + record.device_scale_factor], ['Browser time zone', '`' + record.browser_time_zone + '`, deliberately not the carrier\'s; every time shown comes from the App'],
    ['Captured on', record.captured_on], ['Browser errors', 'None. The capture stops on any script error or content-security violation, and this index is written only after every check passed'], ['Marks', 'The outlined area is the control used or the result to look at. The label in the corner is the step number.'],
    ['Reference screenshots, service pages', refs.manual.captured_by + ' Captured on ' + refs.manual.captured_on + '. ' + refs.manual.image],
    ['Reference screenshots, products in use', refs.in_use.captured_by + ', on ' + refs.in_use.captured_on + ' (' + refs.in_use.browser + '). Each is listed below with its address, what is masked and the workflow it is matched with.']]);
  L.push('Reproduce from the repository root: `node apps/parcel-delivery-manager/tests/web/evidence.cjs` (Node.js 20 or later, `npm ci && npx playwright install chromium`).', '');

  L.push('## Screenshot pairs', '',
    'Reference beside implementation, for the main page of each GUI workflow, as the GUI standard asks. The one page of the products in use that opens without an account is measured; the screens behind a sign-in are N/A for the measurement, with the reason, ' +
    'and are compared by eye with the pictures the carriers publish of them or, where there is none, with the carriers\' service pages. Where the screen itself could not be captured, the reference column says N/A and names the alternative proposed. ' +
    'Sources, dates and masking: [The products in use](#the-products-in-use) and [Screens recorded as N/A](#screens-recorded-as-na); the measurement: [layout/README.md](layout/README.md).', '');
  const notAvailable = id => na.screens.find(x => x.id === id);
  table(['Page or state', 'Workflows', 'Reference screenshot', 'Implementation screenshot', 'Layout', 'Differences, with the lowest rows of the layout table'],
    refs.screenshot_pairs.map(row => {
      const missing = row.reference_na && notAvailable(row.reference_na);
      const reference = row.reference.length
        ? row.reference.map(pictureLink).join(', ') + (missing ? '<br>Published pictures of the phone app. The signed-in web page is N/A: see [Screens recorded as N/A](#screens-recorded-as-na)' : '')
        : 'N/A: ' + missing.reason.charAt(0).toLowerCase() + missing.reason.slice(1) + '<br>Proposed alternative, by eye: ' + missing.alternative.map(pictureLink).join(', ');
      const pair = row.layout && plan.pairs.find(x => x.name === row.layout);
      const implemented = row.implemented.map(i => link(stepOf(i).w, i[1])).join(', ') + (pair && complete ? '; [the pair\'s picture](' + reportShot('app', candidate, pair.name) + ')' : '');
      const layout = pair ? (score(pair.name) || 'Not scored') : 'N/A: ' + row.layout_na;
      const differences = (pair && score(pair.name) ? 'Lowest rows: ' + lowest(pair.name).join('; ') + '. ' : '') + row.differences;
      return ['**' + row.state + '**', row.workflows.join(', '), reference, implemented, layout, differences];
    }));

  L.push('## Delivery evidence index', '');
  table(['Workflow', 'Scope and pinned versions', 'Reference screenshots', 'Implemented sequence', 'Business and MCP tests', 'Dependency result', 'Date report', 'Verdict and remaining gap'],
    [...core.map(w => ['**' + w.id + '** ' + w.title, 'Required; App ' + record.app_version + ', runtime ' + record.runtime_version, [...inUseFor(w.id).map(useLink), ...forWorkflow(w.id).map(refLink)].join(', ') + '. ' + measuredLayout(w.id),
      link(w, 1) + ' to ' + link(w, w.steps.length) + ', ' + w.steps.length + ' steps', '`tests/' + w.id.toLowerCase() + '-*.test.cjs`, `tests/mcp/workflows.cjs`, `' + TESTS + '`', 'N/A: no App dependency is declared', 'N/A',
      'Implemented sequence passed. ' + (inUseFor(w.id).length ? 'Compared with ' + inUseFor(w.id).length + ' screen' + (inUseFor(w.id).length > 1 ? 's' : '') + ' of the products in use and with the service pages.' : 'Compared with the service pages; no screen of the products in use could be captured for it.') +
        (naFor(w.id).length ? ' Behind a sign-in, ' + naFor(w.id).length + ' screen' + (naFor(w.id).length > 1 ? 's are' : ' is') + ' N/A, with an alternative proposed for the reviewer to agree: see "Screens recorded as N/A".' : '')]),
    ...data.map(w => ['**' + w.id + '** ' + w.title, 'Added delivery work; dataset in `fixtures/history`', 'N/A', link(w, 1) + ' to ' + link(w, w.steps.length), '`tests/history.test.cjs`, `tests/mcp/workflows.cjs`', 'N/A',
      '[docs/data-coverage.md](../docs/data-coverage.md)', 'Passed']),
    ...review.map(w => ['**' + w.id + '** ' + w.title, FOLLOW_UP[w.id].scope, 'N/A', link(w, 1) + ' to ' + link(w, w.steps.length) + ', ' + w.steps.length + ' steps', FOLLOW_UP[w.id].tests, 'N/A', 'N/A', 'Passed'])]);

  L.push('## Reference comparison', '',
    'The approved proposal cites ' + (refs.manual.pages.length + refs.not_captured.length) + ' public UPS and FedEx pages as its workflow references. ' + refs.manual.pages.length +
    ' of them were captured by the author, by hand in an ordinary browser window and not signed in, on ' + refs.manual.captured_on + '. ' +
    'Those pages describe the services. Screens of the products in use are added below: ' + inUse.filter(x => x.kind === 'live').length + ' that opens without an account, captured live and measured, and ' +
    inUse.filter(x => x.kind === 'published').length + ' pictures the carriers publish of the screens behind a sign-in. ' +
    'A reference is a comparison of workflow and structure: no branding or wording was copied, and the differences below are deliberate.', '');
  table(['Workflow', 'Reference', 'What the reference shows', 'Implemented', 'Layout', 'Same', 'Intentionally different'],
    core.map(w => { const c = COMPARISON[w.id]; return ['**' + w.id + '** ' + w.title, [...inUseFor(w.id).map(useLink), ...forWorkflow(w.id).map(refLink)].join('<br>'), c.reference, c.implemented.map(n => link(w, n)).join(', '), measuredLayout(w.id).replace(/^Measured layout: /, ''), c.same, c.differs]; }));

  // The products in use: each screen with where it comes from, beside the implemented page it is matched with.
  L.push('### The products in use', '',
    'Captured by ' + refs.in_use.captured_by.replace(/^An/, 'an') + ', on ' + refs.in_use.captured_on + ', with ' + refs.in_use.browser + '. Two kinds, and each screen says which it is:', '',
    '- **Live page.** A screen of the product that opens without an account, captured as the site served it. It is also the reference side of the [layout comparison](#layout-comparison).',
    '- **Published picture.** A picture of a signed-in screen that the carrier itself publishes, here in the App Store listing of its app. It is kept as the listing showed it that day in a window 1280 px wide, ' +
      'not as the publisher\'s file, whose address is given. It is compared by eye; a picture cannot be measured.', '');
  table(['Screen', 'Kind', 'Product and address', 'Captured', 'Masking', 'Workflows', 'Implemented', 'Layout'],
    inUse.map(x => ['**' + x.screen + '**<br>' + (x.picture ? useLink(x) : '`' + x.id + '`, not captured'), x.kind === 'live' ? 'Live page' : 'Published picture',
      x.product + '<br><' + x.url + '>' + (x.published_picture ? '<br>The publisher\'s file: <' + x.published_picture + '>' : ''), refs.in_use.captured_on + ', ' + refs.in_use.captured_by.replace(/^An /, 'an '),
      x.masking + (x.note ? ' ' + x.note : ''), x.workflows.join(', '), x.implemented.map(i => link(stepOf(i).w, i[1])).join(', '),
      x.kind === 'live' ? (score(x.layout_pair) ? '[' + score(x.layout_pair) + '](layout/report/index.html), pair `' + x.layout_pair + '`' : 'Not scored') : 'N/A: a picture of a signed-in screen; a picture cannot be measured']));
  for (const x of inUse.filter(x => x.picture)) {
    const {w, s: step} = stepOf(x.implemented[0]);
    L.push('#### ' + x.screen, '', '**Reference shows.** ' + x.shows, '', '**Alike.** ' + x.alike, '', '**Intentionally different.** ' + x.differs, '');
    table(['Reference: ' + x.product, 'This App: ' + w.id + '.' + step.n + ' ' + step.title + ', `' + step.address + '`'], [['![' + x.id + '](' + x.picture + ')', '![' + w.id + '.' + step.n + '](' + step.screenshot + ')']]);
  }
  L.push('### Screens recorded as N/A', '', na.rule, '', na.review, '', na.proposed, '');
  table(['Screen', 'Why N/A', 'Alternative proposed, compared by eye', 'Implemented'],
    na.screens.map(x => ['**' + x.screen + '**', x.reason, x.alternative_note + ' ' + x.alternative.map(pictureLink).join(', '), x.implemented.map(i => link(stepOf(i).w, i[1])).join(', ')]));
  L.push('### Service pages, captured by hand', '');
  for (const page of refs.manual.pages) {
    L.push('**' + page.product + '** · <' + page.url + '> · cited in the ' + page.cited_in + ' · captured ' + refs.manual.captured_on, '');
    for (const c of page.captures) L.push('`' + c.file + '`' + (c.workflows.length ? ' (' + c.workflows.join(', ') + ')' : '') + ': ' + c.shows, '', '![' + c.file + '](reference/' + c.file + ')', '');
  }
  if (refs.not_captured.length) {
    L.push('### Cited pages without a screenshot', '');
    table(['Page', 'Cited in', 'Why'], refs.not_captured.map(r => ['<' + r.url + '><br>' + r.product, r.cited_in, r.reason]));
  }
  L.push('### What an automated session can open', '', 'On ' + refs.automated.tried_on + ' an automated session (' + refs.automated.browser + ') asked for each page. `scripts/probe-references.cjs` records what came back. ' +
    'None of the pages the proposal cites opened, which is why the author captured them by hand:', '');
  table(['Cited page', 'What an automated session got'], refs.automated.results.map(r => ['<' + r.url + '><br>' + r.product, r.observed.replace(/\|/g, '/')]));
  L.push('The same session asked for the pages where the products can be seen in use, and for the carriers\' listings of their apps. The tracking pages and the UPS location finder did not open; the three that did are what the screens under "The products in use" were captured from:', '');
  table(['Page', 'What an automated session got'], refs.automated.also.map(r => ['<' + r.url + '><br>' + r.product, r.observed.replace(/\|/g, '/')]));
  L.push('The pictures under `reference/` and the reference picture in `layout/report/shots/` belong to their owners, and the names and logos in them are their trade marks. They are review evidence only, are not part of the runtime package and are not covered by this package\'s licence.', '');

  const measured = name => candidate && candidate[name] && !candidate[name].measurement_error;
  L.push('## Layout comparison', '',
    'The repository\'s `gui-layout-compare` skill (`' + plan.skill + '`) measures in a real browser the structure a page was laid out with, on this App\'s page and on the reference page it corresponds to, ' +
    'and scores each pair from 0 to 1. The files, the commands and what the numbers say are in [layout/README.md](layout/README.md). It supports the comparison above; it says nothing about whether controls work.', '');
  L.push(verdict && scored.length === plan.pairs.length
    ? '**Result: ' + verdict[4] + '.** ' + scored.length + ' of ' + plan.pairs.length + ' pairs scored, average ' + verdict[1] + ' (pass mark ' + verdict[3] + '). The report page is `layout/report/index.html`; GitHub shows an HTML file as source, so open it from a checkout.'
    : '**Result: incomplete.** ' + plan.pairs.filter(pair => measured(pair.name)).length + ' of ' + plan.pairs.length + ' of this App\'s pages are measured ([layout/candidate.json](layout/candidate.json)), at ' + plan.viewport.replace('x', ' by ') +
      ', the viewport of the screenshots below. ' + (reference ? scored.length + ' of ' + plan.pairs.length + ' pairs are scored.' : 'No reference page is measured yet, so no pair has a score.') +
      ' The skill measures a live page or a copy of one saved from a browser.', '');
  table(['Pair', 'Workflows', 'This App\'s page', 'Reference page', 'Score'], plan.pairs.map(pair => ['`' + pair.name + '`', pair.workflows.join(', '), '`' + pair.app_page + '`: ' + pair.app_state + (measured(pair.name) ? '' : ' (not measured)'),
    pair.reference + (pair.source ? ': <' + pair.source + '>, measured live on ' + pair.captured_on : '. Not captured yet'), score(pair.name) ? '**' + score(pair.name) + '**' : 'Not scored']));
  if (complete) {
    L.push('The two pages as they were measured, the reference on the left:', '');
    table(plan.pairs.map(pair => 'Reference, `' + pair.name + '`').concat(plan.pairs.map(pair => 'This App, `' + pair.name + '`')),
      [plan.pairs.map(pair => '![reference ' + pair.name + '](' + reportShot('ref', reference, pair.name) + ')').concat(plan.pairs.map(pair => '![app ' + pair.name + '](' + reportShot('app', candidate, pair.name) + ')'))]);
  }
  L.push('### Pages with no layout pair', '', 'A page is left out of both measurement lists when its counterpart cannot be opened without an account or a real parcel. Such a page is compared in words and by picture above, not by this measurement.', '');
  table(['This App\'s page', 'Workflows', 'Counterpart in the reference products', 'Layout'], plan.not_applicable.map(x => [x.page, x.workflows.join(', '), x.counterpart, 'N/A: ' + x.reason]));

  for (const w of record.workflows) {
    L.push('## ' + w.id + ' · ' + w.title, '');
    table(['Item', 'Value'], [['Account', w.account], ['Starting data', /^R/.test(w.id) ? w.seed + '; run clock: ' + w.clock : '`' + w.seed + '`, run clock `' + w.clock + '`'], ['Runs', [...new Set(w.steps.map(s => '`' + s.run + '`'))].join(', ')]]);
    for (const s of w.steps) {
      L.push('### ' + w.id + '.' + s.n + ' ' + s.title, '', '**Address.** `' + s.address + '`', '', '**Action.** ' + s.action, '', '**Expected.** ' + s.expected, '', '**Observed on the page.**', '', ...s.observed.map(x => '- ' + x), '',
        '**State read independently.**', '', ...s.state.map(x => '- ' + x), '');
      if (s.tests.length) L.push('**Acceptance checks.** ' + s.tests.map(x => '"' + x + '"').join('; ') + ' in `' + TESTS + '`.', '');
      L.push('![' + w.id + '.' + s.n + ' ' + s.title + '](' + s.screenshot + ')', '');
    }
  }
  fs.writeFileSync(path.join(out, 'README.md'), L.join('\n'));
}
module.exports = {write};
if (require.main === module) write();
