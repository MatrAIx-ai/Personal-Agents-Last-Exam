import {mount, el} from '/shared/client.js';

// The customer portal of one repair shop: Estimate & repair, Appointments, and
// Invoice & payment. This file owns only presentation. Every value on the page
// was read through the same Agent MCP tools an Agent uses, every button calls
// one of them, and nothing is stored in the browser: the App's records are the
// single source of truth. The shared client supplies the connection, the
// version each write is checked against, and safe retries.
//
// The page is written for the customer. It is laid out like the documents and
// screens it stands for (see evidence/reference-comparison.md): the shop's
// name and address at the top, an estimate with its lines, subtotals and total
// and one answer per line, an invoice with the amount due and a payment, and a
// booking that goes service, day, time. Record IDs, stored instants and
// integer cents are not shown: a line is named by its description, a time is
// written as the shop's wall clock and an amount in the shop's currency. What a
// check needs to compare with the records is kept in attributes (data-line,
// data-state, data-failure, <time datetime>), not in the text.
const APP = 'auto-repair-shop';
const T = name => APP + '.' + name;

// ---- layout -----------------------------------------------------------------------
// The Host serves one stylesheet, shared by every App, and nothing else from
// this package. The rules this page needs beyond it are added here, from this
// script, scoped to this App. They are constants: no text that comes from the
// records ever reaches a style.
const B = 'body[data-app=' + APP + ']';
const STYLE = `
${B}{--accent:#1f5a96;--soft:#eef4fb;--good:#1d7a4d;--bad:#a23a2f;--hold:#8a6410;background:#f4f6f9}
${B} .tag,${B} .kicker,${B} .record-subtitle,${B} small,${B} .field small,${B} .form-error{font-size:12px}
${B} .app-shell{display:block;min-height:100vh}
${B} .app-main{background:transparent}
${B} .sidebar{flex-direction:row;flex-wrap:wrap;align-items:flex-start;gap:14px 28px;padding:22px max(24px,calc((100vw - 980px)/2 + 24px)) 0;background:#fff;border-right:0;border-bottom:1px solid var(--line)}
${B} .brand{padding:0;display:block}
${B} .brand-mark,${B} .sidebar>.actions,${B} .toolbar,${B} .detail-actions,${B} .collection-head,${B} .sidebar-foot .avatar,${B} .sidebar nav .nav-symbol,${B} .sidebar nav small{display:none}
${B} .brand h1{font-size:24px}
${B} .shop-lines{font-size:12px;color:var(--muted);margin-top:3px}
${B} .sidebar-foot{display:block;margin:0 0 0 auto;padding:0;border:0;text-align:right}
${B} .sidebar-foot strong{font-size:13px;display:block}
${B} .sidebar-foot small{font-size:12px;display:block}
${B} .sidebar-foot button{margin-top:6px;padding:3px 9px;font-size:12px;color:var(--muted)}
${B} .sidebar nav{flex-direction:row;flex-basis:100%;gap:2px;order:3}
${B} .sidebar nav button{border-radius:8px 8px 0 0;padding:11px 18px;border-bottom:3px solid transparent;font-size:13px}
${B} .sidebar nav button[aria-current=page]{background:transparent;border-bottom-color:var(--accent)}
${B} #status{display:none}
${B} #status[data-error=true]{display:block;max-width:932px;margin:14px auto 0;padding:12px 16px;border-radius:10px;font-size:13px}
${B} .workspace{display:block;min-height:0;max-width:980px;margin:0 auto;padding:22px 24px 70px}
${B} .collection,${B} .detail{border:0;background:transparent}
${B} #records{display:flex;flex-wrap:wrap;gap:10px;max-height:none;overflow:visible}
${B} #records .kicker{flex-basis:100%;margin:0}
${B} .record{flex:1 1 230px;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;border:1px solid var(--line);border-radius:10px;padding:12px 15px;background:#fff}
${B} .record[aria-pressed=true]{background:var(--soft);border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
${B} .record .state{display:block;font-size:12px;margin-top:6px;color:var(--accent);font-weight:600}
${B} .record .due{display:block;font-size:12px;margin-top:2px;color:#48556a}
${B} .detail article{padding:0;max-width:none;margin:22px 0 0}
${B} .detail article>h2{font-size:22px}
${B} .lead{margin-top:6px;font-size:14px;color:#48556a;max-width:760px}
${B} button.primary{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}
${B} button.primary:hover{background:#184a7d}
${B} button.quiet{border-color:transparent;color:var(--accent);padding:6px 8px}
${B} .panel{margin-top:16px;padding:14px 18px;border:1px solid var(--line);border-radius:12px;background:#fff}
${B} .panel>strong{display:block;font-size:14px}
${B} .panel>p{margin-top:4px;font-size:13px;color:#48556a}
${B} .panel.good{border-color:#cfe6d6;background:#f3faf5}
${B} .panel.good>strong{color:var(--good)}
${B} .panel.bad{border-color:#f0cdc6;background:#fff5f3}
${B} .panel.bad>strong{color:var(--bad)}
${B} .panel.hold{border-color:#ecdcae;background:#fffaf0}
${B} .due{display:flex;align-items:center;justify-content:space-between;gap:14px 24px;flex-wrap:wrap}
${B} .due small{display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase}
${B} .due .amount{font-size:28px;font-weight:700;letter-spacing:-.02em}
${B} .due p{flex-basis:100%;margin:0;font-size:13px;color:#48556a}
${B} .due button{padding:11px 22px}
${B} .now{margin-top:16px;padding:18px 22px;border:1px solid var(--line);border-radius:12px;background:#fff}
${B} .now-head{display:flex;gap:24px;align-items:flex-start;justify-content:space-between}
${B} .now-what{min-width:0}
${B} .now-what>strong{display:block;font-size:20px;letter-spacing:-.01em}
${B} .now-what>p{margin-top:4px;font-size:14px;color:#48556a}
${B} .now-when{flex:0 0 auto;text-align:right}
${B} .now-when>span{display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#7a8596}
${B} .now-when>strong{display:block;margin-top:2px;font-size:20px;letter-spacing:-.01em}
${B} .now-when.none>strong{font-size:14px;font-weight:500;color:#7a8596}
${B} .now .actions{margin-top:12px}
${B} .stages{display:flex;list-style:none;margin:16px 0 0;padding:0;gap:6px}
${B} .stages li{flex:1 1 0;min-width:0;padding-top:9px;border-top:4px solid #dfe5ee;font-size:12px;color:#7a8596}
${B} .stages li[data-stage=done]{border-top-color:var(--accent);color:#253144}
${B} .stages li[data-stage=current]{border-top-color:var(--hold);color:#253144;font-weight:650}
${B} .doc{margin-top:16px;padding:30px 34px 34px;border:1px solid var(--line);border-radius:12px;background:#fff}
${B} .doc-head{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap}
${B} .doc-head h3{font-size:18px}
${B} .doc-head p{font-size:12px;color:#48556a}
${B} .doc-title{text-align:right}
${B} .doc-title strong{display:block;font-size:22px;letter-spacing:.06em;color:var(--accent)}
${B} .parties{display:grid;grid-template-columns:1fr 1fr;gap:16px 32px;margin-top:22px;padding-top:18px;border-top:1px solid var(--line);font-size:12px}
${B} .parties h4,${B} .doc h4{margin:0 0 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
${B} .parties p{color:#253144}
${B} .tags{margin:16px 0 0}
${B} .tag.good{background:#e6f4ec;color:var(--good)}
${B} .tag.bad{background:#fbe9e6;color:var(--bad)}
${B} .tag.hold{background:#fbf2d9;color:var(--hold)}
${B} .revision{margin-top:26px}
${B} .revision>h3{font-size:15px}
${B} .revision>p{margin-top:4px;font-size:12px;color:#48556a}
${B} .rows{margin-top:12px;border:1px solid var(--line);border-radius:10px;overflow:hidden}
${B} .row{display:grid;grid-template-columns:minmax(0,1fr) 92px 92px 104px;gap:0 14px;padding:11px 16px;border-top:1px solid #f1f3f7;font-size:13px;align-items:start}
${B} .row:first-child{border-top:0}
${B} .row.head{background:#f3f6fa;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5d6a7e;font-weight:650}
${B} .row.group{background:#fafbfd;font-size:12px;font-weight:650;color:#48556a;grid-template-columns:1fr}
${B} .row .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
${B} .row .price{font-weight:600}
${B} .row .what>strong{display:block;font-weight:600}
${B} .row .what>span{display:block;font-size:12px;color:#5d6a7e;margin-top:2px}
${B} .row .what>span.tag{display:inline-block;margin-top:5px;margin-right:5px;color:var(--accent)}
${B} .row .what>span.tag.good{color:var(--good)}
${B} .row .what>span.tag.hold{color:var(--hold)}
${B} .row .actions{grid-column:1/-1;margin-top:9px;gap:8px}
${B} .row .actions button{padding:6px 14px;font-size:12px}
${B} .row[data-replaced=true] .what>strong,${B} .row[data-state=declined] .price{color:var(--muted)}
${B} .totals{margin:16px 0 0 auto;width:min(100%,400px);font-size:13px}
${B} .totals>div{display:flex;justify-content:space-between;gap:18px;padding:6px 0;border-bottom:1px solid #f1f3f7}
${B} .totals>div>span:last-child{font-variant-numeric:tabular-nums;white-space:nowrap}
${B} .totals .sum{font-weight:650;border-top:1px solid #cfd6e1}
${B} .totals .grand{font-weight:700;font-size:15px;border-bottom:0;border-top:2px solid #253144}
${B} .totals .sub{color:#5d6a7e;font-size:12px}
${B} .doc .note{margin-top:22px;font-size:12px;color:#5d6a7e}
${B} .history{margin-top:10px;font-size:12px}
${B} .history>div{display:grid;grid-template-columns:170px minmax(0,1fr);gap:14px;padding:8px 0;border-top:1px solid #f1f3f7}
${B} .history time{color:var(--muted)}
${B} .history .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
${B} .history.money>div{grid-template-columns:170px minmax(0,1fr) 110px}
${B} .facts{margin-top:18px;font-size:13px}
${B} .facts>div{display:grid;grid-template-columns:150px minmax(0,1fr);gap:16px;padding:8px 0;border-top:1px solid #f1f3f7}
${B} .facts>div>span:first-child{color:var(--muted)}
${B} .card{margin-top:16px;padding:18px 22px;border:1px solid var(--line);border-radius:12px;background:#fff}
${B} .card h3{font-size:15px}
${B} .card .actions{margin-top:14px;gap:8px}
${B} .step{margin-top:20px}
${B} .step>h4{margin:0 0 8px;font-size:13px}
${B} .choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}
${B} .choices.days{grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}
${B} .choices.times{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
${B} .choice{text-align:left;padding:10px 12px;border-radius:10px}
${B} .choice>strong{display:block;font-size:13px}
${B} .choice>span{display:block;font-size:12px;color:#5d6a7e;margin-top:2px}
${B} .choice[aria-pressed=true]{background:var(--soft);border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
${B} .week{margin:10px 0 4px;font-size:12px;color:var(--muted)}
${B} .field input,${B} .field select,${B} .field textarea{border:1px solid #cfd6e1;border-radius:8px;padding:9px 11px;background:#fff;width:100%;box-sizing:border-box}
${B} .field textarea{min-height:76px}
${B} .radio{display:flex;gap:8px;flex-wrap:wrap}
${B} .radio label{display:flex;align-items:center;gap:7px;border:1px solid #dce1e9;border-radius:8px;padding:8px 12px;font-size:13px;background:#fff;white-space:nowrap}
${B} .radio input{width:auto;padding:0;border:0;margin:0}
${B} .choices.days .choice>strong{white-space:nowrap}
${B} dialog .fields{margin-top:16px}
${B} dialog .choices{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
${B} dialog .choices.days{grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}
${B} dialog .choice{padding:8px 10px}
${B} dialog .choices.days .choice{padding:6px 8px}
${B} dialog .choices.days .choice>strong{font-size:12px}
${B} dialog .explain{margin-top:6px;padding-left:18px;font-size:13px;color:#253144}
${B} dialog .explain li{margin-top:4px}
${B} dialog .quick{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
${B} dialog .quick button{font-size:12px;padding:6px 10px}
${B} .empty{background:#fff;border:1px solid var(--line);border-radius:12px;margin-top:16px}
@media(max-width:760px){
${B} .sidebar{padding:16px 16px 0;gap:10px 16px}
${B} .brand h1{font-size:20px}
${B} .sidebar nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));overflow:visible}
${B} .sidebar nav button{white-space:normal;justify-content:center;text-align:center;padding:9px 4px;font-size:12px;line-height:1.3}
${B} .workspace{padding:16px 14px 56px}
${B} .record{flex-basis:100%}
${B} .doc{padding:20px 16px 24px}
${B} .doc-title{text-align:left}
${B} .parties{grid-template-columns:1fr}
${B} .row{grid-template-columns:minmax(0,1fr) auto;padding:11px 12px}
${B} .row .parts,${B} .row .labor{display:none}
${B} .row .actions button{flex:1 1 auto}
${B} .totals{width:100%}
${B} .history>div,${B} .history.money>div,${B} .facts>div{grid-template-columns:1fr;gap:2px}
${B} .history .num{text-align:left}
${B} .due button{flex:1 1 100%}
${B} .stages{flex-wrap:wrap}
${B} .stages li{flex:1 1 30%}
${B} .now-head{flex-direction:column;gap:12px}
${B} .now-when{text-align:left}
${B} .now-what>strong,${B} .now-when>strong{font-size:18px}
${B} .card{padding:16px}
${B} .choices{grid-template-columns:1fr}
${B} .choices.days{grid-template-columns:repeat(3,minmax(0,1fr))}
${B} .choices.days .choice{padding:8px 6px}
${B} .choices.days .choice>strong{font-size:12px}
${B} .choices.times{grid-template-columns:repeat(2,minmax(0,1fr))}
}`;
try {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
} catch { /* a browser without constructable stylesheets shows the shared layout as it is */ }

// ---- words --------------------------------------------------------------------------
let zone = 'UTC', currency = 'USD';
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const words = value => String(value).replace(/_/g, ' ');
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
const money = cents => new Intl.NumberFormat('en-US', {style: 'currency', currency}).format(cents / 100);
const parts = (stamp, options) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: zone, ...options}).formatToParts(new Date(stamp)).map(p => [p.type, p.value]));
// A stored instant as the shop's wall clock: "Tue, Mar 3, 2026, 10:00 AM".
function when(stamp) {
  const p = parts(stamp, {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'});
  return p.weekday + ', ' + p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod;
}
function dayOf(stamp) {
  const p = parts(stamp, {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'});
  return p.weekday + ', ' + p.month + ' ' + p.day + ', ' + p.year;
}
function clockOf(stamp) {
  const p = parts(stamp, {hour: 'numeric', minute: '2-digit'});
  return p.hour + ':' + p.minute + ' ' + p.dayPeriod;
}
// A calendar date of the shop ("2026-03-02") in words.
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateWords(date, year = true) {
  const [y, m, d] = date.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ', ' + MONTHS[m - 1] + ' ' + d + (year ? ', ' + y : '');
}
const hourWords = hhmm => { const [h, m] = hhmm.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
// The shop's calendar date of an instant, and the instant of a date and time of day at the shop.
const shopDate = stamp => { const p = parts(stamp, {year: 'numeric', month: '2-digit', day: '2-digit'}); return p.year + '-' + p.month + '-' + p.day; };
function shopInstant(date, hhmm) {
  const [y, m, d] = date.split('-').map(Number), [h, min] = hhmm.split(':').map(Number);
  const wanted = Date.UTC(y, m - 1, d, h, min);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = parts(guess, {year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
    guess += wanted - Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  }
  return new Date(guess).toISOString();
}
// Business hours in a line: "Mon to Fri 8:00 AM to 6:00 PM; Sat 9:00 AM to 1:00 PM".
function hoursWords(hours) {
  const order = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], runs = [];
  for (const day of order) {
    const h = hours.find(x => x.day === day);
    if (!h) continue;
    const text = hourWords(h.open) + ' to ' + hourWords(h.close), last = runs[runs.length - 1];
    if (last && last.text === text && order.indexOf(last.to) === order.indexOf(day) - 1) last.to = day; else runs.push({from: day, to: day, text});
  }
  const name = day => day.charAt(0) + day.slice(1).toLowerCase();
  return runs.map(r => (r.from === r.to ? name(r.from) : name(r.from) + ' to ' + name(r.to)) + ' ' + r.text).join('; ');
}
const moment = stamp => el('time', {datetime: stamp}, when(stamp));
const vehicleName = v => v.year + ' ' + v.make + ' ' + v.model;
// The number a customer quotes at the counter: the repair order's own number.
const orderNumber = id => { const digits = /(\d+)$/.exec(id); return 'RO #' + (digits ? digits[1] : id.toUpperCase()); };
const GRADES = {oem: 'New OEM part', aftermarket: 'New aftermarket part', recycled: 'Recycled part'};
const KINDS = {labor: 'Labor', sublet: 'Sublet work', fee: 'Fee'};
const kindWords = l => l.kind === 'part' ? GRADES[l.grade] || 'Part' : KINDS[l.kind] || capital(words(l.kind));
const lineLabel = l => l.description + (l.kind === 'part' && l.grade ? ' (' + (l.grade === 'oem' ? 'OEM' : l.grade) + ')' : '');
const PART_STATUS = {not_ordered: 'Part not ordered yet', ordered: 'Part ordered', backordered: 'Part on backorder', received: 'Part received'};
const ORDER_STATE = {open: 'In the shop', ready: 'Ready for pickup', released: 'Collected'};
const REASONS = {awaiting_estimate: 'Waiting for the shop\'s estimate', awaiting_authorization: 'Waiting for your answer', waiting_parts: 'Waiting for parts',
  work_in_progress: 'Work authorized', awaiting_completion: 'Waiting for the shop to finish', payment_due: 'Payment due', ready_for_pickup: 'Ready for pickup'};
const APPOINTMENT_STATE = {booked: 'Booked', checked_in: 'Checked in', cancelled: 'Cancelled', no_show: 'Missed'};
const ENTRY_LABELS = {invoice: 'Invoice issued', storage: 'Storage charged', online_payment: 'Your payment here', counter_payment: 'Your payment at the counter', deposit: 'Your deposit',
  remittance: 'Payment by', refund: 'Refund to you', reversal: 'Taken back by'};
// What a refusal is called. The sentence under it is the App's own.
const REFUSALS = {not_found: 'Not found', invalid_state: 'Not possible now', slot_unavailable: 'That time is not available', outside_hours: 'Outside business hours',
  too_late: 'Too late for that', superseded_estimate: 'This estimate was replaced', estimate_expired: 'This estimate has expired', alternative_conflict: 'Choose one of the two',
  warranty_expired: 'The warranty has ended', already_requested: 'Already requested', nothing_due: 'Nothing to pay', amount_exceeds_balance: 'More than the balance',
  permission_denied: 'Not available on this account'};

// ---- small pieces -------------------------------------------------------------------
const heading = text => el('h3', {}, text);
const note = text => el('p', {class: 'muted'}, text);
const chip = (text, tone) => el('span', {class: 'tag' + (tone ? ' ' + tone : '')}, text);
const tags = (...items) => el('div', {class: 'tags'}, ...items.filter(Boolean));
const fact = (label, ...content) => el('div', {}, el('span', {}, label), el('span', {}, ...content));
const total = (label, value, cls) => el('div', {class: cls || ''}, el('span', {}, label), el('span', {}, value));
// Children that may be absent: unlike el(), the DOM's own append would write the word "null".
const add = (parent, ...nodes) => { parent.append(...nodes.filter(Boolean)); return parent; };
const panel = (tone, title, text, attrs = {}) => el('div', {class: 'panel ' + tone, role: tone === 'bad' ? 'alert' : 'status', ...attrs}, el('strong', {}, title), text ? el('p', {}, text) : null);

// ---- what the page knows, all of it read from the App ----------------------------
const account = ui => ui.aux.account;
const policy = ui => ui.aux.policy;
const ordersFor = (ui, vehicle) => account(ui) ? account(ui).open_orders.filter(o => o.vehicle_id === vehicle.id) : [];
const appointmentsFor = (ui, vehicle) => account(ui) ? account(ui).appointments.filter(a => a.vehicle_id === vehicle.id) : [];
const serviceType = (ui, id) => policy(ui) ? policy(ui).service_types.find(t => t.id === id) : null;
const personName = (ui, person) => {
  if (person === null) return 'nobody named';
  if (person === 'account_holder') return 'you';
  const found = account(ui) && account(ui).authorized_persons.find(p => p.id === person);
  return found ? found.display_name + ' (' + found.relationship + ')' : 'a person no longer on file';
};
const payerName = p => p.kind === 'shop_warranty' ? 'The shop\'s repair warranty' : (p.name || 'A payer') + (p.reference ? ' (' + p.reference + ')' : '');
const pickupWords = (ui, pickup) => pickup ? (pickup.time ? when(pickup.time) : 'No time set') + ', collected by ' + personName(ui, pickup.person) : 'Not arranged yet';

// What the last action did, shown once at the top of the view.
let flash = null;
// The booking in progress, per vehicle.
const booking = new Map();

// Run one write, then re-read the App. A refusal is shown in the App's own words and changes nothing.
async function act(ui, vehicle, tool, args, done) {
  flash = null;
  try {
    const result = await ui.perform(T(tool), args, {refreshAfter: false});
    flash = {tone: 'good', title: 'Saved', text: done(result)};
  } catch (error) {
    flash = failure(error, 'saved');
  }
  await ui.refresh(vehicle.id);
  return flash.tone === 'good';
}
// A refusal in the App's own words; a page that was out of date; or no answer at all.
function failure(error, done) {
  if (error.code === 'stale_version') {
    return {tone: 'hold', code: error.code, title: 'This page was out of date', text: 'Something changed at the shop after this page was loaded, so nothing was ' + done
      + '. The page now shows the latest; please look again and repeat your choice if it still applies.'};
  }
  if (error.code) return {tone: 'bad', code: error.code, title: REFUSALS[error.code] || 'That did not go through', text: error.message};
  return {tone: 'bad', code: 'no_answer', title: 'No answer came back', text: error instanceof TypeError
    ? 'The request may not have arrived. Nothing is shown as ' + done + ' unless it appears below; if it does not, try again.' : error.message};
}
const flashPanel = () => flash ? panel(flash.tone, flash.title, flash.text, {'data-flash': flash.tone, ...(flash.code ? {'data-failure': flash.code} : {})}) : null;

// Part of a view that needs one more read.
function later(ui, read, render) {
  const box = el('div', {}, note('Loading…'));
  read().then(result => { if (box.isConnected) box.replaceChildren(...render(result).filter(Boolean)); }).catch(ui.error);
  return box;
}

// ---- the shop's own form sheet ---------------------------------------------------------
// One dialog, filled by whoever opens it. Its buttons are the form's own; closing it sends nothing.
const sheet = el('dialog', {class: 'sheet', 'aria-label': 'Form'});
document.body.append(sheet);
function openSheet(operation, title, ...body) {
  sheet.dataset.operation = operation;
  sheet.replaceChildren(el('h2', {}, title), ...body.filter(Boolean));
  if (!sheet.open) sheet.showModal();
}
const closeSheet = () => { if (sheet.open) sheet.close(); };
const closeButton = (label = 'Cancel') => el('button', {type: 'button', 'data-action': 'close', onclick: closeSheet}, label);
const field = (label, input, help) => el('label', {class: 'field'}, el('span', {}, label), input, help ? el('small', {}, help) : null);

// A set of buttons of which one is chosen. The page uses these in place of the browser's own drop-down
// lists, so every choice is in the page, readable at a glance and the same on every system.
function choices(name, options, value, onPick, cls = '') {
  return el('div', {class: 'choices ' + cls, role: 'group', 'data-field': name, 'data-value': value === null ? '' : String(value)}, ...options.map(o => {
    const button = el('button', {type: 'button', class: 'choice', 'data-option': String(o.value), 'aria-pressed': String(o.value === value)}, el('strong', {}, o.label), o.help ? el('span', {}, o.help) : null);
    button.addEventListener('click', () => onPick(o.value));
    return button;
  }));
}

// ---- the list: the customer's vehicles ----------------------------------------------------
function vehicleState(ui, vehicle) {
  const orders = ordersFor(ui, vehicle), booked = appointmentsFor(ui, vehicle).find(a => a.status === 'booked');
  if (ui.section === 'appointments') return booked ? 'Appointment on ' + when(booked.slot_start) : 'No appointment booked';
  if (ui.section === 'ledger') return orders.length ? orders.map(o => o.customer_due_cents ? 'You owe ' + money(o.customer_due_cents) : 'Nothing to pay now').join(' · ') : 'No invoice';
  return orders.length ? orders.map(o => o.status_reasons.map(r => REASONS[r] || capital(words(r))).join(', ') || ORDER_STATE[o.state]).join(' · ') : 'Not in the shop';
}
// The time that matters for a vehicle in the shop: since when it is ready, or the time the shop has promised.
function vehicleTime(ui, vehicle) {
  if (ui.section === 'appointments') return null;
  return ordersFor(ui, vehicle).map(o => o.state === 'ready' ? 'Ready since ' + when(o.ready_at) : o.promise_time ? 'Promised for ' + when(o.promise_time) : null).filter(Boolean).join(' · ') || null;
}
function renderList(shown, ui) {
  const fragment = document.createDocumentFragment();
  fragment.append(el('span', {class: 'kicker'}, 'Your vehicles'));
  for (const vehicle of shown) {
    fragment.append(ui.record(vehicle,
      el('span', {class: 'record-title'}, vehicleName(vehicle)),
      el('span', {class: 'record-subtitle'}, vehicle.color + ' · plate ' + vehicle.plate + ' · ' + vehicle.mileage.toLocaleString('en-US') + ' miles'),
      el('span', {class: 'state'}, vehicleState(ui, vehicle)), vehicleTime(ui, vehicle) ? el('span', {class: 'due'}, vehicleTime(ui, vehicle)) : null));
  }
  if (!shown.length) fragment.append(el('div', {class: 'empty'}, el('h3', {}, 'No vehicle on file'), el('p', {}, 'Ask the shop to add your vehicle to this account.')));
  return fragment;
}

// ---- the head of a document: the shop, the customer, the vehicle -----------------------------------
function documentHead(ui, vehicle, title, number, dated) {
  const shop = account(ui).shop, customer = account(ui).customer;
  return [
    el('div', {class: 'doc-head'},
      el('div', {}, el('h3', {}, shop.name), el('p', {}, shop.address), el('p', {}, shop.phone)),
      el('div', {class: 'doc-title'}, el('strong', {}, title), el('p', {}, number), dated ? el('p', {}, dated) : null)),
    el('div', {class: 'parties'},
      el('div', {}, el('h4', {}, 'Customer'), el('p', {}, customer.name)),
      el('div', {}, el('h4', {}, 'Vehicle'), el('p', {}, vehicleName(vehicle) + ', ' + vehicle.color.toLowerCase()), el('p', {}, 'Plate ' + vehicle.plate)))
  ];
}
// One line of an estimate or an invoice, in the columns of a repair document.
function lineRow(l, attrs, extra = [], actions = null) {
  const amount = money(l.amount_cents);
  return el('div', {class: 'row', role: 'row', ...attrs},
    el('div', {class: 'what', role: 'cell'}, el('strong', {}, l.description), el('span', {}, kindWords(l)), ...extra.filter(Boolean)),
    el('div', {class: 'num parts', role: 'cell'}, l.kind === 'part' ? amount : ''),
    el('div', {class: 'num labor', role: 'cell'}, l.kind === 'part' ? '' : amount),
    el('div', {class: 'num price', role: 'cell'}, amount),
    actions);
}
const rowsHead = () => el('div', {class: 'row head', role: 'row'}, el('div', {role: 'columnheader'}, 'Labor operation or part'), el('div', {class: 'num parts', role: 'columnheader'}, 'Parts'),
  el('div', {class: 'num labor', role: 'columnheader'}, 'Labor'), el('div', {class: 'num', role: 'columnheader'}, 'Price'));
const sum = (list, pick = l => l.amount_cents) => list.reduce((n, l) => n + pick(l), 0);
function coverageLines(l) {
  const out = l.coverage.map(c => el('span', {}, payerName(c.payer) + ': ' + (c.state === 'approved' ? 'approved ' + money(c.approved_cents) : c.state === 'pending' ? 'answer pending' : 'denied')
    + (c.reason ? '. ' + c.reason : '')));
  if (l.covered_cents) out.push(el('span', {}, 'You pay ' + money(l.customer_share_cents) + ' of this line'));
  if (l.exposed_cents) out.push(el('span', {}, money(l.exposed_cents) + ' stays with you if the pending answer is a denial'));
  return out;
}

// ---- view 1: Estimate & repair ----------------------------------------------------------------------
const DECISIONS = {authorize: 'Authorize', hold: 'Hold', decline: 'Decline', revoke: 'Withdraw authorization'};
const DECIDED = {authorize: 'authorized', hold: 'put on hold', decline: 'declined', revoke: 'withdrew your authorization of'};
const GROUPS = [
  ['pending', 'Waiting for your answer', l => l.state === 'pending'],
  ['held', 'On hold: not started, decision pending', l => l.state === 'held'],
  ['authorized', 'Authorized', l => ['authorized', 'in_progress', 'completed'].includes(l.state)],
  ['declined', 'Declined', l => l.state === 'declined']
];
const PROGRESS = {authorized: ['Not started', ''], in_progress: ['In progress', 'hold'], completed: ['Completed', 'good']};
function estimateLine(ui, vehicle, order, estimate, l, all) {
  const alternatives = l.alternative_line_ids.map(id => all.find(x => x.id === id)).filter(Boolean);
  const extra = [
    l.special_order ? chip('Special order') : null,
    PROGRESS[l.state] ? chip(PROGRESS[l.state][0], PROGRESS[l.state][1]) : null,
    l.return_parts ? chip('Replaced parts returned to you') : null,
    alternatives.length ? el('span', {}, 'Offered instead of “' + alternatives.map(lineLabel).join('”, “') + '”: only one of the two can be authorized') : null,
    ...coverageLines(l),
    l.part && l.state !== 'declined' && l.state !== 'pending' && l.state !== 'held'
      ? el('span', {}, PART_STATUS[l.part.status] + (l.part.status === 'received' || l.part.status === 'not_ordered' ? '' : l.part.eta ? ', expected ' + when(l.part.eta) : ', no arrival date yet')) : null
  ];
  let actions = null;
  if (l.open_decisions.length && order.state === 'open' && ui.has(T('authorization.submit'))) {
    actions = el('div', {class: 'actions'}, ...['authorize', 'hold', 'decline', 'revoke'].filter(d => l.open_decisions.includes(d)).map(decision => {
      const button = el('button', {type: 'button', class: decision === 'authorize' ? 'primary' : '', 'data-operation': 'authorization.submit', 'data-decision': decision,
        'aria-label': DECISIONS[decision] + ': ' + lineLabel(l)}, DECISIONS[decision]);
      button.addEventListener('click', () => act(ui, vehicle, 'authorization.submit', {id: l.estimate_id, decisions: [{line_id: l.id, decision}]}, result =>
        'You ' + DECIDED[decision] + ' “' + lineLabel(l) + '”. Your share of the authorized work is now ' + money(result.customer_share_cents)
        + (result.exposure_cents ? ', of which ' + money(result.exposure_cents) + ' depends on a payer answer that is still pending' : '')
        + (result.restocking_fee_cents ? '. A restocking fee of ' + money(result.restocking_fee_cents) + ' was charged' : '') + '.'));
      return button;
    }));
  }
  return lineRow(l, {'data-line': l.id, 'data-state': l.state, 'data-replaced': String(l.replaced)}, extra, actions);
}
function estimateBox(ui, vehicle, order, estimate, lines) {
  const mine = lines.filter(l => l.estimate_id === estimate.id), live = mine.filter(l => !l.replaced), replaced = mine.filter(l => l.replaced);
  const title = estimate.kind === 'initial' ? 'Estimate' : estimate.kind === 'supplement' ? 'Additional work found during the repair' : 'Revised estimate';
  const rows = [rowsHead()];
  for (const [id, label, test] of GROUPS) {
    const group = live.filter(test);
    if (!group.length) continue;
    rows.push(el('div', {class: 'row group', role: 'row', 'data-group': id}, el('div', {role: 'cell'}, label + ' · ' + money(sum(group)))));
    for (const l of group) rows.push(estimateLine(ui, vehicle, order, estimate, l, lines));
  }
  if (replaced.length) {
    rows.push(el('div', {class: 'row group', role: 'row', 'data-group': 'replaced'}, el('div', {role: 'cell'}, 'Replaced by the revised estimate')));
    for (const l of replaced) rows.push(lineRow(l, {'data-line': l.id, 'data-state': l.state, 'data-replaced': 'true'}));
  }
  return el('section', {class: 'revision', 'data-estimate': estimate.id},
    heading(title + ' · ' + money(estimate.total_cents)),
    el('p', {}, 'Issued ', moment(estimate.issued_at), '. ', estimate.superseded ? 'Replaced by a revised estimate.'
      : estimate.expired ? 'It expired on ' + when(estimate.valid_until) + ': a line can no longer be authorized on it.' : 'Prices are held until ' + when(estimate.valid_until) + '.',
    estimate.respond_by ? ' The shop asks for your answer by ' + when(estimate.respond_by) + (estimate.respond_by_overdue ? ', which has passed.' : '.') : ''),
    estimate.note ? el('p', {}, 'From the shop: ' + estimate.note) : null,
    el('div', {class: 'rows', role: 'table', 'aria-label': title}, ...rows));
}
// Where a repair stands, as a customer follows it: the one thing that matters now, the time the
// shop has promised (or since when the car is ready), and six stages.
const STAGES = ['Checked in', 'Estimate', 'Your answer', 'Repair', 'Ready for pickup', 'Collected'];
function standing(ui, order, estimates, live, m) {
  const count = state => live.filter(l => l.state === state).length, waiting = count('pending'), held = count('held');
  const working = count('authorized') + count('in_progress');
  let current, title, text, action = null;
  if (order.state === 'ready') {
    current = 4;
    title = 'Ready for pickup';
    text = m.customer_due_cents ? 'You owe ' + money(m.customer_due_cents) + '. The vehicle is released once it is paid.' : 'Nothing is owed. The vehicle can be collected.';
    action = 'Invoice & payment';
  } else if (!estimates.length) {
    current = 1;
    title = 'Waiting for the shop\u2019s estimate';
    text = 'Your vehicle is checked in. Nothing is charged and no work starts before you have seen and answered the estimate.';
  } else if (waiting || held) {
    current = 2;
    title = waiting ? plural(waiting, 'line') + (waiting === 1 ? ' waits' : ' wait') + ' for your answer' : plural(held, 'line') + (held === 1 ? ' is' : ' are') + ' on hold';
    const asked = estimates.filter(e => !e.superseded && e.respond_by).map(e => e.respond_by).sort()[0];
    text = (asked ? 'The shop asks for your answer by ' + when(asked) + '. ' : '') + (working ? 'The lines you have authorized go ahead meanwhile.' : 'No work starts on a line until you authorize it.');
  } else {
    current = 3;
    title = working ? (count('in_progress') ? 'Repair in progress' : 'Authorized, waiting for the shop to start') : count('completed') ? 'Work completed' : 'Nothing is authorized';
    text = working || count('completed') ? 'Every line has your answer. The shop tells you here when the vehicle is ready.' : 'Every line is declined. The shop will close the visit and invoice what is due.';
  }
  const go = action && el('button', {type: 'button', class: 'primary', 'data-go': 'ledger'}, 'Go to ' + action);
  if (go) go.addEventListener('click', () => ui.navigate('ledger').catch(ui.error));
  const key = order.state === 'ready' ? ['Ready since', when(order.ready_at)] : ['Promised for', order.promise_time ? when(order.promise_time) : 'No time promised yet'];
  return el('div', {class: 'now', 'data-now': String(current)},
    el('div', {class: 'now-head'},
      el('div', {class: 'now-what'}, el('strong', {}, title), el('p', {}, text), go ? el('div', {class: 'actions'}, go) : null),
      el('div', {class: 'now-when' + (order.state !== 'ready' && !order.promise_time ? ' none' : ''), 'data-key': key[0]}, el('span', {}, key[0]), el('strong', {}, key[1]))),
    el('ol', {class: 'stages', 'aria-label': 'Where the repair stands'}, ...STAGES.map((label, i) =>
      el('li', {'data-stage': i < current ? 'done' : i === current ? 'current' : 'todo', 'aria-current': i === current ? 'step' : false}, label))));
}
function orderDetail(ui, vehicle, result) {
  const {order, estimates, lines, fees, money: m, timeline} = result, live = lines.filter(l => !l.replaced);
  const customer = account(ui).customer, shop = account(ui).shop, waiting = live.filter(l => l.state === 'pending').length;
  const out = [];
  out.push(el('h2', {}, (estimates.length ? 'Estimate for ' : 'Repair order for ') + customer.name + '’s ' + vehicleName(vehicle)));
  out.push(el('p', {class: 'lead'}, 'Hello ' + customer.name.split(' ')[0] + ', thanks for being a customer of ' + shop.name + '. '
    + (!estimates.length ? 'Your vehicle is checked in. The estimate will appear here as soon as the shop has written it.'
      : order.state !== 'open' ? 'The work on this repair order is finished. What you authorized is listed below; the invoice is under Invoice & payment.'
        : waiting ? 'Please review the estimate below and authorize, hold or decline each line. No work starts on a line until you authorize it.'
          : 'Every line has your answer. You can change an answer until the shop starts the work on that line.')));
  out.push(flashPanel());
  out.push(standing(ui, order, estimates, live, m));
  const doc = el('div', {class: 'doc', 'data-order': order.id, 'data-state': order.state},
    ...documentHead(ui, vehicle, estimates.length ? 'ESTIMATE' : 'REPAIR ORDER', orderNumber(order.id), 'Opened ' + dayOf(order.opened_at)),
    tags(chip(ORDER_STATE[order.state], order.state === 'ready' ? 'good' : ''), ...order.status_reasons.map(r => chip(REASONS[r] || capital(words(r)), r === 'payment_due' ? 'bad' : r === 'awaiting_authorization' ? 'hold' : '')),
      order.diagnostic ? chip('Diagnosis visit') : null),
    el('div', {class: 'facts'},
      fact('Arrived', moment(order.opened_at), ' with ' + order.mileage.toLocaleString('en-US') + ' miles on the odometer'),
      fact('Your concerns', order.concerns || 'None recorded'),
      fact('Pickup', pickupWords(ui, order.pickup)),
      order.released_at ? fact('Collected', moment(order.released_at), ' by ' + personName(ui, order.released_to)) : null));
  for (const estimate of estimates) doc.append(estimateBox(ui, vehicle, order, estimate, lines));
  if (estimates.length) {
    const by = kind => sum(live.filter(l => l.kind === kind)), authorized = live.filter(l => ['authorized', 'in_progress', 'completed'].includes(l.state));
    doc.append(el('div', {class: 'totals', 'data-totals': 'estimate'},
      total('Subtotal labor', money(by('labor'))), total('Subtotal parts', money(by('part'))), by('sublet') ? total('Subtotal sublet work', money(by('sublet'))) : null,
      total('Everything on the estimate', money(sum(live)), 'sum'),
      total('Waiting for your answer', money(sum(live.filter(l => l.state === 'pending'))), 'sub'),
      total('On hold', money(sum(live.filter(l => l.state === 'held'))), 'sub'),
      total('Declined', money(sum(live.filter(l => l.state === 'declined'))), 'sub'),
      total('Authorized', money(sum(authorized)), 'sum'),
      ...fees.map(fee => total(fee.description + (fee.projected ? ' (as it stands)' : ''), fee.waived ? 'Waived' : money(fee.amount_cents))),
      m.payer_approved_cents ? total('Approved by your payers', '−' + money(m.payer_approved_cents)) : null,
      m.shop_warranty_cents ? total('Covered by the shop’s repair warranty', '−' + money(m.shop_warranty_cents)) : null,
      total('You pay', money(m.customer_share_cents), 'grand'),
      m.exposure_cents ? total('of which depends on a payer answer still pending', money(m.exposure_cents), 'sub') : null));
    if (fees.some(fee => fee.kind === 'diagnostic')) {
      const p = policy(ui).policy;
      doc.append(el('p', {class: 'note'}, 'The diagnostic fee of ' + money(p.diagnostic_fee_cents) + ' is waived when the repair work completed on this visit comes to ' + money(p.diagnostic_waiver_threshold_cents) + ' or more.'));
    }
  }
  if (policy(ui)) doc.append(el('p', {class: 'note'}, policy(ui).policy.liability_statement));
  out.push(doc);
  if (timeline.length) {
    out.push(el('div', {class: 'card', 'data-history': order.id}, heading('What has happened on this repair'),
      el('div', {class: 'history'}, ...timeline.map(entry => el('div', {'data-timeline': entry.id, 'data-kind': entry.type}, moment(entry.at), el('span', {}, entry.text))))));
  }
  return out;
}
function ordersView(vehicle, ui) {
  const orders = ordersFor(ui, vehicle), box = el('article', {'data-view': 'orders'});
  if (!orders.length) {
    add(box, el('h2', {}, vehicleName(vehicle)), flashPanel(),
      el('div', {class: 'empty'}, el('h3', {}, 'This vehicle is not in the shop'), el('p', {}, 'A repair order, with its estimate, appears here when the shop checks the vehicle in. To bring it in, book a drop-off under Appointments.')));
  }
  for (const summary of orders) box.append(later(ui, () => ui.call(T('order.get'), {id: summary.id}), result => orderDetail(ui, vehicle, result)));
  return box;
}

// ---- view 2: Appointments --------------------------------------------------------------------------
// Slots by day, the way a calendar is read: a day, then a time of day.
function daysOf(slots) {
  const days = new Map();
  for (const slot of slots) {
    const date = shopDate(slot.start);
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(slot);
  }
  return [...days.entries()].map(([date, list]) => ({date, slots: list, free: list.filter(s => s.remaining > 0).length}));
}
// A day picker and a time picker over the slots the App lists. `state` holds the chosen date and slot; `changed` redraws.
function slotPicker(slots, state, changed) {
  const days = daysOf(slots);
  if (!days.length) return [note('No drop-off time of this kind is open in the next four weeks.')];
  if (!days.some(d => d.date === state.date)) { state.date = (days.find(d => d.free) || days[0]).date; state.slot_id = null; }
  const out = [el('div', {class: 'choices days', 'data-days': ''}, ...days.map(d => {
    const button = el('button', {type: 'button', class: 'choice', 'data-day': d.date, 'aria-pressed': String(d.date === state.date)},
      el('strong', {}, dateWords(d.date, false)), el('span', {}, d.free ? plural(d.free, 'time') + ' open' : 'Full'));
    button.addEventListener('click', () => { state.date = d.date; state.slot_id = null; changed(); });
    return button;
  }))];
  const day = days.find(d => d.date === state.date);
  out.push(el('p', {class: 'week'}, 'Drop-off times on ' + dateWords(day.date) + ':'));
  out.push(el('div', {class: 'choices times', 'data-times': day.date}, ...day.slots.map(slot => {
    const button = el('button', {type: 'button', class: 'choice', 'data-slot': slot.id, 'data-remaining': String(slot.remaining), 'aria-pressed': String(slot.id === state.slot_id), disabled: slot.remaining <= 0},
      el('strong', {}, clockOf(slot.start)), el('span', {}, slot.remaining > 0 ? plural(slot.remaining, 'place') + ' left' : 'Full'));
    button.addEventListener('click', () => { state.slot_id = slot.id; changed(); });
    return button;
  })));
  return out;
}
function appointmentCard(ui, vehicle, a) {
  const type = serviceType(ui, a.service_type_id);
  const card = el('section', {class: 'card', 'data-appointment': a.id, 'data-status': a.status},
    heading((type ? type.name : 'Drop-off') + ' · ' + when(a.slot_start)),
    tags(chip(APPOINTMENT_STATE[a.status], a.status === 'booked' ? 'good' : a.status === 'no_show' ? 'bad' : ''), chip(a.stay === 'waits' ? 'You wait at the shop' : 'You leave the car')),
    el('div', {class: 'facts'},
      fact('What to look at', a.concerns),
      fact('Booked', moment(a.booked_at)),
      // The booked time and the arrival are both shown: check-in does not compare them.
      a.arrived_at ? fact('Arrived', moment(a.arrived_at)) : null,
      ...a.history.map(h => fact('Earlier time', h.slot_start ? when(h.slot_start) : 'A time no longer listed', ', moved on ' + when(h.replaced_at))),
      a.closed_at ? fact(a.status === 'no_show' ? 'Marked as missed' : 'Cancelled', moment(a.closed_at)) : null));
  if (a.status !== 'booked') return card;
  if (a.slot_started) { card.append(note('The drop-off time has passed: this appointment can no longer be moved or cancelled here.')); return card; }
  const move = el('button', {type: 'button', 'data-form': 'appointment.reschedule'}, 'Change time');
  move.addEventListener('click', () => rescheduleSheet(ui, vehicle, a));
  const cancel = el('button', {type: 'button', 'data-operation': 'appointment.cancel'}, 'Cancel appointment');
  cancel.addEventListener('click', () => act(ui, vehicle, 'appointment.cancel', {id: a.id}, () => 'Your appointment on ' + when(a.slot_start) + ' is cancelled.'));
  card.append(el('div', {class: 'actions'}, ui.has(T('appointment.reschedule')) ? move : null, ui.has(T('appointment.cancel')) ? cancel : null));
  return card;
}
async function rescheduleSheet(ui, vehicle, a) {
  const state = {date: null, slot_id: null}, body = el('div', {}), error = el('p', {class: 'form-error', role: 'alert'});
  const submit = el('button', {type: 'button', class: 'primary', 'data-action': 'submit', disabled: true}, 'Move appointment');
  let slots = [];
  const draw = () => {
    body.replaceChildren(...slotPicker(slots, state, draw));
    submit.disabled = !state.slot_id;
  };
  submit.addEventListener('click', async () => {
    const slot = slots.find(s => s.id === state.slot_id);
    submit.disabled = true;
    closeSheet();
    await act(ui, vehicle, 'appointment.reschedule', {id: a.id, slot_id: slot.id}, () => 'Your appointment is moved to ' + when(slot.start) + '.');
  });
  openSheet('appointment.reschedule', 'Change the time of your appointment', el('p', {class: 'muted'}, 'Now booked for ' + when(a.slot_start) + '.'), body, error,
    el('div', {class: 'form-actions'}, closeButton('Keep this time'), submit));
  body.replaceChildren(note('Loading…'));
  try {
    slots = (await ui.call(T('slots.search'), {service_type_id: a.service_type_id})).slots.filter(s => s.id !== a.slot_id);
    draw();
  } catch (e) { error.textContent = e.message; }
}
function bookingCard(ui, vehicle) {
  const types = policy(ui) ? policy(ui).service_types : [];
  if (!types.length || !ui.has(T('slots.search')) || !ui.has(T('appointment.book'))) return el('div', {class: 'card'}, note('Booking is not available on this account.'));
  if (!booking.has(vehicle.id)) booking.set(vehicle.id, {service_type_id: null, date: null, slot_id: null, concerns: '', stay: 'leaves', slots: null});
  const state = booking.get(vehicle.id), card = el('section', {class: 'card', 'data-booking': vehicle.id});
  const draw = () => {
    const type = types.find(t => t.id === state.service_type_id);
    const concerns = el('textarea', {'data-field': 'concerns', maxlength: 1000, required: true, 'aria-label': 'What should the shop look at?'});
    concerns.value = state.concerns;
    const submit = el('button', {type: 'button', class: 'primary', 'data-operation': 'appointment.book'}, 'Book appointment');
    const ready = () => { submit.disabled = !(state.slot_id && state.concerns.trim()); };
    concerns.addEventListener('input', () => { state.concerns = concerns.value; ready(); });
    submit.addEventListener('click', async () => {
      const slot = state.slots.find(s => s.id === state.slot_id);
      const ok = await act(ui, vehicle, 'appointment.book', {vehicle_id: vehicle.id, slot_id: slot.id, service_type_id: type.id, concerns: state.concerns.trim(), stay: state.stay},
        () => 'Your ' + type.name.toLowerCase() + ' is booked for ' + when(slot.start) + '. ' + (state.stay === 'waits' ? 'You wait at the shop.' : 'You leave the car.'));
      if (ok) booking.delete(vehicle.id);
    });
    const stay = (value, label) => {
      const input = el('input', {type: 'radio', name: 'stay-' + vehicle.id, value, 'data-field': 'stay'});
      input.checked = state.stay === value;
      input.addEventListener('change', () => { state.stay = value; });
      return el('label', {}, input, label);
    };
    card.replaceChildren();
    add(card, heading('Book your appointment'), note('Bring ' + vehicleName(vehicle) + ' in for service: pick a service, a day and a drop-off time.'),
      el('div', {class: 'step'}, el('h4', {}, '1. Select a service'), el('div', {class: 'choices', 'data-services': ''}, ...types.map(t => {
        const button = el('button', {type: 'button', class: 'choice', 'data-service': t.id, 'aria-pressed': String(t.id === state.service_type_id)}, el('strong', {}, t.name), el('span', {}, t.description));
        button.addEventListener('click', async () => {
          Object.assign(state, {service_type_id: t.id, date: null, slot_id: null, slots: null});
          draw();
          try { state.slots = (await ui.call(T('slots.search'), {service_type_id: t.id})).slots; } catch (error) { state.slots = []; ui.error(error); }
          if (state.service_type_id === t.id && card.isConnected) draw();
        });
        return button;
      }))),
      type ? el('div', {class: 'step'}, el('h4', {}, '2. Pick a day and a drop-off time'), ...(state.slots === null ? [note('Loading…')] : slotPicker(state.slots, state, draw))) : null,
      type && state.slot_id ? el('div', {class: 'step'}, el('h4', {}, '3. Tell the shop what to look at'),
        el('div', {class: 'fields'}, field('What should the shop look at?', concerns),
          el('div', {class: 'field'}, el('span', {}, 'Will you wait or leave the car?'), el('div', {class: 'radio'}, stay('leaves', 'I leave the car'), stay('waits', 'I wait at the shop')))),
        el('div', {class: 'actions'}, submit)) : null);
    ready();
  };
  draw();
  return card;
}
function appointmentsView(vehicle, ui) {
  const list = appointmentsFor(ui, vehicle), booked = list.some(a => a.status === 'booked');
  const box = el('article', {'data-view': 'appointments'}, el('h2', {}, 'Appointments for ' + vehicleName(vehicle)),
    el('p', {class: 'lead'}, booked ? 'A vehicle has one booked appointment at a time. Change its time or cancel it to pick another.' : 'This vehicle has no appointment booked.'), flashPanel());
  if (!booked) box.append(bookingCard(ui, vehicle));
  for (const a of list.slice().reverse()) box.append(appointmentCard(ui, vehicle, a));
  return box;
}

// ---- view 3: Invoice & payment -----------------------------------------------------------------------
// The payment sheet. Nothing is paid before the App has said what the amount would do (payment.preview).
function paymentSheet(ui, vehicle, order, totals) {
  const methods = account(ui).payment_methods, due = totals.customer_due_cents, balance = totals.balance_cents;
  const amount = el('input', {type: 'text', inputmode: 'decimal', 'data-field': 'amount', autocomplete: 'off', 'aria-label': 'Amount in dollars'});
  amount.value = ((due || balance) / 100).toFixed(2);
  let chosenMethod = methods.length ? methods[0].id : null;
  const methodBox = el('div', {});
  const drawMethods = () => methodBox.replaceChildren(choices('payment_method', methods.map(m => ({value: m.id, label: m.label})), chosenMethod, id => { chosenMethod = id; drawMethods(); }));
  drawMethods();
  const explain = el('div', {'data-preview': ''}), error = el('p', {class: 'form-error', role: 'alert'});
  const review = el('button', {type: 'button', 'data-action': 'review'}, 'Review payment');
  const pay = el('button', {type: 'button', class: 'primary', 'data-action': 'submit', disabled: true}, 'Pay');
  let reviewed = null;   // the amount in cents the explanation on screen is for
  const cents = () => { const text = amount.value.trim().replace(/^\$/, '').replace(/,/g, ''); return /^\d+(\.\d{1,2})?$/.test(text) ? Math.round(Number(text) * 100) : null; };
  const stale = () => { reviewed = null; pay.disabled = true; pay.textContent = 'Pay'; explain.replaceChildren(note('Review the payment to see what it does before you pay.')); };
  async function preview() {
    error.textContent = '';
    const value = cents();
    if (!value) { stale(); error.textContent = 'Enter an amount in dollars, for example 195.75.'; return; }
    review.disabled = true;
    try {
      const seen = await ui.call(T('payment.preview'), {id: order.id, amount_cents: value});
      if (cents() !== value) return;
      if (!seen.acceptable) {
        stale();
        explain.replaceChildren(panel('bad', REFUSALS[seen.refusal.code] || 'This payment would not be accepted', seen.refusal.message, {'data-failure': seen.refusal.code}));
        return;
      }
      const payer = seen.payer_outstanding_cents ? 'a payer that has approved it and not yet paid' : 'a payer';
      explain.replaceChildren(el('p', {class: 'week'}, 'What this payment of ' + money(value) + ' does:'), el('ul', {class: 'explain'},
        el('li', {'data-toward': String(seen.toward_customer_due_cents)}, money(seen.toward_customer_due_cents) + ' pays what you owe now' + (seen.customer_due_before_cents ? ' (' + money(seen.customer_due_before_cents) + ').' : '.')),
        seen.fronting_payer_cents ? el('li', {'data-fronting': String(seen.fronting_payer_cents)}, money(seen.fronting_payer_cents) + ' is paid ahead for ' + payer
          + '. You do not owe it. When the payer pays, it becomes your credit and the shop refunds it.') : null,
        seen.storage_to_post_cents ? el('li', {}, 'Storage of ' + money(seen.storage_to_post_cents) + ' for ' + plural(seen.storage_days_to_post, 'day') + ', already counted in what you owe, is added to the invoice with this payment.') : null,
        el('li', {}, 'Afterwards you owe ' + money(seen.customer_due_after_cents) + (seen.balance_after_cents ? '; ' + money(seen.balance_after_cents) + ' is still to come from a payer.' : ' and nothing is outstanding.')
          + (seen.credit_after_cents ? ' Your credit is ' + money(seen.credit_after_cents) + '.' : ''))));
      reviewed = value;
      pay.disabled = false;
      pay.textContent = 'Pay ' + money(value);
    } catch (e) { stale(); error.textContent = e.message; } finally { review.disabled = false; }
  }
  amount.addEventListener('input', stale);
  review.addEventListener('click', preview);
  pay.addEventListener('click', async () => {
    const value = reviewed, chosen = methods.find(m => m.id === chosenMethod);
    pay.disabled = true;
    error.textContent = '';
    flash = null;
    try {
      const result = await ui.perform(T('payment.submit'), {id: order.id, amount_cents: value, payment_method_id: chosen.id}, {refreshAfter: false});
      flash = {tone: 'good', title: 'Payment received', text: 'You paid ' + money(result.amount_cents) + ' from ' + chosen.label + '. ' + money(result.toward_customer_due_cents) + ' went to what you owed'
        + (result.fronting_payer_cents ? ' and ' + money(result.fronting_payer_cents) + ' was paid ahead for a payer' : '') + '. You now owe ' + money(result.customer_due_after_cents) + '.'};
      closeSheet();
      await ui.refresh(vehicle.id);
    } catch (e) {
      if (e.code || !(e instanceof TypeError)) {
        flash = failure(e, 'paid');
        closeSheet();
        await ui.refresh(vehicle.id);
      } else {
        // No answer came back. The payment may or may not have been taken: say so, and offer the identical request once more.
        // The App answers a repeated request with its first result, so it is never taken twice.
        error.dataset.code = 'no_answer';
        error.textContent = 'No answer came back, so this page cannot tell whether the payment was taken. Press Pay again to send the same payment once more: it is never taken twice.';
        pay.disabled = false;
      }
    }
  });
  const quick = (label, value) => { const b = el('button', {type: 'button', 'data-amount': String(value)}, label + ': ' + money(value)); b.addEventListener('click', () => { amount.value = (value / 100).toFixed(2); preview(); }); return b; };
  openSheet('payment.submit', 'Make a payment', el('p', {class: 'muted'}, orderNumber(order.id) + ' · ' + vehicleName(vehicle)),
    el('div', {class: 'fields'},
      field('Amount', amount, 'In dollars.'),
      el('div', {class: 'quick'}, due ? quick('What you owe now', due) : null, balance > due ? quick('The whole balance', balance) : null),
      el('div', {class: 'field'}, el('span', {}, 'Pay from'), methodBox)),
    explain, error, el('div', {class: 'form-actions'}, closeButton(), review, pay));
  preview();
}
// The pickup sheet: a day, a time of day at the shop, and who collects the vehicle.
function pickupSheet(ui, vehicle, order) {
  const a = account(ui), hours = policy(ui).policy.business_hours, today = shopDate(a.now);
  const state = {day: null, time: '10:00', person: 'account_holder'};
  if (order.pickup) {
    if (order.pickup.time) { state.day = shopDate(order.pickup.time); const p = parts(order.pickup.time, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}); state.time = p.hour + ':' + p.minute; }
    state.person = order.pickup.person;
  }
  const days = [{value: null, label: 'No time'}];
  for (let i = 0; i < 14; i++) {
    const date = new Date(Date.parse(today + 'T12:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    days.push({value: date, label: dateWords(date, false)});
  }
  const times = [];
  for (let minutes = 7 * 60; minutes <= 19 * 60; minutes += 30) {
    const hhmm = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
    times.push({value: hhmm, label: hourWords(hhmm)});
  }
  const people = [{value: 'account_holder', label: 'I collect it myself'}, ...a.authorized_persons.map(p => ({value: p.id, label: p.display_name, help: capital(p.relationship)})), {value: null, label: 'Nobody named'}];
  const body = el('div', {class: 'fields'});
  const submit = el('button', {type: 'button', class: 'primary', 'data-action': 'submit'}, 'Save pickup');
  const draw = () => {
    body.replaceChildren();
    add(body,
      el('div', {class: 'field'}, el('span', {}, 'Day'), choices('day', days, state.day, value => { state.day = value; draw(); }, 'days')),
      state.day ? el('div', {class: 'field'}, el('span', {}, 'Time at the shop'), choices('time', times, state.time, value => { state.time = value; draw(); }, 'days'),
        el('small', {}, 'The shop is open ' + hoursWords(hours) + '.')) : null,
      el('div', {class: 'field'}, el('span', {}, 'Who collects the vehicle'), choices('person', people, state.person, value => { state.person = value; draw(); }),
        el('small', {}, 'A person you name here can collect the vehicle only while this pickup names them. You can always collect it yourself.')));
  };
  submit.addEventListener('click', async () => {
    const at = state.day ? shopInstant(state.day, state.time) : null;
    closeSheet();
    await act(ui, vehicle, 'pickup.set', {id: order.id, time: at, person: state.person},
      result => result.pickup ? 'Pickup saved: ' + pickupWords(ui, result.pickup) + '.' : 'The pickup arrangement is cleared.');
  });
  draw();
  openSheet('pickup.set', 'Arrange the pickup', el('p', {class: 'muted'}, orderNumber(order.id) + ' · ' + vehicleName(vehicle)), body,
    el('div', {class: 'form-actions'}, closeButton(), submit));
}
function ledgerDetail(ui, vehicle, summary, read) {
  const [detail, ledger] = read, {order, lines} = detail, t = ledger.totals, s = ledger.storage, invoiced = t.basis === 'invoice';
  const byId = new Map(lines.map(l => [l.id, l])), out = [];
  out.push(el('h2', {}, (invoiced ? 'Invoice for ' : 'Charges so far for ') + account(ui).customer.name + '’s ' + vehicleName(vehicle)), flashPanel());
  // The amount due, with the one thing to do about it.
  const pay = el('button', {type: 'button', class: 'primary', 'data-form': 'payment.submit'}, t.customer_due_cents ? 'Make a payment' : 'Pay ahead');
  pay.addEventListener('click', () => paymentSheet(ui, vehicle, order, t));
  out.push(el('div', {class: 'panel due', 'data-due': String(t.customer_due_cents), 'data-balance': String(t.balance_cents)},
    el('div', {}, el('small', {}, 'Amount due'), el('span', {class: 'amount'}, money(t.customer_due_cents))),
    invoiced && t.balance_cents > 0 && ui.has(T('payment.submit')) ? pay : null,
    el('p', {}, !invoiced ? 'There is no invoice yet. The amounts below are the work you have authorized so far; a payment can be made here once the vehicle is ready.'
      : t.customer_due_cents ? 'This is your share of the invoice, less what you have paid' + (t.storage_accrued_cents ? ', with storage of ' + money(t.storage_accrued_cents) + ' through today' : '') + '. The vehicle is released once it is paid.'
        : t.payer_outstanding_cents ? 'You owe nothing now. ' + money(t.payer_outstanding_cents) + ' approved by a payer has not been paid yet; you can collect the vehicle without waiting for it.'
          : 'You owe nothing on this repair.')));
  if (t.credit_cents) out.push(panel('good', 'You have a credit of ' + money(t.credit_cents), 'You paid ahead for a payer that has now paid. The shop refunds this amount to you.', {'data-credit': String(t.credit_cents)}));
  if (t.payer_overpaid_cents) out.push(panel('hold', 'A payer has paid ' + money(t.payer_overpaid_cents) + ' more than it now approves',
    'That money goes back to the payer. It does not reduce what you owe.', {'data-overpaid': String(t.payer_overpaid_cents)}));
  const doc = el('div', {class: 'doc', 'data-ledger': ledger.order_id, 'data-basis': t.basis},
    ...documentHead(ui, vehicle, invoiced ? 'INVOICE' : 'NOT INVOICED YET', orderNumber(order.id), invoiced ? 'Invoiced ' + dayOf(ledger.invoice.issued_at) : 'Opened ' + dayOf(order.opened_at)));
  const charged = ledger.charges.filter(c => c.kind === 'line').map(c => ({...(byId.get(c.line_id) || {}), id: c.line_id, description: c.description, amount_cents: c.amount_cents, kind: (byId.get(c.line_id) || {kind: 'labor'}).kind,
    grade: (byId.get(c.line_id) || {}).grade, covered_cents: c.covered_cents, customer_share_cents: c.customer_share_cents}));
  const others = ledger.charges.filter(c => c.kind !== 'line');
  doc.append(el('div', {class: 'rows', role: 'table', 'aria-label': 'Charges'}, rowsHead(),
    ...charged.map(l => lineRow(l, {'data-charge': l.id}, [l.covered_cents ? el('span', {}, 'Covered ' + money(l.covered_cents) + ' · you pay ' + money(l.customer_share_cents)) : null])),
    ...others.map(c => el('div', {class: 'row', role: 'row', 'data-charge': c.kind},
      el('div', {class: 'what', role: 'cell'}, el('strong', {}, c.description), el('span', {}, c.kind === 'storage' ? 'Storage' : 'Fee')), el('div', {class: 'num parts', role: 'cell'}, ''), el('div', {class: 'num labor', role: 'cell'}, ''),
      el('div', {class: 'num price', role: 'cell'}, c.waived ? 'Waived' : money(c.amount_cents)))),
    !charged.length && !others.length ? el('div', {class: 'row', role: 'row'}, el('div', {class: 'what', role: 'cell'}, el('span', {}, 'Nothing has been charged yet.'))) : null));
  const by = kind => sum(charged.filter(l => l.kind === kind));
  doc.append(el('div', {class: 'totals', 'data-totals': 'invoice'},
    total('Subtotal labor', money(by('labor'))), total('Subtotal parts', money(by('part'))), by('sublet') ? total('Subtotal sublet work', money(by('sublet'))) : null,
    t.fees_cents ? total('Fees', money(t.fees_cents)) : null,
    t.storage_posted_cents ? total('Storage', money(t.storage_posted_cents)) : null,
    t.storage_accrued_cents ? total('Storage through today, not yet on the invoice', money(t.storage_accrued_cents)) : null,
    total('Total', money(t.charges_cents + t.storage_accrued_cents), 'sum'),
    ...ledger.payers.filter(p => p.approved_cents || p.received_cents).flatMap(p => [
      total((p.name || 'A payer') + ' pays', '−' + money(p.approved_cents)),
      total((p.reference ? 'Claim or contract ' + p.reference + ': ' : '') + 'paid ' + money(p.received_cents)
        + (p.outstanding_cents ? ', still to pay ' + money(p.outstanding_cents) : p.overpaid_cents ? ', ' + money(p.overpaid_cents) + ' more than approved' : ', in full'), '', 'sub')]),
    t.shop_warranty_cents ? total('The shop’s repair warranty covers', '−' + money(t.shop_warranty_cents)) : null,
    total('You pay', money(t.customer_share_cents), 'sum'),
    total('You have paid', '−' + money(t.customer_paid_cents)),
    total('Amount due', money(t.customer_due_cents), 'grand')));
  if (s.ready_day) doc.append(el('p', {class: 'note'}, 'Storage: free through ' + dateWords(s.free_through) + ', then ' + money(s.daily_rate_cents) + ' for each day from ' + dateWords(s.first_charged_day) + ' through the day the vehicle is collected.'));
  out.push(doc);
  // Pickup.
  const change = el('button', {type: 'button', 'data-form': 'pickup.set'}, order.pickup ? 'Change pickup' : 'Arrange pickup');
  change.addEventListener('click', () => pickupSheet(ui, vehicle, order));
  out.push(el('div', {class: 'card', 'data-pickup': order.id}, heading('Pickup'),
    el('div', {class: 'facts'}, fact('Arranged', pickupWords(ui, order.pickup)), order.released_at ? fact('Collected', moment(order.released_at), ' by ' + personName(ui, order.released_to)) : null),
    order.state !== 'released' && ui.has(T('pickup.set')) ? el('div', {class: 'actions'}, change) : null));
  // Payment history.
  const entries = ledger.entries.filter(e => e.kind !== 'invoice');
  out.push(el('div', {class: 'card', 'data-payments': order.id}, heading('Payment history'),
    entries.length ? el('div', {class: 'history money'}, ...entries.map(e => {
      const payer = e.payer_reference ? (ledger.payers.find(p => p.reference === e.payer_reference) || {}).name || 'a payer' : null;
      const method = e.payment_method_id ? (account(ui).payment_methods.find(m => m.id === e.payment_method_id) || {}).label : null;
      return el('div', {'data-entry': e.id, 'data-kind': e.kind}, moment(e.at),
        el('span', {}, (ENTRY_LABELS[e.kind] || capital(words(e.kind))) + (payer ? ' ' + payer : '') + (method ? ', ' + method : '') + (e.days ? ', ' + plural(e.days, 'day') : '')),
        el('span', {class: 'num'}, (e.type === 'charge' ? '' : e.type === 'payment' ? '−' : '+') + money(e.amount_cents)));
    })) : note('No payment has been recorded yet.')));
  return out;
}
function ledgerView(vehicle, ui) {
  const orders = ordersFor(ui, vehicle), box = el('article', {'data-view': 'ledger'});
  if (!orders.length) {
    add(box, el('h2', {}, vehicleName(vehicle)), flashPanel(),
      el('div', {class: 'empty'}, el('h3', {}, 'Nothing to pay for this vehicle'), el('p', {}, 'An invoice appears here when a repair is finished. Paid invoices of earlier visits are in your repair history.')));
  }
  for (const summary of orders) {
    box.append(later(ui, () => Promise.all([ui.call(T('order.get'), {id: summary.id}), ui.call(T('ledger.get'), {id: summary.id})]), read => ledgerDetail(ui, vehicle, summary, read)));
  }
  return box;
}

const VIEWS = {orders: ordersView, appointments: appointmentsView, ledger: ledgerView};

// The shell's corner names the shop and the customer in place of its placeholders.
function dress(ui) {
  const a = account(ui);
  if (!a) return;
  document.title = a.shop.name + ' · Customer portal';
  const brand = document.querySelector('.brand'), foot = document.querySelector('.sidebar-foot');
  brand.replaceChildren(el('h1', {}, a.shop.name), el('p', {class: 'shop-lines'}, a.shop.address + ' · ' + a.shop.phone));
  const again = el('button', {type: 'button', 'data-action': 'refresh'}, 'Check for updates');
  again.addEventListener('click', () => { flash = null; ui.refresh().catch(ui.error); });
  foot.replaceChildren(el('div', {}, el('strong', {}, a.customer.name), el('small', {}, 'Customer account'), again));
}

export const config = {
  id: APP,
  title: 'Customer portal',
  description: 'Estimates and repair orders, appointments, and invoices and payments of one customer account at one repair shop.',
  symbol: ' ',
  list: T('account.get'), collection: 'vehicles', listArgs: {},
  get: T('vehicle.history'), item: 'vehicle',
  heading: vehicleName,
  subtitle: vehicle => vehicle.plate,
  initialSection: 'orders',
  // Every operation has its own button or sheet in a view; the shared form is not used.
  actions: [],
  // The account, with its open orders and appointments, and the shop policy, re-read with every refresh.
  load: async ui => {
    const read = (name, args = {}) => ui.has(T(name)) ? ui.call(T(name), args) : Promise.resolve(null);
    const [acct, rules] = await Promise.all([read('account.get'), read('policy.get')]);
    if (acct) { currency = acct.shop.currency; zone = acct.shop.timezone; }
    const aux = {account: acct, policy: rules};
    dress({...ui, aux});
    return aux;
  },
  sections: () => [
    {id: 'orders', label: 'Estimate & repair', count: false},
    {id: 'appointments', label: 'Appointments', count: false},
    {id: 'ledger', label: 'Invoice & payment', count: false}
  ],
  renderList,
  view: (vehicle, ui) => (VIEWS[ui.section] || ordersView)(vehicle, ui),
  emptyView: () => el('div', {class: 'empty'}, el('h3', {}, 'No vehicle on file'), el('p', {}, 'Ask the shop to add your vehicle to this account.'))
};

// What the last action did is said once. The next thing the customer does anywhere on the page takes it away.
document.addEventListener('click', event => {
  if (!(event.target.closest && event.target.closest('button'))) return;
  flash = null;
  for (const said of document.querySelectorAll('.detail [data-flash]')) said.remove();
}, true);

mount(config);
