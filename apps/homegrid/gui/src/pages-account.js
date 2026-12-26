// Signed-in account pages: the account home, billing and payment history, a bill, paying a bill and usage.
import {el, data, write, call, money, num, day, date, shortDay, monthName, when, localDay, label, cap, plural, SERVICE, UNIT, SLOT, addMonths,
  methodName, address, street, planOf, billById, billStatus, billTone, balance, latestBill, usageSeries, meteredPremises, lineName, currentAlerts,
  chip, arrow, button, field, input, select, img, table, draft} from './core.js';
import {params, flash, run, say, rerender, crumbs, go} from './shell.js';

const wrap = (...c) => el('div', {class: 'hg-wrap hg-page'}, ...c.flat());
const card = (attrs, ...c) => el('section', {class: 'hg-card', ...attrs}, ...c.flat());

// ---- Usage chart: each month beside the same month a year earlier ----
export function usageChart({premiseId, service, months, mode, end = null, compact = false}) {
  const series = usageSeries(premiseId, service), keys = Object.keys(series).sort();
  if (!keys.length) return el('p', {class: 'hg-sub'}, 'No metered usage at this address yet.');
  const last = end || keys.at(-1), shown = Array.from({length: months}, (_, i) => addMonths(last, i - months + 1)).filter(m => m >= keys[0]);
  const value = m => (series[m] ? (mode === 'cost' ? series[m].cost : series[m].usage) : null);
  const max = Math.max(1, ...shown.flatMap(m => [value(m), value(addMonths(m, -12))]).filter(v => v != null));
  const show = v => (v == null ? 'no data' : mode === 'cost' ? money(v) : `${num(v)} ${UNIT[service]}`);
  const bar = (v, cls, title) => { const n = el('div', {class: 'hg-bar ' + cls, title, role: 'img', 'aria-label': title}); n.style.height = (v == null ? 0 : Math.max(2, 100 * v / max)) + '%'; return n; };
  const top = mode === 'cost' ? money(max) : `${num(max)} ${UNIT[service]}`;
  return el('div', {class: 'hg-chartbox' + (compact ? ' compact' : '')},
    el('div', {class: 'hg-yaxis', 'aria-hidden': 'true'}, el('span', {}, top), el('span', {}, mode === 'cost' ? money(Math.round(max / 2)) : num(Math.round(max / 2))), el('span', {}, '0')),
    el('div', {class: 'hg-plot'},
      el('div', {class: 'hg-chart', 'aria-label': `${SERVICE[service]} ${mode} by month`},
        ...shown.map(m => el('div', {class: 'hg-month', 'data-month': m}, el('div', {class: 'hg-bars'},
          bar(value(addMonths(m, -12)), 'prev', `${monthName(addMonths(m, -12), {month: 'short', year: 'numeric'})}: ${show(value(addMonths(m, -12)))}`),
          bar(value(m), m === last ? 'latest' : '', `${monthName(m, {month: 'short', year: 'numeric'})}: ${show(value(m))}`))))),
      el('div', {class: 'hg-axis', 'aria-hidden': 'true'}, ...shown.map(m => el('span', {}, monthName(m) + (m.endsWith('-01') || m === shown[0] ? " '" + m.slice(2, 4) : ''))))));
}
const legend = () => el('div', {class: 'hg-legend'}, el('span', {}, el('span', {class: 'hg-key'}), 'This year'), el('span', {}, el('span', {class: 'hg-key prev'}), 'Same month last year'));
function usageSummary(premiseId, service, end = null) {
  const series = usageSeries(premiseId, service), keys = Object.keys(series).sort(), last = end || keys.at(-1);
  if (!series[last]) return null;
  const cur = series[last], prior = series[addMonths(last, -12)], change = prior ? Math.round(100 * (cur.usage - prior.usage) / prior.usage) : null;
  return el('p', {class: 'hg-usage-summary', 'data-usage-summary': last}, el('strong', {}, `${monthName(last, {month: 'long', year: 'numeric'})}: ${num(cur.usage)} ${UNIT[service]}`),
    ` (${money(cur.cost)}), about ${num(Math.round(cur.usage / cur.days))} ${UNIT[service]} a day` +
    (prior ? `; ${Math.abs(change)}% ${change <= 0 ? 'less' : 'more'} than ${monthName(addMonths(last, -12), {month: 'long', year: 'numeric'})} (${num(prior.usage)} ${UNIT[service]}).` : '.'));
}

// ---- Account home ----
function amountDue({hero = false} = {}) {
  const b = balance(), auto = data.autopay?.payment_method_id;
  const lines = [];
  if (b.processing.length) lines.push(el('p', {class: 'hg-sub'}, `${money(b.processing.reduce((s, p) => s + p.amount_cents, 0))} in payments processing.`));
  for (const p of b.scheduled) lines.push(el('p', {class: 'hg-sub'}, `Autopay will pay ${money(p.amount_cents)} on ${day(p.scheduled_for)} from ${methodName(p.payment_method_id)}.`));
  if (b.last) lines.push(el('p', {class: 'hg-sub'}, `Last payment ${money(b.last.amount_cents)} on ${date(localDay(b.last.created_at))} · ${methodName(b.last.payment_method_id)} · ${label(b.last.status)}`));
  return card({class: 'hg-card hg-due' + (hero ? ' hero' : ''), 'aria-label': 'Amount due'},
    el('div', {class: 'hg-row between'}, el('h2', {}, 'Amount due'), b.pastDue.length ? chip('Past due', 'bad') : b.due ? chip('Due ' + shortDay(b.next.due_date), 'info') : chip('Paid up', 'ok')),
    el('div', {class: 'hg-big', 'data-amount-due': String(b.due)}, money(b.due)),
    el('p', {}, b.due ? (b.pastDue.length ? `Past due since ${day(b.pastDue[0].due_date)}.` : `Due ${day(b.next.due_date)}.`) : 'No payment is due. Thank you.'),
    lines,
    el('div', {class: 'hg-row'}, el('a', {href: '/billing/pay', class: 'hg-btn primary', 'data-action': 'pay'}, 'Pay bill'),
      auto ? chip('Autopay on · ' + methodName(auto), 'ok') : el('a', {href: '/account#autopay', class: 'hg-arrow'}, 'Set up autopay')));
}
export function home() {
  const a = data, acc = a.account, alerts = currentAlerts(), metered = meteredPremises();
  const live = a.services.filter(s => ['active', 'pending_start', 'pending_stop', 'install_failed'].includes(s.status)), byPlace = {};
  for (const s of live) (byPlace[s.premise_id] = byPlace[s.premise_id] || []).push(s);
  const open = a.orders.filter(o => o.status === 'scheduled');
  const booked = open.flatMap(o => o.appointments.filter(x => x.status === 'booked').map(x => ({...x, order: o})));
  const due = a.equipment.filter(e => e.status === 'return_due');
  const unread = [...a.notifications].filter(n => !n.acknowledged_at).sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at));
  const b = balance();
  const attention = [
    ...alerts.map(x => el('a', {href: x.kind === 'outage' ? '/outages#current' : '/outages#advisories', class: 'hg-notice-row ' + x.tone, 'data-alert': x.id}, el('strong', {}, x.title), el('span', {}, x.text))),
    ...(b.pastDue.length ? [el('a', {href: '/billing/pay', class: 'hg-notice-row bad'}, el('strong', {}, `${money(b.pastDue.reduce((s, x) => s + x.total_cents - x.pending_cents, 0))} is past due`), el('span', {}, 'Pay now or ask for a payment plan to avoid a late fee on your next bill.'))] : []),
    ...booked.map(x => el('a', {href: '/services/orders/' + x.order.order_id, class: 'hg-notice-row info', 'data-install': x.date}, el('strong', {}, `Internet installation ${day(x.date)}, ${SLOT[x.slot]}`), el('span', {}, `A technician visits ${street(x.order.premise_id)}. Changes within 24 hours of the window cost $25.00.`))),
    ...due.map(e => el('a', {href: '/services#equipment', class: 'hg-notice-row warn'}, el('strong', {}, `Return your ${e.kind} by ${day(e.return_due)}`), el('span', {}, `From ${street(e.premise_id)}. Unreturned equipment is charged on a later bill.`)))];
  const tile = (href, icon, title, text) => el('a', {href, class: 'hg-tile'}, img(icon, ''), el('strong', {}, title), el('span', {}, text));
  const elec = metered.at(-1);
  return wrap(
    el('div', {class: 'hg-hello'}, el('div', {}, el('h1', {}, `Hello, ${String(acc.name || '').split(' ')[0] || 'there'}`),
      el('p', {class: 'hg-sub'}, `${acc.name} · ${plural(acc.premises.length, 'service address', 'service addresses')} · as of ${when(a.as_of)}`)),
      el('div', {class: 'hg-hello-addr'}, img('/img/house.svg', ''), el('div', {}, el('span', {class: 'hg-sub'}, 'Service address'), el('strong', {}, acc.premises.map(p => p.address).join(' · ') || '—')))),
    flash(),
    attention.length ? el('section', {class: 'hg-attention', 'aria-label': 'Needs your attention'}, ...attention) : el('div', {class: 'hg-notice-row ok'}, el('strong', {}, 'No outages or alerts at your addresses.'), el('span', {}, 'We will let you know here and by email if anything changes.')),
    el('div', {class: 'hg-two'},
      amountDue({hero: true}),
      card({'aria-label': 'Your services'}, el('div', {class: 'hg-row between'}, el('h2', {}, 'Your services'), arrow('/services', 'Manage')),
        ...Object.entries(byPlace).map(([id, ss]) => el('div', {class: 'hg-lines'}, el('strong', {class: 'hg-addr'}, address(id)),
          ...ss.map(s => el('div', {class: 'hg-line', 'data-plan': s.service_id}, el('span', {class: 'hg-svc'}, img(`/img/${s.service_type}.svg`, ''), `${SERVICE[s.service_type]} · ${planOf(s)?.name || label(s.plan_id)}${planOf(s)?.speed_mbps ? ` (${planOf(s).speed_mbps} Mbps)` : ''}`),
            chip(cap(s.status) + (s.stop_date ? ' until ' + shortDay(s.stop_date) : s.status === 'pending_start' && s.start_date ? ' from ' + shortDay(s.start_date) : ''), s.status === 'active' ? 'ok' : 'info'))))),
        el('div', {class: 'hg-row'}, arrow('/services/move', 'Moving? Transfer your services')))),
    card({'aria-label': 'Energy use'}, el('div', {class: 'hg-row between'}, el('h2', {}, 'Your electricity use'), arrow('/usage', 'View usage details')),
      elec ? [usageSummary(elec, 'electricity'), usageChart({premiseId: elec, service: 'electricity', months: 12, mode: 'usage', compact: true}), legend()] : el('p', {class: 'hg-sub'}, 'No usage yet.')),
    el('div', {class: 'hg-tiles'},
      tile('/billing', '/img/bill.svg', 'Bills & payments', 'See every bill and payment since January 2025.'),
      tile('/usage', '/img/chart.svg', 'Usage', 'Compare each month with the same month last year.'),
      tile('/services', '/img/move.svg', 'Start, stop or move', 'Move your services or start a new one.'),
      tile('/outages/report', '/img/outage.svg', 'Report an outage', 'Tell us about a problem at your address.')),
    open.length ? card({'aria-label': 'Open orders'}, el('div', {class: 'hg-row between'}, el('h2', {}, 'Open orders'), arrow('/services#orders', 'All orders')),
      table(['Order', 'Address', 'Date', 'Status'], open.map(o => [el('a', {href: '/services/orders/' + o.order_id}, o.type === 'temporary_internet' ? 'Hotspot loan' : `${cap(o.type)} ${label(o.service_type)}`), address(o.premise_id),
        o.date ? day(o.date) : o.appointments.find(x => x.status === 'booked') ? day(o.appointments.find(x => x.status === 'booked').date) : o.temp ? day(o.temp.from) : 'Window not booked', cap(o.status)]))) : null,
    card({'aria-label': 'Latest notices'}, el('div', {class: 'hg-row between'}, el('h2', {}, unread.length ? `Notices · ${unread.length} unread` : 'Notices'), arrow('/notices', 'Open notices')),
      unread.length ? el('ul', {class: 'hg-plain'}, ...unread.slice(0, 3).map(n => el('li', {}, el('a', {href: '/notices/' + n.notification_id}, n.title), el('span', {class: 'hg-sub'}, ' · ' + when(n.created_at)))))
        : el('p', {class: 'hg-sub'}, 'You are all caught up.')));
}

// ---- Billing & payment history ----
export function billing() {
  const a = data, b = balance(), cur = latestBill(), q = params(), show = q.get('show') || 'all', all = q.get('all') === '1';
  const methods = m => methodName(m);
  const rows = [];
  for (const x of a.bills) rows.push({at: Date.parse(x.closed_at), kind: 'bill', x});
  for (const p of a.payments) rows.push({at: Date.parse(p.status === 'scheduled' ? p.scheduled_for + 'T12:00:00Z' : p.created_at), kind: 'payment', x: p});
  rows.sort((x, y) => y.at - x.at);
  const many = new Set(a.bills.map(x => x.premise_id)).size > 1;
  const matching = rows.filter(r => show === 'all' || r.kind === show.replace(/s$/, ''));
  const shown = all ? matching : matching.slice(0, 12);
  const href = (k, v) => { const u = new URLSearchParams(location.search); if (v == null) u.delete(k); else u.set(k, v); const s = u.toString(); return '/billing' + (s ? '?' + s : ''); };
  const tabs = el('div', {class: 'hg-tabs', role: 'group', 'aria-label': 'Show'}, ...[['all', 'All activity'], ['bills', 'Bills'], ['payments', 'Payments']].map(([k, t]) =>
    el('a', {href: href('show', k === 'all' ? null : k), 'aria-current': show === k ? 'true' : false, 'data-show': k}, t)));
  const line = r => r.kind === 'bill'
    ? [date(localDay(r.x.closed_at)), el('span', {}, el('strong', {}, `Bill for ${monthName(r.x.period.from.slice(0, 7), {month: 'long', year: 'numeric'})}`), el('br'), el('span', {class: 'hg-sub'}, `${shortDay(r.x.period.from)} – ${date(r.x.period.to)}${many ? ' · ' + street(r.x.premise_id) : ''} · due ${shortDay(r.x.due_date)}`)),
      money(r.x.total_cents), chip(billStatus(r.x.status), billTone(r.x.status)), el('a', {href: '/billing/bills/' + r.x.bill_id, 'data-bill': r.x.bill_id, 'aria-label': `View bill for ${monthName(r.x.period.from.slice(0, 7), {month: 'long', year: 'numeric'})}`}, 'View bill')]
    : [r.x.status === 'scheduled' ? date(r.x.scheduled_for) : date(localDay(r.x.created_at)), el('span', {}, el('strong', {}, r.x.autopay_bill_id ? 'Autopay payment' : 'Payment'), el('br'), el('span', {class: 'hg-sub'}, methods(r.x.payment_method_id))),
      '-' + money(r.x.amount_cents), chip(cap(r.x.status), {settled: 'ok', pending: 'info', scheduled: 'info', returned: 'bad'}[r.x.status] || ''), ''];
  return [crumbs(['/', 'Account'], ['/billing', 'Billing & payment history']), wrap(
    el('h1', {}, 'Billing & payment history'), el('p', {class: 'hg-sub'}, `As of ${when(a.as_of)}`), flash(),
    el('div', {class: 'hg-two'}, amountDue(),
      cur ? card({'aria-label': 'Latest bill'}, el('div', {class: 'hg-row between'}, el('h2', {}, 'Latest bill'), chip(billStatus(cur.status), billTone(cur.status))),
        el('p', {}, `${monthName(cur.period.from.slice(0, 7), {month: 'long', year: 'numeric'})} · ${shortDay(cur.period.from)} – ${date(cur.period.to)}${many ? ' · ' + street(cur.premise_id) : ''}`),
        el('div', {class: 'hg-lines'}, ...cur.lines.map(l => el('div', {class: 'hg-line'}, el('span', {}, lineName(l)), el('strong', {}, money(l.amount_cents)))),
          el('div', {class: 'hg-line total'}, el('span', {}, 'Total'), el('span', {}, money(cur.total_cents)))),
        el('div', {class: 'hg-row'}, el('a', {href: '/billing/bills/' + cur.bill_id, class: 'hg-btn'}, 'View bill'), el('span', {class: 'hg-sub'}, 'Due ' + day(cur.due_date)))) : null),
    a.arrangements.length ? card({'aria-label': 'Payment plans'}, el('h2', {}, 'Payment plans'), ...a.arrangements.map(r => el('div', {},
      el('div', {class: 'hg-row between'}, el('strong', {}, `Plan for the ${monthName(billById(r.bill_id)?.period.from.slice(0, 7) || '2026-01', {month: 'long', year: 'numeric'})} bill`), chip(cap(r.status), {active: 'info', completed: 'ok', defaulted: 'bad'}[r.status])),
      table(['Installment', 'Due', 'Amount'], r.installments.map((i, k) => [`${k + 1} of ${r.installments.length}`, day(i.due_date), money(i.amount_cents)]), [2])))) : null,
    card({'aria-label': 'History', id: 'history'}, el('div', {class: 'hg-row between'}, el('h2', {}, 'History'), tabs),
      table(['Date', 'Description', 'Amount', 'Status', ''], shown.map(line), [2], {'data-history': show}),
      el('div', {class: 'hg-row between'}, el('span', {class: 'hg-sub'}, `${shown.length} of ${matching.length}`),
        matching.length > shown.length ? el('a', {href: href('all', '1') + '#history', class: 'hg-arrow', 'data-more': 'history'}, `Show all ${matching.length}`) : all && matching.length > 12 ? el('a', {href: href('all', null) + '#history', class: 'hg-arrow'}, 'Show the latest 12') : null)))];
}

// ---- A bill ----
export async function statement(m) {
  const listed = billById(m[1]);
  if (!listed) return wrap(el('h1', {}, 'Bill not found'), el('p', {}, 'This bill is not on your account.'), arrow('/billing', 'Billing & payment history'));
  const b = (await call('homegrid.bills.get', {bill_id: listed.bill_id})).bill;
  const owed = Math.max(0, b.total_cents - (listed.pending_cents || 0)), month = b.period.from.slice(0, 7);
  const groups = [['Electricity', l => l.kind === 'electricity'], ['Water', l => l.kind === 'water'], ['Internet', l => l.kind === 'internet'], ['Fees, credits and adjustments', l => !['electricity', 'water', 'internet'].includes(l.kind)]];
  const metered = Object.keys(b.usage).map(sid => (sid.endsWith('electricity') ? 'electricity' : 'water'));
  const prev = s => usageSeries(b.premise_id, s)[addMonths(month, -12)];
  const name = monthName(month, {month: 'long', year: 'numeric'});
  return [crumbs(['/', 'Account'], ['/billing', 'Billing & payment history'], ['', `Bill for ${name}`]), wrap(
    el('div', {class: 'hg-row between'}, el('div', {}, el('h1', {}, `Your bill for ${name}`),
      el('p', {class: 'hg-sub'}, `${data.account.name} · service address ${address(b.premise_id)} · statement date ${day(localDay(b.closed_at))}`)),
      el('div', {class: 'hg-row'}, owed ? el('a', {href: '/billing/pay', class: 'hg-btn primary'}, 'Pay this bill') : null, el('a', {href: '/billing', class: 'hg-btn'}, 'Back to history'))), flash(),
    el('div', {class: 'hg-two'},
      card({'aria-label': 'Account summary'}, el('div', {class: 'hg-row between'}, el('h2', {}, 'Account summary'), chip(billStatus(listed.status), billTone(listed.status))),
        el('div', {class: 'hg-lines'}, el('div', {class: 'hg-line'}, el('span', {}, 'Earlier bills still owed at close'), el('span', {}, money(b.prior_balance_cents || 0))),
          el('div', {class: 'hg-line'}, el('span', {}, `Charges ${shortDay(b.period.from)} – ${date(b.period.to)}`), el('span', {}, money(b.total_cents))),
          el('div', {class: 'hg-line'}, el('span', {}, 'Paid or processing'), el('span', {}, money(listed.pending_cents || 0))),
          el('div', {class: 'hg-line total'}, el('span', {}, 'Still due on this bill'), el('span', {'data-statement-due': String(owed)}, money(owed)))),
        el('p', {class: 'hg-sub'}, `Due ${day(b.due_date)}. Each bill is paid on its own lines; the earlier balance is shown for information.`),
        listed.status === 'past_due' && !data.arrangements.some(r => r.bill_id === b.bill_id) ? planRequest(b) : null),
      card({class: 'hg-card hg-due-box', 'aria-label': 'Amount due'}, el('h2', {}, 'Amount due'), el('div', {class: 'hg-big'}, money(owed)), el('p', {}, owed ? `by ${day(b.due_date)}` : 'Nothing is due on this bill.'),
        el('div', {class: 'hg-lines'}, ...metered.map(s => el('div', {class: 'hg-line'}, el('span', {class: 'hg-svc'}, img(`/img/${s}.svg`, ''), `${SERVICE[s]} used`), el('strong', {}, `${num(b.usage[`sv-${b.premise_id}-${s}`][UNIT[s].toLowerCase()])} ${UNIT[s]}`)))))),
    metered.length ? card({'aria-label': 'Your monthly usage'}, el('h2', {}, 'Your monthly usage'), ...metered.map(s => el('div', {class: 'hg-billchart'},
      el('h3', {}, `${SERVICE[s]} (${UNIT[s]})`), usageSummary(b.premise_id, s, month), usageChart({premiseId: b.premise_id, service: s, months: 13, mode: 'usage', end: month, compact: true}),
      el('p', {class: 'hg-sub'}, prev(s) ? `${num(prev(s).usage)} ${UNIT[s]} in ${monthName(addMonths(month, -12), {month: 'long', year: 'numeric'})}` : 'No same month last year to compare with.'))), legend()) : null,
    card({'aria-label': 'Charges'}, el('h2', {}, 'Details of charges'), ...groups.map(([n, test]) => { const ls = b.lines.filter(test); return ls.length ? el('div', {class: 'hg-lines'}, el('h3', {}, n),
      ...ls.map(l => el('div', {class: 'hg-line'}, el('span', {}, lineName(l)), el('span', {}, money(l.amount_cents))))) : null; }),
      el('div', {class: 'hg-lines'}, el('div', {class: 'hg-line total'}, el('span', {}, 'Total charges'), el('span', {}, money(b.total_cents))))))];
}
function planRequest(b) {
  const n = select([2, 3, 4, 5, 6].map(k => [k, `${k} monthly payments`]), 3, {'data-plan-installments': ''});
  return el('div', {class: 'hg-subform'}, el('h3', {}, 'Need more time?'), field('Spread this bill over', n),
    button('Request a payment plan', () => run(() => write('homegrid.arrangements.request', {bill_id: b.bill_id, installments: Number(n.value)}), r => `Payment plan approved: ${plural(r.arrangement?.installments?.length || Number(n.value), 'payment')}. It is listed under Billing.`), 'secondary', {'data-action': 'plan'}));
}

// ---- Pay bill ----
export function pay() {
  const b = balance(), methods = data.account.payment_methods || [], paid = params().get('paid');
  const done = paid && data.payments.find(p => p.payment_id === paid);
  if (done) {
    return wrap(el('div', {class: 'hg-formcard'}, img('/img/check-big.svg', '', {class: 'hg-formicon'}), el('h1', {}, 'Payment received'), flash(),
      el('div', {class: 'hg-lines', 'data-paid': done.payment_id}, el('div', {class: 'hg-line'}, el('span', {}, 'Amount'), el('strong', {}, money(done.amount_cents))),
        el('div', {class: 'hg-line'}, el('span', {}, 'From'), el('span', {}, methodName(done.payment_method_id))),
        el('div', {class: 'hg-line'}, el('span', {}, 'Made'), el('span', {}, when(done.created_at))),
        el('div', {class: 'hg-line'}, el('span', {}, 'Status'), chip(cap(done.status), done.status === 'settled' ? 'ok' : 'info'))),
      el('p', {class: 'hg-sub'}, 'A payment is pending until your bank settles it, usually within two business days. It applies to your oldest amount due first.'),
      el('div', {class: 'hg-stack'}, el('a', {href: '/billing', class: 'hg-btn primary'}, 'View billing history'), el('a', {href: '/'}, 'Back to account'))));
  }
  const d = draft.get('pay') || {};
  const amount = input({type: 'text', inputmode: 'decimal', 'data-pay': 'amount', required: true, placeholder: '0.00', 'aria-describedby': 'pay-due'}, d.amount ?? (b.due ? (b.due / 100).toFixed(2) : ''));
  const method = select(methods.map(m => [m.payment_method_id, `${m.label} ••${m.last4}`]), d.method || methods[0]?.payment_method_id, {'data-pay': 'method'});
  const keep = () => draft.set('pay', {amount: amount.value, method: method.value});
  amount.addEventListener('input', keep); method.addEventListener('change', keep);
  const submit = () => {
    const cents = Math.round(Number(String(amount.value).replace(/[$,\s]/g, '')) * 100);
    if (!(cents > 0)) { say('error', 'Enter an amount greater than $0.00.'); rerender(); return; }
    run(() => write('homegrid.payments.make', {amount_cents: cents, payment_method_id: method.value}),
      r => `Payment of ${money(cents)} from ${methodName(method.value)} received.`, {to: r => { draft.clear('pay'); return '/billing/pay?paid=' + encodeURIComponent(r.payment_id); }});
  };
  return wrap(el('form', {class: 'hg-formcard', 'aria-label': 'Pay bill', onsubmit: e => { e.preventDefault(); submit(); }},
    el('h1', {}, 'Pay bill'), el('p', {class: 'hg-sub'}, 'Payments go to your oldest amount due first. *Required fields'), flash(),
    el('div', {class: 'hg-paysum', id: 'pay-due'}, el('span', {}, 'Amount due'), el('strong', {}, money(b.due)), el('span', {class: 'hg-sub'}, b.next ? 'Due ' + day(b.next.due_date) : 'Nothing is due')),
    field('*Payment amount (USD)', amount), field('*Pay from', method, 'Saved payment methods on your account.'),
    el('div', {class: 'hg-stack'}, el('button', {type: 'submit', class: 'hg-btn primary wide', 'data-pay': 'submit'}, 'Submit payment'), el('a', {href: '/billing', 'data-pay': 'cancel'}, 'Cancel'))));
}

// ---- Usage ----
export function usage() {
  const q = params(), metered = meteredPremises();
  const service = UNIT[q.get('service')] ? q.get('service') : 'electricity', months = q.get('months') === '24' ? 24 : 12, mode = q.get('view') === 'cost' ? 'cost' : 'usage';
  const premise = metered.includes(q.get('premise')) ? q.get('premise') : metered.at(-1) || null;
  const href = (k, v) => { const u = new URLSearchParams(location.search); u.set(k, v); return '/usage?' + u.toString(); };
  const tabs = (key, options, value) => el('div', {class: 'hg-tabs', role: 'group'}, ...options.map(([v, t]) => el('a', {href: href(key, v), 'aria-current': String(v) === String(value) ? 'true' : false, 'data-tab': key + '-' + v}, t)));
  const series = premise ? usageSeries(premise, service) : {}, keys = Object.keys(series).sort();
  const end = keys.at(-1), shown = end ? Array.from({length: months}, (_, i) => addMonths(end, i - months + 1)).filter(m => series[m]).reverse() : [];
  return [crumbs(['/', 'Account'], ['/usage', 'Usage']), wrap(
    el('h1', {}, 'Energy & water usage'), el('p', {class: 'hg-sub'}, 'Metered use from your bills, each month beside the same month a year earlier.'),
    el('div', {class: 'hg-toolbar'}, tabs('service', [['electricity', 'Electricity'], ['water', 'Water']], service), tabs('months', [[12, '12 months'], [24, '24 months']], months), tabs('view', [['usage', 'Usage'], ['cost', 'Cost']], mode),
      metered.length > 1 ? select(metered.map(id => [id, address(id)]), premise, {'aria-label': 'Address', onchange: e => go(href('premise', e.target.value))}) : null),
    premise ? card({'aria-label': 'Usage chart'}, usageSummary(premise, service), usageChart({premiseId: premise, service, months, mode}), legend()) : el('p', {}, 'No metered usage yet.'),
    shown.length ? card({'aria-label': 'Monthly detail'}, el('h2', {}, 'Monthly detail'), table(['Month', 'Usage', 'Same month last year', 'Change', 'Charge', ''], shown.map(m => {
      const p = series[addMonths(m, -12)];
      return [monthName(m, {month: 'long', year: 'numeric'}), `${num(series[m].usage)} ${UNIT[service]}`, p ? `${num(p.usage)} ${UNIT[service]}` : '—',
        p ? `${series[m].usage >= p.usage ? '+' : ''}${Math.round(100 * (series[m].usage - p.usage) / p.usage)}%` : '—', money(series[m].cost), el('a', {href: '/billing/bills/' + series[m].bill}, 'Bill')];
    }), [1, 2, 3, 4])) : null)];
}
