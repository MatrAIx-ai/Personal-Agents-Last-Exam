// The patient search form (members.search): find a member by member ID and date of birth,
// or by last name, the first letters of the first name and date of birth. There is no list
// of members to browse. Patient search uses it, and so do the new estimate and new claim
// forms when they are opened without a member.
//
//   const search = await mountSearch(container, ctx, options);
//
//   container  the element to draw the form and its results into; its content is replaced
//   ctx        the page context; ctx.read and ctx.isCurrent are used
//   options.onChoose(member)  called when the person chooses a listed member. Each listed
//              member gets a "Choose" button. member is the members.search entry:
//              {member_id, last_name, first_name, date_of_birth, relationship,
//               subscriber: {member_id, last_name, first_name, date_of_birth}},
//              names as the plan registers them.
//   options.chooseLabel  the button text instead of "Choose"; its accessible name adds
//              the member's name, e.g. "Choose Sofía Peña"
//   options.memberHref(member)  instead of onChoose: each listed name links to this address
//   options.criteria  a search to run at once, {member_id, date_of_birth} or {last_name,
//              first_name, date_of_birth}; an incomplete one only fills the form
//   options.onSearch(criteria)  instead of searching in place, hands over the criteria
//              typed (Patient search puts them in the address and draws the page again)
//
// The promise resolves once the form, and the results of options.criteria, are drawn, to
// {form, search(criteria)}: the <form> element, and a function that runs a search in place.
// Results live in an element with data-call (the members.search call as JSON) whose values
// carry data-field paths into that call's result.
import * as ui from '../lib/ui.js';
import { names } from './patient-frame.js';

const MATCH_TEXT = {
  exact: 'One member matches.',
  family: 'The member ID belongs to one member of a family and the date of birth to another. '
    + 'Everyone on this subscriber ID is listed, the subscriber first. Each member has their own member ID.',
  multiple: 'More than one member has this name and date of birth. Check the member ID before you go on.',
  none: 'No member matches. Check the date of birth, and search with the name as the plan registers it.',
};

const MODES = [{ value: 'id', label: 'Member ID and date of birth' }, { value: 'name', label: 'Name and date of birth' }];

function modeOf(criteria) {
  return criteria && (criteria.last_name !== undefined || criteria.first_name !== undefined) && criteria.member_id === undefined ? 'name' : 'id';
}

function complete(criteria) {
  if (!criteria || !criteria.date_of_birth) return false;
  return modeOf(criteria) === 'id' ? Boolean(criteria.member_id) : Boolean(criteria.last_name && criteria.first_name);
}

function resultsView(result, options) {
  const members = result.members || [];
  const columns = [
    {
      key: 'name',
      label: 'Name as the plan registers it',
      header: true,
      render: (member, index) => (options.memberHref
        ? ui.link(options.memberHref(member), names(member, `members.${index}`))
        : names(member, `members.${index}`)),
    },
    { key: 'date_of_birth', label: 'Date of birth', format: 'date', field: 'date_of_birth' },
    { key: 'member_id', label: 'Member ID', field: 'member_id' },
    { key: 'relationship', label: 'Relationship', render: (member) => ui.humanize(member.relationship), field: 'relationship' },
    { key: 'subscriber', label: 'Subscriber', render: (member, index) => names(member.subscriber, `members.${index}.subscriber`) },
  ];
  if (options.onChoose) {
    const label = options.chooseLabel || 'Choose';
    columns.push({
      key: 'choose',
      label: ui.srOnly('Action'),
      render: (member) => {
        const button = ui.button({ label, variant: 'secondary', onClick: () => options.onChoose(member) });
        button.setAttribute('aria-label', `${label} ${member.first_name} ${member.last_name}`);
        return button;
      },
    });
  }
  return [
    ui.bind(ui.notice({ kind: result.match === 'none' ? 'warning' : 'info', text: MATCH_TEXT[result.match] || '' }), 'match', result.match),
    members.length ? ui.table({ caption: 'Members found', rowsField: 'members', rows: members, columns }) : null,
  ];
}

export async function mountSearch(container, ctx, options = {}) {
  const initial = options.criteria || {};
  let mode = modeOf(initial);
  const status = ui.h('div', { class: 'form-status' });
  const results = ui.h('div', { class: 'search-results' });

  const memberId = ui.field({ label: 'Member ID', name: 'member_id', value: initial.member_id, autocomplete: 'off' });
  const lastName = ui.field({ label: 'Last name', name: 'last_name', value: initial.last_name, autocomplete: 'off' });
  const firstName = ui.field({
    label: 'First name', name: 'first_name', value: initial.first_name, autocomplete: 'off', hint: 'At least the first three letters.',
  });
  const birth = ui.field({ label: 'Date of birth', name: 'date_of_birth', type: 'date', value: initial.date_of_birth });
  const byMode = { id: [memberId], name: [lastName, firstName] };

  function showMode() {
    for (const [key, fields] of Object.entries(byMode)) {
      for (const field of fields) {
        field.hidden = key !== mode;
        field.control.disabled = key !== mode;
      }
    }
  }

  const form = ui.h('form', { class: 'form search-form', novalidate: true, 'aria-label': 'Patient search' },
    status,
    ui.radios({ legend: 'Search by', name: 'by', value: mode, options: MODES, onChange: (value) => { mode = value; showMode(); } }),
    ui.h('div', { class: 'search-fields' }, memberId, lastName, firstName, birth),
    ui.h('div', { class: 'form-actions' }, ui.button({ label: 'Search', type: 'submit' })));
  showMode();

  // The typed criteria, or null after marking what is missing.
  function typed() {
    const values = ui.formValues(form);
    const required = mode === 'id'
      ? [[memberId, 'member_id', 'Enter the member ID.']]
      : [[lastName, 'last_name', 'Enter the last name.'], [firstName, 'first_name', 'Enter at least the first three letters of the first name.']];
    required.push([birth, 'date_of_birth', 'Enter the date of birth.']);
    let missing = null;
    for (const [field, key, message] of required) {
      const empty = !String(values[key] ?? '').trim();
      ui.setFieldError(field, empty ? message : null);
      if (empty && !missing) missing = field;
    }
    for (const field of byMode[mode === 'id' ? 'name' : 'id']) ui.setFieldError(field, null);
    if (missing) {
      missing.control.focus();
      return null;
    }
    const keys = mode === 'id' ? ['member_id', 'date_of_birth'] : ['last_name', 'first_name', 'date_of_birth'];
    return Object.fromEntries(keys.map((key) => [key, String(values[key]).trim()]));
  }

  async function search(criteria) {
    status.replaceChildren();
    results.replaceChildren(ui.loading('Searching…'));
    const call = ui.h('div', { dataset: { call: JSON.stringify({ name: 'corvane-provider.members.search', arguments: criteria }) } });
    let result;
    try {
      result = await ctx.read('members.search', criteria);
    } catch (error) {
      if (!ctx.isCurrent()) return;
      results.replaceChildren();
      status.replaceChildren(ui.errorNotice(error));
      return;
    }
    if (!ctx.isCurrent()) return;
    ui.append(call, resultsView(result, options));
    results.replaceChildren(call);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const criteria = typed();
    if (!criteria) return;
    if (options.onSearch) options.onSearch(criteria);
    else search(criteria);
  });

  container.replaceChildren(form, results);
  if (complete(initial)) {
    const keys = mode === 'id' ? ['member_id', 'date_of_birth'] : ['last_name', 'first_name', 'date_of_birth'];
    await search(Object.fromEntries(keys.map((key) => [key, initial[key]])));
  }
  return { form, search };
}
