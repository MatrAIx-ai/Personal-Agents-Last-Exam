// Display Settings (/more/display): what the diary shows and in which units. Switches and choices save at once; the
// group names, the highlighted nutrients and the nutrient list have a save button. One read, morselog.targets.overview.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {MASS_CHOICES} from '../body-format.js';
import {MEALS, NUTRIENTS, NUTRIENT_GROUPS, nutrientName} from '../meta.js';
import {select, toast} from '../dialog.js';
import {pageForms, setRow, toggle, choice} from '../forms.js';
import {isShown} from './targets-nutrients.js';
import {openCycle} from '../dialogs/cycle.js';
import {helpMark} from '../dialogs/answer.js';
import {pageForm} from '../typed.js';

const MAX_KEY = 8;

export async function displayPage(ctx) {
  const o = await read('targets.overview'), s = o.settings, form = pageForms(() => ctx.refresh());
  ctx.setAccount(o.profile);
  ctx.setToday(o.date);
  const card = (cls, title, desc, ...children) => {
    const el = h('section', {class: 'card display-card ' + cls}), f = form(() => el);
    el.append(h('h2', {class: 'card-title card-title-lg'}, title), h('p', {class: 'card-desc'}, desc), ...children.flatMap(c => (typeof c === 'function' ? c(f) : [c])), f.el);
    return el;
  };
  // Saves one change and keeps the page as it is; the returned settings replace the ones the page was drawn from.
  const put = (f, args, text) => f.submit('settings.update', args, r => { Object.assign(s, r.settings); toast(text); });
  const flip = (f, id, title, text, checked, argsOf) => setRow(id, title, text, toggle({label: title, id, checked, save: on => put(f, argsOf(on), title + (on ? ': on' : ': off'))}));
  const pick = (f, id, title, text, options, value, argsOf) => setRow(id, title, text, choice({name: id, label: title, options, value, save: v => put(f, argsOf(v), title + ' saved')}));

  const units = card('units-card', 'Units', 'How amounts are written everywhere in Morselog.', f => {
    const unit = (id, title, text, options, value, argsOf) => setRow(id, title, text, choice({name: id, label: title, options, value, save: v => f.submit('profile.update', {units: argsOf(v)}, () => toast(title + ' saved'))}));
    return [unit('mass', 'Weight and Length', 'Body weight, body measures and temperature.', MASS_CHOICES, o.profile.units.mass, v => ({mass: v})),
      unit('lab', 'Lab Results', 'Blood sugar, cholesterol and other blood values.', [['mg/dL', 'mg/dL'], ['mmol/L', 'mmol/L']], o.profile.units.glucose, v => ({glucose: v})),
      pick(f, 'water-unit', 'Water', 'The water card, charts and reports.', [['fl oz', 'fl oz'], ['ml', 'ml']], s.water.unit, v => ({water: {unit: v}})),
      pick(f, 'carbs-shown', 'Carbs', 'The macro target is compared with your choice. Targets + Profile says what net carbs leave out.', [['net', 'Net carbs'], ['total', 'Total carbs']], s.carbs, v => ({carbs: v}))];
  });

  const diary = card('diary-card-settings', 'Diary', 'The layout of a diary day.', f => [
    pick(f, 'week', 'First Day of the Week', 'For calendars.', [['sun', 'Sunday'], ['mon', 'Monday']], s.diary.start_week_on, v => ({diary: {start_week_on: v}})),
    pick(f, 'third-ring', 'Third Energy Ring', 'What is left of the target, or energy eaten minus energy used.', [['remaining', 'Remaining'], ['balance', 'Balance']], s.energy.third_ring, v => ({energy: {third_ring: v}})),
    flip(f, 'show-macros', 'Macros in Group Headers', 'The three macros beside the energy of each group.', s.diary.show_macros, on => ({diary: {show_macros: on}})),
    flip(f, 'show-uncategorized', 'Uncategorized Group', 'Show it even when nothing is logged in it.', s.diary.show_uncategorized, on => ({diary: {show_uncategorized: on}})),
    setRow('cycle', 'Menstrual Cycle', 'The day and the phase of your cycle in the diary, worked out from the periods you record. Off unless you turn it on.', h('button', {type: 'button', class: 'btn', onclick: () => openCycle({date: o.date, refresh: () => ctx.refresh()})}, 'OPEN'))]);

  const groups = card('groups-card', 'Diary Groups', 'Name the parts of your day. An empty name goes back to the usual one.', f => {
    const inputs = MEALS.map(g => h('input', {type: 'text', class: 'text-input', maxlength: '40', 'aria-label': g.usual + ' group name', value: s.diary.groups[g.id] || '', placeholder: g.usual}));
    const save = ev => {
      ev.preventDefault();
      const next = Object.fromEntries(MEALS.map((g, i) => [g.id, inputs[i].value.trim() && inputs[i].value.trim() !== g.usual ? inputs[i].value.trim() : null]));
      const changed = Object.fromEntries(Object.entries(next).filter(([id, name]) => name !== (s.diary.groups[id] ?? null)));
      if (!Object.keys(changed).length) return f.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'});
      return put(f, {diary: {groups: changed}}, 'Group names saved');
    };
    return [h('form', {class: 'group-names', onsubmit: save}, MEALS.map((g, i) => h('label', {class: 'group-name'}, icon(g.icon, 'meal-icon'), h('span', {class: 'visually-hidden'}, g.usual), inputs[i])), h('button', {type: 'submit', class: 'btn'}, 'SAVE NAMES'))];
  });

  const keys = card('keys-card', 'Highlighted Nutrients', 'Up to ' + MAX_KEY + ' rings above the nutrient tables, in this order.', f => {
    let list = [...s.highlighted];
    const chips = h('ol', {class: 'key-list'}), add = select([['', 'Add a nutrient…'], ...NUTRIENTS.filter(n => n.id !== 'energy').map(n => [n.id, n.name])], '', {'aria-label': 'Add a highlighted nutrient'});
    const move = (i, by) => { const [x] = list.splice(i, 1); list.splice(i + by, 0, x); draw(); chips.children[i + by].querySelector('button:not(:disabled)')?.focus(); };
    const act = (label, iconName, disabled, onclick) => h('button', {type: 'button', class: 'icon-btn', 'aria-label': label, title: label, disabled, onclick}, icon(iconName));
    function draw() {
      chips.replaceChildren(...list.map((id, i) => h('li', {dataset: {nutrient: id}}, h('span', {}, nutrientName(id)), act('Move ' + nutrientName(id) + ' up', 'chevron-up', i === 0, () => move(i, -1)),
        act('Move ' + nutrientName(id) + ' down', 'chevron-down', i === list.length - 1, () => move(i, 1)), act('Remove ' + nutrientName(id), 'close', list.length === 1, () => { list = list.filter(x => x !== id); draw(); add.focus(); }))));
      for (const option of add.options) option.disabled = list.includes(option.value);
      add.disabled = list.length >= MAX_KEY;
      add.options[0].textContent = add.disabled ? 'Remove one to add another' : 'Add a nutrient…';
    }
    add.addEventListener('change', () => { if (add.value) { list.push(add.value); add.value = ''; draw(); add.focus(); } });
    draw();
    pageForm('keys', chips, {dirty: () => JSON.stringify(list) !== JSON.stringify(s.highlighted), take: () => list, give: kept => { list = kept; draw(); }});
    return [chips, h('div', {class: 'key-foot'}, add, h('button', {type: 'button', class: 'btn', onclick: () => (JSON.stringify(list) === JSON.stringify(s.highlighted)
      ? f.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}) : put(f, {highlighted: list}, 'Highlighted nutrients saved'))}, 'SAVE HIGHLIGHTED NUTRIENTS'))];
  });

  const shown = card('shown-card', 'Nutrients in the Diary', 'Tick what the nutrient tables show. Hidden nutrients are still counted.', f => {
    const boxes = new Map();
    const group = g => {
      const rows = g.rows.filter(r => !r.derived), count = h('span', {class: 'muted'}), tell = () => { count.textContent = rows.filter(r => boxes.get(r.id).checked).length + ' of ' + rows.length + ' shown'; everyone.disabled = rows.every(r => boxes.get(r.id).checked); usual.disabled = rows.every(r => boxes.get(r.id).checked === !!r.visible); };
      const all = value => () => { for (const r of rows) boxes.get(r.id).checked = value(r); tell(); };
      const everyone = h('button', {type: 'button', class: 'link-btn', onclick: all(() => true)}, 'SHOW ALL'),
        usual = h('button', {type: 'button', class: 'link-btn', onclick: all(r => r.visible)}, 'BACK TO THE USUAL ONES');
      const items = rows.map(r => { const input = h('input', {type: 'checkbox', checked: isShown(s, r.id), onchange: tell, dataset: {nutrient: r.id}}); boxes.set(r.id, input); return h('label', {class: 'choice'}, input, r.name); });
      tell();
      return h('details', {class: 'nutrient-pick', dataset: {group: g.id}}, h('summary', {}, h('strong', {}, g.name), count), h('div', {class: 'pick-tools'}, everyone, usual), h('div', {class: 'pick-grid'}, items));
    };
    const save = () => {
      const changed = Object.fromEntries([...boxes].filter(([id, x]) => x.checked !== isShown(s, id)).map(([id, x]) => [id, x.checked]));
      return Object.keys(changed).length ? put(f, {visible_nutrients: changed}, 'The diary’s nutrients are saved') : f.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'});
    };
    return [...NUTRIENT_GROUPS.map(group), h('div', {class: 'key-foot'}, h('button', {type: 'button', class: 'btn', onclick: save}, 'SAVE NUTRIENTS'), link('/targets', {class: 'link-btn'}, 'EDIT THEIR TARGETS'))];
  });

  pageForm('groups', groups); pageForm('shown', shown);
  return {title: 'Display Settings', node: h('div', {class: 'display-page'}, h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Display Settings', helpMark('display', 'Display Settings')),
    h('p', {class: 'page-desc'}, 'What the diary shows, in which order and in which units.'))), h('div', {class: 'display-grid'}, h('div', {class: 'display-col'}, units, diary), h('div', {class: 'display-col'}, groups, keys, shown)))};
}
