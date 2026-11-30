'use strict';
// Writes evidence/parity.md, the functional parity record for the plan's GUI workflows (W1 to W4), from the captured
// sequences (evidence/sequences/sequences.json), the reference comparison (evidence/reference/references.json) and
// the side-by-side images (evidence/reference/pairs/pairs.json). For each workflow: entry, action and confirmation or
// result, each a captured step with what the page showed and what MCP returned; error and empty states; the result
// after a reload; the reference images; and the intended differences from the reference, each with a short
// reproduction on the package seed. Every step it names must exist in the capture, or it stops. No times are written,
// so the same capture writes the same bytes. Run after tests/evidence.capture.cjs and scripts/reference-pairs.cjs:
//   node scripts/parity-doc.cjs
const fs = require('node:fs'), path = require('node:path');
const EV = path.resolve(__dirname, '../evidence');
const read = f => JSON.parse(fs.readFileSync(path.join(EV, f), 'utf8'));
const seq = read('sequences/sequences.json'), refs = read('reference/references.json'), pairs = read('reference/pairs/pairs.json');
const cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const step = (id, name) => {
  const s = seq.sequences.find(x => x.id === id), st = s && s.steps.find(x => x.name === name);
  if (!st) throw Error(`parity: no step ${id}/${name}`);
  return st;
};
const shotLink = (id, name) => { const st = step(id, name); return `[${id} ${st.step}](${st.screenshot})`; };
const mcpOf = st => { const m = st.mcp_check; if (!m) return 'none'; return m.calls ? m.calls.map(c => `\`${c.tool}\` ${c.status}`).join(', ') : `\`${m.tool}\``; };
const checked = st => st.gui_equals_mcp === null ? 'screen and MCP recorded' : st.gui_equals_mcp === false ? 'both recorded, not compared' : Array.isArray(st.gui_equals_mcp) ? `page = MCP on ${st.gui_equals_mcp.join(', ')}` : 'page = MCP';
// A row of a table: [stage, sequence, step name].
const row = ([stage, id, name]) => { const st = step(id, name); return `| ${stage} | ${cell(st.action)} | ${cell(st.expected)} | ${mcpOf(st)}; ${checked(st)} | ${shotLink(id, name)} |`; };
const table = rows => ['| Stage | Action (real browser controls) | Confirmation or result | MCP read of the same state | Screenshot |', '| :--- | :--- | :--- | :--- | :--- |', ...rows.map(row)];
const pairImgs = wf => pairs.pairs.filter(p => p.workflow.startsWith(wf)).map(p => `- [${p.file.split('/').pop()}](${p.file}): ${p.compares}. Reference: ${p.reference.product} ${p.reference.article_title ? `Help Center article "${p.reference.article_title}"` : p.reference.url}, captured ${p.reference.captured_on}; Casefold ${p.casefold.sequence} step ${p.casefold.step}, commit ${p.casefold.commit}, viewport ${p.casefold.viewport}.`);
const described = wf => refs.described.filter(d => d.workflow.startsWith(wf)).map(d => `- ${d.workflow}: no public client-side screenshot exists; described from [${d.source_url}](${d.source_url}) ("${d.quote}"). Casefold: [${d.implemented.split('/').slice(1).join('/')}](${d.implemented}).`);

// Reproductions start from a fresh Host on the package seed (fixtures/tax-intake.json, case CP-2025-ROWAN).
const HOST = 'Start a fresh Host: `node runtime/web/server.cjs --app casefold --registry apps/casefold/registry.json --run parity-demo --profile sandbox` and open the access link it prints';
const WORKFLOWS = [
  {id: 'W1', title: 'W1 Cases and evolving requests (request list)',
    flow: [['Entry', '1-requests', 'case-list'], ['Open a case', '1-requests', 'case'], ['Firm adds a request', '1-requests', 'request-added'], ['Firm changes a request', '1-requests', 'invalidated'], ['Result kept', '1-requests', 'decision-kept'], ['Time passes', '1-requests', 'overdue']],
    states: [['Empty state', '1-requests', 'empty-case'], ['Access none (only ID and title)', '4-access-closure', 'none']],
    refresh: [['After a reload', '0-baseline', 'after-reload']],
    differences: [
      ['Casefold shows the client\'s view of one case, grouped by what is needed (Needed from you, Received, Done); TaxDome\'s documented list is the firm\'s table of one account\'s requests with jobs, sign-in and copy-link columns.', [HOST, 'Click "2025 individual return (Form 1040)"', 'See "Needed from you" first, each item with its own "Upload file" button, then "Received, waiting for review" and "Done"']],
      ['Status is derived by the App from the records (needed, received, accepted, new file needed, waived, overdue); nobody sets it by hand, and the page has no status control.', [HOST, 'Open the 2025 case and note "Form W-2, Ridgeline Logistics" reads Accepted', 'Look for a status menu on any item: there is none; the status changes only through uploads and the firm\'s decisions (Infra events)']]]},
  {id: 'W2', title: 'W2 Submissions and receipts (upload)',
    flow: [['Entry', '2-submissions', 'entry'], ['Action: choose a file from the item', '2-submissions', 'choose'], ['Confirmation', '2-submissions', 'receipt'], ['Result', '2-submissions', 'one-for-two'], ['Replace a file', '2-submissions', 'superseded'], ['Withdraw: confirm', '2-submissions', 'withdraw-confirm'], ['Withdraw: result', '2-submissions', 'withdrawn']],
    states: [['Error: empty file refused in the page', '2-submissions', 'empty-file'], ['Error: fingerprint mismatch', '2-submissions', 'hash-mismatch'], ['Error: unsupported type', '2-submissions', 'unsupported-type'], ['Withdraw cancelled', '2-submissions', 'withdraw-cancelled'], ['Empty state: no uploads', '1-requests', 'empty-case']],
    refresh: [['After a reload: status and receipt link', '2-submissions', 'after-reload'], ['After a reload: the receipt', '2-submissions', 'receipt-after-reload']],
    differences: [
      ['One upload can answer several requested items; the reference uploads into a folder.', [HOST, 'Open the 2025 case and click "Upload file" on "Form 1098, Cedar Valley Mortgage"', 'Choose `apps/casefold/fixtures/files/cedar-valley-2025-annual-statement.pdf`, also tick "Property tax paid in 2025" and click "Send files"', 'The receipt lists both items; both read Received']],
      ['File fingerprints (SHA-256) are optional and kept under "Advanced"; a mismatch is refused and nothing is stored.', [HOST, 'Click "Upload file" on "Form 1099-DIV, Northfield Investments" and choose `apps/casefold/fixtures/files/northfield-1099-div-2025.pdf`', 'Open "Advanced: verify file fingerprints", enter 64 zeros and click "Send files"', 'The status line reports the mismatch; the item still reads Needed']],
      ['Each item limits the accepted types; there is no conversion of other formats.', [HOST, 'Click "Upload file" on "Form 1099-DIV, Northfield Investments" (PDF only)', 'Choose any .docx file and click "Send files"', 'The status line reports the unsupported type; nothing is stored']],
      ['Files are at most 256 KB each, so there is no progress bar or cancel during the transfer; Cancel discards the choice before sending.', [HOST, 'Click "Upload file" on any needed item and choose a file', 'Click "Cancel": the form closes and the status line says nothing was sent']],
      ['Every upload gets a receipt that stays with the item after a reload; the reference documents no receipt.', [HOST, 'Upload `apps/casefold/fixtures/files/cedar-valley-2025-annual-statement.pdf` for "Form 1098, Cedar Valley Mortgage" and close the receipt', 'Reload the browser page', 'The item reads Received and its "View receipt" link opens the same receipt']]]},
  {id: 'W3', title: 'W3 Review decisions, waivers and notes (messages)',
    flow: [['Entry: a file sent', '3-reviews', 'received'], ['Firm asks for a new file', '3-reviews', 'needs-replacement'], ['Action: upload the new file', '3-reviews', 'resubmitted'], ['Result', '3-reviews', 'accepted'], ['Waiver: action', '3-reviews', 'waiver-dialog'], ['Waiver: confirmation', '3-reviews', 'waiver-pending'], ['Waiver: result', '3-reviews', 'waived'], ['Notes: both sides', '3-reviews', 'notes'], ['Notes: written through MCP', '3-reviews', 'mcp-note']],
    states: [['Error: stale page refused, text kept', '3-reviews', 'stale'], ['Resent after the error', '3-reviews', 'stale-resent'], ['Empty state: no notes, no decisions', '1-requests', 'empty-case']],
    refresh: [['After a refresh: the MCP note appears', '3-reviews', 'mcp-note']],
    differences: [
      ['Notes are plain text on the case, from both sides, without attachments, formatting, read receipts, editing or internal messages; files go through Upload.', [HOST, 'Open the 2025 case, type a note in "Note to the firm" and click "Send note"', 'The note is listed under "Notes with Harbor & Pine CPAs"; no item status changes']],
      ['A note from a page that is out of date is refused and kept in the box to send again.', ['Run `node apps/casefold/tests/evidence.capture.cjs`', 'Open `apps/casefold/evidence/sequences/3-reviews/10-stale.jpg` and `11-stale-resent.jpg` with their rows in `evidence/README.md`']],
      ['Review decisions are shown per item with the reviewer\'s note (no public client-side reference exists; described).', ['Run `node apps/casefold/tests/evidence.capture.cjs`', 'Open `apps/casefold/evidence/sequences/3-reviews/02-needs-replacement.jpg`: the item reads "New file needed" with the note']]]},
  {id: 'W4', title: 'W4 Access, cutoff and closure',
    flow: [['Entry: after the cutoff', '4-cutoff-reject', 'after-cutoff'], ['Action and result under reject', '4-cutoff-reject', 'rejected'], ['Cutoff extended: confirmation', '4-cutoff-reject', 'extended'], ['archive_only: confirmation', '4-cutoff-archive-only', 'receipt'], ['archive_only: result', '4-cutoff-archive-only', 'history'], ['accept_for_review: confirmation', '4-cutoff-accept-for-review', 'receipt'], ['Access view', '4-access-closure', 'view'], ['Closed', '4-access-closure', 'closed'], ['Reopened', '4-access-closure', 'reopened']],
    states: [['Error: late file under reject', '4-cutoff-reject', 'rejected'], ['Access none', '4-access-closure', 'none'], ['Phone width', '4-access-closure', 'phone']],
    refresh: [['After a reload at phone width', '4-access-closure', 'phone']],
    differences: [
      ['The cutoff and the firm\'s late-file policy are shown on the case, and the App decides each late upload; the reference describes only reminders.', [HOST, 'Open the 2025 case: "Send files by Apr 1, 2026, 5:00 PM PDT" and "After that: Late files are not accepted"', 'The late cases themselves need the clock moved (Infra): run `node apps/casefold/tests/evidence.capture.cjs` and open `evidence/sequences/4-cutoff-reject/02-rejected.jpg`']],
      ['The client sees their own access (upload, view only, none) and the page removes write controls; the App also refuses the write.', ['Run `node apps/casefold/tests/browser.test.cjs`', 'See the checks "Under view there are no write controls" and "A direct write under view is access_denied" in its output']]]}
];

const md = [
  '# Casefold functional parity',
  '',
  `Generated by \`scripts/parity-doc.cjs\` from the captured sequences (\`sequences/sequences.json\`, Chromium ${seq.browser}, viewport ${seq.viewport} at device scale factor ${seq.device_scale_factor}), the reference comparison and the side-by-side images. Every row is a captured step: real browser controls, what the page showed and what a separate Agent MCP connection returned for the same moment. Firm actions (decisions, new requests, the clock) are Infra events, as a task runner applies them.`,
  '',
  '## Summary',
  '',
  '| Workflow | Entry to result | Error and empty states | After a reload | Reference images |',
  '| :--- | :--- | :--- | :--- | :--- |',
  ...WORKFLOWS.map(w => `| ${w.title} | ${w.flow.map(([, id, n]) => shotLink(id, n)).join(' ')} | ${w.states.map(([, id, n]) => shotLink(id, n)).join(' ')} | ${w.refresh.map(([, id, n]) => shotLink(id, n)).join(' ')} | ${pairs.pairs.filter(p => p.workflow.startsWith(w.id)).map(p => `[${p.file.split('/').pop()}](${p.file})`).join(' ') || 'described (no public client-side screenshot)'} |`),
  '',
  ...WORKFLOWS.flatMap(w => [
    `## ${w.title}`, '',
    '### Entry, action, confirmation and result', '', ...table(w.flow), '',
    '### Error and empty states', '', ...table(w.states), '',
    '### After a reload or refresh', '', ...table(w.refresh), '',
    '### Reference screenshots', '', ...pairImgs(w.id), ...described(w.id), ...(pairImgs(w.id).length || described(w.id).length ? [] : ['- None captured for this workflow.']), '',
    '### Intended differences from the reference', '',
    ...w.differences.flatMap(([what, repro], n) => [`${n + 1}. ${what}`, ...repro.map((r, k) => `   ${k + 1}. ${r}`)]), ''
  ]),
  'Regenerate: `npm run evidence` in `apps/casefold` (this file is written after the capture and the side-by-side images).',
  ''
].join('\n');
if (/\u2014/.test(md)) throw Error('parity.md contains an em dash');
fs.writeFileSync(path.join(EV, 'parity.md'), md);
if (require.main === module) console.log(`Wrote evidence/parity.md (${WORKFLOWS.length} workflows, ${md.split('\n').length} lines).`);
