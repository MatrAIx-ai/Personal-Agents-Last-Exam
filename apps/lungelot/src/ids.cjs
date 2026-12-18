'use strict';
// Record IDs and derived values [§3 Derived IDs]: dated record IDs, confirmation numbers, notice IDs and quote tokens are
// pure functions of the data and the committing call; no randomness and no wall clock.
const crypto = require('node:crypto');
const zone = require('./zone.cjs');

// Every record list with its own ID field, in records(data) order.
const ID_KEYS = Object.freeze({
  plans:'plan_id', price_book:'price_id', price_notices:'notice_id', price_index:'index_id', market_facts:'fact_id',
  clubs:'club_id', hours_changes:'change_id', announcements:'announcement_id', trainers:'trainer_id', household:'member_id',
  plan_changes:'plan_change_id', cards:'method_id', charges:'charge_id', payments:'payment_id', receipts:'receipt_id',
  freezes:'freeze_id', cancellations:'cancellation_id', guests:'guest_id', passes:'pass_id', checkins:'checkin_id',
  pt_packages:'package_id', pt_sessions:'session_id', notices:'notice_id'
});
const NOTICE_ABBR = Object.freeze({payment_failed:'pay', price_change:'prc', cancellation_update:'cxl', freeze_update:'frz',
  pt_session_update:'pts'});
const CONFIRMATION_PREFIX = Object.freeze({cancellation:'LGC', reversal:'LGR'});
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const KEY = '[a-z0-9]+(?:-[a-z0-9]+)*', DATED = '-[0-9]{8}(?:-[0-9]+)?$';
// Patterns (strings, usable in JSON schemas) of every derived or event-named ID.
const PATTERNS = Object.freeze({
  event_id:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$',
  tool_id:'^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$',
  checkin:'^chk-[a-z0-9-]{1,60}$',
  cancellation:'^cxl-[a-z0-9-]{1,60}$',
  price_notice:'^pcn-[a-z0-9-]{1,60}$',
  pass:'^gp-' + KEY + DATED,
  freeze:'^frz-' + KEY + DATED,
  plan_change:'^pc-' + KEY + DATED,
  pt_session:'^pts-' + KEY + DATED,
  pt_package:'^ptp-' + KEY + DATED,
  hours_change:'^hrs-' + KEY + DATED,
  announcement:'^ann-' + KEY + DATED,
  charge:'^chg-[0-9]{8}(?:-(?:annual|upgrade|addon|freeze-end))?(?:-[0-9]+)?$',
  payment:'^pay' + DATED,
  receipt:'^rcp' + DATED,
  guest:'^gst-' + KEY + '$',
  member:'^mbr-' + KEY + '$',
  price:'^price-(?:home_club|all_clubs|addon)-[0-9]{8}$',
  price_index:'^cpi-serf01-[0-9]{6}$',
  market_fact:'^mkt-(?:median_monthly_dues|average_monthly_dues)-[0-9]{4}$',
  slot:'^slot-trn-[a-z0-9-]+-[0-9]{12}$',
  notice:'^ntc-(?:pay|prc|cxl|frz|pts)-[0-9a-f]{16}$',
  quote:'^q-[0-9a-f]{32}$',
  sha256:'^[0-9a-f]{64}$',
  cancellation_confirmation:'^LGC-[0-9A-HJKMNP-TV-Z]{6}$',
  reversal_confirmation:'^LGR-[0-9A-HJKMNP-TV-Z]{6}$'
});

const sha256 = input => crypto.createHash('sha256').update(input).digest('hex');
// SHA-256 hex of the parts joined by '|'. A missing part throws, so a missing request_id cannot give a stable wrong ID.
function sha(...parts) {
  for (const p of parts) if (p === null || p === undefined || p === '') throw new Error('sha() needs every part');
  return sha256(parts.join('|'));
}
// Canonical JSON: object keys sorted, arrays in order, no whitespace.
function canonical(value) {
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') throw new Error('canonical() cannot encode ' + typeof value);
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('canonical() cannot encode ' + value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
}
const changeSha256 = body => sha256(canonical(body));
const quoteId = body => 'q-' + changeSha256(body).slice(0, 32);
const quoteToken = body => { const change_sha256 = changeSha256(body); return {quote_id:'q-' + change_sha256.slice(0, 32), change_sha256}; };
// The committing call's ID: request_id for tools, event_id for events.
function triggerId(trace) {
  const id = trace && (trace.request_id || trace.event_id);
  if (!id) throw new Error('A trigger needs a request_id or an event_id');
  return id;
}

// Every ID in use: the IDs of all record lists plus the holder's member ID.
function allIds(data) {
  const out = new Set();
  for (const [list, key] of Object.entries(ID_KEYS)) for (const r of data[list] || []) out.add(r[key]);
  if (data.profile && data.profile.member_id) out.add(data.profile.member_id);
  return out;
}
// base, else base-2, base-3, ... (first free).
function unique(data, base) {
  const used = allIds(data);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(base + '-' + n)) return base + '-' + n;
}
// '<prefix>-<key>-<YYYYMMDD>[-<suffix>]', first free. key may be null (chg-20261205, pay-20261206); date is a local
// date or an instant (its local date); suffix is a charge kind (annual, upgrade, addon, freeze-end).
function dated(data, prefix, key, date, suffix = null) {
  const out = [prefix];
  if (key) out.push(key);
  out.push(zone.toDate(date).replace(/-/g, ''));
  if (suffix) out.push(suffix);
  return unique(data, out.join('-'));
}
// Lower-case ASCII slug; falls back to a hash for text with no ASCII letters or digits.
function slug(text) {
  const s = String(text).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s || sha256(String(text)).slice(0, 8);
}
const words = name => String(name).trim().split(/\s+/).filter(Boolean);
const firstKey = name => slug(words(name)[0] || name);
const memberKey = memberId => String(memberId).replace(/^mbr-/, '');
const clubKey = clubId => String(clubId).replace(/^club-/, '');
// gst-<first>-<last> and mbr-<first>, first free.
function guestId(data, name) {
  const w = words(name);
  return unique(data, 'gst-' + (w.length > 1 ? slug(w[0]) + '-' + slug(w[w.length - 1]) : slug(w[0] || name)));
}
const memberId = (data, name) => unique(data, 'mbr-' + firstKey(name));
const priceId = (planId, effectiveFrom) => 'price-' + planId + '-' + zone.toDate(effectiveFrom).replace(/-/g, '');
// slot-<trainer_id>-<YYYYMMDDHHMM> at the local start; never stored.
const slotId = (trainerId, start) => 'slot-' + trainerId + '-' + zone.localDate(start).replace(/-/g, '') + zone.localTime(start).replace(':', '');
function parseSlot(id) {
  const m = /^slot-(trn-[a-z0-9-]+)-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(String(id));
  if (!m) return null;
  const date = m[2] + '-' + m[3] + '-' + m[4], time = m[5] + ':' + m[6];
  return zone.isDate(date) && zone.isTime(time) ? {trainer_id:m[1], date, time} : null;
}
// LGC-/LGR- + the first 30 bits of sha(account, record_id, request_id or event_id) in Crockford base32.
function confirmation(prefix, account, recordId, trigger) {
  if (arguments.length !== 4) throw new Error('confirmation(prefix, account, record_id, trigger) takes 4 arguments');
  const head = prefix.replace(/-$/, '');
  if (!Object.values(CONFIRMATION_PREFIX).includes(head)) throw new Error('Unknown confirmation prefix ' + prefix);
  const bits = parseInt(sha(account, recordId, trigger).slice(0, 8), 16) >>> 2;
  let out = '';
  for (let shift = 25; shift >= 0; shift -= 5) out += CROCKFORD[(bits >>> shift) & 31];
  return head + '-' + out;
}
// ntc-<abbr>- + the first 16 hex of sha(account, object_id, request_id or event_id) [§3 Derived IDs]; the kind gives the
// prefix only.
function noticeId(kind, account, objectId, trigger) {
  if (arguments.length !== 4) throw new Error('noticeId(kind, account, object_id, trigger) takes 4 arguments');
  if (!NOTICE_ABBR[kind]) throw new Error('Unknown notice kind ' + kind);
  return 'ntc-' + NOTICE_ABBR[kind] + '-' + sha(account, objectId, trigger).slice(0, 16);
}
module.exports = {ID_KEYS, NOTICE_ABBR, CONFIRMATION_PREFIX, PATTERNS, sha256, sha, canonical, changeSha256, quoteId,
  quoteToken, triggerId, allIds, unique, dated, slug, firstKey, memberKey, clubKey, guestId, memberId, priceId, slotId,
  parseSlot, confirmation, noticeId};
