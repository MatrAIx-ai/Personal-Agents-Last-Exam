// Regalia submission site: DOM and formatting helpers. Text is always inserted as text nodes (content policy text_only).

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

// Activity list: Dec 3, 2026 15:08
export const logTime = iso => dayShort(iso) + ' ' + fmt({hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date(iso));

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

// ---- Small parts shared by the pages -------------------------------------------------------------
export const crumbs = (...items) => el('ul', {class: 'breadcrumb', 'data-testid': 'breadcrumb'}, items.map(([label, href]) => el('li', href ? {} : {class: 'active'}, href ? el('a', {href, 'data-link': true}, label) : label)));
export const accepting = s => el('div', {class: 'accepting', 'data-testid': 'accepting'}, Date.parse(s.now) <= Date.parse(s.deposit.deadline)
  ? 'Currently accepting submissions for the ' + s.term.name + ' semester.' : 'Submissions for the ' + s.term.name + ' semester closed on ' + dayShort(s.deposit.deadline) + '.');
export const row = (label, value, testid) => el('div', {class: 'summary-row', 'data-testid': testid || false}, el('dt', {}, label), el('dd', {}, value));
export const isEmpty = v => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);

// ---- Files ---------------------------------------------------------------------------------------
export const MAX_BYTES = 16 * 1024;
// A chosen file as the tools take it. The manuscript is a PDF; other files may also be plain text.
export async function readFile(file, pdfOnly) {
  const name = file.name.toLowerCase(), isPdf = name.endsWith('.pdf'), isText = /\.(txt|md|csv)$/.test(name);
  if (!isPdf && (pdfOnly || !isText)) throw Error(pdfOnly ? 'The manuscript must be a PDF file.' : 'Choose a PDF or a plain text file (.txt, .md or .csv).');
  if (file.size > MAX_BYTES) throw Error('This file is ' + bytes(file.size) + '. This site takes files of up to 16 KB.');
  if (!file.size) throw Error('This file is empty.');
  const data = new Uint8Array(await file.arrayBuffer());
  let binary = ''; for (const b of data) binary += String.fromCharCode(b);
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('');
  return {filename: file.name, mime_type: isPdf ? 'application/pdf' : 'text/plain', base64: btoa(binary), sha256: hash};
}
// A link that fetches the stored bytes through regalia.document.get and saves them.
export function fileLink(ctx, documentId, version, filename) {
  const link = el('a', {href: '#', class: 'file-link', 'data-file': documentId + '.v' + version}, filename);
  link.addEventListener('click', async e => {
    e.preventDefault();
    try {
      const out = await ctx.call('regalia.document.get', {id: documentId, version});
      if (!out.file) throw Error('Your access in this session does not allow opening files.');
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(out.file.base64), c => c.charCodeAt(0))], {type: out.file.mime_type}));
      const a = el('a', {href: url, download: out.file.filename}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (error) { ctx.toast(ctx.explain(error), true); }
  });
  return link;
}
// Choose a file, look at its name and size, then Upload or Cancel.
export function dropzone({ctx, pdfOnly, disabled, reason, current, onUpload, testid, uploadLabel = 'Upload'}) {
  const input = el('input', {type: 'file', class: 'visually-hidden', accept: pdfOnly ? '.pdf' : '.pdf,.txt,.md,.csv', disabled: !!disabled, 'aria-label': 'Choose file'});
  const side = el('div', {class: 'file-side'}), error = el('div', {class: 'field-error', role: 'alert', hidden: true});
  const showCurrent = () => side.replaceChildren(...(current ? [current] : []));
  async function take(file) {
    if (!file || disabled) return;
    error.hidden = true;
    let ready; try { ready = await readFile(file, pdfOnly); } catch (e) { error.textContent = e.message; error.hidden = false; input.value = ''; return; }
    const go = el('button', {type: 'button', class: 'btn btn-primary btn-sm', 'data-action': 'upload'}, uploadLabel);
    const stop = el('button', {type: 'button', class: 'btn btn-default btn-sm', 'data-action': 'upload-cancel', onclick: () => { input.value = ''; showCurrent(); }}, 'Cancel');
    go.addEventListener('click', async () => {
      go.disabled = stop.disabled = true;
      try { await onUpload(ready); } catch (e) { error.textContent = ctx.explain(e); error.dataset.code = e.code || 'error'; error.hidden = false; go.disabled = stop.disabled = false; }
    });
    side.replaceChildren(el('div', {class: 'file-card', 'data-testid': 'file-preview'}, el('img', {src: pdfImage(file.name), alt: '', width: 32, height: 40}),
      el('div', {class: 'file-lines'}, el('strong', {}, file.name), el('small', {}, bytes(file.size)))), el('div', {class: 'file-buttons'}, go, stop));
  }
  input.addEventListener('change', () => take(input.files[0]));
  const zone = el('label', {class: 'dropzone' + (disabled ? ' is-disabled' : ''), title: disabled ? reason || '' : false}, input,
    el('span', {class: 'drop-icon', 'aria-hidden': 'true'}, '↑'), el('span', {class: 'drop-text'}, disabled ? reason || 'Closed' : 'Choose file here or drag and drop to upload'));
  zone.addEventListener('dragover', e => { e.preventDefault(); if (!disabled) zone.classList.add('is-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
  zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('is-over'); take(e.dataTransfer.files[0]); });
  showCurrent();
  return el('div', {class: 'file-field', 'data-testid': testid || false}, zone, el('div', {class: 'file-right'}, side, error));
}
export const pdfImage = name => /\.pdf$/i.test(name) ? '/img/pdf.png' : '/img/txt.png';
