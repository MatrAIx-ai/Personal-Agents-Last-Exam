import { choices, has } from './api.js';
import { el, box, btn, link, p, path, panel, heading, empty, fact, field, input, select, human, options,
  limits, dollars, cents, date, month, chip, money, avatar } from './ui.js';
import { requestsPanel } from './requests.js';

const cardName = (s, id) => s.cards.find(c => c.card_id === id)?.nickname || 'Unmatched card';
const statusOf = row => row.effective_status === 'expired' ? 'expired_hold' : row.effective_status;
const calendarDay = value => date(value, { year: 'numeric', month: '2-digit', day: '2-digit' });
function dayHeading(value, now) {
  const day = calendarDay(value);
  if (day === calendarDay(now)) return 'Today';
  const [m, d, y] = calendarDay(now).split('/').map(Number);
  const previous = new Date(Date.UTC(y, m - 1, d - 1, 16));
  if (day === calendarDay(previous)) return 'Yesterday';
  return date(value, { month: 'long', day: 'numeric', year: 'numeric' });
}

export function transactionRows(s, rows, grouped = false) {
  if (!rows.length) return empty('No transactions yet', 'Purchases and authorization decisions will appear here.');
  const list = box('rows');
  let previous;
  for (const row of rows) {
    const day = dayHeading(row.decided_at, s.now);
    if (grouped && day !== previous) list.append(el('h3', { class: 'day' }, day));
    previous = day;
    list.append(el('a', { class: 'transaction-row', href: path('transactions', row.authorization_id) },
      avatar(row.merchant_name), box('row-name', el('strong', {}, row.merchant_name),
        el('small', {}, human(row.category) + ' · ' + cardName(s, row.card_id))),
      el('time', { datetime: row.decided_at }, date(row.decided_at, grouped ? { hour: 'numeric', minute: '2-digit' } :
        { month: 'short', day: 'numeric', year: 'numeric' })),
      box('row-value', el('strong', {}, money(row.amount_cents)), chip(statusOf(row))), el('span', { class: 'chevron', 'aria-hidden': 'true' }, '›')));
  }
  return list;
}

export function transactionsPage(s) {
  const list = box('');
  const query = input({ type: 'search', placeholder: 'Search transactions', 'aria-label': 'Search transactions', value: s.filters.search || '' });
  const card = select([['', 'All cards'], ...s.cards.map(c => [c.card_id, c.nickname])],
    s.filters.card ?? new URLSearchParams(location.search).get('card'));
  const status = select([['', 'All statuses'], ...options(['captured', 'declined', 'pending', 'expired_hold', 'reversed', 'refunded', 'partially_refunded'])], s.filters.status);
  function filter() {
    Object.assign(s.filters, { search: query.value, card: card.value, status: status.value });
    const text = query.value.trim().toLowerCase();
    const visible = s.transactions.filter(row => (!card.value || row.card_id === card.value) && (!status.value || statusOf(row) === status.value) &&
      [row.merchant_name, human(row.category), cardName(s, row.card_id)].some(word => word.toLowerCase().includes(text)));
    if (!s.transactions.length) {
      list.replaceChildren(empty('No transactions yet', 'Purchases and authorization decisions will appear here.', link('View cards', '/cards', 'button')));
      return;
    }
    list.replaceChildren(visible.length ? transactionRows(s, visible, true) : empty('No matching transactions',
      'Purchases that match these filters will appear here.', btn('Clear filters', () => { query.value = card.value = status.value = ''; filter(); })));
  }
  query.oninput = card.onchange = status.onchange = filter;
  filter();
  return box('page', heading('Transactions', 'Review purchases, holds and declines across your cards.',
    s.transactions.length > 0 && link('Latest activity', path('transactions', s.transactions[0].authorization_id), 'button primary')),
    box('filter-panel', field('Search', query), field('Card', card), field('Status', status)), list);
}

function disputesPanel(s, row) {
  const disputes = s.results.disputes.disputes;
  const canOpen = ['captured', 'partially_refunded'].includes(row.effective_status) &&
    Date.parse(s.now) < Date.parse(row.captured_at) + 120 * 86400000 && !disputes.some(d => d.status !== 'withdrawn');
  const open = s.action('disputes.open', 'Open dispute', () => {
    const reason = select(options(choices('disputes.open', 'reason')));
    const note = el('textarea', { required: true, maxlength: 500, rows: 3 });
    s.openForm({ title: 'Open dispute', content: box('form-stack', field('Reason', reason), field('Note', note)), submit: 'Submit dispute',
      prepare: () => {
        if (!note.value.trim()) throw new Error('Add a note describing the issue.');
        return ['disputes.open', { authorization_id: row.authorization_id, reason: reason.value, note: note.value.trim() }];
      }, success: 'Dispute submitted.' });
  }, 'primary');
  return panel('Disputes', disputes.map(d => box('request', box('between', el('strong', {}, human(d.reason)), chip(d.status)), p(d.note),
    p('Submitted ' + date(d.submitted_at)), d.status === 'submitted' && s.confirm('disputes.withdraw', 'Withdraw dispute',
      { dispute_id: d.dispute_id }, 'Withdraw this dispute for ' + row.merchant_name + '?', 'Dispute withdrawn.'))),
    canOpen ? open : !disputes.length && p('Disputes are available for captured charges with an outstanding amount, within 120 days of capture.'));
}

export function transactionPage(s) {
  const row = s.transaction;
  const snapshot = row.limits_in_force || {};
  return box('page narrow', link('← All transactions', '/transactions', 'back'), heading('Transaction details', date(row.decided_at),
    row.card_id && link('View card', path('cards', row.card_id), 'button primary')),
    box('payment-hero', avatar(row.merchant_name), el('h2', {}, row.merchant_name), p(human(row.category)),
      el('strong', { class: 'big-number' }, money(row.amount_cents)), chip(statusOf(row))),
    panel('Authorization', box('facts', fact('Card', cardName(s, row.card_id)), fact('Decision', human(row.decision)),
      row.decline_code && fact('Decline reason', human(row.decline_code)), row.expires_at && fact('Hold expiry', date(row.expires_at)),
      row.captured_at && fact('Captured', date(row.captured_at)), row.captured_at && fact('Captured amount', money(row.captured_cents)))),
    panel('Limits at authorization', box('facts', limits.filter(key => key in snapshot).map(key => fact(human(key), money(snapshot[key])))),
      !limits.some(key => key in snapshot) && p('No matching card limits were recorded.')), disputesPanel(s, row),
    el('small', { class: 'muted' }, 'ID: ' + row.authorization_id));
}

export function statementsPage(s) {
  const rows = s.results.statements.statements.slice().sort((a, b) => Date.parse(b.period_start) - Date.parse(a.period_start));
  return box('page narrow', heading('Statements', 'Monthly activity and closing balances for your account.',
    rows.length > 0 && link('Latest statement', path('statements', rows[0].statement_id), 'button primary')),
    !rows.length ? empty('No statements yet', 'Your issued monthly statements will appear here.', link('View transactions', '/transactions', 'button')) :
      box('rows', rows.map(row => el('a', { class: 'statement-row', href: path('statements', row.statement_id) },
        box('calendar-mark', el('small', {}, date(row.period_start, { month: 'short' })), el('b', {}, date(row.period_start, { year: 'numeric' }))),
        box('row-name', el('strong', {}, month(row.period_start)), el('small', {}, money(row.debits_cents) + ' debits · ' + money(row.credits_cents) + ' credits')),
        box('row-value', el('strong', {}, money(row.closing_balance_cents)), el('small', {}, 'Closing balance')),
        el('span', { class: 'chevron', 'aria-hidden': 'true' }, '›')))));
}

export function statementPage(s) {
  const row = s.results.statement.statement;
  const charges = new Map(s.transactions.map(t => [t.authorization_id, t]));
  return box('page narrow', link('← All statements', '/statements', 'back'), heading(month(row.period_start), 'Statement issued ' + date(row.issued_at),
    link('View transactions', '/transactions', 'button primary')),
    box('payment-hero', el('span', {}, 'Closing balance'), el('strong', { class: 'big-number' }, money(row.closing_balance_cents))),
    panel('Balance summary', box('facts', fact('Opening balance', money(row.opening_balance_cents)), fact('Debits', money(row.debits_cents)),
      fact('Credits', money(row.credits_cents)), fact('Closing balance', money(row.closing_balance_cents)))),
    panel('Line items', row.line_items.length ? row.line_items.map(item => {
      const charge = charges.get(item.authorization_id);
      const name = charge?.merchant_name || human(item.kind);
      return box('ledger-row', avatar(name), box('row-name', charge ? link(name, path('transactions', charge.authorization_id)) : el('strong', {}, name),
        el('small', {}, human(item.kind) + ' · ' + date(item.at))), el('strong', {}, (item.direction === 'debit' ? '−' : '+') + money(item.amount_cents)));
    }) : p('No entries in this statement period.')));
}

export function accountPage(s) {
  const funding = s.results.funding.funding;
  const alerts = s.results.alerts.alerts;
  const update = 'alerts.preferences.update';
  const openCard = s.cards.some(card => card.status !== 'closed');
  const revealAccess = s.controls.delegate.may_reveal && has('cards.reveal');
  const requestMessage = result => result.outcome === 'applied' ? 'Alert preference updated.' : 'Change requested. Review it below.';
  function alertRow(key) {
    const enabled = alerts[key];
    const fixed = key === 'codes' && s.controls.verification.mode === 'email_code';
    const disabledReason = fixed ? 'Email verification requires this alert.' :
      enabled && !openCard ? 'An open card is required to turn off an alert.' : '';
    const label = human(key);
    const toggle = s.action(update, enabled ? 'On' : 'Off', () => s.openForm({
      title: (enabled ? 'Turn off ' : 'Turn on ') + label.toLowerCase() + '?',
      content: p(enabled ? 'Turning this alert off requires verification.' : 'You will receive these alerts on your account.'),
      submit: enabled ? 'Request change' : 'Turn on', prepare: () => [update, { alert: key, enabled: !enabled }], success: requestMessage
    }), 'switch' + (enabled ? ' on' : ''), disabledReason);
    const button = toggle.matches('button') ? toggle : toggle.querySelector('button');
    button.setAttribute('role', 'switch');
    button.setAttribute('aria-checked', enabled);
    button.setAttribute('aria-label', label);
    return box('preference', el('strong', {}, label), toggle);
  }
  const threshold = s.action(update, 'Edit threshold', () => {
    const amount = dollars(alerts.decline_threshold_cents == null ? '' : (alerts.decline_threshold_cents / 100).toFixed(2));
    amount.required = false;
    s.openForm({ title: 'Decline threshold', content: box('form-stack', p('Leave blank to receive alerts for every decline. A higher threshold requires verification.'),
      field('Minimum decline amount ($)', amount)), prepare: () => [update, { decline_threshold_cents: amount.value === '' ? null : cents(amount) }],
      success: requestMessage });
  }, 'primary');
  return box('page', heading('Account', 'Manage funding and notifications for your wallet.'),
    box('columns', panel('Funding', p('Local funding balance · USD'), el('strong', { class: 'big-number' }, money(funding.available_cents)),
      p('Available to spend'), box('facts', fact('Account balance', money(funding.balance_cents)), fact('Pending holds', money(funding.open_holds_cents)))),
      panel('Account access', box('facts', fact('Owner', s.controls.account.owner_name || 'Account owner'), fact('Connection', 'Delegate'),
        fact('New card limit ceiling', money(s.controls.delegate.card_ceiling_cents)), fact('Verification', human(s.controls.verification.mode)),
        fact('Card reveals', revealAccess ? 'Allowed' : 'Restricted')))),
    panel('Alert preferences', ['declines', 'receipts', 'card_events', 'disputes', 'codes'].map(alertRow),
      box('preference', fact('Decline threshold', alerts.decline_threshold_cents == null ? 'All declines' : money(alerts.decline_threshold_cents)), threshold)),
    requestsPanel(s, s.requests.filter(r => ['alert_disable', 'alert_threshold'].includes(r.field))));
}
