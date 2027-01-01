// The Targets page's energy and macro targets (Ratios, Fixed Targets, Keto Calculator) and the energy used in a day.
import {h, icon, link, clear} from '../dom.js';
import {SET_BY} from '../meta.js';
import {num, grouped, dateMedium, dateDay, isDate} from '../format.js';
import {field, select, toast, askDiscard} from '../dialog.js';
import {pageForm} from '../typed.js';
import {setRow, linkButton, toggle, choice, reasonBox} from '../forms.js';
import {fieldProblem, changed} from '../form-problem.js';
import {KCAL, MACROS, macroLabel, carbsName, baselineName, signed, massText, planText, devicesText} from '../body-format.js';
import {openEnergyTarget} from '../dialogs/target.js';
import {openBaseline} from '../dialogs/energy-use.js';
import {groupText} from './targets-nutrients.js';

const MODES = [['percent', 'Ratios'], ['grams', 'Fixed Targets'], ['keto', 'Keto Calculator']];
const box = (...children) => h('div', {class: 'box box-narrow'}, children);
const plain = (x, digits = 1) => (x === null || x === undefined ? '' : String(Number(x.toFixed(digits))));

// Where the day's energy target comes from, in words.
function energySource({targets: t, goals}) {
  const e = t.energy;
  if (t.plan?.template_id && e.version_id === t.plan.template_id) return 'From ' + planText(t.plan);
  if (goals.goal && e.version_id === goals.goal.target_version_id) return 'Set by your weight goal';
  if (e.set_by === 'default') return 'Default for ' + groupText(t.defaults_source.group) + ', from the Dietary Guidelines';
  return e.set_by ? 'Set by ' + SET_BY[e.set_by].toLowerCase() : 'Nothing sets it yet';
}
// With “Exercise raises the target”, a day with logged exercise aims for more: the kcal it adds, or 0.
const raisedBy = o => (o.settings.energy.add_exercise && o.targets.energy.kcal ? o.expenditure.exercise || 0 : 0);
// How the target compares with the energy the person uses.
function breakdown(o) {
  const {targets: t, expenditure: x, goals} = o, kcal = t.energy.kcal, more = raisedBy(o), line = (label, value, cls) => h('div', {class: 'sum-line ' + (cls || '')}, h('dt', {}, label), h('dd', {}, value));
  if (x.bmr === null) return h('p', {class: 'box-text'}, 'Log a weight, and Morselog can compare this target with the energy you use in a day.');
  const kept = goals.maintenance_kcal, g = goals.goal;
  // The goal's own words while its energy still fits; after a change of weight or activity, the day it was worked out.
  const byGoal = g && t.energy.version_id === g.target_version_id && g.direction !== 'maintain', fits = byGoal && Math.abs(goals.suggested_kcal - kcal) < 20;
  const gap = !byGoal ? 'Difference in your target' : fits ? 'Weight goal, ' + g.direction + ' ' + massText(g.kg_per_week, o.profile.units, 2) + ' a week' : 'Weight goal, worked out on ' + dateDay(g.effective_from);
  return h('dl', {class: 'sum'}, line('Basal metabolic rate', grouped(x.bmr) + ' kcal'), line('Baseline activity, ' + baselineName(x.baseline_level).toLowerCase(), signed(x.baseline)),
    line('Keeps your weight', grouped(kept) + ' kcal', 'sum-total'), kcal === null ? null : line(gap, signed(Math.round(kcal - kept))),
    line(more ? 'Energy target before exercise' : 'Energy target', kcal === null ? 'Not set' : grouped(kcal) + ' kcal', 'sum-total'),
    more ? [line('Exercise logged that day', signed(more)), line('Energy target with that exercise', grouped(kcal + more) + ' kcal', 'sum-total')] : null);
}

const HELD = {energy: 'energy target', macros: 'macro targets', protein: 'protein limit', carbs: 'carbs limit', fat: 'fat limit'};
const heldNote = t => (t.held.length ? h('p', {class: 'banner banner-info'}, icon('professional', 'icon inline-icon'),
  'A professional’s ' + t.held.map(x => HELD[x]).join(' and ') + ' stays in effect here.') : null);

// ---- macro targets ----
function macroBox({o, date, form, refresh, query, setQuery}) {
  const {targets: t, settings, profile: p, goals} = o, m = t.macros, kcal = t.energy.kcal;
  const fromPlan = !!(m && t.plan?.template_id && m.version_id === t.plan.template_id);
  const shares = m && (m.mode === 'percent' ? m : kcal ? Object.fromEntries(MACROS.map(([id]) => [id, m.grams[id] * KCAL[id] / kcal * 100])) : null);
  let mode = MODES.some(x => x[0] === query.macro) ? query.macro : m ? m.mode : 'percent';
  const body = h('div', {class: 'macro-panel', role: 'tabpanel'});
  const segments = h('div', {class: 'segments', role: 'tablist', 'aria-label': 'Ways to set macros'}, MODES.map(([id, label]) =>
    h('button', {type: 'button', role: 'tab', class: 'seg', dataset: {mode: id}, onclick: async () => {
      if (id !== mode && work.changed().length && !await askDiscard()) return;
      mode = id; setQuery({macro: id}); draw(); work.settle(); changed(root);
    }}, label)));
  const root = box(segments, body), f = form(() => root, {explain: (e, name, a) => {
    const x = a.macros, sum = x && x.mode === 'percent' ? x.protein + x.carbs + x.fat : 100;
    return e.code === 'invalid_range' && Math.abs(sum - 100) > 0.5 ? 'The shares add up to ' + num(sum, 1) + '%. Change them so that together they make 100%.' : null;
  }}), reason = reasonBox(), problem = fieldProblem(f, () => root);

  // Sends {mode, protein, carbs, fat}; the target applies from the date the page shows.
  async function save(values) {
    const empty = MACROS.find(([id]) => values[id] === null);
    if (empty) return problem('Enter a number for each of the three macros.', body.querySelector('[data-macro="' + empty[0] + '"] input'));
    if (m && !fromPlan && m.mode === values.mode && MACROS.every(([id]) => m[id] === values[id])) return f.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'});
    await f.submit('targets.set', {effective_from: date, macros: values, ...reason.args()}, async () => { toast('Macro targets saved from ' + dateMedium(date)); await refresh('save-macros'); });
    reason.ask(f.code());
  }
  const saveRow = (label, values) => h('div', {class: 'box-actions'}, h('span', {class: 'muted'}, 'Applies from ' + dateMedium(date)),
    h('button', {type: 'button', class: 'btn btn-primary', dataset: {focus: 'save-macros'}, onclick: () => { const v = values(); if (v) save(v); }}, label));
  const row = (id, dot, cells) => h('div', {class: 'macro-row', dataset: {macro: id}}, h('span', {class: 'dot ' + dot}), h('strong', {}, macroLabel(id, settings)), cells);
  const total = (label, note) => { const value = h('span', {}); return {value, el: h('div', {class: 'macro-total'}, h('strong', {}, label, note ? h('span', {class: 'macro-note'}, note) : null), value)}; };

  // Ratios and Fixed Targets share the rows: an input for one measure, the other two worked out beside it.
  function numbers(percent) {
    const start = percent ? shares : m && m.grams, inputs = {}, side = {};
    const rows = MACROS.map(([id, label, dot]) => {
      inputs[id] = h('input', {type: 'number', step: 'any', min: '0', class: 'num-input', 'aria-label': label + (percent ? ', percent of energy' : ', grams'), value: start ? plain(start[id]) : '', oninput: sync});
      side[id] = [h('span', {class: 'macro-g'}), h('span', {class: 'macro-k'})];
      return row(id, dot, [side[id], h('span', {class: 'macro-share'}, inputs[id], h('span', {class: 'macro-unit'}, percent ? '%' : 'g'))]);
    });
    const sum = total(percent ? 'Shares add up to' : 'Energy from these macros'), target = total('Energy target', energySource(o));
    target.value.textContent = kcal ? grouped(kcal) + ' kcal' : 'Not set';
    const value = id => (inputs[id].value === '' ? null : Number(inputs[id].value));
    function sync() {
      const energy = id => (percent ? (kcal ? kcal * value(id) / 100 : null) : value(id) * KCAL[id]);
      for (const [id] of MACROS) {
        side[id][0].textContent = percent ? (energy(id) === null || value(id) === null ? '' : num(energy(id) / KCAL[id], 0) + ' g') : kcal && value(id) !== null ? num(energy(id) / kcal * 100, 0) + '%' : '';
        side[id][1].textContent = energy(id) === null || value(id) === null ? '' : grouped(energy(id)) + ' kcal';
      }
      const all = MACROS.reduce((a, [id]) => a + (percent ? value(id) : energy(id)), 0);
      sum.value.textContent = percent ? num(all, 1) + '%' : grouped(all) + ' kcal';
      sum.el.classList.toggle('is-off', percent && MACROS.every(([id]) => value(id) !== null) && Math.abs(all - 100) > 0.5);
    }
    const preset = percent ? select([['', 'Your own'], ...o.presets.map(x => [x.id, x.name + ' (' + x.protein + '/' + x.carbs + '/' + x.fat + ')'])],
      o.presets.find(x => start && MACROS.every(([id]) => x[id] === Number(plain(start[id]))))?.id || '', {'aria-label': 'Start from a common split'}) : null, about = h('p', {class: 'field-hint preset-about'});
    const tell = () => { about.textContent = o.presets.find(x => x.id === preset.value)?.about || (start ? 'Percent of energy for each macro.' : 'No split is saved yet. Until then each macro follows its own nutrient target below.'); };
    if (preset) {
      tell();
      preset.addEventListener('change', () => { const x = o.presets.find(y => y.id === preset.value); if (x) for (const [id] of MACROS) inputs[id].value = x[id]; tell(); sync(); });
    }
    sync();
    return [preset ? h('div', {class: 'preset-row'}, field('Start from', preset), about) : null, h('div', {class: 'box-inner macro-box'}, rows, sum.el, target.el),
      reason.el, f.el, saveRow(percent ? 'SAVE RATIOS' : 'SAVE FIXED TARGETS', () => ({mode: percent ? 'percent' : 'grams', ...Object.fromEntries(MACROS.map(([id]) => [id, value(id)]))}))];
  }

  // Keto split: a carbs limit, protein by lean mass, and fat for the rest of the energy.
  function keto() {
    const lean = p.lean_mass_kg;
    if (!lean || !kcal) return h('p', {class: 'box-text'}, lean ? 'Set an energy target first: fat fills what protein and carbs leave of it.' : 'Log a weight first: the protein here follows your lean mass.');
    const carbs = h('input', {type: 'number', step: 'any', min: '0', class: 'num-input', 'aria-label': carbsName(settings) + ' limit in grams', value: '25', oninput: sync});
    const level = select([['1.2', '1.2 g, light activity'], ['1.6', '1.6 g, regular exercise'], ['2', '2.0 g, strength training']], '1.6', {'aria-label': 'Protein for each kilogram of lean mass', onchange: sync});
    const out = Object.fromEntries(MACROS.map(([id]) => [id, {g: h('strong', {class: 'macro-k'}), share: h('span', {class: 'macro-share-text'})}]));
    let result = null, wrong = null;
    const why = h('p', {class: 'form-note'});
    function sync() {
      const c = Number(carbs.value), protein = Math.round(lean * Number(level.value)), fat = Math.floor((kcal - 4 * (c + protein)) / 9);
      wrong = carbs.value === '' ? 'Enter a carbs limit in grams.' : c < 0 ? 'The carbs limit cannot be below 0 g.'
        : fat > 0 ? null : 'Nothing is left for fat: ' + grouped(c, 1) + ' g of carbs and ' + protein + ' g of protein already give ' + grouped(4 * (c + protein)) + ' kcal, and the target is ' + grouped(kcal) + ' kcal. Lower the carbs or raise the energy target.';
      result = wrong ? null : {mode: 'grams', protein, carbs: c, fat};
      for (const [id] of MACROS) {
        out[id].g.textContent = result ? grouped(result[id], 1) + ' g' : '–';
        out[id].share.textContent = result ? num(result[id] * KCAL[id] / kcal * 100, 0) + '% of energy' : '';
      }
      why.textContent = result ? 'Protein: ' + massText(lean, p.units) + ' of lean mass (body fat ' + num(p.body_fat.pct, 1) + '%, ' + {entered: 'entered', reading: 'latest reading', estimated: 'estimated'}[p.body_fat.source] +
        ') × ' + level.value + ' g per kg. Fat fills the rest of ' + grouped(kcal) + ' kcal.' : wrong;
    }
    sync();
    return [h('p', {class: 'box-text'}, 'A ketogenic diet keeps carbs very low, usually 20 to 50 g a day, so that the body burns mostly fat. If you take medicine for diabetes or blood pressure, talk to your doctor before you start.'),
      h('div', {class: 'fd-form'}, field(carbsName(settings) + ' limit (g a day)', carbs), field('Protein per kg of lean mass', level)),
      h('div', {class: 'box-inner macro-box'}, MACROS.map(([id, , dot]) => row(id, dot, [out[id].share, out[id].g]))), why, reason.el, f.el,
      saveRow('USE THIS SPLIT', () => { if (!result) { why.textContent = ''; problem(wrong, carbs, 'invalid_range'); } return result; })];
  }

  function draw() {
    for (const b of segments.children) b.setAttribute('aria-selected', String(b.dataset.mode === mode));
    const text = {percent: ['Macro Ratios', 'Each macro is a share of the energy target, so the grams follow when the target changes.'],
      grams: ['Fixed Targets', 'Each macro is a number of grams and stays the same when the energy target changes.'], keto: ['Keto Calculator', '']}[mode];
    body.replaceChildren(...[h('p', {class: 'box-title'}, text[0]), text[1] ? h('p', {class: 'box-text'}, text[1]) : null,
      fromPlan ? [h('p', {class: 'banner banner-info'}, h('span', {}, 'On this day the macros come from ' + planText(t.plan) + ' (' + MACROS.map(([id, label]) => label.toLowerCase() + ' ' + num(m.grams[id], 0) + ' g').join(', ') +
        '). What you save here applies to days without a template. ', link('/more/macros', {}, 'Open the Macro Scheduler')))] : null,
      heldNote(t), mode === 'keto' ? keto() : numbers(mode === 'percent')].flat(Infinity).filter(Boolean));
  }
  draw();
  const work = pageForm('macros', root);
  return root;
}

const NET_PARTS = [['fiber', 'Fiber'], ['sugar_alcohol', 'Sugar alcohol'], ['allulose', 'Allulose'], ['fructose', 'Fructose']];
export function energyCard(page) {
  const {o, date, form, refresh} = page, {targets: t, settings} = o, without = settings.net_carbs_without, kcal = t.energy.kcal, raised = raisedBy(o), edit = () => openEnergyTarget({t, date, refresh});
  const more = h('div', {class: 'breakdown', id: 'breakdown', hidden: true}, breakdown(o));
  const show = h('button', {type: 'button', class: 'link-btn', 'aria-expanded': 'false', 'aria-controls': 'breakdown', onclick: () => {
    more.hidden = !more.hidden;
    show.setAttribute('aria-expanded', String(!more.hidden));
    show.textContent = more.hidden ? 'SEE HOW IT ADDS UP' : 'HIDE THE SUM';
  }}, 'SEE HOW IT ADDS UP');
  const advanced = h('details', {class: 'advanced'}, h('summary', {}, icon('settings', 'icon inline-icon'), 'Advanced Settings'));
  const f = form(() => advanced), save = (args, key, text) => f.submit('settings.update', args, async () => { toast(text); page.setQuery({advanced: '1'}); await refresh(key); });
  advanced.open = page.query.advanced === '1';
  advanced.addEventListener('toggle', () => page.setQuery({advanced: advanced.open ? '1' : ''}));
  advanced.append(
    setRow('carbs', 'Which carbs count', 'Net carbs are total carbs without what is ticked below.', choice({name: 'carbs', label: 'Which carbs count', value: settings.carbs,
      options: [['net', 'Net carbs'], ['total', 'Total carbs']], save: v => save({carbs: v}, 'carbs-' + v, v === 'net' ? 'The macro target now counts net carbs' : 'The macro target now counts total carbs')})),
    setRow('net_carbs_without', 'Net carbs leave out', 'Few foods report allulose. Fructose is also part of the sugars in fruit.', h('div', {class: 'choices', role: 'group', 'aria-label': 'Net carbs leave out'}, NET_PARTS.map(([id, label]) =>
      h('label', {class: 'choice'}, h('input', {type: 'checkbox', checked: without.includes(id), onchange: ev => save({net_carbs_without: NET_PARTS.map(x => x[0]).filter(x => (x === id ? ev.target.checked : without.includes(x)))}, 'net-' + id, 'Net carbs now ' + (ev.target.checked ? 'leave out ' : 'count ') + label.toLowerCase()), id: 'net-' + id}), label)))),
    setRow('add_exercise', 'Exercise raises the target', 'Energy burned in logged exercise is added to that day’s energy target.', toggle({label: 'Exercise raises the target', id: 'add-exercise', checked: settings.energy.add_exercise,
      save: on => save({energy: {add_exercise: on}}, 'add-exercise', on ? 'Exercise now raises the energy target' : 'Exercise no longer changes the energy target')})),
    f.el, link('/more/macros', {class: 'link-btn'}, 'DIFFERENT TARGETS FOR DIFFERENT WEEKDAYS'));
  return h('section', {class: 'macro-card card targets-card'},
    h('div', {class: 'card-head'}, h('div', {}, h('h2', {class: 'card-title card-title-lg'}, 'Energy and Macros'),
      h('p', {class: 'card-desc'}, 'How much to eat in a day, and how the three macros share it.')),
    h('button', {type: 'button', class: 'btn', onclick: edit}, icon('edit', 'icon inline-icon'), 'Edit')),
    h('h3', {class: 'sub-title'}, 'Energy Target'),
    box(h('div', {class: 'box-inner energy-box'}, h('strong', {}, 'Energy Target'), h('span', {class: 'energy-value'}, kcal ? grouped(kcal) + ' kcal' + (raised ? ' before exercise' : '') : 'Not set'),
      h('span', {class: 'muted'}, energySource(o)), raised ? h('span', {class: 'energy-raised'}, 'With the exercise logged ' + (isDate(page.query.date) ? 'that day' : 'today') + ': ', h('strong', {}, grouped(kcal + raised) + ' kcal')) : null), more, t.held.includes('energy') ? heldNote({held: ['energy']}) : null,
    h('div', {class: 'box-links'}, show, linkButton('CHANGE ENERGY TARGET', edit))),
    h('h3', {class: 'sub-title'}, 'Macro Targets'), macroBox(page), advanced);
}

// ---- energy used in a day ----
export function expenditureCard({o, date, form, refresh}) {
  const {expenditure: x, settings: {energy: s}, profile: p} = o, today = !isDate(new URLSearchParams(location.search).get('date'));
  const card = h('section', {class: 'expenditure-card card targets-card'}), f = form(() => card);
  const save = (energy, key, text) => f.submit('settings.update', {energy}, async () => { toast(text); await refresh(key); });
  const custom = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Your BMR in kcal', value: String(s.bmr_kcal ?? x.bmr ?? '')});
  const own = h('form', {class: 'inline-form', hidden: s.bmr_kcal === null, onsubmit: ev => {
    ev.preventDefault();
    if (custom.value === '') return f.error({code: 'required', message: 'Enter your BMR in kcal.'});
    return save({bmr_kcal: Number(custom.value)}, 'bmr-own', 'Your BMR is saved');
  }}, custom, h('span', {}, 'kcal'), h('button', {type: 'submit', class: 'btn btn-small'}, 'SAVE BMR'));
  // "Your own" only opens the number; the setting changes when it is saved.
  const source = choice({name: 'bmr', label: 'BMR', value: s.bmr_kcal === null ? 'formula' : 'own', options: [['formula', 'Worked out'], ['own', 'Your own']], save: v => {
    own.hidden = v !== 'own';
    if (v === 'own') { setTimeout(() => custom.focus()); return true; }
    return s.bmr_kcal === null ? true : save({bmr_kcal: null}, 'bmr-formula', 'BMR is worked out from your profile again');
  }});
  pageForm('bmr', own);
  const part = (cls, name, text) => h('li', {class: 'use-part ' + cls}, h('strong', {}, name), h('span', {}, text));
  const kcal = v => grouped(v) + ' kcal';
  clear(card, h('h2', {class: 'card-title card-title-lg'}, 'Energy You Use'),
    h('p', {class: 'card-desc'}, 'Choose how Morselog works out the energy your body uses in a day.'),
    setRow('baseline', 'Baseline Activity', 'Everyday movement apart from the exercise you log, as a share of your BMR.',
      h('span', {class: 'set-value'}, h('strong', {}, baselineName(x.baseline_level)), x.baseline === null ? '' : ' · ' + kcal(x.baseline)),
      linkButton('UPDATE', () => openBaseline({o, refresh}), 'Update baseline activity')),
    setRow('bmr', 'BMR (Basal Metabolic Rate)', 'What your body uses at complete rest. Morselog works it out from sex, age, height and weight with the Mifflin-St Jeor equation (1990).',
      h('strong', {class: 'set-value'}, x.bmr === null ? 'Needs a weight' : kcal(x.bmr)), source, own),
    setRow('tef', 'Digesting Food (TEF)', 'Digesting a meal takes about a tenth of its energy. Turn this on to add it to the energy you use.',
      toggle({label: 'Count the energy of digestion', id: 'tef', checked: s.tef, save: on => save({tef: on}, 'tef', on ? 'The energy of digestion is now counted' : 'The energy of digestion is no longer counted')})),
    f.el, h('h3', {class: 'sub-title'}, today ? 'Today So Far' : dateMedium(date)),
    x.bmr === null ? box(h('p', {class: 'box-text'}, 'Log a weight in the card above to see the energy you use.'))
      : h('div', {class: 'use-box'}, h('div', {class: 'use-total'}, h('span', {}, 'Energy used'), h('strong', {}, kcal(x.total))),
        h('ul', {class: 'use-parts'}, part('use-bmr', 'BMR (Basal Metabolic Rate)', kcal(x.bmr)), part('use-baseline', 'Baseline Activity', kcal(x.baseline)),
          part('use-tracker', 'Activity Tracker', h('span', {}, 'No energy comes from a tracker. ' + devicesText(o.devices) + ' ', link('/more/devices', {}, 'See devices'))),
          part('use-exercise', 'Exercise', x.exercise ? kcal(x.exercise) : 'None logged'), s.tef ? part('use-tef', 'Digesting Food', kcal(x.tef)) : null)),
    p.weight ? h('p', {class: 'form-note'}, 'Uses your weight of ' + massText(p.weight.kg, p.units) + ' from ' + dateMedium(p.weight.date) + '.') : null);
  return card;
}
