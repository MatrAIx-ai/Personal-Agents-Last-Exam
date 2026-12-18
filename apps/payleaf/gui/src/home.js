import {read, can} from './api.js';
import {el, icon, link, avatar, badge, notice, emptyState, bar} from './ui.js';
import {FLAGS, NOTICE_KINDS, WINDOW_STATES, SET_STATES, SETTING_NAMES, money, hours, leaveIcon, changeValue, daysBetween} from './format.js';

export function noticeLink(n) {
  const id = encodeURIComponent(n.object_id);
  return {pay_statement: '/pay/stubs/' + id, pay_date: '/pay/calendar', deposit: '/pay', inquiry: '/pay/questions', leave_request: '/time-off/requests/' + id,
    leave_balance: '/time-off/history?view=balance', enrollment_window: '/benefits'}[n.object_type] || '/home';
}

const GENERIC = {lv: 'a time off request', dep: 'a deposit', inq: 'a pay question', chg: 'a pay setting change', els: 'your benefits choices',
  win: 'an enrollment window', ntf: 'a notice', le: 'a time off balance change'};
export function plainTitle(text, office, stubs, calendar) {
  const stub = id => { const s = stubs.find(x => x.id === id); return s ? 'the pay stub of ' + office.day(s.pay_date) : 'a pay stub'; };
  const entry = id => { const e = calendar.find(x => x.id === id); return e ? 'the pay date of ' + office.day(e.pay_date) : 'a pay date'; };
  return String(text).replace(/\bpay statement (ps-[\w-]*\d)\b/g, (m, id) => stub(id))
    .replace(/\b(ps|pd|lv|dep|inq|chg|els|win|ntf|le)-[\w.-]*\d\b/g, (id, kind) => kind === 'ps' ? stub(id) : kind === 'pd' ? entry(id) : GENERIC[kind]);
}

function card(title, pic, body, footer, extra = '') {
  return el('section', {class: 'card widget ' + extra}, el('h2', {class: 'card-title'}, icon(pic), title), el('div', {class: 'card-body'}, body), footer ? el('div', {class: 'card-foot'}, footer) : null);
}

export async function homePage({office, flash}) {
  const emp = office.emp, job = emp.employment;
  const [calendar, balances, windows, notes, stubs, settings] = await Promise.all([read('calendar.list'), read('leave.balances'), read('benefits.windows'),
    read('notifications.list'), read('pay_statements.list'), read('settings.get')]);
  const next = calendar.items.find(e => e.state === 'planned');
  const latest = stubs.items[stubs.items.length - 1];
  const window = windows.items[windows.items.length - 1];

  const hello = card('Welcome', 'user', el('div', {class: 'hello'}, avatar(job, 64),
    el('div', {}, el('p', {class: 'hello-name'}, 'Hi, ' + job.name.split(' ')[0]), el('p', {class: 'muted'}, job.job_title + ', ' + job.department),
      el('p', {class: 'muted small'}, 'Employee number ' + job.employee_number))),
  el('div', {class: 'manager-row'}, avatar(job.manager, 32), el('div', {}, el('span', {class: 'small muted'}, 'Your manager'), el('span', {class: 'strong'}, job.manager.name + ', ' + job.manager.job_title))));

  const payBody = next ? el('div', {class: 'next-pay'},
    el('div', {class: 'date-tile', 'aria-hidden': 'true'}, el('span', {class: 'date-tile-month'}, office.day(next.pay_date).split(' ')[0]), el('span', {class: 'date-tile-day'}, next.pay_date.slice(8).replace(/^0/, ''))),
    el('div', {}, el('p', {class: 'big'}, office.weekday(next.pay_date)),
      el('p', {class: 'muted'}, daysBetween(office.today, next.pay_date) === 0 ? 'Today' : 'In ' + daysBetween(office.today, next.pay_date) + ' days'),
      el('p', {}, 'Pay period ' + office.range(next.period_start, next.period_end)),
      el('p', {class: next.cutoff_passed ? 'cutoff passed' : 'cutoff'}, icon('clock'), (next.cutoff_passed ? 'Cut-off passed ' : 'Change cut-off ') + office.dateTime(next.cutoff_at))))
    : emptyState('calendar', 'No pay date is planned.');

  const flagBody = emp.flags.length ? el('ul', {class: 'flag-list'}, emp.flags.map(f => {
    const [text, pic, href] = FLAGS[f] || [f, 'info', '/home'];
    return el('li', {}, link(href, el('span', {class: 'flag-icon'}, icon(pic)), el('span', {}, text)));
  })) : emptyState('check', 'Nothing needs your attention.');

  const timeBody = el('ul', {class: 'balance-list'}, balances.items.map(b => el('li', {},
    el('span', {class: 'leave-icon leave-' + b.leave_type_id}, icon(leaveIcon(b.leave_type_id))),
    el('div', {class: 'grow'}, el('div', {class: 'row-between'}, el('span', {class: 'strong'}, b.name), el('span', {class: 'strong'}, hours(b.available) + ' available')),
      bar([{value: b.available, tone: 'free', label: 'Available'}, {value: b.pending_hours, tone: 'waiting', label: 'Waiting'}, {value: b.approved_hours, tone: 'used', label: 'Approved'}], b.name + ': ' + hours(b.available) + ' available'),
      b.expiring > 0 ? el('span', {class: 'small warn-text'}, hours(b.expiring) + ' expire on ' + office.day(b.next_carryover_date)) : null))),
    el('li', {class: 'balance-legend'}, el('ul', {class: 'legend'}, el('li', {class: 'lg-free'}, 'Available'), el('li', {class: 'lg-waiting'}, 'Waiting for approval'), el('li', {class: 'lg-used'}, 'Approved, not taken'))));
  const timeFoot = [can('leave.request') ? link('/time-off/request', 'Request time off') : null, link('/time-off', 'See all time off')];

  const stubBody = latest ? el('div', {class: 'stub-mini'},
    el('p', {class: 'muted'}, 'Paid ' + office.weekday(latest.pay_date)), el('p', {class: 'big'}, money(latest.net_pay), el('span', {class: 'muted small'}, ' net pay')),
    bar([{value: latest.net_pay, tone: 'net', label: 'Net pay'}, {value: latest.taxes_total, tone: 'tax', label: 'Taxes'}, {value: latest.deductions_total, tone: 'ded', label: 'Deductions'}], 'Pay breakdown'),
    el('ul', {class: 'legend'}, el('li', {class: 'lg-net'}, 'Net pay ' + money(latest.net_pay)), el('li', {class: 'lg-tax'}, 'Taxes ' + money(latest.taxes_total)), el('li', {class: 'lg-ded'}, 'Deductions ' + money(latest.deductions_total))))
    : emptyState('receipt', 'No pay stub yet.');

  const winBody = window ? el('div', {}, el('p', {class: 'big'}, 'Plan year ' + window.plan_year + ' '), badge(...WINDOW_STATES[window.state]),
    el('p', {}, office.date(window.opens_at) + ' to ' + office.date(window.closes_at)),
    el('p', {class: 'muted'}, window.set_state ? 'Your choices: ' + SET_STATES[window.set_state][0].toLowerCase() : window.state === 'closed' ? 'Default choices apply.' : 'Nothing submitted yet.'))
    : emptyState('heart', 'No enrollment window.');

  const recent = notes.items.slice(-5).reverse();
  const newsBody = recent.length ? el('ul', {class: 'news'}, recent.map(n => {
    const [kind, pic] = NOTICE_KINDS[n.kind] || ['Notice', 'bell'];
    return el('li', {}, el('span', {class: 'news-icon'}, icon(pic)), el('div', {}, link(noticeLink(n), plainTitle(n.title, office, stubs.items, calendar.items)), el('span', {class: 'small muted'}, kind + ' · ' + office.date(n.at))));
  })) : emptyState('bell', 'No news yet.');

  const changes = Object.entries(settings.settings).flatMap(([name, s]) => [s.waiting, s.locked].filter(Boolean).map(c => ({...c, name})));
  const changeBody = changes.length ? el('ul', {class: 'change-mini'}, changes.map(c => el('li', {},
    el('span', {class: 'strong'}, SETTING_NAMES[c.setting]), ' ', badge(c.state === 'waiting' ? 'Waiting' : 'Locked', c.state === 'waiting' ? 'waiting' : 'locked'),
    el('p', {class: 'small'}, changeValue(c)), el('p', {class: 'small muted'}, c.applies_to ? 'From the pay of ' + office.day(c.applies_to.pay_date) : 'No pay run is planned yet'))))
    : emptyState('check', 'No change is waiting.');

  return {title: 'Home', node: el('section', {class: 'page home'},
    el('div', {class: 'page-head'}, el('h1', {}, 'Home'), el('p', {class: 'muted'}, office.weekday(office.today))),
    flash ? notice('success', flash) : null,
    el('div', {class: 'widgets'},
      hello,
      card('Next pay date', 'calendar', payBody, link('/pay/calendar', 'Pay calendar')),
      card('Things to check', 'bell', flagBody),
      card('Time off', 'sun', timeBody, timeFoot),
      card('Latest pay stub', 'receipt', stubBody, latest ? link('/pay/stubs/' + latest.id, 'Open pay stub') : null),
      card('Benefits enrollment', 'heart', winBody, link('/benefits', 'See benefits')),
      card("What's happening", 'mail', newsBody),
      card('Pay changes', 'clock', changeBody, link('/pay/deposit', 'Direct deposit')))),
  };
}
