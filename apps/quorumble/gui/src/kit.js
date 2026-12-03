// Quorumble pages: the Host connection, DOM builders, time formatting in her zone and page wording for refusal codes.
// No tool is named here; the controller (/app.js) makes every call. Words for days, months and zones come from fixed
// tables, so every browser prints the same text.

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
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(r.message || r.status), {code:r.status});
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
export const textBlock = text => el('div', {class:'body-text'}, text || '');
export const metadata = (label, value) => el('div', {class:'metadata-line'}, el('span', {}, label), el('strong', {}, value || '—'));
export function download(filename, mime, bytes) {
  const url = URL.createObjectURL(new Blob([bytes], {type:mime}));
  const a = el('a', {href:url, download:filename, class:'qb-hidden-link'});
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---- time: her zone or the meeting's, never the browser's ----
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Zones are written as the notices write them (src/zones.cjs); another zone takes the browser's generic name.
const ZONE_NAMES = {'America/Chicago':'Central Time', 'America/Toronto':'Eastern Time', 'America/New_York':'Eastern Time', 'America/Los_Angeles':'Pacific Time',
  'Europe/Lisbon':'Western European Time', 'Asia/Singapore':'Singapore Standard Time'};
const generic = new Map();
export function zoneName(zone) {
  if (ZONE_NAMES[zone]) return ZONE_NAMES[zone];
  if (!generic.has(zone)) {
    let name = 'Local time';
    try {
      const p = new Intl.DateTimeFormat('en-US', {timeZone:zone, timeZoneName:'longGeneric'}).formatToParts(0).find(x => x.type === 'timeZoneName');
      if (p) name = p.value.replace(/\s+/g, ' ');
    } catch {}
    generic.set(zone, name);
  }
  return generic.get(zone);
}
const formats = new Map();
const format = zone => {
  let f = formats.get(zone);
  if (!f) {f = new Intl.DateTimeFormat('en-US', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric'}); formats.set(zone, f);}
  return f;
};
export const pad = n => String(n).padStart(2, '0');
// {year, month, day, hour, minute, weekday} of an instant in a zone.
export function parts(at, zone) {
  const out = {};
  for (const p of format(zone).formatToParts(new Date(typeof at === 'number' ? at : Date.parse(at)))) if (p.type !== 'literal') out[p.type] = Number(p.value);
  if (out.hour === 24) out.hour = 0;
  out.weekday = new Date(Date.UTC(out.year, out.month - 1, out.day)).getUTCDay();
  return out;
}
export const ymdOf = (at, zone) => {const p = parts(at, zone); return p.year + '-' + pad(p.month) + '-' + pad(p.day);};
export const wallOf = (at, zone) => {const p = parts(at, zone); return p.year + '-' + pad(p.month) + '-' + pad(p.day) + 'T' + pad(p.hour) + ':' + pad(p.minute);};
const clock = p => ((p.hour + 11) % 12 + 1) + ':' + pad(p.minute);
const meridiem = p => p.hour < 12 ? 'AM' : 'PM';
export const timeOf = (at, zone) => {const p = parts(at, zone); return clock(p) + ' ' + meridiem(p);};
// "9:00 – 10:00 AM", "11:30 AM – 12:15 PM", "11:00 PM – Tue 12:30 AM".
export function hours(start, end, zone) {
  const a = parts(start, zone);
  if (!end) return clock(a) + ' ' + meridiem(a);
  const b = parts(end, zone), sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
  if (sameDay && meridiem(a) === meridiem(b)) return clock(a) + ' – ' + clock(b) + ' ' + meridiem(b);
  return clock(a) + ' ' + meridiem(a) + ' – ' + (sameDay ? '' : WEEKDAYS[b.weekday] + ' ') + clock(b) + ' ' + meridiem(b);
}
// "Mon, Nov 30, 2026" for an instant in a zone, or for a YYYY-MM-DD day.
export const dateOf = (at, zone, year = true) => {const p = parts(at, zone); return WEEKDAYS[p.weekday] + ', ' + MONTHS[p.month - 1] + ' ' + p.day + (year ? ', ' + p.year : '');};
export function dayText(ymd, year = true) {
  const [y, m, d] = ymd.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ', ' + MONTHS[m - 1] + ' ' + d + (year ? ', ' + y : '');
}
export const addDays = (ymd, n) => {const x = new Date(ymd + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10);};
// A calendar day written YYYY-MM-DD that exists: 2026-13-45 and 2026-02-30 do not.
export const DAY = {test: s => {if (!/^\d{4}-\d\d-\d\d$/.test(s || '')) return false; const d = new Date(s + 'T12:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s;}};
// A day header: "Today", "Tomorrow", "Yesterday" or the date, measured from the App clock in her zone.
export function dayHeading(ymd, today) {
  const near = {[today]:'Today', [addDays(today, 1)]:'Tomorrow', [addDays(today, -1)]:'Yesterday'}[ymd];
  const date = dayText(ymd, ymd.slice(0, 4) !== today.slice(0, 4));
  return near ? {label:near, date} : {label:date, date:null};
}
// A wall time typed for a zone (YYYY-MM-DDTHH:MM) as an instant.
export function zoned(local, zone) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(local || '');
  if (!m) throw Object.assign(Error('Enter a date and a time.'), {code:'invalid_time'});
  const guess = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
  const off = ms => {const p = parts(ms, zone); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms;};
  let ms = guess - off(guess); ms = guess - off(ms);
  return new Date(ms).toISOString().replace('.000Z', 'Z');
}

// A zone's offset from UTC at an instant, in minutes; "(GMT−6:00)"; and a zone as the reference's picker writes it, with the notice
// name and the city: "(GMT−6:00) Central Time (Chicago)". The IANA ID stays the option's value, never its text.
export const offsetAt = (at, zone) => {const ms = typeof at === 'number' ? at : Date.parse(at), p = parts(ms, zone); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ms / 6e4) * 6e4) / 6e4);};
export const gmt = min => 'GMT' + (min < 0 ? '−' : '+') + Math.floor(Math.abs(min) / 60) + ':' + pad(Math.abs(min) % 60);
export function zoneLabel(zone, at) {
  const city = (zone.split('/').pop() || zone).replace(/_/g, ' '), name = zoneName(zone);
  return '(' + gmt(offsetAt(at, zone)) + ') ' + (/^GMT|^UTC|^Local/.test(name) || name === city ? city : name + ' (' + city + ')');
}
// Every instant a wall time (YYYY-MM-DDTHH:MM) names in a zone: none when the clocks skip it, two when they go back. Each comes with
// its offset, so the choice can be sent as an instant ("2027-11-07T01:30:00-05:00").
export function wallCandidates(local, zone) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(local || '');
  if (!m) return [];
  const guess = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]), out = [];
  for (const off of new Set([-864e5, 0, 864e5].map(d => offsetAt(guess + d, zone)))) {
    const ms = guess - off * 6e4;
    if (wallOf(ms, zone) === local && !out.some(x => x.ms === ms)) out.push({ms, offset:off, start:local + ':00' + (off < 0 ? '-' : '+') + pad(Math.floor(Math.abs(off) / 60)) + ':' + pad(Math.abs(off) % 60)});
  }
  return out.sort((a, b) => a.ms - b.ms);
}

// ---- numbers and names ----
export const meetingNumber = n => String(n || '').replace(/^(\d{3})(\d{4})(\d+)$/, '$1 $2 $3');
export const plural = (n, w, many = w + 's') => n + ' ' + (n === 1 ? w : many);
export const initials = name => String(name || '?').split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase();
export const minutes = m => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';

// ---- page wording for refusal codes, written to her; the code itself stays in data-code ----
const SAY = {
  stale_version:'Quorumble changed after this page was opened (this meeting or another record). Nothing was overwritten.',
  request_failed:'Quorumble did not answer, so the change may or may not be saved. Send it again unchanged: the retry reuses the same request, so it is applied at most once.',
  busy:'Another change is still being saved. Wait for it to finish, then try again.',
  no_changes:'Nothing to save: you have not changed anything yet.',
  not_host:'Only the host can change or delete this meeting.',
  meeting_in_past:'This meeting has already started or taken place, so it can no longer be changed or deleted.',
  not_found:'This item no longer exists in Quorumble, or it is already cancelled.',
  invalid_time:'Check the dates and times, then try again.',
  invalid_time_zone:'Choose a time zone from the list.',
  invalid_passcode:'A passcode has 6 to 10 letters or digits.',
  security_option_required:'Your organization requires at least one security option: keep a passcode, turn on the waiting room, or let only signed-in users join.',
  alternative_host_invalid:'An alternative host must be a licensed member of your organization other than you.',
  nonexistent_local_time:'That time does not exist on that day in this time zone: the clocks skip it. Choose another time.',
  ambiguous_local_time:'That time happens twice on that day in this time zone: the clocks go back. Choose which one you mean.',
  setting_locked:'Your organization locks this setting, so it cannot be changed here.',
  meeting_level_setting:'One occurrence can change only its date, time and length; change the other settings for the whole series.',
  passcode_required:'Your organization requires a passcode when anyone with the link can open a recording.',
  invalid_expiry:'Choose an end date after now.',
  invalid_audience:'Choose who can open the recording.',
  invalid_arguments:'Some of the details are not valid. Check the form and try again.',
  transcript_not_available:'This recording has no transcript.',
  transcript_hidden:'The owner hides the transcript of this recording.',
  recording_not_available:'This recording is not available.',
  in_trash:'This recording is in the trash. Restore it first.',
  not_in_trash:'This recording is not in the trash.',
  recovery_expired:'This recording is deleted for good, so it can no longer be restored.',
  share_expired:'Your access to this shared recording has ended.',
  share_revoked:'The owner stopped sharing this recording with you.',
  download_not_allowed:'The owner does not allow downloads of this recording.',
  summary_not_available:'This meeting has no summary.',
  chat_not_saved:'No chat was saved for this meeting.',
  not_owner:'Only the owner of this recording can do that.',
  clipboard_blocked:'Your browser blocked the clipboard.',
  permission_denied:'This action is not allowed for your account here.',
  no_session:'Open the access link the Host printed to start a session.',
  page_error:'This page could not be shown. Go back and try again.'
};
// A refusal (an error with a code) is worded from SAY, else the App's own message; an exception of the page itself never shows its
// raw text.
export const say = e => e instanceof TypeError ? SAY.request_failed : SAY[e && e.code] || (e && e.code && e.message) || SAY.page_error;
export const codeOf = e => e instanceof TypeError ? 'request_failed' : (e && e.code) || 'page_error';
