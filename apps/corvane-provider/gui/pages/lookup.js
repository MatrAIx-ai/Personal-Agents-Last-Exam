// Procedure lookup (procedures.lookup): up to ten lines, each a procedure and an optional
// tooth, for a member on a date under one network. The form has ten rows. The lines asked,
// the network and the date are kept in the address (?line=<procedure>.<tooth>, ?network=,
// ?date=), so a reload, back or a shared link shows the same answers. The procedure list
// comes from the same read (sent with no lines when none are asked); the drop-down names
// procedures only and does not hint which need a tooth. The networks to choose from come
// from eligibility.get. Each line is answered in one of four ways; a line with figures
// gives the patient's share under "Patient pays (coinsurance)" and whether the plan would
// pay on the date. A refused lookup shows the portal's sentence above the form, which then
// keeps the lines asked, and the network when it is one of the plan's.
import * as ui from '../lib/ui.js';
import * as patient from './patient-frame.js';

const ROWS = 10;
const PATIENT_PAYS = 'Patient pays (coinsurance)';
const PATIENT_PAYS_NOTE = "The patient's share of the allowed amount. Corvane pays the rest.";
// The answers' column labels; Payable's, "Payable on <date>", is made with the table. On a
// narrow screen each answer is a block whose cells carry them.
const LABELS = { line: 'Line', procedure: 'Procedure', tooth: 'Tooth', pays: PATIENT_PAYS, limit: 'Limit', paid: 'Last paid', answer: 'Answer' };

// "crown.30" -> {procedure_id: 'crown', tooth: '30'}; "cleaning" -> {procedure_id: 'cleaning'}.
// Procedure IDs have no dots.
function parseLine(text) {
  const at = text.indexOf('.');
  if (at < 0) return { procedure_id: text };
  const tooth = text.slice(at + 1);
  return tooth ? { procedure_id: text.slice(0, at), tooth } : { procedure_id: text.slice(0, at) };
}

// The answers table's parts carry their roles: the narrow layout makes them blocks, and an
// engine may then drop the table's semantics unless the roles are explicit.
const cell = (label, props, ...children) => ui.h('td', { ...props, role: 'cell', dataset: { label } }, children);

// Yes, or No with the reason and the next payable date. label: "Payable on <date>".
function payableCell(line, path, label) {
  const answer = ui.bind(ui.h('strong', { class: line.payable ? 'payable-yes' : 'payable-no' }, line.payable ? 'Yes' : 'No'), `${path}.payable`, line.payable);
  if (line.payable) return cell(label, { class: 'payable' }, answer);
  return cell(label, { class: 'payable' }, answer, ': ',
    ui.text(line.not_payable_reason, { field: `${path}.not_payable_reason` }), '. ',
    line.next_payable_date
      ? ui.h('span', { class: 'payable-next' }, 'Next payable ', ui.date(line.next_payable_date, { field: `${path}.next_payable_date` }), '.')
      : ui.bind(ui.h('span', { class: 'payable-next' }, 'No next date.'), `${path}.next_payable_date`, null));
}

function answerRow(line, index, payable) {
  const path = `lines.${index}`;
  const cells = [
    ui.h('th', { scope: 'row', role: 'rowheader', dataset: { label: LABELS.line } }, String(index + 1)),
    cell(LABELS.procedure, null, ui.text(line.procedure.name, { field: `${path}.procedure.name` })),
    cell(LABELS.tooth, null, ui.text(line.tooth, { field: `${path}.tooth` })),
  ];
  if (!line.answer) {
    // No coverage on the date: only Payable has an answer.
    cells.push(ui.h('td', { role: 'cell' }), ui.h('td', { role: 'cell' }), ui.h('td', { role: 'cell' }), payableCell(line, path, payable));
  } else if (line.answer !== 'figures') {
    // Not a covered service, not shown online, or a tooth is required: the answer is the text.
    cells.push(cell(LABELS.answer, { colspan: '4', class: 'lookup-answer' }, ui.text(line.answer_text, { field: `${path}.answer_text` })));
  } else {
    const lastPaid = line.last_paid_date
      ? ui.date(line.last_paid_date, { field: `${path}.last_paid_date` })
      : ui.bind(ui.h('span', null, 'None'), `${path}.last_paid_date`, null);
    cells.push(
      cell(LABELS.pays, { class: 'num' }, ui.percent(line.patient_pays_pct, { field: `${path}.patient_pays_pct` })),
      cell(LABELS.limit, null, line.limit ? ui.text(line.limit.text, { field: `${path}.limit.text` }) : ui.text(null, { field: `${path}.limit` })),
      cell(LABELS.paid, null, lastPaid),
      payableCell(line, path, payable));
  }
  return ui.h('tr', { role: 'row', dataset: { answer: line.answer || 'none' } }, cells);
}

function answersTable(result) {
  const noteId = 'patient-pays-note';
  const captionId = 'answers-caption';
  const payable = `Payable on ${ui.formatDate(result.date)}`;
  const column = (...label) => ui.h('th', { scope: 'col', role: 'columnheader' }, label);
  return [
    ui.h('div', { class: 'table-wrap' }, ui.h('table', { class: 'table lookup-answers', role: 'table', 'aria-labelledby': captionId },
      ui.h('caption', { id: captionId }, 'Answers under ', ui.text(result.network.name, { field: 'network.name' }), ' for ', ui.date(result.date, { field: 'date' })),
      ui.h('thead', { role: 'rowgroup' }, ui.h('tr', { role: 'row' },
        column(LABELS.line), column(LABELS.procedure), column(LABELS.tooth),
        ui.h('th', { scope: 'col', role: 'columnheader', class: 'num', 'aria-describedby': noteId }, LABELS.pays),
        column(LABELS.limit), column(LABELS.paid),
        column('Payable on ', ui.date(result.date, { field: 'date' })))),
      ui.h('tbody', { role: 'rowgroup' }, result.lines.map((line, index) => answerRow(line, index, payable))))),
    ui.h('p', { class: 'note', id: noteId }, PATIENT_PAYS_NOTE),
  ];
}

// The lookup the address asks for, as {result, refused}. A refused one (invalid_input) is
// shown above the form, which is then drawn from a lookup without the lines, keeping the
// network when it is one of the plan's views. Any other failure is shown above the page,
// and gives null.
async function lookUp(page, base, { network, lines }, views) {
  const asked = { ...base, ...(network ? { network } : {}), ...(lines.length ? { lines } : {}) };
  try {
    return { result: await page.call('procedures.lookup', asked), refused: null };
  } catch (error) {
    if (error.code !== 'invalid_input' || (!network && !lines.length)) return page.fail(error);
    const usable = views.some((view) => view.id === network);
    const result = await page.read('procedures.lookup', usable ? { ...base, network } : base);
    return result && { result, refused: error };
  }
}

// The form's ten rows, each a procedure drop-down and a tooth box, holding the lines asked.
function lineRows(procedures, lines) {
  const choices = procedures.map((procedure) => ({ value: procedure.id, label: procedure.name }));
  return Array.from({ length: ROWS }, (_, index) => {
    const line = lines[index] || {};
    const procedure = ui.field({
      label: `Line ${index + 1} procedure`, name: 'procedure', type: 'select', id: `line-${index + 1}-procedure`, hideLabel: true,
      placeholder: 'Choose a procedure', options: choices, value: line.procedure_id || '',
    });
    Array.from(procedure.control.options).slice(1).forEach((option, at) => ui.bind(option, `procedures.${at}.name`, procedures[at].name));
    const tooth = ui.field({
      label: `Line ${index + 1} tooth`, name: 'tooth', id: `line-${index + 1}-tooth`, hideLabel: true, autocomplete: 'off', value: line.tooth || '',
    });
    return { procedure, tooth };
  });
}

// The lines typed as ?line= values, or null after marking a tooth without a procedure.
function typedLines(rows) {
  const typed = [];
  let problem = null;
  for (const { procedure, tooth } of rows) {
    const id = procedure.control.value;
    const number = tooth.control.value.trim();
    const orphan = !id && Boolean(number);
    ui.setFieldError(procedure, orphan ? 'Choose a procedure for this tooth, or clear the tooth.' : null);
    if (orphan && !problem) problem = procedure;
    if (id) typed.push(number ? `${id}.${number}` : id);
  }
  if (problem) {
    problem.control.focus();
    return null;
  }
  return typed;
}

// The form: status (the refused lookup, if any), the network, the ten rows, Look up and Clear lines.
function lookupForm({ status, networkSlot, rows, onSubmit }) {
  function clear() {
    for (const { procedure, tooth } of rows) {
      procedure.control.value = '';
      tooth.control.value = '';
      ui.setFieldError(procedure, null);
    }
    rows[0].procedure.control.focus();
  }
  const form = ui.h('form', { class: 'form lookup-form', novalidate: true, 'aria-label': 'Procedure lookup' },
    ui.h('div', { class: 'form-status' }, status),
    networkSlot,
    ui.h('div', { class: 'table-wrap' }, ui.h('table', { class: 'table lookup-lines' },
      ui.h('caption', null, 'Lines to look up'),
      ui.h('thead', null, ui.h('tr', null, ui.h('th', { scope: 'col' }, 'Line'), ui.h('th', { scope: 'col' }, 'Procedure'), ui.h('th', { scope: 'col' }, 'Tooth'))),
      ui.h('tbody', null, rows.map(({ procedure, tooth }, index) => ui.h('tr', null,
        ui.h('th', { scope: 'row' }, String(index + 1)), ui.h('td', null, procedure), ui.h('td', null, tooth)))))),
    ui.h('p', { class: 'field-hint' }, 'Up to ten lines at a time. Tooth: 1 to 32, or A to T.'),
    ui.h('div', { class: 'form-actions' },
      ui.button({ label: 'Look up', type: 'submit' }),
      ui.button({ label: 'Clear lines', variant: 'secondary', onClick: clear })));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onSubmit();
  });
  return form;
}

export async function render(ctx) {
  const lines = ctx.query.getAll('line').filter(Boolean).map(parseLine);
  const network = ctx.query.get('network') || null;
  const base = patient.args(ctx, ['date']);
  // Update beside the date sends the date; once the form is drawn, Update and Look up both
  // send the date, the network and the lines typed.
  let submit = () => ctx.setQuery({ date: patient.chosenDate(ctx, dateForm) });
  const dateForm = patient.dateForm(ctx, { apply: () => submit() });
  const page = patient.frame(ctx, { current: 'lookup', controls: dateForm });
  const networkSlot = ui.h('div', { class: 'lookup-network' });
  const eligibility = await page.read('eligibility.get', base, networkSlot);
  if (!eligibility) return;
  const looked = await lookUp(page, base, { network, lines }, eligibility.views);
  if (!looked) return;
  const { result, refused } = looked;
  page.show(result, [patient.dateItem(result), patient.networkItem(result)]);

  const { views } = eligibility;
  const networkField = ui.field({
    label: 'Network', name: 'network', type: 'select', id: 'lookup-network', value: result.network.id,
    options: views.map((view) => ({ value: view.id, label: view.name })),
  });
  Array.from(networkField.control.options).forEach((option, index) => ui.bind(option, `views.${index}.name`, views[index].name));
  networkSlot.append(networkField);

  const rows = lineRows(result.procedures, lines);
  submit = () => {
    const typed = typedLines(rows);
    if (!typed) return;
    const chosen = networkField.control.value;
    // The network goes into the address once the address has one or another is chosen.
    ctx.setQuery({ date: patient.chosenDate(ctx, dateForm), network: (network || chosen !== result.network.id) ? chosen : null, line: typed });
  };
  // Lines past the tenth, from an address, have no row to keep them.
  const dropped = lines.length > ROWS ? ui.h('p', null, 'Only the first ten lines are kept in the form.') : null;
  const form = lookupForm({ status: refused ? ui.errorNotice(refused, { children: dropped }) : dropped, networkSlot, rows, onSubmit: () => submit() });

  ui.append(page.content, [
    !refused && result.lines.length ? ui.section({ title: 'Answers', children: answersTable(result) }) : null,
    ui.section({ title: 'Look up procedures', children: form }),
  ]);
}
