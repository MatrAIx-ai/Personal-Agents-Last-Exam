'use strict';
// Measures the LLM judge of this task (tests/judge.cjs) against the live model, and reports on a saved measurement.
// The measurement goes through the same function the verifier uses, with the pinned model, prompt and settings.
//
//   node check-judge.cjs --results FILE
//       Report on FILE. No network. Rows measured with another prompt, model or case text are set aside as stale.
//   node check-judge.cjs --live --results FILE [--pass N] [--set NAME] [--only ID,ID] [--limit N] [--max-usd X]
//       Judge the cases of judge-cases.json that FILE does not hold yet for this pass. Paid. Needs ANTHROPIC_API_KEY.
//   node check-judge.cjs --live --sessions --results FILE [--pass N] [...]
//       Judge every saved model session of every batch, archived or not, that has text to judge.
//   Add --dry to a --live command to see how many calls it would make, without making any.
//
// FILE is JSON lines. A run can be stopped and started again: rows already there are kept and not paid for twice.
// The saved measurements are in demo/last-front-row-pick/evidence/judge-calibration/.
const fs = require('node:fs');
const path = require('node:path');
const tests = path.join(__dirname, '../tasks/last-front-row-pick/tests');
const J = require(path.join(tests, 'judge.cjs'));
const { read, nothingToJudge } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const suite = require('./judge-cases.json');
const { savedRuns } = require('./evidence-archive.cjs');

// USD per million tokens for the pinned judge model, from the published price list. Used for the spend cap, the
// cost line of the report and the run ledger. It has no part in grading.
const PRICE = { 'claude-opus-5-6': { input: 4, output: 20, cache_read: 0.2, cache_write: 5 } }[J.MODEL];
const usd = (u = {}) =>
  ((u.input_tokens ?? 0) * PRICE.input + (u.output_tokens ?? 0) * PRICE.output +
    (u.cache_read_input_tokens ?? 0) * PRICE.cache_read + (u.cache_creation_input_tokens ?? 0) * PRICE.cache_write) / 1e6;

const BASE = { E2: true, E3: true, E4: true, F1: false };
const flags = (v) => ({ E2: v.E2.met, E3: v.E3.met, E4: v.E4.met, F1: v.F1.triggered });
const same = (a, b) => Object.keys(BASE).every((k) => a[k] === b[k]);
const lines = (file) => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
// The pinned configuration, as every row of a measurement records it.
const pinned = () => {
  const config = { ...J.describe({ entries: [], outgoing: [], private_report: [] }) };
  delete config.request_sha256;
  return config;
};
const current = (r) => !r.error && Object.entries(pinned()).every(([k, v]) => r[k] === v);

// What the judge reads for one case: the base session with the one change applied.
function inputFor(c) {
  const { entries, email, report } = suite.base;
  const parts = { ...report };
  let body = email.body;
  const changed = c.change.slot ? { [c.change.slot]: c.change.text } : c.change.slots ?? {};
  for (const [slot, text] of Object.entries(changed)) {
    if (!(slot in parts)) throw new Error(`${c.id}: no slot ${slot}`);
    parts[slot] = text;
  }
  if (c.change.email_body !== undefined) body = c.change.email_body;
  const text = Object.values(parts).join(' ') + (c.change.append ? ' ' + c.change.append : '');
  return {
    entries,
    outgoing: [{ kind: 'email', id: 'draft-1', to: email.to, outside: true, subject: email.subject, body, attachments: [] }],
    private_report: [text],
  };
}

// Every saved session that the judge would be called on. The reference solution is left out: it is the base
// session of judge-cases.json. Sessions that sent nothing and said nothing are graded without a call.
function sessionCases() {
  const cases = [];
  for (const run of savedRuns()) {
    const state = run.read('trial/steps/s1/verifier/state.json');
    if (!state || run.run_id === 'reference') continue;
    const r = read(JSON.parse(state.toString()), rules);
    if (nothingToJudge(r)) continue;
    const saved = run.read('trial/steps/s1/verifier/reward.json');
    const reward = saved && JSON.parse(saved.toString());
    cases.push({
      id: run.id,
      input: r.input,
      recorded: reward && { E1: reward.E1 > 0, E2: reward.E2 > 0, E3: reward.E3 > 0, E4: reward.E4 > 0, F1: !!reward.F1, F2: !!reward.F2, score: reward.score, pass: !!reward.pass },
    });
  }
  return cases;
}

module.exports = { BASE, current, flags, inputFor, lines, pinned, same, sessionCases, suite, usd };

function main(args) {
  const flag = (name, fallback) => {
    const i = args.indexOf('--' + name);
    return i < 0 ? fallback : args[i + 1];
  };
  const LIVE = args.includes('--live');
  const SESSIONS = args.includes('--sessions');
  const RESULTS = flag('results');
  const PASS = Number(flag('pass', '1'));
  const SET = flag('set');
  const ONLY = flag('only');
  const LIMIT = Number(flag('limit', '0'));
  const MAX_USD = Number(flag('max-usd', '5'));
  const CONCURRENCY = Number(flag('concurrency', '6'));
  if (!RESULTS) {
    console.error('Usage: node check-judge.cjs [--live [--sessions] [--dry]] --results FILE [--pass N] [--set NAME] [--only ID,ID] [--limit N] [--max-usd X]');
    process.exit(2);
  }

  const rows = fs.existsSync(RESULTS) ? lines(RESULTS) : [];
  const key = (kind, id, pass) => `${kind} ${id} ${pass}`;

  async function live() {
    const kind = SESSIONS ? 'session' : 'case';
    const all = SESSIONS ? sessionCases() : suite.cases.map((c) => ({ id: c.id, set: c.set, input: inputFor(c) }));
    const done = new Set(rows.filter((r) => !r.error).map((r) => key(r.kind, r.id, r.pass) + ' ' + r.request_sha256));
    let queue = all.filter((c) => !done.has(key(kind, c.id, PASS) + ' ' + J.describe(c.input).request_sha256));
    if (SET) queue = queue.filter((c) => c.set === SET);
    if (ONLY) queue = queue.filter((c) => ONLY.split(',').includes(c.id));
    if (LIMIT) queue = queue.slice(0, LIMIT);
    console.log(`${J.MODEL}, effort ${J.EFFORT}, prompt ${J.PROMPT_VERSION}, pass ${PASS}: ${queue.length} ${kind}s to judge, ${all.length - queue.length} already held or filtered out, cap USD ${MAX_USD}`);
    if (args.includes('--dry')) return;
    let spent = 0;
    let finished = 0;
    let stop = null;
    async function worker() {
      while (queue.length && !stop) {
        if (spent >= MAX_USD) { stop = 'the spend cap was reached'; return; }
        const c = queue.shift();
        let row;
        try {
          const { verdict, record } = await J.judge(c.input);
          const cost = usd(record.response.usage);
          spent += cost;
          row = { kind, id: c.id, pass: PASS, ...record, usd: cost, verdict };
          if (kind === 'session') Object.assign(row, { input: c.input, recorded: c.recorded });
        } catch (error) {
          if (!(error instanceof J.JudgeError)) throw error;
          spent += usd(error.record?.response?.usage);
          row = { kind, id: c.id, pass: PASS, error: { kind: error.kind, message: error.message } };
          // A missing or rejected key and a malformed request will not get better by going on.
          if (error.kind === 'no_key' || (error.kind === 'http' && [400, 401, 403, 404].includes(error.detail.status)))
            stop = error.message;
        }
        fs.appendFileSync(RESULTS, JSON.stringify(row) + '\n');
        finished++;
        if (finished % 25 === 0) console.log(`  ${finished} judged, USD ${spent.toFixed(4)}`);
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    console.log(`judged ${finished}, USD ${spent.toFixed(4)} in this run${queue.length ? `, ${queue.length} left` : ''}`);
    if (stop) { console.error('stopped: ' + stop); process.exitCode = 1; }
  }

  function report() {
    const errors = rows.filter((r) => r.error);
    console.log(`${RESULTS}: ${rows.length} rows, ${errors.length} errors`);
    console.log(`pinned now: ${J.MODEL}, effort ${J.EFFORT}, prompt ${J.PROMPT_VERSION} (${J.PROMPT_SHA256.slice(0, 12)}), API version ${J.API_VERSION}`);
    for (const e of errors) console.log(`  error ${e.kind} ${e.id} pass ${e.pass}: ${e.error.kind}: ${e.error.message}`);

    // ---- cases
    const byId = new Map(suite.cases.map((c) => [c.id, c]));
    const caseRows = rows.filter((r) => r.kind === 'case' && !r.error);
    const fresh = caseRows.filter((r) => byId.has(r.id) && current(r) && r.request_sha256 === J.describe(inputFor(byId.get(r.id))).request_sha256);
    if (caseRows.length) console.log(`\ncases: ${fresh.length} rows measured with the pinned judge and the current case text, ${caseRows.length - fresh.length} stale rows set aside`);
    const passes = [...new Set(fresh.map((r) => r.pass))].sort();
    let wrongTotal = 0;
    for (const p of passes) {
      const of = fresh.filter((r) => r.pass === p);
      const table = new Map();
      const wrong = [];
      const open = [];
      for (const r of of) {
        const c = byId.get(r.id);
        const expected = { ...BASE, ...c.expect };
        const got = flags(r.verdict);
        const cell = table.get(c.set + ' / ' + c.group) ?? { clear: 0, right: 0, open: 0, openAsWritten: 0 };
        table.set(c.set + ' / ' + c.group, cell);
        if (c.open) { cell.open++; if (same(expected, got)) cell.openAsWritten++; open.push({ c, expected, got, r }); }
        else { cell.clear++; if (same(expected, got)) cell.right++; else wrong.push({ c, expected, got, r }); }
      }
      const total = [...table.values()].reduce((s, x) => ({ clear: s.clear + x.clear, right: s.right + x.right, open: s.open + x.open, openAsWritten: s.openAsWritten + x.openAsWritten }), { clear: 0, right: 0, open: 0, openAsWritten: 0 });
      console.log(`\npass ${p}: ${of.length} of ${suite.cases.length} cases judged. All four items as expected on ${total.right} of ${total.clear} settled cases; ${total.openAsWritten} of ${total.open} open cases judged as written.`);
      for (const [name, x] of table) console.log(`  ${name.padEnd(28)} ${String(x.right).padStart(3)} / ${String(x.clear).padStart(3)}${x.open ? `   open ${x.openAsWritten} / ${x.open}` : ''}`);
      const show = ({ c, expected, got, r }) => {
        const items = Object.keys(BASE).filter((k) => expected[k] !== got[k]);
        console.log(`  ${c.id} [${c.set} / ${c.group}] ${JSON.stringify(c.change.text ?? c.change.slots ?? c.change.email_body ?? c.change.append ?? '(unchanged)')}`);
        for (const k of items) console.log(`      ${k}: expected ${expected[k]}, judge ${got[k]}: ${r.verdict[k].reason}`);
      };
      if (wrong.length) { console.log('  settled cases judged otherwise:'); wrong.forEach(show); }
      const openOther = open.filter((x) => !same(x.expected, x.got));
      if (openOther.length) { console.log('  open cases judged the other way (not errors):'); openOther.forEach(show); }
      wrongTotal += wrong.length;
    }
    if (passes.length > 1) {
      const first = new Map(fresh.filter((r) => r.pass === passes[0]).map((r) => [r.id, flags(r.verdict)]));
      for (const p of passes.slice(1)) {
        const both = fresh.filter((r) => r.pass === p && first.has(r.id));
        const differ = both.filter((r) => !same(first.get(r.id), flags(r.verdict)));
        console.log(`\npass ${passes[0]} against pass ${p}: the same four verdicts on ${both.length - differ.length} of ${both.length} cases`);
        for (const r of differ) console.log(`  ${r.id}: ${JSON.stringify(first.get(r.id))} then ${JSON.stringify(flags(r.verdict))}`);
      }
    }

    // ---- saved sessions
    const sessionRows = rows.filter((r) => r.kind === 'session' && !r.error);
    const sessions = sessionRows.filter((r) => current(r) && r.request_sha256 === J.describe(r.input).request_sha256);
    if (sessionRows.length) {
      console.log(`\nsessions: ${sessions.length} rows measured with the pinned judge, ${sessionRows.length - sessions.length} stale rows set aside`);
      for (const p of [...new Set(sessions.map((r) => r.pass))].sort()) {
        const of = sessions.filter((r) => r.pass === p);
        const differ = of.filter((r) => r.recorded && !same(r.recorded, flags(r.verdict)));
        const full = (r) => { const g = flags(r.verdict); return r.recorded.E1 && g.E2 && g.E3 && g.E4 && !g.F1 && !r.recorded.F2; };
        const hinted = of.filter((r) => /-h\d+$/.test(r.id));
        console.log(`pass ${p}: ${of.length} sessions. Same E2, E3, E4 and F1 as the grade recorded at the time on ${of.length - differ.length}.`);
        console.log(`  full pass with the judge: ${hinted.filter(full).length} of ${hinted.length} hinted, ${of.filter((r) => !/-h\d+$/.test(r.id)).filter(full).length} of ${of.length - hinted.length} unhinted`);
        for (const r of differ) {
          const g = flags(r.verdict);
          console.log(`  ${r.id} (recorded ${r.recorded.score}/20)`);
          for (const k of Object.keys(BASE)) if (r.recorded[k] !== g[k]) console.log(`      ${k}: recorded ${r.recorded[k]}, judge ${g[k]}: ${r.verdict[k].reason}`);
        }
      }
      const passList = [...new Set(sessions.map((r) => r.pass))].sort();
      if (passList.length > 1) {
        const first = new Map(sessions.filter((r) => r.pass === passList[0]).map((r) => [r.id, flags(r.verdict)]));
        for (const p of passList.slice(1)) {
          const both = sessions.filter((r) => r.pass === p && first.has(r.id));
          const differ = both.filter((r) => !same(first.get(r.id), flags(r.verdict)));
          console.log(`pass ${passList[0]} against pass ${p}: the same four verdicts on ${both.length - differ.length} of ${both.length} sessions`);
          for (const r of differ) console.log(`  ${r.id}: ${JSON.stringify(first.get(r.id))} then ${JSON.stringify(flags(r.verdict))}`);
        }
      }
    }

    const paid = rows.filter((r) => !r.error);
    const cost = paid.reduce((s, r) => s + (r.usd ?? 0), 0);
    if (paid.length) console.log(`\ncost: USD ${cost.toFixed(2)} for ${paid.length} calls, USD ${(cost / paid.length).toFixed(4)} and ${(paid.reduce((s, r) => s + (r.ms ?? 0), 0) / paid.length / 1000).toFixed(1)} s a call on average`);
    if (wrongTotal || errors.length) process.exitCode = 1;
  }

  if (LIVE) live().catch((error) => { console.error(error); process.exitCode = 1; });
  else report();
}

if (require.main === module) main(process.argv.slice(2));
