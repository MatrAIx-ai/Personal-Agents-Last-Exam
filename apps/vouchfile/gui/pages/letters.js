// Letters: the list of letter requests and the full-screen view of one request.
import {el, date, stamp, STATUS, ACTION, isOpen, letterTitle, letterType, statusTime, count, byNewest, localParts, zoned} from '../lib.js';
import {table, viewer, facts, historyList, more} from './parts.js';

export function remind(ctx, r) {
  const early = Date.parse(ctx.now) < Date.parse(r.next_reminder_at);
  ctx.dialog({title: 'Send a Reminder', confirm: early ? null : 'Remind', cancel: early ? 'Close' : 'Cancel', body: early
    ? el('p', {}, 'The next reminder to ' + r.writer_name + ' is possible from ' + stamp(r.next_reminder_at) + '. Reminders are at least 7 days apart, counted from the request and from the last reminder.')
    : el('p', {}, 'Are you sure you want to remind ' + r.writer_name + ' of this letter request?'),
  act: async () => { await ctx.write('request.remind', {id: r.id}); ctx.toast('Reminder recorded.'); await ctx.refresh(); }});
}
export async function lettersPage(ctx) {
  const [{items}] = await ctx.read('requests.list');
  return {title: 'Letters', node: list(ctx, items)};
}
function list(ctx, items) {
  const status = el('select', {id: 'f-status', onchange: draw}, el('option', {value: ''}, 'All'), Object.entries(STATUS).map(([v, t]) => el('option', {value: v, selected: v === ctx.query.get('status')}, t)));
  const words = el('input', {id: 'f-title', type: 'text', placeholder: 'Enter keywords', oninput: draw});
  const holder = el('div', {});
  const grid = table({name: 'letters', holder, sort: ['status', -1], empty: 'No letter request matches.', columns: [
    {id: 'title', label: 'Letter Title', by: r => letterTitle(r), cell: r => [letterTitle(r), el('small', {}, 'Due ' + date(r.due_at))]},
    {id: 'status', label: 'Status', by: r => Date.parse(statusTime(r)), cell: r => STATUS[r.status] + ' ' + stamp(statusTime(r))},
    {id: 'type', label: 'Type', by: r => letterType(r), cell: r => letterType(r)},
    {id: 'actions', label: 'Actions', cell: r => [isOpen(r) && ctx.can('request.remind') ? [el('button', {type: 'button', class: 'link', 'data-remind': r.id, onclick: () => remind(ctx, r)}, 'Send Reminder'), ' | '] : null,
      el('a', {href: '/letters/' + r.id}, 'View Details'), el('small', {}, 'ID: ' + r.id)]}]});
  function draw() { const q = words.value.trim().toLowerCase(); grid(items.filter(r => (!status.value || r.status === status.value) && letterTitle(r).toLowerCase().includes(q))); }
  draw();
  return el('section', {}, el('div', {class: 'title-row'}, el('h1', {}, 'Letters'), ctx.can('request.create') ? el('a', {href: '/letters/new', class: 'btn btn-line', 'data-testid': 'new-request'}, '+ Request a Letter') : null),
    el('div', {class: 'tabs'}, el('span', {class: 'on'}, 'My Letters of Recommendation')),
    el('div', {class: 'inset'}, el('p', {}, 'These are the letters you have asked others to write. Their content is never shown here.'),
      el('div', {class: 'filters'}, el('label', {for: 'f-status'}, 'Status', status), el('label', {for: 'f-title'}, 'Letter Title', words)), holder));
}

export async function letterView(ctx) {
  const [{items}, letters] = await ctx.read('requests.list', ['letters.list', {request_id: ctx.params[0]}]);
  const r = items.find(x => x.id === ctx.params[0]);
  if (!r) throw Object.assign(Error('not found'), {code: 'not_found'});
  const letter = letters.items[0], latest = letter?.versions.at(-1), open = isOpen(r);
  const [picture, words] = letter ? ['sealed', r.waived ? 'This letter is confidential.' : 'The letter was received. Its content is not shown here.']
    : r.status === 'declined' ? ['closed', 'The writer declined this request.'] : r.status === 'cancelled' ? ['closed', 'You cancelled this request.'] : ['waiting', 'This letter has not been received.'];
  const actions = open ? [
    ctx.can('request.remind') && ['Send Reminder', () => remind(ctx, r)],
    ctx.can('request.update') && ['Edit Request', () => edit(ctx, r)],
    ctx.can('request.cancel') && ['Cancel Request', () => ctx.dialog({title: 'Cancel Request', danger: true, confirm: 'Cancel Request', cancel: 'Keep Request',
      body: el('p', {}, 'Cancel the request to ' + r.writer_name + '? A cancelled request cannot be opened again.'),
      act: async () => { await ctx.write('request.cancel', {id: r.id}); ctx.toast('Request cancelled.'); await ctx.refresh(); }})]].filter(Boolean) : [];
  const details = facts([
    ['ID', r.id + (latest ? ' | ' + count(latest.pages, 'page') : ''), 'inline'], ['Title', letterTitle(r)], ['Type', letterType(r)], ['Recommender', r.writer_name + ' (' + r.writer_email + ')'],
    ['Status', STATUS[r.status] + ' ' + stamp(statusTime(r))], ['Recommendation Request', more(r.message || 'No message.')], ['Due Date', stamp(r.due_at)],
    ['Reminders', r.reminders.length ? r.reminders.map(at => date(at)).join('; ') : 'None'], open ? ['Next Reminder Possible', stamp(r.next_reminder_at)] : null,
    letter ? ['Letter Versions', letter.versions.map(v => el('div', {}, 'Version ' + v.number + ', ' + count(v.pages, 'page') + ', ' + stamp(v.uploaded_at)))] : null,
    letter ? ['Deliveries', letter.eligible_for_delivery ? 'Can be added to a new delivery' : 'Cannot be added to a new delivery'] : null].filter(Boolean));
  return {title: letterTitle(r), node: list(ctx, items), overlay: viewer(ctx, {title: letterTitle(r), back: '/letters', actions, details, history: historyList(r.history),
    preview: el('div', {class: 'paper letter-state', 'data-testid': 'letter-state'}, el('img', {src: '/img/letter-' + picture + '.png', alt: '', width: 198, height: 198}), el('p', {class: 'big'}, words),
      facts([['Title', letterTitle(r)], ['Type', letterType(r)], ['Recommender', r.writer_name + ' (' + r.writer_email + ')']]))})};
}
function edit(ctx, r) {
  const due = localParts(r.due_at);
  ctx.dialog({title: 'Edit Request', wide: true, confirm: 'Save', body: [
    el('div', {class: 'pair'}, el('label', {}, 'Due Date', el('input', {type: 'date', name: 'day', value: due.date, required: true})), el('label', {}, 'Time', el('input', {type: 'time', name: 'clock', value: due.time, required: true}))),
    el('label', {}, 'Message to Recommender', el('textarea', {name: 'message', rows: 7, maxlength: 2000, value: r.message})),
    el('p', {class: 'muted'}, 'Whether the letter is confidential was fixed when you sent the request and cannot be changed.')],
  act: async form => {
    const due_at = zoned(form.get('day'), form.get('clock')), patch = {};
    if (!due_at) throw Error('Enter the due date and time.');
    if (Date.parse(due_at) !== Date.parse(r.due_at)) patch.due_at = due_at;
    if (form.get('message') !== r.message) patch.message = form.get('message');
    if (!Object.keys(patch).length) throw Error('Nothing was changed.');
    await ctx.write('request.update', {id: r.id, patch}); ctx.toast('Request saved.'); await ctx.refresh();
  }});
}
