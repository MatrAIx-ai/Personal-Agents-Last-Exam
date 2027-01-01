// vw-results /search?…: the filter row, "N in-network providers" with the date range, the visit-reason strip, clinician
// rows with a two-week grid of day cells, and the sticky map whose numbered pins are the same page's clinicians (one
// visitwise.search call feeds both). Every filter, sort, page and date change rewrites the URL and re-reads. The filters
// offer the values the App counted for this search (filter_options, language_options), so none leads to an empty list.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {portrait, offersVideo} from '../avatar.js';
import {createMap} from '../map.js';
import {searchBar, searchHref, pickPlan} from '../searchbar.js';
import {answerPlace} from '../places.js';
import {remark} from '../dialog.js';
import {menu} from '../shell.js';
import {catalog, starsOf, networkLine, factLine, dayGrid, providerHref, addressText, reasonsFor, specialtyById, factItems, refusalPage, pager, sideScroll, byReasonRank, metroName} from '../parts.js';
import {addDays, rangeText, rangeWords, miles, count, localDate, dateShort, dateMedium, nextText, isDate, inWords} from '../format.js';
import {SORTS, RADII, WEEKDAYS, languageName, sliceFor, errorText, planText} from '../meta.js';

export const GRID_DAYS = 13;   // two rows of day cells: 7, then 6 and "More"

// The search state of a query string, and the visitwise.search arguments for it.
export function stateOf(q) {
  const g = k => q.get(k) || '', on = k => q.get(k) === '1';
  return {specialty: g('specialty'), reason: g('reason'), q: g('q'), zip: g('zip'), city: g('city'), metro: g('metro'), radius: g('radius'), plan: g('plan'), carrier: g('carrier'),
    patient: g('patient'), type: g('type'), lang: g('lang'), gender: g('gender'), new: on('new'), early: on('early'), late: on('late'), days: g('days'), children: on('children'),
    hospital: g('hospital'), practice: g('practice'), sort: g('sort') || 'soonest', from: g('from'), to: g('to'), page: Math.max(1, Number(g('page')) || 1), view: g('view') === 'map' ? 'map' : ''};
}
export function searchArgs(st, today) {
  const a = {};
  if (st.specialty) a.specialty_id = st.specialty;
  if (st.reason) a.visit_reason_id = st.reason;
  if (st.q) a.query = st.q;
  if (/^\d{5}$/.test(st.zip)) a.zip = st.zip;
  else { if (st.city) a.city = st.city; if (st.metro) a.metro = st.metro; }
  if (st.radius === 'in' && a.city) a.city_only = true;
  else if (st.radius && Number.isFinite(Number(st.radius))) a.radius_miles = Number(st.radius);
  if (st.plan) a.plan_id = st.plan;
  if (st.carrier) a.carrier_id = st.carrier;
  if (st.patient) a.patient_id = st.patient;
  if (st.type === 'in_person' || st.type === 'video') a.visit_type = st.type;
  if (st.lang) a.language = st.lang;
  if (st.gender === 'female' || st.gender === 'male') a.gender = st.gender;
  if (st.new) a.new_patients = true;
  if (st.early) a.before_10am = true;
  if (st.late) a.after_5pm = true;
  if (st.children) a.sees_children = true;
  if (st.hospital) a.hospital_id = st.hospital;
  if (st.practice) a.practice_id = st.practice;
  const days = st.days ? [...new Set(st.days.split(',').map(Number).filter(n => n >= 1 && n <= 7))] : [];
  if (days.length) a.weekdays = days;
  if (st.sort && st.sort !== 'soonest') a.sort = st.sort;
  const from = st.from || today;
  if (from) { a.date_from = from; a.date_to = st.to || addDays(from, GRID_DAYS - 1); }
  if (st.page > 1) a.page = st.page;
  return a;
}
export const todayOf = household => household && household.virtual_now ? localDate(household.virtual_now) : '';

// A search the App refuses because of what its link asks for, as a page that says which part and links to a search
// that can run: an unknown plan, specialty, visit reason or patient (not_found), a place outside the ten cities
// (not_found), or dates the App does not search (invalid_date_range, or a date that is not a calendar date). `hrefOf`
// turns a search state into its link; `fixed` names the keys the page itself sets (a specialty page's specialty),
// which are not offered for removal. Null for any other error.
export function searchRefusal(e, st, {household, cat, navigate, hrefOf = searchHref, fixed = []}) {
  const msg = String((e && e.message) || '');
  const quoted = x => '“' + x + '”';
  const again = patch => hrefOf({...st, ...patch, page: 1});
  const choosePlan = async () => {
    const got = await pickPlan({plans: cat.plans || [], carriers: cat.carriers || [], household, current: {}});
    if (got) navigate(again({plan: got.plan || '', patient: got.patient || ''}));
  };
  let m;
  const badDates = e && (e.code === 'invalid_date_range' || (e.code === 'invalid_arguments' && ((st.from && !isDate(st.from)) || (st.to && !isDate(st.to)))));
  if (badDates) {
    return refusalPage({code: e.code, title: 'These dates can’t be searched',
      line: 'A search covers at most 14 days, from today up to a year ahead. This link asks for ' + (isDate(st.from) && isDate(st.to) ? dateMedium(st.from) + ' to ' + dateMedium(st.to) : isDate(st.from) ? 'days from ' + dateMedium(st.from) + ' on' : 'dates that are not on the calendar') + '.',
      actions: [['Search the two weeks from today', again({from: '', to: ''})]]});
  }
  if (!e || e.code !== 'not_found') return null;
  if ((m = /^No plan has the id (.+)\.$/.exec(msg)) && st.plan === m[1]) {
    return refusalPage({code: 'not_found', title: 'We couldn’t find that plan',
      line: 'This link asks for the plan ' + quoted(m[1]) + ', which is not one of the plans on Visitwise, so the search was not run.',
      actions: [['Choose your insurance', choosePlan], ['Search without a plan', again({plan: '', patient: ''})]]});
  }
  if ((m = /^No specialty has the id (.+)\.$/.exec(msg)) && st.specialty === m[1] && !fixed.includes('specialty')) {
    return refusalPage({code: 'not_found', title: 'We couldn’t find that specialty',
      line: 'This link asks for the specialty ' + quoted(m[1]) + ', which is not one of the specialties on Visitwise, so the search was not run.',
      actions: [['Specialties', '/specialties'], ['Search without a specialty', again({specialty: '', reason: ''})]]});
  }
  if ((m = /^No visit reason has the id (.+)\.$/.exec(msg)) && st.reason === m[1]) {
    return refusalPage({code: 'not_found', title: 'We couldn’t find that visit reason',
      line: 'This link asks for the visit reason ' + quoted(m[1]) + ', which is not one of the reasons on Visitwise, so the search was not run.',
      actions: [['Search without a visit reason', again({reason: ''})]]});
  }
  if ((m = /^No patient(?: in this household)? has the id (.+)\.$/.exec(msg)) && st.patient === m[1]) {
    return refusalPage({code: 'not_found', title: 'We couldn’t find that patient',
      line: 'This link asks for the patient ' + quoted(m[1]) + ', who is not in your household, so the search was not run.',
      actions: [['Search without a patient', again({patient: ''})]]});
  }
  if (/\b(ZIP|city|metro|place)\b/i.test(msg) && (st.zip || st.city || st.metro)) {
    const home = (household && household.home_zip) || '', asked = st.zip ? 'the ZIP code ' + st.zip : quoted(st.city || st.metro);
    return refusalPage({code: 'not_found', title: 'We don’t cover that place yet',
      line: 'Visitwise lists clinicians in ten city areas, and ' + asked + ' is not in one of them.',
      actions: [[home ? 'Search near your home, ' + home : 'Search near home', again({zip: home, city: '', metro: '', radius: ''})], ['See the cities we cover', '/locations']]});
  }
  return null;
}

// Read the search and everything its page shows.
export async function loadResults(ctx, st) {
  const household = await ctx.household();
  const today = await ctx.today();
  const result = await read('search', searchArgs(st, today));
  // The specialties and plans the filters offer are those of the city searched, however it was named.
  const at = result.place.metro.id, cat = await catalog(household.metro && at === household.metro.id ? {} : {metro: at});
  return {household, cat, result, today};
}

function chipMenu(label, on, build) {
  const m = menu(label, [], {cls: 'chip' + (on ? ' is-on' : '')});
  m.list.classList.add('filter-menu');
  m.list.removeAttribute('role');
  m.list.replaceChildren(build(() => m.close()));
  m.list.addEventListener('click', ev => ev.stopPropagation());
  return m.root;
}
const counted = (label, n) => [h('span', {}, label), n === null || n === undefined ? null : h('span', {class: 'count'}, Number(n).toLocaleString('en-US'))];
function radioList(name, options, value, onPick) {
  return h('div', {class: 'filter-pop' + (options.length > 9 ? ' is-long' : ''), role: 'radiogroup'}, options.map(([v, label, n]) => h('label', {class: 'filter-check'},
    h('input', {type: 'radio', name, value: v, checked: String(value) === String(v), onchange: () => onPick(v)}), counted(label, n))));
}
const applyRow = (onClear, onApply) => h('div', {class: 'btn-row'}, h('button', {type: 'button', class: 'btn btn-small btn-ghost', onclick: onClear}, 'Clear'), h('button', {type: 'button', class: 'btn btn-small btn-primary', onclick: onApply}, 'Show results'));

// The row of filter chips under the header, in the reference's order: date and time, reason, specialty, distance, in
// person or video, more filters, and the sort. `result` is the search's answer with its filter_options.
export function filterRow(st, cat, {go, today = '', result = {}}) {
  const set = patch => go({...st, page: 1, ...patch});
  const fo = result.filter_options || {}, languages = result.language_options || fo.languages || [];
  const spec = specialtyById(cat, st.specialty);
  const reasons = reasonsFor(cat, st.specialty);
  const lastDay = today ? addDays(today, 365) : null;
  const reason = cat.visit_reasons.find(r => r.id === st.reason);
  const box = (checked, label, n) => { const i = h('input', {type: 'checkbox', checked}); return [i, h('label', {class: 'filter-check'}, i, counted(label, n))]; };
  const countOf = (list, v) => (list ? (list.find(x => String(x.value) === String(v)) || {count: 0}).count : undefined);
  const some = (n, on) => n === undefined || n > 0 || on;                  // offer a value only when it finds someone (or is on)

  // Two weeks from a day, or that one day only (to = from); times of day and days of the week.
  const oneDay = !!st.from && st.to === st.from, picked = st.days ? st.days.split(',') : [];
  const dateOn = !!(st.from || st.early || st.late || picked.length);
  const dates = chipMenu(st.from ? (oneDay ? 'Only ' : 'From ') + dateShort(st.from) : 'Date & time', dateOn, close => {
    const input = h('input', {type: 'date', class: 'input', value: st.from || '', min: today || null, max: lastDay, 'aria-label': 'First day'});
    const [only, onlyRow] = box(oneDay, 'Only this day');
    const nEarly = countOf(fo.times, 'before_10am'), nLate = countOf(fo.times, 'after_5pm');
    const [early, earlyRow] = box(st.early, 'Before 10 AM', nEarly), [late, lateRow] = box(st.late, 'After 5 PM', nLate);
    const days = WEEKDAYS.map(([v, label]) => ({v, n: countOf(fo.weekdays, v), row: box(picked.includes(v), label, countOf(fo.weekdays, v))})).filter(d => some(d.n, picked.includes(d.v)));
    const hint = h('span', {class: 'field-hint', role: 'alert', hidden: true});
    const wrong = text => remark(hint, text);
    return h('div', {class: 'filter-pop'}, h('div', {class: 'filter-scroll'}, h('span', {class: 'field-label'}, 'Starting on'), input, onlyRow, hint,
      some(nEarly, st.early) || some(nLate, st.late) ? h('span', {class: 'field-label'}, 'Time of day') : null, some(nEarly, st.early) ? earlyRow : null, some(nLate, st.late) ? lateRow : null,
      days.length ? h('span', {class: 'field-label'}, 'Day of the week') : null, days.length ? h('div', {class: 'filter-days'}, days.map(d => d.row[1])) : null),
      applyRow(() => { close(); set({from: '', to: '', early: false, late: false, days: ''}); }, () => {
        if (only.checked && !input.value) return wrong('Choose a day first.');
        if (input.value && today && input.value < today) return wrong('This day has passed. Choose today or a later one.');
        if (input.value && lastDay && input.value > lastDay) return wrong('Visits can be booked up to a year ahead, until ' + dateMedium(lastDay) + '.');
        close(); set({from: input.value, to: only.checked ? input.value : '', early: early.checked, late: late.checked, days: days.filter(d => d.row[0].checked).map(d => d.v).join(',')});
      }));
  });
  const reasonChip = chipMenu(reason ? reason.label : 'Visit reason', !!reason, close => radioList('f-reason',
    [['', 'Any reason'], ...reasons.map(r => [r.id, r.label])], st.reason, v => { close(); set({reason: v}); }));
  const specChip = chipMenu(spec ? spec.label : 'Specialty', !!spec, close => radioList('f-spec',
    // No count: the catalog's is the whole city's, not what this search would find.
    [['', 'Any specialty'], ...cat.specialties.filter(s => s.provider_count || s.id === st.specialty).sort((a, b) => a.label.localeCompare(b.label)).map(s => [s.id, s.label])], st.specialty,
    v => { close(); set({specialty: v, reason: ''}); }));
  // Without a distance: the whole city area, a borough or the main city as it is, and ten miles around any other place.
  const place = result.place || {}, whole = !!(st.metro && !st.city && !st.zip), only = place.city_only && st.radius !== 'in', town = place.city && st.city && !only ? place.city : '';
  const radius = chipMenu(st.radius === 'in' ? 'Only in ' + (place.city || st.city) : st.radius ? 'Within ' + st.radius + ' mi' : 'Distance', !!st.radius, close => radioList('f-radius',
    [['', whole ? 'The whole city area' : only ? 'Anywhere in ' + place.city : 'Within 10 miles (usual)'], ...(town ? [['in', 'Only in ' + town]] : []), ...RADII.filter(([v]) => whole || only || v !== '10')], st.radius, v => { close(); set({radius: v}); }));
  const type = chipMenu(st.type === 'video' ? 'Video visit' : st.type === 'in_person' ? 'In person' : 'In-person/video', !!st.type, close => radioList('f-type',
    [['', 'Either'], ['in_person', 'In person', countOf(fo.visit_types, 'in_person')], ['video', 'Video visit', countOf(fo.visit_types, 'video')]].map(([v, l, n]) => (v && n === 0 ? [v, l + ' (none on these dates)'] : [v, l, n])), st.type, v => { close(); set({type: v}); }));
  const moreN = [st.lang, st.gender, st.new, st.children, st.hospital, st.practice].filter(Boolean).length;
  const more = chipMenu('More filters' + (moreN ? ' • ' + moreN : ''), moreN > 0, close => {
    const langs = languages.map(o => ({value: o.value || o.language, n: o.count === undefined ? o.provider_count : o.count})).filter(o => o.value);
    const choice = (label, first, opts, value) => {
      const el = h('select', {class: 'select', 'aria-label': label}, h('option', {value: ''}, first), opts.map(([v, l, n]) => h('option', {value: v}, l + (n === undefined ? '' : ' (' + n + ')'))),
        value && !opts.some(([v]) => v === value) ? h('option', {value}, languageName(value) + ' (none in this search)') : null);
      el.value = value || '';
      return el;
    };
    const lang = !langs.length && !st.lang ? null : choice('Languages spoken', 'Any language', langs.map(o => [o.value, languageName(o.value), o.n]), (langs.find(o => o.value.toLowerCase() === st.lang.toLowerCase()) || {value: st.lang}).value);
    const genders = [['female', 'Female'], ['male', 'Male']].map(([v, l]) => [v, l, countOf(fo.genders, v)]).filter(([v, , n]) => some(n, st.gender === v));
    const gender = choice('Doctor’s gender', 'Any gender', genders, st.gender);
    const hospital = (fo.hospitals || []).length || st.hospital ? choice('Hospital', 'Any hospital', (fo.hospitals || []).map(x => [x.id, x.name, x.count]), st.hospital) : null;
    const [np, npRow] = box(st.new, 'Takes new patients', fo.new_patients), [kids, kidsRow] = box(st.children, 'Sees children', fo.sees_children);
    return h('div', {class: 'filter-pop'}, h('div', {class: 'filter-scroll'}, some(fo.new_patients, st.new) ? npRow : null, some(fo.sees_children, st.children) ? kidsRow : null,
      h('span', {class: 'field-label'}, 'Doctor’s gender'), gender, h('span', {class: 'field-label'}, 'Languages spoken'), lang || h('p', {class: 'muted small filter-none'}, 'No language is listed for any of these doctors.'),
      hospital ? [h('span', {class: 'field-label'}, 'Hospital'), hospital] : null),
      applyRow(() => { close(); set({lang: '', gender: '', new: false, children: false, hospital: '', practice: ''}); },
        () => { close(); set({lang: lang ? lang.value : '', gender: gender.value, new: np.checked, children: kids.checked, hospital: hospital ? hospital.value : ''}); }));
  });
  const sort = chipMenu('Sort: ' + (SORTS.find(([v]) => v === st.sort) || SORTS[0])[1], false, close => radioList('f-sort', SORTS, st.sort, v => { close(); set({sort: v}); }));
  // A narrow window has room for the list or the map, so it has a button between the two; a wide one shows both.
  const onMap = st.view === 'map', swap = h('button', {type: 'button', class: 'chip view-swap', onclick: () => go({...st, view: onMap ? '' : 'map'})}, icon(onMap ? 'menu' : 'pin', 'icon-sm'), onMap ? 'List' : 'Map');
  return h('div', {class: 'filter-row', role: 'toolbar', 'aria-label': 'Filters'}, swap, dates, reasonChip, specChip, radius, type, more, h('span', {class: 'filter-spacer'}), h('div', {class: 'sort-chip'}, sort));
}

function planLabelOf(result, cat, st) {
  const p = st.plan && (cat.plans || []).find(x => x.id === st.plan);
  if (p) return planText(p.carrier_name, p.name);
  const l = result.filters_applied && result.filters_applied.labels;
  return (l && (l.plan || l.carrier)) || '';
}

// One provider row of the list.
function providerRow(r, {st, today, backQuery, map, planLabel}) {
  const p = r.provider;
  // Every link of the row opens the profile for the search's patient, reason and plan, at the row's location (the
  // location of its open times). Without a plan in the search, the profile uses the patient's plan on file.
  const keep = {...(backQuery ? {back: backQuery} : {}), ...(st.reason ? {reason: st.reason} : {}), ...(st.plan ? {plan: st.plan} : {}),
    ...(st.patient ? {patient: st.patient} : {}), ...(r.location ? {loc: r.location.id} : {})};
  const href = providerHref(p.id, keep);
  const dayHref = date => providerHref(p.id, {...keep, day: date, from: (r.days[0] || {}).date || date});
  const facts = factLine(p, {accepting: r.accepting_new, status: r.patient_status});
  const grid = r.days && r.days.length
    ? dayGrid(r.days, {hrefFor: dayHref, more: {href, label: 'More', aria: 'More times for ' + p.display_name}, limit: GRID_DAYS})
    : h('div', {class: 'day-grid'}, link(href, {class: 'day-cell day-cell-next'}, nextText(r.next_open && r.next_open.start, today, r.location && r.location.tz_label)));
  const tz = r.location && r.location.tz_label;
  const row = h('article', {class: 'prow', dataset: {provider: p.id}},
    h('div', {class: 'prow-info'},
      h('div', {class: 'prow-head'}, portrait(p, {size: 96, video: offersVideo(p)}),
        h('div', {}, link(href, {class: 'prow-name'}, p.display_name), h('div', {class: 'prow-spec'}, p.specialty_label || p.primary_specialty.label))),
      h('div', {class: 'prow-meta'},
        h('div', {class: 'meta-line'}, h('span', {class: 'prow-index', 'aria-hidden': 'true'}, String((r.pin && r.pin.index) || '')), starsOf(p)),
        h('div', {class: 'meta-line'}, icon('pin', 'icon-sm'), h('span', {}, miles(r.distance_miles), r.distance_miles === null || r.distance_miles === undefined ? null : h('span', {class: 'dot-sep'}), addressText(r.location))),
        r.next_open && r.next_open.visit_type === 'video' ? h('div', {class: 'meta-line'}, icon('video', 'icon-sm'), h('span', {}, 'Video visits')) : null,
        networkLine(r.in_network, planLabel, r.network_confirmed)),
      factItems(facts)),
    grid,
    // A narrow window shows no day grid (as the reference's phone layout), but one button to the first open time.
    r.next_open ? link(dayHref(localDate(r.next_open.start)), {class: 'btn btn-primary btn-block row-next'}, nextText(r.next_open.start, today, tz)) : null);
  row.addEventListener('mouseenter', () => map && map.highlight(p.id, true));
  row.addEventListener('mouseleave', () => map && map.highlight(p.id, false));
  return row;
}

// Who comes before the soonest time, in words.
const FIRST = result => ({primary_care: ' Primary care doctors come first.', children: ' Those who see children come first.', older_people: ' Those who specialize in older people come first.'}[result.listed_first] || '');

// An empty list, with the true reason (search's none_found) and what helps against it.
function emptyList({st, result, cat, labels, planLabel, near, from, to, today, go}) {
  const why = result.none_found || {because: 'no_open_time', before: 0, next_date: null, other_cities: []}, spec = specialtyById(cat, st.specialty), city = metroName(result.place && result.place.metro);
  const noun = n => (spec ? inWords(n === 1 ? spec.label : spec.plural || spec.label) : n === 1 ? 'clinician' : 'clinicians'), n = why.before, them = n === 1 ? 'The one ' + noun(1) : 'None of the ' + Number(n).toLocaleString('en-US') + ' ' + noun(n);
  // "None of the 25 dentists here takes …", or of the one there is: "The one dentist here does not take …".
  const none = (does, doesNot) => them + ' here ' + (n === 1 ? doesNot : does), days = rangeWords(from, to, today, {between: true});
  const outside = Boolean(result.place && result.place.outside);
  const what = labels.visit_reason ? '“' + labels.visit_reason + '”' : '';
  const [title, line] = {
    nobody_here: [labels.specialty && !(spec && spec.provider_count) ? 'No ' + noun(2) + ' in ' + city + ' yet' : what ? 'Nobody in ' + city + ' is listed for ' + what : labels.practice || labels.hospital ? 'Nobody from ' + (labels.practice || labels.hospital) + ' is listed in ' + city : 'Nobody is listed in ' + city,
      (why.other_cities || []).length ? 'You can find one in ' + (why.other_cities.length === 1 ? 'another city' : 'other cities') + ':' : 'We have nobody in our other cities either.'],
    unknown_words: ['Nothing here is called “' + st.q + '”', 'We know no kind of doctor, condition or procedure by these words, and nobody here has them in their name. Try a symptom, a kind of doctor or a last name.'],
    plan: [none('takes ' + (planLabel || 'this plan'), 'does not take ' + (planLabel || 'this plan')), why.next_date ? 'Somebody does from ' + dateMedium(why.next_date) + ' on.' : 'Later dates will not help. Choose another plan, or look without one.'],
    children_only: [n === 1 ? 'The one ' + noun(1) + ' here for this sees children and teens only' : 'The ' + Number(n).toLocaleString('en-US') + ' ' + noun(n) + ' here for this see children and teens only', 'Choose a child of your family as the patient, or look for another kind of doctor.'],
    older_only: [n === 1 ? 'The one ' + noun(1) + ' here for this specializes in older people' : 'The ' + Number(n).toLocaleString('en-US') + ' ' + noun(n) + ' here for this specialize in older people', 'Choose somebody of 65 or more as the patient, or look for another kind of doctor.'],
    place: outside ? ['We do not cover ' + (result.place.city || near) + ' yet', 'Nobody we list is within ' + (result.place.radius_miles || 10) + ' miles of ' + near + '.' + (result.place.nearest ? ' The nearest place we cover is ' + result.place.nearest.label + ', about ' + count(result.place.nearest.miles, 'mile') + ' away.' : '')] : [(st.radius === 'in' || (result.place && result.place.city_only) ? 'No office in ' : 'No office within ' + ((result.place && result.place.radius_miles) || 10) + ' miles of ') + near, n ? count(n, noun(1), noun(2)) + ' in the city area ' + (n === 1 ? 'is' : 'are') + ' farther away. Look at a longer distance, or around another place.' : 'Look around another place.'],
    language: [none('is listed as speaking ' + languageName(st.lang), 'is not listed as speaking ' + languageName(st.lang)), 'Most records name no language at all. Remove this filter to see them.'],
    gender: [none('is ' + (st.gender === 'female' ? 'a woman' : 'a man') + ', as far as listed', 'is not ' + (st.gender === 'female' ? 'a woman' : 'a man')), 'Remove this filter to see them.'],
    children: [none('is listed as seeing children', 'is not listed as seeing children'), 'Look for a pediatrician, or remove this filter.'],
    new_patients: [none('takes new patients on these dates', 'does not take new patients on these dates'), 'Remove this filter, or look at later dates.'],
    visit_type: [none(st.type === 'video' ? 'has a video visit open on these dates' : 'has an office visit open on these dates', st.type === 'video' ? 'has no video visit open on these dates' : 'has no office visit open on these dates'), 'They do have other open times ' + days + '.'],
    hours: [none('has an open time at these hours', 'has no open time at these hours'), 'They do have other open times ' + days + '.'],
    no_open_time: [none('has an open time on these dates', 'has no open time on these dates'), 'We looked ' + days + (near ? ' near ' + near : '') + '.']
  }[why.because] || ['Nobody matches this search', 'Remove a filter or look at other dates.'];
  // The filters that are on, each with its way out.
  const applied = [];
  if (labels.specialty) applied.push(['specialty', labels.specialty]);
  if (labels.visit_reason) applied.push(['reason', labels.visit_reason]);
  if (st.q && !result.understood_as) applied.push(['q', '“' + st.q + '”']);
  if (planLabel) applied.push(['plan', planLabel]);
  if (st.type) applied.push(['type', st.type === 'video' ? 'Video visit' : 'In person']);
  if (st.lang) applied.push(['lang', languageName(st.lang)]);
  if (st.gender) applied.push(['gender', st.gender === 'female' ? 'Female' : 'Male']);
  if (st.new) applied.push(['new', 'Takes new patients']);
  if (st.children) applied.push(['children', 'Sees children']);
  if (st.early) applied.push(['early', 'Before 10 AM']);
  if (st.late) applied.push(['late', 'After 5 PM']);
  if (st.days) applied.push(['days', st.days.split(',').map(d => (WEEKDAYS.find(([v]) => v === d) || [])[1]).filter(Boolean).join(', ')]);
  if (st.hospital) applied.push(['hospital', labels.hospital || 'One hospital']);
  if (st.practice) applied.push(['practice', labels.practice || 'One practice']);
  if (st.radius) applied.push(['radius', st.radius === 'in' ? 'Only in ' + (st.city || near) : 'Within ' + st.radius + ' mi']);
  const button = (label, patch, main) => h('button', {type: 'button', class: 'btn ' + (main ? 'btn-primary' : 'btn-outline'), onclick: () => go({...st, page: 1, ...patch})}, label);
  const timed = ['no_open_time', 'visit_type', 'hours', 'new_patients'].includes(why.because), wider = RADII.find(([v]) => Number(v) > ((result.place && result.place.radius_miles) || 10));
  return h('div', {class: 'results-empty', dataset: {empty: '1', because: why.because}},
    h('h2', {}, title), h('p', {class: 'muted'}, line),
    (why.other_cities || []).length ? h('div', {class: 'chip-list'}, why.other_cities.map(c => link(searchHref({specialty: st.specialty, reason: st.reason, metro: c.metro_id}), {class: 'chip'}, metroName(c)))) : null,
    applied.length ? h('div', {class: 'applied'}, applied.map(([k, label]) => h('button', {type: 'button', class: 'chip is-on', 'aria-label': 'Remove ' + label,
      onclick: () => go({...st, [k]: typeof st[k] === 'boolean' ? false : '', ...(k === 'plan' ? {carrier: '', patient: ''} : {}), ...(k === 'specialty' ? {reason: ''} : {}), page: 1})}, label, icon('close', 'icon-sm')))) : null,
    h('div', {class: 'btn-row'}, outside && why.because === 'place' && result.place.nearest ? link(searchHref({...st, zip: '', city: result.place.nearest.city, metro: result.place.nearest.metro_id, radius: '', page: 1}), {class: 'btn btn-primary'}, 'Look around ' + result.place.nearest.label) : null,
      why.next_date ? button('See ' + dateMedium(why.next_date), {from: why.next_date, to: ''}, true) : null,
      why.because === 'place' && wider && !outside && !(result.place && result.place.city_only) ? button('Look ' + wider[1].toLowerCase(), {radius: wider[0]}, true) : null,
      timed ? button('Try the next two weeks', {from: addDays(to, 1), to: ''}) : null, why.because === 'unknown_words' ? link('/specialties', {class: 'btn btn-outline'}, 'See all specialties') : null));
}

// The results composition (filter row, list, map).
export function resultsView(data, st, {go, backQuery, said = null}) {
  const {cat, result, household} = data;
  const today = data.today || (result.filters_applied && result.filters_applied.date_from) || todayOf(household);
  const from = (result.filters_applied && result.filters_applied.date_from) || today;
  const to = (result.filters_applied && result.filters_applied.date_to) || from;
  const planLabel = planLabelOf(result, cat, st);
  const labels = (result.filters_applied && result.filters_applied.labels) || {};
  const total = result.total || 0;
  const slice = sliceFor((result.place && result.place.metro) || (household && household.metro));
  const rowsById = new Map();
  const wide = st.view === 'map';
  // Nobody to show: the distance that was looked at, so that the map names the towns in it.
  const around = ((result.place && result.place.radius_miles) || 10) * 2.2 / 69;
  const map = createMap({slice, round: true, ...((result.results || []).length ? {} : {span: Math.min(1, around)}), center: result.place && (result.place.city || result.place.zip) ? result.place : null, expand: {label: wide ? 'Show list' : 'Expand map', icon: 'chevron-left', onclick: () => go({...st, view: wide ? '' : 'map'})}, label: 'Map of the ' + (result.results || []).length + ' clinicians on this page',
    pins: (result.results || []).map(r => ({id: r.provider.id, lat: r.pin.lat, lng: r.pin.lng, index: r.pin.index, label: r.provider.display_name})),
    onPinEnter: id => { const el = rowsById.get(id); if (el) el.classList.add('is-hot'); },
    onPinLeave: id => { const el = rowsById.get(id); if (el) el.classList.remove('is-hot'); },
    onPinClick: id => { const el = rowsById.get(id); if (wide) { go({...st, view: ''}); return; } if (el) { el.scrollIntoView({behavior: 'smooth', block: 'center'}); el.classList.add('is-hot'); setTimeout(() => el.classList.remove('is-hot'), 1600); } }});
  const head = h('div', {class: 'results-head'},
    h('h1', {class: 'results-count'}, planLabel ? icon('shield-ok') : null, Number(total).toLocaleString('en-US') + ' ' + (planLabel ? 'In-network provider' : 'Provider') + (total === 1 ? '' : 's')),
    h('div', {class: 'results-dates'}, h('span', {class: 'results-range'}, rangeText(from, to, today)),
      h('span', {class: 'range-nav'},
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Earlier dates', disabled: !st.from || st.from <= today,
          onclick: () => { const f = addDays(from, -7); go({...st, from: f <= today ? '' : f, to: '', page: 1}); }}, icon('chevron-left')),
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Later dates', onclick: () => go({...st, from: addDays(from, 7), to: '', page: 1})}, icon('chevron-right')))));
  // The reasons to pick from are those of the kind of doctor this search is about, not of whoever comes first.
  const specialty = st.specialty || (result.meant_specialty && result.meant_specialty.id) || (st.q && result.results && result.results[0] && result.results[0].provider.primary_specialty.id) || 'primary-care-doctors', who = ((household && household.patients) || []).find(p => p.id === st.patient);
  const reasons = reasonsFor(cat, specialty).slice().sort(byReasonRank({specialty, birth: who && who.birth_date, date: from})).slice(0, 12);
  const strip = h('div', {class: 'reason-chips'}, reasons.map(r => h('button', {type: 'button', class: 'reason-chip' + (st.reason === r.id ? ' is-on' : ''), 'aria-pressed': String(st.reason === r.id),
    onclick: () => go({...st, reason: st.reason === r.id ? '' : r.id, page: 1})}, r.label)));
  const [back, on] = sideScroll(strip, () => 480, {prevLabel: 'Earlier reasons', nextLabel: 'More reasons'});
  const band = reasons.length && (result.none_found || {}).because !== 'nobody_here' ? h('div', {class: 'reason-band'}, h('p', {class: 'reason-band-title'}, 'What do you need help with?'),
    h('div', {class: 'reason-strip'}, back, strip, on)) : null;
  // What the App made of the words typed, and which of several places it took.
  const near = answerPlace(result.place) || labels.place, others = (result.place && result.place.others) || [];
  const notes = [said ? h('p', {class: 'results-said'}, 'Showing ' + (said.kind === 'specialty' ? inWords((specialtyById(cat, said.id) || {}).plural || said.label) : 'visits for ' + inWords(said.label)) + ' for “' + said.text + '”.' + FIRST(result)) : FIRST(result) ? h('p', {class: 'results-said'}, FIRST(result).trim()) : null,
    result.place && result.place.outside && total ? h('p', {class: 'results-said'}, near + ' is outside the area we cover. These are the nearest within ' + (result.place.radius_miles || 10) + ' miles.') : null,
    others.length ? h('p', {class: 'results-said'}, 'Showing ' + near + '. Not the one you meant? ', others.map((o, i) => [i ? '; ' : '', link(searchHref({...st, ...(o.zip ? {zip: o.zip, city: '', metro: ''} : {zip: '', city: o.city, metro: o.metro_id}), page: 1}), {class: 'ulink'}, o.label)]), '.') : null];
  let list;
  if (!(result.results || []).length) list = emptyList({st, result, cat, labels, planLabel, near, from, to, today, go});
  else {
    list = h('div', {class: 'prows'}, result.results.map(r => {
      const el = providerRow(r, {st, today, backQuery, map, planLabel});
      rowsById.set(r.provider.id, el);
      return el;
    }));
  }
  const pages = result.page_count || 1;
  const pagerNav = pager(Math.min(st.page, pages), pages, {onGo: n => go({...st, page: n})});
  const node = h('div', {class: 'results-page'}, filterRow(st, cat, {go, today, result}),
    h('div', {class: 'results' + (wide ? ' is-map' : '')}, h('section', {class: 'results-list', 'aria-label': 'Providers'}, head, notes, band, list, pagerNav),
      h('aside', {class: 'map-col', 'aria-label': 'Map'}, map.el)));
  // The expanded map fills the rest of the window, whatever stands above it.
  if (wide) {
    const fit = () => { if (node.isConnected) node.style.setProperty('--map-top', Math.round(map.el.getBoundingClientRect().top + window.scrollY) + 'px'); else if (placed) window.removeEventListener('resize', fit); };
    let placed = false;
    window.addEventListener('resize', fit);
    requestAnimationFrame(() => { placed = true; fit(); });
  }
  return {node, map, today, labels};
}

export function compactSearch(st, data) {
  const place = data.result && data.result.place;
  return searchBar({variant: 'compact', values: {specialty: st.specialty, reason: st.reason, q: st.q, zip: st.zip || (st.city || st.metro ? '' : (data.household && data.household.home_zip)), city: st.city, metro: st.metro,
    plan: st.plan, carrier: st.carrier, patient: st.patient, type: st.type}, catalog: data.cat, household: data.household, where: answerPlace(place)});
}

export async function resultsPage(ctx) {
  const st = stateOf(ctx.query);
  let data;
  try {
    // A first or last day that is not on the calendar is refused here, as the App would refuse it.
    if ((st.from && !isDate(st.from)) || (st.to && !isDate(st.to))) throw Object.assign(new Error('The dates are not calendar dates.'), {code: 'invalid_arguments'});
    data = await loadResults(ctx, st);
  } catch (e) {
    const household = await ctx.household().catch(() => null), cat = await catalog().catch(() => ({}));
    const refused = searchRefusal(e, st, {household, cat, navigate: ctx.navigate});
    if (refused) return refused;
    throw e;
  }
  const go = next => ctx.navigate(searchHref(kept && (next[kept] !== st[kept] || !next[kept]) ? {...next, q: ''} : next));
  // Words the App understood as a specialty or a visit reason are that filter from here on.
  const meant = data.result.understood_as, said = meant ? {...meant, text: st.q} : null;
  // Of a longer phrase the words stay too: they say who it is for ("teen therapist"), until another specialty or reason is chosen.
  const kept = meant && !meant.whole ? (meant.kind === 'specialty' ? 'specialty' : 'reason') : '';
  if (meant) { st[meant.kind === 'specialty' ? 'specialty' : 'reason'] = meant.id; if (!kept) st.q = ''; }
  const view = resultsView(data, st, {go, backQuery: ctx.query.toString(), said});
  const where = answerPlace(data.result.place) || (view.labels && view.labels.place) || '';
  const spec = view.labels && view.labels.specialty;
  return {title: (spec || 'Doctors') + (where ? ' near ' + where : ''), frame: 'app', route: 'results', cls: 'page-results', flush: true, search: compactSearch(st, data), node: view.node};
}
export {errorText, pickPlan};
