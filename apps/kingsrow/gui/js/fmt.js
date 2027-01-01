// Presentation in the account's own time zone (players.get on the bound player).
let zone = 'UTC';
export const setZone = z => { zone = z || 'UTC'; };
export const getZone = () => zone;
const parts = (iso, opts) => new Intl.DateTimeFormat('en-US', {timeZone: zone, ...opts}).format(new Date(iso));
export const dateTime = iso => iso ? parts(iso, {month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'}) : '—';
export const date = iso => iso ? parts(iso, {month: 'short', day: 'numeric', year: 'numeric'}) : '—';
export const time = iso => iso ? parts(iso, {hour: 'numeric', minute: '2-digit', timeZoneName: 'short'}) : '—';
export function remaining(iso, now = Date.now()) {
  if (!iso) return '';
  let s = Math.max(0, Math.round((Date.parse(iso) - now) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const hr = Math.floor(s / 3600); s -= hr * 3600;
  const m = Math.floor(s / 60);
  if (d) return d + (d === 1 ? ' day ' : ' days ') + hr + ' h';
  if (hr) return hr + ' h ' + m + ' min';
  return m + ' min';
}
export function ago(iso, now) {
  const s = Math.round((now - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' minutes ago';
  if (s < 86400) return Math.floor(s / 3600) + ' hours ago';
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : d < 30 ? d + ' days ago' : date(iso);
}
export const perfName = p => ({correspondence: 'Correspondence', rapid: 'Rapid', blitz: 'Blitz', puzzle: 'Puzzles'})[p] || p;
export const diff = n => n == null ? '' : n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '±0';
export const statusText = g => ({started: 'Playing', playing: 'Playing', created: 'Created', mate: 'Checkmate', resign: (g.winner === 'white' ? 'Black' : 'White') + ' resigned',
  draw: 'Draw', stalemate: 'Stalemate', outoftime: 'Time out', aborted: 'Game aborted'})[g.status] || g.status;
export const tc = g => g.kind === 'correspondence' ? g.days_per_move + (g.days_per_move === 1 ? ' day' : ' days') + ' per move' : g.clock ? (g.clock.limit_s / 60) + '+' + g.clock.increment_s : '';
export const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
