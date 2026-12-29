// Pure presentation helpers shared by the controller and the unit tests.
// All record text is escaped before it reaches innerHTML; record ids are
// never rendered as visible text.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const slugify = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const VIEWS = ['mt-game-library', 'mt-game-detail', 'mt-reserve-table', 'mt-waitlist', 'mt-session'];
const BADGE = { light: ['E', 'badge-easy', 'Easy'], medium: ['M', 'badge-medium', 'Medium'], heavy: ['H', 'badge-hard', 'Hard'] };
export function complexityBadge(complexity) {
  const b = BADGE[complexity] || BADGE.light;
  return `<span class="badge ${b[1]}" title="${b[2]}">${b[0]}</span>`;
}
export function playersText(g) {
  if (g.min_players === g.max_players) return g.min_players === 1 ? '1 player' : `${g.min_players} players`;
  return `${g.min_players}–${g.max_players} players`;
}
export const playerCountText = n => (Number(n) === 1 ? '1 player' : `${n} players`);
const COMPLEXITY_LABELS = { light: 'Easy', medium: 'Medium', heavy: 'Hard' };
export const complexityLabel = c => COMPLEXITY_LABELS[c] || String(c || '');
const STATUS_LABELS = {
  available: 'Available', held: 'On hold', in_session: 'In session',
  incident_flagged: 'Flagged for staff', confirmed: 'Confirmed',
  checked_in: 'Checked in', completed: 'Completed', cancelled: 'Cancelled',
  no_show: 'No show', late: 'Late', overdue: 'Overdue',
  waiting: 'Waiting', offered: 'Offered', seated: 'Seated',
  left: 'Left', expired: 'Expired', active: 'Active', ended: 'Ended',
  free: 'Available', reserved: 'Reserved', occupied: 'Occupied',
  in_library: 'In library', open: 'Open', resolved: 'Resolved',
};
export function statusLabel(status) {
  return STATUS_LABELS[status] ||
    String(status || '').replace(/_/g, ' ').replace(/^./, ch => ch.toUpperCase());
}
const laYear = d => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric' }).format(d));
export function fmtWhen(iso, nowIso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return String(iso);
  const now = nowIso ? new Date(nowIso) : new Date();
  // Show the year whenever it is not the café clock's current year, so a
  // booking months or years away never reads like this month's.
  const withYear = laYear(d) !== laYear(now);
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}), hour: 'numeric', minute: '2-digit' }).format(d);
}
// Café-local date (YYYY-MM-DD) and time (HH:MM) of an instant, for the form
// fields: a booking made over MCP may carry UTC or any other offset, so its
// text is never cut up directly.
export function cafeParts(iso) {
  const d = new Date(iso);
  return { date: laDay(d), time: new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d) };
}
export const matchesText = n => (n === 1 ? '1 game matches' : `${n} games match`);
// "Thu, Nov 19, 4:00 PM to 6:00 PM": a same-day end is a time only, the
// date is not repeated; a different-day end keeps its full date.
const laDay = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export function fmtRange(startIso, endIso, nowIso) {
  const start = new Date(startIso), end = new Date(endIso);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()))
    return `${fmtWhen(startIso, nowIso)} to ${fmtWhen(endIso, nowIso)}`;
  if (laDay(start) !== laDay(end))
    return `${fmtWhen(startIso, nowIso)} to ${fmtWhen(endIso, nowIso)}`;
  const endTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' }).format(end);
  return `${fmtWhen(startIso, nowIso)} to ${endTime}`;
}
// Late / no-show / overdue follow the same rules the server derives
// (src/common.cjs): a confirmed booking is late once its start has
// passed, a no-show once it is more than 30 minutes past its start
// (the table is held for 30 minutes, no longer), and an active session
// is overdue once its booked end has passed. Another group's table
// hold then runs for a 30-minute clearing grace capped at 11:00 PM
// closing (or the next booking's start); past that the session reads
// ended and the table is cleared for the next group. The signed-in
// group's own session is not cleared from under it during the day:
// it stays overdue, and its table occupied, until its owner extends
// or ends it — but only until that day's 11:00 PM closing, when it
// ends like every other session. The café clock wins when known, so
// a page reloaded after the clock moved agrees with the server's derived_status instead of the
// stored status.
export function reservationState(r, nowIso) {
  if (r.status === 'confirmed' && nowIso) {
    const now = Date.parse(nowIso), start = Date.parse(r.starts_at);
    if (start + 30 * 60e3 < now) return 'no_show';
    if (start < now) return 'late';
  }
  return r.derived_status || r.status;
}
// 11:00 PM America/Los_Angeles on the local day of an instant.
export function closingMs(ms) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const get = t => Number(parts.find(x => x.type === t).value);
  const offset = at => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(at));
    const g = t => Number(p.find(x => x.type === t).value);
    return Math.round((Date.UTC(g('year'), g('month') - 1, g('day')) + (g('hour') * 60 + g('minute')) * 60e3 - at) / 60e3);
  };
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), 23);
  let result = wall - offset(wall) * 60e3;
  result = wall - offset(result) * 60e3;
  return result;
}
// When a session stops holding its table: another group's booked
// end plus the 30-minute clearing grace, capped at closing and at
// the next booking's start on that table; the signed-in group's own
// session at that day's closing.
export function sessionHoldUntilMs(s, reservations = [], own = false) {
  const endMs = Date.parse(s.ends_at);
  if (own) return Math.max(endMs, closingMs(endMs));
  let hold = Math.min(endMs + 30 * 60e3, Math.max(endMs, closingMs(endMs)));
  for (const r of reservations || []) {
    if (r.id === s.reservation_id || r.table_id !== s.table_id) continue;
    if (!['confirmed', 'checked_in'].includes(r.status)) continue;
    const startMs = Date.parse(r.starts_at);
    if (startMs >= endMs && startMs < hold) hold = startMs;
  }
  return hold;
}
// "Extend 30 min" extends from whichever is later, the booked end or
// now, so a session more than 30 minutes overdue still extends into
// the future instead of always failing. The extension is capped at
// that day's 11:00 PM closing, matching the server.
export function extendEndsAt(endsAt, nowIso) {
  const base = Math.max(Date.parse(endsAt), nowIso ? Date.parse(nowIso) : 0);
  return new Date(Math.min(base + 30 * 60e3, closingMs(Date.parse(endsAt)))).toISOString();
}
export function sessionState(s, nowIso, reservations = [], ownGroupId = null) {
  if (s.status === 'active' && nowIso) {
    const now = Date.parse(nowIso);
    const own = !!(ownGroupId && s.group_id === ownGroupId);
    if (now >= sessionHoldUntilMs(s, reservations, own)) return 'ended';
    if (Date.parse(s.ends_at) < now) return 'overdue';
  }
  return s.derived_status || s.status;
}
// Upcoming = not yet ended at the café clock and not a no-show (a
// booking more than 30 minutes late is no longer upcoming and offers
// no check-in); ready = inside the check-in window, which opens
// 30 minutes before the booking and closes 30 minutes after its
// start (or at its end, for a shorter booking).
export const isUpcoming = (r, nowIso) =>
  reservationState(r, nowIso) !== 'no_show' &&
  (!nowIso || Date.parse(r.ends_at) > Date.parse(nowIso));
export const isReadyToCheckIn = (r, nowIso) => {
  if (reservationState(r, nowIso) === 'no_show') return false;
  if (!nowIso) return true;
  const now = Date.parse(nowIso);
  return Date.parse(r.starts_at) - 30 * 60e3 <= now &&
    now <= Date.parse(r.starts_at) + 30 * 60e3 &&
    now <= Date.parse(r.ends_at);
};
// "Best for" comes from the source catalogue and occasionally contradicts
// the player range (e.g. Avalon "Best for: 8 players" for a 2-player game);
// hide it then instead of printing both.
export function bestForBadge(game) {
  const n = game.optimal_players;
  if (!n || n < game.min_players || n > game.max_players) return '';
  return `<span class="badge badge-best">Best for: ${esc(playerCountText(n))}</span>`;
}
export function gamePicture(game, catalog) {
  const entry = catalog && catalog.games ? catalog.games[slugify(game.title)] : null;
  return entry ? entry.picture : null;
}
export function gamePictureCredit(game, catalog) {
  const entry = catalog && catalog.games ? catalog.games[slugify(game.title)] : null;
  return entry ? entry.credit || '' : '';
}
export function thumbHtml(game, catalog) {
  // Only openly licensed photos of the same game ship (see
  // assets/pictures-manifest.json); a game with no licensed photo shows
  // no picture, never a drawn placeholder. The credit rides in the
  // image title here and is printed in full on the detail page.
  const pic = gamePicture(game, catalog);
  if (pic) return `<img class="thumb" src="${esc(pic)}" alt="${esc(game.title)}" title="${esc(gamePictureCredit(game, catalog))}" loading="lazy">`;
  return '';
}
export function gameRow(game, catalog, copiesAvailable, ownHold = false) {
  const cats = (game.categories || []).join(' · ');
  const copies = copiesAvailable == null ? '' : (copiesAvailable > 0 ? `${copiesAvailable} on the shelf` : 'All copies out');
  const thumb = thumbHtml(game, catalog);
  // Hold and Release hold share data-focus: pressing one leaves the
  // keyboard focus on the other, which takes its place.
  // ownHold is true for a plain hold, 'in_session' when the held copy is
  // on the table: no Release hold then, it returns at session end.
  const action = ownHold === 'in_session'
    ? `<button type="button" class="btn btn-ghost btn-small" disabled title="On your table; it returns when the session ends">In session</button>`
    : ownHold
    ? `<button type="button" class="btn btn-ghost btn-small" data-release-hold="${esc(slugify(game.title))}" data-focus="copy-${esc(slugify(game.title))}">Release hold</button>`
    : `<button type="button" class="btn btn-small" data-hold="${esc(slugify(game.title))}" data-focus="copy-${esc(slugify(game.title))}" ${copiesAvailable === 0 ? 'disabled title="No copy on the shelf"' : ''}>Hold a copy</button>`;
  // Every row carries the same four cells (photo, game, shelf, action);
  // a game with no licensed photo gets an empty photo cell so the
  // columns stay in line with the header on mixed pages.
  return `<tr class="game-row">
    <td class="cell-thumb">${thumb}</td>
    <td class="cell-game"><a class="game-title" href="#/mt-game-detail/${esc(slugify(game.title))}">${esc(game.title)}</a>
      <div class="game-meta">${esc(cats)}</div>
      <div class="game-badges">${complexityBadge(game.complexity)} ${bestForBadge(game)}<span class="badge badge-plain">${esc(playersText(game))}</span><span class="badge badge-plain">${esc(game.playing_time_minutes)} min</span></div></td>
    <td class="cell-side">${esc(copies)}</td>
    <td class="cell-action">${action}</td>
  </tr>`;
}
export function render(view, items = [], catalog = null) {
  const rows = items.map(g => gameRow(g, catalog, null)).join('');
  return `<main class="container"><h1>Game Library</h1><table class="library-table"><tbody>${rows}</tbody></table></main>`;
}
