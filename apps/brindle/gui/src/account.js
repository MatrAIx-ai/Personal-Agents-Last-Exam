import {read, write, can} from './api.js';
import {el, icon, link, notice, errorNotice, clearOnEdit, fieldSlot, showError, badge, merchantIcon, category, cardArt, bar, legend, emptyState, setBusy} from './ui.js';
import {amountProblem, dayProblem, money, signed, points, plural, txTitle, isCredit, statementName, readableText, AMOUNT_TYPES, AUTOPAY_MODES, FLAGS, DISPUTE_STATES, NOTICE_KINDS, TX_STATES} from './format.js';

export function subnav(current) {
  const items = [['overview', '/account', 'Overview'], ['statements', '/statements', 'Statements and documents'], ['notifications', '/notifications', 'Notices and alerts']];
  return el('nav', {class: 'subnav', 'aria-label': 'Account'}, el('ul', {}, items.map(([id, href, label]) =>
    el('li', {}, el('a', {href, 'data-link': '', class: id === current ? 'chip current' : 'chip', 'aria-current': id === current ? 'page' : null}, label)))));
}

export function txRow(clock, tx, {showState = true} = {}) {
  const credit = isCredit(tx), c = category(tx);
  return el('tr', {'data-tx': tx.id, class: tx.state === 'pending' ? 'pending' : null},
    el('td', {class: 'when', 'data-label': 'Date'}, tx.state === 'pending' && showState ? el('span', {class: 'pending-label'}, 'Pending') : clock.date(tx.transaction_at)),
    el('td', {class: 'what'}, el('span', {class: 'who'}, merchantIcon(tx), el('span', {class: 'who-text'}, link('/activity/' + encodeURIComponent(tx.id), txTitle(tx)),
      el('span', {class: 'sub'}, tx.merchant ? c.label : clock.date(tx.transaction_at), tx.state === 'dropped' ? ' · Dropped' : '', tx.flags.includes('disputed') ? ' · In dispute' : '')))),
    el('td', {class: 'amount' + (credit ? ' credit' : ''), 'data-label': 'Amount'}, signed(tx.amount, credit)),
    el('td', {class: 'go'}, el('a', {href: '/activity/' + encodeURIComponent(tx.id), 'data-link': '', 'aria-label': 'Details of ' + txTitle(tx) + ' ' + money(tx.amount)}, icon('next'))));
}

export function txTable(clock, items, caption) {
  return el('table', {class: 'tx-table'}, el('caption', {class: 'sr-only'}, caption),
    el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, 'Date'), el('th', {scope: 'col'}, 'Description'), el('th', {scope: 'col', class: 'amount'}, 'Amount'), el('th', {scope: 'col', class: 'go'}, el('span', {class: 'sr-only'}, 'Details')))),
    el('tbody', {}, items.map(tx => txRow(clock, tx))));
}

function stat(value, label, extra) {
  return el('div', {class: 'stat'}, el('span', {class: 'stat-value'}, value), el('span', {class: 'stat-label'}, label), extra);
}

function summaryCard(acct, clock, autopayNext) {
  const st = acct.latest_statement, limit = acct.account.credit_limit, open = acct.account.state === 'open';
  const flags = acct.flags.map(f => FLAGS[f] ? el('li', {class: 'flag flag-' + FLAGS[f][2], 'data-flag': f}, icon(FLAGS[f][1]), el('span', {}, FLAGS[f][0])) : null);
  const used = Math.max(0, acct.balance), pending = Math.max(0, acct.pending_total), free = Math.max(0, acct.available_credit);
  const usage = [{tone: 'used', label: 'Balance', value: used}, {tone: 'pending', label: 'Pending', value: pending}, {tone: 'free', label: 'Available', value: free}];
  const autopay = acct.account.autopay;
  return el('section', {class: 'card summary-card', 'aria-labelledby': 'card-name'},
    el('div', {class: 'card-head'}, el('h2', {id: 'card-name', class: 'card-name'}, link('/activity', acct.product.name, icon('next'))),
      el('span', {class: 'grow'}),
      open ? null : badge('Closed', 'muted'),
      can('payments.schedule') && open ? el('a', {href: '/account/pay', 'data-link': '', class: 'button primary small'}, 'Pay card') : null),
    el('ul', {class: 'flags'}, flags.length ? flags : el('li', {class: 'flag flag-good'}, icon('check'), el('span', {}, 'Nothing needs your attention.'))),
    el('div', {class: 'balance-row'},
      el('div', {}, el('div', {class: 'huge', 'data-balance': ''}, money(acct.balance)), el('div', {class: 'muted'}, 'Current balance'),
        el('div', {class: 'small muted'}, 'Credit limit ' + money(limit) + (acct.pending_total ? ' · Pending charges ' + money(acct.pending_total) : ''))),
      cardArt(acct.product, 160)),
    el('div', {class: 'stats'},
      st ? stat(clock.date(st.due_at), 'Payment due date') : stat('None', 'Payment due date'),
      st ? stat(money(st.minimum_left), 'Minimum payment due') : stat('No statement yet', 'Minimum payment due'),
      st ? stat(money(st.statement_balance), 'Last statement balance', st.paid_toward ? el('span', {class: 'stat-label'}, 'Paid ' + money(st.paid_toward)) : null) : stat('No statement yet', 'Last statement balance'),
      stat(money(acct.available_credit), 'Available credit')),
    el('div', {class: 'usage'}, bar(usage, 'Credit used: balance ' + money(used) + ', pending ' + money(pending) + ', available ' + money(free)), legend(usage, money)),
    el('p', {class: 'autopay-line'}, icon('repeat'), el('span', {}, autopay.mode === 'off' ? 'Autopay is off.' :
      ['Autopay is on: ', el('strong', {}, AUTOPAY_MODES[autopay.mode]), ' from ' + autopay.source + '.', autopayNext ? ' Next autopay ' + money(autopayNext.scheduled_amount) + ' on ' + clock.day(autopayNext.pay_on) + '.' : ''])));
}

function sideCard(title, href, linkText, ...body) {
  return el('section', {class: 'side-card'}, el('h2', {class: 'side-title'}, title, href ? el('a', {href, 'data-link': '', class: 'side-go', 'aria-label': linkText}, icon('next')) : null), ...body);
}

export function sources(acct, payments) {
  const list = [acct.account.autopay.source, ...payments.slice().reverse().map(p => p.source)].filter(Boolean);
  return [...new Set(list)];
}

function payPanel(ctx, payments, version) {
  const {acct, clock} = ctx, st = acct.latest_statement, opts = acct.payment_options;
  const option = (type, amount, label) => el('label', {class: 'pay-option'},
    el('input', {type: 'radio', name: 'amount_type', value: type}),
    el('span', {class: 'pay-option-text'}, el('span', {class: 'strong'}, amount), el('span', {class: 'muted small'}, label)));
  const amountError = fieldSlot('pay-amount-error'), dayError = fieldSlot('pay-day-error');
  const other = el('input', {type: 'text', name: 'amount', inputmode: 'decimal', placeholder: '0.00', 'aria-label': 'Other amount', 'aria-describedby': 'pay-amount-error'});
  const message = el('div', {class: 'form-message', 'aria-live': 'polite'});
  const submit = el('button', {type: 'submit', class: 'button primary'}, 'Schedule payment');
  const close = () => ctx.navigate('/account');
  const amountText = (type, v) => !st && type !== 'current_balance' ? 'No statement yet' : v > 0 ? money(v) : money(0) + ' (paid)';
  const form = el('form', {class: 'pay-form', novalidate: true},
    el('fieldset', {class: 'pay-amounts'}, el('legend', {}, 'Payment amount'),
      option('minimum_due', amountText('minimum_due', opts.minimum_due), 'Minimum payment due'),
      option('statement_balance', amountText('statement_balance', opts.statement_balance), 'Statement balance'),
      option('current_balance', amountText('current_balance', opts.current_balance), 'Current balance'),
      el('label', {class: 'pay-option'}, el('input', {type: 'radio', name: 'amount_type', value: 'fixed'}), el('span', {class: 'pay-option-text'}, el('span', {class: 'strong'}, 'Other amount'))),
      el('div', {class: 'other-amount field'}, other), amountError),
    el('div', {class: 'pay-fields'},
      el('label', {class: 'field'}, el('span', {}, 'Pay from'), el('select', {name: 'source'}, sources(acct, payments).map(s => el('option', {value: s}, s)))),
      el('label', {class: 'field'}, el('span', {}, 'Payment date'), el('input', {type: 'date', name: 'pay_on', value: clock.today, required: true, 'aria-describedby': 'pay-day-error'}), dayError,
        el('span', {class: 'hint'}, 'A payment for today posts at once. A later payment can be cancelled until its day starts (' + clock.zoneName + ' time).'))),
    message,
    el('div', {class: 'pay-actions'}, el('button', {type: 'button', class: 'button', onclick: close}, 'Cancel'), submit));
  other.addEventListener('focus', () => { form.querySelector('input[value=fixed]').checked = true; });
  clearOnEdit(form, message);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form), type = data.get('amount_type');
    const args = {id: acct.account_id, amount_type: type, pay_on: data.get('pay_on'), source: data.get('source')};
    let bad = false;
    if (!type) { showError(amountError, 'Choose an amount.', 'Pick one of the payment amounts.'); bad = true; }
    else if (type === 'fixed') {
      const problem = amountProblem(data.get('amount'));
      if (problem) { showError(amountError, 'Check the other amount.', problem); bad = true; } else args.amount = Number(String(data.get('amount')).trim());
    }
    const dayIssue = dayProblem(args.pay_on);
    if (dayIssue) { showError(dayError, 'Check the payment date.', dayIssue); bad = true; }
    if (bad) return;
    submit.disabled = true; message.replaceChildren(); setBusy(true);
    try {
      const out = await write('payments.schedule', args, version);
      ctx.navigate('/payments/' + encodeURIComponent(out.id), out.state === 'posted' ? 'Payment made. A payment for today posts at once.' : 'Payment scheduled.', true);
    } catch (e) {
      setBusy(false); submit.disabled = false;
      const slot = ['over_balance', 'nothing_due', 'no_statement'].includes(e.code) ? amountError : e.code === 'invalid_window' ? dayError : message;
      slot.replaceChildren(errorNotice(e, readableText));
    }
  });
  const panel = el('div', {class: 'pay-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pay-title'},
    el('div', {class: 'pay-head'}, el('span', {class: 'band-side'}), el('h2', {id: 'pay-title'}, 'Pay card'), el('button', {type: 'button', class: 'icon-button', 'aria-label': 'Close', onclick: close}, icon('close'))),
    el('div', {class: 'pay-card'}, cardArt(acct.product, 72),
      el('div', {class: 'grow'}, el('div', {class: 'strong'}, acct.product.name),
        st ? el('div', {class: 'small muted'}, 'Statement balance ' + money(st.statement_balance) + ', due ' + clock.date(st.due_at) + '. Left to pay: minimum ' + money(st.minimum_left) + ', statement balance ' + money(st.balance_left) + '.') : el('div', {class: 'small muted'}, 'No statement yet.'),
        el('div', {class: 'small muted'}, 'Current balance ' + money(acct.balance) + '. Autopay: ' + AUTOPAY_MODES[acct.account.autopay.mode] + '.'))),
    form);
  return el('div', {class: 'pay-layer'}, el('div', {class: 'pay-backdrop', onclick: close}), panel);
}

export async function accountPage(ctx) {
  const {acct, clock} = ctx, now = clock.today;
  const [txs, pays, disputes, notes, rewards] = await Promise.all([
    read('transactions.list', {start: clock.addDays(now, -45), end: now}), read('payments.list'), read('disputes.list'), read('notifications.list', {start: clock.addDays(now, -60), end: now}), read('rewards.get')]);
  const recent = txs.items.slice().sort((a, b) => (a.state === 'pending') !== (b.state === 'pending') ? (a.state === 'pending' ? -1 : 1) : b.transaction_at.localeCompare(a.transaction_at)).slice(0, 14);
  const autopayNext = pays.items.find(p => p.autopay && p.state === 'scheduled');
  const openDisputes = disputes.items.filter(d => d.state === 'open'), lastDispute = disputes.items[disputes.items.length - 1];
  const st = acct.latest_statement, entry = rewards.entries[0], lastNotes = notes.items.slice(-2).reverse();
  const pendingCount = recent.filter(t => t.state === 'pending').length;
  const left = el('div', {class: 'col-main'},
    el('section', {class: 'group'}, el('div', {class: 'group-head'}, el('h2', {}, 'Credit card'), el('span', {class: 'muted small'}, plural(1, 'account'))), summaryCard(acct, clock, autopayNext)),
    el('section', {class: 'card recent'},
      el('div', {class: 'row-between'}, el('h2', {}, 'Recent transactions'), link('/activity', 'See all activity')),
      el('p', {class: 'small muted'}, pendingCount ? plural(pendingCount, 'pending charge') + ' and the posted activity of the last 45 days.' : 'The posted activity of the last 45 days.'),
      recent.length ? txTable(clock, recent, 'Recent transactions') : emptyState('list', 'No activity in the last 45 days.')));
  const right = el('aside', {class: 'col-side', 'aria-label': 'More about this card'},
    sideCard('Latest statement', st ? '/statements/' + encodeURIComponent(st.id) : '/statements', 'Open the latest statement',
      st ? [el('p', {class: 'side-big'}, money(st.statement_balance)), el('p', {class: 'small muted'}, statementName(clock, st) + ', closed ' + clock.date(st.closing_at) + '.'), el('p', {class: 'small'}, st.due_passed ? 'The due date has passed.' : 'Due ' + clock.dateTime(st.due_at) + '.')]
        : emptyState('doc', 'No statement yet. The first statement comes after the first billing period closes.')),
    sideCard('Disputes', '/disputes', 'Open the disputes',
      el('p', {class: 'side-big'}, String(openDisputes.length), el('span', {class: 'small muted'}, ' open')),
      lastDispute ? el('p', {class: 'small'}, 'Latest: ', link('/disputes/' + encodeURIComponent(lastDispute.id), lastDispute.merchant), ', ' + DISPUTE_STATES[lastDispute.state][0].toLowerCase() + '.') : el('p', {class: 'small muted'}, 'You have no disputes.')),
    sideCard('Points', null, null,
      el('p', {class: 'side-big'}, el('span', {class: 'star'}, icon('star')), points(acct.points_balance)),
      el('p', {class: 'small muted'}, entry ? (entry.points > 0 ? '+' : '') + points(entry.points) + ' on ' + clock.date(entry.at) + ': ' + readableText(entry.note, {statements: st ? {[st.id]: statementName(clock, st)} : {}}) + '.' : 'No points activity yet.')),
    sideCard('Notices', '/notifications', 'Open all notices',
      lastNotes.length ? el('ul', {class: 'mini-notes'}, lastNotes.map(n => el('li', {}, icon((NOTICE_KINDS[n.kind] || ['', 'bell'])[1]), el('span', {}, readableText(n.title), el('span', {class: 'small muted block'}, clock.date(n.at))))))
        : el('p', {class: 'small muted'}, 'No notices in the last 60 days.')));
  const node = el('section', {class: 'page overview'}, el('h1', {class: 'page-title'}, 'Account overview'),
    ctx.flash ? notice('success', ctx.flash) : null,
    el('div', {class: 'two-col'}, left, right));
  if (!ctx.pay) return {title: 'Account overview', band: subnav('overview'), node};
  const open = acct.account.state === 'open';
  const layer = can('payments.schedule') && open ? payPanel(ctx, pays.items, acct.version)
    : el('div', {class: 'pay-layer'}, el('div', {class: 'pay-backdrop'}), el('div', {class: 'pay-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pay card'},
      el('div', {class: 'pay-head'}, el('span', {class: 'band-side'}), el('h2', {}, 'Pay card'), el('a', {href: '/account', 'data-link': '', class: 'icon-button', 'aria-label': 'Close'}, icon('close'))),
      notice('info', open ? 'Paying is off in this read-only run.' : 'This account is closed.')));
  node.append(layer);
  return {title: 'Pay card', band: subnav('overview'), node, after: () => {
    const first = layer.querySelector('input[name=amount_type]:checked') || layer.querySelector('a, button');
    if (first) first.focus();
  }};
}
