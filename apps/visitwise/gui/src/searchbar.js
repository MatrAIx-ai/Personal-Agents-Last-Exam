// The three-part search bar: care (a specialty, a visit reason, or words in a name), where (a ZIP code, a city or a
// city area) and the plan (a carrier's plan, a plan on file for someone in the household, or paying for yourself). "hero"
// is the large bar of the home page, "wide" the directory pages' and "compact" the one in the app header. Submitting
// opens /search with every choice in the query string. Specialties, reasons and places are matched in the page; names of
// clinicians, practices and hospitals come from visitwise.search.suggest once typing pauses.
import {h, icon} from './dom.js';
import {modal} from './dialog.js';
import {read, allowed} from './bridge.js';
import {carrierLogo} from './marks.js';
import {specialtyIcon, relationshipLabel, planText, planType} from './meta.js';
import {placeLabel, parsePlace, suggestPlaces, choicesIn} from './places.js';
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
      left.replaceChildren(...(shown.length ? shown.map(c => h('button', {type: 'button', class: 'plan-row' + (c.id === carrierId ? ' is-on' : ''), role: 'option',
        'aria-selected': String(c.id === carrierId), onclick: () => { carrierId = c.id; draw(); }},
      carrierLogo(c, {width: 132, decorative: true}), h('span', {class: 'sr-only'}, c.name), icon('chevron-right', 'icon'))) : [h('p', {class: 'plan-empty'}, 'No carrier or plan has that name.')]));
      const all = shown.length ? byCarrier.get(carrierId) || [] : [], named = t && norm((carriers.find(c => c.id === carrierId) || {}).name).includes(t);
      const list = t && !named ? all.filter(planHits) : all;
      right.replaceChildren(...(list.length ? list.map(p => h('button', {type: 'button', class: 'plan-row' + (p.id === current.plan ? ' is-on' : ''), role: 'option',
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
  const where = h('input', {class: 'sb-input', type: 'text', placeholder: 'City, state or ZIP', 'aria-label': 'City, state or ZIP', autocomplete: 'off',
    value: whereText || placeLabel(v, catalog, household) || placeLabel({zip: (household && household.home_zip) || ''}, catalog, household)});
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

  // A field's list of suggestions: arrow keys, Enter and Escape work it, a click or Enter picks.
  function list(input, label, build) {
    const box = h('div', {class: 'suggest', role: 'listbox', 'aria-label': label, hidden: true});
    let items = [], hot = -1;
    const draw = () => {
      items = [];
      const nodes = [];
      for (const [group, xs] of build(input.value)) {
        if (!xs.length) continue;
        if (group) nodes.push(h('div', {class: 'suggest-group'}, group));
        for (const it of xs) {
          const i = items.push(it) - 1;
          nodes.push(h('button', {type: 'button', class: 'suggest-item' + (i === hot ? ' is-hot' : ''), role: 'option', onmousedown: ev => ev.preventDefault(), onclick: () => pick(it)},
            icon(it.icon, 'icon'), h('span', {}, it.label), it.sub ? h('span', {class: 'suggest-sub'}, it.sub) : null));
        }
      }
      box.replaceChildren(...nodes);
      box.hidden = !items.length || document.activeElement !== input;
    };
    const pick = it => { box.hidden = true; it.pick(); };
    input.addEventListener('focus', () => { hot = -1; draw(); if (!compact) input.select(); });
    input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) box.hidden = true; }, 120));
    input.addEventListener('keydown', ev => {
      if (box.hidden && ev.key === 'ArrowDown') { draw(); return; }
      if (ev.key === 'ArrowDown') { ev.preventDefault(); hot = Math.min(items.length - 1, hot + 1); draw(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); hot = Math.max(0, hot - 1); draw(); }
      else if (ev.key === 'Enter' && hot >= 0 && !box.hidden) { ev.preventDefault(); pick(items[hot]); }
      else if (ev.key === 'Escape') box.hidden = true;
    });
    return {box, draw, reset() { hot = -1; }};
  }

  // Care: specialties and reasons from the catalogue, names from the App once typing pauses.
  let names = null, timer = 0, asked = 0;
  const setCare = (patch, text) => { Object.assign(v, {specialty: '', reason: '', q: ''}, patch); care.value = text; };
  const careList = list(care, 'Care suggestions', value => {
    const t = norm(value);
    const sp = specialties.filter(s => !t || norm(s.label + ' ' + s.plural).includes(t)).sort((a, b) => (norm(b.label).startsWith(t) ? 1 : 0) - (norm(a.label).startsWith(t) ? 1 : 0) || (t ? 0 : placeInList(a) - placeInList(b))).slice(0, t ? 5 : 8);
    const rs = t ? reasons.filter(r => norm(r.label).includes(t)).slice(0, 5) : [];
    const found = t && names && names.query === t ? names : null;
    const go = href => () => navigate(href);
    return [[t ? 'Specialties' : 'Popular specialties', sp.map(s => ({label: s.label, icon: specialtyIcon(s.icon || s.id), pick: () => setCare({specialty: s.id}, s.label)}))],
      ['Conditions and procedures', rs.map(r => ({label: r.label, icon: 'spec-generic', pick: () => setCare({reason: r.id}, r.label)}))],
      ['Doctors', ((found && found.providers) || []).map(p => ({label: p.display_name, sub: p.specialty_label + ' · ' + p.city + ', ' + p.state, icon: 'user', pick: go('/doctor/' + encodeURIComponent(p.id))}))],
      ['Practices', ((found && found.practices) || []).map(p => ({label: p.name, sub: p.city + ', ' + p.state, icon: 'building', pick: go('/practices/' + encodeURIComponent(p.id))}))],
      ['Hospitals', ((found && found.hospitals) || []).map(p => ({label: p.name, icon: 'hospital', pick: go('/hospitals/' + encodeURIComponent(p.id))}))],
      [t ? 'Names' : '', t ? [{label: 'Doctors or practices named “' + value.trim() + '”', icon: 'search', pick: () => setCare({q: value.trim()}, value.trim())}] : []]];
  });
  care.addEventListener('input', () => {
    setCare({q: care.value.trim()}, care.value);
    careList.reset(); careList.draw();
    clearTimeout(timer);
    const t = norm(care.value), mine = ++asked;
    if (t.length < 3 || !allowed('search.suggest')) return;
    timer = setTimeout(async () => {
      const r = await read('search.suggest', {query: care.value.trim(), ...(v.metro ? {metro: v.metro} : {})}).catch(() => null);
      if (!r || mine !== asked) return;
      names = {...r, query: t};
      careList.draw();
    }, 260);
  });
  // `asking` holds the places of a name that several cities have: the list then asks which one, and the search goes on.
  let typed = false, asking = null;
  const placeList = list(where, 'Places', value => [[asking ? 'More than one place has this name. Which one?' : value.trim() ? '' : 'Cities on Visitwise',
    (asking || suggestPlaces(typed ? value : '', metros)).map(o => ({label: o.label, sub: o.sub, icon: 'pin',
      pick: () => { const go = !!asking; asking = null; where.value = o.label; typed = true; if (go) form.requestSubmit(); }}))]]);
  const err = h('div', {class: 'sb-error', role: 'alert', hidden: true});
  where.addEventListener('focus', () => { typed = false; if (!asking) placeList.draw(); });
  where.addEventListener('input', () => { typed = true; asking = null; err.hidden = true; placeList.reset(); placeList.draw(); });

  // A place that is not in the list of places with clinicians: the App may still know it (a suburb with nobody listed, or a
  // name several cities have).
  async function lookUp(text) {
    try { const p = (await read('search', {city: text})).place; return p && p.metro ? {zip: '', city: p.city || '', metro: p.metro.id} : null; }
    catch (e) { const xs = e.code === 'ambiguous_place' ? choicesIn(e.message) : []; return xs.length ? {choices: xs} : null; }
  }
  async function submit(ev) {
    ev.preventDefault();
    const place = parsePlace(where.value, metros) || await lookUp(where.value.trim());
    if (!place) { err.textContent = 'Enter a ZIP code, or one of the ten cities we cover.'; err.hidden = false; where.focus(); placeList.box.hidden = true; return; }
    if (place.choices) { asking = place.choices; where.focus(); placeList.reset(); placeList.draw(); return; }
    // Free text that names a specialty or a reason exactly searches by it.
    if (!v.specialty && !v.reason && care.value.trim()) {
      const t = norm(care.value);
      const s = specialties.find(x => norm(x.label) === t || norm(x.plural) === t);
      const r = reasons.find(x => norm(x.label) === t);
      if (s) { v.specialty = s.id; v.q = ''; } else if (r) { v.reason = r.id; v.q = ''; } else v.q = care.value.trim();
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
