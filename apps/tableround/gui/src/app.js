// TableRound business pages for Lantern Table's doubles league, served by the public PALE Web Host.
// Router and page frame (icon rail, league sidebar, main column), laid out like start.gg's tournament pages.
// Every page reads the App through the Agent tools on each render; there is no browser-side business store.

import {read, onVersion, currentVersion, currentAsOf, sameVersion, busy, connect} from './bridge.js';
import {h, icon, alertBox, photo, focusKey, findByKey} from './ui.js';
import {makeNames, scheduleEvents, span, when, errorText, finalResult, leagueStatus, changeNote, cancelledText} from './format.js';
import {followCancelled, settleCancelled, shownRequests, dismiss, dismissSettled} from './cancelled.js';
import {VENUE, leaguePhoto} from './brand.js';
import * as leagues from './pages/leagues.js';
import * as league from './pages/league.js';
import * as event from './pages/event.js';
import * as team from './pages/team.js';
import * as play from './pages/play.js';
import * as account from './pages/account.js';

const ROUTES = [
  [/^\/$/, leagues.list],
  [/^\/league\/([^/]+)$/, league.home],
  [/^\/league\/([^/]+)\/register$/, league.register],
  [/^\/league\/([^/]+)\/teams$/, league.teams],
  [/^\/league\/([^/]+)\/team$/, team.page],
  [/^\/league\/([^/]+)\/checkin$/, play.checkin],
  [/^\/league\/([^/]+)\/event$/, event.overview],
  [/^\/league\/([^/]+)\/event\/bracket$/, event.bracket],
  [/^\/league\/([^/]+)\/event\/standings$/, event.standings],
  [/^\/league\/([^/]+)\/event\/matches$/, event.matches],
  [/^\/league\/([^/]+)\/match\/(r\d+)$/, play.match],
  [/^\/notices$/, account.notices],
  [/^\/history$/, account.history],
  [/^\/help$/, account.help]
];

const app = document.getElementById('app');
let seq = 0;
// The page as last drawn: Core's version and the shop time it showed, its body and league panel (HTML, without what
// was typed), the sentences it gave about its business state (page.watch) and the values its fields were drawn with.
let drawn = null;
let dirty = false;
let flash = null;
let shownFlash = null;
// The change bar shown while unsent input is on the page: {base: the shop time and watch sentences before the first
// outside change, clock: whether the shop time moved, lead and lines: its words (format.js changeNote)}.
let notice = null;
let me = null;
let lastTyped = 0;
let composing = false;

// A path that is not valid percent-encoding (for example "%E0%A4%A") is no TableRound page: decoding it must not throw.
function decodePath(raw) {
  try { return decodeURIComponent(raw); } catch { return null; }
}

function parse() {
  const decoded = decodePath(location.pathname);
  if (decoded === null) return {path: location.pathname, query: {}, params: [], page: notFound};
  const path = decoded.replace(/\/+$/, '') || '/';
  const query = Object.fromEntries(new URLSearchParams(location.search));
  for (const [pattern, page] of ROUTES) {
    const m = path.match(pattern);
    if (m) return {path, query, params: m.slice(1), page};
  }
  return {path, query, params: [], page: notFound};
}

async function notFound() {
  return {title: 'Page not found', body: h('div.page.narrow', h('h1', 'Page not found'), h('p', 'This TableRound page does not exist.'), h('p', h('a', {href: '/'}, 'Back to leagues')))};
}

// League data shared by the sidebar and the page during one render. Once the field is locked this includes the
// official standings (standings.get), read once: the sidebar's 1st place and the event pages use the same table.
function leagueLoader() {
  const cache = new Map();
  return id => {
    if (!cache.has(id)) {
      cache.set(id, (async () => {
        const ed = await read('editions.get', {edition_id: id});
        let mine = null;
        try { mine = await read('team.get', {edition_id: id}); } catch (error) { if (!['no_team', 'team_required'].includes(error.code)) throw error; }
        const locked = ed.edition.field && ed.edition.field.status === 'locked';
        const standings = locked ? (await read('standings.get', {edition_id: id})).standings : null;
        const names = makeNames(ed, mine);
        Object.assign(names.events, scheduleEvents(ed.edition));
        if (mine) me = {id: mine.team.captain_id, name: names.person(mine.team.captain_id)};
        return {ed: ed.edition, asOf: ed.as_of, team: mine && mine.team, standings, names, version: ed.version};
      })());
    }
    return cache.get(id);
  };
}

// The bound captain, for the account mark in the rail: the newest league where this account has a team.
async function whoAmI() {
  try {
    const all = await read('editions.list', {scope: 'all'});
    for (const ed of [...all.editions].reverse()) {
      try {
        const t = await read('team.get', {edition_id: ed.edition_id});
        return {id: t.team.captain_id, name: makeNames(t).person(t.team.captain_id)};
      } catch (error) { if (!['no_team', 'team_required'].includes(error.code)) return null; }
    }
  } catch { return null; }
  return null;
}

export function navigate(url, {replace = false} = {}) {
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  dirty = false;
  notice = null;
  return render();
}
export function setFlash(value) { flash = value; }
export function markDirty(value = true) { dirty = value; }

// render(): draw the current route. `quiet` keeps the scroll position (a refresh of the same page); `live` is a redraw
// for an outside change found by poll(): it keeps what the captain typed, the focused field and its caret, and it
// replaces the page only when the page itself changed (a shop clock move before any deadline changes nothing there).
async function render({quiet = false, live = false} = {}) {
  const token = ++seq;
  app.setAttribute('aria-busy', 'true');
  const route = parse();
  const ctx = {route, league: leagueLoader(), navigate, refresh: () => render({quiet: true}), flash: setFlash, dirty: markDirty, cancelled};
  // Going to another page (or drawing this one from scratch) takes the answers about cancelled actions with it; one that
  // is still not known stays until it is.
  if (!live && !quiet) dismissSettled();
  let page, failed = false;
  try {
    await connect();
    if (!me) me = await whoAmI();
    page = await route.page(ctx, ...route.params);
  } catch (error) {
    page = failure(error, route);
    failed = true;
  }
  if (token !== seq) return;
  // A live redraw waits while the captain is typing, a page action (a member check, a preview, a confirm) is on its
  // way or a review dialog is open, and a read that failed on the way leaves the page as it is; the next poll tries
  // again, so nothing typed or shown by that action is lost.
  if (live && (failed || interacting() || busy() || document.querySelector('dialog[open]'))) { app.setAttribute('aria-busy', 'false'); return; }
  // The confirmation of the captain's last action stays through a live redraw only while what the page says about
  // its business state (page.watch) is unchanged: "Report sent ... (Awaiting opponent)" must not stand next to a
  // dispute that came in since.
  if (live && shownFlash && !(drawn && drawn.watch && page.watch && JSON.stringify(drawn.watch) === JSON.stringify(page.watch))) shownFlash = null;
  const shown = live ? shownFlash : flash;
  if (!live) { flash = null; shownFlash = shown; }
  const main = h('main.main' + (page.sidebar ? '.with-sidebar' : page.bare ? '.bare' : ''), {id: 'main', tabindex: '-1'},
    shown ? h('div.flash', alertBox(shown.tone || 'ok', shown.title, ...(shown.body || []))) : null, page.body);
  labelTables(main);
  const side = page.sidebar ? sidebar(page.sidebar) : null;
  const next = {version: currentVersion(), asOf: currentAsOf(), body: signature(page.body), side: side ? side.outerHTML : null, watch: page.watch || null, fields: fieldValues(main)};
  if (live) noteChange(drawn, next);
  if (live && drawn && next.body === drawn.body) {
    // Nothing on the page changed: everything typed stays as it is; only the league panel (its shop clock) and the
    // change bar are brought up to date.
    const oldSide = app.querySelector('aside.sidebar');
    if (side && oldSide && next.side !== drawn.side) {
      const inside = oldSide.contains(document.activeElement) ? focusKey(document.activeElement) : null;
      oldSide.replaceWith(side);
      if (inside) (findByKey(inside, side) || document.getElementById('main')).focus({preventScroll: true});
    }
    placeBars(document.getElementById('main'));
    if (!shownFlash) document.querySelector('#main > .flash')?.remove();
    drawn = {...next, body: drawn.body, fields: drawn.fields};
    app.setAttribute('aria-busy', 'false');
    return;
  }
  const typed = live ? typedFields() : [];
  const scroll = window.scrollY;
  const active = document.activeElement;
  const focused = app.contains(active) ? focusKey(active) : null;
  const caret = caretOf(active);
  app.className = page.bare ? 'frame-bare' : page.sidebar ? 'frame-league' + (page.banner ? ' with-banner' : '') : 'frame-plain';
  app.replaceChildren(...[page.bare ? null : rail(page.sidebar), side, main].filter(Boolean));
  for (const t of typed) restoreField(main, t);
  placeBars(main);
  document.title = page.title + ' · TableRound';
  const hash = !quiet && location.hash ? decodePath(location.hash.slice(1)) : null;
  const target = hash ? document.getElementById(hash) : null;
  if (target) target.scrollIntoView(); else window.scrollTo(0, quiet ? scroll : 0);
  // The control that had focus is gone with the old page: focus the same control on the new one (with the caret where
  // it was), or the main region.
  if (focused && !app.contains(document.activeElement)) {
    const again = findByKey(focused, app);
    (again || main).focus({preventScroll: true});
    if (again && caret) try { again.setSelectionRange(...caret); } catch { /* not a text field */ }
  }
  drawn = next;
  app.setAttribute('aria-busy', 'false');
}

// The page body as HTML without what was typed (text field values), so typing alone never counts as a page change.
function signature(body) {
  const copy = body.cloneNode(true);
  for (const el of copy.querySelectorAll('input:not([type]), input[type="text"], input[type="search"]')) el.removeAttribute('value');
  return copy.outerHTML;
}

// Form fields by id, or by their form and name (the GET filter forms).
function fieldKey(el) {
  return el.id ? '#' + el.id : el.name ? (el.form ? el.form.getAttribute('action') || '' : '') + '|' + el.name : null;
}
function fieldValue(el) { return el.type === 'checkbox' ? el.checked : el.value; }
function fieldValues(root) {
  const out = new Map();
  for (const el of root.querySelectorAll('input, select, textarea')) { const key = fieldKey(el); if (key && el.type !== 'hidden') out.set(key, fieldValue(el)); }
  return out;
}
// Fields whose value the captain changed since the page was drawn.
function typedFields() {
  const main = document.getElementById('main');
  if (!main || !drawn) return [];
  return [...fieldValues(main)].filter(([key, value]) => drawn.fields.has(key) && drawn.fields.get(key) !== value).map(([key, value]) => ({key, value}));
}
function restoreField(root, {key, value}) {
  const el = [...root.querySelectorAll('input, select, textarea')].find(x => fieldKey(x) === key);
  if (!el) return;
  if (el.type === 'checkbox') el.checked = value;
  else if (el.tagName !== 'SELECT' || [...el.options].some(o => o.value === value)) el.value = value;
}
function caretOf(el) {
  try { return el && typeof el.selectionStart === 'number' ? [el.selectionStart, el.selectionEnd, el.selectionDirection || 'none'] : null; } catch { return null; }
}
const interacting = () => composing || Date.now() - lastTyped < 1500;

// What an outside change did to a page with unsent input (format.js changeNote), compared with what the page showed
// before the first change since the bar was last cleared, so successive clock moves keep one up-to-date bar.
function noteChange(prev, next) {
  if (!dirty || !prev || !prev.watch || !next.watch || !prev.version || !next.version || prev.version.epoch !== next.version.epoch) { notice = null; return; }
  const base = notice ? notice.base : {asOf: prev.asOf, watch: prev.watch};
  const note = changeNote(base, next);
  notice = note ? {base, ...note} : null;
}

// The bars at the top of the page, which stay in sight while it scrolls: the change bar and what became of the actions
// cancelled without an answer. Brought up to date in place: the same words are left alone, so they are announced once.
function placeBars(main) {
  if (!main) return;
  const bars = [changeBar(main), ...shownRequests().map(requestBar)].filter(Boolean);
  let box = main.querySelector(':scope > .page-bars');
  if (!bars.length) { box?.remove(); return; }
  if (!box) main.prepend(box = h('div.page-bars', {role: 'status'}));
  if (box.textContent === bars.map(b => b.textContent).join('')) return;
  const inside = box.contains(document.activeElement) ? focusKey(document.activeElement) : null;
  box.replaceChildren(...bars);
  if (inside) (findByKey(inside, box) || main).focus({preventScroll: true});
}
// Takes a bar off the page; when its own button had the focus, the main region gets it.
function dropBar(bar) {
  const hadFocus = bar.contains(document.activeElement);
  placeBars(document.getElementById('main'));
  if (hadFocus) document.getElementById('main')?.focus({preventScroll: true});
}

// "What you entered is kept" only when a filled field is still there.
function changeBar(main) {
  if (!notice) return null;
  const filled = [...main.querySelectorAll('input, select, textarea')].some(el => !el.closest('form[method="get"]') && el.type !== 'hidden' && (el.type === 'checkbox' ? el.checked : el.value !== ''));
  const bar = h('div.changed-bar', icon(notice.clock ? 'clock' : 'alert', 'icon'),
    h('p', h('strong', notice.lead), ' ', notice.lines.join(' '), filled ? ' What you entered is kept.' : ''),
    h('button.btn.btn-outline.btn-small', {type: 'button', on: {click: () => { notice = null; dropBar(bar); }}}, 'Dismiss'));
  return bar;
}

// An action cancelled without an answer (cancelled.js): being checked, not known yet, not recorded, or recorded with its
// receipt. Only an answer can be dismissed.
function requestBar(request) {
  const {tone, lead, text} = cancelledText(request);
  const receipts = '/league/' + request.edition_id + '/team';
  const bar = h('div.request-bar.' + tone, icon(tone === 'warn' ? 'alert' : 'clock', 'icon'),
    h('p', h('strong', lead), ' ', text, request.receipt && location.pathname !== receipts ? [' Your receipts are on ', h('a', {href: receipts}, 'My team'), '.'] : null),
    request.state === 'absent' || request.state === 'recorded' ? h('button.btn.btn-outline.btn-small', {type: 'button', on: {click: () => { dismiss(request); dropBar(bar); }}}, 'Dismiss') : null);
  return bar;
}

// The review of an action TableRound had not answered was closed (review.js): say at once that it is being checked, and
// look. While TableRound cannot be reached, poll() looks again.
function cancelled(request) {
  followCancelled(request);
  placeBars(document.getElementById('main'));
  return catchUp();
}

function failure(error, route) {
  const notFoundCodes = ['unknown_edition', 'unknown_round', 'unknown_match', 'no_match'];
  if (notFoundCodes.includes(error.code)) {
    return {title: 'Not found', body: h('div.page.narrow', h('h1', 'Not found'), h('p', 'This league or match does not exist at Lantern Table.'), h('p', h('a', {href: '/'}, 'Back to leagues')))};
  }
  return {title: 'Unavailable', body: h('div.page.narrow', h('h1', 'TableRound is unavailable'),
    alertBox('error', null, h('p', errorText(error))),
    h('p', h('button.btn.btn-primary', {type: 'button', on: {click: () => render()}}, 'Try again')),
    h('p.muted', 'Page: ' + route.path))};
}

// On a phone each table shows one card per row (style.css); every cell carries its column name for that view, and the
// table keeps its roles for screen readers.
function labelTables(root) {
  for (const table of root.querySelectorAll('table.table')) {
    const heads = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
    table.setAttribute('role', 'table');
    for (const group of table.querySelectorAll('thead, tbody')) group.setAttribute('role', 'rowgroup');
    for (const row of table.querySelectorAll('tr')) row.setAttribute('role', 'row');
    for (const th of table.querySelectorAll('thead th')) th.setAttribute('role', 'columnheader');
    for (const row of table.querySelectorAll('tbody tr')) {
      [...row.children].forEach((cell, i) => {
        cell.setAttribute('role', cell.tagName === 'TH' ? 'rowheader' : 'cell');
        if (heads[i]) cell.dataset.label = heads[i];
      });
    }
  }
}

function railLink(href, iconName, label, active) {
  return h('a.rail-item' + (active ? '.active' : ''), {href, title: label, 'aria-label': label}, icon(iconName));
}

function rail(context) {
  const path = location.pathname;
  return h('nav.rail', {'aria-label': 'TableRound'}, h('div.rail-inner',
    h('a.rail-logo', {href: '/', title: 'TableRound by ' + VENUE.name, 'aria-label': 'TableRound home'}, h('span', {'aria-hidden': 'true'}, VENUE.name)),
    h('div.rail-group',
      railLink('/', 'search', 'Find a league', path === '/'),
      context ? h('a.rail-league.active', {href: '/league/' + context.ed.edition_id, title: context.ed.title, 'aria-label': context.ed.title},
        photo(leaguePhoto(context.ed))) : null),
    h('div.rail-group',
      railLink('/notices', 'bell', 'Notifications', path === '/notices'),
      railLink('/history', 'clock', 'History', path === '/history'),
      railLink('/help', 'help', 'Help and rules', path === '/help')),
    h('div.rail-account', {title: me ? 'Signed in as ' + me.name + ' (captain)' : 'Signed in'},
      h('span.rail-avatar', me ? me.name.slice(0, 1) : '·'), h('span.sr-only', me ? 'Signed in as ' + me.name : 'Signed in'))));
}

function sidebar({ed, team, asOf, standings}) {
  const base = '/league/' + ed.edition_id;
  const path = location.pathname;
  const first = ed.rounds[0].start, last = ed.rounds[ed.rounds.length - 1].start;
  const seated = ed.seats.filter(s => s.status === 'confirmed' || s.status === 'pending_reconfirmation').length;
  const canRegister = ed.phase === 'open' && (!team || ['not_entered', 'withdrawn', 'released', 'waitlist_left', 'waitlist_cancelled', 'waitlist_expired'].includes(team.standing));
  const nav = (href, iconName, label, extra) => h('a.side-link' + (path === href || (href !== base && path.startsWith(href + '/')) ? '.active' : ''), {href}, icon(iconName), h('span', label), extra || null);
  // The same rule and the same table as League Home, Past leagues and the Standings tab: once no match can change the
  // table the league is completed and its 1st place is rank 1 of standings.get.
  const result = finalResult(standings);
  const status = leagueStatus(ed, asOf, standings, result);
  return h('aside.sidebar', {'aria-label': 'League'}, h('div.side-inner',
    h('a.side-head', {href: base},
      photo(leaguePhoto(ed), '.side-badge'),
      // A long league name is cut with an ellipsis in the narrow desktop panel; the full name is its tooltip.
      h('span.side-title', h('strong', {title: ed.title}, ed.title), h('span.side-kind', 'League'))),
    canRegister ? h('a.btn.btn-primary.btn-block.side-cta', {href: base + '/register'}, team && team.standing === 'waitlisted' ? 'View my entry' : 'Register Now') :
      team && team.standing !== 'not_entered' ? h('a.btn.btn-outline.btn-block.side-cta', {href: base + '/team'}, 'My team: ' + team.name) : null,
    h('ul.side-meta',
      h('li', icon('calendar', 'icon icon-accent'), span(first, last)),
      h('li', icon('pin', 'icon icon-accent'), h('span', VENUE.name + ', ' + VENUE.street + ', ' + VENUE.city))),
    h('nav.side-nav', {'aria-label': 'League pages'},
      nav(base, 'home', 'Home'),
      nav(base + '/teams', 'people', 'Teams', ed.phase === 'cancelled' ? null : h('span.side-count', String(seated))),
      ed.phase === 'open' ? nav(base + '/register', 'pair', 'Register') : null,
      nav(base + '/event', 'dice', 'Doubles event'),
      team ? nav(base + '/team', 'shield', 'My team') : null,
      team ? nav(base + '/checkin', 'door', 'Check-in') : null),
    h('div.side-events',
      h('h3.caps', 'Events'),
      h('a.side-event' + (path.startsWith(base + '/event') ? '.active' : ''), {href: base + '/event'},
        h('span', 'Doubles'),
        h('small', result ? (result.first ? '1st place: ' + result.first.name : 'No official results') : status.label + ' · ' + span(first, first)))),
    h('p.side-clock', icon('clock', 'icon'), 'Shop time ', h('time', {datetime: asOf}, when(asOf)))));
}

// Same-origin links and GET filter forms navigate inside the page; every URL change (path or query) renders again.
document.addEventListener('click', event => {
  const a = event.target.closest('a[href]');
  if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || a.target) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || /\.\w+$/.test(url.pathname)) return;
  const samePage = url.pathname + url.search === location.pathname + location.search;
  if (samePage && url.hash) return;
  event.preventDefault();
  if (samePage) return render({quiet: true});
  navigate(url.pathname + url.search + url.hash);
});
document.addEventListener('submit', event => {
  const form = event.target;
  if (event.defaultPrevented || (form.getAttribute('method') || '').toLowerCase() !== 'get') return;
  event.preventDefault();
  const q = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (String(v).trim()) q.set(k, String(v).trim());
  const s = q.toString();
  navigate(new URL(form.action, location.href).pathname + (s ? '?' + s : ''));
});
window.addEventListener('popstate', () => { dirty = false; notice = null; render(); });
history.scrollRestoration = 'manual';
document.addEventListener('input', event => { if (app.contains(event.target)) lastTyped = Date.now(); }, true);
document.addEventListener('compositionstart', () => { composing = true; }, true);
document.addEventListener('compositionend', () => { composing = false; lastTyped = Date.now(); }, true);

// Changes made elsewhere (the desk, other captains, another Agent connection) and moves of the shop clock appear
// without reloading: the page re-reads when the window regains focus or becomes visible and every four seconds while
// visible, and redraws in place when Core's version moved (render live: what was typed is kept). Nothing is redrawn
// while a dialog is open, a page action is on its way or the captain is typing; on a page with unsent input the change
// bar says what changed (noteChange).
function poll() {
  if (document.hidden || document.querySelector('dialog[open]') || app.getAttribute('aria-busy') === 'true' || busy() || interacting()) return;
  catchUp();
}
// Everything here reads; no write is ever sent from a poll. First what became of the actions cancelled without an answer,
// then whether anything else changed.
async function catchUp() {
  const recorded = await settleCancelled();
  placeBars(document.getElementById('main'));
  // An action that was recorded after all is over for the page it was sent from, as after an ordinary confirmation: that
  // page is drawn from the new state, without what was entered for it. Any other page is redrawn in place, below.
  if (recorded.some(r => r.path === location.pathname)) { dirty = false; notice = null; await render({quiet: true}); return; }
  try { await read('editions.list', {scope: 'current'}); } catch { return; }
  const v = currentVersion();
  if (!v || !drawn || !drawn.version || sameVersion(v, drawn.version)) return;
  render({quiet: true, live: true});
}
setInterval(poll, 4000);
window.addEventListener('focus', poll);
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
onVersion(() => {});

render();
