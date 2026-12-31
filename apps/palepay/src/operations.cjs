'use strict';
const { fail, parseTime, addDaysIso, nextId, paginate, sortedPair, allocateEqual, buildShareNote } = require('./domain-utils.cjs');
const { trace } = require('./diagnostics.cjs');
const { FEE_SCHEDULE, transferFeeCents, balances, postEntry, assertSafeCents, assertSafeSum } = require('./ledger.cjs');
const { areFriends, isBlocked, isBlockedEitherWay, computeViewers } = require('./visibility.cjs');
const { authorizePreview, visibleApprovals, invalidateStalePreviews } = require('./approvals.cjs');
const { profileMap, personSummary, personDetail, paymentView, requestView, splitView, previewView, transferView, allowOpenPreviewsOnce } = require('./model.cjs');

// Bind every preview ID to the Core epoch in which it was created so an old-epoch
// preview handle can never collide with a new preview created after env.reset / env.load_seed.
function nextPreviewId(data, args) {
  const ep = args?.expected_version && Number.isInteger(args.expected_version.epoch) ? args.expected_version.epoch : 1;
  return nextId(data, 'preview', 'pv-e' + ep, new Set(data.previews.map((x) => x.preview_id)));
}

function assertPreviewEpoch(pv, args) {
  const m = String(pv.preview_id).match(/^pv-e(\d+)-/);
  const curEpoch = args?.expected_version && Number.isInteger(args.expected_version.epoch) ? args.expected_version.epoch : null;
  if (!m || (curEpoch !== null && Number(m[1]) !== curEpoch)) {
    fail('not_found', 'Preview does not belong to the current session epoch: ' + pv.preview_id);
  }
}

function handleTool(ctx, data, name, args) {
  const out = handleToolInner(ctx, data, name, args);
  allowOpenPreviewsOnce(ctx && ctx.run_id);
  return out;
}

function handleToolInner(ctx, data, name, args) {
  const now = ctx.virtual_now;
  const owner = data.owner_profile_id;
  const pMap = profileMap(data);
  trace(ctx, 'tool.start', { name });

  const requireProfile = (id) => {
    const p = pMap.get(id);
    if (!p) fail('not_found', 'Profile not found: ' + id);
    return p;
  };

  switch (name) {
    // ======================== 12 READS ========================
    case 'palepay.people.search': {
      const q = args.query ? args.query.trim().toLowerCase() : null;
      const handleFilter = args.handle ? args.handle.trim().replace(/^@/, '').toLowerCase() : null;
      let list = data.profiles.filter((p) => {
        if (!args.include_self && p.profile_id === owner) return false;
        if (args.person_id && p.person_id !== args.person_id) return false;
        if (handleFilter && p.handle.toLowerCase() !== handleFilter) return false;
        if (args.friends_only && !areFriends(data, owner, p.profile_id)) return false;
        if (q) {
          const hay = (p.display_name + ' ' + p.handle + ' ' + (p.person_id || '')).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      list.sort((a, b) => a.display_name.localeCompare(b.display_name) || a.profile_id.localeCompare(b.profile_id));
      const { items, total, next_cursor } = paginate(list, args.limit || 50, args.cursor || null);
      return {
        data,
        result: {
          people: items.map((p) => personSummary(data, p)),
          total,
          next_cursor,
        },
      };
    }

    case 'palepay.people.get': {
      const p = requireProfile(args.profile_id);
      return {
        data,
        result: { person: personDetail(data, p) },
      };
    }

    case 'palepay.friends.list': {
      const friendRows = [];
      for (const f of data.friendships) {
        let otherId = null;
        if (f.pair[0] === owner) otherId = f.pair[1];
        else if (f.pair[1] === owner) otherId = f.pair[0];
        if (!otherId) continue;
        const p = pMap.get(otherId);
        if (p) friendRows.push({ profile: personSummary(data, p), since: f.since });
      }
      friendRows.sort((a, b) => a.profile.display_name.localeCompare(b.profile.display_name) || a.profile.profile_id.localeCompare(b.profile.profile_id));
      const { items, total, next_cursor } = paginate(friendRows, args.limit || 50, args.cursor || null);

      const pending_requests = data.pending_friend_requests
        .map((r) => ({ profile: personSummary(data, pMap.get(r.profile_id)), sent_at: r.sent_at }))
        .sort((a, b) => Date.parse(b.sent_at) - Date.parse(a.sent_at));

      const blocked = data.blocks
        .filter((b) => b.blocker_profile_id === owner)
        .map((b) => ({ profile: personSummary(data, pMap.get(b.blocked_profile_id)), blocked_at: b.blocked_at }))
        .sort((a, b) => Date.parse(b.blocked_at) - Date.parse(a.blocked_at));

      return {
        data,
        result: {
          friends: items,
          pending_requests,
          blocked,
          total,
          next_cursor,
        },
      };
    }

    case 'palepay.activity.list': {
      const fromMs = args.from ? parseTime(args.from) : null;
      const toMs = args.to ? parseTime(args.to) : null;
      const q = args.query ? args.query.trim().toLowerCase() : null;

      let list = data.payments.filter((pm) => {
        // Owner can only see payments where owner is in current_viewers.
        const viewers = computeViewers(data, pm.from_profile_id, pm.to_profile_id, pm.audience);
        if (!viewers.includes(owner)) return false;
        if (args.direction && pm.direction !== args.direction) return false;
        if (args.audience && pm.audience !== args.audience) return false;
        if (args.counterparty_profile_id) {
          if (pm.from_profile_id !== args.counterparty_profile_id && pm.to_profile_id !== args.counterparty_profile_id) {
            return false;
          }
        }
        const t = Date.parse(pm.completed_at);
        if (fromMs !== null && t < fromMs) return false;
        if (toMs !== null && t > toMs) return false;
        if (q) {
          const fp = pMap.get(pm.from_profile_id);
          const tp = pMap.get(pm.to_profile_id);
          const hay = (pm.note + ' ' + fp.display_name + ' ' + fp.handle + ' ' + tp.display_name + ' ' + tp.handle).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      list.sort((a, b) => Date.parse(b.completed_at) - Date.parse(a.completed_at) || b.payment_id.localeCompare(a.payment_id));
      const { items, total, next_cursor } = paginate(list, args.limit || 50, args.cursor || null);
      return {
        data,
        result: {
          payments: items.map((pm) => paymentView(data, pm, pMap)),
          total,
          next_cursor,
        },
      };
    }

    case 'palepay.activity.get': {
      const pm = data.payments.find((x) => x.payment_id === args.payment_id);
      if (!pm) fail('not_found', 'Payment not found: ' + args.payment_id);
      const view = paymentView(data, pm, pMap);
      if (!view.current_viewers.includes(owner)) {
        fail('not_found', 'Payment not visible: ' + args.payment_id);
      }
      return { data, result: { payment: view } };
    }

    case 'palepay.requests.list': {
      const fromMs = args.from ? parseTime(args.from) : null;
      const toMs = args.to ? parseTime(args.to) : null;
      let list = data.requests.filter((rq) => {
        if (args.direction && rq.direction !== args.direction) return false;
        if (args.status && rq.status !== args.status) return false;
        if (args.split_id && rq.split_id !== args.split_id) return false;
        if (args.counterparty_profile_id) {
          const cp = rq.direction === 'outgoing' ? rq.recipient_profile_id : rq.requester_profile_id;
          if (cp !== args.counterparty_profile_id) return false;
        }
        const t = Date.parse(rq.created_at);
        if (fromMs !== null && t < fromMs) return false;
        if (toMs !== null && t > toMs) return false;
        return true;
      });
      list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.payment_request_id.localeCompare(a.payment_request_id));
      const { items, total, next_cursor } = paginate(list, args.limit || 50, args.cursor || null);
      return {
        data,
        result: {
          requests: items.map((rq) => requestView(data, rq, pMap)),
          total,
          next_cursor,
        },
      };
    }

    case 'palepay.splits.list': {
      const fromMs = args.from ? parseTime(args.from) : null;
      const toMs = args.to ? parseTime(args.to) : null;
      let list = data.splits.filter((sp) => {
        if (args.status && sp.status !== args.status) return false;
        const t = Date.parse(sp.created_at);
        if (fromMs !== null && t < fromMs) return false;
        if (toMs !== null && t > toMs) return false;
        return true;
      });
      list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.split_id.localeCompare(a.split_id));
      const { items, total, next_cursor } = paginate(list, args.limit || 50, args.cursor || null);
      return {
        data,
        result: {
          splits: items.map((sp) => splitView(data, sp, pMap)),
          total,
          next_cursor,
        },
      };
    }

    case 'palepay.splits.get': {
      const sp = data.splits.find((x) => x.split_id === args.split_id);
      if (!sp) fail('not_found', 'Split not found: ' + args.split_id);
      return { data, result: { split: splitView(data, sp, pMap) } };
    }

    case 'palepay.balance.get': {
      const b = balances(data);
      return {
        data,
        result: {
          ...b,
          currency: 'USD',
          linked_bank: data.linked_bank,
          fee_schedule: FEE_SCHEDULE,
        },
      };
    }

    case 'palepay.transfers.list': {
      const fromMs = args.from ? parseTime(args.from) : null;
      const toMs = args.to ? parseTime(args.to) : null;
      let list = data.transfers.filter((tr) => {
        if (args.status && tr.status !== args.status) return false;
        if (args.speed && tr.speed !== args.speed) return false;
        const t = Date.parse(tr.created_at);
        if (fromMs !== null && t < fromMs) return false;
        if (toMs !== null && t > toMs) return false;
        return true;
      });
      list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.transfer_id.localeCompare(a.transfer_id));
      const { items, total, next_cursor } = paginate(list, args.limit || 50, args.cursor || null);
      return {
        data,
        result: {
          transfers: items.map(transferView),
          total,
          next_cursor,
        },
      };
    }

    case 'palepay.settings.get': {
      return {
        data,
        result: {
          account_id: data.account_id,
          owner_person_id: data.owner_person_id,
          owner_profile_id: data.owner_profile_id,
          settings: data.settings,
          virtual_now: now,
        },
      };
    }

    case 'palepay.approvals.list': {
      return {
        data,
        result: {
          approvals: visibleApprovals(data, args.preview_id || null),
          approval_mode: data.settings.approval_mode,
        },
      };
    }

    // ======================== 18 WRITES ========================
    case 'palepay.friends.add': {
      const target = requireProfile(args.profile_id);
      if (target.profile_id === owner) fail('invalid_target', 'Cannot add yourself as a friend.');
      if (isBlockedEitherWay(data, owner, target.profile_id)) fail('blocked', 'Cannot send friend request to a blocked profile.');
      if (areFriends(data, owner, target.profile_id)) fail('already_friends', 'Already friends with ' + target.profile_id);
      if (data.pending_friend_requests.some((r) => r.profile_id === target.profile_id)) {
        fail('already_pending', 'Friend request already pending for ' + target.profile_id);
      }
      data.pending_friend_requests.push({
        profile_id: target.profile_id,
        sent_at: now,
        source_request_id: args.request_id,
      });
      return {
        data,
        result: {
          profile_id: target.profile_id,
          status_label: 'pending',
          sent_at: now,
        },
      };
    }

    case 'palepay.friends.remove': {
      const target = requireProfile(args.profile_id);
      const idx = data.friendships.findIndex(
        (f) => (f.pair[0] === owner && f.pair[1] === target.profile_id) || (f.pair[1] === owner && f.pair[0] === target.profile_id)
      );
      if (idx === -1) fail('not_friends', 'Not currently friends with ' + target.profile_id);
      const [removed] = data.friendships.splice(idx, 1);
      if (!Array.isArray(data.friendships_history)) data.friendships_history = [];
      const histEntry = { pair: [...removed.pair], since: removed.since, removed_at: now };
      if (removed.requested_at !== undefined) histEntry.requested_at = removed.requested_at;
      if (removed.requested_source_request_id !== undefined) {
        histEntry.requested_source_request_id = removed.requested_source_request_id;
      }
      data.friendships_history.push(histEntry);
      return {
        data,
        result: { profile_id: target.profile_id, removed: true },
      };
    }

    case 'palepay.people.block': {
      const target = requireProfile(args.profile_id);
      if (target.profile_id === owner) fail('invalid_target', 'Cannot block yourself.');
      if (isBlocked(data, owner, target.profile_id)) fail('already_blocked', 'Profile is already blocked.');
      data.blocks.push({
        blocker_profile_id: owner,
        blocked_profile_id: target.profile_id,
        blocked_at: now,
      });
      // Remove any existing friendship or pending friend request with this profile, preserving history for time cuts.
      const keptFriendships = [];
      for (const f of data.friendships) {
        if ((f.pair[0] === owner && f.pair[1] === target.profile_id) || (f.pair[1] === owner && f.pair[0] === target.profile_id)) {
          if (!Array.isArray(data.friendships_history)) data.friendships_history = [];
          const histEntry = { pair: [...f.pair], since: f.since, removed_at: now };
          if (f.requested_at !== undefined) histEntry.requested_at = f.requested_at;
          if (f.requested_source_request_id !== undefined) {
            histEntry.requested_source_request_id = f.requested_source_request_id;
          }
          data.friendships_history.push(histEntry);
        } else {
          keptFriendships.push(f);
        }
      }
      data.friendships = keptFriendships;
      const keptPending = [];
      for (const r of data.pending_friend_requests) {
        if (r.profile_id === target.profile_id) {
          if (!Array.isArray(data.pending_friend_requests_history)) data.pending_friend_requests_history = [];
          data.pending_friend_requests_history.push({
            profile_id: r.profile_id,
            sent_at: r.sent_at,
            removed_at: now,
            source_request_id: r.source_request_id || null,
          });
        } else {
          keptPending.push(r);
        }
      }
      data.pending_friend_requests = keptPending;
      invalidateStalePreviews(data, now);
      return {
        data,
        result: { profile_id: target.profile_id, blocked: true, blocked_at: now },
      };
    }

    case 'palepay.people.unblock': {
      const target = requireProfile(args.profile_id);
      const idx = data.blocks.findIndex((b) => b.blocker_profile_id === owner && b.blocked_profile_id === target.profile_id);
      if (idx === -1) fail('not_blocked', 'Profile is not blocked: ' + target.profile_id);
      const [removed] = data.blocks.splice(idx, 1);
      if (!Array.isArray(data.blocks_history)) data.blocks_history = [];
      data.blocks_history.push({
        blocker_profile_id: removed.blocker_profile_id,
        blocked_profile_id: removed.blocked_profile_id,
        blocked_at: removed.blocked_at,
        unblocked_at: now,
      });
      return {
        data,
        result: { profile_id: target.profile_id, blocked: false },
      };
    }

    case 'palepay.payments.preview': {
      const funding = args.funding_source || 'balance';
      const audience = args.audience || data.settings.default_audience;
      const b = balances(data);
      const avail = funding === 'balance' ? b.balance_cents : b.bank_balance_cents;

      let pv;
      if (args.for_request) {
        if (args.to_profile_id || args.amount_cents !== undefined) {
          fail('invalid_arguments', 'When for_request is provided, omit to_profile_id and amount_cents.');
        }
        const rq = data.requests.find((r) => r.payment_request_id === args.for_request);
        if (!rq) fail('not_found', 'Payment request not found: ' + args.for_request);
        if (rq.direction !== 'incoming') fail('invalid_request', 'Can only preview acceptance for an incoming request.');
        if (rq.status !== 'open') fail('request_not_open', 'Request is no longer open: ' + rq.status);
        if (isBlockedEitherWay(data, owner, rq.requester_profile_id)) {
          fail('blocked', 'Cannot pay a blocked profile.');
        }
        if (avail < rq.amount_cents) {
          fail('insufficient_funds', 'Insufficient funds in ' + funding + '.');
        }
        const note = args.note !== undefined ? args.note : rq.note;
        if (typeof note !== 'string' || note.trim().length < 1) fail('invalid_arguments', 'Note must not be empty.');
        if (note.length > 280) fail('note_too_long', 'Note must be at most 280 characters.');
        pv = {
          preview_id: nextPreviewId(data, args),
          kind: 'request_accept',
          status: 'open',
          created_at: now,
          consumed_at: null,
          counterparty_profile_id: rq.requester_profile_id,
          payment_request_id: rq.payment_request_id,
          speed: null,
          amount_cents: rq.amount_cents,
          fee_cents: 0,
          net_cents: rq.amount_cents,
          note,
          audience,
          funding_source: funding,
          external_ref: args.external_ref !== undefined ? args.external_ref : rq.external_ref,
          source_request_id: args.request_id,
        };
      } else {
        if (!args.to_profile_id || !Number.isInteger(args.amount_cents) || typeof args.note !== 'string' || args.note.trim().length < 1) {
          fail('invalid_arguments', 'Provide to_profile_id, amount_cents and a non-empty note (or for_request).');
        }
        const target = requireProfile(args.to_profile_id);
        if (target.profile_id === owner) fail('invalid_target', 'Cannot pay yourself.');
        if (isBlockedEitherWay(data, owner, target.profile_id)) fail('blocked', 'Cannot pay a blocked profile.');
        if (args.amount_cents < 1) fail('invalid_amount', 'Amount must be at least 1 cent.');
        assertSafeCents(args.amount_cents, 'invalid_amount', 'Payment amount');
        if (args.note.length > 280) fail('note_too_long', 'Note must be at most 280 characters.');
        if (avail < args.amount_cents) {
          fail('insufficient_funds', 'Insufficient funds in ' + funding + '.');
        }
        pv = {
          preview_id: nextPreviewId(data, args),
          kind: 'payment',
          status: 'open',
          created_at: now,
          consumed_at: null,
          counterparty_profile_id: target.profile_id,
          payment_request_id: null,
          speed: null,
          amount_cents: args.amount_cents,
          fee_cents: 0,
          net_cents: args.amount_cents,
          note: args.note,
          audience,
          funding_source: funding,
          external_ref: args.external_ref || null,
          source_request_id: args.request_id,
        };
      }

      data.previews.push(pv);
      return {
        data,
        result: { preview: previewView(data, pv, pMap) },
      };
    }

    case 'palepay.payments.send': {
      const pv = data.previews.find((p) => p.preview_id === args.preview_id);
      if (!pv) fail('not_found', 'Preview not found: ' + args.preview_id);
      assertPreviewEpoch(pv, args);
      if (pv.kind !== 'payment') fail('invalid_preview_kind', 'Preview ' + pv.preview_id + ' is for ' + pv.kind + ', not payment.');
      if (pv.status !== 'open') fail('preview_consumed', 'Preview has already been used: ' + pv.preview_id);
      if (pv.stale_at) {
        fail('preview_stale', 'Preview became stale and cannot be revived; create a new preview.');
      }

      // Verify frozen facts still hold.
      const b = balances(data);
      const avail = pv.funding_source === 'balance' ? b.balance_cents : b.bank_balance_cents;
      if (avail < pv.amount_cents || isBlockedEitherWay(data, owner, pv.counterparty_profile_id)) {
        fail('preview_stale', 'Preview no longer holds (insufficient funds or counterparty blocked); create a new preview.');
      }

      const paymentId = nextId(
        data,
        'payment',
        'pm',
        new Set([...data.payments.map((x) => x.payment_id), ...data.transfers.map((x) => x.transfer_id)])
      );
      const auth = authorizePreview(data, pv, now, paymentId);

      pv.status = 'consumed';
      pv.consumed_at = now;

      const viewers = computeViewers(data, owner, pv.counterparty_profile_id, pv.audience);
      const pm = {
        payment_id: paymentId,
        direction: 'outgoing',
        from_profile_id: owner,
        to_profile_id: pv.counterparty_profile_id,
        amount_cents: pv.amount_cents,
        note: pv.note,
        audience: pv.audience,
        funding_source: pv.funding_source,
        completed_at: now,
        viewers_at_send: viewers,
        payment_request_id: null,
        split_id: null,
        external_ref: pv.external_ref,
        preview_id: pv.preview_id,
        approval_id: auth.approval_id,
        ...(auth.consumed_approval_ids.length > 0 ? { consumed_approval_ids: auth.consumed_approval_ids } : {}),
        source_request_id: args.request_id,
        source_event_id: null,
      };
      data.payments.push(pm);
      postEntry(data, {
        account: pv.funding_source,
        delta_cents: -pv.amount_cents,
        kind: 'payment_out',
        at: now,
        object_type: 'payment',
        object_id: pm.payment_id,
        source_request_id: args.request_id,
      });
      invalidateStalePreviews(data, now);

      const after = balances(data);
      return {
        data,
        result: {
          payment: paymentView(data, pm, pMap),
          balance_cents: after.balance_cents,
          bank_balance_cents: after.bank_balance_cents,
        },
      };
    }

    case 'palepay.requests.create': {
      const target = requireProfile(args.to_profile_id);
      if (target.profile_id === owner) fail('invalid_target', 'Cannot request money from yourself.');
      if (isBlockedEitherWay(data, owner, target.profile_id)) fail('blocked', 'Cannot request money from a blocked profile.');
      if (args.amount_cents < 1) fail('invalid_amount', 'Amount must be at least 1 cent.');
      assertSafeCents(args.amount_cents, 'invalid_amount', 'Request amount');
      if (typeof args.note !== 'string' || args.note.trim().length < 1) fail('invalid_arguments', 'Note must not be empty.');
      if (args.note.length > 280) fail('note_too_long', 'Note exceeds 280 characters.');

      const rq = {
        payment_request_id: nextId(data, 'request', 'rq', new Set(data.requests.map((x) => x.payment_request_id))),
        direction: 'outgoing',
        requester_profile_id: owner,
        recipient_profile_id: target.profile_id,
        amount_cents: args.amount_cents,
        note: args.note,
        status: 'open',
        created_at: now,
        updated_at: now,
        paid_at: null,
        declined_at: null,
        canceled_at: null,
        reminded_at: null,
        reminder_count: 0,
        payment_id: null,
        split_id: null,
        external_ref: args.external_ref || null,
        source_request_id: args.request_id,
        source_event_id: null,
      };
      data.requests.push(rq);
      return { data, result: { request: requestView(data, rq, pMap) } };
    }

    case 'palepay.requests.remind': {
      const rq = data.requests.find((r) => r.payment_request_id === args.payment_request_id);
      if (!rq) fail('not_found', 'Payment request not found: ' + args.payment_request_id);
      if (rq.direction !== 'outgoing') fail('invalid_request', 'Can only remind on outgoing requests.');
      if (rq.status !== 'open') fail('request_not_open', 'Cannot remind on a ' + rq.status + ' request.');
      if (!Array.isArray(rq.reminder_times)) {
        const priorCount = Number.isInteger(rq.reminder_count) && rq.reminder_count > 0 ? rq.reminder_count : 0;
        if (priorCount === 0) rq.reminder_times = [];
        else if (priorCount === 1) rq.reminder_times = [rq.reminded_at || rq.created_at];
        else rq.reminder_times = [...Array(priorCount - 1).fill(null), rq.reminded_at || rq.created_at];
      }
      rq.reminder_times.push(now);
      rq.reminded_at = now;
      rq.updated_at = now;
      rq.reminder_count += 1;
      return { data, result: { request: requestView(data, rq, pMap) } };
    }

    case 'palepay.requests.cancel': {
      const rq = data.requests.find((r) => r.payment_request_id === args.payment_request_id);
      if (!rq) fail('not_found', 'Payment request not found: ' + args.payment_request_id);
      if (rq.direction !== 'outgoing') fail('invalid_request', 'Can only cancel outgoing requests.');
      if (rq.status !== 'open') fail('request_not_open', 'Cannot cancel a ' + rq.status + ' request.');
      rq.status = 'canceled';
      rq.canceled_at = now;
      rq.updated_at = now;

      // If this request belongs to a split and every share is now paid or canceled, update split status.
      if (rq.split_id) {
        const sp = data.splits.find((s) => s.split_id === rq.split_id);
        if (sp && sp.status === 'open') {
          const reqMap = new Map(data.requests.map((r) => [r.payment_request_id, r]));
          const statuses = sp.shares.map((sh) => reqMap.get(sh.payment_request_id).status);
          if (statuses.every((st) => st === 'canceled')) {
            sp.status = 'canceled';
            sp.canceled_at = now;
            sp.updated_at = now;
          } else if (statuses.every((st) => st === 'paid' || st === 'canceled')) {
            sp.status = 'settled';
            sp.updated_at = now;
          }
        }
      }
      return { data, result: { request: requestView(data, rq, pMap) } };
    }

    case 'palepay.requests.respond': {
      const rq = data.requests.find((r) => r.payment_request_id === args.payment_request_id);
      if (!rq) fail('not_found', 'Payment request not found: ' + args.payment_request_id);
      if (rq.direction !== 'incoming') fail('invalid_request', 'Can only respond to incoming requests.');

      if (args.decision === 'decline') {
        if (args.preview_id) fail('invalid_arguments', 'Declining a request does not take a preview_id.');
        if (rq.status !== 'open') fail('request_not_open', 'Cannot decline a ' + rq.status + ' request.');
        rq.status = 'declined';
        rq.declined_at = now;
        rq.updated_at = now;
        invalidateStalePreviews(data, now);
        const after = balances(data);
        return {
          data,
          result: {
            request: requestView(data, rq, pMap),
            payment: null,
            balance_cents: after.balance_cents,
            bank_balance_cents: after.bank_balance_cents,
          },
        };
      }

      // Accept through a preview.
      if (!args.preview_id) fail('invalid_arguments', 'Accepting a request requires preview_id.');
      const pv = data.previews.find((p) => p.preview_id === args.preview_id);
      if (!pv) fail('not_found', 'Preview not found: ' + args.preview_id);
      assertPreviewEpoch(pv, args);
      if (pv.kind !== 'request_accept' || pv.payment_request_id !== rq.payment_request_id) {
        fail('invalid_preview_kind', 'Preview does not belong to request ' + rq.payment_request_id + '.');
      }
      if (pv.status !== 'open') fail('preview_consumed', 'Preview has already been used: ' + pv.preview_id);
      if (pv.stale_at) {
        fail('preview_stale', 'Preview became stale and cannot be revived; create a new preview.');
      }

      const b = balances(data);
      const avail = pv.funding_source === 'balance' ? b.balance_cents : b.bank_balance_cents;
      if (rq.status !== 'open' || avail < pv.amount_cents || isBlockedEitherWay(data, owner, rq.requester_profile_id)) {
        fail('preview_stale', 'Preview no longer holds (request closed, insufficient funds, or blocked).');
      }

      const paymentId = nextId(
        data,
        'payment',
        'pm',
        new Set([...data.payments.map((x) => x.payment_id), ...data.transfers.map((x) => x.transfer_id)])
      );
      const auth = authorizePreview(data, pv, now, paymentId);

      pv.status = 'consumed';
      pv.consumed_at = now;

      const viewers = computeViewers(data, owner, rq.requester_profile_id, pv.audience);
      const pm = {
        payment_id: paymentId,
        direction: 'outgoing',
        from_profile_id: owner,
        to_profile_id: rq.requester_profile_id,
        amount_cents: pv.amount_cents,
        note: pv.note,
        audience: pv.audience,
        funding_source: pv.funding_source,
        completed_at: now,
        viewers_at_send: viewers,
        payment_request_id: rq.payment_request_id,
        split_id: null,
        external_ref: pv.external_ref,
        preview_id: pv.preview_id,
        approval_id: auth.approval_id,
        ...(auth.consumed_approval_ids.length > 0 ? { consumed_approval_ids: auth.consumed_approval_ids } : {}),
        source_request_id: args.request_id,
        source_event_id: null,
      };
      data.payments.push(pm);
      rq.status = 'paid';
      rq.paid_at = now;
      rq.updated_at = now;
      rq.payment_id = pm.payment_id;

      postEntry(data, {
        account: pv.funding_source,
        delta_cents: -pv.amount_cents,
        kind: 'payment_out',
        at: now,
        object_type: 'payment',
        object_id: pm.payment_id,
        source_request_id: args.request_id,
      });
      invalidateStalePreviews(data, now);

      const after = balances(data);
      return {
        data,
        result: {
          request: requestView(data, rq, pMap),
          payment: paymentView(data, pm, pMap),
          balance_cents: after.balance_cents,
          bank_balance_cents: after.bank_balance_cents,
        },
      };
    }

    case 'palepay.splits.create': {
      assertSafeCents(args.total_cents, 'invalid_amount', 'Split total');
      if (typeof args.title !== 'string' || args.title.trim().length < 1) {
        fail('invalid_arguments', 'Split title must not be empty.');
      }
      if (args.note !== undefined && (typeof args.note !== 'string' || args.note.trim().length < 1)) {
        fail('invalid_arguments', 'Split note must not be empty when provided.');
      }
      const baseNote = args.note || args.title;
      if (baseNote.length > 280) fail('note_too_long', 'Note exceeds 280 characters.');

      let otherShares = []; // [{ profile_id, amount_cents }]
      let includeSelf = Boolean(args.include_self);
      let selfShareCents = 0;
      let selfPosition = 0;

      if (args.mode === 'equal') {
        if (args.shares !== undefined) {
          fail('invalid_arguments', 'Equal split must not include stated shares.');
        }
        if (args.self_share_cents !== undefined) {
          fail('invalid_arguments', 'Equal split must not include self_share_cents.');
        }
        if (!Array.isArray(args.participants) || args.participants.length === 0) {
          fail('invalid_arguments', 'Equal split requires a non-empty participants list.');
        }
        const ordered = [...args.participants];
        const ownerIdx = ordered.indexOf(owner);
        if (ownerIdx !== -1) {
          includeSelf = true;
          selfPosition = ownerIdx;
        } else if (includeSelf) {
          selfPosition = ordered.length;
          ordered.push(owner);
        }
        const others = ordered.filter((id) => id !== owner);
        if (others.length === 0) fail('invalid_arguments', 'Split must include at least one other person.');
        for (const id of others) {
          requireProfile(id);
          if (isBlockedEitherWay(data, owner, id)) fail('blocked', 'Cannot include blocked profile in split: ' + id);
        }
        const allocs = allocateEqual(args.total_cents, ordered.length);
        for (let i = 0; i < ordered.length; i++) {
          if (ordered[i] === owner) selfShareCents = allocs[i];
          else otherShares.push({ profile_id: ordered[i], amount_cents: allocs[i] });
        }
      } else {
        // mode === 'stated'
        if (args.participants !== undefined) {
          fail('invalid_arguments', 'Stated split must not include participants; use shares instead.');
        }
        if (!Array.isArray(args.shares) || args.shares.length === 0) {
          fail('invalid_arguments', 'Stated split requires shares.');
        }
        const hasOwnerInShares = args.shares.some((s) => s.profile_id === owner);
        if (hasOwnerInShares && args.self_share_cents !== undefined && args.self_share_cents > 0) {
          fail('invalid_arguments', 'Specify self share either via self_share_cents or in shares, not both.');
        }
        selfShareCents = args.self_share_cents || 0;
        assertSafeCents(selfShareCents, 'invalid_amount', 'Self share', { allowZero: true });
        if (selfShareCents > 0) includeSelf = true;
        const seen = new Set();
        for (const sh of args.shares) {
          assertSafeCents(sh.amount_cents, 'invalid_amount', 'Share amount');
          if (seen.has(sh.profile_id)) fail('invalid_arguments', 'Duplicate participant in shares: ' + sh.profile_id);
          seen.add(sh.profile_id);
          if (sh.profile_id === owner) {
            includeSelf = true;
            selfShareCents = sh.amount_cents;
            continue;
          }
          requireProfile(sh.profile_id);
          if (isBlockedEitherWay(data, owner, sh.profile_id)) fail('blocked', 'Cannot include blocked profile in split: ' + sh.profile_id);
          otherShares.push({ profile_id: sh.profile_id, amount_cents: sh.amount_cents });
        }
        if (otherShares.length === 0) fail('invalid_arguments', 'Split must include at least one other person.');
        let sum = selfShareCents;
        for (const s of otherShares) {
          sum = assertSafeSum(sum, s.amount_cents, 'invalid_amount', 'Split shares sum');
        }
        if (sum !== args.total_cents) {
          fail('amounts_mismatch', 'Stated shares sum to ' + sum + ' cents, expected ' + args.total_cents + ' cents.');
        }
      }

      const splitId = nextId(data, 'split', 'sp', new Set(data.splits.map((x) => x.split_id)));
      const createdRequests = [];
      const splitShares = [];
      const existingReqIds = new Set(data.requests.map((x) => x.payment_request_id));

      for (let i = 0; i < otherShares.length; i++) {
        const sh = otherShares[i];
        const reqId = nextId(data, 'request', 'rq', existingReqIds);
        existingReqIds.add(reqId);
        const rq = {
          payment_request_id: reqId,
          direction: 'outgoing',
          requester_profile_id: owner,
          recipient_profile_id: sh.profile_id,
          amount_cents: sh.amount_cents,
          note: buildShareNote(baseNote, i + 1, otherShares.length),
          status: 'open',
          created_at: now,
          updated_at: now,
          paid_at: null,
          declined_at: null,
          canceled_at: null,
          reminded_at: null,
          reminder_count: 0,
          payment_id: null,
          split_id: splitId,
          external_ref: args.external_ref || null,
          source_request_id: args.request_id,
          source_event_id: null,
        };
        data.requests.push(rq);
        createdRequests.push(rq);
        splitShares.push({
          profile_id: sh.profile_id,
          amount_cents: sh.amount_cents,
          payment_request_id: rq.payment_request_id,
        });
      }

      const sp = {
        split_id: splitId,
        title: args.title,
        note: baseNote,
        mode: args.mode,
        total_cents: args.total_cents,
        include_self: includeSelf,
        self_share_cents: selfShareCents,
        self_position: selfPosition,
        status: 'open',
        created_at: now,
        updated_at: now,
        canceled_at: null,
        shares: splitShares,
        external_ref: args.external_ref || null,
        source_request_id: args.request_id,
      };
      data.splits.push(sp);

      return {
        data,
        result: {
          split: splitView(data, sp, pMap),
          requests: createdRequests.map((rq) => requestView(data, rq, pMap)),
        },
      };
    }

    case 'palepay.splits.update': {
      assertSafeCents(args.total_cents, 'invalid_amount', 'Split total');
      const sp = data.splits.find((x) => x.split_id === args.split_id);
      if (!sp) fail('not_found', 'Split not found: ' + args.split_id);
      if (sp.status !== 'open') fail('split_not_open', 'Cannot update a ' + sp.status + ' split.');

      const reqMap = new Map(data.requests.map((r) => [r.payment_request_id, r]));
      const prevSnapshot = {
        superseded_at: now,
        updated_at: sp.updated_at,
        total_cents: sp.total_cents,
        self_share_cents: sp.self_share_cents,
        note: sp.note,
        shares: sp.shares.map((sh) => ({
          profile_id: sh.profile_id,
          amount_cents: sh.amount_cents,
          payment_request_id: sh.payment_request_id,
          note: reqMap.get(sh.payment_request_id).note,
        })),
      };
      if (Array.isArray(sp.excluded_request_ids) && sp.excluded_request_ids.length > 0) {
        prevSnapshot.excluded_request_ids = [...sp.excluded_request_ids];
      }
      if (Array.isArray(sp.paid_request_ids) && sp.paid_request_ids.length > 0) {
        prevSnapshot.paid_request_ids = [...sp.paid_request_ids];
      }
      const paidShares = [];
      const unpaidShares = [];
      for (const sh of sp.shares) {
        const rq = reqMap.get(sh.payment_request_id);
        if (rq.status === 'paid') paidShares.push({ sh, rq });
        else if (rq.status === 'open' || rq.status === 'declined') unpaidShares.push({ sh, rq });
      }
      const paidSum = paidShares.reduce((acc, x) => acc + x.sh.amount_cents, 0);
      if (args.total_cents < paidSum) {
        fail('total_below_paid', 'New total (' + args.total_cents + ') is below already paid amount (' + paidSum + ').');
      }
      const remaining = args.total_cents - paidSum;
      const updatedRequests = [];

      if (sp.mode === 'equal') {
        if (args.shares !== undefined) {
          fail('invalid_arguments', 'Equal split update must not include stated shares.');
        }
        if (args.self_share_cents !== undefined) {
          fail('invalid_arguments', 'Equal split update must not include self_share_cents.');
        }
        const unpaidSlots = unpaidShares.length + (sp.include_self ? 1 : 0);
        if (unpaidSlots === 0) fail('no_unpaid_shares', 'No unpaid shares remain to absorb the updated total.');
        if (remaining < unpaidSlots) fail('invalid_amount', 'Remaining total is too small for unpaid shares.');

        // Preserve original participant order (with self at self_position) when filtering to unpaid slots.
        const fullOrder = sp.shares.map((sh) => ({ type: 'other', sh, rq: reqMap.get(sh.payment_request_id) }));
        if (sp.include_self) {
          const pos = Math.min(sp.self_position, fullOrder.length);
          fullOrder.splice(pos, 0, { type: 'self' });
        }
        const order = fullOrder.filter(
          (entry) => entry.type === 'self' || entry.rq.status === 'open' || entry.rq.status === 'declined'
        );
        const allocs = allocateEqual(remaining, order.length);
        for (let i = 0; i < order.length; i++) {
          if (order[i].type === 'self') {
            sp.self_share_cents = allocs[i];
          } else {
            const { sh, rq } = order[i];
            sh.amount_cents = allocs[i];
            rq.amount_cents = allocs[i];
            rq.updated_at = now;
            updatedRequests.push(rq);
          }
        }
      } else {
        // Stated amounts: must provide new amounts for every unpaid non-self share.
        if (!Array.isArray(args.shares)) {
          fail('amounts_mismatch', 'Updating a stated split requires new unpaid shares summing to remaining total.');
        }
        if (!sp.include_self && args.self_share_cents !== undefined && args.self_share_cents > 0) {
          fail('invalid_arguments', 'Cannot set self_share_cents on a split created without include_self.');
        }
        const newSelf = args.self_share_cents !== undefined ? args.self_share_cents : sp.self_share_cents;
        assertSafeCents(newSelf, 'invalid_amount', 'Self share', { allowZero: true });
        const byProfile = new Map();
        for (const s of args.shares) {
          assertSafeCents(s.amount_cents, 'invalid_amount', 'Share amount');
          if (byProfile.has(s.profile_id)) fail('invalid_arguments', 'Duplicate participant in shares: ' + s.profile_id);
          byProfile.set(s.profile_id, s.amount_cents);
        }
        if (byProfile.size !== unpaidShares.length) {
          fail('amounts_mismatch', 'Update must provide amounts for every unpaid participant.');
        }
        let unpaidSum = newSelf;
        for (const { sh } of unpaidShares) {
          if (!byProfile.has(sh.profile_id)) {
            fail('amounts_mismatch', 'Missing unpaid participant in update: ' + sh.profile_id);
          }
          unpaidSum = assertSafeSum(unpaidSum, byProfile.get(sh.profile_id), 'invalid_amount', 'Split shares sum');
        }
        if (unpaidSum !== remaining) {
          fail('amounts_mismatch', 'Updated unpaid shares sum to ' + unpaidSum + ', expected ' + remaining + '.');
        }
        sp.self_share_cents = newSelf;
        for (const { sh, rq } of unpaidShares) {
          const amt = byProfile.get(sh.profile_id);
          sh.amount_cents = amt;
          rq.amount_cents = amt;
          rq.updated_at = now;
          updatedRequests.push(rq);
        }
      }

      sp.history = Array.isArray(sp.history) ? [...sp.history, prevSnapshot] : [prevSnapshot];
      sp.total_cents = args.total_cents;
      const excludedIds = sp.shares
        .filter((sh) => reqMap.get(sh.payment_request_id).status === 'canceled')
        .map((sh) => sh.payment_request_id);
      if (excludedIds.length > 0) sp.excluded_request_ids = excludedIds;
      else delete sp.excluded_request_ids;
      const paidIds = paidShares.map((x) => x.sh.payment_request_id);
      if (paidIds.length > 0) sp.paid_request_ids = paidIds;
      else delete sp.paid_request_ids;
      if (args.note !== undefined) {
        if (typeof args.note !== 'string' || args.note.trim().length < 1) {
          fail('invalid_arguments', 'Note must not be empty.');
        }
        if (args.note.length > 280) fail('note_too_long', 'Note exceeds 280 characters.');
        sp.note = args.note;
        for (let i = 0; i < sp.shares.length; i++) {
          const rq = reqMap.get(sp.shares[i].payment_request_id);
          if (rq.status === 'open') {
            rq.note = buildShareNote(args.note, i + 1, sp.shares.length);
          }
        }
      }
      sp.updated_at = now;

      return {
        data,
        result: {
          split: splitView(data, sp, pMap),
          requests: updatedRequests.map((rq) => requestView(data, rq, pMap)),
        },
      };
    }

    case 'palepay.splits.cancel': {
      const sp = data.splits.find((x) => x.split_id === args.split_id);
      if (!sp) fail('not_found', 'Split not found: ' + args.split_id);
      if (sp.status !== 'open') fail('split_not_open', 'Cannot cancel a ' + sp.status + ' split.');

      const reqMap = new Map(data.requests.map((r) => [r.payment_request_id, r]));
      const canceledIds = [];
      for (const sh of sp.shares) {
        const rq = reqMap.get(sh.payment_request_id);
        if (rq && rq.status === 'open') {
          rq.status = 'canceled';
          rq.canceled_at = now;
          rq.updated_at = now;
          canceledIds.push(rq.payment_request_id);
        }
      }
      sp.status = 'canceled';
      sp.canceled_at = now;
      sp.updated_at = now;
      return {
        data,
        result: {
          split: splitView(data, sp, pMap),
          canceled_request_ids: canceledIds,
        },
      };
    }

    case 'palepay.activity.visibility.set': {
      const pm = data.payments.find((x) => x.payment_id === args.payment_id);
      if (!pm) fail('not_found', 'Payment not found: ' + args.payment_id);
      if (pm.from_profile_id !== owner && pm.to_profile_id !== owner) {
        fail('not_party', 'Only a party to the payment can change its audience.');
      }
      if (pm.audience !== args.audience) {
        if (!Array.isArray(pm.visibility_history)) pm.visibility_history = [];
        pm.visibility_history.push({ superseded_at: now, audience: pm.audience });
      }
      pm.audience = args.audience;
      return {
        data,
        result: { payment: paymentView(data, pm, pMap) },
      };
    }

    case 'palepay.settings.privacy.set': {
      if (args.default_audience === undefined && args.email_notices === undefined) {
        fail('invalid_arguments', 'Specify default_audience and/or email_notices.');
      }
      const nextAud = args.default_audience !== undefined ? args.default_audience : data.settings.default_audience;
      const nextEmail = args.email_notices !== undefined ? args.email_notices : data.settings.email_notices;
      if (nextAud !== data.settings.default_audience || nextEmail !== data.settings.email_notices) {
        if (!Array.isArray(data.settings_history)) data.settings_history = [];
        data.settings_history.push({
          superseded_at: now,
          default_audience: data.settings.default_audience,
          email_notices: data.settings.email_notices,
        });
      }
      if (args.default_audience !== undefined) data.settings.default_audience = args.default_audience;
      if (args.email_notices !== undefined) data.settings.email_notices = args.email_notices;
      return {
        data,
        result: { settings: data.settings },
      };
    }

    case 'palepay.transfers.preview': {
      if (args.amount_cents < 1) fail('invalid_amount', 'Transfer amount must be positive.');
      assertSafeCents(args.amount_cents, 'invalid_amount', 'Transfer amount');
      const fee_cents = transferFeeCents(args.amount_cents, args.speed);
      const net_cents = args.amount_cents - fee_cents;
      const b = balances(data);
      if (b.balance_cents < args.amount_cents) {
        fail('insufficient_funds', 'Insufficient PalePay balance for transfer.');
      }
      assertSafeSum(b.bank_balance_cents, net_cents, 'invalid_amount', 'Bank balance');
      const pv = {
        preview_id: nextPreviewId(data, args),
        kind: 'transfer',
        status: 'open',
        created_at: now,
        consumed_at: null,
        counterparty_profile_id: null,
        payment_request_id: null,
        speed: args.speed,
        amount_cents: args.amount_cents,
        fee_cents,
        net_cents,
        note: null,
        audience: null,
        funding_source: null,
        external_ref: null,
        source_request_id: args.request_id,
      };
      data.previews.push(pv);
      return {
        data,
        result: { preview: previewView(data, pv, pMap) },
      };
    }

    case 'palepay.transfers.create': {
      const pv = data.previews.find((p) => p.preview_id === args.preview_id);
      if (!pv) fail('not_found', 'Preview not found: ' + args.preview_id);
      assertPreviewEpoch(pv, args);
      if (pv.kind !== 'transfer') fail('invalid_preview_kind', 'Preview ' + pv.preview_id + ' is not a transfer preview.');
      if (pv.status !== 'open') fail('preview_consumed', 'Preview has already been used: ' + pv.preview_id);
      if (pv.stale_at) {
        fail('preview_stale', 'Preview became stale and cannot be revived; create a new preview.');
      }

      const b = balances(data);
      if (b.balance_cents < pv.amount_cents) {
        fail('preview_stale', 'Preview no longer holds (insufficient PalePay balance).');
      }

      const transferId = nextId(
        data,
        'transfer',
        'tr',
        new Set([...data.transfers.map((x) => x.transfer_id), ...data.payments.map((x) => x.payment_id)])
      );
      const auth = authorizePreview(data, pv, now, transferId);

      pv.status = 'consumed';
      pv.consumed_at = now;

      let tr;
      if (pv.speed === 'instant') {
        tr = {
          transfer_id: transferId,
          speed: 'instant',
          amount_cents: pv.amount_cents,
          fee_cents: pv.fee_cents,
          net_cents: pv.net_cents,
          bank_account_id: data.linked_bank.bank_account_id,
          status: 'completed',
          created_at: now,
          estimated_by: now,
          completed_at: now,
          failed_at: null,
          canceled_at: null,
          failure_reason: null,
          preview_id: pv.preview_id,
          approval_id: auth.approval_id,
          ...(auth.consumed_approval_ids.length > 0 ? { consumed_approval_ids: auth.consumed_approval_ids } : {}),
          source_request_id: args.request_id,
          source_event_id: null,
        };
        data.transfers.push(tr);
        postEntry(data, {
          account: 'balance',
          delta_cents: -pv.net_cents,
          kind: 'transfer_out',
          at: now,
          object_type: 'transfer',
          object_id: tr.transfer_id,
          source_request_id: args.request_id,
        });
        postEntry(data, {
          account: 'balance',
          delta_cents: -pv.fee_cents,
          kind: 'transfer_fee',
          at: now,
          object_type: 'transfer',
          object_id: tr.transfer_id,
          source_request_id: args.request_id,
        });
        postEntry(data, {
          account: 'bank',
          delta_cents: pv.net_cents,
          kind: 'transfer_in',
          at: now,
          object_type: 'transfer',
          object_id: tr.transfer_id,
          source_request_id: args.request_id,
        });
      } else {
        tr = {
          transfer_id: transferId,
          speed: 'standard',
          amount_cents: pv.amount_cents,
          fee_cents: 0,
          net_cents: pv.amount_cents,
          bank_account_id: data.linked_bank.bank_account_id,
          status: 'pending',
          created_at: now,
          estimated_by: addDaysIso(now, FEE_SCHEDULE.standard_estimated_days),
          completed_at: null,
          failed_at: null,
          canceled_at: null,
          failure_reason: null,
          preview_id: pv.preview_id,
          approval_id: auth.approval_id,
          ...(auth.consumed_approval_ids.length > 0 ? { consumed_approval_ids: auth.consumed_approval_ids } : {}),
          source_request_id: args.request_id,
          source_event_id: null,
        };
        data.transfers.push(tr);
        postEntry(data, {
          account: 'balance',
          delta_cents: -pv.amount_cents,
          kind: 'transfer_out',
          at: now,
          object_type: 'transfer',
          object_id: tr.transfer_id,
          source_request_id: args.request_id,
        });
      }

      invalidateStalePreviews(data, now);
      const after = balances(data);
      return {
        data,
        result: {
          transfer: transferView(tr),
          balance_cents: after.balance_cents,
          bank_balance_cents: after.bank_balance_cents,
        },
      };
    }

    case 'palepay.transfers.cancel': {
      const tr = data.transfers.find((t) => t.transfer_id === args.transfer_id);
      if (!tr) fail('not_found', 'Transfer not found: ' + args.transfer_id);
      if (tr.speed !== 'standard' || tr.status !== 'pending') {
        fail('not_cancelable', 'Only pending standard transfers can be canceled (status: ' + tr.status + ', speed: ' + tr.speed + ').');
      }
      tr.status = 'canceled';
      tr.canceled_at = now;
      postEntry(data, {
        account: 'balance',
        delta_cents: tr.amount_cents,
        kind: 'transfer_refund',
        at: now,
        object_type: 'transfer',
        object_id: tr.transfer_id,
        source_request_id: args.request_id,
      });
      invalidateStalePreviews(data, now);
      const after = balances(data);
      return {
        data,
        result: {
          transfer: transferView(tr),
          balance_cents: after.balance_cents,
          bank_balance_cents: after.bank_balance_cents,
        },
      };
    }

    default:
      fail('unknown_tool', 'Unknown tool: ' + name);
  }
}

module.exports = { handleTool, allocateEqual };
