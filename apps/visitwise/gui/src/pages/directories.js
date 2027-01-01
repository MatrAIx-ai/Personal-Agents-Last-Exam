// The directories behind Browse and the site map: doctors, practices, hospitals, insurance carriers, locations, and
// conditions, procedures and treatments. Each shows one of the ten cities at a time (?metro=…, the account's home
// without it), read from the App's *.list and *.get tools, and leads to a profile, a practice or a search.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {portrait} from '../avatar.js';
import {practiceMark, carrierLogo} from '../marks.js';
import {createMap} from '../map.js';
import {searchBar, searchHref} from '../searchbar.js';
import {placeGroups} from '../places.js';
import {catalog, starsOf, providerHref, addressText, pager, crumbs, metroName, metroOf, reasonHref, specialtyHref} from '../parts.js';
import {count, plural, money, inWords, listText} from '../format.js';
import {sliceFor, planType, BRAND, TERMS_NOTE} from '../meta.js';
import {heroArt} from './specialties.js';

const query = o => { const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString(); return s ? '?' + s : ''; };
const num = n => Number(n || 0).toLocaleString('en-US');

// The blue band every directory opens with: a title, a line and the search bar.
function hero(cat, household, title, line, values) {
  return h('section', {class: 'spec-hero'}, h('div', {class: 'spec-hero-inner'}, heroArt(), h('h1', {class: 'spec-title'}, title), h('p', {class: 'spec-sub'}, line),
    searchBar({variant: 'wide', values: values || {}, catalog: cat, household})));
}
// The city a directory shows, with a chooser of the ten; `keep` holds the page's other choices.
function cityPicker(cat, metroId, onPick) {
  const el = h('select', {class: 'select', 'aria-label': 'City'}, cat.metros.map(m => h('option', {value: m.id}, metroName(m))));
  el.value = metroId;
  el.addEventListener('change', () => onPick(el.value));
  return el;
}
// A box that filters by name when Enter is pressed or the field is left.
function nameBox(value, label, onPick) {
  const el = h('input', {class: 'input', type: 'search', placeholder: label, 'aria-label': label, value});
  const go = () => { if (el.value.trim() !== value) onPick(el.value.trim()); };
  el.addEventListener('change', go);
  return el;
}
function lettersNav(letters, current, hrefOf) {
  const have = new Map((letters || []).map(l => [l.letter, l.count]));
  return h('nav', {class: 'letters', 'aria-label': 'First letter'}, link(hrefOf(''), {class: 'letter' + (current ? '' : ' is-on'), 'aria-current': current ? null : 'page'}, 'All'),
    [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...(have.has('#') ? ['#'] : [])].map(l => have.get(l) ? link(hrefOf(l), {class: 'letter' + (l === current ? ' is-on' : ''), 'aria-current': l === current ? 'page' : null, title: count(have.get(l), 'name')}, l)
      : h('span', {class: 'letter is-empty', 'aria-hidden': 'true'}, l)));
}
async function base(ctx) {
  const household = await ctx.household(), metroId = ctx.query.get('metro') || '';
  const cat = await catalog(metroId ? {metro: metroId} : {});
  const shown = metroId || cat.homeMetro || (household.metro && household.metro.id);
  return {household, cat, metroId, shown, metro: metroOf(cat, shown) || household.metro};
}
const whereOf = metro => (metro && metro.id ? {metro: metro.id} : {});
const page = (title, node, extra = {}) => ({title, frame: 'site', hero: 'sky', route: 'directory', cls: 'page-directory', node: h('div', {}, node), ...extra});

export function doctorCard(p, extra) {
  return h('article', {class: 'dir-card'}, portrait(p, {size: 72}), h('div', {}, link(providerHref(p.id, extra), {class: 'dir-name'}, p.display_name), h('p', {class: 'dir-sub'}, p.specialty_label || (p.primary_specialty && p.primary_specialty.label)),
    h('p', {class: 'dir-sub'}, starsOf(p)), p.practice_name && !p.display_name.endsWith(p.practice_name) ? h('p', {class: 'dir-sub muted'}, p.practice_name) : null, p.city ? h('p', {class: 'dir-sub muted'}, p.city + ', ' + p.state) : null));
}

// vw-doctors /doctors?metro=&letter=&q=&specialty=&page=
export async function doctorsPage(ctx) {
  const b = await base(ctx), q = ctx.query, st = {metro: b.metroId, letter: q.get('letter') || '', q: q.get('q') || '', specialty: q.get('specialty') || '', page: Number(q.get('page')) || 1};
  const href = patch => '/doctors' + query({...st, page: '', ...patch});
  const r = await read('providers.list', {...(b.metroId ? {metro: b.metroId} : {}), ...(st.letter ? {letter: st.letter} : {}), ...(st.q ? {query: st.q} : {}), ...(st.specialty ? {specialty_id: st.specialty} : {}), ...(st.page > 1 ? {page: st.page} : {})});
  const spec = h('select', {class: 'select', 'aria-label': 'Specialty'}, h('option', {value: ''}, 'Any specialty'), b.cat.specialties.filter(s => s.provider_count).map(s => h('option', {value: s.id}, s.label + (st.q ? '' : ' (' + s.provider_count + ')'))));       // the counts are of all names
  spec.value = st.specialty;
  spec.addEventListener('change', () => ctx.navigate(href({specialty: spec.value, letter: ''})));
  return page('Doctors in ' + metroName(b.metro), [hero(b.cat, b.household, 'Browse doctors', 'Every doctor, clinician and clinic listed in ' + metroName(b.metro) + ', by last name', whereOf(b.metro)),
    h('section', {class: 'dir'}, h('div', {class: 'dir-head'}, h('h2', {class: 'az-title'}, count(r.total, 'listing') + (st.letter ? ' under ' + st.letter : '')),
      h('div', {class: 'dir-tools'}, nameBox(st.q, 'Search by name', v => ctx.navigate(href({q: v, letter: ''}))), spec, cityPicker(b.cat, b.shown, m => ctx.navigate(href({metro: m, letter: ''}))))),
    lettersNav(r.letters, st.letter, l => href({letter: l})),
    r.providers.length ? h('div', {class: 'dir-grid'}, r.providers.map(p => doctorCard(p))) : h('p', {class: 'empty'}, 'Nobody here matches. ', link('/doctors' + query({metro: b.metroId}), {class: 'ulink'}, 'See everyone')),
    pager(r.page, r.page_count, {hrefOf: n => href({page: n > 1 ? n : ''})})), crumbs([['Doctors', null]])]);
}

// vw-practices /practices?metro=&letter=&q=&page=
export async function practicesPage(ctx) {
  const b = await base(ctx), q = ctx.query, st = {metro: b.metroId, letter: q.get('letter') || '', q: q.get('q') || '', page: Number(q.get('page')) || 1};
  const href = patch => '/practices' + query({...st, page: '', ...patch});
  const r = await read('practices.list', {...(b.metroId ? {metro: b.metroId} : {}), ...(st.letter ? {letter: st.letter} : {}), ...(st.q ? {query: st.q} : {}), ...(st.page > 1 ? {page: st.page} : {})});
  return page('Practices in ' + metroName(b.metro), [hero(b.cat, b.household, 'Browse practices', 'Doctors’ offices, groups and clinics in ' + metroName(b.metro), whereOf(b.metro)),
    h('section', {class: 'dir'}, h('div', {class: 'dir-head'}, h('h2', {class: 'az-title'}, count(r.total, 'practice') + (st.letter ? ' under ' + st.letter : '')),
      h('div', {class: 'dir-tools'}, nameBox(st.q, 'Search by name', v => ctx.navigate(href({q: v, letter: ''}))), cityPicker(b.cat, b.shown, m => ctx.navigate(href({metro: m, letter: ''}))))),
    lettersNav(r.letters, st.letter, l => href({letter: l})),
    r.practices.length ? h('div', {class: 'dir-grid'}, r.practices.map(p => h('article', {class: 'dir-card'}, practiceMark(p.mark, {size: 48}), h('div', {}, link('/practices/' + encodeURIComponent(p.id), {class: 'dir-name'}, p.name),
      h('p', {class: 'dir-sub'}, p.specialties.map(s => s.label).join(', ')), h('p', {class: 'dir-sub muted'}, count(p.provider_count, 'clinician') + (p.cities.length ? ' · ' + p.cities.slice(0, 2).join(', ') : '')), h('p', {class: 'dir-sub muted'}, p.phone || 'Phone not listed')))))
      : h('p', {class: 'empty'}, 'No practice here matches. ', link('/practices' + query({metro: b.metroId}), {class: 'ulink'}, 'See all practices')),
    pager(r.page, r.page_count, {hrefOf: n => href({page: n > 1 ? n : ''})})), crumbs([['Practices', null]])]);
}

// vw-practice /practices/<id>
export async function practicePage(ctx) {
  const household = await ctx.household(), cat = await catalog();
  const r = await read('practices.get', {practice_id: ctx.params.id}), pr = r.practice, metro = r.metro || household.metro, policy = r.policy || {};
  // The first 30 clinicians come with the practice; the rest page by page.
  const n = Math.max(1, Number(ctx.query.get('page')) || 1), total = r.provider_count || (r.providers || []).length, pages = Math.ceil(total / 30);
  const offices = r.locations || [], people = n > 1 && n <= pages ? (await read('providers.list', {practice_id: pr.id, page: n})).providers : r.providers || [];
  const map = offices.length ? createMap({slice: sliceFor(metro), cls: 'dir-map city-map-small', label: 'Map of the offices of ' + pr.name, span: 0.03, pins: offices.map((l, i) => ({id: l.id, lat: l.lat, lng: l.lng, index: offices.length > 1 ? i + 1 : 0, label: addressText(l)}))}) : null;
  const specs = [...new Map(people.map(p => [p.primary_specialty.id, p.primary_specialty])).values()];
  const asked = r.intake_questions || [];
  return page(pr.name, [h('section', {class: 'info-hero is-sky'}, h('div', {class: 'dir-id'}, practiceMark(pr.mark, {size: 72}), h('div', {}, h('h1', {class: 'spec-title'}, pr.name), h('p', {}, specs.slice(0, 4).map(s => s.label).join(', ') + (offices[0] ? ' in ' + offices[0].city + ', ' + offices[0].state : '')),
    h('div', {class: 'btn-row'}, link(searchHref({practice: pr.id, ...whereOf(metro)}), {class: 'btn btn-primary'}, 'See open times'))))),
  h('section', {class: 'dir'}, h('div', {class: 'dir-two'}, h('div', {},
    h('div', {class: 'dir-block'}, h('h2', {}, count(total, 'clinician') + ' on ' + BRAND), h('div', {class: 'dir-grid dir-grid-2'}, people.map(p => doctorCard({...p, practice_name: null, city: offices.length > 1 ? p.city : null}))),
      pager(n, pages, {label: 'Clinicians here', hrefOf: k => '/practices/' + encodeURIComponent(pr.id) + (k > 1 ? '?page=' + k : '')})),
    h('div', {class: 'dir-block'}, h('h2', {}, 'Before and after a visit'), h('dl', {class: 'review-list'}, h('dt', {}, 'Canceling'), h('dd', {}, 'Free until ' + policy.cancel_window_hours + ' ' + plural(policy.cancel_window_hours, 'hour') + ' before the visit; ' + money(policy.late_cancel_fee_cents) + ' after that'),
      h('dt', {}, 'Missed visits'), h('dd', {}, money(policy.no_show_fee_cents)), h('dt', {}, 'Questions'), h('dd', {}, asked.length ? (asked.length > 3 ? 'Up to ' : '') + count(asked.length, 'question') + ' when you book, such as “' + asked[0].label + '”' : 'None when you book'), h('dt', {}, 'Terms'), h('dd', {class: 'muted'}, TERMS_NOTE + ' The questions are ours too.')))),
  h('aside', {}, map ? map.el : null, h('div', {class: 'dir-block'}, h('h2', {}, count(offices.length, 'office')), h('div', {class: 'loc-more'}, offices.map((l, i) => h('div', {class: 'loc-alt'}, offices.length > 1 ? h('span', {class: 'prow-index'}, String(i + 1)) : icon('pin'), h('div', {}, h('p', {}, addressText(l)), h('p', {class: 'muted'}, l.phone || pr.phone || 'Phone not listed'))))))))),
  crumbs([['Practices', '/practices' + query({metro: metro && metro.id})], [pr.name, null]])]);
}

// vw-hospitals /hospitals?metro=&q=
export async function hospitalsPage(ctx) {
  const b = await base(ctx), q = ctx.query.get('q') || '', href = patch => '/hospitals' + query({metro: b.metroId, q, ...patch});
  const r = await read('hospitals.list', {...(b.metroId ? {metro: b.metroId} : {}), ...(q ? {query: q} : {})});
  return page('Hospitals in ' + metroName(b.metro), [hero(b.cat, b.household, 'Browse hospitals', 'Hospitals where doctors in ' + metroName(b.metro) + ' see patients', whereOf(b.metro)),
    h('section', {class: 'dir'}, h('div', {class: 'dir-head'}, h('h2', {class: 'az-title'}, count(r.hospitals.length, 'hospital')),
      h('div', {class: 'dir-tools'}, nameBox(q, 'Search by name', v => ctx.navigate(href({q: v}))), cityPicker(b.cat, b.shown, m => ctx.navigate(href({metro: m}))))),
    r.hospitals.length ? h('div', {class: 'dir-grid'}, r.hospitals.map(x => h('article', {class: 'dir-card'}, icon('hospital', 'icon-lg'), h('div', {}, link('/hospitals/' + encodeURIComponent(x.id), {class: 'dir-name'}, x.name),
      h('p', {class: 'dir-sub'}, count(x.provider_count, 'doctor')), h('p', {class: 'dir-sub muted'}, x.specialties.map(s => s.label).join(', '))))))
      : h('p', {class: 'empty'}, 'No hospital here matches. ', link('/hospitals' + query({metro: b.metroId}), {class: 'ulink'}, 'See all hospitals'))), crumbs([['Hospitals', null]])]);
}
// vw-hospital /hospitals/<id>
export async function hospitalPage(ctx) {
  const household = await ctx.household(), cat = await catalog();
  const r = await read('hospitals.get', {hospital_id: ctx.params.id}), m = r.metro;
  return page(r.hospital.name, [hero(cat, household, r.hospital.name, count(r.provider_count, 'doctor') + ' in ' + metroName(m) + (r.provider_count === 1 ? ' lists' : ' list') + ' this hospital', whereOf(m)),
    h('section', {class: 'dir'}, h('div', {class: 'dir-block'}, h('h2', {}, 'Doctors by specialty'), h('div', {class: 'chip-list'}, r.specialties.map(s => link(searchHref({hospital: r.hospital.id, metro: m.id, specialty: s.id}), {class: 'chip'}, s.label + ' (' + s.count + ')')))),
      h('div', {class: 'dir-block'}, h('h2', {}, 'Some of its doctors'), h('div', {class: 'dir-grid'}, r.providers.map(p => doctorCard(p)))),
      h('div', {class: 'btn-row dir-block'}, link(searchHref({hospital: r.hospital.id, metro: m.id}), {class: 'btn btn-primary'}, 'See open times'))), crumbs([['Hospitals', '/hospitals' + query({metro: m.id})], [r.hospital.name, null]])]);
}

// vw-insurers /insurance?metro=
export async function insurersPage(ctx) {
  const b = await base(ctx), r = await read('insurers.list', b.metroId ? {metro: b.metroId} : {});
  return page('Insurance carriers', [hero(b.cat, b.household, 'Browse insurance carriers', 'See which doctors in ' + metroName(b.metro) + ' are in your network', whereOf(b.metro)),
    h('section', {class: 'dir'}, h('div', {class: 'dir-head'}, h('h2', {class: 'az-title'}, count(r.carriers.length, 'carrier')), h('div', {class: 'dir-tools'}, cityPicker(b.cat, b.shown, m => ctx.navigate('/insurance' + query({metro: m}))))),
      h('div', {class: 'dir-grid dir-grid-4'}, r.carriers.map(c => h('article', {class: 'dir-card'}, h('div', {}, link('/insurance/' + encodeURIComponent(c.id) + query({metro: b.metroId}), {class: 'dir-name', 'aria-label': c.name}, carrierLogo(c, {width: 150, decorative: true}), h('span', {class: 'sr-only'}, c.name)),
        h('p', {class: 'dir-sub'}, (c.plan_count ? count(c.plan_count, 'plan') + ' · ' : '') + count(c.provider_count, 'clinician'))))))), crumbs([['Insurance carriers', null]])]);
}
// vw-insurer /insurance/<id>?metro=
export async function insurerPage(ctx) {
  const b = await base(ctx), r = await read('insurers.get', {carrier_id: ctx.params.id, ...(b.metroId ? {metro: b.metroId} : {})}), c = r.carrier, m = r.metro;
  const kinds = [['medical', 'Medical plans'], ['dental', 'Dental plans'], ['vision', 'Vision plans']].map(([k, label]) => [label, r.plans.filter(p => (p.kind || 'medical') === k)]).filter(([, xs]) => xs.length);
  return page(c.name, [hero(b.cat, b.household, 'Doctors in network for ' + c.name, count(r.provider_count, 'clinician') + ' in ' + metroName(m), {...whereOf(m), carrier: c.id}),
    h('section', {class: 'dir'}, h('div', {class: 'dir-head'}, carrierLogo(c, {width: 180}), h('div', {class: 'dir-tools'}, cityPicker(b.cat, m.id, x => ctx.navigate('/insurance/' + encodeURIComponent(c.id) + query({metro: x}))))),
      r.specialties.length ? h('div', {class: 'dir-block'}, h('h2', {}, 'By specialty'), h('ul', {class: 'dir-links'}, r.specialties.map(s => h('li', {}, link(specialtyHref(s.id, {metro: b.metroId, carrier: c.id}), {}, s.label), h('span', {class: 'az-count'}, num(s.count)))))) : h('p', {class: 'empty'}, 'Nobody in ' + metroName(m) + ' is listed with ' + c.name + '. Try another city.'),
      kinds.map(([label, xs]) => h('div', {class: 'dir-block'}, h('h2', {}, label), h('ul', {class: 'dir-links'}, xs.map(p => h('li', {}, p.provider_count ? link(searchHref({plan: p.id, metro: m.id}), {}, p.name) : p.name, h('span', {class: 'az-count'}, [p.type && planType(p.type) !== p.name ? planType(p.type) : null, num(p.provider_count)].filter(Boolean).join(' · '))))))),
      h('p', {class: 'review-note muted dir-block'}, 'Networks change, and not every insurer confirms them to us. Each doctor’s page says which ones are confirmed.')), crumbs([['Insurance carriers', '/insurance' + query({metro: b.metroId})], [c.name, null]])]);
}

// vw-locations /locations
export async function locationsPage(ctx) {
  const household = await ctx.household(), cat = await catalog();
  return page('Locations', [hero(cat, household, 'Browse locations', BRAND + ' covers ten city areas across the country', {}),
    h('section', {class: 'dir'}, h('h2', {class: 'az-title'}, 'Cities'), h('div', {class: 'dir-grid dir-grid-2'}, cat.metros.map(m => h('article', {class: 'dir-card'}, icon('pin', 'icon-lg'), h('div', {}, link('/locations/' + encodeURIComponent(m.id), {class: 'dir-name'}, metroName(m)),
      h('p', {class: 'dir-sub'}, count(m.provider_count, 'clinician') + ' · ' + count(m.practice_count, 'practice')), (m.cities || []).length > 1 ? h('p', {class: 'dir-sub muted'}, 'Also ' + m.cities.filter(c => c.name !== m.name).sort((x, y) => (y.provider_count || 0) - (x.provider_count || 0)).slice(0, 5).map(c => c.name).join(', ')) : null))))),
    crumbs([['Locations', null]])]);
}
// vw-location /locations/<metro>
export async function locationPage(ctx) {
  const household = await ctx.household(), cat = await catalog();
  const r = await read('locations.get', {metro: ctx.params.id}), m = r.metro;
  return page('Doctors in ' + metroName(m), [hero(cat, household, 'Doctors in ' + metroName(m), count(r.provider_count, 'clinician') + ' you can look up and book', {metro: m.id}),
    h('section', {class: 'dir'}, h('div', {class: 'dir-block'}, h('h2', {}, 'By specialty'), h('ul', {class: 'dir-links'}, r.specialties.slice().sort((a, b) => a.plural.localeCompare(b.plural)).map(s => h('li', {}, link(specialtyHref(s.id, {metro: m.id}), {}, s.plural), h('span', {class: 'az-count'}, num(s.count)))))),
      h('div', {class: 'dir-block'}, h('h2', {}, m.id === 'nyc' ? 'By borough and neighborhood' : 'By city and neighborhood'), h('div', {class: m.id === 'nyc' ? 'dir-boroughs' : 'dir-grid dir-grid-4'}, placeGroups(r.cities, m.id, r.neighborhoods).map(g => h('div', {},
        h('p', {class: 'place-head'}, g.linked ? link(searchHref({city: g.name, metro: m.id, radius: 'in'}), {class: 'ulink'}, g.name) : g.name, g.n === null ? null : h('span', {class: 'az-count'}, num(g.n))),
        g.places.length ? h('ul', {class: m.id === 'nyc' ? 'dir-links' : 'dir-sub'}, g.places.map(x => h('li', {}, link(searchHref({city: x.city || x.name, metro: m.id, radius: 'in'}), {}, x.name), h('span', {class: 'az-count'}, num(x.n))))) : null)))),
      r.hospitals.length ? h('div', {class: 'dir-block'}, h('h2', {}, 'Hospitals'), h('ul', {class: 'dir-links'}, r.hospitals.map(x => h('li', {}, link('/hospitals/' + encodeURIComponent(x.id), {}, x.name), h('span', {class: 'az-count'}, num(x.provider_count)))))) : null,
      h('div', {class: 'btn-row dir-block'}, link('/doctors?metro=' + m.id, {class: 'btn btn-outline'}, 'All doctors A–Z'), link('/practices?metro=' + m.id, {class: 'btn btn-outline'}, 'All practices A–Z'))),
    crumbs([['Locations', '/locations'], [metroName(m), null]])]);
}

// vw-conditions, vw-procedures, vw-treatments
const KINDS = {condition: ['Conditions', 'Browse conditions', 'What is bothering you? Find who treats it'], procedure: ['Procedures', 'Browse procedures', 'Checkups, tests and procedures you can book'], treatment: ['Treatments', 'Browse treatments', 'Therapies and ongoing care you can book']};
export async function reasonListPage(ctx, kind) {
  const b = await base(ctx), [name, title, line] = KINDS[kind], path = '/' + name.toLowerCase(), q = ctx.query.get('q') || '';
  const r = await read('visit_reasons.list', {kind, ...(b.metroId ? {metro: b.metroId} : {}), ...(q ? {query: q} : {})});
  const xs = r.visit_reasons.filter(x => x.provider_count);
  const groups = new Map();
  for (const x of xs) { const c = x.label.charAt(0).toUpperCase(), l = c >= 'A' && c <= 'Z' ? c : '0–9'; if (!groups.has(l)) groups.set(l, []); groups.get(l).push(x); }
  return page(name, [hero(b.cat, b.household, title, line + ' in ' + metroName(b.metro), whereOf(b.metro)),
    h('section', {class: 'dir'}, h('div', {class: 'dir-head'}, h('h2', {class: 'az-title'}, count(xs.length, name.toLowerCase().slice(0, -1))), h('div', {class: 'dir-tools'}, nameBox(q, 'Search ' + name.toLowerCase(), v => ctx.navigate(path + query({metro: b.metroId, q: v}))), cityPicker(b.cat, b.shown, m => ctx.navigate(path + query({metro: m, q}))))),
      xs.length ? [...groups].map(([l, list]) => h('div', {class: 'dir-block'}, h('h2', {}, l), h('ul', {class: 'dir-links'}, list.map(x => h('li', {}, link(reasonHref(x, b.metroId), {}, x.label), h('span', {class: 'az-count'}, num(x.provider_count)))))))
        : h('p', {class: 'empty'}, 'Nothing here matches. ', link(path + query({metro: b.metroId}), {class: 'ulink'}, 'See all ' + name.toLowerCase())),
      xs.length ? h('p', {class: 'review-note muted dir-block'}, 'The number is how many clinicians of the kinds that usually see people for it are listed here.') : null), crumbs([[name, null]])]);
}
// vw-reason /conditions/<id>, /procedures/<id>, /treatments/<id>
export async function reasonPage(ctx) {
  const b = await base(ctx), r = await read('visit_reasons.get', {visit_reason_id: ctx.params.id, ...(b.metroId ? {metro: b.metroId} : {})}), x = r.visit_reason, m = r.metro;
  const [name] = KINDS[x.kind] || KINDS.condition, top = r.specialties.filter(s => s.count);
  const found = r.provider_count ? await read('search', {visit_reason_id: x.id, ...whereOf(m)}).catch(() => null) : null;
  // A statement about the kinds of doctor, not about any one of them: who sees people for what is not in the records.
  const kinds = top.map(s => inWords((b.cat.specialties.find(y => y.id === s.id) || {}).plural || s.label)), usual = kinds.length ? 'Usually seen by ' + listText(kinds, 3) : 'Nobody in ' + metroName(m) + ' usually sees people for this';
  const facts = [['Who it is for', x.ages && x.ages.label ? x.ages.label.charAt(0).toUpperCase() + x.ages.label.slice(1) : 'Patients of any age'], ['How', x.video_ok ? 'In person, or by video with a doctor who offers it' : 'In person'], ['New patients', x.new_patient_ok ? 'Can book' : 'Only after an earlier visit at the practice']];
  return page(x.label, [hero(b.cat, b.household, x.label, usual + (r.provider_count ? ': ' + num(r.provider_count) + ' of them in ' + metroName(m) : ''), {reason: x.id, ...whereOf(m)}),
    h('section', {class: 'dir'}, h('div', {class: 'dir-head'}, h('div', {class: 'btn-row'}, r.provider_count ? link(searchHref({reason: x.id, ...whereOf(m)}), {class: 'btn btn-primary'}, 'See open times') : null), h('div', {class: 'dir-tools'}, cityPicker(b.cat, m.id, c => ctx.navigate(reasonHref(x, c))))),
      h('div', {class: 'dir-block'}, h('h2', {}, 'About booking this visit'), h('dl', {class: 'review-list'}, facts.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))),
      h('div', {class: 'dir-block'}, h('h2', {}, 'Who to see'), top.length ? h('div', {class: 'chip-list'}, top.map(s => link(searchHref({specialty: s.id, reason: x.id, ...whereOf(m)}), {class: 'chip'}, s.label + ' (' + s.count + ')'))) : h('p', {class: 'empty'}, 'Nobody in ' + metroName(m) + ' is of a kind that usually sees people for this. Try another city.')),
      found && found.results.length ? h('div', {class: 'dir-block'}, h('h2', {}, 'Soonest open times'), h('div', {class: 'dir-grid'}, found.results.slice(0, 6).map(y => doctorCard({...y.provider, practice_name: y.provider.practice && y.provider.practice.name, city: y.location.city, state: y.location.state}, {reason: x.id, loc: y.location.id})))) : null),
    crumbs([[name, '/' + name.toLowerCase() + query({metro: b.metroId})], [x.label, null]])]);
}
