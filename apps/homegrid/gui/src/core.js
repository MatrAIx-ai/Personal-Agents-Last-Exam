// Homegrid web: transport, account data, formatting and small DOM helpers shared by the pages.
// Every business value comes from the Agent MCP tools through the Host (`/api/call`); nothing is stored in the
// browser except per-tab drafts of half-filled forms (sessionStorage), which the server re-validates.
import {el} from '/shared/client.js';
export {el};

// ---- Transport ----
let csrf = '', tools = [], version = null, busy = false;
const pendingWrites = new Map();
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(out.error || 'Request failed'), {code: 'http_' + r.status});
  return out;
}
export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
  else ({csrf} = await request('/session'));
  tools = (await request('/api/tools')).tools;
}
export const has = name => tools.some(t => t.name === name);
export async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) {
    const message = {permission_denied: 'This operation is not allowed for this account.'}[r.status] || r.message || r.status;
    throw Object.assign(new Error(message), {code: r.status, result: r});
  }
  return r;
}
// A versioned write: the version is the one this page loaded with, so a write after an independent change is
// refused as stale. An unchanged retry reuses its request ID, so a lost reply never repeats the effect.
export async function write(name, args) {
  if (busy) throw new Error('Another change is still being saved.');
  const tool = tools.find(t => t.name === name);
  if (!tool) throw new Error('This operation is not available.');
  const payload = structuredClone(args);
  let key = null;
  if (tool.inputSchema.properties.expected_version) {
    payload.expected_version = structuredClone(version);
    key = name + JSON.stringify(payload);
    if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
    payload.request_id = pendingWrites.get(key);
  }
  busy = true;
  try { const r = await call(name, payload); if (key) pendingWrites.delete(key); return r; }
  finally { busy = false; }
}

// ---- Account data, read fresh on every page load and after every change ----
export const data = {};
export const plans = {};
export async function load() {
  const get = async (name, args = {}) => (has(name) ? call(name, args) : {});
  const acc = await get('homegrid.account.get');
  version = acc.version;
  const account = acc.account || {premises: [], payment_methods: []};
  const [services, orders, equipment, bills, payments, notes, prefs] = await Promise.all([
    get('homegrid.services.list'), get('homegrid.orders.list'), get('homegrid.equipment.list'), get('homegrid.bills.list'),
    get('homegrid.payments.list'), get('homegrid.notifications.list'), get('homegrid.preferences.get')]);
  zone = prefs.preferences?.time_zone || zone;
  // Every premise the account has a record at: current ones from the account, earlier or upcoming ones looked up.
  const places = [...account.premises], known = new Set(places.map(p => p.premise_id));
  const ids = new Set([...(services.services || []), ...(orders.orders || []), ...(bills.bills || [])].map(x => x.premise_id).filter(id => !known.has(id)));
  const territory = has('homegrid.premises.search') ? (await get('homegrid.premises.search', {query: ''})).premises || [] : [];
  for (const p of territory) if (ids.has(p.premise_id)) { places.push(p); known.add(p.premise_id); }
  const outages = [], advisories = [];
  await Promise.all(places.map(async p => {
    const [o, a] = await Promise.all([get('homegrid.outages.list', {premise_id: p.premise_id}), get('homegrid.advisories.list', {premise_id: p.premise_id})]);
    for (const x of o.outages || []) if (!outages.some(y => y.outage_id === x.outage_id)) outages.push({...x, premise_id: p.premise_id});
    for (const x of a.advisories || []) if (x.covers_premise && !advisories.some(y => y.advisory_id === x.advisory_id)) advisories.push({...x, premise_id: p.premise_id});
  }));
  for (const s of services.services || []) {
    const k = s.premise_id + '|' + s.service_type;
    if (plans[k] || !has('homegrid.plans.list')) continue;
    try { plans[k] = (await get('homegrid.plans.list', {premise_id: s.premise_id, service_type: s.service_type})).plans || []; } catch { plans[k] = []; }
  }
  Object.assign(data, {account, places, territory, services: services.services || [], orders: orders.orders || [], equipment: equipment.equipment || [],
    bills: bills.bills || [], payments: payments.payments || [], arrangements: payments.arrangements || [], autopay: payments.autopay || {},
    notifications: notes.notifications || [], preferences: prefs.preferences || null, outages, advisories, as_of: services.as_of || acc.as_of || account.as_of});
  return data;
}

// ---- Formatting: calendar dates as written, instants in the account's time zone ----
export let zone = 'UTC';
const fmt = (opts, v) => new Intl.DateTimeFormat('en-US', opts).format(v);
const noon = d => new Date(String(d).slice(0, 10) + 'T12:00:00Z');
export const day = d => (d ? fmt({weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}, noon(d)) : '—');
export const date = d => (d ? fmt({month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}, noon(d)) : '—');
export const numeric = d => (d ? fmt({month: '2-digit', day: '2-digit', year: 'numeric', timeZone: 'UTC'}, noon(d)) : '—');
export const shortDay = d => (d ? fmt({month: 'short', day: 'numeric', timeZone: 'UTC'}, noon(d)) : '—');
export const monthName = (m, opts = {month: 'short'}) => fmt({...opts, timeZone: 'UTC'}, new Date(m + '-15T12:00:00Z'));
export const when = t => (t ? fmt({month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone, timeZoneName: 'short'}, new Date(t)) : '—');
export const clock = t => (t ? fmt({hour: 'numeric', minute: '2-digit', timeZone: zone}, new Date(t)) : '—');
export const localDay = t => fmt({year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zone}, new Date(t)).replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2');
export const money = c => (c < 0 ? '-' : '') + '$' + (Math.abs(c || 0) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export const num = n => Number(n || 0).toLocaleString('en-US');
export const label = s => String(s || '').replace(/_/g, ' ');
export const cap = s => label(s).replace(/^./, c => c.toUpperCase());
export const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;
export const SLOT = {'08-12': '8 AM – 12 PM', '12-16': '12 – 4 PM', '16-20': '4 – 8 PM'};
export const SERVICE = {electricity: 'Electricity', water: 'Water', internet: 'Internet'};
export const UNIT = {electricity: 'kWh', water: 'gal'};
export const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number), t = y * 12 + mo - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
export const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const today = () => localDay(data.as_of || Date.now());

// ---- Account helpers ----
export const methodName = id => { const m = (data.account.payment_methods || []).find(x => x.payment_method_id === id); return m ? `${m.label} ••${m.last4}` : id || '—'; };
export const address = (id, extra = []) => ([...data.places, ...data.territory, ...extra].find(p => p.premise_id === id) || {}).address || id;
export const street = id => String(address(id)).split(',')[0];
export const planOf = s => (plans[s.premise_id + '|' + s.service_type] || []).find(p => p.plan_id === s.plan_id);
export const billById = id => data.bills.find(b => b.bill_id === id);
export const billStatus = s => ({paid: 'Paid', open: 'Due', past_due: 'Past due'}[s] || cap(s));
export const billTone = s => ({paid: 'ok', open: 'info', past_due: 'bad'}[s] || '');
export function balance() {
  const unpaid = data.bills.filter(b => b.status !== 'paid');
  const due = unpaid.reduce((s, b) => s + Math.max(0, b.total_cents - b.pending_cents), 0);
  const pastDue = unpaid.filter(b => b.status === 'past_due' && b.total_cents - b.pending_cents > 0);
  const next = unpaid.filter(b => b.total_cents - b.pending_cents > 0).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const processing = data.payments.filter(p => p.status === 'pending');
  const scheduled = data.payments.filter(p => p.status === 'scheduled');
  const last = [...data.payments].filter(p => ['settled', 'pending', 'returned'].includes(p.status)).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  return {due, pastDue, next, processing, scheduled, last};
}
export const latestBill = () => [...data.bills].sort((a, b) => Date.parse(b.closed_at) - Date.parse(a.closed_at))[0];
export function usageSeries(premiseId, service) {
  const out = {};
  for (const b of data.bills.filter(x => x.premise_id === premiseId)) {
    const u = b.usage[`sv-${premiseId}-${service}`];
    if (!u) continue;
    const m = b.period.from.slice(0, 7), cost = b.lines.filter(l => l.kind === service).reduce((t, l) => t + l.amount_cents, 0);
    out[m] = {usage: u[UNIT[service].toLowerCase()], cost, days: Math.round((Date.parse(b.period.to) - Date.parse(b.period.from)) / 864e5) + 1, bill: b.bill_id};
  }
  return out;
}
export const meteredPremises = () => [...new Set(data.bills.filter(b => Object.keys(b.usage).length).map(b => b.premise_id))];
export function lineName(l) {
  const m = /^(electricity|water) (\d+) (kwh|gal)$/.exec(l.description);
  if (m) return `${SERVICE[m[1]]} · ${num(m[2])} ${UNIT[m[1]]}`;
  if (l.kind === 'internet') return 'Internet · ' + l.description;
  return cap(l.kind) + ' · ' + l.description;
}
// What needs attention now, as plain records the pages lay out their own way.
export function currentAlerts() {
  const out = [];
  for (const v of data.advisories.filter(x => ['in_effect', 'upcoming'].includes(x.status))) {
    const latest = v.versions.at(-1), health = ['boil_water', 'do_not_drink'].includes(v.kind);
    out.push({id: v.advisory_id, tone: health ? 'bad' : 'warn', kind: 'advisory', premise_id: v.premise_id,
      title: `${cap(v.kind)} ${v.status === 'upcoming' ? 'planned' : 'in effect'} · ${street(v.premise_id)}`,
      text: `${v.status === 'upcoming' ? 'From ' + when(latest.effective_from) + (latest.planned_end ? ' to ' + clock(latest.planned_end) : '') : 'Since ' + when(latest.effective_from)}. ${latest.instructions}`});
  }
  for (const o of data.outages.filter(x => x.status !== 'restored')) out.push({id: o.outage_id, tone: 'bad', kind: 'outage', premise_id: o.premise_id,
    title: `${SERVICE[o.service_type]} outage · ${street(o.premise_id)}`,
    text: `${o.cause ? cap(o.cause) + '. ' : ''}${o.etr ? 'Estimated restoration ' + when(o.etr) + '.' : 'No restoration estimate yet.'}`});
  return out;
}

// ---- DOM helpers ----
const SVG = 'http://www.w3.org/2000/svg';
export const svg = (tag, attrs = {}, ...children) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v); for (const c of children.flat()) if (c != null) n.append(c instanceof Node ? c : document.createTextNode(String(c))); return n; };
export const chip = (text, tone = '') => el('span', {class: 'hg-chip ' + tone}, text);
export const link = (href, text, attrs = {}) => el('a', {href, ...attrs}, text);
export const arrow = (href, text, attrs = {}) => el('a', {href, class: 'hg-arrow', ...attrs}, text);
export const button = (text, onclick, kind = '', attrs = {}) => el('button', {type: 'button', class: 'hg-btn ' + kind, onclick, ...attrs}, text);
export const field = (text, control, help) => el('label', {class: 'hg-field'}, el('span', {}, text), control, help ? el('small', {}, help) : null);
export const input = (attrs, value) => { const n = el('input', attrs); if (value != null) n.value = value; return n; };
export const select = (options, value, attrs = {}) => { const n = el('select', attrs, ...options.map(([v, t]) => el('option', {value: v}, t))); if (value != null && options.some(([v]) => String(v) === String(value))) n.value = value; return n; };
export const img = (src, alt, attrs = {}) => el('img', {src, alt, ...attrs});
export const table = (head, rows, numericCols = [], attrs = {}) => el('div', {class: 'hg-scroll'}, el('table', {class: 'hg-table', ...attrs},
  el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', {class: numericCols.includes(i) ? 'num' : ''}, h)))),
  el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((c, i) => el('td', {class: numericCols.includes(i) ? 'num' : ''}, c)))))));
// Per-tab drafts of half-filled forms, so a reload or Back keeps what was typed.
export const draft = {
  get: k => { try { return JSON.parse(sessionStorage.getItem('homegrid:' + k) || 'null'); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem('homegrid:' + k, JSON.stringify(v)); } catch { /* storage unavailable: the draft lives only in memory */ } },
  clear: k => { try { sessionStorage.removeItem('homegrid:' + k); } catch { /* nothing stored */ } }
};
