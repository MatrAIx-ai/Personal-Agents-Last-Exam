// Add Exercise, in two steps, and Edit Exercise.
// Step 1, the picker: a search box with a heading filter, the tabs "All activities" (the 22 headings of the Compendium, then the
// activities of the chosen one or of the search) and "Recently used" (from one morselog.exercise.list read of the 92 days up
// to the day), and a "Custom exercise" action. Step 2, the form: minutes, day and the energy burned, worked out while the person
// types as MET x body weight x hours, the same rule the App applies, or entered by hand. The step, tab, search and heading are
// kept in the page query (?add=exercise&tab=recent&q=…&heading=…&code=…), so a reload reopens the same step.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, confirm} from '../dialog.js';
import {setQuery} from '../router.js';
import {errorText} from '../meta.js';
import {fromKg, massDigits} from '../body-format.js';
import {num, grouped, dateMedium, dateDay, addDays, isDate} from '../format.js';

const DAYS = 92, SHOWN = 200, QUICK = [15, 30, 45, 60, 90];
const TABS = [['all', 'All activities'], ['recent', 'Recently used']];
export const exerciseIcon = e => (e.category ? 'ex-' + e.category : 'tool-exercise');
export const burnText = kcal => (kcal === null || kcal === undefined ? 'burn unknown' : grouped(kcal) + ' kcal');
const metText = met => num(met, 1) + ' MET';
// The App's message names the exact rule that was broken; a completed day has its text in meta.js.
const explain = e => (['stale_version', 'day_completed', 'not_found'].includes(e.code) || /inputSchema/.test(e.message || '') ? null : e.message);

export function openExercise({date, entry = null, refresh, tab, query = '', heading, code, syncUrl = true}) {
  if (document.querySelector('dialog.modal-exercise')) return null;
  const editing = !!entry;
  const m = modal({title: editing ? 'Edit Exercise' : 'Add Exercise', cls: 'modal-exercise', subtitle: dateMedium(date)});
  // chosen: {code, name, category, met} for an activity, {name} for a custom exercise, null while picking.
  const state = {tab: tab === 'recent' ? 'recent' : 'all', query: String(query || '').trim(), heading: heading || '', chosen: null, recent: null, headings: [], weight: null, unit: 'kg'};
  const w = writer(m, {explain, reload: async () => { await refresh(); await readWeight(day.value); }});
  let asked = 0;

  // ---- step 1: the picker ----
  const search = h('input', {type: 'search', class: 'search-input', placeholder: 'Find an activity…', 'aria-label': 'Search activities', value: state.query, autocomplete: 'off'});
  const headingSel = h('select', {class: 'ex-heading', 'aria-label': 'Heading'}, h('option', {value: ''}, 'Every heading'));
  const tabs = h('div', {class: 'tabs', role: 'tablist', 'aria-label': 'Activities'}, TABS.map(([id, label]) =>
    h('button', {type: 'button', role: 'tab', class: 'tab', id: 'ex-tab-' + id, dataset: {tab: id}, 'aria-controls': 'ex-panel', onclick: () => { state.tab = id; remember(); list(); }}, label)));
  const panel = h('div', {class: 'ex-panel', id: 'ex-panel', role: 'tabpanel'});
  const picker = h('div', {class: 'ex-picker'},
    h('div', {class: 'ex-search'}, h('div', {class: 'search-box'}, icon('search', 'icon search-icon'), search), headingSel),
    h('div', {class: 'ex-tabrow'}, tabs, h('button', {type: 'button', class: 'link-btn', onclick: () => choose({name: ''})}, icon('plus', 'icon inline-icon'), 'CUSTOM EXERCISE')), panel);
  let timer;
  search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(searched, 250); });
  search.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && search.value) { ev.preventDefault(); search.value = ''; searched(); }
    if (ev.key === 'Enter') { ev.preventDefault(); clearTimeout(timer); const same = state.query === search.value.trim(), first = panel.querySelector('.ex-row[data-code]'); if (same && first) first.click(); else searched(); }
  });
  headingSel.addEventListener('change', () => { state.heading = headingSel.value; state.tab = 'all'; remember(); list(); });
  function searched() {
    if (state.query === search.value.trim()) return;
    state.query = search.value.trim();
    remember();
    list();
  }

  const message = (text, action) => h('div', {class: 'measure-empty'}, h('p', {class: 'detail-empty'}, text), action || null);
  const failed = e => clear(panel, h('p', {class: 'inline-error measure-empty', dataset: {code: e.code || 'error'}}, errorText(e)));
  const row = (iconName, name, detail, onclick, dataset) => h('li', {}, h('button', {type: 'button', class: 'measure-row ex-row', dataset, onclick},
    icon(iconName, 'measure-icon'), h('span', {class: 'measure-text'}, h('span', {class: 'measure-name'}, name), h('span', {class: 'measure-detail'}, detail)), icon('chevron-right', 'icon measure-go')));

  async function list() {
    const my = ++asked;
    for (const t of tabs.children) t.setAttribute('aria-selected', String(t.dataset.tab === state.tab));
    panel.setAttribute('aria-labelledby', 'ex-tab-' + state.tab);
    if (state.tab === 'recent') { drawRecent(); return; }
    const browsing = !state.query && !state.heading;
    if (browsing && state.headings.length) { drawHeadings(); return; }
    clear(panel, message('Loading activities…'));
    let r;
    try {
      r = await read('exercise.search', {date: day.value, limit: browsing ? 1 : SHOWN, ...(state.query ? {query: state.query} : {}), ...(state.heading ? {category: state.heading} : {})});
    } catch (e) { if (my === asked && m.open) failed(e); return; }
    learn(r);
    if (my !== asked || !m.open) return;
    if (browsing) { drawHeadings(); return; }
    const all = state.heading ? h('button', {type: 'button', class: 'link-btn ex-all', onclick: () => { state.heading = ''; headingSel.value = ''; remember(); list(); }},
      icon('chevron-left', 'icon inline-icon'), 'Every heading') : null;
    clear(panel, all, r.activities.length ? h('ul', {class: 'measure-list'}, r.activities.map(a => row(exerciseIcon(a), a.name,
      metText(a.met) + (state.weight ? ' · ' + burnText(a.met * state.weight / 2) + ' in 30 min' : ''), () => choose(a), {code: a.code})))
      : message('No activity matches “' + state.query + '”' + (state.heading ? ' under this heading.' : '.'), h('button', {type: 'button', class: 'btn btn-small', onclick: () => choose({name: state.query})}, 'Add it as a custom exercise')),
    r.total > r.activities.length ? h('p', {class: 'results-status'}, 'Showing the first ' + r.activities.length + ' of ' + r.total + '. Add a word to narrow the list.') : null);
    panel.scrollTop = 0;
  }
  function drawHeadings() {
    clear(panel, h('ul', {class: 'measure-list ex-headings'}, state.headings.map(c => row('ex-' + c.id, c.name, c.activities + ' activities', () => {
      state.heading = c.id; headingSel.value = c.id; remember(); list();
    }, {heading: c.id}))));
  }
  function learn(r) {
    state.weight = r.weight_kg;
    state.unit = r.weight_unit;
    if (state.headings.length) return;
    state.headings = r.categories;
    headingSel.append(...r.categories.map(c => h('option', {value: c.id}, c.name)));
    headingSel.value = state.heading;
  }
  const sameKind = (a, b) => (a.code ? a.code === b.code : !b.code && a.name === b.name);
  function drawRecent() {
    if (!state.recent) { clear(panel, message('Loading recent exercise…')); return; }
    if (state.recent instanceof Error) { failed(state.recent); return; }
    const latest = state.recent.filter((e, i, all) => all.findIndex(x => sameKind(e, x)) === i), words = state.query.toLowerCase().split(/\s+/).filter(Boolean);
    const found = latest.filter(e => (!state.heading || e.category === state.heading) && words.every(x => e.name.toLowerCase().includes(x)));
    clear(panel, found.length ? h('ul', {class: 'measure-list'}, found.map(e => row(exerciseIcon(e), e.name, num(e.minutes) + ' min · ' + burnText(e.kcal) + ' · ' + dateDay(e.date), () => choose(e, e), {code: e.code || 'custom'})))
      : message(latest.length ? 'Nothing used recently matches.' : 'No exercise in the ' + DAYS + ' days up to this day.', h('button', {type: 'button', class: 'btn btn-small', onclick: () => { state.tab = 'all'; remember(); list(); }}, 'Show all activities')));
  }

  // ---- step 2: the form ----
  const day = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Date', value: editing ? entry.date : date});
  const name = h('input', {type: 'text', class: 'text-input', 'aria-label': 'Name', maxlength: '200'});
  const minutes = h('input', {type: 'number', class: 'num-input', 'aria-label': 'Minutes', min: '1', max: '600', step: '1'});
  const own = h('input', {type: 'checkbox'}), kcal = h('input', {type: 'number', class: 'num-input', 'aria-label': 'Energy burned, kcal', min: '0', max: '10000', step: 'any'});
  const burn = h('div', {class: 'ex-burn', role: 'status'}), form = h('div', {class: 'ex-form'});
  const source = h('p', {class: 'fd-src'}), pastBox = h('div', {class: 'ex-past'});
  const back = h('button', {type: 'button', class: 'link-btn ex-back', onclick: () => toPicker()}, icon('chevron-left', 'icon inline-icon'), 'Back');
  const formStep = h('div', {class: 'ex-step'}, editing ? null : back, form, pastBox);
  minutes.addEventListener('input', () => drawBurn());
  own.addEventListener('change', () => { if (own.checked && kcal.value === '') kcal.value = String(Math.round(computed() || 0) || ''); drawBurn(); if (own.checked) kcal.focus(); });
  day.addEventListener('change', async () => { if (isDate(day.value)) { await readWeight(day.value).catch(e => m.error(e)); drawBurn(); } });

  async function readWeight(on) { learn(await read('exercise.search', {date: on, limit: 1})); drawBurn(); }
  const computed = () => (state.chosen && state.chosen.met && state.weight && Number(minutes.value) > 0 ? state.chosen.met * state.weight * Number(minutes.value) / 60 : null);
  function drawBurn() {
    const a = state.chosen;
    if (!a) return;
    if (!a.code) own.checked = true;
    kcalField.hidden = !own.checked;
    const value = computed();
    if (!a.code) { clear(burn, h('span', {class: 'muted'}, 'Morselog has no MET value for your own exercise, so enter the energy yourself, for example from a machine or a watch.')); return; }
    clear(burn, h('span', {class: 'ex-burn-label'}, own.checked ? 'Estimate, for comparison' : 'Energy burned'),
      h('strong', {class: 'ex-burn-value'}, value === null ? '–' : grouped(value) + ' kcal'),
      h('span', {class: 'muted'}, state.weight === null ? 'There is no weight on or before this day, so enter the energy yourself or add a weight first.'
        : metText(a.met) + ' · ' + num(fromKg(state.weight, state.unit), massDigits(state.unit)) + ' ' + state.unit + ' · ' + num(Number(minutes.value) || 0) + ' minutes'));
  }
  const kcalField = field('Energy burned (kcal)', kcal);
  // What later reads bring to the open form: the heading's name and the last times this exercise was logged.
  function drawExtras() {
    const a = state.chosen, kind = state.headings.find(c => c.id === a.category), past = Array.isArray(state.recent) ? state.recent.filter(e => sameKind(a, e)).slice(0, 5) : [];
    source.textContent = a.code ? (kind ? kind.name + ' · ' : '') + metText(a.met) : '';
    clear(pastBox, past.length ? [h('h4', {class: 'mini-title'}, 'Last times'), h('ul', {class: 'ex-past-list'}, past.map(e =>
      h('li', {}, h('span', {class: 'muted'}, dateMedium(e.date)), h('span', {}, num(e.minutes) + ' min'), h('strong', {}, burnText(e.kcal)))))] : null);
    drawBurn();
  }

  function drawForm() {
    const a = state.chosen;
    clear(form,
      h('div', {class: 'ex-kind'}, icon(exerciseIcon(a), 'food-icon-lg'), h('div', {}, h('h3', {class: 'fd-name'}, a.code ? a.name : 'Custom exercise'), source)),
      a.code ? null : h('div', {class: 'fd-form'}, h('div', {class: 'wide'}, field('Name', name))),
      h('div', {class: 'fd-form'}, field('Minutes', minutes), h('div', {class: 'chips', role: 'group', 'aria-label': 'Common lengths'}, QUICK.map(q =>
        h('button', {type: 'button', class: 'chip', onclick: () => { minutes.value = String(q); minutes.dispatchEvent(new Event('input', {bubbles: true})); }}, String(q))))),
      h('div', {class: 'fd-form'}, field('Date', day)),
      burn,
      a.code ? h('label', {class: 'check-row'}, own, h('span', {}, 'I know the energy burned')) : null,
      h('div', {class: 'fd-form'}, kcalField),
      a.code ? h('p', {class: 'form-note'}, 'Activity and MET value: 2024 Adult Compendium of Physical Activities, code ' + a.code + '. The burn is an estimate for an average adult.') : null);
    drawExtras();
  }

  // ---- steps, the query and the buttons ----
  const save = h('button', {type: 'button', class: 'btn btn-primary', onclick: () => submit()}, editing ? 'SAVE' : 'ADD TO DIARY');
  function remember() {
    if (editing || !syncUrl) return;
    setQuery({add: 'exercise', tab: state.tab === 'recent' ? 'recent' : '', q: state.query, heading: state.heading, code: state.chosen ? state.chosen.code || '' : ''});
  }
  function show() {
    const picking = !state.chosen;
    picker.hidden = !picking;
    formStep.hidden = picking;
    m.el.dataset.step = picking ? 'picker' : 'form';
    save.hidden = picking;
    remember();
  }
  // `last` is an earlier entry whose length (and entered energy) fills the form.
  function choose(a, last) {
    state.chosen = a.code ? {code: a.code, name: a.name, category: a.category, met: a.met} : {name: a.name, category: null};
    m.clearError();
    name.value = a.code ? '' : a.name;
    minutes.value = last ? String(last.minutes) : '30';
    own.checked = !!last && last.entered_kcal;
    kcal.value = own.checked ? String(last.kcal) : '';
    show();
    drawForm();
    if (!a.code && !a.name) name.focus(); else { minutes.focus(); minutes.select(); }
  }
  function toPicker() {
    state.chosen = null;
    m.clearError(); m.clearConflict();
    show();
    list();
    search.focus();
  }

  async function submit() {
    const a = state.chosen, length = Number(minutes.value), energy = kcal.value === '' ? null : Number(kcal.value);
    const missing = (text, el) => { m.error({message: text}); el.focus(); };
    if (!a.code && !name.value.trim()) return missing('Give the exercise a name.', name);
    if (!(length > 0)) return missing('Enter how many minutes it lasted.', minutes);
    if (!isDate(day.value)) return missing('Choose a day.', day);
    if (own.checked && energy === null) return missing('Enter the energy burned, in kcal.', kcal);
    const done = verb => async r => { m.close(); toast(verb + ' ' + r.exercise.name + ': ' + num(r.exercise.minutes) + ' min, ' + burnText(r.exercise.kcal)); await refresh(); };
    if (!editing) {
      return w.submit('exercise.add', {date: day.value, minutes: length, ...(a.code ? {code: a.code} : {name: name.value.trim()}), ...(own.checked ? {kcal: energy} : {})}, done('Added'));
    }
    const args = {...(day.value !== entry.date ? {date: day.value} : {}), ...(length !== entry.minutes ? {minutes: length} : {}), ...(!a.code && name.value.trim() !== entry.name ? {name: name.value.trim()} : {})};
    if (own.checked ? !entry.entered_kcal || energy !== entry.kcal : entry.entered_kcal) args.kcal = own.checked ? energy : null;
    if (!Object.keys(args).length) { m.error({message: 'Nothing changed, so there is nothing to save.'}); return null; }
    return w.submit('exercise.update', {exercise_id: entry.id, ...args}, done('Saved'));
  }

  m.body.append(editing ? null : picker, formStep);
  m.foot.append(editing ? h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: async () => {
    if (!await confirm({title: 'Delete this exercise?', text: entry.name + ', ' + num(entry.minutes) + ' min on ' + dateMedium(entry.date) + ', will be removed.', yes: 'Delete', danger: true})) return;
    await w.submit('exercise.delete', {exercise_id: entry.id}, async () => { m.close(); toast('Exercise deleted'); await refresh(); });
  }}, icon('trash', 'icon inline-icon'), 'DELETE') : null, h('span', {class: 'spacer'}), h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), save);
  if (!editing && syncUrl) m.onclose = () => setQuery({});

  if (editing) {
    choose(entry, entry);
    readWeight(entry.date).then(drawExtras, e => m.error(e));
    return m;
  }
  show();
  search.focus();
  // The first read brings the headings and the weight; one more serves "Recently used" and the form's last times.
  if (code) read('exercise.search', {date, query: code, limit: 1}).then(r => { learn(r); if (m.open && r.activities.length) choose(r.activities[0]); else list(); }, failed);
  else list();
  read('exercise.list', {from: addDays(date, -(DAYS - 1)), to: date}).then(r => { state.recent = r.exercise.reverse(); }, e => { state.recent = e; })
    .then(() => { if (!m.open) return; if (state.chosen) drawExtras(); else if (state.tab === 'recent') drawRecent(); });
  return m;
}
