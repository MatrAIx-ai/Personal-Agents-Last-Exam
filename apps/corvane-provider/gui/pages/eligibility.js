// Eligibility (eligibility.get): a member's coverage on a date. Status, Covered since (the
// first day of the member's coverage, shown on this page only), the last day of coverage,
// plan and group, the benefit year that contains the date, kept apart from Covered since,
// and the plan's networks, each linking to its Benefits summary.
import * as ui from '../lib/ui.js';
import * as patient from './patient-frame.js';

export async function render(ctx) {
  const page = patient.frame(ctx, { current: 'eligibility', controls: patient.dateForm(ctx) });
  const result = await page.read('eligibility.get', patient.args(ctx, ['date']));
  if (!result) return;
  page.show(result, [patient.dateItem(result)]);
  const { plan } = result.member;
  const year = result.benefit_year;
  const date = patient.kept(ctx).date;
  ui.append(page.content, [
    ui.h('div', { class: 'grid cols-2' },
      ui.section({
        title: 'Coverage',
        children: ui.facts([
          { label: 'Status', value: patient.statusBadge(result.member.coverage_status) },
          { label: 'Covered since', value: ui.date(result.covered_since, { field: 'covered_since' }) },
          {
            label: 'Last day of coverage',
            value: result.terminated_on ? ui.date(result.terminated_on, { field: 'terminated_on' }) : ui.bind(ui.h('span', null, 'None on file'), 'terminated_on', null),
          },
          { label: 'Plan', value: ui.text(plan.name, { field: 'member.plan.name' }) },
          { label: 'Group name', value: ui.text(plan.group_name, { field: 'member.plan.group_name' }) },
          { label: 'Group number', value: ui.text(plan.group, { field: 'member.plan.group' }) },
        ]),
      }),
      ui.section({
        title: 'Benefit year',
        children: ui.facts([
          { label: 'Type', value: ui.text(year.type, { field: 'benefit_year.type' }) },
          { label: 'First day', value: ui.date(year.start, { field: 'benefit_year.start' }) },
          { label: 'Last day', value: ui.date(year.end, { field: 'benefit_year.end' }) },
        ]),
      })),
    ui.section({
      title: 'Networks',
      children: [
        ui.h('p', { class: 'note' }, 'The plan has benefits for each of these. The Benefits summary opens on the first.'),
        ui.h('ul', { class: 'view-list' }, result.views.map((view, index) => ui.h('li', null,
          ui.link(ctx.href('benefits', { id: ctx.params.id }, { date, network: view.id }), view.name, { field: `views.${index}.name`, raw: view.name })))),
      ],
    }),
  ]);
}
