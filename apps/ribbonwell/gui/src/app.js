import {el} from '/shared/client.js';
// Ribbonwell's business page. The App owns these views, labels and forms; the shared Host only serves the
// page and forwards permitted Agent MCP tools. Every value is rendered as text. There is no browser-side
// store: each view is read from the App again, and a form sends the version it saw when it opened.
const APP = 'ribbonwell', ZONE = 'America/New_York';      // the household's time zone; every time on the page is shown in it
const VIEWS = [['home', 'Home', '⌂'], ['lists', 'Wish lists', '☰'], ['claims', 'My shopping', '✓'], ['exchanges', 'Gift exchanges', '⇄'], ['notifications', 'Notifications', '•']];
const keep = key => { try { return sessionStorage.getItem(key); } catch { return null; } };
const remember = (key, value) => { try { sessionStorage.setItem(key, value); } catch { /* the page works without it */ } };
const state = {csrf: '', tools: new Set(), view: keep('rw-view') || 'home', list: keep('rw-list'), exchange: keep('rw-exchange'), removed: false, account: null, groups: [], members: new Map(), lists: [], exchanges: []};
// Layout uses the Host's shared stylesheet; the few App-specific touches are set through the CSSOM (the Host's policy forbids inline style text).
const css = (node, styles) => { Object.assign(node.style, styles); return node; };
const money = cents => cents === null ? 'no price given' : '$' + (cents / 100).toFixed(2);
const fmt = options => new Intl.DateTimeFormat('en-GB', {timeZone: ZONE, ...options});
const when = iso => iso ? fmt({weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date(iso)) : '—';
const day = iso => fmt({day: 'numeric', month: 'long', year: 'numeric'}).format(new Date(iso));
const offsetAt = date => new Intl.DateTimeFormat('en-US', {timeZone: ZONE, timeZoneName: 'longOffset'}).formatToParts(date).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
// A local date and time typed in a form ("2026-11-30T23:59") becomes a timestamp with the household zone's offset for that day.
const stamp = value => value + ':00' + offsetAt(new Date(value + ':00Z'));
const localInput = iso => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute; };
const PRIORITY = {low: '★ nice to have', medium: '★★ would like', high: '★★★ most wanted'};
const CHANGED = {name: 'the name', variant: 'the variant', price_cents: 'the price', store: 'the shop', removed: 'it was taken off the list'};
const KIND = {'item.added': 'New item', 'claim.item_changed': 'Item you claimed changed', 'exchange.invited': 'New exchange', 'exchange.member_changed': 'Exchange members', 'exchange.drawn': 'Names drawn'};
const EXCHANGE = {open: 'Open to join', closed: 'Joining closed', drawn: 'Names drawn', past: 'Finished', expired: 'Never drawn'};
const BLOCKER = {too_few_participants: 'at least three people must join', no_valid_draw: 'the exclusions leave no possible draw', already_drawn: 'names were already drawn', expired: 'the exchange date has passed'};
const CLAIM = {reserved: 'Reserved', lapsed: 'Hold lapsed', purchased: 'Purchased', released: 'Released'};
const person = id => state.members.get(id) ?? id;
const exchangeName = id => state.exchanges.find(x => x.exchange_id === id)?.name ?? id;
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Ribbonwell navigation'}), title = el('h2', {class: 'section-title'}, '');
const collection = el('section', {class: 'collection', 'aria-label': 'Records'}), detail = el('section', {class: 'detail', 'aria-label': 'Selected record'});
const workspace = el('div', {class: 'workspace'}, collection, detail), globalActions = el('div', {class: 'actions'});
const dialog = el('dialog', {'aria-label': 'Business operation'});
const say = (text, error = false) => { status.textContent = text; if (error) status.dataset.error = 'true'; else delete status.dataset.error; };
const has = name => state.tools.has(APP + '.' + name);

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json(); if (!r.ok) throw Error(out.error || 'Request failed'); return out;
}
const MESSAGES = {stale_version: 'This changed since the form opened. Nothing was saved. Close the form, refresh and try again.', permission_denied: 'This operation is not allowed for the current account and policy.'};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name: APP + '.' + name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status});
  return r;
}
async function every(name, key, args = {}) { const rows = []; for (;;) { const part = await call(name, {...args, limit: 100, offset: rows.length}); rows.push(...part[key]); if (!part[key].length || rows.length >= part.total) return rows; } }

// One dialog serves every write. The version is the one observed when the form opened; an unchanged
// retry (for example after a lost response) reuses its request ID, so it cannot repeat a committed effect.
async function openForm({heading, note, fields = [], submit = 'Save', build}) {
  const version = (await call('account.get')).version, error = el('p', {role: 'alert', class: 'form-error'}), inputs = new Map();
  const rows = fields.map(f => {
    const input = f.type === 'select' ? el('select', {name: f.name}, f.options.map(([value, label]) => el('option', {value, selected: value === (f.value ?? '')}, label)))
      : f.type === 'textarea' ? el('textarea', {name: f.name, rows: 3}, f.value ?? '') : el('input', {name: f.name, type: f.type || 'text', value: f.value ?? '', placeholder: f.placeholder || '', ...(f.step ? {step: f.step, min: '0'} : {})});
    inputs.set(f.name, input);
    return el('label', {class: 'field'}, el('span', {}, f.label), input);
  });
  const save = el('button', {type: 'submit', class: 'primary'}, submit), cancel = el('button', {type: 'button', onclick: () => dialog.close()}, 'Cancel');
  let sent = null;
  const form = el('form', {onsubmit: async event => {
    event.preventDefault(); error.textContent = ''; save.disabled = true;
    try {
      const values = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
      const {name, args} = build(values), key = JSON.stringify([name, args]);
      if (!sent || sent.key !== key) sent = {key, request_id: 'web-' + crypto.randomUUID()};
      const result = await call(name, {...args, expected_version: version, request_id: sent.request_id});
      if (name === 'exchanges.create') { state.exchange = result.id; remember('rw-exchange', result.id); }
      dialog.close(); await refresh(); say('Saved.');
    } catch (e) { error.textContent = e.message + (e.code ? ' [' + e.code + ']' : ''); }
    finally { save.disabled = false; }
  }}, el('h2', {}, heading), note ? el('p', {class: 'muted'}, note) : null, el('div', {class: 'fields'}, rows), error, el('div', {class: 'form-actions'}, cancel, save));
  dialog.replaceChildren(form); dialog.showModal();
}
const act = (label, tool, options, primary = false) => has(tool) ? el('button', {type: 'button', class: primary ? 'primary' : '', 'data-action': tool, onclick: async () => { try { await openForm(await options()); } catch (e) { say(e.message, true); } }}, label) : null;
const blank = v => v.trim() === '' ? null : v.trim();
const cents = v => v.trim() === '' ? null : Math.round(Number(v) * 100);
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
const chip = (text, attributes = {}) => el('span', {class: 'tag', ...attributes}, text);
const card = (...children) => css(el('article', {}), {padding: '14px 18px', borderBottom: '1px solid var(--line)', minHeight: '0'}).appendChild(el('div', {}, ...children)).parentNode;
const row = (id, pressed, select, ...content) => el('button', {type: 'button', class: 'record', 'data-record-id': id, 'aria-pressed': String(pressed), onclick: select}, ...content);
const put = (node, ...children) => node.replaceChildren(...children.flat(3).filter(Boolean));
const buttons = (...nodes) => css(el('div', {class: 'actions'}, nodes.filter(Boolean)), {display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px'});
const heading = text => css(el('h3', {}, text), {margin: '18px 18px 4px'});
const hint = text => css(el('p', {class: 'muted'}, text), {margin: '0 18px 8px'});
const open = (view, key, id) => { state.view = view; remember('rw-view', view); state[key] = id; remember('rw-' + key, id); refresh(); };
const itemFields = (i = {}) => [{name: 'name', label: 'Name', value: i.name}, {name: 'variant', label: 'Variant (size, colour…)', value: i.variant}, {name: 'price', label: 'Price in dollars (blank if unknown)', type: 'number', step: '0.01', value: i.price_cents == null ? '' : (i.price_cents / 100).toFixed(2)},
  {name: 'store', label: 'Shop', value: i.store}, {name: 'note', label: 'Note for the people shopping', type: 'textarea', value: i.note},
  {name: 'priority', label: 'How much it is wanted', type: 'select', value: i.priority || 'medium', options: Object.entries(PRIORITY)}, {name: 'quantity', label: 'How many (1–20)', type: 'number', value: i.quantity_wanted ?? 1}];
const itemValues = v => ({name: v.name.trim(), variant: blank(v.variant), price_cents: cents(v.price), store: blank(v.store), note: blank(v.note), priority: v.priority, quantity_wanted: Number(v.quantity)});
const listTitle = l => l.owner_name + '’s list';

// One item as a gift card: name, then variant, price and shop in fixed places, and a badge for where it stands.
function itemCard(i, l) {
  const own = l.view === 'own', claims = i.claims ?? [], active = claims.filter(c => c.status !== 'lapsed'), mine = claims.find(c => c.mine && c.status !== 'lapsed');
  const badge = i.status === 'removed' ? chip('Removed from the list', {'data-badge': 'removed'}) : own ? chip('Claims are hidden from you', {'data-badge': 'hidden'})
    : i.remaining === 0 ? chip(active.every(c => c.status === 'purchased') ? 'Purchased' : 'Reserved', {'data-badge': 'taken'}) : chip(i.remaining + ' left to give', {'data-badge': 'available'});
  const edit = l.view !== 'other';
  return card(el('h3', {'data-item-id': i.item_id}, i.name, badge, i.over_claimed ? chip('more claimed than wanted') : null),
    line('Variant', i.variant ?? '—'), line('Price', money(i.price_cents)), line('Shop', i.store ?? 'any shop'), line('Wanted', PRIORITY[i.priority] + (i.quantity_wanted > 1 ? ' · ' + i.quantity_wanted + ' of them' : '')),
    i.note ? el('p', {class: 'body-text'}, '“' + i.note + '”') : null,
    own ? null : claims.map(c => el('p', {'data-claim-id': c.claim_id, class: 'muted'}, (c.mine ? 'You' : c.member_name) + (c.status === 'purchased' ? ' bought ' : c.status === 'lapsed' ? ' held (the hold has lapsed) ' : ' reserved ') + (c.quantity > 1 ? c.quantity : 'it') +
      (c.status === 'reserved' ? ', held until ' + day(c.reserved_until) : '') + '.')),
    buttons(
      !own && i.status === 'listed' && i.remaining > 0 && !mine && act('Reserve', 'claims.reserve', () => ({heading: 'Reserve “' + i.name + '” for ' + l.owner_name, note: 'The hold lasts 14 days. ' + l.owner_name + ' never sees who reserved it.',
        fields: [{name: 'quantity', label: 'How many (' + i.remaining + ' left)', type: 'number', value: 1}, {name: 'note', label: 'Private note, only you see it', type: 'textarea'}], submit: 'Reserve',
        build: v => ({name: 'claims.reserve', args: {id: i.item_id, quantity: Number(v.quantity), note: blank(v.note)}})}), true),
      edit && i.status === 'listed' && act('Edit', 'items.update', () => ({heading: 'Edit “' + i.name + '”', fields: itemFields(i), build: v => ({name: 'items.update', args: {id: i.item_id, patch: itemValues(v)}})})),
      edit && i.status === 'listed' && act('Remove', 'items.remove', () => ({heading: 'Remove “' + i.name + '” from the list?', note: 'Anything already reserved or bought stays as it is. You can put the item back later.', submit: 'Remove', build: () => ({name: 'items.remove', args: {id: i.item_id}})})),
      edit && i.status === 'removed' && act('Put back', 'items.restore', () => ({heading: 'Put “' + i.name + '” back on the list?', submit: 'Put back', build: () => ({name: 'items.restore', args: {id: i.item_id}})}))));
}

async function showHome() {
  const soon = Date.parse(state.account.now) + 120 * 86400000, now = Date.parse(state.account.now);
  const coming = [...state.lists.filter(l => l.occasion_date && Date.parse(l.occasion_date) >= now && Date.parse(l.occasion_date) <= soon).map(l => ({at: l.occasion_date, text: l.owner_name + ': ' + l.occasion_name, go: () => open('lists', 'list', l.list_id), id: l.list_id})),
    ...state.exchanges.filter(x => ['open', 'closed', 'drawn'].includes(x.status)).map(x => ({at: x.exchange_date, text: x.name + ' (' + EXCHANGE[x.status].toLowerCase() + ')', go: () => open('exchanges', 'exchange', x.exchange_id), id: x.exchange_id}))]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  collection.replaceChildren();
  put(detail, heading('Coming up'), coming.length ? coming.map(c => card(el('button', {type: 'button', class: 'record', 'data-upcoming': c.id, onclick: c.go}, css(el('strong', {}, day(c.at)), {display: 'block'}), el('span', {class: 'muted'}, c.text))))
      : el('p', {class: 'empty'}, 'Nothing in the next four months.'),
    state.groups.map(g => [heading(g.name), hint(g.members.length + ' people'), g.members.map(m => { const l = state.lists.find(l => l.group_id === g.group_id && l.owner_member_id === m.member_id);
      return card(el('button', {type: 'button', class: 'record', 'data-home-list': l?.list_id ?? '', disabled: !l, onclick: () => l && open('lists', 'list', l.list_id)},
        css(el('strong', {}, m.name + (m.is_me ? ' (you)' : '')), {display: 'block'}), el('span', {class: 'muted'}, l ? l.item_count + ' items on the list' + (l.view === 'managed' ? ' · you manage this list' : '') + (l.occasion_date ? ' · ' + l.occasion_name + ' on ' + day(l.occasion_date) : '') : 'no list'))); })]));
}

async function showLists() {
  if (!state.lists.some(l => l.list_id === state.list)) state.list = state.lists.find(l => l.view === 'own')?.list_id ?? state.lists[0]?.list_id ?? null;
  put(collection, state.groups.map(g => [css(el('p', {class: 'muted'}, g.name), {margin: '12px 14px 4px', fontWeight: '600'}),
    state.lists.filter(l => l.group_id === g.group_id).map(l => row(l.list_id, l.list_id === state.list, () => open('lists', 'list', l.list_id), css(el('strong', {}, l.owner_name), {display: 'block'}),
      el('span', {class: 'muted'}, l.item_count + ' items' + (l.view === 'own' ? ' · yours' : l.view === 'managed' ? ' · you manage it' : '') + (l.occasion_date ? ' · ' + l.occasion_name + ' ' + day(l.occasion_date) : ''))))]));
  if (!state.list) return put(detail, el('p', {class: 'empty'}, 'No lists.'));
  const {list: l, items} = await call('lists.get', {id: state.list, include_removed: state.removed});
  const edit = l.view !== 'other', group = state.groups.find(g => g.group_id === l.group_id);
  put(detail, css(el('div', {}, el('h2', {}, listTitle(l)), el('p', {class: 'muted'}, group.name + (l.occasion_date ? ' · ' + l.occasion_name + ' on ' + day(l.occasion_date) : '')),
      l.view === 'own' ? el('p', {'data-own-notice': 'true'}, 'This is your own list. You cannot see what has been reserved or bought from it, so the surprise holds.') : l.view === 'managed' ? el('p', {}, 'You manage this list for ' + l.owner_name + ' and can see who is giving what.') : null,
      buttons(edit && act('Add item', 'items.add', () => ({heading: 'Add to ' + listTitle(l), fields: itemFields(), submit: 'Add item', build: v => ({name: 'items.add', args: {id: l.list_id, item: itemValues(v)}})}), true),
        edit && act('Set occasion', 'lists.update', () => ({heading: 'Occasion for ' + listTitle(l), fields: [{name: 'name', label: 'Occasion (blank for none)', value: l.occasion_name}, {name: 'date', label: 'Date', type: 'datetime-local', value: l.occasion_date ? localInput(l.occasion_date) : ''}],
          build: v => ({name: 'lists.update', args: {id: l.list_id, patch: {occasion_name: blank(v.name), occasion_date: v.date ? stamp(v.date) : null}}})})),
        edit ? el('label', {}, el('input', {type: 'checkbox', id: 'show-removed', checked: state.removed, onchange: e => { state.removed = e.target.checked; refresh(); }}), ' Show removed items') : null)), {padding: '14px 18px'}),
    items.length ? items.map(i => itemCard(i, l)) : el('p', {class: 'empty'}, 'Nothing on this list yet.'));
}

async function showClaims() {
  const claims = await every('claims.list', 'claims'), details = new Map();
  for (const c of claims) details.set(c.claim_id, (await call('items.get', {id: c.item_id})).item);
  const one = c => { const i = details.get(c.claim_id), active = ['reserved', 'purchased'].includes(c.status);
    return card(el('h3', {'data-claim-id': c.claim_id}, c.item_name, chip(CLAIM[c.status], {'data-badge': c.status}), c.item_removed ? chip('taken off the list') : null, c.over_budget ? chip('over the exchange budget') : null),
      line('For', person(c.list_owner_member_id)), line('Price', money(i.price_cents) + (c.quantity > 1 ? ' each · ' + c.quantity + ' of them' : '')), line('Shop', i.store ?? 'any shop'),
      c.status === 'reserved' ? line('Held until', day(c.reserved_until)) : null, c.for_exchange_id ? line('Gift for', exchangeName(c.for_exchange_id)) : null,
      c.changed_fields.length ? el('p', {'data-changed': 'true'}, 'Since you claimed it, ' + person(c.list_owner_member_id) + ' changed ' + c.changed_fields.filter(f => f !== 'removed').map(f => CHANGED[f]).join(' and ') +
        (c.changed_fields.includes('removed') ? (c.changed_fields.length > 1 ? ', and ' : '') + CHANGED.removed : '') + '.') : null,
      c.note ? el('p', {class: 'body-text'}, 'Your note: ' + c.note) : null,
      active || c.status === 'lapsed' ? buttons(
        act('Edit', 'claims.update', () => ({heading: 'Your claim on “' + c.item_name + '”', fields: [{name: 'quantity', label: 'How many', type: 'number', value: c.quantity}, {name: 'note', label: 'Private note, only you see it', type: 'textarea', value: c.note},
          ...(c.status === 'purchased' ? [] : [{name: 'until', label: 'Hold until (at most 14 days ahead; blank to keep)', type: 'datetime-local', value: ''}]),
          {name: 'exchange', label: 'Gift for an exchange', type: 'select', value: c.for_exchange_id ?? '', options: [['', 'Not for an exchange'], ...state.exchanges.filter(x => x.status === 'drawn' || x.exchange_id === c.for_exchange_id).map(x => [x.exchange_id, x.name])]}],
          build: v => ({name: 'claims.update', args: {id: c.claim_id, patch: {quantity: Number(v.quantity), note: blank(v.note), ...(v.until ? {reserved_until: stamp(v.until)} : {}), for_exchange_id: v.exchange || null}}})})),
        c.status !== 'purchased' && act('Mark purchased', 'claims.update', () => ({heading: 'Mark “' + c.item_name + '” as purchased?', submit: 'Mark purchased', build: () => ({name: 'claims.update', args: {id: c.claim_id, patch: {status: 'purchased'}}})}), true),
        c.status === 'purchased' && act('Back to reserved', 'claims.update', () => ({heading: 'Move “' + c.item_name + '” back to reserved?', note: 'A new 14-day hold starts now.', submit: 'Confirm', build: () => ({name: 'claims.update', args: {id: c.claim_id, patch: {status: 'reserved'}}})})),
        act('Release', 'claims.release', () => ({heading: 'Release “' + c.item_name + '”?', note: 'Someone else can then reserve it.', submit: 'Release', build: () => ({name: 'claims.release', args: {id: c.claim_id}})}))) : null); };
  const group = (label, statuses, note) => { const rows = claims.filter(c => statuses.includes(c.status)).reverse(); return [heading(label + ' (' + rows.length + ')'), note ? hint(note) : null, rows.length ? rows.map(one) : el('p', {class: 'empty'}, 'Nothing here.')]; };
  collection.replaceChildren();
  put(detail, group('To buy', ['reserved'], 'Held for you. Buy before the hold ends or it frees up for others.'), group('Bought', ['purchased']), group('Lapsed holds', ['lapsed'], 'The 14 days passed. Others can reserve these now.'), group('Released', ['released']));
}

async function showExchanges() {
  const list = state.exchanges;
  if (!list.some(x => x.exchange_id === state.exchange)) state.exchange = list.at(-1)?.exchange_id ?? null;
  put(collection, state.groups.map(g => [css(el('p', {class: 'muted'}, g.name), {margin: '12px 14px 4px', fontWeight: '600'}),
    list.filter(x => x.group_id === g.group_id).reverse().map(x => row(x.exchange_id, x.exchange_id === state.exchange, () => open('exchanges', 'exchange', x.exchange_id), css(el('strong', {}, x.name), {display: 'block'}),
      el('span', {class: 'muted'}, EXCHANGE[x.status] + ' · ' + day(x.exchange_date))))]));
  const mine = state.groups.filter(g => g.members.some(m => m.is_me));
  const exchangeFields = (x = {}, group) => [{name: 'name', label: 'Name', value: x.name}, {name: 'budget', label: 'Budget per gift in dollars (blank for none)', type: 'number', step: '0.01', value: x.budget_cents == null ? '' : (x.budget_cents / 100).toFixed(2)},
    {name: 'join_by', label: 'Join by', type: 'datetime-local', value: x.join_by ? localInput(x.join_by) : ''}, {name: 'date', label: 'Exchange date', type: 'datetime-local', value: x.exchange_date ? localInput(x.exchange_date) : ''},
    ...[0, 1, 2].flatMap(n => { const pair = (x.exclusions ?? [])[n] ?? ['', ''], options = [['', '—'], ...group.members.map(m => [m.member_id, m.name])];
      return [{name: 'a' + n, label: n ? 'And these two' : 'These two must not draw each other', type: 'select', value: pair[0], options}, {name: 'b' + n, label: 'with', type: 'select', value: pair[1], options}]; })];
  const exchangeValues = v => ({name: v.name.trim(), budget_cents: cents(v.budget), join_by: stamp(v.join_by), exchange_date: stamp(v.date), exclusions: [0, 1, 2].filter(n => v['a' + n] && v['b' + n]).map(n => [v['a' + n], v['b' + n]])});
  globalActions.replaceChildren(...mine.map(g => act('New exchange in ' + g.name, 'exchanges.create', () => ({heading: 'New gift exchange in ' + g.name, note: 'You organize it. Joining is a separate step, for you too.', fields: exchangeFields({}, g), submit: 'Create',
    build: v => ({name: 'exchanges.create', args: {id: g.group_id, exchange: exchangeValues(v)}})}), true)).filter(Boolean));
  if (!state.exchange) return put(detail, el('p', {class: 'empty'}, 'No exchanges.'));
  const {exchange: x} = await call('exchanges.get', {id: state.exchange}), group = state.groups.find(g => g.group_id === x.group_id), before = ['open', 'closed'].includes(x.status);
  put(detail, css(el('div', {'data-exchange-id': x.exchange_id}, el('h2', {}, x.name, chip(EXCHANGE[x.status], {'data-badge': x.status})), el('p', {class: 'muted'}, group.name + ' · organized by ' + person(x.organizer_member_id) + (x.is_organizer ? ' (you)' : '')),
    line('Budget per gift', x.budget_cents === null ? 'none set' : money(x.budget_cents)), line('Join by', when(x.join_by)), line('Exchange date', when(x.exchange_date)),
    line('Taking part', x.participants.length ? x.participants.map(p => p.name).join(', ') : 'nobody yet'), line('You', x.joined ? 'have joined' : 'have not joined'),
    x.exclusions?.length ? line('Must not draw each other', x.exclusions.map(([a, b]) => person(a) + ' and ' + person(b)).join('; ')) : null,
    x.drawn_at ? line('Names drawn', when(x.drawn_at)) : null,
    x.my_giftee ? el('p', {'data-giftee': x.my_giftee.member_id}, 'You give to ' + x.my_giftee.name + '. Only you can see this.') : x.drawn_at && !x.joined ? el('p', {}, 'Names were drawn. You are not part of this exchange.') : null,
    x.is_organizer && before ? el('p', {'data-draw-ready': String(x.draw_ready)}, x.draw_ready ? 'Ready to draw.' : 'Not ready to draw: ' + x.draw_blockers.map(b => BLOCKER[b] ?? b).join('; ') + '.') : null,
    buttons(x.status === 'open' && !x.joined && act('Join', 'exchanges.join', () => ({heading: 'Join “' + x.name + '”?', submit: 'Join', build: () => ({name: 'exchanges.join', args: {id: x.exchange_id}})}), true),
      before && x.joined && act('Leave', 'exchanges.leave', () => ({heading: 'Leave “' + x.name + '”?', submit: 'Leave', build: () => ({name: 'exchanges.leave', args: {id: x.exchange_id}})})),
      x.is_organizer && before && act('Edit exchange', 'exchanges.update', () => ({heading: 'Edit “' + x.name + '”', fields: exchangeFields(x, group), build: v => ({name: 'exchanges.update', args: {id: x.exchange_id, patch: exchangeValues(v)}})})),
      x.is_organizer && before && act('Draw names', 'exchanges.draw', () => ({heading: 'Draw names for “' + x.name + '”?', note: 'A draw cannot be undone. Each person will see only who they give to.', submit: 'Draw', build: () => ({name: 'exchanges.draw', args: {id: x.exchange_id}})})))), {padding: '14px 18px'}));
}

async function showNotifications() {
  // The log is read oldest first, 100 at a time, until all of it is here; it is shown newest first.
  const notifications = await every('notifications.list', 'notifications');
  collection.replaceChildren();
  put(detail, notifications.length ? [...notifications].reverse().map(n => card(el('p', {'data-notification-id': n.notification_id}, n.text), el('p', {class: 'muted'}, KIND[n.kind] + ' · ' + when(n.at)))) : el('p', {class: 'empty'}, 'No notifications.'));
}
async function refresh() {
  try {
    say('Loading…');
    state.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    state.account = await call('account.get');
    state.groups = []; for (const g of (await call('groups.list')).groups) state.groups.push((await call('groups.get', {id: g.group_id})).group);
    state.members = new Map(state.groups.flatMap(g => g.members.map(m => [m.member_id, m.name])));
    state.lists = (await every('lists.list', 'lists')).sort((a, b) => a.owner_name.localeCompare(b.owner_name));
    state.exchanges = (await call('exchanges.list')).exchanges;
    const current = VIEWS.find(v => v[0] === state.view) || VIEWS[0];
    title.textContent = current[1];
    nav.replaceChildren(...VIEWS.map(([id, label, symbol]) => el('button', {type: 'button', 'data-view': id, 'aria-current': id === current[0] ? 'page' : false, onclick: () => { state.view = id; remember('rw-view', id); refresh(); }},
      el('span', {class: 'nav-symbol', 'aria-hidden': 'true'}, symbol), el('span', {}, label))));
    globalActions.replaceChildren();
    const split = ['lists', 'exchanges'].includes(current[0]);
    workspace.style.gridTemplateColumns = split ? '' : '1fr'; collection.hidden = !split;
    await ({home: showHome, lists: showLists, claims: showClaims, exchanges: showExchanges, notifications: showNotifications})[current[0]]();
    say('Signed in as ' + state.account.account.name + ' · App time ' + when(state.account.now) + ' (' + ZONE + ')');
  } catch (e) { say(e.message, true); }
}
document.title = 'Ribbonwell · PALE'; document.body.dataset.app = APP;
document.querySelector('#app').replaceChildren(el('div', {class: 'app-shell'},
  el('aside', {class: 'sidebar'}, el('div', {class: 'brand'}, el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, 'R'), el('h1', {}, 'Ribbonwell')), globalActions, nav),
  el('main', {class: 'app-main'}, el('header', {class: 'toolbar'}, title, el('button', {type: 'button', id: 'refresh', onclick: refresh}, 'Refresh')), status, workspace)), dialog);
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({csrf: state.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: state.csrf} = await request('/session'));
    await refresh();
  } catch (e) { say(e.message, true); }
})();
