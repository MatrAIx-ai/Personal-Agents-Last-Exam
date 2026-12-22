// Harbor Hotels' pages: the hotel program's own site (find a hotel, its rates in points, Points +
// Cash, a free night certificate or cash, review and book, my stays, cancel, the points account,
// awards, charges and messages). Every page reads the same App state the Agent's MCP tools read,
// through the Host bridge, and the two changes are those tools: harbor.book and harbor.cancel.
// Points arriving from Waypoint, a hotel changing category, the expiry warning and expired points
// are Infra events: the pages show their results and cannot cause them.
import {connect, call, write, can} from '/bridge.js';

const root = document.getElementById('app');
const idPart = value => encodeURIComponent(value).replace(/\./g, '%2E');
const state = {ready:false, me:null, stays:[], now:null, stamp:'', drawn:'', toast:null};

function h(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const child of children.flat(Infinity)) if (child !== null && child !== undefined && child !== false) node.append(child);
  return node;
}

// ---------- words ----------
// Stay dates are calendar dates at the hotel. Times of account entries are read from each
// timestamp's own offset and shown with it, never converted to the viewer's time zone.
const utc = (key, options) => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', ...options}).format(new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10))));
const dayShort = iso => utc(iso, {weekday:'short', month:'short', day:'numeric'});
const dayFull = iso => utc(iso, {weekday:'short', month:'short', day:'numeric', year:'numeric'});
const dayPlain = iso => utc(iso, {month:'short', day:'numeric', year:'numeric'});
const clock = iso => (/T(\d{2}:\d{2})/.exec(iso || '') || [])[1] || '';
const zone = iso => { const m = /([+-])(\d{2}):(\d{2})$/.exec(iso || ''); return m ? 'UTC' + (m[1] === '-' ? '−' : '+') + (+m[2]) + (m[3] === '00' ? '' : ':' + m[3]) : 'UTC'; };
const stampText = iso => dayPlain(iso) + ', ' + clock(iso) + ' (' + zone(iso) + ')';
const ms = iso => Date.parse(iso);
const newest = (list, at) => list.map((x, i) => [x, i]).sort((a, b) => ms(at(b[0])) - ms(at(a[0])) || b[1] - a[1]).map(x => x[0]);
const validDay = text => /^\d{4}-\d{2}-\d{2}$/.test(text || '') && !Number.isNaN(Date.parse(text + 'T00:00:00Z')) && new Date(text + 'T00:00:00Z').toISOString().slice(0, 10) === text;
const addDays = (key, n) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10) + n)).toISOString().slice(0, 10);
const nightsOf = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const points = n => Number(n).toLocaleString('en-US');
const money = cents => (cents < 0 ? '−$' : '$') + (Math.abs(cents) / 100).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
const nights = n => n + (n === 1 ? ' night' : ' nights');
const cardName = label => { const w = (label || '').replace(/^card-/, '').replace(/-/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1) + ' card'; };
const stayDates = (a, b) => dayShort(a) + ' – ' + dayFull(b);
const METHOD = {points:'Points', points_cash:'Points + Cash', certificate:'Free night certificate', cash:'Cash'};
const HISTORY = {booked:'Booked', cancelled:'Cancelled', issued:'Issued', used:'Used for a stay', restored:'Returned after a cancelled stay', expired:'Expired'};
const LEDGER = {opening:'Opening balance', transfer_in:'Transfer from Waypoint Rewards', redeem:'Award stay', refund:'Points returned', expire:'Points expired'};
const NOTICE = {booking_confirmed:['Reservation', 'ok'], category_change:['Category change', 'warn'], expiry_warning:['Points expiring', 'off']};
const today = () => state.now.slice(0, 10);
// forfeited_at is history: the last time points expired. The balance is expired only until new activity
// gives it a later deadline (points arriving afterwards expire on expires_at like any others).
const lapsed = me => !!me.forfeited_at && ms(me.expires_at) <= ms(me.forfeited_at);
// Photographs of the hotels' neighbourhoods (img/hotels/, credited on /credits). A hotel without one is shown without a picture.
const PHOTOS = new Set(['hotel-atlanta', 'hotel-boston', 'hotel-cancun', 'hotel-chicago-loop', 'hotel-denver', 'hotel-ginza', 'hotel-haneda', 'hotel-houston', 'hotel-kyoto', 'hotel-lisbon', 'hotel-london', 'hotel-mexico-city', 'hotel-minneapolis', 'hotel-new-york', 'hotel-orlando', 'hotel-paris', 'hotel-san-francisco', 'hotel-santa-monica', 'hotel-seattle', 'hotel-waikiki']);
const photo = (id, name, cls) => PHOTOS.has(id) ? h('img', {class:cls, src:'/img/hotels/' + id + '.jpg', alt:'The neighbourhood of ' + name, width:'960', height:'640'}) : null;

// ---------- reading the account ----------
// The two reads are separate calls; a reading is used only when both answers come from the same version.
async function together(read) {
  let answers;
  for (let tries = 0; tries < 4; tries++) {
    answers = await read();
    if (new Set(answers.map(a => JSON.stringify(a.version))).size === 1) break;
  }
  return answers;
}
async function reread() {
  const [me, list] = await together(() => Promise.all([call('harbor.account'), call('harbor.reservations', {})]));
  Object.assign(state, {ready:true, me, stays:list.items, now:list.as_of, stamp:JSON.stringify([me.version, list.version, list.as_of])});
}
// A change Core has applied stays applied when the account cannot be read again right after it. The page then opens
// `list`, which has no control for sending the change again, and says so; a later poll redraws it.
async function applied(text, url, list) {
  const read = await reread().then(() => true, () => false);
  state.toast = {kind:'good', text:read ? text : text + ' Harbor Hotels cannot be read right now, so the list below may not show it yet.'};
  go(read ? url : list);
}
const stayOf = id => state.stays.find(r => r.id === id);
// A stay is ahead while its check-in date is after today at the hotel; that is also how long it can be cancelled.
const phase = r => r.status === 'cancelled' ? 'cancelled' : r.check_out <= r.hotel.today ? 'past' : 'upcoming';
const ahead = r => r.status === 'confirmed' && r.hotel.today < r.check_in;
const statusPill = r => r.status === 'cancelled' ? h('span', {class:'pill off'}, 'Cancelled') : phase(r) === 'past' ? h('span', {class:'pill done'}, 'Completed') :
  ahead(r) ? h('span', {class:'pill ok'}, 'Confirmed') : h('span', {class:'pill warn'}, 'In house');
const paidText = r => r.payment.method === 'certificate' ? 'Free night certificate' : r.payment.method === 'points' ? points(r.points) + ' points' :
  r.payment.method === 'points_cash' ? points(r.points) + ' points + ' + money(r.cash_cents) : money(r.cash_cents);
const certName = c => 'Free night certificate, up to Category ' + c.category_cap;
const activeCerts = () => state.me.certificates.filter(c => c.status === 'active');
// Why a certificate cannot pay for this stay, in the program's own order of rules.
function certBlock(c, offer, count, checkIn) {
  if (count !== 1) return 'A certificate pays for exactly 1 night.';
  if (offer.category > c.category_cap) return 'This hotel is Category ' + offer.category + '; the certificate covers up to Category ' + c.category_cap + '.';
  if (checkIn > c.expires_on) return 'The certificate is for check-in on or before ' + dayPlain(c.expires_on) + '.';
  return 'The certificate cannot be used for this stay.';
}

// ---------- routes ----------
function go(url, replace) {
  if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  if (!replace) window.scrollTo(0, 0);
  render();
}
document.addEventListener('click', event => {
  const a = event.target.closest && event.target.closest('a[href]');
  if (!a || a.target || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || a.origin !== location.origin) return;
  event.preventDefault();
  go(a.pathname + a.search, a.dataset.keep === 'scroll');
});
window.addEventListener('popstate', () => render());
const withQuery = (path, query, changes) => {
  const q = new URLSearchParams(query);
  for (const [k, v] of Object.entries(changes)) { if (v === null || v === undefined || v === '') q.delete(k); else q.set(k, v); }
  const text = q.toString();
  return path + (text ? '?' + text : '');
};

// ---------- frame ----------
const NAV = [['/', 'Book'], ['/stays', 'My stays'], ['/account', 'My account'], ['/messages', 'Messages']];
function frame(active, title, content, opts = {}) {
  const toast = state.toast; state.toast = null;
  return h('div', {class:'site'},
    h('header', {class:'top'}, h('div', {class:'wrap top-in'},
      h('a', {class:'logo', href:'/', 'aria-label':'Harbor Hotels home'}, h('img', {src:'/img/logo.svg', alt:'Harbor Hotels', width:'190', height:'40'})),
      h('nav', {class:'menu', 'aria-label':'Main'}, NAV.map(([href, label]) => h('a', {href, 'aria-current':active === href ? 'page' : null}, label))),
      h('a', {class:'member', href:'/account'}, h('span', {class:'member-no'}, state.me.member_number), h('strong', {}, points(state.me.balance) + ' points')))),
    opts.band || null,
    h('main', {class:'wrap body'},
      opts.back ? h('a', {class:'back', href:opts.back[0]}, '‹ ' + opts.back[1]) : null,
      h('h1', {class:opts.hideTitle ? 'sr' : null}, title),
      toast ? h('div', {class:'toast ' + toast.kind, role:'status'}, toast.text) : null, content),
    h('footer', {class:'foot'}, h('div', {class:'wrap foot-in'},
      h('div', {}, h('h2', {}, 'Harbor Hotels'), h('p', {}, 'Stay dates are calendar dates at the hotel. A reservation can be cancelled until the day before check-in.')),
      h('nav', {'aria-label':'Footer'}, NAV.map(([href, label]) => h('a', {href}, label)), h('a', {href:'/credits'}, 'Photo credits')))));
}
// A control with its label beside it, tied by id so the label names only the control.
let fieldNo = 0;
function field(label, control, cls) {
  const id = 'f' + (++fieldNo); control.id = id;
  return h('div', {class:cls || 'field'}, h('label', {for:id}, label), control);
}
const errorNode = text => text ? h('p', {class:'notice bad', role:'alert'}, text) : null;
const empty = (text, href, label) => h('div', {class:'empty'}, h('p', {}, text), href ? h('a', {class:'button primary', href}, label) : null);
function pager(base, query, page, pages) {
  return pages > 1 ? h('nav', {class:'pager', 'aria-label':'Pages'},
    page > 1 ? h('a', {class:'button', href:withQuery(base, query, {page:page - 1 === 1 ? null : page - 1})}, '‹ Previous') : h('span', {class:'button off'}, '‹ Previous'),
    h('span', {}, 'Page ' + page + ' of ' + pages),
    page < pages ? h('a', {class:'button', href:withQuery(base, query, {page:page + 1})}, 'Next ›') : h('span', {class:'button off'}, 'Next ›')) : null;
}
const pageOf = (query, rows, size) => { const pages = Math.max(1, Math.ceil(rows.length / size)); return [Math.min(pages, Math.max(1, +(query.get('page') || 1) || 1)), pages]; };

// ---------- the stay being searched ----------
const stayIn = query => ({city:(query.get('city') || '').trim(), in:query.get('in') || '', out:query.get('out') || '', pay:['points', 'points_cash', 'cash'].includes(query.get('pay')) ? query.get('pay') : 'points'});
function stayProblem(s) {
  if (!s.in || !s.out) return 'Choose a check-in and a check-out date.';
  if (!validDay(s.in) || !validDay(s.out)) return 'Choose real calendar dates.';
  if (s.out <= s.in) return 'Check-out must be after check-in.';
  if (nightsOf(s.in, s.out) > 30) return 'A stay can be at most 30 nights.';
  return '';
}
const stayQuery = s => ({city:s.city || null, in:s.in, out:s.out, pay:s.pay === 'points' ? null : s.pay});
const stayArgs = s => ({...(s.city ? {city:s.city} : {}), check_in:s.in, check_out:s.out});

function searchForm(s) {
  const errors = h('div', {});
  const submit = event => {
    event.preventDefault();
    const f = new FormData(event.target), next = {city:String(f.get('city') || '').trim(), in:String(f.get('in') || ''), out:String(f.get('out') || ''), pay:String(f.get('pay') || 'points')};
    const bad = stayProblem(next) || (next.in <= today() ? 'Choose a check-in date after ' + dayFull(today()) + '.' : '');
    if (bad) { errors.replaceChildren(errorNode(bad)); return; }
    go(withQuery('/hotels', '', stayQuery(next)));
  };
  return h('form', {class:'search', onsubmit:submit, novalidate:true},
    h('div', {class:'search-row'},
      field('Destination', h('input', {type:'text', name:'city', value:s.city, placeholder:'City, or leave empty for every hotel', autocomplete:'off', maxlength:'80'})),
      field('Check-in', h('input', {type:'date', name:'in', value:s.in, min:addDays(today(), 1)})),
      field('Check-out', h('input', {type:'date', name:'out', value:s.out, min:addDays(today(), 2)})),
      field('Show prices in', h('select', {name:'pay'}, ['points', 'points_cash', 'cash'].map(k => h('option', {value:k, selected:k === s.pay}, METHOD[k])))),
      h('button', {type:'submit', class:'button primary'}, 'Find hotels')),
    errors);
}

function stayCard(r) {
  return h('a', {class:'stay-card', href:'/stays/' + idPart(r.id)},
    h('div', {class:'stay-main'}, h('h3', {}, r.hotel.name), h('p', {}, r.hotel.city + ' · ' + stayDates(r.check_in, r.check_out) + ' · ' + nights(r.nights))),
    h('div', {class:'stay-meta'}, h('span', {}, 'Confirmation'), h('strong', {}, r.confirmation)),
    h('div', {class:'stay-meta'}, h('span', {}, 'Paid with'), h('strong', {}, paidText(r))),
    h('div', {class:'stay-status'}, statusPill(r), h('span', {class:'go'}, 'View ›')));
}

async function homePage(query) {
  const me = state.me, s = stayIn(query), next = state.stays.filter(r => phase(r) === 'upcoming'), certs = activeCerts();
  const band = h('section', {class:'band'}, h('div', {class:'wrap'}, h('p', {class:'band-kicker'}, 'World of Harbor'), h('h2', {}, 'Find a hotel'), searchForm(s)));
  // Hotels with award nights tomorrow, cheapest first, as harbor.search prices them.
  const from = addDays(today(), 1), to = addDays(today(), 2);
  let picks = [];
  try { picks = (await call('harbor.search', {check_in:from, check_out:to})).hotels.filter(o => o.award_available && PHOTOS.has(o.hotel_id))
    .sort((a, b) => a.prices.points.points - b.prices.points.points || a.name.localeCompare(b.name)).slice(0, 8); } catch { picks = []; }
  const lead = next.find(r => PHOTOS.has(r.hotel_id));
  const feature = lead ? h('a', {class:'feature', href:'/stays/' + idPart(lead.id)}, photo(lead.hotel_id, lead.hotel.name, 'feature-photo'),
      h('span', {class:'feature-cap'}, h('span', {}, 'Your next stay'), h('strong', {}, lead.hotel.name), h('span', {}, lead.hotel.city + ' · ' + stayDates(lead.check_in, lead.check_out))))
    : picks.length ? h('a', {class:'feature', href:withQuery('/hotels/' + idPart(picks[0].hotel_id), '', {in:from, out:to})}, photo(picks[0].hotel_id, picks[0].name, 'feature-photo'),
      h('span', {class:'feature-cap'}, h('span', {}, 'Award nights from ' + points(picks[0].prices.points.points) + ' points'), h('strong', {}, picks[0].name), h('span', {}, picks[0].city + ' · Category ' + picks[0].category))) : null;
  return frame('/', 'Book a stay', [
    feature,
    h('div', {class:'cards3'},
      h('a', {class:'card', href:'/account'}, h('span', {class:'card-k'}, 'Your points'), h('strong', {}, points(me.balance)),
        h('span', {}, lapsed(me) ? 'Points expired on ' + dayPlain(me.forfeited_at) : me.balance ? 'Expire ' + dayPlain(me.expires_at) + ' without new activity' : 'Points activity ›')),
      h('a', {class:'card', href:'/account/awards'}, h('span', {class:'card-k'}, 'Free night certificates'), h('strong', {}, String(certs.length)),
        h('span', {}, certs.length ? 'Use by ' + dayPlain(certs.map(c => c.expires_on).sort()[0]) : 'Awards ›')),
      h('a', {class:'card', href:'/stays'}, h('span', {class:'card-k'}, 'Upcoming stays'), h('strong', {}, String(next.length)), h('span', {}, 'My stays ›'))),
    h('h2', {class:'section-title'}, 'Your next stays'),
    next.length ? h('div', {class:'stay-list'}, next.slice(0, 3).map(stayCard)) : empty('You have no upcoming stays.'),
    picks.length ? [h('h2', {class:'section-title'}, 'Hotels for your points'),
      h('p', {class:'muted picks-note'}, 'Award nights for ' + stayDates(from, to) + ', lowest first.'),
      h('div', {class:'picks'}, picks.map(o => h('a', {class:'pick', href:withQuery('/hotels/' + idPart(o.hotel_id), '', {in:from, out:to})}, photo(o.hotel_id, o.name, 'pick-photo'),
        h('span', {class:'pick-body'}, h('strong', {class:'pick-name'}, o.name), h('span', {class:'muted'}, o.city + ' · Category ' + o.category),
          h('span', {class:'pick-price'}, h('strong', {}, points(o.prices.points.points)), ' points per night')))))] : null], {band, hideTitle:true});
}

// ---------- results ----------
const stayBand = (where, s, count) => h('section', {class:'summary-band'}, h('div', {class:'wrap summary-in'},
  h('div', {}, h('strong', {}, where), h('span', {}, stayDates(s.in, s.out) + ' · ' + nights(count))),
  h('a', {class:'button', href:withQuery('/', '', stayQuery(s))}, 'Modify search')));
// What the member can pay with, beside the list.
function walletPanel() {
  const me = state.me, certs = activeCerts();
  return h('aside', {class:'results-side'},
    h('section', {class:'panel'}, h('h2', {}, 'Your points'), h('p', {class:'big'}, points(me.balance)),
      h('p', {class:'muted'}, lapsed(me) ? 'Points expired on ' + dayPlain(me.forfeited_at) : me.balance ? 'Expire ' + dayPlain(me.expires_at) + ' without new activity' : 'No points yet'),
      h('a', {href:'/account'}, 'Points activity ›')),
    h('section', {class:'panel'}, h('h2', {}, 'Free night certificates'),
      certs.length ? h('ul', {class:'timeline'}, certs.map(c => h('li', {}, 'Up to Category ' + c.category_cap, h('span', {}, 'One night, check-in on or before ' + dayPlain(c.expires_on))))) : h('p', {class:'muted'}, 'You have no certificate to use.'),
      h('a', {href:'/account/awards'}, 'Awards ›')));
}
function offerPrice(o, pay) {
  if (pay === 'cash') return [money(o.prices.cash.cash_cents), null];
  if (!o.award_available) return [null, 'No award nights on ' + o.blackout_nights.map(dayShort).join(', ')];
  if (pay === 'points_cash') return o.prices.points_cash ? [points(o.prices.points_cash.points) + ' points + ' + money(o.prices.points_cash.cash_cents), null] : [null, 'Points + Cash is not offered at this category'];
  return [points(o.prices.points.points) + ' points', null];
}
const sortKey = (o, pay) => pay === 'cash' ? o.prices.cash.cash_cents : pay === 'points_cash' ? (o.prices.points_cash ? o.prices.points_cash.points : Infinity) : o.prices.points.points;
function changeNote(o) {
  const c = o.upcoming_category_change;
  return c ? h('p', {class:'note warn'}, 'Moves to Category ' + c.category + ' on ' + dayPlain(c.effective_at) + '. A stay booked before then keeps today\'s price.') : null;
}
function hotelCard(o, s, count) {
  const [price, why] = offerPrice(o, s.pay), certs = activeCerts().filter(c => o.eligible_certificate_ids.includes(c.id));
  const pic = photo(o.hotel_id, o.name, 'hotel-photo');
  return h('article', {class:'hotel' + (pic ? ' with-photo' : '')}, pic,
    h('div', {class:'hotel-main'}, h('h3', {}, h('a', {href:withQuery('/hotels/' + idPart(o.hotel_id), '', {in:s.in, out:s.out})}, o.name)),
      h('p', {class:'muted'}, o.city + ' · ', h('span', {class:'pill cat'}, 'Category ' + o.category)),
      changeNote(o),
      certs.length ? h('p', {class:'note ok'}, 'Your free night certificate can pay for this night.') : null,
      !o.dates_open ? h('p', {class:'note bad'}, 'Check-in must be after today at the hotel.') : null),
    h('div', {class:'hotel-price'},
      price ? [h('strong', {}, price), h('span', {class:'muted'}, 'for ' + nights(count))] : [h('span', {class:'none'}, why), h('span', {class:'muted'}, 'Cash rate ' + money(o.prices.cash.cash_cents))],
      h('a', {class:'button', href:withQuery('/hotels/' + idPart(o.hotel_id), '', {in:s.in, out:s.out})}, 'View rates')));
}

async function hotelsPage(query) {
  const s = stayIn(query), bad = stayProblem(s);
  if (bad) return frame('/', 'Find a hotel', [errorNode(bad), searchForm(s)]);
  let found;
  try { found = await call('harbor.search', stayArgs(s)); }
  catch (e) { return frame('/', 'Find a hotel', [errorNode(e.message), searchForm(s)]); }
  const sort = ['price', 'name'].includes(query.get('sort')) ? query.get('sort') : 'category', only = query.get('award') === '1';
  const list = found.hotels.filter(o => !only || o.award_available).sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'price' ? sortKey(a, s.pay) - sortKey(b, s.pay) || a.name.localeCompare(b.name) : 0);
  const where = s.city || 'All hotels';
  const summary = stayBand(where, s, found.nights);
  let band = summary;
  const title = s.city ? 'Hotels in ' + s.city : 'All Harbor hotels';
  if (!found.hotels.length) return frame('/', title, empty('Harbor has no hotel in "' + s.city + '".', withQuery('/hotels', query, {city:null}), 'See every hotel for these dates'), {band});
  const groups = s.city || sort !== 'category' ? [[null, list]] : [...new Set(list.map(o => o.city))].map(city => [city, list.filter(o => o.city === city)]);
  band = [summary, h('section', {class:'filter-bar'}, h('div', {class:'wrap tools'},
      h('span', {class:'count'}, list.length + (list.length === 1 ? ' hotel' : ' hotels')),
      field('Show prices in', h('select', {onchange:e => go(withQuery('/hotels', query, {pay:e.target.value === 'points' ? null : e.target.value}), true)}, ['points', 'points_cash', 'cash'].map(k => h('option', {value:k, selected:k === s.pay}, METHOD[k]))), 'inline'),
      field('Sort by', h('select', {onchange:e => go(withQuery('/hotels', query, {sort:e.target.value === 'category' ? null : e.target.value}), true)}, [['category', s.city ? 'Category' : 'City, then category'], ['price', 'Price'], ['name', 'Name']].map(([k, t]) => h('option', {value:k, selected:k === sort}, t))), 'inline'),
      h('label', {class:'check'}, h('input', {type:'checkbox', checked:only, onchange:e => go(withQuery('/hotels', query, {award:e.target.checked ? '1' : null}), true)}), 'Award nights available only')))];
  return frame('/', title, h('div', {class:'results'},
    h('div', {class:'results-main'}, list.length ? groups.map(([city, rows]) => [city ? h('h2', {class:'section-title'}, city) : null, h('div', {class:'hotel-list'}, rows.map(o => hotelCard(o, s, found.nights)))]) :
      empty('No hotel has award nights on these dates.', withQuery('/hotels', query, {award:null}), 'Show every hotel')),
    walletPanel()), {band});
}

// ---------- one hotel and its rates ----------
async function offerFor(id, s) {
  const found = await call('harbor.search', {check_in:s.in, check_out:s.out});
  return [found, found.hotels.find(o => o.hotel_id === id)];
}
function datesForm(base, s, label) {
  const errors = h('div', {});
  const submit = event => {
    event.preventDefault();
    const f = new FormData(event.target), next = {...s, in:String(f.get('in') || ''), out:String(f.get('out') || '')};
    const bad = stayProblem(next);
    if (bad) { errors.replaceChildren(errorNode(bad)); return; }
    go(withQuery(base, '', {in:next.in, out:next.out}), true);
  };
  return h('form', {class:'dates', onsubmit:submit, novalidate:true}, field('Check-in', h('input', {type:'date', name:'in', value:s.in, min:addDays(today(), 1)})), field('Check-out', h('input', {type:'date', name:'out', value:s.out, min:addDays(today(), 2)})),
    h('button', {type:'submit', class:'button'}, label), errors);
}
async function hotelPage(id, query) {
  const s = stayIn(query), base = '/hotels/' + idPart(id), bad = stayProblem(s);
  if (bad) return frame('/', 'Choose your dates', [h('p', {class:'lead'}, 'Rates depend on the dates of the stay.'), datesForm(base, s, 'See rates'), s.in || s.out ? errorNode(bad) : null]);
  let found, o;
  try { [found, o] = await offerFor(id, s); } catch (e) { return frame('/', 'Choose your dates', [errorNode(e.message), datesForm(base, s, 'See rates')]); }
  if (!o) return frame('/', 'Hotel not found', empty('There is no hotel at this address.', withQuery('/hotels', '', {in:s.in, out:s.out}), 'See every hotel'));
  const open = can('harbor.book') && o.dates_open, me = state.me;
  const bookLink = (pay, extra) => withQuery('/book', '', {hotel:o.hotel_id, in:s.in, out:s.out, pay, ...extra});
  const rate = (name, price, per, why, href) => h('article', {class:'rate' + (why ? ' closed' : '')},
    h('div', {class:'rate-main'}, h('h3', {}, name), per ? h('p', {class:'muted'}, per) : null, why ? h('p', {class:'note bad'}, why) : null),
    h('div', {class:'rate-price'}, price ? h('strong', {}, price) : null, !why && open ? h('a', {class:'button primary', href}, 'Book') : null));
  const short = need => need > me.balance ? 'You have ' + points(me.balance) + ' points; this stay needs ' + points(need) + '.' : '';
  const blocked = o.award_available ? '' : 'No award nights on ' + o.blackout_nights.map(dayFull).join(', ') + '.';
  const p = o.prices;
  return frame('/', o.name, [
    h('section', {class:'hotel-head'}, photo(o.hotel_id, o.name, 'head-photo'), h('div', {class:'hotel-info'},
      h('p', {class:'lead'}, o.city + ' · ', h('span', {class:'pill cat'}, 'Category ' + o.category)),
      changeNote(o),
      h('section', {class:'panel quiet'}, h('h2', {}, stayDates(s.in, s.out) + ' · ' + nights(found.nights)), datesForm(base, s, 'Change dates')))),
    !can('harbor.book') ? h('p', {class:'notice'}, 'Booking is not open in this view.') : !o.dates_open ? h('p', {class:'notice bad'}, 'Check-in must be after today at the hotel. Choose a later date.') : null,
    h('h2', {class:'section-title'}, 'Ways to pay for this stay'),
    h('div', {class:'rates across'},
      rate('Points', points(p.points.points) + ' points', points(p.points.points / found.nights) + ' points per night', blocked || short(p.points.points), bookLink('points')),
      p.points_cash ? rate('Points + Cash', points(p.points_cash.points) + ' points + ' + money(p.points_cash.cash_cents), points(p.points_cash.points / found.nights) + ' points + ' + money(p.points_cash.cash_cents / found.nights) + ' per night', blocked || short(p.points_cash.points), bookLink('points_cash')) :
        rate('Points + Cash', null, null, 'Points + Cash is not offered at Category ' + o.category + '.'),
      activeCerts().map(c => rate(certName(c), '1 certificate', 'Use for check-in on or before ' + dayPlain(c.expires_on), blocked || (o.eligible_certificate_ids.includes(c.id) ? '' : certBlock(c, o, found.nights, s.in)), bookLink('certificate', {cert:c.id}))),
      rate('Cash', money(p.cash.cash_cents), money(p.cash.cash_cents / found.nights) + ' per night', '', bookLink('cash'))),
    h('p', {class:'fine'}, 'Prices are for the whole stay at the category in effect now and are locked when you book. Prices read ' + stampText(found.priced_at) + '.')],
    {back:[withQuery('/hotels', '', {in:s.in, out:s.out}), 'Hotels'], band:stayBand(o.city, {...s, city:o.city}, found.nights)});
}

// ---------- review and book ----------
async function bookPage(query) {
  const s = stayIn(query), id = query.get('hotel') || '', bad = stayProblem(s), here = q => withQuery('/book', query, q);
  if (!id || bad) return frame('/', 'Review your stay', empty(bad || 'Choose a hotel first.', '/', 'Find a hotel'));
  if (!can('harbor.book')) return frame('/', 'Review your stay', empty('Booking is not open in this view.', '/', 'Find a hotel'));
  let found, o;
  try { [found, o] = await offerFor(id, s); } catch (e) { return frame('/', 'Review your stay', errorNode(e.message)); }
  const back = [withQuery('/hotels/' + idPart(id), '', {in:s.in, out:s.out}), o ? o.name : 'Hotels'];
  if (!o) return frame('/', 'Review your stay', empty('There is no hotel at this address.', '/', 'Find a hotel'));
  const me = state.me, method = ['points', 'points_cash', 'certificate', 'cash'].includes(query.get('pay')) ? query.get('pay') : 'points';
  const certs = activeCerts().filter(c => o.eligible_certificate_ids.includes(c.id)), cert = certs.find(c => c.id === query.get('cert')) || certs[0];
  const card = me.payment_labels.includes(query.get('card')) ? query.get('card') : me.payment_labels[0];
  // What a way to pay costs at an offer's prices: [points, cents], or null where it is not offered.
  const costOf = x => method === 'points' ? [x.prices.points.points, 0] : method === 'points_cash' ? (x.prices.points_cash ? [x.prices.points_cash.points, x.prices.points_cash.cash_cents] : null) : method === 'cash' ? [0, x.prices.cash.cash_cents] : [0, 0];
  const cost = costOf(o);
  const why = !o.dates_open ? 'Check-in must be after today at the hotel.' :
    method !== 'cash' && !o.award_available ? 'No award nights on ' + o.blackout_nights.map(dayFull).join(', ') + '.' :
    method === 'points_cash' && !cost ? 'Points + Cash is not offered at Category ' + o.category + '.' :
    method === 'certificate' && !cert ? (activeCerts().length ? certBlock(activeCerts()[0], o, found.nights, s.in) : 'You have no free night certificate to use.') :
    cost && cost[0] > me.balance ? 'You have ' + points(me.balance) + ' points; this stay needs ' + points(cost[0]) + '.' : '';
  const needsCard = ['points_cash', 'cash'].includes(method);
  const book = async event => {
    event.target.disabled = true;
    const payment = {method, ...(method === 'certificate' ? {certificate_id:cert.id} : {}), ...(needsCard ? {payment_label:card} : {})};
    // harbor.book prices the stay at the moment it commits, so it is sent against the reading this total came from.
    // If the program has moved on since, the stay is priced again and booked only at the total shown here; a new
    // total is shown first and booked when the member completes the booking again.
    const samePrice = async () => {
      await reread();
      const [, now] = await offerFor(id, s);
      if (!now || now.category !== o.category || JSON.stringify(costOf(now)) !== JSON.stringify(cost)) {
        throw Object.assign(Error('The price of this stay changed while you were reviewing it. Nothing was booked: check the new total, then complete the booking.'), {code:'price_changed'});
      }
    };
    try {
      const out = await write('harbor.book', {hotel_id:o.hotel_id, check_in:s.in, check_out:s.out, payment}, samePrice, found.version);
      await applied('Your stay is booked. Confirmation ' + out.confirmation + '.', '/stays/' + idPart(out.id), '/stays');
    } catch (e) { await reread().catch(() => {}); state.toast = {kind:'bad', text:e.message}; go(here({}), true); }
  };
  return frame('/', 'Review your stay', h('div', {class:'two'},
    h('div', {class:'main-col'},
      h('section', {class:'panel'}, h('h2', {}, o.name), h('p', {class:'muted'}, o.city + ' · Category ' + o.category),
        h('dl', {class:'facts'}, h('dt', {}, 'Check-in'), h('dd', {}, dayFull(s.in)), h('dt', {}, 'Check-out'), h('dd', {}, dayFull(s.out)), h('dt', {}, 'Length of stay'), h('dd', {}, nights(found.nights)))),
      h('section', {class:'panel'}, h('h2', {}, 'How you pay'),
        field('Pay with', h('select', {onchange:e => go(here({pay:e.target.value}), true)}, ['points', 'points_cash', 'certificate', 'cash'].filter(k => k !== 'certificate' || activeCerts().length).map(k => h('option', {value:k, selected:k === method}, METHOD[k])))),
        method === 'certificate' && certs.length > 1 ? field('Certificate', h('select', {onchange:e => go(here({cert:e.target.value}), true)}, certs.map(c => h('option', {value:c.id, selected:c === cert}, certName(c) + ', use by ' + dayPlain(c.expires_on))))) : null,
        method === 'certificate' && cert ? h('p', {class:'muted'}, certName(cert) + ', for check-in on or before ' + dayPlain(cert.expires_on) + '.') : null,
        needsCard ? field('Card for ' + money(cost ? cost[1] : 0), h('select', {onchange:e => go(here({card:e.target.value}), true)}, me.payment_labels.map(l => h('option', {value:l, selected:l === card}, cardName(l))))) : null)),
    h('aside', {class:'panel total'}, h('h2', {}, 'Your stay total'),
      h('dl', {class:'facts'},
        h('dt', {}, 'Points'), h('dd', {}, cost && cost[0] ? points(cost[0]) : '—'),
        h('dt', {}, 'Charged to your card'), h('dd', {}, cost && cost[1] ? money(cost[1]) : '—'),
        method === 'certificate' ? [h('dt', {}, 'Certificates'), h('dd', {}, cert ? '1' : '—')] : null,
        h('dt', {}, 'Points after this stay'), h('dd', {}, cost && !why ? points(me.balance - cost[0]) : points(me.balance))),
      why ? h('p', {class:'notice bad', role:'alert'}, why) : null,
      h('button', {type:'button', class:'button primary wide', disabled:!!why, onclick:book}, 'Complete booking'),
      h('p', {class:'fine'}, 'Free cancellation until the day before check-in at the hotel. The price is locked at Category ' + o.category + ' when you book.'))), {back});
}

// ---------- my stays ----------
function staysPage(query) {
  const show = ['past', 'cancelled'].includes(query.get('show')) ? query.get('show') : 'upcoming';
  const by = k => state.stays.filter(r => phase(r) === k);
  const rows = by(show).sort((a, b) => show === 'upcoming' ? a.check_in.localeCompare(b.check_in) : b.check_in.localeCompare(a.check_in));
  const [page, pages] = pageOf(query, rows, 4);
  return frame('/stays', 'My stays', [
    h('nav', {class:'tabs', 'aria-label':'Stays'}, [['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled']].map(([k, t]) => h('a', {href:withQuery('/stays', '', {show:k === 'upcoming' ? null : k}), 'aria-current':k === show ? 'page' : null}, t + ' (' + by(k).length + ')'))),
    rows.length ? h('div', {class:'stay-list'}, rows.slice((page - 1) * 4, page * 4).map(stayCard)) : empty({upcoming:'You have no upcoming stays.', past:'You have no past stays.', cancelled:'You have no cancelled stays.'}[show], '/', 'Find a hotel'),
    pager('/stays', query, page, pages)]);
}

function stayPage(id) {
  const r = stayOf(id), here = '/stays/' + idPart(id);
  if (!r) return frame('/stays', 'Stay not found', empty('There is no stay at this address.', '/stays', 'My stays'));
  const charges = state.me.charges.filter(c => r.charge_ids.includes(c.id)), cert = r.payment.certificate_id ? state.me.certificates.find(c => c.id === r.payment.certificate_id) : null;
  return frame('/stays', r.hotel.name, [
    h('section', {class:'ref-bar'},
      h('div', {}, h('span', {}, 'Confirmation'), h('strong', {}, r.confirmation)), h('div', {}, h('span', {}, 'Status'), statusPill(r)),
      h('div', {}, h('span', {}, 'Check-in'), h('strong', {}, dayFull(r.check_in))), h('div', {}, h('span', {}, 'Check-out'), h('strong', {}, dayFull(r.check_out)))),
    h('div', {class:'two'},
      h('div', {class:'main-col'},
        h('section', {class:'panel'}, h('h2', {}, 'Your stay'), h('dl', {class:'facts'},
          h('dt', {}, 'Hotel'), h('dd', {}, r.hotel.name + ', ' + r.hotel.city), h('dt', {}, 'Length of stay'), h('dd', {}, nights(r.nights)),
          h('dt', {}, 'Category when booked'), h('dd', {}, 'Category ' + r.category_locked),
          h('dt', {}, 'Paid with'), h('dd', {}, METHOD[r.payment.method]),
          r.points ? [h('dt', {}, 'Points'), h('dd', {}, points(r.points))] : null,
          cert ? [h('dt', {}, 'Certificate'), h('dd', {}, certName(cert))] : null,
          r.cash_cents ? [h('dt', {}, 'Charged to ' + cardName(r.payment.payment_label)), h('dd', {}, money(r.cash_cents))] : null)),
        charges.length ? h('section', {class:'panel'}, h('h2', {}, 'Card activity'), h('ul', {class:'timeline'}, charges.map(c => h('li', {}, h('strong', {}, (c.amount_cents < 0 ? 'Refund to ' : 'Charge to ') + cardName(c.label)), h('span', {}, money(Math.abs(c.amount_cents)) + ' · ' + dayPlain(c.at)))))) : null),
      h('aside', {class:'panel side'}, h('h2', {}, 'History'), h('ul', {class:'timeline'}, r.history.map(x => h('li', {}, h('strong', {}, HISTORY[x.action] || 'Updated'), h('span', {}, stampText(x.at))))),
        ahead(r) && can('harbor.cancel') ? h('a', {class:'button danger', href:here + '/cancel'}, 'Cancel reservation') : null,
        ahead(r) ? h('p', {class:'fine'}, 'Free cancellation until the day before check-in at the hotel.') : null,
        h('a', {class:'button', href:'/hotels/' + idPart(r.hotel_id)}, 'Book this hotel again')))], {back:['/stays' + (phase(r) === 'upcoming' ? '' : '?show=' + phase(r)), 'My stays']});
}

function cancelPage(id) {
  const r = stayOf(id), here = '/stays/' + idPart(id);
  if (!r) return frame('/stays', 'Stay not found', empty('There is no stay at this address.', '/stays', 'My stays'));
  const back = [here, r.hotel.name];
  if (!ahead(r)) return frame('/stays', 'Cancel reservation', empty(r.status === 'cancelled' ? 'This reservation is already cancelled.' : 'Cancellation closed on the check-in date at the hotel.', here, 'Back to the stay'), {back});
  if (!can('harbor.cancel')) return frame('/stays', 'Cancel reservation', empty('Cancelling is not open in this view.', here, 'Back to the stay'), {back});
  const cert = r.payment.certificate_id ? state.me.certificates.find(c => c.id === r.payment.certificate_id) : null;
  const confirm = async event => {
    event.target.disabled = true;
    try {
      await write('harbor.cancel', {reservation_id:r.id}, reread);
      await applied('Reservation ' + r.confirmation + ' is cancelled.', here, '/stays');
    } catch (e) { await reread().catch(() => {}); state.toast = {kind:'bad', text:e.message}; go(here, true); }
  };
  return frame('/stays', 'Cancel reservation', h('section', {class:'panel narrow'},
    h('h2', {}, r.hotel.name + ' · ' + r.confirmation), h('p', {class:'muted'}, stayDates(r.check_in, r.check_out) + ' · ' + nights(r.nights)),
    h('dl', {class:'facts refund'},
      r.points ? [h('dt', {}, 'Points returned'), h('dd', {}, points(r.points))] : null,
      r.cash_cents ? [h('dt', {}, 'Refunded to ' + cardName(r.payment.payment_label)), h('dd', {}, money(r.cash_cents))] : null,
      cert ? [h('dt', {}, 'Free night certificate'), h('dd', {}, r.hotel.today <= cert.expires_on ? 'Returned to your account' : 'Not returned: its last check-in date has passed')] : null),
    r.points ? h('p', {class:'fine'}, 'Returned points do not count as new activity, so they do not move the date your points expire.') : null,
    h('div', {class:'actions'}, h('button', {type:'button', class:'button danger', onclick:confirm}, 'Cancel this reservation'), h('a', {class:'button', href:here}, 'Keep this reservation'))), {back});
}

// ---------- account ----------
function accountPage(tab, query) {
  const me = state.me, base = '/account' + (tab === 'activity' ? '' : '/' + tab);
  const tabs = h('nav', {class:'tabs', 'aria-label':'Account'}, [['activity', 'Points activity', '/account'], ['awards', 'Awards', '/account/awards'], ['charges', 'Card charges', '/account/charges']].map(([k, t, href]) => h('a', {href, 'aria-current':k === tab ? 'page' : null}, t)));
  const hero = h('section', {class:'hero'}, h('div', {}, h('span', {}, 'Points'), h('strong', {}, points(me.balance))), h('div', {}, h('span', {}, 'Member number'), h('strong', {}, me.member_number)),
    h('div', {}, h('span', {}, lapsed(me) ? 'Points expired' : 'Points expire'), h('strong', {}, lapsed(me) ? dayPlain(me.forfeited_at) : me.balance ? dayPlain(me.expires_at) : '—')));
  const stayLink = x => x.ref && x.ref.reservation_id && stayOf(x.ref.reservation_id) ? h('a', {href:'/stays/' + idPart(x.ref.reservation_id)}, stayOf(x.ref.reservation_id).hotel.name) : '';
  let body;
  if (tab === 'awards') {
    const order = {active:0, used:1, expired:2}, list = [...me.certificates].sort((a, b) => order[a.status] - order[b.status] || b.expires_on.localeCompare(a.expires_on));
    const pill = c => h('span', {class:'pill ' + {active:'ok', used:'done', expired:'off'}[c.status]}, {active:'Available', used:'Used', expired:'Expired'}[c.status]);
    body = list.length ? h('div', {class:'awards'}, list.map(c => h('article', {class:'award ' + c.status}, h('div', {}, h('h3', {}, certName(c)), h('p', {class:'muted'}, 'One night at a hotel up to Category ' + c.category_cap + ' · ' + (c.status === 'expired' ? 'Last check-in date was ' : 'Check in on or before ') + dayPlain(c.expires_on)),
      c.reservation_id && stayOf(c.reservation_id) ? h('p', {}, 'Used at ', h('a', {href:'/stays/' + idPart(c.reservation_id)}, stayOf(c.reservation_id).hotel.name)) : null,
      h('ul', {class:'timeline small'}, c.history.map(x => h('li', {}, h('strong', {}, HISTORY[x.action] || 'Updated'), h('span', {}, dayPlain(x.at)))))), pill(c)))) : empty('You have no free night certificates.');
  } else {
    const charges = tab === 'charges', kind = query.get('type') || '', all = newest(charges ? me.charges : me.ledger, x => x.at);
    const rows = all.filter(x => !kind || (charges ? (kind === 'refund') === (x.amount_cents < 0) : x.kind === kind));
    const [page, pages] = pageOf(query, rows, 10);
    body = [h('div', {class:'tools'},
      field('Show', h('select', {onchange:e => go(withQuery(base, query, {type:e.target.value, page:null}), true)}, (charges ? [['', 'All card activity'], ['charge', 'Charges'], ['refund', 'Refunds']] : [['', 'All activity'], ['transfer_in', 'Transfers in'], ['redeem', 'Award stays'], ['refund', 'Points returned'], ['expire', 'Points expired']]).map(([k, t]) => h('option', {value:k, selected:k === kind}, t))), 'inline'),
      h('span', {class:'count'}, rows.length + (rows.length === 1 ? ' entry' : ' entries'))),
    rows.length ? h('div', {class:'table-wrap'}, h('table', {class:'table'},
      h('thead', {}, h('tr', {}, ['Date', charges ? 'Description' : 'Activity', 'Stay', charges ? 'Card' : 'Points', charges ? 'Amount' : 'Balance'].map(t => h('th', {scope:'col'}, t)))),
      h('tbody', {}, rows.slice((page - 1) * 10, page * 10).map(x => h('tr', {},
        h('td', {'data-label':'Date'}, dayPlain(x.at)), h('td', {'data-label':charges ? 'Description' : 'Activity'}, charges ? (x.amount_cents < 0 ? 'Refund' : 'Stay charge') : LEDGER[x.kind] || 'Points'), h('td', {'data-label':'Stay'}, stayLink(x)),
        charges ? h('td', {'data-label':'Card'}, cardName(x.label)) : h('td', {'data-label':'Points', class:x.points < 0 ? 'minus' : 'plus'}, (x.points < 0 ? '−' : '+') + points(Math.abs(x.points))),
        charges ? h('td', {'data-label':'Amount', class:x.amount_cents < 0 ? 'plus' : null}, money(x.amount_cents)) : h('td', {'data-label':'Balance'}, points(x.balance_after))))))) : empty('Nothing matches this filter.', base, 'Show everything'),
    pager(base, query, page, pages),
    charges ? null : h('p', {class:'fine'}, lapsed(me) ? 'Your points expired after ' + me.inactivity_months + ' months without activity.' : 'Points expire after ' + me.inactivity_months + ' months without activity. An award stay paid with points or a transfer in counts as activity; returned points, cash stays and certificate stays do not. Last activity: ' + dayPlain(me.last_activity_at) + '.')];
  }
  return frame('/account', 'My account', [hero, tabs, body]);
}

async function messagesPage(id) {
  const list = (await call('harbor.notices.list')).items;
  const link = n => n.ref && n.ref.object_type === 'reservation' && stayOf(n.ref.object_id) ? h('a', {class:'button', href:'/stays/' + idPart(n.ref.object_id)}, 'View this stay') :
    n.ref && n.ref.object_type === 'hotel' ? h('a', {class:'button', href:'/hotels/' + idPart(n.ref.object_id)}, 'See this hotel') : null;
  if (id) {
    const n = list.find(x => x.id === id);
    if (!n) return frame('/messages', 'Message not found', empty('There is no message at this address.', '/messages', 'Messages'));
    return frame('/messages', n.title, h('article', {class:'panel message'}, h('p', {class:'muted'}, (NOTICE[n.kind] || ['Message'])[0] + ' · ' + stampText(n.created_at)), n.body.split('\n').map(line => h('p', {}, line)), link(n)), {back:['/messages', 'Messages']});
  }
  return frame('/messages', 'Messages', list.length ? h('ul', {class:'messages'}, list.map(n => h('li', {}, h('a', {href:'/messages/' + idPart(n.id)},
    h('span', {class:'pill ' + (NOTICE[n.kind] || ['', 'done'])[1]}, (NOTICE[n.kind] || ['Message'])[0]), h('strong', {}, n.title), h('span', {class:'muted'}, dayPlain(n.created_at)))))) : empty('You have no messages.'));
}

// ---------- render ----------
let turn = 0;
// ---------- photo credits ----------
async function creditsPage() {
  const list = await (await fetch('/img/hotels/credits.json')).json();
  const out = (href, text) => href ? h('a', {href, target:'_blank', rel:'noopener'}, text) : text;
  return frame(null, 'Photo credits', [
    h('p', {class:'lead'}, 'The photographs on these pages show the neighbourhoods of the hotels. They come from Wikimedia Commons and are used under the licences named here. Each was cropped to 3:2 and resized.'),
    h('div', {class:'table-wrap'}, h('table', {class:'table credits'},
      h('thead', {}, h('tr', {}, ['Hotel', 'Photograph', 'By', 'Licence'].map(t => h('th', {}, t)))),
      h('tbody', {}, list.map(c => h('tr', {},
        h('td', {'data-label':'Hotel'}, h('span', {class:'credit-hotel'}, h('img', {src:'/' + c.file, alt:'', width:'96', height:'64'}), c.hotel)),
        h('td', {'data-label':'Photograph'}, out(c.source, c.title)), h('td', {'data-label':'By'}, c.author), h('td', {'data-label':'Licence'}, out(c.license_url, c.license)))))))]);
}

async function render() {
  if (!state.ready) return;
  state.drawn = state.stamp;
  const mine = ++turn, path = location.pathname.replace(/\/+$/, '') || '/', query = new URLSearchParams(location.search);
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  let page;
  try {
    if (!seg.length) page = await homePage(query);
    else if (seg[0] === 'hotels' && seg.length === 1) page = await hotelsPage(query);
    else if (seg[0] === 'hotels' && seg.length === 2) page = await hotelPage(seg[1], query);
    else if (seg[0] === 'book' && seg.length === 1) page = await bookPage(query);
    else if (seg[0] === 'stays' && seg.length === 1) page = staysPage(query);
    else if (seg[0] === 'stays' && seg.length === 2) page = stayPage(seg[1]);
    else if (seg[0] === 'stays' && seg.length === 3 && seg[2] === 'cancel') page = cancelPage(seg[1]);
    else if (seg[0] === 'account' && seg.length === 1) page = accountPage('activity', query);
    else if (seg[0] === 'account' && seg.length === 2 && ['awards', 'charges'].includes(seg[1])) page = accountPage(seg[1], query);
    else if (seg[0] === 'messages' && seg.length <= 2) page = await messagesPage(seg[1]);
    else if (seg[0] === 'credits' && seg.length === 1) page = await creditsPage();
    else page = frame(null, 'Page not found', empty('There is no page at this address.', '/', 'Find a hotel'));
  } catch (e) { page = frame(null, 'Something went wrong', errorNode(e.message)); }
  if (mine !== turn) return; // a newer navigation already drew its page
  const keep = window.scrollY;
  document.title = page.querySelector('h1').textContent + ' · Harbor Hotels';
  root.replaceChildren(page);
  root.dataset.drawn = location.pathname + location.search; // the address this drawing shows
  window.scrollTo(0, keep);
}

// The account changes on its own (points arrive from Waypoint, a hotel changes category, points
// expire). The page reads it again when it comes back into view and every few seconds, and
// redraws only when something changed and nothing is being typed.
async function poll() {
  if (document.hidden || !state.ready) return;
  try { await reread(); } catch { return; }
  const el = document.activeElement, busy = el && ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) && el.type !== 'checkbox';
  if (state.stamp !== state.drawn && !busy) render();
}
document.addEventListener('visibilitychange', poll);
window.addEventListener('focus', poll);
setInterval(poll, 5000);

(async () => {
  try { await connect(); await reread(); await render(); }
  catch (e) {
    root.replaceChildren(h('p', {class:'boot'}, e.code === 'no_session' ? 'Open this page with the access link the Host printed when it started.' : 'Harbor Hotels could not be read: ' + e.message));
  }
})();
