// The three-part search bar: care (a specialty, a visit reason, or words in a name), where (a ZIP code, a city or a
// city area) and the plan (a carrier's plan, a plan on file for someone in the household, or paying for yourself). "hero"
// is the large bar of the home page, "wide" the directory pages' and "compact" the one in the app header. Submitting
// opens /search with every choice in the query string. What is typed is understood by the App (visitwise.search.suggest, once
// typing pauses): everyday words for a specialty or a visit reason, names, and places. The suggestion Enter takes is marked.
import {h, icon} from './dom.js';
import {modal} from './dialog.js';
import {read, allowed} from './bridge.js';
import {carrierLogo} from './marks.js';
import {specialtyIcon, relationshipLabel, planText, planType} from './meta.js';
import {placeLabel, parsePlace, takenPlace, suggestPlaces} from './places.js';
import {signedIn} from './session.js';
import {navigate} from './router.js';

// What the empty search box suggests first, in the order of the home page's tiles; the rest follow by size.
const FIRST = ['primary-care-doctors', 'dentists', 'obgyns', 'dermatologists', 'psychiatrists', 'eye-doctors', 'pediatricians', 'internists'];
const placeInList = s => (FIRST.indexOf(s.id) + 1 || 1000 - (s.provider_count || 0));

// The search URL for a set of choices (empty values are dropped).
const KEYS = ['specialty', 'reason', 'q', 'zip', 'city', 'metro', 'radius', 'plan', 'carrier', 'patient', 'type', 'lang', 'gender', 'new', 'early', 'late', 'days', 'children', 'hospital', 'practice', 'sort', 'from', 'to', 'page', 'view'];
export function searchHref(v) {
  const q = new URLSearchParams();
  for (const k of KEYS) {
    let x = v[k];
    if (typeof x === 'boolean') x = x ? '1' : '';
    if (k === 'sort' && x === 'soonest') x = '';
    if (k === 'page' && !(Number(x) > 1)) x = '';
    if (x !== undefined && x !== null && x !== '') q.set(k, String(x));
  }
  const s = q.toString();
  return '/search' + (s ? '?' + s : '');
}

function norm(t) { return String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }

// The plan picker dialog. Resolves {plan, patient, label} or null when closed without a choice.
export function pickPlan({plans = [], carriers = [], household = null, current = {}, carrier = ''}) {
  return new Promise(resolve => {
    const m = modal({title: 'Add your insurance', cls: 'plan-picker', subtitle: 'We then show who is in network for your plan on each visit date.'});
    let done = false;
    const finish = v => { done = true; m.close(); resolve(v); };
    m.onclose = () => { if (!done) resolve(null); };
    const onFile = [];
    for (const p of (household && signedIn(household) && household.patients) || []) {
      const cov = (p.coverages || []).find(c => c.id === p.current_coverage_id) || (p.coverages || []).find(c => c.active_today);
      if (cov) onFile.push({p, cov});
    }
    if (onFile.length) {
      m.body.append(h('div', {class: 'field-label'}, 'Plans on file'),
        h('div', {class: 'plan-onfile'}, onFile.map(({p, cov}) => h('button', {type: 'button',
          class: 'chip' + (current.plan === cov.plan_id && current.patient === p.id ? ' is-on' : ''),
          onclick: () => finish({plan: cov.plan_id, patient: p.id, label: planText(cov.carrier_name, cov.plan_name) + ' (' + p.first_name + ')'})},
        p.first_name + (p.relationship === 'self' ? ' (you)' : ' · ' + relationshipLabel(p.relationship)) + ': ' + planText(cov.carrier_name, cov.plan_name)))));
    }
    const byCarrier = new Map(carriers.map(c => [c.id, []]));
    for (const p of plans) { if (!byCarrier.has(p.carrier_id)) byCarrier.set(p.carrier_id, []); byCarrier.get(p.carrier_id).push(p); }
    const currentPlan = plans.find(p => p.id === current.plan);
    let carrierId = carrier || (currentPlan ? currentPlan.carrier_id : (carriers[0] && carriers[0].id));
    const find = h('input', {class: 'input plan-search', type: 'search', placeholder: 'Search carriers and plans', 'aria-label': 'Search carriers and plans', autocomplete: 'off'});
    find.addEventListener('input', () => draw());
    const left = h('div', {class: 'plan-carriers', role: 'listbox', 'aria-label': 'Carriers'});
    const right = h('div', {class: 'plan-plans', role: 'listbox', 'aria-label': 'Plans'});
    function draw() {
      const t = norm(find.value);
      const planHits = p => norm(planText(p.carrier_name, p.name) + ' ' + (p.type || '')).includes(t);
      const shown = t ? carriers.filter(c => norm(c.name).includes(t) || (byCarrier.get(c.id) || []).some(planHits)) : carriers;
      if (t && shown.length && !shown.some(c => c.id === carrierId)) carrierId = shown[0].id;
      // What nobody in the city takes stands apart, after the rest (the App lists it last): mostly plans sold elsewhere.
      const apart = (xs, row) => xs.flatMap((x, i) => [x.provider_count === 0 && (!i || xs[i - 1].provider_count !== 0) ? h('div', {class: 'plan-apart', role: 'presentation'}, i ? 'Nobody in this city takes these' : 'Nobody in this city takes one of these') : null, row(x)]).filter(Boolean);
      left.replaceChildren(...(shown.length ? apart(shown, c => h('button', {type: 'button', class: 'plan-row' + (c.id === carrierId ? ' is-on' : ''), role: 'option',
        'aria-selected': String(c.id === carrierId), onclick: () => { carrierId = c.id; draw(); }},
      carrierLogo(c, {width: 132, decorative: true}), h('span', {class: 'sr-only'}, c.name), icon('chevron-right', 'icon'))) : [h('p', {class: 'plan-empty'}, 'No carrier or plan has that name.')]));
      const all = shown.length ? byCarrier.get(carrierId) || [] : [], named = t && norm((carriers.find(c => c.id === carrierId) || {}).name).includes(t);
      const list = t && !named ? all.filter(planHits) : all;
      right.replaceChildren(...(list.length ? apart(list, p => h('button', {type: 'button', class: 'plan-row' + (p.id === current.plan ? ' is-on' : ''), role: 'option',
        'aria-selected': String(p.id === current.plan), onclick: () => finish({plan: p.id, patient: null, label: planText(p.carrier_name, p.name)})},
      h('span', {}, p.name), h('span', {class: 'suggest-sub'}, p.kind && p.kind !== 'medical' ? p.kind.charAt(0).toUpperCase() + p.kind.slice(1) : planType(p.type)))) : shown.length ? [h('p', {class: 'plan-empty'}, 'This carrier has no plans listed.')] : []));
    }
    draw();
    m.body.append(find, h('div', {class: 'plan-cols'}, left, right));
    m.foot.append(h('button', {type: 'button', class: 'btn btn-outline', onclick: () => finish({plan: '', patient: '', label: ''})}, 'I’m paying for myself'),
      h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => finish(null)}, 'Cancel'));
  });
}

// searchBar({variant, values, catalog: {specialties, visit_reasons, plans, carriers, metros}, household, where})
// `where`: the place's label as the App gave it (search's place.label), else worked out from the values.
export function searchBar({variant = 'hero', values = {}, catalog = {}, household = null, cls = '', where: whereText = ''}) {
  const v = {...values};
  const compact = variant === 'compact';
  const specialties = catalog.specialties || [], reasons = catalog.visit_reasons || [], plans = catalog.plans || [], metros = catalog.metros || [];
  const labelOf = () => {
    if (v.specialty) { const s = specialties.find(x => x.id === v.specialty); return s ? s.label : ''; }
    if (v.reason) { const r = reasons.find(x => x.id === v.reason); return r ? r.label : ''; }
    return v.q || '';
  };
  const care = h('input', {class: 'sb-input', type: 'text', placeholder: variant === 'hero' ? 'What do you need care for?' : 'Condition, procedure or doctor name',
    'aria-label': 'Condition, procedure or doctor name', autocomplete: 'off', value: labelOf()});
  const atFirst = whereText || placeLabel(v, catalog, household) || placeLabel({zip: (household && household.home_zip) || ''}, catalog, household);
  const where = h('input', {class: 'sb-input', type: 'text', placeholder: 'City, state or ZIP', 'aria-label': 'City, state or ZIP', autocomplete: 'off', value: atFirst});
  const planChosen = () => {
    if (v.planLabel) return v.planLabel;
    const p = plans.find(x => x.id === v.plan);
    if (!p) { const c = v.carrier && (catalog.carriers || []).find(x => x.id === v.carrier); return c ? c.name : ''; }
    const who = v.patient && household ? (household.patients || []).find(x => x.id === v.patient) : null;
    return planText(p.carrier_name, p.name) + (who ? ' (' + who.first_name + ')' : '');
  };
  const planBtn = h('button', {type: 'button', class: 'sb-plan-btn', 'aria-label': 'Insurance plan'});
  const drawPlan = () => {
    const t = planChosen();
    planBtn.classList.toggle('is-empty', !t);
    // A long plan name is cut with an ellipsis; the whole name is the button's tooltip.
    planBtn.replaceChildren(icon('card', 'icon'), h('span', {class: 'sb-plan-text'}, t || (compact ? 'Add insurance' : variant === 'hero' ? 'What insurance do you have?' : 'Insurance carrier and plan')));
    if (t) planBtn.title = t; else planBtn.removeAttribute('title');
  };
  drawPlan();
  planBtn.addEventListener('click', async () => {
    const got = await pickPlan({plans, carriers: catalog.carriers || [], household, current: v});
    if (got) { v.plan = got.plan; v.patient = got.patient; v.planLabel = got.label; v.carrier = ''; drawPlan(); }
  });

  // A field's list of suggestions: arrow keys, Enter and Escape work it, a click or Enter picks. An item marked `first` is the
  // one Enter takes before any arrow key; taking it that way also searches. An item without `pick` is a remark.
  function list(input, label, build) {
    const box = h('div', {class: 'suggest', role: 'listbox', 'aria-label': label, hidden: true});
    let items = [], hot = -1, moved = false;
    const draw = () => {
      items = [];
      const nodes = [], groups = build(input.value);
      if (!moved) hot = groups.flatMap(([, xs]) => xs).filter(x => x.pick).findIndex(x => x.first);
      for (const [group, xs] of groups) {
        if (!xs.length) continue;
        if (group) nodes.push(h('div', {class: 'suggest-group'}, group));
        for (const it of xs) {
          if (!it.pick) { nodes.push(h('p', {class: 'suggest-note'}, it.label)); continue; }
          const i = items.push(it) - 1;
          nodes.push(h('button', {type: 'button', class: 'suggest-item' + (i === hot ? ' is-hot' : ''), role: 'option', onmousedown: ev => ev.preventDefault(), onclick: () => pick(it)},
            icon(it.icon, 'icon'), h('span', {}, it.label), it.sub ? h('span', {class: 'suggest-sub'}, it.sub) : null));
        }
      }
      box.replaceChildren(...nodes);
      box.hidden = !nodes.length || document.activeElement !== input;
    };
    const pick = it => { box.hidden = true; it.pick(); };
    input.addEventListener('focus', () => { moved = false; draw(); if (!compact) input.select(); });
    input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) box.hidden = true; }, 120));
    input.addEventListener('keydown', ev => {
      if (box.hidden && ev.key === 'ArrowDown') { draw(); return; }
      if (ev.key === 'ArrowDown') { ev.preventDefault(); moved = true; hot = Math.min(items.length - 1, hot + 1); draw(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); moved = true; hot = Math.max(0, hot - 1); draw(); }
      else if (ev.key === 'Enter' && hot >= 0 && !box.hidden) { ev.preventDefault(); const search = !moved; pick(items[hot]); if (search) form.requestSubmit(); }
      else if (ev.key === 'Escape') box.hidden = true;
    });
    return {box, draw, reset() { moved = false; hot = -1; }};
  }

  // Care: until the App has answered, the names of specialties and reasons with a word that starts like this; then its answer.
  let names = null, timer = 0, asked = 0;
  const setCare = (patch, text) => { Object.assign(v, {specialty: '', reason: '', q: ''}, patch); care.value = text; };
  const begins = (text, t) => { const words = norm(text).split(' '); return t.split(' ').every(w => words.some(x => x.startsWith(w))); };
  const here = specialties.filter(s => s.provider_count !== 0);           // a specialty nobody in the city has is not offered
  const careList = list(care, 'Care suggestions', value => {
    const t = norm(value), found = t && names && names.query === t ? names : null;
    const sp = found ? found.specialties : (t ? here.filter(s => begins(s.label + ' ' + s.plural, t)) : here.slice().sort((a, b) => placeInList(a) - placeInList(b))).slice(0, t ? 5 : 8);
    const rs = found ? found.visit_reasons : t ? reasons.filter(r => begins(r.label, t)).slice(0, 5) : [];
    const go = href => () => navigate(href), best = found && found.best, icons = id => { const s = specialties.find(x => x.id === id); return specialtyIcon((s && s.icon) || id); };
    const care1 = (kind, x, sub) => ({label: x.label, sub, first: !!best && best.kind === kind && best.id === x.id, icon: kind === 'specialty' ? icons(x.id) : 'spec-generic', pick: () => (best && !best.whole && best.id === x.id ? setCare({q: value.trim()}, value.trim()) : setCare(kind === 'specialty' ? {specialty: x.id} : {reason: x.id}, x.label))});
    const absent = best && !(best.kind === 'specialty' ? sp : rs).some(x => x.id === best.id) ? [care1(best.kind, best, 'Nobody in this city yet')] : [];
    const nothing = found && !best && ['specialties', 'visit_reasons', 'providers', 'practices', 'hospitals'].every(k => !found[k].length);
    const groups = [[t ? 'Specialties' : 'Popular specialties', [...(best && best.kind === 'specialty' ? absent : []), ...sp.map(s => care1('specialty', s))]],
      ['Conditions and procedures', [...(best && best.kind === 'visit_reason' ? absent : []), ...rs.map(r => care1('visit_reason', r))]]];
    if (best && best.kind === 'visit_reason') groups.reverse();
    return [...groups,
      ['Doctors', ((found && found.providers) || []).map(p => ({label: p.display_name, sub: p.specialty_label + ' · ' + p.city + ', ' + p.state, icon: 'user', pick: go('/doctor/' + encodeURIComponent(p.id))}))],
      ['Practices', ((found && found.practices) || []).map(p => ({label: p.name, sub: p.city + ', ' + p.state, icon: 'building', pick: go('/practices/' + encodeURIComponent(p.id))}))],
      ['Hospitals', ((found && found.hospitals) || []).map(p => ({label: p.name, icon: 'hospital', pick: go('/hospitals/' + encodeURIComponent(p.id))}))],
      nothing ? ['', [{label: 'We know no specialty, condition or name like “' + value.trim() + '”. Try a kind of doctor, a symptom or a last name.'}]]
        : [t ? 'Names' : '', t ? [{label: 'Doctors or practices named “' + value.trim() + '”', icon: 'search',
          // Words with a meaning of their own are searched as that; whoever wants the name all the same finds it in the directory.
          pick: () => (best ? navigate('/doctors?' + new URLSearchParams({...(v.metro ? {metro: v.metro} : {}), q: value.trim()})) : setCare({q: value.trim()}, value.trim()))}] : []]];
  });
  care.addEventListener('input', () => {
    setCare({q: care.value.trim()}, care.value);
    careList.reset(); careList.draw();
    clearTimeout(timer);
    const mine = ++asked;
    if (norm(care.value).length < 2) return;
    timer = setTimeout(async () => { if (await understand() && mine === asked) careList.draw(); }, 220);
  });
  // What the App makes of the words in the box, once for each text.
  async function understand() {
    const text = care.value.trim(), t = norm(text);
    if (!t || !allowed('search.suggest')) return null;
    if (names && names.query === t) return names;
    const r = await read('search.suggest', {query: text.slice(0, 100), ...(v.metro ? {metro: v.metro} : {})}).catch(() => null);
    return r ? (names = {...r, query: t}) : null;
  }
  // `asking` holds the places an unfinished name may stand for: the list then asks which one, and the search goes on.
  let typed = false, asking = null, known = null, whereTimer = 0;
  const nearby = id => (metros.find(m => m.id === id) || {}).name || '';
  const asOption = p => ({label: p.name + ', ' + p.state, sub: p.outside ? 'Outside our area, near ' + nearby(p.metro_id) : p.within ? 'In ' + p.within : 'Near ' + nearby(p.metro_id), metro: p.metro_id, city: p.outside ? p.name + ', ' + p.state : p.name});
  // The App's places, the very name and the nearest first; the page's own list of towns with offices until it has answered. The
  // ten city areas stand before both.
  const suggested = value => {
    const mine = suggestPlaces(value, metros), areas = mine.filter(o => o.kind === 'metro'), theirs = known && known.query === norm(value) ? known.places.map(asOption) : [];
    return [...areas, ...theirs, ...mine.filter(o => o.kind !== 'metro' && !theirs.some(x => x.metro === o.metro && norm(x.label) === norm(o.label)))].slice(0, 8);
  };
  const placeList = list(where, 'Places', value => [[asking ? 'Which of these do you mean?' : value.trim() ? '' : 'Cities on Visitwise',
    (asking || (typed ? suggested(value) : suggestPlaces('', metros))).map(o => ({label: o.label, sub: o.sub, icon: 'pin',
      pick: () => { const go = !!asking; asking = null; where.value = o.label; typed = true; chosen = o.metro ? {text: o.label, zip: '', city: o.city || '', metro: o.metro} : null; if (go) form.requestSubmit(); }}))]]);
  let chosen = null;                                                      // the place picked from the list, whatever else has its name
  const err = h('div', {class: 'sb-error', role: 'alert', hidden: true});
  where.addEventListener('focus', () => { typed = false; if (!asking) placeList.draw(); });
  where.addEventListener('input', () => {
    typed = true; asking = null; chosen = null; err.hidden = true; placeList.reset(); placeList.draw();
    clearTimeout(whereTimer);
    const text = where.value.trim(), t = norm(text);
    if (t.length < 3 || /^\d+$/.test(t) || !allowed('search.suggest')) return;
    whereTimer = setTimeout(async () => { if (await placesOf(text) && norm(where.value) === t) placeList.draw(); }, 220);
  });
  async function placesOf(text) {
    const query = norm(text), r = known && known.query === query ? known : await read('search.suggest', {query: text.slice(0, 100)}).catch(() => null);
    return r ? (known = {query, places: r.places || []}).places : null;
  }

  // A typed name: the place the App takes for it, or else what it may be the beginning of.
  async function lookUp(text) {
    try { return takenPlace((await read('search', {city: text.slice(0, 80)})).place, text); } catch { /* no place has this name */ }
    const xs = ((await placesOf(text)) || []).map(asOption);
    return xs.length === 1 ? {zip: '', city: xs[0].city, metro: xs[0].metro} : xs.length ? {choices: xs} : null;
  }
  async function submit(ev) {
    ev.preventDefault();
    // The place this search is already at stays what it is, whatever else has its name.
    const same = where.value === atFirst && (v.city || v.metro) ? {text: atFirst, zip: v.zip || '', city: v.city || '', metro: v.metro || ''} : null, picked = chosen && chosen.text === where.value ? chosen : same;
    const place = (picked && {zip: picked.zip, city: picked.city, metro: picked.metro}) || parsePlace(where.value, metros) || await lookUp(where.value.trim());
    if (!place) { err.textContent = 'We do not know this place. Enter a ZIP code, a town or a neighborhood in one of our ten city areas.'; err.hidden = false; where.focus(); placeList.box.hidden = true; return; }
    if (place.choices) { asking = place.choices; where.focus(); placeList.reset(); placeList.draw(); return; }
    // Words that were typed and not picked are searched as what they mean, as the marked suggestion says; else as a name.
    if (!v.specialty && !v.reason && care.value.trim()) {
      const {best} = (await understand()) || {};
      if (best && best.whole) { v[best.kind === 'specialty' ? 'specialty' : 'reason'] = best.id; v.q = ''; } else v.q = care.value.trim();
    }
    if (!care.value.trim()) { v.specialty = ''; v.reason = ''; v.q = ''; }
    navigate(searchHref({specialty: v.specialty, reason: v.reason, q: v.q, ...place, plan: v.plan, carrier: v.carrier, patient: v.patient, type: v.type}));
  }
  const go = h('button', {type: 'submit', class: 'sb-go', 'aria-label': 'Find care'}, icon('search', 'icon'), h('span', {}, 'Find care'));
  const form = h('form', {class: 'searchbar searchbar-' + variant + (variant === 'wide' ? ' searchbar-hero' : '') + ' ' + cls, role: 'search', onsubmit: submit},
    h('div', {class: 'sb-field sb-care'}, h('span', {class: 'sb-label'}, 'Search'), h('div', {class: 'sb-row'}, variant === 'hero' ? icon('stethoscope') : null, care), careList.box),
    h('div', {class: 'sb-field sb-where'}, h('span', {class: 'sb-label'}, 'Location'), h('div', {class: 'sb-row'}, variant === 'hero' ? icon('pin') : null, where), placeList.box, err),
    h('div', {class: 'sb-field sb-plan'}, h('span', {class: 'sb-label'}, variant === 'wide' ? 'Add insurance' : 'Insurance'), planBtn),
    go);
  form.values = v;
  return form;
}
