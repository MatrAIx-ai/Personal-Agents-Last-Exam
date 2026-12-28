// Provider Services messages: the practice's threads with Corvane Provider Services, one
// thread with its messages and a reply, and a new thread, optionally about a patient (found
// with the patient search form), a claim or an estimate (?claim= or ?estimate= fills that in).
import * as ui from '../lib/ui.js';
import * as flow from './workflow.js';
import { mountSearch } from './search-form.js';

const CORVANE = 'Corvane Provider Services';
const KINDS = { member: 'A patient', claim: 'A claim', estimate: 'An estimate' };
const NUMBERS = { claim: 'Claim number', estimate: 'Estimate number' };
const STATUSES = { open: { label: 'Open', tone: 'info' } };

function sender(ctx, from, field) {
  return ui.bind(ui.h('span', { class: 'message-from' }, from === 'corvane' ? CORVANE : ctx.practice.practice.name), field, from);
}

// What a thread is about: a patient, a claim or an estimate, each with the member's name.
function about(ctx, subject, path) {
  if (!subject) return ui.h('span', { class: 'muted' }, 'General question');
  const name = flow.memberName(subject.member, `${path}.member`);
  if (subject.kind === 'member') {
    return ui.h('span', { class: 'person' },
      ui.h('a', { href: ctx.href('eligibility', { id: subject.id }) }, name),
      ui.h('span', { class: 'person-id' }, 'Member ID ', ui.text(subject.id, { field: `${path}.id` })));
  }
  const route = subject.kind === 'claim' ? 'claim' : 'estimate';
  return ui.h('span', { class: 'person' },
    ui.h('a', { href: ctx.href(route, { id: subject.id }) },
      ui.bind(ui.h('span', null, subject.kind === 'claim' ? 'Claim' : 'Estimate'), `${path}.kind`, subject.kind), ' ',
      ui.text(subject.id, { field: `${path}.id` })),
    ui.h('span', { class: 'person-id' }, name));
}

export async function list(ctx) {
  ctx.actions.append(ui.linkButton({ href: ctx.href('message-new'), label: 'New message', deniedReason: ctx.deniedReason('threads.send') }));
  const result = await ctx.read('threads.list', {});
  const { shown, offset, pager } = flow.paged(ctx, result.threads);
  ui.append(ctx.root, [
    flow.callAttribute(ui.table({
      caption: 'Threads with Provider Services, most recent message first',
      captionHidden: true,
      rows: shown,
      rowsField: 'threads',
      indexOffset: offset,
      empty: 'There are no messages with Provider Services yet.',
      columns: [
        { key: 'subject', label: 'Subject', field: 'subject', header: true, render: (row) => ui.link(ctx.href('message', { id: row.thread_id }), row.subject) },
        { key: 'status', label: 'Status', render: (row, index) => flow.statusBadge(STATUSES, row.status, `threads.${offset + index}.status`) },
        { key: 'about', label: 'About', render: (row, index) => about(ctx, row.about, `threads.${offset + index}.about`) },
        { key: 'last_message_at', label: 'Last message', field: 'last_message_at', format: 'datetime' },
        { key: 'last_from', label: 'From', field: 'last_from', render: (row) => (row.last_from === 'corvane' ? CORVANE : ctx.practice.practice.name) },
        { key: 'message_count', label: 'Messages', field: 'message_count', align: 'end' },
      ],
    }), 'threads.list', {}),
    pager,
  ]);
}

function replyForm(ctx, thread, args, typed) {
  const denied = ctx.deniedReason('threads.send');
  const status = ui.h('div', { class: 'form-status' });
  const text = ui.field({ label: 'Your reply', name: 'text', type: 'textarea', rows: 5, value: typed ? typed.text : '', readonly: Boolean(denied) });
  const send = ui.button({ label: 'Send reply', type: 'submit', deniedReason: denied });
  const form = ui.h('form', { class: 'form', novalidate: true, 'aria-label': 'Reply to Provider Services' },
    status, text, ui.h('div', { class: 'form-actions' }, send));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (denied) return;
    status.replaceChildren();
    ui.setFieldError(text, null);
    const message = text.control.value.trim();
    if (!message) {
      ui.setFieldError(text, 'Write your reply before sending it.');
      text.control.focus();
      return;
    }
    try {
      const answer = await ui.withBusy(send, () => ctx.write('threads.send', { thread_id: thread.thread_id, text: message }));
      const last = answer.thread.messages[answer.thread.messages.length - 1];
      await ctx.refresh({ flash: { kind: 'success', title: 'Reply sent', text: `Your message was added to this thread on ${ui.formatDateTime(last.at)}. Provider Services answers in the same thread.` } });
    } catch (error) {
      if (!ctx.isCurrent()) return;
      if (error.code === 'stale_version') {
        await flow.conflict(ctx, error, { read: () => ctx.read('threads.get', args), values: { text: text.control.value }, status });
        return;
      }
      status.replaceChildren(ui.errorNotice(error));
    }
  });
  return form;
}

export async function detail(ctx) {
  const typed = flow.takeKept(ctx);
  ctx.root.append(flow.backLink(ctx.href('messages'), 'All messages'));
  const args = { thread_id: ctx.params.id };
  const result = await flow.readOne(ctx, 'threads.get', args);
  if (!result) return;
  const { thread } = result;
  ctx.setTitle(thread.subject);
  ui.append(ctx.root, [
    flow.callAttribute(ui.section({
      title: 'Messages',
      children: [
        ui.facts([
          { label: 'Subject', value: thread.subject, field: 'thread.subject', raw: thread.subject },
          { label: 'Status', value: flow.statusBadge(STATUSES, thread.status, 'thread.status') },
          { label: 'About', value: about(ctx, thread.about, 'thread.about') },
        ]),
        ui.h('ol', { class: 'messages' }, thread.messages.map((message, index) => ui.h('li', { class: ['message', `message-${message.from}`] },
          ui.h('div', { class: 'message-head' },
            sender(ctx, message.from, `thread.messages.${index}.from`),
            ui.dateTime(message.at, { field: `thread.messages.${index}.at` })),
          ui.prose(message.text, { field: `thread.messages.${index}.text` })))),
      ],
    }), 'threads.get', args),
    ui.section({ title: 'Reply', children: replyForm(ctx, thread, args, typed) }),
  ]);
}

// The patient a new message is about: the patient search form until one is chosen, then
// the patient as eligibility.get reads them, with a way to choose another.
function patientPicker(ctx) {
  const element = ui.h('div', { class: 'about-patient' });
  const message = flow.errorSlot();
  let member = null;

  async function search() {
    member = null;
    message.show(null);
    await mountSearch(element, ctx, { onChoose: (found) => choose(found.member_id) });
  }

  async function choose(memberId) {
    element.replaceChildren(ui.loading());
    message.show(null);
    const args = { member_id: memberId };
    let result;
    try {
      result = await ctx.read('eligibility.get', args);
    } catch (error) {
      if (!ctx.isCurrent()) return;
      await search();
      element.prepend(ui.errorNotice(error));
      return;
    }
    if (!ctx.isCurrent()) return;
    member = result.member;
    element.replaceChildren(
      flow.callAttribute(ui.facts([
        { label: 'Patient', value: flow.memberName(member, 'member') },
        { label: 'Member ID', value: member.member_id, field: 'member.member_id', raw: member.member_id },
        { label: 'Date of birth', value: ui.formatDate(member.date_of_birth), field: 'member.date_of_birth', raw: member.date_of_birth },
      ]), 'eligibility.get', args),
      ui.h('div', { class: 'cluster' }, ui.button({ label: 'Choose another patient', variant: 'secondary', onClick: () => search() })));
  }

  return {
    element: ui.h('div', null, element, message),
    message,
    member: () => member,
    // Draws the search, or the patient already chosen, once the part is first shown.
    start: (memberId) => (memberId ? choose(memberId) : search()),
    focus: () => {
      const target = element.querySelector('input[type="text"]:not([disabled])');
      if (target) target.focus();
    },
  };
}

export async function create(ctx) {
  const typed = flow.takeKept(ctx);
  const preset = Object.keys(NUMBERS).find((key) => ctx.query.get(key));
  const denied = ctx.deniedReason('threads.send');
  const kind = ui.field({
    label: 'About', name: 'about_kind', type: 'select', disabled: Boolean(denied),
    options: [{ value: '', label: 'Nothing specific' }, ...Object.entries(KINDS).map(([value, label]) => ({ value, label }))],
    value: typed ? typed.kind : preset || '',
  });
  const numbers = Object.fromEntries(Object.entries(NUMBERS).map(([key, label]) => [key, ui.field({
    label, name: `${key}_id`, autocomplete: 'off', readonly: Boolean(denied), hint: `As the ${key} page shows it.`,
    value: typed ? typed.numbers[key] : (key === preset ? ctx.query.get(key).trim() : ''),
  })]));
  const patient = patientPicker(ctx);
  let patientStarted = false;

  // Shows the part that names what the message is about: a number, or the patient.
  function showKind() {
    const value = kind.control.value;
    for (const [key, wrapper] of Object.entries(numbers)) wrapper.hidden = key !== value;
    patient.element.hidden = value !== 'member';
    if (value === 'member' && !patientStarted) {
      patientStarted = true;
      return patient.start(typed && typed.memberId);
    }
    return null;
  }
  kind.control.addEventListener('change', () => showKind());

  const status = ui.h('div', { class: 'form-status' });
  const subject = ui.field({ label: 'Subject', name: 'subject', value: typed ? typed.subject : '', maxlength: 150, readonly: Boolean(denied) });
  const text = ui.field({ label: 'Message', name: 'text', type: 'textarea', rows: 7, value: typed ? typed.text : '', readonly: Boolean(denied) });
  const send = ui.button({ label: 'Send message', type: 'submit', deniedReason: denied });
  const form = ui.h('form', { class: 'form', novalidate: true, 'aria-label': 'New message to Provider Services' },
    status, subject, text, ui.h('div', { class: 'form-actions' }, send));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (denied) return;
    status.replaceChildren();
    let first = null;
    const flag = (wrapper, message) => {
      ui.setFieldError(wrapper, message);
      first = first || wrapper.control;
    };
    for (const wrapper of [...Object.values(numbers), subject, text]) ui.setFieldError(wrapper, null);
    patient.message.show(null);
    const about = kind.control.value;
    let id = null;
    if (about === 'member') {
      id = patient.member() ? patient.member().member_id : null;
      if (!id) {
        patient.message.show('Find the patient and choose them.');
        first = first || patient;
      }
    } else if (about) {
      id = numbers[about].control.value.trim();
      if (!id) flag(numbers[about], `Enter the ${NUMBERS[about].toLowerCase()}.`);
    }
    const values = { subject: subject.control.value.trim(), text: text.control.value.trim() };
    if (!values.subject) flag(subject, 'Enter a subject.');
    if (!values.text) flag(text, 'Write your message.');
    if (first) {
      first.focus();
      return;
    }
    const request = { subject: values.subject, text: values.text, ...(about ? { about: { kind: about, id } } : {}) };
    try {
      const answer = await ui.withBusy(send, () => ctx.write('threads.send', request));
      const { thread } = answer;
      await ctx.navigate(ctx.href('message', { id: thread.thread_id }), {
        flash: { kind: 'success', title: 'Message sent', text: `Provider Services received your message on ${ui.formatDateTime(thread.messages[0].at)}. Replies appear in this thread.` },
      });
    } catch (error) {
      if (!ctx.isCurrent()) return;
      if (error.code === 'stale_version') {
        // This page reads nothing of its own, so conflict() reads the practice account.
        await flow.conflict(ctx, error, {
          values: {
            kind: about, numbers: Object.fromEntries(Object.entries(numbers).map(([key, wrapper]) => [key, wrapper.control.value])),
            memberId: about === 'member' && patient.member() ? patient.member().member_id : null,
            subject: subject.control.value, text: text.control.value,
          },
          status,
        });
        return;
      }
      status.replaceChildren(ui.errorNotice(error));
    }
  });

  ctx.root.append(flow.backLink(ctx.href('messages'), 'All messages'),
    ui.section({ title: 'What it is about', className: 'about-part', children: [kind, ...Object.values(numbers), patient.element] }),
    ui.section({ title: 'Write to Provider Services', children: form }));
  await showKind();
}
