// The three-part search bar: care (a specialty, a visit reason or words in a name), where (a ZIP code) and the
// plan (a carrier's plan, a plan on file for someone in the household, or paying for yourself). "hero" is the large
// bar of the home and directory pages, "compact" the one in the app header. Submitting opens /search with every
// choice in the query string. Suggestions come from visitwise.specialties.list and visitwise.plans.list.
import {h, icon} from './dom.js';
import {modal} from './dialog.js';
import {carrierLogo} from './marks.js';
import {specialtyIcon, relationshipLabel, planText} from './meta.js';
import {navigate} from './router.js';

// The search URL for a set of choices (empty values are dropped).
export function searchHref(v) {
  const q = new URLSearchParams();
  const put = (k, x) => { if (x !== undefined && x !== null && x !== '' && x !== false) q.set(k, String(x)); };
  put('specialty', v.specialty); put('reason', v.reason); put('q', v.q); put('zip', v.zip); put('radius', v.radius);
  put('plan', v.plan); put('patient', v.patient); put('type', v.type); put('lang', v.lang); put('gender', v.gender);
  put('new', v.new ? '1' : ''); put('sort', v.sort && v.sort !== 'soonest' ? v.sort : ''); put('from', v.from); put('to', v.to);
  put('page', v.page && Number(v.page) > 1 ? v.page : '');
  const s = q.toString();
  return '/search' + (s ? '?' + s : '');
}

function norm(t) { return String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }

// The plan picker dialog. Resolves {plan, patient, label} or null when closed without a choice.
export function pickPlan({plans = [], carriers = [], household = null, current = {}}) {
  return new Promise(resolve => {
    const m = modal({title: 'Choose your insurance', cls: 'plan-picker', subtitle: 'Results then show which clinicians are in network for the plan on each visit date.'});
    let done = false;
    const finish = v => { done = true; m.close(); resolve(v); };
    m.onclose = () => { if (!done) resolve(null); };
    const onFile = [];
    for (const p of (household && household.patients) || []) {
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
    let carrierId = currentPlan ? currentPlan.carrier_id : (carriers[0] && carriers[0].id);
    const left = h('div', {class: 'plan-carriers', role: 'listbox', 'aria-label': 'Carriers'});
    const right = h('div', {class: 'plan-plans', role: 'listbox', 'aria-label': 'Plans'});
    function draw() {
      left.replaceChildren(...carriers.map(c => h('button', {type: 'button', class: 'plan-row' + (c.id === carrierId ? ' is-on' : ''), role: 'option',
        'aria-selected': String(c.id === carrierId), onclick: () => { carrierId = c.id; draw(); }},
      carrierLogo(c, {width: 96, decorative: true}), h('span', {class: 'sr-only'}, c.name), icon('chevron-right', 'icon'))));
      const list = byCarrier.get(carrierId) || [];
      right.replaceChildren(...(list.length ? list.map(p => h('button', {type: 'button', class: 'plan-row' + (p.id === current.plan ? ' is-on' : ''), role: 'option',
        'aria-selected': String(p.id === current.plan), onclick: () => finish({plan: p.id, patient: null, label: planText(p.carrier_name, p.name)})},
      h('span', {}, planText(p.carrier_name, p.name)), h('span', {class: 'suggest-sub'}, p.type))) : [h('p', {class: 'plan-empty'}, 'This carrier has no plans listed.')]));
    }
    draw();
    m.body.append(h('div', {class: 'plan-cols'}, left, right));
    m.foot.append(h('button', {type: 'button', class: 'btn btn-outline', onclick: () => finish({plan: '', patient: '', label: ''})}, 'I’ll pay for myself'),
      h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => finish(null)}, 'Cancel'));
  });
}

// searchBar({variant, values, catalog:{specialties, visit_reasons, plans, carriers}, household})
export function searchBar({variant = 'hero', values = {}, catalog = {}, household = null, cls = ''}) {
  const v = {...values};
  const specialties = catalog.specialties || [], reasons = catalog.visit_reasons || [], plans = catalog.plans || [];
  const labelOf = () => {
    if (v.specialty) { const s = specialties.find(x => x.id === v.specialty); return s ? s.label : ''; }
    if (v.reason) { const r = reasons.find(x => x.id === v.reason); return r ? r.label : ''; }
    return v.q || '';
  };
  const care = h('input', {class: 'sb-input', type: 'text', placeholder: variant === 'compact' ? 'Specialty, reason or clinician' : 'Specialty, visit reason or clinician name',
    'aria-label': 'What care you need', autocomplete: 'off', value: labelOf()});
  const where = h('input', {class: 'sb-input', type: 'text', inputmode: 'numeric', maxlength: '5', placeholder: 'ZIP code',
    'aria-label': 'ZIP code', autocomplete: 'off', value: v.zip || (household && household.home_zip) || ''});
  const planChosen = () => {
    if (v.planLabel) return v.planLabel;
    const p = plans.find(x => x.id === v.plan);
    if (!p) return '';
    const who = v.patient && household ? (household.patients || []).find(x => x.id === v.patient) : null;
    return planText(p.carrier_name, p.name) + (who ? ' (' + who.first_name + ')' : '');
  };
  const planBtn = h('button', {type: 'button', class: 'sb-plan-btn', 'aria-label': 'Insurance plan'});
  const drawPlan = () => {
    const t = planChosen();
    planBtn.classList.toggle('is-empty', !t);
    // A long plan name is cut with an ellipsis; the whole name is the button's tooltip.
    planBtn.replaceChildren(icon('card', 'icon'), h('span', {class: 'sb-plan-text'}, t || (variant === 'compact' ? 'Add your plan' : 'Carrier and plan, or pay yourself')));
    if (t) planBtn.title = t; else planBtn.removeAttribute('title');
  };
  drawPlan();
  planBtn.addEventListener('click', async () => {
    const got = await pickPlan({plans, carriers: catalog.carriers || [], household, current: v});
    if (got) { v.plan = got.plan; v.patient = got.patient; v.planLabel = got.label; drawPlan(); }
  });

  // Care suggestions.
  const box = h('div', {class: 'suggest', role: 'listbox', hidden: true});
  let items = [], hot = -1;
  function choose(it) {
    v.specialty = ''; v.reason = ''; v.q = '';
    if (it.kind === 'specialty') v.specialty = it.id;
    else if (it.kind === 'reason') { v.reason = it.id; }
    else v.q = it.text;
    care.value = it.kind === 'query' ? it.text : it.label;
    box.hidden = true;
  }
  function suggest() {
    const t = norm(care.value);
    const sp = specialties.filter(s => !t || norm(s.label + ' ' + s.plural).includes(t)).slice(0, t ? 6 : 8);
    const rs = t ? reasons.filter(r => norm(r.label).includes(t)).slice(0, 6) : [];
    items = [];
    const nodes = [];
    if (sp.length) {
      nodes.push(h('div', {class: 'suggest-group'}, t ? 'Specialties' : 'Popular specialties'));
      for (const s of sp) items.push({kind: 'specialty', id: s.id, label: s.label, icon: s.icon, sub: s.provider_count ? s.provider_count + ' nearby' : ''});
    }
    const startReasons = items.length;
    for (const r of rs) items.push({kind: 'reason', id: r.id, label: r.label});
    if (t) items.push({kind: 'query', text: care.value.trim(), label: 'Clinicians or practices named “' + care.value.trim() + '”'});
    items.forEach((it, i) => {
      if (i === startReasons && rs.length) nodes.push(h('div', {class: 'suggest-group'}, 'Visit reasons'));
      if (it.kind === 'query') nodes.push(h('div', {class: 'suggest-group'}, 'Names'));
      nodes.push(h('button', {type: 'button', class: 'suggest-item' + (i === hot ? ' is-hot' : ''), role: 'option', onmousedown: ev => ev.preventDefault(),
        onclick: () => choose(it)}, it.kind === 'specialty' ? icon(specialtyIcon(it.icon || it.id), 'icon') : icon(it.kind === 'reason' ? 'spec-generic' : 'search', 'icon'),
      h('span', {}, it.label), it.sub ? h('span', {class: 'suggest-sub'}, it.sub) : null));
    });
    box.replaceChildren(...nodes);
    box.hidden = !items.length;
  }
  care.addEventListener('focus', () => { hot = -1; suggest(); });
  care.addEventListener('input', () => { v.specialty = ''; v.reason = ''; v.q = care.value.trim(); hot = -1; suggest(); });
  care.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 120));
  care.addEventListener('keydown', ev => {
    if (box.hidden && ev.key === 'ArrowDown') { suggest(); return; }
    if (ev.key === 'ArrowDown') { ev.preventDefault(); hot = Math.min(items.length - 1, hot + 1); suggest(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); hot = Math.max(0, hot - 1); suggest(); }
    else if (ev.key === 'Enter' && hot >= 0 && !box.hidden) { ev.preventDefault(); choose(items[hot]); }
    else if (ev.key === 'Escape') box.hidden = true;
  });

  const err = h('div', {class: 'sb-error', role: 'alert', hidden: true});
  where.addEventListener('input', () => { where.value = where.value.replace(/\D/g, '').slice(0, 5); err.hidden = true; });
  function submit(ev) {
    ev.preventDefault();
    const zip = where.value.trim();
    if (zip && !/^\d{5}$/.test(zip)) { err.textContent = 'Enter a 5-digit ZIP code.'; err.hidden = false; where.focus(); return; }
    // Free text that names a specialty or reason exactly searches by it.
    if (!v.specialty && !v.reason && care.value.trim()) {
      const t = norm(care.value);
      const s = specialties.find(x => norm(x.label) === t || norm(x.plural) === t);
      const r = reasons.find(x => norm(x.label) === t);
      if (s) { v.specialty = s.id; v.q = ''; } else if (r) { v.reason = r.id; v.q = ''; } else v.q = care.value.trim();
    }
    if (!care.value.trim()) { v.specialty = ''; v.reason = ''; v.q = ''; }
    navigate(searchHref({specialty: v.specialty, reason: v.reason, q: v.q, zip: zip || '', plan: v.plan, patient: v.patient, type: v.type}));
  }
  const go = h('button', {type: 'submit', class: 'sb-go', 'aria-label': 'Search'}, icon('search-white', 'icon'), h('span', {}, 'Search'));
  const form = h('form', {class: 'searchbar searchbar-' + variant + (variant === 'wide' ? ' searchbar-hero' : '') + ' ' + cls, role: 'search', onsubmit: submit},
    h('div', {class: 'sb-field sb-care'}, h('span', {class: 'sb-label'}, 'Care'), care, box),
    h('div', {class: 'sb-field sb-where'}, h('span', {class: 'sb-label'}, 'Where'), where, err),
    h('div', {class: 'sb-field sb-plan'}, h('span', {class: 'sb-label'}, 'Insurance'), planBtn),
    go);
  form.values = v;
  return form;
}
