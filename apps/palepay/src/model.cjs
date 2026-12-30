'use strict';
const { fail, parseTime, allocateEqual, buildShareNote } = require('./domain-utils.cjs');
const { validateLedger, assertSafeCents, assertSafeSum } = require('./ledger.cjs');
const { areFriends, isBlocked, mutualFriends, computeViewers } = require('./visibility.cjs');
const { validateApprovalRecord, scriptedMatchesPreview } = require('./approvals.cjs');

// One-shot gate set immediately before returning from live session transitions
// (handleTool, applyEvent, migrateState) so env.load_seed / env.validate_bundle /
// create cannot import stale open single-use previews into a new epoch.
let allowLiveOpenPreviewsRunId = null;

function allowOpenPreviewsOnce(runId) {
  allowLiveOpenPreviewsRunId = runId || '__default__';
}

function consumeOpenPreviewsGate(runId) {
  const key = runId || '__default__';
  if (allowLiveOpenPreviewsRunId === key) {
    allowLiveOpenPreviewsRunId = null;
    return true;
  }
  allowLiveOpenPreviewsRunId = null;
  return false;
}

function migrateData(data, opts = {}) {
  if (!data || !Array.isArray(data.previews)) return data;
  const epoch = Number.isInteger(opts.epoch) ? opts.epoch : null;
  if (epoch !== null) {
    // Strip any open preview that does not belong to the persisted state's own epoch,
    // along with any dangling live confirmation approvals referencing removed previews.
    const removedPreviewIds = new Set();
    data.previews = data.previews.filter((pv) => {
      if (pv.status !== 'open') return true;
      const m = String(pv.preview_id).match(/^pv-e(\d+)-/);
      const keep = Boolean(m && Number(m[1]) === epoch);
      if (!keep) removedPreviewIds.add(pv.preview_id);
      return keep;
    });
    if (removedPreviewIds.size > 0 && Array.isArray(data.approvals)) {
      data.approvals = data.approvals.filter(
        (ap) => !(ap.type === 'confirmation' && removedPreviewIds.has(ap.preview_id))
      );
    }
  }
  // Upgrade legacy persisted runs (history_version !== 2) where activity.visibility.set changed
  // a payment's audience before visibility_history existed so live reopening passes validateSeed
  // without masking corrupt Private previews or touching valid history_version=2 runs.
  if (data.history_version !== 2 && Array.isArray(data.payments)) {
    const pvById = new Map((data.previews || []).map((pv) => [pv.preview_id, pv]));
    for (const pm of data.payments) {
      if (!pm) continue;
      const existingHist = Array.isArray(pm.visibility_history) ? pm.visibility_history : [];
      if (existingHist.some((h) => h && h.superseded_at === null)) continue;
      let earliestAud = pm.audience;
      if (existingHist.length > 0) {
        let earliestMs = Infinity;
        for (const h of existingHist) {
          const hMs = parseTime(h.superseded_at);
          if (hMs < earliestMs) {
            earliestMs = hMs;
            earliestAud = h.audience;
          }
        }
      }
      const prependUnknown = (aud) => {
        pm.visibility_history = [{ audience: aud, superseded_at: null }, ...existingHist];
      };
      const linkedPv = pm.preview_id ? pvById.get(pm.preview_id) : null;
      if (linkedPv && linkedPv.audience && linkedPv.audience !== earliestAud) {
        // Never mask a corrupt Private preview whose send-time viewer set contradicts Private.
        if (linkedPv.audience === 'private' && (!Array.isArray(pm.viewers_at_send) || pm.viewers_at_send.length !== 2)) {
          continue;
        }
        prependUnknown(linkedPv.audience);
      } else if (!linkedPv && earliestAud === 'private' && Array.isArray(pm.viewers_at_send) && pm.viewers_at_send.length > 2) {
        // Legacy incoming payment sent as Friends/Public and later narrowed to Private without visibility_history.
        prependUnknown(null);
      }
    }
  }
  // Upgrade legacy multi-reminder requests without reminder_times so earlier unknown reminder timestamps
  // are marked null (allowing exact cuts >= legacy reminded_at while failing closed before reminded_at).
  if (Array.isArray(data.requests)) {
    for (const rq of data.requests) {
      if (!rq || Array.isArray(rq.reminder_times)) continue;
      if (Number.isInteger(rq.reminder_count) && rq.reminder_count > 0 && rq.reminded_at) {
        rq.reminder_times =
          rq.reminder_count === 1
            ? [rq.reminded_at]
            : [...Array(rq.reminder_count - 1).fill(null), rq.reminded_at];
      }
    }
  }
  return data;
}

function migrateState(state) {
  if (!state || !state.data) return state;
  migrateData(state.data, { epoch: state.epoch });
  allowOpenPreviewsOnce(state.run_id);
  return state;
}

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
  const { visibility_history: _visHist, consumed_approval_ids: _consumedAp, ...rest } = pm;
  const current_viewers = computeViewers(data, pm.from_profile_id, pm.to_profile_id, pm.audience);
  const fromP = pMap.get(pm.from_profile_id);
  const toP = pMap.get(pm.to_profile_id);
  return {
    ...rest,
    from_profile: miniPerson(fromP),
    to_profile: miniPerson(toP),
    current_viewers,
    viewer_count: current_viewers.length,
    can_change_visibility: pm.from_profile_id === data.owner_profile_id || pm.to_profile_id === data.owner_profile_id,
  };
}

function transferView(tr) {
  const { consumed_approval_ids: _consumedAp, ...rest } = tr;
  return rest;
}

function requestView(data, rq, pMap = profileMap(data)) {
  const { reminder_times: _reminderTimes, ...rest } = rq;
  return {
    ...rest,
    requester_profile: miniPerson(pMap.get(rq.requester_profile_id)),
    recipient_profile: miniPerson(pMap.get(rq.recipient_profile_id)),
  };
}

function splitView(data, sp, pMap = profileMap(data)) {
  const reqMap = new Map(data.requests.map((r) => [r.payment_request_id, r]));
  let paid_cents = 0;
  let unpaid_cents = sp.status === 'canceled' ? 0 : sp.self_share_cents;
  const shares = sp.shares.map((sh) => {
    const rq = reqMap.get(sh.payment_request_id);
    if (rq.status === 'paid') paid_cents += sh.amount_cents;
    else if (sp.status !== 'canceled' && (rq.status === 'open' || rq.status === 'declined')) unpaid_cents += sh.amount_cents;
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
  const { stale_at: _staleAt, ...rest } = pv;
  const cp = pv.counterparty_profile_id ? pMap.get(pv.counterparty_profile_id) : null;
  return {
    ...rest,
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
    if (Array.isArray(p.profile_history)) {
      for (const ph of p.profile_history) {
        checkNotFuture(ph.superseded_at, 'profile ' + p.profile_id + ' profile_history superseded_at');
        if (typeof ph.display_name !== 'string' || ph.display_name.trim().length < 1) {
          fail('invalid_seed', 'Profile ' + p.profile_id + ' profile_history has blank display_name.');
        }
        if (typeof ph.handle !== 'string' || ph.handle.trim().length < 1) {
          fail('invalid_seed', 'Profile ' + p.profile_id + ' profile_history has blank handle.');
        }
      }
    }
    profiles.set(p.profile_id, p);
    handles.add(p.handle);
  }
  const ownerProfile = profiles.get(data.owner_profile_id);
  if (!ownerProfile) fail('invalid_seed', 'owner_profile_id not found in profiles.');
  if (ownerProfile.person_id !== data.owner_person_id) {
    fail('invalid_seed', 'Owner profile person_id must equal owner_person_id.');
  }
  const checkJoinedBy = (profileId, atMs, contextLabel) => {
    const p = profiles.get(profileId);
    if (p && parseTime(p.joined_at) > atMs) {
      fail('invalid_seed', `${contextLabel} precedes profile ${profileId} joined_at.`);
    }
  };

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
    const fSinceMs = parseTime(f.since);
    checkJoinedBy(a, fSinceMs, 'Friendship ' + key + ' since');
    checkJoinedBy(b, fSinceMs, 'Friendship ' + key + ' since');
    if (f.requested_at) {
      checkNotFuture(f.requested_at, 'friendship ' + key + ' requested_at');
      const fReqMs = parseTime(f.requested_at);
      if (fReqMs > fSinceMs) {
        fail('invalid_seed', 'Friendship ' + key + ' requested_at cannot be after since.');
      }
      checkJoinedBy(a, fReqMs, 'Friendship ' + key + ' requested_at');
      checkJoinedBy(b, fReqMs, 'Friendship ' + key + ' requested_at');
    }
  }
  if (Array.isArray(data.friendships_history)) {
    for (const fh of data.friendships_history) {
      const [a, b] = fh.pair;
      if (!profiles.has(a) || !profiles.has(b) || a === b) {
        fail('invalid_seed', 'friendships_history references invalid profile pair.');
      }
      checkNotFuture(fh.since, 'friendships_history since');
      checkNotFuture(fh.removed_at, 'friendships_history removed_at');
      const fhSinceMs = parseTime(fh.since);
      if (fhSinceMs > parseTime(fh.removed_at)) {
        fail('invalid_seed', 'friendships_history since cannot be after removed_at.');
      }
      checkJoinedBy(a, fhSinceMs, 'friendships_history since');
      checkJoinedBy(b, fhSinceMs, 'friendships_history since');
      if (fh.requested_at) {
        checkNotFuture(fh.requested_at, 'friendships_history requested_at');
        const fhReqMs = parseTime(fh.requested_at);
        if (fhReqMs > fhSinceMs) {
          fail('invalid_seed', 'friendships_history requested_at cannot be after since.');
        }
        checkJoinedBy(a, fhReqMs, 'friendships_history requested_at');
        checkJoinedBy(b, fhReqMs, 'friendships_history requested_at');
      }
    }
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
    const rSentMs = parseTime(r.sent_at);
    checkJoinedBy(r.profile_id, rSentMs, 'Pending friend request ' + r.profile_id + ' sent_at');
    checkJoinedBy(data.owner_profile_id, rSentMs, 'Pending friend request ' + r.profile_id + ' sent_at');
  }
  if (Array.isArray(data.pending_friend_requests_history)) {
    for (const ph of data.pending_friend_requests_history) {
      if (!profiles.has(ph.profile_id) || ph.profile_id === data.owner_profile_id) {
        fail('invalid_seed', 'pending_friend_requests_history references invalid profile: ' + ph.profile_id);
      }
      checkNotFuture(ph.sent_at, 'pending_friend_requests_history sent_at');
      checkNotFuture(ph.removed_at, 'pending_friend_requests_history removed_at');
      const phSentMs = parseTime(ph.sent_at);
      if (phSentMs > parseTime(ph.removed_at)) {
        fail('invalid_seed', 'pending_friend_requests_history sent_at cannot be after removed_at.');
      }
      checkJoinedBy(ph.profile_id, phSentMs, 'pending_friend_requests_history sent_at');
      checkJoinedBy(data.owner_profile_id, phSentMs, 'pending_friend_requests_history sent_at');
    }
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
    const bAtMs = parseTime(b.blocked_at);
    checkJoinedBy(b.blocker_profile_id, bAtMs, 'Block ' + key + ' blocked_at');
    checkJoinedBy(b.blocked_profile_id, bAtMs, 'Block ' + key + ' blocked_at');
  }
  if (Array.isArray(data.blocks_history)) {
    for (const bh of data.blocks_history) {
      if (!profiles.has(bh.blocker_profile_id) || !profiles.has(bh.blocked_profile_id) || bh.blocker_profile_id === bh.blocked_profile_id) {
        fail('invalid_seed', 'blocks_history references invalid profile pair.');
      }
      checkNotFuture(bh.blocked_at, 'blocks_history blocked_at');
      checkNotFuture(bh.unblocked_at, 'blocks_history unblocked_at');
      const bhAtMs = parseTime(bh.blocked_at);
      if (bhAtMs > parseTime(bh.unblocked_at)) {
        fail('invalid_seed', 'blocks_history blocked_at cannot be after unblocked_at.');
      }
      checkJoinedBy(bh.blocker_profile_id, bhAtMs, 'blocks_history blocked_at');
      checkJoinedBy(bh.blocked_profile_id, bhAtMs, 'blocks_history blocked_at');
    }
  }
  if (Array.isArray(data.settings_history)) {
    for (const sh of data.settings_history) {
      checkNotFuture(sh.superseded_at, 'settings_history superseded_at');
      if (!['public', 'friends', 'private'].includes(sh.default_audience)) {
        fail('invalid_seed', 'settings_history has invalid default_audience.');
      }
      if (typeof sh.email_notices !== 'boolean') {
        fail('invalid_seed', 'settings_history email_notices must be boolean.');
      }
    }
  }
  if (Array.isArray(data.counter_bumps)) {
    for (const cb of data.counter_bumps) {
      checkNotFuture(cb.at, 'counter_bumps at');
      if (!['payment', 'request', 'split', 'transfer', 'preview', 'ledger', 'notification'].includes(cb.key)) {
        fail('invalid_seed', 'counter_bumps has invalid key: ' + cb.key);
      }
      if (!Number.isInteger(cb.prev_value) || cb.prev_value < 1) {
        fail('invalid_seed', 'counter_bumps prev_value must be a positive integer.');
      }
    }
  }

  // Payments.
  const paymentMap = new Map();
  const paymentSendAudience = new Map();
  const previewByIdRaw = new Map(data.previews.map((pv) => [pv.preview_id, pv]));
  for (const pm of data.payments) {
    if (paymentMap.has(pm.payment_id)) fail('invalid_seed', 'Duplicate payment_id: ' + pm.payment_id);
    paymentMap.set(pm.payment_id, pm);
    assertSafeCents(pm.amount_cents, 'invalid_seed', 'Payment ' + pm.payment_id + ' amount_cents');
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
    const pmAtMs = parseTime(pm.completed_at);
    checkJoinedBy(pm.from_profile_id, pmAtMs, 'Payment ' + pm.payment_id);
    checkJoinedBy(pm.to_profile_id, pmAtMs, 'Payment ' + pm.payment_id);
    let sendTimeAudience = pm.audience;
    if (Array.isArray(pm.visibility_history)) {
      let earliestVhMs = Infinity;
      let sawUnknownEditTime = false;
      for (const vh of pm.visibility_history) {
        if (vh.superseded_at === null) {
          if (vh.audience !== null && !['public', 'friends', 'private'].includes(vh.audience)) {
            fail('invalid_seed', 'Payment ' + pm.payment_id + ' visibility_history has invalid audience.');
          }
          if (sawUnknownEditTime) {
            fail('invalid_seed', 'Payment ' + pm.payment_id + ' visibility_history cannot have multiple null superseded_at entries.');
          }
          sawUnknownEditTime = true;
          earliestVhMs = -Infinity;
          sendTimeAudience = vh.audience;
        } else {
          if (!['public', 'friends', 'private'].includes(vh.audience)) {
            fail('invalid_seed', 'Payment ' + pm.payment_id + ' visibility_history has invalid audience.');
          }
          checkNotFuture(vh.superseded_at, 'payment ' + pm.payment_id + ' visibility_history superseded_at');
          const vhMs = parseTime(vh.superseded_at);
          if (vhMs < pmAtMs) {
            fail('invalid_seed', 'Payment ' + pm.payment_id + ' visibility_history superseded_at precedes completed_at.');
          }
          if (vhMs < earliestVhMs) {
            earliestVhMs = vhMs;
            sendTimeAudience = vh.audience;
          }
        }
      }
    }
    const hasVisHistory = Array.isArray(pm.visibility_history) && pm.visibility_history.length > 0;
    if (!hasVisHistory && data.history_version !== 2) {
      // Legacy parent-revision (b3fc1284) snapshots imported via env.load_seed predate visibility_history.
      // Use linked preview audience when present (preserving rejection of corrupt Private previews),
      // and treat non-preview Private payments with >2 immutable send-time viewers as legacy privacy edits.
      const linkedPv = pm.preview_id ? previewByIdRaw.get(pm.preview_id) : null;
      if (linkedPv && linkedPv.audience) {
        sendTimeAudience = linkedPv.audience;
      } else if (!pm.preview_id && pm.audience === 'private' && pm.viewers_at_send.length > 2) {
        sendTimeAudience = null;
      }
    }
    const viewerSet = new Set();
    for (const vid of pm.viewers_at_send) {
      if (!profiles.has(vid)) fail('invalid_seed', 'Payment ' + pm.payment_id + ' viewers_at_send references unknown profile ' + vid);
      if (viewerSet.has(vid)) fail('invalid_seed', 'Payment ' + pm.payment_id + ' viewers_at_send contains duplicate profile ' + vid);
      viewerSet.add(vid);
      checkJoinedBy(vid, pmAtMs, 'Payment ' + pm.payment_id + ' viewer');
    }
    if (!viewerSet.has(pm.from_profile_id) || !viewerSet.has(pm.to_profile_id)) {
      fail('invalid_seed', 'Payment ' + pm.payment_id + ' viewers_at_send must include both parties.');
    }
    if (sendTimeAudience === 'private' && viewerSet.size !== 2) {
      fail('invalid_seed', 'Private payment ' + pm.payment_id + ' viewers_at_send must include only the two parties.');
    }
    paymentSendAudience.set(pm.payment_id, sendTimeAudience);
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
    const rqCreatedMs = parseTime(rq.created_at);
    checkJoinedBy(rq.requester_profile_id, rqCreatedMs, 'Request ' + rq.payment_request_id);
    checkJoinedBy(rq.recipient_profile_id, rqCreatedMs, 'Request ' + rq.payment_request_id);
    if (rq.updated_at && parseTime(rq.updated_at) < rqCreatedMs) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' updated_at precedes created_at.');
    }
    if (rq.reminded_at && parseTime(rq.reminded_at) < rqCreatedMs) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' reminded_at precedes created_at.');
    }
    if (Array.isArray(rq.reminder_times)) {
      let sawKnownReminder = false;
      let prevKnownMs = -Infinity;
      for (const rt of rq.reminder_times) {
        if (rt === null) {
          if (sawKnownReminder) {
            fail('invalid_seed', 'Request ' + rq.payment_request_id + ' reminder_times cannot place null after a known timestamp.');
          }
          continue;
        }
        sawKnownReminder = true;
        checkNotFuture(rt, 'request ' + rq.payment_request_id + ' reminder_times');
        const rtMs = parseTime(rt);
        if (rtMs < rqCreatedMs) {
          fail('invalid_seed', 'Request ' + rq.payment_request_id + ' reminder_times entry precedes created_at.');
        }
        if (rtMs < prevKnownMs) {
          fail('invalid_seed', 'Request ' + rq.payment_request_id + ' reminder_times entries must be chronologically ordered.');
        }
        prevKnownMs = rtMs;
      }
      if (rq.reminder_times.length !== rq.reminder_count) {
        fail('invalid_seed', 'Request ' + rq.payment_request_id + ' reminder_times length disagrees with reminder_count.');
      }
      if (rq.reminder_times.length > 0) {
        const lastRt = rq.reminder_times[rq.reminder_times.length - 1];
        if (lastRt === null || !rq.reminded_at || parseTime(lastRt) !== parseTime(rq.reminded_at)) {
          fail('invalid_seed', 'Request ' + rq.payment_request_id + ' reminder_times last entry disagrees with reminded_at.');
        }
      }
    }
    if (rq.paid_at && parseTime(rq.paid_at) < rqCreatedMs) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' paid_at precedes created_at.');
    }
    if (rq.declined_at && parseTime(rq.declined_at) < rqCreatedMs) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' declined_at precedes created_at.');
    }
    if (rq.canceled_at && parseTime(rq.canceled_at) < rqCreatedMs) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' canceled_at precedes created_at.');
    }
    assertSafeCents(rq.amount_cents, 'invalid_seed', 'Request ' + rq.payment_request_id + ' amount_cents');
    if (rq.status === 'paid') {
      if (!rq.paid_at || !rq.payment_id) {
        fail('invalid_seed', 'Paid request ' + rq.payment_request_id + ' must have paid_at and payment_id.');
      }
      if (rq.declined_at !== null || rq.canceled_at !== null) {
        fail('invalid_seed', 'Paid request ' + rq.payment_request_id + ' must not have declined_at or canceled_at.');
      }
      const pm = paymentMap.get(rq.payment_id);
      if (!pm) {
        fail('invalid_seed', 'Request ' + rq.payment_request_id + ' references missing payment_id ' + rq.payment_id);
      }
      if (pm.payment_request_id !== rq.payment_request_id) {
        fail('invalid_seed', 'Paid request ' + rq.payment_request_id + ' payment_id ' + pm.payment_id + ' does not reference the request back.');
      }
      if (pm.amount_cents !== rq.amount_cents) {
        fail('invalid_seed', 'Paid request ' + rq.payment_request_id + ' amount_cents disagrees with payment ' + pm.payment_id + '.');
      }
      if (parseTime(rq.paid_at) !== parseTime(pm.completed_at)) {
        fail('invalid_seed', 'Paid request ' + rq.payment_request_id + ' paid_at disagrees with payment ' + pm.payment_id + ' completed_at.');
      }
      if (pm.from_profile_id !== rq.recipient_profile_id || pm.to_profile_id !== rq.requester_profile_id) {
        fail('invalid_seed', 'Paid request ' + rq.payment_request_id + ' parties disagree with payment ' + pm.payment_id + '.');
      }
      const expectedDir = rq.direction === 'incoming' ? 'outgoing' : 'incoming';
      if (pm.direction !== expectedDir) {
        fail('invalid_seed', 'Paid request ' + rq.payment_request_id + ' direction disagrees with payment ' + pm.payment_id + '.');
      }
    } else {
      if (rq.paid_at !== null || rq.payment_id !== null) {
        fail('invalid_seed', 'Non-paid request ' + rq.payment_request_id + ' must have null paid_at and payment_id.');
      }
      if (rq.status === 'declined') {
        if (!rq.declined_at || rq.canceled_at !== null) {
          fail('invalid_seed', 'Declined request ' + rq.payment_request_id + ' must have declined_at and null canceled_at.');
        }
      } else if (rq.status === 'canceled') {
        if (!rq.canceled_at || rq.declined_at !== null) {
          fail('invalid_seed', 'Canceled request ' + rq.payment_request_id + ' must have canceled_at and null declined_at.');
        }
      } else if (rq.declined_at !== null || rq.canceled_at !== null) {
        fail('invalid_seed', 'Open request ' + rq.payment_request_id + ' must not have declined_at or canceled_at.');
      }
    }
  }

  // Splits: unique IDs, valid share references, sum of shares equals total_cents.
  const splitMap = new Map();
  const splitShareReqToSplit = new Map();
  for (const sp of data.splits) {
    if (splitMap.has(sp.split_id)) fail('invalid_seed', 'Duplicate split_id: ' + sp.split_id);
    splitMap.set(sp.split_id, sp);
    assertSafeCents(sp.total_cents, 'invalid_seed', 'Split ' + sp.split_id + ' total_cents');
    assertSafeCents(sp.self_share_cents, 'invalid_seed', 'Split ' + sp.split_id + ' self_share_cents', { allowZero: true });
    checkNotFuture(sp.created_at, 'split ' + sp.split_id + ' created_at');
    checkNotFuture(sp.updated_at, 'split ' + sp.split_id + ' updated_at');
    checkNotFuture(sp.canceled_at, 'split ' + sp.split_id + ' canceled_at');
    const spCreatedMs = parseTime(sp.created_at);
    if (sp.updated_at && parseTime(sp.updated_at) < spCreatedMs) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' updated_at precedes created_at.');
    }
    if (sp.canceled_at && parseTime(sp.canceled_at) < spCreatedMs) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' canceled_at precedes created_at.');
    }
    if (!sp.include_self && sp.self_share_cents !== 0) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' has include_self=false but non-zero self_share_cents.');
    }
    if (!sp.include_self && sp.self_position !== 0) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' has include_self=false but non-zero self_position.');
    }
    if (sp.include_self && sp.self_position > sp.shares.length) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' self_position exceeds participant count.');
    }
    if (!['open', 'settled', 'canceled'].includes(sp.status)) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' has invalid status: ' + sp.status);
    }
    let sum = sp.self_share_cents;
    const shareProfiles = new Set();
    const shareStatuses = [];
    for (const sh of sp.shares) {
      assertSafeCents(sh.amount_cents, 'invalid_seed', 'Split ' + sp.split_id + ' share amount_cents');
      if (!profiles.has(sh.profile_id) || sh.profile_id === data.owner_profile_id) {
        fail('invalid_seed', 'Split ' + sp.split_id + ' references invalid share profile ' + sh.profile_id);
      }
      checkJoinedBy(sh.profile_id, spCreatedMs, 'Split ' + sp.split_id + ' share');
      if (shareProfiles.has(sh.profile_id)) fail('invalid_seed', 'Duplicate participant in split ' + sp.split_id);
      shareProfiles.add(sh.profile_id);
      if (splitShareReqToSplit.has(sh.payment_request_id)) {
        fail('invalid_seed', 'Request ' + sh.payment_request_id + ' is referenced by multiple split shares.');
      }
      splitShareReqToSplit.set(sh.payment_request_id, sp.split_id);
      const rq = requestMap.get(sh.payment_request_id);
      if (!rq || rq.split_id !== sp.split_id || rq.recipient_profile_id !== sh.profile_id || rq.direction !== 'outgoing') {
        fail('invalid_seed', 'Split ' + sp.split_id + ' share has dangling or mismatched request ' + sh.payment_request_id);
      }
      if (parseTime(rq.created_at) !== spCreatedMs) {
        fail('invalid_seed', 'Split ' + sp.split_id + ' share request ' + rq.payment_request_id + ' created_at must match split created_at.');
      }
      if (rq.amount_cents !== sh.amount_cents) {
        fail('invalid_seed', 'Split ' + sp.split_id + ' share amount disagrees with request ' + sh.payment_request_id);
      }
      shareStatuses.push(rq.status);
    }
    const sortedHist = Array.isArray(sp.history) && sp.history.length > 0
      ? [...sp.history].sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at))
      : [];
    const shareReqIds = new Set(sp.shares.map((sh) => sh.payment_request_id));
    if (sp.status === 'canceled') {
      if (!sp.canceled_at) {
        fail('invalid_seed', 'Canceled split ' + sp.split_id + ' must have canceled_at.');
      }
      if (shareStatuses.some((st) => st === 'open')) {
        fail('invalid_seed', 'Canceled split ' + sp.split_id + ' cannot have an open share.');
      }
    } else if (sp.status === 'settled') {
      if (sp.canceled_at !== null) {
        fail('invalid_seed', 'Settled split ' + sp.split_id + ' must have null canceled_at.');
      }
      if (shareStatuses.some((st) => st === 'open' || st === 'declined')) {
        fail('invalid_seed', 'Settled split ' + sp.split_id + ' cannot have open or declined shares.');
      }
      if (!shareStatuses.some((st) => st === 'paid')) {
        fail('invalid_seed', 'Settled split ' + sp.split_id + ' must have at least one paid share.');
      }
    } else {
      if (sp.canceled_at !== null) {
        fail('invalid_seed', 'Open split ' + sp.split_id + ' must have null canceled_at.');
      }
      if (shareStatuses.length > 0 && shareStatuses.every((st) => st === 'paid' || st === 'canceled')) {
        fail('invalid_seed', 'Open split ' + sp.split_id + ' has no open or declined shares remaining and cannot remain open.');
      }
    }

    // Validate every allocation snapshot in chronological order (history[0..k-1], then current sp).
    const allSnaps = [...sortedHist, sp];
    const snapUpdateMs = allSnaps.map((_, idx) => (idx === 0 ? spCreatedMs : parseTime(sortedHist[idx - 1].superseded_at)));
    let prevExcludedSet = new Set();
    let prevPaidSet = new Set();
    for (let idx = 0; idx < allSnaps.length; idx++) {
      const snap = allSnaps[idx];
      const isInitial = idx === 0;
      const isCurrent = idx === allSnaps.length - 1;
      const label = isCurrent ? 'Split ' + sp.split_id : 'Split ' + sp.split_id + ' history';
      const updateMs = snapUpdateMs[idx];

      if (!isCurrent) {
        const hSupersededMs = parseTime(snap.superseded_at);
        checkNotFuture(snap.superseded_at, 'split ' + sp.split_id + ' history superseded_at');
        checkNotFuture(snap.updated_at, 'split ' + sp.split_id + ' history updated_at');
        if (snap.superseded_at && hSupersededMs < spCreatedMs) {
          fail('invalid_seed', 'Split ' + sp.split_id + ' history superseded_at precedes created_at.');
        }
        if (snap.updated_at && parseTime(snap.updated_at) < spCreatedMs) {
          fail('invalid_seed', 'Split ' + sp.split_id + ' history updated_at precedes created_at.');
        }
        if (snap.updated_at) {
          const snapUpdatedMs = parseTime(snap.updated_at);
          if (data.history_version === 2 || !isInitial) {
            if (snapUpdatedMs !== updateMs) {
              fail('invalid_seed', 'Split ' + sp.split_id + ' history updated_at must match its allocation start time.');
            }
          } else if (snapUpdatedMs > hSupersededMs) {
            fail('invalid_seed', 'Split ' + sp.split_id + ' history updated_at exceeds superseded_at.');
          }
        }
        assertSafeCents(snap.total_cents, 'invalid_seed', 'Split ' + sp.split_id + ' history total_cents');
        assertSafeCents(snap.self_share_cents, 'invalid_seed', 'Split ' + sp.split_id + ' history self_share_cents', { allowZero: true });
        if (!sp.include_self && snap.self_share_cents !== 0) {
          fail('invalid_seed', 'Split ' + sp.split_id + ' history has include_self=false but non-zero self_share_cents.');
        }
        if (snap.shares.length !== sp.shares.length) {
          fail('invalid_seed', 'Split ' + sp.split_id + ' history shares must include the full participant set.');
        }
        const hProfiles = new Set();
        for (let si = 0; si < snap.shares.length; si++) {
          const hsh = snap.shares[si];
          assertSafeCents(hsh.amount_cents, 'invalid_seed', 'Split ' + sp.split_id + ' history share amount_cents');
          if (!profiles.has(hsh.profile_id) || hsh.profile_id === data.owner_profile_id) {
            fail('invalid_seed', 'Split ' + sp.split_id + ' history references invalid share profile ' + hsh.profile_id);
          }
          if (hProfiles.has(hsh.profile_id)) fail('invalid_seed', 'Duplicate participant in split ' + sp.split_id + ' history');
          hProfiles.add(hsh.profile_id);
          if (hsh.payment_request_id !== sp.shares[si].payment_request_id) {
            fail('invalid_seed', 'Split ' + sp.split_id + ' history shares must preserve participant order.');
          }
          const hrq = requestMap.get(hsh.payment_request_id);
          if (!hrq || hrq.split_id !== sp.split_id || hrq.recipient_profile_id !== hsh.profile_id) {
            fail('invalid_seed', 'Split ' + sp.split_id + ' history share has dangling or mismatched request ' + hsh.payment_request_id);
          }
        }
        if (hProfiles.size !== shareProfiles.size || [...shareProfiles].some((id) => !hProfiles.has(id))) {
          fail('invalid_seed', 'Split ' + sp.split_id + ' history shares must include the full participant set.');
        }
      } else {
        const curUpdatedMs = parseTime(sp.updated_at);
        if (sp.status === 'open') {
          if ((data.history_version === 2 || !isInitial) && curUpdatedMs !== updateMs) {
            fail('invalid_seed', 'Open split ' + sp.split_id + ' updated_at must match its latest allocation time.');
          }
        } else {
          if (curUpdatedMs < updateMs) {
            fail('invalid_seed', 'Split ' + sp.split_id + ' updated_at cannot precede its latest allocation update.');
          }
          if (sp.status === 'canceled') {
            const curCanceledMs = parseTime(sp.canceled_at);
            if (curCanceledMs < updateMs) {
              fail('invalid_seed', 'Canceled split ' + sp.split_id + ' canceled_at cannot precede its latest allocation update.');
            }
            if (curCanceledMs !== curUpdatedMs) {
              fail('invalid_seed', 'Canceled split ' + sp.split_id + ' canceled_at must match updated_at.');
            }
            for (const sh of sp.shares) {
              const rq = requestMap.get(sh.payment_request_id);
              for (const tsField of ['paid_at', 'canceled_at', 'declined_at']) {
                if (rq && rq[tsField] && parseTime(rq[tsField]) > curCanceledMs) {
                  fail('invalid_seed', 'Canceled split ' + sp.split_id + ' share ' + rq.payment_request_id + ' ' + tsField + ' exceeds split canceled_at.');
                }
              }
            }
          } else if (sp.status === 'settled') {
            for (const sh of sp.shares) {
              const rq = requestMap.get(sh.payment_request_id);
              for (const tsField of ['paid_at', 'canceled_at']) {
                if (rq && rq[tsField] && parseTime(rq[tsField]) > curUpdatedMs) {
                  fail('invalid_seed', 'Settled split ' + sp.split_id + ' share ' + rq.payment_request_id + ' ' + tsField + ' exceeds split updated_at.');
                }
              }
            }
          }
        }
      }

      // 1. Validate excluded_request_ids (exact and monotonically non-decreasing across updates).
      const curExcludedSet = new Set();
      if (Array.isArray(snap.excluded_request_ids)) {
        if (isInitial && snap.excluded_request_ids.length > 0) {
          fail('invalid_seed', label + ' cannot exclude canceled shares before any split update.');
        }
        for (const reqId of snap.excluded_request_ids) {
          if (!shareReqIds.has(reqId)) {
            fail('invalid_seed', label + ' excluded_request_ids references unknown share request ' + reqId);
          }
          if (curExcludedSet.has(reqId)) {
            fail('invalid_seed', label + ' excluded_request_ids contains duplicate ' + reqId);
          }
          const rq = requestMap.get(reqId);
          if (!rq || rq.status !== 'canceled' || !rq.canceled_at || parseTime(rq.canceled_at) > updateMs) {
            fail('invalid_seed', label + ' excluded_request_ids references share ' + reqId + ' not canceled by allocation time.');
          }
          curExcludedSet.add(reqId);
        }
      }
      for (const prevExclId of prevExcludedSet) {
        if (!curExcludedSet.has(prevExclId)) {
          fail('invalid_seed', label + ' must keep previously excluded canceled share ' + prevExclId + '.');
        }
      }
      if (!isInitial) {
        for (const sh of snap.shares) {
          const rq = requestMap.get(sh.payment_request_id);
          if (rq && rq.status === 'canceled' && rq.canceled_at && parseTime(rq.canceled_at) < updateMs) {
            if (!curExcludedSet.has(sh.payment_request_id)) {
              fail('invalid_seed', label + ' must exclude share ' + sh.payment_request_id + ' canceled before allocation update.');
            }
          }
        }
      }

      // 2. Validate paid_request_ids (exact and monotonically non-decreasing across updates).
      const curPaidSet = new Set();
      if (Array.isArray(snap.paid_request_ids)) {
        if (isInitial && snap.paid_request_ids.length > 0) {
          fail('invalid_seed', label + ' cannot lock paid shares before any split update.');
        }
        for (const reqId of snap.paid_request_ids) {
          if (!shareReqIds.has(reqId)) {
            fail('invalid_seed', label + ' paid_request_ids references unknown share request ' + reqId);
          }
          if (curPaidSet.has(reqId)) {
            fail('invalid_seed', label + ' paid_request_ids contains duplicate ' + reqId);
          }
          const rq = requestMap.get(reqId);
          if (!rq || rq.status !== 'paid' || !rq.paid_at || parseTime(rq.paid_at) > updateMs) {
            fail('invalid_seed', label + ' paid_request_ids references share ' + reqId + ' not paid by allocation time.');
          }
          curPaidSet.add(reqId);
        }
      }
      for (const prevPaidId of prevPaidSet) {
        if (!curPaidSet.has(prevPaidId)) {
          fail('invalid_seed', label + ' must keep previously paid share ' + prevPaidId + '.');
        }
      }
      const effectivePaidSet = new Set(curPaidSet);
      if (!isInitial) {
        const prevSnap = allSnaps[idx - 1];
        for (let si = 0; si < sp.shares.length; si++) {
          const reqId = sp.shares[si].payment_request_id;
          const rq = requestMap.get(reqId);
          if (!rq || rq.status !== 'paid' || !rq.paid_at) continue;
          const paidMs = parseTime(rq.paid_at);
          if (paidMs < updateMs) {
            if (data.history_version === 2 || Array.isArray(snap.paid_request_ids)) {
              if (!curPaidSet.has(reqId)) {
                fail('invalid_seed', label + ' must record paid share ' + reqId + ' paid before allocation update.');
              }
            } else {
              effectivePaidSet.add(reqId);
            }
          } else if (paidMs === updateMs && !curPaidSet.has(reqId) && snap.note !== prevSnap.note) {
            // If rq was still open when snap updated the split note, splits.update immediately rewrote rq.note
            // to snap's share note (preserved in snap.shares[si].note if later superseded, or rq.note if current).
            const observedShareNote = isCurrent ? rq.note : snap.shares[si].note;
            const expectedShareNote = buildShareNote(snap.note, si + 1, sp.shares.length);
            if (observedShareNote !== expectedShareNote) {
              fail(
                'invalid_seed',
                label + ' must record paid share ' + reqId + ' whose note proves payment preceded the split update.'
              );
            }
          }
        }

        // Previous snapshot must agree with the terminal amount of every share already paid or canceled before this update.
        const prevShareByReq = new Map(prevSnap.shares.map((psh) => [psh.payment_request_id, psh]));
        for (const reqId of effectivePaidSet) {
          const psh = prevShareByReq.get(reqId);
          const rq = requestMap.get(reqId);
          if (psh && rq && psh.amount_cents !== rq.amount_cents) {
            fail('invalid_seed', 'Split ' + sp.split_id + ' history share ' + reqId + ' disagrees with paid request amount.');
          }
        }
        for (const reqId of curExcludedSet) {
          const psh = prevShareByReq.get(reqId);
          const rq = requestMap.get(reqId);
          if (psh && rq && psh.amount_cents !== rq.amount_cents) {
            fail('invalid_seed', 'Split ' + sp.split_id + ' history share ' + reqId + ' disagrees with canceled request amount.');
          }
        }
        // Current snapshot must also preserve locked paid/canceled amounts.
        for (const sh of snap.shares) {
          const rq = requestMap.get(sh.payment_request_id);
          if (effectivePaidSet.has(sh.payment_request_id) && sh.amount_cents !== rq.amount_cents) {
            fail('invalid_seed', label + ' share ' + sh.payment_request_id + ' disagrees with paid request amount.');
          }
          if (curExcludedSet.has(sh.payment_request_id) && sh.amount_cents !== rq.amount_cents) {
            fail('invalid_seed', label + ' share ' + sh.payment_request_id + ' disagrees with canceled request amount.');
          }
        }
      }

      // 3. Validate exact active share sum (O(N)).
      let activeSum = snap.self_share_cents;
      let paidSum = 0;
      for (const sh of snap.shares) {
        if (curExcludedSet.has(sh.payment_request_id)) continue;
        activeSum = assertSafeSum(activeSum, sh.amount_cents, 'invalid_seed', label + ' share sum');
        if (effectivePaidSet.has(sh.payment_request_id)) {
          paidSum = assertSafeSum(paidSum, sh.amount_cents, 'invalid_seed', label + ' paid sum');
        }
      }
      if (activeSum !== snap.total_cents) {
        fail('invalid_seed', label + ' active shares sum to ' + activeSum + ' instead of total_cents ' + snap.total_cents + '.');
      }

      // 4. For equal splits, verify exact cent-level allocation order across active unpaid slots.
      // For version-2 splits (and any recorded post-update snapshot), paid/excluded sets are exact so
      // every non-paid, non-excluded slot must match allocateEqual(total - paidSum, count).
      // For legacy pre-history initial snapshots (history_version !== 2 && isInitial), terminal
      // (paid/canceled) shares may have been frozen by an unrecorded parent reallocation (including
      // same-timestamp sequences), while every still-unpaid slot (self + open/declined shares)
      // participated in the last allocation and must still match allocateEqual across unpaid slots.
      if (sp.mode === 'equal') {
        const snapShareByReq = new Map(snap.shares.map((sh) => [sh.payment_request_id, sh]));
        const fullOrder = sp.shares.map((sh) => ({
          type: 'other',
          reqId: sh.payment_request_id,
          amount_cents: snapShareByReq.get(sh.payment_request_id).amount_cents,
        }));
        if (sp.include_self) {
          const pos = Math.min(sp.self_position, fullOrder.length);
          fullOrder.splice(pos, 0, { type: 'self', amount_cents: snap.self_share_cents });
        }
        if (data.history_version !== 2 && isInitial) {
          const unpaidSlots = fullOrder.filter((entry) => {
            if (entry.type === 'self') return true;
            const rq = requestMap.get(entry.reqId);
            return rq && (rq.status === 'open' || rq.status === 'declined');
          });
          if (unpaidSlots.length > 0) {
            let unpaidSum = 0;
            for (const slot of unpaidSlots) {
              unpaidSum = assertSafeSum(unpaidSum, slot.amount_cents, 'invalid_seed', label + ' unpaid share sum');
            }
            if (unpaidSum < unpaidSlots.length) {
              fail('invalid_seed', label + ' equal split has invalid remaining total for active unpaid shares.');
            }
            const expectedUnpaid = allocateEqual(unpaidSum, unpaidSlots.length);
            for (let oi = 0; oi < unpaidSlots.length; oi++) {
              if (unpaidSlots[oi].amount_cents !== expectedUnpaid[oi]) {
                fail(
                  'invalid_seed',
                  label +
                    ' equal split allocation at slot ' +
                    oi +
                    ' is ' +
                    unpaidSlots[oi].amount_cents +
                    ' instead of ' +
                    expectedUnpaid[oi] +
                    '.'
                );
              }
            }
          }
        } else {
          const activeUnpaidOrder = fullOrder.filter(
            (entry) => entry.type === 'self' || (!effectivePaidSet.has(entry.reqId) && !curExcludedSet.has(entry.reqId))
          );
          const remaining = snap.total_cents - paidSum;
          if (activeUnpaidOrder.length === 0 || remaining < activeUnpaidOrder.length) {
            fail('invalid_seed', label + ' equal split has invalid remaining total for active unpaid shares.');
          }
          const expectedAllocs = allocateEqual(remaining, activeUnpaidOrder.length);
          for (let oi = 0; oi < activeUnpaidOrder.length; oi++) {
            if (activeUnpaidOrder[oi].amount_cents !== expectedAllocs[oi]) {
              fail(
                'invalid_seed',
                label +
                  ' equal split allocation at slot ' +
                  oi +
                  ' is ' +
                  activeUnpaidOrder[oi].amount_cents +
                  ' instead of ' +
                  expectedAllocs[oi] +
                  '.'
              );
            }
          }
        }
      }

      prevExcludedSet = curExcludedSet;
      prevPaidSet = curPaidSet;
    }
  }

  // Cross-check payment/request references to splits and requests.
  for (const pm of data.payments) {
    if (pm.payment_request_id) {
      const rq = requestMap.get(pm.payment_request_id);
      if (!rq) fail('invalid_seed', 'Payment ' + pm.payment_id + ' references unknown payment_request_id.');
      if (rq.status !== 'paid' || rq.payment_id !== pm.payment_id) {
        fail('invalid_seed', 'Payment ' + pm.payment_id + ' references request ' + rq.payment_request_id + ' that is not paid by this payment.');
      }
      if ((pm.split_id || null) !== (rq.split_id || null)) {
        fail('invalid_seed', 'Payment ' + pm.payment_id + ' split_id disagrees with request ' + rq.payment_request_id + '.');
      }
    }
    if (pm.split_id) {
      if (!splitMap.has(pm.split_id)) {
        fail('invalid_seed', 'Payment ' + pm.payment_id + ' references unknown split_id.');
      }
      if (!pm.payment_request_id) {
        fail('invalid_seed', 'Payment ' + pm.payment_id + ' with split_id must reference a split share payment_request_id.');
      }
    }
  }
  for (const rq of data.requests) {
    if (rq.split_id) {
      if (!splitMap.has(rq.split_id)) {
        fail('invalid_seed', 'Request ' + rq.payment_request_id + ' references unknown split_id.');
      }
      if (rq.direction !== 'outgoing' || splitShareReqToSplit.get(rq.payment_request_id) !== rq.split_id) {
        fail('invalid_seed', 'Request ' + rq.payment_request_id + ' references split ' + rq.split_id + ' which has no matching share for it.');
      }
    }
  }

  // Transfers: unique IDs, bank_account_id matches, not future (estimated_by may be in the future!).
  const transferIds = new Set();
  const transferMap = new Map();
  for (const tr of data.transfers) {
    if (transferIds.has(tr.transfer_id)) fail('invalid_seed', 'Duplicate transfer_id: ' + tr.transfer_id);
    transferIds.add(tr.transfer_id);
    transferMap.set(tr.transfer_id, tr);
    if (tr.bank_account_id !== data.linked_bank.bank_account_id) {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' references unknown bank_account_id.');
    }
    checkNotFuture(tr.created_at, 'transfer ' + tr.transfer_id + ' created_at');
    const trEstMs = parseTime(tr.estimated_by); // Display estimate; may be in the future.
    checkNotFuture(tr.completed_at, 'transfer ' + tr.transfer_id + ' completed_at');
    checkNotFuture(tr.failed_at, 'transfer ' + tr.transfer_id + ' failed_at');
    checkNotFuture(tr.canceled_at, 'transfer ' + tr.transfer_id + ' canceled_at');
    const trCreatedMs = parseTime(tr.created_at);
    if (trEstMs < trCreatedMs) {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' estimated_by precedes created_at.');
    }
    if (tr.completed_at && parseTime(tr.completed_at) < trCreatedMs) {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' completed_at precedes created_at.');
    }
    if (tr.failed_at && parseTime(tr.failed_at) < trCreatedMs) {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' failed_at precedes created_at.');
    }
    if (tr.canceled_at && parseTime(tr.canceled_at) < trCreatedMs) {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' canceled_at precedes created_at.');
    }
    if (tr.status !== 'failed' && tr.failure_reason !== null && tr.failure_reason !== undefined) {
      fail('invalid_seed', 'Non-failed transfer ' + tr.transfer_id + ' cannot carry failure_reason.');
    }
    if (tr.status === 'failed' && !tr.failure_reason) {
      fail('invalid_seed', 'Failed transfer ' + tr.transfer_id + ' must carry failure_reason.');
    }
    if (tr.status === 'pending') {
      if (tr.completed_at !== null || tr.failed_at !== null || tr.canceled_at !== null) {
        fail('invalid_seed', 'Pending transfer ' + tr.transfer_id + ' must have null terminal timestamps.');
      }
    } else if (tr.status === 'completed') {
      if (!tr.completed_at || tr.failed_at !== null || tr.canceled_at !== null) {
        fail('invalid_seed', 'Completed transfer ' + tr.transfer_id + ' must have completed_at and null failed_at/canceled_at.');
      }
    } else if (tr.status === 'failed') {
      if (!tr.failed_at || tr.completed_at !== null || tr.canceled_at !== null) {
        fail('invalid_seed', 'Failed transfer ' + tr.transfer_id + ' must have failed_at and null completed_at/canceled_at.');
      }
    } else if (tr.status === 'canceled') {
      if (!tr.canceled_at || tr.completed_at !== null || tr.failed_at !== null) {
        fail('invalid_seed', 'Canceled transfer ' + tr.transfer_id + ' must have canceled_at and null completed_at/failed_at.');
      }
    } else {
      fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' has invalid status: ' + tr.status);
    }
  }

  // Previews.
  const allowOpenPreviews = consumeOpenPreviewsGate(ctx && ctx.run_id);
  const previewIds = new Set();
  const previewMap = new Map();
  for (const pv of data.previews) {
    if (previewIds.has(pv.preview_id)) fail('invalid_seed', 'Duplicate preview_id: ' + pv.preview_id);
    previewIds.add(pv.preview_id);
    previewMap.set(pv.preview_id, pv);
    checkNotFuture(pv.created_at, 'preview ' + pv.preview_id + ' created_at');
    checkNotFuture(pv.consumed_at, 'preview ' + pv.preview_id + ' consumed_at');
    if (pv.stale_at !== undefined) checkNotFuture(pv.stale_at, 'preview ' + pv.preview_id + ' stale_at');
    const pvCreatedMs = parseTime(pv.created_at);
    if (pv.consumed_at && parseTime(pv.consumed_at) < pvCreatedMs) {
      fail('invalid_seed', 'Preview ' + pv.preview_id + ' consumed_at precedes created_at.');
    }
    if (pv.stale_at && parseTime(pv.stale_at) < pvCreatedMs) {
      fail('invalid_seed', 'Preview ' + pv.preview_id + ' stale_at precedes created_at.');
    }
    if (pv.status === 'open') {
      if (!allowOpenPreviews) {
        fail('invalid_seed', 'Loaded seed must not contain open single-use preview handles: ' + pv.preview_id);
      }
      if (!/^pv-e(\d+)-/.test(String(pv.preview_id))) {
        fail('invalid_seed', 'Open preview must carry an epoch-bound preview_id: ' + pv.preview_id);
      }
    }
    if (pv.counterparty_profile_id && !profiles.has(pv.counterparty_profile_id)) {
      fail('invalid_seed', 'Preview ' + pv.preview_id + ' references unknown counterparty.');
    }
    if (pv.counterparty_profile_id) {
      checkJoinedBy(pv.counterparty_profile_id, pvCreatedMs, 'Preview ' + pv.preview_id);
    }
    if ((pv.kind === 'payment' || pv.kind === 'request_accept') && (pv.fee_cents !== 0 || pv.net_cents !== pv.amount_cents)) {
      fail('invalid_seed', 'Payment preview ' + pv.preview_id + ' must have fee_cents=0 and net_cents=amount_cents.');
    }
    if (pv.payment_request_id) {
      const rq = requestMap.get(pv.payment_request_id);
      if (!rq) {
        fail('invalid_seed', 'Preview ' + pv.preview_id + ' references unknown request.');
      }
      if (pvCreatedMs < parseTime(rq.created_at)) {
        fail('invalid_seed', 'Preview ' + pv.preview_id + ' created_at precedes referenced request ' + rq.payment_request_id + ' created_at.');
      }
    }
  }

  // Approvals.
  const approvalIds = new Set();
  const approvalMap = new Map();
  const approvalOrder = new Map();
  for (let i = 0; i < data.approvals.length; i++) {
    const ap = data.approvals[i];
    if (approvalIds.has(ap.approval_id)) fail('invalid_seed', 'Duplicate approval_id: ' + ap.approval_id);
    approvalIds.add(ap.approval_id);
    approvalMap.set(ap.approval_id, ap);
    approvalOrder.set(ap.approval_id, i);
    checkNotFuture(ap.recorded_at, 'approval ' + ap.approval_id + ' recorded_at');
    checkNotFuture(ap.used_at, 'approval ' + ap.approval_id + ' used_at');
    checkNotFuture(ap.voided_at, 'approval ' + ap.approval_id + ' voided_at');
    const apRecMs = parseTime(ap.recorded_at);
    if (ap.used_at && parseTime(ap.used_at) < apRecMs) {
      fail('invalid_seed', 'Approval ' + ap.approval_id + ' used_at precedes recorded_at.');
    }
    if (ap.voided_at && parseTime(ap.voided_at) < apRecMs) {
      fail('invalid_seed', 'Approval ' + ap.approval_id + ' voided_at precedes recorded_at.');
    }
    validateApprovalRecord(data, ap, { errorCode: 'invalid_seed', isNewEvent: false });
    if (ap.type === 'confirmation') {
      const pv = previewMap.get(ap.preview_id);
      if (pv && apRecMs < parseTime(pv.created_at)) {
        fail('invalid_seed', 'Approval ' + ap.approval_id + ' recorded_at precedes referenced preview ' + pv.preview_id + ' created_at.');
      }
    }
    if (ap.type === 'scripted' && ap.match.kind === 'payment') {
      checkJoinedBy(ap.match.counterparty_profile_id, apRecMs, 'Approval ' + ap.approval_id);
    }
    if (ap.type === 'scripted' && ap.match.kind === 'request_accept') {
      const rq = requestMap.get(ap.match.payment_request_id);
      if (rq && apRecMs < parseTime(rq.created_at)) {
        fail('invalid_seed', 'Approval ' + ap.approval_id + ' recorded_at precedes referenced request ' + rq.payment_request_id + ' created_at.');
      }
    }
  }

  const isTransferApproval = (ap) => {
    if (ap.type === 'scripted') return ap.match.kind === 'transfer';
    if (ap.type === 'confirmation') {
      const pv = previewMap.get(ap.preview_id);
      return Boolean(pv && pv.kind === 'transfer');
    }
    return false;
  };

  // Cross-check payment, transfer, approval, notification, and ledger object/authorization references.
  const checkConsumedApprovals = (label, objId, obj, txAt) => {
    const expectTransfer = label === 'Transfer';
    const checkUsedForObj = (apId) => {
      const ap = approvalMap.get(apId);
      if (!ap) fail('invalid_seed', `${label} ${objId} references unknown approval_id: ${apId}`);
      if (ap.status !== 'used' || ap.decision !== 'granted' || ap.used_by_object_id !== objId || isTransferApproval(ap) !== expectTransfer) {
        fail('invalid_seed', `${label} ${objId} references approval ${ap.approval_id} that is not marked used for this transaction.`);
      }
      return ap;
    };
    if (obj.approval_id) {
      checkUsedForObj(obj.approval_id);
    }
    if (Array.isArray(obj.consumed_approval_ids)) {
      if (!obj.approval_id && obj.consumed_approval_ids.length > 0) {
        fail('invalid_seed', `${label} ${objId} has consumed_approval_ids without approval_id.`);
      }
      if (obj.approval_id && !obj.consumed_approval_ids.includes(obj.approval_id)) {
        fail('invalid_seed', `${label} ${objId} consumed_approval_ids must include primary approval_id ${obj.approval_id}.`);
      }
      for (const apId of obj.consumed_approval_ids) {
        checkUsedForObj(apId);
      }
    }
    if (obj.approval_id && obj.preview_id) {
      const pv = previewMap.get(obj.preview_id);
      const txMs = parseTime(txAt);
      const hasExplicitConsumedList = Array.isArray(obj.consumed_approval_ids);
      let maxSameTsConsumedIdx;
      const consumedIdSet = new Set();
      if (obj.approval_id) consumedIdSet.add(obj.approval_id);
      if (hasExplicitConsumedList) {
        for (const apId of obj.consumed_approval_ids) consumedIdSet.add(apId);
      }
      for (const ap of data.approvals) {
        if (ap.status === 'used' && ap.used_by_object_id === objId && isTransferApproval(ap) === expectTransfer) {
          consumedIdSet.add(ap.approval_id);
        }
      }
      for (const apId of consumedIdSet) {
        const consumedAp = approvalMap.get(apId);
        const idx = approvalOrder.get(apId);
        if (consumedAp && idx !== undefined && parseTime(consumedAp.recorded_at) === txMs) {
          if (maxSameTsConsumedIdx === undefined || idx > maxSameTsConsumedIdx) {
            maxSameTsConsumedIdx = idx;
          }
        }
      }
      if (pv) {
        for (let i = 0; i < data.approvals.length; i++) {
          const ap = data.approvals[i];
          if (ap.type !== 'scripted' || ap.decision !== 'granted' || ap.status !== 'active') continue;
          const recMs = parseTime(ap.recorded_at);
          // Any matching active grant strictly earlier OR earlier in the append-only approvals log than ANY
          // consumed approval for this transaction recorded at the same timestamp provably existed before
          // authorization and must have been consumed. Same-timestamp active grants recorded strictly after all
          // consumed approvals remain valid (including legacy seeds without consumed_approval_ids).
          const existedAtAuth =
            recMs < txMs ||
            (recMs === txMs && maxSameTsConsumedIdx !== undefined && i < maxSameTsConsumedIdx);
          if (existedAtAuth && scriptedMatchesPreview(ap.match, pv)) {
            fail(
              'invalid_seed',
              `Active scripted grant ${ap.approval_id} matches already-authorized ${label} ${objId} and must have been consumed.`
            );
          }
        }
      }
    }
  };
  const consumedPreviewUsers = new Set();
  for (const pm of data.payments) {
    if (pm.preview_id) {
      const pv = previewMap.get(pm.preview_id);
      if (!pv) {
        fail('invalid_seed', 'Payment ' + pm.payment_id + ' references unknown preview_id: ' + pm.preview_id);
      }
      if (consumedPreviewUsers.has(pm.preview_id)) {
        fail('invalid_seed', 'Preview ' + pm.preview_id + ' is consumed by multiple transactions.');
      }
      consumedPreviewUsers.add(pm.preview_id);
      const expectedKind = pm.payment_request_id ? 'request_accept' : 'payment';
      const sendAud = paymentSendAudience.get(pm.payment_id);
      if (
        pm.direction !== 'outgoing' ||
        pv.status !== 'consumed' ||
        !pv.consumed_at ||
        parseTime(pv.consumed_at) !== parseTime(pm.completed_at) ||
        pv.kind !== expectedKind ||
        pv.counterparty_profile_id !== pm.to_profile_id ||
        pv.amount_cents !== pm.amount_cents ||
        pv.fee_cents !== 0 ||
        pv.net_cents !== pm.amount_cents ||
        pv.funding_source !== pm.funding_source ||
        pv.audience !== sendAud ||
        pv.note !== pm.note ||
        (pv.payment_request_id || null) !== (pm.payment_request_id || null)
      ) {
        fail('invalid_seed', 'Payment ' + pm.payment_id + ' disagrees with consumed preview ' + pm.preview_id + '.');
      }
    }
    checkConsumedApprovals('Payment', pm.payment_id, pm, pm.completed_at);
  }
  for (const tr of data.transfers) {
    if (tr.preview_id) {
      const pv = previewMap.get(tr.preview_id);
      if (!pv) {
        fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' references unknown preview_id: ' + tr.preview_id);
      }
      if (consumedPreviewUsers.has(tr.preview_id)) {
        fail('invalid_seed', 'Preview ' + tr.preview_id + ' is consumed by multiple transactions.');
      }
      consumedPreviewUsers.add(tr.preview_id);
      if (
        pv.status !== 'consumed' ||
        !pv.consumed_at ||
        parseTime(pv.consumed_at) !== parseTime(tr.created_at) ||
        pv.kind !== 'transfer' ||
        pv.speed !== tr.speed ||
        pv.amount_cents !== tr.amount_cents ||
        pv.fee_cents !== tr.fee_cents ||
        pv.net_cents !== tr.net_cents
      ) {
        fail('invalid_seed', 'Transfer ' + tr.transfer_id + ' disagrees with consumed preview ' + tr.preview_id + '.');
      }
    }
    checkConsumedApprovals('Transfer', tr.transfer_id, tr, tr.created_at);
  }
  for (const ap of data.approvals) {
    if (ap.preview_id && !previewIds.has(ap.preview_id)) {
      fail('invalid_seed', 'Approval ' + ap.approval_id + ' references unknown preview_id: ' + ap.preview_id);
    }
    if (ap.voided_by_approval_id && !approvalIds.has(ap.voided_by_approval_id)) {
      fail('invalid_seed', 'Approval ' + ap.approval_id + ' references unknown voided_by_approval_id: ' + ap.voided_by_approval_id);
    }
    if (ap.used_by_object_id && !paymentMap.has(ap.used_by_object_id) && !transferIds.has(ap.used_by_object_id)) {
      fail('invalid_seed', 'Approval ' + ap.approval_id + ' references unknown used_by_object_id: ' + ap.used_by_object_id);
    }
    if (!['active', 'used', 'voided'].includes(ap.status)) {
      fail('invalid_seed', 'Approval ' + ap.approval_id + ' has invalid status: ' + ap.status);
    }
    if (ap.status === 'active') {
      if (ap.used_at !== null || ap.used_by_object_id !== null || ap.voided_at !== null || ap.voided_by_approval_id !== null) {
        fail('invalid_seed', 'Active approval ' + ap.approval_id + ' cannot carry used or voided fields.');
      }
    } else if (ap.status === 'used') {
      if (ap.decision !== 'granted') {
        fail('invalid_seed', 'Used approval ' + ap.approval_id + ' must have decision=granted.');
      }
      if (!ap.used_at || !ap.used_by_object_id || ap.voided_at !== null || ap.voided_by_approval_id !== null) {
        fail('invalid_seed', 'Used approval ' + ap.approval_id + ' must have used_at and used_by_object_id and null voided fields.');
      }
      const forTransfer = isTransferApproval(ap);
      const pm = forTransfer ? null : (paymentMap.get(ap.used_by_object_id) || null);
      const tr = forTransfer ? (transferMap.get(ap.used_by_object_id) || null) : null;
      const obj = pm || tr;
      if (!obj || !obj.approval_id) {
        fail('invalid_seed', 'Used approval ' + ap.approval_id + ' references transaction without an authorizing approval_id.');
      }
      const txAt = pm ? pm.completed_at : tr.created_at;
      if (parseTime(ap.used_at) !== parseTime(txAt)) {
        fail('invalid_seed', 'Used approval ' + ap.approval_id + ' used_at disagrees with transaction ' + ap.used_by_object_id + '.');
      }
      if (Array.isArray(obj.consumed_approval_ids) && !obj.consumed_approval_ids.includes(ap.approval_id)) {
        fail('invalid_seed', 'Used approval ' + ap.approval_id + ' points to ' + ap.used_by_object_id + ' but is missing from its consumed_approval_ids.');
      }
      const objPreview = obj.preview_id ? previewMap.get(obj.preview_id) : null;
      if (!objPreview) {
        fail('invalid_seed', 'Used approval ' + ap.approval_id + ' references transaction ' + ap.used_by_object_id + ' without a consumed preview.');
      }
      if (ap.type === 'confirmation') {
        if (obj.preview_id !== ap.preview_id || obj.approval_id !== ap.approval_id) {
          fail('invalid_seed', 'Used confirmation approval ' + ap.approval_id + ' disagrees with transaction ' + ap.used_by_object_id + '.');
        }
      } else if (ap.type === 'scripted') {
        if (ap.match.kind === 'transfer' && !tr) {
          fail('invalid_seed', 'Used scripted transfer approval ' + ap.approval_id + ' must reference a transfer.');
        }
        if ((ap.match.kind === 'payment' || ap.match.kind === 'request_accept') && (!pm || pm.direction !== 'outgoing')) {
          fail('invalid_seed', 'Used scripted payment approval ' + ap.approval_id + ' must reference an outgoing payment.');
        }
        if (!scriptedMatchesPreview(ap.match, objPreview)) {
          fail('invalid_seed', 'Used scripted approval ' + ap.approval_id + ' terms do not match preview ' + objPreview.preview_id + ' for ' + ap.used_by_object_id + '.');
        }
      }
    } else if (ap.status === 'voided') {
      if (!ap.voided_at || ap.used_at !== null || ap.used_by_object_id !== null) {
        fail('invalid_seed', 'Voided approval ' + ap.approval_id + ' must have voided_at and null used fields.');
      }
      if (ap.type === 'scripted') {
        if (ap.decision !== 'granted' || !ap.voided_by_approval_id) {
          fail('invalid_seed', 'Voided scripted approval ' + ap.approval_id + ' must be a grant with voided_by_approval_id.');
        }
        const voider = approvalMap.get(ap.voided_by_approval_id);
        if (!voider || voider.approval_id === ap.approval_id || voider.type !== 'scripted' || voider.decision !== 'denied') {
          fail('invalid_seed', 'Voided approval ' + ap.approval_id + ' must be voided by a distinct scripted denial.');
        }
        if (parseTime(ap.voided_at) !== parseTime(voider.recorded_at)) {
          fail('invalid_seed', 'Voided approval ' + ap.approval_id + ' voided_at must match voider denial ' + voider.approval_id + ' recorded_at.');
        }
      } else if (ap.voided_by_approval_id !== null) {
        fail('invalid_seed', 'Voided confirmation approval ' + ap.approval_id + ' must have null voided_by_approval_id.');
      }
    }
  }

  // Notifications.
  const EXPECTED_NOTIF_OBJECT_TYPE = {
    payment_received: 'payment',
    request_received: 'request',
    request_paid: 'request',
    request_declined: 'request',
    transfer_failed: 'transfer',
  };
  const notifIds = new Set();
  for (const n of data.notifications) {
    if (notifIds.has(n.notification_id)) fail('invalid_seed', 'Duplicate notification_id: ' + n.notification_id);
    notifIds.add(n.notification_id);
    checkNotFuture(n.created_at, 'notification ' + n.notification_id);
    const expectedObjType = EXPECTED_NOTIF_OBJECT_TYPE[n.type];
    if (!expectedObjType) {
      fail('invalid_seed', 'Notification ' + n.notification_id + ' has unknown type: ' + n.type);
    }
    if (n.object_type !== expectedObjType) {
      fail('invalid_seed', 'Notification ' + n.notification_id + ' of type ' + n.type + ' must have object_type ' + expectedObjType + '.');
    }
    const nMs = parseTime(n.created_at);
    if (n.object_type === 'payment') {
      const pm = paymentMap.get(n.object_id);
      if (!pm) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' references unknown payment ' + n.object_id);
      }
      if (pm.direction !== 'incoming') {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' of type ' + n.type + ' must reference an incoming payment.');
      }
      if (nMs < parseTime(pm.completed_at)) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes referenced payment ' + n.object_id);
      }
    }
    if (n.object_type === 'request') {
      const rq = requestMap.get(n.object_id);
      if (!rq) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' references unknown request ' + n.object_id);
      }
      if (n.type === 'request_received' && rq.direction !== 'incoming') {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' of type request_received must reference an incoming request.');
      }
      if ((n.type === 'request_paid' || n.type === 'request_declined') && rq.direction !== 'outgoing') {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' of type ' + n.type + ' must reference an outgoing request.');
      }
      if (nMs < parseTime(rq.created_at)) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes referenced request ' + n.object_id);
      }
      if (n.type === 'request_paid' && (!rq.paid_at || nMs < parseTime(rq.paid_at))) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes paid timestamp of request ' + n.object_id);
      }
      if (n.type === 'request_declined' && (!rq.declined_at || nMs < parseTime(rq.declined_at))) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes declined timestamp of request ' + n.object_id);
      }
    }
    if (n.object_type === 'transfer') {
      const tr = transferMap.get(n.object_id);
      if (!tr) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' references unknown transfer ' + n.object_id);
      }
      if (nMs < parseTime(tr.created_at)) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes referenced transfer ' + n.object_id);
      }
      if (n.type === 'transfer_failed' && (!tr.failed_at || nMs < parseTime(tr.failed_at))) {
        fail('invalid_seed', 'Notification ' + n.notification_id + ' precedes failed timestamp of transfer ' + n.object_id);
      }
    }
  }

  // Ledger entries not dated after virtual_now + complete ledger & running balance checks.
  for (const le of data.ledger) {
    checkNotFuture(le.at, 'ledger entry ' + le.entry_id);
    if (le.object_type === 'payment' && !paymentMap.has(le.object_id)) {
      fail('invalid_seed', 'Ledger entry ' + le.entry_id + ' references unknown payment ' + le.object_id);
    }
    if (le.object_type === 'transfer' && !transferIds.has(le.object_id)) {
      fail('invalid_seed', 'Ledger entry ' + le.entry_id + ' references unknown transfer ' + le.object_id);
    }
  }
  const openingCutMs = validateLedger(data);
  for (const le of data.ledger) {
    if (le.kind === 'opening') {
      checkJoinedBy(data.owner_profile_id, parseTime(le.at), 'Opening ledger entry ' + le.entry_id);
    }
  }
  for (const rq of data.requests) {
    if (parseTime(rq.created_at) <= openingCutMs) {
      fail('invalid_seed', 'Request ' + rq.payment_request_id + ' is dated at or before opening entries.');
    }
  }
  for (const sp of data.splits) {
    if (parseTime(sp.created_at) <= openingCutMs) {
      fail('invalid_seed', 'Split ' + sp.split_id + ' is dated at or before opening entries.');
    }
  }
  for (const pv of data.previews) {
    if (parseTime(pv.created_at) <= openingCutMs) {
      fail('invalid_seed', 'Preview ' + pv.preview_id + ' is dated at or before opening entries.');
    }
  }
  for (const ap of data.approvals) {
    if (parseTime(ap.recorded_at) <= openingCutMs) {
      fail('invalid_seed', 'Approval ' + ap.approval_id + ' is dated at or before opening entries.');
    }
  }
  for (const n of data.notifications) {
    if (parseTime(n.created_at) <= openingCutMs) {
      fail('invalid_seed', 'Notification ' + n.notification_id + ' is dated at or before opening entries.');
    }
  }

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
    const re = key === 'preview' ? /^pv-(?:e\d+-)?(\d+)$/ : new RegExp('^' + prefix + '-(\\d+)$');
    for (const id of ids) {
      const m = String(id).match(re);
      if (m && data.counters[key] <= Number(m[1])) {
        fail('invalid_seed', `counters.${key} (${data.counters[key]}) must exceed existing ID ${id}.`);
      }
    }
  }
  if (Array.isArray(data.applied_event_log)) {
    const appliedSet = new Set(data.applied_events);
    for (const entry of data.applied_event_log) {
      checkNotFuture(entry.at, 'applied_event_log ' + entry.event_id);
      if (!appliedSet.has(entry.event_id)) {
        fail('invalid_seed', 'applied_event_log entry ' + entry.event_id + ' is missing from applied_events.');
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
    ...data.previews,
    ...data.approvals,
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
  transferView,
  validateSeed,
  allowOpenPreviewsOnce,
  migrateData,
  migrateState,
  records,
  objects,
  references,
  assetReferences,
};
