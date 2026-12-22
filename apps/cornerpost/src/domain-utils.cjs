'use strict';

const ISO_OFFSET_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}

function nonEmptyText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

function hasOffsetIso(value) {
  return typeof value === 'string' && ISO_OFFSET_RE.test(value) && !Number.isNaN(Date.parse(value));
}

function parseIsoMs(value) {
  if (!hasOffsetIso(value)) return NaN;
  return Date.parse(value);
}

function canSeeReview(data, review) {
  if (!review) return false;
  if (review.status === 'active') return true;
  if (review.reviewer_id === data.user_reviewer_id) return true;
  if (data.reports.some((rp) => rp.review_id === review.review_id)) return true;
  return false;
}

/**
 * Formats an ISO-8601 timestamp with offset into its local calendar date (e.g. "January 1")
 * without shifting evening Pacific timestamps into the next UTC day.
 * If the timestamp carries "Z", converts into America/Los_Angeles.
 */
function formatLocalShortDate(iso) {
  if (typeof iso === 'string' && /[+-]\d{2}:\d{2}$/.test(iso)) {
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T/);
    if (m) {
      const monthIdx = Number(m[2]) - 1;
      const dayNum = Number(m[3]);
      if (monthIdx >= 0 && monthIdx < 12 && dayNum >= 1 && dayNum <= 31) {
        return MONTHS[monthIdx] + ' ' + dayNum;
      }
    }
  }
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return String(iso);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    month: 'long',
    day: 'numeric',
  }).formatToParts(new Date(ms));
  const month = parts.find((p) => p.type === 'month')?.value || '';
  const day = parts.find((p) => p.type === 'day')?.value || '';
  return `${month} ${day}`.trim();
}

// Counters stay far below Number.MAX_SAFE_INTEGER so `n + 1` and `n++` always advance. Ids whose numeric
// suffix exceeds this bound are legal strings but never feed the counter (they cannot collide with a
// generated id, which is checked by exact string match).
const MAX_COUNTER = 1e12;

function maxNumericSuffix(prefix, ids) {
  let max = 0;
  for (const id of ids) {
    if (typeof id === 'string' && id.startsWith(prefix)) {
      const rest = id.slice(prefix.length);
      if (/^\d+$/.test(rest)) {
        const num = Number(rest);
        if (num < MAX_COUNTER && num > max) max = num;
      }
    }
  }
  return max;
}

function nextSeqId(prefix, existingIds) {
  const used = new Set(existingIds);
  let n = maxNumericSuffix(prefix, used) + 1;
  while (used.has(prefix + n)) n++;
  return prefix + n;
}

/**
 * Monotonic ID generator backed by data.id_counters + data.deleted_records
 * so deleted IDs are never reused across creates/deletes in a run.
 */
function nextMonotonicId(data, counterKey, prefix, existingIds) {
  if (!data.id_counters || typeof data.id_counters !== 'object') {
    data.id_counters = {};
  }
  // Tombstones of this record kind keep their ids out of circulation; the counter key doubles as the kind name.
  const deletedIds = (data.deleted_records || []).filter((d) => d.kind === counterKey).map((d) => d.id);
  const used = new Set([...existingIds, ...deletedIds]);
  const stored = Number(data.id_counters[counterKey] || 0);
  const floor = Math.max(
    Number.isFinite(stored) && stored < MAX_COUNTER ? stored : MAX_COUNTER - 1,
    maxNumericSuffix(prefix, used)
  );
  let n = floor + 1;
  while (used.has(prefix + n) && n <= MAX_COUNTER) n++;
  if (n > MAX_COUNTER) fail('invalid_state', 'No free ' + counterKey + ' id is left in this run.');
  data.id_counters[counterKey] = n;
  return prefix + n;
}

/** True when a record of `kind` with this id was deleted earlier in this run (ids are never reused within a kind). */
function isTombstoned(data, kind, id) {
  return Array.isArray(data.deleted_records) && data.deleted_records.some((d) => d.kind === kind && d.id === id);
}

function recordDeletion(data, { kind, id, deleted_at, request_id }) {
  if (!Array.isArray(data.deleted_records)) data.deleted_records = [];
  data.deleted_records.push({
    kind,
    id,
    deleted_at,
    request_id: request_id || null,
  });
}

function cmpStr(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

module.exports = {
  MAX_COUNTER,
  isTombstoned,
  fail,
  nonEmptyText,
  hasOffsetIso,
  parseIsoMs,
  canSeeReview,
  formatLocalShortDate,
  nextSeqId,
  nextMonotonicId,
  recordDeletion,
  cmpStr,
  ISO_OFFSET_RE,
};
