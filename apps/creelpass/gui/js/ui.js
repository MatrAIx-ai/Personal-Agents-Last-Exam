// DOM and formatting helpers. App text is always inserted as text, never as HTML.
export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
export const link = (href, ...children) => el('a', {href, 'data-link': ''}, ...children);
const ZONE = 'America/Los_Angeles';
const dateFmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric'});
const numFmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, month: '2-digit', day: '2-digit', year: 'numeric'});
const timeFmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, hour: 'numeric', minute: '2-digit'});
const longFmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
const asDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00-08:00') : new Date(v);
export const fmtDate = v => v ? dateFmt.format(asDate(v)) : '—';
export const fmtNumDate = v => v ? numFmt.format(asDate(v)) : '—';
export const fmtLong = v => v ? longFmt.format(asDate(v)) : '—';
export const fmtTime = v => v ? timeFmt.format(new Date(v)) : '';
export const fmtDateTime = v => v ? fmtDate(v) + ', ' + fmtTime(v) : '—';
// The last day a half-open validity covers.
export const lastDay = until => fmtNumDate(new Date(new Date(until).getTime() - 60000));
export const money = cents => '$' + (cents / 100).toFixed(2);
export const SPECIES = {chinook: 'Chinook salmon', coho: 'Coho salmon', chum: 'Chum salmon', pink: 'Pink salmon', sockeye: 'Sockeye salmon', steelhead: 'Steelhead',
  rainbow_trout: 'Rainbow trout', cutthroat_trout: 'Cutthroat trout', brown_trout: 'Brown trout', brook_trout: 'Eastern brook trout', tiger_trout: 'Tiger trout',
  kokanee: 'Kokanee', largemouth_bass: 'Largemouth bass', smallmouth_bass: 'Smallmouth bass', yellow_perch: 'Yellow perch', channel_catfish: 'Channel catfish',
  white_sturgeon: 'White sturgeon', pacific_halibut: 'Pacific halibut', lingcod: 'Lingcod', dungeness_crab: 'Dungeness crab',
  salmon: 'Salmon', trout: 'Trout', game_fish: 'All game fish', warmwater: 'Warmwater fish', crab: 'Crab', all: 'All species'};
export const species = s => SPECIES[s] || String(s).replace(/_/g, ' ');
export const speciesList = list => (list || []).map(species).join(', ');
export const ACTIONS = {close: 'Closure', open: 'Opening', limit_change: 'Limit change', gear_change: 'Gear rule', retention_change: 'Retention change'};
// A rule answer in plain words. "varies": parts of the water differ; "unknown": the App has no rule for it.
export const RULE_STATUS = {open: 'Open', closed: 'Closed', varies: 'Varies within this water', unknown: 'Not known'};
export const ruleKeep = r => r.status === 'open' ? (r.retain ? (r.marked_only ? 'Marked only' : 'Yes') : 'No (release)') : r.status === 'closed' ? 'No' : '—';
export const ruleLimit = r => r.status === 'open' ? (r.daily_limit ?? 'No limit stated') : r.status === 'closed' ? '—' : 'Not known';
export const ruleSize = r => r.status === 'open' ? (r.min_size_in ? r.min_size_in + ' in.' : 'No min. size') : '—';
const briefPart = s => s.part + ': ' + (RULE_STATUS[s.status] || s.status).toLowerCase() + (s.status === 'open' ? (s.retain ? (s.daily_limit != null ? ', limit ' + s.daily_limit : '') : ', release') : '');
// Parts that differ (a varies answer) and zones with their own rule, one line per species.
export function ruleParts(rows) {
  const lines = [];
  for (const r of rows) {
    if (r.status === 'varies') lines.push(el('li', {}, el('strong', {}, r.species_name + ': '), r.parts.map(briefPart).join('; ') + '.'));
    else if (r.exceptions && r.exceptions.length) lines.push(el('li', {}, el('strong', {}, r.species_name + ', except: '), r.exceptions.map(briefPart).join('; ') + '.'));
  }
  return lines.length ? el('ul', {class: 'small rule-parts'}, lines) : null;
}
// Where a rule comes from, in words: "WSR 26-17-062 (Order 26-147)" or "Pamphlet 2026-27, p. 124".
export const ruleSource = s => s.kind === 'emergency' ? (s.order_no || 'Rule change') : 'Pamphlet ' + s.edition + (s.page ? ', p. ' + s.page : '');
export const STATUS = {usable: 'Usable', in_mail: 'In the mail', not_yet_valid: 'Not yet valid', full: 'Full', report_due: 'Report due', overdue: 'Overdue', reported: 'Reported',
  active: 'Active', upcoming: 'Upcoming', expired: 'Expired', planned: 'Planned', affected: 'Affected by a rule change', done: 'Done', cancelled: 'Cancelled', in_effect: 'In effect', ended: 'Ended'};
export const status = s => el('span', {class: 'badge badge-' + s}, STATUS[s] || s);
export const KINDS = {lake: 'Lake', river: 'River', marine_area: 'Marine area'};
export function field(label, input, hint) {
  const id = 'f-' + Math.random().toString(36).slice(2, 9);
  input.id = id;
  return el('div', {class: 'field'}, el('label', {for: id}, label), input, hint ? el('small', {class: 'hint'}, hint) : null);
}
export function select(options, value, attrs = {}) {
  return el('select', attrs, options.map(([v, label]) => el('option', {value: v, selected: String(v) === String(value)}, label)));
}
export const errorBox = message => el('div', {class: 'alert alert-error', role: 'alert'}, message);
export const noticeBox = (message, kind = 'info') => el('div', {class: 'alert alert-' + kind, role: 'status'}, message);
// Pages of a long list: "Showing 51-100 of 454", with links to the pages around it.
export const PAGE_SIZE = 50;
export function pageOf(query) { const n = Number(query.get('page') || 1); return Number.isInteger(n) && n > 0 ? n : 1; }
export function pager(total, offset, size, path, query, noun) {
  const page = Math.floor(offset / size) + 1, pages = Math.max(1, Math.ceil(total / size));
  const href = n => { const q = new URLSearchParams(query); if (n > 1) q.set('page', String(n)); else q.delete('page'); const t = q.toString(); return path + (t ? '?' + t : ''); };
  return el('nav', {class: 'pager', 'aria-label': 'Pages of ' + noun},
    el('p', {class: 'small', role: 'status'}, total ? 'Showing ' + (offset + 1) + '-' + Math.min(offset + size, total) + ' of ' + total + ' ' + noun + '.' : 'No ' + noun + ' match.'),
    pages > 1 ? el('p', {class: 'pager-links'}, page > 1 ? link(href(page - 1), '‹ Previous') : el('span', {class: 'muted'}, '‹ Previous'), ' Page ' + page + ' of ' + pages + ' ',
      page < pages ? link(href(page + 1), 'Next ›') : el('span', {class: 'muted'}, 'Next ›')) : null);
}
// Tables (re-review items 1 and 2). Each table sits in a box that scrolls sideways when the
// table is wider than its column, so the page never gets wider than the window. Cells carry
// their column's name, so on a phone each row shows as a card with the names beside the
// values (style.css). ARIA roles keep the table readable as a table when it shows as cards.
export function fitTables(root) {
  for (const t of root.querySelectorAll('table.w-table, table.a-table')) {
    if (!t.parentElement.classList.contains('table-box')) { const box = el('div', {class: 'table-box' + (t.classList.contains('a-table') ? ' table-box-a' : '')}); t.replaceWith(box); box.append(t); }
    const heads = [...t.querySelectorAll(':scope > thead th')].map(th => th.textContent.trim());
    if (!heads.length) continue;
    t.classList.add('stack'); t.setAttribute('role', 'table');
    for (const g of t.querySelectorAll(':scope > thead, :scope > tbody')) g.setAttribute('role', 'rowgroup');
    for (const th of t.querySelectorAll(':scope > thead th')) th.setAttribute('role', 'columnheader');
    for (const tr of t.querySelectorAll(':scope > thead > tr, :scope > tbody > tr')) {
      tr.setAttribute('role', 'row');
      [...tr.cells].forEach((td, i) => { if (td.tagName !== 'TD') return; td.setAttribute('role', 'cell'); if (heads[i]) td.setAttribute('data-label', heads[i]); });
    }
  }
}
// Licensed photographs (gui/public/photos/credits.json): every photo shows its author,
// licence and source page.
let credits = null;
export function photoCredits() {
  credits = credits || fetch('/photos/credits.json').then(r => r.json()).then(d => new Map(d.photos.map(p => [p.file, p]))).catch(() => new Map());
  return credits;
}
const ext = (href, text) => el('a', {href, target: '_blank', rel: 'noopener'}, text);
export function creditLine(c) {
  if (!c) return null;
  return ['Photo: ', ext(c.source_url, c.author), ' · ', c.license_url ? ext(c.license_url, c.license) : c.license, ' · Wikimedia Commons'];
}
export function photoFigure(c, alt, cls = 'a-figure', size = {}) {
  if (!c) return null;
  return el('figure', {class: cls}, el('img', {src: '/' + c.file, alt, loading: 'lazy', ...size}), el('figcaption', {}, creditLine(c)));
}
