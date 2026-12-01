// Turnrow business page: the fan-to-fan resale service as one fan uses it. Show pages and buying follow an event page
// on SeatGeek (the event header above the ticket list, a quantity choice, all-in prices, a section map, a checkout
// panel); selling follows StubHub (the wallet, the sell flow, My listings, sales with their transfer step, payouts).
// Every record comes from Turnrow's Agent tools through the shared Web Host (runtime/web/server.cjs); nothing from the
// fixtures or the dataset is embedded here. Turnrow keeps its own name, mark and colours.
import {el} from '/shared/client.js';

const T = {
  account: 'turnrow.account.get', search: 'turnrow.shows.search', show: 'turnrow.shows.get', venue: 'turnrow.venues.get',
  wallet: 'turnrow.wallet.list', market: 'turnrow.listings.search', listing: 'turnrow.listings.get', mine: 'turnrow.my_listings.list',
  preview: 'turnrow.fees.preview', sales: 'turnrow.sales.list', purchases: 'turnrow.purchases.list', ledger: 'turnrow.ledger.list',
  claims: 'turnrow.claims.list', alerts: 'turnrow.alerts.list', notices: 'turnrow.notices.list',
  create: 'turnrow.listings.create', update: 'turnrow.listings.update', delist: 'turnrow.listings.delist', deliver: 'turnrow.sales.deliver',
  cancelSale: 'turnrow.sales.cancel', buy: 'turnrow.purchases.create', refund: 'turnrow.purchases.refund', file: 'turnrow.claims.file',
  withdraw: 'turnrow.claims.withdraw', alert: 'turnrow.alerts.create', editAlert: 'turnrow.alerts.update', deleteAlert: 'turnrow.alerts.delete',
};
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), account = null, zone = 'America/Los_Angeles', busy = false;
// The version observed by the first read of the render that drew the current page. Writes send it unchanged, so a
// change made elsewhere in the meantime is refused as stale instead of being overwritten. Previews never change it.
let pageVersion = null;
const pending = new Map(); // write signature -> request ID, kept only after a lost response so the retry is the same request

// ---------- styles: one constructed stylesheet (the Host's content policy refuses style attributes) ----------
const CSS = `
:root{--tr-ink:#14232b;--tr-teal:#0d5c63;--tr-teal-2:#167a80;--tr-sea:#e6f2f1;--tr-coral:#e8603c;--tr-sand:#fbf7f1;--tr-line:#e3e7ea;--tr-muted:#66757e;--tr-good:#1f7a4d;--tr-warn:#a35a00;--tr-bad:#b3261e}
body{background:var(--tr-sand);color:var(--tr-ink)}
.tr-shell{min-height:100vh;display:flex;flex-direction:column}
.tr-top{background:var(--tr-teal);color:#fff;display:flex;align-items:center;gap:18px;padding:12px 28px;flex-wrap:wrap}
.tr-brand{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-weight:750;font-size:22px;letter-spacing:-.03em}
.tr-stub{display:inline-block;width:30px;height:20px;border-radius:4px;background:var(--tr-coral);position:relative}
.tr-stub::before,.tr-stub::after{content:"";position:absolute;top:6px;width:8px;height:8px;border-radius:50%;background:var(--tr-teal)}
.tr-stub::before{left:-4px}.tr-stub::after{right:-4px}
.tr-search{flex:1;min-width:220px;max-width:520px;display:flex}
.tr-search input{border:0;border-radius:22px;padding:10px 18px;background:#fff;color:var(--tr-ink)}
.tr-who{margin-left:auto;font-size:12px;text-align:right;line-height:1.35}
.tr-who strong{display:block;font-size:13px}
.tr-who small{color:#cfe4e3}
.tr-nav{display:flex;gap:4px;padding:0 22px;background:#fff;border-bottom:1px solid var(--tr-line);overflow-x:auto}
.tr-nav a{padding:12px 12px;color:var(--tr-muted);text-decoration:none;font-weight:600;font-size:13px;border-bottom:3px solid transparent;white-space:nowrap}
.tr-nav a[aria-current=page]{color:var(--tr-teal);border-bottom-color:var(--tr-coral)}
.tr-nav [data-action=refresh]{margin:6px 0 6px auto;font-size:12px;padding:5px 12px;border-radius:16px;white-space:nowrap}
.tr-more{text-align:center;margin:6px 0 14px}.tr-more button{border-radius:18px;padding:8px 18px}
#status{background:transparent;padding:6px 28px;height:auto;min-height:28px;font-size:12px}
#status[data-error=true]{background:#fdecea;color:var(--tr-bad)}
.tr-readonly{margin:0 28px 6px;padding:8px 12px;border-radius:8px;background:#fff6e0;color:var(--tr-warn);font-size:12px}
.tr-main{padding:6px 28px 40px;max-width:1240px;width:100%;margin:0 auto}
.tr-page-title{font-size:26px;margin:12px 0 4px}
.tr-sub{color:var(--tr-muted);font-size:13px;margin-bottom:14px}
.tr-card{background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:16px;margin-bottom:12px}
.tr-card h3{font-size:15px;margin-bottom:4px}
.tr-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.tr-spread{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.tr-badge{display:inline-block;font-size:11px;font-weight:650;border-radius:12px;padding:2px 9px;background:var(--tr-sea);color:var(--tr-teal)}
.tr-badge.warn{background:#fff1dc;color:var(--tr-warn)}.tr-badge.bad{background:#fdecea;color:var(--tr-bad)}.tr-badge.good{background:#e5f4ec;color:var(--tr-good)}.tr-badge.grey{background:#eef0f2;color:var(--tr-muted)}
.tr-banner{border-radius:10px;padding:12px 14px;margin:10px 0;font-size:13px;background:#fff1dc;color:#6d3c00;border:1px solid #f4d39c}
.tr-banner.bad{background:#fdecea;border-color:#f3b9b4;color:#7c1b14}
.tr-event{display:grid;grid-template-columns:160px minmax(0,1fr);gap:22px;align-items:center;background:#fff;border:1px solid var(--tr-line);border-radius:14px;padding:18px;margin:12px 0}
.tr-event h2{font-size:28px;margin-bottom:6px}
.tr-event .tr-when{font-size:16px;font-weight:600}
.tr-event .tr-where{color:var(--tr-muted);margin-top:2px}
.tr-poster{display:block;border-radius:10px;width:100%;height:auto;box-shadow:0 6px 18px #0b2a3022}
.tr-poster.small{width:64px;border-radius:7px}
.tr-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:18px;align-items:start}
.tr-mapcol{position:sticky;top:8px}
.tr-details{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:6px;align-items:start}
.tr-qty{font-weight:650;color:var(--tr-teal);border-color:var(--tr-teal);border-radius:18px;padding:6px 14px}
.tr-qty-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}
.tr-qty-grid button{padding:14px;font-size:16px}
.tr-qty-grid button[aria-pressed=true]{border:2px solid var(--tr-teal)}
.tr-seatline{display:block;font-size:13px;margin:1px 0 3px}
.tr-together{color:var(--tr-good)!important;font-weight:600}
.tr-apart{color:var(--tr-warn)!important;font-weight:600}
.tr-link{background:none;border:0;padding:0;text-decoration:underline;font-size:12px;color:var(--tr-ink);cursor:pointer}
.tr-checkout h4{font-size:14px;margin:10px 0 0}
.tr-guarantee{font-size:12px;color:var(--tr-muted);margin-top:10px;border-top:1px solid var(--tr-line);padding-top:8px}
.tr-breakdown .tr-lines{min-width:280px}
.tr-listhead{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.tr-listhead select{width:auto}
.tr-listhead label{font-size:13px;display:flex;align-items:center;gap:6px}
.tr-listhead input[type=checkbox]{width:auto}
.tr-count{font-size:14px;margin:4px 0 8px}
.tr-ticket{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;text-align:left;background:#fff;border:1px solid var(--tr-line);border-radius:10px;padding:12px 14px;margin-bottom:8px}
.tr-ticket:hover{border-color:var(--tr-teal-2);background:#fbfefe}
.tr-ticket[aria-pressed=true]{border-color:var(--tr-coral);box-shadow:0 0 0 2px #e8603c33}
.tr-ticket strong{font-size:14px}
.tr-ticket small{color:var(--tr-muted);font-size:12px}
.tr-price{text-align:right}
.tr-price b{display:block;font-size:18px;color:var(--tr-ink)}
.tr-price small{font-size:11px}
.tr-map{background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:12px;margin-bottom:12px}
.tr-map canvas{display:block;width:100%;height:auto;cursor:pointer}
.tr-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tr-chips button{font-size:11px;padding:3px 9px;border-radius:14px;display:inline-flex;align-items:center;gap:6px}
.tr-chips button[aria-pressed=true]{background:var(--tr-teal);color:#fff;border-color:var(--tr-teal)}
.tr-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--heat,#cfd6da)}
.tr-checkout{background:#fff;border:2px solid var(--tr-teal);border-radius:12px;padding:16px;margin-bottom:12px}
.tr-lines{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;font-size:13px;margin:10px 0}
.tr-lines .total{font-weight:750;font-size:15px;border-top:1px solid var(--tr-line);padding-top:8px}
.tr-rules dl{display:grid;grid-template-columns:150px minmax(0,1fr);gap:6px 12px;font-size:13px;margin:8px 0 0}
.tr-rules dt{color:var(--tr-muted)}.tr-rules dd{margin:0}
.tr-seating summary{cursor:pointer;font-weight:650}
.tr-seating ul{list-style:none;padding:0;margin:8px 0 0;font-size:12px;columns:2;column-gap:18px}
.tr-seating li{padding:3px 0;break-inside:avoid}
.tr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.tr-showcard{display:grid;grid-template-columns:64px minmax(0,1fr);gap:12px;align-items:center;background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:10px;text-decoration:none;color:inherit}
.tr-showcard:hover{border-color:var(--tr-teal-2)}
.tr-showcard strong{display:block;font-size:14px}
.tr-showcard small{color:var(--tr-muted)}
.tr-month{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--tr-muted);margin:18px 0 8px}
.tr-group{background:#fff;border:1px solid var(--tr-line);border-radius:12px;margin-bottom:12px;overflow:hidden}
.tr-group-head{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--tr-line)}
.tr-group-head .tr-poster{width:56px}
.tr-table{width:100%;border-collapse:collapse;font-size:13px}
.tr-table th{text-align:left;color:var(--tr-muted);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.05em;padding:8px 14px;border-bottom:1px solid var(--tr-line)}
.tr-table td{padding:9px 14px;border-bottom:1px solid #f1f3f4;vertical-align:top}
.tr-table tr:last-child td{border-bottom:0}
.tr-table.keep td:first-child{width:118px;white-space:nowrap;color:var(--tr-muted)}
.tr-table td.nw{white-space:nowrap}
.tr-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.tr-actions button{font-size:12px;padding:6px 12px}
.tr-primary{background:var(--tr-coral);border-color:var(--tr-coral);color:#fff;font-weight:650}
.tr-primary:hover{background:#d4502e;color:#fff}
.tr-danger{color:var(--tr-bad);border-color:#f0c5c1}
.tr-steps{counter-reset:step}
.tr-step{background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:16px;margin-bottom:12px}
.tr-step>h3{font-size:15px;margin-bottom:10px;display:flex;gap:10px;align-items:center}
.tr-step>h3::before{counter-increment:step;content:counter(step);display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--tr-teal);color:#fff;font-size:12px}
.tr-options{display:grid;gap:8px}
.tr-options label{display:flex;gap:10px;align-items:flex-start;font-size:13px;border:1px solid var(--tr-line);border-radius:9px;padding:9px 11px;cursor:pointer}
.tr-options input{width:auto;margin-top:3px}
.tr-options small{display:block;color:var(--tr-muted)}
.tr-field{display:grid;gap:5px;font-size:13px;margin-bottom:10px}
.tr-field>span{font-weight:650}
.tr-field small{color:var(--tr-muted)}
.tr-payout{background:var(--tr-sea);border-radius:10px;padding:12px;font-size:13px}
.tr-payout b{font-size:18px}
.tr-empty{text-align:center;color:var(--tr-muted);padding:40px 20px;background:#fff;border:1px dashed var(--tr-line);border-radius:12px}
.tr-empty h3{color:var(--tr-ink);margin-bottom:6px}
.tr-notice{display:grid;grid-template-columns:36px minmax(0,1fr);gap:12px;padding:12px 14px;border-bottom:1px solid #f1f3f4}
.tr-notice:last-child{border-bottom:0}
.tr-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--tr-sea);color:var(--tr-teal);font-size:15px}
.tr-notice time{font-size:11px;color:var(--tr-muted)}
.tr-money-in{color:var(--tr-good);font-weight:650}.tr-money-out{color:var(--tr-bad);font-weight:650}
dialog .tr-field{margin-bottom:12px}
@media(max-width:900px){.tr-layout,.tr-details{grid-template-columns:minmax(0,1fr)}.tr-mapcol{position:static}.tr-event{grid-template-columns:110px minmax(0,1fr)}.tr-event h2{font-size:22px}}
@media(max-width:600px){.tr-top{padding:10px 14px;gap:10px}.tr-brand{font-size:19px}.tr-who{margin-left:0;text-align:left;width:100%}.tr-nav{padding:0 8px}.tr-main{padding:6px 12px 30px}#status{padding:6px 14px}
.tr-event{grid-template-columns:84px minmax(0,1fr);gap:12px;padding:12px}.tr-event h2{font-size:19px}.tr-event .tr-when{font-size:14px}
.tr-rules dl{grid-template-columns:minmax(0,1fr)}.tr-rules dt{margin-top:6px}.tr-seating ul{columns:1}
.tr-table th:nth-child(n+4),.tr-table td:nth-child(n+4){display:none}.tr-table.keep td,.tr-table.keep th{display:table-cell}
.tr-table td,.tr-table th{padding:8px 8px}.tr-table.keep td:first-child{width:76px;white-space:normal;font-size:12px}
.tr-readonly{margin:0 12px 6px}}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- formatting: every time in the account's time zone, with its abbreviation ----------
const formats = new Map();
const fmt = options => {const key = zone + JSON.stringify(options); if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat('en-US', {timeZone: zone, ...options})); return formats.get(key);};
const parts = (options, t) => Object.fromEntries(fmt(options).formatToParts(t).map(p => [p.type, p.value]));
// "Dec 12, 2026, 8:00 PM PST"
function when(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = parts({year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'}, t);
  return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName;
}
// "Sat, Dec 12, 2026"
function dayOf(iso) {
  const p = parts({weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'}, Date.parse(iso));
  return p.weekday + ', ' + p.month + ' ' + p.day + ', ' + p.year;
}
// "8:00 PM PST"
function hourOf(iso) {
  const p = parts({hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'}, Date.parse(iso));
  return p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName;
}
const monthOf = iso => {const p = parts({year: 'numeric', month: 'long'}, Date.parse(iso)); return p.month + ' ' + p.year;};
const timeEl = iso => el('time', {datetime: iso}, when(iso));
// A wall time in the account zone (YYYY-MM-DDTHH:MM, as a datetime-local input holds it) and back to an instant with
// the zone's offset at that moment, whatever zone the browser is in.
function wallOf(iso) {
  const p = parts({year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}, Date.parse(iso));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
}
function offsetAt(t) {
  const p = parts({year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'}, t);
  return (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(t / 1000) * 1000) / 60000;
}
function instantOf(wall) {
  const [d, hm] = wall.split('T'), [y, m, day] = d.split('-').map(Number), [h, mi] = hm.split(':').map(Number), local = Date.UTC(y, m - 1, day, h, mi);
  let t = local - offsetAt(local) * 60000;
  t = local - offsetAt(t) * 60000;
  const off = offsetAt(t), sign = off < 0 ? '-' : '+', abs = Math.abs(off), two = n => String(n).padStart(2, '0');
  return wall + ':00' + sign + two(Math.floor(abs / 60)) + ':' + two(abs % 60);
}
const money = cents => cents === null || cents === undefined ? '—' : '$' + (cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
// Section names as the venues give them ("Orchestra", "Section 104"), read once per session (loadSections).
const sectionNames = new Map();
const sectionName = id => sectionNames.get(id) || 'Section ' + id;
// Seats as a fan reads them: "Section 104 · Row F · Seats 9–10", "Orchestra · Row C · Seats 11–12".
function seatsText(seatIds, {short = false} = {}) {
  const rows = new Map();
  for (const id of seatIds || []) {
    const [section, row, n] = id.split('-');
    const key = section + '|' + row;
    rows.set(key, [...(rows.get(key) || []), Number(n)]);
  }
  return [...rows].map(([key, nums]) => {
    const [section, row] = key.split('|'), sorted = nums.sort((a, b) => a - b);
    const runs = [];
    for (const n of sorted) {const last = runs.at(-1); if (last && n === last[1] + 1) last[1] = n; else runs.push([n, n]);}
    const seats = runs.map(([a, b]) => a === b ? String(a) : a + '–' + b).join(', ');
    return short ? sectionName(section) + ' · Row ' + row : sectionName(section) + ' · Row ' + row + ' · ' + (sorted.length === 1 ? 'Seat ' : 'Seats ') + seats;
  }).join('; ');
}
const SPLITS = {any: 'Sell any number of seats', all_together: 'Sell all seats together', pairs_only: 'Sell in pairs only', no_single_left: 'Never leave a single seat'};
const SPLIT_SHORT = {any: 'Any split', all_together: 'All together', pairs_only: 'Pairs only', no_single_left: 'No single seat left'};
const DELIVERY = {mobile_transfer: 'Mobile transfer', instant: 'Instant download'};
const KIND = {sports: 'Sports', concert: 'Concert', theatre: 'Theatre'};

// ---------- names instead of internal IDs ----------
// Server texts (notices, ledger descriptions, error messages) can name records by their IDs. The page never shows an
// ID: known IDs become the names the reads give them, unknown ones a plain noun, and "2026-12-15 23:00" times become
// account-zone times with their abbreviation.
const ID_RE = /\b(show|venue|mkt|lst|sale|pur|clm|alt|led|tk|ntc|acct|person|payout|penalty)-[a-z0-9][a-z0-9-]*/g;
const NOUN = {show: 'a show', venue: 'a venue', mkt: 'a listing', lst: 'a listing', sale: 'a sale', pur: 'a purchase', clm: 'a claim', alt: 'a price alert',
  led: 'a payment', tk: 'a ticket', ntc: 'a notice', acct: 'an account', person: 'a person', payout: 'a payout', penalty: 'a penalty'};
const names = new Map();
function clean(text) {
  return String(text || '')
    .replace(/\bListing (mkt|lst)-[a-z0-9-]+\.?/g, '')
    .replace(/(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})(?:-(\d{2}:\d{2}))?/g, (m, d, hm, end) => when(instantOf(d + 'T' + hm)) + (end ? ' to ' + hourOf(instantOf(d + 'T' + end)) : ''))
    .replace(/\b(\d{3}|[A-Z]{4})-([A-Z]{1,2})-(\d{1,3})\b/g, (m, s, r, n) => sectionName(s) + ' Row ' + r + ' Seat ' + n)
    .replace(/\b(Sale|Purchase|Claim|Alert|sale|purchase|claim|alert) ((?:sale|pur|clm|alt)-[a-z0-9][a-z0-9-]*)/g, (m, word, id) => {
      const name = names.get(id);
      return !name ? m : word[0] === word[0].toUpperCase() ? name[0].toUpperCase() + name.slice(1) : name;
    })
    .replace(ID_RE, id => names.get(id) || NOUN[id.split('-')[0]] || 'a record')
    .replace(/\bSection ([A-Z]{3,4})\b/g, (m, code) => sectionNames.get(code) || m)
    .replace(/\s{2,}/g, ' ').trim();
}

// Fills `names` for the IDs that appear in texts, with one list read per kind of record named.
async function nameIds(texts) {
  const text = texts.join(' ');
  for (const [re, tool, key, name] of [[/\blst-/, T.mine, 'listings', l => [l.listing_id, 'your listing of ' + seatsText(l.seat_ids)]],
    [/\bsale-/, T.sales, 'sales', x => [x.sale_id, 'the sale of ' + seatsText(x.seat_ids)]], [/\bpur-/, T.purchases, 'purchases', x => [x.purchase_id, 'your purchase of ' + seatsText(x.seat_ids)]],
    [/\bclm-/, T.claims, 'claims', x => [x.claim_id, 'your claim on ' + x.show_title]], [/\balt-/, T.alerts, 'alerts', x => [x.alert_id, 'your price alert for ' + x.show_title]]]) {
    const ids = text.match(new RegExp(re.source + '[a-z0-9-]+', 'g')) || [];
    if (ids.some(id => !names.has(id))) for (const x of (await call(tool, {}))[key]) names.set(...name(x));
  }
}

// ---------- Host connection ----------
async function request(url, method = 'GET', value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error(MESSAGES.connection_lost), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {code: 'http_' + r.status});
  return out;
}
// Every code Turnrow, Core or the page can return, in plain words.
const MESSAGES = {
  not_found: 'Turnrow has no such record.',
  ticket_unavailable: 'Those tickets cannot be listed: each must be in your wallet, not already listed or sold, and all from one show, section and row.',
  listing_closed: 'This show is no longer taking listings or sales (it is past its listing cutoff, postponed or cancelled).',
  above_price_cap: 'That price is above the city\'s resale cap for this section.',
  delivery_method_not_allowed: 'This show does not allow that delivery method (instant download also needs the tickets\' barcodes).',
  invalid_split: 'Pairs only needs an even number of seats.',
  invalid_floor: 'The floor does not fit the pricing: a fixed price has no floor, and "match the lowest" needs a floor no higher than the price.',
  invalid_deadline: 'Check the dates: the expiry must be in the future, and the in-hand date at least 2 hours before the show starts.',
  no_payout_method: 'Add a payout method before listing: this account has none on file.',
  invalid_state: 'That cannot be done in this record\'s current state.',
  recipient_mismatch: 'That is not the buyer\'s transfer address. Transfer to the address shown on the sale.',
  price_above_max: 'The total is now above your maximum. Nothing was charged.',
  split_not_allowed: 'The seller\'s split rule does not allow that quantity.',
  insufficient_quantity: 'There are not enough seats left in this listing.',
  own_listing: 'This is your own listing; you cannot buy it.',
  not_eligible: 'This purchase is not eligible.',
  too_early: 'The delivery deadline has not passed yet. You can report missing tickets once it has.',
  claim_exists: 'There is already an open claim on this purchase.',
  claim_window_closed: 'The claim window for this show has closed.',
  already_true: 'A listing already matches this alert, so no alert was saved.',
  duplicate_alert: 'You already have an active alert with the same terms.',
  stale_version: 'Something changed since this page was loaded (in another window, by your assistant or by the market). Refresh, then try again.',
  permission_denied: 'This run can look at Turnrow but cannot change anything.',
  idempotency_conflict: 'That request was already used for something else. Refresh and try again.',
  invalid_arguments: 'Some of the details are missing or not valid.',
  connection_lost: 'The connection dropped before Turnrow answered. Try again: the same request is resent, so it cannot be applied twice.',
};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || 'Turnrow could not do that. Refresh and try again.'), {code: r.status, detail: r.message || ''});
  return r;
}
const can = name => tools.has(name);
const writable = () => [...tools].some(t => /\.(create|update|delist|deliver|cancel|refund|file|withdraw|delete)$/.test(t));

// ---------- routing: #/<view>/<a>/<b>/<c> (the Host refuses query strings) ----------
function route() {
  const [view, a, b, c, d, e, f, g] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return {view: view || 'explore', a: a || '', b: b || '', c: c || '', d: d || '', e: e || '', f: f || '', g: g || ''};
}
const hashOf = (...p) => '#/' + p.map(x => encodeURIComponent(x ?? '')).join('/').replace(/\/+$/, '');
function go(...p) {const h = hashOf(...p); if (location.hash === h) refresh(); else location.hash = h;}
window.addEventListener('hashchange', () => refresh({scroll: true}));
function link(p, attrs, ...children) {
  return el('a', {href: hashOf(...p), ...attrs, onclick: e => {if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(...p);}}, ...children);
}

// ---------- layout ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const searchBox = el('input', {type: 'search', name: 'query', placeholder: 'Search events, teams, artists and venues', 'aria-label': 'Search Turnrow'});
const who = el('div', {class: 'tr-who'});
const nav = el('nav', {class: 'tr-nav', 'aria-label': 'Turnrow'});
const readonlyNote = el('p', {class: 'tr-readonly', hidden: true}, 'Read-only access: this run can browse Turnrow, but selling, buying and other changes are turned off.');
const main = el('main', {class: 'tr-main', id: 'main'});
const dialog = el('dialog', {'aria-label': 'Turnrow'});
const refreshButton = el('button', {type: 'button', 'data-action': 'refresh', onclick: () => refresh()}, 'Refresh');
root.replaceChildren(el('div', {class: 'tr-shell'},
  el('header', {class: 'tr-top'},
    el('a', {class: 'tr-brand', href: '#/explore', 'aria-label': 'Turnrow home'}, el('span', {class: 'tr-stub', 'aria-hidden': 'true'}), 'turnrow'),
    el('form', {class: 'tr-search', role: 'search', onsubmit: e => {e.preventDefault(); go('explore', searchBox.value.trim());}}, searchBox),
    who),
  nav, status, readonlyNote, main, dialog));
const TABS = [['explore', 'Explore'], ['wallet', 'My tickets'], ['listings', 'My listings'], ['sales', 'Sales'], ['payments', 'Payments'],
  ['purchases', 'Purchases'], ['claims', 'Claims'], ['alerts', 'Price alerts'], ['notices', 'Notices']];
function renderNav(r) {
  nav.replaceChildren(...TABS.map(([view, label]) => link([view], {'aria-current': r.view === view || (view === 'explore' && r.view === 'show') ? 'page' : false,
    'data-tab': view}, label)), refreshButton);
}
function say(text) {status.textContent = text; delete status.dataset.error; delete status.dataset.code;}
function fail(error) {
  status.textContent = error.message;
  status.dataset.error = 'true';
  status.dataset.code = error.code || 'error';
}
function loading(value) {
  root.setAttribute('aria-busy', String(value));
  for (const b of main.querySelectorAll('button')) if (value) b.disabled = true; else if (!b.dataset.keepDisabled) b.disabled = false;
}
const empty = (title, text, ...extra) => el('div', {class: 'tr-empty'}, el('h3', {}, title), el('p', {}, text), ...extra);
const badge = (text, tone = '') => el('span', {class: 'tr-badge ' + tone}, text);

// ---------- synthetic artwork: posters and section maps, drawn on <canvas> ----------
function hash(text) {let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h;}
function rng(seed) {let a = seed >>> 0; return () => {a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};}
const PALETTES = {
  sports: [['#0d5c63', '#e8603c', '#f4efe6'], ['#1d3557', '#f1a208', '#f8f4ec'], ['#283618', '#dda15e', '#fefae0']],
  concert: [['#3a0ca3', '#f72585', '#ffd6ff'], ['#10002b', '#ff9e00', '#ffe8cc'], ['#03045e', '#00b4d8', '#caf0f8'], ['#370617', '#f48c06', '#ffe8d6']],
  theatre: [['#3d0c11', '#d4a373', '#faedcd'], ['#1b263b', '#c9a227', '#f2e9d8'], ['#2b2d42', '#ef233c', '#edf2f4']],
};
function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width > width && line) {lines.push(line); line = word;} else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
// A poster in the show's own palette: stripes and a crest for a game, a glow and rings for a concert, curtains and a
// spotlight for a play; the title and date set in a system font. Seeded by the show, so it never changes.
function poster(show, size = 'large') {
  const w = 320, h = 420, scale = 2, canvas = el('canvas', {width: w * scale, height: h * scale, class: 'tr-poster' + (size === 'small' ? ' small' : ''),
    role: 'img', 'aria-label': 'Poster for ' + show.title});
  const ctx = canvas.getContext('2d'), r = rng(hash(show.show_id)), pal = PALETTES[show.kind] || PALETTES.concert, [deep, hot, light] = pal[Math.floor(r() * pal.length)];
  ctx.scale(scale, scale);
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, deep); g.addColorStop(1, '#000000'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (show.kind === 'sports') {
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.35 + r() * 0.2);
    for (let i = -6; i < 7; i++) {ctx.fillStyle = i % 2 ? hot : deep; ctx.globalAlpha = 0.55; ctx.fillRect(i * 34, -h, 17, h * 2);}
    ctx.restore(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(w / 2, 150, 70, 0, Math.PI * 2); ctx.fillStyle = light; ctx.fill();
    ctx.beginPath(); ctx.arc(w / 2, 150, 58, 0, Math.PI * 2); ctx.fillStyle = deep; ctx.fill();
    ctx.fillStyle = hot; ctx.font = '800 46px -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('V', w / 2, 167);
  } else if (show.kind === 'concert') {
    const cx = w * (0.3 + r() * 0.4), cy = 140 + r() * 40;
    const glow = ctx.createRadialGradient(cx, cy, 5, cx, cy, 220); glow.addColorStop(0, hot); glow.addColorStop(0.45, deep); glow.addColorStop(1, '#000000');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = light; for (let i = 1; i < 7; i++) {ctx.globalAlpha = 0.5 - i * 0.06; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 24 * i + r() * 8, 0, Math.PI * 2); ctx.stroke();}
    ctx.globalAlpha = 1;
  } else {
    for (let i = 0; i < 9; i++) {
      const x = i * (w / 8) - 10, cur = ctx.createLinearGradient(x, 0, x + w / 8, 0);
      cur.addColorStop(0, deep); cur.addColorStop(0.5, '#000000'); cur.addColorStop(1, deep); ctx.fillStyle = cur; ctx.globalAlpha = 0.85; ctx.fillRect(x, 0, w / 8 + 2, h);
    }
    ctx.globalAlpha = 1;
    const spot = ctx.createRadialGradient(w / 2, 170, 10, w / 2, 170, 140); spot.addColorStop(0, light); spot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spot; ctx.beginPath(); ctx.ellipse(w / 2, 170, 120, 90, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hot; ctx.fillRect(0, 0, w, 22);
  }
  ctx.fillStyle = light; ctx.textAlign = 'left';
  const font = show.title.length > 26 ? 23 : 30;
  ctx.font = '800 ' + font + 'px -apple-system, "Segoe UI", sans-serif';
  const lines = wrap(ctx, show.title, w - 40).slice(0, 4);
  lines.forEach((line, i) => ctx.fillText(line, 20, 352 - (lines.length - 1 - i) * (font + 5)));
  ctx.font = '600 15px -apple-system, "Segoe UI", sans-serif'; ctx.globalAlpha = 0.85;
  ctx.fillText(show.venue_name || '', 20, h - 46);
  if (show.starts_at) ctx.fillText(dayOf(show.starts_at), 20, h - 24);
  ctx.globalAlpha = 1;
  return canvas;
}

// The section map: each level of the venue is a ring of sections around the field, or an arc facing the stage. A
// section's colour shows its cheapest all-in price; the selected section is outlined. Clicking a section (or its chip
// below) filters the listings.
function sectionMap(venue, stage, stats, selected, onPick) {
  const w = 560, h = 400, scale = 2, cx = w / 2;
  const canvas = el('canvas', {width: w * scale, height: h * scale, role: 'img', 'aria-label': 'Section map of ' + venue.name});
  const ctx = canvas.getContext('2d'); ctx.scale(scale, scale);
  const levels = [...new Set(venue.sections.map(s => s.level))];
  const prices = [...stats.values()].map(x => x.min), lo = Math.min(...prices), hi = Math.max(...prices);
  const heat = price => {const f = hi > lo ? (price - lo) / (hi - lo) : 0; return 'hsl(' + Math.round(172 - f * 160) + ',62%,' + Math.round(42 + f * 8) + '%)';};
  const shapes = [], first = venue.sections.filter(s => s.level === levels[0]).length;
  // Stage venues: a fan of levels below the stage. Fields: rings of sections around the pitch.
  const cy = stage ? 44 : h / 2, sx = stage ? 0.8 : 1.4, band = stage ? [96, 342] : [100, 192], gap = 8;
  const depth = (band[1] - band[0] - gap * (levels.length - 1)) / levels.length;
  ctx.fillStyle = '#f4f6f7'; ctx.fillRect(0, 0, w, h);
  if (stage) {
    ctx.fillStyle = '#14232b'; ctx.beginPath(); ctx.roundRect(cx - 100, 8, 200, 34, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 13px -apple-system, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('STAGE', cx, 30);
  } else {
    ctx.fillStyle = '#5c9c5a'; ctx.beginPath(); ctx.roundRect(cx - 100, cy - 50, 200, 100, 16); ctx.fill();
    ctx.strokeStyle = '#ffffff99'; ctx.lineWidth = 2; ctx.strokeRect(cx - 84, cy - 38, 168, 76); ctx.beginPath(); ctx.moveTo(cx, cy - 38); ctx.lineTo(cx, cy + 38); ctx.stroke();
  }
  levels.forEach((level, li) => {
    const list = venue.sections.filter(s => s.level === level), inner = band[0] + li * (depth + gap), outer = inner + depth;
    const span = stage ? Math.PI * 0.84 : Math.PI * 2 * Math.min(1, list.length / first), start = stage ? Math.PI * 0.08 : Math.PI / 2 - span / 2;
    list.forEach((s, i) => {
      const a0 = start + span * i / list.length + 0.006, a1 = start + span * (i + 1) / list.length - 0.006, st = stats.get(s.section_id);
      ctx.beginPath(); ctx.ellipse(cx, cy, outer * sx, outer, 0, a0, a1); ctx.ellipse(cx, cy, inner * sx, inner, 0, a1, a0, true); ctx.closePath();
      ctx.fillStyle = st ? heat(st.min) : '#d5dbdf'; ctx.fill();
      ctx.lineWidth = s.section_id === selected ? 3 : 1; ctx.strokeStyle = s.section_id === selected ? '#14232b' : '#ffffff'; ctx.stroke();
      const mid = (a0 + a1) / 2, rr = (inner + outer) / 2;
      // The section and, where tickets are listed, its cheapest all-in price, as a fan sees them on a resale map.
      const lx = cx + Math.cos(mid) * rr * sx, ly = cy + Math.sin(mid) * rr, small = (a1 - a0) * rr * sx < 46;
      ctx.fillStyle = st ? '#ffffff' : '#66757e'; ctx.font = '600 ' + (small ? 9 : 11) + 'px -apple-system, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(/^\d+$/.test(s.section_id) ? s.section_id : s.name, lx, st ? ly - (small ? 2 : 4) : ly + 4);
      if (st) {ctx.font = '800 ' + (small ? 10 : 13) + 'px -apple-system, sans-serif'; ctx.fillText('$' + Math.round(st.min / 100), lx, ly + (small ? 9 : 11));}
      shapes.push({id: s.section_id, inner, outer, a0, a1});
    });
  });
  canvas.addEventListener('click', e => {
    const box = canvas.getBoundingClientRect(), x = (e.clientX - box.left) * w / box.width - cx, y = (e.clientY - box.top) * h / box.height - cy;
    const rad = Math.hypot(x / sx, y);
    let ang = Math.atan2(y, x / sx); if (ang < 0) ang += Math.PI * 2;
    const hit = shapes.find(s => rad >= s.inner && rad <= s.outer && [ang, ang + Math.PI * 2].some(a => a >= s.a0 && a <= s.a1));
    if (hit) onPick(hit.id === selected ? '' : hit.id);
  });
  return canvas;
}

// ---------- confirmations and forms ----------
function confirmDialog({title, text, confirm, cancel = 'Cancel', danger = false}) {
  return new Promise(resolve => {
    dialog.replaceChildren(el('form', {method: 'dialog'}, el('h2', {}, title), ...[].concat(text).map(t => el('p', {}, t)),
      el('div', {class: 'form-actions'}, el('button', {type: 'submit', value: 'cancel', 'data-action': 'dialog-cancel'}, cancel),
        el('button', {type: 'submit', value: 'ok', class: danger ? 'tr-primary' : 'primary', 'data-action': 'dialog-confirm'}, confirm))));
    dialog.onclose = () => resolve(dialog.returnValue === 'ok');
    dialog.returnValue = '';
    dialog.showModal();
  });
}
// A form dialog: fields are built by `build`, `submit` gets the form; it stays open on a refusal and shows the reason.
function formDialog({title, intro, build, submitLabel, submit}) {
  const error = el('p', {class: 'form-error', role: 'alert'});
  const extra = el('div', {class: 'tr-dialog-extra'});
  const form = el('form', {onsubmit: async e => {
    e.preventDefault();
    error.textContent = ''; extra.replaceChildren();
    const ok = await submit(form, {error, extra});
    if (ok) dialog.close();
  }}, el('h2', {}, title), intro ? el('p', {class: 'tr-sub'}, intro) : '', build(), error, extra,
  el('div', {class: 'form-actions'}, el('button', {type: 'button', 'data-action': 'dialog-cancel', onclick: () => {dialog.close(); say('Nothing was changed.');}}, 'Cancel'),
    el('button', {type: 'submit', class: 'tr-primary', 'data-action': 'dialog-submit'}, submitLabel)));
  dialog.replaceChildren(form);
  dialog.onclose = null;
  dialog.showModal();
  return form;
}
const field = (label, input, help) => el('label', {class: 'tr-field'}, el('span', {}, label), input, help ? el('small', {}, help) : '');
const dollarsIn = (name, cents, attrs = {}) => el('input', {type: 'number', name, step: '0.01', min: '1', value: cents === null || cents === undefined ? '' : (cents / 100).toFixed(2), inputmode: 'decimal', ...attrs});
const cents = value => value === '' || value === null || value === undefined ? null : Math.round(Number(value) * 100);
const radios = (name, options, checked) => el('div', {class: 'tr-options', role: 'radiogroup'}, ...options.map(([value, label, help]) =>
  el('label', {}, el('input', {type: 'radio', name, value, checked: value === checked ? 'checked' : false}), el('span', {}, label, help ? el('small', {}, help) : ''))));

// ---------- writes ----------
// expected_version is the version the current page was drawn from. A request ID is reused only after a lost response,
// so the retry is the same request and cannot apply twice; any answered failure clears it.
async function write(tool, args, {done, quiet = false} = {}) {
  if (busy) return null;
  const signature = tool + JSON.stringify(args) + JSON.stringify(pageVersion);
  if (!pending.has(signature)) pending.set(signature, 'web-' + crypto.randomUUID());
  busy = true; loading(true);
  try {
    const result = await call(tool, {...args, expected_version: pageVersion, request_id: pending.get(signature)});
    pending.delete(signature);
    await refresh({keepStatus: true});
    if (!quiet) say(done);
    return result;
  } catch (error) {
    if (error.code !== 'connection_lost') pending.delete(signature);
    fail(error);
    throw error;
  } finally {busy = false; loading(false);}
}
// The same, for a form in a dialog: a refusal is shown in the dialog as well, which stays open.
async function writeFrom(tool, args, done, {error}) {
  try {await write(tool, args, {done}); return true;} catch (e) {error.textContent = e.message; return false;}
}

// ---------- views ----------
async function showExplore(r) {
  const query = r.a;
  if (query) searchBox.value = query;
  const found = await call(T.search, {query, limit: 100});
  setVersion(found);
  const upcoming = found.shows.filter(s => !s.ended && s.status !== 'cancelled'), past = found.shows.filter(s => s.ended || s.status === 'cancelled');
  const card = s => link(['show', s.show_id], {class: 'tr-showcard', 'data-show': s.show_id}, poster(s, 'small'),
    el('span', {}, el('strong', {}, s.title), el('small', {}, s.starts_at ? dayOf(s.starts_at) + ' · ' + hourOf(s.starts_at) : 'Date to be announced'),
      el('small', {}, s.venue_name + ' · ' + s.city), el('span', {class: 'tr-row'}, statusBadge(s),
        s.lowest_all_in_per_ticket_cents !== null ? badge('From ' + money(s.lowest_all_in_per_ticket_cents) + ' all-in') : badge('No tickets listed', 'grey'))));
  const byMonth = list => {
    const groups = new Map();
    for (const s of list) {const m = monthOf(s.starts_at ?? s.original_starts_at); groups.set(m, [...(groups.get(m) || []), s]);}
    return [...groups].flatMap(([m, shows]) => [el('h3', {class: 'tr-month'}, m), el('div', {class: 'tr-grid'}, ...shows.map(card))]);
  };
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, query ? 'Results for “' + query + '”' : 'Explore events'),
    el('p', {class: 'tr-sub'}, plural(upcoming.length, 'upcoming event') + (past.length ? ' · ' + plural(past.length, 'past event') : '')),
    ...(upcoming.length ? byMonth(upcoming) : [empty('No upcoming events', query ? 'Nothing coming up matches “' + query + '”.' : 'There are no upcoming events yet.')]),
    ...(past.length ? [el('details', {class: 'tr-card'}, el('summary', {}, 'Past and cancelled events (' + past.length + ')'), ...byMonth([...past].reverse()))] : []));
}
function statusBadge(s) {
  if (s.status === 'cancelled') return badge('Cancelled', 'bad');
  if (s.status === 'postponed') return badge('Postponed', 'warn');
  if (s.ended) return badge('Ended', 'grey');
  if (s.started) return badge('Happening now', 'warn');
  if (s.status === 'rescheduled') return badge('Rescheduled', 'warn');
  return s.listing_open ? badge('On sale', 'good') : badge('Resale closed', 'grey');
}
// The same change, on the card of a listing, sale or purchase of that show, in terms of that record's own state.
function cardBanner(kind, r) {
  const status = r.show_status, onSale = ['active', 'paused'].includes(r.status), refunded = r.status === 'refunded';
  if (!['postponed', 'rescheduled', 'cancelled'].includes(status)) return '';
  const text = {
    listing: {postponed: onSale ? 'Event postponed: this listing is paused until a new date is set.' : 'Event postponed; a new date will follow.',
      rescheduled: 'Event rescheduled to ' + when(r.starts_at) + (onSale ? '; this listing stays up for the new date.' : '.'),
      cancelled: r.status === 'closed' ? 'Event cancelled: this listing is closed.' : 'Event cancelled.'},
    sale: {postponed: r.payout?.status === 'on_hold' ? 'Event postponed: the payout is on hold until a new date is set.' : 'Event postponed; a new date will follow.',
      rescheduled: 'Event rescheduled to ' + when(r.starts_at) + (r.payout?.status === 'pending' ? '; the payout follows the new date.' : '.'),
      cancelled: r.status === 'cancelled_show' ? 'Event cancelled: the sale and its payout are cancelled, with no fee.' : 'Event cancelled.'},
    purchase: {postponed: refunded ? 'Event postponed; a new date will follow.' : 'Event postponed: your tickets stay valid for the new date.',
      rescheduled: 'Event rescheduled to ' + when(r.starts_at) + (refunded ? '.' : '; the tickets stay valid.') + (r.refundable_until ? ' A refund is open until ' + when(r.refundable_until) + '.' : ''),
      cancelled: (r.refunds || []).some(x => x.reason === 'show_cancelled') ? 'Event cancelled: the purchase is refunded to your card.' : 'Event cancelled.'},
  }[kind][status];
  return el('div', {class: 'tr-banner' + (status === 'cancelled' ? ' bad' : ''), 'data-card-banner': status}, text);
}
function changeBanner(show) {
  if (show.status === 'cancelled') return el('div', {class: 'tr-banner bad', 'data-banner': 'cancelled'}, 'This event is cancelled. Listings are closed, purchases are refunded to your card, and unpaid sales are cancelled with no fees.');
  if (show.status === 'postponed') return el('div', {class: 'tr-banner', 'data-banner': 'postponed'}, 'This event is postponed. It was planned for ' + when(show.original_starts_at) + '. Your listings are paused and payouts are on hold until a new date is set; your tickets stay valid.');
  if (show.status === 'rescheduled') return el('div', {class: 'tr-banner', 'data-banner': 'rescheduled'}, 'This event moved to ' + when(show.starts_at) + ' (originally ' + when(show.original_starts_at) + '). Your tickets stay valid for the new date.'
    + (show.rules.reschedule_refund_until ? ' Purchases made before the change can be refunded until ' + when(show.rules.reschedule_refund_until) + '.' : ''));
  return '';
}

async function showEvent(r) {
  // #/show/<show>/<quantity>/<section>/<chosen listing>/<"together">/<max all-in per ticket, cents>/<"delivery" sort>
  const id = r.a, quantity = Number(r.b) || 2, section = r.c || '', picked = r.d || '', together = r.e === 'together', max = Number(r.f) || 0, soonest = r.g === 'delivery';
  const {show} = await call(T.show, {show_id: id});
  const filters = {show_id: id, quantity, limit: 200, ...(together ? {adjacent_only: true} : {}), ...(max ? {max_all_in_per_ticket_cents: max} : {})};
  const [market, wallet, venue] = [await call(T.market, filters), await call(T.wallet, {show_id: id}), await call(T.venue, {venue_id: show.venue.venue_id})];
  setVersion(market);
  const listings = market.listings.filter(l => !section || l.section_id === section);
  if (soonest) listings.sort((x, y) => Date.parse(x.for_quantity.deliver_by) - Date.parse(y.for_quantity.deliver_by) || x.for_quantity.all_in_per_ticket_cents - y.for_quantity.all_in_per_ticket_cents);
  const stats = new Map();
  for (const l of market.listings) {const st = stats.get(l.section_id) || {min: Infinity, n: 0}; st.min = Math.min(st.min, l.for_quantity.all_in_per_ticket_cents); st.n++; stats.set(l.section_id, st);}
  const chosen = market.listings.find(l => l.listing_id === picked) || null;
  const held = wallet.tickets.filter(k => k.status === 'held'), mine = wallet.tickets.filter(k => k.status !== 'void');
  const view = (o = {}) => go('show', id, String(o.quantity ?? quantity), o.section ?? section, o.picked ?? '', (o.together ?? together) ? 'together' : '',
    (o.max ?? max) ? String(o.max ?? max) : '', (o.soonest ?? soonest) ? 'delivery' : '');
  const pick = next => view({section: next});
  const header = el('section', {class: 'tr-event', 'aria-label': 'Event'}, poster({...show, venue_name: show.venue.name}),
    el('div', {}, el('div', {class: 'tr-row'}, badge(KIND[show.kind]), statusBadge(show)), el('h2', {}, show.title),
      el('p', {class: 'tr-when'}, show.starts_at ? dayOf(show.starts_at) + ' · ' + hourOf(show.starts_at) : 'New date to be announced'),
      show.original_starts_at ? el('p', {class: 'tr-where'}, 'Originally ' + when(show.original_starts_at)) : '',
      el('p', {class: 'tr-where'}, show.venue.name + ' · ' + show.venue.city),
      el('div', {class: 'tr-actions'},
        held.length && can(T.create) && show.listing_open ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'sell', onclick: () => go('sell', id)}, 'Sell your tickets') : '',
        can(T.alert) && (show.listing_open || show.status === 'postponed') ? el('button', {type: 'button', 'data-action': 'set-alert', onclick: () => alertForm(show, venue.venue)}, '🔔 Set price alert') : '')));
  const rules = el('section', {class: 'tr-card tr-rules', 'aria-label': 'Resale rules'}, el('h3', {}, 'Resale rules for this event'),
    el('dl', {},
      el('dt', {}, 'Price cap'), el('dd', {'data-rule': 'cap'}, show.rules.price_cap_ratio === null ? 'No cap: ' + show.venue.city + ' does not limit resale prices'
        : Math.round(show.rules.price_cap_ratio * 100) + '% of face value (' + show.venue.city + ' rule)'),
      el('dt', {}, 'Listings close'), el('dd', {'data-rule': 'cutoff'}, plural(show.rules.listing_cutoff_hours, 'hour') + ' before the start' + (show.listing_cutoff_at ? ' (' + when(show.listing_cutoff_at) + ')' : '')),
      el('dt', {}, 'Delivery'), el('dd', {'data-rule': 'delivery'}, show.rules.delivery_methods.map(m => DELIVERY[m]).join(', ') + (show.rules.delivery_methods.length === 1 ? ' only' : '')),
      el('dt', {}, 'If rescheduled'), el('dd', {'data-rule': 'refund'}, show.rules.reschedule_refund_days ? 'Purchases can be refunded for ' + plural(show.rules.reschedule_refund_days, 'day') + ' after the change'
        + (show.rules.reschedule_refund_until ? ', until ' + when(show.rules.reschedule_refund_until) : '') : 'No refunds'),
      el('dt', {}, 'Face value'), el('dd', {}, faceSummary(show))));
  const seating = el('details', {class: 'tr-card tr-seating'}, el('summary', {}, 'Seating plan: ' + plural(venue.venue.sections.length, 'section') + ', ' + venue.venue.seat_count.toLocaleString('en-US') + ' seats'),
    el('ul', {}, ...venue.venue.sections.map(s => el('li', {}, el('strong', {}, sectionName(s.section_id)), ' · ' + s.level + ' · Rows ' + s.rows[0].row + '–' + s.rows.at(-1).row
      + ' · ' + s.seat_count.toLocaleString('en-US') + ' seats' + (s.rows.some(x => x.obstructed_seats.length) ? ' · some obstructed views' : '')))));
  // The quantity sits at the top of the tickets, as on StubHub: a button that opens "How many tickets?".
  const qty = el('button', {type: 'button', class: 'tr-qty', 'data-action': 'quantity', 'aria-haspopup': 'dialog', onclick: () => quantityDialog(quantity, n => view({quantity: n}))},
    plural(quantity, 'ticket') + ' ▾');
  const prices = [0, 3000, 5000, 7500, 10000, 15000, 20000, 30000];
  if (max && !prices.includes(max)) prices.push(max);
  const priceCap = el('select', {name: 'max', 'aria-label': 'Maximum price per ticket', onchange: e => view({max: Number(e.target.value)})},
    ...prices.sort((x, y) => x - y).map(c => el('option', {value: String(c), selected: c === max ? 'selected' : false}, c ? 'Up to ' + money(c) + ' each' : 'Any price')));
  const adjacent = el('label', {}, el('input', {type: 'checkbox', name: 'together', checked: together ? 'checked' : false, onchange: e => view({together: e.target.checked})}), 'Seats together');
  const order = el('select', {name: 'sort', 'aria-label': 'Sort tickets', onchange: e => view({soonest: e.target.value === 'delivery'})},
    el('option', {value: 'price', selected: soonest ? false : 'selected'}, 'Lowest price'), el('option', {value: 'delivery', selected: soonest ? 'selected' : false}, 'Soonest delivery'));
  const list = el('section', {'aria-label': 'Tickets'}, chosen ? checkout(show, chosen, quantity) : '',
    el('div', {class: 'tr-listhead'}, qty, priceCap, adjacent, order, section ? el('button', {type: 'button', 'data-action': 'all-sections', onclick: () => pick('')}, 'Show all sections') : ''),
    el('h3', {class: 'tr-count'}, plural(listings.length, 'listing') + ' for ' + plural(quantity, 'ticket') + (section ? ' in ' + sectionName(section) : '') + (soonest ? ', soonest delivery first' : ', cheapest first')),
    ...(listings.length ? pageOf(listings, l => ticketCard(l, l.listing_id === picked, () => view({picked: l.listing_id})), picked)
      : [empty(market.listings.length ? 'Nothing in ' + sectionName(section) : 'No tickets for ' + plural(quantity, 'ticket'), show.listing_open === false && show.status !== 'postponed'
        ? 'Resale for this event is closed.' : 'Try another quantity or section, or set a price alert.')]));
  const mapCard = el('section', {class: 'tr-map', 'aria-label': 'Section map'},
    sectionMap(venue.venue, show.kind !== 'sports', stats, section, pick),
    el('div', {class: 'tr-chips', 'aria-label': 'Sections with tickets'}, el('button', {type: 'button', 'data-section': '', 'aria-pressed': String(!section), onclick: () => pick('')}, 'All sections'),
      ...[...stats].sort((a, b) => a[1].min - b[1].min).map(([sid, st]) => {
        const chip = el('button', {type: 'button', 'data-section': sid, 'aria-pressed': String(section === sid), onclick: () => pick(section === sid ? '' : sid)},
          el('span', {class: 'tr-dot', 'aria-hidden': 'true'}), sectionName(sid) + ' · from ' + money(st.min));
        return chip;
      })));
  const mins = [...stats.values()].map(x => x.min), lo = Math.min(...mins), hi = Math.max(...mins);
  for (const chip of mapCard.querySelectorAll('[data-section]')) {
    const st = stats.get(chip.dataset.section);
    if (st) chip.querySelector('.tr-dot').style.setProperty('--heat', 'hsl(' + Math.round(172 - (hi > lo ? (st.min - lo) / (hi - lo) : 0) * 160) + ',62%,45%)');
  }
  const yours = mine.length ? el('section', {class: 'tr-card', 'aria-label': 'Your tickets'}, el('h3', {}, 'Your tickets for this event'),
    el('p', {class: 'tr-sub'}, seatsText(mine.map(k => k.seat_id)) + ' · ' + [...new Set(mine.map(k => statusWord(k.status)))].join(', ')),
    link(['wallet'], {}, 'Open My tickets')) : '';
  main.replaceChildren(changeBanner(show), header,
    el('div', {class: 'tr-layout'}, el('div', {class: 'tr-mapcol'}, mapCard, yours), list),
    el('div', {class: 'tr-details'}, rules, seating));
}
// The first 12 tickets, cheapest first, and a button for the rest (the chosen one always shows).
function pageOf(list, render, picked) {
  const SIZE = 12, at = Math.max(SIZE, list.findIndex(l => l.listing_id === picked) + 1), more = list.slice(at);
  const holder = el('div', {class: 'tr-more'});
  if (more.length) holder.append(el('button', {type: 'button', 'data-action': 'more', onclick: () => holder.replaceWith(...more.map(render))}, 'Show ' + plural(more.length, 'more listing')));
  return [...list.slice(0, at).map(render), holder];
}
function faceSummary(show) {
  const tiers = new Map();
  for (const f of show.face_values) tiers.set(f.face_value_cents, [...(tiers.get(f.face_value_cents) || []), f]);
  return [...tiers].sort((a, b) => b[0] - a[0]).map(([c, list]) => money(c) + ' (' + (list.length > 3 ? plural(list.length, 'section') : list.map(f => sectionName(f.section_id)).join(', '))
    + (list[0].price_cap_per_ticket_cents ? ', resale up to ' + money(list[0].price_cap_per_ticket_cents) : '') + ')').join(' · ');
}
// "Row B · Seats 14–15" for seats in one row.
function rowSeats(ids) {
  const nums = ids.map(id => Number(id.split('-')[2])).sort((a, b) => a - b), row = ids[0].split('-')[1];
  const runs = [];
  for (const n of nums) {const last = runs.at(-1); if (last && n === last[1] + 1) last[1] = n; else runs.push([n, n]);}
  return 'Row ' + row + ' · ' + (nums.length === 1 ? 'Seat ' : 'Seats ') + runs.map(([a, b]) => a === b ? String(a) : a + '–' + b).join(', ');
}
// A listing row: the section, the row and the seats for the chosen quantity, whether they are together, its features,
// and the all-in price per ticket.
function ticketCard(l, pressed, onclick) {
  const q = l.for_quantity, features = [l.aisle ? 'Aisle seat' : '', l.obstructed_view ? 'Obstructed view' : '', SPLIT_SHORT[l.split_rule], l.own ? 'Your listing' : ''].filter(Boolean);
  return el('button', {type: 'button', class: 'tr-ticket', 'data-listing': l.listing_id, 'aria-pressed': String(pressed), onclick},
    el('span', {}, el('strong', {}, sectionName(l.section_id)), el('span', {class: 'tr-seatline'}, rowSeats(q.seat_ids)),
      el('small', {class: q.adjacent ? 'tr-together' : 'tr-apart'}, q.adjacent ? plural(q.quantity, 'ticket') + ' together' : plural(q.quantity, 'ticket') + ', not side by side'),
      el('small', {}, features.join(' · ')),
      el('small', {}, DELIVERY[l.delivery_method] + ' · delivered by ' + when(q.deliver_by))),
    el('span', {class: 'tr-price'}, el('b', {}, money(q.all_in_per_ticket_cents)), el('small', {}, 'incl. fees')));
}
function quantityDialog(current, choose) {
  dialog.replaceChildren(el('form', {method: 'dialog', class: 'tr-qty-dialog'}, el('h2', {}, 'How many tickets?'),
    el('p', {class: 'tr-sub'}, 'Prices and seats below are for this many tickets.'),
    el('div', {class: 'tr-qty-grid'}, ...[1, 2, 3, 4, 5, 6].map(n => el('button', {type: 'submit', value: String(n), 'data-quantity': String(n), 'aria-pressed': String(n === current)}, String(n)))),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', value: 'cancel', 'data-action': 'dialog-cancel'}, 'Cancel'))));
  dialog.returnValue = '';
  dialog.onclose = () => {const n = Number(dialog.returnValue); if (n) choose(n);};
  dialog.showModal();
}
function priceBreakdown(q) {
  dialog.replaceChildren(el('form', {method: 'dialog', class: 'tr-breakdown'}, el('h2', {}, 'Price breakdown'),
    el('div', {class: 'tr-lines'},
      el('span', {}, 'Tickets'), el('span', {'data-line': 'tickets'}, q.quantity + ' × ' + money(q.price_per_ticket_cents)),
      el('span', {}, 'Fees'), el('span', {'data-line': 'fees'}, q.quantity + ' × ' + money(q.buyer_fee_per_ticket_cents)),
      el('span', {class: 'total'}, 'Total price'), el('span', {class: 'total'}, money(q.total_cents))),
    el('p', {class: 'tr-sub'}, 'Fees are Turnrow\'s service fee: ' + account.fee_schedule.buyer_fee_rate_bp / 100 + '% of the ticket price plus ' + money(account.fee_schedule.buyer_fee_per_ticket_cents) + ' per ticket.'),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', value: 'close', 'data-action': 'dialog-cancel'}, 'Close'))));
  dialog.onclose = null;
  dialog.showModal();
}
function checkout(show, l, quantity) {
  const q = l.for_quantity, max = dollarsIn('max_total', q.total_cents, {'aria-label': 'Maximum total'});
  const box = el('section', {class: 'tr-checkout', 'aria-label': 'Checkout', 'data-checkout': l.listing_id},
    el('h3', {}, sectionName(l.section_id) + ' · ' + rowSeats(q.seat_ids)), el('p', {class: 'tr-sub'}, plural(quantity, 'ticket') + ' · ' + (q.adjacent ? 'Seated together' : 'Not side by side') + ' · sold by ' + (l.own ? 'you' : 'another fan')),
    el('h4', {}, 'Order summary'),
    el('div', {class: 'tr-lines'},
      el('span', {}, 'Tickets'), el('span', {}, quantity + ' × ' + money(q.all_in_per_ticket_cents)),
      el('span', {class: 'total'}, 'Total price'), el('span', {class: 'total', 'data-total': String(q.total_cents)}, money(q.total_cents))),
    el('button', {type: 'button', class: 'tr-link', 'data-action': 'price-breakdown', onclick: () => priceBreakdown(q)}, 'Price breakdown'),
    el('p', {class: 'tr-sub'}, DELIVERY[l.delivery_method] + ' · the seller must deliver by ' + when(q.deliver_by)),
    can(T.buy) ? field('Maximum total I will pay', max, 'If the price rises before you buy, Turnrow charges nothing and tells you the new total.') : '',
    can(T.buy) ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'buy', onclick: async () => {
      try {
        const out = await write(T.buy, {listing_id: l.listing_id, quantity, max_total_cents: cents(max.value)}, {quiet: true});
        if (out) {flash = 'Bought ' + plural(quantity, 'ticket') + ' for ' + money(out.purchase.total_cents) + '. Delivery is due by ' + when(out.purchase.deliver_by) + '.'; go('purchases');}
      } catch (e) {
        if (e.code === 'price_above_max') {const m = /\$[\d,]+\.\d\d/.exec(e.detail || ''); if (m) fail(Object.assign(Error('The total is now ' + m[0] + ', above your maximum. Nothing was charged.'), {code: e.code}));}
      }
    }}, 'Buy ' + plural(quantity, 'ticket') + ' for ' + money(q.total_cents)) : '',
    el('p', {class: 'tr-guarantee'}, el('strong', {}, 'Turnrow guarantee. '), 'Every order is covered: valid tickets delivered on time, or comparable seats or your money back.'));
  return box;
}
const statusWord = s => ({held: 'In your wallet', listed: 'Listed', sold: 'Sold, awaiting transfer', transferred: 'Transferred', void: 'Void'}[s] || s);

function alertForm(show, venue) {
  formDialog({title: 'Set a price alert', intro: 'Turnrow tells you once when another fan lists seats that fit. It stops at the listing cutoff, or earlier if you set an expiry.',
    build: () => el('div', {},
      field('Tickets', el('select', {name: 'quantity'}, ...[1, 2, 3, 4, 5, 6].map(n => el('option', {value: String(n), selected: n === 2 ? 'selected' : false}, String(n))))),
      field('Maximum all-in price per ticket', dollarsIn('max', null, {required: true}), 'Including Turnrow\'s fees.'),
      el('label', {class: 'tr-field'}, el('span', {}, el('input', {type: 'checkbox', name: 'adjacent', checked: 'checked'}), ' Seats together only')),
      el('fieldset', {class: 'tr-field'}, el('span', {}, 'Sections (leave all unticked for any section)'),
        el('div', {class: 'tr-chips'}, ...show.face_values.map(f => el('label', {}, el('input', {type: 'checkbox', name: 'section', value: f.section_id}), ' ' + sectionName(f.section_id))))),
      field('Stop watching on (optional)', el('input', {type: 'datetime-local', name: 'expires'}), 'In ' + zoneLabel() + '.')),
    submitLabel: 'Save alert',
    submit: async (form, ui) => {
      const f = new FormData(form), args = {show_id: show.show_id, quantity: Number(f.get('quantity')), max_all_in_per_ticket_cents: cents(f.get('max')), adjacent_only: f.get('adjacent') === 'on'};
      const sections = f.getAll('section');
      if (sections.length) args.section_ids = sections;
      if (f.get('expires')) args.expires_at = instantOf(f.get('expires'));
      try {await write(T.alert, args, {done: 'Price alert saved.'}); return true;}
      catch (e) {
        ui.error.textContent = e.message;
        if (e.code === 'already_true') {
          const id = /\b(mkt|lst)-[a-z0-9-]+/.exec(e.detail || '')?.[0];
          if (id) {
            const {listing} = await call(T.listing, {listing_id: id, quantity: args.quantity});
            ui.extra.replaceChildren(el('p', {class: 'tr-sub'}, 'This listing already fits:'), ticketCard(listing, false, () => {dialog.close(); go('show', show.show_id, String(args.quantity), '', id);}));
          }
        }
        return false;
      }
    }});
}
const zoneLabel = () => parts({timeZoneName: 'long'}, Date.parse('2026-01-15T12:00:00Z')).timeZoneName.replace(/ Standard Time$/, ' time');

async function showSell(r) {
  const id = r.a;
  const {show} = await call(T.show, {show_id: id});
  const wallet = await call(T.wallet, {show_id: id, status: ['held']});
  setVersion(wallet);
  if (!wallet.tickets.length) {main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'Sell tickets'), empty('No tickets to sell', 'You have no tickets in your wallet for ' + show.title + ' that are not already listed or sold.', link(['show', id], {}, 'Back to the event'))); return;}
  const rows = new Map();
  for (const k of wallet.tickets) rows.set(k.section_id + '|' + k.row, [...(rows.get(k.section_id + '|' + k.row) || []), k]);
  const cap = sec => show.face_values.find(f => f.section_id === sec)?.price_cap_per_ticket_cents ?? null;
  const preview = el('div', {class: 'tr-payout', 'aria-live': 'polite', 'data-preview': ''}, 'Choose seats and a price to see your payout.');
  const ticketOf = new Map(wallet.tickets.map(k => [k.seat_id, k.ticket_id]));
  const sellArgs = form => sellFields(form, ticketOf);
  const form = el('form', {class: 'tr-steps', onsubmit: async e => {
    e.preventDefault();
    const a = sellArgs(form);
    formError.textContent = '';
    try {
      const out = await write(T.create, a, {quiet: true});
      if (out) {flash = 'Listed ' + seatsText(out.listing.seat_ids) + ' at ' + money(out.listing.price_in_effect_cents) + ' each.'; go('listings');}
    } catch (error) {formError.textContent = error.message;}
  }});
  const formError = el('p', {class: 'form-error', role: 'alert', 'data-form-error': ''});
  const update = async () => {
    const a = sellArgs(form);
    if (!a.ticket_ids.length || !a.price_per_ticket_cents) return;
    try {
      const {quote} = await call(T.preview, {side: 'sell', ticket_ids: a.ticket_ids, price_per_ticket_cents: a.price_per_ticket_cents});
      const paid = quote.paid_per_ticket_cents.reduce((n, x) => n + x, 0) / quote.paid_per_ticket_cents.length;
      preview.replaceChildren(el('div', {}, 'You receive ', el('b', {'data-payout': String(quote.payout_cents)}, money(quote.payout_cents)), ' for ' + plural(quote.quantity, 'ticket')
        + ' (' + money(quote.payout_per_ticket_cents) + ' each after the ' + money(quote.seller_fee_cents) + ' seller fee).'),
      el('div', {}, 'You paid ' + money(Math.round(paid)) + ' per ticket' + (quote.payout_per_ticket_cents < paid ? ': this payout is below what you paid.' : '.')),
      quote.price_cap_per_ticket_cents ? el('div', {}, 'The cap for this section is ' + money(quote.price_cap_per_ticket_cents) + ' per ticket.') : '',
      ...quote.problems.map(p => el('div', {class: 'form-error'}, MESSAGES[p] || p)));
    } catch (e) {preview.textContent = e.message;}
  };
  form.addEventListener('input', () => {clearTimeout(form.timer); form.timer = setTimeout(update, 250);});
  form.append(
    el('section', {class: 'tr-step'}, el('h3', {}, 'Which tickets?'), el('p', {class: 'tr-sub'}, 'A listing holds seats from one section and row.'),
      ...[...rows].map(([key, list]) => el('fieldset', {class: 'tr-options'}, el('span', {}, el('strong', {}, seatsText(list.map(k => k.seat_id), {short: true}))),
        ...list.map(k => el('label', {}, el('input', {type: 'checkbox', name: 'ticket', value: k.seat_id}),
          el('span', {}, 'Seat ' + k.seat_number + (k.aisle ? ' (aisle)' : ''), el('small', {}, 'Face ' + money(k.face_value_cents) + ' · you paid ' + money(k.paid_cents)
            + (cap(k.section_id) ? ' · resale up to ' + money(cap(k.section_id)) : '')))))))),
    el('section', {class: 'tr-step'}, el('h3', {}, 'How can buyers split them?'),
      radios('split', Object.entries(SPLITS).map(([v, l]) => [v, l, {any: 'Buyers choose how many.', all_together: 'One buyer takes every seat.', pairs_only: 'Only even numbers of seats.', no_single_left: 'No sale leaves one seat behind.'}[v]]), 'all_together')),
    el('section', {class: 'tr-step'}, el('h3', {}, 'Delivery'),
      radios('delivery', show.rules.delivery_methods.map(m => [m, DELIVERY[m], m === 'instant' ? 'Delivered at the moment of sale; needs the tickets\' barcodes.' : 'You transfer the tickets to the buyer after the sale.']), show.rules.delivery_methods[0]),
      field('Tickets in hand from (optional)', el('input', {type: 'datetime-local', name: 'in_hand'}), 'Leave empty if you can transfer them now. In ' + zoneLabel() + '.')),
    el('section', {class: 'tr-step'}, el('h3', {}, 'Price per ticket'),
      radios('pricing', [['fixed', 'Fixed price', 'Buyers pay the price you set.'], ['match_lowest', 'Match the lowest', 'Turnrow sells at ' + money(account.rules.match_lowest_undercut_cents) + ' below the cheapest other listing in your section, never below your floor and never above your price.']], 'fixed'),
      field('Price per ticket', dollarsIn('price', null, {required: true})),
      field('Floor (for "Match the lowest")', dollarsIn('floor', null)),
      preview),
    el('section', {class: 'tr-step'}, el('h3', {}, 'When should the listing end?'),
      field('Take it down on (optional)', el('input', {type: 'datetime-local', name: 'expires'}), 'Otherwise it stays up until it sells or listings close (' + when(show.listing_cutoff_at) + '). In ' + zoneLabel() + '.')),
    formError, el('div', {class: 'tr-actions'}, link(['show', id], {}, 'Back to the event'), el('button', {type: 'submit', class: 'tr-primary', 'data-action': 'list'}, 'List tickets')));
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'Sell tickets'), el('p', {class: 'tr-sub'}, show.title + ' · ' + dayOf(show.starts_at) + ' · ' + hourOf(show.starts_at) + ' · ' + show.venue.name), form);
}
function sellFields(form, ticketOf) {
  const f = new FormData(form), a = {ticket_ids: f.getAll('ticket').map(seat => ticketOf.get(seat)), price_per_ticket_cents: cents(f.get('price')), split_rule: f.get('split'), delivery_method: f.get('delivery')};
  if (f.get('pricing') === 'match_lowest') {a.pricing = 'match_lowest'; a.floor_cents = cents(f.get('floor'));}
  if (f.get('in_hand')) a.in_hand_at = instantOf(f.get('in_hand'));
  if (f.get('expires')) a.expires_at = instantOf(f.get('expires'));
  return a;
}

async function showWallet() {
  const {tickets, version} = await call(T.wallet, {});
  setVersion({version});
  const shows = new Map((await call(T.search, {limit: 100})).shows.map(x => [x.show_id, x]));
  const groups = new Map();
  for (const k of tickets) groups.set(k.show_id, [...(groups.get(k.show_id) || []), k]);
  const card = ([showId, list]) => {
    const first = list[0], show = shows.get(showId) || {show_id: showId, title: first.show_title, kind: 'concert', venue_name: first.venue_name, starts_at: first.starts_at};
    const held = list.filter(k => k.status === 'held');
    return el('section', {class: 'tr-group', 'data-show': showId}, el('div', {class: 'tr-group-head'}, poster(show, 'small'),
      el('div', {}, link(['show', showId], {}, el('strong', {}, first.show_title)), el('br'), el('small', {}, (first.starts_at ? dayOf(first.starts_at) + ' · ' + hourOf(first.starts_at) : 'New date to be announced') + ' · ' + first.venue_name)),
      held.length && can(T.create) && show.listing_open ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'sell', onclick: () => go('sell', showId)}, 'Sell') : statusBadge(show)),
    el('table', {class: 'tr-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Seat'), el('th', {}, 'Status'), el('th', {}, 'From'), el('th', {}, 'Face value'), el('th', {}, 'Paid'))),
      el('tbody', {}, ...list.map(k => el('tr', {'data-seat': k.seat_id}, el('td', {}, seatsText([k.seat_id]) + (k.aisle ? ' · aisle' : '') + (k.obstructed_view ? ' · obstructed view' : '')),
        el('td', {}, badge(show.ended && k.status === 'held' ? 'Used' : statusWord(k.status), k.status === 'void' ? 'bad' : k.status === 'held' && !show.ended ? 'good' : show.ended ? 'grey' : '')),
        el('td', {}, k.source === 'primary_import' ? k.issuer_label : k.claim_id ? 'Turnrow guarantee replacement' : 'Bought on Turnrow'),
        el('td', {}, money(k.face_value_cents)), el('td', {}, money(k.paid_cents)))))));
  };
  const over = id => shows.get(id)?.ended || shows.get(id)?.status === 'cancelled';
  const all = [...groups], upcoming = all.filter(([id]) => !over(id)).sort((x, y) => Date.parse(x[1][0].starts_at ?? '9999') - Date.parse(y[1][0].starts_at ?? '9999'));
  const past = all.filter(([id]) => over(id)).reverse();
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'My tickets'), el('p', {class: 'tr-sub'}, plural(upcoming.length, 'upcoming event') + ' · ' + plural(past.length, 'past event')),
    ...(upcoming.length ? upcoming.map(card) : [empty('No upcoming tickets', 'Tickets you import or buy on Turnrow appear here.', link(['explore'], {}, 'Explore events'))]),
    ...(past.length ? [el('details', {class: 'tr-card'}, el('summary', {}, 'Past events (' + past.length + ')'), ...past.map(card))] : []));
}
async function showListings() {
  const {listings, version} = await call(T.mine, {});
  setVersion({version});
  const STATUS = {active: ['Active', 'good'], paused: ['Paused', 'warn'], sold: ['Sold', ''], delisted: ['Delisted', 'grey'], closed: ['Closed', 'grey'], expired: ['Expired', 'grey']};
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'My listings'), el('p', {class: 'tr-sub'}, plural(listings.length, 'listing') + ', newest first'),
    ...(listings.length ? listings.map(l => {
      names.set(l.listing_id, 'your listing of ' + seatsText(l.remaining_seat_ids.length ? l.remaining_seat_ids : l.seat_ids));
      const [label, tone] = STATUS[l.status];
      const editable = ['active', 'paused'].includes(l.status);
      return el('section', {class: 'tr-card', 'data-listing': l.listing_id}, el('div', {class: 'tr-spread'},
        el('div', {}, link(['show', l.show_id], {}, el('h3', {}, l.show_title)), el('p', {class: 'tr-sub'}, (l.starts_at ? dayOf(l.starts_at) + ' · ' + hourOf(l.starts_at) : 'Date to be announced'))),
        badge(label, tone)), cardBanner('listing', l),
      el('table', {class: 'tr-table keep'}, el('tbody', {},
        el('tr', {}, el('td', {}, 'Seats'), el('td', {}, seatsText(l.seat_ids) + (editable && l.quantity_remaining !== l.quantity_listed ? ' (' + plural(l.quantity_remaining, 'seat') + ' left)' : ''))),
        el('tr', {}, el('td', {}, 'Price'), el('td', {'data-price': String(l.price_in_effect_cents)}, money(l.price_in_effect_cents) + ' per ticket'
          + (l.pricing === 'match_lowest' ? ' (matching the lowest in your section; your price ' + money(l.price_per_ticket_cents) + ', floor ' + money(l.floor_cents) + ')' : '')
          + ' · you receive ' + money(l.payout_per_ticket_cents) + ' each' + (l.price_cap_per_ticket_cents ? ' · cap ' + money(l.price_cap_per_ticket_cents) : ''))),
        el('tr', {}, el('td', {}, 'Split'), el('td', {}, SPLITS[l.split_rule])),
        el('tr', {}, el('td', {}, 'Delivery'), el('td', {}, DELIVERY[l.delivery_method] + ' · in hand ' + when(l.in_hand_at))),
        el('tr', {}, el('td', {}, 'Ends'), el('td', {}, l.expires_at ? when(l.expires_at) : 'When it sells or listings close')),
        el('tr', {}, el('td', {}, 'Listed'), el('td', {}, when(l.created_at) + (l.price_history.length > 1 ? ' · ' + plural(l.price_history.length - 1, 'price change') : '')
          + (l.delisted_at ? ' · delisted ' + when(l.delisted_at) : ''))),
        l.sale_ids.length ? el('tr', {}, el('td', {}, 'Sales'), el('td', {}, link(['sales'], {}, plural(l.sale_ids.length, 'sale')))) : '')),
      editable && can(T.update) ? el('div', {class: 'tr-actions'},
        el('button', {type: 'button', 'data-action': 'edit-listing', onclick: () => editListing(l)}, 'Edit'),
        el('button', {type: 'button', class: 'tr-danger', 'data-action': 'delist', onclick: async () => {
          if (await confirmDialog({title: 'Take this listing down?', text: [seatsText(l.remaining_seat_ids) + ' for ' + l.show_title + ' come off sale and go back to your wallet.'],
            confirm: 'Delist', cancel: 'Keep it listed', danger: true})) {try {await write(T.delist, {id: l.listing_id}, {done: 'Listing taken down; the seats are back in your wallet.'});} catch {/* shown */}}
          else say('The listing stays up.');
        }}, 'Delist')) : '');
    }) : [empty('No listings yet', 'Sell tickets from My tickets or an event page.', link(['wallet'], {}, 'My tickets'))]));
}
function editListing(l) {
  formDialog({title: 'Edit listing', intro: seatsText(l.remaining_seat_ids) + ' · ' + l.show_title,
    build: () => el('div', {},
      radios('pricing', [['fixed', 'Fixed price'], ['match_lowest', 'Match the lowest (with a floor)']], l.pricing),
      field('Price per ticket', dollarsIn('price', l.price_per_ticket_cents), l.price_cap_per_ticket_cents ? 'The cap is ' + money(l.price_cap_per_ticket_cents) + '.' : ''),
      field('Floor', dollarsIn('floor', l.floor_cents)),
      field('Split', el('select', {name: 'split'}, ...Object.entries(SPLITS).map(([v, t]) => el('option', {value: v, selected: v === l.split_rule ? 'selected' : false}, t)))),
      field('Take it down on (optional)', el('input', {type: 'datetime-local', name: 'expires', value: l.expires_at ? wallOf(l.expires_at) : ''}), 'In ' + zoneLabel() + '.')),
    submitLabel: 'Save changes',
    submit: (form, ui) => {
      const f = new FormData(form), patch = {};
      const price = cents(f.get('price')), floor = cents(f.get('floor')), pricing = f.get('pricing'), expires = f.get('expires') ? instantOf(f.get('expires')) : null;
      if (price !== l.price_per_ticket_cents) patch.price_per_ticket_cents = price;
      if (pricing !== l.pricing) patch.pricing = pricing;
      const wantFloor = pricing === 'match_lowest' ? floor : null;
      if (wantFloor !== l.floor_cents) patch.floor_cents = wantFloor;
      if (f.get('split') !== l.split_rule) patch.split_rule = f.get('split');
      if (expires !== l.expires_at && !(expires && l.expires_at && Date.parse(expires) === Date.parse(l.expires_at))) patch.expires_at = expires;
      if (!Object.keys(patch).length) {ui.error.textContent = 'Nothing changed.'; return false;}
      return writeFrom(T.update, {id: l.listing_id, patch}, 'Listing updated.', ui);
    }});
}

async function showSales() {
  const {sales, version} = await call(T.sales, {});
  setVersion({version});
  const STATUS = {awaiting_delivery: ['Transfer the tickets', 'warn'], late: ['Late: transfer now', 'bad'], failed: ['Failed: not delivered', 'bad'], delivered: ['Delivered', 'good'],
    delivered_late: ['Delivered late', 'warn'], cancelled_by_seller: ['Cancelled by you', 'grey'], cancelled_show: ['Event cancelled', 'grey']};
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'Sales'), el('p', {class: 'tr-sub'}, plural(sales.length, 'sale') + ', newest first. Payouts go to ' + (account.payout_method_label || 'no payout method on file') + '.'),
    ...(sales.length ? sales.map(s => {
      names.set(s.sale_id, 'the sale of ' + seatsText(s.seat_ids));
      const [label, tone] = STATUS[s.status], open = ['awaiting_delivery', 'late'].includes(s.status);
      return el('section', {class: 'tr-card', 'data-sale': s.sale_id, 'data-status': s.status}, el('div', {class: 'tr-spread'},
        el('div', {}, link(['show', s.show_id], {}, el('h3', {}, s.show_title)), el('p', {class: 'tr-sub'}, (s.starts_at ? dayOf(s.starts_at) + ' · ' + hourOf(s.starts_at) : 'Date to be announced') + ' · sold ' + when(s.sold_at))),
        badge(label, tone)), cardBanner('sale', s),
      el('table', {class: 'tr-table keep'}, el('tbody', {},
        el('tr', {}, el('td', {}, 'Seats'), el('td', {}, seatsText(s.seat_ids))),
        el('tr', {}, el('td', {}, 'Buyer'), el('td', {}, s.buyer_label + ' · transfer to ' + s.transfer_to)),
        el('tr', {}, el('td', {}, 'Price'), el('td', {}, plural(s.quantity, 'ticket') + ' × ' + money(s.price_per_ticket_cents) + ' = ' + money(s.subtotal_cents))),
        el('tr', {}, el('td', {}, 'Deliver by'), el('td', {'data-deliver-by': ''}, when(s.deliver_by) + (s.delivered_at ? ' · delivered ' + when(s.delivered_at) : ''))),
        el('tr', {}, el('td', {}, 'Payout'), el('td', {'data-payout': s.payout.status}, money(s.payout.net_cents) + ' after the ' + money(s.seller_fee_cents) + ' seller fee'
          + (s.late_fee_cents ? ' and the ' + money(s.late_fee_cents) + ' late fee' : '') + ' · ' + payoutWord(s.payout))),
        s.penalty_cents ? el('tr', {}, el('td', {}, 'Penalty'), el('td', {}, money(s.penalty_cents) + ' charged to ' + account.card_label)) : '')),
      open && can(T.deliver) ? el('div', {class: 'tr-actions'},
        el('button', {type: 'button', class: 'tr-primary', 'data-action': 'deliver', onclick: () => deliverForm(s)}, 'Transfer tickets'),
        el('button', {type: 'button', class: 'tr-danger', 'data-action': 'cancel-sale', onclick: async () => {
          const rate = account.fee_schedule.seller_penalty_rate_bp, penalty = Math.round(s.subtotal_cents * rate / 10000);
          if (await confirmDialog({title: 'Cancel this sale?', text: ['Cancelling charges a penalty of ' + money(penalty) + ' (' + rate / 100 + '% of the ' + money(s.subtotal_cents) + ' subtotal) to ' + account.card_label + '.',
            'The tickets return to your wallet and the buyer is refunded.'], confirm: 'Cancel sale and pay ' + money(penalty), cancel: 'Keep the sale', danger: true})) {
            try {await write(T.cancelSale, {id: s.sale_id}, {done: 'Sale cancelled. The penalty is charged and the tickets are back in your wallet.'});} catch {/* shown */}
          } else say('The sale stands. Transfer the tickets by ' + when(s.deliver_by) + '.');
        }}, 'Cancel sale')) : '');
    }) : [empty('No sales yet', 'When a buyer takes your listed tickets, the sale appears here with its transfer deadline.')]));
}
const payoutWord = p => ({pending: 'pending, paid on ' + when(p.pays_on), paid: 'paid ' + when(p.paid_at), on_hold: 'on hold until the event has a new date', cancelled: 'cancelled'}[p.status]);
function deliverForm(s) {
  formDialog({title: 'Transfer tickets', intro: seatsText(s.seat_ids) + ' to ' + s.buyer_label + '. Enter the buyer\'s transfer address exactly as shown on the sale.'
    + (s.status === 'late' ? ' The deadline has passed: a late fee of ' + account.fee_schedule.late_fee_rate_bp / 100 + '% of the subtotal comes off your payout.' : ''),
    build: () => field('Buyer\'s transfer address', el('input', {type: 'email', name: 'transfer_to', required: true, autocomplete: 'off'})),
    submitLabel: 'Transfer',
    submit: (form, ui) => writeFrom(T.deliver, {id: s.sale_id, transfer_to: new FormData(form).get('transfer_to').trim()}, 'Tickets transferred.', ui)});
}

async function showPayments() {
  const {entries, version} = await call(T.ledger, {});
  setVersion({version});
  await nameIds(entries.map(e => e.description));
  const KIND_WORD = {charge: 'Purchase', refund: 'Refund', payout: 'Payout', penalty: 'Penalty'};
  const payouts = entries.filter(e => e.kind === 'payout'), other = entries.filter(e => e.kind !== 'payout');
  const sum = (list, st) => list.filter(e => e.status === st).reduce((n, e) => n + e.amount_cents, 0);
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'Payments'),
    el('p', {class: 'tr-sub'}, 'Payouts go to ' + (account.payout_method_label || 'no payout method on file') + '; purchases, refunds and penalties use ' + account.card_label + '.'),
    el('div', {class: 'tr-row'}, badge('Pending ' + money(sum(payouts, 'pending'))), badge('Paid ' + money(sum(payouts, 'paid')), 'good'), sum(payouts, 'on_hold') ? badge('On hold ' + money(sum(payouts, 'on_hold')), 'warn') : ''),
    el('h3', {class: 'tr-month'}, 'Payouts'),
    payouts.length ? el('section', {class: 'tr-group'}, el('table', {class: 'tr-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Sale'), el('th', {}, 'Payout'), el('th', {}, 'Status'), el('th', {}, 'Pays on'), el('th', {}, 'Breakdown'))),
      el('tbody', {}, ...payouts.map(e => el('tr', {'data-entry': 'payout', 'data-status': e.status}, el('td', {}, clean(e.description).replace(/^Payout for /, '').replace(/:.*$/, '') + ' · sold ' + when(e.at)),
        el('td', {class: 'tr-money-in nw'}, money(e.amount_cents)), el('td', {class: 'nw'}, badge({pending: 'Pending', paid: 'Paid', on_hold: 'On hold', cancelled: 'Cancelled'}[e.status], {paid: 'good', on_hold: 'warn', cancelled: 'grey'}[e.status] || '')),
        el('td', {}, e.paid_at ? when(e.paid_at) : e.pays_on ? when(e.pays_on) : '—'),
        el('td', {}, money(e.breakdown.subtotal_cents) + ' − ' + money(e.breakdown.seller_fee_cents) + ' seller fee' + (e.breakdown.late_fee_cents ? ' − ' + money(e.breakdown.late_fee_cents) + ' late fee' : ''))))))) : empty('No payouts yet', 'Each sale has one payout, paid ' + account.rules.pays_on_hours_after_end + ' hours after the event ends.'),
    el('h3', {class: 'tr-month'}, 'Card activity'),
    other.length ? el('section', {class: 'tr-group'}, el('table', {class: 'tr-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Date'), el('th', {}, 'What'), el('th', {}, 'Amount'))),
      el('tbody', {}, ...other.map(e => el('tr', {'data-entry': e.kind}, el('td', {}, when(e.at)), el('td', {}, KIND_WORD[e.kind] + ': ' + clean(e.description)),
        el('td', {class: (e.direction === 'credit' ? 'tr-money-in' : 'tr-money-out') + ' nw'}, (e.direction === 'credit' ? '+' : '−') + money(e.amount_cents))))))) : empty('No card activity', 'Purchases, refunds and penalties appear here.'));
}

async function showPurchases() {
  const {purchases, version} = await call(T.purchases, {});
  setVersion({version});
  const STATUS = {awaiting_delivery: ['Awaiting delivery', 'warn'], late: ['Late: not delivered', 'bad'], delivered: ['Delivered', 'good'], refunded: ['Refunded', 'grey'], replaced: ['Replaced by Turnrow', 'good']};
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'Purchases'), el('p', {class: 'tr-sub'}, plural(purchases.length, 'purchase') + ', newest first. Every purchase is covered by the Turnrow guarantee.'),
    ...(purchases.length ? purchases.map(p => {
      names.set(p.purchase_id, 'your purchase of ' + seatsText(p.seat_ids));
      const [label, tone] = STATUS[p.status];
      return el('section', {class: 'tr-card', 'data-purchase': p.purchase_id, 'data-status': p.status}, el('div', {class: 'tr-spread'},
        el('div', {}, link(['show', p.show_id], {}, el('h3', {}, p.show_title)), el('p', {class: 'tr-sub'}, (p.starts_at ? dayOf(p.starts_at) + ' · ' + hourOf(p.starts_at) : 'Date to be announced') + ' · bought ' + when(p.purchased_at))),
        badge(label, tone)), cardBanner('purchase', p),
      el('table', {class: 'tr-table keep'}, el('tbody', {},
        el('tr', {}, el('td', {}, 'Seats'), el('td', {}, seatsText(p.seat_ids) + (p.adjacent ? ' · together' : ' · not together') + ' · from ' + p.seller_label)),
        el('tr', {}, el('td', {}, 'Paid'), el('td', {}, p.line_items.map(x => (x.item === 'tickets' ? 'Tickets ' : 'Service fees ') + money(x.amount_cents)).join(' + ') + ' = ' + money(p.total_cents))),
        el('tr', {}, el('td', {}, 'Delivery'), el('td', {}, p.delivered_at ? 'Delivered ' + when(p.delivered_at) : 'Due by ' + when(p.deliver_by))),
        p.voided_seat_ids.length ? el('tr', {}, el('td', {}, 'Problem'), el('td', {}, 'The issuer cancelled ' + seatsText(p.voided_seat_ids) + ' before transfer')) : '',
        p.refunds.length ? el('tr', {}, el('td', {}, 'Refunded'), el('td', {}, p.refunds.map(x => money(x.amount_cents) + ' on ' + when(x.at)).join('; '))) : '',
        p.refundable_until ? el('tr', {}, el('td', {}, 'Refund window'), el('td', {}, 'The event was rescheduled: refundable until ' + when(p.refundable_until))) : '',
        p.claim_ids.length ? el('tr', {}, el('td', {}, 'Claims'), el('td', {}, link(['claims'], {}, plural(p.claim_ids.length, 'claim')))) : '')),
      el('div', {class: 'tr-actions'},
        can(T.file) && !['refunded', 'replaced'].includes(p.status) ? el('button', {type: 'button', 'data-action': 'report-problem', onclick: () => claimForm(p)}, 'Report a problem') : '',
        can(T.refund) && p.refundable_until ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'refund', onclick: async () => {
          const due = p.total_cents - p.refunds.reduce((n, x) => n + x.amount_cents, 0);
          if (await confirmDialog({title: 'Refund this purchase?', text: [money(due) + ' returns to ' + account.card_label + ' and the tickets become void.'], confirm: 'Refund ' + money(due), cancel: 'Keep the tickets'})) {
            try {await write(T.refund, {id: p.purchase_id}, {done: 'Refunded ' + money(due) + ' to ' + account.card_label + '.'});} catch {/* shown */}
          } else say('The purchase stands.');
        }}, 'Refund') : ''));
    }) : [empty('No purchases yet', 'Tickets you buy from other fans appear here with their delivery deadline.', link(['explore'], {}, 'Explore events'))]));
}
function claimForm(p) {
  const delivered = p.seat_ids.filter(s => p.delivered_at && !p.refunds.some(x => x.seat_ids.includes(s)));
  formDialog({title: 'Report a problem', intro: p.show_title + ' · ' + seatsText(p.seat_ids) + '. The Turnrow guarantee covers tickets that do not arrive or do not work.',
    build: () => el('div', {},
      el('fieldset', {class: 'tr-field'}, el('span', {}, 'What went wrong?'), radios('reason', [['not_delivered', 'My tickets never arrived', 'After the delivery deadline (' + when(p.deliver_by) + ').'],
        ['invalid_tickets', 'Some tickets do not work', 'Choose the seats below.']], p.delivered_at ? 'invalid_tickets' : 'not_delivered')),
      delivered.length ? el('fieldset', {class: 'tr-field'}, el('span', {}, 'Which seats? (for tickets that do not work)'),
        el('div', {class: 'tr-chips'}, ...delivered.map(s => el('label', {}, el('input', {type: 'checkbox', name: 'seat', value: s, checked: p.voided_seat_ids.includes(s) ? 'checked' : false}), ' ' + seatsText([s]))))) : '',
      el('fieldset', {class: 'tr-field'}, el('span', {}, 'What would you like?'), radios('remedy', [['replacement', 'Replacement seats', 'Comparable seats at no charge.'], ['refund', 'A refund', 'The all-in price of those seats back to your card.']], 'replacement')),
      field('Anything else we should know?', el('textarea', {name: 'note', required: true, rows: '3'}))),
    submitLabel: 'Send to the guarantee team',
    submit: (form, ui) => {
      const f = new FormData(form), args = {purchase_id: p.purchase_id, reason: f.get('reason'), preferred_remedy: f.get('remedy'), note: String(f.get('note')).trim()};
      if (args.reason === 'invalid_tickets') args.seat_ids = f.getAll('seat');
      return writeFrom(T.file, args, 'Claim sent. The guarantee team decides it and Turnrow tells you in Notices.', ui);
    }});
}

async function showClaims() {
  const {claims, version} = await call(T.claims, {});
  setVersion({version});
  const STATUS = {open: ['Open', 'warn'], refunded: ['Refunded', 'good'], replaced: ['Replaced', 'good'], denied: ['Denied', 'bad'], withdrawn: ['Withdrawn', 'grey'], closed: ['Closed', 'grey']};
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'Guarantee claims'), el('p', {class: 'tr-sub'}, plural(claims.length, 'claim') + ', newest first'),
    ...(claims.length ? claims.map(c => {
      names.set(c.claim_id, 'your claim on ' + c.show_title);
      const [label, tone] = STATUS[c.status];
      return el('section', {class: 'tr-card', 'data-claim': c.claim_id, 'data-status': c.status}, el('div', {class: 'tr-spread'},
        el('div', {}, link(['show', c.show_id], {}, el('h3', {}, c.show_title)), el('p', {class: 'tr-sub'}, 'Filed ' + when(c.filed_at))), badge(label, tone)),
      el('table', {class: 'tr-table keep'}, el('tbody', {},
        el('tr', {}, el('td', {}, 'Problem'), el('td', {}, (c.reason === 'not_delivered' ? 'Tickets never arrived' : 'Tickets do not work') + ' · ' + seatsText(c.seat_ids))),
        el('tr', {}, el('td', {}, 'You asked for'), el('td', {}, c.preferred_remedy === 'replacement' ? 'Replacement seats' : 'A refund')),
        el('tr', {}, el('td', {}, 'Your note'), el('td', {}, c.note)),
        c.decided_at ? el('tr', {}, el('td', {}, 'Decision'), el('td', {}, ({refund: 'Refund of ' + money(c.refund_cents), replacement: 'Replacement seats: ' + seatsText(c.replacement_seat_ids), denied: 'Denied'}[c.decision])
          + ' · ' + when(c.decided_at) + (c.decision_note ? ' · “' + clean(c.decision_note) + '”' : ''))) : '',
        c.window_closes_at && c.status === 'open' ? el('tr', {}, el('td', {}, 'Claims close'), el('td', {}, when(c.window_closes_at))) : '')),
      c.status === 'open' && can(T.withdraw) ? el('div', {class: 'tr-actions'}, el('button', {type: 'button', class: 'tr-danger', 'data-action': 'withdraw', onclick: async () => {
        if (await confirmDialog({title: 'Withdraw this claim?', text: ['The guarantee team stops working on it. You can file a new claim while the claim window is open.'], confirm: 'Withdraw', cancel: 'Keep the claim', danger: true})) {
          try {await write(T.withdraw, {id: c.claim_id}, {done: 'Claim withdrawn.'});} catch {/* shown */}
        } else say('The claim stays open.');
      }}, 'Withdraw claim')) : '');
    }) : [empty('No claims', 'If tickets you bought do not arrive or do not work, report a problem from Purchases.', link(['purchases'], {}, 'Purchases'))]));
}

async function showAlerts() {
  const {alerts, version} = await call(T.alerts, {});
  setVersion({version});
  const STATUS = {active: ['Watching', 'good'], triggered: ['Found tickets', 'warn'], expired: ['Expired', 'grey'], deleted: ['Deleted', 'grey'], closed: ['Closed: event cancelled', 'grey']};
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'Price alerts'), el('p', {class: 'tr-sub'}, plural(alerts.length, 'alert') + ', newest first. Set one from any event page.'),
    ...(alerts.length ? alerts.map(a => {
      names.set(a.alert_id, 'your price alert for ' + a.show_title);
      const [label, tone] = STATUS[a.status];
      return el('section', {class: 'tr-card', 'data-alert': a.alert_id, 'data-status': a.status}, el('div', {class: 'tr-spread'},
        el('div', {}, link(['show', a.show_id], {}, el('h3', {}, a.show_title)), el('p', {class: 'tr-sub'}, (a.starts_at ? dayOf(a.starts_at) + ' · ' : '') + 'set ' + when(a.created_at))), badge(label, tone)),
      el('p', {}, plural(a.quantity, 'ticket') + (a.adjacent_only ? ' together' : '') + ' at or under ' + money(a.max_all_in_per_ticket_cents) + ' each all-in'
        + (a.section_ids ? ' in ' + a.section_ids.map(sectionName).join(', ') : ' in any section') + (a.expires_effective_at ? ' · stops ' + when(a.expires_effective_at) : '')),
      a.triggered_listing ? el('p', {class: 'tr-sub'}, 'Found ' + when(a.triggered_at) + ': ' + seatsText(a.triggered_listing.seat_ids) + ' at ' + money(a.triggered_listing.all_in_per_ticket_cents) + ' each all-in · ',
        link(['show', a.show_id, String(a.quantity), '', a.triggered_listing.listing_id], {}, 'View tickets')) : '',
      a.status === 'active' && can(T.editAlert) ? el('div', {class: 'tr-actions'},
        el('button', {type: 'button', 'data-action': 'edit-alert', onclick: () => editAlert(a)}, 'Edit'),
        el('button', {type: 'button', class: 'tr-danger', 'data-action': 'delete-alert', onclick: async () => {
          if (await confirmDialog({title: 'Delete this alert?', text: ['Turnrow stops watching ' + a.show_title + ' for you.'], confirm: 'Delete', cancel: 'Keep watching', danger: true})) {
            try {await write(T.deleteAlert, {id: a.alert_id}, {done: 'Alert deleted.'});} catch {/* shown */}
          } else say('The alert stays on.');
        }}, 'Delete')) : '');
    }) : [empty('No price alerts', 'Open an event and choose “Set price alert”.', link(['explore'], {}, 'Explore events'))]));
}
function editAlert(a) {
  formDialog({title: 'Edit price alert', intro: a.show_title,
    build: () => el('div', {}, field('Maximum all-in price per ticket', dollarsIn('max', a.max_all_in_per_ticket_cents, {required: true})),
      field('Tickets', el('select', {name: 'quantity'}, ...[1, 2, 3, 4, 5, 6].map(n => el('option', {value: String(n), selected: n === a.quantity ? 'selected' : false}, String(n)))))),
    submitLabel: 'Save changes',
    submit: (form, ui) => {
      const f = new FormData(form), patch = {};
      if (cents(f.get('max')) !== a.max_all_in_per_ticket_cents) patch.max_all_in_per_ticket_cents = cents(f.get('max'));
      if (Number(f.get('quantity')) !== a.quantity) patch.quantity = Number(f.get('quantity'));
      if (!Object.keys(patch).length) {ui.error.textContent = 'Nothing changed.'; return false;}
      return writeFrom(T.editAlert, {id: a.alert_id, patch}, 'Alert updated.', ui);
    }});
}

async function showNotices() {
  const {notices, version} = await call(T.notices, {limit: 200});
  setVersion({version});
  // Notices name records by ID; the reads that know them give them names first.
  await nameIds(notices.map(n => n.summary.replace(/\bListing (mkt|lst)-[a-z0-9-]+/g, '')));
  // A reschedule notice quotes the event's new time as written; the page takes it from the show's change record
  // instead and shows it in the account's zone.
  const moved = new Map();
  for (const id of new Set(notices.filter(n => n.kind === 'show_change' && /rescheduled to/.test(n.summary)).map(n => n.show_id))) moved.set(id, (await call(T.show, {show_id: id})).show.changes);
  const summary = n => {
    const change = (moved.get(n.show_id) || []).find(c => c.change === 'rescheduled' && Date.parse(c.at) === Date.parse(n.created_at));
    return change ? clean(n.summary.replace(/rescheduled to [\d-]+ [\d:]+-[\d:]+/, 'rescheduled to ' + when(change.new_starts_at) + ' to ' + hourOf(change.new_ends_at))) : clean(n.summary);
  };
  const ICON = {sale: '$', delivery: '✉', claim_decision: '✓', show_change: '!', alert_triggered: '🔔'};
  const TITLE = {sale: 'Your tickets sold', delivery: 'Tickets delivered', claim_decision: 'Claim decided', show_change: 'Event change', alert_triggered: 'Price alert'};
  main.replaceChildren(el('h2', {class: 'tr-page-title'}, 'Notices'), el('p', {class: 'tr-sub'}, plural(notices.length, 'notice') + ', newest first'),
    notices.length ? el('section', {class: 'tr-group'}, ...notices.map(n => el('article', {class: 'tr-notice', 'data-kind': n.kind},
      el('span', {class: 'tr-icon', 'aria-hidden': 'true'}, ICON[n.kind]),
      el('div', {}, el('strong', {}, TITLE[n.kind]), ' · ', timeEl(n.created_at), el('p', {}, summary(n)),
        n.show_id ? link([n.kind === 'sale' ? 'sales' : n.kind === 'delivery' ? 'purchases' : n.kind === 'claim_decision' ? 'claims' : n.kind === 'alert_triggered' ? 'alerts' : 'show', n.kind === 'show_change' ? n.show_id : ''], {class: 'tr-sub'}, 'Open') : ''))))
      : empty('No notices', 'Turnrow writes here when your tickets sell, tickets you bought arrive, a claim is decided, an event changes or a price alert finds seats.'));
}

async function loadSections() {
  const venues = new Set((await call(T.search, {limit: 100})).shows.map(x => x.venue_id));
  for (const id of venues) for (const sec of (await call(T.venue, {venue_id: id})).venue.sections) if (!sectionNames.has(sec.section_id)) sectionNames.set(sec.section_id, sec.name);
}

const VIEWS = {explore: showExplore, show: showEvent, sell: showSell, wallet: showWallet, listings: showListings, sales: showSales, payments: showPayments,
  purchases: showPurchases, claims: showClaims, alerts: showAlerts, notices: showNotices};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and assistive tools can
// tell when a navigation or write has finished.
let ticket = 0, renders = 0, versionTicket = -1, flash = null; // flash: a message for the page a write moves to
function setVersion(read) {if (versionTicket !== ticket) {pageVersion = read.version; versionTicket = ticket;}}
async function refresh({keepStatus = false, scroll = false} = {}) {
  const mine = ++ticket, r = route();
  loading(true);
  try {
    tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    const acct = await call(T.account, {});
    // The earliest read of this render gives the page its version.
    setVersion(acct);
    account = acct.account; zone = account.time_zone;
    if (!sectionNames.size) await loadSections();
    if (mine !== ticket) return;
    who.replaceChildren(el('strong', {}, account.owner.name || 'Your account'), el('small', {}, account.city + ' · card ' + account.card_label + ' · payouts '
      + (account.payout_method_label || 'none on file')));
    readonlyNote.hidden = writable();
    renderNav(r);
    root.dataset.view = VIEWS[r.view] ? r.view : 'explore';
    try {await (VIEWS[r.view] || showExplore)(r);}
    catch (error) {
      if (error.code !== 'not_found') throw error;
      main.replaceChildren(empty('Not found', 'Turnrow has no such event or record. It may not be announced yet.', link(['explore'], {}, 'Explore events')));
    }
    if (mine !== ticket) return;
    if (!keepStatus) say(flash || 'Up to date.');
    flash = null;
    root.dataset.rendered = location.hash;
    root.dataset.renders = String(++renders);
    if (scroll) window.scrollTo(0, 0);
  } catch (error) {if (mine === ticket) fail(error);}
  finally {if (mine === ticket) loading(false);}
}

// ---------- start ----------
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      ({csrf} = await request('/session', 'POST', {token}));
      history.replaceState(null, '', location.pathname + '#/explore');
    } else ({csrf} = await request('/session'));
    await refresh();
  } catch (error) {fail(error);}
})();
