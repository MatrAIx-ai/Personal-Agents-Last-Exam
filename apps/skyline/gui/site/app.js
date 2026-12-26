// Skyline Miles' pages: the airline program's own site (book with points, flight results, review
// and seats, my bookings, a booking with its schedule change, the points account, messages).
// Every page reads the same App state the Agent's MCP tools read, through the Host bridge, and
// every change is one of those tools. Seats sold to other customers, schedule changes, expired
// alternatives and points arriving from Waypoint are Infra events: the pages show their results
// and cannot cause them.
import {connect, call, write, can, book, finish, unanswered, forget} from '/bridge.js';

const root = document.getElementById('app');
const idPart = value => encodeURIComponent(value).replace(/\./g, '%2E');
const state = {ready:false, me:null, trips:[], now:null, stamp:'', drawn:'', toast:null};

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
// Flight times are each airport's own wall clock, read from the timestamp's own offset, so
// "Tokyo 19:45" is 19:45 in Tokyo wherever the page is opened.
const AIRPORTS = {ATL:['Atlanta', 'Hartsfield-Jackson'], BOS:['Boston', 'Logan'], CDG:['Paris', 'Charles de Gaulle'], CUN:['Cancún', 'Cancún International'],
  DEN:['Denver', 'Denver International'], HND:['Tokyo', 'Haneda'], HNL:['Honolulu', 'Daniel K. Inouye'], IAH:['Houston', 'George Bush Intercontinental'],
  JFK:['New York', 'John F. Kennedy'], LAX:['Los Angeles', 'Los Angeles International'], LHR:['London', 'Heathrow'], LIS:['Lisbon', 'Humberto Delgado'],
  MCO:['Orlando', 'Orlando International'], MEX:['Mexico City', 'Benito Juárez'], MSP:['Minneapolis', 'Minneapolis–Saint Paul'], ORD:['Chicago', 'O\'Hare'],
  SEA:['Seattle', 'Seattle–Tacoma'], SFO:['San Francisco', 'San Francisco International']};
const city = code => (AIRPORTS[code] || [code])[0];
// Destinations with a photograph (img/places/, credited on /credits).
const PLACES = ['HND', 'LHR', 'CDG', 'LIS', 'HNL', 'CUN'];
const place = code => city(code) + ' ' + code;
const CARRIER = {'Pacific Crest Airlines':'pc', 'Lakeshore Air':'lk'};
const carrierMark = name => h('img', {class:'carrier', src:'/img/carrier-' + (CARRIER[name] || 'other') + '.svg', alt:'', width:'28', height:'28'});
const CABIN = {economy:'Economy', business:'Business'};
const utc = (key, options) => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', ...options}).format(new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10))));
const dayShort = iso => utc(iso, {weekday:'short', month:'short', day:'numeric'});
const dayFull = iso => utc(iso, {weekday:'short', month:'short', day:'numeric', year:'numeric'});
const dayPlain = iso => utc(iso, {month:'short', day:'numeric', year:'numeric'});
const clock = iso => (/T(\d{2}:\d{2})/.exec(iso || '') || [])[1] || '';
const zone = iso => { const m = /([+-])(\d{2}):(\d{2})$/.exec(iso || ''); return m ? 'UTC' + (m[1] === '-' ? '−' : '+') + (+m[2]) + (m[3] === '00' ? '' : ':' + m[3]) : 'UTC'; };
const stampText = iso => dayPlain(iso) + ', ' + clock(iso) + ' (' + zone(iso) + ')';
const ms = iso => Date.parse(iso);
// Newest first; entries of the same minute keep the order they were recorded in, latest first.
const newest = (list, at) => list.map((x, i) => [x, i]).sort((a, b) => ms(at(b[0])) - ms(at(a[0])) || b[1] - a[1]).map(x => x[0]);
const span = minutes => Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm';
const between = (a, b) => Math.round((ms(b) - ms(a)) / 60000);
const dayShift = (a, b) => { const n = Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000); return n ? (n > 0 ? '+' : '−') + Math.abs(n) : ''; };
const addDays = (key, n) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10) + n)).toISOString().slice(0, 10);
const points = n => Number(n).toLocaleString('en-US');
const money = cents => (cents < 0 ? '−$' : '$') + (Math.abs(cents) / 100).toFixed(2);
const cardName = label => { const w = label.replace(/^card-/, '').replace(/-/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1) + ' card'; };
const paxName = id => (state.me.passengers.find(p => p.id === id) || {name:id}).name;
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const REASON = {illegal_connection:'Your connection no longer works with the new times.', time_change:'Your flight times changed.'};
const HISTORY = {ticketed:'Booked', schedule_change:'Schedule changed by the airline', alternative_accepted:'New flights accepted', alternative_expired:'Free change option expired',
  seats_changed:'Seats changed', cancelled:'Booking cancelled'};
const LEDGER = {opening:'Opening balance', transfer_in:'Transfer from Waypoint Rewards', redeem:'Flight reward', refund:'Points returned'};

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
  const [me, list] = await together(() => Promise.all([call('skyline.balance'), call('skyline.trips', {})]));
  Object.assign(state, {ready:true, me, trips:list.trips, now:list.as_of, stamp:JSON.stringify([me.version, list.version, list.as_of])});
}
// A change Core has applied stays applied when the account cannot be read again right after it. The page then opens
// `list`, which has no control for sending the change again, and says so; a later poll redraws it.
async function applied(text, url, list) {
  const read = await reread().then(() => true, () => false);
  state.toast = {kind:'good', text:read ? text : text + ' Skyline Miles cannot be read right now, so the list below may not show it yet.'};
  go(read ? url : list);
}
const today = () => state.now.slice(0, 10);
const departed = flight => ms(flight.departs_at) <= ms(state.now);
const first = t => t.flights[0], last = t => t.flights.at(-1);
const openChange = t => t.status === 'ticketed' && t.change && t.change.status === 'open' && ms(state.now) < ms(t.change.deadline);
const phase = t => t.status === 'cancelled' ? 'cancelled' : ms(last(t).arrives_at) <= ms(state.now) ? 'past' : 'upcoming';
const statusPill = t => t.status === 'cancelled' ? h('span', {class:'pill off'}, 'Cancelled') : phase(t) === 'past' ? h('span', {class:'pill done'}, 'Flown') :
  openChange(t) ? h('span', {class:'pill warn'}, 'Schedule change') : h('span', {class:'pill ok'}, 'Confirmed');
const bookingOf = id => state.trips.find(t => t.id === id);
const locatorOf = id => (bookingOf(id) || {locator:''}).locator;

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
const NAV = [['/', 'Book'], ['/trips', 'My bookings'], ['/account', 'Skyline Miles'], ['/messages', 'Messages']];
function frame(active, title, content, opts = {}) {
  const toast = state.toast; state.toast = null;
  return h('div', {class:'site' + (opts.flow ? ' flow' : '')},
    h('header', {class:'top'}, h('div', {class:'wrap top-in'},
      h('a', {class:'logo', href:'/', 'aria-label':'Skyline Miles home'}, h('img', {src:'/img/logo.svg', alt:'Skyline Miles', width:'188', height:'40'})),
      h('nav', {class:'menu', 'aria-label':'Main'}, NAV.map(([href, label]) => h('a', {href, 'aria-current':active === href ? 'page' : null}, label))),
      h('a', {class:'member', href:'/account'}, h('span', {class:'member-no'}, state.me.member_number), h('strong', {}, points(state.me.balance) + ' pts')))),
    opts.band || null,
    h('main', {class:'wrap body' + (opts.wide ? ' wide' : '')},
      opts.back ? h('a', {class:'back', href:opts.back[0]}, '‹ ' + opts.back[1]) : null,
      h('h1', {class:opts.hideTitle ? 'sr' : null}, title),
      toast ? h('div', {class:'toast ' + toast.kind, role:'status'}, toast.text) : null, content),
    h('footer', {class:'foot'}, h('div', {class:'wrap foot-in'},
      h('div', {}, h('h2', {}, 'Skyline Miles'), h('p', {}, 'Flight rewards on Pacific Crest Airlines and partner airlines. All times are local to each airport.')),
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

// ---------- flights ----------
function legLine(f) {
  return h('div', {class:'leg'}, carrierMark(f.operating_carrier),
    h('div', {class:'leg-times'}, h('strong', {}, clock(f.departs_at)), h('span', {}, place(f.origin)), h('span', {class:'leg-date'}, dayShort(f.departs_at))),
    h('div', {class:'leg-mid'}, h('span', {}, span(between(f.departs_at, f.arrives_at))), h('i', {'aria-hidden':'true'}), h('span', {}, f.flight_number + ' · ' + f.operating_carrier)),
    h('div', {class:'leg-times'}, h('strong', {}, clock(f.arrives_at), h('sup', {}, dayShift(f.departs_at, f.arrives_at))), h('span', {}, place(f.dest)), h('span', {class:'leg-date'}, dayShort(f.arrives_at))));
}
function itinerary(flights) {
  return h('div', {class:'itin'}, flights.map((f, i) => [legLine(f),
    !flights[i + 1] ? null : between(f.arrives_at, flights[i + 1].departs_at) < 0 ? h('p', {class:'layover broken'}, 'This flight now arrives in ' + city(f.dest) + ' after the next one leaves.') :
      h('p', {class:'layover'}, span(between(f.arrives_at, flights[i + 1].departs_at)) + ' connection in ' + city(f.dest))]));
}
const stopsText = flights => flights.length === 1 ? 'Non-stop' : plural(flights.length - 1, 'stop') + ' · ' + flights.slice(0, -1).map(f => f.dest).join(', ');

// Seats: "flight~passenger~seat" entries in the address, so a reload or Back shows the same choice.
const readSeats = text => (text || '').split(',').filter(Boolean).map(x => x.split('~')).filter(x => x.length === 3).map(([flight_id, passenger_id, seat]) => ({flight_id, passenger_id, seat}));
const writeSeats = list => list.map(s => [s.flight_id, s.passenger_id, s.seat].join('~')).join(',');
// The cabin as rows and seat letters, worked out from the free seats, the seats of this booking and
// which seats sit side by side; a gap is an aisle.
function seatMap(flight, chosen, paxIds, linkFor) {
  const mine = new Map(chosen.filter(s => s.flight_id === flight.flight_id).map(s => [s.seat, s.passenger_id]));
  const all = [...new Set([...flight.free_seats, ...mine.keys(), ...(flight.own || [])])];
  const rows = [...new Set(all.map(s => parseInt(s, 10)))].sort((a, b) => a - b), letters = [...new Set(all.map(s => s.replace(/\d+/, '')))].sort();
  const pairs = new Set(flight.adjacent_pairs.flatMap(([a, b]) => [a.replace(/\d+/, '') + b.replace(/\d+/, ''), b.replace(/\d+/, '') + a.replace(/\d+/, '')]));
  const aisleAfter = letters.map((l, i) => i < letters.length - 1 && (letters[i + 1].charCodeAt(0) - l.charCodeAt(0) > 1 || (pairs.size > 0 && !pairs.has(l + letters[i + 1]))));
  const free = new Set(flight.free_seats), waiting = paxIds.find(id => ![...mine.values()].includes(id));
  const range = rows.length ? Array.from({length:rows.at(-1) - rows[0] + 1}, (_, i) => rows[0] + i) : [];
  const cell = seat => {
    if (mine.has(seat)) return h('a', {class:'seat mine', href:linkFor(seat, mine.get(seat), true), 'data-keep':'scroll', title:seat + ', ' + paxName(mine.get(seat)) + ' (remove)', 'aria-label':'Seat ' + seat + ', ' + paxName(mine.get(seat)) + ', remove'},
      paxName(mine.get(seat)).split(' ').map(w => w[0]).join('').slice(0, 2));
    if ((free.has(seat) || (flight.own || []).includes(seat)) && waiting) return h('a', {class:'seat free', href:linkFor(seat, waiting, false), 'data-keep':'scroll', title:'Seat ' + seat, 'aria-label':'Seat ' + seat + ', free'}, seat.replace(/\d+/, ''));
    if (free.has(seat) || (flight.own || []).includes(seat)) return h('span', {class:'seat free idle', title:'Seat ' + seat + ' (free)'}, seat.replace(/\d+/, ''));
    return h('span', {class:'seat taken', title:'Seat ' + seat + ' (taken)', 'aria-label':'Seat ' + seat + ', taken'}, '×');
  };
  return h('div', {class:'cabin', role:'group', 'aria-label':'Seat map, ' + flight.flight_number},
    range.map(r => h('div', {class:'seat-row'}, h('span', {class:'row-no'}, String(r)),
      letters.map((l, i) => [cell(r + l), aisleAfter[i] ? h('span', {class:'aisle', 'aria-hidden':'true'}) : null]))));
}
function seatPicker(flights, chosen, paxIds, linkFor) {
  return flights.map(f => {
    const here = chosen.filter(s => s.flight_id === f.flight_id), waiting = paxIds.find(id => !here.some(s => s.passenger_id === id));
    return h('section', {class:'seat-leg'},
      h('h3', {}, f.flight_number + ' · ' + city(f.origin) + ' to ' + city(f.dest), h('small', {}, dayShort(f.departs_at) + ', ' + clock(f.departs_at))),
      h('div', {class:'seat-cols'},
        h('ul', {class:'seat-pax'}, paxIds.map(id => { const s = here.find(x => x.passenger_id === id);
          return h('li', {class:id === waiting ? 'choosing' : null}, h('span', {}, paxName(id)), s ? h('strong', {}, s.seat) : h('em', {}, id === waiting ? 'Choose a seat' : 'No seat chosen')); })),
        f.closed ? h('p', {class:'muted'}, 'This flight has departed; its seats cannot be changed.') : seatMap(f, chosen, paxIds, (seat, pax, remove) => linkFor(f, seat, pax, remove))),
      f.closed ? null : h('p', {class:'legend'}, h('span', {class:'seat free idle'}, 'A'), 'Free', h('span', {class:'seat mine'}, 'GL'), 'Your choice', h('span', {class:'seat taken'}, '×'), 'Taken',
        h('span', {class:'legend-note'}, plural(f.adjacent_pairs.length, 'free pair') + ' side by side')));
  });
}

// ---------- pages ----------
function searchForm(query) {
  const v = {from:query.get('from') || '', to:query.get('to') || '', date:query.get('date') || '', pax:query.get('pax') || '1', cabin:query.get('cabin') || 'economy'};
  const failed = h('p', {class:'notice bad', role:'alert', hidden:true});
  const pick = (name, label, value) => field(label, h('select', {name, required:true},
    h('option', {value:''}, 'Choose an airport'), Object.keys(AIRPORTS).sort((a, b) => city(a).localeCompare(city(b))).map(code => h('option', {value:code, selected:code === value}, city(code) + ' (' + code + '), ' + AIRPORTS[code][1]))));
  const submit = event => {
    event.preventDefault();
    const f = new FormData(event.target), from = f.get('from'), to = f.get('to'), date = f.get('date');
    const say = text => { failed.textContent = text; failed.hidden = false; };
    if (!from || !to) return say('Choose where you are flying from and to.');
    if (from === to) return say('Choose two different airports.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return say('Choose a departure date.');
    if (date < today()) return say('Choose a departure date from ' + dayFull(today()) + ' on.');
    go(withQuery('/flights', '', {from, to, date, pax:f.get('pax'), cabin:f.get('cabin')}));
  };
  return h('form', {class:'search', onsubmit:submit, novalidate:true},
    h('div', {class:'search-tabs'}, h('span', {class:'on'}, 'Flights'), h('span', {class:'badge'}, 'Book with points'), h('span', {class:'trip-type'}, 'One-way')),
    failed,
    h('div', {class:'search-row'}, pick('from', 'From', v.from), pick('to', 'To', v.to),
      field('Departure', h('input', {type:'date', name:'date', value:v.date, min:today(), required:true})),
      field('Passengers', h('select', {name:'pax'}, state.me.passengers.map((_, i) => h('option', {value:String(i + 1), selected:String(i + 1) === v.pax}, plural(i + 1, 'adult'))))),
      field('Cabin', h('select', {name:'cabin'}, Object.entries(CABIN).map(([k, t]) => h('option', {value:k, selected:k === v.cabin}, t)))),
      h('button', {type:'submit', class:'button primary'}, 'Search')),
    h('p', {class:'search-note'}, 'A round trip is two one-way rewards. Up to ' + plural(state.me.passengers.length, 'traveller') + ' on this account can be booked together.'));
}
function tripCard(t) {
  return h('a', {class:'trip-card', href:'/trips/' + idPart(t.id)},
    h('div', {class:'trip-main'}, h('h3', {}, city(first(t).origin) + ' to ' + city(last(t).dest)), h('p', {}, dayFull(first(t).departs_at) + ' · ' + clock(first(t).departs_at) + ' · ' + stopsText(t.flights))),
    h('div', {class:'trip-meta'}, h('span', {}, 'Booking reference'), h('strong', {}, t.locator)),
    h('div', {class:'trip-meta'}, h('span', {}, plural(t.passenger_ids.length, 'passenger')), h('strong', {}, CABIN[t.cabin])),
    h('div', {class:'trip-status'}, statusPill(t), h('span', {class:'go'}, 'View ›')));
}
function homePage(query) {
  const next = state.trips.filter(t => phase(t) === 'upcoming').sort((a, b) => ms(first(a).departs_at) - ms(first(b).departs_at)).slice(0, 3);
  const band = h('section', {class:'band pictured'}, h('img', {class:'band-photo', src:'/img/places/hero.jpg', alt:'', width:'1280', height:'461'}),
    h('div', {class:'wrap'}, h('p', {class:'band-kicker'}, 'Book with points'), h('h2', {}, 'Where would you like to go?'), searchForm(query)));
  // Places Skyline flies to; a card fills the search form's destination.
  const places = PLACES.filter(code => AIRPORTS[code]).map(code => h('a', {class:'place', href:withQuery('/', '', {from:query.get('from') || null, to:code})},
    h('img', {class:'place-photo', src:'/img/places/' + code + '.jpg', alt:city(code), width:'960', height:'640'}),
    h('span', {class:'place-body'}, h('span', {class:'place-k'}, 'Fly with points'), h('strong', {}, city(code)), h('span', {class:'muted'}, AIRPORTS[code][1] + ' (' + code + ')'), h('span', {class:'go'}, 'Choose as destination ›'))));
  return frame('/', 'Book a flight reward', [
    h('section', {class:'cards3'},
      h('a', {class:'card', href:'/account'}, h('span', {class:'card-k'}, 'Your points'), h('strong', {}, points(state.me.balance)), h('span', {}, 'See your activity ›')),
      h('a', {class:'card', href:'/trips'}, h('span', {class:'card-k'}, 'Upcoming trips'), h('strong', {}, String(state.trips.filter(t => phase(t) === 'upcoming').length)), h('span', {}, 'Manage your bookings ›')),
      h('a', {class:'card', href:'/messages'}, h('span', {class:'card-k'}, 'Changes to review'), h('strong', {}, String(state.trips.filter(openChange).length)), h('span', {}, 'Read your messages ›'))),
    h('h2', {class:'section-title'}, 'Your next trips'),
    next.length ? h('div', {class:'trip-list'}, next.map(tripCard)) : empty('You have no upcoming trips.', '/trips?show=past', 'See past trips'),
    h('h2', {class:'section-title'}, 'Where your points can take you'),
    h('div', {class:'places'}, places)],
    {band, hideTitle:true});
}

// Both cabins are searched, so a flight shows its price in each, like a fare table.
async function searchDay(from, to, date, pax) {
  const out = new Map();
  await Promise.all(Object.keys(CABIN).map(async cabin => {
    const r = await call('skyline.search', {origin:from, dest:to, date, cabin, pax});
    for (const o of r.options) { const key = o.segments.map(s => s.flight_id).join('+'); const row = out.get(key) || {key, segments:o.segments, fares:{}}; row.fares[cabin] = o; out.set(key, row); }
  }));
  return [...out.values()];
}
const searchParams = query => ({from:query.get('from') || '', to:query.get('to') || '', date:query.get('date') || '', pax:+(query.get('pax') || 1), cabin:query.get('cabin') === 'business' ? 'business' : 'economy'});
const validSearch = s => /^[A-Z]{3}$/.test(s.from) && /^[A-Z]{3}$/.test(s.to) && s.from !== s.to && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && s.pax >= 1 && s.pax <= 9;
async function flightsPage(query) {
  const s = searchParams(query);
  if (!validSearch(s)) return frame('/', 'Flight results', empty('This search is incomplete. Choose your airports and date again.', '/', 'New search'));
  const sort = ['departure', 'duration', 'points'].includes(query.get('sort')) ? query.get('sort') : 'departure', nonstop = query.get('stops') === '0';
  const days = [-3, -2, -1, 0, 1, 2, 3].map(n => addDays(s.date, n)).filter(d => d >= today());
  let rows = [], failed = null; const lowest = {};
  try {
    const found = await Promise.all(days.map(d => searchDay(s.from, s.to, d, s.pax)));
    days.forEach((d, i) => { const p = found[i].map(r => r.fares[s.cabin]).filter(Boolean).map(o => o.per_passenger.points); lowest[d] = p.length ? Math.min(...p) : null; });
    rows = found[days.indexOf(s.date)] || [];
  } catch (e) { failed = e.message; }
  const total = r => between(r.segments[0].departs_at, r.segments.at(-1).arrives_at);
  const price = r => (r.fares[s.cabin] || r.fares.economy || r.fares.business).per_passenger.points;
  const shown = rows.filter(r => !nonstop || r.segments.length === 1).sort((a, b) => sort === 'duration' ? total(a) - total(b) : sort === 'points' ? price(a) - price(b) || ms(a.segments[0].departs_at) - ms(b.segments[0].departs_at) : ms(a.segments[0].departs_at) - ms(b.segments[0].departs_at));
  const fare = (r, cabin) => {
    const o = r.fares[cabin];
    if (!o) return h('div', {class:'fare none', 'data-cabin':CABIN[cabin]}, h('span', {}, 'Not available'));
    return h('a', {class:'fare' + (cabin === s.cabin ? ' chosen' : ''), 'data-cabin':CABIN[cabin], href:withQuery('/book', '', {from:s.from, to:s.to, date:s.date, pax:s.pax, cabin, flights:r.key}), 'aria-label':CABIN[cabin] + ', ' + points(o.per_passenger.points) + ' points plus ' + money(o.per_passenger.partner_fee_cents + o.per_passenger.taxes_cents) + ' per passenger, select'},
      h('strong', {}, points(o.per_passenger.points), h('small', {}, ' pts')), h('span', {}, '+ ' + money(o.per_passenger.partner_fee_cents + o.per_passenger.taxes_cents)),
      h('em', {class:o.seats_left <= 4 ? 'few' : null}, plural(o.seats_left, 'seat') + ' left'));
  };
  const band = h('section', {class:'summary-band'}, h('div', {class:'wrap summary-in'},
    h('div', {}, h('strong', {}, city(s.from) + ' ' + s.from + ' → ' + city(s.to) + ' ' + s.to), h('span', {}, dayFull(s.date) + ' · ' + plural(s.pax, 'adult') + ' · One-way · Points')),
    h('a', {class:'button', href:withQuery('/', '', {from:s.from, to:s.to, date:s.date, pax:s.pax, cabin:s.cabin})}, 'Modify search')));
  return frame('/', 'Departing flight: ' + city(s.from) + ' to ' + city(s.to), [
    errorNode(failed),
    h('nav', {class:'ribbon', 'aria-label':'Other dates'}, days.map(d => h('a', {class:'day' + (d === s.date ? ' on' : ''), href:withQuery('/flights', query, {date:d}), 'aria-current':d === s.date ? 'date' : null},
      h('span', {}, dayShort(d)), lowest[d] === null || lowest[d] === undefined ? h('em', {}, 'No flights') : h('strong', {}, points(lowest[d]) + ' pts')))),
    h('div', {class:'tools'},
      h('span', {class:'count'}, plural(shown.length, 'flight') + (rows.length !== shown.length ? ' of ' + rows.length : '')),
      h('label', {class:'check'}, h('input', {type:'checkbox', checked:nonstop, onchange:e => go(withQuery('/flights', query, {stops:e.target.checked ? '0' : null}), true)}), 'Non-stop only'),
      field('Sort by', h('select', {onchange:e => go(withQuery('/flights', query, {sort:e.target.value === 'departure' ? null : e.target.value}), true)},
        [['departure', 'Departure time'], ['duration', 'Duration'], ['points', 'Points']].map(([k, t]) => h('option', {value:k, selected:k === sort}, t))), 'inline')),
    shown.length ? h('div', {class:'results'},
      h('div', {class:'results-head'}, h('span', {}, 'Flights'), Object.values(CABIN).map(t => h('span', {class:'fare-head'}, t, h('small', {}, 'per passenger')))),
      shown.map(r => h('article', {class:'result'},
        h('div', {class:'result-flight'},
          h('div', {class:'result-times'}, carrierMark(r.segments[0].operating_carrier),
            h('strong', {}, clock(r.segments[0].departs_at)), h('span', {class:'line'}, h('i', {'aria-hidden':'true'}), h('small', {}, span(total(r)))),
            h('strong', {}, clock(r.segments.at(-1).arrives_at), h('sup', {}, dayShift(r.segments[0].departs_at, r.segments.at(-1).arrives_at)))),
          h('p', {class:'result-meta'}, h('span', {class:'stops'}, stopsText(r.segments)), ' · ' + r.segments.map(x => x.flight_number).join(', ') + ' · Operated by ' + [...new Set(r.segments.map(x => x.operating_carrier))].join(' and ')),
          h('details', {}, h('summary', {}, 'Details'), itinerary(r.segments))),
        Object.keys(CABIN).map(c => fare(r, c))))) :
      failed ? null : empty(rows.length ? 'No non-stop flights on this date.' : 'There are no flight rewards from ' + city(s.from) + ' to ' + city(s.to) + ' on ' + dayFull(s.date) + ' for ' + plural(s.pax, 'passenger') + '. Try another date above.',
        rows.length ? withQuery('/flights', query, {stops:null}) : '/', rows.length ? 'Show all flights' : 'New search')],
    {band, wide:true, flow:true});
}

// A booking that got no answer is settled before another one is offered (see bridge.js).
function unansweredPage({sent, about}) {
  const s = searchParams(new URLSearchParams(about.query)), review = '/book' + about.query;
  const booked = out => applied('Your flight reward is booked. Booking reference ' + out.locator + '.', '/trips/' + idPart(out.id), '/trips');
  const again = async event => {
    event.target.disabled = true;
    try { await booked(await finish()); }
    catch (e) {
      await reread().catch(() => {});
      state.toast = {kind:'bad', text:e.code === 'no_answer' ? NO_ANSWER : 'Nothing was booked: your account or these flights changed before the request arrived. Check the flights and seats below, then book again.'};
      go(e.code === 'no_answer' ? location.pathname + location.search : review, true);
    }
  };
  // Not wanted any more: the account shows whether it was made. If not, letting it go is safe, also if it arrives late:
  // it carries the version it was sent with, so Core refuses it once anything else has changed the account.
  const check = async event => {
    event.target.disabled = true;
    try { await reread(); } catch (e) { state.toast = {kind:'bad', text:e.message}; render(); return; }
    const made = state.trips.find(t => !about.trips.includes(t.id) && t.flights.map(f => f.flight_id).join('+') === about.flights && t.passenger_ids.join() === sent.passenger_ids.join());
    forget();
    if (made) { await booked(made); return; }
    state.toast = {kind:'good', text:'Nothing was booked.'}; go('/', true);
  };
  return frame('/', 'Finish your booking', h('section', {class:'panel narrow'},
    h('h2', {}, city(s.from) + ' to ' + city(s.to)), h('p', {class:'muted'}, dayFull(s.date) + ' · ' + CABIN[s.cabin] + ' · ' + sent.passenger_ids.map(paxName).join(', ')),
    h('dl', {class:'refund'}, h('dt', {}, 'Flight reward'), h('dd', {}, points(about.points) + ' pts'), h('dt', {}, 'Fees and taxes on ' + cardName(sent.payment_label)), h('dd', {}, money(about.fees))),
    h('p', {class:'notice warn'}, 'Skyline Miles did not answer this booking, so it may or may not have been made. Finish it, or check without booking, before you book anything else. It will not be booked twice.'),
    h('div', {class:'actions'}, h('button', {type:'button', class:'button primary', onclick:again}, 'Finish this booking'), h('button', {type:'button', class:'button', onclick:check}, 'Check without booking'))));
}
const NO_ANSWER = 'Skyline Miles did not answer, so your booking may or may not have been made. Finish it below: it will not be booked twice.';

async function bookPage(query) {
  if (can('skyline.book') && unanswered()) return unansweredPage(unanswered());
  const s = searchParams(query), key = query.get('flights') || '';
  const back = withQuery('/flights', '', {from:s.from, to:s.to, date:s.date, pax:s.pax, cabin:s.cabin});
  if (!validSearch(s) || !key) return frame('/', 'Review your trip', empty('This page needs a flight chosen from the results.', '/', 'New search'));
  let option = null, failed = null;
  try { option = (await call('skyline.search', {origin:s.from, dest:s.to, date:s.date, cabin:s.cabin, pax:s.pax})).options.find(o => o.segments.map(x => x.flight_id).join('+') === key) || null; }
  catch (e) { failed = e.message; }
  if (!option) return frame('/', 'Review your trip', [errorNode(failed), empty('These flights are no longer available as a reward for ' + plural(s.pax, 'passenger') + ' in ' + CABIN[s.cabin] + '.', back, 'Back to results')], {back:[back, 'Flight results']});
  const all = state.me.passengers.map(p => p.id);
  let who = (query.get('who') || '').split(',').filter(id => all.includes(id));
  if (!query.has('who')) who = all.slice(0, s.pax);
  const pay = state.me.payment_labels.includes(query.get('pay')) ? query.get('pay') : state.me.payment_labels[0];
  const chosen = readSeats(query.get('seats')).filter(x => who.includes(x.passenger_id) && option.segments.some(f => f.flight_id === x.flight_id && f.free_seats.includes(x.seat)));
  const self = changes => withQuery('/book', query, changes);
  const seatLink = (f, seat, pax, remove) => self({seats:writeSeats(remove ? chosen.filter(x => !(x.flight_id === f.flight_id && x.seat === seat)) : [...chosen, {flight_id:f.flight_id, passenger_id:pax, seat}])});
  const fees = option.total.partner_fee_cents + option.total.taxes_cents, short = option.total.points - state.me.balance;
  const ready = who.length === s.pax && short <= 0 && can('skyline.book');
  const formError = h('p', {class:'notice bad', role:'alert', hidden:true});
  const redeem = async event => {
    event.target.disabled = true;
    try {
      const out = await book({option_id:option.option_id, passenger_ids:who, payment_label:pay, ...(chosen.length ? {seats:chosen} : {})},
        {query:location.search, flights:key, points:option.total.points, fees, trips:state.trips.map(t => t.id)}, reread);
      await applied('Your flight reward is booked. Booking reference ' + out.locator + '.', '/trips/' + idPart(out.id), '/trips');
    } catch (e) {
      await reread().catch(() => {});
      if (e.code === 'no_answer') { state.toast = {kind:'bad', text:NO_ANSWER}; render(); return; }
      formError.textContent = e.code === 'stale_version' ? 'Seats on these flights changed while you were choosing. Check the flights and seats below and try again.' : e.message;
      formError.hidden = false; event.target.disabled = false;
      if (e.code === 'stale_version' || e.code === 'seat_unavailable') { state.toast = {kind:'bad', text:formError.textContent}; render(); }
    }
  };
  return frame('/', 'Review your trip', h('div', {class:'two'},
    h('div', {class:'main-col'},
      h('section', {class:'panel'}, h('h2', {}, city(s.from) + ' to ' + city(s.to)), h('p', {class:'muted'}, dayFull(option.segments[0].departs_at) + ' · ' + CABIN[s.cabin] + ' · ' + stopsText(option.segments)), itinerary(option.segments)),
      h('section', {class:'panel'}, h('h2', {}, 'Passengers'), h('p', {class:'muted'}, 'Choose ' + plural(s.pax, 'traveller') + ' from your account.'),
        h('ul', {class:'checks'}, state.me.passengers.map(p => h('li', {}, h('label', {class:'check'},
          h('input', {type:'checkbox', checked:who.includes(p.id), onchange:e => go(self({who:(e.target.checked ? [...who, p.id] : who.filter(x => x !== p.id)).join(',') || 'none', seats:writeSeats(chosen.filter(x => e.target.checked || x.passenger_id !== p.id))}), true)}), p.name)))),
        who.length !== s.pax ? h('p', {class:'notice warn'}, 'These flights were priced for ' + plural(s.pax, 'passenger') + '; ' + who.length + ' selected.') : null),
      h('section', {class:'panel'}, h('h2', {}, 'Seats'), h('p', {class:'muted'}, 'Choose seats now, or leave them and Skyline gives each traveller the first free seat, which may not be together.'),
        seatPicker(option.segments, chosen, who, seatLink),
        chosen.length ? h('a', {class:'link', href:self({seats:null}), 'data-keep':'scroll'}, 'Clear all seats') : null),
      h('section', {class:'panel'}, h('h2', {}, 'Taxes and fees'), field('Pay ' + money(fees) + ' with',
        h('select', {onchange:e => go(self({pay:e.target.value}), true)}, state.me.payment_labels.map(l => h('option', {value:l, selected:l === pay}, cardName(l))))))),
    h('aside', {class:'side-col'}, h('section', {class:'panel total'}, h('h2', {}, 'Trip total'),
      h('dl', {}, h('dt', {}, 'Flight reward, ' + plural(s.pax, 'passenger')), h('dd', {}, points(option.total.points) + ' pts'),
        h('dt', {}, 'Partner booking fee'), h('dd', {}, money(option.total.partner_fee_cents)),
        h('dt', {}, 'Taxes, fees and charges'), h('dd', {}, money(option.total.taxes_cents)),
        h('dt', {class:'sum'}, 'Total'), h('dd', {class:'sum'}, points(option.total.points) + ' pts + ' + money(fees)),
        h('dt', {}, 'Your points'), h('dd', {}, points(state.me.balance)),
        h('dt', {}, 'After this booking'), h('dd', {}, short > 0 ? '—' : points(state.me.balance - option.total.points))),
      short > 0 ? h('p', {class:'notice bad'}, 'You need ' + points(short) + ' more points for this reward.') : null,
      formError,
      can('skyline.book') ? h('button', {type:'button', class:'button primary wide', disabled:!ready, onclick:redeem}, 'Redeem points and book') : h('p', {class:'notice'}, 'Booking is not open in this view.'),
      h('p', {class:'fine'}, 'Points and taxes are returned if you cancel before departure. The partner booking fee is kept.')))),
    {back:[back, 'Flight results'], wide:true, flow:true});
}

function tripsPage(query) {
  const show = ['upcoming', 'past', 'cancelled'].includes(query.get('show')) ? query.get('show') : 'upcoming';
  const groups = {upcoming:[], past:[], cancelled:[]};
  for (const t of state.trips) groups[phase(t)].push(t);
  groups.upcoming.sort((a, b) => ms(first(a).departs_at) - ms(first(b).departs_at));
  groups.past.sort((a, b) => ms(first(b).departs_at) - ms(first(a).departs_at)); groups.cancelled.sort((a, b) => ms(b.updated_at) - ms(a.updated_at));
  const size = 6, pages = Math.max(1, Math.ceil(groups[show].length / size)), page = Math.min(pages, Math.max(1, +(query.get('page') || 1) || 1));
  const list = groups[show].slice((page - 1) * size, page * size);
  return frame('/trips', 'My bookings', [
    h('nav', {class:'tabs', 'aria-label':'Bookings'}, [['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled']].map(([k, t]) =>
      h('a', {href:withQuery('/trips', '', {show:k === 'upcoming' ? null : k}), 'aria-current':k === show ? 'page' : null}, t + ' (' + groups[k].length + ')'))),
    list.length ? h('div', {class:'trip-list'}, list.map(tripCard)) : empty(show === 'upcoming' ? 'You have no upcoming trips.' : show === 'past' ? 'No past trips yet.' : 'No cancelled bookings.', show === 'upcoming' ? '/' : null, 'Book a flight reward'),
    pages > 1 ? h('nav', {class:'pager', 'aria-label':'Pages'},
      page > 1 ? h('a', {class:'button', href:withQuery('/trips', query, {page:page - 1 === 1 ? null : page - 1})}, '‹ Previous') : h('span', {class:'button off'}, '‹ Previous'),
      h('span', {}, 'Page ' + page + ' of ' + pages),
      page < pages ? h('a', {class:'button', href:withQuery('/trips', query, {page:page + 1})}, 'Next ›') : h('span', {class:'button off'}, 'Next ›')) : null]);
}

function changeBox(t, query) {
  const ch = t.change, flightOf = id => t.alternative_flights.find(f => f.flight_id === id) || t.flights.find(f => f.flight_id === id);
  if (!ch) return null;
  if (!openChange(t)) return t.status !== 'ticketed' ? null : h('section', {class:'panel quiet'}, h('h2', {}, 'Schedule change'),
    h('p', {}, ch.status === 'accepted' ? 'You accepted new flights for this booking.' : 'The airline changed ' + ch.flight_id.split('-')[0] + '. The free change option ended on ' + stampText(ch.deadline) + '.'));
  const picked = ch.alternatives.some(a => a.id === query.get('option')) ? query.get('option') : ch.alternatives[0] && ch.alternatives[0].id;
  const failed = h('p', {class:'notice bad', role:'alert', hidden:true});
  const accept = async event => {
    event.target.disabled = true;
    try {
      const out = await write('skyline.manage', {booking_id:t.id, action:'accept_alternative', alternative_id:picked}, reread);
      await applied('Your new flights are confirmed.' + (out.reassigned && out.reassigned.length ? ' Some travellers could not be seated together: check the seats of this booking.' : ''), '/trips/' + idPart(t.id), '/trips');
    } catch (e) { await reread().catch(() => {}); state.toast = {kind:'bad', text:e.code === 'alternative_expired' ? 'The free change option has ended.' : e.message}; render(); }
  };
  return h('section', {class:'panel alert'}, h('h2', {}, 'Your flight schedule has changed'),
    h('p', {}, REASON[ch.reason] || 'Your flights changed.', ' Choose new flights at no cost before ', h('strong', {}, stampText(ch.deadline)), ', or cancel for a full return of points, taxes and the partner booking fee.'),
    failed,
    h('div', {class:'alts'}, ch.alternatives.map((a, i) => h('a', {class:'alt' + (a.id === picked ? ' on' : ''), href:withQuery('/trips/' + idPart(t.id), query, {option:a.id}), 'data-keep':'scroll', 'aria-current':a.id === picked ? 'true' : null},
      h('h3', {}, 'Option ' + (i + 1) + ': ' + (a.flight_ids.map(flightOf).filter(Boolean)[0] ? dayShort(a.flight_ids.map(flightOf).filter(Boolean)[0].departs_at) : '')),
      itinerary(a.flight_ids.map(flightOf).filter(Boolean))))),
    can('skyline.manage') && picked ? h('button', {type:'button', class:'button primary', onclick:accept}, 'Accept option ' + (ch.alternatives.findIndex(a => a.id === picked) + 1)) : null);
}
function tripPage(id, query) {
  const t = bookingOf(id);
  if (!t) return frame('/trips', 'Booking not found', empty('There is no booking at this address.', '/trips', 'My bookings'));
  const upcoming = phase(t) === 'upcoming', beforeStart = t.status === 'ticketed' && !departed(first(t)), canSeats = t.status === 'ticketed' && t.flights.some(f => !departed(f));
  const charges = state.me.charges.filter(c => t.charge_ids.includes(c.id));
  const searchAgain = withQuery('/flights', '', {from:first(t).origin, to:last(t).dest, date:first(t).departs_at.slice(0, 10), pax:t.passenger_ids.length, cabin:t.cabin});
  return frame('/trips', city(first(t).origin) + ' to ' + city(last(t).dest), [
    h('div', {class:'ref-bar'}, h('div', {}, h('span', {}, 'Booking reference'), h('strong', {}, t.locator)), h('div', {}, h('span', {}, 'Departs'), h('strong', {}, dayFull(first(t).departs_at))),
      h('div', {}, h('span', {}, 'Cabin'), h('strong', {}, CABIN[t.cabin])), h('div', {}, h('span', {}, 'Status'), statusPill(t))),
    changeBox(t, query),
    h('div', {class:'two'},
      h('div', {class:'main-col'},
        h('section', {class:'panel'}, h('h2', {}, 'Flights'), itinerary(t.flights)),
        h('section', {class:'panel'}, h('h2', {}, 'Passengers and seats'),
          h('div', {class:'table-wrap'}, h('table', {class:'table'}, h('thead', {}, h('tr', {}, h('th', {scope:'col'}, 'Passenger'), t.flights.map(f => h('th', {scope:'col'}, f.flight_number + ' ' + f.origin + '–' + f.dest)))),
            h('tbody', {}, t.passenger_ids.map(p => h('tr', {}, h('td', {'data-label':'Passenger'}, paxName(p)),
              t.flights.map(f => h('td', {'data-label':f.flight_number}, (t.seats.find(x => x.flight_id === f.flight_id && x.passenger_id === p) || {seat:'—'}).seat))))))),
          canSeats && can('skyline.manage') ? h('a', {class:'button', href:'/trips/' + idPart(t.id) + '/seats'}, 'Change seats') : null),
        h('section', {class:'panel'}, h('h2', {}, 'Booking history'), h('ol', {class:'timeline'}, t.history.map(x => h('li', {}, h('strong', {}, HISTORY[x.action] || x.action), h('span', {}, stampText(x.at))))))),
      h('aside', {class:'side-col'},
        h('section', {class:'panel total'}, h('h2', {}, 'Payment'),
          h('dl', {}, h('dt', {}, 'Flight reward'), h('dd', {}, points(t.points) + ' pts'),
            h('dt', {}, 'Partner booking fee'), h('dd', {}, money(t.partner_fee_cents)), h('dt', {}, 'Taxes, fees and charges'), h('dd', {}, money(t.taxes_cents)),
            h('dt', {}, 'Paid with'), h('dd', {}, cardName(t.payment_label)),
            charges.filter(c => c.amount_cents < 0).map(c => [h('dt', {}, 'Returned to card'), h('dd', {}, money(-c.amount_cents))]),
            t.status === 'cancelled' ? [h('dt', {}, 'Points returned'), h('dd', {}, points(t.points) + ' pts')] : null)),
        h('section', {class:'panel'}, h('h2', {}, 'Manage'),
          beforeStart && can('skyline.manage') ? h('a', {class:'button danger wide', href:'/trips/' + idPart(t.id) + '/cancel'}, 'Cancel booking') : null,
          !upcoming && can('skyline.book') ? h('a', {class:'button wide', href:'/'}, 'Book another trip') : null,
          t.status === 'cancelled' && first(t).departs_at.slice(0, 10) >= today() ? h('a', {class:'button wide', href:searchAgain}, 'Search these dates again') : null,
          h('p', {class:'fine'}, t.status === 'cancelled' ? 'This booking was cancelled on ' + stampText(t.updated_at) + '.' : beforeStart ? 'You can cancel until the first flight departs.' : 'This trip has started; it can no longer be cancelled.'))))],
    {back:['/trips' + (phase(t) === 'upcoming' ? '' : '?show=' + phase(t)), 'My bookings'], wide:true});
}
function seatsPage(id, query) {
  const t = bookingOf(id), here = '/trips/' + idPart(id);
  if (!t) return frame('/trips', 'Booking not found', empty('There is no booking at this address.', '/trips', 'My bookings'));
  const open = t.flights.filter(f => !departed(f));
  if (t.status !== 'ticketed' || !open.length) return frame('/trips', 'Change seats', empty('Seats on this booking can no longer be changed.', here, 'Back to the booking'), {back:[here, 'Booking ' + t.locator]});
  const current = t.seats.filter(x => open.some(f => f.flight_id === x.flight_id));
  const draft = query.has('seats') ? readSeats(query.get('seats')).filter(x => t.passenger_ids.includes(x.passenger_id) && open.some(f => f.flight_id === x.flight_id)) : current;
  const flights = t.flights.map(f => ({...f, own:t.seats.filter(x => x.flight_id === f.flight_id).map(x => x.seat), closed:departed(f)}));
  const link = (f, seat, pax, remove) => withQuery(here + '/seats', '', {seats:writeSeats(remove ? draft.filter(x => !(x.flight_id === f.flight_id && x.seat === seat)) : [...draft, {flight_id:f.flight_id, passenger_id:pax, seat}]) || 'none'});
  const changed = draft.filter(x => !current.some(c => c.flight_id === x.flight_id && c.passenger_id === x.passenger_id && c.seat === x.seat));
  const complete = open.every(f => t.passenger_ids.every(p => draft.some(x => x.flight_id === f.flight_id && x.passenger_id === p)));
  const failed = h('p', {class:'notice bad', role:'alert', hidden:true});
  const save = async event => {
    event.target.disabled = true;
    try {
      await write('skyline.manage', {booking_id:t.id, action:'change_seats', seats:changed}, reread);
      await applied('Your seats are saved.', here, '/trips');
    } catch (e) { await reread().catch(() => {}); state.toast = {kind:'bad', text:e.code === 'seat_unavailable' ? 'One of these seats was just taken. Choose again.' : e.message}; go(here + '/seats', true); }
  };
  return frame('/trips', 'Change seats', [
    h('p', {class:'muted'}, 'Booking ' + t.locator + ' · ' + city(first(t).origin) + ' to ' + city(last(t).dest) + '. Remove a seat by selecting it, then choose a free one. Travellers on this booking can swap seats in one change.'),
    failed, seatPicker(flights, draft, t.passenger_ids, link),
    h('div', {class:'actions'}, h('button', {type:'button', class:'button primary', disabled:!(complete && changed.length), onclick:save}, 'Save seats'),
      h('a', {class:'button', href:here}, 'Keep current seats'),
      query.has('seats') ? h('a', {class:'link', href:here + '/seats', 'data-keep':'scroll'}, 'Start again') : null,
      !complete ? h('span', {class:'muted'}, 'Every traveller needs a seat on each flight.') : !changed.length ? h('span', {class:'muted'}, 'No changes yet.') : null)],
    {back:[here, 'Booking ' + t.locator]});
}
function cancelPage(id) {
  const t = bookingOf(id), here = '/trips/' + idPart(id);
  if (!t) return frame('/trips', 'Booking not found', empty('There is no booking at this address.', '/trips', 'My bookings'));
  if (t.status !== 'ticketed' || departed(first(t))) return frame('/trips', 'Cancel booking', empty(t.status === 'cancelled' ? 'This booking is already cancelled.' : 'This trip has started; it can no longer be cancelled.', here, 'Back to the booking'), {back:[here, 'Booking ' + t.locator]});
  const feeBack = openChange(t);
  const confirm = async event => {
    event.target.disabled = true;
    try {
      await write('skyline.manage', {booking_id:t.id, action:'cancel'}, reread);
      await applied('Booking ' + t.locator + ' is cancelled. ' + points(t.points) + ' points are back in your account.', here, '/trips');
    } catch (e) { await reread().catch(() => {}); state.toast = {kind:'bad', text:e.message}; go(here, true); }
  };
  return frame('/trips', 'Cancel booking', h('section', {class:'panel narrow'},
    h('h2', {}, city(first(t).origin) + ' to ' + city(last(t).dest) + ' · ' + t.locator), h('p', {class:'muted'}, dayFull(first(t).departs_at) + ' · ' + plural(t.passenger_ids.length, 'passenger') + ' · ' + CABIN[t.cabin]),
    h('dl', {class:'refund'}, h('dt', {}, 'Points returned'), h('dd', {}, points(t.points) + ' pts'), h('dt', {}, 'Taxes returned to ' + cardName(t.payment_label)), h('dd', {}, money(t.taxes_cents)),
      h('dt', {}, 'Partner booking fee'), h('dd', {}, feeBack ? money(t.partner_fee_cents) + ' returned' : money(t.partner_fee_cents) + ' kept')),
    h('p', {class:'fine'}, feeBack ? 'Because the airline changed your schedule, the partner booking fee is returned too.' : 'The partner booking fee is not returned when you cancel.'),
    h('div', {class:'actions'}, h('button', {type:'button', class:'button danger', onclick:confirm}, 'Cancel this booking'), h('a', {class:'button', href:here}, 'Keep this booking'))),
    {back:[here, 'Booking ' + t.locator]});
}

function accountPage(tab, query) {
  const me = state.me, base = '/account' + (tab === 'activity' ? '' : '/' + tab);
  const tabs = h('nav', {class:'tabs', 'aria-label':'Account'}, [['activity', 'Points activity', '/account'], ['charges', 'Taxes and fees', '/account/charges'], ['travellers', 'Travellers', '/account/travellers']].map(([k, t, href]) => h('a', {href, 'aria-current':k === tab ? 'page' : null}, t)));
  const hero = h('section', {class:'hero'}, h('div', {}, h('span', {}, 'Points balance'), h('strong', {}, points(me.balance))), h('div', {}, h('span', {}, 'Skyline Miles number'), h('strong', {}, me.member_number)),
    h('div', {}, h('span', {}, 'Flight rewards booked'), h('strong', {}, String(state.trips.length))));
  let body;
  if (tab === 'travellers') body = h('section', {class:'panel'}, h('h2', {}, 'Travellers on this account'), h('ul', {class:'people'}, me.passengers.map(p => h('li', {}, h('span', {class:'avatar', 'aria-hidden':'true'}, p.name.split(' ').map(w => w[0]).join('').slice(0, 2)), h('strong', {}, p.name)))),
    h('p', {class:'fine'}, 'Flight rewards can be booked for these travellers.'));
  else {
    const charges = tab === 'charges', kind = query.get('type') || '', year = query.get('year') || '';
    const all = newest(charges ? me.charges : me.ledger, x => x.at);
    const years = [...new Set(all.map(x => x.at.slice(0, 4)))];
    // The ledger is signed: a flight reward is a negative entry, a transfer in or returned points a positive one.
    const sign = x => charges ? x.amount_cents : x.points;
    const rows = all.filter(x => (!year || x.at.startsWith(year)) && (!kind || (charges ? (kind === 'refund') === (x.amount_cents < 0) : x.kind === kind)));
    const size = 10, pages = Math.max(1, Math.ceil(rows.length / size)), page = Math.min(pages, Math.max(1, +(query.get('page') || 1) || 1));
    const ref = x => x.ref && x.ref.booking_id ? h('a', {href:'/trips/' + idPart(x.ref.booking_id)}, locatorOf(x.ref.booking_id) || 'Booking') : '';
    body = [h('div', {class:'tools'},
      field('Show', h('select', {onchange:e => go(withQuery(base, query, {type:e.target.value, page:null}), true)}, (charges ? [['', 'All charges'], ['charge', 'Charges'], ['refund', 'Refunds']] : [['', 'All activity'], ['transfer_in', 'Transfers in'], ['redeem', 'Flight rewards'], ['refund', 'Points returned']]).map(([k, t]) => h('option', {value:k, selected:k === kind}, t))), 'inline'),
      field('Year', h('select', {onchange:e => go(withQuery(base, query, {year:e.target.value, page:null}), true)}, h('option', {value:''}, 'All years'), years.map(y => h('option', {value:y, selected:y === year}, y))), 'inline'),
      h('span', {class:'count'}, rows.length + (rows.length === 1 ? ' entry' : ' entries'))),
    rows.length ? h('div', {class:'table-wrap'}, h('table', {class:'table'},
      h('thead', {}, h('tr', {}, ['Date', charges ? 'Description' : 'Activity', 'Booking', charges ? 'Card' : 'Points', charges ? 'Amount' : 'Balance'].map(t => h('th', {scope:'col'}, t)))),
      h('tbody', {}, rows.slice((page - 1) * size, page * size).map(x => h('tr', {},
        h('td', {'data-label':'Date'}, dayPlain(x.at)), h('td', {'data-label':'Activity'}, charges ? x.description.replace(/, booking [A-Z]+$/, '') : LEDGER[x.kind] || x.kind), h('td', {'data-label':'Booking'}, ref(x)),
        charges ? h('td', {'data-label':'Card'}, cardName(x.label)) : h('td', {'data-label':'Points', class:sign(x) < 0 ? 'minus' : 'plus'}, (sign(x) < 0 ? '−' : '+') + points(Math.abs(sign(x)))),
        charges ? h('td', {'data-label':'Amount', class:x.amount_cents < 0 ? 'plus' : null}, money(x.amount_cents)) : h('td', {'data-label':'Balance'}, points(x.balance_after))))))) : empty('Nothing matches these filters.', base, 'Show everything'),
    pages > 1 ? h('nav', {class:'pager', 'aria-label':'Pages'},
      page > 1 ? h('a', {class:'button', href:withQuery(base, query, {page:page - 1 === 1 ? null : page - 1})}, '‹ Previous') : h('span', {class:'button off'}, '‹ Previous'),
      h('span', {}, 'Page ' + page + ' of ' + pages),
      page < pages ? h('a', {class:'button', href:withQuery(base, query, {page:page + 1})}, 'Next ›') : h('span', {class:'button off'}, 'Next ›')) : null];
  }
  return frame('/account', 'Skyline Miles account', [hero, tabs, body]);
}

async function messagesPage(id) {
  const list = newest((await call('skyline.notices.list')).notices, x => x.created_at);
  const KIND = {booking_confirmed:'Booking confirmation', schedule_change:'Schedule change'};
  if (id) {
    const n = list.find(x => x.id === id);
    if (!n) return frame('/messages', 'Message not found', empty('There is no message at this address.', '/messages', 'Messages'));
    return frame('/messages', n.title, h('article', {class:'panel message'}, h('p', {class:'muted'}, (KIND[n.kind] || 'Message') + ' · ' + stampText(n.created_at)),
      n.body.split('\n').map(line => h('p', {}, line)),
      n.ref && n.ref.booking_id && bookingOf(n.ref.booking_id) ? h('a', {class:'button', href:'/trips/' + idPart(n.ref.booking_id)}, 'View booking ' + locatorOf(n.ref.booking_id)) : null), {back:['/messages', 'Messages']});
  }
  return frame('/messages', 'Messages', list.length ? h('ul', {class:'messages'}, list.map(n => h('li', {}, h('a', {href:'/messages/' + idPart(n.id)},
    h('span', {class:'pill ' + (n.kind === 'schedule_change' ? 'warn' : 'ok')}, KIND[n.kind] || 'Message'), h('strong', {}, n.title), h('span', {class:'muted'}, dayPlain(n.created_at)))))) : empty('You have no messages.'));
}

// ---------- render ----------
let turn = 0;
// ---------- photo credits ----------
async function creditsPage() {
  const list = await (await fetch('/img/places/credits.json')).json();
  const out = (href, text) => href ? h('a', {href, target:'_blank', rel:'noopener'}, text) : text;
  return frame(null, 'Photo credits', [
    h('p', {class:'lead'}, 'The photographs on these pages come from Wikimedia Commons and are used under the licences named here. Each was cropped and resized.'),
    h('div', {class:'table-wrap'}, h('table', {class:'table credits'},
      h('thead', {}, h('tr', {}, ['Place', 'Photograph', 'By', 'Licence'].map(t => h('th', {}, t)))),
      h('tbody', {}, list.map(c => h('tr', {},
        h('td', {'data-label':'Place'}, h('span', {class:'credit-place'}, h('img', {src:'/' + c.file, alt:'', width:'96', height:'64'}), city(c.place))),
        h('td', {'data-label':'Photograph'}, out(c.source, c.title)), h('td', {'data-label':'By'}, c.author), h('td', {'data-label':'Licence'}, out(c.license_url, c.license)))))))]);
}

async function render() {
  if (!state.ready) return;
  state.drawn = state.stamp;
  const mine = ++turn, path = location.pathname.replace(/\/+$/, '') || '/', query = new URLSearchParams(location.search);
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  let page;
  try {
    if (!seg.length) page = homePage(query);
    else if (seg[0] === 'flights' && seg.length === 1) page = await flightsPage(query);
    else if (seg[0] === 'book' && seg.length === 1) page = await bookPage(query);
    else if (seg[0] === 'trips' && seg.length === 1) page = tripsPage(query);
    else if (seg[0] === 'trips' && seg.length === 2) page = tripPage(seg[1], query);
    else if (seg[0] === 'trips' && seg.length === 3 && seg[2] === 'seats') page = seatsPage(seg[1], query);
    else if (seg[0] === 'trips' && seg.length === 3 && seg[2] === 'cancel') page = cancelPage(seg[1]);
    else if (seg[0] === 'account' && seg.length === 1) page = accountPage('activity', query);
    else if (seg[0] === 'account' && seg.length === 2 && ['charges', 'travellers'].includes(seg[1])) page = accountPage(seg[1], query);
    else if (seg[0] === 'messages' && seg.length <= 2) page = await messagesPage(seg[1]);
    else if (seg[0] === 'credits' && seg.length === 1) page = await creditsPage();
    else page = frame(null, 'Page not found', empty('There is no page at this address.', '/', 'Book a flight reward'));
  } catch (e) { page = frame(null, 'Something went wrong', errorNode(e.message)); }
  if (mine !== turn) return; // a newer navigation already drew its page
  const keep = window.scrollY;
  document.title = page.querySelector('h1').textContent + ' · Skyline Miles';
  root.replaceChildren(page);
  root.dataset.drawn = location.pathname + location.search; // the address this drawing shows
  window.scrollTo(0, keep);
}

// The account changes on its own (seats sold to other customers, a schedule change, points arriving
// from Waypoint). The page reads it again when it comes back into view and every few seconds, and
// redraws only when something changed and nothing is being typed.
async function poll() {
  if (document.hidden || !state.ready) return;
  try { await reread(); } catch { return; }
  const busy = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement && document.activeElement.tagName);
  if (state.stamp !== state.drawn && !busy) render();
}
document.addEventListener('visibilitychange', poll);
window.addEventListener('focus', poll);
setInterval(poll, 5000);

(async () => {
  try { await connect(); await reread(); await render(); }
  catch (e) {
    root.replaceChildren(h('p', {class:'boot'}, e.code === 'no_session' ? 'Open this page with the access link the Host printed when it started.' : 'Skyline Miles could not be read: ' + e.message));
  }
})();
