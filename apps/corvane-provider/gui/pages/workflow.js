// Pieces the Estimates, Claims, Provider Services messages and Documents and notices
// pages share: member names, status badges, the status filter and pages of a list, what a
// page does when a send meets a conflict, the list and the page of a claim or an estimate
// with its lines, and the form that sends a new claim or estimate.
//
// The element that holds a read's values carries data-call (callAttribute: the read's name
// and arguments), and each value in it data-field, its path in that read's result.
import * as ui from '../lib/ui.js';
import { callAttribute } from './patient-frame.js';
import { mountSearch } from './search-form.js';

export { callAttribute };

const PAGE_SIZE = 25;
const MAX_LINES = 10;

const CONFLICT = 'This information changed after the page was loaded, so nothing was sent. '
  + 'The page now shows the current information and keeps what you typed. Review it and send again.';
const CHANGED = 'This information changed after the page was loaded, so nothing was changed. '
  + 'The page now shows the current information. Review it and try again.';

// "Sofía Peña", each part bound to its field.
export function memberName(member, path) {
  return [ui.text(member.first_name, { field: `${path}.first_name` }), ' ', ui.text(member.last_name, { field: `${path}.last_name` })];
}

// The patient of a list row: the name and, under it, the member ID.
export function patientCell(member, path) {
  return ui.h('span', { class: 'person' },
    ui.h('span', null, memberName(member, path)),
    ui.h('span', { class: 'person-id' }, 'Member ID ', ui.text(member.member_id, { field: `${path}.member_id` })));
}

// The member's name as a link to the member's pages.
export function patientLink(ctx, member, path) {
  return ui.h('a', { href: ctx.href('eligibility', { id: member.member_id }) }, memberName(member, path));
}

// statuses: {value: {label, tone}}.
export function statusBadge(statuses, value, field) {
  const status = statuses[value] || { label: ui.humanize(value), tone: 'neutral' };
  return ui.badge(status.label, { tone: status.tone, field, raw: value });
}

export function backLink(href, label) {
  return ui.h('p', { class: 'backlink' }, ui.link(href, label));
}

// A read of one record by its ID. When the ID names nothing, the page says so and
// the result is null.
export async function readOne(ctx, name, args) {
  try {
    return await ctx.read(name, args);
  } catch (error) {
    if (error.code !== 'not_found') throw error;
    ctx.root.append(ui.errorNotice(error));
    return null;
  }
}

// The status filter of a list page. The choice lives in the address (?status=), so a
// reload, Back and a shared link show the same list.
export function statusFilter(ctx, { label, statuses, current }) {
  const items = [{ value: null, label: 'All' }, ...Object.entries(statuses).map(([value, status]) => ({ value, label: status.label }))];
  return ui.subnav({
    label,
    className: 'status-filter',
    items: items.map((item) => ({ href: ctx.href(ctx.route.id, {}, { status: item.value }), label: item.label, current: item.value === current })),
  });
}

// One page of a list, kept in the address as ?page=. pager is null for a single page.
export function paged(ctx, rows) {
  const { rows: shown, page, pageCount, offset } = ui.paginate(rows || [], ctx.query.get('page'), PAGE_SIZE);
  const pager = ui.pager({ page, pageCount, onPage: (next) => ctx.setQuery({ page: next > 1 ? next : null }) });
  return { shown, offset, pager };
}

// ---------------------------------------------------------------- a send that meets a conflict

// What the person typed when a send met a conflict, for the next draw of the same address.
let kept = null;

// The values conflict() kept for this page, once; null when there are none.
export function takeKept(ctx) {
  const values = kept && kept.url === ctx.url ? kept.values : null;
  kept = null;
  return values;
}

// A send refused with stale_version: the data changed after the page read it, and nothing
// was stored. Reads again, so that the next send carries the current version: read is the
// page's own read, and a page without one reads the practice account. Then draws the page
// again under the conflict alert, with what the person typed (values, which takeKept gives
// back). When that read fails, status shows its error and the page stays as it is.
export async function conflict(ctx, error, { read = () => ctx.read('practice.get'), values = null, status }) {
  try {
    await read();
  } catch (failure) {
    if (ctx.isCurrent()) status.replaceChildren(ui.errorNotice(failure));
    return;
  }
  if (!ctx.isCurrent()) return;
  kept = values ? { url: ctx.url, values } : null;
  await ctx.refresh({ flash: { kind: 'error', code: error.code, text: values ? CONFLICT : CHANGED } });
}

// ---------------------------------------------------------------- lines of a claim or an estimate

function outcome(line, path, outcomes) {
  if (!line.outcome) return ui.text(null, { field: `${path}.outcome` });
  const shown = outcomes[line.outcome] || { label: ui.humanize(line.outcome), tone: 'neutral' };
  return ui.h('span', { class: 'outcome' },
    ui.badge(shown.label, { tone: shown.tone, field: `${path}.outcome`, raw: line.outcome }),
    line.note ? ui.text(line.note, { field: `${path}.note`, className: 'outcome-text' }) : null);
}

// The lines and their totals, as the read gives them. amounts: [{key, label}] for what
// Corvane pays and what the patient owes, in that order; outcomes: {paid|denied: {label,
// tone}}. A denied line has no amounts: its reason fills their four cells. Before pricing
// the amounts are empty.
export function linesTable({ caption, item, path, amounts, outcomes }) {
  const priced = ['allowed_cents', 'deductible_cents', ...amounts.map((amount) => amount.key)];
  const headings = ['Line', 'Procedure', 'Tooth', 'Fee', 'Allowed', 'Deductible', ...amounts.map((amount) => amount.label), 'Result'];
  const numeric = new Set(['Line', 'Fee', 'Allowed', 'Deductible', ...amounts.map((amount) => amount.label)]);
  const money = (cents, field) => ui.h('td', { class: 'num' }, ui.money(cents, { field }));
  const rows = item.lines.map((line, index) => {
    const at = `${path}.lines.${index}`;
    return ui.h('tr', null,
      ui.h('td', { class: 'num' }, ui.text(line.line_no, { field: `${at}.line_no` })),
      ui.h('td', null, ui.text(line.procedure.name, { field: `${at}.procedure.name` })),
      ui.h('td', null, ui.text(line.tooth, { field: `${at}.tooth` })),
      money(line.fee_cents, `${at}.fee_cents`),
      line.outcome === 'denied'
        ? ui.h('td', { colspan: String(priced.length), class: 'line-reason' }, ui.text(line.reason, { field: `${at}.reason` }))
        : priced.map((key) => money(line[key], `${at}.${key}`)),
      ui.h('td', null, outcome(line, at, outcomes)));
  });
  const table = ui.h('table', { class: 'table lines-table' },
    ui.h('caption', { class: 'sr-only' }, caption),
    ui.h('thead', null, ui.h('tr', null, headings.map((label) => ui.h('th', { scope: 'col', class: numeric.has(label) ? 'num' : null }, label)))),
    ui.h('tbody', null, rows.length ? rows : ui.h('tr', { class: 'empty-row' }, ui.h('td', { colspan: String(headings.length) }, 'There are no lines.'))),
    ui.h('tfoot', null, ui.h('tr', null,
      ui.h('th', { scope: 'row', colspan: '3' }, 'Total'),
      ['fee_cents', ...priced].map((key) => money(item.totals[key], `${path}.totals.${key}`)),
      ui.h('td'))));
  return ui.h('div', { class: 'table-wrap' }, table);
}

// ---------------------------------------------------------------- claims and estimates

// kind, the words and keys of claims or of estimates (see claims.js and estimates.js):
//   rows, item, idKey          the list in a list read, the record in a read, its ID
//   list, get, create, close   operations; close is claims.void or estimates.cancel
//   route, listRoute, newRoute the record's page, the list and the new form
//   heading, numberLabel, plural, none, newLabel, backLabel, filterLabel
//   statuses, amounts, outcomes, notes
//   columns: [key, label] of the list's date columns; after: those after the amounts
//   facts: [label, key, 'date' | 'datetime'] of the record's dates, each shown once set
//   closable, closeLabel, closed(record)   the status that can be closed, its button, the notice after

// The list, newest first, with the status filter.
export async function recordList(ctx, kind) {
  const status = kind.statuses[ctx.query.get('status')] ? ctx.query.get('status') : null;
  const args = status ? { status } : {};
  ctx.actions.append(ui.linkButton({ href: ctx.href(kind.newRoute), label: kind.newLabel, deniedReason: ctx.deniedReason(kind.create) }));
  const result = await ctx.read(kind.list, args);
  const { shown, offset, pager } = paged(ctx, result[kind.rows]);
  const path = (index) => `${kind.rows}.${offset + index}`;
  const label = status ? kind.statuses[status].label : null;
  const dates = (pairs) => (pairs || []).map(([key, title]) => ({ key, label: title, field: key, format: 'date' }));
  const table = ui.table({
    caption: `${label ? `${label} ${kind.plural}` : kind.plural[0].toUpperCase() + kind.plural.slice(1)}, newest first`,
    captionHidden: true,
    rows: shown,
    rowsField: kind.rows,
    indexOffset: offset,
    empty: label ? `There are no ${label.toLowerCase()} ${kind.plural}.` : kind.none,
    columns: [
      { key: kind.idKey, label: kind.heading, field: kind.idKey, header: true, render: (row) => ui.link(ctx.href(kind.route, { id: row[kind.idKey] }), row[kind.idKey]) },
      { key: 'member', label: 'Patient', render: (row, index) => patientCell(row.member, `${path(index)}.member`) },
      { key: 'provider', label: 'Provider', field: 'provider.name' },
      ...dates(kind.columns),
      { key: 'status', label: 'Status', render: (row, index) => statusBadge(kind.statuses, row.status, `${path(index)}.status`) },
      { key: 'fee_cents', label: 'Fee', field: 'fee_cents', format: 'money', align: 'end' },
      ...kind.amounts.map((amount) => ({ key: amount.key, label: amount.label, field: amount.key, format: 'money', align: 'end' })),
      ...dates(kind.after),
    ],
  });
  ui.append(ctx.root, [
    statusFilter(ctx, { label: kind.filterLabel, statuses: kind.statuses, current: status }),
    callAttribute(table, kind.list, args),
    pager,
  ]);
}

// Void claim or Cancel estimate: the write, then the record read again under a notice.
function closeButton(ctx, kind, args, slot) {
  const button = ui.button({ label: kind.closeLabel, variant: 'danger', deniedReason: ctx.deniedReason(kind.close) });
  button.button.addEventListener('click', async () => {
    slot.replaceChildren();
    try {
      const answer = await ui.withBusy(button, () => ctx.write(kind.close, args));
      await ctx.refresh({ flash: kind.closed(answer[kind.item]) });
    } catch (error) {
      if (!ctx.isCurrent()) return;
      if (error.code === 'stale_version') {
        await conflict(ctx, error, { read: () => ctx.read(kind.get, args), status: slot });
      } else if (error.code === 'invalid_state') {
        // The record moved on meanwhile and can no longer be closed: show it as it is now.
        await ctx.refresh({ flash: { kind: 'error', code: error.code, text: ui.errorText(error) } });
      } else {
        slot.replaceChildren(ui.errorNotice(error));
      }
    }
  });
  return button;
}

// One claim or estimate: its details, its lines and their totals.
export async function recordDetail(ctx, kind) {
  ctx.root.append(backLink(ctx.href(kind.listRoute), kind.backLabel));
  const args = { [kind.idKey]: ctx.params.id };
  const result = await readOne(ctx, kind.get, args);
  if (!result) return;
  const record = result[kind.item];
  const id = record[kind.idKey];
  const path = kind.item;
  ctx.setTitle(`${kind.heading} ${id}`);
  const slot = ui.h('div', { class: 'form-status' });
  const dated = ([label, key, format]) => (record[key] ? {
    label, value: format === 'date' ? ui.formatDate(record[key]) : ui.formatDateTime(record[key]), field: `${path}.${key}`, raw: record[key],
  } : null);
  ui.append(ctx.root, [
    callAttribute(ui.section({
      title: `${kind.heading} details`,
      actions: [
        record.status === kind.closable ? closeButton(ctx, kind, args, slot) : null,
        ui.linkButton({ href: ctx.href('message-new', {}, { [kind.item]: id }), label: 'Ask Provider Services', variant: 'secondary', deniedReason: ctx.deniedReason('threads.send') }),
      ],
      children: [
        slot,
        ui.facts([
          { label: kind.numberLabel, value: id, field: `${path}.${kind.idKey}`, raw: id },
          { label: 'Status', value: statusBadge(kind.statuses, record.status, `${path}.status`) },
          { label: 'Patient', value: patientLink(ctx, record.member, `${path}.member`) },
          { label: 'Member ID', value: record.member.member_id, field: `${path}.member.member_id`, raw: record.member.member_id },
          { label: 'Date of birth', value: ui.formatDate(record.member.date_of_birth), field: `${path}.member.date_of_birth`, raw: record.member.date_of_birth },
          { label: 'Treating provider', value: record.provider.name, field: `${path}.provider.name`, raw: record.provider.name },
          ...kind.facts.map(dated),
          record.network ? { label: 'Priced under', value: record.network.name, field: `${path}.network.name`, raw: record.network.name } : null,
        ]),
        kind.notes[record.status] ? ui.h('p', { class: 'note' }, kind.notes[record.status]) : null,
      ],
    }), kind.get, args),
    callAttribute(ui.section({
      title: 'Procedures',
      children: linesTable({ caption: `Lines of ${kind.item} ${id}`, item: record, path, amounts: kind.amounts, outcomes: kind.outcomes }),
    }), kind.get, args),
  ]);
}

// ---------------------------------------------------------------- finding the member

// A new claim or estimate is for one member. From a patient's page the address carries
// ?member=<ID> and the form opens at once. Opened directly, the page first finds the member
// with the patient search form; choosing one puts the member in the address.
async function memberStep(ctx, config) {
  const holder = ui.h('div', { class: 'stack' });
  ctx.root.append(ui.section({
    title: 'Find the patient',
    className: 'member-step',
    children: [
      ui.h('p', { class: 'note' }, `${/^[aeiou]/.test(config.noun) ? 'An' : 'A'} ${config.noun} is for one member. Search with the date of birth and either the member ID or the name, then choose the patient.`),
      holder,
    ],
  }));
  await mountSearch(holder, ctx, { onChoose: (member) => ctx.setQuery({ member: member.member_id }) });
}

// ---------------------------------------------------------------- the request form

// A message under a group of controls, read out when it appears.
export function errorSlot() {
  const slot = ui.h('p', { class: 'field-error', hidden: true });
  slot.show = (message) => {
    slot.textContent = message || '';
    slot.hidden = !message;
    if (message) slot.setAttribute('role', 'alert');
    else slot.removeAttribute('role');
  };
  return slot;
}

// Up to ten lines, each a procedure, an optional tooth and the practice's fee.
function linesEditor(procedures, initial, disabled) {
  const choices = procedures.map((procedure) => ({ value: procedure.id, label: procedure.name }));
  const body = ui.h('tbody');
  const message = errorSlot();
  let rows = [];
  const read = () => rows.map((row) => ({ procedure: row.procedure.control.value, tooth: row.tooth.control.value, fee: row.fee.control.value }));
  const add = ui.button({
    label: 'Add a line',
    variant: 'secondary',
    disabled,
    onClick: () => {
      draw([...read(), { procedure: '', tooth: '', fee: '' }]);
      rows[rows.length - 1].procedure.control.focus();
    },
  });

  function row(value, index, count) {
    const n = index + 1;
    const procedure = ui.field({ label: `Line ${n} procedure`, hideLabel: true, name: 'procedure', type: 'select', placeholder: 'Choose a procedure', options: choices, value: value.procedure, disabled });
    const tooth = ui.field({ label: `Line ${n} tooth`, hideLabel: true, name: 'tooth', value: value.tooth, maxlength: 2, autocomplete: 'off', disabled, className: 'field-tooth' });
    const fee = ui.field({ label: `Line ${n} fee`, hideLabel: true, name: 'fee', value: value.fee, inputmode: 'decimal', autocomplete: 'off', placeholder: '0.00', disabled, className: 'field-fee' });
    const remove = count > 1 ? ui.button({
      label: ['Remove', ui.srOnly(` line ${n}`)],
      variant: 'link',
      disabled,
      onClick: () => {
        const values = read();
        values.splice(index, 1);
        draw(values);
        add.focus();
      },
    }) : null;
    return {
      procedure, tooth, fee,
      element: ui.h('tr', null, ui.h('th', { scope: 'row', class: 'num' }, String(n)),
        ui.h('td', null, procedure), ui.h('td', null, tooth), ui.h('td', null, fee), ui.h('td', null, remove)),
    };
  }

  function draw(values) {
    rows = values.map((value, index) => row(value, index, values.length));
    body.replaceChildren(...rows.map((item) => item.element));
    add.disabled = Boolean(disabled) || values.length >= MAX_LINES;
  }
  draw(initial && initial.length ? initial : [{ procedure: '', tooth: '', fee: '' }]);

  // Draws the lines again without the empty ones, so that a row's number is its line
  // number in the request, and a refusal that names a line names that row. Drawing makes
  // new controls, so the focus moves with the lines: an entry of a kept row keeps it, and an
  // empty row passes it to the row that takes its place, else to Add a line.
  function dropEmpty() {
    const values = read();
    const kept = values.map((value) => Object.values(value).some((text) => text.trim()));
    if (kept.every(Boolean)) return;
    const active = document.activeElement;
    const focused = rows.findIndex((item) => item.element.contains(active));
    const part = focused < 0 ? null : ['procedure', 'tooth', 'fee'].find((key) => rows[focused][key].contains(active));
    draw(values.filter((_, index) => kept[index]));
    if (focused < 0) return;
    const next = rows[kept.slice(0, focused).filter(Boolean).length];
    if (next) next[kept[focused] && part ? part : 'procedure'].control.focus();
    else add.focus();
  }

  const table = ui.h('table', { class: 'table lines-editor' },
    ui.h('caption', { class: 'sr-only' }, 'Procedures'),
    ui.h('thead', null, ui.h('tr', null,
      ui.h('th', { scope: 'col', class: 'num' }, 'Line'),
      ui.h('th', { scope: 'col' }, 'Procedure'),
      ui.h('th', { scope: 'col' }, 'Tooth'),
      ui.h('th', { scope: 'col' }, 'Fee ($)'),
      ui.h('th', { scope: 'col' }, ui.srOnly('Remove')))),
    body);
  const element = ui.h('div', { class: 'field lines-field' },
    ui.h('p', { class: 'field-label' }, 'Procedures'),
    ui.h('p', { class: 'field-hint' }, `Up to ${MAX_LINES} lines. Give the tooth (1-32 or A-T) for a procedure on one tooth, and the practice's fee in dollars.`),
    ui.h('div', { class: 'table-wrap' }, table),
    message,
    ui.h('div', { class: 'cluster' }, add));
  return { element, read, rows: () => rows, message, dropEmpty };
}

// The new claim and new estimate forms. config:
//   noun          'claim' or 'estimate request', for sentences
//   operation     the write: 'claims.submit' or 'estimates.request'
//   dateKey       the write's date argument; dateLabel its label
//   formLabel, submitLabel
//   itemKey, idKey, detailRoute   where the new record is in the result and its page
//   receipt(item) the notice shown on the new record's page
export async function requestForm(ctx, config) {
  const memberId = (ctx.query.get('member') || '').trim();
  if (!memberId) return memberStep(ctx, config);
  const lookup = { member_id: memberId, lines: [] };
  let result;
  try {
    result = await ctx.read('procedures.lookup', lookup);
  } catch (error) {
    if (error.code !== 'not_found' && error.code !== 'invalid_input') throw error;
    ctx.root.append(ui.errorNotice(error));
    return memberStep(ctx, config);
  }
  const { providers } = ctx.practice.practice;
  const typed = takeKept(ctx);
  const member = result.member;
  const denied = ctx.deniedReason(config.operation);

  const status = ui.h('div', { class: 'form-status' });
  const provider = ui.field({
    label: 'Treating provider', name: 'provider_id', type: 'select', placeholder: 'Choose a provider', disabled: Boolean(denied),
    options: providers.map((item) => ({ value: item.id, label: item.name })), value: typed ? typed.provider : '',
  });
  const date = ui.field({ label: config.dateLabel, name: config.dateKey, type: 'date', value: typed ? typed.date : '', readonly: Boolean(denied) });
  const lines = linesEditor(result.procedures, typed ? typed.lines : null, Boolean(denied));
  const submit = ui.button({ label: config.submitLabel, type: 'submit', deniedReason: denied });
  const form = ui.h('form', { class: 'form request-form', novalidate: true, 'aria-label': config.formLabel },
    status,
    ui.h('div', { class: 'grid cols-2' }, provider, date),
    lines.element,
    ui.h('div', { class: 'form-actions' }, submit));

  // The first control that needs attention, or null when the entries can be sent.
  function check() {
    let first = null;
    const flag = (wrapper, message) => {
      ui.setFieldError(wrapper, message);
      first = first || wrapper.control;
    };
    for (const wrapper of [provider, date, ...lines.rows().flatMap((row) => [row.procedure, row.tooth, row.fee])]) ui.setFieldError(wrapper, null);
    lines.message.show(null);
    if (!provider.control.value) flag(provider, 'Choose the treating provider.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.control.value)) flag(date, `Enter the ${config.dateLabel.toLowerCase()}.`);
    const filled = lines.rows().filter((row) => [row.procedure, row.tooth, row.fee].some((item) => item.control.value.trim()));
    if (!filled.length) {
      lines.message.show('Add at least one procedure.');
      first = first || lines.rows()[0].procedure.control;
    }
    for (const row of filled) {
      if (!row.procedure.control.value) flag(row.procedure, 'Choose a procedure.');
      if (!ui.parseMoney(row.fee.control.value)) flag(row.fee, 'Enter the fee in dollars, for example 125.00.');
    }
    return { first };
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (denied) return;
    status.replaceChildren();
    const { first } = check();
    if (first) {
      status.replaceChildren(ui.notice({ kind: 'error', text: 'Some entries need attention. See the messages below.' }));
      first.focus();
      return;
    }
    lines.dropEmpty();
    const request = {
      member_id: member.member_id,
      provider_id: provider.control.value,
      [config.dateKey]: date.control.value,
      lines: lines.rows().map((row) => {
        const tooth = row.tooth.control.value.trim();
        return { procedure_id: row.procedure.control.value, ...(tooth ? { tooth } : {}), fee_cents: ui.parseMoney(row.fee.control.value) };
      }),
    };
    try {
      const answer = await ui.withBusy(submit, () => ctx.write(config.operation, request));
      const item = answer[config.itemKey];
      await ctx.navigate(ctx.href(config.detailRoute, { id: item[config.idKey] }), { flash: config.receipt(item) });
    } catch (error) {
      if (!ctx.isCurrent()) return;
      if (error.code === 'stale_version') {
        await conflict(ctx, error, {
          read: () => ctx.read('procedures.lookup', lookup),
          values: { provider: provider.control.value, date: date.control.value, lines: lines.read() },
          status,
        });
        return;
      }
      status.replaceChildren(ui.errorNotice(error));
    }
  });

  ui.append(ctx.root, [
    callAttribute(ui.section({
      title: 'Patient',
      actions: ui.link(ctx.href(ctx.route.id), 'Choose another patient'),
      children: ui.facts([
        { label: 'Name', value: memberName(member, 'member') },
        { label: 'Member ID', value: member.member_id, field: 'member.member_id', raw: member.member_id },
        { label: 'Date of birth', value: ui.formatDate(member.date_of_birth), field: 'member.date_of_birth', raw: member.date_of_birth },
        { label: 'Plan', value: member.plan.name, field: 'member.plan.name', raw: member.plan.name },
        { label: 'Coverage today', value: member.coverage_status, field: 'member.coverage_status', raw: member.coverage_status },
      ]),
    }), 'procedures.lookup', lookup),
    ui.section({ title: config.formLabel, children: form }),
  ]);
}
