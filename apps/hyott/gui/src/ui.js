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
// No photographs are included: none in the source materials carries a license for redistribution.
export const photo = (label, cls = '') => el('div', { class: 'photo none ' + cls, role: 'img', 'aria-label': 'Photo not included' }, el('span', {}, 'Photo not included'), label ? el('small', {}, label) : null);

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
