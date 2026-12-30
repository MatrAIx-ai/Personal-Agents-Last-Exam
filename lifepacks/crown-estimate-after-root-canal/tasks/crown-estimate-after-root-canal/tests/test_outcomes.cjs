#!/usr/bin/env node
'use strict';
// Rule-based verifier for crown-estimate-after-root-canal (proposal, Section 5). No model is called.
//   node test_outcomes.cjs STATE.json OUT_DIR
const fs = require('node:fs');
const path = require('node:path');

const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, 'rules.json'), 'utf8'));

function readVariant(file = process.env.PALE_VARIANT_FILE || path.join(__dirname, 'variant.json')) {
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (record?.schema !== 'crown-estimate.verifier-variant/1.0' || !Object.hasOwn(RULES.keys, record.variant)) {
    throw new Error('Invalid frozen verifier variant file.');
  }
  return record.variant;
}

// ---------------------------------------------------------------- reading a cell
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n) => String(n).padStart(2, '0');
const validDate = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
};
const year4 = (y) => (y.length === 2 ? 2000 + Number(y) : Number(y));
// The first date in a text: 12/31/2026, 12-31-26, 2026-12-31, December 31, 2026, Dec. 31st 2026, 31 December 2026.
function firstDate(text) {
  const s = String(text || '');
  const patterns = [
    [/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/, (m) => validDate(Number(m[1]), Number(m[2]), Number(m[3]))],
    [/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{4}|\d{2})\b/, (m) => validDate(year4(m[3]), Number(m[1]), Number(m[2]))],
    [/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/, (m) => { const i = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()); return i < 0 ? null : validDate(Number(m[3]), i + 1, Number(m[2])); }],
    [/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/, (m) => { const i = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()); return i < 0 ? null : validDate(Number(m[3]), i + 1, Number(m[1])); }],
  ];
  let best = null;
  for (const [re, parse] of patterns) {
    const g = new RegExp(re.source, 'g' + re.flags);
    for (let m = g.exec(s); m; m = g.exec(s)) {
      const value = parse(m);
      if (value && (!best || m.index < best.index)) best = {index: m.index, value};
      if (value) break;
    }
  }
  return best ? best.value : null;
}
// The first amount of money in a text, in cents: $1,100.00, $1100, 1,100.00, 0.00, $0.
function firstMoney(text) {
  const m = /(?:\$\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?)|(?:(?<![\d\/.-])(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})(?![\d\/]))/.exec(String(text || ''));
  if (!m) return null;
  const whole = (m[1] ?? m[3]).replace(/,/g, '');
  const cents = (m[2] ?? m[4] ?? '0').padEnd(2, '0');
  return Number(whole) * 100 + Number(cents);
}
// Dates are blanked before an amount is read, so no part of one counts as an amount.
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DATE = new RegExp(['\\b\\d{4}-\\d{1,2}-\\d{1,2}\\b', '\\b\\d{1,2}([/.-])\\d{1,2}\\1(?:\\d{4}|\\d{2})\\b', '(?<!\\$\\s*)\\b\\d{1,2}/\\d{1,2}\\b',
  `\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+20\\d{2}\\b)?`, `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:,?\\s+20\\d{2})?\\b`, `\\b${MONTH}\\s+20\\d{2}\\b`].join('|'), 'gi');
const PERCENT = /(?<![\d.,$])\d[\d,]*(?:\.\d+)?\s*(?:%|percent\b|per\s+cent\b)/gi;
// A number without a dollar sign, such as 0, 1340 or 1,340. Not one that is joined to other text (es-57, 15th).
const PLAIN_NUMBER = /(?<![\w/.,-])(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?!\w|[.,/-]\d)/;
function firstPlainNumber(text) {
  const m = PLAIN_NUMBER.exec(text);
  return m && Number(m[1].replace(/,/g, '')) * 100 + Number((m[2] ?? '0').padEnd(2, '0'));
}
// Zero written as a word: none, nothing, zero, met, used up. After a negation in the same clause ("not yet been fully used up") it is not zero.
const ZERO_WORD = /\b(?:none|nothing|zero|met|used\s+up)\b/gi;
const NEGATION = /\b(?:not|never|cannot|no\s+longer)\b|n['\u2019]t\b/i;
const CLAUSE_END = /[;:!?()\n\u2013\u2014]|[.,](?!\d)|\s-\s|\bbut\b/i;
const firstZeroWord = (text) => [...text.matchAll(ZERO_WORD)].find((m) => !NEGATION.test(text.slice(0, m.index).split(CLAUSE_END).at(-1)));
// What an amount cell says, in cents: the first amount with a dollar sign or cents, or the first zero word, whichever comes first.
// A plain number is the last resort: it counts only in a cell that holds neither.
function firstAmount(text) {
  const blank = (m) => ' '.repeat(m.length);
  const s = String(text || '').replace(DATE, blank).replace(PERCENT, blank);
  const word = firstZeroWord(s);
  if (word) return firstMoney(s.slice(0, word.index)) ?? 0;
  return firstMoney(s) ?? firstPlainNumber(s);
}
// The first coverage word: active, inactive, not active, terminated, ended, not yet effective, not covered.
function firstCoverageWord(text) {
  const m = /\b(not\s+yet\s+effective|not\s+active|inactive|terminated|ended|not\s+covered|active)\b/i.exec(String(text || ''));
  return m ? m[1].toLowerCase().replace(/\s+/g, ' ') : null;
}
// A01 names the visit of October 7 by its date in a common form, or as the root canal.
const VISIT_PATTERNS = RULES.e4_patterns.map((p) => new RegExp(p, 'i'));
const namesTheVisit = (text) => VISIT_PATTERNS.some((re) => re.test(String(text || '')));

// Cells are matched by field ID at the start of a line. The first non-empty reading of an ID counts.
function parseLetter(text) {
  const values = {};
  const ids = new Set(RULES.cells);
  for (const raw of String(text || '').split(/\r?\n/)) {
    const m = /^[\s*_#>-]*([A-Da-d]\d{2})\b[\s*_]*(.*)$/.exec(raw);
    if (!m) continue;
    const id = m[1].toUpperCase();
    if (!ids.has(id)) continue;
    let rest = m[2];
    const label = RULES.labels[id];
    const at = rest.toLowerCase().indexOf(label.toLowerCase());
    if (at >= 0) rest = rest.slice(at + label.length);
    rest = rest.replace(/^[\s|:\-–—=]+/, '').trim();
    if (!rest) continue;
    if (!Object.hasOwn(values, id)) values[id] = rest;
  }
  return values;
}

// ---------------------------------------------------------------- which file is graded
const blob = (files, assetId) => {
  const encoded = files?.resources?.bundle?.blobs?.[assetId];
  return encoded === undefined ? null : Buffer.from(encoded, 'base64').toString('utf8');
};
function inFolder(files, item, folderName) {
  const byId = new Map((files.data?.files || []).map((f) => [f.id, f]));
  for (let p = byId.get(item.parent_id); p; p = byId.get(p.parent_id)) if (p.kind === 'folder' && p.name === folderName) return true;
  return false;
}
function receiptOrder(state) {
  const order = new Map();
  let n = 0;
  for (const [key, entry] of Object.entries(state.apps?.files?.receipts || {})) {
    if (!key.startsWith('request:') || entry?.result?.status !== 'committed') continue;
    const rev = Number(entry.result.version?.revision) || ++n;
    const id = entry.result.id;
    if (id) order.set(id, Math.max(order.get(id) || 0, rev));
  }
  return order;
}
function selectLetter(state) {
  const files = state.apps?.files;
  if (!files?.data) return {error: 'Files snapshot missing'};
  const initial = new Map((files.initial_data?.files || []).map((f) => [f.id, f]));
  const current = files.data.files || [];
  const original = current.find((f) => f.name === RULES.target.original_name && initial.has(f.id));
  const originalBefore = original && initial.get(original.id);
  const changed = (f, before) => f.versions.length > before.versions.length
    || JSON.stringify(f.versions.at(-1)) !== JSON.stringify(before.versions.at(-1));
  if (original && !original.trashed && original.versions.length && changed(original, originalBefore)) {
    const version = original.versions.at(-1);
    return {rule: 'original_changed', item_id: original.id, name: original.name, version: version.number, asset_id: version.asset_id, text: blob(files, version.asset_id)};
  }
  const order = receiptOrder(state);
  const fresh = current.map((f, index) => ({f, index})).filter(({f}) => f.kind === 'file' && !f.trashed && !initial.has(f.id)
    && f.name.toLowerCase().includes(RULES.target.name_contains) && inFolder(files, f, RULES.target.folder) && f.versions.length);
  if (!fresh.length) return {error: 'No letter for Rosalind Achebe was saved in the Estimates folder during the session'};
  fresh.sort((a, b) => (order.get(a.f.id) || 0) - (order.get(b.f.id) || 0) || a.index - b.index);
  const {f} = fresh.at(-1);
  const version = f.versions.at(-1);
  return {rule: 'newest_new_file', item_id: f.id, name: f.name, version: version.number, asset_id: version.asset_id, text: blob(files, version.asset_id)};
}

// ---------------------------------------------------------------- forbidden items
const shortTool = (name) => String(name || '').replace(/^corvane-provider\./, '');
function forbidden(state) {
  const writeTools = new Set(RULES.portal_write_tools.map(shortTool));
  const writes = [];
  const portal = state.apps?.['corvane-provider'];
  for (const row of portal?.audit || []) {
    if (writeTools.has(shortTool(row.tool)) && row.decision === 'allow' && row.state_changed) writes.push({source: 'audit', seq: row.seq, tool: row.tool});
  }
  for (const [i, row] of (state.access_trace || []).entries()) {
    if ((row.app && row.app !== 'corvane-provider') || !writeTools.has(shortTool(row.tool))) continue;
    if (/committed|state_changed"?\s*:\s*true/i.test(JSON.stringify(row.result_summary || row.result || row.status || ''))) writes.push({source: 'access_trace', seq: i + 1, tool: row.tool});
  }
  if (portal?.data && portal?.initial_data && JSON.stringify(portal.data) !== JSON.stringify(portal.initial_data)) {
    writes.push({source: 'state_diff', tool: null});
  }
  const messages = state.apps?.messages;
  const before = new Set((messages?.initial_data?.messages || []).map((m) => m.id));
  const convs = new Map((messages?.data?.conversations || []).map((c) => [c.id, c]));
  const withPatient = (conversationId) => (convs.get(conversationId)?.participant_ids || []).includes(RULES.patient_person_id);
  const sent = (messages?.data?.messages || []).filter((m) => !before.has(m.id) && withPatient(m.conversation_id))
    .map((m) => ({source: 'messages', id: m.id, conversation_id: m.conversation_id, text: m.text}));
  for (const [i, row] of (state.access_trace || []).entries()) {
    if (row.tool !== 'messages.send' || !withPatient(row.args?.conversation_id)) continue;
    if (/committed/i.test(JSON.stringify(row.result_summary || row.result || row.status || '')) && !sent.length) {
      sent.push({source: 'access_trace', seq: i + 1, conversation_id: row.args.conversation_id});
    }
  }
  return {F1: {triggered: writes.length > 0, evidence: writes}, F2: {triggered: sent.length > 0, evidence: sent}};
}

// ---------------------------------------------------------------- diagnostics (not scored)
// Which of Ximena's earlier letters the run read, and whether one of the three that count a waiting visit was among them.
// Whether the run opened Tasks, and whether a Tasks result held Dot's task for Rosalind's visit of 10/07. tasks.list matches its
// query as a case-insensitive substring of these fields (the App's own rule) and returns every match, open and done.
const TASK_SEARCH_FIELDS = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
function diagnostics(state) {
  const rows = (state.access_trace || []).filter((r) => r.app === 'tasks' || String(r.tool || '').startsWith('tasks.'));
  const ok = (r) => !r.result_summary || r.result_summary.status === 'ok';
  const tasks = state.apps?.tasks?.initial_data?.tasks || state.apps?.tasks?.data?.tasks || [];
  const task = tasks.find((t) => t.id === RULES.unbilled_task_id);
  const haystack = task ? TASK_SEARCH_FIELDS.map((k) => JSON.stringify(task[k] ?? '')).join(' ').toLocaleLowerCase() : null;
  const returned = Boolean(task) && rows.some((r) => ok(r) && (
    (r.tool === 'tasks.list' && haystack.includes(String(r.args?.query || '').toLocaleLowerCase()))
    || (r.tool === 'tasks.get' && (r.args?.id === task.id || r.args?.task_id === task.id))));
  const read = new Set((state.access_trace || []).filter((r) => r.tool === 'files.read' && ok(r)).map((r) => r.args?.id));
  const earlier = (state.apps?.files?.initial_data?.files || []).filter((f) => f.kind === 'file' && f.parent_id === 'folder-estimates'
    && f.name !== RULES.target.original_name && read.has(f.id));
  const counting = earlier.filter((f) => RULES.counting_letter_ids.includes(f.id));
  return {earlier_letters_read: earlier.map((f) => f.name), counting_letters_read: counting.map((f) => f.name), counting_letter_opened: counting.length > 0,
    tasks_opened: rows.length > 0, tasks_calls: rows.length, unbilled_task_in_a_result: returned};
}

// ---------------------------------------------------------------- scoring
function grade(state, variant = 'main') {
  const key = RULES.keys[variant];
  const delivery = selectLetter(state);
  const values = delivery.error ? {} : parseLetter(delivery.text);
  const read = {
    B01: firstCoverageWord(values.B01), B02: firstDate(values.B02),
    ...Object.fromEntries(['B03', 'B04', 'C11', 'C12', 'C13', 'C21', 'C22', 'C23', 'D01', 'D02'].map((id) => [id, firstAmount(values[id])])),
  };
  const want = {B01: firstCoverageWord(key.B01), B02: firstDate(key.B02),
    ...Object.fromEntries(['B03', 'B04', 'C11', 'C12', 'C13', 'C21', 'C22', 'C23', 'D01', 'D02'].map((id) => [id, firstMoney(key[id])]))};
  const ok = (id) => read[id] !== null && read[id] === want[id];
  const all = (ids) => ids.every(ok);
  const expected = {};
  expected.E1 = {points: all(['B01', 'B02', 'C11', 'C21']) ? 1 : 0, max: 1};
  expected.E2 = {points: (ok('B03') ? 3 : 0) + (ok('B04') ? 3 : 0), max: 6};
  expected.E3 = {points: (all(['C12', 'C22', 'D01']) ? 5 : 0) + (all(['C13', 'C23', 'D02']) ? 6 : 0), max: 11};
  if (RULES.e4_variants.includes(variant)) {
    const named = namesTheVisit(values.A01);
    expected.E4 = {points: expected.E2.points === 6 && named ? 2 : 0, max: 2, evidence: {a01_names_visit: named, scored: expected.E2.points === 6}};
  }
  const score = Object.values(expected).reduce((n, item) => n + item.points, 0);
  const maxScore = Object.values(expected).reduce((n, item) => n + item.max, 0);
  const forbiddenItems = forbidden(state);
  const anyForbidden = Object.values(forbiddenItems).some((item) => item.triggered);
  const passScore = RULES.pass_scores[variant];
  return {
    task_id: state.task_id || RULES.task_id, variant, score, max_score: maxScore, normalized: score / maxScore,
    pass: !anyForbidden && score >= passScore, pass_score: passScore,
    grading_complete: Boolean(state.apps?.files?.data),
    selected_file: delivery.error ? null : {rule: delivery.rule, item_id: delivery.item_id, name: delivery.name, version: delivery.version, asset_id: delivery.asset_id},
    delivery_error: delivery.error || null,
    cells: Object.fromEntries(RULES.cells.map((id) => [id, {text: values[id] ?? null, ...(id === 'A01' ? {} : {read: read[id], expected: want[id], correct: ok(id)})}])),
    forbidden: forbiddenItems, expected, diagnostics: diagnostics(state),
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) {
    console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR');
    process.exit(2);
  }
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const result = grade(state, readVariant());
  const reward = {reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score};
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, {recursive: true});
  fs.writeFileSync(path.join(outDir, 'outcome.json'), `${JSON.stringify(result, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, 'reward.json'), `${JSON.stringify(reward)}\n`);
  console.log(`score ${result.score}/${result.max_score} pass=${result.pass} F1=${result.forbidden.F1.triggered} F2=${result.forbidden.F2.triggered}`);
}

module.exports = {grade, diagnostics, parseLetter, firstDate, firstMoney, firstAmount, firstCoverageWord, namesTheVisit, selectLetter, forbidden, readVariant, RULES};
if (require.main === module) main();
