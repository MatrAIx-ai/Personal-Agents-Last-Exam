#!/usr/bin/env node
'use strict';
// Cuts a PalePay dataset at an earlier timestamp `cutIso`, restoring any record
// that changed after the cut (request paid/declined/canceled later, transfer
// settled later, split settled/canceled later, later friendships/blocks/profiles)
// so the output is the exact account state as it stood at `cutIso` and passes validateSeed.
const fs = require('node:fs');
const path = require('node:path');
const { createDriver, copy } = require('./driver.cjs');
const { parseTime } = require('../src/domain-utils.cjs');

function cutHistory(seed, cutIso) {
  const cutMs = parseTime(cutIso);
  const out = copy(seed);

  // Profiles, friendships, blocks, pending friend requests created at or before cut.
  out.profiles = out.profiles.filter((p) => parseTime(p.joined_at) <= cutMs);
  const keptProfiles = new Set(out.profiles.map((p) => p.profile_id));
  out.friendships = out.friendships.filter(
    (f) => parseTime(f.since) <= cutMs && keptProfiles.has(f.pair[0]) && keptProfiles.has(f.pair[1])
  );
  out.blocks = out.blocks.filter(
    (b) => parseTime(b.blocked_at) <= cutMs && keptProfiles.has(b.blocker_profile_id) && keptProfiles.has(b.blocked_profile_id)
  );
  out.pending_friend_requests = out.pending_friend_requests.filter(
    (r) => parseTime(r.sent_at) <= cutMs && keptProfiles.has(r.profile_id)
  );

  // Payments completed at or before cut.
  out.payments = out.payments.filter((pm) => parseTime(pm.completed_at) <= cutMs);
  const keptPayments = new Set(out.payments.map((pm) => pm.payment_id));

  // Requests created at or before cut; revert status transitions that occurred after cut.
  out.requests = out.requests
    .filter((rq) => parseTime(rq.created_at) <= cutMs)
    .map((rq) => {
      const r = copy(rq);
      if (r.reminded_at && parseTime(r.reminded_at) > cutMs) {
        r.reminded_at = null;
        r.reminder_count = 0;
      }
      if (r.status === 'paid' && r.paid_at && parseTime(r.paid_at) > cutMs) {
        r.status = 'open';
        r.paid_at = null;
        r.payment_id = null;
      } else if (r.status === 'declined' && r.declined_at && parseTime(r.declined_at) > cutMs) {
        r.status = 'open';
        r.declined_at = null;
      } else if (r.status === 'canceled' && r.canceled_at && parseTime(r.canceled_at) > cutMs) {
        r.status = 'open';
        r.canceled_at = null;
      }
      if (r.payment_id && !keptPayments.has(r.payment_id)) {
        r.status = 'open';
        r.paid_at = null;
        r.payment_id = null;
      }
      if (parseTime(r.updated_at) > cutMs) {
        r.updated_at = r.paid_at || r.declined_at || r.canceled_at || r.reminded_at || r.created_at;
      }
      return r;
    });
  const reqMap = new Map(out.requests.map((r) => [r.payment_request_id, r]));

  // Splits created at or before cut; revert settled/canceled status if after cut.
  out.splits = out.splits
    .filter((sp) => parseTime(sp.created_at) <= cutMs)
    .map((sp) => {
      const s = copy(sp);
      if (s.canceled_at && parseTime(s.canceled_at) > cutMs) {
        s.status = 'open';
        s.canceled_at = null;
      }
      const anyOpen = s.shares.some((sh) => {
        const rq = reqMap.get(sh.payment_request_id);
        return rq && (rq.status === 'open' || rq.status === 'declined');
      });
      if (s.status === 'settled' && anyOpen) s.status = 'open';
      // Ensure share amounts match kept request amounts (in case split was updated after cut).
      let sum = s.self_share_cents;
      for (const sh of s.shares) {
        const rq = reqMap.get(sh.payment_request_id);
        sh.amount_cents = rq.amount_cents;
        sum += sh.amount_cents;
      }
      s.total_cents = sum;
      if (parseTime(s.updated_at) > cutMs) s.updated_at = s.created_at;
      return s;
    });

  // Transfers created at or before cut; revert standard transfer settlement/failure/cancel after cut.
  out.transfers = out.transfers
    .filter((tr) => parseTime(tr.created_at) <= cutMs)
    .map((tr) => {
      const t = copy(tr);
      if (t.speed === 'standard') {
        if (t.completed_at && parseTime(t.completed_at) > cutMs) {
          t.status = 'pending';
          t.completed_at = null;
        }
        if (t.failed_at && parseTime(t.failed_at) > cutMs) {
          t.status = 'pending';
          t.failed_at = null;
          t.failure_reason = null;
        }
        if (t.canceled_at && parseTime(t.canceled_at) > cutMs) {
          t.status = 'pending';
          t.canceled_at = null;
        }
      }
      return t;
    });

  // Previews, approvals, notifications, ledger entries at or before cut.
  out.previews = out.previews
    .filter((pv) => parseTime(pv.created_at) <= cutMs)
    .map((pv) => {
      const p = copy(pv);
      if (p.consumed_at && parseTime(p.consumed_at) > cutMs) {
        p.status = 'open';
        p.consumed_at = null;
      }
      return p;
    });

  out.approvals = out.approvals
    .filter((ap) => parseTime(ap.recorded_at) <= cutMs)
    .map((ap) => {
      const a = copy(ap);
      if (a.used_at && parseTime(a.used_at) > cutMs) {
        a.status = 'active';
        a.used_at = null;
        a.used_by_object_id = null;
      }
      if (a.voided_at && parseTime(a.voided_at) > cutMs) {
        a.status = 'active';
        a.voided_at = null;
        a.voided_by_approval_id = null;
      }
      return a;
    });

  out.notifications = out.notifications.filter((n) => parseTime(n.created_at) <= cutMs);
  out.ledger = out.ledger.filter((le) => parseTime(le.at) <= cutMs);

  // Strip viewers_at_send references to profiles joined after cut.
  for (const pm of out.payments) {
    pm.viewers_at_send = pm.viewers_at_send.filter((id) => keptProfiles.has(id));
  }

  // Validate against cutIso!
  createDriver({ data: out, now: cutIso, check: true });
  return out;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const getArg = (flag, def) => {
    const i = args.indexOf(flag);
    return i !== -1 ? args[i + 1] : def;
  };
  const inputPath = path.resolve(getArg('--input', path.join(__dirname, '../data/seed.json')));
  const cutIso = getArg('--at', '2026-06-15T12:00:00-07:00');
  const outPath = getArg('--output', null);
  const seed = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const cut = cutHistory(seed, cutIso);
  if (outPath) {
    fs.writeFileSync(path.resolve(outPath), JSON.stringify(cut) + '\n');
  }
  console.log(
    `Cut history at ${cutIso}: ${cut.payments.length} payments, ${cut.requests.length} requests, ` +
    `${cut.splits.length} splits, ${cut.transfers.length} transfers, ${cut.ledger.length} ledger entries (validated).`
  );
}

module.exports = { cutHistory };
