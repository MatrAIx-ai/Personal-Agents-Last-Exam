'use strict';
const { fail, parseTime, nextId } = require('./domain-utils.cjs');

const FEE_SCHEDULE = Object.freeze({
  currency: 'USD',
  standard_fee_cents: 0,
  standard_estimated_days: 3,
  instant_fee_bps: 150,
  instant_min_fee_cents: 25,
  instant_max_fee_cents: 1500,
  instant_min_amount_cents: 100,
});

const MAX_SAFE_CENTS = 100_000_000_000_000; // $1,000,000,000,000.00; keeps 15x fee math & sums exact.

function assertSafeCents(value, code = 'invalid_amount', label = 'Amount', { allowZero = false } = {}) {
  const min = allowZero ? 0 : 1;
  if (!Number.isSafeInteger(value) || value < min || value > MAX_SAFE_CENTS) {
    fail(code, `${label} must be an integer between ${min} and ${MAX_SAFE_CENTS} cents.`);
  }
}

function assertSafeDelta(value, code = 'invalid_amount', label = 'Ledger delta') {
  if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_SAFE_CENTS) {
    fail(code, `${label} exceeds safe integer cent bounds.`);
  }
}

function assertSafeSum(a, b, code = 'amount_overflow', label = 'Balance') {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) {
    fail(code, `${label} exceeds safe integer precision.`);
  }
  const sum = BigInt(a) + BigInt(b);
  if (sum < -BigInt(Number.MAX_SAFE_INTEGER) || sum > BigInt(Number.MAX_SAFE_INTEGER)) {
    fail(code, `${label} would overflow safe integer cent precision.`);
  }
  return Number(sum);
}

// 1.5% rounded half up to the cent, minimum $0.25, maximum $15.00.
function instantFeeCents(amountCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents < FEE_SCHEDULE.instant_min_amount_cents) {
    fail('amount_below_minimum', 'Instant transfers require at least $1.00 (100 cents).');
  }
  assertSafeCents(amountCents, 'invalid_amount', 'Transfer amount');
  const raw = Math.floor((amountCents * 15 + 500) / 1000);
  return Math.min(FEE_SCHEDULE.instant_max_fee_cents, Math.max(FEE_SCHEDULE.instant_min_fee_cents, raw));
}

function transferFeeCents(amountCents, speed) {
  if (speed === 'standard') return 0;
  if (speed === 'instant') return instantFeeCents(amountCents);
  fail('invalid_arguments', 'Unknown transfer speed: ' + speed);
}

// Balances are derived solely from ledger entries and are never stored separately.
function balances(data) {
  let balance_cents = 0;
  let bank_balance_cents = 0;
  for (const e of data.ledger) {
    if (e.account === 'balance') balance_cents = assertSafeSum(balance_cents, e.delta_cents, 'invalid_seed', 'PalePay balance');
    else if (e.account === 'bank') bank_balance_cents = assertSafeSum(bank_balance_cents, e.delta_cents, 'invalid_seed', 'Bank balance');
  }
  let pending_transfer_cents = 0;
  for (const tr of data.transfers) {
    if (tr.status === 'pending') {
      pending_transfer_cents = assertSafeSum(pending_transfer_cents, tr.amount_cents, 'invalid_seed', 'Pending transfers');
    }
  }
  return { balance_cents, bank_balance_cents, pending_transfer_cents };
}

function postEntry(data, { account, delta_cents, kind, at, object_type = null, object_id = null, source_request_id = null, source_event_id = null }) {
  const errCode = source_event_id ? 'invalid_event' : 'invalid_amount';
  assertSafeDelta(delta_cents, errCode, 'Ledger delta');
  const current = balances(data);
  const before = account === 'bank' ? current.bank_balance_cents : current.balance_cents;
  const after = assertSafeSum(before, delta_cents, errCode, `${account} balance`);
  if (after < 0) fail(errCode, `${account} balance cannot drop below zero.`);
  const existing = new Set(data.ledger.map((e) => e.entry_id));
  const entry = {
    entry_id: nextId(data, 'ledger', 'le', existing),
    account,
    delta_cents,
    kind,
    at,
    object_type,
    object_id,
    source_request_id,
    source_event_id,
  };
  data.ledger.push(entry);
  return entry;
}

// Fixture helper: computes the opening entry amounts needed so that after all
// historical entries, the balances at load time equal the desired targets.
function deriveOpeningAmounts(entries, targetBalanceCents, targetBankCents) {
  let nonOpeningBalance = 0;
  let nonOpeningBank = 0;
  for (const e of entries) {
    if (e.kind === 'opening') continue;
    if (e.account === 'balance') nonOpeningBalance += e.delta_cents;
    else if (e.account === 'bank') nonOpeningBank += e.delta_cents;
  }
  return {
    opening_balance_cents: targetBalanceCents - nonOpeningBalance,
    opening_bank_cents: targetBankCents - nonOpeningBank,
  };
}

// Full ledger consistency check invoked by validateSeed.
function validateLedger(data) {
  const openingBalance = data.ledger.filter((e) => e.kind === 'opening' && e.account === 'balance');
  const openingBank = data.ledger.filter((e) => e.kind === 'opening' && e.account === 'bank');
  if (openingBalance.length !== 1 || openingBank.length !== 1) {
    fail('invalid_seed', 'Ledger must contain exactly one opening entry for balance and one for bank.');
  }
  for (const op of [openingBalance[0], openingBank[0]]) {
    if (op.delta_cents < 0) fail('invalid_seed', 'Opening balance cannot be negative.');
    if (op.object_type !== null || op.object_id !== null) {
      fail('invalid_seed', 'Opening ledger entry must not reference an object.');
    }
  }
  const openingCutMs = Math.max(parseTime(openingBalance[0].at), parseTime(openingBank[0].at));

  const entriesByObject = new Map();
  const seenEntryIds = new Set();

  for (const e of data.ledger) {
    if (seenEntryIds.has(e.entry_id)) fail('invalid_seed', 'Duplicate ledger entry_id: ' + e.entry_id);
    seenEntryIds.add(e.entry_id);
    if (!Number.isSafeInteger(e.delta_cents) || Math.abs(e.delta_cents) > MAX_SAFE_CENTS) {
      fail('invalid_seed', 'Ledger delta_cents must be a safe integer within bounds.');
    }
    const t = parseTime(e.at);
    if (e.kind !== 'opening') {
      if (t <= openingCutMs) {
        fail('invalid_seed', 'Non-opening ledger entry ' + e.entry_id + ' is dated at or before opening entries.');
      }
      if (!e.object_type || !e.object_id) {
        fail('invalid_seed', 'Non-opening ledger entry ' + e.entry_id + ' must reference a payment or transfer.');
      }
      const key = e.object_type + ':' + e.object_id;
      if (!entriesByObject.has(key)) entriesByObject.set(key, []);
      entriesByObject.get(key).push(e);
    }
  }

  // Check every payment's ledger entries (third-party payments move no money for the owner).
  const expectedKeys = new Set();
  for (const pm of data.payments) {
    const pmMs = parseTime(pm.completed_at);
    if (pmMs <= openingCutMs) {
      fail('invalid_seed', 'Payment ' + pm.payment_id + ' is dated at or before opening entries.');
    }
    if (pm.direction === 'third_party') {
      if (entriesByObject.has('payment:' + pm.payment_id)) {
        fail('invalid_seed', 'Third-party payment ' + pm.payment_id + ' must not have ledger entries.');
      }
      continue;
    }
    const key = 'payment:' + pm.payment_id;
    expectedKeys.add(key);
    const list = entriesByObject.get(key) || [];
    if (list.length !== 1) {
      fail('invalid_seed', 'Payment ' + pm.payment_id + ' must have exactly one ledger entry (found ' + list.length + ').');
    }
    const e = list[0];
    if (pm.direction === 'outgoing') {
      if (pm.funding_source !== 'balance' && pm.funding_source !== 'bank') {
        fail('invalid_seed', 'Outgoing payment ' + pm.payment_id + ' must specify balance or bank funding_source.');
      }
      if (e.kind !== 'payment_out' || e.account !== pm.funding_source || e.delta_cents !== -pm.amount_cents || e.at !== pm.completed_at) {
        fail('invalid_seed', 'Outgoing payment ' + pm.payment_id + ' ledger entry mismatch.');
      }
    } else if (pm.direction === 'incoming') {
      if (e.kind !== 'payment_in' || e.account !== 'balance' || e.delta_cents !== pm.amount_cents || e.at !== pm.completed_at) {
        fail('invalid_seed', 'Incoming payment ' + pm.payment_id + ' ledger entry mismatch.');
      }
    }
  }

  // Check every transfer's ledger entries.
  for (const tr of data.transfers) {
    const createdMs = parseTime(tr.created_at);
    if (createdMs <= openingCutMs) {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' is dated at or before opening entries.');
    }
    const expectedFee = transferFeeCents(tr.amount_cents, tr.speed);
    if (tr.fee_cents !== expectedFee || tr.net_cents !== tr.amount_cents - expectedFee) {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' fee or net amount disagrees with fee rule.');
    }
    const key = 'transfer:' + tr.transfer_id;
    expectedKeys.add(key);
    const list = entriesByObject.get(key) || [];

    if (tr.speed === 'instant') {
      if (tr.status !== 'completed' || tr.completed_at !== tr.created_at) {
        fail('invalid_seed', 'Instant transfer ' + tr.transfer_id + ' must be completed at creation time.');
      }
      if (list.length !== 3) {
        fail('invalid_seed', 'Instant transfer ' + tr.transfer_id + ' must have 3 ledger entries.');
      }
      const outE = list.find((x) => x.kind === 'transfer_out' && x.account === 'balance');
      const feeE = list.find((x) => x.kind === 'transfer_fee' && x.account === 'balance');
      const inE = list.find((x) => x.kind === 'transfer_in' && x.account === 'bank');
      if (
        !outE || !feeE || !inE ||
        outE.delta_cents !== -tr.net_cents ||
        feeE.delta_cents !== -tr.fee_cents ||
        inE.delta_cents !== tr.net_cents ||
        outE.at !== tr.created_at || feeE.at !== tr.created_at || inE.at !== tr.created_at
      ) {
        fail('invalid_seed', 'Instant transfer ' + tr.transfer_id + ' ledger entries mismatch.');
      }
    } else {
      // Standard transfer
      const outE = list.find((x) => x.kind === 'transfer_out' && x.account === 'balance');
      if (!outE || outE.delta_cents !== -tr.amount_cents || outE.at !== tr.created_at) {
        fail('invalid_seed', 'Standard transfer ' + tr.transfer_id + ' missing valid transfer_out entry.');
      }
      if (tr.status === 'pending') {
        if (list.length !== 1) fail('invalid_seed', 'Pending standard transfer ' + tr.transfer_id + ' must have 1 ledger entry.');
      } else if (tr.status === 'completed') {
        const inE = list.find((x) => x.kind === 'transfer_in' && x.account === 'bank');
        if (list.length !== 2 || !inE || inE.delta_cents !== tr.amount_cents || inE.at !== tr.completed_at) {
          fail('invalid_seed', 'Completed standard transfer ' + tr.transfer_id + ' missing valid transfer_in entry.');
        }
      } else if (tr.status === 'failed' || tr.status === 'canceled') {
        const refAt = tr.status === 'failed' ? tr.failed_at : tr.canceled_at;
        const refE = list.find((x) => x.kind === 'transfer_refund' && x.account === 'balance');
        if (list.length !== 2 || !refE || refE.delta_cents !== tr.amount_cents || refE.at !== refAt) {
          fail('invalid_seed', 'Failed/canceled standard transfer ' + tr.transfer_id + ' missing valid transfer_refund entry.');
        }
      }
    }
  }

  // Ensure no orphan ledger entries exist.
  for (const key of entriesByObject.keys()) {
    if (!expectedKeys.has(key)) {
      fail('invalid_seed', 'Orphan ledger entries referencing missing object: ' + key);
    }
  }

  // Verify running balance never drops below zero on either account.
  for (const acct of ['balance', 'bank']) {
    const indexed = data.ledger
      .map((e, idx) => ({ e, idx, t: parseTime(e.at) }))
      .filter((x) => x.e.account === acct)
      .sort((a, b) => {
        if (a.e.kind === 'opening' && b.e.kind !== 'opening') return -1;
        if (b.e.kind === 'opening' && a.e.kind !== 'opening') return 1;
        return a.t - b.t || a.idx - b.idx;
      });
    let running = 0;
    for (const { e } of indexed) {
      running = assertSafeSum(running, e.delta_cents, 'invalid_seed', 'Running ' + acct + ' balance');
      if (running < 0) {
        fail('invalid_seed', 'Running ' + acct + ' balance drops below zero at ledger entry ' + e.entry_id + ' (' + running + ' cents).');
      }
    }
  }
  return openingCutMs;
}

module.exports = {
  FEE_SCHEDULE,
  MAX_SAFE_CENTS,
  assertSafeCents,
  assertSafeDelta,
  assertSafeSum,
  instantFeeCents,
  transferFeeCents,
  balances,
  postEntry,
  deriveOpeningAmounts,
  validateLedger,
};
