// vw-specialties /specialties: the directory hero with the search bar, then every specialty A to Z in four columns.
// vw-specialty /specialties/<specialty_id>?metro=…: the specialty in one city: hero, plan tiles, the count, the list of
// clinicians with a week of day cells each beside a map, then cities and neighborhoods, visit reasons, common questions
// answered from the data, "Find doctors" links and the breadcrumb (visitwise.specialties.get plus visitwise.search).
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {portrait, offersVideo} from '../avatar.js';
import {createMap} from '../map.js';
import {searchBar, searchHref} from '../searchbar.js';
import {placeGroups} from '../places.js';
import {catalog, starsOf, providerHref, addressText, factLine, dayGrid, dateRange, factItems, pager, linkFarm, crumbs, metroName, metroOf, reasonHref, specialtyHref, accordion} from '../parts.js';
import {count, miles, numericDate, addDays, dateShort, nextText, localDate, listText, inWords, aOrAn} from '../format.js';
import {sliceFor, UNCONFIRMED, BRAND} from '../meta.js';
import {setSpecialties, popularSpecialties} from '../shell.js';
import {plansBand} from './home.js';
import {searchRefusal} from './results.js';
import {navigate} from '../router.js';

const WEEK = 7;
const num = n => Number(n || 0).toLocaleString('en-US');
export const heroArt = () => h('img', {class: 'spec-hero-art', src: '/art/hero-care.svg', alt: '', width: 551, height: 298});

export async function specialtiesPage(ctx) {
  const household = await ctx.household();
  const metro = ctx.query.get('metro') || '';
  const cat = await catalog(metro ? {metro} : {});
  if (!metro) setSpecialties(cat.specialties);
  const list = cat.specialties.slice().sort((a, b) => String(a.plural || a.label).localeCompare(String(b.plural || b.label)));
  const place = metroOf(cat, metro) || household.metro;
  const hero = h('section', {class: 'spec-hero'}, h('div', {class: 'spec-hero-inner'}, heroArt(),
    h('h1', {class: 'spec-title'}, 'Browse care by specialty'),
    h('p', {class: 'spec-sub'}, 'Every kind of doctor and clinic on Visitwise' + (place ? ', with how many are in ' + metroName(place) : '')),
    searchBar({variant: 'wide', values: metro ? {metro} : {zip: household.home_zip || ''}, catalog: cat, household})));
  const az = h('section', {class: 'az', 'aria-labelledby': 'az-title'},
    h('h2', {class: 'az-title', id: 'az-title'}, 'All specialties'),
    h('ul', {class: 'az-list'}, list.map(s => h('li', {class: 'az-item' + (s.provider_count ? '' : ' is-none')}, link(specialtyHref(s.id, {metro}), {}, s.plural || s.label), h('span', {class: 'az-count'}, s.provider_count ? String(s.provider_count) : 'none yet')))));
  return {title: 'Specialties', frame: 'site', hero: 'sky', route: 'specialties', cls: 'page-specialties', node: h('div', {}, hero, az)};
}

// The carriers whose network a clinician is in: "In network for Aetna, Cigna, Medicare + 12 more", the first three by
// name and a link to the profile's full list for the rest (visitwise.search's accepts).
export function acceptsLine(acc, moreHref) {
  if (!acc || !acc.carrier_count) return h('div', {class: 'meta-line accepts-line'}, icon('shield-off', 'icon-sm'), h('span', {}, 'Insurance not listed: self-pay visits'));
  return h('div', {class: 'meta-line accepts-line'}, icon('shield-ok', 'icon-sm'),
    h('span', {class: 'accepts-text'}, 'In network for ' + acc.carriers.join(', '), acc.more_count ? [' + ', link(moreHref, {class: 'ulink'}, acc.more_count + ' more')] : null,
      acc.unconfirmed ? h('span', {class: 'muted'}, acc.unconfirmed === acc.carrier_count ? ' (' + UNCONFIRMED + ')' : ' (' + acc.unconfirmed + ' ' + UNCONFIRMED + ')') : null));
}

function srow(r, {today, back, map, planId, patientId, network}) {
  const p = r.provider;
  const extra = {back, ...(planId ? {plan: planId} : {}), ...(patientId ? {patient: patientId} : {}), ...(r.location ? {loc: r.location.id} : {})};
  const href = providerHref(p.id, extra);
  const days = new Map((r.days || []).map(d => [d.date, d]));
  const from = (r.days && r.days[0] && r.days[0].date) || today;
  const week = dateRange(from, addDays(from, WEEK - 1)).map(d => days.get(d) || {date: d, open_count: 0});
  const open = week.some(d => d.open_count);
  // No open time this week: one button to the first open time after it (search's next_available, include_later).
  const after = r.next_available;
  const nextHref = after ? providerHref(p.id, {...extra, loc: after.location_id || extra.loc, from: after.date, day: after.date}) : href;
  const grid = open
    ? dayGrid(week, {cls: 'day-grid-4', hrefFor: d => providerHref(p.id, {...extra, day: d}), more: {href, label: 'More', aria: 'More times for ' + p.display_name}})
    : h('div', {class: 'srow-next'}, link(nextHref, {class: 'btn btn-accent next-btn'}, after ? 'Next available ' + dateShort(after.date) : 'No open times in the next 90 days'));
  const row = h('article', {class: 'srow', dataset: {id: p.id}},
    portrait(p, {size: 120, video: offersVideo(p)}),
    h('div', {class: 'srow-info'},
      link(href, {class: 'srow-name'}, p.display_name),
      h('p', {class: 'prow-spec'}, (p.specialty_label || p.primary_specialty.label) + ((p.visit_types || []).includes('video') ? ' (also by video)' : '')),
      h('div', {class: 'srow-lines'},
        starsOf(p, {reviewsHref: href + '#reviews'}),
        r.location ? h('div', {class: 'meta-line'}, icon('pin', 'icon-sm'), h('span', {}, r.distance_miles === null || r.distance_miles === undefined ? null : [miles(r.distance_miles), h('span', {class: 'dot-sep'})], addressText(r.location))) : null,
        r.in_network !== null && r.in_network !== undefined ? h('div', {class: 'meta-line'}, icon(r.in_network ? 'shield-ok' : 'shield-off', 'icon-sm'),
          h('span', {}, r.in_network ? 'In-network' : 'Out-of-network', network ? [h('span', {class: 'dot-sep'}), network] : ' for your plan', r.in_network && r.network_confirmed === false ? h('span', {class: 'muted'}, ' (' + UNCONFIRMED + ')') : null)) : acceptsLine(r.accepts, href + '#plans'),
        factItems(factLine(p, {accepting: r.accepting_new, status: r.patient_status})))),
    grid,
    // A narrow window shows the week as one button to the first open time (the "Next available" button already is one).
    open && r.next_open ? link(providerHref(p.id, {...extra, day: localDate(r.next_open.start)}), {class: 'btn btn-primary btn-block row-next'}, nextText(r.next_open.start, today, r.location && r.location.tz_label)) : null);
  row.addEventListener('mouseenter', () => map && map.highlight(p.id, true));
  row.addEventListener('mouseleave', () => map && map.highlight(p.id, false));
  return row;
}

export async function specialtyPage(ctx) {
  const id = ctx.params.id, q = ctx.query;
  const household = await ctx.household();
  const metroId = q.get('metro') || '';
  const cat = await catalog(metroId ? {metro: metroId} : {});
  if (!metroId) setSpecialties(cat.specialties);
  const today = await ctx.today();
  const planId = q.get('plan') || '', patientId = q.get('patient') || '', carrierId = q.get('carrier') || '', page = Number(q.get('page')) || 1;
  const metro = metroOf(cat, metroId || cat.homeMetro) || household.metro || {name: 'this area', state: ''};
  const zip = household.home_zip || '';
  const where = metro.id && cat.metros.length ? {metro: metro.id} : zip ? {zip} : {};
  const keep = {metro: metroId, plan: planId, carrier: carrierId, patient: patientId};
  let info, found;
  try {
    [info, found] = await Promise.all([
      read('specialties.get', {specialty_id: id, ...(metroId ? {metro: metroId} : {})}),
      read('search', {specialty_id: id, ...where, ...(planId ? {plan_id: planId} : {}), ...(carrierId ? {carrier_id: carrierId} : {}), ...(patientId ? {patient_id: patientId} : {}),
        ...(today ? {date_from: today, date_to: addDays(today, WEEK - 1)} : {}), include_later: true, ...(page > 1 ? {page} : {})})
    ]);
  } catch (e) {
    // An unknown plan, patient or city in the link: say which, with this list without it. An unknown specialty is the
    // router's not-found page.
    const refused = searchRefusal(e, {specialty: id, plan: planId, patient: patientId, metro: metroId}, {household, cat, navigate, hrefOf: v => specialtyHref(id, {plan: v.plan, patient: v.patient, metro: v.metro}), fixed: ['specialty']});
    if (refused) return refused;
    throw e;
  }
  const s = info.specialty, plural = s.plural || s.label, city = metroName(metro);
  const back = searchHref({specialty: id, ...where, plan: planId, carrier: carrierId, patient: patientId});
  const backQuery = back.replace(/^\/search\??/, '');
  const labels = (found.filters_applied && found.filters_applied.labels) || {};

  const hero = h('section', {class: 'spec-hero city-hero'}, h('div', {class: 'spec-hero-inner'}, heroArt(),
    info.total ? h('h1', {class: 'spec-title'}, Number(info.total).toLocaleString('en-US') + ' ', h('b', {}, info.total === 1 ? s.label : plural), ' you can book in ', h('b', {}, city))
      : h('h1', {class: 'spec-title'}, 'No ', h('b', {}, plural), ' in ', h('b', {}, city), ' yet'),
    h('p', {class: 'spec-sub'}, info.total ? 'Look at the week ahead, check your plan and book online.' : 'Nobody of this kind is listed here. See the other cities below.'),
    searchBar({variant: 'wide', values: {specialty: id, ...where, plan: planId, carrier: carrierId, patient: patientId}, catalog: cat, household})));
  const elsewhere = (!info.total && found.none_found && found.none_found.other_cities) || [];
  const ins = !info.total ? null : plansBand({cat, household, cls: 'city-ins', title: 'Find someone in your network: ' + count(cat.plans.length, 'plan') + ' to choose from', sub: 'which ' + inWords(plural) + ' take it',
    current: planId, carrier: carrierId, onPick: got => navigate(specialtyHref(id, {metro: metroId, plan: got.plan, patient: got.patient}))});

  const results = found.results || [];
  const map = createMap({slice: sliceFor(metro), cls: 'city-map', center: metro.center, label: 'Map of the ' + results.length + ' ' + inWords(plural) + ' listed',
    expand: {label: 'Search by location', icon: 'search', onclick: () => navigate(back)},
    pins: results.filter(r => r.pin || r.location).map(r => ({id: r.provider.id, lat: (r.pin || r.location).lat, lng: (r.pin || r.location).lng, index: (r.pin && r.pin.index) || 0, label: r.provider.display_name})),
    onPinClick: pid => { const r = results.find(x => x.provider.id === pid);
      navigate(providerHref(pid, {back: backQuery, ...(planId ? {plan: planId} : {}), ...(patientId ? {patient: patientId} : {}), ...(r && r.location ? {loc: r.location.id} : {})})); }});
  const pagerNav = pager(found.page || 1, found.page_count || 1, {hrefOf: n => specialtyHref(id, {...keep, page: n}), label: 'Result pages'});
  const listing = !info.total ? h('section', {class: 'city-section'}, h('h2', {class: 'city-count-title'}, elsewhere.length ? plural + ' in other cities' : 'We have none in our other cities either'),
    elsewhere.length ? h('div', {class: 'chip-list'}, elsewhere.map(c => link(specialtyHref(id, {metro: c.metro_id}), {class: 'chip'}, metroName(c) + ' (' + num(c.provider_count) + ')'))) : h('p', {}, link('/specialties' + (metroId ? '?metro=' + metroId : ''), {class: 'ulink'}, 'See all specialties')))
    : h('section', {class: 'city-section'},
    h('div', {class: 'city-count'}, h('h2', {class: 'city-count-title'}, count(info.total, inWords(s.label), inWords(plural)) + ' in ' + city),
      h('p', {class: 'city-count-sub'}, 'Listed from public records. Open times are the ones you can book on Visitwise.'), link('/help/how-search-works', {class: 'ulink'}, 'How our search works')),
    h('div', {class: 'city-layout'},
      h('div', {}, h('div', {class: 'city-list-head'}, h('h3', {class: 'city-list-title'}, planId || carrierId ? count(found.total, 'provider') + ' in network' : 'All providers'), h('span', {class: 'city-updated'}, today ? 'Open times as of ' + numericDate(today) : '')),
        results.length ? h('div', {class: 'srows'}, results.map(r => srow(r, {today, back: backQuery, map, planId, patientId, network: labels.plan || labels.carrier})))
          : h('p', {class: 'empty'}, found.none_found && found.none_found.because === 'plan' ? 'None of them takes this plan in the coming weeks. ' : 'No ' + inWords(plural) + ' match here yet. ', link(specialtyHref(id, {metro: metroId}), {class: 'ulink'}, 'See all of them')), pagerNav), map.el));

  const cities = info.by_city || [], reasons = info.visit_reasons || [];
  const more = !info.total ? null : h('section', {class: 'city-section'}, h('div', {class: 'city-more'},
    h('div', {}, h('h2', {class: 'city-more-title'}, plural + (metro.id === 'nyc' ? ' by borough and neighborhood' : ' by city and neighborhood')),
      cities.length ? h('ul', {class: 'hood-list'}, placeGroups(cities, metro.id).flatMap(g => [
        h('li', {class: 'hood-item'}, g.linked ? link(searchHref({specialty: id, city: g.name, metro: metro.id, radius: 'in'}), {class: 'ulink'}, g.name) : h('b', {}, g.name), g.n === null ? null : ' (' + g.n + ')'),
        ...g.places.map(x => h('li', {class: 'hood-item is-inner'}, x.city ? link(searchHref({specialty: id, city: x.city, metro: metro.id, radius: 'in'}), {class: 'ulink'}, x.name) : x.name, ' (' + x.n + ')'))])) : h('p', {class: 'muted'}, 'No locations listed.')),
    h('div', {}, h('h2', {class: 'city-more-title'}, 'What people see them for'), h('div', {class: 'chip-list'}, reasons.slice(0, 40).map(r => link(searchHref({specialty: id, reason: r.id, ...where, plan: planId, patient: patientId}), {class: 'chip'}, r.label))))));

  // Common questions, answered from this list.
  const soon = results.map(r => (r.next_open && r.next_open.start) || (r.next_available && (r.next_available.start || r.next_available.date))).filter(Boolean).sort()[0];
  const video = results.filter(r => offersVideo(r.provider)).length;
  const faq = !info.total ? null : h('section', {class: 'city-section'}, h('div', {class: 'dir-block faq'}, h('h2', {class: 'city-more-title'}, 'Common questions about ' + inWords(plural)),
    accordion('How soon can I see ' + aOrAn(inWords(s.label)) + ' in ' + metro.name + '?', h('p', {}, soon ? 'The earliest open time on this page is ' + dateShort(localDate(soon)) + '. ' : 'Nobody on this page has an open time in the coming week. ', 'Change the dates in the search to look further ahead. ', link(back, {class: 'ulink'}, 'See open times'))),
    accordion('How do I find one who takes my insurance?', h('p', {}, 'Add your plan at the top of this page. The list then shows only ' + inWords(plural) + ' who are in network on the days shown. Where no insurer has confirmed a network, the line says so.')),
    accordion('Can I have a video visit?', h('p', {}, video ? count(video, 'person', 'people') + ' on this page also ' + (video === 1 ? 'sees' : 'see') + ' patients by video. ' : 'Nobody on this page offers video visits. ', link(searchHref({specialty: id, ...where, type: 'video'}), {class: 'ulink'}, 'Search for video visits'))),
    reasons.length ? accordion('What can I book a visit for?', h('p', {}, 'These are the visits ' + BRAND + ' offers with ' + inWords(plural) + ', among others: ' + listText(reasons.slice(0, 6).map(r => inWords(r.label)), 6) + '.')) : null));

  const farm = linkFarm([
    ['Specialties', [...popularSpecialties(cat.specialties.filter(x => x.provider_count), 15).map(x => [metro.name + ' ' + (x.plural || x.label), specialtyHref(x.id, {metro: metroId})]), ['More specialties', '/specialties' + (metroId ? '?metro=' + metroId : '')]]],
    ['Locations', [...cat.metros.filter(m => m.id !== metro.id).map(m => [metroName(m) + ' ' + plural, specialtyHref(id, {metro: m.id})]), ['More locations', '/locations']]],
    ['Insurances', [...cat.carriers.slice(0, 11).map(c => [c.name + ' ' + plural, specialtyHref(id, {metro: metroId, carrier: c.id})]), ['More insurances', '/insurance']]],
    ['More', reasons.slice(0, 11).map(r => [r.label, reasonHref(r, metroId)])]]);
  return {title: plural + ' in ' + city, frame: 'site', hero: 'sky', route: 'specialty', cls: 'page-specialty', flush: true,
    node: h('div', {}, hero, ins, listing, more, faq, farm, crumbs([[plural, specialtyHref(id)], [city, null]]))};
}
