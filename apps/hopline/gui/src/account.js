// Account pages: fare cards and their tasks, saved trips and places, alert subscriptions and notices.
import {read, has, now} from '/src/bridge.js';
import {h, link, icon, badge, money, clock, day, dateTime, fullDate, monthName, plural, words, sentence, parts, zoned, DAYS, daysText, ampm,
  methodName, empty, field, errorBox, showError} from '/src/ui.js';
import {loadNetwork, loadRoutes, nameOf, humanize} from '/src/transit.js';

const SIDE = [['/account', 'card', 'My cards'], ['/account/trips', 'star', 'Saved trips'], ['/account/alerts', 'bell', 'Alert subscriptions'], ['/account/notices', 'mail', 'Notices']];
function layout(ctx, content, unread = null) {
  const here = ctx.path;
  return h('div', {class: 'container page account'},
    h('aside', {class: 'account-nav'}, h('p', {class: 'account-title'}, icon('user'), 'My Hopline'),
      h('nav', {'aria-label': 'My Hopline'}, h('ul', {}, SIDE.map(([href, ic, text]) => h('li', {}, link(href, {class: 'side-link', 'aria-current': here === href || (href !== '/account' && here.startsWith(href)) || (href === '/account' && here.startsWith('/account/cards')) ? 'page' : null},
        icon(ic), text, href === '/account/notices' && unread ? h('span', {class: 'count on'}, String(unread)) : null)))))),
    h('div', {class: 'account-main'}, content));
}
const unreadCount = async () => (has('hopline.notifications.list') ? (await read('hopline.notifications.list')).notifications.filter(n => !n.acknowledged_at && n.status !== 'withdrawn').length : 0);
const TONES = ['tone-card-a', 'tone-card-b', 'tone-card-c', 'tone-card-d'];
const toneFor = (cards, c) => { const root = c.replaces ? cards.find(x => x.card_id === c.replaces) || c : c; return TONES[Math.max(0, cards.filter(x => !x.replaces).indexOf(root)) % TONES.length]; };
// The card picture: drawn per card from its holder, label and status (no two cards share one image).
function cardArt(cards, c, big = false) {
  const initials = c.holder_name.split(/\s+/).map(w => w[0]).join('');
  return h('div', {class: `card-art ${toneFor(cards, c)}${big ? ' big' : ''}${c.status === 'blocked' ? ' blocked' : ''}`, role: 'img', 'aria-label': `${c.label} fare card`},
    h('span', {class: 'card-brand'}, 'Hopline'), h('span', {class: 'card-chip'}), h('span', {class: 'card-holder'}, c.holder_name),
    h('span', {class: 'card-initials'}, initials), c.status === 'blocked' ? h('span', {class: 'card-stamp'}, 'Reported lost') : null);
}
const cardStatus = c => (c.status === 'active' ? badge('Active', 'ok') : c.status === 'blocked' ? badge('Blocked', 'danger') : badge(sentence(c.status), 'muted'));
async function loadCards() { return (await read('hopline.cards.get')).cards; }
// Payment methods are not listed by any read, so the page offers the ones the account has already paid with.
async function paymentMethods(cards) {
  const to = now(), from = new Date(Date.parse(to) - 399 * 86400e3).toISOString(), ids = new Set();
  for (const c of cards) {
    if (c.autoreload) ids.add(c.autoreload.payment_method_id);
    for (const e of (await read('hopline.cards.history', {card_id: c.card_id, from, to})).entries) if (e.payment_method_id) ids.add(e.payment_method_id);
  }
  return [...ids].sort();
}

// ---- My cards ----
export async function cards(ctx) {
  const list = await loadCards(), unread = await unreadCount();
  const live = list.filter(c => c.status !== 'blocked'), old = list.filter(c => c.status === 'blocked');
  const tileFor = c => h('li', {class: 'card-tile'}, cardArt(list, c), h('div', {class: 'card-tile-body'}, h('h3', {}, link('/account/cards/' + c.card_id, {}, c.label)),
    h('p', {class: 'muted'}, c.holder_name, ' · ', cardStatus(c)),
    c.status === 'blocked' ? h('p', {}, 'Balance moved to ', link('/account/cards/' + c.replaced_by, {}, list.find(x => x.card_id === c.replaced_by)?.label || 'the replacement card'))
      : h('p', {class: 'balance-line'}, h('span', {class: 'big-money'}, money(c.spendable_cents)), c.pending_cents ? h('small', {}, ` + ${money(c.pending_cents)} pending`) : null),
    h('p', {class: 'tile-tags'}, c.passes.filter(p => p.status === 'active').map(p => badge(`${monthName(p.month)} pass`, 'ok')), c.reduced_fare?.status === 'active' ? badge('Reduced fare', 'info') : null, c.autoreload ? badge('Autoreload on', 'info') : null),
    link('/account/cards/' + c.card_id, {class: 'btn btn-secondary'}, 'Manage card')));
  return {title: 'My cards', crumbs: [['My Hopline', '/account'], ['My cards']], main: layout(ctx, [
    h('h1', {}, 'My cards'), h('p', {class: 'lead'}, `${plural(live.length, 'card')} on this account. Add value, buy a monthly pass, turn on autoreload or report a card lost.`),
    live.length ? h('ul', {class: 'card-tiles'}, live.map(tileFor)) : empty('No cards on this account', 'Cards registered to the account appear here.'),
    old.length ? h('section', {class: 'section'}, h('h2', {}, 'Replaced cards'), h('ul', {class: 'card-tiles'}, old.map(tileFor))) : null], unread)};
}

// ---- One card ----
async function cardContext(ctx) {
  const list = await loadCards(), c = list.find(x => x.card_id === ctx.params[0]);
  if (!c) throw new Error('This card is not on the account.');
  return {list, c};
}
const cardCrumbs = (c, last) => [['My Hopline', '/account'], ['My cards', '/account'], [c.label, last ? '/account/cards/' + c.card_id : null], ...(last ? [[last]] : [])];
function cardHeader(list, c) {
  return h('div', {class: 'card-header'}, cardArt(list, c, true), h('div', {},
    h('h1', {}, c.label), h('p', {class: 'muted'}, c.holder_name, ' · ', cardStatus(c), ` · on the account since ${fullDate(c.created_at)}`),
    h('div', {class: 'balance-block'}, h('div', {}, h('small', {}, 'Balance you can spend'), h('strong', {class: 'big-money'}, money(c.spendable_cents))),
      h('div', {}, h('small', {}, 'Pending'), h('strong', {}, money(c.pending_cents))), h('div', {}, h('small', {}, 'Fares on this card'), h('strong', {}, `Subway ${money(c.fares.rail)} · Bus ${money(c.fares.bus)}`)))));
}

export async function card(ctx) {
  const {list, c} = await cardContext(ctx), unread = await unreadCount();
  const to = now(), hist = (await read('hopline.cards.history', {card_id: c.card_id, from: new Date(Date.parse(to) - 30 * 86400e3).toISOString(), to})).entries;
  const net = await loadNetwork();
  const live = c.status === 'active', base = '/account/cards/' + c.card_id;
  const actions = live ? h('nav', {class: 'card-actions', 'aria-label': 'Card actions'},
    link(base + '/add-value', {class: 'action-tile'}, icon('card'), 'Add value'), link(base + '/pass', {class: 'action-tile'}, icon('ticket'), 'Buy a monthly pass'),
    link(base + '/autoreload', {class: 'action-tile'}, icon('refresh'), 'Autoreload'), link(base + '/reduced-fare', {class: 'action-tile'}, icon('access'), 'Reduced fare'),
    link(base + '/report-lost', {class: 'action-tile danger'}, icon('alert'), 'Report lost or stolen'), link(base + '/history', {class: 'action-tile'}, icon('clock'), 'Card activity'))
    : h('nav', {class: 'card-actions', 'aria-label': 'Card actions'}, link(base + '/history', {class: 'action-tile'}, icon('clock'), 'Card activity'));
  const replaced = c.replaced_by ? list.find(x => x.card_id === c.replaced_by) : null, replaces = c.replaces ? list.find(x => x.card_id === c.replaces) : null;
  const passRows = c.passes.map(p => {
    const err = errorBox();
    const cancel = p.status === 'scheduled' && has('hopline.passes.cancel') ? h('button', {type: 'button', class: 'btn btn-small btn-secondary'}, 'Cancel pass') : null;
    cancel?.addEventListener('click', async () => {
      if (await ctx.confirm({title: `Cancel the ${monthName(p.month)} pass?`, body: `${money(p.price_cents || 0)} goes back to this card's balance.`, confirm: 'Cancel pass', danger: true}))
        await ctx.perform('hopline.passes.cancel', {pass_id: p.pass_id}, {error: err, control: cancel, done: `The ${monthName(p.month)} pass was cancelled and refunded.`});
    });
    return h('tr', {}, h('td', {}, monthName(p.month)), h('td', {}, sentence(p.product) + ' pass'), h('td', {}, sentence(p.status)), h('td', {}, cancel, err));
  });
  const cap = c.weekly_cap, pct = Math.min(100, Math.round(100 * cap.paid_cents / Math.max(1, cap.cap_cents)));
  const bar = h('span', {class: 'bar-fill'}); bar.style.setProperty('width', pct + '%');
  return {title: c.label, crumbs: cardCrumbs(c), main: layout(ctx, [cardHeader(list, c),
    replaced ? h('div', {class: 'notice warn'}, icon('alert'), h('p', {}, `Reported lost ${c.blocked_at ? 'on ' + dateTime(c.blocked_at) : ''}. Its balance and pending loads moved to `, link('/account/cards/' + replaced.card_id, {}, replaced.label), '.')) : null,
    replaces ? h('div', {class: 'notice'}, icon('info'), h('p', {}, 'Replacement for ', link('/account/cards/' + replaces.card_id, {}, replaces.label), `, which was reported lost.${c.fee_owed_cents ? ' A replacement fee of ' + money(c.fee_owed_cents) + ' is owed.' : ''}`)) : null,
    actions,
    h('div', {class: 'card-grid'},
      h('section', {class: 'panel'}, h('h2', {}, 'Pending loads'), c.pending_loads.length ? h('ul', {class: 'plain'}, c.pending_loads.map(l => h('li', {}, h('strong', {}, money(l.amount_cents)),
        ` added ${dateTime(l.at)}${l.source === 'autoreload' ? ' by autoreload' : ''}; spendable once the payment settles.`))) : h('p', {class: 'muted'}, 'No pending loads.')),
      h('section', {class: 'panel'}, h('h2', {}, 'This week'), h('p', {}, `${money(cap.paid_cents)} of the ${money(cap.cap_cents)} weekly cap paid since ${day(cap.week_start)}.`), h('div', {class: 'bar', role: 'img', 'aria-label': `${pct}% of the weekly cap`}, bar),
        h('p', {class: 'muted'}, `${money(cap.remaining_cents)} more and the rest of the week is free.`)),
      h('section', {class: 'panel'}, h('h2', {}, 'Reduced fare'), c.reduced_fare ? h('p', {}, `${sentence(c.reduced_fare.program)} program, ${c.reduced_fare.status}, until ${fullDate(c.reduced_fare.expires_at)}.`) : h('p', {class: 'muted'}, 'Full fares.'),
        c.application && c.application.status === 'submitted' ? h('p', {}, `Application for the ${words(c.application.program)} program submitted ${dateTime(c.application.submitted_at)}; awaiting a decision.`) : null),
      h('section', {class: 'panel'}, h('h2', {}, 'Autoreload'), c.autoreload ? h('p', {}, `When the balance falls below ${money(c.autoreload.threshold_cents)}, add ${money(c.autoreload.amount_cents)} with ${methodName(c.autoreload.payment_method_id)}.`) : h('p', {class: 'muted'}, 'Off.'),
        live ? link(base + '/autoreload', {}, c.autoreload ? 'Change autoreload' : 'Turn on autoreload') : null)),
    h('section', {class: 'section'}, h('h2', {}, 'Passes'), c.passes.length ? h('table', {class: 'table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Month'), h('th', {}, 'Product'), h('th', {}, 'Status'), h('th', {}, ''))), h('tbody', {}, passRows))
      : h('p', {class: 'muted'}, 'No passes on this card.')),
    h('section', {class: 'section'}, h('h2', {}, 'Recent activity'), activityTable(net, hist.slice(-8).reverse()), link(base + '/history', {}, 'All card activity'))], unread)};
}
const KIND = {fare: 'Ride', load_settled: 'Value added', load_pending: 'Value added (pending)', load_failed: 'Payment failed', pass_purchase: 'Monthly pass', pass_refund: 'Pass refund',
  transfer_out: 'Balance moved to replacement', transfer_in: 'Balance from lost card', replacement_fee: 'Replacement fee', adjustment: 'Adjustment'};
function activityTable(net, entries) {
  if (!entries.length) return h('p', {class: 'muted'}, 'No activity in this period.');
  return h('table', {class: 'table activity'}, h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Activity'), h('th', {class: 'num'}, 'Amount'))),
    h('tbody', {}, entries.map(e => h('tr', {}, h('td', {}, dateTime(e.at)),
      h('td', {}, KIND[e.kind] || sentence(e.kind), e.note ? h('small', {class: 'muted block'}, sentence(humanize(net, e.note))) : e.payment_method_id ? h('small', {class: 'muted block'}, methodName(e.payment_method_id)) : null),
      h('td', {class: 'num' + (e.amount_cents < 0 ? ' neg' : '')}, money(e.amount_cents))))));
}

export async function cardTask(ctx) {
  const [, task, extra] = ctx.params;
  const {list, c} = await cardContext(ctx), unread = await unreadCount(), base = '/account/cards/' + c.card_id;
  const page = (title, ...content) => ({title: `${title} · ${c.label}`, crumbs: cardCrumbs(c, title), main: layout(ctx, [h('div', {class: 'task-head'}, cardArt(list, c), h('div', {}, h('p', {class: 'kicker'}, c.label), h('h1', {}, title),
    h('p', {class: 'muted'}, `Balance ${money(c.spendable_cents)}${c.pending_cents ? ' · ' + money(c.pending_cents) + ' pending' : ''}`))), ...content], unread)});
  const blocked = () => h('div', {class: 'notice warn'}, icon('alert'), h('p', {}, 'This card was reported lost and can no longer be changed. ', c.replaced_by ? link('/account/cards/' + c.replaced_by, {}, 'Go to its replacement') : null));
  const back = link(base, {class: 'btn btn-secondary'}, 'Cancel');

  if (task === 'history') {
    const days = [30, 90, 365].includes(+ctx.query.get('days')) ? +ctx.query.get('days') : 30, to = now();
    const hist = await read('hopline.cards.history', {card_id: c.card_id, from: new Date(Date.parse(to) - days * 86400e3).toISOString(), to}), net = await loadNetwork();
    const rides = hist.taps.filter(t => t.result === 'accepted').length;
    return page('Card activity', h('form', {class: 'inline-form', action: base + '/history', 'data-get': 'true'},
      field('Show', h('select', {name: 'days', 'data-field': 'days'}, [[30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last 12 months']].map(([v, t]) => h('option', {value: v, selected: v === days}, t)))),
      h('button', {type: 'submit', class: 'btn btn-secondary'}, 'Show activity')),
      h('p', {class: 'muted'}, `${plural(hist.entries.length, 'entry', 'entries')} and ${plural(rides, 'ride')} in this period.`), activityTable(net, [...hist.entries].reverse()));
  }
  if (c.status !== 'active') return page(sentence(task.replace('-', ' ')), blocked());

  if (task === 'add-value') {
    if (extra) {
      const hist = await read('hopline.cards.history', {card_id: c.card_id, from: new Date(Date.parse(now()) - 30 * 86400e3).toISOString(), to: now()});
      const e = hist.entries.find(x => x.entry_id === extra);
      if (!e) return page('Add value', empty('No such payment on this card', 'It may belong to another card.'), link(base, {class: 'btn btn-primary'}, 'Back to the card'));
      const pending = c.pending_loads.some(l => l.entry_id === e.entry_id);
      return page('Value added', h('div', {class: 'receipt'}, icon('check', 'receipt-icon'), h('h2', {}, `${money(e.amount_cents)} added to ${c.label}`),
        h('dl', {class: 'facts'}, h('dt', {}, 'Paid with'), h('dd', {}, methodName(e.payment_method_id)), h('dt', {}, 'Date'), h('dd', {}, dateTime(e.at)),
          h('dt', {}, 'Status'), h('dd', {}, pending ? 'Pending: spendable once the payment settles' : e.kind === 'load_settled' ? 'Settled: ready to use' : sentence(e.kind)),
          h('dt', {}, 'Reference'), h('dd', {}, e.entry_id))), link(base, {class: 'btn btn-primary'}, 'Back to the card'));
    }
    const methods = await paymentMethods(list), err = errorBox();
    const amounts = [500, 1000, 2000, 4000, 5000];
    const other = h('input', {type: 'number', name: 'other', min: '1', max: '500', step: '0.01', placeholder: 'Other amount', 'aria-label': 'Other amount in dollars', 'data-field': 'other'});
    const form = h('form', {class: 'task-form'},
      h('fieldset', {}, h('legend', {}, 'Amount'), h('div', {class: 'amounts'}, amounts.map((a, i) => h('label', {class: 'amount'}, h('input', {type: 'radio', name: 'amount', value: a, checked: i === 2}), h('span', {}, money(a)))),
        h('label', {class: 'amount'}, h('input', {type: 'radio', name: 'amount', value: 'other'}), h('span', {}, 'Other'))), other),
      field('Pay with', h('select', {name: 'method', 'data-field': 'payment_method_id', required: true}, methods.map(m => h('option', {value: m}, methodName(m))))),
      h('p', {class: 'muted'}, 'Value you add is pending until the payment settles; then it can be spent.'), err,
      h('div', {class: 'form-actions'}, back, h('button', {type: 'submit', class: 'btn btn-primary', disabled: !methods.length}, 'Add value')));
    other.addEventListener('focus', () => { form.querySelector('input[value=other]').checked = true; });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(form), cents = f.get('amount') === 'other' ? Math.round(parseFloat(f.get('other')) * 100) : Number(f.get('amount'));
      if (!Number.isInteger(cents) || cents <= 0) { showError(err, {message: 'Enter an amount in dollars, such as 15 or 12.50.'}); return; }
      ctx.perform('hopline.cards.add_value', {card_id: c.card_id, amount_cents: cents, payment_method_id: f.get('method')},
        {error: err, control: form.querySelector('[type=submit]'), then: r => `${base}/add-value/${r.entry_id}`, done: `${money(cents)} added to ${c.label}; pending until the payment settles.`});
    });
    return page('Add value', methods.length ? null : h('div', {class: 'notice warn'}, icon('alert'), h('p', {}, 'No payment method has been used on this account yet.')), form);
  }

  if (task === 'pass') {
    const f = await read('hopline.fares.products'), product = f.products.find(p => p.product === 'monthly');
    if (extra) {
      const p = c.passes.find(x => x.pass_id === extra);
      if (!p) return page('Monthly pass', empty('No such pass on this card'), link(base, {class: 'btn btn-primary'}, 'Back to the card'));
      return page('Pass purchased', h('div', {class: 'receipt'}, icon('check', 'receipt-icon'), h('h2', {}, `${monthName(p.month)} monthly pass`),
        h('dl', {class: 'facts'}, h('dt', {}, 'Card'), h('dd', {}, c.label), h('dt', {}, 'Paid from the balance'), h('dd', {}, money(p.price_cents || product.price_cents)),
          h('dt', {}, 'Status'), h('dd', {}, p.status === 'scheduled' ? 'Starts on the first of the month; can be cancelled until then' : sentence(p.status)), h('dt', {}, 'Balance now'), h('dd', {}, money(c.spendable_cents)))),
        link(base, {class: 'btn btn-primary'}, 'Back to the card'));
    }
    const ym = parts(now()).ym, months = [0, 1, 2].map(i => { const [y, m] = ym.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + i, 15)); return d.toISOString().slice(0, 7); });
    const err = errorBox();
    const form = h('form', {class: 'task-form'},
      h('div', {class: 'product'}, h('h2', {}, 'Monthly pass'), h('p', {class: 'price'}, money(product.price_cents)), h('p', {}, product.description)),
      field('Month', h('select', {name: 'month', 'data-field': 'start_month'}, months.map(m => h('option', {value: m}, monthName(m))))),
      h('p', {class: 'muted'}, `The pass is paid from the card's settled balance (${money(c.spendable_cents)}).`), err,
      h('div', {class: 'form-actions'}, back, h('button', {type: 'submit', class: 'btn btn-primary'}, 'Buy pass')));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const m = new FormData(form).get('month');
      ctx.perform('hopline.passes.purchase', {card_id: c.card_id, product: 'monthly', start_month: m}, {error: err, control: form.querySelector('[type=submit]'),
        then: r => `${base}/pass/${r.pass_id}`, done: `${monthName(m)} pass purchased.`});
    });
    return page('Buy a monthly pass', form);
  }

  if (task === 'autoreload') {
    const methods = await paymentMethods(list), err = errorBox(), r = c.autoreload;
    const opt = (vals, cur) => vals.map(v => h('option', {value: v, selected: v === cur}, money(v)));
    const form = h('form', {class: 'task-form'},
      h('fieldset', {}, h('legend', {}, 'Autoreload'), h('div', {class: 'segmented'},
        h('label', {class: 'seg'}, h('input', {type: 'radio', name: 'on', value: 'yes', checked: !!r}), h('span', {}, 'On')),
        h('label', {class: 'seg'}, h('input', {type: 'radio', name: 'on', value: 'no', checked: !r}), h('span', {}, 'Off')))),
      h('div', {class: 'rule-fields'},
        field('When the balance falls below', h('select', {name: 'threshold', 'data-field': 'threshold_cents'}, opt([300, 500, 1000, 2000], r?.threshold_cents ?? 500))),
        field('Add', h('select', {name: 'amount', 'data-field': 'amount_cents'}, opt([1000, 2000, 4000, 5000], r?.amount_cents ?? 2000))),
        field('Pay with', h('select', {name: 'method', 'data-field': 'payment_method_id'}, methods.map(m => h('option', {value: m, selected: m === r?.payment_method_id}, methodName(m)))))),
      h('p', {class: 'muted'}, 'Autoreload adds value after a ride leaves the balance below your amount. The added value is pending until the payment settles.'), err,
      h('div', {class: 'form-actions'}, back, h('button', {type: 'submit', class: 'btn btn-primary'}, 'Save autoreload')));
    const sync = () => { const on = form.querySelector('input[name=on]:checked').value === 'yes'; for (const s of form.querySelectorAll('.rule-fields select')) s.disabled = !on; };
    form.addEventListener('change', sync); sync();
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(form), on = f.get('on') === 'yes';
      const rule = on ? {threshold_cents: Number(f.get('threshold')), amount_cents: Number(f.get('amount')), payment_method_id: f.get('method')} : null;
      ctx.perform('hopline.cards.set_autoreload', {card_id: c.card_id, rule}, {error: err, control: form.querySelector('[type=submit]'), then: base,
        done: on ? `Autoreload is on for ${c.label}.` : `Autoreload is off for ${c.label}.`});
    });
    return page('Autoreload', form);
  }

  if (task === 'report-lost') {
    const f = await read('hopline.fares.products'), err = errorBox();
    const btn = h('button', {type: 'button', class: 'btn btn-danger', 'data-action': 'report-lost'}, 'Report lost and get a replacement');
    btn.addEventListener('click', () => ctx.perform('hopline.cards.report_lost', {card_id: c.card_id}, {error: err, control: btn,
      then: r => '/account/cards/' + r.replacement_card_id, done: `${c.label} is blocked; its balance moved to a replacement card.`}));
    return page('Report lost or stolen', h('div', {class: 'panel confirm-panel'}, h('h2', {}, 'Before you continue'),
      h('ul', {class: 'bullets'}, h('li', {}, `${c.label} will be blocked right away. A tap with it will be declined.`),
        h('li', {}, `Its balance (${money(c.spendable_cents)})${c.pending_cents ? ' and pending loads (' + money(c.pending_cents) + ')' : ''}${c.passes.some(p => ['active', 'scheduled'].includes(p.status)) ? ', its passes' : ''} move to a replacement card.`),
        h('li', {}, `A replacement fee of ${money(f.replacement_fee_cents)} applies.`), h('li', {}, 'This cannot be undone.')),
      err, h('div', {class: 'form-actions'}, back, btn)));
  }

  if (task === 'reduced-fare') {
    const f = await read('hopline.fares.products'), err = errorBox();
    const pendingApp = c.application && c.application.status === 'submitted';
    const form = h('form', {class: 'task-form'},
      c.reduced_fare ? h('div', {class: 'notice'}, icon('info'), h('p', {}, `This card has the ${words(c.reduced_fare.program)} reduced fare (${c.reduced_fare.status}) until ${fullDate(c.reduced_fare.expires_at)}.`)) : null,
      pendingApp ? h('div', {class: 'notice'}, icon('clock'), h('p', {}, `An application for the ${words(c.application.program)} program is awaiting a decision.`)) : null,
      h('p', {}, f.fares.reduced),
      field('Program', h('select', {name: 'program', 'data-field': 'program'}, f.reduced_fare_programs.map(p => h('option', {value: p}, sentence(p))))), err,
      h('div', {class: 'form-actions'}, back, h('button', {type: 'submit', class: 'btn btn-primary'}, 'Apply')));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const p = new FormData(form).get('program');
      ctx.perform('hopline.reduced_fare.apply', {card_id: c.card_id, program: p}, {error: err, control: form.querySelector('[type=submit]'), then: base,
        done: `Application for the ${words(p)} program submitted.`});
    });
    return page('Reduced fare', form);
  }
  throw new Error('This page does not exist.');
}

// ---- Saved trips and places ----
export async function trips(ctx) {
  const [saved, subs, net, unread] = await Promise.all([read('hopline.saved.list').then(r => r.saved), read('hopline.subscriptions.list').then(r => r.subscriptions), loadNetwork(), unreadCount()]);
  const places = saved.filter(s => s.kind === 'place'), commutes = saved.filter(s => s.kind === 'commute');
  const remove = (s, row) => {
    const err = errorBox(), btn = h('button', {type: 'button', class: 'link-button danger'}, icon('trash'), 'Remove');
    btn.addEventListener('click', async () => {
      if (await ctx.confirm({title: `Remove "${s.label}"?`, body: s.kind === 'place' ? 'Trips that start or end here keep working until you remove them.' : 'Its alerts stop when you delete their subscription.', confirm: 'Remove', danger: true}))
        await ctx.perform('hopline.saved.remove', {saved_id: s.saved_id}, {error: err, control: btn, done: `"${s.label}" removed.`});
    });
    return [btn, err];
  };
  const nextStart = s => { // the next day in the trip's window, at its start time, from the current time
    const p = parts(now());
    for (let i = 0; i < 8; i++) { const d = new Date(Date.parse(p.date + 'T12:00:00Z') + i * 86400e3).toISOString().slice(0, 10), wd = ((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
      if (s.window.days.includes(wd) && Date.parse(zoned(d, s.window.start)) >= Date.parse(now())) return {date: d, time: s.window.start}; }
    return {date: p.date, time: s.window.start};
  };
  const commuteCard = s => {
    const sub = subs.find(x => x.target.kind === 'commute' && x.target.id === s.saved_id), n = nextStart(s);
    const q = new URLSearchParams({from: s.from_ref, to: s.to_ref, when: 'leave', date: n.date, time: n.time}); if (s.step_free) q.set('access', '1');
    const err = errorBox(), alertBtn = sub ? link('/account/alerts#' + sub.subscription_id, {class: 'link-button'}, icon('bell'), sub.status === 'paused' ? 'Alerts paused' : 'Alerts on')
      : h('button', {type: 'button', class: 'link-button'}, icon('bell'), 'Get alerts');
    if (!sub) alertBtn.addEventListener('click', () => ctx.perform('hopline.subscriptions.create', {target: {kind: 'commute', id: s.saved_id}, delivery: 'in_app'}, {error: err, control: alertBtn, done: `Alerts on for "${s.label}".`}));
    return h('li', {class: 'trip-card', 'data-saved': s.saved_id}, h('div', {class: 'trip-card-head'}, h('h3', {}, s.label), s.step_free ? h('span', {class: 'fact'}, icon('access', 'access-mark'), 'Step-free') : null),
      h('p', {class: 'trip-route'}, h('span', {class: 'place-letter'}, 'A'), nameOf(net, s.from_ref), icon('chevron'), h('span', {class: 'place-letter'}, 'B'), nameOf(net, s.to_ref)),
      h('p', {class: 'muted'}, `${daysText(s.window.days)}, leaving ${ampm(s.window.start)} – ${ampm(s.window.end)} · walk up to ${(s.max_walk_m / 1000).toFixed(1)} km · up to ${plural(s.max_transfers, 'transfer')}`),
      h('div', {class: 'trip-actions'}, link('/trip-planner?' + q, {class: 'btn btn-primary btn-small'}, 'Plan this trip'), alertBtn, ...remove(s)), err);
  };
  const placeRow = s => h('li', {class: 'place-row', 'data-saved': s.saved_id}, icon('star'), h('div', {}, h('strong', {}, s.label), h('small', {class: 'muted block'}, nameOf(net, s.place_ref))),
    h('div', {class: 'trip-actions'}, link('/trip-planner?from=' + encodeURIComponent(s.place_ref), {class: 'link-button'}, 'Plan from here'), link('/trip-planner?to=' + encodeURIComponent(s.place_ref), {class: 'link-button'}, 'Plan to here'), ...remove(s)));
  return {title: 'Saved trips', crumbs: [['My Hopline', '/account'], ['Saved trips']], main: layout(ctx, [
    h('div', {class: 'title-row'}, h('h1', {}, 'Saved trips'), h('div', {}, link('/account/trips/new?kind=commute', {class: 'btn btn-primary'}, 'Add a trip'), ' ', link('/account/trips/new?kind=place', {class: 'btn btn-secondary'}, 'Add a place'))),
    h('section', {class: 'section'}, h('h2', {}, 'Regular trips'), commutes.length ? h('ul', {class: 'trip-cards'}, commutes.map(commuteCard)) : empty('No saved trips', 'Save a regular trip to plan it in one click and get alerts about it.')),
    h('section', {class: 'section'}, h('h2', {}, 'Saved places'), places.length ? h('ul', {class: 'place-list'}, places.map(placeRow)) : empty('No saved places', 'Save the places you go often.'))], unread)};
}

export async function newSaved(ctx) {
  const kind = ctx.query.get('kind') === 'commute' ? 'commute' : 'place';
  const [saved, net, unread] = await Promise.all([read('hopline.saved.list').then(r => r.saved), loadNetwork(), unreadCount()]);
  const places = saved.filter(s => s.kind === 'place'), err = errorBox();
  const kinds = h('nav', {class: 'segmented links', 'aria-label': 'What to save'}, link('/account/trips/new?kind=place', {class: 'seg-link', 'aria-current': kind === 'place' ? 'page' : null}, 'A place'),
    link('/account/trips/new?kind=commute', {class: 'seg-link', 'aria-current': kind === 'commute' ? 'page' : null}, 'A regular trip'));
  const label = field('Name', h('input', {type: 'text', name: 'label', required: true, maxlength: '60', placeholder: kind === 'place' ? 'For example: Gym' : 'For example: School run', 'data-field': 'label'}));
  let fields;
  if (kind === 'place') {
    fields = [label, field('Place', h('select', {name: 'place', 'data-field': 'place_ref', required: true}, h('option', {value: ''}, 'Choose a place or stop'),
      h('optgroup', {label: 'Places'}, net.places.map(p => h('option', {value: p.place_id}, p.name))), h('optgroup', {label: 'Stations and stops'}, net.stops.map(s => h('option', {value: s.stop_id}, s.name)))))];
  } else {
    const pick = (name, text) => field(text, h('select', {name, 'data-field': name, required: true}, h('option', {value: ''}, 'Choose a saved place'), places.map(p => h('option', {value: p.saved_id}, `${p.label} (${nameOf(net, p.place_ref)})`))));
    fields = [label, pick('from', 'From'), pick('to', 'To'),
      h('fieldset', {}, h('legend', {}, 'Days'), h('div', {class: 'days'}, DAYS.map((d, i) => h('label', {class: 'day'}, h('input', {type: 'checkbox', name: 'days', value: i + 1, checked: i < 5}), h('span', {}, d))))),
      h('div', {class: 'row-fields'}, field('Leave from', h('input', {type: 'time', name: 'start', value: '08:00', 'data-field': 'start'})), field('Until', h('input', {type: 'time', name: 'end', value: '08:30', 'data-field': 'end'}))),
      h('label', {class: 'check'}, h('input', {type: 'checkbox', name: 'step_free', value: '1'}), 'Step-free routes only ', icon('access', 'access-mark')),
      h('div', {class: 'row-fields'}, field('Walk at most', h('select', {name: 'walk'}, [[400, '400 m'], [800, '800 m'], [1200, '1.2 km'], [2000, '2 km']].map(([v, t]) => h('option', {value: v, selected: v === 1200}, t)))),
        field('Transfers at most', h('select', {name: 'transfers'}, [0, 1, 2, 3].map(v => h('option', {value: v, selected: v === 2}, String(v))))))];
    if (places.length < 2) fields.unshift(h('div', {class: 'notice warn'}, icon('alert'), h('p', {}, 'A regular trip runs between two saved places. ', link('/account/trips/new?kind=place', {}, 'Save a place first'), '.')));
  }
  const form = h('form', {class: 'task-form'}, ...fields, err, h('div', {class: 'form-actions'}, link('/account/trips', {class: 'btn btn-secondary'}, 'Cancel'), h('button', {type: 'submit', class: 'btn btn-primary'}, 'Save')));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(form), labelText = String(f.get('label') || '').trim();
    if (!labelText) { showError(err, {message: 'Give it a name.'}); return; }
    const args = kind === 'place' ? {kind, label: labelText, place_ref: f.get('place')} : {kind, label: labelText, from_saved_id: f.get('from'), to_saved_id: f.get('to'),
      days: f.getAll('days').map(Number), window: {start: f.get('start'), end: f.get('end')}, step_free: !!f.get('step_free'), max_walk_m: Number(f.get('walk')), max_transfers: Number(f.get('transfers'))};
    if (kind === 'place' && !args.place_ref) { showError(err, {message: 'Choose a place or stop.'}); return; }
    ctx.perform('hopline.saved.add', args, {error: err, control: form.querySelector('[type=submit]'), then: '/account/trips', done: `"${labelText}" saved.`});
  });
  return {title: kind === 'place' ? 'Save a place' : 'Save a trip', crumbs: [['My Hopline', '/account'], ['Saved trips', '/account/trips'], [kind === 'place' ? 'Save a place' : 'Save a trip']],
    main: layout(ctx, [h('h1', {}, kind === 'place' ? 'Save a place' : 'Save a regular trip'), kinds, form], unread)};
}

// ---- Alert subscriptions ----
async function targetNames() {
  const [net, saved, cards] = await Promise.all([loadNetwork(), read('hopline.saved.list').then(r => r.saved), loadCards()]);
  const routes = await loadRoutes(net.stops);
  const facilities = (await Promise.all(net.stops.filter(s => s.kind === 'station').map(s => read('hopline.stops.get', {stop_id: s.stop_id}).then(r => r.stop)))).flatMap(s => s.facilities.map(f => ({...f, station: s.name})));
  return {net, saved, cards, routes, facilities,
    name: t => t.kind === 'route' ? routes.find(r => r.route_id === t.id)?.name : t.kind === 'stop' ? nameOf(net, t.id) : t.kind === 'commute' ? saved.find(s => s.saved_id === t.id)?.label
      : t.kind === 'card' ? cards.find(c => c.card_id === t.id)?.label : t.kind === 'facility' ? (f => f && `${f.code} at ${f.station}`)(facilities.find(f => f.facility_id === t.id)) : null};
}
const KIND_TEXT = {route: 'Line or route', stop: 'Station or stop', commute: 'Regular trip', card: 'Card balance', facility: 'Elevator or escalator'};
const deliveryText = d => (d === 'mail' ? 'By email' : 'In the app');

export async function subscriptions(ctx) {
  const [subs, T, unread] = await Promise.all([read('hopline.subscriptions.list').then(r => r.subscriptions), targetNames(), unreadCount()]);
  const cardFor = s => {
    const err = errorBox(), paused = s.status === 'paused';
    const toggle = h('button', {type: 'button', class: 'link-button'}, icon(paused ? 'play' : 'pause'), paused ? 'Resume' : 'Pause');
    toggle.addEventListener('click', () => ctx.perform('hopline.subscriptions.update', {subscription_id: s.subscription_id, status: paused ? 'active' : 'paused'},
      {error: err, control: toggle, done: paused ? 'Alerts resumed.' : 'Alerts paused. Resume them at any time.'}));
    const del = h('button', {type: 'button', class: 'link-button danger'}, icon('trash'), 'Delete');
    del.addEventListener('click', async () => {
      if (await ctx.confirm({title: 'Delete this alert?', body: `You will stop getting alerts for ${T.name(s.target) || 'this'}.`, confirm: 'Delete', danger: true}))
        await ctx.perform('hopline.subscriptions.delete', {subscription_id: s.subscription_id}, {error: err, control: del, done: 'Alert deleted.'});
    });
    return h('li', {class: 'sub-card' + (paused ? ' paused' : ''), id: s.subscription_id, 'data-subscription': s.subscription_id},
      h('div', {class: 'sub-head'}, h('p', {class: 'kicker'}, KIND_TEXT[s.target.kind] || sentence(s.target.kind)), paused ? badge('Paused', 'muted') : badge('Active', 'ok')),
      h('h3', {}, T.name(s.target) || 'Removed item'),
      h('ul', {class: 'sub-facts'},
        h('li', {}, icon(s.delivery === 'mail' ? 'mail' : 'bell'), deliveryText(s.delivery)),
        s.window ? h('li', {}, icon('clock'), `${daysText(s.window.days)}, ${ampm(s.window.start)} – ${ampm(s.window.end)}`) : h('li', {}, icon('clock'), 'Any time'),
        s.delay_threshold_min ? h('li', {}, icon('alert'), `Delays of ${s.delay_threshold_min} min or more`) : null,
        s.low_balance_cents != null ? h('li', {}, icon('card'), `Balance below ${money(s.low_balance_cents)}`) : null,
        s.quiet_hours ? h('li', {}, icon('pause'), `Quiet ${ampm(s.quiet_hours.start)} – ${ampm(s.quiet_hours.end)}${s.urgent_override ? ' (urgent alerts still come through)' : ''}`) : null),
      h('p', {class: 'muted small'}, `Created ${dateTime(s.created_at)}${s.revision > 1 ? ` · changed ${plural(s.revision - 1, 'time')}, last ${dateTime(s.history.at(-1).at)}` : ''}`),
      h('div', {class: 'sub-actions'}, link(`/account/alerts/${s.subscription_id}/edit`, {class: 'link-button'}, icon('edit'), 'Edit'), toggle, del), err);
  };
  return {title: 'Alert subscriptions', crumbs: [['My Hopline', '/account'], ['Alert subscriptions']], main: layout(ctx, [
    h('div', {class: 'title-row'}, h('h1', {}, 'My alerts'), link('/account/alerts/new', {class: 'btn btn-primary'}, 'Create a new alert')),
    h('p', {class: 'lead'}, 'Alerts about your trips, lines, stations and cards, at the times you choose.'),
    subs.length ? h('ul', {class: 'sub-cards'}, subs.map(cardFor)) : empty('No alerts yet', 'Create an alert for a regular trip, a line, a station, an elevator or a card.')], unread)};
}

export async function subscriptionForm(ctx) {
  const id = ctx.params[0] || null;
  const [subs, T, unread] = await Promise.all([read('hopline.subscriptions.list').then(r => r.subscriptions), targetNames(), unreadCount()]);
  const s = id ? subs.find(x => x.subscription_id === id) : null;
  if (id && !s) throw new Error('This alert does not exist or was deleted.');
  const kind = s ? s.target.kind : (['commute', 'route', 'stop', 'facility', 'card'].includes(ctx.query.get('kind')) ? ctx.query.get('kind') : 'commute');
  const options = {commute: T.saved.filter(x => x.kind === 'commute').map(x => [x.saved_id, x.label]), route: T.routes.map(r => [r.route_id, r.name]),
    stop: T.net.stops.map(x => [x.stop_id, x.name]), facility: T.facilities.map(f => [f.facility_id, `${f.code} · ${f.name}`]), card: T.cards.filter(c => c.status === 'active').map(c => [c.card_id, c.label])}[kind];
  const err = errorBox(), chosen = ctx.query.get('id');
  const kinds = s ? null : h('nav', {class: 'segmented links', 'aria-label': 'What to get alerts about'}, Object.entries(KIND_TEXT).map(([k, t]) =>
    link('/account/alerts/new?kind=' + k, {class: 'seg-link', 'aria-current': k === kind ? 'page' : null}, t)));
  const usesDelay = ['route', 'stop', 'commute'].includes(kind), q = s?.quiet_hours;
  const form = h('form', {class: 'task-form'},
    s ? h('p', {class: 'lead'}, `${KIND_TEXT[kind]}: `, h('strong', {}, T.name(s.target))) : field(KIND_TEXT[kind], h('select', {name: 'target', 'data-field': 'target', required: true},
      options.map(([v, t]) => h('option', {value: v, selected: v === chosen}, t)))),
    h('fieldset', {}, h('legend', {}, 'How'), h('div', {class: 'segmented'},
      h('label', {class: 'seg'}, h('input', {type: 'radio', name: 'delivery', value: 'in_app', checked: (s?.delivery || 'in_app') === 'in_app'}), h('span', {}, 'In the app')),
      h('label', {class: 'seg'}, h('input', {type: 'radio', name: 'delivery', value: 'mail', checked: s?.delivery === 'mail'}), h('span', {}, 'By email')))),
    usesDelay ? field('Tell me about delays of', h('select', {name: 'delay', 'data-field': 'delay_threshold_min'}, [5, 10, 15, 20, 30].map(v => h('option', {value: v, selected: v === (s?.delay_threshold_min ?? 10)}, `${v} min or more`)))) : null,
    kind === 'card' ? field('Tell me when the balance is below', h('select', {name: 'low', 'data-field': 'low_balance_cents'}, [300, 500, 1000, 2000].map(v => h('option', {value: v, selected: v === (s?.low_balance_cents ?? 500)}, money(v))))) : null,
    h('label', {class: 'check'}, h('input', {type: 'checkbox', name: 'quiet', value: '1', checked: !!q}), 'Quiet hours: hold alerts overnight'),
    h('div', {class: 'row-fields quiet-fields'}, field('From', h('input', {type: 'time', name: 'qstart', value: q?.start || '22:00'})), field('Until', h('input', {type: 'time', name: 'qend', value: q?.end || '06:30'}))),
    h('label', {class: 'check'}, h('input', {type: 'checkbox', name: 'urgent', value: '1', checked: s ? s.urgent_override : true}), 'Urgent alerts (a closed stop, no service) come through quiet hours'),
    err, h('div', {class: 'form-actions'}, link('/account/alerts', {class: 'btn btn-secondary'}, 'Cancel'), h('button', {type: 'submit', class: 'btn btn-primary', disabled: !s && !options.length}, s ? 'Save changes' : 'Create alert')));
  const sync = () => { const on = form.querySelector('[name=quiet]').checked; for (const i of form.querySelectorAll('.quiet-fields input')) i.disabled = !on; };
  form.addEventListener('change', sync); sync();
  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(form);
    const args = {delivery: f.get('delivery'), quiet_hours: f.get('quiet') ? {start: f.get('qstart'), end: f.get('qend')} : null, urgent_override: !!f.get('urgent')};
    if (usesDelay) args.delay_threshold_min = Number(f.get('delay'));
    if (kind === 'card') args.low_balance_cents = Number(f.get('low'));
    if (s) ctx.perform('hopline.subscriptions.update', {subscription_id: s.subscription_id, ...args}, {error: err, control: form.querySelector('[type=submit]'), then: '/account/alerts#' + s.subscription_id, done: 'Alert updated.'});
    else ctx.perform('hopline.subscriptions.create', {target: {kind, id: f.get('target')}, ...args}, {error: err, control: form.querySelector('[type=submit]'), then: r => '/account/alerts#' + r.subscription_id, done: 'Alert created.'});
  });
  const title = s ? 'Edit alert' : 'Create a new alert';
  return {title, crumbs: [['My Hopline', '/account'], ['Alert subscriptions', '/account/alerts'], [title]], main: layout(ctx, [h('h1', {}, title), kinds,
    !s && !options.length ? h('div', {class: 'notice warn'}, icon('alert'), h('p', {}, kind === 'commute' ? 'Save a regular trip first. ' : 'Nothing to choose here. ', kind === 'commute' ? link('/account/trips/new?kind=commute', {}, 'Save a trip') : null)) : null, form], unread)};
}

// ---- Notices ----
export async function notices(ctx) {
  const [list, unread] = await Promise.all([read('hopline.notifications.list').then(r => r.notifications), unreadCount()]);
  const STATUS = {in_app: 'In the app', held_quiet_hours: 'Held for quiet hours', pending_delivery: 'Email being sent', delivered: 'Emailed', delivery_failed: 'Email failed', withdrawn: 'Withdrawn'};
  const item = n => {
    const err = errorBox(), read_ = !!n.acknowledged_at;
    const btn = !read_ && has('hopline.notifications.acknowledge') ? h('button', {type: 'button', class: 'btn btn-small btn-secondary'}, icon('check'), 'Mark as read') : null;
    btn?.addEventListener('click', () => ctx.perform('hopline.notifications.acknowledge', {notification_id: n.notification_id}, {error: err, control: btn, done: 'Marked as read.'}));
    return h('li', {class: 'notice-item' + (read_ ? ' read' : ''), 'data-notification': n.notification_id},
      h('div', {class: 'notice-head'}, h('h3', {}, n.urgent ? badge('Urgent', 'danger') : null, ' ', n.title), h('span', {class: 'muted small'}, dateTime(n.time || n.created_at))),
      h('p', {}, n.body),
      h('p', {class: 'muted small'}, STATUS[n.status] || sentence(n.status), n.release_at ? ` · released ${dateTime(n.release_at)}` : '', read_ ? ` · read ${dateTime(n.acknowledged_at)}` : ''),
      h('div', {}, btn, err));
  };
  return {title: 'Notices', crumbs: [['My Hopline', '/account'], ['Notices']], main: layout(ctx, [h('h1', {}, 'Notices'),
    h('p', {class: 'lead'}, 'Messages from your alert subscriptions, newest first.'),
    list.length ? h('ul', {class: 'notice-list'}, [...list].reverse().map(item)) : empty('No notices', 'When something affects your trips, lines or cards, the notice appears here.')], unread)};
}
