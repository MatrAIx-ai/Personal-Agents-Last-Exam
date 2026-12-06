import {read, write, can} from './api.js';
import {el, icon, link, notice, errorNotice, clearOnEdit, fieldSlot, showError, badge, merchantIcon, category, bar, legend, emptyState, backBand, setBusy} from './ui.js';
import {amountProblem, money, signed, plural, txTitle, isCredit, statementName, readableText, TX_KINDS, TX_STATES, DISPUTE_STATES, REASONS, REASON_NAMES} from './format.js';
import {txTable} from './account.js';

const ACTIONS = {
  'transaction.pending': 'Authorized, pending', 'transaction.posted': 'Posted', 'transaction.dropped': 'Dropped by the merchant', 'rewards.redeem': 'Points redeemed for this credit',
};
const TONES = ['blue', 'green', 'amber', 'red', 'violet', 'sky', 'brown', 'slate'];

async function loadTx(id) {
  try { return await read('transactions.get', {id}); }
  catch (e) { if (e.code === 'not_found') return null; throw e; }
}

function missing(title, text) {
  return {title, band: backBand('/activity', title), node: el('section', {class: 'page narrow'}, notice('error', el('strong', {}, title + '. '), text, ' ', link('/activity', 'Go to activity')))};
}

function periods(clock, statements) {
  const list = [['recent', statements.length ? 'Since the last statement' : 'Last 30 days']];
  for (const s of statements.slice().reverse().slice(0, 12)) list.push(['stm:' + s.id, statementName(clock, s)]);
  const years = [...new Set(statements.map(s => clock.dayOf(s.closing_at).slice(0, 4)).concat(clock.today.slice(0, 4)))].sort().reverse();
  for (const y of years) list.push(['year:' + y, 'All of ' + y]);
  return list;
}

function windowOf(clock, statements, period) {
  const last = statements[statements.length - 1];
  if (period.startsWith('stm:')) {
    const i = statements.findIndex(s => s.id === period.slice(4));
    if (i >= 0) return {start: i ? clock.addDays(clock.dayOf(statements[i - 1].closing_at), 1) : clock.addDays(clock.dayOf(statements[i].closing_at), -30), end: clock.dayOf(statements[i].closing_at)};
  }
  if (period.startsWith('year:')) return {start: period.slice(5) + '-01-01', end: period.slice(5) + '-12-31'};
  return {start: last ? clock.addDays(clock.dayOf(last.closing_at), 1) : clock.addDays(clock.today, -30), end: clock.today};
}

export async function activityPage(ctx) {
  const {clock, query} = ctx;
  const statements = (await read('statements.list')).items;
  const period = query.get('period') || 'recent', kind = query.get('kind') || '', state = query.get('state') || '', merchant = (query.get('merchant') || '').trim();
  const win = windowOf(clock, statements, period), args = {...win};
  if (kind) args.kind = kind;
  if (state) args.state = state;
  if (merchant) args.merchant = merchant;
  const items = (await read('transactions.list', args)).items.slice().reverse();
  const merchants = [...new Set(items.map(t => t.merchant).filter(Boolean))].sort();
  const charges = items.filter(t => !isCredit(t) && t.state === 'posted' && t.kind !== 'reversal').reduce((a, t) => a + t.amount, 0);
  const credits = items.filter(t => isCredit(t) && t.state === 'posted').reduce((a, t) => a + t.amount, 0);
  const byCat = new Map();
  for (const t of items) if (t.kind === 'purchase' && t.state === 'posted') { const c = category(t).label; byCat.set(c, (byCat.get(c) || 0) + t.amount); }
  const cats = [...byCat].sort((a, b) => b[1] - a[1]), top = cats.slice(0, 5).map(([label, value], i) => ({label, value, tone: TONES[i]}));
  if (cats.length > 5) top.push({label: 'Everything else', value: cats.slice(5).reduce((a, c) => a + c[1], 0), tone: 'slate'});
  const select = (name, label, options, value) => el('label', {class: 'field'}, el('span', {}, label),
    el('select', {name, onchange: e => e.target.form.requestSubmit()}, options.map(([v, text]) => el('option', {value: v, selected: v === value ? true : null}, text))));
  const form = el('form', {class: 'filters', method: 'get', action: '/activity', 'aria-label': 'Filter activity'},
    select('period', 'Period', periods(clock, statements), period),
    select('kind', 'Type', [['', 'All types'], ...Object.entries(TX_KINDS)], kind),
    select('state', 'Status', [['', 'All'], ...Object.entries(TX_STATES).map(([k, v]) => [k, v[0]])], state),
    el('label', {class: 'field'}, el('span', {}, 'Merchant'), el('input', {name: 'merchant', value: merchant, list: 'merchant-names', placeholder: 'Exact name', autocomplete: 'off'}),
      el('datalist', {id: 'merchant-names'}, merchants.map(m => el('option', {value: m})))),
    el('div', {class: 'filter-actions'}, el('button', {type: 'submit', class: 'button'}, 'Apply'), link('/activity', 'Clear')));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (String(v).trim() && !(k === 'period' && v === 'recent')) q.set(k, String(v).trim());
    ctx.navigate('/activity' + (q.toString() ? '?' + q : ''));
  });
  const node = el('section', {class: 'page'},
    el('div', {class: 'row-between page-head'}, el('h1', {class: 'page-title'}, 'Activity'), el('span', {class: 'muted small'}, clock.day(win.start) + ' to ' + clock.day(win.end))),
    form,
    el('div', {class: 'activity-grid'},
      el('section', {class: 'card'},
        el('p', {class: 'small muted', 'data-count': items.length}, plural(items.length, 'transaction') + '. Charges posted ' + money(charges) + ', refunds and credits posted ' + money(credits) + '.'),
        items.length ? txTable(clock, items, 'Activity') : emptyState('list', 'No transactions match these filters.')),
      el('aside', {class: 'card spend', 'aria-label': 'Spending by category'}, el('h2', {}, 'Purchases by category'),
        top.length ? [bar(top, 'Posted purchases by category'), legend(top, money)] : el('p', {class: 'small muted'}, 'No posted purchases in this view.'))));
  return {title: 'Activity', band: null, node};
}

function recoveryBlock(r) {
  const parts = [{tone: 'used', label: 'Net charge', value: r.net_charge}, {tone: 'free', label: 'Refunded for good', value: r.refunded_final}, {tone: 'pending', label: 'Temporary credit', value: r.temporary_credit}];
  return el('section', {class: 'detail-section'}, el('h2', {}, 'Refunds and credits'),
    el('p', {class: 'small muted'}, 'Of the charge of ' + money(r.amount) + ', ' + money(r.refunded_final) + ' is refunded for good and ' + money(r.temporary_credit) + ' is a temporary credit. You still pay ' + money(r.net_charge) + '.'),
    bar(parts, 'Charge split: net ' + money(r.net_charge) + ', refunded ' + money(r.refunded_final) + ', temporary ' + money(r.temporary_credit)), legend(parts, money));
}

export function lastDisputeDay(acct, clock, tx) {
  return tx.posted_at ? clock.addDays(clock.dayOf(tx.posted_at), acct.issuer.rules.dispute_window_days) : null;
}

export async function transactionPage(ctx) {
  const {acct, clock} = ctx, out = await loadTx(ctx.params[0]);
  if (!out) return missing('Transaction not found', 'No transaction has this ID.');
  const tx = out.transaction, credit = isCredit(tx), c = category(tx);
  const relates = tx.relates_to ? await loadTx(tx.relates_to) : null;
  const rows = [
    ['Description', txTitle(tx)], ['Type', (tx.kind === 'fee' && tx.fee_type === 'annual' ? 'Annual fee' : TX_KINDS[tx.kind]) + (tx.merchant ? ' · ' + c.label : '')],
    ['Status', badge(TX_STATES[tx.state][0], TX_STATES[tx.state][1])],
    ['Transaction date', clock.dateTime(tx.transaction_at)],
    tx.posted_at ? ['Posted on', clock.dateTime(tx.posted_at)] : null,
    tx.dropped_at ? ['Dropped on', clock.dateTime(tx.dropped_at) + (tx.drop_reason ? '. ' + tx.drop_reason : '')] : null,
    tx.pending_amount != null && tx.pending_amount !== tx.amount ? ['Amount held while pending', money(tx.pending_amount)] : null,
    relates ? ['For the charge', link('/activity/' + encodeURIComponent(relates.transaction.id), txTitle(relates.transaction) + ', ' + money(relates.transaction.amount) + ' on ' + clock.date(relates.transaction.transaction_at))] : null,
    tx.dispute_id ? ['Dispute', link('/disputes/' + encodeURIComponent(tx.dispute_id), 'Open the dispute')] : null,
    out.offer ? ['Offer', readableText(out.offer.terms || 'A card offer')] : null,
  ].filter(Boolean);
  const disputable = tx.kind === 'purchase' && tx.state === 'posted' && out.disputes.every(d => d.state === 'withdrawn');
  const lastDay = tx.kind === 'purchase' ? lastDisputeDay(acct, clock, tx) : null, inWindow = lastDay && clock.today <= lastDay;
  const net = out.recovery ? out.recovery.net_charge : null;
  const actions = el('div', {class: 'detail-actions'},
    disputable && inWindow && net > 0 && can('disputes.open') ? el('a', {href: '/activity/' + encodeURIComponent(tx.id) + '/dispute', 'data-link': '', class: 'button primary'}, icon('flag'), 'Report a problem') : null,
    disputable && lastDay && net > 0 ? el('p', {class: 'small muted'}, inWindow ? 'You can dispute this charge until ' + clock.day(lastDay) + '.' : 'The time to dispute this charge ended on ' + clock.day(lastDay) + '.') : null,
    tx.state === 'pending' ? el('p', {class: 'small muted'}, 'A pending charge can be disputed after it posts.') : null);
  const node = el('section', {class: 'page detail-page'},
    el('div', {class: 'detail-panel'},
      el('div', {class: 'detail-tools'}, el('button', {type: 'button', class: 'icon-button', 'aria-label': 'Print', onclick: () => window.print()}, icon('print'))),
      el('div', {class: 'detail-top'},
        el('div', {class: 'detail-amount'}, el('div', {class: 'big-amount' + (credit ? ' credit' : '')}, signed(tx.amount, credit)), el('div', {class: 'muted small'}, TX_STATES[tx.state][0] + ' ' + (TX_KINDS[tx.kind] || '').toLowerCase())),
        el('div', {class: 'detail-when'}, el('span', {class: 'round-icon'}, icon('calendar')), el('div', {}, el('div', {}, clock.date(tx.transaction_at)), el('div', {class: 'muted small'}, 'Transaction date'),
          tx.note ? el('p', {class: 'detail-note'}, readableText(tx.note)) : null, tx.note ? el('div', {class: 'muted small'}, 'Merchant or issuer note') : null)),
        el('div', {class: 'detail-who'}, merchantIcon(tx, 'lg'), el('div', {}, el('div', {class: 'strong'}, txTitle(tx)), el('div', {class: 'muted small'}, c.label)))),
      el('dl', {class: 'detail-list'}, rows.map(([k, v]) => el('div', {class: 'detail-row'}, el('dt', {}, k), el('dd', {}, v)))),
      out.recovery && (out.recovery.refunded_final > 0 || out.recovery.temporary_credit > 0 || out.disputes.length) ? recoveryBlock(out.recovery) : null,
      out.related.length ? el('section', {class: 'detail-section'}, el('h2', {}, tx.kind === 'purchase' ? 'Related refunds and credits' : 'Related charge'), txTable(clock, out.related, tx.kind === 'purchase' ? 'Related refunds and credits' : 'Related charge')) : null,
      out.disputes.length ? el('section', {class: 'detail-section'}, el('h2', {}, 'Disputes on this charge'),
        el('ul', {class: 'plain-list'}, out.disputes.map(d => el('li', {}, link('/disputes/' + encodeURIComponent(d.id), REASON_NAMES[d.reason] + ', ' + money(d.amount)), ' ', badge(DISPUTE_STATES[d.state][0], DISPUTE_STATES[d.state][1]), el('span', {class: 'muted small'}, ' opened ' + clock.date(d.opened_at)))))) : null,
      el('section', {class: 'detail-section'}, el('h2', {}, 'History'),
        el('ul', {class: 'timeline'}, tx.history.map(h => el('li', {}, el('span', {class: 'strong'}, ACTIONS[h.action] || 'Updated'), h.amount != null ? ' · ' + money(h.amount) : '', el('span', {class: 'muted small block'}, clock.dateTime(h.at)))))),
      actions,
      el('div', {class: 'good-to-know'}, el('h2', {}, 'Good to know'), el('p', {class: 'small muted'}, 'A pending charge can still change or drop. A refund from the merchant is final. A temporary credit is taken back if the dispute ends for the merchant or the merchant refunds you.'))));
  return {title: txTitle(tx), band: backBand('/activity', 'Transaction details'), node};
}

function disputeHead(clock, tx) {
  return el('p', {class: 'dispute-about'}, merchantIcon(tx, 'sm'), el('span', {}, txTitle(tx) + ', ' + money(tx.amount) + ' on ' + clock.date(tx.transaction_at)));
}

function disputesOff() {
  return {title: 'Report a problem', band: backBand('/activity', 'Report a problem'), node: el('section', {class: 'page narrow'}, notice('info', 'Disputes are off in this read-only run.'))};
}

export async function disputeReasonPage(ctx) {
  const out = await loadTx(ctx.params[0]);
  if (!out) return missing('Transaction not found', 'No transaction has this ID.');
  if (!can('disputes.open')) return disputesOff();
  const tx = out.transaction, chosen = ctx.query.get('reason'), back = '/activity/' + encodeURIComponent(tx.id);
  const message = el('div', {class: 'form-message', 'aria-live': 'polite'});
  const form = el('form', {class: 'reason-form', novalidate: true},
    el('fieldset', {}, el('legend', {class: 'sr-only'}, 'Problem'),
      el('ul', {class: 'reason-list'}, REASONS.map(([value, text, sub]) => el('li', {class: 'reason'},
        el('label', {}, el('input', {type: 'radio', name: 'reason', value, checked: value === chosen ? true : null}), el('span', {}, text, sub ? el('span', {class: 'small muted block'}, sub) : null)))))),
    message,
    el('div', {class: 'form-actions right'}, el('button', {type: 'submit', class: 'button primary wide'}, 'Next')));
  clearOnEdit(form, message);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const reason = new FormData(form).get('reason');
    if (!reason) { message.replaceChildren(notice('error', el('strong', {}, 'Choose one.'), ' Pick the problem that fits best.')); return; }
    ctx.navigate(back + '/dispute/details?reason=' + encodeURIComponent(reason));
  });
  const node = el('section', {class: 'page step-page'}, el('h2', {class: 'step-title'}, 'What is wrong with this transaction?'),
    el('p', {class: 'small'}, 'Choose the problem that fits best.'), disputeHead(ctx.clock, tx), form);
  return {title: 'Report a problem', band: backBand(back, 'Report a problem'), node};
}

export async function disputeDetailsPage(ctx) {
  const {clock} = ctx, out = await loadTx(ctx.params[0]);
  if (!out) return missing('Transaction not found', 'No transaction has this ID.');
  if (!can('disputes.open')) return disputesOff();
  const tx = out.transaction, reason = ctx.query.get('reason'), base = '/activity/' + encodeURIComponent(tx.id);
  const known = REASONS.find(([v]) => v === reason);
  if (!known) return {title: 'Report a problem', band: backBand(base, 'Report a problem'), node: el('section', {class: 'page narrow'}, notice('error', el('strong', {}, 'Choose a problem first. '), link(base + '/dispute', 'Go to the first step')))};
  const version = ctx.acct.version, net = out.recovery ? out.recovery.net_charge : tx.amount;
  const message = el('div', {class: 'form-message', 'aria-live': 'polite'});
  const submit = el('button', {type: 'submit', class: 'button primary wide'}, 'Submit dispute');
  const amountError = fieldSlot('dispute-amount-error'), noteError = fieldSlot('dispute-note-error');
  const form = el('form', {class: 'dispute-form', novalidate: true},
    el('label', {class: 'field'}, el('span', {}, 'Amount to dispute'), el('input', {type: 'text', name: 'amount', inputmode: 'decimal', value: net > 0 ? net.toFixed(2) : '', 'aria-describedby': 'dispute-amount-error'}),
      el('span', {class: 'hint'}, 'Up to the net charge of ' + money(net) + ' (the charge less any refunds).'), amountError),
    el('label', {class: 'field'}, el('span', {}, 'What happened?'), el('textarea', {name: 'note', rows: 5, maxlength: 2000, placeholder: 'For example: the date, what you expected and what you got.', 'aria-describedby': 'dispute-note-error'}),
      el('span', {class: 'hint'}, 'Describe what your receipt or messages show.'), noteError),
    message,
    el('div', {class: 'form-actions'}, el('a', {href: base + '/dispute?reason=' + encodeURIComponent(reason), 'data-link': '', class: 'button'}, 'Back'), submit));
  clearOnEdit(form, message);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = new FormData(form), problem = amountProblem(data.get('amount')), amount = Number(String(data.get('amount')).trim()), note = String(data.get('note') || '').trim();
    if (problem) showError(amountError, 'Check the amount.', problem);
    if (!note) showError(noteError, 'Tell us what happened.', 'Write a short note about the problem.');
    if (problem || !note) return;
    submit.disabled = true; message.replaceChildren(); setBusy(true);
    try {
      const res = await write('disputes.open', {id: tx.id, amount, reason, note}, version);
      ctx.navigate('/disputes/' + encodeURIComponent(res.id), 'Dispute sent. We will review it and tell you what happens.', true);
    } catch (err) { setBusy(false); submit.disabled = false; (err.code === 'over_net' ? amountError : message).replaceChildren(errorNotice(err, readableText)); }
  });
  const node = el('section', {class: 'page step-page'}, el('h2', {class: 'step-title'}, 'Tell us more'), disputeHead(clock, tx),
    el('p', {class: 'chosen'}, el('span', {class: 'muted'}, 'Problem: '), el('strong', {}, known[1]), ' ', link(base + '/dispute?reason=' + encodeURIComponent(reason), 'Change')),
    form);
  return {title: 'Report a problem', band: backBand(base + '/dispute?reason=' + encodeURIComponent(reason), 'Report a problem'), node};
}
