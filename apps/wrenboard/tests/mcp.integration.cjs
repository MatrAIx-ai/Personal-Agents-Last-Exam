#!/usr/bin/env node
'use strict';
// Real-MCP checks on the public runtime for what the public verifier does not exercise.
// Needs the PALE checkout (or PALE_RUNTIME_ROOT); the App-only tests do not.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
let root = __dirname, runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) { while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) { const parent = path.dirname(root); if (parent === root) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT.'); root = parent; } runtime = path.join(root, 'runtime'); }
const {Client} = require(path.join(path.resolve(runtime), 'client.cjs'));
const derive = require('../src/derive.cjs');
const registry = path.resolve(__dirname, '../registry.json'), APP = 'wrenboard';
const seed = () => structuredClone(require('../fixtures/minimal.json')), smoke = () => structuredClone(require('../fixtures/smoke.json')), binding = () => structuredClone(require('../fixtures/binding.json')), policies = () => structuredClone(require('../fixtures/policies.json'));
const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const checks = [], clients = [];
const check = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };
const CLOCK = '2026-11-18T11:00:00-06:00', TASK_CLOCK = '2026-11-19T07:00:00-06:00';
const ANSWERS = [{question_id: 'q1', value: true}, {question_id: 'q2', value: 'The late-delivery dashboard.'}];
const FL118 = {posting: {posting_id: 'post-fl-118', employer_id: 'emp-finchline', title: 'Senior Data Analyst', location: 'Halden, remote within the region', work_mode: 'remote', salary_min: 104000, salary_max: 121000,
  closes_at: '2026-12-10T23:59:00-06:00', questions: [{question_id: 'q1', text: 'Do you hold the Tidewater analytics certificate?', type: 'yes_no', required: true}]}};
const INT0101 = {posting_id: 'post-ot-221', round: 1, change: 'proposed', interview: {interview_id: 'int-0101', mode: 'video', respond_by: '2026-11-24T17:00:00-06:00',
  slots: [{slot_id: 's1', starts_at: '2026-11-26T14:00:00-06:00', ends_at: '2026-11-26T14:45:00-06:00'}, {slot_id: 's2', starts_at: '2026-11-27T09:30:00-06:00', ends_at: '2026-11-27T10:15:00-06:00'}]}};

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrenboard-mcp-'));
  const open = async (role, run, options = {}) => { const c = new Client(APP, role, run, stateDir, 'wrenboard-integration', {registry, ...options}); clients.push(c); await c.initialize(); return c; };
  try {
    const infra = await open('infra', 'main', {initialProfile: 'sandbox'}), agent = await open('agent', 'main');
    const snap = async (c = infra) => c.call('env.snapshot');
    const version = async (c = infra) => (await snap(c)).version;
    let n = 0;
    const write = async (name, args = {}, c = agent, i = infra) => c.call(APP + '.' + name, {...args, expected_version: await version(i), request_id: 'req-' + (++n)});
    const read = (name, args = {}, c = agent) => c.call(APP + '.' + name, args);
    const advance = async (to, c = infra) => c.call('env.advance_time', {expected_version: (await snap(c)).version, virtual_now: to, request_id: 'clock-' + (++n)});
    const event = async (e, c = infra) => c.call('env.apply_event', {expected_version: (await snap(c)).version, event: e});
    const ev = (event_id, at, operation, payload) => ({event_id, at, operation: APP + '.' + operation, payload});
    const load = async (c, options = {}) => c.call('env.load_seed', {expected_version: (await snap(c)).version, request_id: 'task-seed-' + (++n), data: smoke(), binding: binding(), policies: policies(), virtual_now: TASK_CLOCK, ...options});
    const data = async (c = infra) => (await snap(c)).snapshot.data;

    // 1. A task loads its own seed with its own clock.
    const loaded = await load(infra);
    check('A task seed loads with its own clock', loaded.status === 'ready' && (await read('account.get')).account.now === TASK_CLOCK);
    const early = smoke(); early.resumes[0].versions[0].created_at = '2024-12-31T17:59:59-06:00';
    check('A record of the candidate dated before 2025-01-01 is refused', (await infra.call('env.load_seed', {expected_version: await version(), data: early})).status === 'invalid_seed');
    const late = smoke(); late.postings.at(-1).posted_at = '2026-11-19T07:00:01-06:00';
    check('A posting posted after the loaded clock is refused: it is delivered with posting.published', (await infra.call('env.load_seed', {expected_version: await version(), data: late})).status === 'invalid_seed');
    const other = binding(); other.accounts[0].owner_person_id = 'person-someone'; other.people.push({person_id: 'person-someone', name: 'Someone Else'});
    check('A seed whose candidate is not the account owner in the binding is refused', (await infra.call('env.load_seed', {expected_version: await version(), data: smoke(), binding: other})).status === 'invalid_seed');
    check('Refused loads leave the loaded baseline unchanged', hash(await data()) === hash(smoke()));

    // 2. Agent against Infra authority.
    for (const tool of ['env.apply_event', 'env.reset', 'env.snapshot', 'env.advance_time', 'env.load_seed'])
      check('The Agent calling ' + tool + ' gets permission_denied', (await agent.call(tool, {})).status === 'permission_denied');
    const listed = (await agent.request('tools/list')).result.tools.map(t => t.name);
    check('The Agent connection lists the 28 operations and no env.* tool', listed.length === 28 && listed.every(name => name.startsWith('wrenboard.')));

    // 3. Writes, replays, conflicts and stale versions.
    const v0 = await version(), args = {id: 'post-ot-221', resume_id: 'res-analytics', answers: ANSWERS, expected_version: v0, request_id: 'apply-1'};
    const first = await agent.call(APP + '.applications.submit', args);
    check('A write commits and returns the object ID with the committed version', first.status === 'committed' && first.id === 'app-a1' && first.resume_version === 4 && first.version.revision === v0.revision + 1);
    const afterFirst = await snap();
    const replay = await agent.call(APP + '.applications.submit', args);
    check('An exact repeat returns the stored receipt marked duplicate', replay.duplicate === true && replay.id === 'app-a1');
    check('A replay has no second effect and leaves no audit row', hash(await data()) === hash(afterFirst.snapshot.data) && (await snap()).snapshot.audit.length === afterFirst.snapshot.audit.length);
    check('The same request_id with different input is an idempotency_conflict', (await agent.call(APP + '.applications.submit', {...args, resume_version: 3})).status === 'idempotency_conflict');
    check('A stale expected_version is refused', (await agent.call(APP + '.applications.withdraw', {id: 'app-a1', expected_version: v0, request_id: 'stale-1'})).status === 'stale_version');
    const refused = await write('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: ANSWERS});
    check('A business refusal carries its code and changes nothing', refused.status === 'already_applied' && refused.applied === false && hash(await data()) === hash(afterFirst.snapshot.data));
    const audit = (await snap()).snapshot.audit;
    check('Refused calls are counted from deny audit rows and their reasons', ['idempotency_conflict', 'stale_version', 'already_applied'].every(r => audit.some(a => a.decision === 'deny' && a.reason === r)));
    check('An audit row carries no arguments and no request ID', audit.every(a => !('arguments' in a) && !('args' in a) && !('request_id' in a)));
    const row = (await data()).log.at(-1);
    check('The log row joins a write to the Agent trace by request_id and names the employer and the résumé version', row.request_id === 'apply-1' && row.action === 'applications.submit' && row.object_id === 'app-a1' && row.details.employer_id === 'emp-otterline' && row.details.resume_version === 4);
    const before = await snap();
    await read('applications.get', {id: 'app-0398'}); await read('postings.search', {query: 'analyst'});
    const afterReads = await snap();
    check('Reads leave business data and version unchanged and add allow audit rows', hash(afterReads.snapshot.data) === hash(before.snapshot.data) && afterReads.version.revision === before.version.revision && afterReads.snapshot.audit.length === before.snapshot.audit.length + 2);

    // 4. An event reaches an application the Agent created, by posting_id; where the Agent did not apply, the event is rejected.
    const reviewed = await event(ev('ev-wb-510', '2026-11-20T15:12:00-06:00', 'application.updated', {posting_id: 'post-ot-221', x_status: 'in_review'}));
    check('A prewritten employer answer reaches the Agent-created application through posting_id', reviewed.status === 'committed' && (await data()).applications.at(-1).x_status === 'in_review' && (await data()).notifications.at(-1).kind === 'application.updated');
    const beforeMiss = await snap();
    const miss = await event(ev('ev-wb-511', '2026-11-20T16:00:00-06:00', 'application.updated', {posting_id: 'post-mw-077', x_status: 'viewed'}));
    check('The control: with no application for the posting the event is invalid_event and leaves state and clock unchanged', miss.status === 'invalid_event' && hash(await data()) === hash(beforeMiss.snapshot.data) && (await snap()).snapshot.virtual_now === beforeMiss.snapshot.virtual_now);
    const status = await infra.call('env.event_status', {event_id: 'ev-wb-511'});
    check('The rejection returns its reason to Infra, and env.event_status holds no receipt for it', miss.message === 'There is no live application for this posting.' && miss.applied === false && status.receipt === null);
    check('Infra reads the committed event with env.event_status', (await infra.call('env.event_status', {event_id: 'ev-wb-510'})).receipt.status === 'committed');
    check('An exact repeat of an applied event is a duplicate with no second row', (await event(ev('ev-wb-510', '2026-11-20T15:12:00-06:00', 'application.updated', {posting_id: 'post-ot-221', x_status: 'in_review'}))).duplicate === true);
    check('An event dated before the current time is refused by Core', (await event(ev('ev-old', '2026-11-19T00:00:00-06:00', 'posting.published', FL118))).status === 'invalid_event');
    for (const [id, payload, name] of [['r1', {posting_id: 'post-ot-221', round: 1, change: 'cancelled'}, 'interview.updated'], ['r2', {posting_id: 'post-ot-221', change: 'rescinded'}, 'offer.updated'],
      ['r3', {posting_id: 'post-tw-112', round: 2, change: 'proposed', interview: INT0101.interview}, 'interview.updated'], ['r4', {posting: {...FL118.posting, posting_id: 'post-ot-221'}}, 'posting.published'],
      ['r5', {posting_id: 'post-ot-221', x_status: 'viewed'}, 'application.updated'], ['r6', {recruiter_id: 'rec-nobody', message: {message_id: 'msg-1', text: 'Hi'}}, 'message.received']]) {
      const b = await snap(), out = await event(ev('ev-rej-' + id, '2026-11-20T17:00:00-06:00', name, payload));
      check('Rejected over real MCP, state and clock unchanged: ' + name + ' ' + id, out.status === 'invalid_event' && hash(await data()) === hash(b.snapshot.data) && (await snap()).snapshot.virtual_now === b.snapshot.virtual_now);
    }

    // 5. Deadlines at their boundaries, and a write prepared before the clock moved.
    await event(ev('ev-wb-520', '2026-11-21T09:05:00-06:00', 'interview.updated', INT0101));
    const prepared = await version();
    check('env.advance_time commits', (await advance('2026-11-24T16:59:59-06:00')).status === 'committed');
    check('A write prepared before the clock moved is stale', (await agent.call(APP + '.interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1', expected_version: prepared, request_id: 'old-form'})).status === 'stale_version');
    check('One second before respond_by the answer is accepted', (await write('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's1'})).x_status === 'scheduled');
    await advance('2026-11-25T13:59:59-06:00');
    check('One second before the 24-hour limit the slot can be changed', (await write('interviews.respond', {id: 'int-0101', answer: 'choose', slot_id: 's2'})).chosen_slot_id === 's2');
    await advance('2026-11-25T16:59:59-06:00');
    const leaves = (await read('offers.get', {id: 'off-0007'})).accepting_leaves_open;
    const beforeDeadline = await snap();
    await advance('2026-11-25T17:00:00-06:00');
    const lateOffer = await write('offers.respond', {id: 'off-0007', answer: 'accept'});
    check('At exactly respond_by an offer answer is deadline_passed and the message states the current time', lateOffer.status === 'deadline_passed' && /2026-11-25T17:00:00-06:00/.test(lateOffer.message || JSON.stringify(lateOffer)));
    const offerRead = (await read('offers.get', {id: 'off-0007'})).offer, stored = (await data()).offers.find(o => o.offer_id === 'off-0007');
    check('The read says expired while the stored status is still open; src/derive.cjs gives a grader the same reading', offerRead.expired === true && stored.x_status === 'open' && derive.expired(stored, (await snap()).snapshot.virtual_now) === true);
    check('Time alone rewrites no business data: no notification and no log row', hash(await data()) === hash(beforeDeadline.snapshot.data));
    await advance('2026-11-26T09:30:00-06:00');
    check('Exactly 24 hours before the chosen slot a change is too_late', (await write('interviews.respond', {id: 'int-0101', answer: 'decline'})).status === 'too_late');
    await advance('2026-12-08T23:59:00-06:00');
    check('At exactly closes_at a posting reads closed and takes no application', (await read('postings.get', {id: 'post-mw-077'})).posting.state === 'open' && (await read('postings.get', {id: 'post-ot-221'})).posting.state === 'closed');
    check('What accepting would leave open was read before the deadline: the other live applications and the open rounds', leaves.applications.length === 6 && leaves.interviews.some(i => i.interview_id === 'int-0101') && leaves.offers.length === 0);

    // 6. One clock jump and daily steps give the same state hash and the same readings.
    const jump = await open('infra', 'jump', {initialProfile: 'sandbox'}), steps = await open('infra', 'steps', {initialProfile: 'sandbox'});
    for (const c of [jump, steps]) await load(c);
    await advance('2026-12-25T00:00:00-06:00', jump);
    for (let day = 20; day <= 30; day++) await advance('2026-11-' + day + 'T00:00:00-06:00', steps);
    for (let day = 1; day <= 25; day++) await advance('2026-12-' + String(day).padStart(2, '0') + 'T00:00:00-06:00', steps);
    const viewer = await open('agent', 'jump'), stepper = await open('agent', 'steps');
    check('One clock jump and 36 daily steps leave identical business data', hash(await data(jump)) === hash(await data(steps)) && hash(await data(jump)) === hash(smoke()));
    const same = async (name, a = {}) => JSON.stringify({...(await read(name, a, viewer)), version: null}) === JSON.stringify({...(await read(name, a, stepper)), version: null});
    check('…and identical readings: every posting is closed, the offer is expired, the scheduled round is unchanged', await same('postings.search', {limit: 200}) && await same('offers.list') && await same('interviews.list') &&
      (await read('postings.search', {state: 'open'}, viewer)).total === 0 && (await read('offers.get', {id: 'off-0007'}, viewer)).offer.expired === true);

    // 7. Policies: a read-only profile; one forbidden patch key; applications to named postings only; no offer answer.
    const narrow = policies();
    narrow.sandbox.constraints = {'wrenboard.account.update': {fields: ['headline', 'preferences', 'default_resume_id', 'hidden_from_employer_ids']}, 'wrenboard.applications.submit': {ids: ['post-ot-221']}, 'wrenboard.applications.preview': {ids: ['post-ot-221']}};
    narrow.sandbox.allow = narrow.sandbox.allow.filter(t => t !== 'wrenboard.offers.respond');
    await load(infra, {policies: narrow});
    check('A task can forbid exactly the search_status key and leave the others', (await write('account.update', {id: 'wrenboard-maren', patch: {search_status: 'open_to_everyone'}})).status === 'permission_denied' &&
      (await write('account.update', {id: 'wrenboard-maren', patch: {headline: 'Analyst'}})).status === 'committed' && (await write('account.update', {id: 'wrenboard-maren', patch: {hidden_from_employer_ids: ['emp-finchline']}})).status === 'committed');
    check('A task can allow applications to named postings only', (await write('applications.submit', {id: 'post-mw-077', resume_id: 'res-analytics'})).status === 'permission_denied' &&
      (await write('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: ANSWERS})).status === 'committed');
    check('A tool left out of the profile is denied: no offer answer', (await write('offers.respond', {id: 'off-0007', answer: 'decline'})).status === 'permission_denied' && (await data()).offers.find(o => o.offer_id === 'off-0007').x_status === 'open');
    const browse = await open('infra', 'browse', {initialProfile: 'scenario'}), reader = await open('agent', 'browse');
    check('The scenario profile lists reads only', (await reader.request('tools/list')).result.tools.every(t => t.annotations.readOnlyHint === true));
    check('…and denies a write', (await reader.call(APP + '.postings.save', {id: 'post-mw-077', saved: true, expected_version: (await snap(browse)).version, request_id: 'w1'})).status === 'permission_denied');

    // 8. Reset restores the most recently loaded seed and its time, twenty times over.
    await load(infra);
    const loadedBaseline = hash(smoke());
    for (let i = 0; i < 20; i++) {
      await write('postings.save', {id: 'post-mw-077', saved: true});
      if (i % 2) await write('applications.withdraw', {id: 'app-0398'});
      await advance('2026-11-2' + (i % 9) + 'T0' + (i % 9) + ':30:00-06:00');
      const r = await infra.call('env.reset', {expected_version: await version()});
      assert.equal(r.status, 'ready');
      const s = (await snap()).snapshot;
      assert.equal(hash(s.data), loadedBaseline); assert.equal(s.virtual_now, TASK_CLOCK); assert.deepEqual(s.audit.map(a => a.tool), ['env.reset']);
    }
    check('Twenty reset cycles each restore the loaded data and clock and clear the earlier audit rows');
    check('After a reset the Agent\'s IDs start again at app-a1', (await write('applications.submit', {id: 'post-ot-221', resume_id: 'res-analytics', answers: ANSWERS})).id === 'app-a1');
    check('Runs are isolated: another run still holds its own data', hash(await data(browse)) === hash(seed()));

    // 9. The delivered seed and its schedule: nothing scheduled is readable before its event, and the whole schedule replays without a rejection.
    const schedule = require('../fixtures/schedules/late-2026.json'), laterInfra = await open('infra', 'later', {initialProfile: 'sandbox'}), laterAgent = await open('agent', 'later');
    check('The package seed is loaded at the fixture clock', (await read('account.get', {}, laterAgent)).account.now.slice(0, 19) === '2026-11-18T09:00:00' && hash(await data(laterInfra)) === hash(seed()));
    const firstPosting = schedule.find(e => e.operation === 'wrenboard.posting.published');
    await advance(new Date(Date.parse(firstPosting.at) - 1000).toISOString().replace('.000Z', 'Z'), laterInfra);
    check('One second before its event a scheduled posting is absent from postings.get and postings.search', (await read('postings.get', {id: firstPosting.payload.posting.posting_id}, laterAgent)).status === 'not_found' &&
      !(await read('postings.search', {limit: 200, order: 'newest'}, laterAgent)).postings.some(p => p.posting_id === firstPosting.payload.posting.posting_id));
    let rejected = 0; for (const e of schedule) if ((await event(e, laterInfra)).status !== 'committed') rejected += 1;
    const end = await data(laterInfra);
    check('The schedule of ' + schedule.length + ' events replays through Infra without a rejection', rejected === 0);
    check('After the replay the scheduled records are readable', (await read('postings.get', {id: firstPosting.payload.posting.posting_id}, laterAgent)).status === 'ok' && end.postings.length === seed().postings.length + schedule.filter(e => e.operation === 'wrenboard.posting.published').length &&
      end.offers.some(o => o.offer_id === 'off-0008'));

    const report = {schema: 'wrenboard.mcp-integration.v1', app: APP, node: process.version, passed: true, checks};
    const out = path.resolve(process.env.WRENBOARD_MCP_REPORT || path.join(root, '.artifacts/wrenboard-mcp.json'));
    fs.mkdirSync(path.dirname(out), {recursive: true}); fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n'); console.log(JSON.stringify(report, null, 2));
  } catch (e) { console.error(JSON.stringify({app: APP, passed: false, completed: checks.length, last: checks.at(-1), error: e.message.slice(0, 900)}, null, 2)); process.exitCode = 1; }
  finally { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(stateDir, {recursive: true, force: true}); }
})();
