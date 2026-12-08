// Limitations and exclusions: five panels of the plan version in force on a date. They
// start closed; opening one reads it (benefits.panel), and the open panels are kept in the
// address (?panel=), so a reload opens and reads them again. The header comes from
// eligibility.get.
import * as ui from '../lib/ui.js';
import * as patient from './patient-frame.js';

// The panels in page order, with the titles benefits.panel returns.
const PANELS = [
  ['deductible', 'How the deductible applies'],
  ['waiting_periods', 'Waiting periods'],
  ['missing_tooth', 'Missing tooth clause'],
  ['coordination', 'Coordination of benefits'],
  ['alternate_benefits', 'Alternate benefits'],
];

async function panelBody(ctx, args) {
  const result = await ctx.read('benefits.panel', args);
  const { panel } = result;
  return patient.callAttribute(ui.h('div', { class: 'panel-body' },
    panel.text === null
      ? ui.bind(ui.h('p', null, 'No plan version is in force on this date.'), 'panel.text', null)
      : ui.prose(panel.text, { field: 'panel.text' }),
    result.plan_version
      ? ui.h('p', { class: 'note' }, 'Plan version in force from ', ui.date(result.plan_version.effective_from, { field: 'plan_version.effective_from' }), '.')
      : null), 'benefits.panel', args);
}

export async function render(ctx) {
  const page = patient.frame(ctx, { current: 'limitations', controls: patient.dateForm(ctx) });
  const base = patient.args(ctx, ['date']);
  const result = await page.read('eligibility.get', base);
  if (!result) return;
  page.show(result, [patient.dateItem(result)]);
  const open = new Set(ctx.query.getAll('panel'));
  const panels = PANELS.map(([id, title]) => ui.collapsible({
    title,
    id: `panel-${id}`,
    level: 2,
    load: () => panelBody(ctx, { ...base, panel: id }),
    onToggle: (expanded) => {
      if (expanded) open.add(id);
      else open.delete(id);
      ctx.setQuery({ panel: PANELS.map(([key]) => key).filter((key) => open.has(key)) }, { replace: true, render: false });
    },
  }));
  ui.append(page.content, [
    ui.h('p', { class: 'note' }, 'Each panel is the text of the plan version in force on the date. Open a panel to read it.'),
    ui.h('div', { class: 'panels' }, panels),
  ]);
  await Promise.all(PANELS.map(([id], index) => (open.has(id) ? panels[index].setExpanded(true) : null)));
}
