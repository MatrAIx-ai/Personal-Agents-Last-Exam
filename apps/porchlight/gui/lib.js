// Porchlight family portal: DOM and formatting helpers. Text is always inserted as text nodes (content policy text_only).

export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected') n[k] = !!v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}

// ---- Time, in the agency's zone ------------------------------------------------------------------
let ZONE = 'America/Chicago';
let YEAR = null; // the run's current year in the agency's zone; dates in other years show their year
// The Shift Requests pages need one of the two request accesses; a link to them is drawn only for such a member.
export const canOpenRequests = a => !!(a.allow_shift_requests || a.allow_editing_shifts);
export const setZone = z => { ZONE = z || ZONE; };
export const setToday = d => { YEAR = d ? String(d).slice(0, 4) : null; };
export const zone = () => ZONE;
const fmt = (opts) => new Intl.DateTimeFormat('en-US', {timeZone: ZONE, ...opts});
// A date, time or length never breaks across two lines: its spaces are no-break spaces (U+00A0).
const NB = '\u00a0', keep = s => String(s).replace(/ /g, NB);
const parts = (iso, opts) => Object.fromEntries(fmt(opts).formatToParts(new Date(iso)).map(p => [p.type, p.value]));

export const dayShort = iso => keep(fmt({weekday: 'short', month: 'short', day: 'numeric', ...(YEAR && localDate(iso).slice(0, 4) !== YEAR ? {year: 'numeric'} : {})}).format(new Date(iso))); // Tue, Jun 8 (Tue, Jun 8, 2025 in another year)
export const dayLong = iso => keep(fmt({weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(new Date(iso))); // Tuesday, June 8, 2027
export const clock = iso => keep(fmt({hour: 'numeric', minute: '2-digit'}).format(new Date(iso)));                               // 9:00 AM
// The zone's name for readers, from Intl: America/Chicago is "Central Time", America/Denver "Mountain Time".
export const zoneName = () => fmt({timeZoneName: 'longGeneric'}).formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value || ZONE;
export const zoneAbbr = iso => parts(iso || new Date().toISOString(), {hour: 'numeric', timeZoneName: 'short'}).timeZoneName;
// "9:00 AM - 12:00 PM", as the reference portal writes a service's time.
export function timeRange(start, end) {
  return clock(start) + NB + '-' + NB + (localDate(start) === localDate(end) ? clock(end) : dayShort(end) + NB + clock(end));
}
export const when = (start, end) => dayShort(start) + ' · ' + timeRange(start, end);            // Tue, Jun 8 · 9:00 AM - 11:00 AM
export const stamp = iso => iso ? dayShort(iso) + ' · ' + clock(iso) : '';                      // Tue, Jun 8 · 9:00 AM
export function localDate(iso) { const p = parts(iso, {year: 'numeric', month: '2-digit', day: '2-digit'}); return p.year + '-' + p.month + '-' + p.day; }
export function localHM(iso) { const p = parts(iso, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}); return p.hour + ':' + p.minute; }

// Calendar dates (YYYY-MM-DD) carry no zone; format them at noon UTC so no zone shifts the day.
const civil = d => new Date(d + 'T12:00:00Z');
const cfmt = opts => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...opts});
export const dateShort = d => keep(cfmt({weekday: 'short', month: 'short', day: 'numeric', ...(YEAR && String(d).slice(0, 4) !== YEAR ? {year: 'numeric'} : {})}).format(civil(d)));
export const dateLong = d => keep(cfmt({weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(civil(d)));
const otherYear = d => !!YEAR && String(d).slice(0, 4) !== YEAR;
export const dateMonthDay = d => keep(cfmt({month: 'short', day: 'numeric', ...(otherYear(d) ? {year: 'numeric'} : {})}).format(civil(d))); // Jan 13 (Jan 13, 2025 in another year)
// A month name for a pager or a tile: "December", or "December 2024" when the month is in another year.
export const monthName = (ym, style = 'long') => keep(cfmt({month: style, ...(otherYear(ym) ? {year: 'numeric'} : {})}).format(civil(String(ym).slice(0, 7) + '-01')));
export const weekdayName = d => cfmt({weekday: 'short'}).format(civil(d));
export const dayNumber = d => Number(d.slice(8, 10));
export const monthTitle = ym => keep(cfmt({month: 'long', year: 'numeric'}).format(civil(ym + '-01')));
export function addDays(d, n) { const t = civil(d); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
export function weekRange(from, to) {
  const a = civil(from), b = civil(to);
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return keep(cfmt({month: 'short', day: 'numeric', year: 'numeric'}).format(a)) + ' – ' + keep(cfmt({month: 'short', day: 'numeric', year: 'numeric'}).format(b));
  if (a.getUTCMonth() === b.getUTCMonth()) return cfmt({month: 'long'}).format(a) + NB + a.getUTCDate() + ' – ' + b.getUTCDate() + ',' + NB + b.getUTCFullYear();
  return keep(cfmt({month: 'short', day: 'numeric'}).format(a)) + ' – ' + keep(cfmt({month: 'short', day: 'numeric'}).format(b)) + ',' + NB + b.getUTCFullYear();
}
export function monthBounds(ym) {
  const [y, m] = ym.split('-').map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {from: ym + '-01', to: ym + '-' + String(last).padStart(2, '0')};
}
export function shiftMonth(ym, n) { const [y, m] = ym.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)); return t.toISOString().slice(0, 7); }

// The instant of a local date and wall time in the agency zone, written with its offset (2027-06-08T09:00:00-05:00).
function offsetMinutes(ms) {
  const name = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, timeZoneName: 'longOffset'}).formatToParts(new Date(ms)).find(p => p.type === 'timeZoneName').value;
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
}
export function instant(date, hm) {
  const [y, mo, d] = date.split('-').map(Number), [h, mi] = hm.split(':').map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let off = offsetMinutes(wall);
  off = offsetMinutes(wall - off * 60000);
  const sign = off < 0 ? '-' : '+', a = Math.abs(off);
  return date + 'T' + String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') + ':00' + sign + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
}
export const minutesBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000);
export function hmLabel(hm) { const [h, m] = hm.split(':').map(Number); return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); }
export function quarterHours(fromHM = '00:00', toHM = '23:45') {
  const out = [], [fh, fm] = fromHM.split(':').map(Number), [th, tm] = toHM.split(':').map(Number);
  for (let t = fh * 60 + fm; t <= th * 60 + tm; t += 15) out.push(String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'));
  return out;
}

// ---- Amounts -------------------------------------------------------------------------------------
export const money = cents => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents || 0) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export function hours(min) {
  min = Math.round(min || 0);
  const h = Math.floor(Math.abs(min) / 60), m = Math.abs(min) % 60, sign = min < 0 ? '−' : '';
  if (!h) return sign + m + NB + 'm';
  return sign + h + NB + 'h' + (m ? NB + m + NB + 'm' : '');
}
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
export const phone = p => String(p || '').replace(/^\+1-(\d{3})-(\d{3})-(\d{4})$/, '($1) $2-$3').replace(/^\+1-/, '');

// ---- People --------------------------------------------------------------------------------------
// A person with a photo (the signed-in member, once it is read: ownPhoto; a caregiver, a member of the office staff or the
// client: portraits) is shown by it. Everyone else has the same picture, a head and shoulders on a blue disc, as the reference portal shows one picture for everyone without a photo.
let own = {id: null, asset: null, url: null};
let faces = new Map(), facesOf = null;
export function avatar(person, size = '') {
  if (own.url && own.id && (person?.member ?? person?.id) === own.id) return el('img', {class: 'avatar' + (size ? ' avatar-' + size : ''), src: own.url, alt: '', 'data-testid': 'own-photo'});
  const face = person?.id && faces.get(person.id);
  return el('img', {class: 'avatar' + (size ? ' avatar-' + size : ''), src: face || '/img/icons/someone.png', alt: '', ...(face ? {'data-person': person.id} : {})});
}

// A card's title: a pale icon, the title, and what stands beside it, with a thin rule under them (style.css).
export const cardHead = (icon, title, ...beside) => el('div', {class: 'card-head'}, el('img', {class: 'head-icon', src: '/img/icons/' + icon + '.png', alt: '', width: 20, height: 20}), el('h2', {}, title), beside);

// The red number of messages not read yet, on the top bar's message button and on a conversation; none at zero.
export const unreadBadge = n => (n ? el('span', {class: 'bell-badge', 'data-testid': 'unread-count', 'aria-hidden': 'true'}, String(n)) : null);
export const unreadWords = n => (n ? ', ' + n + ' unread' : '');

// ---- A shift's line under its status, how it repeats, and a notification's age ----------------------
// "24 December 2026 at 10:30 PM", as ShiftCare writes when a shift came to its status.
export const statusStamp = iso => { const p = parts(iso, {day: 'numeric', month: 'long', year: 'numeric'}); return keep(p.day + ' ' + p.month + ' ' + p.year + ' at ' + clock(iso)); };
const dayMonthYear = d => { const p = Object.fromEntries(cfmt({day: 'numeric', month: 'short', year: 'numeric'}).formatToParts(civil(d)).map(x => [x.type, x.value])); return keep(p.day + ' ' + p.month + ' ' + p.year); };
// "Repeats every 1 weeks (Sat) until 31 Dec 2026", in the reference portal's words.
export const repeatsText = r => 'Repeats every ' + r.every_weeks + ' weeks (' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][r.weekday - 1] + ') until ' + dayMonthYear(r.until);
// Said after it once the family has cancelled the rest of the series.
export const repeatsCancelled = r => (r.cancelled_from ? ', cancelled from ' + dayMonthYear(r.cancelled_from) : '');
// "3 d", "5 h", "12 min": how long before the run's clock.
export function age(iso, now) {
  const min = Math.max(0, Math.floor((Date.parse(now) - Date.parse(iso)) / 60000));
  return keep(min < 60 ? min + ' min' : min < 1440 ? Math.floor(min / 60) + ' h' : Math.floor(min / 1440) + ' d');
}
// The "…" button of a notification or a Timeline entry, with its choices: [label, what it does (or a page's address), test ID].
export function moreMenu(label, choices, testid) {
  const list = el('div', {class: 'more-list', role: 'menu', hidden: true}, choices.map(([text, act, id]) => typeof act === 'string'
    ? el('a', {role: 'menuitem', href: act, 'data-link': true, 'data-testid': id}, text)
    : el('button', {type: 'button', role: 'menuitem', 'data-testid': id, onclick: () => { shut(); act(); }}, text)));
  const button = el('button', {type: 'button', class: 'more-button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': label, 'data-testid': testid,
    onclick: () => { const open = list.hidden; closeMenus(); list.hidden = !open; button.setAttribute('aria-expanded', String(open)); if (open) list.firstElementChild.focus(); }}, '\u2026');
  const shut = () => { list.hidden = true; button.setAttribute('aria-expanded', 'false'); };
  const wrap = el('span', {class: 'more'}, button, list);
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); shut(); button.focus(); } });
  return wrap;
}
export function closeMenus(except) {
  for (const list of document.querySelectorAll('.more-list:not([hidden])')) if (!except || !list.parentElement.contains(except)) { list.hidden = true; list.previousElementSibling.setAttribute('aria-expanded', 'false'); }
}

// ---- Words for states ----------------------------------------------------------------------------
export const VISIT_STATUS = {
  scheduled: ['Booked', 'booked'], awaiting_substitute: ['Finding a substitute', 'amber'], cancelled: ['Cancelled', 'cancelled'],
  completed: ['Approved', 'green'], caregiver_no_show: ['Caregiver did not arrive', 'red'], unfilled: ['Not covered', 'red']
};
export const CHANGE_STATUS = {
  pending: ['Pending', 'pending'], approved: ['Approved', 'green'], declined: ['Declined', 'red'], withdrawn: ['Withdrawn', 'grey'],
  lapsed: ['Lapsed', 'grey'], superseded: ['Replaced by an agency change', 'grey']
};
export const CHANGE_KIND = {move: 'Move', extend: 'Extend', add: 'New service'};
// Withdrawing a request needs the access that making it needs (porchlight.change.withdraw).
export const mayWithdraw = (access, c) => c.kind === 'add' ? !!access.allow_shift_requests : !!access.allow_editing_shifts;
export const ROLE = {representative: 'Authorized representative', scheduler: 'Scheduler'};
// Requests the family made on the Shift Requests page: a new service (an extra visit) or a care plan change.
// ShiftCare colours a requested shift green when approved, blue while pending and red when rejected.
export const REQUEST_STATUS = {
  pending: ['Pending', 'pending'], approved: ['Approved', 'green'], declined: ['Declined', 'red'], withdrawn: ['Withdrawn', 'grey'],
  lapsed: ['Lapsed', 'grey'], superseded: ['Replaced by an agency change', 'grey']
};
export const CATEGORY = {care_plan: 'Care plan', assessment: 'Assessment', consent: 'Service agreement', receipt: 'Receipt', medication_list: 'Medication list',
  visit_summary: 'Visit summary', letter: 'Letter'};
// The portal writes staff as a first name and an initial ("Tamsin O"), as the reference portal does.
export const staffName = c => c ? c.display_name || c.name : '';
// "happens in 3d", "today", "2d ago": the distance of a local date from today.
export function relativeDay(date, today) {
  const days = Math.round((Date.parse(date + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 86400000);
  return days === 0 ? 'today' : days > 0 ? 'happens in ' + days + 'd' : (-days) + 'd ago';
}

// The types of notification, as the member's own list of them (My Profile) names them.
export const NOTICE_TYPE = {upcoming_service: 'Upcoming services', change_decided: 'Answers to your service requests', plan_change_decided: 'Answers to care plan requests', visit_changed: 'Services changed by the agency',
  substitute_offered: 'Substitute offers', care_note_shared: 'Care notes', document_shared: 'Shared documents', message_received: 'Messages', dispute_decided: 'Answers to disputes', authorization_changed: 'Authorized hours'};
export function chip(map, key, extra = '') {
  const [label, tone] = map[key] || [String(key || '').replace(/_/g, ' '), 'grey'];
  return el('span', {class: 'chip chip-' + tone + (extra ? ' ' + extra : ''), 'data-status': key}, label);
}

// Agency notes sometimes name internal records ("Request cr-3 approved."); keep only plain words.
const INTERNAL = /\b(?:cr|tr|dp|of|v|au|cg|pc|nt|doc|msg)-\d+\b|\d{4}-\d{2}-\d{2}T[\d:]+(?:[+-]\d{2}:\d{2}|Z)?/;
export const plainNote = note => (note && !INTERNAL.test(note) ? note : null);
const part = h => (Number(h) < 12 ? 'AM' : 'PM'), hh = h => String(Number(h) % 12 || 12);
function twelve(h1, m1, h2, m2) {
  const a = hh(h1) + ':' + m1, b = hh(h2) + ':' + m2 + '\u00a0' + part(h2);
  return part(h1) === part(h2) ? a + '\u2060\u2013\u2060' + b : a + '\u00a0' + part(h1) + '\u2060\u2013\u2060' + b;
}
export function readable(message, {minutes = true} = {}) {
  const out = String(message || '')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:[+-]\d{2}:\d{2}|Z)/g, m => stamp(m))
    .replace(/\b(?:visit\s+)?v-\d+\b/gi, 'this visit').replace(/\b(?:change request|request)\s+cr-\d+\b/gi, 'a change request')
    .replace(/\b(?:record\s+)?tr-\d+\b/gi, 'this time record').replace(/\b(?:dispute\s+)?dp-\d+\b/gi, 'the dispute')
    .replace(/\b(?:offer\s+)?of-\d+\b/gi, 'this offer').replace(/\bcg-\d+\b/g, 'this caregiver')
    .replace(/\bdo_not_send\b/g, 'do not send').replace(/\baccept_private_pay\b/g, 'an agreement to private pay')
    // The App's notices give times of day as 24-hour "13:00-17:00" and "until 18:00 on"; the pages write "1:00–5:00 PM" and "until 6:00 PM on".
    .replace(/\b([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)\b/g, (m, h1, m1, h2, m2) => twelve(h1, m1, h2, m2))
    .replace(/\buntil ([01]\d|2[0-3]):([0-5]\d) on\b/g, (m, h, min) => 'until ' + hh(h) + ':' + min + '\u00a0' + part(h) + ' on');
  return minutes ? out.replace(/\b(\d+) minutes\b/g, (m, n) => hours(Number(n))) : out;
}

// ---- Files --------------------------------------------------------------------------------------------------------
// The web pages hold no files. A shared document's, a care note's or a message's file is read from the App
// (porchlight.document.get, porchlight.note.get, porchlight.message.get), which reads it from Core's asset store under the signed-in member's access, and is shown or
// saved from its bytes.
let readTool = null;
export const setFileReader = call => { readTool = call; };
const blobUrl = file => URL.createObjectURL(new Blob([Uint8Array.from(atob(file.base64), c => c.charCodeAt(0))], {type: file.mime_type}));
// The photos' object URLs of the page shown; the next page, once in place, releases them (releasePhotos).
let photoUrls = [];
export function releasePhotos() {
  const old = photoUrls;
  photoUrls = [];
  return () => old.forEach(url => URL.revokeObjectURL(url));
}
function save(url, filename) {
  const a = el('a', {href: url, download: filename, hidden: true});
  document.body.append(a); a.click(); a.remove();
}
// The files of one conversation (the reference portal's "Media and files"), newest first: each with who sent it and when.
export function showList(title, body, testid) {
  const dialog = el('dialog', {class: 'dialog photo-view', 'aria-label': title, 'data-testid': testid});
  dialog.append(el('header', {class: 'dialog-head'}, el('h2', {}, title), el('button', {type: 'button', class: 'dialog-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×')), body);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog); dialog.showModal();
}
function showPhoto(url, title, filename) {
  const dialog = el('dialog', {class: 'dialog photo-view', 'aria-label': title});
  dialog.append(el('header', {class: 'dialog-head'}, el('h2', {}, title), el('button', {type: 'button', class: 'dialog-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×')),
    el('img', {src: url, alt: title}), el('footer', {class: 'dialog-foot'}, el('button', {type: 'button', class: 'btn btn-outline btn-small', 'data-testid': 'download-photo', onclick: () => save(url, filename)}, 'Download Photo')));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog); dialog.showModal();
}
// The files of a care note or a message: each button gets its photo (or, for another file, a save action) once the bytes
// arrive. The box is marked busy (aria-busy) until then.
export function showFiles(tool, id, box) {
  box.setAttribute('aria-busy', 'true');
  readTool(tool, {id}).then(r => {
    for (const file of r.files) {
      const button = [...box.querySelectorAll('button[data-asset]')].find(b => b.dataset.asset === file.asset_id);
      if (!button) continue;
      const url = blobUrl(file), img = button.querySelector('img');
      photoUrls.push(url);
      if (img) img.src = url;
      button.onclick = file.mime_type.startsWith('image/') ? () => showPhoto(url, button.dataset.title || file.filename, file.filename) : () => save(url, file.filename);
      button.disabled = false;
    }
    for (const button of box.querySelectorAll('button[disabled]')) button.append(el('small', {class: 'muted'}, 'Not available'));
  }).catch(() => box.append(el('p', {class: 'muted'}, 'The files could not be loaded. Please reload the page.')))
    .finally(() => box.setAttribute('aria-busy', 'false'));
}
// A shared document: its file is read when the family member opens it, and saved under its own name.
export async function openDocument(id, button) {
  button.disabled = true;
  try {
    const {file} = await readTool('porchlight.document.get', {id});
    if (!file) { button.after(el('small', {class: 'muted'}, ' The file is not available.')); return; }
    const url = blobUrl(file);
    save(url, file.filename);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch {
    button.after(el('small', {class: 'muted'}, ' The file could not be opened. Please try again.'));
  } finally { button.disabled = false; }
}

// The signed-in member's own photo, read once and kept until it changes (porchlight.profile.get).
export async function ownPhoto(account) {
  const asset = account.photo ? account.photo.asset_id : null;
  if (own.id === account.member_id && own.asset === asset) return;
  if (own.url) URL.revokeObjectURL(own.url);
  own = {id: account.member_id, asset, url: null};
  if (!asset) return;
  const {photo} = await readTool('porchlight.profile.get', {});
  if (photo && own.asset === asset) own.url = blobUrl(photo);
}

// The photos of the caregivers, the office staff and the client, read once per account (porchlight.portraits.list).
export async function portraits(accountId) {
  if (facesOf === accountId) return;
  const {items} = await readTool('porchlight.portraits.list', {});
  for (const url of faces.values()) URL.revokeObjectURL(url);
  faces = new Map(items.map(p => [p.person_id, blobUrl(p.photo)])); facesOf = accountId;
}

// ---- Files to send with a message ----------------------------------------------------------------------------------
// The App stores PDF, PNG and JPEG files of at most 256 KiB, five to a message, under a plain lower-case name; a profile
// photo is one PNG or JPEG.
const FILE_TYPES = {'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg'}, MAX_FILE = 262144, MAX_FILES = 5;
async function toUpload(file, imageOnly = false) {
  const ending = FILE_TYPES[file.type];
  if (!ending || imageOnly && ending === 'pdf') throw new Error(file.name + (imageOnly ? ' is not a PNG or JPEG image.' : ' is not a PDF, a PNG or a JPEG file.'));
  if (file.size > MAX_FILE) throw new Error(file.name + ' is larger than 256 KB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  const name = file.name.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9_-]+/g, '-').replace(/^[^a-z0-9]+|-+$/g, '').slice(0, 100) || 'file';
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return {filename: name + '.' + ending, mime_type: file.type, base64: btoa(binary), sha256: [...digest].map(b => b.toString(16).padStart(2, '0')).join('')};
}
// The choice of files with a preview of each one chosen; node.value() gives them as message.send takes them.
const previewUrl = file => { const url = blobUrl(file); photoUrls.push(url); return url; };
export function filePicker(initial = [], {photo = false} = {}) {
  let chosen = [...initial];
  const err = el('p', {class: 'dialog-error', role: 'alert', hidden: true}), preview = el('ul', {class: 'file-preview', 'aria-label': 'Attachment Preview', 'data-testid': 'file-preview'});
  const draw = () => preview.replaceChildren(...chosen.map((f, k) => el('li', {}, f.mime_type.startsWith('image/') ? el('img', {src: previewUrl(f), alt: '', width: 64, height: 48}) : el('span', {class: 'doc-icon', 'aria-hidden': 'true'}, 'PDF'),
    el('span', {}, f.filename), el('button', {type: 'button', class: 'btn btn-quiet btn-small', 'aria-label': 'Remove ' + f.filename, onclick: () => { chosen.splice(k, 1); draw(); }}, '\u00d7'))));
  const input = el('input', {type: 'file', accept: photo ? 'image/png,image/jpeg,.png,.jpg,.jpeg' : 'application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg', multiple: !photo, 'data-testid': 'file-input', 'aria-label': photo ? 'Choose a photo' : 'Choose files', onchange: async () => {
    err.hidden = true;
    for (const file of [...input.files]) {
      try {
        if (photo) chosen = [];                              // another photo takes the place of the one chosen before
        if (chosen.length >= MAX_FILES) throw new Error('A message carries at most ' + MAX_FILES + ' files.');
        const next = await toUpload(file, photo);
        if (!chosen.some(f => f.sha256 === next.sha256 && f.filename === next.filename)) chosen.push(next);
      } catch (error) { err.textContent = error.message; err.hidden = false; }
    }
    input.value = '';
    draw();
  }});
  draw();
  const node = el('div', {class: 'field file-picker'}, input, el('span', {class: 'field-hint'}, (photo ? 'PNG or JPEG, up to 256 KB.' : 'PDF, PNG or JPEG, up to 256 KB each, ' + MAX_FILES + ' at most.') + ' In all, your family can send 16 files and 512 KB.'), preview, err);
  node.value = () => chosen;
  return node;
}
// The files of a message or a service, by name; each opens (a photo) or is saved (another file) once its bytes arrive.
export function fileButtons(tool, id, attachments, {thumbs = false} = {}) {
  if (!attachments.length) return null;
  const box = el('div', {class: 'file-list'}, attachments.map(a => el('button', {type: 'button', class: 'doc-link', 'data-asset': a.asset_id, 'data-title': a.title || a.filename, disabled: true},
    thumbs && a.mime_type.startsWith('image/') ? el('img', {alt: a.title || a.filename, width: 160, height: 107}) : el('span', {class: 'doc-icon', 'aria-hidden': 'true'}, a.mime_type === 'application/pdf' ? 'PDF' : a.mime_type === 'image/png' ? 'PNG' : 'JPG'), el('span', {}, a.filename))));
  showFiles(tool, id, box);
  return box;
}
