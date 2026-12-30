// Programs: the ones in the account and what each asks for.
import {el, stamp, place, KIND, PROGRAM_KIND, count} from '../lib.js';
import {table, facts, historyList} from './parts.js';
import {deliveriesTable} from './deliveries.js';

const due = p => stamp(p.deadline, p.time_zone);
export const needs = q => [count(q.letters_required, q.waiver_required ? 'confidential letter' : 'letter'), ...q.documents.map(k => KIND[k])].join(', ');
export const mayDeliver = p => !p.deadline_passed && (p.accepts_updates || !p.deliveries_sent);
export async function programsPage(ctx) {
  const [{items}] = await ctx.read('programs.list');
  const holder = el('div', {}), words = el('input', {type: 'search', class: 'round', placeholder: 'search', 'aria-label': 'Search programs', value: ctx.query.get('q') || '', oninput: draw});
  const show = table({name: 'programs', holder, sort: ['deadline', -1], empty: 'No program matches.', columns: [
    {id: 'title', label: 'Program', by: p => p.name, cell: p => [el('a', {href: '/programs/' + p.id}, p.name), el('small', {}, p.organization)]},
    {id: 'type', label: 'Requirements', cell: p => needs(p.requirements)},
    {id: 'deadline', label: 'Deadline', by: p => Date.parse(p.deadline), cell: p => [due(p), el('br'), place(p.time_zone)]},
    {id: 'state', label: 'Status', by: p => (p.deadline_passed ? 'Closed' : 'Open'), cell: p => [p.deadline_passed ? 'Closed' : 'Open', el('small', {}, p.deliveries_sent ? count(p.deliveries_sent, 'delivery', 'deliveries') : 'Nothing sent')]}]});
  function draw() { const q = words.value.trim().toLowerCase(); show(items.filter(p => (p.name + ' ' + p.organization).toLowerCase().includes(q))); }
  draw();
  return {title: 'Programs', node: el('section', {}, el('div', {class: 'title-row line'}, el('h1', {}, 'Programs'), ctx.can('delivery.preview') ? el('a', {href: '/deliveries/new', class: 'btn btn-line'}, '+ New Delivery') : null),
    el('div', {class: 'inset small'}, el('h2', {}, 'All Programs (' + items.length + ')'), el('div', {class: 'tools'}, words), el('hr'), holder))};
}
export async function programPage(ctx) {
  const [{program: p}, sent] = await ctx.read(['program.get', {id: ctx.params[0]}], ['deliveries.list', {program_id: ctx.params[0]}]);
  const holder = el('div', {}); deliveriesTable(holder)(sent.items);
  const why = p.deadline_passed ? 'The deadline has passed.' : 'This program already has a delivery and does not accept another.';
  return {title: p.name, node: el('section', {}, el('p', {class: 'crumbs'}, el('a', {href: '/programs'}, 'Programs'), ' › ' + p.organization),
    el('div', {class: 'title-row line'}, el('h1', {}, p.name), mayDeliver(p) ? el('a', {href: '/deliveries/new/' + p.id, class: 'btn btn-solid', 'data-testid': 'start'}, 'Start a Delivery') : null),
    el('div', {class: 'inset small'}, mayDeliver(p) ? null : el('p', {class: 'notice'}, why),
      facts([['Organization', p.organization], ['Kind', PROGRAM_KIND[p.kind]], ['Deadline', due(p) + ', ' + place(p.time_zone)], ['Letters', count(p.requirements.letters_required, 'letter') + ' required' + (p.requirements.waiver_required ? ', confidential only' : '')],
        ['Documents', p.requirements.documents.map(k => KIND[k]).join(', ') || 'None required'], ['After the First Delivery', p.accepts_updates ? 'Accepts another delivery before the deadline' : 'Accepts one delivery only']]),
      el('h2', {}, 'Deliveries'), holder, el('h2', {}, 'History'), historyList(p.history)))};
}
