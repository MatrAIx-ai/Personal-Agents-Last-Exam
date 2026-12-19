'use strict';

const ISO_OFFSET_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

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

function nextSeqId(prefix, existingIds) {
  const used = new Set(existingIds);
  let n = 1;
  for (const id of used) {
    if (typeof id === 'string' && id.startsWith(prefix)) {
      const rest = id.slice(prefix.length);
      if (/^\d+$/.test(rest)) {
        const num = Number(rest);
        if (num >= n) n = num + 1;
      }
    }
  }
  while (used.has(prefix + n)) n++;
  return prefix + n;
}

function cmpStr(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

module.exports = { fail, nonEmptyText, hasOffsetIso, parseIsoMs, nextSeqId, cmpStr, ISO_OFFSET_RE };
