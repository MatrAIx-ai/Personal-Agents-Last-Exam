import { el } from '/shared/client.js';
const main = document.querySelector('main'),
  dialog = document.querySelector('dialog'),
  alertBox = document.querySelector('#alert');
const fmt = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
});
const money = (value) => (value < 0 ? '−' : '') + 'A' + fmt.format(Math.abs(value));
const when = (at, day = false) =>
  new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(!day ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(new Date(at));
const title = (s) => s[0].toUpperCase() + s.slice(1);
const h = (tag, ...kids) => el(tag, {}, ...kids);
const div = (cls, ...kids) => el('div', { class: cls }, ...kids);
const btn = (name, onclick, cls = '', attrs = {}) =>
  el('button', { type: 'button', class: cls, onclick, ...attrs }, name);
const link = (href, name, cls = '') => el('a', { href, class: cls }, name);
const photo = (l) =>
  el('img', {
    src: '/photos/' + l.photo,
    alt: l.colour + ' ' + l.model + ' · representative photo',
  });
const picture = (l) => el('figure', {}, photo(l), h('figcaption', 'Representative photograph'));
const vehicle = (l) => '/vehicle?id=' + encodeURIComponent(l.listing_id);
const selected = new Set(JSON.parse(sessionStorage.getItem('compare') || '[]'));
const message = (text = '') => {
  alertBox.textContent = text;
  alertBox.hidden = !text;
};
const policy =
  'Forecourt dealer policy · A pre-contract hold reserves one VIN until release or expiry. It does not sign a purchase agreement. Installation credit requires approval and cannot be spent as cash.';
let csrf,
  tools = [],
  load = 0,
  writing = false,
  opened = 0;
async function request(path, payload) {
  let response;
  try {
    response = await fetch(
      path,
      payload
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || '' },
            body: JSON.stringify(payload),
          }
        : {},
    );
  } catch {
    throw Error('No connection. Check the network and try again.');
  }
  const r = await response.json();
  if (!response.ok) throw Error(r.error || 'Request failed.');
  return r;
}
async function call(name, args = {}) {
  const r = await request('/api/call', { name: 'forecourt.' + name, arguments: args });
  if (!['ok', 'committed'].includes(r.status))
    throw Object.assign(
      Error(
        r.status === 'stale_version'
          ? 'Inventory changed. Close this review and refresh before trying again.'
          : r.message || r.status,
      ),
      { business: true },
    );
  return r;
}
const can = (op) => tools.some((t) => t.name === 'forecourt.' + op);
const row = (label, value) => div('line', h('span', label), h('strong', value));
function identity(l) {
  return [
    h('h2', l.model),
    h('p', l.year + ' · ' + l.trim + ' · ' + l.seats + ' seats'),
    h('p', l.colour + ' · ' + title(l.condition) + ' · ' + l.location),
    h('p', l.listing_id + ' · ' + l.vin),
    l.shared_vin ? div('notice', 'Listed more than once · One VIN lock') : null,
  ];
}
function specifications(l, specs) {
  const base = specs[l.model]?.[l.trim];
  const spec =
    base?.earlier && Date.parse(l.publish_at) < Date.parse(base.earlier.before)
      ? base.earlier
      : base;
  if (!spec) return div('specs', 'Published figures unavailable for this trim.');
  return div(
    'specs',
    h('h3', 'Specifications'),
    row('Range (WLTP)', spec.range_km + ' km'),
    row('0–100 km/h', spec.acceleration_s + ' s'),
    row('Drive', spec.drive === 'AWD' ? 'All-wheel drive' : 'Rear-wheel drive'),
    h('p', spec.reference),
    h(
      'small',
      'Published figures · ',
      el(
        'a',
        { href: spec.source, target: '_blank', rel: 'noopener noreferrer' },
        spec.publisher + ' · ' + spec.date,
      ),
    ),
  );
}
function state(l) {
  return el('span', { class: 'tag ' + l.availability }, title(l.availability));
}
function conditions(o) {
  return [
    row('Advertised price', money(o.net_price + o.discount)),
    row('Direct discount', money(o.discount)),
    row('After discount', money(o.net_price)),
    row('Conditional installation credit', money(o.installation_credit)),
    row('Temporary freeze', money(o.freeze)),
    row('Opens', when(o.opens_at)),
    row('Reserve before', when(o.cutoff)),
    row('Expires', when(o.expires_at)),
    h('p', o.refund),
  ];
}
function selection() {
  const tray = main.querySelector('#tray');
  if (!tray) return;
  tray.hidden = !selected.size;
  tray.replaceChildren(
    h('strong', selected.size + ' of 4 selected'),
    ...Array.from(selected, (id, index) =>
      btn(
        id + ' ×',
        () => {
          choose(id);
          const chips = tray.querySelectorAll('.chip');
          const fallback = [...main.querySelectorAll('[data-compare]')].find(
            (button) => button.dataset.compare === id,
          );
          (chips[index] || chips[index - 1] || fallback || main.querySelector('h1')).focus();
        },
        'chip',
        { 'aria-label': 'Remove ' + id },
      ),
    ),
    btn('Compare', () => go('/compare?ids=' + Array.from(selected).join(',')), 'primary', {
      disabled: selected.size < 2,
    }),
  );
  for (const b of main.querySelectorAll('[data-compare]')) {
    b.setAttribute('aria-pressed', String(selected.has(b.dataset.compare)));
    b.textContent = selected.has(b.dataset.compare) ? '✓ Selected' : '+ Compare';
    b.disabled = !selected.has(b.dataset.compare) && selected.size >= 4;
  }
}
function choose(id) {
  if (selected.has(id)) selected.delete(id);
  else if (selected.size < 4) selected.add(id);
  sessionStorage.setItem('compare', JSON.stringify([...selected]));
  selection();
}
function card(l) {
  return el(
    'article',
    { 'data-card': l.listing_id },
    link(vehicle(l), picture(l), 'picture'),
    div(
      'body',
      div('split', h('h2', l.model), h('strong', money(l.price))),
      h('p', l.year + ' ' + l.trim + ' · ' + l.seats + ' seats'),
      h('p', l.colour + ' · ' + title(l.condition) + ' · ' + l.location),
      div('split', h('small', l.listing_id + ' · Delivery ' + when(l.delivery_at, true)), state(l)),
      div(
        'actions',
        link(vehicle(l), 'View details', 'primary'),
        btn('+ Compare', () => choose(l.listing_id), 'soft', { 'data-compare': l.listing_id }),
      ),
    ),
  );
}
function select(name, label, choices, value) {
  const field = el('select', { name }, ...choices.map((x) => el('option', { value: x[0] }, x[1])));
  if (value !== undefined) field.value = value;
  return h('label', label, field);
}
const draftFields = ['query', 'min_price', 'max_price'];
function fieldErrors(fields) {
  const errors = {};
  if (Array.from(fields.query || '').length > 120) errors.query = 'Use up to 120 characters.';
  for (const name of ['min_price', 'max_price']) {
    const amount = Number(fields[name] || 0);
    if (!Number.isInteger(amount) || amount < 0 || amount > 100000000)
      errors[name] = 'Use whole dollars from 0 to 100,000,000.';
  }
  if (
    !errors.min_price &&
    !errors.max_price &&
    fields.max_price !== '' &&
    Number(fields.min_price) > Number(fields.max_price)
  )
    errors.max_price = 'Enter a maximum at least as large as the minimum.';
  return errors;
}
function inventoryState() {
  const form = main.querySelector('.inventory form');
  if (!form) return {};
  return {
    panelOpen: form.closest('details').open,
    draft: Object.fromEntries(draftFields.map((k) => [k, form.elements[k].value])),
  };
}
function backToInventory() {
  const from = history.state?.inventory;
  return el('a', { href: from?.path || '/', 'data-return': '' }, '← Inventory');
}
async function inventory(params) {
  const filters = {};
  for (const name of [
    'query',
    'location',
    'model',
    'trim',
    'year',
    'seats',
    'colour',
    'condition',
    'availability',
    'vin',
    'price',
    'min_price',
    'max_price',
  ]) {
    const raw = params.get(name);
    if (raw)
      filters[name] = ['min_price', 'max_price', 'year', 'price', 'seats'].includes(name)
        ? Number(raw)
        : raw;
  }
  // A malformed shared URL must also leave a usable form.
  const invalid = fieldErrors(filters);
  for (const key in invalid) delete filters[key];
  const sort = params.get('sort') || 'price:asc',
    [by, direction] = sort.split(':');
  const p = Number(params.get('page') || 1);
  const r = await call('list', { filters, sort: { by, direction }, page: p });
  const form = el('form', { novalidate: true });
  const input = (name, label, type = 'search') =>
    h(
      'label',
      label,
      el('input', {
        type,
        name,
        value: history.state?.draft?.[name] ?? params.get(name) ?? '',
        ...(type === 'number' ? { min: 0, max: 100000000 } : {}),
        placeholder: type === 'number' ? 'Any' : 'Model, VIN, location…',
        'aria-describedby': name + '-error',
      }),
      el('small', { id: name + '-error', role: 'alert', class: 'field-error' }),
    );
  const choices = (k, label, rows) =>
    select(
      k,
      label,
      [['', 'Any'], ...rows.map((row) => [row, typeof row === 'string' ? title(row) : row])],
      filters[k],
    );
  const sorter = select(
    'sort',
    'Sort by',
    [
      ['price:asc', 'Price · Low to high'],
      ['price:desc', 'Price · High to low'],
      ['delivery_at:asc', 'Delivery · Earliest'],
      ['delivery_at:desc', 'Delivery · Latest'],
      ['year:desc', 'Year · Newest'],
      ['year:asc', 'Year · Oldest'],
    ],
    sort,
  );
  form.append(
    input('query', 'Search inventory'),
    choices('model', 'Model', r.facets.model),
    choices('location', 'Pick-up location', r.facets.location),
    choices('availability', 'Availability', ['available', 'held', 'closed']),
    div('pair', input('min_price', 'Min (A$)', 'number'), input('max_price', 'Max (A$)', 'number')),
    choices('condition', 'Condition', ['new', 'demonstrator']),
    choices('trim', 'Trim', r.facets.trim),
    choices('colour', 'Colour', r.facets.colour),
    div('pair', choices('seats', 'Seats', r.facets.seats), choices('year', 'Year', r.facets.year)),
    h('button', 'Apply filters'),
    link('/', 'Clear filters'),
  );
  const validate = () => {
    const issues = fieldErrors(Object.fromEntries(new FormData(form)));
    for (const name of draftFields) {
      const input = form.elements[name];
      if (input.validity.badInput) issues[name] = 'Use whole dollars from 0 to 100,000,000.';
      input.setAttribute('aria-invalid', String(!!issues[name]));
      form.querySelector('#' + name + '-error').textContent = issues[name] || '';
    }
    return form.querySelector('[aria-invalid="true"]');
  };
  form.oninput = validate;
  validate();
  const apply = (focus) => {
    const bad = validate();
    if (bad) {
      form.closest('details').open = true;
      bad.focus();
      return;
    }
    const q = new URLSearchParams(new FormData(form));
    for (const key of [...q.keys()]) if (!q.get(key)) q.delete(key);
    q.set('sort', sorter.querySelector('select').value);
    const { panelOpen } = inventoryState();
    go('/?' + q, { panelOpen, offset: window.scrollY }, focus);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    // Enter in a text field can report the off-screen Apply button as the
    // submitter. Restore the field that actually had keyboard focus.
    const active = document.activeElement;
    const field = form.contains(active) && draftFields.includes(active.name);
    apply(field ? 'input[name=' + active.name + ']' : 'form button');
  };
  form.onchange = (e) => {
    if (e.target.tagName === 'SELECT') apply('select[name=' + e.target.name + ']');
  };
  sorter.onchange = () => apply('select[name=sort]');
  const next = (n) => {
    params.set('page', n);
    go('/?' + params, inventoryState(), '.grid .picture');
  };
  const pageCount = Math.max(1, Math.ceil(r.total / r.page_size));
  const items = r.items.length
    ? r.items.map(card)
    : [div('empty', h('h2', 'No matching vehicles'), link('/', 'Reset filters'))];
  return [
    div(
      'split heading',
      div('', h('h1', 'Inventory'), h('p', r.total + ' vehicles · ' + when(r.as_of))),
      sorter,
    ),
    div(
      'inventory',
      el(
        'details',
        { open: history.state?.panelOpen ?? (innerWidth > 800 || !!Object.keys(invalid).length) },
        h('summary', 'Filters'),
        form,
      ),
      div(
        '',
        div('grid', ...items),
        div(
          'pager',
          btn('Previous', () => next(p - 1), 'soft', { disabled: p === 1 }),
          h('span', 'Page ' + p + ' of ' + pageCount),
          btn('Next', () => next(p + 1), 'soft', { disabled: p >= pageCount }),
        ),
      ),
    ),
    el('div', { id: 'tray', hidden: true }),
  ];
}
function offer(l, o, version) {
  const blocked = !can('reserve')
    ? 'Read only'
    : !o.open
      ? 'Outside booking window'
      : l.hold
        ? 'VIN already held'
        : '';
  return div(
    'panel',
    h('h3', o.order_id ? 'Use order ' + o.order_id : 'Independent hold'),
    h('small', o.offer_id),
    ...conditions(o),
    btn(
      blocked || 'Review hold',
      () =>
        review('reserve', { listing_id: l.listing_id, offer_id: o.offer_id }, version, [
          ...identity(l),
          h('p', o.offer_id),
          ...conditions(o),
        ]),
      'primary',
      { disabled: !!blocked, 'data-offer': o.offer_id },
    ),
  );
}
async function detail(params) {
  const [{ item: l, version }, specs] = await Promise.all([
    call('detail', { listing_id: params.get('id') }),
    request('/specs.json'),
  ]);
  return [
    backToInventory(),
    div(
      'detail',
      div(
        'hero',
        photo(l),
        h('small', 'Representative photograph · Equipment may vary'),
        link('/credits#' + l.photo, 'Photo credit'),
        specifications(l, specs),
      ),
      div(
        '',
        state(l),
        ...identity(l),
        row('Delivery', when(l.delivery_at, true)),
        h('p', policy),
        l.hold ? link('/account', 'Manage hold ' + l.hold.hold_id) : null,
        ...l.offers.map((o) => offer(l, o, version)),
      ),
    ),
  ];
}
async function compare(params) {
  const [{ items, version }, specs] = await Promise.all([
    call('compare', { listing_ids: (params.get('ids') || '').split(',') }),
    request('/specs.json'),
  ]);
  return [
    backToInventory(),
    h('h1', 'Compare vehicles'),
    h('p', policy),
    div(
      'compare',
      ...items.map((l) =>
        div(
          'column',
          link(vehicle(l), picture(l)),
          state(l),
          ...identity(l),
          row('Delivery', when(l.delivery_at, true)),
          specifications(l, specs),
          ...l.offers.map((o) => offer(l, o, version)),
        ),
      ),
    ),
  ];
}
function holdCard(b, version, listing) {
  const summary = () => div('hold-car', picture(listing), ...identity(listing));
  const active = ['pending', 'confirmed'].includes(b.hold_status);
  const release = btn(
    can('release') ? 'Review release' : 'Read only',
    () =>
      review('release', { hold_id: b.hold_id }, version, [
        h('h3', b.hold_id + ' · ' + b.offer_id),
        summary(),
        row('Expires', when(b.expires_at)),
        row('Funds to return', money(b.freeze)),
      ]),
    'soft',
    { disabled: !can('release'), 'data-release': b.hold_id },
  );
  return div(
    'panel',
    div(
      'split',
      link('/vehicle?id=' + b.listing_id, b.hold_id + ' · ' + b.offer_id),
      h('strong', title(b.hold_status)),
    ),
    summary(),
    row('Placed', when(b.placed_at)),
    row('Freeze at booking', money(b.freeze)),
    b.confirmed_at ? row('Confirmed', when(b.confirmed_at)) : null,
    row(b.closed_at ? 'Closed' : 'Expires', when(b.closed_at || b.expires_at)),
    active ? release : null,
  );
}
async function account() {
  const a = await call('account');
  // All vehicle descriptions come through the same public Agent interface.
  const details = new Map(
    await Promise.all(
      [...new Set(a.holds.map((b) => b.listing_id))].map(async (listing_id) => {
        const { item } = await call('detail', { listing_id });
        return [listing_id, item];
      }),
    ),
  );
  return [
    h('h1', 'My holds'),
    h(
      'p',
      when(a.as_of) +
        ' · ' +
        (a.order
          ? a.order.description + ' ' + a.order.order_id + ' is active'
          : 'No original order'),
    ),
    div(
      'balance',
      div('', h('small', 'Available funds'), h('h2', money(a.available_balance))),
      row('Opening', money(a.opening_balance)),
      row('Frozen', money(a.opening_balance - a.available_balance)),
    ),
    a.holds.length
      ? div('grid', ...a.holds.map((b) => holdCard(b, a.version, details.get(b.listing_id))))
      : div('empty', h('h2', 'No holds yet'), link('/', 'Browse inventory')),
    h('h2', 'Funds activity'),
    ...a.ledger.map((e) =>
      row(when(e.at) + ' · ' + e.hold_id + ' · ' + title(e.kind), money(e.delta)),
    ),
    el(
      'details',
      {},
      h('summary', 'Buyer quotes (' + a.quotes.length + ')'),
      ...a.quotes.map((q) =>
        row(
          q.published
            ? link('/vehicle?id=' + q.listing_id, q.offer_id)
            : q.offer_id + ' · Unpublished',
          money(q.freeze) + ' freeze · ' + (q.refund ?? 'Terms at release'),
        ),
      ),
    ),
  ];
}
async function credits() {
  const rows = await request('/photos/credits.json');
  return [
    backToInventory(),
    h('h1', 'Photo credits'),
    h('p', 'Representative Wikimedia Commons photographs. Each file retains its original licence.'),
    div(
      'grid',
      ...Object.entries(rows).map(([file, c]) =>
        el(
          'article',
          { id: file },
          photo({ ...c, photo: file }),
          div(
            'body',
            h('strong', c.author),
            h('p', c.changes),
            link(c.source, c.title),
            h('p', link(c.licence_url, c.licence)),
          ),
        ),
      ),
    ),
  ];
}
function review(name, payload, version, details) {
  if (writing || dialog.open || main.getAttribute('aria-busy') === 'true') return;
  window.getSelection()?.removeAllRanges();
  const args = { ...payload, request_id: crypto.randomUUID(), expected_version: version };
  const issue = el('div', { role: 'alert' }),
    cancel = btn('Cancel', () => dialog.close(), 'soft');
  const confirm = btn(
    name === 'reserve' ? 'Confirm hold' : 'Confirm release',
    async () => {
      if (writing) return;
      writing = true;
      confirm.disabled = true;
      cancel.disabled = true;
      issue.textContent = '';
      try {
        const r = await call(name, args);
        dialog.close();
        const notice = 'Hold ' + r.hold.hold_id + ' · ' + title(r.hold_status) + ' recorded.';
        const loaded = await go('/account', {}, 'h1');
        if (location.pathname === '/account')
          message(
            notice +
              (loaded
                ? ' Current balances are shown below.'
                : ' Could not load My holds. Refresh to check your balance.'),
          );
        if (!loaded) main.querySelector('button')?.focus();
      } catch (err) {
        issue.textContent = err.business
          ? err.message
          : 'No confirmation received. Retry the same request or check My holds before starting again.';
        confirm.textContent = err.business ? 'Request declined' : 'Retry same request';
        confirm.disabled = !!err.business;
        cancel.disabled = false;
        (err.business ? cancel : confirm).focus();
      } finally {
        writing = false;
        cancel.disabled = false;
      }
    },
    'primary',
  );
  dialog.replaceChildren(
    el('h2', { id: 'confirm-title' }, name === 'reserve' ? 'Review your hold' : 'Review release'),
    ...details.filter(Boolean),
    h('p', policy),
    issue,
    div('actions', cancel, confirm),
  );
  opened = performance.now();
  dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.onmousedown = (e) => {
  if (e.detail > 1) e.preventDefault();
};
dialog.oncancel = (e) => {
  if (writing) e.preventDefault();
};
// New pages can place a live control directly under the previous pointer.
// Ignore a repeated pointer activation even if the original node disappeared.
let lastPress = null;
document.addEventListener(
  'click',
  (e) => {
    if (!e.detail) return;
    const now = performance.now();
    const repeated =
      lastPress &&
      now - lastPress.time < 550 &&
      Math.abs(e.clientX - lastPress.x) < 8 &&
      Math.abs(e.clientY - lastPress.y) < 8;
    lastPress = { x: e.clientX, y: e.clientY, time: now };
    if (e.detail > 1 || repeated || (e.target.closest('dialog .primary') && now - opened < 350)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
async function render(focus) {
  const token = ++load;
  main.setAttribute('aria-busy', 'true');
  message();
  try {
    const page = {
      '/': inventory,
      '/vehicle': detail,
      '/account': account,
      '/compare': compare,
      '/credits': credits,
    }[location.pathname];
    if (!page) throw Error('Page unavailable. Return to Inventory.');
    const nodes = await page(new URLSearchParams(location.search));
    if (token !== load) return;
    main.replaceChildren(...nodes);
    selection();
    const heading = main.querySelector('h1');
    if (heading) heading.tabIndex = -1;
    document
      .querySelectorAll('header a')
      .forEach((a) => a.toggleAttribute('aria-current', a.pathname === location.pathname));
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, history.state?.offset || 0);
    if (focus) (main.querySelector(focus) || heading)?.focus();
    return true;
  } catch (e) {
    if (token === load) {
      main.replaceChildren(btn('Try again', () => render('h1'), 'soft'));
      message(e.message);
    }
  } finally {
    if (token === load) main.setAttribute('aria-busy', 'false');
  }
}
function remember() {
  const state = { ...history.state, ...inventoryState(), offset: window.scrollY };
  history.replaceState(state, '', location.href);
  return state;
}
function go(path, state = {}, focus) {
  const current = remember();
  if (new URL(path, location.href).pathname !== '/') {
    // Carry one inventory snapshot even on a detour through Compare or Credits.
    state.inventory =
      location.pathname === '/'
        ? { path: location.pathname + location.search, state: current }
        : current.inventory;
  }
  history.pushState(state, '', path);
  return render(focus);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a || a.origin !== location.origin || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
    return;
  e.preventDefault();
  const restore = a.hasAttribute('data-return') && history.state?.inventory;
  go(a.href, restore ? restore.state : {});
});
history.scrollRestoration = 'manual';
window.onpopstate = () => {
  dialog.close();
  render();
};
async function start() {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) history.replaceState(null, '', location.pathname + location.search);
    csrf = (await request('/session', token ? { token } : null)).csrf;
    tools = (await request('/api/tools')).tools;
    await render();
  } catch (e) {
    message(e.message);
    main.replaceChildren();
  }
}
document.querySelector('#refresh').onclick = () => {
  if (!csrf) return start();
  remember();
  return render();
};
window.addEventListener('pagehide', remember);
start();
