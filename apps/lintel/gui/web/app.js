// Lintel's App-owned pages. Every read and write goes through the public Host's
// Agent MCP bridge (/api/call), so the pages can do nothing an agent call cannot,
// and there is no business state in the browser: each route re-reads the App.
import { cityMap } from './map.js';
const app = document.getElementById('app');
let csrf = '';
let version = null;      // the App version from the latest response, sent as expected_version
let toastTimer = null;

// ---------------------------------------------------------------- DOM helpers
function h(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}
const link = (href, attrs, ...children) => h('a', { href, 'data-link': '', ...attrs }, ...children);
function hash(text) { let x = 2166136261; for (const c of String(text)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }

// ------------------------------------------------------------- formatting
const money = n => '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Times are shown as the App wrote them (the listing's local time), not in the browser's zone.
function parts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso || '');
  if (!m) return null;
  const weekday = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
  return { y: +m[1], mo: +m[2], d: +m[3], hh: m[4] ? +m[4] : null, mm: m[5] ? +m[5] : null, weekday };
}
function day(iso) { const p = parts(iso); return p ? DAYS[p.weekday] + ', ' + MONTHS[p.mo - 1] + ' ' + p.d + ', ' + p.y : '—'; }
function shortDay(iso) { const p = parts(iso); return p ? MONTHS[p.mo - 1] + ' ' + p.d : '—'; }
function clock(iso) { const p = parts(iso); if (!p || p.hh === null) return ''; const ap = p.hh >= 12 ? 'pm' : 'am'; const hr = p.hh % 12 || 12; return hr + ':' + String(p.mm).padStart(2, '0') + ' ' + ap; }
const beds = n => (n === 0 ? 'Studio' : n + (n === 1 ? ' bd' : ' bds'));
const PETS = { none: 'No pets', cats: 'Cats OK', dogs: 'Dogs OK', cats_and_dogs: 'Cats & dogs OK' };
const DOCS = { photo_id: 'Photo ID', pay_stub: 'Pay stub', bank_statement: 'Bank statement', employment_letter: 'Employment letter', reference_letter: 'Reference letter', credit_report: 'Credit report', pet_record: 'Pet record' };
// Amenity names as people read them, in the groups the listing page shows.
const BUILDING_AMENITIES = { pool: 'Swimming pool', hot_tub: 'Hot tub', sauna: 'Sauna', fitness_center: 'Fitness center', elevator: 'Elevator', parking: 'On-site parking', bicycle_storage: 'Bicycle storage',
  storage: 'Storage space', package_service: 'Package service', shared_laundry: 'Shared laundry', pet_park: 'Pet park', pet_washing: 'Pet washing station', barbecue: 'Barbecue', roof_deck: 'Roof deck', sundeck: 'Sundeck',
  courtyard: 'Courtyard', clubhouse: 'Clubhouse', lounge: 'Lounge', business_center: 'Business center', conference_room: 'Conference room', game_room: 'Game room', playground: 'Playground', guest_suite: 'Guest suite',
  controlled_access: 'Controlled access', doorman: 'Doorman', on_site_management: 'On-site management', on_site_maintenance: 'On-site maintenance', disabled_access: 'Disabled access' };
const UNIT_FEATURES = { in_unit_laundry: 'In-unit laundry', washer_dryer_hookups: 'Washer and dryer hookups', air_conditioning: 'Air conditioning', dishwasher: 'Dishwasher', microwave: 'Microwave', garbage_disposal: 'Garbage disposal',
  balcony_or_patio: 'Balcony or patio', hardwood_floors: 'Hardwood floors', ceiling_fan: 'Ceiling fan', fireplace: 'Fireplace', furnished: 'Furnished', high_speed_internet: 'High-speed internet ready' };
const amenity = key => BUILDING_AMENITIES[key] || UNIT_FEATURES[key] || label(key);
// A listing shows what it publishes. A value it leaves out (null) is omitted, or said to be not published.
const MISSING = 'Not published';
const price = item => money(item.rent) + (item.rent_from ? '+' : '') + '/mo';
const plural = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
const HOME_TYPES = { house: 'Houses', apartment: 'Apartments/Condos', townhouse: 'Townhomes' };
const HOME_TYPE = { house: 'House', apartment: 'Apartment', townhouse: 'Townhome' };
const BUILDING_TYPE = { house: 'Houses', apartment: 'Apartment building', townhouse: 'Townhome community' };
const home = item => [beds(item.bedrooms), item.bathrooms === null ? null : item.bathrooms + ' ba', item.sqft === null ? null : item.sqft.toLocaleString('en-US') + ' sqft'].filter(Boolean);
const label = s => String(s || '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());

// --------------------------------------------------------------- transport
async function request(url, method = 'GET', body) {
  const r = await fetch(url, {
    method,
    headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
  const value = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(value.error || 'Request failed'), { http: r.status });
  return value;
}
// A read that the App refuses (not_found, no_lease, ...) throws with the App's status and message.
async function read(name, args = {}) {
  const result = await request('/api/call', 'POST', { name, arguments: args });
  if (result.version) version = result.version;
  if (result.status !== 'ok') throw Object.assign(new Error(result.message || result.status), { status: result.status });
  return result;
}
// Every match of a search, 100 at a time.
async function searchAll(criteria) {
  const page = offset => read('lintel.listings.search', { ...criteria, limit: 100, offset });
  const first = await page(0), rest = [];
  for (let offset = 100; offset < first.total; offset += 100) rest.push(page(offset));
  return { items: [first, ...await Promise.all(rest)].flatMap(p => p.items), total: first.total };
}
// Listings at one street address and building name are homes in one building.
const buildingKey = l => (l.building || '') + '|' + l.address.replace(/,? (?:Unit |Apt |#)[^,]+/, '');
function byBuilding(items) {
  const groups = new Map();
  for (const l of items) { const key = buildingKey(l); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(l); }
  return [...groups.values()].map(homes => { const sorted = [...homes].sort((a, b) => a.rent - b.rent || (a.id < b.id ? -1 : 1)); return { homes: sorted, first: sorted[0], listed: homes.reduce((x, l) => (l.listed_date_published && l.listed_at > x ? l.listed_at : x), '') }; });
}
const readOr = (name, args, absent) => read(name, args).catch(error => { if (error.status && absent.includes(error.status)) return null; throw error; });
// A write keeps one request ID for its retries, so a lost response never repeats a committed effect.
async function write(name, args) {
  const body = { name, arguments: { ...args, expected_version: version, request_id: 'web-' + crypto.randomUUID() } };
  let result;
  try { result = await request('/api/call', 'POST', body); } catch (error) {
    if (error.http) throw error;
    result = await request('/api/call', 'POST', body);
  }
  if (result.version) version = result.version;
  if (result.status !== 'committed') throw Object.assign(new Error(result.message || result.status), { status: result.status });
  return result;
}
// The App's messages name records by ID for programs; people see the same sentence without them.
const readable = text => String(text).replace(/ ?\b(?:lst|slot|tour|app|led|lease|rnw|trq|ofr|opt|ntc|ss|ntf|ag|ll|fav|msg)-[A-Za-z0-9_.:-]*[A-Za-z0-9]/g, '');
function toast(text, kind = 'info') {
  let node = document.getElementById('toast');
  if (!node) { node = h('div', { id: 'toast', role: 'status' }); document.body.append(node); }
  node.className = 'toast ' + kind; node.textContent = text;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.add('hide'), 6000);
}
function failure(error) {
  const known = {
    stale_version: 'Something changed since this page loaded. The page has been refreshed; try again.',
    slot_unavailable: 'Someone else just took that time. Pick another slot.',
    quote_changed: 'The terms changed since you reviewed them. Review the new terms and confirm again.',
    permission_denied: 'This action is not allowed for this account.',
  };
  toast((error.status ? label(error.status) + ': ' : '') + (known[error.status] || readable(error.message)), 'error');
  if (error.status === 'stale_version') route();
}
async function act(button, fn) {
  button.disabled = true;
  try { await fn(); } catch (error) { failure(error); } finally { button.disabled = false; }
}

// ------------------------------------------------------------------ layout
// The sign-in is simulated: the run has one account, so signing in asks for no password and only
// decides whether this browser shows that account's pages.
const SIGNED_OUT = 'lintel-signed-out';
const signedIn = () => localStorage.getItem(SIGNED_OUT) !== 'yes';
const needSignIn = () => { if (signedIn()) return false; go('/login?next=' + encodeURIComponent(location.pathname + location.search)); return true; };
// What Zillow offers here and Lintel does not, with the reason. Each entry stays where a visitor looks for it.
const ABSENT = {
  buy: ['Homes for sale', 'Lintel covers rentals only.'],
  sell: ['Selling a home', 'Lintel covers rentals only.'],
  mortgage: ['Mortgages', 'Lintel covers rentals only, and gives no loan quotes.'],
  agents: ['Finding an agent', 'Agents here help buyers and sellers, and Lintel covers rentals only.'],
  schools: ['Schools', 'This listing\'s data names no schools, and Lintel does not guess which schools serve a home.'],
  schools_map: ['Schools on the map', 'Lintel holds school names and distances for some listings, but no school positions. Open a listing to see the schools near it.'],
  map_type: ['Satellite view', 'The map is drawn from Census street files, which hold no aerial pictures.'],
  commute: ['Commute time', 'Lintel holds no travel times, so it cannot filter by a commute.'],
  nearby: ['Nearby places', 'This listing\'s data names no places nearby.'],
  travel: ['Travel times to an address', 'Lintel has no route data, so it cannot time a trip to an address you choose.'],
  floor_plans: ['Floor plan drawings', 'The drawings belong to each landlord, so Lintel does not copy them.'],
  extra_fees: ['Pet and parking fees', 'This listing\'s data holds no pet or parking fee.'],
  hours: ['Office hours', 'This listing\'s data holds no office hours.'],
};
const explain = key => toast(ABSENT[key][0] + ' not available: ' + ABSENT[key][1]);
const absentButton = (key, cls = 'absent') => h('button', { type: 'button', class: cls, onclick: () => explain(key) }, ABSENT[key][0]);
const RAIL = [
  ['/rentals', 'Search', 'search'], ['/updates', 'Updates', 'updates'], ['/favorites', 'Favorites', 'favorites'], ['/plan/tours', 'Tours', 'tours'],
  ['/plan', 'Plan', 'plan'], ['/inbox', 'Inbox', 'inbox'],
];
function shell(active, ...content) {
  const top = h('header', { class: 'topbar' },
    h('nav', { class: 'top-left', 'aria-label': 'Primary' },
      link('/not-available/buy', {}, 'Buy'),
      link('/rentals', { class: active === 'search' ? 'on' : '' }, 'Rent'),
      link('/not-available/sell', {}, 'Sell'),
      link('/not-available/mortgage', {}, 'Get a mortgage'),
      link('/not-available/agents', {}, 'Find an agent')),
    link('/', { class: 'logo', 'aria-label': 'Lintel home' }, h('span', { class: 'logo-mark' }), 'Lintel'),
    h('nav', { class: 'top-right', 'aria-label': 'Account' },
      link('/plan/lease', {}, 'My lease'),
      link('/help', {}, 'Get help'),
      signedIn() ? [link('/logout', {}, 'Sign out'), link('/plan', { class: 'account-button' }, 'My rentals')] : [link('/signup', {}, 'Sign up'), link('/login', { class: 'account-button' }, 'Sign in')]));
  const rail = h('nav', { class: 'rail', 'aria-label': 'Sections' }, RAIL.map(([href, text, icon]) =>
    link(href, { class: 'rail-item' + (active === icon ? ' on' : '') }, h('span', { class: 'rail-icon ' + icon, 'aria-hidden': 'true' }), text)));
  app.replaceChildren(top, h('div', { class: 'frame' }, rail, h('main', { class: 'main' }, ...content, content.some(c => c.classList?.contains('search-page') || c.classList?.contains('loading')) ? null : siteFooter())));
}
const FOOTER = [
  [['/rentals', 'Search rentals'], ['/updates', 'Saved searches'], ['/plan/tours', 'Tours'], ['/plan/applications', 'Applications'], ['/inbox', 'Inbox'], ['/help', 'Get help']],
  [['/plan/lease', 'My lease'], ['/plan/renewal', 'Renewal'], ['/plan/offers', 'Landlord offers'], ['/plan/notice', 'Move out'], ['/plan/payments', 'Payments']],
];
function siteFooter() {
  return h('footer', { class: 'site-footer' },
    h('nav', { class: 'footer-links', 'aria-label': 'Footer' }, FOOTER.map(links => h('ul', {}, links.map(([href, text]) => h('li', {}, link(href, {}, text)))))),
    h('div', { class: 'footer-notes' },
      h('p', {}, 'Rents, fees and terms are set by each landlord and can change. A tour time is held only after you confirm it.'),
      h('p', {}, 'Street map: US Census Bureau, TIGER/Line 2025. Neighborhoods: the cities of Chicago, Austin, Houston, San Antonio, San Diego, Dallas and San Jose; New York City Department of City Planning; Los Angeles Times via the City of Los Angeles, City of Phoenix, and Abaca Labs via OpenDataPhilly (all three Creative Commons Attribution).')),
    h('div', { class: 'footer-brand' }, h('span', { class: 'logo-mark', 'aria-hidden': 'true' }), h('span', {}, 'Lintel Rentals')));
}
function spinner() { return h('div', { class: 'loading' }, 'Loading…'); }

// ------------------------------------------------------------ illustrations
// Photographs come from two tables with one shape (file, title, author, licence, source). photos.json is in
// the repository. photos-local/index.json is made by scripts/local-photos.py from the collector's own saved
// pages, is never committed, and is absent on most machines. Every photo shows the building it is on.
let photoTable = {};
const loadPhotos = async () => {
  const table = path => fetch(path).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  const [shipped, local] = await Promise.all([table('/photos.json'), table('/photos-local/index.json')]);
  photoTable = { ...shipped };
  for (const [key, list] of Object.entries(local)) photoTable[key] = [...list.map(p => ({ ...p, local: true })), ...(shipped[key] || [])];
};
const photosOf = listing => photoTable[buildingKey(listing)] || [];
function photograph(p, big = false) {
  return h('img', { class: 'photo' + (big ? ' big' : ''), src: (p.local ? '/photos-local/' : '/photos/') + encodeURIComponent(p.file), alt: 'Photo of the building: ' + p.title, loading: 'lazy' });
}
function photoCredit(p) {
  const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
  return h('span', {}, 'Photo: ', out(p.source, p.title), p.author ? ' by ' + p.author : '', ', ', p.license_url ? out(p.license_url, p.license) : p.license, p.local ? null : ', resized');
}
const noPhoto = (big = false) => h('div', { class: 'no-photo' + (big ? ' big' : ''), role: 'img', 'aria-label': 'No photo available' }, icon('home'), h('span', {}, 'No photo available'));
const SVG = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, String(v));
  node.append(...children);
  return node;
}
const ICONS = { home: 'M3 9.5 10 3l7 6.5M5 8v9h10V8M8.5 17v-5h3v5', heart: 'M10 16.5S3 12.3 3 7.6A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 7 1.6c0 4.7-7 8.9-7 8.9Z', edit: 'M4 16h3l8.5-8.5-3-3L4 13v3Z', list: 'M4 6h12M4 10h12M4 14h8', trash: 'M3 5h14M8 5V3h4v2M5 5l1 12h8l1-12M8.5 8v6M11.5 8v6', search: 'M8.5 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM13 13l4 4', share: 'M10 12V2M6.5 5.5 10 2l3.5 3.5M5 9H3.5v8h13V9H15' };
const icon = name => svg('svg', { class: 'icon', viewBox: '0 0 20 20', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));
// ---------------------------------------------------------------- search
const NEIGHBORHOOD_SPOTS = [[24, 26], [62, 22], [26, 78], [70, 76], [46, 34], [86, 40]];
let centreTable = null;
const nearest = (table, [lat, lng]) => Math.min(...Object.values(table).map(([y, x]) => (y - lat) ** 2 + (x - lng) ** 2));
// at: the position of one of the listings, when one is published. Several cities have a "Downtown", so the position decides.
async function mapCentres(names, at = null) {
  if (!centreTable) centreTable = await fetch('/neighborhoods.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  if (at) return Object.entries(centreTable).filter(([, t]) => names.some(n => t[n])).map(([city, table]) => ({ city, table, far: nearest(table, at) })).sort((a, b) => a.far - b.far)[0] || { city: null, table: {} };
  // Without a position, the city is the one whose table names most of these neighborhoods.
  const [city, table] = Object.entries(centreTable).map(([c, t]) => [c, t, names.filter(n => t[n]).length]).sort((a, b) => b[2] - a[2])[0] || [];
  return table && names.filter(n => table[n]).length * 2 >= names.length ? { city, table } : { city: null, table: {} };
}
function filtersFromQuery() {
  const q = new URLSearchParams(location.search), f = {};
  for (const key of ['max_rent', 'min_rent', 'min_bedrooms', 'min_bathrooms', 'bedrooms', 'lease_months']) if (q.get(key)) f[key] = Number(q.get(key));
  for (const key of ['neighborhood', 'home_type', 'pets', 'move_in_by']) if (q.get(key)) f[key] = q.get(key);
  if (q.get('amenities')) f.amenities = q.get('amenities').split(',');
  return f;
}
const criteriaQuery = c => new URLSearchParams(Object.entries(c).map(([k, v]) => [k, String(v)]));
function go(path) { history.pushState(null, '', path); route(); }
function setFilters(f) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== '' && v !== null && v !== undefined && !Number.isNaN(v)) q.set(k, v);
  for (const key of ['sort', 'edit']) { const v = new URLSearchParams(location.search).get(key); if (v) q.set(key, v); }
  go('/rentals' + (q.toString() ? '?' + q : ''));
}
function dropdown(title, active, body) {
  const panel = h('div', { class: 'dropdown-panel', hidden: true }, body);
  const button = h('button', { class: 'pill' + (active ? ' active' : ''), type: 'button', 'aria-expanded': 'false', onclick: () => {
    const open = panel.hidden; document.querySelectorAll('.dropdown-panel').forEach(p => { p.hidden = true; });
    document.querySelectorAll('.pill[aria-expanded]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    panel.hidden = !open; button.setAttribute('aria-expanded', String(open));
  } }, title, h('span', { class: 'chev', 'aria-hidden': 'true' }));
  return h('div', { class: 'dropdown' }, button, panel);
}
async function searchPage() {
  shell('search', spinner());
  const f = filtersFromQuery(), sort = new URLSearchParams(location.search).get('sort') || 'newest';
  const editing = new URLSearchParams(location.search).get('edit');
  const [result, all, saved] = await Promise.all([searchAll(f), searchAll({}), savedIds()]), everyHome = all.items;
  const buildings = byBuilding(result.items), newest = (a, b) => (b.listed > a.listed ? 1 : b.listed < a.listed ? -1 : a.first.id < b.first.id ? -1 : 1);
  const most = (b, field) => Math.max(...b.homes.map(l => l[field] ?? -1));   // a building that publishes none comes last
  if (sort === 'price_low') buildings.sort((a, b) => a.first.rent - b.first.rent || newest(a, b));
  else if (sort === 'price_high') buildings.sort((a, b) => b.first.rent - a.first.rent || newest(a, b));
  else if (sort === 'bedrooms') buildings.sort((a, b) => most(b, 'bedrooms') - most(a, 'bedrooms') || newest(a, b));
  else if (sort === 'bathrooms') buildings.sort((a, b) => most(b, 'bathrooms') - most(a, 'bathrooms') || newest(a, b));
  else if (sort === 'sqft') buildings.sort((a, b) => most(b, 'sqft') - most(a, 'sqft') || newest(a, b));
  else buildings.sort(newest);
  const neighborhoods = [...new Set(all.items.map(x => x.neighborhood))].sort();
  const placed = all.items.find(l => l.latitude !== null);
  const centres = await mapCentres(neighborhoods, placed && [placed.latitude, placed.longitude]);
  const hoodOptions = centres.city ? [...new Set([...neighborhoods, ...Object.keys(centres.table)])].sort() : neighborhoods;

  const where = h('input', { class: 'search-input', type: 'search', placeholder: 'Neighborhood', 'aria-label': 'Neighborhood', list: 'hoods', value: f.neighborhood || '' });
  const searchForm = h('form', { class: 'search-box', role: 'search', onsubmit: e => { e.preventDefault(); setFilters({ ...f, neighborhood: where.value.trim() || undefined }); } },
    where, h('datalist', { id: 'hoods' }, hoodOptions.map(n => h('option', { value: n }))),
    where.value ? h('button', { class: 'icon-button clear', type: 'button', 'aria-label': 'Clear neighborhood', onclick: () => setFilters({ ...f, neighborhood: undefined }) }) : null,
    h('button', { class: 'icon-button magnifier', type: 'submit', 'aria-label': 'Search' }));

  // Each filter panel collects a choice, says how many homes it leaves, and applies it on the button.
  const same = (x, y) => criteriaQuery(x).toString() === criteriaQuery(y).toString();
  const clean = c => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));
  function seeButton(next) {
    let asked = 0, timer = null;
    const button = h('button', { class: 'primary see', type: 'submit' });
    const say = n => { button.textContent = 'See ' + n.toLocaleString('en-US') + (n === 1 ? ' rental' : ' rentals') + ' available'; };
    say(result.total);
    button.refresh = () => {
      const mine = ++asked, c = clean(next());
      clearTimeout(timer);
      if (same(c, clean(f))) return say(result.total);
      timer = setTimeout(() => read('lintel.listings.search', { ...c, limit: 1 }).then(r => { if (mine === asked) say(r.total); }, () => {}), 150);
    };
    return button;
  }
  const panel = (next, see, ...content) => h('form', { class: 'panel-form', onsubmit: e => { e.preventDefault(); setFilters(clean(next())); } }, ...content, see);
  // One choice out of a row of buttons.
  const segments = (name, options, value, change) => {
    const buttons = options.map(([text, v]) => h('button', { type: 'button', class: 'seg' + (v === value ? ' on' : ''), 'aria-pressed': String(v === value), onclick: e => {
      buttons.forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); change(v);
    } }, text));
    return h('div', { class: 'segmented', role: 'group', 'aria-label': name }, buttons);
  };

  // Price: how many homes ask each rent, two sliders over the bars, and exact amounts.
  const priceChoice = { min_rent: f.min_rent, max_rent: f.max_rent }, withPrice = () => ({ ...f, ...priceChoice });
  const rents = everyHome.map(l => l.rent), STEP = 100, BARS = 36, top = Math.max(STEP * BARS, Math.ceil(rents.slice().sort((x, y) => x - y)[Math.floor(rents.length * 0.98)] / 500) * 500 || 0), width = top / BARS;
  const bins = Array.from({ length: BARS }, (_, i) => rents.filter(r => r >= i * width && (r < (i + 1) * width || i === BARS - 1)).length), tallest = Math.max(1, ...bins);
  const bars = bins.map(n => { const bar = h('span'); bar.style.height = (n ? Math.max(4, Math.round(n / tallest * 100)) : 0) + '%'; return bar; });
  const minRent = h('input', { type: 'number', min: 0, step: 'any', placeholder: 'No min', value: f.min_rent ?? '', 'aria-label': 'Minimum rent' });
  const maxRent = h('input', { type: 'number', min: 0, step: 'any', placeholder: 'No max', value: f.max_rent ?? '', 'aria-label': 'Maximum rent' });
  const slide = (name, value) => h('input', { type: 'range', min: 0, max: top, step: STEP, value, 'aria-label': name });
  const low = slide('Lowest rent', f.min_rent ?? 0), high = slide('Highest rent', f.max_rent ?? top), seePrice = seeButton(withPrice);
  const priceChanged = () => {
    bars.forEach((b, i) => b.classList.toggle('out', (i + 1) * width <= (priceChoice.min_rent ?? 0) || i * width >= (priceChoice.max_rent ?? Infinity))); seePrice.refresh();
  };
  const typed = () => {
    priceChoice.min_rent = minRent.value ? Math.max(0, Math.round(Number(minRent.value))) : undefined; priceChoice.max_rent = maxRent.value ? Math.max(0, Math.round(Number(maxRent.value))) : undefined;
    low.value = priceChoice.min_rent ?? 0; high.value = priceChoice.max_rent ?? top; priceChanged();
  };
  const slid = moved => {
    if (Number(low.value) > Number(high.value) - STEP) { if (moved === low) low.value = Number(high.value) - STEP; else high.value = Number(low.value) + STEP; }
    priceChoice.min_rent = Number(low.value) || undefined; priceChoice.max_rent = Number(high.value) >= top ? undefined : Number(high.value);
    minRent.value = priceChoice.min_rent ?? ''; maxRent.value = priceChoice.max_rent ?? ''; priceChanged();
  };
  minRent.addEventListener('input', typed); maxRent.addEventListener('input', typed);
  low.addEventListener('input', () => slid(low)); high.addEventListener('input', () => slid(high)); priceChanged();
  const priceFilter = dropdown(f.min_rent || f.max_rent ? (f.min_rent ? money(f.min_rent) : '') + '–' + (f.max_rent ? money(f.max_rent) : '') : 'Price', f.min_rent || f.max_rent,
    panel(withPrice, seePrice, h('div', { class: 'price-chart' }, h('div', { class: 'bars', role: 'img', 'aria-label': 'Homes at each rent, from $0 to ' + money(top) + ' or more' }, bars), h('div', { class: 'range' }, low, high)),
      h('div', { class: 'price-ends' }, h('span', {}, '$0'), h('span', {}, money(top) + '+')), h('div', { class: 'price-inputs' }, h('label', {}, 'Min', minRent), h('span', { class: 'dash' }, '–'), h('label', {}, 'Max', maxRent))));

  // Bedrooms: at least this many, or exactly this many.
  const exactBox = h('input', { type: 'checkbox', checked: f.bedrooms !== undefined }), size = { beds: f.bedrooms ?? f.min_bedrooms, baths: f.min_bathrooms };
  const withSize = () => ({ ...f, min_bedrooms: exactBox.checked ? undefined : size.beds, bedrooms: exactBox.checked ? size.beds : undefined, min_bathrooms: size.baths }), seeSize = seeButton(withSize);
  const bedRow = h('div'), drawBeds = () => {
    exactBox.disabled = size.beds === undefined; if (exactBox.disabled) exactBox.checked = false;
    const plus = exactBox.checked ? '' : '+';
    bedRow.replaceChildren(segments('Bedrooms', [['Any', undefined], ['Studio' + plus, 0], ...[1, 2, 3, 4, 5].map(n => [n + plus, n])], size.beds, v => { size.beds = v; drawBeds(); bedRow.querySelector('.seg.on').focus(); }));
    seeSize.refresh();
  };
  exactBox.addEventListener('change', drawBeds); drawBeds();
  const chosenSize = [f.bedrooms !== undefined ? (f.bedrooms === 0 ? 'Studio' : f.bedrooms + ' bd') : f.min_bedrooms === undefined ? null : f.min_bedrooms === 0 ? 'Studio+' : f.min_bedrooms + '+ bds', f.min_bathrooms === undefined ? null : f.min_bathrooms + '+ ba'].filter(Boolean).join(', ');
  const bedsBaths = dropdown(chosenSize || 'Beds & baths', Boolean(chosenSize), panel(withSize, seeSize,
    h('p', { class: 'panel-title' }, 'Bedrooms'), bedRow, h('label', { class: 'check' }, exactBox, 'Use exact match'),
    h('p', { class: 'panel-title' }, 'Bathrooms'), segments('Bathrooms', [['Any', undefined], ...[1, 1.5, 2, 3, 4].map(n => [n + '+', n])], f.min_bathrooms, v => { size.baths = v; seeSize.refresh(); }),
    h('p', { class: 'fine' }, 'Homes that do not publish their bathrooms are left out when you pick a number.')));

  // Home type: any, or one of the types a listing publishes. A type no home here has cannot be picked.
  let type = f.home_type;
  const withType = () => ({ ...f, home_type: type }), seeType = seeButton(withType), has = v => everyHome.some(l => l.home_type === v);
  const types = [[undefined, 'Any'], ...Object.entries(HOME_TYPES)].map(([v, text]) => h('button', { type: 'button', class: 'choice' + (type === v ? ' on' : ''), 'aria-pressed': String(type === v), disabled: v !== undefined && !has(v), onclick: e => {
    type = v; types.forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); seeType.refresh();
  } }, text));
  const propertyType = dropdown(HOME_TYPES[f.home_type] || 'Property type', Boolean(f.home_type), panel(withType, seeType, h('p', { class: 'panel-title' }, 'Home type'),
    h('div', { class: 'choices two', role: 'group', 'aria-label': 'Home type' }, types)));

  // More filters: a dialog, as there are too many for a menu.
  const extra = f.pets || f.move_in_by || f.lease_months || f.amenities;
  const more = h('button', { type: 'button', class: 'pill' + (extra ? ' active' : ''), 'aria-haspopup': 'dialog', onclick: () => {
    document.querySelectorAll('.dropdown-panel').forEach(p => { p.hidden = true; });
    const pick = { pets: f.pets, lease_months: f.lease_months, amenities: [...(f.amenities || [])] };
    const moveIn = h('input', { type: 'date', value: f.move_in_by || '', 'aria-label': 'Move in by', onchange: () => see.refresh() });
    const next = () => ({ ...f, pets: pick.pets, lease_months: pick.lease_months, move_in_by: moveIn.value || undefined, amenities: pick.amenities }), see = seeButton(next);
    const toggle = (text, on, change, kind = 'choice') => { const b = h('button', { type: 'button', class: kind + (on ? ' on' : ''), 'aria-pressed': String(Boolean(on)), onclick: () => { const now = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(now)); b.classList.toggle('on', now); change(now, b); see.refresh(); } }, text); return b; };
    const amenityToggle = kind => key => toggle(amenity(key), pick.amenities.includes(key), now => { pick.amenities = now ? [...pick.amenities, key] : pick.amenities.filter(k => k !== key); }, kind);
    const petButtons = [['cats', 'Allows cats'], ['dogs', 'Allows dogs']].map(([v, text]) => toggle(text, f.pets === v, (now, b) => { pick.pets = now ? v : undefined; petButtons.forEach(o => { if (o !== b) { o.classList.remove('on'); o.setAttribute('aria-pressed', 'false'); } }); }));
    const published = key => everyHome.some(l => l.amenities?.includes(key)), first = ['in_unit_laundry', 'air_conditioning', 'parking'];
    const others = [...Object.keys(BUILDING_AMENITIES), ...Object.keys(UNIT_FEATURES)].filter(k => !first.includes(k) && published(k));
    const close = () => dialog.remove(), dialog = h('dialog', { class: 'modal filters', 'aria-label': 'More filters' }, h('form', { onsubmit: e => { e.preventDefault(); close(); setFilters(clean(next())); } },
      h('div', { class: 'modal-head' }, h('h2', {}, 'More filters'), h('button', { class: 'icon-button close', type: 'button', 'aria-label': 'Close', onclick: close })),
      h('div', { class: 'filters-body' }, h('h3', {}, 'Availability'), h('label', {}, 'Move-in date', moveIn),
        h('p', { class: 'panel-title' }, 'Lease length'), segments('Lease length', [['Any', undefined], ...[6, 12, 18, 24].map(m => [m + ' mo', m])], f.lease_months, v => { pick.lease_months = v; see.refresh(); }), h('h3', {}, 'Commute'), absentButton('commute', 'choice'),
        h('h3', {}, 'Top amenities'), h('p', { class: 'panel-title' }, 'Pets'), h('div', { class: 'choices two' }, petButtons),
        first.some(published) ? [h('p', { class: 'panel-title' }, 'Popular amenities'), h('div', { class: 'choices three' }, first.filter(published).map(amenityToggle('choice'))), h('div', { class: 'filter-chips' }, others.map(amenityToggle('filter-chip')))] : null,
        h('p', { class: 'fine' }, 'A home that does not publish a detail is left out when you filter on it. ' + (first.some(published) ? plural(everyHome.filter(l => l.amenities).length, 'home') + ' of ' + everyHome.length + ' here publish their amenities.' : 'No home here publishes its amenities.'))),
      h('div', { class: 'modal-foot' }, h('button', { type: 'button', class: 'link-button', onclick: () => { close(); setFilters(f.neighborhood ? { neighborhood: f.neighborhood } : {}); } }, 'Reset all filters'), see)));
    dialog.addEventListener('cancel', close); document.body.append(dialog); dialog.showModal();
  } }, 'Filters' + (extra ? ' (' + [f.pets, f.move_in_by, f.lease_months, ...(f.amenities || [])].filter(Boolean).length + ')' : ''), h('span', { class: 'chev', 'aria-hidden': 'true' }));
  const save = h('button', { class: 'primary save-search', type: 'button', onclick: () => act(save, async () => {
    if (needSignIn()) return;
    const criteria = { ...f };
    if (editing) { await write('lintel.saved_searches.update', { id: editing, criteria }); toast('Saved search updated.', 'ok'); return go('/updates'); }
    await write('lintel.saved_searches.create', { criteria });
    toast('Search saved. New matches show up in Updates.', 'ok');
  }) }, editing ? 'Update saved search' : 'Save search');
  const filterBar = h('div', { class: 'filter-bar' }, searchForm,
    dropdown('For rent', true, h('div', { class: 'panel-form' }, h('p', { class: 'panel-title' }, 'Listing type'), h('p', { class: 'muted' }, 'Lintel lists rentals only, so every result is for rent.'))),
    priceFilter, bedsBaths, propertyType, more, save);

  const map = centres.city ? await cityMap({ city: centres.city, viewKey: centres.city + JSON.stringify(f), el: h,
    hoods: Object.entries(centres.table).map(([n, at]) => [hoodName(n), at]), places: buildings.filter(b => b.first.latitude !== null).map(b => ({ ...b, key: b.first.id, lat: b.first.latitude, lng: b.first.longitude })), boundary: true,
    badge: (n => (n === result.total ? plural(n, 'home') : n + ' of ' + plural(result.total, 'home') + ' on the map'))(result.items.filter(l => l.latitude !== null).length),
    makePin: b => pinLink(b, startingRent(b, '')),
    makeCluster: (list, open) => { const n = list.reduce((sum, b) => sum + b.homes.length, 0); return h('button', { type: 'button', class: 'cluster', onclick: open, 'aria-label': plural(n, 'home') + ' in ' + list.length + ' buildings, zoom in', title: list.length + ' buildings' }, plural(n, 'home')); },
  }) : schematicMap(buildings, neighborhoods);

  const sortSelect = h('select', { class: 'sort', 'aria-label': 'Sort', onchange: () => { const q = new URLSearchParams(location.search); q.set('sort', sortSelect.value); go('/rentals?' + q); } },
    [['newest', 'Newest'], ['price_low', 'Price (low to high)'], ['price_high', 'Price (high to low)'], ['bedrooms', 'Bedrooms'], ['bathrooms', 'Bathrooms'], ['sqft', 'Square feet']].map(([v, t]) => h('option', { value: v, selected: sort === v }, t)));
  const cityName = centres.city ? centres.city.split('-').map(label).join(' ') : 'All neighborhoods';
  const heading = (f.neighborhood ? f.neighborhood + (centres.city ? ', ' + cityName : '') : cityName) + ' Rental Listings';
  const cards = buildings.length ? h('ul', { class: 'cards' }, buildings.map(b => { const item = card(b, saved), mark = key => () => map.highlight?.(key); item.addEventListener('pointerenter', mark(b.first.id)); item.addEventListener('pointerleave', mark(null)); item.addEventListener('focusin', mark(b.first.id)); item.addEventListener('focusout', mark(null)); return item; })) :
    h('div', { class: 'empty' }, h('h3', {}, 'No matching results'), h('p', {}, 'Try removing a filter.'), h('button', { class: 'secondary', type: 'button', onclick: () => setFilters({}) }, 'Clear filters'));
  const list = h('section', { class: 'results', 'aria-label': 'Results' },
    h('div', { class: 'results-head' }, h('h1', {}, heading), h('div', { class: 'results-meta' }, h('span', { class: 'count' }, result.total + (result.total === 1 ? ' rental' : ' rentals') + ' available' + (buildings.length < result.total ? ' in ' + plural(buildings.length, 'building') : '')), h('label', { class: 'sort-label' }, 'Sort: ', sortSelect))),
    cards, siteFooter());
  if (map.classList.contains('real')) map.append(h('div', { class: 'map-extra' }, h('button', { type: 'button', class: 'map-button text', onclick: () => explain('schools_map') }, 'Schools'), absentButton('map_type', 'map-button text')));
  shell('search', h('div', { class: 'search-page' }, filterBar, h('div', { class: 'split' }, map, list)));
}
function leaseText(months) {
  return months.length > 3 ? months[0] + '–' + months[months.length - 1] : months.join(' or ');
}
const startingRent = (b, per = '/mo') => money(b.first.rent) + (b.first.rent_from || b.homes.some(l => l.rent !== b.first.rent) ? '+' : '') + per;
const pinLink = (b, text) => link('/listing/' + b.first.id, { class: 'pin', dataset: { listing: b.first.id }, 'aria-label': startingRent(b) + ', ' + (b.first.building || b.first.address), title: (b.first.building ? b.first.building + ' · ' : '') + plural(b.homes.length, 'home') }, text);
// The smoke fixture's invented metro has no streets, so its map stays a picture with fixed neighborhood spots.
function schematicMap(buildings, neighborhoods) {
  const spot = n => NEIGHBORHOOD_SPOTS[Math.max(0, neighborhoods.indexOf(n)) % NEIGHBORHOOD_SPOTS.length], used = {};
  const place = (node, x, y) => { node.style.left = x + '%'; node.style.top = y + '%'; return node; };
  return h('section', { class: 'map', 'aria-label': 'Map of results' }, h('img', { class: 'map-base', src: '/img/map.png', alt: '' }),
    neighborhoods.map(n => { const [x, y] = spot(n); return place(h('span', { class: 'hood-label' }, n), Math.min(88, Math.max(12, x)), Math.max(2, y - 11)); }),
    [...buildings].sort((a, b) => (a.first.id < b.first.id ? -1 : 1)).map(b => {
      // Two staggered columns under the neighborhood's label, so pins never overlap.
      const n = b.first.neighborhood, i = used[n] = (used[n] ?? -1) + 1, [x, y] = spot(n);
      return place(pinLink(b, startingRent(b, '')), Math.min(96, Math.max(4, x + (i % 2 ? 6 : -6))), Math.min(96, Math.max(4, y + Math.floor(i / 2) * 5 + (i % 2) * 2.5)));
    }),
    h('div', { class: 'map-attrib' }, 'Schematic map · not to scale'));
}
// The heart on a card and Save on a listing. `saved` holds the listing IDs read with the page.
function heart(listing, saved, text = false) {
  const button = h('button', { type: 'button', class: text ? 'share save-home' : 'heart', onclick: () => act(button, async () => {
    if (needSignIn()) return;
    if (saved.has(listing.id)) { await write('lintel.favorites.remove', { id: listing.id }); saved.delete(listing.id); toast('Removed from Favorites.', 'ok'); }
    else { await write('lintel.favorites.add', { id: listing.id }); saved.add(listing.id); toast('Saved to Favorites.', 'ok'); }
    draw();
  }) });
  const draw = () => { const on = saved.has(listing.id); button.setAttribute('aria-pressed', String(on)); button.setAttribute('aria-label', (on ? 'Remove ' : 'Save ') + (listing.building || listing.address)); button.replaceChildren(icon('heart'), ...(text ? [on ? 'Saved' : 'Save'] : [])); };
  draw(); return button;
}
const savedIds = async () => new Set(signedIn() ? (await read('lintel.favorites.list')).favorites.map(f => f.listing.id) : []);
async function favoritesPage() {
  if (needSignIn()) return;
  shell('favorites', spinner());
  const { favorites } = await read('lintel.favorites.list'), saved = new Set(favorites.map(f => f.listing.id));
  shell('favorites', h('div', { class: 'page wide' }, h('h1', {}, 'Favorites'),
    favorites.length ? h('ul', { class: 'cards' }, favorites.map(f => { const item = card(byBuilding([f.listing])[0], saved); item.querySelector('.card-body').append(h('p', { class: 'fine' }, f.listing.status === 'withdrawn' ? 'No longer available. ' : '', 'Saved ' + day(f.saved_at))); return item; }))
      : h('div', { class: 'empty' }, h('h3', {}, 'No saved homes yet'), h('p', {}, 'Choose the heart on a home to save it here.'), link('/rentals', { class: 'button primary' }, 'Start searching'))));
}
const hoodName = n => n.replace(/--/g, ' – ');   // Austin's planning areas write paired names with two hyphens
// The labels a card shows over its picture: how long ago a single home was posted, then the labels its listing publishes.
function badgesOf(b) {
  const l = b.first, own = b.homes.find(x => x.badges)?.badges || [];
  const age = b.homes.length === 1 && !l.rent_from && l.days_listed !== null && l.days_listed < 30 ? (l.days_listed ? plural(l.days_listed, 'day') + ' ago' : 'Listed today') : null;
  const count = b.homes.length > 1 && !own.some(x => /available unit/.test(x)) ? b.homes.length + ' available homes' : null;
  return [age, ...own, count].filter(Boolean).slice(0, 2);
}
// One card per building: its lowest rent, then the lowest rent of each home size.
function card(b, saved) {
  const item = b.first, cover = photosOf(item)[0], many = b.homes.length > 1, tours = b.homes.reduce((n, l) => n + l.open_slots, 0);
  const sizes = [...new Set(b.homes.map(l => l.bedrooms))].sort((x, y) => x - y).map(n => ({ n, homes: b.homes.filter(l => l.bedrooms === n) }));
  const offers = b.homes.find(l => l.amenities)?.amenities, line = b.homes.find(l => l.standout)?.standout || (offers && offers.slice(0, 3).map(amenity).join(' • '));
  return h('li', { class: 'card', dataset: { listing: item.id } },
    link('/listing/' + item.id, { class: 'card-photo', 'aria-label': 'Open ' + (item.building || item.address) }, cover ? photograph(cover) : noPhoto(),
      h('div', { class: 'badges' }, badgesOf(b).map(text => h('span', { class: 'badge' }, text)))), heart(item, saved),
    h('div', { class: 'card-body' },
      h('div', { class: 'price-row' }, h('span', { class: 'price' }, startingRent(b)), h('span', { class: 'price-note' }, item.rent_from || many ? 'Starting rent' : 'Before utilities')),
      link('/listing/' + item.id, { class: 'card-address' }, item.building ? [h('span', { class: 'card-building' }, item.building), ' | '] : null, many ? item.address.replace(/,? (?:Unit |Apt |#)[^,]+/, '') : item.address),
      h('div', { class: 'chips' }, many ? sizes.map(size => link('/listing/' + size.homes[0].id, { class: 'chip' }, h('b', {}, startingRent({ first: size.homes[0], homes: size.homes }, '')), ' ' + (size.n === 0 ? 'Studio' : size.n + 'bd')))
        : [h('span', { class: 'chip' }, home(item).join(' · ')), item.home_type ? h('span', { class: 'chip' }, HOME_TYPE[item.home_type] + ' for rent') : null, item.lease_months ? h('span', { class: 'chip' }, leaseText(item.lease_months) + ' mo lease') : null]),
      h('p', { class: 'card-landlord' }, h('b', {}, hoodName(item.neighborhood)), ' • ', plural(tours, 'tour time') + ' open', line ? h('span', { class: 'amenity-line' }, line) : null),
      link('/listing/' + item.id + '#tour', { class: 'button primary wide' }, 'Check availability')));
}

// ------------------------------------------------------------- listing
// One large picture at a time, with arrows and dots, and all of them together in a dialog.
function gallery(listing) {
  const photos = photosOf(listing), many = photos.length > 1; let at = 0;
  if (!photos.length) return h('section', { class: 'gallery', 'aria-label': 'Pictures' }, h('div', { class: 'gallery-stage' }, noPhoto(true)));
  const views = photos.map(p => ({ show: () => photograph(p, true), note: () => photoCredit(p) }));
  const stage = h('div', { class: 'gallery-stage' }), note = h('span', { class: 'gallery-note' }), dots = views.map((v, i) => h('button', { type: 'button', class: 'dot', 'aria-label': 'Picture ' + (i + 1) + ' of ' + views.length, onclick: () => show(i) }));
  const show = i => { at = (i + views.length) % views.length; stage.replaceChildren(views[at].show()); note.replaceChildren(views[at].note()); dots.forEach((d, k) => d.setAttribute('aria-current', String(k === at))); };
  show(0);
  const all = () => {
    const close = () => dialog.remove(), dialog = h('dialog', { class: 'modal pictures', 'aria-label': 'All pictures' },
      h('div', { class: 'modal-head' }, h('h2', {}, listing.building || listing.address), h('button', { class: 'icon-button close', type: 'button', 'aria-label': 'Close', onclick: close })),
      h('div', { class: 'picture-grid' }, views.map(v => h('div', {}, v.show(), h('p', { class: 'fine' }, v.note())))));
    dialog.addEventListener('cancel', close); document.body.append(dialog); dialog.showModal();
  };
  return h('section', { class: 'gallery', 'aria-label': 'Pictures' }, stage,
    many ? [h('button', { type: 'button', class: 'gallery-arrow prev', 'aria-label': 'Previous picture', onclick: () => show(at - 1) }), h('button', { type: 'button', class: 'gallery-arrow next', 'aria-label': 'Next picture', onclick: () => show(at + 1) }),
      h('button', { type: 'button', class: 'gallery-all', onclick: all }, 'See all pictures (' + views.length + ')')] : null, note, many ? h('div', { class: 'gallery-dots' }, dots) : null);
}
const bedWord = n => (n === 0 ? 'Studio' : plural(n, 'bed'));
// Every home of the building, by size, with the open one marked.
function unitTable(homes, listing) {
  const sizes = [...new Set(homes.map(l => l.bedrooms))].sort((a, b) => a - b);
  const body = h('tbody'), unit = l => (/,? (?:Unit |Apt |#)([^,]+)/.exec(l.address) || [])[1];
  const tabs = [[null, 'All (' + homes.length + ')'], ...sizes.map(n => { const same = homes.filter(l => l.bedrooms === n); return [n, bedWord(n) + ' ' + startingRent({ first: same[0], homes: same }, '')]; })];
  const buttons = tabs.map(([n, text]) => h('button', { type: 'button', class: 'size-tab', onclick: () => pick(n) }, text));
  let size = null, sort = null, down = false;
  const COLUMNS = [['Home', null], ['Sqft', 'sqft'], ['Available', 'available_from'], ['Rent', 'rent'], ['', null]];
  const heads = COLUMNS.map(([text, field]) => h('th', { scope: 'col' }, field ? h('button', { type: 'button', class: 'sort-column', onclick: () => { down = sort === field && !down; sort = field; pick(size); } }, text) : text));
  function pick(n) {
    size = n;
    // A home that does not publish the sorted value stays at the end in both directions.
    const order = (x, y) => (x === y ? 0 : x === null ? 1 : y === null ? -1 : (x < y ? -1 : 1) * (down ? -1 : 1));
    const chosen = homes.filter(l => n === null || l.bedrooms === n); if (sort) chosen.sort((a, b) => order(a[sort], b[sort]));
    heads.forEach((th, i) => { if (COLUMNS[i][1]) th.setAttribute('aria-sort', COLUMNS[i][1] !== sort ? 'none' : down ? 'descending' : 'ascending'); });
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(tabs[i][0] === n)));
    body.replaceChildren(...chosen.map(l => h('tr', { class: l.id === listing.id ? 'current' : '', dataset: { home: l.id } },
      h('th', { scope: 'row' }, unit(l) ? h('b', {}, 'Unit ' + unit(l)) : null, h('span', {}, [bedWord(l.bedrooms), l.bathrooms === null ? null : l.bathrooms + ' ba'].filter(Boolean).join(', '))),
      h('td', {}, l.sqft === null ? '—' : l.sqft.toLocaleString('en-US')), h('td', {}, l.available_from ? shortDay(l.available_from) : '—'), h('td', {}, h('b', {}, money(l.rent) + (l.rent_from ? '+' : ''))),
      h('td', { class: 'num' }, l.id === listing.id ? h('span', { class: 'muted' }, 'This home') : link('/listing/' + l.id, { class: 'button secondary', 'aria-label': 'View ' + (unit(l) ? 'unit ' + unit(l) : bedWord(l.bedrooms)) + ', ' + price(l) }, 'View')))));
  }
  pick(null);
  return h('div', { class: 'units' }, sizes.length > 1 ? h('div', { class: 'size-tabs', role: 'group', 'aria-label': 'Home size' }, buttons) : null,
    h('table', { class: 'unit-table' }, h('thead', {}, h('tr', {}, heads)), body),
    homes.some(l => l.sqft === null || !l.available_from) ? h('p', { class: 'fine' }, '— means the listing does not publish it.') : null);
}
// What renting here costs, from published amounts only. A building shows its range until one home is picked.
function costCalculator(homes, listing, facts) {
  const optional = (facts?.pet_terms || []).filter(p => p.monthly_rent || p.one_time_fee || p.deposit?.to);
  const sizes = [...new Set(homes.map(l => l.bedrooms))].sort((a, b) => a - b), unit = l => (/,? (?:Unit |Apt |#)([^,]+)/.exec(l.address) || [])[1];
  const estimate = h('div', { class: 'estimate' }), leaseSelect = h('select', { 'aria-label': 'Lease length for the estimate' });
  const homeSelect = h('select', { 'aria-label': 'Home for the estimate', onchange: () => draw() }); let size = null;
  const tabs = [[null, 'All'], ...sizes.map(n => [n, bedWord(n)])].map(([n, text]) => h('button', { type: 'button', class: 'size-tab', 'aria-pressed': String(n === null), onclick: e => { tabs.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); size = n; fill(''); } }, text));
  const range = (list, field) => { const v = list.map(l => l[field]).filter(x => x !== null); if (!v.length) return null; const [a, b] = [Math.min(...v), Math.max(...v)]; return { a, b, text: a === b ? money(a) : money(a) + ' – ' + money(b) }; };
  const shown = () => homes.filter(l => (homeSelect.value ? l.id === homeSelect.value : size === null || l.bedrooms === size));
  function fill(value) {
    const list = homes.filter(l => size === null || l.bedrooms === size);
    homeSelect.replaceChildren(...(list.length > 1 ? [h('option', { value: '' }, 'All ' + list.length + ' homes')] : []), ...list.map(l => h('option', { value: l.id, selected: l.id === value }, [unit(l) ? 'Unit ' + unit(l) : null, bedWord(l.bedrooms), price(l)].filter(Boolean).join(', '))));
    draw();
  }
  function draw() {
    const list = shown(), terms = [...new Set(list.flatMap(l => l.lease_months || []))].sort((a, b) => a - b), kept = Number(leaseSelect.value) || 12, options = terms.length ? terms : [12];
    leaseSelect.replaceChildren(...options.map(m => h('option', { value: m, selected: m === (options.includes(kept) ? kept : options[0]) }, m + ' months')));
    renderEstimate();
  }
  function renderEstimate() {
    const list = shown(), rent = range(list, 'rent'), fee = range(list, 'application_fee'), admin = range(list, 'admin_fee'), deposit = range(list, 'deposit'), plus = list.some(l => l.rent_from) ? '+' : '';
    const moveIn = list.map(l => (l.admin_fee || 0) + (l.deposit || 0)), once = admin || deposit ? range(moveIn.map(v => ({ v })), 'v').text : MISSING, months = Number(leaseSelect.value);
    const row = (name, r, extra = '') => [h('dt', {}, name), h('dd', {}, r ? r.text + extra : MISSING)];
    const box = (title, ...rows) => h('section', { class: 'cost-box' }, h('h4', {}, title), h('dl', {}, rows));
    estimate.replaceChildren(h('dl', { class: 'cost-totals' }, [['Monthly costs', rent.text + plus], ['Application costs', fee ? fee.text : MISSING], ['Move-in costs', once]].map(([name, text]) => h('div', {}, h('dt', {}, name), h('dd', {}, text)))),
      box('Monthly costs', row('Base rent', rent, plus), h('dt', {}, 'Rent over ' + months + ' months'), h('dd', {}, range(list.map(l => ({ v: l.rent * months })), 'v').text + plus)),
      box('Application costs', row('Application fee', fee)), box('Move-in costs', row('Administration fee', admin), row('Security deposit', deposit)),
      box('Optional pet costs', optional.length ? optional.flatMap(p => [h('dt', {}, PET_NAME[p.pet]), h('dd', {}, [p.monthly_rent && span(p.monthly_rent) + ' a month', p.one_time_fee && span(p.one_time_fee) + ' once', p.deposit?.to && span(p.deposit) + ' deposit'].filter(Boolean).join(', '))]) : [h('dt', {}, 'Pet fees'), h('dd', {}, absentButton('extra_fees'))]),
      h('p', { class: 'fine' }, 'Only published amounts are added up. Utilities, parking, insurance and pet charges are not included.'));
  }
  leaseSelect.addEventListener('change', renderEstimate); fill(listing.id);
  return [sizes.length > 1 ? h('div', { class: 'size-tabs', role: 'group', 'aria-label': 'Home size for the estimate' }, tabs) : null,
    h('div', { class: 'cost-pick' }, homes.length > 1 ? h('label', {}, 'Home', homeSelect) : null, h('label', {}, 'Lease length', leaseSelect)), estimate];
}
// What the building's page publishes for all of its homes.
const PET_NAME = { dogs: 'Dogs', cats: 'Cats', small_dogs: 'Small dogs', large_dogs: 'Large dogs', other: 'Other pets' };
const span = r => (r.from === r.to ? money(r.from) : money(r.from) + ' – ' + money(r.to));
const petLine = p => (!p.allowed ? 'Not allowed' : ['Allowed', p.max_number && 'up to ' + p.max_number, p.weight_limit_lbs && 'to ' + p.weight_limit_lbs + ' lbs', p.monthly_rent && span(p.monthly_rent) + ' a month each',
  p.one_time_fee && span(p.one_time_fee) + ' one-time fee', p.deposit && (p.deposit.to ? span(p.deposit) + ' deposit' : 'no pet deposit')].filter(Boolean).join(', '));
const PLACES = { shopping: 'Grocery & shopping', restaurants: 'Restaurants & cafes', fitness: 'Fitness & recreation', medical: 'Hospitals & medical' };
function nearbyPlaces(places) {
  return Object.keys(PLACES).filter(g => places.some(p => p.group === g)).map((g, i) => { const here = places.filter(p => p.group === g), first = here[0];
    return h('details', { class: 'places', open: i === 0 }, h('summary', {}, h('b', {}, PLACES[g]), h('span', { class: 'muted' }, plural(here.length, 'place') + ', nearest ' + first.name + ' ' + first.miles + ' mi away')),
      h('table', { class: 'place-table' }, h('thead', {}, h('tr', {}, ['Place', 'Distance', 'Walk', 'Drive'].map(t => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, here.map(p => h('tr', {}, h('th', { scope: 'row' }, p.name), h('td', {}, p.miles + ' mi'), h('td', {}, p.walk_minutes === null ? '—' : p.walk_minutes + ' min'), h('td', {}, p.drive_minutes + ' min')))))); });
}
// Homes of one building that share beds, baths and size read as one floor plan.
function floorPlans(homes) {
  const plans = new Map();
  for (const l of homes) { const key = [l.bedrooms, l.bathrooms, l.sqft].join('|'); if (!plans.has(key)) plans.set(key, []); plans.get(key).push(l); }
  return h('ul', { class: 'plans' }, [...plans.values()].map(list => { const l = list.reduce((a, b) => (b.rent < a.rent ? b : a));
    return h('li', {}, link('/listing/' + l.id, {}, h('b', {}, home(l).join(', '))), h('span', {}, 'From ' + money(l.rent)), h('span', { class: 'muted' }, plural(list.length, 'home') + ' available')); }));
}
// Questions a renter asks first, answered from this listing's own data only.
function questions(listing, homes, facts) {
  const name = listing.building || listing.address, rents = homes.map(l => l.rent), [low, high] = [Math.min(...rents), Math.max(...rents)], petRule = homes.find(l => l.pets)?.pets, shops = facts ? facts.nearby.filter(p => p.group === 'shopping') : [];
  return [
    ['Where is ' + name + '?', listing.address + ', in ' + hoodName(listing.neighborhood) + '.'],
    ['What does it cost to rent at ' + name + '?', (low === high ? 'Rent is ' + money(low) : 'Rents run from ' + money(low) + ' to ' + money(high)) + (homes.some(l => l.rent_from) ? ' and can be higher, because the listing gives starting rents.' : ' a month.')],
    facts?.pet_terms.length ? ['Does ' + name + ' allow pets?', facts.pet_terms.map(p => PET_NAME[p.pet] + ': ' + petLine(p).toLowerCase()).join('. ') + '.'] : petRule && ['Does ' + name + ' allow pets?', PETS[petRule] + '.'],
    listing.application_fee !== null && ['What does it cost to apply?', listing.application_fee === 0 ? 'There is no application fee.' : 'The application fee is ' + money(listing.application_fee) + '.'],
    facts?.schools.length && ['Which schools are near ' + name + '?', facts.schools.map(x => x.name + ' (' + x.miles + ' mi)').join(', ') + '. Check with the school district which school serves the address.'],
    shops.length && ['Where can I shop near ' + name + '?', shops.slice(0, 3).map(p => p.name + ' (' + p.miles + ' mi)').join(', ') + '.'],
  ].filter(Boolean).map(([q, a]) => h('details', { class: 'question' }, h('summary', {}, q), h('p', {}, a)));
}
async function listingPage(id) {
  shell('search', spinner());
  const [saved, { listing, building_facts: facts }, slots, policies] = await Promise.all([savedIds(), read('lintel.listings.get', { id }), read('lintel.tours.slots', { id }).catch(() => ({ slots: [] })), read('lintel.policies.get')]);
  if (!listing) throw new Error('This listing does not exist.');
  const withdrawn = listing.status === 'withdrawn';
  const others = (await searchAll({ neighborhood: listing.neighborhood })).items.filter(l => l.id !== listing.id && buildingKey(l) === buildingKey(listing));
  const homes = [listing, ...others].sort((a, b) => a.bedrooms - b.bedrooms || a.rent - b.rent), sizes = [...new Set(homes.map(l => l.bedrooms))];
  const petRule = homes.find(l => l.pets)?.pets;
  const back = h('div', { class: 'detail-actions-row' },
    h('button', { class: 'back', type: 'button', onclick: () => (history.length > 1 ? history.back() : go('/rentals')) }, 'Back to search'),
    h('div', { class: 'detail-actions' },
      h('button', { class: 'share', type: 'button', onclick: async e => { await navigator.clipboard?.writeText(location.href).catch(() => {}); toast('Link copied: ' + location.pathname, 'ok'); } }, icon('share'), 'Share'), listing.status === 'withdrawn' && !saved.has(listing.id) ? null : heart(listing, saved, true)));
  let chosenTab = null;      // the tab last clicked: a short last section may not reach the top
  const tabs = h('nav', { class: 'detail-tabs', 'aria-label': 'Listing sections' },
    [['pricing', 'Available units'], ...(listing.description ? [['special', "What's special"]] : []), ['facts', 'Facts, features & policies'], ['neighborhood', 'Neighborhood'], ['calculator', 'Cost calculator']]
      .map(([anchor, text]) => h('a', { href: '#' + anchor, class: 'tab', onclick: e => { e.preventDefault(); chosenTab = e.currentTarget; document.getElementById(anchor)?.scrollIntoView({ behavior: 'instant', block: 'start' }); } }, text)));
  const bar = h('div', { class: 'detail-bar' }, back, tabs);
  // The neighborhood on the street map, for a listing that publishes its position.
  const centres = listing.latitude === null ? { city: null } : await mapCentres([listing.neighborhood], [listing.latitude, listing.longitude]);
  const areaMap = centres.city ? await cityMap({ city: centres.city, viewKey: 'listing' + buildingKey(listing), el: h, closest: 14.5, badge: null, hoods: Object.entries(centres.table).map(([n, at]) => [hoodName(n), at]),
    places: [{ key: listing.id, lat: listing.latitude, lng: listing.longitude }], makePin: () => h('span', { class: 'pin here', role: 'img', 'aria-label': 'Location of ' + (listing.building || listing.address) }, listing.building || 'This home'), makeCluster: () => h('span') }).catch(() => null) : null;
  if (areaMap) areaMap.setAttribute('aria-label', 'Map of the neighborhood');
  const amenities = homes.find(l => l.amenities)?.amenities || null;
  const group = (title, ...blocks) => h('div', { class: 'fact-group' }, h('h4', { class: 'fact-title' }, title), h('div', { class: 'facts-grid' }, blocks));
  const amenityList = names => { const has = Object.keys(names).filter(k => amenities.includes(k)); return h('ul', { class: 'ticks' }, has.map(k => h('li', {}, names[k]))); };
  const inGroup = names => amenities && Object.keys(names).some(k => amenities.includes(k));

  const left = h('div', { class: 'detail-main' },
    h('div', { class: 'detail-head' },
      withdrawn ? h('span', { class: 'flag off' }, 'No longer available') : h('span', { class: 'flag' }, listing.available_from ? 'Available ' + day(listing.available_from) : 'For rent'),
      h('h1', {}, listing.building || listing.address), listing.building ? h('p', { class: 'detail-address' }, listing.address) : null,
      h('p', { class: 'subhead' }, [listing.url ? h('a', { href: listing.url, target: '_blank', rel: 'noopener noreferrer' }, 'Original listing') : null, listing.phone ? h('a', { href: 'tel:' + listing.phone.replace(/[^0-9+]/g, '') }, listing.phone) : null, hoodName(listing.neighborhood),
        listing.landlord.name === listing.building ? null : 'Listed by ' + listing.landlord.name, listing.agent ? 'Agent ' + listing.agent.name : null].filter(Boolean).flatMap((x, i) => (i ? [' · ', x] : [x]))),
      h('div', { class: 'headline-price' }, h('span', { class: 'price' }, price(listing)), h('span', { class: 'muted' }, home(listing).join(' · ')))),
    h('ul', { class: 'fact-tiles' }, [['building', homes.length > 1 ? BUILDING_TYPE[listing.home_type] : HOME_TYPE[listing.home_type]], ['bed', sizes.length > 1 ? bedWord(sizes[0]).replace(/ beds?$/, '') + '–' + bedWord(sizes[sizes.length - 1]) : bedWord(sizes[0])], ['paw', petRule && PETS[petRule]],
      ['transit', listing.walk_to_transit_minutes === null ? listing.transit_score && 'Transit score ' + listing.transit_score : listing.walk_to_transit_minutes + ' min walk to transit'], ['calendar', listing.lease_months && leaseText(listing.lease_months) + ' month lease']].filter(([, text]) => text)
      .map(([icon, text]) => h('li', { class: 'fact-tile' }, h('span', { class: 'tile-icon ti-' + icon, 'aria-hidden': 'true' }), text))),
    h('section', { id: 'pricing', class: 'pricing-section block' }, h('h3', {}, 'Pricing & availability'), facts?.offer && !withdrawn ? h('div', { class: 'offer' }, h('b', {}, 'Special offer'), h('p', {}, facts.offer)) : null, homes.length > 1 ? [unitTable(homes, listing), h('h4', { class: 'this-home' }, 'This home')] : null,
      h('div', { class: 'unit' }, h('div', { class: 'unit-head' }, h('h4', {}, home(listing).join(', ')), h('span', { class: 'price' }, price(listing))),
        h('dl', { class: 'facts' }, h('dt', {}, 'Available'), h('dd', {}, listing.available_from ? day(listing.available_from) : MISSING), h('dt', {}, 'Lease terms'), h('dd', {}, listing.lease_months ? listing.lease_months.map(m => plural(m, 'month')).join(', ') : MISSING),
          h('dt', {}, 'Deposit'), h('dd', {}, listing.deposit === null ? MISSING : money(listing.deposit)), h('dt', {}, 'Application fee'), h('dd', {}, listing.application_fee === null ? MISSING : listing.application_fee === 0 ? 'None' : money(listing.application_fee) + ' (covers further applications for ' + policies.policies.application_fee_window_days + ' days)')))),
    h('section', { id: 'floor-plans', class: 'plans-section block' }, h('h3', {}, 'Floor plans'), floorPlans(homes), absentButton('floor_plans', 'absent')),
    listing.description ? h('section', { id: 'special', class: 'special-section block' }, h('h3', {}, "What's special"), h('p', {}, listing.description)) : null,
    h('section', { id: 'facts', class: 'facts-section block' }, h('h3', {}, 'Facts, features & policies'),
      inGroup(BUILDING_AMENITIES) ? h('div', { class: 'fact-group' }, h('h4', { class: 'fact-title' }, 'Building amenities'), amenityList(BUILDING_AMENITIES)) : null,
      inGroup(UNIT_FEATURES) ? h('div', { class: 'fact-group' }, h('h4', { class: 'fact-title' }, 'Unit features'), amenityList(UNIT_FEATURES)) : null,
      group('Policies',
        h('div', { class: 'fact-docs' }, h('h5', {}, 'Application requirements'), h('ul', {}, listing.required_documents.map(d => h('li', {}, DOCS[d] || label(d))))),
        h('div', { class: 'fact-pets' }, h('h5', {}, 'Pets'), facts?.pet_terms.length ? h('ul', {}, facts.pet_terms.map(p => h('li', {}, h('b', {}, PET_NAME[p.pet] + ' '), petLine(p)))) : h('p', {}, listing.pets ? PETS[listing.pets] : MISSING)),
        h('div', { class: 'fact-parking' }, h('h5', {}, 'Parking'), facts?.parking.length ? h('ul', {}, facts.parking.map(p => h('li', {}, p))) : h('p', {}, MISSING)),
        h('div', { class: 'fact-utilities' }, h('h5', {}, 'Utilities included in rent'), h('p', {}, facts?.utilities_included.length ? facts.utilities_included.join(', ') : MISSING)),
        h('div', { class: 'fact-lease' }, h('h5', {}, 'Lease terms'), h('p', {}, listing.lease_months ? leaseText(listing.lease_months) + ' months' : MISSING)),
        h('div', { class: 'fact-listing' }, h('h5', {}, 'Listing'), h('p', {}, listing.listed_date_published ? 'Listed ' + day(listing.listed_at) : 'Listing date: ' + MISSING.toLowerCase()))),
      amenities ? null : h('p', { class: 'fine' }, 'This listing does not publish its amenities.')),
    withdrawn || listing.landlord.name === 'The landlord' ? null : h('section', { class: 'office-card' }, h('h3', {}, listing.landlord.name), h('p', { class: 'muted' }, listing.agent ? 'Agent: ' + listing.agent.name : 'Leasing office'),
      listing.phone ? h('p', {}, h('b', {}, 'Phone number '), h('a', { href: 'tel:' + listing.phone.replace(/[^0-9+]/g, '') }, listing.phone)) : null,
      facts?.office_hours.length ? h('dl', { class: 'hours' }, facts.office_hours.flatMap(x => [h('dt', {}, x.days), h('dd', {}, x.hours)])) : absentButton('hours'),
      h('button', { type: 'button', class: 'primary wide', onclick: () => { const days = document.querySelector('#tour .day, #tour button'); days?.scrollIntoView({ block: 'center' }); days?.focus(); } }, 'See tour times')),
    h('section', { id: 'neighborhood', class: 'neighborhood-section block' }, h('h3', {}, 'Neighborhood: ' + hoodName(listing.neighborhood)), areaMap && h('div', { class: 'area-map' }, areaMap),
      listing.walk_to_transit_minutes === null ? null : h('p', {}, listing.walk_to_transit_minutes + ' minutes on foot to the nearest transit stop.'),
      listing.walk_score === null && listing.transit_score === null && !facts?.bike_score ? null : h('p', {}, [['Walk score', listing.walk_score], ['Transit score', listing.transit_score], ['Bike score', facts ? facts.bike_score : null]].filter(([, v]) => v !== null).map(([k, v]) => k + ' ' + v + ' of 100').join(' · ')), link('/rentals?neighborhood=' + encodeURIComponent(listing.neighborhood), {}, 'See all rentals in ' + hoodName(listing.neighborhood)),
      h('h4', {}, 'Nearby places'), facts?.nearby.length ? nearbyPlaces(facts.nearby) : absentButton('nearby'), ' ', absentButton('travel'),
      h('h4', {}, 'Nearby schools'), facts?.schools.length ? [h('ul', { class: 'schools' }, facts.schools.map(x => h('li', {}, h('b', {}, x.name), h('span', { class: 'muted' }, 'Grades ' + x.grades + ' • ' + x.miles + ' miles')))), h('p', { class: 'fine' }, 'Lintel shows no school ratings. They belong to the rating company.')] : absentButton('schools')),
    h('section', { id: 'calculator', class: 'calculator-section block' }, h('h3', {}, 'Cost calculator'), costCalculator(homes, listing, facts)),
    h('section', { id: 'questions', class: 'questions-section block' }, h('h3', {}, 'Frequently asked questions'), questions(listing, homes, facts)));

  const right = h('aside', { class: 'detail-side', id: 'tour' }, withdrawn ? h('div', { class: 'side-card' }, h('h3', {}, 'This listing is closed'), h('p', {}, 'The landlord withdrew it on ' + day(listing.withdrawn_at) + '.')) : tourPanel(listing, slots.slots || []));
  shell('search', h('article', { class: 'detail layer' }, bar, gallery(listing), h('div', { class: 'detail-cols' }, left, right)));
  // The bar lies over the picture; once the picture scrolls away it turns solid and shows the section tabs.
  const scroller = document.querySelector('.main'), sections = [...tabs.children].map(t => [t, document.getElementById(t.hash.slice(1))]);
  const onScroll = () => {
    bar.classList.toggle('solid', scroller.scrollTop > bar.nextElementSibling.offsetHeight - 60);
    const line = scroller.getBoundingClientRect().top + 150, end = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
    const reached = sections.filter(([, x]) => x.getBoundingClientRect().top <= line), now = (end && chosenTab) || (reached.pop() || sections[0])[0];
    for (const [t] of sections) if (t === now) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
  };
  scroller.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (location.hash === '#tour') document.getElementById('tour')?.scrollIntoView({ block: 'start' });
}
function tourPanel(listing, slots) {
  let chosen = null;
  const days = [...new Set(slots.map(s => s.start.slice(0, 10)))];
  const times = h('div', { class: 'times' });
  const requestButton = h('button', { class: 'primary wide', type: 'button', disabled: true, onclick: () => act(requestButton, async () => {
    if (needSignIn()) return;
    const { quote } = await read('lintel.tours.book.preview', { id: chosen.id });
    confirmDialog('Confirm your tour', [
      ['Home', quote.address], ['Date', day(quote.start)], ['Time', clock(quote.start) + ' – ' + clock(quote.end)], ['With', quote.agent_name || listing.landlord.name],
    ], 'Confirm tour', async () => {
      await write('lintel.tours.book.confirm', { id: chosen.id, quote });
      toast('Tour confirmed for ' + day(quote.start) + ' at ' + clock(quote.start) + '.', 'ok'); go('/plan/tours');
    });
  }) }, 'Request this time');
  const showDay = date => {
    times.replaceChildren(...slots.filter(s => s.start.startsWith(date)).map(s =>
      h('button', { type: 'button', class: 'time', 'aria-pressed': 'false', dataset: { slot: s.id }, onclick: e => {
        chosen = s; times.querySelectorAll('.time').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); requestButton.disabled = false;
      } }, clock(s.start))));
  };
  const dayButtons = h('div', { class: 'days' }, days.map((d, i) => h('button', { type: 'button', class: 'day' + (i === 0 ? ' on' : ''), onclick: e => {
    e.currentTarget.parentNode.querySelectorAll('.day').forEach(b => b.classList.toggle('on', b === e.currentTarget)); chosen = null; requestButton.disabled = true; showDay(d);
  } }, h('span', { class: 'dow' }, DAYS[parts(d).weekday]), h('span', { class: 'dom' }, parts(d).d), h('span', { class: 'mon' }, MONTHS[parts(d).mo - 1]))));
  if (days.length) showDay(days[0]);
  const note = h('textarea', { rows: 3, maxlength: 2000, required: true, 'aria-label': 'Message' }, 'I am interested in ' + listing.address + '. Is it available?');
  const moveIn = h('input', { type: 'date', 'aria-label': 'Move-in date' }), sendButton = h('button', { class: 'primary wide', type: 'submit' }, 'Check availability');
  const contact = h('form', { class: 'contact', onsubmit: e => { e.preventDefault(); act(sendButton, async () => {
    if (needSignIn()) return;
    await write('lintel.messages.send', { id: listing.id, text: note.value, ...(moveIn.value ? { desired_move_in: moveIn.value } : {}) });
    toast('Message sent. The answer will show up in your Inbox.', 'ok'); go('/messages/' + listing.id);
  }); } }, h('label', {}, 'Move-in date (optional)', moveIn), h('label', {}, 'Message', note), sendButton);
  const apply = h('button', { class: 'secondary wide', type: 'button', onclick: () => act(apply, async () => {
    if (needSignIn()) return;
    const r = await write('lintel.applications.start', { id: listing.id });
    toast('Application started.', 'ok'); go('/plan/applications/' + r.id);
  }) }, 'Apply now');
  return h('div', { class: 'side-card' }, h('h3', {}, 'Contact property'), listing.phone ? h('a', { class: 'button secondary wide call', href: 'tel:' + listing.phone.replace(/[^0-9+]/g, '') }, 'Call ' + listing.phone) : null, contact, h('h4', {}, 'Request a tour'),
    slots.length ? [h('p', { class: 'muted' }, 'Pick a day and a time. The time is held for you only when you confirm.'), dayButtons, times, requestButton]
      : h('p', { class: 'muted' }, 'No tour times are open for this home right now.'),
    h('div', { class: 'or' }, 'or'), apply,
    h('p', { class: 'fine' }, listing.application_fee === null ? 'This home does not publish an application fee, so Lintel charges none.' : listing.application_fee === 0 ? 'No application fee.' : 'Application fee ' + money(listing.application_fee) + ', charged once when you submit.'));
}
function confirmDialog(title, rows, action, onConfirm) {
  const dialog = h('dialog', { class: 'modal', 'aria-label': title });
  const confirm = h('button', { class: 'primary', type: 'button', onclick: () => act(confirm, async () => { await onConfirm(); dialog.close(); dialog.remove(); }) }, action);
  dialog.append(h('div', { class: 'modal-head' }, h('h2', {}, title), h('button', { class: 'icon-button close', type: 'button', 'aria-label': 'Close', onclick: () => { dialog.close(); dialog.remove(); } })),
    h('div', { class: 'quote' }, rows.map(([k, v]) => h('div', { class: 'quote-row' }, h('span', { class: 'quote-label' }, k), h('span', { class: 'quote-value' }, v)))),
    h('div', { class: 'modal-foot' }, h('button', { class: 'ghost', type: 'button', onclick: () => { dialog.close(); dialog.remove(); } }, 'Cancel'), confirm));
  document.body.append(dialog); dialog.showModal();
}

// ------------------------------------------------------------ updates
// The past digests are listed only once the reader opens them; a closed list is not laid out.
function pastDigests(digests) {
  return h('ul', { class: 'mini-list digests' }, digests.slice().reverse().map(d => h('li', { dataset: { digest: d.id } }, h('b', {}, day(d.created_at) + ': ' + plural(d.listing_ids.length, 'listing')),
    // The digest's own lines, one per listing, each linked to the listing it names.
    h('ul', {}, d.text.split('\n').slice(1).map((line, i) => h('li', {}, d.listing_ids[i] ? link('/listing/' + d.listing_ids[i], {}, line) : line))))));
}
async function updatesPage() {
  if (needSignIn()) return;
  shell('updates', spinner());
  const [{ saved_searches: all }, { alerts }] = await Promise.all([read('lintel.saved_searches.list'), read('lintel.alerts.list')]);
  const searches = all.filter(s => s.status === 'active');
  const rows = searches.map(s => {
    const alert = alerts.find(a => (a.saved_search_id || a.id) === s.id) || { pending: [], digests: [] };
    const { neighborhood, ...others } = s.criteria, results = '/rentals?' + criteriaQuery(s.criteria);
    const more = h('div', { class: 'saved-more', hidden: true },
      h('p', { class: 'muted' }, 'Saved ' + day(s.created_at) + ' · ' + (s.current_matches === 1 ? '1 current match' : s.current_matches + ' current matches') + ' · ' + (s.last_digest_at ? 'last digest ' + day(s.last_digest_at) : 'no digest yet')),
      alert.pending.length ? [h('h4', {}, 'New and changed since your last digest'), h('ul', { class: 'mini-list' }, alert.pending.map(p => h('li', {}, link('/listing/' + (p.listing_id || p.id), {}, p.address), ' ', h('span', { class: 'tag' }, label(p.change || p.kind || 'new')))))] : h('p', {}, s.last_digest_at ? 'No new matches since your last digest.' : 'No new matches yet.'),
      alert.digests.length ? [h('h4', {}, 'Past digests'), pastDigests(alert.digests)] : null);
    const toggle = h('button', { class: 'link-button saved-toggle', type: 'button', 'aria-expanded': 'false', onclick: () => { more.hidden = !more.hidden; toggle.setAttribute('aria-expanded', String(!more.hidden)); } }, icon('list'), 'Matches & digests');
    const del = h('button', { class: 'link-button', type: 'button', onclick: () => act(del, async () => { await write('lintel.saved_searches.delete', { id: s.id }); toast('Saved search deleted.', 'ok'); route(); }) }, icon('trash'), 'Delete');
    return h('li', { class: 'saved', dataset: { search: s.id } }, h('div', { class: 'saved-row' },
      h('h3', {}, link(results, {}, neighborhood ? 'For rent in ' + hoodName(neighborhood) : 'For rent'), Object.keys(others).length ? h('span', { class: 'saved-criteria' }, describeCriteria(others)) : null),
      alert.pending.length ? h('span', { class: 'badge solid' }, alert.pending.length + ' new') : null, h('span', { class: 'muted' }, 'Daily digest is ', h('b', {}, 'ON')), toggle, link(results + '&edit=' + encodeURIComponent(s.id), { class: 'link-button' }, icon('edit'), 'Edit'), del), more);
  });
  shell('updates', h('div', { class: 'page wide updates-page' }, h('div', { class: 'page-head' }, h('h1', {}, 'Updates'), link('/rentals', { class: 'new-search' }, icon('search'), 'New search')),
    searches.length ? h('ul', { class: 'saved-list' }, rows) : h('div', { class: 'empty' }, h('h3', {}, 'No saved searches yet'), h('p', {}, 'Set filters on the search page and choose Save search.'), link('/rentals', { class: 'button primary' }, 'Start searching'))));
}
function describeCriteria(c) {
  const bits = [];
  if (c.neighborhood) bits.push(c.neighborhood);
  if (c.min_bedrooms !== undefined) bits.push(beds(c.min_bedrooms) + '+');
  if (c.bedrooms !== undefined) bits.push(beds(c.bedrooms));
  if (c.min_bathrooms) bits.push(c.min_bathrooms + '+ ba');
  if (c.min_rent || c.max_rent) bits.push((c.min_rent ? money(c.min_rent) : '$0') + '–' + (c.max_rent ? money(c.max_rent) : 'any'));
  if (c.home_type) bits.push(HOME_TYPES[c.home_type]);
  if (c.pets) bits.push(PETS[c.pets]);
  if (c.lease_months) bits.push(c.lease_months + ' mo lease');
  if (c.move_in_by) bits.push('move in by ' + shortDay(c.move_in_by));
  if (c.amenities) bits.push(c.amenities.map(amenity).join(', '));
  return bits.length ? bits.join(' · ') : 'All rentals';
}

// --------------------------------------------------------------- plan
const PLAN_TABS = [['tours', 'Tours'], ['applications', 'Applications'], ['lease', 'Lease'], ['renewal', 'Renewal'], ['offers', 'Landlord offers'], ['notice', 'Notice to vacate'], ['payments', 'Payments']];
function planShell(tab, ...content) {
  shell(tab === 'tours' ? 'tours' : 'plan', h('div', { class: 'page' }, h('h1', {}, 'My rentals'),
    h('nav', { class: 'plan-tabs', 'aria-label': 'My rentals' }, PLAN_TABS.map(([id, text]) => link('/plan/' + id, { class: 'tab' + (tab === id ? ' on' : ''), 'aria-current': tab === id ? 'page' : null }, text))),
    h('div', { class: 'plan-body' }, ...content)));
}
async function toursTab() {
  const { tours } = await read('lintel.tours.list', {});
  const at = t => Date.parse(t.start);   // the next tour first; past ones newest first
  const upcoming = tours.filter(t => t.status === 'confirmed').sort((a, b) => at(a) - at(b)), past = tours.filter(t => t.status !== 'confirmed').sort((a, b) => at(b) - at(a));
  const row = t => h('li', { class: 'row-card', dataset: { tour: t.id } },
    h('div', { class: 'when' }, h('span', { class: 'dom' }, parts(t.start).d), h('span', { class: 'mon' }, MONTHS[parts(t.start).mo - 1])),
    h('div', { class: 'grow' }, link('/listing/' + t.listing_id, { class: 'strong' }, t.address), h('p', { class: 'muted' }, day(t.start) + ', ' + clock(t.start) + ' – ' + clock(t.end) + (t.agent ? ' · with ' + t.agent.name : '')),
      t.status === 'cancelled' ? h('p', { class: 'muted' }, 'Cancelled by ' + (t.cancelled_by || 'you') + (t.cancel_reason ? ': ' + t.cancel_reason : '')) : null),
    h('span', { class: 'status ' + t.status }, label(t.status)),
    h('div', { class: 'row' }, t.status === 'confirmed' ? [rescheduleButton(t), cancelTourButton(t)] : null, icsButton(t)));
  planShell('tours', h('section', {}, h('h2', {}, 'Upcoming tours'), upcoming.length ? h('ul', { class: 'rows' }, upcoming.map(row)) : h('p', { class: 'muted' }, 'No upcoming tours. ', link('/rentals', {}, 'Find a home to tour.'))),
    h('section', {}, h('h2', {}, 'Past and cancelled'), past.length ? h('ul', { class: 'rows' }, past.map(row)) : h('p', { class: 'muted' }, 'Nothing yet.')));
}
function icsButton(t) {
  const b = h('button', { class: 'ghost', type: 'button', onclick: () => act(b, async () => {
    const r = await read('lintel.tours.export_ics', { id: t.id });
    const url = URL.createObjectURL(new Blob([r.ics || r.text || ''], { type: 'text/calendar' }));
    const name = 'tour-' + t.start.slice(0, 10) + '-' + t.address.split(',')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.ics';
    const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Calendar file ready: ' + name, 'ok');
  }) }, 'Add to calendar');
  return b;
}
function cancelTourButton(t) {
  const b = h('button', { class: 'ghost danger', type: 'button', onclick: () => confirmDialog('Cancel this tour?', [['Home', t.address], ['When', day(t.start) + ', ' + clock(t.start)]], 'Cancel tour', async () => {
    await write('lintel.tours.cancel', { id: t.id }); toast('Tour cancelled.', 'ok'); route();
  }) }, 'Cancel');
  return b;
}
function rescheduleButton(t) {
  const b = h('button', { class: 'ghost', type: 'button', onclick: () => act(b, async () => {
    const { slots } = await read('lintel.tours.slots', { id: t.listing_id });
    const select = h('select', { 'aria-label': 'New time' }, slots.map(s => h('option', { value: s.id }, day(s.start) + ', ' + clock(s.start))));
    if (!slots.length) { toast('No other times are open for this home.', 'error'); return; }
    const dialog = h('dialog', { class: 'modal', 'aria-label': 'Reschedule tour' });
    const save = h('button', { class: 'primary', type: 'button', onclick: () => act(save, async () => { await write('lintel.tours.reschedule', { id: t.id, slot_id: select.value }); dialog.close(); dialog.remove(); toast('Tour moved.', 'ok'); route(); }) }, 'Move tour');
    dialog.append(h('div', { class: 'modal-head' }, h('h2', {}, 'Reschedule tour'), h('button', { class: 'icon-button close', type: 'button', 'aria-label': 'Close', onclick: () => { dialog.close(); dialog.remove(); } })),
      h('p', {}, t.address), h('label', {}, 'New time ', select), h('div', { class: 'modal-foot' }, save));
    document.body.append(dialog); dialog.showModal();
  }) }, 'Reschedule');
  return b;
}
async function applicationsTab() {
  const { applications } = await read('lintel.applications.list');
  planShell('applications', h('section', {}, h('h2', {}, 'Applications'),
    applications.length ? h('ul', { class: 'rows' }, applications.slice().reverse().map(a => h('li', { class: 'row-card', dataset: { application: a.id } },
      h('div', { class: 'grow' }, link('/plan/applications/' + a.id, { class: 'strong' }, a.address), h('p', { class: 'muted' }, a.submitted_at ? 'Submitted ' + day(a.submitted_at) : 'Started ' + day(a.created_at)),
        a.landlord_note ? h('p', { class: 'note' }, a.landlord_note) : null),
      h('span', { class: 'status ' + a.status }, label(a.status)), link('/plan/applications/' + a.id, { class: 'button secondary' }, a.status === 'draft' ? 'Continue' : 'View'))))
      : h('p', { class: 'muted' }, 'You have not applied anywhere yet.')));
}
async function applicationPage(id) {
  const { application: a } = await read('lintel.applications.get', { id });
  const draft = a.status === 'draft';
  const docKind = h('select', { 'aria-label': 'Document type' }, Object.entries(DOCS).map(([k, v]) => h('option', { value: k, selected: a.missing_documents[0] === k }, v)));
  const docName = h('input', { type: 'text', placeholder: 'Name shown to the landlord', 'aria-label': 'Document name', maxlength: 200 });
  const addDoc = h('button', { class: 'secondary', type: 'submit' }, 'Add document');
  const moveIn = h('input', { type: 'date', value: a.desired_move_in || '', 'aria-label': 'Desired move-in date' });
  const months = h('input', { type: 'number', min: 1, max: 36, value: a.desired_lease_months ?? '', 'aria-label': 'Desired lease length in months' });
  const saveDetails = h('button', { class: 'secondary', type: 'submit' }, 'Save details');
  const submit = h('button', { class: 'primary', type: 'button', disabled: !draft, onclick: () => act(submit, async () => {
    const { quote } = await read('lintel.applications.submit.preview', { id });
    confirmDialog('Submit application', [['Home', a.address], ['Application fee', money(quote.fee)], ['Why', quote.fee_covered_by ? 'Covered by a fee you already paid, until ' + day(quote.fee_covered_until) : quote.fee ? 'Charged once when you submit' : quote.fee_published ? 'This home has no application fee' : 'This home does not publish an application fee'], ['Missing documents', quote.missing_documents.map(k => DOCS[k] || k).join(', ') || 'None'], ['Documents', a.documents.map(d => d.name).join(', ') || 'None']],
      quote.fee ? 'Submit and pay' : 'Submit', async () => { await write('lintel.applications.submit.confirm', { id, quote }); toast('Application submitted.', 'ok'); route(); });
  }) }, 'Review and submit');
  const withdraw = h('button', { class: 'ghost danger', type: 'button', disabled: !['draft', 'received', 'more_info_needed'].includes(a.status), onclick: () => confirmDialog('Withdraw this application?', [['Home', a.address]], 'Withdraw', async () => {
    await write('lintel.applications.withdraw', { id }); toast('Application withdrawn.', 'ok'); route();
  }) }, 'Withdraw');
  const steps = ['draft', 'received', 'approved'];
  planShell('applications', h('section', { class: 'application' },
    link('/plan/applications', { class: 'back-link' }, 'All applications'),
    h('h2', {}, 'Application for ' + a.address), h('p', {}, h('span', { class: 'status ' + a.status }, label(a.status)), ' ', a.landlord_note ? h('span', { class: 'note' }, a.landlord_note) : null),
    h('ol', { class: 'stepper' }, steps.map(s => h('li', { class: steps.indexOf(s) <= Math.max(0, steps.indexOf(a.status === 'more_info_needed' ? 'received' : a.status)) ? 'done' : '' }, label(s)))),
    h('div', { class: 'two-col' },
      h('div', { class: 'panel' }, h('h3', {}, 'Documents'),
        h('ul', { class: 'ticks' }, a.required_documents.map(k => h('li', { class: a.missing_documents.includes(k) ? 'missing' : 'ok' }, (DOCS[k] || label(k)) + (a.missing_documents.includes(k) ? ': missing' : ': attached')))),
        h('ul', { class: 'mini-list' }, a.documents.map(d => h('li', {}, d.name, h('span', { class: 'muted' }, ' · ' + (DOCS[d.kind] || d.kind))))),
        draft ? h('form', { class: 'inline-form', onsubmit: e => { e.preventDefault(); act(addDoc, async () => {
          if (!docName.value.trim()) throw new Error('Give the document a name.');
          await write('lintel.applications.update', { id, patch: { documents: [...a.documents.map(d => ({ kind: d.kind, name: d.name, file_id: d.file_id })), { kind: docKind.value, name: docName.value.trim(), file_id: null }] } });
          toast('Document added.', 'ok'); route();
        }); } }, docKind, docName, addDoc) : null),
      h('div', { class: 'panel' }, h('h3', {}, 'Move-in details'),
        draft ? h('form', { class: 'stack-form', onsubmit: e => { e.preventDefault(); act(saveDetails, async () => {
          await write('lintel.applications.update', { id, patch: { desired_move_in: moveIn.value || null, desired_lease_months: months.value ? Number(months.value) : null } }); toast('Details saved.', 'ok'); route();
        }); } }, h('label', {}, 'Move in on', moveIn), h('label', {}, 'Lease length (months)', months), saveDetails)
          : h('dl', { class: 'facts' }, h('dt', {}, 'Move in'), h('dd', {}, a.desired_move_in ? day(a.desired_move_in) : '—'), h('dt', {}, 'Lease'), h('dd', {}, a.desired_lease_months ? a.desired_lease_months + ' months' : '—'), h('dt', {}, 'Fee charged'), h('dd', {}, a.fee_charged === null ? '—' : money(a.fee_charged))))),
    h('div', { class: 'row end' }, withdraw, submit)));
}
async function leaseTab() {
  const r = await readOr('lintel.lease.get', {}, ['no_lease']);
  if (!r) { planShell('lease', h('p', { class: 'muted' }, 'You have no lease with a Lintel landlord.')); return; }
  const l = r.lease;
  planShell('lease', h('section', { class: 'lease' },
    h('div', { class: 'lease-head' }, h('div', {}, h('h2', {}, l.address), h('p', { class: 'muted' }, 'Landlord: ' + l.landlord.name)), h('span', { class: 'status ' + l.status }, label(l.status))),
    h('ul', { class: 'stat-row' }, [['Monthly rent', money(l.rent)], ['Lease ends', day(l.end_date)], ['Notice period', l.notice_period_days + ' days'], ['Deposit', money(l.deposit)]].map(([k, v]) => h('li', { class: 'stat' }, h('span', { class: 'stat-label' }, k), h('span', { class: 'stat-value' }, v)))),
    h('div', { class: 'two-col' },
      h('div', { class: 'panel' }, h('h3', {}, 'Key terms'), h('dl', { class: 'facts' },
        h('dt', {}, 'Term'), h('dd', {}, day(l.start_date) + ' to ' + day(l.end_date)),
        h('dt', {}, 'Break clause'), h('dd', {}, l.break_clause ? 'After ' + l.break_clause.after_months + ' months' : 'None'),
        h('dt', {}, 'Early termination'), h('dd', {}, money(l.early_termination_fee)),
        h('dt', {}, 'Renewal window'), h('dd', {}, day(l.renewal_window.opens_on) + ' to ' + day(l.renewal_window.closes_on) + (l.renewal_window.open_now ? ' (open now)' : '')),
        h('dt', {}, 'If not renewed'), h('dd', {}, label(l.default_on_lapse) + (l.month_to_month_rent ? ' at ' + money(l.month_to_month_rent) : '')),
        l.next_term ? [h('dt', {}, 'Next term'), h('dd', {}, l.next_term.term_months + ' months at ' + money(l.next_term.rent))] : null)),
      h('div', { class: 'panel' }, h('h3', {}, 'What you can do'), h('ul', { class: 'link-list' },
        h('li', {}, link('/plan/renewal', {}, 'Review renewal offers')), h('li', {}, link('/plan/offers', {}, 'Landlord offers')), h('li', {}, link('/plan/notice', {}, 'Give notice to vacate')), h('li', {}, link('/plan/payments', {}, 'Payments and fees'))))),
    h('details', { class: 'lease-text', open: true }, h('summary', {}, 'Lease document'), h('pre', {}, l.text))));
}
async function renewalTab() {
  const found = await readOr('lintel.renewal.get', {}, ['not_found', 'no_lease']);
  if (!found) { planShell('renewal', h('p', { class: 'muted' }, 'No renewal offer has been made on your lease yet.')); return; }
  const blocks = [];
  {
    const r = found.renewal, id = r.id;
    const open = r.status === 'open';
    const options = h('ul', { class: 'options' }, r.options.map(o => {
      const pick = h('button', { class: 'primary', type: 'button', disabled: !open, onclick: () => act(pick, async () => {
        const { quote } = await read('lintel.renewal.accept.preview', { id, option_id: o.option_id });
        confirmDialog('Accept ' + o.term_months + '-month renewal', [['Rent', money(quote.rent ?? o.rent) + '/mo'], ['Term', (quote.term_months ?? o.term_months) + ' months'], ['Early termination', money(quote.early_termination_fee ?? o.early_termination_fee)], ['Term dates', day(quote.start_date) + ' to ' + day(quote.end_date)], ['Total rent', money(quote.total_rent)], ['Break clause', quote.break_clause_after_months ? 'After ' + quote.break_clause_after_months + ' months' : 'None']],
          'Accept renewal', async () => { await write('lintel.renewal.accept.confirm', { id, quote }); toast('Renewal accepted.', 'ok'); route(); });
      }) }, 'Choose');
      return h('li', { class: 'option' + (r.accepted_option_id === o.option_id ? ' chosen' : ''), dataset: { option: o.option_id } }, h('span', { class: 'term' }, o.term_months + ' months'), h('span', { class: 'price' }, money(o.rent) + '/mo'),
        h('span', { class: 'muted' }, (o.break_clause_after_months ? 'Break after ' + o.break_clause_after_months + ' mo · ' : '') + 'Early termination ' + money(o.early_termination_fee)), r.accepted_option_id === o.option_id ? h('span', { class: 'status approved' }, 'Accepted') : pick);
    }));
    const term = h('input', { type: 'number', min: 1, max: 36, placeholder: '6' });
    const brk = h('input', { type: 'number', min: 1, max: 35, placeholder: 'None' });
    const note = h('input', { type: 'text', maxlength: 500, placeholder: 'Optional note to the landlord' });
    const ask = h('button', { class: 'secondary', type: 'submit', disabled: !open }, 'Ask for these terms');
    const decline = h('button', { class: 'ghost danger', type: 'button', disabled: !open, onclick: () => confirmDialog('Decline this renewal offer?', [['If unanswered', label(r.if_unanswered.default_on_lapse) + ' at ' + money(r.if_unanswered.rent) + ' from ' + day(r.if_unanswered.from_date)]], 'Decline', async () => {
      await write('lintel.renewal.decline', { id }); toast('Renewal declined.', 'ok'); route();
    }) }, 'Decline offer');
    blocks.push(h('section', { class: 'renewal', dataset: { renewal: id } },
      h('div', { class: 'lease-head' }, h('div', {}, h('h2', {}, 'Renewal offer for ' + r.address), h('p', { class: 'muted' }, 'Offered ' + day(r.issued_at) + ' · respond by ' + day(r.respond_by) + ', ' + clock(r.respond_by))), h('span', { class: 'status ' + r.status }, label(r.status))),
      options,
      h('p', { class: 'muted' }, 'If you do not answer: ' + label(r.if_unanswered.default_on_lapse) + ' at ' + money(r.if_unanswered.rent) + '/mo from ' + day(r.if_unanswered.from_date) + '.'),
      r.terms_requests.length ? h('div', {}, h('h3', {}, 'Your requests'), h('ul', { class: 'mini-list' }, r.terms_requests.map(t => h('li', {}, t.term_months + ' months' + (t.break_clause_after_months ? ', break after ' + t.break_clause_after_months : '') + ' · ' + label(t.status) + (t.answer_note ? ': ' + t.answer_note : ''))))) : null,
      open ? h('form', { class: 'inline-form', onsubmit: e => { e.preventDefault(); act(ask, async () => {
        if (!term.value) throw new Error('Enter the term you want.');
        const ask = { id, term_months: Number(term.value) };
        if (brk.value) ask.break_clause_after_months = Number(brk.value);
        if (note.value.trim()) ask.note = note.value.trim();
        await write('lintel.renewal.request_terms', ask);
        toast('Request sent to the landlord.', 'ok'); route();
      }); } }, h('span', { class: 'form-title' }, 'Want different terms?'), h('label', { class: 'field' }, 'Term (months)', term), h('label', { class: 'field' }, 'Break clause after (months)', brk), h('label', { class: 'field grow' }, 'Note', note), ask) : null,
      h('div', { class: 'row end' }, decline)));
  }
  planShell('renewal', ...blocks);
}
async function offersTab() {
  const found = await readOr('lintel.offers.list', {}, ['no_lease']);
  const offers = found ? found.offers : [];
  planShell('offers', h('section', {}, h('h2', {}, 'Landlord offers'),
    offers.length ? h('ul', { class: 'rows' }, offers.map(o => {
      const respond = decision => { const b = h('button', { class: decision === 'accept' ? 'primary' : 'ghost danger', type: 'button', disabled: o.status !== 'open', onclick: () => confirmDialog((decision === 'accept' ? 'Accept' : 'Decline') + ' this offer?', [['Offer', 'Extend the lease to ' + o.term_months + ' months'], ['Lease would end', day(o.new_end_date)], ['Credit', money(o.incentive)], ['Respond by', day(o.respond_by)]], decision === 'accept' ? 'Accept' : 'Decline', async () => {
        await write('lintel.offers.respond', { id: o.id, decision }); toast('Response sent.', 'ok'); route();
      }) }, decision === 'accept' ? 'Accept' : 'Decline'); return b; };
      return h('li', { class: 'row-card', dataset: { offer: o.id } }, h('div', { class: 'grow' }, h('p', { class: 'strong' }, 'Extend to ' + o.term_months + ' months, ' + money(o.incentive) + ' credit'), h('p', { class: 'muted' }, 'The lease at ' + o.address + ' would end ' + day(o.new_end_date) + '. Offered ' + day(o.issued_at) + ', respond by ' + day(o.respond_by) + '.')),
        h('span', { class: 'status ' + o.status }, label(o.status)), h('div', { class: 'row' }, respond('decline'), respond('accept')));
    })) : h('p', { class: 'muted' }, 'Your landlord has not made any offers.')));
}
async function noticeTab() {
  const lease = (await readOr('lintel.lease.get', {}, ['no_lease']))?.lease;
  if (!lease) { planShell('notice', h('p', { class: 'muted' }, 'You have no lease, so there is nothing to give notice on.')); return; }
  const notices = lease.notice ? [lease.notice] : [];
  const date = h('input', { type: 'date', 'aria-label': 'Move-out date', required: true });
  const check = h('button', { class: 'primary', type: 'submit' }, 'Check this date');
  const form = h('form', { class: 'inline-form', onsubmit: e => { e.preventDefault(); act(check, async () => {
    const { quote } = await read('lintel.notice.preview', { end_date: date.value });
    confirmDialog('Give notice to vacate', [['Move-out date', day(quote.end_date)], ['Earliest possible', day(quote.earliest_end_date)], ['Earliest without a charge', day(quote.earliest_penalty_free_end_date)], ['Charge', money(quote.charge) + (quote.charge_reason ? ' (' + quote.charge_reason + ')' : '')]],
      'Give notice', async () => { await write('lintel.notice.confirm', { quote }); toast('Notice given.', 'ok'); route(); });
  }); } }, h('label', {}, 'I plan to move out on ', date), check);
  planShell('notice', h('section', {}, h('h2', {}, 'Notice to vacate'),
    h('p', {}, 'Your lease asks for ' + lease.notice_period_days + ' days notice. A notice can be withdrawn within ' + (lease.notice_withdrawal_days ?? '—') + ' days of giving it.'),
    lease.status === 'notice_given' ? null : form,
    notices.length ? h('ul', { class: 'rows' }, notices.map(n => {
      const w = h('button', { class: 'ghost danger', type: 'button', disabled: n.status !== 'given', title: n.status === 'given' ? 'Can be withdrawn until ' + day(n.withdrawable_until) : null, onclick: () => confirmDialog('Withdraw your notice?', [['Move-out date', day(n.end_date)]], 'Withdraw notice', async () => { await write('lintel.notice.withdraw', { id: n.id }); toast('Notice withdrawn.', 'ok'); route(); }) }, 'Withdraw');
      return h('li', { class: 'row-card', dataset: { notice: n.id } }, h('div', { class: 'grow' }, h('p', { class: 'strong' }, 'Moving out ' + day(n.end_date)), h('p', { class: 'muted' }, 'Given ' + day(n.confirmed_at) + (n.charge ? ' · charge ' + money(n.charge) : '') + (n.status === 'given' ? ' · can be withdrawn until ' + day(n.withdrawable_until) : n.withdrawn_at ? ' · withdrawn ' + day(n.withdrawn_at) : ''))), h('span', { class: 'status ' + n.status }, label(n.status)), w);
    })) : null));
}
async function paymentsTab() {
  const p = await read('lintel.payments.schedule');
  planShell('payments', h('section', {}, h('h2', {}, 'Payments'),
    h('div', { class: 'two-col' },
      h('div', { class: 'panel' }, h('h3', {}, 'Upcoming rent'), p.upcoming_rent.length ? h('ul', { class: 'mini-list' }, p.upcoming_rent.map(r => h('li', {}, day(r.due_date) + ': ' + money(r.amount)))) : h('p', { class: 'muted' }, 'Nothing due.')),
      h('div', { class: 'panel' }, h('h3', {}, 'Application fee'), h('p', {}, p.application_fee.covered_until ? 'Your last fee covers applications until ' + day(p.application_fee.covered_until) + '.' : 'Your next application will be charged its fee.'), h('p', { class: 'muted' }, 'A paid fee covers further applications for ' + p.application_fee.window_days + ' days.'))),
    h('h3', {}, 'History'),
    h('table', { class: 'ledger' }, h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Description'), h('th', { class: 'num' }, 'Amount'))),
      h('tbody', {}, p.ledger.slice().reverse().map(e => h('tr', { dataset: { entry: e.id } }, h('td', {}, day(e.at)), h('td', {}, e.description), h('td', { class: 'num' + (/credit|refund/.test(e.kind) ? ' credit' : '') }, (/credit|refund/.test(e.kind) ? '−' : '') + money(e.amount))))))));
}

// -------------------------------------------------------- home and sign-in
async function homePage() {
  const where = h('input', { type: 'search', class: 'search-input', placeholder: 'Neighborhood', 'aria-label': 'Neighborhood' });
  shell('', h('div', { class: 'home-page' }, h('h1', {}, 'Find a home to rent'),
    h('form', { class: 'search-box', role: 'search', onsubmit: e => { e.preventDefault(); go('/rentals' + (where.value.trim() ? '?neighborhood=' + encodeURIComponent(where.value.trim()) : '')); } }, where, h('button', { class: 'icon-button magnifier', type: 'submit', 'aria-label': 'Search' })),
    h('div', { class: 'home-links' }, [['/rentals', 'All rentals'], ['/rentals?home_type=house', 'Houses'], ['/rentals?home_type=townhouse', 'Townhomes'], ['/rentals?pets=dogs', 'Dogs allowed'], ['/favorites', 'Favorites'], ['/updates', 'Saved searches']].map(([href, text]) => link(href, { class: 'button secondary' }, text)))));
}
function signInPage(create) {
  const next = new URLSearchParams(location.search).get('next') || '/';
  const enter = h('button', { class: 'primary wide', type: 'button', onclick: () => { localStorage.removeItem(SIGNED_OUT); go(/^\/(?!\/)/.test(next) ? next : '/'); } }, create ? 'Create account' : 'Sign in');
  shell('', h('div', { class: 'page narrow sign-in' }, h('h1', {}, create ? 'Sign up' : 'Sign in'), h('p', {}, 'This is a simulated sign-in. The App runs with one renter account, so there is no email or password to enter.'), enter,
    h('p', {}, create ? 'Have an account? ' : 'New here? ', link((create ? '/login' : '/signup') + '?next=' + encodeURIComponent(next), {}, create ? 'Sign in' : 'Sign up'))));
}
function absentPage(key) {
  const [title, reason] = ABSENT[key];
  shell('', h('div', { class: 'page narrow' }, h('h1', {}, title), h('p', {}, 'This is not available on Lintel. ' + reason), link('/rentals', { class: 'button primary' }, 'Search rentals')));
}

// -------------------------------------------------------------- inbox, help
const inboxTabs = on => h('nav', { class: 'plan-tabs', 'aria-label': 'Inbox' }, [['/messages', 'Messages'], ['/inbox', 'Notifications']].map(([href, text]) => link(href, { class: 'tab' + (on === href ? ' on' : ''), 'aria-current': on === href ? 'page' : null }, text)));
async function messagesPage(id) {
  shell('inbox', spinner());
  const { conversations } = await read('lintel.messages.list', id ? { id } : {});
  const send = c => {
    const text = h('textarea', { rows: 2, maxlength: 2000, required: true, 'aria-label': 'Reply' }), button = h('button', { class: 'primary', type: 'submit' }, 'Send');
    return h('form', { class: 'contact', onsubmit: e => { e.preventDefault(); act(button, async () => { await write('lintel.messages.send', { id: c.listing_id, text: text.value }); route(); }); } }, text, button);
  };
  shell('inbox', h('div', { class: 'page narrow' }, h('h1', {}, 'Inbox'), inboxTabs('/messages'),
    conversations.length ? conversations.map(c => h('section', { class: 'panel conversation', dataset: { conversation: c.listing_id } },
      h('h3', {}, link('/messages/' + c.listing_id, {}, c.landlord.name)), h('p', { class: 'muted' }, link('/listing/' + c.listing_id, {}, c.address)),
      h('ul', { class: 'thread' }, (id ? c.messages : c.messages.slice(-1)).map(m => h('li', { class: 'bubble ' + m.sender }, h('p', {}, m.text), m.desired_move_in ? h('p', { class: 'fine' }, 'Move-in date: ' + day(m.desired_move_in)) : null, h('time', {}, (m.sender === 'renter' ? 'You' : c.landlord.name) + ', ' + shortDay(m.sent_at) + ' ' + clock(m.sent_at))))),
      !id ? null : c.listing_status === 'withdrawn' ? h('p', { class: 'muted' }, 'This listing has left the market, so you cannot write to it.') : send(c)))
      : h('div', { class: 'empty' }, h('h3', {}, 'No messages yet'), h('p', {}, 'Choose Check availability on a home to write to its landlord.'))));
}
async function inboxPage() {
  shell('inbox', spinner());
  const { notifications } = await read('lintel.notifications.list');
  const target = n => ({ tour: '/plan/tours', application: '/plan/applications/' + n.source_object.object_id, renewal: '/plan/renewal', offer: '/plan/offers', notice: '/plan/notice', saved_search: '/updates', message: '/messages', listing: '/listing/' + n.source_object.object_id })[n.source_object.object_type] || '/plan';
  shell('inbox', h('div', { class: 'page narrow' }, h('h1', {}, 'Inbox'), inboxTabs('/inbox'), h('p', { class: 'lede' }, 'Every message Lintel has sent you, newest first.'),
    h('ul', { class: 'inbox' }, notifications.slice().reverse().map(n => h('li', { class: 'message', dataset: { notification: n.id } },
      h('div', { class: 'message-head' }, link(target(n), { class: 'strong' }, n.title), h('time', {}, shortDay(n.created_at))), h('p', {}, n.text))))));
}
async function helpPage() {
  shell('help', spinner());
  const { policies } = await read('lintel.policies.get');
  shell('help', h('div', { class: 'page narrow' }, h('h1', {}, 'Get help'),
    h('section', { class: 'panel' }, h('h3', {}, 'How tours work'), h('p', {}, 'Pick a time on a listing and confirm. Times are shared with other renters, so a time can be taken before you confirm. You can reschedule or cancel until the tour starts.')),
    h('section', { class: 'panel' }, h('h3', {}, 'Application fees'), h('p', {}, 'The fee is charged once when you submit. It then covers further applications for ' + policies.application_fee_window_days + ' days.')),
    h('section', { class: 'panel' }, h('h3', {}, 'Saved search digests'), h('p', {}, 'When a saved search has new or changed matches, you get one digest a day at ' + String(policies.digest_hour_local).padStart(2, '0') + ':00.'))));
}

// ---------------------------------------------------------------- router
async function route() {
  document.querySelectorAll('dialog').forEach(d => d.remove());
  const path = location.pathname.replace(/\/+$/, '') || '/';
  try {
    let m;
    if (path === '/') return await homePage();
    if (path === '/login' || path === '/signup') return signInPage(path === '/signup');
    if (path === '/logout') { localStorage.setItem(SIGNED_OUT, 'yes'); return go('/'); }
    if ((m = /^\/not-available\/(\w+)$/.exec(path)) && Object.hasOwn(ABSENT, m[1])) return absentPage(m[1]);
    if (path === '/rentals') return await searchPage();
    if (/^\/(plan|inbox|messages)/.test(path) && needSignIn()) return;
    if (path === '/favorites') return await favoritesPage();
    if ((m = /^\/messages(?:\/([A-Za-z0-9_.:-]+))?$/.exec(path))) return await messagesPage(m[1]);
    if ((m = /^\/listing\/([A-Za-z0-9_.:-]+)$/.exec(path))) return await listingPage(m[1]);
    if (path === '/updates') return await updatesPage();
    if (path === '/inbox') return await inboxPage();
    if (path === '/help') return await helpPage();
    if (path === '/plan' || path === '/plan/tours') return await toursTab();
    if (path === '/plan/applications') return await applicationsTab();
    if ((m = /^\/plan\/applications\/([A-Za-z0-9_.:-]+)$/.exec(path))) return await applicationPage(m[1]);
    if (path === '/plan/lease') return await leaseTab();
    if (path === '/plan/renewal') return await renewalTab();
    if (path === '/plan/offers') return await offersTab();
    if (path === '/plan/notice') return await noticeTab();
    if (path === '/plan/payments') return await paymentsTab();
    shell('', h('div', { class: 'page narrow' }, h('h1', {}, 'Page not found'), link('/rentals', { class: 'button primary' }, 'Back to search')));
  } catch (error) {
    shell('', h('div', { class: 'page narrow' }, h('h1', {}, 'Something went wrong'), h('p', {}, readable(error.message)), link('/rentals', { class: 'button primary' }, 'Back to search')));
  }
}
document.addEventListener('click', event => {
  const a = event.target.closest('a[data-link]');
  if (a && a.origin === location.origin && !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
    event.preventDefault(); if (a.pathname + a.search + a.hash !== location.pathname + location.search + location.hash) { history.pushState(null, '', a.pathname + a.search + a.hash); route(); }
  }
  if (!event.composedPath().some(n => n.classList?.contains('dropdown'))) document.querySelectorAll('.dropdown-panel').forEach(p => { p.hidden = true; });
});
window.addEventListener('popstate', route);
(async () => {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  try {
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({ csrf } = await request('/session', 'POST', { token })); }
    else ({ csrf } = await request('/session'));
  } catch (error) {
    app.replaceChildren(h('div', { class: 'page narrow' }, h('h1', {}, 'Open the access link'), h('p', {}, 'Start the Host and open the link it prints. ' + error.message)));
    return;
  }
  await loadPhotos();
  await route();
})();
