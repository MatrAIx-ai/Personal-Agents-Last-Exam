import {mount, el, textBlock} from '/shared/client.js';
// App-owned Homegrid account portal for one household: an overview that opens on the bill, billing and
// payments with statements, usage history, services and moving, outages and alerts, notices and settings.
// All data comes from the Agent MCP tools through the Host; writes go through the shared versioned write
// (`ui.perform`, or the shared form for simple confirmations), so stale versions and retries behave as in
// every other App. The shell's list call only supplies the version; this controller renders its own pages.

// ---- Styles: constructed, so they stay inside this package under the Host's `style-src 'self'` ----
const CSS = `
body[data-app=homegrid]{--hg-ok:#1f7a4d;--hg-ok-bg:#e7f5ee;--hg-warn:#8a5a00;--hg-warn-bg:#fff4d6;--hg-bad:#b3261e;--hg-bad-bg:#fdeceb;--hg-info-bg:#edf3ff;--hg-ink:#253144}
body[data-app=homegrid][data-layout=page] .collection{display:none}
body[data-app=homegrid][data-layout=page] .workspace{grid-template-columns:minmax(0,1fr)}
body[data-app=homegrid] .workspace{grid-template-columns:minmax(300px,36%) minmax(0,1fr)}
body[data-app=homegrid] .detail .hg-page{padding:24px 28px 48px;max-width:1120px;display:flex;flex-direction:column;gap:20px}
.hg-page h2{font-size:24px}.hg-page h3{font-size:15px;margin-bottom:8px}.hg-sub{color:var(--muted);font-size:13px}
.hg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
.hg-card{border:1px solid var(--line);border-radius:12px;padding:18px;background:#fff;display:flex;flex-direction:column;gap:10px;min-width:0}
.hg-card.hg-hero{background:#f7f9fd}
.hg-big{font-size:34px;font-weight:700;letter-spacing:-.03em;line-height:1.1}
.hg-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.hg-row.hg-between{justify-content:space-between}
.hg-chip{display:inline-block;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;background:#eef1f6;color:#4b5669}
.hg-chip.ok{background:var(--hg-ok-bg);color:var(--hg-ok)}.hg-chip.warn{background:var(--hg-warn-bg);color:var(--hg-warn)}.hg-chip.bad{background:var(--hg-bad-bg);color:var(--hg-bad)}.hg-chip.info{background:var(--hg-info-bg);color:var(--accent)}
.hg-alert{border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:4px;border:1px solid transparent}
.hg-alert.bad{background:var(--hg-bad-bg);border-color:#f3c3bf}.hg-alert.warn{background:var(--hg-warn-bg);border-color:#f0dc9f}.hg-alert.info{background:var(--hg-info-bg);border-color:#cfdcf5}.hg-alert.ok{background:var(--hg-ok-bg);border-color:#bfe3cf}
.hg-flash{border-radius:10px;padding:10px 14px;font-weight:600}.hg-flash.ok{background:var(--hg-ok-bg);color:var(--hg-ok)}.hg-flash.error{background:var(--hg-bad-bg);color:var(--hg-bad)}
.hg-table{width:100%;border-collapse:collapse;font-size:13px}.hg-table th{text-align:left;font-weight:600;color:var(--muted);padding:8px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
.hg-table td{padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top}.hg-table td.num,.hg-table th.num{text-align:right;white-space:nowrap}
.hg-scroll{overflow-x:auto;min-width:0}.hg-scroll .hg-table{min-width:560px}.hg-table td,.hg-table th,.hg-chip{overflow-wrap:normal;word-break:normal}.hg-chip{white-space:nowrap}
.hg-lines{display:flex;flex-direction:column}.hg-line{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px dashed var(--line)}.hg-line.total{font-weight:700;border-bottom:0;border-top:2px solid var(--hg-ink);margin-top:4px;padding-top:9px}
.hg-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;align-items:end}
.hg-form label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:#4b5669}
.hg-check{flex-direction:row!important;align-items:center;gap:8px!important;font-weight:500!important}.hg-check input{width:auto}
.hg-tabs{display:flex;flex-wrap:wrap;gap:6px}.hg-tabs button{border-radius:999px;padding:6px 12px;font-size:12px}.hg-tabs button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
.hg-chart{display:flex;align-items:flex-end;gap:6px;height:220px;padding:8px 4px 0;border-bottom:1px solid #cfd6e2;min-width:520px}
.hg-month{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end;min-width:22px}
.hg-bars{display:flex;align-items:flex-end;gap:2px;height:100%;width:100%;justify-content:center}
.hg-bar{width:45%;max-width:18px;border-radius:4px 4px 0 0;background:var(--accent)}.hg-bar.prev{background:#c7d3e8}.hg-bar.latest{background:#1d4fa3}
.hg-axis{display:flex;gap:6px;min-width:520px;padding:4px 4px 0}
.hg-mini .hg-chart,.hg-mini .hg-axis{min-width:0;gap:3px}.hg-mini .hg-month,.hg-mini .hg-axis span{min-width:0}.hg-mini .hg-chart{height:160px}.hg-axis span{flex:1;text-align:center;font-size:11px;color:var(--muted);min-width:22px}
.hg-legend{display:flex;gap:14px;font-size:12px;color:var(--muted)}.hg-key{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;background:var(--accent)}.hg-key.prev{background:#c7d3e8}
.hg-slots{display:flex;flex-direction:column;gap:10px}.hg-slotday{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.hg-slotday strong{min-width:120px}
.hg-notice{display:flex;gap:10px;align-items:flex-start}.hg-dot{width:8px;height:8px;border-radius:50%;background:var(--accent);margin-top:6px;flex:none}.hg-dot.read{background:transparent;border:1px solid #c4ccd8}
.record.hg-unread .record-title{font-weight:700}
body[data-app=homegrid] .hg-filter{display:flex;flex-wrap:wrap;gap:6px;padding:12px 16px;border-bottom:1px solid var(--line)}
@media(max-width:760px){body[data-app=homegrid] .detail .hg-page{padding:16px}.hg-big{font-size:28px}.hg-slotday strong{min-width:0;width:100%}}
`;
try { const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; } catch { /* older browsers: shared styles only */ }

// ---- Formatting: calendar dates as written, instants in the account's time zone ----
let zone = 'UTC';
const fmt = (opts, v) => new Intl.DateTimeFormat('en-US', opts).format(v);
const day = d => (d ? fmt({weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}, new Date(String(d).slice(0, 10) + 'T12:00:00Z')) : '—');
const shortDay = d => (d ? fmt({month: 'short', day: 'numeric', timeZone: 'UTC'}, new Date(String(d).slice(0, 10) + 'T12:00:00Z')) : '—');
const monthName = (m, opts = {month: 'short'}) => fmt({...opts, timeZone: 'UTC'}, new Date(m + '-15T12:00:00Z'));
const when = t => (t ? fmt({month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone, timeZoneName: 'short'}, new Date(t)) : '—');
const clockTime = t => (t ? fmt({hour: 'numeric', minute: '2-digit', timeZone: zone}, new Date(t)) : '—');
const localDay = t => fmt({year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zone}, new Date(t)).replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2');
const money = c => (c < 0 ? '-' : '') + '$' + (Math.abs(c || 0) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const num = n => Number(n || 0).toLocaleString('en-US');
const label = s => String(s || '').replace(/_/g, ' ');
const cap = s => label(s).replace(/^./, c => c.toUpperCase());
const SLOT = {'08-12': '8 AM – 12 PM', '12-16': '12 – 4 PM', '16-20': '4 – 8 PM'};
const SERVICE = {electricity: 'Electricity', water: 'Water', internet: 'Internet'};
const UNIT = {electricity: 'kWh', water: 'gal'};
const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number), t = y * 12 + mo - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// ---- Page state (transient UI state only; business data always comes from the tools) ----
const view = {
  flash: null, // {section, kind, text}
  bill: null, statement: null, payForm: false,
  usage: {service: 'electricity', months: 12, mode: 'usage', premise: null},
  wizard: null, found: [], preview: null, picker: null,
  notices: {filter: null, chosen: null}, plans: {}, all: {bills: false, payments: false}
};
const methodName = (ui, id) => { const m = (ui.aux.account.payment_methods || []).find(x => x.payment_method_id === id); return m ? `${m.label} ••${m.last4}` : id || '—'; };
const premises = ui => ui.aux.places;
const address = (ui, id) => ([...premises(ui), ...view.found].find(p => p.premise_id === id) || {}).address || id;
const chip = (text, tone = '') => el('span', {class: 'hg-chip ' + tone}, text);
const card = (...children) => el('section', {class: 'hg-card'}, ...children);
const page = (...children) => el('div', {class: 'hg-page'}, ...children.flat());
const button = (text, onclick, primary = false, attrs = {}) => el('button', {type: 'button', class: primary ? 'primary' : '', onclick, ...attrs}, text);
const go = (ui, section) => { view.flash = null; ui.navigate(section).catch(ui.error); };
const rerender = ui => ui.navigate(ui.section).catch(ui.error);
let flashes = 0;
const say = (section, kind, text) => { view.flash = {section, kind, text, seq: ++flashes}; document.body.dataset.messages = String(flashes); };
function flash(ui) { const f = view.flash; return f && f.section === ui.section ? el('div', {class: 'hg-flash ' + f.kind, role: f.kind === 'error' ? 'alert' : 'status', 'data-seq': String(f.seq)}, f.text) : null; }
// Runs a write or read for the current page and shows its outcome there.
async function run(ui, fn, ok) {
  const section = ui.section;
  try { const r = await fn(); say(section, 'ok', typeof ok === 'function' ? ok(r) : ok); }
  catch (e) { say(section, 'error', e.code === 'stale_version' ? 'Something on this account changed since the page loaded. Select Refresh, then try again.' : e.message); }
  await ui.navigate(section);
}
const write = (ui, tool, args) => ui.perform(tool, args);
const input = (attrs, value) => { const n = el('input', attrs); if (value != null) n.value = value; return n; };
const select = (options, value, attrs = {}) => { const n = el('select', attrs, ...options.map(([v, t]) => el('option', {value: v}, t))); if (value != null) n.value = value; return n; };
const field = (text, control) => el('label', {}, text, control);
const table = (head, rows, numeric = []) => el('div', {class: 'hg-scroll'}, el('table', {class: 'hg-table'},
  el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', {class: numeric.includes(i) ? 'num' : ''}, h)))),
  el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((c, i) => el('td', {class: numeric.includes(i) ? 'num' : ''}, c)))))));

// ---- Loading ----
async function load(ui) {
  const call = async (name, args = {}) => (ui.has(name) ? ui.call(name, args) : {});
  const account = (await call('homegrid.account.get')).account || {premises: [], payment_methods: []};
  const [services, orders, equipment, bills, payments, notes, prefs] = await Promise.all([
    call('homegrid.services.list'), call('homegrid.orders.list'), call('homegrid.equipment.list'), call('homegrid.bills.list'),
    call('homegrid.payments.list'), call('homegrid.notifications.list'), call('homegrid.preferences.get')]);
  zone = prefs.preferences?.time_zone || zone;
  // Every premise the account has a record at: current ones from the account, earlier or upcoming ones from
  // services, orders and bills (looked up by address through premises.search when not on the account).
  const places = [...account.premises], known = new Set(places.map(p => p.premise_id));
  const ids = new Set([...(services.services || []), ...(orders.orders || []), ...(bills.bills || [])].map(x => x.premise_id).filter(id => !known.has(id)));
  if (ids.size && ui.has('homegrid.premises.search')) for (const p of (await call('homegrid.premises.search', {query: ''})).premises || []) if (ids.has(p.premise_id)) { places.push(p); known.add(p.premise_id); }
  const outages = [], advisories = [];
  for (const p of places) {
    for (const o of (await call('homegrid.outages.list', {premise_id: p.premise_id})).outages || []) if (!outages.some(x => x.outage_id === o.outage_id)) outages.push({...o, premise_id: p.premise_id});
    for (const a of (await call('homegrid.advisories.list', {premise_id: p.premise_id})).advisories || []) if (!advisories.some(x => x.advisory_id === a.advisory_id) && a.covers_premise) advisories.push({...a, premise_id: p.premise_id});
  }
  // Plan names for the services shown (plans.list per premise and service type).
  for (const s of services.services || []) {
    const key = s.premise_id + '|' + s.service_type;
    if (view.plans[key] || !ui.has('homegrid.plans.list')) continue;
    try { view.plans[key] = (await call('homegrid.plans.list', {premise_id: s.premise_id, service_type: s.service_type})).plans || []; } catch { view.plans[key] = []; }
  }
  return {account, places, services: services.services || [], orders: orders.orders || [], equipment: equipment.equipment || [],
    bills: bills.bills || [], payments: payments.payments || [], arrangements: payments.arrangements || [], autopay: payments.autopay || {},
    notifications: notes.notifications || [], preferences: prefs.preferences || null, outages, advisories, as_of: services.as_of || account.as_of};
}
const planOf = s => (view.plans[s.premise_id + '|' + s.service_type] || []).find(p => p.plan_id === s.plan_id);
const today = ui => localDay(ui.aux.as_of || Date.now());

// ---- Money: what is due, from the bills' own status and amounts ----
function balance(ui) {
  const unpaid = ui.aux.bills.filter(b => b.status !== 'paid');
  const due = unpaid.reduce((s, b) => s + Math.max(0, b.total_cents - b.pending_cents), 0);
  const pastDue = unpaid.filter(b => b.status === 'past_due' && b.total_cents - b.pending_cents > 0);
  const next = unpaid.filter(b => b.total_cents - b.pending_cents > 0).sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const processing = ui.aux.payments.filter(p => p.status === 'pending');
  const scheduled = ui.aux.payments.filter(p => p.status === 'scheduled');
  const last = [...ui.aux.payments].filter(p => ['settled', 'pending', 'returned'].includes(p.status)).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  return {due, pastDue, next, processing, scheduled, last};
}
const latestBill = ui => [...ui.aux.bills].sort((a, b) => Date.parse(b.closed_at) - Date.parse(a.closed_at))[0];
const billTone = s => ({paid: 'ok', open: 'info', past_due: 'bad'}[s] || '');
const billStatus = s => ({paid: 'Paid', open: 'Due', past_due: 'Past due'}[s] || cap(s));

function amountDueCard(ui, {compact = false} = {}) {
  const b = balance(ui), auto = ui.aux.autopay?.payment_method_id;
  const status = b.pastDue.length ? chip('Past due', 'bad') : b.due ? chip('Due ' + shortDay(b.next.due_date), 'info') : chip('Paid up', 'ok');
  const lines = [];
  if (b.processing.length) lines.push(el('p', {class: 'hg-sub'}, `${money(b.processing.reduce((s, p) => s + p.amount_cents, 0))} in payments processing.`));
  for (const p of b.scheduled) lines.push(el('p', {class: 'hg-sub'}, `Autopay will pay ${money(p.amount_cents)} on ${day(p.scheduled_for)} from ${methodName(ui, p.payment_method_id)}.`));
  if (b.last) lines.push(el('p', {class: 'hg-sub'}, `Last payment ${money(b.last.amount_cents)} on ${shortDay(localDay(b.last.created_at))} · ${methodName(ui, b.last.payment_method_id)} · ${label(b.last.status)}`));
  return el('section', {class: 'hg-card hg-hero', 'aria-label': 'Balance'},
    el('div', {class: 'hg-row hg-between'}, el('h3', {}, 'Balance'), status),
    el('div', {class: 'hg-big', 'data-amount-due': String(b.due)}, money(b.due)),
    el('p', {}, b.due ? (b.pastDue.length ? `Past due since ${day(b.pastDue[0].due_date)}.` : `Due ${day(b.next.due_date)}.`) : 'No payment is due. Thank you.'),
    ...lines,
    el('div', {class: 'hg-row'},
      button('Pay bill', () => { view.payForm = true; view.bill = null; go(ui, 'billing'); }, true),
      auto ? chip('Autopay on · ' + methodName(ui, auto), 'ok') : (compact ? null : button('Set up autopay', () => go(ui, 'settings'))),
      b.pastDue.length && !compact ? button('Payment plan options', () => { view.bill = b.pastDue[0].bill_id; go(ui, 'billing'); }) : null));
}

// ---- Usage history: months from the bills' metered usage, compared with the same month a year earlier ----
function usageSeries(ui, premiseId, service) {
  const out = {};
  for (const b of ui.aux.bills.filter(x => x.premise_id === premiseId)) {
    const u = b.usage[`sv-${premiseId}-${service}`];
    if (!u) continue;
    const m = b.period.from.slice(0, 7), line = b.lines.find(l => l.kind === service);
    out[m] = {usage: u[UNIT[service].toLowerCase()], cost: line ? line.amount_cents : 0, days: Math.round((Date.parse(b.period.to) - Date.parse(b.period.from)) / 864e5) + 1, bill: b.bill_id};
  }
  return out;
}
const meteredPremises = ui => [...new Set(ui.aux.bills.filter(b => Object.keys(b.usage).length).map(b => b.premise_id))];
function usageChart(ui, {premiseId, service, months, mode, mini = false}) {
  const series = usageSeries(ui, premiseId, service), keys = Object.keys(series).sort();
  if (!keys.length) return el('p', {class: 'hg-sub'}, 'No metered usage at this address yet.');
  const end = keys.at(-1), shown = Array.from({length: months}, (_, i) => addMonths(end, i - months + 1)).filter(m => m >= keys[0]);
  const value = m => (series[m] ? (mode === 'cost' ? series[m].cost : series[m].usage) : null);
  const max = Math.max(1, ...shown.flatMap(m => [value(m), value(addMonths(m, -12))]).filter(v => v != null));
  const show = v => (v == null ? '—' : mode === 'cost' ? money(v) : `${num(v)} ${UNIT[service]}`);
  const bar = (v, cls, title) => { const n = el('div', {class: 'hg-bar ' + cls, title, role: 'img', 'aria-label': title}); n.style.height = (v == null ? 0 : Math.max(2, 100 * v / max)) + '%'; return n; };
  const chart = el('div', {class: 'hg-chart', 'aria-label': `${SERVICE[service]} ${mode} by month`},
    ...shown.map(m => el('div', {class: 'hg-month', 'data-month': m}, el('div', {class: 'hg-bars'},
      bar(value(addMonths(m, -12)), 'prev', `${monthName(addMonths(m, -12), {month: 'short', year: 'numeric'})}: ${show(value(addMonths(m, -12)))}`),
      bar(value(m), m === end ? 'latest' : '', `${monthName(m, {month: 'short', year: 'numeric'})}: ${show(value(m))}`)))));
  const axis = el('div', {class: 'hg-axis', 'aria-hidden': 'true'}, ...shown.map(m => el('span', {}, monthName(m) + (m.endsWith('-01') || m === shown[0] ? " '" + m.slice(2, 4) : ''))));
  const last = series[end], prior = series[addMonths(end, -12)];
  const change = prior ? Math.round(100 * (last.usage - prior.usage) / prior.usage) : null;
  const summary = el('p', {'data-usage-summary': end}, `${monthName(end, {month: 'long', year: 'numeric'})}: ${num(last.usage)} ${UNIT[service]} (${money(last.cost)}), about ${num(Math.round(last.usage / last.days))} ${UNIT[service]} a day` +
    (prior ? `; ${Math.abs(change)}% ${change <= 0 ? 'less' : 'more'} than ${monthName(addMonths(end, -12), {month: 'long', year: 'numeric'})} (${num(prior.usage)} ${UNIT[service]}).` : '.'));
  const legend = el('div', {class: 'hg-legend'}, el('span', {}, el('span', {class: 'hg-key'}), 'This period'), el('span', {}, el('span', {class: 'hg-key prev'}), 'Same month a year earlier'));
  if (mini) return el('div', {class: 'hg-mini'}, summary, chart, axis, legend);
  const rows = [...shown].reverse().filter(m => series[m]).map(m => {
    const p = series[addMonths(m, -12)];
    return [monthName(m, {month: 'long', year: 'numeric'}), `${num(series[m].usage)} ${UNIT[service]}`, p ? `${num(p.usage)} ${UNIT[service]}` : '—',
      p ? `${series[m].usage >= p.usage ? '+' : ''}${Math.round(100 * (series[m].usage - p.usage) / p.usage)}%` : '—', money(series[m].cost)];
  });
  return el('div', {class: 'hg-card'}, summary, el('div', {class: 'hg-scroll'}, chart, axis), legend,
    el('h3', {}, 'Monthly detail'), table(['Month', 'Usage', 'A year earlier', 'Change', 'Charge'], rows, [1, 2, 3, 4]));
}

// ---- Alerts: what needs attention now ----
function alerts(ui) {
  const a = ui.aux, out = [];
  for (const v of a.advisories.filter(x => ['in_effect', 'upcoming'].includes(x.status))) {
    const latest = v.versions.at(-1), health = ['boil_water', 'do_not_drink'].includes(v.kind);
    out.push(el('div', {class: 'hg-alert ' + (health ? 'bad' : 'warn'), 'data-alert': v.advisory_id},
      el('strong', {}, `${cap(v.kind)} ${v.status === 'upcoming' ? 'planned' : 'in effect'} · ${address(ui, v.premise_id)}`),
      el('span', {}, `${v.status === 'upcoming' ? 'From ' + when(latest.effective_from) + (latest.planned_end ? ' to ' + clockTime(latest.planned_end) : '') : 'Since ' + when(latest.effective_from)}. ${latest.instructions}`)));
  }
  for (const o of a.outages.filter(x => x.status !== 'restored')) out.push(el('div', {class: 'hg-alert bad', 'data-alert': o.outage_id},
    el('strong', {}, `${SERVICE[o.service_type]} outage · ${address(ui, o.premise_id)}`),
    el('span', {}, `${o.cause ? cap(o.cause) + '. ' : ''}${o.etr ? 'Estimated restoration ' + when(o.etr) + '.' : 'No restoration estimate yet.'}`)));
  const b = balance(ui);
  if (b.pastDue.length) out.push(el('div', {class: 'hg-alert bad'}, el('strong', {}, `${money(b.pastDue.reduce((s, x) => s + x.total_cents - x.pending_cents, 0))} is past due`),
    el('span', {}, 'Pay now or ask for a payment plan to avoid a late fee on your next bill.')));
  for (const ap of a.orders.flatMap(o => o.appointments.filter(x => x.status === 'booked').map(x => ({...x, order: o})))) out.push(el('div', {class: 'hg-alert info'},
    el('strong', {}, `Internet installation ${day(ap.date)}, ${SLOT[ap.slot]}`), el('span', {}, `A technician visits ${address(ui, ap.order.premise_id)}. Changes within 24 hours of the window cost $25.00.`)));
  const due = a.equipment.filter(e => e.status === 'return_due');
  for (const e of due) out.push(el('div', {class: 'hg-alert warn'}, el('strong', {}, `Return your ${e.kind} by ${day(e.return_due)}`),
    el('span', {}, `From ${address(ui, e.premise_id)}. Unreturned equipment is charged on a later bill.`)));
  return out;
}

// ---- Pages ----
function overview(ui) {
  // Laid out like the provider's account home: a greeting, then Balance beside Your plan, then what needs attention.
  const a = ui.aux, acc = a.account, unread = a.notifications.filter(n => !n.acknowledged_at).length, metered = meteredPremises(ui);
  const open = a.orders.filter(o => o.status === 'scheduled');
  const live = a.services.filter(s => ['active', 'pending_start', 'pending_stop', 'install_failed'].includes(s.status));
  const list = alerts(ui), byPlace = {};
  for (const s of live) (byPlace[s.premise_id] = byPlace[s.premise_id] || []).push(s);
  const plan = el('section', {class: 'hg-card', 'aria-label': 'Your plan'}, el('div', {class: 'hg-row hg-between'}, el('h3', {}, 'Your plan'), button('Manage plan', () => go(ui, 'services'))),
    ...Object.entries(byPlace).map(([id, ss]) => el('div', {class: 'hg-lines'}, el('strong', {}, address(ui, id)), ...ss.map(s => el('div', {class: 'hg-line', 'data-plan': s.service_id},
      el('span', {}, `${SERVICE[s.service_type]} · ${planOf(s)?.name || label(s.plan_id)}${planOf(s)?.speed_mbps ? ` (${planOf(s).speed_mbps} Mbps)` : ''}${planOf(s)?.monthly_cents ? ` · ${money(planOf(s).monthly_cents)}/mo` : ''}`),
      chip(cap(s.status) + (s.stop_date ? ' until ' + shortDay(s.stop_date) : s.status === 'pending_start' && s.start_date ? ' from ' + shortDay(s.start_date) : ''), s.status === 'active' ? 'ok' : 'info'))))),
    el('div', {class: 'hg-row'}, button('Move', () => { view.wizard = {type: 'transfer'}; go(ui, 'services'); }), button('Outages & alerts', () => go(ui, 'outages'))));
  return page(
    el('div', {}, el('h2', {}, `Good to see you again, ${String(acc.name || '').split(' ')[0] || 'there'}`), el('p', {}, 'Take a look at your account.'),
      el('p', {class: 'hg-sub'}, `Account ${acc.account_id} · as of ${when(a.as_of)}`)),
    el('div', {class: 'hg-grid'}, amountDueCard(ui, {compact: true}), plan),
    list.length ? el('section', {'aria-label': 'Alerts', class: 'hg-grid'}, ...list) : el('div', {class: 'hg-alert ok'}, el('strong', {}, 'No outages or alerts at your addresses.')),
    open.length ? card(el('h3', {}, 'Open orders'), table(['Order', 'Address', 'Date', 'Status'], open.map(o => [`${cap(o.type)} ${label(o.service_type)}`, address(ui, o.premise_id),
      o.date ? day(o.date) : o.appointments.find(x => x.status === 'booked') ? day(o.appointments.find(x => x.status === 'booked').date) : 'Window not booked', cap(o.status)]))) : null,
    card(el('div', {class: 'hg-row hg-between'}, el('h3', {}, 'Electricity use'), button('View usage', () => go(ui, 'usage'))),
      metered.length ? usageChart(ui, {premiseId: metered.at(-1), service: 'electricity', months: 12, mode: 'usage', mini: true}) : el('p', {class: 'hg-sub'}, 'No usage yet.')),
    unread ? el('div', {class: 'hg-alert info'}, el('strong', {}, `${unread} unread notice${unread === 1 ? '' : 's'}`), button('Open notices', () => { view.notices.filter = 'unread'; go(ui, 'notices'); })) : null);
}

function payForm(ui) {
  const b = balance(ui), methods = ui.aux.account.payment_methods || [];
  const amount = input({type: 'number', min: '0.01', step: '0.01', 'data-pay': 'amount', required: true}, b.due ? (b.due / 100).toFixed(2) : '');
  const method = select(methods.map(m => [m.payment_method_id, `${m.label} ••${m.last4}`]), methods[0]?.payment_method_id, {'data-pay': 'method'});
  const submit = button('Pay ' + (b.due ? money(b.due) : 'now'), () => {
    const cents = Math.round(Number(amount.value) * 100);
    if (!(cents > 0)) { say('billing', 'error', 'Enter an amount greater than $0.00.'); rerender(ui); return; }
    view.payForm = false;
    run(ui, () => write(ui, 'homegrid.payments.make', {amount_cents: cents, payment_method_id: method.value}),
      r => `Payment of ${money(cents)} from ${methodName(ui, method.value)} received (${r.payment_id}). It is pending until your bank settles it, usually within two business days.`);
  }, true, {'data-pay': 'submit'});
  amount.addEventListener('input', () => { const c = Math.round(Number(amount.value) * 100); submit.textContent = c > 0 ? 'Pay ' + money(c) : 'Pay now'; });
  return el('section', {class: 'hg-card', 'aria-label': 'Make a payment'}, el('h3', {}, 'Make a payment'),
    el('div', {class: 'hg-form'}, field('Amount (USD)', amount), field('Pay from', method)),
    el('p', {class: 'hg-sub'}, 'Payments apply to your oldest amount due first. A payment shows as pending until it settles.'),
    el('div', {class: 'hg-row'}, submit, button('Cancel', () => { view.payForm = false; rerender(ui); })));
}

function billing(ui) {
  if (view.bill) return statement(ui);
  const a = ui.aux, bills = [...a.bills].sort((x, y) => Date.parse(y.closed_at) - Date.parse(x.closed_at)), cur = bills[0];
  const q = searchText(), many = new Set(a.bills.map(b => b.premise_id)).size > 1;
  const matching = bills.filter(b => !q || [b.bill_id, b.period.from, b.period.to, billStatus(b.status), address(ui, b.premise_id)].join(' ').toLowerCase().includes(q));
  const shown = view.all.bills || q ? matching : matching.slice(0, 12);
  const more = (key, total, n) => total > n && !view.all[key] ? el('div', {class: 'hg-row'}, button(`Show all ${total}`, () => { view.all[key] = true; rerender(ui); }, false, {'data-more': key})) : null;
  const open = b => () => { view.bill = b.bill_id; view.statement = null; run(ui, async () => { view.statement = (await ui.call('homegrid.bills.get', {bill_id: b.bill_id})).bill; }, `Statement for ${shortDay(b.period.from)} – ${day(b.period.to)}.`); };
  const methods = new Map((a.account.payment_methods || []).map(m => [m.payment_method_id, `${m.label} ••${m.last4}`]));
  const allPays = [...a.payments].sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at)), pays = view.all.payments ? allPays : allPays.slice(0, 12);
  return page(
    el('div', {}, el('h2', {}, 'Billing & payments'), el('p', {class: 'hg-sub'}, `As of ${when(a.as_of)}`)), flash(ui),
    el('div', {class: 'hg-grid'}, amountDueCard(ui),
      cur ? card(el('div', {class: 'hg-row hg-between'}, el('h3', {}, 'Latest bill'), chip(billStatus(cur.status), billTone(cur.status))),
        el('p', {}, `${shortDay(cur.period.from)} – ${day(cur.period.to)}${many ? ' · ' + address(ui, cur.premise_id) : ''}`),
        el('div', {class: 'hg-lines'}, ...cur.lines.map(l => el('div', {class: 'hg-line'}, el('span', {}, lineName(l)), el('strong', {}, money(l.amount_cents)))),
          el('div', {class: 'hg-line total'}, el('span', {}, 'Total'), el('span', {}, money(cur.total_cents)))),
        el('div', {class: 'hg-row'}, button('View statement', open(cur)))) : null),
    view.payForm ? payForm(ui) : null,
    a.arrangements.length ? card(el('h3', {}, 'Payment plans'), ...a.arrangements.map(r => el('div', {},
      el('div', {class: 'hg-row hg-between'}, el('strong', {}, `Plan for the ${shortDay(bill(ui, r.bill_id)?.period.from)} – ${day(bill(ui, r.bill_id)?.period.to)} bill`), chip(cap(r.status), {active: 'info', completed: 'ok', defaulted: 'bad'}[r.status])),
      table(['Installment', 'Due', 'Amount'], r.installments.map((i, k) => [`${k + 1} of ${r.installments.length}`, day(i.due_date), money(i.amount_cents)]), [2])))) : null,
    card(el('div', {class: 'hg-row hg-between'}, el('h3', {}, 'Billing history'), el('span', {class: 'hg-sub'}, `${shown.length} of ${matching.length} statement${matching.length === 1 ? '' : 's'}`)),
      table(['Statement date', 'Service period', ...(many ? ['Address'] : []), 'Amount', 'Due', 'Status', ''], shown.map(b => [shortDay(localDay(b.closed_at)) + ', ' + b.closed_at.slice(0, 4),
        `${shortDay(b.period.from)} – ${shortDay(b.period.to)}`, ...(many ? [address(ui, b.premise_id)] : []), money(b.total_cents), day(b.due_date), chip(billStatus(b.status), billTone(b.status)),
        button('View', open(b), false, {'data-bill': b.bill_id, 'aria-label': `View statement ${shortDay(b.period.from)} to ${day(b.period.to)}`})]), [many ? 3 : 2]), more('bills', matching.length, shown.length)),
    card(el('h3', {}, 'Payment activity'), table(['Date', 'Amount', 'Method', 'Type', 'Status'], pays.map(p => [p.status === 'scheduled' ? day(p.scheduled_for) : shortDay(localDay(p.created_at)) + ', ' + localDay(p.created_at).slice(0, 4),
      money(p.amount_cents), methods.get(p.payment_method_id) || p.payment_method_id, p.autopay_bill_id ? 'Autopay' : 'One-time',
      chip(cap(p.status), {settled: 'ok', pending: 'info', scheduled: 'info', returned: 'bad', skipped: '', cancelled: ''}[p.status])]), [1]), more('payments', allPays.length, pays.length)));
}
const bill = (ui, id) => ui.aux.bills.find(b => b.bill_id === id);
function lineName(l) {
  const m = /^(electricity|water) (\d+) (kwh|gal)$/.exec(l.description);
  if (m) return `${SERVICE[m[1]]} · ${num(m[2])} ${UNIT[m[1]]}`;
  if (l.kind === 'internet') return 'Internet · ' + l.description;
  return cap(l.kind) + ' · ' + l.description;
}
function statement(ui) {
  const b = view.statement && view.statement.bill_id === view.bill ? view.statement : bill(ui, view.bill);
  if (!b) { view.bill = null; return billing(ui); }
  const listed = bill(ui, b.bill_id) || b, owed = Math.max(0, b.total_cents - (listed.pending_cents || 0));
  const groups = [['Electricity', l => l.kind === 'electricity'], ['Water', l => l.kind === 'water'], ['Internet', l => l.kind === 'internet'], ['Fees, credits and adjustments', l => !['electricity', 'water', 'internet'].includes(l.kind)]];
  const prev = Object.fromEntries(Object.keys(UNIT).map(s => [s, usageSeries(ui, b.premise_id, s)[addMonths(b.period.from.slice(0, 7), -12)]]));
  return page(
    el('div', {class: 'hg-row'}, button('← Billing history', () => { view.bill = null; view.statement = null; go(ui, 'billing'); })), flash(ui),
    el('div', {}, el('p', {class: 'hg-sub'}, 'Statement'), el('h2', {}, `${day(b.period.from)} – ${day(b.period.to)}`),
      el('p', {class: 'hg-sub'}, `${ui.aux.account.name} · account ${ui.aux.account.account_id} · service address ${address(ui, b.premise_id)} · statement date ${day(localDay(b.closed_at))}`)),
    el('div', {class: 'hg-grid'},
      card(el('div', {class: 'hg-row hg-between'}, el('h3', {}, 'Account summary'), chip(billStatus(listed.status), billTone(listed.status))),
        el('div', {class: 'hg-lines'}, el('div', {class: 'hg-line'}, el('span', {}, 'Earlier bills still owed at close'), el('span', {}, money(b.prior_balance_cents || 0))),
          el('div', {class: 'hg-line'}, el('span', {}, 'Charges this period'), el('span', {}, money(b.total_cents))),
          el('div', {class: 'hg-line'}, el('span', {}, 'Paid or processing'), el('span', {}, money(listed.pending_cents || 0))),
          el('div', {class: 'hg-line total'}, el('span', {}, 'Still due on this bill'), el('span', {'data-statement-due': String(owed)}, money(owed)))),
        el('p', {class: 'hg-sub'}, `Due ${day(b.due_date)}. Each bill is paid on its own lines; the earlier balance is shown for information.`),
        el('div', {class: 'hg-row'}, owed ? button('Pay this bill', () => { view.bill = null; view.payForm = true; go(ui, 'billing'); }, true) : null,
          listed.status === 'past_due' && !ui.aux.arrangements.some(r => r.bill_id === b.bill_id) ? button('Request a payment plan', () => ui.action('homegrid.arrangements.request', {bill_id: b.bill_id, installments: 3})) : null)),
      card(el('h3', {}, 'Usage this period'), ...Object.entries(b.usage).map(([sid, u]) => {
        const s = sid.endsWith('electricity') ? 'electricity' : 'water', v = u[UNIT[s].toLowerCase()], p = prev[s];
        return el('div', {class: 'hg-line'}, el('span', {}, `${SERVICE[s]}: ${num(v)} ${UNIT[s]}`), el('span', {class: 'hg-sub'}, p ? `${num(p.usage)} ${UNIT[s]} a year earlier` : 'no year-earlier period'));
      }))),
    card(el('h3', {}, 'Charges'), ...groups.map(([name, test]) => { const ls = b.lines.filter(test); return ls.length ? el('div', {class: 'hg-lines'}, el('strong', {}, name),
      ...ls.map(l => el('div', {class: 'hg-line'}, el('span', {}, lineName(l)), el('span', {}, money(l.amount_cents))))) : null; }),
      el('div', {class: 'hg-lines'}, el('div', {class: 'hg-line total'}, el('span', {}, 'Total charges'), el('span', {}, money(b.total_cents))))));
}

function usage(ui) {
  const u = view.usage, metered = meteredPremises(ui);
  if (!u.premise || !metered.includes(u.premise)) u.premise = metered.at(-1) || null;
  const tabs = (options, value, set) => el('div', {class: 'hg-tabs', role: 'group'}, ...options.map(([v, t]) => el('button', {type: 'button', 'aria-pressed': String(v === value), onclick: () => { set(v); rerender(ui); }}, t)));
  return page(el('div', {}, el('h2', {}, 'Usage'), el('p', {class: 'hg-sub'}, 'Metered use from your bills, each month beside the same month a year earlier.')),
    el('div', {class: 'hg-row'}, tabs([['electricity', 'Electricity'], ['water', 'Water']], u.service, v => { u.service = v; }),
      tabs([[12, '12 months'], [24, '24 months']], u.months, v => { u.months = v; }), tabs([['usage', 'Usage'], ['cost', 'Cost']], u.mode, v => { u.mode = v; }),
      metered.length > 1 ? select(metered.map(id => [id, address(ui, id)]), u.premise, {'aria-label': 'Address', onchange: e => { u.premise = e.target.value; rerender(ui); }}) : null),
    u.premise ? usageChart(ui, {premiseId: u.premise, service: u.service, months: u.months, mode: u.mode}) : el('p', {}, 'No metered usage yet.'));
}

// ---- Services, moving and installation ----
function serviceCard(ui, s) {
  const plan = planOf(s), internet = s.service_type === 'internet', t = s.last_test;
  return el('section', {class: 'hg-card', 'data-service': s.service_id},
    el('div', {class: 'hg-row hg-between'}, el('h3', {}, SERVICE[s.service_type]), chip(cap(s.status), s.status === 'active' ? 'ok' : s.status === 'install_failed' ? 'bad' : 'info')),
    el('p', {}, plan ? plan.name + (plan.speed_mbps ? ` · ${plan.speed_mbps} Mbps` : '') + (plan.monthly_cents ? ` · ${money(plan.monthly_cents)}/mo` : '') : label(s.plan_id)),
    el('p', {class: 'hg-sub'}, [s.start_date && `${s.status === 'pending_start' ? 'Starts' : 'Since'} ${day(s.start_date)}`, s.stop_date && `stops ${day(s.stop_date)}`].filter(Boolean).join(' · ')),
    internet && t ? el('p', {class: 'hg-sub', 'data-last-test': t.result}, `Last connection test ${when(t.at)}: ${t.result === 'pass' ? `passed at ${t.speed_mbps} Mbps` : `failed (${label(t.reason)}${t.outage_id ? ', known outage' : ''})`}`) : null,
    el('div', {class: 'hg-row'},
      internet && s.status !== 'stopped' ? button('Test connection', () => run(ui, () => write(ui, 'homegrid.connection.run_test', {service_id: s.service_id}),
        r => r.test.result === 'pass' ? `Connection test passed at ${r.test.speed_mbps} Mbps.` : `Connection test failed: ${label(r.test.reason)}${r.test.outage_id ? ' (a known outage)' : ''}.`), false, {'data-action': 'test'}) : null,
      ['active', 'pending_stop'].includes(s.status) ? button('Report a problem', () => ui.action('homegrid.outages.report', {premise_id: s.premise_id, service_type: s.service_type})) : null,
      s.status === 'active' ? button('Stop service', () => { view.wizard = {type: 'stop', service_id: s.service_id}; view.preview = null; rerender(ui); }) : null,
      s.status === 'active' ? button('Plans', () => run(ui, async () => (await ui.call('homegrid.plans.list', {premise_id: s.premise_id, service_type: s.service_type})).plans,
        plans => `Plans at ${address(ui, s.premise_id)}: ` + plans.map(p => `${p.name}${p.monthly_cents ? ' ' + money(p.monthly_cents) + '/mo' : ''}${p.tariff ? ` (${p.tariff.per_unit_cents}¢ per ${p.tariff.unit} + ${money(p.tariff.customer_charge_cents)} a month)` : ''}`).join('; ') + '.')) : null));
}
const ORDER_TYPES = [['transfer', 'Move to a new address'], ['start', 'Start service'], ['stop', 'Stop service'], ['temporary_internet', 'Borrow a hotspot']];
function wizard(ui) {
  const w = view.wizard, a = ui.aux, at = today(ui), active = a.services.filter(s => s.status === 'active');
  const fromPremises = [...new Set(active.map(s => s.premise_id))];
  const places = [...premises(ui), ...view.found.filter(p => !premises(ui).some(x => x.premise_id === p.premise_id))];
  const tabs = el('div', {class: 'hg-tabs', role: 'group', 'aria-label': 'What do you want to do?'}, ...ORDER_TYPES.map(([t, text]) =>
    el('button', {type: 'button', 'aria-pressed': String(w.type === t), 'data-order-type': t, onclick: () => { view.wizard = {type: t}; view.preview = null; rerender(ui); }}, text)));
  // The new address: search the service territory by street, then pick a result.
  const find = () => {
    const q = input({type: 'search', placeholder: 'Street and number, e.g. 14 Linden', 'data-wizard': 'address-query'});
    const pick = select([['', view.found.length ? 'Choose an address' : 'Search first'], ...view.found.map(p => [p.premise_id, `${p.address} (${p.internet_tech === 'none' ? 'no internet' : p.internet_tech}${p.self_install ? ', self-install' : ''})`])], w.to || '', {'data-wizard': 'to'});
    pick.addEventListener('change', () => { w.to = pick.value; });
    return [field('Find the new address', el('div', {class: 'hg-row'}, q, button('Search', () => run(ui, async () => { view.found = (await ui.call('homegrid.premises.search', {query: q.value})).premises || []; return view.found; },
      r => `${r.length} address${r.length === 1 ? '' : 'es'} found.`), false, {'data-wizard': 'search'}))), field('New address', pick)];
  };
  const dateInput = (name, value) => { const n = input({type: 'date', min: at, 'data-wizard': name}, w[name] || value || ''); n.addEventListener('change', () => { w[name] = n.value; }); return n; };
  const choose = (name, options, value) => { const n = select(options, w[name] || value, {'data-wizard': name}); n.addEventListener('change', () => { w[name] = n.value; }); if (!w[name]) w[name] = n.value; return n; };
  let fields = [], args = () => ({});
  if (w.type === 'transfer') {
    const services = Object.keys(SERVICE).map(t => { const c = input({type: 'checkbox', 'data-wizard': 'service-' + t, value: t}); c.checked = !w.skip || !w.skip.includes(t); c.addEventListener('change', () => { w.skip = Object.keys(SERVICE).filter(x => !document.querySelector(`[data-wizard=service-${x}]`)?.checked); }); return el('label', {class: 'hg-check'}, c, SERVICE[t]); });
    fields = [field('Moving from', choose('from', fromPremises.map(id => [id, address(ui, id)]))), ...find(),
      field('Last day at the old address', dateInput('stop_date')), field('First day at the new address', dateInput('start_date')),
      el('fieldset', {class: 'hg-row'}, el('legend', {}, 'Services to move'), ...services)];
    args = () => ({type: 'transfer', from_premise_id: w.from, to_premise_id: w.to, stop_date: w.stop_date, start_date: w.start_date || w.stop_date,
      ...(w.skip && w.skip.length ? {services: Object.keys(SERVICE).filter(t => !w.skip.includes(t))} : {})});
  } else if (w.type === 'start') {
    fields = [field('Address', choose('premise', places.map(p => [p.premise_id, p.address]))), ...find(), field('Service', choose('service_type', Object.entries(SERVICE))),
      field('Start date (electricity and water)', dateInput('date'))];
    args = () => ({type: 'start', premise_id: w.to || w.premise, service_type: w.service_type, ...(w.date && w.service_type !== 'internet' ? {date: w.date} : {})});
  } else if (w.type === 'stop') {
    fields = [field('Service', choose('service_id', active.map(s => [s.service_id, `${SERVICE[s.service_type]} at ${address(ui, s.premise_id)}`]), w.service_id)), field('Last day of service', dateInput('date'))];
    args = () => ({type: 'stop', service_id: w.service_id, date: w.date});
  } else {
    // `to` is the address picked from a search, so the loan's last day is kept as `until`.
    fields = [field('Deliver to', choose('premise', places.filter(p => p.internet_tech !== 'none').map(p => [p.premise_id, p.address]))), ...find(),
      field('From', dateInput('from')), field('Until', dateInput('until'))];
    args = () => ({type: 'temporary_internet', premise_id: w.to || w.premise, from: w.from, to: w.until});
  }
  const review = button('Review order', () => run(ui, async () => {
    const req = args();
    for (const [k, v] of Object.entries(req)) if (v === undefined || v === '') throw Object.assign(new Error('Fill in ' + label(k) + ' first.'), {code: 'incomplete'});
    view.preview = {...(await ui.call('homegrid.orders.preview', req)), request: req};
    return view.preview;
  }, 'Review the details below, then place the order.'), true, {'data-wizard': 'review'});
  return el('section', {class: 'hg-card', 'aria-label': 'Start, stop or move service'}, el('h3', {}, 'Start, stop or move service'), tabs,
    el('div', {class: 'hg-form'}, ...fields), el('div', {class: 'hg-row'}, review, button('Close', () => { view.wizard = null; view.preview = null; rerender(ui); })),
    view.preview ? previewCard(ui, view.preview) : null);
}
function previewCard(ui, p) {
  const part = x => {
    const where = address(ui, x.premise_id), what = SERVICE[x.service_type];
    if (x.type === 'stop') return `Stop ${what.toLowerCase()} at ${where} on ${day(x.date)} (earliest ${shortDay(x.earliest)}).`;
    if (x.type === 'temporary_internet') return `Hotspot at ${where}, ${day(x.from || p.request.from)} to ${day(x.to || p.request.to)}.`;
    if (x.needs === 'technician') return `Start ${what.toLowerCase()} at ${where}: a technician installs it. ` + (x.earliest_window ? `Earliest window ${day(x.earliest_window.date)}, ${SLOT[x.earliest_window.slot]} (${x.earliest_window.free} left); book it after placing the order.` : 'No window is free in the next 30 days.');
    if (x.needs === 'self_install') return `Start ${what.toLowerCase()} at ${where} with a self-install kit, shipped to arrive by ${day(x.date)}.`;
    return `Start ${what.toLowerCase()} at ${where} on ${day(x.date)} (earliest ${shortDay(x.earliest)}).`;
  };
  const warn = Object.entries(p.warnings || {}).map(([s, w]) => w.service_gap_days ? `${SERVICE[s] || cap(s)}: ${w.service_gap_days} day${w.service_gap_days === 1 ? '' : 's'} without service between addresses.` :
    w.overlap_days ? `${SERVICE[s] || cap(s)}: billed at both addresses for ${w.overlap_days} day${w.overlap_days === 1 ? '' : 's'}.` : `${SERVICE[s] || cap(s)}: ${label(Object.keys(w)[0])}.`);
  return el('div', {class: 'hg-card hg-hero', 'data-preview': 'order'}, el('h3', {}, 'Review your order'),
    el('ul', {}, ...p.parts.map(x => el('li', {}, part(x)))),
    ...warn.map(t => el('div', {class: 'hg-alert warn', 'data-warning': ''}, t)),
    el('p', {}, `Deposit: ${p.deposit_cents ? money(p.deposit_cents) + ' on your next bill' : 'none'} · Price: ${p.price_cents ? money(p.price_cents) : 'no charge'}`),
    el('p', {class: 'hg-sub'}, `This quote is held until ${when(p.expires_at)}.`),
    el('div', {class: 'hg-row'}, button('Place order', () => run(ui, async () => { const r = await write(ui, 'homegrid.orders.create', {order_token: p.order_token}); view.preview = null; view.wizard = null; return r; },
      r => `Order placed: ${r.order_ids.length} order${r.order_ids.length === 1 ? '' : 's'}${r.transfer_id ? ' for move ' + r.transfer_id : ''}. ${p.parts.some(x => x.needs === 'technician') ? 'Choose an installation window below.' : ''}`), true, {'data-wizard': 'place'})));
}
function windowPicker(ui) {
  const k = view.picker, o = ui.aux.orders.find(x => x.order_id === k.order_id);
  if (!o) { view.picker = null; return null; }
  const appt = k.appointment_id && o.appointments.find(a => a.appointment_id === k.appointment_id);
  const days = {};
  for (const s of k.slots || []) (days[s.date] = days[s.date] || []).push(s);
  const late = appt ? (windowStart(ui, o.premise_id, appt) - Date.parse(ui.aux.as_of)) < 24 * 3600e3 : false;
  return el('section', {class: 'hg-card hg-hero', 'aria-label': 'Installation windows', 'data-picker': o.order_id},
    el('h3', {}, appt ? 'Choose a new installation window' : 'Choose an installation window'),
    el('p', {class: 'hg-sub'}, `${SERVICE[o.service_type]} at ${address(ui, o.premise_id)}. A technician arrives within the window; someone 18 or older must be home.`),
    late ? el('div', {class: 'hg-alert warn'}, 'Your current window starts within 24 hours, so changing it costs $25.00 on your next bill.') : null,
    el('div', {class: 'hg-slots'}, ...Object.entries(days).map(([d, slots]) => el('div', {class: 'hg-slotday'}, el('strong', {}, day(d)),
      ...slots.map(s => button(`${SLOT[s.slot]}${s.free ? ` · ${s.free} left` : ' · full'}`, () => run(ui, () => appt
        ? write(ui, 'homegrid.appointments.reschedule', {appointment_id: appt.appointment_id, date: s.date, slot: s.slot})
        : write(ui, 'homegrid.appointments.book', {order_id: o.order_id, date: s.date, slot: s.slot}),
      r => { view.picker = null; return `Installation booked for ${day(s.date)}, ${SLOT[s.slot]}.${r.fee_cents ? ' A ' + money(r.fee_cents) + ' change fee will appear on your next bill.' : ''}`; }),
      false, {disabled: !s.free, 'data-slot': s.date + ' ' + s.slot}))))),
    !Object.keys(days).length ? el('p', {}, 'No windows in the next two weeks.') : null,
    el('div', {class: 'hg-row'}, button('Close', () => { view.picker = null; rerender(ui); })));
}
function windowStart(ui, premiseId, a) { // the window's start in the premise's zone (the account zone is used for display)
  const guess = Date.parse(`${a.date}T${a.slot.slice(0, 2)}:00:00Z`), off = Date.parse(new Date(guess).toLocaleString('en-US', {timeZone: 'UTC'})) - Date.parse(new Date(guess).toLocaleString('en-US', {timeZone: zone}));
  return guess + off;
}
async function openPicker(ui, o, appointmentId = null) {
  const from = today(ui);
  await run(ui, async () => {
    const r = await ui.call('homegrid.appointments.slots', {premise_id: o.premise_id, from, to: addDays(from, 14), order_id: o.order_id});
    view.picker = {order_id: o.order_id, appointment_id: appointmentId, slots: r.slots};
    return r;
  }, r => r.earliest ? `Earliest free window: ${day(r.earliest)}, ${SLOT[r.earliest_slot]}.` : 'No free windows in the next two weeks.');
}
function orderCard(ui, o) {
  const open = o.status === 'scheduled', appt = o.appointments.find(x => x.status === 'booked');
  const title = o.type === 'temporary_internet' ? `Hotspot loan at ${address(ui, o.premise_id)}` : `${cap(o.type)} ${label(o.service_type)} at ${address(ui, o.premise_id)}`;
  const dates = o.temp ? `${day(o.temp.from)} – ${day(o.temp.to)}` : o.date ? day(o.date) : appt ? `${day(appt.date)}, ${SLOT[appt.slot]}` : o.needs === 'technician' ? 'Installation window not booked' : '—';
  return el('section', {class: 'hg-card', 'data-order': o.order_id},
    el('div', {class: 'hg-row hg-between'}, el('h3', {}, title), chip(cap(o.status), {scheduled: 'info', effective: 'ok', cancelled: ''}[o.status])),
    el('p', {}, dates), o.transfer_id ? el('p', {class: 'hg-sub'}, 'Part of move ' + o.transfer_id) : null,
    o.price_cents || o.deposit_cents ? el('p', {class: 'hg-sub'}, [o.price_cents && 'Price ' + money(o.price_cents), o.deposit_cents && 'Deposit ' + money(o.deposit_cents)].filter(Boolean).join(' · ')) : null,
    o.appointments.length ? el('div', {class: 'hg-lines'}, ...o.appointments.map(x => el('div', {class: 'hg-line'}, el('span', {}, `${day(x.date)}, ${SLOT[x.slot]}`), el('span', {}, cap(x.status))))) : null,
    el('details', {}, el('summary', {}, 'Order history'), ...(o.history || []).map(h => el('div', {class: 'hg-line'}, el('span', {}, when(h.at)), el('span', {}, h.action)))),
    open ? el('div', {class: 'hg-row'},
      o.needs === 'technician' && !appt ? button('Choose a window', () => openPicker(ui, o), true, {'data-action': 'book'}) : null,
      appt ? button('Change window', () => openPicker(ui, o, appt.appointment_id), false, {'data-action': 'reschedule'}) : null,
      appt ? button('Cancel window', () => ui.action('homegrid.appointments.cancel', {appointment_id: appt.appointment_id})) : null,
      o.needs !== 'technician' && o.type !== 'temporary_internet' ? button('Change date', () => ui.action('homegrid.orders.reschedule', {order_id: o.order_id, date: o.date})) : null,
      button('Cancel order', () => ui.action('homegrid.orders.cancel', {order_id: o.order_id}))) : null);
}
function services(ui) {
  const a = ui.aux, byPlace = {};
  for (const s of a.services) (byPlace[s.premise_id] = byPlace[s.premise_id] || []).push(s);
  const current = Object.entries(byPlace).filter(([, ss]) => ss.some(s => s.status !== 'stopped')), past = Object.entries(byPlace).filter(([, ss]) => ss.every(s => s.status === 'stopped'));
  const open = a.orders.filter(o => o.status === 'scheduled'), done = a.orders.filter(o => o.status !== 'scheduled').reverse();
  const gear = a.equipment.filter(e => e.status !== 'returned'), returned = a.equipment.filter(e => e.status === 'returned');
  return page(el('div', {class: 'hg-row hg-between'}, el('div', {}, el('h2', {}, 'Services & moving'), el('p', {class: 'hg-sub'}, `As of ${when(a.as_of)}`)),
    view.wizard ? null : button('Start, stop or move service', () => { view.wizard = {type: 'transfer'}; rerender(ui); }, true, {'data-action': 'wizard'})),
    flash(ui), view.wizard ? wizard(ui) : null, view.picker ? windowPicker(ui) : null,
    open.length ? el('section', {'aria-label': 'Open orders'}, el('h3', {}, 'Open orders and installations'), el('div', {class: 'hg-grid'}, ...open.map(o => orderCard(ui, o)))) : null,
    ...current.map(([id, ss]) => el('section', {'aria-label': address(ui, id)}, el('h3', {}, address(ui, id)), el('div', {class: 'hg-grid'}, ...ss.map(s => serviceCard(ui, s))))),
    gear.length ? card(el('h3', {}, 'Equipment'), table(['Equipment', 'Address', 'Status', 'Return by', ''], gear.map(e => [cap(e.kind), address(ui, e.premise_id), cap(e.status) + (e.return_method ? ` (${label(e.return_method)})` : ''),
      e.return_due ? day(e.return_due) : '—', ['return_due', 'delivered', 'in_use'].includes(e.status) && e.return_due ? button('Arrange return', () => ui.action('homegrid.equipment.schedule_return', {equipment_id: e.equipment_id})) : '']))) : null,
    past.length || done.length || returned.length ? el('details', {class: 'hg-card'}, el('summary', {}, 'Earlier addresses, completed orders and returned equipment'),
      ...past.map(([id, ss]) => el('p', {}, `${address(ui, id)}: ${ss.map(s => `${SERVICE[s.service_type]} ${shortDay(s.start_date)} – ${day(s.stop_date)}`).join(', ')}`)),
      done.length ? table(['Order', 'Address', 'Date', 'Status'], done.map(o => [`${cap(o.type)} ${label(o.service_type)}`, address(ui, o.premise_id), o.date ? day(o.date) : o.temp ? day(o.temp.from) : '—', cap(o.status)])) : null,
      ...returned.map(e => el('p', {class: 'hg-sub'}, `${cap(e.kind)} from ${address(ui, e.premise_id)} returned ${when(e.returned_at)}`))) : null);
}

// ---- Outages and alerts ----
function outages(ui) {
  const a = ui.aux, live = a.services.filter(s => ['active', 'pending_stop'].includes(s.status));
  const places = [...new Set(live.map(s => s.premise_id))];
  const where = select(places.map(id => [id, address(ui, id)]), places[0], {'data-report': 'premise'}), what = select(Object.entries(SERVICE), 'electricity', {'data-report': 'service'});
  const note = input({type: 'text', maxlength: 500, placeholder: 'What are you seeing? (optional)', 'data-report': 'note'});
  const current = alerts(ui).filter(x => x.dataset.alert);
  const hours = o => { const s = o.versions[0], r = o.versions.find(v => v.status === 'restored'); return r ? ((Date.parse(r.at) - Date.parse(s.at)) / 3600e3) : null; };
  const duration = h => (h == null ? 'ongoing' : h < 1 ? `${Math.round(h * 60)} min` : `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`);
  const past = [...a.outages].filter(o => o.status === 'restored').sort((x, y) => Date.parse(y.versions[0].at) - Date.parse(x.versions[0].at));
  const advisories = [...a.advisories].filter(v => !['in_effect', 'upcoming'].includes(v.status)).sort((x, y) => Date.parse(y.versions[0].issued_at) - Date.parse(x.versions[0].issued_at));
  return page(el('div', {}, el('h2', {}, 'Outages & alerts'), el('p', {class: 'hg-sub'}, `Your addresses as of ${when(a.as_of)}`)), flash(ui),
    current.length ? el('section', {'aria-label': 'Current outages and alerts', class: 'hg-grid'}, ...current) : el('div', {class: 'hg-alert ok'}, el('strong', {}, 'No known outages or water advisories at your addresses.'), el('span', {}, 'If something is out, report it below.')),
    ...a.outages.filter(o => o.status !== 'restored').map(o => card(el('h3', {}, `${SERVICE[o.service_type]} outage updates`),
      ...o.versions.map(v => el('div', {class: 'hg-line'}, el('span', {}, `${when(v.at)} · ${cap(v.status)}`), el('span', {}, v.etr ? 'Estimate ' + when(v.etr) : ''))))),
    places.length ? el('section', {class: 'hg-card', 'aria-label': 'Report an outage'}, el('h3', {}, 'Report an outage'),
      el('div', {class: 'hg-form'}, field('Address', where), field('Service', what), field('Details', note)),
      el('div', {class: 'hg-row'}, button('Report outage', () => run(ui, () => write(ui, 'homegrid.outages.report', {premise_id: where.value, service_type: what.value, ...(note.value ? {note: note.value} : {})}),
        r => r.outage_id ? `Thanks, your report ${r.report_id} is linked to a known outage. Restoration updates will appear here.` : `Thanks, we are investigating your report ${r.report_id}. If we find an outage, your report is linked to it.`), true, {'data-report': 'submit'}))) : null,
    card(el('h3', {}, 'Outage history'), past.length ? table(['Started', 'Service', 'Address', 'Cause', 'Duration', 'Your report'], past.map(o => [when(o.versions[0].at), SERVICE[o.service_type], address(ui, o.premise_id), cap(o.cause), duration(hours(o)), o.reports.length ? 'Reported' : '—'])) : el('p', {class: 'hg-sub'}, 'None.')),
    card(el('h3', {}, 'Water advisories and planned shutoffs'), advisories.length ? table(['Issued', 'Advisory', 'Address', 'Status', 'Instructions'], advisories.map(v => [when(v.versions[0].issued_at), cap(v.kind), address(ui, v.premise_id),
      cap(v.status) + (v.versions.length > 1 ? ' ' + shortDay(localDay(v.versions.at(-1).issued_at)) : ''), v.versions.at(-1).instructions])) : el('p', {class: 'hg-sub'}, 'None.')));
}

// ---- Notices (inbox) ----
const NOTICE_FILTERS = [['unread', 'Unread'], ['all', 'All'], ['billing', 'Billing'], ['outage', 'Outages'], ['advisory', 'Water advisories'], ['order', 'Orders'], ['appointment', 'Appointments']];
const searchText = () => (document.querySelector('input[type=search]')?.value || '').trim().toLowerCase();
function noticeList(ui) {
  const n = view.notices, all = [...ui.aux.notifications].sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at)), unread = all.filter(x => !x.acknowledged_at).length;
  if (!n.filter) n.filter = unread ? 'unread' : 'all';
  const q = searchText(), shown = all.filter(x => (n.filter === 'all' || (n.filter === 'unread' ? !x.acknowledged_at : x.type === n.filter)) && (!q || (x.title + ' ' + x.body).toLowerCase().includes(q)));
  // Like an inbox, the newest notice in the list opens until another is chosen.
  if (!n.chosen || !shown.some(x => x.notification_id === n.chosen)) n.chosen = shown[0]?.notification_id || null;
  const count = document.querySelector('.collection-count'); if (count) count.textContent = shown.length;
  const filters = el('div', {class: 'hg-filter hg-tabs', role: 'group', 'aria-label': 'Filter notices'}, ...NOTICE_FILTERS.map(([f, t]) => el('button', {type: 'button', 'aria-pressed': String(n.filter === f), 'data-filter': f,
    onclick: () => { n.filter = f; n.chosen = null; rerender(ui); }}, f === 'unread' ? `${t} (${unread})` : t)));
  const rows = shown.map(x => el('button', {type: 'button', class: 'record' + (x.acknowledged_at ? '' : ' hg-unread'), 'data-record-id': x.notification_id, 'aria-pressed': String(n.chosen === x.notification_id),
    onclick: () => { n.chosen = x.notification_id; rerender(ui); }},
    el('span', {class: 'record-title'}, el('span', {class: 'hg-notice'}, el('span', {class: 'hg-dot' + (x.acknowledged_at ? ' read' : ''), 'aria-hidden': 'true'}), x.title)),
    el('span', {class: 'record-subtitle'}, `${cap(x.type)}${x.health ? ' · health' : ''} · ${when(x.created_at)}${x.acknowledged_at ? '' : ' · unread'}`)));
  return el('div', {}, filters, ...(rows.length ? rows : [el('div', {class: 'empty'}, el('h3', {}, n.filter === 'unread' ? 'You are all caught up' : 'No notices'), el('p', {}, 'Notices about bills, orders, outages and advisories appear here.'))]));
}
function noticeDetail(ui) {
  const n = ui.aux.notifications.find(x => x.notification_id === view.notices.chosen);
  if (!n) return page(el('div', {class: 'empty'}, el('h3', {}, 'Select a notice'), el('p', {}, 'Unread notices are marked with a dot.')), flash(ui));
  return page(flash(ui), el('div', {class: 'hg-row'}, chip(cap(n.type), 'info'), n.health ? chip('Health advisory', 'bad') : null, chip(n.acknowledged_at ? 'Read' : 'Unread', n.acknowledged_at ? '' : 'warn')),
    el('h2', {}, n.title), el('p', {class: 'hg-sub'}, `${when(n.time || n.created_at)}${n.premise_id ? ' · ' + address(ui, n.premise_id) : ''}`), textBlock(n.body),
    el('p', {class: 'hg-sub'}, `Delivery: ${n.delivery === 'mail' ? 'email' : 'in this account'} · ${label(n.status)}${n.release_at ? ' · held for quiet hours until ' + when(n.release_at) : ''}${n.outcome?.code ? ' (' + label(n.outcome.code) + ')' : ''}`),
    !n.acknowledged_at ? el('div', {class: 'hg-row'}, button('Mark as read', () => run(ui, () => write(ui, 'homegrid.notifications.acknowledge', {notification_id: n.notification_id}), 'Marked as read.'), true, {'data-action': 'acknowledge'})) : null);
}

// ---- Account and settings ----
function settings(ui) {
  const a = ui.aux, acc = a.account, p = a.preferences || {types: {}}, methods = acc.payment_methods || [], auto = a.autopay?.payment_method_id || null;
  const autoMethod = select(methods.map(m => [m.payment_method_id, `${m.label} ••${m.last4}`]), auto || methods[0]?.payment_method_id, {'data-autopay': 'method'});
  const rows = Object.entries(p.types || {}).map(([t, v]) => {
    const on = input({type: 'checkbox', 'data-pref': t + '.enabled'}); on.checked = v.enabled;
    const how = select([['mail', 'Email'], ['in_app', 'In this account only']], v.delivery, {'data-pref': t + '.delivery'});
    return {t, on, how, row: [cap(t), el('label', {class: 'hg-check'}, on, 'On'), how]};
  });
  const quiet = input({type: 'checkbox', 'data-pref': 'quiet'}); quiet.checked = !!p.quiet_hours;
  const qs = input({type: 'time', 'data-pref': 'quiet.start'}, p.quiet_hours?.start || '22:00'), qe = input({type: 'time', 'data-pref': 'quiet.end'}, p.quiet_hours?.end || '07:00');
  const hDelivery = select([['mail', 'Email'], ['in_app', 'In this account only']], p.health?.delivery, {'data-pref': 'health.delivery'});
  const hBypass = input({type: 'checkbox', 'data-pref': 'health.bypass'}); hBypass.checked = !!p.health?.bypass_quiet_hours;
  const save = () => {
    // Send only what changed: preferences.update merges each setting into the current one.
    const patch = {}, types = {};
    for (const r of rows) { const v = p.types[r.t], d = {}; if (r.on.checked !== v.enabled) d.enabled = r.on.checked; if (r.how.value !== v.delivery) d.delivery = r.how.value; if (Object.keys(d).length) types[r.t] = d; }
    if (Object.keys(types).length) patch.types = types;
    const q = quiet.checked ? {start: qs.value, end: qe.value} : null;
    if (JSON.stringify(q) !== JSON.stringify(p.quiet_hours || null)) patch.quiet_hours = q;
    const h = {}; if (hDelivery.value !== p.health?.delivery) h.delivery = hDelivery.value; if (hBypass.checked !== !!p.health?.bypass_quiet_hours) h.bypass_quiet_hours = hBypass.checked;
    if (Object.keys(h).length) patch.health = h;
    if (!Object.keys(patch).length) { say('settings', 'error', 'No changes to save.'); rerender(ui); return; }
    run(ui, () => write(ui, 'homegrid.preferences.update', patch), 'Notification settings saved.');
  };
  const q = input({type: 'search', placeholder: 'Street name', 'data-lookup': 'query'});
  return page(el('div', {}, el('h2', {}, 'Account & settings')), flash(ui),
    el('div', {class: 'hg-grid'},
      card(el('h3', {}, 'Account'), el('p', {}, el('strong', {}, acc.name)), el('p', {class: 'hg-sub'}, 'Account ' + acc.account_id),
        ...acc.premises.map(x => el('p', {}, `${x.address} · ${x.internet_tech === 'none' ? 'no internet' : x.internet_tech + ' internet'}${x.self_install ? ', self-install' : ''}`))),
      card(el('h3', {}, 'Payment methods'), ...methods.map(m => el('div', {class: 'hg-line'}, el('span', {}, `${m.label} ••${m.last4}`), m.payment_method_id === auto ? chip('Autopay', 'ok') : el('span'))),
        el('h3', {}, 'Autopay'), el('p', {}, auto ? `On: each bill is paid on its due date from ${methodName(ui, auto)}.` : 'Off: you pay each bill yourself.'),
        el('div', {class: 'hg-form'}, field('Pay from', autoMethod)),
        el('div', {class: 'hg-row'}, button(auto ? 'Change autopay' : 'Turn on autopay', () => run(ui, () => write(ui, 'homegrid.autopay.set', {payment_method_id: autoMethod.value}), `Autopay is on with ${methodName(ui, autoMethod.value)}.`), true, {'data-autopay': 'on'}),
          auto ? button('Turn off autopay', () => run(ui, () => write(ui, 'homegrid.autopay.set', {payment_method_id: null}), 'Autopay is off. Scheduled autopay payments are cancelled.'), false, {'data-autopay': 'off'}) : null))),
    el('section', {class: 'hg-card', 'aria-label': 'Notification settings'}, el('h3', {}, 'Notifications'), el('p', {class: 'hg-sub'}, `Times are ${p.time_zone}.`),
      table(['Notices about', 'Send', 'How'], rows.map(r => r.row)),
      el('div', {class: 'hg-form'}, el('label', {class: 'hg-check'}, quiet, 'Quiet hours (hold notices overnight)'), field('From', qs), field('Until', qe)),
      el('div', {class: 'hg-form'}, field('Boil-water and do-not-drink advisories', hDelivery), el('label', {class: 'hg-check'}, hBypass, 'Send these even during quiet hours')),
      el('div', {class: 'hg-row'}, button('Save notification settings', save, true, {'data-pref': 'save'}))),
    card(el('h3', {}, 'Look up an address'), el('div', {class: 'hg-row'}, q, button('Search', () => run(ui, async () => (await ui.call('homegrid.premises.search', {query: q.value})).premises,
      r => r.length ? r.map(x => `${x.address}: ${x.internet_tech === 'none' ? 'no internet' : x.internet_tech + ' internet'}${x.self_install ? ', self-install' : ''}`).join('; ') : 'No address matches.')))));
}

// ---- Shell wiring ----
const SECTIONS = {
  home: {label: 'Overview', symbol: '⌂', render: overview},
  billing: {label: 'Billing & payments', symbol: '$', render: billing, badge: ui => balance(ui).pastDue.length ? 'past due' : ''},
  usage: {label: 'Usage', symbol: '▥', render: usage},
  services: {label: 'Services & moving', symbol: '⇄', render: services, badge: ui => { const n = ui.aux.orders.filter(o => o.status === 'scheduled').length; return n ? `${n} open` : ''; }},
  outages: {label: 'Outages & alerts', symbol: '⚠', render: outages, badge: ui => { const n = alerts(ui).filter(x => x.dataset.alert).length; return n ? String(n) : ''; }},
  notices: {label: 'Notices', symbol: '✉', split: true, render: noticeDetail, list: noticeList, badge: ui => { const n = ui.aux.notifications.filter(x => !x.acknowledged_at).length; return n ? `${n} unread` : ''; }},
  settings: {label: 'Account & settings', symbol: '⚙', render: settings}
};
// Readable choices for the shared confirmation forms (no raw IDs to type).
function choices(name, ui) {
  const a = ui.aux;
  if (!a.account) return {};
  const key = name.split('.').pop();
  if (key === 'payment_method_id') return {options: (a.account.payment_methods || []).map(m => ({value: m.payment_method_id, label: `${m.label} ••${m.last4}`})), emptyLabel: 'Off'};
  if (key === 'premise_id') return {options: premises(ui).map(p => ({value: p.premise_id, label: p.address}))};
  if (key === 'appointment_id') return {options: a.orders.flatMap(o => o.appointments.filter(x => x.status === 'booked').map(x => ({value: x.appointment_id, label: `${day(x.date)}, ${SLOT[x.slot]} · ${address(ui, o.premise_id)}`})))};
  if (key === 'order_id') return {options: a.orders.filter(o => o.status === 'scheduled').map(o => ({value: o.order_id, label: `${cap(o.type)} ${label(o.service_type)} at ${address(ui, o.premise_id)}`}))};
  if (key === 'equipment_id') return {options: a.equipment.filter(e => e.status !== 'returned').map(e => ({value: e.equipment_id, label: `${cap(e.kind)} at ${address(ui, e.premise_id)}`}))};
  if (key === 'bill_id') return {options: a.bills.filter(b => b.status !== 'paid').map(b => ({value: b.bill_id, label: `${shortDay(b.period.from)} – ${day(b.period.to)} · ${money(b.total_cents)}`}))};
  if (key === 'method') return {options: [{value: 'dropoff', label: 'Drop off at a store'}, {value: 'prepaid_label', label: 'Ship it with a prepaid label'}]};
  if (key === 'installments') return {options: [2, 3, 4, 5, 6].map(n => ({value: String(n), label: `${n} monthly payments`}))};
  if (key === 'slot') return {options: Object.entries(SLOT).map(([value, l]) => ({value, label: l}))};
  if (key === 'date') return {placeholder: 'YYYY-MM-DD', help: 'A business day on or after the earliest date.'};
  if (key === 'note') return {placeholder: 'What are you seeing? (optional)'};
  return {};
}

mount({
  id: 'homegrid', title: 'Homegrid', description: 'Your utilities and home internet: bills, usage, services, moving, outages and notices.',
  symbol: '⌂', searchLabel: 'Search notices and bills', initialSection: 'home',
  // The list call supplies the version for writes; pages are rendered from `load`.
  list: 'homegrid.account.get', collection: 'none', listArgs: {}, get: 'homegrid.account.get', item: 'account',
  heading: () => 'Homegrid account', subtitle: () => '',
  load,
  sections: ui => Object.entries(SECTIONS).map(([id, s]) => ({id, label: s.label + (ui.aux.account && s.badge && s.badge(ui) ? ` · ${s.badge(ui)}` : ''), symbol: s.symbol, count: false})),
  renderList: (shown, ui) => {
    const s = SECTIONS[ui.section];
    document.body.dataset.layout = s && s.split ? 'split' : 'page';
    return ui.aux.account && s && s.list ? s.list(ui) : el('div');
  },
  emptyView: ui => (ui.aux.account ? (SECTIONS[ui.section] || SECTIONS.home).render(ui) : el('div', {class: 'empty'}, el('h3', {}, 'Loading your account'))),
  field: choices,
  labels: {payment_method_id: 'Payment method', premise_id: 'Address', service_type: 'Service', appointment_id: 'Installation window', order_id: 'Order', equipment_id: 'Equipment',
    method: 'Return method', bill_id: 'Bill', installments: 'Number of payments', note: 'Details', date: 'New date'},
  actions: [
    // Simple confirmations use the shared form, opened from the page with the record filled in.
    {label: 'Report an outage', tool: 'homegrid.outages.report', hidden: true, success: 'Outage report sent.'},
    {label: 'Cancel installation window', tool: 'homegrid.appointments.cancel', hidden: true, success: 'Installation window cancelled; the order stays open.'},
    {label: 'Change the date', tool: 'homegrid.orders.reschedule', hidden: true, success: 'Date changed.'},
    {label: 'Cancel order', tool: 'homegrid.orders.cancel', hidden: true, success: 'Order cancelled.'},
    {label: 'Arrange equipment return', tool: 'homegrid.equipment.schedule_return', hidden: true, success: 'Return arranged.'},
    {label: 'Request a payment plan', tool: 'homegrid.arrangements.request', hidden: true, success: 'Payment plan approved. Installments are listed under Billing.'}
  ],
  // Tools the page calls directly: 'homegrid.account.get' 'homegrid.services.list' 'homegrid.orders.list' 'homegrid.equipment.list'
  // 'homegrid.bills.list' 'homegrid.bills.get' 'homegrid.payments.list' 'homegrid.notifications.list' 'homegrid.preferences.get'
  // 'homegrid.outages.list' 'homegrid.advisories.list' 'homegrid.premises.search' 'homegrid.plans.list' 'homegrid.orders.preview'
  // 'homegrid.orders.create' 'homegrid.appointments.slots' 'homegrid.appointments.book' 'homegrid.appointments.reschedule'
  // 'homegrid.connection.run_test' 'homegrid.payments.make' 'homegrid.autopay.set' 'homegrid.preferences.update'
  // 'homegrid.notifications.acknowledge'
  empty: 'Nothing here yet.'
});
