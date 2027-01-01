// The Targets page's nutrient targets: minimum and maximum of every nutrient, who set them, and whether the diary shows it.
import {h, icon, clear} from '../dom.js';
import {NUTRIENT, NUTRIENT_GROUPS, SET_BY} from '../meta.js';
import {grouped} from '../format.js';
import {toast} from '../dialog.js';
import {toggle, linkButton} from '../forms.js';
import {openNutrientTarget, openEnergyTarget} from '../dialogs/target.js';

const TAB_ORDER = ['general', 'vitamins', 'minerals', 'carbohydrates', 'lipids', 'protein'];
export const isShown = (settings, id) => settings.visible_nutrients[id] ?? NUTRIENT.get(id).visible;

export function setByBadge(by, override) {
  if (!by) return h('span', {class: 'badge badge-muted'}, 'Not set');
  return h('span', {class: 'setby setby-' + by}, by === 'professional' ? icon('professional', 'icon tiny-icon') : null, SET_BY[by],
    override ? h('span', {class: 'badge badge-override', title: 'Loosens what a professional set'}, 'override') : null);
}
// DRI group ids: "female-31-50", "male-71-plus", "pregnancy-19-30-t2", "lactation-31-50-0-6m".
export function groupText(id) {
  const m = /^(female|male|pregnancy|lactation)-(\d+)-(\d+|plus)(?:-(t\d|[\d-]+m))?$/.exec(id || '');
  if (!m) return 'your profile';
  const ages = 'aged ' + m[2] + (m[3] === 'plus' ? '+' : '–' + m[3]);
  if (m[1] === 'female') return 'women ' + ages;
  if (m[1] === 'male') return 'men ' + ages;
  if (m[1] === 'pregnancy') return 'pregnancy, ' + ages + (m[4] ? ', trimester ' + m[4].slice(1) : '');
  return 'breastfeeding, ' + ages + (m[4] ? ', ' + m[4].replace(/-(\d+)m$/, '–$1 months') : '');
}

export function nutrientsCard({o, date, form, refresh, query, setQuery}) {
  const {targets: t, settings} = o, kcal = t.energy.kcal, rows = new Map(t.rows.map(r => [r.nutrient, r]));
  const card = h('section', {class: 'nutrient-targets-card card targets-card', id: 'nutrient-targets'}), f = form(() => tbody), tbody = h('tbody', {});
  const visible = (id, name) => h('td', {class: 'vis'}, toggle({label: 'Show ' + name + ' in the diary', id: 'show-' + id, checked: isShown(settings, id),
    save: on => f.submit('settings.update', {visible_nutrients: {[id]: on}}, r => { settings.visible_nutrients = r.settings.visible_nutrients; toast(name + (on ? ' now shows' : ' no longer shows') + ' in the diary'); })}));
  const amount = (value, unit) => h('td', {class: 'num'}, value === null ? '–' : [grouped(value, 1), h('span', {class: 'cell-unit'}, ' ' + unit)]);
  function line(spec) {
    if (spec.id === 'energy') {
      return h('tr', {dataset: {nutrient: 'energy'}}, h('td', {}, 'Energy'), amount(kcal, 'kcal'), h('td', {class: 'num'}, '–'), h('td', {class: 'units'}, 'kcal'),
        h('td', {class: 'who'}, setByBadge(t.energy.set_by)), h('td', {class: 'act'}, linkButton('EDIT', () => openEnergyTarget({t, date, refresh}), 'Edit energy target')), visible('energy', 'Energy'));
    }
    const row = rows.get(spec.id), net = row.nutrient === 'net_carbs';
    // A macro of the split is held to one amount. Limits that somebody set besides it stay in their columns.
    const split = row.target === null ? null : h('span', {class: 'from-split'}, grouped(row.target, 1) + ' ' + row.unit, h('span', {class: 'muted'}, ', macro targets'));
    return h('tr', {dataset: {nutrient: row.nutrient}}, h('td', {class: spec.indent ? 'indent-' + spec.indent : ''}, row.name,
      row.set_by === 'self' || row.set_by === 'professional' ? h('span', {class: 'name-by'}, setByBadge(row.set_by, row.override)) : null, split && (row.minimum !== null || row.maximum !== null) ? split : null),
    split && row.minimum === null && row.maximum === null ? h('td', {class: 'num', colspan: '2'}, split) : [amount(row.minimum, row.unit), amount(row.maximum, row.unit)],
    h('td', {class: 'units'}, row.unit), h('td', {class: 'who'}, setByBadge(row.set_by, row.override)),
    h('td', {class: 'act'}, linkButton('EDIT', () => (net ? openEnergyTarget({t, date, refresh}) : openNutrientTarget({row, date, refresh})), 'Edit ' + row.name + ' target')), net ? h('td', {class: 'vis'}) : visible(row.nutrient, row.name));
  }
  const tabs = h('div', {class: 'tabs', role: 'tablist', 'aria-label': 'Nutrient groups'}, TAB_ORDER.map(id => h('button', {type: 'button', role: 'tab', class: 'tab', dataset: {tab: id},
    onclick: () => { setQuery({tab: id}); draw(id); }}, NUTRIENT_GROUPS.find(g => g.id === id).name)));
  function draw(id) {
    for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.tab === id));
    tbody.replaceChildren(...NUTRIENT_GROUPS.find(g => g.id === id).rows.filter(r => r.id === 'energy' || rows.has(r.id)).map(line));
  }
  draw(TAB_ORDER.includes(query.tab) ? query.tab : 'general');
  const sources = [...new Map(t.defaults_source.sources.map(s => [s.title + s.url, s])).values()];
  clear(card, h('h2', {class: 'card-title card-title-lg'}, 'Nutrient Targets'),
    h('p', {class: 'card-desc'}, 'Change the minimum or maximum of any nutrient, and choose which ones the diary shows.'), tabs, f.el,
    h('div', {class: 'table-scroll'}, h('table', {class: 'data-table targets-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Nutrient'), h('th', {class: 'num'}, 'Minimum'), h('th', {class: 'num'}, 'Maximum'),
      h('th', {class: 'units'}, 'Units'), h('th', {class: 'who'}, 'Set by'), h('th', {class: 'act'}, ''), h('th', {class: 'vis'}, 'Visible'))), tbody)),
    h('details', {class: 'advanced defaults'}, h('summary', {}, icon('info', 'icon inline-icon'), 'Where the default targets come from'),
      h('p', {class: 'box-text'}, 'A nutrient that nobody set uses the published default for ' + groupText(t.defaults_source.group) + ', or shows “Not set” when there is none. A limit from a professional stays until you override it with a reason.'),
      h('ul', {class: 'sources'}, sources.map(s => h('li', {}, h('strong', {}, s.title), h('span', {class: 'muted'}, ' · ' + s.url))))));
  return card;
}
