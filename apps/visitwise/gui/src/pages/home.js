// vw-home /: the hero search, the plans section (carrier tiles and the plan picker), two rows of clinician cards
// from visitwise.search (best rated, soonest open), the popular specialties and, for this household, the next
// visits and saved clinicians.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {avatar} from '../avatar.js';
import {carrierLogo} from '../marks.js';
import {searchBar, searchHref, pickPlan} from '../searchbar.js';
import {catalog, starsLine, providerHref, factLine, factItems} from '../parts.js';
import {nextText, count, instantDay, time} from '../format.js';
import {specialtyIcon, statusLabel} from '../meta.js';
import {setSpecialties} from '../shell.js';
import {navigate} from '../router.js';

const CARDS = 10;

function card(r, today, extra) {
  const p = r.provider;
  const href = providerHref(p.id, extra);
  const place = r.location ? (r.location.neighborhood ? r.location.neighborhood + ', ' : '') + r.location.city : '';
  return h('article', {class: 'pcard'},
    h('div', {class: 'pcard-top'}, avatar(p.avatar_seed || p.id, p.gender, {size: 96}),
      h('div', {}, link(href, {class: 'pcard-name'}, p.display_name), h('p', {class: 'pcard-spec'}, p.primary_specialty.label),
        h('div', {class: 'pcard-rating'}, starsLine(p.rating, p.review_count)))),
    place ? h('p', {class: 'pcard-place'}, icon('pin', 'icon-sm'), place) : null,
    factItems(factLine(p, {accepting: r.accepting_new, status: r.patient_status}), 'pcard-tags'),
    h('p', {class: 'pcard-next'}, r.next_open ? nextText(r.next_open.start, today) : 'No openings in the next two weeks'),
    link(href, {class: 'btn btn-primary btn-block'}, 'See open times'));
}

function cardRow({key, title, sub, result, today, allHref, extra}) {
  const track = h('div', {class: 'pcards'}, (result.results || []).slice(0, CARDS).map(r => card(r, today, extra)));
  const step = dir => () => { track.scrollBy({left: dir * 422 * 2, behavior: 'smooth'}); };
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
  const has = id => specs.some(s => s.id === id);
  const firstSpec = has('family-medicine') ? 'family-medicine' : specs[0] && specs[0].id;
  const secondSpec = has('pediatrics') ? 'pediatrics' : specs[1] && specs[1].id;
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
    h('h1', {class: 'home-title'}, 'Find a clinician nearby,', h('br'), 'see their open times and book'),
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
      avatar(a.provider.avatar_seed || a.provider.id, a.provider.gender, {size: 48}),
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
      avatar(p.avatar_seed || p.id, p.gender, {size: 40}), h('span', {}, h('span', {class: 'saved-name'}, p.display_name), h('span', {class: 'saved-spec'}, p.primary_specialty.label)))))) : null;

  return {title: 'Find and book care', frame: 'site', route: 'home', nav: 'home', cls: 'page-home',
    node: h('div', {class: 'home'}, hero, plans, ...rows, tilesSpec, visits, savedSec)};
}
