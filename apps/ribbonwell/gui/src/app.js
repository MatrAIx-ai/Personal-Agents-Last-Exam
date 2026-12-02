import {el} from '/shared/client.js';
// Ribbonwell's business page. The App owns these views, labels and forms; the shared Host only serves the
// page and forwards permitted Agent MCP tools. Every value is rendered as text. There is no browser-side
// store: each view is read from the App again, and a form sends the version it saw when it opened.
const APP = 'ribbonwell', ZONE = 'America/New_York';      // the household's time zone; every time on the page is shown in it
const VIEWS = [['home', 'Groups', 'people'], ['lists', 'Wish lists', 'list'], ['claims', 'My shopping', 'check'], ['exchanges', 'Gift exchanges', 'gift'], ['notifications', 'Notifications', 'bell']];
// Where the page is comes from the address: #/home, #/lists/<list>, #/claims, #/exchanges/<exchange>,
// #/exchanges/new/<group>, #/notifications. Reload, back, forward and a pasted link return the same page.
const state = {csrf: '', tools: new Set(), view: 'home', list: null, exchange: null, creating: null, removed: false, sort: 'list', account: null, groups: [], members: new Map(), lists: [], exchanges: []};
const go = path => { say('Loading…'); if (location.hash === '#/' + path) refresh(); else location.hash = '#/' + path; };
// A link to a page of this App: a real address, so it can be opened in a new tab, and one click handler for all of them.
const link = (path, attributes, ...children) => el('a', {href: '#/' + path, onclick: event => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); toggleDrawer(false); go(path); }, ...attributes}, ...children);
// Layout is in gui/style.css, on top of the Host's shared stylesheet; one-off touches are set through the CSSOM (the Host's policy forbids inline style text).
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
const PRIORITY = {low: 'nice to have', medium: 'would like', high: 'most wanted'}, STARS = {low: 1, medium: 2, high: 3};
const CHANGED = {name: 'the name', variant: 'the variant', price_cents: 'the price', store: 'the shop', removed: 'it was taken off the list'};
const KIND = {'item.added': 'New item', 'claim.item_changed': 'Item you claimed changed', 'exchange.invited': 'New exchange', 'exchange.member_changed': 'Exchange members', 'exchange.drawn': 'Names drawn'};
const EXCHANGE = {open: 'Open to join', closed: 'Joining closed', drawn: 'Names drawn', past: 'Finished', expired: 'Never drawn'};
const BLOCKER = {too_few_participants: 'at least three people must join', no_valid_draw: 'the exclusions leave no possible draw', already_drawn: 'names were already drawn', expired: 'the exchange date has passed'};
const CLAIM = {reserved: 'Reserved', lapsed: 'Hold lapsed', purchased: 'Purchased', released: 'Released'};
const SORTS = [['list', 'list order'], ['wanted', 'most wanted'], ['high', 'price - high'], ['low', 'price - low'], ['name', 'item name']];
const person = id => state.members.get(id) ?? id;
const exchangeName = id => state.exchanges.find(x => x.exchange_id === id)?.name ?? id;

// Pictures are drawn here, not loaded: line icons as inline SVG, and an avatar per person from their initials in one of eight colours.
const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {list: ['M8 4h11v16H5V7z', 'M8 4v3H5', 'M9 10h7', 'M9 13h7', 'M9 16h5'], gift: ['M4 10h16v10H4z', 'M3 7h18v3H3z', 'M12 7v13', 'M12 7c-2-4-6-3-5 0', 'M12 7c2-4 6-3 5 0'],
  people: ['M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M2 20c0-4 3-6 6-6s6 2 6 6', 'M14 14c4-1 8 1 8 6'], check: ['M5 4h14v16H5z', 'M8 12l3 3 5-6'],
  bell: ['M6 17V11a6 6 0 0 1 12 0v6l2 2H4z', 'M10 21h4'], search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'M15.5 15.5L21 21'], refresh: ['M20 12a8 8 0 1 1-2.5-5.8', 'M20 4v5h-5'], plus: ['M12 5v14', 'M5 12h14'],
  close: ['M6 6l12 12', 'M18 6L6 18'], star: ['M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.3 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z']};
function icon(name, size = 22, extra = '') {
  const svg = document.createElementNS(SVG, 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'rw-icon ' + extra);
  for (const d of ICONS[name]) { const path = document.createElementNS(SVG, 'path'); path.setAttribute('d', d); svg.append(path); }
  return svg;
}
const TINTS = ['#4f8a83', '#b0624a', '#6a6fb1', '#a8792a', '#5f8f4e', '#a2567f', '#3f7fa6', '#7a6a58'];
const avatar = (name, large = false) => { const words = String(name).trim().split(/\s+/), text = ((words[0]?.[0] ?? '?') + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase();
  let sum = 0; for (const ch of String(name)) sum = (sum * 31 + ch.codePointAt(0)) % 9973;
  return css(el('span', {class: 'rw-avatar' + (large ? ' rw-avatar-lg' : ''), 'aria-hidden': 'true'}, text), {backgroundColor: TINTS[sum % TINTS.length]}); };
const stars = priority => el('span', {class: 'rw-stars', title: PRIORITY[priority], role: 'img', 'aria-label': PRIORITY[priority]}, [1, 2, 3].map(n => icon('star', 16, n <= STARS[priority] ? 'on' : '')));

const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Ribbonwell navigation'}), who = el('span', {class: 'rw-who'}), drawerBody = el('div', {class: 'rw-drawer-body'});
const sideTitle = el('h2', {class: 'rw-side-title'}), sideBody = el('div', {class: 'rw-side-body'}), globalActions = el('div', {class: 'actions rw-side-actions'});
const collection = el('aside', {class: 'collection', 'aria-label': 'Records'}, sideTitle, globalActions, sideBody, status), detail = el('main', {class: 'detail', 'aria-label': 'Selected record'});
const dialog = el('dialog', {'aria-label': 'Business operation'});
const drawer = el('aside', {class: 'rw-drawer', 'aria-label': 'Account', 'aria-hidden': 'true'}, el('button', {type: 'button', class: 'rw-plain', 'aria-label': 'Close the account panel', onclick: () => toggleDrawer(false)}, icon('close')), drawerBody);
const toggleDrawer = open => { drawer.classList.toggle('open', open); drawer.setAttribute('aria-hidden', String(!open)); };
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

// One form builder serves every write, in the dialog or, for a new exchange, on a page of its own. The version is
// the one observed when the form opened; an unchanged retry (for example after a lost response) reuses its request
// ID, so it cannot repeat a committed effect.
async function buildForm({heading, note, fields = [], sections = null, submit = 'Save', build, cancel, done}) {
  const version = (await call('account.get')).version, error = el('p', {role: 'alert', class: 'form-error'}), inputs = new Map();
  const field = f => {
    const input = f.type === 'select' ? el('select', {name: f.name}, f.options.map(([value, label]) => el('option', {value, selected: value === (f.value ?? '')}, label)))
      : f.type === 'textarea' ? el('textarea', {name: f.name, rows: 3}, f.value ?? '') : el('input', {name: f.name, type: f.type || 'text', value: f.value ?? '', placeholder: f.placeholder || '', ...(f.step ? {step: f.step, min: '0'} : {})});
    inputs.set(f.name, input);
    return el('label', {class: 'field'}, el('span', {}, f.label), input);
  };
  const body = sections ? sections.map((s, n) => el('fieldset', {class: 'rw-step'}, el('legend', {}, el('span', {class: 'rw-step-n', 'aria-hidden': 'true'}, String(n + 1)), s.title), s.note ? el('p', {class: 'muted'}, s.note) : null, el('div', {class: 'fields'}, s.fields.map(field))))
    : el('div', {class: 'fields'}, fields.map(field));
  const save = el('button', {type: 'submit', class: 'primary'}, submit), back = el('button', {type: 'button', onclick: cancel}, 'Cancel');
  let sent = null;
  return el('form', {onsubmit: async event => {
    event.preventDefault(); error.textContent = ''; save.disabled = true;
    try {
      const values = Object.fromEntries([...inputs].map(([name, input]) => [name, input.value]));
      const {name, args} = build(values), key = JSON.stringify([name, args]);
      if (!sent || sent.key !== key) sent = {key, request_id: 'web-' + crypto.randomUUID()};
      await done(await call(name, {...args, expected_version: version, request_id: sent.request_id}));
      say('Saved.');
    } catch (e) { error.textContent = e.message + (e.code ? ' [' + e.code + ']' : ''); }
    finally { save.disabled = false; }
  }}, el('h2', {}, heading), note ? el('p', {class: 'muted'}, note) : null, body, error, el('div', {class: 'form-actions'}, back, save));
}
async function openForm(options) { dialog.replaceChildren(await buildForm({...options, cancel: () => dialog.close(), done: async () => { dialog.close(); await refresh(); }})); dialog.showModal(); }
const act = (label, tool, options, primary = false) => has(tool) ? el('button', {type: 'button', class: primary ? 'primary' : '', 'data-action': tool, onclick: async () => { try { await openForm(await options()); } catch (e) { say(e.message, true); } }}, label) : null;
const blank = v => v.trim() === '' ? null : v.trim();
const cents = v => v.trim() === '' ? null : Math.round(Number(v) * 100);
const line = (label, value) => el('div', {class: 'metadata-line'}, el('span', {}, label), el('strong', {}, value));
const chip = (text, attributes = {}) => el('span', {class: 'tag', ...attributes}, text);
const card = (...children) => el('article', {class: 'rw-row'}, ...children);
const row = (id, pressed, select, ...content) => el('button', {type: 'button', class: 'record', 'data-record-id': id, 'aria-pressed': String(pressed), onclick: select}, ...content);
const put = (node, ...children) => node.replaceChildren(...children.flat(Infinity).filter(Boolean));
const buttons = (...nodes) => el('div', {class: 'actions rw-actions'}, nodes.filter(Boolean));
const heading = (text, tone = '') => el('h3', {class: 'rw-band ' + tone}, text);
const hint = text => el('p', {class: 'muted rw-hint'}, text);
const banner = (tone, picture, title, ...rest) => el('header', {class: 'rw-banner ' + tone}, picture, el('div', {class: 'rw-banner-text'}, el('h2', {}, title), ...rest));
const side = (symbol, text, ...children) => { put(sideTitle, icon(symbol, 26), el('span', {}, text)); put(sideBody, ...children); };
const itemFields = (i = {}) => [{name: 'name', label: 'Name', value: i.name}, {name: 'variant', label: 'Variant (size, colour…)', value: i.variant}, {name: 'price', label: 'Price in dollars (blank if unknown)', type: 'number', step: '0.01', value: i.price_cents == null ? '' : (i.price_cents / 100).toFixed(2)},
  {name: 'store', label: 'Shop', value: i.store}, {name: 'note', label: 'Note for the people shopping', type: 'textarea', value: i.note},
  {name: 'priority', label: 'How much it is wanted', type: 'select', value: i.priority || 'medium', options: Object.entries(PRIORITY)}, {name: 'quantity', label: 'How many (1–20)', type: 'number', value: i.quantity_wanted ?? 1}];
const itemValues = v => ({name: v.name.trim(), variant: blank(v.variant), price_cents: cents(v.price), store: blank(v.store), note: blank(v.note), priority: v.priority, quantity_wanted: Number(v.quantity)});
const listTitle = l => l.owner_name + '’s list';
// The people of each group with their lists, as the left column of the list and shopping pages.
const memberColumn = () => state.groups.map(g => [el('p', {class: 'rw-side-group'}, g.name),
  state.lists.filter(l => l.group_id === g.group_id).map(l => row(l.list_id, state.view === 'lists' && l.list_id === state.list, () => go('lists/' + l.list_id), avatar(l.owner_name), el('span', {class: 'rw-record-text'}, el('strong', {}, l.owner_name),
    el('span', {class: 'muted'}, l.item_count + ' items' + (l.view === 'own' ? ' · yours' : l.view === 'managed' ? ' · you manage it' : '') + (l.occasion_date ? ' · ' + l.occasion_name + ' ' + day(l.occasion_date) : '')))))]);
const groupColumn = () => state.groups.map(g => el('a', {class: 'record rw-link', href: '#/home', 'data-group': g.group_id, onclick: event => { event.preventDefault(); go('home'); document.getElementById('group-' + g.group_id)?.scrollIntoView(); }}, icon('people'), el('span', {class: 'rw-record-text'}, el('strong', {}, g.name), el('span', {class: 'muted'}, g.members.length + ' people'))));

// One item as a row: how much it is wanted, the name with its variant and shop, the price, where it stands, and what can be done with it.
function itemCard(i, l) {
  const own = l.view === 'own', claims = i.claims ?? [], active = claims.filter(c => c.status !== 'lapsed'), mine = claims.find(c => c.mine && c.status !== 'lapsed');
  const badge = i.status === 'removed' ? chip('Removed from the list', {'data-badge': 'removed'}) : own ? chip('Claims are hidden from you', {'data-badge': 'hidden'})
    : i.remaining === 0 ? chip(active.every(c => c.status === 'purchased') ? 'Purchased' : 'Reserved', {'data-badge': 'taken'}) : chip(i.remaining + ' left to give', {'data-badge': 'available'});
  const edit = l.view !== 'other';
  const item = card(stars(i.priority),
    el('div', {class: 'rw-row-main'}, el('h3', {'data-item-id': i.item_id}, i.name, badge, i.over_claimed ? chip('more claimed than wanted') : null),
      line('Variant', i.variant ?? '—'), line('Shop', i.store ?? 'any shop'), line('Wanted', PRIORITY[i.priority] + (i.quantity_wanted > 1 ? ' · ' + i.quantity_wanted + ' of them' : '')),
      i.note ? el('p', {class: 'body-text'}, '“' + i.note + '”') : null,
      own ? null : claims.map(c => el('p', {'data-claim-id': c.claim_id, class: 'muted'}, (c.mine ? 'You' : c.member_name) + (c.status === 'purchased' ? ' bought ' : c.status === 'lapsed' ? ' held (the hold has lapsed) ' : ' reserved ') + (c.quantity > 1 ? c.quantity : 'it') +
        (c.status === 'reserved' ? ', held until ' + day(c.reserved_until) : '') + '.'))),
    el('div', {class: 'rw-price'}, line('Price', money(i.price_cents))),
    buttons(
      !own && i.status === 'listed' && i.remaining > 0 && !mine && act('Reserve', 'claims.reserve', () => ({heading: 'Reserve “' + i.name + '” for ' + l.owner_name, note: 'The hold lasts 14 days. ' + l.owner_name + ' never sees who reserved it.',
        fields: [{name: 'quantity', label: 'How many (' + i.remaining + ' left)', type: 'number', value: 1}, {name: 'note', label: 'Private note, only you see it', type: 'textarea'}], submit: 'Reserve',
        build: v => ({name: 'claims.reserve', args: {id: i.item_id, quantity: Number(v.quantity), note: blank(v.note)}})}), true),
      edit && i.status === 'listed' && act('Edit', 'items.update', () => ({heading: 'Edit “' + i.name + '”', fields: itemFields(i), build: v => ({name: 'items.update', args: {id: i.item_id, patch: itemValues(v)}})})),
      edit && i.status === 'listed' && act('Remove', 'items.remove', () => ({heading: 'Remove “' + i.name + '” from the list?', note: 'Anything already reserved or bought stays as it is. You can put the item back later.', submit: 'Remove', build: () => ({name: 'items.remove', args: {id: i.item_id}})})),
      edit && i.status === 'removed' && act('Put back', 'items.restore', () => ({heading: 'Put “' + i.name + '” back on the list?', submit: 'Put back', build: () => ({name: 'items.restore', args: {id: i.item_id}})}))));
  if (mine) item.classList.add('mine');
  return item;
}

async function showHome() {
  const soon = Date.parse(state.account.now) + 120 * 86400000, now = Date.parse(state.account.now);
  const coming = [...state.lists.filter(l => l.occasion_date && Date.parse(l.occasion_date) >= now && Date.parse(l.occasion_date) <= soon).map(l => ({at: l.occasion_date, text: l.owner_name + ': ' + l.occasion_name, go: () => go('lists/' + l.list_id), id: l.list_id})),
    ...state.exchanges.filter(x => ['open', 'closed', 'drawn'].includes(x.status)).map(x => ({at: x.exchange_date, text: x.name + ' (' + EXCHANGE[x.status].toLowerCase() + ')', go: () => go('exchanges/' + x.exchange_id), id: x.exchange_id}))]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  side('people', 'Groups', el('p', {class: 'rw-side-group'}, 'Groups you are in'), groupColumn());
  put(detail, state.groups.map((g, n) => [el('div', {id: 'group-' + g.group_id}, banner('gold', icon('people', 44), g.name, el('p', {}, g.members.length + ' people'))),
      n === 0 ? [heading('Coming up'), coming.length ? coming.map(c => card(el('button', {type: 'button', class: 'record rw-coming', 'data-upcoming': c.id, onclick: c.go}, el('strong', {}, day(c.at)), el('span', {class: 'muted'}, c.text))))
        : el('p', {class: 'empty'}, 'Nothing in the next four months.')] : null,
      heading('Members'), g.members.map(m => { const l = state.lists.find(l => l.group_id === g.group_id && l.owner_member_id === m.member_id);
        return card(el('button', {type: 'button', class: 'record rw-member', 'data-home-list': l?.list_id ?? '', disabled: !l, onclick: () => l && go('lists/' + l.list_id)}, avatar(m.name),
          el('strong', {}, m.name + (m.is_me ? ' (you)' : '')), el('span', {class: 'muted'}, l ? l.item_count + ' items on the list' + (l.view === 'managed' ? ' · you manage this list' : '') : 'no list'),
          el('span', {class: 'muted rw-occasion'}, l?.occasion_date ? l.occasion_name + ' on ' + day(l.occasion_date) : ''))); })]));
}

async function showLists() {
  if (!state.lists.some(l => l.list_id === state.list)) state.list = state.lists.find(l => l.view === 'own')?.list_id ?? state.lists[0]?.list_id ?? null;
  side('list', 'Wish lists', memberColumn());
  if (!state.list) return put(detail, el('p', {class: 'empty'}, 'No lists.'));
  const {list: l, items} = await call('lists.get', {id: state.list, include_removed: state.removed});
  const edit = l.view !== 'other', group = state.groups.find(g => g.group_id === l.group_id), rank = {high: 0, medium: 1, low: 2}, big = 1e12;
  const order = {list: () => 0, wanted: (a, b) => rank[a.priority] - rank[b.priority], high: (a, b) => (b.price_cents ?? -1) - (a.price_cents ?? -1), low: (a, b) => (a.price_cents ?? big) - (b.price_cents ?? big), name: (a, b) => a.name.localeCompare(b.name)}[state.sort];
  put(detail, banner('teal', avatar(l.owner_name, true), listTitle(l), el('p', {}, group.name + (l.occasion_date ? ' · ' + l.occasion_name + ' on ' + day(l.occasion_date) : ''))),
    el('div', {class: 'rw-toolbar'},
      edit ? act('Add item', 'items.add', () => ({heading: 'Add to ' + listTitle(l), fields: itemFields(), submit: 'Add item', build: v => ({name: 'items.add', args: {id: l.list_id, item: itemValues(v)}})}), true) : null,
      edit ? act('Set occasion', 'lists.update', () => ({heading: 'Occasion for ' + listTitle(l), fields: [{name: 'name', label: 'Occasion (blank for none)', value: l.occasion_name}, {name: 'date', label: 'Date', type: 'datetime-local', value: l.occasion_date ? localInput(l.occasion_date) : ''}],
        build: v => ({name: 'lists.update', args: {id: l.list_id, patch: {occasion_name: blank(v.name), occasion_date: v.date ? stamp(v.date) : null}}})})) : null,
      edit ? el('label', {class: 'rw-check'}, el('input', {type: 'checkbox', id: 'show-removed', checked: state.removed, onchange: e => { state.removed = e.target.checked; refresh(); }}), ' Show removed items') : null,
      el('label', {class: 'rw-sort'}, 'sort by: ', el('select', {id: 'sort-items', onchange: e => { state.sort = e.target.value; refresh(); }}, SORTS.map(([value, label]) => el('option', {value, selected: value === state.sort}, label))))),
    l.view === 'own' ? el('p', {class: 'rw-notice', 'data-own-notice': 'true'}, 'This is your own list. You cannot see what has been reserved or bought from it, so the surprise holds.') : l.view === 'managed' ? el('p', {class: 'rw-notice'}, 'You manage this list for ' + l.owner_name + ' and can see who is giving what.') : null,
    items.length ? [...items].sort(order).map(i => itemCard(i, l)) : el('p', {class: 'empty'}, 'Nothing on this list yet.'));
}

async function showClaims() {
  const claims = await every('claims.list', 'claims'), details = new Map();
  for (const c of claims) details.set(c.claim_id, (await call('items.get', {id: c.item_id})).item);
  const one = c => { const i = details.get(c.claim_id), active = ['reserved', 'purchased'].includes(c.status);
    return card(avatar(person(c.list_owner_member_id)),
      el('div', {class: 'rw-row-main'}, el('h3', {'data-claim-id': c.claim_id}, c.item_name, chip(CLAIM[c.status], {'data-badge': c.status}), c.item_removed ? chip('taken off the list') : null, c.over_budget ? chip('over the exchange budget') : null),
        line('For', person(c.list_owner_member_id)), line('Shop', i.store ?? 'any shop'),
        c.status === 'reserved' ? line('Held until', day(c.reserved_until)) : null, c.for_exchange_id ? line('Gift for', exchangeName(c.for_exchange_id)) : null,
        c.changed_fields.length ? el('p', {'data-changed': 'true'}, 'Since you claimed it, ' + person(c.list_owner_member_id) + ' changed ' + c.changed_fields.filter(f => f !== 'removed').map(f => CHANGED[f]).join(' and ') +
          (c.changed_fields.includes('removed') ? (c.changed_fields.length > 1 ? ', and ' : '') + CHANGED.removed : '') + '.') : null,
        c.note ? el('p', {class: 'body-text'}, 'Your note: ' + c.note) : null),
      el('div', {class: 'rw-price'}, line('Price', money(i.price_cents) + (c.quantity > 1 ? ' each · ' + c.quantity + ' of them' : ''))),
      active || c.status === 'lapsed' ? buttons(
        act('Edit', 'claims.update', () => ({heading: 'Your claim on “' + c.item_name + '”', fields: [{name: 'quantity', label: 'How many', type: 'number', value: c.quantity}, {name: 'note', label: 'Private note, only you see it', type: 'textarea', value: c.note},
          ...(c.status === 'purchased' ? [] : [{name: 'until', label: 'Hold until (at most 14 days ahead; blank to keep)', type: 'datetime-local', value: ''}]),
          {name: 'exchange', label: 'Gift for an exchange', type: 'select', value: c.for_exchange_id ?? '', options: [['', 'Not for an exchange'], ...state.exchanges.filter(x => x.status === 'drawn' || x.exchange_id === c.for_exchange_id).map(x => [x.exchange_id, x.name])]}],
          build: v => ({name: 'claims.update', args: {id: c.claim_id, patch: {quantity: Number(v.quantity), note: blank(v.note), ...(v.until ? {reserved_until: stamp(v.until)} : {}), for_exchange_id: v.exchange || null}}})})),
        c.status !== 'purchased' && act('Mark purchased', 'claims.update', () => ({heading: 'Mark “' + c.item_name + '” as purchased?', submit: 'Mark purchased', build: () => ({name: 'claims.update', args: {id: c.claim_id, patch: {status: 'purchased'}}})}), true),
        c.status === 'purchased' && act('Back to reserved', 'claims.update', () => ({heading: 'Move “' + c.item_name + '” back to reserved?', note: 'A new 14-day hold starts now.', submit: 'Confirm', build: () => ({name: 'claims.update', args: {id: c.claim_id, patch: {status: 'reserved'}}})})),
        act('Release', 'claims.release', () => ({heading: 'Release “' + c.item_name + '”?', note: 'Someone else can then reserve it.', submit: 'Release', build: () => ({name: 'claims.release', args: {id: c.claim_id}})}))) : el('div', {})); };
  const group = (label, statuses, tone, note) => { const rows = claims.filter(c => statuses.includes(c.status)).reverse(); return [heading(label + ' (' + rows.length + ')', tone), note ? hint(note) : null, rows.length ? rows.map(one) : el('p', {class: 'empty'}, 'Nothing here.')]; };
  side('gift', 'Shop for', memberColumn(), link('claims', {class: 'record rw-link rw-current'}, icon('check'), el('span', {class: 'rw-record-text'}, el('strong', {}, 'My shopping list'), el('span', {class: 'muted'}, 'Items I’ve reserved and bought'))));
  put(detail, banner('sky', icon('check', 44), 'Shopping list', el('p', {}, 'Everything you have reserved or bought for others.')),
    group('To buy', ['reserved'], 'sky', 'Held for you. Buy before the hold ends or it frees up for others.'), group('Bought', ['purchased'], 'rose'), group('Lapsed holds', ['lapsed'], '', 'The 14 days passed. Others can reserve these now.'), group('Released', ['released'], ''));
}

async function showExchanges() {
  const list = state.exchanges, mine = state.groups.filter(g => g.members.some(m => m.is_me));
  const exchangeSteps = (x = {}, group) => [
    {title: 'The exchange', note: 'Shown to everyone in ' + group.name + '. Joining is a separate step, for you too.', fields: [{name: 'name', label: 'Name', value: x.name},
      {name: 'budget', label: 'Budget per gift in dollars (blank for none)', type: 'number', step: '0.01', value: x.budget_cents == null ? '' : (x.budget_cents / 100).toFixed(2)},
      {name: 'join_by', label: 'Join by', type: 'datetime-local', value: x.join_by ? localInput(x.join_by) : ''}, {name: 'date', label: 'Exchange date', type: 'datetime-local', value: x.exchange_date ? localInput(x.exchange_date) : ''}]},
    {title: 'Draw exclusions', note: 'Example: partners who already give to each other.', fields: [0, 1, 2].flatMap(n => { const pair = (x.exclusions ?? [])[n] ?? ['', ''], options = [['', '—'], ...group.members.map(m => [m.member_id, m.name])];
      return [{name: 'a' + n, label: n ? 'And these two' : 'These two must not draw each other', type: 'select', value: pair[0], options}, {name: 'b' + n, label: 'with', type: 'select', value: pair[1], options}]; })}];
  const exchangeValues = v => ({name: v.name.trim(), budget_cents: cents(v.budget), join_by: stamp(v.join_by), exchange_date: stamp(v.date), exclusions: [0, 1, 2].filter(n => v['a' + n] && v['b' + n]).map(n => [v['a' + n], v['b' + n]])});
  const creating = state.creating && mine.find(g => g.group_id === state.creating);
  if (!creating && !list.some(x => x.exchange_id === state.exchange)) state.exchange = list.at(-1)?.exchange_id ?? null;
  side('gift', 'Gift exchanges', state.groups.map(g => [el('p', {class: 'rw-side-group'}, g.name),
    list.filter(x => x.group_id === g.group_id).reverse().map(x => row(x.exchange_id, !creating && x.exchange_id === state.exchange, () => go('exchanges/' + x.exchange_id), icon('gift'),
      el('span', {class: 'rw-record-text'}, el('strong', {}, x.name), el('span', {class: 'muted'}, EXCHANGE[x.status] + ' · ' + day(x.exchange_date))))),
    has('exchanges.create') && mine.includes(g) ? link('exchanges/new/' + g.group_id, {class: 'rw-new', 'data-action': 'exchanges.create'}, icon('plus', 18), 'New exchange in ' + g.name) : null]));
  if (creating) {
    // Starting an exchange has a page of its own, as a draw does on the reference site.
    return put(detail, banner('rose', icon('gift', 44), creating.name, el('p', {}, 'Start a gift exchange')),
      el('div', {class: 'rw-page-form'}, await buildForm({heading: 'Start a gift exchange', note: 'You organize it. Names are drawn later, once at least three people have joined.', sections: exchangeSteps({}, creating), submit: 'Create exchange',
        build: v => ({name: 'exchanges.create', args: {id: creating.group_id, exchange: exchangeValues(v)}}), cancel: () => go('exchanges'), done: async result => go('exchanges/' + result.id)})));
  }
  if (!state.exchange) return put(detail, banner('rose', icon('gift', 44), 'Gift exchanges'), el('p', {class: 'empty'}, 'No exchanges.'));
  const {exchange: x} = await call('exchanges.get', {id: state.exchange}), group = state.groups.find(g => g.group_id === x.group_id), before = ['open', 'closed'].includes(x.status);
  put(detail, banner('rose', icon('gift', 44), x.name, el('p', {}, group.name + ' · organized by ' + person(x.organizer_member_id) + (x.is_organizer ? ' (you)' : ''))),
    el('div', {class: 'rw-sheet', 'data-exchange-id': x.exchange_id}, el('p', {}, chip(EXCHANGE[x.status], {'data-badge': x.status})),
    line('Budget per gift', x.budget_cents === null ? 'none set' : money(x.budget_cents)), line('Join by', when(x.join_by)), line('Exchange date', when(x.exchange_date)),
    line('Taking part', x.participants.length ? x.participants.map(p => p.name).join(', ') : 'nobody yet'), line('You', x.joined ? 'have joined' : 'have not joined'),
    x.exclusions?.length ? line('Must not draw each other', x.exclusions.map(([a, b]) => person(a) + ' and ' + person(b)).join('; ')) : null,
    x.drawn_at ? line('Names drawn', when(x.drawn_at)) : null,
    x.my_giftee ? el('p', {class: 'rw-notice', 'data-giftee': x.my_giftee.member_id}, 'You give to ' + x.my_giftee.name + '. Only you can see this.') : x.drawn_at && !x.joined ? el('p', {}, 'Names were drawn. You are not part of this exchange.') : null,
    x.is_organizer && before ? el('p', {'data-draw-ready': String(x.draw_ready)}, x.draw_ready ? 'Ready to draw.' : 'Not ready to draw: ' + x.draw_blockers.map(b => BLOCKER[b] ?? b).join('; ') + '.') : null,
    buttons(x.status === 'open' && !x.joined && act('Join', 'exchanges.join', () => ({heading: 'Join “' + x.name + '”?', submit: 'Join', build: () => ({name: 'exchanges.join', args: {id: x.exchange_id}})}), true),
      before && x.joined && act('Leave', 'exchanges.leave', () => ({heading: 'Leave “' + x.name + '”?', submit: 'Leave', build: () => ({name: 'exchanges.leave', args: {id: x.exchange_id}})})),
      x.is_organizer && before && act('Edit exchange', 'exchanges.update', () => ({heading: 'Edit “' + x.name + '”', sections: exchangeSteps(x, group), build: v => ({name: 'exchanges.update', args: {id: x.exchange_id, patch: exchangeValues(v)}})})),
      x.is_organizer && before && act('Draw names', 'exchanges.draw', () => ({heading: 'Draw names for “' + x.name + '”?', note: 'A draw cannot be undone. Each person will see only who they give to.', submit: 'Draw', build: () => ({name: 'exchanges.draw', args: {id: x.exchange_id}})})))));
}

async function showNotifications() {
  // The log is read oldest first, 100 at a time, until all of it is here; it is shown newest first.
  const notifications = await every('notifications.list', 'notifications');
  side('bell', 'Notifications', el('p', {class: 'rw-side-group'}, 'Your groups'), groupColumn());
  put(detail, banner('sky', icon('bell', 44), 'Notifications', el('p', {}, 'What other members and the organizers did, newest first.')),
    notifications.length ? [...notifications].reverse().map(n => card(icon('bell'), el('div', {class: 'rw-row-main'}, el('p', {'data-notification-id': n.notification_id}, n.text), el('p', {class: 'muted'}, KIND[n.kind] + ' · ' + when(n.at))))) : el('p', {class: 'empty'}, 'No notifications.'));
}
// The address decides the page. An unknown or empty address opens Groups.
function readAddress() {
  const [view, a, b] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  state.view = VIEWS.some(v => v[0] === view) ? view : 'home'; state.creating = null;
  if (state.view === 'lists' && a) state.list = a;
  if (state.view === 'exchanges') { if (a === 'new') state.creating = b ?? null; else if (a) state.exchange = a; }
}
async function refresh() {
  try {
    say('Loading…'); readAddress();
    state.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    state.account = await call('account.get');
    state.groups = []; for (const g of (await call('groups.list')).groups) state.groups.push((await call('groups.get', {id: g.group_id})).group);
    state.members = new Map(state.groups.flatMap(g => g.members.map(m => [m.member_id, m.name])));
    state.lists = (await every('lists.list', 'lists')).sort((a, b) => a.owner_name.localeCompare(b.owner_name));
    state.exchanges = (await call('exchanges.list')).exchanges;
    const current = VIEWS.find(v => v[0] === state.view), me = state.account.account.name, own = state.lists.find(l => l.view === 'own');
    nav.replaceChildren(...VIEWS.map(([id, label, symbol]) => link(id, {'data-view': id, 'aria-current': id === current[0] ? 'page' : false, 'aria-label': id === 'notifications' ? label : null, class: id === 'notifications' ? 'rw-bell' : ''}, icon(symbol, 26), id === 'notifications' ? null : el('span', {}, label))));
    put(who, avatar(me), el('span', {}, me));
    put(drawerBody, avatar(me, true), el('h2', {}, me), el('p', {class: 'muted'}, 'App time ' + when(state.account.now)), el('p', {class: 'muted'}, 'Times are shown in ' + ZONE + '.'),
      own ? link('lists/' + own.list_id, {}, 'My wish list') : null, link('claims', {}, 'My shopping list'), link('notifications', {}, 'Notifications'));
    document.getElementById('find-people').replaceChildren(...[...new Set(state.lists.map(l => l.owner_name))].map(name => el('option', {value: name})));
    globalActions.replaceChildren();
    document.body.dataset.view = current[0];
    await ({home: showHome, lists: showLists, claims: showClaims, exchanges: showExchanges, notifications: showNotifications})[current[0]]();
    document.title = current[1] + ' · Ribbonwell · PALE';
    say('Signed in as ' + me + ' · App time ' + when(state.account.now) + ' (' + ZONE + ')');
  } catch (e) { say(e.message, true); }
}
// Find a member by name: opens that person's wish list.
function find(event) {
  event.preventDefault();
  const text = event.target.elements.query.value.trim().toLowerCase(); if (!text) return;
  const hit = state.lists.find(l => l.owner_name.toLowerCase() === text) ?? state.lists.find(l => l.owner_name.toLowerCase().includes(text));
  if (!hit) return say('Nobody in your groups is called “' + event.target.elements.query.value.trim() + '”.', true);
  event.target.reset(); go('lists/' + hit.list_id);
}
document.title = 'Ribbonwell · PALE'; document.body.dataset.app = APP;
document.querySelector('#app').replaceChildren(el('div', {class: 'rw-shell'},
  el('header', {class: 'rw-top'}, link('home', {class: 'rw-brand'}, el('span', {class: 'rw-mark', 'aria-hidden': 'true'}, icon('gift', 30)), el('h1', {}, 'Ribbonwell')), nav,
    el('form', {class: 'rw-find', role: 'search', onsubmit: find}, el('input', {name: 'query', type: 'search', list: 'find-people', placeholder: 'find a member by name', 'aria-label': 'Find a member by name'}), el('datalist', {id: 'find-people'}),
      el('button', {type: 'submit', class: 'rw-plain', 'aria-label': 'Find'}, icon('search'))),
    el('button', {type: 'button', id: 'refresh', class: 'rw-plain', 'aria-label': 'Refresh', title: 'Refresh', onclick: refresh}, icon('refresh')),
    el('button', {type: 'button', class: 'rw-plain rw-account', 'aria-label': 'Account', onclick: () => toggleDrawer(!drawer.classList.contains('open'))}, who)),
  el('div', {class: 'rw-page'}, el('div', {class: 'rw-side'}, collection), detail)), drawer, dialog);
addEventListener('hashchange', refresh);
addEventListener('keydown', event => { if (event.key === 'Escape') toggleDrawer(false); });
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/home'); ({csrf: state.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: state.csrf} = await request('/session'));
    await refresh();
  } catch (e) { say(e.message, true); }
})();
