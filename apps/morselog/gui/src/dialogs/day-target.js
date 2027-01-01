// Targets for one day (morselog.macros.set_day): choose a macro template for the date, or go back to the weekly schedule
// and the dated targets. `view` is a diary.get result: date, targets.plan, energy.target and macros.<id>.target.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast} from '../dialog.js';
import {num, grouped, dateMedium} from '../format.js';
import {errorText} from '../meta.js';
import {MACROS, macrosText, weekdayName} from '../body-format.js';
import {openMacroTemplate} from './macro-template.js';

export const templateText = t => [t.kcal === null ? null : grouped(t.kcal) + ' kcal', t.macros ? macrosText(t.macros) : null].filter(Boolean).join(' · ');

export function openDayTarget({view, refresh}) {
  const date = view.date, plan = view.targets.plan, own = plan && plan.source === 'day' ? plan.template_id : '';
  const m = modal({title: 'Targets for This Day', cls: 'modal-target modal-day', subtitle: dateMedium(date)}), w = writer(m, {reload: () => refresh()});
  const now = [view.energy.target === null ? null : grouped(view.energy.target) + ' kcal', ...MACROS.map(([id, label]) => (view.macros[id].target === null ? null : num(view.macros[id].target, 0) + ' g ' + label.toLowerCase()))].filter(Boolean).join(', ');
  const options = h('div', {class: 'options', role: 'radiogroup', 'aria-label': 'Targets for this day'});
  const saveBtn = h('button', {type: 'button', class: 'btn btn-primary', disabled: true, onclick: save}, 'SAVE');
  const option = (value, title, text, chosen) => h('label', {class: 'option'}, h('input', {type: 'radio', name: 'day', value, checked: value === chosen}), h('span', {class: 'option-text'}, h('strong', {}, title), h('span', {}, text)));
  let list = null;
  m.body.append(h('p', {class: 'form-note'}, 'Now: ' + (now || 'no targets') + (plan ? ', from the template “' + plan.name + '”' : '') + '.'), options);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), saveBtn);

  function draw(chosen) {
    const scheduled = list.schedule && list.schedule.days[list.days[0].weekday], template = list.templates.find(t => t.id === scheduled);
    options.replaceChildren(option('', template ? 'The weekly schedule' : 'Your usual targets', template ? weekdayName(list.days[0].weekday) + ' uses “' + template.name + '”' : 'What you set on the Targets page', chosen),
      ...list.templates.map(t => option(t.id, t.name, templateText(t), chosen)),
      h('div', {class: 'option-links'}, h('button', {type: 'button', class: 'link-btn', onclick: () => openMacroTemplate({presets: list.presets, done: t => load(t ? t.id : chosen)})}, icon('plus', 'icon inline-icon'), 'NEW TEMPLATE'),
        link('/more/macros', {class: 'link-btn', onclick: () => m.close()}, 'OPEN THE MACRO SCHEDULER')));
    saveBtn.disabled = false;
  }
  async function load(chosen) {
    m.el.setAttribute('aria-busy', 'true');
    if (!list) options.replaceChildren(h('p', {class: 'detail-empty'}, 'Loading your templates…'));
    try {
      list = await read('macros.list', {date});
      w.form.rebase();
      if (m.open) draw(chosen);
    } catch (e) { m.error(e); if (!list) options.replaceChildren(h('p', {class: 'detail-empty'}, errorText(e))); }
    m.el.removeAttribute('aria-busy');
  }
  async function save() {
    const id = options.querySelector('input:checked')?.value ?? own;
    if (id === own) { m.error({code: 'no_change', message: 'This is what the day already uses.'}); return; }
    await w.submit('macros.set_day', {date, template_id: id || null}, async () => { m.close(); toast(id ? 'This day now uses “' + list.templates.find(t => t.id === id).name + '”' : 'This day follows your usual targets again'); await refresh(); });
  }
  load(own);
  return m;
}
