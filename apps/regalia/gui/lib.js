// Regalia deposit site: DOM and formatting helpers. Text is always inserted as text nodes (content policy text_only).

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

// ---- Time, in the university's zone --------------------------------------------------------------
let ZONE = 'America/Chicago';
export const setZone = z => { ZONE = z || ZONE; };
const fmt = opts => new Intl.DateTimeFormat('en-US', {timeZone: ZONE, ...opts});
export const dayLong = iso => fmt({weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(new Date(iso));   // Tuesday, April 6, 2027
export const dayShort = iso => fmt({month: 'short', day: 'numeric', year: 'numeric'}).format(new Date(iso));                  // Apr 6, 2027
export const clock = iso => fmt({hour: 'numeric', minute: '2-digit', timeZoneName: 'short'}).format(new Date(iso));            // 5:00 PM CDT
export const stamp = iso => iso ? dayShort(iso) + ', ' + clock(iso) : '';                                                      // Apr 6, 2027, 12:30 PM CDT
export const zoneName = () => fmt({timeZoneName: 'longGeneric'}).formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value || ZONE;
// Calendar dates (YYYY-MM-DD) carry no zone; format them at noon UTC so no zone shifts the day.
const civil = d => new Date(d + 'T12:00:00Z');
export const dateLong = d => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(civil(d));
export function localDate(iso) {
  const p = Object.fromEntries(fmt({year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day;
}
export const daysBetween = (a, b) => Math.round((civil(b) - civil(a)) / 86400000);
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
export const bytes = n => n < 1024 ? plural(n, 'byte') : (n / 1024).toLocaleString('en-US', {maximumFractionDigits: 1}) + ' KB';

// ---- Words for states ----------------------------------------------------------------------------
export const RESULT = {passed: ['Passed', 'green'], passed_with_revisions: ['Passed with revisions', 'green'], failed: ['Not passed', 'red']};
export const FORMAT = {approved: ['Format approved', 'green'], changes_required: ['Changes required', 'amber'], in_review: ['In format review', 'blue'], not_submitted: ['Not submitted for review', 'grey']};
export const EMBARGO = {0: ['No embargo', 'Published as soon as the Graduate College releases it.'], 6: ['6 months', 'Held from public view for 6 months after release.'],
  12: ['1 year (12 months)', 'Held from public view for 12 months after release.'], 24: ['2 years (24 months)', 'Held from public view for 24 months after release.']};
export const MODE = {in_person: 'In person', remote: 'Remote', hybrid: 'Hybrid'};
export function chip(map, key, extra) {
  const [label, tone] = map[key] || [String(key || '').replace(/_/g, ' '), 'grey'];
  return el('span', {class: 'chip chip-' + tone, 'data-status': key}, label, extra ? ' ' + extra : null);
}
// "PhD in Physics, Physics" says the department twice; name it only when the program does not.
export const programLine = a => a.program.includes(a.department) || a.department.split(' ').every(w => a.program.includes(w)) ? a.program : a.program + ', ' + a.department;
export const versionLabel = v => 'Version ' + v.number;
// With more than one dissertation document, a version also names its document, so two "Version 1" rows stay apart.
export const docLabel = versions => new Set(versions.map(v => v.document_id)).size > 1 ? v => v.document_title + ', version ' + v.number : versionLabel;

// The App's messages sometimes name internal records or raw instants; keep plain words.
export function readable(message) {
  return String(message || '')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:[+-]\d{2}:\d{2}|Z)/g, m => stamp(m))
    .replace(/\b(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})\b/g, (m, d, t) => dayShort(d + 'T12:00:00Z') + ' at ' + hm(t))
    .replace(/\b([Vv])ersion doc-\d+\.v(\d+)\b/g, '$1ersion $2').replace(/\bdoc-\d+\.v(\d+)\b/g, 'version $1').replace(/\bdep-\d+\b/g, 'the deposit').replace(/\bdf-\d+\b/g, 'the defense');
}
const hm = t => { const [h, m] = t.split(':').map(Number); return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
