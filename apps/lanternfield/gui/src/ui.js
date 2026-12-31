// Shared page helpers for the Lanternfield pages: DOM building, formatting, the Host connection, versioned writes,
// typed-text drafts and the photo and map files. No business data lives here; every value comes from a
// Lanternfield MCP tool through the Host's Agent connection.

export const T = name => 'lanternfield.' + name;

export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value' && (tag === 'input' || tag === 'select' || tag === 'textarea')) n.value = v;
    else if (k === 'checked' && tag === 'input') n.checked = !!v;
    else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : words(String(c), tag));
  return n;
}
// Text with hyphenated words ("check-in", "Light-filled") keeps each such word on one line, so a narrow screen
// never breaks a word at its hyphen.
function words(text, tag) {
  if (!/\S-\S/.test(text) || ['option', 'textarea', 'title', 'select'].includes(tag)) return document.createTextNode(text);
  const f = document.createDocumentFragment();
  for (const part of text.split(/(\S+-\S+)/)) {
    if (!part) continue;
    if (/^\S+-\S+$/.test(part)) { const s = document.createElement('span'); s.className = 'nw'; s.textContent = part; f.append(s); } else f.append(part);
  }
  return f;
}

// ---- Formatting (amounts in cents; dates as the original shows them, never raw timestamps or ids)
export const usd = c => c == null ? '' : (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: Math.abs(c) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const D = (iso, opts) => new Date(iso.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
export const day = iso => iso ? D(iso, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '';
export const short = iso => iso ? D(iso, { month: 'short', day: 'numeric' }) : '';
export const monthName = ym => D(ym + '-01', { month: 'long', year: 'numeric' });
export const range = (a, b) => {
  if (!a || !b) return '';
  const sameYear = a.slice(0, 4) === b.slice(0, 4), sameMonth = sameYear && a.slice(5, 7) === b.slice(5, 7);
  return sameMonth ? `${short(a)} to ${Number(b.slice(8, 10))}, ${b.slice(0, 4)}` : `${short(a)}${sameYear ? '' : ', ' + a.slice(0, 4)} to ${short(b)}, ${b.slice(0, 4)}`;
};
// A local time written in a record ("2026-12-20T14:00:00-08:00") as "Sun, Dec 20, 2026, 2:00 PM".
export const at = iso => {
  if (!iso) return '';
  const [h, m] = iso.slice(11, 16).split(':').map(Number);
  return `${day(iso)}, ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const clock = hhmm => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const addDays = (iso, n) => { const d = new Date(iso.slice(0, 10) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const nightsBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
export const guestLine = g => {
  if (!g) return '';
  const guests = (g.adults || 0) + (g.children || 0);
  return [plural(guests, 'guest'), g.infants ? plural(g.infants, 'infant') : null, g.pets ? plural(g.pets, 'pet') : null].filter(Boolean).join(', ');
};
export const PLACE = { entire_home: 'Entire home', private_room: 'Private room', shared_room: 'Shared room' };
export const PTYPE = { home: 'home', bungalow: 'bungalow', townhouse: 'townhouse', apartment: 'apartment', condo: 'condo', loft: 'loft', cottage: 'cottage', guesthouse: 'guesthouse', flat: 'flat', room: 'room', suite: 'guest suite', shared: 'shared room' };
export const placeName = l => l.type_of_place === 'entire_home' ? `Entire ${PTYPE[l.property_type] || 'home'}` : l.type_of_place === 'private_room' ? (l.property_type === 'suite' ? 'Private guest suite' : 'Private room') : 'Shared room';
export const AMENITY = { wifi: 'Wifi', essentials: 'Essentials', heating: 'Heating', hot_water: 'Hot water', smoke_alarm: 'Smoke alarm', carbon_monoxide_alarm: 'Carbon monoxide alarm', kitchen: 'Kitchen', washer: 'Washer', dryer: 'Dryer',
  dedicated_workspace: 'Dedicated workspace', tv: 'TV', dishwasher: 'Dishwasher', coffee_maker: 'Coffee maker', iron: 'Iron', ev_charger: 'EV charger', first_aid_kit: 'First aid kit', books_and_games: 'Books and games',
  air_conditioning: 'Air conditioning', paid_parking: 'Paid parking off premises', hair_dryer: 'Hair dryer', patio: 'Patio or balcony', hot_tub: 'Hot tub', crib: 'Crib', free_parking: 'Free parking on premises',
  fire_extinguisher: 'Fire extinguisher', bathtub: 'Bathtub', gym: 'Gym', bbq_grill: 'BBQ grill', elevator: 'Elevator', pool: 'Pool', high_chair: 'High chair', radiant_heating: 'Radiant heating', lake_view: 'Lake view',
  city_skyline_view: 'City skyline view', garden: 'Garden' };
export const CATEGORY = { popular: 'Popular', family_friendly: 'Family friendly', pet_friendly: 'Pet friendly', pools: 'Pools', workspace: 'Workspaces', historic: 'Historic homes', design: 'Design', tiny_homes: 'Tiny homes', city_views: 'City views' };
export const POLICY = { flexible: 'Flexible', moderate: 'Moderate', firm: 'Firm', strict: 'Strict' };
export const RATING_CATS = [['cleanliness', 'Cleanliness'], ['accuracy', 'Accuracy'], ['check_in', 'Check-in'], ['communication', 'Communication'], ['location', 'Location'], ['value', 'Value']];
// Neighborhood names read with "the" in a sentence ("in the Loop").
const THE = ['Loop', 'Near North Side', 'Near West Side', 'Lower West Side', 'Mission', 'Marina', 'Outer Sunset', 'Inner Richmond'];
export const inHood = h => (THE.includes(h) ? 'the ' : '') + h;
export const CITY_NAMES = { austin: 'Austin', chicago: 'Chicago', 'san-francisco': 'San Francisco' };
export const rating = r => r && r.count ? el('span', { class: 'rating', 'aria-label': `Rated ${r.overall.toFixed(2)} out of 5 from ${plural(r.count, 'review')}` }, '\u2605 ', el('span', { class: 'num' }, r.overall.toFixed(2)), el('span', { class: 'dim' }, ` (${r.count})`)) : el('span', { class: 'rating dim' }, 'New');

// ---- Photos (Wikimedia Commons, see photos.json) and maps (USGS The National Map, see maps.json)
let media = null;
export function loadMedia() {
  const get = f => fetch(f).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!media) media = Promise.all([get('/photos/photos.json'), get('/maps/maps.json')]).then(([p, m]) => ({ photos: (p && p.items) || {}, maps: m || { cities: {}, size: { width: 960, height: 600 } } }));
  return media;
}
export const credit = ph => el('span', { class: 'credit' }, 'Photo: ', ph.author || 'unknown author', ' \u00b7 ',
  ph.licence_url ? el('a', { href: ph.licence_url, target: '_blank', rel: 'noopener' }, ph.licence) : ph.licence, ' \u00b7 ', el('a', { href: ph.source, target: '_blank', rel: 'noopener' }, 'Wikimedia Commons'));
// The n-th photo of a listing, Experience or Service; a plain grey box with the words "No photo" when none is bundled.
export function photo(m, id, n, alt, cls = '') {
  const ph = m && m.photos[id] && m.photos[id].find(p => p.slot === n);
  if (!ph) return el('div', { class: 'photo none ' + cls, role: 'img', 'aria-label': 'No photo' }, el('span', {}, 'No photo'));
  return el('img', { class: 'photo ' + cls, src: '/' + ph.file, alt: ph.shows ? `${alt}: photo of ${ph.shows}` : alt, loading: 'lazy', width: '480', height: '320', title: `Photo: ${ph.author || 'unknown author'}, ${ph.licence}` });
}
export function mapPoint(level, lat, lon) {
  const R = 6378137, x = R * lon * Math.PI / 180, y = R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), e = level.extent_3857;
  const left = (x - e.xmin) / (e.xmax - e.xmin) * 100, top = (e.ymax - y) / (e.ymax - e.ymin) * 100;
  return left < 0 || left > 100 || top < 0 || top > 100 ? null : { left, top };
}
// A marker placed by coordinates through the element's style object (the Host's policy refuses style attributes).
export function pin(pt, attrs, ...children) {
  const n = el(attrs.href ? 'a' : 'span', attrs, ...children);
  n.style.left = pt.left.toFixed(2) + '%'; n.style.top = pt.top.toFixed(2) + '%';
  return n;
}

// ---- Connection
export const state = { csrf: '', version: null, now: null, stale: false, busy: false, flash: null };
export const status = el('p', { id: 'status', role: 'status', 'aria-live': 'polite', class: 'wrap' });
export function showError(text) { status.replaceChildren(words(text, 'p')); status.dataset.error = 'true'; }
export function ok(text) { status.replaceChildren(words(text, 'p')); delete status.dataset.error; }

export const LOST = 'The connection to Lanternfield was lost, so we do not know yet whether this went through. Press the same button again: it is sent as the same request and is never done twice. You can also check Trips.';
export async function request(url, method = 'GET', body) {
  let r;
  try { r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {}, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch { throw Object.assign(Error(LOST), { lost: true }); }
  let out;
  try { out = await r.json(); } catch { throw Object.assign(Error(LOST), { lost: true }); }
  if (!r.ok) throw Object.assign(Error(r.status === 401 || r.status === 403 ? 'Open the access link printed by the Host to sign in.' : 'The request was refused. Reload the page and try again.'), { code: 'host_refused' });
  return out;
}
// What each refusal says on the page. Backend texts name tools and ids for agents; the page uses these.
const fmtNight = msg => { const m = /(\d{4}-\d{2}-\d{2})/.exec(msg || ''); return m ? day(m[1]) : null; };
export function message(code, msg) {
  const night = fmtNight(msg);
  switch (code) {
    case 'stale_version': return 'This page changed since it was loaded. Refresh the page before trying again.';
    case 'dates_blocked': return night ? `The night of ${night} is not available${/blocked by the host/.test(msg) ? ' (the host has blocked it)' : ' (it is already booked)'}. Choose other dates.` : 'Some of these nights are not available. Choose other dates.';
    case 'min_stay_not_met': { const m = /(\d+)-night minimum/.exec(msg || ''); return m ? `This place has a ${m[1]}-night minimum stay. Choose more nights.` : 'Choose more nights: this place has a minimum stay.'; }
    case 'max_guests_exceeded': { const m = /allows (\d+) guests/.exec(msg || ''), x = /takes (\d+) guests/.exec(msg || ''); return m ? `This place allows ${m[1]} guests, not counting infants.` : x ? `At most ${x[1]} guests can book this time.` : 'Too many guests for this booking.'; }
    case 'pets_not_allowed': return 'This place does not allow pets.';
    case 'date_in_past': return 'That date has already passed. Choose a later date.';
    case 'outside_calendar': return 'Nights can be booked up to Mar 31, 2027. Choose earlier dates.';
    case 'invalid_dates': return 'Checkout must be after check-in.';
    case 'preview_expired': return 'The price or the calendar changed since this was shown. Look at the new amount below before confirming.';
    case 'stay_started': return 'This stay has already started, so it can no longer be changed or cancelled here. Message the host instead.';
    case 'booking_cancelled': return 'This reservation is cancelled.';
    case 'not_changeable': return 'Only stays can be changed. Cancel this booking and book another time instead.';
    case 'no_change': return 'These are the same dates and guests as your reservation. Change something first.';
    case 'stay_not_finished': return 'You can review this stay after checkout.';
    case 'already_reviewed': return 'You have already reviewed this stay.';
    case 'review_window_closed': return 'Reviews for this stay are closed: they can be written up to 14 days after checkout.';
    case 'not_guest': return 'Only the guest who booked this stay can review it.';
    case 'slot_full': return 'This time is full. Choose another time.';
    case 'not_found': return 'This item could not be found. It may have been removed.';
    case 'permission_denied': return 'This action is not allowed for this account.';
    case 'idempotency_conflict': return 'This request was already sent with other details. Refresh the page and try again.';
    case 'invalid_arguments': return 'Some details are missing or in the wrong form. Check the marked fields.';
    default: return 'Something went wrong and nothing was changed. Try again.';
  }
}
// One tool call. The version observed by a read is kept for the next write; a refused call never updates it, so
// a write refused for a stale version stays refused until the page is refreshed.
export async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (!['ok', 'committed'].includes(r.status)) {
    const schema = /inputSchema|schema/.test(r.message || '');
    throw Object.assign(Error(message(schema ? 'invalid_arguments' : r.status, r.message)), { code: schema ? 'invalid_arguments' : r.status, detail: r.message || '' });
  }
  if (r.version) state.version = r.version;
  return r;
}

// ---- Messages next to the control that caused them, scrolled into view on phone and desktop
export function inline(where, text, kind = 'error') {
  if (!where) return null;
  let n = where.querySelector(':scope > .form-msg');
  if (!n) { n = el('p', { class: 'form-msg', role: kind === 'error' ? 'alert' : 'status' }); where.append(n); }
  n.replaceChildren(words(text, 'p')); n.dataset.kind = kind;
  n.scrollIntoView({ block: 'center', behavior: 'instant' });
  return n;
}
export function clearInline(where) { const n = where && where.querySelector(':scope > .form-msg'); if (n) n.remove(); }

// ---- Writes. One request id per intended change (tool and arguments), kept in this tab's session storage, so a
// press after a lost answer (also after leaving the page and coming back) sends the same request with the same
// expected version and is never applied twice. A stale version blocks every write until the page is refreshed.
const PENDING = 'lanternfield.pending';
const pendingAll = () => { try { return JSON.parse(sessionStorage.getItem(PENDING) || '{}'); } catch { return {}; } };
const pendingSet = (key, v) => { const all = pendingAll(); if (v) all[key] = v; else delete all[key]; sessionStorage.setItem(PENDING, JSON.stringify(all)); };
let rerender = null, mainEl = null, appEl = null;
export function bind({ render, main, app }) { rerender = render; mainEl = main; appEl = app; }
export function staleNotice() {
  if (mainEl.querySelector('[data-conflict]')) return;
  mainEl.prepend(el('div', { class: 'conflict wrap', 'data-conflict': 'true', role: 'alert' }, 'Something else changed this account since the page was loaded. ', el('button', { class: 'btn small', type: 'button', onclick: () => rerender().then(() => ok('Refreshed. Check the amounts again before confirming.')) }, 'Refresh')));
}
// done: the success message kept on the page the write leads to until the next navigation; next(r): the hash to
// open after success; where: the panel that shows a refusal next to its button; saved(r): runs on success before
// the next page is drawn (clears the form's kept text).
// key: names the intended change when its arguments can differ between presses (a booking's quote is fetched
// again when the page is drawn again); a press with a pending key resends the stored arguments unchanged.
export const pendingFor = key => pendingAll()[key] || null;
export async function write(name, args, { done, next, where, button, saved, key = name + ' ' + JSON.stringify(args) } = {}) {
  if (state.busy) return null;
  if (state.stale) { inline(where, message('stale_version')); staleNotice(); return null; }
  let p = pendingAll()[key];
  if (!p) { p = { request_id: 'web-' + crypto.randomUUID(), expected_version: state.version, name, args }; pendingSet(key, p); }
  state.busy = true; appEl.setAttribute('aria-busy', 'true'); if (button) button.disabled = true;
  try {
    const r = await call(p.name || name, { ...(p.args || args), expected_version: p.expected_version, request_id: p.request_id });
    pendingSet(key, null);
    if (saved) saved(r);
    const target = next ? next(r) : null;
    state.flash = { text: done || 'Saved.', hash: target || location.hash };
    // The next page is drawn before the busy mark is lifted, so nothing can be pressed in between.
    if (target && target !== location.hash) { history.pushState(null, '', target); delete status.dataset.error; await rerender(); } else await rerender({ keepScroll: true });
    return r;
  } catch (e) {
    if (e.code) pendingSet(key, null);
    if (e.code === 'stale_version') { state.stale = true; staleNotice(); }
    showError(e.message);
    inline(where, e.message);
    return null;
  } finally { state.busy = false; appEl.setAttribute('aria-busy', 'false'); if (button && button.isConnected) button.disabled = false; }
}

// ---- Typed text kept per form (not per address) while this tab is open, restored when the form is drawn again
const drafts = new Map();
export function draft(formId, form, { skip = [] } = {}) {
  const saved = drafts.get(formId);
  if (saved) for (const [name, v] of Object.entries(saved)) {
    const f = form.elements[name];
    if (!f || skip.includes(name)) continue;
    if (f instanceof RadioNodeList) { for (const x of f) if (x.type === 'radio' || x.type === 'checkbox') x.checked = Array.isArray(v) ? v.includes(x.value) : x.value === v; }
    else if (f.type === 'checkbox') f.checked = v; else f.value = v;
  }
  const save = () => {
    const out = {};
    for (const f of form.elements) {
      if (!f.name || skip.includes(f.name)) continue;
      if (f.type === 'radio') { if (f.checked) out[f.name] = f.value; }
      else if (f.type === 'checkbox' && form.querySelectorAll(`[name="${f.name}"]`).length > 1) { out[f.name] = out[f.name] || []; if (f.checked) out[f.name].push(f.value); }
      else if (f.type === 'checkbox') out[f.name] = f.checked;
      else out[f.name] = f.value;
    }
    drafts.set(formId, out);
  };
  form.addEventListener('input', save); form.addEventListener('change', save);
  return { clear: () => drafts.delete(formId), save };
}

export function route() {
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  const parts = (path || '/').split('/').filter(Boolean).map(decodeURIComponent);
  return { parts, query: new URLSearchParams(query || '') };
}
export const qs = obj => Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false && v !== 0 && v !== '0').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
export const field = (label, control, hint) => el('label', { class: 'field' }, el('span', { class: 'label' }, label), control, hint ? el('span', { class: 'hint' }, hint) : null);
export const title = text => el('h1', { class: 'page-title' }, text);
export const back = (href, label) => el('a', { class: 'back', href }, '\u2190 ', label);
export const today = () => state.now.slice(0, 10);
