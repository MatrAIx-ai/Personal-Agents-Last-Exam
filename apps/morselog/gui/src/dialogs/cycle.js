// The menstrual cycle, for who turns it on in Display Settings: the small card in the diary's side column, and one dialog with
// the periods, the usual lengths and the switch (morselog.cycle.*).
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field} from '../dialog.js';
import {errorText} from '../meta.js';
import {dateMedium, dateDay} from '../format.js';

export const PHASES = {period: 'Period', follicular: 'Follicular phase', luteal: 'Luteal phase'};
const dayText = c => (c.day === null ? 'Cycle day not known' : 'Cycle day ' + c.day), phaseText = c => (c.phase ? PHASES[c.phase] : c.day === null ? 'Log a period to see it' : 'The next period is due');

export const cycleCard = ({cycle, date, refresh}) => (cycle ? h('button', {type: 'button', class: 'side-card cycle-card', 'aria-label': 'Cycle: ' + dayText(cycle) + ', ' + phaseText(cycle), onclick: () => openCycle({date, refresh})},
  h('span', {class: 'cycle-mark cycle-' + (cycle.phase || 'none')}), h('span', {class: 'cycle-text'}, h('strong', {}, dayText(cycle)), h('span', {}, phaseText(cycle))), icon('chevron-right')) : null);

export async function openCycle({date, refresh}) {
  if (document.querySelector('dialog.modal-cycle')) return null;
  const m = modal({title: 'Cycle', cls: 'modal-small modal-cycle', subtitle: 'Your periods, and what they say about ' + dateMedium(date)});
  m.body.append(h('p', {class: 'detail-empty'}, 'Loading…'));
  let c, editing = null;
  const w = writer(m, {explain: e => (e.code === 'not_found' ? 'That period is no longer there.' : null), reload: async () => { await load(); await refresh(); }});
  async function load() { c = await read('cycle.get', {date}); draw(); }
  // Every change is saved at once: the dialog shows the new state, and so does the page behind it.
  const save = (tool, args, text) => w.submit(tool, args, async () => { w.form.rebase(); editing = null; toast(text); await load(); await refresh(); });
  function periodForm(p) {
    const start = h('input', {type: 'date', class: 'date-input', 'aria-label': 'First day', required: true, value: p ? p.start : date}), end = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Last day', value: (p && p.end) || ''});
    return h('div', {class: 'fd-form cycle-form'}, field('First day', start), field('Last day', end, {hint: 'Leave empty while it lasts'}),
      h('button', {type: 'button', class: 'btn btn-primary', onclick: () => {
        if (!start.value) { m.error({code: 'required', message: 'Enter the first day.'}); start.focus(); return; }
        if (p) save('cycle.update', {period_id: p.id, start: start.value, end: end.value || null}, 'Period changed');
        else save('cycle.log', {start: start.value, ...(end.value ? {end: end.value} : {})}, 'Period saved');
      }}, p ? 'SAVE' : 'ADD PERIOD'), p ? h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => { editing = null; draw(); }}, 'CANCEL') : null);
  }
  function draw() {
    const own = c.usual.cycles > 1, length = h('input', {type: 'number', class: 'num-input', min: '15', max: '60', 'aria-label': 'Days in a cycle', value: String(c.length_days)}), days = h('input', {type: 'number', class: 'num-input', min: '1', max: '15', 'aria-label': 'Days of a period', value: String(c.period_days)});
    clear(m.body,
      h('div', {class: 'cycle-now'}, h('span', {class: 'cycle-mark cycle-' + (c.phase || 'none')}), h('div', {}, h('strong', {}, dayText(c)), h('p', {class: 'muted'}, phaseText(c) + (c.next_period ? '. The next period may start around ' + dateDay(c.next_period) + '.' : '.')))),
      h('h3', {class: 'mini-title'}, 'Add a period'), periodForm(null),
      h('h3', {class: 'mini-title'}, 'Your periods'),
      c.periods.length ? h('ul', {class: 'cycle-list'}, c.periods.slice(0, 12).map(p => h('li', {dataset: {periodId: p.id}}, editing === p.id ? periodForm(p) : [h('span', {}, h('strong', {}, dateMedium(p.start)), p.end ? ' to ' + dateMedium(p.end) + ', ' + p.days + (p.days === 1 ? ' day' : ' days') : ', still going on'),
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Change the period of ' + dateMedium(p.start), onclick: () => { editing = p.id; draw(); m.body.querySelector('.cycle-list input').focus(); }}, icon('edit')),
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Delete the period of ' + dateMedium(p.start), onclick: () => save('cycle.delete', {period_id: p.id}, 'Period deleted')}, icon('trash'))]))) : h('p', {class: 'detail-empty'}, 'No period yet. Add the last one you remember.'),
      h('h3', {class: 'mini-title'}, 'Usual lengths'),
      h('p', {class: 'form-note'}, own ? 'Your own cycles count: ' + c.usual.length_days + ' days on average, with ' + c.usual.period_days + ' days of bleeding. The numbers below are used only without them.' : 'These are used until three periods are recorded; then your own average is.'),
      h('div', {class: 'fd-form cycle-form'}, field('Days in a cycle', length), field('Days of a period', days), h('button', {type: 'button', class: 'btn', onclick: () => {
        const args = Object.fromEntries([['length_days', length], ['period_days', days]].filter(([k, el]) => Number(el.value) !== c[k]).map(([k, el]) => [k, Math.round(Number(el.value))]));
        if (!Object.keys(args).length) { m.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}); return; }
        save('cycle.set', args, 'Usual lengths saved');
      }}, 'SAVE')),
      h('label', {class: 'switch-line'}, h('input', {type: 'checkbox', checked: c.tracking, onchange: ev => save('cycle.set', {tracking: ev.target.checked}, ev.target.checked ? 'The diary shows your cycle' : 'The diary no longer shows your cycle')}), 'Show the cycle in the diary and its calendar'),
      h('p', {class: 'form-note'}, 'An estimate from your own dates. It is no contraception and no medical advice, and it is never shared with anyone.'));
  }
  m.foot.append(h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'DONE'));
  try { await load(); } catch (e) { clear(m.body, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e))); }
  return m;
}
