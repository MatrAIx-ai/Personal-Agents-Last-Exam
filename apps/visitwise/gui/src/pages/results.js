// vw-results /search?…: the filter row, "N providers" with the date range, visit-reason chips, provider rows with
// a two-week grid of day cells, and the sticky map whose numbered pins are the same result page's providers
// (one visitwise.search call feeds both). Every filter, sort, page and date change rewrites the URL and re-reads.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {avatar} from '../avatar.js';
import {createMap} from '../map.js';
import {searchBar, searchHref, pickPlan} from '../searchbar.js';
import {menu} from '../shell.js';
import {catalog, starsLine, networkLine, factLine, dayGrid, providerHref, addressText, reasonsFor, specialtyById, factItems} from '../parts.js';
import {addDays, rangeText, rangeWords, miles, count, localDate, dateShort, nextText} from '../format.js';
import {SORTS, RADII, languageName, SLICE_FOR_METRO, errorText, planText} from '../meta.js';

export const GRID_DAYS = 13;   // two rows of day cells: 7, then 6 and "More"
const LANGS = ['Spanish', 'Mandarin', 'Cantonese', 'Korean', 'Tagalog', 'Vietnamese', 'Persian', 'Armenian', 'Russian', 'Japanese', 'Hebrew', 'Arabic', 'Hindi', 'French'];

// The search state of a query string, and the visitwise.search arguments for it.
export function stateOf(q) {
  const g = k => q.get(k) || '';
  return {specialty: g('specialty'), reason: g('reason'), q: g('q'), zip: g('zip'), radius: g('radius'), plan: g('plan'),
    patient: g('patient'), type: g('type'), lang: g('lang'), gender: g('gender'), new: g('new') === '1', sort: g('sort') || 'soonest',
    from: g('from'), to: g('to'), page: Math.max(1, Number(g('page')) || 1)};
}
export function searchArgs(st, today) {
  const a = {};
  if (st.specialty) a.specialty_id = st.specialty;
  if (st.reason) a.visit_reason_id = st.reason;
  if (st.q) a.query = st.q;
  if (/^\d{5}$/.test(st.zip)) a.zip = st.zip;
  if (st.radius) a.radius_miles = Number(st.radius);
  if (st.plan) a.plan_id = st.plan;
  if (st.patient) a.patient_id = st.patient;
  if (st.type === 'in_person' || st.type === 'video') a.visit_type = st.type;
  if (st.lang) a.language = st.lang;
  if (st.gender === 'female' || st.gender === 'male') a.gender = st.gender;
  if (st.new) a.new_patients = true;
  if (st.sort && st.sort !== 'soonest') a.sort = st.sort;
  const from = st.from || today;
  if (from) { a.date_from = from; a.date_to = st.to || addDays(from, GRID_DAYS - 1); }
  if (st.page > 1) a.page = st.page;
  return a;
}
export const todayOf = household => household && household.virtual_now ? localDate(household.virtual_now) : '';

// Read the search and everything its page shows.
export async function loadResults(ctx, st) {
  const household = await ctx.household();
  const cat = await catalog();
  const today = await ctx.today();
  const result = await read('search', searchArgs(st, today));
  return {household, cat, result, today};
}

function chipMenu(label, on, build) {
  const m = menu(label, [], {cls: 'chip' + (on ? ' is-on' : '')});
  const list = m.root.querySelector('.menu-list');
  list.classList.add('filter-menu');
  list.replaceChildren(build(() => m.close()));
  list.addEventListener('click', ev => ev.stopPropagation());
  return m.root;
}
function radioList(name, options, value, onPick) {
  return h('div', {class: 'filter-pop', role: 'radiogroup'}, options.map(([v, label]) => h('label', {class: 'filter-check'},
    h('input', {type: 'radio', name, value: v, checked: String(value) === String(v), onchange: () => onPick(v)}), h('span', {}, label))));
}

// The row of filter chips under the header.
export function filterRow(st, cat, {go, today = ''}) {
  const set = patch => go({...st, page: 1, ...patch});
  const spec = specialtyById(cat, st.specialty);
  const reasons = reasonsFor(cat, st.specialty).slice(0, 30);
  const reason = cat.visit_reasons.find(r => r.id === st.reason);
  // Two weeks from a day, or that one day only (to = from).
  const oneDay = !!st.from && st.to === st.from;
  const dates = chipMenu(st.from ? (oneDay ? 'Only ' : 'From ') + dateShort(st.from) : 'Dates', !!st.from, close => {
    const input = h('input', {type: 'date', class: 'input', value: st.from || '', min: today || null, 'aria-label': 'First day'});
    const only = h('input', {type: 'checkbox', checked: oneDay});
    const hint = h('span', {class: 'field-hint', role: 'alert', hidden: true}, 'Choose a day first.');
    return h('div', {class: 'filter-pop'}, h('span', {class: 'field-label'}, 'Show two weeks starting'), input,
      h('label', {class: 'filter-check'}, only, h('span', {}, 'Only this day')), hint,
      h('div', {class: 'btn-row'}, h('button', {type: 'button', class: 'btn btn-small btn-ghost', onclick: () => { close(); set({from: '', to: ''}); }}, 'From today'),
        h('button', {type: 'button', class: 'btn btn-small btn-primary', onclick: () => {
          if (!input.value) { hint.hidden = false; input.focus(); return; }
          close(); set({from: input.value, to: only.checked ? input.value : ''});
        }}, 'Apply')));
  });
  const reasonChip = chipMenu(reason ? reason.label : 'Visit reason', !!reason, close => radioList('f-reason',
    [['', 'Any reason'], ...reasons.map(r => [r.id, r.label])], st.reason, v => { close(); set({reason: v}); }));
  const specChip = chipMenu(spec ? spec.label : 'Specialty', !!spec, close => radioList('f-spec',
    [['', 'Any specialty'], ...cat.specialties.slice().sort((a, b) => a.label.localeCompare(b.label)).map(s => [s.id, s.label])], st.specialty,
    v => { close(); set({specialty: v, reason: ''}); }));
  const radius = chipMenu(st.radius ? 'Within ' + st.radius + ' mi' : 'Distance', !!st.radius, close => radioList('f-radius',
    [['', 'Within 10 miles (usual)'], ...RADII.filter(([v]) => v !== '10')], st.radius, v => { close(); set({radius: v}); }));
  const type = chipMenu(st.type === 'video' ? 'Video visit' : st.type === 'in_person' ? 'In person' : 'In person or video', !!st.type, close => radioList('f-type',
    [['', 'Either'], ['in_person', 'In person'], ['video', 'Video visit']], st.type, v => { close(); set({type: v}); }));
  const moreOn = !!(st.lang || st.gender || st.new);
  const more = chipMenu('More filters' + (moreOn ? ' (' + [st.lang, st.gender, st.new].filter(Boolean).length + ')' : ''), moreOn, close => {
    const lang = h('select', {class: 'select', 'aria-label': 'Language'}, h('option', {value: ''}, 'Any language'), LANGS.map(c => h('option', {value: c}, languageName(c))));
    lang.value = st.lang;
    const gender = h('select', {class: 'select', 'aria-label': 'Clinician gender'}, [['', 'Any gender'], ['female', 'Female'], ['male', 'Male']].map(([v, l]) => h('option', {value: v}, l)));
    gender.value = st.gender;
    const np = h('input', {type: 'checkbox', checked: st.new});
    return h('div', {class: 'filter-pop'}, h('span', {class: 'field-label'}, 'Languages spoken'), lang,
      h('span', {class: 'field-label'}, 'Clinician gender'), gender,
      h('label', {class: 'filter-check'}, np, h('span', {}, 'Only clinicians taking new patients')),
      h('div', {class: 'btn-row'}, h('button', {type: 'button', class: 'btn btn-small btn-ghost', onclick: () => { close(); set({lang: '', gender: '', new: false}); }}, 'Clear'),
        h('button', {type: 'button', class: 'btn btn-small btn-primary', onclick: () => { close(); set({lang: lang.value, gender: gender.value, new: np.checked}); }}, 'Show results')));
  });
  const sort = chipMenu('Sort: ' + (SORTS.find(([v]) => v === st.sort) || SORTS[0])[1], false, close => radioList('f-sort', SORTS, st.sort, v => { close(); set({sort: v}); }));
  const row = h('div', {class: 'filter-row', role: 'toolbar', 'aria-label': 'Filters'}, dates, reasonChip, specChip, radius, type, more, h('span', {class: 'filter-spacer'}), sort);
  return row;
}

function planLabelOf(result, cat, st) {
  const p = st.plan && (cat.plans || []).find(x => x.id === st.plan);
  if (p) return planText(p.carrier_name, p.name);
  const l = result.filters_applied && result.filters_applied.labels;
  return l && l.plan ? l.plan : '';
}

// One provider row of the list.
function providerRow(r, {st, today, backQuery, map, planLabel}) {
  const p = r.provider;
  const href = providerHref(p.id, backQuery ? {back: backQuery} : null);
  const dayHref = date => providerHref(p.id, {...(backQuery ? {back: backQuery} : {}), day: date, from: (r.days[0] || {}).date || date,
    ...(st.reason ? {reason: st.reason} : {}), ...(st.plan ? {plan: st.plan} : {}), ...(st.patient ? {patient: st.patient} : {}), loc: r.location.id});
  const facts = factLine(p, {accepting: r.accepting_new, status: r.patient_status});
  const grid = r.days && r.days.length
    ? dayGrid(r.days, {hrefFor: dayHref, more: {href, label: 'More', aria: 'More times for ' + p.display_name}, limit: GRID_DAYS})
    : h('div', {class: 'day-grid'}, link(href, {class: 'day-cell day-cell-next'}, nextText(r.next_open && r.next_open.start, today)));
  const row = h('article', {class: 'prow', dataset: {provider: p.id}},
    h('div', {class: 'prow-info'},
      h('div', {class: 'prow-head'}, avatar(p.avatar_seed || p.id, p.gender, {size: 96}),
        h('div', {}, h('span', {class: 'prow-index', 'aria-hidden': 'true'}, String(r.pin && r.pin.index || '')),
          link(href, {class: 'prow-name'}, p.display_name), h('div', {class: 'prow-spec'}, p.primary_specialty.label))),
      h('div', {class: 'prow-meta'},
        h('div', {class: 'meta-line'}, starsLine(p.rating, p.review_count)),
        h('div', {class: 'meta-line'}, icon('pin', 'icon-sm'), h('span', {}, miles(r.distance_miles), h('span', {class: 'dot-sep'}), addressText(r.location))),
        r.next_open && r.next_open.visit_type === 'video' ? h('div', {class: 'meta-line'}, icon('video', 'icon-sm'), h('span', {}, 'Video visits')) : null,
        networkLine(r.in_network, planLabel)),
      factItems(facts)),
    grid);
  row.addEventListener('mouseenter', () => map && map.highlight(p.id, true));
  row.addEventListener('mouseleave', () => map && map.highlight(p.id, false));
  return row;
}

// The results composition (filter row, list, map).
export function resultsView(data, st, {go, backQuery}) {
  const {cat, result, household} = data;
  const today = data.today || (result.filters_applied && result.filters_applied.date_from) || todayOf(household);
  const from = (result.filters_applied && result.filters_applied.date_from) || today;
  const to = (result.filters_applied && result.filters_applied.date_to) || from;
  const planLabel = planLabelOf(result, cat, st);
  const labels = (result.filters_applied && result.filters_applied.labels) || {};
  const total = result.total || 0;
  const slice = SLICE_FOR_METRO[household && household.metro && household.metro.id] || SLICE_FOR_METRO.default;
  const rowsById = new Map();
  const map = createMap({slice, label: 'Map of the ' + (result.results || []).length + ' providers on this page',
    pins: (result.results || []).map(r => ({id: r.provider.id, lat: r.pin.lat, lng: r.pin.lng, index: r.pin.index, label: r.provider.display_name})),
    onPinEnter: id => { const el = rowsById.get(id); if (el) el.classList.add('is-hot'); },
    onPinLeave: id => { const el = rowsById.get(id); if (el) el.classList.remove('is-hot'); },
    onPinClick: id => { const el = rowsById.get(id); if (el) { el.scrollIntoView({behavior: 'smooth', block: 'center'}); el.classList.add('is-hot'); setTimeout(() => el.classList.remove('is-hot'), 1600); } }});
  const head = h('div', {class: 'results-head'},
    h('h1', {class: 'results-count'}, count(total, planLabel ? 'in-network provider' : 'provider')),
    h('span', {class: 'results-range'}, rangeText(from, to, today)),
    h('span', {class: 'range-nav'},
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Earlier dates', disabled: !st.from || st.from <= today,
        onclick: () => { const f = addDays(from, -7); go({...st, from: f <= today ? '' : f, to: '', page: 1}); }}, icon('chevron-left')),
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Later dates', onclick: () => go({...st, from: addDays(from, 7), to: '', page: 1})}, icon('chevron-right'))));
  const reasons = reasonsFor(cat, st.specialty || (result.results && result.results[0] && result.results[0].provider.primary_specialty.id)).slice(0, 10);
  const band = reasons.length ? h('div', {class: 'reason-band'}, h('p', {class: 'reason-band-title'}, 'Pick a reason for the visit'),
    h('div', {class: 'reason-chips'}, reasons.map(r => h('button', {type: 'button', class: 'reason-chip' + (st.reason === r.id ? ' is-on' : ''), 'aria-pressed': String(st.reason === r.id),
      onclick: () => go({...st, reason: st.reason === r.id ? '' : r.id, page: 1})}, r.label)))) : null;
  let list;
  if (!(result.results || []).length) {
    const applied = [];
    if (labels.specialty) applied.push(['specialty', labels.specialty]);
    if (labels.visit_reason) applied.push(['reason', labels.visit_reason]);
    if (st.q) applied.push(['q', '“' + st.q + '”']);
    if (planLabel) applied.push(['plan', planLabel]);
    if (st.type) applied.push(['type', st.type === 'video' ? 'Video visit' : 'In person']);
    if (st.lang) applied.push(['lang', languageName(st.lang)]);
    if (st.gender) applied.push(['gender', st.gender === 'female' ? 'Female clinicians' : 'Male clinicians']);
    if (st.new) applied.push(['new', 'Taking new patients']);
    if (st.radius) applied.push(['radius', 'Within ' + st.radius + ' mi']);
    list = h('div', {class: 'results-empty', dataset: {empty: '1'}},
      h('h2', {}, 'No clinician has an opening that fits every filter'),
      h('p', {class: 'muted'}, 'Nothing open ' + rangeWords(from, to, today, {between: true}) + (labels.place ? ' near ' + labels.place : '') + '. Remove a filter or try later dates.'),
      h('div', {class: 'applied'}, applied.map(([k, label]) => h('button', {type: 'button', class: 'chip is-on', 'aria-label': 'Remove ' + label,
        onclick: () => go({...st, [k]: k === 'new' ? false : '', ...(k === 'specialty' ? {reason: ''} : {}), page: 1})}, label, icon('close', 'icon-sm')))),
      h('button', {type: 'button', class: 'btn btn-outline', onclick: () => go({...st, from: addDays(from, 7), to: '', page: 1})}, 'Try the next two weeks'));
  } else {
    list = h('div', {class: 'prows'}, result.results.map(r => {
      const el = providerRow(r, {st, today, backQuery, map, planLabel});
      rowsById.set(r.provider.id, el);
      return el;
    }));
  }
  const pages = result.page_count || 1;
  const pager = pages > 1 ? h('nav', {class: 'pager', 'aria-label': 'Result pages'},
    h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Previous page', disabled: st.page <= 1, onclick: () => go({...st, page: st.page - 1})}, icon('chevron-left')),
    Array.from({length: pages}, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - st.page) <= 2).map(n =>
      h('button', {type: 'button', class: 'pager-num' + (n === st.page ? ' is-on' : ''), 'aria-current': n === st.page ? 'page' : null, onclick: () => go({...st, page: n})}, String(n))),
    h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Next page', disabled: st.page >= pages, onclick: () => go({...st, page: st.page + 1})}, icon('chevron-right'))) : null;
  const node = h('div', {class: 'results-page'}, filterRow(st, cat, {go, today}),
    h('div', {class: 'results'}, h('section', {class: 'results-list', 'aria-label': 'Providers'}, head, band, list, pager),
      h('aside', {class: 'map-col', 'aria-label': 'Map'}, map.el)));
  return {node, map, today, labels};
}

export function compactSearch(st, data) {
  return searchBar({variant: 'compact', values: {specialty: st.specialty, reason: st.reason, q: st.q, zip: st.zip || (data.household && data.household.home_zip), plan: st.plan, patient: st.patient, type: st.type},
    catalog: data.cat, household: data.household});
}

export async function resultsPage(ctx) {
  const st = stateOf(ctx.query);
  const data = await loadResults(ctx, st);
  const go = next => ctx.navigate(searchHref(next));
  const backQuery = ctx.query.toString();
  const view = resultsView(data, st, {go, backQuery});
  const spec = data.result.filters_applied && data.result.filters_applied.labels && data.result.filters_applied.labels.specialty;
  return {title: (spec || 'Clinicians') + ' near ' + ((view.labels && view.labels.place) || data.result.filters_applied.zip),
    frame: 'app', route: 'results', cls: 'page-results', search: compactSearch(st, data), node: view.node};
}
export {errorText, pickPlan};
