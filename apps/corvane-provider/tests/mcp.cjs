'use strict';
// Real-MCP checks of the Corvane provider portal: what the public verifier does not exercise.
//
//   node apps/corvane-provider/tests/mcp.cjs
//
// Run it from a checkout of the repository. It starts Core's MCP server through runtime/client.cjs
// with this package's registry.json, which lists no other App, and opens one Infra and one Agent
// connection to a new run in a temporary state folder. On the delivered dataset it checks, in order:
// the Agent is refused every management operation; the dataset loads with its virtual_now
// (env.load_seed) and answers the 12 hand-written cases through Core; moving the clock across the
// benefit year (env.advance_time) changes an answer; each of the 6 events commits (env.apply_event)
// and the Agent reads its effect back, and a refused event changes nothing; event retries; a write
// on an old version gets stale_version; a resent request_id gets the stored receipt and a changed
// one idempotency_conflict; a reset restores the dataset and its clock; the read-only profile; and
// how long calls take.
//
// It prints a JSON report and writes it to .artifacts/corvane-provider/mcp/report.json at the
// repository root (CORVANE_MCP_REPORT_DIR sets another folder). The exit code is 1 when a check fails.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const APP = 'corvane-provider';
const pkg = path.resolve(__dirname, '..');
const root = path.resolve(pkg, '../..');
const RUN = 'mcp';
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(pkg, rel), 'utf8'));

// The delivered dataset and the clock it is loaded at, as data/dataset.json declares them.
const declaration = readJson('data/dataset.json');
const generation = declaration.sources[0].generation.parameters;
const seedText = fs.readFileSync(path.join(pkg, generation.seed_file), 'utf8');
const LOADED_AT = generation.virtual_now;

// The run's clock after env.advance_time, the first morning of the next benefit year, and the
// times of the six events, later the same morning.
const NEXT_YEAR = '2027-01-01T08:00:00-07:00';
const at = (minute) => `2027-01-01T09:${String(minute).padStart(2, '0')}:00-07:00`;
// Greta Lindahl (hand-written case "benefit-year-limit-used"): her two cleanings of 2026 are used.
const LIMIT_MEMBER = 'm-1215';
// Caitlin Morrow (case "plan-spells-the-name-differently"): her last paid visit is on 2026-11-03.
const ENDING_MEMBER = 'm-1086';
// A received claim (exam, cleaning and fluoride on 2026-12-28) and a pending estimate (root canal
// and crown) that the plan pays, so that their effects show in the amounts.
const CLAIM_ID = 'cl-398';
const ESTIMATE_ID = 'es-61';

const plusDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.floor(sorted.length / 2)] * 10) / 10;
};
const withoutVersion = ({ version: _version, ...rest }) => rest;

/** Where `actual` differs from `expected`: keys of expected objects, lists element by element and of the same length. */
function differences(actual, expected, where = 'result') {
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) return [`${where}: expected a list of ${expected.length}`];
    return expected.flatMap((item, i) => differences(actual[i], item, `${where}[${i}]`));
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') return [`${where}: expected an object`];
    return Object.entries(expected).flatMap(([key, value]) => differences(actual[key], value, `${where}.${key}`));
  }
  return actual === expected ? [] : [`${where}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`];
}

async function main() {
  const { Client } = require(path.join(root, 'runtime/client.cjs'));
  const registry = path.join(pkg, 'registry.json');
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'corvane-mcp-'));
  const report = {
    schema: 'corvane-provider.mcp-report.v1', checked_at: new Date().toISOString(), node: process.version, app_id: APP,
    app_version: readJson('app.json').version, registry: path.relative(root, registry),
    dataset: { file: path.relative(root, path.join(pkg, generation.seed_file)), sha256: crypto.createHash('sha256').update(seedText).digest('hex'),
      records: declaration.expected_counts.records, virtual_now: LOADED_AT },
    steps: [], timings_ms: null, passed: false,
  };
  const clients = [];
  const connect = async (role, name, options = {}) => {
    const client = new Client(APP, role, RUN, stateDir, name, { registry, ...options });
    clients.push(client);
    await client.initialize();
    return client;
  };

  async function step(name, run) {
    const entry = { name, passed: false };
    report.steps.push(entry);
    try {
      entry.details = (await run()) ?? null;
      entry.passed = true;
    } catch (error) {
      entry.error = error && error.message ? error.message : String(error);
    }
    console.error(`${entry.passed ? 'PASS' : 'FAIL'} ${name}${entry.error ? `\n     ${entry.error}` : ''}`);
  }

  try {
    // Infra starts the run (sandbox profile, so the Agent may write), then the Agent connects.
    const infraClient = await connect('infra', 'corvane-mcp-infra', { initialProfile: 'sandbox' });
    const agentClient = await connect('agent', 'corvane-mcp-agent');
    const infra = (name, args = {}) => infraClient.call(name, args);
    const agent = (name, args = {}) => agentClient.call(`${APP}.${name}`, args);
    const read = async (name, args = {}) => {
      const result = await agent(name, args);
      assert.equal(result.status, 'ok', `${name}: ${JSON.stringify(result)}`);
      return result;
    };
    const version = async () => (await read('practice.get')).version;
    const snapshot = async () => (await infra('env.snapshot')).snapshot;
    const applyEvent = async (event, expected = 'committed') => {
      const result = await infra('env.apply_event', { expected_version: await version(), event });
      assert.equal(result.status, expected, `${event.operation}: ${JSON.stringify(result)}`);
      return result;
    };
    const agentTools = async () => (await agentClient.request('tools/list')).result.tools;
    let seed;

    await step('Only this App is enabled: the registry lists corvane-provider alone and the Agent sees its 22 operations', async () => {
      const apps = JSON.parse(fs.readFileSync(registry, 'utf8')).apps.map((entry) => entry.app_id);
      assert.deepEqual(apps, [APP]);
      const names = (await agentTools()).map((tool) => tool.name);
      assert.equal(names.length, 22);
      assert.ok(names.every((name) => name.startsWith(`${APP}.`)));
      return { registry_apps: apps, agent_operations: names.length };
    });

    await step('T18: the Agent is refused every management operation', async () => {
      const management = (await infraClient.request('tools/list')).result.tools.map((tool) => tool.name);
      const current = await version();
      const answers = {};
      for (const name of management) answers[name] = (await agentClient.call(name, { expected_version: current })).status;
      assert.ok(management.includes('env.apply_event') && management.includes('env.reset'));
      assert.ok(Object.values(answers).every((status) => status === 'permission_denied'), JSON.stringify(answers));
      return answers;
    });

    await step('The delivered dataset loads through env.load_seed with its virtual_now and no binding or request_id', async () => {
      seed = JSON.parse(seedText);
      const started = performance.now();
      const loaded = await infra('env.load_seed', { expected_version: await version(), data: seed, virtual_now: LOADED_AT });
      const ms = Math.round(performance.now() - started);
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
      assert.equal(loaded.loaded, declaration.expected_counts.records);
      const state = await snapshot();
      assert.equal(state.virtual_now, LOADED_AT);
      assert.deepEqual(state.data, seed);
      const practice = await read('practice.get');
      assert.equal(practice.today, LOADED_AT.slice(0, 10));
      return { records: loaded.loaded, version: loaded.version, virtual_now: state.virtual_now, today: practice.today, load_ms: ms };
    });

    await step('The 12 hand-written cases answer through Core as data/reference/cases.json states', async () => {
      const outcomes = [];
      for (const c of readJson('data/reference/cases.json').cases) {
        const args = JSON.parse(JSON.stringify(c.check.arguments));
        for (const [key, value] of Object.entries(args)) {
          if (value && value.$claim) args[key] = seed.claims.find((x) => x.member_id === value.$claim.member_id && x.date_of_service === value.$claim.date_of_service).id;
        }
        const problems = differences(await read(c.check.operation, args), c.check.expect);
        outcomes.push({ case: c.id, test: c.test, operation: c.check.operation, arguments: args, problems });
      }
      assert.equal(outcomes.length, 12);
      assert.deepEqual(outcomes.filter((o) => o.problems.length), []);
      return outcomes.map(({ problems: _problems, ...outcome }) => outcome);
    });

    await step('env.advance_time across the benefit year: a cleaning that was not payable becomes payable and the totals start a new year', async () => {
      const lookup = { member_id: LIMIT_MEMBER, lines: [{ procedure_id: 'cleaning' }] };
      const before = await read('procedures.lookup', lookup);
      const totalsBefore = await read('totals.get', { member_id: LIMIT_MEMBER });
      assert.deepEqual([before.date, before.lines[0].payable, before.lines[0].not_payable_reason, before.lines[0].next_payable_date],
        ['2026-12-31', false, 'Limit reached', '2027-01-01']);
      const moved = await infra('env.advance_time', { expected_version: await version(), virtual_now: NEXT_YEAR, request_id: 'mcp-clock-2027' });
      assert.equal(moved.status, 'committed', JSON.stringify(moved));
      assert.equal(moved.advanced, true);
      const after = await read('procedures.lookup', lookup);
      const totalsAfter = await read('totals.get', { member_id: LIMIT_MEMBER });
      assert.deepEqual([after.date, after.lines[0].payable, after.lines[0].not_payable_reason], ['2027-01-01', true, null]);
      assert.deepEqual([totalsBefore.benefit_year.start, totalsAfter.benefit_year.start, totalsAfter.figures.annual_max_used_cents],
        ['2026-01-01', '2027-01-01', 0]);
      const back = await infra('env.advance_time', { expected_version: await version(), virtual_now: LOADED_AT, request_id: 'mcp-clock-back' });
      assert.equal(back.status, 'invalid_time', JSON.stringify(back));
      return {
        clock: { from: moved.previous_virtual_now, to: moved.virtual_now, version: moved.version },
        before: { date: before.date, payable: false, reason: before.lines[0].not_payable_reason, next: before.lines[0].next_payable_date, benefit_year: totalsBefore.benefit_year },
        after: { date: after.date, payable: true, benefit_year: totalsAfter.benefit_year, annual_max_used_cents: 0 },
        clock_back: back.status,
      };
    });

    let staleVersion = null;
    await step('claim.processed prices a received claim under the named network; history and totals follow; a second one changes nothing', async () => {
      staleVersion = await version();
      const claim = (await read('claims.get', { claim_id: CLAIM_ID })).claim;
      assert.equal(claim.status, 'received');
      const memberId = claim.member.member_id;
      const network = (await read('eligibility.get', { member_id: memberId, date: claim.date_of_service })).views[0];
      const day = { member_id: memberId, from: claim.date_of_service, to: claim.date_of_service };
      const year = { member_id: memberId, date: claim.date_of_service };
      const historyBefore = (await read('history.list', day)).lines.length;
      const usedBefore = (await read('totals.get', year)).figures.annual_max_used_cents;
      const committed = await applyEvent({ event_id: 'mcp-claim-processed', at: at(0), operation: 'claim.processed', payload: { claim_id: CLAIM_ID, network: network.id } });
      const processed = (await read('claims.get', { claim_id: CLAIM_ID })).claim;
      assert.deepEqual([processed.status, processed.processed_at, processed.network.id], ['processed', at(0), network.id]);
      assert.ok(processed.lines.every((line) => line.outcome === 'paid'), JSON.stringify(processed.lines));
      assert.equal((await read('history.list', day)).lines.length, historyBefore + processed.lines.length);
      const usedAfter = (await read('totals.get', year)).figures.annual_max_used_cents;
      assert.equal(usedAfter, usedBefore + processed.totals.corvane_paid_cents);
      await applyEvent({ event_id: 'mcp-claim-processed-again', at: at(1), operation: 'claim.processed', payload: { claim_id: CLAIM_ID, network: 'out-of-network' } });
      assert.deepEqual((await read('claims.get', { claim_id: CLAIM_ID })).claim, processed);
      return { claim_id: CLAIM_ID, network: network.id, receipt: committed.version, lines: processed.lines.map((line) => line.outcome), totals: processed.totals,
        annual_max_used_cents: { before: usedBefore, after: usedAfter } };
    });

    await step('estimate.decided answers a pending estimate, valid for 180 days, and changes no total', async () => {
      const estimate = (await read('estimates.get', { estimate_id: ESTIMATE_ID })).estimate;
      assert.equal(estimate.status, 'pending');
      const memberId = estimate.member.member_id;
      const network = (await read('eligibility.get', { member_id: memberId, date: estimate.planned_date })).views[0];
      const totals = { member_id: memberId, date: estimate.planned_date };
      const totalsBefore = withoutVersion(await read('totals.get', totals));
      const committed = await applyEvent({ event_id: 'mcp-estimate-decided', at: at(5), operation: 'estimate.decided', payload: { estimate_id: estimate.estimate_id, network: network.id } });
      const answered = (await read('estimates.get', { estimate_id: estimate.estimate_id })).estimate;
      assert.deepEqual([answered.status, answered.decided_at, answered.network.id, answered.valid_until],
        ['answered', at(5), network.id, plusDays(NEXT_YEAR.slice(0, 10), 180)]);
      assert.ok(answered.totals.corvane_would_pay_cents > 0, JSON.stringify(answered.totals));
      assert.deepEqual(withoutVersion(await read('totals.get', totals)), totalsBefore);
      return { estimate_id: estimate.estimate_id, network: network.id, valid_until: answered.valid_until, receipt: committed.version, totals: answered.totals };
    });

    await step('service.posted adds a paid service: the lookup\'s last paid date, the totals and the history follow', async () => {
      const lookup = { member_id: LIMIT_MEMBER, lines: [{ procedure_id: 'periodic-exam' }] };
      const lastBefore = (await read('procedures.lookup', lookup)).lines[0].last_paid_date;
      const usedBefore = (await read('totals.get', { member_id: LIMIT_MEMBER })).figures.annual_max_used_cents;
      const payload = { member_id: LIMIT_MEMBER, date: NEXT_YEAR.slice(0, 10), procedure_id: 'periodic-exam', tooth: null, allowed_cents: 6500, paid_cents: 6500 };
      const committed = await applyEvent({ event_id: 'mcp-service-posted', at: at(10), operation: 'service.posted', payload });
      const lastAfter = (await read('procedures.lookup', lookup)).lines[0].last_paid_date;
      const usedAfter = (await read('totals.get', { member_id: LIMIT_MEMBER })).figures.annual_max_used_cents;
      const newest = (await read('history.list', { member_id: LIMIT_MEMBER })).lines[0];
      assert.deepEqual([lastBefore, lastAfter, usedBefore, usedAfter], ['2026-08-19', payload.date, 0, payload.paid_cents]);
      assert.deepEqual([newest.date, newest.procedure.id, newest.paid_cents], [payload.date, 'periodic-exam', payload.paid_cents]);
      return { member_id: LIMIT_MEMBER, last_paid: { before: lastBefore, after: lastAfter }, annual_max_used_cents: { before: usedBefore, after: usedAfter }, receipt: committed.version };
    });

    await step('coverage.changed: an end date before a paid service is refused and changes nothing; a later one ends coverage the next day', async () => {
      const current = await version();
      const refused = await applyEvent({ event_id: 'mcp-coverage-refused', at: at(15), operation: 'coverage.changed', payload: { member_id: ENDING_MEMBER, terminated_on: '2026-10-01' } }, 'invalid_seed');
      assert.deepEqual(await version(), current);
      assert.equal((await read('eligibility.get', { member_id: ENDING_MEMBER })).terminated_on, null);
      const committed = await applyEvent({ event_id: 'mcp-coverage-changed', at: at(16), operation: 'coverage.changed', payload: { member_id: ENDING_MEMBER, terminated_on: '2027-01-31' } });
      const lastDay = await read('eligibility.get', { member_id: ENDING_MEMBER, date: '2027-01-31' });
      const dayAfter = await read('eligibility.get', { member_id: ENDING_MEMBER, date: '2027-02-01' });
      const summary = await read('benefits.summary', { member_id: ENDING_MEMBER, date: '2027-02-01' });
      assert.deepEqual([lastDay.member.coverage_status, dayAfter.member.coverage_status, dayAfter.terminated_on, summary.figures],
        ['Active', 'Terminated', '2027-01-31', null]);
      return { member_id: ENDING_MEMBER, refused: { terminated_on: '2026-10-01', status: refused.status, message: refused.message },
        committed: { terminated_on: '2027-01-31', receipt: committed.version }, on_2027_01_31: 'Active', on_2027_02_01: 'Terminated' };
    });

    await step('thread.replied: Corvane\'s reply joins a thread awaiting one and the thread moves to the top of the list', async () => {
      const waiting = (await read('threads.list')).threads.find((thread) => thread.last_from === 'practice');
      const text = 'Thank you. We have noted this on the member\'s file.';
      const committed = await applyEvent({ event_id: 'mcp-thread-replied', at: at(20), operation: 'thread.replied', payload: { thread_id: waiting.thread_id, text } });
      const thread = (await read('threads.get', { thread_id: waiting.thread_id })).thread;
      assert.deepEqual(thread.messages[thread.messages.length - 1], { at: at(20), from: 'corvane', text });
      const first = (await read('threads.list')).threads[0];
      assert.deepEqual([first.thread_id, first.last_from, first.message_count], [waiting.thread_id, 'corvane', waiting.message_count + 1]);
      return { thread_id: waiting.thread_id, messages: thread.messages.length, receipt: committed.version };
    });

    const notice = { event_id: 'mcp-notice-posted', at: at(25), operation: 'notice.posted',
      payload: { notice_id: 'nt-21', title: 'Provider Services hours in 2027', text: 'From January 4, 2027, Provider Services answers calls from 7 a.m. to 6 p.m., Monday to Friday.' } };
    await step('notice.posted: the notice is listed first under Documents and notices and reads in full', async () => {
      const committed = await applyEvent(notice);
      const listed = (await read('documents.list')).notices[0];
      const document = (await read('documents.get', { document_id: notice.payload.notice_id })).document;
      assert.deepEqual(listed, { notice_id: notice.payload.notice_id, title: notice.payload.title, posted_at: notice.at });
      assert.deepEqual([document.kind, document.text], ['notice', notice.payload.text]);
      return { notice_id: notice.payload.notice_id, receipt: committed.version };
    });

    await step('T18: an event sent again gets its stored receipt; the same event ID with other content is refused', async () => {
      const current = await version();
      const stored = await infra('env.event_status', { event_id: notice.event_id });
      const again = await infra('env.apply_event', { expected_version: current, event: notice });
      assert.deepEqual([again.status, again.duplicate, again.version], ['committed', true, stored.receipt.version]);
      assert.deepEqual(await version(), current);
      const changed = await infra('env.apply_event', { expected_version: current, event: { ...notice, payload: { ...notice.payload, title: 'Changed' } } });
      assert.equal(changed.status, 'idempotency_conflict', JSON.stringify(changed));
      return { duplicate: again.duplicate, receipt_version: stored.receipt.version, changed: changed.status };
    });

    await step('stale_version: a write and an event on an old version are refused and change nothing', async () => {
      assert.ok(staleVersion, 'no earlier version was recorded');
      const current = await version();
      const before = (await read('practice.get')).practice;
      const write = await agent('practice.update', { phone: '(602) 555-0177', request_id: 'mcp-stale', expected_version: staleVersion });
      assert.deepEqual([write.status, write.applied, write.current_version], ['stale_version', false, current]);
      const event = await infra('env.apply_event', { expected_version: staleVersion, event: { ...notice, event_id: 'mcp-notice-stale', payload: { ...notice.payload, notice_id: 'nt-22' } } });
      assert.equal(event.status, 'stale_version', JSON.stringify(event));
      assert.deepEqual((await read('practice.get')).practice, before);
      assert.deepEqual(await version(), current);
      return { sent_version: staleVersion, current_version: current, write: write.status, event: event.status };
    });

    await step('T18: a resent request_id gets the stored receipt and records the change once; the same ID with other input is refused', async () => {
      const before = (await read('practice.get')).practice;
      const args = { phone: '(602) 555-0123', request_id: 'mcp-update-1', expected_version: await version() };
      const first = await agent('practice.update', args);
      assert.equal(first.status, 'committed', JSON.stringify(first));
      const again = await agent('practice.update', args);
      assert.deepEqual(withoutVersion({ ...again, duplicate: undefined }), withoutVersion({ ...first, duplicate: undefined }));
      assert.deepEqual([again.duplicate, again.version], [true, first.version]);
      const conflict = await agent('practice.update', { ...args, phone: '(602) 555-0124' });
      assert.equal(conflict.status, 'idempotency_conflict', JSON.stringify(conflict));
      const after = (await read('practice.get')).practice;
      assert.deepEqual([after.phone, after.changes.length], [args.phone, before.changes.length + 1]);
      return { request_id: args.request_id, receipt: first.version, resent: { duplicate: again.duplicate, version: again.version }, changed_input: conflict.status, changes: after.changes.length };
    });

    await step('T18: env.reset restores the dataset and its clock, and clears receipts and the audit', async () => {
      const before = await infra('env.snapshot');
      const reset = await infra('env.reset', { expected_version: before.version });
      assert.equal(reset.status, 'ready', JSON.stringify(reset));
      const state = await snapshot();
      assert.deepEqual(state.data, seed);
      assert.equal(state.virtual_now, LOADED_AT);
      assert.deepEqual([state.epoch, state.revision], [before.version.epoch + 1, 0]);
      assert.deepEqual(state.receipts, {});
      assert.ok(state.audit.every((row) => row.tool === 'env.reset'), 'the audit keeps only the reset');
      assert.equal((await read('practice.get')).today, LOADED_AT.slice(0, 10));
      const line = (await read('procedures.lookup', { member_id: LIMIT_MEMBER, lines: [{ procedure_id: 'cleaning' }] })).lines[0];
      assert.equal(line.payable, false);
      const resent = await agent('practice.update', { phone: '(602) 555-0123', request_id: 'mcp-update-1', expected_version: { epoch: before.version.epoch, revision: before.version.revision } });
      assert.equal(resent.status, 'stale_version', 'a receipt of the old epoch is gone');
      return { version: { before: before.version, after: { epoch: state.epoch, revision: state.revision } }, virtual_now: state.virtual_now, resent_after_reset: resent.status };
    });

    await step('Call times on the delivered dataset (median of 5 after one warm-up)', async () => {
      const lines = ['periodic-exam', 'cleaning', 'bitewing-xrays', 'fluoride', 'sealant', 'filling', 'crown', 'deep-cleaning', 'night-guard', 'implant']
        .map((id) => (['filling', 'crown'].includes(id) ? { procedure_id: id, tooth: '30' } : { procedure_id: id }));
      let phone = 0;
      const calls = {
        'tools/list': () => agentClient.request('tools/list'),
        'practice.get': () => read('practice.get'),
        'members.search': () => read('members.search', { member_id: 'm-1040', date_of_birth: '2015-03-22' }),
        'procedures.lookup (10 lines)': () => read('procedures.lookup', { member_id: 'm-1042', lines }),
        'totals.get': () => read('totals.get', { member_id: 'm-1334' }),
        'practice.update (write)': async () => {
          const result = await agent('practice.update', { phone: `(602) 555-01${String(30 + (phone++)).padStart(2, '0')}`, request_id: `mcp-time-${phone}`, expected_version: await version() });
          assert.equal(result.status, 'committed', JSON.stringify(result));
        },
      };
      const timings = {};
      for (const [name, call] of Object.entries(calls)) {
        await call();
        const runs = [];
        for (let i = 0; i < 5; i += 1) {
          const started = performance.now();
          await call();
          runs.push(performance.now() - started);
        }
        timings[name] = median(runs);
      }
      const file = path.join(stateDir, RUN, `${APP}.json`);
      report.timings_ms = timings;
      return { timings_ms: timings, state_file_bytes: fs.statSync(file).size, seed_bytes: Buffer.byteLength(seedText),
        note: 'practice.update also reads the version first (one practice.get).' };
    });

    await step('The read-only profile: after env.reset with profile scenario the Agent has the 16 reads and a write is refused', async () => {
      const reset = await infra('env.reset', { expected_version: await version(), profile: 'scenario' });
      assert.equal(reset.status, 'ready', JSON.stringify(reset));
      const tools = await agentTools();
      assert.equal(tools.length, 16);
      assert.ok(tools.every((tool) => tool.annotations.readOnlyHint === true));
      const refused = await agent('practice.update', { phone: '(602) 555-0123', request_id: 'mcp-scenario', expected_version: await version() });
      assert.equal(refused.status, 'permission_denied', JSON.stringify(refused));
      return { operations: tools.length, write: refused.status };
    });
  } catch (error) {
    report.error = error && error.stack ? error.stack : String(error);
    console.error(report.error);
  } finally {
    await Promise.allSettled(clients.map((client) => client.close()));
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
  report.passed = !report.error && report.steps.length > 0 && report.steps.every((entry) => entry.passed);
  const out = path.resolve(process.env.CORVANE_MCP_REPORT_DIR || path.join(root, '.artifacts', APP, 'mcp'));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  console.error(`${report.steps.filter((entry) => entry.passed).length} of ${report.steps.length} checks passed. Report: ${path.relative(process.cwd(), path.join(out, 'report.json'))}`);
  return report;
}

if (require.main === module) {
  main().then((report) => { if (!report.passed) process.exitCode = 1; }, (error) => { console.error(error); process.exitCode = 1; });
}

module.exports = { main };
