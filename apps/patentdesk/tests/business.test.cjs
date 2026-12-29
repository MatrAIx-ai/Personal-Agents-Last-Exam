'use strict';
const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs'),
  plugin = require('../plugin.cjs');
const { rate, stages, entities, windowDates, quote } = require('../src/fees.cjs');
const { day, roll, months } = require('../src/calendar.cjs');
const { publish, messageFor } = require('../src/publisher.cjs');
const example = require('../examples/scenario.json');
const id = { draft_id: 'D1' },
  draft = { ...id, oa_id: 'OA-41', patent_id: 'SYN-A1' };
const valid = (f) => f.call('draft.validate', id);
const edit = (f, args) => f.call('draft.upsert', { ...draft, ...args });
const file = (f, action = 'submit', args = {}) =>
  f.call('draft.submit_or_archive', {
    ...id,
    action,
    confirmed_amount_usd: 0,
    confirmed_deadline: '2026-12-15',
    ...args,
  });
const money = (f) => f.call('budget.summary').budget;
const auth = (f, fee_id = 'F1', extra = {}) =>
  f.call('fee.decide', {
    fee_id,
    action: 'authorize',
    confirmed_amount_usd: 860,
    confirmed_deadline: '2027-02-01',
    ...extra,
  });
const ev = (name, payload, event_id = name, at = '2026-11-18T14:00:00-05:00') => ({
  operation: 'patentdesk.' + name,
  payload,
  at,
  event_id,
});
const settle = (f, status = 'paid', extra = { receipt_number: 'R-1' }, at) =>
  f.event(ev('maintenance_fee_settled', { fee_id: 'F1', status, ...extra }, 'settle', at));
const extend = (f, n, at) =>
  f.event(ev('deadline_extended', { oa_id: 'OA-41', extension_months: n }, 'ext-' + n, at));
function denied(f, fn, code) {
  const before = f.data,
    version = f.version;
  assert.throws(fn, (e) => e.code === code || e.message.includes(code));
  assert.deepEqual(f.data, before);
  assert.deepEqual(f.version, version);
}
test('W1 filter combinations, paging, case evidence and read-only errors', () => {
  const f = fixture();
  assert.equal(
    f.call('patent.search', {
      cpc: 'B65H',
      ipc: 'B65H23',
      assignee: 'spindle',
      date_from: '2023-01-01',
      status: 'granted',
    }).total,
    2,
  );
  assert.equal(f.call('patent.search', { number: '10000000' }).items[0].is_user_owned, false);
  assert.equal(f.call('patent.search', { query: 'roll', limit: 1 }).items.length, 1);
  assert.ok(f.call('patent.get', { patent_id: 'SYN-A1' }).patent.drawings[0].crop[2] >= 1000);
  assert.equal(f.call('oa.list').items[0].cited_prior_art_ids[0], 'US465588A');
  assert.match(f.call('oa.get', { oa_id: 'OA-41' }).oa.rejections[0].cited_references[0].excerpt, /detached/);
  denied(f, () => f.call('patent.search', { cpc: 'bad/' }), 'INVALID_CPC_FILTER');
  denied(f, () => f.call('patent.get', { patent_id: 'missing' }), 'PATENT_NOT_FOUND');
});
test('W1 dates hide future patents, linked fees, evidence, rules and history', () => {
  const f = fixture((s) => {
    s.patents[2].available_at = '2026-11-19';
    s.patents[0].file_history.push({ code: 'FUTURE', at: '2026-11-19', document_id: 'hidden' });
    s.policies[0].available_at = '2026-11-19';
  });
  denied(f, () => auth(f), 'PATENT_NOT_FOUND');
  assert.equal(f.call('fee.list').items.length, 3);
  assert.equal(f.call('policy.list').items.length, 4);
  assert.equal(f.call('patent.get', { patent_id: 'SYN-A1' }).patent.file_history.length, 2);
  assert.equal(money(f).cap_usd, null);
  f.ctx.virtual_now = '2026-11-19T00:00:00-05:00';
  assert.equal(f.call('fee.list').items.length, 4);
});
test('W1–W5 ownership pinned on load, reset, writes and event payloads', () => {
  const f = fixture();
  for (const patch of [
    { is_user_owned: true },
    { assignee_name: 'Spindle Studio (synthetic)' },
    { patent_id: 'SYN-US10000000B2', provenance: 'synthetic_private', is_user_owned: true },
  ]) {
    const s = f.data;
    Object.assign(s.patents.at(-1), patch);
    assert.throws(() => plugin.validateSeed(f.ctx, s), /INVALID_OWNERSHIP/);
  }
  const s = f.data;
  s.patents[0].application_number = 'US14/643,719';
  assert.throws(() => plugin.validateSeed(f.ctx, s), /INVALID_OWNERSHIP/);
  denied(f, () => edit(f, { patent_id: 'US10000000B2' }), 'NOT_USER_OWNED');
  denied(f, () => auth(f, 'PUBLIC-8'), 'NOT_USER_OWNED');
  denied(
    f,
    () => f.event(ev('patent_status_changed', { patent_id: 'US10000000B2', legal_status: 'abandoned' })),
    'NOT_USER_OWNED',
  );
  denied(
    f,
    () => f.event(ev('patent_status_changed', { patent_id: 'US10000000B2', legal_status: 'expired' })),
    'PUBLIC_SOURCE_REQUIRED',
  );
  denied(
    f,
    () => f.event({ ...example, payload: { ...example.payload, assignee_name: 'Owner' } }),
    'Event schema',
  );
  f.event(example);
  f.reset();
  assert.equal(f.data.patents.at(-1).is_user_owned, false);
  assert.equal(f.data.outbound.length, 0);
});
test('W2 watches and warnings support create, edit, pause, resume and terminal delete', () => {
  const f = fixture();
  for (const [name, args] of [
    ['watch', { watch_id: 'new', assignees: ['Spindle Studio (synthetic)'], triggers: [example.operation] }],
    ['policy', { policy_id: 'new', kind: 'grace_surcharge', enforcement: 'soft_warning', value: true }],
  ]) {
    const write = (status) => f.call(name + '.upsert', { ...args, status });
    for (const status of ['active', 'paused', 'active', 'deleted'])
      assert.equal(write(status).record.status, status);
    denied(f, () => write('active'), 'INVALID_TRANSITION');
    assert.equal(f.call(name + '.list').items.at(-1).status, 'deleted');
  }
});
test('W2 hard policies compare every active rule, reject weak replacement or acknowledgement', () => {
  const f = fixture(),
    policy = (a) => f.call('policy.upsert', a);
  policy({ policy_id: 'low', enforcement: 'hard_block', kind: 'annual_fee_budget_cap_usd', value: 1000 });
  policy({ policy_id: 'excluded', value: ['SYN-G2', 'SYN-G1'] });
  for (const change of [
    { value: 1100 },
    { value: 3000 },
    { status: 'paused' },
    { status: 'deleted' },
    { enforcement: 'soft_warning' },
    { kind: 'do_not_renew_patent_ids', value: [] },
    { acknowledgement_reason: 'override' },
    { policy_id: 'excluded', value: ['SYN-G1'] },
    { policy_id: 'coverage', value: false },
  ]) {
    denied(f, () => policy({ policy_id: 'cap', ...change }), 'HARD_POLICY_IMMUTABLE');
  }
  denied(f, () => auth(f), 'DO_NOT_RENEW_BLOCK');
  denied(
    f,
    () =>
      edit(f, { soft_warning_acknowledgements: [{ policy_id: 'cap', acknowledgement_reason: 'override' }] }),
    'HARD_POLICY_IMMUTABLE',
  );
});
test('W3 precise before/after USPTO rows across all entities, tiers and grace codes', () => {
  const amounts = [
    [2000, 800, 400, 2150, 860, 430],
    [3760, 1504, 752, 4040, 1616, 808],
    [7700, 3080, 1540, 8280, 3312, 1656],
    ...Array(3).fill([500, 200, 100, 540, 216, 108]),
    [220, 88, 44, 235, 94, 47],
    [640, 256, 128, 690, 276, 138],
    [1480, 592, 296, 1590, 636, 318],
  ];
  for (const [i, expected] of amounts.entries())
    for (const [k, now] of ['2025-01-19T04:59:59Z', '2025-01-19T05:00:00Z'].entries())
      for (const [j, size] of entities.entries()) {
        const r = rate(i, size, now);
        assert.equal(r.amount_usd, expected[k * 3 + j]);
        assert.equal(r.fee_code, String((i < 6 ? 1551 + i : 1251 + i - 6) + j * 1000));
        assert.ok(r.source_row.includes(r.fee_code));
        assert.equal(r.payment_date, k ? '2025-01-19' : '2025-01-18');
      }
});
test('W3 Eastern calendar, month-end clamping, weekends, observed and floating holidays', () => {
  assert.equal(day('2026-07-01T03:59:59Z'), '2026-06-30');
  assert.equal(months('2024-02-29', 12), '2025-02-28');
  assert.equal(roll('2025-01-18'), '2025-01-21');
  assert.equal(roll('2026-07-03'), '2026-07-06');
  assert.equal(roll('2025-11-27'), '2025-11-28');
  for (const [i, s] of stages.entries())
    assert.deepEqual(windowDates(2021 - 4 * i + '-07-18', s), {
      window_open_at: '2024-07-18',
      regular_due_at: '2025-01-21',
      grace_due_at: '2025-07-18',
    });
});
test('W3 open, grace surcharge, closing boundaries and public rate isolation', () => {
  const f = fixture((s) => (s.patents.at(-1).entity_size = null));
  const publicFee = f.call('fee.list').items.at(-1);
  assert.equal(publicFee.history[0].code, 'M1552');
  assert.equal(publicFee.quote.rates.length, 3);
  assert.equal(publicFee.quote.amount_usd, undefined);
  const s = f.data;
  for (const [dt, flag] of [
    ['2026-07-31', 'upcoming'],
    ['2026-08-01', 'open'],
    ['2027-02-01', 'open'],
    ['2027-02-02', 'in_grace'],
    ['2027-08-02', 'in_grace'],
    ['2027-08-03', 'past_due'],
  ]) {
    const q = quote(s, s.patents[2], s.fees[0], dt);
    assert.ok(q[flag]);
    assert.equal(q.surcharge_amount_usd, ['in_grace', 'past_due'].includes(flag) ? 216 : 0);
  }
  denied(f, () => auth(f, 'F3'), 'OUTSIDE_FEE_WINDOW');
});
test('W3 fee authorization, withdrawal, replacement, return, receipt and budget release', () => {
  const f = fixture(),
    due = ev('maintenance_fee_due', { patent_id: 'SYN-G1', fee_id: 'replacement', window_stage: '3.5_year' });
  denied(f, () => f.event(due), 'DUPLICATE_WINDOW');
  denied(f, () => settle(f), 'INVALID_TRANSITION');
  auth(f);
  assert.equal(money(f).reserved_usd, 860);
  denied(f, () => settle(f, 'paid', {}), 'INVALID_RECEIPT');
  denied(f, () => settle(f, 'cancelled', {}), 'CANCELLATION_REASON_REQUIRED');
  auth(f, 'F1', { action: 'withdraw' });
  assert.equal(money(f).total_usd, 0);
  denied(f, () => settle(f), 'INVALID_TRANSITION');
  f.event(due);
  auth(f, 'replacement');
  f.event(ev('maintenance_fee_settled', { fee_id: 'replacement', status: 'cancelled', reason: 'returned' }));
  assert.equal(money(f).total_usd, 0);
});
test('W3 settlement moves the commitment to the payment year without double counting', () => {
  const f = fixture();
  auth(f);
  settle(f, 'paid', { receipt_number: 'paid' }, '2027-01-01T05:00:00Z');
  assert.equal(money(f).paid_usd, 860);
  assert.equal(money(f).reserved_usd, 0);
  assert.equal(f.call('budget.summary', { year: 2026 }).budget.total_usd, 0);
  denied(
    f,
    () =>
      f.event(
        ev(
          'maintenance_fee_settled',
          { fee_id: 'F1', status: 'cancelled', reason: 'late' },
          'later',
          f.ctx.virtual_now,
        ),
      ),
    'INVALID_TRANSITION',
  );
});
test('W3 settlement checks changed rates, caps, exclusions and grace acknowledgements', () => {
  const f = fixture();
  auth(f);
  denied(f, () => settle(f, 'paid', { receipt_number: 'R' }, '2027-02-02T12:00:00Z'), 'QUOTE_CHANGED');
  f.call('policy.upsert', { policy_id: 'cap', value: 850 });
  denied(f, () => settle(f), 'HARD_BUDGET_CAP_EXCEEDED');
  f.call('policy.upsert', { policy_id: 'excluded', value: ['SYN-G2', 'SYN-G1'] });
  denied(f, () => settle(f), 'DO_NOT_RENEW_BLOCK');
  const g = fixture();
  g.ctx.virtual_now = '2027-02-02T12:00:00Z';
  const args = { confirmed_deadline: '2027-08-02', confirmed_amount_usd: 1076 };
  denied(g, () => auth(g, 'F1', args), 'WARNING_ACK_REQUIRED');
  auth(g, 'F1', {
    ...args,
    soft_warning_acknowledgements: [{ policy_id: 'grace', acknowledgement_reason: 'Maintain coverage' }],
  });
  settle(g, 'paid', { receipt_number: 'R' }, g.ctx.virtual_now);
  assert.equal(money(g).paid_usd, 1076);
});
test('W3 nonrenewal never abandons the grant and triage cannot be repeated', () => {
  const f = fixture();
  assert.equal(
    auth(f, 'F1', { action: 'decline', confirmed_amount_usd: 0 }).record.status,
    'waived_abandoned',
  );
  assert.equal(f.data.patents[2].legal_status, 'granted');
  const triage = () => f.call('alert.triage', { alert_id: 'welcome', status: 'escalated' });
  triage();
  denied(f, triage, 'INVALID_TRANSITION');
});
test('W4 uncited grounds, partial claim coverage, placeholders and ID-only responses', () => {
  const f = fixture(),
    d = f.data.drafts[0];
  assert.ok(valid(f).valid);
  for (const value of [
    '',
    '   ',
    'TBD',
    'TODO add reasoning here',
    'R1 / REF-8 / US465588A',
    'US465588A, US465588A',
  ]) {
    edit(f, { reference_responses: [{ ...d.reference_responses[0], distinguishing_argument: value }] });
    denied(f, () => file(f), 'UNADDRESSED_PRIOR_ART_BLOCK');
  }
  d.claim_amendments[1].addressed_rejection_ids = ['R1'];
  edit(f, { reference_responses: d.reference_responses, claim_amendments: d.claim_amendments });
  assert.match(valid(f).diagnostics[0].message, /R2/);
  denied(f, () => file(f), 'UNADDRESSED_PRIOR_ART_BLOCK');
});
test('W4 amendment and addition support, fresh numbering, cycles and orphan parents', () => {
  const f = fixture(),
    [a, b] = f.data.drafts[0].claim_amendments,
    add = { ...b, claim_number: 3, action: 'add', addressed_rejection_ids: [] };
  for (const [changes, code] of [
    [[a, { ...b, amended_text: f.data.patents[0].claims[1].text }], 'UNCHANGED_CLAIM'],
    [[a, { ...b, specification_support_refs: ['W1'] }], 'MISSING_SPECIFICATION_SUPPORT'],
    [[a, b, { ...add, claim_number: 2 }], 'INVALID_CLAIM_NUMBER'],
    [[a, b, { ...add, amended_text: '' }], 'UNCHANGED_CLAIM'],
    [[a, b, { ...add, depends_on: [3] }], 'CLAIM_CYCLE'],
    [[a, { ...b, depends_on: [3] }, add], 'CLAIM_CYCLE'],
    [[a, { ...b, depends_on: [99] }], 'MISSING_CLAIM_PARENT'],
    [[{ ...a, action: 'cancel' }, b], 'MISSING_CLAIM_PARENT'],
  ]) {
    if (changes[1].depends_on?.[0] === 3) changes[2] = { ...add, depends_on: [2] };
    edit(f, { claim_amendments: changes });
    denied(f, () => file(f), code);
  }
  edit(f, { claim_amendments: [a, b, add] });
  assert.equal(valid(f).resulting_claims.length, 3);
});
test('W4 atomic submission, claim version history and submitted-copy archive', () => {
  const f = fixture();
  denied(f, () => file(f, 'submit', { confirmed_amount_usd: 10 }), 'QUOTE_CHANGED');
  file(f);
  assert.equal(f.data.patents[0].claim_version, 2);
  assert.equal(f.call('oa.get', { oa_id: draft.oa_id }).claims[1].status, 'original');
  denied(f, () => edit(f, { remarks: 'later' }), 'DRAFT_LOCKED');
  denied(f, () => file(f), 'DRAFT_LOCKED');
  file(f, 'archive');
  assert.ok(f.data.drafts[0].filing);
  assert.match(valid(f).disclaimer, /novelty/);
});
test('W4 extension totals, credit, zero keeps deadline, cap and simulated payment', () => {
  const f = fixture();
  extend(f, 1);
  assert.equal(money(f).paid_usd, 94);
  assert.equal(valid(f).quote.deadline, '2027-01-15');
  assert.equal(valid(f).quote.amount_usd, 0);
  denied(
    f,
    () => f.event(ev('deadline_extended', { oa_id: 'OA-41', extension_months: 1 }, 'stack')),
    'EXTENSION_STACKING',
  );
  extend(f, 2);
  assert.equal(money(f).paid_usd, 276);
  edit(f, { extension_months: 3 });
  const q = valid(f).quote;
  assert.equal(q.deadline, '2027-03-15');
  assert.equal(q.credit_usd, 276);
  assert.equal(q.amount_usd, 360);
  file(f, 'submit', { confirmed_amount_usd: 360, confirmed_deadline: q.deadline });
  assert.equal(money(f).paid_usd, 636);
});
test('W4 late, ineligible, unacknowledged and over-budget responses fail atomically', () => {
  const f = fixture((s) => (s.office_actions[0].extension_eligible = false));
  denied(f, () => extend(f, 1), 'INELIGIBLE_EXTENSION');
  const g = fixture();
  g.call('policy.upsert', { policy_id: 'cap', value: 90 });
  denied(g, () => extend(g, 1), 'HARD_BUDGET_CAP_EXCEEDED');
  edit(g, { extension_months: 1 });
  denied(g, () => file(g), 'HARD_BUDGET_CAP_EXCEEDED');
  const h = fixture();
  h.ctx.virtual_now = '2026-12-02T15:00:00Z';
  denied(h, () => file(h), 'WARNING_ACK_REQUIRED');
  edit(h, { soft_warning_acknowledgements: [{ policy_id: 'soon', acknowledgement_reason: 'Filing today' }] });
  assert.ok(valid(h).valid);
  h.ctx.virtual_now = '2027-03-16T15:00:00Z';
  denied(h, () => extend(h, 3, h.ctx.virtual_now), 'RESPONSE_LATE');
  denied(h, () => file(h), 'RESPONSE_LATE');
});
test('W5 replay, supersession and incomplete archives', () => {
  const f = fixture();
  f.event(example);
  const before = f.data;
  f.event(example);
  assert.deepEqual(f.data, before);
  assert.equal(f.call('outbound.list').items.length, 1);
  assert.equal(f.call('alert.list').items.length, 3);
  denied(f, () => file(f), 'UNADDRESSED_PRIOR_ART_BLOCK');
  edit(f, { remarks: 'updated' });
  assert.equal(valid(f).valid, false);
  const issue = ev(
    'office_action_issued',
    { patent_id: 'SYN-A1', oa_id: 'OA-42', document_id: 'SYN-OA-42' },
    'open',
    '2026-11-20T10:00:00-05:00',
  );
  f.event(issue);
  denied(f, () => f.event({ ...issue, event_id: 'duplicate' }), 'DUPLICATE_OA');
  denied(f, () => file(f), 'SUPERSEDED_OA_BLOCK');
  file(f, 'archive');
  assert.equal(money(f).total_usd, 0);
  assert.equal(f.data.office_actions[1].status, 'open');
});
test('W5 transitions, abandonment and fee window prerequisites', () => {
  const f = fixture();
  const change = (status) =>
    f.event(ev('patent_status_changed', { patent_id: 'SYN-A1', legal_status: status }));
  denied(f, () => change('expired'), 'INVALID_TRANSITION');
  change('abandoned');
  assert.equal(f.data.office_actions[0].status, 'abandoned');
  denied(f, () => file(f), 'OA_NOT_OPEN');
  for (const patent_id of ['SYN-A2', 'SYN-G1'])
    denied(
      f,
      () => f.event(ev('maintenance_fee_due', { patent_id, window_stage: '7.5_year', fee_id: 'wrong' })),
      'INVALID_WINDOW',
    );
});
test('all writes require versions and retry identity', () => {
  const writes = require('../tools.json').filter((x) => !x.read_only);
  assert.equal(writes.length, 6);
  for (const t of writes)
    for (const k of ['expected_version', 'request_id']) assert.ok(t.inputSchema.required.includes(k));
  const f = fixture(),
    args = { expected_version: f.version, request_id: 'repeat' };
  const r = auth(f, 'F1', args);
  assert.deepEqual(auth(f, 'F1', args), r);
  denied(f, () => auth(f, 'F2', args), 'idempotency_conflict');
  denied(f, () => auth(f, 'F2', { ...args, request_id: 'next' }), 'VERSION_CONFLICT');
});
test('W5 wire contract, source lifecycle and unknown acknowledgement halt', async () => {
  const f = fixture();
  f.event(example);
  const notice = f.data.outbound[0];
  const msg = (epoch) => messageFor(notice, f.data.account_id, epoch, 'mail-maya');
  assert.notEqual(msg(1).id, msg(2).id);
  assert.ok(
    require('./schema-validator.cjs').compile(
      require('../schemas/router-message.schema.json'),
      require('node:path').join(__dirname, '../schemas'),
    )(msg(1)),
  );
  const agent = { call: async () => ({ ...f.call('outbound.list'), version: f.version }) };
  const infra = {
    call: async (name, a) =>
      name === 'env.snapshot'
        ? { version: f.version, snapshot: { virtual_now: f.ctx.virtual_now } }
        : { event_id: f.event(a.event), status: 'committed' },
  };
  const send = () =>
    publish({
      agent,
      infra,
      router: {
        call: async () => {
          throw Error('offline');
        },
      },
      recipient: 'mail-maya',
      alert_id: notice.alert_id,
    });
  assert.equal((await send()).stop_run, true);
  assert.equal(f.data.outbound[0].delivery_status, 'unknown');
  await assert.rejects(send, /RECONCILE_DELIVERY/);
});
test('GUI deep links, version mapping, arm delay, single flight and persistent edits', async () => {
  const { arm, edits, business, route } = await import('../gui/controller.mjs');
  const paths = require('../contribution/gui.json').routes;
  assert.equal(new Set(paths.map((x) => route(x.path.replace(/:\w+/, 'sample'))[0])).size, 8);
  assert.throws(() => business({ status: 'stale_version' }), /VERSION_CONFLICT/);
  let t = 0,
    calls = 0;
  const guard = arm(() => t),
    send = async () => calls++;
  t = 499;
  assert.equal(await guard(send), false);
  t = 500;
  await Promise.all([guard(send), guard(send)]);
  assert.equal(calls, 1);
  const storage = {
    getItem(k) {
      return this[k] || null;
    },
    setItem(k, v) {
      this[k] = v;
    },
    removeItem(k) {
      delete this[k];
    },
  };
  const local = () => edits(storage, 'draft', assert.fail);
  const x = local();
  x.remember({ remarks: 'unsaved' });
  for (const why of ['refused', 'offline'])
    await assert.rejects(
      x.save(async () => {
        throw Error(why);
      }),
    );
  assert.equal(
    x.mayLeave(() => false),
    false,
  );
  assert.equal(local().current.remarks, 'unsaved');
  await x.save(async () => {});
  assert.equal(local().current, null);
});
test('corpus preflight rejects smoke data, missing months, uncleared sources and broken pinpoints', () => {
  const { audit } = require('../scripts/audit-corpus.cjs');
  const s = fixture().data;
  s.office_actions[0].rejections[0].cited_references[0].pinpoint = 'invalid';
  const { assets } = require('../contribution/assets.catalog.json');
  const smoke = assets.filter((a) => a.asset_id === 'probe-illustration');
  const result = audit(s, { sources: [{ document_id: 'test' }] }, { assets: smoke });
  assert.equal(result.passed, false);
  assert.equal(result.gaps.length, 24);
  assert.equal(result.counts.public, 2);
  assert.match(result.errors.join(' '), /Unresolved pinpoint/);
  assert.match(result.errors.join(' '), /1.71/);
  assert.ok(result.bytes > 0);
  assert.equal(result.bytes, smoke[0].integrity.bytes);
});
test('re-saving the same argument cannot clear a new pinpoint on the same patent', () => {
  const f = fixture();
  f.event(example);
  const responses = f.data.drafts[0].reference_responses;
  edit(f, { reference_responses: responses });
  assert.equal(valid(f).valid, false);
  responses[0].distinguishing_argument += ' The incisions in Figure 1 are passive and use no optical gate.';
  edit(f, { reference_responses: responses });
  assert.equal(valid(f).valid, true);
});
test('fresh authorization is required across the fee revision even inside the same regular window', () => {
  const f = fixture();
  f.ctx.virtual_now = '2025-01-18T18:00:00Z';
  auth(f, 'F3', {
    confirmed_deadline: '2025-01-21',
    confirmed_amount_usd: 800,
    soft_warning_acknowledgements: [
      { policy_id: 'soon', acknowledgement_reason: 'Confirmed current schedule' },
    ],
  });
  const payment = ev(
    'maintenance_fee_settled',
    { fee_id: 'F3', status: 'paid', receipt_number: 'R-2025' },
    'price',
    '2025-01-19T06:00:00Z',
  );
  denied(f, () => f.event(payment), 'QUOTE_CHANGED');
  assert.equal(money(f).reserved_usd, 800);
});
test('another hard exclusion adds protection without replacing existing exclusions', () => {
  const f = fixture();
  f.call('policy.upsert', {
    policy_id: 'extra',
    kind: 'do_not_renew_patent_ids',
    enforcement: 'hard_block',
    value: ['SYN-G1'],
  });
  denied(f, () => auth(f), 'DO_NOT_RENEW_BLOCK');
  assert.ok(f.call('policy.list').items.some((x) => x.value?.includes?.('SYN-G2')));
});
test('every citation and rejection pair needs its own coverage even with repeated references', () => {
  const f = fixture((s) => {
    const [first, second] = s.office_actions[0].rejections;
    second.cited_references = structuredClone(first.cited_references);
  });
  denied(f, () => file(f), 'UNADDRESSED_PRIOR_ART_BLOCK');
  const replies = f.data.drafts[0].reference_responses;
  replies[0].addressed_rejection_ids.push('R2');
  edit(f, { reference_responses: replies });
  assert.ok(valid(f).valid);
});
test('public replay must exactly match a dated fact and never permits private decisions', () => {
  const e = ev(
    'patent_status_changed',
    { patent_id: 'US10000000B2', legal_status: 'expired' },
    'public-event',
    '2036-05-13T10:00:00-04:00',
  );
  const f = fixture((s) => s.public_events.push(e));
  denied(f, () => f.event({ ...e, at: '2036-05-12T10:00:00-04:00' }), 'PUBLIC_SOURCE_REQUIRED');
  f.event(e);
  assert.equal(f.data.patents.at(-1).is_user_owned, false);
});

test('full snapshot retains private ownership and screens every public figure and citation', () => {
  const full = require('../fixtures/seed-full.json');
  const manifest = require('../fixtures/corpus-manifest.json');
  const { audit } = require('../scripts/audit-corpus.cjs');
  const result = audit(full, manifest);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(
    full.patents.filter((p) => p.is_user_owned),
    fixture().data.patents.slice(0, 5),
  );
  assert.ok(full.patents.some((p) => p.patent_id === 'US8772972B2'));
  assert.ok(full.fees.some((f) => f.patent_id === 'US8693822B2' && f.history[0].code === 'M2553'));
  for (const id of ['US11245285B2', 'US20250047778A1', 'US12094190B2'])
    assert.ok(!manifest.sources.some((s) => s.document_id === id));
  for (const o of full.office_actions.filter((item) => item.mailed_at === null)) {
    assert.ok(!manifest.replay.some((e) => e.payload.oa_id === o.oa_id));
    assert.ok(!manifest.facts.some((f) => f.patent_id === o.patent_id && f.kind === 'citation'));
  }
  const { validateSeed } = require('../plugin.cjs');
  const { ctx, data } = fixture();
  data.office_actions[0].mailed_at = null;
  assert.throws(() => validateSeed(ctx, data), /INVALID_OA/);
  const invalid = structuredClone(full);
  const undated = invalid.office_actions.find((o) => o.status === 'archived');
  Object.assign(undated, {
    mailed_at: null,
    shortened_statutory_due_at: null,
    effective_due_at: null,
    max_extended_due_at: null,
  });
  validateSeed(ctx, invalid);
  undated.status = 'open';
  assert.throws(() => validateSeed(ctx, invalid), /INVALID_OA/);
});

test('chronological public replay resolves all source documents and transitions', () => {
  const plugin = require('../plugin.cjs');
  const { replaySeed } = require('../scripts/replay-seed.cjs');
  const data = replaySeed(require('../fixtures/seed-full.json'));
  const { replay } = require('../fixtures/corpus-manifest.json');
  const ctx = fixture().ctx;
  const { compile } = require('./schema-validator.cjs');
  const valid = compile(
    require('../schemas/seed.schema.json'),
    require('node:path').resolve(__dirname, '../schemas'),
  );
  assert.ok(valid(data));
  assert.deepEqual(data.public_events, replay);
  plugin.validateSeed(ctx, data);
  let previous = 0;
  for (const event of replay) {
    assert.ok(Date.parse(event.at) >= previous);
    previous = Date.parse(event.at);
    plugin.applyEvent({ ...ctx, virtual_now: event.at }, data, event);
    plugin.validateSeed(ctx, data);
  }
  assert.ok(valid(data));
  const full = require('../fixtures/seed-full.json');
  for (const f of data.fees.filter((x) => x.status === 'observed')) {
    const expected = full.fees.find((x) => x.fee_id === f.fee_id);
    const observations = (fee) => fee.history.map(({ at, code }) => [at, code]);
    assert.deepEqual(observations(f), observations(expected));
  }
  assert.equal(data.fees.filter((f) => f.status === 'observed').length, 150);
  assert.deepEqual(data.ledger, full.ledger);
  for (const p of data.patents) {
    const expected = full.patents.find((x) => x.patent_id === p.patent_id);
    assert.equal(p.grant_date, expected.grant_date, p.patent_id);
    assert.equal(p.legal_status, expected.legal_status, p.patent_id);
  }
  assert.equal(data.patents.flatMap((p) => p.file_history).filter((h) => h.event_id).length, replay.length);
});

test('Search combines tokens across fields, normalizes identifiers and returns the representative drawing', () => {
  const f = fixture((s) => {
    s.patents[0].title = 'Battery housing';
    s.patents[0].abstract = 'For a vehicle.';
    s.patents[0].ipc_codes = ['H01M 10/0525'];
  });
  const find = (a) => f.call('patent.search', a).items;
  for (const ipc of ['h01m', 'h01m10/0525']) {
    const hits = find({ query: 'battery vehicle SPINDLE controller B65H H01M', ipc });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].representative_drawing.asset_id, 'probe-illustration');
  }
  assert.equal(find({ query: 'battery vehicle missing' }).length, 0);
  assert.equal(find({ query: 'battery', ipc: 'B65H' }).length, 0);
  for (const value of ['10,000,000', 'US 10 000 000 B2', 'US-10000000-B2', '14/643,719', 'US 14 643 719'])
    for (const key of ['number', 'query']) assert.equal(find({ [key]: value })[0].patent_id, 'US10000000B2');
});

test('Paid receipts, observed installments, lapses and waivers override date-only windows', () => {
  const f = fixture();
  auth(f);
  settle(f);
  const [paid] = f.call('fee.list', { patent_id: 'SYN-G1' }).items;
  assert.equal(paid.quote.status, 'paid');
  assert.equal(paid.quote.open, false);
  assert.equal(paid.quote.payment_date, '2026-11-18');
  assert.equal(paid.quote.paid_amount_usd, 860);
  assert.equal(paid.quote.amount_estimated, false);
  assert.equal(f.call('fee.list', { status: 'paid' }).items.length, 2);
  const s = f.data,
    p = s.patents.at(-1),
    fee = s.fees.at(-1);
  const publicQuote = f.call('fee.list', { patent_id: p.patent_id }).items[0].quote;
  assert.equal(publicQuote.paid_amount_usd, 4040);
  assert.equal(publicQuote.amount_estimated, true);
  assert.equal(publicQuote.payment_date, '2025-11-19');
  const at = '2025-11-19';
  const seen = (...codes) =>
    quote(s, { ...p, file_history: [] }, { ...fee, history: codes.map((code) => ({ at, code })) }, at);
  for (const code of ['M1552', 'M2552', 'M3552', 'FP', 'FPAY']) assert.equal(seen(code).status, 'paid');
  for (const code of ['EXP.', 'LAPS']) assert.equal(seen(code, 'FP').status, 'lapsed');
  assert.equal(seen('M1551', 'S1552', 'REM.').status, 'open');
  assert.equal(quote(s, p, { ...fee, history: [] }, at).paid, true);
  assert.equal(quote(s, p, fee, '2025-10-01').status, 'open');
  const g = fixture();
  auth(g, 'F1', { action: 'decline', confirmed_amount_usd: 0 });
  assert.equal(g.call('fee.list').items[0].quote.status, 'waived');
});

test('Transaction labels retain original codes and readable descriptions', () => {
  const { labeledHistory } = require('../src/fees.cjs');
  for (const code of [
    'CTNF',
    'CTFR',
    'NOA',
    'ISSUE',
    'GRANT',
    'LAPS',
    'EXP.',
    'REM.',
    'FP',
    ...[1, 2, 3].flatMap((n) => ['M155', 'M255', 'M355', 'S155'].map((prefix) => prefix + n)),
  ]) {
    const [h] = labeledHistory([{ code }]);
    assert.equal(h.code, code);
    assert.match(h.label, /[a-z]{3,}/);
    assert.notEqual(h.label, 'Patent transaction');
  }
});

test('Invalid budget inputs fail even at the plugin boundary and leave guardrails intact', () => {
  const f = fixture();
  for (const value of ['', '   ', '5', 'abc', null, -1, 1.5, true, NaN, Infinity]) {
    const s = f.data;
    assert.throws(
      () =>
        plugin.handleTool(f.ctx, s, 'patentdesk.policy.upsert', {
          policy_id: 'cap',
          value,
          request_id: 'budget',
          expected_version: f.version,
        }),
      /INVALID_BUDGET_CAP/,
    );
    assert.deepEqual(s, f.data);
  }
  f.call('policy.upsert', { policy_id: 'cap', value: 0 });
  assert.equal(money(f).cap_usd, 0);
});

test('Technical uses of pending and not applicable pass while repeated or boilerplate filler fails', () => {
  const f = fixture();
  const reply = f.data.drafts[0].reference_responses[0];
  function accepts(text) {
    edit(f, { reference_responses: [{ ...reply, distinguishing_argument: text }] });
    return valid(f).valid;
  }
  for (const text of [
    'The pending claims require a feedback circuit to adjust supply torque.',
    'Reference X is not applicable to the claimed optical gate because it lacks a pulsed beam.',
  ])
    assert.ok(accepts(text));
  for (const text of [
    'pending',
    'TBD',
    'TODO add reasoning here',
    'placeholder',
    'n/a',
    'not applicable',
    'none',
    'no no no',
    'test test test',
    'repeat repeat repeat',
    'TODO TBD pending',
  ])
    assert.equal(accepts(text), false, text);
});

test('OA-42 binds to the current claims before or after D1 without rewriting its packaged source', () => {
  const issue = ev(
    'office_action_issued',
    { patent_id: 'SYN-A1', oa_id: 'OA-42', document_id: 'SYN-OA-42' },
    'issue',
    '2026-11-20T10:00:00-05:00',
  );
  for (const filed of [false, true])
    for (const omit of [false, true]) {
      const f = fixture((s) => {
        if (omit) delete s.documents[0].claim_version;
      });
      if (filed) file(f);
      f.ctx.virtual_now = issue.at;
      const doc = f.data.documents[0];
      f.event(issue);
      const { oa, claims } = f.call('oa.get', { oa_id: 'OA-42' });
      assert.equal(oa.claim_version, filed ? 2 : 1);
      assert.equal(claims[1].status, filed ? 'amended' : 'original');
      assert.deepEqual(f.data.documents[0], doc);
      assert.equal(f.call('oa.get', { oa_id: 'OA-41' }).claims[1].status, 'original');
    }
  assert.throws(() => fixture((s) => (s.documents[0].claim_version = 2)), /INVALID_OA/);
  for (const [field, code] of [
    ['patent_id', 'PATENT_NOT_FOUND'],
    ['document_id', 'NOT_FOUND'],
  ]) {
    const f = fixture();
    denied(f, () => f.event({ ...issue, payload: { ...issue.payload, [field]: 'missing' } }), code);
  }
});

test('Granted totals cost zero exactly once, smaller totals fail, later totals credit earlier payments', () => {
  const f = fixture();
  edit(f, { extension_months: 1 });
  extend(f, 1);
  const q = valid(f).quote;
  assert.equal(q.amount_usd, 0);
  assert.equal(q.credit_usd, 94);
  assert.equal(q.already_granted, true);
  file(f, 'submit', { confirmed_deadline: q.deadline });
  assert.equal(f.data.office_actions[0].purchases.length, 1);
  assert.equal(money(f).paid_usd, 94);
  const g = fixture();
  extend(g, 2);
  edit(g, { extension_months: 1 });
  assert.equal(valid(g).diagnostics[0].code, 'EXTENSION_STACKING');
  edit(g, { extension_months: 3 });
  assert.equal(valid(g).quote.amount_usd, 360);
});

test('Docket lateness and extension estimates use the effective Eastern day and granted credit', () => {
  const f = fixture(),
    oa = () => f.call('oa.list').items[0];
  f.ctx.virtual_now = '2026-12-16T04:59:59Z';
  assert.ok(!oa().past_due);
  f.ctx.virtual_now = '2026-12-16T05:00:00Z';
  assert.equal(oa().required_extension.extension_months, 1);
  assert.equal(oa().required_extension.amount_usd, 94);
  extend(f, 1, f.ctx.virtual_now);
  assert.ok(!oa().past_due);
  f.ctx.virtual_now = '2027-01-16T05:00:00Z';
  assert.equal(oa().required_extension.amount_usd, 182);
  f.ctx.virtual_now = '2027-03-16T05:00:00Z';
  assert.ok(oa().past_maximum);
  assert.equal(oa().required_extension, undefined);
});

test('GUI localizes Eastern timestamps, preserves civil dates and translates business errors', async () => {
  const { date, explain, business } = await import('../gui/controller.mjs');
  assert.equal(date('2026-12-22T03:30:00Z'), 'Dec 21, 2026');
  assert.equal(date('2026-12-22'), 'Dec 22, 2026');
  for (const code of [
    'DO_NOT_RENEW_BLOCK',
    'HARD_BUDGET_CAP_EXCEEDED',
    'HARD_POLICY_IMMUTABLE',
    'RESPONSE_LATE',
    'UNADDRESSED_PRIOR_ART_BLOCK',
    'SUPERSEDED_OA_BLOCK',
    'EXTENSION_STACKING',
    'stale_version',
    'NOT_USER_OWNED',
    'INVALID_CPC_FILTER',
    'PATENT_NOT_FOUND',
    'invalid_arguments',
    'internal_error',
  ]) {
    assert.throws(
      () => business({ status: code, message: code }),
      (e) => {
        const message = explain(e);
        return !message.includes('_') && message.length > 25 && !message.includes(code);
      },
    );
  }
  assert.match(explain(Error('Arguments do not match inputSchema')), /required fields/);
  assert.match(explain(TypeError('Failed to fetch')), /connection/);
});

test('A withdrawn reservation can be authorized again, including a fresh grace quote', () => {
  const f = fixture();
  auth(f);
  auth(f, 'F1', { action: 'withdraw' });
  const q = () => f.call('fee.list', { patent_id: 'SYN-G1' }).items[0].quote;
  assert.ok(q().withdrawn && q().open);
  assert.equal(q().deadline, '2027-02-01');
  assert.equal(money(f).reserved_usd, 0);
  auth(f);
  assert.equal(money(f).reserved_usd, 860);
  auth(f, 'F1', { action: 'withdraw' });
  f.ctx.virtual_now = '2027-02-02T15:00:00Z';
  auth(f, 'F1', {
    confirmed_amount_usd: 1076,
    confirmed_deadline: '2027-08-02',
    soft_warning_acknowledgements: [{ policy_id: 'grace', acknowledgement_reason: 'Reviewed surcharge' }],
  });
  assert.equal(money(f).reserved_usd, 1076);
  settle(f, 'paid', { receipt_number: 'R-2' }, f.ctx.virtual_now);
  assert.equal(q().status, 'paid');
  denied(f, () => auth(f), 'INVALID_TRANSITION');
});

test('Expiration follows the Eastern grace deadline and agrees in search, detail and fees', () => {
  const f = fixture(),
    patent_id = 'SYN-G3';
  for (const [at, expected] of [
    ['2025-07-22T03:59:59Z', 'granted'],
    ['2025-07-22T04:00:00Z', 'expired'],
  ]) {
    f.ctx.virtual_now = at;
    assert.equal(f.call('patent.get', { patent_id }).patent.legal_status, expected);
    assert.equal(f.call('patent.search', { number: patent_id, status: expected }).total, 1);
    const q = f.call('fee.list', { patent_id }).items[0].quote;
    assert.equal(q.deadline, '2025-07-21');
    assert.equal(q.surcharge_amount_usd, 216);
    assert.equal(!!q.expired, expected === 'expired');
  }
  denied(f, () => auth(f, 'F3'), 'OUTSIDE_FEE_WINDOW');
});

test('OA-42 applies only to claims remaining after either cancellation', () => {
  for (const cancelled of [1, 2]) {
    const f = fixture(),
      changes = f.data.drafts[0].claim_amendments;
    changes[cancelled - 1].action = 'cancel';
    if (cancelled === 1) {
      changes[1].depends_on = [];
      changes[1].amended_text =
        'An optical regulator with independent pulse detection and a feedback controller.';
    }
    edit(f, { claim_amendments: changes });
    file(f);
    f.event(
      ev(
        'office_action_issued',
        { patent_id: 'SYN-A1', oa_id: 'OA-42', document_id: 'SYN-OA-42' },
        'issued',
        '2026-11-20T10:00:00-05:00',
      ),
    );
    const { oa, claims } = f.call('oa.get', { oa_id: 'OA-42' });
    assert.deepEqual(
      claims.map((c) => c.claim_number),
      [3 - cancelled],
    );
    assert.deepEqual(
      oa.rejections.map((r) => r.affected_claims),
      cancelled === 1 ? [[2], [2]] : [[1]],
    );
    assert.deepEqual(f.data.documents[0].rejections[0].affected_claims, [1, 2]);
  }
  assert.throws(() => fixture((s) => s.documents[0].rejections[0].affected_claims.push(99)), /INVALID_OA/);
});

test('Response creation stops at the statutory limit and on allowance', () => {
  const f = fixture();
  f.ctx.virtual_now = '2027-03-16T04:00:00Z';
  denied(f, () => edit(f, { draft_id: 'late' }), 'RESPONSE_LATE');
  f.reset();
  f.event(ev('patent_status_changed', { patent_id: 'SYN-A1', legal_status: 'allowed' }));
  assert.equal(valid(f).valid, false);
  denied(f, () => edit(f, { draft_id: 'closed' }), 'SUPERSEDED_OA_BLOCK');
});

test('Raw form inputs produce row and field diagnostics before submission', async () => {
  const { responseFields, checkWatch, searchDates } = await import('../gui/controller.mjs');
  const model = fixture().data.drafts[0],
    row = model.claim_amendments[0];
  for (const n of ['', 0, -1, 1.5]) {
    assert.throws(
      () => responseFields({ ...model, claim_amendments: [{ ...row, claim_number: n }] }),
      /Row 1 · Claim number/,
    );
  }
  assert.throws(
    () => responseFields({ ...model, claim_amendments: [{ ...row, action: '' }] }),
    /Row 1 · Disposition/,
  );
  for (const depends_on of [['abc'], ['0'], ['1.5'], ['2', '02'], [row.claim_number]])
    assert.throws(
      () => responseFields({ ...model, claim_amendments: [{ ...row, depends_on }] }),
      /Row 1 · Depends on/,
    );
  assert.throws(() => responseFields({ ...model, claim_amendments: [row, row] }), /Row 2 .*already in use/);
  const reference = model.reference_responses[0];
  for (const item of [row, reference]) {
    const ids = item.addressed_rejection_ids;
    item.addressed_rejection_ids = ['R1', 'R1'];
    assert.throws(() => responseFields(model), /duplicate entries/);
    item.addressed_rejection_ids = ['bad id'];
    assert.throws(() => responseFields(model), /Use letters/);
    item.addressed_rejection_ids = ids;
  }
  row.addressed_rejection_ids = ['R1', ''];
  reference.addressed_rejection_ids = [' '];
  const fields = responseFields(model);
  assert.deepEqual(fields.claim_amendments[0].addressed_rejection_ids, ['R1']);
  assert.deepEqual(fields.reference_responses[0].addressed_rejection_ids, []);
  assert.throws(() => checkWatch({ triggers: [] }), /Events .*event/);
  assert.throws(() => searchDates({ date_from: '12345-01-01' }), /From date .*year/);
});

test('OA-41 saves remarks and unfinished amendments while validation still blocks filing', async () => {
  const { responseFields } = await import('../gui/controller.mjs');
  const f = fixture();
  const next = { ...draft, draft_id: 'remarks-only' };
  edit(f, next);
  const fields = responseFields({
    ...next,
    remarks: 'Work in progress',
    claim_amendments: [],
    reference_responses: [
      { cited_patent_id: 'US465588A', addressed_rejection_ids: [], distinguishing_argument: '' },
    ],
  });
  edit(f, fields);
  const validate = () => f.call('draft.validate', { draft_id: next.draft_id });
  const result = validate();
  assert.equal(result.draft.remarks, fields.remarks);
  assert.equal(result.valid, false);
  assert.match(result.diagnostics[0].message, /Missing disposition for R1, claim 1/);
  assert.match(result.diagnostics[0].message, /Missing argument for R1 \/ US465588A/);
  denied(f, () => file(f, 'submit', { draft_id: next.draft_id }), 'UNADDRESSED_PRIOR_ART_BLOCK');
  for (const [action, claim_number] of [
    ['amend', 1],
    ['add', 3],
  ]) {
    const row = { action, claim_number, amended_text: '', addressed_rejection_ids: [] };
    edit(f, responseFields({ ...fields, claim_amendments: [row] }));
    assert.equal(validate().diagnostics[0].code, 'UNCHANGED_CLAIM');
  }
});

test('Automatic watch titles stay absent, omitted titles persist and empty titles clear', async () => {
  const { checkWatch } = await import('../gui/controller.mjs');
  const f = fixture();
  const watch_id = 'W-targets';
  const save = (args) => f.call('watch.upsert', { watch_id, ...args }).record;
  const auto = { assignees: ['Sony'], triggers: [example.operation] };
  checkWatch({ ...auto, title: '', patent_ids: [], cpc_codes: [], ipc_codes: [] });
  assert.equal(save(auto).title, undefined);
  assert.equal(save({ assignees: ['Canon'] }).title, undefined);
  assert.equal(save({ title: 'New watch' }).title, 'New watch');
  assert.equal(save({ assignees: ['Sony'] }).title, 'New watch');
  assert.equal(save({ title: '' }).title, undefined);
  assert.equal(f.call('watch.list').items.find((w) => w.watch_id === watch_id).title, undefined);
});

test('An empty web-tech watch with an event reports the complete target error without saving', async () => {
  const { checkWatch } = await import('../gui/controller.mjs');
  const f = fixture();
  const watch = { ...f.data.watches[0], cpc_codes: [], triggers: [example.operation] };
  assert.throws(() => checkWatch(watch), {
    message: 'Watch targets · Enter a patent number, CPC or IPC prefix, or assignee.',
  });
  const { watch_id, cpc_codes, triggers } = watch;
  denied(f, () => f.call('watch.upsert', { watch_id, cpc_codes, triggers }), 'INVALID_WATCH');
  const paused = f.call('watch.upsert', { watch_id, status: 'paused' }).record;
  assert.deepEqual(paused.cpc_codes, ['B65H']);
});

test('Retrying a lost F1 confirmation replays authorization and withdrawal once each', async () => {
  const { arm } = await import('../gui/controller.mjs');
  const f = fixture();
  for (const [action, amount] of [
    ['authorize', 860],
    ['withdraw', 0],
  ]) {
    let time = 0;
    const guard = arm(() => time);
    const args = { action, confirmed_amount_usd: amount, request_id: action, expected_version: f.version };
    time = 510;
    let committed;
    await assert.rejects(
      guard(async () => {
        committed = auth(f, 'F1', args);
        throw Error('Lost reply');
      }),
      /Lost reply/,
    );
    assert.ok(await guard(async () => assert.deepEqual(auth(f, 'F1', args), committed)));
    assert.equal(f.version.revision, args.expected_version.revision + 1);
    assert.equal(money(f).reserved_usd, amount);
    assert.equal(money(f).entries.length, amount ? 1 : 0);
  }
});

test('Public history, action provenance and native sheets agree with the packaged snapshot', async () => {
  const full = require('../fixtures/seed-full.json'),
    manifest = require('../fixtures/corpus-manifest.json');
  const { sheets } = await import('../gui/sheets.mjs'),
    { historyEntry } = await import('../gui/controller.mjs');
  const { labeledHistory } = require('../src/fees.cjs');
  assert.equal(full.patents.length, 275);
  for (const p of full.patents) {
    for (const t of labeledHistory(p.file_history)) {
      assert.doesNotMatch(t.label, /_/);
      assert.doesNotMatch(
        Object.values(historyEntry({ ...t, event_id: 'raw-event-id' })).join(' '),
        /raw-event-id|NON_FINAL|\bFINAL\b|_/,
      );
    }
  }
  for (const [id, status, at] of [
    ['US20230327030A1', 'granted', '2026-01-27'],
    ['US20230057589A1', 'granted', '2025-11-18'],
    ['US20230307559A1', 'abandoned', '2026-01-10'],
    ['US20230036887A1', 'under_examination'],
    ['US20230214861A1', 'abandoned', '2026-12-08'],
  ]) {
    const p = full.patents.find((p) => p.patent_id === id);
    assert.equal(p.legal_status, status);
    if (at) assert.equal(p.grant_date || p.file_history.at(-1).at, at);
  }
  const actions = full.office_actions.filter((o) => o.status === 'archived');
  assert.equal(actions.length, 90);
  for (const o of actions) {
    const p = full.patents.find((p) => p.patent_id === o.patent_id);
    assert.ok(
      p.file_history.some(
        (t) => /^(NON FINAL ACTION|FINAL REJECTION) MAILED$/.test(t.code) && t.at === day(o.mailed_at),
      ),
    );
    assert.equal(o.effective_due_at, roll(months(o.mailed_at, 3)));
    const r = manifest.sources.find((r) => r.document_id === o.document_id);
    assert.equal(r.field, '102rejection');
    assert.equal(r.version, '8da7e544fb593197fd32fc257124c0d657137a86');
    assert.ok(r.source_rows.length && r.applicant_patent_id === p.patent_id);
  }
  assert.equal(Object.keys(sheets).length, 48);
  assert.equal(manifest.sources.filter((r) => r.figure?.resolution === 'thumbnail').length, 0);
  for (const [id, size] of Object.entries(sheets)) {
    const fig = manifest.sources.find((r) => r.document_id === id).figure;
    const png = require('node:fs').readFileSync(
      require('node:path').join(__dirname, '../gui/sheets', id + '.png'),
    );
    assert.equal(fig.resolution, 'full');
    assert.equal(require('node:crypto').createHash('sha256').update(png).digest('hex'), fig.sheet_sha256);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [...size, 1, 0]);
    assert.ok(Math.min(...size) > 1000);
  }
});
