'use strict';
// Freezes: request checks in order, the quote figures, the request's effects, and ending or
// cancelling a freeze. The provider note's checks (section 4.5.1) run before ctx.assets.add, so the business code wins.
const crypto = require('node:crypto');
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const money = require('../money.cjs');
const {fail} = require('../errors.cjs');
const calendar = require('./calendar.cjs');
const membership = require('./membership.cjs');
const pricing = require('./pricing.cjs');
const cards = require('./cards.cjs');

const ms = value => zone.parse(value);
const T = data => calendar.terms(data).freeze;
const lastDay = f => zone.addDays(f.ended_on || f.resume_on, -1);
const named = list => list.map(a => ({member_id:a.member_id, name:a.name}));
// Cycles a freeze counts toward the cap of its start year: 0 when cancelled; when ended early, the cycles begun before
// ended_on.
function counted(data, f) {
  if (f.state === 'cancelled') return 0;
  if (f.state === 'ended_early' && f.ended_on) return Math.min(f.cycles, calendar.billingDates(data, f.start, f.ended_on).length);
  return f.cycles;
}
function cap(data, year) {
  const used = data.freezes.filter(f => f.start.slice(0, 4) === String(year)).reduce((s, f) => s + counted(data, f), 0);
  return {year:Number(year), used, left:Math.max(0, T(data).yearly_cap_cycles - used)};
}
const earliestStart = (data, nowMs) => calendar.billingDateOnOrAfter(data, zone.addDays(calendar.today(nowMs), T(data).lead_days));
// The next three billing dates after today, for the page's start selector.
function startOptions(data, nowMs) {
  const out = [];
  for (let d = calendar.nextBillingDate(data, calendar.today(nowMs)); out.length < 3; d = calendar.nextBillingDate(data, d)) out.push(d);
  return out;
}
function checkRequest(data, args, nowMs) {
  const t = T(data), today = calendar.today(nowMs), {start, cycles} = args, kind = args.kind === undefined ? 'standard' : args.kind;
  if (kind !== 'standard' && kind !== 'medical') fail('invalid_arguments', 'kind must be standard or medical.');
  if (typeof start !== 'string' || !zone.isDate(start)) fail('invalid_arguments', 'start must be a calendar date (YYYY-MM-DD).');
  if (!membership.inEffect(data, today)) fail('not_active', 'The membership is not in effect on ' + zone.longDate(today) + '; only an active membership can be frozen.');
  membership.refuseIfCancelling(data, 'asking for a freeze');
  membership.refuseIfPastDue(data, nowMs, 'asking for a freeze');
  if (!Number.isInteger(cycles) || cycles < t.min_cycles || cycles > t.max_cycles || !calendar.isBillingDate(data, start)) {
    fail('invalid_length', 'A freeze lasts ' + t.min_cycles + ' to ' + t.max_cycles + ' whole billing cycles and starts on a billing date (day ' +
      calendar.terms(data).billing_day + ' of a month); asked: ' + cycles + ' cycle(s) from ' + zone.longDate(start) + '.');
  }
  const earliest = earliestStart(data, nowMs);
  if (start < zone.addDays(today, t.lead_days)) fail('deadline_passed', 'A freeze must be asked at least ' + t.lead_days +
    ' days before it starts: the earliest start is ' + zone.longDate(earliest) + '.');
  const resume_on = calendar.addCycles(data, start, cycles);
  const other = data.freezes.find(f => f.state !== 'cancelled' && f.start < resume_on && start < (f.ended_on || f.resume_on));
  if (other) fail('overlaps_freeze', 'A freeze from ' + zone.longDate(start) + ' through ' + zone.longDate(zone.addDays(resume_on, -1)) +
    ' overlaps freeze ' + other.freeze_id + ' (' + zone.longDate(other.start) + ' through ' + zone.longDate(lastDay(other)) + ').');
  const c = cap(data, start.slice(0, 4));
  if (c.used + cycles > t.yearly_cap_cycles) fail('yearly_cap_reached', 'At most ' + t.yearly_cap_cycles + ' cycles can be frozen per calendar year, counted by start: ' +
    c.used + ' used and ' + calendar.plural(c.left, 'cycle') + ' left in ' + c.year + '; this request asks for ' + cycles + '.');
  return {kind, start, cycles, resume_on, last_frozen_day:zone.addDays(resume_on, -1)};
}
const inRange = (d, from, to) => from <= d && d < to;
const sessionsIn = (data, from, to) => data.pt_sessions.filter(s => s.state === 'booked' && inRange(zone.localDate(ms(s.start)), from, to));
const passesIn = (data, from, to) => data.passes.filter(p => p.state === 'issued' && inRange(p.visit_date, from, to));
// The request quote; start defaults to the earliest start and cycles to the minimum, so freeze.quote {} shows them.
function quoteRequest(data, args, nowMs) {
  const t = T(data), r = checkRequest(data, {...args, start:args.start === undefined ? earliestStart(data, nowMs) : args.start,
    cycles:args.cycles === undefined ? t.min_cycles : args.cycles}, nowMs), fee = r.kind === 'medical' && t.medical_waiver ? 0 : t.fee_cents;
  const c = cap(data, r.start.slice(0, 4));
  return {action:'freeze_request', kind:r.kind, start:r.start, cycles:r.cycles, last_frozen_day:r.last_frozen_day, resume_on:r.resume_on,
    fee_per_cycle_cents:fee, fees:calendar.billingDates(data, r.start, r.resume_on).map(date => ({date, cents:fee})),
    annual_fee_inside:calendar.feeDates(data, r.start, r.resume_on).map(date => ({date, cents:calendar.terms(data).annual_fee_cents})),
    cap:{year:c.year, used:c.used, left:c.left}, earliest_start:earliestStart(data, nowMs),
    addons_affected:named(membership.addonsOn(data, r.start)),
    sessions_affected:sessionsIn(data, r.start, r.resume_on).map(s => ({session_id:s.session_id, start:s.start})),
    passes_affected:passesIn(data, r.start, r.resume_on).map(p => ({pass_id:p.pass_id, visit_date:p.visit_date})),
    monthly_after_cents:pricing.monthlyTotal(data, r.resume_on)};
}
const freezeId = (data, start) => ids.dated(data, 'frz', ids.memberKey(data.profile.member_id), start);
// Stores the scheduled freeze and cancels the booked sessions and issued passes inside it. args: the checked request
// plus note (the stored metadata or null), quote_id, change_sha256 and optionally freeze_id. Returns the changed IDs.
function apply(data, args, nowMs) {
  const r = checkRequest(data, args, nowMs), at = zone.iso(ms(nowMs)), id = args.freeze_id || freezeId(data, r.start);
  const sessions = sessionsIn(data, r.start, r.resume_on), passes = passesIn(data, r.start, r.resume_on);
  for (const s of sessions) Object.assign(s, {state:'cancelled', cancel_reason:'freeze', cancelled_at:at, changed_at:at, ics_sequence:s.ics_sequence + 1});
  for (const p of passes) Object.assign(p, {state:'cancelled', cancel_reason:'freeze', cancelled_at:at});
  data.freezes.push({freeze_id:id, kind:r.kind, state:'scheduled', start:r.start, cycles:r.cycles, resume_on:r.resume_on, requested_at:at,
    quote_id:args.quote_id || null, change_sha256:args.change_sha256 || null, fee_cents:T(data).fee_cents, ended_on:null, cancelled_at:null,
    note:args.note || null, affected:{session_ids:sessions.map(s => s.session_id).sort(), pass_ids:passes.map(p => p.pass_id).sort()}});
  return calendar.sortUnique([id, ...sessions.map(s => s.session_id), ...passes.map(p => p.pass_id)]);
}
function findFreeze(data, id) {
  const f = data.freezes.find(x => x.freeze_id === id);
  if (!f) fail('not_found', 'There is no freeze ' + id + '.');
  return f;
}
// End quote: a scheduled freeze is cancelled free; an active one ends today with prorated dues minus this cycle's fee.
function quoteEnd(data, {id}, nowMs) {
  const f = findFreeze(data, id), today = calendar.today(nowMs);
  if (f.state !== 'scheduled' && f.state !== 'active') fail('not_active', 'Freeze ' + id + ' is ' + f.state.replace('_', ' ') + '; only a scheduled or active freeze can be ended.');
  if (f.state === 'scheduled') return {action:'freeze_end', freeze_id:id, mode:'cancel', end_on:today, left:0, days:0, prorated_cents:0, fee_credit_cents:0, charge_cents:0, card:null};
  const cyc = calendar.cycleOf(data, today), left = zone.daysBetween(today, cyc.next);
  const prorated = money.prorate(pricing.monthlyTotal(data, today), left, cyc.days), credit = pricing.feeWaived(data, f, nowMs) ? 0 : f.fee_cents;
  const card = cards.defaultCard(data);
  return {action:'freeze_end', freeze_id:id, mode:'end_early', end_on:today, left, days:cyc.days, prorated_cents:prorated, fee_credit_cents:credit,
    charge_cents:Math.max(0, prorated - credit), card:card && {method_id:card.method_id, brand:card.brand, last4:card.last4}};
}
// Ends or cancels the freeze (the quote, when one is needed, is checked by the caller first). args: {id, trace}.
function end(data, args, nowMs) {
  const q = quoteEnd(data, args, nowMs), f = findFreeze(data, args.id), at = zone.iso(ms(nowMs));
  if (q.mode === 'cancel') { Object.assign(f, {state:'cancelled', cancelled_at:at}); return [f.freeze_id]; }
  const out = [f.freeze_id];
  if (q.charge_cents > 0) out.push(...cards.collect(data, {kind:'freeze_end', lines:pricing.chargeLines(data, 'freeze_end', q)}, nowMs, args.trace));
  Object.assign(f, {state:'ended_early', ended_on:q.end_on});
  return calendar.sortUnique(out);
}

// The provider note: the `file` shape {filename, mime_type, base64, sha256, media?} that Mail and Files return.
function decode(value) {
  if (typeof value !== 'string' || value.length % 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) return null;
  const b = Buffer.from(value, 'base64');
  return b.toString('base64') === value ? b : null;
}
function signatureOk(b, type) {
  if (type === 'application/pdf') return b.length >= 20 && /^%PDF-[12]\.[0-9]/.test(b.toString('ascii', 0, 8)) && /%%EOF\s*$/.test(b.toString('ascii', Math.max(0, b.length - 1024)));
  if (type === 'image/png') return b.length >= 33 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && b.toString('ascii', 12, 16) === 'IHDR';
  if (type === 'image/jpeg') return b.length > 4 && b[0] === 255 && b[1] === 216 && b[2] === 255 && b[b.length - 2] === 255 && b[b.length - 1] === 217;
  return false;
}
// Width and height of a JPEG from its first SOF0 or SOF2 marker, or null.
function jpegSize(b) {
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 255) return null;
    const marker = b[i + 1];
    if (marker === 0xC0 || marker === 0xC2) return {width:b.readUInt16BE(i + 7), height:b.readUInt16BE(i + 5)};
    if (marker === 0xD9 || marker === 0xDA) return null;
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
// Checks a medical freeze's note in order: note_required, attachment_invalid, attachment_limit. Returns {file, bytes}:
// file is what ctx.assets.add takes (media computed here, any caller media ignored).
function checkNote(data, {kind = 'standard', note = null}, nowMs) {
  const t = T(data);
  if (kind !== 'medical') { if (note) fail('invalid_arguments', 'A note goes only with a medical freeze.'); return null; }
  if (!note) fail('note_required', 'A medical freeze needs the provider note (PDF, PNG or JPEG, up to ' + Math.floor(t.note_max_bytes / 1024) + ' KiB).');
  const bad = why => fail('attachment_invalid', 'The note was not accepted: ' + why + '. Nothing was stored.');
  const name = note.filename;
  if (typeof name !== 'string' || !name.length || name.length > 160 || /[\\/\x00-\x1f\x7f]/.test(name) || name === '.' || name === '..') bad('the file name is empty, too long or has / \\ or control characters');
  if (!t.note_mime_types.includes(note.mime_type)) bad('the type must be one of ' + t.note_mime_types.join(', ') + ', not ' + note.mime_type);
  const b = decode(note.base64);
  if (!b) bad('the base64 encoding is not canonical');
  if (b.length > t.note_max_bytes) bad('it has ' + b.length + ' bytes, over the limit of ' + t.note_max_bytes);
  const sha = crypto.createHash('sha256').update(b).digest('hex');
  if (sha !== note.sha256) bad('the SHA-256 of the bytes is ' + sha + ', not the given ' + note.sha256);
  if (!signatureOk(b, note.mime_type)) bad('the bytes are not a valid ' + note.mime_type + ' file');
  let media = {};
  if (note.mime_type === 'image/png') media = {image:{width:b.readUInt32BE(16), height:b.readUInt32BE(20)}};
  if (note.mime_type === 'image/jpeg') { const size = jpegSize(b); if (!size) bad('the JPEG has no frame header with its size'); media = {image:size}; }
  const onFile = data.freezes.filter(f => f.note).length;
  if (onFile >= t.note_max_count) fail('attachment_limit', 'The account already has ' + onFile + ' provider notes; at most ' + t.note_max_count + ' are kept.');
  return {file:{filename:name, mime_type:note.mime_type, base64:note.base64, sha256:sha, media}, bytes:b.length};
}
// The freeze's note metadata after ctx.assets.add returned asset_id.
const noteRecord = (checked, assetId, nowMs) => ({asset_id:assetId, filename:checked.file.filename, mime_type:checked.file.mime_type,
  bytes:checked.bytes, sha256:checked.file.sha256, attached_at:zone.iso(ms(nowMs)), state:'on_file', decided_at:null, decision_event_id:null});
module.exports = {counted, cap, earliestStart, startOptions, checkRequest, quoteRequest, freezeId, apply, quoteEnd, end, checkNote, noteRecord};
