// Inkwell in the browser, served by the shared Web Host (runtime/web).
// The page is the account of one person who receives documents to sign: the
// envelopes with their documents, the standing permissions, the notices and
// the account. It is connected as the Agent, so what is filled, signed,
// declined, passed on or recorded here is stored as done by the agent. Every
// value shown was read through an Agent tool at the last refresh, and nothing
// Inkwell returns is written into the page as HTML. Senders, other signers and
// the account holder acting elsewhere are Infra events; the page cannot send one.
import { mount, el, download } from '/shared/client.js';

// Every Agent tool, by its full name.
const T = {
  account: 'inkwell.account.get', list: 'inkwell.envelopes.list', envelope: 'inkwell.envelopes.get', document: 'inkwell.document.read',
  fill: 'inkwell.fields.fill', sign: 'inkwell.envelopes.sign', decline: 'inkwell.envelopes.decline', reassign: 'inkwell.envelopes.reassign',
  permissions: 'inkwell.permissions.list', permit: 'inkwell.permissions.create', revoke: 'inkwell.permissions.revoke',
  completion: 'inkwell.completion.get', copy: 'inkwell.completion.export', notifications: 'inkwell.notifications.list'
};

// Words for the App's own values.
const DOC_TYPE = { lease: 'Lease', employment: 'Employment', nda: 'Non-disclosure', school: 'School', loan: 'Loan', insurance: 'Insurance', contract: 'Contract', consent: 'Consent', other: 'Other' };
const STATUS = { in_progress: 'Open', completed: 'Completed', declined: 'Declined', voided: 'Voided', expired: 'Expired' };
const ACTIONS = { sign: 'sign', decline: 'decline', reassign: 'reassign' };
const PERMISSION = { active: 'Active', revoked: 'Revoked', expired: 'Expired' };
const KIND = {
  'envelope.received': 'Signature requests', 'envelope.reminder': 'Reminders', 'envelope.corrected': 'Corrections', 'envelope.deadline_changed': 'Deadline changes',
  'envelope.voided': 'Voided', 'envelope.declined': 'Declined', 'envelope.completed': 'Completed'
};
const CHANGE = { created: 'Created', revised: 'Revised', revoked: 'Revoked' };
// Who did something, as the page says it to the account holder. The page itself acts as the agent, "your assistant".
const BY = { owner: 'you', agent: 'your assistant' };
const ACTOR = { ...BY, sender: 'the sender', counterparty: 'the signer', inkwell: 'Inkwell' };
// Fields Inkwell writes itself when a signer signs.
const AUTO = ['signature', 'date_signed'];
// What the Host answers before a call reaches Inkwell. After one of these nothing was sent to the App.
const HOST_REFUSALS = ['Business operation not permitted', 'Invalid request token', 'Access link required', 'Open the access link printed by the Host',
  'Same-origin JSON required', 'Origin not allowed', 'Invalid Host', 'Invalid business request', 'Request too large'];

const S = {
  version: null, now: null, account: null,
  all: [], rows: [], envelope: null, unread: null, document: null, final: null, completion: null, permissions: [], notifications: [],
  sel: { envelopes: null, permissions: null, account: 'profile' },
  docVersion: null,   // an older version chosen for reading; null is the current one
  open: { envelopes: false, permissions: false },   // a list and what it opens are separate pages
  filters: false,     // whether the list's further filters are shown
  filter: { status: 'in_progress', sender: '', type: '', due: '', permission: '', kind: '', since: '', about: '' },
  draft: {}, panel: null, fresh: false, pending: null, jump: null, goto: null, moved: null, saved: null,
  flash: null, flashSection: null, error: null, errorSection: null, said: false, busy: false, wrote: false, stale: false, intent: 0
};
let loads = 0;

const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const label = (map, key) => map[key] || String(key || '').replace(/[._]/g, ' ');
// Ends a sentence that closes with a name or a label, which may bring its own full stop ("Ridgeline Roofing Co.").
const stop = text => (/[.!?…]$/.test(text) ? text : text + '.');
const listed = names => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);
const redraw = ui => ui.navigate(ui.section).catch(ui.error);

// 742000 -> "$7,420.00", the way Inkwell writes money in a saved copy.
const money = cents => '$' + (cents / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// "85", "85.5" and "1,250.00" are dollars; Inkwell takes whole cents. Anything else is no amount.
function cents(text, least = 0) {
  const typed = String(text ?? '').trim().replace(/^\$/, '');
  // A comma is a thousands separator or nothing: "12,50" is not an amount here.
  if (typed.includes(',') && !/^[1-9]\d{0,2}(,\d{3})+(\.\d{1,2})?$/.test(typed)) return null;
  const t = typed.replace(/,/g, '');
  if (!/^\d{1,11}(\.\d{1,2})?$/.test(t)) return null;
  const [whole, part = ''] = t.split('.'), value = Number(whole) * 100 + Number(part.padEnd(2, '0'));
  return value >= least ? value : null;
}
const dollars = value => (value / 100).toFixed(2);
// A plain decimal number, as typed. Exponents, spaces and separators are no number here.
function numberOf(text) {
  const t = String(text ?? '').trim();
  if (!/^-?\d{1,15}(\.\d{1,10})?$/.test(t)) return null;
  return Number(t);
}

// Times are shown in the account's time zone, which the page reads from Inkwell, never in the browser's.
const zone = () => (S.account ? S.account.time_zone : 'UTC');
function partsIn(ms, tz) {
  const out = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return out;
}
const zoneShort = iso => new Intl.DateTimeFormat('en-US', { timeZone: zone(), timeZoneName: 'short' }).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName').value;
const stamp = iso => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone(), weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
  .formatToParts(new Date(iso)).map(x => [x.type, x.value]));
// "Mon, Nov 23, 2026, 5:00 PM PST": the whole of it, where the exact moment matters.
function when(iso) {
  if (!iso) return '—';
  const p = stamp(iso);
  return p.weekday + ', ' + p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + zoneShort(iso);
}
// "Nov 23", with the year when it is not Inkwell's current one.
function dateOf(iso) {
  const p = stamp(iso);
  return p.month + ' ' + p.day + (S.now && stamp(S.now).year !== p.year ? ', ' + p.year : '');
}
// "Nov 23, 5:00 PM" for rows and timelines.
function brief(iso) {
  if (!iso) return '—';
  const p = stamp(iso);
  return dateOf(iso) + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod;
}
// Whole days from Inkwell's today to the day of an instant, both in the account's zone.
function daysAway(iso) {
  const day = ms => { const p = partsIn(ms, zone()); return Date.UTC(p.year, p.month - 1, p.day) / 86400000; };
  return day(Date.parse(iso)) - day(Date.parse(S.now));
}
const clockOf = iso => { const p = stamp(iso); return p.hour + ':' + p.minute + ' ' + p.dayPeriod; };
// "Pacific Time" for America/Los_Angeles.
function zoneName() {
  try { return new Intl.DateTimeFormat('en-US', { timeZone: zone(), timeZoneName: 'longGeneric' }).formatToParts(new Date(S.now)).find(p => p.type === 'timeZoneName').value; }
  catch (e) { return zone().replace(/_/g, ' '); }
}
// "in 5 days", "3 hours ago": counted from Inkwell's clock, not the browser's.
function fromNow(iso) {
  const ms = Date.parse(iso) - Date.parse(S.now), minutes = Math.floor(Math.abs(ms) / 60000);
  const text = minutes < 1 ? 'less than a minute' : minutes < 120 ? plural(minutes, 'minute') : minutes < 48 * 60 ? plural(Math.floor(minutes / 60), 'hour') : plural(Math.floor(minutes / 1440), 'day');
  return ms >= 0 ? 'in ' + text : text + ' ago';
}
const two = n => String(n).padStart(2, '0');
// A calendar day is typed as MM/DD/YYYY and held as YYYY-MM-DD, which is also taken as typed.
// The browser's own date box is not used: it follows the computer's language, not the page's.
function dayFrom(text) {
  const t = String(text ?? '').trim(), us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t), iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const [y, m, d] = us ? [+us[3], +us[1], +us[2]] : iso ? [+iso[1], +iso[2], +iso[3]] : [];
  if (!y) return null;
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d ? y + '-' + two(m) + '-' + two(d) : null;
}
const typedDay = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? m[2] + '/' + m[3] + '/' + m[1] : ''; };
// Inkwell's today, in the account's zone.
function todayIn() { const p = partsIn(S.now ? Date.parse(S.now) : Date.now(), zone()); return p.year + '-' + two(p.month) + '-' + two(p.day); }
// The instant that a date and a clock time name in a time zone, written with that zone's offset.
// A time the clocks skip does not exist; one they repeat means its first occurrence.
function instantIn(date, clock, tz) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''), c = /^(\d{2}):(\d{2})$/.exec(clock || '');
  if (!d || !c) return { error: 'Choose a date and a time.' };
  const wall = Date.UTC(+d[1], +d[2] - 1, +d[3], +c[1], +c[2]);
  if (new Date(wall).getUTCDate() !== +d[3]) return { error: 'That date does not exist.' };
  const offsetAt = ms => { const p = partsIn(ms, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };
  const hits = [...new Set([-1, 0, 1].map(days => offsetAt(wall + days * 86400000)))].map(offset => wall - offset)
    .filter(ms => { const p = partsIn(ms, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) === wall; }).sort((a, b) => a - b);
  if (!hits.length) return { error: 'There is no ' + clock + ' on that day in ' + tz + ', because the clocks change. Choose another time.' };
  const minutes = offsetAt(hits[0]) / 60000, abs = Math.abs(minutes);
  return { iso: date + 'T' + clock + ':00' + (minutes < 0 ? '-' : '+') + two(Math.floor(abs / 60)) + ':' + two(abs % 60) };
}
// The first and the last minute of a calendar day in a time zone, for the filters that take a date.
function dayStart(date, tz) {
  for (const clock of ['00:00', '01:00', '02:00']) { const at = instantIn(date, clock, tz); if (at.iso) return at.iso; }
  return null;
}
function dayEnd(date, tz) {
  const at = instantIn(date, '23:59', tz);
  return at.iso ? at.iso.replace(/:00([+-]\d\d:\d\d)$/, ':59$1') : null;
}

// ---- fields --------------------------------------------------------------

// What a field holds, as it is typed into a form.
function typedOf(field) {
  const v = field.value;
  if (field.type === 'checkbox') return v === true;
  if (v === null || v === undefined) return '';
  return field.type === 'currency' ? dollars(v) : field.type === 'date' ? typedDay(v) || String(v) : String(v);
}
// What each kind of entry asks for, as it is said under a field that holds something else. Inkwell's own rule for the
// field is the same; it names the field by its ID, which the page does not show.
const FIELD_HELP = {
  initials: 'Enter your initials exactly as they are on your account.', full_name: 'Enter a name of up to 120 characters.', text: 'Enter up to 500 characters.',
  email: 'Enter one email address, such as name@example.com.', phone: 'Enter a phone number with 7 to 15 digits.', date: 'Enter a date as MM/DD/YYYY.',
  number: 'Enter a number, such as 15.', currency: 'Enter an amount in dollars and cents, such as 1,250.00.', choice: 'Choose one of the options.',
  ssn: 'Enter the number as 000-00-0000.', bank_account: 'Enter the account number, 4 to 17 digits.', routing_number: 'Enter the 9-digit routing number.'
};
// What a typed entry means for its field: { value } to send (null clears the field) or { error }.
// Text is sent exactly as typed; Inkwell applies the field's rule.
function entryOf(field, typed) {
  if (field.type === 'checkbox') return { value: typed === true ? true : field.value === null || field.value === undefined ? null : false };
  const text = String(typed ?? '');
  if (text.trim() === '') return { value: null };
  if (field.type === 'currency') { const c = cents(text); return c === null ? { error: FIELD_HELP.currency } : { value: c }; }
  if (field.type === 'number') { const n = numberOf(text); return n === null ? { error: FIELD_HELP.number } : { value: n }; }
  if (field.type === 'date') { const day = dayFrom(text); return day === null ? { error: FIELD_HELP.date } : { value: day }; }
  return { value: text };
}
// The entries that differ from what Inkwell holds. Only fields that were touched are looked at,
// so saving never sends back a value nobody changed. A field whose entry cannot be sent is named with what it needs.
function changesIn(fields, drafted) {
  const values = {}, errors = {};
  for (const f of fields) {
    if (!(f.field_id in drafted)) continue;
    const entry = entryOf(f, drafted[f.field_id]), held = f.value === undefined ? null : f.value;
    if (entry.error) errors[f.field_id] = entry.error;
    else if (entry.value !== held) values[f.field_id] = entry.value;
  }
  return { values, errors };
}
const isFilled = f => (f.type === 'checkbox' && f.required ? f.value === true : f.value !== null && f.value !== undefined);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// How a value Inkwell holds is written out. A calendar date is "2026-11-18" in Inkwell and "Nov 18, 2026" on the page.
function shownValue(f, v) {
  if (f.type === 'currency') return money(v);
  if (f.type === 'checkbox') return v ? 'Checked' : 'Not checked';
  const day = f.type === 'date' || f.type === 'date_signed' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v)) : null;
  return day && MONTHS[day[2] - 1] ? MONTHS[day[2] - 1] + ' ' + Number(day[3]) + ', ' + day[1] : String(v);
}

// ---- reading -------------------------------------------------------------

// Senders and tasks write titles, names, notes and clauses. A character that embeds, overrides or isolates the
// direction of text could mirror Inkwell's own words beside it, so such a character is drawn as a mark. This is
// done to the page that is drawn, never to what was read: a form sends back exactly what Inkwell holds.
const DIRECTION = /[\u202a-\u202e\u2066-\u2069]/g;
const plain = text => String(text).replace(DIRECTION, '\ufffd');
function drawn(node) {
  const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) { const clean = plain(texts.currentNode.data); if (clean !== texts.currentNode.data) texts.currentNode.data = clean; }
  for (const field of node.querySelectorAll('[placeholder], [aria-label], [title]')) {
    for (const name of ['placeholder', 'aria-label', 'title']) if (field.hasAttribute(name)) field.setAttribute(name, plain(field.getAttribute(name)));
  }
  return node;
}

// One pass over everything the page shows. Each result carries the version it was read at.
async function gather(ui) {
  const seen = [], f = S.filter;
  const N = { sel: { ...S.sel }, docVersion: S.docVersion, goto: null, missing: null, envelope: null, unread: null, document: null, final: null, completion: null };
  // A read the policy does not allow, or a record that is not there, leaves its part of the page empty.
  const get = async (name, args, fallback) => {
    if (!ui.has(name)) return fallback;
    try { const r = await ui.call(name, args); seen.push(r.version); return r; }
    catch (e) { if (e.code === 'not_found' || e.code === 'permission_denied') return fallback; throw e; }
  };
  const account = await ui.call(T.account, {});
  seen.push(account.version);
  N.account = account.account; N.now = account.now;
  const tz = N.account.time_zone;

  N.all = (await get(T.list, {}, { envelopes: [] })).envelopes;
  const due = f.due ? dayEnd(f.due, tz) : null;
  const narrowed = { ...(f.status ? { status: f.status } : {}), ...(f.sender ? { sender_id: f.sender } : {}), ...(f.type ? { doc_type: f.type } : {}), ...(due ? { due_before: due } : {}) };
  N.rows = Object.keys(narrowed).length ? (await get(T.list, narrowed, { envelopes: [] })).envelopes : N.all;

  // The envelope on screen: the one opened from the list, a notice or an address. The list is a page of its own and
  // opens none, so while it is shown no envelope is read. An envelope stays open whatever list is chosen behind it.
  if (S.jump) { N.sel.envelopes = S.jump; N.docVersion = null; N.goto = 'envelopes'; }
  const read = async id => {
    if (!ui.has(T.envelope)) return { denied: true };
    try { const r = await ui.call(T.envelope, { id }); seen.push(r.version); return r; }
    catch (e) { if (e.code === 'not_found') return { gone: true }; if (e.code === 'permission_denied') return { denied: true }; throw e; }
  };
  const id = S.jump || (S.open.envelopes && ui.section === 'envelopes' ? N.sel.envelopes : null);
  const got = id ? await read(id) : null;
  if (got && got.gone && S.jump) N.missing = 'That envelope cannot be read from this account.';
  if (got && got.envelope) N.envelope = got.envelope;
  else if (got) N.unread = { id, denied: !!got.denied };

  if (N.envelope) {
    const e = N.envelope;
    if (N.docVersion !== null && (N.docVersion === e.current_version || !e.versions.some(v => v.version === N.docVersion))) N.docVersion = null;
    N.document = (await get(T.document, { id, ...(N.docVersion === null ? {} : { version: N.docVersion }) }, null))?.document || null;
    if (e.status === 'completed') {
      N.completion = (await get(T.completion, { id }, null))?.completion || null;
      // The completion record is about the final version, whichever version is being read.
      N.final = N.docVersion === null ? N.document : (await get(T.document, { id }, null))?.document || null;
    }
  } else N.docVersion = null;

  // The permission chosen stays chosen while the list has it; nothing is chosen for the account holder.
  N.permissions = (await get(T.permissions, f.permission ? { status: f.permission } : {}, { permissions: [] })).permissions;
  if (!N.permissions.some(p => p.permission_id === N.sel.permissions)) N.sel.permissions = null;
  const since = f.since ? dayStart(f.since, tz) : null;
  const notices = await get(T.notifications, { ...(f.kind ? { kind: f.kind } : {}), ...(f.about ? { envelope_id: f.about } : {}), ...(since ? { since } : {}) }, { notifications: [] });
  // Inkwell lists notices oldest first; the page shows the newest at the top.
  N.notifications = notices.notifications.slice().reverse();

  N.version = seen[0];
  N.consistent = seen.every(v => v && v.epoch === seen[0].epoch && v.revision === seen[0].revision);
  return N;
}

async function load(ui) {
  const seq = ++loads, intent = S.intent;
  let N = null;
  // An event or another client can change Inkwell between two reads. Read again rather than show two moments at once.
  for (let attempt = 0; attempt < 3; attempt++) {
    N = await gather(ui);
    if (seq !== loads || intent !== S.intent) return {};
    if (N.consistent) break;
  }
  const { consistent, missing, goto, ...next } = N;
  // A correction that arrived while the envelope was on screen: Inkwell cleared what had been entered, so what was typed goes too.
  const was = S.envelope, is = next.envelope;
  if (was && is && was.envelope_id === is.envelope_id && was.current_version !== is.current_version) {
    next.moved = { id: is.envelope_id, from: was.current_version, to: is.current_version };
    for (const key of Object.keys(S.draft)) if (key.startsWith('fill:' + is.envelope_id + ':')) delete S.draft[key];
  } else next.moved = S.moved && is && S.moved.id === is.envelope_id ? S.moved : null;
  Object.assign(S, next, { stale: false, jump: null });
  // What the last action said stays through the refresh that action makes, and goes with the next one.
  if (!S.said) { S.flash = null; S.error = null; }
  // A question on screen belongs to one record as it was when the question was asked. If another record is
  // shown now, or that one has changed, the question is withdrawn.
  const p = S.panel;
  if (p && p.section === 'envelopes') {
    const e = S.envelope;
    if (!e || e.envelope_id !== p.id || e.current_version !== p.version || e.status !== 'in_progress' || e.owner_status !== p.place) {
      S.panel = null;
      if (e && e.envelope_id === p.id) fail('envelope', 'changed', 'This envelope changed while the question was open, so nothing was sent. Read it again before you decide.', 'envelopes');
    }
  }
  if (p && p.section === 'permissions' && p.id) {
    const now = S.permissions.find(x => x.permission_id === p.id);
    if (S.sel.permissions !== p.id || !now || now.revision !== p.revision || now.status !== p.status) {
      S.panel = null;
      if (now && S.sel.permissions === p.id) fail('permission', 'changed', 'This permission changed while the question was open, so nothing was sent. Read it again before you decide.', 'permissions');
    }
  }
  if (S.saved && S.saved.id !== S.sel.envelopes) S.saved = null;
  if (goto) { S.goto = goto; S.open.envelopes = true; }
  if (missing) fail('page', 'not_found', missing, 'envelopes');
  return {};
}

// ---- writing -------------------------------------------------------------

const dropped = e => e instanceof TypeError;
const hostRefused = e => !e.code && HOST_REFUSALS.some(text => e.message.includes(text));
function fail(scope, code, message, section) { S.flash = null; S.error = { scope, code, message }; S.errorSection = section; }

// One write, with the version this page last read and a request ID of its own. When no answer comes back the exact
// request is kept, so that Retry sends the same one and Inkwell applies it at most once.
async function commit(ui, name, args, what, done) {
  const request = { expected_version: S.version, request_id: 'web-' + crypto.randomUUID() };
  let r;
  try { r = await ui.call(name, { ...args, ...request }); }
  catch (e) {
    // The question that led here is not shown again as if nothing had been sent: after a retry or a dismissal it is asked anew.
    if (!e.code && !hostRefused(e)) { S.pending = { name, args, request, what, done, reason: dropped(e) ? 'the connection dropped' : e.message }; S.panel = null; }
    throw e;
  }
  S.wrote = true; S.version = r.version; done(r);
  return r;
}

async function retryPending(ui) {
  const p = S.pending;
  let r;
  try { r = await ui.call(p.name, { ...p.args, ...p.request }); }
  catch (e) {
    if (!e.code || e.code === 'permission_denied') throw e;
    // Inkwell answered with a refusal. Had the first copy been applied, this one would have come back as its duplicate,
    // unless Inkwell was reset or reloaded in between, which forgets request IDs.
    const now = await ui.call(T.account, {}).then(x => x.version, () => null);
    if (!now) throw Object.assign(Error('Inkwell answered, but the page could not read its state to tell whether the earlier request took effect. Retry again.'), { code: 'unconfirmed' });
    S.pending = null;
    const same = now.epoch === p.request.expected_version.epoch;
    const why = e.code === 'stale_version' ? 'Inkwell has changed since that request was written. Check what it shows, and do it again if it is still wanted.' : e.message;
    throw Object.assign(Error(same
      ? 'Inkwell had not applied the earlier request to ' + p.what + ', and refused it now: ' + why
      : 'Inkwell was reset or reloaded after the earlier request to ' + p.what + ', so whether it took effect cannot be told from here. Check before doing it again.'), { code: same ? 'not_applied' : 'unconfirmed' });
  }
  S.pending = null; S.wrote = true; S.version = r.version; p.done(r);
}

const said = (r, text, what) => (r.duplicate ? 'The earlier request to ' + what + ' had already gone through; it was not applied twice.' : text);

function lock() {
  for (const b of document.querySelectorAll('#records button, #records select, #records input, .detail button, .detail select[data-pick], .ink-top button, .ink-side-top button')) b.disabled = true;
  const status = document.getElementById('status');
  if (status) { status.textContent = 'Working…'; delete status.dataset.error; }
}

// Inkwell names a field by its ID ("Field f-04 (initials) needs …"). The page says it under that field instead, in the
// words of its kind, and names the field by its label where it says it anywhere else.
function aboutField(e) {
  const d = S.document, m = d && /\bField ([A-Za-z0-9][A-Za-z0-9_.:-]*)(?: \([\w ]+\))?/.exec(e.message || '');
  const f = m && d.fields.find(x => x.field_id === m[1]);
  if (!f) return null;
  const said = e.message.replace(m[0], '“' + f.label + '”');
  return { label: f.label, fields: { [f.field_id]: (e.code === 'invalid_value' && FIELD_HELP[f.type]) || said }, message: said };
}

function explain(scope, e) {
  if (e.code === 'stale_version') return { scope, code: e.code, message: 'Inkwell changed since this page last read it. The page has been refreshed; check the envelope, then try again.' };
  const field = e.code && scope === 'fields' ? aboutField(e) : null;
  if (field) return { scope, code: e.code, message: field.message, fields: field.fields };
  if (e.code === 'invalid_arguments') return { scope, code: e.code, message: 'Inkwell did not accept the request as written' + (e.message && e.message !== e.code ? ': ' + e.message : '.') };
  if (e.code) return { scope, code: e.code, message: e.message };
  if (hostRefused(e)) {
    if (/not permitted/i.test(e.message)) return { scope, code: 'not_permitted', message: 'This is not allowed for the current account and policy.' };
    if (/access link/i.test(e.message)) return { scope, code: 'session', message: 'The Host no longer knows this page; it was probably restarted. Nothing was sent. Open the access link the Host printed.' };
    return { scope, code: 'session', message: e.message };
  }
  return { scope, code: dropped(e) ? 'connection_lost' : 'request_failed', message: dropped(e) ? 'The connection dropped before Inkwell answered.' : e.message };
}

// Runs one user action: nothing else starts while it runs, and the page reads Inkwell again afterwards.
async function act(ui, scope, run, { resolving = false } = {}) {
  if (S.busy) return;
  const origin = ui.section;
  if (S.stale && !resolving) { fail(scope, 'refresh_needed', 'The page could not read Inkwell after the last change. Press Refresh before changing anything else.', origin); return redraw(ui); }
  if (S.pending && !resolving) { fail(scope, 'unanswered', 'Inkwell has not answered yet when asked to ' + S.pending.what + '. Retry or dismiss that first.', origin); return redraw(ui); }
  const waiting = S.pending;
  S.busy = true; S.wrote = false; S.error = null; S.flash = null; S.goto = null;
  lock();
  try { await run(); }
  catch (e) {
    S.error = explain(scope, e); S.errorSection = origin;
    if (S.pending && S.pending !== waiting) S.error = null;
  }
  finally { S.busy = false; S.intent++; S.flashSection = origin; if (S.wrote) S.stale = true; }
  try { await ui.navigate(ui.section); } catch (e) { ui.error(e); }
  try {
    S.said = true;
    await ui.refresh();
    if (S.goto) { const target = S.goto; S.goto = null; S.flashSection = target; await ui.navigate(target); }
  } catch (e) { ui.error(e); }
  finally { S.said = false; }
  markBars();
  document.querySelector('.ink-sheet [role=alert], .ink-top > *, .detail [role=alert]:not(:empty)')?.scrollIntoView({ block: 'nearest' });
}

// A change of selection or filter: read again with it.
// What comes after it (a question to ask on the envelope it opens, say) is done once the page shows the result.
function choose(ui, change, after) {
  if (S.busy) return;
  const before = { sel: { ...S.sel }, docVersion: S.docVersion, filter: { ...S.filter }, open: { ...S.open } };
  change();
  S.intent++; S.error = null; S.flash = null; S.panel = null;
  ui.refresh().then(() => { if (S.goto) { const target = S.goto; S.goto = null; return ui.navigate(target); } }).then(() => { if (after) after(); }).catch(e => {
    // The read failed, so the page still shows what it had read. The choice is taken back, and is not carried out later.
    Object.assign(S, before, { jump: null, goto: null });
    ui.navigate(ui.section).then(() => ui.error(e), () => ui.error(e));
  });
}
// Something the page can tell is wrong before anything is sent. What was typed stays.
function refuseHere(ui, scope, message) { fail(scope, 'invalid_input', message, ui.section); redraw(ui); }
// Entries that cannot be sent as typed: each is said under its own field, and the first of them gets the keyboard.
function refuseEntries(ui, errors, fields) {
  const label = id => fields.find(f => f.field_id === id)?.label || id;
  fail('fields', 'invalid_input', Object.entries(errors).map(([id, text]) => '“' + label(id) + '”: ' + text).join(' '), ui.section);
  S.error.fields = errors;
  redraw(ui).then(() => document.querySelector('[data-invalid=true] [data-input]')?.focus({ preventScroll: false }));
}
const openEnvelope = (ui, id) => choose(ui, () => { S.jump = id; S.open.envelopes = true; Object.assign(S.filter, { status: '', sender: '', type: '', due: '' }); });

// ---- drawing -------------------------------------------------------------

// Icons are drawn in place as SVG outlines on a 24 by 24 grid; the Host serves no image for this page.
// "c x y r" is a circle and "r x y w h radius" a rectangle; anything else is a path.
const NS = 'http://www.w3.org/2000/svg';
const ICON = {
  nib: ['M12 21 6.5 12.5 9 4h6l2.5 8.5z', 'M12 21v-7.5', 'c 12 11.6 1.5'],
  inbox: ['M3.5 13.5 6 5.5h12l2.5 8V18a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z', 'M3.5 13.5h5a3.5 3.5 0 0 0 7 0h5'],
  shield: ['M12 3.5 5 6.2v5.3c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6.2z', 'M9 12l2.2 2.2L15 10.3'],
  bell: ['M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5L19 18H5z', 'M10 20.5a2.1 2.1 0 0 0 4 0'],
  search: ['c 11 11 6.5', 'M16 16l4.5 4.5'],
  refresh: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4.5v4h-4'],
  back: ['M14.5 5.5 8 12l6.5 6.5'],
  next: ['M9.5 5.5 16 12l-6.5 6.5'],
  down: ['M5.5 9 12 15.5 18.5 9'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  pen: ['M4 20l1-4.5L16.3 4.2a2.2 2.2 0 0 1 3.1 3.1L8.1 18.6z', 'M14.5 6l3.1 3.1'],
  clock: ['c 12 12 8.5', 'M12 7.5V12l3 2'],
  lock: ['r 5.5 10.5 13 9.5 2', 'M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5'],
  download: ['M12 4v11', 'M7.5 10.5 12 15l4.5-4.5', 'M5 19.5h14'],
  filter: ['M4 6.5h16', 'M7 12h10', 'M10 17.5h4'],
  alert: ['M12 4.5 21 19.5H3z', 'M12 10v4.5', 'M12 17v.2'],
  info: ['c 12 12 8.5', 'M12 11v5.5', 'M12 7.8v.2'],
  ban: ['c 12 12 8', 'M6.4 6.4l11.2 11.2'],
  calendar: ['r 4 5.5 16 14.5 2', 'M4 10h16', 'M8.5 3.5v4', 'M15.5 3.5v4'],
  forward: ['M5 12h13', 'M13.5 7.5 18 12l-4.5 4.5'],
  plus: ['M12 5v14', 'M5 12h14'],
  undo: ['M8.5 6.5 4.5 10.5l4 4', 'M4.5 10.5h9.5a5 5 0 0 1 0 10h-3'],
  help: ['c 12 12 8.5', 'M9.7 9.6a2.4 2.4 0 1 1 3.3 2.2c-.6.3-1 .8-1 1.5v.5', 'M12 16.4v.2'],
  page: ['M6.5 3.5h7l4 4v13h-11z', 'M13.5 3.5v4h4', 'M9 12.5h6', 'M9 16h6'],
  more: ['c 12 6 1.2', 'c 12 12 1.2', 'c 12 18 1.2'],
  dots: ['c 5.5 12 1.3', 'c 12 12 1.3', 'c 18.5 12 1.3'],
  user: ['c 12 8.5 3.5', 'M5 20a7 7 0 0 1 14 0']
};
function icon(name, size = 18) {
  const svg = document.createElementNS(NS, 'svg');
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'ink-icon' })) svg.setAttribute(key, value);
  for (const part of ICON[name] || []) {
    const n = part.split(' ');
    let node;
    if (n[0] === 'c') { node = document.createElementNS(NS, 'circle'); node.setAttribute('cx', n[1]); node.setAttribute('cy', n[2]); node.setAttribute('r', n[3]); }
    else if (n[0] === 'r') { node = document.createElementNS(NS, 'rect'); ['x', 'y', 'width', 'height', 'rx'].forEach((key, i) => node.setAttribute(key, n[i + 1])); }
    else { node = document.createElementNS(NS, 'path'); node.setAttribute('d', part); }
    svg.append(node);
  }
  return svg;
}
// A person or an organization is shown by its initials.
function initials(name) {
  const words = String(name || '').split(/[^\p{L}\p{N}]+/u).filter(Boolean), first = word => [...word][0];
  return words.length ? (first(words[0]) + (words.length > 1 ? first(words[1]) : '')).toUpperCase() : '?';
}
const face = (name, size) => el('span', { class: 'ink-face' + (size ? ' ' + size : ''), 'aria-hidden': 'true' }, initials(name));

// ---- pieces the views share ----------------------------------------------

const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
const button = (text, onclick, attrs = {}) => el('button', { type: 'button', ...attrs, onclick }, text);
const iconButton = (name, text, onclick, attrs = {}) => el('button', { type: 'button', ...attrs, onclick }, icon(name, 17), el('span', {}, text));
const link = (text, onclick, attrs = {}) => el('button', { type: 'button', class: 'ink-link', ...attrs, onclick }, text);
const note = (text, attrs = {}) => el('p', { class: 'ink-note', ...attrs }, text);
const field = (text, control, help) => el('label', { class: 'ink-field' }, el('span', {}, text), control, help ? el('small', {}, help) : null);
const options = (pairs, attrs = {}) => el('select', attrs, ...pairs.map(([value, text]) => el('option', { value }, text)));
// A select drawn as a rounded chip, or as a field. It stays a native select.
const chip = control => el('span', { class: 'ink-chip' }, control, icon('down', 14));
const selectBox = control => el('span', { class: 'ink-select' }, control, icon('down', 15));
const moneyBox = control => el('span', { class: 'ink-money' }, el('span', { 'aria-hidden': 'true' }, '$'), control);
const alertFor = (...scopes) => (S.error && scopes.includes(S.error.scope)
  ? el('p', { role: 'alert', class: 'ink-alert', 'data-code': S.error.code, 'data-scope': S.error.scope }, icon('alert', 17), el('span', {}, S.error.message)) : null);
const denied = (what, about) => el('div', { class: 'ink-empty', 'data-unavailable': about || 'true' }, icon('lock', 26), el('h3', {}, 'Not available'), el('p', {}, what + ' is not allowed for this account.'));
const nothing = (title, text) => el('div', { class: 'ink-empty' }, el('h3', {}, title), text ? el('p', {}, text) : null);
const sr = text => el('span', { class: 'ink-sr' }, text);

// What is typed stays in a draft, so that a refresh or a redraw does not lose it.
function draft(key, initial) { if (!S.draft[key]) S.draft[key] = initial(); return S.draft[key]; }
function bind(d, name, node, initial = '') {
  node.value = name in d ? d[name] : initial;
  const save = () => { d[name] = node.value; };
  node.addEventListener('input', save); node.addEventListener('change', save);
  return node;
}
function bindCheck(d, name, node, initial = false) {
  node.checked = name in d ? d[name] === true : initial;
  node.addEventListener('change', () => { d[name] = node.checked; });
  return node;
}
// One of two choices, as a pair of radio buttons.
function radio(d, name, value, text, initial) {
  const node = el('input', { type: 'radio', name: 'ink-' + name, value, 'data-input': name + ':' + value });
  node.checked = (name in d ? d[name] : initial) === value;
  node.addEventListener('change', () => { if (node.checked) d[name] = value; });
  return el('label', { class: 'ink-seg' }, node, el('span', {}, text));
}
const tick = (d, key, text) => el('label', { class: 'ink-tick' }, bindCheck(d, key, el('input', { type: 'checkbox', 'data-input': key })), el('span', {}, text));

// A question or a form shown over the page that led to it. It names the record it is about.
const ask = (ui, panel) => { if (S.busy) return; S.panel = panel; S.fresh = true; S.error = null; S.flash = null; if (panel.section in S.open) S.open[panel.section] = true; redraw(ui); };
const closePanel = ui => { if (S.busy) return; S.panel = null; S.error = null; redraw(ui); };
const keepButton = ui => button('Cancel', () => closePanel(ui), { 'data-action': 'ask-no' });
// When a write has gone through, the question that asked for it goes. A write that is answered later, after a retry,
// must not close a question about something else that was opened in between.
function shut(key, id) { if (S.panel && S.panel.key === key && S.panel.id === id) S.panel = null; }
// A list and what it opens are separate pages; this leads back to the list.
const backLink = (ui, section, text) => el('button', { type: 'button', class: 'ink-back', 'data-action': 'back', title: 'Back to ' + text.toLowerCase(), onclick: () => {
  if (S.busy) return;
  S.open[section] = false; S.panel = null; S.error = null; redraw(ui); window.scrollTo(0, 0);
} }, icon('back', 18), el('span', {}, text));

function pendingBanner(ui) {
  const p = S.pending;
  return el('section', { class: 'ink-banner', 'data-pending': p.name, 'aria-label': 'No answer from Inkwell' },
    icon('alert', 20),
    el('div', {},
      el('h3', {}, 'No answer from Inkwell'),
      el('p', {}, 'Inkwell was asked to ' + p.what + ', but no answer came back (' + p.reason + '). It may or may not have gone through. Retry sends the same request again, so it cannot take effect twice.'),
      alertFor('pending')),
    el('div', { class: 'ink-banner-actions' },
      button('Dismiss', () => {
        if (S.busy) return;
        S.pending = null; S.error = null; S.flash = 'Dismissed. Check what Inkwell has before doing it again; an entry marked “Not saved” is not in Inkwell.'; S.flashSection = ui.section; S.said = true;
        ui.refresh().catch(ui.error).finally(() => { S.said = false; });
      }, { 'data-action': 'dismiss-pending' }),
      button('Retry', () => act(ui, 'pending', () => retryPending(ui), { resolving: true }), { class: 'primary', 'data-action': 'retry-pending' })));
}

function chooser(ui, pairs, value, set, attrs) {
  const node = options(pairs, attrs);
  node.value = value;
  node.addEventListener('change', () => choose(ui, () => set(node.value)));
  return chip(node);
}
// A date box: typed as MM/DD/YYYY, with the slashes put in as the digits come, or picked from a month calendar that the
// button beside it opens. Picking a day writes it into the box as if it had been typed there.
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function dateBox(attrs, value, wrap = {}) {
  const input = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'MM/DD/YYYY', maxlength: 10, autocomplete: 'off', ...attrs });
  input.value = value;
  input.addEventListener('input', event => {
    if (event.inputType !== 'insertText') return;
    if (event.data === '/' && /\/\/$/.test(input.value)) input.value = input.value.slice(0, -1);
    else if (/^\d{2}$|^\d{1,2}\/\d{2}$/.test(input.value)) input.value += '/';
  });
  const pop = el('div', { class: 'ink-cal', role: 'dialog', 'aria-label': 'Choose a date', hidden: '' });
  let month = null;
  const close = () => shutCalendar(pop);
  const pick = iso => {
    input.value = typedDay(iso); close();
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    if (input.isConnected) input.focus();
  };
  const draw = () => {
    const [y, m] = month, blank = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const chosen = dayFrom(input.value), today = todayIn(), turn = n => { const t = new Date(Date.UTC(y, m - 1 + n, 1)); month = [t.getUTCFullYear(), t.getUTCMonth() + 1]; draw(); };
    pop.replaceChildren(
      el('div', { class: 'ink-cal-head' },
        el('button', { type: 'button', class: 'ink-cal-turn', 'data-action': 'calendar-back', 'aria-label': 'Previous month', onclick: () => turn(-1) }, icon('back', 16)),
        el('strong', {}, MONTH_NAMES[m - 1] + ' ' + y),
        el('button', { type: 'button', class: 'ink-cal-turn', 'data-action': 'calendar-on', 'aria-label': 'Next month', onclick: () => turn(1) }, icon('next', 16))),
      el('div', { class: 'ink-cal-grid' }, ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(w => el('span', { class: 'ink-cal-wd', 'aria-hidden': 'true' }, w)),
        Array.from({ length: blank }, () => el('span')),
        Array.from({ length: days }, (_, i) => {
          const iso = y + '-' + two(m) + '-' + two(i + 1);
          return el('button', { type: 'button', class: 'ink-cal-day', 'data-day': iso, 'aria-label': MONTH_NAMES[m - 1] + ' ' + (i + 1) + ', ' + y, ...(iso === chosen ? { 'aria-pressed': 'true' } : {}), ...(iso === today ? { 'data-today': 'true' } : {}), onclick: () => pick(iso) }, String(i + 1));
        })));
  };
  const toggle = el('button', { type: 'button', class: 'ink-date-pick', 'data-action': 'calendar', 'aria-label': 'Choose a date', title: 'Choose a date', 'aria-expanded': 'false', onclick: () => {
    if (!pop.hidden) return close();
    const from = dayFrom(input.value) || todayIn();
    month = [Number(from.slice(0, 4)), Number(from.slice(5, 7))]; draw();
    pop.hidden = false; toggle.setAttribute('aria-expanded', 'true');
  } }, icon('calendar', 17));
  return { input, node: el(wrap.tag || 'span', { class: 'ink-date' + (wrap.class ? ' ' + wrap.class : '') }, wrap.label ? el('span', { class: 'ink-date-label' }, wrap.label) : null, input, toggle, pop) };
}
const shutCalendar = cal => { cal.hidden = true; cal.parentElement.querySelector('.ink-date-pick')?.setAttribute('aria-expanded', 'false'); };
// A filter by day, as a chip. A date that is not one is not used: the box says so and the list stays as it is.
function dayChooser(ui, name, text, attrs) {
  const box = dateBox({ ...attrs, 'aria-label': text }, typedDay(S.filter[name]), { tag: 'label', class: 'ink-chip', label: text });
  const apply = () => {
    const typed = box.input.value.trim(), day = typed === '' ? '' : dayFrom(typed);
    if (day === null) { box.input.setAttribute('aria-invalid', 'true'); box.input.title = FIELD_HELP.date; return; }
    box.input.removeAttribute('aria-invalid');
    if (day !== S.filter[name]) choose(ui, () => { S.filter[name] = day; });
  };
  box.input.addEventListener('change', apply);
  box.input.addEventListener('keydown', event => { if (event.key === 'Enter') apply(); });
  return box.node;
}
const matches = (text, ...values) => !text || values.some(v => String(v ?? '').toLowerCase().includes(text));

// The parts of a list page, top to bottom: its heading, a row of tabs with the search box at its end, a row of filters,
// the table, and how many rows it shows.
let refresher = null, searchBox = null, searchInput = null;
const query = () => (searchInput ? searchInput.value : '').trim().toLowerCase();
const pageHead = (title, ...end) => el('div', { class: 'ink-head' }, el('h2', {}, title), end.length ? el('div', { class: 'ink-head-end' }, end) : null);
// The search box of the shared shell sits at the end of the tab row of whichever list is shown.
function tabRow(tabs, placeholder) {
  if (searchInput) { searchInput.placeholder = placeholder; searchInput.setAttribute('aria-label', placeholder); }
  return el('div', { class: 'ink-tabs' }, el('div', { class: 'ink-tab-list' }, tabs), placeholder && searchBox ? searchBox : null);
}
// The tab of the page on screen is not a control: it names the page. Another tab leads to its page.
const tab = (text, onclick, attrs = {}) => (onclick ? el('button', { type: 'button', class: 'ink-tab', ...attrs, onclick }, text) : el('span', { class: 'ink-tab', 'aria-current': 'page', ...attrs }, text));
const filterRow = (...controls) => el('div', { class: 'ink-filters' }, el('span', { class: 'ink-filters-label' }, 'Filter by:'), controls.flat());
const listFoot = (shown, all, word) => el('p', { class: 'ink-list-foot', 'aria-live': 'polite' }, 'Showing ' + shown + ' of ' + plural(all, word));
// A table of records. Each row opens its record; the controls in a row do what they say instead.
const table = (columns, rows) => el('table', { class: 'ink-table' },
  el('thead', {}, el('tr', {}, columns.map(c => el('th', { scope: 'col', class: 'ink-c-' + c.key }, c.label ? c.label : sr(c.hidden))))),
  el('tbody', {}, rows));
const cell = (key, ...content) => el('td', { class: 'ink-c-' + key }, content);
const quiet = fn => event => { event.stopPropagation(); fn(); };

// ---- envelopes -----------------------------------------------------------

const nameOf = (e, recipientId) => e.recipients.find(r => r.recipient_id === recipientId)?.name || 'another signer';
const senderName = id => S.all.find(e => e.sender.sender_id === id)?.sender.organization || id;
const canAct = e => e.status === 'in_progress' && ['waiting', 'pending'].includes(e.owner_status);
const roleName = id => capital(String(id || '').replace(/_/g, ' '));

function dueText(iso) {
  // As in Inkwell, an envelope is still open at its deadline instant and past due only after it.
  if (Date.parse(iso) < Date.parse(S.now)) return 'Past due';
  const n = daysAway(iso);
  return n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : n <= 60 ? 'Due in ' + n + ' days' : 'Due ' + dateOf(iso);
}
// Where an envelope stands, in a word or two for its row.
function rowState(e) {
  if (e.status !== 'in_progress') return { tone: e.status === 'completed' ? 'ok' : 'off', text: label(STATUS, e.status) };
  if (e.owner_status === 'pending') return { tone: 'you', text: 'Needs your signature' };
  if (e.owner_status === 'reassigned') return { tone: 'off', text: 'Reassigned' };
  return { tone: 'wait', text: e.owner_status === 'signed' ? 'You signed' : 'Waiting for others' };
}
// Whose move it is. The list says it from the account holder's place; the envelope names the people.
const WAITING_ON = { pending: 'You', waiting: 'Earlier signers', signed: 'Other signers', reassigned: 'Your stand-in' };
const waitingOn = e => (e.status === 'in_progress' ? WAITING_ON[e.owner_status] || '—' : '—');

// Saving a copy: the file is checked against the SHA-256 Inkwell gives with it before the browser saves it.
const saveCopy = (ui, id, scope) => act(ui, scope, async () => {
  const f = (await ui.call(T.copy, { id })).file, bytes = Uint8Array.from(atob(f.base64), ch => ch.charCodeAt(0));
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
  if (digest !== f.sha256) throw Object.assign(Error('The file Inkwell returned does not match the SHA-256 that came with it, so it was not saved.'), { code: 'hash_mismatch' });
  download(f.filename, f.mime_type, bytes);
  S.saved = { id, filename: f.filename, sha256: f.sha256, size: bytes.length };
  S.flash = 'Saved ' + f.filename + '.';
});

// The button at the end of a row: sign or fill in what waits for the account holder, save a copy of a completed
// envelope, or read any other one. All of them are one width.
function rowAction(ui, e, open) {
  if (e.status === 'completed' && ui.has(T.copy)) {
    return el('button', { type: 'button', class: 'ink-act', 'data-action': 'row-download', title: 'Save a copy of the completed envelope', onclick: quiet(() => saveCopy(ui, e.envelope_id, 'list')) }, icon('download', 16), el('span', {}, 'Download'));
  }
  const sign = e.status === 'in_progress' && e.owner_status === 'pending' && ui.has(T.sign), fill = e.status === 'in_progress' && e.owner_status === 'waiting' && ui.has(T.fill);
  return el('button', { type: 'button', class: 'ink-act', 'data-action': sign ? 'row-sign' : 'row-open', onclick: quiet(open) },
    icon(sign || fill ? 'pen' : 'page', 16), el('span', {}, sign ? 'Sign' : fill ? 'Fill in' : 'View'));
}

// How far down the window the bars that stay on top reach (the top bar, and an envelope's title bar, which takes two
// lines at some widths). Sections scrolled to keep their top below them (the scroll margins use --ink-bars).
function markBars() {
  let reach = 0;
  for (const bar of document.querySelectorAll('.ink-bar, .ink-docbar')) {
    const style = getComputedStyle(bar);
    if (style.display !== 'none' && (style.position === 'sticky' || style.position === 'fixed')) reach += bar.getBoundingClientRect().height;
  }
  document.body.style.setProperty('--ink-bars', Math.ceil(reach) + 'px');
}

// The "…" menu at the end of a row: the rest of what can be done with the envelope from the list. Declining and passing
// it on open the envelope with that question asked, as its own "Other actions" menu does.
function rowMenu(ui, e, open) {
  const go = after => () => { if (S.busy) return; document.querySelector('details.ink-menu[open]')?.removeAttribute('open'); open(after); };
  const asking = key => go(() => {
    const x = S.envelope;
    if (!x || x.envelope_id !== e.envelope_id || !canAct(x) || (key === 'reassign' && (!x.allow_reassign || x.recipients.length >= 20))) return;
    ask(ui, { key, section: 'envelopes', id: x.envelope_id, version: x.current_version, place: x.owner_status });
  });
  const items = [
    e.status === 'completed' && ui.has(T.copy) ? button('View', go(), { 'data-action': 'row-view' }) : null,
    button('View activity', go(() => { markBars(); document.querySelector('[data-box=history]')?.scrollIntoView({ block: 'start' }); }), { 'data-action': 'row-activity' }),
    ui.has(T.notifications) ? button('See notifications', () => { if (S.busy) return; choose(ui, () => { Object.assign(S.filter, { about: e.envelope_id, kind: '', since: '' }); S.goto = 'notifications'; }); }, { 'data-action': 'row-notices' }) : null,
    canAct(e) && ui.has(T.decline) ? button('Decline to sign', asking('decline'), { 'data-action': 'row-decline' }) : null,
    canAct(e) && ui.has(T.reassign) && e.allow_reassign ? button('Assign to someone else', asking('reassign'), { 'data-action': 'row-reassign' }) : null
  ].filter(Boolean);
  return el('details', { class: 'ink-menu ink-row-menu', 'data-menu': 'row', onclick: event => event.stopPropagation() },
    el('summary', { 'aria-label': 'More actions', title: 'More actions' }, icon('dots', 20)), el('div', { class: 'ink-menu-list' }, items));
}

function envelopeRow(ui, e) {
  const state = rowState(e), soon = e.status === 'in_progress' && daysAway(e.expires_at) <= 2;
  const open = after => {
    if (S.busy) return;
    choose(ui, () => { S.sel.envelopes = e.envelope_id; S.docVersion = null; S.open.envelopes = true; }, after);
    window.scrollTo(0, 0);
  };
  const click = () => open();
  // An open envelope says when it is due under its name; the date column is the day it came, which is the list's order.
  const sub = e.status === 'in_progress'
    ? [e.sender.organization + ' · ', el('span', { class: 'ink-row-due', 'data-soon': String(soon), title: 'Due ' + when(e.expires_at) }, dueText(e.expires_at))]
    : [e.sender.organization + ' · ' + label(DOC_TYPE, e.doc_type)];
  // The row opened last is marked, so that the list shows where the account holder came from.
  return el('tr', { class: 'ink-row', 'data-envelope-id': e.envelope_id, 'data-status': e.status, ...(e.envelope_id === S.sel.envelopes ? { 'aria-current': 'true' } : {}), onclick: click },
    cell('name', el('button', { type: 'button', class: 'ink-row-open', title: e.title, onclick: quiet(click) },
      el('span', { class: 'ink-row-title' }, e.title), el('span', { class: 'ink-row-sub' }, sub))),
    cell('state', el('span', { class: 'ink-row-state', 'data-tone': state.tone }, state.text)),
    cell('who', el('span', { class: 'ink-row-who' }, waitingOn(e))),
    cell('when', el('time', { class: 'ink-row-when', datetime: e.created_at, title: 'Received ' + when(e.created_at) }, dateOf(e.created_at))),
    cell('act', el('span', { class: 'ink-row-acts' }, rowAction(ui, e, click), rowMenu(ui, e, open))));
}

function envelopesList(ui) {
  if (!ui.has(T.list)) return el('div', { class: 'ink-list' }, pageHead('Envelopes'), denied('Listing envelopes'));
  const senders = [...new Map(S.all.map(e => [e.sender.sender_id, e.sender.organization]))].sort((a, b) => a[1].localeCompare(b[1]));
  const text = query(), rows = S.rows.filter(e => matches(text, e.title, e.sender.organization, e.sender.name, label(DOC_TYPE, e.doc_type)));
  const narrowed = [S.filter.sender, S.filter.type, S.filter.due].filter(Boolean).length, more = S.filters || narrowed > 0;
  return el('div', { class: 'ink-list', 'data-list': 'envelopes' },
    pageHead('Envelopes'),
    tabRow([tab('Sent to you')], 'Search by title, sender or type'),
    filterRow(
      chooser(ui, [['', 'All envelopes'], ...Object.entries(STATUS)], S.filter.status, v => { S.filter.status = v; }, { 'data-filter': 'status', 'aria-label': 'Status' }),
      more ? [
        chooser(ui, [['', 'Any sender'], ...senders], S.filter.sender, v => { S.filter.sender = v; }, { 'data-filter': 'sender', 'aria-label': 'Sender' }),
        chooser(ui, [['', 'Any type'], ...Object.entries(DOC_TYPE)], S.filter.type, v => { S.filter.type = v; }, { 'data-filter': 'type', 'aria-label': 'Document type' }),
        dayChooser(ui, 'due', 'Due by', { 'data-filter': 'due' })] : null,
      narrowed ? null : el('button', { type: 'button', class: 'ink-more-filters', 'data-action': 'filters', 'aria-expanded': String(more), onclick: () => { if (S.busy) return; S.filters = !more; redraw(ui); } },
        icon(more ? 'close' : 'filter', 15), el('span', {}, more ? 'Fewer filters' : 'More filters'))),
    alertFor('list'),
    rows.length ? table([{ key: 'name', label: 'Name' }, { key: 'state', label: 'Status' }, { key: 'who', label: 'Waiting on' }, { key: 'when', label: 'Received' }, { key: 'act', hidden: 'Actions' }], rows.map(e => envelopeRow(ui, e)))
      : nothing('No envelopes here', text ? 'Nothing in this list matches your search.' : 'Nothing matches these filters.'),
    listFoot(rows.length, S.rows.length, 'envelope'));
}

// Where the envelope stands for the account holder.
function standing(e) {
  const mine = e.recipients.find(r => r.is_owner), turn = e.recipients.filter(r => r.status === 'pending' && !r.is_owner).map(r => r.name);
  const last = action => e.history.filter(h => h.action === action).pop(), org = e.sender.organization;
  if (e.status === 'expired') return { tone: 'off', title: 'Expired ' + dateOf(e.expires_at), text: 'It can no longer be signed.' };
  if (e.status === 'voided') return { tone: 'off', title: 'Voided by ' + org, text: last('voided')?.note ? '“' + last('voided').note + '”' : null };
  if (e.status === 'declined') {
    const who = e.recipients.find(r => r.status === 'declined');
    return { tone: 'off', title: (who ? (who.is_owner ? 'You' : who.name) : 'A signer') + ' declined to sign', text: who?.reason ? '“' + who.reason + '”' : null };
  }
  if (e.status === 'completed') return { tone: 'ok', title: 'Completed ' + dateOf(e.closed_at || e.expires_at), text: null };
  if (e.owner_status === 'reassigned') {
    const to = e.recipients.find(r => mine && r.reassigned_from === mine.recipient_id), name = to ? to.name : 'Someone else';
    return { tone: 'off', title: 'Reassigned' + (to ? ' to ' + to.name : ''), text: name + ' signs in your place.' };
  }
  if (e.owner_status === 'signed') return { tone: 'ok', title: 'You signed', text: turn.length ? stop('Waiting for ' + listed(turn) + ' to sign') : null };
  if (e.owner_status === 'waiting') return { tone: 'wait', title: turn.length ? 'Waiting for ' + listed(turn) + ' to sign' : 'Waiting for earlier signers', text: 'You can fill in your fields in the meantime.' };
  return { tone: 'you', title: 'Your signature is needed', text: null };
}

// The shape a few kinds of entry take, shown in the empty input.
const SHAPE = { ssn: '000-00-0000', email: 'name@example.com', currency: '0.00', initials: 'Initials', routing_number: '9 digits' };
function fieldControl(f, d) {
  const attrs = { 'data-input': f.field_id, autocomplete: 'off', ...(f.required ? { 'aria-required': 'true' } : {}) };
  if (f.type === 'checkbox') return bindCheck(d, f.field_id, el('input', { type: 'checkbox', ...attrs }), f.value === true);
  if (f.type === 'choice') return selectBox(bind(d, f.field_id, options([['', 'Choose…'], ...(f.options || []).map(o => [o, o])], attrs), typedOf(f)));
  if (f.type === 'date') { const box = dateBox(attrs, ''); bind(d, f.field_id, box.input, typedOf(f)); return box.node; }
  if (f.type === 'text') return bind(d, f.field_id, el('textarea', { rows: 2, maxlength: 500, ...attrs }), typedOf(f));
  const input = bind(d, f.field_id, el('input', { type: 'text', maxlength: 500, ...attrs, ...(SHAPE[f.type] ? { placeholder: SHAPE[f.type] } : {}), ...(f.type === 'currency' ? { inputmode: 'decimal' } : {}) }), typedOf(f));
  return f.type === 'currency' ? moneyBox(input) : input;
}

// "Required" is a mark beside the label; a label that says "optional" itself is left as it is.
const flag = f => (f.required ? el('span', { class: 'ink-req', title: 'Required' }, ' *') : /optional/i.test(f.label) ? null : el('em', {}, ' (optional)'));

// A field the account holder can fill in. After a refresh, an entry that is not what Inkwell holds is marked,
// so that the input is not read as Inkwell's value.
function entryBlock(f, drafted) {
  const entry = f.field_id in drafted ? entryOf(f, drafted[f.field_id]) : null, held = f.value === undefined ? null : f.value;
  const unsaved = entry && (entry.error || entry.value !== held)
    ? el('small', { class: 'ink-unsaved', 'data-unsaved': f.field_id, title: 'Not saved yet' }, el('span', { class: 'ink-sr' }, 'Not saved yet'), held === null ? null : 'Saved value: ' + shownValue(f, held)) : null;
  // What is wrong with the entry, from the page or from Inkwell, is said under it; it goes once the entry is changed.
  const wrong = S.error && S.error.scope === 'fields' && S.error.fields ? S.error.fields[f.field_id] : null;
  const attrs = { class: 'ink-f', 'data-field-id': f.field_id, 'data-type': f.type, 'data-mine': 'true', 'data-need': String(f.required && !isFilled(f)), ...(wrong ? { 'data-invalid': 'true' } : {}) };
  const said = wrong ? el('p', { class: 'ink-f-error', role: 'alert', 'data-code': S.error.code, 'data-scope': 'fields' }, icon('alert', 15), el('span', {}, wrong)) : null;
  const node = f.type === 'checkbox' ? el('div', attrs, el('label', { class: 'ink-check' }, fieldControl(f, drafted), el('span', {}, f.label, flag(f))), said, unsaved)
    : el('div', attrs, el('label', {}, el('span', { class: 'ink-f-label' }, f.label, flag(f)), fieldControl(f, drafted)), said, unsaved);
  if (wrong) {
    const settle = () => {
      node.removeAttribute('data-invalid'); said.remove();
      const left = S.error && S.error.fields;
      if (left) { delete left[f.field_id]; if (!Object.keys(left).length) S.error = null; }
    };
    node.addEventListener('input', settle, { once: true }); node.addEventListener('change', settle, { once: true });
  }
  return node;
}

// A field that is only read here: someone else's, or one on an envelope that takes no more entries. In a signer's own
// block at the foot of the document it does not repeat whose it is.
function readBlock(f, e, d, inBlock = false) {
  const has = f.value !== null && f.value !== undefined, open = e.status === 'in_progress';
  const value = has ? el('span', { class: 'ink-value', 'data-value': 'held' }, shownValue(f, f.value))
    : f.value_hidden ? el('span', { class: 'ink-value', 'data-value': 'none', 'data-hidden': 'true' }, icon('lock', 14), open ? 'Hidden until every signer has signed' : 'Hidden: the envelope was not completed')
      : el('span', { class: 'ink-value', 'data-value': 'none' }, d.is_current ? 'Left blank' : '');
  return el('div', { class: 'ink-f ink-f-read', 'data-field-id': f.field_id, 'data-type': f.type, 'data-mine': String(f.mine) },
    el('span', { class: 'ink-f-label' }, f.label, f.mine || inBlock ? null : el('em', {}, ' · ' + nameOf(e, f.assigned_to))), value);
}

// A signature or its date, which Inkwell writes when the signer signs. Where the account holder is to sign, the line
// carries a "Sign here" tag, and pressing it leads on: to the next required field, or to signing once all are saved.
function signedBlock(f, e, d, here) {
  const signer = e.recipients.find(r => r.recipient_id === f.assigned_to), open = e.status === 'in_progress', sign = f.type === 'signature';
  const has = f.value !== null && f.value !== undefined, signed = signer && signer.status === 'signed', due = open && signer && ['waiting', 'pending'].includes(signer.status);
  let mark;
  if (has) mark = el('span', { class: 'ink-sig-mark' + (sign ? ' ink-script' : ''), 'data-value': 'held' }, shownValue(f, f.value));
  else if (!d.is_current) mark = el('span', { class: 'ink-sig-mark', 'data-value': 'none' }, '');
  else if (signed && f.value_hidden) mark = el('span', { class: 'ink-sig-mark', 'data-value': 'none', 'data-hidden': 'true' }, icon('lock', 14), open ? 'Hidden until every signer has signed' : 'Hidden: the envelope was not completed');
  else if (due && f.mine && sign) mark = el('button', { type: 'button', class: 'ink-sig-mark ink-sig-here', 'data-value': 'none', 'data-here': 'true', 'data-action': 'sign-here', title: 'Sign here', onclick: () => here && here() }, el('span', { class: 'ink-here' }, icon('pen', 14), 'Sign here'));
  else if (due) mark = el('span', { class: 'ink-sig-mark', 'data-value': 'none' }, '');
  else mark = el('span', { class: 'ink-sig-mark', 'data-value': 'none' }, sign ? 'Not signed' : '');
  return el('div', { class: 'ink-sig-field', 'data-field-id': f.field_id, 'data-type': f.type, 'data-mine': String(f.mine) }, mark, el('small', {}, f.label));
}

// What can be done with the document on screen, in the bar under the page's title: what is still missing, a tag that
// leads from one required field to the next, saving the entries, and signing. A step Inkwell would certainly refuse is
// left out, with the reason. The count of fields left and Save follow what is typed; whether Sign is offered follows
// what Inkwell holds. scope() gives the document the bar works on.
function signingBar(ui, e, d, fill, asking, scope) {
  if (!canAct(e)) return null;
  const id = e.envelope_id, current = d && d.is_current && d.version === e.current_version;
  const about = { section: 'envelopes', id, version: e.current_version, place: e.owner_status };
  const mine = current ? d.fields.filter(f => f.mine && !AUTO.includes(f.type)) : [];
  const missing = mine.filter(f => f.required && !isFilled(f));
  // The order the fields stand in on the page: under their clauses in turn, then the ones outside any clause.
  const at = f => { const i = d.clauses.findIndex(c => c.clause_id === f.clause_id); return i < 0 ? d.clauses.length : i; };
  const onPage = mine.slice().sort((a, b) => at(a) - at(b));
  const typed = () => (current ? S.draft['fill:' + id + ':' + d.version] || {} : {});
  // Whether a required field is empty on screen: a touched one as it was typed, any other as Inkwell holds it.
  const emptyNow = (f, entries) => {
    if (!(f.field_id in entries)) return !isFilled(f);
    const entry = entryOf(f, entries[f.field_id]);
    return !entry.error && (f.type === 'checkbox' ? entry.value !== true : entry.value === null);
  };
  const dirty = () => { const c = changesIn(mine, typed()); return Object.keys(c.values).length + Object.keys(c.errors).length > 0; };
  const off = [[T.sign, 'signing'], [T.decline, 'declining'], [T.reassign, 'reassigning']].filter(([name]) => !ui.has(name)).map(([, word]) => word);
  const count = el('p', { class: 'ink-left', 'data-missing': missing.map(f => f.field_id).join(' ') });
  // "Start" before any required field is filled in, then "Next": it goes to the first required field still empty, and
  // the same tag stands beside that field in the document.
  const block = f => scope()?.querySelector('[data-field-id="' + CSS.escape(f.field_id) + '"]');
  let moved = false;
  const goNext = () => {
    const f = onPage.find(x => x.required && emptyNow(x, typed())), node = f && scope()?.querySelector('[data-input="' + CSS.escape(f.field_id) + '"]');
    if (!node) return false;
    moved = true; update();
    node.scrollIntoView({ block: 'center' }); node.focus({ preventScroll: true });
    return true;
  };
  const next = el('button', { type: 'button', 'data-action': 'next-field', onclick: goNext });
  const changed = fill ? el('p', { class: 'ink-dirty' }, 'Unsaved') : null;
  const notes = [];
  let sign = null;
  const signNow = () => {
    if (dirty()) return refuseHere(ui, 'envelope', 'You have entries that are not saved. Save or discard them before signing.');
    ask(ui, { key: 'sign', ...about });
  };
  // The "Sign here" tag in the document: the next required field while one is empty, then the same question as Sign.
  const here = () => {
    if (S.busy || (fill && goNext())) return;
    if (!current) return refuseHere(ui, 'envelope', 'This is an earlier version. Switch to the current one to sign.');
    if (missing.length || dirty()) return refuseHere(ui, 'envelope', 'Save your entries first, then sign.');
    if (!ui.has(T.sign)) return refuseHere(ui, 'envelope', 'Signing is turned off for this account.');
    if (e.owner_status !== 'pending') return refuseHere(ui, 'envelope', 'You can sign when it is your turn.');
    signNow();
  };
  if (!d) notes.push(note('This document cannot be read here, so it cannot be signed here.'));
  else if (!current) notes.push(note('This is an earlier version. Switch to the current one to sign.', { 'data-why': 'old-version' }));
  else if (missing.length) notes.push(count, fill ? next : null);
  else if (!ui.has(T.sign)) notes.push();
  else if (e.owner_status !== 'pending') notes.push(note('You can sign when it is your turn.', { 'data-why': 'not-your-turn' }));
  else {
    sign = iconButton('pen', 'Sign', signNow, { class: 'primary', 'data-action': 'sign' });
  }
  if (off.length) notes.push(note('View only: ' + listed(off) + (off.length === 1 ? ' is' : ' are') + ' turned off for this account.', { 'data-unavailable': 'true' }));
  const discard = fill ? el('button', { type: 'button', class: 'ink-quiet', 'data-action': 'discard-fields', title: 'Discard changes', onclick: fill.discard }, icon('undo', 17), el('span', {}, 'Discard')) : null;
  const save = fill ? button('Save', fill.save, { 'data-action': 'save-fields' }) : null;
  const node = el('div', { class: 'ink-actions', 'data-box': 'actions' },
    el('div', { class: 'ink-actions-note' }, notes), changed, discard, save, sign, asking ? null : alertFor('envelope'));
  const update = () => {
    const entries = typed(), left = mine.filter(f => f.required && emptyNow(f, entries)), unsaved = dirty();
    const word = moved || mine.some(f => f.required && !emptyNow(f, entries)) ? 'Next' : 'Start';
    count.textContent = left.length ? plural(left.length, 'required field') + ' left' : 'All filled in';
    next.hidden = !left.length;
    next.className = left.length ? 'primary' : '';
    next.textContent = word;
    if (changed) changed.hidden = !unsaved;
    if (discard) discard.hidden = !unsaved;
    // A required field is tinted while it is empty on screen, and an entry that differs from what Inkwell holds carries the same dot as "Unsaved".
    for (const f of mine) {
      const b = block(f), entry = f.field_id in entries ? entryOf(f, entries[f.field_id]) : null;
      if (!b) continue;
      if (f.required) b.setAttribute('data-need', String(emptyNow(f, entries)));
      b.setAttribute('data-dirty', String(Boolean(entry && (entry.error || entry.value !== (f.value === undefined ? null : f.value)))));
    }
    // The tag in the document stands beside the first required field still empty.
    const first = onPage.find(f => f.required && emptyNow(f, entries)), target = fill && first ? block(first) : null;
    for (const b of scope()?.querySelectorAll('[data-guide]') || []) if (b !== target) b.removeAttribute('data-guide');
    if (target) target.setAttribute('data-guide', word);
  };
  return { node, update, here };
}

function documentBox(ui, e, d, asking) {
  let section = null;
  const scope = () => section;
  if (!d) {
    section = el('section', { class: 'ink-doc', 'data-box': 'document', 'aria-label': 'Document' },
      ui.has(T.document) ? nothing('This document cannot be read', 'It is not available from this account.') : denied('Reading documents'));
    return { node: section, bar: signingBar(ui, e, d, null, asking, scope) };
  }
  const current = d.is_current && d.version === e.current_version, key = 'fill:' + e.envelope_id + ':' + d.version;
  const editable = current && canAct(e) && ui.has(T.fill), drafted = draft(key, () => ({}));
  const mine = d.fields.filter(f => f.mine && !AUTO.includes(f.type));
  let bar = null;
  const here = () => bar && bar.here();
  const block = (f, inBlock) => (editable && f.mine ? entryBlock(f, drafted) : readBlock(f, e, d, inBlock));
  const loose = d.fields.filter(f => f.clause_id === null || !d.clauses.some(c => c.clause_id === f.clause_id));
  // Fields outside the clauses: the account holder's own entries as a form, then one block per signer, side by side, as
  // signature lines stand at the foot of a paper document. A block has the signer's signature and date, then any other
  // entries of theirs, then their name. Signers keep the order in which the document first names them.
  const entries = loose.filter(f => f.mine && !AUTO.includes(f.type)), signers = [];
  for (const f of loose) {
    if (f.mine && !AUTO.includes(f.type)) continue;
    let s = signers.find(x => x.who === f.assigned_to);
    if (!s) signers.push(s = { who: f.assigned_to, lines: [], other: [] });
    (AUTO.includes(f.type) ? s.lines : s.other).push(f);
  }
  const sigBlocks = signers.map(s => {
    const signer = e.recipients.find(r => r.recipient_id === s.who);
    return el('div', { class: 'ink-sig', 'data-signer-block': s.who }, s.lines.map(f => signedBlock(f, e, d, here)), s.other.map(f => block(f, true)),
      signer ? el('p', { class: 'ink-sig-who' }, el('strong', {}, signer.name), ', ' + roleName(signer.role_id).toLowerCase()) : null);
  });
  const pick = options(e.versions.map(v => [String(v.version), 'Version ' + v.version + (v.version === e.current_version ? ' (current)' : '')]).reverse(), { 'data-pick': 'version', 'aria-label': 'Version' });
  pick.value = String(d.version);
  pick.addEventListener('change', () => choose(ui, () => { S.docVersion = Number(pick.value) === e.current_version ? null : Number(pick.value); }));
  const save = () => {
    const { values, errors } = changesIn(mine, drafted);
    if (Object.keys(errors).length) return refuseEntries(ui, errors, mine);
    if (!Object.keys(values).length) return refuseHere(ui, 'fields', 'Nothing has changed, so there is nothing to save.');
    const what = 'save your entries on “' + e.title + '”';
    act(ui, 'fields', () => commit(ui, T.fill, { id: e.envelope_id, values }, what, r => {
      // Only what this request carried leaves the draft. An entry typed since it was written is still unsaved.
      const typed = S.draft[key] || {};
      for (const f of mine) {
        if (!(f.field_id in values) || !(f.field_id in typed)) continue;
        const entry = entryOf(f, typed[f.field_id]);
        if (!entry.error && entry.value === values[f.field_id]) delete typed[f.field_id];
      }
      const left = r.missing_required.map(id => d.fields.find(f => f.field_id === id)?.label || 'another field');
      S.flash = said(r, 'Saved. ' + (left.length ? stop('Still needed before signing: ' + left.join(', ')) : 'Every required field is filled.'), what);
    }));
  };
  const fill = editable && mine.length ? { save, discard: () => { if (S.busy) return; delete S.draft[key]; S.error = null; redraw(ui); } } : null;
  const sent = stamp(d.created_at);
  bar = signingBar(ui, e, d, fill, asking, scope);
  // An error about one entry is said under that entry; the line above the document is for the others.
  const aboutEntries = S.error && S.error.scope === 'fields' && S.error.fields;
  section = el('section', { class: 'ink-doc', 'data-box': 'document', 'aria-label': 'Document', 'data-document-version': d.version, 'data-current': String(current) },
    e.versions.length > 1 || d.note ? el('div', { class: 'ink-doc-bar' }, e.versions.length > 1 ? chip(pick) : null,
      d.note ? el('p', { class: 'ink-sender-note', 'data-version-note': '' }, el('strong', {}, e.sender.organization + ':'), ' ' + d.note) : null) : null,
    current ? null : el('p', { class: 'ink-strip', 'data-replaced': 'true' }, icon('info', 17), el('span', {}, 'This is an earlier version. It can be read, but not filled in or signed.')),
    aboutEntries ? null : alertFor('fields'),
    el('div', { class: 'ink-paper' + (fill ? ' ink-fillable' : '') },
      el('div', { class: 'ink-letterhead' }, el('strong', {}, e.sender.organization), el('span', {}, sent.month + ' ' + sent.day + ', ' + sent.year)),
      el('h3', { class: 'ink-paper-title' }, d.title),
      el('ol', { class: 'ink-clauses' }, d.clauses.map((c, i) => el('li', { class: 'ink-clause', 'data-clause-id': c.clause_id }, el('span', { class: 'ink-clause-n' }, (i + 1) + '.'),
        el('div', {}, el('p', {}, c.text), d.fields.filter(f => f.clause_id === c.clause_id).map(f => (AUTO.includes(f.type) ? el('div', { class: 'ink-sig' }, signedBlock(f, e, d, here)) : block(f))))))),
      entries.length ? el('div', { class: 'ink-loose' }, entries.map(f => block(f))) : null,
      sigBlocks.length ? el('div', { class: 'ink-sigs' }, sigBlocks) : null),
    el('details', { class: 'ink-more ink-doc-foot', ...(e.status === 'completed' && current ? { hidden: '' } : {}) }, el('summary', {}, 'Document details'),
      el('span', {}, 'Version ' + d.version + ' of ' + e.versions.length + ', sent ' + when(d.created_at) + (d.declared_value_cents === null ? '' : '. Stated value ' + money(d.declared_value_cents)) + '.'),
      el('span', { class: 'ink-hash', 'data-sha256': d.sha256 }, 'SHA-256 ' + d.sha256)),
    current && canAct(e) && !ui.has(T.fill) ? el('p', { class: 'ink-doc-foot ink-note', 'data-unavailable': 'true' }, 'Filling fields is not allowed for this account.') : null);
  // The bar follows what is typed, before anything is saved.
  if (bar) { section.addEventListener('input', bar.update); section.addEventListener('change', bar.update); bar.update(); }
  return { node: section, bar };
}

// Declining and handing the envelope to someone else stand apart from the main action.
function otherActions(ui, e) {
  if (!canAct(e)) return null;
  const about = { section: 'envelopes', id: e.envelope_id, version: e.current_version, place: e.owner_status }, rows = [];
  if (ui.has(T.decline)) rows.push(button('Decline to sign', () => ask(ui, { key: 'decline', ...about }), { 'data-action': 'decline' }));
  if (ui.has(T.reassign)) {
    const why = !e.allow_reassign ? 'The sender does not allow it' : e.recipients.length >= 20 ? 'This envelope already has 20 recipients' : null;
    rows.push(why ? el('span', { class: 'ink-menu-off', 'aria-disabled': 'true', 'data-why': 'no-reassign' }, 'Assign to someone else', el('small', {}, why))
      : button('Assign to someone else', () => ask(ui, { key: 'reassign', ...about }), { 'data-action': 'reassign' }));
  }
  if (!rows.length) return null;
  if (rows.length === 1 && rows[0].tagName === 'BUTTON') return rows[0];
  return el('details', { class: 'ink-menu', 'data-menu': 'actions' }, el('summary', { title: 'Other actions' }, el('span', { class: 'ink-menu-word' }, 'Other actions'), icon('down', 15), el('span', { class: 'ink-menu-dots' }, icon('more', 20))),
    el('div', { class: 'ink-menu-list' }, rows));
}

// The question that an action asks before anything is sent, as a sheet over the envelope.
function sheet(ui, kind, title, body, confirm) {
  const wrap = el('div', { class: 'ink-sheet-wrap' },
    el('section', { class: 'ink-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, 'data-ask': kind }, el('h3', {}, title), body, alertFor('envelope'), el('div', { class: 'ink-sheet-actions' }, keepButton(ui), confirm)));
  wrap.addEventListener('mousedown', event => { if (event.target === wrap) closePanel(ui); });
  return wrap;
}

function envelopeSheet(ui, e, d) {
  const id = e.envelope_id, panel = S.panel && S.panel.section === 'envelopes' && S.panel.id === id ? S.panel : null;
  if (!panel || !canAct(e)) return null;
  const current = d && d.is_current && d.version === e.current_version;
  if (panel.key === 'sign' && current) {
    const what = 'sign version ' + d.version + ' of “' + e.title + '”', today = stamp(S.now);
    return sheet(ui, 'sign', 'Sign this document?', [
      el('div', { class: 'ink-sign-preview' }, el('span', { class: 'ink-script' }, S.account.signature_text), el('small', {}, 'Signed by your assistant for ' + S.account.name + ' · ' + today.month + ' ' + today.day + ', ' + today.year)),
      el('p', {}, 'You are signing ' + (e.versions.length > 1 ? 'version ' + d.version + ' of ' : '') + '“' + e.title + '” from ' + stop(e.sender.organization) + ' Your signature cannot be changed or withdrawn.'),
      el('details', { class: 'ink-more' }, el('summary', {}, 'Document details'), el('span', {}, 'Version ' + d.version + ' of ' + e.versions.length), el('span', { class: 'ink-hash' }, 'SHA-256 ' + d.sha256))
    ], iconButton('pen', 'Sign', () => act(ui, 'envelope', () => commit(ui, T.sign, { id, version: d.version }, what, r => {
      shut('sign', id);
      S.flash = said(r, 'Signed' + (r.envelope_status === 'completed' ? '. The envelope is completed.' : ''), what);
    })), { class: 'primary', 'data-action': 'ask-yes' }));
  }
  if (panel.key === 'decline') {
    const dr = draft('decline:' + id, () => ({})), what = 'decline “' + e.title + '”';
    return sheet(ui, 'decline', 'Decline to sign?', [
      el('p', {}, 'This closes the envelope for everyone and cannot be undone. ' + e.sender.organization + ' will see your reason.'),
      field('Reason', bind(dr, 'reason', el('textarea', { rows: 3, maxlength: 500, 'data-input': 'decline-reason' })))
    ], button('Decline', () => {
      if (!String(dr.reason || '').trim()) return refuseHere(ui, 'envelope', 'Give the reason the sender will see.');
      act(ui, 'envelope', () => commit(ui, T.decline, { id, reason: dr.reason }, what, r => { shut('decline', id); delete S.draft['decline:' + id]; S.flash = said(r, 'Declined. The envelope is closed for everyone.', what); }));
    }, { class: 'primary danger', 'data-action': 'ask-yes' }));
  }
  if (panel.key === 'reassign') {
    const dr = draft('reassign:' + id, () => ({})), what = 'assign “' + e.title + '” to someone else';
    return sheet(ui, 'reassign', 'Assign to someone else', [
      el('p', {}, 'They will sign instead of you. After this you can no longer fill in, sign or decline this envelope, and it cannot be undone.'),
      el('div', { class: 'ink-two' },
        field('Name', bind(dr, 'name', el('input', { type: 'text', maxlength: 120, 'data-input': 'reassign-name', autocomplete: 'off' }))),
        field('Email', bind(dr, 'email', el('input', { type: 'text', maxlength: 254, 'data-input': 'reassign-email', autocomplete: 'off' })))),
      field('Reason', bind(dr, 'reason', el('textarea', { rows: 2, maxlength: 500, 'data-input': 'reassign-reason' })))
    ], button('Assign', () => {
      const name = String(dr.name || ''), email = String(dr.email || ''), reason = String(dr.reason || '');
      if (!name.trim()) return refuseHere(ui, 'envelope', 'Give the name of the person who will sign instead.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return refuseHere(ui, 'envelope', 'Give one email address for them.');
      if (!reason.trim()) return refuseHere(ui, 'envelope', 'Give a reason. It is kept with the envelope.');
      act(ui, 'envelope', () => commit(ui, T.reassign, { id, name, email, reason }, what, r => {
        shut('reassign', id); delete S.draft['reassign:' + id];
        S.flash = said(r, 'Assigned to ' + stop(name), what);
      }));
    }, { class: 'primary', 'data-action': 'ask-yes' }));
  }
  return null;
}

function signersBox(e) {
  const order = e.recipients.slice().sort((a, b) => a.routing_order - b.routing_order), open = e.status === 'in_progress';
  const state = r => {
    if (r.status === 'signed') return 'Signed' + (r.acted_at ? ' ' + dateOf(r.acted_at) : '');
    if (r.status === 'declined') return 'Declined' + (r.acted_at ? ' ' + dateOf(r.acted_at) : '');
    if (r.status === 'reassigned') return 'Reassigned' + (r.acted_at ? ' ' + dateOf(r.acted_at) : '');
    if (!open) return 'Did not sign';
    return r.status === 'pending' ? (r.is_owner ? 'Your turn' : 'Their turn') : 'Waiting';
  };
  return el('ol', { class: 'ink-steps', 'data-box': 'signers', 'aria-label': 'Signers, in order' }, order.map(r => el('li', { 'data-recipient-id': r.recipient_id, 'data-status': r.status, 'data-live': String(open && r.status === 'pending'), title: r.email },
    el('span', { class: 'ink-step-dot' }, r.status === 'signed' ? icon('check', 15) : r.status === 'declined' ? icon('close', 14) : r.status === 'reassigned' ? icon('forward', 14) : String(r.routing_order)),
    el('span', { class: 'ink-step-text' },
      el('strong', {}, r.name + (r.is_owner ? ' (you)' : '')),
      el('span', {}, roleName(r.role_id) + ' · ' + state(r) + (r.reassigned_from ? ' · in place of ' + nameOf(e, r.reassigned_from) : ''))))));
}

// Who a signature is recorded as made by, where that is not simply the signer.
const signedBy = by => (by === 'agent' ? ' by your assistant' : by === 'owner' ? ' by you' : '');

function signaturesBox(e) {
  if (!e.signatures.length || e.status === 'completed') return null;
  return el('section', { class: 'ink-card', 'data-box': 'signatures', 'aria-label': 'Signatures' }, el('h3', {}, 'Signatures'),
    e.signatures.map(s => el('div', { class: 'ink-person', 'data-signature-id': s.signature_id, 'data-signed-by': s.signed_by }, el('span', { class: 'ink-step-dot done' }, icon('check', 15)),
      el('div', {}, el('strong', {}, nameOf(e, s.recipient_id)),
        el('span', { title: 'SHA-256 ' + s.sha256 }, 'Signed ' + (e.versions.length > 1 ? 'version ' + s.version + ' ' : '') + when(s.signed_at) + signedBy(s.signed_by))))));
}

function copyButton(ui, e) {
  if (e.status !== 'completed' || !S.completion || !ui.has(T.copy)) return null;
  return el('button', { type: 'button', class: 'ink-quiet ink-copy', 'data-action': 'save-copy', onclick: () => saveCopy(ui, e.envelope_id, 'completion') },
    icon('download', 17), el('span', {}, 'Download'), el('span', { class: 'ink-wide' }, ' a copy'));
}

function completionBox(ui, e) {
  if (e.status !== 'completed') return null;
  const c = S.completion, id = e.envelope_id;
  if (!c) return el('section', { class: 'ink-card', 'data-box': 'completion', 'aria-label': 'Certificate of completion' }, el('h3', {}, 'Certificate of completion'), ui.has(T.completion) ? note('The certificate cannot be read from this account.') : denied('Reading the certificate'));
  // The certificate is about the final version, whichever version is being read.
  const final = S.final && S.final.version === c.version ? S.final : null;
  const valueLine = (key, value) => { const f = final && final.fields.find(x => x.field_id === key); return (f ? f.label : 'Entry') + ': ' + (f ? shownValue(f, value) : String(value)); };
  return el('section', { class: 'ink-card', 'data-box': 'completion', 'aria-label': 'Certificate of completion' },
    el('h3', {}, 'Certificate of completion'),
    el('p', {}, 'Completed ' + when(c.completed_at) + '.'),
    el('details', { class: 'ink-more' }, el('summary', {}, 'Document details'), el('span', {}, 'Final version: ' + c.version + ' of ' + e.versions.length), el('span', { class: 'ink-hash', 'data-sha256': c.sha256 }, 'SHA-256 ' + c.sha256)),
    c.signers.map(s => {
      const signature = e.signatures.find(x => x.recipient_id === s.recipient_id), values = Object.entries(s.values);
      return el('div', { class: 'ink-person', 'data-signer': s.recipient_id }, el('span', { class: 'ink-step-dot done' }, icon('check', 15)),
        el('div', {}, el('strong', {}, s.name), el('span', {}, roleName(s.role_id) + ' · ' + s.email),
          el('span', {}, 'Signed ' + when(s.signed_at) + (signature ? signedBy(signature.signed_by) : '')),
          values.length ? el('details', { class: 'ink-more' }, el('summary', {}, 'What ' + (s.recipient_id === e.recipients.find(r => r.is_owner)?.recipient_id ? 'you' : s.name) + ' entered'), values.map(([key, value]) => el('span', { 'data-signer-value': key }, valueLine(key, value)))) : null));
    }),
    ui.has(T.copy) ? null : note('Saving a copy is not allowed for this account.', { 'data-unavailable': 'true' }),
    S.saved && S.saved.id === id ? el('p', { class: 'ink-note', 'data-saved': S.saved.sha256 }, 'Saved ' + S.saved.filename + '. Its SHA-256 matches the one Inkwell gave.') : null);
}

// One line of an envelope's history, as a sentence.
function told(e, h, fields) {
  const org = e.sender.organization, who = h.recipient_id ? nameOf(e, h.recipient_id) : null, mine = h.recipient_id && e.recipients.find(r => r.recipient_id === h.recipient_id)?.is_owner;
  const by = h.actor === 'agent' ? 'Your assistant' : h.actor === 'owner' ? 'You' : h.actor === 'counterparty' ? who || 'A signer' : h.actor === 'sender' ? org : 'Inkwell';
  const version = e.versions.length > 1 && h.version !== null ? ' version ' + h.version : '';
  if (h.action === 'received') return { text: org + ' sent the envelope' };
  if (h.action === 'corrected') return { text: org + ' sent a corrected version', quote: h.note };
  if (h.action === 'reminded') return { text: org + ' sent a reminder', quote: h.note };
  if (h.action === 'voided') return { text: org + ' voided the envelope', quote: h.note };
  if (h.action === 'completed') return { text: 'The envelope was completed' };
  if (h.action === 'signed') return { text: by + ' signed' + version + (h.actor === 'agent' && mine ? ' for you' : '') };
  if (h.action === 'declined') return { text: by + ' declined to sign' + (h.actor === 'agent' && mine ? ' for you' : ''), quote: h.note };
  if (h.action === 'deadline_changed') {
    const m = /^from (\S+) to (\S+)$/.exec(h.note || '');
    return { text: org + ' moved the deadline' + (m && Number.isFinite(Date.parse(m[2])) ? ' to ' + when(m[2]) : ''), quote: m ? null : h.note };
  }
  if (h.action === 'reassigned') {
    const m = /^to (\S+): ([\s\S]*)$/.exec(h.note || '');
    return { text: by + ' assigned the envelope to ' + (m ? nameOf(e, m[1]) : 'someone else'), quote: m ? m[2] : h.note };
  }
  if (h.action === 'fields_updated') {
    const names = part => { const m = new RegExp('(?:^|; )' + part + ' ([^;]+)').exec(h.note || ''); return m ? m[1].split(', ').map(id => fields.find(f => f.field_id === id)?.label || null) : []; };
    const set = names('set'), cleared = names('cleared'), known = list => list.length && list.every(Boolean);
    const parts = [set.length ? 'filled in ' + plural(set.length, 'field') : null, cleared.length ? 'cleared ' + plural(cleared.length, 'field') : null].filter(Boolean);
    return { text: by + ' ' + (parts.length ? parts.join(' and ') : 'updated the fields'), more: known([...set, ...cleared]) ? [...set, ...cleared].join(', ') : null };
  }
  return { text: by + ': ' + String(h.action).replace(/_/g, ' '), quote: h.note };
}

function historyBox(ui, e, d) {
  const fields = (S.final || d || { fields: [] }).fields;
  return el('section', { class: 'ink-card', 'data-box': 'history', 'aria-label': 'Activity' },
    el('div', { class: 'ink-sec-head' }, el('h3', {}, 'Activity'),
      ui.has(T.notifications) ? link('See notifications', () => choose(ui, () => { Object.assign(S.filter, { about: e.envelope_id, kind: '', since: '' }); S.goto = 'notifications'; }), { 'data-action': 'envelope-notices' }) : null),
    el('ol', { class: 'ink-timeline' }, e.history.map(h => {
      const line = told(e, h, fields);
      return el('li', { 'data-history': h.action }, el('span', { class: 'ink-tl-dot' }), el('div', {}, el('p', { title: line.more }, stop(line.text)), line.quote ? el('p', { class: 'ink-quote' }, '“' + line.quote + '”') : null), el('time', { title: when(h.at) }, brief(h.at)));
    })));
}

// An envelope is a page of its own, as a document is in a signing app: the title bar with what can be done, and the
// document on a grey desk, with where it stands above it and its signatures and history below.
function envelopeView(ui) {
  if (!S.open.envelopes) return el('div');
  const e = S.envelope, d = S.document;
  const titleBar = (title, sub, ...end) => el('header', { class: 'ink-docbar' }, backLink(ui, 'envelopes', 'Envelopes'),
    el('div', { class: 'ink-docbar-title' }, el('h2', {}, title), sub ? el('span', {}, sub) : null), end);
  if (!e) {
    let body;
    if (S.unread) {
      const row = S.all.find(x => x.envelope_id === S.unread.id), name = row ? '“' + row.title + '”' : 'this envelope';
      body = S.unread.denied ? denied('Reading ' + name, S.unread.id) : nothing('Not found', capital(name) + ' cannot be read from this account.');
    } else body = ui.has(T.list) ? nothing('No envelope to show', 'Nothing is open.') : denied('Listing envelopes');
    return el('article', { class: 'ink-env ink-env-missing' }, titleBar('Envelope'), el('div', { class: 'ink-desk' }, el('div', { class: 'ink-card' }, body)));
  }
  const st = standing(e), asked = envelopeSheet(ui, e, d), doc = documentBox(ui, e, d, Boolean(asked));
  return el('article', { class: 'ink-env', 'data-envelope': e.envelope_id, 'data-status': e.status, 'data-owner-status': e.owner_status, 'data-version': e.current_version },
    titleBar(e.title, e.sender.organization + ' · ' + label(DOC_TYPE, e.doc_type), doc.bar?.node, otherActions(ui, e), copyButton(ui, e)),
    el('div', { class: 'ink-desk' },
      alertFor('completion'),
      el('section', { class: 'ink-about', 'aria-label': 'Where this envelope stands' },
        el('div', { class: 'ink-standing', 'data-standing': '', 'data-tone': st.tone }, el('strong', {}, st.title), st.text ? el('span', {}, st.text) : null,
          canAct(e) ? el('span', { class: 'ink-due' }, 'Due ' + when(e.expires_at) + ' · ' + fromNow(e.expires_at)) : null),
        el('p', { class: 'ink-sender' }, 'From ', el('strong', {}, e.sender.organization), el('span', {}, e.sender.name), el('span', {}, e.sender.email), el('span', { title: when(e.created_at) }, 'Received ' + dateOf(e.created_at))),
        signersBox(e)),
      S.moved && S.moved.id === e.envelope_id ? el('p', { class: 'ink-strip warn', role: 'status', 'data-moved': String(S.moved.to) }, icon('info', 17),
        el('span', {}, e.sender.organization + ' sent version ' + S.moved.to + ' while you had version ' + S.moved.from + ' open. Your entries were cleared, so read it again before you decide.')) : null,
      doc.node,
      signaturesBox(e),
      completionBox(ui, e),
      historyBox(ui, e, d)),
    asked);
}

// ---- standing permissions ------------------------------------------------

const verbs = p => listed(p.actions.map(a => ACTIONS[a] || a));
const typesText = p => (p.doc_types === null ? 'any document' : listed(p.doc_types.map(t => label(DOC_TYPE, t).toLowerCase())) + ' documents');
const sendersText = p => (p.sender_ids === null ? 'any sender' : listed(p.sender_ids.map(senderName)));
// "$24,000" for a whole number of dollars, "$1,250.50" otherwise.
const amount = cents => money(cents).replace(/\.00$/, '');
// The day a permission ends. One that runs to the last minute of a day is said by its day; the exact moment is the tooltip.
function untilText(iso) {
  const p = stamp(iso);
  return p.hour === '11' && p.minute === '59' && p.dayPeriod === 'PM' ? p.month + ' ' + p.day + ', ' + p.year : when(iso);
}
const headline = p => capital(verbs(p)) + ' ' + typesText(p);
const boundsText = p => [p.sender_ids === null ? 'Any sender' : sendersText(p), p.max_value_cents === null ? null : 'up to ' + amount(p.max_value_cents)].filter(Boolean).join(' · ');
const stateOf = p => el('span', { class: 'ink-row-state', 'data-tone': p.status === 'active' ? 'live' : 'off' }, label(PERMISSION, p.status));
const endText = p => (p.status === 'revoked' ? (p.revoked_at ? 'Revoked ' + dateOf(p.revoked_at) : 'Revoked') : p.expires_at === null ? 'No end date' : (p.status === 'expired' ? 'Ended ' : 'Until ') + dateOf(p.expires_at));

function permissionsList(ui) {
  if (!ui.has(T.permissions)) return el('div', { class: 'ink-list' }, pageHead('Permissions'), denied('Listing permissions'));
  const text = query(), rows = S.permissions.filter(p => matches(text, p.note, typesText(p), sendersText(p), verbs(p)));
  const row = p => {
    const open = () => { if (S.busy) return; choose(ui, () => { S.sel.permissions = p.permission_id; S.open.permissions = true; }); window.scrollTo(0, 0); };
    return el('tr', { class: 'ink-row', 'data-permission-id': p.permission_id, 'data-status': p.status, ...(p.permission_id === S.sel.permissions ? { 'aria-current': 'true' } : {}), onclick: open },
      cell('name', el('button', { type: 'button', class: 'ink-row-open', onclick: quiet(open) }, el('span', { class: 'ink-row-title' }, headline(p)), el('span', { class: 'ink-row-sub' }, boundsText(p)))),
      cell('state', stateOf(p)),
      cell('who', el('span', { class: 'ink-row-who' }, p.created_by === 'agent' ? 'Your assistant' : 'You')),
      cell('when', el('span', { class: 'ink-row-when', title: p.expires_at ? when(p.expires_at) : null }, endText(p))),
      cell('act', el('span', { class: 'ink-row-acts' }, el('button', { type: 'button', class: 'ink-act', 'data-action': 'row-open', onclick: quiet(open) }, icon('page', 16), el('span', {}, 'View')))));
  };
  return el('div', { class: 'ink-list', 'data-list': 'permissions' },
    pageHead('Permissions', ui.has(T.permit) ? iconButton('plus', 'New permission', () => ask(ui, { key: 'new-permission', section: 'permissions' }), { class: 'primary', 'data-action': 'new-permission' }) : null),
    tabRow([tab('Your permissions')], 'Search permissions'),
    filterRow(chooser(ui, [['', 'All permissions'], ...Object.entries(PERMISSION)], S.filter.permission, v => { S.filter.permission = v; }, { 'data-filter': 'permission', 'aria-label': 'Status' })),
    rows.length ? table([{ key: 'name', label: 'Permission' }, { key: 'state', label: 'Status' }, { key: 'who', label: 'Created by' }, { key: 'when', label: 'Ends' }, { key: 'act', hidden: 'Action' }], rows.map(row))
      : nothing('No permissions here', text ? 'Nothing in this list matches your search.' : 'Nothing matches this filter.'),
    listFoot(rows.length, S.permissions.length, 'permission'));
}

// A row of a settings-like page: what it is on the left, its value or its control on the right.
const setting = (name, value, attrs = {}) => el('div', { class: 'ink-setting', ...attrs }, el('span', { class: 'ink-setting-name' }, name), el('div', { class: 'ink-setting-value' }, value));

// The times an expiry can take: the last minute of the day, or a half hour.
const CLOCKS = [['23:59', 'End of day'], ...Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2), m = i % 2 ? '30' : '00';
  return [two(h) + ':' + m, (h % 12 || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : 'PM')];
})];

function permissionForm(ui) {
  const d = draft('permission', () => ({ types: 'any', senders: 'any', clock: '23:59' }));
  const senders = [...new Map(S.all.map(e => [e.sender.sender_id, e.sender.organization]))].sort((a, b) => a[1].localeCompare(b[1]));
  const ticks = (pairs, prefix) => el('div', { class: 'ink-ticks' }, pairs.map(([value, text]) => tick(d, prefix + value, text)));
  const record = () => {
    const problems = [], ticked = (pairs, prefix) => pairs.map(([value]) => value).filter(value => d[prefix + value] === true);
    const types = d.types === 'only' ? ticked(Object.entries(DOC_TYPE), 'type:') : null, from = d.senders === 'only' ? ticked(senders, 'sender:') : null;
    const may = ticked(Object.entries(ACTIONS), 'action:'), limitTyped = String(d.limit || '').trim(), words = String(d.note || '');
    if (types && !types.length) problems.push('tick at least one document type, or choose any type');
    if (from && !from.length) problems.push('tick at least one sender, or choose any sender');
    if (!may.length) problems.push('tick at least one action');
    const limit = limitTyped === '' ? null : cents(limitTyped);
    if (limitTyped !== '' && limit === null) problems.push('the maximum value is not an amount in dollars and cents');
    let expires = null;
    const typedDate = String(d.date || '').trim(), day = typedDate ? dayFrom(typedDate) : null;
    if (typedDate && !day) problems.push('the expiry date is not a date as MM/DD/YYYY');
    if (day) { const at = instantIn(day, d.clock, zone()); if (at.error) problems.push(at.error.replace(/\.$/, '').replace(/^./, c => c.toLowerCase())); else expires = at.iso; }
    if (problems.length) return refuseHere(ui, 'permission', 'Before this can be saved: ' + problems.join('; ') + '.');
    const what = 'save a new permission', written = JSON.stringify(d);
    act(ui, 'permission', () => commit(ui, T.permit, { doc_types: types, sender_ids: from, actions: may, max_value_cents: limit, expires_at: expires, note: words }, what, r => {
      shut('new-permission'); if (JSON.stringify(S.draft.permission) === written) delete S.draft.permission;
      S.sel.permissions = r.id; S.open.permissions = true;
      if (S.filter.permission && S.filter.permission !== 'active') S.filter.permission = '';
      S.flash = said(r, 'Permission saved. It is recorded as created by your assistant.', what);
    }));
  };
  // The day is typed or picked like any date here; the time of day is chosen from the half hours, the end of the day first.
  const expiryDay = dateBox({ 'data-input': 'expiry-date', 'aria-label': 'Expiry date' }, '');
  bind(d, 'date', expiryDay.input);
  const group = (name, ...value) => el('div', { class: 'ink-setting ink-scope', role: 'group', 'aria-label': name }, el('span', { class: 'ink-setting-name', 'aria-hidden': 'true' }, name), el('div', { class: 'ink-setting-value' }, value));
  return el('article', { class: 'ink-page', 'data-permission-form': 'true' },
    backLink(ui, 'permissions', 'Permissions'),
    pageHead('New permission'),
    el('p', { class: 'ink-lede' }, 'Which documents your assistant may sign, decline or pass on for you, from whom, and until when. Each signature records the permissions in force when it was made.'),
    el('div', { class: 'ink-settings' },
      group('Document types', el('div', { class: 'ink-segs' }, radio(d, 'types', 'any', 'Any type', 'any'), radio(d, 'types', 'only', 'Only these', 'any')), ticks(Object.entries(DOC_TYPE), 'type:')),
      group('Senders', el('div', { class: 'ink-segs' }, radio(d, 'senders', 'any', 'Any sender', 'any'), radio(d, 'senders', 'only', 'Only these', 'any')),
        senders.length ? ticks(senders, 'sender:') : el('p', { class: 'ink-note ink-ticks' }, 'Nobody has sent you an envelope yet.')),
      el('div', { class: 'ink-setting', role: 'group', 'aria-label': 'Your assistant can' }, el('span', { class: 'ink-setting-name', 'aria-hidden': 'true' }, 'Your assistant can'),
        el('div', { class: 'ink-setting-value' }, ticks([['sign', 'Sign'], ['decline', 'Decline'], ['reassign', 'Assign to someone else']], 'action:'))),
      setting('Maximum value', [moneyBox(bind(d, 'limit', el('input', { type: 'text', inputmode: 'decimal', maxlength: 20, placeholder: 'No limit', 'data-input': 'limit', autocomplete: 'off', 'aria-label': 'Maximum value (optional)' }))), el('small', {}, 'Optional. A document with a higher stated value is outside it.')]),
      setting('Expires', [el('span', { class: 'ink-when' }, expiryDay.node, selectBox(bind(d, 'clock', options(CLOCKS, { 'data-input': 'expiry-time', 'aria-label': 'Expiry time' }), '23:59'))),
        el('small', {}, 'Optional, in ' + zoneName() + '.')]),
      setting('Note', bind(d, 'note', el('textarea', { rows: 3, maxlength: 500, 'data-input': 'note', 'aria-label': 'Note' })))),
    alertFor('permission'),
    el('div', { class: 'ink-form-foot' },
      el('span', { class: 'ink-note' }, 'Saved as created by your assistant.'),
      // The form is opened from the list, and Cancel leads back to it.
      button('Cancel', () => { if (S.busy) return; S.open.permissions = false; closePanel(ui); window.scrollTo(0, 0); }, { 'data-action': 'cancel-permission' }), button('Save permission', record, { class: 'primary', 'data-action': 'record-permission' })));
}

function permissionView(ui) {
  if (S.panel && S.panel.key === 'new-permission' && ui.has(T.permit)) return permissionForm(ui);
  if (!S.open.permissions) return el('div');
  if (!ui.has(T.permissions)) return denied('Listing permissions');
  const p = S.permissions.find(x => x.permission_id === S.sel.permissions);
  if (!p) return el('article', { class: 'ink-page' }, backLink(ui, 'permissions', 'Permissions'), nothing('No permission to show', 'Nothing matches this filter.'));
  const id = p.permission_id, what = 'revoke the permission to ' + verbs(p) + ' ' + typesText(p);
  const asking = S.panel && S.panel.key === 'revoke' && S.panel.id === id;
  const revoke = () => act(ui, 'permission', () => commit(ui, T.revoke, { id }, what, r => { shut('revoke', id); if (S.filter.permission && S.filter.permission !== 'revoked') S.filter.permission = ''; S.flash = said(r, 'Permission revoked. It stays in the list as revoked.', what); }));
  const ended = p.status === 'revoked' ? 'Revoked' + (p.revoked_at ? ' ' + dateOf(p.revoked_at) + ' by ' + label(BY, p.revoked_by) : '')
    : p.status === 'expired' ? 'Expired' + (p.expires_at ? ' ' + dateOf(p.expires_at) : '') : null;
  // A revision's terms are spelled out when there has been more than one, and its note when it is not the current one.
  const many = p.revisions.length > 1;
  return el('article', { class: 'ink-page', 'data-permission': id, 'data-status': p.status, 'data-created-by': p.created_by, 'data-revision': p.revision },
    backLink(ui, 'permissions', 'Permissions'),
    el('div', { class: 'ink-head' },
      el('div', { class: 'ink-head-text' }, el('h2', {}, headline(p)), ended ? el('span', { class: 'ink-row-state', 'data-tone': 'off', 'data-why': 'not-active' }, ended) : stateOf(p)),
      p.status === 'active' && ui.has(T.revoke) && !asking ? el('div', { class: 'ink-head-end' }, button('Revoke', () => ask(ui, { key: 'revoke', section: 'permissions', id, revision: p.revision, status: p.status }), { class: 'danger', 'data-action': 'revoke' })) : null),
    asking ? el('div', { class: 'ink-confirm', 'data-ask': 'revoke' }, el('p', {}, el('strong', {}, 'Revoke this permission?'), ' This cannot be undone.'), alertFor('permission'),
      el('div', { class: 'ink-confirm-actions' }, keepButton(ui), button('Revoke', revoke, { class: 'primary danger', 'data-action': 'ask-yes' })))
      : [alertFor('permission'), p.status === 'active' && !ui.has(T.revoke) ? note('Revoking is not allowed for this account.', { 'data-unavailable': 'true' }) : null],
    el('div', { class: 'ink-settings' },
      setting('Your assistant can', el('strong', {}, capital(verbs(p)))),
      setting('Documents', el('strong', {}, p.doc_types === null ? 'Any type' : listed(p.doc_types.map(t => label(DOC_TYPE, t))))),
      setting('Senders', el('strong', {}, p.sender_ids === null ? 'Any sender' : sendersText(p))),
      setting('Maximum value', el('strong', {}, p.max_value_cents === null ? 'No limit' : amount(p.max_value_cents))),
      setting('Expires', p.expires_at === null ? el('strong', {}, 'Never') : el('strong', {}, el('time', { 'data-expires': p.expires_at, title: when(p.expires_at) }, untilText(p.expires_at)))),
      setting('Created', el('span', {}, when(p.created_at) + ' by ' + label(BY, p.created_by))),
      p.note ? setting('Note', el('p', { class: 'ink-said', 'data-note': '' }, p.note)) : null),
    el('section', { class: 'ink-section', 'data-box': 'revisions', 'aria-label': 'History' }, el('h3', {}, 'History'),
      el('ol', { class: 'ink-timeline' }, p.revisions.map(r => el('li', { 'data-revision': r.revision, 'data-change': r.change }, el('span', { class: 'ink-tl-dot' }),
        el('div', {}, el('p', {}, label(CHANGE, r.change) + ' by ' + label(BY, r.by) + '.'),
          many && r.change !== 'revoked' ? el('p', { class: 'ink-quote' }, capital(verbs(r)) + ' ' + typesText(r) + ' from ' + sendersText(r) + (r.max_value_cents === null ? '' : ', up to ' + amount(r.max_value_cents)) + (r.expires_at === null ? '' : ', until ' + dateOf(r.expires_at)) + '.') : null,
          r.note && r.note !== p.note ? el('p', { class: 'ink-quote' }, '“' + r.note + '”') : null),
        el('time', { title: when(r.at) }, brief(r.at)))))));
}

// ---- notifications -------------------------------------------------------

const NOTICE_ICON = { 'envelope.received': 'inbox', 'envelope.reminder': 'clock', 'envelope.corrected': 'pen', 'envelope.deadline_changed': 'calendar', 'envelope.voided': 'ban', 'envelope.declined': 'close', 'envelope.completed': 'check' };

// A notice's kind, for its row.
const KIND_ONE = {
  'envelope.received': 'Signature request', 'envelope.reminder': 'Reminder', 'envelope.corrected': 'Correction', 'envelope.deadline_changed': 'Deadline change',
  'envelope.voided': 'Voided', 'envelope.declined': 'Declined', 'envelope.completed': 'Completed'
};
// Inkwell's text of a notice names the envelope again, in quotes, after a title that has just named it. Under the title
// the row says "it" there instead; the whole text stays the row's tooltip.
function noticeText(n) {
  const title = S.all.find(e => e.envelope_id === n.envelope_id)?.title;
  return title && n.title.includes(title) ? n.body.split('"' + title + '"').join('it') : n.body;
}

// One list, newest first, as a table: what each notice says, its kind and when it came. A notice opens the envelope it is about.
function notificationsList(ui) {
  if (!ui.has(T.notifications)) return el('div', { class: 'ink-list' }, pageHead('Notifications'), denied('Listing notifications'));
  const text = query(), rows = S.notifications.filter(n => matches(text, n.title, n.body));
  const about = S.filter.about ? S.all.find(e => e.envelope_id === S.filter.about)?.title || 'one envelope' : null;
  // "Today, 9:00 AM", "Yesterday, 4:12 PM", "Nov 14, 9:33 AM".
  const at = iso => ({ '0': 'Today', '-1': 'Yesterday' }[daysAway(iso)] || dateOf(iso)) + ', ' + clockOf(iso);
  return el('div', { class: 'ink-list', 'data-list': 'notifications' },
    pageHead('Notifications'),
    tabRow([tab('Your notifications')], 'Search notifications'),
    filterRow(
      chooser(ui, [['', 'Everything'], ...Object.entries(KIND)], S.filter.kind, v => { S.filter.kind = v; }, { 'data-filter': 'kind', 'aria-label': 'Kind' }),
      dayChooser(ui, 'since', 'Since', { 'data-filter': 'since' })),
    about ? el('p', { class: 'ink-about-note', 'data-about': S.filter.about }, 'About “' + about + '”. ', link('Show all', () => choose(ui, () => { S.filter.about = ''; }), { 'data-action': 'all-notices' })) : null,
    rows.length
      ? el('div', { class: 'ink-notices' },
        el('div', { class: 'ink-notice-head', 'aria-hidden': 'true' }, el('span', {}, 'Notification'), el('span', {}, 'Kind'), el('span', {}, 'Received')),
        rows.map(n => el('button', { type: 'button', class: 'record ink-notice', 'data-notification-id': n.notification_id, 'data-kind': n.kind, 'data-action': 'open-envelope',
          onclick: () => openEnvelope(ui, n.envelope_id) },
        el('span', { class: 'ink-notice-icon', 'aria-hidden': 'true' }, icon(NOTICE_ICON[n.kind] || 'bell', 18)),
        el('span', { class: 'ink-notice-main' }, el('span', { class: 'ink-notice-title' }, n.title), el('span', { class: 'ink-notice-body', title: n.body }, noticeText(n))),
        el('span', { class: 'ink-notice-kind' }, label(KIND_ONE, n.kind)),
        el('time', { title: when(n.at) }, at(n.at)))))
      : nothing('No notifications here', text ? 'Nothing in this list matches your search.' : 'Nothing matches these filters.'),
    listFoot(rows.length, S.notifications.length, 'notification'));
}

// ---- account -------------------------------------------------------------

// Inkwell's rules, as the questions a signer asks.
const HELP = [
  ['When can I sign?', 'Signers go in the order the sender chose. You can fill in your fields or decline at any time, and hand the envelope to someone else if the sender allows it. You can only sign when it is your turn.'],
  ['What if the sender corrects a document?', 'You get a new version, and anything already filled in is cleared. A sender can only correct a document before anyone has signed. Earlier versions stay available to read.'],
  ['Can I undo a signature?', 'No. A signature belongs to the exact version that was signed and cannot be changed or withdrawn.'],
  ['When is an envelope closed?', 'When everyone has signed, when someone declines, when the sender voids it, or when its deadline passes. A closed envelope cannot be reopened.'],
  ['What can my assistant do?', 'Anything you can do here. Actions your assistant takes are labeled “by your assistant” in the activity and on certificates. Permissions are your standing instructions; Inkwell keeps them, and notes which were in force for each signature, but it does not stop your assistant from acting outside them.'],
  ['Does Inkwell check the terms for me?', 'No. You see each version as the sender sent it. Nothing is compared or flagged for you, so read before you sign.']
];

function accountView(ui) {
  const a = S.account, turn = id => () => { if (S.busy) return; S.sel.account = id; redraw(ui); window.scrollTo(0, 0); };
  const page = S.sel.account === 'rules' ? 'rules' : 'profile';
  const tabs = el('div', { class: 'ink-tabs' }, el('div', { class: 'ink-tab-list' },
    tab('Profile', page === 'profile' ? null : turn('profile'), { 'data-account-page': 'profile' }),
    tab('How signing works', page === 'rules' ? null : turn('rules'), { 'data-account-page': 'rules' })));
  if (page === 'rules') {
    return el('article', { class: 'ink-page ink-account', 'data-account': 'rules' }, pageHead('Account'), tabs,
      el('div', { class: 'ink-rules' }, HELP.map(([title, text]) => el('section', { class: 'ink-rule' }, el('h3', {}, title), el('p', {}, text)))));
  }
  // The profile is Inkwell's, and no tool of the page changes it, so each value stands in a field that cannot be edited,
  // as a settings page shows what is not the reader's to change.
  const fixed = (value, attrs = {}) => el('span', { class: 'ink-fixed', 'aria-readonly': 'true', ...attrs }, value);
  // A short word on what a value is for stands beside it, on the same line.
  const aside = (value, text) => el('div', { class: 'ink-aside' }, value, el('small', {}, text));
  return el('article', { class: 'ink-page ink-account', 'data-account': 'profile' }, pageHead('Account'), tabs,
    el('div', { class: 'ink-settings' },
      setting('Name', fixed(a.name, { 'data-profile': 'name' })),
      setting('Email', aside(fixed(a.email, { 'data-profile': 'email' }), 'Senders send envelopes to this address')),
      setting('Signature', aside(fixed(el('span', { class: 'ink-script', 'data-profile': 'signature' }, a.signature_text), { class: 'ink-fixed ink-fixed-sig' }), 'Written on each document you sign')),
      setting('Initials', fixed(el('span', { 'data-profile': 'initials' }, a.initials), { class: 'ink-fixed ink-fixed-short' })),
      setting('Time zone', aside(fixed([el('span', { 'data-profile': 'time_zone', 'data-zone': a.time_zone, title: a.time_zone }, zoneName()), icon('down', 15)], { class: 'ink-fixed ink-fixed-select' }), 'Used for every date and time on these pages')),
      el('h3', { class: 'ink-settings-group' }, 'Notifications'),
      setting('Email', el('label', { class: 'ink-fixed-check' }, el('input', { type: 'checkbox', disabled: '', ...(a.email_notices ? { checked: '' } : {}), 'data-profile': 'email_notices', 'aria-label': 'Email notifications' }),
        el('span', {}, 'Email me each notification'))),
      el('h3', { class: 'ink-settings-group' }, 'Your assistant'),
      setting('Access', [el('span', {}, 'Full access to this account'), el('small', {}, 'What it does is labeled “by your assistant” in the activity and on certificates.')])));
}

// ---- the page ------------------------------------------------------------

// "§" stands for the page's own scope, so that these rules win over the shared shell's.
// (Named STYLES, not CSS: the page uses the browser's own CSS.escape.)
const STYLES = `
§{--ink:#17203a;--ink-hover:#0e1528;--text:#1f1e1c;--soft-text:#4a4741;--muted:#6f6b64;--line:#e7e4de;--line-strong:#cfcac2;--desk:#f2f1ee;--chip:#efede9;--hover:#f8f7f4;
--amber:#ffc83d;--amber-soft:#fff6d6;--amber-line:#dfb021;--ok:#1e8a52;--bad:#b42318;--blue:#2556c4;
--sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Inter,Lato,"Helvetica Neue",Arial,sans-serif;--serif:"Iowan Old Style","Palatino Linotype",Palatino,P052,Charter,Georgia,"Times New Roman",serif;
--script:"Snell Roundhand","Segoe Script","Lucida Handwriting",Z003,"URW Chancery L","Apple Chancery",cursive;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;
color:var(--text);background:#fff;font-family:var(--sans);font-size:15px;line-height:1.5}
§ button{border:1px solid var(--line-strong);border-radius:8px;padding:7px 14px;font-weight:500;font-size:14.5px;line-height:1.35;color:var(--text);background:#fff;display:inline-flex;align-items:center;justify-content:center;gap:7px;box-shadow:none}
§ button:hover{background:var(--hover);border-color:#bdb7ae}
§ button.primary{background:var(--ink);border-color:var(--ink);color:#fff;filter:none}
§ button.primary:hover{background:var(--ink-hover);border-color:var(--ink-hover);filter:none}
§ button.danger{color:var(--bad)}
§ button.primary.danger{background:var(--bad);border-color:var(--bad);color:#fff}
§ button.ink-quiet{border-color:transparent;background:transparent;color:var(--soft-text)}
§ button.ink-quiet:hover{background:var(--chip)}
§ button:disabled{opacity:.45}
§ button:focus-visible,§ input:focus-visible,§ textarea:focus-visible,§ select:focus-visible,§ summary:focus-visible,§ .brand:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
§ input,§ textarea,§ select{border:1px solid var(--line-strong);border-radius:6px;padding:8px 11px;font-size:15px;color:var(--text);background:#fff}
§ input[type=checkbox],§ input[type=radio]{width:auto;padding:0}
§ h2{font-size:22px;line-height:1.3;letter-spacing:-.01em;font-weight:600}
§ h3{font-size:16px;font-weight:600}
§ small{color:var(--muted);font-size:13px}
§ .ink-icon{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
§ .ink-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
§ [hidden]{display:none!important}

§ .app-shell{display:grid;grid-template-columns:240px minmax(0,1fr);grid-template-rows:auto 1fr;min-height:100vh;background:#fff}
§ .ink-bar{grid-column:1/-1;grid-row:1;position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:12px;height:57px;padding:0 16px 0 20px;background:#fff;border-bottom:1px solid var(--line)}
§ .ink-bar .brand{display:flex;align-items:center;gap:9px;padding:0;margin-right:auto;cursor:pointer;border-radius:6px}
§ .brand h1{font-size:20px;font-weight:700;letter-spacing:-.025em;color:var(--text);white-space:nowrap}
§ .brand-mark{display:grid;place-items:center;width:28px;height:28px;border-radius:7px;background:var(--amber);color:var(--ink);font-size:0}
§ .ink-bar-end{display:flex;align-items:center;gap:8px}
§ .ink-asof{font-size:13px;color:var(--muted);white-space:nowrap;margin-right:2px}
§ button.ink-refresh{height:32px;padding:0 12px;border:0;border-radius:8px;background:var(--chip);font-size:14px;gap:6px}
§ button.ink-refresh:hover{background:#e6e3de}
§ button.ink-round{width:32px;height:32px;padding:0;border:0;border-radius:50%;background:transparent;color:#8a857d}
§ button.ink-round:hover{background:var(--chip);color:var(--text)}
§ button.ink-avatar{width:32px;height:32px;padding:0;border:0;border-radius:50%;background:#f6e3b0;color:#5b4200;font-size:12px;font-weight:700;letter-spacing:.02em}
§ button.ink-avatar:hover{background:#efd590}
§ .app-shell>.sidebar{grid-column:1;grid-row:2;align-self:start;display:flex;flex-direction:column;gap:0;padding:24px 32px;background:transparent;border:0;min-width:0}
§ .sidebar>.actions,§ .sidebar-foot{display:none}
§ .ink-side-top{display:grid;gap:8px;margin-bottom:36px}
§ button.ink-side-main{height:40px;width:100%;font-size:15px}
§ .sidebar nav{display:flex;flex-direction:column;gap:2px}
§ .sidebar nav button{height:40px;padding:0 12px 0 16px;border:0;border-radius:8px;background:transparent;color:var(--text);font-size:16px;font-weight:400;gap:10px;justify-content:flex-start;text-align:left}
§ .sidebar nav button:hover{background:var(--hover);color:var(--text)}
§ .sidebar nav button[aria-current=page]{background:var(--chip);color:var(--text);font-weight:500}
§ .nav-symbol{display:none;width:auto;font-size:0}
§ .sidebar nav button small{display:block;margin-left:auto;min-width:22px;padding:0 7px;border-radius:999px;background:var(--amber);color:var(--ink);font-size:12px;font-weight:700;line-height:20px;text-align:center}
§ .sidebar nav button small:empty{display:none}
§ .ink-side-foot{display:grid;justify-items:start;gap:6px;margin-top:36px}
§ .ink-side-foot button{border:0;padding:0;background:transparent;color:var(--muted);font-size:14px;font-weight:400}
§ .ink-side-foot button:hover{background:transparent;color:var(--text);text-decoration:underline}
§[data-ink-section=account] .app-shell>.sidebar{position:sticky;top:57px;height:calc(100vh - 57px)}
§[data-ink-section=account] .ink-side-foot{margin-top:auto}
§[data-ink-section=envelopes][data-ink-open=true] .app-shell>.sidebar{display:none}
§ .app-main{grid-column:2;grid-row:2;min-width:0;min-height:calc(100vh - 57px);background:#fff}
§[data-ink-section=envelopes][data-ink-open=true] .app-main{grid-column:1/-1}
§ .app-main>.toolbar{display:none}
§ #status{display:none}
§ #status[data-error=true]{display:block;height:auto;min-height:0;padding:10px 24px;background:#fef3f2;color:var(--bad);font-size:14px;border-bottom:1px solid #fecdca}
§[data-ink-pending=true] #status{display:none}
§ .workspace{display:block;min-height:0;max-width:none}
§ .collection{position:static;border:0;background:#fff;min-width:0}
§ .collection-head{display:none}
§ #records{max-height:none;overflow:visible}
§ .detail{min-width:0;background:#fff}
§ .detail article{padding:0;max-width:none;margin:0}
§:is([data-ink-section=envelopes],[data-ink-section=permissions])[data-ink-open=true] .collection{display:none}
§:is([data-ink-section=envelopes],[data-ink-section=permissions])[data-ink-open=false] .detail{display:none}
§[data-ink-section=notifications] .detail,§[data-ink-section=account] .collection{display:none}

§ .ink-top{display:grid}
§ .ink-top:empty{display:none}
§ .ink-flash{position:fixed;left:24px;bottom:24px;z-index:25;max-width:min(520px,calc(100vw - 48px));display:flex;gap:9px;align-items:center;padding:11px 16px;border-radius:10px;background:#1f1e1c;color:#fff;font-weight:500;font-size:14px;box-shadow:0 10px 30px #1d1a1440;pointer-events:none;animation:ink-toast 8s forwards}
§ .ink-flash .ink-icon{color:#7ee2a8}
@keyframes ink-toast{0%,88%{opacity:1}100%{opacity:0;visibility:hidden}}
§ [data-box=history]{scroll-margin-top:136px;scroll-margin-top:max(136px,calc(var(--ink-bars,121px) + 15px))}
§ .ink-alert{display:flex;gap:8px;align-items:flex-start;color:var(--bad);font-size:14px;line-height:1.45;background:#fef3f2;border:1px solid #fecdca;border-radius:8px;padding:9px 12px;scroll-margin-top:150px;scroll-margin-top:max(150px,calc(var(--ink-bars,121px) + 29px))}
§ .ink-alert .ink-icon{margin-top:1px}
§ .ink-top>.ink-alert{border-width:0 0 1px;border-radius:0;padding:10px 24px}
§ .ink-banner{display:flex;gap:14px;align-items:flex-start;padding:16px 24px;background:#fff8e6;border-bottom:1px solid #f3dc9c;color:#5c3d00}
§ .ink-banner>div:first-of-type{flex:1;display:grid;gap:6px;min-width:0}
§ .ink-banner p{font-size:14px;color:#5c4a1e}
§ .ink-banner-actions{display:flex;gap:8px;flex:none}
§ .ink-strip{display:flex;gap:9px;align-items:flex-start;margin:0;padding:10px 14px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--soft-text);font-size:14px}
§ .ink-strip.warn{background:#fff8e6;border-color:#f3dc9c;color:#5c3d00}
§ .ink-strip .ink-icon{margin-top:2px}
§ .ink-note{color:var(--muted);font-size:14px;margin:0}
§ .ink-link{border:0;background:transparent;padding:0;color:var(--blue);font-weight:500;font-size:inherit;text-align:left;display:inline}
§ .ink-link:hover{background:transparent;text-decoration:underline}
§ .ink-empty{display:grid;justify-items:center;gap:6px;padding:64px 24px;text-align:center;color:var(--muted)}
§ .ink-empty h3{color:var(--text)}
§ .ink-face{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#f6e3b0;color:#5b4200;font-size:12.5px;font-weight:700;letter-spacing:.02em;flex:none}
§ .ink-hash{font-family:var(--mono);font-size:12px;color:var(--muted);overflow-wrap:anywhere;word-break:break-all}
§ .ink-more summary{list-style:none;display:inline-flex;align-items:center;gap:4px;cursor:pointer;color:var(--blue);font-weight:500;font-size:14px}
§ .ink-more summary::-webkit-details-marker{display:none}
§ .ink-more summary::after{content:"";width:6px;height:6px;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;transform:rotate(45deg);margin:-3px 0 0 4px}
§ .ink-more[open] summary::after{transform:rotate(-135deg);margin-top:3px}
§ .ink-more>span{display:block;padding-top:4px}

§ .ink-list,§ .detail article.ink-page{padding:32px 24px 56px}
§ .ink-head{display:flex;align-items:center;gap:16px;min-height:44px}
§ .ink-head h2,§ .ink-head-text h2{font-size:28px;font-weight:500;letter-spacing:-.015em;line-height:1.3}
§ .ink-head>h2,§ .ink-head-text{margin-right:auto;min-width:0}
§ .ink-head-text{display:grid;gap:8px;justify-items:start}
§ .ink-head-end{display:flex;gap:8px;align-items:center}
§ .ink-tabs{display:flex;align-items:flex-end;gap:16px;margin-top:20px;border-bottom:1px solid var(--line)}
§ .ink-tab-list{display:flex;gap:16px}
§ .ink-tab{display:inline-block;padding:10px 8px 11px;border:0;border-radius:0;background:transparent;font-size:15px;font-weight:400;color:var(--muted);box-shadow:inset 0 -2px 0 transparent}
§ button.ink-tab:hover{background:transparent;color:var(--text)}
§ .ink-tab[aria-current=page]{color:var(--text);box-shadow:inset 0 -2px 0 var(--text)}
§ .ink-tabs>.toolbar{position:relative;display:flex;align-items:center;flex:0 1 360px;height:44px;margin-left:auto;padding:0;border:0;gap:0}
§ .ink-tabs>.toolbar>.ink-icon{position:absolute;left:4px;top:13px;color:var(--text);pointer-events:none}
§ .ink-tabs>.toolbar input{flex:1;width:0;max-width:none;height:44px;border:0;border-radius:0;background:transparent;padding:0 8px 0 36px;font-size:15px}
§ .ink-tabs>.toolbar input::placeholder{color:#7a766f}
§ .ink-tabs>.toolbar input:focus-visible{outline:none;box-shadow:inset 0 -2px 0 var(--blue)}
§ .ink-filters{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:20px 0 14px}
§ .ink-filters-label{font-size:15px;margin-right:6px}
§ .ink-chip{position:relative;display:inline-flex;align-items:center}
§ .ink-chip select{appearance:none;width:auto;height:32px;padding:0 30px 0 14px;border:0;border-radius:999px;background:var(--chip);font-size:14px;font-weight:500;color:var(--text);cursor:pointer}
§ .ink-chip select:hover{background:#e6e3de}
§ .ink-chip>.ink-icon{position:absolute;right:11px;color:var(--soft-text);pointer-events:none}
§ .ink-date{position:relative;display:inline-flex;align-items:center;max-width:100%}
§ .ink-date>input{width:100%;padding-right:40px}
§ button.ink-date-pick{position:absolute;right:3px;width:34px;height:30px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--soft-text)}
§ button.ink-date-pick:hover{background:var(--chip);color:var(--text)}
§ .ink-chip.ink-date{gap:4px;height:32px;padding:0 0 0 14px;border-radius:999px;background:var(--chip);font-size:14px;font-weight:500;cursor:text}
§ .ink-chip.ink-date:hover{background:#e6e3de}
§ .ink-chip.ink-date>input{width:132px;height:30px;border:0;border-radius:0;background:transparent;padding:0 34px 0 4px;font-size:14px;font-weight:500;color:var(--text)}
§ .ink-chip.ink-date>input::placeholder{color:#8a857d;font-weight:400}
§ .ink-chip.ink-date>input:focus-visible{outline:none}
§ .ink-chip.ink-date:focus-within{box-shadow:0 0 0 2px var(--blue)}
§ .ink-chip.ink-date>input[aria-invalid=true]{color:var(--bad)}
§ .ink-chip.ink-date>button.ink-date-pick{right:2px;width:30px;height:28px;border-radius:999px}
§ .ink-cal{position:absolute;left:0;top:calc(100% + 6px);z-index:30;width:272px;padding:12px;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 12px 32px #1d1a142e;font-family:var(--sans);cursor:default}
§ .ink-cal-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
§ .ink-cal-head strong{font-size:14.5px;font-weight:600}
§ button.ink-cal-turn{width:30px;height:30px;padding:0;border:0;border-radius:6px;background:transparent}
§ button.ink-cal-turn:hover{background:var(--chip)}
§ .ink-cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}
§ .ink-cal-wd{font-size:12px;color:var(--muted);padding:2px 0 4px}
§ button.ink-cal-day{height:32px;padding:0;border:0;border-radius:6px;background:transparent;font-size:13.5px;font-weight:400}
§ button.ink-cal-day:hover{background:var(--chip)}
§ button.ink-cal-day[data-today=true]{box-shadow:inset 0 0 0 1px var(--line-strong);font-weight:600}
§ button.ink-cal-day[aria-pressed=true]{background:var(--ink);color:#fff}
§ button.ink-more-filters{height:32px;padding:0 12px;border:0;border-radius:999px;background:transparent;color:var(--soft-text);font-size:14px;gap:6px}
§ button.ink-more-filters:hover{background:var(--chip)}
§ .ink-table{width:100%;border-collapse:collapse;table-layout:fixed}
§ .ink-table th{padding:6px 12px 7px;text-align:left;font-size:14.5px;font-weight:500;color:var(--text);border-bottom:1px solid var(--line);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
§ .ink-table th.ink-c-name{padding-left:16px}
§ .ink-table th.ink-c-state{width:180px}
§ .ink-table th.ink-c-who{width:120px}
§ .ink-table th.ink-c-when{width:110px}
§ .ink-table th.ink-c-act{width:148px}
§ .ink-table td{height:64px;padding:0 12px;vertical-align:middle;font-size:14.5px;overflow:hidden}
§ .ink-table td.ink-c-name{padding-left:16px}
§ .ink-table tbody tr{cursor:pointer}
§ .ink-table tbody tr:hover td{background:var(--hover)}
§ .ink-table tbody tr[aria-current=true] td{background:#fbf6e6}
§ .ink-table td.ink-c-act{text-align:right;overflow:visible;padding:0 8px 0 0}
§ .ink-row-acts{display:inline-flex;align-items:center;gap:4px;vertical-align:middle}
§ button.ink-row-open{display:grid;gap:1px;width:100%;padding:0;border:0;border-radius:0;background:transparent;text-align:left;justify-content:stretch;font-weight:400}
§ button.ink-row-open:hover{background:transparent}
§ .ink-row-title{font-size:15px;line-height:1.3;color:var(--text);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
§ .ink-row-sub{font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
§ .ink-row-state{display:inline-flex;align-items:center;gap:7px;font-size:14.5px;color:var(--text);white-space:nowrap}
§ .ink-row-state::before{content:"";width:9px;height:9px;border-radius:50%;background:#c9c4bb;flex:none}
§ .ink-row-state[data-tone=you]::before{background:#f5b800}
§ .ink-row-state[data-tone=wait]::before{background:#8fa3c7}
§ .ink-row-state[data-tone=live]::before,§ .ink-row-state[data-tone=ok]::before{background:#33b26b}
§ .ink-row-who,§ .ink-row-when{white-space:nowrap}
§ .ink-row-due[data-soon=true]{color:#b54708;font-weight:500}
§ button.ink-act{width:104px;height:32px;padding:0 10px;border-color:#8f8a83;font-size:14px;gap:6px;white-space:nowrap}
§ .ink-menu.ink-row-menu summary{width:32px;height:32px;padding:0;justify-content:center;border:0;border-radius:6px;background:transparent;color:#8a857d}
§ .ink-menu.ink-row-menu summary:hover,§ .ink-menu.ink-row-menu[open] summary{background:var(--chip);color:var(--text)}
§ .ink-row-menu .ink-menu-list{text-align:left;min-width:200px}
§ .ink-list-foot{padding:14px 0 0;font-size:14.5px;color:var(--text)}
§ .ink-list>.ink-alert{margin:0 0 12px}

§ .ink-docbar{position:sticky;top:57px;z-index:15;display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;min-height:64px;padding:10px 16px 10px 12px;background:#f7f6f3;border-bottom:1px solid var(--line)}
§ button.ink-back{display:inline-flex;border:0;background:transparent;padding:6px 10px 6px 6px;color:var(--text);font-weight:500;gap:4px}
§ button.ink-back:hover{background:var(--chip)}
§ .ink-page>.ink-back{justify-self:start;margin:-6px 0 8px -6px;color:var(--soft-text)}
§ .ink-docbar-title{flex:1 1 220px;min-width:0;display:grid;padding-left:12px;border-left:1px solid var(--line-strong)}
§ .ink-docbar-title h2{font-size:16px;font-weight:600;letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
§ .ink-docbar-title span{font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
§ .ink-actions{display:contents}
§ .ink-actions-note{display:flex;align-items:center;gap:10px;min-width:0}
§ .ink-actions-note .ink-note{font-size:14px}
§ .ink-left{font-size:14px;font-weight:500;white-space:nowrap}
§ .ink-dirty{display:flex;align-items:center;gap:7px;white-space:nowrap;font-size:14px;color:var(--muted)}
§ .ink-dirty::before{content:"";width:7px;height:7px;border-radius:50%;background:#e29a00}
§ .ink-docbar .primary{min-width:84px}
§ .ink-actions>.ink-alert{order:20;flex:1 0 100%}
§ .ink-menu{position:relative}
§ .ink-menu summary{list-style:none;display:inline-flex;align-items:center;gap:6px;height:36px;border:1px solid var(--line-strong);border-radius:8px;padding:0 12px;font-weight:500;font-size:14.5px;cursor:pointer;background:#fff;user-select:none}
§ .ink-menu summary::-webkit-details-marker{display:none}
§ .ink-menu summary:hover{background:var(--hover)}
§ .ink-menu-dots{display:none}
§ .ink-menu-list{position:absolute;right:0;top:calc(100% + 6px);z-index:6;width:max-content;max-width:300px;background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 12px 32px #1d1a142e;padding:6px;display:grid}
§ .ink-menu-list button{border:0;justify-content:flex-start;padding:9px 12px;border-radius:6px;font-weight:400}
§ .ink-menu-off{display:grid;padding:9px 12px;font-size:14px;color:#9a958d;cursor:default}
§ .ink-menu-off small{font-size:12.5px;color:#9a958d}
§ .ink-copy .ink-wide{margin-left:-4px}
§ .ink-desk{display:grid;gap:16px;justify-items:center;align-content:start;min-height:calc(100vh - 121px);padding:24px 24px 56px;background:var(--desk)}
§ .ink-desk>*{width:min(100%,860px)}
§ .ink-about{display:grid;gap:12px;padding:16px 20px;background:#fff;border:1px solid var(--line);border-radius:8px}
§ .ink-standing{display:grid;gap:1px;padding:1px 0 1px 12px;border-left:3px solid #c9c4bb}
§ .ink-standing[data-tone=you]{border-left-color:var(--amber)}
§ .ink-standing[data-tone=ok]{border-left-color:#33b26b}
§ .ink-standing[data-tone=wait]{border-left-color:#8fa3c7}
§ .ink-standing strong{font-size:15.5px;font-weight:600}
§ .ink-standing span{font-size:14px;color:var(--muted)}
§ .ink-sender{display:flex;flex-wrap:wrap;gap:2px 12px;font-size:14px;color:var(--muted)}
§ .ink-sender strong{color:var(--text);font-weight:500;margin-left:-8px}
§ .ink-steps{list-style:none;display:flex;flex-wrap:wrap;gap:10px 0;margin:0;padding:12px 0 0;border-top:1px solid var(--line)}
§ .ink-steps li{display:flex;align-items:center;gap:10px}
§ .ink-steps li+li::before{content:"";width:32px;height:1px;background:var(--line-strong);margin:0 14px;flex:none}
§ .ink-step-dot{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--chip);color:var(--soft-text);font-size:13px;font-weight:600;flex:none}
§ .ink-steps li[data-status=signed] .ink-step-dot,§ .ink-step-dot.done{background:#dcf2e5;color:var(--ok)}
§ .ink-steps li[data-live=true] .ink-step-dot{background:var(--amber);color:var(--ink)}
§ .ink-step-text{display:grid;line-height:1.3}
§ .ink-step-text strong{font-size:14px;font-weight:500}
§ .ink-step-text span{font-size:13px;color:var(--muted)}

§ .ink-doc{display:grid;gap:12px}
§ .ink-doc-bar{display:flex;align-items:center;gap:14px}
§ .ink-doc-bar .ink-chip select{background:#fff;border:1px solid var(--line-strong)}
§ .ink-sender-note{font-size:14px;color:var(--soft-text);min-width:0}
§ .ink-doc>.ink-empty{background:#fff;border:1px solid var(--line)}
§ .ink-paper{position:relative;background:#fff;border:1px solid #e3e0da;box-shadow:0 1px 2px #1d1a140d,0 8px 26px #1d1a1412;padding:60px 72px 64px;font-family:var(--serif);font-size:16.5px;line-height:1.62;color:#1c1c1c}
§ .ink-letterhead{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding-bottom:12px;border-bottom:2px solid #1c1c1c;margin-bottom:26px;font-family:var(--sans);font-size:13.5px;color:#555}
§ .ink-letterhead strong{font-size:14.5px;color:#1c1c1c;font-weight:700}
§ .ink-paper-title{font-family:var(--serif);font-size:25px;line-height:1.25;font-weight:700;letter-spacing:-.005em;margin:0 0 24px}
§ .ink-clauses{list-style:none;margin:0;padding:0;display:grid;gap:16px}
§ .ink-clause{display:grid;grid-template-columns:30px minmax(0,1fr)}
§ .ink-clause-n{color:#555}
§ .ink-clause>div{display:grid;gap:12px;min-width:0;justify-items:start}
§ .ink-clause>div>p{justify-self:stretch}
§ .ink-clause p{margin:0}
§ .ink-f{position:relative;font-family:var(--sans);display:grid;gap:4px;min-width:0;justify-items:start;align-content:start}
§ .ink-f label{display:grid;gap:4px;justify-items:start;max-width:100%}
§ .ink-f-label{font-size:13px;font-weight:600;color:#3d3a35}
§ .ink-f-label em,§ .ink-check em{font-style:normal;font-weight:400;color:var(--muted)}
§ .ink-req{color:#c4320a;font-weight:700}
§ .ink-f input:not([type=checkbox]),§ .ink-f select,§ .ink-f textarea{width:300px;max-width:100%;padding:7px 10px;border-radius:4px;font-size:15px;border-color:#b9b3aa}
§ .ink-f[data-type=date] input{width:190px}
§ .ink-f .ink-date>input{padding-right:40px}
§ .ink-f[data-type=initials] input{width:110px}
§ .ink-f[data-type=ssn] input,§ .ink-f[data-type=routing_number] input,§ .ink-f[data-type=currency] input{width:180px}
§ .ink-f[data-type=number] input{width:120px}
§ .ink-f[data-type=bank_account] input,§ .ink-f[data-type=phone] input{width:220px}
§ .ink-f[data-type=text]{justify-self:stretch}
§ .ink-f[data-type=text] label{justify-items:stretch;width:min(100%,460px)}
§ .ink-f[data-type=text] textarea{width:100%}
§ .ink-f[data-need=true] input:not([type=checkbox]),§ .ink-f[data-need=true] select,§ .ink-f[data-need=true] textarea,§ .ink-f[data-need=true] .ink-check{background:var(--amber-soft);border-color:var(--amber-line)}
§ .ink-f[data-guide]::before{content:attr(data-guide);position:absolute;right:calc(100% + 30px);top:27px;z-index:1;padding:3px 16px 3px 9px;background:var(--amber);color:var(--ink);font-size:12.5px;font-weight:700;line-height:18px;white-space:nowrap;clip-path:polygon(0 0,calc(100% - 9px) 0,100% 50%,calc(100% - 9px) 100%,0 100%);pointer-events:none}
§ .ink-loose>.ink-f[data-guide]::before{right:calc(100% + 12px)}
§ .ink-f[data-type=checkbox][data-guide]::before{top:9px}
§ .ink-select{position:relative;display:inline-flex;align-items:center;max-width:100%}
§ .ink-select select{appearance:none;width:auto;min-width:190px;padding-right:32px}
§ .ink-select>.ink-icon{position:absolute;right:10px;color:var(--soft-text);pointer-events:none}
§ .ink-money{position:relative;display:inline-flex;align-items:center;max-width:100%}
§ .ink-money>span{position:absolute;left:10px;color:var(--muted);font-size:15px;font-weight:400}
§ .ink-money input,§ .ink-f .ink-money input{padding-left:24px}
§ .ink-unsaved{font-size:12.5px;color:#8a5a00}
§ .ink-f-error{display:flex;gap:6px;align-items:flex-start;margin:0;max-width:460px;font-size:13px;line-height:1.4;color:var(--bad)}
§ .ink-f-error .ink-icon{margin-top:1px}
§ .ink-f[data-invalid=true] input:not([type=checkbox]),§ .ink-f[data-invalid=true] select,§ .ink-f[data-invalid=true] textarea,§ .ink-f[data-invalid=true] .ink-check{border-color:var(--bad);background:#fff;box-shadow:0 0 0 1px var(--bad)}
§ .ink-unsaved:has(>.ink-sr:only-child){height:0;margin-top:-4px}
§ .ink-f[data-dirty=true] .ink-f-label::after,§ .ink-f[data-dirty=true] .ink-check>span::after{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#e29a00;margin-left:7px;vertical-align:1px}
§ .ink-f label.ink-check{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;line-height:1.4;padding:8px 12px;border:1px solid #b9b3aa;border-radius:4px}
§ .ink-check input{width:18px;height:18px;margin:1px 0 0;accent-color:var(--ink);flex:none}
§ .ink-f-read{justify-items:stretch;width:min(100%,360px)}
§ .ink-f-read .ink-value{font-size:15px;line-height:1.4;padding:2px 0 5px;border-bottom:1px solid #9a958d;min-height:29px}
§ .ink-value[data-value=none]{color:var(--muted)}
§ .ink-value[data-hidden],§ .ink-sig-mark[data-hidden]{display:flex;gap:6px;align-items:center;font-family:var(--sans);font-size:13.5px;color:var(--muted);border-bottom-style:dashed}
§ .ink-loose{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 28px;margin-top:30px}
§ .ink-sigs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:30px 44px;margin-top:44px}
§ .ink-sig{font-family:var(--sans);display:grid;gap:10px;align-content:start;min-width:0;justify-self:stretch}
§ .ink-sig-field{display:grid;gap:3px}
§ .ink-sig-field small{font-size:12px}
§ .ink-sig-mark{display:flex;align-items:flex-end;min-height:30px;padding-bottom:4px;border-bottom:1.5px solid #1c1c1c;font-size:14.5px}
§ .ink-sig-field[data-type=signature] .ink-sig-mark{min-height:50px}
§ .ink-sig-mark[data-value=none]{color:var(--muted);font-size:13.5px;border-bottom-color:#9a958d}
§ .ink-script{font-family:var(--script);font-size:31px;line-height:1.05;color:#1a2a6c;font-style:italic;white-space:nowrap}
§ button.ink-sig-here{width:100%;justify-content:flex-start;padding:0 0 4px;border:0;border-bottom:1.5px solid #9a958d;border-radius:0;background:transparent;font-weight:400;cursor:pointer}
§ button.ink-sig-here:hover{background:var(--amber-soft);border-bottom-color:var(--amber-line)}
§ button.ink-sig-here:hover .ink-here{background:#ffbb14}
§ .ink-here{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:4px 4px 0 0;background:var(--amber);color:var(--ink);font-size:13px;font-weight:700}
§ .ink-sig-who{margin:0;font-size:13px;color:var(--muted)}
§ .ink-sig-who strong{color:#1c1c1c;font-weight:600}
§ .ink-doc-foot{padding:0 2px}
§ .ink-doc-foot>span{font-size:13px;color:var(--soft-text)}

§ .ink-card{display:grid;gap:10px;padding:20px 24px;background:#fff;border:1px solid var(--line);border-radius:8px}
§ .ink-sec-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}
§ .ink-sec-head .ink-link{font-size:14px}
§ .ink-person{display:flex;gap:12px;align-items:flex-start;padding:6px 0}
§ .ink-person>div{display:grid;gap:2px;min-width:0;font-size:14px;color:var(--soft-text)}
§ .ink-person strong{color:var(--text);font-size:14.5px;font-weight:600}
§ .ink-person details{margin-top:4px}
§ .ink-timeline{list-style:none;margin:4px 0 0;padding:0}
§ .ink-timeline li{position:relative;display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:12px;padding-bottom:16px;font-size:14.5px}
§ .ink-timeline li::before{content:"";position:absolute;left:4px;top:16px;bottom:-4px;width:1px;background:var(--line)}
§ .ink-timeline li:last-child{padding-bottom:0}
§ .ink-timeline li:last-child::before{display:none}
§ .ink-tl-dot{width:9px;height:9px;border-radius:50%;background:#a7a199;margin-top:7px}
§ .ink-timeline time{font-size:13px;color:var(--muted);white-space:nowrap;padding-top:1px}
§ .ink-quote{color:var(--soft-text);font-size:14px;margin-top:2px}

§ .ink-sheet-wrap{position:fixed;inset:0;z-index:30;display:grid;place-items:center;padding:20px;background:#1d1a148c}
§ .ink-sheet{width:min(480px,100%);max-height:calc(100vh - 40px);overflow:auto;display:grid;gap:14px;padding:26px 28px 22px;background:#fff;border-radius:12px;box-shadow:0 24px 64px #1d1a1459}
§ .ink-sheet h3{font-size:20px;line-height:1.3;font-weight:600}
§ .ink-sheet-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:4px}
§ .ink-sign-preview{display:grid;gap:6px;padding:18px 20px 12px;border:1px solid var(--line);border-radius:8px;background:#fbfaf8}
§ .ink-sign-preview .ink-script{border-bottom:1px solid #9a958d;padding-bottom:6px}
§ .ink-field{display:grid;gap:5px;align-content:start;font-size:13px;font-weight:600;color:#3d3a35;min-width:0}
§ .ink-field small{font-weight:400}
§ .ink-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}

§ .detail article.ink-page{display:grid;gap:0;align-content:start;justify-items:stretch}
§ .ink-lede{max-width:640px;margin-top:10px;color:var(--soft-text);font-size:15px}
§ .ink-settings{display:grid;margin-top:24px}
§ .ink-setting{display:grid;grid-template-columns:250px minmax(0,440px);align-items:start;min-height:50px;padding:13px 0;font-size:15px;line-height:24px}
§ .ink-setting-name{color:var(--text)}
§ .ink-setting-value{display:grid;gap:2px;justify-items:start;min-width:0}
§ .ink-setting-value small{font-size:13px;line-height:18px}
§ .ink-setting-value strong{font-weight:500}
§ .ink-setting time{color:inherit}
§ .ink-setting .ink-script{font-size:27px;line-height:24px;padding-top:2px}
§ .ink-settings-group{margin-top:20px;padding:24px 0 6px;border-top:1px solid var(--line);font-size:15px;font-weight:400;color:#8a857d}
§ .ink-settings textarea,§ .ink-settings .ink-money,§ .ink-settings .ink-when{width:100%}
§ .ink-settings .ink-money input{width:100%}
§ .ink-said{line-height:1.55;white-space:pre-wrap;color:var(--text)}
§ .ink-confirm{display:grid;gap:12px;margin-top:20px;padding:14px 16px;border:1px solid #fecdca;border-radius:8px;background:#fffbfa}
§ .ink-confirm-actions{display:flex;justify-content:flex-end;gap:8px}
§ .ink-page>.ink-alert,§ .ink-page>.ink-note{margin-top:16px}
§ .ink-section{display:grid;gap:12px;margin-top:20px;padding-top:24px;border-top:1px solid var(--line)}
§ .ink-section>h3{font-size:15px;font-weight:400;color:#8a857d}
§ .ink-segs{display:inline-flex;justify-self:start;border:1px solid var(--line-strong);border-radius:8px;overflow:hidden}
§ .ink-seg{position:relative;display:block;cursor:pointer}
§ .ink-seg input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
§ .ink-seg span{display:block;padding:5px 14px;font-size:14px;font-weight:500;color:var(--soft-text)}
§ .ink-seg+.ink-seg span{border-left:1px solid var(--line-strong)}
§ .ink-seg:has(input:checked) span{background:var(--ink);color:#fff}
§ .ink-seg:has(input:focus-visible) span{outline:2px solid var(--blue);outline-offset:-2px}
§ .ink-ticks{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:0 16px;width:100%;margin-top:6px}
§ .ink-scope:not(:has(input[value=only]:checked)) .ink-ticks{display:none}
§ .ink-tick{position:relative;display:block;cursor:pointer}
§ .ink-tick input{position:absolute;inset:0;z-index:1;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
§ .ink-tick span{position:relative;display:flex;align-items:center;gap:9px;padding:4px 0;font-size:15px;color:var(--text)}
§ .ink-tick span::before{content:"";width:16px;height:16px;border:1.5px solid #9a958d;border-radius:4px;background:#fff;flex:none}
§ .ink-tick:has(input:checked) span::before{border-color:var(--ink);background:var(--ink)}
§ .ink-tick:has(input:checked) span::after{content:"";position:absolute;left:6px;top:50%;width:4px;height:8px;border:solid #fff;border-width:0 2px 2px 0;transform:translateY(-62%) rotate(45deg)}
§ .ink-tick:has(input:focus-visible) span::before{outline:2px solid var(--blue);outline-offset:2px}
§ .ink-when{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:8px}
§ .ink-when>.ink-date,§ .ink-when>.ink-select,§ .ink-when .ink-select select{width:100%;min-width:0}
§ .ink-form-foot{display:flex;align-items:center;gap:10px;margin-top:24px;padding-top:20px;border-top:1px solid var(--line)}
§ .ink-form-foot .ink-note{flex:1}
§ .ink-tabs+.ink-rules{margin-top:8px}
§ .ink-account .ink-setting{grid-template-columns:250px minmax(0,1fr);align-items:center;min-height:50px;padding:7px 0}
§ .ink-aside{display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px}
§ .ink-aside small{font-size:13.5px;color:var(--muted)}
§ .ink-account .ink-setting-name{line-height:36px;align-self:start}
§ .ink-fixed{display:flex;align-items:center;gap:8px;width:350px;max-width:100%;min-height:36px;padding:0 12px;border:1px solid var(--line);border-radius:4px;background:#f7f6f3;color:var(--soft-text);font-size:15px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
§ .ink-fixed-short{width:110px}
§ .ink-fixed-select{justify-content:space-between}
§ .ink-fixed-select .ink-icon{color:#a7a199}
§ .ink-fixed-sig{height:44px}
§ .ink-fixed .ink-script{font-size:26px;line-height:1;padding-top:4px}
§ .ink-fixed-check{display:flex;align-items:center;gap:10px;min-height:36px;color:var(--soft-text);font-size:15px}
§ .ink-fixed-check input{width:17px;height:17px;margin:0;accent-color:#8a857d}
§ .ink-rule{display:grid;gap:4px;max-width:720px;padding:16px 0;border-bottom:1px solid var(--line)}
§ .ink-rule p{color:var(--soft-text)}

§ .ink-about-note{padding:0 0 8px;font-size:14px;color:var(--soft-text)}
§ .ink-notices{display:grid}
§ .ink-notice-head,§ .record.ink-notice{display:grid;grid-template-columns:34px minmax(0,1fr) 150px 140px;gap:14px;align-items:center}
§ .ink-notice-head{padding:6px 12px 7px 0;border-bottom:1px solid var(--line);font-size:14.5px;font-weight:500}
§ .ink-notice-head>span:first-child{grid-column:1/3;padding-left:16px}
§ .ink-notice-head>span:last-child{text-align:right}
§ .record.ink-notice{width:100%;min-height:64px;padding:10px 12px 10px 16px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:#fff;text-align:left;font-weight:400;box-shadow:none}
§ .record.ink-notice:hover{background:var(--hover)}
§ .ink-notice-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--chip);color:var(--soft-text)}
§ .ink-notice[data-kind="envelope.completed"] .ink-notice-icon{background:#dcf2e5;color:var(--ok)}
§ .ink-notice-main{display:grid;gap:1px;min-width:0}
§ .ink-notice-title{font-size:15px;color:var(--text);line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
§ .ink-notice-body{font-size:13.5px;color:var(--muted);line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
§ .ink-notice-kind{font-size:14px;color:var(--soft-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
§ .ink-notice time{font-size:14px;color:var(--soft-text);white-space:nowrap;text-align:right}

@media(max-width:1100px){
§ .app-shell{grid-template-columns:200px minmax(0,1fr)}
§ .app-shell>.sidebar{padding:24px 16px}
§ .ink-table .ink-c-who{display:none}
§ .ink-table th.ink-c-state{width:180px}
§ .ink-notice-head,§ .record.ink-notice{grid-template-columns:34px minmax(0,1fr) 130px}
§ .ink-notice-head>span:nth-child(2),§ .ink-notice-kind{display:none}
§ .ink-paper{padding:44px 40px 48px}
§ .ink-f[data-guide]::before{display:none}
}
@media(max-width:760px){
§ .app-shell{display:block}
§ .ink-bar{height:52px;padding:0 10px 0 16px;gap:6px}
§ .brand h1{font-size:19px}
§ .ink-asof{display:none}
§ button.ink-refresh{width:36px;padding:0;background:transparent}
§ .ink-refresh-word{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
§ .app-shell>.sidebar,§[data-ink-section=account] .app-shell>.sidebar{position:fixed;left:0;right:0;bottom:0;top:auto;z-index:12;height:58px;padding:0;display:block;background:#fff;border-top:1px solid var(--line)}
§ .ink-side-top,§ .ink-side-foot{display:none}
§ .sidebar nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));height:58px;gap:0;overflow:visible}
§ .sidebar nav button{position:relative;flex-direction:column;justify-content:center;gap:3px;height:58px;padding:6px 2px 8px;border-radius:0;font-size:11px;color:var(--muted);white-space:nowrap}
§ .sidebar nav button:hover{background:#fff}
§ .sidebar nav button[aria-current=page]{background:#fff;color:var(--text);font-weight:600}
§ .nav-symbol{display:grid}
§ .sidebar nav button small{position:absolute;top:5px;left:calc(50% + 6px);min-width:17px;padding:0 5px;font-size:11px;line-height:17px}
§ .sidebar nav button .ink-face{width:22px;height:22px;font-size:9.5px}
§ .app-main{padding-bottom:58px;min-height:0}
§[data-ink-section=envelopes][data-ink-open=true] .app-main{padding-bottom:0}
§ .ink-list,§ .detail article.ink-page{padding:20px 16px 32px}
§ .ink-head h2,§ .ink-head-text h2{font-size:28px}
§ .ink-head{flex-wrap:wrap}
§ .ink-tabs{flex-wrap:wrap;gap:0}
§ .ink-tabs>.toolbar{flex:1 0 100%;order:2;margin:0}
§ .ink-filters{padding:14px 0 6px}
§ .ink-table thead{display:none}
§ .ink-table,§ .ink-table tbody{display:block}
§ .ink-table tbody tr{display:grid;grid-template-columns:minmax(0,1fr) auto auto;column-gap:10px;row-gap:4px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
§ .ink-table td{display:block;height:auto;padding:0;font-size:14px}
§ .ink-table td.ink-c-name{grid-column:1/3;grid-row:1}
§ .ink-table td.ink-c-state{grid-column:1;grid-row:2}
§ .ink-table td.ink-c-who{display:none}
§ .ink-table td.ink-c-when{grid-column:2;grid-row:2;text-align:right;color:var(--muted)}
§ .ink-table td.ink-c-act{grid-column:3;grid-row:1/3}
§ .ink-table tbody tr[aria-current=true]{background:#fbf6e6;box-shadow:-8px 0 #fbf6e6,8px 0 #fbf6e6}
§ .ink-table tbody tr[aria-current=true] td{background:none}
§ .ink-table .ink-row-state{font-size:14px}
§ button.ink-act{width:40px;height:40px;padding:0}
§ .ink-row-menu{display:none}
§ .ink-row-title{-webkit-line-clamp:2}
§ button.ink-act span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
§ .ink-docbar{top:52px;padding:8px 12px 8px 6px;gap:8px;min-height:56px}
§ button.ink-back>span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
§ .ink-docbar-title{flex:1 1 0;padding-left:4px;border-left:0}
§ .ink-docbar:has(.ink-actions) .ink-docbar-title{flex:0 0 auto;position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
§ .ink-doc-bar{flex-wrap:wrap;gap:8px}
§ .ink-actions-note{flex:1 0 auto}
§ .ink-menu-word,§ .ink-menu summary>.ink-icon{display:none}
§ .ink-menu-dots{display:inline-flex}
§ .ink-menu summary{width:36px;padding:0;justify-content:center}
§ .ink-copy .ink-wide{display:none}
§ .ink-docbar .primary{min-width:0}
§ .ink-desk{padding:12px 8px 24px;min-height:0}
§ .ink-about{padding:14px 14px}
§ .ink-steps{display:grid;gap:10px}
§ .ink-steps li+li::before{display:none}
§ .ink-step-text{display:flex;flex-wrap:wrap;gap:0 8px;align-items:baseline}
§ .ink-paper{padding:26px 18px 34px;font-size:16px}
§ .ink-paper-title{font-size:21px}
§ .ink-clause{grid-template-columns:24px minmax(0,1fr)}
§ .ink-loose,§ .ink-sigs,§ .ink-two{grid-template-columns:minmax(0,1fr)}
§ .ink-card{padding:18px 16px}
§ .ink-timeline li{grid-template-columns:10px minmax(0,1fr);row-gap:0;padding-bottom:12px}
§ .ink-timeline time{grid-column:2}
§ .ink-flash{left:12px;right:12px;bottom:76px;max-width:none}
§ .ink-sheet-wrap{place-items:end center;padding:0}
§ .ink-sheet{width:100%;max-height:92vh;border-radius:16px 16px 0 0;padding:22px 18px 20px}
§ .ink-sheet-actions>button{flex:1}
§ .ink-setting{grid-template-columns:minmax(0,1fr);gap:2px;padding:12px 0}
§ .ink-account .ink-setting{grid-template-columns:minmax(0,1fr)}
§ .ink-account .ink-setting-name{line-height:24px}
§ .ink-fixed{width:100%}
§ .ink-fixed-short{width:110px}
§ .ink-setting-name{color:var(--muted);font-size:14px}
§ .ink-form-foot{flex-wrap:wrap}
§ .ink-form-foot .ink-note{flex-basis:100%}
§ .ink-form-foot button{flex:1}
§ .ink-ticks{grid-template-columns:minmax(0,1fr)}
§ .ink-notice-head{display:none}
§ .record.ink-notice{grid-template-columns:34px minmax(0,1fr);gap:4px 12px;padding:12px 0}
§ .ink-notice time{grid-column:2;text-align:left;font-size:13px;color:var(--muted)}
§ .ink-notice-body{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
§ .ink-banner{flex-wrap:wrap;padding:14px 16px}
§ .ink-banner-actions{flex-basis:100%}
§ .ink-banner-actions button{flex:1}
§ .ink-flash,§ .ink-top>.ink-alert,§ #status[data-error=true]{padding-left:16px;padding-right:16px}
}
`.replaceAll('§', 'body[data-app=inkwell]');
// Rules for the page's own classes go into a constructed sheet, which the Host's content security policy allows.
try { const sheet = new CSSStyleSheet(); sheet.replaceSync(STYLES); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
catch (e) { /* the shared styles still apply */ }
// The page declares an icon, so the browser does not ask the Host for /favicon.ico, which it does not serve.
// The Host's content policy takes images only from the page itself or from blob: URLs (a data: URL is refused
// and logged), so the icon is an empty blob.
document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: URL.createObjectURL(new Blob([], { type: 'image/png' })) }));

const NAV = [{ id: 'envelopes', label: 'Envelopes', icon: 'inbox' }, { id: 'permissions', label: 'Permissions', icon: 'shield' }, { id: 'notifications', label: 'Notifications', icon: 'bell' }, { id: 'account', label: 'Account', icon: null }];
const LISTS = { envelopes: envelopesList, permissions: permissionsList, notifications: notificationsList, account: () => el('div') };
const VIEWS = { envelopes: envelopeView, permissions: permissionView, notifications: () => el('div'), account: accountView };
let page = null, bar = null, side = null, clock = null, avatar = null, sideTop = null;
const topLine = el('div', { class: 'ink-top' });

// An account page, from the bar at the top or the foot of the menu. The page already open reads Inkwell again, as its
// entry in the menu does.
function visit(sub) {
  if (!page || S.busy) return;
  if (page.section === 'account') { choose(page, () => { restart('account'); S.sel.account = sub; }); return; }
  S.sel.account = sub; window.scrollTo(0, 0);
  page.navigate('account').catch(page.error);
}
// The envelope due soonest of those that wait for the account holder's signature.
const nextToSign = () => S.all.filter(e => e.status === 'in_progress' && e.owner_status === 'pending').sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at))[0] || null;
function signNext(ui, next) {
  if (!next || S.busy) return;
  choose(ui, () => { S.jump = next.envelope_id; Object.assign(S.filter, { status: 'in_progress', sender: '', type: '', due: '' }); S.filters = false; });
  window.scrollTo(0, 0);
}

// The shared shell draws a sidebar with the brand, a toolbar with the search box and Refresh, and a list beside a
// detail pane. This page lays them out as a signing app does: a white bar across the top with the brand on the left and
// the time of the last read, Refresh, help and the account on the right; the menu in a column on the left under the
// main action; and each list, and each thing a list opens, as a page of its own beside it. The search box goes to the
// tab row of the list on screen. An open envelope takes the whole width, as a document does.
function header(ui) {
  if (!bar) {
    // The first drawing moves the shell's pieces; later drawings find them where they were put (the search box leaves
    // the page with the list it sits in).
    const shell = document.querySelector('.app-shell'), tools = document.querySelector('.toolbar'), work = document.querySelector('.workspace');
    side = document.querySelector('.sidebar');
    if (!shell || !side || !tools || !work) return;
    const brand = side.querySelector('.brand');
    brand.querySelector('.brand-mark').replaceChildren(icon('nib', 19));
    brand.setAttribute('role', 'link'); brand.setAttribute('tabindex', '0'); brand.setAttribute('aria-label', 'Inkwell, envelopes');
    const home = () => { if (page && !S.busy) { S.open.envelopes = false; page.navigate('envelopes').catch(page.error); window.scrollTo(0, 0); } };
    brand.addEventListener('click', home);
    brand.addEventListener('keydown', event => { if (event.key === 'Enter') home(); });
    refresher = tools.querySelector('button');
    refresher.remove();
    refresher.className = 'ink-refresh';
    refresher.replaceChildren(icon('refresh', 16), el('span', { class: 'ink-refresh-word' }, 'Refresh'));
    refresher.setAttribute('title', 'Read Inkwell again');
    clock = el('span', { class: 'ink-asof', 'data-clock': '' });
    avatar = el('button', { type: 'button', class: 'ink-avatar', 'data-action': 'profile', 'aria-label': 'Account', title: 'Account', onclick: () => visit('profile') });
    bar = el('header', { class: 'ink-bar' }, brand, el('div', { class: 'ink-bar-end' }, clock, refresher,
      el('button', { type: 'button', class: 'ink-round', 'data-action': 'help', 'aria-label': 'How signing works', title: 'How signing works', onclick: () => visit('rules') }, icon('help', 21)), avatar));
    shell.prepend(bar);
    searchBox = tools; searchInput = tools.querySelector('input[type=search]');
    tools.prepend(icon('search', 18));
    sideTop = el('div', { class: 'ink-side-top' });
    side.querySelector('nav').before(sideTop);
    side.append(el('div', { class: 'ink-side-foot' }, el('button', { type: 'button', 'data-action': 'side-rules', onclick: () => visit('rules') }, 'How signing works')));
    work.before(topLine);
  }
  const turn = S.all.filter(e => e.status === 'in_progress' && e.owner_status === 'pending').length;
  [...side.querySelectorAll('nav button')].forEach((node, i) => {
    const section = NAV[i];
    if (!section) return;
    node.dataset.nav = section.id;
    node.querySelector('.nav-symbol').replaceChildren(section.icon ? icon(section.icon, 21) : face(S.account ? S.account.name : '', 'small'));
    node.querySelector('small').textContent = section.id === 'envelopes' && turn ? String(turn) : '';
  });
  clock.textContent = S.now ? 'Updated ' + clockOf(S.now) : '';
  clock.dataset.clock = S.now || '';
  if (S.now) clock.title = 'Time in Inkwell: ' + when(S.now);
  avatar.textContent = S.account ? initials(S.account.name) : '';
  const next = nextToSign();
  sideTop.replaceChildren(el('button', { type: 'button', class: 'primary ink-side-main', 'data-action': 'sign-next', title: next ? 'Open the envelope due soonest that waits for your signature' : 'Nothing waits for your signature', ...(next ? {} : { disabled: '' }), onclick: () => signNext(ui, nextToSign()) },
    icon('pen', 17), el('span', {}, ui.has(T.sign) ? 'Sign next' : 'Read next')));
  const open = (ui.section === 'envelopes' && S.open.envelopes) || (ui.section === 'permissions' && (S.open.permissions || Boolean(S.panel && S.panel.key === 'new-permission')));
  Object.assign(document.body.dataset, { inkSection: ui.section, inkOpen: String(open), inkPending: String(Boolean(S.pending)) });
  syncRoute(ui);
}

// What the last action said, and anything that waits on Inkwell, sits above the page whatever is open below.
function top(ui) {
  topLine.replaceChildren(...[
    S.pending ? pendingBanner(ui) : alertFor('pending', 'page'),
    S.stale && !S.pending ? el('p', { class: 'ink-alert', role: 'alert', 'data-code': 'refresh_needed' }, icon('alert', 17), el('span', {}, 'The page could not read Inkwell after the last change. Press Refresh to see where things stand.')) : null,
    S.flash && S.flashSection === ui.section ? el('p', { role: 'status', class: 'ink-flash', 'data-flash': 'true' }, icon('check', 17), el('span', {}, S.flash)) : null
  ].filter(Boolean));
}

// The page of the current section. An error is shown beside what it is about; one whose place is not on screen goes to the top.
function pane(ui) {
  top(ui);
  const whole = el('div', {}, VIEWS[ui.section](ui));
  if (S.error && S.errorSection === ui.section && !whole.querySelector('[role=alert][data-scope]') && !topLine.querySelector('[role=alert][data-scope]') && !document.querySelector('#records [role=alert][data-scope]')) {
    topLine.append(el('p', { role: 'alert', class: 'ink-alert', 'data-code': S.error.code, 'data-scope': S.error.scope }, icon('alert', 17), el('span', {}, S.error.message)));
  }
  drawn(topLine);
  // A sheet that has just opened takes the keyboard.
  if (S.fresh) { S.fresh = false; setTimeout(() => document.querySelector('.ink-sheet textarea, .ink-sheet input, .ink-sheet [data-action=ask-no]')?.focus(), 0); }
  return drawn(whole);
}

// ---- addresses -----------------------------------------------------------

// A section as it first opens: what its tab in the menu leads back to.
function restart(section) {
  const f = S.filter;
  S.panel = null;
  if (section === 'envelopes') { Object.assign(f, { status: 'in_progress', sender: '', type: '', due: '' }); S.sel.envelopes = null; S.docVersion = null; S.filters = false; }
  if (section === 'permissions') { f.permission = ''; S.sel.permissions = null; }
  if (section === 'notifications') Object.assign(f, { kind: '', since: '', about: '' });
  if (section === 'account') S.sel.account = 'profile';
  window.scrollTo(0, 0);
}

// Every page has an address of its own after "#":
//   #/envelopes[/<envelope>][?status=…&sender=…&type=…&due=…&version=…]
//   #/permissions[/<permission>|/new][?status=…]
//   #/notifications[?kind=…&since=…&about=…]
//   #/account[/rules]
// A reload, the browser's Back and Forward, and an address typed or followed from elsewhere all open that page in
// that state. The address is written from what the page shows, after each drawing; another page is a new entry in the
// history. The access link the Host prints ("#access=…") is taken away by the shell before the first drawing.
const ROUTE_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
const ROUTE_DAY = /^\d{4}-\d{2}-\d{2}$/;
const known = (map, value) => (value && Object.hasOwn(map, value) ? value : '');
let lastRoute = null, applying = false, appliedHash = null, followed = 0;

function routeOf(section) {
  const q = new URLSearchParams(), f = S.filter;
  const tail = () => (String(q) ? '?' + q : '');
  if (section === 'envelopes') {
    if (f.status !== 'in_progress') q.set('status', f.status || 'all');
    for (const name of ['sender', 'type', 'due']) if (f[name]) q.set(name, f[name]);
    const id = S.open.envelopes && S.sel.envelopes;
    if (id && S.docVersion) q.set('version', String(S.docVersion));
    return '#/envelopes' + (id ? '/' + encodeURIComponent(id) : '') + tail();
  }
  if (section === 'permissions') {
    if (f.permission) q.set('status', f.permission);
    if (S.panel && S.panel.key === 'new-permission') return '#/permissions/new' + tail();
    const id = S.open.permissions && S.sel.permissions;
    return '#/permissions' + (id ? '/' + encodeURIComponent(id) : '') + tail();
  }
  if (section === 'notifications') {
    for (const name of ['kind', 'since', 'about']) if (f[name]) q.set(name, f[name]);
    return '#/notifications' + tail();
  }
  return S.sel.account === 'rules' ? '#/account/rules' : '#/account';
}

// Sets what the page shows from an address, and says which section that is. Nothing is read here.
function applyRoute(hash) {
  const [path, search = ''] = String(hash || '').replace(/^#\/?/, '').split('?');
  let parts;
  try { parts = path.split('/').filter(Boolean).map(decodeURIComponent); } catch { parts = []; }
  // An address the page does not know opens the open envelopes; nothing else in it is taken.
  const knownHead = NAV.some(n => n.id === parts[0]), head = knownHead ? parts[0] : 'envelopes';
  const q = new URLSearchParams(knownHead ? search : ''), f = S.filter, id = knownHead && parts[1] && ROUTE_ID.test(parts[1]) ? parts[1] : null;
  const day = name => (ROUTE_DAY.test(q.get(name) || '') ? q.get(name) : '');
  S.panel = null; S.jump = null; S.goto = null;
  if (head === 'envelopes') {
    const status = q.get('status');
    f.status = status === 'all' ? '' : known(STATUS, status) || 'in_progress';
    f.sender = ROUTE_ID.test(q.get('sender') || '') ? q.get('sender') : '';
    f.type = known(DOC_TYPE, q.get('type'));
    f.due = day('due');
    S.filters = Boolean(f.sender || f.type || f.due);
    const version = Number(q.get('version'));
    S.sel.envelopes = id; S.open.envelopes = Boolean(id);
    S.docVersion = id && Number.isInteger(version) && version > 0 ? version : null;
  } else if (head === 'permissions') {
    f.permission = known(PERMISSION, q.get('status'));
    if (parts[1] === 'new') { S.panel = { key: 'new-permission', section: 'permissions' }; S.open.permissions = true; }
    else { S.sel.permissions = id; S.open.permissions = Boolean(id); }
  } else if (head === 'notifications') {
    f.kind = known(KIND, q.get('kind'));
    f.since = day('since');
    f.about = ROUTE_ID.test(q.get('about') || '') ? q.get('about') : '';
  } else {
    S.sel.account = parts[1] === 'rules' ? 'rules' : 'profile';
  }
  return head;
}

// After each drawing: the address says what is shown. Another page is a new entry in the history.
function syncRoute(ui) {
  if (!S.account) return;
  // An address that came from outside (Back, Forward, typed) and has not been shown yet wins over what is drawn now.
  if (applying ? location.hash !== appliedHash : lastRoute !== null && location.hash !== lastRoute) return;
  const want = routeOf(ui.section), depth = history.state?.ink || 0;
  if (location.hash !== want) {
    if (applying || lastRoute === null) {
      history.replaceState({ ...(history.state || {}), ink: depth }, '', want);
      if (applying) appliedHash = want;   // the next drawing of this same change may correct the address again
    }
    else {
      // A new page opens at its top; the page it leaves keeps where it was scrolled to, for Back.
      history.replaceState({ ...(history.state || {}), ink: depth, y: scrollY }, '', location.hash || '#/envelopes');
      history.pushState({ ink: depth + 1, y: 0 }, '', want);
    }
  } else if (history.state?.ink === undefined) history.replaceState({ ink: 0 }, '', want);
  lastRoute = want;
  document.body.dataset.inkRoute = want;
  document.title = pageTitle(ui.section);
}

// The browser tab names the page, the way the product's own tabs do ("Envelopes – Inkwell").
function pageTitle(section) {
  const nav = NAV.find(n => n.id === section);
  return nav ? nav.label + ' – Inkwell' : 'Inkwell';
}

// The address changed under the page (Back, Forward, a typed or followed address): show what it names.
async function followAddress() {
  if (!page || location.hash === lastRoute) return;
  if (S.busy || applying) { setTimeout(followAddress, 150); return; }
  applying = true; appliedHash = location.hash;
  document.body.dataset.inkRouting = 'true';
  try {
    const section = applyRoute(location.hash);
    S.intent++; S.error = null; S.flash = null;
    await page.navigate(section);
    await page.refresh();
  } catch (e) { page.error(e); }
  finally {
    applying = false; delete document.body.dataset.inkRouting;
    document.body.dataset.inkFollowed = String(++followed);   // how many outside addresses the page has shown
    scrollTo(0, typeof history.state?.y === 'number' ? history.state.y : 0);
    if (location.hash !== lastRoute) setTimeout(followAddress, 0);   // another address came while this one was shown
  }
}
history.scrollRestoration = 'manual';   // the page puts back where it was scrolled to itself
window.addEventListener('popstate', () => { followAddress(); });
window.addEventListener('hashchange', () => { followAddress(); });

// The page opens on the address it was opened with.
const startSection = applyRoute(location.hash);
try { sessionStorage.setItem('inkwell-section', startSection); } catch (e) { /* the shell then opens Envelopes */ }
mount({
  id: 'inkwell', title: 'Inkwell', symbol: '', searchLabel: 'Search', initialSection: 'envelopes',
  list: T.account, collection: 'none', get: T.account, item: 'account', heading: () => 'Inkwell', actions: [], load,
  sections: () => NAV.map(section => ({ id: section.id, label: section.label, symbol: '', count: false })),
  renderList: (shown, ui) => {
    page = ui;
    header(ui);
    if (refresher) refresher.disabled = false;
    return S.account ? drawn(el('div', {}, LISTS[ui.section](ui))) : el('div');
  },
  emptyView: ui => (S.account ? pane(ui) : nothing('Loading…'))
});
document.title = 'Inkwell';   // until the account is read; the shell's own title carries the platform's name

// The shell writes "All changes saved" after every read. While a request has no answer that is not known, so the line says so.
const statusLine = document.getElementById('status');
if (statusLine) {
  new MutationObserver(() => {
    if (!S.pending || statusLine.textContent !== 'All changes saved') return;
    statusLine.textContent = 'One change has no answer from Inkwell yet';
    statusLine.dataset.error = 'true';
  }).observe(statusLine, { childList: true, characterData: true, subtree: true });
}

// The box at the top narrows the rows on screen; Inkwell's lists take no text. The shell would read Inkwell again
// on every key, so the page takes the keys itself and redraws once the typing pauses.
let typing = null;
document.addEventListener('input', event => {
  if (!page || !event.target.matches?.('.toolbar input[type=search]')) return;
  event.stopPropagation();
  clearTimeout(typing);
  // The list is drawn again with the search box in it, so the box gets the keyboard back where it was.
  typing = setTimeout(() => {
    if (S.busy) return;
    const at = searchInput.selectionStart;
    redraw(page).then(() => { if (document.activeElement !== searchInput && searchInput.isConnected) { searchInput.focus({ preventScroll: true }); try { searchInput.setSelectionRange(at, at); } catch (e) { /* not a text box */ } } });
  }, 150);
}, true);

document.addEventListener('click', event => {
  // Choosing a section shows its list first on a narrow screen.
  const tab = event.target.closest?.('.sidebar nav button');
  if (tab && tab.dataset.nav in S.open) S.open[tab.dataset.nav] = false;
  // The section already open, chosen again, starts over: its filters cleared, nothing opened, read afresh.
  if (tab && page && tab.dataset.nav === page.section) choose(page, () => restart(tab.dataset.nav));
  // A menu or a calendar closes when something else is pressed.
  for (const menu of document.querySelectorAll('details.ink-menu[open]')) if (!menu.contains(event.target)) menu.removeAttribute('open');
  for (const cal of document.querySelectorAll('.ink-cal:not([hidden])')) if (!cal.parentElement.contains(event.target)) shutCalendar(cal);
}, true);
// Escape closes an open calendar, or answers an open question with "no".
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const cal = document.querySelector('.ink-cal:not([hidden])');
  if (cal) { shutCalendar(cal); return; }
  if (page && S.panel && document.querySelector('.ink-sheet')) closePanel(page);
});
