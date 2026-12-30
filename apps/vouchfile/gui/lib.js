// Shared helpers of the Vouchfile web pages: elements, dates in the account's or a program's zone, words, files.
export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (['value', 'checked', 'disabled', 'selected', 'hidden'].includes(k)) n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}

// ---- Time ----------------------------------------------------------------------------------------
// Every time from the App is an instant. The account's zone is used unless a program's zone is given.
let ZONE = 'UTC';
export const setZone = z => { ZONE = z; };
export const zone = () => ZONE;
const NB = '\u00a0', keep = s => String(s).replace(/[ \u202f]/g, NB);          // a date never breaks across two lines
const format = (iso, opts, tz) => new Intl.DateTimeFormat('en-US', {timeZone: tz || ZONE, ...opts}).format(new Date(iso));
export const date = (iso, tz) => keep(format(iso, {month: 'short', day: 'numeric', year: 'numeric'}, tz));
export const time = (iso, tz) => keep(format(iso, {hour: 'numeric', minute: '2-digit'}, tz));
export const stamp = (iso, tz) => date(iso, tz) + NB + 'at' + NB + time(iso, tz);
export const place = tz => tz.split('/').at(-1).replace(/_/g, NB) + NB + 'time';
export const calendarDate = day => { const [y, m, d] = day.split('-').map(Number); return keep(new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric'}).format(Date.UTC(y, m - 1, d))); };
// The parts of an instant in a zone, for the date and time fields of a form.
export function localParts(iso, tz = ZONE) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'})
    .formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return {date: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute};
}
// A wall-clock date and time in a zone, written with that zone's offset on that day.
export function zoned(day, clock, tz = ZONE) {
  const wall = Date.parse(day + 'T' + clock + ':00Z');
  if (!Number.isFinite(wall)) return null;
  const offsetAt = at => { const p = localParts(new Date(at).toISOString(), tz); return Date.parse(p.date + 'T' + p.time + ':00Z') - at; };
  let offset = offsetAt(wall); offset = offsetAt(wall - offset);
  const m = Math.abs(offset) / 60000, two = n => String(n).padStart(2, '0');
  return day + 'T' + clock + ':00' + (offset < 0 ? '-' : '+') + two(Math.floor(m / 60)) + ':' + two(m % 60);
}

// ---- Words ---------------------------------------------------------------------------------------
export const KIND = {cv: 'Curriculum vitae', research_statement: 'Research statement', teaching_statement: 'Teaching statement', personal_statement: 'Personal statement',
  transcript: 'Transcript', writing_sample: 'Writing sample', cover_letter: 'Cover letter', other: 'Other document'};
export const PROGRAM_KIND = {fellowship: 'Fellowship', graduate_admission: 'Graduate admission', faculty_search: 'Faculty search', postdoc_search: 'Postdoc search', other: 'Other'};
export const STATUS = {requested: 'Requested', viewed: 'Viewed', uploaded: 'Uploaded', declined: 'Declined', cancelled: 'Cancelled'};
export const REPORT = {received: 'Received', complete: 'Complete', incomplete: 'Incomplete'};
export const ACTION = {created: 'Added', version_added: 'New version added', archived: 'Archived', requested: 'Letter requested', viewed: 'Request viewed by the writer', updated: 'Details changed',
  reminded: 'Reminder recorded', uploaded: 'Letter uploaded', letter_replaced: 'Letter replaced by the writer', declined: 'Request declined by the writer', cancelled: 'Request cancelled', listed: 'Program listed'};
// The type is left out where it only repeats the title.
export const kindOf = (d, rest) => [KIND[d.kind] === d.title ? null : KIND[d.kind], ...rest].filter(Boolean).join(', ');
export const isOpen = r => r.status === 'requested' || r.status === 'viewed';
export const letterTitle = r => 'Recommendation from ' + r.writer_name;
export const letterType = r => (r.waived ? 'Confidential' : 'Non-confidential') + ' letter of recommendation';
export const statusTime = r => r.history.findLast(h => h.action === r.status)?.at || r.created_at;
export const count = (n, one, many = one + 's') => n + NB + (n === 1 ? one : many);
export const size = b => b < 1024 ? b + NB + 'bytes' : (b / 1024).toFixed(1) + NB + 'KB';
export const byNewest = read => (a, b) => Date.parse(read(b)) - Date.parse(read(a));

// ---- Files ---------------------------------------------------------------------------------------
export const bytesOf = base64 => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
export async function readUpload(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  let text = ''; for (const b of bytes) text += String.fromCharCode(b);
  return {filename: file.name, mime_type: /\.pdf$/i.test(file.name) ? 'application/pdf' : 'text/plain', base64: btoa(text), sha256: [...digest].map(b => b.toString(16).padStart(2, '0')).join('')};
}
export function download(file) {
  const url = URL.createObjectURL(new Blob([bytesOf(file.base64)], {type: file.mime_type}));
  const a = el('a', {href: url, download: file.filename}); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// The text lines of each page of a PDF whose page contents are stored uncompressed, or null for any other PDF.
export function pdfPages(bytes) {
  let raw = ''; for (const b of bytes) raw += String.fromCharCode(b);
  if (/\/Filter/.test(raw)) return null;
  const pages = [];
  for (const m of raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
    const lines = [...m[1].matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)].map(x => x[1].replace(/\\([()\\])/g, '$1'));
    if (lines.length) pages.push(lines);
  }
  return pages.length ? pages : null;
}
