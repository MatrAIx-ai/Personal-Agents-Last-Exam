// Service history (history.list): the member's paid service lines with any provider, newest
// first: date, procedure, tooth, allowed amount, deductible and what Corvane paid. It names
// neither the provider nor a network. From and To narrow the dates (?from=, ?to=); the
// member's status is as of today.
import * as ui from '../lib/ui.js';
import * as patient from './patient-frame.js';

function rangeForm(ctx) {
  const from = ui.field({ label: 'From', name: 'from', type: 'date', id: 'history-from', value: ctx.query.get('from') || '' });
  const to = ui.field({ label: 'To', name: 'to', type: 'date', id: 'history-to', value: ctx.query.get('to') || '' });
  const narrowed = ctx.query.get('from') || ctx.query.get('to');
  const form = ui.h('form', { class: 'date-form', novalidate: true, 'aria-label': 'Dates of service' },
    from, to, ui.button({ label: 'Show', type: 'submit' }),
    narrowed ? ui.link(ctx.href('history', { id: ctx.params.id }, patient.kept(ctx)), 'All dates', { className: 'all-dates' }) : null);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = ui.formValues(form);
    ctx.setQuery({ from: values.from || null, to: values.to || null });
  });
  return form;
}

const bound = (value, field, empty) => (value ? ui.date(value, { field }) : ui.bind(ui.h('span', null, empty), field, null));

export async function render(ctx) {
  const page = patient.frame(ctx, { current: 'history', controls: rangeForm(ctx) });
  const args = { member_id: ctx.params.id };
  for (const key of ['from', 'to']) if (ctx.query.get(key)) args[key] = ctx.query.get(key);
  const result = await page.read('history.list', args);
  if (!result) return;
  page.show(result, [
    { label: 'Status as of', value: [ui.date(result.date, { field: 'date' }), ' (today)'] },
    { label: 'From', value: bound(result.from, 'from', 'The first service on file') },
    { label: 'To', value: bound(result.to, 'to', 'The last service on file') },
  ]);
  page.content.append(ui.section({
    title: 'Paid services',
    children: [
      ui.h('p', { class: 'note' }, 'Services Corvane paid to any provider, newest first.'),
      ui.table({
        caption: 'Paid services, newest first',
        captionHidden: true,
        rowsField: 'lines',
        rows: result.lines,
        empty: result.from || result.to ? 'No paid services are on file for these dates.' : 'No paid services are on file for this member.',
        columns: [
          { key: 'date', label: 'Date of service', field: 'date', format: 'date' },
          { key: 'procedure', label: 'Procedure', field: 'procedure.name', header: true },
          { key: 'tooth', label: 'Tooth', field: 'tooth', format: 'text' },
          { key: 'allowed_cents', label: 'Allowed amount', field: 'allowed_cents', format: 'money', align: 'end' },
          { key: 'deductible_cents', label: 'Deductible', field: 'deductible_cents', format: 'money', align: 'end' },
          { key: 'paid_cents', label: 'Corvane paid', field: 'paid_cents', format: 'money', align: 'end' },
        ],
      }),
    ],
  }));
}
