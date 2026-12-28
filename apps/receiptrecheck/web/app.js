import {el} from '/shared/client.js';

const main = document.querySelector('#main');
const header = document.querySelector('#header');
const notice = document.querySelector('#notice');
const dialog = document.querySelector('#dialog');
const pages = {offers: 'Offers', receipts: 'Receipts', earnings: 'Earnings', claims: 'Claims'};
const stages = {
  submitted: 'Under review', evidence_requested: 'Evidence needed', withdrawn: 'Withdrawn',
  approved: 'Approved · payment pending', denied: 'Denied', posted: 'Paid',
  processing: 'Processing', processed: 'Processed'
};
const currency = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const money = cents => currency.format(cents / 100);
const total = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0);
const box = (cls, ...children) => el('div', {class: cls}, ...children);
const text = (cls, value) => el('span', {class: cls}, value);
const title = value => el('h2', {}, value);
const muted = value => el('p', {class: 'muted'}, value);
const pill = (label, tone = '') => text('pill ' + tone, label);
const byId = (rows, id) => rows.find(item => item.id === id);
const store = id => byId(data.stores, id)?.name || 'Store unavailable';
const storeImages = new Map([['walmart', 'walmart.svg'], ['trader-joes', 'trader-joes.svg'],
  ['fieldbrook', 'fieldbrook.jpg']]);
function storeImage(id) {
  const file = storeImages.get(id);
  return file ? el('img', {class: 'store-image', src: '/stores/' + file, alt: ''}) : null;
}
const product = sku => data.products.find(item => item.sku === sku);
const nameOf = sku => product(sku)?.name || 'Item unavailable';
const active = id => data.active.includes(id);
const has = operation => tools.has('receiptrecheck.' + operation);
const path = (section, id) => '/' + section + '/' + encodeURIComponent(id).replaceAll('.', '%2E');
const link = (url, cls, ...children) => el('a', {href: url, class: cls, 'data-route': ''}, ...children);
const back = section => link('/' + section, 'back', '‹  ' + pages[section]);
const button = (action, label, handler, cls = 'primary', attrs = {}) =>
  el('button', {type: 'button', 'data-action': action, class: cls,
    onclick: event => run(() => handler(event.currentTarget)), ...attrs}, label);
const stats = (label, value) => box('stat', text('muted', label), el('strong', {}, value));
const row = (label, value) => box('pair', text('muted', label), el('strong', {}, value));
const stateLabel = status => pill(stages[status] || status,
  ['posted', 'processed'].includes(status) ? 'positive' :
  ['evidence_requested', 'approved', 'processing'].includes(status) ? 'attention' : '');
const empty = (heading, message, action) => box('empty', title(heading), muted(message), action);
const readOnly = () => muted('This account has read-only access.');
const plural = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');

let csrf, tools, data, version;
let loadingId = 0;
let busy = false;
let photoURL;
let noticeTimer;
let pendingWrite;

function date(value, showTime = false) {
  const dayOnly = value.length === 10;
  const options = {month: 'short', day: 'numeric', year: 'numeric', timeZone: dayOnly ? 'UTC' : 'America/Los_Angeles'};
  if (showTime && !dayOnly) Object.assign(options, {hour: 'numeric', minute: '2-digit'});
  return new Intl.DateTimeFormat('en-US', options).format(new Date(value));
}

// Keep the store's printed date and time even when the shopper is in another zone.
function printedTime(value) {
  const local = new Date(value.slice(0, 19) + 'Z');
  return new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZone: 'UTC'}).format(local);
}

function photo(item, cls = 'thumb') {
  const fallback = text(cls + ' no-image', 'Photo unavailable');
  if (!/^\/photos\/[a-z0-9_.-]+\.(jpe?g|png|webp)$/i.test(item?.photo)) return fallback;
  return el('img', {class: cls, src: item.photo, alt: item.name, loading: 'lazy',
    onerror: event => event.currentTarget.replaceWith(fallback)});
}

function select(name, label, options, value, attrs = {}) {
  return el('select', {name, 'aria-label': label, ...attrs}, options.map(([id, description]) =>
    el('option', {value: id, selected: String(id) === String(value)}, description)));
}

function showNotice(message, error = false) {
  clearTimeout(noticeTimer);
  notice.setAttribute('role', error ? 'alert' : 'status');
  notice.className = error ? 'problem' : '';
  notice.replaceChildren(text('', message),
    button('dismiss', '×', () => notice.replaceChildren(), 'close', {'aria-label': 'Dismiss message'}));
  if (!error) noticeTimer = setTimeout(() => notice.replaceChildren(), 4500);
}

function showError(error) {
  const message = error.code === 'stale_version'
    ? 'This account changed. Refresh before making another change.'
    : error.message || 'Could not load this information. Please try again.';
  if (dialog.open) {
    const slot = dialog.querySelector('[role="alert"]');
    slot.textContent = message;
    if (error.code === 'stale_version') slot.append(button('refresh', 'Refresh', () => load(), 'text-button'));
  } else showNotice(message, true);
}

async function run(action) {
  const pageId = loadingId;
  try {
    await action();
  } catch (error) {
    if (error.code === 'deadline_passed' || error.code === 'expired') {
      if (pageId !== loadingId) return;
      await load();
      showNotice(error.message, true);
      return;
    }
    showError(error);
  }
}

async function request(url, payload) {
  const response = await fetch(url, payload === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || ''},
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not reach your account.');
  return result;
}

async function call(operation, args = {}) {
  if (!has(operation)) throw new Error('This action is unavailable to this account.');
  const result = await request('/api/call', {name: 'receiptrecheck.' + operation, arguments: args});
  if (!['committed', 'ok'].includes(result.status)) {
    throw Object.assign(new Error(result.message || 'This action could not be completed.'), {code: result.status});
  }
  return result;
}

async function write(operation, args, observed, message, destination) {
  if (busy) return;
  busy = true;
  document.body.setAttribute('aria-busy', 'true');
  const source = location.href;
  try {
    const signature = JSON.stringify([operation, args, observed]);
    if (pendingWrite?.signature !== signature) {
      pendingWrite = {signature, id: 'web-' + crypto.randomUUID()};
    }
    const result = await call(operation, {...args, expected_version: observed, request_id: pendingWrite.id});
    pendingWrite = null;
    if (source === location.href && destination) {
      history.pushState(null, '', destination(result.value));
      window.scrollTo(0, 0);
    }
    await load();
    showNotice(message);
  } finally {
    busy = false;
    document.body.removeAttribute('aria-busy');
  }
}

function openDialog(heading, ...children) {
  const close = button('close', '×', () => dialog.close(), 'close', {'aria-label': 'Close dialog'});
  dialog.replaceChildren(box('dialog-heading', el('h2', {id: 'dialog-title'}, heading), close),
    ...children, el('div', {class: 'form-error', role: 'alert'}));
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('input,textarea,select')?.focus();
}

function navigation(section) {
  const home = link('/offers', 'wordmark', text('brand-icon', '✓'), 'Receipt', text('word-accent', 'Recheck'));
  const nav = el('nav', {'aria-label': 'Main navigation'}, Object.entries(pages).map(([key, label]) => {
    const item = link('/' + key, 'nav-link', label);
    if (section === key) item.setAttribute('aria-current', 'page');
    if (key === 'claims' && data.claims.some(claim => claim.status === 'evidence_requested')) {
      item.append(el('span', {class: 'dot', 'aria-label': 'Evidence requested'}));
    }
    return item;
  }));
  const initials = data.shopper.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('');
  const user = el('span', {class: 'avatar', title: data.shopper, 'aria-label': data.shopper}, initials);
  const refresh = button('refresh', '↻', () => load(), 'refresh', {title: 'Refresh', 'aria-label': 'Refresh'});
  header.replaceChildren(box('wrap masthead', home, nav,
    box('account', refresh, link('/earnings', 'balance', money(data.balanceCents), text('', ' cash back')), user)));
}

function heading(name, ...extra) {
  return box('heading', el('h1', {}, name), ...extra);
}

function recordLink(section, record, cls, ...children) {
  const node = link(path(section, record.id), cls, ...children);
  const key = {receipts: 'capture', earnings: 'purchase', claims: 'claim'}[section];
  node.setAttribute('data-' + key + '-id', record.id);
  return node;
}

function queryLink(key, value) {
  const url = new URL(location.href);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  return url.pathname + url.search;
}

function switcher(key, entries) {
  const current = new URLSearchParams(location.search).get(key) || '';
  return box('switcher', entries.map(([value, label]) => {
    const a = link(queryLink(key, value), '', label);
    if (value === current) a.setAttribute('aria-current', 'true');
    return a;
  }));
}

function offerButton(offer, compact = false) {
  const saved = active(offer.id);
  const expired = offer.endsOn < data.now.slice(0, 10);
  const label = (saved ? 'Remove ' : 'Add ') + nameOf(offer.skus[0]) + (saved ? ' from your list' : ' to your list');
  const unavailable = !has('set_offer') || (expired && !saved);
  const description = unavailable ? (!has('set_offer') ? 'Read-only account' : 'Offer ended') : label;
  return button('toggle', compact ? (saved ? '✓' : '+') : (saved ? 'Remove from your list' : 'Add to your list'),
    () => write('set_offer', {id: offer.id, active: !saved}, version,
      saved ? 'Removed from your list.' : 'Offer added to your list.'),
    compact ? 'save' : saved ? 'secondary' : 'primary',
    {'aria-label': description, 'aria-pressed': String(saved), title: description, disabled: unavailable});
}

function offerCard(offer) {
  const item = product(offer.skus[0]);
  const expired = offer.endsOn < data.now.slice(0, 10);
  const detail = link(path('offers', offer.id), 'offer-body',
    box('product-photo', photo(item, 'cover')),
    el('strong', {class: 'reward'}, money(offer.unitCents) + ' back'),
    el('h2', {}, item.name),
    text('muted', item.size + (offer.skus.length > 1 ? ' and more' : '') + ' · ' + store(offer.storeId)),
    text('limit', expired ? 'Offer ended' : 'Limit ' + offer.cap));
  return el('article', {class: 'offer', 'data-offer-id': offer.id}, detail, offerButton(offer, true));
}

function offerPage() {
  const params = new URLSearchParams(location.search);
  const search = el('input', {id: 'search', type: 'search', placeholder: 'Search offers by product or store',
    value: params.get('q') || '', 'aria-label': 'Search offers'});
  let selected = byId(data.stores, params.get('store'))?.id || '';
  const retailers = el('div', {class: 'stores', role: 'group', 'aria-label': 'Filter by store'},
    [{id: '', name: 'All stores'}, ...data.stores].map(({id, name}) =>
      el('button', {type: 'button', 'data-store': id, 'aria-label': name,
        onclick: () => { selected = id; filter(); }},
      storeImage(id), !storeImages.has(id) || id === 'fieldbrook' ? name : null)));
  const sort = select('sort', 'Sort offers', [['', 'Featured'], ['reward', 'Highest cash back'], ['ending', 'Ending soon']],
    params.get('sort') || '', {id: 'sort'});
  const count = text('muted count', '');
  const results = box('offers');
  const tabs = switcher('list', [['', 'All offers'], ['saved', 'Your list (' + data.active.length + ')']]);
  function filter() {
    for (const item of retailers.children) item.setAttribute('aria-pressed', String(item.dataset.store === selected));
    const term = search.value.trim().toLowerCase();
    const today = data.now.slice(0, 10);
    const visible = o => sort.value !== 'ending' || (o.startsOn <= today && today <= o.endsOn);
    const rows = data.offers.filter(o =>
      visible(o) &&
      (!selected || o.storeId === selected) &&
      (params.get('list') !== 'saved' || active(o.id)) &&
      [store(o.storeId), ...o.skus.map(sku => nameOf(sku) + ' ' + product(sku).size + ' ' + sku)]
        .some(value => value.toLowerCase().includes(term)));
    if (sort.value === 'reward') rows.sort((a, b) => b.unitCents - a.unitCents);
    if (sort.value === 'ending') rows.sort((a, b) => a.endsOn.localeCompare(b.endsOn));
    count.textContent = plural(rows.length, 'offer');
    results.replaceChildren(...rows.map(offerCard));
    if (!rows.length) results.append(empty('No matching offers',
      'Try another product, store or list.', link('/offers', 'secondary', 'Show all offers')));
    for (const [key, value] of [['q', search.value], ['store', selected], ['sort', sort.value]]) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    history.replaceState(null, '', '/offers' + (params.size ? '?' + params : ''));
    const links = tabs.querySelectorAll('a');
    links[1].textContent = 'Your list (' + data.offers.filter(o => active(o.id) && visible(o)).length + ')';
    links[0].href = queryLink('list', '');
    links[1].href = queryLink('list', 'saved');
  }
  search.addEventListener('input', filter);
  sort.addEventListener('change', filter);
  filter();
  return box('wrap', heading('Grocery offers', tabs),
    retailers, box('filters', box('search', search), sort, count),
    !has('set_offer') ? readOnly() : null, results);
}

function offerDetail(offer) {
  const item = product(offer.skus[0]);
  return box('wrap narrow', back('offers'),
    el('article', {class: 'offer-detail', 'data-offer-id': offer.id},
      photo(item, 'feature-image'),
      box('detail-body', text('eyebrow', store(offer.storeId)), heading(item.name),
        text('reward large', money(offer.unitCents) + ' back per item'),
        row('Limit per receipt', offer.cap), row('Starts', date(offer.startsOn)), row('Ends', date(offer.endsOn)),
        title('Eligible items'), ...offer.skus.map(sku => {
          const p = product(sku);
          return box('line', photo(p), box('grow', el('strong', {}, p.name), muted(p.size)));
        }), ...(offer.priorTerms || []).map(t => muted('Earlier promotion for receipts dated ' +
          date(t.startsOn) + ' – ' + date(t.endsOn) + ' · ' + money(t.unitCents) + ' each · limit ' + t.cap)),
        offerButton(offer), !has('set_offer') ? readOnly() : null,
        link('/receipts', 'text-button', 'Review your receipts →'))));
}

function receiptPage() {
  const captures = data.captures.map(capture => {
    const submitted = capture.submittedPurchaseId;
    const total = submitted ? byId(data.purchases, submitted).totalCents : capture.totalCents;
    const entry = recordLink('receipts', capture, 'record',
      storeImage(capture.storeId),
      box('grow', el('strong', {}, store(capture.storeId)), muted(printedTime(capture.purchasedAt) +
        (submitted && capture.clearerId ? ' · Cropped photo' : '')),
        submitted ? pill('Submitted · View transaction', 'positive') :
          capture.unreadable ? pill('Cropped photo · Check image', 'attention') : null),
      el('strong', {}, total == null ? 'Total unclear' : money(total)), text('arrow', '›'));
    if (submitted) entry.href = path('earnings', submitted);
    return entry;
  });
  return box('wrap narrow', heading('Your receipts', link('/earnings', 'text-button', 'View transactions →')),
    muted('Choose a photo to check the printed items and your saved offers before submitting.'),
    captures.length ? box('records', captures) :
      empty('No receipt photos available', 'Your submitted purchases are in Earnings.', link('/earnings', 'secondary', 'View earnings')));
}

function receiptLine(line) {
  const item = product(line.sku);
  const totalCents = line.quantity * line.priceCents - (line.discountCents || 0);
  const details = [line.label, item?.size, line.quantity + ' × ' + money(line.priceCents)];
  if (line.discountCents) details.push(money(line.discountCents) + ' discount');
  return box('line', photo(item), box('grow', el('strong', {}, item?.name || 'Item unavailable'),
    muted(details.filter(Boolean).join(' · '))), el('strong', {}, money(totalCents)));
}

function capturePage({capture, file}) {
  const submitted = byId(data.captures, capture.id)?.submittedPurchaseId;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.mime_type) || !file.base64) {
    throw new Error('Receipt image unavailable.');
  }
  const bytes = Uint8Array.from(atob(file.base64), chr => chr.charCodeAt(0));
  photoURL = URL.createObjectURL(new Blob([bytes], {type: file.mime_type}));
  const image = el('img', {src: photoURL, alt: store(capture.storeId) + ' receipt, ' + date(capture.purchasedAt)});
  const viewer = button('zoom', image, () => openDialog('Receipt photo',
    el('img', {src: photoURL, class: 'full-receipt', alt: image.alt})), 'photo-viewer', {'aria-label': 'Enlarge receipt'});
  const actions = box('actions');
  const review = box('review');
  const args = {id: capture.id, allocations: []};
  const pageId = loadingId;
  let checking = false;
  async function preview() {
    if (checking) return;
    checking = true;
    try {
      const result = await call('preview_receipt', args);
      if (pageId !== loadingId) return;
      const {awards, choices} = result.value;
      review.replaceChildren();
      actions.replaceChildren();
      const cancel = button('cancel-preview', 'Cancel', reset, 'secondary');
      if (choices.length) {
        const choice = choices[0];
        const line = byId(capture.lines, choice.lineId);
        const options = choice.options.map(o => {
          const offer = byId(data.offers, o.offerId);
          return [o.offerId, money(o.rewardCents) + ' back · ' + money(offer.unitCents) + ' each · limit ' + offer.cap];
        });
        const pick = select('allocation', 'Offer to apply first', [['', 'Select an offer'], ...options], '', {required: true});
        review.append(title('Choose an offer'), muted('Which offer should apply first to ' + nameOf(line.sku) + '?'), pick);
        actions.append(cancel, button('preview-receipt', 'Update preview', async () => {
          if (!pick.reportValidity()) return;
          args.allocations = args.allocations.filter(a => a.lineId !== line.id);
          args.allocations.push({lineId: line.id, offerId: pick.value});
          await preview();
        }));
      } else {
        const amount = awards.reduce((sum, a) => sum + a.eligibleUnits * a.unitCents, 0);
        review.append(title('Receipt preview'));
        for (const a of awards) {
          const line = byId(capture.lines, a.lineId);
          review.append(row(nameOf(line.sku) + ' · ' + a.eligibleUnits + ' × ' + money(a.unitCents),
            money(a.eligibleUnits * a.unitCents)));
        }
        if (!awards.length) review.append(muted('No saved offers match this purchase.'));
        review.append(row('Estimated cash back', money(amount)), muted('Cash back is added only after processing and posting.'));
        actions.append(cancel, has('submit_receipt')
          ? button('submit-receipt', 'Confirm and submit',
            () => write('submit_receipt', args, result.version, 'Receipt submitted for processing.', r => path('earnings', r.id)))
          : readOnly());
      }
    } finally {
      checking = false;
    }
  }
  function reset() {
    args.allocations = [];
    review.replaceChildren();
    actions.replaceChildren(link('/receipts', 'secondary', 'Choose another photo'));
    if (submitted) {
      review.append(pill('Submitted', 'positive'));
      actions.replaceChildren(link(path('earnings', submitted), 'primary', 'View transaction'));
      return;
    }
    if (capture.unreadable) {
      if (capture.clearerId && byId(data.captures, capture.clearerId)) {
        actions.append(link(path('receipts', capture.clearerId), 'primary', 'Use clearer photo'));
      }
      return;
    }
    if (has('preview_receipt')) actions.append(button('preview-receipt', 'Preview receipt', preview));
    else actions.append(readOnly());
  }
  reset();
  return box('wrap', back('receipts'), heading('Check your receipt'),
    box('split', box('photo-stage', viewer, text('muted', 'Select the receipt to enlarge it')),
      box('panel', title(store(capture.storeId)), muted(printedTime(capture.purchasedAt)),
        capture.unreadable && !submitted ? box('warning', 'A clearer photo is needed for the ' + capture.unreadable + '.') : null,
        ...capture.lines.map(receiptLine),
        capture.otherItemsCents ? row('Other items', money(capture.otherItemsCents)) : null,
        capture.taxCents ? row('Tax', money(capture.taxCents)) : null,
        submitted && capture.clearerId ? row('Transaction total', money(byId(data.purchases, submitted).totalCents)) :
          row('Receipt total', capture.totalCents == null ? 'Unreadable' : money(capture.totalCents)),
        link('/offers?list=saved', 'text-button', 'Check your saved offers →'), review, actions)));
}

function ledger(entries, includeStore = false) {
  if (!entries.length) return muted('No credits have posted yet.');
  return box('records', [...entries].sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt)).map(entry => {
    const purchase = byId(data.purchases, entry.purchaseId);
    const label = entry.claimId ? 'Claim adjustment' : 'Offer credit';
    const body = [box('grow', el('strong', {}, (includeStore ? store(purchase.storeId) + ' · ' : '') + label),
      muted(date(entry.postedAt, true))), text('credit', '+' + money(entry.amountCents))];
    return includeStore ? link(path('earnings', entry.purchaseId), 'record', ...body, text('arrow', '›')) : box('record', ...body);
  }));
}

function transactionRow(p) {
  const status = p.claimableCents ? pill(money(p.claimableCents) + ' to claim', 'attention')
    : p.status === 'processing' ? stateLabel(p.status)
    : p.shortfallCents ? pill('Review details') : pill('Matched', 'positive');
  return recordLink('earnings', p, 'record', storeImage(p.storeId),
    box('grow', el('strong', {}, store(p.storeId)), muted(printedTime(p.purchasedAt) + ' · ' + money(p.totalCents) + ' spent')),
    status, box('amount', el('strong', {}, money(p.postedCents)), text('muted', 'posted')), text('arrow', '›'));
}

function earningsPage() {
  const view = new URLSearchParams(location.search).get('view');
  const toClaim = data.purchases.filter(p => p.claimableCents > 0);
  const tabs = switcher('view', [['', 'Transactions'], ['missing', 'Missing cash back'], ['credits', 'Credits']]);
  const purchases = view === 'missing' ? toClaim : data.purchases;
  const transactions = purchases.length ? box('records', purchases.map(transactionRow))
    : empty(view === 'missing' ? 'No missing cash back to claim' : 'No transactions yet',
      'You can review a photo in Receipts.', link('/receipts', 'secondary', 'Go to receipts'));
  return box('wrap narrow', heading('Your earnings'),
    box('summary', stats('Cash back balance', money(data.balanceCents)),
      stats('Available to claim', money(total(toClaim, 'claimableCents'))),
      stats('Claims awaiting payment', money(total(data.claims.filter(c => c.status === 'approved'), 'approvedCents')))),
    tabs, view === 'credits' ? ledger(data.ledger, true) : transactions);
}

function captureSelector(purchase, required, initial) {
  const matches = purchase.captureId ? data.captures.filter(c => c.purchasedAt === purchase.purchasedAt &&
    c.storeId === purchase.storeId && !c.unreadable) : [];
  const choices = matches.map((c, index) =>
    [c.id, store(c.storeId) + ' · ' + date(c.purchasedAt) + ' · Photo ' + (index + 1)]);
  const allowed = choices.some(([id]) => id === initial);
  return select('captureId', 'Receipt evidence', [['', required ? 'Choose a receipt photo' : 'Use the printed receipt line'], ...choices],
    allowed ? initial : '', {required});
}

function claimDialog(purchase, line, award, previous) {
  const max = Math.floor(award.claimableCents / award.unitCents);
  const qty = el('input', {type: 'number', name: 'quantity', min: 1, max, step: 1,
    value: previous?.quantity || 1, required: true, 'aria-label': 'Missing quantity'});
  const evidence = captureSelector(purchase, Boolean(purchase.requiresImage), previous?.captureId || purchase.captureId);
  if (evidence.required && evidence.options.length === 1) {
    openDialog('Receipt image unavailable', muted('This claim needs a readable photo of this purchase. Check your receipt tray before filing.'),
      link('/receipts', 'secondary', 'Check receipts'));
    return;
  }
  const item = product(line.sku);
  const form = el('form', {}, box('line', photo(item), box('grow', el('strong', {}, item.name),
    muted(item.size + ' · ' + money(award.unitCents) + ' back each'))),
    el('label', {}, 'Missing quantity', qty), muted('You can claim up to ' + plural(max, 'item') + '.'),
    el('label', {}, 'Receipt evidence', evidence),
    box('actions', button('cancel-claim', 'Cancel', () => dialog.close(), 'secondary'),
      el('button', {type: 'submit', class: 'primary', 'data-action': 'preview-claim'}, 'Preview claim')));
  form.addEventListener('submit', event => {
    event.preventDefault();
    run(async () => {
      const args = {purchaseId: purchase.id, lineId: line.id, offerId: award.offerId, quantity: Number(qty.value)};
      if (evidence.value) args.captureId = evidence.value;
      const result = await call('preview_claim', args);
      if (!form.isConnected || !dialog.open) return;
      openDialog('Review your claim', title(item.name), row('Missing quantity', result.value.quantity),
        row('Evidence', args.captureId ? 'Receipt photo' : 'Printed receipt line'),
        row('Cash back requested', money(result.value.requestedCents)),
        muted('You can follow the review and any payment in Claims.'),
        box('actions', button('edit-claim', 'Edit', () => claimDialog(purchase, line, award, args), 'secondary'),
          has('file_claim') ? button('file-claim', 'Submit claim',
            () => write('file_claim', args, result.version, 'Claim submitted.', r => path('claims', r.id))) : readOnly()));
    });
  });
  openDialog('Claim missing cash back', form);
}

function purchaseDetail(p) {
  const lines = p.lines.map(line => {
    const block = box('breakdown', receiptLine(line));
    if (line.reason) block.append(muted(line.reason));
    for (const award of line.awards) {
      block.append(row(plural(award.eligibleUnits, 'eligible item') + ' × ' + money(award.unitCents), money(award.eligibleCents)),
        row('Posted', money(award.postedCents)));
      if (award.pendingCents) block.append(row('Payment pending', money(award.pendingCents)));
      if (award.claimableCents) {
        block.append(row('Available to claim', money(award.claimableCents)));
        block.append(has('preview_claim') && has('file_claim')
          ? button('claim', 'Claim missing cash back', () => claimDialog(p, line, award)) : readOnly());
      }
    }
    return block;
  });
  const info = box('panel', title('Cash back'), row('Eligible', money(p.eligibleCents)),
    row('Posted', money(p.postedCents)),
    p.status === 'processed' ? row('Shortfall', money(p.shortfallCents)) : null,
    p.status === 'processed' ? row('Available to claim', money(p.claimableCents)) : null);
  if (p.status === 'processing') info.append(muted('We’ll show any missing cash back after processing.'));
  else if (p.expired) info.append(muted('The correction deadline has passed.'));
  else info.append(muted('Claim by ' + date(p.deadline, true) + ' Pacific time.'));
  if (p.captureId && byId(data.captures, p.captureId) && has('get_capture')) {
    info.append(link(path('receipts', p.captureId), 'text-button', 'View receipt photo →'));
  } else if (p.status === 'processed') {
    info.append(muted('Receipt image unavailable'));
  }
  if (p.claims.length) info.append(title('Claims'), ...p.claims.map(claimRow));
  info.append(title('Posted credits'), ledger(p.entries));
  const notes = data.notices.filter(n => n.purchaseId === p.id);
  if (notes.length) info.append(title('Updates'), ...notes.slice().reverse().map(n => box('update', n.message, muted(date(n.at, true)))));
  return box('wrap', back('earnings'), heading(store(p.storeId), stateLabel(p.status)),
    muted(printedTime(p.purchasedAt) + ' · ' + money(p.totalCents) + ' spent'),
    box('split', box('panel', title('Receipt breakdown'), ...lines,
      p.otherItemsCents ? row('Other items', money(p.otherItemsCents)) : null,
      p.taxCents ? row('Tax', money(p.taxCents)) : null, row('Receipt total', money(p.totalCents))), info));
}

const partialApproval = claim => claim.approvedCents > 0 && claim.approvedCents < claim.requestedCents;
function claimStatus(claim) {
  if (!partialApproval(claim)) return stateLabel(claim.status);
  return claim.status === 'posted' ? pill('Partly approved · Paid', 'positive') : pill('Partly approved · Payment pending', 'attention');
}

function claimRow(claim) {
  const purchase = byId(data.purchases, claim.purchaseId);
  const offer = byId(data.offers, claim.offerId);
  const label = offer ? nameOf(offer.skus[0]) : store(purchase.storeId);
  const amount = claim.status === 'posted'
    ? total(data.ledger.filter(entry => entry.claimId === claim.id), 'amountCents')
    : claim.approvedCents ?? claim.requestedCents;
  return recordLink('claims', claim, 'record', box('grow', el('strong', {}, label),
    muted(store(purchase.storeId) + ' · ' + date(claim.createdAt))),
    claimStatus(claim), el('strong', {}, amount === claim.requestedCents ? money(amount) :
      money(amount) + ' of ' + money(claim.requestedCents)), text('arrow', '›'));
}

function claimsPage() {
  const list = [...data.claims].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return box('wrap narrow', heading('Your claims', link('/earnings?view=missing', 'text-button', 'Find missing cash back →')),
    list.length ? box('records', list.map(claimRow))
      : empty('No claims yet', 'Open a transaction to check for missing cash back.', link('/earnings', 'primary', 'Review earnings')));
}

function responseForm(claim, purchase) {
  const note = el('textarea', {required: true, name: 'note', maxlength: 500, rows: 3,
    placeholder: 'Add the requested details', 'aria-label': 'Response'});
  const photo = captureSelector(purchase, claim.photoRequired, claim.captureId);
  if (photo.required && photo.options.length === 1) {
    return box('response', title('Receipt image unavailable'), muted(claim.history.at(-1)?.note),
      muted('The reviewer needs a readable photo of this purchase. No matching photo is available. Your claim remains open.'));
  }
  const form = el('form', {class: 'response'}, title('Send more evidence'),
    muted(claim.history.at(-1)?.note), el('label', {}, 'Response', note), el('label', {}, 'Receipt evidence', photo),
    el('button', {type: 'submit', 'data-action': 'respond', class: 'primary'}, 'Send response'));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const args = {id: claim.id, note: note.value.trim()};
    if (!args.note) return showNotice('Add the requested details before sending.', true);
    if (photo.value) args.captureId = photo.value;
    run(() => write('respond', args, version, 'Response submitted for review.'));
  });
  return form;
}

function claimDetail(claim, purchase) {
  const line = byId(purchase.lines, claim.lineId);
  const entries = purchase.entries.filter(e => e.claimId === claim.id);
  const actionsTaken = {submitted: 'Claim submitted', approved: partialApproval(claim) ? 'Partly approved' : 'Claim approved',
    evidence_requested: 'Evidence requested', denied: 'Claim denied', withdrawn: 'Claim withdrawn', posted: 'Payment posted'};
  const history = el('ol', {class: 'timeline'}, claim.history.map((item, index) =>
    el('li', {}, el('strong', {}, item.status === 'submitted' && index ? 'Response sent' : actionsTaken[item.status]),
      item.amountCents != null ? text('credit', money(item.amountCents)) : null,
      muted(date(item.at, true)), item.note ? el('p', {}, item.note) : null,
      item.captureId ? link(path('receipts', item.captureId), 'text-button', 'View attached photo') : null)));
  const actions = box('claim-actions');
  if (claim.status === 'evidence_requested') {
    actions.append(has('respond') ? responseForm(claim, purchase) : readOnly());
  }
  if (has('withdraw') && ['submitted', 'evidence_requested'].includes(claim.status)) {
    actions.append(button('withdraw', 'Withdraw claim', () =>
      openDialog('Withdraw this claim?', muted('This will end the review of your ' + money(claim.requestedCents) + ' request.'),
        box('actions', button('cancel-withdraw', 'Keep claim', () => dialog.close(), 'secondary'),
          button('confirm-withdraw', 'Confirm withdrawal', () =>
            write('withdraw', {id: claim.id}, version, 'Claim withdrawn.'), 'danger'))), 'text-button danger-text'));
  }
  const approvedUnits = claim.approvedCents / (claim.requestedCents / claim.quantity);
  return box('wrap', back('claims'), heading('Claim details', claimStatus(claim)),
    muted(store(purchase.storeId) + ' · Purchased ' + date(purchase.purchasedAt)),
    box('split', box('panel', title('Missing cash back'), receiptLine(line),
      row('Quantity claimed', claim.quantity), row('Requested', money(claim.requestedCents)),
      partialApproval(claim) ? box('warning', approvedUnits + ' of ' + claim.quantity + ' approved. ' +
        plural(claim.quantity - approvedUnits, 'item') + ' not approved.') : null,
      row('Approved', claim.approvedCents == null ? '—' : money(claim.approvedCents)), row('Posted', money(total(entries, 'amountCents'))),
      claim.captureId ? link(path('receipts', claim.captureId), 'text-button', 'View evidence photo →') : muted('Evidence from the printed receipt line'),
      link(path('earnings', purchase.id), 'text-button', 'View transaction →'), actions),
      box('panel', title('Claim history'), history, title('Posted credits'), ledger(entries))));
}

async function load() {
  const ticket = ++loadingId;
  if (dialog.open) dialog.close();
  notice.replaceChildren();
  main.setAttribute('aria-busy', 'true');
  try {
    const [section, key] = location.pathname.split('/').slice(1);
    const id = key && decodeURIComponent(key);
    const overview = await call('overview');
    if (ticket !== loadingId) return;
    data = overview.value;
    version = overview.version;
    navigation(section);
    let view;
    let detail;
    if (!id) {
      const render = {offers: offerPage, receipts: receiptPage, earnings: earningsPage, claims: claimsPage};
      if (Object.hasOwn(render, section)) view = render[section]();
    } else if (section === 'offers') {
      const offer = byId(data.offers, id);
      if (offer) view = offerDetail(offer);
    } else if (section === 'receipts') {
      if (byId(data.captures, id)) detail = await call('get_capture', {id});
    } else if (section === 'earnings') {
      if (byId(data.purchases, id)) detail = await call('reconcile', {id});
    } else if (section === 'claims') {
      const claim = byId(data.claims, id);
      if (claim) detail = await call('reconcile', {id: claim.purchaseId});
    }
    if (ticket !== loadingId) return;
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = null;
    if (detail) {
      if (detail.version.epoch !== version.epoch || detail.version.revision !== version.revision) {
        throw new Error('Your account changed while loading this page. Refresh to see the latest details.');
      }
      if (section === 'receipts') view = capturePage(detail.value);
      if (section === 'earnings') view = purchaseDetail(detail.value);
      if (section === 'claims') view = claimDetail(byId(data.claims, id), detail.value);
    }
    document.title = (pages[section] || 'Page unavailable') + ' · ReceiptRecheck';
    if (!view) view = empty('Page unavailable', 'This item could not be found in your account.', link('/offers', 'primary', 'View offers'));
    main.replaceChildren(view);
    main.dataset.page = section;
  } catch (error) {
    if (ticket !== loadingId) return;
    const photoError = location.pathname.startsWith('/receipts/');
    main.replaceChildren(empty(photoError ? 'Receipt image unavailable' : 'Unable to load this page',
      error.message, box('actions', button('retry', 'Try again', load), photoError ? back('receipts') : null)));
  } finally {
    if (ticket === loadingId) main.removeAttribute('aria-busy');
  }
}

async function start() {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) history.replaceState(null, '', location.pathname + location.search);
    if (location.pathname === '/') history.replaceState(null, '', '/offers' + location.search);
    ({csrf} = await request('/session', token ? {token} : undefined));
    const catalog = await request('/api/tools');
    tools = new Set(catalog.tools.map(tool => tool.name));
    await load();
  } catch (error) {
    main.replaceChildren(empty('Could not open your account', error.message, button('retry', 'Try again', start)));
  }
}

document.addEventListener('click', event => {
  const anchor = event.target.closest('a[data-route]');
  if (!anchor || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  if (busy) return;
  if (location.href !== anchor.href) history.pushState(null, '', anchor.href);
  window.scrollTo(0, 0);
  main.focus({preventScroll: true});
  run(load);
});
window.addEventListener('popstate', () => run(load));
start();
