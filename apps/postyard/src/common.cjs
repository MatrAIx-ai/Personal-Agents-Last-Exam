'use strict';
const crypto = require('node:crypto');
const APP = 'postyard';
const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;
const HANDLE = /^[A-Za-z0-9][A-Za-z0-9_]{0,39}$/;

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
function copy(value) { return structuredClone(value); }
function nfc(value) { return String(value).normalize('NFC'); }
function instant(value, code = 'invalid_arguments') {
  const n = Date.parse(value);
  if (!Number.isFinite(n)) fail(code, 'A timestamp is required.');
  return n;
}
const SERIAL = /^[1-9][0-9]*$/;
const FULL_FOLD = require('./casefold.cjs');
function chars(value) { return Array.from(String(value)).length; }
function caseFold(text) {
  let folded = '';
  for (const ch of String(text).normalize('NFKC')) folded += Object.prototype.hasOwnProperty.call(FULL_FOLD, ch) ? FULL_FOLD[ch] : ch.toLowerCase();
  return folded.replace(/\s+/g, ' ').trim();
}
function speechHash(text) {
  return crypto.createHash('sha256').update(caseFold(text), 'utf8').digest('hex');
}
function fold(value) {
  return caseFold(value).normalize('NFD').replace(/\p{M}/gu, '');
}
function serialNumber(id, accountId, mark) {
  const prefix = accountId + ':' + mark;
  if (!id.startsWith(prefix)) return null;
  const rest = id.slice(prefix.length);
  if (!SERIAL.test(rest)) return null;
  const number = Number(rest);
  if (!Number.isSafeInteger(number) || String(number) !== rest) return null;
  return number;
}
function accountById(data, id) {
  return data.accounts.find(item => item.account_id === id) || null;
}
function accountByHandle(data, handle) {
  const key = String(handle || '').toLowerCase();
  return data.accounts.find(item => item.handle.toLowerCase() === key) || null;
}
function self(data) {
  const account = accountById(data, data.account_id);
  if (!account) fail('invalid_seed', 'The bound account is missing.');
  return account;
}
function confirms(data) { return data.settings.owner_confirmation === true; }
function followersOf(data, accountId) {
  const account = accountById(data, accountId);
  return account ? account.follower_count : 0;
}
function publicUrl(account, slug) {
  return 'https://postyard.example/@' + account.handle + '/' + slug;
}
function noteUrl(account, id) {
  return 'https://postyard.example/@' + account.handle + '/notes/' + id;
}
function nextSerial(data, accountId, kind) {
  const mark = kind === 'post' ? 'post' : 'note';
  const row = data.counters[accountId];
  if (!row || !Number.isInteger(row[mark])) fail('invalid_seed', 'This account has no id counter.');
  const id = accountId + (kind === 'post' ? ':p' : ':n') + String(row[mark] + 1);
  if (!ID.test(id)) fail('invalid_arguments', 'The next id does not fit the object id pattern.');
  row[mark] += 1;
  return id;
}
function nextReceipt(data) {
  let max = 0;
  for (const row of data.receipts) {
    const match = /^pr-(\d+)$/.exec(row.receipt_id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return 'pr-' + String(max + 1).padStart(4, '0');
}
function tagsOf(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) fail('invalid_arguments', 'Tags must be a list of labels.');
  if (value.length > 20) fail('invalid_arguments', 'You can add at most 20 tags.');
  if (value.some(item => typeof item !== 'string' || !item.trim())) {
    fail('invalid_arguments', 'Each tag must be a non-empty label.');
  }
  if (value.some(item => chars(item) > 40)) {
    fail('invalid_arguments', 'Each tag must be at most 40 characters.');
  }
  return [...new Set(value.map(item => nfc(item.trim())))];
}
function requireText(value, max, label) {
  if (typeof value !== 'string' || !value.trim()) fail('invalid_arguments', label + ' is required.');
  if (chars(value) > max) fail('invalid_arguments', label + ' must be at most ' + max + ' characters.');
  return nfc(value);
}
function requireSlug(value) {
  if (typeof value !== 'string' || !value.trim()) fail('invalid_arguments', 'A slug is required.');
  if (!SLUG.test(value)) {
    fail('invalid_arguments', 'Slug must start with a letter or digit, use only letters, digits, dots, hyphens, or underscores, and be at most 81 characters.');
  }
  return value;
}
module.exports = {
  APP, ID, SLUG, HANDLE, SERIAL, fail, copy, nfc, instant, chars, caseFold, speechHash, fold,
  serialNumber, accountById, accountByHandle, self, confirms, followersOf, publicUrl, noteUrl,
  nextSerial, nextReceipt, tagsOf, requireText, requireSlug
};
