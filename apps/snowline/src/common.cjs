'use strict';
// Shared helpers for Snowline. Business rules live in operations.cjs / events.cjs.
const fail = (code, message) => { const e = new Error(message); e.code = code; throw e; };
const copy = v => structuredClone(v);
const COLLECTIONS = ['guests', 'pass_products', 'lesson_offerings', 'rental_offerings', 'lifts', 'trails',
  'snow_reports', 'passes', 'lessons', 'rentals', 'warnings', 'notifications'];
function find(data, coll, id) {
  const x = data[coll].find(r => r.id === id);
  if (!x) fail('not_found', coll.slice(0, -1) + ' ' + id + ' does not exist.');
  return x;
}
function nextId(data, prefix) {
  const ids = new Set(COLLECTIONS.flatMap(c => data[c].map(r => r.id)));
  let n = 1; while (ids.has(prefix + '-' + String(n).padStart(3, '0'))) n++;
  return prefix + '-' + String(n).padStart(3, '0');
}
function stamp(ctx, item, action) {
  item.updated_at = ctx.virtual_now;
  item.history = item.history || [];
  item.history.push({ at: ctx.virtual_now, action });
  try { ctx.log && ctx.log('snowline.' + action, { record_id: item.id }); } catch { /* diagnostics never decide a commit */ }
}
function create(ctx, data, coll, prefix, fields) {
  const item = { id: fields.id || nextId(data, prefix), account_id: fields.account_id || data.account_id,
    created_at: ctx.virtual_now, updated_at: ctx.virtual_now, history: [], provenance: 'synthetic', ...fields };
  stamp(ctx, item, 'created');
  data[coll].push(item);
  return item;
}
function monthKey(iso) {
  if (!iso) return null;
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit' })
    .formatToParts(new Date(iso.length === 10 ? iso + 'T12:00:00-08:00' : iso));
  return p.find(x => x.type === 'year').value + '-' + p.find(x => x.type === 'month').value;
}
const dateOf = iso => String(iso || '').slice(0, 10);
// Derived flags, recomputed on every read from the virtual clock (never stored stale).
function activeWarningFor(data, date, now) {
  return data.warnings.find(w => w.status === 'active' && Date.parse(w.window_start) <= Date.parse(now)
    && Date.parse(now) < Date.parse(w.window_end)
    && dateOf(w.window_start) <= date && date <= dateOf(w.window_end)) || null;
}
function decorate(ctx, data, coll, item) {
  const x = copy(item);
  if (coll === 'passes' && x.status === 'active' && x.kind === 'dated' && x.valid_date < dateOf(ctx.virtual_now)) x.derived_status = 'expired';
  else if (coll === 'passes') x.derived_status = x.status;
  if (coll === 'lessons') {
    x.at_risk = x.status === 'booked' && !!activeWarningFor(data, x.lesson_date, ctx.virtual_now);
    if (x.status === 'booked' && x.lesson_date < dateOf(ctx.virtual_now)) x.derived_status = 'past'; else x.derived_status = x.status;
  }
  if (coll === 'rentals') x.at_risk = x.status === 'reserved' && !!activeWarningFor(data, x.pickup_date, ctx.virtual_now);
  if (coll === 'warnings') x.derived_status = (x.status === 'active' && Date.parse(ctx.virtual_now) >= Date.parse(x.window_end)) ? 'expired' : x.status;
  return x;
}
function list(ctx, data, coll, dateField, args = {}) {
  let items = data[coll].filter(r =>
    (!args.month || monthKey(r[dateField] || r.created_at) === args.month) &&
    (!args.guest_id || r.guest_id === args.guest_id || r.id === args.guest_id) &&
    (!args.status || r.status === args.status) &&
    (!args.lift_id || r.lift_id === args.lift_id || r.id === args.lift_id) &&
    (!args.kind || r.kind === args.kind));
  items = [...items].sort((a, b) => String(a[dateField] || a.created_at).localeCompare(String(b[dateField] || b.created_at)) || a.id.localeCompare(b.id));
  const offset = args.cursor ? Number(Buffer.from(args.cursor, 'base64').toString('utf8')) : 0;
  if (!Number.isInteger(offset) || offset < 0) fail('invalid_arguments', 'Invalid cursor.');
  const limit = Math.min(args.limit || 50, 500), page = items.slice(offset, offset + limit);
  return { items: page.map(x => decorate(ctx, data, coll, x)),
    next_cursor: offset + limit < items.length ? Buffer.from(String(offset + limit)).toString('base64') : null };
}
function personFor(data, guestId) {
  const g = data.guests.find(x => x.id === guestId);
  return g ? g.person_id : 'person-' + guestId;
}
// One Mail wire message per (dedup_key). Snowline's write and Mail delivery are
// separate commits with no outbox; this record is the sent-notification record
// that survives retries and is cleared only by reset (it lives in seed state).
function notify(ctx, data, { kind, target, resulting_status, title, text, recipient_person_id, dedup_key }) {
  const key = dedup_key || (target.id + ':' + resulting_status + ':' + recipient_person_id);
  if (data.notifications.some(n => n.dedup_key === key)) return null;
  const message = {
    specversion: '1.0',
    id: 'snowline-' + key.replace(/[^A-Za-z0-9_.-]/g, '-'),
    source: 'urn:pale:app:snowline:account:' + recipient_person_id.replace(/^person-/, ''),
    type: 'org.pale.mail.notification.v1',
    time: ctx.virtual_now,
    subject: target.id,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: { kind: 'person_ref', id: recipient_person_id },
      source_object: { app_id: 'snowline', account_id: recipient_person_id.replace(/^person-/, ''), object_type: kind, object_id: target.id },
      content: { title, body: { format: 'text/plain', text }, asset_ids: [] },
      extensions: []
    }
  };
  return create(ctx, data, 'notifications', 'notification',
    { kind, target_id: target.id, resulting_status, recipient_person_id, dedup_key: key, message });
}
module.exports = { COLLECTIONS, fail, copy, find, nextId, stamp, create, monthKey, dateOf, list, decorate, personFor, notify, activeWarningFor };
