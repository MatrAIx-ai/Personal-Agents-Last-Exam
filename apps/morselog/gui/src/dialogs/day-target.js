// Targets for one day (morselog.macros.set_day): a macro template, the usual targets on a day that has one by the weekly
// schedule, or back to the schedule. `view` is a diary.get result: date, targets.plan, energy.target and macros.<id>.target.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast} from '../dialog.js';
import {num, grouped, dateMedium} from '../format.js';
import {errorText} from '../meta.js';
import {MACROS, macrosText, weekdayName} from '../body-format.js';
import {openMacroTemplate} from './macro-template.js';

export const templateText = t => [t.kcal === null ? null : grouped(t.kcal) + ' kcal', t.macros ? macrosText(t.macros) : null].filter(Boolean).join(' · ');

const USUAL = 'usual';
export function openDayTarget({view, refresh}) {
  const date = view.date, plan = view.targets.plan, own = plan && plan.source === 'day' ? plan.template_id || USUAL : '';
  const m = modal({title: 'Targets for This Day', cls: 'modal-target modal-day', subtitle: dateMedium(date)}), w = writer(m, {reload: () => refresh()});
  // With "Exercise raises the target" the day's target holds the energy of its exercise; the template or the usual target does not.
  const whole = view.energy.target, more = whole !== null && view.settings?.energy.add_exercise ? view.energy.exercise || 0 : 0, kcal = x => grouped(x) + ' kcal';
  const now = [whole === null ? null : kcal(whole - more), ...MACROS.map(([id, label]) => (view.macros[id].target === null ? null : num(view.macros[id].target, 0) + ' g ' + label.toLowerCase()))].filter(Boolean).join(', ');
  const options = h('div', {class: 'options', role: 'radiogroup', 'aria-label': 'Targets for this day'});
  const saveBtn = h('button', {type: 'button', class: 'btn btn-primary', disabled: true, onclick: save}, 'SAVE');
  const option = (value, title, text, chosen) => h('label', {class: 'option'}, h('input', {type: 'radio', name: 'day', value, checked: value === chosen}), h('span', {class: 'option-text'}, h('strong', {}, title), h('span', {}, text)));
  let list = null;
  m.body.append(h('p', {class: 'form-note'}, 'Now: ' + (now || 'no targets') + (plan && plan.template_id ? ', from the template “' + plan.name + '”' : '') + '.' + (more ? ' The day’s exercise adds ' + kcal(more) + ', which makes ' + kcal(whole) + '.' : '')), options);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), saveBtn);

  const scheduled = () => list.templates.find(t => t.id === (list.schedule && list.schedule.days[list.days[0].weekday]));
  function draw(chosen) {
    const template = scheduled();
    const usual = 'What you set on the Targets page';
    options.replaceChildren(...[option('', template ? 'The weekly schedule' : 'Your usual targets', template ? weekdayName(list.days[0].weekday) + ' uses “' + template.name + '”' : usual, chosen),
      template || chosen === USUAL ? option(USUAL, 'Your usual targets', template ? usual + ', without the template' : 'On this day even if its weekday gets a template', chosen) : null,
      ...list.templates.map(t => option(t.id, t.name, templateText(t), chosen)),
      h('div', {class: 'option-links'}, h('button', {type: 'button', class: 'link-btn', onclick: () => openMacroTemplate({presets: list.presets, done: t => load(t ? t.id : chosen)})}, icon('plus', 'icon inline-icon'), 'NEW TEMPLATE'),
        link('/more/macros', {class: 'link-btn', onclick: () => m.close()}, 'OPEN THE MACRO SCHEDULER'))].filter(Boolean));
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
    await w.submit('macros.set_day', id === USUAL ? {date, usual: true} : {date, template_id: id || null}, async () => { m.close(); toast(id === USUAL ? 'This day uses your usual targets' : id ? 'This day now uses “' + list.templates.find(t => t.id === id).name + '”' : scheduled() ? 'This day follows the weekly schedule again' : 'This day follows your usual targets again'); await refresh(); });
  }
  load(own);
  return m;
}
