// vw-specialties /specialties: the directory hero with the search bar, then every specialty A to Z in four columns.
// vw-specialty /specialties/<specialty_id>: the specialty in this metro: hero, plan tiles, the count, the list of
// clinicians near the home ZIP with a week of day cells each beside a map, then cities, neighborhoods and the
// specialty's visit reasons (visitwise.specialties.get plus visitwise.search).
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {portrait, offersVideo} from '../avatar.js';
import {carrierLogo} from '../marks.js';
import {createMap} from '../map.js';
import {searchBar, searchHref, pickPlan} from '../searchbar.js';
import {catalog, starsOf, providerHref, addressText, factLine, dayGrid, dateRange, factItems, pager} from '../parts.js';
import {count, miles, numericDate, addDays, dateShort, nextText, localDate} from '../format.js';
import {SLICE_FOR_METRO} from '../meta.js';
import {setSpecialties} from '../shell.js';
import {searchRefusal} from './results.js';
import {navigate} from '../router.js';

const WEEK = 7;

function heroArt() {
  return h('img', {class: 'spec-hero-art', src: '/icons/hero-art.svg', alt: '', width: 560, height: 300});
}

export async function specialtiesPage(ctx) {
  const household = await ctx.household();
  const cat = await catalog();
  setSpecialties(cat.specialties);
  const list = cat.specialties.slice().sort((a, b) => String(a.plural || a.label).localeCompare(String(b.plural || b.label)));
  const bar = searchBar({variant: 'wide', values: {zip: household.home_zip || ''}, catalog: cat, household});
  const hero = h('section', {class: 'spec-hero'}, h('div', {class: 'spec-hero-inner'},
    heroArt(),
    h('h1', {class: 'spec-title'}, 'Browse care by specialty'),
    h('p', {class: 'spec-sub'}, 'Every kind of clinician listed on Visitwise in ' + ((household.metro && household.metro.name) || 'this area') + '.'),
    bar));
  const az = h('section', {class: 'az', 'aria-labelledby': 'az-title'},
    h('h2', {class: 'az-title', id: 'az-title'}, 'Specialties, A to Z'),
    h('ul', {class: 'az-list'}, list.map(s => h('li', {class: 'az-item'},
      link('/specialties/' + encodeURIComponent(s.id), {}, s.plural || s.label),
      h('span', {class: 'az-count'}, String(s.provider_count || 0))))));
  return {title: 'Specialties', frame: 'site', route: 'specialties', nav: 'specialties', cls: 'page-specialties', node: h('div', {}, hero, az)};
}

// The carriers a row's clinician takes: "Accepts Aetna, Blue Shield of California, Cigna + 12 more", the first
// three by name and a link to the profile's full plan list for the rest (visitwise.search's accepts).
export function acceptsLine(acc, moreHref) {
  if (!acc || !acc.carrier_count) return h('div', {class: 'meta-line accepts-line'}, icon('shield-ok', 'icon-sm'), h('span', {}, 'No plans listed: self-pay visits'));
  return h('div', {class: 'meta-line accepts-line'}, icon('shield-ok', 'icon-sm'),
    h('span', {class: 'accepts-text'}, 'Accepts ' + acc.carriers.join(', '),
      acc.more_count ? [' + ', link(moreHref, {class: 'ulink'}, acc.more_count + ' more')] : null));
}

function srow(r, {today, back, map, planId, patientId}) {
  const p = r.provider;
  const extra = {back, ...(planId ? {plan: planId} : {}), ...(patientId ? {patient: patientId} : {}), ...(r.location ? {loc: r.location.id} : {})};
  const href = providerHref(p.id, extra);
  const days = new Map((r.days || []).map(d => [d.date, d]));
  const from = (r.days && r.days[0] && r.days[0].date) || today;
  const week = dateRange(from, addDays(from, WEEK - 1)).map(d => days.get(d) || {date: d, open_count: 0});
  const open = week.some(d => d.open_count);
  // No open time this week: one button to the first open time after it (search's next_available, include_later).
  const later = r.next_available;
  const nextHref = later ? providerHref(p.id, {...extra, loc: later.location_id || extra.loc, from: later.date, day: later.date}) : href;
  const grid = open
    ? dayGrid(week, {cls: 'day-grid-4', hrefFor: d => providerHref(p.id, {...extra, day: d}), more: {href, label: 'More', aria: 'More times for ' + p.display_name}})
    : h('div', {class: 'srow-next'}, link(nextHref, {class: 'btn btn-accent next-btn'}, later ? 'Next available ' + dateShort(later.date) : 'No open times in the next 90 days'));
  const row = h('article', {class: 'srow', dataset: {id: p.id}},
    portrait(p, {size: 120, video: offersVideo(p)}),
    h('div', {class: 'srow-info'},
      link(href, {class: 'srow-name'}, p.display_name),
      h('p', {class: 'prow-spec'}, (p.specialty_label || p.primary_specialty.label) + ((p.visit_types || []).includes('video') ? ' (also by video)' : '')),
      h('div', {class: 'srow-lines'},
        starsOf(p, {reviewsHref: href + '#reviews'}),
        r.location ? h('div', {class: 'meta-line'}, icon('pin', 'icon-sm'), h('span', {}, miles(r.distance_miles), h('span', {class: 'dot-sep'}), addressText(r.location))) : null,
        r.in_network !== null && r.in_network !== undefined ? h('div', {class: 'meta-line'}, icon(r.in_network ? 'shield-ok' : 'shield-off', 'icon-sm'),
          h('span', {}, r.in_network ? 'In network for your plan' : 'Not in network for your plan')) : acceptsLine(r.accepts, href + '#plans'),
        factItems(factLine(p, {accepting: r.accepting_new, status: r.patient_status})))),
    grid,
    // A narrow window shows the week as one button to the first open time (the "Next available" button already is one).
    open && r.next_open ? link(providerHref(p.id, {...extra, day: localDate(r.next_open.start)}), {class: 'btn btn-outline btn-block row-next'}, nextText(r.next_open.start, today)) : null);
  row.addEventListener('mouseenter', () => map && map.highlight(p.id, true));
  row.addEventListener('mouseleave', () => map && map.highlight(p.id, false));
  return row;
}

export async function specialtyPage(ctx) {
  const id = ctx.params.id;
  const q = ctx.query;
  const household = await ctx.household();
  const cat = await catalog();
  setSpecialties(cat.specialties);
  const today = await ctx.today();
  const planId = q.get('plan') || '', patientId = q.get('patient') || '';
  const zip = household.home_zip || '';
  let info, found;
  try {
    [info, found] = await Promise.all([
      read('specialties.get', {specialty_id: id}),
      read('search', {specialty_id: id, ...(zip ? {zip} : {}), ...(planId ? {plan_id: planId} : {}), ...(patientId ? {patient_id: patientId} : {}),
        ...(today ? {date_from: today, date_to: addDays(today, WEEK - 1)} : {}), include_later: true, ...(Number(q.get('page')) > 1 ? {page: Number(q.get('page'))} : {})})
    ]);
  } catch (e) {
    // An unknown plan or patient in the link: say which, with this list without it. An unknown specialty is the
    // router's not-found page.
    const hrefOf = v => '/specialties/' + encodeURIComponent(id) + (v.plan || v.patient ? '?' + new URLSearchParams({...(v.plan ? {plan: v.plan} : {}), ...(v.patient ? {patient: v.patient} : {})}).toString() : '');
    const refused = searchRefusal(e, {specialty: id, plan: planId, patient: patientId}, {household, cat, navigate, hrefOf, fixed: ['specialty']});
    if (refused) return refused;
    throw e;
  }
  const s = info.specialty;
  const plural = s.plural || s.label;
  const metro = (household.metro && household.metro.name) || 'this area';
  const back = searchHref({specialty: id, zip, plan: planId, patient: patientId});
  const backQuery = back.replace(/^\/search\??/, '');

  const bar = searchBar({variant: 'wide', values: {specialty: id, zip, plan: planId, patient: patientId}, catalog: cat, household});
  const hero = h('section', {class: 'spec-hero city-hero'}, h('div', {class: 'spec-hero-inner'},
    heroArt(),
    h('h1', {class: 'spec-title'}, Number(info.total).toLocaleString('en-US') + ' ', h('b', {}, info.total === 1 ? s.label : plural), ' you can book in ', h('b', {}, metro)),
    h('p', {class: 'spec-sub'}, 'See open times for the next week and book with the plan you have.'),
    bar));

  const carriers = cat.carriers || [];
  const choose = async current => {
    const got = await pickPlan({plans: cat.plans, carriers, household, current: current || {plan: planId, patient: patientId}});
    if (got) navigate('/specialties/' + encodeURIComponent(id) + '?' + new URLSearchParams({...(got.plan ? {plan: got.plan} : {}), ...(got.patient ? {patient: got.patient} : {})}).toString());
  };
  const ins = h('section', {class: 'city-ins'},
    h('div', {class: 'section-head'}, h('div', {},
      h('h2', {class: 'section-title'}, 'Check your plan: ' + count(cat.plans.length, 'plan') + ' from ' + count(carriers.length, 'carrier')),
      h('p', {class: 'section-sub'}, 'Pick your carrier to mark which ' + plural.toLowerCase() + ' are in its network.'))),
    h('div', {class: 'carrier-tiles'},
      carriers.slice(0, 5).map(c => h('button', {type: 'button', class: 'carrier-tile' + (cat.plans.some(p => p.id === planId && p.carrier_id === c.id) ? ' is-on' : ''),
        'aria-label': 'Plans from ' + c.name, onclick: () => choose({plan: (cat.plans.find(p => p.carrier_id === c.id) || {}).id})}, carrierLogo(c, {width: 124, decorative: true}))),
      h('button', {type: 'button', class: 'carrier-tile carrier-tile-more', onclick: () => choose()}, 'All ' + count(carriers.length, 'carrier'))),
    h('div', {class: 'carrier-actions'}, h('button', {type: 'button', class: 'btn btn-outline', onclick: () => choose()}, planId ? 'Change your plan' : 'Choose your plan')));

  const results = found.results || [];
  const slice = SLICE_FOR_METRO[household.metro && household.metro.id] || SLICE_FOR_METRO.default;
  const map = createMap({slice, cls: 'city-map', label: 'Map of the ' + results.length + ' ' + plural.toLowerCase() + ' listed',
    pins: results.map(r => ({id: r.provider.id, lat: (r.pin || r.location).lat, lng: (r.pin || r.location).lng, index: (r.pin && r.pin.index) || 0, label: r.provider.display_name})),
    onPinClick: pid => { const r = results.find(x => x.provider.id === pid);
      navigate(providerHref(pid, {back: backQuery, ...(planId ? {plan: planId} : {}), ...(patientId ? {patient: patientId} : {}), ...(r && r.location ? {loc: r.location.id} : {})})); }});
  const rows = h('div', {class: 'srows'}, results.map(r => srow(r, {today, back: backQuery, map, planId, patientId})));
  const pageHref = n => { const qs = new URLSearchParams({...(planId ? {plan: planId} : {}), ...(patientId ? {patient: patientId} : {}), ...(n > 1 ? {page: n} : {})}).toString(); return '/specialties/' + encodeURIComponent(id) + (qs ? '?' + qs : ''); };
  const pagerNav = pager(found.page || 1, found.page_count || 1, {hrefOf: pageHref, label: 'Result pages'});
  const listing = h('section', {class: 'city-section'},
    h('div', {class: 'city-count'}, h('h2', {class: 'city-count-title'}, count(info.total, s.label.toLowerCase(), plural.toLowerCase()) + ' in ' + metro),
      h('p', {class: 'city-count-sub'}, 'Listed clinicians with the open times their practices publish on Visitwise.'),
      link(back, {class: 'ulink'}, 'Search with more filters')),
    h('div', {class: 'city-layout'},
      h('div', {}, h('div', {class: 'city-list-head'}, h('h3', {class: 'city-list-title'}, 'Near ' + ((found.filters_applied.labels && found.filters_applied.labels.place) || zip)),
        h('span', {class: 'city-updated'}, today ? 'Open times as of ' + numericDate(today) : '')),
      results.length ? rows : h('p', {class: 'empty'}, 'No ' + plural.toLowerCase() + ' are listed near this ZIP yet.'), pagerNav),
      map.el));

  const cities = info.by_city || [];
  const more = h('section', {class: 'city-section'}, h('div', {class: 'city-more'},
    h('div', {}, h('h2', {class: 'city-more-title'}, plural + ' by city and neighborhood'),
      cities.length ? h('ul', {class: 'hood-list'}, cities.flatMap(c => [h('li', {class: 'hood-item'}, h('b', {}, c.city + ' (' + c.count + ')')),
        ...(c.neighborhoods || []).map(n => h('li', {class: 'hood-item'}, n.name + ' (' + n.count + ')'))])) : h('p', {class: 'muted'}, 'No locations listed.')),
    h('div', {}, h('h2', {class: 'city-more-title'}, 'Visit reasons'),
      h('div', {class: 'chip-list'}, (info.visit_reasons || []).map(r => link(searchHref({specialty: id, reason: r.id, zip, plan: planId, patient: patientId}), {class: 'chip'}, r.label))))));

  return {title: plural + ' in ' + metro, frame: 'site', route: 'specialty', nav: 'specialties', cls: 'page-specialty',
    node: h('div', {}, hero, ins, listing, more)};
}
