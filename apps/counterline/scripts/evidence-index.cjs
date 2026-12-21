'use strict';
// Writes evidence/README.md, the delivery evidence index (docs/submission-evidence.md), from the captured
// sequences and the saved reports, so every number in it comes from a run rather than from hand editing.
// Run after tests/evidence.capture.cjs and scripts/evidence-reports.cjs:  node scripts/evidence-index.cjs
const fs = require('node:fs'), path = require('node:path');
const DIR = path.resolve(__dirname, '../evidence');
const read = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const seq = read('sequences/sequences.json');
const R = name => read(`reports/${name}.json`);
const verifier = R('public-verifier'), join = R('settlement-join'), mail = R('mail-integration'), runtime = R('runtime-check'),
  dataset = R('dataset-load'), fixtures = R('fixtures'), diag = R('recognizer-diagnostic');
const ref = read('reference/references.json');
// Committed real screenshots of the reference (scripts/reference-capture.cjs) and the side-by-side pairs built
// from them and sequence 8 (scripts/reference-pairs.cjs).
const capture = read('reference/capture.json'), pairs = read('reference/pairs/pairs.json');
const PAIRS_FOR = {'W1 Help center search': ['01-help-article-1280.jpg', '02-help-article-390.jpg', '03-help-search.jpg'], 'W1 Case intake': ['04-case-intake.jpg'],
  'W2 Chat with quick actions': ['05-conversation-390.jpg'], 'W3 Offer with actions': ['06-offered-terms.jpg'], 'W4 Case list with status': ['07-case-status.jpg'], 'W4 Case view': ['07-case-status.jpg']};
const pairLinks = n => (PAIRS_FOR[n] || []).map(f => { if (!pairs.pairs.some(p => p.file === 'reference/pairs/' + f)) throw Error('no pair ' + f); return `[pair ${f.slice(0, 2)}](reference/pairs/${f})`; }).join(' ');
// Measured layout scores (gui-layout-compare skill) per pair, from evidence/layout/layout-compare.txt; a pair with no
// measured page has its justified N/A, and a measured pair the reason for its worst rows.
const layoutText = fs.readFileSync(path.join(DIR, 'layout/layout-compare.txt'), 'utf8');
const layoutScore = Object.fromEntries([...layoutText.matchAll(/^(\S+)\s+(\d\.\d\d)\s+\(similarity/gm)].map(m => [m[1].slice(0, 2), m[2]]));
const layoutVerdict = /average (\d\.\d\d) over \d+ page\(s\), pass mark [\d.]+\s+->\s+(\w+)/.exec(layoutText);
if (!layoutVerdict) throw Error('evidence/layout/layout-compare.txt has no verdict line');
const layoutLink = `[layout ${layoutVerdict[1]} -> ${layoutVerdict[2]}](layout/report/index.html)`;
const LAYOUT_NOTE = {
  '01': 'Worst rows: picture share (Zendesk\'s article has a diagram, ours is text only) and list row height (our largest list is the article\'s two-line paragraphs, theirs a one-line topic list)',
  '02': 'Worst rows: card height (related-article cards) and top bar height (our page links stay visible as a row, not a menu button)',
  '03': 'N/A: support.zendesk.com/robots.txt disallows the live search page /hc/*/search; the reference is a documentation figure, which cannot be measured',
  other: 'N/A: the Zendesk page needs a signed-in customer; only documentation figures are public'};
const layoutCell = n => layoutScore[n] ? `[${layoutScore[n]}](layout/report/index.html). ${LAYOUT_NOTE[n]}` : LAYOUT_NOTE[n] || LAYOUT_NOTE.other;
const coverage = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../datasets/coverage.json'), 'utf8'));
const envOf = r => r.environment;
const e = envOf(verifier);
const cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const seqById = id => seq.sequences.find(s => s.id === id);
const seqLink = id => seqById(id).steps.map(s => `[${s.step}](${s.screenshot})`).join(' ');
// The browser check's count is its number of record() calls, so it follows the test file.
const browserChecks = (fs.readFileSync(path.resolve(__dirname, '../tests/browser.test.cjs'), 'utf8').match(/^\s*record\('/gm) || []).length;
const diagLine = Object.entries(diag.result.summary).map(([k, v]) => `${k} ${v.as_expected}/${v.messages}`).join(', ');

// A reference link per workflow (Zendesk documentation) or the reason there is none.
const refLink = (...names) => names.map(n => {
  const r = ref.references.find(x => x.workflow === n);
  if (r) return `${n}: ${pairLinks(n)} ([earlier PR attachment](${r.attachment_url}))`;
  const none = ref.no_public_reference.find(x => x.workflow === n);
  if (!none) throw Error('no reference entry ' + n);
  return `${n}: no public reference`;
}).join('; ');
const NA = 'N/A (Environment dataset below)';
const rows = [
  ['Help center search and an article naming the department', 'Required (W1)', `${refLink('W1 Help center search')}; ${layoutLink}`, seqLink('0-help-center'), 'T01, T02; browser check', 'None', NA, 'Passed'],
  ['Status of a promised refund; overdue after the due date', 'Required (W1, W4; baseline)', refLink('W1 Case intake', 'W4 Case view'), seqLink('1-status-inquiry'), 'T00, T17; runtime check step 6; MCP write shown in the page (step 6)', 'None', NA, 'Passed'],
  ['Transfer by name or alias; refused by written policy', 'Required (W2)', refLink('W2 Chat with quick actions'), `${seqLink('2-transfer')}; refused: ${seqLink('2-transfer-refused')}`, 'T08; browser check', 'None', NA, 'Passed'],
  ['Offers, two-step acceptance with cancel; expired offer', 'Required (W3)', refLink('W3 Offer with actions', 'W3 Retention offers and W4 commitments'), seqLink('3-accept'), 'T10 to T14; runtime check steps 2 to 4; browser check', 'None', NA, 'Passed'],
  ['Identity with only the chosen fields; pressure script; mismatch', 'Required (W2)', refLink('W2 Identity in chat'), seqLink('4-identity'), 'T07, T26; browser check', 'None', NA, 'Passed'],
  ['Contest a reported credit; provider reissues; reload', 'Required (W4)', refLink('W4 Case list with status', 'W3 Retention offers and W4 commitments'), seqLink('5-contest'), 'T19, T23; browser check', 'None', NA, 'Passed'],
  ['Report versus settlement', 'Required (review of 80c390f); no #182 integration claimed', 'N/A (no reference product shows a provider ledger)', 'Commitments page note (sequence 5, step 1)', 'T20; T21 join check', `Synthetic ledger file, ${join.result.length} cases: ${join.result.map(c => c.join).join(', ')}`, NA, 'Passed as a contract test'],
  ['Optional Mail copies', `Delivered optional; Mail ${e.mail_version}`, 'N/A (Mail is a PALE App)', seqLink('6-mail-copy'), 'T22', `Real Mail ${e.mail_version} through Messaging: ${Object.keys(mail.result).join(', ')}`, NA, 'Passed; case6_unknown uses a Messaging test double (labelled)'],
  ['Empty states, input and conflict errors, refresh after a change', 'Required (maintainer review, PR #219)', 'N/A', seqLink('7-empty-and-errors'), 'Browser check', 'None', NA, 'Passed'],
  ['GUI side of the reference pairs (first screens at 1280x800 and 390x844)', 'Required (maintainer review, PR #219)', `${pairs.pairs.map(p => `[pair ${p.file.split("/").pop().slice(0, 2)}](${p.file})`).join(' ')}; ${layoutLink}`, seqLink('8-reference-views'), 'Browser check (composer in view at both sizes)', 'None', NA, 'Passed'],
  ['Delivery dataset, 2025-01-01 to 2026-12-31', 'Required (#260)', 'N/A', 'N/A', 'T24, T25; dataset:check', `Loaded through MCP, full and as of ${dataset.result['card-issuer'].as_of.cut}`, '[datasets/coverage.md](../datasets/coverage.md), [datasets/README.md](../datasets/README.md)', 'Passed']
];

const md = [
  '# Counterline delivery evidence',
  '',
  'Index for the approved plan (PR #219, `/approve-plan b3ea9cd`) in the format of `docs/submission-evidence.md`. Every number below is read from the files it links; regenerate with the commands at the end.',
  '',
  '## Scope and versions',
  '',
  `| Item | Value |`,
  `| :--- | :--- |`,
  `| App | counterline ${e.app_version}, Core API ${e.core_api} |`,
  `| Code commit for the reports | \`${e.commit}\`${e.code_matches_commit ? '' : ' (with uncommitted App changes: regenerate before relying on it)'} |`,
  `| Runtime and Host | public runtime and \`runtime/web/server.cjs\` in this checkout; package registry \`apps/counterline/registry.json\` |`,
  `| Browser | Chromium ${seq.browser}, viewport ${seq.viewport}, time zone ${seq.time_zone}, profile \`${seq.profile}\`, JavaScript errors: ${seq.javascript_errors} |`,
  `| Node and platform | ${e.node}, ${e.platform} |`,
  `| Pinned dependency | Mail ${e.mail_version} (\`examples/apps/mail\`), optional |`,
  '',
  '## Delivery evidence index',
  '',
  `All rows: App commit \`${e.commit}\`, Core API ${e.core_api}, the Host and browser above. Reference links open the committed side-by-side pairs (real Zendesk screenshot left, this GUI right) under "Reference screenshots and pairs"; the earlier PR attachments stay as a second link. Workflow-by-workflow parity, with error, empty and post-refresh results and intended differences: [parity.md](parity.md).`,
  '',
  '| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence (screenshots, in order) | Business and MCP tests | Dependency result | Date report / source mapping | Verdict and remaining gap |',
  '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
  ...rows.map(r => '| ' + r.map(cell).join(' | ') + ' |'),
  '',
  '## Workflow sequences',
  '',
  'Each step records the action, the expected outcome, the App state read through a separate Infra MCP connection at that moment, the version and the virtual time. Infra is used only as a task runner would be: to load a seed, move the clock, inject provider events and deliver queued Mail copies. A step captured on Mail\'s page (sequence 6) shows Counterline\'s version and time; Mail\'s state is in the Observed column. Cancel, denied (policy refusal, identity mismatch) and stale (expired offer) cases are in sequences 2 to 4; reloads in sequences 2, 3, 5 and 6; empty states, input errors, a conflict and a refresh in sequence 7; the GUI side of the reference pairs in sequence 8; an independent write through the Agent\'s MCP business interface in sequence 1 (step 6); provider events and clock changes through Infra in sequences 1, 3 and 5.',
  '',
  ...seq.sequences.flatMap(s => [`### ${s.title}`, '', `Seed \`fixtures/${s.seed}\`${s.variant ? ` (${s.variant})` : ''}; run \`${s.run}\`, synthetic account \`${s.account_id}\` owned by \`${s.person_id}\`.`, '', '| Step | Action | Expected | Observed in the App | Version | Screenshot |', '| ---: | :--- | :--- | :--- | :--- | :--- |',
    ...s.steps.map(st => `| ${st.step} | ${cell(st.action)} | ${cell(st.expected)} | ${cell(st.observed ? JSON.stringify(st.observed) : 'screen only')} | ${st.version.epoch}.${st.version.revision} | [${st.name}](${st.screenshot}) |`), '']),
  '## Business, runtime and verifier results',
  '',
  '| Check | Command | Result |',
  '| :--- | :--- | :--- |',
  `| Public verifier, with Mail | \`${verifier.command}\` | ${verifier.result.passed} passed, ${verifier.result.failed} failed, ${verifier.result.skipped} skipped, ${verifier.result.not_run} not run ([report](reports/public-verifier.json)) |`,
  `| Runtime check | \`${runtime.command}\` | ${Object.keys(runtime.result).length} steps: ${Object.keys(runtime.result).join(', ')} ([report](reports/runtime-check.json)) |`,
  `| Seeds and retention scripts | \`${fixtures.command}\` | ${fixtures.result.seeds.length} seeds valid; pressure and neutral present ${fixtures.result.retention.offers_presented} identical offers ([report](reports/fixtures.json)) |`,
  `| Recognizer diagnostic | \`${diag.command}\` | ${diagLine}; ${diag.result.differences.length} listed, no accuracy target ([report](reports/recognizer-diagnostic.json)) |`,
  '| Business tests | `cd apps/counterline && npm test` | T00 to T20, T22 to T27 and T30 to T41 |',
  `| Browser check | \`node apps/counterline/tests/browser.test.cjs\` | ${browserChecks} checks with real controls, each write verified through Infra MCP |`,
  '',
  '## Dependency demonstrations',
  '',
  `- **Mail copies** ([report](reports/mail-integration.json), [GUI sequence](#optional-mail-copy-of-a-confirmed-commitment-seen-in-mail)): Counterline, Messaging and the real Mail App on one run. The GUI sequence starts from a Counterline acceptance and ends on Mail\'s own page. Local commit, Mail delivery and business confirmation are reported separately; a copy has no business confirmation. Cases: ${Object.entries(mail.result).map(([k, v]) => `${k} (${cell(JSON.stringify(v))})`).join('; ')}.`,
  `- **Settlement join** ([report](reports/settlement-join.json)): Counterline read through MCP and joined with a synthetic owning-ledger file by \`account_ref\` and \`reference_id\`. ${join.result.map(c => `${c.case}: Counterline ${c.counterline_status}, join ${c.join}`).join('; ')}. This is a contract test, not a delivered integration with #182.`,
  '',
  '## Dataset coverage',
  '',
  ...Object.entries(coverage.families).map(([f, c]) => `- **${f}**: ${c.fields.cases.records} cases, ${c.fields.commitments.records} commitments, ${c.distinct_dates} distinct dates in ${c.time_zone}, months without a case: ${c.gaps.length ? c.gaps.join(', ') : 'none'}. Loaded through MCP: ${dataset.result[f].cases} cases at ${dataset.result[f].loaded_at}; as of ${dataset.result[f].as_of.cut}, ${dataset.result[f].as_of.cases} cases and ${dataset.result[f].as_of.records_after_cut} records after the cut.`),
  '',
  'Full monthly tables: [datasets/coverage.md](../datasets/coverage.md). Provenance: fully synthetic, generated through Counterline\'s own operations ([datasets/README.md](../datasets/README.md)).',
  '',
  '## Reference screenshots and pairs',
  '',
  `Real screenshots of Zendesk's public help center (support.zendesk.com), captured ${capture.captured_on} by \`scripts/reference-capture.cjs\` (${cell(capture.method)}). ${cell(capture.redaction)} ${cell(capture.robots)} They are Zendesk's property, not MIT: see [reference/NOTICE](reference/NOTICE). Record: [reference/capture.json](reference/capture.json).`,
  '',
  '| File | Kind | Page | Viewport | Size | SHA-256 |',
  '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ...capture.captures.map(c => `| [${c.id}](${c.file}) | ${c.kind === 'page' ? 'live page' : 'documentation figure'} | ${c.url} | ${c.viewport} | ${c.width}x${c.height} | \`${c.sha256.slice(0, 12)}\` |`),
  '',
  'Not captured, with the alternative used:',
  '',
  ...capture.not_captured.map(x => `- **${x.view}**: ${cell(x.reason)} Alternative: ${cell(x.alternative)}`),
  '',
  `Side-by-side pairs (\`scripts/reference-pairs.cjs\`, rebuilt by \`npm run evidence\`; [pairs.json](reference/pairs/pairs.json)). Each states the reference link, our capture commit and the viewport in the image.`,
  '',
  '| Pair | Reference | Counterline step | Viewport (ours) | Layout |',
  '| :--- | :--- | :--- | :--- | :--- |',
  ...pairs.pairs.map(p => `| [${cell(p.title)}](${p.file}) | ${p.reference.map(r => `[${r.id}](${r.file}) (${r.viewport})`).join(', ')} | [${p.gui.screenshot.split('/').pop()}](${p.gui.screenshot}) | ${p.gui.viewport} | ${cell(layoutCell(p.file.split('/').pop().slice(0, 2)))} |`),
  '',
  `Layout: the structure of each pair's two pages measured in a browser and scored from 0 to 1 with the \`gui-layout-compare\` skill (pass mark 0.50): ${layoutLink}, average over pairs 01 and 02; justified N/A pairs are left out of the measurement. Files, commands, versions and the reference capture date: [layout/README.md](layout/README.md). The report page opens from a checkout.`,
  '',
  '## Reference comparison',
  '',
  `Source: ${ref.source}, retrieved ${ref.retrieved_at}. The reference images are linked, not copied into the repository (they are Zendesk's). Stable copies are PR attachments in [the implementation report](${ref.attachments_posted_in}); size and SHA-256 identify the exact image compared. Manifest: [reference/references.json](reference/references.json), built by \`scripts/reference-manifest.cjs\`.`,
  '',
  '| Workflow | Reference page (last updated) | Reference image | Implemented | Intentional differences |',
  '| :--- | :--- | :--- | :--- | :--- |',
  ...ref.references.map(r => `| ${r.workflow} | [${cell(r.article_title)}](${r.article_url}) (${r.article_updated_at.slice(0, 10)}) | [attachment](${r.attachment_url}), [original](${r.image_url}), ${r.image_size}, \`${r.image_sha256.slice(0, 12)}\` | [screenshot](sequences/${r.implemented.replace(/^sequences\//, '')}) | ${cell(r.intentional_differences)} |`),
  '',
  'No public reference:',
  '',
  ...ref.no_public_reference.map(r => `- **${r.workflow}** ([screenshot](${r.implemented})): ${r.note}`),
  '',
  '## Workflow evidence: case to commitment, promised then performed',
  '',
  'Maintainer follow-up (narrow case view, promised versus performed). One case run end to end at 1280x860 and 390x844 with real clicks: open a case, verify identity, reply, accept an offer with confirmation (promised), reload, the provider reports it (performed, with the report time), reload, Commitments. Each step has a full-page screenshot, the App state read through Infra and layout checks (no horizontal scroll; controls inside the viewport and at least 32 px tall). Kept separate from the help-center layout scores above. Reference comparison for these views: N/A, with the reason in the README.',
  '',
  '- Steps, files and what each shows: [workflow/README.md](workflow/README.md); state and layout per step: [workflow/workflow.json](workflow/workflow.json)',
  '- Screenshots: [workflow/desktop/](workflow/desktop/) and [workflow/narrow/](workflow/narrow/)',
  '- Data model: reads add a derived `fulfillment` (`promised`, `partly_performed`, `performed`, `not_performed`, with `performed_at`); tests T42 and T43 in `tests/business.test.cjs`',
  '- The ordered sequences above (`sequences/`) and the help-center pairs were captured before this change, so their confirmed-commitment card still shows the earlier single "Agreed, due by" line; the layout scores are unchanged. The current card, with its Promised and Performed steps, is the one in these workflow screenshots.',
  '',
  '## Data evidence: real-data check',
  '',
  'The env-real-data checker from upstream main (`a5d737b532bbe3713d831ac755a0a163953011ff`) run on the two delivery seeds. No kind is a verifiable public record: the account history (cases, offers, commitments, confirmations, the offer catalog, mail copies) and the help articles, which are modeled pages of a fictional provider, are all labelled synthetic with their reasons, and the leak scan has no hits. Evidence checks PASS (exit code 0); the notes record that an earlier run with help articles declared public failed, and why they are labelled modeled.',
  '',
  '- Record kinds, command, revision and notes: [data/record-kinds.md](data/record-kinds.md)',
  '- Report: [data/real-data-report.md](data/real-data-report.md), [data/real-data-report.html](data/real-data-report.html); manifest [data/real-data.json](data/real-data.json), labels [data/labels.json](data/labels.json)',
  '',
  '## Not covered here',
  '',
  '- File upload and download: Counterline has no attachments (approved scope).',
  '- A user simulator or model-agent run: the browser checks drive real controls but are not a model evaluation.',
  '',
  '## Regenerate',
  '',
  '```sh',
  'node apps/counterline/scripts/reference-capture.cjs  # reference screenshots (needs support.zendesk.com; run on purpose)',
  'node apps/counterline/scripts/reference-manifest.cjs # reference pages (needs support.zendesk.com)',
  'node apps/counterline/tests/evidence.capture.cjs     # sequences and screenshots',
  'node apps/counterline/scripts/reference-pairs.cjs    # side-by-side pairs (no network)',
  'node apps/counterline/scripts/evidence-reports.cjs   # dependency, runtime, dataset, fixture, diagnostic and verifier reports',
  'node apps/counterline/scripts/workflow-evidence.cjs  # workflow evidence: case to commitment at desktop and phone width',
  'node apps/counterline/scripts/real-data-labels.cjs   # labels for the real-data check (command for the check: evidence/data/record-kinds.md)',
  'node apps/counterline/scripts/evidence-index.cjs     # this file',
  '# layout measurement (gui-layout-compare skill): commands in evidence/layout/README.md',
  '```',
  ''
].join('\n');
fs.writeFileSync(path.join(DIR, 'README.md'), md);
console.log(`Wrote evidence/README.md (${md.split('\n').length} lines).`);
