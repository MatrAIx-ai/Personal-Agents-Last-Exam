// Targets and Profile (/targets[?date=YYYY-MM-DD][&tab=…]): energy and macro targets, body measurements with the
// weight trend, the read-only profile the defaults are chosen by, where the defaults come from, the nutrient targets
// table (minimum, maximum, who set it) and the dated version history. Reads morselog.targets.get (with the profile),
// targets.history and biometrics.list.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {lineChart} from '../charts.js';
import {NUTRIENT_GROUPS, SET_BY, nutrientName, LATER} from '../meta.js';
import {num, grouped, dateMedium, dateDay, addDays, isDate, instant} from '../format.js';
import {openNutrientTarget, openEnergyTarget} from '../dialogs/target.js';
import {openBiometric} from '../dialogs/biometric.js';

const TAB_ORDER = ['general', 'vitamins', 'minerals', 'carbohydrates', 'lipids', 'protein'];
const KCAL = {protein: 4, carbs: 4, fat: 9};
const MACRO = [['protein', 'Protein', 'dot-blue'], ['carbs', 'Carbs', 'dot-teal'], ['fat', 'Fat', 'dot-pink']];

function setByBadge(by, override) {
  if (!by) return h('span', {class: 'badge badge-muted'}, 'Not set');
  return h('span', {class: 'setby setby-' + by}, by === 'professional' ? icon('professional', 'icon tiny-icon') : null, SET_BY[by],
    override ? h('span', {class: 'badge badge-override', title: 'Saved with an override reason'}, 'override') : null);
}

// DRI group ids: "female-31-50", "male-71-plus", "pregnancy-19-30-t2", "lactation-31-50-0-6m".
function groupText(id) {
  const m = /^(female|male|pregnancy|lactation)-(\d+)-(\d+|plus)(?:-(t\d|[\d-]+m))?$/.exec(id || '');
  if (!m) return 'your profile';
  const ages = 'aged ' + m[2] + (m[3] === 'plus' ? '+' : '–' + m[3]);
  if (m[1] === 'female') return 'women ' + ages;
  if (m[1] === 'male') return 'men ' + ages;
  if (m[1] === 'pregnancy') return 'pregnancy, ' + ages + (m[4] ? ', trimester ' + m[4].slice(1) : '');
  return 'breastfeeding, ' + ages + (m[4] ? ', ' + m[4].replace(/-(\d+)m$/, '–$1 months') : '');
}

// The profile as morselog.targets.get reports it. Only the fields the App returns are shown.
const SEX = {female: 'Female', male: 'Male'};
const words = x => String(x).replace(/[_-]+/g, ' ').replace(/^./, c => c.toLocaleUpperCase('en-US'));
const LIFE_STAGE = {pregnancy: 'Pregnant', pregnant: 'Pregnant', lactation: 'Breastfeeding', breastfeeding: 'Breastfeeding'};
function lifeStageText(ls) {
  const one = x => typeof x === 'string' ? x : x && typeof x === 'object' ? x.kind || x.stage || null : null;
  const list = (Array.isArray(ls) ? ls : [ls]).filter(x => one(x) && one(x) !== 'general');
  if (!list.length) return null;
  const x = list[list.length - 1], kind = one(x), o = x && typeof x === 'object' ? x : {};
  const detail = typeof o.trimester === 'number' ? ', trimester ' + o.trimester
    : typeof o.postpartum_months === 'number' ? ', ' + o.postpartum_months + (o.postpartum_months === 1 ? ' month' : ' months') + ' after birth' : '';
  const since = isDate(o.from) ? ' since ' + dateDay(o.from) + (isDate(o.to) ? ', until ' + dateDay(o.to) : '') : '';
  return (LIFE_STAGE[kind] || words(kind)) + detail + since;
}
function profileRows(p) {
  const has = k => p[k] !== undefined && p[k] !== null && p[k] !== '';
  const rows = [];
  if (has('display_name')) rows.push(['name', 'Name', p.display_name]);
  if (has('sex')) rows.push(['sex', 'Sex', SEX[p.sex] || words(p.sex)]);
  if (has('birth_date') || has('age')) {
    const born = has('birth_date') && isDate(p.birth_date) ? dateDay(p.birth_date) : null;
    rows.push(['age', has('age') ? 'Age' : 'Birth date', has('age') ? p.age + ' years' + (born ? ' (born ' + born + ')' : '') : born]);
  }
  if (has('height_cm')) {
    const inches = Math.round(p.height_cm / 2.54);
    rows.push(['height', 'Height', num(p.height_cm, 1) + ' cm (' + Math.floor(inches / 12) + ' ft ' + (inches % 12) + ' in)']);
  }
  if (has('activity_level')) rows.push(['activity', 'Activity level', words(p.activity_level)]);
  if (has('weight_kg')) rows.push(['weight', 'Weight', num(p.weight_kg, 1) + ' kg, the latest reading']);
  const stage = has('life_stage') ? lifeStageText(p.life_stage) : null;
  if (stage) rows.push(['life-stage', 'Life stage', stage]);
  if (has('timezone')) rows.push(['timezone', 'Time zone', p.timezone.replace(/_/g, ' ')]);
  return rows;
}

function changeLines(v) {
  const out = [];
  if (v.energy) out.push('Energy ' + grouped(v.energy.kcal) + ' kcal');
  if (v.macros) out.push('Macros ' + (v.macros.mode === 'percent' ? v.macros.protein + '% protein, ' + v.macros.carbs + '% carbs, ' + v.macros.fat + '% fat'
    : v.macros.protein + ' g protein, ' + v.macros.carbs + ' g carbs, ' + v.macros.fat + ' g fat'));
  for (const [id, row] of Object.entries(v.nutrients || {})) {
    for (const side of ['minimum', 'maximum']) {
      if (!Object.hasOwn(row, side)) continue;
      out.push(nutrientName(id) + ' ' + side + ' ' + (row[side] === null ? 'cleared' : grouped(row[side], 1)) + (row.override ? ' (override)' : ''));
    }
  }
  return out;
}

export async function targetsPage(ctx) {
  const asked = ctx.query.get('date');
  const t = await read('targets.get', isDate(asked) ? {date: asked} : {});
  ctx.setAccount(t.profile);
  if (!isDate(asked)) ctx.setToday(t.date);
  const date = t.date;
  const [hist, weights] = [await read('targets.history', {}), await read('biometrics.list', {from: addDays(date, -89), to: date, kind: 'weight'})];
  const refresh = () => ctx.refresh();
  const tab = TAB_ORDER.includes(ctx.query.get('tab')) ? ctx.query.get('tab') : 'general';

  // ---- macro and energy ----
  const mac = t.macros, kcal = t.energy.kcal;
  const showMode = ctx.query.get('macro') === 'grams' || ctx.query.get('macro') === 'percent' ? ctx.query.get('macro') : (mac ? mac.mode : 'percent');
  const macroRows = MACRO.map(([id, label, dot]) => {
    const g = mac ? mac.grams[id] : null, k = g === null || g === undefined ? null : g * KCAL[id];
    const share = k !== null && kcal ? Math.round(k / kcal * 100) : null;
    return h('div', {class: 'macro-row'}, h('span', {class: 'dot ' + dot}), h('strong', {}, label),
      h('span', {class: 'macro-g'}, g === null || g === undefined ? 'not set' : num(g, 0) + ' g'),
      h('span', {class: 'macro-k'}, k === null ? '' : grouped(k) + ' kcal'),
      h('span', {class: 'macro-share'}, showMode === 'percent' ? (share === null ? '–' : share + ' %') : (g === null || g === undefined ? '–' : num(g, 0) + ' g')));
  });
  const totalShare = mac ? MACRO.reduce((a, [id]) => a + (mac.grams[id] || 0) * KCAL[id], 0) : 0;
  const modeTab = (id, label) => h('button', {type: 'button', role: 'tab', class: 'seg', 'aria-selected': String(showMode === id),
    onclick: () => ctx.navigate(location.pathname + '?' + new URLSearchParams({...(isDate(asked) ? {date: asked} : {}), tab, macro: id}))}, label);
  const macroCard = h('section', {class: 'macro-card card targets-card'},
    h('div', {class: 'card-head'}, h('div', {}, h('h2', {class: 'card-title card-title-lg'}, 'Macro & Energy Targets'),
      h('p', {class: 'card-desc'}, 'Targets for protein, carbs, fat and energy.')),
    h('button', {type: 'button', class: 'btn', onclick: () => openEnergyTarget({t, date, refresh})}, icon('edit', 'icon inline-icon'), 'Edit')),
    h('h3', {class: 'sub-title'}, 'Energy Target'),
    h('div', {class: 'box box-narrow'}, h('div', {class: 'box-inner energy-box'}, h('strong', {}, 'Energy Target'),
      h('span', {class: 'energy-value'}, kcal ? grouped(kcal) + ' kcal' : 'Not set'),
      h('span', {class: 'muted'}, t.energy.set_by === 'default' ? 'Default for ' + groupText(t.defaults_source.group) + ', from the Dietary Guidelines' :
        t.energy.set_by ? 'Set by ' + SET_BY[t.energy.set_by].toLowerCase() : '')),
    h('button', {type: 'button', class: 'link-btn', onclick: () => openEnergyTarget({t, date, refresh})}, 'CHANGE ENERGY TARGET')),
    h('h3', {class: 'sub-title'}, 'Set Macro Targets'),
    h('div', {class: 'box box-narrow'},
      h('div', {class: 'segments', role: 'tablist', 'aria-label': 'Macro view'}, modeTab('percent', 'Ratios'), modeTab('grams', 'Fixed Targets'),
        h('span', {class: 'seg is-disabled', 'aria-disabled': 'true', title: LATER}, 'Keto Calculator')),
      h('p', {class: 'box-title'}, showMode === 'percent' ? 'Macro Ratios' : 'Fixed Targets'),
      h('p', {class: 'box-text'}, mac ? (mac.mode === 'percent' ? 'Your macros are set as shares of your energy target, so they follow it when it changes.' :
        'Your macros are set in grams and stay the same when your energy target changes.') + ' Set by ' + SET_BY[mac.set_by].toLowerCase() + '.' :
        'No macro split is set; protein, carbs and fat use the default ranges in the nutrient targets below.'),
      h('div', {class: 'box-inner macro-box'}, macroRows,
        h('div', {class: 'macro-total'}, h('strong', {}, showMode === 'percent' ? 'Ratios Total' : 'Energy from macros'),
          h('span', {}, showMode === 'percent' ? (kcal && mac ? Math.round(totalShare / kcal * 100) + '%' : '–') : grouped(totalShare) + ' kcal')),
        h('div', {class: 'macro-total'}, h('strong', {}, 'Energy Target'), h('span', {}, kcal ? grouped(kcal) + ' kcal' : 'Not set')))));

  // ---- body measurements ----
  const readings = weights.readings.slice().sort((a, b) => a.taken_at.localeCompare(b.taken_at));
  const ws = readings.map(r => ({date: r.date, value: r.preferred.values.weight, unit: r.preferred.unit}));
  const latest = readings[readings.length - 1];
  const bodyCard = h('section', {class: 'weight-card card targets-card'},
    h('div', {class: 'card-head'}, h('div', {}, h('h2', {class: 'card-title card-title-lg'}, 'Weight'),
      h('p', {class: 'card-desc'}, 'Your latest weight sets the protein default (grams per kilogram of body weight).')),
    h('button', {type: 'button', class: 'btn', onclick: () => openBiometric({date, kind: 'weight', refresh, syncUrl: false})}, icon('plus', 'icon inline-icon'), 'Add weight')),
    h('h3', {class: 'sub-title'}, 'Weight Overview'),
    h('div', {class: 'box box-narrow'}, h('div', {class: 'box-inner weight-box'}, icon('bio-weight', 'food-icon-lg'),
      h('strong', {}, latest ? num(latest.preferred.values.weight, 1) + ' ' + latest.preferred.unit : 'No weight in the last 90 days'),
      h('span', {class: 'muted'}, latest ? 'Latest reading, ' + instant(latest.taken_at) : 'Add a reading to set the protein default'))),
    h('h3', {class: 'sub-title'}, 'Weight Trend, last 90 days'),
    h('div', {class: 'box box-narrow chart-box'}, lineChart(ws, {unit: ws[0] ? ws[0].unit : 'kg', label: 'Weight readings, last 90 days'}),
      h('p', {class: 'chart-legend'}, h('span', {class: 'legend-line'}), 'Weight (' + (ws[0] ? ws[0].unit : 'kg') + '), ' + ws.length + (ws.length === 1 ? ' reading' : ' readings'))),
    h('p', {class: 'box-text'}, 'Weight goals: ' + LATER.toLowerCase() + '.'));

  // ---- profile (read-only in v1) ----
  const pRows = t.profile ? profileRows(t.profile) : [];
  const profileCard = h('section', {class: 'profile-card card targets-card'},
    h('div', {class: 'card-head'}, h('div', {}, h('h2', {class: 'card-title card-title-lg'}, 'Profile'),
      h('p', {class: 'card-desc'}, 'Your sex, age, height and life stage choose the default targets below.')),
    h('button', {type: 'button', class: 'btn', disabled: true, title: LATER, 'aria-describedby': 'profile-later'}, icon('edit', 'icon inline-icon'), 'Edit profile')),
    h('div', {class: 'box box-narrow'}, pRows.length
      ? h('dl', {class: 'profile-list'}, pRows.map(([id, label, value]) => h('div', {class: 'profile-row', dataset: {field: id}}, h('dt', {}, label), h('dd', {}, value))))
      : h('p', {class: 'box-text'}, 'Morselog has no profile details for this account.')),
    h('p', {class: 'box-text profile-later', id: 'profile-later'}, 'Profile editing: ' + LATER.toLowerCase() + '. Log a weight above to update the latest weight.'));

  // ---- where defaults come from ----
  const defaultsCard = h('section', {class: 'defaults-card card targets-card'},
    h('h2', {class: 'card-title card-title-lg'}, 'Default Targets'),
    h('p', {class: 'card-desc'}, 'Where a target is not set by you or a professional, Morselog uses the published default for ' + groupText(t.defaults_source.group) + '.'),
    h('ul', {class: 'sources'}, [...new Map(t.defaults_source.sources.map(s => [s.title + ' ' + s.url, s])).values()]
      .map(s => h('li', {}, h('strong', {}, s.title), h('span', {class: 'muted'}, ' · ' + s.url)))),
    h('p', {class: 'box-text'}, 'Nutrients without a published default show “Not set” until you set them. A limit set by a professional stays in effect until you override it with a reason.'));

  // ---- nutrient targets ----
  const groups = TAB_ORDER.map(id => NUTRIENT_GROUPS.find(g => g.id === id));
  const rowsBy = new Map(t.rows.map(r => [r.nutrient, r]));
  const tabsEl = h('div', {class: 'tabs', role: 'tablist', 'aria-label': 'Nutrient groups'}, groups.map(g =>
    h('button', {type: 'button', role: 'tab', class: 'tab', dataset: {tab: g.id}, 'aria-selected': String(g.id === tab),
      onclick: () => { ctx.setQuery({...(isDate(asked) ? {date: asked} : {}), tab: g.id, ...(ctx.query.get('macro') ? {macro: ctx.query.get('macro')} : {})}); drawTable(g.id); }}, g.name)));
  const tbody = h('tbody', {});
  function drawTable(id) {
    for (const b of tabsEl.children) b.setAttribute('aria-selected', String(b.dataset.tab === id));
    const g = NUTRIENT_GROUPS.find(x => x.id === id);
    tbody.replaceChildren(...g.rows.filter(r => !r.derived).map(spec => {
      if (spec.id === 'energy') {
        return h('tr', {dataset: {nutrient: 'energy'}}, h('td', {}, 'Energy'), h('td', {class: 'num'}, kcal ? grouped(kcal) : '–'), h('td', {class: 'num'}, '–'),
          h('td', {}, 'kcal'), h('td', {}, setByBadge(t.energy.set_by)), h('td', {class: 'act'},
            h('button', {type: 'button', class: 'link-btn', 'aria-label': 'Edit energy target', onclick: () => openEnergyTarget({t, date, refresh})}, 'EDIT')));
      }
      const row = rowsBy.get(spec.id);
      if (!row) return null;
      return h('tr', {dataset: {nutrient: row.nutrient}},
        h('td', {class: spec.indent ? 'indent-1' : ''}, row.name),
        h('td', {class: 'num'}, row.minimum === null ? '–' : grouped(row.minimum, 1)),
        h('td', {class: 'num'}, row.maximum === null ? '–' : grouped(row.maximum, 1)),
        h('td', {}, row.unit),
        h('td', {}, setByBadge(row.set_by, row.override)),
        h('td', {class: 'act'}, h('button', {type: 'button', class: 'link-btn', 'aria-label': 'Edit ' + row.name + ' target', onclick: () => openNutrientTarget({row, date, refresh})}, 'EDIT')));
    }).filter(Boolean));
  }
  drawTable(tab);
  const nutrientsCard = h('section', {class: 'nutrient-targets-card card targets-card', id: 'nutrient-targets'},
    h('h2', {class: 'card-title card-title-lg'}, 'Nutrient Targets'),
    h('p', {class: 'card-desc'}, 'Edit the minimum and maximum of any nutrient. Each change is saved as a new version from the date you choose.'),
    tabsEl,
    h('table', {class: 'data-table targets-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Nutrient'), h('th', {class: 'num'}, 'Minimum'), h('th', {class: 'num'}, 'Maximum'),
      h('th', {}, 'Units'), h('th', {}, 'Set by'), h('th', {class: 'act'}, ''))), tbody));

  // ---- version history ----
  const versions = hist.versions.slice().reverse();
  const historyCard = h('section', {class: 'history-card card targets-card'},
    h('h2', {class: 'card-title card-title-lg'}, 'Target History'),
    h('p', {class: 'card-desc'}, versions.length + (versions.length === 1 ? ' version' : ' versions') + ', newest first. The version in effect on ' + dateMedium(date) + ' is marked.'),
    h('ol', {class: 'history-list'}, versions.map(v => h('li', {class: 'history-item' + (v.id === t.version_id ? ' is-current' : '')},
      h('div', {class: 'history-when'}, h('strong', {}, 'From ' + dateDay(v.effective_from)), h('span', {class: 'muted'}, 'saved ' + instant(v.created_at))),
      h('div', {class: 'history-what'}, setByBadge(v.set_by), v.id === t.version_id ? h('span', {class: 'badge badge-ok'}, 'in effect') : null,
        v.reason ? h('p', {class: 'history-reason'}, '“' + v.reason + '”') : null,
        v.override_reason ? h('p', {class: 'history-override'}, icon('warning', 'icon tiny-icon'), 'Override reason: “' + v.override_reason + '”') : null,
        h('ul', {class: 'history-changes'}, changeLines(v).map(x => h('li', {}, x))))))));

  const dateInput = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Show targets in effect on', value: date});
  const node = h('div', {class: 'targets-page'},
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Targets and Profile'),
      h('p', {class: 'page-desc'}, 'Your profile sets the default targets; you can change any of them.'),
      h('p', {class: 'page-desc'}, 'Each change is a dated version, so past days keep the targets they had, and limits from a professional are marked.')),
    h('form', {class: 'date-form', onsubmit: ev => { ev.preventDefault(); if (isDate(dateInput.value)) ctx.navigate('/targets?date=' + dateInput.value); }},
      h('label', {class: 'field'}, h('span', {class: 'field-label'}, 'Targets in effect on'), dateInput), h('button', {type: 'submit', class: 'btn btn-small'}, 'Show'),
      isDate(asked) ? link('/targets', {class: 'link-btn'}, 'Today') : null)),
    macroCard, bodyCard, profileCard, defaultsCard, nutrientsCard, historyCard);
  return {title: 'Targets and Profile', node};
}
