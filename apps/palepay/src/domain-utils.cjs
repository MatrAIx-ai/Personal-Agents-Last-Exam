'use strict';

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  throw err;
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

function isValidIsoWithOffset(value) {
  if (typeof value !== 'string') return false;
  const m = value.match(ISO_RE);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const h = Number(m[4]);
  const mi = Number(m[5]);
  const s = Number(m[6]);
  if (mo < 1 || mo > 12) return false;
  const maxDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (d < 1 || d > maxDay || h > 23 || mi > 59 || s > 59) return false;
  if (m[7] !== 'Z') {
    const oh = Number(m[7].slice(1, 3));
    const om = Number(m[7].slice(4, 6));
    if (oh > 23 || om > 59) return false;
  }
  return Number.isFinite(Date.parse(value));
}

function parseTime(iso) {
  if (!isValidIsoWithOffset(iso)) fail('invalid_time', 'Timestamp must be ISO 8601 with a UTC offset: ' + iso);
  return Date.parse(iso);
}

// Preserves the input's UTC offset spelling while adding whole days (e.g. +3 days for estimated_by).
function addDaysIso(iso, days) {
  const m = String(iso).match(ISO_RE);
  if (!m) fail('invalid_time', 'Invalid timestamp: ' + iso);
  const offsetStr = m[7];
  let offsetMinutes = 0;
  if (offsetStr !== 'Z') {
    const sign = offsetStr[0] === '-' ? -1 : 1;
    offsetMinutes = sign * (Number(offsetStr.slice(1, 3)) * 60 + Number(offsetStr.slice(4, 6)));
  }
  const targetMs = Date.parse(iso) + days * 86400000;
  const local = new Date(targetMs + offsetMinutes * 60000);
  const pad = (n) => String(n).padStart(2, '0');
  const fracMatch = Number.isInteger(days) ? iso.match(/(\.\d+)(?:Z|[+-]\d{2}:\d{2})$/) : null;
  let fracStr = fracMatch ? fracMatch[1] : '';
  if (!Number.isInteger(days)) {
    const ms = local.getUTCMilliseconds();
    if (ms > 0) fracStr = '.' + String(ms).padStart(3, '0');
  }
  return (
    local.getUTCFullYear() +
    '-' +
    pad(local.getUTCMonth() + 1) +
    '-' +
    pad(local.getUTCDate()) +
    'T' +
    pad(local.getUTCHours()) +
    ':' +
    pad(local.getUTCMinutes()) +
    ':' +
    pad(local.getUTCSeconds()) +
    fracStr +
    offsetStr
  );
}

function formatUsd(cents) {
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  const formatted = dollars.toLocaleString('en-US') + '.' + rem;
  return (neg ? '-$' : '$') + formatted;
}

function formatReason(reason) {
  if (!reason) return '';
  const known = {
    bank_rejected: 'bank rejected',
    bank_routing_timeout: 'bank routing timeout',
    insufficient_funds: 'insufficient funds',
  };
  if (known[reason]) return known[reason];
  return String(reason).replace(/_/g, ' ').trim();
}

function nextId(data, counterKey, prefix, existingIds = null, padLen = 4) {
  let n = data.counters[counterKey];
  let candidate = prefix + '-' + String(n).padStart(padLen, '0');
  if (existingIds) {
    while (existingIds.has(candidate)) {
      n += 1;
      candidate = prefix + '-' + String(n).padStart(padLen, '0');
    }
  }
  data.counters[counterKey] = n + 1;
  return candidate;
}

function bumpCounterForId(data, counterKey, prefix, id, at = null) {
  const re = new RegExp('^' + prefix + '-(\\d+)$');
  const m = String(id || '').match(re);
  if (m) {
    const num = Number(m[1]);
    if (!Number.isSafeInteger(num) || num >= Number.MAX_SAFE_INTEGER) {
      fail('invalid_event', 'Numeric ID exceeds safe integer range: ' + id);
    }
    if (data.counters[counterKey] <= num) {
      if (at) {
        if (!Array.isArray(data.counter_bumps)) data.counter_bumps = [];
        data.counter_bumps.push({ key: counterKey, prev_value: data.counters[counterKey], at });
      }
      data.counters[counterKey] = num + 1;
    }
  }
}

function paginate(items, limit = 50, cursor = null) {
  let start = 0;
  if (cursor != null) {
    if (!/^\d+$/.test(String(cursor))) fail('invalid_arguments', 'Invalid pagination cursor');
    start = Number(cursor);
    if (!Number.isInteger(start) || start < 0) fail('invalid_arguments', 'Invalid pagination cursor');
  }
  const page = items.slice(start, start + limit);
  const next = start + page.length < items.length ? String(start + page.length) : null;
  return { items: page, total: items.length, next_cursor: next };
}

function sortedPair(a, b) {
  return a < b ? [a, b] : [b, a];
}

function allocateEqual(totalCents, count) {
  if (count < 1) fail('invalid_arguments', 'At least one participant is required.');
  const base = Math.floor(totalCents / count);
  const rem = totalCents - base * count;
  if (base === 0 && rem < count) {
    fail('invalid_amount', 'Total is too small to allocate at least 1 cent per share.');
  }
  const out = [];
  for (let i = 0; i < count; i++) out.push(base + (i < rem ? 1 : 0));
  return out;
}

function truncateUtf16Safe(str, maxLen) {
  if (str.length <= maxLen) return str;
  if (maxLen <= 0) return '';
  let cut = maxLen;
  const lastCode = str.charCodeAt(cut - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    cut -= 1;
  }
  return str.slice(0, cut);
}

function buildShareNote(baseNote, index, count) {
  const suffix = ` (share ${index} of ${count})`;
  if (baseNote.length + suffix.length <= 280) return baseNote + suffix;
  return truncateUtf16Safe(baseNote, 280 - suffix.length) + suffix;
}

module.exports = {
  fail,
  isValidIsoWithOffset,
  parseTime,
  addDaysIso,
  formatUsd,
  formatReason,
  nextId,
  bumpCounterForId,
  paginate,
  sortedPair,
  allocateEqual,
  truncateUtf16Safe,
  buildShareNote,
};
