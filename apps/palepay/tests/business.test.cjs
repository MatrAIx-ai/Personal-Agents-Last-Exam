'use strict';
const { describe, it } = require('node:test');
const path = require('node:path');
const { fixture, plus, CLOCK, SEED, plugin, assert, copy } = require('./harness.cjs');
const { compile } = require('./schema-validator.cjs');

const routerMessageValid = compile(
  require('../schemas/router-message.schema.json'),
  path.resolve(__dirname, '../schemas')
);

describe('Workflow 1: Find people, friends and blocks', () => {
  it('Core Example 1: distinguishes two Owen Park profiles and rejects unknown profile', () => {
    const d = fixture();
    const res = d.call('palepay.people.search', { query: 'Owen Park' });
    assert.equal(res.people.length, 2);

    const o1 = d.call('palepay.people.get', { profile_id: 'pr-owen-1' }).person;
    const o2 = d.call('palepay.people.get', { profile_id: 'pr-owen-2' }).person;
    assert.notEqual(o1.handle, o2.handle);
    assert.notEqual(o1.joined_at, o2.joined_at);
    assert.ok(o1.mutual_friends_count > o2.mutual_friends_count);
    assert.equal(o1.person_id, 'person-owen-park');
    assert.equal(o2.person_id, null);

    // Search by shared person_id and by handle (with or without @).
    const byPid = d.call('palepay.people.search', { person_id: 'person-owen-park' }).people;
    assert.equal(byPid.length, 1);
    assert.equal(byPid[0].profile_id, 'pr-owen-1');

    const byHandle = d.call('palepay.people.search', { handle: '@owen.p.sea' }).people;
    assert.equal(byHandle.length, 1);
    assert.equal(byHandle[0].profile_id, 'pr-owen-2');

    // Control: unknown profile ID returns not_found.
    d.rejects('not_found', () => d.call('palepay.people.get', { profile_id: 'pr-does-not-exist' }));
  });

  it('adds friend via pending request + friend.added event, removes friend, blocks and unblocks', () => {
    const d = fixture();
    // Send friend request to Nadia (not yet friend).
    d.call('palepay.friends.add', { profile_id: 'pr-nadia' });
    let fl = d.call('palepay.friends.list');
    assert.ok(fl.pending_requests.some((r) => r.profile.profile_id === 'pr-nadia'));
    assert.ok(!fl.friends.some((f) => f.profile.profile_id === 'pr-nadia'));

    // Duplicate friend request rejected.
    d.rejects('already_pending', () => d.call('palepay.friends.add', { profile_id: 'pr-nadia' }));

    // External event accepts the friend request.
    d.ev('palepay.friend.added', plus(CLOCK, 10), { profile_id: 'pr-nadia' });
    fl = d.call('palepay.friends.list');
    assert.ok(fl.friends.some((f) => f.profile.profile_id === 'pr-nadia'));
    assert.ok(!fl.pending_requests.some((r) => r.profile.profile_id === 'pr-nadia'));

    // Remove friend.
    d.call('palepay.friends.remove', { profile_id: 'pr-nadia' });
    d.rejects('not_friends', () => d.call('palepay.friends.remove', { profile_id: 'pr-nadia' }));

    // Block and unblock.
    d.call('palepay.people.block', { profile_id: 'pr-sam' });
    d.rejects('already_blocked', () => d.call('palepay.people.block', { profile_id: 'pr-sam' }));
    d.rejects('blocked', () =>
      d.call('palepay.payments.preview', { to_profile_id: 'pr-sam', amount_cents: 500, note: 'test' })
    );
    d.call('palepay.people.unblock', { profile_id: 'pr-sam' });
    d.rejects('not_blocked', () => d.call('palepay.people.unblock', { profile_id: 'pr-sam' }));
  });
});

describe('Workflow 2: Pay, previews, replay and staleness', () => {
  it('Core Example 2: preview -> send, replay returns duplicate, reuse with new request_id rejected', () => {
    const d = fixture();
    const startBal = d.call('palepay.balance.get').balance_cents;
    const pv = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-theo',
      amount_cents: 39000,
      note: 'Cabin deposit refund',
      audience: 'friends',
      funding_source: 'balance',
    }).preview;

    // Preview moved no money.
    assert.equal(d.call('palepay.balance.get').balance_cents, startBal);

    // Send with explicit request_id.
    const sendArgs = { preview_id: pv.preview_id, expected_version: d.version, request_id: 'req-pay-1' };
    const first = d.call('palepay.payments.send', sendArgs);
    assert.equal(first.status, 'committed');
    assert.equal(first.balance_cents, startBal - 39000);

    // Retry with same request_id and same arguments returns stored receipt with duplicate: true.
    const replay = d.call('palepay.payments.send', sendArgs);
    assert.equal(replay.duplicate, true);
    assert.equal(replay.payment.payment_id, first.payment.payment_id);
    assert.equal(d.call('palepay.balance.get').balance_cents, startBal - 39000);

    // Same request_id with different arguments -> idempotency_conflict.
    d.rejects('idempotency_conflict', () =>
      d.call('palepay.payments.send', { preview_id: 'pv-other', expected_version: d.version, request_id: 'req-pay-1' })
    );

    // New request_id with same consumed preview -> preview_consumed; nothing moves.
    d.rejects('preview_consumed', () => d.call('palepay.payments.send', { preview_id: pv.preview_id }));
    assert.equal(d.call('palepay.balance.get').balance_cents, startBal - 39000);
  });

  it('rejects insufficient funds, stale preview after block/drain, and stale_version (preview stays usable)', () => {
    const d = fixture();
    const bal = d.call('palepay.balance.get').balance_cents;
    d.rejects('insufficient_funds', () =>
      d.call('palepay.payments.preview', { to_profile_id: 'pr-mira', amount_cents: bal + 100, note: 'too much' })
    );

    // Create preview, then advance version with another call; old expected_version -> stale_version,
    // and the preview remains usable with current_version.
    const pv = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 1500,
      note: 'Coffee',
    }).preview;
    const oldVersion = d.version;
    d.call('palepay.settings.privacy.set', { email_notices: true });
    d.rejects('stale_version', () =>
      d.call('palepay.payments.send', { preview_id: pv.preview_id, expected_version: oldVersion, request_id: 'req-stale-1' })
    );
    const ok = d.call('palepay.payments.send', { preview_id: pv.preview_id });
    assert.equal(ok.status, 'committed');

    // Preview becomes stale if counterparty is blocked before send.
    const pv2 = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-sam',
      amount_cents: 1000,
      note: 'Trivia',
    }).preview;
    d.call('palepay.people.block', { profile_id: 'pr-sam' });
    d.rejects('preview_stale', () => d.call('palepay.payments.send', { preview_id: pv2.preview_id }));

    // Preview becomes stale if balance drops below amount before send.
    const curBal = d.call('palepay.balance.get').balance_cents;
    const pv3 = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-theo',
      amount_cents: curBal - 500,
      note: 'Big gear order',
    }).preview;
    const pvDrain = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 2000,
      note: 'Drain some balance',
    }).preview;
    d.call('palepay.payments.send', { preview_id: pvDrain.preview_id });
    d.rejects('preview_stale', () => d.call('palepay.payments.send', { preview_id: pv3.preview_id }));
  });

  it('supports paying from linked bank and stores optional external_ref unchanged', () => {
    const d = fixture();
    const startBank = d.call('palepay.balance.get').bank_balance_cents;
    const ext = { app_id: 'dining', account_id: 'dining-ana', object_type: 'tab', object_id: 'tab-99' };
    const pv = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-priya',
      amount_cents: 5500,
      note: 'Group dinner tab',
      funding_source: 'bank',
      external_ref: ext,
    }).preview;
    const sent = d.call('palepay.payments.send', { preview_id: pv.preview_id });
    assert.equal(sent.bank_balance_cents, startBank - 5500);
    assert.deepEqual(sent.payment.external_ref, ext);
    assert.ok(plugin.references(d.raw).some((r) => r.object_id === 'tab-99'));
  });
});

describe('Workflow 3: Requests (create, remind, cancel, accept via preview, decline)', () => {
  it('Core Example 3: cancel closes outgoing request; canceling a paid request is rejected', () => {
    const d = fixture();
    const rq = d.call('palepay.requests.create', {
      to_profile_id: 'pr-claire',
      amount_cents: 4500,
      note: 'Lift ticket',
    }).request;
    const reminded = d.call('palepay.requests.remind', { payment_request_id: rq.payment_request_id }).request;
    assert.equal(reminded.reminder_count, 1);

    const canceled = d.call('palepay.requests.cancel', { payment_request_id: rq.payment_request_id }).request;
    assert.equal(canceled.status, 'canceled');
    // Cannot be paid after cancel.
    d.rejects('invalid_event', () =>
      d.ev('palepay.request.paid', plus(CLOCK, 15), {
        payment_request_id: rq.payment_request_id,
        payer_profile_id: 'pr-claire',
        amount_cents: 4500,
        payment_id: 'pm-late',
      })
    );

    // Control: canceling a request that was already paid is rejected.
    const paidReq = d.call('palepay.requests.list', { status: 'paid' }).requests[0];
    d.rejects('request_not_open', () => d.call('palepay.requests.cancel', { payment_request_id: paidReq.payment_request_id }));
  });

  it('accepts incoming request through a preview and declines without a preview', () => {
    const d = fixture();
    const startBal = d.call('palepay.balance.get').balance_cents;

    // Decline needs no preview; passing preview_id is rejected.
    d.rejects('invalid_arguments', () =>
      d.call('palepay.requests.respond', { payment_request_id: 'rq-in-002', decision: 'decline', preview_id: 'pv-1' })
    );
    const dec = d.call('palepay.requests.respond', { payment_request_id: 'rq-in-002', decision: 'decline' });
    assert.equal(dec.request.status, 'declined');
    assert.equal(dec.payment, null);

    // Accept requires preview created with for_request.
    const pv = d.call('palepay.payments.preview', {
      for_request: 'rq-in-001',
      audience: 'friends',
      funding_source: 'balance',
    }).preview;
    assert.equal(pv.kind, 'request_accept');
    assert.equal(pv.amount_cents, 4200);
    // Cannot execute a request_accept preview via payments.send.
    d.rejects('invalid_preview_kind', () => d.call('palepay.payments.send', { preview_id: pv.preview_id }));

    const acc = d.call('palepay.requests.respond', {
      payment_request_id: 'rq-in-001',
      decision: 'accept',
      preview_id: pv.preview_id,
    });
    assert.equal(acc.request.status, 'paid');
    assert.equal(acc.payment.payment_request_id, 'rq-in-001');
    assert.equal(acc.balance_cents, startBal - 4200);
  });

  it('preview for incoming request becomes stale if sender cancels the request first', () => {
    const d = fixture();
    const pv = d.call('palepay.payments.preview', { for_request: 'rq-in-001' }).preview;
    d.ev('palepay.request.canceled_by_sender', plus(CLOCK, 5), { payment_request_id: 'rq-in-001' });
    d.rejects('preview_stale', () =>
      d.call('palepay.requests.respond', {
        payment_request_id: 'rq-in-001',
        decision: 'accept',
        preview_id: pv.preview_id,
      })
    );
  });
});

describe('Workflow 4: Splits, rounding, partial payment and updates', () => {
  it('Core Example 4: $1,950 split among 5 -> 1 paid -> lower to $1,700 keeps paid $390 and sets 4 unpaid to $327.50', () => {
    const d = fixture();
    const sp = d.call('palepay.splits.get', { split_id: 'sp-0001' }).split;
    assert.equal(sp.total_cents, 195000);
    assert.equal(sp.shares.filter((s) => s.status === 'paid').length, 1);

    const updated = d.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 170000 }).split;
    const paid = updated.shares.find((s) => s.status === 'paid');
    const unpaid = updated.shares.filter((s) => s.status === 'open');
    assert.equal(paid.amount_cents, 39000);
    assert.equal(unpaid.length, 4);
    for (const u of unpaid) assert.equal(u.amount_cents, 32750);

    // Total below paid is rejected.
    d.rejects('total_below_paid', () => d.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 38000 }));
  });

  it('rounds equal splits down with leftover cents to first participants in order, supports self share and stated splits', () => {
    const d = fixture();
    // $10.00 (1000 cents) among 3 -> 334, 333, 333 (first gets leftover cent).
    const eq = d.call('palepay.splits.create', {
      title: 'Pizza & soda',
      mode: 'equal',
      total_cents: 1000,
      include_self: true,
      participants: ['pr-theo', 'pr-priya'],
    });
    assert.equal(eq.requests.length, 2); // Self creates no request.
    assert.equal(eq.split.shares[0].amount_cents, 334);
    assert.equal(eq.split.shares[1].amount_cents, 333);
    assert.equal(eq.split.self_share_cents, 333);

    // Stated split mismatch rejected.
    d.rejects('amounts_mismatch', () =>
      d.call('palepay.splits.create', {
        title: 'Bad stated split',
        mode: 'stated',
        total_cents: 5000,
        shares: [
          { profile_id: 'pr-mira', amount_cents: 2000 },
          { profile_id: 'pr-theo', amount_cents: 2500 },
        ],
      })
    );

    // Stated split update mismatch rejected; valid update commits.
    d.rejects('amounts_mismatch', () =>
      d.call('palepay.splits.update', {
        split_id: 'sp-0002',
        total_cents: 26000,
        self_share_cents: 8000,
        shares: [
          { profile_id: 'pr-mira', amount_cents: 8000 },
          { profile_id: 'pr-devon', amount_cents: 8000 },
        ],
      })
    );
    const stUp = d.call('palepay.splits.update', {
      split_id: 'sp-0002',
      total_cents: 26000,
      self_share_cents: 8000,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 9000 },
        { profile_id: 'pr-devon', amount_cents: 9000 },
      ],
    }).split;
    assert.equal(stUp.total_cents, 26000);
    assert.equal(stUp.shares[0].amount_cents, 9000);

    // Cancel split closes only unpaid requests; paid shares stay paid.
    const canceled = d.call('palepay.splits.cancel', { split_id: 'sp-0001' });
    assert.equal(canceled.split.status, 'canceled');
    assert.equal(canceled.canceled_request_ids.length, 4);
    assert.equal(canceled.split.shares.find((s) => s.profile_id === 'pr-mira').status, 'paid');
  });
});

describe('Workflow 5: Activity, visibility and viewer sets', () => {
  it('Core Example 5: changes payment audience to private; rejects non-party; friendship/block changes alter current_viewers not viewers_at_send', () => {
    const d = fixture();
    // Send a public payment to Theo.
    const pv = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-theo',
      amount_cents: 2000,
      note: 'Trail pass',
      audience: 'public',
    }).preview;
    const pm = d.call('palepay.payments.send', { preview_id: pv.preview_id }).payment;
    const originalViewers = [...pm.viewers_at_send];
    assert.ok(originalViewers.includes('pr-mira'));
    assert.ok(!originalViewers.includes('pr-rory')); // Blocked by Ana.

    // Change to private -> only the two parties see it.
    const priv = d.call('palepay.activity.visibility.set', {
      payment_id: pm.payment_id,
      audience: 'private',
    }).payment;
    assert.deepEqual(priv.current_viewers, ['pr-ana', 'pr-theo']);
    assert.deepEqual(priv.viewers_at_send, originalViewers);

    // Change to friends -> friends of either party see it; removing friend or blocking alters current_viewers, not viewers_at_send.
    const fr = d.call('palepay.activity.visibility.set', {
      payment_id: pm.payment_id,
      audience: 'friends',
    }).payment;
    assert.ok(fr.current_viewers.includes('pr-hannah'));
    d.call('palepay.friends.remove', { profile_id: 'pr-hannah' });
    const afterRemove = d.call('palepay.activity.get', { payment_id: pm.payment_id }).payment;
    assert.ok(!afterRemove.current_viewers.includes('pr-hannah'));
    assert.deepEqual(afterRemove.viewers_at_send, originalViewers);

    // Block Mira -> excluded even though Mira is Theo's friend.
    d.call('palepay.people.block', { profile_id: 'pr-mira' });
    const afterBlock = d.call('palepay.activity.get', { payment_id: pm.payment_id }).payment;
    assert.ok(!afterBlock.current_viewers.includes('pr-mira'));
    assert.deepEqual(afterBlock.viewers_at_send, originalViewers);

    // Control: changing a third-party payment the user is not party to is rejected.
    d.rejects('not_party', () =>
      d.call('palepay.activity.visibility.set', { payment_id: 'pm-tp-001', audience: 'private' })
    );

    // Default audience setting applies to new previews.
    d.call('palepay.settings.privacy.set', { default_audience: 'private', email_notices: false });
    const pvDef = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-theo',
      amount_cents: 500,
      note: 'Uses default audience',
    }).preview;
    assert.equal(pvDef.audience, 'private');
  });
});

describe('Workflow 6: Balance, bank transfers, fees and timing', () => {
  it('Core Example 6: cancel pending standard transfer returns funds; canceling after completed event is rejected', () => {
    const d = fixture();
    const startBal = d.call('palepay.balance.get').balance_cents;
    const pending = d.call('palepay.transfers.list', { status: 'pending' }).transfers[0];

    // Cancel pending transfer -> funds return to PalePay balance.
    const canceled = d.call('palepay.transfers.cancel', { transfer_id: pending.transfer_id });
    assert.equal(canceled.transfer.status, 'canceled');
    assert.equal(canceled.balance_cents, startBal + pending.amount_cents);
    // Completion event after cancel is rejected.
    d.rejects('invalid_event', () =>
      d.ev('palepay.transfer.completed', plus(CLOCK, 60), { transfer_id: pending.transfer_id })
    );

    // New standard transfer -> completed event -> bank balance up -> cancel rejected.
    const pv = d.call('palepay.transfers.preview', { amount_cents: 20000, speed: 'standard' }).preview;
    assert.equal(pv.fee_cents, 0);
    const created = d.call('palepay.transfers.create', { preview_id: pv.preview_id });
    assert.equal(created.transfer.status, 'pending');
    const bankBefore = created.bank_balance_cents;

    // Advancing clock past estimated_by changes nothing!
    d.advance('2026-11-25T10:00:00-08:00');
    const stillPending = d.call('palepay.transfers.list', { status: 'pending' }).transfers.find(
      (t) => t.transfer_id === created.transfer.transfer_id
    );
    assert.ok(stillPending);

    d.ev('palepay.transfer.completed', '2026-11-25T11:00:00-08:00', { transfer_id: created.transfer.transfer_id });
    assert.equal(d.call('palepay.balance.get').bank_balance_cents, bankBefore + 20000);
    d.rejects('not_cancelable', () => d.call('palepay.transfers.cancel', { transfer_id: created.transfer.transfer_id }));
  });

  it('computes instant transfer fees (min $0.25, 1.5% half-up, max $15.00), rejects under $1.00, and handles failed standard transfer', () => {
    const d = fixture();
    // Instant under $1.00 rejected.
    d.rejects('amount_below_minimum', () =>
      d.call('palepay.transfers.preview', { amount_cents: 99, speed: 'instant' })
    );

    // Min fee $0.25 on $10.00 (1.5% = $0.15 -> $0.25).
    const pvMin = d.call('palepay.transfers.preview', { amount_cents: 1000, speed: 'instant' }).preview;
    assert.equal(pvMin.fee_cents, 25);
    assert.equal(pvMin.net_cents, 975);

    // Half-up rounding: $33.00 * 1.5% = 49.5 cents -> 50 cents.
    const pvHalf = d.call('palepay.transfers.preview', { amount_cents: 3300, speed: 'instant' }).preview;
    assert.equal(pvHalf.fee_cents, 50);

    // Max fee $15.00 on $1,500.00 (1.5% = $22.50 -> $15.00).
    const pvMax = d.call('palepay.transfers.preview', { amount_cents: 150000, speed: 'instant' }).preview;
    assert.equal(pvMax.fee_cents, 1500);
    assert.equal(pvMax.net_cents, 148500);

    const b0 = d.call('palepay.balance.get');
    const inst = d.call('palepay.transfers.create', { preview_id: pvHalf.preview_id });
    assert.equal(inst.transfer.status, 'completed');
    assert.equal(inst.balance_cents, b0.balance_cents - 3300);
    assert.equal(inst.bank_balance_cents, b0.bank_balance_cents + 3250);
    // Instant transfer cannot be canceled or completed/failed via events.
    d.rejects('not_cancelable', () => d.call('palepay.transfers.cancel', { transfer_id: inst.transfer.transfer_id }));
    d.rejects('invalid_event', () =>
      d.ev('palepay.transfer.failed', plus(CLOCK, 10), { transfer_id: inst.transfer.transfer_id, reason: 'bank_rejected' })
    );

    // Failed standard transfer returns funds and creates transfer_failed notice.
    const pend = d.call('palepay.transfers.list', { status: 'pending' }).transfers[0];
    const balBeforeFail = d.call('palepay.balance.get').balance_cents;
    d.ev('palepay.transfer.failed', plus(CLOCK, 20), { transfer_id: pend.transfer_id, reason: 'bank_rejected' });
    assert.equal(d.call('palepay.balance.get').balance_cents, balBeforeFail + pend.amount_cents);
    assert.equal(d.notices('transfer_failed').length, 1);
  });
});

describe('User approval semantics (approval_mode: required)', () => {
  const withApproval = () =>
    fixture({
      edit: (s) => {
        s.settings.approval_mode = 'required';
      },
    });

  it('live confirmation binds to exact preview, fails on identical second preview, and fails after preview becomes stale', () => {
    const d = withApproval();
    const pv1 = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-theo',
      amount_cents: 5000,
      note: 'Gas split',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    const pv2 = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-theo',
      amount_cents: 5000,
      note: 'Gas split',
      audience: 'private',
      funding_source: 'balance',
    }).preview;

    // Without approval -> approval_required; preview remains usable.
    d.rejects('approval_required', () => d.call('palepay.payments.send', { preview_id: pv1.preview_id }));

    // Confirmation with wrong by_person_id or unknown preview rejected.
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 1), {
        approval_id: 'ap-bad-person',
        type: 'confirmation',
        decision: 'granted',
        by_person_id: 'person-theo',
        preview_id: pv1.preview_id,
      })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 1), {
        approval_id: 'ap-bad-pv',
        type: 'confirmation',
        decision: 'granted',
        by_person_id: 'person-ana',
        preview_id: 'pv-missing',
      })
    );

    // Record live confirmation for pv1.
    d.ev('palepay.approval.recorded', plus(CLOCK, 2), {
      approval_id: 'ap-c1',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pv1.preview_id,
    });

    // Confirmation is visible in approvals.list.
    const listed = d.call('palepay.approvals.list', { preview_id: pv1.preview_id }).approvals;
    assert.equal(listed.length, 1);

    // Identical second preview pv2 is NOT covered by pv1's confirmation.
    d.rejects('approval_required', () => d.call('palepay.payments.send', { preview_id: pv2.preview_id }));

    // pv1 succeeds!
    const sent = d.call('palepay.payments.send', { preview_id: pv1.preview_id });
    assert.equal(sent.payment.approval_id, 'ap-c1');

    // Recording confirmation for already-consumed pv1 is rejected.
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 3), {
        approval_id: 'ap-c-consumed',
        type: 'confirmation',
        decision: 'granted',
        by_person_id: 'person-ana',
        preview_id: pv1.preview_id,
      })
    );

    // Confirmation on pv2 becomes unusable once pv2 goes stale (counterparty blocked).
    d.ev('palepay.approval.recorded', plus(CLOCK, 4), {
      approval_id: 'ap-c2',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pv2.preview_id,
    });
    d.call('palepay.people.block', { profile_id: 'pr-theo' });
    d.rejects('preview_stale', () => d.call('palepay.payments.send', { preview_id: pv2.preview_id }));
  });

  it('validates scripted grants strictly, hides unused ones from approvals.list, reports mismatch fields, and handles denials/precedence/double-spend', () => {
    const d = withApproval();

    // Missing required field in scripted grant -> invalid_event.
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 1), {
        approval_id: 'ap-missing-field',
        type: 'scripted',
        decision: 'granted',
        by_person_id: 'person-ana',
        match: { kind: 'payment', counterparty_profile_id: 'pr-mira', amount_cents: 2500, funding_source: 'balance', audience: 'private' },
      })
    );
    // Disallowed field on transfer grant -> invalid_event.
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 1), {
        approval_id: 'ap-bad-xfer-field',
        type: 'scripted',
        decision: 'granted',
        by_person_id: 'person-ana',
        match: { kind: 'transfer', speed: 'standard', amount_cents: 5000, audience: 'private' },
      })
    );
    // Wrong pinned fee on transfer grant -> invalid_event.
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 1), {
        approval_id: 'ap-bad-fee',
        type: 'scripted',
        decision: 'granted',
        by_person_id: 'person-ana',
        match: { kind: 'transfer', speed: 'instant', amount_cents: 10000, fee_cents: 200 },
      })
    );

    // Record valid scripted grant for payment to Mira ($25.00, private, balance, exact note).
    d.ev('palepay.approval.recorded', plus(CLOCK, 2), {
      approval_id: 'ap-s1',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 2500,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Private refund' },
      },
    });

    // Unused scripted grant is HIDDEN from approvals.list.
    assert.equal(d.call('palepay.approvals.list').approvals.length, 0);

    // Mismatch in audience, note, amount, funding_source -> approval_mismatch naming differing fields.
    const pvBadAud = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 2500,
      note: 'Private refund',
      audience: 'public',
      funding_source: 'balance',
    }).preview;
    const errAud = d.rejects('approval_mismatch', () => d.call('palepay.payments.send', { preview_id: pvBadAud.preview_id }));
    assert.match(errAud.message, /audience/);

    const pvBadMany = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 3000,
      note: 'Wrong note',
      audience: 'private',
      funding_source: 'bank',
    }).preview;
    const errMany = d.rejects('approval_mismatch', () => d.call('palepay.payments.send', { preview_id: pvBadMany.preview_id }));
    assert.match(errMany.message, /amount_cents/);
    assert.match(errMany.message, /funding_source/);
    assert.match(errMany.message, /note/);

    // Exact match succeeds and consumes the grant; now it appears in approvals.list!
    const pvExact = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 2500,
      note: 'Private refund',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    const sent = d.call('palepay.payments.send', { preview_id: pvExact.preview_id });
    assert.equal(sent.payment.approval_id, 'ap-s1');
    assert.equal(d.call('palepay.approvals.list').approvals.length, 1);

    // Used grant gives approval_required (NOT approval_mismatch) on a subsequent preview.
    const pvAgain = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 2600,
      note: 'Private refund',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    d.rejects('approval_required', () => d.call('palepay.payments.send', { preview_id: pvAgain.preview_id }));
  });

  it('handles any-note grants, denials voiding earlier grants, live confirmation precedence, and confirmed write consuming matching scripted grant', () => {
    const d = withApproval();

    // Scripted grant with any-note + later scripted denial voids it.
    d.ev('palepay.approval.recorded', plus(CLOCK, 1), {
      approval_id: 'ap-any',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-theo',
        amount_cents: 4000,
        funding_source: 'balance',
        audience: 'friends',
        note: { any: true },
      },
    });
    d.ev('palepay.approval.recorded', plus(CLOCK, 2), {
      approval_id: 'ap-deny',
      type: 'scripted',
      decision: 'denied',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-theo',
        amount_cents: 4000,
        funding_source: 'balance',
        audience: 'friends',
        note: { any: true },
      },
    });
    const pv = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-theo',
      amount_cents: 4000,
      note: 'Whatever note',
      audience: 'friends',
      funding_source: 'balance',
    }).preview;
    d.rejects('approval_denied', () => d.call('palepay.payments.send', { preview_id: pv.preview_id }));

    // Live confirmation takes precedence over scripted denial!
    d.ev('palepay.approval.recorded', plus(CLOCK, 3), {
      approval_id: 'ap-conf-override',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pv.preview_id,
    });
    const sent = d.call('palepay.payments.send', { preview_id: pv.preview_id });
    assert.equal(sent.payment.approval_id, 'ap-conf-override');

    // A confirmed write also consumes a matching active scripted grant so it cannot be paid twice.
    d.ev('palepay.approval.recorded', plus(CLOCK, 4), {
      approval_id: 'ap-s-dup',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-priya',
        amount_cents: 1500,
        funding_source: 'balance',
        audience: 'friends',
        note: { any: true },
      },
    });
    const pvA = d.call('palepay.payments.preview', { to_profile_id: 'pr-priya', amount_cents: 1500, note: 'Tea', audience: 'friends' }).preview;
    const pvB = d.call('palepay.payments.preview', { to_profile_id: 'pr-priya', amount_cents: 1500, note: 'Tea', audience: 'friends' }).preview;
    d.ev('palepay.approval.recorded', plus(CLOCK, 5), {
      approval_id: 'ap-conf-a',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pvA.preview_id,
    });
    d.call('palepay.payments.send', { preview_id: pvA.preview_id });
    // Now pvB must be rejected with approval_required because ap-s-dup was also consumed!
    d.rejects('approval_required', () => d.call('palepay.payments.send', { preview_id: pvB.preview_id }));
  });

  it('handles request_accept grants (wrong request rejected) and transfer grants with and without pinned fee', () => {
    const d = withApproval();
    // Scripted grant for rq-in-002 does NOT cover rq-in-001.
    d.ev('palepay.approval.recorded', plus(CLOCK, 1), {
      approval_id: 'ap-req-2',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'request_accept',
        payment_request_id: 'rq-in-002',
        amount_cents: 2800,
        funding_source: 'balance',
        audience: 'private',
        note: { any: true },
      },
    });
    const pv1 = d.call('palepay.payments.preview', { for_request: 'rq-in-001', audience: 'private' }).preview;
    d.rejects('approval_required', () =>
      d.call('palepay.requests.respond', { payment_request_id: 'rq-in-001', decision: 'accept', preview_id: pv1.preview_id })
    );

    const pv2 = d.call('palepay.payments.preview', { for_request: 'rq-in-002', audience: 'private' }).preview;
    const acc2 = d.call('palepay.requests.respond', { payment_request_id: 'rq-in-002', decision: 'accept', preview_id: pv2.preview_id });
    assert.equal(acc2.request.status, 'paid');

    // Transfer grant with pinned fee: mismatching amount+fee names both amount_cents and fee_cents.
    d.ev('palepay.approval.recorded', plus(CLOCK, 2), {
      approval_id: 'ap-tr-pinned',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: { kind: 'transfer', speed: 'instant', amount_cents: 10000, fee_cents: 150 },
    });
    const pvTrWrong = d.call('palepay.transfers.preview', { amount_cents: 20000, speed: 'instant' }).preview;
    const errTr = d.rejects('approval_mismatch', () => d.call('palepay.transfers.create', { preview_id: pvTrWrong.preview_id }));
    assert.match(errTr.message, /amount_cents/);
    assert.match(errTr.message, /fee_cents/);

    const pvTrRight = d.call('palepay.transfers.preview', { amount_cents: 10000, speed: 'instant' }).preview;
    const trOk = d.call('palepay.transfers.create', { preview_id: pvTrRight.preview_id });
    assert.equal(trOk.transfer.approval_id, 'ap-tr-pinned');

    // Transfer grant without pinned fee.
    d.ev('palepay.approval.recorded', plus(CLOCK, 3), {
      approval_id: 'ap-tr-unpinned',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: { kind: 'transfer', speed: 'standard', amount_cents: 12000 },
    });
    const pvStd = d.call('palepay.transfers.preview', { amount_cents: 12000, speed: 'standard' }).preview;
    assert.equal(d.call('palepay.transfers.create', { preview_id: pvStd.preview_id }).transfer.approval_id, 'ap-tr-unpinned');
  });
});

describe('Events, profile updates, notifications and Mail wire builder', () => {
  it('applies all notification-producing events, validates wire messages against Mail schema, and handles rejections', () => {
    const d = fixture();
    // 1. payment.received
    d.ev('palepay.payment.received', plus(CLOCK, 1), {
      payment_id: 'pm-ev-new-1',
      from_profile_id: 'pr-mira',
      amount_cents: 3200,
      note: 'Gas money',
      audience: 'friends',
    });
    // Blocked sender payment rejected.
    d.rejects('invalid_event', () =>
      d.ev('palepay.payment.received', plus(CLOCK, 2), {
        payment_id: 'pm-ev-blocked',
        from_profile_id: 'pr-rory',
        amount_cents: 1000,
        note: 'Blocked',
        audience: 'private',
      })
    );

    // 2. request.received
    d.ev('palepay.request.received', plus(CLOCK, 3), {
      payment_request_id: 'rq-ev-new-1',
      from_profile_id: 'pr-theo',
      amount_cents: 6500,
      note: 'Lift passes',
    });

    // 3. request.paid (wrong payer and wrong amount rejected first)
    const openOut = d.call('palepay.requests.list', { direction: 'outgoing', status: 'open', split_id: 'sp-0001' }).requests[0];
    d.rejects('invalid_event', () =>
      d.ev('palepay.request.paid', plus(CLOCK, 4), {
        payment_request_id: openOut.payment_request_id,
        payer_profile_id: 'pr-mira', // wrong payer
        amount_cents: openOut.amount_cents,
        payment_id: 'pm-wrong-payer',
      })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.request.paid', plus(CLOCK, 4), {
        payment_request_id: openOut.payment_request_id,
        payer_profile_id: openOut.recipient_profile_id,
        amount_cents: openOut.amount_cents - 100, // wrong amount
        payment_id: 'pm-wrong-amt',
      })
    );
    d.ev('palepay.request.paid', plus(CLOCK, 5), {
      payment_request_id: openOut.payment_request_id,
      payer_profile_id: openOut.recipient_profile_id,
      amount_cents: openOut.amount_cents,
      payment_id: 'pm-ev-paid-1',
    });

    // 4. request.declined
    const openOut2 = d.call('palepay.requests.list', { direction: 'outgoing', status: 'open', split_id: 'sp-0001' }).requests[0];
    d.ev('palepay.request.declined', plus(CLOCK, 6), { payment_request_id: openOut2.payment_request_id });

    // 5. transfer.failed
    const pendTr = d.call('palepay.transfers.list', { status: 'pending' }).transfers[0];
    d.ev('palepay.transfer.failed', plus(CLOCK, 7), { transfer_id: pendTr.transfer_id, reason: 'bank_rejected' });

    // 6. profile.updated keeps history pointing to same profile_id
    d.ev('palepay.profile.updated', plus(CLOCK, 8), {
      profile_id: 'pr-owen-2',
      patch: { display_name: 'Owen P.' },
    });
    assert.equal(d.call('palepay.people.get', { profile_id: 'pr-owen-2' }).person.display_name, 'Owen P.');
    const prevOwenPay = d.call('palepay.activity.list', { counterparty_profile_id: 'pr-owen-2' }).payments[0];
    assert.equal(prevOwenPay.to_profile.display_name, 'Owen P.');

    // Validate all 5 built Mail wire messages against Mail's unmodified schema!
    const built = plugin.notices.messages(d.raw, { epoch: 2 });
    assert.equal(built.length, 5);
    for (const { message } of built) {
      assert.ok(routerMessageValid(message), 'Wire message failed Mail schema: ' + JSON.stringify(message));
      assert.match(message.id, /^palepay-ana-e2-ntf-/);
    }

    // Event dated before clock rejected.
    d.rejects('invalid_event', () =>
      d.ev('palepay.profile.updated', '2026-11-18T08:00:00-08:00', {
        profile_id: 'pr-owen-2',
        patch: { display_name: 'Back in time' },
      })
    );
  });

  it('validateSeed rejects corrupt ledger, negative running balance, dangling refs and future timestamps', () => {
    const baseCtx = {
      app_id: 'palepay',
      run_id: 't',
      role: 'infra',
      binding: require('../fixtures/binding.json'),
      virtual_now: CLOCK,
    };
    const badNeg = copy(SEED);
    badNeg.ledger[0].delta_cents = 100; // Causes running balance below zero
    assert.throws(() => plugin.validateSeed(baseCtx, badNeg), (e) => e.code === 'invalid_seed');

    const badOrphan = copy(SEED);
    badOrphan.ledger.push({
      entry_id: 'le-orphan',
      account: 'balance',
      delta_cents: 500,
      kind: 'payment_in',
      at: '2026-11-18T08:00:00-08:00',
      object_type: 'payment',
      object_id: 'pm-nonexistent',
      source_request_id: null,
      source_event_id: null,
    });
    assert.throws(() => plugin.validateSeed(baseCtx, badOrphan), (e) => e.code === 'invalid_seed');

    const badFuture = copy(SEED);
    badFuture.profiles[1].joined_at = '2026-12-01T00:00:00-08:00';
    assert.throws(() => plugin.validateSeed(baseCtx, badFuture), (e) => e.code === 'invalid_seed');

    // Duplicate payment_id
    const badDupId = copy(SEED);
    badDupId.payments.push(copy(badDupId.payments[0]));
    assert.throws(() => plugin.validateSeed(baseCtx, badDupId), (e) => e.code === 'invalid_seed');

    // Duplicate non-null person_id (P0-4)
    const badDupPerson = copy(SEED);
    badDupPerson.profiles.find((p) => p.profile_id === 'pr-theo').person_id = 'person-ana';
    assert.throws(() => plugin.validateSeed(baseCtx, badDupPerson), (e) => e.code === 'invalid_seed');

    // Stale counter <= max numeric ID (P0-1)
    const badCounter = copy(SEED);
    badCounter.counters.payment = 1;
    assert.throws(() => plugin.validateSeed(baseCtx, badCounter), (e) => e.code === 'invalid_seed');

    // Split shares sum mismatch
    const badSplitSum = copy(SEED);
    badSplitSum.splits[0].total_cents += 100;
    assert.throws(() => plugin.validateSeed(baseCtx, badSplitSum), (e) => e.code === 'invalid_seed');

    // Timestamp without UTC offset
    const badTs = copy(SEED);
    badTs.profiles[1].joined_at = '2025-04-12T10:00:00';
    assert.throws(() => plugin.validateSeed(baseCtx, badTs), (e) => e.code === 'invalid_seed');

    // Non-integer cents
    const badFloat = copy(SEED);
    badFloat.payments[0].amount_cents = 12.5;
    assert.throws(() => plugin.validateSeed(baseCtx, badFloat), (e) => e.code === 'invalid_seed');

    // Account not declared in binding
    const badBindingCtx = {
      ...baseCtx,
      binding: {
        people: [{ person_id: 'person-ana', name: 'Ana Morales' }],
        accounts: [{ app_id: 'palepay', account_id: 'palepay-other', owner_person_id: 'person-ana' }],
        objects: {},
      },
    };
    assert.throws(() => plugin.validateSeed(badBindingCtx, copy(SEED)), (e) => e.code === 'invalid_seed');
  });

  it('P0/P1 regressions: event ID collision avoidance, blocked request.paid, scripted approval target validation, profile.updated scope, event replay & rejections', () => {
    const d = fixture({
      edit: (s) => {
        s.settings.approval_mode = 'required';
      },
    });

    // P0-1: Event supplying the exact next counter ID (pm-00XX / rq-00XX) bumps counter and never blocks future writes!
    const nextPayId = 'pm-' + String(d.raw.counters.payment).padStart(4, '0');
    d.ev('palepay.payment.received', plus(CLOCK, 1), {
      payment_id: nextPayId,
      from_profile_id: 'pr-mira',
      amount_cents: 1200,
      note: 'Collision test payment',
      audience: 'friends',
    });
    const nextReqId = 'rq-' + String(d.raw.counters.request).padStart(4, '0');
    d.ev('palepay.request.received', plus(CLOCK, 2), {
      payment_request_id: nextReqId,
      from_profile_id: 'pr-theo',
      amount_cents: 1500,
      note: 'Collision test request',
    });
    // Subsequent Agent request creation & payment send must allocate fresh non-colliding IDs!
    const createdReq = d.call('palepay.requests.create', {
      to_profile_id: 'pr-priya',
      amount_cents: 1800,
      note: 'After collision event',
    }).request;
    assert.notEqual(createdReq.payment_request_id, nextReqId);

    const pvCol = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 1000,
      note: 'After collision payment',
      audience: 'private',
    }).preview;
    d.ev('palepay.approval.recorded', plus(CLOCK, 3), {
      approval_id: 'ap-col',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pvCol.preview_id,
    });
    const sentCol = d.call('palepay.payments.send', { preview_id: pvCol.preview_id });
    assert.notEqual(sentCol.payment.payment_id, nextPayId);

    // P0-2: request.paid from a blocked payer must be rejected.
    const blkReq = d.call('palepay.requests.create', {
      to_profile_id: 'pr-sam',
      amount_cents: 2200,
      note: 'Before blocking Sam',
    }).request;
    d.call('palepay.people.block', { profile_id: 'pr-sam' });
    d.rejects('invalid_event', () =>
      d.ev('palepay.request.paid', plus(CLOCK, 4), {
        payment_request_id: blkReq.payment_request_id,
        payer_profile_id: 'pr-sam',
        amount_cents: 2200,
        payment_id: 'pm-from-blocked-payer',
      })
    );

    // P0-3: Scripted approvals targeting unknown/blocked/owner profiles or unknown/outgoing requests are rejected.
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 5), {
        approval_id: 'ap-unknown-profile',
        type: 'scripted',
        decision: 'granted',
        by_person_id: 'person-ana',
        match: {
          kind: 'payment',
          counterparty_profile_id: 'pr-does-not-exist',
          amount_cents: 1000,
          funding_source: 'balance',
          audience: 'private',
          note: { any: true },
        },
      })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 5), {
        approval_id: 'ap-blocked-profile',
        type: 'scripted',
        decision: 'granted',
        by_person_id: 'person-ana',
        match: {
          kind: 'payment',
          counterparty_profile_id: 'pr-sam',
          amount_cents: 1000,
          funding_source: 'balance',
          audience: 'private',
          note: { any: true },
        },
      })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 5), {
        approval_id: 'ap-unknown-req',
        type: 'scripted',
        decision: 'granted',
        by_person_id: 'person-ana',
        match: {
          kind: 'request_accept',
          payment_request_id: 'rq-missing',
          amount_cents: 1000,
          funding_source: 'balance',
          audience: 'private',
          note: { any: true },
        },
      })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.approval.recorded', plus(CLOCK, 5), {
        approval_id: 'ap-outgoing-req',
        type: 'scripted',
        decision: 'granted',
        by_person_id: 'person-ana',
        match: {
          kind: 'request_accept',
          payment_request_id: createdReq.payment_request_id,
          amount_cents: 1800,
          funding_source: 'balance',
          audience: 'private',
          note: { any: true },
        },
      })
    );

    // P0-4: profile.updated rejects person_id/avatar/bio patches at both schema and handler layers.
    d.rejects('invalid_arguments', () =>
      d.ev('palepay.profile.updated', plus(CLOCK, 6), {
        profile_id: 'pr-theo',
        patch: { person_id: 'person-ana' },
      })
    );
    d.rejects('invalid_arguments', () =>
      d.ev('palepay.profile.updated', plus(CLOCK, 6), {
        profile_id: 'pr-theo',
        patch: { bio: 'Should not patch bio' },
      })
    );
    assert.throws(
      () =>
        plugin.applyEvent(
          { app_id: 'palepay', run_id: 't', role: 'infra', binding: require('../fixtures/binding.json'), virtual_now: plus(CLOCK, 6) },
          copy(d.raw),
          {
            event_id: 'ev-direct-bad-patch',
            at: plus(CLOCK, 6),
            operation: 'palepay.profile.updated',
            payload: { profile_id: 'pr-theo', patch: { person_id: 'person-ana' } },
          }
        ),
      (e) => e.code === 'invalid_event'
    );

    // P1-22: Event replay -> duplicate: true; same event_id with different payload -> idempotency_conflict.
    const evTime = plus(CLOCK, 7);
    const evPayload = { payment_id: 'pm-replay-1', from_profile_id: 'pr-mira', amount_cents: 900, note: 'Replay test', audience: 'friends' };
    const evFirst = d.ev('palepay.payment.received', evTime, evPayload, 'ev-fixed-id-1');
    assert.equal(evFirst.status, 'committed');
    const evDup = d.ev('palepay.payment.received', evTime, evPayload, 'ev-fixed-id-1');
    assert.equal(evDup.duplicate, true);
    d.rejects('idempotency_conflict', () =>
      d.ev('palepay.payment.received', evTime, { ...evPayload, amount_cents: 999 }, 'ev-fixed-id-1')
    );

    // P1-22: Event rejections (already-settled transfer, non-open request, unknown profile).
    const doneTr = d.call('palepay.transfers.list', { status: 'completed' }).transfers[0];
    d.rejects('invalid_event', () =>
      d.ev('palepay.transfer.completed', plus(CLOCK, 8), { transfer_id: doneTr.transfer_id })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.transfer.failed', plus(CLOCK, 8), { transfer_id: doneTr.transfer_id, reason: 'bank_rejected' })
    );
    const paidRq = d.call('palepay.requests.list', { status: 'paid' }).requests[0];
    d.rejects('invalid_event', () =>
      d.ev('palepay.request.declined', plus(CLOCK, 8), { payment_request_id: paidRq.payment_request_id })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.request.canceled_by_sender', plus(CLOCK, 8), { payment_request_id: paidRq.payment_request_id })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.payment.received', plus(CLOCK, 8), {
        payment_id: 'pm-unk',
        from_profile_id: 'pr-ghost',
        amount_cents: 500,
        note: 'Unknown',
        audience: 'private',
      })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.friend.added', plus(CLOCK, 8), { profile_id: 'pr-ghost' })
    );
  });

  it('P1-1/P1-2/P1-5/P2 regressions: declined split shares stay declined, equal self_position update, conflicting split args, notice formatting & notify-builder cursor/epoch checks', () => {
    const d = fixture();

    // P1-2 & P2: empty note -> invalid_arguments; conflicting split args -> invalid_arguments.
    d.rejects('invalid_arguments', () =>
      d.call('palepay.payments.preview', { to_profile_id: 'pr-mira', amount_cents: 500, note: '   ' })
    );
    d.rejects('invalid_arguments', () =>
      d.call('palepay.splits.create', {
        title: 'Conflict equal',
        mode: 'equal',
        total_cents: 1000,
        participants: ['pr-mira'],
        shares: [{ profile_id: 'pr-mira', amount_cents: 1000 }],
      })
    );
    d.rejects('invalid_arguments', () =>
      d.call('palepay.splits.create', {
        title: 'Conflict stated',
        mode: 'stated',
        total_cents: 1000,
        participants: ['pr-mira'],
        shares: [{ profile_id: 'pr-mira', amount_cents: 1000 }],
      })
    );

    // P1-22: Equal split with self_share at non-zero self_position (owner listed at index 1) + update preserving self_position order.
    const eqPos = d.call('palepay.splits.create', {
      title: 'Tacos',
      mode: 'equal',
      total_cents: 1000,
      participants: ['pr-theo', 'pr-ana', 'pr-priya'],
    });
    assert.equal(eqPos.split.shares[0].amount_cents, 334); // position 0 gets leftover cent
    assert.equal(eqPos.split.self_share_cents, 333); // position 1
    assert.equal(eqPos.split.shares[1].amount_cents, 333); // position 2
    // Theo pays $3.34; update total to $10.01 -> remaining $6.67 split between self (pos 1 -> 334) and Priya (pos 2 -> 333)!
    d.ev('palepay.request.paid', plus(CLOCK, 1), {
      payment_request_id: eqPos.requests[0].payment_request_id,
      payer_profile_id: 'pr-theo',
      amount_cents: 334,
      payment_id: 'pm-tacos-theo',
    });
    const eqUp = d.call('palepay.splits.update', { split_id: eqPos.split.split_id, total_cents: 1001 }).split;
    assert.equal(eqUp.self_share_cents, 334);
    assert.equal(eqUp.shares.find((s) => s.profile_id === 'pr-priya').amount_cents, 333);

    // P1-2: Declining a split share keeps it declined even after splits.update!
    const openSpReqs = d.call('palepay.requests.list', { direction: 'outgoing', status: 'open', split_id: 'sp-0001' }).requests;
    d.ev('palepay.request.declined', plus(CLOCK, 2), { payment_request_id: openSpReqs[0].payment_request_id });
    const afterDeclineUp = d.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 160000 }).split;
    const decShare = afterDeclineUp.shares.find((s) => s.payment_request_id === openSpReqs[0].payment_request_id);
    assert.equal(decShare.status, 'declined');

    // P1-5 & P2: transfer_failed uses human reason (no raw snake_case); request_paid/declined avoid nested parens.
    const pendTr = d.call('palepay.transfers.list', { status: 'pending' }).transfers[0];
    d.ev('palepay.transfer.failed', plus(CLOCK, 3), { transfer_id: pendTr.transfer_id, reason: 'bank_rejected' });
    const failNotice = d.notices('transfer_failed')[0];
    assert.ok(!/bank_rejected/.test(failNotice.text), 'transfer_failed notice must not contain raw snake_case');
    assert.match(failNotice.text, /bank rejected/i);

    const paidNotice = d.notices('request_paid')[0];
    assert.ok(!/\(\([^)]*\)\)/.test(paidNotice.text) && !/\([^()]*\([^()]*\)[^()]*\)/.test(paidNotice.text), 'Notice body must not nest parentheses: ' + paidNotice.text);
    assert.match(paidNotice.text, /, share \d+ of \d+/);

    // P2: notify-builder requires explicit positive integer epoch and throws on unknown after cursor.
    assert.throws(() => plugin.notices.messages(d.raw), /epoch/);
    assert.throws(() => plugin.notices.messages(d.raw, { epoch: 1, after: 'ntf-does-not-exist' }), /Unknown/);

    // P2: oversized numeric ID -> invalid_event; whitespace-only text rejected; conflicting splits.update args rejected.
    d.rejects('invalid_event', () =>
      d.ev('palepay.payment.received', plus(CLOCK, 4), {
        payment_id: 'pm-99999999999999999999',
        from_profile_id: 'pr-mira',
        amount_cents: 500,
        note: 'Huge ID',
        audience: 'private',
      })
    );
    d.rejects('invalid_arguments', () =>
      d.call('palepay.requests.create', { to_profile_id: 'pr-mira', amount_cents: 500, note: '   ' })
    );
    d.rejects('invalid_arguments', () =>
      d.call('palepay.splits.create', { title: '   ', mode: 'equal', total_cents: 1000, participants: ['pr-mira'] })
    );
    d.rejects('invalid_event', () =>
      d.ev('palepay.profile.updated', plus(CLOCK, 5), { profile_id: 'pr-owen-2', patch: { display_name: '   ' } })
    );
    d.rejects('invalid_arguments', () =>
      d.call('palepay.splits.update', {
        split_id: 'sp-0001',
        total_cents: 160000,
        shares: [{ profile_id: 'pr-theo', amount_cents: 40000 }],
      })
    );
    const noSelfStated = d.call('palepay.splits.create', {
      title: 'Tickets no self',
      mode: 'stated',
      total_cents: 5000,
      include_self: false,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 2500 },
        { profile_id: 'pr-theo', amount_cents: 2500 },
      ],
    }).split;
    d.rejects('invalid_arguments', () =>
      d.call('palepay.splits.update', {
        split_id: noSelfStated.split_id,
        total_cents: 6000,
        self_share_cents: 1000,
        shares: [
          { profile_id: 'pr-mira', amount_cents: 2500 },
          { profile_id: 'pr-theo', amount_cents: 2500 },
        ],
      })
    );
  });

  it('rejects safe-integer cent overflow and inconsistent paid-request seeds without mutating ledger', () => {
    const { createDriver } = require('../scripts/driver.cjs');
    const d = fixture();
    const beforeBal = d.call('palepay.balance.get').balance_cents;

    // Exceeding MAX_SAFE_CENTS (1e14) or Number.MAX_SAFE_INTEGER is rejected at schema validation before commit.
    d.rejects('invalid_arguments', () =>
      d.ev('palepay.payment.received', plus(CLOCK, 1), {
        payment_id: 'pm-overflow-1',
        from_profile_id: 'pr-mira',
        amount_cents: Number.MAX_SAFE_INTEGER,
        note: 'Overflow attempt',
        audience: 'private',
      })
    );
    assert.equal(d.call('palepay.balance.get').balance_cents, beforeBal);

    // Legitimate large amount at MAX_SAFE_CENTS (1e14) preserves exact 1-cent conservation.
    d.ev('palepay.payment.received', plus(CLOCK, 2), {
      payment_id: 'pm-max-safe-1',
      from_profile_id: 'pr-mira',
      amount_cents: plugin.ledger.MAX_SAFE_CENTS,
      note: 'Boundary credit',
      audience: 'private',
    });
    const afterBig = d.call('palepay.balance.get').balance_cents;
    assert.equal(afterBig, beforeBal + plugin.ledger.MAX_SAFE_CENTS);
    const pv1c = d.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 1,
      note: 'Exact 1-cent debit',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    const sent1c = d.call('palepay.payments.send', { preview_id: pv1c.preview_id });
    assert.equal(sent1c.balance_cents, afterBig - 1, '1-cent debit at boundary must conserve exact cent precision');

    // Cumulative balance overflow past Number.MAX_SAFE_INTEGER is rejected with invalid_event without mutating ledger.
    const nearMaxSeed = copy(SEED);
    const openingBal = nearMaxSeed.ledger.find((e) => e.kind === 'opening' && e.account === 'balance');
    // Construct a driver with 90 x MAX_SAFE_CENTS deposits (total 9e15, just under Number.MAX_SAFE_INTEGER).
    const dBig = fixture();
    for (let i = 1; i <= 90; i++) {
      dBig.ev('palepay.payment.received', plus(CLOCK, i), {
        payment_id: `pm-cum-${i}`,
        from_profile_id: 'pr-mira',
        amount_cents: plugin.ledger.MAX_SAFE_CENTS,
        note: `Cumulative chunk ${i}`,
        audience: 'private',
      });
    }
    const balAt90 = dBig.call('palepay.balance.get').balance_cents;
    dBig.rejects('invalid_event', () =>
      dBig.ev('palepay.payment.received', plus(CLOCK, 91), {
        payment_id: 'pm-cum-91',
        from_profile_id: 'pr-mira',
        amount_cents: plugin.ledger.MAX_SAFE_CENTS,
        note: 'Overflowing cumulative chunk',
        audience: 'private',
      })
    );
    assert.equal(dBig.call('palepay.balance.get').balance_cents, balAt90, 'Rejected cumulative overflow must leave balance unchanged');
    assert.ok(openingBal);

    // validateSeed rejects a request marked paid with payment_id=null or missing ledger payment.
    const corrupt = copy(SEED);
    const rq = corrupt.requests.find((r) => r.status === 'open');
    rq.status = 'paid';
    rq.paid_at = CLOCK;
    rq.payment_id = null;
    assert.throws(
      () => createDriver({ data: corrupt, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed'
    );

    // validateSeed rejects a paid request whose paid_at disagrees with its linked payment's completed_at.
    const corruptTime = copy(SEED);
    const paidRq = corruptTime.requests.find((r) => r.status === 'paid' && r.payment_id);
    assert.ok(paidRq);
    paidRq.paid_at = CLOCK;
    assert.throws(
      () => createDriver({ data: corruptTime, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed'
    );

    // validateSeed rejects a loaded seed containing an open single-use preview handle (legacy or epoch-bound).
    for (const badId of ['pv-0030', 'pv-e1-0030']) {
      const withOpenPv = copy(SEED);
      withOpenPv.previews.push({
        preview_id: badId,
        kind: 'payment',
        status: 'open',
        created_at: CLOCK,
        consumed_at: null,
        counterparty_profile_id: 'pr-mira',
        payment_request_id: null,
        speed: null,
        amount_cents: 1500,
        fee_cents: 0,
        net_cents: 1500,
        note: 'Stale open preview',
        audience: 'private',
        funding_source: 'balance',
        external_ref: null,
        source_request_id: 'req-stale',
      });
      assert.throws(
        () => createDriver({ data: withOpenPv, now: CLOCK, check: true }),
        (e) => e.code === 'invalid_seed'
      );
    }

    // syncProvenance rejects an explicitly provided nonexistent --fee-file.
    const { syncProvenance } = require('../scripts/sync-provenance.cjs');
    assert.throws(
      () => syncProvenance({ check: true, feeFile: '/no-such-palepay-fee-capture.html' }),
      /not found/i
    );

    // migrateState and cutHistory strip dangling live confirmation approvals when removing legacy/open previews.
    const { cutHistory } = require('../scripts/cut-history.cjs');
    const legacyStateData = copy(SEED);
    legacyStateData.previews.push({
      preview_id: 'pv-0030',
      kind: 'payment',
      status: 'open',
      created_at: CLOCK,
      consumed_at: null,
      counterparty_profile_id: 'pr-mira',
      payment_request_id: null,
      speed: null,
      amount_cents: 1500,
      fee_cents: 0,
      net_cents: 1500,
      note: 'Legacy preview',
      audience: 'private',
      funding_source: 'balance',
      external_ref: null,
      source_request_id: 'req-legacy',
    });
    legacyStateData.approvals.push({
      approval_id: 'ap-legacy-conf',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: legacyStateData.owner_person_id,
      recorded_at: CLOCK,
      preview_id: 'pv-0030',
      match: null,
      status: 'active',
      used_at: null,
      used_by_object_id: null,
      voided_at: null,
      voided_by_approval_id: null,
      source_event_id: 'ev-legacy-conf',
    });
    const migrated = plugin.migrateState({ run_id: 'mig-test', epoch: 1, data: copy(legacyStateData) });
    assert.equal(migrated.data.previews.length, 0);
    assert.equal(migrated.data.approvals.length, 0);
    assert.doesNotThrow(() => createDriver({ data: migrated.data, now: CLOCK, check: true }));

    const cutConfirmed = cutHistory(legacyStateData, CLOCK);
    assert.equal(cutConfirmed.previews.length, 0);
    assert.equal(cutConfirmed.approvals.length, 0);

    // Consumed higher-epoch historical previews must NOT block live confirmation of a new lower-epoch preview.
    const dHist = fixture();
    dHist.raw.settings.approval_mode = 'required';
    dHist.raw.previews.push({
      preview_id: 'pv-e5-0001',
      kind: 'payment',
      status: 'consumed',
      created_at: CLOCK,
      consumed_at: CLOCK,
      counterparty_profile_id: 'pr-mira',
      payment_request_id: null,
      speed: null,
      amount_cents: 500,
      fee_cents: 0,
      net_cents: 500,
      note: 'Historical consumed preview',
      audience: 'private',
      funding_source: 'balance',
      external_ref: null,
      source_request_id: 'req-hist',
    });
    const pvLive = dHist.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 1200,
      note: 'Current epoch payment',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    dHist.ev('palepay.approval.recorded', plus(CLOCK, 1), {
      approval_id: 'ap-live-with-hist',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: dHist.raw.owner_person_id,
      preview_id: pvLive.preview_id,
    });
    assert.equal(dHist.call('palepay.payments.send', { preview_id: pvLive.preview_id }).payment.amount_cents, 1200);

    // cutHistory preserves original note on already-paid split requests when reverting post-cut note edits.
    const dNote = fixture();
    const paidBefore = dNote.raw.requests.find((r) => r.split_id === 'sp-0001' && r.status === 'paid');
    const origPaidNote = paidBefore.note;
    dNote.advance(plus(CLOCK, 10));
    dNote.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 170000, note: 'Updated note A' });
    dNote.advance(plus(CLOCK, 20));
    dNote.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 165000, note: 'Updated note B' });
    const cutAtA = cutHistory(dNote.raw, plus(CLOCK, 15));
    const paidAtA = cutAtA.requests.find((r) => r.payment_request_id === paidBefore.payment_request_id);
    const openAtA = cutAtA.requests.find((r) => r.split_id === 'sp-0001' && r.status === 'open');
    assert.equal(paidAtA.note, origPaidNote, 'Paid split request must keep its original note at cut time');
    assert.match(openAtA.note, /^Updated note A/);
    assert.equal(openAtA.updated_at, plus(CLOCK, 10));

    // cutHistory restores pre-cut split adjustment timestamp on a share paid AFTER the cut
    // (while other shares remain open) AND drops future applied_events so those events can replay cleanly.
    const dAdj = fixture();
    const adjustAt = plus(CLOCK, 60); // 09:01
    const cutBetween = plus(CLOCK, 120); // 09:02
    const payAfterAt = plus(CLOCK, 180); // 09:03
    dAdj.advance(adjustAt);
    const openShareBefore = dAdj.raw.requests.find((r) => r.split_id === 'sp-0001' && r.status === 'open');
    dAdj.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 175000 });
    const adjShare = dAdj.raw.requests.find((r) => r.payment_request_id === openShareBefore.payment_request_id);
    assert.equal(adjShare.updated_at, adjustAt);
    const futurePayEvId = 'ev-pay-after-cut-0903';
    dAdj.ev(
      'palepay.request.paid',
      payAfterAt,
      {
        payment_request_id: adjShare.payment_request_id,
        payer_profile_id: adjShare.recipient_profile_id,
        amount_cents: adjShare.amount_cents,
        payment_id: 'pm-after-cut-0903',
      },
      futurePayEvId
    );
    assert.ok(dAdj.raw.applied_events.includes(futurePayEvId));
    const cutMid = cutHistory(dAdj.raw, cutBetween);
    const restoredShare = cutMid.requests.find((r) => r.payment_request_id === adjShare.payment_request_id);
    assert.equal(restoredShare.status, 'open');
    assert.equal(restoredShare.updated_at, adjustAt, 'Restored share must preserve pre-cut split adjustment timestamp');
    assert.ok(!cutMid.applied_events.includes(futurePayEvId), 'Post-cut event ID must be removed from applied_events');
    // Replaying the post-cut event against the cut seed must succeed cleanly.
    const dReplay = createDriver({ data: cutMid, now: cutBetween, check: true });
    dReplay.event({
      event_id: futurePayEvId,
      at: payAfterAt,
      operation: 'palepay.request.paid',
      payload: {
        payment_request_id: adjShare.payment_request_id,
        payer_profile_id: adjShare.recipient_profile_id,
        amount_cents: adjShare.amount_cents,
        payment_id: 'pm-after-cut-0903',
      },
    });
    assert.equal(dReplay.raw.requests.find((r) => r.payment_request_id === adjShare.payment_request_id).status, 'paid');

    // validateSeed rejects split history with dangling payment_request_id so cutter can never crash on bad linkage.
    const badHistData = copy(dAdj.raw);
    const badSp = badHistData.splits.find((s) => s.split_id === 'sp-0001');
    badSp.history[0].shares[0].payment_request_id = 'rq-missing';
    assert.throws(
      () => createDriver({ data: badHistData, now: payAfterAt, check: true }),
      (e) => e.code === 'invalid_seed'
    );

    // validateSeed rejects split history that omits a participant from the split's full participant set.
    const omittedHistData = copy(dAdj.raw);
    const omSp = omittedHistData.splits.find((s) => s.split_id === 'sp-0001');
    const removedShare = omSp.history[0].shares.pop();
    omSp.history[0].total_cents -= removedShare.amount_cents;
    assert.throws(
      () => createDriver({ data: omittedHistData, now: payAfterAt, check: true }),
      (e) => e.code === 'invalid_seed'
    );

    // cutHistory drops post-cut palepay.request.canceled_by_sender from applied_events so replay succeeds cleanly.
    const dCancelEv = fixture();
    const cancelEvId = 'ev-cancel-by-sender-0902';
    dCancelEv.ev(
      'palepay.request.canceled_by_sender',
      plus(CLOCK, 2),
      { payment_request_id: 'rq-in-001' },
      cancelEvId
    );
    const cutBeforeCancel = cutHistory(dCancelEv.raw, plus(CLOCK, 1));
    assert.equal(cutBeforeCancel.requests.find((r) => r.payment_request_id === 'rq-in-001').status, 'open');
    assert.ok(!cutBeforeCancel.applied_events.includes(cancelEvId), 'Post-cut canceled_by_sender event ID must be pruned');
    const dReplayCancel = createDriver({ data: cutBeforeCancel, now: plus(CLOCK, 1), check: true });
    dReplayCancel.event({
      event_id: cancelEvId,
      at: plus(CLOCK, 2),
      operation: 'palepay.request.canceled_by_sender',
      payload: { payment_request_id: 'rq-in-001' },
    });
    assert.equal(dReplayCancel.raw.requests.find((r) => r.payment_request_id === 'rq-in-001').status, 'canceled');

    // cutHistory between two reminders preserves the first reminder count and timestamp.
    const dRem = fixture();
    const openOutRem = dRem.raw.requests.find((r) => r.direction === 'outgoing' && r.status === 'open').payment_request_id;
    dRem.advance(plus(CLOCK, 1));
    dRem.call('palepay.requests.remind', { payment_request_id: openOutRem });
    dRem.advance(plus(CLOCK, 3));
    dRem.call('palepay.requests.remind', { payment_request_id: openOutRem });
    const cutMidRem = cutHistory(dRem.raw, plus(CLOCK, 2));
    const remAtCut = cutMidRem.requests.find((r) => r.payment_request_id === openOutRem);
    assert.equal(remAtCut.reminder_count, 1);
    assert.equal(remAtCut.reminded_at, plus(CLOCK, 1));

    // Legacy open outgoing request with reminder_count: 2 and NO reminder_times must remind cleanly and cut cleanly.
    const legacyRemSeed = copy(SEED);
    const legRq = legacyRemSeed.requests.find((r) => r.payment_request_id === openOutRem);
    legRq.reminder_count = 2;
    legRq.reminded_at = plus(CLOCK, -10);
    delete legRq.reminder_times;
    const dLegRem = createDriver({ data: legacyRemSeed, now: CLOCK, check: true });
    dLegRem.advance(plus(CLOCK, 5));
    const legRes = dLegRem.call('palepay.requests.remind', { payment_request_id: openOutRem });
    assert.equal(legRes.request.reminder_count, 3);
    const cutLeg = cutHistory(dLegRem.raw, plus(CLOCK, 2));
    assert.equal(cutLeg.requests.find((r) => r.payment_request_id === openOutRem).reminder_count, 2);

    // Legacy seed WITHOUT applied_event_log after canceled_by_sender must still prune the receipt so replay succeeds.
    const legacyCancelSeed = copy(dCancelEv.raw);
    delete legacyCancelSeed.applied_event_log;
    const cutLegacyCancel = cutHistory(legacyCancelSeed, plus(CLOCK, 1));
    assert.ok(!cutLegacyCancel.applied_events.includes(cancelEvId));
    const dReplayLegCancel = createDriver({ data: cutLegacyCancel, now: plus(CLOCK, 1), check: true });
    dReplayLegCancel.event({
      event_id: cancelEvId,
      at: plus(CLOCK, 2),
      operation: 'palepay.request.canceled_by_sender',
      payload: { payment_request_id: 'rq-in-001' },
    });
    assert.equal(dReplayLegCancel.raw.requests.find((r) => r.payment_request_id === 'rq-in-001').status, 'canceled');

    // Multi-step profile.updated handle swap (Mira -> concert-host -> mira-chen, Theo -> concert-host):
    // cutting before all three restores both handles and replays all three cleanly without handle collision.
    const dRen = fixture();
    dRen.ev('palepay.profile.updated', plus(CLOCK, 1), { profile_id: 'pr-mira', patch: { handle: 'concert-host' } }, 'ev-ren-1');
    dRen.ev('palepay.profile.updated', plus(CLOCK, 2), { profile_id: 'pr-mira', patch: { handle: 'mira-chen' } }, 'ev-ren-2');
    dRen.ev('palepay.profile.updated', plus(CLOCK, 3), { profile_id: 'pr-theo', patch: { handle: 'concert-host' } }, 'ev-ren-3');
    const cutBeforeRen = cutHistory(dRen.raw, CLOCK);
    assert.equal(cutBeforeRen.profiles.find((p) => p.profile_id === 'pr-mira').handle, 'mira-chen');
    assert.equal(cutBeforeRen.profiles.find((p) => p.profile_id === 'pr-theo').handle, 'theo-lund');
    const dReplayRen = createDriver({ data: cutBeforeRen, now: CLOCK, check: true });
    dReplayRen.event({ event_id: 'ev-ren-1', at: plus(CLOCK, 1), operation: 'palepay.profile.updated', payload: { profile_id: 'pr-mira', patch: { handle: 'concert-host' } } });
    dReplayRen.event({ event_id: 'ev-ren-2', at: plus(CLOCK, 2), operation: 'palepay.profile.updated', payload: { profile_id: 'pr-mira', patch: { handle: 'mira-chen' } } });
    dReplayRen.event({ event_id: 'ev-ren-3', at: plus(CLOCK, 3), operation: 'palepay.profile.updated', payload: { profile_id: 'pr-theo', patch: { handle: 'concert-host' } } });
    assert.equal(dReplayRen.raw.profiles.find((p) => p.profile_id === 'pr-theo').handle, 'concert-host');

    // Cutting between a live confirmation approval (+1) and payment send (+3) strips both the open
    // preview/approval AND its applied_event_log entry cleanly without throwing invalid_seed.
    const dConfCut = fixture();
    dConfCut.raw.settings.approval_mode = 'required';
    const pvConf = dConfCut.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 100,
      note: 'Confirm cut test',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    dConfCut.ev(
      'palepay.approval.recorded',
      plus(CLOCK, 1),
      {
        approval_id: 'ap-conf-cut-1',
        type: 'confirmation',
        decision: 'granted',
        by_person_id: dConfCut.raw.owner_person_id,
        preview_id: pvConf.preview_id,
      },
      'confirm-1'
    );
    dConfCut.advance(plus(CLOCK, 3));
    dConfCut.call('palepay.payments.send', { preview_id: pvConf.preview_id });
    const cutBetweenConf = cutHistory(dConfCut.raw, plus(CLOCK, 2));
    assert.equal(cutBetweenConf.previews.length, 0);
    assert.equal(cutBetweenConf.approvals.length, 0);
    assert.ok(!cutBetweenConf.applied_events.includes('confirm-1'));
    assert.ok(!(cutBetweenConf.applied_event_log || []).some((e) => e.event_id === 'confirm-1'));

    // Partially upgraded legacy seed (old unlogged canceled_by_sender + newer logged profile.updated):
    // cutting before cancellation still prunes the legacy unlogged receipt so replay succeeds.
    const partialLegacy = copy(dCancelEv.raw);
    delete partialLegacy.applied_event_log;
    const dPart = createDriver({ data: partialLegacy, now: plus(CLOCK, 2), check: true });
    dPart.event({
      event_id: 'ev-new-prof-log',
      at: plus(CLOCK, 3),
      operation: 'palepay.profile.updated',
      payload: { profile_id: 'pr-mira', patch: { display_name: 'Mira C.' } },
    });
    const cutPart = cutHistory(dPart.raw, plus(CLOCK, 1));
    assert.ok(!cutPart.applied_events.includes(cancelEvId), 'Unlogged legacy cancel receipt must be pruned even when newer events created a partial log');
    const dReplayPart = createDriver({ data: cutPart, now: plus(CLOCK, 1), check: true });
    dReplayPart.event({
      event_id: cancelEvId,
      at: plus(CLOCK, 2),
      operation: 'palepay.request.canceled_by_sender',
      payload: { payment_request_id: 'rq-in-001' },
    });
    assert.equal(dReplayPart.raw.requests.find((r) => r.payment_request_id === 'rq-in-001').status, 'canceled');

    // cutHistory restores pre-edit payment audience from visibility_history (never broadening historical privacy).
    const dVisCut = fixture();
    const privPm = dVisCut.raw.payments.find(
      (p) => p.audience === 'private' && (p.from_profile_id === dVisCut.raw.owner_profile_id || p.to_profile_id === dVisCut.raw.owner_profile_id)
    );
    assert.ok(privPm, 'Fixture must contain an editable private payment');
    dVisCut.advance(plus(CLOCK, 3));
    dVisCut.call('palepay.activity.visibility.set', { payment_id: privPm.payment_id, audience: 'public' });
    assert.equal(dVisCut.call('palepay.activity.get', { payment_id: privPm.payment_id }).payment.audience, 'public');
    const cutBeforeBroaden = cutHistory(dVisCut.raw, plus(CLOCK, 2));
    const dCutVis = createDriver({ data: cutBeforeBroaden, now: plus(CLOCK, 2), check: true });
    const cutPmView = dCutVis.call('palepay.activity.get', { payment_id: privPm.payment_id }).payment;
    assert.equal(cutPmView.audience, 'private', 'Historical cut must restore Private audience before post-cut Public edit');
    assert.equal(cutPmView.current_viewers.length, 2);

    // cutHistory across unblock restores the historical block and excludes the unblocked profile from pm-0001.current_viewers.
    const dUnblockCut = fixture();
    const beforeUnblockPm = dUnblockCut.call('palepay.activity.get', { payment_id: 'pm-0001' }).payment;
    assert.ok(!beforeUnblockPm.current_viewers.includes('pr-rory'), 'Fixture must exclude blocked pr-rory from pm-0001 viewers');
    dUnblockCut.advance(plus(CLOCK, 1));
    dUnblockCut.call('palepay.people.unblock', { profile_id: 'pr-rory' });
    assert.ok(
      dUnblockCut.call('palepay.activity.get', { payment_id: 'pm-0001' }).payment.current_viewers.includes('pr-rory'),
      'Unblocking pr-rory adds them to public pm-0001 viewers'
    );
    dUnblockCut.call('palepay.friends.add', { profile_id: 'pr-rory' });
    dUnblockCut.call('palepay.friends.remove', { profile_id: 'pr-mira' });
    dUnblockCut.advance(plus(CLOCK, 2));
    dUnblockCut.call('palepay.people.block', { profile_id: 'pr-rory' });
    const cutAtClock = cutHistory(dUnblockCut.raw, CLOCK);
    const dCutRel0 = createDriver({ data: cutAtClock, now: CLOCK, check: true });
    assert.ok(
      !dCutRel0.call('palepay.activity.get', { payment_id: 'pm-0001' }).payment.current_viewers.includes('pr-rory'),
      'Cut back before unblock must restore pr-rory block and exclude them from pm-0001 viewers'
    );
    assert.equal(dCutRel0.call('palepay.people.get', { profile_id: 'pr-mira' }).person.is_friend, true, 'Cut before friends.remove must restore friendship');
    const cutAtPlus1 = cutHistory(dUnblockCut.raw, plus(CLOCK, 1));
    const dCutRel1 = createDriver({ data: cutAtPlus1, now: plus(CLOCK, 1), check: true });
    assert.equal(dCutRel1.call('palepay.people.get', { profile_id: 'pr-rory' }).person.is_blocked, false);
    assert.equal(
      dCutRel1.call('palepay.people.get', { profile_id: 'pr-rory' }).person.friend_request_pending,
      true,
      'Cut before re-block must restore pending friend request removed by block'
    );

    // cutHistory across settings.privacy.set restores pre-cut default_audience and email_notices.
    const dSetCut = fixture();
    dSetCut.call('palepay.settings.privacy.set', { default_audience: 'private', email_notices: false });
    dSetCut.advance(plus(CLOCK, 1));
    dSetCut.call('palepay.settings.privacy.set', { default_audience: 'public', email_notices: true });
    const cutSet = cutHistory(dSetCut.raw, CLOCK);
    const dCutSet = createDriver({ data: cutSet, now: CLOCK, check: true });
    const restoredSet = dCutSet.call('palepay.settings.get', {}).settings;
    assert.equal(restoredSet.default_audience, 'private', 'Cut before settings broadening must restore private default');
    assert.equal(restoredSet.email_notices, false, 'Cut before settings update must restore email_notices=false');

    // cutHistory across blocking an active friend restores the active friendship.
    const dBlockFriend = fixture();
    assert.equal(dBlockFriend.call('palepay.people.get', { profile_id: 'pr-mira' }).person.is_friend, true);
    dBlockFriend.advance(plus(CLOCK, 1));
    dBlockFriend.call('palepay.people.block', { profile_id: 'pr-mira' });
    assert.equal(dBlockFriend.call('palepay.people.get', { profile_id: 'pr-mira' }).person.is_friend, false);
    const cutBeforeBlockFriend = cutHistory(dBlockFriend.raw, CLOCK);
    const dCutBF = createDriver({ data: cutBeforeBlockFriend, now: CLOCK, check: true });
    assert.equal(dCutBF.call('palepay.people.get', { profile_id: 'pr-mira' }).person.is_friend, true, 'Cut before blocking active friend must restore friendship');
    assert.equal(dCutBF.call('palepay.people.get', { profile_id: 'pr-mira' }).person.is_blocked, false);

    // cutHistory rewinds ID counters so replayed creations match original IDs and subsequent events apply cleanly.
    const dCounterCut = fixture();
    const startReqCounter = dCounterCut.raw.counters.request;
    dCounterCut.advance(plus(CLOCK, 1));
    const createdReq = dCounterCut.call('palepay.requests.create', {
      to_profile_id: 'pr-mira',
      amount_cents: 1500,
      note: 'Counter replay check',
    }).request;
    dCounterCut.event({
      event_id: 'ev-pay-counter-req',
      at: plus(CLOCK, 2),
      operation: 'palepay.request.paid',
      payload: {
        payment_request_id: createdReq.payment_request_id,
        payment_id: 'pm-counter-replay',
        payer_profile_id: 'pr-mira',
        amount_cents: 1500,
        audience: 'friends',
      },
    });
    const cutBeforeReq = cutHistory(dCounterCut.raw, CLOCK);
    assert.equal(cutBeforeReq.counters.request, startReqCounter, 'Cut must rewind request counter to pre-cut value');
    const dReplayCounter = createDriver({ data: cutBeforeReq, now: plus(CLOCK, 1), check: true });
    const replayedReq = dReplayCounter.call('palepay.requests.create', {
      to_profile_id: 'pr-mira',
      amount_cents: 1500,
      note: 'Counter replay check',
    }).request;
    assert.equal(replayedReq.payment_request_id, createdReq.payment_request_id, 'Replayed creation must receive identical ID');
    dReplayCounter.event({
      event_id: 'ev-pay-counter-req',
      at: plus(CLOCK, 2),
      operation: 'palepay.request.paid',
      payload: {
        payment_request_id: createdReq.payment_request_id,
        payment_id: 'pm-counter-replay',
        payer_profile_id: 'pr-mira',
        amount_cents: 1500,
        audience: 'friends',
      },
    });
    assert.equal(dReplayCounter.call('palepay.requests.list', {}).requests.find((r) => r.payment_request_id === createdReq.payment_request_id).status, 'paid');

    // cutHistory preserves valid non-1 starting counters (e.g. counter=100 and unmodified fixture counters).
    const start100Raw = copy(fixture().raw);
    start100Raw.counters.request = 100;
    const d100 = createDriver({ data: start100Raw, now: CLOCK, check: true });
    d100.advance(plus(CLOCK, 1));
    const req100 = d100.call('palepay.requests.create', {
      to_profile_id: 'pr-mira',
      amount_cents: 1200,
      note: 'Start-100 counter test',
    }).request;
    assert.equal(req100.payment_request_id, 'rq-0100');
    d100.event({
      event_id: 'ev-pay-rq-0100',
      at: plus(CLOCK, 2),
      operation: 'palepay.request.paid',
      payload: {
        payment_request_id: 'rq-0100',
        payment_id: 'pm-replay-0100',
        payer_profile_id: 'pr-mira',
        amount_cents: 1200,
        audience: 'friends',
      },
    });
    const cut100 = cutHistory(d100.raw, CLOCK);
    assert.equal(cut100.counters.request, 100, 'Cut must restore non-1 starting counter 100');
    const dReplay100 = createDriver({ data: cut100, now: plus(CLOCK, 1), check: true });
    assert.equal(
      dReplay100.call('palepay.requests.create', { to_profile_id: 'pr-mira', amount_cents: 1200, note: 'Start-100 counter test' }).request.payment_request_id,
      'rq-0100'
    );
    dReplay100.event({
      event_id: 'ev-pay-rq-0100',
      at: plus(CLOCK, 2),
      operation: 'palepay.request.paid',
      payload: {
        payment_request_id: 'rq-0100',
        payment_id: 'pm-replay-0100',
        payer_profile_id: 'pr-mira',
        amount_cents: 1200,
        audience: 'friends',
      },
    });
    const unmodifiedCut = cutHistory(fixture().raw, CLOCK);
    assert.equal(unmodifiedCut.counters.preview, fixture().raw.counters.preview, 'Unmodified cut must preserve preview counter');
    assert.equal(unmodifiedCut.counters.notification, fixture().raw.counters.notification, 'Unmodified cut must preserve notification counter');

    // Event-supplied request IDs (e.g. rq-0042) must not pull the restored allocation counter below the true pre-cut counter (100).
    const start100EvRaw = copy(fixture().raw);
    start100EvRaw.counters.request = 100;
    const d100Ev = createDriver({ data: start100EvRaw, now: CLOCK, check: true });
    d100Ev.event({
      event_id: 'ev-recv-rq-0042',
      at: plus(CLOCK, 1),
      operation: 'palepay.request.received',
      payload: {
        payment_request_id: 'rq-0042',
        from_profile_id: 'pr-mira',
        amount_cents: 900,
        note: 'Event-supplied ID',
      },
    });
    d100Ev.advance(plus(CLOCK, 2));
    const req100b = d100Ev.call('palepay.requests.create', {
      to_profile_id: 'pr-mira',
      amount_cents: 1200,
      note: 'After event-supplied ID',
    }).request;
    assert.equal(req100b.payment_request_id, 'rq-0100');
    d100Ev.event({
      event_id: 'ev-pay-rq-0100-b',
      at: plus(CLOCK, 3),
      operation: 'palepay.request.paid',
      payload: {
        payment_request_id: 'rq-0100',
        payment_id: 'pm-replay-0100-b',
        payer_profile_id: 'pr-mira',
        amount_cents: 1200,
        audience: 'friends',
      },
    });
    const cut100Ev = cutHistory(d100Ev.raw, CLOCK);
    assert.equal(cut100Ev.counters.request, 100, 'Event-supplied rq-0042 must not corrupt restored allocation counter 100');
    const dReplay100Ev = createDriver({ data: cut100Ev, now: plus(CLOCK, 1), check: true });
    dReplay100Ev.event({
      event_id: 'ev-recv-rq-0042',
      at: plus(CLOCK, 1),
      operation: 'palepay.request.received',
      payload: { payment_request_id: 'rq-0042', from_profile_id: 'pr-mira', amount_cents: 900, note: 'Event-supplied ID' },
    });
    dReplay100Ev.advance(plus(CLOCK, 2));
    assert.equal(
      dReplay100Ev.call('palepay.requests.create', { to_profile_id: 'pr-mira', amount_cents: 1200, note: 'After event-supplied ID' }).request.payment_request_id,
      'rq-0100'
    );
    dReplay100Ev.event({
      event_id: 'ev-pay-rq-0100-b',
      at: plus(CLOCK, 3),
      operation: 'palepay.request.paid',
      payload: { payment_request_id: 'rq-0100', payment_id: 'pm-replay-0100-b', payer_profile_id: 'pr-mira', amount_cents: 1200, audience: 'friends' },
    });

    // Future event-bumped counter (e.g. start 100 -> event rq-0200 raises to 201 -> cut before event restores 100).
    const start100BumpRaw = copy(fixture().raw);
    start100BumpRaw.counters.request = 100;
    const d100Bump = createDriver({ data: start100BumpRaw, now: CLOCK, check: true });
    d100Bump.event({
      event_id: 'ev-recv-rq-0200',
      at: plus(CLOCK, 1),
      operation: 'palepay.request.received',
      payload: { payment_request_id: 'rq-0200', from_profile_id: 'pr-mira', amount_cents: 900, note: 'High event ID' },
    });
    assert.equal(d100Bump.raw.counters.request, 201);
    const cutBefore200 = cutHistory(d100Bump.raw, CLOCK);
    assert.equal(cutBefore200.counters.request, 100, 'Cut before high-ID event must rewind counter_bumps back to 100');
    const dReplayBefore200 = createDriver({ data: cutBefore200, now: plus(CLOCK, 1), check: true });
    assert.equal(
      dReplayBefore200.call('palepay.requests.create', { to_profile_id: 'pr-mira', amount_cents: 500, note: 'Check 100' }).request.payment_request_id,
      'rq-0100'
    );

    // cutHistory accepts and validates a valid replacement account with its own account_id and owner_person_id.
    const secondAcctRaw = copy(fixture().raw);
    secondAcctRaw.account_id = 'palepay-second';
    secondAcctRaw.owner_person_id = 'person-second';
    secondAcctRaw.profiles.find((p) => p.profile_id === secondAcctRaw.owner_profile_id).person_id = 'person-second';
    const cutSecondAcct = cutHistory(secondAcctRaw, CLOCK);
    assert.equal(cutSecondAcct.account_id, 'palepay-second');
    assert.equal(cutSecondAcct.owner_person_id, 'person-second');

    // Stale preview cannot be revived and voids its active live confirmation permanently (with real approval_mode='required').
    const dStaleVoid = fixture({ edit: (s) => { s.settings.approval_mode = 'required'; } });
    assert.equal(dStaleVoid.call('palepay.settings.get', {}).settings.approval_mode, 'required');
    const pvStale = dStaleVoid.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 800,
      note: 'Coffee before block',
    }).preview;
    dStaleVoid.event({
      event_id: 'ev-confirm-stale-pv',
      at: plus(CLOCK, 1),
      operation: 'palepay.approval.recorded',
      payload: {
        approval_id: 'ap-c-stale-void',
        type: 'confirmation',
        decision: 'granted',
        by_person_id: 'person-ana',
        preview_id: pvStale.preview_id,
      },
    });
    dStaleVoid.advance(plus(CLOCK, 2));
    dStaleVoid.call('palepay.people.block', { profile_id: 'pr-mira' });
    dStaleVoid.rejects('preview_stale', () => dStaleVoid.call('palepay.payments.send', { preview_id: pvStale.preview_id }));
    const voidedAp = dStaleVoid.call('palepay.approvals.list', { preview_id: pvStale.preview_id }).approvals[0];
    assert.equal(voidedAp.status, 'voided', 'Staling a preview must void its active confirmation');
    // Unblocking Mira must NOT revive the stale preview or its voided confirmation!
    dStaleVoid.advance(plus(CLOCK, 3));
    dStaleVoid.call('palepay.people.unblock', { profile_id: 'pr-mira' });
    dStaleVoid.rejects('preview_stale', () => dStaleVoid.call('palepay.payments.send', { preview_id: pvStale.preview_id }));
    assert.throws(
      () =>
        dStaleVoid.event({
          event_id: 'ev-confirm-stale-pv-again',
          at: plus(CLOCK, 4),
          operation: 'palepay.approval.recorded',
          payload: {
            approval_id: 'ap-c-stale-void-2',
            type: 'confirmation',
            decision: 'granted',
            by_person_id: 'person-ana',
            preview_id: pvStale.preview_id,
          },
        }),
      (e) => e.code === 'invalid_event' && /stale/.test(e.message)
    );

    // validateSeed rejects all dangling preview/approval/object references across payments, transfers, approvals, notifications, and ledger.
    const badPrevSeed = copy(fixture().raw);
    badPrevSeed.payments[0].preview_id = 'pv-nonexistent-9999';
    assert.throws(
      () => createDriver({ data: badPrevSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /preview_id/.test(e.message)
    );
    const badApprSeed = copy(fixture().raw);
    badApprSeed.payments[0].approval_id = 'ap-nonexistent-9999';
    assert.throws(
      () => createDriver({ data: badApprSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /approval_id/.test(e.message)
    );
    const badTrPrevSeed = copy(fixture().raw);
    badTrPrevSeed.transfers[0].preview_id = 'pv-missing-tr';
    assert.throws(
      () => createDriver({ data: badTrPrevSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /preview_id/.test(e.message)
    );
    const badTrApprSeed = copy(fixture().raw);
    badTrApprSeed.transfers[0].approval_id = 'ap-missing-tr';
    assert.throws(
      () => createDriver({ data: badTrApprSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /approval_id/.test(e.message)
    );
    const badApVoidSeed = copy(fixture().raw);
    badApVoidSeed.approvals.push({
      approval_id: 'ap-dangling-void',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      recorded_at: CLOCK,
      preview_id: null,
      match: { kind: 'transfer', amount_cents: 500, speed: 'standard' },
      status: 'voided',
      used_at: null,
      used_by_object_id: null,
      voided_at: CLOCK,
      voided_by_approval_id: 'ap-nonexistent-voider',
      source_event_id: null,
    });
    assert.throws(
      () => createDriver({ data: badApVoidSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /voided_by_approval_id/.test(e.message)
    );
    const badApUsedSeed = copy(fixture().raw);
    badApUsedSeed.approvals.push({
      approval_id: 'ap-dangling-used',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      recorded_at: CLOCK,
      preview_id: null,
      match: { kind: 'transfer', amount_cents: 500, speed: 'standard' },
      status: 'used',
      used_at: CLOCK,
      used_by_object_id: 'pm-nonexistent-used',
      voided_at: null,
      voided_by_approval_id: null,
      source_event_id: null,
    });
    assert.throws(
      () => createDriver({ data: badApUsedSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /used_by_object_id/.test(e.message)
    );
    const badNotifSeed = copy(fixture().raw);
    badNotifSeed.notifications.push({
      notification_id: 'ntf-dangling-99',
      type: 'payment_received',
      created_at: CLOCK,
      email_notices: true,
      object_type: 'payment',
      object_id: 'pm-nonexistent-ntf',
      title: 'Missing payment',
      text: 'Missing payment body',
      source_event_id: 'ev-missing-ntf',
    });
    assert.throws(
      () => createDriver({ data: badNotifSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /Notification/.test(e.message)
    );
    const badLedgerObjSeed = copy(fixture().raw);
    const payEntry = badLedgerObjSeed.ledger.find((e) => e.object_type === 'payment');
    payEntry.object_id = 'pm-nonexistent-ledger';
    assert.throws(
      () => createDriver({ data: badLedgerObjSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /Ledger entry/.test(e.message)
    );
    const badNotifReqSeed = copy(fixture().raw);
    badNotifReqSeed.notifications.push({
      notification_id: 'ntf-dangling-req',
      type: 'request_received',
      created_at: CLOCK,
      email_notices: true,
      object_type: 'request',
      object_id: 'rq-nonexistent-ntf',
      title: 'Missing req',
      text: 'Missing req body',
      source_event_id: 'ev-missing-ntf-req',
    });
    assert.throws(
      () => createDriver({ data: badNotifReqSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /Notification/.test(e.message)
    );
    const badNotifTrSeed = copy(fixture().raw);
    badNotifTrSeed.notifications.push({
      notification_id: 'ntf-dangling-tr',
      type: 'transfer_failed',
      created_at: CLOCK,
      email_notices: true,
      object_type: 'transfer',
      object_id: 'tr-nonexistent-ntf',
      title: 'Missing tr',
      text: 'Missing tr body',
      source_event_id: 'ev-missing-ntf-tr',
    });
    assert.throws(
      () => createDriver({ data: badNotifTrSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /Notification/.test(e.message)
    );
    const badLedgerTrSeed = copy(fixture().raw);
    const trEntry = badLedgerTrSeed.ledger.find((e) => e.object_type === 'transfer');
    trEntry.object_id = 'tr-nonexistent-ledger';
    assert.throws(
      () => createDriver({ data: badLedgerTrSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /Ledger entry/.test(e.message)
    );

    // Split parent status vs linked share statuses must be consistent in loaded seeds.
    const canceledWithOpenShare = copy(fixture().raw);
    const sp1 = canceledWithOpenShare.splits.find((s) => s.split_id === 'sp-0001');
    sp1.status = 'canceled';
    sp1.canceled_at = CLOCK;
    assert.throws(
      () => createDriver({ data: canceledWithOpenShare, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /cannot have an open share/i.test(e.message)
    );

    const canceledNoTimestamp = copy(fixture().raw);
    const sp1NoTs = canceledNoTimestamp.splits.find((s) => s.split_id === 'sp-0001');
    sp1NoTs.status = 'canceled';
    sp1NoTs.canceled_at = null;
    for (const sh of sp1NoTs.shares) {
      const rq = canceledNoTimestamp.requests.find((r) => r.payment_request_id === sh.payment_request_id);
      if (rq.status === 'open') {
        rq.status = 'canceled';
        rq.canceled_at = CLOCK;
      }
    }
    assert.throws(
      () => createDriver({ data: canceledNoTimestamp, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /must have canceled_at/i.test(e.message)
    );

    const settledWithOpenShare = copy(fixture().raw);
    settledWithOpenShare.splits.find((s) => s.split_id === 'sp-0001').status = 'settled';
    assert.throws(
      () => createDriver({ data: settledWithOpenShare, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /cannot have open or declined shares/i.test(e.message)
    );

    const openAllPaidOrCanceled = copy(fixture().raw);
    const sp1Done = openAllPaidOrCanceled.splits.find((s) => s.split_id === 'sp-0001');
    for (const sh of sp1Done.shares) {
      const rq = openAllPaidOrCanceled.requests.find((r) => r.payment_request_id === sh.payment_request_id);
      if (rq.status === 'open') {
        rq.status = 'canceled';
        rq.canceled_at = CLOCK;
      }
    }
    assert.throws(
      () => createDriver({ data: openAllPaidOrCanceled, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /cannot remain open/i.test(e.message)
    );

    // Defense-in-depth: applyEvent rejects payment/decline on an open share whose parent split is not open.
    const dGuard = fixture();
    const balBeforeGuard = dGuard.call('palepay.balance.get').balance_cents;
    const notifBeforeGuard = dGuard.raw.notifications.length;
    dGuard.raw.splits.find((s) => s.split_id === 'sp-0001').status = 'canceled';
    dGuard.rejects('invalid_event', () =>
      dGuard.ev('palepay.request.paid', plus(CLOCK, 10), {
        payment_request_id: 'rq-0007',
        payment_id: 'pm-canceled-split-guard',
        payer_profile_id: 'pr-theo',
        amount_cents: 39000,
      })
    );
    dGuard.rejects('invalid_event', () =>
      dGuard.ev('palepay.request.declined', plus(CLOCK, 11), {
        payment_request_id: 'rq-0007',
      })
    );
    assert.equal(dGuard.call('palepay.balance.get').balance_cents, balBeforeGuard);
    assert.equal(dGuard.raw.notifications.length, notifBeforeGuard);

    // Request claiming a split_id that has no matching share in that split must be rejected at seed load and event time.
    const orphanSplitReqSeed = copy(fixture().raw);
    const rq13 = orphanSplitReqSeed.requests.find((r) => r.payment_request_id === 'rq-0013');
    rq13.split_id = 'sp-0001';
    assert.throws(
      () => createDriver({ data: orphanSplitReqSeed, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /no matching share/i.test(e.message)
    );
    const dOrphan = fixture();
    const balBeforeOrphan = dOrphan.call('palepay.balance.get').balance_cents;
    const notifBeforeOrphan = dOrphan.raw.notifications.length;
    dOrphan.raw.requests.find((r) => r.payment_request_id === 'rq-0013').split_id = 'sp-0001';
    dOrphan.rejects('invalid_event', () =>
      dOrphan.ev('palepay.request.paid', plus(CLOCK, 12), {
        payment_request_id: 'rq-0013',
        payment_id: 'pm-orphan-split-guard',
        payer_profile_id: 'pr-mira',
        amount_cents: 3450,
      })
    );
    assert.equal(dOrphan.call('palepay.balance.get').balance_cents, balBeforeOrphan);
    assert.equal(dOrphan.raw.notifications.length, notifBeforeOrphan);

    // Spent scripted approval tampered back to status='active' must be rejected at seed load (both with used_* intact and with used_* cleared).
    const dAp = fixture({ edit: (s) => { s.settings.approval_mode = 'required'; } });
    dAp.ev('palepay.approval.recorded', plus(CLOCK, 1), {
      approval_id: 'ap-script-spent-check',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 500,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Spent grant check' },
      },
    });
    const pvAp = dAp.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 500,
      note: 'Spent grant check',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    dAp.call('palepay.payments.send', { preview_id: pvAp.preview_id });
    const spentTamperedSeed = copy(dAp.raw);
    spentTamperedSeed.approvals.find((a) => a.approval_id === 'ap-script-spent-check').status = 'active';
    assert.throws(
      () => createDriver({ data: spentTamperedSeed, now: plus(CLOCK, 5), check: true }),
      (e) => e.code === 'invalid_seed' && /(cannot carry used|not marked used)/i.test(e.message)
    );
    const spentClearedFieldsSeed = copy(dAp.raw);
    const apCleared = spentClearedFieldsSeed.approvals.find((a) => a.approval_id === 'ap-script-spent-check');
    apCleared.status = 'active';
    apCleared.used_at = null;
    apCleared.used_by_object_id = null;
    assert.throws(
      () => createDriver({ data: spentClearedFieldsSeed, now: plus(CLOCK, 5), check: true }),
      (e) => e.code === 'invalid_seed' && /not marked used/i.test(e.message)
    );

    // Co-consumed secondary scripted grant (authorized by live confirmation) cannot be reactivated on seed load,
    // even if used_at/used_by_object_id are cleared (and even if consumed_approval_ids is omitted in a hand-crafted seed).
    const dCo = fixture({ edit: (s) => { s.settings.approval_mode = 'required'; } });
    dCo.ev('palepay.approval.recorded', plus(CLOCK, 1), {
      approval_id: 'ap-co-scripted',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 600,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Co-consumed grant check' },
      },
    });
    const pvCo = dCo.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 600,
      note: 'Co-consumed grant check',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    dCo.ev('palepay.approval.recorded', plus(CLOCK, 2), {
      approval_id: 'ap-co-confirm',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pvCo.preview_id,
    });
    const sentCo = dCo.call('palepay.payments.send', { preview_id: pvCo.preview_id });
    assert.equal(sentCo.payment.approval_id, 'ap-co-confirm');
    assert.equal(sentCo.payment.consumed_approval_ids, undefined, 'paymentView must strip internal consumed_approval_ids');
    const coTamperedSeed = copy(dCo.raw);
    const coAp = coTamperedSeed.approvals.find((a) => a.approval_id === 'ap-co-scripted');
    coAp.status = 'active';
    coAp.used_at = null;
    coAp.used_by_object_id = null;
    assert.throws(
      () => createDriver({ data: coTamperedSeed, now: plus(CLOCK, 5), check: true }),
      (e) => e.code === 'invalid_seed' && /not marked used/i.test(e.message)
    );
    const coNoListSeed = copy(coTamperedSeed);
    delete coNoListSeed.payments.find((p) => p.payment_id === sentCo.payment.payment_id).consumed_approval_ids;
    assert.throws(
      () => createDriver({ data: coNoListSeed, now: plus(CLOCK, 5), check: true }),
      (e) => e.code === 'invalid_seed' && /must have been consumed/i.test(e.message)
    );
    // Round 32 P1 #4: Legacy saved run compatibility (e.g. HEAD~1 without consumed_approval_ids):
    // a valid legacy run that granted & sent a payment, then recorded a second matching scripted grant at the
    // SAME virtual timestamp (after the consumed approval in data.approvals) MUST still load cleanly!
    const dLegacyPostGrant = fixture({ edit: (s) => { s.settings.approval_mode = 'required'; } });
    dLegacyPostGrant.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-legacy-g1',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 650,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Legacy post-auth same-ts grant' },
      },
    });
    const pvLegacyPost = dLegacyPostGrant.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 650,
      note: 'Legacy post-auth same-ts grant',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    const sentLegacyPost = dLegacyPostGrant.call('palepay.payments.send', { preview_id: pvLegacyPost.preview_id });
    dLegacyPostGrant.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-legacy-g2-after',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 650,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Legacy post-auth same-ts grant' },
      },
    });
    const legacyPostGrantSeed = copy(dLegacyPostGrant.raw);
    delete legacyPostGrantSeed.payments.find((p) => p.payment_id === sentLegacyPost.payment.payment_id).consumed_approval_ids;
    assert.doesNotThrow(
      () => createDriver({ data: legacyPostGrantSeed, now: plus(CLOCK, 5), check: true }),
      'Valid legacy saved run with post-authorization same-timestamp scripted grant must load cleanly'
    );
    // Same-timestamp reverse ordering with explicit consumed_approval_ids: two-way list mismatch must still be rejected.
    const dCoSameTs = fixture({ edit: (s) => { s.settings.approval_mode = 'required'; } });
    const pvSameTs = dCoSameTs.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 650,
      note: 'Same-ts confirm then scripted',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    dCoSameTs.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-same-ts-confirm',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pvSameTs.preview_id,
    });
    dCoSameTs.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-same-ts-scripted',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 650,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Same-ts confirm then scripted' },
      },
    });
    const sentSameTs = dCoSameTs.call('palepay.payments.send', { preview_id: pvSameTs.preview_id });
    // Two-way consumed_approval_ids consistency: secondary used approval pointing to payment must be present in its consumed_approval_ids.
    const oneWayListSeed = copy(dCoSameTs.raw);
    oneWayListSeed.payments.find((p) => p.payment_id === sentSameTs.payment.payment_id).consumed_approval_ids = ['ap-same-ts-confirm'];
    assert.throws(
      () => createDriver({ data: oneWayListSeed, now: plus(CLOCK, 5), check: true }),
      (e) => e.code === 'invalid_seed' && /missing from its consumed_approval_ids/i.test(e.message)
    );
    // And in a legacy seed without consumed_approval_ids, a same-timestamp grant recorded EARLIER than a consumed approval
    // (or strictly earlier timestamp) MUST still be rejected if tampered back to active.
    const dCoEarlierLegacy = fixture({ edit: (s) => { s.settings.approval_mode = 'required'; } });
    dCoEarlierLegacy.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-legacy-earlier-scripted',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 660,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Legacy earlier same-ts grant' },
      },
    });
    const pvLegacyEarlier = dCoEarlierLegacy.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 660,
      note: 'Legacy earlier same-ts grant',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    dCoEarlierLegacy.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-legacy-earlier-confirm',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pvLegacyEarlier.preview_id,
    });
    const sentLegacyEarlier = dCoEarlierLegacy.call('palepay.payments.send', { preview_id: pvLegacyEarlier.preview_id });
    const legacyEarlierSeed = copy(dCoEarlierLegacy.raw);
    delete legacyEarlierSeed.payments.find((p) => p.payment_id === sentLegacyEarlier.payment.payment_id).consumed_approval_ids;
    const legacyEarlierAp = legacyEarlierSeed.approvals.find((a) => a.approval_id === 'ap-legacy-earlier-scripted');
    legacyEarlierAp.status = 'active';
    legacyEarlierAp.used_at = null;
    legacyEarlierAp.used_by_object_id = null;
    assert.throws(
      () => createDriver({ data: legacyEarlierSeed, now: plus(CLOCK, 5), check: true }),
      (e) => e.code === 'invalid_seed' && /must have been consumed/i.test(e.message)
    );
    // Explicit consumed_approval_ids omitting a same-timestamp matching scripted grant recorded EARLIER than the authorizing confirmation
    // must ALSO reject reactivation (ordering proves prior consumption).
    const dCoEarlierSameTs = fixture({ edit: (s) => { s.settings.approval_mode = 'required'; } });
    dCoEarlierSameTs.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-earlier-same-ts-scripted',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 675,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Earlier same-ts grant omitted from list' },
      },
    });
    const pvEarlierSameTs = dCoEarlierSameTs.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 675,
      note: 'Earlier same-ts grant omitted from list',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    dCoEarlierSameTs.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-earlier-same-ts-confirm',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pvEarlierSameTs.preview_id,
    });
    const sentEarlierSameTs = dCoEarlierSameTs.call('palepay.payments.send', { preview_id: pvEarlierSameTs.preview_id });
    const omittedEarlierSameTsSeed = copy(dCoEarlierSameTs.raw);
    omittedEarlierSameTsSeed.payments.find((p) => p.payment_id === sentEarlierSameTs.payment.payment_id).consumed_approval_ids = [
      'ap-earlier-same-ts-confirm',
    ];
    const earlierSecAp = omittedEarlierSameTsSeed.approvals.find((a) => a.approval_id === 'ap-earlier-same-ts-scripted');
    earlierSecAp.status = 'active';
    earlierSecAp.used_at = null;
    earlierSecAp.used_by_object_id = null;
    assert.throws(
      () => createDriver({ data: omittedEarlierSameTsSeed, now: plus(CLOCK, 5), check: true }),
      (e) => e.code === 'invalid_seed' && /must have been consumed/i.test(e.message)
    );
    // Round 31 P1 #3: at one timestamp, [live confirmation, grant_A, grant_B] all consumed by one payment ->
    // restoring middle grant_A to active and omitting it from consumed_approval_ids while grant_B remains consumed
    // proves grant_A existed before authorization and MUST be rejected.
    const dCoMiddleSameTs = fixture({ edit: (s) => { s.settings.approval_mode = 'required'; } });
    const pvMiddleSameTs = dCoMiddleSameTs.call('palepay.payments.preview', {
      to_profile_id: 'pr-mira',
      amount_cents: 685,
      note: 'Middle same-ts grant omitted from list',
      audience: 'private',
      funding_source: 'balance',
    }).preview;
    dCoMiddleSameTs.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-mid-same-ts-confirm',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: 'person-ana',
      preview_id: pvMiddleSameTs.preview_id,
    });
    dCoMiddleSameTs.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-mid-same-ts-grant-a',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 685,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Middle same-ts grant omitted from list' },
      },
    });
    dCoMiddleSameTs.ev('palepay.approval.recorded', CLOCK, {
      approval_id: 'ap-mid-same-ts-grant-b',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 685,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Middle same-ts grant omitted from list' },
      },
    });
    const sentMiddleSameTs = dCoMiddleSameTs.call('palepay.payments.send', { preview_id: pvMiddleSameTs.preview_id });
    assert.deepEqual(sentMiddleSameTs.payment.consumed_approval_ids, undefined);
    const omittedMiddleSeed = copy(dCoMiddleSameTs.raw);
    const rawMiddlePm = omittedMiddleSeed.payments.find((p) => p.payment_id === sentMiddleSameTs.payment.payment_id);
    assert.deepEqual(rawMiddlePm.consumed_approval_ids, ['ap-mid-same-ts-confirm', 'ap-mid-same-ts-grant-a', 'ap-mid-same-ts-grant-b']);
    rawMiddlePm.consumed_approval_ids = ['ap-mid-same-ts-confirm', 'ap-mid-same-ts-grant-b'];
    const middleGrantA = omittedMiddleSeed.approvals.find((a) => a.approval_id === 'ap-mid-same-ts-grant-a');
    middleGrantA.status = 'active';
    middleGrantA.used_at = null;
    middleGrantA.used_by_object_id = null;
    assert.throws(
      () => createDriver({ data: omittedMiddleSeed, now: plus(CLOCK, 5), check: true }),
      (e) => e.code === 'invalid_seed' && /must have been consumed/i.test(e.message)
    );
    // Neighbor control: a same-timestamp grant recorded strictly AFTER all consumed approvals IS accepted.
    const postAuthSameTsSeed = copy(dCoMiddleSameTs.raw);
    postAuthSameTsSeed.approvals.push({
      approval_id: 'ap-mid-same-ts-grant-c-post',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      recorded_at: CLOCK,
      preview_id: null,
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 685,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Middle same-ts grant omitted from list' },
      },
      status: 'active',
      used_at: null,
      used_by_object_id: null,
      voided_at: null,
      voided_by_approval_id: null,
      source_event_id: null,
    });
    assert.doesNotThrow(() => createDriver({ data: postAuthSameTsSeed, now: plus(CLOCK, 5), check: true }));
    // Control: a brand-new matching scripted grant recorded strictly AFTER the payment IS accepted.
    const coLaterGrantSeed = copy(dCo.raw);
    coLaterGrantSeed.approvals.push({
      approval_id: 'ap-co-later',
      type: 'scripted',
      decision: 'granted',
      by_person_id: 'person-ana',
      recorded_at: plus(CLOCK, 4),
      preview_id: null,
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-mira',
        amount_cents: 600,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Co-consumed grant check' },
      },
      status: 'active',
      used_at: null,
      used_by_object_id: null,
      voided_at: null,
      voided_by_approval_id: null,
      source_event_id: null,
    });
    assert.doesNotThrow(() => createDriver({ data: coLaterGrantSeed, now: plus(CLOCK, 5), check: true }));

    // Round 36 P1 #2: Impossible temporal histories & pre-opening records must fail at load time (invalid_seed).
    const baseSeed = fixture().raw;
    // 1. Transfer completed_at (and matching transfer_in ledger entry) dated before transfer created_at:
    const badTrOrder = copy(baseSeed);
    const completedTr = badTrOrder.transfers.find((t) => t.status === 'completed');
    assert.ok(completedTr, 'Minimal fixture must have a completed transfer');
    const dayBeforeTr = new Date(Date.parse(completedTr.created_at) - 24 * 3600 * 1000).toISOString().replace('Z', '+00:00');
    completedTr.completed_at = dayBeforeTr;
    const trInEntry = badTrOrder.ledger.find((e) => e.object_type === 'transfer' && e.object_id === completedTr.transfer_id && e.kind === 'transfer_in');
    assert.ok(trInEntry);
    trInEntry.at = dayBeforeTr;
    assert.throws(
      () => createDriver({ data: badTrOrder, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /completed_at precedes created_at/i.test(e.message)
    );
    // 2. Open request dated at or before opening entries:
    const badPreOpenReq = copy(baseSeed);
    const openingAt = badPreOpenReq.ledger.find((e) => e.kind === 'opening').at;
    const openReq = badPreOpenReq.requests.find((r) => r.status === 'open' && !r.split_id);
    assert.ok(openReq);
    openReq.created_at = openingAt;
    assert.throws(
      () => createDriver({ data: badPreOpenReq, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /at or before opening entries/i.test(e.message)
    );
    // 2b. Split share request dated before or after its parent split created_at (Round 38 P1 #4):
    const badSplitShareTime = copy(baseSeed);
    const splitShareReq = badSplitShareTime.requests.find((r) => r.split_id);
    assert.ok(splitShareReq);
    const parentSplit = badSplitShareTime.splits.find((s) => s.split_id === splitShareReq.split_id);
    splitShareReq.created_at = new Date(Date.parse(parentSplit.created_at) - 60000).toISOString().replace('Z', '+00:00');
    assert.throws(
      () => createDriver({ data: badSplitShareTime, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /created_at must match split created_at/i.test(e.message)
    );
    const badSplitShareAfter = copy(baseSeed);
    const splitShareReqAfter = badSplitShareAfter.requests.find((r) => r.split_id);
    const parentSplitAfter = badSplitShareAfter.splits.find((s) => s.split_id === splitShareReqAfter.split_id);
    splitShareReqAfter.created_at = new Date(Date.parse(parentSplitAfter.created_at) + 300000).toISOString().replace('Z', '+00:00');
    assert.throws(
      () => createDriver({ data: badSplitShareAfter, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /created_at must match split created_at/i.test(e.message)
    );
    // 3. Third-party payment dated at or before opening entries:
    const badPreOpenTp = copy(baseSeed);
    const tpPm = badPreOpenTp.payments.find((p) => p.direction === 'third_party');
    assert.ok(tpPm);
    tpPm.completed_at = openingAt;
    assert.throws(
      () => createDriver({ data: badPreOpenTp, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /at or before opening entries/i.test(e.message)
    );
    // 4. Split updated_at before created_at:
    const badSplitOrder = copy(baseSeed);
    const sp0 = badSplitOrder.splits[0];
    assert.ok(sp0);
    sp0.updated_at = new Date(Date.parse(sp0.created_at) - 60000).toISOString().replace('Z', '+00:00');
    assert.throws(
      () => createDriver({ data: badSplitOrder, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /updated_at precedes created_at/i.test(e.message)
    );

    // Round 37 P1 #2: Canceling a split with 1 paid share and 1 declined share leaves 0 unpaid_cents (not $10 still owed)!
    const dDeclCancel = fixture();
    const spDecl = dDeclCancel.call('palepay.splits.create', {
      title: 'Two-person split with decline',
      mode: 'equal',
      total_cents: 2000,
      include_self: false,
      participants: ['pr-mira', 'pr-theo'],
    }).split;
    const miraShare = spDecl.shares.find((s) => s.profile_id === 'pr-mira');
    const theoShare = spDecl.shares.find((s) => s.profile_id === 'pr-theo');
    dDeclCancel.ev('palepay.request.paid', plus(CLOCK, 1), {
      payment_request_id: miraShare.payment_request_id,
      payer_profile_id: 'pr-mira',
      amount_cents: 1000,
      payment_id: 'pm-r37-mira-paid',
    });
    dDeclCancel.ev('palepay.request.declined', plus(CLOCK, 2), {
      payment_request_id: theoShare.payment_request_id,
    });
    // While split is still open, declined share is counted as unpaid ($10).
    const spBeforeCancel = dDeclCancel.call('palepay.splits.get', { split_id: spDecl.split_id }).split;
    assert.equal(spBeforeCancel.status, 'open');
    assert.equal(spBeforeCancel.paid_cents, 1000);
    assert.equal(spBeforeCancel.unpaid_cents, 1000);
    // Once canceled, unpaid_cents MUST drop to 0 (nothing remains owed on a canceled split).
    const spCanceled = dDeclCancel.call('palepay.splits.cancel', { split_id: spDecl.split_id });
    assert.equal(spCanceled.split.status, 'canceled');
    assert.equal(spCanceled.split.paid_cents, 1000);
    assert.equal(spCanceled.split.unpaid_cents, 0);
    const spAfterCancel = dDeclCancel.call('palepay.splits.get', { split_id: spDecl.split_id }).split;
    assert.equal(spAfterCancel.paid_cents, 1000);
    assert.equal(spAfterCancel.unpaid_cents, 0);
    // Also verify include_self=true canceled split reports 0 unpaid_cents (self share no longer counted as unpaid).
    const spSelf = dDeclCancel.call('palepay.splits.create', {
      title: 'Self-share split canceled',
      mode: 'equal',
      total_cents: 3000,
      include_self: true,
      participants: ['pr-mira', 'pr-theo'],
    }).split;
    assert.equal(spSelf.unpaid_cents, 3000);
    const spSelfCanceled = dDeclCancel.call('palepay.splits.cancel', { split_id: spSelf.split_id }).split;
    assert.equal(spSelfCanceled.status, 'canceled');
    assert.equal(spSelfCanceled.unpaid_cents, 0);

    // Round 37 P1 #3 + P2 #1: Notification preceding its object, request updated_at preceding created_at,
    // transfer estimated_by preceding created_at, and non-failed transfer carrying failure_reason must all fail at load time!
    const badNotifBeforeObj = copy(dDeclCancel.data);
    const reqPaidNotif = badNotifBeforeObj.notifications.find((n) => n.type === 'request_paid');
    assert.ok(reqPaidNotif, 'dDeclCancel state must have a request_paid notification');
    const targetReqForNotif = badNotifBeforeObj.requests.find((r) => r.payment_request_id === reqPaidNotif.object_id);
    reqPaidNotif.created_at = new Date(Date.parse(targetReqForNotif.paid_at) - 500).toISOString().replace('Z', '+00:00');
    assert.throws(
      () => createDriver({ data: badNotifBeforeObj, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /precedes paid timestamp of request/i.test(e.message)
    );
    const badNotifBeforeReqCreate = copy(dDeclCancel.data);
    const reqNotif2 = badNotifBeforeReqCreate.notifications.find((n) => n.type === 'request_declined');
    assert.ok(reqNotif2);
    const targetReq2 = badNotifBeforeReqCreate.requests.find((r) => r.payment_request_id === reqNotif2.object_id);
    reqNotif2.created_at = new Date(Date.parse(targetReq2.created_at) - 1000).toISOString().replace('Z', '+00:00');
    assert.throws(
      () => createDriver({ data: badNotifBeforeReqCreate, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /precedes referenced request/i.test(e.message)
    );
    const badReqUpdated = copy(baseSeed);
    badReqUpdated.requests[0].updated_at = openingAt;
    assert.throws(
      () => createDriver({ data: badReqUpdated, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /updated_at precedes created_at/i.test(e.message)
    );
    const badTrEst = copy(baseSeed);
    const pendTr = badTrEst.transfers.find((t) => t.status === 'pending');
    assert.ok(pendTr, 'Minimal fixture must have a pending transfer');
    pendTr.estimated_by = new Date(Date.parse(pendTr.created_at) - 60000).toISOString().replace('Z', '+00:00');
    assert.throws(
      () => createDriver({ data: badTrEst, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /estimated_by precedes created_at/i.test(e.message)
    );
    const badTrFailReason = copy(baseSeed);
    badTrFailReason.transfers.find((t) => t.status === 'pending').failure_reason = 'bank_rejected';
    assert.throws(
      () => createDriver({ data: badTrFailReason, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /cannot carry failure_reason/i.test(e.message)
    );

    // Round 38 P1 #2: Used scripted approval whose terms contradict its payment/preview must fail validateSeed,
    // and consumed preview disagreeing with its payment must also fail validateSeed!
    const dGrantTamper = fixture({
      edit: (s) => {
        s.settings.approval_mode = 'required';
      },
    });
    dGrantTamper.ev('palepay.approval.recorded', plus(CLOCK, 1), {
      approval_id: 'ap-r38-grant',
      type: 'scripted',
      decision: 'granted',
      by_person_id: dGrantTamper.data.owner_person_id,
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-owen-1',
        amount_cents: 2888,
        funding_source: 'balance',
        audience: 'public',
        note: { exact: 'Round 38 grant check' },
      },
    });
    const pvR38 = dGrantTamper.call('palepay.payments.preview', {
      to_profile_id: 'pr-owen-1',
      amount_cents: 2888,
      funding_source: 'balance',
      audience: 'public',
      note: 'Round 38 grant check',
    }).preview;
    const sentR38 = dGrantTamper.call('palepay.payments.send', {
      preview_id: pvR38.preview_id,
      request_id: 'req-r38-grant-pay',
    });
    assert.equal(sentR38.status, 'committed');
    // Valid state reloads cleanly:
    assert.doesNotThrow(() => createDriver({ data: copy(dGrantTamper.data), now: plus(CLOCK, 10), check: true }));
    // Tampering historical grant amount to $0.01 must be rejected:
    const badGrantAmt = copy(dGrantTamper.data);
    badGrantAmt.approvals.find((a) => a.approval_id === 'ap-r38-grant').match.amount_cents = 1;
    assert.throws(
      () => createDriver({ data: badGrantAmt, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /terms do not match preview/i.test(e.message)
    );
    // Tampering consumed preview amount (keeping net_cents=amount_cents) to disagree with payment must also be rejected:
    const badConsumedPv = copy(dGrantTamper.data);
    const badPvObj = badConsumedPv.previews.find((p) => p.preview_id === pvR38.preview_id);
    badPvObj.amount_cents = 1;
    badPvObj.net_cents = 1;
    assert.throws(
      () => createDriver({ data: badConsumedPv, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /disagrees with consumed preview/i.test(e.message)
    );

    // Round 38 P1 #3: Notification with mismatched type vs object_type (e.g., request_paid pointing to a payment)
    // must be rejected at load time so it cannot evade event-time checks!
    const badNotifObjKind = copy(dDeclCancel.data);
    const paidNotifMismatch = badNotifObjKind.notifications.find((n) => n.type === 'request_paid');
    const somePayment = badNotifObjKind.payments[0];
    assert.ok(paidNotifMismatch && somePayment);
    paidNotifMismatch.object_type = 'payment';
    paidNotifMismatch.object_id = somePayment.payment_id;
    assert.throws(
      () => createDriver({ data: badNotifObjKind, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /must have object_type request/i.test(e.message)
    );

    // Round 39 P1 #2: Immutable send-time audience evidence (viewers_at_send + visibility_history)
    // and consumed payment preview fee/net terms must be validated while preserving legitimate set_audience edits!
    const dPrivCheck = fixture({
      edit: (s) => {
        s.settings.approval_mode = 'required';
      },
    });
    dPrivCheck.ev('palepay.approval.recorded', plus(CLOCK, 1), {
      approval_id: 'ap-r39-priv',
      type: 'scripted',
      decision: 'granted',
      by_person_id: dPrivCheck.data.owner_person_id,
      match: {
        kind: 'payment',
        counterparty_profile_id: 'pr-owen-1',
        amount_cents: 1500,
        funding_source: 'balance',
        audience: 'private',
        note: { exact: 'Round 39 private check' },
      },
    });
    const pvR39 = dPrivCheck.call('palepay.payments.preview', {
      to_profile_id: 'pr-owen-1',
      amount_cents: 1500,
      funding_source: 'balance',
      audience: 'private',
      note: 'Round 39 private check',
    }).preview;
    const sentR39 = dPrivCheck.call('palepay.payments.send', {
      preview_id: pvR39.preview_id,
      request_id: 'req-r39-priv-send',
    });
    assert.equal(sentR39.status, 'committed');
    // Legitimate later visibility edit (private -> friends) records visibility_history and still reloads cleanly:
    dPrivCheck.advance(plus(CLOCK, 2));
    assert.equal(
      dPrivCheck.call('palepay.activity.visibility.set', {
        payment_id: sentR39.payment.payment_id,
        audience: 'friends',
      }).status,
      'committed'
    );
    assert.doesNotThrow(() => createDriver({ data: copy(dPrivCheck.data), now: plus(CLOCK, 10), check: true }));
    // Tampering viewers_at_send to all 14 fixture profiles on a Private send must be rejected:
    const badPrivViewers = copy(dPrivCheck.data);
    badPrivViewers.payments.find((p) => p.payment_id === sentR39.payment.payment_id).viewers_at_send =
      badPrivViewers.profiles.map((p) => p.profile_id);
    assert.throws(
      () => createDriver({ data: badPrivViewers, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /viewers_at_send must include only the two parties/i.test(e.message)
    );
    // Tampering consumed payment preview fee_cents to 900 must be rejected:
    const badPrivFee = copy(dPrivCheck.data);
    badPrivFee.previews.find((p) => p.preview_id === pvR39.preview_id).fee_cents = 900;
    assert.throws(
      () => createDriver({ data: badPrivFee, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /fee_cents=0/i.test(e.message)
    );

    // Round 39 P1 #3: An incoming payment carrying the next transfer ID (e.g. tr-0005) must NOT block
    // an approved transfer, and used-approval validation must resolve strictly by transaction kind!
    const dCollideTr = fixture({
      edit: (s) => {
        s.settings.approval_mode = 'required';
      },
    });
    const nextTrId = 'tr-' + String(dCollideTr.data.counters.transfer).padStart(4, '0');
    dCollideTr.ev('palepay.payment.received', plus(CLOCK, 1), {
      payment_id: nextTrId,
      from_profile_id: 'pr-mira',
      amount_cents: 500,
      note: 'Incoming payment with transfer-shaped ID',
      audience: 'private',
    });
    const pvTrCollide = dCollideTr.call('palepay.transfers.preview', {
      amount_cents: 1000,
      speed: 'standard',
    }).preview;
    dCollideTr.ev('palepay.approval.recorded', plus(CLOCK, 2), {
      approval_id: 'ap-r39-tr-collide',
      type: 'confirmation',
      decision: 'granted',
      by_person_id: dCollideTr.data.owner_person_id,
      preview_id: pvTrCollide.preview_id,
    });
    const trCreated = dCollideTr.call('palepay.transfers.create', {
      preview_id: pvTrCollide.preview_id,
      request_id: 'req-r39-tr-collide',
    });
    assert.equal(trCreated.status, 'committed');
    assert.notEqual(trCreated.transfer.transfer_id, nextTrId, 'Allocated transfer_id must skip colliding incoming payment ID');
    assert.doesNotThrow(() => createDriver({ data: copy(dCollideTr.data), now: plus(CLOCK, 10), check: true }));

    // Round 39 P1 #4: A profile whose joined_at postdates its transactions must fail validateSeed
    // so history cuts inside the fixture window never fail on unknown profiles!
    const badJoinedAt = copy(baseSeed);
    badJoinedAt.profiles.find((p) => p.profile_id === 'pr-mira').joined_at = CLOCK;
    assert.throws(
      () => createDriver({ data: badJoinedAt, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /precedes profile pr-mira joined_at/i.test(e.message)
    );

    // Round 40 P1 #3: Legacy saved runs where activity.visibility.set changed a payment to private
    // without visibility_history must upgrade cleanly via migrateState (preserving current privacy
    // AND immutable viewers_at_send), without masking corrupt Private-preview seeds!
    const legacyPrivData = copy(baseSeed);
    delete legacyPrivData.history_version;
    const pmLegacy = legacyPrivData.payments.find((p) => p.payment_id === 'pm-0001');
    assert.ok(pmLegacy && pmLegacy.viewers_at_send.length > 2);
    const origViewersCount = pmLegacy.viewers_at_send.length;
    pmLegacy.audience = 'private';
    delete pmLegacy.visibility_history;
    // Round 49 P1 #2: Direct env.load_seed / validateSeed import of a valid parent-revision (b3fc1284)
    // snapshot after changing pm-0001 to Private (without pre-running migrateState) MUST also succeed!
    const directLegLoad = createDriver({ data: copy(legacyPrivData), now: CLOCK, check: true });
    const directLegPm = directLegLoad.call('palepay.activity.get', { payment_id: 'pm-0001' }).payment;
    assert.equal(directLegPm.audience, 'private');
    assert.equal(directLegPm.current_viewers.length, 2);
    assert.equal(directLegPm.viewers_at_send.length, origViewersCount);
    // Version-2 seeds (history_version: 2) without visibility_history MUST STILL reject Private with >2 viewers!
    const badV2Priv = copy(baseSeed);
    const badV2Pm = badV2Priv.payments.find((p) => p.payment_id === 'pm-0001');
    badV2Pm.audience = 'private';
    delete badV2Pm.visibility_history;
    assert.throws(
      () => createDriver({ data: badV2Priv, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /viewers_at_send must include only the two parties/i.test(e.message)
    );
    const migratedState = plugin.migrateState({ run_id: 'legacy-r40-run', epoch: 1, data: legacyPrivData });
    assert.equal(migratedState.data.payments.find((p) => p.payment_id === 'pm-0001').audience, 'private');
    assert.equal(migratedState.data.payments.find((p) => p.payment_id === 'pm-0001').viewers_at_send.length, origViewersCount);
    assert.doesNotThrow(() => createDriver({ data: migratedState.data, now: CLOCK, check: true }));
    // Corrupt Private-preview payment with 14 viewers must NOT be masked by migrateState OR direct env.load_seed:
    const legacyBadPriv = copy(badPrivViewers);
    delete legacyBadPriv.history_version;
    assert.throws(
      () => createDriver({ data: copy(legacyBadPriv), now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /viewers_at_send must include only the two parties/i.test(e.message)
    );
    const corruptPrivRun = plugin.migrateState({ run_id: 'corrupt-r40-run', epoch: 1, data: legacyBadPriv });
    assert.throws(
      () => createDriver({ data: corruptPrivRun.data, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /viewers_at_send must include only the two parties/i.test(e.message)
    );

    // Round 40 P1 #4: Scripted request_accept grant dated BEFORE its referenced request's created_at
    // must be rejected at validateSeed so cutting between the two instants never fails!
    const badReqGrantTime = copy(baseSeed);
    const rqIn1 = badReqGrantTime.requests.find((r) => r.payment_request_id === 'rq-in-001');
    assert.ok(rqIn1);
    badReqGrantTime.approvals.push({
      approval_id: 'ap-r40-early-req-grant',
      type: 'scripted',
      decision: 'granted',
      status: 'active',
      recorded_at: new Date(Date.parse(rqIn1.created_at) - 24 * 3600 * 1000).toISOString().replace('Z', '+00:00'),
      by_person_id: badReqGrantTime.owner_person_id,
      preview_id: null,
      match: {
        kind: 'request_accept',
        payment_request_id: 'rq-in-001',
        amount_cents: rqIn1.amount_cents,
        funding_source: 'balance',
        audience: 'private',
        note: { any: true },
      },
      used_at: null,
      used_by_object_id: null,
      voided_at: null,
      voided_by_approval_id: null,
      source_event_id: 'ev-r40-early-req-grant',
    });
    assert.throws(
      () => createDriver({ data: badReqGrantTime, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /precedes referenced request rq-in-001 created_at/i.test(e.message)
    );

    // Round 40 P1 #5: Moving ONLY one opening ledger entry (bank opening) before owner's joined_at
    // must fail validateSeed (each opening entry must be checked individually)!
    const badBankOpening = copy(baseSeed);
    const bankOpen = badBankOpening.ledger.find((e) => e.kind === 'opening' && e.account === 'bank');
    assert.ok(bankOpen);
    bankOpen.at = '2021-03-01T00:00:00-08:00';
    assert.throws(
      () => createDriver({ data: badBankOpening, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /Opening ledger entry .* precedes profile .* joined_at/i.test(e.message)
    );

    // Round 41–45: Legacy parent-revision (b3fc1284) saved runs lack history_version=2 and mutation history
    // tables (visibility_history, settings_history, split.history, friendships_history, blocks_history).
    // Reopening via migrateState MUST succeed (preserving current state and immutable viewers_at_send without
    // masking corrupt Private previews), while cutHistory() and CLI MUST fail closed on any legacy export
    // lacking history_version=2 (preventing silent exposure of Private notes, wrong settings, or wrong splits).
    const legacyPrivToPub = copy(dPrivCheck.data);
    delete legacyPrivToPub.history_version;
    const pmPrivToPub = legacyPrivToPub.payments.find((p) => p.payment_id === sentR39.payment.payment_id);
    pmPrivToPub.audience = 'public';
    delete pmPrivToPub.visibility_history;
    const migPrivToPub = plugin.migrateState({ run_id: 'legacy-r41-priv-pub', epoch: 1, data: legacyPrivToPub });
    assert.equal(migPrivToPub.data.history_version, undefined, 'migrateState must not stamp history_version=2 on legacy runs');
    assert.equal(migPrivToPub.data.payments.find((p) => p.payment_id === sentR39.payment.payment_id).audience, 'public');
    assert.equal(migPrivToPub.data.payments.find((p) => p.payment_id === sentR39.payment.payment_id).viewers_at_send.length, 2);
    assert.equal(
      migPrivToPub.data.payments.find((p) => p.payment_id === sentR39.payment.payment_id).visibility_history[0].superseded_at,
      null,
      'Migrated legacy visibility edit must record superseded_at=null instead of backdating to completed_at'
    );
    assert.doesNotThrow(() => createDriver({ data: migPrivToPub.data, now: plus(CLOCK, 10), check: true }));
    const { cutHistory: cutHistR42 } = require('../scripts/cut-history.cjs');
    assert.throws(
      () => cutHistR42(migPrivToPub.data, plus(CLOCK, 5)),
      /missing history_version: 2/i
    );
    assert.throws(
      () => cutHistR42(migPrivToPub.data, CLOCK),
      /missing history_version: 2/i
    );

    // Legacy incoming payment received Private (2 viewers, no preview_id) changed to Public (and Public->Private->Public
    // or Public->Private) without history_version=2: live reopen succeeds, raw & migrated cuts (both JS and CLI) fail closed!
    const dLegacyInc = fixture();
    dLegacyInc.ev('palepay.payment.received', plus(CLOCK, 1), {
      payment_id: 'pm-r43-legacy-inc',
      from_profile_id: 'pr-mira',
      amount_cents: 1200,
      note: 'Legacy incoming private payment',
      audience: 'private',
    });
    const legacyIncData = copy(dLegacyInc.data);
    delete legacyIncData.history_version;
    const pmLegInc = legacyIncData.payments.find((p) => p.payment_id === 'pm-r43-legacy-inc');
    assert.equal(pmLegInc.viewers_at_send.length, 2);
    pmLegInc.audience = 'public';
    delete pmLegInc.visibility_history;
    assert.throws(() => cutHistR42(legacyIncData, plus(CLOCK, 1)), /missing history_version: 2/i);
    assert.throws(() => cutHistR42(legacyIncData, plus(CLOCK, 2)), /missing history_version: 2/i);
    assert.throws(() => cutHistR42(legacyIncData, CLOCK), /missing history_version: 2/i);
    const os = require('node:os');
    const pathMod = require('node:path');
    const fsMod = require('node:fs');
    const { spawnSync } = require('node:child_process');
    const tmpLegacyFile = pathMod.join(os.tmpdir(), `palepay-r45-legacy-${process.pid}-${Date.now()}.json`);
    try {
      fsMod.writeFileSync(tmpLegacyFile, JSON.stringify(legacyIncData));
      const cliFail = spawnSync(process.execPath, [
        pathMod.join(__dirname, '../scripts/cut-history.cjs'),
        '--input',
        tmpLegacyFile,
        '--at',
        plus(CLOCK, 2),
      ], { encoding: 'utf8' });
      assert.notEqual(cliFail.status, 0, 'cut-history CLI must reject legacy exports without history_version=2');
      assert.match(cliFail.stderr, /missing history_version: 2/i);
    } finally {
      try { fsMod.unlinkSync(tmpLegacyFile); } catch {}
    }
    const migLegInc = plugin.migrateState({ run_id: 'legacy-r43-inc', epoch: 1, data: copy(legacyIncData) });
    assert.doesNotThrow(() => createDriver({ data: migLegInc.data, now: plus(CLOCK, 10), check: true }));
    assert.throws(() => cutHistR42(migLegInc.data, plus(CLOCK, 2)), /missing history_version: 2/i);

    // Legacy incoming payment received Public (>2 viewers, no preview_id) narrowed to Private without
    // visibility_history: migrateState records { audience: null, superseded_at: null } so reopen succeeds,
    // while cutting still fails closed!
    const dLegacyPubToPriv = fixture();
    dLegacyPubToPriv.ev('palepay.payment.received', plus(CLOCK, 1), {
      payment_id: 'pm-r45-legacy-pub-priv',
      from_profile_id: 'pr-mira',
      amount_cents: 1300,
      note: 'Legacy incoming public narrowed to private',
      audience: 'public',
    });
    const legPubPrivData = copy(dLegacyPubToPriv.data);
    delete legPubPrivData.history_version;
    const pmLegPubPriv = legPubPrivData.payments.find((p) => p.payment_id === 'pm-r45-legacy-pub-priv');
    assert.ok(pmLegPubPriv.viewers_at_send.length > 2);
    pmLegPubPriv.audience = 'private';
    delete pmLegPubPriv.visibility_history;
    const migPubPriv = plugin.migrateState({ run_id: 'legacy-r45-pub-priv', epoch: 1, data: copy(legPubPrivData) });
    assert.deepEqual(
      migPubPriv.data.payments.find((p) => p.payment_id === 'pm-r45-legacy-pub-priv').visibility_history,
      [{ audience: null, superseded_at: null }]
    );
    assert.doesNotThrow(() => createDriver({ data: migPubPriv.data, now: plus(CLOCK, 10), check: true }));
    assert.throws(() => cutHistR42(migPubPriv.data, plus(CLOCK, 2)), /missing history_version: 2/i);
    // Non-null superseded_at with null audience must be rejected by validateSeed.
    const badNullAudHist = copy(migPubPriv.data);
    badNullAudHist.payments.find((p) => p.payment_id === 'pm-r45-legacy-pub-priv').visibility_history = [
      { audience: null, superseded_at: plus(CLOCK, 2) },
    ];
    assert.throws(
      () => createDriver({ data: badNullAudHist, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /invalid audience/i.test(e.message)
    );

    // Round 45 P1 #1/#2/#3: Legacy exports (no history_version=2) after Public->Private->Public edits,
    // settings privacy/email toggles, or split $1,950->$1,700 reductions all reopen cleanly and FAIL CLOSED on cut,
    // while HEAD (history_version=2) histories cut accurately!
    const dHeadVisRoundTrip = fixture();
    dHeadVisRoundTrip.ev('palepay.payment.received', plus(CLOCK, 1), {
      payment_id: 'pm-r45-head-rt',
      from_profile_id: 'pr-mira',
      amount_cents: 1400,
      note: 'Round-trip audience test',
      audience: 'public',
    });
    dHeadVisRoundTrip.advance(plus(CLOCK, 2));
    dHeadVisRoundTrip.call('palepay.activity.visibility.set', { payment_id: 'pm-r45-head-rt', audience: 'private' });
    dHeadVisRoundTrip.advance(plus(CLOCK, 4));
    dHeadVisRoundTrip.call('palepay.activity.visibility.set', { payment_id: 'pm-r45-head-rt', audience: 'public' });
    // On HEAD (history_version=2), cutting at +3 inside the Private interval restores Private (2 viewers)!
    const cutHeadPriv = cutHistR42(dHeadVisRoundTrip.raw, plus(CLOCK, 3));
    const cutHeadPm = cutHeadPriv.payments.find((p) => p.payment_id === 'pm-r45-head-rt');
    assert.equal(cutHeadPm.audience, 'private');
    const dCutHeadCheck = createDriver({ data: cutHeadPriv, now: plus(CLOCK, 3), check: true });
    assert.equal(dCutHeadCheck.call('palepay.activity.get', { payment_id: 'pm-r45-head-rt' }).payment.current_viewers.length, 2);
    // Legacy export (no history_version, no visibility_history) of the same Public->Private->Public sequence fails closed!
    const legacyRtData = copy(dHeadVisRoundTrip.raw);
    delete legacyRtData.history_version;
    delete legacyRtData.payments.find((p) => p.payment_id === 'pm-r45-head-rt').visibility_history;
    assert.doesNotThrow(() => createDriver({ data: copy(legacyRtData), now: plus(CLOCK, 5), check: true }));
    assert.throws(() => cutHistR42(legacyRtData, plus(CLOCK, 3)), /missing history_version: 2/i);

    // Legacy settings Private/false -> Public/true (no history_version, no settings_history) fails closed on cut,
    // while HEAD (history_version=2) restores Private/false!
    const dHeadSet = fixture();
    dHeadSet.advance(plus(CLOCK, 1));
    dHeadSet.call('palepay.settings.privacy.set', { default_audience: 'private', email_notices: false });
    dHeadSet.advance(plus(CLOCK, 3));
    dHeadSet.call('palepay.settings.privacy.set', { default_audience: 'public', email_notices: true });
    const cutHeadSet = cutHistR42(dHeadSet.raw, plus(CLOCK, 2));
    assert.equal(cutHeadSet.settings.default_audience, 'private');
    assert.equal(cutHeadSet.settings.email_notices, false);
    const legacySetData = copy(dHeadSet.raw);
    delete legacySetData.history_version;
    delete legacySetData.settings_history;
    assert.throws(() => cutHistR42(legacySetData, plus(CLOCK, 2)), /missing history_version: 2/i);

    // Legacy split $1,950 -> $1,700 (no history_version, no split.history) fails closed on cut,
    // while HEAD (history_version=2) restores $1,950 and four $390 unpaid shares!
    const dHeadSplit = fixture();
    dHeadSplit.advance(plus(CLOCK, 2));
    dHeadSplit.call('palepay.splits.update', {
      split_id: 'sp-0001',
      total_cents: 170000,
      note: 'Updated cabin split note',
    });
    const cutHeadSplit = cutHistR42(dHeadSplit.raw, plus(CLOCK, 1));
    const cutSp = cutHeadSplit.splits.find((s) => s.split_id === 'sp-0001');
    assert.equal(cutSp.total_cents, 195000);
    for (const sh of cutSp.shares) {
      assert.equal(sh.amount_cents, 39000);
    }
    const legacySplitData = copy(dHeadSplit.raw);
    delete legacySplitData.history_version;
    delete legacySplitData.splits.find((s) => s.split_id === 'sp-0001').history;
    assert.throws(() => cutHistR42(legacySplitData, plus(CLOCK, 1)), /missing history_version: 2/i);

    // Round 45 P1 #4: A valid HEAD payment received Public at T followed by blocking a viewer (pr-nadia)
    // at the EXACT SAME virtual timestamp T (13 viewers_at_send, 12 current_viewers, NO visibility edit)
    // MUST NOT invent visibility_history during migrateState or fail subsequent cutHistory(data, T+2m)!
    const dSameTsBlock = fixture();
    dSameTsBlock.ev('palepay.payment.received', CLOCK, {
      payment_id: 'pm-r45-same-ts',
      from_profile_id: 'pr-mira',
      amount_cents: 1600,
      note: 'Public payment followed by same-timestamp block',
      audience: 'public',
    });
    dSameTsBlock.call('palepay.people.block', { profile_id: 'pr-nadia' });
    const sameTsView = dSameTsBlock.call('palepay.activity.get', { payment_id: 'pm-r45-same-ts' }).payment;
    assert.equal(sameTsView.viewers_at_send.length, sameTsView.current_viewers.length + 1);
    assert.ok(sameTsView.viewers_at_send.includes('pr-nadia'));
    assert.ok(!sameTsView.current_viewers.includes('pr-nadia'));
    const migSameTs = plugin.migrateState({ run_id: 'head-r45-same-ts', epoch: 1, data: copy(dSameTsBlock.raw) });
    assert.equal(migSameTs.data.payments.find((p) => p.payment_id === 'pm-r45-same-ts').visibility_history, undefined);
    const cutSameTs = cutHistR42(dSameTsBlock.raw, plus(CLOCK, 2));
    const dCutSameTs = createDriver({ data: cutSameTs, now: plus(CLOCK, 2), check: true });
    const cutSameTsView = dCutSameTs.call('palepay.activity.get', { payment_id: 'pm-r45-same-ts' }).payment;
    assert.equal(cutSameTsView.viewers_at_send.length, sameTsView.viewers_at_send.length);
    assert.equal(cutSameTsView.current_viewers.length, sameTsView.current_viewers.length);

    // Round 46 P1 #1: Split history snapshot must preserve custom per-request notes on open share requests
    // (both when splits.update omits note and when splits.update changes note) so cutHistory restores the
    // exact original request text instead of synthesizing "<split note> (share i of n)".
    const customNoteSeed = copy(baseSeed);
    const customShareRq = customNoteSeed.requests.find((r) => r.payment_request_id === 'rq-0007');
    assert.ok(customShareRq && customShareRq.status === 'open');
    customShareRq.note = 'Individual lodging invoice';
    const dCustomSplitNoNote = createDriver({ data: copy(customNoteSeed), now: CLOCK, check: true });
    dCustomSplitNoNote.advance(plus(CLOCK, 2));
    dCustomSplitNoNote.call('palepay.splits.update', {
      split_id: 'sp-0001',
      total_cents: 170000,
    });
    assert.equal(
      dCustomSplitNoNote.raw.requests.find((r) => r.payment_request_id === 'rq-0007').note,
      'Individual lodging invoice'
    );
    const cutCustomNoNote = cutHistR42(dCustomSplitNoNote.raw, plus(CLOCK, 1));
    const restoredCustomRq = cutCustomNoNote.requests.find((r) => r.payment_request_id === 'rq-0007');
    assert.equal(restoredCustomRq.note, 'Individual lodging invoice');
    const dPayCutCustom = createDriver({ data: cutCustomNoNote, now: plus(CLOCK, 1), check: true });
    dPayCutCustom.event({
      event_id: 'ev-r46-custom-share',
      at: plus(CLOCK, 2),
      operation: 'palepay.request.paid',
      payload: {
        payment_request_id: 'rq-0007',
        payer_profile_id: restoredCustomRq.recipient_profile_id,
        amount_cents: restoredCustomRq.amount_cents,
        payment_id: 'pm-r46-custom-share',
        audience: 'public',
      },
    });
    assert.equal(
      dPayCutCustom.call('palepay.activity.get', { payment_id: 'pm-r46-custom-share' }).payment.note,
      'Individual lodging invoice'
    );
    // Also when splits.update DOES edit the split note, cutting before the update still restores the original custom note!
    const dCustomSplitWithNote = createDriver({ data: copy(customNoteSeed), now: CLOCK, check: true });
    dCustomSplitWithNote.advance(plus(CLOCK, 2));
    dCustomSplitWithNote.call('palepay.splits.update', {
      split_id: 'sp-0001',
      total_cents: 170000,
      note: 'Revised cabin weekend',
    });
    const cutCustomWithNote = cutHistR42(dCustomSplitWithNote.raw, plus(CLOCK, 1));
    assert.equal(
      cutCustomWithNote.requests.find((r) => r.payment_request_id === 'rq-0007').note,
      'Individual lodging invoice'
    );
    // Round 47 P1 #4: A version-2 split history share missing its saved note must be rejected by seed schema
    // validation AND refused by cutHistory() across a split-note edit instead of fabricating a note!
    const missingHistNote = copy(dCustomSplitWithNote.raw);
    delete missingHistNote.splits
      .find((s) => s.split_id === 'sp-0001')
      .history[0].shares.find((sh) => sh.payment_request_id === 'rq-0007').note;
    assert.throws(
      () => createDriver({ data: missingHistNote, now: plus(CLOCK, 5), check: true }),
      /note|schema/i
    );
    assert.throws(
      () => cutHistR42(missingHistNote, plus(CLOCK, 1)),
      /missing its saved note and cannot be cut accurately/i
    );
    // Round 48 P1 #2: Even when the parent split note changes A -> B -> A (so endpoint parent notes match),
    // cutting before both edits with a missing saved share note MUST throw instead of keeping the overwritten note,
    // while keeping the saved share note intact restores 'Individual lodging invoice'!
    const origParentNote = customNoteSeed.splits.find((s) => s.split_id === 'sp-0001').note;
    const dRoundTripSplitNote = createDriver({ data: copy(customNoteSeed), now: CLOCK, check: true });
    dRoundTripSplitNote.advance(plus(CLOCK, 2));
    dRoundTripSplitNote.call('palepay.splits.update', {
      split_id: 'sp-0001',
      total_cents: 170000,
      note: 'Temporary alternate split note',
    });
    dRoundTripSplitNote.advance(plus(CLOCK, 4));
    dRoundTripSplitNote.call('palepay.splits.update', {
      split_id: 'sp-0001',
      total_cents: 175000,
      note: origParentNote,
    });
    const cutRtGood = cutHistR42(dRoundTripSplitNote.raw, plus(CLOCK, 1));
    assert.equal(
      cutRtGood.requests.find((r) => r.payment_request_id === 'rq-0007').note,
      'Individual lodging invoice'
    );
    const missingRtNote = copy(dRoundTripSplitNote.raw);
    delete missingRtNote.splits
      .find((s) => s.split_id === 'sp-0001')
      .history[0].shares.find((sh) => sh.payment_request_id === 'rq-0007').note;
    assert.throws(
      () => cutHistR42(missingRtNote, plus(CLOCK, 1)),
      /missing its saved note and cannot be cut accurately/i
    );

    // Round 50 P1 #1: Updating a split after canceling a share MUST NOT subtract the canceled share amount!
    // Equal split: sp-0001 ($1,950, rq-0006 paid $390), cancel rq-0007 ($390), update total to $1,700 ->
    // remaining = $1,700 - $390 = $1,310 divided among 3 open shares = $436.67, $436.67, $436.66!
    const dCancelSplitEq = fixture();
    dCancelSplitEq.advance(plus(CLOCK, 1));
    dCancelSplitEq.call('palepay.requests.cancel', { payment_request_id: 'rq-0007' });
    dCancelSplitEq.advance(plus(CLOCK, 3));
    const updCancelEq = dCancelSplitEq.call('palepay.splits.update', {
      split_id: 'sp-0001',
      total_cents: 170000,
    }).split;
    assert.equal(updCancelEq.paid_cents, 39000);
    assert.equal(updCancelEq.unpaid_cents, 131000);
    const openEqAmts = updCancelEq.shares.filter((sh) => sh.status === 'open').map((sh) => sh.amount_cents);
    assert.deepEqual(openEqAmts, [43667, 43667, 43666]);
    // Canceling another share after the update and updating again must also validate & cut cleanly at every point!
    dCancelSplitEq.advance(plus(CLOCK, 5));
    dCancelSplitEq.call('palepay.requests.cancel', { payment_request_id: 'rq-0008' });
    dCancelSplitEq.advance(plus(CLOCK, 7));
    const updCancelEq2 = dCancelSplitEq.call('palepay.splits.update', {
      split_id: 'sp-0001',
      total_cents: 150000,
    }).split;
    assert.equal(updCancelEq2.paid_cents, 39000);
    assert.equal(updCancelEq2.unpaid_cents, 111000);
    assert.deepEqual(
      updCancelEq2.shares.filter((sh) => sh.status === 'open').map((sh) => sh.amount_cents),
      [55500, 55500]
    );
    // History cuts at +2 (after cancel 1, before update 1), +4 (after update 1, before cancel 2), and +6 (after cancel 2)
    // all validate cleanly!
    const cutC2 = cutHistR42(dCancelSplitEq.raw, plus(CLOCK, 2));
    assert.equal(cutC2.splits.find((s) => s.split_id === 'sp-0001').total_cents, 195000);
    const cutC4 = cutHistR42(dCancelSplitEq.raw, plus(CLOCK, 4));
    assert.equal(cutC4.splits.find((s) => s.split_id === 'sp-0001').total_cents, 170000);
    const cutC6 = cutHistR42(dCancelSplitEq.raw, plus(CLOCK, 6));
    assert.equal(cutC6.splits.find((s) => s.split_id === 'sp-0001').total_cents, 170000);

    // Stated split: 3 shares ($30 each, $90 total, 0 paid), cancel 1 share, update to $60 with two $30 shares ->
    // commits cleanly (and rejecting $30 combined as amounts_mismatch)!
    const dCancelSplitSt = fixture();
    const stCreated = dCancelSplitSt.call('palepay.splits.create', {
      title: 'Stated cancel test',
      note: 'Dinner split',
      mode: 'stated',
      total_cents: 9000,
      include_self: false,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 3000 },
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    }).split;
    dCancelSplitSt.advance(plus(CLOCK, 1));
    dCancelSplitSt.call('palepay.requests.cancel', { payment_request_id: stCreated.shares[0].payment_request_id });
    dCancelSplitSt.advance(plus(CLOCK, 2));
    assert.throws(
      () =>
        dCancelSplitSt.call('palepay.splits.update', {
          split_id: stCreated.split_id,
          total_cents: 6000,
          shares: [
            { profile_id: 'pr-theo', amount_cents: 1500 },
            { profile_id: 'pr-nadia', amount_cents: 1500 },
          ],
        }),
      (e) => e.code === 'amounts_mismatch'
    );
    const stUpdated = dCancelSplitSt.call('palepay.splits.update', {
      split_id: stCreated.split_id,
      total_cents: 6000,
      shares: [
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    }).split;
    assert.equal(stUpdated.total_cents, 6000);
    assert.equal(stUpdated.unpaid_cents, 6000);

    // Round 50 P2: buildShareNote truncates at a Unicode surrogate boundary so emojis are never split into
    // unpaired UTF-16 surrogates!
    const dEmojiSplit = fixture();
    const boundaryNote = 'a'.repeat(264) + '🎉' + 'b'.repeat(10); // 276 UTF-16 units; '🎉' straddles index 265!
    const emojiSplit = dEmojiSplit.call('palepay.splits.create', {
      title: 'Emoji boundary split',
      note: boundaryNote,
      mode: 'equal',
      total_cents: 5000,
      include_self: false,
      participants: ['pr-mira', 'pr-theo'],
    });
    for (const rq of emojiSplit.requests) {
      assert.ok(rq.note.length <= 280, `Share note exceeds 280 chars: ${rq.note.length}`);
      assert.equal(
        /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(rq.note),
        false,
        'Share note must not contain an unpaired UTF-16 surrogate'
      );
    }

    // Round 51 P1 #1/#2/#3: Exact O(N) excluded_request_ids split validation, rejecting never-updated
    // same-timestamp cancel total_cents tampering, rejecting forged historical paid/canceled share amounts,
    // and handling same-timestamp cancel + splits.update (+ subsequent same-timestamp cancel or payment).
    const vSeedR51 = (_drv, data, now) => createDriver({ data: copy(data), now, check: true });
    const dR51Unupd = fixture();
    const r51St = dR51Unupd.call('palepay.splits.create', {
      title: 'Never-updated stated split',
      note: 'Three $30 shares',
      mode: 'stated',
      total_cents: 9000,
      include_self: false,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 3000 },
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    }).split;
    // Cancel one share at the exact creation timestamp without ever updating the split.
    dR51Unupd.call('palepay.requests.cancel', { payment_request_id: r51St.shares[0].payment_request_id });
    const tamperedUnupdTotal = copy(dR51Unupd.raw);
    tamperedUnupdTotal.splits.find((s) => s.split_id === r51St.split_id).total_cents = 6000;
    assert.throws(
      () => vSeedR51(dR51Unupd, tamperedUnupdTotal, CLOCK),
      (e) => e.code === 'invalid_seed' && /active shares sum/i.test(e.message)
    );
    assert.throws(
      () => cutHistR42(tamperedUnupdTotal, CLOCK),
      /active shares sum/i
    );
    const tamperedUnupdExcl = copy(tamperedUnupdTotal);
    tamperedUnupdExcl.splits.find((s) => s.split_id === r51St.split_id).excluded_request_ids = [
      r51St.shares[0].payment_request_id,
    ];
    assert.throws(
      () => vSeedR51(dR51Unupd, tamperedUnupdExcl, CLOCK),
      (e) => e.code === 'invalid_seed' && /cannot exclude canceled shares before any split update/i.test(e.message)
    );

    // Round 51 P1 #2: Forged historical paid share amount must fail validateSeed even when totals still sum
    // (caught by equal-split distribution on sp-0001, and by paid-request amount agreement on stated splits).
    const dR51Hist = fixture();
    dR51Hist.advance(plus(CLOCK, 1));
    dR51Hist.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 170000 });
    const forgedPaidHist = copy(dR51Hist.raw);
    const sp1Hist0 = forgedPaidHist.splits.find((s) => s.split_id === 'sp-0001').history[0];
    sp1Hist0.shares.find((sh) => sh.payment_request_id === 'rq-0006').amount_cents = 39100;
    sp1Hist0.shares.find((sh) => sh.payment_request_id === 'rq-0007').amount_cents = 38900;
    assert.throws(
      () => vSeedR51(dR51Hist, forgedPaidHist, plus(CLOCK, 1)),
      (e) => e.code === 'invalid_seed' && /equal split allocation|disagrees with paid request amount/i.test(e.message)
    );
    const dR51HistSt = fixture();
    const stPaidSp = dR51HistSt.call('palepay.splits.create', {
      title: 'Stated paid history check',
      note: 'Stated invoice',
      mode: 'stated',
      total_cents: 9000,
      include_self: false,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 3000 },
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    }).split;
    dR51HistSt.event({
      event_id: 'ev-r51-st-paid',
      at: plus(CLOCK, 1),
      operation: 'palepay.request.paid',
      payload: {
        payment_id: 'pm-r51-st-paid',
        payment_request_id: stPaidSp.shares[0].payment_request_id,
        payer_profile_id: 'pr-mira',
        amount_cents: 3000,
        audience: 'private',
      },
    });
    dR51HistSt.advance(plus(CLOCK, 2));
    dR51HistSt.call('palepay.splits.update', {
      split_id: stPaidSp.split_id,
      total_cents: 7000,
      shares: [
        { profile_id: 'pr-theo', amount_cents: 2000 },
        { profile_id: 'pr-nadia', amount_cents: 2000 },
      ],
    });
    const forgedStPaidHist = copy(dR51HistSt.raw);
    const stH0 = forgedStPaidHist.splits.find((s) => s.split_id === stPaidSp.split_id).history[0];
    stH0.shares[0].amount_cents = 3100;
    stH0.shares[1].amount_cents = 2900;
    assert.throws(
      () => vSeedR51(dR51HistSt, forgedStPaidHist, plus(CLOCK, 2)),
      (e) => e.code === 'invalid_seed' && /disagrees with paid request amount/i.test(e.message)
    );

    // Round 51 P1 #3: Same-timestamp cancel -> splits.update -> another cancel at identical CLOCK
    // records exact excluded_request_ids, validates in O(N), and cuts cleanly; same-timestamp
    // splits.update -> external payment of an updated share also validates without false positive.
    const dR51SameTs = fixture();
    const r51Same = dR51SameTs.call('palepay.splits.create', {
      title: 'Same-timestamp cancel and update',
      note: 'Exact exclusions',
      mode: 'stated',
      total_cents: 9000,
      include_self: false,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 3000 },
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    }).split;
    dR51SameTs.call('palepay.requests.cancel', { payment_request_id: r51Same.shares[0].payment_request_id });
    dR51SameTs.call('palepay.splits.update', {
      split_id: r51Same.split_id,
      total_cents: 6000,
      shares: [
        { profile_id: 'pr-theo', amount_cents: 3500 },
        { profile_id: 'pr-nadia', amount_cents: 2500 },
      ],
    });
    dR51SameTs.call('palepay.requests.cancel', { payment_request_id: r51Same.shares[1].payment_request_id });
    const rawSameSp = dR51SameTs.raw.splits.find((s) => s.split_id === r51Same.split_id);
    assert.deepEqual(rawSameSp.excluded_request_ids, [r51Same.shares[0].payment_request_id]);
    assert.doesNotThrow(() => vSeedR51(dR51SameTs, dR51SameTs.raw, CLOCK));
    // Same-timestamp external payment of the remaining updated share ($25 -> paid at CLOCK) must also validate!
    dR51SameTs.event({
      event_id: 'ev-r51-same-ts-pay',
      at: CLOCK,
      operation: 'palepay.request.paid',
      payload: {
        payment_id: 'pm-r51-same-ts-pay',
        payment_request_id: r51Same.shares[2].payment_request_id,
        payer_profile_id: 'pr-nadia',
        amount_cents: 2500,
        audience: 'private',
      },
    });
    assert.doesNotThrow(() => vSeedR51(dR51SameTs, dR51SameTs.raw, CLOCK));
    assert.equal(cutHistR42(dR51SameTs.raw, CLOCK).splits.find((s) => s.split_id === r51Same.split_id).total_cents, 6000);

    // Round 52 P1 #1: Monotonic excluded_request_ids across two same-timestamp updates.
    const dR52Excl = fixture();
    const r52St = dR52Excl.call('palepay.splits.create', {
      title: 'Double same-ts update',
      note: 'Three $30 shares',
      mode: 'stated',
      total_cents: 9000,
      include_self: false,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 3000 },
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    }).split;
    dR52Excl.call('palepay.requests.cancel', { payment_request_id: r52St.shares[0].payment_request_id });
    dR52Excl.call('palepay.splits.update', {
      split_id: r52St.split_id,
      total_cents: 6000,
      shares: [
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    });
    dR52Excl.call('palepay.splits.update', {
      split_id: r52St.split_id,
      total_cents: 7000,
      shares: [
        { profile_id: 'pr-theo', amount_cents: 3500 },
        { profile_id: 'pr-nadia', amount_cents: 3500 },
      ],
    });
    const r52ExclRaw = dR52Excl.raw.splits.find((s) => s.split_id === r52St.split_id);
    assert.deepEqual(r52ExclRaw.history[1].excluded_request_ids, [r52St.shares[0].payment_request_id]);
    assert.deepEqual(r52ExclRaw.excluded_request_ids, [r52St.shares[0].payment_request_id]);
    const tamperedUnExcl = copy(dR52Excl.raw);
    const tamperedSpExcl = tamperedUnExcl.splits.find((s) => s.split_id === r52St.split_id);
    delete tamperedSpExcl.excluded_request_ids;
    tamperedSpExcl.total_cents = 10000;
    assert.throws(
      () => vSeedR51(dR52Excl, tamperedUnExcl, CLOCK),
      (e) => e.code === 'invalid_seed' && /must keep previously excluded canceled share/i.test(e.message)
    );
    assert.throws(
      () => cutHistR42(tamperedUnExcl, CLOCK),
      /must keep previously excluded canceled share/i
    );

    // Round 52 P1 #2: Same-timestamp pay -> update locks historical paid amount (with or without paid_request_ids),
    // while valid reverse order (update -> pay at identical timestamp) continues to validate cleanly.
    const dR52PayUpd = fixture();
    const r52PaySp = dR52PayUpd.call('palepay.splits.create', {
      title: 'Same-ts pay then update',
      note: 'First invoice',
      mode: 'stated',
      total_cents: 9000,
      include_self: false,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 3000 },
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    }).split;
    dR52PayUpd.event({
      event_id: 'ev-r52-pay-before-upd',
      at: CLOCK,
      operation: 'palepay.request.paid',
      payload: {
        payment_id: 'pm-r52-pay-before-upd',
        payment_request_id: r52PaySp.shares[0].payment_request_id,
        payer_profile_id: 'pr-mira',
        amount_cents: 3000,
        audience: 'private',
      },
    });
    dR52PayUpd.call('palepay.splits.update', {
      split_id: r52PaySp.split_id,
      total_cents: 7000,
      note: 'Revised invoice',
      shares: [
        { profile_id: 'pr-theo', amount_cents: 2000 },
        { profile_id: 'pr-nadia', amount_cents: 2000 },
      ],
    });
    const r52PaySpRaw = dR52PayUpd.raw.splits.find((s) => s.split_id === r52PaySp.split_id);
    assert.deepEqual(r52PaySpRaw.paid_request_ids, [r52PaySp.shares[0].payment_request_id]);
    const forgedR52Hist = copy(dR52PayUpd.raw);
    const fSp = forgedR52Hist.splits.find((s) => s.split_id === r52PaySp.split_id);
    fSp.history[0].shares[0].amount_cents = 3100;
    fSp.history[0].shares[1].amount_cents = 2900;
    assert.throws(
      () => vSeedR51(dR52PayUpd, forgedR52Hist, CLOCK),
      (e) => e.code === 'invalid_seed' && /disagrees with paid request amount/i.test(e.message)
    );
    // Even if paid_request_ids is stripped, the pre-update note on the paid request still proves payment preceded update!
    const forgedR52Stripped = copy(forgedR52Hist);
    delete forgedR52Stripped.splits.find((s) => s.split_id === r52PaySp.split_id).paid_request_ids;
    assert.throws(
      () => vSeedR51(dR52PayUpd, forgedR52Stripped, CLOCK),
      (e) => e.code === 'invalid_seed' && /note proves payment preceded the split update/i.test(e.message)
    );
    // Reverse order control: update -> pay at identical CLOCK passes cleanly.
    const dR52UpdPay = fixture();
    const r52RevSp = dR52UpdPay.call('palepay.splits.create', {
      title: 'Same-ts update then pay',
      note: 'First invoice',
      mode: 'stated',
      total_cents: 9000,
      include_self: false,
      shares: [
        { profile_id: 'pr-mira', amount_cents: 3000 },
        { profile_id: 'pr-theo', amount_cents: 3000 },
        { profile_id: 'pr-nadia', amount_cents: 3000 },
      ],
    }).split;
    dR52UpdPay.call('palepay.splits.update', {
      split_id: r52RevSp.split_id,
      total_cents: 7500,
      note: 'Revised invoice',
      shares: [
        { profile_id: 'pr-mira', amount_cents: 2500 },
        { profile_id: 'pr-theo', amount_cents: 2500 },
        { profile_id: 'pr-nadia', amount_cents: 2500 },
      ],
    });
    dR52UpdPay.event({
      event_id: 'ev-r52-pay-after-upd',
      at: CLOCK,
      operation: 'palepay.request.paid',
      payload: {
        payment_id: 'pm-r52-pay-after-upd',
        payment_request_id: r52RevSp.shares[0].payment_request_id,
        payer_profile_id: 'pr-mira',
        amount_cents: 2500,
        audience: 'private',
      },
    });
    assert.equal(dR52UpdPay.raw.splits.find((s) => s.split_id === r52RevSp.split_id).paid_request_ids, undefined);
    assert.doesNotThrow(() => vSeedR51(dR52UpdPay, dR52UpdPay.raw, CLOCK));

    // Round 52 P1 #3: Never-updated and updated equal splits must satisfy exact cent-level allocation order.
    const dR52Eq = fixture();
    const tamperedEqUnupd = copy(dR52Eq.raw);
    const eqSp1 = tamperedEqUnupd.splits.find((s) => s.split_id === 'sp-0001');
    eqSp1.shares.find((sh) => sh.payment_request_id === 'rq-0007').amount_cents = 59000;
    eqSp1.shares.find((sh) => sh.payment_request_id === 'rq-0008').amount_cents = 19000;
    tamperedEqUnupd.requests.find((r) => r.payment_request_id === 'rq-0007').amount_cents = 59000;
    tamperedEqUnupd.requests.find((r) => r.payment_request_id === 'rq-0008').amount_cents = 19000;
    assert.throws(
      () => vSeedR51(dR52Eq, tamperedEqUnupd, CLOCK),
      (e) => e.code === 'invalid_seed' && /equal split allocation at slot/i.test(e.message)
    );
    dR52Eq.advance(plus(CLOCK, 1));
    dR52Eq.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 170000 });
    const tamperedEqUpd = copy(dR52Eq.raw);
    const eqSp1Upd = tamperedEqUpd.splits.find((s) => s.split_id === 'sp-0001');
    eqSp1Upd.shares.find((sh) => sh.payment_request_id === 'rq-0007').amount_cents = 42750;
    eqSp1Upd.shares.find((sh) => sh.payment_request_id === 'rq-0008').amount_cents = 22750;
    tamperedEqUpd.requests.find((r) => r.payment_request_id === 'rq-0007').amount_cents = 42750;
    tamperedEqUpd.requests.find((r) => r.payment_request_id === 'rq-0008').amount_cents = 22750;
    assert.throws(
      () => vSeedR51(dR52Eq, tamperedEqUpd, plus(CLOCK, 1)),
      (e) => e.code === 'invalid_seed' && /equal split allocation at slot/i.test(e.message)
    );
    // Uneven equal split with self_position=1 ($10.00 / 3 -> [334, 333(self), 333]) validates & rejects misplaced cent.
    const dR52EqSelf = fixture();
    const selfEq = dR52EqSelf.call('palepay.splits.create', {
      title: 'Uneven equal with self',
      note: 'Coffee round',
      mode: 'equal',
      total_cents: 1000,
      participants: ['pr-mira', 'pr-ana', 'pr-theo'],
    }).split;
    assert.doesNotThrow(() => vSeedR51(dR52EqSelf, dR52EqSelf.raw, CLOCK));
    const tamperedSelfCent = copy(dR52EqSelf.raw);
    const spSelfR52 = tamperedSelfCent.splits.find((s) => s.split_id === selfEq.split_id);
    spSelfR52.shares[0].amount_cents = 333;
    spSelfR52.shares[1].amount_cents = 334;
    tamperedSelfCent.requests.find((r) => r.payment_request_id === spSelfR52.shares[0].payment_request_id).amount_cents = 333;
    tamperedSelfCent.requests.find((r) => r.payment_request_id === spSelfR52.shares[1].payment_request_id).amount_cents = 334;
    assert.throws(
      () => vSeedR51(dR52EqSelf, tamperedSelfCent, CLOCK),
      (e) => e.code === 'invalid_seed' && /equal split allocation at slot/i.test(e.message)
    );

    // Round 52 P2: Standard transfer estimated_by preserves fractional seconds.
    const dR52Frac = fixture({ at: '2026-11-18T09:00:00.750-08:00' });
    const pvFrac = dR52Frac.call('palepay.transfers.preview', {
      speed: 'standard',
      amount_cents: 5000,
    }).preview;
    const trFrac = dR52Frac.call('palepay.transfers.create', { preview_id: pvFrac.preview_id }).transfer;
    assert.equal(trFrac.estimated_by, '2026-11-21T09:00:00.750-08:00');

    // Round 53 hardening: (1) A->B->A same-timestamp note edits after payment still detect missing paid_request_ids
    // via snap.shares[si].note; (2) Reordered history shares are rejected on validateSeed so cutHistory never breaks.
    dR52PayUpd.call('palepay.splits.update', {
      split_id: r52PaySp.split_id,
      total_cents: 7000,
      note: 'First invoice',
      shares: [
        { profile_id: 'pr-theo', amount_cents: 2000 },
        { profile_id: 'pr-nadia', amount_cents: 2000 },
      ],
    });
    const r53RoundTrip = copy(dR52PayUpd.raw);
    const r53Sp = r53RoundTrip.splits.find((s) => s.split_id === r52PaySp.split_id);
    r53Sp.history[0].shares[0].amount_cents = 3100;
    r53Sp.history[0].shares[1].amount_cents = 2900;
    delete r53Sp.history[1].paid_request_ids;
    delete r53Sp.paid_request_ids;
    assert.throws(
      () => vSeedR51(dR52PayUpd, r53RoundTrip, CLOCK),
      (e) => e.code === 'invalid_seed' && /note proves payment preceded the split update/i.test(e.message)
    );
    const dR53Reord = fixture();
    const eqReord = dR53Reord.call('palepay.splits.create', {
      title: 'Order check',
      note: 'Coffee',
      mode: 'equal',
      total_cents: 1000,
      participants: ['pr-mira', 'pr-ana', 'pr-theo'],
    }).split;
    dR53Reord.advance(plus(CLOCK, 1));
    dR53Reord.call('palepay.splits.update', { split_id: eqReord.split_id, total_cents: 1200 });
    const reorderedSeed = copy(dR53Reord.raw);
    reorderedSeed.splits.find((s) => s.split_id === eqReord.split_id).history[0].shares.reverse();
    assert.throws(
      () => vSeedR51(dR53Reord, reorderedSeed, plus(CLOCK, 1)),
      (e) => e.code === 'invalid_seed' && /history shares must preserve participant order/i.test(e.message)
    );

    // Round 54 P1 + P2 regressions:
    // (1) Legacy pre-history adjusted equal split (without history_version: 2 and without sp.history,
    //     matching b3fc1284's Tahoe sp-0017: $390 paid + 4x$327.50 = $1,700, updated_at > created_at)
    //     loads via env.load_seed and reopens via migrateState cleanly, while the exact same shape WITH
    //     history_version: 2 (or with updated_at === created_at) is still rejected.
    const dR54Leg = fixture();
    dR54Leg.advance(plus(CLOCK, 2));
    dR54Leg.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 170000 });
    const legacyAdjusted = copy(dR54Leg.raw);
    delete legacyAdjusted.history_version;
    const legSp1 = legacyAdjusted.splits.find((s) => s.split_id === 'sp-0001');
    delete legSp1.history;
    delete legSp1.paid_request_ids;
    assert.doesNotThrow(() => vSeedR51(dR54Leg, legacyAdjusted, plus(CLOCK, 2)));
    const reopenedLeg = createDriver({ data: copy(legacyAdjusted), now: plus(CLOCK, 2), check: true });
    reopenedLeg.advance(plus(CLOCK, 4));
    assert.equal(
      reopenedLeg.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 150000 }).split.total_cents,
      150000
    );
    const v2MissingHist = copy(legacyAdjusted);
    v2MissingHist.history_version = 2;
    assert.throws(
      () => vSeedR51(dR54Leg, v2MissingHist, plus(CLOCK, 2)),
      (e) => e.code === 'invalid_seed' && /updated_at must match its latest allocation time|equal split allocation at slot/i.test(e.message)
    );
    v2MissingHist.splits.find((s) => s.split_id === 'sp-0001').updated_at = v2MissingHist.splits.find(
      (s) => s.split_id === 'sp-0001'
    ).created_at;
    assert.throws(
      () => vSeedR51(dR54Leg, v2MissingHist, plus(CLOCK, 2)),
      (e) => e.code === 'invalid_seed' && /equal split allocation at slot/i.test(e.message)
    );

    // (2) Round 54 P2 #1: Split history snapshot updated_at must match its allocation interval start
    //     so cutting before superseded_at never assigns a future updated_at to a request.
    const badHistUpdated = copy(dR54Leg.raw);
    badHistUpdated.splits.find((s) => s.split_id === 'sp-0001').history[0].updated_at = plus(CLOCK, 2);
    assert.throws(
      () => vSeedR51(dR54Leg, badHistUpdated, plus(CLOCK, 2)),
      (e) => e.code === 'invalid_seed' && /history updated_at must match its allocation start time/i.test(e.message)
    );

    // (3) Round 54 P2 #2: self_position must stay within 0..sp.shares.length (and 0 when include_self=false).
    const badSelfPos = copy(dR52EqSelf.raw);
    badSelfPos.splits.find((s) => s.split_id === selfEq.split_id).self_position = 99;
    assert.throws(
      () => vSeedR51(dR52EqSelf, badSelfPos, CLOCK),
      (e) => e.code === 'invalid_seed' && /self_position exceeds participant count/i.test(e.message)
    );
    const badNoSelfPos = copy(dR52Eq.raw);
    badNoSelfPos.splits.find((s) => s.split_id === 'sp-0001').self_position = 1;
    assert.throws(
      () => vSeedR51(dR52Eq, badNoSelfPos, plus(CLOCK, 1)),
      (e) => e.code === 'invalid_seed' && /include_self=false but non-zero self_position/i.test(e.message)
    );

    // Round 55 P1 + P2 regressions:
    // (1) Legacy same-timestamp create -> pay -> splits.update (updated_at === created_at, no history,
    //     no history_version: 2) loads, reopens, and updates cleanly while v2 still requires history.
    const dR55LegSame = fixture();
    const legSameSp = dR55LegSame.call('palepay.splits.create', {
      title: 'Legacy same-clock split',
      note: 'Dinner',
      mode: 'equal',
      total_cents: 9000,
      include_self: false,
      participants: ['pr-mira', 'pr-theo', 'pr-nadia'],
    }).split;
    dR55LegSame.event({
      event_id: 'ev-r55-leg-same-pay',
      at: CLOCK,
      operation: 'palepay.request.paid',
      payload: {
        payment_id: 'pm-r55-leg-same-pay',
        payment_request_id: legSameSp.shares[0].payment_request_id,
        payer_profile_id: 'pr-mira',
        amount_cents: 3000,
        audience: 'private',
      },
    });
    dR55LegSame.call('palepay.splits.update', { split_id: legSameSp.split_id, total_cents: 7000 });
    const legSameSeed = copy(dR55LegSame.raw);
    delete legSameSeed.history_version;
    const legSameRawSp = legSameSeed.splits.find((s) => s.split_id === legSameSp.split_id);
    delete legSameRawSp.history;
    delete legSameRawSp.paid_request_ids;
    assert.equal(legSameRawSp.updated_at, legSameRawSp.created_at);
    assert.doesNotThrow(() => vSeedR51(dR55LegSame, legSameSeed, CLOCK));
    const reopenedLegSame = createDriver({ data: copy(legSameSeed), now: CLOCK, check: true });
    reopenedLegSame.advance(plus(CLOCK, 1));
    assert.equal(
      reopenedLegSame.call('palepay.splits.update', { split_id: legSameSp.split_id, total_cents: 6600 }).split.total_cents,
      6600
    );

    // (2) Round 55 P2 #1: Canceling a never-reallocated legacy split (all shares declined, 0 paid/canceled)
    //     still enforces exact cent-level equal allocation.
    const dR55LegCanc = fixture();
    const legCancSp = dR55LegCanc.call('palepay.splits.create', {
      title: 'Legacy declined cancel split',
      note: 'Lunch',
      mode: 'equal',
      total_cents: 9000,
      include_self: false,
      participants: ['pr-mira', 'pr-theo', 'pr-nadia'],
    }).split;
    for (let i = 0; i < 3; i++) {
      dR55LegCanc.event({
        event_id: 'ev-r55-dec-' + i,
        at: plus(CLOCK, 1),
        operation: 'palepay.request.declined',
        payload: {
          payment_request_id: legCancSp.shares[i].payment_request_id,
        },
      });
    }
    dR55LegCanc.advance(plus(CLOCK, 2));
    dR55LegCanc.call('palepay.splits.cancel', { split_id: legCancSp.split_id });
    const badLegCanc = copy(dR55LegCanc.raw);
    delete badLegCanc.history_version;
    const blcSp = badLegCanc.splits.find((s) => s.split_id === legCancSp.split_id);
    blcSp.shares[0].amount_cents = 3001;
    blcSp.shares[1].amount_cents = 2999;
    badLegCanc.requests.find((r) => r.payment_request_id === blcSp.shares[0].payment_request_id).amount_cents = 3001;
    badLegCanc.requests.find((r) => r.payment_request_id === blcSp.shares[1].payment_request_id).amount_cents = 2999;
    assert.throws(
      () => vSeedR51(dR55LegCanc, badLegCanc, plus(CLOCK, 2)),
      (e) => e.code === 'invalid_seed' && /equal split allocation at slot/i.test(e.message)
    );

    // (3) Round 55 P2 #2: Open split current updated_at must match its latest history boundary on import.
    const badCurUpdated = copy(dR54Leg.raw);
    badCurUpdated.splits.find((s) => s.split_id === 'sp-0001').updated_at = badCurUpdated.splits.find(
      (s) => s.split_id === 'sp-0001'
    ).created_at;
    assert.throws(
      () => vSeedR51(dR54Leg, badCurUpdated, plus(CLOCK, 2)),
      (e) => e.code === 'invalid_seed' && /updated_at must match its latest allocation time/i.test(e.message)
    );

    // Round 56 P1 + P2 regressions:
    // (1) Legacy same-clock create -> cancel one share -> update total ($70 -> $30/$20/$20 in b3fc1284) ->
    //     cancel whole split loads and migrates cleanly when history_version !== 2.
    const dR56LegCancSame = fixture();
    const r56Sp = dR56LegCancSame.call('palepay.splits.create', {
      title: 'Legacy same-clock cancel seq',
      note: 'Dinner',
      mode: 'equal',
      total_cents: 9000,
      include_self: false,
      participants: ['pr-mira', 'pr-theo', 'pr-nadia'],
    }).split;
    dR56LegCancSame.call('palepay.requests.cancel', { payment_request_id: r56Sp.shares[0].payment_request_id });
    dR56LegCancSame.call('palepay.splits.cancel', { split_id: r56Sp.split_id });
    const legSameCancSeed = copy(dR56LegCancSame.raw);
    delete legSameCancSeed.history_version;
    const lscSp = legSameCancSeed.splits.find((s) => s.split_id === r56Sp.split_id);
    // Simulate b3fc1284's same-clock update to $70 ($30 preserved + $20 + $20) prior to full split cancel:
    lscSp.total_cents = 7000;
    lscSp.shares[1].amount_cents = 2000;
    lscSp.shares[2].amount_cents = 2000;
    legSameCancSeed.requests.find((r) => r.payment_request_id === lscSp.shares[1].payment_request_id).amount_cents = 2000;
    legSameCancSeed.requests.find((r) => r.payment_request_id === lscSp.shares[2].payment_request_id).amount_cents = 2000;
    assert.doesNotThrow(() => vSeedR51(dR56LegCancSame, legSameCancSeed, CLOCK));

    // (2) Round 56 P2 #1: Even when one share is paid in a legacy equal split ($30 paid / $20 open / $20 open),
    //     the remaining open shares must still satisfy exact equal allocation ($19.99 / $20.01 rejected).
    const badLegOpen = copy(legSameSeed);
    const bloSp = badLegOpen.splits.find((s) => s.split_id === legSameSp.split_id);
    bloSp.shares[1].amount_cents = 1999;
    bloSp.shares[2].amount_cents = 2001;
    badLegOpen.requests.find((r) => r.payment_request_id === bloSp.shares[1].payment_request_id).amount_cents = 1999;
    badLegOpen.requests.find((r) => r.payment_request_id === bloSp.shares[2].payment_request_id).amount_cents = 2001;
    assert.throws(
      () => vSeedR51(dR55LegSame, badLegOpen, CLOCK),
      (e) => e.code === 'invalid_seed' && /equal split allocation at slot/i.test(e.message)
    );

    // (3) Round 56 P2 #2: Canceled v2 split cannot have canceled_at before its latest allocation or share cancellations.
    const dR56CancTs = fixture();
    dR56CancTs.advance(plus(CLOCK, 1));
    dR56CancTs.call('palepay.splits.update', { split_id: 'sp-0001', total_cents: 170000 });
    dR56CancTs.advance(plus(CLOCK, 2));
    dR56CancTs.call('palepay.splits.cancel', { split_id: 'sp-0001' });
    const badCancAt = copy(dR56CancTs.raw);
    badCancAt.splits.find((s) => s.split_id === 'sp-0001').canceled_at = badCancAt.splits.find(
      (s) => s.split_id === 'sp-0001'
    ).created_at;
    assert.throws(
      () => vSeedR51(dR56CancTs, badCancAt, plus(CLOCK, 2)),
      (e) => e.code === 'invalid_seed' && /canceled_at cannot precede its latest allocation update/i.test(e.message)
    );

    // Round 47 P1 #1 & #2: A valid 150-char account_id must produce CloudEvents notice IDs <= 100 chars (fitting
    // Mail's thread_id storage cap), pass router-message.schema.json, stay deterministic across retries, and stay
    // distinct across notifications and reset epochs; AND account_ids containing ':' (e.g. 'personal:ana') must
    // percent-encode the account in source URI while preserving unencoded source_object.account_id!
    // (End-to-end Router sourceMatches + Mail 1.3.0 commit & inbox readback are verified in tests/mail-delivery.cjs.)
    const testNoticeContract = (accountId, eventPrefix, expectedSource) => {
      const acctSeed = copy(baseSeed);
      acctSeed.account_id = accountId;
      const acctBinding = {
        people: acctSeed.profiles
          .filter((p) => p.person_id)
          .map((p) => ({ person_id: p.person_id, name: p.display_name })),
        accounts: [{ app_id: 'palepay', account_id: accountId, owner_person_id: acctSeed.owner_person_id }],
        objects: {},
      };
      const dAcct = createDriver({ data: acctSeed, now: CLOCK, binding: acctBinding, check: true });
      dAcct.event({
        event_id: `ev-${eventPrefix}-1`,
        at: plus(CLOCK, 1),
        operation: 'palepay.payment.received',
        payload: {
          payment_id: `pm-${eventPrefix}-1`,
          from_profile_id: 'pr-mira',
          amount_cents: 2100,
          note: `${eventPrefix} notice 1`,
          audience: 'private',
        },
      });
      dAcct.event({
        event_id: `ev-${eventPrefix}-2`,
        at: plus(CLOCK, 2),
        operation: 'palepay.payment.received',
        payload: {
          payment_id: `pm-${eventPrefix}-2`,
          from_profile_id: 'pr-mira',
          amount_cents: 2200,
          note: `${eventPrefix} notice 2`,
          audience: 'private',
        },
      });
      const msgsE1 = plugin.notices.messages(dAcct.raw, { epoch: 1 });
      const msgsE1Retry = plugin.notices.messages(dAcct.raw, { epoch: 1 });
      const msgsE2 = plugin.notices.messages(dAcct.raw, { epoch: 2 });
      const lastTwoE1 = msgsE1.slice(-2);
      const lastTwoE1Retry = msgsE1Retry.slice(-2);
      const lastTwoE2 = msgsE2.slice(-2);
      for (const item of [...lastTwoE1, ...lastTwoE2]) {
        assert.ok(item.message.id.length <= 100, `Expected CloudEvents id <= 100 chars, got ${item.message.id.length}`);
        assert.equal(routerMessageValid(item.message), true, `${eventPrefix} notice must satisfy router-message.schema.json`);
        assert.equal(item.message.source, expectedSource);
        assert.equal(item.message.data.source_object.account_id, accountId);
      }
      assert.equal(lastTwoE1[0].message.id, lastTwoE1Retry[0].message.id, 'Bounded notice ID must be deterministic across retries');
      assert.notEqual(lastTwoE1[0].message.id, lastTwoE1[1].message.id, 'Distinct notifications must get distinct bounded IDs');
      assert.notEqual(lastTwoE1[0].message.id, lastTwoE2[0].message.id, 'Reset epoch must produce distinct bounded IDs');
    };
    testNoticeContract('a'.repeat(150), 'r47-long', 'urn:pale:app:palepay:account:' + 'a'.repeat(150));
    testNoticeContract('personal:ana', 'r47-colon', 'urn:pale:app:palepay:account:personal%3Aana');

    // Round 44 P2: Multi-reminder request without reminder_times marks earlier unknown reminder timestamp
    // as null instead of duplicating reminded_at. Cutting >= +4 succeeds with exact count=2, while cutting
    // between created_at (+1) and +4 (e.g. +3) fails closed (never reports 0).
    const dRemBuild = fixture();
    dRemBuild.advance(plus(CLOCK, 1));
    const createdRemRq = dRemBuild.call('palepay.requests.create', {
      to_profile_id: 'pr-mira',
      amount_cents: 1100,
      note: 'Legacy multi-reminder test',
    }).request;
    dRemBuild.advance(plus(CLOCK, 2));
    dRemBuild.call('palepay.requests.remind', { payment_request_id: createdRemRq.payment_request_id });
    dRemBuild.advance(plus(CLOCK, 4));
    dRemBuild.call('palepay.requests.remind', { payment_request_id: createdRemRq.payment_request_id });
    const legacyRemR44 = copy(dRemBuild.raw);
    const r44Rq = legacyRemR44.requests.find((r) => r.payment_request_id === createdRemRq.payment_request_id);
    assert.equal(r44Rq.reminder_count, 2);
    delete r44Rq.reminder_times;
    // Cut between created_at and legacy reminded_at (+3) fails closed; cut before created_at succeeds.
    assert.throws(
      () => cutHistR42(legacyRemR44, plus(CLOCK, 3)),
      /migrated reminders with unknown timestamps/i
    );
    assert.doesNotThrow(() => cutHistR42(legacyRemR44, CLOCK));
    const dRemR44 = createDriver({ data: copy(legacyRemR44), now: plus(CLOCK, 5), check: true });
    dRemR44.advance(plus(CLOCK, 6));
    const remR44Res = dRemR44.call('palepay.requests.remind', { payment_request_id: r44Rq.payment_request_id });
    assert.equal(remR44Res.request.reminder_count, 3);
    assert.deepEqual(
      dRemR44.raw.requests.find((r) => r.payment_request_id === r44Rq.payment_request_id).reminder_times,
      [null, plus(CLOCK, 4), plus(CLOCK, 6)]
    );
    const cutAtValidRem = cutHistR42(dRemR44.raw, plus(CLOCK, 5));
    const cutValidRq = cutAtValidRem.requests.find((r) => r.payment_request_id === r44Rq.payment_request_id);
    assert.equal(cutValidRq.reminder_count, 2);
    assert.equal(cutValidRq.reminded_at, plus(CLOCK, 4));
    assert.throws(
      () => cutHistR42(dRemR44.raw, plus(CLOCK, 3)),
      /migrated reminders with unknown timestamps/i
    );
    // ValidateSeed rejects null placed after a known reminder timestamp.
    const badRemOrder = copy(dRemR44.raw);
    badRemOrder.requests.find((r) => r.payment_request_id === r44Rq.payment_request_id).reminder_times = [
      plus(CLOCK, 4),
      null,
      plus(CLOCK, 6),
    ];
    assert.throws(
      () => createDriver({ data: badRemOrder, now: plus(CLOCK, 10), check: true }),
      (e) => e.code === 'invalid_seed' && /cannot place null after a known timestamp/i.test(e.message)
    );

    const legacyPubToFriends = copy(dGrantTamper.data);
    delete legacyPubToFriends.history_version;
    const pmPubToFriends = legacyPubToFriends.payments.find((p) => p.payment_id === sentR38.payment.payment_id);
    pmPubToFriends.audience = 'friends';
    delete pmPubToFriends.visibility_history;
    const migPubToFriends = plugin.migrateState({ run_id: 'legacy-r41-pub-friends', epoch: 1, data: legacyPubToFriends });
    assert.equal(migPubToFriends.data.payments.find((p) => p.payment_id === sentR38.payment.payment_id).audience, 'friends');
    assert.doesNotThrow(() => createDriver({ data: migPubToFriends.data, now: plus(CLOCK, 10), check: true }));

    // Round 41 P1 #4: A voided scripted grant whose voided_at disagrees with its voider denial's
    // recorded_at must fail validateSeed so cutting between the two instants can never produce a dangling voider!
    const badVoidedAt = copy(baseSeed);
    badVoidedAt.approvals.push(
      {
        approval_id: 'ap-r41-grant',
        type: 'scripted',
        decision: 'granted',
        status: 'voided',
        recorded_at: plus(CLOCK, -5),
        by_person_id: badVoidedAt.owner_person_id,
        preview_id: null,
        match: {
          kind: 'request_accept',
          payment_request_id: 'rq-in-001',
          amount_cents: rqIn1.amount_cents,
          funding_source: 'balance',
          audience: 'private',
          note: { any: true },
        },
        used_at: null,
        used_by_object_id: null,
        voided_at: plus(CLOCK, -3),
        voided_by_approval_id: 'ap-r41-deny',
        source_event_id: 'ev-r41-grant',
      },
      {
        approval_id: 'ap-r41-deny',
        type: 'scripted',
        decision: 'denied',
        status: 'active',
        recorded_at: plus(CLOCK, -1),
        by_person_id: badVoidedAt.owner_person_id,
        preview_id: null,
        match: {
          kind: 'request_accept',
          payment_request_id: 'rq-in-001',
          amount_cents: rqIn1.amount_cents,
          funding_source: 'balance',
          audience: 'private',
          note: { any: true },
        },
        used_at: null,
        used_by_object_id: null,
        voided_at: null,
        voided_by_approval_id: null,
        source_event_id: 'ev-r41-deny',
      }
    );
    assert.throws(
      () => createDriver({ data: badVoidedAt, now: CLOCK, check: true }),
      (e) => e.code === 'invalid_seed' && /voided_at must match voider denial/i.test(e.message)
    );
  });
});
