// Cadence pages. Each page function receives the client context (call, has, write, el, navigate, query, fmt,
// studioImage, account) and returns the DOM of the page body; shell() wraps it in the header and footer shared by
// every page. Everything shown comes from the App's own tools; the browser keeps no business state of its own.
import {PHOTOS, MORE} from '/src/pictures.js';
import {MAPS} from '/src/maps.js';
const T = 'cadence.';
const PAGE_SIZE = 10, RSV_PAGE = 20;
const TYPE = {strength:'Strength', yoga:'Yoga', hiit:'HIIT', cycling:'Cycling', run_club:'Running', boxing:'Boxing', barre:'Barre', meditation:'Meditation', sauna:'Sauna', pilates:'Pilates', dance:'Dance', gym_time:'Gym time'};
// A picture for a kind of class: its photograph when the package has one (PHOTOS, written by the fixture generator from
// scripts/data/photos.json), else its drawing.
const PIC = t => PHOTOS[t] || ('/pic-' + (TYPE[t] && t !== 'gym_time' ? t : 'studio') + '.png');
// A photograph of the first of these kinds that has one the page is not showing yet: the kind's own photograph, then the
// others held for it. taken lists the pictures already on the page and gains the one returned; null when none is left.
const fresh = (kinds, taken) => {for (const k of kinds) for (const u of [PHOTOS[k], ...(MORE[k] || [])]) if (u && !taken.has(u)) {taken.add(u); return u;} return null;};
const initials = name => String(name || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const STATUS = {booked:'Booked', attended:'Attended', no_show:'No show', cancelled:'Cancelled', late_cancelled:'Late cancelled', cancelled_by_studio:'Cancelled by studio', rescheduled:'Rescheduled', waiting:'Waiting', offered:'Offer open', accepted:'Accepted', declined:'Declined', expired:'Expired', left:'Left'};
const REASON = {premium_excluded:'premium classes are not included in the trial', repeat_visit:'your trial covers the first visit at each studio', plan_cancelled:'the plan is cancelled'};
// The six cities the catalogue covers (invented studios in real neighbourhoods; see ../contribution/dataset.json) and the zones they sit in.
const CITIES = ['New York', 'Los Angeles', 'Chicago', 'San Francisco', 'Boston', 'Seattle'];
const ZONE = {'America/New_York':'ET', 'America/Chicago':'CT', 'America/Los_Angeles':'PT'}, ZONE_NAME = {'America/New_York':'Eastern Time', 'America/Chicago':'Central Time', 'America/Los_Angeles':'Pacific Time'};
// A studio's cancellation reason arrives as a short code from the studio event; the page says it in words.
const CANCEL_REASON = {instructor_unavailable:'the instructor is unavailable', instructor_ill:'the instructor is ill', low_enrollment:'too few members signed up', facility_issue:'a problem at the studio', weather:'the weather', holiday_closure:'a holiday closure', maintenance:'maintenance at the studio'};
const reasonText = code => code ? (CANCEL_REASON[code] || String(code).replace(/_/g, ' ')) : '';
// What a class of each type is like, for the class and reservation pages; the fixture carries no prose per class.
const TYPE_ABOUT = {gym_time:'Open gym time on the studio floor: racks, free weights, cardio machines and turf, with staff on the floor but no led class. Train your own programme.', strength:'Barbell and dumbbell work in a small group: a warm-up, a main lift coached for form, then accessory work. Loads are scaled to you.', hiit:'Timed rounds of bodyweight and light-equipment intervals with real rest between them. Expect to sweat; every move has an easier option.', yoga:'A guided flow linking breath and movement, with props offered for tight hips and shoulders. Arrive a few minutes early to settle in.', pilates:'Controlled core and posture work, on the mat or the reformer, with modifications for every level.', cycling:'A rhythm ride to a playlist: climbs, sprints and recovery. Shoes clip in or strap in, and the staff set the bike up with you.', barre:'Small, precise movements at the barre and on the mat, with a burn in the legs and glutes. Grip socks recommended.', boxing:'Fundamentals first: stance, guard and the basic punches, then rounds on the bags. Wraps and gloves can be borrowed.', dance:'A choreographed routine taught step by step. No experience needed; the workout sneaks up on you.', sauna:'A quiet infrared session with towels and water provided. Arrive showered and bring a change of clothes.', meditation:'A guided sit in a silent room. Chairs and cushions are available; phones stay in the lockers.', run_club:'A group run from the studio in pace groups, with a short mobility finish. Headlamps in winter.'};
const BRING = {gym_time:'Water, a towel and clean indoor shoes.', strength:'Water and flat shoes.', hiit:'Water and a towel.', yoga:'A mat if you have one; mats are provided.', pilates:'Grip socks.', cycling:'Water; cycling shoes optional.', barre:'Grip socks.', boxing:'Water; wraps if you own them.', dance:'Clean indoor shoes.', sauna:'A change of clothes.', meditation:'Nothing; arrive early.', run_club:'Running shoes and a layer.'};
export const fmt = {
  money:c => '$' + Math.floor(Math.abs(c || 0) / 100).toLocaleString('en-US') + '.' + String(Math.abs(c || 0) % 100).padStart(2, '0'),
  credits:n => n + ' credit' + (n === 1 ? '' : 's'),
  date:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, weekday:'short', month:'short', day:'numeric'}).format(new Date(v)) : '—',
  dateYear:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, weekday:'short', month:'short', day:'numeric', year:'numeric'}).format(new Date(v)) : '—',
  dayFull:iso => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', weekday:'long', month:'long', day:'numeric', year:'numeric'}).format(new Date(iso + 'T12:00:00Z')),
  longDate:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, weekday:'long', month:'long', day:'numeric'}).format(new Date(v)) : '—',
  time:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, hour:'numeric', minute:'2-digit'}).format(new Date(v)) : '—',
  dateTime:(v, tz) => v ? fmt.date(v, tz) + ' at ' + fmt.time(v, tz) : '—',
  range:(a, b, tz) => fmt.time(a, tz).replace(/ (AM|PM)$/, (m, p) => (fmt.time(a, tz).slice(-2) === fmt.time(b, tz).slice(-2) ? '' : ' ' + p)) + ' – ' + fmt.time(b, tz),
  mins:(a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000) + ' min',
  day:(v, tz) => {const p = new Intl.DateTimeFormat('en-CA', {timeZone:tz, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(v)); const g = t => p.find(x => x.type === t).value; return g('year') + '-' + g('month') + '-' + g('day');},
  dayName:(iso) => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', weekday:'short', month:'short', day:'numeric'}).format(new Date(iso + 'T12:00:00Z')),
  num:n => Number(n || 0).toLocaleString('en-US'),
  stars:r => r == null ? '' : '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r)),
  plural:(n, one, many) => fmt.num(n) + ' ' + (n === 1 ? one : many),
  // A time in a studio's zone, with the zone's initials when it is not the member's.
  timeZ:(v, tz, home) => fmt.time(v, tz) + (tz && home && tz !== home ? ' ' + (ZONE[tz] || '') : ''),
  // A large review count may be stored as a floor and is then shown with a plus ("30,000+").
  count:s => fmt.num(s.review_count) + (s.review_count_approx ? '+' : ''),
  rating:r => Number(r).toFixed(1)
};
const tzOf = ctx => ctx.account ? ctx.account.settings.timezone : undefined;
const cityOf = ctx => (ctx.query && ctx.query.city) || (ctx.account ? ctx.account.member.home_city : CITIES[0]);
const zoneNote = (el, tz, home) => tz && home && tz !== home ? el('p', {class:'muted zone-note'}, 'This studio is on ' + (ZONE_NAME[tz] || tz) + '; times are shown in its local time.') : null;
const distLine = (s, a) => s.distance_km + ' km from ' + (a && s.city === a.member.home_city ? 'your home in ' + a.member.home_neighborhood : 'the centre of ' + s.city);
const qs = (query, patch) => {const q = new URLSearchParams(); for (const [k, v] of Object.entries({...query, ...patch})) if (v !== '' && v != null && v !== false) q.set(k, v); const s = q.toString(); return s ? '?' + s : '';};
const price = (p, account) => p.kind === 'included' ? (account && account.plan.status === 'trial' ? 'Included in your trial' : 'Included in your plan') : p.kind === 'credits' ? fmt.credits(p.credits) : 'Not on your plan';
const priceBadge = (el, p, account) => el('span', {class:'price-badge ' + p.kind}, price(p, account));
const notice = (el, cls, title, text) => el('div', {class:'notice ' + cls, role:cls === 'warn' ? 'alert' : 'status'}, title ? el('strong', {}, title) : null, text ? el('p', {}, text) : null);
const errorBlock = (el, e) => notice(el, 'warn', 'Something went wrong', e.message);
// Raw DOM append turns a null into the text "null"; add() drops absent parts the way el() does.
const add = (parent, ...nodes) => {for (const x of nodes) if (x != null) parent.append(x); return parent;};

// ---- shared chrome ----
export function shell(ctx, body) {
  const {el} = ctx, a = ctx.account, frag = document.createDocumentFragment();
  const page = document.body.dataset.page;
  frag.append(
    el('header', {class:'site-header'}, el('div', {class:'header-row'},
      el('a', {class:'brand', href:'/', 'aria-label':'Cadence home'}, el('img', {src:'/logo.png', alt:'Cadence', width:'140', height:'28'})),
      el('form', {class:'header-search', action:'/classes', 'data-navigate':'1', 'data-auto':'1', role:'search'},
        el('button', {type:'submit', class:'search-go', 'aria-label':'Search', title:'Search'}),
        el('input', {type:'search', name:'q', placeholder:'Yoga, pilates, strength…', 'aria-label':'Search classes and studios', value:ctx.query && ctx.query.q || ''}),
        el('span', {class:'loc'}, el('select', {name:'city', 'aria-label':'City'}, ...CITIES.map(c => el('option', {value:c, selected:c === cityOf(ctx)}, c))))),
      el('nav', {class:'header-nav', 'aria-label':'Site'},
        ...[['Classes', '/classes', 'classes'], ['Studios', '/search', 'search'], ['Reservations', '/reservations', 'reservations'], ['Plan', '/plan', 'plan'], ['Account', '/account', 'account'], ['How it works', '/how-it-works', 'howItWorks']]
          .map(([t, h, p]) => el('a', {href:h, 'aria-current':page === p ? 'page' : false}, t)),
        el('a', {class:'btn btn-primary', href:'/classes'}, 'Book a class')))),
    el('main', {id:'main', class:'page-main'}, body));
  if (!['search', 'classes'].includes(page)) frag.append(el('footer', {class:'site-footer'},
    el('div', {class:'footer-cols'},
      col(el, 'Explore', [['Classes', '/classes'], ['Studios', '/search'], ['Reservations', '/reservations'], ['Waitlist', '/waitlist'], ['Plan', '/plan']]),
      col(el, 'Your plan', [['How Cadence works', '/how-it-works'], ['Trial rules', '/plan#faq'], ['Credits', '/how-it-works#credits'], ['Receipts', '/account#receipts'], ['Account', '/account']]),
      col(el, 'Policies', [['Cancellation window', '/how-it-works#cancel'], ['Check-in window', '/how-it-works#checkin'], ['Waitlist offers', '/how-it-works#waitlist'], ['Schedule changes', '/how-it-works#studios']]),
      col(el, 'Cities', CITIES.map(c => [c, '/search?city=' + encodeURIComponent(c)])),
      col(el, 'About', [['Studios in six cities', '/search'], ['One member, one plan', '/plan'], ['Built for agent evaluation', '/how-it-works']])),
    el('div', {class:'footer-base'}, el('img', {src:'/logo-light.png', alt:'Cadence', width:'140', height:'28'}),
      el('p', {}, 'Cadence is a studio class marketplace built for agent evaluation. The studios, the instructors, the member, the bookings and the payments are all invented. No real booking or charge happens here.'))));
  return frag;
}
const col = (el, title, links) => el('div', {class:'footer-col'}, el('h3', {}, title), el('ul', {}, ...links.map(([t, h]) => el('li', {}, el('a', {href:h}, t)))));
// A chip is as wide as its words, as on the original: it prints the chosen value (or its name when nothing is chosen) and
// the select itself lies over it, unseen, so a click anywhere on the chip opens the list.
const chipSelect = (el, name, label, current, options) => el('label', {class:'chip' + (current ? ' chip-on' : '')}, el('span', {class:'visually-hidden'}, label),
  el('span', {class:'chip-label', 'aria-hidden':'true'}, current ? (options.find(([v]) => v === current) || [current, current])[1] : label),
  el('select', {name}, el('option', {value:'', selected:!current}, label), ...options.map(([v, t]) => el('option', {value:v, selected:v === current}, t))), el('span', {class:'chev', 'aria-hidden':'true'}));
const chipToggle = (el, name, label, on) => el('label', {class:'chip chip-toggle' + (on ? ' chip-on' : '')}, el('input', {type:'checkbox', name, value:'1', checked:on}), el('span', {}, label));
// The map under the pins is a static picture of the city drawn from OpenStreetMap data (scripts/make-maps.py; streets,
// water, parks and place names). MAPS gives each picture's frame in degrees; a studio's pin is placed from its
// geocoded position in the same Web Mercator projection the picture was drawn in. The pins are links.
const mercator = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
function onMap(city, s) {
  const m = MAPS[city];
  if (!m || s.lat == null || s.lng == null) return null;
  return [(s.lng - m.west) / (m.east - m.west), (mercator(s.lat) - mercator(m.north)) / (mercator(m.south) - mercator(m.north))];
}
function mapRail(ctx, studios, city) {
  const {el} = ctx, m = MAPS[city];
  const pins = studios.map(s => {const at = onMap(city, s); if (!at) return null; const pin = el('a', {class:'pin', href:'/studio/' + encodeURIComponent(s.studio_id), title:s.name}, el('span', {class:'visually-hidden'}, s.name)); pin.style.left = (at[0] * 100).toFixed(2) + '%'; pin.style.top = (at[1] * 100).toFixed(2) + '%'; return pin;});
  return [el('aside', {class:'map-rail', 'aria-label':'Map'}, el('div', {class:'map-frame'}, m ? el('img', {class:'map-img', src:m.file, alt:'Street map of ' + city, width:'1500', height:'2100'}) : null, ...pins)),
    el('p', {class:'map-note'}, el('span', {}, 'Map data © OpenStreetMap contributors'), el('a', {href:'/how-it-works#studios'}, 'About the studios'))];
}
// The studios with a class in the booking window, from the studio summaries the class search carries (name, neighbourhood,
// position, distance, rating); the page reads the full studio record only for the rows it shows.
async function studioRows(ctx, city) {
  const classes = (await ctx.call(T + 'classes.search', {include_full:true, include_premium:true, city})).classes;
  const by = new Map();
  for (const c of classes) {const s = by.get(c.studio_id) || {...c.studio, types:new Set(), next:c.start, count:0}; s.types.add(c.type); s.count++; if (c.start < s.next) s.next = c.start; by.set(c.studio_id, s);}
  return [...by.values()].map(s => ({...s, types:[...s.types], description:''}));
}
// The picture box is returned at once and filled when the App's picture arrives, so a list paints before its pictures.
// A studio without a picture of its own shows the illustration of its kind of class instead.
function thumb(ctx, studioId, cls = 'thumb', fallback = 'studio') {
  const img = ctx.el('img', {class:cls, alt:'', width:'176', height:'113'});
  ctx.studioImage(studioId).then(url => {img.src = url || PIC(fallback); if (!url) img.classList.add('thumb-fallback');});
  return img;
}

// ---- home ----
async function home(ctx) {
  const {el} = ctx, a = ctx.account, tz = tzOf(ctx), city = cityOf(ctx);
  const strip = a ? el('div', {class:'promo-bar'}, el('span', {}, a.plan.status === 'trial' ? '✦ ' + a.plan.name + ': ' + a.plan.trial_days_left + ' days left, ends ' + fmt.date(a.plan.trial_end + 'T12:00:00', 'UTC') + ' ✦' : '✦ ' + a.plan.name + ': ' + fmt.credits(a.plan.credits_remaining) + ' until ' + fmt.date(a.plan.renewal_date + 'T12:00:00', 'UTC') + ' ✦'),
    el('button', {type:'button', class:'promo-close', 'aria-label':'Dismiss', onclick:e => e.currentTarget.closest('.promo-bar').remove()}, '×')) : null;
  // Below the hero, the member's own week, the nearest studios in the member's city and the activities on offer, all from the App's reads.
  const mine = a ? (await ctx.call(T + 'reservations.list', {status:'upcoming'})).reservations.sort((x, y) => Date.parse(x.class.start) - Date.parse(y.class.start)).slice(0, 5) : [];
  const win = (await ctx.call(T + 'classes.search', {include_full:true, include_premium:true, city})).classes;
  const counts = new Map(); for (const c of win) counts.set(c.studio_id, (counts.get(c.studio_id) || 0) + 1);
  const near = [...new Map(win.map(c => [c.studio_id, c.studio])).values()].sort((x, y) => x.distance_km - y.distance_km || x.name.localeCompare(y.name)).slice(0, 6);
  const byType = new Map(); for (const c of win) byType.set(c.type, (byType.get(c.type) || 0) + 1);
  const nearTitle = a && city === a.member.home_city ? 'Studios near ' + a.member.home_neighborhood : 'Studios in ' + city;
  // The hero tiles show one kind of class each and never a photograph a studio card below shows: the cards' photographs are
  // read first, and a kind whose photographs are all on the page gives its tile to another kind.
  const onPage = new Set((await Promise.all(near.map(s => ctx.studioPhoto(s.studio_id)))).filter(Boolean)), spare = ['hiit', 'run_club', 'meditation', 'barre', 'sauna'];
  const tiles = [['yoga', 'tile-1'], ['strength', 'tile-2'], ['cycling', 'tile-3'], ['boxing', 'tile-4'], ['pilates', 'tile-5'], ['gym_time', 'tile-6'], ['dance', 'tile-7']]
    .map(([t, c]) => {const u = fresh([t, ...spare], onPage); return u ? el('img', {class:'tile ' + c, src:u, alt:'', width:'624', height:'390'}) : null;});
  return el('div', {}, strip,
    el('section', {class:'hero'}, ...tiles,
      el('div', {class:'hero-copy'}, el('p', {class:'hero-kicker'}, 'One plan for'), el('h1', {class:'hero-word'}, 'your week'),
        el('p', {class:'hero-text'}, 'Studios in six cities, every class priced under your plan before you reserve, and a free cancellation window on each booking.'),
        el('div', {class:'hero-actions'}, el('a', {class:'btn btn-dark', href:'/classes'}, 'Find a class'), el('a', {class:'btn btn-outline', href:'/plan'}, 'See your plan')))),
    el('section', {class:'home-section container-wide'}, el('h2', {}, 'Your week'),
      mine.length ? el('ul', {class:'slots dated'}, ...mine.map(r => {const z = r.class.timezone || tz; return el('li', {class:'slot', 'data-id':r.id}, el('div', {class:'slot-time'}, el('strong', {}, fmt.date(r.class.start, z)), el('span', {}, fmt.range(r.class.start, r.class.end, z) + (z !== tz ? ' ' + ZONE[z] : ''))),
        el('div', {class:'slot-main'}, el('h3', {}, el('a', {href:'/reservation/' + encodeURIComponent(r.id)}, r.class.title)), el('p', {}, r.class.studio_name + ' · ' + r.class.neighborhood + (r.class.instructor_name ? ' · ' + r.class.instructor_name : ''))),
        el('div', {class:'slot-act'}, el('a', {class:'btn btn-outline btn-sm', href:'/reservation/' + encodeURIComponent(r.id)}, 'Manage')));})) : el('p', {class:'muted'}, 'Nothing booked yet. ', el('a', {href:'/classes'}, 'Find a class'))),
    el('section', {class:'home-section container-wide'}, el('h2', {}, nearTitle),
      el('div', {class:'studio-cards'}, ...near.map(s => el('a', {class:'studio-card', href:'/studio/' + encodeURIComponent(s.studio_id)}, thumb(ctx, s.studio_id, 'card-pic'), el('strong', {}, s.name), el('p', {}, s.neighborhood + ' · ' + s.distance_km + ' km'),
        el('p', {class:'muted'}, (s.rating != null ? fmt.rating(s.rating) + ' ★ (' + fmt.count(s) + ') · ' : '') + fmt.plural(counts.get(s.studio_id) || 0, 'class', 'classes') + ' in the next two weeks'))))),
    el('section', {class:'home-section container-wide'}, el('h2', {}, 'Browse by activity'),
      el('div', {class:'activity-chips'}, ...[...byType.entries()].sort((x, y) => y[1] - x[1]).map(([t, k]) => el('a', {class:'chip-link', href:'/classes?' + new URLSearchParams({city, type:t})}, (TYPE[t] || t) + ' · ' + k)))),
    el('section', {class:'home-section container-wide'}, el('h2', {}, 'Browse by city'),
      el('div', {class:'activity-chips'}, ...CITIES.map(c => el('a', {class:'chip-link' + (c === city ? ' chip-on' : ''), href:'/search?city=' + encodeURIComponent(c)}, c)))));
}

// ---- studio search ----
async function search(ctx) {
  const {el, query} = ctx, a = ctx.account, home = tzOf(ctx), city = cityOf(ctx);
  let studios = await studioRows(ctx, city);
  const neighborhoods = [...new Set(studios.map(s => s.neighborhood))].sort((x, y) => x.localeCompare(y));
  const q = (query.q || '').trim().toLowerCase();
  if (query.type) studios = studios.filter(s => s.types.includes(query.type));
  const amenityOptions = [...new Set(studios.flatMap(s => s.amenities))].sort((x, y) => x.localeCompare(y));
  if (query.neighborhood) studios = studios.filter(s => s.neighborhood === query.neighborhood);
  if (query.amenity) studios = studios.filter(s => s.amenities.includes(query.amenity));
  if (q) studios = studios.filter(s => [s.name, s.neighborhood, s.city, ...s.types.map(t => TYPE[t])].join(' ').toLowerCase().includes(q));
  const sort = query.sort || 'distance';
  studios.sort((x, y) => (sort === 'rating' ? (y.rating || 0) - (x.rating || 0) || (y.review_count || 0) - (x.review_count || 0) : sort === 'name' ? x.name.localeCompare(y.name) : 0) || x.distance_km - y.distance_km || x.name.localeCompare(y.name));
  const where = query.neighborhood || city;
  const pages = Math.max(1, Math.ceil(studios.length / PAGE_SIZE)), page = Math.min(pages, Math.max(1, Number(query.page) || 1));
  // The address and the description come from the studio record, read for the ten rows of this page only.
  const shown = await Promise.all(studios.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(async s => ({...s, ...(await ctx.call(T + 'studios.get', {id:s.studio_id})).studio, types:s.types, next:s.next, count:s.count})));
  const rows = await Promise.all(shown.map(async s => el('article', {class:'studio-row', 'data-id':s.studio_id},
    el('div', {class:'thumb-col'}, el('a', {href:'/studio/' + encodeURIComponent(s.studio_id), class:'thumb-link'}, await thumb(ctx, s.studio_id, 'thumb', s.types[0])), el('span', {class:'dist'}, s.distance_km + ' km')),
    el('div', {class:'studio-main'},
      el('div', {class:'studio-cat'}, s.types.map(t => TYPE[t]).join(', ')),
      el('h2', {}, el('a', {href:'/studio/' + encodeURIComponent(s.studio_id)}, s.name)),
      el('div', {class:'addr'}, s.address + ' · ' + s.neighborhood),
      el('div', {class:'rating'}, s.rating == null ? 'No ratings yet' : fmt.rating(s.rating) + ' ★ (' + fmt.count(s) + ')')),
    el('p', {class:'studio-desc'}, s.description, el('span', {class:'studio-next'}, fmt.plural(s.count, 'class', 'classes') + ' in the next two weeks, next ' + fmt.date(s.next, s.timezone) + ' at ' + fmt.timeZ(s.next, s.timezone, home) + '.')))));
  const pager = el('nav', {class:'pager', 'aria-label':'Pages'}, page > 1 ? el('a', {href:'/search' + qs(query, {page:page - 1 === 1 ? '' : page - 1})}, '‹ Previous') : null,
    el('span', {}, fmt.plural(studios.length, 'studio', 'studios') + ' · page ' + page + ' of ' + pages), page < pages ? el('a', {href:'/search' + qs(query, {page:page + 1})}, 'Next page ›') : null);
  const rowPics = new Set((await Promise.all(shown.map(s => ctx.studioPhoto(s.studio_id)))).filter(Boolean));   // the overlay never repeats a row's photograph
  const overlay = a ? el('div', {class:'promo-overlay', role:'complementary'}, el('img', {class:'promo-pic', src:fresh(['cycling', 'hiit', 'yoga', 'strength', 'run_club'], rowPics) || PHOTOS.cycling, alt:''}), el('h2', {}, a.plan.status === 'trial' ? 'Your ' + a.plan.name : a.plan.name),
    el('p', {}, a.plan.status === 'trial' ? a.plan.trial_days_left + ' days left: your first visit at each studio is included.' : fmt.credits(a.plan.credits_remaining) + ' left this period.'),
    el('a', {class:'btn btn-primary btn-sm', href:'/plan'}, 'See your plan'), el('button', {type:'button', class:'close', 'aria-label':'Dismiss', onclick:e => e.currentTarget.closest('.promo-overlay').remove()}, '×')) : null;
  return el('div', {},
    el('div', {class:'chips-bar'}, el('form', {class:'chips', action:'/search', 'data-navigate':'1', 'data-auto':'1'},
      el('input', {type:'hidden', name:'q', value:query.q || ''}),
      chipSelect(el, 'city', 'City', query.city || '', CITIES.map(c => [c, c])),
      chipSelect(el, 'type', 'Fitness', query.type || '', Object.entries(TYPE)),
      chipSelect(el, 'neighborhood', 'Neighborhood', query.neighborhood || '', neighborhoods.map(x => [x, x])),
      amenityOptions.length ? chipSelect(el, 'amenity', 'Amenities', query.amenity || '', amenityOptions.map(x => [x, x])) : null,
      chipSelect(el, 'sort', 'Distance', query.sort || '', [['distance', 'Nearest first'], ['rating', 'Top rated'], ['name', 'A to Z']]),
      el('h1', {class:'results-title'}, (query.type ? TYPE[query.type] + ' studios' : 'Fitness Studios') + ' in ' + where))),
    el('div', {class:'search-layout'},
      el('div', {class:'results', 'data-count':String(studios.length)}, ...(rows.length ? rows : [el('p', {class:'empty'}, 'No studio matches these filters.')]), pager),
      ...mapRail(ctx, shown, city), overlay));
}

// ---- class search ----
async function classes(ctx) {
  const {el, query} = ctx, a = ctx.account, home = tzOf(ctx), city = cityOf(ctx);
  // The day strip covers the booking window (every day with a class in this city, whatever the filters); the rows are the App's
  // own search for the chosen day with the chips as its arguments. Days and times are each studio's own.
  const window = (await ctx.call(T + 'classes.search', {include_full:true, include_premium:true, city})).classes;
  const zoneOf = c => (c.studio && c.studio.timezone) || home;
  const days = [...new Set(window.map(c => fmt.day(c.start, zoneOf(c))))].sort();
  const day = query.date && days.includes(query.date) ? query.date : days[0];
  const args = {include_full:true, include_premium:true, date:day, city};
  if (query.type) args.type = query.type; if (query.time_of_day) args.time_of_day = query.time_of_day; if (query.q) args.query = query.q;
  if (query.included) args.included_only = true;
  let list = day ? (await ctx.call(T + 'classes.search', args)).classes.sort((x, y) => Date.parse(x.start) - Date.parse(y.start)) : [];
  if (!query.full) list = list.filter(c => c.spots_left > 0 || c.my_reservation_id || c.my_waitlist_entry_id);
  const studios = [...new Map(list.map(c => [c.studio_id, c.studio])).values()];
  const row = c => el('li', {class:'slot', 'data-id':c.class_instance_id},
    el('div', {class:'slot-time'}, el('strong', {}, fmt.timeZ(c.start, zoneOf(c), home)), el('span', {}, fmt.mins(c.start, c.end))),
    el('div', {class:'slot-main'}, el('h2', {}, el('a', {href:'/class/' + encodeURIComponent(c.class_instance_id)}, c.title + (c.premium ? ' · Premium' : ''))),
      el('p', {}, el('a', {href:'/studio/' + encodeURIComponent(c.studio_id)}, c.studio.name), ' · ' + c.studio.neighborhood + (c.instructor ? ' · ' + c.instructor.name : '')),
      el('p', {class:'slot-meta'}, priceBadge(el, c.price, a), ' ', c.spots_left === 0 ? el('span', {class:'badge warn'}, 'Full') : el('span', {class:'muted'}, fmt.plural(c.spots_left, 'spot', 'spots') + ' left'), c.studio.rating != null ? el('span', {class:'muted'}, ' · ' + fmt.rating(c.studio.rating) + ' ★ (' + fmt.count(c.studio) + ')') : null)),
    el('div', {class:'slot-act'}, c.my_reservation_id ? el('a', {class:'badge ok', href:'/reservation/' + encodeURIComponent(c.my_reservation_id)}, 'Booked') : c.my_waitlist_entry_id ? el('a', {class:'badge', href:'/waitlist'}, 'On waitlist')
      : el('a', {class:'btn btn-outline btn-sm', href:'/class/' + encodeURIComponent(c.class_instance_id)}, c.spots_left === 0 ? 'Join waitlist' : c.price.kind === 'not_available' ? 'See class' : 'Reserve')));
  return el('div', {},
    el('div', {class:'chips-bar'}, el('form', {class:'chips', action:'/classes', 'data-navigate':'1', 'data-auto':'1'},
      el('input', {type:'hidden', name:'q', value:query.q || ''}), el('input', {type:'hidden', name:'date', value:day || ''}),
      chipSelect(el, 'city', 'City', query.city || '', CITIES.map(c => [c, c])),
      chipSelect(el, 'type', 'Class type', query.type || '', Object.entries(TYPE)),
      chipSelect(el, 'time_of_day', 'Time of day', query.time_of_day || '', [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']]),
      chipToggle(el, 'included', 'Included in your plan', !!query.included), chipToggle(el, 'full', 'Show full classes', !!query.full),
      el('h1', {class:'results-title'}, (query.q ? 'Classes matching “' + query.q + '”' : 'Classes') + ' in ' + city))),
    el('div', {class:'search-layout'},
      el('div', {class:'results'},
        el('nav', {class:'date-strip', 'aria-label':'Day'}, ...days.map(d => el('a', {href:'/classes' + qs(query, {date:d}), 'aria-current':d === day ? 'date' : false}, el('span', {}, fmt.dayName(d).split(',')[0]), el('strong', {}, fmt.dayName(d).split(' ').pop())))),
        el('ul', {class:'slots'}, ...(list.length ? list.map(row) : [el('li', {class:'empty'}, 'No classes match on this day.')]))),
      ...mapRail(ctx, studios, city)));
}

// The small map is centred on the studio's neighborhood through the CSSOM (the Host allows no inline styles).
const smallMap = (el, s) => {
  const m = MAPS[s.city], at = onMap(s.city, s);
  if (!m || !at) return null;
  // The city picture at its own size, cropped by the box around the studio (the offsets are set through the style object).
  const img = el('img', {class:'map-crop', src:m.file, alt:'Street map around ' + s.neighborhood + ', ' + s.city});
  img.style.setProperty('--mx', Math.round(at[0] * 1500) + 'px'); img.style.setProperty('--my', Math.round(at[1] * 2100) + 'px');
  return img;
};
// The rating block (the studio's own per-star counts), the recent member reviews on the studio record, the location card
// and a dated class row are shared by the studio, class, reservation, waitlist and home pages.
const histogram = (el, s) => {const counts = s.rating_breakdown || [0, 0, 0, 0, 0], total = counts.reduce((n, k) => n + k, 0); return el('div', {class:'hist'}, ...[5, 4, 3, 2, 1].map(n => {const k = counts[n - 1], fill = el('span', {}); fill.style.width = (total ? Math.round(k / total * 100) : 0) + '%'; return el('div', {class:'hist-row', 'data-stars':String(n)}, el('span', {}, String(n)), el('span', {class:'hist-bar'}, fill), el('span', {class:'hist-n'}, fmt.num(k)));}));};
const ratingSummary = (el, s) => el('div', {class:'review-sum'}, el('div', {class:'rating-big'}, s.rating == null ? '—' : fmt.rating(s.rating), el('span', {class:'star'}, fmt.stars(s.rating)), el('span', {class:'muted'}, s.review_count ? fmt.count(s) + ' ratings' : 'no ratings yet')), histogram(el, s));
const reviewList = (el, s, tz, limit) => el('ul', {class:'reviews'}, ...(s.reviews || []).slice(0, limit).map(r => el('li', {class:'review'}, el('div', {class:'review-head'}, el('span', {class:'avatar', 'aria-hidden':'true'}, r.reviewer[0]), el('strong', {}, r.reviewer), el('span', {class:'star'}, fmt.stars(r.rating)), el('span', {class:'muted'}, fmt.date(r.at, tz))), el('p', {class:'review-class'}, r.class_title), el('p', {}, '“' + r.text + '”'))));
const whereBlock = (el, s, a) => el('div', {class:'where'}, el('div', {class:'map-small'}, smallMap(el, s), el('span', {class:'pin pin-center', 'aria-hidden':'true'})), el('div', {}, el('ul', {class:'contact'}, el('li', {}, el('span', {class:'ico', 'aria-hidden':'true'}, '⌖'), s.address + ' · ' + s.neighborhood), el('li', {}, el('span', {class:'ico', 'aria-hidden':'true'}, '↔'), distLine(s, a)))));
const classRow = (el, c, a, tz) => el('li', {class:'slot', 'data-id':c.class_instance_id}, el('div', {class:'slot-time'}, el('strong', {}, fmt.date(c.start, (c.studio && c.studio.timezone) || tz)), el('span', {}, fmt.timeZ(c.start, (c.studio && c.studio.timezone) || tz, tz) + ' · ' + fmt.mins(c.start, c.end))), el('div', {class:'slot-main'}, el('h3', {}, el('a', {href:'/class/' + encodeURIComponent(c.class_instance_id)}, c.title + (c.premium ? ' · Premium' : ''))), el('p', {}, el('a', {href:'/studio/' + encodeURIComponent(c.studio_id)}, c.studio.name), ' · ' + c.studio.neighborhood + (c.instructor ? ' · ' + c.instructor.name : '')), el('p', {class:'slot-meta'}, priceBadge(el, c.price, a), ' ', c.spots_left === 0 ? el('span', {class:'badge warn'}, 'Full') : el('span', {class:'muted'}, fmt.plural(c.spots_left, 'spot', 'spots') + ' left'))), el('div', {class:'slot-act'}, c.my_reservation_id ? el('a', {class:'badge ok', href:'/reservation/' + encodeURIComponent(c.my_reservation_id)}, 'Booked') : c.my_waitlist_entry_id ? el('a', {class:'badge', href:'/waitlist'}, 'On waitlist') : el('a', {class:'btn btn-outline btn-sm', href:'/class/' + encodeURIComponent(c.class_instance_id)}, c.spots_left === 0 ? 'Join waitlist' : c.price.kind === 'not_available' ? 'See class' : 'Reserve')));
// ---- studio page ----
async function studio(ctx, id) {
  const {el, query} = ctx, a = ctx.account, home = tzOf(ctx);
  const s = (await ctx.call(T + 'studios.get', {id})).studio, tz = s.timezone || home;
  const mine = (await ctx.call(T + 'reservations.list', {})).reservations.filter(r => r.class.studio_id === id && r.rating);
  const types = [...new Set(s.upcoming.map(c => c.type))], kinds = types.length ? types : ['studio'];
  // Highlights: up to two more photographs of the kinds of class the studio runs, never the studio's own. They are taken
  // first from the photographs the hero does not use; a kind's own photograph goes to Highlights only when nothing else is left.
  const own = await ctx.studioPhoto(id), kindPics = kinds.map(k => PHOTOS[k]).filter(Boolean);
  const held = kinds.flatMap(k => MORE[k] || []).filter((u, k, all) => u !== own && all.indexOf(u) === k);
  const extra = [...held.filter(u => !kindPics.includes(u)), ...held.filter(u => kindPics.includes(u))].slice(0, 2);
  // The hero shows the studio's own photograph first, then a picture of each kind of class it runs that Highlights does not
  // show, so the picture control never brings up a photograph that is also under Highlights.
  const pics = [...(own ? [own] : []), ...kinds.map(PIC)].filter((u, k, all) => all.indexOf(u) === k && !extra.includes(u));
  if (!pics.length) pics.push(extra.shift() || PIC(kinds[0]));
  const pic = Math.max(0, Math.min(pics.length - 1, Number(query.pic || 0)));
  // What Highlights says: the rooms and the first amenities. Each line sits under a photograph while one is held; a studio
  // whose kinds have no further photograph shows the lines alone, not a drawing or a picture of another kind of class.
  const facts = [fmt.plural(s.rooms.length, 'room', 'rooms') + ': ' + s.rooms.join(', '), s.amenities.slice(0, 4).join(', ')];
  // The schedule shows one day at a time, as the product does, with the days on either side one click away.
  const allDays = [...new Set(s.upcoming.map(c => fmt.day(c.start, tz)))].sort(), day = allDays.includes(query.day) ? query.day : allDays[0], at = allDays.indexOf(day);
  const dayHref = d => '/studio/' + encodeURIComponent(id) + qs(query, {day:d === allDays[0] ? '' : d}) + '#schedule';
  const slots = [];
  for (const d of day ? [day] : []) {
    for (const c of s.upcoming.filter(c => fmt.day(c.start, tz) === d).sort((x, y) => Date.parse(x.start) - Date.parse(y.start))) slots.push(el('li', {class:'slot', 'data-id':c.class_instance_id},
      el('div', {class:'slot-time'}, el('strong', {}, fmt.timeZ(c.start, tz, home)), el('span', {}, fmt.mins(c.start, c.end))),
      el('div', {class:'slot-main'}, el('h3', {}, el('a', {href:'/class/' + encodeURIComponent(c.class_instance_id)}, c.title + (c.premium ? ' · Premium' : ''))),
        el('p', {class:'slot-sub ' + c.price.kind}, [price(c.price, a), c.instructor ? c.instructor.name : null, c.room, c.spots_left === 0 ? 'Full' : null].filter(Boolean).join(' · '))),
      el('div', {class:'slot-act'}, c.my_reservation_id ? el('a', {class:'badge ok', href:'/reservation/' + encodeURIComponent(c.my_reservation_id)}, 'Booked') : c.my_waitlist_entry_id ? el('a', {class:'badge', href:'/waitlist'}, 'On waitlist') : el('a', {class:'btn btn-outline btn-sm', href:'/class/' + encodeURIComponent(c.class_instance_id)}, c.spots_left === 0 ? 'Waitlist' : 'Reserve'))));
  }
  // The bars are the studio's own per-star counts (rating_breakdown, five integers that sum to review_count).
  const counts = s.rating_breakdown || [0, 0, 0, 0, 0], total = counts.reduce((k, x) => k + x, 0);
  const hist = [5, 4, 3, 2, 1].map(k => {const x = counts[k - 1]; const fill = el('span', {}); fill.style.width = (total ? Math.round(x / total * 100) : 0) + '%'; return el('div', {class:'hist-row', 'data-stars':String(k)}, el('span', {}, String(k)), el('span', {class:'hist-bar'}, fill), el('span', {class:'hist-n'}, fmt.num(x)));});
  return el('div', {class:'container studio-layout'},
    el('div', {class:'studio-main'},
      el('div', {class:'hero-pic'}, el('img', {src:pics[pic], alt:own && pic === 0 ? 'Photograph for ' + s.name : 'A class at ' + s.name, width:'624', height:'416'}),
        pics.length > 1 ? el('a', {class:'pic-next', href:'/studio/' + encodeURIComponent(id) + qs(query, {pic:(pic + 1) % pics.length}), 'aria-label':'Next picture'}, '›') : null),
      el('nav', {class:'tabs', 'aria-label':'Studio sections'}, el('a', {href:'#info', 'aria-current':'page'}, 'Info'), el('a', {href:'#schedule'}, 'Schedule'), el('a', {href:'#reviews'}, 'Reviews')),
      el('header', {class:'studio-head', id:'info'}, el('div', {}, el('h1', {}, s.name),
        el('div', {class:'rating'}, s.rating == null ? el('span', {class:'muted'}, 'No ratings yet') : [el('strong', {}, fmt.rating(s.rating)), el('span', {class:'star'}, ' ' + fmt.stars(s.rating) + ' '), el('span', {}, '(' + fmt.count(s) + ')')])),
        el('span', {class:'studio-mark', 'aria-hidden':'true'}, initials(s.name))),
      zoneNote(el, tz, home),
      el('p', {}, 'This studio offers ' + types.map(t => TYPE[t]).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' classes.' + (s.visited ? ' You have visited it this period.' : '')),
      el('p', {class:'desc'}, s.description),
      el('section', {class:'highlights'}, el('h2', {}, 'Highlights'),
        extra.length ? el('div', {class:'hl-grid'}, ...extra.map((u, k) => el('figure', {class:k ? 'hl-b' : 'hl-a'}, el('img', {src:u, alt:'', width:'296', height:'240'}), el('figcaption', {}, facts[k])))) : null,
        extra.length < facts.length ? el('ul', {class:'hl-facts'}, ...facts.slice(extra.length).map(t => el('li', {}, t))) : null),
      s.instructors.length ? el('section', {}, el('h2', {}, 'Instructors'), el('ul', {class:'instructors'}, ...s.instructors.map(i => el('li', {}, el('span', {class:'avatar avatar-xl', 'aria-hidden':'true'}, initials(i.name)), el('div', {}, el('strong', {}, i.name), el('p', {}, i.specialties.map(t => TYPE[t] || t).join(', '))))))) : null,
      el('section', {id:'schedule'}, el('h2', {}, 'Schedule'),
        day ? el('div', {class:'day-nav'}, at > 0 ? el('a', {class:'day-step', href:dayHref(allDays[at - 1]), 'aria-label':'Previous day'}, '‹') : el('span', {class:'day-step off', 'aria-hidden':'true'}, '‹'), el('strong', {class:'day-name'}, fmt.dayName(day)),
          at < allDays.length - 1 ? el('a', {class:'day-step', href:dayHref(allDays[at + 1]), 'aria-label':'Next day'}, '›') : el('span', {class:'day-step off', 'aria-hidden':'true'}, '›')) : null,
        el('p', {class:'muted'}, day ? 'Every class shows its price under your plan' + (tz !== home ? '; times are the studio\'s own (' + (ZONE_NAME[tz] || tz) + ')' : '') + '. Classes open for booking ' + (a ? a.settings.booking_horizon_days : 14) + ' days ahead.' : 'No classes scheduled.'),
        el('ul', {class:'slots'}, ...slots),
        day && at < allDays.length - 1 ? el('p', {class:'next-day'}, el('a', {class:'btn btn-outline', href:dayHref(allDays[at + 1])}, 'See next day')) : null),
      el('section', {id:'reviews'}, el('h2', {}, s.name + ' Reviews'),
        el('div', {class:'review-sum'}, el('div', {class:'rating-big'}, s.rating == null ? '—' : fmt.rating(s.rating), el('span', {class:'star'}, fmt.stars(s.rating)), el('span', {class:'muted'}, s.review_count ? fmt.count(s) + ' ratings' : 'no ratings yet')), el('div', {class:'hist'}, ...hist)),
        s.reviews.length ? reviewList(el, s, tz, 5) : el('p', {class:'muted'}, 'No member has reviewed this studio yet.'),
        mine.length ? el('div', {class:'my-ratings'}, el('h3', {}, 'Your ratings here'), el('ul', {class:'reviews'}, ...mine.slice(0, 3).map(r => el('li', {class:'review'}, el('strong', {}, r.class.title + (r.class.instructor_name ? ' with ' + r.class.instructor_name : '')), el('span', {class:'star'}, ' ' + fmt.stars(r.rating) + ' '), el('span', {class:'muted'}, fmt.date(r.class.start, tz)), r.review ? el('p', {}, r.review) : null)))) : null),
      s.amenities.length ? el('section', {}, el('h2', {}, 'Amenities'), el('ul', {class:'amenities'}, ...s.amenities.map(x => el('li', {}, x)))) : null,
      el('section', {}, el('h2', {}, 'How to get there'), el('p', {}, s.address + ' · ' + s.neighborhood + ', ' + s.city + ' · ' + distLine(s, a) + '.'))),
    el('aside', {class:'studio-side', 'aria-label':'Studio details'},
      el('div', {class:'map-small'}, smallMap(el, s), el('span', {class:'pin pin-center', 'aria-hidden':'true'})),
      el('ul', {class:'contact'},
        el('li', {}, el('span', {class:'ico', 'aria-hidden':'true'}, '⌖'), s.address + ' · ' + s.neighborhood),
        el('li', {}, el('span', {class:'ico', 'aria-hidden':'true'}, '↔'), distLine(s, a)),
        el('li', {}, el('span', {class:'ico', 'aria-hidden':'true'}, '✓'), s.visited ? 'Visited this period' : 'Not visited this period')),
      el('a', {class:'btn btn-primary btn-block', href:'/classes?' + new URLSearchParams({city:s.city, q:s.name})}, 'Find a class here')));
}

// ---- class page with the two-step reservation ----
async function classPage(ctx, id) {
  const {el, query} = ctx, a = ctx.account, home = tzOf(ctx);
  const x = (await ctx.call(T + 'classes.get', {id})).class, tz = (x.studio && x.studio.timezone) || home;
  const s = (await ctx.call(T + 'studios.get', {id:x.studio_id})).studio;
  const card = el('aside', {class:'book-card', 'aria-label':'Reserve'}), alert = el('p', {role:'alert', class:'form-error'}), panel = el('div', {});
  const refresh = () => ctx.navigate(location.pathname + location.search, {replace:true});
  add(card, el('h2', {}, price(x.price, a)),
    x.price.reason ? el('p', {class:'muted'}, 'Not available because ' + REASON[x.price.reason] + '.') : null,
    el('p', {}, x.spots_left === 0 ? 'This class is full.' : x.spots_left + ' of ' + x.capacity + (x.capacity === 1 ? ' spot left' : ' spots left')),
    el('p', {}, 'Cancel free until ' + fmt.dateTime(x.cancel_by, tz) + '.'),
    el('p', {class:'muted'}, x.visited_studio ? 'You have visited this studio this period.' : 'Your first visit at this studio this period.'));
  if (x.my_reservation_id) card.append(notice(el, 'ok', 'You are booked.', x.title + ' · ' + fmt.longDate(x.start, tz) + ' · ' + fmt.range(x.start, x.end, tz) + '.'), el('a', {class:'btn btn-outline', href:'/reservation/' + encodeURIComponent(x.my_reservation_id)}, 'See your reservation'));
  else if (x.my_waitlist_entry_id) card.append(notice(el, '', 'You are on the waitlist.', 'An offer arrives when a spot opens.'), el('a', {class:'btn btn-outline', href:'/waitlist'}, 'See your waitlist'));
  else if (x.price.kind === 'not_available') card.append(el('a', {class:'btn btn-outline', href:'/plan'}, 'Change your plan'));
  else if (x.status !== 'scheduled') card.append(notice(el, 'warn', 'This class was cancelled by the studio.', x.cancellation_reason ? 'Reason: ' + reasonText(x.cancellation_reason) + '.' : ''));
  else if (x.spots_left === 0) {
    if (ctx.has(T + 'waitlist.join')) {
      const join = el('button', {type:'button', class:'btn btn-primary', 'data-action':'waitlist'}, 'Join the waitlist');
      join.onclick = async () => {alert.textContent = ''; join.disabled = true; try {const r = await ctx.write(T + 'waitlist.join', {class_instance_id:x.id}); await ctx.navigate('/waitlist?joined=' + encodeURIComponent(r.id));} catch (e) {alert.textContent = e.message; join.disabled = false;}};
      card.append(join);
    } else card.append(notice(el, '', 'Joining a waitlist is withheld for this account and policy.'));
  } else if (ctx.has(T + 'reservations.preview')) {
    const reserve = el('button', {type:'button', class:'btn btn-primary', 'data-action':'reserve'}, 'Reserve');
    reserve.onclick = async () => {
      alert.textContent = ''; reserve.disabled = true;
      try {
        const pv = await ctx.write(T + 'reservations.preview', {class_instance_id:x.id});
        const confirm = el('button', {type:'button', class:'btn btn-primary', 'data-action':'confirm'}, 'Confirm reservation');
        confirm.onclick = async () => {alert.textContent = ''; confirm.disabled = true; try {const r = await ctx.write(T + 'reservations.confirm', {id:pv.id}); await ctx.navigate('/reservation/' + encodeURIComponent(r.id) + '?booked=1');} catch (e) {alert.textContent = e.message; confirm.disabled = false;}};
        panel.replaceChildren(el('div', {class:'preview', 'data-preview':pv.id}, el('h3', {}, 'Reserve this class?'),
          el('ul', {}, el('li', {}, price(pv.price, a) + (pv.price.kind === 'credits' ? ' are charged now' : '')), el('li', {}, 'Cancel free until ' + fmt.dateTime(pv.cancel_by, tz)), el('li', {}, pv.spots_left + ' spots left · this preview expires ' + fmt.time(pv.expires_at, tz))),
          pv.approval_required ? notice(el, '', 'Your confirmation in Cadence is required before the booking is made.') : null,
          ctx.has(T + 'reservations.confirm') ? confirm : notice(el, '', 'Confirming reservations is withheld for this account and policy.'),
          el('button', {type:'button', class:'btn btn-outline', onclick:() => refresh()}, 'Not now')));
      } catch (e) {alert.textContent = e.message; reserve.disabled = false;}
    };
    card.append(reserve);
  } else card.append(notice(el, '', 'Reserving is withheld for this account and policy.'));
  card.append(alert, panel);
  const more = s.upcoming.filter(c => c.class_instance_id !== x.id).slice(0, 4), teacher = x.instructor ? s.instructors.find(i => i.instructor_id === x.instructor.instructor_id) : null;
  return el('div', {class:'container studio-layout'},
    el('div', {class:'studio-main'},
      el('div', {class:'hero-pic'}, el('img', {src:(await ctx.studioPhoto(x.studio_id)) || PIC(x.type), alt:TYPE[x.type] || x.type, width:'624', height:'416'})),
      el('p', {class:'kicker'}, (TYPE[x.type] || x.type) + ' · ' + x.room + (x.premium ? ' · Premium' : '')),
      el('h1', {class:'class-title'}, x.title),
      el('p', {class:'when'}, fmt.longDate(x.start, tz) + ' · ' + fmt.range(x.start, x.end, tz) + (tz !== home ? ' ' + ZONE[tz] : '') + ' (' + fmt.mins(x.start, x.end) + ')'),
      zoneNote(el, tz, home),
      el('p', {}, el('a', {href:'/studio/' + encodeURIComponent(s.studio_id)}, s.name), ' · ' + s.neighborhood + ', ' + s.city + ' · ' + s.distance_km + ' km' + (x.instructor ? ' · with ' + x.instructor.name : '')),
      x.time_changed_from ? notice(el, 'warn', 'The studio moved this class.', 'It was scheduled for ' + fmt.dateTime(x.time_changed_from, tz) + '.') : null,
      el('dl', {class:'facts'},
        el('div', {}, el('dt', {}, 'Price under your plan'), el('dd', {}, price(x.price, a) + (x.premium && x.price.kind === 'credits' ? ' (premium)' : ''))),
        el('div', {}, el('dt', {}, 'Spots left'), el('dd', {}, x.spots_left + ' of ' + x.capacity)),
        el('div', {}, el('dt', {}, 'Cancel free until'), el('dd', {}, fmt.dateTime(x.cancel_by, tz))),
        el('div', {}, el('dt', {}, 'Studio rating'), el('dd', {}, s.rating != null ? fmt.rating(s.rating) + ' ★ (' + fmt.count(s) + ')' : 'No ratings yet'))),
      el('section', {}, el('h2', {}, 'What to expect'), el('p', {}, TYPE_ABOUT[x.type] || ''), el('p', {class:'muted'}, 'Bring: ' + (BRING[x.type] || 'water.') + ' ' + fmt.mins(x.start, x.end) + ' in ' + x.room + ' · up to ' + x.capacity + ' members.')),
      x.instructor ? el('section', {}, el('h2', {}, 'Your instructor'), el('div', {class:'instructor-line'}, el('span', {class:'avatar avatar-lg', 'aria-hidden':'true'}, initials(x.instructor.name)), el('div', {}, el('strong', {}, x.instructor.name), el('p', {}, 'Teaches ' + (teacher || {specialties:[x.type]}).specialties.map(t => TYPE[t] || t).join(' and ') + ' at ' + s.name + '.')))) : null,
      el('section', {}, el('h2', {}, 'About ' + s.name), el('p', {}, s.description), el('a', {href:'/studio/' + encodeURIComponent(s.studio_id)}, 'See the studio page')),
      el('section', {}, el('h2', {}, 'Where'), whereBlock(el, s, a)),
      el('section', {}, el('h2', {}, 'Reviews at ' + s.name), ratingSummary(el, s), reviewList(el, s, tz, 3), el('a', {href:'/studio/' + encodeURIComponent(s.studio_id) + '#reviews'}, 'All reviews on the studio page')),
      more.length ? el('section', {}, el('h2', {}, 'More at ' + s.name), el('ul', {class:'slots dated'}, ...more.map(c => classRow(el, c, a, tz)))) : null,
      el('section', {}, el('h2', {}, 'Cancellation'), el('p', {}, 'Cancel free up to ' + (a ? a.settings.late_cancel_hours : 12) + ' hours before the class. After that, an included class carries the ' + fmt.money(a ? a.settings.late_cancel_fee_cents : 1500) + ' late fee and a credit class forfeits its credits. If the studio moves the class, you can cancel without fee at any time before it starts.'))),
    card);
}

// ---- reservations ----
async function reservations(ctx) {
  const {el, query} = ctx, a = ctx.account, tz = tzOf(ctx);
  const list = (await ctx.call(T + 'reservations.list', {})).reservations, byId = new Map(list.map(r => [r.reservation_id, r]));
  const past = query.tab === 'past';
  // Past rows span the whole history (two years), so each carries its year, the list is paged and a year chip narrows it.
  let rows = past ? list.filter(r => !r.upcoming).slice().reverse() : list.filter(r => r.upcoming);
  const years = [...new Set(list.filter(r => !r.upcoming).map(r => fmt.day(r.class.start, tz).slice(0, 4)))].sort().reverse();
  if (past && query.year) rows = rows.filter(r => fmt.day(r.class.start, tz).startsWith(query.year));
  const pages = Math.max(1, Math.ceil(rows.length / RSV_PAGE)), page = Math.min(pages, Math.max(1, Number(query.page) || 1));
  const shown = past ? rows.slice((page - 1) * RSV_PAGE, page * RSV_PAGE) : rows;
  const overlapText = r => {const o = byId.get(r.conflict_with); return o ? 'Overlaps ' + o.class.title + ' at ' + fmt.time(o.class.start, tz) : 'Overlaps another reservation';};
  const items = await Promise.all(shown.map(async r => {const z = r.class.timezone || tz; return el('li', {class:'rsv-row', 'data-id':r.reservation_id},
    el('a', {href:'/reservation/' + encodeURIComponent(r.reservation_id), class:'thumb-link'}, await thumb(ctx, r.class.studio_id, 'thumb', r.class.type)),
    el('div', {class:'rsv-when'}, el('strong', {}, fmt.dateYear(r.class.start, z)), el('span', {}, fmt.range(r.class.start, r.class.end, z) + (z !== tz ? ' ' + ZONE[z] : ''))),
    el('div', {class:'rsv-main'}, el('h2', {}, el('a', {href:'/reservation/' + encodeURIComponent(r.reservation_id)}, r.class.title)), el('p', {}, r.class.studio_name + ' · ' + r.class.neighborhood + (r.class.instructor_name ? ' · ' + r.class.instructor_name : ''))),
    el('div', {class:'rsv-status'}, el('span', {class:'badge ' + (r.status === 'booked' || r.status === 'attended' ? 'ok' : r.status.includes('cancel') || r.status === 'no_show' ? 'warn' : '')}, STATUS[r.status] || r.status),
      r.time_changed && r.status === 'booked' ? el('span', {class:'badge warn'}, 'Time changed') : null, r.conflict ? el('span', {class:'badge warn'}, overlapText(r)) : null,
      el('span', {class:'muted'}, price(r.price, a) + (r.fee_cents ? ' · ' + fmt.money(r.fee_cents) + ' fee' : '') + (r.rating ? ' · rated ' + r.rating + '/5' : ''))),
    el('a', {class:'btn btn-outline btn-sm', href:'/reservation/' + encodeURIComponent(r.reservation_id)}, r.status === 'booked' ? 'Manage' : 'Details'));}));
  const pageHref = n => '/reservations' + qs(query, {tab:'past', page:n === 1 ? '' : n});
  const pager = past && rows.length > RSV_PAGE ? el('nav', {class:'pager', 'aria-label':'Pages'}, page > 1 ? el('a', {href:pageHref(page - 1)}, '‹ Previous') : null,
    el('span', {}, fmt.plural(rows.length, 'reservation', 'reservations') + ' · page ' + page + ' of ' + pages), page < pages ? el('a', {href:pageHref(page + 1)}, 'Next page ›') : null) : null;
  const yearChip = past && years.length > 1 ? el('form', {class:'chips rsv-filter', action:'/reservations', 'data-navigate':'1', 'data-auto':'1'}, el('input', {type:'hidden', name:'tab', value:'past'}),
    chipSelect(el, 'year', 'All years', query.year || '', years.map(y => [y, y]))) : null;
  return el('div', {class:'container narrow'},
    el('h1', {class:'page-title'}, 'Your reservations'),
    el('nav', {class:'tabs', 'aria-label':'Reservation lists'}, el('a', {href:'/reservations', 'aria-current':past ? false : 'page'}, 'Upcoming'), el('a', {href:'/reservations?tab=past', 'aria-current':past ? 'page' : false}, 'Past and cancelled')),
    yearChip,
    el('ul', {class:'rsv-list'}, ...(items.length ? items : [el('li', {class:'empty'}, past ? (query.year ? 'No reservations in ' + query.year + '.' : 'Nothing here yet.') : 'Nothing booked. Find a class to reserve.')])),
    pager);
}

async function reservation(ctx, id) {
  const {el, query} = ctx, a = ctx.account, home = tzOf(ctx);
  const r = (await ctx.call(T + 'reservations.get', {id})).reservation, tz = r.class.timezone || home;
  const x = (await ctx.call(T + 'classes.get', {id:r.class_instance_id})).class;
  const s = (await ctx.call(T + 'studios.get', {id:r.class.studio_id})).studio;
  const other = r.conflict ? (await ctx.call(T + 'reservations.get', {id:r.conflict_with})).reservation : null;
  const card = el('aside', {class:'book-card', 'aria-label':'Manage'}), alert = el('p', {role:'alert', class:'form-error'}), panel = el('div', {});
  const go = q => ctx.navigate('/reservation/' + encodeURIComponent(id) + q);
  let moved = null; if (query.moved && query.moved !== '1') {try {moved = (await ctx.call(T + 'reservations.get', {id:query.moved})).reservation;} catch {moved = null;}}
  const banner = query.moved ? notice(el, 'ok', 'Moved.', 'Your reservation now holds this class' + (moved ? '; your earlier booking, ' + moved.class.title + ' on ' + fmt.dateTime(moved.class.start, tz) + ', is marked Rescheduled.' : '.')) : query.booked ? notice(el, 'ok', 'Booked.', price(r.price, a) + '; cancel free until ' + fmt.dateTime(r.cancel_by, tz) + '.')
    : query.cancelled ? notice(el, 'ok', r.status === 'late_cancelled' ? 'Late cancellation recorded.' : 'Cancelled.', r.fee_cents ? fmt.money(r.fee_cents) + ' late fee charged to your card on file.' : r.status === 'late_cancelled' ? 'Your credits were forfeited.' : r.credits_charged && r.status === 'cancelled' ? fmt.credits(r.credits_charged) + ' returned.' : 'Nothing was charged.')
    : query.checked_in ? notice(el, 'ok', 'Checked in.', 'Enjoy the class.') : query.rated ? notice(el, 'ok', 'Thanks, your rating was saved.') : null;
  card.append(el('h2', {}, STATUS[r.status] || r.status));
  if (r.status === 'booked') {
    card.append(el('p', {}, r.time_changed ? 'The studio moved this class, so cancelling carries no fee and forfeits no credits at any time before it starts.' : r.would_be_late ? 'The free cancellation window closed at ' + fmt.dateTime(r.cancel_by, tz) + '. Cancelling now ' + (r.credits_charged ? 'forfeits ' + fmt.credits(r.credits_charged) : 'charges the ' + fmt.money(a.settings.late_cancel_fee_cents) + ' late fee') + '.' : 'Cancel free until ' + fmt.dateTime(r.cancel_by, tz) + '.'));
    if (r.can_check_in && ctx.has(T + 'reservations.checkin')) {
      const b = el('button', {type:'button', class:'btn btn-primary', 'data-action':'checkin'}, 'Check in');
      b.onclick = async () => {alert.textContent = ''; b.disabled = true; try {await ctx.write(T + 'reservations.checkin', {id}); await go('?checked_in=1');} catch (e) {alert.textContent = e.message; b.disabled = false;}};
      card.append(b);
    }
    if (ctx.has(T + 'reservations.cancel')) {
      const cancel = el('button', {type:'button', class:'btn btn-outline', 'data-action':'cancel'}, r.would_be_late ? 'Cancel (late fee applies)' : 'Cancel reservation');
      cancel.onclick = async () => {
        alert.textContent = ''; cancel.disabled = true;
        try {
          let pv = null;
          if (r.would_be_late) pv = await ctx.write(T + 'reservations.cancel_preview', {id});
          const confirm = el('button', {type:'button', class:'btn btn-primary', 'data-action':'confirm-cancel'}, pv ? 'Confirm late cancellation' : 'Confirm cancellation');
          confirm.onclick = async () => {alert.textContent = ''; confirm.disabled = true; try {await ctx.write(T + 'reservations.cancel', pv ? {id, preview_id:pv.id} : {id}); await go('?cancelled=1');} catch (e) {alert.textContent = e.message; confirm.disabled = false;}};
          panel.replaceChildren(el('div', {class:'preview', 'data-preview':pv ? pv.id : 'free'}, el('h3', {}, 'Cancel ' + r.class.title + '?'),
            pv ? el('ul', {}, el('li', {}, pv.fee_cents ? 'Late fee: ' + fmt.money(pv.fee_cents) + ' to your card on file' : 'Credits forfeited: ' + fmt.credits(r.credits_charged)), el('li', {}, 'The free window closed at ' + fmt.dateTime(pv.cancel_by, tz)), el('li', {}, 'This preview expires ' + fmt.time(pv.expires_at, tz)))
              : el('ul', {}, el('li', {}, r.time_changed ? 'No fee: the studio moved this class.' : 'You are inside the free window.'), el('li', {}, r.credits_charged ? fmt.credits(r.credits_charged) + ' will be returned.' : 'Nothing is charged.')),
            pv && pv.approval_required ? notice(el, '', 'Your confirmation in Cadence is required before a late cancellation.') : null,
            confirm, el('button', {type:'button', class:'btn btn-outline', onclick:() => go('')}, 'Keep the reservation')));
        } catch (e) {alert.textContent = e.message; cancel.disabled = false;}
      };
      card.append(cancel);
    }
    // Reschedule: the same studio's other open classes in the booking window at the same price under the plan, from classes.search.
    if (r.upcoming && ctx.has(T + 'reservations.reschedule')) {
      const move = el('button', {type:'button', class:'btn btn-outline', 'data-action':'reschedule'}, 'Move to another time');
      move.onclick = async () => {
        alert.textContent = ''; move.disabled = true;
        try {
          const options = (await ctx.call(T + 'classes.search', {studio_id:r.class.studio_id, moving_reservation_id:id})).classes.filter(c => c.class_instance_id !== r.class_instance_id && c.price.kind === r.price.kind && c.price.credits === r.price.credits && !c.my_reservation_id).slice(0, 8);
          const rows = options.map(c => {
            const b = el('button', {type:'button', class:'btn btn-primary btn-sm', 'data-action':'move', 'data-class':c.class_instance_id}, 'Move here');
            b.onclick = async () => {alert.textContent = ''; b.disabled = true; try {const out = await ctx.write(T + 'reservations.reschedule', {id, class_instance_id:c.class_instance_id}); await ctx.navigate('/reservation/' + encodeURIComponent(out.id) + '?moved=' + encodeURIComponent(id));} catch (e) {alert.textContent = e.message; b.disabled = false;}};
            return el('li', {class:'move-option', 'data-id':c.class_instance_id}, el('div', {}, el('strong', {}, fmt.dateYear(c.start, tz) + ' · ' + fmt.range(c.start, c.end, tz)), el('span', {class:'muted'}, c.title + (c.instructor ? ' · ' + c.instructor.name : '') + ' · ' + c.spots_left + ' spots')), b);
          });
          panel.replaceChildren(el('div', {class:'preview', 'data-preview':'move'}, el('h3', {}, 'Move ' + r.class.title + '?'),
            el('p', {class:'muted'}, options.length ? 'Open classes at ' + r.class.studio_name + ' in the booking window at the same price under your plan (' + price(r.price, a) + '). Your credits move with the reservation.' : 'No other open class at ' + r.class.studio_name + ' in the booking window has the same price under your plan; cancel and book instead.'),
            options.length ? el('ul', {class:'move-list'}, ...rows) : null,
            el('button', {type:'button', class:'btn btn-outline', onclick:() => go('')}, 'Keep this time')));
        } catch (e) {alert.textContent = e.message; move.disabled = false;}
      };
      card.append(move);
    }
  }
  if (r.status === 'attended' && r.rating == null && ctx.has(T + 'reservations.rate')) {
    const select = el('select', {'data-field':'rating', 'aria-label':'Rating'}, ...[5, 4, 3, 2, 1].map(n => el('option', {value:n}, n + ' of 5'))), review = el('textarea', {'data-field':'review', rows:'3', placeholder:'Review (optional)', 'aria-label':'Review'});
    const b = el('button', {type:'button', class:'btn btn-primary', 'data-action':'rate'}, 'Save rating');
    b.onclick = async () => {alert.textContent = ''; b.disabled = true; try {await ctx.write(T + 'reservations.rate', {id, rating:Number(select.value), review:review.value.trim()}); await go('?rated=1');} catch (e) {alert.textContent = e.message; b.disabled = false;}};
    card.append(el('p', {}, 'How was it?'), select, review, b);
  }
  if (r.status === 'attended' && r.rating != null) card.append(el('p', {}, 'You rated this class ' + r.rating + ' of 5.' + (r.review ? ' “' + r.review + '”' : '')));
  if (r.status === 'cancelled_by_studio') card.append(el('p', {}, 'The studio cancelled this class' + (r.cancellation_reason ? ' because ' + reasonText(r.cancellation_reason) + '.' : '.')), el('a', {class:'btn btn-primary', href:'/classes?q=' + encodeURIComponent(r.class.studio_name)}, 'Find a replacement'));
  card.append(alert, panel, el('a', {class:'btn btn-outline', href:'/reservations'}, 'All reservations'));
  return el('div', {class:'container studio-layout'},
    el('div', {class:'studio-main'}, banner,
      el('div', {class:'hero-pic'}, el('img', {src:(await ctx.studioPhoto(x.studio_id)) || PIC(x.type), alt:TYPE[x.type] || x.type, width:'624', height:'416'})),
      el('p', {class:'kicker'}, (TYPE[x.type] || x.type) + ' · booked ' + fmt.dateYear(r.booked_at, tz)),
      el('h1', {class:'class-title'}, r.class.title),
      el('p', {class:'when'}, fmt.longDate(r.class.start, tz) + ' · ' + fmt.range(r.class.start, r.class.end, tz) + (tz !== home ? ' ' + ZONE[tz] : '')),
      zoneNote(el, tz, home),
      el('p', {}, el('a', {href:'/studio/' + encodeURIComponent(r.class.studio_id)}, r.class.studio_name), ' · ' + r.class.neighborhood + ', ' + r.class.city + (r.class.instructor_name ? ' · with ' + r.class.instructor_name : '')),
      r.time_changed ? notice(el, 'warn', 'Time changed by the studio.', 'This class now starts at ' + fmt.dateTime(r.class.start, tz) + '. Cancelling carries no fee at any time before it starts.') : null,
      other ? notice(el, 'warn', 'This reservation overlaps ' + other.class.title + ' at ' + other.class.studio_name + '.', fmt.range(other.class.start, other.class.end, tz) + '; one of the two will have to go.') : null,
      el('dl', {class:'facts'},
        el('div', {}, el('dt', {}, 'Price'), el('dd', {}, price(r.price, a))), el('div', {}, el('dt', {}, 'Credits charged'), el('dd', {}, String(r.credits_charged))),
        el('div', {}, el('dt', {}, 'Cancel free until'), el('dd', {}, fmt.dateTime(r.cancel_by, tz))), el('div', {}, el('dt', {}, 'Late fee'), el('dd', {}, r.fee_cents ? fmt.money(r.fee_cents) : 'None')),
        el('div', {}, el('dt', {}, 'Checked in'), el('dd', {}, r.checked_in_at ? fmt.dateTime(r.checked_in_at, tz) : '—')), el('div', {}, el('dt', {}, 'Rating'), el('dd', {}, r.rating ? r.rating + ' of 5' : '—'))),
      el('section', {}, el('h2', {}, 'What to expect'), el('p', {}, TYPE_ABOUT[x.type] || ''), el('p', {class:'muted'}, 'Bring: ' + (BRING[x.type] || 'water.') + ' ' + fmt.mins(r.class.start, r.class.end) + ' in ' + x.room + '.')),
      el('section', {}, el('h2', {}, 'Where'), whereBlock(el, s, a)),
      el('section', {}, el('h2', {}, 'History'), el('ol', {class:'history'}, ...r.history.map(h => el('li', {}, el('time', {}, fmt.dateTime(h.at, tz)), ' ', el('strong', {}, h.action.replace(/_/g, ' ')), h.detail ? ' — ' + h.detail : ''))))),
    card);
}

// ---- waitlist ----
async function waitlist(ctx) {
  const {el, query} = ctx, a = ctx.account, tz = tzOf(ctx);
  const entries = (await ctx.call(T + 'waitlist.list', {})).entries;
  const full = (await ctx.call(T + 'classes.search', {include_full:true, include_premium:true})).classes.filter(c => c.spots_left === 0 && !c.my_waitlist_entry_id && !c.my_reservation_id && c.price.kind !== 'not_available').sort((x, y) => Date.parse(x.start) - Date.parse(y.start)).slice(0, 8);
  const joined = query.joined ? entries.find(e => e.id === query.joined || e.waitlist_entry_id === query.joined) : null;
  const banner = query.joined ? notice(el, 'ok', 'You joined the waitlist.', (joined ? joined.class.title + ' on ' + fmt.dateTime(joined.class.start, tz) + (joined.position ? ', position ' + joined.position : '') + '. ' : '') + 'An offer arrives when a spot opens.') : query.done ? notice(el, 'ok', {accepted:'Offer accepted and booked.', declined:'Offer declined.', left:'You left the waitlist.'}[query.done] || 'Done.') : null;
  const rows = await Promise.all(entries.map(async e => {
    const alert = el('p', {role:'alert', class:'form-error'}), acts = el('div', {class:'rsv-status'}), z = e.class.timezone || tz;
    const act = (label, tool, done, primary) => {
      if (!ctx.has(tool)) return null;
      const b = el('button', {type:'button', class:'btn btn-sm ' + (primary ? 'btn-primary' : 'btn-outline'), 'data-action':done}, label);
      b.onclick = async () => {alert.textContent = ''; b.disabled = true; try {const out = await ctx.write(tool, {id:e.id}); await ctx.navigate(out.reservation_id ? '/reservation/' + encodeURIComponent(out.reservation_id) + '?booked=1' : '/waitlist?done=' + done);} catch (err) {alert.textContent = err.message; b.disabled = false;}};
      return b;
    };
    if (e.status === 'offered') add(acts, act('Accept offer', T + 'waitlist.accept', 'accepted', true), act('Decline', T + 'waitlist.decline', 'declined'));
    if (['waiting', 'offered'].includes(e.status)) add(acts, act('Leave waitlist', T + 'waitlist.leave', 'left'));
    return el('li', {class:'rsv-row', 'data-id':e.waitlist_entry_id},
      el('a', {href:'/class/' + encodeURIComponent(e.class_instance_id), class:'thumb-link'}, await thumb(ctx, e.class.studio_id, 'thumb', e.class.type)),
      el('div', {class:'rsv-when'}, el('strong', {}, fmt.date(e.class.start, z)), el('span', {}, fmt.range(e.class.start, e.class.end, z) + (z !== tz ? ' ' + ZONE[z] : ''))),
      el('div', {class:'rsv-main'}, el('h2', {}, el('a', {href:'/class/' + encodeURIComponent(e.class_instance_id)}, e.class.title)), el('p', {}, e.class.studio_name + ' · ' + e.class.neighborhood + (e.class.instructor_name ? ' · ' + e.class.instructor_name : '')),
        el('p', {}, el('span', {class:'badge ' + (e.status === 'offered' ? 'ok' : '')}, e.status === 'offered' ? 'Offer until ' + fmt.dateTime(e.offer.offer_expires_at, tz) : (STATUS[e.status] || e.status) + (e.position ? ' · position ' + e.position : ''))), e.reservation_id ? el('p', {}, el('a', {href:'/reservation/' + encodeURIComponent(e.reservation_id)}, 'See your reservation')) : null, alert),
      acts, el('span', {}));
  }));
  return el('div', {class:'container narrow'}, banner, el('h1', {class:'page-title'}, 'Your waitlist'),
    el('p', {class:'muted'}, 'Join a full class from its page; when a spot opens you receive an offer to accept before it passes to the next member.'),
    el('ul', {class:'rsv-list'}, ...(rows.length ? rows : [el('li', {class:'empty'}, 'No waitlist entries.')])),
    el('section', {class:'full-classes'}, el('h2', {}, 'Full classes you can join'), el('p', {class:'muted'}, 'Popular classes in the next two weeks with no spot left. Join from the class page and you are offered the next spot that opens.'),
      el('ul', {class:'slots dated'}, ...(full.length ? full.map(c => classRow(el, c, a, tz)) : [el('li', {class:'empty'}, 'No full classes right now.')]))),
    el('section', {}, el('h2', {}, 'How offers work'), el('ul', {class:'bullets'}, el('li', {}, 'You can wait on several classes at once; a place on one never blocks another.'), el('li', {}, 'An offer holds the spot for you until the time shown; accept it to book, decline it to pass it on.'), el('li', {}, 'An unanswered offer passes to the next member and your entry ends.'), el('li', {}, 'Leaving a waitlist costs nothing.'))));
}

// ---- plan ----
async function plan(ctx) {
  const {el, query} = ctx, a = ctx.account, tz = tzOf(ctx);
  const [{plan:p, plans:catalog, receipts}, methods] = await Promise.all([ctx.call(T + 'plan.get', {}), ctx.call(T + 'payment_methods.list', {}).then(r => r.payment_methods)]);
  // The plan cards are the catalogue the App returns, so names, prices and periods are the fixture's own.
  const plans = catalog.map(pl => [pl.plan_id, pl.name, pl.price_cents, pl.kind === 'trial' ? pl.period_days + ' days' : pl.period_days === 30 ? 'mo' : pl.period_days + ' days', pl.kind]);
  const trialId = (catalog.find(pl => pl.kind === 'trial') || {}).plan_id;
  const dateOf = d => fmt.date(d + 'T12:00:00', 'UTC');
  const banner = query.changed ? notice(el, 'ok', 'Plan change scheduled.', 'It takes effect on ' + dateOf(p.pending_change ? p.pending_change.effective_on : p.renewal_date) + '.') : query.cancelled ? notice(el, 'ok', 'Cancellation scheduled.', 'Your plan ends on ' + dateOf(p.pending_change ? p.pending_change.effective_on : p.renewal_date) + '.') : null;
  const sub = p.status === 'trial' ? 'Your trial ends ' + dateOf(p.trial_end) + ' (' + p.trial_days_left + ' days left). ' + (p.renews_to ? 'It renews into ' + p.renews_to.name + ' at ' + fmt.money(p.renews_to.price_cents) + ' unless you cancel before then.' : 'It does not renew.')
    : p.status === 'cancel_at_period_end' || p.status === 'cancelled' ? 'Your plan ends on ' + dateOf(p.renewal_date) + '.' : fmt.credits(p.credits_remaining) + ' of ' + p.credits_per_period + ' left until ' + dateOf(p.renewal_date) + ', when ' + fmt.money(p.price_cents) + ' renews it.';
  const flow = el('div', {class:'plan-flow'}), alert = el('p', {role:'alert', class:'form-error'}), panel = el('div', {});
  // The plans sit in a carousel, as on the product: the arrows, the dots and a click on a card move it from plan to plan, and
  // the plan it rests on is the one the Switch to control previews, when this plan can change to it. An arrow is disabled at
  // its end of the row. The cards are the catalogue the App returns; the carousel adds no plan and changes no figure.
  let at = 0, switchTo = null;
  const show = k => {
    at = Math.max(0, Math.min(plans.length - 1, k));
    cards.forEach((c, i) => c.classList.toggle('picked', i === at));
    dots.forEach((d, i) => i === at ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
    prev.disabled = at === 0; next.disabled = at === plans.length - 1; prev.title = prev.disabled ? 'This is the first plan' : ''; next.title = next.disabled ? 'This is the last plan' : '';
    if (switchTo && [...switchTo.options].some(o => o.value === plans[at][0])) switchTo.value = plans[at][0];
  };
  const cards = plans.map(([id, name, cents, per], k) => el('article', {class:'plan-card' + (id === p.id ? ' current' : ''), 'data-plan':id, onclick:() => show(k)}, el('h3', {}, name),
    el('div', {class:'price'}, fmt.money(cents).replace('.00', ''), el('small', {}, '/' + per)),
    id === p.id ? el('span', {class:'tag'}, 'CURRENT') : p.pending_change && p.pending_change.plan_id === id ? el('span', {class:'tag'}, 'SCHEDULED') : p.renews_to && p.renews_to.plan_id === id ? el('span', {class:'tag'}, 'RENEWS INTO') : null));
  const dots = plans.map(([, name], k) => el('button', {type:'button', class:'car-dot', 'aria-label':name, onclick:() => show(k)}));
  const prev = el('button', {type:'button', class:'car-arrow car-prev', 'aria-label':'Previous plan', onclick:() => show(at - 1)}, '‹'), next = el('button', {type:'button', class:'car-arrow car-next', 'aria-label':'Next plan', onclick:() => show(at + 1)}, '›');
  if (ctx.has(T + 'plan.preview') && !p.pending_change && p.status !== 'cancelled') {
    const select = el('select', {'data-field':'plan_id', 'aria-label':'Switch to'}, ...plans.filter(([id]) => id !== p.id && id !== trialId).map(([id, name, cents]) => el('option', {value:id}, name + ' · ' + fmt.money(cents) + ' / 30 days')));
    switchTo = select; select.addEventListener('change', () => show(plans.findIndex(([id]) => id === select.value)));
    const prepare = action => async () => {
      alert.textContent = ''; panel.replaceChildren();
      try {
        const pv = await ctx.write(T + 'plan.preview', action === 'change' ? {action, plan_id:select.value} : {action});
        const tool = T + (action === 'change' ? 'plan.change' : 'plan.cancel');
        const confirm = el('button', {type:'button', class:'btn btn-primary', 'data-action':'confirm-' + action}, action === 'change' ? 'Confirm plan change' : 'Confirm cancellation');
        confirm.onclick = async () => {alert.textContent = ''; confirm.disabled = true; try {await ctx.write(tool, {id:pv.id}); await ctx.navigate('/plan?' + (action === 'change' ? 'changed=1' : 'cancelled=1'));} catch (e) {alert.textContent = e.message; confirm.disabled = false;}};
        panel.replaceChildren(el('div', {class:'preview', 'data-preview':pv.id}, el('h3', {}, action === 'change' ? 'Switch to ' + plans.find(([id]) => id === pv.plan_id)[1] + '?' : 'Cancel your plan?'), el('p', {}, pv.note),
          el('ul', {}, el('li', {}, 'Effective on ' + dateOf(pv.effective_on)), el('li', {}, 'Charge then: ' + fmt.money(pv.charge_cents) + ' · credit change ' + (pv.credit_change >= 0 ? '+' : '') + pv.credit_change), el('li', {}, 'This preview expires ' + fmt.time(pv.expires_at, tz))),
          pv.approval_required ? notice(el, '', 'Your confirmation in Cadence is required before the change is made.') : null,
          ctx.has(tool) ? confirm : notice(el, '', (action === 'change' ? 'Changing' : 'Cancelling') + ' the plan is withheld for this account and policy; the preview above is as far as this session can go.'),
          el('button', {type:'button', class:'btn btn-outline', onclick:() => ctx.navigate('/plan')}, 'Keep my plan')));
      } catch (e) {alert.textContent = e.message;}
    };
    flow.append(el('div', {class:'row'}, el('label', {for:'switch-to'}, 'Switch to'), Object.assign(select, {id:'switch-to'}), el('button', {type:'button', class:'btn btn-outline', 'data-action':'preview-change', onclick:prepare('change')}, 'Preview plan change')),
      el('div', {class:'row'}, el('button', {type:'button', class:'btn btn-outline btn-sm', 'data-action':'preview-cancel', onclick:prepare('cancel')}, 'Preview cancellation')), alert, panel);
  } else if (p.pending_change) flow.append(notice(el, '', 'A change is already scheduled.', (p.pending_change.action === 'cancel' ? 'Your plan ends on ' : 'Switch to ' + (plans.find(([id]) => id === p.pending_change.plan_id) || [])[1] + ' on ') + dateOf(p.pending_change.effective_on) + '.'));
  else if (!ctx.has(T + 'plan.preview')) flow.append(notice(el, '', 'Plan changes are withheld for this account and policy.'));
  // The carousel starts on the plan the Switch to control names, else on a scheduled change, else on the member's own plan.
  show(Math.max(0, plans.findIndex(([id]) => id === (switchTo && switchTo.value ? switchTo.value : p.pending_change && p.pending_change.plan_id ? p.pending_change.plan_id : p.id))));
  const method = methods.find(m => m.is_default) || methods[0];
  const faq = (q, ...body) => el('li', {class:'faq-row'}, el('details', {}, el('summary', {}, q), ...body));
  return el('div', {}, banner,
    el('section', {class:'plan-hero'}, el('h1', {}, p.name), el('p', {}, sub), el('a', {class:'btn btn-dark', href:'#plans'}, 'Manage your plan')),
    el('section', {class:'plans-section', id:'plans'}, el('h2', {}, 'Available plans'), el('p', {}, 'Learn how credits work ', el('a', {href:'/how-it-works#credits'}, 'here'), '.'),
      el('div', {class:'plan-carousel'}, prev, el('div', {class:'plan-cards'}, ...cards), next),
      el('div', {class:'car-dots'}, ...dots),
      el('p', {}, 'I’m in ', el('strong', {}, a.member.home_neighborhood + ', ' + a.member.home_city), ' (', el('a', {href:'/search'}, 'studios near me'), ')'),
      flow,
      el('ul', {class:'features'}, ...p.rules.map(r => el('li', {}, r)))),
    el('section', {class:'billing'}, el('h2', {class:'visually-hidden'}, 'Billing'), el('p', {}, method ? 'Payment method on file: ' + method.brand + ' ending ' + method.last4 + (method.status === 'declined' ? ' (declined)' : '') + '.' : 'No payment method on file.'),
      el('p', {}, p.renews_to ? 'Next charge: ' + fmt.money(p.renews_to.price_cents) + ' on ' + dateOf(p.renewal_date) + '.' : p.status === 'credits' || p.kind === 'credits' ? 'Next charge: ' + fmt.money(p.price_cents) + ' on ' + dateOf(p.renewal_date) + '.' : 'No charge scheduled.')),
    el('section', {class:'faq container-wide', id:'faq'}, el('h2', {}, 'Frequently asked questions'), el('ul', {},
      faq('What does my trial include?', el('p', {}, 'Your first visit at each studio during the trial is included. Premium classes and sauna sessions are not, and a second visit at the same studio needs a credit plan. Unless you cancel before ' + dateOf(p.trial_end || p.renewal_date) + ', the trial renews into 18 Credits at $49.00.')),
      faq('How do credits work?', el('p', {}, 'A credit plan pays each class with credits: 18 or 38 every 30 days, premium classes cost more, and unused credits do not roll over. Every class shows its credit cost under your plan before you reserve.')),
      faq('What happens if I cancel a reservation late?', el('p', {}, 'Cancel free up to ' + a.settings.late_cancel_hours + ' hours before the class. After that an included class carries a ' + fmt.money(a.settings.late_cancel_fee_cents) + ' late fee and a credit class forfeits its credits. If the studio moved the class, you can cancel without fee at any time before it starts.')),
      faq('What happens if I miss a class?', el('p', {}, 'Check in from ' + a.settings.checkin_opens_minutes + ' minutes before the start until the class ends. A booked class without a check-in is recorded as a no-show once it has ended; credits are not returned.')),
      faq('How do I change or cancel my plan?', el('p', {}, 'Preview a change or a cancellation under Available plans, then confirm it. Changes take effect at the renewal date; you keep your access until then.')),
      faq('Recent receipts', el('ul', {}, ...receipts.slice().reverse().slice(0, 5).map(r => el('li', {}, fmt.dateYear(r.at, tz) + ' · ' + fmt.money(r.amount_cents) + ' · ' + r.description)))))));
}

// ---- account ----
async function account(ctx) {
  const {el} = ctx, a = ctx.account, tz = tzOf(ctx);
  const [{plan:p, receipts}, methods] = await Promise.all([ctx.call(T + 'plan.get', {}), ctx.call(T + 'payment_methods.list', {}).then(r => r.payment_methods)]);
  const dateOf = d => fmt.dateYear(d + 'T12:00:00', 'UTC');
  const row = (k, v) => el('div', {class:'acct-row'}, el('dt', {}, k), el('dd', {}, v));
  const planLine = p.status === 'trial' ? p.name + ' · ends ' + dateOf(p.trial_end) + ' (' + p.trial_days_left + ' days left)' : p.status === 'cancelled' ? p.name + ' · ended ' + dateOf(p.renewal_date) : p.status === 'cancel_at_period_end' ? p.name + ' · ends ' + dateOf(p.renewal_date) : p.name + ' · ' + fmt.credits(p.credits_remaining) + ' of ' + p.credits_per_period + ' left · renews ' + dateOf(p.renewal_date);
  const byYear = new Map();
  for (const r of receipts.slice().sort((x, y) => y.at.localeCompare(x.at))) {const y = fmt.day(r.at, tz).slice(0, 4); if (!byYear.has(y)) byYear.set(y, []); byYear.get(y).push(r);}
  return el('div', {class:'container narrow account'},
    el('h1', {class:'page-title'}, 'Account'),
    el('section', {class:'acct-card', id:'profile'}, el('h2', {}, 'Profile'), el('dl', {}, row('Name', a.member.name), row('Email', a.member.email), row('Home', a.member.home_neighborhood + ', ' + a.member.home_city), row('Time zone', ZONE_NAME[a.settings.timezone] || a.settings.timezone))),
    el('section', {class:'acct-card', id:'membership'}, el('h2', {}, 'Membership'), el('dl', {}, row('Plan', planLine), row('Status', {trial:'Free trial', active:'Active', cancel_at_period_end:'Cancellation scheduled', cancelled:'Cancelled'}[p.status] || p.status),
      row('What renews', p.renews_to ? p.renews_to.name + ' at ' + fmt.money(p.renews_to.price_cents) : 'Nothing'), row('Upcoming reservations', String(a.summary.upcoming_reservations)), row('Waitlist places', String(a.summary.waitlist_entries))),
      el('a', {class:'btn btn-outline btn-sm', href:'/plan'}, 'Manage your plan')),
    el('section', {class:'acct-card', id:'payment'}, el('h2', {}, 'Payment methods'), methods.length ? el('ul', {class:'methods'}, ...methods.map(m => el('li', {'data-id':m.id}, el('strong', {}, m.brand + ' ending ' + m.last4), m.is_default ? el('span', {class:'badge ok'}, 'Default') : null, m.status === 'declined' ? el('span', {class:'badge warn'}, 'Declined') : null))) : el('p', {class:'muted'}, 'No payment method on file.')),
    el('section', {class:'acct-card', id:'receipts'}, el('h2', {}, 'Receipts'), ...(receipts.length ? [...byYear].map(([y, list]) => el('div', {class:'receipt-year'}, el('h3', {}, y),
      el('table', {class:'receipts'}, el('thead', {}, el('tr', {}, el('th', {}, 'Date'), el('th', {}, 'Description'), el('th', {class:'num'}, 'Amount'))), el('tbody', {}, ...list.map(r => el('tr', {'data-id':r.receipt_id}, el('td', {}, fmt.dateYear(r.at, tz)), el('td', {}, r.description), el('td', {class:'num'}, fmt.money(r.amount_cents)))))))) : [el('p', {class:'muted'}, 'No receipts yet.')])),
    el('section', {class:'acct-card', id:'settings'}, el('h2', {}, 'Settings'), el('dl', {}, row('Free cancellation window', a.settings.late_cancel_hours + ' hours before the class'), row('Late cancellation fee', fmt.money(a.settings.late_cancel_fee_cents) + ' for an included class; a credit class forfeits its credits'),
      row('Check-in opens', a.settings.checkin_opens_minutes + ' minutes before the start'), row('Booking window', a.settings.booking_horizon_days + ' days ahead'), row('Confirm before charges', a.settings.require_user_confirmation ? 'On: credit charges and late fees wait for your confirmation' : 'Off'))));
}

// ---- how it works ----
function howItWorks(ctx) {
  const {el} = ctx, a = ctx.account;
  const step = (pic, id, title, ...text) => el('article', {class:'step', id}, el('img', {src:PIC(pic), alt:'', width:'238', height:'140'}), el('h3', {}, title), ...text.map(x => typeof x === 'string' ? el('p', {}, x) : x));
  return el('div', {},
    el('section', {class:'hiw-hero'}, el('h1', {}, 'How Cadence works'), el('p', {}, 'One plan, studios in six cities, and every class priced under your plan before you reserve it.'), el('a', {class:'btn btn-primary', href:'/plan'}, 'See your plan')),
    el('section', {class:'hiw', id:'members'}, el('p', {class:'kicker'}, 'How it works for members'), el('h2', {}, 'One membership, every studio in town'),
      el('p', {class:'intro'}, 'Strength, HIIT, yoga, pilates, cycling, barre, boxing, dance, meditation, sauna and open gym time at studios in New York, Los Angeles, Chicago, San Francisco, Boston and Seattle, each shown in its own time zone. Here is how a week with Cadence goes:'),
      el('div', {class:'steps'},
        step('yoga', 'trial', 'Start with a trial week', 'A free trial includes your first visit at each studio for seven days. Premium classes and sauna sessions are not included, and a second visit at the same studio needs a credit plan. Unless you cancel, the trial renews into 18 Credits at $49.00.'),
        step('strength', 'credits', 'Reserve with credits', 'Credit plans pay each class with credits, 18 or 38 every 30 days. Premium classes cost more, unused credits do not roll over, and every class shows its cost under your plan before you reserve, in two steps: a preview you can read, then a confirmation.'),
        step('cycling', 'cancel', 'Cancel inside the window', 'Cancel free up to ' + (a ? a.settings.late_cancel_hours : 12) + ' hours before a class. After that an included class carries a ' + fmt.money(a ? a.settings.late_cancel_fee_cents : 1500) + ' late fee and a credit class forfeits its credits.', el('p', {id:'checkin'}, 'Check in from ' + (a ? a.settings.checkin_opens_minutes : 30) + ' minutes before the start; a class without a check-in is a no-show.')),
        step('boxing', 'waitlist', 'Join a waitlist', 'A full class takes a waitlist. When a spot opens, the next member receives an offer with a deadline; accept it and the class is booked under your plan, decline it or let it pass and the offer moves on. Cadence never overlaps two of your reservations.')),
      el('a', {class:'btn btn-outline', href:'/classes'}, 'Find a class')),
    el('section', {class:'hiw', id:'studios'}, el('p', {class:'kicker'}, 'What the studios do'), el('h2', {}, 'Schedules change; your reservations stay honest'),
      el('p', {class:'intro'}, 'Studios publish two weeks of classes, one per room and start time, and change them as real studios do. Every change reaches you as a notice, and your reservation page shows what it means for you.'),
      el('div', {class:'steps'},
        step('pilates', 'moved', 'A class moves', 'When a studio moves a class, your reservation is marked time changed. You can cancel it without fee or forfeit at any time before the new start, even after the usual window has closed.'),
        step('sauna', 'cancelled', 'A class is cancelled', 'When a studio cancels a class, your reservation is cancelled by the studio, credits come back at once, and the notice suggests finding a replacement at the same studio.'),
        step('dance', 'spot', 'A spot opens', 'When someone cancels a full class, the first member on its waitlist receives an offer that expires on its own. Accepting books the class under the plan rules of that moment.'),
        step('run_club', 'renewal', 'A plan renews', 'A trial renews into the plan it names; a credit plan renews every 30 days with a receipt. A change or a cancellation scheduled before the renewal date takes effect then, and you keep access until it does.')),
      el('a', {class:'btn btn-outline', href:'/search'}, 'Browse the studios')));
}

const notFound = ({el}) => el('div', {class:'container error-page'}, el('h1', {}, 'Page not found'), el('p', {}, 'There is nothing at this address. ', el('a', {href:'/'}, 'Go to the home page'), '.'));
const error = ({el}, e) => el('div', {class:'container error-page'}, el('h1', {}, 'Something went wrong'), el('p', {}, e.message), el('p', {}, el('a', {href:'/'}, 'Go to the home page')));

export const PAGES = {home, search, classes, studio, classPage, reservations, reservation, waitlist, plan, account, howItWorks, notFound, error};
