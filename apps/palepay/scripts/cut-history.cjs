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
const { migrateData } = require('../src/model.cjs');

function cutHistory(seed, cutIso) {
  if (!seed || seed.history_version !== 2) {
    throw new Error(
      'Cannot cut history on a legacy PalePay dataset exported without complete mutation history (missing history_version: 2).'
    );
  }
  const cutMs = parseTime(cutIso);
  const out = migrateData(copy(seed));

  // Restore pre-cut privacy and notification settings when modified after cut.
  if (Array.isArray(out.settings_history) && out.settings_history.length > 0) {
    const futureSnaps = out.settings_history
      .filter((h) => parseTime(h.superseded_at) > cutMs)
      .sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at));
    const keptHist = out.settings_history
      .filter((h) => parseTime(h.superseded_at) <= cutMs)
      .sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at));
    if (futureSnaps.length > 0) {
      out.settings.default_audience = futureSnaps[0].default_audience;
      out.settings.email_notices = futureSnaps[0].email_notices;
    }
    if (keptHist.length > 0) out.settings_history = keptHist;
    else delete out.settings_history;
  }

  // Profiles, friendships, blocks, pending friend requests created at or before cut.
  out.profiles = out.profiles
    .filter((p) => parseTime(p.joined_at) <= cutMs)
    .map((p) => {
      const prof = copy(p);
      if (Array.isArray(prof.profile_history) && prof.profile_history.length > 0) {
        const futureSnaps = prof.profile_history
          .filter((h) => parseTime(h.superseded_at) > cutMs)
          .sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at));
        const keptHist = prof.profile_history
          .filter((h) => parseTime(h.superseded_at) <= cutMs)
          .sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at));
        if (futureSnaps.length > 0) {
          prof.display_name = futureSnaps[0].display_name;
          prof.handle = futureSnaps[0].handle;
        }
        if (keptHist.length > 0) prof.profile_history = keptHist;
        else delete prof.profile_history;
      }
      return prof;
    });
  const keptProfiles = new Set(out.profiles.map((p) => p.profile_id));
  const restoredPending = [];
  const friendByKey = new Map();
  const pairKey = (pair) => (pair[0] < pair[1] ? pair[0] + '|' + pair[1] : pair[1] + '|' + pair[0]);
  for (const f of out.friendships) {
    if (!keptProfiles.has(f.pair[0]) || !keptProfiles.has(f.pair[1])) continue;
    if (parseTime(f.since) <= cutMs) {
      friendByKey.set(pairKey(f.pair), f);
    } else if (f.requested_at && parseTime(f.requested_at) <= cutMs) {
      const otherId = f.pair[0] === out.owner_profile_id ? f.pair[1] : f.pair[1] === out.owner_profile_id ? f.pair[0] : null;
      if (otherId) {
        restoredPending.push({
          profile_id: otherId,
          sent_at: f.requested_at,
          source_request_id: f.requested_source_request_id || null,
        });
      }
    }
  }
  if (Array.isArray(out.friendships_history)) {
    const keptFriendHist = [];
    for (const fh of out.friendships_history) {
      if (!keptProfiles.has(fh.pair[0]) || !keptProfiles.has(fh.pair[1])) continue;
      const sMs = parseTime(fh.since);
      const rMs = parseTime(fh.removed_at);
      if (rMs <= cutMs) {
        keptFriendHist.push(fh);
      } else if (sMs <= cutMs && rMs > cutMs) {
        const key = pairKey(fh.pair);
        if (!friendByKey.has(key)) {
          const restored = { pair: copy(fh.pair), since: fh.since };
          if (fh.requested_at !== undefined) restored.requested_at = fh.requested_at;
          if (fh.requested_source_request_id !== undefined) {
            restored.requested_source_request_id = fh.requested_source_request_id;
          }
          friendByKey.set(key, restored);
        }
      } else if (sMs > cutMs && fh.requested_at && parseTime(fh.requested_at) <= cutMs) {
        const otherId = fh.pair[0] === out.owner_profile_id ? fh.pair[1] : fh.pair[1] === out.owner_profile_id ? fh.pair[0] : null;
        if (otherId) {
          restoredPending.push({
            profile_id: otherId,
            sent_at: fh.requested_at,
            source_request_id: fh.requested_source_request_id || null,
          });
        }
      }
    }
    if (keptFriendHist.length > 0) out.friendships_history = keptFriendHist;
    else delete out.friendships_history;
  }
  out.friendships = [...friendByKey.values()];

  const blockByKey = new Map();
  for (const b of out.blocks) {
    if (parseTime(b.blocked_at) <= cutMs && keptProfiles.has(b.blocker_profile_id) && keptProfiles.has(b.blocked_profile_id)) {
      blockByKey.set(b.blocker_profile_id + '>' + b.blocked_profile_id, b);
    }
  }
  if (Array.isArray(out.blocks_history)) {
    const keptBlockHist = [];
    for (const bh of out.blocks_history) {
      if (!keptProfiles.has(bh.blocker_profile_id) || !keptProfiles.has(bh.blocked_profile_id)) continue;
      const bMs = parseTime(bh.blocked_at);
      const uMs = parseTime(bh.unblocked_at);
      if (uMs <= cutMs) {
        keptBlockHist.push(bh);
      } else if (bMs <= cutMs && uMs > cutMs) {
        const key = bh.blocker_profile_id + '>' + bh.blocked_profile_id;
        if (!blockByKey.has(key)) {
          blockByKey.set(key, {
            blocker_profile_id: bh.blocker_profile_id,
            blocked_profile_id: bh.blocked_profile_id,
            blocked_at: bh.blocked_at,
          });
        }
      }
    }
    if (keptBlockHist.length > 0) out.blocks_history = keptBlockHist;
    else delete out.blocks_history;
  }
  out.blocks = [...blockByKey.values()];

  if (Array.isArray(out.pending_friend_requests_history)) {
    const keptPendingHist = [];
    for (const ph of out.pending_friend_requests_history) {
      if (!keptProfiles.has(ph.profile_id)) continue;
      const sMs = parseTime(ph.sent_at);
      const rMs = parseTime(ph.removed_at);
      if (rMs <= cutMs) {
        keptPendingHist.push(ph);
      } else if (sMs <= cutMs && rMs > cutMs) {
        restoredPending.push({
          profile_id: ph.profile_id,
          sent_at: ph.sent_at,
          source_request_id: ph.source_request_id || null,
        });
      }
    }
    if (keptPendingHist.length > 0) out.pending_friend_requests_history = keptPendingHist;
    else delete out.pending_friend_requests_history;
  }

  const pendingById = new Map();
  for (const r of out.pending_friend_requests) {
    if (parseTime(r.sent_at) <= cutMs && keptProfiles.has(r.profile_id)) {
      pendingById.set(r.profile_id, r);
    }
  }
  for (const r of restoredPending) {
    const fKey = pairKey([out.owner_profile_id, r.profile_id]);
    if (!pendingById.has(r.profile_id) && !friendByKey.has(fKey)) pendingById.set(r.profile_id, r);
  }
  out.pending_friend_requests = [...pendingById.values()];

  // Payments completed at or before cut; restore pre-cut audience from visibility_history when edited after cut.
  out.payments = out.payments
    .filter((pm) => parseTime(pm.completed_at) <= cutMs)
    .map((pm) => {
      const p = copy(pm);
      if (Array.isArray(p.visibility_history) && p.visibility_history.length > 0) {
        const unknownSnaps = p.visibility_history.filter((h) => h.superseded_at === null);
        const timestamped = p.visibility_history.filter((h) => h.superseded_at !== null);
        const futureSnaps = timestamped
          .filter((h) => parseTime(h.superseded_at) > cutMs)
          .sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at));
        const keptHist = timestamped
          .filter((h) => parseTime(h.superseded_at) <= cutMs)
          .sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at));
        if (unknownSnaps.length > 0 && keptHist.length === 0) {
          throw new Error(
            `Payment ${p.payment_id} has a migrated visibility change or unexplained send-time viewer mismatch with unknown edit time and cannot be cut accurately at ${cutIso}.`
          );
        }
        if (futureSnaps.length > 0) {
          p.audience = futureSnaps[0].audience;
        }
        const mergedHist = [...unknownSnaps, ...keptHist];
        if (mergedHist.length > 0) p.visibility_history = mergedHist;
        else delete p.visibility_history;
      }
      return p;
    });
  const keptPayments = new Set(out.payments.map((pm) => pm.payment_id));

  // Requests created at or before cut; revert status transitions that occurred after cut.
  out.requests = out.requests
    .filter((rq) => parseTime(rq.created_at) <= cutMs)
    .map((rq) => {
      const r = copy(rq);
      if (Array.isArray(r.reminder_times)) {
        const unknownCount = r.reminder_times.filter((t) => t === null).length;
        const knownTimes = r.reminder_times.filter((t) => t !== null);
        if (unknownCount > 0) {
          if (knownTimes.length === 0 || cutMs < parseTime(knownTimes[0])) {
            throw new Error(
              `Request ${r.payment_request_id} has migrated reminders with unknown timestamps before ${knownTimes[0] || 'unknown'} and cannot be cut accurately at ${cutIso}.`
            );
          }
          const keptKnown = knownTimes.filter((t) => parseTime(t) <= cutMs);
          const keptReminders = [...Array(unknownCount).fill(null), ...keptKnown];
          r.reminder_count = keptReminders.length;
          r.reminded_at = keptKnown[keptKnown.length - 1];
          r.reminder_times = keptReminders;
        } else {
          const keptReminders = knownTimes.filter((t) => parseTime(t) <= cutMs);
          r.reminder_count = keptReminders.length;
          r.reminded_at = keptReminders.length > 0 ? keptReminders[keptReminders.length - 1] : null;
          if (keptReminders.length > 0) r.reminder_times = keptReminders;
          else delete r.reminder_times;
        }
      } else if (r.reminded_at && parseTime(r.reminded_at) > cutMs) {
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

  // Splits created at or before cut; revert post-cut updates (from history) and settled/canceled status.
  out.splits = out.splits
    .filter((sp) => parseTime(sp.created_at) <= cutMs)
    .map((sp) => {
      const s = copy(sp);
      if (Array.isArray(s.history) && s.history.length > 0) {
        const futureSnaps = s.history
          .filter((h) => parseTime(h.superseded_at) > cutMs)
          .sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at));
        const keptHistory = s.history
          .filter((h) => parseTime(h.superseded_at) <= cutMs)
          .sort((a, b) => parseTime(a.superseded_at) - parseTime(b.superseded_at));
        if (futureSnaps.length > 0) {
          const activeAtCut = futureSnaps[0];
          const prevSplitNote = s.note;
          s.total_cents = activeAtCut.total_cents;
          s.self_share_cents = activeAtCut.self_share_cents;
          s.note = activeAtCut.note;
          s.updated_at = activeAtCut.updated_at;
          if (Array.isArray(activeAtCut.excluded_request_ids) && activeAtCut.excluded_request_ids.length > 0) {
            s.excluded_request_ids = copy(activeAtCut.excluded_request_ids);
          } else {
            delete s.excluded_request_ids;
          }
          if (Array.isArray(activeAtCut.paid_request_ids) && activeAtCut.paid_request_ids.length > 0) {
            s.paid_request_ids = copy(activeAtCut.paid_request_ids);
          } else {
            delete s.paid_request_ids;
          }
          s.shares = activeAtCut.shares.map(({ profile_id, amount_cents, payment_request_id }) => ({
            profile_id,
            amount_cents,
            payment_request_id,
          }));
          for (let i = 0; i < activeAtCut.shares.length; i++) {
            const sh = activeAtCut.shares[i];
            const rq = reqMap.get(sh.payment_request_id);
            if (rq) {
              rq.amount_cents = sh.amount_cents;
              // splits.update updates amounts and updated_at for open & declined shares, and notes only for open shares.
              if (rq.status === 'open') {
                if (typeof sh.note === 'string') {
                  rq.note = sh.note;
                } else {
                  throw new Error(
                    `Split ${s.split_id} historical share ${sh.payment_request_id} is missing its saved note and cannot be cut accurately at ${cutIso}.`
                  );
                }
              }
              if ((rq.status === 'open' || rq.status === 'declined') && parseTime(s.updated_at) > parseTime(rq.updated_at)) {
                rq.updated_at = s.updated_at;
              }
            }
          }
        } else if (keptHistory.length > 0) {
          // Split was updated before cut (recorded in keptHistory); restore pre-cut adjustment timestamp
          // on the split (if canceled/settled after cut) and on any open/declined share requests
          // (including shares paid/canceled after cut and reverted above).
          const lastPreCutUpdate = keptHistory[keptHistory.length - 1].superseded_at;
          if (parseTime(s.updated_at) > cutMs) {
            s.updated_at = lastPreCutUpdate;
          }
          for (const sh of s.shares) {
            const rq = reqMap.get(sh.payment_request_id);
            if (rq && (rq.status === 'open' || rq.status === 'declined') && parseTime(lastPreCutUpdate) > parseTime(rq.updated_at)) {
              rq.updated_at = lastPreCutUpdate;
            }
          }
        }
        if (keptHistory.length > 0) s.history = keptHistory;
        else delete s.history;
      }
      if (s.canceled_at && parseTime(s.canceled_at) > cutMs) {
        s.status = 'open';
        s.canceled_at = null;
      }
      const anyOpen = s.shares.some((sh) => {
        const rq = reqMap.get(sh.payment_request_id);
        return rq && (rq.status === 'open' || rq.status === 'declined');
      });
      if (s.status === 'settled' && anyOpen) s.status = 'open';
      // Ensure every share references a kept request and matches its restored amount without clobbering total_cents.
      for (const sh of s.shares) {
        const rq = reqMap.get(sh.payment_request_id);
        if (!rq) {
          throw new Error(`Split ${s.split_id} share references missing request ${sh.payment_request_id}`);
        }
        sh.amount_cents = rq.amount_cents;
      }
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

  // Cut outputs are task seeds for env.load_seed: strip open transient previews (and any
  // confirmation approvals referencing stripped previews) while keeping consumed records.
  out.previews = out.previews
    .filter((pv) => parseTime(pv.created_at) <= cutMs && pv.status === 'consumed' && pv.consumed_at && parseTime(pv.consumed_at) <= cutMs)
    .map((pv) => copy(pv));
  const keptPreviewIds = new Set(out.previews.map((pv) => pv.preview_id));

  out.approvals = out.approvals
    .filter((ap) => parseTime(ap.recorded_at) <= cutMs && !(ap.type === 'confirmation' && !keptPreviewIds.has(ap.preview_id)))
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

  // Drop applied_events receipts for events that occurred after cutIso (or whose transient
  // preview/approval records were stripped) so those events can be replayed cleanly.
  const futureLogIds = new Set();
  const loggedEventIds = new Set();
  if (Array.isArray(seed.applied_event_log)) {
    const keptLog = [];
    for (const entry of seed.applied_event_log) {
      loggedEventIds.add(entry.event_id);
      if (parseTime(entry.at) <= cutMs) keptLog.push(copy(entry));
      else futureLogIds.add(entry.event_id);
    }
    if (keptLog.length > 0) out.applied_event_log = keptLog;
    else delete out.applied_event_log;
  }
  if (Array.isArray(out.applied_events) && out.applied_events.length > 0) {
    const collectEventIds = (doc) => {
      const ids = new Set();
      for (const list of [doc.payments, doc.requests, doc.ledger, doc.notifications, doc.approvals]) {
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          if (item && item.source_event_id) ids.add(item.source_event_id);
        }
      }
      return ids;
    };
    const origEventIds = collectEventIds(seed);
    const keptEventIds = collectEventIds(out);
    out.applied_events = out.applied_events.filter((evId) => {
      if (loggedEventIds.has(evId)) {
        return !futureLogIds.has(evId) && (!origEventIds.has(evId) || keptEventIds.has(evId));
      }
      // Legacy unlogged event ID (even in a partially upgraded seed): keep only if positively
      // anchored to a kept record <= cutIso so reverted post-cut events can always replay cleanly.
      return keptEventIds.has(evId);
    });
  }
  // Keep applied_event_log strictly consistent with the final applied_events list (e.g., when a
  // transient confirmation approval recorded before cutIso was stripped along with its open preview).
  if (Array.isArray(out.applied_event_log)) {
    const finalApplied = new Set(out.applied_events);
    out.applied_event_log = out.applied_event_log.filter((e) => finalApplied.has(e.event_id));
    if (out.applied_event_log.length === 0) delete out.applied_event_log;
  }

  // Strip viewers_at_send references to profiles joined after cut.
  for (const pm of out.payments) {
    pm.viewers_at_send = pm.viewers_at_send.filter((id) => keptProfiles.has(id));
  }

  // Rewind ID counters only for auto-allocated IDs actually removed after cutIso (ignoring
  // external event-supplied IDs), preserving valid pre-cut starting counter values.
  const counterSpecs = [
    [
      'payment',
      'pm',
      seed.payments.filter((x) => !x.source_event_id).map((x) => x.payment_id),
      out.payments.map((x) => x.payment_id),
    ],
    [
      'request',
      'rq',
      seed.requests.filter((x) => !x.source_event_id).map((x) => x.payment_request_id),
      out.requests.map((x) => x.payment_request_id),
    ],
    ['split', 'sp', seed.splits.map((x) => x.split_id), out.splits.map((x) => x.split_id)],
    [
      'transfer',
      'tr',
      seed.transfers.filter((x) => !x.source_event_id).map((x) => x.transfer_id),
      out.transfers.map((x) => x.transfer_id),
    ],
    ['preview', 'pv', seed.previews.map((x) => x.preview_id), out.previews.map((x) => x.preview_id)],
    ['ledger', 'le', seed.ledger.map((x) => x.entry_id), out.ledger.map((x) => x.entry_id)],
    ['notification', 'ntf', seed.notifications.map((x) => x.notification_id), out.notifications.map((x) => x.notification_id)],
  ];
  const futureBumpByKey = new Map();
  if (Array.isArray(seed.counter_bumps)) {
    const keptBumps = [];
    for (const cb of seed.counter_bumps) {
      const cbMs = parseTime(cb.at);
      if (cbMs <= cutMs) {
        keptBumps.push(copy(cb));
      } else {
        const prev = futureBumpByKey.get(cb.key);
        if (!prev || cbMs < prev.ms) {
          futureBumpByKey.set(cb.key, { ms: cbMs, prev_value: cb.prev_value });
        }
      }
    }
    if (keptBumps.length > 0) out.counter_bumps = keptBumps;
    else delete out.counter_bumps;
  }
  for (const [key, prefix, origAutoIds, keptIds] of counterSpecs) {
    const re = key === 'preview' ? /^pv-(?:e\d+-)?(\d+)$/ : new RegExp('^' + prefix + '-(\\d+)$');
    const keptSet = new Set(keptIds);
    let maxKept = 0;
    for (const id of keptIds) {
      const m = String(id).match(re);
      if (m && Number(m[1]) > maxKept) maxKept = Number(m[1]);
    }
    let minRemoved = Infinity;
    for (const id of origAutoIds) {
      if (keptSet.has(id)) continue;
      const m = String(id).match(re);
      if (m) {
        const n = Number(m[1]);
        if (n > maxKept && n < minRemoved) minRemoved = n;
      }
    }
    const futureBump = futureBumpByKey.get(key);
    let candidate = Infinity;
    if (minRemoved !== Infinity) candidate = Math.min(candidate, minRemoved);
    if (futureBump && futureBump.prev_value > maxKept) {
      candidate = Math.min(candidate, futureBump.prev_value);
    }
    if (candidate !== Infinity) {
      out.counters[key] = candidate;
    } else {
      out.counters[key] = Math.max(seed.counters[key], maxKept + 1);
    }
  }

  // Validate against cutIso using a binding matching the seed's own account & profiles!
  const cutBinding = {
    people: out.profiles
      .filter((p) => p.person_id)
      .map((p) => ({ person_id: p.person_id, name: p.display_name })),
    accounts: [
      {
        app_id: 'palepay',
        account_id: out.account_id,
        owner_person_id: out.owner_person_id,
      },
    ],
    objects: {},
  };
  createDriver({ data: out, now: cutIso, binding: cutBinding, check: true });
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
