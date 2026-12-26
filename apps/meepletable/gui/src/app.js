// MeepleTable controller for the shared Web Host.
// Same-origin CSS (/style.css), controller served at /app.js, pictures under
// /pictures/... from web.public. All state goes through the host MCP bridge
// (/session + /api/call); the page and the meepletable.* tools share one state.
import { esc, slugify, complexityBadge, complexityLabel, statusLabel, playersText, playerCountText, fmtWhen, fmtRange, matchesText, isUpcoming, isReadyToCheckIn, reservationState, sessionState, extendEndsAt, bestForBadge, gameRow, gamePicture, gamePictureCredit } from './src/view.js';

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
let reserveInFlight = false;
let statusMsg = '';
let statusKind = '';
const library = { tab: 'category', category: '', letter: '', query: '', players: '', maxMinutes: '', complexity: '', sort: 'featured', page: 0 };
// The signed-in user's own group in the delivered seed. Only this group's
// reservations, waitlist entries and sessions get action buttons; other
// groups are read-only. The backend enforces the same rule on every write.
const OWN_GROUP_ID = 'group-001';
const isOwn = record => record && record.group_id === OWN_GROUP_ID;
const ownFirst = rows => [...rows].sort((a, b) =>
  (isOwn(b) ? 1 : 0) - (isOwn(a) ? 1 : 0) ||
  String(a.starts_at || a.joined_at || a.checked_in_at || '')
    .localeCompare(String(b.starts_at || b.joined_at || b.checked_in_at || '')));
const readOnly = '<span class="readonly">Another group — read only</span>';
// Form values survive a refused request: they are kept here and re-rendered.
const reserveForm = { date: '2026-11-21', time: '18:00', size: '4', duration: '120', table: '', game: '' };
const waitlistForm = { size: '4', game: '' };
function cafeFigure(cafe, cls = 'cafe-photo') {
  if (!cafe) return '';
  return `<figure class="cafe-figure"><img class="${cls}" src="${esc(cafe.picture)}" alt="Inside the café">${cafe.credit ? `<figcaption>${esc(cafe.credit)}</figcaption>` : ''}</figure>`;
}
const PAGE_SIZE = 25;

function setStatus(msg, kind = '') { statusMsg = msg; statusKind = kind; }
async function request(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {}, ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) version = r.version;
  if (r.cafe_now) cafeNow = r.cafe_now;
  if (!['ok', 'committed', 'ready'].includes(r.status)) {
    const e = new Error(r.message || r.status || 'Operation refused');
    e.code = r.status;
    throw e;
  }
  return r;
}
// Every write control is disabled while a write runs, and a second write
// started in that window (a double click) is dropped silently instead of
// racing the first and reporting a false "page was out of date".
let writeInFlight = false;
async function write(name, args) {
  if (writeInFlight) { const e = new Error('A request is already running.'); e.silent = true; throw e; }
  writeInFlight = true;
  const controls = [...app.querySelectorAll('button, input[type="submit"]')];
  controls.forEach(b => { b.disabled = true; });
  try {
    if (!version) await loadAll();
    return await call(name, { ...args, expected_version: version, request_id: 'web-' + crypto.randomUUID() });
  } catch (e) {
    if (e.code === 'stale_version') { await loadAll(); throw new Error('This page was out of date and has been refreshed. Please try again.'); }
    throw e;
  } finally {
    writeInFlight = false;
    controls.forEach(b => { if (b.isConnected) b.disabled = false; });
  }
}
async function loadGames() {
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
      .then(r => { reservations = (r.items || []).sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at))); }));
  }
  if (view === 'mt-waitlist') {
    jobs.push(Promise.all([
      call('meepletable.waitlist.list', { limit: 500, status: 'waiting' }),
      call('meepletable.waitlist.list', { limit: 500, status: 'offered' })
    ]).then(([w, o]) => { waitlist = [...(o.items || []), ...(w.items || [])].sort((a, b) => String(b.joined_at).localeCompare(String(a.joined_at))); }));
  }
  if (view === 'mt-session') {
    jobs.push(call('meepletable.sessions.list', { limit: 500, status: 'active' }).then(r => { sessions = r.items || []; }));
  }
  await Promise.all(jobs);
  if (library.query || library.players || library.maxMinutes || library.complexity) await loadGames();
  else games = allGames;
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
function laOffset(dateStr) {
  // America/Los_Angeles offset for a YYYY-MM-DD date (DST: 2nd Sun Mar - 1st Sun Nov).
  const [y, m, d] = dateStr.split('-').map(Number);
  const nthSunday = (yy, mm, n) => { const first = new Date(Date.UTC(yy, mm - 1, 1)); return 1 + ((7 - first.getUTCDay()) % 7) + (n - 1) * 7; };
  const dstStart = Date.UTC(y, 2, nthSunday(y, 3, 2));
  const dstEnd = Date.UTC(y, 10, nthSunday(y, 11, 1));
  const when = Date.UTC(y, m - 1, d);
  return when >= dstStart && when < dstEnd ? '-07:00' : '-08:00';
}
function header(current) {
  const link = (route, label) => `<a href="#/${route}" ${current === route ? 'aria-current="page"' : ''}>${label}</a>`;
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
function shell(current, main, wide = false) {
  app.innerHTML = `${header(current)}<main class="${wide ? 'container-wide' : 'container'}">
    <p class="status ${esc(statusKind)}" role="status" aria-live="polite">${esc(statusMsg)}</p>${main}</main>${footer()}`;
  document.getElementById('refresh').onclick = () => act(async () => { await loadAll(); setStatus('Refreshed from the café state.', 'ok'); });
}
async function act(fn) {
  try { await fn(); } catch (e) { if (!e.silent) setStatus(e.message, 'error'); }
  await draw(false);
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
async function copiesAvailable(game) {
  const detail = await call('meepletable.games.get', { game_id: game.id });
  return (detail.item.copies || []).filter(c => c.status === 'available').length;
}
async function drawLibrary() {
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
    panel = `<label class="field">Search by title<input id="f-query" type="search" placeholder="Game title" value="${esc(library.query)}"></label>`;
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
    <p>${esc(matchesText(rows.length))}.</p>
    <table class="library-table"><thead><tr><th>Photo</th><th>Game</th><th>On the shelf</th><th></th></tr></thead>
    <tbody>${pageRows.map(g => gameRow(g, catalog, availability.get(g.id), ownHoldState(g.id))).join('') || '<tr><td colspan="4" class="empty">No games match those filters yet.</td></tr>'}</tbody></table>
    <div class="pager"><button type="button" class="btn btn-ghost btn-small" id="page-prev" ${library.page === 0 ? 'disabled' : ''}>Previous</button>
    <span>Page ${library.page + 1} of ${pages}</span>
    <button type="button" class="btn btn-ghost btn-small" id="page-next" ${library.page >= pages - 1 ? 'disabled' : ''}>Next</button></div>`);
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { library.tab = b.dataset.tab; draw(false); });
  app.querySelectorAll('[data-complexity]').forEach(b => b.onclick = () => act(async () => { library.complexity = b.dataset.complexity; library.page = 0; await loadGames(); }));
  app.querySelectorAll('[data-letter]').forEach(b => b.onclick = () => { library.letter = b.dataset.letter; library.page = 0; draw(false); });
  const cat = document.getElementById('f-category');
  if (cat) cat.onchange = () => { library.category = cat.value; library.page = 0; draw(false); };
  const q = document.getElementById('f-query');
  if (q) q.onchange = () => act(async () => { library.query = q.value.trim(); library.page = 0; await loadGames(); });
  document.getElementById('f-players').onchange = e => act(async () => { library.players = e.target.value; library.page = 0; await loadGames(); });
  document.getElementById('f-time').onchange = e => act(async () => { library.maxMinutes = e.target.value; library.page = 0; await loadGames(); });
  document.getElementById('f-sort').onchange = e => { library.sort = e.target.value; library.page = 0; draw(false); };
  document.getElementById('page-prev').onclick = () => { library.page--; draw(false); };
  document.getElementById('page-next').onclick = () => { library.page++; draw(false); };
  bindHoldButtons();
}
function bindHoldButtons() {
  app.querySelectorAll('[data-hold]').forEach(b => b.onclick = () => act(async () => {
    const game = allGames.find(g => slugify(g.title) === b.dataset.hold);
    await write('meepletable.games.hold', { game_id: game.id });
    setStatus(`${game.title} is held for your group at the counter.`, 'ok');
    await loadAll();
  }));
  app.querySelectorAll('[data-release-hold]').forEach(b => b.onclick = () => act(async () => {
    const game = allGames.find(g => slugify(g.title) === b.dataset.releaseHold);
    const hold = game && ownHoldForGame(game.id);
    if (!hold) { setStatus('That hold is no longer active.', 'error'); await loadAll(); return; }
    await write('meepletable.games.release_hold', { hold_id: hold.id });
    setStatus(`Hold released — ${game.title} is back on the shelf.`, 'ok');
    await loadAll();
  }));
}
async function drawDetail(slug, params) {
  const game = allGames.find(g => slugify(g.title) === slug);
  if (!game) {
    shell('mt-game-library', `<h1>Game not found</h1>
      <p class="empty">That game is not in the library. <a href="#/mt-game-library">Back to the game library</a></p>`);
    return;
  }
  const detail = (await call('meepletable.games.get', { game_id: game.id })).item;
  const pic = gamePicture(detail, catalog);
  const copies = detail.copies || [];
  const available = copies.filter(c => c.status === 'available').length;
  // Reportable copies: shelf copies, plus the copy at your own table
  // (labelled as such). Another group's in-session copy is never
  // offered. Arriving from your session row (?report=table) preselects
  // your table copy, so the report cannot land on a shelf copy instead.
  const ownHold = ownHoldForGame(detail.id);
  const ownCopyId = ownHold && ownHold.copy_status === 'in_session' ? ownHold.copy_id : null;
  const reportOptions = copies.map((c, i) => ({ c, i }))
    .filter(({ c }) => c.status !== 'in_session' || c.id === ownCopyId)
    .map(({ c, i }) => `<option value="${i}" ${params && params.get('report') === 'table' && c.id === ownCopyId ? 'selected' : ''}>Copy ${i + 1} (${c.id === ownCopyId ? 'At your table' : esc(statusLabel(c.status))})</option>`)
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
          ? `<button type="button" class="btn btn-ghost" data-release-hold="${esc(slugify(detail.title))}">Release hold</button>`
          : `<button type="button" class="btn" data-hold="${esc(slugify(detail.title))}" ${available === 0 ? 'disabled' : ''}>Hold a copy</button>`}
        <a class="btn btn-ghost" href="#/mt-reserve-table?game=${esc(slugify(detail.title))}">Reserve a table</a></p>
        <h2>Copies</h2>
        <ul class="table-list">${copies.map((c, i) => `<li><span>Copy ${i + 1}</span><span>${esc(statusLabel(c.status))}${c.condition_note ? ' — ' + esc(c.condition_note) : ''}</span></li>`).join('') || '<li>No copies on file.</li>'}</ul>
        <h2>Report a problem</h2>
        <form id="incident-form" class="booking-form">
          <div class="form-row">
            <label class="field">Copy<select id="incident-copy">${reportOptions}</select></label>
            <label class="field">Problem<select id="incident-kind">
              <option value="missing_pieces">Missing pieces</option>
              <option value="damage">Damage</option>
              <option value="worn_components">Worn components</option></select></label>
          </div>
          <label class="field">What did you notice? (required)<textarea id="incident-note" rows="3" required placeholder="Tell the counter what is missing or damaged"></textarea></label>
          <p><button type="submit" class="btn">Report incident</button></p>
        </form>
      </div>
    </div>`);
  bindHoldButtons();
  document.getElementById('incident-form').onsubmit = e => {
    e.preventDefault();
    act(async () => {
      const description = document.getElementById('incident-note').value.trim();
      if (!description) throw new Error('Please describe what you noticed so staff can check the copy.');
      const copy = copies[Number(document.getElementById('incident-copy').value)];
      if (!copy) throw new Error('All copies are in session — please tell the counter.');
      await write('meepletable.incidents.report', { copy_id: copy.id, kind: document.getElementById('incident-kind').value, description });
      setStatus(copy.id === ownCopyId
        ? 'Thanks — the incident was recorded; staff will check your copy when your session ends.'
        : 'Thanks — the incident was recorded and the copy flagged for staff.', 'ok');
      await loadAll();
    });
  };
}
function gameOptions(selectedSlug) {
  return `<option value="">No game yet — decide at the café</option>` +
    [...allGames].sort((a, b) => a.title.localeCompare(b.title))
      .map(g => `<option value="${esc(slugify(g.title))}" ${slugify(g.title) === selectedSlug ? 'selected' : ''}>${esc(g.title)} (${esc(playersText(g))}, ${esc(g.playing_time_minutes)} min)</option>`).join('');
}
function drawReserve(params) {
  if (params.get('game')) reserveForm.game = params.get('game');
  const cafe = catalog.cafe[0];
  const editing = editingId ? reservations.find(r => r.id === editingId) : null;
  if (editingId && !editing) editingId = null;
  const timeOptions = [...new Set(['08:00', '09:00', '10:00', '12:00', '14:00', '16:00', '17:00', '18:00', '19:00', '20:00', reserveForm.time])].sort();
  const durationOptions = [['60', '1 hour'], ['90', '1.5 hours'], ['120', '2 hours'], ['180', '3 hours']];
  if (!durationOptions.some(([v]) => v === reserveForm.duration))
    durationOptions.push([reserveForm.duration, `${reserveForm.duration} minutes`]);
  durationOptions.sort((a, b) => Number(a[0]) - Number(b[0]));
  const upcoming = reservations.filter(r => isUpcoming(r, cafeNow));
  shell('mt-reserve-table', `
    <h1 class="centered">Make a Reservation</h1>
    <div class="columns">
      <section class="col-main">
        <h2>${editing ? 'Change your reservation' : 'Book a table'}</h2>
        <form id="reserve-form" class="booking-form">
          <div class="form-row">
            <label class="field">Date<input id="r-date" type="date" required ${cafeNow ? `min="${esc(cafeNow.slice(0, 10))}"` : ''} value="${esc(reserveForm.date)}"></label>
            <label class="field">Time<select id="r-time">${timeOptions.map(t => `<option ${t === reserveForm.time ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          </div>
          <div class="form-row">
            <label class="field">Party size<select id="r-size">${[2, 3, 4, 5, 6, 7, 8].map(n => `<option ${String(n) === reserveForm.size ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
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
    <div class="rows">${ownFirst(upcoming).map(r => `
      <div class="row-card"><div class="row-main">
        <div class="row-title">${isOwn(r) ? 'Your group · ' : ''}${esc(tableName(r.table_id))} for ${esc(r.group_size)}</div>
        <div class="row-sub">${esc(fmtRange(r.starts_at, r.ends_at, cafeNow))}${r.game_id ? ' · ' + esc(gameTitle(r.game_id)) : ''} · ${esc(reservationLabel(r))}</div></div>
        <div class="row-actions">${isOwn(r) ? `
          <button type="button" class="btn btn-small" data-checkin="${esc(r.id)}">Check in</button>
          <button type="button" class="btn btn-ghost btn-small" data-change="${esc(r.id)}">Change</button>
          <button type="button" class="btn btn-ghost btn-small" data-cancel="${esc(r.id)}">Cancel</button>` : readOnly}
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
    // A fast double click must not submit twice: the second click would
    // otherwise race the first booking and report a false "out of date".
    if (reserveInFlight) return;
    reserveInFlight = true;
    const submitBtn = document.getElementById('reserve-submit');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = editingId ? 'Saving…' : 'Reserving…'; }
    // Save every field first, so a refused request re-renders the form
    // exactly as the user filled it instead of resetting it.
    Object.assign(reserveForm, {
      date: document.getElementById('r-date').value,
      time: document.getElementById('r-time').value,
      size: sizeSel.value, table: tableSel.value,
      duration: document.getElementById('r-duration').value,
      game: document.getElementById('r-game').value,
    });
    act(async () => {
      try {
        const { date, time } = reserveForm;
        const game = allGames.find(g => slugify(g.title) === reserveForm.game);
        const startsAt = `${date}T${time}:00${laOffset(date)}`;
        const endsAt = new Date(Date.parse(startsAt) + Number(reserveForm.duration) * 60e3).toISOString();
        const args = { table_id: tableSel.value, starts_at: startsAt, ends_at: endsAt,
          group_size: Number(reserveForm.size) };
        // Update names the game explicitly (null clears it); create omits it.
        if (game) args.game_id = game.id;
        else if (editingId) args.game_id = null;
        // "Will be held" is said only when a copy really was set aside
        // (or already was, for this reservation); when no copy is free
        // the message says so instead of promising one.
        const ensureHold = async reservationId => {
          if (!game) return null;
          if (holds.some(h => h.reservation_id === reservationId && h.game_id === game.id && holdIsActive(h))) return true;
          try { await write('meepletable.games.hold', { game_id: game.id, reservation_id: reservationId }); return true; }
          catch { return false; }
        };
        const holdNote = held => !game ? ''
          : held ? ` ${game.title} will be held at the counter.`
          : ` No copy of ${game.title} could be set aside, so please ask at the counter.`;
        if (editingId) {
          const id = editingId;
          await write('meepletable.reservations.update', { reservation_id: id, ...args });
          const held = await ensureHold(id);
          editingId = null;
          setStatus(`Reservation updated: ${tableName(args.table_id)} for ${args.group_size} on ${when(startsAt)}.${holdNote(held)}`, 'ok');
        } else {
          const created = await write('meepletable.reservations.create', args);
          const held = await ensureHold(created.id);
          setStatus(`Reserved ${tableName(args.table_id)} for ${args.group_size} on ${when(startsAt)}.${holdNote(held)}`, 'ok');
        }
        await loadAll();
      } finally {
        reserveInFlight = false;
      }
    });
  };
  bindReservationButtons();
}
function bindReservationButtons() {
  app.querySelectorAll('[data-checkin]').forEach(b => b.onclick = () => act(async () => {
    const reservation = reservations.find(r => r.id === b.dataset.checkin);
    const result = await write('meepletable.sessions.check_in', { reservation_id: b.dataset.checkin });
    const session = result.item || {};
    const startsFuture = cafeNow && Date.parse(session.checked_in_at) > Date.parse(cafeNow);
    let msg = startsFuture
      ? `You're checked in — your session starts ${when(session.checked_in_at)}, and your table is booked until ${when(session.ends_at)}.`
      : `You're checked in — enjoy your game! Your table is booked until ${when(session.ends_at)}.`;
    if (session.game_copy_set_aside === false && reservation && reservation.game_id)
      msg += ` No copy of ${gameTitle(reservation.game_id)} was free to set aside, so please ask at the counter.`;
    setStatus(msg, 'ok');
    await loadAll();
    if (route().view !== 'mt-session') location.hash = '#/mt-session';
  }));
  app.querySelectorAll('[data-change]').forEach(b => b.onclick = () => {
    const r = reservations.find(x => x.id === b.dataset.change);
    if (!r) return;
    editingId = r.id;
    Object.assign(reserveForm, {
      date: r.starts_at.slice(0, 10), time: r.starts_at.slice(11, 16),
      size: String(r.group_size), table: r.table_id,
      duration: String(Math.round((Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 60e3)),
      game: r.game_id ? slugify(gameTitle(r.game_id)) : '',
    });
    setStatus(`Changing your ${when(r.starts_at)} reservation — adjust the form and save.`);
    draw(false);
    window.scrollTo(0, 0);
  });
  app.querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => act(async () => {
    await write('meepletable.reservations.cancel', { reservation_id: b.dataset.cancel });
    if (editingId === b.dataset.cancel) editingId = null;
    setStatus('Reservation cancelled and the table released.', 'ok');
    await loadAll();
  }));
}
function drawWaitlist() {
  const cafe = catalog.cafe[1] || catalog.cafe[0];
  // One waiting entry per group: while the group is waiting (or has an
  // offer) there is no Join form, only the entry itself with Leave.
  const ownEntry = waitlist.find(w => isOwn(w) && ['waiting', 'offered'].includes(w.status) && w.derived_status !== 'expired');
  shell('mt-waitlist', `
    <h1>Waitlist</h1>
    <p class="intro">No table free right now? Join the waitlist and we will offer your group the next table that seats you.</p>
    <div class="columns">
      <section class="col-main">
        ${ownEntry ? `<h2>You're on the waitlist</h2>
        <p>Your group of ${esc(ownEntry.group_size)}${ownEntry.game_id ? ' hoping to play ' + esc(gameTitle(ownEntry.game_id)) : ''} joined ${esc(when(ownEntry.joined_at))} and is ${esc(statusLabel(ownEntry.derived_status || ownEntry.status).toLowerCase())}. We will offer the next table that seats you; leave the entry below if your plans change.</p>`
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
            <div class="row-sub">Joined ${esc(when(w.joined_at))} · ${esc(statusLabel(w.derived_status || w.status))}${w.offer_expires_at ? ' · claim by ' + esc(when(w.offer_expires_at)) : ''}</div></div>
            <div class="row-actions">${isOwn(w)
              ? `${w.status === 'offered' && w.derived_status !== 'expired' ? `<button type="button" class="btn btn-small" data-accept="${esc(w.id)}">Accept table</button>` : ''}<button type="button" class="btn btn-ghost btn-small" data-leave="${esc(w.id)}">Leave</button>`
              : readOnly}</div></div>`).join('')
          || '<p class="empty">Nobody is waiting right now.</p>'}</div>
      </section>
      <aside class="col-side">${cafeFigure(cafe)}
        <ul class="policies"><li>Offers are held for 30 minutes.</li><li>Smaller parties are often seated sooner at the counter tables.</li></ul>
        <div class="gallery">${catalog.cafe.filter(c => c !== cafe).map(c => cafeFigure(c, '')).join('')}</div>
      </aside>
    </div>`, true);
  const waitlistFormEl = document.getElementById('waitlist-form');
  if (waitlistFormEl) waitlistFormEl.onsubmit = e => {
    e.preventDefault();
    // Double click: the second submit is dropped here, and write()
    // disables every control while the join runs.
    const submitBtn = document.getElementById('waitlist-submit');
    if (submitBtn && submitBtn.disabled) return;
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Joining…'; }
    Object.assign(waitlistForm, {
      size: document.getElementById('w-size').value,
      game: document.getElementById('w-game').value,
    });
    act(async () => {
      const slug = waitlistForm.game;
      const game = allGames.find(g => slugify(g.title) === slug);
      const args = { group_size: Number(waitlistForm.size) };
      if (game) args.game_id = game.id;
      await write('meepletable.waitlist.join', args);
      setStatus('You are on the waitlist. We will offer the next table that seats your group.', 'ok');
      await loadAll();
    });
  };
  app.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => act(async () => {
    await write('meepletable.waitlist.leave', { waitlist_id: b.dataset.leave });
    setStatus('Removed from the waitlist.', 'ok');
    await loadAll();
  }));
  app.querySelectorAll('[data-accept]').forEach(b => b.onclick = () => act(async () => {
    await write('meepletable.waitlist.accept', { waitlist_id: b.dataset.accept });
    setStatus('Table claimed — your group is seated. Enjoy your game!', 'ok');
    await loadAll();
    location.hash = '#/mt-session';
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
    await write('meepletable.sessions.extend', { session_id: b.dataset.extend, new_ends_at: newEndsAt });
    setStatus(`Session extended — now booked until ${when(newEndsAt)}.`, 'ok');
    await loadAll();
  }));
  app.querySelectorAll('[data-end]').forEach(b => b.onclick = () => act(async () => {
    await write('meepletable.sessions.end', { session_id: b.dataset.end });
    setStatus('Session ended — thanks for playing!', 'ok');
    await loadAll();
  }));
  bindReservationButtons();
}
function route() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { view: parts[0] || 'mt-game-library', arg: parts[1] || '', params: new URLSearchParams(query || '') };
}
async function draw(reload = true) {
  try {
    if (reload) await loadAll();
    const { view, arg, params } = route();
    if (view === 'mt-game-detail') await drawDetail(arg, params);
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
        history.replaceState(null, '', location.pathname + '#/mt-game-library');
      }
      await drawLibrary();
    }
  } catch (e) {
    shell('mt-game-library', `<p class="empty">MeepleTable could not load: ${esc(e.message)}</p>`);
  }
}
async function boot() {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      ({ csrf } = await request('/session', 'POST', { token }));
      history.replaceState(null, '', location.pathname + '#/mt-game-library');
    } else {
      ({ csrf } = await request('/session'));
    }
    catalog = await fetch('/catalog.json').then(r => r.ok ? r.json() : catalog).catch(() => catalog);
    await draw(true);
  } catch (e) {
    app.innerHTML = `<main class="container"><h1>MeepleTable</h1><p class="empty">Open the access link printed by the Web Host to use MeepleTable. (${esc(e.message)})</p></main>`;
  }
}
addEventListener('hashchange', () => { setStatus(''); draw(true); });
boot();
