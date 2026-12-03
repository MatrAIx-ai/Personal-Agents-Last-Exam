'use strict';
// Sequential and derived identifiers (DESIGN.md section 2). Core's ctx has no counter, so sequences live in the data.
const crypto = require('node:crypto');
const WIDTH = 4;
const sha = (...parts) => crypto.createHash('sha256').update(parts.join('|')).digest('hex');
const prefixOf = id => id.slice(0, id.lastIndexOf('-'));
function suffix(id) {
  const m = /-(\d+)$/.exec(id);
  return m ? Number(m[1]) : NaN;
}
const format = (prefix, n) => prefix + '-' + String(n).padStart(WIDTH, '0');
const peekId = (data, prefix) => format(prefix, (data.sequences[prefix] || 0) + 1);
// Reserves and returns the next ID of a prefix; the high-water mark is never lowered.
function nextId(data, prefix) {
  const n = (data.sequences[prefix] || 0) + 1;
  data.sequences[prefix] = n;
  return format(prefix, n);
}
// An event-named ID (of-0088, adj-0006, isp-0071, eg-0003) raises its prefix's mark when larger.
function raiseMark(data, id) {
  const prefix = prefixOf(id), n = suffix(id);
  if (Number.isInteger(n) && n > (data.sequences[prefix] || 0)) data.sequences[prefix] = n;
}
const cardNumber = (account, giftCardId) => (BigInt('0x' + sha(account, giftCardId, 'number')) % (10n ** 16n)).toString().padStart(16, '0');
const last4 = (account, giftCardId) => cardNumber(account, giftCardId).slice(-4);
const pickupCode = (account, orderId) => (BigInt('0x' + sha(account, orderId, 'pickup')) % 10000n).toString().padStart(4, '0');
// Canonical JSON: object keys sorted, arrays in order, no whitespace.
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
}
const quoteToken = quote => 'q-' + crypto.createHash('sha256').update(canonical(quote)).digest('hex').slice(0, 32);
module.exports = {WIDTH, sha, prefixOf, suffix, peekId, nextId, raiseMark, cardNumber, last4, pickupCode, canonical, quoteToken};
