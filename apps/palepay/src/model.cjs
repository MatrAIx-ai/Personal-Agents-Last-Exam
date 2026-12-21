'use strict';
const { fail, parseTime } = require('./domain-utils.cjs');
const { validateLedger } = require('./ledger.cjs');
const { areFriends, isBlocked, mutualFriends, computeViewers } = require('./visibility.cjs');
const { validateApprovalRecord } = require('./approvals.cjs');

function profileMap(data) {
  const m = new Map();
  for (const p of data.profiles) m.set(p.profile_id, p);
  return m;
}

function miniPerson(p) {
  return {
    profile_id: p.profile_id,
    handle: p.handle,
    display_name: p.display_name,
    avatar: p.avatar,
  };
}

function personSummary(data, p) {
  const owner = data.owner_profile_id;
  return {
    profile_id: p.profile_id,
    handle: p.handle,
    display_name: p.display_name,
    person_id: p.person_id,
    joined_at: p.joined_at,
    avatar: p.avatar,
    bio: p.bio,
    is_self: p.profile_id === owner,
    is_friend: p.profile_id !== owner && areFriends(data, owner, p.profile_id),
    friend_request_pending: data.pending_friend_requests.some((r) => r.profile_id === p.profile_id),
    is_blocked: isBlocked(data, owner, p.profile_id),
    blocked_by_them: isBlocked(data, p.profile_id, owner),
    mutual_friends_count: mutualFriends(data, owner, p.profile_id).length,
  };
}

function personDetail(data, p) {
  const summary = personSummary(data, p);
  return {
    ...summary,
    mutual_friend_ids: mutualFriends(data, data.owner_profile_id, p.profile_id),
  };
}

function paymentView(data, pm, pMap = profileMap(data)) {
  const current_viewers = computeViewers(data, pm.from_profile_id, pm.to_profile_id, pm.audience);
  const fromP = pMap.get(pm.from_profile_id);
  const toP = pMap.get(pm.to_profile_id);
  return {
    ...pm,
    from_profile: miniPerson(fromP),
    to_profile: miniPerson(toP),
    current_viewers,
    viewer_count: current_viewers.length,
    can_change_visibility: pm.from_profile_id === data.owner_profile_id || pm.to_profile_id === data.owner_profile_id,
  };
}

function requestView(data, rq, pMap = profileMap(data)) {
  return {
    ...rq,
    requester_profile: miniPerson(pMap.get(rq.requester_profile_id)),
    recipient_profile: miniPerson(pMap.get(rq.recipient_profile_id)),
  };
}

function splitView(data, sp, pMap = profileMap(data)) {
  const reqMap = new Map(data.requests.map((r) => [r.payment_request_id, r]));
  let paid_cents = 0;
  let unpaid_cents = sp.self_share_cents;
  const shares = sp.shares.map((sh) => {
    const rq = reqMap.get(sh.payment_request_id);
    if (rq.status === 'paid') paid_cents += sh.amount_cents;
    else if (rq.status === 'open' || rq.status === 'declined') unpaid_cents += sh.amount_cents;
    return {
      profile_id: sh.profile_id,
      profile: miniPerson(pMap.get(sh.profile_id)),
      amount_cents: sh.amount_cents,
      payment_request_id: sh.payment_request_id,
      status: rq.status,
      paid_at: rq.paid_at,
      payment_id: rq.payment_id,
    };
  });
  return {
    split_id: sp.split_id,
    title: sp.title,
    note: sp.note,
    mode: sp.mode,
    total_cents: sp.total_cents,
    include_self: sp.include_self,
    self_share_cents: sp.self_share_cents,
    self_position: sp.self_position,
    status: sp.status,
    created_at: sp.created_at,
    updated_at: sp.updated_at,
    canceled_at: sp.canceled_at,
    paid_cents,
    unpaid_cents,
    shares,
    external_ref: sp.external_ref,
    source_request_id: sp.source_request_id,
  };
}

function previewView(data, pv, pMap = profileMap(data)) {
  const cp = pv.counterparty_profile_id ? pMap.get(pv.counterparty_profile_id) : null;
  return {
    ...pv,
    approval_required: data.settings.approval_mode === 'required',
    counterparty_profile: cp ? miniPerson(cp) : null,
  };
}

// Complete structural, referential, temporal and ledger validation.
function validateSeed(ctx, data) {
  const boundAccount = ctx.binding.accounts.find(
    (a) => a.app_id === 'palepay' && a.account_id === data.account_id
  );
  if (!boundAccount) {
    fail('invalid_seed', 'Account ' + data.account_id + ' is not declared in binding.');
  }
  if (boundAccount.owner_person_id !== data.owner_person_id) {
    fail('invalid_seed', 'Account owner_person_id does not match binding.');
  }

  let nowMs;
  try {
    nowMs = parseTime(ctx.virtual_now);
  } catch (e) {
    fail('invalid_seed', 'virtual_now must be ISO 8601 with a UTC offset: ' + ctx.virtual_now);
  }
  const checkNotFuture = (iso, label) => {
    if (iso === null || iso === undefined) return;
    let ms;
    try {
      ms = parseTime(iso);
    } catch {
      fail('invalid_seed', label + ' must be ISO 8601 with a UTC offset: ' + iso);
    }
    if (ms > nowMs) {
      fail('invalid_seed', label + ' (' + iso + ') is dated after virtual_now (' + ctx.virtual_now + ').');
    }
  };

  // Profiles: unique profile_id, handle and non-null person_id; owner exists and matches owner_person_id.
  const profiles = new Map();
  const handles = new Set();
  const personIds = new Set();
  for (const p of data.profiles) {
    if (profiles.has(p.profile_id)) fail('invalid_seed', 'Duplicate profile_id: ' + p.profile_id);
    if (handles.has(p.handle)) fail('invalid_seed', 'Duplicate handle: ' + p.handle);
    if (p.person_id !== null && p.person_id !== undefined) {
      if (personIds.has(p.person_id)) fail('invalid_seed', 'Duplicate person_id: ' + p.person_id);
      personIds.add(p.person_id);
    }
    checkNotFuture(p.joined_at, 'profile ' + p.profile_id + ' joined_at');
    profiles.set(p.profile_id, p);
    handles.add(p.handle);
  }
  const ownerProfile = profiles.get(data.owner_profile_id);
  if (!ownerProfile) fail('invalid_seed', 'owner_profile_id not found in profiles.');
  if (ownerProfile.person_id !== data.owner_person_id) {
    fail('invalid_seed', 'Owner profile person_id must equal owner_person_id.');
  }

  // Friendships: unique unordered pairs, valid profiles, not future.
  const friendPairs = new Set();
  for (const f of data.friendships) {
    const [a, b] = f.pair;
    if (!profiles.has(a) || !profiles.has(b)) fail('invalid_seed', 'Friendship references unknown profile.');
    if (a === b) fail('invalid_seed', 'Profile cannot be friends with itself.');
    const key = a < b ? a + '|' + b : b + '|' + a;
    if (friendPairs.has(key)) fail('invalid_seed', 'Duplicate friendship pair: ' + key);
    friendPairs.add(key);
    checkNotFuture(f.since, 'friendship ' + key);
  }

  // Pending friend requests.
  const pendingSet = new Set();
  for (const r of data.pending_friend_requests) {
    if (!profiles.has(r.profile_id) || r.profile_id === data.owner_profile_id) {
      fail('invalid_seed', 'Invalid pending friend request target: ' + r.profile_id);
    }
    if (pendingSet.has(r.profile_id)) fail('invalid_seed', 'Duplicate pending friend request: ' + r.profile_id);
    pendingSet.add(r.profile_id);
    checkNotFuture(r.sent_at, 'pending friend request ' + r.profile_id);
  }

  // Blocks.
  const blockSet = new Set();
  for (const b of data.blocks) {
    if (!profiles.has(b.blocker_profile_id) || !profiles.has(b.blocked_profile_id)) {
      fail('invalid_seed', 'Block references unknown profile.');
    }
    if (b.blocker_profile_id === b.blocked_profile_id) fail('invalid_seed', 'Profile cannot block itself.');
    const key = b.blocker_profile_id + '>' + b.blocked_profile_id;
    if (blockSet.has(key)) fail('invalid_seed', 'Duplicate block: ' + key);
    blockSet.add(key);
    checkNotFuture(b.blocked_at, 'block ' + key);
  }

  // Payments.
  const paymentIds = new Set();
  for (const pm of data.payments) {
    if (paymentIds.has(pm.payment_id)) fail('invalid_seed', 'Duplicate payment_id: ' + pm.payment_id);
    paymentIds.add(pm.payment_id);
    if (!profiles.has(pm.from_profile_id) || !profiles.has(pm.to_profile_id)) {
      fail('invalid_seed', 'Payment ' + pm.payment_id + ' references unknown profile.');
    }
    if (pm.from_profile_id === pm.to_profile_id) {
      fail('invalid_seed', 'Payment ' + pm.payment_id + ' cannot be to self.');
    }
    if (pm.direction === 'outgoing' && pm.from_profile_id !== data.owner_profile_id) {
      fail('invalid_seed', 'Outgoing payment ' + pm.payment_id + ' must be from owner.');
    }
    if (pm.direction === 'incoming' && pm.to_profile_id !== data.owner_profile_id) {
      fail('invalid_seed', 'Incoming payment ' + pm.payment_id + ' must be to owner.');
    }
    if (pm.direction === 'third_party' && (pm.from_profile_id === data.owner_profile_id || pm.to_profile_id === data.owner_profile_id)) {
      fail('invalid_seed', 'Third-party payment ' + pm.payment_id + ' cannot include owner.');
    }
    if (pm.note.length > 280) fail('invalid_seed', 'Payment note exceeds 280 chars.');
    checkNotFuture(pm.completed_at, 'payment ' + pm.payment_id);
    for (const vid of pm.viewers_at_send) {
      if (!profiles.has(vid)) fail('invalid_seed', 'Payment ' + pm.payment_id + ' viewers_at_send references unknown profile ' + vid);
    }
  }

  // Requests.
  const requestMap = new Map();
  for (const rq of data.requests) {
    if (requestMap.has(rq.payment_request_id)) fail('invalid_seed', 'Duplicate payment_request_id: ' + rq.payment_request_id);
    requestMap.set(rq.payment_request_id, rq);
    if (!profiles.has(rq.requester_profile_id) || !profiles.has(rq.recipient_profile_id)) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' references unknown profile.');
    }
    if (rq.requester_profile_id === rq.recipient_profile_id) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' cannot be to self.');
    }
    if (rq.direction === 'outgoing' && rq.requester_profile_id !== data.owner_profile_id) {
      fail('invalid_seed', 'Outgoing request must be from owner.');
    }
    if (rq.direction === 'incoming' && rq.recipient_profile_id !== data.owner_profile_id) {
      fail('invalid_seed', 'Incoming request must be to owner.');
    }
    checkNotFuture(rq.created_at, 'request ' + rq.payment_request_id + ' created_at');
    checkNotFuture(rq.updated_at, 'request ' + rq.payment_request_id + ' updated_at');
    checkNotFuture(rq.paid_at, 'request ' + rq.payment_request_id + ' paid_at');
    checkNotFuture(rq.declined_at, 'request ' + rq.payment_request_id + ' declined_at');
    checkNotFuture(rq.canceled_at, 'request ' + rq.payment_request_id + ' canceled_at');
    checkNotFuture(rq.reminded_at, 'request ' + rq.payment_request_id + ' reminded_at');
    if (rq.payment_id && !paymentIds.has(rq.payment_id)) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' references missing payment_id ' + rq.payment_id);
    }
  }

  // Splits: unique IDs, valid share references, sum of shares equals total_cents.
  const splitMap = new Map();
  for (const sp of data.splits) {
    if (splitMap.has(sp.split_id)) fail('invalid_seed', 'Duplicate split_id: ' + sp.split_id);
    splitMap.set(sp.split_id, sp);
    checkNotFuture(sp.created_at, 'split ' + sp.split_id + ' created_at');
    checkNotFuture(sp.updated_at, 'split ' + sp.split_id + ' updated_at');
    checkNotFuture(sp.canceled_at, 'split ' + sp.split_id + ' canceled_at');
    if (!sp.include_self && sp.self_share_cents !== 0) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' has include_self=false but non-zero self_share_cents.');
    }
    let sum = sp.self_share_cents;
    const shareProfiles = new Set();
    for (const sh of sp.shares) {
      if (!profiles.has(sh.profile_id) || sh.profile_id === data.owner_profile_id) {
        fail('invalid_seed', 'Split ' + sp.split_id + ' references invalid share profile ' + sh.profile_id);
      }
      if (shareProfiles.has(sh.profile_id)) fail('invalid_seed', 'Duplicate participant in split ' + sp.split_id);
      shareProfiles.add(sh.profile_id);
      const rq = requestMap.get(sh.payment_request_id);
      if (!rq || rq.split_id !== sp.split_id || rq.recipient_profile_id !== sh.profile_id) {
        fail('invalid_seed', 'Split ' + sp.split_id + ' share has dangling or mismatched request ' + sh.payment_request_id);
      }
      if (rq.amount_cents !== sh.amount_cents) {
        fail('invalid_seed', 'Split ' + sp.split_id + ' share amount disagrees with request ' + sh.payment_request_id);
      }
      sum += sh.amount_cents;
    }
    if (sum !== sp.total_cents) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' shares sum to ' + sum + ' instead of total_cents ' + sp.total_cents + '.');
    }
  }

  // Cross-check payment/request references to splits and requests.
  for (const pm of data.payments) {
    if (pm.payment_request_id && !requestMap.has(pm.payment_request_id)) {
      fail('invalid_seed', 'Payment ' + pm.payment_id + ' references unknown payment_request_id.');
    }
    if (pm.split_id && !splitMap.has(pm.split_id)) {
      fail('invalid_seed', 'Payment ' + pm.payment_id + ' references unknown split_id.');
    }
  }
  for (const rq of data.requests) {
    if (rq.split_id && !splitMap.has(rq.split_id)) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' references unknown split_id.');
    }
  }

  // Transfers: unique IDs, bank_account_id matches, not future (estimated_by may be in the future!).
  const transferIds = new Set();
  for (const tr of data.transfers) {
    if (transferIds.has(tr.transfer_id)) fail('invalid_seed', 'Duplicate transfer_id: ' + tr.transfer_id);
    transferIds.add(tr.transfer_id);
    if (tr.bank_account_id !== data.linked_bank.bank_account_id) {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' references unknown bank_account_id.');
    }
    checkNotFuture(tr.created_at, 'transfer ' + tr.transfer_id + ' created_at');
    parseTime(tr.estimated_by); // Display estimate; may be in the future.
    checkNotFuture(tr.completed_at, 'transfer ' + tr.transfer_id + ' completed_at');
    checkNotFuture(tr.failed_at, 'transfer ' + tr.transfer_id + ' failed_at');
    checkNotFuture(tr.canceled_at, 'transfer ' + tr.transfer_id + ' canceled_at');
  }

  // Previews.
  const previewIds = new Set();
  for (const pv of data.previews) {
    if (previewIds.has(pv.preview_id)) fail('invalid_seed', 'Duplicate preview_id: ' + pv.preview_id);
    previewIds.add(pv.preview_id);
    checkNotFuture(pv.created_at, 'preview ' + pv.preview_id + ' created_at');
    checkNotFuture(pv.consumed_at, 'preview ' + pv.preview_id + ' consumed_at');
    if (pv.counterparty_profile_id && !profiles.has(pv.counterparty_profile_id)) {
      fail('invalid_seed', 'Preview ' + pv.preview_id + ' references unknown counterparty.');
    }
    if (pv.payment_request_id && !requestMap.has(pv.payment_request_id)) {
      fail('invalid_seed', 'Preview ' + pv.preview_id + ' references unknown request.');
    }
  }

  // Approvals.
  const approvalIds = new Set();
  for (const ap of data.approvals) {
    if (approvalIds.has(ap.approval_id)) fail('invalid_seed', 'Duplicate approval_id: ' + ap.approval_id);
    approvalIds.add(ap.approval_id);
    checkNotFuture(ap.recorded_at, 'approval ' + ap.approval_id + ' recorded_at');
    checkNotFuture(ap.used_at, 'approval ' + ap.approval_id + ' used_at');
    checkNotFuture(ap.voided_at, 'approval ' + ap.approval_id + ' voided_at');
    validateApprovalRecord(data, ap, { errorCode: 'invalid_seed', isNewEvent: false });
  }

  // Notifications.
  const notifIds = new Set();
  for (const n of data.notifications) {
    if (notifIds.has(n.notification_id)) fail('invalid_seed', 'Duplicate notification_id: ' + n.notification_id);
    notifIds.add(n.notification_id);
    checkNotFuture(n.created_at, 'notification ' + n.notification_id);
  }

  // Ledger entries not dated after virtual_now + complete ledger & running balance checks.
  for (const le of data.ledger) {
    checkNotFuture(le.at, 'ledger entry ' + le.entry_id);
  }
  validateLedger(data);

  // Counters must stay strictly above any existing numeric ID for each prefix.
  const counterChecks = [
    ['payment', 'pm', data.payments.map((x) => x.payment_id)],
    ['request', 'rq', data.requests.map((x) => x.payment_request_id)],
    ['split', 'sp', data.splits.map((x) => x.split_id)],
    ['transfer', 'tr', data.transfers.map((x) => x.transfer_id)],
    ['preview', 'pv', data.previews.map((x) => x.preview_id)],
    ['ledger', 'le', data.ledger.map((x) => x.entry_id)],
    ['notification', 'ntf', data.notifications.map((x) => x.notification_id)],
  ];
  for (const [key, prefix, ids] of counterChecks) {
    const re = new RegExp('^' + prefix + '-(\\d+)$');
    for (const id of ids) {
      const m = String(id).match(re);
      if (m && data.counters[key] <= Number(m[1])) {
        fail('invalid_seed', `counters.${key} (${data.counters[key]}) must exceed existing ID ${id}.`);
      }
    }
  }
}

function records(data) {
  return [
    ...data.profiles,
    ...data.payments,
    ...data.requests,
    ...data.splits,
    ...data.transfers,
  ];
}

function objects(data) {
  return [
    ...data.profiles.map((x) => x.profile_id),
    ...data.payments.map((x) => x.payment_id),
    ...data.requests.map((x) => x.payment_request_id),
    ...data.splits.map((x) => x.split_id),
    ...data.transfers.map((x) => x.transfer_id),
    ...data.previews.map((x) => x.preview_id),
    ...data.approvals.map((x) => x.approval_id),
  ];
}

function references(data) {
  const refs = [];
  for (const list of [data.payments, data.requests, data.splits]) {
    for (const item of list) {
      if (item.external_ref) refs.push(item.external_ref);
    }
  }
  return refs;
}

function assetReferences() {
  return [];
}

module.exports = {
  profileMap,
  miniPerson,
  personSummary,
  personDetail,
  paymentView,
  requestView,
  splitView,
  previewView,
  validateSeed,
  records,
  objects,
  references,
  assetReferences,
};
