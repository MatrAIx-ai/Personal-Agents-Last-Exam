// Home: what is under way in the account, the open programs and the latest notices.
import {el, date, stamp, place, count, isOpen, byNewest} from '../lib.js';

export default async function home(ctx) {
  const [requests, deliveries, programs, notices] = await ctx.read('requests.list', 'deliveries.list', 'programs.list', 'outbound');
  const waiting = requests.items.filter(isOpen), open = programs.items.filter(p => !p.deadline_passed).sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  const card = (label, href, n, note) => el('div', {class: 'count-card'}, el('h2', {}, el('a', {href}, label)), el('p', {}, el('strong', {}, n), ' ' + note));
  const latest = [...notices.messages].sort(byNewest(m => m.time)).slice(0, 5);
  const initials = ctx.account.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2);
  return {title: 'Home', node: el('section', {},
    el('div', {class: 'title-row line'}, el('h1', {}, 'Dossier'),
      el('form', {class: 'find', role: 'search', onsubmit: e => { e.preventDefault(); ctx.navigate('/materials?q=' + encodeURIComponent(e.target.q.value.trim())); }},
        el('input', {name: 'q', type: 'search', 'aria-label': 'Search your materials', placeholder: 'Search materials'}), el('button', {class: 'btn btn-solid'}, 'Search'))),
    el('div', {class: 'overview'},
      el('div', {class: 'counts'}, card('Deliveries', '/deliveries', deliveries.items.length, 'sent'), card('My Letters', '/letters', waiting.length, 'not received'),
        card('Programs', '/programs', open.length, 'open')),
      el('div', {class: 'me'}, el('div', {class: 'me-head'}, el('span', {class: 'initials', 'aria-hidden': 'true'}, initials), el('strong', {}, ctx.account.name)),
        el('p', {}, ctx.account.email), el('p', {}, place(ctx.account.time_zone))),
      el('div', {class: 'quick'}, el('p', {}, 'A delivery holds the document versions and letters you choose on the day you send it.'),
        el('a', {href: '/deliveries/new', class: 'btn btn-line'}, 'New Delivery'), ' ', el('a', {href: '/letters/new', class: 'btn btn-line'}, 'Request a Letter'))),
    el('h2', {class: 'section'}, 'Open Programs'),
    el('div', {class: 'panel'}, open.length ? open.map(p => el('p', {class: 'panel-row'}, el('a', {href: '/programs/' + p.id}, p.name), el('span', {}, p.organization),
      el('span', {}, 'Due ' + stamp(p.deadline, p.time_zone) + ', ' + place(p.time_zone)))) : el('p', {}, 'No program is open.')),
    el('h2', {class: 'section'}, 'Latest Notices'),
    el('div', {class: 'panel', 'data-testid': 'notices'}, latest.length ? latest.map(m => {
      const about = m.data.source_object;
      return el('p', {class: 'panel-row'}, el('a', {href: (about.object_type === 'delivery' ? '/deliveries/' : '/letters/') + about.object_id}, m.data.content.title), el('span', {}, date(m.time)));
    }) : el('p', {}, 'No notices yet.')))};
}
