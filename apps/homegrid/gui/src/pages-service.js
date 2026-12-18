// Start, stop or move service: the service-requests page, a step-by-step request for each order type, and an
// order page with its installation window.
import {el, data, write, call, has, money, day, date, shortDay, when, today, label, cap, plural, SERVICE, SLOT, addDays, zone,
  address, street, planOf, plans, chip, arrow, button, field, input, select, img, table, draft} from './core.js';
import {params, flash, run, say, rerender, crumbs, go, explain} from './shell.js';

const wrap = (...c) => el('div', {class: 'hg-wrap hg-page'}, ...c.flat());
let confirming = null; // the one destructive action waiting for a second click

const TYPES = {
  move: {title: 'Move my services', order: 'transfer', need: ['Your new address in our service area', 'The last day at your current home', 'The first day at the new home']},
  start: {title: 'Start service', order: 'start', need: ['The service address', 'A start date for electricity or water', 'To be 18 years or older']},
  stop: {title: 'Stop service', order: 'stop', need: ['The service you want to stop', 'The last day you want service', 'A forwarding address for your final bill is the one on file']},
  hotspot: {title: 'Borrow a hotspot', order: 'temporary_internet', need: ['An address with Homegrid internet', 'The first and last day you need it', 'To return it within 7 days of the last day']}
};
const STEPS = [['need', 'What you’ll need'], ['details', 'Your request'], ['review', 'Review'], ['done', 'Confirmation']];

// ---- Start, stop or move: the service-requests page ----
function serviceRow(s) {
  const plan = planOf(s), internet = s.service_type === 'internet', t = s.last_test, key = 'plans-' + s.service_id;
  const others = plans[s.premise_id + '|' + s.service_type] || [];
  return el('article', {class: 'hg-svcrow', 'data-service': s.service_id},
    img(`/img/${s.service_type}.svg`, '', {class: 'hg-svcicon'}),
    el('div', {class: 'hg-svcbody'},
      el('div', {class: 'hg-row between'}, el('h4', {}, SERVICE[s.service_type]), chip(cap(s.status), s.status === 'active' ? 'ok' : s.status === 'install_failed' ? 'bad' : 'info')),
      el('p', {}, plan ? plan.name + (plan.speed_mbps ? ` · ${plan.speed_mbps} Mbps` : '') + (plan.monthly_cents ? ` · ${money(plan.monthly_cents)}/mo` : '') : label(s.plan_id)),
      el('p', {class: 'hg-sub'}, [s.start_date && `${s.status === 'pending_start' ? 'Starts' : 'Since'} ${day(s.start_date)}`, s.stop_date && `stops ${day(s.stop_date)}`].filter(Boolean).join(' · ')),
      internet && t ? el('p', {class: 'hg-sub', 'data-last-test': t.result}, `Last connection test ${when(t.at)}: ${t.result === 'pass' ? `passed at ${t.speed_mbps} Mbps` : `failed (${label(t.reason)}${t.outage_id ? ', known outage' : ''})`}`) : null,
      el('div', {class: 'hg-row'},
        internet && s.status !== 'stopped' ? button('Test connection', () => run(() => write('homegrid.connection.run_test', {service_id: s.service_id}),
          r => r.test.result === 'pass' ? `Connection test passed at ${r.test.speed_mbps} Mbps.` : `Connection test failed: ${label(r.test.reason)}${r.test.outage_id ? ' (a known outage)' : ''}.`), 'secondary', {'data-action': 'test'}) : null,
        ['active', 'pending_stop'].includes(s.status) ? el('a', {href: `/outages/report?premise=${s.premise_id}&service=${s.service_type}`, class: 'hg-btn secondary'}, 'Report a problem') : null,
        s.status === 'active' ? el('a', {href: '/services/stop?service=' + s.service_id, class: 'hg-btn secondary'}, 'Stop service') : null,
        others.length ? el('details', {class: 'hg-inline'}, el('summary', {}, 'Plans at this address'), el('ul', {class: 'hg-plain', id: key}, ...others.map(p => el('li', {},
          el('strong', {}, p.name), p.plan_id === s.plan_id ? ' (your plan)' : '', ` · ${p.monthly_cents ? money(p.monthly_cents) + '/mo' : ''}${p.tariff ? rateText(p.tariff) : ''}${p.speed_mbps ? ` · ${p.speed_mbps} Mbps` : ''}`)))) : null)));
}
const orderTitle = o => (o.type === 'temporary_internet' ? `Hotspot loan at ${street(o.premise_id)}` : `${cap(o.type)} ${label(o.service_type)} at ${street(o.premise_id)}`);
const orderWhen = o => { const appt = o.appointments.find(x => x.status === 'booked'); return o.temp ? `${date(o.temp.from)} – ${date(o.temp.to)}` : o.date ? day(o.date) : appt ? `${day(appt.date)}, ${SLOT[appt.slot]}` : o.needs === 'technician' ? 'Installation window not booked' : '—'; };
// Today's rates as a utility's rate page states them.
const c3 = d => `${(d * 100).toFixed(3)}¢`;
function rateText(t) {
  if (t.unit === 'kwh') return `${c3(t.tier1)} per kWh up to your baseline (${t.baseline_kwh_per_day.summer} kWh a day in summer, ${t.baseline_kwh_per_day.winter} in winter), ${c3(t.tier2)} above it` +
    (t.base_services_daily ? `, plus a base services charge of ${c3(t.base_services_daily)} a day` : t.minimum_daily ? `, minimum ${c3(t.minimum_daily)} a day` : '');
  const [a, b, c] = t.tiers, u = t.tier_unit === 'gpd' ? ' gallons a day' : ' units';
  return `${money(Math.round(t.service_monthly * 100))} a month, then per unit of 748 gallons: ${money(Math.round(a[1] * 100))} up to ${a[0]}${u}, ${money(Math.round(b[1] * 100))} up to ${b[0]}${u}, ${money(Math.round(c[1] * 100))} above`;
}
// A "Show all | Hide all" pair over an accordion group, as a utility's help pages carry over each group.
function accToggles(groupId) {
  const all = open => () => document.querySelectorAll(`#${groupId} > details`).forEach(d => { d.open = open; });
  return el('div', {class: 'hg-acctoggle'}, el('button', {type: 'button', class: 'hg-linkbtn', 'data-action': 'show-all', onclick: all(true)}, 'Show all'),
    el('span', {'aria-hidden': 'true'}, '|'), el('button', {type: 'button', class: 'hg-linkbtn', 'data-action': 'hide-all', onclick: all(false)}, 'Hide all'));
}
export function services() {
  const a = data, byPlace = {};
  for (const s of a.services) (byPlace[s.premise_id] = byPlace[s.premise_id] || []).push(s);
  const current = Object.entries(byPlace).filter(([, ss]) => ss.some(s => s.status !== 'stopped')), past = Object.entries(byPlace).filter(([, ss]) => ss.every(s => s.status === 'stopped'));
  const open = a.orders.filter(o => o.status === 'scheduled'), done = a.orders.filter(o => o.status !== 'scheduled').reverse();
  const gear = a.equipment.filter(e => e.status !== 'returned'), returned = a.equipment.filter(e => e.status === 'returned');
  const option = (title, text, href, cta, extra) => el('article', {class: 'hg-optcard'}, el('h2', {}, title), el('span', {class: 'hg-rule', 'aria-hidden': 'true'}), el('p', {}, text), arrow(href, cta, {'data-start': href.split('/').pop()}), extra);
  const ret = params().get('return');
  return [crumbs(['/', 'Account'], ['/services', 'Start/Stop/Move']),
    el('div', {class: 'hg-band'}, el('div', {class: 'hg-wrap'}, el('h1', {class: 'hg-display'}, 'Start, stop or move service'), el('p', {class: 'hg-lead'}, 'Manage electricity, water and internet at your addresses'))),
    wrap(flash(),
      el('div', {class: 'hg-options'},
        option('Moving?', el('span', {}, 'I’m moving. ', el('strong', {}, 'To stop service here and start it at my new home in one request:')), '/services/move', 'Move my services',
          el('p', {class: 'hg-sub'}, el('a', {href: '/services/hotspot'}, 'Borrow a hotspot'), ' to stay online between addresses.')),
        option('Start service', el('span', {}, 'I need a new service. ', el('strong', {}, 'To add electricity, water or internet at an address:')), '/services/start', 'Start service'),
        option('Stop service', el('span', {}, 'I no longer need a service. ', el('strong', {}, 'To stop a service on a date I choose:')), '/services/stop', 'Stop service')),
      el('div', {class: 'hg-jumpgrid'},
        el('div', {class: 'hg-jumpcol'}, el('nav', {class: 'hg-jump', 'aria-label': 'Jump to'}, el('p', {}, 'Jump to:'), el('a', {href: '#your-services'}, 'Your services'), el('a', {href: '#orders'}, 'Open orders'), el('a', {href: '#equipment'}, 'Equipment'), el('a', {href: '#history'}, 'History'))),
        el('div', {class: 'hg-jumpmain'},
          el('h2', {id: 'your-services', class: 'hg-h2'}, 'Your services'), el('p', {class: 'hg-sub'}, `As of ${when(a.as_of)}. Starting or stopping electricity and water takes 2 business days; internet needs an installation or a self-install kit.`),
          ...current.map(([id, ss]) => el('section', {class: 'hg-place', 'aria-label': address(id)}, el('h3', {}, address(id)), ...ss.map(serviceRow))),
          el('h2', {id: 'orders', class: 'hg-h2'}, 'Open orders'),
          open.length ? el('ul', {class: 'hg-orderlist'}, ...open.map(o => el('li', {'data-order': o.order_id}, el('a', {href: '/services/orders/' + o.order_id}, orderTitle(o)), el('span', {class: 'hg-sub'}, orderWhen(o)), chip(cap(o.status), 'info'))))
            : el('p', {class: 'hg-sub'}, 'No open orders.'),
          el('h2', {id: 'equipment', class: 'hg-h2'}, 'Equipment'),
          gear.length ? table(['Equipment', 'Address', 'Status', 'Return by', ''], gear.map(e => [cap(e.kind), street(e.premise_id), cap(e.status) + (e.return_method ? ` (${label(e.return_method)})` : ''),
            e.return_due ? day(e.return_due) : '—', ['return_due', 'delivered', 'in_use'].includes(e.status) && e.return_due && !e.return_method ? (ret === e.equipment_id ? returnForm(e) : el('a', {href: `/services?return=${e.equipment_id}#equipment`}, 'Arrange return')) : ''])) : el('p', {class: 'hg-sub'}, 'No equipment on loan.'),
          el('h2', {id: 'history', class: 'hg-h2'}, 'History'),
          accToggles('history-accs'),
          el('div', {id: 'history-accs'}, el('details', {class: 'hg-acc'}, el('summary', {}, `Earlier addresses (${past.length})`), past.length ? el('ul', {class: 'hg-plain'}, ...past.map(([id, ss]) => el('li', {}, `${address(id)}: ${ss.map(s => `${SERVICE[s.service_type]} ${shortDay(s.start_date)} – ${date(s.stop_date)}`).join(', ')}`))) : el('p', {class: 'hg-sub'}, 'None.')),
          el('details', {class: 'hg-acc'}, el('summary', {}, `Completed and cancelled orders (${done.length})`), done.length ? table(['Order', 'Date', 'Status'], done.map(o => [el('a', {href: '/services/orders/' + o.order_id}, orderTitle(o)), o.date ? day(o.date) : o.temp ? day(o.temp.from) : '—', cap(o.status)])) : el('p', {class: 'hg-sub'}, 'None.')),
          el('details', {class: 'hg-acc'}, el('summary', {}, `Returned equipment (${returned.length})`), returned.length ? el('ul', {class: 'hg-plain'}, ...returned.map(e => el('li', {}, `${cap(e.kind)} from ${street(e.premise_id)} returned ${when(e.returned_at)}`))) : el('p', {class: 'hg-sub'}, 'None.')),
          el('details', {class: 'hg-acc'}, el('summary', {}, 'Lead times and fees'), el('ul', {class: 'hg-plain'},
            el('li', {}, 'Electricity and water start or stop on a business day at least 2 business days ahead.'),
            el('li', {}, 'Internet starts with a technician visit in a 4-hour window, or with a self-install kit where the address allows it.'),
            el('li', {}, 'Changing an installation window within 24 hours of its start costs $25.00.'),
            el('li', {}, 'A move schedules the stop and the start together, and the review shows any days without service or billed twice.')))))))];
}
function returnForm(e) {
  const m = select([['dropoff', 'Drop off at a store'], ['prepaid_label', 'Ship it with a prepaid label']], 'dropoff', {'data-return': 'method', 'aria-label': 'Return method'});
  return el('span', {class: 'hg-row'}, m, button('Confirm return', () => run(() => write('homegrid.equipment.schedule_return', {equipment_id: e.equipment_id, method: m.value}), 'Return arranged.', {to: '/services#equipment'}), 'primary small', {'data-return': 'confirm'}),
    el('a', {href: '/services#equipment'}, 'Cancel'));
}

// ---- A request, step by step ----
function stepper(type, at) {
  const i = STEPS.findIndex(s => s[0] === at);
  return el('ol', {class: 'hg-steps', 'aria-label': 'Steps'}, ...STEPS.map(([k, t], n) => el('li', {class: n < i ? 'done' : n === i ? 'current' : '', 'aria-current': n === i ? 'step' : false}, `${n + 1}. ${t}`)));
}
export async function request(m) {
  const type = m[1], spec = TYPES[type], q = params();
  let step = STEPS.some(s => s[0] === q.get('step')) ? q.get('step') : 'need';
  const w = draft.get('req-' + type) || {};
  if (q.get('service') && !w.service_id) { w.service_id = q.get('service'); draft.set('req-' + type, w); }
  const preview = draft.get('preview-' + type);
  if (step === 'review' && !preview) step = 'details';
  let body;
  if (step === 'need') body = needStep(type, spec);
  else if (step === 'details') body = detailsStep(type, spec, w);
  else if (step === 'review') body = reviewStep(type, preview);
  else body = doneStep(type, (q.get('orders') || '').split(',').filter(Boolean), q.get('move'));
  // A guided request has no breadcrumb: the steps on the left say where you are, and Back and Cancel leave it.
  return [el('div', {class: 'hg-wizard-wrap'}, el('div', {class: 'hg-wizard', 'data-request': type, 'data-step': step}, el('aside', {}, stepper(type, step)), el('div', {class: 'hg-wizard-main'}, flash(), body)))];
}
function needStep(type, spec) {
  return [el('h1', {}, `To ${spec.title.toLowerCase().replace('my ', 'your ')}, you need:`), el('p', {class: 'hg-sub'}, 'Estimated time: 2–4 min'),
    el('div', {class: 'hg-needcard'}, el('h2', {}, 'You’ll need:'), el('ul', {}, ...spec.need.map(t => el('li', {}, t))),
      el('details', {}, el('summary', {}, 'How are dates and fees worked out?'), el('p', {}, 'Dates must respect each service’s lead time. The review shows the earliest dates, any installation window, a deposit and the price before anything is ordered.'))),
    el('div', {class: 'hg-stack'}, el('a', {href: `/services/${type}?step=details`, class: 'hg-btn primary wide', 'data-wizard': 'ready'}, 'Ok, I’m ready'), el('a', {href: '/services'}, 'Back'), el('a', {href: '/services', 'data-wizard': 'cancel', onclick: () => { draft.clear('req-' + type); draft.clear('preview-' + type); }}, 'Cancel'))];
}
function detailsStep(type, spec, w) {
  const save = () => draft.set('req-' + type, w), at = today(), active = data.services.filter(s => s.status === 'active');
  const found = w.found || [];
  const own = data.places.filter(p => data.account.premises.some(x => x.premise_id === p.premise_id));
  const dateInput = (name) => { const n = input({type: 'date', min: at, 'data-wizard': name}, w[name] || ''); for (const ev of ['input', 'change']) n.addEventListener(ev, () => { w[name] = n.value; save(); }); return n; };
  const choose = (name, options, attrs = {}) => { const n = select(options, w[name], {'data-wizard': name, ...attrs}); if (!w[name] && options.length) w[name] = n.value; n.addEventListener('change', () => { w[name] = n.value; save(); }); return n; };
  const finder = () => {
    const q = input({type: 'search', placeholder: 'Street and number, e.g. 14 Linden', 'data-wizard': 'address-query'}, w.query || '');
    q.addEventListener('input', () => { w.query = q.value; save(); });
    const search = () => run(async () => { w.found = (await call('homegrid.premises.search', {query: q.value})).premises || []; w.to = w.found[0]?.premise_id || ''; save(); return w.found; },
      r => `${plural(r.length, 'address', 'addresses')} found.`, {reload: false});
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
    const pick = select([['', found.length ? 'Choose an address' : 'Search first'], ...found.map(p => [p.premise_id, `${p.address} (${p.internet_tech === 'none' ? 'no internet' : p.internet_tech}${p.self_install ? ', self-install' : ''})`])], w.to || '', {'data-wizard': 'to'});
    pick.addEventListener('change', () => { w.to = pick.value; save(); });
    return [field('Find the address', el('div', {class: 'hg-row nowrap'}, q, button('Search', search, 'secondary', {'data-wizard': 'search'}))), field('Address', pick)];
  };
  let fields, args;
  if (type === 'move') {
    const from = [...new Set(active.map(s => s.premise_id))];
    const boxes = Object.keys(SERVICE).map(t => { const c = input({type: 'checkbox', 'data-wizard': 'service-' + t}); c.checked = !(w.skip || []).includes(t); c.addEventListener('change', () => { w.skip = Object.keys(SERVICE).filter(x => !document.querySelector(`[data-wizard=service-${x}]`)?.checked); save(); }); return el('label', {class: 'hg-check'}, c, SERVICE[t]); });
    fields = [field('Moving from', choose('from', from.map(id => [id, address(id)]))), ...finder(), field('Last day at your current home', dateInput('stop_date')), field('First day at your new home', dateInput('start_date'), 'Leave empty to start on the same day.'),
      el('fieldset', {class: 'hg-checks'}, el('legend', {}, 'Services to move'), ...boxes)];
    args = () => ({type: 'transfer', from_premise_id: w.from, to_premise_id: w.to, stop_date: w.stop_date, start_date: w.start_date || w.stop_date, ...(w.skip && w.skip.length ? {services: Object.keys(SERVICE).filter(t => !w.skip.includes(t))} : {})});
  } else if (type === 'start') {
    fields = [field('Address on your account', choose('premise', [['', 'Another address (search below)'], ...own.map(p => [p.premise_id, p.address])])), ...finder(), field('Service', choose('service_type', Object.entries(SERVICE))), field('Start date (electricity and water)', dateInput('date'), 'Internet starts with an installation window instead.')];
    args = () => ({type: 'start', premise_id: w.premise || w.to, service_type: w.service_type, ...(w.date && w.service_type !== 'internet' ? {date: w.date} : {})});
  } else if (type === 'stop') {
    fields = [field('Service', choose('service_id', active.map(s => [s.service_id, `${SERVICE[s.service_type]} at ${address(s.premise_id)}`]))), field('Last day of service', dateInput('date'))];
    args = () => ({type: 'stop', service_id: w.service_id, date: w.date});
  } else {
    fields = [field('Deliver to', choose('premise', [['', 'Another address (search below)'], ...own.filter(p => p.internet_tech !== 'none').map(p => [p.premise_id, p.address])])), ...finder(), field('From', dateInput('from')), field('Until', dateInput('until'))];
    args = () => ({type: 'temporary_internet', premise_id: w.premise || w.to, from: w.from, to: w.until});
  }
  const review = () => run(async () => {
    const req = args();
    for (const [k, v] of Object.entries(req)) if (v === undefined || v === '') throw Object.assign(new Error('Fill in ' + label(k).replace(' id', '') + ' first.'), {code: 'incomplete'});
    const p = await call('homegrid.orders.preview', req);
    draft.set('preview-' + type, {...p, request: req, found: w.found || []});
    return p;
  }, 'Review the details, then place the order.', {to: `/services/${type}?step=review`, reload: false});
  return [el('h1', {}, spec.title), el('p', {class: 'hg-sub'}, 'Dates are in your account’s time zone. *All fields are needed unless marked.'),
    el('form', {class: 'hg-form', onsubmit: e => { e.preventDefault(); review(); }}, ...fields,
      el('div', {class: 'hg-stack'}, el('button', {type: 'submit', class: 'hg-btn primary wide', 'data-wizard': 'review'}, 'Review request'), el('a', {href: `/services/${type}`}, 'Back'), el('a', {href: '/services', onclick: () => { draft.clear('req-' + type); draft.clear('preview-' + type); }}, 'Cancel')))];
}
function reviewStep(type, p) {
  const extra = p.found || [];
  const part = x => {
    const where = address(x.premise_id, extra), what = SERVICE[x.service_type];
    if (x.type === 'stop') return `Stop ${what.toLowerCase()} at ${where} on ${day(x.date)} (earliest ${shortDay(x.earliest)}).`;
    if (x.type === 'temporary_internet') return `Hotspot at ${where}, ${day(x.from || p.request.from)} to ${day(x.to || p.request.to)}.`;
    if (x.needs === 'technician') return `Start ${what.toLowerCase()} at ${where}: a technician installs it. ` + (x.earliest_window ? `Earliest window ${day(x.earliest_window.date)}, ${SLOT[x.earliest_window.slot]} (${x.earliest_window.free} left); you choose it after placing the order.` : 'No window is free in the next 30 days.');
    if (x.needs === 'self_install') return `Start ${what.toLowerCase()} at ${where} with a self-install kit, shipped to arrive by ${day(x.date)}.`;
    return `Start ${what.toLowerCase()} at ${where} on ${day(x.date)} (earliest ${shortDay(x.earliest)}).`;
  };
  const warn = Object.entries(p.warnings || {}).map(([s, w]) => w.service_gap_days ? `${SERVICE[s] || cap(s)}: ${plural(w.service_gap_days, 'day')} without service between addresses.` :
    w.overlap_days ? `${SERVICE[s] || cap(s)}: billed at both addresses for ${plural(w.overlap_days, 'day')}.` : `${SERVICE[s] || cap(s)}: ${label(Object.keys(w)[0])}.`);
  const place = () => run(async () => write('homegrid.orders.create', {order_token: p.order_token}),
    r => `Order placed: ${plural(r.order_ids.length, 'order')}${r.transfer_id ? ' for one move' : ''}.`,
    {to: r => { draft.clear('preview-' + type); draft.clear('req-' + type); return `/services/${type}?step=done&orders=${r.order_ids.join(',')}${r.transfer_id ? '&move=' + r.transfer_id : ''}`; }});
  return [el('h1', {}, 'Review your request'), el('p', {class: 'hg-sub'}, `This quote is held until ${when(p.expires_at)}.`),
    el('div', {class: 'hg-needcard', 'data-preview': 'order'}, el('h2', {}, 'What will happen'), el('ul', {}, ...p.parts.map(x => el('li', {}, part(x)))),
      ...warn.map(t => el('div', {class: 'hg-notice-row warn', 'data-warning': ''}, t)),
      el('div', {class: 'hg-lines'}, el('div', {class: 'hg-line'}, el('span', {}, 'Deposit'), el('strong', {}, p.deposit_cents ? money(p.deposit_cents) + ' on your next bill' : 'None')),
        el('div', {class: 'hg-line'}, el('span', {}, 'Price'), el('strong', {}, p.price_cents ? money(p.price_cents) : 'No charge')))),
    el('div', {class: 'hg-stack'}, button('Place order', place, 'primary wide', {'data-wizard': 'place'}), el('a', {href: `/services/${type}?step=details`, 'data-wizard': 'edit'}, 'Change details'), el('a', {href: '/services', onclick: () => { draft.clear('preview-' + type); }}, 'Cancel'))];
}
function doneStep(type, ids, move) {
  const orders = ids.map(id => data.orders.find(o => o.order_id === id)).filter(Boolean);
  if (!orders.length) return [el('h1', {}, 'No order to show'), el('p', {}, 'Start a request first.'), el('a', {href: `/services/${type}`, class: 'hg-btn primary'}, 'Start again')];
  const needs = orders.filter(o => o.needs === 'technician' && o.status === 'scheduled' && !o.appointments.some(x => x.status === 'booked'));
  return [img('/img/check-big.svg', '', {class: 'hg-formicon'}), el('h1', {}, 'Your request is placed'), el('p', {class: 'hg-sub'}, move ? `${plural(orders.length, 'order')} for one move. We emailed you a confirmation.` : 'We emailed you a confirmation.'),
    el('ul', {class: 'hg-orderlist'}, ...orders.map(o => el('li', {'data-order': o.order_id}, el('a', {href: '/services/orders/' + o.order_id}, orderTitle(o)), el('span', {class: 'hg-sub'}, orderWhen(o)), chip(cap(o.status), o.status === 'scheduled' ? 'info' : 'ok')))),
    needs.length ? el('div', {class: 'hg-notice-row info'}, el('strong', {}, 'One more step: choose an installation window'), el('span', {}, `A technician installs internet at ${street(needs[0].premise_id)}.`)) : null,
    el('div', {class: 'hg-stack'}, needs.length ? el('a', {href: `/services/orders/${needs[0].order_id}?pick=1`, class: 'hg-btn primary wide', 'data-action': 'book'}, 'Choose an installation window') : null, el('a', {href: '/services'}, 'Back to Start/Stop/Move'))];
}

// ---- An order and its installation window ----
function windowStart(premiseId, a) { // the window's start in the account's zone
  const guess = Date.parse(`${a.date}T${a.slot.slice(0, 2)}:00:00Z`), off = Date.parse(new Date(guess).toLocaleString('en-US', {timeZone: 'UTC'})) - Date.parse(new Date(guess).toLocaleString('en-US', {timeZone: zone}));
  return guess + off;
}
export async function order(m) {
  const o = data.orders.find(x => x.order_id === m[1]);
  if (!o) return wrap(el('h1', {}, 'Order not found'), arrow('/services', 'Start/Stop/Move'));
  const q = params(), open = o.status === 'scheduled', appt = o.appointments.find(x => x.status === 'booked');
  let picker = null;
  if (open && q.get('pick') === '1' && o.needs === 'technician') {
    const from = today();
    try {
      const r = await call('homegrid.appointments.slots', {premise_id: o.premise_id, from, to: addDays(from, 14), order_id: o.order_id});
      const days = {};
      for (const s of r.slots || []) (days[s.date] = days[s.date] || []).push(s);
      const late = appt ? (windowStart(o.premise_id, appt) - Date.parse(data.as_of)) < 24 * 3600e3 : false;
      picker = el('section', {class: 'hg-card hg-picker', 'aria-label': 'Installation windows', 'data-picker': o.order_id},
        el('h2', {}, appt ? 'Choose a new installation window' : 'Choose an installation window'),
        el('p', {class: 'hg-sub'}, r.earliest ? `Earliest free window: ${day(r.earliest)}, ${SLOT[r.earliest_slot]}. A technician arrives within the window; someone 18 or older must be home.` : 'No free windows in the next two weeks.'),
        late ? el('div', {class: 'hg-notice-row warn'}, el('strong', {}, 'Your current window starts within 24 hours'), el('span', {}, 'Changing it costs $25.00 on your next bill.')) : null,
        el('div', {class: 'hg-slots'}, ...Object.entries(days).map(([d, slots]) => el('div', {class: 'hg-slotday'}, el('strong', {}, day(d)),
          ...slots.map(s => button(`${SLOT[s.slot]}${s.free ? ` · ${s.free} left` : ' · full'}`, () => run(() => (appt
            ? write('homegrid.appointments.reschedule', {appointment_id: appt.appointment_id, date: s.date, slot: s.slot})
            : write('homegrid.appointments.book', {order_id: o.order_id, date: s.date, slot: s.slot})),
          r2 => `Installation booked for ${day(s.date)}, ${SLOT[s.slot]}.${r2.fee_cents ? ' A ' + money(r2.fee_cents) + ' change fee will appear on your next bill.' : ''}`, {to: '/services/orders/' + o.order_id}),
          'slot', {disabled: !s.free, 'data-slot': s.date + ' ' + s.slot}))))),
        el('a', {href: '/services/orders/' + o.order_id}, 'Close'));
    } catch (e) { say('error', explain(e)); }
  }
  const ask = (id, text, yes, fn, ok) => (confirming === id + o.order_id
    ? el('span', {class: 'hg-confirm'}, text, button(yes, () => { confirming = null; run(fn, ok); }, 'danger small', {'data-confirm': id}), button('Keep it', () => { confirming = null; rerender(); }, 'small'))
    : null);
  const confirmButton = (id, text) => button(text, () => { confirming = id + o.order_id; rerender(); }, 'secondary', {'data-action': id});
  const dateBox = input({type: 'date', min: today(), 'data-order-date': ''}, o.date || '');
  return [crumbs(['/', 'Account'], ['/services', 'Start/Stop/Move'], ['', orderTitle(o)]), wrap(
    el('div', {class: 'hg-row between'}, el('div', {}, el('h1', {}, orderTitle(o)), el('p', {class: 'hg-sub'}, `${address(o.premise_id)}${o.transfer_id ? ' · part of a move' : ''} · placed ${when(o.created_at)}`)), chip(cap(o.status), {scheduled: 'info', effective: 'ok', cancelled: ''}[o.status])),
    flash(), picker,
    el('div', {class: 'hg-two'},
      el('section', {class: 'hg-card', 'aria-label': 'Order details'}, el('h2', {}, 'Details'),
        el('div', {class: 'hg-lines'}, el('div', {class: 'hg-line'}, el('span', {}, 'When'), el('strong', {}, orderWhen(o))),
          el('div', {class: 'hg-line'}, el('span', {}, 'Service'), el('span', {}, o.type === 'temporary_internet' ? 'Hotspot' : SERVICE[o.service_type])),
          el('div', {class: 'hg-line'}, el('span', {}, 'Installation'), el('span', {}, o.needs === 'technician' ? 'Technician visit' : o.needs === 'self_install' ? 'Self-install kit' : 'None needed')),
          el('div', {class: 'hg-line'}, el('span', {}, 'Price'), el('span', {}, o.price_cents ? money(o.price_cents) : 'No charge')),
          el('div', {class: 'hg-line'}, el('span', {}, 'Deposit'), el('span', {}, o.deposit_cents ? money(o.deposit_cents) : 'None'))),
        open ? el('div', {class: 'hg-row'},
          o.needs === 'technician' && !appt && !picker ? el('a', {href: `/services/orders/${o.order_id}?pick=1`, class: 'hg-btn primary', 'data-action': 'book'}, 'Choose a window') : null,
          appt && !picker ? el('a', {href: `/services/orders/${o.order_id}?pick=1`, class: 'hg-btn secondary', 'data-action': 'reschedule'}, 'Change window') : null,
          appt ? confirmButton('cancel-window', 'Cancel window') : null,
          confirmButton('cancel-order', 'Cancel order')) : null,
        ask('cancel-window', 'Cancel this window? The order stays open.', 'Yes, cancel window', () => write('homegrid.appointments.cancel', {appointment_id: appt.appointment_id}), 'Installation window cancelled; the order stays open.'),
        ask('cancel-order', 'Cancel this order?', 'Yes, cancel order', () => write('homegrid.orders.cancel', {order_id: o.order_id}), 'Order cancelled.'),
        open && o.needs !== 'technician' && o.type !== 'temporary_internet' ? el('form', {class: 'hg-subform', onsubmit: e => { e.preventDefault(); run(() => write('homegrid.orders.reschedule', {order_id: o.order_id, date: dateBox.value}), `Date changed to ${day(dateBox.value)}.`); }},
          field('Change the date', dateBox), el('button', {type: 'submit', class: 'hg-btn secondary', 'data-action': 'change-date'}, 'Save date')) : null),
      el('section', {class: 'hg-card', 'aria-label': 'Order history'}, el('h2', {}, 'History'),
        o.appointments.length ? el('div', {class: 'hg-lines'}, el('h3', {}, 'Installation windows'), ...o.appointments.map(x => el('div', {class: 'hg-line'}, el('span', {}, `${day(x.date)}, ${SLOT[x.slot]}`), el('span', {}, cap(x.status))))) : null,
        el('div', {class: 'hg-lines'}, ...(o.history || []).map(h => el('div', {class: 'hg-line'}, el('span', {}, when(h.at)), el('span', {}, cap(h.action))))))))];
}
export {has};
