// Practice account: the practice's details, its providers, the history of changes to
// the details and Corvane's Provider Services line. Phone, address and contact name
// can be changed; the providers are changed by Provider Services, not online.
import * as ui from '../lib/ui.js';

const EDITABLE = [
  { key: 'phone', label: 'Phone', type: 'tel', autocomplete: 'tel' },
  { key: 'address', label: 'Address', type: 'text', autocomplete: 'street-address' },
  { key: 'contact_name', label: 'Contact name', type: 'text', autocomplete: 'name' },
];
const LABELS = Object.fromEntries(EDITABLE.map((item) => [item.key, item.label]));
const CONFLICT = 'The practice details changed after this page was loaded, so nothing was saved. '
  + 'The page now shows the current details and keeps what you typed in the form. Review it and save again.';

// What the person typed when a save met a conflict; the next draw of the page puts it back.
let kept = null;

function detailsForm(ctx, practice, typed) {
  const denied = ctx.deniedReason('practice.update');
  const status = ui.h('div', { class: 'form-status' });
  const fields = EDITABLE.map((item) => ui.field({
    label: item.label,
    name: item.key,
    type: item.type,
    autocomplete: item.autocomplete,
    value: typed ? typed[item.key] : practice[item.key] ?? '',
    readonly: Boolean(denied),
    field: `practice.${item.key}`,
    raw: practice[item.key] ?? null,
  }));
  const save = ui.button({ label: 'Save changes', type: 'submit', deniedReason: denied });
  const form = ui.h('form', { class: 'form', novalidate: true, 'aria-label': 'Practice details' },
    status, ...fields, ui.h('div', { class: 'form-actions' }, save));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (denied) return;
    const entered = ui.formValues(form);
    // Only the details the person changed are sent, as typed: Corvane trims them and
    // adds every detail it is sent to the change history.
    const changes = {};
    for (const item of EDITABLE) {
      const typed = String(entered[item.key] ?? '');
      if (typed.trim() !== String(practice[item.key] ?? '')) changes[item.key] = typed;
    }
    if (!Object.keys(changes).length) {
      status.replaceChildren(ui.notice({ kind: 'info', text: 'There are no changes to save.' }));
      return;
    }
    status.replaceChildren();
    try {
      await ui.withBusy(save, () => ctx.write('practice.update', changes));
    } catch (error) {
      if (error.code === 'stale_version' && ctx.isCurrent()) {
        kept = Object.fromEntries(EDITABLE.map((item) => [item.key, String(entered[item.key] ?? '')]));
        await ctx.refresh({ flash: { kind: 'error', code: error.code, text: CONFLICT } });
        return;
      }
      status.replaceChildren(ui.errorNotice(error));
      return;
    }
    await ctx.refresh({ flash: { kind: 'success', text: 'Practice details saved.' } });
  });

  return ui.section({
    title: 'Practice details',
    children: [
      ui.facts([{ label: 'Practice name', value: practice.name, field: 'practice.name', raw: practice.name ?? null }]),
      form,
    ],
  });
}

function servicesSection(insurer) {
  return ui.section({
    title: 'Corvane Provider Services',
    children: [
      ui.facts([
        { label: 'Insurer', value: insurer.name, field: 'insurer.name', raw: insurer.name ?? null },
        { label: 'Phone', value: insurer.provider_services_phone, field: 'insurer.provider_services_phone', raw: insurer.provider_services_phone ?? null },
      ]),
      ui.h('p', { class: 'note' }, 'Call Provider Services about benefits that are not shown online or to change the providers listed for the practice.'),
    ],
  });
}

function providersSection(practice) {
  const providers = Array.isArray(practice.providers) ? practice.providers : [];
  return ui.section({
    title: 'Providers',
    children: [
      providers.length
        ? ui.h('ul', null, providers.map((provider, index) => ui.h('li', null, ui.text(provider.name, { field: `practice.providers.${index}.name` }))))
        : ui.empty('No providers are listed for this practice.'),
      ui.h('p', { class: 'note' }, 'Providers are added or removed by Corvane Provider Services, not online.'),
    ],
  });
}

// One row per detail a save changed, newest save first; a save of two details gives two rows.
function historySection(practice) {
  const saves = Array.isArray(practice.changes) ? practice.changes : [];
  const rows = saves.flatMap((change, saved) => (change.fields || []).map((item, index) => ({
    ...item,
    at: change.at,
    savePath: `practice.changes.${saved}`,
    itemPath: `practice.changes.${saved}.fields.${index}`,
  })));
  return ui.section({
    title: 'Change history',
    children: ui.table({
      caption: 'Changes to the practice details, newest first',
      captionHidden: true,
      rows,
      empty: 'No changes to the practice details are on file.',
      columns: [
        { key: 'at', label: 'Changed', format: 'datetime', field: (row) => `${row.savePath}.at` },
        { key: 'field', label: 'Detail', render: (row) => LABELS[row.field] || ui.humanize(row.field), field: (row) => `${row.itemPath}.field` },
        { key: 'old_value', label: 'Before', field: (row) => `${row.itemPath}.old_value` },
        { key: 'new_value', label: 'After', field: (row) => `${row.itemPath}.new_value` },
      ],
    }),
  });
}

export async function render(ctx) {
  const typed = kept;
  kept = null;
  const result = await ctx.read('practice.get');
  const practice = result.practice || {};
  ui.append(ctx.root, [
    ui.h('div', { class: 'grid cols-2' }, detailsForm(ctx, practice, typed), servicesSection(result.insurer || {})),
    providersSection(practice),
    historySection(practice),
  ]);
}
