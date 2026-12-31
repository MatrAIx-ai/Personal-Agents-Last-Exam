// Stays pages, laid out like the original site: home with the search bar, category row and homes by city; search
// results as photo cards beside the map with filters, sort and pages; the listing page with photos, host card,
// sleeping arrangements, amenities, calendar, reviews and a booking card; and checkout ("Confirm and pay").
import {
  T, el, usd, day, short, range, at, clock, plural, addDays, nightsBetween, guestLine, placeName, inHood, AMENITY, CATEGORY, POLICY, RATING_CATS, CITY_NAMES, rating,
  loadMedia, photo, credit, mapPoint, pin, state, call, write, pendingFor, LOST, inline, clearInline, draft, qs, field, title, back, today, monthName, message
} from './ui.js';

export const CITIES = [['austin', 'Austin, TX'], ['chicago', 'Chicago, IL'], ['san-francisco', 'San Francisco, CA']];
const GUEST_KEYS = ['adults', 'children', 'infants', 'pets'];
export const tripQuery = q => ({ check_in: q.get('check_in') || '', check_out: q.get('check_out') || '', ...Object.fromEntries(GUEST_KEYS.map(k => [k, q.get(k) || ''])) });
export const guestsOf = q => ({ adults: Number(q.get('adults') || 1), children: Number(q.get('children') || 0), infants: Number(q.get('infants') || 0), pets: Number(q.get('pets') || 0) });
const num = (name, label, min, max, value) => field(label, el('select', { name, 'aria-label': label }, Array.from({ length: max - min + 1 }, (_, i) => el('option', { value: String(min + i) }, String(min + i)))), null);

// The search bar: where, check-in, checkout, who. Dates are never earlier than the run's today; a missing date
// is named next to the button instead of being dropped.
export function searchBar(q, city) {
  const where = el('select', { name: 'city', 'aria-label': 'Where' }, CITIES.map(([id, name]) => el('option', { value: id }, name)));
  where.value = city || q.get('city') || 'chicago';
  const ci = el('input', { type: 'date', name: 'check_in', 'aria-label': 'Check in', min: today(), max: '2027-03-30', value: q.get('check_in') && q.get('check_in') >= today() ? q.get('check_in') : '' });
  const co = el('input', { type: 'date', name: 'check_out', 'aria-label': 'Check out', min: addDays(today(), 1), max: '2027-03-31', value: q.get('check_out') && q.get('check_out') > today() ? q.get('check_out') : '' });
  ci.addEventListener('change', () => { co.min = ci.value ? addDays(ci.value, 1) : addDays(today(), 1); if (ci.value && co.value && co.value <= ci.value) co.value = ''; });
  const who = el('details', { class: 'who' }, el('summary', {}, el('span', { class: 'label' }, 'Who'), el('span', { class: 'who-line' }, guestLine(guestsOf(q)))),
    el('div', { class: 'who-panel' }, num('adults', 'Adults', 1, 16), num('children', 'Children', 0, 15), num('infants', 'Infants', 0, 5), num('pets', 'Pets', 0, 5)));
  const form = el('form', { class: 'searchbar', role: 'search', 'data-form': 'search' },
    el('label', { class: 'sb-cell' }, el('span', { class: 'label' }, 'Where'), where),
    el('label', { class: 'sb-cell' }, el('span', { class: 'label' }, 'Check in'), ci),
    el('label', { class: 'sb-cell' }, el('span', { class: 'label' }, 'Check out'), co),
    el('div', { class: 'sb-cell' }, who),
    el('button', { class: 'btn brand sb-go', type: 'submit' }, 'Search'));
  for (const k of GUEST_KEYS) form.elements[k].value = String(guestsOf(q)[k]);
  form.addEventListener('change', () => { form.querySelector('.who-line').textContent = guestLine(Object.fromEntries(GUEST_KEYS.map(k => [k, Number(form.elements[k].value)]))); });
  form.addEventListener('submit', e => {
    e.preventDefault(); clearInline(form);
    if (!!ci.value !== !!co.value) return inline(form, ci.value ? 'Add a checkout date, or clear the check-in date.' : 'Add a check-in date, or clear the checkout date.');
    if (ci.value && co.value <= ci.value) return inline(form, message('invalid_dates'));
    const keep = new URLSearchParams(q);
    for (const k of ['check_in', 'check_out', ...GUEST_KEYS, 'page', 'hood']) keep.delete(k);
    location.hash = '#/s/' + where.value + '?' + [qs({ check_in: ci.value, check_out: co.value, ...Object.fromEntries(GUEST_KEYS.map(k => [k, form.elements[k].value === (k === 'adults' ? '1' : '0') ? '' : form.elements[k].value])) }), keep.toString()].filter(Boolean).join('&');
  });
  return form;
}

const ICON = { popular: '\u2605', family_friendly: '\u263A', pet_friendly: '\u2618', pools: '\u2248', workspace: '\u2302', historic: '\u2656', design: '\u25C6', tiny_homes: '\u25B3', city_views: '\u25A6' };
function categoryRow(city, q) {
  const cur = q.get('category') || '';
  return el('nav', { class: 'cats', 'aria-label': 'Categories' }, el('ul', {}, Object.entries(CATEGORY).map(([k, label]) => {
    const qq = new URLSearchParams(q); qq.delete('page'); if (cur === k) qq.delete('category'); else qq.set('category', k);
    return el('li', {}, el('a', { href: `#/s/${city}?${qq.toString()}`, 'aria-current': cur === k ? 'true' : false, 'data-category': k }, el('span', { class: 'cat-icon', 'aria-hidden': 'true' }, ICON[k]), el('span', {}, label)));
  })));
}

// ---- Wishlist heart and the "Save to wishlist" dialog
// Read on every page draw, so a heart always shows what the account holds now.
const wishState = () => call(T('wishlists.list')).then(r => r.wishlists);
function heart(kind, id, name, lists) {
  const saved = lists.filter(w => w.items.some(i => i.kind === kind && i.id === id));
  const b = el('button', { class: 'heart' + (saved.length ? ' on' : ''), type: 'button', 'aria-pressed': saved.length ? 'true' : 'false', 'aria-label': saved.length ? `Remove ${name} from your wishlist` : `Save ${name} to a wishlist`, 'data-heart': id }, saved.length ? '\u2665' : '\u2661');
  b.addEventListener('click', async e => {
    e.preventDefault(); e.stopPropagation();
    if (saved.length) { for (const w of saved) await write(T('wishlists.update'), { action: 'remove', wishlist_id: w.wishlist_id, item_kind: kind, item_id: id }, { done: `Removed from ${w.name}.`, where: b.parentElement }); return; }
    saveDialog(kind, id, name, lists);
  });
  return b;
}
function saveDialog(kind, id, name, lists) {
  const input = el('input', { name: 'name', 'aria-label': 'Wishlist name', maxlength: '50', placeholder: 'Name' });
  const create = el('form', { class: 'stack', onsubmit: async e => {
    e.preventDefault(); clearInline(create);
    if (!input.value.trim()) return inline(create, 'Give the wishlist a name.');
    await write(T('wishlists.update'), { action: 'create', name: input.value.trim(), item_kind: kind, item_id: id }, { done: `Saved to ${input.value.trim()}.`, where: create, saved: () => { dlg.close(); dlg.remove(); } });
  } }, field('Create new wishlist', input), el('button', { class: 'btn brand', type: 'submit' }, 'Create'));
  const dlg = el('dialog', { class: 'dialog', 'aria-label': 'Save to wishlist' },
    el('div', { class: 'dialog-head' }, el('h2', {}, 'Save to wishlist'), el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => { dlg.close(); dlg.remove(); } }, '\u00d7')),
    lists.length ? el('ul', { class: 'wish-pick' }, lists.map(w => el('li', {}, el('button', { class: 'linkish', type: 'button', 'data-wishlist': w.wishlist_id, onclick: async ev => {
      await write(T('wishlists.update'), { action: 'add', wishlist_id: w.wishlist_id, item_kind: kind, item_id: id }, { done: `Saved to ${w.name}.`, where: ev.target.parentElement, saved: () => { dlg.close(); dlg.remove(); } });
    } }, w.name, el('span', { class: 'dim small' }, ' ' + plural(w.count, 'saved item')))))) : el('p', { class: 'dim' }, 'You have no wishlists yet.'),
    create);
  document.body.append(dlg); dlg.showModal();
}

// ---- Home
export async function home({ query: q }) {
  const lists = await wishState();
  const m = await loadMedia();
  const sections = await Promise.all(CITIES.map(([id]) => call(T('search.stays'), { city: id, limit: 8 })));
  return el('div', {},
    el('section', { class: 'hero' }, el('div', { class: 'wrap' }, el('h1', { class: 'page-title' }, 'Find a place to stay'), searchBar(q))),
    el('div', { class: 'wrap' }, categoryRow('chicago', new URLSearchParams()),
      sections.map((s, i) => el('section', { class: 'home-city' },
        el('div', { class: 'row-head' }, el('h2', {}, `Popular homes in ${s.city.name}`), el('a', { href: '#/s/' + CITIES[i][0] }, `Show all ${s.total}`)),
        el('ul', { class: 'cards cards-4' }, s.results.map(r => card(r, m, lists, new URLSearchParams())))))));
}

// ---- Results
const priceLine = p => p.basis === 'stay'
  ? el('p', { class: 'price' }, el('strong', {}, usd(Math.round(p.nightly_average_cents / 100) * 100)), ' night \u00b7 ', el('span', { class: 'total' }, usd(p.total_cents) + ' total'))
  : el('p', { class: 'price' }, el('strong', {}, usd(p.typical_nightly_cents)), ' night');
function card(r, m, lists, q) {
  const href = '#/rooms/' + r.listing_id + (qs(tripQuery(q)) ? '?' + qs(tripQuery(q)) : '');
  return el('li', { class: 'card', 'data-listing-id': r.listing_id },
    el('div', { class: 'card-photo' }, el('a', { href, tabindex: '-1', 'aria-hidden': 'true' }, photo(m, r.listing_id, 0, r.title)), heart('listing', r.listing_id, r.title, lists), r.superhost ? el('span', { class: 'tag' }, 'Superhost') : null),
    el('div', { class: 'card-body' },
      el('div', { class: 'card-line' }, el('h3', {}, el('a', { href }, `${placeName(r)} in ${inHood(r.neighborhood)}`)), rating(r.rating)),
      el('p', { class: 'dim' }, r.title),
      el('p', { class: 'dim' }, [r.bedrooms ? plural(r.bedrooms, 'bedroom') : 'Studio', plural(r.beds, 'bed')].join(' \u00b7 ')),
      priceLine(r.price)));
}
function cityMap(m, cityId, rows, q, level) {
  const city = m.maps.cities[cityId];
  if (!city) return el('p', { class: 'note' }, 'No map is available for this city.');
  const L = city.levels[level] || city.levels.city;
  const pins = [];
  const c = mapPoint(L, city.center.lat, city.center.lon);
  if (c) pins.push(pin(c, { class: 'pin center', title: `${city.name.split(',')[0]} city center`, 'aria-label': 'City center' }));
  let placed = 0;
  for (const r of rows) {
    const pt = r.location && mapPoint(L, r.location.lat, r.location.lon);
    if (!pt) continue;
    placed++;
    pins.push(pin(pt, { class: 'pin price-pin', href: '#/rooms/' + r.listing_id + '?' + qs(tripQuery(q)), 'data-pin': r.listing_id, title: r.title }, usd(Math.round((r.price.basis === 'stay' ? r.price.nightly_average_cents : r.price.typical_nightly_cents) / 100) * 100)));
  }
  const other = level === 'center' ? 'city' : 'center';
  const qq = new URLSearchParams(q); if (other === 'center') qq.set('zoom', 'center'); else qq.delete('zoom');
  return el('figure', { class: 'map', 'data-map': cityId, 'data-level': level, 'data-placed': String(placed) },
    el('div', { class: 'map-frame' }, el('img', { src: '/' + L.file, alt: `Map of ${city.name}`, width: String(m.maps.size.width), height: String(m.maps.size.height) }), pins,
      el('a', { class: 'map-zoom btn small', href: '#/s/' + cityId + '?' + qq.toString(), 'data-zoom': other }, other === 'center' ? 'Zoom in' : 'Zoom out')),
    el('figcaption', { class: 'small dim' }, placed ? `${plural(placed, 'home')} shown on the map. ` : 'Home locations are not shown on this map yet; the neighborhoods below narrow the list. ',
      `Map: ${m.maps.source.name}, public domain, about ${Math.round(L.half_height_mi * 2)} miles top to bottom.`));
}
const PAGE = 18;
export async function results({ parts, query: q }) {
  const city = parts[1] || 'chicago';
  const args = { city, sort: q.get('sort') || 'recommended', limit: PAGE, offset: (Math.max(1, Number(q.get('page') || 1)) - 1) * PAGE };
  const trip = q.get('check_in') && q.get('check_out') && q.get('check_in') >= today();
  if (trip) { args.check_in = q.get('check_in'); args.check_out = q.get('check_out'); }
  for (const k of GUEST_KEYS) if (q.get(k)) args[k] = Number(q.get(k));
  if (q.get('category')) args.category = q.get('category');
  if (q.get('type')) args.type_of_place = q.get('type');
  if (q.get('price_min')) args.price_min_cents = Number(q.get('price_min')) * 100;
  if (q.get('price_max')) args.price_max_cents = Number(q.get('price_max')) * 100;
  for (const [k, a] of [['bedrooms', 'bedrooms_min'], ['beds', 'beds_min'], ['baths', 'bathrooms_min']]) if (q.get(k)) args[a] = Number(q.get(k));
  if (q.get('amenities')) args.amenities = q.get('amenities').split(',');
  if (q.get('instant') === '1') args.instant_book = true;
  if (q.get('self') === '1') args.self_check_in = true;
  if (q.get('hood')) args.neighborhood = q.get('hood');
  const [s, lists, m] = await Promise.all([call(T('search.stays'), args), wishState(), loadMedia()]);
  // Neighborhood counts for the same search without the neighborhood filter (all pages).
  const hoodArgs = { ...args, limit: 100, offset: 0 }; delete hoodArgs.neighborhood;
  const everywhere = q.get('hood') ? await call(T('search.stays'), hoodArgs) : s.total <= PAGE ? s : await call(T('search.stays'), hoodArgs);
  const hoods = {};
  for (const r of everywhere.results) hoods[r.neighborhood] = (hoods[r.neighborhood] || 0) + 1;
  const go = (changes) => { const qq = new URLSearchParams(q); qq.delete('page'); for (const [k, v] of Object.entries(changes)) { if (v) qq.set(k, v); else qq.delete(k); } location.hash = `#/s/${city}?${qq.toString()}`; };
  const sort = el('select', { 'aria-label': 'Sort by', onchange: e => go({ sort: e.target.value === 'recommended' ? '' : e.target.value }) },
    [['recommended', 'Recommended'], ['price_low', 'Price: low to high'], ['price_high', 'Price: high to low'], ['rating', 'Top rated']].map(([v, l]) => el('option', { value: v }, l)));
  sort.value = args.sort;
  const active = ['type', 'price_min', 'price_max', 'bedrooms', 'beds', 'baths', 'amenities', 'instant', 'self'].filter(k => q.get(k)).length;
  const pages = Math.max(1, Math.ceil(s.total / PAGE)), page = Math.floor(args.offset / PAGE) + 1;
  const pageLink = (n, label) => { const qq = new URLSearchParams(q); if (n > 1) qq.set('page', n); else qq.delete('page'); return el('a', { href: `#/s/${city}?${qq.toString()}`, class: 'page-link' + (n === page ? ' on' : ''), 'aria-current': n === page ? 'page' : false, 'aria-label': label || `Page ${n}` }, label ? label : String(n)); };
  const headline = trip
    ? `${plural(s.total, 'place')} in ${s.city.name} for ${range(s.check_in, s.check_out)}`
    : `${plural(s.total, 'place')} in ${s.city.name}`;
  return el('div', { class: 'results-page' },
    el('div', { class: 'wrap' }, searchBar(q, city), categoryRow(city, q),
      el('div', { class: 'toolbar' },
        filtersPanel(q, go, active),
        el('label', { class: 'inline' }, el('span', { class: 'dim' }, 'Sort'), sort),
        active || q.get('category') || q.get('hood') ? el('button', { class: 'btn ghost small', type: 'button', onclick: () => go({ type: '', price_min: '', price_max: '', bedrooms: '', beds: '', baths: '', amenities: '', instant: '', self: '', category: '', hood: '' }) }, 'Clear all') : null)),
    el('div', { class: 'wrap split' },
      el('section', { class: 'list-side' },
        el('h1', { class: 'page-title small-title' }, headline),
        trip && s.unavailable_for_dates ? el('p', { class: 'dim small', 'data-unavailable': String(s.unavailable_for_dates) }, `${plural(s.unavailable_for_dates, 'other place')} in ${s.city.name} ${s.unavailable_for_dates === 1 ? 'is' : 'are'} booked or blocked on some of these nights.`) : null,
        trip ? el('p', { class: 'dim small' }, 'Totals include the cleaning fee, the service fee and taxes.') : el('p', { class: 'dim small' }, 'Add dates to see total prices.'),
        s.results.length ? el('ul', { class: 'cards cards-3 results' }, s.results.map(r => card(r, m, lists, q)))
          : el('div', { class: 'empty', 'data-empty': 'true' }, el('h2', {}, 'No exact matches'), el('p', {}, 'Try changing or removing some of your filters or dates.')),
        pages > 1 ? el('nav', { class: 'pager', 'aria-label': 'Pages' }, page > 1 ? pageLink(page - 1, 'Previous') : null, Array.from({ length: pages }, (_, i) => pageLink(i + 1)), page < pages ? pageLink(page + 1, 'Next') : null) : null,
        el('p', { class: 'dim small' }, s.results.length ? `${args.offset + 1} to ${args.offset + s.results.length} of ${plural(s.total, 'place')}` : '')),
      el('aside', { class: 'map-side' }, cityMap(m, city, s.results, q, q.get('zoom') === 'center' ? 'center' : 'city'),
        el('div', { class: 'hoods' }, el('h2', { class: 'small-head' }, 'Neighborhoods'), el('ul', { class: 'chips' }, Object.entries(hoods).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([h, n]) =>
          el('li', {}, el('button', { type: 'button', class: 'chip' + (q.get('hood') === h ? ' on' : ''), 'aria-pressed': q.get('hood') === h ? 'true' : 'false', 'data-hood': h, onclick: () => go({ hood: q.get('hood') === h ? '' : h }) }, `${h} (${n})`))))))));
}
const AMENITY_FILTERS = ['wifi', 'kitchen', 'washer', 'dryer', 'air_conditioning', 'dedicated_workspace', 'free_parking', 'crib', 'high_chair', 'patio', 'hot_tub', 'bathtub', 'ev_charger', 'gym', 'bbq_grill', 'elevator'];
function filtersPanel(q, go, active) {
  const type = el('select', { name: 'type', 'aria-label': 'Type of place' }, [['', 'Any type'], ['entire_home', 'Entire home'], ['private_room', 'Room'], ['shared_room', 'Shared room']].map(([v, l]) => el('option', { value: v }, l)));
  type.value = q.get('type') || '';
  const pmin = el('input', { type: 'number', name: 'price_min', min: '0', step: '10', inputmode: 'numeric', 'aria-label': 'Minimum price per night', value: q.get('price_min') || '' });
  const pmax = el('input', { type: 'number', name: 'price_max', min: '0', step: '10', inputmode: 'numeric', 'aria-label': 'Maximum price per night', value: q.get('price_max') || '' });
  const count = (name, label) => { const s = el('select', { name, 'aria-label': label }, [['', 'Any'], ...[1, 2, 3, 4].map(n => [String(n), n + '+'])].map(([v, l]) => el('option', { value: v }, l))); s.value = q.get(name) || ''; return field(label, s); };
  const chosen = new Set((q.get('amenities') || '').split(',').filter(Boolean));
  const form = el('form', { class: 'filters-form', 'aria-label': 'Filters' },
    el('fieldset', {}, el('legend', {}, 'Type of place'), type),
    el('fieldset', {}, el('legend', {}, 'Price range per night'), el('div', { class: 'row2' }, field('Minimum ($)', pmin), field('Maximum ($)', pmax))),
    el('fieldset', {}, el('legend', {}, 'Rooms and beds'), el('div', { class: 'row3' }, count('bedrooms', 'Bedrooms'), count('beds', 'Beds'), count('baths', 'Bathrooms'))),
    el('fieldset', {}, el('legend', {}, 'Amenities'), el('div', { class: 'checks' }, AMENITY_FILTERS.map(a => el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'amenities', value: a, checked: chosen.has(a) }), ' ', AMENITY[a])))),
    el('fieldset', {}, el('legend', {}, 'Booking options'),
      el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'instant', checked: q.get('instant') === '1' }), ' Instant Book'),
      el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'self', checked: q.get('self') === '1' }), ' Self check-in')),
    el('div', { class: 'row-end' }, el('button', { class: 'btn brand', type: 'submit' }, 'Show places')));
  form.addEventListener('submit', e => {
    e.preventDefault(); clearInline(form);
    if (pmin.value && pmax.value && Number(pmax.value) < Number(pmin.value)) return inline(form, 'The maximum price is lower than the minimum price.');
    go({ type: type.value, price_min: pmin.value, price_max: pmax.value, bedrooms: form.elements.bedrooms.value, beds: form.elements.beds.value, baths: form.elements.baths.value,
      amenities: [...form.querySelectorAll('[name=amenities]:checked')].map(x => x.value).join(','), instant: form.elements.instant.checked ? '1' : '', self: form.elements.self.checked ? '1' : '' });
  });
  return el('details', { class: 'filters' }, el('summary', { class: 'btn ghost small' }, 'Filters', active ? el('span', { class: 'count' }, String(active)) : null), form);
}

// ---- Listing
function calendarMonths(cal, onPick, sel) {
  return el('div', { class: 'cal-months' }, cal.map(mo => {
    const first = new Date(mo.month + '-01T12:00:00Z').getUTCDay();
    return el('div', { class: 'cal-month' }, el('h3', {}, monthName(mo.month)),
      el('div', { class: 'cal-grid', role: 'grid', 'aria-label': monthName(mo.month) },
        ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => el('span', { class: 'cal-dow', 'aria-hidden': 'true' }, d)),
        Array.from({ length: first }, () => el('span', { class: 'cal-pad' })),
        mo.nights.map(n => {
          const past = n.date < today();
          const inSel = sel.ci && sel.co && n.date >= sel.ci && n.date < sel.co;
          const b = el('button', { type: 'button', class: 'cal-day' + (n.available && !past ? '' : ' off') + (n.date === sel.ci || n.date === sel.co ? ' edge' : '') + (inSel ? ' in' : ''),
            'data-date': n.date, disabled: past ? true : false, 'aria-label': `${day(n.date)}, ${past ? 'past' : n.available ? 'available, ' + usd(n.price_cents) : 'not available'}`, title: n.available && !past ? usd(n.price_cents) : 'Not available' }, String(Number(n.date.slice(8))));
          b.addEventListener('click', () => onPick(n.date, n.available));
          return b;
        })));
  }));
}
export async function listing({ parts, query: q }) {
  const id = parts[1];
  const month = q.get('check_in') && q.get('check_in') >= today() ? q.get('check_in').slice(0, 7) : today().slice(0, 7);
  const [g, lists, m] = await Promise.all([call(T('listings.get'), { listing_id: id, month, reviews_limit: 6 }), wishState(), loadMedia()]);
  const l = g.listing, h = g.host, rv = g.reviews;
  const pageQ = new URLSearchParams(q);
  // Booking card: dates and guests, the composed price from a quote, and Reserve.
  const sel = { ci: q.get('check_in') && q.get('check_in') >= today() ? q.get('check_in') : '', co: q.get('check_out') && q.get('check_in') >= today() ? q.get('check_out') : '' };
  const ci = el('input', { type: 'date', name: 'check_in', 'aria-label': 'Check-in', min: today(), max: '2027-03-30', value: sel.ci });
  const co = el('input', { type: 'date', name: 'check_out', 'aria-label': 'Checkout', min: addDays(today(), 1), max: '2027-03-31', value: sel.co });
  const gsel = (name, label, min, max) => { const s = el('select', { name, 'aria-label': label }, Array.from({ length: max - min + 1 }, (_, i) => el('option', { value: String(min + i) }, String(min + i)))); s.value = String(guestsOf(q)[name]); return field(label, s); };
  const breakdown = el('div', { class: 'breakdown', 'aria-live': 'polite' });
  const reserve = el('a', { class: 'btn brand wide', role: 'button', href: '#', 'aria-disabled': 'true', 'data-reserve': 'true' }, 'Reserve');
  const form = el('form', { class: 'book-card-form', 'data-form': 'booking-card' }, el('div', { class: 'row2' }, field('Check-in', ci), field('Checkout', co)),
    el('details', { class: 'who' }, el('summary', {}, el('span', { class: 'label' }, 'Guests'), el('span', { class: 'who-line' }, guestLine(guestsOf(q)))),
      el('div', { class: 'who-panel' }, gsel('adults', 'Adults', 1, 16), gsel('children', 'Children', 0, 15), gsel('infants', 'Infants', 0, 5), gsel('pets', 'Pets', 0, 5),
        el('p', { class: 'dim small' }, `This place has a maximum of ${plural(l.max_guests, 'guest')}, not including infants. ${l.house_rules.pets_allowed ? 'Pets are allowed.' : 'Pets are not allowed.'}`))),
    reserve, breakdown);
  let ticket = 0;
  async function requote() {
    const t = ++ticket;
    const gq = Object.fromEntries(GUEST_KEYS.map(k => [k, Number(form.elements[k].value)]));
    form.querySelector('.who-line').textContent = guestLine(gq);
    // Keep the page address in step with the form, so reload and Back show the same dates and guests.
    const qq = new URLSearchParams(pageQ); for (const [k, v] of Object.entries({ check_in: ci.value, check_out: co.value, ...gq })) { if (v && !(k === 'adults' && v === 1)) qq.set(k, v); else qq.delete(k); }
    history.replaceState(null, '', '#/rooms/' + id + (qq.toString() ? '?' + qq.toString() : ''));
    reserve.setAttribute('aria-disabled', 'true'); reserve.href = '#'; clearInline(form);
    if (!ci.value || !co.value) { breakdown.replaceChildren(el('p', { class: 'dim' }, 'Add dates for prices.')); return; }
    if (co.value <= ci.value) { breakdown.replaceChildren(); inline(form, message('invalid_dates')); return; }
    breakdown.replaceChildren(el('p', { class: 'dim' }, 'Checking the price...'));
    try {
      const r = (await call(T('quotes.get'), { listing_id: id, check_in: ci.value, check_out: co.value, ...gq })).quote;
      if (t !== ticket) return;
      breakdown.replaceChildren(priceDetails(r, true), el('p', { class: 'dim small center' }, 'You will not be charged yet'));
      reserve.href = '#/book/' + id + '?' + qs({ check_in: ci.value, check_out: co.value, ...gq, adults: gq.adults === 1 ? '' : gq.adults });
      reserve.setAttribute('aria-disabled', 'false');
    } catch (e) { if (t !== ticket) return; breakdown.replaceChildren(); inline(form, e.message); }
  }
  reserve.addEventListener('click', e => { if (reserve.getAttribute('aria-disabled') === 'true') { e.preventDefault(); if (!ci.value || !co.value) inline(form, 'Add check-in and checkout dates first.'); } });
  form.addEventListener('change', requote);
  const calHolder = el('div', { class: 'calendar', 'data-calendar': id });
  let calMonth = month, cal = g.calendar;
  const drawCal = () => {
    const prevOk = calMonth > today().slice(0, 7), nextOk = calMonth < '2027-02';
    const shift = async n => { const d = new Date(calMonth + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); calMonth = d.toISOString().slice(0, 7); cal = (await call(T('listings.get'), { listing_id: id, month: calMonth, reviews_limit: 1 })).calendar; drawCal(); };
    calHolder.replaceChildren(
      el('div', { class: 'cal-head' }, el('h2', {}, ci.value && co.value && co.value > ci.value ? `${plural(nightsBetween(ci.value, co.value), 'night')} in ${inHood(l.neighborhood)}` : 'Select check-in date'),
        el('p', { class: 'dim small' }, ci.value && co.value ? range(ci.value, co.value) : `Minimum stay: ${plural(l.min_stay, 'night')}`),
        el('div', { class: 'cal-nav' }, el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous month', disabled: !prevOk, onclick: () => shift(-1) }, '\u2039'), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next month', disabled: !nextOk, onclick: () => shift(1) }, '\u203A'))),
      calendarMonths(cal, (date, available) => {
        if (!ci.value || co.value || date <= ci.value) { if (!available) return; ci.value = date; co.value = ''; }
        else co.value = date;
        drawCal(); requote();
      }, { ci: ci.value, co: co.value }),
      el('button', { type: 'button', class: 'linkish small', onclick: () => { ci.value = ''; co.value = ''; drawCal(); requote(); } }, 'Clear dates'));
  };
  drawCal();
  form.addEventListener('change', drawCal);
  requote();
  const reviewsList = el('ul', { class: 'reviews' });
  let shownReviews = 0;
  const addReviews = items => { for (const x of items) reviewsList.append(el('li', { class: 'review' }, el('div', { class: 'who-row' }, el('span', { class: 'avatar small', 'aria-hidden': 'true' }, (x.reviewer_first_name || 'G')[0]), el('div', {}, el('strong', {}, x.reviewer_first_name), el('p', { class: 'dim small' }, monthName(x.created_at.slice(0, 7)) + ' \u00b7 ' + '\u2605'.repeat(x.overall)))), el('p', {}, x.text))); shownReviews += items.length; };
  addReviews(rv.items);
  const more = rv.count > shownReviews ? el('button', { class: 'btn ghost', type: 'button', onclick: async () => {
    const r = (await call(T('listings.get'), { listing_id: id, month: calMonth, reviews_offset: shownReviews, reviews_limit: 12 })).reviews;
    addReviews(r.items); if (shownReviews >= rv.count) more.remove(); else more.textContent = `Show more reviews (${rv.count - shownReviews} more)`;
  } }, `Show more reviews (${rv.count - shownReviews} more)`) : null;
  const amen = l.amenities.map(a => el('li', {}, AMENITY[a] || a));
  const amenList = el('ul', { class: 'amenities' }, amen.slice(0, 10));
  const allAmen = amen.length > 10 ? el('button', { class: 'btn ghost', type: 'button', onclick: e => { amenList.replaceChildren(...amen); e.target.remove(); } }, `Show all ${amen.length} amenities`) : null;
  const ph = m.photos[id] || [];
  const tripQ = qs(tripQuery(new URLSearchParams(location.hash.split('?')[1] || '')));
  return el('div', { class: 'wrap page listing', 'data-listing-id': id },
    back('#/s/' + l.city_id + (tripQ ? '?' + tripQ : ''), `Stays in ${CITY_NAMES[l.city_id]}`),
    el('div', { class: 'title-row' }, title(l.title), el('div', { class: 'title-actions' }, heart('listing', id, l.title, lists))),
    el('p', { class: 'subtitle' }, rating(l.rating), ' \u00b7 ', l.superhost ? 'Superhost \u00b7 ' : '', `${l.neighborhood}, ${CITY_NAMES[l.city_id]}`),
    el('div', { class: 'gallery' }, [0, 1, 2].map(n => photo(m, id, n, l.title, n === 0 ? 'main' : 'side'))),
    ph.length ? el('p', { class: 'small dim', 'data-photo-note': 'true' }, `Photos show ${ph.map(p => p.shows).join(', ')} like this one, not this listing. `, ph.map((p, i) => [i ? ' | ' : '', credit(p)])) : null,
    el('div', { class: 'listing-grid' },
      el('div', { class: 'listing-main' },
        el('section', { class: 'sec' }, el('h2', {}, `${placeName(l)} in ${inHood(l.neighborhood)}, ${CITY_NAMES[l.city_id]}`),
          el('p', {}, [plural(l.max_guests, 'guest'), l.bedrooms ? plural(l.bedrooms, 'bedroom') : 'Studio', plural(l.beds, 'bed'), plural(l.bathrooms, l.bath_kind === 'shared' ? 'shared bath' : l.bath_kind === 'private' && l.type_of_place !== 'entire_home' ? 'private bath' : 'bath')].join(' \u00b7 '))),
        el('section', { class: 'sec host-line' }, el('span', { class: 'avatar', 'aria-hidden': 'true' }, h.name[0]), el('div', {}, el('strong', {}, `Hosted by ${h.name}`), el('p', { class: 'dim small' }, [h.superhost ? 'Superhost' : null, `${new Date(state.now).getUTCFullYear() - h.joined_year} years hosting`].filter(Boolean).join(' \u00b7 ')))),
        el('section', { class: 'sec highlights' }, el('ul', {},
          l.self_check_in ? el('li', {}, el('strong', {}, 'Self check-in'), el('span', { class: 'dim' }, `Check yourself in with the ${l.self_check_in_method === 'smart_lock' ? 'smart lock' : l.self_check_in_method === 'keypad' ? 'keypad' : 'lockbox'}.`)) : null,
          h.superhost ? el('li', {}, el('strong', {}, `${h.name} is a Superhost`), el('span', { class: 'dim' }, 'Superhosts are experienced, highly rated hosts.')) : null,
          el('li', {}, el('strong', {}, `${l.cancellation.name} cancellation`), el('span', { class: 'dim' }, l.cancellation.summary)))),
        el('section', { class: 'sec' }, el('p', { class: 'prose' }, l.description)),
        el('section', { class: 'sec' }, el('h2', {}, 'Where you will sleep'), el('ul', { class: 'sleep' }, l.sleeping.map(s => el('li', {}, el('strong', {}, s.room), el('span', { class: 'dim' }, s.beds.map(b => plural(b.count, b.type.replace('_', ' ') + ' bed')).join(', ')))))),
        el('section', { class: 'sec' }, el('h2', {}, 'What this place offers'), amenList, allAmen),
        el('section', { class: 'sec' }, calHolder)),
      el('aside', { class: 'book-card' }, el('div', { class: 'book-card-in' },
        el('p', { class: 'book-price' }, el('strong', {}, usd(l.price.typical_nightly_cents)), ' night', el('span', { class: 'dim small' }, ' typical')), form))),
    el('section', { class: 'sec reviews-sec', 'data-reviews': String(rv.count) },
      el('h2', {}, rv.count ? `\u2605 ${rv.overall.toFixed(2)} \u00b7 ${plural(rv.count, 'review')}` : 'No reviews yet'),
      rv.count ? el('ul', { class: 'cat-bars' }, RATING_CATS.map(([k, label]) => el('li', {}, el('span', {}, label), el('span', { class: 'bar', 'aria-hidden': 'true' }, el('span', { class: 'fill w' + Math.round(rv.categories[k] * 20) })), el('span', { class: 'num' }, rv.categories[k].toFixed(1))))) : null,
      reviewsList, more),
    el('section', { class: 'sec' }, el('h2', {}, 'Where you will be'), el('p', {}, `${l.neighborhood}, ${CITY_NAMES[l.city_id]}`), cityMap(m, l.city_id, [{ ...l, price: l.price }], new URLSearchParams(), 'center')),
    el('section', { class: 'sec host-card' }, el('h2', {}, 'Meet your host'),
      el('div', { class: 'host-box' }, el('div', { class: 'host-id' }, el('span', { class: 'avatar big', 'aria-hidden': 'true' }, h.name[0]), el('strong', {}, h.name), h.superhost ? el('span', { class: 'dim small' }, 'Superhost') : null,
        el('dl', { class: 'facts' }, el('dt', {}, 'Reviews'), el('dd', {}, String(h.reviews_count)), el('dt', {}, 'Rating'), el('dd', {}, h.rating ? h.rating.toFixed(2) + ' \u2605' : 'New'), el('dt', {}, 'Years hosting'), el('dd', {}, String(new Date(state.now).getUTCFullYear() - h.joined_year)))),
        el('div', {}, el('p', {}, h.about), h.work ? el('p', { class: 'dim' }, 'My work: ' + h.work) : null, el('p', { class: 'dim' }, 'Speaks ' + h.languages.join(', ')),
          el('p', {}, `Response rate: ${h.response_rate_pct}%`), el('p', {}, `Responds ${h.response_time}`),
          el('a', { class: 'btn ghost', href: '#/inbox/new?' + qs({ listing: id }) }, 'Message host')))),
    el('section', { class: 'sec things' }, el('h2', {}, 'Things to know'),
      el('div', { class: 'cols3' },
        el('div', {}, el('h3', {}, 'House rules'), el('ul', {}, el('li', {}, `Check-in after ${clock(l.house_rules.check_in_after)}`), el('li', {}, `Checkout before ${clock(l.house_rules.checkout_before)}`), el('li', {}, `${plural(l.house_rules.max_guests, 'guest')} maximum`),
          el('li', {}, l.house_rules.pets_allowed ? 'Pets allowed' : 'No pets'), el('li', {}, l.house_rules.smoking_allowed ? 'Smoking allowed' : 'No smoking'), el('li', {}, l.house_rules.events_allowed ? 'Events allowed' : 'No parties or events'), l.house_rules.quiet_hours ? el('li', {}, `Quiet hours ${l.house_rules.quiet_hours}`) : null, l.house_rules.additional.map(a => el('li', {}, a)))),
        el('div', {}, el('h3', {}, 'Safety and property'), el('ul', {}, ['smoke_alarm', 'carbon_monoxide_alarm', 'fire_extinguisher', 'first_aid_kit'].map(a => el('li', {}, (l.amenities.includes(a) ? '' : 'No ') + (AMENITY[a] || a).toLowerCase().replace(/^./, c => c.toUpperCase()))))),
        el('div', {}, el('h3', {}, 'Cancellation policy'), el('p', {}, l.cancellation.summary), el('p', { class: 'dim small' }, 'Times are the listing\'s local time.')))));
}

// Price lines composed by Lanternfield (nights, extra guests, discount, cleaning, service fee, each tax).
export function priceDetails(p, compact = false) {
  const lines = p.lines.map(x => el('div', { class: 'line' + (x.amount_cents < 0 ? ' minus' : ''), 'data-code': x.code }, el('span', {}, x.code === 'nightly' ? `${usd(Math.round(p.nightly_subtotal_cents / p.nights))} x ${plural(p.nights, 'night')}` : x.label), el('span', {}, usd(x.amount_cents))));
  return el('div', { class: 'price-details' }, compact ? null : el('h3', {}, 'Price details'), lines,
    el('div', { class: 'line total', 'data-total': String(p.total_cents) }, el('span', {}, 'Total (USD)'), el('span', {}, usd(p.total_cents))));
}

// ---- Checkout ("Confirm and pay")
export async function checkout({ parts, query: q }) {
  const id = parts[1];
  const [g, a] = await Promise.all([call(T('listings.get'), { listing_id: id, reviews_limit: 1 }), call(T('account.get'))]);
  const l = g.listing, acct = a.account, m = await loadMedia();
  const formId = 'checkout:' + id;
  const ci = el('input', { type: 'date', name: 'check_in', min: today(), max: '2027-03-30', value: q.get('check_in') || '', 'aria-label': 'Check-in' });
  const co = el('input', { type: 'date', name: 'check_out', min: addDays(today(), 1), max: '2027-03-31', value: q.get('check_out') || '', 'aria-label': 'Checkout' });
  const gsel = (name, label, min, max) => { const s = el('select', { name, 'aria-label': label }, Array.from({ length: max - min + 1 }, (_, i) => el('option', { value: String(min + i) }, String(min + i)))); s.value = String(guestsOf(q)[name]); return field(label, s); };
  const pay = el('fieldset', { class: 'pay' }, el('legend', {}, 'Pay with'),
    el('label', { class: 'radio' }, el('input', { type: 'radio', name: 'card_choice', value: 'saved', checked: true }), ` ${acct.guest.card.brand} ending in ${acct.guest.card.last4}`, el('span', { class: 'dim small' }, ' (simulated card)')),
    el('label', { class: 'radio' }, el('input', { type: 'radio', name: 'card_choice', value: 'other' }), ' Another simulated card'),
    el('div', { class: 'row2 other-card' }, field('Card brand', el('select', { name: 'card_brand', 'aria-label': 'Card brand' }, ['Visa', 'Mastercard', 'American Express', 'Discover'].map(b => el('option', { value: b }, b)))),
      field('Last 4 digits', el('input', { name: 'card_last4', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', 'aria-label': 'Last 4 digits' }))));
  const who = el('fieldset', { class: 'who-coming' }, el('legend', {}, 'Who is coming'), el('p', { class: 'dim small' }, 'Saved guests on your account'),
    acct.saved_guests.map(sg => el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'saved_guest_ids', value: sg.guest_id }), ` ${sg.name}`, el('span', { class: 'dim small' }, ` (${sg.kind})`))));
  const side = el('div', { class: 'checkout-side', 'aria-live': 'polite' });
  const confirm = el('button', { class: 'btn brand wide', type: 'submit', 'data-action': 'bookings.create', disabled: true }, 'Confirm and pay');
  const form = el('form', { class: 'checkout-form', 'data-form': 'checkout', novalidate: true },
    el('section', { class: 'sec' }, el('h2', {}, 'Your trip'), el('div', { class: 'row2' }, field('Check-in', ci), field('Checkout', co)),
      el('div', { class: 'row4' }, gsel('adults', 'Adults', 1, 16), gsel('children', 'Children', 0, 15), gsel('infants', 'Infants', 0, 5), gsel('pets', 'Pets', 0, 5))),
    el('section', { class: 'sec' }, who),
    el('section', { class: 'sec' }, pay),
    el('section', { class: 'sec policy-box' }),
    el('section', { class: 'sec' }, el('h2', {}, 'Ground rules'), el('p', {}, 'Follow the house rules and treat the home like your own.')),
    el('div', { class: 'confirm-box' }, el('p', { class: 'dim small' }, 'By selecting the button, you agree to the house rules and the cancellation policy. This is a simulated booking: no card is charged.'), confirm));
  const keep = draft(formId, form, { skip: ['check_in', 'check_out', ...GUEST_KEYS] });
  let quote = null, ticket = 0;
  const syncCard = () => { form.querySelector('.other-card').hidden = form.elements.card_choice.value !== 'other'; };
  // One intended booking per listing, dates and guests: after a lost answer the next press (also after leaving
  // the page) resends the same request, which is never booked twice.
  const bookKey = () => `book ${id} ${ci.value} ${co.value} ` + GUEST_KEYS.map(k => form.elements[k].value).join(',');
  async function requote() {
    const t = ++ticket; quote = null; confirm.disabled = true; clearInline(form.querySelector('.confirm-box'));
    if (pendingFor(bookKey())) { confirm.disabled = false; inline(form.querySelector('.confirm-box'), LOST, 'status'); }
    const gq = Object.fromEntries(GUEST_KEYS.map(k => [k, Number(form.elements[k].value)]));
    history.replaceState(null, '', '#/book/' + id + '?' + qs({ check_in: ci.value, check_out: co.value, ...gq, adults: gq.adults === 1 ? '' : gq.adults }));
    if (!ci.value || !co.value || co.value <= ci.value) { side.replaceChildren(summary(null)); inline(form.querySelector('.confirm-box'), !ci.value || !co.value ? 'Add check-in and checkout dates.' : message('invalid_dates')); return; }
    side.replaceChildren(summary(null, 'Checking the price...'));
    try {
      const r = (await call(T('quotes.get'), { listing_id: id, check_in: ci.value, check_out: co.value, ...gq })).quote;
      if (t !== ticket) return;
      quote = r; confirm.disabled = false;
      side.replaceChildren(summary(r));
      form.querySelector('.policy-box').replaceChildren(el('h2', {}, 'Cancellation policy'),
        el('p', {}, el('strong', {}, `Free cancellation before ${at(r.cancellation.full_refund_until)}. `), r.cancellation.summary));
    } catch (e) { if (t !== ticket) return; side.replaceChildren(summary(null)); if (!pendingFor(bookKey())) inline(form.querySelector('.confirm-box'), e.message); }
  }
  const summary = (r, wait) => el('div', { class: 'summary-card' },
    el('div', { class: 'sum-head' }, photo(m, id, 0, l.title, 'thumb'), el('div', {}, el('p', { class: 'dim small' }, placeName(l)), el('strong', {}, l.title), el('p', { class: 'small' }, rating(l.rating)))),
    r ? [el('p', { class: 'small' }, range(r.check_in, r.check_out), ' \u00b7 ', guestLine(r.guests)), priceDetails(r)] : el('p', { class: 'dim' }, wait || 'Choose dates to see the price.'));
  form.addEventListener('change', e => { if (e.target.name === 'card_choice') return syncCard(); if (['check_in', 'check_out', ...GUEST_KEYS].includes(e.target.name)) requote(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const box = form.querySelector('.confirm-box'); clearInline(box);
    for (const n of form.querySelectorAll('.field-msg')) n.remove();
    const pending = pendingFor(bookKey());
    if (!quote && !pending) return inline(box, 'Wait for the price to load, or fix the dates and guests above.');
    let card;
    if (form.elements.card_choice.value === 'other') {
      const last4 = form.elements.card_last4;
      if (!/^\d{4}$/.test(last4.value)) { last4.after(el('span', { class: 'field-msg', role: 'alert' }, 'Enter the last 4 digits of the card, numbers only.')); return inline(box, 'Check the card details above.'); }
      card = { brand: form.elements.card_brand.value, last4: last4.value };
    }
    const ids = [...form.querySelectorAll('[name=saved_guest_ids]:checked')].map(x => x.value);
    const r = await write(T('bookings.create'), { quote_id: quote ? quote.quote_id : null, ...(card ? { card } : {}), ...(ids.length ? { saved_guest_ids: ids } : {}) },
      { saved: keep.clear, key: bookKey(), done: 'Your reservation is confirmed.', next: res => '#/trips/' + res.booking.booking_id + '/confirmed', where: box, button: confirm });
    if (!r && !state.stale) requote();
  });
  syncCard();
  requote();
  const backQ = qs({ check_in: ci.value, check_out: co.value, ...Object.fromEntries(GUEST_KEYS.map(k => [k, q.get(k) || ''])) });
  return el('div', { class: 'wrap page checkout' }, back('#/rooms/' + id + (backQ ? '?' + backQ : ''), 'Back to the listing'), title('Confirm and pay'), el('div', { class: 'checkout-grid' }, form, side));
}
