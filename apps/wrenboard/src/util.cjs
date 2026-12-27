'use strict';
// App-owned helpers. No persistence, authentication or platform runtime.
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);
const HOUR_MS = 3600000;
const FLOOR = '2025-01-01T00:00:00Z';
const OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
// Text is compared after trimming and case-folding; it is stored exactly as written.
const fold = value => String(value).trim().toLocaleLowerCase('en-US');
// Lengths are counted in Unicode code points.
const len = value => [...String(value)].length;
// A computed time keeps the UTC offset of the timestamp it was computed from.
function shift(iso, hours) {
  const match = OFFSET.exec(iso);
  if (!match) fail('invalid_time', 'Timestamps need a UTC offset.');
  const offset = match[1] === 'Z' ? '+00:00' : match[1];
  const minutes = (offset[0] === '-' ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return new Date(ms(iso) + hours * HOUR_MS + minutes * 60000).toISOString().slice(0, 19) + (match[1] === 'Z' ? 'Z' : offset);
}
function log(ctx, step, details = {}) { try { if (typeof ctx?.log === 'function') ctx.log(step, details); } catch { /* diagnostics never decide a result */ } }
module.exports = {fail, copy, ms, fold, len, shift, log, HOUR_MS, FLOOR, OFFSET};
