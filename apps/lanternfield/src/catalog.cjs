'use strict';
// Read side of the catalog: stay search with filters and map data, the listing page (host card, sleeping
// arrangements, amenities, calendar, rules, policy, reviews), and Experiences and Services in Chicago.
const D = require('./dataset.cjs');
const C = require('./calendar.cjs');
const T = require('./time.cjs');
const R = require('./reviews.cjs');
const B = require('./booking.cjs');
const { fail, ms, copy, addDays, nightsOf } = require('./util.cjs');
const { zoneOf } = require('./common.cjs');

const SORTS = ['recommended', 'price_low', 'price_high', 'rating'];
const CATEGORIES = ['popular', 'family_friendly', 'pet_friendly', 'pools', 'workspace', 'historic', 'design', 'tiny_homes', 'city_views'];
function cityOrFail(q) {
  const s = String(q || '').trim().toLowerCase();
  const c = D.load().catalog.cities.find(x => x.city_id === s || x.name.toLowerCase() === s || `${x.name}, ${x.state}`.toLowerCase() === s);
  if (!c) fail('not_found', `Lanternfield has stays in ${D.load().catalog.cities.map(x => x.name).join(', ')} only.`);
  return c;
}
const today = (cityId, now) => T.localDate(ms(now), zoneOf(cityId));
function hostCard(data, h, now) {
  const own = D.load().catalog.listings.filter(l => l.host_id === h.host_id);
  const reviews = own.flatMap(l => R.listingReviews(data, l.listing_id, now));
  return { host_id: h.host_id, name: h.name, superhost: h.superhost, joined_year: h.joined_year, response_rate_pct: h.response_rate_pct, response_time: h.response_time,
    languages: h.languages, work: h.work, about: h.about, identity_verified: h.identity_verified, listings_count: own.length, reviews_count: reviews.length, rating: reviews.length ? R.summary(reviews).overall : null };
}
// Median nightly price over the next 30 calendar nights (for results without dates).
function typicalNightly(data, l, now) {
  const start = today(l.city_id, now), list = nightsOf(start, addDays(start, 30)).filter(C.inCalendar).map(d => C.price(data, l.listing_id, d)).sort((a, b) => a - b);
  return list.length ? list[Math.floor(list.length / 2)] : null;
}
function summaryOf(data, l, now, price) {
  const h = D.host(l.host_id), rating = R.summary(R.listingReviews(data, l.listing_id, now));
  return { listing_id: l.listing_id, title: l.title, city_id: l.city_id, neighborhood: l.neighborhood, location: l.location, type_of_place: l.type_of_place, property_type: l.property_type,
    bedrooms: l.bedrooms, beds: l.beds, bathrooms: l.bathrooms, max_guests: l.max_guests, categories: l.categories, instant_book: l.instant_book, self_check_in: !!l.self_check_in,
    superhost: h.superhost, host_name: h.name, rating: { overall: rating.overall, count: rating.count }, photos: copy(l.photos), cancellation_policy: l.cancellation_policy, min_stay: l.min_stay, price };
}

function search(data, now, a) {
  const c = cityOrFail(a.city);
  const dated = !!(a.check_in || a.check_out);
  if (dated && !(a.check_in && a.check_out)) fail('invalid_arguments', 'Give both check_in and check_out, or neither.');
  const g = { adults: a.adults ?? 1, children: a.children ?? 0, infants: a.infants ?? 0, pets: a.pets ?? 0 };
  let list = D.load().catalog.listings.filter(l => l.city_id === c.city_id);
  const amen = a.amenities || [];
  list = list.filter(l => (!a.type_of_place || l.type_of_place === a.type_of_place) && (!a.category || l.categories.includes(a.category)) && (!a.neighborhood || l.neighborhood.toLowerCase() === a.neighborhood.toLowerCase())
    && l.bedrooms >= (a.bedrooms_min || 0) && l.beds >= (a.beds_min || 0) && l.bathrooms >= (a.bathrooms_min || 0) && amen.every(x => l.amenities.includes(x))
    && (a.instant_book == null || l.instant_book === a.instant_book) && (a.self_check_in == null || !!l.self_check_in === a.self_check_in)
    && g.adults + g.children <= l.max_guests && (g.pets === 0 || l.house_rules.pets_allowed));
  let rows = [], unavailable = 0;
  for (const l of list) {
    let price;
    if (dated) {
      try { const q = B.stayQuote(data, now, { listing_id: l.listing_id, check_in: a.check_in, check_out: a.check_out, ...g }); price = { basis: 'stay', nights: q.price.nights, total_cents: q.price.total_cents, nightly_average_cents: Math.round(q.price.nightly_subtotal_cents / q.price.nights) }; }
      catch (e) {
        if (['invalid_dates', 'outside_calendar', 'date_in_past'].includes(e.code)) throw e;
        if (!e.code) throw e;
        unavailable++; continue;
      }
    } else price = { basis: 'typical_nightly', typical_nightly_cents: typicalNightly(data, l, now) };
    const avg = price.basis === 'stay' ? price.nightly_average_cents : price.typical_nightly_cents;
    if ((a.price_min_cents != null && avg < a.price_min_cents) || (a.price_max_cents != null && avg > a.price_max_cents)) continue;
    rows.push(summaryOf(data, l, now, price));
  }
  const value = r => r.price.basis === 'stay' ? r.price.total_cents : r.price.typical_nightly_cents;
  const sort = a.sort || 'recommended';
  const score = r => (r.rating.overall || 4) * Math.log(2 + r.rating.count) + (r.superhost ? 0.5 : 0);
  rows.sort((x, y) => (sort === 'price_low' ? value(x) - value(y) : sort === 'price_high' ? value(y) - value(x) : sort === 'rating' ? (y.rating.overall || 0) - (x.rating.overall || 0) || y.rating.count - x.rating.count : score(y) - score(x)) || (x.listing_id < y.listing_id ? -1 : 1));
  const offset = a.offset || 0, limit = a.limit || 20;
  const located = rows.filter(r => r.location);
  return { city: c, check_in: a.check_in || null, check_out: a.check_out || null, guests: g, sort, total: rows.length, unavailable_for_dates: unavailable, offset, results: rows.slice(offset, offset + limit),
    map: { located: located.length, without_location: rows.length - located.length, points: located.map(r => ({ listing_id: r.listing_id, lat: r.location.lat, lon: r.location.lon, price: r.price })) } };
}

function calendarMonths(data, l, now, month) {
  const first = month ? month + '-01' : today(l.city_id, now).slice(0, 8) + '01';
  const months = [];
  for (let k = 0, m = first; k < 2; k++) {
    const next = (() => { const d = new Date(m + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); })();
    const t = today(l.city_id, now);
    months.push({ month: m.slice(0, 7), nights: nightsOf(m, next).filter(C.inCalendar).map(d => {
      const s = C.night(data, l.listing_id, d);
      return { date: d, available: s.status === 'available' && d >= t, price_cents: C.price(data, l.listing_id, d) };
    }) });
    m = next;
  }
  return months;
}
function get(data, now, a) {
  const l = D.listing(a.listing_id);
  if (!l) fail('not_found', `No listing ${a.listing_id}.`);
  const all = R.listingReviews(data, l.listing_id, now), off = a.reviews_offset || 0, lim = a.reviews_limit || 10;
  const policy = D.load().rules.policies[l.cancellation_policy];
  return { listing: { ...summaryOf(data, l, now, { basis: 'typical_nightly', typical_nightly_cents: typicalNightly(data, l, now) }),
    description: l.description, sleeping: copy(l.sleeping), bath_kind: l.bath_kind, amenities: copy(l.amenities), house_rules: copy(l.house_rules),
    self_check_in_method: l.self_check_in, check_in_time: l.check_in_time, checkout_time: l.checkout_time, fees: copy(l.fees), discounts: copy(l.discounts),
    cancellation: { policy: l.cancellation_policy, name: policy.name, summary: policy.summary }, listed_since: l.listed_since, calendar_version: C.version(data, l.listing_id) },
    host: hostCard(data, D.host(l.host_id), now), calendar: calendarMonths(data, l, now, a.month),
    reviews: { ...R.summary(all), offset: off, items: all.slice(off, off + lim) } };
}

// ---- Experiences and Services
function slotsOf(data, now, kind, item, from, days) {
  const z = zoneOf(item.city_id), t = today(item.city_id, now), start = from && from > t ? from : t, out = [];
  for (const d of nightsOf(start, addDays(start, days))) {
    if (d < item.schedule.from || d > item.schedule.to || !item.schedule.weekdays.includes(new Date(d + 'T00:00:00Z').getUTCDay())) continue;
    for (const time of item.schedule.start_times) {
      const s = B.slotInfo(data, kind, item, `${d}T${time}`);
      if (s.startMs <= ms(now)) continue;
      out.push({ slot_start: `${d}T${time}`, starts_at: s.start, spots_left: s.spots_left, capacity: s.capacity });
    }
  }
  return out;
}
const expView = (x, slots) => ({ experience_id: x.experience_id, title: x.title, category: x.category, city_id: x.city_id, meeting_area: x.meeting_area, duration_minutes: x.duration_minutes, price_per_guest_cents: x.price_per_guest_cents, max_guests: x.max_guests, host: copy(x.host), languages: x.languages, photos: copy(x.photos), ...slots });
const svcView = (x, slots) => ({ service_id: x.service_id, title: x.title, category: x.category, city_id: x.city_id, service_area: x.service_area, provider: copy(x.provider), packages: copy(x.packages), price_from_cents: Math.min(...x.packages.map(p => p.price_cents)), photos: copy(x.photos), ...slots });
function chicagoOnly(a) { if (a.city && cityOrFail(a.city).city_id !== 'chicago') fail('not_found', 'Experiences and Services are offered in Chicago only in this version.'); }
function experiencesSearch(data, now, a) {
  chicagoOnly(a);
  let list = D.load().catalog.experiences.filter(x => (!a.category || x.category === a.category) && (a.price_max_cents == null || x.price_per_guest_cents <= a.price_max_cents) && (a.guests == null || a.guests <= x.max_guests));
  const rows = list.map(x => { const slots = slotsOf(data, now, 'experience', x, a.date, a.date ? 1 : 14).filter(s => s.spots_left >= (a.guests || 1)); return expView(x, { next_slots: slots.slice(0, 5) }); }).filter(x => !a.date || x.next_slots.length);
  return { city: 'chicago', total: rows.length, results: rows };
}
function experiencesGet(data, now, a) {
  const x = D.load().experiences.get(a.experience_id);
  if (!x) fail('not_found', `No experience ${a.experience_id}.`);
  return { experience: { ...expView(x, {}), description: x.description, what_to_bring: x.what_to_bring, schedule: copy(x.schedule), slots: slotsOf(data, now, 'experience', x, a.from, a.days || 14) } };
}
function servicesSearch(data, now, a) {
  chicagoOnly(a);
  const rows = D.load().catalog.services.filter(x => !a.category || x.category === a.category)
    .map(x => { const slots = slotsOf(data, now, 'service', x, a.date, a.date ? 1 : 14).filter(s => s.spots_left > 0); return svcView(x, { next_slots: slots.slice(0, 5) }); }).filter(x => !a.date || x.next_slots.length);
  return { city: 'chicago', total: rows.length, results: rows };
}
function servicesGet(data, now, a) {
  const x = D.load().services.get(a.service_id);
  if (!x) fail('not_found', `No service ${a.service_id}.`);
  return { service: { ...svcView(x, {}), description: x.description, schedule: copy(x.schedule), slots: slotsOf(data, now, 'service', x, a.from, a.days || 14) } };
}
module.exports = { search, get, experiencesSearch, experiencesGet, servicesSearch, servicesGet, SORTS, CATEGORIES, cityOrFail, hostCard, summaryOf };
