import { choices, has } from './api.js';
import { el, box, p, btn, link, path, panel, heading, empty, fact, field, input, select,
  human, options, limits, dollars, cents, money, month, chip } from './ui.js';
import { transactionRows } from './activity.js';
import { merchantName, requestsPanel } from './requests.js';

function art(s, card) {
  const type = human(card.type);
  const use = card.merchant_lock ? merchantName(s, card.merchant_lock) :
    card.type === 'category_locked' ? card.categories.map(human).join(', ') : type;
  return box('card-art ' + card.type,
    box('art-top', el('span', { class: 'mini-brand' }, 'Keelcard'), el('span', { class: 'card-chip', 'aria-hidden': 'true' })),
    box('art-bottom', box('art-name', el('strong', {}, card.nickname), el('span', { class: 'card-use' }, use)), el('span', { class: 'digits' }, '••••  ' + card.last_four)));
}

function cardTile(s, card) {
  const spent = s.summary.cards.find(row => row.card_id === card.card_id).windows.per_month.spent_cents;
  const limit = card.limits.per_month;
  return el('a', { class: 'card-tile', href: path('cards', card.card_id) }, art(s, card),
    box('tile-info', box('between', el('h3', {}, human(card.type)), chip(card.status)),
      p(money(card.limits.per_transaction) + ' per transaction'),
      box('spend-label', el('span', {}, 'This month'), el('strong', {}, money(spent) + ' / ' + money(limit))),
      limit != null && el('progress', { value: spent, max: Math.max(1, limit), 'aria-label': 'Monthly spending' })));
}

function createCard(s) {
  const nickname = input({ required: true, maxlength: 80, autocomplete: 'off' });
  const type = select(options(choices('cards.create', 'type')), 'general');
  const categories = choices('cards.create', 'categories').map(key => {
    const control = input({ type: 'checkbox', value: key });
    return { control, label: el('label', { class: 'check' }, control, human(key)) };
  });
  const categoryBox = el('fieldset', { hidden: true }, el('legend', {}, 'Allowed categories'), box('checks', categories.map(item => item.label)));
  const merchantNote = p('Your first approved purchase locks this card to that merchant.');
  merchantNote.hidden = true;
  type.onchange = () => {
    categoryBox.hidden = type.value !== 'category_locked';
    merchantNote.hidden = type.value !== 'merchant_locked';
  };
  const amounts = Object.fromEntries(limits.map(key => [key, dollars()]));
  s.openForm({ title: 'Create card', submit: 'Create card',
    content: box('form-stack', field('Card nickname', nickname), field('Card type', type), categoryBox, merchantNote,
      p('Set each spending limit in dollars. Your delegate ceiling is ' + money(s.controls.delegate.card_ceiling_cents) + '.'),
      box('fields-grid', limits.map(key => field(human(key) + ' ($)', amounts[key])))),
    prepare() {
      if (!nickname.value.trim()) throw new Error('Enter a card nickname.');
      const args = { nickname: nickname.value.trim(), type: type.value,
        limits: Object.fromEntries(limits.map(key => [key, cents(amounts[key])])) };
      if (type.value === 'category_locked') {
        args.categories = categories.filter(item => item.control.checked).map(item => item.control.value);
        if (!args.categories.length) throw new Error('Choose at least one allowed category.');
      }
      return ['cards.create', args];
    },
    async after(result) {
      await s.go(path('cards', result.card_id));
      s.notify(nickname.value.trim() + ' ending in ' + result.last_four + ' is ready.');
    }
  });
}

export function cardsPage(s) {
  const create = () => s.action('cards.create', 'Create card', () => createCard(s), 'primary plus');
  const spent = s.summary.cards.reduce((sum, row) => sum + row.windows.per_month.spent_cents, 0);
  const grid = box('card-grid');
  const search = input({ type: 'search', 'aria-label': 'Search cards', placeholder: 'Search cards', value: s.filters.search || '' });
  const status = select([['', 'All statuses'], ...options(['active', 'paused', 'closed'])], s.filters.status);
  status.setAttribute('aria-label', 'Card status');
  function filter() {
    Object.assign(s.filters, { search: search.value, status: status.value });
    const query = search.value.trim().toLowerCase();
    const visible = s.cards.filter(card => (!status.value || card.status === status.value) &&
      [card.nickname, card.last_four, human(card.type), card.merchant_lock && merchantName(s, card.merchant_lock)]
        .some(value => value && value.toLowerCase().includes(query)));
    const clear = btn('Clear filters', () => { search.value = ''; status.value = ''; filter(); });
    grid.replaceChildren(...(visible.length ? visible.map(card => cardTile(s, card)) :
      [s.cards.length ? empty('No matching cards', 'Try a different name, last four digits or status.', clear) :
        empty('Create your first card', 'Choose where it can be used and set a spending limit.', create())]));
  }
  search.oninput = status.onchange = filter;
  filter();
  return box('page', heading('Cards', 'Manage your virtual cards and spending controls.', create()),
    box('overview', box('overview-metric', el('span', {}, 'Available balance'), el('strong', {}, money(s.summary.available_cents)),
      link('View funding ↗', '/account')), box('overview-metric', el('span', {}, 'Spent this month'), el('strong', {}, money(spent)),
      el('small', {}, month(s.now))), box('overview-metric', el('span', {}, 'Open cards'), el('strong', {}, s.cards.filter(card => card.status === 'active').length),
      el('small', {}, 'of ' + s.cards.length + ' total'))),
    box('section-head', el('h2', {}, 'Your cards'), box('filters', search, status)), grid,
    box('section-head', el('h2', {}, 'Recent transactions'), link('View all transactions →', '/transactions')),
    transactionRows(s, s.transactions.slice(0, 4)));
}

function changeLimit(s, key) {
  const card = s.card;
  const amount = dollars();
  let current = card.limits[key];
  const description = p('');
  const describe = () => { description.textContent = 'Current limit: ' + money(current) + '. Lower limits apply immediately. Increases require verification.'; };
  describe();
  s.openForm({ title: 'Edit ' + human(key).toLowerCase() + ' limit', submit: 'Save limit',
    content: box('form-stack', description,
      field('New limit ($)', amount)),
    onRefresh(controls) {
      const updated = controls.cards.find(item => item.card_id === card.card_id);
      if (updated) { current = updated.limits[key]; describe(); }
    },
    prepare() {
      const value = cents(amount);
      if (value === current) throw new Error('Choose an amount different from the current limit.');
      return [current === null || value < current ? 'controls.lower' : 'controls.request_change',
        { card_id: card.card_id, field: key, amount_cents: value }];
    }, success: r => r.change_request_id ? 'Limit increase requested.' : 'Spending limit updated.'
  });
}

function showCredentials(result) {
  const dialog = el('dialog', { 'aria-label': 'Card details' });
  const [year, monthNumber] = result.expiry.split('-');
  dialog.append(el('h2', {}, 'Card details'), box('facts', fact('Card number', result.number.match(/.{1,4}/g).join(' ')),
    fact('Expiry', monthNumber + '/' + year.slice(-2)), fact('Security code (CVV)', result.security_code)),
    btn('Hide details', () => dialog.close(), 'primary'));
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

function cardActions(s) {
  const c = s.card;
  if (c.status === 'closed') return p('This card is permanently closed.');
  const args = { card_id: c.card_id };
  const reveal = s.action('cards.reveal', 'Reveal details', () => s.openForm({
    title: 'Reveal card details?', content: p('The card number, expiry and security code will be visible until you hide them.'),
    submit: 'Reveal details', prepare: () => ['cards.reveal', args], after: async result => { showCredentials(result); await s.refresh(); }
  }), 'primary', s.controls.delegate.may_reveal ? '' : 'The owner has disabled card reveals.');
  const pause = c.status === 'active' ?
    s.confirm('cards.pause', 'Pause card', args, 'New purchases will be declined while this card is paused.', 'Card paused.') :
    c.paused_by === 'owner' ? s.confirm('controls.request_change', 'Request resume', { ...args, field: 'unpause' },
      'The owner paused this card. Resuming requires verification.', 'Resume requested.') :
      s.confirm('cards.unpause', 'Resume card', args, 'Allow new purchases within the current limits.', 'Card resumed.');
  const rename = s.action('cards.update', 'Rename', () => {
    const name = input({ required: true, maxlength: 80, value: c.nickname });
    const latest = p('');
    s.openForm({ title: 'Rename card', content: box('form-stack', field('Card nickname', name), latest),
      onRefresh(controls) {
        const updated = controls.cards.find(item => item.card_id === c.card_id);
        if (updated) latest.textContent = 'Current nickname: ' + updated.nickname;
      },
      prepare() {
        if (!name.value.trim()) throw new Error('Enter a nickname.');
        return ['cards.update', { ...args, nickname: name.value.trim() }];
      },
      success: 'Card renamed.'
    });
  });
  return box('actions', reveal, pause, rename, s.confirm('cards.close', 'Close card', args,
    'Closing this card is permanent. Future purchases will be declined and pending changes will be cancelled.', 'Card closed.', 'danger-text'));
}

function blocks(s) {
  const c = s.card;
  const kindBlock = (kind, values, blocked) => {
    const key = kind === 'merchant' ? 'merchant_id' : 'category';
    const available = values.filter(([value]) => !blocked.includes(value));
    const add = available.length && c.status !== 'closed' ? s.action('controls.block', 'Block ' + kind, () => {
      const pick = select(available);
      s.openForm({ title: 'Block ' + kind, submit: 'Block ' + kind, content: field(human(kind), pick),
        prepare: () => ['controls.block', { card_id: c.card_id, kind, [key]: pick.value }], success: 'Account block applied.' });
    }) : null;
    return box('block-group', box('between', el('h3', {}, kind === 'merchant' ? 'Merchants' : 'Categories'), add),
      !blocked.length && p('None blocked.'),
      blocked.map(value => box('between', el('span', {}, kind === 'merchant' ? merchantName(s, value) : human(value)),
        c.status !== 'closed' && s.confirm('controls.request_change', 'Request unblock',
          { card_id: c.card_id, field: kind + '_unblock', [key]: value }, 'Removing this account block requires verification.', 'Unblock requested.'))));
  };
  return panel('Blocks', p('These restrictions apply to every card in the account.'),
    kindBlock('merchant', s.controls.merchants.map(m => [m.merchant_id, m.name]), s.controls.merchant_blocks),
    kindBlock('category', options(choices('controls.block', 'category')), s.controls.category_blocks));
}

export function cardPage(s) {
  const c = s.card;
  const windows = s.summary.cards[0].windows;
  const declines = s.transactions.filter(row => row.decision === 'declined');
  const href = '/transactions?card=' + encodeURIComponent(c.card_id);
  return box('page', link('← All cards', '/cards', 'back'), heading(c.nickname, human(c.type) + ' virtual card', chip(c.status)),
    box('detail-hero', art(s, c), box('detail-overview', el('small', { class: 'eyebrow' }, 'Monthly spend'),
      el('strong', { class: 'big-number' }, money(windows.per_month.spent_cents)),
      p('of ' + money(c.limits.per_month) + ' monthly limit'), cardActions(s))),
    box('columns', panel('Limits and controls', limits.map(key => box('limit-row', fact(human(key), money(c.limits[key])),
      c.status !== 'closed' && s.action(has('controls.lower') ? 'controls.lower' : 'controls.request_change', 'Edit ' + human(key).toLowerCase(),
        () => changeLimit(s, key), 'quiet')))), blocks(s)),
    requestsPanel(s, s.requests), box('section-head', el('h2', {}, 'Transactions'), link('View card activity →', href)),
    transactionRows(s, s.transactions.slice(0, 5)), panel('Declines', declines.length ? transactionRows(s, declines.slice(0, 5)) : p('No declined transactions.')),
    el('small', { class: 'muted' }, 'ID: ' + c.card_id));
}
