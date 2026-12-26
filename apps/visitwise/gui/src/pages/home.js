// vw-home /: the hero search, the plans section (carrier tiles and the plan picker), two rows of clinician cards
// from visitwise.search (best rated, soonest open), the popular specialties, how booking works, this household's
// next visits and saved clinicians, then the reference's lower bands filled from our data: a band for practices
// (disabled, later version), clinicians by city and common visit reasons by specialty.
import {h, icon, link, later} from '../dom.js';
import {read} from '../bridge.js';
import {portrait, offersVideo} from '../avatar.js';
import {carrierLogo} from '../marks.js';
import {searchBar, searchHref, pickPlan} from '../searchbar.js';
import {catalog, starsOf, providerHref, factLine, factItems, placeText, reasonsFor} from '../parts.js';
import {nextText, count, instantDay, time} from '../format.js';
import {specialtyIcon, statusLabel} from '../meta.js';
import {setSpecialties} from '../shell.js';
import {navigate} from '../router.js';

const CARDS = 10;

function card(r, today, extra) {
  const p = r.provider;
  const href = providerHref(p.id, {...extra, ...(r.location ? {loc: r.location.id} : {})});
  const place = placeText(r.location);
  return h('article', {class: 'pcard'},
    h('div', {class: 'pcard-top'}, portrait(p, {size: 96, video: offersVideo(p)}),
      h('div', {}, link(href, {class: 'pcard-name'}, p.display_name), h('p', {class: 'pcard-spec'}, p.primary_specialty.label),
        h('div', {class: 'pcard-rating'}, starsOf(p)))),
    place ? h('p', {class: 'pcard-place'}, icon('pin', 'icon-sm'), place) : null,
    factItems(factLine(p, {accepting: r.accepting_new, status: r.patient_status}), 'pcard-tags'),
    h('p', {class: 'pcard-next'}, r.next_open ? nextText(r.next_open.start, today) : 'No openings in the next two weeks'),
    link(href, {class: 'btn btn-primary btn-block'}, 'See open times'));
}

function cardRow({key, title, sub, result, today, allHref, extra}) {
  const track = h('div', {class: 'pcards'}, (result.results || []).slice(0, CARDS).map(r => card(r, today, extra)));
  const step = dir => () => { track.scrollBy({left: dir * Math.max(track.clientWidth - 24, 200), behavior: 'smooth'}); };
  const prev = h('button', {type: 'button', class: 'icon-btn carousel-btn', 'aria-label': 'Earlier cards', onclick: step(-1)}, icon('chevron-left'));
  const next = h('button', {type: 'button', class: 'icon-btn carousel-btn', 'aria-label': 'More cards', onclick: step(1)}, icon('chevron-right'));
  const sync = () => { prev.disabled = track.scrollLeft <= 2; next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2; };
  track.addEventListener('scroll', sync, {passive: true});
  requestAnimationFrame(sync);
  return h('section', {class: 'home-' + key + ' section'},
    h('div', {class: 'section-head'},
      h('div', {}, h('h2', {class: 'section-title'}, title), h('p', {class: 'section-sub'}, sub)),
      h('div', {class: 'section-tools'}, link(allHref, {class: 'ulink'}, 'See all ' + count(result.total || 0, 'clinician')), prev, next)),
    (result.results || []).length ? track : h('p', {class: 'empty'}, 'No clinicians match yet.'));
}

export async function homePage(ctx) {
  const household = await ctx.household();
  const cat = await catalog();
  setSpecialties(cat.specialties);
  const today = await ctx.today();
  const type = ctx.query.get('type') === 'video' ? 'video' : '';
  const zip = household.home_zip || '';
  const specs = cat.specialties.slice().sort((a, b) => (a.order || 99) - (b.order || 99) || String(a.label).localeCompare(b.label));
  // The two carousels: family doctors and pediatricians (v1 and v2 ids), else the specialties with the most clinicians.
  const byCount = specs.filter(s => s.provider_count !== 0).sort((a, b) => (b.provider_count || 0) - (a.provider_count || 0));
  const pick = (ids, not) => (ids.find(id => specs.some(s => s.id === id)) || (byCount.find(s => s.id !== not) || {}).id || '');
  const firstSpec = pick(['family-medicine', 'family-physicians']);
  const secondSpec = pick(['pediatrics', 'pediatricians'], firstSpec);
  const spec = id => specs.find(s => s.id === id) || {label: '', plural: ''};
  const [rated, soonest, upcoming] = await Promise.all([
    firstSpec ? read('search', {specialty_id: firstSpec, sort: 'rating', ...(zip ? {zip} : {}), ...(type ? {visit_type: type} : {})}) : null,
    secondSpec ? read('search', {specialty_id: secondSpec, sort: 'soonest', ...(zip ? {zip} : {}), ...(type ? {visit_type: type} : {})}) : null,
    read('appointments.list', {when: 'upcoming'})
  ]);
  const place = (rated && rated.filters_applied && rated.filters_applied.labels && rated.filters_applied.labels.place) || zip;

  // Hero.
  const toggle = h('div', {class: 'visit-toggle', role: 'group', 'aria-label': 'Visit type'},
    [['', 'In-person visit'], ['video', 'Video visit']].map(([v, label]) => h('button', {type: 'button', class: type === v ? 'is-on' : '',
      'aria-pressed': String(type === v), onclick: () => { ctx.replace(v ? '/?type=video' : '/'); ctx.refresh(); }}, label)));
  const bar = searchBar({variant: 'hero', values: {zip, type}, catalog: cat, household});
  const hero = h('section', {class: 'home-hero'},
    h('h1', {class: 'home-title'}, 'Find a clinician nearby, ', h('br'), 'see their open times and book'),
    h('p', {class: 'home-sub'}, 'Search by specialty, visit reason or name, with your plan.'),
    toggle, bar);

  // Plans.
  const carriers = cat.carriers || [];
  const choose = async current => {
    const got = await pickPlan({plans: cat.plans, carriers, household, current: current || {}});
    if (got) navigate(searchHref({specialty: firstSpec, zip, plan: got.plan, patient: got.patient, type}));
  };
  const tiles = h('div', {class: 'carrier-tiles'},
    carriers.slice(0, 5).map(c => h('button', {type: 'button', class: 'carrier-tile', 'aria-label': 'Plans from ' + c.name,
      onclick: () => choose({plan: (cat.plans.find(p => p.carrier_id === c.id) || {}).id})}, carrierLogo(c, {width: 124}))),
    h('button', {type: 'button', class: 'carrier-tile carrier-tile-more', onclick: () => choose()}, 'All ' + count(carriers.length, 'carrier')));
  const plans = h('section', {class: 'home-plans section section-band'},
    h('div', {class: 'section-head'}, h('div', {},
      h('h2', {class: 'section-title'}, 'Search with your plan: ' + count(cat.plans.length, 'plan') + ' from ' + count(carriers.length, 'carrier')),
      h('p', {class: 'section-sub'}, 'Pick your carrier to see which ' + (spec(firstSpec).plural || 'clinicians').toLowerCase() + ' are in its network.'))),
    tiles,
    h('div', {class: 'carrier-actions'}, h('button', {type: 'button', class: 'btn btn-outline', onclick: () => choose()}, 'Choose your plan')));

  // Clinician rows.
  const rows = [];
  if (rated) rows.push(cardRow({key: 'rated', title: 'Top-reviewed ' + (spec(firstSpec).plural || spec(firstSpec).label).toLowerCase() + ' near ' + place,
    sub: 'Ranked by the overall rating patients gave after their visits', result: rated, today,
    allHref: searchHref({specialty: firstSpec, zip, sort: 'rating', type})}));
  if (soonest) rows.push(cardRow({key: 'soonest', title: (spec(secondSpec).plural || spec(secondSpec).label) + ' with openings soonest',
    sub: 'The earliest open times near ' + place + ', first', result: soonest, today,
    allHref: searchHref({specialty: secondSpec, zip, type})}));

  // Popular specialties.
  const popular = specs.slice().sort((a, b) => (b.provider_count || 0) - (a.provider_count || 0) || (a.order || 99) - (b.order || 99)).slice(0, 6);
  const tilesSpec = h('section', {class: 'home-specs section section-band'},
    h('div', {class: 'section-head'}, h('div', {}, h('h2', {class: 'section-title'}, 'Popular specialties')),
      h('div', {class: 'section-tools'}, link('/specialties', {class: 'ulink'}, 'All specialties, A to Z'))),
    h('div', {class: 'spec-tiles'}, popular.map(s => link('/specialties/' + encodeURIComponent(s.id), {class: 'spec-tile'},
      h('span', {class: 'spec-tile-icon'}, icon(specialtyIcon(s.icon || s.id), 'icon')), h('span', {}, s.plural || s.label)))));

  // This household: the next visits and saved clinicians.
  const next = (upcoming.appointments || []).filter(a => a.status === 'booked').slice(0, 3);
  const visits = h('section', {class: 'home-visits-sec section'},
    h('div', {class: 'section-head'}, h('div', {}, h('h2', {class: 'section-title'}, 'Your next visits')),
      h('div', {class: 'section-tools'}, link('/appointments', {class: 'ulink'}, 'All appointments'))),
    next.length ? h('div', {class: 'home-visits'}, next.map(a => link('/appointments/' + encodeURIComponent(a.id), {class: 'visit-line'},
      portrait(a.provider, {size: 48}),
      h('span', {class: 'visit-when'}, instantDay(a.start) + ' at ' + time(a.start)),
      h('span', {class: 'visit-who'}, a.provider.display_name + ' · ' + a.visit_reason.label),
      h('span', {class: 'visit-for'}, 'For ' + a.patient.first_name),
      h('span', {class: 'status-chip status-' + statusLabel(a.status)[1]}, statusLabel(a.status)[0]))))
      : h('p', {class: 'empty'}, 'No upcoming visits. Search above to book one.'));
  const saved = household.saved_providers || [];
  const savedSec = saved.length ? h('section', {class: 'home-saved section'},
    h('div', {class: 'section-head'}, h('div', {}, h('h2', {class: 'section-title'}, 'Saved clinicians')),
      h('div', {class: 'section-tools'}, link('/appointments?tab=saved', {class: 'ulink'}, 'Manage saved'))),
    h('div', {class: 'saved-strip'}, saved.slice(0, 6).map(p => link(providerHref(p.id), {class: 'saved-chip'},
      portrait(p, {size: 40}), h('span', {}, h('span', {class: 'saved-name'}, p.display_name), h('span', {class: 'saved-spec'}, p.primary_specialty.label)))))) : null;

  // How booking works: three steps, each with a link that does it.
  const steps = [
    ['search', 'Start with what you need', 'Search by specialty, visit reason or a clinician’s name, near home or any ZIP code in the county.', 'Browse specialties', '/specialties'],
    ['calendar', 'Compare open times', 'Every listing shows its open times for the next two weeks, the plans it takes and how patients rated it.', 'See clinicians near you', searchHref({zip})],
    ['check', 'Hold a time, then book', 'A time is held for you for ten minutes while you answer the practice’s questions and confirm.', 'See today’s open times', searchHref({zip, from: today, to: today})]];
  const how = h('section', {class: 'home-how section', id: 'how-it-works', 'aria-labelledby': 'how-title'},
    h('div', {class: 'section-head'}, h('div', {}, h('h2', {class: 'section-title', id: 'how-title'}, 'How booking on Visitwise works'),
      h('p', {class: 'section-sub'}, 'From a search to a booked visit in three steps.'))),
    h('div', {class: 'how-cards'}, steps.map(([ic, title, text, label, href], i) => h('article', {class: 'how-card'},
      h('span', {class: 'how-icon'}, icon(ic, 'icon')), h('p', {class: 'how-step'}, 'Step ' + (i + 1)),
      h('h3', {class: 'how-title'}, title), h('p', {class: 'how-text'}, text), link(href, {class: 'btn btn-outline'}, label)))));

  // For practices: this version has no practice accounts, so the band's action is disabled with the reason.
  const practices = h('section', {class: 'home-practices section section-band', 'aria-labelledby': 'prac-title'},
    h('div', {class: 'practices-band'},
      h('div', {}, h('h2', {class: 'section-title', id: 'prac-title'}, 'Run a practice?'),
        h('p', {class: 'section-sub'}, 'Practices publish their open times on Visitwise and patients book them directly.'),
        h('ul', {class: 'practice-points'}, ['Patients see your open times next to your plans and ratings', 'Bookings arrive with the intake answers you ask for', 'Your cancellation policy is shown before every booking']
          .map(x => h('li', {}, icon('check', 'icon-sm'), h('span', {}, x)))),
        later('button', {class: 'btn btn-primary'}, 'Add your practice')),
      h('img', {class: 'practices-art', src: '/icons/hero-art.svg', alt: '', width: 420, height: 225})));

  // Clinicians by city: the App's city list for this region when household.get has one (metro.cities), else the
  // cities of the offices the searches above found. Each city opens a search near one of its ZIP codes.
  const cityList = (() => {
    const fromApp = household.metro && Array.isArray(household.metro.cities) ? household.metro.cities : null;
    if (fromApp && fromApp.length && typeof fromApp[0] === 'object') return fromApp.filter(c => c && (c.zip || c.home_zip)).map(c => ({name: c.name || c.city, zip: c.zip || c.home_zip, n: c.provider_count}));
    const seen = new Map();
    for (const r of [...((rated && rated.results) || []), ...((soonest && soonest.results) || [])]) {
      const l = r.location;
      if (!l || !l.city || !/^\d{5}$/.test(l.zip || '')) continue;
      if (!seen.has(l.city)) seen.set(l.city, new Map());
      const z = seen.get(l.city);
      z.set(l.zip, (z.get(l.zip) || 0) + 1);
    }
    return [...seen].map(([name, zips]) => ({name, zip: [...zips].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]}));
  })().sort((a, b) => a.name.localeCompare(b.name));
  const cities = cityList.length ? h('section', {class: 'home-cities section', id: 'by-city', 'aria-labelledby': 'city-title'},
    h('div', {class: 'section-head'}, h('div', {}, h('h2', {class: 'section-title', id: 'city-title'}, 'Find clinicians by city'),
      h('p', {class: 'section-sub'}, 'Every clinician with open times near a city in ' + ((household.metro && household.metro.name) || 'this area') + '.'))),
    h('ul', {class: 'city-grid'}, cityList.map(c => h('li', {}, link(searchHref({zip: c.zip}), {class: 'ulink'}, c.name),
      c.n ? h('span', {class: 'az-count'}, String(c.n)) : null)))) : null;

  // Common visit reasons, by the four specialties with the most clinicians.
  const groups = popular.slice(0, 4).map(s => ({s, reasons: reasonsFor(cat, s.id).slice(0, 8)})).filter(g => g.reasons.length);
  const reasons = groups.length ? h('section', {class: 'home-reasons section', id: 'visit-reasons', 'aria-labelledby': 'reasons-title'},
    h('div', {class: 'section-head'}, h('div', {}, h('h2', {class: 'section-title', id: 'reasons-title'}, 'Common visit reasons'),
      h('p', {class: 'section-sub'}, 'Search for the reason you need a visit; the list shows who sees patients for it.'))),
    h('div', {class: 'reason-cols'}, groups.map(({s, reasons: rs}) => h('div', {class: 'reason-col'},
      h('h3', {class: 'reason-col-title'}, link('/specialties/' + encodeURIComponent(s.id), {}, s.plural || s.label)),
      h('ul', {}, rs.map(r => h('li', {}, link(searchHref({specialty: s.id, reason: r.id, zip}), {class: 'ulink'}, r.label))),
        h('li', {class: 'reason-more'}, link('/specialties/' + encodeURIComponent(s.id), {class: 'reason-more-link'}, 'More about ' + (s.plural || s.label).toLowerCase()))))))) : null;

  return {title: 'Find and book care', frame: 'site', route: 'home', nav: 'home', cls: 'page-home',
    node: h('div', {class: 'home'}, hero, plans, ...rows, tilesSpec, how, visits, savedSec, practices, cities, reasons)};
}
