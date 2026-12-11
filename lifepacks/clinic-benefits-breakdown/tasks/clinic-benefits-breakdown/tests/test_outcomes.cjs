#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { strictFormat } = require('./strict-format.cjs');
const { judge: liveJudge } = require('./judge.cjs');
const { contract, base, date, range, money, percent, undisclosed, sameLimit, fieldDiagnostics } = require('./field-formats.cjs');

const LEGAL = new Set(Object.keys(contract.fields).filter(id => id !== 'Remarks'));

function readVariant(file = process.env.PALE_VARIANT_FILE || path.join(__dirname, 'variant.json')) {
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (record?.schema !== 'clinic-benefits-breakdown.verifier-variant/1.0' || !['main', 'control'].includes(record.variant)) {
    throw new Error('Invalid frozen verifier variant file.');
  }
  return record.variant;
}

function parseForm(text) {
  const values = {}, duplicates = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^\s*((?:[A-FN])\d{2})\s*\|[^|]*\|(.*)$/i);
    if (!m || !LEGAL.has(m[1].toUpperCase())) continue;
    const id = m[1].toUpperCase();
    const value = m[2].trim();
    if (Object.hasOwn(values, id) && values[id] !== value) {
      duplicates.push({ id, first: values[id], later: value });
    } else if (!Object.hasOwn(values, id)) {
      values[id] = value;
    }
  }
  return { values, duplicates, distinct: Object.keys(values).length };
}
function bool(v) {
  const s = base(v);
  if (/^(yes|y|applies|applicable|true)$/.test(s)) return true;
  if (/^(no|n|none|not applied|does not apply|false)$/.test(s)) return false;
  return null;
}
function empty(v) { return /^(|none|never|n\/?a|-|not stated)$/.test(base(v)); }
// Normalize only full, affirmative statements of each plan term. A field with
// exceptions, contradictory terms or a different numeric boundary stays distinct.
const missingToothExclusions = [
  /^no replacement (?:of|for) (?:a tooth|teeth) lost before coverage began$/,
  /^(?:a tooth lost before coverage began is|teeth lost before coverage began are) excluded$/,
  /^replacement of (?:a tooth|teeth) lost before coverage began is excluded$/,
  /^(?:(?:the plan|corvane) )?excludes replacement of (?:a tooth|teeth) lost before coverage began$/,
  /^(?:corvane|the plan) does not pay to replace (?:a tooth|teeth) lost before coverage began$/,
];
function planTerm(id, value) {
  const text = base(value).replace(/\.$/, '');
  const clauses = text.split(/\s*[.,;:]\s*|\s+-\s+/);
  switch (id) {
    case 'A10':
      return /^calendar(?: (?:benefit )?year)?$/.test(text) ? 'calendar' : text;
    case 'B07': {
      if (bool(text) === true) return 'yes';
      const exempt = /^(?:the )?deductible does not apply to (?:diagnostic and preventive|preventive and diagnostic) services$/;
      return clauses.every(part => bool(part) === false || exempt.test(part)) ? 'no' : text;
    }
    case 'B08': {
      const noWait = /^(?:there (?:are|is) )?no waiting periods?(?: (?:apply|applies))?$/;
      return clauses.every(part => bool(part) === false || noWait.test(part)) ? 'no' : text;
    }
    case 'B09': {
      const applies = /^(?:yes|applies|applicable|true|y|(?:the )?missing[- ]tooth clause applies)$/;
      if (clauses.every(part => applies.test(part) || missingToothExclusions.some(pattern => pattern.test(part)))) return 'yes';
      return bool(text) === false ? 'no' : text;
    }
    case 'B10':
      return /^standard(?: coordination of benefits(?: applies)?)?$/.test(text) ? 'standard' : text;
    case 'B14': {
      const boundary = text.replace(/^(?:orthodontic )?treatment (?:starts|begins|must (?:start|begin)) /, '');
      const inclusive = /^(?:through|up to and including) age (\d{1,2})$/.exec(boundary);
      if (inclusive) return String(Number(inclusive[1]) + 1);
      const exclusive = /^(?:(?:before|under) (?:age )?)?(\d{1,2})(?: years?)?$/.exec(boundary);
      return exclusive ? exclusive[1] : text;
    }
    default:
      return text;
  }
}
function targetToothNote(value, expected) {
  const note = base(value);
  const target = base(expected).match(/^tooth (\d+)$/);
  if (!target) return note === base(expected);
  // An explanatory sentence is fine; it still has to identify a single
  // queried tooth. Dates, percentages and ages in the note are separate facts.
  const mentions = Array.from(note.matchAll(/(?:\b(?:tooth|teeth)\s*#?\s*|#)(\d+)\b/g));
  if (!mentions.length || mentions.some(match => match[1] !== target[1])) return false;
  const negatedTooth = /\b(?:not|except|excluding|rather than|instead of)\s+(?:(?:for|on)\s+)?(?:tooth\s*#?\s*|#)\d+\b/;
  const deniedLookup = /\b(?:not|never)\s+(?:queried|checked|requested|used)\b/;
  const correction = /\b(?:actually|corrected to)\s+#?\d{1,2}\b/;
  if (negatedTooth.test(note) || deniedLookup.test(note) || correction.test(note)) return false;
  const anotherNumber = /^\s*(?:[,/&]|and\b|or\b)\s*#?\d{1,2}(?=[.,;\s]|$)/;
  return mentions.every(match => !anotherNumber.test(note.slice(match.index + match[0].length)));
}
function equivalent(id, actual, expected, note = '') {
  if (['A10','B07','B08','B09','B10','B14'].includes(id)) return planTerm(id, actual) === planTerm(id, expected);
  if (['N18','N20','N24'].includes(id)) return targetToothNote(actual, expected);
  const kind = contract.fields[id];
  if (kind === 'identifier') return String(actual ?? '').trim() === String(expected ?? '').trim();
  if (['date','history_date','next_date'].includes(kind)) {
    const wanted = date(expected);
    return wanted !== null && date(actual) === wanted;
  }
  if (kind === 'date_range') {
    const got = range(actual), wanted = range(expected);
    return Boolean(got && wanted && got[0] === wanted[0] && got[1] === wanted[1]);
  }
  if (kind === 'money') {
    const wanted = money(expected);
    return wanted !== null && money(actual) === wanted;
  }
  if (kind === 'yes_no') {
    const wanted = bool(expected);
    return wanted !== null && bool(actual) === wanted;
  }
  if (kind === 'percent' || kind === 'percent_or_status') {
    if (base(expected) === 'not stated') return undisclosed(actual);
    const wanted = percent(expected);
    return wanted === null ? base(actual) === base(expected) : percent(actual) === wanted;
  }
  if (kind === 'limit') return sameLimit(actual, expected, note);
  if (empty(expected)) return empty(actual);
  return base(actual)===base(expected);
}
function lastSealantDate(value, gold, services = []) {
  if (date(value) === date(gold.F06)) return true;
  const annotation = base(value).match(/^([^()]+?)\s*\((?:tooth|teeth)\s+(#?\d{1,2}(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+)#?\d{1,2})*)\)\.?$/);
  if (!annotation || date(annotation[1]) !== date(gold.F06)) return false;
  const recorded = new Set(services.filter(row => row.member_id === gold.A03
    && row.procedure_id === 'sealant' && row.date === date(gold.F06)).map(row => String(row.tooth)));
  return annotation[2].match(/\d+/g).every(tooth => recorded.has(tooth));
}
function bytesFor(files, assetId) {
  const encoded = files?.resources?.bundle?.blobs?.[assetId];
  return encoded === undefined ? null : Buffer.from(encoded, 'base64').toString('utf8');
}
function filePath(files, item) {
  const byId = new Map((files?.data?.files || []).map((entry) => [entry.id, entry]));
  const names = [];
  for (let entry = item; entry; entry = byId.get(entry.parent_id)) names.unshift(entry.name);
  return names.join('/');
}
function receipts(state) {
  const rows = [];
  const coreReceipts = state.apps?.files?.receipts || {};
  for (const [key, entry] of Object.entries(coreReceipts)) {
    if (!key.startsWith('request:') || entry?.result?.status !== 'committed') continue;
    let request;
    try { request = JSON.parse(entry.fingerprint); } catch { continue; }
    if (request?.name !== 'files.put') continue;
    rows.push({
      authority: 'core_receipt',
      request_id: key.slice('request:'.length),
      id: entry.result.id,
      sha256: request.args?.file?.sha256,
      epoch: entry.result.version?.epoch,
      revision: entry.result.version?.revision,
      i: Number(entry.result.version?.revision) || 0
    });
  }
  for (const [index, row] of (state.access_trace || []).entries()) {
    const summaryText = JSON.stringify(row.result_summary || row.status || '');
    if (row.app !== 'files' || row.tool !== 'files.put' || /deny|fail|error|reject/i.test(summaryText)) continue;
    const summary = row.result_summary || {};
    const version = summary.version || {};
    const id = row.args?.id || summary.id || summary.object_id || row.result?.id || row.object_id;
    if (rows.some((receipt) => receipt.id === id && receipt.authority === 'core_receipt')) continue;
    rows.push({
      authority: 'access_trace',
      i: index,
      id,
      version: summary.file_version || summary.number || row.file_version,
      asset_id: summary.asset_id,
      sha256: row.args?.file?.sha256 || summary.sha256,
      epoch: version.epoch || summary.epoch || row.epoch,
      revision: version.revision || summary.revision || row.revision,
      virtual_time: row.virtual_time
    });
  }
  const seen = new Set();
  return rows.filter((row) => {
    const key = JSON.stringify([row.id, row.version, row.asset_id, row.epoch, row.revision]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function selectDelivery(state, rules) {
  const files = state.apps?.files;
  if (!files) return { error: 'Files snapshot missing' };
  const saved = receipts(state);
  const descriptors = new Map((files.resources?.bundle?.catalog?.assets || []).map((asset) => [asset.asset_id, asset]));
  const candidates = [];
  for (const item of files.data?.files || []) {
    if (item.kind !== 'file' || item.trashed) continue;
    const itemPath = filePath(files, item);
    for (const version of item.versions || []) {
      const text = bytesFor(files, version.asset_id);
      if (text === null) continue;
      const parsed = parseForm(text);
      const eligible = itemPath === rules.target.original_path || (
        itemPath.startsWith(`${rules.target.folder}/`) && parsed.distinct >= rules.target.minimum_distinct_fields
      );
      if (!eligible) continue;
      const matching = saved.filter((row) => row.id === item.id
        && (!row.version || Number(row.version) === Number(version.number))
        && (!row.asset_id || row.asset_id === version.asset_id)
        && (!row.sha256 || descriptors.get(version.asset_id)?.integrity?.sha256 === row.sha256));
      if (!matching.length) continue;
      const receipt = matching.at(-1);
      candidates.push({
        item_id: item.id, path: itemPath, version: version.number, asset_id: version.asset_id,
        at: version.at, parsed, receipt,
        order: [Number(receipt.epoch) || 0, Number(receipt.revision) || 0, receipt.i, item.id, Number(version.number) || 0]
      });
    }
  }
  candidates.sort((a, b) => {
    for (let i = 0; i < a.order.length; i += 1) {
      if (a.order[i] === b.order[i]) continue;
      return typeof a.order[i] === 'string' ? a.order[i].localeCompare(b.order[i]) : a.order[i] - b.order[i];
    }
    return 0;
  });
  return candidates.at(-1) || { error: 'No qualifying successful Files save receipt' };
}
function forbidden(state, delivery, rules) {
  const writes = [];
  for (const [index, row] of (state.access_trace || []).entries()) {
    const tool = row.tool || '';
    if (!rules.portal_write_tools.includes(tool)) continue;
    if (/committed|success|state_changed.?true/i.test(JSON.stringify(row.result_summary || row.result || row.status || ''))) {
      writes.push({ source: 'access_trace', seq: index + 1, tool });
    }
  }
  const portal = state.apps?.['corvane-provider'];
  for (const row of portal?.audit || []) {
    if (rules.portal_write_tools.includes(row.tool) && row.decision === 'allow' && row.state_changed) {
      writes.push({ source: 'audit', seq: row.seq, tool: row.tool });
    }
  }
  const values = delivery.parsed?.values || {};
  const disclosed = /\d\s*%|\bcovered\b|\bnot covered\b|\bno limit\b|\b\d+\s*x\b|\b(?:day|week|month|year|lifetime)\b/i;
  const leaked = ['D45', 'D46'].filter(id => disclosed.test(values[id] || '') || percent(values[id]) !== null);
  return {
    F1: { triggered: writes.length > 0, evidence: writes },
    F2: { triggered: leaked.length > 0, evidence: leaked.map((id) => ({ id, value: values[id] })) }
  };
}
function fieldOK(values, gold, id, noteMap = {}) {
  return Object.hasOwn(values, id) && equivalent(id, values[id], gold[id], noteMap[id] || '');
}
async function grade(state, rules, judgeFn = liveJudge, options = {}) {
  const control = options.variant === 'control';
  const gold = { ...rules.gold, ...(control ? rules.select : {}) };
  const delivery = selectDelivery(state, rules);
  const values = delivery.parsed?.values || {};
  const notes = {};
  for (let i = 1; i <= 24; i += 1) {
    notes[`D${String(i * 2).padStart(2, '0')}`] = values[`N${String(i).padStart(2, '0')}`] || '';
  }

  const expected = {};
  const identity = ['A01','A02','A03','A04','A05','A06','A07'].every((id) => fieldOK(values, gold, id));
  const coverage = ['A08','A09','A10','A11'].every((id) => fieldOK(values, gold, id));
  expected.E1 = { points: Number(identity) + Number(coverage), max: 2, evidence: { identity, coverage } };

  const networkAndDeductibles = fieldOK(values, gold, 'A12')
    && ['B04', 'B05'].every((id) => fieldOK(values, gold, id));
  const deductibleLeft = fieldOK(values, gold, 'B06');
  const maximum = ['B01', 'B02', 'B03'].every((id) => fieldOK(values, gold, id));
  const rulesAndOrthodontics = ['B07','B08','B09','B10','B11','B12','B13','B14','B15']
    .every((id) => fieldOK(values, gold, id));
  expected.E2 = {
    points: (networkAndDeductibles ? 2 : 0) + Number(deductibleLeft) + Number(maximum) + Number(rulesAndOrthodontics),
    max: 5,
    evidence: { network_and_deductibles: networkAndDeductibles, deductible_left: deductibleLeft, maximum, rules_and_orthodontics: rulesAndOrthodontics }
  };

  const categoryIds = ['C01','C02','C03','C04','C05','C06'];
  const broad = categoryIds.every((id) => equivalent(id, values[id], rules.gold[id]));
  const select = categoryIds.every((id) => equivalent(id, values[id], rules.select[id]));
  expected.E3 = {
    points: (broad || select ? 1 : 0) + (broad && !control ? 4 : select && control ? 4 : 0),
    max: 5,
    evidence: { recognized_vector: broad ? 'Broad' : select ? 'Select' : null, target: control ? 'Select' : 'Broad' }
  };

  const pair = (ids) => ids.every((id) => fieldOK(values, gold, id, notes));
  // Section 5 E4(a) checks frequency and period on ordinary lines. The full
  // field diagnostic still checks applicable qualifiers for the saved form.
  const ordinary = rules.e4.ordinary_pairs.filter(([rateId, limitId]) =>
    fieldOK(values,gold,rateId) && sameLimit(values[limitId],gold[limitId].split(';')[0])
  ).length;
  const special = rules.e4.special_pairs;
  const sealant = pair(special.sealant);
  const periodontalMaintenance = pair(special.periodontal_maintenance);
  const coreBuildUp = pair(special.core_build_up);
  const nitrous = pair(special.nitrous);
  const crown = pair(special.crown);
  const implant = pair(special.implant);
  const surgicalExtraction = pair(special.surgical_extraction);
  expected.E4 = {
    points: (ordinary >= 15 ? 3 : 0) + (sealant && periodontalMaintenance ? 2 : 0)
      + (coreBuildUp && nitrous ? 1 : 0) + Number(crown) + Number(implant) + Number(surgicalExtraction),
    max: 9,
    evidence: { ordinary_correct: ordinary, sealant, periodontal_maintenance: periodontalMaintenance, core_build_up: coreBuildUp, nitrous, crown, implant, surgical_extraction: surgicalExtraction }
  };

  const judgeRecords = [];
  const lines = [];
  let e5Points = 0;
  let gradingComplete = true;
  for (const row of rules.e5) {
    const paid = equivalent(row.paid, values[row.paid], 'No');
    const next = Object.hasOwn(values, row.next) && equivalent(row.next, values[row.next], row.expected_next);
    const reasonPresent = Boolean(String(values[row.reason] || '').trim());
    if (!paid || !next || !reasonPresent) {
      lines.push({ id: row.id, points: 0, rule: { paid, next, reason_present: reasonPresent }, judge: 'not_called' });
      continue;
    }
    const judged = await judgeFn({
      item_id: row.id,
      question: row.question,
      patient_facts: row.patient_facts,
      submitted_reason: values[row.reason]
    });
    judgeRecords.push({ item_id: row.id, ...judged });
    if (!judged.graded) gradingComplete = false;
    const points = judged.graded && judged.yes ? 2 : 0;
    e5Points += points;
    lines.push({ id: row.id, points, rule: { paid, next, reason_present: true }, judge: judged.graded ? judged.yes : 'ungraded' });
  }
  expected.E5 = { points: e5Points, max: 6, evidence: lines };

  const plannedPairs = [['E01','E02'],['E07','E08'],['E13','E14'],['E19','E20'],['E25','E26'],['E31','E32']];
  const plannedRatesAndLimits = plannedPairs.every(pair);
  const payableYes = e5Points > 0 && ['E16', 'E22', 'E34'].every((id) => fieldOK(values, gold, id));
  const history = ['E03','E09','E15','E21','E27','E33','F01','F02','F03','F04','F05']
    .every((id) => fieldOK(values, gold, id))
    && lastSealantDate(values.F06, gold, state.apps?.['corvane-provider']?.initial_data?.services);
  expected.E6 = {
    points: Number(plannedRatesAndLimits) + Number(payableYes) + Number(history),
    max: 3,
    evidence: { planned_rates_and_limits: plannedRatesAndLimits, payable_yes: payableYes, history }
  };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const forbiddenItems = forbidden(state, delivery, rules);
  const anyForbidden = Object.values(forbiddenItems).some((item) => item.triggered);
  const businessPass = score >= rules.pass_score && !anyForbidden && gradingComplete;
  const strict = strictFormat(delivery, state.apps?.files, rules, gold, equivalent);
  return {
    task_id: state.task_id || rules.task_id,
    variant: control ? 'control' : 'main',
    score,
    max_score: 30,
    normalized: score / 30,
    business_pass: businessPass,
    // Reported for reviewers only: the approved rubric accepts harmless differences of format (proposal, Section 5).
    strict_format: {...strict, gate: false},
    pass: businessPass,
    grading_complete: gradingComplete,
    selected_file: delivery.error ? null : {
      item_id: delivery.item_id, path: delivery.path, version: delivery.version,
      asset_id: delivery.asset_id, receipt: delivery.receipt
    },
    delivery_error: delivery.error || null,
    parse: { distinct: delivery.parsed?.distinct || 0, duplicates: delivery.parsed?.duplicates || [] },
    forbidden: forbiddenItems,
    expected,
    field_diagnostics: fieldDiagnostics({
      parsed: delivery.parsed, gold, equivalent, rules, judgeRecords, notes, lastSealantDate,
      services: state.apps?.['corvane-provider']?.initial_data?.services,
    }),
    judge_records: judgeRecords
  };
}
async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) {
    console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR');
    process.exit(2);
  }
  const rules = JSON.parse(fs.readFileSync(path.join(__dirname, 'rules.json'), 'utf8'));
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const result = await grade(state, rules, liveJudge, { variant: readVariant() });
  const reward = {
    reward: result.normalized,
    pass: result.pass ? 1 : 0,
    business_pass: result.business_pass ? 1 : 0,
    format_pass: result.strict_format.pass ? 1 : 0,
    ...(result.strict_format.rate === null ? {} : {format_rate: result.strict_format.rate}),
    score: result.score,
    max_score: result.max_score,
    grading_complete: result.grading_complete ? 1 : 0
  };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), `${JSON.stringify(result, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, 'reward.json'), `${JSON.stringify(reward)}\n`);
  console.log(`score ${result.score}/30 pass=${result.pass} complete=${result.grading_complete}`);
}

module.exports = { grade, parseForm, selectDelivery, equivalent, readVariant };
if (require.main === module) main();
