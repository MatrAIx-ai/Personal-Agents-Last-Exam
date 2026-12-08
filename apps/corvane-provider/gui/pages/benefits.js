// Benefits summary (benefits.summary): the plan version in force on a date, for one view.
// It opens on the plan's first network; the other network and "Out of network" are tabs of
// their own, kept in the address (?network=). Each percentage is the share Corvane pays,
// under the heading "Corvane pays", and every table caption names the network shown.
import * as ui from '../lib/ui.js';
import * as patient from './patient-frame.js';

const CORVANE_PAYS = 'Corvane pays';
const PAYMENT = { monthly: 'Monthly', lump_sum: 'Lump sum' };

function figuresView(result) {
  const network = () => ui.text(result.network.name, { field: 'network.name' });
  const named = (text) => [text, ', ', network()];
  const { figures } = result;
  if (!figures) return patient.noFigures(result, 'benefits');
  const ortho = figures.ortho;
  return [
    result.plan_version ? ui.facts([
      { label: 'Plan version in force from', value: ui.date(result.plan_version.effective_from, { field: 'plan_version.effective_from' }) },
    ], { className: 'plan-version' }) : null,
    ui.section({
      title: named('Maximum and deductibles'),
      level: 3,
      children: ui.facts([
        { label: 'Annual maximum', value: ui.money(figures.annual_max_cents, { field: 'figures.annual_max_cents' }) },
        { label: 'Deductible, individual', value: ui.money(figures.deductible_individual_cents, { field: 'figures.deductible_individual_cents' }) },
        { label: 'Deductible, family', value: ui.money(figures.deductible_family_cents, { field: 'figures.deductible_family_cents' }) },
      ]),
    }),
    ui.h('div', { class: 'grid cols-2' },
      ui.table({
        caption: named('What Corvane pays by category'),
        rowsField: 'figures.categories',
        rows: figures.categories,
        columns: [
          { key: 'name', label: 'Category', field: 'name', header: true },
          { key: 'corvane_pays_pct', label: CORVANE_PAYS, field: 'corvane_pays_pct', format: 'percent', align: 'end' },
        ],
      }),
      ui.table({
        caption: named('Limits of common services'),
        rowsField: 'figures.common_services',
        rows: figures.common_services,
        columns: [
          { key: 'procedure', label: 'Service', field: 'procedure.name', header: true },
          {
            key: 'limit',
            label: 'Limit',
            render: (service, index) => (service.limit
              ? ui.text(service.limit.text, { field: `figures.common_services.${index}.limit.text` })
              : ui.text(service.answer_text, { field: `figures.common_services.${index}.answer_text` })),
          },
        ],
      })),
    ortho ? ui.table({
      caption: named('Orthodontics'),
      rows: [ortho],
      columns: [
        { key: 'corvane_pays_pct', label: CORVANE_PAYS, format: 'percent', align: 'end', field: () => 'figures.ortho.corvane_pays_pct' },
        { key: 'lifetime_max_cents', label: 'Lifetime maximum', format: 'money', align: 'end', field: () => 'figures.ortho.lifetime_max_cents' },
        {
          key: 'age_limit',
          label: 'Age limit',
          render: (terms) => (terms.age_limit === null ? 'None' : `Treatment starts before age ${terms.age_limit}`),
          field: () => 'figures.ortho.age_limit',
        },
        { key: 'payment', label: 'Payment', render: (terms) => PAYMENT[terms.payment] || ui.humanize(terms.payment), field: () => 'figures.ortho.payment' },
      ],
    }) : ui.bind(ui.h('p', { class: 'note' }, 'The plan has no orthodontic benefit under ', network(), '.'), 'figures.ortho', null),
  ];
}

export async function render(ctx) {
  const page = patient.frame(ctx, { current: 'benefits', controls: patient.dateForm(ctx) });
  const args = patient.args(ctx, ['date', 'network']);
  let result;
  try {
    result = await page.call('benefits.summary', args);
  } catch (error) {
    // A network the plan does not have is refused; the way on is the plan's first network.
    return page.fail(error, error.code === 'invalid_input' && args.network
      ? ui.h('p', null, ui.link(ctx.href('benefits', { id: ctx.params.id }, { date: args.date }), "Show the plan's first network"))
      : null);
  }
  page.show(result, [patient.dateItem(result), patient.networkItem(result)]);
  const shown = result.network.id;
  const views = ui.tabs({
    label: 'Network',
    id: 'views',
    selected: shown,
    items: result.views.map((view, index) => ({ id: view.id, label: view.name, field: `views.${index}.name` })),
    onSelect: (id) => {
      if (id !== shown) ctx.setQuery({ network: id }, { keepFocus: true });
    },
  });
  ui.append(views.panel, figuresView(result));
  page.content.append(views.element);
}
