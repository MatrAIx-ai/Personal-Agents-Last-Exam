import {read, write, can} from './api.js';
import {el, icon, link, notice, badge, emptyState, backBand, dialog} from './ui.js';
import {money, plural, statementName, PAY_STATES, AMOUNT_TYPES, AUTOPAY_MODES} from './format.js';

const ACTIONS = {'payments.schedule': 'Scheduled by you', 'autopay.scheduled': 'Scheduled by autopay', 'payments.cancel': 'Cancelled by you', 'payment.returned': 'Returned by the bank'};

function payBand(current) {
  return el('nav', {class: 'tabband', 'aria-label': 'Payments'}, el('ul', {},
    can('payments.schedule') ? el('li', {}, el('a', {href: '/account/pay', 'data-link': '', class: 'tab-button'}, 'Pay card')) : null,
    el('li', {}, el('a', {href: '/payments', 'data-link': '', class: current === 'all' ? 'tab current' : 'tab', 'aria-current': current === 'all' ? 'page' : null}, 'Payment activity')),
    el('li', {}, el('a', {href: '/payments?state=scheduled', 'data-link': '', class: current === 'scheduled' ? 'tab current' : 'tab', 'aria-current': current === 'scheduled' ? 'page' : null}, 'Scheduled'))));
}

function payRail(current) {
  const group = (title, items) => [el('li', {class: 'rail-group'}, title), items.map(([id, href, label]) => el('li', {}, el('a', {href, 'data-link': '', class: id === current ? 'current' : null, 'aria-current': id === current ? 'page' : null}, label)))];
  return el('nav', {class: 'pay-rail', 'aria-label': 'Payment pages'}, el('ul', {},
    group('Card payments', [['all', '/payments', 'Payment activity'], ['scheduled', '/payments?state=scheduled', 'Scheduled payments'], ['returned', '/payments?state=returned', 'Returned payments']]),
    group('Card documents', [['statements', '/statements', 'Statements'], ['disputes', '/disputes', 'Disputes']])));
}

function payRow(clock, p) {
  const [label, tone] = PAY_STATES[p.state];
  return el('tr', {'data-payment': p.id},
    el('td', {'data-label': 'Payment date'}, clock.day(p.pay_on)),
    el('td', {'data-label': 'Status'}, badge(label, tone), p.autopay ? el('span', {class: 'small muted block'}, 'Autopay') : null),
    el('td', {'data-label': 'Details'}, link('/payments/' + encodeURIComponent(p.id), 'See details'), el('span', {class: 'small muted block'}, 'From ' + p.source)),
    el('td', {class: 'amount', 'data-label': 'Amount'}, el('span', {class: 'pay-amount'}, icon('pay'), money(p.state === 'posted' || p.state === 'returned' ? p.posted_amount : p.scheduled_amount))));
}

export async function paymentsPage(ctx) {
  const {acct, clock, query} = ctx;
  const state = PAY_STATES[query.get('state')] ? query.get('state') : '';
  const all = (await read('payments.list')).items;
  const years = [...new Set(all.map(p => p.pay_on.slice(0, 4)).concat(clock.today.slice(0, 4)))].sort().reverse();
  const year = years.includes(query.get('year')) ? query.get('year') : 'all';
  const shown = all.filter(p => (!state || p.state === state) && (year === 'all' || p.pay_on.startsWith(year))).sort((a, b) => b.pay_on.localeCompare(a.pay_on) || b.id.localeCompare(a.id));
  const next = all.find(p => p.autopay && p.state === 'scheduled'), auto = acct.account.autopay;
  const go = (k, v) => { const q = new URLSearchParams(location.search); if (v) q.set(k, v); else q.delete(k); ctx.navigate('/payments' + (q.toString() ? '?' + q : '')); };
  const node = el('section', {class: 'pay-page'}, payRail(state || 'all'),
    el('div', {class: 'pay-main'},
      el('h1', {class: 'pay-title'}, 'Payment activity'),
      ctx.flash ? notice('success', ctx.flash) : null,
      el('div', {class: 'pay-top'},
        el('label', {class: 'field'}, el('span', {}, 'Year'), el('select', {name: 'year', onchange: e => go('year', e.target.value === 'all' ? '' : e.target.value)},
          el('option', {value: 'all', selected: year === 'all' ? true : null}, 'All years'), years.map(y => el('option', {value: y, selected: y === year ? true : null}, y)))),
        el('label', {class: 'field'}, el('span', {}, 'Status'), el('select', {name: 'state', onchange: e => go('state', e.target.value)},
          el('option', {value: ''}, 'All payments'), Object.entries(PAY_STATES).map(([k, [label]]) => el('option', {value: k, selected: k === state ? true : null}, label))))),
      el('div', {class: 'autopay-box', 'data-autopay': auto.mode}, icon('repeat'),
        el('div', {}, el('span', {class: 'strong'}, 'Autopay: ' + (auto.mode === 'off' ? 'Off' : 'On, ' + AUTOPAY_MODES[auto.mode].toLowerCase())),
          auto.mode === 'off' ? null : el('span', {class: 'small muted block'}, 'From ' + auto.source + (next ? '. Next: ' + money(next.scheduled_amount) + ' on ' + clock.day(next.pay_on) + '.' : '. Nothing is scheduled now.')),
          el('span', {class: 'small muted block'}, 'Autopay settings are read only on these pages.'))),
      el('p', {class: 'small muted', 'data-count': shown.length}, plural(shown.length, 'payment') + (state ? ' that ' + (shown.length === 1 ? 'reads ' : 'read ') + PAY_STATES[state][0].toLowerCase() : '') + (year !== 'all' ? ' in ' + year : '') + '.'),
      shown.length ? el('table', {class: 'pay-table'}, el('caption', {class: 'sr-only'}, 'Payments'),
        el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, 'Payment date'), el('th', {scope: 'col'}, 'Status'), el('th', {scope: 'col'}, 'Details'), el('th', {scope: 'col', class: 'amount'}, 'Amount'))),
        el('tbody', {}, shown.map(p => payRow(clock, p)))) : emptyState('pay', state || year !== 'all' ? 'No payments match these filters.' : 'No payments yet.'),
      el('p', {class: 'small muted'}, 'A payment reads Paid from the start of its day. A scheduled payment can be cancelled until then.')));
  return {title: 'Payment activity', band: payBand(state === 'scheduled' ? 'scheduled' : 'all'), node};
}

export async function paymentPage(ctx) {
  const {clock} = ctx, id = ctx.params[0];
  const [pays, statements] = await Promise.all([read('payments.list'), read('statements.list')]);
  const p = pays.items.find(x => x.id === id);
  if (!p) return {title: 'Payment not found', band: backBand('/payments', 'Payment not found'), node: el('section', {class: 'page narrow'}, notice('error', el('strong', {}, 'Payment not found. '), 'No payment has this ID. ', link('/payments', 'Go to payment activity')))};
  const st = statements.items.find(s => s.id === p.statement_id), [label, tone] = PAY_STATES[p.state];
  const amount = p.state === 'posted' || p.state === 'returned' ? p.posted_amount : p.scheduled_amount;
  const rows = [
    ['Status', badge(label, tone)], ['Amount type', AMOUNT_TYPES[p.amount_type] + (p.autopay ? ' (autopay)' : '')],
    ['Pay from', p.source], ['Payment date', clock.day(p.pay_on)],
    p.state === 'scheduled' ? ['Posts', clock.dateTime(p.posts_at)] : null,
    p.state === 'skipped' ? ['Note', 'Autopay had nothing left to pay for this statement.'] : null,
    p.state === 'posted' && p.posted_amount !== p.scheduled_amount ? ['Scheduled amount', money(p.scheduled_amount)] : null,
    st ? ['For the statement', link('/statements/' + encodeURIComponent(st.id), statementName(clock, st))] : null,
    ['Scheduled on', clock.dateTime(p.scheduled_at)],
    p.cancelled_at ? ['Cancelled on', clock.dateTime(p.cancelled_at)] : null,
    p.returned_at ? ['Returned on', clock.dateTime(p.returned_at) + (p.return_reason ? '. ' + p.return_reason : '')] : null,
  ].filter(Boolean);
  const kept = el('div', {class: 'form-message', 'aria-live': 'polite'});
  const cancel = p.state === 'scheduled' && can('payments.cancel') ? el('button', {type: 'button', class: 'button danger', onclick: async () => {
    kept.replaceChildren();
    const done = await dialog({title: 'Cancel this payment?', submitLabel: 'Cancel payment', backLabel: 'Keep payment', danger: true,
      body: el('div', {}, el('p', {}, 'The payment of ' + money(p.scheduled_amount) + ' from ' + p.source + ' on ' + clock.day(p.pay_on) + ' will not be made.'),
        p.autopay ? el('p', {class: 'small muted'}, 'Autopay stays on, and no new autopay payment is made for this statement.') : null),
      submit: async () => { const now = await read('account.get'); return write('payments.cancel', {id: p.id}, now.version); }});
    if (done) ctx.navigate(location.pathname, 'Payment cancelled.', true);
    else kept.replaceChildren(notice('info', 'Closed. Nothing was changed from this page.'));
  }}, 'Cancel payment') : null;
  const node = el('section', {class: 'page detail-page'},
    ctx.flash ? notice('success', ctx.flash) : null,
    el('div', {class: 'detail-panel'},
      el('div', {class: 'detail-top'},
        el('div', {class: 'detail-amount'}, el('div', {class: 'big-amount credit'}, money(amount)), el('div', {class: 'muted small'}, p.autopay ? 'Autopay payment' : 'Card payment')),
        el('div', {class: 'detail-when'}, el('span', {class: 'round-icon'}, icon('calendar')), el('div', {}, el('div', {}, clock.day(p.pay_on)), el('div', {class: 'muted small'}, 'Payment date'))),
        el('div', {class: 'detail-who'}, el('span', {class: 'merchant-icon tone-slate size-lg', 'aria-hidden': 'true'}, icon('bank')), el('div', {}, el('div', {class: 'strong'}, p.source), el('div', {class: 'muted small'}, 'Bank account')))),
      el('dl', {class: 'detail-list'}, rows.map(([k, v]) => el('div', {class: 'detail-row'}, el('dt', {}, k), el('dd', {}, v)))),
      el('section', {class: 'detail-section'}, el('h2', {}, 'History'),
        el('ul', {class: 'timeline'}, p.history.map(h => el('li', {}, el('span', {class: 'strong'}, ACTIONS[h.action] || 'Updated'), el('span', {class: 'muted small block'}, clock.dateTime(h.at)))))),
      kept, el('div', {class: 'detail-actions'}, cancel, p.state === 'scheduled' ? el('p', {class: 'small muted'}, 'You can cancel this payment before ' + clock.dateTime(p.posts_at) + '.') : null)));
  return {title: 'Payment details', band: backBand('/payments', 'Payment details'), node};
}
