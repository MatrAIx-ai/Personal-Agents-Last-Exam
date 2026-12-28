import {read} from './api.js';
import {el, icon, link, notice, badge, category, bar, legend, emptyState, backBand} from './ui.js';
import {money, plural, isCredit, statementName, PAY_STATES, AMOUNT_TYPES} from './format.js';
import {txTable} from './account.js';

const paidText = s => s.paid_toward >= s.statement_balance ? 'paid in full' : s.paid_toward > 0 ? 'paid ' + money(s.paid_toward) : s.due_passed ? 'nothing paid' : 'not paid yet';
const TONES = ['blue', 'green', 'amber', 'red', 'violet', 'sky', 'brown', 'slate'];

export function docRail(current) {
  const items = [['statements', '/statements', 'Statements'], ['payments', '/payments', 'Payment activity'], ['notifications', '/notifications', 'Notices and alerts']];
  return el('nav', {class: 'doc-rail', 'aria-label': 'Documents'},
    el('div', {class: 'rail-tabs'}, el('span', {class: 'rail-tab current'}, 'Documents')),
    el('ul', {}, items.map(([id, href, label]) => el('li', {}, el('a', {href, 'data-link': '', class: id === current ? 'current' : null, 'aria-current': id === current ? 'page' : null}, label)))));
}

export async function statementsPage(ctx) {
  const {acct, clock, query} = ctx;
  const all = (await read('statements.list')).items;
  const years = [...new Set(all.map(s => clock.dayOf(s.closing_at).slice(0, 4)))].sort().reverse();
  const year = years.includes(query.get('year')) ? query.get('year') : years[0];
  const shown = all.filter(s => clock.dayOf(s.closing_at).startsWith(year)).reverse();
  const picker = el('select', {id: 'year', name: 'year', onchange: e => ctx.navigate('/statements?year=' + e.target.value)}, years.map(y => el('option', {value: y, selected: y === year ? true : null}, y)));
  const table = el('table', {class: 'doc-table'}, el('caption', {class: 'sr-only'}, 'Statements of ' + year),
    el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, 'Closing date'), el('th', {scope: 'col'}, 'Statement balance'), el('th', {scope: 'col'}, 'Payment due'), el('th', {scope: 'col', class: 'go'}, 'View'))),
    el('tbody', {}, shown.map(s => el('tr', {'data-statement': s.id},
      el('td', {'data-label': 'Closing date'}, link('/statements/' + encodeURIComponent(s.id), clock.date(s.closing_at))),
      el('td', {'data-label': 'Statement balance'}, money(s.statement_balance)),
      el('td', {'data-label': 'Payment due'}, clock.date(s.due_at), el('span', {class: 'small muted'}, ' · ' + paidText(s))),
      el('td', {class: 'go'}, el('a', {href: '/statements/' + encodeURIComponent(s.id), 'data-link': '', class: 'doc-link', 'aria-label': 'View the ' + statementName(clock, s)}, icon('doc')))))));
  const main = el('div', {class: 'doc-main'},
    el('h2', {class: 'doc-title'}, 'Statements'),
    el('p', {class: 'small'}, 'A statement closes at the end of each billing period. It shows the balance, the minimum payment and the due date.'),
    all.length ? [
      el('div', {class: 'year-bar'}, el('label', {for: 'year'}, 'Year:'), picker),
      el('details', {class: 'doc-group', open: true}, el('summary', {}, acct.product.name.toUpperCase(), el('span', {class: 'small muted'}, ' · ' + plural(shown.length, 'statement'))), table),
    ] : emptyState('doc', 'No statement yet. The first statement comes after the first billing period closes.'),
    el('div', {class: 'doc-note'}, el('p', {class: 'small'}, 'Each statement lists the activity that posted in its billing period. Payments made after the closing date count toward it.')));
  const node = el('section', {class: 'doc-page'}, docRail('statements'), main);
  return {title: 'Statements', band: backBand('/account', 'Statements and documents', true), node};
}

export async function statementPage(ctx) {
  const {clock} = ctx, id = ctx.params[0];
  const all = (await read('statements.list')).items, i = all.findIndex(s => s.id === id);
  if (i < 0) return {title: 'Statement not found', band: backBand('/statements', 'Statement not found'), node: el('section', {class: 'page narrow'}, notice('error', el('strong', {}, 'Statement not found. '), 'No statement has this ID. ', link('/statements', 'Go to statements')))};
  const st = (await read('statements.get', {id})).statement, prev = all[i - 1];
  const start = prev ? clock.addDays(clock.dayOf(prev.closing_at), 1) : null, end = clock.dayOf(st.closing_at);
  const ids = new Set(st.transaction_ids);
  const found = (await read('transactions.list', {start: clock.addDays(start || end, -45), end})).items.filter(t => ids.has(t.id));
  for (const tid of st.transaction_ids) if (!found.some(t => t.id === tid)) found.push((await read('transactions.get', {id: tid})).transaction);
  const items = found.sort((a, b) => b.transaction_at.localeCompare(a.transaction_at));
  const charges = items.filter(t => !isCredit(t)).reduce((a, t) => a + t.amount, 0), credits = items.filter(isCredit).reduce((a, t) => a + t.amount, 0);
  const byCat = new Map();
  for (const t of items) if (t.kind === 'purchase') { const c = category(t).label; byCat.set(c, (byCat.get(c) || 0) + t.amount); }
  const cats = [...byCat].sort((a, b) => b[1] - a[1]), parts = cats.slice(0, 5).map(([label, value], k) => ({label, value, tone: TONES[k]}));
  if (cats.length > 5) parts.push({label: 'Everything else', value: cats.slice(5).reduce((a, c) => a + c[1], 0), tone: 'slate'});
  const fact = (label, value) => el('div', {class: 'stat'}, el('span', {class: 'stat-value'}, value), el('span', {class: 'stat-label'}, label));
  const node = el('section', {class: 'page statement-page'},
    el('div', {class: 'statement-grid'},
      el('section', {class: 'card'},
        el('h2', {}, statementName(clock, st)),
        el('p', {class: 'small muted'}, start ? 'Billing period ' + clock.day(start) + ' to ' + clock.day(end) + '. Issued ' + clock.date(st.issued_at) + '.' : 'Opening statement, closed ' + clock.day(end) + '. Issued ' + clock.date(st.issued_at) + '.'),
        el('div', {class: 'stats'}, fact('Statement balance', money(st.statement_balance)), fact('Minimum payment', money(st.minimum_due)), fact('Payment due', clock.dateTime(st.due_at)),
          fact('Paid toward it', money(st.paid_toward))),
        el('p', {}, st.paid_toward >= st.statement_balance ? badge('Paid in full', 'good') : st.due_passed ? badge('Due date passed', 'muted') : badge('Due date not reached', 'waiting')),
        el('p', {class: 'small muted'}, 'Charges in this period ' + money(charges) + '. Refunds and credits ' + money(credits) + '.')),
      el('section', {class: 'card'}, el('h2', {}, 'Purchases by category'),
        parts.length ? [bar(parts, 'Purchases by category'), legend(parts, money)] : el('p', {class: 'small muted'}, 'No purchases in this period.'))),
    st.payments.length ? el('section', {class: 'card'}, el('h2', {}, 'Payments for this statement'),
      el('ul', {class: 'plain-list'}, st.payments.map(p => el('li', {}, link('/payments/' + encodeURIComponent(p.id), (p.autopay ? 'Autopay, ' : '') + AMOUNT_TYPES[p.amount_type].toLowerCase() + ', ' + money(p.posted_amount ?? p.scheduled_amount)),
        ' on ' + clock.day(p.pay_on) + ' ', badge(PAY_STATES[p.state][0], PAY_STATES[p.state][1]))))) : null,
    el('section', {class: 'card'}, el('h2', {}, 'Activity on this statement'), el('p', {class: 'small muted'}, plural(items.length, 'transaction') + ' posted in this billing period.'),
      items.length ? txTable(clock, items, 'Activity on this statement') : emptyState('list', 'No activity posted in this period.')));
  return {title: statementName(clock, st), band: backBand('/statements', statementName(clock, st)), node};
}
