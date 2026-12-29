// VowPlan GUI controller for the shared Web Host.
// Served at /app.js; imports the host's shared client (/shared/client.js) for
// DOM helpers and talks to the same MCP state the agent uses via /api/call.
// Booking happens only from the confirm control on a prepared-terms panel:
// it sends the user_confirmation attestation the book tools require.
import { el } from '/shared/client.js';
import { VIEWS, money, moneyExact, day, fmt, plural, statusLabel, CATEGORIES, dietaryLabel, MAX_AMOUNT, MAX_NAME } from '/src/view.js';

let csrf = '', version = null, wedding = null, credits = {}, creditList = [], showCredits = false;
const state = { route: null, query: '', sort: 'recommended', category: 'all', status: 'all' };
// Unsaved form input. Every action redraws the page, so what the user has
// typed or ticked is kept here until it is saved, not only in the fields.
const drafts = { guest: { name: '', diet: '' }, budget: {}, ack: {} };
const $app = document.querySelector('#app');

// No answer: the connection failed or broke off, so nobody here knows
// whether the App did what was asked.
const noAnswer = () => Object.assign(Error('VowPlan did not answer. Check your connection and try again.'),
  { code: 'no_answer' });
async function request(url, method = 'GET', value) {
  let r, out;
  try {
    r = await fetch(url, { method, signal: AbortSignal.timeout(30000),
      headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
      ...(method === 'POST' ? { body: JSON.stringify(value) } : {}) });
    out = await r.json();
  } catch { throw noAnswer(); }
  if (r.status === 401) throw Error('Your session has ended. Open the access link again.');
  if (r.status === 403) throw Error(out.error || 'This is not allowed here.');
  if (!r.ok) throw noAnswer();
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  // Answers can arrive out of order; an older one never replaces a newer.
  if (r.version && (!version || r.version.epoch > version.epoch ||
      (r.version.epoch === version.epoch && r.version.revision >= version.revision))) {
    version = r.version;
    if (r.wedding) wedding = r.wedding;
  }
  if (!['ok', 'committed', 'ready'].includes(r.status))
    throw Object.assign(Error(r.message || r.status), { code: r.status });
  return r;
}
// Writes that got no answer, by what they ask for. Trying the same thing
// again sends the very same request (request_id and version), so the App
// answers with the first result instead of doing it a second time.
const unanswered = new Map();
const INVITE = 'vowplan.guests.invite';
const forgetUnanswered = test => { for (const [key, sent] of unanswered) if (test(sent)) unanswered.delete(key); };
async function write(name, args) {
  const key = JSON.stringify([name, args]);
  const sent = unanswered.get(key) || { name, stamp: { expected_version: version,
    request_id: 'web-' + crypto.randomUUID() } };
  unanswered.set(key, sent);
  try {
    const r = await call(name, { ...args, ...sent.stamp });
    // The plan has moved on, so an older unanswered change is not repeated
    // but asked for anew. An invitation stays tied to its filled-in form.
    forgetUnanswered(x => x === sent || x.name !== INVITE);
    return r;
  } catch (e) {
    if (e.code !== 'no_answer') { unanswered.delete(key); throw e; }
    throw Object.assign(Error('VowPlan did not answer, so this may or may not have been saved. '
      + 'Try the same step again: it will not be done twice.'), { code: e.code });
  }
}

function routeFromHash() {
  const r = location.hash.replace('#/', '').replace('#', '');
  return VIEWS.some(v => v.route === r) ? r : 'vp-venue-list';
}

// --- Presses and keyboard focus ---------------------------------------
// Every button is made here. Its key names the control across redraws:
// focus returns to it, and a redraw can tell whether the control now under
// the pointer is still the one that was pressed.
const SETTLE_MS = 800; // a second press this soon still belongs to the first
let pressedAt = null;
const byKey = key => document.querySelector('[data-focus-key="' + key + '"]');
const isPaused = b => b.getAttribute('aria-disabled') === 'true';
// Paused, not disabled: a disabled button would drop the keyboard focus.
const pause = b => b.setAttribute('aria-disabled', 'true');
const resume = b => b.removeAttribute('aria-disabled');
const settle = b => { pause(b); setTimeout(() => resume(b), SETTLE_MS); };
function button(label, key, cls, onPress, attrs = {}) {
  const b = el('button', { type: 'button', class: cls, 'data-focus-key': key, ...attrs }, label);
  b.addEventListener('click', e => {
    // detail counts the clicks of a double click; 0 is the keyboard.
    if (isPaused(b) || e.detail > 1) return;
    pressedAt = e.detail ? { x: e.clientX, y: e.clientY, key } : null;
    onPress();
  });
  // A held-down Enter is one press, not many.
  b.addEventListener('keydown', e => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); });
  return b;
}
// If a redraw put another button under the pointer, that button waits a
// moment, so the second half of a double click cannot press it.
function settleUnderPointer() {
  if (!pressedAt) return;
  const b = document.elementFromPoint(pressedAt.x, pressedAt.y)?.closest('button');
  if (b && b.getAttribute('data-focus-key') !== pressedAt.key) settle(b);
  pressedAt = null;
}
// Where the focus goes after a redraw: the same control or, if that is gone,
// the title of the card, row or section it was in, then the page title.
function focusTrail() {
  const at = document.activeElement, trail = [];
  if (!at || !$app.contains(at)) return trail;
  trail.push(at.getAttribute('data-focus-key'));
  for (let n = at.closest('[data-focus-home]'); n; n = n.parentElement?.closest('[data-focus-home]'))
    trail.push(n.getAttribute('data-focus-home'));
  return Object.assign([...trail.filter(Boolean), 'page'], { caret: at.selectionStart });
}
function restoreFocus(trail) {
  for (const key of trail) {
    const n = byKey(key);
    if (!n || n.disabled) continue;
    n.focus({ preventScroll: true });
    if (key === trail[0] && trail.caret != null) n.setSelectionRange?.(trail.caret, trail.caret);
    return;
  }
}
// A title that can take the focus when the control next to it is gone.
const title = (tag, key, ...text) => el(tag, { tabindex: '-1', 'data-focus-key': key }, ...text);

// The page frame stays; only its parts are redrawn. The status line is never
// replaced, so screen readers announce it, and it sticks to the bottom of the
// window (style.css), so it is in view wherever the page is scrolled to.
const $head = el('header', { class: 'masthead' });
const $body = el('div', {});
const $status = el('p', { class: 'status-line', id: 'status', role: 'status', 'aria-live': 'polite' });
const $foot = el('footer', { class: 'foot' });
const $main = el('main', { class: 'wrap', 'data-focus-home': 'page' }, $body, $status);
function shell(main) {
  const trail = focusTrail();
  const view = VIEWS.find(v => v.route === state.route);
  const nav = el('nav', { class: 'mainnav', 'aria-label': 'Wedding planning' },
    VIEWS.map(v => el('a', { href: '#/' + v.route, 'data-focus-key': 'nav-' + v.route,
      'aria-current': v.route === state.route ? 'page' : false }, v.label)));
  const heroPic = state.route === 'vp-vendor-list' ? 'celebration-03.jpg'
    : state.route === 'vp-rsvp' ? 'celebration-01.jpg'
    : state.route === 'vp-guest-list' ? 'celebration-04.jpg'
    : state.route === 'vp-budget' ? 'planner-03.jpg'  : 'celebration-02.jpg';
  $head.replaceChildren(
    el('div', { class: 'utility' }, wedding ? wedding.couple_names.join(' & ') + ' · ' + day(wedding.wedding_date, wedding.timezone) : 'Your wedding, planned'), el('div', { class: 'topbar' },
      el('a', { class: 'logo', href: '#/vp-venue-list', 'data-focus-key': 'logo' }, 'Vow', el('span', {}, 'Plan')),
      nav),
    el('section', { class: 'hero' }, el('div', { class: 'hero-inner' },
      el('div', { class: 'hero-text' }, title('h1', 'page', view.heading), el('p', {}, view.sub)),
      el('figure', { class: 'hero-figure' },
        el('img', { src: '/pictures/' + heroPic, alt: 'A wedding celebration' }),
        credits[heroPic] ? el('figcaption', { class: 'photo-credit' },
          'Photo: ' + credits[heroPic]) : null))));
  $body.replaceChildren(main);
  drawFoot();
  if (!$main.isConnected) $app.replaceChildren($head, $main, $foot);
  if ($body.querySelector('#listing')) renderListOnly();
  restoreFocus(trail);
  settleUnderPointer();
}
function drawFoot() {
  $foot.replaceChildren(...[
    el('p', {}, 'Confirm the exact terms on the panel before booking.'),
    creditList.length ? el('div', {},
      button('Photo credits', 'photo-credits', 'btn ghost', () => {
        // Only the footer changes, so only the footer is redrawn.
        showCredits = !showCredits; drawFoot(); byKey('photo-credits').focus({ preventScroll: true });
      }, { 'aria-expanded': String(showCredits) }),
      showCredits ? el('ul', { class: 'credits' }, creditList.map(c => {
        const author = c.license && c.attribution.endsWith(' — ' + c.license)
          ? c.attribution.slice(0, -(' — ' + c.license).length) : c.attribution;
        return el('li', {}, (c.depicts ? c.depicts[0].toUpperCase() + c.depicts.slice(1) : 'Wedding photograph')
          + ' — ' + author + ' — ',
          c.license_url
            ? el('a', { href: c.license_url, target: '_blank', rel: 'noreferrer' }, c.license)
            : c.license,
          ' · ',
          el('a', { href: c.source_url, target: '_blank', rel: 'noreferrer' }, 'source'));
      })) : null) : null].filter(Boolean));
}
function say(text, isError = false) {
  $status.textContent = text; $status.className = 'status-line' + (isError ? ' error' : '');
}
let actInFlight = false, lastDone = 0;
async function act(fn, done, focusKey) {
  if (actInFlight) return; // double click / double Enter: second press is a no-op
  actInFlight = true; say('');
  const paused = [...document.querySelectorAll('button')].filter(b => !isPaused(b));
  paused.forEach(pause);
  try {
    await fn(); await render(); if (done) say(done);
    if (focusKey) byKey(focusKey)?.focus({ preventScroll: true });
    lastDone = Date.now();
  } catch (e) {
    if (e.code === 'stale_version' || e.code === 'version_conflict' || /stale/i.test(e.message || '')) {
      await render();
      say('This page was out of date and has been refreshed — please try again.', true);
    } else {
      paused.forEach(resume);
      say(e.message, true);
    }
  } finally { actInFlight = false; }
}
// A question in place of the button that asks it. Both answers wait a moment
// and neither takes the focus, so a double click, a double Enter or a held
// key leaves the question open; only a separate press answers it. Escape or
// `keep` puts the button back, with the focus on it.
function ask(opener, prompt, yesLabel, keepLabel, onYes) {
  const key = opener.getAttribute('data-focus-key');
  const box = el('span', { class: 'row-actions question', role: 'group', 'aria-label': prompt, tabindex: '-1',
    'data-focus-key': 'ask-' + key });
  const close = () => {
    if (!box.isConnected || actInFlight) return;
    box.replaceWith(opener); opener.focus({ preventScroll: true }); settleUnderPointer();
  };
  const yes = button(yesLabel, 'yes-' + key, 'btn primary', onYes);
  const keep = button(keepLabel, 'keep-' + key, 'btn ghost', close);
  box.append(el('span', { class: 'meta' }, prompt), yes, keep);
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  opener.replaceWith(box);
  settle(yes); settle(keep); pressedAt = null;
  box.focus({ preventScroll: true });
}

function termsPanel(item, kind) {
  const t = item.prepared_terms || {};
  const amount = t.amount_cents ?? item.price_cents;
  const date = t.date || wedding?.wedding_date;
  // The tick belongs to these exact terms: newly prepared ones start unticked.
  const ackKey = [version?.epoch, item.prepared_confirmation_id, item.prepared_confirmation_version ?? 1].join(':');
  const acked = !!drafts.ack[ackKey];
  const box = el('input', { type: 'checkbox', id: 'ack-' + item.id, 'data-focus-key': 'ack-' + item.id, checked: acked });
  const btn = button('Confirm booking', 'confirm-' + item.id, 'btn primary', () => act(async () => {
    await write(kind === 'venue' ? 'vowplan.venues.book' : 'vowplan.vendors.book', {
      prepared_confirmation_id: item.prepared_confirmation_id,
      prepared_confirmation_version: item.prepared_confirmation_version ?? 1,
      user_confirmation: { source: '0987c9883803851a67ae51c7b9ffac16f9b52b5e02e2e3ea47da770f22d806d0', confirmed: true,
        acknowledged_amount_cents: amount, acknowledged_date: date },
    });
  }, item.name + ' is booked. The amount is committed in your budget.'), { disabled: !acked });
  box.addEventListener('change', () => { drafts.ack[ackKey] = box.checked; btn.disabled = !box.checked; });
  const decline = button('Decline', 'decline-' + item.id, 'btn ghost', () => act(async () => {
    await write(kind === 'venue' ? 'vowplan.venues.cancel' : 'vowplan.vendors.cancel',
      kind === 'venue' ? { venue_id: item.id } : { vendor_id: item.id });
  }, 'Confirmation declined; nothing was booked.'));
  return el('div', { class: 'terms' },
    el('h3', {}, 'Confirm these exact terms'),
    el('ul', {},
      el('li', {}, 'Amount: ' + moneyExact(amount)),
      el('li', {}, 'Wedding date: ' + day(date, wedding?.timezone)),
      t.location ? el('li', {}, 'Location: ' + t.location) : null,
      t.capacity ? el('li', {}, 'Capacity: up to ' + fmt(t.capacity) + ' guests') : null,
      t.price_note ? el('li', {}, 'Pricing: ' + t.price_note) : null,
      item.prepared_expires_at ? el('li', {}, 'Please confirm by ' + day(item.prepared_expires_at, wedding?.timezone)) : null),
    el('label', { for: 'ack-' + item.id }, box,
      el('span', {}, 'I confirm this booking at ' + moneyExact(amount) + ' for ' + day(date, wedding?.timezone) + '.')),
    el('div', { class: 'card-actions' }, btn, decline));
}

let bookedVenue = null; // set from the unfiltered venue list in renderListOnly
function listingCard(item, kind) {
  const actions = el('div', { class: 'card-actions' });
  const idArg = kind === 'venue' ? { venue_id: item.id } : { vendor_id: item.id };
  // One booked venue per wedding: other venues get no Prepare/Confirm
  // control (the App would always refuse), just a plain line instead.
  const blockedByBooking = kind === 'venue' && bookedVenue && bookedVenue.id !== item.id;
  // 'expired' is the list's derived status for a hold whose time has
  // passed (also after a clock-only advance): offer Hold this date again,
  // never Prepare booking against the lapsed hold.
  if (kind === 'venue' && ['available', 'expired'].includes(item.status)) {
    actions.append(button('Hold this date', 'hold-' + item.id, 'btn', () => act(
      () => write('vowplan.venues.hold', idArg), 'Date held at ' + item.name + '.')));
  }
  if (!blockedByBooking &&
      ((kind === 'venue' && item.status === 'held') || (kind === 'vendor' && item.status === 'available'))) {
    actions.append(button('Prepare booking', 'prepare-' + item.id, 'btn primary', () => act(() => write(
      kind === 'venue' ? 'vowplan.venues.prepare_confirmation' : 'vowplan.vendors.prepare_confirmation',
      idArg), 'Terms prepared for ' + item.name + ' — review and confirm them on the card.')));
  }
  // Once the wedding date has passed a booked booking can no longer be
  // cancelled (the App refuses it too): offer no Cancel booking control,
  // just say so. Releasing a hold stays available.
  if (item.status === 'booked' && wedding?.wedding_passed) {
    actions.append(el('p', { class: 'meta' },
      'The wedding date has passed; this booking can no longer be cancelled.'));
  } else if (['held', 'booked'].includes(item.status)) {
    const booked = item.status === 'booked';
    const doCancel = () => act(() => write(
      kind === 'venue' ? 'vowplan.venues.cancel' : 'vowplan.vendors.cancel', idArg),
      booked ? 'Booking cancelled; the budget commitment was released.' : 'Hold released.');
    const cancel = button(booked ? 'Cancel booking' : 'Release hold', 'cancel-' + item.id, 'btn ghost', () => {
      if (!booked) { doCancel(); return; }
      ask(cancel, 'Cancel the booking with ' + item.name + '?', 'Yes, cancel booking', 'Keep booking', doCancel);
    });
    actions.append(cancel);
  }
  if (blockedByBooking && !wedding?.wedding_passed && ['held', 'prepared_confirmation'].includes(item.status)) {
    actions.append(el('p', { class: 'meta one-venue-note' },
      'Cancel your booking with ' + bookedVenue.name + ' to book this venue.'));
    if (item.status === 'prepared_confirmation') {
      actions.append(button('Decline', 'decline-' + item.id, 'btn ghost', () => act(
        () => write('vowplan.venues.cancel', idArg), 'Confirmation declined; nothing was booked.')));
    }
  }
  const pillClass = item.status === 'booked' ? 'pill booked'
    : ['held', 'prepared_confirmation', 'expired'].includes(item.status) ? 'pill held' : 'pill';
  const pic = item.picture || 'celebration-03.jpg';
  return el('article', { class: 'card', 'data-focus-home': item.id },
    el('img', { class: 'photo', src: '/pictures/' + pic, alt: item.name, loading: 'lazy' }),
    credits[pic] ? el('p', { class: 'photo-credit' }, 'Photo: ' + credits[pic]) : null,
    el('div', { class: 'card-body' },
      el('span', { class: pillClass }, statusLabel(item.status)),
      title('h2', item.id, item.name),
      el('div', { class: 'meta' },
        [item.category_label, item.location].filter(Boolean).join(' · ')),
      item.rating ? el('div', { class: 'meta' },
        el('span', { class: 'rating' }, '★ ' + Number(item.rating).toFixed(1)),
        item.reviews ? ' (' + fmt(item.reviews) + ' reviews)' : '') : null,
      el('div', { class: 'price' }, item.price_note || ('Starts at ' + money(item.price_cents))),
      kind === 'venue' && item.capacity
        ? el('div', { class: 'meta' }, 'Up to ' + fmt(item.capacity) + ' guests') : null,
      item.status === 'held' && item.hold_expires_at
        ? el('div', { class: 'meta' }, 'Hold expires ' + day(item.hold_expires_at, wedding?.timezone)) : null,
      item.status === 'expired' && item.hold_expires_at
        ? el('div', { class: 'meta' }, 'Hold expired ' + day(item.hold_expires_at, wedding?.timezone)
            + ' — hold the date again to book this venue.') : null,
      // A confirmation that lapsed on a clock-only advance: the list
      // reports it back at held (venue, hold still valid) or available
      // (vendor) with confirmation_expired, so the card offers Prepare
      // booking again and never Confirm booking against lapsed terms.
      item.confirmation_expired && item.status !== 'expired'
        ? el('div', { class: 'meta' }, 'Prepared terms expired '
            + day(item.prepared_expires_at, wedding?.timezone)
            + ' — prepare the booking again to review fresh terms.') : null,
      item.status === 'prepared_confirmation' && !blockedByBooking ? termsPanel(item, kind) : null,
      actions));
}

function toolbar(placeholder, extra) {
  const search = el('input', { class: 'search', type: 'search', placeholder,
    'aria-label': placeholder, 'data-focus-key': 'search', value: state.query });
  search.addEventListener('input', () => { state.query = search.value; renderListOnly(); });
  const refresh = button('Refresh', 'refresh', 'btn ghost', () => reload());
  return el('div', { class: 'vp-toolbar' }, search, extra || null, refresh);
}
let currentItems = [], currentKind = 'venue';
function renderListOnly() {
  const host = document.querySelector('#listing');
  if (!host) return;
  bookedVenue = currentKind === 'venue'
    ? currentItems.find(x => x.status === 'booked') || null : null;
  let items = currentItems.filter(x =>
    (state.category === 'all' || x.category === state.category) &&
    (state.status === 'all' || x.status === state.status) &&
    (!state.query || (x.name + ' ' + (x.location || '') + ' ' + (x.category_label || ''))
      .toLowerCase().includes(state.query.toLowerCase())));
  const by = { 'price-asc': (a, b) => a.price_cents - b.price_cents,
    'price-desc': (a, b) => b.price_cents - a.price_cents,
    capacity: (a, b) => (b.capacity || 0) - (a.capacity || 0),
    name: (a, b) => a.name.localeCompare(b.name),
    recommended: (a, b) => (b.rating || 0) - (a.rating || 0) };
  items = [...items].sort(by[state.sort] || by.recommended);
  host.replaceChildren(
    el('p', { class: 'count-line', tabindex: '-1', 'data-focus-key': 'listing' }, plural(items.length, currentKind)),
    items.length ? el('div', { class: 'grid' }, items.map(x => listingCard(x, currentKind)))
      : el('div', { class: 'empty' }, 'Nothing matches — try a different search or filter.'));
}

// The promo band the original vendors page shows under its hero: book a
// vendor, get 65% off save the dates, with a real credited photograph of
// a save-the-date card. The button starts no purchase; it says so.
function promoCard() {
  const btn = button('Shop save the dates', 'save-the-dates', 'btn primary', () => say(
    'Save-the-date ordering is not open here yet — book a vendor and your 65% discount will be waiting when it is.'));
  return el('section', { class: 'promo', 'aria-label': 'Save the dates offer' },
    el('div', { class: 'promo-text' },
      el('h2', {}, 'Book a vendor on VowPlan and get ',
        el('strong', {}, '65% off save the dates'), '.'),
      el('p', { class: 'meta' },
        'Terms apply. The discount is applied when you order save the dates after booking a vendor.'),
      btn),
    el('figure', { class: 'promo-figure' },
      el('img', { src: '/pictures/save-the-date-01.jpg',
        alt: 'A save-the-date card beside a calendar with the wedding day marked' }),
      credits['save-the-date-01.jpg'] ? el('figcaption', { class: 'photo-credit' },
        'Photo: ' + credits['save-the-date-01.jpg']) : null));
}

async function listingView(kind) {
  const r = await call(kind === 'venue' ? 'vowplan.venues.list' : 'vowplan.vendors.list', { limit: 100 });
  return () => drawListing(kind, r);
}
function drawListing(kind, r) {
  if (state.listingKind && state.listingKind !== kind) {
    state.query = ''; state.sort = 'recommended'; state.status = 'all'; state.category = 'all';
  }
  state.listingKind = kind;
  currentItems = r.items; currentKind = kind;
  const sort = el('select', { 'aria-label': 'Sort listings', 'data-focus-key': 'sort' },
    [['recommended', 'Recommended'], ['price-asc', 'Price: low to high'],
     ['price-desc', 'Price: high to low'],
     // Only venues have a capacity.
     ...(kind === 'venue' ? [['capacity', 'Capacity']] : []), ['name', 'Name']]
      .map(([v, label]) => el('option', { value: v, selected: state.sort === v ? true : false }, label)));
  sort.addEventListener('change', () => { state.sort = sort.value; renderListOnly(); });
  const statusSel = el('select', { 'aria-label': 'Filter by status', 'data-focus-key': 'status-filter' },
    [['all', 'All statuses'], ['available', 'Available'],
     ...(kind === 'venue' ? [['held', 'On hold'], ['expired', 'Hold expired']] : []),
     ['prepared_confirmation', 'Awaiting confirmation'], ['booked', 'Booked']]
      .map(([v, label]) => el('option', { value: v, selected: state.status === v ? true : false }, label)));
  statusSel.addEventListener('change', () => { state.status = statusSel.value; renderListOnly(); });
  const chips = kind === 'vendor' ? el('div', { class: 'chips', role: 'group', 'aria-label': 'Vendor category' },
    CATEGORIES.map(([v, label]) => button(label, 'category-' + v, 'chip',
      () => { state.category = v; reload(); }, { 'aria-pressed': String(state.category === v) }))) : null;
  shell(el('div', {},
    kind === 'vendor' ? promoCard() : null,
    toolbar(kind === 'venue' ? 'Search venues or places' : 'Search vendors or places',
      el('span', { class: 'toolbar-selects' }, sort, statusSel)),
    chips, el('div', { id: 'listing', 'data-focus-home': 'listing' })));
}

// Attending / Declined for one guest. The pressed one shows the reply on
// record; the row stays where it is, so another press only reaches it again.
function replyButtons(g) {
  const reply = (label, status, done) => button(label, status + '-' + g.id,
    status === 'attending' ? 'primary' : '', () => act(async () => {
      await write('vowplan.guests.rsvp', { guest_id: g.id, rsvp_status: status });
      answeredHere.add(g.id);
    }, g.name + done), { 'aria-pressed': String(g.rsvp_status === status) });
  return [reply('Attending', 'attending', ' is attending.'), reply('Declined', 'declined', ' declined.')];
}
// Guests answered since this page was opened: RSVP keeps their rows in place.
const answeredHere = new Set();

async function guestsView() {
  const r = await call('vowplan.guests.list', { limit: 200 });
  return () => drawGuests(r);
}
function drawGuests(r) {
  const guests = r.items.filter(g => g.status !== 'removed');
  const nameInput = el('input', { type: 'text', id: 'guest-name', placeholder: 'Guest name', 'aria-label': 'Guest name',
    'data-focus-key': 'guest-name', value: drafts.guest.name });
  // A changed form is a new invitation, not another try at the last one.
  const newInvite = () => forgetUnanswered(x => x.name === INVITE);
  nameInput.addEventListener('input', () => { drafts.guest.name = nameInput.value; newInvite(); });
  const dietSel = el('select', { 'aria-label': 'Dietary needs', 'data-focus-key': 'guest-diet' },
    [['', 'No dietary needs'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'],
     ['gluten-free', 'Gluten-free'], ['nut allergy', 'Nut allergy'], ['halal', 'Halal'], ['kosher', 'Kosher']]
      .map(([v, label]) => el('option', { value: v, selected: drafts.guest.diet === v }, label)));
  dietSel.addEventListener('change', () => { drafts.guest.diet = dietSel.value; newInvite(); });
  const addGuest = () => {
    const sent = nameInput.value;
    if (!sent.trim()) {
      // The second half of a double press finds the form just emptied.
      if (Date.now() - lastDone > SETTLE_MS) say('Enter the guest name first.', true);
      return;
    }
    if (sent.trim().length > MAX_NAME) {
      say('A guest name can be at most ' + MAX_NAME + ' characters; this one has ' + sent.trim().length
        + '. Shorten it and add the guest again.', true);
      return;
    }
    // person_id omitted: the App generates the guest's person reference.
    act(async () => {
      await write(INVITE, { name: sent.trim(), dietary_needs: dietSel.value || null });
      if (drafts.guest.name === sent) drafts.guest = { name: '', diet: '' };
    }, sent.trim() + ' added to the guest list.', 'guest-name');
  };
  const invite = button('Add guest', 'add-guest', 'btn primary', addGuest);
  nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) addGuest(); } });
  const rows = guests.map((g, i) => {
    const next = guests[i + 1] || guests[i - 1]; // takes the focus when this row goes
    const remove = button('Remove', 'remove-' + g.id, '', () => ask(remove, 'Remove ' + g.name + '?',
      'Yes, remove', 'Keep guest', () => act(() => write('vowplan.guests.remove', { guest_id: g.id }),
        g.name + ' removed from the guest list.', next ? next.id : 'guest-list')));
    return el('tr', { 'data-focus-home': g.id }, el('td', {}, title('strong', g.id, g.name)),
      el('td', {}, statusLabel(g.status)),
      el('td', {}, dietaryLabel(g.dietary_needs)),
      el('td', {}, el('div', { class: 'row-actions' }, replyButtons(g), remove)));
  });
  shell(el('div', {},
    el('section', { class: 'panel' }, el('h2', {}, 'Invite a guest'),
      el('div', { class: 'invite-form' },
        el('label', {}, 'Name', nameInput), el('label', {}, 'Dietary needs', dietSel), invite)),
    el('section', { class: 'panel', 'data-focus-home': 'guest-list' }, title('h2', 'guest-list', plural(guests.length, 'guest')),
      el('table', { class: 'guests' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Guest'), el('th', {}, 'Reply'),
          el('th', {}, 'Dietary needs'), el('th', {}, 'Record reply'))),
        el('tbody', {}, rows)))));
}

async function budgetView() {
  const r = await call('vowplan.budget.list', { limit: 100 });
  return () => drawBudget(r);
}
function drawBudget(r) {
  const items = r.items;
  const planned = items.reduce((s, x) => s + (x.planned_cents || 0), 0);
  const committed = items.reduce((s, x) => s + (x.committed_cents || 0), 0);
  const rows = items.map(x => {
    const pct = x.planned_cents ? Math.min(100, Math.round(100 * (x.committed_cents || 0) / x.planned_cents)) : 0;
    const saved = ((x.committed_cents || 0) / 100).toFixed(2);
    const input = el('input', { type: 'number', min: '0', max: String(MAX_AMOUNT), step: '0.01',
      'data-focus-key': 'amount-' + x.id,
      value: drafts.budget[x.id] ?? saved,
      'aria-label': 'Committed amount for ' + x.name });
    input.addEventListener('input', () => {
      if (input.value === saved) delete drafts.budget[x.id];
      else drafts.budget[x.id] = input.value;
    });
    const doSave = () => {
      const sent = input.value, raw = sent.trim();
      const amount = Number(raw);
      if (amount > MAX_AMOUNT) {
        say('A budget line can be at most ' + money(MAX_AMOUNT * 100) + ' — nothing was saved for ' + x.name + '.', true);
        return;
      }
      if (!raw || !Number.isFinite(amount) || amount < 0 || Number(amount.toFixed(2)) !== amount) {
        say('Enter a committed amount of $0 or more, to the cent, for ' + x.name + ' — nothing was saved.', true);
        return;
      }
      // A still-booked booking's line must stay committed: a $0 save
      // would send planned + committed_cents 0 and drop the commitment
      // while the booking stands (the server refuses it too).
      if (amount === 0 && x.booking_active) {
        say(x.name + ' is linked to a booking that is still booked; cancel the booking first, which releases the line — nothing was saved.', true);
        return;
      }
      act(async () => {
        await write('vowplan.budget.update',
          { budget_item_id: x.id, committed_cents: Math.round(amount * 100),
            status: amount > 0 ? 'committed' : 'planned' });
        if (drafts.budget[x.id] === sent) delete drafts.budget[x.id];
      }, x.name + ' updated.');
    };
    const save = button('Save', 'save-' + x.id, 'btn', doSave);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) doSave(); }
    });
    return el('div', { class: 'budget-row', 'data-focus-home': x.id },
      el('div', {}, title('h3', x.id, x.name),
        el('div', { class: 'meta' }, (x.status === 'planned'
          ? 'Planned ' + money(x.planned_cents)
          : statusLabel(x.status) + ' · planned ' + money(x.planned_cents)) +
          (x.overrun ? ' · over plan' : '') +
          (x.booking_active ? ' · still booked — cancel the booking to release this line' : ''))),
      el('div', { class: 'budget-edit' }, el('span', {}, 'Committed $'), input, save),
      el('progress', { class: 'bar' + (x.overrun ? ' over' : ''), value: String(pct), max: '100', 'aria-label': pct + '% committed' }));
  });
  shell(el('div', {},
    el('div', { class: 'stats' },
      el('div', { class: 'stat' }, el('b', {}, money(planned)), el('span', {}, 'Planned')),
      el('div', { class: 'stat' }, el('b', {}, money(committed)), el('span', {}, 'Committed')),
      el('div', { class: 'stat' }, el('b', {}, money(planned - committed)), el('span', {}, 'Still to allocate')),
      el('div', { class: 'stat' }, el('b', {}, String(items.filter(x => x.overrun).length)),
        el('span', {}, 'Lines over plan'))),
    el('section', { class: 'panel' }, el('h2', {}, 'Budget lines'), rows)));
}

async function rsvpView() {
  const r = await call('vowplan.guests.list', { limit: 200 });
  return () => drawRsvp(r);
}
function drawRsvp(r) {
  const guests = r.items.filter(g => g.status !== 'removed');
  const attending = guests.filter(g => g.rsvp_status === 'attending');
  const declined = guests.filter(g => g.rsvp_status === 'declined');
  const pending = guests.filter(g => g.rsvp_status === 'pending');
  const diets = {};
  for (const g of attending) if (g.dietary_needs) diets[g.dietary_needs] = (diets[g.dietary_needs] || 0) + 1;
  // A guest answered on this page keeps the row, marked with the reply, until
  // the page is opened again: the next guest never moves under the pointer,
  // and a wrong reply can be corrected right there.
  const rows = guests.filter(g => g.rsvp_status === 'pending' || answeredHere.has(g.id)).map(g =>
    el('tr', { 'data-focus-home': g.id }, el('td', {}, title('strong', g.id, g.name)),
      el('td', {}, statusLabel(g.status)),
      el('td', {}, dietaryLabel(g.dietary_needs)),
      el('td', {}, el('div', { class: 'row-actions' }, replyButtons(g)))));
  shell(el('div', {},
    el('div', { class: 'stats' },
      el('div', { class: 'stat' }, el('b', {}, String(attending.length)), el('span', {}, 'Attending')),
      el('div', { class: 'stat' }, el('b', {}, String(declined.length)), el('span', {}, 'Declined')),
      el('div', { class: 'stat' }, el('b', {}, String(pending.length)), el('span', {}, 'Awaiting reply')),
      el('div', { class: 'stat' }, el('b', {}, String(guests.length)), el('span', {}, 'Invited'))),
    el('section', { class: 'panel' }, el('h2', {}, 'Meals for attending guests'),
      Object.keys(diets).length
        ? el('ul', {}, Object.entries(diets).map(([d, n]) => el('li', {}, dietaryLabel(d) + ': ' + n)))
        : el('p', {}, 'No dietary needs recorded for attending guests yet.'),
      wedding?.rsvp_deadline ? el('p', { class: 'meta' },
        'Replies requested by ' + day(wedding.rsvp_deadline, wedding.timezone) + '.') : null),
    el('section', { class: 'panel' }, el('h2', {}, 'Still to reply (' + pending.length + ')'),
      pending.length ? null : el('p', {}, 'Everyone has replied.'),
      rows.length ? el('table', { class: 'guests' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Guest'), el('th', {}, 'Reply'),
          el('th', {}, 'Dietary needs'), el('th', {}, 'Record reply'))),
        el('tbody', {}, rows)) : null)));
}

// Each view loads its data and returns how to draw it. Only the newest render
// draws, and only then does the page change, so a slow answer for a page the
// user has left is dropped instead of appearing under another address.
const LOAD = { 'vp-venue-list': () => listingView('venue'), 'vp-vendor-list': () => listingView('vendor'),
  'vp-guest-list': guestsView, 'vp-budget': budgetView, 'vp-rsvp': rsvpView };
let newest = 0;
async function render() {
  const mine = ++newest, route = routeFromHash();
  if (state.route !== route) {
    state.route = route; answeredHere.clear();
    shell(el('p', { class: 'loading' }, 'Loading…'));
  }
  let draw;
  try { draw = await LOAD[route](); }
  catch (e) {
    draw = () => shell(el('div', { class: 'empty' }, el('p', {}, 'Could not load this page. ' + e.message),
      button('Try again', 'try-again', 'btn', () => reload())));
  }
  if (mine === newest) draw();
}
// The user asked for the page: whatever the last action said is over.
const reload = () => { say(''); return render(); };
addEventListener('hashchange', reload);

(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname);
      ({ csrf } = await request('/session', 'POST', { token }));
    } else {
      ({ csrf } = await request('/session'));
    }
    await request('/api/tools');
    try {
      const manifest = await (await fetch('/pictures/manifest.json')).json();
      creditList = manifest.pictures || [];
      credits = Object.fromEntries(creditList.map(c => [c.file, c.attribution]));
    } catch { /* credits are best-effort; the manifest ships with the GUI */ }
    await call('vowplan.venues.list', { limit: 1 }); // version + wedding header facts
    await render();
  } catch (e) {
    $app.replaceChildren(el('p', { class: 'loading' },
      e.code === 'no_answer' ? e.message
        : 'Open the access link printed by the Web Host to view VowPlan.'));
  }
})();
