// Shared page helpers for the Hyott pages: DOM building, formatting, the Host connection and versioned writes.
// No business data lives here; every value comes from a Hyott MCP tool through the Host's Agent connection.

export const T = name => 'hyott.' + name;

export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value' && (tag === 'input' || tag === 'select' || tag === 'textarea')) n.value = v;
    else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}

export const money = (dollars, currency = 'USD') => dollars == null ? '' : (currency === 'CAD' ? 'CA$' : '$') + Number(dollars).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(Number(dollars)) ? 0 : 2, maximumFractionDigits: 2 });
export const cents = (c, currency) => c == null ? '' : money(c / 100, currency);
export const pts = n => n == null ? '' : Number(n).toLocaleString('en-US') + ' pts';
export const day = iso => iso ? new Date(iso.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';
export const when = iso => iso ? iso.slice(0, 10) + ' ' + iso.slice(11, 16) : '';
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Stars filled to the rating (4.5 shows four and a half stars): a gold layer clipped to the rating's share.
const STAR_WIDTH = ['w0', 'w10', 'w20', 'w30', 'w40', 'w50', 'w60', 'w70', 'w80', 'w90', 'w100'];
export const stars = r => r == null ? null : el('span', { class: 'stars', role: 'img', 'aria-label': `Rated ${r} out of 5`, title: `${r} out of 5` },
  el('span', { class: 'off', 'aria-hidden': 'true' }, '\u2605\u2605\u2605\u2605\u2605'),
  el('span', { class: 'on ' + STAR_WIDTH[Math.max(0, Math.min(10, Math.round(r * 2)))], 'aria-hidden': 'true' }, '\u2605\u2605\u2605\u2605\u2605'));
// Photos (Wikimedia Commons, openly licensed, one per hotel) and maps (USGS The National Map) are bundled files
// served next to these pages; photos.json, maps.json and locations.json describe them. Loaded once per page load.
let media = null;
export function loadMedia() {
  const get = f => fetch(f).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!media) media = Promise.all([get('/photos/photos.json'), get('/maps/maps.json'), get('/maps/locations.json')])
    .then(([photos, maps, locations]) => ({ photos: (photos || {}).photos || {}, covers: (photos || {}).covers || {}, counts: (photos || {}).counts || {}, maps: maps || { cities: {} }, locations: (locations || {}).hotels || {} }));
  return media;
}
// The credit a photo's licence asks for: author, licence (linked) and the Commons page it came from.
export const credit = ph => ph ? el('span', { class: 'credit' }, ph.kind === 'city' ? 'City view, not this hotel. ' : '', 'Photo: ', ph.author || 'unknown author', ' \u00b7 ',
  ph.licence_url ? el('a', { href: ph.licence_url, target: '_blank', rel: 'noopener' }, ph.licence) : ph.licence, ' \u00b7 ', el('a', { href: ph.source, target: '_blank', rel: 'noopener' }, 'Wikimedia Commons')) : null;
// A hotel's photo. A city view says so on the picture. Without a bundled photo the slot says that instead.
export function photo(m, id, name, cls = '', { caption = false } = {}) {
  const ph = m && m.photos[id];
  if (!ph) return el('div', { class: 'photo none ' + cls, role: 'img', 'aria-label': 'No photo of this hotel' }, el('span', {}, 'No photo'));
  const alt = ph.kind === 'city' ? `${ph.shows.split(':')[0]}, a view of the city (not ${name})` : name;
  return el('figure', { class: 'photo ' + cls, 'data-photo': ph.kind },
    el('img', { src: '/' + ph.file, alt, loading: 'lazy', width: '360', height: '240', title: `Photo: ${ph.author || 'unknown author'}, ${ph.licence}` }),
    ph.kind === 'city' ? el('span', { class: 'photo-tag' }, 'City view') : null,
    caption ? el('figcaption', {}, credit(ph)) : null);
}
// Web Mercator position (percent of the map image) of a coordinate on a city's map, or null when outside it.
export function mapPoint(map, lat, lon) {
  const R = 6378137, x = R * lon * Math.PI / 180, y = R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), e = map.extent_3857;
  const left = (x - e.xmin) / (e.xmax - e.xmin) * 100, top = (e.ymax - y) / (e.ymax - e.ymin) * 100;
  return left < 0 || left > 100 || top < 0 || top > 100 ? null : { left, top };
}
// A marker placed on a map by coordinates. Positions are set through the style object (allowed by the Host's
// content security policy, which refuses style attributes).
export function pin(pt, attrs, ...children) {
  const n = el(attrs.href ? 'a' : 'span', attrs, ...children);
  n.style.left = pt.left.toFixed(2) + '%'; n.style.top = pt.top.toFixed(2) + '%';
  return n;
}

export const state = { csrf: '', version: null, now: null, pending: new Map(), busy: false, flash: null };
export const status = el('p', { id: 'status', role: 'status', 'aria-live': 'polite' }, 'Connecting...');
export function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; }
export function ok(message) { status.textContent = message; delete status.dataset.error; }

export const LOST = 'The connection to Hyott was lost, so the result is not known yet. Press the same button again: the change is sent with the same request and is never made twice.';
export async function request(url, method = 'GET', body) {
  let r;
  try { r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {}, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch { throw Object.assign(Error(LOST), { lost: true }); }
  let out;
  try { out = await r.json(); } catch { throw Object.assign(Error(LOST), { lost: true }); }
  if (!r.ok) throw Error(out.error || 'The request was refused. Reload the page and try again.'); return out;
}
const MESSAGES = {
  stale_version: 'This page changed since it was loaded. Refresh the page before trying again.',
  permission_denied: 'This action is not allowed for the current account and policy.',
  not_found: 'No reservation matches that confirmation number and last name.',
  invalid_arguments: 'This link is missing a value or has one in the wrong form. Start again from the search page.',
  invalid_form: 'Some details are missing or in the wrong form. Check the marked fields.'
};
export async function call(name, args = {}, { form = false } = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) state.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) {
    const schema = /inputSchema/.test(r.message || '');
    const text = schema ? MESSAGES[form ? 'invalid_form' : 'invalid_arguments'] : ['stale_version', 'permission_denied'].includes(r.status) ? MESSAGES[r.status] : (r.message || MESSAGES[r.status] || 'The request was refused.');
    throw Object.assign(Error(text), { code: schema ? 'invalid_arguments' : r.status });
  }
  return r;
}
// A message shown next to the control that caused it and scrolled into view (phone and desktop).
export function inline(where, text, kind = 'error') {
  if (!where) return null;
  let n = where.querySelector(':scope > .form-msg');
  if (!n) { n = el('p', { class: 'form-msg', role: kind === 'error' ? 'alert' : 'status' }); where.append(n); }
  n.textContent = text; n.dataset.kind = kind;
  n.scrollIntoView({ block: 'center', behavior: 'instant' });
  return n;
}
// One request_id per intended change, reused when the same change is retried after an unknown outcome.
// A stale version is reported with a Refresh button; nothing is overwritten.
// done: the success message, kept on screen on the page the write leads to until the next navigation.
// where: the form or panel that shows a refusal next to its button.
export async function write(name, args, { done, next, render, main, app, where }) {
  if (state.busy) return null;
  const key = name + JSON.stringify(args) + JSON.stringify(state.version);
  if (!state.pending.has(key)) state.pending.set(key, 'web-' + crypto.randomUUID());
  state.busy = true; app.setAttribute('aria-busy', 'true');
  try {
    const r = await call(name, { ...args, expected_version: state.version, request_id: state.pending.get(key) }, { form: true });
    state.pending.delete(key);
    const target = next ? next(r) : null;
    state.flash = { text: done || 'Saved.', hash: target || location.hash };
    if (target && target !== location.hash) location.hash = target; else await render({ keepScroll: true });
    return r;
  } catch (e) {
    if (e.code) state.pending.delete(key);
    showError(e);
    inline(where, e.message);
    if (e.code === 'stale_version') main.prepend(el('p', { class: 'note', 'data-conflict': 'true' }, 'Something else changed this account. ', el('button', { class: 'btn', type: 'button', onclick: () => render().then(() => ok('Refreshed.')) }, 'Refresh')));
    return null;
  } finally { state.busy = false; app.setAttribute('aria-busy', 'false'); }
}

export function route() {
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  const parts = (path || '/').split('/').filter(Boolean).map(decodeURIComponent);
  return { parts, query: new URLSearchParams(query || '') };
}
export const qs = obj => Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
export const field = (label, control) => el('label', { class: 'field' }, el('span', {}, label), control);
