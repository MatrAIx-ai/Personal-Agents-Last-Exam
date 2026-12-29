// MeepleTable controller for the shared Web Host.
// Same-origin CSS (/style.css), controller served at /app.js, pictures under
// /pictures/... from web.public. All state goes through the host MCP bridge
// (/session + /api/call); the page and the meepletable.* tools share one state.
import { esc, slugify, complexityBadge, complexityLabel, statusLabel, playersText, playerCountText, fmtWhen, fmtRange, cafeParts, matchesText, isUpcoming, isReadyToCheckIn, reservationState, sessionState, extendEndsAt, bestForBadge, gameRow, gamePicture, gamePictureCredit } from './src/view.js';

const app = document.getElementById('app');
let csrf = '';
let version = null;
let catalog = { games: {}, cafe: [] };
let games = [];           // last games.list result (server-filtered)
let allGames = [];        // unfiltered, for selects and slug lookup
let tables = [];
let reservations = [];
let waitlist = [];
let sessions = [];
let holds = [];
let cafeNow = null;       // café clock, reported by every tool result
let editingId = null;     // reservation being changed in the reserve form
let editingFrom = '';     // that booking's details when the form was filled
let editingTo = null;     // a change of it that got no answer: { details, action }
let detail = null;        // the game shown on the game page (games.get)
const cancelled = new Map(); // bookings cancelled here, kept in place until the page is left
let statusMsg = '';
let statusKind = '';
const library = { tab: 'category', category: '', letter: '', query: '', typed: '', players: '', maxMinutes: '', complexity: '', sort: 'featured', page: 0 };
// The signed-in user's own group in the delivered seed. Only this group's
// reservations, waitlist entries and sessions get action buttons; other
// groups are read-only. The backend enforces the same rule on every write.
const OWN_GROUP_ID = 'group-001';
const isOwn = record => record && record.group_id === OWN_GROUP_ID;
const ownFirst = rows => [...rows].sort((a, b) =>
  (isOwn(b) ? 1 : 0) - (isOwn(a) ? 1 : 0) ||
  Date.parse(a.starts_at || a.joined_at || a.checked_in_at) -
    Date.parse(b.starts_at || b.joined_at || b.checked_in_at));
const readOnly = '<span class="readonly">Another group — read only</span>';
// Form values survive a refused request: they are kept here and re-rendered.
const reserveForm = { date: '2026-11-21', time: '18:00', size: '4', duration: '120', table: '', game: '' };
const waitlistForm = { size: '4', game: '' };
// The problem report is kept for the game page it was written on.
const incidentForm = { page: '', copy: '', kind: '', note: '' };
const bookingDetails = r => JSON.stringify([r.table_id, Date.parse(r.starts_at), Date.parse(r.ends_at), r.group_size, r.game_id || null]);
function fillReserveForm(r) {
  editingFrom = bookingDetails(r);
  Object.assign(reserveForm, {
    ...cafeParts(r.starts_at),
    size: String(r.group_size), table: r.table_id,
    duration: String(Math.round((Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 60e3)),
    game: r.game_id ? slugify(gameTitle(r.game_id)) : '',
  });
}
function cafeFigure(cafe, cls = 'cafe-photo') {
  if (!cafe) return '';
  return `<figure class="cafe-figure"><img class="${cls}" src="${esc(cafe.picture)}" alt="Inside the café">${cafe.credit ? `<figcaption>${esc(cafe.credit)}</figcaption>` : ''}</figure>`;
}
const PAGE_SIZE = 25;

// The result message has one fixed element (see shell), so it is announced
// when it changes and, being sticky, stays in view on a scrolled page.
function setStatus(msg, kind = '') {
  statusMsg = msg; statusKind = kind;
  const el = document.getElementById('status');
  if (!el) return;
  el.className = `status ${kind}`.trim();
  el.textContent = msg;
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// noAnswer marks a request whose outcome is unknown: the connection broke,
// it took too long, or the host gave up waiting. A refusal is an answer.
async function request(url, method = 'GET', body) {
  let r, out;
  try {
    r = await fetch(url, { method, signal: AbortSignal.timeout(15000), headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {}, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) });
    out = await r.json();
  } catch { out = null; }
  if (r && [401, 403].includes(r.status)) throw new Error((out && out.error) || 'Access link required');
  if (!out || !r.ok) {
    const e = new Error('The café could not be reached. Check your connection, then press Refresh.');
    e.noAnswer = true;
    throw e;
  }
  return out;
}
const newer = (a, b) => !b || a.epoch > b.epoch || (a.epoch === b.epoch && a.revision > b.revision);
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  // The answer to a repeated request carries the version of its first run.
  if (r.version && newer(r.version, version)) version = r.version;
  if (r.cafe_now) cafeNow = r.cafe_now;
  if (!['ok', 'committed', 'ready'].includes(r.status)) {
    const e = new Error(r.message || r.status || 'Operation refused');
    e.code = r.status;
    throw e;
  }
  return r;
}
// Writes that got no answer, by action. The server keeps one receipt per
// request id, so sending the very same request again (same id, version and
// arguments) returns the first result instead of doing the action twice.
const unanswered = new Map();
async function write(name, args, action = JSON.stringify([name, args])) {
  if (!version) await loadAll();
  const seen = version;
  const earlier = unanswered.get(action);
  if (earlier) {
    try { return await send(name, earlier, action); } catch (e) {
      // Stale: the earlier try never went through, so this is a first one.
      if (e.code !== 'stale_version') throw e;
    }
  }
  try {
    return await send(name, { ...args, expected_version: seen, request_id: 'web-' + crypto.randomUUID() }, action);
  } catch (e) {
    if (e.code === 'stale_version') throw new Error('This page was out of date and has been refreshed. Please try again.');
    throw e;
  }
}
async function send(name, request, action) {
  unanswered.set(action, request);
  const answered = () => {
    // Once another action is answered, pressing an old one again is a new
    // action (hold, release, hold). A problem report stands on its own.
    for (const key of [...unanswered.keys()])
      if (key === action || !key.includes('incidents.report')) unanswered.delete(key);
  };
  for (const wait of [800, 2500, 0]) {
    try {
      const result = await call(name, request);
      answered();
      return result;
    } catch (e) {
      if (!e.noAnswer) { answered(); throw e; }
      if (!wait) {
        e.message = 'The café did not answer, so this may or may not have gone through. Check this page, then press the same button again if it is needed: it will not be done twice.';
        throw e;
      }
      setStatus('No answer yet — trying again…');
      await pause(wait);
    }
  }
}
// One action at a time. Its buttons stay disabled until the write, the
// reload and the redraw are all finished, and for at least QUIET_MS after
// the press, so the second click of a double click never acts: not on the
// same button, nor on whatever the redraw put in its place.
const QUIET_MS = 600;
let busy = false;
let locked = [];
function lock() {
  for (const b of app.querySelectorAll('button')) if (!b.disabled) { b.disabled = true; locked.push(b); }
}
// Nor does that second click open a link that a redraw or a scroll has just
// put under the pointer. The keyboard is not affected.
let quietRuns = 0;
function quiet() {
  const page = document.getElementById('page'), run = ++quietRuns;
  if (!page) return;
  page.className = 'quiet';
  setTimeout(() => { if (run === quietRuns) page.className = ''; }, QUIET_MS);
}
function unlock() {
  for (const b of locked) if (b.isConnected) b.disabled = false;
  locked = [];
}
async function act(fn, reload = true) {
  if (busy) return;
  busy = true;
  const atLeast = pause(QUIET_MS);
  rememberFocus();
  lock();
  quiet();
  setStatus('');
  try { await fn(); } catch (e) { setStatus(e.message, 'error'); }
  await draw(reload);
  await atLeast;
  busy = false;
  unlock();
  restoreFocus();
}
// A question before an action that cannot be undone. It opens in the half
// of the window the press did not come from and its confirming button
// starts disabled, so a second click at the same place cannot confirm;
// Enter and Escape both keep things as they are.
function ask(from, { title, text, yes, no }) {
  return new Promise(resolve => {
    const box = document.getElementById('ask');
    const spot = from.getBoundingClientRect();
    box.className = `ask ${spot.top + spot.height / 2 < window.innerHeight / 2 ? 'ask-low' : 'ask-high'}`;
    box.innerHTML = `<h2 id="ask-title">${esc(title)}</h2><p>${esc(text)}</p>
      <p class="ask-actions"><button type="button" class="btn" id="ask-no" autofocus>${esc(no)}</button>
      <button type="button" class="btn btn-ghost" id="ask-yes" disabled>${esc(yes)}</button></p>`;
    const confirm = document.getElementById('ask-yes');
    const answer = value => { resolve(value); if (box.open) box.close(); };
    confirm.onclick = () => answer(true);
    document.getElementById('ask-no').onclick = () => answer(false);
    box.onclose = () => { if (!box.open) { answer(false); box.innerHTML = ''; } };
    box.showModal();
    setTimeout(() => { confirm.disabled = false; }, QUIET_MS);
  });
}
// Focus goes back to the control it was on after a redraw or an action,
// found again by what the control is for.
const FOCUS_KEYS = ['data-focus', 'id', 'data-tab', 'data-letter', 'data-complexity', 'data-checkin', 'data-change', 'data-extend', 'data-accept', 'href'];
let focusAt = null;
const focusLost = () => !document.activeElement || document.activeElement === document.body;
function focusKey() {
  if (focusLost()) return null;
  const el = document.activeElement;
  const key = FOCUS_KEYS.find(k => el.hasAttribute(k));
  if (!key) return null;
  const caret = key === 'id' && el.selectionStart != null ? [el.selectionStart, el.selectionEnd] : null;
  return { selector: `[${key}="${el.getAttribute(key)}"]`, caret };
}
function rememberFocus() { focusAt = focusKey() || focusAt; }
function restoreFocus() {
  if (!focusAt) return;
  if (!focusLost()) { focusAt = null; return; }
  const page = document.getElementById('page');
  const el = (page && page.querySelectorAll(focusAt.selector)[0]) || app.querySelectorAll(focusAt.selector)[0];
  if (busy && (!el || el.disabled)) return; // once the action is finished
  // A control that is gone or switched off leaves the result message.
  const target = el && !el.disabled ? el : document.getElementById('status');
  if (target) target.focus({ preventScroll: true });
  if (target === el && focusAt.caret) el.setSelectionRange(...focusAt.caret);
  focusAt = null;
}
async function loadGames() {
  if (!(library.query || library.players || library.maxMinutes || library.complexity)) { games = allGames; return; }
  const args = { limit: 500 };
  if (library.query) args.query = library.query;
  if (library.players) args.player_count = Number(library.players);
  if (library.maxMinutes) args.max_minutes = Number(library.maxMinutes);
  if (library.complexity) args.complexity = library.complexity;
  games = (await call('meepletable.games.list', args)).items || [];
}
async function loadAll(view = route().view) {
  const jobs = [
    call('meepletable.games.list', { limit: 500 }).then(r => { allGames = r.items || []; }),
    call('meepletable.tables.list', { limit: 100 }).then(r => { tables = r.items || []; }),
    call('meepletable.holds.list', { limit: 500, status: 'active' }).then(r => { holds = r.items || []; })
  ];
  if (view === 'mt-reserve-table' || view === 'mt-session') {
    jobs.push(call('meepletable.reservations.list', { limit: 500, status: 'confirmed' })
      .then(r => { reservations = (r.items || []).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)); }));
  }
  if (view === 'mt-waitlist') {
    jobs.push(Promise.all([
      call('meepletable.waitlist.list', { limit: 500, status: 'waiting' }),
      call('meepletable.waitlist.list', { limit: 500, status: 'offered' })
    ]).then(([w, o]) => { waitlist = [...(o.items || []), ...(w.items || [])].sort((a, b) => Date.parse(b.joined_at) - Date.parse(a.joined_at)); }));
  }
  if (view === 'mt-session') {
    jobs.push(call('meepletable.sessions.list', { limit: 500, status: 'active' }).then(r => { sessions = r.items || []; }));
  }
  await Promise.all(jobs);
  await loadGames();
}
const gameById = id => allGames.find(g => g.id === id);
const gameTitle = id => (gameById(id) || {}).title || 'A game from the library';
const tableName = id => (tables.find(t => t.id === id) || {}).name || 'your table';
// A hold whose session ended at closing reads released from
// holds.list (derived_status), so it never offers Release hold;
// the game page offers Hold a copy again instead.
const holdIsActive = h => (h.derived_status || h.status) === 'active';
const ownHoldForGame = gameId => holds.find(h => h.game_id === gameId && isOwn(h) && holdIsActive(h));
// 'in_session' when the held copy is on the table (no Release hold then),
// true for a plain hold, false when the group holds no copy.
const ownHoldState = gameId => {
  const hold = ownHoldForGame(gameId);
  if (!hold) return false;
  return hold.copy_status === 'in_session' ? 'in_session' : true;
};
const when = iso => fmtWhen(iso, cafeNow);
// A booking inside its 30-minute grace reads "Late — table held until
// …", not plain "Confirmed"; past the grace it is a no-show and drops
// out of Upcoming / Ready altogether (isUpcoming / isReadyToCheckIn).
const reservationLabel = r => reservationState(r, cafeNow) === 'late'
  ? `Late — table held until ${when(new Date(Date.parse(r.starts_at) + 30 * 60e3).toISOString())}`
  : statusLabel(reservationState(r, cafeNow));
// Café-local date and time of the form as an ISO time. A year typed with
// five digits comes out of the date field as "12026-11-21".
function cafeTime(date, time) {
  if (!date) throw new Error('Please choose a date for your booking.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)))
    throw new Error(`“${date}” is not a date we can book. Please enter it with a four-digit year.`);
  return `${date}T${time}:00${laOffset(date)}`;
}
function laOffset(dateStr) {
  // America/Los_Angeles offset for a YYYY-MM-DD date (DST: 2nd Sun Mar - 1st Sun Nov).
  const [y, m, d] = dateStr.split('-').map(Number);
  const nthSunday = (yy, mm, n) => { const first = new Date(Date.UTC(yy, mm - 1, 1)); return 1 + ((7 - first.getUTCDay()) % 7) + (n - 1) * 7; };
  const dstStart = Date.UTC(y, 2, nthSunday(y, 3, 2));
  const dstEnd = Date.UTC(y, 10, nthSunday(y, 11, 1));
  const when = Date.UTC(y, m - 1, d);
  return when >= dstStart && when < dstEnd ? '-07:00' : '-08:00';
}
function header() {
  const link = (route, label) => `<a href="#/${route}" data-nav="${route}">${label}</a>`;
  return `<header class="topbar"><a class="brand" href="#/mt-game-library"><img class="brand-logo" src="/logo.png" alt="">Meeple<small>Table Café</small></a>
    <nav class="topnav" aria-label="MeepleTable">${link('mt-game-library', 'Game Library')}${link('mt-reserve-table', 'Reservations')}${link('mt-waitlist', 'Waitlist')}${link('mt-session', 'Session')}
    <button type="button" id="refresh">Refresh</button></nav></header>`;
}
function footer() {
  return `<footer class="footer"><div class="footer-inner">
    <div><h3>Find Us</h3><a href="#/mt-reserve-table">Reserve a table</a><a href="#/mt-waitlist">Join the waitlist</a></div>
    <div><h3>Learn More</h3><a href="#/mt-game-library">Game library</a><a href="#/mt-session">Your session</a></div>
    <div><h3>Events</h3><a href="#/mt-game-library?sort=new">New arrivals</a><a href="#/mt-reserve-table">Group bookings</a></div>
    <div><h3>Follow Us</h3><a href="#/mt-game-library">Browse 300 games</a></div>
    <p class="fine">MeepleTable board game café — walk-ins welcome, reservations recommended.</p></div></footer>`;
}
// The frame is built once: top bar, result message, question and footer
// stay, and only the page between them is replaced.
function shell(current, main, wide = false) {
  if (!document.getElementById('page')) {
    app.innerHTML = `${header()}<main id="main"><p id="status" class="status" role="status" aria-live="polite" tabindex="-1"></p><div id="page"></div></main>
      <dialog id="ask" class="ask" aria-labelledby="ask-title"></dialog>${footer()}`;
    document.getElementById('refresh').onclick = () => act(async () => { await loadAll(); cancelled.clear(); setStatus('Refreshed from the café state.', 'ok'); }, false);
    setStatus(statusMsg, statusKind);
  }
  for (const a of app.querySelectorAll('[data-nav]')) {
    if (a.dataset.nav === current) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.getElementById('main').className = wide ? 'container-wide' : 'container';
  document.getElementById('page').innerHTML = main;
  if (busy) lock();
}
// Library controls only change what is shown: the choice is kept at once
// and the next redraw applies it. fetchGames when the server filters by it.
function browse(change, fetchGames = false) {
  Object.assign(library, { page: 0 }, change);
  gamesDue = gamesDue || fetchGames;
  setStatus('');
  draw(false);
}
function categories() {
  return [...new Set(allGames.flatMap(g => g.categories || []))].sort();
}
function visibleGames() {
  let rows = games.filter(g =>
    (!library.category || (g.categories || []).includes(library.category)) &&
    (!library.letter || g.title.toUpperCase().startsWith(library.letter)));
  if (library.sort === 'az') rows.sort((a, b) => a.title.localeCompare(b.title));
  else if (library.sort === 'new') rows.sort((a, b) => String(b.acquired_at).localeCompare(String(a.acquired_at)));
  // Featured is the catalogue order (best-known titles pinned first in
  // the source catalogue; the game id carries that order), not the
  // server's acquired_at order, so the first featured page shows the
  // café's headline games.
  else rows.sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
  return rows;
}
function drawLibrary() {
  const rows = visibleGames();
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  library.page = Math.min(library.page, pages - 1);
  const pageRows = rows.slice(library.page * PAGE_SIZE, (library.page + 1) * PAGE_SIZE);
  const availability = new Map(pageRows.map(g => [g.id, g.copies_available ?? null]));
  const tabBtn = (id, label) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${library.tab === id}">${label}</button>`;
  let panel = '';
  if (library.tab === 'category') {
    panel = `<label class="field">Browse by category<select id="f-category"><option value="">All categories</option>${categories().map(c => `<option ${c === library.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`;
  } else if (library.tab === 'az') {
    panel = `<div class="letters" role="group" aria-label="Browse by letter">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => `<button type="button" data-letter="${l}" aria-pressed="${library.letter === l}">${l}</button>`).join('')}<button type="button" data-letter="" aria-pressed="${!library.letter}">All</button></div>`;
  } else {
    panel = `<label class="field">Search by title<input id="f-query" type="search" placeholder="Game title" value="${esc(library.typed)}"></label>`;
  }
  const pill = (value, label) => `<button type="button" data-complexity="${value}" aria-pressed="${library.complexity === value}">${label}</button>`;
  shell('mt-game-library', `
    <h1>Game Library</h1>
    <p class="intro">Browse our board game library and find your perfect match. Filter by players, playing time and complexity, or search by title. It is time to join the game!</p>
    <div class="pills" role="group" aria-label="Complexity">${pill('', 'All Games')}${pill('light', 'Easy')}${pill('medium', 'Medium')}${pill('heavy', 'Hard')}</div>
    <div class="tabs" role="tablist">${tabBtn('category', 'Category')}${tabBtn('az', 'A/Z')}${tabBtn('search', 'Search')}</div>
    <div class="tab-panel">${panel}</div>
    <div class="filters">
      <label>Players<select id="f-players"><option value="">Any number</option>${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${String(n) === library.players ? 'selected' : ''}>${playerCountText(n)}</option>`).join('')}</select></label>
      <label>Max playing time<select id="f-time"><option value="">Any length</option>${[30, 45, 60, 90, 120].map(n => `<option value="${n}" ${String(n) === library.maxMinutes ? 'selected' : ''}>Up to ${n} min</option>`).join('')}</select></label>
      <label>Sort<select id="f-sort">
        <option value="featured" ${library.sort === 'featured' ? 'selected' : ''}>Featured</option>
        <option value="new" ${library.sort === 'new' ? 'selected' : ''}>New Arrivals</option>
        <option value="az" ${library.sort === 'az' ? 'selected' : ''}>A to Z</option></select></label>
    </div>
    <p id="results" class="results" tabindex="-1">${esc(matchesText(rows.length))}.</p>
    <table class="library-table"><thead><tr><th>Photo</th><th>Game</th><th>On the shelf</th><th></th></tr></thead>
    <tbody>${pageRows.map(g => gameRow(g, catalog, availability.get(g.id), ownHoldState(g.id))).join('') || '<tr><td colspan="4" class="empty">No games match those filters yet.</td></tr>'}</tbody></table>
    <div class="pager"><button type="button" class="btn btn-ghost btn-small" id="page-prev" ${library.page === 0 ? 'disabled' : ''}>Previous</button>
    <span>Page ${library.page + 1} of ${pages}</span>
    <button type="button" class="btn btn-ghost btn-small" id="page-next" ${library.page >= pages - 1 ? 'disabled' : ''}>Next</button></div>`);
  // Category, letter and search text each belong to one tab. Only the open
  // tab is shown, so opening another one clears them: no hidden filter.
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    if (b.dataset.tab !== library.tab) browse({ tab: b.dataset.tab, category: '', letter: '', query: '', typed: '' }, true);
  });
  app.querySelectorAll('[data-complexity]').forEach(b => b.onclick = () => browse({ complexity: b.dataset.complexity }, true));
  app.querySelectorAll('[data-letter]').forEach(b => b.onclick = () => browse({ letter: b.dataset.letter }));
  const cat = document.getElementById('f-category');
  if (cat) cat.onchange = () => browse({ category: cat.value });
  const q = document.getElementById('f-query');
  if (q) {
    const search = () => { const query = q.value.trim(); if (query !== library.query) browse({ query, typed: q.value }, true); };
    q.oninput = () => { library.typed = q.value; };
    q.onchange = search;
    q.onkeydown = e => { if (e.key === 'Enter') search(); };
  }
  document.getElementById('f-players').onchange = e => browse({ players: e.target.value }, true);
  document.getElementById('f-time').onchange = e => browse({ maxMinutes: e.target.value }, true);
  document.getElementById('f-sort').onchange = e => browse({ sort: e.target.value });
  // Another page of the list starts at its top, focus included.
  const turn = by => { toResults = true; browse({ page: library.page + by }); };
  document.getElementById('page-prev').onclick = () => turn(-1);
  document.getElementById('page-next').onclick = () => turn(1);
  bindHoldButtons();
}
function bindHoldButtons() {
  app.querySelectorAll('[data-hold]').forEach(b => b.onclick = () => act(async () => {
    const game = allGames.find(g => slugify(g.title) === b.dataset.hold);
    await write('meepletable.games.hold', { game_id: game.id });
    setStatus(`${game.title} is held for your group at the counter.`, 'ok');
  }));
  app.querySelectorAll('[data-release-hold]').forEach(b => b.onclick = () => act(async () => {
    const game = allGames.find(g => slugify(g.title) === b.dataset.releaseHold);
    const hold = game && ownHoldForGame(game.id);
    if (!hold) throw new Error('That hold is no longer active.');
    await write('meepletable.games.release_hold', { hold_id: hold.id });
    setStatus(`Hold released — ${game.title} is back on the shelf.`, 'ok');
  }));
}
const gameBySlug = slug => allGames.find(g => slugify(g.title) === slug);
function drawDetail(slug, params) {
  if (!gameBySlug(slug)) {
    shell('mt-game-library', `<h1>Game not found</h1>
      <p class="empty">That game is not in the library. <a href="#/mt-game-library">Back to the game library</a></p>`);
    return;
  }
  const pic = gamePicture(detail, catalog);
  const copies = detail.copies || [];
  const available = copies.filter(c => c.status === 'available').length;
  // Reportable copies: shelf copies, plus the copy at your own table
  // (labelled as such). Another group's in-session copy is never
  // offered. Arriving from your session row (?report=table) preselects
  // your table copy, so the report cannot land on a shelf copy instead.
  const ownHold = ownHoldForGame(detail.id);
  const ownCopyId = ownHold && ownHold.copy_status === 'in_session' ? ownHold.copy_id : null;
  // Every action redraws the page, so what the user has typed or chosen
  // in the report is kept and drawn again until it is sent.
  const incidentPage = `${slug}?${params || ''}`;
  if (incidentForm.page !== incidentPage) Object.assign(incidentForm, { page: incidentPage, copy: '', kind: '', note: '' });
  const chosenCopy = (c, i) => incidentForm.copy ? incidentForm.copy === String(i)
    : params && params.get('report') === 'table' && c.id === ownCopyId;
  const reportOptions = copies.map((c, i) => ({ c, i }))
    .filter(({ c }) => c.status !== 'in_session' || c.id === ownCopyId)
    .map(({ c, i }) => `<option value="${i}" ${chosenCopy(c, i) ? 'selected' : ''}>Copy ${i + 1} (${c.id === ownCopyId ? 'At your table' : esc(statusLabel(c.status))})</option>`)
    .join('') || '<option value="">All copies are in session — tell the counter</option>';
  shell('mt-game-library', `
    <p><a href="#/mt-game-library">← Back to the game library</a></p>
    <div class="detail-grid">
      ${pic ? `<figure class="cafe-figure"><img class="detail-photo" src="${esc(pic)}" alt="${esc(detail.title)}">${gamePictureCredit(detail, catalog) ? `<figcaption>${esc(gamePictureCredit(detail, catalog))}</figcaption>` : ''}</figure>` : ''}
      <div>
        <h1>${esc(detail.title)}</h1>
        <div class="game-badges">${complexityBadge(detail.complexity)}${bestForBadge(detail)}</div>
        <table class="meta-table">
          <tr><th>Players</th><td>${esc(playersText(detail))}</td></tr>
          <tr><th>Playing time</th><td>${esc(detail.playing_time_minutes)} minutes</td></tr>
          <tr><th>Complexity</th><td>${esc(complexityLabel(detail.complexity))}</td></tr>
          <tr><th>Category</th><td>${esc((detail.categories || []).join(' · '))}</td></tr>
          ${detail.teach_time_minutes ? `<tr><th>Teach time</th><td>About ${esc(detail.teach_time_minutes)} minutes with our staff</td></tr>` : ''}
          ${detail.year_published ? `<tr><th>Published</th><td>${esc(detail.year_published)}</td></tr>` : ''}
          <tr><th>On the shelf</th><td>${available} of ${copies.length} copies available</td></tr>
        </table>
        <p>${ownHoldState(detail.id) === 'in_session'
          ? `<button type="button" class="btn btn-ghost" disabled title="On your table; it returns when the session ends">In session</button>`
          : ownHoldForGame(detail.id)
          ? `<button type="button" class="btn btn-ghost" data-release-hold="${esc(slugify(detail.title))}" data-focus="copy-${esc(slugify(detail.title))}">Release hold</button>`
          : `<button type="button" class="btn" data-hold="${esc(slugify(detail.title))}" data-focus="copy-${esc(slugify(detail.title))}" ${available === 0 ? 'disabled' : ''}>Hold a copy</button>`}
        <a class="btn btn-ghost" href="#/mt-reserve-table?game=${esc(slugify(detail.title))}">Reserve a table</a></p>
        <h2>Copies</h2>
        <ul class="table-list">${copies.map((c, i) => `<li><span>Copy ${i + 1}</span><span>${esc(statusLabel(c.status))}${c.condition_note ? ' — ' + esc(c.condition_note) : ''}</span></li>`).join('') || '<li>No copies on file.</li>'}</ul>
        <h2>Report a problem</h2>
        <form id="incident-form" class="booking-form">
          <div class="form-row">
            <label class="field">Copy<select id="incident-copy">${reportOptions}</select></label>
            <label class="field">Problem<select id="incident-kind">
              ${[['missing_pieces', 'Missing pieces'], ['damage', 'Damage'], ['worn_components', 'Worn components']].map(([v, label]) => `<option value="${v}" ${v === incidentForm.kind ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
          </div>
          <label class="field">What did you notice? (required)<textarea id="incident-note" rows="3" required maxlength="1000" placeholder="Tell the counter what is missing or damaged">${esc(incidentForm.note)}</textarea></label>
          <p><button type="submit" class="btn" id="incident-submit">Report incident</button></p>
        </form>
      </div>
    </div>`);
  bindHoldButtons();
  document.getElementById('incident-copy').onchange = e => { incidentForm.copy = e.target.value; };
  document.getElementById('incident-kind').onchange = e => { incidentForm.kind = e.target.value; };
  document.getElementById('incident-note').oninput = e => { incidentForm.note = e.target.value; };
  document.getElementById('incident-form').onsubmit = e => {
    e.preventDefault();
    act(async () => {
      const description = document.getElementById('incident-note').value.trim();
      if (!description) throw new Error('Please describe what you noticed so staff can check the copy.');
      const copy = copies[Number(document.getElementById('incident-copy').value)];
      if (!copy) throw new Error('All copies are in session — please tell the counter.');
      await write('meepletable.incidents.report', { copy_id: copy.id, kind: document.getElementById('incident-kind').value, description });
      Object.assign(incidentForm, { copy: '', kind: '', note: '' });
      setStatus(copy.id === ownCopyId
        ? 'Thanks — the incident was recorded; staff will check your copy when your session ends.'
        : 'Thanks — the incident was recorded and the copy flagged for staff.', 'ok');
    });
  };
}
function gameOptions(selectedSlug) {
  return `<option value="">No game yet — decide at the café</option>` +
    [...allGames].sort((a, b) => a.title.localeCompare(b.title))
      .map(g => `<option value="${esc(slugify(g.title))}" ${slugify(g.title) === selectedSlug ? 'selected' : ''}>${esc(g.title)} (${esc(playersText(g))}, ${esc(g.playing_time_minutes)} min)</option>`).join('');
}
function drawReserve(params) {
  // The address names the game once, when Reserve a table opens the form
  // for a new booking. It is then stripped (as with ?sort), so a later
  // redraw never replaces the game chosen in the form.
  if (params.get('game')) {
    reserveForm.game = params.get('game');
    editingId = null;
    history.replaceState(history.state, '', location.pathname + '#/mt-reserve-table');
  }
  const cafe = catalog.cafe[0];
  let editing = editingId ? reservations.find(r => r.id === editingId) : null;
  // The form follows the booking it changes: moved elsewhere meanwhile
  // (over MCP, say), it shows the booking as it is now, so saving again
  // cannot put the old details back.
  if (editingId && !editing) {
    editingId = null;
    setStatus(`${statusMsg} That reservation can no longer be changed.`.trim(), 'error');
  } else if (editing && editingTo && editingTo.details === bookingDetails(editing)) {
    // The change that got no answer did go through.
    unanswered.delete(editingTo.action);
    setStatus(`Your change went through: ${tableName(editing.table_id)} for ${editing.group_size} on ${when(editing.starts_at)}.`, 'ok');
    editingId = null;
  } else if (editing && bookingDetails(editing) !== editingFrom) {
    fillReserveForm(editing);
    setStatus(`${statusMsg} Your reservation was changed elsewhere; the form now shows it as it is.`.trim(), statusKind);
  }
  if (!editingId) { editing = null; editingTo = null; }
  const timeOptions = [...new Set(['08:00', '09:00', '10:00', '12:00', '14:00', '16:00', '17:00', '18:00', '19:00', '20:00', reserveForm.time])].sort();
  const durationOptions = [['60', '1 hour'], ['90', '1.5 hours'], ['120', '2 hours'], ['180', '3 hours']];
  if (!durationOptions.some(([v]) => v === reserveForm.duration))
    durationOptions.push([reserveForm.duration, `${reserveForm.duration} minutes`]);
  durationOptions.sort((a, b) => Number(a[0]) - Number(b[0]));
  const upcoming = reservations.filter(r => !cancelled.has(r.id) && isUpcoming(r, cafeNow));
  // A booking cancelled here stays in its place without buttons until the
  // page is left, so no other booking moves up under the pointer.
  const shown = [...upcoming, ...cancelled.values()]
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  shell('mt-reserve-table', `
    <h1 class="centered">Make a Reservation</h1>
    <div class="columns">
      <section class="col-main">
        <h2>${editing ? 'Change your reservation' : 'Book a table'}</h2>
        <form id="reserve-form" class="booking-form">
          <div class="form-row">
            <label class="field">Date<input id="r-date" type="date" required ${cafeNow ? `min="${esc(cafeParts(cafeNow).date)}"` : ''} value="${esc(reserveForm.date)}"></label>
            <label class="field">Time<select id="r-time">${timeOptions.map(t => `<option ${t === reserveForm.time ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          </div>
          <div class="form-row">
            <label class="field">Party size<select id="r-size">${[...new Set([2, 3, 4, 5, 6, 7, 8, Number(reserveForm.size)])].sort((a, b) => a - b).map(n => `<option ${String(n) === reserveForm.size ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
            <label class="field">Duration<select id="r-duration">${durationOptions.map(([v, label]) => `<option value="${v}" ${v === reserveForm.duration ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
          </div>
          <label class="field">Table<select id="r-table"></select></label>
          <label class="field">Game to have ready<select id="r-game">${gameOptions(reserveForm.game)}</select></label>
          <p><button type="submit" class="btn" id="reserve-submit">${editing ? 'Save changes' : 'Reserve table'}</button>
          ${editing ? '<button type="button" class="btn btn-ghost" id="cancel-change">Cancel change</button>' : ''}</p>
        </form>
      </section>
      <aside class="col-side">
        <h2>Good to know</h2>
        ${cafeFigure(cafe)}
        <ul class="policies">
          <li>We are open <strong>8:00 AM to 11:00 PM</strong> every day.</li>
          <li>Table reservations run up to <strong>3 hours</strong>; ask at the counter to extend.</li>
          <li>Walk-ins are welcome all week, but reservations are recommended on weekends.</li>
          <li>We can hold a game copy at the counter for your group.</li>
          <li>Running late? Your table is held for 30 minutes past the booking time.</li>
        </ul>
        <h2>Tables</h2>
        <ul class="table-list">${tables.map(t => `<li><span>${esc(t.name)}</span><span>seats ${esc(t.capacity)} · ${esc(statusLabel(t.status))}</span></li>`).join('')}</ul>
      </aside>
    </div>
    <h2>Upcoming reservations (${upcoming.length})</h2>
    <div class="rows">${ownFirst(shown).map(r => `
      <div class="row-card"><div class="row-main">
        <div class="row-title">${isOwn(r) ? 'Your group · ' : ''}${esc(tableName(r.table_id))} for ${esc(r.group_size)}</div>
        <div class="row-sub">${esc(fmtRange(r.starts_at, r.ends_at, cafeNow))}${r.game_id ? ' · ' + esc(gameTitle(r.game_id)) : ''} · ${esc(reservationLabel(r))}</div></div>
        <div class="row-actions">${cancelled.has(r.id) ? `<span class="readonly" tabindex="-1" data-focus="cancel-${esc(r.id)}">Booking cancelled</span>` : isOwn(r) ? `
          <button type="button" class="btn btn-small" data-checkin="${esc(r.id)}">Check in</button>
          <button type="button" class="btn btn-ghost btn-small" data-change="${esc(r.id)}">Change</button>
          <button type="button" class="btn btn-ghost btn-small" data-cancel="${esc(r.id)}" data-focus="cancel-${esc(r.id)}">Cancel</button>` : readOnly}
        </div></div>`).join('') || '<p class="empty">No upcoming reservations yet.</p>'}</div>`, true);
  const sizeSel = document.getElementById('r-size');
  const tableSel = document.getElementById('r-table');
  const fillTables = () => {
    const size = Number(sizeSel.value);
    const fitting = tables.filter(t => t.capacity >= size);
    tableSel.innerHTML = fitting.map(t => `<option value="${esc(t.id)}">${esc(t.name)} — seats ${esc(t.capacity)}</option>`).join('')
      || '<option value="">No table seats that many</option>';
    if (fitting.some(t => t.id === reserveForm.table)) tableSel.value = reserveForm.table;
    reserveForm.table = tableSel.value;
  };
  sizeSel.onchange = () => { reserveForm.size = sizeSel.value; fillTables(); };
  tableSel.onchange = () => { reserveForm.table = tableSel.value; };
  document.getElementById('r-date').onchange = e => { reserveForm.date = e.target.value; };
  document.getElementById('r-time').onchange = e => { reserveForm.time = e.target.value; };
  document.getElementById('r-duration').onchange = e => { reserveForm.duration = e.target.value; };
  document.getElementById('r-game').onchange = e => { reserveForm.game = e.target.value; };
  fillTables();
  const cancelChange = document.getElementById('cancel-change');
  if (cancelChange) cancelChange.onclick = () => { editingId = null; setStatus('Change cancelled; your reservation is unchanged.'); draw(false); };
  document.getElementById('reserve-form').onsubmit = e => {
    e.preventDefault();
    if (busy) return;
    const submitBtn = document.getElementById('reserve-submit');
    // Save every field first, so a refused request re-renders the form
    // exactly as the user filled it instead of resetting it.
    Object.assign(reserveForm, {
      date: document.getElementById('r-date').value,
      time: document.getElementById('r-time').value,
      size: sizeSel.value, table: tableSel.value,
      duration: document.getElementById('r-duration').value,
      game: document.getElementById('r-game').value,
    });
    const tableId = tableSel.value;
    act(async () => {
      submitBtn.textContent = editingId ? 'Saving…' : 'Reserving…';
      const { date, time } = reserveForm;
      const game = gameBySlug(reserveForm.game);
      const startsAt = cafeTime(date, time);
      const endsAt = new Date(Date.parse(startsAt) + Number(reserveForm.duration) * 60e3).toISOString();
      const args = { table_id: tableId, starts_at: startsAt, ends_at: endsAt,
        group_size: Number(reserveForm.size) };
      // Update names the game explicitly (null clears it); create omits it.
      if (game) args.game_id = game.id;
      else if (editingId) args.game_id = null;
      // "Will be held" is said only when a copy really was set aside
      // (or already was, for this reservation); when no copy is free
      // the message says so instead of promising one, and when the hold
      // got no clear answer it says that.
      const holdNote = async reservationId => {
        if (!game) return '';
        const heldNote = ` ${game.title} will be held at the counter.`;
        if (holds.some(h => h.reservation_id === reservationId && h.game_id === game.id && holdIsActive(h))) return heldNote;
        try { await write('meepletable.games.hold', { game_id: game.id, reservation_id: reservationId }); return heldNote; }
        catch (e) {
          return e.code === 'invalid_state' ? ` No copy of ${game.title} could be set aside, so please ask at the counter.`
            : ` We could not confirm that a copy of ${game.title} is set aside, so please ask at the counter.`;
        }
      };
      const booked = `${tableName(args.table_id)} for ${args.group_size} on ${when(startsAt)}.`;
      if (editingId) {
        const id = editingId, action = `update:${id}`;
        // One change per booking can be unanswered: a different one (the
        // form was edited since) is a new action.
        const details = bookingDetails(args);
        if (!editingTo || editingTo.details !== details) unanswered.delete(action);
        editingTo = { details, action };
        try { await write('meepletable.reservations.update', { reservation_id: id, ...args }, action); }
        catch (e) { if (!e.noAnswer) editingTo = null; throw e; }
        const note = await holdNote(id);
        editingId = null;
        setStatus(`Reservation updated: ${booked}${note}`, 'ok');
      } else {
        const created = await write('meepletable.reservations.create', args);
        setStatus(`Reserved ${booked}${await holdNote(created.id)}`, 'ok');
      }
    });
  };
  bindReservationButtons();
}
function bindReservationButtons() {
  app.querySelectorAll('[data-checkin]').forEach(b => b.onclick = () => act(async () => {
    const reservation = reservations.find(r => r.id === b.dataset.checkin);
    const result = await write('meepletable.sessions.check_in', { reservation_id: b.dataset.checkin });
    if (editingId === b.dataset.checkin) editingId = null;
    const session = result.item || {};
    const startsFuture = cafeNow && Date.parse(session.checked_in_at) > Date.parse(cafeNow);
    let msg = startsFuture
      ? `You're checked in — your session starts ${when(session.checked_in_at)}, and your table is booked until ${when(session.ends_at)}.`
      : `You're checked in — enjoy your game! Your table is booked until ${when(session.ends_at)}.`;
    if (session.game_copy_set_aside === false && reservation && reservation.game_id)
      msg += ` No copy of ${gameTitle(reservation.game_id)} was free to set aside, so please ask at the counter.`;
    setStatus(msg, 'ok');
    goTo('#/mt-session');
  }));
  app.querySelectorAll('[data-change]').forEach(b => b.onclick = () => {
    const r = reservations.find(x => x.id === b.dataset.change);
    if (!r) return;
    editingId = r.id;
    fillReserveForm(r);
    setStatus(`Changing your ${when(r.starts_at)} reservation — adjust the form and save.`);
    arriving = { y: 0, focus: { selector: '[id="r-date"]' } };
    draw(false);
  });
  app.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => {
    const r = reservations.find(x => x.id === b.dataset.cancel);
    if (!r || !await ask(b, {
      title: 'Cancel this booking?',
      text: `${tableName(r.table_id)} for ${r.group_size}, ${fmtRange(r.starts_at, r.ends_at, cafeNow)}. The table is given up, and this cannot be undone.`,
      yes: 'Yes, cancel it', no: 'Keep booking',
    })) return;
    act(async () => {
      await write('meepletable.reservations.cancel', { reservation_id: r.id });
      if (editingId === r.id) editingId = null;
      cancelled.set(r.id, { ...r, status: 'cancelled', derived_status: 'cancelled' });
      setStatus(`Booking cancelled: ${tableName(r.table_id)}, ${when(r.starts_at)}. The table is released.`, 'ok');
    });
  });
}
function drawWaitlist() {
  const cafe = catalog.cafe[1] || catalog.cafe[0];
  // One waiting entry per group: while the group is waiting (or has an
  // offer) there is no Join form, only the entry itself with Leave.
  // (An offer past its window is not listed: waitlist.list reads expired.)
  const ownEntry = waitlist.find(isOwn);
  // A returned game is offered as a copy held at the counter, with no
  // table to accept: the group books a table for it or gives it back.
  const gameOffer = w => w.status === 'offered' && !w.offered_table_id;
  const tableOffer = w => w.status === 'offered' && !!w.offered_table_id;
  const ownText = w => {
    const group = `Your group of ${w.group_size}${w.game_id ? ` hoping to play ${gameTitle(w.game_id)}` : ''} joined ${when(w.joined_at)}`;
    if (gameOffer(w)) return `${group}. A copy of ${gameTitle(w.game_id)} is held for your group until ${when(w.offer_expires_at)}: reserve a table to play it, or leave the entry below to give it back.`;
    if (tableOffer(w)) return `${group}. ${tableName(w.offered_table_id)} is held for you until ${when(w.offer_expires_at)}. Press Accept table below before then to be seated now, or leave the entry to give the table up. After that time the offer ends.`;
    return `${group} and is waiting. We will offer the next table that seats you; leave the entry below if your plans change.`;
  };
  shell('mt-waitlist', `
    <h1>Waitlist</h1>
    ${ownEntry ? '' : '<p class="intro">No table free right now? Join the waitlist and we will offer your group the next table that seats you.</p>'}
    <div class="columns">
      <section class="col-main">
        ${ownEntry ? `<h2>${tableOffer(ownEntry) ? 'A table is offered to you' : "You're on the waitlist"}</h2>
        <p>${esc(ownText(ownEntry))}</p>`
        : `<h2>Join the waitlist</h2>
        <form id="waitlist-form" class="booking-form">
          <div class="form-row">
            <label class="field">Party size<select id="w-size">${[2, 3, 4, 5, 6, 7, 8].map(n => `<option ${String(n) === waitlistForm.size ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
            <label class="field">Game you hope to play<select id="w-game">${gameOptions(waitlistForm.game)}</select></label>
          </div>
          <p><button type="submit" class="btn" id="waitlist-submit">Join waitlist</button></p>
        </form>`}
        <h2>Currently waiting (${waitlist.length})</h2>
        <div class="rows">${ownFirst(waitlist).map(w => `
          <div class="row-card"><div class="row-main">
            <div class="row-title">${isOwn(w) ? 'Your group · ' : ''}Party of ${esc(w.group_size)}${w.game_id ? ' · ' + esc(gameTitle(w.game_id)) : ''}</div>
            <div class="row-sub">Joined ${esc(when(w.joined_at))} · ${esc(statusLabel(w.status))}${w.offer_expires_at ? (gameOffer(w) ? ' · game held until ' : ' · claim by ') + esc(when(w.offer_expires_at)) : ''}</div></div>
            <div class="row-actions">${isOwn(w)
              ? `${gameOffer(w) ? `<a class="btn btn-small" href="#/mt-reserve-table?game=${esc(slugify(gameTitle(w.game_id)))}">Reserve a table</a>` : w.status === 'offered' ? `<button type="button" class="btn btn-small" data-accept="${esc(w.id)}">Accept table</button>` : ''}<button type="button" class="btn btn-ghost btn-small" data-leave="${esc(w.id)}">Leave</button>`
              : readOnly}</div></div>`).join('')
          || '<p class="empty">Nobody is waiting right now.</p>'}</div>
      </section>
      <aside class="col-side">${cafeFigure(cafe)}
        <ul class="policies"><li>Offers are usually held for 30 minutes; yours shows its time limit.</li><li>Smaller parties are often seated sooner at the counter tables.</li></ul>
        <div class="gallery">${catalog.cafe.filter(c => c !== cafe).map(c => cafeFigure(c, '')).join('')}</div>
      </aside>
    </div>`, true);
  const waitlistFormEl = document.getElementById('waitlist-form');
  if (waitlistFormEl) {
    document.getElementById('w-size').onchange = e => { waitlistForm.size = e.target.value; };
    document.getElementById('w-game').onchange = e => { waitlistForm.game = e.target.value; };
  }
  if (waitlistFormEl) waitlistFormEl.onsubmit = e => {
    e.preventDefault();
    if (busy) return;
    const submitBtn = document.getElementById('waitlist-submit');
    Object.assign(waitlistForm, {
      size: document.getElementById('w-size').value,
      game: document.getElementById('w-game').value,
    });
    act(async () => {
      submitBtn.textContent = 'Joining…';
      const game = gameBySlug(waitlistForm.game);
      const args = { group_size: Number(waitlistForm.size) };
      if (game) args.game_id = game.id;
      await write('meepletable.waitlist.join', args);
      setStatus('You are on the waitlist. We will offer the next table that seats your group.', 'ok');
    });
  };
  app.querySelectorAll('[data-leave]').forEach(b => b.onclick = async () => {
    const w = waitlist.find(x => x.id === b.dataset.leave);
    if (!w || !await ask(b, {
      title: 'Leave the waitlist?',
      text: gameOffer(w) ? `You lose your place in line, and the copy of ${gameTitle(w.game_id)} held for you is given back.`
        : tableOffer(w) ? `You lose your place in line and give up ${tableName(w.offered_table_id)}.`
        : 'You lose your place in line. Joining again puts you at the end.',
      yes: 'Yes, leave', no: 'Stay on the list',
    })) return;
    act(async () => {
      await write('meepletable.waitlist.leave', { waitlist_id: w.id });
      setStatus('Removed from the waitlist.', 'ok');
    });
  });
  app.querySelectorAll('[data-accept]').forEach(b => b.onclick = () => act(async () => {
    await write('meepletable.waitlist.accept', { waitlist_id: b.dataset.accept });
    setStatus('Table claimed — your group is seated. Enjoy your game!', 'ok');
    goTo('#/mt-session');
  }));
}
function drawSession() {
  const ready = reservations.filter(r => isReadyToCheckIn(r, cafeNow));
  // Sessions past their booked end are overdue (the server's
  // derived_status), not "time left on the booking": they get their
  // own section and an Overdue label, and can still be extended or
  // ended from there. Another group's session past its clearing
  // grace (booked end + 30 minutes, capped at closing or the next
  // booking) has been cleared by staff and leaves the page; your
  // own session reads overdue and stays, its table occupied, until
  // you extend or end it or the café closes at 11:00 PM — page and
  // tools report the same state.
  const stateOf = s => sessionState(s, cafeNow, reservations, OWN_GROUP_ID);
  const playing = sessions.filter(s => stateOf(s) === 'active');
  const overdue = sessions.filter(s => stateOf(s) === 'overdue');
  const sessionSub = sess => {
    const early = cafeNow && Date.parse(sess.checked_in_at) > Date.parse(cafeNow);
    const start = early ? `Session starts ${when(sess.checked_in_at)}` : `Checked in ${when(sess.checked_in_at)}`;
    const confirm = isOwn(sess) ? "You're checked in · " : '';
    const late = stateOf(sess) !== 'active' ? ' · Overdue' : '';
    const copy = isOwn(sess) && sess.game_id && sess.game_copy_set_aside === false
      ? ` · No copy of ${gameTitle(sess.game_id)} was set aside — ask at the counter` : '';
    return `${confirm}${start} · booked until ${when(sess.ends_at)}${late}${sess.extensions ? ` · extended ${sess.extensions} time${sess.extensions === 1 ? '' : 's'}` : ''}${copy}`;
  };
  const sessionRows = rows => ownFirst(rows).map(s => `
      <div class="row-card"><div class="row-main">
        <div class="row-title">${isOwn(s) ? 'Your group · ' : ''}${esc(tableName(s.table_id))}${s.game_id ? ' · ' + esc(gameTitle(s.game_id)) : ''}</div>
        <div class="row-sub">${esc(sessionSub(s))}</div></div>
        <div class="row-actions">${isOwn(s) ? `
          <button type="button" class="btn btn-small" data-extend="${esc(s.id)}">Extend 30 min</button>
          <button type="button" class="btn btn-ghost btn-small" data-end="${esc(s.id)}">End session</button>
          ${s.game_id ? `<a class="btn btn-ghost btn-small" href="#/mt-game-detail/${esc(slugify(gameTitle(s.game_id)))}?report=table">Report a problem</a>` : ''}` : readOnly}
        </div></div>`).join('');
  shell('mt-session', `
    <h1>Your Session</h1>
    <p class="intro">${overdue.length
      ? 'Some tables are past their booked end and marked overdue below. Another group\'s table is held for 30 minutes past its booked end, then cleared for the next group; your own table stays yours until you extend or end your session, or the café closes at 11:00 PM. Extend if the next reservation allows it, or end the session to free the table and the game.'
      : 'Tables currently playing, with time left on the booking. Extend if the next reservation allows it, or end the session to free the table and the game.'}</p>
    <h2>Now playing (${playing.length})</h2>
    <div class="rows">${sessionRows(playing) || (overdue.length
      ? '<p class="empty">No sessions are within their booked time — the overdue sessions below are still playing.</p>'
      : '<p class="empty">No active sessions. Check in a reservation below to start playing.</p>')}</div>
    ${overdue.length ? `<h2>Overdue (${overdue.length})</h2>
    <div class="rows">${sessionRows(overdue)}</div>` : ''}
    <h2>Ready to check in (${ready.length})</h2>
    <div class="rows">${ownFirst(ready).map(r => `
      <div class="row-card"><div class="row-main">
        <div class="row-title">${isOwn(r) ? 'Your group · ' : ''}${esc(tableName(r.table_id))} for ${esc(r.group_size)}</div>
        <div class="row-sub">${esc(when(r.starts_at))}${r.game_id ? ' · ' + esc(gameTitle(r.game_id)) : ''} · ${esc(reservationLabel(r))}</div></div>
        <div class="row-actions">${isOwn(r)
          ? `<button type="button" class="btn btn-small" data-checkin="${esc(r.id)}">Check in</button>`
          : readOnly}</div></div>`).join('')
      || '<p class="empty">Nothing is in its check-in window right now. <a href="#/mt-reserve-table">Reserve a table</a>.</p>'}</div>
    <div class="gallery">${catalog.cafe.map(c => cafeFigure(c, '')).join('')}</div>`, true);
  app.querySelectorAll('[data-extend]').forEach(b => b.onclick = () => act(async () => {
    // Extend 30 minutes from whichever is later, the booked end or
    // now, so an overdue session always extends into the future
    // instead of failing with "still end in the past".
    const sess = sessions.find(x => x.id === b.dataset.extend);
    const newEndsAt = extendEndsAt(sess ? sess.ends_at : cafeNow, cafeNow);
    // Keyed by session: after a lost answer the page may already show the
    // new end, and the retry must not add another 30 minutes to it.
    const result = await write('meepletable.sessions.extend', { session_id: b.dataset.extend, new_ends_at: newEndsAt }, `extend:${b.dataset.extend}`);
    setStatus(`Session extended — now booked until ${when(result.item.ends_at)}.`, 'ok');
  }));
  app.querySelectorAll('[data-end]').forEach(b => b.onclick = async () => {
    const s = sessions.find(x => x.id === b.dataset.end);
    if (!s || !await ask(b, {
      title: 'End your session?',
      text: `This frees ${tableName(s.table_id)}${s.game_id ? ` and returns ${gameTitle(s.game_id)}` : ''}. It cannot be undone.`,
      yes: 'Yes, end it', no: 'Keep playing',
    })) return;
    act(async () => {
      await write('meepletable.sessions.end', { session_id: s.id });
      setStatus('Session ended — thanks for playing!', 'ok');
    });
  });
  bindReservationButtons();
}
function route() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { view: parts[0] || 'mt-game-library', arg: parts[1] || '', params: new URLSearchParams(query || '') };
}
// Redraws run one at a time and join up, so an older answer never
// replaces a newer page. A load that failed stays due for the next redraw.
let drawing = null;
let redraw = false;
let loadDue = false;      // lists for this page
let gamesDue = false;     // library list after a filter change
let toResults = false;    // the library turned to another page of its list
function draw(reload = true) {
  redraw = true;
  loadDue = loadDue || reload;
  if (!drawing) {
    drawing = (async () => {
      while (redraw) {
        redraw = false;
        try { await drawOnce(); } catch (e) { drawn = ''; showFailure(route().view, e); }
      }
      drawing = null;
    })();
  }
  return drawing;
}
let drawn = '';           // view and record of the last page drawn
function showFailure(view, e) {
  shell(view, `<h1>MeepleTable could not load</h1><p class="empty">${esc(e.message)}</p>`);
}
async function drawOnce() {
  const { view, arg, params } = route();
  const asked = location.hash, page = `${view}/${arg}`;
  const due = [loadDue, gamesDue];
  let failed = null;
  try {
    if (loadDue) { loadDue = gamesDue = false; await loadAll(view); }
    else if (gamesDue) { gamesDue = false; await loadGames(); }
    if (view === 'mt-game-detail') {
      const game = gameBySlug(arg);
      if (game) detail = (await call('meepletable.games.get', { game_id: game.id })).item;
    }
  } catch (e) { failed = e; [loadDue, gamesDue] = due; }
  if (location.hash !== asked) { redraw = loadDue = true; return; }
  if (failed && drawn !== page) {
    drawn = '';
    showFailure(view, failed);
    return;
  }
  // A page that is already open stays, with everything typed in it.
  if (failed && statusKind !== 'error')
    setStatus(`${statusMsg} ${statusMsg ? 'The page below may be out of date: the café could not be reached. Press Refresh.' : failed.message}`.trim(), 'error');
  rememberFocus();
  if (view === 'mt-game-detail') drawDetail(arg, params);
  else if (view === 'mt-reserve-table') drawReserve(params);
  else if (view === 'mt-waitlist') drawWaitlist();
  else if (view === 'mt-session') drawSession();
  else {
    // Apply the address-bar sort (footer "New arrivals") only once, then
    // strip it from the address so Next/Previous and the sort menu are
    // not reset on every redraw while the link is in the address bar.
    if (params.get('sort')) {
      library.sort = params.get('sort');
      library.page = 0;
      history.replaceState(history.state, '', location.pathname + '#/mt-game-library');
    }
    drawLibrary();
  }
  drawn = page;
  settleView();
}
// Where the view and the focus go after a redraw: to the start of a page
// just opened, to where a page was left when going back to it, to the
// start of another page of the list, or nowhere at all.
let arriving = null;
function settleView() {
  if (arriving || toResults) quiet();
  if (arriving) {
    window.scrollTo(0, arriving.y);
    if (arriving.focus) focusAt = arriving.focus;
    else if (arriving.opened && focusLost()) {
      const title = document.getElementById('page').querySelectorAll('h1')[0];
      title.setAttribute('tabindex', '-1');
      title.focus({ preventScroll: true });
    }
    arriving = null;
  } else if (toResults) {
    const results = document.getElementById('results');
    results.scrollIntoView();
    results.focus({ preventScroll: true });
  }
  toResults = false;
  restoreFocus();
}
// Every entry in the browser history gets a mark. A new one starts at the
// top; one that already has a mark (back, forward, reload) goes back to
// where it was left.
let places = {};          // by mark: { y, focus }
let here = null;
function leavePlace() { if (here) places[here] = { y: window.scrollY, focus: focusKey() }; }
function arrive(opened) {
  leavePlace();
  focusAt = null;
  const mark = (history.state || {}).place;
  here = mark || crypto.randomUUID();
  if (!mark) history.replaceState({ place: here }, '');
  arriving = { y: 0, opened, ...(mark && places[mark]) };
}
let keepMessage = false;
// Open a page as the result of an action, message included.
function goTo(hash) {
  if (location.hash === hash) return;
  keepMessage = true;
  location.hash = hash;
}
async function boot() {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      ({ csrf } = await request('/session', 'POST', { token }));
      history.replaceState(history.state, '', location.pathname + '#/mt-game-library');
    } else {
      ({ csrf } = await request('/session'));
    }
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    try { places = JSON.parse(sessionStorage.getItem('meepletable-places')) || {}; } catch { /* starts at the top */ }
    arrive(false);
    catalog = await fetch('/catalog.json').then(r => r.ok ? r.json() : catalog).catch(() => catalog);
    await draw(true);
  } catch (e) {
    app.innerHTML = `<main class="container"><h1>MeepleTable</h1><p class="empty">${e.noAnswer ? 'MeepleTable could not be reached. Check your connection and reload the page.' : `Open the access link printed by the Web Host to use MeepleTable. (${esc(e.message)})`}</p></main>`;
  }
}
addEventListener('hashchange', () => {
  if (keepMessage) keepMessage = false;
  else setStatus('');
  const box = document.getElementById('ask');
  if (box && box.open) box.close();
  cancelled.clear();
  arrive(true);
  draw(true);
});
addEventListener('pagehide', () => {
  leavePlace();
  try { sessionStorage.setItem('meepletable-places', JSON.stringify(places)); } catch { /* storage is off */ }
});
boot();
