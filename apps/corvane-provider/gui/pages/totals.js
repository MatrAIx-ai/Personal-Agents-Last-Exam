// Totals (totals.get): what a member has used in one benefit year, from the paid lines of
// the member's history with any provider, and what is left in each network: one row per
// network with its annual maximum left and its deductible left. The benefit year is the
// one that contains the date unless another is chosen (?benefit_year=, the year it starts).
import * as ui from '../lib/ui.js';
import * as patient from './patient-frame.js';

function chosenYear(ctx) {
  const text = ctx.query.get('benefit_year') || '';
  return /^[0-9]{4}$/.test(text) ? Number(text) : null;
}

// The years offered: three before today's year to the next, and any year in the address.
function yearOptions(ctx, chosen) {
  const now = Number(ctx.today.slice(0, 4));
  const years = new Set([now - 3, now - 2, now - 1, now, now + 1, chosen].filter(Boolean));
  return [{ value: '', label: 'The one that includes the date' },
    ...Array.from(years).sort((a, b) => a - b).map((year) => ({ value: String(year), label: String(year) }))];
}

function figuresView(result) {
  const { figures } = result;
  if (!figures) return patient.noFigures(result, 'totals');
  return [
    ui.section({
      title: 'Used in this benefit year',
      children: [
        ui.facts([
          { label: 'Annual maximum used', value: ui.money(figures.annual_max_used_cents, { field: 'figures.annual_max_used_cents' }) },
          { label: 'Deductible paid by the member', value: ui.money(figures.deductible_paid_member_cents, { field: 'figures.deductible_paid_member_cents' }) },
          { label: 'Deductible paid by the family', value: ui.money(figures.deductible_paid_family_cents, { field: 'figures.deductible_paid_family_cents' }) },
          { label: 'Orthodontics paid, lifetime', value: ui.money(figures.ortho_lifetime_paid_cents, { field: 'figures.ortho_lifetime_paid_cents' }) },
        ]),
        ui.h('p', { class: 'note' }, 'Payments to any provider count, in every network. Orthodontic payments count toward the orthodontic lifetime maximum only.'),
      ],
    }),
    ui.section({
      title: 'Left in each network',
      children: ui.table({
        caption: 'Annual maximum and deductible left in each network',
        captionHidden: true,
        rowsField: 'figures.views',
        rows: figures.views,
        columns: [
          { key: 'network', label: 'Network', field: 'network.name', header: true },
          { key: 'annual_max_cents', label: 'Annual maximum', field: 'annual_max_cents', format: 'money', align: 'end' },
          { key: 'annual_max_remaining_cents', label: 'Annual maximum left', field: 'annual_max_remaining_cents', format: 'money', align: 'end' },
          { key: 'deductible_individual_cents', label: 'Deductible, individual', field: 'deductible_individual_cents', format: 'money', align: 'end' },
          { key: 'deductible_family_cents', label: 'Deductible, family', field: 'deductible_family_cents', format: 'money', align: 'end' },
          { key: 'deductible_remaining_cents', label: 'Deductible left', field: 'deductible_remaining_cents', format: 'money', align: 'end' },
          { key: 'ortho_lifetime_max_cents', label: 'Orthodontic lifetime maximum', field: 'ortho_lifetime_max_cents', format: 'money', align: 'end' },
          { key: 'ortho_remaining_cents', label: 'Orthodontics left', field: 'ortho_remaining_cents', format: 'money', align: 'end' },
        ],
      }),
    }),
  ];
}

export async function render(ctx) {
  const year = chosenYear(ctx);
  const yearField = ui.field({ label: 'Benefit year starting in', name: 'benefit_year', type: 'select', id: 'patient-benefit-year', value: year ?? '', options: yearOptions(ctx, year) });
  const dateForm = patient.dateForm(ctx, {
    extra: [yearField],
    apply: (values, form) => ctx.setQuery({ date: patient.chosenDate(ctx, form), benefit_year: values.benefit_year || null }),
  });
  const page = patient.frame(ctx, { current: 'totals', controls: dateForm });
  const args = { ...patient.args(ctx, ['date']), ...(year !== null ? { benefit_year: year } : {}) };
  const result = await page.read('totals.get', args);
  if (!result) return;
  const benefitYear = result.benefit_year;
  page.show(result, [
    patient.dateItem(result),
    {
      label: 'Benefit year',
      value: [ui.date(benefitYear.start, { field: 'benefit_year.start' }), ' to ', ui.date(benefitYear.end, { field: 'benefit_year.end' }),
        ', ', ui.text(benefitYear.type, { field: 'benefit_year.type' }),
        patient.defaultedNote(result, 'benefit_year', 'the one that includes the date; none was chosen')],
    },
  ]);
  ui.append(page.content, figuresView(result));
}
