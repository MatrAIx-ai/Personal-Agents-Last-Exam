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
});
