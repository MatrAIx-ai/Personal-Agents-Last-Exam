// The frame of the six patient pages: Eligibility, Benefits summary, Limitations and
// exclusions, Procedure lookup, Totals and Service history.
//
//   const page = frame(ctx, {current, controls});   // draws the frame into ctx.root
//   const result = await page.read(name, args);     // null after showing a failed read
//   page.show(result, items);                       // patient header and "answers for" line
//   page.content.append(...);                       // the page's own part
//
// - The patient header names the member as the plan registers them, from the echo of the
//   page's own read, and links to a new estimate and a new claim for the member (disabled,
//   with the reason, when the access does not allow those writes).
// - The sub-navigation links the six pages and keeps the address's date and network.
// - controls is the page's form beside it: usually dateForm(ctx), the date control with
//   its Update button.
// - The "answers for" line prints the date, and the network, the page answers for, and
//   says when a read used a default (the read's `defaulted`).
//
// Parity markup: the element that holds a read's values has data-call, the read as JSON
// {"name": <full operation name>, "arguments": {...}}; each value in it has data-field (its
// path in that read's result) and data-value (ui.bind). A value belongs to the call of its
// nearest data-call ancestor.
import * as ui from '../lib/ui.js';

export const SECTIONS = [
  { route: 'eligibility', label: 'Eligibility' },
  { route: 'benefits', label: 'Benefits summary' },
  { route: 'limitations', label: 'Limitations and exclusions' },
  { route: 'lookup', label: 'Procedure lookup' },
  { route: 'totals', label: 'Totals' },
  { route: 'history', label: 'Service history' },
];

const STATUS_TONE = { Active: 'success', 'Not yet effective': 'info', Terminated: 'danger' };

// Marks element as holding the values of one read.
export function callAttribute(element, name, args) {
  element.dataset.call = JSON.stringify({ name: `corvane-provider.${name}`, arguments: args });
  return element;
}

// The address's date and network, which the sub-navigation keeps from page to page.
export function kept(ctx) {
  const query = {};
  for (const key of ['date', 'network']) if (ctx.query.get(key)) query[key] = ctx.query.get(key);
  return query;
}

// Arguments of a patient read: member_id and the keys of the address that are set.
export function args(ctx, keys = []) {
  const result = { member_id: ctx.params.id };
  for (const key of keys) if (ctx.query.get(key)) result[key] = ctx.query.get(key);
  return result;
}

// "Daniel Peña", each part bound to its path.
export function names(person, path) {
  return [ui.text(person.first_name, { field: `${path}.first_name` }), ' ', ui.text(person.last_name, { field: `${path}.last_name` })];
}

export function statusBadge(status, field = 'member.coverage_status') {
  return ui.badge(status, { tone: STATUS_TONE[status] || 'neutral', field, raw: status });
}

// A note saying that an input took its default; bound to its entry in `defaulted`.
export function defaultedNote(result, key, text) {
  const index = (result.defaulted || []).indexOf(key);
  return index < 0 ? null : ui.bind(ui.h('span', { class: 'defaulted' }, ` (${text})`), `defaulted.${index}`, key);
}

// "Answers for" items shared by several pages.
export function dateItem(result) {
  return { label: 'Date', value: [ui.date(result.date, { field: 'date' }), defaultedNote(result, 'date', 'today; no date was chosen')] };
}

export function networkItem(result) {
  return {
    label: 'Network',
    value: [ui.text(result.network.name, { field: 'network.name' }), defaultedNote(result, 'network', "the plan's first network; no network was chosen")],
  };
}

// The alert of a read whose `figures` is null: the member is not covered on the date.
// what: "benefits" or "totals".
export function noFigures(result, what) {
  return ui.bind(ui.notice({
    kind: 'warning',
    title: `No ${what} are shown for this date`,
    children: ui.h('p', null, 'On ', ui.date(result.date, { field: 'date' }), ' the member\'s coverage status is ',
      ui.text(result.member.coverage_status, { field: 'member.coverage_status' }), '.'),
  }), 'figures', null);
}

// The date control. extra: more fields for the same Update. apply(values, form) replaces
// the default, which puts the chosen date in the address.
export function dateForm(ctx, { extra = [], apply } = {}) {
  const date = ui.field({ label: 'Date', name: 'date', type: 'date', value: ctx.query.get('date') || ctx.today, id: 'patient-date' });
  const form = ui.h('form', { class: 'date-form', novalidate: true, 'aria-label': 'Date to answer for' },
    date, extra, ui.button({ label: 'Update', type: 'submit', id: 'patient-date-update' }));
  form.dateField = date;
  date.control.addEventListener('input', () => { form.dateChanged = true; });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (apply) apply(ui.formValues(form), form);
    else ctx.setQuery({ date: chosenDate(ctx, form) });
  });
  return form;
}

// The date the control asks for. It is null while the control still shows the date a read
// defaulted to and the person has not changed it, so the page keeps following today.
export function chosenDate(ctx, form) {
  const control = form.dateField.control;
  if (!control.value) return null;
  if (!form.dateChanged && !ctx.query.get('date') && control.dataset.field === 'date' && control.value === control.dataset.value) return null;
  return control.value;
}

function patientHeader(ctx, result) {
  const { member } = result;
  const facts = [
    { label: 'Member ID', value: ui.text(member.member_id, { field: 'member.member_id' }) },
    { label: 'Date of birth', value: ui.date(member.date_of_birth, { field: 'member.date_of_birth' }) },
    { label: 'Relationship', value: ui.bind(ui.h('span', null, ui.humanize(member.relationship)), 'member.relationship', member.relationship) },
    member.relationship === 'subscriber' ? null : { label: 'Subscriber', value: names(member.subscriber, 'member.subscriber') },
    { label: 'Plan', value: ui.text(member.plan.name, { field: 'member.plan.name' }) },
    { label: ['Status on ', ui.date(result.date, { field: 'date' })], value: statusBadge(member.coverage_status) },
  ];
  const query = { member: member.member_id };
  return ui.h('section', { class: 'patient-header', 'aria-labelledby': 'patient-name' },
    ui.h('div', { class: 'patient-id' },
      ui.h('h2', { id: 'patient-name', class: 'patient-name' }, names(member, 'member')),
      ui.facts(facts, { className: 'patient-facts' })),
    ui.h('div', { class: 'patient-actions' },
      ui.linkButton({ href: ctx.href('estimate-new', {}, query), label: 'New estimate', variant: 'secondary', deniedReason: ctx.deniedReason('estimates.request') }),
      ui.linkButton({ href: ctx.href('claim-new', {}, query), label: 'New claim', variant: 'secondary', deniedReason: ctx.deniedReason('claims.submit') })));
}

export function frame(ctx, { current, controls = null }) {
  const header = ui.h('div', { class: 'patient-header-slot' });
  const status = ui.h('div', { class: 'patient-status' });
  const answer = ui.h('div', { class: 'patient-answer' });
  const content = ui.h('div', { class: 'patient-content' });
  const nav = ui.subnav({
    label: 'Patient pages',
    className: 'patient-nav',
    items: SECTIONS.map((section) => ({ href: ctx.href(section.route, { id: ctx.params.id }, kept(ctx)), label: section.label, current: section.route === current })),
  });
  const element = ui.h('div', { class: 'patient' }, header, ui.h('div', { class: 'patient-bar' }, nav, controls), status, answer, content);
  ctx.root.append(element);

  // Shows a failed read above the page, then `more` (nodes, such as a way on); gives null.
  function fail(error, ...more) {
    status.append(ui.errorNotice(error));
    if (error && error.code === 'not_found') status.append(ui.h('p', null, ui.link('/patients', 'Go to Patient search')));
    ui.append(status, more);
    return null;
  }

  // Sends a read whose values the region holds (the whole page by default); throws on failure.
  function call(name, callArgs, region = element) {
    callAttribute(region, name, callArgs);
    return ctx.read(name, callArgs);
  }

  return {
    element,
    content,
    fail,
    call,
    // A read whose failure is shown above the page and gives null.
    async read(name, callArgs, region = element) {
      try {
        return await call(name, callArgs, region);
      } catch (error) {
        return fail(error);
      }
    },
    // The patient header and the "answers for" line, from a read's echo. The date control
    // then shows the date answered for.
    show(result, items) {
      header.replaceChildren(patientHeader(ctx, result));
      answer.replaceChildren(ui.facts(items, { label: 'This page answers for', className: 'answer-for' }));
      const control = controls && controls.dateField ? controls.dateField.control : null;
      if (control) {
        control.value = result.date;
        ui.bind(control, 'date', result.date);
      }
    },
  };
}
