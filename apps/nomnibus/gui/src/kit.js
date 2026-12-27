// Nomnibus pages: the Host connection, DOM builders, dates, times and money in her zone, and page wording for refusal codes.
// No tool is named here; the controller (/app.js) makes every call. Day and month words come from fixed tables, so every
// browser prints the same text whatever its own zone or language.

// ---- Host connection: the access session, live tool discovery and the Agent MCP bridge ----
let csrf = '', tools = new Set();
const seen = {version:null, as_of:null};
async function request(url, method = 'GET', value) {
  const post = method === 'POST';
  const r = await fetch(url, {method, headers:post ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {}, ...(post ? {body:JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {code:r.status === 401 ? 'no_session' : 'host_refused'});
  return out;
}
// The access link's token is exchanged once for the session cookie and removed from the address bar.
export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(null, '', location.pathname);
    ({csrf} = await request('/session', 'POST', {token}));
  } else ({csrf} = await request('/session'));
  tools = new Set((await request('/api/tools')).tools.map(t => t.name));
}
export const has = name => tools.has(name);
// A refusal throws with code = the tool's status; a lost answer stays the browser's TypeError (the retry path).
export async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments:args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(r.message || r.status), {code:r.status});
  if (r.version) seen.version = r.version;
  if (r.as_of) seen.as_of = r.as_of;
  return r;
}
export const lastSeen = () => ({...seen});
export const sameVersion = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;

// ---- DOM ----
export const el = (tag, attrs = {}, ...children) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
};
const NS = 'http://www.w3.org/2000/svg';
export const svg = (tag, attrs = {}, ...children) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== false && v != null) n.setAttribute(k, String(v));
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
};

// ---- time: America/Chicago, never the browser's zone ----
export const TZ = 'America/Chicago';
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const LONG_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const format = new Intl.DateTimeFormat('en-US', {timeZone:TZ, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric'});
export const pad = n => String(n).padStart(2, '0');
// {year, month, day, hour, minute, weekday} of an instant in her zone.
export function parts(at) {
  const out = {};
  for (const p of format.formatToParts(new Date(typeof at === 'number' ? at : Date.parse(at)))) if (p.type !== 'literal') out[p.type] = Number(p.value);
  if (out.hour === 24) out.hour = 0;
  out.weekday = new Date(Date.UTC(out.year, out.month - 1, out.day)).getUTCDay();
  return out;
}
export const ymdOf = at => {const p = parts(at); return p.year + '-' + pad(p.month) + '-' + pad(p.day);};
const clock = (h, m) => ((h + 11) % 12 + 1) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM');
// "3:00 PM" for an instant; "11:45 AM" for a wall time "11:45".
export const timeOf = at => {const p = parts(at); return clock(p.hour, p.minute);};
export const wallTime = hhmm => {const [h, m] = String(hhmm).split(':').map(Number); return clock(h, m);};
// Central Standard or Daylight Time at an instant, as the notices write it.
export const zoneAbbr = at => {
  const ms = Date.parse(at), p = parts(ms), off = (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ms / 6e4) * 6e4) / 6e4;
  return off === -300 ? 'CDT' : 'CST';
};
const ymdParts = ymd => {const [y, m, d] = ymd.split('-').map(Number); return {y, m, d, wd:new Date(Date.UTC(y, m - 1, d)).getUTCDay()};};
// "Thu, Dec 3" / "Thu, Dec 3, 2026" / "Thursday, December 3, 2026" for a YYYY-MM-DD day.
export const dayText = (ymd, year = false) => {const {y, m, d, wd} = ymdParts(ymd); return WEEKDAYS[wd] + ', ' + MONTHS[m - 1] + ' ' + d + (year ? ', ' + y : '');};
export const longDay = ymd => {const {y, m, d, wd} = ymdParts(ymd); return LONG_WEEKDAYS[wd] + ', ' + LONG_MONTHS[m - 1] + ' ' + d + ', ' + y;};
export const weekdayOf = ymd => LONG_WEEKDAYS[ymdParts(ymd).wd];
export const monthDay = ymd => {const {m, d} = ymdParts(ymd); return MONTHS[m - 1] + ' ' + d;};
export const addDays = (ymd, n) => {const x = new Date(ymd + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10);};
export const mondayOf = ymd => addDays(ymd, -((ymdParts(ymd).wd + 6) % 7));
// "Tue, Dec 1, 3:00 PM" for an instant; the day is left out when it is the given day.
export const when = (at, sameDay = null) => {const p = parts(at), ymd = ymdOf(at); return (ymd === sameDay ? '' : WEEKDAYS[p.weekday] + ', ' + MONTHS[p.month - 1] + ' ' + p.day + ', ') + clock(p.hour, p.minute);};
// Time left from the App clock (as_of) to an instant: "5 h 59 min", "1 day 6 h", "12 min". Null once it has passed.
export function left(from, to) {
  const min = Math.floor((Date.parse(to) - Date.parse(from)) / 6e4);
  if (!(min > 0)) return null;
  const d = Math.floor(min / 1440), h = Math.floor(min % 1440 / 60), m = min % 60;
  if (d) return d + (d === 1 ? ' day' : ' days') + (h ? ' ' + h + ' h' : '');
  if (h) return h + ' h' + (m ? ' ' + m + ' min' : '');
  return m + ' min';
}

// ---- money: integer cents ----
export const money = c => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const minus = c => c ? '−' + money(c) : money(0);
export const delta = c => (c < 0 ? '−' : '+') + money(Math.abs(c));
export const plural = (n, w, many = w + 's') => n + ' ' + (n === 1 ? w : many);
export const initials = name => String(name || '?').split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase();

// ---- words for the catalog's codes ----
export const ALLERGEN = {milk:'Milk', egg:'Egg', fish:'Fish', crustacean_shellfish:'Shellfish', tree_nuts:'Tree nuts', peanuts:'Peanuts', wheat:'Wheat', soy:'Soy', sesame:'Sesame'};
export const TAG = {vegan:'Vegan', vegetarian:'Vegetarian', gluten_free:'Gluten-free', dairy_free:'Dairy-free', spicy:'Spicy', low_carb:'Low carb', high_protein:'High protein'};
export const COURSE = {main:'Main', side:'Side', drink:'Drink', dessert:'Dessert'};
export const OPTION_KIND = {swap:'Swap', add:'Add', sauce_on_side:'Sauce on the side', extra_portion:'Extra portion'};
// A profile conflict is an allergen code, a missing diet tag, a disliked ingredient ID or a disliked tag (DAY_VIEW.flags).
export const conflictText = c => ALLERGEN[c] || TAG[c] || String(c).replace(/^ing-/, '').replace(/-/g, ' ');

// ---- page wording for refusal codes, written to her; the code itself stays in data-code ----
const SAY = {
  stale_version:'Nomnibus changed after this page was opened (an order, a menu or another change landed). Nothing was overwritten.',
  request_failed:'Nomnibus did not answer, so the change may or may not be saved. Send it again unchanged: the retry reuses the same request, so it is applied at most once.',
  busy:'Another change is still being saved. Wait for it to finish, then try again.',
  day_locked:'This day is locked: its cutoff has passed, so its lunch can no longer be changed. Nothing was changed.',
  company_closed:'The office is closed that day, so there is no lunch to change.',
  not_published:'The menu for this day is not published yet.',
  day_skipped:'This day is skipped. Unskip it first.',
  already_skipped:'This day is already skipped.',
  not_skipped:'This day is not skipped.',
  same_office:'This day is already delivered to that office.',
  nothing_to_confirm:'There is no suggestion to confirm for this day.',
  not_found:'This item no longer exists in Nomnibus.',
  not_on_menu:'That dish is not on this day’s menu at this office.',
  dish_unavailable:'That dish is not available that day.',
  invalid_lines:'A lunch is one main plus up to two sides, drinks or desserts, all from one restaurant. Remove the extra main and try again.',
  invalid_options:'Those options do not go with this dish.',
  over_budget:'Your company allows no overage, and this lunch costs more than your subsidy for the day.',
  payment_required:'An amount is due on your account. Pay it in Orders and budget before choosing a lunch that adds a personal charge.',
  card_expired:'This card has expired. Choose a card that is still valid.',
  nothing_due:'Nothing is due on your account.',
  invalid_arguments:'Some of the details are not valid. Check them and try again.',
  permission_denied:'This action is not allowed for your account here.',
  no_session:'Open the access link the Host printed to start a session.',
  page_error:'This page could not be shown. Go back and try again.'
};
// A refusal (an error with a code) is worded from SAY, else the App's own message; an exception of the page itself never shows its
// raw text.
export const say = e => e instanceof TypeError ? SAY.request_failed : SAY[e && e.code] || (e && e.code && e.message) || SAY.page_error;
export const codeOf = e => e instanceof TypeError ? 'request_failed' : (e && e.code) || 'page_error';
