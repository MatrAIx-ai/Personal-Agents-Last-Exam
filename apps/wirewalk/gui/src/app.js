// Wirewalk business page: the public feed, search, post pages, public profiles and this reader's
// private bookmarks. The layout follows a microblog's desktop web page: navigation on the left, one
// timeline column in the centre, search and facts about the feed on the right; on phones a single
// column with a bottom navigation bar. Every record comes from Wirewalk's Agent tools through the
// shared Web Host (runtime/web/server.cjs); nothing from the dataset is embedded here. Pictures are
// real photographs from Wikimedia Commons (collected by dev/collect-pictures.cjs, credited on the Picture
// credits page), served by the Host from the package as same-origin files and shown as <img> elements. The open page follows changes made elsewhere (another window, the assistant) by itself, as the Lyra
// reference App does. The page's styles are one constructed stylesheet (see the end of this file),
// which the Host's content policy allows; style attributes and <style> elements are refused.
import {el} from '/shared/client.js';

const T = {
  feed: 'wirewalk.feed.list', search: 'wirewalk.search', post: 'wirewalk.post.get', thread: 'wirewalk.thread.get',
  account: 'wirewalk.account.get', bookmarks: 'wirewalk.bookmarks.list',
  add: 'wirewalk.bookmarks.add', remove: 'wirewalk.bookmarks.remove'
};
const PAGE = 20;
const KINDS = {original: 'Original post', reply: 'Reply', quote: 'Quote', repost: 'Repost'};
const FILTERS = ['q', 'author', 'kind', 'since', 'until'];
const HANDLE = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/, DATE = /^\d{4}-\d{2}-\d{2}$/;
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), clock = '', busy = false, lastSearch = '', feedTotal = 0;
// The version returned by the first read that rendered the current view. Bookmark writes send it
// unchanged; the state version is global, so a change made anywhere since then (another window, the
// assistant) is reported as a conflict instead of being overwritten. "Show more" never replaces it.
let viewVersion = null;
const pending = new Map(); // unchanged write -> request ID, so a retry after a lost response cannot repeat it
const authors = new Map(); // handles seen so far, offered in the author filter
let more = {key: '', pages: 1}; // pages shown on the current list, kept when the list is read again
let filtersOpen = null; // {route, open}: the reader's own opening or closing of the search filters

// ---------- formatting: every time in the reader's account zone ----------
// Wirewalk's tools return no time zone for the reader (account.get reads public accounts); the
// evaluation dataset declares America/Los_Angeles for its reader (data/evaluation/dataset.json). Every
// time is shown there, whatever offset the post was published with and whatever zone the browser is
// in, as "Oct 10, 2026, 9:07 PM PDT".
const ACCOUNT_ZONE = 'America/Los_Angeles';
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const dated = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric'});
const wall = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'});
const fields = (format, t) => Object.fromEntries(format.formatToParts(t).map(p => [p.type, p.value]));
function when(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = fields(zoned, t);
  return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName;
}
// A date without a time (an account's join date): its calendar date in the account zone, "Oct 1, 2019".
function day(iso) { const t = Date.parse(iso || ''); return Number.isNaN(t) ? '' : dated.format(t); }
const timeEl = iso => el('time', {datetime: iso}, when(iso));
// A time as X writes it in lists, measured from Wirewalk's clock (the as_of of the last read), never the
// browser's: "now", "12m" or "3h" within a day, then the calendar date in the account zone ("Oct 5", or
// "Mar 25, 2025" in an earlier year). The full time in the account zone is the tooltip; the post page
// and Bookmarks show it in full.
const monthDay = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, month: 'short', day: 'numeric'});
function ago(iso) {
  const t = Date.parse(iso || ''), now = Date.parse(clock || '');
  if (Number.isNaN(t)) return '';
  if (Number.isNaN(now) || t > now) return when(iso);
  const seconds = Math.floor((now - t) / 1000);
  if (seconds < 60) return 'now';
  if (seconds < 3600) return Math.floor(seconds / 60) + 'm';
  if (seconds < 86400) return Math.floor(seconds / 3600) + 'h';
  return fields(dated, t).year === fields(dated, now).year ? monthDay.format(t) : dated.format(t);
}
const agoEl = iso => el('time', {datetime: iso, title: when(iso)}, ago(iso));
// A wall-clock time on a calendar day in the account zone, with the zone's offset on that day: the
// search filters' day bounds ("2026-10-10", "23:59:59" -> "2026-10-10T23:59:59-07:00").
function zonedTime(date, time) {
  const [y, m, d] = date.split('-').map(Number), [h, mi, sec] = time.split(':').map(Number), local = Date.UTC(y, m - 1, d, h, mi, sec);
  let t = local;
  for (let i = 0; i < 2; i++) { // the offset at the guess; twice settles a guess across a DST change
    const p = fields(wall, t);
    t = local - (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t);
  }
  const off = Math.round((local - t) / 60000), abs = Math.abs(off), two = n => String(n).padStart(2, '0');
  return date + 'T' + time + (off < 0 ? '-' : '+') + two(Math.floor(abs / 60)) + ':' + two(abs % 60);
}
const count = n => Number(n).toLocaleString('en-US');
const plural = (n, one, many) => count(n) + ' ' + (n === 1 ? one : many);

// ---------- Host connection ----------
async function request(url, method = 'GET', value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error('The connection to Wirewalk dropped before it answered.'), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {code: 'http_' + r.status});
  return out;
}
const MESSAGES = {
  stale_version: 'Something changed since this page last read Wirewalk (for example in another window or by the assistant), so nothing was saved. The page now shows the latest; try again.',
  permission_denied: 'This account can read Wirewalk but cannot add or remove bookmarks.'
};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status});
  return r;
}
// A read made while rendering a view. The first read of a render fixes the version its writes send.
// A busy Wirewalk: the Host turns an MCP call that took longer than 6 seconds ("MCP request timed out") or that
// met another write's lock ("App is locked; retry later") into HTTP 400. A read changes nothing, so it is asked
// again, twice at most, after 0.4 and 1.2 seconds. Writes are not asked again here: each keeps its request ID
// and its own retry (see bookmark()). When the retries are used up, the page says so and offers Retry.
const BUSY = /MCP request timed out|App is locked; retry later/;
const busyError = error => error.code === 'http_400' && BUSY.test(error.message);
const pause = ms => new Promise(done => setTimeout(done, ms));
async function again(read) {
  for (let attempt = 0; ; attempt++) {
    try { return await read(); }
    catch (error) { if (attempt === 2 || !busyError(error)) throw error; await pause(attempt ? 1200 : 400); }
  }
}
const ask = (name, args = {}) => again(() => call(name, args));
// A read made for a place the reader has since left (a later click, Back, Retry) draws nothing: once it answers, it
// throws "overtaken", which refresh() drops, so no view paints a stale list, header or navigation after its reads.
function current(ctx) { if (ctx.mine !== ticket) throw Object.assign(Error('A later navigation took over.'), {code: 'overtaken'}); }
async function read(ctx, name, args = {}) {
  const r = await ask(name, args);
  current(ctx);
  ctx.version ??= r.version;
  if (r.as_of) clock = r.as_of;
  return r;
}
const can = name => tools.has(name);
const readOnly = () => !can(T.add) && !can(T.remove);
function learn(p) {
  authors.set(p.author.id, p.author.display_name);
  for (const s of [p.parent, p.quoted, p.source]) if (s) authors.set(s.author_id, s.author_name);
}

// ---------- routing: #/<view>/<argument>/<post> (the Host refuses query strings) ----------
// A third segment opens that post's page over the list it was opened from; the back arrow returns there.
// An address that names no Wirewalk page (#/nonsense, or one that cannot be decoded) is "stray": the page
// replaces it with Home's address, so Home is shown with Home highlighted, and says so.
function route() {
  let segments = [], stray = false;
  try { segments = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); } catch { stray = true; }
  const [view, arg, sel] = segments;
  if (view && !Object.hasOwn(VIEWS, view)) stray = true; // own names only: not #/constructor
  return stray ? {view: 'feed', arg: '', sel: '', stray: true} : {view: view || 'feed', arg: arg || '', sel: sel || ''};
}
const hashOf = (view, arg = '', sel = '') => '#/' + [view, arg, sel].map(encodeURIComponent).join('/').replace(/\/+$/, '');
function go(view, arg = '', sel = '') {
  const hash = hashOf(view, arg, sel);
  if (location.hash === hash) refresh(); else location.hash = hash;
}
const onPost = r => !!r.sel || r.view === 'post';
// Where a post in this view leads: from a list, its page over that list; from a post page, its own page.
const postLink = (r, id) => onPost(r) ? hashOf('post', id) : hashOf(r.view, r.arg, id);
// Each history entry records how many steps into this tab it is and, once the reader clicks away from
// it, the scroll position, so the back arrow steps back like the browser's and going back restores the
// place in a list, while a new navigation starts at the top.
const back = r => () => { if (history.state?.depth > 0) history.back(); else if (r.sel) go(r.view, r.arg); else go('feed'); };
let depth = 0;
history.scrollRestoration = 'manual';
root.addEventListener('click', () => history.replaceState({...history.state, depth, scroll: scrollY}, ''), true);
window.addEventListener('hashchange', () => {
  if (history.state) depth = history.state.depth || 0;
  else history.replaceState({depth: ++depth}, '');
  refresh();
});
// A link to the page already open (a profile's own posts, the post page's time) reads it again, as a
// browser does for a link to the current address, instead of doing nothing.
root.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#/"]');
  if (a && !e.defaultPrevented && new URL(a.href).hash === location.hash) { e.preventDefault(); refresh(); }
});
// Search terms and filters travel in the route, so a reload or a shared link reopens the same search.
function searchParams(arg) { const p = new URLSearchParams(arg); return Object.fromEntries(FILTERS.filter(k => p.get(k)).map(k => [k, p.get(k)])); }
function submitSearch(f) {
  const clean = {};
  for (const k of FILTERS) {
    let v = String(f[k] || '').trim();
    if (k === 'author') {
      v = v.replace(/^@/, '');
      const named = [...authors].find(([, name]) => name.toLowerCase() === v.toLowerCase()); // a display name picked from suggestions
      if (named) v = named[0];
    }
    if (v) clean[k] = v;
  }
  go('search', new URLSearchParams(clean).toString());
}

// ---------- layout: navigation | timeline column | search and feed facts ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status', 'data-tone': 'quiet'}, 'Connecting…');
const nav = el('nav', {class: 'ww-nav', 'aria-label': 'Wirewalk navigation'});
const me = el('div', {class: 'ww-me'});
const head = el('header', {class: 'ww-head'});
const notes = el('div', {class: 'ww-notes'});
const list = el('div', {class: 'ww-body', id: 'records'});
const refreshButton = el('button', {type: 'button', class: 'ww-refresh', 'data-action': 'refresh', onclick: () => refresh()}, 'Refresh');
const searchForm = (input, extra) => el('form', {class: 'ww-search' + (extra ? ' ' + extra : ''), role: 'search', onsubmit: e => {
  e.preventDefault();
  const r = route();
  submitSearch({...(r.view === 'search' ? searchParams(r.arg) : {}), q: input.value});
}}, el('span', {class: 'ww-ico search', 'aria-hidden': 'true'}), input);
const query = placeholder => el('input', {type: 'search', name: 'query', placeholder, 'aria-label': 'Search Wirewalk', autocomplete: 'off'});
const sideSearch = query('Search Wirewalk'), headSearch = query('Search posts, link titles and image descriptions');
const sideForm = searchForm(sideSearch, 'side'), headForm = searchForm(headSearch, 'head');
const about = el('section', {class: 'ww-box', 'aria-labelledby': 'about-title'});
// More panels under the feed facts, as X stacks panels in its right column: on Home and search the reader's
// latest bookmarks, and on Home, search, a post and Bookmarks the accounts whose posts the page shows (where X
// lists accounts). Both come from reads the page already makes; nothing is ranked or suggested. A profile has
// neither: its list is one account's own.
const recent = el('section', {class: 'ww-box', 'aria-labelledby': 'recent-title', 'data-panel': 'bookmarks'});
const people = el('section', {class: 'ww-box', 'aria-labelledby': 'people-title', 'data-panel': 'people'});
const dialog = el('dialog', {class: 'ww-dialog', 'aria-label': 'Confirm'});
// A short footer under the list, at every width: the photographs' authors and licences are on the Picture credits page,
// and the side column, which links there too, is hidden at 1023 px and less.
const foot = el('footer', {class: 'ww-foot'}, el('a', {href: hashOf('credits'), 'data-action': 'credits'}, 'Picture credits'),
  el('span', {}, ' · photographs from Wikimedia Commons'));
// Two blocks across the window, as on X: the navigation column on the left, and the timeline with its
// side column on the right; the space left over is shared between them.
root.replaceChildren(el('div', {class: 'ww-shell'},
  el('header', {class: 'ww-left'}, el('div', {class: 'ww-left-in'},
    el('h1', {class: 'ww-brand'}, el('a', {href: '#/feed', onclick: e => { e.preventDefault(); go('feed'); }},
      el('span', {class: 'ww-mark', 'aria-hidden': 'true'}, 'W'), el('span', {class: 'ww-wordmark'}, 'Wirewalk'))),
    nav, me)),
  el('div', {class: 'ww-center'}, el('div', {class: 'ww-center-in'},
    el('main', {class: 'ww-main'}, head, notes, list, foot),
    el('aside', {class: 'ww-side', 'aria-label': 'Search and about this feed'}, sideForm, about, recent, people)))),
status, dialog);

function say(text, tone = 'done') { status.textContent = text; status.dataset.tone = tone; delete status.dataset.error; delete status.dataset.code; }
function fail(error) { status.textContent = busyError(error) ? 'Wirewalk is busy and did not answer after three tries.' : error.message; status.dataset.tone = 'error'; status.dataset.error = 'true'; status.dataset.code = error.code || 'error'; }
function loading(on) {
  root.setAttribute('aria-busy', String(on));
  for (const b of root.querySelectorAll('[data-action=bookmark],[data-action=unbookmark],[data-action=more]')) b.disabled = on;
}
// The sticky header over the centre column: a back arrow where X has one, the title and a count. At phone width
// it is X's slim top bar: on Home your account on the left and Wirewalk's mark in the middle, with the title and
// count in a row below (where X has its timeline tabs); on Bookmarks a back arrow, as X has there on phones only.
function header({title, sub, back: onBack, search, home, phoneBack}) {
  head.classList.toggle('home', !!home);
  head.replaceChildren(...[
    home ? el('span', {class: 'ww-head-me'}, initials('your-account', 'Your account', 'small')) : null,
    home ? el('span', {class: 'ww-head-mark ww-mark', 'aria-hidden': 'true'}, 'W') : null,
    onBack ? el('button', {type: 'button', class: 'ww-back' + (phoneBack ? ' phone' : ''), 'data-action': 'back', 'aria-label': 'Back', title: 'Back', onclick: onBack}, el('span', {'aria-hidden': 'true'}, '←')) : null,
    search ? headForm : el('div', {class: 'ww-titles'}, el('h2', {class: 'section-title'}, title), sub || null),
    refreshButton].filter(Boolean));
}
const subtitle = (...content) => el('p', {class: 'ww-sub'}, ...content);

// ---------- frame: navigation, your account, the read-only note and the feed facts ----------
function navigation(r) {
  const item = (view, arg, text, icon) => el('a', {href: hashOf(view, arg), class: 'ww-nav-item', 'aria-current': r.view === view && !r.sel ? 'page' : false,
    onclick: e => { e.preventDefault(); go(view, arg); }}, el('span', {class: 'ww-ico ' + icon, 'aria-hidden': 'true'}, icon === 'star' ? '★' : ''),
  el('span', {class: 'ww-nav-label'}, text));
  nav.replaceChildren(item('feed', '', 'Home', 'home'), item('search', lastSearch, 'Search', 'search'), item('bookmarks', '', 'Bookmarks', 'star'));
}
// A navigation shows the new place at once (its navigation item, its header and a loading note) while
// the reads run, so no list stays under a navigation item it does not belong to. A fresh read of the same
// place keeps the page as it is. From here until a list is drawn no place's list is on screen (lastKey is
// empty), so the next navigation, even back to the place last drawn, shows its own place at once too, whether
// this one's reads are still running or have failed.
const ARRIVING = {feed: 'Home', bookmarks: 'Bookmarks', account: 'Profile', post: 'Post', credits: 'Picture credits'};
function arriving(r) {
  lastKey = '';
  if (r.view === 'search') lastSearch = r.arg;
  navigation(r);
  sides(r);
  people.replaceChildren(); // the last place's accounts; showPeople() fills it once this list is drawn
  notes.querySelector('.ww-trouble')?.remove(); // a failed read of the last place
  if (r.view === 'search' && !r.sel) { headSearch.value = searchParams(r.arg).q || ''; header({search: true}); }
  else header({title: ARRIVING[onPost(r) ? 'post' : r.view], back: onPost(r) || ['account', 'bookmarks'].includes(r.view) ? back(r) : null,
    home: r.view === 'feed' && !r.sel, phoneBack: r.view === 'bookmarks' && !r.sel});
  list.replaceChildren(el('div', {class: 'ww-loading'}, el('span', {class: 'ww-spinner', 'aria-hidden': 'true'}), 'Loading…'));
}
// Which side panels a place shows; set on arrival too, so a place whose reads fail shows none of the last place's.
function sides(r) {
  sideForm.hidden = r.view === 'search' && !r.sel; // the search page has the box in its header
  const lists = (r.view === 'feed' || r.view === 'search') && !r.sel;
  recent.hidden = !lists;
  people.hidden = !(lists || onPost(r) || r.view === 'bookmarks');
  return lists;
}
function frame(r, marks) {
  const saved = marks.length;
  navigation(r);
  // Wirewalk's tools do not return the reader's own name or handle, so the account row shows what they do return.
  me.replaceChildren(initials('your-account', 'Your account', ''),
    el('span', {class: 'ww-me-text'}, el('strong', {}, 'Your account'), el('span', {}, plural(saved, 'private bookmark', 'private bookmarks'))));
  notes.replaceChildren(...readOnly() ? [el('p', {class: 'ww-note', 'data-state': 'read-only'}, 'Read-only access: this account can read Wirewalk but cannot add or remove bookmarks.')] : []);
  const fact = (term, value) => [el('dt', {}, term), el('dd', {}, value)];
  about.replaceChildren(el('h2', {id: 'about-title'}, 'About this feed'),
    el('p', {}, 'Home lists every public post on Wirewalk, newest first. Nothing is ranked or suggested.'),
    el('dl', {}, ...fact('Public posts', count(feedTotal)), ...fact('As of', timeEl(clock)), ...fact('Your bookmarks', count(saved) + ', visible only to you')),
    el('p', {class: 'ww-fine'}, 'Times are in Pacific Time (PDT or PST), your account’s time zone, not your device’s.'),
    el('p', {class: 'ww-fine'}, 'Pictures are photographs from Wikimedia Commons that only stand in for the originals. ', el('a', {href: hashOf('credits'), 'data-action': 'credits'}, 'Picture credits')));
  if (!sides(r)) return;
  const line = (id, name, text, href) => el('a', {class: 'ww-mini', href}, face(id, name, 'mini'),
    el('span', {class: 'ww-mini-text'}, el('strong', {}, name), el('span', {}, text)));
  recent.replaceChildren(el('h2', {id: 'recent-title'}, 'Recently bookmarked'),
    ...marks.slice(0, 3).map(b => { const src = b.post.kind === 'repost' ? b.post.source : null;
      return line(src ? src.author_id : b.post.author.id, src ? src.author_name : b.post.author.display_name, (src ? src.text : b.post.text) || KINDS[b.post.kind], hashOf('post', b.post.id)); }),
    saved ? el('a', {class: 'ww-more-link', href: hashOf('bookmarks')}, 'Show all ' + plural(saved, 'bookmark', 'bookmarks'))
      : el('p', {class: 'ww-fine'}, 'No bookmarks yet. Use ☆ on a post to keep it here.'));
}
// The accounts whose posts the list shows, in the order they first appear (filled once the list is drawn).
function showPeople(r) {
  const seen = new Map();
  for (const a of list.querySelectorAll('[data-post-id] .ww-line .post-name, [data-post-id] .ww-focal-head .post-name')) {
    const id = decodeURIComponent(a.getAttribute('href').split('/').pop());
    if (!seen.has(id)) seen.set(id, a.textContent);
  }
  people.replaceChildren(el('h2', {id: 'people-title'}, 'On this page'),
    ...[...seen].slice(0, 4).map(([id, name]) => el('a', {class: 'ww-mini', href: hashOf('account', id)}, face(id, name, 'mini'),
      el('span', {class: 'ww-mini-text'}, el('strong', {}, name), el('span', {}, '@' + id)))),
    seen.size ? el('p', {class: 'ww-fine'}, plural(seen.size, 'account', 'accounts') + (onPost(r) ? ' in this conversation' : ' in this list')) : el('p', {class: 'ww-fine'}, 'No posts in this list.'));
}

// ---------- post cells ----------
function empty(title, ...text) { return el('div', {class: 'ww-empty'}, el('h3', {}, title), ...text.map(t => el('p', {}, t))); }
// What the page shows when Wirewalk did not answer: the reason and Retry, in place of the list (or above it, when
// the list on screen is still the one asked for).
const trouble = error => el('div', {class: 'ww-empty ww-trouble', 'data-state': 'error'}, el('h3', {}, 'Wirewalk did not answer'),
  el('p', {}, busyError(error) ? 'Wirewalk is busy: it did not answer after three tries.' : error.message),
  el('button', {type: 'button', class: 'ww-retry', 'data-action': 'retry', onclick: () => refresh()}, 'Retry'));
// Pictures: no profile photo is readable over the Agent connection, so the page shows photographs that only
// stand in for what the original shows (dev/collect-pictures.cjs writes gui/public/img, with credits.json):
// an organization's avatar is a photograph of an object or place, a person's avatar is their initials (the
// people are invented, so there is no photograph of them), every profile has a banner photograph and every
// link card a photograph chosen by its topic, not taken from the linked page. A post image is the post's own
// catalogued file (assets/). img/index.json says which pictures exist, so the page never asks for a missing
// file; the reader's own row shows initials, as X shows a placeholder for an account with no photo.
let art = {avatars: {}, banners: {}, media: {}, links: {}};
const SIZES = {'': 40, mini: 20, large: 134};
// When the open view is drawn again (a change made elsewhere, a write, Refresh), its pictures are reused
// rather than fetched again (the Host serves files without caching), so they do not flash.
let reuse = null;
function picture(src, attrs) {
  const node = reuse?.get(src)?.pop() || el('img', {src, loading: 'lazy', decoding: 'async'});
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
// Initials on a colour from a fixed set of classes (no style attributes): the colour follows the id.
const initialsOf = name => (name.match(/[\p{L}\p{N}]+/gu) || ['?']).filter(w => w[0] !== '@').slice(0, 2).map(w => w[0].toUpperCase()).join('');
const shade = text => { let h = 0; for (const c of text) h = (h * 31 + c.codePointAt(0)) >>> 0; return 'tone-' + (h % 6); };
function initials(id, name, size) {
  return el('span', {class: ['ww-avatar', 'initials', shade(id), size].filter(Boolean).join(' '), role: 'img', 'aria-label': name}, el('span', {'aria-hidden': 'true'}, initialsOf(name)));
}
function face(id, name, size = '') {
  const px = SIZES[size];
  return art.avatars[id] ? picture('/img/' + art.avatars[id], {class: ['ww-avatar', size].filter(Boolean).join(' '), alt: name + ' (photograph)', width: px, height: px})
    : initials(id, name, size);
}
// A round avatar; it links to the profile.
const avatar = (name, id, size = '') => size === 'large' ? face(id, name, size) : el('a', {class: 'ww-avatar-link', href: hashOf('account', id), tabindex: '-1'}, face(id, name, size));
const profileLink = (id, name) => el('a', {class: 'ww-name post-name', href: hashOf('account', id), 'data-action': 'profile'}, name);
// Name and handle on one line; when the line is short, the handle gives way before the name.
const who = (name, handle) => el('span', {class: 'ww-who'}, name, el('span', {class: 'ww-handle'}, '@' + handle));
const replying = parent => el('p', {class: 'ww-replying'}, 'Replying to ', el('a', {href: hashOf('account', parent.author_id)}, '@' + parent.author_id));
const context = (symbol, text, state) => el('p', {class: 'ww-context', ...(state ? {'data-state': state} : {})},
  el('span', {class: 'ww-context-icon', 'aria-hidden': 'true'}, symbol), el('span', {}, text));
// A quoted or reposted post, as a bordered card. In a cell the card is a link to the post; on the post
// page it carries an explicit button.
function quoteCard(s, open) {
  const body = [el('span', {class: 'ww-quote-head'}, face(s.author_id, s.author_name, 'mini'),
    who(el('strong', {}, s.author_name), s.author_id), el('span', {'aria-hidden': 'true'}, '·'), agoEl(s.published_at)),
  s.text ? el('span', {class: 'ww-quote-text'}, s.text) : el('span', {class: 'ww-quote-text ww-muted'}, KINDS[s.kind])];
  if (!open) return el('a', {class: 'ww-quote', href: hashOf('post', s.id), 'data-embed': s.id}, ...body);
  return el('div', {class: 'ww-quote', 'data-embed': s.id}, ...body,
    el('button', {type: 'button', class: 'ww-open', 'data-open': s.id, onclick: () => go('post', s.id)}, open));
}
// Link cards and images. A link card shows its picture (see Pictures above). Wirewalk's links are on the
// reserved .example domain and lead nowhere, so a click on a card copies its address and says why it is
// not opened, instead of opening an empty page. A post image is its catalogued file, with its description
// as the alt text and a caption.
const NOT_OPENED = ' Wirewalk’s links are on the reserved .example domain, so they are not opened.';
function attachments(p) {
  return [...p.links.map(l => el('button', {type: 'button', class: 'ww-card', 'data-link': l.url, 'data-action': 'copy-card', title: 'Copy the link address',
      onclick: () => copyAddress(l.url, 'Link address copied.' + NOT_OPENED)},
      art.links[l.url] ? el('span', {class: 'ww-card-thumb'}, picture('/img/' + art.links[l.url].file, {class: 'ww-card-art', alt: 'Photograph standing in for the link picture of “' + l.title + '” (not from the linked page)', width: 256, height: 256}))
        : el('span', {class: 'ww-card-thumb', 'aria-hidden': 'true'}, '⎘'),
      el('span', {class: 'ww-card-body'}, el('span', {class: 'ww-card-site'}, l.url.replace(/^https:\/\//, '').split('/')[0]),
        el('strong', {}, l.title), el('span', {class: 'ww-card-text'}, l.description)))),
    ...p.media.map(m => el('figure', {class: 'ww-media', 'data-media': m.asset_id}, art.media[m.asset_id]
      ? picture(art.media[m.asset_id].src, {class: 'ww-media-art', alt: m.alt_text, width: art.media[m.asset_id].width, height: art.media[m.asset_id].height}) : null,
      el('figcaption', {}, el('span', {class: 'ww-media-label'}, 'Image description'), ' ', m.alt_text)))];
}
function toggle(p) {
  if (!(p.bookmarked ? can(T.remove) : can(T.add))) return null;
  return el('button', {type: 'button', class: 'ww-toggle', 'data-action': p.bookmarked ? 'unbookmark' : 'bookmark', 'aria-pressed': String(p.bookmarked),
    'aria-label': 'Bookmark post by ' + p.author.display_name, title: p.bookmarked ? 'Remove bookmark' : 'Bookmark',
    onclick: () => p.bookmarked ? confirmRemove(p) : bookmark(p)}, p.bookmarked ? '★' : '☆');
}
const STATS = [['replies', 'reply', 'replies'], ['reposts', 'repost', 'reposts'], ['quotes', 'quote', 'quotes']];
// Reply, repost and quote counts, then the bookmark toggle on the right. Wirewalk's tools only read and
// bookmark, so the counts are not buttons.
function actionRow(p) {
  return el('div', {class: 'ww-actions'}, ...STATS.map(([k, one, many]) => el('span', {class: 'ww-stat', 'data-stat': k, title: plural(p.counts[k], one, many)},
    el('span', {class: 'ww-ico ' + k, 'aria-hidden': 'true'}, k === 'reposts' ? '↻' : k === 'quotes' ? '❝' : ''),
    el('span', {'aria-hidden': 'true'}, p.counts[k] ? count(p.counts[k]) : ''), el('span', {class: 'ww-sr'}, plural(p.counts[k], one, many)))),
  el('span', {class: 'ww-gap'}), toggle(p));
}
// A post cell. The time is the post's link; a click anywhere else on the cell that is not a control
// follows it too.
function cell(p, r, {note, chain} = {}) {
  learn(p);
  const src = p.kind === 'repost' ? p.source : null; // a repost shows the post it shares
  const name = src ? src.author_name : p.author.display_name, handle = src ? src.author_id : p.author.id;
  const href = postLink(r, p.id);
  return el('article', {class: 'ww-post' + (chain ? ' chain' : ''), 'data-post-id': p.id, onclick: e => {
    if (e.target.closest('a,button') || String(getSelection() || '')) return;
    if (location.hash === href) refresh(); else location.hash = href;
  }},
    note ? context('★', note, 'saved') : null,
    src ? context('↻', [p.author.display_name + ' reposted · ', agoEl(p.published_at)], 'reposted') : null,
    el('div', {class: 'ww-row'},
      el('div', {class: 'ww-gutter'}, avatar(name, handle)),
      el('div', {class: 'ww-content'},
        el('div', {class: 'ww-line'}, who(profileLink(handle, name), handle),
          el('span', {class: 'ww-dot', 'aria-hidden': 'true'}, '·'), el('a', {class: 'ww-time', href}, agoEl(src ? src.published_at : p.published_at))),
        p.parent ? replying(p.parent) : null,
        src ? el('div', {class: 'ww-text post-text'}, src.text || KINDS[src.kind]) : p.text ? el('div', {class: 'ww-text post-text'}, p.text) : null,
        p.quoted ? quoteCard(p.quoted) : null,
        ...attachments(p),
        actionRow(p))));
}

// ---------- the post page ----------
function related(label, title, items, render) {
  return items.length ? el('section', {class: 'ww-related', 'aria-label': label}, el('h3', {}, title + ' (' + items.length + ')'), ...items.map(render)) : null;
}
const quoteRef = s => el('a', {class: 'ww-ref', href: hashOf('post', s.id), 'data-ref': s.id},
  face(s.author_id, s.author_name),
  el('span', {class: 'ww-content'}, el('span', {class: 'ww-line'}, who(el('strong', {}, s.author_name), s.author_id),
    el('span', {'aria-hidden': 'true'}, '·'), agoEl(s.published_at)), el('span', {class: 'ww-text'}, s.text || KINDS[s.kind])));
const reposter = x => el('a', {class: 'ww-ref', href: hashOf('account', x.account_id), 'data-account': x.account_id},
  face(x.account_id, x.display_name),
  el('span', {class: 'ww-content'}, el('strong', {}, x.display_name), el('span', {class: 'ww-handle'}, '@' + x.account_id + ' · reposted ', agoEl(x.published_at))));
// The focal post: larger text, the full time line, counts and the bookmark control.
function focal(p, sections, chained) {
  const src = p.kind === 'repost' ? p.source : null;
  const stats = STATS.filter(([k]) => p.counts[k]).map(([k, one, many]) => {
    const n = p.counts[k], target = sections[k], label = [el('strong', {}, count(n)), ' ', (n === 1 ? one : many).replace(/^./, c => c.toUpperCase())];
    return target ? el('button', {type: 'button', class: 'ww-count', 'data-stat': k, onclick: () => target.scrollIntoView({block: 'start'})}, ...label)
      : el('span', {class: 'ww-count', 'data-stat': k}, ...label);
  });
  let control = null;
  if (p.bookmarked ? can(T.remove) : can(T.add)) control = el('button', {type: 'button', class: 'ww-bookmark', 'data-action': p.bookmarked ? 'unbookmark' : 'bookmark',
    'aria-pressed': String(p.bookmarked), title: p.bookmarked ? 'Remove bookmark' : 'Bookmark this post', onclick: () => p.bookmarked ? confirmRemove(p) : bookmark(p)},
  el('span', {'aria-hidden': 'true'}, p.bookmarked ? '★' : '☆'), p.bookmarked ? 'Bookmarked' : 'Bookmark');
  return el('article', {class: 'ww-focal' + (chained ? ' chained' : ''), 'data-post-id': p.id, 'aria-label': 'Post by ' + p.author.display_name},
    src ? context('↻', p.author.display_name + ' reposted', 'reposted') : null,
    el('div', {class: 'ww-focal-head'}, avatar(p.author.display_name, p.author.id),
      el('div', {class: 'ww-content'}, profileLink(p.author.id, p.author.display_name),
        el('span', {class: 'ww-handle'}, '@' + p.author.id + (p.author.kind === 'organization' ? ' · Organization' : '')))),
    p.parent ? replying(p.parent) : null,
    p.text ? el('div', {class: 'ww-focal-text post-text'}, p.text) : null,
    src ? quoteCard(src, 'Open original post') : null,
    p.quoted ? quoteCard(p.quoted, 'Open quoted post') : null,
    ...attachments(p),
    el('p', {class: 'ww-stamp'}, el('a', {href: hashOf('post', p.id)}, timeEl(p.published_at)), el('span', {'aria-hidden': 'true'}, ' · '),
      el('span', {'data-field': 'kind'}, KINDS[p.kind])),
    // The post's stable link is the address of "Copy link", never printed: its last part is the post's ID.
    el('p', {class: 'ww-permalink'}, el('a', {href: p.link, 'data-action': 'copy-link', onclick: e => { e.preventDefault(); copyLink(p.link); }}, 'Copy link to post')),
    stats.length ? el('div', {class: 'ww-counts'}, ...stats) : null,
    el('div', {class: 'ww-bar'}, el('span', {class: 'ww-saved', 'data-state': 'bookmark'}, p.bookmarked ? ['Saved ', timeEl(p.saved_at)] : 'Not bookmarked'), control));
}
// The post page: the posts it replies to (root first, joined by a thread line), the post, the replies
// below it, then the posts quoting it and who reposted it.
async function showPost(ctx, r) {
  const id = r.sel || r.arg;
  const t = await read(ctx, T.thread, {id});
  const {post: p} = await read(ctx, T.post, {id});
  learn(p);
  header({title: 'Post', back: back(r)});
  // A repost's conversation is its source's; that one opens from "Open original post".
  const own = t.focus_id === p.id;
  const before = own ? t.posts.filter(x => x.relation === 'ancestor') : [], after = own ? t.posts.filter(x => x.relation === 'reply') : [];
  const sections = {
    replies: after.length ? el('section', {class: 'ww-replies', 'aria-label': 'Replies'}, el('h3', {class: 'ww-sr'}, 'Replies'), ...after.map(x => cell(x, r))) : null,
    quotes: related('Quoted by', 'Quoted by', p.quotes, quoteRef),
    reposts: related('Reposted by', 'Reposted by', p.reposted_by, reposter)
  };
  list.replaceChildren(...before.map(x => cell(x, r, {chain: true})), focal(p, sections, before.length > 0),
    ...[sections.replies, sections.quotes, sections.reposts].filter(Boolean));
}

// ---------- writes ----------
function bookmark(p) { return write(T.add, p, 'Bookmarked. It is on your Bookmarks page.', 'That post was already bookmarked; nothing changed.'); }
async function write(tool, p, done, unchanged) {
  if (busy) return;
  const args = {id: p.id, expected_version: viewVersion};
  const signature = tool + JSON.stringify(args);
  if (!pending.has(signature)) pending.set(signature, 'web-' + crypto.randomUUID());
  busy = true; loading(true);
  try {
    const result = await call(tool, {...args, request_id: pending.get(signature)});
    pending.delete(signature);
    if (await refresh({keepStatus: true}) !== false) say(result.changed === false ? unchanged : done);
  } catch (error) {
    // A lost response keeps its request ID: the retry is the same request, so Wirewalk cannot apply it
    // twice, and the page waits for that retry instead of following other changes. An answered failure
    // (a change made elsewhere meanwhile) is read again at once, as Lyra does, keeping the message; the
    // next try is a new request on the version shown.
    if (error.code === 'connection_lost') fail(Object.assign(Error('The connection dropped before Wirewalk answered. Try again: the same request is resent, so it cannot be applied twice.'), {code: error.code}));
    else { pending.delete(signature); fail(error); await refresh({keepStatus: true, quiet: true}); }
  } finally { busy = false; loading(false); }
}
function confirmRemove(p) {
  const src = p.kind === 'repost' ? p.source : null, text = src ? src.text : p.text;
  dialog.replaceChildren(el('form', {method: 'dialog'},
    el('h2', {}, 'Remove this bookmark?'),
    el('p', {}, 'This post by ' + p.author.display_name + ' will leave your Bookmarks. The post itself stays on Wirewalk.'),
    text ? el('div', {class: 'ww-quote'}, el('span', {class: 'ww-quote-text'}, text)) : null,
    el('div', {class: 'form-actions'},
      el('button', {type: 'submit', value: 'cancel'}, 'Cancel'),
      el('button', {type: 'submit', value: 'remove', class: 'primary'}, 'Remove'))));
  dialog.onclose = () => {
    if (dialog.returnValue === 'remove') write(T.remove, p, 'Bookmark removed.', 'That post was not bookmarked; nothing changed.');
    else say('Bookmark kept.');
  };
  dialog.returnValue = '';
  dialog.showModal();
}

function copyAddress(address, done) {
  navigator.clipboard.writeText(address).then(() => say(done), () => fail(Object.assign(Error('The address could not be copied: ' + address.replace(/^https:\/\//, '')), {code: 'copy_failed'})));
}
function copyLink(link) {
  navigator.clipboard.writeText(link).then(() => say('Link copied.'), () => fail(Object.assign(Error('The link could not be copied. Open the post’s menu in your browser to copy the link address.'), {code: 'copy_failed'})));
}

// ---------- lists ----------
// Reads the first page, then follows the cursor for the pages already shown on this list.
async function pages(ctx, tool, args, r) {
  const key = r.view + '/' + r.arg;
  if (more.key !== key) more = {key, pages: 1};
  let page = await read(ctx, tool, {...args, limit: PAGE}), posts = page.posts;
  for (let i = 1; i < more.pages && page.next_cursor; i++) {
    page = await read(ctx, tool, {...args, limit: PAGE, cursor: page.next_cursor});
    posts = posts.concat(page.posts);
  }
  return {...page, posts};
}
// "Show more" while there is a next page; a closing note at the end of the list.
function tail(page, shown, r, tool, args, end) {
  if (!shown) return null;
  if (!page.next_cursor) return el('div', {class: 'ww-empty ww-end', 'data-state': 'end'}, el('h3', {}, end[0]), el('p', {}, end[1]));
  const holder = el('div', {class: 'ww-more'});
  holder.append(el('button', {type: 'button', 'data-action': 'more', onclick: async () => {
    if (busy) return;
    busy = true; loading(true);
    const mine = ticket; // a navigation meanwhile leaves this list: its answer, or its failure, then shows nothing
    try {
      const key = more.key, next = await ask(tool, {...args, limit: PAGE, cursor: page.next_cursor});
      if (mine !== ticket) return;
      if (more.key === key) more.pages++;
      const total = shown + next.posts.length;
      holder.replaceWith(...next.posts.map(p => cell(p, r)), ...[tail(next, total, r, tool, args, end)].filter(Boolean));
      say('Showing ' + count(total) + ' of ' + plural(next.total, 'post', 'posts') + '.');
      rendered();
    } catch (error) {
      if (mine !== ticket) return;
      fail(error.code === 'invalid_arguments' ? Object.assign(Error('This list changed since it was loaded. Refresh to start again from the newest posts.'), {code: error.code}) : error);
    } finally { busy = false; if (!reading) loading(false); }
  }}, 'Show more'), el('span', {class: 'ww-more-count'}, 'Showing ' + count(shown) + ' of ' + count(page.total)));
  return holder;
}
async function showFeed(ctx, r) {
  const page = await pages(ctx, T.feed, {}, r);
  header({title: 'Home', sub: subtitle(el('span', {class: 'collection-count'}, plural(page.total, 'post', 'posts'))), home: true});
  list.replaceChildren(...page.posts.map(p => cell(p, r)));
  if (!page.posts.length) list.append(empty('Nothing posted yet', 'Public posts appear here, newest first.'));
  else list.append(tail(page, page.posts.length, r, T.feed, {}, ['You’re all caught up', 'That’s the first post on Wirewalk. Newer posts appear at the top after a refresh.']));
}
function filterForm(f) {
  const field = (text, input) => el('label', {class: 'ww-field'}, el('span', {}, text), input);
  const kind = el('select', {name: 'kind'}, el('option', {value: ''}, 'Any type'), ...Object.entries(KINDS).map(([k, v]) => el('option', {value: k}, v)));
  kind.value = f.kind || '';
  const known = el('datalist', {id: 'known-authors'},
    ...[...authors].sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => el('option', {value: id}, name)));
  const form = el('form', {class: 'ww-filter-form', 'aria-label': 'Search filters', onsubmit: ev => {
    ev.preventDefault();
    submitSearch({...Object.fromEntries(new FormData(form)), q: headSearch.value});
  }},
    field('Author', el('input', {name: 'author', value: f.author || '', list: 'known-authors', autocomplete: 'off', placeholder: 'Handle, for example green-line-ops'})), known,
    field('Type', kind),
    field('From', el('input', {type: 'date', name: 'since', value: f.since || ''})),
    field('To', el('input', {type: 'date', name: 'until', value: f.until || ''})),
    el('p', {class: 'ww-fine'}, 'From and To are whole days, midnight to midnight, in Pacific Time, your account’s time zone, not your device’s.'),
    el('div', {class: 'ww-form-actions'},
      el('button', {type: 'button', class: 'ww-pill', 'data-action': 'clear-filters', onclick: () => submitSearch({q: headSearch.value})}, 'Clear filters'),
      el('button', {type: 'submit', class: 'ww-pill solid'}, 'Apply filters')));
  const active = FILTERS.filter(k => k !== 'q' && f[k]).length;
  // Open when filters are set or there are no words; a reader's own opening or closing is kept while
  // the page follows changes made elsewhere.
  const open = filtersOpen?.route === location.hash ? filtersOpen.open : active || !f.q;
  return el('details', {class: 'ww-filters', open: open ? '' : false},
    el('summary', {onclick: e => { filtersOpen = {route: location.hash, open: !e.currentTarget.parentElement.open}; }}, active ? 'Filters (' + active + ')' : 'Filter by author, type or date'), form);
}
const resultsHead = (title, total) => el('div', {class: 'ww-results'}, el('h2', {class: 'section-title'}, title),
  total == null ? null : el('span', {class: 'collection-count'}, plural(total, 'post', 'posts')));
async function showSearch(ctx, r) {
  const f = searchParams(r.arg);
  headSearch.value = f.q || '';
  header({search: true});
  const title = f.q ? 'Results for “' + f.q + '”' : 'Search';
  if (!FILTERS.some(k => f[k])) {
    list.replaceChildren(filterForm(f), resultsHead(title), empty('Search Wirewalk', 'Find posts by their words, link titles and image descriptions, or filter by author, type and date.'));
    return;
  }
  const invalid = text => Object.assign(Error(text), {code: 'invalid_arguments'});
  if (f.author && !HANDLE.test(f.author)) throw invalid('Enter the author’s handle, for example green-line-ops.');
  if ([f.since, f.until].some(d => d && !DATE.test(d))) throw invalid('Enter dates as year-month-day, for example 2026-10-10.');
  if (f.since && f.until && f.since > f.until) throw invalid('The From date is after the To date.');
  // Whole days in the account zone, never the browser's.
  const args = {};
  if (f.q) args.query = f.q;
  if (f.author) args.author_id = f.author;
  if (f.kind) args.kind = f.kind;
  if (f.since) args.since = zonedTime(f.since, '00:00:00');
  if (f.until) args.until = zonedTime(f.until, '23:59:59');
  const page = await pages(ctx, T.search, args, r);
  list.replaceChildren(filterForm(f), resultsHead(f.q ? title : 'Filtered posts', page.total), ...page.posts.map(p => cell(p, r)));
  if (!page.posts.length) list.append(empty('No posts found', f.author ? 'Check the author’s handle, try other words, or remove a filter.' : 'Try other words, or remove a filter.'));
  else list.append(tail(page, page.posts.length, r, T.search, args, ['End of results', 'No more posts match this search.']));
}
async function showBookmarks(ctx, r) {
  const {bookmarks} = ctx.saved;
  header({title: 'Bookmarks', sub: subtitle(el('span', {class: 'collection-count'}, plural(bookmarks.length, 'post', 'posts')), ' · Only you can see these'), back: back(r), phoneBack: true});
  list.replaceChildren(...bookmarks.map(b => cell(b.post, r, {note: ['Saved ', timeEl(b.saved_at)]})));
  if (!bookmarks.length) list.append(empty('No bookmarks yet', can(T.add)
    ? 'Use ☆ on a post, or Bookmark on its page, to keep it here. Only you can see your bookmarks.'
    : 'This account has read-only access, so it cannot bookmark posts.'));
}
async function showAccount(ctx, r) {
  const {account: a, recent_posts: posts} = await read(ctx, T.account, {id: r.arg, limit: PAGE});
  authors.set(a.id, a.display_name);
  header({title: a.display_name, sub: subtitle(el('span', {class: 'collection-count'}, plural(a.post_count, 'post', 'posts'))), back: back(r)});
  const fact = (field, symbol, ...value) => el('span', {class: 'ww-fact', 'data-field': field}, el('span', {'aria-hidden': 'true'}, symbol), ...value);
  list.replaceChildren(
    el('section', {class: 'ww-profile', 'data-account-id': a.id, 'aria-label': 'Profile'},
      art.banners[a.id] ? picture('/img/' + art.banners[a.id], {class: 'ww-banner', alt: a.display_name + ' banner (photograph)', width: 960, height: 320}) : el('div', {class: 'ww-banner', 'aria-hidden': 'true'}),
      avatar(a.display_name, a.id, 'large'),
      el('p', {class: 'ww-profile-name'}, a.display_name),
      el('p', {class: 'ww-profile-handle'}, el('span', {class: 'ww-handle'}, '@' + a.id), el('span', {class: 'ww-kind'}, a.kind === 'organization' ? 'Organization' : 'Person')),
      a.bio ? el('p', {class: 'ww-bio'}, a.bio) : null,
      el('p', {class: 'ww-facts'},
        a.location ? fact('location', '⌖', el('span', {class: 'ww-value'}, a.location)) : null,
        fact('link', '⎘', el('button', {type: 'button', class: 'ww-value ww-linklike', 'data-action': 'copy-profile-link', title: 'Copy the profile link',
          onclick: () => copyAddress(a.link, 'Profile link copied.' + NOT_OPENED)}, a.link.replace(/^https:\/\//, ''))),
        fact('joined', '▦', 'Joined ', el('span', {class: 'ww-value'}, day(a.joined_at)))),
      el('p', {class: 'ww-profile-count'}, el('strong', {}, count(a.post_count)), ' ', a.post_count === 1 ? 'post' : 'posts')),
    el('h3', {class: 'ww-section-title'}, 'Posts'),
    ...posts.map(p => cell(p, r)));
  if (!posts.length) list.append(empty('No posts yet', a.display_name + ' has not posted yet.'));
  else if (a.post_count > posts.length) list.append(el('div', {class: 'ww-more'},
    el('button', {type: 'button', 'data-action': 'all-posts', onclick: () => submitSearch({author: a.id})}, 'Search all ' + plural(a.post_count, 'post', 'posts')),
    el('span', {class: 'ww-more-count'}, 'Showing the ' + count(posts.length) + ' most recent')));
}
// The Picture credits page: every photograph, with its Commons page, author and licence (gui/public/img/credits.json).
// Links leave the page: they open in a new tab with rel=noopener, and nothing is fetched from Commons by the page itself.
const LICENCE_URL = {cc0: 'https://creativecommons.org/publicdomain/zero/1.0/'};
async function showCredits(ctx) {
  const {pictures, note} = await request('/img/credits.json');
  current(ctx);
  const kinds = [['a', 'Organization avatars'], ['b', 'Profile banners'], ['l', 'Link card pictures']];
  header({title: 'Picture credits', sub: subtitle(plural(Object.keys(pictures).length, 'photograph', 'photographs'), ' · Wikimedia Commons')});
  const outside = (href, text) => el('a', {href, target: '_blank', rel: 'noopener noreferrer', class: 'ww-outside'}, text);
  list.replaceChildren(el('section', {class: 'ww-credits-intro'},
    el('p', {}, note + ' The accounts, people and links of Wirewalk are invented, so the pictures only stand in for what the original shows. A person’s avatar is their initials: there is no photograph of them.'),
    el('p', {class: 'ww-fine'}, 'Each photograph keeps its own licence. CC BY and CC BY-SA need the author named, as below; CC BY-SA also asks that a changed copy be shared under the same licence. These are resized and cropped copies. The Wirewalk code is MIT.')),
  ...kinds.map(([k, heading]) => {
    const rows = Object.entries(pictures).filter(([f]) => f[0] === k);
    return el('section', {class: 'ww-credit-group', 'data-credits': heading}, el('h3', {class: 'ww-section-title'}, heading + ' (' + rows.length + ')'),
      ...rows.map(([f, c]) => el('div', {class: 'ww-credit', 'data-credit': f},
        el('p', {}, outside(c.source_url, c.title), ' · ', c.author),
        el('p', {class: 'ww-fine'}, 'File ' + f + ' · ', c.license_url ? outside(c.license_url.replace(/^http:/, 'https:'), c.license) : c.license, ' · collected ' + c.collected))));
  }));
}
const VIEWS = {feed: showFeed, search: showSearch, bookmarks: showBookmarks, account: showAccount, post: showPost, credits: showCredits};
const MISSING = {post: 'Post not found', account: 'Account not found', search: 'Search not run'};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and
// assistive tools can tell when a navigation, "Show more" or write has finished.
// quiet (a re-read after a change made elsewhere) keeps the message shown and reports no failure.
let ticket = 0, renders = 0, lastKey = '', reading = 0;
function rendered() { root.dataset.rendered = location.hash; root.dataset.renders = String(++renders); }
async function refresh({keepStatus = false, quiet = false, background = false} = {}) {
  const mine = ++ticket, r = route(), ctx = {version: null, mine}, key = [r.view, r.arg, r.sel].join('/'), moved = key !== lastKey;
  if (r.stray) history.replaceState(history.state, '', hashOf('feed')); // Back then skips the stray address
  loading(true); reading++;
  if (moved && !quiet) arriving(r);
  try {
    tools = new Set((await again(() => request('/api/tools'))).tools.map(t => t.name));
    feedTotal = (await read(ctx, T.feed, {limit: 1})).total; // Wirewalk's clock, for times and day filters
    ctx.saved = await read(ctx, T.bookmarks);
    if (mine !== ticket) return;
    lastKey = key;
    if (r.view === 'search') lastSearch = r.arg;
    if (moved) { sideSearch.value = ''; filtersOpen = null; }
    else { // the same view drawn again: its pictures are reused (see picture())
      reuse = new Map();
      for (const i of root.querySelectorAll('img')) { const src = i.getAttribute('src'); reuse.set(src, [...(reuse.get(src) || []), i]); }
    }
    frame(r, ctx.saved.bookmarks);
    try { await (onPost(r) ? showPost : VIEWS[r.view])(ctx, r); current(ctx); if (!people.hidden) showPeople(r); }
    catch (error) {
      if (!['not_found', 'invalid_arguments'].includes(error.code) || mine !== ticket) throw error;
      viewVersion = ctx.version;
      people.hidden = true; // no list to name accounts from
      const title = MISSING[onPost(r) ? 'post' : r.view] || 'Not found', state = empty(title, error.message, 'Go back to Home, search, or open your Bookmarks.');
      if (r.view === 'search' && !r.sel) { header({search: true}); list.replaceChildren(filterForm(searchParams(r.arg)), resultsHead(title), state); }
      else { header({title, back: back(r)}); list.replaceChildren(state); }
      if (moved) window.scrollTo(0, 0);
      if (!quiet) fail(error);
      rendered();
      return false;
    }
    if (mine !== ticket) return;
    viewVersion = ctx.version;
    // The page has read Wirewalk again: a write whose response was lost either shows as done or can be
    // sent anew, so its kept request ID is no longer needed.
    if (!quiet) pending.clear();
    if (moved) window.scrollTo(0, history.state?.scroll || 0);
    if (r.stray) say('That address is not a Wirewalk page, so Home is shown.');
    else if (!keepStatus) say('Up to date as of ' + when(clock) + '.', 'quiet');
    rendered();
    return true;
  } catch (error) {
    if (error.code === 'overtaken') return; // as at the checks above: the later navigation draws the page
    if (mine !== ticket) return false;
    if (quiet) { if (background) throw error; return false; }
    fail(error);
    // A new place shows the failure in place of its list, which leaves no place's list on screen (see arriving()).
    if (moved) { lastKey = ''; list.replaceChildren(trouble(error)); } else notes.replaceChildren(trouble(error));
    return false;
  } finally { reuse = null; reading--; if (mine === ticket && !busy) loading(false); }
}

// ---------- following changes made elsewhere ----------
// Like the Lyra reference App, the open page reads Wirewalk again every 3 seconds and when the window
// regains focus, so a bookmark added by the assistant or in another window shows without a click. The
// check is one small read; the view is drawn again only when the state version has moved, keeping the
// list's length, the scroll position and any message shown. It waits while a read, a write or "Show
// more" is under way, a write whose response was lost awaits its retry, the remove dialog is open, the
// tab is hidden, or the reader has typed a search or filter that is not submitted yet.
const FOLLOW_MS = 3000;
function typing() {
  const r = route(), f = r.view === 'search' && !r.sel ? searchParams(r.arg) : {};
  if (sideSearch.value.trim() || (headForm.isConnected && headSearch.value !== (f.q || ''))) return true;
  const form = list.querySelector('.ww-filter-form');
  return !!form && FILTERS.filter(k => k !== 'q').some(k => String(new FormData(form).get(k) || '') !== (f[k] || ''));
}
const idle = () => !busy && !reading && !pending.size && !dialog.open && !document.hidden && viewVersion !== null && !typing();
let checking = false;
// A check that got no answer, even after asking again, leaves the page as it is but no longer lets the status line
// say "Up to date": it says the check failed, until a later check gets an answer. A message the reader may not have
// read yet (an error from their own action) is never replaced, by this or by "Up to date".
const checkFailed = () => status.dataset.code === 'check_failed';
function noAnswer() {
  if (status.dataset.error && !checkFailed()) return;
  status.textContent = 'Wirewalk did not answer the last check, so this page may be out of date. It will check again in a few seconds.';
  status.dataset.tone = 'error'; status.dataset.error = 'true'; status.dataset.code = 'check_failed';
}
async function follow() {
  if (checking || !idle()) return;
  checking = true;
  try {
    const now = await ask(T.feed, {limit: 1});
    if (!idle()) return;
    if (JSON.stringify(now.version) === JSON.stringify(viewVersion)) {
      if (checkFailed()) say('Up to date as of ' + when(now.as_of || clock) + '.', 'quiet');
      return;
    }
    if (await refresh({keepStatus: true, quiet: true, background: true}) && (status.dataset.tone === 'quiet' || checkFailed()))
      say('Updated with a change made elsewhere. Up to date as of ' + when(clock) + '.', 'quiet');
  } catch { noAnswer(); }
  finally { checking = false; }
}
setInterval(follow, FOLLOW_MS);
window.addEventListener('focus', follow);
document.addEventListener('visibilitychange', follow);

// ---------- styles: Wirewalk's colours on a three-column timeline layout ----------
const CSS = `
:root{--ww-accent:#3269c9;--ww-accent-dark:#2453a6;--ww-soft:#eaf1fd;--ww-text:#1c2738;--ww-muted:#5f6c80;--ww-line:#e3e8ef;
  --ww-frame:#cdd6e2;--ww-page:#f5f7fb;--ww-hover:#f6f8fc;--ww-red:#b3261e;--ww-head:56px}
body{background:var(--ww-page);color:var(--ww-text);font-size:15px;line-height:1.4}
#app{min-height:100vh}
#records{max-height:none;overflow:visible}
a{color:inherit}
.ww-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0}
.ww-shell{display:flex;min-height:100vh}
.ww-left{flex:1 1 auto;display:flex;justify-content:flex-end;min-width:0}
.ww-center{flex:1 1 auto;display:flex;justify-content:flex-start;min-width:0}
.ww-center-in{display:flex;align-items:flex-start;width:990px;flex:none}

/* left: wordmark, navigation, your account */
.ww-left-in{position:sticky;top:0;height:100vh;width:275px;flex:none;display:flex;flex-direction:column;align-items:flex-start;padding:6px 12px 16px;gap:4px}
.ww-brand{margin:0 0 6px}
.ww-brand a{display:inline-flex;align-items:center;gap:10px;padding:10px 12px;border-radius:999px;text-decoration:none;font-size:23px;font-weight:800;letter-spacing:-.03em;color:var(--ww-text)}
.ww-brand a:hover{background:var(--ww-soft)}
.ww-mark{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:var(--ww-accent);color:#fff;font-size:21px;letter-spacing:0}
.ww-nav{display:flex;flex-direction:column;align-items:flex-start;gap:2px}
.ww-nav-item{display:inline-flex;align-items:center;gap:18px;padding:12px 22px 12px 12px;border-radius:999px;font-size:20px;color:var(--ww-text);text-decoration:none}
.ww-nav-item:hover{background:var(--ww-soft)}
.ww-nav-item[aria-current=page]{font-weight:800}
.ww-nav-item[aria-current=page] .ww-ico{color:var(--ww-accent)}
.ww-ico{display:inline-grid;place-items:center;flex:none;position:relative;color:inherit;line-height:1}
.ww-nav .ww-ico{width:26px;height:26px;font-size:25px}
.ww-ico.home::before{content:"";width:23px;height:22px;background:currentColor;clip-path:polygon(50% 0,100% 44%,87% 44%,87% 100%,61% 100%,61% 66%,39% 66%,39% 100%,13% 100%,13% 44%,0 44%)}
.ww-ico.search::before{content:"";position:absolute;left:3px;top:3px;width:12px;height:12px;border:2.5px solid currentColor;border-radius:50%}
.ww-ico.search::after{content:"";position:absolute;left:17px;top:14px;width:2.6px;height:9px;border-radius:2px;background:currentColor;transform:rotate(-45deg)}
.ww-me{margin-top:auto;display:flex;align-items:center;gap:12px;width:100%;padding:12px;border-radius:999px}
.ww-me-text{display:flex;flex-direction:column;min-width:0;line-height:1.3}
.ww-me-text span{color:var(--ww-muted);font-size:14px}

/* centre: the timeline column */
.ww-main{width:600px;flex:none;min-width:0;min-height:100vh;background:#fff;border-left:1px solid var(--ww-line);border-right:1px solid var(--ww-line);padding-bottom:96px}
.ww-head{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:20px;min-height:var(--ww-head);padding:4px 16px;background:#fffffff5;backdrop-filter:blur(12px);border-bottom:1px solid var(--ww-line)}
.ww-titles{min-width:0;flex:1}
.ww-head .section-title{font-size:20px;font-weight:800;letter-spacing:-.01em;line-height:24px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ww-sub{color:var(--ww-muted);font-size:13px;line-height:16px}
.ww-sub .collection-count,.ww-results .collection-count{background:none;padding:0;border-radius:0;font-size:inherit;color:inherit}
.ww-back{display:grid;place-items:center;width:36px;height:36px;margin-left:-6px;padding:0;border:0;border-radius:50%;background:transparent;font-size:21px;flex:none}
.ww-back:hover{background:var(--ww-soft);border-color:transparent}
.ww-refresh{margin-left:auto;flex:none;border:1px solid var(--ww-frame);border-radius:999px;background:#fff;padding:5px 14px;font-weight:700;font-size:14px}
.ww-refresh:hover{background:var(--ww-soft);border-color:var(--ww-frame)}
.ww-head-me,.ww-head-mark,.ww-back.phone{display:none}
.ww-avatar.small{width:32px;height:32px;font-size:13px}
.ww-foot{padding:16px;color:var(--ww-muted);font-size:13px}
.ww-foot a{color:var(--ww-accent);text-decoration:none}
.ww-foot a:hover{text-decoration:underline}
.ww-note{padding:12px 16px;background:#fff7e3;border-bottom:1px solid #efdcaa;color:#664d0f;font-size:14px}

/* search boxes */
.ww-search{position:relative;display:flex;align-items:center;flex:1;min-width:0}
.ww-search[hidden]{display:none}
.ww-search .ww-ico{position:absolute;left:14px;width:22px;height:22px;color:var(--ww-muted);transform:scale(.78);pointer-events:none}
.ww-search input{width:100%;height:42px;border:1px solid transparent;border-radius:999px;background:#edf1f7;padding:0 16px 0 44px;font-size:15px}
.ww-search input:focus{background:#fff;border-color:var(--ww-accent)}

/* post cells */
.ww-post{display:block;padding:12px 16px;border-bottom:1px solid var(--ww-line);cursor:pointer;transition:background .15s}
.ww-post:hover{background:var(--ww-hover)}
.ww-context{display:flex;gap:12px;align-items:center;margin:-2px 0 4px;color:var(--ww-muted);font-size:13px;font-weight:700}
.ww-context-icon{width:40px;flex:none;text-align:right;font-size:14px}
.ww-context[data-state=saved] .ww-context-icon{color:var(--ww-accent)}
.ww-row{display:flex;gap:12px;align-items:stretch}
.ww-gutter{position:relative;flex:none;width:40px}
.ww-content{flex:1;min-width:0;display:flex;flex-direction:column}
.ww-line{display:flex;align-items:baseline;gap:4px;min-width:0;white-space:nowrap}
.ww-name{font-weight:700;color:var(--ww-text);text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 1 auto}
.ww-name:hover,.ww-time:hover,.ww-stamp a:hover,.ww-replying a:hover{text-decoration:underline}
.ww-handle{color:var(--ww-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 60 auto}
.ww-who{display:flex;align-items:baseline;gap:4px;flex:0 1 auto;min-width:0}
.ww-who>:first-child{flex:none;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ww-dot{color:var(--ww-muted)}
.ww-time{flex:none;color:var(--ww-muted);text-decoration:none}
.ww-time time,.ww-stamp time,.ww-line time,.ww-quote-head time{color:inherit;font-size:inherit}
.ww-line time{flex:none;color:var(--ww-muted)}
.ww-replying{color:var(--ww-muted);margin-top:1px}
.ww-replying a{color:var(--ww-accent);text-decoration:none}
.ww-text{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:2px}
.ww-muted{color:var(--ww-muted)}
.ww-avatar{position:relative;overflow:hidden;display:block;width:40px;height:40px;border-radius:50%;flex:none;object-fit:cover;background:#dbe4f3}
.ww-avatar.initials{display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:15px;letter-spacing:.02em;user-select:none}
.ww-avatar.initials.mini{font-size:8px}
.ww-avatar.tone-0{background:#3269c9}.ww-avatar.tone-1{background:#2a7f62}.ww-avatar.tone-2{background:#a1542a}.ww-avatar.tone-3{background:#7a4cb0}.ww-avatar.tone-4{background:#b0436b}.ww-avatar.tone-5{background:#55657a}
.ww-credits-intro,.ww-credit{padding:12px 16px;border-bottom:1px solid var(--ww-frame)}
.ww-credit p{margin:0;overflow-wrap:anywhere}
.ww-credit a,.ww-box .ww-fine a{color:var(--ww-accent)}
.ww-avatar-link{display:block;width:40px;height:40px;border-radius:50%;flex:none}
.ww-avatar.mini{width:20px;height:20px}
.ww-quote{display:flex;flex-direction:column;gap:4px;margin-top:12px;padding:12px;border:1px solid var(--ww-frame);border-radius:16px;color:var(--ww-text);text-decoration:none;background:#fff}
a.ww-quote:hover{background:#f3f6fb}
.ww-quote-head{display:flex;align-items:center;gap:5px;min-width:0;white-space:nowrap;color:var(--ww-muted)}
.ww-quote-head time{flex:none}
.ww-quote-head strong{color:var(--ww-text);overflow:hidden;text-overflow:ellipsis}
.ww-quote-text{white-space:pre-wrap;overflow-wrap:anywhere}
.ww-open{align-self:flex-start;margin-top:6px;border:1px solid var(--ww-frame);border-radius:999px;background:#fff;padding:5px 14px;font-weight:700;font-size:14px;color:var(--ww-accent)}
.ww-open:hover{background:var(--ww-soft);border-color:var(--ww-frame)}
.ww-card{display:flex;width:100%;margin-top:12px;padding:0;border:1px solid var(--ww-frame);border-radius:16px;overflow:hidden;background:#fff;color:inherit;font:inherit;text-align:left;cursor:pointer}
.ww-card:hover{background:#f3f6fb;border-color:var(--ww-frame)}
.ww-linklike{padding:0;border:0;background:none;color:var(--ww-accent);font:inherit;cursor:pointer}
.ww-linklike:hover{background:none;text-decoration:underline}
.ww-card-thumb{display:grid;place-items:center;width:104px;flex:none;align-self:stretch;background:#edf1f7;color:#8291a8;font-size:28px;border-right:1px solid var(--ww-frame)}
.ww-card-art{display:block;width:100%;height:100%;min-height:104px;object-fit:cover}
.ww-card-body{display:flex;flex-direction:column;gap:2px;padding:10px 12px;min-width:0}
.ww-card-site{color:var(--ww-muted);font-size:13px}
.ww-card-text{color:var(--ww-muted);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.ww-media{margin:12px 0 0;border:1px solid var(--ww-frame);border-radius:16px;overflow:hidden;background:#fff}
.ww-media-art{display:block;width:100%;height:auto;background:#1c1f24}
.ww-media figcaption{padding:8px 12px 10px;border-top:1px solid var(--ww-line);color:var(--ww-muted);font-size:13px}
.ww-media-label{font-weight:800;color:#56647b}
.ww-actions{display:flex;align-items:center;margin:4px -8px -6px 0;color:var(--ww-muted);font-size:13px}
.ww-stat{display:inline-flex;align-items:center;gap:6px;min-width:76px;padding:6px 0}
.ww-stat .ww-ico{width:18px;height:18px;font-size:16px}
.ww-ico.replies::before{content:"";width:13px;height:11px;border:1.7px solid currentColor;border-radius:7px 7px 7px 2px}
.ww-gap{flex:1}
.ww-toggle{display:grid;place-items:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--ww-muted);font-size:19px;line-height:1}
.ww-toggle:hover{background:var(--ww-soft);color:var(--ww-accent);border-color:transparent}
.ww-toggle[aria-pressed=true]{color:var(--ww-accent)}

/* the post page */
.ww-post.chain{border-bottom:0;padding-bottom:0}
.ww-post.chain .ww-gutter::after{content:"";position:absolute;left:19px;top:44px;bottom:0;width:2px;background:var(--ww-frame)}
.ww-post.chain .ww-actions{margin-bottom:2px}
.ww-focal{position:relative;padding:12px 16px 0;border-bottom:1px solid var(--ww-line);scroll-margin-top:var(--ww-head)}
.ww-focal.chained::before{content:"";position:absolute;left:35px;top:0;height:12px;width:2px;background:var(--ww-frame)}
.ww-focal-head{display:flex;gap:12px;align-items:center}
.ww-focal-head .ww-content{line-height:1.3}
.ww-focal .ww-replying{margin-top:10px}
.ww-focal-text{margin-top:12px;font-size:17px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
.ww-stamp{margin-top:16px;color:var(--ww-muted)}
.ww-stamp a{color:inherit;text-decoration:none}
.ww-permalink{color:var(--ww-muted);font-size:13px;padding-bottom:14px;border-bottom:1px solid var(--ww-line);overflow-wrap:anywhere}
.ww-permalink a{color:var(--ww-accent);text-decoration:none}.ww-permalink a:hover{text-decoration:underline}
.ww-saved time,.ww-context time,.ww-handle time,.ww-box dd time{color:inherit;font:inherit}
.ww-counts{display:flex;flex-wrap:wrap;gap:4px 20px;padding:14px 0;border-bottom:1px solid var(--ww-line)}
.ww-count{padding:0;border:0;background:transparent;color:var(--ww-muted);font-size:15px}
button.ww-count:hover{background:transparent;text-decoration:underline}
.ww-count strong{color:var(--ww-text)}
.ww-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:6px 0}
.ww-saved{color:var(--ww-muted);font-size:14px}
.ww-bookmark{display:inline-flex;align-items:center;gap:8px;flex:none;margin-left:auto;border:1px solid var(--ww-frame);border-radius:999px;background:#fff;padding:7px 18px;font-weight:700;white-space:nowrap}
.ww-bookmark span{font-size:17px;line-height:1}
.ww-bookmark:hover{background:var(--ww-soft);border-color:var(--ww-frame)}
.ww-bookmark[aria-pressed=true]{background:var(--ww-soft);border-color:#b8cbed;color:var(--ww-accent)}
.ww-replies,.ww-related{scroll-margin-top:var(--ww-head)}
.ww-related>h3{padding:16px 16px 12px;font-size:17px;font-weight:800;border-bottom:1px solid var(--ww-line);background:#fafbfd}
.ww-ref{display:flex;gap:12px;padding:12px 16px;border-bottom:1px solid var(--ww-line);text-decoration:none;color:var(--ww-text)}
.ww-ref:hover{background:var(--ww-hover)}

/* profile */
.ww-profile{padding:0 16px 14px;border-bottom:1px solid var(--ww-line)}
.ww-banner{display:block;width:calc(100% + 32px);height:auto;aspect-ratio:3/1;margin:0 -16px;background:#cbd9f1;object-fit:cover}
.ww-avatar.large{width:134px;height:134px;margin-top:-67px;border:4px solid #fff;font-size:44px}
.ww-profile-name{margin-top:12px;font-size:20px;font-weight:800;line-height:24px}
.ww-profile-handle{display:flex;align-items:center;gap:8px}
.ww-kind{border:1px solid var(--ww-frame);border-radius:999px;padding:0 8px;font-size:12px;color:var(--ww-muted)}
.ww-bio{margin-top:12px;white-space:pre-wrap}
.ww-facts{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:12px;color:var(--ww-muted)}
.ww-fact{display:inline-flex;gap:5px}
.ww-profile-count{margin-top:12px;color:var(--ww-muted)}
.ww-profile-count strong{color:var(--ww-text)}
.ww-section-title{padding:14px 16px;font-size:17px;font-weight:800;border-bottom:1px solid var(--ww-line)}

/* lists: loading, Show more, ends, empty and not-found states */
.ww-loading{display:flex;align-items:center;gap:12px;padding:32px 16px;color:var(--ww-muted)}
.ww-spinner{width:22px;height:22px;border-radius:50%;border:3px solid var(--ww-soft);border-top-color:var(--ww-accent);animation:ww-spin .8s linear infinite}
@keyframes ww-spin{to{transform:rotate(360deg)}}
.ww-more{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--ww-line)}
.ww-more button{flex:1;padding:16px;border:0;border-radius:0;background:transparent;text-align:left;color:var(--ww-accent);font-size:15px}
.ww-more button:hover{background:var(--ww-hover)}
.ww-more-count{padding-right:16px;color:var(--ww-muted);font-size:13px}
.ww-empty{max-width:420px;margin:0 auto;padding:40px 24px}
.ww-empty h3{font-size:28px;font-weight:800;line-height:1.2;margin-bottom:8px;color:var(--ww-text)}
.ww-empty p{color:var(--ww-muted)}
.ww-retry{margin-top:16px;border:1px solid var(--ww-frame);border-radius:999px;background:#fff;padding:6px 18px;font-weight:700;font-size:15px;color:var(--ww-text)}
.ww-retry:hover{background:var(--ww-soft)}
.ww-notes .ww-trouble{max-width:none;padding:16px}
.ww-empty p+p{margin-top:8px}
.ww-end{text-align:center}
.ww-end h3{font-size:20px}

/* search page */
.ww-filters{border-bottom:1px solid var(--ww-line)}
.ww-filters summary{padding:12px 16px;cursor:pointer;color:var(--ww-accent);font-weight:700}
.ww-filters summary:hover{background:var(--ww-hover)}
.ww-filter-form{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:4px 16px 16px}
.ww-field{display:grid;gap:4px;font-size:13px;color:var(--ww-muted)}
.ww-field span{font-weight:700}
.ww-field input,.ww-field select{border-radius:6px;border-color:var(--ww-frame);color:var(--ww-text)}
.ww-filter-form .ww-fine{grid-column:1/-1}
.ww-form-actions{grid-column:1/-1;display:flex;justify-content:flex-end;gap:10px}
.ww-pill{border:1px solid var(--ww-frame);border-radius:999px;background:#fff;padding:7px 18px;font-weight:700}
.ww-pill.solid{background:var(--ww-accent);border-color:var(--ww-accent);color:#fff}
.ww-pill.solid:hover{background:var(--ww-accent-dark)}
.ww-results{display:flex;align-items:baseline;gap:10px;padding:12px 16px;border-bottom:1px solid var(--ww-line)}
.ww-results .section-title{font-size:20px;font-weight:800;letter-spacing:-.01em;overflow-wrap:anywhere}
.ww-results .collection-count{color:var(--ww-muted);white-space:nowrap}
.ww-fine{color:var(--ww-muted);font-size:13px}

/* right: search and about this feed */
.ww-side{position:sticky;top:0;align-self:flex-start;flex:none;width:380px;display:flex;flex-direction:column;gap:16px;padding:6px 0 24px 30px;max-height:100vh;overflow-y:auto}
.ww-side [hidden]{display:none}
.ww-mini{display:flex;align-items:center;gap:10px;padding:8px 0;color:var(--ww-text);text-decoration:none}
.ww-mini:hover .ww-mini-text strong{text-decoration:underline}
.ww-mini .ww-avatar.mini{width:36px;height:36px}
.ww-mini .ww-avatar.initials.mini{font-size:13px}
.ww-mini-text{display:flex;flex-direction:column;min-width:0}
.ww-mini-text span{color:var(--ww-muted);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ww-more-link{display:inline-block;margin-top:6px;color:var(--ww-accent);text-decoration:none}
.ww-more-link:hover{text-decoration:underline}
.ww-side .ww-search{flex:none;padding:4px 0}
.ww-box{border:1px solid var(--ww-line);border-radius:16px;background:#fff;padding:14px 16px}
/* A side panel stays hidden until frame() fills it, so a first load that fails shows no empty boxes. */
.ww-box:empty{display:none}
.ww-box h2{font-size:20px;font-weight:800;letter-spacing:-.01em;margin-bottom:8px}
.ww-box dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:12px 0}
.ww-box dt{color:var(--ww-muted)}
.ww-box dd{margin:0;font-weight:700}

/* status messages, as a toast over the bottom of the page */
#status{position:fixed;left:50%;bottom:24px;z-index:30;transform:translateX(-50%);width:max-content;max-width:min(560px,calc(100vw - 32px));height:auto;min-height:0;
  padding:12px 20px;border-radius:10px;background:var(--ww-accent);color:#fff;font-size:15px;line-height:1.4;box-shadow:0 8px 28px #13254433;pointer-events:none}
#status[data-error=true]{height:auto;min-height:0;background:var(--ww-red);color:#fff}
#status[data-tone=quiet]{position:fixed;width:1px;height:1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;box-shadow:none}

/* the remove confirmation */
.ww-dialog{max-width:360px;padding:28px;border:0;border-radius:18px}
.ww-dialog h2{font-size:20px;font-weight:800;letter-spacing:-.01em;margin-bottom:8px}
.ww-dialog p{color:var(--ww-muted)}
.ww-dialog .ww-quote{margin-top:14px}
.ww-dialog .form-actions{flex-direction:column-reverse;gap:10px;margin-top:22px}
.ww-dialog .form-actions button{width:100%;height:44px;border-radius:999px;font-weight:700;border:1px solid var(--ww-frame);background:#fff}
.ww-dialog .form-actions .primary{background:var(--ww-red);border-color:var(--ww-red);color:#fff;box-shadow:none}

/* narrower windows: icon navigation, then no right column, then one column with a bottom bar */
@media (max-width:1279px){
  .ww-left-in{width:88px;align-items:center}
  .ww-center-in{width:940px}
  .ww-side{width:340px;padding-left:20px}
  .ww-wordmark,.ww-nav-label,.ww-me-text{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
  .ww-brand a,.ww-nav-item{padding:12px}
  .ww-me{width:auto}
}
@media (max-width:1023px){.ww-center-in{width:600px}.ww-side{display:none}}
/* phones, as X lays out its phone page: a slim top bar (53 px), one full-width column of posts, and a bar of
   navigation icons at the bottom (the labels stay for screen readers) */
@media (max-width:699px){
  :root{--ww-head:53px}
  .ww-shell,.ww-center,.ww-center-in{display:block;width:auto}
  .ww-main{width:auto}
  .ww-left{position:fixed;inset:auto 0 0 0;z-index:20;display:block;background:#fffffff2;backdrop-filter:blur(12px);border-top:1px solid var(--ww-line)}
  .ww-left-in{position:static;width:auto;height:auto;padding:0}
  .ww-brand,.ww-me{display:none}
  .ww-nav{flex-direction:row;justify-content:space-around;width:100%;gap:0}
  .ww-nav-item{flex:1;justify-content:center;height:53px;padding:0;border-radius:0}
  .ww-nav .ww-ico{width:26px;height:26px;font-size:24px}
  .ww-main{border:0;padding-bottom:120px}
  .ww-head{gap:12px;padding:0 16px}
  .ww-head .section-title{font-size:17px}
  .ww-head .ww-search input{height:38px}
  .ww-refresh{padding:4px 12px;font-size:13px}
  .ww-back.phone{display:grid}
  /* Home: your account, Wirewalk's mark in the middle and Refresh; the title and count in a row below, the title
     underlined as X underlines the timeline shown */
  .ww-head.home{display:grid;grid-template-columns:1fr auto 1fr;grid-template-rows:var(--ww-head) auto;align-items:center;gap:0 12px}
  .ww-head.home .ww-head-me{display:block;grid-area:1/1;justify-self:start}
  .ww-head.home .ww-head-mark{display:grid;grid-area:1/2;width:30px;height:30px;font-size:19px;border-radius:9px}
  .ww-head.home .ww-refresh{grid-area:1/3;justify-self:end;margin-left:0}
  .ww-head.home .ww-titles{grid-area:2/1/3/4;display:flex;align-items:baseline;gap:8px;min-width:0}
  .ww-head.home .section-title{position:relative;font-size:15px;line-height:var(--ww-head);flex:none}
  .ww-head.home .section-title::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;border-radius:2px;background:var(--ww-accent)}
  /* post rows as X's: 16 px at the sides, 8 px between the avatar and the text */
  .ww-row,.ww-context{gap:8px}
  .ww-avatar.large{width:80px;height:80px;margin-top:-40px;font-size:28px;border-width:3px}
  .ww-filter-form{grid-template-columns:1fr}
  .ww-stat{min-width:60px}
  .ww-card-thumb{width:64px;font-size:22px}
  .ww-card-art{min-height:64px}
  #status{bottom:72px}
}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- start ----------
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      ({csrf} = await request('/session', 'POST', {token}));
      history.replaceState({depth: 0}, '', location.pathname + '#/feed');
    } else ({csrf} = await request('/session'));
    depth = history.state?.depth || 0;
    try { art = await request('/img/index.json'); } catch { /* no picture list: avatars show the plain silhouette */ }
    await refresh();
  } catch (error) { fail(error); loading(false); }
})();
