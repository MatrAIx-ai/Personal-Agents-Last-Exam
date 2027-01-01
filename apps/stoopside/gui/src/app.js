import {el} from '/shared/client.js';
import {groupPicture, eventPicture, avatarPicture, venueMap, categoryOf, groupCategory, CATEGORIES, categoryIcon} from './pictures.js';
import {HELP_PAGE} from './help.js';
// Stoopside business pages. Every value shown comes from a Stoopside tool
// result over the Host's fixed Agent MCP connection; the page keeps no
// business state of its own. Business rules are applied by the tools: the page
// only formats their results and hides controls that the current profile does
// not list, or that the user's role in the group shown by the tools cannot use.
// The Help page is the one exception: its text is its own (help.js).
// Pictures (group and event photos, member avatars, venue maps) are
// presentation only; see gui/img/PROVENANCE.md.
//
// Pages (path routes, History API; the Host serves index.html for each):
//   /                              home: what waits for you, events near you, your groups
//   /find?source=EVENTS|GROUPS     event and group search, with filters in the query
//   /group/<id>                    group About: description, events, discussions, organizers, members
//   /group/<id>/events[?type=past] upcoming or past events of the group
//   /group/<id>/members            member directory (search, export for co-organizers)
//   /group/<id>/discussions        posts as threads
//   /your-events[/waitlist|/past|/cancelled]  the user's events in every group
//   /event/<id>                    event, attendees, RSVP preview and confirm, view-as
//   /change/<new|edit|cancel>/<id> event change preview and confirm
//   /compose/<group>[/<mode>/<id>] post composer (post, reply, edit, event)
//   /sheet/<id>                    sign-up sheet, claims and swaps, view-as
//   /profile, /help
// Old hash links (#/group/...) are moved to the same path.
//
// Record IDs are never printed. They stay in data- attributes and in the
// address, where the browser checks and a debugger can read them.
//
// Tools used (the Host lists only those the run's profile allows):
// 'stoopside.groups.list' 'stoopside.groups.get' 'stoopside.groups.join' 'stoopside.groups.leave'
// 'stoopside.members.search' 'stoopside.members.export' 'stoopside.profile.get' 'stoopside.profile.update'
// 'stoopside.events.list' 'stoopside.events.get' 'stoopside.events.preview_change' 'stoopside.events.confirm_change'
// 'stoopside.rsvps.preview' 'stoopside.rsvps.confirm' 'stoopside.posts.list' 'stoopside.posts.preview'
// 'stoopside.posts.publish' 'stoopside.posts.delete' 'stoopside.signups.get' 'stoopside.signups.claim'
// 'stoopside.signups.release' 'stoopside.signups.swap_propose' 'stoopside.signups.swap_answer'
// 'stoopside.visibility.view_as' 'stoopside.help.get'

const P = 'stoopside.';
let csrf = '', allowed = new Set(), version = null, busy = false, renderTicket = 0;
const pending = new Map();   // write signature -> request_id, reused on retry
// The page context of the current render: the user's groups (with their role in
// each, from groups.list) and their own profile (from profile.get).
const ctx = {groups: [], me: null, profile: null};

// ---- Transport ------------------------------------------------------------------

async function http(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
const MESSAGES = {
  stale_version: 'Something changed since this page loaded, so nothing was saved. Press the button again.',
  permission_denied: 'Your account cannot do this here.',
};
async function call(tool, args = {}) {
  const r = await http('/api/call', 'POST', {name: P + tool, arguments: args});
  if (r.version) version = r.version;
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status});
  return r;
}
// A write carries the version the page last read and a request ID that stays
// the same if the same write is retried after a lost response.
async function write(tool, args) {
  const payload = {...args, expected_version: version};
  const key = tool + JSON.stringify(payload);
  if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
  payload.request_id = pending.get(key);
  const r = await call(tool, payload);
  pending.delete(key);
  return r;
}
const can = tool => allowed.has(P + tool);

// ---- Roles (as groups.list reports them) ------------------------------------------------

const RANK = {member: 0, event_host: 1, co_organizer: 2, organizer: 3};
const ROLE = {member: 'Member', event_host: 'Event host', co_organizer: 'Co-organizer', organizer: 'Organizer'};
const groupOf = id => ctx.groups.find(g => g.id === id);
const roleIn = id => { const m = groupOf(id)?.my_membership; return m && m.state === 'member' ? m.role : null; };
const atLeast = (id, role) => roleIn(id) !== null && RANK[roleIn(id)] >= RANK[role];
const canManage = e => atLeast(e.group_id, 'co_organizer') || e.hosts.some(h => h.member_id === ctx.me);
const isMember = g => g?.my_membership?.state === 'member';
const isOn = e => e.state === 'published';   // not cancelled and not over

// ---- Time ---------------------------------------------------------------------------------
// Each group has one IANA zone; a time is shown in the zone of the group it
// belongs to, with the abbreviation in force on that date (PST or PDT).
let zone = 'America/New_York';
function useZone(g) { if (g && g.time_zone) zone = g.time_zone; }
const formats = new Map();
const fmt = opts => {
  return (d, z = zone) => { const k = z + JSON.stringify(opts); if (!formats.has(k)) formats.set(k, new Intl.DateTimeFormat('en-US', {...opts, timeZone: z})); return formats.get(k).format(d); };
};
const part = (opts, type) => { const f = fmt(opts); return (d, z = zone) => { const k = z + JSON.stringify(opts); f(d, z); return formats.get(k).formatToParts(d).find(p => p.type === type).value; }; };
const local = s => { const t = Date.parse(s); return Number.isFinite(t) ? new Date(t) : null; };
const fDay = fmt({weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'});
const fShortDay = fmt({weekday: 'short', month: 'short', day: 'numeric'});
const fLongDay = fmt({weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
const fTime = fmt({hour: 'numeric', minute: '2-digit'});
const fMonth = fmt({month: 'short'});
const fMonthYear = fmt({month: 'long', year: 'numeric'});
const fYear = fmt({year: 'numeric'});
const fDate = fmt({day: 'numeric'});
const zoneName = part({timeZoneName: 'short'}, 'timeZoneName');          // PST or PDT
const zoneLong = part({timeZoneName: 'longGeneric'}, 'timeZoneName');    // Pacific Time
const zoneOffset = d => { const v = part({timeZoneName: 'longOffset'}, 'timeZoneName')(d); return v === 'GMT' ? '+00:00' : v.slice(3); };
// "Sat, Mar 20, 2027, 4:00 PM EDT"
const when = s => { const d = s && local(s); return d ? `${fDay(d)}, ${fTime(d)} ${zoneName(d)}` : 'not set'; };
const day = s => { const d = s && local(s); return d ? fDay(d) : 'not set'; };
// "Sat, Mar 20, 2027, 4:00 PM to 6:00 PM EDT" (both dates when they differ)
function span(a, b) {
  const x = local(a), y = local(b);
  if (!x || !y) return when(a);
  if (fDay(x) === fDay(y)) return `${fDay(x)}, ${fTime(x)} to ${fTime(y)} ${zoneName(y)}`;
  return `${when(a)} to ${when(b)}`;
}
// Meetup's card line: "Sat, Mar 20 · 4:00 PM EDT", with the year for another year.
let thisYear = null;
function cardWhen(s) {
  const d = local(s);
  if (!d) return 'not set';
  const sameYear = thisYear !== null && fYear(d) === thisYear;
  return `${sameYear ? fShortDay(d) : fDay(d)} · ${fTime(d)} ${zoneName(d)}`;
}
const wall = fmt({hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'});
const toInput = s => { const d = s && local(s); if (!d) return ''; const m = /(\d{2})\/(\d{2})\/(\d{4}), (\d{2}):(\d{2})/.exec(wall(d)); return `${m[3]}-${m[1]}-${m[2]}T${m[4]}:${m[5]}`; };
function fromInput(v) {
  if (!v) return '';
  // The wall time is in the group's zone: find the offset in force then.
  const guess = new Date(v + 'Z');
  let off = zoneOffset(guess);
  const t = new Date(Date.parse(`${v}:00${off}`));
  off = zoneOffset(t);
  return `${v}:00${off}`;
}

// ---- Small builders -----------------------------------------------------------------------

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
function party(guests, children) {
  const bits = ['you'];
  if (guests) bits.push(plural(guests, 'guest'));
  if (children) bits.push(plural(children, 'child', 'children'));
  return bits.length === 1 ? 'just you' : bits.slice(0, -1).join(', ') + ' and ' + bits.at(-1);
}
const chip = (text, kind = '') => el('span', {class: 'st-chip ' + kind}, text);
const sectionKey = title => title.toLowerCase().replace(/\(.*$/, '').trim().replace(/[^a-z]+/g, '-').replace(/-$/, '');
const section = (title, ...children) => el('section', {class: 'st-sec-' + sectionKey(title) + ' st-section', 'data-section': sectionKey(title)}, el('h2', {class: 'st-h2'}, title), ...children);
const link = (href, text, attrs = {}) => el('a', {href, ...attrs}, text);
// A link that looks like a button (navigation, not an action).
const linkButton = (href, text, attrs = {}) => el('a', {href, ...attrs, class: 'st-btn ' + (attrs.class || '')}, text);
const nameOf = m => m.display_name;
const AUDIENCE = {group: 'Everyone in the group', event_guests: 'Guests of the event', hosts_only: 'Hosts only'};
const ANSWER = {yes: 'Going', no: 'Not going', waitlist: 'Waitlist', offered: 'Place offered', needs_reconfirm: 'Needs to reconfirm', expired: 'Offer expired'};
// On an event that is over or cancelled nobody "is going": the same answer reads as what it was.
const ANSWER_WAS = {
  past: {yes: 'Went', no: 'Did not go', waitlist: 'Was on the waitlist'},
  cancelled: {yes: 'Had a place', needs_reconfirm: 'Had a place', offered: 'Had been offered a place', no: 'Had said no', waitlist: 'Was on the waitlist'},
};
const answerText = (answer, state) => ANSWER_WAS[state]?.[answer] || ANSWER[answer] || answer;
const FIELD = {title: 'Title', description: 'Description', start: 'Starts', end: 'Ends', venue: 'Venue', capacity: 'Capacity',
  guest_limit: 'Guests per RSVP', rsvp_open: 'RSVPs open', rsvp_close: 'RSVPs close'};
const TIME_FIELDS = ['start', 'end', 'rsvp_open', 'rsvp_close'];
const fieldValue = (k, v) => (TIME_FIELDS.includes(k) ? when(v) : String(v));
function membershipText(m) {
  if (!m) return 'Not a member';
  return {member: ROLE[m.role] || 'Member', pending: 'Request pending', declined: 'Request declined', left: 'Left the group', removed: 'Removed'}[m.state] || m.state;
}
// The neighbourhood a group belongs to, from its name: "Maple St School Parents"
// is in Maple St, "Hillcrest Community Choir" in Hillcrest.
function placeOf(name) {
  // "Friends of Hillcrest Library" is in Hillcrest: skip the leading words that are not a place.
  const w = String(name).replace(/^(Friends of|The)\s+/i, '').split(/\s+/);
  return /^(St|Ave|Rd|Park|Street|Avenue)$/.test(w[1] || '') ? `${w[0]} ${w[1]}` : w[0];
}
// The user's area for the search bar and headings: the place most of their groups share.
function homePlace() {
  const counts = new Map();
  for (const g of ctx.groups) counts.set(placeOf(g.name), (counts.get(placeOf(g.name)) || 0) + (isMember(g) ? 2 : 1));
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || 'your area';
}

// ---- Avatars --------------------------------------------------------------------------------
// People are a round picture, as on Meetup. The tools carry no member photos, so
// the page picks one of the avatar photos in gui/img/avatars by member ID: pets,
// plants and things, never a person. The name is always next to it, so the
// picture itself is decorative.
const avatar = (m, size = '') => avatarPicture(m.member_id, `st-avatar ${size}`);
const avatars = (list, size = 'sm') => el('span', {class: 'st-avatars'}, ...list.slice(0, 3).map(m => avatar(m, size)));
const person = (m, note, attrs = {}) => el('li', {class: 'st-person', ...attrs}, avatar(m), el('span', {}, el('strong', {}, nameOf(m)), note ? el('small', {}, note) : null));
const cover = (g, size = '') => el('span', {class: 'st-cover ' + size, 'data-cover': g.id}, groupPicture(g));

// ---- Status, errors and receipts ------------------------------------------------------
// The status line (for screen readers) shows loading and connection state.
// Results of an action stay on the page: a receipt is a flash at the top of the
// page the user lands on, and an error stays next to the form that caused it.
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status', class: 'st-status'}, 'Connecting...');
function say(text, error = false) {
  status.textContent = text;
  if (error) status.dataset.error = 'true'; else delete status.dataset.error;
}
// Tool messages are written for agents and can name arguments and record IDs;
// the page says the same thing in its own words, with dates in the page's
// format and without IDs.
const digitsDate = (y, mo, d, h, mi) => new Date(Date.UTC(+y, mo - 1, +d, +h, +mi));
function pageDates(text) {
  return String(text)
    .replace(/\b(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?([+-]\d{2}:\d{2})/g, m => when(m))
    .replace(/\b(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}) ([A-Z]{2,5}|UTC[+-]\d{2}:\d{2})/g, (m, y, mo, d, h, mi, z) => {
      const x = digitsDate(y, mo, d, h, mi);
      return `${fDay(x, 'UTC')}, ${fTime(x, 'UTC')} ${z}`;
    });
}
const RECORD_ID = '(?:e|g|m|p|r|s|sw|pv|ms|dl)-\\d{3,4}';
const withoutIds = text => String(text)
  .replace(new RegExp(`\\s*\\(${RECORD_ID}\\)`, 'g'), '')
  .replace(new RegExp(`\\b(Swap|Sheet|Event|Post|Preview|RSVP) ${RECORD_ID}\\b`, 'g'), (m, what) => `This ${what === 'RSVP' ? 'RSVP' : what.toLowerCase()}`)
  .replace(new RegExp(`,? ${RECORD_ID}\\b`, 'g'), '');
// invalid_arguments covers many different mistakes, so the page says which one it was.
const INPUT_ERROR = [
  [/^The event must end after it starts/, 'The event must end after it starts. Check "Starts" and "Ends".'],
  [/^RSVPs must open before they close/, 'RSVPs must open before they close, and close by the end of the event. Check "RSVPs open" and "RSVPs close".'],
  [/^A new event must start in the future/, 'A new event must start in the future. Choose a later start.'],
  [/^Nothing to change/, 'Nothing has changed, so there is nothing to save. Change something first.'],
  [/^Announcements go to the whole group/, 'An announcement always goes to everyone in the group. Choose "Everyone in the group" as the audience.'],
  [/^event_guests needs event_id/, 'Choose the event whose guests should see this post.'],
  [/^A swap is between two different slots/, 'A swap needs two different slots and another member.'],
  [/^Only the member who proposed a swap/, 'Only the member who proposed a swap can withdraw it.'],
  [/^Only the member asked/, 'Only the member who was asked can accept or decline.'],
];
const PAGE_ERROR = {
  notify_required: () => 'Moving the date, time or venue needs a notice. Choose whether to tell the guests or the whole group.',
  audience_required: () => 'Choose who sees this post: the whole group, the event guests or the hosts.',
  guest_limit_exceeded: e => e.message.replace(' Pass guests to choose the count.', ' Choose a smaller number of guests to continue.')
    .replace(/, (r-\d+) for /, ' for '),
  claim_expired: e => e.message.replace(/ Pass rejoin_waitlist[^.]*\./, ' You can join the back of the waitlist instead.'),
  invalid_arguments: e => INPUT_ERROR.find(([said]) => said.test(e.message))?.[1] || 'Something you entered is not accepted. Check what you typed and try again.',
  invalid_time: () => 'One of the dates or times is not valid. Check them and try again.',
  not_found: () => 'This page does not exist, or you cannot see it.',
};
// Checks the page makes before a call, worded for the page (the tool would
// answer invalid_arguments).
const refuse = text => { throw Object.assign(Error(text), {code: 'invalid_input'}); };
const COUNT_NAME = {guests: 'guests', children: 'children'};
function countOf(form, k) {
  const raw = valueOf(form, k).trim();
  if (raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) refuse(`Enter the number of ${COUNT_NAME[k]} as a whole number, 0 or more.`);
  if (n > 20) refuse(`Enter 20 ${COUNT_NAME[k]} or fewer.`);
  return n;
}
// Text a form needs or caps, by the label the user sees. The limits are the tools' own (tools.json).
const TEXT_LIMIT = {title: 200, venue: 200, description: 4000, display_name: 100, bio: 1000, text: 5000};
function checkLength(k, label, v) {
  const n = [...v].length;
  if (n > TEXT_LIMIT[k]) refuse(`${label} can have at most ${TEXT_LIMIT[k].toLocaleString('en-US')} characters. This one has ${n.toLocaleString('en-US')}.`);
}
const EVENT_COUNT = {capacity: [1, 10000], guest_limit: [0, 20]};
function checkEventField(k, v) {
  const label = `"${FIELD[k]}"`;
  if (k !== 'description' && String(v).trim() === '') refuse(TIME_FIELDS.includes(k) ? `Choose a date and time for ${label}.` : `Fill in ${label}.`);
  if (TEXT_LIMIT[k]) checkLength(k, label, v);
  const range = EVENT_COUNT[k];
  if (range && !(Number.isInteger(v) && v >= range[0] && v <= range[1])) refuse(`${label} must be a whole number from ${range[0]} to ${range[1].toLocaleString('en-US')}.`);
}
const errorText = e => withoutIds(pageDates(PAGE_ERROR[e.code] ? PAGE_ERROR[e.code](e) : e.message || 'Something went wrong.'));

// ---- Routing --------------------------------------------------------------------------------
// Real paths through the History API. A link to a page of the App is followed
// without a reload; reload, back, forward and a direct visit give the same page.
const here = () => location.pathname + location.search;
// Where the user was on each page of this tab: the scroll position and how many
// rows each long list showed. Back, Forward and the page an action returns to
// are put back that way; a followed link starts at the top.
const places = new Map();
let rendered = null, restoring = null;
function remember() {
  if (!rendered) return;
  const lists = [...document.querySelectorAll('[data-list][data-shown]')];
  places.set(rendered, {y: window.scrollY, shown: Object.fromEntries(lists.map(b => [b.dataset.list, Number(b.dataset.shown)]))});
}
// The post the receipt on this page is about, if there is one.
const receiptPost = () => flash?.path === here() ? flash.data?.post : null;
// The latest receipt, kept for the page it belongs to. It is kept in this tab's
// session storage so a reload of that page shows it again; any other page drops it.
const FLASH_KEY = 'stoopside.receipt';
let flash = (() => { try { return JSON.parse(sessionStorage.getItem(FLASH_KEY)); } catch { return null; } })();   // {path, text, kind, data}
const keepFlash = () => { try { if (flash) sessionStorage.setItem(FLASH_KEY, JSON.stringify(flash)); else sessionStorage.removeItem(FLASH_KEY); } catch { /* storage off */ } };
const flashBox = el('div', {id: 'flash', class: 'st-wrap'});
function setFlash(text, kind = 'ok', path = here(), data = {}) { flash = {path, text, kind, data}; keepFlash(); }
function showFlash() {
  flashBox.replaceChildren();
  if (flash && flash.path !== here()) flash = null;
  keepFlash();
  if (!flash) return;
  // The records a receipt is about are attributes (data-rsvp, data-notice, ...), not text.
  const ids = Object.fromEntries(Object.entries(flash.data || {}).filter(([, v]) => v).map(([k, v]) => ['data-' + k, v]));
  flashBox.append(el('div', {class: 'st-flash' + (flash.kind === 'error' ? ' error' : ''), role: flash.kind === 'error' ? 'alert' : 'status', 'data-flash': flash.kind, ...ids},
    el('span', {}, flash.text), el('button', {type: 'button', 'aria-label': 'Dismiss', 'data-action': 'dismiss', onclick: () => { flash = null; showFlash(); }}, 'Dismiss')));
}
function navigate(path, {replace = false, place = null} = {}) {
  remember();
  if (path === here() && !replace) { restoring = places.get(path) || null; return render(); }
  restoring = place;
  history[replace ? 'replaceState' : 'pushState'](null, '', path);
  if (!place) window.scrollTo(0, 0);
  return render();
}
// What the user typed into a form and has not sent stays with that page's address, so Back,
// another link or a reload does not lose it. It goes when the change is made or discarded.
const DRAFT_KEY = 'stoopside.drafts';
const DRAFT_FORMS = ['compose', 'change', 'profile'];   // the forms with text to type
const drafts = (() => { try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY)) || {}; } catch { return {}; } })();   // {path: {form: {field: value}}}
const keepDrafts = () => { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); } catch { /* storage off: kept until the page reloads */ } };
function dropDraft(path) { delete drafts[path]; keepDrafts(); }
function saveDraft(box) {
  const form = box.closest?.('form[data-form]');
  const name = box.dataset?.field;
  if (!name || !DRAFT_FORMS.includes(form?.dataset.form)) return;
  ((drafts[rendered] ||= {})[form.dataset.form] ||= {})[name] = {value: box.value, was: box.defaultValue ?? null};
  keepDrafts();
}
function restoreDrafts() {
  for (const form of content.querySelectorAll('form[data-form]')) {
    const draft = drafts[rendered]?.[form.dataset.form];
    if (!draft) continue;
    let restored = false;
    for (const box of form.querySelectorAll('input, textarea, select')) {
      const {value, was} = draft[box.dataset.field] || {};
      // A field someone has changed since it was typed in shows the new value, not the old draft.
      if (value === undefined || box.value === value || (box.defaultValue ?? null) !== was) continue;
      if (box.tagName === 'SELECT' && ![...box.options].some(o => o.value === value)) continue;
      box.value = value;
      restored = true;
    }
    const path = rendered;
    if (restored) form.prepend(el('p', {class: 'st-muted', 'data-draft': ''}, 'Your unsent changes were kept. ',
      el('button', {type: 'button', class: 'st-btn', 'data-action': 'discard-draft', onclick: () => { dropDraft(path); render(); }}, 'Discard them')));
  }
}
// Navigates and keeps the receipt visible on the destination page.
async function goTo(path, receipt, data = {}) {
  dropDraft(here());
  setFlash(receipt, 'ok', path, data);
  remember();
  await navigate(path, {place: places.get(path) || null});
}
// Links inside the App are followed in place.
document.addEventListener('click', event => {
  const a = event.target.closest?.('a[href]');
  if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || a.target || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || /^\/(?:api|session|shared|img|src)\//.test(url.pathname)) return;
  event.preventDefault();
  // A link between the parts of a search keeps the text in the search box, searched or not yet.
  if (a.hasAttribute('data-keep-search') && (url.searchParams.get('q') || '') !== typedSearch()) setSearch(url.searchParams, typedSearch());
  for (const d of document.querySelectorAll('details[open].st-menu')) d.open = false;
  navigate(url.pathname + url.search).catch(e => say(errorText(e), true));
});

// ---- Controls --------------------------------------------------------------------------------

// A button that runs one action; a failure is written into `slot` (next to the
// form) and into the status line, and stays until the next action there.
function button(label, onclick, attrs = {}, slot = null) {
  return el('button', {type: 'button', ...attrs, onclick: async event => {
    const b = event.currentTarget;
    if (busy) return;
    busy = true; b.disabled = true;
    if (slot) slot.replaceChildren();
    // A new action starts clean: an earlier receipt or error would read as its
    // result. A reload of the page keeps it.
    if (flash) { flash = null; showFlash(); }
    try { await onclick(); } catch (e) {
      say(errorText(e), true);
      if (slot) slot.replaceChildren(el('span', {'data-error-code': e.code || 'error'}, errorText(e)));
      else { setFlash(errorText(e), 'error'); showFlash(); }
    } finally { busy = false; if (b.isConnected) b.disabled = false; }
  }}, label);
}
// Enter in a field presses the form's main button, and the form never submits
// itself: that would reload the page and drop what was typed. The page's own
// messages replace the browser's validation bubbles.
function enterPresses(form, main) {
  main.type = 'submit';
  form.noValidate = true;
  form.addEventListener('submit', event => event.preventDefault());
  return main;
}
const errorSlot = () => el('p', {class: 'st-error', role: 'alert', 'data-form-error': ''});
// A destructive one-click action asks first, inline.
function confirmButton(label, question, yesLabel, onconfirm, attrs = {}) {
  const wrap = el('span', {class: 'st-confirm-wrap'});
  const ask = el('button', {type: 'button', ...attrs, onclick: () => {
    const slot = errorSlot();
    wrap.replaceChildren(el('span', {class: 'st-confirm', 'data-confirm-box': ''}, el('span', {}, question),
      button(yesLabel, onconfirm, {class: 'primary', 'data-confirm-yes': attrs['data-action'] || label}, slot),
      el('button', {type: 'button', class: 'st-btn', 'data-confirm-no': '', onclick: () => wrap.replaceChildren(ask)}, 'Keep it'), slot));
  }}, label);
  wrap.append(ask);
  return wrap;
}
function field(label, input, help) {
  return el('label', {class: 'field'}, el('span', {}, label), input, help ? el('small', {}, help) : null);
}
const input = (name, value = '', attrs = {}) => el('input', {'data-field': name, value: value ?? '', ...attrs});
function select(name, options, value) {
  const s = el('select', {'data-field': name});
  for (const [v, label] of options) s.append(el('option', {value: v}, label));
  if (value !== undefined && value !== null) s.value = value;
  return s;
}
const valueOf = (form, name) => form.querySelector(`[data-field="${name}"]`)?.value ?? '';
// A count with minus and plus buttons around a number that can also be typed.
// It always shows the value that will be sent.
function stepper(name, value, label, onchange = () => {}) {
  const box = input(name, String(value), {type: 'number', min: 0, max: 20, inputmode: 'numeric', 'aria-label': label});
  const minus = el('button', {type: 'button', 'data-step': name + ':-1', 'aria-label': `One fewer: ${label}`}, '−');
  const plus = el('button', {type: 'button', 'data-step': name + ':+1', 'aria-label': `One more: ${label}`}, '+');
  const sync = () => { minus.disabled = !(Number(box.value) > 0); };
  const step = d => {
    const n = Number(box.value);
    box.value = String(Math.max(0, (Number.isInteger(n) ? n : 0) + d));
    sync(); onchange();
  };
  minus.addEventListener('click', () => step(-1));
  plus.addEventListener('click', () => step(1));
  box.addEventListener('input', () => { sync(); onchange(); });
  sync();
  return el('div', {class: 'st-stepper', 'data-stepper': name}, minus, box, plus);
}
// A labelled stepper. Not a <label>: a click on a label's text would press the
// first button inside it.
const countField = (label, control, help) => el('div', {class: 'field', role: 'group', 'aria-label': label}, el('span', {}, label), control, help ? el('small', {}, help) : null);
// A long list shows its first rows, a "Show more" button for the next ones and
// "Show all" for the rest, so every row is reachable without drawing them all
// at once.
function paged(name, list, render, size = 10, step = size * 2, cls = 'st-cards', holds = null) {
  const box = el('div', {class: cls, 'data-list': name, 'data-total': String(list.length)});
  const foot = el('div', {class: 'st-more'});
  let shown = 0;
  const more = n => {
    for (const x of list.slice(shown, shown + n)) box.append(render(x));
    shown = Math.min(list.length, shown + n);
    box.dataset.shown = String(shown);
    const rest = list.length - shown;
    foot.replaceChildren(...[el('span', {class: 'st-muted', 'data-shown': name}, `Showing ${shown} of ${list.length}.`),
      rest > 0 ? el('button', {type: 'button', class: 'st-btn', 'data-more': name, onclick: () => more(step)}, `Show ${Math.min(step, rest)} more`) : null,
      rest > step ? el('button', {type: 'button', class: 'st-btn', 'data-more-all': name, onclick: () => more(list.length)}, `Show all ${list.length}`) : null].filter(Boolean));
  };
  // As many rows as the user had, and enough to reach the one `holds` picks.
  more(Math.max(size, restoring?.shown[name] || 0, holds ? list.findIndex(holds) + 1 : 0));
  return list.length > size ? [box, foot] : [box];
}
function recipientsList(recipients) {
  const list = el('ul', {class: 'st-recipients', 'data-recipients': String(recipients.length)});
  for (const r of recipients) list.append(el('li', {'data-recipient': r.member_id}, nameOf(r)));
  return recipients.length ? [el('h4', {}, `Who is notified (${recipients.length})`), list] : [el('p', {'data-recipients': '0'}, 'Nobody is notified.')];
}
// A preview: the tool's answer as sentences, every recipient, Confirm and Cancel.
function previewBox(heading, lines, preview, confirmLabel, confirm, {allowed: ok = true, why = ''} = {}) {
  const slot = errorSlot();
  const box = el('div', {class: 'st-preview', 'data-preview': preview.id}, el('h3', {}, heading), ...lines.filter(Boolean));
  if (preview.recipients) box.append(...recipientsList(preview.recipients));
  box.append(el('p', {class: 'st-muted'}, `This preview is valid until ${when(preview.expires_at)}. Nothing has changed yet.`));
  const actions = el('div', {class: 'form-actions'},
    el('button', {type: 'button', class: 'st-btn', 'data-cancel-preview': preview.id, onclick: () => { box.replaceWith(el('p', {class: 'st-muted', 'data-preview-cancelled': ''}, 'Preview discarded. Nothing was changed.')); }}, 'Cancel'),
    ok ? button(confirmLabel, confirm, {class: 'primary', 'data-confirm': preview.id}, slot)
      : el('button', {type: 'button', class: 'primary', disabled: '', title: why, 'data-confirm-disabled': preview.id}, confirmLabel));
  box.append(actions, ok ? slot : el('p', {class: 'st-note'}, why));
  return box;
}

// ---- Cards ------------------------------------------------------------------------------

function dateBlock(s) {
  const d = local(s);
  return el('span', {class: 'st-date', 'aria-hidden': 'true'}, el('small', {}, d ? fMonth(d).toUpperCase() : ''), el('strong', {}, d ? fDate(d) : '?'));
}
function placesChip(e) {
  if (e.state === 'cancelled') return chip('Cancelled', 'bad');
  if (e.state === 'past') return chip(`Past event, ${e.places_taken} went`);
  const wait = e.waitlist_count ? `, ${e.waitlist_count} on the waitlist` : '';
  return e.places_free > 0 ? chip(`${e.places_free} of ${e.capacity} places left${wait}`, 'ok') : chip(`Full${wait}`, 'warn');
}
function rsvpChip(r, state = 'published') {
  if (!r) return null;
  if (state === 'cancelled') return ['no', 'expired'].includes(r.answer) ? null : chip({waitlist: 'You were on the waitlist', offered: 'You had been offered a place'}[r.answer] || 'You had a place');
  if (state === 'past') return r.answer === 'yes' ? chip('You went', 'mine') : r.answer === 'no' ? chip('You answered no') : null;
  const text = r.answer === 'waitlist' && r.waitlist_position ? `Waitlist, position ${r.waitlist_position}` : ANSWER[r.answer] || r.answer;
  return chip(`Your RSVP: ${text}`, r.answer === 'offered' || r.answer === 'needs_reconfirm' ? 'warn' : 'mine');
}
// The badge on an event picture, as Meetup marks "Waitlist" or "8 seats left".
function badgeOf(e) {
  if (e.state === 'cancelled') return el('span', {class: 'st-badge bad'}, 'Cancelled');
  if (e.state === 'past') return null;
  if (e.my_rsvp?.answer === 'yes') return el('span', {class: 'st-badge ok'}, 'Going');
  if (e.places_free <= 0) return el('span', {class: 'st-badge'}, 'Waitlist');
  if (e.places_free <= 5) return el('span', {class: 'st-badge'}, `${plural(e.places_free, 'place')} left`);
  return null;
}
// An event card: picture, title, time in its own group's zone, the group (or
// the venue inside a group's page), hosts and attendees, places and your RSVP.
function eventCard(e, {byGroup = true, size = ''} = {}) {
  const g = groupOf(e.group_id);
  useZone(g);
  return el('a', {class: 'st-ecard ' + size, href: '/event/' + e.id, 'data-event-id': e.id, 'data-event-state': e.state},
    el('span', {class: 'st-pic'}, eventPicture(e, g), badgeOf(e)),
    el('span', {class: 'st-ecard-body'},
      el('span', {class: 'st-ecard-title'}, e.title),
      el('span', {class: 'st-card-line st-when', 'data-when': ''}, cardWhen(e.start)),
      el('span', {class: 'st-card-line'}, byGroup && g ? `by ${g.name}` : e.venue),
      el('span', {class: 'st-ecard-foot'}, avatars(e.hosts), el('strong', {}, plural(e.places_taken, 'attendee')), placesChip(e)),
      (e.my_rsvp || e.hosts.some(h => h.member_id === ctx.me))
        ? el('span', {class: 'st-chips'}, rsvpChip(e.my_rsvp, e.state), e.hosts.some(h => h.member_id === ctx.me) ? chip('You host') : null) : null));
}
// An event as a list row (Your events): date, picture, title and group.
function eventRow(e) {
  const g = groupOf(e.group_id);
  useZone(g);
  return el('a', {class: 'st-erow', href: '/event/' + e.id, 'data-event-id': e.id, 'data-event-state': e.state},
    el('span', {class: 'st-pic sm'}, eventPicture(e, g)),
    el('span', {class: 'st-ecard-body'},
      el('span', {class: 'st-card-line st-when', 'data-when': ''}, span(e.start, e.end)),
      el('span', {class: 'st-ecard-title'}, e.title),
      el('span', {class: 'st-card-line'}, `${g ? g.name : ''} · ${e.venue}`),
      el('span', {class: 'st-chips'}, placesChip(e), rsvpChip(e.my_rsvp, e.state), e.hosts.some(h => h.member_id === ctx.me) ? chip('You host') : null)),
    el('span', {class: 'st-ecard-foot'}, avatars(e.hosts, 'sm'), el('strong', {}, plural(e.places_taken, 'attendee'))));
}
// A group as Meetup's search result: picture on the left, place, name,
// description, members and your membership.
function groupCard(g) {
  useZone(g);
  return el('a', {class: 'st-gcard record', href: '/group/' + g.id, 'data-record-id': g.id},
    el('span', {class: 'st-pic'}, cover(g)),
    el('span', {class: 'st-gcard-body'},
      el('span', {class: 'st-card-line'}, `${placeOf(g.name)} · ${zoneLong(new Date())}`),
      el('span', {class: 'st-ecard-title record-title'}, g.name),
      el('span', {class: 'st-card-line st-clamp'}, g.description),
      el('span', {class: 'st-chips record-subtitle'}, el('strong', {class: 'st-count'}, plural(g.member_count, 'member')),
        chip(membershipText(g.my_membership), isMember(g) ? 'mine' : ''), g.requires_approval ? chip('Approval needed') : null)));
}
// A small group tile (home page): picture, name, members.
function groupTile(g) {
  return el('a', {class: 'st-ecard', href: '/group/' + g.id, 'data-group-tile': g.id},
    el('span', {class: 'st-pic'}, cover(g)),
    el('span', {class: 'st-ecard-body'}, el('span', {class: 'st-ecard-title'}, g.name),
      el('span', {class: 'st-card-line'}, `${placeOf(g.name)} · ${plural(g.member_count, 'member')}`),
      el('span', {class: 'st-chips'}, chip(membershipText(g.my_membership), isMember(g) ? 'mine' : ''))));
}
function rsvpSentence(r, state = 'published') {
  if (!r) return {past: 'You did not answer.', cancelled: 'You had not answered when this event was cancelled.'}[state] || 'You have not answered yet.';
  const who = `${party(r.guests, r.children)} (${plural(r.places, 'place')})`;
  if (state === 'cancelled' && r.answer !== 'no') {
    return {waitlist: 'You were on the waitlist when this event was cancelled.', offered: 'You had been offered a place when this event was cancelled.', expired: 'Your waitlist offer had expired when this event was cancelled.'}[r.answer] ||
      `You had a place when this event was cancelled: ${who}.`;
  }
  if (state === 'past' && r.answer !== 'no') {
    return {yes: `You went: ${who}.`, waitlist: 'You were on the waitlist and did not get a place.', expired: 'Your waitlist offer expired.'}[r.answer] || `${answerText(r.answer, state)}.`;
  }
  return {
    yes: `You're going: ${who}.`,
    waitlist: `You are on the waitlist${r.waitlist_position ? `, position ${r.waitlist_position},` : ''} for ${who}.`,
    offered: `A place was offered to you for ${who}. Claim by ${when(r.offer_expires_at)}.`,
    needs_reconfirm: `The event changed. Reconfirm by ${when(r.reconfirm_by)} to keep ${who}.`,
    no: 'You answered no.',
    expired: 'Your waitlist offer expired. You can rejoin the waitlist.',
  }[r.answer] || r.answer;
}
const sectionHead = (title, count, more) => el('div', {class: 'st-sechead'}, el('h2', {class: 'st-h2'}, title, count !== null && count !== undefined ? el('span', {class: 'st-count-muted'}, ` ${count}`) : null), more);

// ---- Discussions ------------------------------------------------------------------------
// One post or reply: avatar, author, time, text and the actions the user has.
// Reply always adds to the thread (`top`), as on Meetup.
function postItem(p, groupId, events, {top = p, note = null} = {}) {
  const actions = el('div', {class: 'st-actions'});
  const mine = p.author.member_id === ctx.me;
  if (!p.locked && p.state !== 'deleted' && roleIn(groupId) !== null) {
    if (can('posts.preview')) actions.append(link(`/compose/${groupId}/comment/${top.id}`, 'Reply', {'data-comment': p.id}));
    if (can('posts.preview') && mine) actions.append(link(`/compose/${groupId}/edit/${p.id}`, 'Edit', {'data-edit': p.id}));
    if (can('posts.delete') && (mine || atLeast(groupId, 'co_organizer'))) {
      actions.append(confirmButton('Delete', 'Delete this post? It is hidden from now on; anything already delivered stays delivered.', 'Delete post',
        async () => { await write('posts.delete', {post_id: p.id}); await goTo(here(), 'Post deleted. Anything already delivered stays delivered.', {post: p.id}); },
        {'data-delete': p.id, 'data-action': 'delete-post'}));
    }
  }
  const ev = p.event_id && events.find(e => e.id === p.event_id);
  const audience = p.kind === 'announcement' ? 'Announcement, emailed to every member' :
    p.audience === 'event_guests' ? `Guests of ${ev ? ev.title : 'an event'}` : p.audience === 'hosts_only' ? AUDIENCE.hosts_only : null;
  return el('div', {class: 'st-post', 'data-post-id': p.id, 'data-post-kind': p.kind, 'data-parent-id': p.parent_id || false},
    avatar(p.author, p.parent_id ? 'sm' : ''),
    el('div', {class: 'st-post-body'},
      el('div', {class: 'st-post-head'}, el('strong', {}, nameOf(p.author)), note ? el('span', {class: 'st-muted', 'data-reply-to': p.parent_id}, note) : null, el('span', {class: 'st-muted'}, when(p.created_at)),
        !p.parent_id && audience ? chip(audience, 'mine') : null,
        !p.parent_id && ev && p.audience !== 'event_guests' ? chip('About ' + ev.title) : null,
        p.state === 'deleted' ? chip('Deleted', 'bad') : null, p.state === 'edited' ? chip('Edited') : null, p.locked ? chip('Locked') : null),
      el('p', {class: 'st-post-text'}, p.text), actions));
}
// Posts as threads: each post with every reply below it, oldest first, whether it
// answers the post or another reply; a reply to a reply names whom it answers.
// Threads newest first. posts.list returns posts oldest first. A reply whose own
// parent was deleted has no thread to go to any more, so it stands alone.
function threadsOf(posts) {
  const byId = new Map(posts.map(p => [p.id, p])), replies = new Map(), tops = [];
  for (const p of posts) {
    let top = p;
    while (top.parent_id && byId.has(top.parent_id)) top = byId.get(top.parent_id);
    if (top === p) tops.push(p);
    else replies.set(top.id, [...(replies.get(top.id) || []), {post: p, note: p.parent_id === top.id ? null : `replying to ${nameOf(byId.get(p.parent_id).author)}`}]);
  }
  return tops.reverse().map(p => ({post: p, note: p.parent_id ? 'replying to a deleted comment' : null, replies: replies.get(p.id) || []}));
}
function threadCard(t, groupId, events) {
  return el('div', {class: 'st-thread', 'data-thread': t.post.id, 'data-replies': String(t.replies.length)}, postItem(t.post, groupId, events, {note: t.note}),
    t.replies.length ? el('div', {class: 'st-replies'}, ...t.replies.map(r => postItem(r.post, groupId, events, {top: t.post, note: r.note}))) : null);
}

// ---- View-as selector -----------------------------------------------------------------

// Lists members already visible on the page; the answer is the tool's.
function viewAs(objectType, objectId, members, slotLabel = id => id) {
  const unique = [...new Map(members.map(m => [m.member_id, m])).values()].sort((a, b) => a.display_name.localeCompare(b.display_name) || a.member_id.localeCompare(b.member_id));
  const out = el('div', {'data-view-as-result': ''});
  // Two members can share a display name: the second is listed as "Sam O. (2)".
  const seen = new Map();
  const choice = select('view_as_member', [['', 'Choose a member'], ...unique.map(m => {
    const n = (seen.get(m.display_name) || 0) + 1;
    seen.set(m.display_name, n);
    return [m.member_id, n > 1 ? `${m.display_name} (${n})` : m.display_name];
  })]);
  const label = {group: 'group', event: 'event', post: 'post', sheet: 'sign-up sheet'}[objectType];
  choice.addEventListener('change', async () => {
    out.replaceChildren();
    delete out.dataset.visible;
    if (!choice.value) return;
    try {
      const r = await call('visibility.view_as', {member_id: choice.value, object_type: objectType, object_id: objectId});
      out.dataset.visible = String(r.visible);
      const lines = [el('p', {}, el('strong', {}, nameOf(r.member)), r.visible ? ` can see this ${label} now.` : ` cannot see this ${label} now.`),
        el('p', {class: 'st-muted'}, `As of ${when(r.as_of)}. ${r.note}`)];
      if (r.view) {
        const v = r.view;
        if (objectType === 'event') lines.push(el('p', {}, v.guests_hidden ? 'The guest list is hidden from them.' : `They see ${plural(v.guests.length, 'guest')} on the guest list.`),
          el('p', {}, v.my_rsvp ? `Their RSVP: ${answerText(v.my_rsvp.answer, v.state)}${v.my_rsvp.places ? `, ${plural(v.my_rsvp.places, 'place')}` : ', no place held'}.` : 'They have not answered.'));
        if (objectType === 'sheet') lines.push(el('p', {'data-their-slots': v.my_slots.join(' ')}, `Their slots: ${v.my_slots.map(slotLabel).join('; ') || 'none'}.`));
        if (objectType === 'group') lines.push(el('p', {}, `Their membership: ${membershipText(v.my_membership)}.`));
        if (objectType === 'post') lines.push(el('p', {}, `Audience: ${AUDIENCE[v.audience] || v.audience}.`), el('p', {}, v.text));
      }
      out.append(el('div', {class: 'st-box'}, ...lines));
    } catch (e) { out.replaceChildren(el('p', {class: 'st-error', role: 'alert'}, errorText(e))); }
  });
  return el('section', {class: 'st-sec-view-as st-section st-viewas', 'data-section': 'view-as'}, el('h2', {class: 'st-h3'}, 'View as another member'),
    el('p', {class: 'st-muted'}, `See this ${label} as another member sees it now. This does not show what was already delivered to them.`),
    field('Member', choice), out);
}

// ---- Shell ------------------------------------------------------------------------------

const content = el('main', {id: 'page'});
const searchBox = el('input', {type: 'search', name: 'q', placeholder: 'Search events', 'aria-label': 'Search events', 'data-field': 'site-search', maxlength: 200});
const typedSearch = () => searchBox.value.trim();
const setSearch = (params, text) => (text ? params.set('q', text) : params.delete('q'));
const placeBox = el('span', {class: 'st-search-place', 'data-search-place': ''});
const userNav = el('nav', {class: 'st-usernav', 'aria-label': 'Your account'});
// The signed-in member: an avatar menu with the profile, your events, your groups and help.
const foot = el('div', {class: 'st-signedin', 'data-signed-in': ''});
function shell() {
  document.title = 'Stoopside';
  const searchForm = el('form', {class: 'st-search', role: 'search', 'data-form': 'site-search', onsubmit: event => {
    event.preventDefault();
    // A search from Find events or Find groups keeps the filters chosen there.
    const params = new URLSearchParams(location.pathname === '/find' ? location.search : '');
    params.set('source', params.get('source') === 'GROUPS' ? 'GROUPS' : 'EVENTS');
    setSearch(params, typedSearch());
    navigate('/find?' + params).catch(e => say(errorText(e), true));
  }}, searchBox, el('span', {class: 'st-search-sep', 'aria-hidden': 'true'}), placeBox,
  el('button', {type: 'submit', class: 'st-search-go', 'aria-label': 'Search', 'data-action': 'site-search'}, el('span', {class: 'st-icon-search', 'aria-hidden': 'true'})));
  const header = el('header', {class: 'st-header'}, el('div', {class: 'st-wrap st-headrow'},
    el('a', {class: 'st-logo', href: '/', 'aria-label': 'Stoopside home', 'data-nav': '/'}, el('img', {src: '/img/logo.svg', alt: 'Stoopside', width: '150', height: '34'})),
    searchForm, userNav));
  const footer = el('footer', {class: 'st-footer'}, el('div', {class: 'st-wrap'},
    el('div', {class: 'st-footer-top'}, el('strong', {class: 'st-footer-brand'}, 'stoopside.'), el('span', {}, 'Groups and events on your block.'),
      el('a', {class: 'st-footer-cta', href: '/find?source=GROUPS'}, 'Find a group near you')),
    el('div', {class: 'st-footer-cols'},
      el('div', {}, el('h3', {}, 'Your account'), el('a', {href: '/profile'}, 'Profile'), el('a', {href: '/your-events'}, 'Your events'), el('a', {href: '/your-events/past'}, 'Past events')),
      el('div', {}, el('h3', {}, 'Discover'), el('a', {href: '/find?source=EVENTS'}, 'Events'), el('a', {href: '/find?source=GROUPS'}, 'Groups')),
      el('div', {}, el('h3', {}, 'Stoopside'), el('a', {href: '/help'}, 'How Stoopside works'), el('a', {href: '/'}, 'Home')))));
  document.querySelector('#app').replaceChildren(header, status, flashBox, content, footer);
}
function navigation() {
  placeBox.textContent = homePlace();
  const p = location.pathname;
  const item = (href, label, current) => el('a', {class: 'st-navlink', href, 'data-nav': href, 'aria-current': current ? 'page' : false}, label);
  const mine = ctx.groups.filter(isMember);
  if (ctx.profile) {
    foot.replaceChildren(el('details', {class: 'st-menu'},
      el('summary', {'aria-label': 'Your account menu', 'data-action': 'account-menu'}, avatar(ctx.profile, 'sm'), el('span', {class: 'st-caret', 'aria-hidden': 'true'})),
      el('div', {class: 'st-menu-panel'},
        el('a', {href: '/profile', 'data-link': 'profile', class: 'st-menu-me'}, avatar(ctx.profile), el('span', {}, el('strong', {}, ctx.profile.display_name), el('small', {}, 'View profile'))),
        el('a', {href: '/your-events', 'data-nav': '/your-events'}, 'Your events'),
        mine.length ? el('span', {class: 'st-menu-head'}, 'Your groups') : null,
        ...mine.map(g => el('a', {href: '/group/' + g.id, 'data-nav': '/group/' + g.id}, g.name)),
        el('a', {href: '/help', 'data-nav': '/help'}, 'Help'))));
  }
  userNav.replaceChildren(item('/find?source=GROUPS', 'Find groups', p === '/find' && new URLSearchParams(location.search).get('source') === 'GROUPS'),
    item('/your-events', 'Your events', p.startsWith('/your-events')), item('/help', 'Help', p === '/help'), foot);
}

// ---- Pages -------------------------------------------------------------------------------

// What waits for the user across their groups: a waitlist place to claim, an
// RSVP to reconfirm, a sign-up swap someone proposed to them. Read from the
// same tools the event and sheet pages use.
async function waitingForYou(events) {
  const items = [];
  for (const e of events) {
    const r = e.my_rsvp;
    useZone(groupOf(e.group_id));
    if (r?.answer === 'offered') items.push([r.offer_expires_at, link('/event/' + e.id, `A place opened for ${e.title}. Claim it by ${when(r.offer_expires_at)}.`, {'data-waiting': 'offer'})]);
    if (r?.answer === 'needs_reconfirm') items.push([r.reconfirm_by, link('/event/' + e.id, `${e.title} changed. Reconfirm your RSVP by ${when(r.reconfirm_by)}.`, {'data-waiting': 'reconfirm'})]);
  }
  const sheets = (await Promise.all(events.filter(e => e.state === 'published').map(e => call('events.get', {event_id: e.id}).then(x => (x.event.sheets || []).map(s => ({...s, group_id: e.group_id}))).catch(() => [])))).flat();
  const answers = await Promise.all(sheets.map(s => call('signups.get', {sheet_id: s.id}).then(a => ({...a, group_id: s.group_id})).catch(() => null)));
  for (const a of answers.filter(Boolean)) {
    useZone(groupOf(a.group_id));
    for (const w of a.swaps.filter(x => x.state === 'proposed' && x.to.member_id === ctx.me)) {
      const slot = id => { const t = a.sheet.slots.find(x => x.id === id)?.label || id; return t.charAt(0).toLowerCase() + t.slice(1); };
      items.push([w.expires_at, link('/sheet/' + a.sheet.id, `${w.from.display_name} offers you ${slot(w.give_slot)} for your ${slot(w.want_slot)} on ${a.sheet.title}. Answer by ${when(w.expires_at)}.`, {'data-waiting': 'swap'})]);
    }
  }
  if (!items.length) return null;
  items.sort((x, y) => Date.parse(x[0]) - Date.parse(y[0]));
  return el('section', {class: 'st-sec-waiting-for-your-answer st-section st-waitingbox', 'data-section': 'waiting-for-your-answer'}, el('h2', {class: 'st-h3'}, 'Waiting for your answer'),
    el('ul', {class: 'st-waiting'}, ...items.map(([, a]) => el('li', {}, a))));
}

const upcomingAll = async () => ctx.upcoming;

async function homePage() {
  const events = await upcomingAll();
  const place = homePlace();
  const mine = ctx.groups.filter(isMember);
  const others = ctx.groups.filter(g => !isMember(g));
  const collage = ctx.groups.slice(0, 4).map((g, i) => el('a', {class: `st-collage st-collage-${i}`, href: '/group/' + g.id, 'aria-label': g.name}, groupPicture(g), el('span', {class: 'st-collage-tag'}, g.name)));
  const hero = el('section', {class: 'st-hero', 'data-section': 'hero'},
    el('div', {class: 'st-hero-side'}, ...collage.slice(0, 2)),
    el('div', {class: 'st-hero-text'},
      el('h1', {class: 'st-display'}, `Welcome back, ${ctx.profile.display_name.split(' ')[0]}.`),
      el('p', {class: 'st-lead'}, `${plural(events.length, 'event')} coming up in your ${plural(mine.length, 'group')} around ${place}. Say you're going, bring a guest, grab a sign-up slot or start a thread.`),
      el('div', {class: 'st-hero-actions'}, linkButton('/find?source=EVENTS', 'Find events', {class: 'primary', 'data-link': 'find-events'}), linkButton('/your-events', 'Your events', {'data-link': 'your-events'}))),
    el('div', {class: 'st-hero-side'}, ...collage.slice(2, 4)));
  const body = [hero, await waitingForYou(events)];
  body.push(el('section', {class: 'st-sec-events-near st-section', 'data-section': 'events-near'},
    sectionHead(`Events near ${place}`, null, link('/find?source=EVENTS', 'See all events', {'data-link': 'all-events'})),
    events.length ? el('div', {class: 'st-grid4', 'data-list': 'home-events'}, ...events.slice(0, 8).map(e => eventCard(e))) : el('p', {}, 'No upcoming events in your groups.')));
  body.push(el('section', {class: 'st-sec-your-groups st-section', 'data-section': 'your-groups'},
    sectionHead('Your groups', null, link('/find?source=GROUPS', 'See all groups', {'data-link': 'all-groups'})),
    mine.length ? el('div', {class: 'st-grid4'}, ...mine.map(groupTile)) : el('p', {}, 'You have not joined a group yet.')));
  if (others.length) body.push(el('section', {class: 'st-sec-more-groups st-section', 'data-section': 'more-groups'},
    sectionHead(`More groups near ${place}`, null, null), el('div', {class: 'st-grid4'}, ...others.map(groupTile))));
  body.push(el('section', {class: 'st-cta', 'data-section': 'cta'}, el('h2', {class: 'st-display sm'}, 'Something on your block this week?'),
    el('p', {class: 'st-lead'}, 'Every group has its own events, sign-up sheets and discussions. Organizers and event hosts can post an event from the group page.'),
    linkButton('/find?source=GROUPS', 'Browse groups', {class: 'primary', 'data-link': 'browse-groups'})));
  return {title: 'Home', body: [el('div', {class: 'st-wrap st-home'}, ...body.filter(Boolean))]};
}

// /find: events (cards) or groups (rows), with the filters in the address.
async function findPage(q) {
  const source = q.get('source') === 'GROUPS' ? 'GROUPS' : 'EVENTS';
  const place = homePlace();
  const text = (q.get('q') || '').trim();
  searchBox.value = text;
  const url = changes => { const n = new URLSearchParams(q); n.set('source', source); for (const [k, v] of Object.entries(changes)) { if (v) n.set(k, v); else n.delete(k); } return '/find?' + n.toString(); };
  const pills = el('nav', {class: 'st-pills', 'aria-label': 'Search for'},
    el('a', {class: 'st-pill', href: '/find?' + new URLSearchParams({source: 'EVENTS', ...(text ? {q: text} : {})}), 'data-keep-search': '', 'data-source': 'EVENTS', 'aria-current': source === 'EVENTS' ? 'page' : false}, 'Events'),
    el('a', {class: 'st-pill', href: '/find?' + new URLSearchParams({source: 'GROUPS', ...(text ? {q: text} : {})}), 'data-keep-search': '', 'data-source': 'GROUPS', 'aria-current': source === 'GROUPS' ? 'page' : false}, 'Groups'));
  const filter = (name, options, value, label) => {
    const s = select('filter-' + name, options, value || '');
    s.setAttribute('aria-label', label);
    s.classList.add('st-filter');
    s.addEventListener('change', () => navigate(url({q: typedSearch(), [name]: s.value})).catch(e => say(errorText(e), true)));
    return s;
  };
  let filters, list, heading, strip = null;
  if (source === 'EVENTS') {
    const all = await upcomingAll();
    const months = [...new Map(all.map(e => { useZone(groupOf(e.group_id)); const d = local(e.start); return [fMonthYear(d), true]; })).keys()];
    const type = q.get('type') || '', group = q.get('group') || '', month = q.get('month') || '', places = q.get('places') || '';
    const shown = all.filter(e => {
      useZone(groupOf(e.group_id));
      return (!text || `${e.title} ${e.venue} ${groupOf(e.group_id)?.name || ''}`.toLowerCase().includes(text.toLowerCase())) &&
        (!type || categoryOf(e) === type) && (!group || e.group_id === group) && (!month || fMonthYear(local(e.start)) === month) &&
        (!places || (places === 'open' ? e.places_free > 0 : places === 'full' ? e.places_free <= 0 : Boolean(e.my_rsvp)));
    });
    filters = [filter('month', [['', 'Any day'], ...months.map(m => [m, m])], month, 'Month'),
      filter('group', [['', 'Any group'], ...ctx.groups.filter(isMember).map(g => [g.id, g.name])], group, 'Group'),
      filter('places', [['', 'Any places'], ['open', 'Places left'], ['full', 'Full, waitlist'], ['mine', 'You answered']], places, 'Places')];
    const used = new Set(all.map(e => categoryOf(e)));
    strip = el('nav', {class: 'st-catstrip', 'aria-label': 'Event types'},
      el('a', {class: 'st-cat', href: url({type: ''}), 'data-keep-search': '', 'data-type': '', 'aria-current': !type ? 'page' : false}, categoryIcon('all'), el('span', {}, 'All events')),
      ...CATEGORIES.filter(c => used.has(c.key)).map(c => el('a', {class: 'st-cat', href: url({type: c.key}), 'data-keep-search': '', 'data-type': c.key, 'aria-current': type === c.key ? 'page' : false}, categoryIcon(c.key), el('span', {}, c.label))));
    heading = text ? `Events matching "${text}"` : `Events near ${place}`;
    list = shown.length ? el('div', {class: 'st-grid3', id: 'records', 'data-list': 'find-events'}, ...shown.map(e => eventCard(e)))
      : el('div', {class: 'st-empty', 'data-empty': 'events'}, el('p', {}, 'No upcoming events match these filters.'), linkButton('/find?source=EVENTS', 'Clear filters', {'data-link': 'clear-filters'}));
  } else {
    const groups = text ? (await call('groups.list', {query: text})).groups : ctx.groups;
    const mine = q.get('mine') || '', type = q.get('type') || '';
    const shown = groups.filter(g => (!mine || (mine === 'member' ? isMember(g) : !isMember(g))) && (!type || groupCategory(g) === type));
    const used = new Set(groups.map(groupCategory));
    strip = el('nav', {class: 'st-catstrip', 'aria-label': 'Group topics'},
      el('a', {class: 'st-cat', href: url({type: ''}), 'data-keep-search': '', 'data-type': '', 'aria-current': !type ? 'page' : false}, categoryIcon('all'), el('span', {}, 'All groups')),
      ...CATEGORIES.filter(c => used.has(c.key)).map(c => el('a', {class: 'st-cat', href: url({type: c.key}), 'data-keep-search': '', 'data-type': c.key, 'aria-current': type === c.key ? 'page' : false}, categoryIcon(c.key), el('span', {}, c.label))));
    filters = [filter('mine', [['', 'Any group'], ['member', 'Your groups'], ['other', 'Groups to join']], mine, 'Membership')];
    heading = text ? `Groups matching "${text}"` : `Groups near ${place}`;
    list = shown.length ? el('div', {class: 'st-grid2', id: 'records', 'data-list': 'find-groups'}, ...shown.map(groupCard))
      : el('div', {class: 'st-empty', 'data-empty': 'groups'}, el('p', {}, 'No groups match.'), linkButton('/find?source=GROUPS', 'Clear filters', {'data-link': 'clear-filters'}));
  }
  const band = el('div', {class: 'st-findband', 'data-section': 'find-' + source.toLowerCase()}, el('div', {class: 'st-wrap'}, pills,
    el('div', {class: 'st-findhead'}, el('h1', {class: 'st-h1'}, heading), el('div', {class: 'st-filters'}, ...filters)), strip));
  return {title: source === 'EVENTS' ? 'Find events' : 'Find groups', wide: true, body: [band, el('div', {class: 'st-wrap st-findlist'}, list)]};
}

// The Members tab: search by display name or bio; co-organizers can export.
async function membersTab(g) {
  const groupId = g.id;
  const q = input('member_query', '', {type: 'search', maxlength: 200, placeholder: 'Search members by name or bio', 'aria-label': 'Search members'});
  const results = el('div', {'data-members': ''});
  const slot = errorSlot();
  const run = async () => {
    const members = (await call('members.search', {group_id: groupId, query: q.value})).members;
    results.replaceChildren(el('p', {class: 'st-muted'}, `${plural(members.length, 'member')} ${members.length === 1 ? 'matches' : 'match'}${q.value ? ` "${q.value}"` : ''}. Search matches display names and bios only, not the names people use offline.`),
      el('div', {class: 'st-rows'}, ...members.map(m => el('div', {class: 'st-mrow', 'data-member-id': m.member_id}, avatar(m, 'lg'),
        el('span', {class: 'st-card-body'}, el('span', {class: 'st-card-title'}, m.display_name),
          el('span', {class: 'st-card-line'}, m.bio)),
        el('span', {class: 'st-chips'}, chip(ROLE[m.role] || 'Member', m.role && m.role !== 'member' ? 'mine' : ''))))));
  };
  q.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); run().catch(e => slot.replaceChildren(errorText(e))); } });
  const body = [el('section', {class: 'st-sec-members st-section', 'data-section': 'members'}, sectionHead('Members', g.member_count, null),
    el('div', {class: 'st-searchrow'}, q, button('Search', run, {class: 'primary', 'data-action': 'search'}, slot)), slot, results)];
  try { await run(); } catch (e) { slot.replaceChildren(errorText(e)); }
  if (can('members.export') && atLeast(groupId, 'co_organizer')) {
    const out = el('div', {'data-export': ''}), exportSlot = errorSlot();
    body.push(section('Member export', el('p', {class: 'st-muted'}, 'Co-organizers and organizers only. The export is the only place member emails appear.'),
      button('Export members', async () => {
        const r = await call('members.export', {group_id: groupId});
        out.replaceChildren(el('p', {}, `${plural(r.members.length, 'member')} exported.`), el('ul', {class: 'st-recipients'},
          ...r.members.map(m => el('li', {'data-export-row': m.member_id}, el('strong', {}, m.display_name), `, ${m.email}, ${ROLE[m.role] || 'Member'}, member since ${day(m.member_since)}`))));
      }, {class: 'st-btn', 'data-action': 'export'}, exportSlot), exportSlot, out));
  }
  return body;
}

async function groupEvents(g) {
  const [up, all] = await Promise.all([call('events.list', {group_id: g.id}), call('events.list', {group_id: g.id, include_past: true})]);
  const ahead = new Set(up.events.map(e => e.id));
  // events.list keeps a cancelled event among the ones ahead until its time has
  // passed; it is not upcoming (groups.get does not count it either).
  return {upcoming: up.events.filter(isOn), cancelled: up.events.filter(e => !isOn(e)), past: all.events.filter(e => !ahead.has(e.id)).reverse()};
}

// The Events tab: upcoming events, or with ?type=past every past event, newest first.
async function eventsTab(g, q) {
  const {upcoming, cancelled, past} = await groupEvents(g);
  const type = q.get('type') === 'past' ? 'past' : 'upcoming';
  const pills = el('nav', {class: 'st-pills', 'aria-label': 'Upcoming or past'},
    el('a', {class: 'st-pill', href: `/group/${g.id}/events`, 'data-events-type': 'upcoming', 'aria-current': type === 'upcoming' ? 'page' : false}, `Upcoming (${upcoming.length})`),
    el('a', {class: 'st-pill', href: `/group/${g.id}/events?type=past`, 'data-events-type': 'past', 'aria-current': type === 'past' ? 'page' : false}, `Past (${past.length})`));
  const card = e => eventCard(e, {byGroup: false});
  if (type === 'past') {
    return [pills, el('section', {class: 'st-sec-past-events st-section', 'data-section': 'past-events'}, el('h2', {class: 'st-h2'}, `Past events (${past.length})`),
      ...(past.length ? paged('past', past, card, 6, 12, 'st-grid2') : [el('p', {}, 'No past events yet.')]))];
  }
  return [pills, el('section', {class: 'st-sec-upcoming-events st-section', 'data-section': 'upcoming-events'}, el('h2', {class: 'st-h2'}, `Upcoming events (${upcoming.length})`),
    ...(upcoming.length ? [el('div', {class: 'st-grid2', 'data-list': 'upcoming'}, ...upcoming.map(card))] : [el('p', {}, 'No upcoming events.')])),
  cancelled.length ? el('section', {class: 'st-sec-cancelled-events st-section', 'data-section': 'cancelled-events'}, el('h2', {class: 'st-h2'}, `Cancelled (${cancelled.length})`),
    el('div', {class: 'st-grid2', 'data-list': 'cancelled'}, ...cancelled.map(card))) : null].filter(Boolean);
}

// The Discussions tab: every post the user can see, as threads.
async function discussionsTab(g) {
  const [posts, events] = await Promise.all([call('posts.list', {group_id: g.id}).then(x => x.posts),
    call('events.list', {group_id: g.id, include_past: true}).then(x => x.events).catch(() => [])]);
  const threads = threadsOf(posts);
  return [el('section', {class: 'st-sec-discussions st-section', 'data-section': 'discussions'},
    el('div', {class: 'st-sechead'}, el('h2', {class: 'st-h2'}, 'Discussions'),
      el('span', {class: 'st-muted', 'data-post-count': String(posts.length), 'data-thread-count': String(threads.length)}, `${plural(threads.length, 'thread')}, ${plural(posts.length, 'post')} in all. Newest first.`)),
    ...(threads.length ? paged('threads', threads, t => threadCard(t, g.id, events), 10, 20, 'st-threads',
      t => [t, ...t.replies].some(x => x.post.id === receiptPost())) : [el('p', {}, 'Nobody has posted yet.')]))];
}

const TAB_ICON = {about: 'about', events: 'events', members: 'members', discussions: 'discussions'};
async function groupPage(id, tab = 'about', q = new URLSearchParams()) {
  const r = await call('groups.get', {group_id: id}), g = r.group, mine = g.my_membership;
  useZone(g);
  const member = mine?.state === 'member';
  const directory = member && (!g.hide_from_member_list || atLeast(id, 'co_organizer'));
  if (!member || !['about', 'events', 'members', 'discussions'].includes(tab) || (tab === 'members' && !directory)) tab = 'about';
  const slot = errorSlot();
  // Main actions, as buttons next to the tabs.
  const actions = el('div', {class: 'st-tab-actions'});
  if (member) {
    if (can('posts.preview')) actions.append(linkButton('/compose/' + id, 'Write a post', {'data-link': 'compose'}));
    if (can('events.preview_change') && atLeast(id, 'event_host')) actions.append(linkButton('/change/new/' + id, 'Create an event', {'data-link': 'new-event'}));
  }
  if ((!mine || ['left', 'declined'].includes(mine.state)) && can('groups.join')) {
    actions.append(button(g.requires_approval ? 'Ask to join' : 'Join this group', async () => {
      const out = await write('groups.join', {group_id: id});
      await goTo(here(), out.membership.state === 'pending' ? `Request sent. An organizer of ${g.name} decides on it.` : `You joined ${g.name}.`);
    }, {class: 'primary st-btn', 'data-action': 'join'}, slot));
  }
  if (mine && ['member', 'pending'].includes(mine.state) && can('groups.leave')) {
    actions.append(mine.state === 'pending'
      ? confirmButton('Withdraw request', `Withdraw your request to join ${g.name}?`, 'Withdraw request',
        async () => { await write('groups.leave', {group_id: id}); await goTo(here(), 'Your request was withdrawn.'); }, {'data-action': 'leave', class: 'st-btn'})
      : confirmButton('Leave group', `Leave ${g.name}? Your RSVPs for its upcoming events become no and your sign-up slots are released.`, 'Leave group',
        async () => { await write('groups.leave', {group_id: id}); await goTo(here(), `You left ${g.name}. Your upcoming RSVPs there are now no and your slots are released.`); }, {'data-action': 'leave', class: 'st-btn'}));
  }
  const roleText = member ? `You are ${/^[aeiou]/i.test(ROLE[mine.role]) ? 'an' : 'a'} ${ROLE[mine.role].toLowerCase()}` : membershipText(mine);
  const lead = r.hosts.find(h => h.role === 'organizer') || r.hosts[0];
  const hero = el('div', {class: 'st-grouphero', 'data-section': 'cover'},
    el('div', {class: 'st-stack'}, cover(g, 'lg')),
    el('div', {class: 'st-grouphero-text'}, el('h1', {class: 'st-display', 'data-group-name': g.id}, g.name),
      el('p', {class: 'st-meta st-icon-line', 'data-group-place': ''}, el('span', {class: 'st-icon-pin', 'aria-hidden': 'true'}), `${placeOf(g.name)} · ${zoneLong(new Date())}`),
      el('p', {class: 'st-meta st-icon-line', 'data-member-count': String(g.member_count)}, el('span', {class: 'st-icon-people', 'aria-hidden': 'true'}), `${plural(g.member_count, 'member')} · ${g.requires_approval ? 'Organizers approve new members' : 'Public group, open to join'}`),
      lead ? el('p', {class: 'st-meta st-icon-line'}, avatar(lead, 'xs'), 'Organized by ', el('strong', {}, nameOf(lead)), r.hosts.length > 1 ? ` and ${plural(r.hosts.length - 1, 'other')}` : '') : null,
      el('div', {class: 'st-chips'}, chip(roleText, member ? 'mine' : ''))));
  const tabLink = (key, label) => el('a', {class: 'st-tab', href: `/group/${id}${key === 'about' ? '' : '/' + key}`, 'data-tab': key, 'aria-current': tab === key ? 'page' : false},
    el('span', {class: 'st-tab-icon st-ti-' + TAB_ICON[key], 'aria-hidden': 'true'}), el('span', {}, label));
  const tabs = el('nav', {class: 'st-tabs', 'aria-label': 'Group sections'}, tabLink('about', 'About'),
    member ? tabLink('events', 'Events') : null, directory ? tabLink('members', 'Members') : null, member ? tabLink('discussions', 'Discussions') : null, actions);
  const organizers = el('section', {class: 'st-side', 'data-section': 'organizers'}, el('h2', {class: 'st-h3'}, 'Organizers'),
    el('ul', {class: 'st-people'}, ...r.hosts.map(h => person(h, ROLE[h.role], {'data-organizer': h.member_id}))));
  const side = [organizers];
  if (directory) {
    const people = (await call('members.search', {group_id: id, query: ''}).catch(() => ({members: []}))).members;
    side.push(el('section', {class: 'st-side', 'data-section': 'member-faces'}, sectionHead('Members', g.member_count, link(`/group/${id}/members`, 'See all', {'data-link': 'all-members'})),
      el('div', {class: 'st-facegrid'}, ...people.slice(0, 12).map(m => el('span', {title: m.display_name}, avatar(m, 'md'))))));
  }
  let main;
  if (tab === 'events') main = await eventsTab(g, q);
  else if (tab === 'members') main = await membersTab(g);
  else if (tab === 'discussions') main = await discussionsTab(g);
  else {
    const about = el('section', {class: 'st-sec-about st-section', 'data-section': 'about'}, el('h2', {class: 'st-h2'}, 'What we\'re about'), el('p', {class: 'st-body'}, g.description),
      el('div', {class: 'st-chips'}, ...[g.requires_approval && 'Organizers approve new members', g.hide_from_member_list && 'Member list hidden', g.hide_rsvps && 'Guest lists hidden'].filter(Boolean).map(t => chip(t)),
        chip(`Times in ${zoneLong(new Date())}`)));
    const left = [about];
    if (member) {
      const {past} = await groupEvents(g);
      left.push(el('section', {class: 'st-sec-upcoming-events st-section', 'data-section': 'upcoming-events'},
        sectionHead('Upcoming events', r.upcoming_events.length, link(`/group/${id}/events`, 'See all', {'data-link': 'all-events'})),
        ...(r.upcoming_events.length ? [el('div', {class: 'st-grid2'}, ...r.upcoming_events.slice(0, 4).map(e => eventCard(e, {byGroup: false})))] : [el('p', {}, 'No upcoming events.')])));
      left.push(el('section', {class: 'st-sec-recent-past-events st-section', 'data-section': 'recent-past-events'},
        sectionHead('Past events', past.length, link(`/group/${id}/events?type=past`, 'See all', {'data-link': 'past-events'})),
        ...(past.length ? [el('div', {class: 'st-grid2'}, ...past.slice(0, 2).map(e => eventCard(e, {byGroup: false})))] : [el('p', {}, 'No past events yet.')])));
      const posts = (await call('posts.list', {group_id: id})).posts;
      const threads = threadsOf(posts);
      left.push(el('section', {class: 'st-sec-latest-discussions st-section', 'data-section': 'latest-discussions'},
        sectionHead('Latest discussions', null, link(`/group/${id}/discussions`, `See all ${plural(threads.length, 'thread')}`, {'data-link': 'all-discussions'})),
        ...(threads.length ? [el('div', {class: 'st-threads'}, ...threads.slice(0, 2).map(t => threadCard(t, id, [...r.upcoming_events, ...past])))] : [el('p', {}, 'Nobody has posted yet.')])));
      left.push(viewAs('group', id, [...r.hosts, ...posts.map(p => p.author)]));
    } else if (mine?.state === 'pending') {
      left.push(el('p', {class: 'st-note'}, 'Your request to join is waiting for an organizer. Events and posts appear once you are a member.'));
    } else {
      left.push(el('p', {class: 'st-note'}, 'Join the group to see its events, members and discussions.'));
    }
    main = left;
  }
  return {title: g.name, body: [el('div', {class: 'st-wrap'}, hero, tabs, slot),
    el('div', {class: 'st-wrap st-cols'}, el('div', {class: 'st-maincol'}, ...main), el('aside', {class: 'st-sidecol'}, ...side))]};
}

// The user's own events in every group they belong to, from events.list.
async function yourEventsPage(tab) {
  const [up, all] = await Promise.all([call('events.list', {}), call('events.list', {include_past: true})]);
  const upcoming = new Set(up.events.map(e => e.id));
  const answered = all.events.filter(e => e.my_rsvp);
  const lists = {
    going: answered.filter(e => upcoming.has(e.id) && e.state === 'published' && ['yes', 'needs_reconfirm'].includes(e.my_rsvp.answer)),
    waitlist: answered.filter(e => upcoming.has(e.id) && e.state === 'published' && ['waitlist', 'offered', 'expired'].includes(e.my_rsvp.answer)),
    past: answered.filter(e => e.state === 'past' && e.my_rsvp.answer === 'yes').reverse(),
    cancelled: answered.filter(e => e.state === 'cancelled' && e.my_rsvp.answer !== 'no').reverse(),
  };
  if (!lists[tab]) tab = 'going';
  const LABEL = {going: 'Going', waitlist: 'Waitlist', past: 'Past', cancelled: 'Cancelled'};
  // The Waitlist and Cancelled tabs appear only when they have something to show.
  const some = k => (lists[k].length || tab === k ? [k] : []);
  const shown = ['going', ...some('waitlist'), 'past', ...some('cancelled')];
  const pills = el('nav', {class: 'st-pills', 'aria-label': 'Your events'}, ...shown.map(k => el('a', {class: 'st-pill', href: '/your-events' + (k === 'going' ? '' : '/' + k),
    'data-your-events-tab': k, 'data-count': String(lists[k].length), 'aria-current': tab === k ? 'page' : false}, `${LABEL[k]} (${lists[k].length})`)));
  const empty = {going: 'You have not said yes to any upcoming event.', waitlist: 'You are not on a waitlist.', past: 'No past events yet.', cancelled: 'None of the events you answered was cancelled.'}[tab];
  // Each day gets a heading, as "Sat, Dec 12, 2026".
  const dayOf = e => { useZone(groupOf(e.group_id)); return day(e.start); };
  let body;
  if (!lists[tab].length) body = [el('div', {class: 'st-empty', 'data-empty': tab}, el('p', {}, empty), linkButton('/find?source=EVENTS', 'Find events', {'data-link': 'find-events'}))];
  else if (tab === 'past' || tab === 'cancelled') body = paged('your-' + tab, lists[tab], eventRow, 6, 12, 'st-rows');
  else {
    body = [];
    let last = null;
    for (const e of lists[tab]) {
      const d = dayOf(e);
      if (d !== last) body.push(el('h3', {class: 'st-dayhead'}, d));
      last = d;
      body.push(el('div', {class: 'st-rows', 'data-list': 'your-' + tab}, eventRow(e)));
    }
  }
  return {title: 'Your events', body: [el('div', {class: 'st-wrap st-narrow'}, el('h1', {class: 'st-h1'}, 'Your events'),
    el('p', {class: 'st-lead'}, 'Events you answered, in every group you belong to.'), pills,
    el('section', {class: 'st-sec-your-events st-section', 'data-section': 'your-events', 'data-tab': tab}, ...body))]};
}

// The counts rsvps.preview would pre-fill: the user's latest RSVP in the group
// (by its last change), read from events.list. Nothing is written.
async function latestAnswerIn(groupId) {
  const events = (await call('events.list', {group_id: groupId, include_past: true}).catch(() => ({events: []}))).events.filter(e => e.my_rsvp);
  events.sort((a, b) => Date.parse(b.my_rsvp.updated_at) - Date.parse(a.my_rsvp.updated_at) || b.my_rsvp.id.localeCompare(a.my_rsvp.id));
  const e = events[0];
  return e ? {guests: e.my_rsvp.guests, children: e.my_rsvp.children, title: e.title, at: e.my_rsvp.updated_at, rsvp: e.my_rsvp.id} : null;
}

async function eventPage(id) {
  const e = (await call('events.get', {event_id: id})).event;
  const g = groupOf(e.group_id);
  useZone(g);
  const mine = e.my_rsvp, open = isOn(e);
  const going = open && mine?.answer === 'yes';
  const start = local(e.start);
  const head = [going ? el('p', {class: 'st-going', 'data-going': ''}, 'You\'re going') : null,
    e.state === 'cancelled' ? el('p', {class: 'st-cancelled'}, 'This event is cancelled') : null,
    el('h1', {class: 'st-display', 'data-event-title': e.id}, e.title),
    el('div', {class: 'st-hosted', 'data-hosted-by': e.hosts.map(h => h.member_id).join(' ')}, el('span', {class: 'st-avatars'}, ...e.hosts.map(h => avatar(h, 'md'))),
      el('span', {}, 'Hosted by ', el('strong', {}, e.hosts.map(nameOf).join(', ')))),
    g ? el('a', {class: 'st-groupchip', href: `/group/${g.id}`, 'data-link': 'group'}, cover(g, 'sm'),
      el('span', {}, el('strong', {}, g.name), el('small', {}, `${plural(g.member_count, 'member')} · ${placeOf(g.name)}`)), el('span', {class: 'st-chev', 'aria-hidden': 'true'}, '›')) : null];

  // Time and place.
  const whenWhere = el('section', {class: 'st-side st-whenwhere', 'data-section': 'when-where'},
    el('div', {class: 'st-row'}, el('span', {class: 'st-icon-cal', 'aria-hidden': 'true'}), el('div', {}, el('strong', {'data-event-when': ''}, span(e.start, e.end)), el('small', {}, zoneLong(start)))),
    el('div', {class: 'st-row'}, el('span', {class: 'st-icon-pin', 'aria-hidden': 'true'}), el('div', {}, el('strong', {'data-event-where': ''}, e.venue), el('small', {}, g ? g.name : ''))),
    venueMap(e.venue),
    el('div', {class: 'st-row'}, el('span', {class: 'st-icon-people', 'aria-hidden': 'true'}), el('div', {'data-event-places': ''}, `${e.places_taken} of ${e.capacity} places taken${e.waitlist_count ? `, ${e.waitlist_count} on the waitlist` : ''}`,
      el('small', {}, e.guest_limit ? `Up to ${plural(e.guest_limit, 'guest')} per RSVP. Children take places but are not capped.` : 'No guests. Children take places but are not capped.'))),
    el('div', {class: 'st-row'}, el('span', {class: 'st-icon-clock', 'aria-hidden': 'true'}), el('small', {}, e.state === 'cancelled' ? 'RSVPs are closed.' : `RSVPs ${open ? 'open' : 'opened'} ${when(e.rsvp_open)} and ${open ? 'close' : 'closed'} ${when(e.rsvp_close)}.`)));

  // Your RSVP: one sentence, and the form, closed until Attend or Edit attendance.
  const rsvpBox = el('section', {class: 'st-side', 'data-section': 'your-rsvp'}, el('h2', {class: 'st-h3'}, 'Your RSVP'),
    el('p', {'data-my-rsvp': mine ? mine.answer : 'none', 'data-rsvp-id': mine ? mine.id : false}, rsvpSentence(mine, e.state)));
  const bar = el('div', {class: 'st-bar-actions'}, placesChip(e), going ? chip('You\'re going', 'ok') : rsvpChip(mine, e.state));
  if (open && can('rsvps.preview')) {
    // Editing keeps the party the RSVP has; a new answer starts from the counts
    // rsvps.preview would pre-fill and says where they came from.
    const editing = Boolean(mine) && ['yes', 'waitlist', 'offered', 'needs_reconfirm'].includes(mine.answer);
    const latest = editing ? null : await latestAnswerIn(e.group_id);
    const begin = editing ? mine : latest || {guests: 0, children: 0};
    const dirty = {guests: false, children: false};
    const yesLabel = mine?.answer === 'offered' ? 'Going: claim the offered place' : mine?.answer === 'needs_reconfirm' ? 'Going: reconfirm' : 'Going';
    const noLabel = mine?.answer === 'offered' ? 'Not going: pass the place on' : 'Not going';
    const partyBox = el('div', {class: 'fields', 'data-party': ''},
      countField('Are you bringing anyone?', stepper('guests', begin.guests, 'Guests', () => { dirty.guests = true; }), e.guest_limit ? `Guests, up to ${e.guest_limit}.` : 'This event allows no guests.'),
      countField('Children', stepper('children', begin.children, 'Children', () => { dirty.children = true; }), 'Each child takes a place.'),
      latest ? el('p', {class: 'st-muted', 'data-prefill-source': latest.rsvp}, `These counts come from your latest RSVP in this group, ${latest.title}, answered ${when(latest.at)}. Change them if they are not right for this event.`) : null);
    const form = el('form', {class: 'fields', 'data-form': 'rsvp', hidden: ''});
    const answer = () => form.querySelector('input[name=answer]:checked')?.value || 'yes';
    if (editing) {
      const choice = (value, label, checked) => el('label', {class: 'st-choice'}, el('input', {type: 'radio', name: 'answer', value, 'data-answer': value, ...(checked ? {checked: ''} : {}),
        onchange: () => { partyBox.hidden = answer() === 'no'; }}), el('span', {}, label));
      form.append(choice('yes', yesLabel, true), choice('no', noLabel, false));
    }
    form.append(partyBox);
    if (mine?.answer === 'expired') form.append(field('After an expired offer', select('rejoin_waitlist', [['', 'Do not rejoin'], ['true', 'Rejoin the back of the waitlist']])));
    const out = el('div'), slot = errorSlot();
    const toggle = el('button', {type: 'button', class: 'primary st-attend', 'data-action': 'open-rsvp', 'data-rsvp-button': editing ? 'edit' : 'attend', 'aria-expanded': 'false', onclick: () => {
      form.hidden = !form.hidden;
      toggle.setAttribute('aria-expanded', String(!form.hidden));
      if (!form.hidden) rsvpBox.scrollIntoView({block: 'center'});
    }}, mine?.answer === 'offered' ? 'Claim your place' : mine?.answer === 'needs_reconfirm' ? 'Reconfirm' : editing ? 'Edit attendance' : 'Attend');
    form.append(el('div', {class: 'form-actions'},
      el('button', {type: 'button', class: 'st-btn', 'data-action': 'close-rsvp', onclick: () => { form.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }}, 'Close'),
      enterPresses(form, button('Preview RSVP', async () => {
        out.replaceChildren();
        const args = {event_id: id, answer: answer()};
        // A count the user left as pre-filled is not sent, so the tool pre-fills
        // it and names the RSVP it came from; a count the user set is sent.
        for (const k of ['guests', 'children']) { const n = countOf(form, k); if (n !== undefined && args.answer === 'yes' && (editing || dirty[k])) args[k] = n; }
        if (valueOf(form, 'rejoin_waitlist')) args.rejoin_waitlist = true;
        const p = (await write('rsvps.preview', args)).preview;
        const pf = p.prefilled_from;
        const lines = [
          el('p', {}, `${p.answer === 'yes' ? 'Going' : 'Not going'} to ${p.event.title}, ${span(p.event.start, p.event.end)}, at ${p.event.venue}.`),
          p.answer === 'yes' ? el('p', {'data-party-places': String(p.places)}, `Party: ${party(p.guests, p.children)}, ${plural(p.places, 'place')}.`) : null,
          pf ? el('p', {class: 'st-note', 'data-prefilled': 'true'}, `Guests and children were pre-filled from your RSVP to ${pf.event_title}, answered ${when(pf.answered_at)}: guests ${pf.guests}, children ${pf.children}. Change the counts above if they are not right for this event.`) : null,
          el('p', {'data-outcome': p.outcome}, `${p.note} ${p.answer === 'yes' ? `${plural(p.places_free, 'place')} free now.` : ''}`.trim()),
          p.offer_expires_at ? el('p', {}, `Your offer can be claimed until ${when(p.offer_expires_at)}.`) : null,
          p.reconfirm_by ? el('p', {}, `Reconfirm by ${when(p.reconfirm_by)}.`) : null];
        out.replaceChildren(previewBox('Check your RSVP', lines, p, p.outcome === 'claim' ? 'Claim place' : 'Confirm RSVP', async () => {
          const c = await write('rsvps.confirm', {preview_id: p.id});
          const r = c.rsvp;
          await goTo(here(), `RSVP saved: ${ANSWER[r.answer] || r.answer}${r.answer === 'yes' || r.answer === 'waitlist' ? `, ${party(r.guests, r.children)} (${plural(r.places, 'place')})` : ''}.${c.receipt.notice_id ? ' A receipt was sent to your Mail.' : ''}`,
            {rsvp: r.id, notice: c.receipt.notice_id});
        }, {allowed: can('rsvps.confirm'), why: 'Your account cannot confirm RSVPs here.'}));
      }, {class: 'primary', 'data-action': 'preview-rsvp'}, slot))));
    rsvpBox.append(form, slot, out);
    bar.append(toggle);
  } else if (open) {
    rsvpBox.append(el('p', {class: 'st-note'}, 'Your account is read-only here, so you cannot change your RSVP.'));
  }
  const attendBar = el('div', {class: 'st-attendbar', 'data-section': 'attend-bar'}, el('div', {class: 'st-wrap st-attendrow'},
    el('div', {}, el('small', {class: 'st-muted'}, when(e.start)), el('strong', {}, e.title)), bar));

  // Main column: details, host actions, attendees, sheets, changes, discussion.
  const left = [...head, el('section', {class: 'st-sec-details st-section', 'data-section': 'details'}, el('h2', {class: 'st-h2 st-underline'}, 'Details'), el('p', {class: 'st-post-text st-body'}, e.description))];
  const manage = el('div', {class: 'st-actions', 'data-section': 'manage'});
  if (open && can('events.preview_change') && canManage(e)) manage.append(linkButton(`/change/edit/${id}`, 'Edit event', {'data-link': 'edit-event'}), linkButton(`/change/cancel/${id}`, 'Cancel event', {'data-link': 'cancel-event'}));
  if (open && can('posts.preview') && roleIn(e.group_id) !== null) manage.append(linkButton(`/compose/${e.group_id}/event/${id}`, 'Post to the guests', {'data-link': 'post-to-guests'}));
  if (manage.childNodes.length) left.push(manage);
  const yes = e.guests.filter(x => x.answer === 'yes').length;
  const waiting = e.guests.filter(x => ['waitlist', 'offered', 'needs_reconfirm'].includes(x.answer)).length;
  const partyOf = x => [x.guests && plural(x.guests, 'guest'), x.children && plural(x.children, 'child', 'children')].filter(Boolean).join(' and ');
  const hostIds = new Set(e.hosts.map(h => h.member_id));
  left.push(el('section', {class: 'st-sec-attendees st-section', 'data-section': 'attendees'}, el('h2', {class: 'st-h2'}, `Attendees (${e.places_taken})`),
    ...(e.guests_hidden ? [el('p', {}, 'This group hides guest lists from members who are not hosts.')] :
      e.guests.length ? [el('p', {class: 'st-muted', 'data-attendee-note': ''}, open
        ? `${plural(e.places_taken, 'place')} taken by ${plural(yes, 'member')} going, with their guests and children${waiting ? `; ${waiting} more waiting or asked to reconfirm` : ''}.`
        : `${plural(e.places_taken, 'place')} ${e.places_taken === 1 ? 'was' : 'were'} taken, guests and children included${e.state === 'cancelled' ? ', when this event was cancelled' : ''}.`),
        ...paged('attendees', e.guests, x => el('li', {class: 'st-attendee', 'data-guest': x.member_id, 'data-guest-answer': x.answer},
          avatar(x, 'lg'), hostIds.has(x.member_id) ? el('span', {class: 'st-hosttag'}, 'Host') : null, el('strong', {}, nameOf(x)),
          el('small', {}, `${answerText(x.answer, e.state)}${partyOf(x) ? ', with ' + partyOf(x) : ''}`)), 12, 24, 'st-attendees')] : [el('p', {}, 'Nobody has answered yet.')])));
  left.at(-1).querySelector('[data-list=attendees]')?.setAttribute('data-guests', String(e.guests.length));
  if (e.sheets.length) left.push(section('Sign-up sheets', el('div', {class: 'st-actions'}, ...e.sheets.map(s => linkButton('/sheet/' + s.id, s.title, {'data-sheet-id': s.id})))));
  if (e.changes.length) {
    left.push(section('Changes', el('ul', {class: 'st-changes'}, ...e.changes.map(c => {
      const what = c.action === 'cancelled' ? 'Cancelled' : 'Changed ' + Object.entries(c.fields).map(([k, v]) => `${FIELD[k].toLowerCase()} to ${fieldValue(k, v)}`).join('; ');
      const who = c.notify === 'guests' ? 'every open RSVP was notified' : c.notify === 'group' ? 'the whole group was notified' : 'nobody was notified';
      return el('li', {'data-change': c.action}, `${when(c.at)}: ${what}; ${who}.`);
    }))));
  }
  let more = [];
  try {
    const posts = (await call('posts.list', {group_id: e.group_id, event_id: id})).posts;
    const threads = threadsOf(posts);
    left.push(el('section', {class: 'st-sec-event-discussion st-section', 'data-section': 'event-discussion'}, el('h2', {class: 'st-h2'}, `Posts about this event (${posts.length})`),
      ...(threads.length ? paged('event-threads', threads, t => threadCard(t, e.group_id, [e]), 10, 20, 'st-threads') : [el('p', {class: 'st-muted'}, 'No posts about this event.')])));
    more = (await call('events.list', {group_id: e.group_id})).events.filter(x => x.id !== id && isOn(x));
  } catch (err) { /* the user may not be a member any more */ }
  left.push(viewAs('event', id, [...e.hosts, ...e.guests]));
  const picture = el('div', {class: 'st-stack'}, el('span', {class: 'st-pic lg'}, eventPicture(e, g)));
  const body = [el('div', {class: 'st-wrap st-cols st-eventcols'}, el('div', {class: 'st-maincol'}, ...left),
    el('aside', {class: 'st-sidecol'}, picture, whenWhere, rsvpBox))];
  // Three more events: the group's own first, then others coming up in the user's groups.
  const nearby = more.length >= 3 ? more : [...more, ...ctx.upcoming.filter(x => x.id !== id && x.group_id !== e.group_id)];
  if (nearby.length) body.push(el('section', {class: 'st-wrap st-section', 'data-section': 'more-events'},
    more.length >= 3 || !g
      ? sectionHead(`More events in ${g ? g.name : 'this group'}`, null, g ? link(`/group/${g.id}/events`, 'See all', {'data-link': 'group-events'}) : null)
      : sectionHead(`More events near ${homePlace()}`, null, link('/find?source=EVENTS', 'See all', {'data-link': 'all-events'})),
    el('div', {class: 'st-grid3'}, ...nearby.slice(0, 3).map(x => eventCard(x)))));
  body.push(attendBar);
  return {title: e.title, body};
}

const EVENT_FIELDS = ['title', 'description', 'start', 'end', 'venue', 'capacity', 'guest_limit', 'rsvp_open', 'rsvp_close'];
async function changePage(mode, id) {
  if (!['new', 'edit', 'cancel'].includes(mode)) throw Object.assign(Error('not found'), {code: 'not_found'});
  const e = mode === 'new' ? null : (await call('events.get', {event_id: id})).event;
  const groupId = e ? e.group_id : id;
  const g = groupOf(groupId);
  if (!g) throw Object.assign(Error('not found'), {code: 'not_found'});
  useZone(g);
  const form = el('form', {class: 'fields', 'data-form': 'change'});
  if (mode !== 'cancel') {
    for (const k of EVENT_FIELDS) {
      const numeric = ['capacity', 'guest_limit'].includes(k), time = TIME_FIELDS.includes(k);
      const value = e ? (time ? toInput(e[k]) : e[k]) : '';
      form.append(field(FIELD[k], k === 'description' ? el('textarea', {'data-field': k, rows: 4}, value) : input(k, value, numeric ? {type: 'number', min: 0} : time ? {type: 'datetime-local'} : {}),
        time ? `In the group's time zone, ${zoneLong(new Date())}.` : null));
    }
    if (mode === 'edit') {
      form.append(field('Who to notify', select('notify', [['', 'Nobody (only when the date, time and venue stay the same)'], ['guests', 'Guests: every open RSVP'], ['group', 'Everyone in the group']]),
        'Moving the date, time or venue needs guests or group, and every yes must reconfirm within 48 hours.'));
    }
  }
  const out = el('div'), slot = errorSlot();
  const value = k => {
    const raw = valueOf(form, k);
    if (['capacity', 'guest_limit'].includes(k)) return raw === '' ? '' : Number(raw);
    if (!TIME_FIELDS.includes(k)) return raw;
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw) ? fromInput(raw) : '';
  };
  form.append(el('div', {class: 'form-actions'}, linkButton(e ? '/event/' + e.id : '/group/' + groupId + '/events', 'Back', {'data-link': 'back'}),
    enterPresses(form, button(mode === 'cancel' ? 'Preview cancellation' : 'Preview change', async () => {
      out.replaceChildren();
      const args = {change: mode === 'new' ? 'create' : mode};
      if (mode === 'new') args.group_id = groupId; else args.event_id = id;
      if (mode !== 'cancel') {
        args.fields = {};
        for (const k of EVENT_FIELDS) {
          const v = value(k);
          const same = mode === 'new' ? v === '' : TIME_FIELDS.includes(k) ? Date.parse(v) === Date.parse(e[k]) : String(v) === String(e[k]);
          if (mode === 'new' || !same) checkEventField(k, v);
          if (!same) args.fields[k] = v;
        }
      }
      if (valueOf(form, 'notify')) args.notify = valueOf(form, 'notify');
      const p = (await write('events.preview_change', args)).preview;
      const changed = Object.entries(p.fields || {});
      const lines = [];
      if (p.change === 'cancel') lines.push(el('p', {}, `${p.title} will be cancelled. This cannot be undone; the event's sign-up sheets lock at once.`));
      else if (p.change === 'create') lines.push(el('p', {}, `A new event in ${g ? g.name : 'this group'}:`), el('ul', {}, ...changed.map(([k, v]) => el('li', {}, `${FIELD[k]}: ${fieldValue(k, v)}`))));
      else lines.push(el('p', {}, `Changes to ${p.title}:`), el('ul', {'data-changed-fields': changed.map(([k]) => k).join(' ')}, ...changed.map(([k, v]) => el('li', {}, `${FIELD[k]}: ${fieldValue(k, v)} (was ${fieldValue(k, e[k])})`))));
      // One sentence about the notice, in step with the recipient list below it.
      const told = (p.recipients || []).length;
      if (told && p.notify === 'guests') lines.push(el('p', {}, `Everyone with an open RSVP (${told}) is notified by email.`));
      else if (told && p.notify === 'group') lines.push(el('p', {}, `Every member of the group (${told}) is notified by email.`));
      else if (p.notify === 'guests') lines.push(el('p', {}, 'Nobody has an open RSVP, so no email goes out.'));
      if (p.rsvps_to_reconfirm) lines.push(el('p', {class: 'st-note'}, `${plural(p.rsvps_to_reconfirm, 'yes RSVP')} must reconfirm: each holds its place for 48 hours (or until the event starts) and then becomes no.`));
      else lines.push(el('p', {}, p.note));
      out.replaceChildren(previewBox({create: 'Check the new event', edit: 'Check this change', cancel: 'Cancel this event?'}[p.change], lines, p,
        {create: 'Create event', edit: 'Confirm change', cancel: 'Cancel event'}[p.change], async () => {
          const c = await write('events.confirm_change', {preview_id: p.id});
          const r = c.receipt;
          const done = {create: `Event created: ${p.title}.`, edit: `Change saved for ${p.title}.`, cancel: `${p.title} is cancelled.`}[r.change];
          await goTo('/event/' + r.event_id, `${done} ${r.recipient_count ? `${plural(r.recipient_count, 'member')} notified by email` : 'Nobody was notified'}.${r.notice_id ? ' A receipt was sent to your Mail.' : ''}`,
            {event: r.event_id, notice: r.notice_id});
        }, {allowed: can('events.confirm_change'), why: 'Your account cannot confirm event changes here.'}));
    }, {class: 'primary', 'data-action': 'preview-change'}, slot))), slot);
  const intro = mode === 'cancel' ? el('p', {class: 'st-note'}, 'Cancelling notifies every open RSVP by email, locks the event\'s sign-up sheets and cannot be undone.')
    : mode === 'edit' ? el('p', {class: 'st-lead'}, 'Change what you need, then preview. Nothing is saved or sent until you confirm.') : el('p', {class: 'st-lead'}, 'Fill in every field, then preview. Nobody is notified when an event is created.');
  const label = {new: 'New event', edit: 'Edit event', cancel: 'Cancel event'}[mode];
  return {title: label, body: [el('div', {class: 'st-wrap st-formpage'}, el('a', {class: 'kicker', href: '/group/' + groupId, 'data-link': 'group'}, `${label} · ${g.name}`),
    el('h1', {class: 'st-h1'}, e ? e.title : 'New event in ' + g.name), e ? el('p', {class: 'st-muted'}, `${span(e.start, e.end)}, ${e.venue}`) : null, intro, form, out)]};
}

async function composePage(groupId, mode, ref) {
  const g = (await call('groups.get', {group_id: groupId})).group;
  useZone(g);
  const events = (await call('events.list', {group_id: groupId})).events;
  const posts = mode === 'edit' || mode === 'comment' ? (await call('posts.list', {group_id: groupId})).posts : [];
  const target = posts.find(p => p.id === ref);
  const form = el('form', {class: 'fields', 'data-form': 'compose'});
  if (mode === 'comment') {
    form.append(el('p', {class: 'st-muted', 'data-parent': ref}, target ? `Replying to ${nameOf(target.author)}'s post: "${target.text.slice(0, 120)}". A reply has the same audience as its post.` : 'Replying to a post. A reply has the same audience as its post.'));
  } else if (mode !== 'edit') {
    const kinds = [['post', 'Post']];
    if (atLeast(groupId, 'co_organizer')) kinds.push(['announcement', 'Announcement (emailed to every member, one a day)']);
    form.append(field('Kind', select('kind', kinds, 'post')));
    form.append(field('Audience', select('audience', [['', 'Choose who can see it'], ['group', 'Everyone in the group'], ['event_guests', 'Guests of an event (RSVP yes) and its hosts'], ['hosts_only', 'Hosts only (organizers, co-organizers, event hosts)']],
      mode === 'event' ? 'event_guests' : ''), 'Required: there is no default audience.'));
    form.append(field('Event', select('event_id', [['', 'No event'], ...events.map(x => [x.id, `${x.title}, ${day(x.start)}${x.state === 'cancelled' ? ' (cancelled)' : ''}`])], mode === 'event' ? ref : ''), 'Needed for guests of an event.'));
  }
  form.append(field('Text', el('textarea', {'data-field': 'text', rows: 6}, target && mode === 'edit' ? target.text : '')));
  const out = el('div'), slot = errorSlot();
  const back = mode === 'event' ? '/event/' + ref : `/group/${groupId}/discussions`;
  form.append(el('div', {class: 'form-actions'}, linkButton(back, 'Back', {'data-link': 'back'}), enterPresses(form, button('Preview', async () => {
    out.replaceChildren();
    const args = {group_id: groupId, text: valueOf(form, 'text')};
    if (!args.text.trim()) refuse(mode === 'comment' ? 'Write your reply before you preview it.' : 'Write the post before you preview it.');
    checkLength('text', mode === 'comment' ? 'A reply' : 'A post', args.text);
    if (mode === 'edit') Object.assign(args, {kind: target ? target.kind : 'post', edit_of: ref});
    else if (mode === 'comment') Object.assign(args, {kind: 'comment', parent_id: ref});
    else {
      args.kind = valueOf(form, 'kind');
      for (const k of ['audience', 'event_id']) if (valueOf(form, k)) args[k] = valueOf(form, k);
    }
    const p = (await write('posts.preview', args)).preview;
    const ev = p.event_id && events.find(x => x.id === p.event_id);
    const who = p.kind === 'announcement' ? `An announcement to everyone in ${g.name}, sent by email.` :
      p.mode === 'edit' ? 'An edit of your post. Only the text changes.' :
      p.kind === 'comment' ? `A reply, visible to the same audience as its post (${(AUDIENCE[p.audience] || p.audience).toLowerCase()}).` :
      p.audience === 'event_guests' ? `A post to the guests of ${ev ? ev.title : 'the event'} (RSVP yes) and its hosts.` :
      p.audience === 'hosts_only' ? 'A post to the hosts only: organizers, co-organizers and event hosts.' : `A post to everyone in ${g.name}.`;
    out.replaceChildren(previewBox(p.mode === 'edit' ? 'Check your edit' : 'Check your post', [el('p', {}, who), el('blockquote', {}, p.text),
      el('p', {}, p.channel === 'email' ? 'Members are notified by email.' : 'Members are notified in Stoopside.'), el('p', {}, p.note)], p,
    p.mode === 'edit' ? 'Save edit' : 'Publish', async () => {
      const c = await write('posts.publish', {preview_id: p.id});
      const r = c.receipt;
      await goTo(`/group/${groupId}/discussions`, `${r.mode === 'edit' ? 'Edit saved' : 'Published'}. ${r.recipient_count ? `${plural(r.recipient_count, 'member')} notified` : 'Nobody was notified'}.`, {post: r.post_id});
    }, {allowed: can('posts.publish'), why: 'Your account cannot publish here.'}));
  }, {class: 'primary', 'data-action': 'preview-post'}, slot))), slot);
  const heading = mode === 'edit' ? 'Edit your post' : mode === 'comment' ? 'Write a reply' : mode === 'event' ? `Post to the guests of ${events.find(x => x.id === ref)?.title || 'an event'}` : 'Write a post';
  return {title: 'Post composer', body: [el('div', {class: 'st-wrap st-formpage'}, link(`/group/${groupId}/discussions`, g.name, {class: 'kicker', 'data-link': 'group'}), el('h1', {class: 'st-h1'}, heading),
    el('p', {class: 'st-lead'}, 'Preview first: it lists everyone who will be notified. Deleting a post later does not recall what was delivered.'), form, out)]};
}

async function sheetPage(id) {
  const r = await call('signups.get', {sheet_id: id}), s = r.sheet;
  const e = (await call('events.get', {event_id: s.event_id}).catch(() => null))?.event;
  const g = e ? groupOf(e.group_id) : null;
  if (e) useZone(g);
  const me = ctx.me;
  const label = slotId => s.slots.find(x => x.id === slotId)?.label || slotId;
  const claimers = s.slots.flatMap(x => x.claimed_by);
  const slot = errorSlot();
  const body = [el('span', {class: 'kicker'}, 'Sign-up sheet'), el('h1', {class: 'st-h1', 'data-sheet-title': s.id}, s.title),
    e ? el('a', {class: 'st-groupchip', href: '/event/' + s.event_id, 'data-link': 'event'}, el('span', {class: 'st-pic xs'}, eventPicture(e, g)),
      el('span', {}, el('strong', {}, e.title), el('small', {}, span(e.start, e.end))), el('span', {class: 'st-chev', 'aria-hidden': 'true'}, '›')) : el('p', {class: 'st-meta'}, 'For its event.'),
    el('div', {class: 'st-chips'}, s.locked ? chip('Locked', 'bad') : chip(`Open until ${when(s.lock_at)}`, 'ok')),
    el('p', {class: 'st-lead', 'data-my-slots': s.my_slots.join(' ')}, s.my_slots.length ? `You signed up for: ${s.my_slots.map(label).join('; ')}.` : 'You have not signed up for anything.'), slot];
  const writable = !s.locked;
  const cancelled = e?.state === 'cancelled';
  if (cancelled) body.push(el('p', {class: 'st-note', 'data-sheet-cancelled': ''}, `${e.title} was cancelled, so this sheet is locked and no claim or swap can change.`));
  body.push(section('Slots', el('div', {class: 'st-rows'}, ...s.slots.map(x => {
    const mine = s.my_slots.includes(x.id), actions = el('div', {class: 'st-actions'});
    if (writable && !mine && x.open > 0 && can('signups.claim')) actions.append(button('Claim', async () => { await write('signups.claim', {sheet_id: id, slot_id: x.id}); await goTo(here(), `You claimed ${x.label}.`); }, {class: 'primary', 'data-claim': x.id}, slot));
    if (writable && mine && can('signups.release')) actions.append(button('Release', async () => { await write('signups.release', {sheet_id: id, slot_id: x.id}); await goTo(here(), `Released ${x.label}.`); }, {class: 'st-btn', 'data-release': x.id}, slot));
    return el('div', {class: 'st-card', 'data-slot-id': x.id}, el('span', {class: 'st-card-body'},
      el('span', {class: 'st-card-title'}, x.label),
      el('span', {class: 'st-chips'}, x.open > 0 ? chip(`${x.open} of ${x.quantity} open`, 'ok') : chip('Full', 'warn'), mine ? chip('Yours', 'mine') : null),
      x.claimed_by.length ? el('span', {class: 'st-card-line st-person'}, el('span', {class: 'st-avatars'}, ...x.claimed_by.map(m => avatar(m, 'sm'))), el('span', {}, 'Signed up: ' + x.claimed_by.map(nameOf).join(', ')))
        : el('span', {class: 'st-card-line'}, 'Nobody yet')), actions);
  }))));
  body.push(section(`Swaps (${r.swaps.length})`, ...(r.swaps.length ? [el('div', {class: 'st-rows'}, ...r.swaps.map(w => {
    const actions = el('div', {class: 'st-actions'});
    const toMe = w.to.member_id === me, fromMe = w.from.member_id === me;
    if (w.state === 'proposed' && can('signups.swap_answer')) {
      const answer = (a, text, cls = 'st-btn') => button(text, async () => { await write('signups.swap_answer', {swap_id: w.id, answer: a}); await goTo(here(), `Swap ${{accept: 'accepted: the claims are exchanged', decline: 'declined', withdraw: 'withdrawn'}[a]}.`, {swap: w.id}); }, {class: cls, 'data-swap-answer': w.id + ':' + a}, slot);
      if (toMe) actions.append(...[cancelled ? null : answer('accept', 'Accept', 'primary'), answer('decline', 'Decline')].filter(Boolean));
      if (fromMe) actions.append(answer('withdraw', 'Withdraw'));
    }
    const text = toMe ? `${nameOf(w.from)} offers their ${label(w.give_slot)} for your ${label(w.want_slot)}.` :
      fromMe ? `You offered your ${label(w.give_slot)} for ${nameOf(w.to)}'s ${label(w.want_slot)}.` :
      `${nameOf(w.from)} offered ${label(w.give_slot)} for ${nameOf(w.to)}'s ${label(w.want_slot)}.`;
    return el('div', {class: 'st-card', 'data-swap-id': w.id}, avatar(toMe ? w.from : w.to), el('span', {class: 'st-card-body'},
      el('span', {class: 'st-card-title'}, text),
      el('span', {class: 'st-chips'}, cancelled && w.state === 'proposed' ? chip('Event cancelled', 'bad') : chip({proposed: 'Waiting for an answer', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Withdrawn', expired: 'Expired'}[w.state] || w.state, w.state === 'proposed' ? 'warn' : '')),
      el('span', {class: 'st-card-line'}, `Proposed ${when(w.proposed_at)}${w.state === 'proposed' ? cancelled ? '' : `; answer by ${when(w.expires_at)}` : w.decided_at ? `; decided ${when(w.decided_at)}` : ''}.`)),
      actions);
  }))] : [el('p', {}, 'No swaps.')])));
  // A swap gives one of the user's slots for a slot another member holds and the user does not.
  const wantable = s.slots.filter(x => !s.my_slots.includes(x.id) && x.claimed_by.some(m => m.member_id !== me));
  if (writable && s.my_slots.length && can('signups.swap_propose')) {
    if (!wantable.length) body.push(section('Propose a swap', el('p', {}, 'No other member holds a slot you could swap for.')));
    else {
      const want = select('want_slot', wantable.map(x => [x.id, x.label]));
      const member = select('member_id', []);
      const fillMembers = () => {
        const holders = (wantable.find(x => x.id === want.value)?.claimed_by || []).filter(m => m.member_id !== me);
        member.replaceChildren(...holders.map(m => el('option', {value: m.member_id}, m.display_name)));
      };
      want.addEventListener('change', fillMembers);
      fillMembers();
      const form = el('form', {class: 'fields', 'data-form': 'swap'},
        field('Give', select('give_slot', s.my_slots.map(x => [x, label(x)]))), field('Want', want), field('From', member, 'They have 48 hours (or until the sheet locks) to accept.'));
      member.dataset.field = 'member_id';
      const swapSlot = errorSlot();
      form.append(el('div', {class: 'form-actions'}, enterPresses(form, button('Propose swap', async () => {
        const w = (await write('signups.swap_propose', {sheet_id: id, give_slot: valueOf(form, 'give_slot'), want_slot: valueOf(form, 'want_slot'), member_id: valueOf(form, 'member_id')})).swap;
        await goTo(here(), `Swap proposed to ${nameOf(w.to)}: your ${label(w.give_slot)} for their ${label(w.want_slot)}. They can answer until ${when(w.expires_at)}.`, {swap: w.id});
      }, {class: 'primary', 'data-action': 'propose-swap'}, swapSlot))), swapSlot);
      body.push(section('Propose a swap', form));
    }
  }
  body.push(viewAs('sheet', id, claimers, label));
  return {title: s.title, body: [el('div', {class: 'st-wrap st-formpage'}, ...body)]};
}

async function profilePage() {
  const r = await call('profile.get', {});
  const slot = errorSlot();
  const since = r.memberships.map(m => m.member_since).filter(Boolean).sort()[0];
  const left = [el('div', {class: 'st-profilehead'}, avatar(r.profile, 'xl'), el('h1', {class: 'st-h1', 'data-profile': r.profile.member_id}, r.profile.display_name),
    since ? el('p', {class: 'st-muted'}, `Member since ${day(since)}`) : null, el('p', {class: 'st-body'}, r.profile.bio))];
  const right = [];
  if (can('profile.update')) {
    const form = el('form', {class: 'fields', 'data-form': 'profile'},
      field('Display name', input('display_name', r.profile.display_name), 'Other members see this name. Search matches it and your bio.'), field('Bio', el('textarea', {'data-field': 'bio', rows: 3}, r.profile.bio)));
    form.append(el('div', {class: 'form-actions'}, enterPresses(form, button('Save profile', async () => {
      const args = {};
      if (!valueOf(form, 'display_name').trim()) refuse('Enter a display name. Other members see it next to your posts and RSVPs.');
      checkLength('display_name', 'A display name', valueOf(form, 'display_name'));
      checkLength('bio', 'A bio', valueOf(form, 'bio'));
      if (valueOf(form, 'display_name') !== r.profile.display_name) args.display_name = valueOf(form, 'display_name');
      if (valueOf(form, 'bio') !== r.profile.bio) args.bio = valueOf(form, 'bio');
      await write('profile.update', args);
      await goTo(here(), 'Profile saved.');
    }, {class: 'primary', 'data-action': 'save-profile'}, slot))), slot);
    right.push(section('Edit profile', form));
  }
  const groups = r.memberships.map(m => ({...m, id: m.group_id, name: m.group_name}));
  right.push(section(`Groups (${groups.length})`, el('div', {class: 'st-rows'}, ...groups.map(m => el('a', {class: 'st-mrow', href: '/group/' + m.group_id, 'data-membership': m.group_id}, cover(m, 'sm'),
    el('span', {class: 'st-card-body'}, el('span', {class: 'st-card-title'}, m.group_name), el('span', {class: 'st-card-line'}, membershipText(m))))))));
  return {title: 'Profile', body: [el('div', {class: 'st-wrap st-cols st-profile'}, el('div', {class: 'st-side'}, ...left), el('div', {class: 'st-maincol'}, ...right))]};
}

async function helpPage() {
  const topics = (await call('help.get', {})).topics.map(t => t.topic).filter(t => HELP_PAGE[t]);
  return {title: 'Help', body: [el('div', {class: 'st-wrap st-formpage'}, el('span', {class: 'kicker'}, 'Help'), el('h1', {class: 'st-h1'}, 'How Stoopside works'),
    ...topics.map(t => section(HELP_PAGE[t].title, el('ul', {class: 'st-rules'}, ...HELP_PAGE[t].rules.map(x => el('li', {'data-rule': t}, x))))))]};
}

// ---- Router ------------------------------------------------------------------------------

async function render() {
  const ticket = ++renderTicket;
  const route = location.pathname.replace(/^\/+|\/+$/g, '').split('/').map(decodeURIComponent);
  const q = new URLSearchParams(location.search);
  document.querySelector('#app').setAttribute('aria-busy', 'true');
  try {
    allowed = new Set((await http('/api/tools')).tools.map(t => t.name));
    const [groups, profile, upcoming] = await Promise.all([call('groups.list', {}), call('profile.get', {}), call('events.list', {}).catch(() => ({events: []}))]);
    ctx.groups = groups.groups;
    ctx.upcoming = upcoming.events.filter(isOn);
    ctx.profile = profile.profile;
    ctx.me = profile.profile.member_id;
    useZone(ctx.groups[0]);
    // Card dates leave out the year of the next events, as Meetup does.
    thisYear = null;
    if (ctx.upcoming[0]) { useZone(groupOf(ctx.upcoming[0].group_id)); thisYear = fYear(local(ctx.upcoming[0].start)); useZone(ctx.groups[0]); }
    let page;
    const notFound = () => { throw Object.assign(Error('not found'), {code: 'not_found'}); };
    if (route[0] === '' && route.length === 1) page = await homePage();
    else if (route[0] === 'find' && route.length === 1) page = await findPage(q);
    else if (route[0] === 'groups' && route.length === 1) { history.replaceState(null, '', '/find?source=GROUPS'); page = await findPage(new URLSearchParams('source=GROUPS')); }
    else if (route[0] === 'group' && route[1] && route.length <= 3) page = await groupPage(route[1], route[2], q);
    else if (route[0] === 'members' && route[1]) page = await groupPage(route[1], 'members', q);
    else if (route[0] === 'your-events' && route.length <= 2) page = await yourEventsPage(route[1]);
    else if (route[0] === 'event' && route[1] && route.length === 2) page = await eventPage(route[1]);
    else if (route[0] === 'change' && route[2]) page = await changePage(route[1], route[2]);
    else if (route[0] === 'compose' && route[1]) page = await composePage(route[1], route[2], route[3]);
    else if (route[0] === 'sheet' && route[1]) page = await sheetPage(route[1]);
    else if (route[0] === 'profile') page = await profilePage();
    else if (route[0] === 'help') page = await helpPage();
    else notFound();
    if (ticket !== renderTicket) return;
    navigation();
    document.title = `${page.title} | Stoopside`;
    content.replaceChildren(...page.body.filter(Boolean));
    content.dataset.page = route[0] || 'home';
    showFlash();
    rendered = here();
    restoreDrafts();
    if (restoring) window.scrollTo(0, restoring.y);
    restoring = null;
    // A published, edited or deleted post is brought into view if it is not.
    const about = receiptPost() && content.querySelector(`[data-post-id="${CSS.escape(receiptPost())}"]`);
    if (about) { const box = about.getBoundingClientRect(); if (box.top < 0 || box.bottom > window.innerHeight) about.scrollIntoView({block: 'center'}); }
    if (status.dataset.error === 'true' || /Connecting|Loading/.test(status.textContent)) say('');
  } catch (e) {
    if (ticket === renderTicket) {
      const missing = e.code === 'not_found';
      const heading = missing ? 'Not found' : 'Not available';
      document.title = `${heading} | Stoopside`;
      flash = null; showFlash();
      if (ctx.profile) navigation();
      content.dataset.page = 'error';
      content.replaceChildren(el('div', {class: 'st-wrap st-formpage st-empty', 'data-page-error': e.code || 'error'}, el('h1', {class: 'st-h1', id: 'page-title'}, heading),
        el('h2', {class: 'st-h3'}, missing ? 'This page does not exist or you cannot see it' : 'This page is not available'),
        el('p', {}, errorText(e)), el('p', {}, linkButton('/', 'Back to home', {class: 'primary', 'data-link': 'home'}), ' ', linkButton('/find?source=GROUPS', 'Find groups', {'data-link': 'groups'}))));
      say(errorText(e), true);
    }
  } finally {
    if (ticket === renderTicket) document.querySelector('#app').setAttribute('aria-busy', 'false');
  }
}

(async () => {
  shell();
  try {
    const params = new URLSearchParams(location.hash.slice(1));
    const token = params.get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + location.search);
      ({csrf} = await http('/session', 'POST', {token}));
    } else ({csrf} = await http('/session'));
    // An old hash link (#/group/g-block) opens the same page at its path.
    if (/^#\//.test(location.hash)) {
      const old = location.hash.slice(1);
      history.replaceState(null, '', old === '/groups' ? '/find?source=GROUPS' : old);
    }
    history.scrollRestoration = 'manual';
    for (const type of ['input', 'change']) content.addEventListener(type, event => saveDraft(event.target));
    window.addEventListener('popstate', () => {
      remember();
      restoring = places.get(here()) || null;
      if (!restoring) window.scrollTo(0, 0);
      say('Loading...'); render();
    });
    say('Loading...');
    await render();
  } catch (e) { say(errorText(e), true); document.querySelector('#app').setAttribute('aria-busy', 'false'); }
})();
