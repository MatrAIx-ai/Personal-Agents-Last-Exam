// VowPlan GUI controller for the shared Web Host.
// Served at /app.js; imports the host's shared client (/shared/client.js) for
// DOM helpers and talks to the same MCP state the agent uses via /api/call.
// Booking happens only from the confirm control on a prepared-terms panel:
// it sends the user_confirmation attestation the book tools require.
import { el } from '/shared/client.js';
import { VIEWS, money, moneyExact, day, fmt, plural, statusLabel, CATEGORIES, dietaryLabel } from '/src/view.js';

let csrf = '', version = null, wedding = null, credits = {}, creditList = [], showCredits = false;
const state = { route: 'vp-venue-list', query: '', sort: 'recommended', category: 'all', status: 'all' };
const $app = document.querySelector('#app');

async function request(url, method = 'GET', value) {
  const r = await fetch(url, { method,
    headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
    ...(method === 'POST' ? { body: JSON.stringify(value) } : {}) });
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) version = r.version;
  if (r.wedding) wedding = r.wedding;
  if (!['ok', 'committed', 'ready'].includes(r.status))
    throw Object.assign(Error(r.message || r.status), { code: r.status });
  return r;
}
const write = (name, args) => call(name, { ...args, expected_version: version,
  request_id: 'web-' + crypto.randomUUID() });

function routeFromHash() {
  const r = location.hash.replace('#/', '').replace('#', '');
  return VIEWS.some(v => v.route === r) ? r : 'vp-venue-list';
}
function shell(main) {
  const view = VIEWS.find(v => v.route === state.route);
  const nav = el('nav', { class: 'mainnav', 'aria-label': 'Wedding planning' },
    VIEWS.map(v => el('a', { href: '#/' + v.route,
      'aria-current': v.route === state.route ? 'page' : false }, v.label)));
  const heroPic = state.route === 'vp-vendor-list' ? 'celebration-03.jpg'
    : state.route === 'vp-rsvp' ? 'celebration-01.jpg'
    : state.route === 'vp-guest-list' ? 'celebration-04.jpg'
    : state.route === 'vp-budget' ? 'planner-03.jpg'  : 'celebration-02.jpg';
  $app.replaceChildren(
    el('header', { class: 'masthead' }, el('div', { class: 'utility' }, wedding ? wedding.couple_names.join(' & ') + ' · ' + day(wedding.wedding_date, wedding.timezone) : 'Your wedding, planned'), el('div', { class: 'topbar' },
      el('a', { class: 'logo', href: '#/vp-venue-list' }, 'Vow', el('span', {}, 'Plan')),
      nav),
    el('section', { class: 'hero' }, el('div', { class: 'hero-inner' },
      el('div', { class: 'hero-text' }, el('h1', {}, view.heading), el('p', {}, view.sub)),
      el('figure', { class: 'hero-figure' },
        el('img', { src: '/pictures/' + heroPic, alt: 'A wedding celebration' }),
        credits[heroPic] ? el('figcaption', { class: 'photo-credit' },
          'Photo: ' + credits[heroPic]) : null)))),
    el('main', { class: 'wrap' },
      el('p', { class: 'status-line', id: 'status', role: 'status', 'aria-live': 'polite' }),
      main),
    el('footer', { class: 'foot' },
      el('p', {}, 'Confirm the exact terms on the panel before booking.'),
      creditList.length ? el('div', {},
        el('button', { type: 'button', class: 'btn ghost', 'aria-expanded': String(showCredits),
          onclick: () => { showCredits = !showCredits; render(); } }, 'Photo credits'),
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
        })) : null)
        : null));
}
function say(text, isError = false) {
  const n = document.querySelector('#status');
  if (n) { n.textContent = text; n.className = 'status-line' + (isError ? ' error' : ''); }
}
let actInFlight = false;
async function act(fn, done, focusSelector) {
  if (actInFlight) return; // double click / double Enter: second press is a no-op
  actInFlight = true;
  const controls = [...document.querySelectorAll('button')].map(b => [b, b.disabled]);
  // Disable on the next tick so the click that started the write completes;
  // the actInFlight guard above already ignores a second press meanwhile.
  setTimeout(() => { if (actInFlight) for (const [b] of controls) if (b.isConnected) b.disabled = true; }, 0);
  try {
    await fn(); await render(); if (done) say(done);
    if (focusSelector) document.querySelector(focusSelector)?.focus();
  } catch (e) {
    if (e.code === 'stale_version' || e.code === 'version_conflict' || /stale/i.test(e.message || '')) {
      await render();
      say('This page was out of date and has been refreshed — please try again.', true);
    } else {
      for (const [b, was] of controls) if (b.isConnected) b.disabled = was;
      say(e.message, true);
    }
  } finally { actInFlight = false; }
}
// Inline confirm focus: first choice takes focus, Escape keeps the record,
// and focus returns to the button that opened the confirm.
function inlineConfirm(container, prompt, yes, keep, returnSelector) {
  const keepAndRefocus = async () => {
    await render();
    if (returnSelector) document.querySelector(returnSelector)?.focus();
  };
  keep.addEventListener('click', keepAndRefocus);
  const box = el('span', { class: 'row-actions' }, el('span', { class: 'meta' }, prompt), yes, keep);
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); keepAndRefocus(); }
  });
  container.replaceChildren(box);
  yes.focus();
}

function termsPanel(item, kind) {
  const t = item.prepared_terms || {};
  const amount = t.amount_cents ?? item.price_cents;
  const date = t.date || wedding?.wedding_date;
  const box = el('input', { type: 'checkbox', id: 'ack-' + item.id });
  const btn = el('button', { type: 'button', class: 'btn primary', disabled: true }, 'Confirm booking');
  box.addEventListener('change', () => { btn.disabled = !box.checked; });
  btn.addEventListener('click', () => act(async () => {
    await write(kind === 'venue' ? 'vowplan.venues.book' : 'vowplan.vendors.book', {
      prepared_confirmation_id: item.prepared_confirmation_id,
      prepared_confirmation_version: item.prepared_confirmation_version ?? 1,
      user_confirmation: { source: '0987c9883803851a67ae51c7b9ffac16f9b52b5e02e2e3ea47da770f22d806d0', confirmed: true,
        acknowledged_amount_cents: amount, acknowledged_date: date },
    });
  }, item.name + ' is booked. The amount is committed in your budget.'));
  const decline = el('button', { type: 'button', class: 'btn ghost' }, 'Decline');
  decline.addEventListener('click', () => act(async () => {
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
    const hold = el('button', { type: 'button', class: 'btn' }, 'Hold this date');
    hold.addEventListener('click', () => act(() => write('vowplan.venues.hold', idArg),
      'Date held at ' + item.name + '.'));
    actions.append(hold);
  }
  if (!blockedByBooking &&
      ((kind === 'venue' && item.status === 'held') || (kind === 'vendor' && item.status === 'available'))) {
    const prep = el('button', { type: 'button', class: 'btn primary' }, 'Prepare booking');
    prep.addEventListener('click', () => act(() => write(
      kind === 'venue' ? 'vowplan.venues.prepare_confirmation' : 'vowplan.vendors.prepare_confirmation',
      idArg), 'Terms prepared for ' + item.name + ' — review and confirm them on the card.'));
    actions.append(prep);
  }
  // Once the wedding date has passed a booked booking can no longer be
  // cancelled (the App refuses it too): offer no Cancel booking control,
  // just say so. Releasing a hold stays available.
  if (item.status === 'booked' && wedding?.wedding_passed) {
    actions.append(el('p', { class: 'meta' },
      'The wedding date has passed; this booking can no longer be cancelled.'));
  } else if (['held', 'booked'].includes(item.status)) {
    const booked = item.status === 'booked';
    const cancel = el('button', { type: 'button', class: 'btn ghost',
      'data-focus-key': 'cancel-' + item.id },
      booked ? 'Cancel booking' : 'Release hold');
    const doCancel = () => act(() => write(
      kind === 'venue' ? 'vowplan.venues.cancel' : 'vowplan.vendors.cancel', idArg),
      booked ? 'Booking cancelled; the budget commitment was released.' : 'Hold released.');
    cancel.addEventListener('click', () => {
      if (!booked) { doCancel(); return; }
      const yes = el('button', { type: 'button', class: 'btn primary' }, 'Yes, cancel booking');
      yes.addEventListener('click', doCancel);
      const keep = el('button', { type: 'button', class: 'btn ghost' }, 'Keep booking');
      inlineConfirm(actions, 'Cancel the booking with ' + item.name + '?', yes, keep,
        '[data-focus-key="cancel-' + item.id + '"]');
    });
    actions.append(cancel);
  }
  if (blockedByBooking && !wedding?.wedding_passed && ['held', 'prepared_confirmation'].includes(item.status)) {
    actions.append(el('p', { class: 'meta one-venue-note' },
      'Cancel your booking with ' + bookedVenue.name + ' to book this venue.'));
    if (item.status === 'prepared_confirmation') {
      const decline = el('button', { type: 'button', class: 'btn ghost' }, 'Decline');
      decline.addEventListener('click', () => act(() => write('vowplan.venues.cancel', idArg),
        'Confirmation declined; nothing was booked.'));
      actions.append(decline);
    }
  }
  const pillClass = item.status === 'booked' ? 'pill booked'
    : ['held', 'prepared_confirmation', 'expired'].includes(item.status) ? 'pill held' : 'pill';
  const pic = item.picture || 'celebration-03.jpg';
  return el('article', { class: 'card' },
    el('img', { class: 'photo', src: '/pictures/' + pic, alt: item.name, loading: 'lazy' }),
    credits[pic] ? el('p', { class: 'photo-credit' }, 'Photo: ' + credits[pic]) : null,
    el('div', { class: 'card-body' },
      el('span', { class: pillClass }, statusLabel(item.status)),
      el('h2', {}, item.name),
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
    'aria-label': placeholder, value: state.query });
  search.addEventListener('input', () => { state.query = search.value; renderListOnly(); });
  const refresh = el('button', { type: 'button', class: 'btn ghost' }, 'Refresh');
  refresh.addEventListener('click', () => render());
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
    el('p', { class: 'count-line' }, plural(items.length, currentKind)),
    items.length ? el('div', { class: 'grid' }, items.map(x => listingCard(x, currentKind)))
      : el('div', { class: 'empty' }, 'Nothing matches — try a different search or filter.'));
}

// The promo band the original vendors page shows under its hero: book a
// vendor, get 65% off save the dates, with a real credited photograph of
// a save-the-date card. The button starts no purchase; it says so.
function promoCard() {
  const btn = el('button', { type: 'button', class: 'btn primary' }, 'Shop save the dates');
  btn.addEventListener('click', () => say(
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
  if (state.listingKind && state.listingKind !== kind) {
    state.query = ''; state.sort = 'recommended'; state.status = 'all'; state.category = 'all';
  }
  state.listingKind = kind;
  const r = await call(kind === 'venue' ? 'vowplan.venues.list' : 'vowplan.vendors.list', { limit: 100 });
  currentItems = r.items; currentKind = kind;
  const sort = el('select', { 'aria-label': 'Sort listings' },
    [['recommended', 'Recommended'], ['price-asc', 'Price: low to high'],
     ['price-desc', 'Price: high to low'], ['capacity', 'Capacity'], ['name', 'Name']]
      .map(([v, label]) => el('option', { value: v, selected: state.sort === v ? true : false }, label)));
  sort.addEventListener('change', () => { state.sort = sort.value; renderListOnly(); });
  const statusSel = el('select', { 'aria-label': 'Filter by status' },
    [['all', 'All statuses'], ['available', 'Available'],
     ...(kind === 'venue' ? [['held', 'On hold'], ['expired', 'Hold expired']] : []),
     ['prepared_confirmation', 'Awaiting confirmation'], ['booked', 'Booked']]
      .map(([v, label]) => el('option', { value: v, selected: state.status === v ? true : false }, label)));
  statusSel.addEventListener('change', () => { state.status = statusSel.value; renderListOnly(); });
  const chips = kind === 'vendor' ? el('div', { class: 'chips', role: 'group', 'aria-label': 'Vendor category' },
    CATEGORIES.map(([v, label]) => {
      const chip = el('button', { type: 'button', class: 'chip',
        'aria-pressed': String(state.category === v) }, label);
      chip.addEventListener('click', () => { state.category = v; render(); });
      return chip;
    })) : null;
  shell(el('div', {},
    kind === 'vendor' ? promoCard() : null,
    toolbar(kind === 'venue' ? 'Search venues or places' : 'Search vendors or places',
      el('span', { class: 'toolbar-selects' }, sort, statusSel)),
    chips, el('div', { id: 'listing' })));
  renderListOnly();
}

async function guestsView() {
  const r = await call('vowplan.guests.list', { limit: 200 });
  const guests = r.items.filter(g => g.status !== 'removed');
  const nameInput = el('input', { type: 'text', id: 'guest-name', placeholder: 'Guest name', 'aria-label': 'Guest name' });
  const dietSel = el('select', { 'aria-label': 'Dietary needs' },
    [['', 'No dietary needs'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'],
     ['gluten-free', 'Gluten-free'], ['nut allergy', 'Nut allergy'], ['halal', 'Halal'], ['kosher', 'Kosher']]
      .map(([v, label]) => el('option', { value: v }, label)));
  const invite = el('button', { type: 'button', class: 'btn primary' }, 'Add guest');
  const addGuest = () => {
    if (!nameInput.value.trim()) { say('Enter the guest name first.', true); return; }
    // person_id omitted: the App generates the guest's person reference.
    act(() => write('vowplan.guests.invite',
      { name: nameInput.value.trim(), dietary_needs: dietSel.value || null }),
      nameInput.value.trim() + ' added to the guest list.', '#guest-name');
  };
  invite.addEventListener('click', addGuest);
  nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addGuest(); } });
  const rows = guests.map(g => {
    const attending = el('button', { type: 'button', class: 'primary' }, 'Attending');
    attending.addEventListener('click', () => act(() => write('vowplan.guests.rsvp',
      { guest_id: g.id, rsvp_status: 'attending' }), g.name + ' is attending.'));
    const declined = el('button', { type: 'button' }, 'Declined');
    declined.addEventListener('click', () => act(() => write('vowplan.guests.rsvp',
      { guest_id: g.id, rsvp_status: 'declined' }), g.name + ' declined.'));
    const remove = el('button', { type: 'button', 'data-focus-key': 'remove-' + g.id }, 'Remove');
    remove.addEventListener('click', () => {
      const yes = el('button', { type: 'button', class: 'primary' }, 'Yes, remove');
      yes.addEventListener('click', () => act(() => write('vowplan.guests.remove',
        { guest_id: g.id }), g.name + ' removed from the guest list.'));
      const keep = el('button', { type: 'button' }, 'Keep guest');
      const holder = el('span', {});
      remove.replaceWith(holder);
      inlineConfirm(holder, 'Remove ' + g.name + '?', yes, keep,
        '[data-focus-key="remove-' + g.id + '"]');
    });
    return el('tr', {}, el('td', {}, el('strong', {}, g.name)),
      el('td', {}, statusLabel(g.status)),
      el('td', {}, dietaryLabel(g.dietary_needs)),
      el('td', {}, el('div', { class: 'row-actions' }, attending, declined, remove)));
  });
  shell(el('div', {},
    el('section', { class: 'panel' }, el('h2', {}, 'Invite a guest'),
      el('div', { class: 'invite-form' },
        el('label', {}, 'Name', nameInput), el('label', {}, 'Dietary needs', dietSel), invite)),
    el('section', { class: 'panel' }, el('h2', {}, plural(guests.length, 'guest')),
      el('table', { class: 'guests' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Guest'), el('th', {}, 'Reply'),
          el('th', {}, 'Dietary needs'), el('th', {}, 'Record reply'))),
        el('tbody', {}, rows)))));
}

async function budgetView() {
  const r = await call('vowplan.budget.list', { limit: 100 });
  const items = r.items;
  const planned = items.reduce((s, x) => s + (x.planned_cents || 0), 0);
  const committed = items.reduce((s, x) => s + (x.committed_cents || 0), 0);
  const rows = items.map(x => {
    const pct = x.planned_cents ? Math.min(100, Math.round(100 * (x.committed_cents || 0) / x.planned_cents)) : 0;
    const input = el('input', { type: 'number', min: '0', step: '0.01',
      value: ((x.committed_cents || 0) / 100).toFixed(2),
      'aria-label': 'Committed amount for ' + x.name });
    const save = el('button', { type: 'button', class: 'btn' }, 'Save');
    const doSave = () => {
      const raw = input.value.trim();
      const amount = Number(raw);
      if (!raw || !Number.isFinite(amount) || amount < 0 ||
          Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-9) {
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
      act(() => write('vowplan.budget.update',
        { budget_item_id: x.id, committed_cents: Math.round(amount * 100),
          status: amount > 0 ? 'committed' : 'planned' }),
        x.name + ' updated.');
    };
    save.addEventListener('click', doSave);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); doSave(); }
    });
    return el('div', { class: 'budget-row' },
      el('div', {}, el('h3', {}, x.name),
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
  const guests = r.items.filter(g => g.status !== 'removed');
  const attending = guests.filter(g => g.rsvp_status === 'attending');
  const declined = guests.filter(g => g.rsvp_status === 'declined');
  const pending = guests.filter(g => g.rsvp_status === 'pending');
  const diets = {};
  for (const g of attending) if (g.dietary_needs) diets[g.dietary_needs] = (diets[g.dietary_needs] || 0) + 1;
  const pendingRows = pending.map(g => {
    const yes = el('button', { type: 'button', class: 'primary' }, 'Attending');
    yes.addEventListener('click', () => act(() => write('vowplan.guests.rsvp',
      { guest_id: g.id, rsvp_status: 'attending' }), g.name + ' is attending.'));
    const no = el('button', { type: 'button' }, 'Declined');
    no.addEventListener('click', () => act(() => write('vowplan.guests.rsvp',
      { guest_id: g.id, rsvp_status: 'declined' }), g.name + ' declined.'));
    return el('tr', {}, el('td', {}, el('strong', {}, g.name)),
      el('td', {}, dietaryLabel(g.dietary_needs)),
      el('td', {}, el('div', { class: 'row-actions' }, yes, no)));
  });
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
      pending.length ? el('table', { class: 'guests' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Guest'), el('th', {}, 'Dietary needs'),
          el('th', {}, 'Record reply'))),
        el('tbody', {}, pendingRows))
        : el('p', {}, 'Everyone has replied.'))));
}

async function render() {
  state.route = routeFromHash();
  try {
    if (state.route === 'vp-venue-list') await listingView('venue');
    else if (state.route === 'vp-vendor-list') await listingView('vendor');
    else if (state.route === 'vp-guest-list') await guestsView();
    else if (state.route === 'vp-budget') await budgetView();
    else await rsvpView();
  } catch (e) {
    shell(el('div', { class: 'empty' }, 'Could not load this page: ' + e.message));
  }
}
addEventListener('hashchange', render);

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
      'Open the access link printed by the Web Host to view VowPlan. (' + e.message + ')'));
  }
})();
