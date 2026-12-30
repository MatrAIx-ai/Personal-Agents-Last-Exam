// Deliveries: the list, one delivery as it was sent, and the steps of a new one.
import {el, stamp, date, place, KIND, kindOf, REPORT, count, letterType, byNewest, size} from '../lib.js';
import {table, facts} from './parts.js';
import {needs, mayDeliver} from './programs.js';

const reported = d => d.status_history.at(-1);
export const deliveriesTable = holder => table({name: 'deliveries', holder, sort: ['sent', -1], empty: 'Nothing has been sent.', columns: [
  {id: 'title', label: 'Program', by: d => d.program_name, cell: d => [el('a', {href: '/deliveries/' + d.id}, d.program_name), el('small', {}, 'Delivery ' + d.sequence + ', ID: ' + d.id)]},
  {id: 'sent', label: 'Sent', by: d => Date.parse(d.sent_at), cell: d => stamp(d.sent_at)},
  {id: 'contents', label: 'Contents', cell: d => [count(d.letters.length, 'letter') + ', ' + count(d.documents.length, 'document'), el('small', {}, d.complete ? 'All requirements met' : 'Sent incomplete')]},
  {id: 'state', label: 'Program Status', by: d => (reported(d) ? REPORT[reported(d).status] : 'Sent'), cell: d => (reported(d) ? [REPORT[reported(d).status], el('br'), date(reported(d).at)] : 'No report yet')}]});
export async function deliveriesPage(ctx) {
  const [{items}] = await ctx.read('deliveries.list'), holder = el('div', {});
  deliveriesTable(holder)(items);
  return {title: 'Deliveries', node: el('section', {}, el('div', {class: 'title-row line'}, el('h1', {}, 'Deliveries'), ctx.can('delivery.preview') ? el('a', {href: '/deliveries/new', class: 'btn btn-line', 'data-testid': 'new-delivery'}, '+ New Delivery') : null),
    el('div', {class: 'inset small'}, el('p', {}, 'Each delivery is kept exactly as it was sent.'), holder))};
}
const problems = gaps => el('ul', {class: 'gaps', 'data-testid': 'gaps'}, gaps.map(g => el('li', {}, g.code === 'document_missing' ? 'Missing document: ' + KIND[g.kind] + '.' : g.code === 'waiver_required' ? 'This program accepts confidential letters only; one chosen letter is not confidential.' : g.message)));
const documentLine = d => el('li', {}, el('strong', {}, d.title), el('span', {}, kindOf(d, ['version ' + d.number, d.filename])));
const letterLine = l => el('li', {}, el('strong', {}, 'Letter from ' + l.writer_name), el('span', {}, letterType(l) + ', ' + count(l.pages, 'page') + ', uploaded ' + date(l.uploaded_at)));
const nothing = text => el('p', {class: 'muted'}, text);

export async function deliveryPage(ctx) {
  const [{delivery: d}] = await ctx.read(['delivery.get', {id: ctx.params[0]}]);
  return {title: 'Delivery to ' + d.program_name, node: el('section', {}, el('p', {class: 'crumbs'}, el('a', {href: '/deliveries'}, 'Deliveries'), ' › ' + d.id),
    el('div', {class: 'title-row line'}, el('h1', {}, d.program_name), el('a', {href: '/programs/' + d.program_id, class: 'btn btn-line'}, 'View Program')),
    el('div', {class: 'inset small two'}, el('div', {}, el('h2', {}, 'Documents (' + d.documents.length + ')'), d.documents.length ? el('ul', {class: 'packet'}, d.documents.map(documentLine)) : nothing('No documents.'),
      el('h2', {}, 'Letters (' + d.letters.length + ')'), d.letters.length ? el('ul', {class: 'packet'}, d.letters.map(letterLine)) : nothing('No letters.'),
      el('h2', {}, 'Requirements'), d.complete ? el('p', {}, 'All requirements were met when this was sent.') : [el('p', {}, 'This was sent incomplete:'), problems(d.gaps)]),
    el('div', {}, facts([['ID', d.id, 'inline'], ['Sent', stamp(d.sent_at)], ['Delivery to This Program', 'Number ' + d.sequence], ['Deadline at the Time', stamp(d.deadline, d.time_zone) + ', ' + place(d.time_zone)], ['Asked For', needs(d.requirements)]]),
      el('h2', {}, 'Program Status'), el('ol', {class: 'history', 'data-testid': 'status-history'}, [...d.status_history].reverse().map(s => el('li', {}, el('span', {}, REPORT[s.status]), el('time', {}, date(s.at)), s.reason ? el('p', {}, s.reason) : null)),
        el('li', {}, el('span', {}, 'Sent'), el('time', {}, date(d.sent_at)))))))};
}

export async function newDeliveryPage(ctx) {
  const [{items}] = await ctx.read('programs.list'), open = items.filter(mayDeliver).sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  return {title: 'New Delivery', node: el('section', {}, el('p', {class: 'crumbs'}, el('a', {href: '/deliveries'}, 'Deliveries'), ' ›'), el('div', {class: 'title-row line'}, el('h1', {}, 'New Delivery')),
    el('div', {class: 'inset small'}, el('h2', {}, 'Send Materials'), open.length ? el('div', {class: 'choices'}, open.map(p => el('a', {class: 'choice', href: '/deliveries/new/' + p.id, 'data-program': p.id}, el('strong', {}, p.name),
      el('span', {}, needs(p.requirements)), el('span', {}, 'Due ' + stamp(p.deadline, p.time_zone) + ', ' + place(p.time_zone))))) : nothing('No program takes a delivery now.')),
    el('div', {class: 'band'}, el('div', {}, el('h2', {}, 'Find a Program'), el('p', {}, 'Search all the programs in your account, with their deadlines, requirements and earlier deliveries.'),
      el('form', {class: 'find', role: 'search', onsubmit: e => { e.preventDefault(); ctx.navigate('/programs?q=' + encodeURIComponent(e.target.q.value.trim())); }}, el('input', {name: 'q', type: 'search', class: 'round', 'aria-label': 'Program name'}), el('button', {class: 'btn btn-solid'}, 'Search'))),
    el('div', {class: 'aside'}, el('p', {}, 'Need another letter first?'), el('a', {href: '/letters/new', class: 'btn btn-line'}, 'Request a Letter'), el('p', {}, 'Need to add a document?'), el('a', {href: '/materials', class: 'btn btn-line'}, 'Open Materials'))))};
}

const BLOCKED = {deadline_passed: 'The deadline has passed, so nothing can be sent.', updates_not_accepted: 'This program already has a delivery and does not accept another.'};
export async function packetPage(ctx) {
  const id = ctx.params[0];
  const [{program: p}, documents, letters, requests] = await ctx.read(['program.get', {id}], 'documents.list', 'letters.list', 'requests.list');
  const asked = p.requirements.documents, picks = new Map(), tickets = new Set();
  const usable = letters.items.filter(l => l.eligible_for_delivery).sort(byNewest(l => l.versions.at(-1).uploaded_at));
  const docs = [...documents.items].sort((a, b) => asked.includes(b.kind) - asked.includes(a.kind));
  const summary = el('div', {class: 'summary', 'data-testid': 'summary', 'aria-live': 'polite'});
  let turn = 0, checked = null;
  const selection = () => ({program_id: id, document_version_ids: [...picks.values()], letter_ids: [...tickets]});
  async function review() {
    const mine = ++turn;
    try {
      const r = await ctx.call('delivery.preview', selection()); if (mine !== turn) return; checked = r;
      const stop = BLOCKED[r.blocked_by];
      summary.replaceChildren(...[el('h2', {}, 'Review'), facts([['Deadline', stamp(p.deadline, p.time_zone) + ', ' + place(p.time_zone)], ['Selected', count(r.documents.length, 'document') + ' and ' + count(r.letters.length, 'letter')]]),
        stop ? el('p', {class: 'notice'}, stop) : r.gaps.length ? [el('p', {}, 'Not yet complete:'), problems(r.gaps)] : el('p', {class: 'good', 'data-testid': 'complete'}, 'All requirements are met.'),
        ctx.can('delivery.send') ? el('button', {type: 'button', class: 'btn btn-solid', 'data-testid': 'send', disabled: !!stop, onclick: confirm}, r.gaps.length ? 'Send Incomplete' : 'Send Delivery') : null].flat().filter(Boolean));
    } catch (error) { if (mine === turn) summary.replaceChildren(el('h2', {}, 'Review'), el('p', {class: 'form-error', role: 'alert'}, ctx.explain(error))); }
  }
  function confirm() {
    const r = checked;
    ctx.dialog({title: r.gaps.length ? 'Send an Incomplete Delivery' : 'Send Delivery', wide: true, danger: r.gaps.length > 0, confirm: r.gaps.length ? 'Send Anyway' : 'Send', body: [el('p', {}, 'This goes to ' + p.name + ' and cannot be changed afterwards.' + (p.accepts_updates ? '' : ' The program accepts one delivery only.')),
      r.gaps.length ? problems(r.gaps) : null, el('ul', {class: 'packet'}, r.documents.map(documentLine), r.letters.map(letterLine))],
    act: async () => { const sent = await ctx.write('delivery.send', {...selection(), ...(r.gaps.length ? {allow_incomplete: true} : {})}); ctx.toast('Delivery sent.'); await ctx.navigate('/deliveries/' + sent.id); }});
  }
  const documentRow = d => {
    const latest = d.versions.at(-1), version = el('select', {'aria-label': 'Version of ' + d.title, onchange: () => { if (tick.checked) { picks.set(d.id, version.value); review(); } }}, [...d.versions].reverse().map(v => el('option', {value: v.id, disabled: !v.available}, 'Version ' + v.number + (v === latest ? ' (latest)' : ''))));
    const tick = el('input', {type: 'checkbox', 'data-document': d.id, onchange: () => { if (tick.checked) picks.set(d.id, version.value); else picks.delete(d.id); review(); }});
    return el('li', {}, el('label', {}, tick, el('strong', {}, d.title), el('span', {}, kindOf(d, [latest.filename, size(latest.bytes)]))), version);
  };
  const letterRow = l => {
    const latest = l.versions.at(-1), r = requests.items.find(x => x.id === l.request_id);
    const tick = el('input', {type: 'checkbox', 'data-letter': l.id, onchange: () => { tickets[tick.checked ? 'add' : 'delete'](l.id); review(); }});
    return el('li', {}, el('label', {}, tick, el('strong', {}, l.writer_name), el('span', {}, letterType(l) + ', ' + count(latest.pages, 'page') + ', uploaded ' + date(latest.uploaded_at))), el('a', {href: '/letters/' + r.id}, r.id));
  };
  await review();
  return {title: 'New Delivery to ' + p.name, node: el('section', {}, el('p', {class: 'crumbs'}, el('a', {href: '/deliveries'}, 'Deliveries'), ' › ', el('a', {href: '/deliveries/new'}, 'New Delivery'), ' ›'),
    el('div', {class: 'title-row line'}, el('h1', {}, p.name), el('a', {href: '/programs/' + p.id, class: 'btn btn-line'}, 'View Program')),
    el('div', {class: 'inset small two'}, el('div', {}, el('p', {}, 'The program asks for ' + needs(p.requirements) + '.'), el('h2', {}, 'Documents'), docs.length ? el('ul', {class: 'pick'}, docs.map(documentRow)) : nothing('You have no documents.'),
      el('h2', {}, 'Letters'), usable.length ? el('ul', {class: 'pick'}, usable.map(letterRow)) : nothing('No letter has been received.')), summary))};
}
