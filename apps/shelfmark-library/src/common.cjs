'use strict';

function fail(code, message, details = {}) {
  const err = new Error(message);
  err.code = code;
  err.details = details;
  return err;
}

function parseIso(value, label = 'timestamp') {
  if (typeof value !== 'string' || !value.trim()) {
    throw fail('validation_error', `${label} must be an ISO-8601 timestamp string.`, { field: label });
  }
  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/.test(value);
  if (!hasOffset) {
    throw fail('validation_error', `${label} must include a timezone offset.`, { field: label, value });
  }
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) {
    throw fail('validation_error', `${label} is not a valid ISO-8601 timestamp.`, { field: label, value });
  }
  return ms;
}

const LIBRARY_TIMEZONE = 'America/New_York';

function bostonParts(ms) {
  const d = new Date(ms);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: LIBRARY_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t).value;
  const h = get('hour') === '24' ? '00' : get('hour');
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(h),
    minute: Number(get('minute')),
    second: Number(get('second')),
    weekday: get('weekday'),
    dateKey: `${get('year')}-${get('month')}-${get('day')}`,
  };
}

function bostonDateKey(msOrIso) {
  const ms = typeof msOrIso === 'number' ? msOrIso : Date.parse(msOrIso);
  if (Number.isNaN(ms)) return String(msOrIso || '').slice(0, 10);
  return bostonParts(ms).dateKey;
}

function formatBostonIso(ms) {
  const d = new Date(ms);
  const p = bostonParts(ms);
  const y = String(p.year).padStart(4, '0');
  const mo = String(p.month).padStart(2, '0');
  const da = String(p.day).padStart(2, '0');
  const h = String(p.hour).padStart(2, '0');
  const mi = String(p.minute).padStart(2, '0');
  const s = String(p.second).padStart(2, '0');
  const asUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const diffMin = Math.round((asUtcMs - d.getTime()) / 60000);
  const sign = diffMin < 0 ? '-' : '+';
  const absMin = Math.abs(diffMin);
  const offH = String(Math.floor(absMin / 60)).padStart(2, '0');
  const offM = String(absMin % 60).padStart(2, '0');
  return `${y}-${mo}-${da}T${h}:${mi}:${s}${sign}${offH}:${offM}`;
}

function bostonEndOfDayIso(msOrIso, addDaysCount = 0) {
  const ms = typeof msOrIso === 'number' ? msOrIso : parseIso(msOrIso, 'timestamp');
  const p = bostonParts(ms);
  const targetUtcNoon = Date.UTC(p.year, p.month - 1, p.day + addDaysCount, 12, 0, 0);
  const tp = bostonParts(targetUtcNoon);
  const dateKey = tp.dateKey;
  const offStr = formatBostonIso(targetUtcNoon).slice(-6);
  return `${dateKey}T23:59:59${offStr}`;
}

function formatBostonHuman(msOrIso) {
  const ms = typeof msOrIso === 'number' ? msOrIso : Date.parse(msOrIso);
  if (Number.isNaN(ms)) return String(msOrIso || '');
  const d = new Date(ms);
  const datePart = new Intl.DateTimeFormat('en-US', {
    timeZone: LIBRARY_TIMEZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(d);
  const timePart = new Intl.DateTimeFormat('en-US', {
    timeZone: LIBRARY_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${datePart} at ${timePart}`;
}

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function parseBranchHours(hoursStr) {
  const schedule = new Array(7).fill(null);
  if (!hoursStr || typeof hoursStr !== 'string') return schedule;
  for (const part of hoursStr.split(',')) {
    const trimmed = part.trim();
    const m = trimmed.match(/^([A-Za-z]{3})(?:-([A-Za-z]{3}))?\s+(Closed|(\d{2}):(\d{2})-(\d{2}):(\d{2}))$/i);
    if (!m) continue;
    const startDay = WEEKDAY_INDEX[m[1].slice(0, 3)];
    const endDay = m[2] ? WEEKDAY_INDEX[m[2].slice(0, 3)] : startDay;
    if (startDay === undefined || endDay === undefined) continue;
    const windowVal = /^closed$/i.test(m[3])
      ? null
      : { openMin: Number(m[4]) * 60 + Number(m[5]), closeMin: Number(m[6]) * 60 + Number(m[7]) };
    let d = startDay;
    for (let guard = 0; guard < 7; guard++) {
      schedule[d] = windowVal;
      if (d === endDay) break;
      d = (d + 1) % 7;
    }
  }
  return schedule;
}

function isWithinBranchHours(branch, startMs, endMs) {
  if (!branch || !branch.hours) return true;
  const sp = bostonParts(startMs);
  const ep = bostonParts(endMs);
  const startMin = sp.hour * 60 + sp.minute;
  let endMin = ep.hour * 60 + ep.minute;
  if (ep.dateKey !== sp.dateKey) {
    if (endMin === 0 && ep.second === 0 && endMs - startMs <= 86400000) {
      endMin = 24 * 60;
    } else {
      return false;
    }
  } else if (ep.second > 0) {
    endMin += 1;
  }
  const dayIdx = WEEKDAY_INDEX[sp.weekday];
  const win = parseBranchHours(branch.hours)[dayIdx];
  if (!win) return false;
  return startMin >= win.openMin && endMin <= win.closeMin;
}

function addHours(iso, hours) {
  const ms = parseIso(iso, 'timestamp');
  return formatBostonIso(ms + hours * 3600 * 1000);
}

function addDays(iso, days) {
  return addHours(iso, days * 24);
}

function nowOf(ctx, fallback = '2026-11-18T09:00:00-05:00') {
  const raw = (ctx && ctx.virtual_now) || fallback;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? fallback : formatBostonIso(ms);
}

function nextId(list, prefix) {
  let max = 0;
  for (const item of list || []) {
    if (typeof item.id === 'string' && item.id.startsWith(`${prefix}-`)) {
      const n = Number.parseInt(item.id.slice(prefix.length + 1), 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}-${max + 1}`;
}

function effectiveHoldStatus(hold, virtualNow) {
  if (!hold) return null;
  const nowMs = Date.parse(virtualNow);
  if (hold.status === 'ready_for_pickup' && hold.pickup_expires_at && nowMs > Date.parse(hold.pickup_expires_at)) {
    return 'expired';
  }
  if (hold.status === 'suspended' && hold.resume_at && nowMs >= Date.parse(hold.resume_at)) {
    return 'queued';
  }
  return hold.status;
}

function effectiveLoanStatus(loan, virtualNow) {
  if (!loan) return null;
  const nowMs = Date.parse(virtualNow);
  if (loan.status === 'active' && loan.due_at && nowMs > Date.parse(loan.due_at)) {
    return 'overdue';
  }
  return loan.status;
}

function isBranchClosedAt(branch, virtualNow) {
  if (!branch || !branch.closed_until) return false;
  return Date.parse(virtualNow) < Date.parse(branch.closed_until);
}

function commitDueTransitions(data, virtualNow) {
  const nowMs = Date.parse(virtualNow);
  for (const hold of data.holds || []) {
    if (hold.status === 'ready_for_pickup' && hold.pickup_expires_at && nowMs > Date.parse(hold.pickup_expires_at)) {
      hold.status = 'expired';
      hold.history = hold.history || [];
      hold.history.push({ at: virtualNow, action: 'expired', reason: 'pickup_window_elapsed' });
      releaseExcessHoldShelfCopies(data, hold.title_id, hold.pickup_branch_id);
    } else if (hold.status === 'suspended' && hold.resume_at && nowMs >= Date.parse(hold.resume_at)) {
      hold.status = 'queued';
      hold.resume_at = null;
      hold.history = hold.history || [];
      hold.history.push({ at: virtualNow, action: 'auto_resumed' });
    }
  }
  for (const loan of data.loans || []) {
    if (loan.status === 'active' && loan.due_at && nowMs > Date.parse(loan.due_at)) {
      loan.status = 'overdue';
      loan.history = loan.history || [];
      loan.history.push({ at: virtualNow, action: 'overdue' });
    }
  }
}

function cardUnpaidBalanceCents(data, cardId) {
  let openCents = 0;
  let disputedCents = 0;
  for (const fine of data.fines || []) {
    if (fine.card_id !== cardId) continue;
    if (fine.status === 'open') openCents += fine.amount_cents;
    else if (fine.status === 'disputed') disputedCents += fine.amount_cents;
  }
  return { open_cents: openCents, disputed_cents: disputedCents, unpaid_cents: openCents + disputedCents };
}

function recomputeCardStatus(data, cardId) {
  const card = (data.managed_cards || []).find((c) => c.id === cardId);
  if (!card) return null;
  const { unpaid_cents } = cardUnpaidBalanceCents(data, cardId);
  card.card_status = unpaid_cents >= card.block_threshold_cents ? 'blocked_fines' : 'active';
  return card.card_status;
}

function reconcileHoldQueuePositions(data, titleId, removedPosition = null) {
  const title = (data.titles || []).find((t) => t.id === titleId);
  if (!title) return;
  const waiting = (data.holds || [])
    .filter((h) => h.title_id === titleId && (h.status === 'queued' || h.status === 'suspended'))
    .sort((a, b) => {
      const pa = typeof a.queue_position === 'number' ? a.queue_position : Number.MAX_SAFE_INTEGER;
      const pb = typeof b.queue_position === 'number' ? b.queue_position : Number.MAX_SAFE_INTEGER;
      if (pa !== pb) return pa - pb;
      const ta = Date.parse(a.placed_at) || 0;
      const tb = Date.parse(b.placed_at) || 0;
      if (ta !== tb) return ta - tb;
      return String(a.id).localeCompare(String(b.id));
    });
  if (removedPosition !== null) {
    for (const h of waiting) {
      if (typeof h.queue_position === 'number' && h.queue_position > removedPosition) {
        h.queue_position = Math.max(1, h.queue_position - 1);
      }
    }
  }
  if (waiting.length === 0) return;
  const queueDepth = Math.max(0, Number(title.queued_patrons) || 0);
  if (queueDepth < waiting.length) {
    for (let i = 0; i < waiting.length; i += 1) {
      waiting[i].queue_position = i + 1;
    }
    return;
  }
  let upper = queueDepth;
  for (let i = waiting.length - 1; i >= 0; i -= 1) {
    const cur = typeof waiting[i].queue_position === 'number' ? waiting[i].queue_position : upper;
    const clamped = Math.max(i + 1, Math.min(cur, upper));
    waiting[i].queue_position = clamped;
    upper = clamped - 1;
  }
}

function holdDemandForTitle(data, titleId, virtualNow = null) {
  const title = (data.titles || []).find((t) => t.id === titleId);
  const queuedPatrons = title ? Math.max(0, Number(title.queued_patrons) || 0) : 0;
  const readyHolds = (data.holds || []).filter((h) => {
    if (h.title_id !== titleId) return false;
    const st = virtualNow ? effectiveHoldStatus(h, virtualNow) : h.status;
    return st === 'ready_for_pickup';
  }).length;
  return queuedPatrons + readyHolds;
}

function effectiveTitleCopies(data, title, virtualNow) {
  const copies = (title.copies || []).map((c) => ({ ...c }));
  if (!copies.length) return copies;
  const demand = holdDemandForTitle(data, title.id, virtualNow);
  const onHold = copies.filter((c) => c.status === 'on_hold_shelf');
  let excess = onHold.length - demand;
  if (excess <= 0) return copies;
  const expiredBranches = new Set(
    (data.holds || [])
      .filter((h) => h.title_id === title.id && h.status === 'ready_for_pickup' && effectiveHoldStatus(h, virtualNow) === 'expired')
      .map((h) => h.pickup_branch_id)
  );
  const ordered = onHold.slice().sort((a, b) => {
    const aExp = expiredBranches.has(a.branch_id) ? 0 : 1;
    const bExp = expiredBranches.has(b.branch_id) ? 0 : 1;
    return aExp - bExp;
  });
  for (const copy of ordered) {
    if (excess <= 0) break;
    copy.status = 'available';
    excess -= 1;
  }
  return copies;
}

function releaseExcessHoldShelfCopies(data, titleId, preferredBranchId = null) {
  const title = (data.titles || []).find((t) => t.id === titleId);
  if (!title || !Array.isArray(title.copies)) return;
  const demand = holdDemandForTitle(data, titleId);
  const onHold = title.copies.filter((c) => c.status === 'on_hold_shelf');
  let excess = onHold.length - demand;
  if (excess <= 0) return;
  const ordered = onHold.slice().sort((a, b) => {
    const aMatch = preferredBranchId && a.branch_id === preferredBranchId ? 0 : 1;
    const bMatch = preferredBranchId && b.branch_id === preferredBranchId ? 0 : 1;
    return aMatch - bMatch;
  });
  for (const copy of ordered) {
    if (excess <= 0) break;
    copy.status = 'available';
    excess -= 1;
  }
}

function assetWarning(ctx, assetId) {
  if (!assetId || !ctx || !ctx.assets || typeof ctx.assets.read !== 'function') return null;
  try {
    ctx.assets.read(assetId);
    return null;
  } catch (err) {
    if (err && (err.code === 'unavailable' || err.code === 'not_available' || err.code === 'not_found')) {
      return {
        code: 'ASSET_MISSING',
        asset_id: assetId,
        message: `Optional asset '${assetId}' is unavailable in this bundle.`,
      };
    }
    throw err;
  }
}

module.exports = {
  LIBRARY_TIMEZONE,
  fail,
  parseIso,
  bostonParts,
  bostonDateKey,
  formatBostonIso,
  bostonEndOfDayIso,
  formatBostonHuman,
  parseBranchHours,
  isWithinBranchHours,
  addHours,
  addDays,
  nowOf,
  nextId,
  effectiveHoldStatus,
  effectiveLoanStatus,
  isBranchClosedAt,
  commitDueTransitions,
  cardUnpaidBalanceCents,
  recomputeCardStatus,
  reconcileHoldQueuePositions,
  holdDemandForTitle,
  effectiveTitleCopies,
  releaseExcessHoldShelfCopies,
  assetWarning,
};
