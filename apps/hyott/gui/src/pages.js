// Hyott pages, laid out like the original site (search panel over destination cards, results as photo cards with
// brand, award category and availability filters and a map view, property page with photo, location map and rates
// table, review and book, confirmation, My Account) on the shared Web Host. Each page reads
// through Hyott MCP tools only. Routes live in the URL hash so reload, back/forward and direct visits work.
import { T, el, money, cents, pts, day, when, addDays, stars, photo, credit, loadMedia, mapPoint, pin, state, call, route, qs, field, inline } from './ui.js';

const PAY_WORDS = { cash: 'Cash', points: 'Points', points_cash: 'Points + Cash' };
const STATUS_WORDS = { available: 'Available', unavailable: 'Hotel Not Available', 'temp-unavailable': 'Temporarily not available', opening: 'Coming soon', closed: 'Closed' };
const RES_WORDS = { upcoming: 'Upcoming', completed: 'Completed', cancelled: 'Cancelled' };
const back = (href, label) => el('a', { class: 'back', href }, '\u2190 ', label);
const title = text => el('h1', { class: 'page-title display' }, text);

// The first sampled stay date of a city on or after today (or today when the city has none left).
export const nextDate = (cities, cityId, today) => ((cities.find(c => c.city_id === cityId) || {}).stay_dates || []).find(d => d >= today) || today;
// The stay search panel (home and results). The date is never earlier than today, so the browser never blocks
// Search; changing the city moves an unsampled date to that city's next sampled one.
function stayForm(cities, q, today) {
  const city = el('select', { name: 'city', 'aria-label': 'Destination city' }, cities.map(c => el('option', { value: c.city_id }, `${c.name}, ${c.state}`)));
  city.value = q.get('city') || 'chicago';
  const asked = q.get('check_in');
  const checkIn = el('input', { type: 'date', name: 'check_in', 'aria-label': 'Check-in date', min: today, value: asked && asked >= today ? asked : nextDate(cities, city.value, today) });
  city.addEventListener('change', () => { const c = cities.find(x => x.city_id === city.value); if (c && !c.stay_dates.includes(checkIn.value)) checkIn.value = nextDate(cities, city.value, today); });
  const nights = el('select', { name: 'nights', 'aria-label': 'Nights' }, [1, 2, 3, 4, 5, 6, 7].map(n => el('option', { value: n }, `${n} night${n === 1 ? '' : 's'}`)));
  nights.value = q.get('nights') || '1';
  const usePoints = el('input', { type: 'checkbox', name: 'points', 'aria-label': 'Use Hyott Rewards points' });
  usePoints.checked = q.get('points') === '1';
  return el('form', { class: 'stay-form', role: 'search', onsubmit: e => { e.preventDefault(); location.hash = '#/results?' + qs({ city: city.value, check_in: checkIn.value, nights: nights.value, points: usePoints.checked ? 1 : '' }); } },
    field('Destination', city), field('Check-in', checkIn), field('Length of stay', nights),
    el('div', { class: 'guests' }, el('span', { class: 'label' }, 'Guests'), el('span', {}, '1 room, 2 adults')),
    el('label', { class: 'check' }, usePoints, ' Use points'),
    el('button', { class: 'btn gold', type: 'submit' }, 'Search'));
}

export async function home({ query }) {
  const [cat, a, m] = await Promise.all([call(T('catalog.get'), { section: 'cities' }), call(T('account.get')), loadMedia()]);
  const acct = a.account, today = acct.as_of.slice(0, 10);
  const card = c => {
    const cover = m.covers[c.city_id], ph = cover && m.photos[cover.property_id];
    return el('li', {}, el('a', { class: 'dest-card', href: '#/results?' + qs({ city: c.city_id, check_in: c.stay_dates.find(d => d >= today) || c.stay_dates[c.stay_dates.length - 1] || '' }), 'data-city': c.city_id },
      ph ? el('img', { src: '/' + ph.file, alt: cover.shows, loading: 'lazy', width: '360', height: '240', title: `Photo: ${ph.author || 'unknown author'}, ${ph.licence}`, 'data-card': 'photo' })
        : m.maps.cities[c.city_id] ? el('img', { src: '/' + m.maps.cities[c.city_id].file, alt: `Map of the ${c.name} area`, loading: 'lazy', width: '360', height: '225', title: 'Map: USGS The National Map', 'data-card': 'map' })
          : el('div', { class: 'photo none' }, el('span', {}, 'No photo')),
      el('span', { class: 'dest-name display' }, `${c.name}, ${c.state}`),
      el('span', { class: 'dim small' }, c.zero_supply ? 'No properties (real search result)' : `${c.properties} ${c.properties === 1 ? 'property' : 'properties'} \u00b7 ${c.stay_dates.length} sampled dates`)));
  };
  return el('div', {},
    el('section', { class: 'hero' }, el('div', { class: 'wrap' },
      title('Find your stay'),
      el('p', { class: 'sub' }, 'Rates as recorded from the reference site in December 2026 for one-night stays on sampled dates (Wednesdays and Saturdays, December 2026 to March 2027). Totals exclude taxes.'),
      stayForm(cat.cities, query, today),
      el('p', { class: 'member-line' }, `Signed in as ${acct.member.display_name} \u00b7 ${acct.member.tier_name} \u00b7 `, el('strong', {}, pts(acct.member.points_balance)), ` \u00b7 Member #${acct.member.member_number}`, el('span', { class: 'dim' }, ' (generated account)')))),
    el('section', { class: 'wrap' },
      el('h2', { class: 'display' }, 'Explore destinations'),
      el('p', { class: 'dim' }, `${cat.cities.length} cities in the data. Each city has its own sampled stay dates; other dates return no rates. `, el('a', { href: '#/credits' }, 'Photo and map credits')),
      el('ul', { class: 'dest-grid' }, cat.cities.map(card))));
}

const priceBlock = r => r.status !== 'available' ? el('div', { class: 'price muted' }, STATUS_WORDS[r.status] || r.status, r.status_note && r.status !== 'unavailable' ? el('small', {}, r.status_note) : null)
  : el('div', { class: 'price' },
    r.lowest_rate != null ? [el('small', {}, 'from'), el('strong', {}, money(r.lowest_rate)), el('small', {}, 'per night')]
      : r.list_rate != null ? [el('small', {}, 'Rates from (search list)'), el('strong', {}, money(r.list_rate)), el('small', { class: 'warn' }, 'Room rates not recorded')] : el('small', {}, 'No rate recorded'),
    r.points != null ? el('div', { class: 'pts' }, pts(r.points)) : r.points_state === 'unavailable' ? el('div', { class: 'pts muted' }, 'Points unavailable') : null,
    r.points_cash ? el('div', { class: 'dim small' }, `${pts(r.points_cash.points)} + ${money(r.points_cash.cash)}`) : null);
const propHref = (r, q) => '#/property/' + encodeURIComponent(r.property_id) + '?' + qs({ city: q.get('city'), check_in: q.get('check_in'), nights: q.get('nights') });

function resultRow(r, q, m, n) {
  const href = propHref(r, q);
  return el('li', { class: 'result', 'data-property-id': r.property_id },
    el('a', { class: 'thumb-link', href, tabindex: '-1', 'aria-hidden': 'true' }, photo(m, r.property_id, r.name, 'thumb')),
    el('div', { class: 'info' },
      el('p', { class: 'eyebrow' }, r.tier),
      el('h3', { class: 'display' }, n ? el('span', { class: 'pin-no', 'aria-label': `map marker ${n}` }, String(n)) : null, el('a', { href }, r.name)),
      el('div', { class: 'dim small' }, [r.category ? `Category ${r.category}` : 'No award category', r.distance_mi != null ? `${r.distance_mi} mi from center` : null].filter(Boolean).join(' \u00b7 ')),
      r.rating != null ? el('div', { class: 'small' }, stars(r.rating), r.reviews ? ` ${r.reviews} reviews` : '') : null,
      r.fee_per_night ? el('div', { class: 'small warn' }, `${r.fee_label || 'Fee'}: ${money(r.fee_per_night)} per night`) : null,
      r.events_applied.length ? el('div', { class: 'small note-inline' }, 'Updated since the crawl (environment event)') : null),
    priceBlock(r));
}

// The city's map with a marker for each listed hotel that has a recorded location, and the city center.
function cityMap(m, cityId, rows, q, numbers) {
  const map = m.maps.cities[cityId];
  if (!map) return el('p', { class: 'note' }, 'No map image is bundled for this city.');
  const pins = [];
  const c = mapPoint(map, map.center.lat, map.center.lon);
  if (c) pins.push(pin(c, { class: 'pin center', title: 'City center', 'aria-label': 'City center' }));
  // A marker that would cover another is moved aside (in a ring around its place) with a line to a dot at the
  // exact place, so every marker can be clicked. Distances are reckoned on a 600 px wide map.
  const W = 600, H = W * m.maps.size.height / m.maps.size.width, placed = c ? [{ x: c.left * W / 100, y: c.top * H / 100 }] : [];
  for (const r of rows) {
    const at = m.locations[r.property_id], pt = at && mapPoint(map, at.lat, at.lon);
    if (!pt) continue;
    const x0 = pt.left * W / 100, y0 = pt.top * H / 100;
    let x = x0, y = y0;
    for (let k = 0; placed.some(o => Math.hypot(o.x - x, o.y - y) < 26) && k < 48; k++) {
      const ring = 1 + Math.floor(k / 8), a = (k % 8) * Math.PI / 4 - Math.PI / 2;
      x = Math.min(W - 12, Math.max(12, x0 + 30 * ring * Math.cos(a))); y = Math.min(H - 12, Math.max(12, y0 + 30 * ring * Math.sin(a)));
    }
    placed.push({ x, y });
    if (x !== x0 || y !== y0) {
      const line = pin(pt, { class: 'pin-line', 'aria-hidden': 'true' });
      line.style.width = (Math.hypot(x - x0, y - y0) / W * 100).toFixed(2) + '%';
      line.style.transform = `rotate(${Math.atan2(y - y0, x - x0)}rad)`;
      pins.push(line, pin(pt, { class: 'pin-dot', 'aria-hidden': 'true' }));
    }
    pins.push(pin({ left: x / W * 100, top: y / H * 100 }, { class: 'pin', href: propHref(r, q), title: r.name, 'aria-label': `${numbers.get(r.property_id)}: ${r.name}`, 'data-pin': r.property_id, 'data-moved': x !== x0 || y !== y0 ? 'true' : false }, String(numbers.get(r.property_id))));
  }
  return el('figure', { class: 'map', 'data-map': cityId },
    el('div', { class: 'map-frame' }, el('img', { src: '/' + map.file, alt: `Map of the ${map.name} area`, width: String(m.maps.size.width), height: String(m.maps.size.height) }), pins),
    el('figcaption', { class: 'small dim' }, `Map: ${m.maps.source.name} (`, el('a', { href: m.maps.source.licence_url, target: '_blank', rel: 'noopener' }, 'public domain'), `), ${map.half_height_mi * 2 >= 10 ? Math.round(map.half_height_mi * 2) : (map.half_height_mi * 2).toFixed(1)} miles top to bottom, covering every hotel of the city. Hotel locations come from Wikimedia Commons categories; hotels without one are listed by distance. A marker that would cover another is drawn beside its place, with a line to a dot at the place.`));
}

export async function results({ query: q }) {
  const [a, cat, m] = await Promise.all([call(T('account.get')), call(T('catalog.get'), { section: 'cities' }), loadMedia()]);
  const acct = a.account;
  const cityId = q.get('city') || 'chicago';
  const args = { city: cityId, check_in: q.get('check_in') || nextDate(cat.cities, cityId, acct.as_of.slice(0, 10)), nights: Number(q.get('nights') || 1) };
  if (q.get('points') === '1') args.payment = 'points';
  if (q.get('sort')) args.sort = q.get('sort');
  const filters = {};
  if (q.get('tier')) filters.tier = q.get('tier');
  if (q.get('category')) filters.category = Number(q.get('category'));
  if (q.get('available') === '1') filters.available_only = true;
  const all = await call(T('hotels.search'), { ...args, limit: 100 });
  const s = Object.keys(filters).length ? await call(T('hotels.search'), { ...args, ...filters, limit: 100 }) : all;
  const go = (k, v) => { if (v) q.set(k, v); else q.delete(k); location.hash = '#/results?' + q.toString(); };
  const count = (f) => all.results.filter(f).length;
  const tiers = [...new Set(all.results.map(r => r.tier))].sort();
  const cats = [...new Set(all.results.map(r => r.category).filter(Boolean))].sort((x, y) => x - y);
  const tierSel = el('select', { 'aria-label': 'Brand', onchange: e => go('tier', e.target.value) }, el('option', { value: '' }, `All brands (${all.total})`), tiers.map(t => el('option', { value: t }, `${t} (${count(r => r.tier === t)})`)));
  tierSel.value = q.get('tier') || '';
  const catSel = el('select', { 'aria-label': 'Award category', onchange: e => go('category', e.target.value) }, el('option', { value: '' }, 'Any category'), cats.map(c => el('option', { value: String(c) }, `Category ${c} (${count(r => r.category === c)})`)));
  catSel.value = q.get('category') || '';
  const avail = el('input', { type: 'checkbox', 'aria-label': 'Available only', onchange: e => go('available', e.target.checked ? '1' : '') });
  avail.checked = q.get('available') === '1';
  const sort = el('select', { 'aria-label': 'Sort by', onchange: e => go('sort', e.target.value) },
    [['distance', 'Distance'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['points_asc', 'Points: low to high'], ['category', 'Award category']].map(([v, l]) => el('option', { value: v }, l)));
  sort.value = q.get('sort') || 'distance';
  const view = q.get('view') === 'map' ? 'map' : 'list';
  const viewLink = (v, label) => { const qq = new URLSearchParams(q); if (v === 'map') qq.set('view', 'map'); else qq.delete('view'); return el('a', { class: 'seg' + (view === v ? ' on' : ''), href: '#/results?' + qq.toString(), 'aria-current': view === v ? 'true' : false, 'data-view': v }, label); };
  const filtered = Object.keys(filters).length > 0;
  const clear = () => { for (const k of ['tier', 'category', 'available']) q.delete(k); location.hash = '#/results?' + q.toString(); };
  const numbers = new Map(s.results.map((r, i) => [r.property_id, i + 1]));
  const placed = s.results.filter(r => m.locations[r.property_id] && m.maps.cities[cityId] && mapPoint(m.maps.cities[cityId], m.locations[r.property_id].lat, m.locations[r.property_id].lon));
  const list = rows => el('ul', { class: 'results' }, rows.map(r => resultRow(r, q, m, view === 'map' ? numbers.get(r.property_id) : 0)));
  return el('div', { class: 'wrap page' },
    back('#/', 'All destinations'),
    title(`${s.city.name}, ${s.city.state}`),
    el('p', { class: 'dim' }, `${day(s.check_in)} \u2192 ${day(s.check_out)} \u00b7 ${s.nights} night${s.nights === 1 ? '' : 's'} \u00b7 2 adults \u00b7 1 room${args.payment ? ' \u00b7 paying with points' : ''}`),
    el('div', { class: 'panel accent' }, stayForm(cat.cities, q, acct.as_of.slice(0, 10))),
    s.multi_night_note ? el('p', { class: 'note' }, s.multi_night_note) : null,
    s.fallback_note ? el('p', { class: 'note' }, s.fallback_note) : null,
    all.total === 0 ? el('div', { class: 'empty', 'data-empty': 'true' }, el('p', {}, s.empty_reason),
      s.sampled_dates && s.sampled_dates.length ? el('p', { class: 'dim' }, 'Sampled dates: ', s.sampled_dates.map((d, i) => [i ? ' \u00b7 ' : '', el('a', { href: '#/results?' + qs({ city: s.city.city_id, check_in: d }) }, day(d))])) : null)
      : [el('div', { class: 'filters', role: 'group', 'aria-label': 'Filter hotels' }, field('Brand', tierSel), field('Award category', catSel), el('label', { class: 'check' }, avail, ' Available only'), field('Sort by', sort),
          el('div', { class: 'segmented', role: 'group', 'aria-label': 'View' }, viewLink('list', 'List'), viewLink('map', 'Map'))),
        el('div', { class: 'toolbar' }, el('span', { 'data-count': s.total }, `${s.total} of ${all.total} propert${all.total === 1 ? 'y' : 'ies'}`), filtered ? el('button', { class: 'btn', type: 'button', onclick: clear }, 'Clear filters') : null),
        s.total === 0 ? el('p', { class: 'empty', 'data-empty': 'filters' }, 'No hotel matches these filters. ', el('button', { class: 'btn', type: 'button', onclick: clear }, 'Clear filters'))
          : view === 'map' ? el('div', { class: 'map-view' }, el('div', { class: 'map-col' }, cityMap(m, cityId, s.results, q, numbers),
              el('p', { class: 'small dim', 'data-placed': placed.length }, `${placed.length} of ${s.total} listed hotels have a recorded location and a numbered marker.`)), list(s.results))
            : list(s.results),
        el('p', { class: 'dim small' }, s.list_note)]);
}

export async function credits() {
  const m = await loadMedia();
  const cat = await call(T('catalog.get'), { section: 'cities' });
  const names = Object.fromEntries(cat.cities.map(c => [c.city_id, `${c.name}, ${c.state}`]));
  const rows = Object.entries(m.photos);
  return el('div', { class: 'wrap page' },
    title('Photo and map credits'),
    el('p', { 'data-photo-count': rows.length }, `${rows.length} of ${m.counts.hotels || 790} hotels have a bundled photo from Wikimedia Commons, a different file for each, each under its own open licence (CC0, public domain, CC BY or CC BY-SA). Photos marked "City view" show the hotel's city, not the hotel. Each was center-cropped to 360 x 240; the cropped copies keep the original licence. Hotels without one show "No photo".`),
    el('p', {}, `Maps: ${m.maps.source.name}, `, el('a', { href: m.maps.source.licence_url, target: '_blank', rel: 'noopener' }, 'public domain'), `, ${Object.keys(m.maps.cities).length} city maps. City centers and hotel locations: Wikidata coordinates shown on Wikimedia Commons categories.`),
    el('table', { class: 'credits' }, el('thead', {}, el('tr', {}, el('th', {}, 'Hotel'), el('th', {}, 'City'), el('th', {}, 'Shows'), el('th', {}, 'Author'), el('th', {}, 'Licence'), el('th', {}, 'Source'))),
      el('tbody', {}, rows.map(([id, ph]) => el('tr', { 'data-credit': id }, el('td', {}, el('a', { href: '#/property/' + encodeURIComponent(id) + '?' + qs({ city: ph.city_id }) }, ph.hotel)), el('td', {}, names[ph.city_id] || ''), el('td', {}, ph.kind === 'city' ? 'City view' : 'The hotel'),
        el('td', {}, ph.author || 'unknown'), el('td', {}, ph.licence_url ? el('a', { href: ph.licence_url, target: '_blank', rel: 'noopener' }, ph.licence) : ph.licence), el('td', {}, el('a', { href: ph.source, target: '_blank', rel: 'noopener' }, 'Wikimedia Commons')))))),
  );
}

// The property's place on its city's map, or its recorded distance when no location is recorded.
function locationSection(m, p, cityId) {
  const map = m.maps.cities[cityId], at = m.locations[p.property_id], pt = map && at && mapPoint(map, at.lat, at.lon);
  const dist = p.distance_mi && p.distance_mi[cityId] != null ? `${p.distance_mi[cityId]} mi from the center of ${map ? map.name : cityId}` : null;
  if (!map) return null;
  const c = mapPoint(map, map.center.lat, map.center.lon);
  return el('section', { class: 'location' }, el('h2', { class: 'display' }, 'Location'),
    el('p', { class: 'dim' }, [p.address, dist].filter(Boolean).join(' \u00b7 ') || 'No address recorded.'),
    el('figure', { class: 'map small-map', 'data-map': cityId },
      el('div', { class: 'map-frame' }, el('img', { src: '/' + map.file, alt: `Map of the ${map.name} area`, loading: 'lazy', width: String(m.maps.size.width), height: String(m.maps.size.height) }),
        c ? pin(c, { class: 'pin center', title: 'City center', 'aria-label': 'City center' }) : null,
        pt ? pin(pt, { class: 'pin here', title: p.name, 'aria-label': p.name, 'data-pin': p.property_id }, '\u2605') : null),
      el('figcaption', { class: 'small dim' }, pt ? 'The star marks the hotel (location from its Wikimedia Commons category); the dot marks the city center. ' : 'No location is recorded for this hotel, so only the city center is marked. ',
        `Map: ${m.maps.source.name} (`, el('a', { href: m.maps.source.licence_url, target: '_blank', rel: 'noopener' }, 'public domain'), ').')));
}

export async function property({ parts, query: q }) {
  const id = parts[1];
  const [detail, m] = await Promise.all([call(T('catalog.get'), { section: 'property', property_id: id }), loadMedia()]);
  const p = detail.property;
  const checkIn = q.get('check_in') || (detail.dates.find(d => d.stay_date >= state.now.slice(0, 10)) || detail.dates[0]).stay_date;
  const nights = Number(q.get('nights') || 1);
  let quote = null, err = null;
  try { quote = await call(T('hotels.quote'), { property_id: id, check_in: checkIn, nights, ...(q.get('city') ? { city: q.get('city') } : {}) }); } catch (e) { err = e; }
  const book = o => '#/checkout?' + qs({ property: id, check_in: checkIn, nights, payment: o.payment, option: o.option_id, city: q.get('city') });
  const cash = quote ? quote.options.filter(o => o.payment === 'cash') : [];
  const award = quote ? quote.options.filter(o => o.payment !== 'cash') : [];
  return el('div', { class: 'wrap page' },
    back('#/results?' + qs({ city: q.get('city') || p.cities[0], check_in: checkIn, nights }), 'Back to results'),
    el('div', { class: 'prop-head' }, photo(m, id, p.name, 'hero-photo', { caption: true }),
      el('div', {}, el('p', { class: 'eyebrow' }, p.tier), title(p.name),
        el('p', { class: 'dim' }, [p.category ? `Category ${p.category}` : 'No award category', p.address].filter(Boolean).join(' \u00b7 ')),
        p.rating != null ? el('p', {}, stars(p.rating), p.reviews ? ` ${p.reviews} reviews` : '') : null)),
    el('section', { class: 'facts' }, el('h2', { class: 'caps' }, 'Good to know'),
      el('ul', {}, p.fee_label ? el('li', {}, `${p.fee_label}: ${money(p.fee_per_night)} per night (waived on Free Night Awards)`) : null,
        p.check_in_time ? el('li', {}, `Check-in ${p.check_in_time}, check-out ${p.check_out_time || ''}`) : null,
        p.parking ? el('li', {}, `Parking: ${p.parking}`) : null,
        el('li', {}, 'Taxes are not included in the prices shown.'))),
    locationSection(m, p, q.get('city') || p.cities[0]),
    el('section', {}, el('h2', { class: 'display' }, 'Dates with recorded rates'),
      el('div', { class: 'date-chips' }, detail.dates.map(d => el('a', { class: 'chip' + (d.stay_date === checkIn ? ' on' : ''), href: '#/property/' + encodeURIComponent(id) + '?' + qs({ city: q.get('city'), check_in: d.stay_date }), 'aria-current': d.stay_date === checkIn ? 'true' : false },
        day(d.stay_date), el('small', {}, d.status === 'available' ? (d.lowest_rate != null ? money(d.lowest_rate) : d.list_rate != null ? 'list ' + money(d.list_rate) : 'no rate') : STATUS_WORDS[d.status] || d.status))))),
    el('section', {}, el('h2', { class: 'display' }, `Rooms & rates \u00b7 ${day(checkIn)}${nights > 1 ? `, ${nights} nights` : ''}`),
      err ? el('p', { class: 'note', 'data-refusal': err.code }, err.message) : [
        quote.availability !== 'available' ? el('p', { class: 'note', 'data-refusal': 'unavailable' }, STATUS_WORDS[quote.availability] || quote.availability, quote.availability_note ? ': ' + quote.availability_note : '') : null,
        quote.list_rate != null ? el('p', { class: 'dim small' }, `Search list showed "Rates from ${money(quote.list_rate)}"${quote.list_points ? ` and ${pts(quote.list_points)}` : ''}. That figure is not a bookable rate.`) : null,
        cash.length ? el('table', { class: 'rates' }, el('thead', {}, el('tr', {}, el('th', {}, 'Room'), el('th', {}, 'Rate plan'), el('th', {}, 'Per night'), el('th', {}, 'Total'), el('th', {}, 'Cancellation'), el('th', {}, ''))),
          el('tbody', {}, cash.map(o => el('tr', { 'data-option': o.option_id }, el('td', {}, o.room), el('td', {}, o.rate_plan, o.prepaid ? el('small', { class: 'tag' }, 'Prepaid') : null),
            el('td', {}, cents(o.nightly[0].cash_cents)), el('td', {}, cents(o.total_cash_cents), o.fees_total_cents ? el('small', {}, `incl. ${cents(o.fees_total_cents)} fees`) : null),
            el('td', { class: 'small' }, o.cancellation.refundable ? 'Free cancellation until ' + day(o.cancellation.deadline) : 'Non-refundable'),
            el('td', {}, el('a', { class: 'btn primary', href: book(o), 'data-book': o.option_id }, 'Select')))))) : null,
        award.length ? el('div', { class: 'award-cards' }, award.map(o => el('div', { class: 'award', 'data-option': o.option_id },
          el('h3', {}, o.payment === 'points' ? 'Free Night Award' : 'Points + Cash'), el('p', { class: 'big' }, pts(o.total_points), o.total_cash_cents ? ` + ${cents(o.total_cash_cents)}` : ''),
          el('p', { class: 'dim small' }, o.room), el('a', { class: 'btn primary', href: book(o), 'data-book': o.option_id }, 'Book with points')))) : null,
        quote.refused.length ? el('ul', { class: 'refused' }, quote.refused.map(x => el('li', { 'data-refusal': x.code }, el('strong', {}, PAY_WORDS[x.payment] || 'Booking', ': '), x.reason))) : null,
        el('p', { class: 'dim small' }, quote.tax_note)]));
}

export async function checkout({ query: q }, ctx) {
  const acct = (await call(T('account.get'))).account;
  const payment = q.get('payment') || 'cash';
  const args = { property_id: q.get('property'), check_in: q.get('check_in'), nights: Number(q.get('nights') || 1), payment, ...(payment === 'cash' ? { option_id: q.get('option') } : {}), ...(q.get('city') ? { city: q.get('city') } : {}) };
  const quote = (await call(T('hotels.quote'), args)).quote;
  const profile = el('select', { name: 'profile', 'aria-label': 'Saved guest' }, el('option', { value: '' }, 'Enter guest details'), acct.guest_profiles.map(g => el('option', { value: g.profile_id }, `${g.first_name} ${g.last_name} (${g.relation})`)));
  if (acct.guest_profiles[0]) profile.value = acct.guest_profiles[0].profile_id;
  const first = el('input', { name: 'first_name', autocomplete: 'given-name' }), last = el('input', { name: 'last_name', autocomplete: 'family-name' }), email = el('input', { name: 'email', type: 'email', autocomplete: 'email' });
  const brand = el('select', { name: 'card_brand', 'aria-label': 'Card type' }, ['Visa', 'Mastercard', 'American Express', 'Discover'].map(b => el('option', { value: b }, b)));
  const last4 = el('input', { name: 'card_last4', inputmode: 'numeric', pattern: '[0-9]{4}', maxlength: '4', placeholder: '4417', 'aria-label': 'Card last 4 digits' });
  const manual = el('fieldset', { class: 'manual' }, el('legend', {}, 'Guest'), field('First name', first), field('Last name', last), field('Email', email));
  const syncManual = () => { manual.hidden = !!profile.value; };
  profile.addEventListener('change', syncManual); syncManual();
  const form = el('form', { class: 'panel', novalidate: true, 'aria-label': 'Booking details' });
  // Checked here first so the guest is told which field to fix, next to it; the server checks again.
  const mark = (input, text) => {
    const f = input.closest('.field'); let m = f.querySelector('.field-msg');
    if (!text) { if (m) m.remove(); input.removeAttribute('aria-invalid'); return false; }
    if (!m) { m = el('small', { class: 'field-msg', id: input.name + '-msg' }); f.append(m); }
    m.textContent = text; input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', m.id); return true;
  };
  const check = () => {
    const bad = [];
    if (!profile.value) {
      if (mark(first, first.value.trim() ? '' : 'Enter a first name.')) bad.push(first);
      if (mark(last, last.value.trim() ? '' : 'Enter a last name.')) bad.push(last);
      if (mark(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Enter an email address, for example name@example.com.')) bad.push(email);
    }
    if (payment !== 'points' && mark(last4, /^[0-9]{4}$/.test(last4.value.trim()) ? '' : 'Enter the last 4 digits of the card (numbers only).')) bad.push(last4);
    return bad;
  };
  const submit = e => {
    e.preventDefault();
    const bad = check();
    if (bad.length) { inline(form, `Check ${bad.length === 1 ? 'the marked field' : `the ${bad.length} marked fields`} and press the button again.`); bad[0].focus({ preventScroll: true }); return; }
    const body = { ...args, ...(payment === 'cash' ? { option_id: quote.option_id } : {}) };
    if (profile.value) body.profile_id = profile.value; else body.guest = { first_name: first.value, last_name: last.value, email: email.value };
    if (payment !== 'points') body.card = { brand: brand.value, last4: last4.value.trim() };
    ctx.write(T('reservations.create'), body, { done: 'Your stay is booked.', where: form, next: r => '#/confirmation/' + encodeURIComponent(r.reservation.reservation_id) });
  };
  form.addEventListener('submit', submit);
  return el('div', { class: 'wrap page' },
    back('#/property/' + encodeURIComponent(quote.property_id) + '?' + qs({ check_in: quote.check_in, nights: quote.nights, city: q.get('city') }), 'Back to rates'),
    title('Review & book'),
    el('div', { class: 'two-col' },
      (form.append(
        el('h2', { class: 'display' }, 'Guest information'), field('Saved guest', profile), manual,
        payment !== 'points' ? el('fieldset', {}, el('legend', {}, 'Payment card (simulated: no real card is charged)'), field('Card type', brand), field('Last 4 digits', last4)) : el('p', { class: 'dim' }, `Paid with points. Balance ${pts(acct.member.points_balance)}.`),
        el('button', { class: 'btn gold', type: 'submit', 'data-action': 'reservations.create' }, payment === 'cash' ? 'Book now' : 'Book with points')), form),
      el('aside', { class: 'panel summary' },
        el('h2', { class: 'display' }, 'Price details'),
        el('p', {}, el('strong', {}, quote.property_name)), el('p', { class: 'dim' }, `${day(quote.check_in)} \u2192 ${day(quote.check_out)} \u00b7 ${quote.nights} night${quote.nights === 1 ? '' : 's'}`),
        el('p', {}, quote.room, ' \u00b7 ', quote.rate_plan),
        el('dl', { class: 'price-lines' },
          quote.nightly.map(n => [el('dt', {}, day(n.date)), el('dd', {}, [n.cash_cents ? cents(n.cash_cents) : null, n.points ? pts(n.points) : null].filter(Boolean).join(' + ') || '$0')]),
          quote.fees_total_cents ? [el('dt', {}, quote.fee_label || 'Fees'), el('dd', {}, cents(quote.fees_total_cents))] : null,
          quote.fee_waived ? [el('dt', {}, 'Fee'), el('dd', {}, 'Waived')] : null,
          el('dt', { class: 'total' }, 'Total (excludes taxes)'), el('dd', { class: 'total', 'data-total': quote.total_cash_cents }, [quote.total_cash_cents || !quote.total_points ? cents(quote.total_cash_cents) : null, quote.total_points ? pts(quote.total_points) : null].filter(Boolean).join(' + '))),
        el('p', { class: 'small' }, quote.cancellation.note),
        quote.prepaid ? el('p', { class: 'small warn' }, 'Charged at booking.') : payment !== 'points' ? el('p', { class: 'small' }, 'Pay at the hotel.') : null,
        quote.earning.points_earned ? el('p', { class: 'small' }, `Earns ${pts(quote.earning.points_earned)} (${acct.member.tier_name}).`) : null,
        el('p', { class: 'dim small' }, quote.tax_note))));
}

function reservationCard(r, actions = true) {
  return el('article', { class: 'res-card', 'data-reservation-id': r.reservation_id },
    el('div', { class: 'res-head' }, el('h3', { class: 'display' }, r.property_name), el('span', { class: 'badge ' + r.status }, RES_WORDS[r.status])),
    el('p', { class: 'dim' }, `Confirmation ${r.confirmation_code} \u00b7 ${day(r.check_in)} \u2192 ${day(r.check_out)} \u00b7 ${r.nights} night${r.nights === 1 ? '' : 's'}`),
    el('p', {}, `${r.room} \u00b7 ${r.rate_plan} \u00b7 ${PAY_WORDS[r.payment]} \u00b7 `, el('strong', {}, [r.totals.total_cash_cents || !r.totals.total_points ? cents(r.totals.total_cash_cents) : null, r.totals.total_points ? pts(r.totals.total_points) : null].filter(Boolean).join(' + ')), ' (excl. taxes)'),
    r.flags && r.flags.filter(f => !f.resolved).map(f => el('p', { class: 'note', 'data-flag': f.kind }, `Property closed ${day(f.closed_from)} to ${day(f.closed_until)} (${f.reason}). `, f.options.join(' '))),
    r.cancellation_outcome ? el('p', { class: 'small' }, r.cancellation_outcome.note) : el('p', { class: 'small' }, r.cancellation_policy.note),
    r.provenance.origin === 'generated' ? el('p', { class: 'dim small' }, 'Past stay generated for this account.') : null,
    actions && r.status === 'upcoming' ? el('div', { class: 'actions' },
      el('a', { class: 'btn', href: '#/manage/modify/' + encodeURIComponent(r.reservation_id) }, 'Change reservation'),
      el('a', { class: 'btn danger', href: '#/manage/cancel/' + encodeURIComponent(r.reservation_id) }, 'Cancel reservation')) : null);
}

export async function confirmation({ parts }) {
  const list = (await call(T('reservations.list'))).reservations;
  const r = list.find(x => x.reservation_id === parts[1]);
  if (!r) return el('div', { class: 'wrap page' }, el('p', { class: 'note' }, 'That reservation is not on this account.'));
  return el('div', { class: 'wrap page' }, el('p', { class: 'eyebrow' }, 'Confirmation ' + r.confirmation_code), title('Your stay is booked'),
    reservationCard(r), el('p', {}, el('a', { href: '#/manage' }, 'Manage reservations'), ' \u00b7 ', el('a', { href: '#/account' }, 'My Account')));
}

export async function manage({ query: q }) {
  const upcoming = (await call(T('reservations.list'), { status: 'upcoming' })).reservations;
  const code = el('input', { name: 'confirmation_code', 'aria-label': 'Confirmation number', value: q.get('code') || '' });
  const last = el('input', { name: 'last_name', 'aria-label': 'Guest last name', value: q.get('last') || '' });
  let found = null, err = null;
  if (q.get('code')) { try { found = (await call(T('reservations.find'), { confirmation_code: q.get('code'), last_name: q.get('last') || '' })).reservation; } catch (e) { err = e; } }
  return el('div', { class: 'wrap page' }, title('Manage reservations'),
    el('form', { class: 'panel find', onsubmit: e => { e.preventDefault(); location.hash = '#/manage?' + qs({ code: code.value.trim(), last: last.value.trim() }); } },
      field('Confirmation number', code), field('Last name', last), el('button', { class: 'btn primary', type: 'submit' }, 'Find reservation')),
    err ? el('p', { class: 'note', 'data-refusal': err.code }, err.message) : null,
    found ? reservationCard(found) : null,
    el('h2', { class: 'display' }, 'Upcoming stays'),
    upcoming.length ? upcoming.map(r => reservationCard(r)) : el('p', { class: 'dim' }, 'No upcoming stays.'));
}

export async function modify({ parts }, ctx) {
  const id = parts[2];
  const r = (await call(T('reservations.list'))).reservations.find(x => x.reservation_id === id);
  if (!r) return el('div', { class: 'wrap page' }, el('p', { class: 'note' }, 'That reservation is not on this account.'));
  if (r.status !== 'upcoming') return el('div', { class: 'wrap page' }, back('#/manage', 'Manage reservations'), title('Change reservation'), reservationCard(r, false), el('p', { class: 'note', 'data-refusal': 'not_upcoming' }, `This stay is ${RES_WORDS[r.status].toLowerCase()}; it can no longer be changed.`));
  const closed = (r.flags || []).find(f => f.kind === 'property_closed' && !f.resolved);
  const checkIn = el('input', { type: 'date', name: 'check_in', value: r.check_in, min: state.now.slice(0, 10), 'aria-label': 'New check-in' });
  const nights = el('select', { name: 'nights', 'aria-label': 'Nights' }, [1, 2, 3, 4, 5, 6, 7].map(n => el('option', { value: n }, `${n} night${n === 1 ? '' : 's'}`)));
  nights.value = String(r.nights);
  // Room and rate plan come from the recorded options of the chosen night; both lists follow the date.
  const room = el('select', { name: 'room', 'aria-label': 'Room' }), plan = el('select', { name: 'rate_plan', 'aria-label': 'Rate plan' });
  const roomNote = el('small', { class: 'dim' });
  let options = [];
  const fillPlans = keep => {
    const plans = [...new Set(options.filter(o => o.room === room.value).map(o => o.rate_plan))];
    plan.replaceChildren(...(plans.length ? plans : [r.rate_plan]).map(p => el('option', { value: p }, p)));
    plan.value = plans.includes(keep) ? keep : plans[0] || r.rate_plan;
  };
  const loadOptions = async () => {
    try { options = (await call(T('hotels.quote'), { property_id: r.property_id, check_in: checkIn.value, nights: Number(nights.value), city: r.city_id })).options.filter(o => o.payment === 'cash'); }
    catch { options = []; }
    const rooms = [...new Set(options.map(o => o.room))];
    const keepRoom = room.value || r.room, keepPlan = plan.value || r.rate_plan;
    room.replaceChildren(...(rooms.length ? rooms : [r.room]).map(x => el('option', { value: x }, x)));
    room.value = rooms.includes(keepRoom) ? keepRoom : rooms[0] || r.room;
    room.disabled = rooms.length < 2;
    roomNote.textContent = rooms.length < 2 ? 'Only one room type was recorded for this night.' : `${rooms.length} room types recorded for this night.`;
    fillPlans(keepPlan);
  };
  if (r.payment === 'cash') await loadOptions();
  let moveTo = null;
  if (closed) {
    const s = await call(T('hotels.search'), { city: r.city_id, check_in: r.check_in, available_only: true, limit: 100 });
    moveTo = el('select', { name: 'property_id', 'aria-label': 'Move to property' }, el('option', { value: '' }, 'Keep this property'),
      s.results.filter(x => x.property_id !== r.property_id && (r.payment === 'cash' ? x.bookable_cash : r.payment === 'points' ? x.bookable_points : !!x.points_cash)).map(x => el('option', { value: x.property_id }, x.name)));
  }
  const out = el('div', { class: 'preview', 'aria-live': 'polite' });
  const argsOf = () => {
    if (moveTo && moveTo.value) return { reservation_id: id, property_id: moveTo.value };
    const a = { reservation_id: id, check_in: checkIn.value, nights: Number(nights.value) };
    if (r.payment === 'cash') { a.rate_plan = plan.value; a.room = room.value; }
    return a;
  };
  // A preview belongs to the form values it was made for. Any change to the form removes it, and Confirm
  // sends exactly the previewed values.
  const clear = () => out.replaceChildren(el('p', { class: 'dim small', 'data-preview': 'none' }, 'Preview the change to see the new total before you confirm it.'));
  const preview = async () => {
    const previewed = argsOf();
    out.replaceChildren();
    try {
      const p = (await call(T('reservations.modify_preview'), previewed, { form: true })).preview;
      const name = pid => pid === r.property_id ? r.property_name : (moveTo && [...moveTo.options].find(o => o.value === pid)?.textContent) || pid;
      out.append(el('table', { class: 'compare' }, el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', {}, 'Current'), el('th', {}, 'New'))),
        el('tbody', {}, [['Hotel', name(p.current.property_id), name(p.proposed.property_id)], ['Check-in', day(p.current.check_in), day(p.proposed.check_in)], ['Nights', p.current.nights, p.proposed.nights], ['Room', p.current.room, p.proposed.room], ['Rate plan', p.current.rate_plan, p.proposed.rate_plan], ['Total', cents(p.current.total_cash_cents) + (p.current.total_points ? ' + ' + pts(p.current.total_points) : ''), cents(p.proposed.total_cash_cents) + (p.proposed.total_points ? ' + ' + pts(p.proposed.total_points) : '')]]
          .map(([k, a, b]) => el('tr', {}, el('th', {}, k), el('td', {}, a), el('td', {}, b))))),
        el('p', { 'data-difference': p.difference.cash_cents }, p.note));
      const confirmBox = el('div', { class: 'confirm-box' });
      confirmBox.append(el('button', { class: 'btn gold', type: 'button', 'data-action': 'reservations.modify', onclick: () => ctx.write(T('reservations.modify'), previewed, { done: 'Reservation changed.', where: confirmBox, next: () => '#/confirmation/' + encodeURIComponent(id) }) }, 'Confirm change'));
      out.append(confirmBox);
      confirmBox.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    } catch (e) { inline(out, e.message); }
  };
  const form = el('form', { class: 'panel', onsubmit: e => { e.preventDefault(); preview(); } },
    closed ? field('Move to another hotel (same night, booked total)', moveTo) : null,
    field('Check-in', checkIn), field('Length of stay', nights),
    r.payment === 'cash' ? [el('label', { class: 'field' }, el('span', {}, 'Room'), room, roomNote), field('Rate plan', plan)] : null,
    el('button', { class: 'btn primary', type: 'submit', 'data-action': 'reservations.modify_preview' }, 'Preview change'));
  form.addEventListener('input', clear);
  form.addEventListener('change', async e => { clear(); if (r.payment === 'cash' && (e.target === checkIn || e.target === nights)) await loadOptions(); if (e.target === room) fillPlans(plan.value); });
  clear();
  return el('div', { class: 'wrap page' }, back('#/manage', 'Manage reservations'), title('Change reservation'), reservationCard(r, false), form, out);
}

export async function cancel({ parts }, ctx) {
  const id = parts[2];
  const r = (await call(T('reservations.list'))).reservations.find(x => x.reservation_id === id);
  if (!r) return el('div', { class: 'wrap page' }, el('p', { class: 'note' }, 'That reservation is not on this account.'));
  let p = null, err = null;
  try { p = (await call(T('reservations.cancel_preview'), { reservation_id: id })).preview; } catch (e) { err = e; }
  return el('div', { class: 'wrap page' }, back('#/manage', 'Manage reservations'), title('Cancel reservation'), reservationCard(r, false),
    err ? el('p', { class: 'note', 'data-refusal': err.code }, err.message) : el('div', { class: 'panel' },
      el('dl', { class: 'price-lines' },
        el('dt', {}, 'Charge'), el('dd', { 'data-charge': p.charge_cents }, cents(p.charge_cents)),
        el('dt', {}, 'Refund'), el('dd', {}, cents(p.refund_cents)),
        p.points_returned || p.points_forfeited ? [el('dt', {}, 'Points returned'), el('dd', {}, pts(p.points_returned)), el('dt', {}, 'Points kept by the hotel'), el('dd', {}, pts(p.points_forfeited))] : null),
      el('p', {}, p.note),
      el('button', { class: 'btn danger', type: 'button', 'data-action': 'reservations.cancel', onclick: e => ctx.write(T('reservations.cancel'), { reservation_id: id }, { done: 'Reservation cancelled.', where: e.target.closest('.panel'), next: () => '#/manage' }) }, 'Cancel this reservation')));
}

export async function account() {
  const acct = (await call(T('account.get'))).account;
  const all = (await call(T('reservations.list'))).reservations;
  const m = acct.member;
  return el('div', { class: 'wrap page' }, title('My Account'),
    el('section', { class: 'panel accent member' }, el('p', { class: 'eyebrow' }, 'Hyott Rewards'), el('h2', { class: 'display' }, m.display_name),
      el('p', {}, `${m.tier_name} \u00b7 Member #${m.member_number}`), el('p', { class: 'big', 'data-balance': m.points_balance }, pts(m.points_balance)),
      el('p', { class: 'small' }, m.tier_basis, ' ', 'This account and its past stays are generated.')),
    el('section', {}, el('h2', { class: 'display' }, 'Preferences'),
      el('ul', {}, el('li', {}, `Payment: ${PAY_WORDS[acct.preferences.payment_type]}`), acct.preferences.rate_plan ? el('li', {}, `Rate plan: ${acct.preferences.rate_plan}`) : null,
        el('li', {}, acct.preferences.free_cancellation ? 'Prefers free cancellation' : 'No cancellation preference'),
        acct.preferences.tiers.length ? el('li', {}, `Brands: ${acct.preferences.tiers.join(', ')}`) : null,
        acct.preferences.suite_upgrade_at_lowest_award_level ? el('li', {}, 'Suite upgrade when the points price is at the lowest award level') : null),
      acct.guest_profiles.length ? el('p', {}, 'Saved guests: ', acct.guest_profiles.map(g => `${g.first_name} ${g.last_name} (${g.relation})`).join(', ')) : null),
    el('section', {}, el('h2', { class: 'display' }, 'My stays'), all.length ? all.map(r => reservationCard(r)) : el('p', { class: 'dim' }, 'No stays yet.')),
    el('section', {}, el('h2', { class: 'display' }, 'Points activity'),
      el('table', { class: 'ledger' }, el('thead', {}, el('tr', {}, el('th', {}, 'Date'), el('th', {}, 'Activity'), el('th', {}, 'Points'), el('th', {}, 'Balance'))),
        el('tbody', {}, acct.ledger.map(e => el('tr', { 'data-entry': e.entry_id }, el('td', {}, when(e.at)), el('td', {}, e.note), el('td', { class: e.points < 0 ? 'neg' : 'pos' }, (e.points > 0 ? '+' : '') + e.points.toLocaleString('en-US')), el('td', {}, e.balance_after.toLocaleString('en-US'))))))));
}

export async function program() {
  const rules = (await call(T('catalog.get'), { section: 'rules' })).rules;
  const chart = (name, c) => el('table', { class: 'chart' }, el('caption', {}, name), el('thead', {}, el('tr', {}, el('th', {}, 'Category'), rules.awardLevels.map(l => el('th', {}, l)))),
    el('tbody', {}, Object.entries(c).map(([cat, row]) => el('tr', {}, el('th', {}, cat), row.map(v => el('td', {}, v.toLocaleString('en-US')))))));
  return el('div', { class: 'wrap page' }, title('Hyott Rewards'),
    el('p', {}, `Earn ${rules.basePointsPerDollar} base points per $1 (${rules.studiosPointsPerDollar} at Hyott Studios), plus the tier bonus.`),
    el('table', { class: 'chart' }, el('thead', {}, el('tr', {}, el('th', {}, 'Tier'), el('th', {}, 'Qualifying nights'), el('th', {}, 'or base points'), el('th', {}, 'Bonus'))),
      el('tbody', {}, rules.tiers.map(t => el('tr', {}, el('th', {}, t.name), el('td', {}, t.nights), el('td', {}, t.basePoints.toLocaleString('en-US')), el('td', {}, t.bonusPct + '%'))))),
    chart('Free Night Award, standard room', rules.awardChart.standard), chart('Points + Cash, points part', rules.pointsCashPoints.standard),
    el('p', { class: 'dim small' }, rules.rulesVersion));
}
