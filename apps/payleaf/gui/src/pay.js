import {read, write, can, PayError} from './api.js';
import {el, svg, fieldError, numberProblem, recheckOnInput, icon, link, avatar, badge, notice, errorNotice, emptyState, tabs, bar, dialog, setBusy} from './ui.js';
import {CHANGE_STATES, INQUIRY_STATES, DEPOSIT_STATES, FILING, money, plural, percent, accountLine} from './format.js';

const payTabs = current => tabs([['stubs', '/pay', 'Pay stubs'], ['deposit', '/pay/deposit', 'Direct deposit'], ['calendar', '/pay/calendar', 'Pay calendar'], ['questions', '/pay/questions', 'Pay questions']], current);
const STUB_FLAGS = {short_deposit: ['Net pay was below the fixed deposits', 'bad'], deductions_cut: ['Some deductions were cut', 'waiting']};
const KIND = {salary: 'Salary', reimbursement: 'Reimbursement', bonus: 'Bonus', other: 'Other', benefit: 'Benefit', retirement: 'Retirement'};

function yearSelect(years, year, onPick, id = 'filter-year') {
  return el('div', {class: 'field inline'}, el('label', {for: id}, 'Year'),
    el('select', {id, onchange: e => onPick(e.target.value)}, years.map(y => el('option', {value: y, selected: y === year}, y))));
}

function netChart(rows, office) {
  const w = 640, h = 150, pad = 26, max = Math.max(...rows.map(r => r.earnings_total), 1), step = (w - pad) / Math.max(rows.length, 1);
  const node = svg('svg', {class: 'net-chart', viewBox: `0 0 ${w} ${h + 22}`, role: 'img', 'aria-label': 'Net pay and earnings of each pay stub of the year'});
  for (const f of [0.5, 1]) node.append(svg('line', {x1: pad, x2: w, y1: h - f * (h - 10), y2: h - f * (h - 10), class: 'grid-line'}), svg('text', {x: 0, y: h - f * (h - 10) + 4, class: f === 1 ? 'axis-text keep' : 'axis-text'}, Math.round(max * f / 100) / 10 + 'k'));
  rows.forEach((r, i) => {
    const x = pad + i * step + step * 0.18, bw = step * 0.64, eh = r.earnings_total / max * (h - 10), nh = Math.max(0, r.net_pay) / max * (h - 10);
    node.append(svg('rect', {x, y: h - eh, width: bw, height: eh, class: 'bar-earn', rx: 2}, svg('title', {}, office.day(r.pay_date) + ': earnings ' + money(r.earnings_total))),
      svg('rect', {x, y: h - nh, width: bw, height: nh, class: 'bar-net', rx: 2}, svg('title', {}, office.day(r.pay_date) + ': net pay ' + money(r.net_pay))));
    if (rows.length <= 14 || (i % 2 === 0 && i !== rows.length - 2) || i === rows.length - 1) node.append(svg('text', {x: i === 0 ? x : i === rows.length - 1 ? x + bw : x + bw / 2, y: h + 16, 'text-anchor': i === 0 ? 'start' : i === rows.length - 1 ? 'end' : 'middle', class: i === 0 || i === rows.length - 1 ? 'axis-text keep' : 'axis-text'}, office.day(r.pay_date).replace(/, \d{4}$/, '')));
  });
  return node;
}

export async function stubsPage({office, query, navigate}) {
  const list = await read('pay_statements.list');
  const years = [...new Set(list.items.map(s => s.pay_date.slice(0, 4)))].sort().reverse();
  const year = years.includes(query.get('year')) ? query.get('year') : years[0];
  const rows = list.items.filter(s => s.pay_date.startsWith(year || ''));
  const notes = rows.some(s => s.flags.length);
  const sum = k => rows.reduce((a, r) => a + r[k], 0);
  const tiles = [['Earnings', sum('earnings_total'), 'money'], ['Taxes', sum('taxes_total'), 'landmark'], ['Deductions', sum('deductions_total'), 'shield'], ['Net pay', sum('net_pay'), 'bank']];
  return {title: 'Pay stubs', node: el('section', {class: 'page'}, payTabs('stubs'),
    el('div', {class: 'page-head'}, el('h1', {}, 'Pay stubs'), years.length ? yearSelect(years, year, y => navigate('/pay' + (y === years[0] ? '' : '?year=' + y))) : null),
    rows.length ? el('div', {class: 'tiles'}, tiles.map(([label, value, pic]) => el('div', {class: 'tile'}, el('span', {class: 'tile-icon'}, icon(pic)), el('span', {class: 'small muted'}, label + ' in ' + year), el('span', {class: 'big'}, money(value))))) : null,
    rows.length ? el('section', {class: 'card chart-card'}, el('h2', {}, 'Each pay of ' + year), el('ul', {class: 'legend'}, el('li', {class: 'lg-earn'}, 'Earnings'), el('li', {class: 'lg-net'}, 'Net pay')), netChart(rows, office)) : null,
    el('section', {class: 'card list-card'}, el('div', {class: 'list-head'}, el('h2', {}, plural(rows.length, 'pay stub')), null),
      rows.length ? el('table', {class: 'table stubs-table'}, el('thead', {}, el('tr', {}, ['Pay date', 'Pay period', 'Earnings', 'Taxes', 'Deductions', 'Net pay', notes ? 'Notes' : null].filter(Boolean).map(h => el('th', {}, h)))),
        el('tbody', {}, [...rows].reverse().map(s => el('tr', {'data-stub': s.id}, el('td', {}, link('/pay/stubs/' + encodeURIComponent(s.id), office.weekday(s.pay_date))), el('td', {}, office.range(s.period_start, s.period_end)),
          el('td', {class: 'num'}, money(s.earnings_total)), el('td', {class: 'num'}, money(s.taxes_total)), el('td', {class: 'num'}, money(s.deductions_total)), el('td', {class: 'num strong'}, money(s.net_pay)),
          notes ? el('td', {}, s.flags.map(f => badge(...(STUB_FLAGS[f] || [f, 'muted'])))) : null))))
        : emptyState('receipt', 'No pay stub yet.'))),
  };
}

function lines(title, pic, head, rows, total) {
  return el('section', {class: 'card lines-card'}, el('h2', {class: 'card-title'}, icon(pic), title),
    rows.length ? el('table', {class: 'table lines'}, el('thead', {}, el('tr', {}, head.map(h => el('th', {class: h.endsWith('#') ? 'num' : null}, h.replace('#', ''))))), el('tbody', {}, rows),
      el('tfoot', {}, el('tr', {}, el('td', {colspan: head.length - 1}, 'Total'), el('td', {class: 'num strong'}, money(total))))) : emptyState(pic, 'None on this pay stub.'));
}

export async function stubPage({office, params}) {
  let s;
  try { s = (await read('pay_statements.get', {id: params[0]})).statement; }
  catch (e) {
    if (e.code !== 'not_found') throw e;
    return {title: 'Pay stub not found', node: el('section', {class: 'page'}, payTabs('stubs'), el('div', {class: 'page-head'}, el('h1', {}, 'Pay stub not found')),
      notice('error', el('strong', {}, 'Not found. '), 'No pay stub has this address. ', link('/pay', 'Go to Pay stubs')))};
  }
  const questions = (await read('inquiries.list', {id: s.id})).items;
  const asked = id => id ? el('span', {class: 'small muted'}, ' · asked about') : null;
  const used = s.settings_used;
  return {title: 'Pay stub ' + office.day(s.pay_date), node: el('section', {class: 'page'}, payTabs('stubs'),
    el('div', {class: 'page-head'}, el('div', {}, link('/pay', el('span', {class: 'back-link'}, icon('back'), 'All pay stubs')), el('h1', {}, 'Pay stub for ' + office.weekday(s.pay_date)))),
    el('section', {class: 'card stub-summary'},
      el('div', {class: 'stub-net'}, el('span', {class: 'small muted'}, 'Net pay'), el('span', {class: 'huge'}, money(s.net_pay)),
        el('span', {class: 'muted'}, 'Pay period ' + office.range(s.period_start, s.period_end)), el('span', {class: 'muted small'}, 'Posted ' + office.dateTime(s.posted_at))),
      el('div', {class: 'stub-break'},
        bar([{value: s.net_pay, tone: 'net', label: 'Net pay'}, {value: s.taxes_total, tone: 'tax', label: 'Taxes'}, {value: s.deductions_total, tone: 'ded', label: 'Deductions'}], 'Where the earnings of ' + money(s.earnings_total) + ' went'),
        el('ul', {class: 'legend'}, el('li', {class: 'lg-earn'}, 'Earnings ' + money(s.earnings_total)), el('li', {class: 'lg-net'}, 'Net pay ' + money(s.net_pay)), el('li', {class: 'lg-tax'}, 'Taxes ' + money(s.taxes_total)), el('li', {class: 'lg-ded'}, 'Deductions ' + money(s.deductions_total))),
        s.flags.map(f => badge(...(STUB_FLAGS[f] || [f, 'muted']))))),
    el('div', {class: 'stub-grid'},
      lines('Earnings', 'money', ['Item', 'Kind', 'Amount#'], s.earnings.map(l => el('tr', {}, el('td', {}, l.text, asked(l.inquiry_id)), el('td', {}, KIND[l.kind] || l.kind), el('td', {class: 'num'}, money(l.amount)))), s.earnings_total),
      lines('Taxes', 'landmark', ['Tax', 'Amount#'], s.taxes.map(l => el('tr', {}, el('td', {}, l.text), el('td', {class: 'num'}, money(l.amount)))), s.taxes_total),
      lines('Deductions', 'shield', ['Item', 'Due', 'Taken#'], s.deductions.map(l => el('tr', {}, el('td', {}, l.text), el('td', {}, money(l.due)), el('td', {class: 'num'}, money(l.amount)))), s.deductions_total),
      lines('Deposits', 'bank', ['Account', 'Status', 'Amount#'], s.deposits.map(d => el('tr', {}, el('td', {}, d.account.kind === 'check' ? 'Paper check' : d.account.label + ' •••• ' + d.account.last4,
        d.reissued_to ? el('span', {class: 'small muted'}, ' · sent again to ' + (d.reissued_to.kind === 'check' ? 'a paper check' : d.reissued_to.label + ' •••• ' + d.reissued_to.last4)) : null),
        el('td', {}, badge(...(DEPOSIT_STATES[d.state] || [d.state, 'muted'])), d.history.filter(h => h.reason).map(h => el('span', {class: 'small muted'}, ' ' + h.reason))), el('td', {class: 'num'}, money(d.amount)))), s.net_pay)),
    el('section', {class: 'card'}, el('h2', {class: 'card-title'}, icon('briefcase'), 'Settings this pay used'),
      el('dl', {class: 'facts'},
        el('div', {}, el('dt', {}, 'Retirement savings'), el('dd', {}, percent(used.retirement.percent) + ' of salary')),
        el('div', {}, el('dt', {}, 'Tax withholding form'), el('dd', {}, FILING[used.withholding.filing_status] + (used.withholding.extra_withholding ? ', ' + money(used.withholding.extra_withholding) + ' extra' : ''))),
        el('div', {}, el('dt', {}, 'Deposit setup'), el('dd', {}, used.deposit.accounts.map(a => { const x = accountLine(a); return x.name + ' ' + x.last4 + ': ' + x.share; }).join('; '))))),
    el('section', {class: 'card'}, el('h2', {class: 'card-title'}, icon('question'), 'Questions about this pay stub'),
      el('p', {class: 'muted'}, 'Questions about this pay stub can be asked until ' + office.day(s.last_inquiry_day) + '.'),
      questions.length ? el('ul', {class: 'question-list'}, questions.map(q => el('li', {}, questionItem(q, office, s)))) : emptyState('question', 'No question about this pay stub.'))),
  };
}

function questionItem(q, office, statement) {
  const line = statement && q.line_id ? [...statement.earnings, ...statement.taxes, ...statement.deductions].find(l => l.line_id === q.line_id) : null;
  return el('div', {class: 'question', 'data-inquiry': q.id},
    el('div', {class: 'row-between'}, el('span', {class: 'strong'}, (line ? line.text : 'The whole pay stub') + ': ' + money(q.amount) + ' in question'), badge(...(INQUIRY_STATES[q.state] || [q.state, 'muted']))),
    el('p', {}, q.note), el('p', {class: 'small muted'}, 'Asked ' + office.dateTime(q.opened_at) + (q.withdrawn_at ? ' · withdrawn ' + office.dateTime(q.withdrawn_at) : '')),
    q.answer ? el('div', {class: 'answer'}, el('span', {class: 'strong'}, q.answer.outcome === 'corrected' ? 'Corrected: ' + money(q.answer.correction_amount) + ' on a later pay' : 'No change'),
      el('p', {}, q.answer.note), el('span', {class: 'small muted'}, q.answer.answered_by + ', ' + office.dateTime(q.answer.answered_at))) : null);
}

function accountRows(accounts) {
  return el('ul', {class: 'account-list'}, accounts.map(a => {
    const x = accountLine(a);
    return el('li', {class: 'account-row'}, el('span', {class: 'bank-icon'}, icon('bank')), el('div', {class: 'grow'}, el('span', {class: 'strong'}, x.name), el('span', {class: 'small muted'}, x.kind + ' ' + x.last4)), el('span', {class: 'share'}, x.share));
  }));
}

function cancelChange(ctx, change) {
  return dialog({title: 'Cancel this change?', danger: true, submitLabel: 'Cancel change',
    body: el('div', {}, el('p', {}, (change.applies_to ? 'The change for the pay of ' + ctx.office.day(change.applies_to.pay_date) + ' will not apply.' : 'The change will not apply.') + ' The earlier setup applies again.')),
    submit: async () => { const {version} = await read('employment.get'); return write('changes.cancel', {id: change.id}, version); },
  }).then(done => { if (done) ctx.navigate('/pay/deposit', 'Change cancelled. The earlier deposit setup applies again.'); });
}

export async function depositPage(ctx) {
  const {office, flash} = ctx;
  const [settings, changes, stubs, cal] = await Promise.all([read('settings.get'), read('changes.list', {setting: 'deposit'}), read('pay_statements.list'), read('calendar.list')]);
  const last = stubs.items.length ? (await read('pay_statements.get', {id: stubs.items[stubs.items.length - 1].id})).statement : null;
  const nextPay = cal.items.find(e => e.state === 'planned'), job = office.emp.employment;
  const side = el('aside', {class: 'card pay-side'}, avatar(job, 120), el('h2', {}, job.name), el('p', {class: 'muted small center'}, 'Employee number ' + job.employee_number),
    nextPay ? el('div', {class: 'side-block'}, el('span', {class: 'small muted'}, 'Next pay date'), el('p', {class: 'strong'}, office.weekday(nextPay.pay_date)),
      el('p', {class: 'small muted'}, (nextPay.cutoff_passed ? 'Cut-off passed ' : 'Cut-off ') + office.dateTime(nextPay.cutoff_at))) : null,
    last ? el('div', {class: 'side-block'}, el('span', {class: 'small muted'}, 'Your last pay went to'), el('p', {class: 'strong'}, money(last.net_pay) + ' on ' + office.day(last.pay_date)),
      bar(last.deposits.map((d, i) => ({value: d.amount, tone: 'sp' + (i % 3), label: d.account.label || 'Check'})), 'Split of the last pay'),
      el('ul', {class: 'split-list'}, last.deposits.map((d, i) => el('li', {class: 'sp' + (i % 3)}, el('span', {}, d.account.kind === 'check' ? 'Paper check' : d.account.label + ' •••• ' + d.account.last4), el('span', {class: 'strong'}, money(d.amount))))),
      link('/pay/stubs/' + encodeURIComponent(last.id), 'Open this pay stub')) : null);
  const d = settings.settings.deposit, next = settings.next_change_applies_to;
  const sections = [];
  if (d.waiting) sections.push(el('section', {class: 'change-card card waiting', 'data-change': d.waiting.id},
    el('div', {class: 'row-between'}, el('h2', {class: 'card-title'}, icon('clock'), 'Waiting change'), badge('Waiting', 'waiting')),
    d.waiting.applies_to ? el('p', {}, 'Saved ' + office.dateTime(d.waiting.made_at) + '. It applies from the pay of ', el('strong', {}, office.weekday(d.waiting.applies_to.pay_date)), '.')
      : el('p', {}, 'Saved ' + office.dateTime(d.waiting.made_at) + '. No pay run is planned yet, so it waits for the next one.'),
    accountRows(d.waiting.value.accounts),
    el('p', {class: 'small muted'}, d.waiting.applies_to ? 'You can cancel it until the cut-off: ' + office.dateTime(d.waiting.applies_to.cutoff_at) + '.' : 'You can cancel it until the cut-off of the pay run it will apply to.'),
    can('changes.cancel') ? el('div', {class: 'form-actions'}, el('button', {type: 'button', class: 'button danger', onclick: () => cancelChange(ctx, d.waiting)}, 'Cancel change')) : null));
  if (d.locked) sections.push(el('section', {class: 'change-card card locked', 'data-change': d.locked.id},
    el('div', {class: 'row-between'}, el('h2', {class: 'card-title'}, icon('lock'), 'Locked change'), badge('Locked', 'locked')),
    el('p', {}, 'It applies to the pay of ', el('strong', {}, office.weekday(d.locked.applies_to.pay_date)), '. The cut-off passed on ' + office.dateTime(d.locked.applies_to.cutoff_at) + ', so it can no longer be cancelled.'),
    accountRows(d.locked.value.accounts)));
  const history = [...changes.items].reverse();
  return {title: 'Direct deposit', settings, node: el('section', {class: 'page'}, payTabs('deposit'),
    el('div', {class: 'page-head'}, el('h1', {}, 'Direct deposit'), can('deposit.update') ? link('/pay/deposit/edit', el('span', {class: 'button primary'}, icon('edit'), 'Change deposit setup')) : null),
    flash ? notice('success', flash) : null,
    el('div', {class: 'pay-layout'}, side, el('div', {class: 'pay-main'},
    el('section', {class: 'in-use card'}, el('div', {class: 'row-between'}, el('h2', {class: 'card-title'}, icon('bank'), 'Accounts in use'), badge('In use', 'done')),
      el('p', {class: 'muted'}, 'The last pay run paid into these accounts.'), accountRows(d.in_use.accounts)),
    ...sections,
    next ? notice('info', 'A change saved now applies from the pay of ' + office.weekday(next.pay_date) + '. Its cut-off is ' + office.dateTime(next.cutoff_at) + '.') : notice('info', 'No pay run is planned, so a new change has no pay date yet.'),
    el('section', {class: 'card list-card'}, el('div', {class: 'list-head'}, el('h2', {}, 'Change history'), el('span', {class: 'muted'}, plural(history.length, 'change'))),
      history.length ? el('table', {class: 'table'}, el('thead', {}, el('tr', {}, ['Saved', 'New setup', 'For the pay of', 'Status'].map(h => el('th', {}, h)))),
        el('tbody', {}, history.map(c => el('tr', {'data-change': c.id}, el('td', {}, office.dateTime(c.made_at)),
          el('td', {}, c.value.accounts.map(a => { const x = accountLine(a); return el('span', {class: 'block'}, x.name + ' ' + x.last4 + ': ' + x.share); })),
          el('td', {}, c.applies_to ? office.day(c.applies_to.pay_date) : c.state === 'cancelled' ? 'None: cancelled before its pay run' : 'No pay run planned'), el('td', {}, badge(...(CHANGE_STATES[c.state] || [c.state, 'muted'])), c.cancelled_at ? el('span', {class: 'small muted block'}, office.dateTime(c.cancelled_at)) : null)))))
        : emptyState('bank', 'No deposit change yet.'))))),
  };
}

export async function depositEditPage(ctx) {
  const page = await depositPage(ctx);
  page.title = 'Change deposit setup';
  if (!can('deposit.update')) page.node.insertBefore(notice('info', 'Saving is off in this run, so the deposit setup cannot be changed.'), page.node.children[1]);
  else page.after = () => openDepositDialog(ctx, page.settings);
  return page;
}

function openDepositDialog(ctx, settings) {
  const {office} = ctx;
  const version = office.emp.version, d = settings.settings.deposit, next = settings.next_change_applies_to;
  const start = (d.waiting || d.locked || {value: d.in_use}).value.accounts;
  const list = el('div', {class: 'account-edit-list'});
  const add = el('button', {type: 'button', class: 'button', onclick: () => { addRow({label: '', kind: 'checking', last4: '', amount: ''}); sync(); }}, icon('plus'), 'Add account');
  function sync() {
    const rows = [...list.children];
    rows.forEach((row, i) => {
      row.querySelector('h3').textContent = 'Account ' + (i + 1);
      row.querySelector('[data-remove]').disabled = rows.length === 1;
      const share = row.querySelector('select[name=share]').value, value = row.querySelector('[name=value]');
      value.disabled = share === 'remainder';
      value.closest('.field').hidden = share === 'remainder';
      row.querySelector('[data-unit]').textContent = share === 'percent' ? 'percent of net pay' : 'each pay';
    });
    add.disabled = rows.length >= 3;
    recheck();
  }
  function addRow(a) {
    const n = list.children.length + 1 + '-' + Math.random().toString(36).slice(2, 7);
    const share = a.remainder ? 'remainder' : a.percent != null ? 'percent' : 'amount';
    const row = el('fieldset', {class: 'account-edit'},
      el('div', {class: 'row-between'}, el('h3', {}, 'Account'), el('button', {type: 'button', class: 'button small danger-ghost', 'data-remove': '', onclick: () => { row.remove(); sync(); }}, 'Remove')),
      el('div', {class: 'account-fields'},
        el('div', {class: 'field'}, el('label', {for: 'acc-name-' + n}, 'Account name'), el('input', {id: 'acc-name-' + n, name: 'label', value: a.label, maxlength: 100, required: true})),
        el('div', {class: 'field'}, el('label', {for: 'acc-kind-' + n}, 'Account type'), el('select', {id: 'acc-kind-' + n, name: 'kind'}, el('option', {value: 'checking', selected: a.kind === 'checking'}, 'Checking'), el('option', {value: 'savings', selected: a.kind === 'savings'}, 'Savings'))),
        el('div', {class: 'field'}, el('label', {for: 'acc-last4-' + n}, 'Last 4 digits'), el('input', {id: 'acc-last4-' + n, name: 'last4', value: a.last4, inputmode: 'numeric', maxlength: 4, pattern: '\\d{4}', required: true})),
        el('div', {class: 'field'}, el('label', {for: 'acc-share-' + n}, 'How much'), el('select', {id: 'acc-share-' + n, name: 'share', onchange: sync},
          el('option', {value: 'amount', selected: share === 'amount'}, 'A fixed amount'), el('option', {value: 'percent', selected: share === 'percent'}, 'A percent'), el('option', {value: 'remainder', selected: share === 'remainder'}, 'The rest of the pay'))),
        el('div', {class: 'field'}, el('label', {for: 'acc-value-' + n}, 'Amount or percent'), el('input', {id: 'acc-value-' + n, name: 'value', type: 'number', step: 'any', value: a.amount ?? a.percent ?? ''}), el('span', {class: 'help', 'data-unit': ''}, ''))));
    list.append(row);
  }
  function check() {
    let ok = true;
    const rows = [...list.children], rest = rows.filter(row => row.querySelector('select[name=share]').value === 'remainder').length;
    const accounts = rows.map(row => {
      const input = name => row.querySelector(`[name=${name}]`), get = name => input(name).value.trim();
      const base = {label: get('label'), kind: get('kind'), last4: get('last4')}, share = get('share');
      ok = fieldError(input('label'), base.label ? null : 'Give the account a name.') && ok;
      ok = fieldError(input('last4'), /^\d{4}$/.test(base.last4) ? null : 'Type the last 4 digits of the account.') && ok;
      ok = fieldError(input('share'), rest === 1 ? null : rest === 0 ? 'One account must get the rest of the pay.' : 'Only one account can get the rest of the pay.') && ok;
      if (share === 'remainder') { fieldError(input('value'), null); return {...base, remainder: true}; }
      const limits = share === 'percent' ? {min: 0.1, max: 100, decimals: 1, name: 'A percent'} : {min: 0.01, max: 100000000, decimals: 2, name: 'An amount'};
      ok = fieldError(input('value'), numberProblem(get('value'), limits)) && ok;
      return {...base, [share]: Number(get('value'))};
    });
    return {ok, accounts};
  }
  const recheck = recheckOnInput(list, check);
  start.forEach(addRow);
  sync();
  const body = el('div', {class: 'deposit-dialog'},
    el('p', {class: 'muted'}, 'Up to three accounts. Exactly one account gets the rest of the pay. Fixed amounts are paid first, then percents.'),
    list, el('div', {class: 'form-actions left'}, add),
    next ? notice('info', 'This change applies from the pay of ' + office.weekday(next.pay_date) + '. You can cancel it until the cut-off: ' + office.dateTime(next.cutoff_at) + '.') : notice('info', 'No pay run is planned yet.'));
  return dialog({title: 'Change deposit setup', wide: true, submitLabel: 'Save deposit setup', body,
    submit: async () => {
      const {ok, accounts} = check();
      if (!ok) { list.querySelector('[aria-invalid]').focus(); throw new PayError('page_check', ''); }
      return write('deposit.update', {id: office.emp.account_id, accounts}, version);
    },
  }).then(out => {
    if (out) ctx.navigate('/pay/deposit', out.applies_to ? 'Saved. The new setup is waiting. It applies from the pay of ' + office.weekday(out.applies_to.pay_date) + '.' : 'Saved. The new setup is waiting for the next planned pay run.', true);
    else if (location.pathname === '/pay/deposit/edit') ctx.navigate('/pay/deposit', null, true);
  });
}

export async function calendarPage({office, query, navigate}) {
  const cal = await read('calendar.list');
  const years = [...new Set(cal.items.map(e => e.pay_date.slice(0, 4)))].sort();
  const thisYear = office.today.slice(0, 4);
  const year = years.includes(query.get('year')) ? query.get('year') : years.includes(thisYear) ? thisYear : years[years.length - 1];
  const rows = cal.items.filter(e => e.pay_date.startsWith(year || ''));
  const next = cal.items.find(e => e.state === 'planned');
  const status = e => e.state === 'paid' ? badge('Paid', 'done') : e.cutoff_passed ? badge('Cut-off passed', 'locked') : badge('Planned', 'waiting');
  return {title: 'Pay calendar', node: el('section', {class: 'page'}, payTabs('calendar'),
    el('div', {class: 'page-head'}, el('h1', {}, 'Pay calendar'), years.length ? yearSelect(years, year, y => navigate('/pay/calendar?year=' + y)) : null),
    next ? notice('info', 'Next pay date: ' + office.weekday(next.pay_date) + '. Changes for it must be saved before ' + office.dateTime(next.cutoff_at) + '.') : null,
    el('section', {class: 'card list-card'}, el('div', {class: 'list-head'}, el('h2', {}, plural(rows.length, 'pay date') + ' in ' + year)),
      rows.length ? el('table', {class: 'table'}, el('thead', {}, el('tr', {}, ['Pay date', 'Pay period', 'Change cut-off', 'Status', 'Pay stub'].map(h => el('th', {}, h)))),
        el('tbody', {}, rows.map(e => el('tr', {class: e === next ? 'next-row' : null}, el('td', {}, el('span', {class: 'strong'}, office.weekday(e.pay_date)),
          e.history.filter(h => h.action === 'moved').map(h => el('span', {class: 'small muted block'}, 'Moved from ' + office.day(h.from.pay_date) + (h.reason ? ': ' + h.reason : '')))),
          el('td', {}, office.range(e.period_start, e.period_end)), el('td', {}, office.dateTime(e.cutoff_at)), el('td', {}, status(e)),
          el('td', {}, e.statement_id ? link('/pay/stubs/' + encodeURIComponent(e.statement_id), 'Open') : el('span', {class: 'muted'}, 'Not yet')))))) : emptyState('calendar', 'No pay date in this year.'))),
  };
}

export async function questionsPage({office}) {
  const [list, stubs] = await Promise.all([read('inquiries.list'), read('pay_statements.list')]);
  const byId = new Map(stubs.items.map(s => [s.id, s]));
  const ids = [...new Set(list.items.filter(q => q.line_id).map(q => q.statement_id))];
  const full = new Map((await Promise.all(ids.map(id => read('pay_statements.get', {id})))).map(r => [r.statement.id, r.statement]));
  const items = [...list.items].reverse();
  return {title: 'Pay questions', node: el('section', {class: 'page'}, payTabs('questions'),
    el('div', {class: 'page-head'}, el('h1', {}, 'Pay questions')),
    el('p', {class: 'muted lead'}, 'Questions you asked payroll about a pay stub, and their answers.'),
    el('section', {class: 'card list-card'}, el('div', {class: 'list-head'}, el('h2', {}, plural(items.length, 'question'))),
      items.length ? el('ul', {class: 'question-list'}, items.map(q => {
        const s = byId.get(q.statement_id);
        return el('li', {class: 'question-wrap'}, link('/pay/stubs/' + encodeURIComponent(q.statement_id), el('span', {class: 'small'}, icon('receipt'), 'Pay stub of ' + (s ? office.day(s.pay_date) : 'an unknown date'))), questionItem(q, office, full.get(q.statement_id)));
      })) : emptyState('question', 'You have not asked payroll any question.'))),
  };
}
