'use strict';
// Helpers for the tests of the delivered dataset (CORVANE_BROWSER_MODE=dataset). Not a test
// file: it lives in a subfolder, which tests/browser.cjs does not load.
//
// No scene describes the dataset, so the expected values are the operations' own answers:
// parity() reads, on the test's Agent connection (t.read), every call that a region of the
// page names in data-call, and compares each shown value with the value at its path.
const fs = require('node:fs');
const path = require('node:path');
const { bound, unbound, canonical, encoded, valueAt, fullName } = require('./pages.cjs');

const pkg = path.resolve(__dirname, '../../..');
const CASES = JSON.parse(fs.readFileSync(path.join(pkg, 'data/reference/cases.json'), 'utf8')).cases;

// The values shown in scope, and those that differ from the operation's answer now:
// {shown, reads, problems: [{field, value, expected | why}]}. `pageRead`, a call {name, arguments},
// is the read of values outside any data-call region (Practice account marks none).
async function parity(t, scope = '#page', pageRead = null) {
  const shown = (await bound(t.page, scope)).map((item) => (item.call || !pageRead ? item : { ...item, call: pageRead }));
  const answers = new Map();
  const problems = [];
  for (const item of shown) {
    if (!item.call) {
      problems.push({ field: item.field, value: item.value, why: 'no read names this value' });
      continue;
    }
    const key = canonical([fullName(item.call.name), item.call.arguments || {}]);
    if (!answers.has(key)) answers.set(key, await t.read(item.call.name, item.call.arguments || {}));
    const expected = encoded(valueAt(answers.get(key), item.field));
    if (item.value !== expected) problems.push({ call: item.call.name, field: item.field, value: item.value, expected });
  }
  return { shown, reads: answers.size, problems };
}

// Checks that the page shows values, that each equals the operation's answer read with the same
// arguments, and that no date, amount or percentage is shown outside a value. Returns the values.
async function checkParity(t, label, scope = '#page', pageRead = null) {
  const { shown, reads, problems } = await parity(t, scope, pageRead);
  t.check(`${label}: the ${shown.length} values shown equal the answers of the ${reads} reads behind them, read again over MCP${problems.length ? ` (differs: ${JSON.stringify(problems.slice(0, 3))})` : ''}`,
    shown.length > 0 && problems.length === 0);
  const loose = await unbound(t.page, scope);
  t.check(`${label}: no date, amount or percentage is shown outside a value${loose.length ? ` (${loose.slice(0, 3).join(', ')})` : ''}`, loose.length === 0);
  return shown;
}

// One step of a workflow sequence: every value the page shows agrees with the operations
// (checkParity), or, with values: false, the page shows no value at all; then the step's
// named screenshot.
async function step(t, name, { label = name, pageRead = null, values = true } = {}) {
  if (values) await checkParity(t, label, '#page', pageRead);
  else t.check(`${label}: the page shows no value from a read`, (await bound(t.page)).length === 0);
  await t.shot(name);
}

// The leaves of `expect` as [path, value]: objects by key, lists by index ("lines.0.payable").
function leaves(expect, prefix = '') {
  if (expect && typeof expect === 'object') {
    return Object.entries(expect).flatMap(([key, value]) => leaves(value, prefix ? `${prefix}.${key}` : key));
  }
  return [[prefix, expect]];
}

// A line of procedures.lookup as the address holds it: "crown.30", or "cleaning".
const lineParam = (line) => (line.tooth ? `${line.procedure_id}.${line.tooth}` : line.procedure_id);

function query(entries) {
  const params = new URLSearchParams();
  for (const [key, value] of entries) if (value !== undefined && value !== null) params.append(key, value);
  const text = params.toString();
  return text ? `?${text}` : '';
}

// The portal address that shows the answer of a read: the page a person would open for it.
function addressOf(operation, args) {
  const member = args.member_id;
  switch (operation) {
    case 'members.search':
      return `/patients${query(Object.entries(args))}`;
    case 'eligibility.get':
      return `/patients/${member}/eligibility${query([['date', args.date]])}`;
    case 'procedures.lookup':
      return `/patients/${member}/lookup${query([['date', args.date], ['network', args.network], ...(args.lines || []).map((line) => ['line', lineParam(line)])])}`;
    case 'totals.get':
      return `/patients/${member}/totals${query([['date', args.date], ['benefit_year', args.benefit_year]])}`;
    case 'claims.get':
      return `/claims/${args.claim_id}`;
    default:
      throw new Error(`No page is set for ${operation}`);
  }
}

// A case's check arguments with {"$claim": {member_id, date_of_service}} replaced by the claim's ID,
// found through claims.list.
async function caseArguments(t, check) {
  const args = JSON.parse(JSON.stringify(check.arguments));
  for (const [key, value] of Object.entries(args)) {
    if (!value || !value.$claim) continue;
    const { claims } = await t.read('claims.list', { member_id: value.$claim.member_id });
    args[key] = claims.find((claim) => claim.date_of_service === value.$claim.date_of_service).claim_id;
  }
  return args;
}

// The member whose pages a case is about: the member the check names, else the one whose date of
// birth it searches with, else the case's first member.
function caseMember(c) {
  const args = c.check.arguments;
  const named = args.member_id || (args.claim_id && args.claim_id.$claim && args.claim_id.$claim.member_id);
  if (named && c.members.some((member) => member.id === named) && c.check.operation !== 'members.search') return named;
  const born = c.members.find((member) => member.date_of_birth === args.date_of_birth);
  return (born || c.members[0]).id;
}

module.exports = { CASES, parity, checkParity, step, leaves, lineParam, addressOf, caseArguments, caseMember };
