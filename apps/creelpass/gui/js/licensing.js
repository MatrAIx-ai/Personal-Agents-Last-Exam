// Licensing pages: sign-in landing, account home, catalog, cart and checkout,
// receipts, licenses, catch record cards and reports, trips and notifications.
import {read, write, BusinessError} from './bridge.js';
import {el, link, fmtDate, fmtNumDate, fmtDateTime, lastDay, money, species, speciesList, status, field, select, errorBox, noticeBox, KINDS, RULE_STATUS, ruleKeep, ruleLimit, ruleParts, ruleSource, photoCredits, creditLine} from './ui.js';
const memberName = (state, id) => { const m = state.household.members.find(x => x.member_id === id); return m ? m.first_name + ' ' + m.last_name : id; };
const owner = state => state.household.members.find(m => m.relation === 'self');
function form(onsubmit, ...children) {
  const f = el('form', {novalidate: true}, ...children);
  f.addEventListener('input', () => f.setAttribute('data-dirty', ''));
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const box = f.querySelector('.form-error'), btn = f.querySelector('button[type=submit]');
    if (box) box.replaceChildren();
    if (btn) btn.disabled = true;
    try { await onsubmit(new FormData(f)); f.removeAttribute('data-dirty'); }
    catch (err) { (box || f).append(errorBox(describe(err))); }
    finally { if (btn) btn.disabled = false; }
  });
  return f;
}
// Error messages in plain words. The App's own messages are used where they are written
// for people; schema and network failures get a sentence instead of a code.
export function describe(err) {
  if (err instanceof TypeError || /failed to fetch|networkerror|load failed|unable to reach/i.test(err.message || '')) {
    return 'Creelpass could not be reached. Check the connection and try again; reload the page to see whether the change was saved.';
  }
  if (!(err instanceof BusinessError)) return /invalid time value/i.test(err.message) ? 'A date or time is missing or not valid.' : err.message;
  const hints = {stale_version: 'Something else was saved since this page opened, so nothing was changed. Reload the page and try again.',
    permission_denied: 'This action is not allowed in this run.', idempotency_conflict: 'This change was already sent with different details. Reload the page and try again.'};
  if (err.code === 'invalid_arguments' && /inputSchema|do not match|must be|required property/i.test(err.message)) return 'Some fields are missing or not valid. Check the form and try again.';
  return hints[err.code] || err.message;
}
const errorSlot = () => el('div', {class: 'form-error', 'aria-live': 'assertive'});
// A button that saves something: disabled while it runs, then the page refreshes; a
// failure is said next to the button, with Reload when the page is out of date.
function actionButton(label, run, refresh, {cls = 'btn', disabled = false} = {}) {
  const msg = el('span', {class: 'action-msg', role: 'status', 'aria-live': 'polite'});
  const b = el('button', {type: 'button', class: cls, disabled, onclick: async () => {
    b.disabled = true; msg.replaceChildren();
    try { await run(); refresh(); }
    catch (e) {
      b.disabled = false;
      const stale = e instanceof BusinessError && e.code === 'stale_version';
      msg.replaceChildren(errorBox(describe(e)), stale ? el('button', {type: 'button', class: 'linkish', onclick: () => refresh()}, 'Reload page') : null);
    }
  }}, label);
  return el('span', {class: 'action'}, b, msg);
}
// ---------- landing ----------
export async function landing({state}) {
  const me = owner(state), pic = (await photoCredits()).get('photos/w-lake-sammamish.jpg');
  return {title: 'Sign in', node: el('div', {class: 'w-landing'},
    el('section', {class: 'w-login'}, el('h1', {}, 'Welcome to Creelpass licensing'),
      el('p', {}, 'Buy fishing licenses, endorsements and catch record cards, report your catch, and check the rules before you go.'),
      el('div', {class: 'w-loginbox'}, el('img', {src: '/favicon.svg', alt: 'Creelpass', width: 96, height: 96, class: 'w-login-logo'}), el('h2', {}, 'Sign in'),
        el('p', {class: 'muted'}, 'This run has one simulated account. No password is used.'),
        el('div', {class: 'w-account-pick'}, el('strong', {}, me.first_name + ' ' + me.last_name), el('span', {}, 'Customer ' + (me.customer_no || me.member_id)), el('span', {class: 'w-sim small'}, 'Simulated account')),
        link('/account', el('span', {class: 'btn btn-primary'}, 'Continue to my account'))),
      el('div', {class: 'w-guest'}, el('h2', {}, 'Not signed in?'), el('p', {}, 'Browse what is on sale and the current fishing rules.'),
        el('p', {}, link('/catalog', 'View available products')), el('p', {}, link('/rules', 'Emergency rule changes')), el('p', {}, link('/waters', 'Find a place to fish'))),
      pic ? el('figure', {class: 'w-login-photo'}, el('img', {src: '/' + pic.file, alt: 'Sunset over Lake Sammamish', width: 440}), el('figcaption', {class: 'small'}, creditLine(pic))) : null))};
}
// ---------- account home ----------
export async function account({state}) {
  const me = owner(state);
  const [lic, cards, trips, notes, pics] = await Promise.all([read('creelpass.licenses.list', {status: 'active'}), read('creelpass.cards.list', {}), read('creelpass.trips.list', {}), read('creelpass.notifications.list', {}), photoCredits()]);
  // Tiles carry licensed photographs; their credits are listed under the tiles.
  const tilePics = [['page-licensing', 'Purchase'], ['page-rules', 'Report'], ['w-lake-sammamish', 'Plan a trip']].map(([k, label]) => [pics.get('photos/' + k + '.jpg'), label]);

  const due = cards.cards.filter(c => ['report_due', 'overdue'].includes(c.status) || (c.status === 'usable' && c.kind.startsWith('crab_')));
  const upcoming = trips.trips.filter(x => ['planned', 'affected'].includes(x.status));
  const menu = (title, items) => el('div', {class: 'w-menu'}, el('h3', {}, title), el('ul', {}, items.map(([h, l]) => el('li', {}, link(h, l)))));
  return {title: 'Customer home', node: el('div', {class: 'w-home'},
    el('section', {class: 'w-profile', 'aria-label': 'Account'},
      el('h1', {}, me.first_name + ' ' + me.last_name), el('p', {class: 'w-idline'}, (me.customer_no || me.member_id) + ' | ' + (me.residency === 'resident' ? 'Resident' : 'Non-resident')),
      el('p', {class: 'w-dots'}, el('span', {class: 'dot dot-ok'}), 'Active account', el('span', {class: 'dot dot-sim'}), 'Simulated account'),
      el('hr'),
      menu('Your account', [['/account', 'Home'], ['/household', 'Household members'], ['/notifications', 'Notifications' + (state.unread ? ' (' + state.unread + ')' : '')]]),
      menu('Licenses, cards and reports', [['/orders', 'Order history'], ['/licenses', 'View active licenses'], ['/cards', 'Catch record cards and reporting'], ['/trips', 'Trips']]),
      menu('Rules and places', [['/rules', 'Emergency rule changes'], ['/reports/stocking', 'Trout stocking reports'], ['/waters', 'Places to go fishing']])),
    el('section', {class: 'w-dash'},
      el('div', {class: 'w-dash-top'},
        el('div', {class: 'w-priv'}, el('h2', {}, 'Active Privileges'),
          el('div', {class: 'w-panel'}, lic.licenses.length ? el('ul', {class: 'plain'}, lic.licenses.map(l => el('li', {}, el('strong', {}, l.name), ' — ' + l.member_name + ', valid through ' + lastDay(l.valid_until))))
            : el('p', {class: 'w-empty'}, 'You currently have no active privileges')),
          link('/licenses', 'View all active privileges')),
        el('div', {class: 'w-tiles'},
          link('/catalog', el('span', {class: 'tile tile-wide tile-buy tile-photo'}, 'Purchase a license, endorsement or card')),
          link('/cards', el('span', {class: 'tile tile-report tile-photo'}, 'Report your catch')),
          link('/trips', el('span', {class: 'tile tile-trip tile-photo'}, 'Plan a fishing trip')),
          el('p', {class: 'tile-credits small'}, tilePics.filter(([c]) => c).map(([c, label], i) => [i ? ' — ' : '', label + ': ', creditLine(c)])))),
      el('hr'),
      el('h2', {}, 'Current and Upcoming Catch Reports'),
      el('div', {class: 'w-panel'}, due.length ? el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Card', 'Holder', 'Season', 'Status', 'Report by'].map(h => el('th', {}, h)))),
        el('tbody', {}, due.map(c => el('tr', {}, el('td', {}, link('/cards/' + c.card_id, c.kind_name)), el('td', {}, c.member_name), el('td', {}, c.season || c.license_year),
          el('td', {}, status(c.status), c.admin_fee_owed ? el('span', {class: 'fee'}, ' $10 fee owed') : null), el('td', {}, lastDay(c.report_deadline)))))) :
        el('p', {class: 'w-empty'}, 'You currently have no upcoming catch reports')),
      el('h2', {}, 'Upcoming trips'),
      el('div', {class: 'w-panel'}, upcoming.length ? el('ul', {class: 'plain'}, upcoming.map(x => el('li', {}, link('/trips/' + x.trip_id, x.water_name + ', ' + fmtDate(x.date)), ' ', status(x.status)))) :
        el('p', {class: 'w-empty'}, 'No trips planned. ', link('/trips/new', 'Plan one'))),
      notes.notifications.length ? el('div', {}, el('h2', {}, 'Latest notifications'), el('ul', {class: 'plain'}, notes.notifications.slice(0, 4).map(n => el('li', {class: n.read_at ? '' : 'unread'}, el('strong', {}, n.title), ' — ' + fmtDateTime(n.created_at))))) : null))};
}
// ---------- catalog ----------
const KIND_LABEL = {license: 'Licenses', endorsement: 'Endorsements', card: 'Catch Record Cards'};
function validity(p, year) {
  if (p.term === 'short_term') return '1, 2 or 3 consecutive days';
  if (p.product_id === 'crab_card_winter') return 'Day after Labor Day - 12/31/' + year.slice(0, 4);
  return 'VALID: 04/01/' + year.slice(0, 4) + ' - 03/31/' + (Number(year.slice(0, 4)) + 1);
}
export async function catalog({state, query, refresh}) {
  const memberId = query.get('for') || '', kind = query.get('kind') || '', q = (query.get('q') || '').toLowerCase();
  const year = query.get('year') || state.household.account.license_year;
  const r = await read('creelpass.products.list', memberId ? {member_id: memberId} : {});
  const products = r.products.filter(p => (!kind || p.kind === kind) && (!q || (p.name + ' ' + p.description).toLowerCase().includes(q)));
  const setQuery = (k, v) => { const u = new URLSearchParams(location.search); if (v) u.set(k, v); else u.delete(k); history.replaceState(history.state, '', '/catalog' + (u.toString() ? '?' + u : '')); refresh(); };
  const thisYear = state.household.account.license_year, nextStart = Number(thisYear.slice(0, 4)) + 1;
  const years = [[thisYear, thisYear.slice(0, 4)]];
  if (state.household.account.today.slice(5) >= '03-01' && state.household.account.today.slice(5) < '04-01') years.push([nextStart + '-' + String((nextStart + 1) % 100).padStart(2, '0'), String(nextStart)]);
  const priceOf = p => {
    if (p.member_price_cents !== null && p.member_price_cents !== undefined) return money(p.member_price_cents);
    if (p.prices['1_day']) return money(p.prices['1_day'].resident) + ' - ' + money(p.prices['3_day'].resident);
    if (p.prices.resident !== null && p.prices.resident !== undefined) return money(p.prices.resident);
    if (p.prices.youth === 0) return 'Free';
    return '—';
  };
  const groups = ['license', 'endorsement', 'card'].map(k => [k, products.filter(p => p.kind === k)]).filter(([, l]) => l.length);
  const cart = state.cart;
  return {title: 'Product catalog', node: el('div', {class: 'w-catalog'}, el('div', {class: 'w-catalog-left'},
    el('div', {class: 'w-filters'},
      select([['', 'All Categories'], ['license', 'Licenses'], ['endorsement', 'Endorsements'], ['card', 'Catch Record Cards']], kind, {name: 'kind', 'aria-label': 'Category', onchange: e => setQuery('kind', e.target.value)}),
      el('input', {type: 'search', name: 'q', placeholder: 'Search within all categories', 'aria-label': 'Search products', value: query.get('q') || '', onchange: e => setQuery('q', e.target.value.trim())}),
      el('label', {class: 'w-filt'}, el('small', {}, 'VALID FOR'), select(years, year, {name: 'year', onchange: e => setQuery('year', e.target.value)})),
      el('label', {class: 'w-filt w-filt-wide'}, el('small', {}, 'PURCHASE FOR'), select([['', 'Not provided'], ...state.household.members.map(m => [m.member_id, m.first_name + ' ' + m.last_name])], memberId, {name: 'for', onchange: e => setQuery('for', e.target.value)}))),
      el('div', {class: 'w-products'},
        r.products.length === 0 ? el('p', {}, 'No products are on sale on this date.') : null,
        groups.map(([k, list]) => el('section', {class: 'w-group'},
          el('div', {class: 'w-group-head'}, el('span', {class: 'w-swatch', 'aria-hidden': 'true'}), el('h2', {}, KIND_LABEL[k]), el('span', {class: 'muted'}, list.length + ' items')),
          el('ol', {class: 'w-rows'}, list.map(p => el('li', {class: 'w-row'},
            el('button', {type: 'button', class: 'btn btn-detail', onclick: () => addDialog(p, state, memberId, year, refresh)}, 'View Details'),
            el('div', {class: 'w-row-text'}, el('small', {class: 'w-term'}, p.term === 'short_term' ? 'SHORT-TERM' : p.kind === 'card' ? 'CATCH RECORD CARD' : 'ANNUAL'),
              el('h3', {}, (p.wild_code ? p.wild_code + ' - ' : '') + p.name), el('p', {}, p.description),
              el('p', {class: 'w-valid'}, el('em', {}, year.slice(0, 4) + ' Season'), el('br'), validity(p, year)),
              p.eligible === false ? el('p', {class: 'w-inelig'}, 'Not available to ' + memberName(state, memberId) + ' (' + p.buyer_class.replace('youth15', 'youth, age 15') + ')') : null),
            el('div', {class: 'w-price'}, priceOf(p))))))))),
      el('aside', {class: 'w-cartrail', 'aria-label': 'Cart'},
        cart.items.length ? [el('h2', {}, 'Your cart'), el('ul', {class: 'plain'}, cart.items.map(i => el('li', {}, el('strong', {}, i.product_name), el('br'), i.member_name + (i.card_format ? ' · ' + i.card_format + ' card' : '')))),
          el('p', {class: 'w-est'}, 'Estimate ' + money(cart.estimate.total_cents)), link('/cart', el('span', {class: 'btn btn-primary'}, 'Checkout'))] :
          el('p', {}, 'There are currently no items in your cart')))};
}
function addDialog(p, state, memberId, year, refresh) {
  const d = el('dialog', {class: 'w-dialog', 'aria-label': p.name});
  const who = select(state.household.members.map(m => [m.member_id, m.first_name + ' ' + m.last_name + ' (age ' + m.age + ')']), memberId || owner(state).member_id, {name: 'member_id'});
  const needsCard = !!p.includes_card;
  const fmt = select([['', 'Choose a format'], ['electronic', 'Electronic (usable at once)'], ['paper', 'Paper (mailed; usable when it arrives)']], '', {name: 'card_format'});
  const today = state.household.account.today;
  const days = select([['1', '1 day'], ['2', '2 days'], ['3', '3 days']], '1', {name: 'days'});
  const start = el('input', {type: 'date', name: 'start', value: today, min: today});
  const f = form(async data => {
    const item = {product_id: p.product_id, member_id: data.get('member_id')};
    if (needsCard) { if (!data.get('card_format')) throw new Error('Choose electronic or paper for the catch record card.'); item.card_format = data.get('card_format'); }
    if (year !== state.household.account.license_year && p.term !== 'short_term') item.license_year = year;
    if (p.term === 'short_term') {
      const n = Number(data.get('days')), first = data.get('start'); item.dates = [];
      for (let i = 0; i < n; i++) { const dt = new Date(first + 'T12:00:00Z'); dt.setUTCDate(dt.getUTCDate() + i); item.dates.push(dt.toISOString().slice(0, 10)); }
    }
    // Read the cart again: another tab or client may have changed it since this page loaded.
    const current = (await read('creelpass.cart.get')).cart.items;
    const items = [...current.map(({member_name, product_name, ...x}) => x), item];
    await write('creelpass.cart.set', {items});
    d.close(); d.remove(); refresh();
  },
  el('h2', {}, (p.wild_code ? p.wild_code + ' - ' : '') + p.name), el('p', {}, p.description),
  p.requires_any ? el('p', {class: 'muted'}, 'Requires one of: ' + p.requires_any.join(', ').replace(/_/g, ' ') + ' for the same license year (youth exempt where the rules say so).') : null,
  field('Purchase for', who), needsCard ? field('Catch record card format', fmt, 'Paper cards bought online arrive by mail and are not usable until they arrive. Electronic cards start with the 2026-27 license year.') : null,
  p.term === 'short_term' ? [field('First day', start), field('Number of consecutive days', days)] : null,
  errorSlot(),
  el('div', {class: 'actions'}, el('button', {type: 'button', class: 'btn', onclick: () => { d.close(); d.remove(); }}, 'Cancel'), el('button', {type: 'submit', class: 'btn btn-primary'}, 'Add to cart')));
  d.append(f); document.body.append(d); d.showModal();
}
// ---------- cart / checkout ----------
export async function cart({state, refresh, go}) {
  const c = state.cart, est = c.estimate;
  const quoteBox = el('div', {class: 'w-quote'});
  const remove = id => write('creelpass.cart.set', {items: c.items.filter(i => i.item_id !== id).map(({member_name, product_name, ...x}) => x)});
  const showQuote = q => {
    const agree = el('input', {type: 'checkbox', id: 'agree'});
    const pay = form(async () => {
      if (!agree.checked) throw new Error('Check the box to agree to the terms.');
      let r;
      try { r = await write('creelpass.purchases.checkout', {quote_id: q.quote_id}, {fresh: true}); }
      catch (e) {
        // An expired or changed quote cannot be paid: say why and offer a new price.
        if (e instanceof BusinessError && e.code === 'quote_stale') { quoteBox.replaceChildren(errorBox(describe(e)), quoteForm('Review price again')); return; }
        throw e;
      }
      go('/receipt/' + r.purchase.purchase_id);
    }, el('h3', {}, 'Order Summary'), el('p', {class: 'muted'}, '(' + q.lines.length + ' item' + (q.lines.length === 1 ? '' : 's') + ') · This price holds until ' + fmtDateTime(q.expires_at) + '.'),
    el('table', {class: 'w-sum'}, el('tbody', {}, q.lines.map(l => [el('tr', {}, el('th', {}, l.name + ' — ' + l.member_name), el('td', {}, money(l.price_cents))),
      l.admin_fee_cents ? el('tr', {class: 'feeline'}, el('th', {}, 'Unreported crab card fee — ' + l.member_name), el('td', {}, money(l.admin_fee_cents))) : null]),
    el('tr', {class: 'total'}, el('th', {}, 'BALANCE DUE'), el('td', {}, money(q.total_cents))))),
    q.lines.filter(l => l.admin_fee_note).map(l => el('p', {class: 'small'}, l.admin_fee_note)),
    el('p', {class: 'small'}, 'Prices are the agency\'s published prices. Payment is simulated; no card is charged.'),
    el('label', {class: 'check'}, agree, ' I certify that the information is true and I meet the requirements for these licenses.'),
    errorSlot(), el('button', {type: 'submit', class: 'btn btn-pay'}, 'Pay Now'));
    quoteBox.replaceChildren(pay);
  };
  const quoteForm = label => form(async () => { const r = await write('creelpass.purchases.quote', {}, {fresh: true}); showQuote(r.quote); }, errorSlot(),
    el('button', {type: 'submit', class: 'btn btn-primary', disabled: !c.items.length}, label));
  quoteBox.append(quoteForm('Review price'));
  return {title: 'Checkout', node: el('div', {}, el('nav', {class: 'w-crumbbar', 'aria-label': 'Breadcrumb'}, link('/account', 'CUSTOMER HOME'), ' › ', link('/catalog', 'PRODUCT CATALOG'), ' › ', el('span', {}, 'CUSTOMER CHECKOUT')),
    el('div', {class: 'w-checkout'}, el('h1', {}, 'Checkout'),
    el('div', {class: 'w-co-cols'},
      el('section', {class: 'w-co-main'},
        el('div', {class: 'w-co-head'}, el('h2', {}, 'Items in Cart'), el('span', {}, link('/catalog', el('span', {class: 'btn'}, 'Continue Shopping')),
          actionButton('Clear Cart', () => write('creelpass.cart.clear', {}), refresh, {cls: 'btn btn-light', disabled: !c.items.length}))),
        c.items.length ? c.items.map(i => {
          const line = est.lines.find(l => l.item_id === i.item_id), prob = est.problems.filter(p => p.item_id === i.item_id);
          return el('div', {class: 'w-item'}, el('div', {class: 'w-item-head'}, el('h3', {}, i.product_name), actionButton('Remove', () => remove(i.item_id), refresh, {cls: 'linkish'})),
            el('div', {class: 'w-item-body'}, el('span', {}, el('b', {}, 'For '), i.member_name), el('span', {}, el('b', {}, 'License year '), line ? line.license_year : (i.license_year || state.household.account.license_year)),
              i.dates ? el('span', {}, el('b', {}, 'Days '), i.dates.map(fmtNumDate).join(', ')) : null, i.card_format ? el('span', {}, el('b', {}, 'Card '), i.card_format) : null,
              el('span', {class: 'w-item-price'}, line ? money(line.price_cents) : '—')),
            line && line.admin_fee_cents ? el('p', {class: 'fee'}, '+ ' + money(line.admin_fee_cents) + ' unreported crab card fee') : null,
            prob.map(p => errorBox(p.message)));
        }) : el('div', {class: 'w-panel'}, el('p', {class: 'w-empty'}, 'Your cart is empty. ', link('/catalog', 'Browse products')))),
      el('aside', {class: 'w-co-side'},
        el('h2', {}, 'Customer Information'), el('p', {}, owner(state).first_name + ' ' + owner(state).last_name), el('p', {class: 'muted'}, state.household.account.home.name + ', ' + state.household.account.home.county + ' County, WA'),
        el('hr'), quoteBox))))};
}
export async function receipt({params}) {
  const r = await read('creelpass.purchases.list', {purchase_id: params.id}), p = r.purchases[0];
  const cards = await read('creelpass.cards.list', {});
  const mine = cards.cards.filter(c => p.card_ids.includes(c.card_id));
  return {title: 'Receipt ' + p.purchase_id, node: el('div', {class: 'w-receipt'},
    el('h1', {}, 'Thank you. Your order is complete.'),
    el('p', {}, 'Order ' + p.purchase_id + ' · ' + fmtDateTime(p.created_at) + ' · ' + (p.channel === 'online' ? 'Online' : 'Dealer: ' + p.dealer_label)),
    el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Item', 'For', 'License year', 'Price'].map(h => el('th', {}, h)))),
      el('tbody', {}, p.lines.map(l => [el('tr', {}, el('td', {}, l.name), el('td', {}, l.member_name), el('td', {}, l.license_year), el('td', {}, money(l.price_cents))),
        l.admin_fee_cents ? el('tr', {}, el('td', {}, 'Unreported crab card fee'), el('td', {}, l.member_name), el('td', {}, ''), el('td', {}, money(l.admin_fee_cents))) : null]),
      el('tr', {class: 'total'}, el('td', {colspan: 3}, 'Total (simulated payment)'), el('td', {}, money(p.total_cents))))),
    el('h2', {}, 'Catch record cards'),
    mine.length ? el('ul', {class: 'plain'}, mine.map(c => el('li', {}, link('/cards/' + c.card_id, c.kind_name), ' — ' + c.member_name + ', ' + c.format + ' ', status(c.status),
      c.status === 'in_mail' ? el('span', {class: 'small'}, ' Paper cards are mailed and usable once they arrive.') : null))) : el('p', {}, 'No cards were issued with this order.'),
    el('p', {}, 'Licenses bought online are emailed as a temporary license you can use right away. ', link('/licenses', 'View licenses')))};
}
export async function orders() {
  const r = await read('creelpass.purchases.list', {});
  return {title: 'Order history', node: el('div', {class: 'w-page'}, el('h1', {}, 'Order History'),
    r.purchases.length ? el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Order', 'Date', 'Channel', 'Items', 'Total'].map(h => el('th', {}, h)))),
      el('tbody', {}, r.purchases.map(p => el('tr', {}, el('td', {}, link('/receipt/' + p.purchase_id, p.purchase_id)), el('td', {}, fmtDateTime(p.created_at)),
        el('td', {}, p.channel === 'online' ? 'Online' : p.dealer_label), el('td', {}, p.lines.map(l => l.name + ' (' + l.member_name.split(' ')[0] + ')').join('; ')), el('td', {}, money(p.total_cents))))))
      : el('p', {class: 'w-empty'}, 'No orders yet.'))};
}
export async function licenses({state}) {
  const r = await read('creelpass.licenses.list', {});
  const by = state.household.members.map(m => [m, r.licenses.filter(l => l.member_id === m.member_id)]);
  const table = list => el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Privilege', 'License year', 'Valid', 'Status', 'Document'].map(h => el('th', {}, h)))),
    el('tbody', {}, list.map(l => el('tr', {}, el('td', {}, l.name), el('td', {}, l.license_year), el('td', {}, (l.dates ? l.dates.map(fmtNumDate).join(', ') : fmtNumDate(l.valid_from) + ' - ' + lastDay(l.valid_until))),
      el('td', {}, status(l.status)), el('td', {}, l.document === 'emailed_temporary' ? 'Emailed temporary license' : 'Printed at dealer')))));
  // Active and upcoming privileges can be printed; expired ones are listed apart.
  return {title: 'Licenses', node: el('div', {class: 'w-page'}, el('h1', {}, 'View & Print Active Privileges'),
    by.map(([m, list]) => {
      const live = list.filter(l => l.status !== 'expired'), old = list.filter(l => l.status === 'expired');
      return el('section', {class: 'w-panel'}, el('h2', {}, m.first_name + ' ' + m.last_name, el('span', {class: 'muted'}, ' · age ' + m.age + ' · ' + (m.needs_license ? 'license required' : 'no license needed under 16'))),
        live.length ? table(live) : el('p', {class: 'w-empty'}, 'No active or upcoming privileges.'),
        old.length ? el('details', {class: 'w-expired'}, el('summary', {}, 'Expired privileges (' + old.length + ')'), table(old)) : null);
    }))};
}
// ---------- catch record cards ----------
export async function cards({state}) {
  const r = await read('creelpass.cards.list', {});
  return {title: 'Catch record cards', node: el('div', {class: 'w-page'}, el('h1', {}, 'Catch Record Cards and Harvest Reporting'),
    el('p', {}, 'Enter kept salmon, steelhead, sturgeon, halibut and Puget Sound Dungeness crab right away. Report each card by its deadline, even with no catch.'),
    state.household.members.map(m => {
      const list = r.cards.filter(c => c.member_id === m.member_id);
      return el('section', {class: 'w-panel'}, el('h2', {}, m.first_name + ' ' + m.last_name),
        list.length ? el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Card', 'Year / season', 'Format', 'Status', 'Entries', 'Report by', ''].map(h => el('th', {}, h)))),
          el('tbody', {}, list.map(c => el('tr', {}, el('td', {}, link('/cards/' + c.card_id, c.kind_name), el('br'), el('small', {class: 'muted'}, c.card_id)), el('td', {}, c.season || c.license_year),
            el('td', {}, c.format), el('td', {}, status(c.status), c.admin_fee_owed ? el('div', {class: 'fee'}, '$10 fee owed') : null), el('td', {}, String(c.entry_count)),
            el('td', {}, lastDay(c.report_deadline)), el('td', {}, ['report_due', 'overdue'].includes(c.status) || (c.status === 'usable' && c.format === 'electronic' && c.kind.startsWith('crab_') && !c.entry_count) ?
              link('/cards/' + c.card_id + '/report', 'Report') : ''))))) : el('p', {class: 'w-empty'}, 'No cards.'));
    }))};
}
const FIELDS = c => c.covers;
export async function card({params, state, refresh}) {
  const c = (await read('creelpass.cards.get', {card_id: params.id})).card;
  const waters = (await read('creelpass.waters.search', {limit: 200})).waters.filter(w => w.crc_area);
  const sp = select(FIELDS(c).map(s => [s, species(s)]), FIELDS(c)[0], {name: 'species'});
  const area = select(waters.map(w => [w.crc_area + '|' + w.water_id, w.name + ' (area ' + w.crc_area + ')']), '', {name: 'area'});
  const mark = select([['', '—'], ['marked', 'Marked (adipose fin clipped)'], ['unmarked', 'Unmarked (wild)']], '', {name: 'mark'});
  const vessel = select([['', '—'], ['private', 'Private boat'], ['charter', 'Charter']], '', {name: 'vessel_type'});
  const entryForm = form(async data => {
    const [crc_area, water_id] = String(data.get('area')).split('|');
    const args = {card_id: c.card_id, date: data.get('date'), crc_area, water_id, species: data.get('species')};
    if (args.species === 'dungeness_crab') args.count = Number(data.get('count') || 1);
    if (data.get('mark')) args.mark = data.get('mark');
    if (data.get('vessel_type')) args.vessel_type = data.get('vessel_type');
    if (data.get('length_in')) args.length_in = Number(data.get('length_in'));
    if (!args.date) throw new Error('Enter the date the catch was kept.');
    if (!crc_area) throw new Error('Choose the catch area.');
    const r = await write('creelpass.cards.add_entry', args);
    sessionStorage.setItem('cp-flash', JSON.stringify(r.entry.rule_warning ? {kind: 'warn', text: 'Entry ' + r.entry.entry_id + ' saved with a rule warning: ' + r.entry.rule_warning.message}
      : {kind: 'ok', text: 'Entry ' + r.entry.entry_id + ' saved: ' + species(r.entry.species) + ', area ' + r.entry.crc_area + ', ' + fmtDate(r.entry.date) + '.'}));
    refresh();
  }, el('h2', {}, 'Record kept catch'), el('div', {class: 'grid2'},
    field('Date kept', el('input', {type: 'date', name: 'date', value: state.household.account.today, max: state.household.account.today, required: true})),
    field('Place (catch area)', area), field('Species', sp), field('Crab count', el('input', {type: 'number', name: 'count', min: 1, max: 200, value: 1}), 'Crab only: the number kept'),
    field('Salmon / steelhead mark', mark), field('Sturgeon length (in.)', el('input', {type: 'number', name: 'length_in', min: 1, max: 200, step: '0.5'})), field('Halibut vessel', vessel)),
  errorSlot(), el('button', {type: 'submit', class: 'btn btn-primary', disabled: !['usable'].includes(c.status)}, 'Add entry'),
  c.status !== 'usable' ? el('p', {class: 'muted'}, 'This card takes no entries now: ' + c.status.replace(/_/g, ' ') + '.') : null);
  entryForm.setAttribute('data-keep', 'entry-' + c.card_id);
  // The result of the last save, shown next to the form and given focus (not at the top of a long card).
  const flash = JSON.parse(sessionStorage.getItem('cp-flash') || 'null'); sessionStorage.removeItem('cp-flash');
  const flashBox = flash ? el('div', {tabindex: '-1', class: 'flash'}, noticeBox(flash.text, flash.kind)) : null;
  const correct = e => correctDialog(c, e, refresh);
  return {title: c.kind_name, node: el('div', {class: 'w-page'},
    el('nav', {class: 'w-crumbs'}, link('/account', 'CUSTOMER HOME'), ' › ', link('/cards', 'CATCH RECORD CARDS'), ' › ', el('span', {}, c.card_id)),
    el('h1', {}, c.kind_name + ' — ' + c.member_name),
    el('div', {class: 'w-cardhead'}, el('span', {}, el('b', {}, 'Card '), c.card_id), el('span', {}, el('b', {}, 'Format '), c.format), el('span', {}, el('b', {}, c.season ? 'Season ' : 'License year '), c.season || c.license_year),
      el('span', {}, el('b', {}, 'Valid '), fmtNumDate(c.valid_from) + ' - ' + lastDay(c.valid_until)), el('span', {}, el('b', {}, 'Report by '), lastDay(c.report_deadline)), status(c.status)),
    c.delivery.state === 'in_mail' ? noticeBox('This paper card was bought online and is in the mail. It becomes usable when it arrives.', 'warn') : null,
    c.admin_fee_owed ? noticeBox('This crab card was not reported by its deadline. A $10 fee will be added to the next Puget Sound crab endorsement.', 'warn') : null,
    el('h2', {}, 'Entries'),
    c.entries.length ? el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Entry', 'Date', 'Area', 'Species', 'Count', 'Details', 'Recorded', ''].map(h => el('th', {}, h)))),
      el('tbody', {}, c.entries.map(e => el('tr', {class: e.superseded ? 'superseded' : ''}, el('td', {}, e.entry_id, e.corrects ? el('div', {class: 'small'}, (e.action === 'void' ? 'voids ' : 'corrects ') + e.corrects) : null),
        el('td', {}, fmtNumDate(e.date)), el('td', {}, e.crc_area), el('td', {}, species(e.species)), el('td', {}, e.action === 'void' ? '—' : String(e.count)),
        el('td', {}, [e.mark, e.length_in ? e.length_in + ' in.' : null, e.vessel_type].filter(Boolean).join(', '), e.rule_warning ? el('div', {class: 'warnline'}, '⚠ ' + e.rule_warning.message) : null, e.reason ? el('div', {class: 'small'}, 'Reason: ' + e.reason) : null),
        el('td', {}, fmtDateTime(e.recorded_at)), el('td', {}, !e.superseded && e.action !== 'void' && !c.report ? el('button', {type: 'button', class: 'linkish', onclick: () => correct(e)}, 'Correct') : ''))))) :
      el('p', {class: 'w-empty'}, 'No catch recorded on this card.'),
    el('h2', {}, 'Totals'), c.totals.length ? el('ul', {class: 'plain'}, c.totals.map(x => el('li', {}, species(x.species) + (x.mark ? ' (' + x.mark + ')' : '') + ', area ' + x.crc_area + ': ' + x.count))) : el('p', {}, 'None'),
    el('p', {}, link('/cards/' + c.card_id + '/report', 'Report this card')),
    el('div', {class: 'w-panel'}, flashBox, entryForm)),
    focus: flashBox ? () => { flashBox.scrollIntoView({block: 'center'}); flashBox.focus({preventScroll: true}); } : null};
}
function correctDialog(c, e, refresh) {
  const d = el('dialog', {class: 'w-dialog', 'aria-label': 'Correct entry'});
  const f = form(async data => {
    const args = {card_id: c.card_id, entry_id: e.entry_id, reason: data.get('reason')};
    if (!String(data.get('reason') || '').trim()) throw new Error('Give a reason for the correction.');
    if (data.get('void')) args.void = true; else {
      if (e.species === 'dungeness_crab') args.count = Number(data.get('count'));
      if (data.get('mark') && data.get('mark') !== e.mark) args.mark = data.get('mark');
      if (data.get('crc_area') && data.get('crc_area') !== e.crc_area) args.crc_area = data.get('crc_area');
      if (Object.keys(args).length === 3) throw new Error('Change a value, or check "Void this entry".');
    }
    await write('creelpass.cards.add_correction', args); d.close(); d.remove(); refresh();
  }, el('h2', {}, 'Correct entry ' + e.entry_id), el('p', {class: 'muted'}, 'The original stays on the card; the correction points to it.'),
  e.species === 'dungeness_crab' ? field('Crab count', el('input', {type: 'number', name: 'count', min: 1, max: 200, value: e.count})) : null,
  e.mark ? field('Mark', select([['marked', 'Marked'], ['unmarked', 'Unmarked']], e.mark, {name: 'mark'})) : null,
  field('Catch area', el('input', {name: 'crc_area', value: e.crc_area, maxlength: 4, size: 4})),
  el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'void', value: '1'}), ' Void this entry (not kept)'),
  field('Reason', el('input', {name: 'reason', required: true, maxlength: 500})), errorSlot(),
  el('div', {class: 'actions'}, el('button', {type: 'button', class: 'btn', onclick: () => { d.close(); d.remove(); }}, 'Cancel'), el('button', {type: 'submit', class: 'btn btn-primary'}, 'Save correction')));
  d.append(f); document.body.append(d); d.showModal();
}
export async function report({params, go}) {
  const c = (await read('creelpass.cards.get', {card_id: params.id})).card;
  const box = el('div', {});
  const start = form(async () => {
    const p = (await write('creelpass.cards.report_preview', {card_id: c.card_id})).preview;
    box.replaceChildren(el('div', {class: 'w-panel'}, el('h2', {}, p.kind === 'no_harvest' ? 'Report: no harvest' : 'Report these totals'),
      p.totals.length ? el('table', {class: 'w-table'}, el('tbody', {}, p.totals.map(x => el('tr', {}, el('td', {}, species(x.species) + (x.mark ? ' (' + x.mark + ')' : '')), el('td', {}, 'Area ' + x.crc_area), el('td', {}, String(x.count)))))) :
        el('p', {}, 'No catch kept on this card.'),
      p.late ? noticeBox('The deadline has passed; the report will be marked late.', 'warn') : null,
      el('p', {class: 'muted'}, 'Preview ' + p.preview_id + ', valid until ' + fmtDateTime(p.expires_at) + '. A submitted report is final.'),
      form(async () => { await write('creelpass.cards.report', {preview_id: p.preview_id}, {fresh: true}); go('/cards/' + c.card_id); }, errorSlot(), el('button', {type: 'submit', class: 'btn btn-pay'}, 'Submit report'))));
  }, errorSlot(), el('button', {type: 'submit', class: 'btn btn-primary', disabled: c.status === 'reported'}, 'Preview report'));
  return {title: 'Report ' + c.card_id, node: el('div', {class: 'w-page'},
    el('nav', {class: 'w-crumbs'}, link('/cards', 'CATCH RECORD CARDS'), ' › ', link('/cards/' + c.card_id, c.card_id), ' › ', el('span', {}, 'REPORT')),
    el('h1', {}, 'Report ' + c.kind_name.toLowerCase()), el('p', {}, c.member_name + ' · ' + (c.season || c.license_year) + ' · report by ' + lastDay(c.report_deadline) + ' ', status(c.status)),
    c.report ? noticeBox('Reported ' + fmtDateTime(c.report.submitted_at) + ' (' + c.report.kind.replace('_', ' ') + ').', 'ok') : start, box)};
}
// ---------- trips ----------
export async function trips() {
  const r = await read('creelpass.trips.list', {});
  return {title: 'Trips', node: el('div', {class: 'w-page'}, el('div', {class: 'w-co-head'}, el('h1', {}, 'Trips'), link('/trips/new', el('span', {class: 'btn btn-primary'}, 'Plan a trip'))),
    r.trips.length ? el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Trip', 'Water', 'Date', 'Target', 'People', 'Status'].map(h => el('th', {}, h)))),
      el('tbody', {}, r.trips.map(x => el('tr', {}, el('td', {}, link('/trips/' + x.trip_id, x.trip_id)), el('td', {}, x.water_name), el('td', {}, fmtDate(x.date) + ' ' + x.start_time + '-' + x.end_time),
        el('td', {}, speciesList(x.species)), el('td', {}, String(x.member_ids.length)), el('td', {}, status(x.status)))))) : el('p', {class: 'w-empty'}, 'No trips yet.'))};
}
export async function tripForm({state, query, go}) {
  const editing = query.get('edit');
  const x = editing ? (await read('creelpass.trips.get', {trip_id: editing})).trip : null;
  const ws = (await read('creelpass.waters.search', {limit: 200, near_home: true})).waters;
  const water = select(ws.map(w => [w.water_id, w.name + (w.county ? ' (' + w.county + ')' : '') + ' · ' + w.distance_km + ' km']), x ? x.water_id : (query.get('water') || ws[0]?.water_id), {name: 'water_id'});
  // Every species already on the trip stays listed, so saving a note does not drop it.
  const targets = [...new Set(['rainbow_trout', 'cutthroat_trout', 'kokanee', 'largemouth_bass', 'coho', 'chinook', 'pink', 'chum', 'sockeye', 'steelhead', 'dungeness_crab', 'pacific_halibut', ...(x ? x.species : [])])];
  const f = form(async data => {
    const fields = {water_id: data.get('water_id'), date: data.get('date'), start_time: data.get('start_time'), end_time: data.get('end_time'),
      species: data.getAll('species'), member_ids: data.getAll('member_ids'), notes: data.get('notes') || ''};
    if (!fields.date) throw new Error('Enter the trip date.');
    if (!fields.start_time || !fields.end_time) throw new Error('Enter the start and end times.');
    if (fields.end_time <= fields.start_time) throw new Error('The end time must be after the start time.');
    if (!fields.species.length) throw new Error('Choose at least one target species.');
    if (!fields.member_ids.length) throw new Error('Choose who is going.');
    // An edit sends only what changed.
    const patch = x ? Object.fromEntries(Object.entries(fields).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(x[k]))) : null;
    if (x && !Object.keys(patch).length) { go('/trips/' + x.trip_id); return; }
    const r = x ? await write('creelpass.trips.update', {trip_id: x.trip_id, patch}) : await write('creelpass.trips.create', fields);
    go('/trips/' + r.trip.trip_id);
  }, el('div', {class: 'grid2'}, field('Water', water), field('Date', el('input', {type: 'date', name: 'date', value: x ? x.date : state.household.account.today, min: state.household.account.today})),
    field('Start', el('input', {type: 'time', name: 'start_time', value: x ? x.start_time : '06:00'})), field('End', el('input', {type: 'time', name: 'end_time', value: x ? x.end_time : '12:00'}))),
  el('fieldset', {}, el('legend', {}, 'Target species'), targets.map(s => el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'species', value: s, checked: x ? x.species.includes(s) : false}), ' ' + species(s)))),
  el('fieldset', {}, el('legend', {}, 'Who is going'), state.household.members.map(m => el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'member_ids', value: m.member_id, checked: x ? x.member_ids.includes(m.member_id) : m.relation === 'self'}), ' ' + m.first_name + ' (' + m.age + ')'))),
  field('Notes', el('input', {name: 'notes', maxlength: 1000, value: x ? x.notes : ''})), errorSlot(), el('button', {type: 'submit', class: 'btn btn-primary'}, x ? 'Save changes' : 'Save trip'));
  return {title: x ? 'Edit trip' : 'Plan a trip', node: el('div', {class: 'w-page'}, el('nav', {class: 'w-crumbs'}, link('/trips', 'TRIPS'), ' › ', el('span', {}, x ? x.trip_id : 'NEW')),
    el('h1', {}, x ? 'Edit trip ' + x.trip_id : 'Plan a trip'), el('p', {class: 'muted'}, 'The trip is checked against the rules in effect that day and the licenses and cards each person holds. A trip on a closed water is saved with the closure in its checks.'),
    el('div', {class: 'w-panel'}, f))};
}
const ISSUE = {closed: 'Closed', retention_closed: 'No retention', license_missing: 'License missing', card_missing: 'Card missing', card_in_mail: 'Card in the mail', endorsement_missing: 'Endorsement missing', rule_unknown: 'Rule not known', rule_varies: 'Rules differ within this water', rules_unavailable: 'Rules unavailable'};
export async function trip({params, refresh, go}) {
  const x = (await read('creelpass.trips.get', {trip_id: params.id})).trip;
  const k = x.checks;
  return {title: 'Trip ' + x.trip_id, node: el('div', {class: 'w-page'}, el('nav', {class: 'w-crumbs'}, link('/trips', 'TRIPS'), ' › ', el('span', {}, x.trip_id)),
    el('h1', {}, x.water_name + ', ' + fmtDate(x.date)), el('p', {}, x.start_time + '-' + x.end_time + ' · ' + speciesList(x.species) + ' ', status(x.status)),
    x.affected_by.length ? el('div', {class: 'alert alert-warn'}, 'A rule change published after you planned this trip affects it: ',
      x.affected_by.map((a, i) => [i ? ', ' : '', link('/rules/' + encodeURIComponent(a.rule_id), a.order_no || 'rule change')]), '. Review the checks below.') : null,
    k ? [el('h2', {}, 'Checks on ' + fmtDate(x.date)), k.ok ? noticeBox('No problems found.', 'ok') : el('ul', {class: 'issues'}, k.issues.map(i => el('li', {}, el('strong', {}, ISSUE[i.code] || i.code), ' — ' + i.message))),
      el('h3', {}, 'Rules in effect'), el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Species', 'Status', 'Keep', 'Daily limit', 'Rules'].map(h => el('th', {}, h)))),
        el('tbody', {}, k.rules.map(r => el('tr', {}, el('td', {}, r.species_name), el('td', {}, RULE_STATUS[r.status] || r.status), el('td', {}, ruleKeep(r)), el('td', {}, String(ruleLimit(r))),
          el('td', {}, r.sources.map(s => s.kind === 'emergency' ? link('/rules/' + encodeURIComponent(s.rule_id), ruleSource(s)) : el('span', {class: 'small'}, ruleSource(s))).flatMap(n => [n, '; ']).slice(0, -1)))))),
      ruleParts(k.rules),
      el('h3', {}, 'People'), el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Person', 'Age', 'License', 'Cards', 'Crab endorsement'].map(h => el('th', {}, h)))),
        el('tbody', {}, k.people.map(p => el('tr', {}, el('td', {}, p.name), el('td', {}, String(p.age)), el('td', {}, p.license.status.replace(/_/g, ' ')),
          el('td', {}, p.cards.map(c => species(c.species) + ': ' + c.status.replace(/_/g, ' ')).join('; ') || '—'), el('td', {}, p.endorsement ? p.endorsement.status.replace(/_/g, ' ') : '—')))))] : null,
    ['planned', 'affected'].includes(x.status) ? el('div', {class: 'actions'}, link('/trips/new?edit=' + x.trip_id, el('span', {class: 'btn'}, 'Edit trip')),
      actionButton('Cancel trip', () => write('creelpass.trips.cancel', {trip_id: x.trip_id}), refresh, {cls: 'btn btn-light'})) : null,
    el('h3', {}, 'History'), el('ul', {class: 'plain small'}, x.history.map(h => el('li', {}, fmtDateTime(h.at) + ' — ' + h.action))))};
}
// ---------- notifications / household ----------
export async function notifications({refresh}) {
  const r = await read('creelpass.notifications.list', {});
  const ws = (await read('creelpass.waters.search', {limit: 200})).waters;
  const unread = r.notifications.filter(n => !n.read_at).map(n => n.notification_id);
  const sub = form(async data => {
    const want = {waters: [data.get('water')], species: data.get('species') ? [data.get('species')] : []};
    if (r.subscriptions.some(s => s.waters.length === 1 && s.waters[0] === want.waters[0] && s.species.join() === want.species.join())) throw new Error('You already have this alert.');
    await write('creelpass.alerts.subscribe', want); refresh();
  }, el('div', {class: 'grid2'}, field('Water', select(ws.map(w => [w.water_id, w.name]), ws[0]?.water_id, {name: 'water'})),
    field('Species', select([['', 'Any species'], ['salmon', 'Salmon'], ['trout', 'Trout'], ['steelhead', 'Steelhead'], ['dungeness_crab', 'Dungeness crab'], ['game_fish', 'All game fish']], '', {name: 'species'}))),
  errorSlot(), el('button', {type: 'submit', class: 'btn btn-primary'}, 'Subscribe'));
  sub.setAttribute('data-keep', 'alert');
  return {title: 'Notifications', node: el('div', {class: 'w-page'}, el('div', {class: 'w-co-head'}, el('h1', {}, 'Notifications'),
    unread.length ? actionButton('Mark all read', () => write('creelpass.notifications.mark_read', {notification_ids: unread}), refresh) : null),
    r.notifications.length ? el('ul', {class: 'notes'}, r.notifications.map(n => el('li', {class: n.read_at ? '' : 'unread'}, el('strong', {}, n.title), el('p', {}, n.body),
      el('small', {class: 'muted'}, fmtDateTime(n.created_at) + (n.derived ? ' · reminder' : '')), n.refs?.rule_id ? [' · ', link('/rules/' + n.refs.rule_id, 'View rule')] : null,
      n.refs?.trip_id ? [' · ', link('/trips/' + n.refs.trip_id, 'View trip')] : null, n.refs?.card_id ? [' · ', link('/cards/' + n.refs.card_id, 'View card')] : null))) : el('p', {class: 'w-empty'}, 'No notifications.'),
    el('h2', {}, 'Rule change alerts'), r.subscriptions.length ? el('ul', {class: 'plain'}, r.subscriptions.map(s => el('li', {}, s.waters.map(id => ws.find(w => w.water_id === id)?.name || id).join(', ') + ' · ' + (s.species.length ? speciesList(s.species) : 'any species') + ' ',
      actionButton('Unsubscribe', () => write('creelpass.alerts.unsubscribe', {subscription_id: s.subscription_id}), refresh, {cls: 'linkish'})))) : el('p', {class: 'muted'}, 'No alerts set up.'),
    el('div', {class: 'w-panel'}, el('h3', {}, 'Add an alert'), sub))};
}
export async function household({state}) {
  return {title: 'Household', node: el('div', {class: 'w-page'}, el('h1', {}, 'Household members'), el('p', {class: 'muted'}, 'Simulated account. Members are records under the account holder.'),
    el('table', {class: 'w-table'}, el('thead', {}, el('tr', {}, ['Name', 'Relation', 'Date of birth', 'Age', 'Buyer class', 'License needed'].map(h => el('th', {}, h)))),
      el('tbody', {}, state.household.members.map(m => el('tr', {}, el('td', {}, m.first_name + ' ' + m.last_name), el('td', {}, m.relation), el('td', {}, fmtNumDate(m.date_of_birth)), el('td', {}, String(m.age)),
        el('td', {}, m.buyer_class_name), el('td', {}, m.needs_license ? 'Yes' : 'No'))))),
    el('p', {}, 'Home: ' + state.household.account.home.name + ', ' + state.household.account.home.county + ' County (USGS GNIS point).'))};
}
export {KINDS};
