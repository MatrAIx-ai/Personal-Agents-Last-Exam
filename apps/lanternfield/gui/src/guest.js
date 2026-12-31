// Messages, wishlists, Experiences and Services (Chicago), account, the host view and the credits page.
import {
  T, el, usd, day, short, range, at, clock, plural, addDays, guestLine, placeName, CITY_NAMES, rating, loadMedia, photo, credit, state, call, write, inline, clearInline, draft, field, title, back, today, monthName, qs, message
} from './ui.js';

const time = iso => `${short(iso)}, ${clock(iso.slice(11, 16))}`;

// ---- Inbox: threads on the left, the open thread on the right. Host replies arrive only from the host.
export async function inbox({ parts, query: q }) {
  const list = await call(T('messages.list'));
  const id = parts[1];
  let thread = null, draftTarget = null;
  if (id === 'new') {
    const listingId = q.get('listing'), bookingId = q.get('booking') || null;
    const existing = list.threads.find(t => t.listing_id === listingId && (t.booking_id || null) === bookingId);
    if (existing) { location.replace('#/inbox/' + existing.thread_id); return el('div'); }
    const l = (await call(T('listings.get'), { listing_id: listingId, reviews_limit: 1 })).listing;
    draftTarget = { listing_id: listingId, booking_id: bookingId, l };
  } else if (id) thread = (await call(T('messages.list'), { thread_id: id })).thread;
  const row = t => el('li', {}, el('a', { class: 'thread-row' + (t.thread_id === id ? ' on' : '') + (t.unread ? ' unread' : ''), href: '#/inbox/' + t.thread_id, 'aria-current': t.thread_id === id ? 'page' : false, 'data-thread': t.thread_id },
    el('span', { class: 'avatar small', 'aria-hidden': 'true' }, t.host_name[0]),
    el('div', { class: 'thread-text' }, el('div', { class: 'thread-top' }, el('strong', {}, t.host_name), el('span', { class: 'dim small' }, short(t.last_message.sent_at))),
      el('p', { class: 'small clip' }, (t.last_message.from === 'guest' ? 'You: ' : '') + t.last_message.body),
      el('p', { class: 'dim small clip' }, t.check_in ? `${t.listing_title} \u00b7 ${short(t.check_in)}` : t.listing_title)),
    t.unread ? el('span', { class: 'badge-dot', 'aria-label': 'unread' }, '1') : null));
  const body = el('textarea', { name: 'body', rows: '3', maxlength: '2000', 'aria-label': 'Message' });
  const send = el('button', { class: 'btn brand', type: 'submit', 'data-action': 'messages.send' }, 'Send');
  const form = el('form', { class: 'composer', 'data-form': 'composer', novalidate: true }, body, send);
  const keep = draft('composer:' + (id === 'new' ? `new:${q.get('listing')}:${q.get('booking') || ''}` : id || 'none'), form);
  form.addEventListener('submit', async e => {
    e.preventDefault(); clearInline(form);
    if (!body.value.trim()) return inline(form, 'Write a message first.');
    const args = thread ? { thread_id: thread.thread_id, body: body.value.trim() } : { listing_id: draftTarget.listing_id, ...(draftTarget.booking_id ? { booking_id: draftTarget.booking_id } : {}), body: body.value.trim() };
    const r = await write(T('messages.send'), args, { saved: keep.clear, done: 'Message sent.', next: res => '#/inbox/' + res.thread.thread_id, where: form, button: send });
  });
  const pane = thread ? el('section', { class: 'thread', 'data-thread': thread.thread_id },
    el('div', { class: 'thread-head' }, el('h2', {}, thread.host_name), el('p', { class: 'dim small' }, el('a', { href: '#/rooms/' + thread.listing_id }, thread.listing_title), thread.booking_id ? [' \u00b7 ', el('a', { href: '#/trips/' + thread.booking_id }, 'Trip on ' + day(thread.check_in))] : '')),
    el('ol', { class: 'bubbles' }, thread.messages.map(x => el('li', { class: 'bubble ' + x.from, 'data-from': x.from }, el('p', {}, x.body), el('span', { class: 'dim small' }, (x.from === 'host' ? thread.host_name : 'You') + ' \u00b7 ' + time(x.sent_at))))),
    form)
    : draftTarget ? el('section', { class: 'thread' }, el('div', { class: 'thread-head' }, el('h2', {}, `Message ${draftTarget.l.host_name}`), el('p', { class: 'dim small' }, draftTarget.l.title)),
      el('p', { class: 'dim' }, `${draftTarget.l.host_name} usually responds ${(await call(T('listings.get'), { listing_id: draftTarget.listing_id, reviews_limit: 1 })).host.response_time}.`), form)
      : el('section', { class: 'thread empty-pane' }, el('p', { class: 'dim' }, list.total ? 'Choose a conversation.' : 'No messages yet. Message a host from a listing page.'));
  return el('div', { class: 'wrap page inbox' + (id ? ' has-thread' : '') }, title('Messages'),
    el('div', { class: 'inbox-grid' }, el('section', { class: 'thread-list' }, el('h2', { class: 'small-head' }, list.unread ? `${plural(list.unread, 'unread conversation')}` : 'All conversations'), el('ul', {}, list.threads.map(row))),
      id ? el('div', {}, el('a', { class: 'back only-phone', href: '#/inbox' }, '\u2190 All messages'), pane) : pane));
}

// ---- Wishlists
export async function wishlists({ parts }) {
  const [w, m] = await Promise.all([call(T('wishlists.list')), loadMedia()]);
  const id = parts[1];
  const coverId = wl => wl.items[0] && wl.items[0].id;
  if (!id) return el('div', { class: 'wrap page' }, title('Wishlists'),
    w.total ? el('ul', { class: 'cards cards-3' }, w.wishlists.map(wl => el('li', { class: 'card', 'data-wishlist': wl.wishlist_id }, el('a', { href: '#/wishlists/' + wl.wishlist_id }, coverId(wl) ? photo(m, coverId(wl), 0, wl.name) : el('div', { class: 'photo none' }, el('span', {}, 'Empty')),
      el('h3', {}, wl.name), el('p', { class: 'dim' }, plural(wl.count, 'saved item'))))))
      : el('div', { class: 'empty' }, el('h2', {}, 'Create your first wishlist'), el('p', {}, 'As you search, select the heart icon to save your favorite places to a wishlist.'), el('a', { class: 'btn brand', href: '#/' }, 'Start searching')));
  const wl = w.wishlists.find(x => x.wishlist_id === id);
  if (!wl) return el('div', { class: 'wrap page' }, back('#/wishlists', 'Wishlists'), el('p', { class: 'note' }, 'This wishlist no longer exists.'));
  const name = el('input', { name: 'name', value: wl.name, maxlength: '50', 'aria-label': 'Wishlist name' });
  const rename = el('form', { class: 'inline-form', 'data-form': 'rename', onsubmit: async e => {
    e.preventDefault(); clearInline(rename);
    if (!name.value.trim()) return inline(rename, 'Give the wishlist a name.');
    await write(T('wishlists.update'), { action: 'rename', wishlist_id: id, name: name.value.trim() }, { done: 'Wishlist renamed.', where: rename });
  } }, field('Name', name), el('button', { class: 'btn ghost', type: 'submit' }, 'Rename'));
  draft('rename:' + id, rename);
  const del = el('button', { class: 'btn ghost danger', type: 'button', 'data-action': 'wishlists.delete' }, 'Delete this wishlist');
  const delBox = el('div', { class: 'confirm-box' }, del);
  del.addEventListener('click', () => {
    if (del.dataset.confirm !== 'yes') { del.dataset.confirm = 'yes'; del.textContent = 'Press again to delete'; return inline(delBox, `${wl.name} and its ${plural(wl.count, 'saved item')} will be deleted.`, 'status'); }
    write(T('wishlists.update'), { action: 'delete', wishlist_id: id }, { done: `Deleted ${wl.name}.`, next: () => '#/wishlists', where: delBox, button: del });
  });
  const href = it => it.kind === 'listing' ? '#/rooms/' + it.id : it.kind === 'experience' ? '#/experiences/' + it.id : '#/services/' + it.id;
  return el('div', { class: 'wrap page' }, back('#/wishlists', 'Wishlists'), title(wl.name),
    wl.items.length ? el('ul', { class: 'cards cards-3' }, wl.items.map(it => el('li', { class: 'card', 'data-item': it.id }, el('a', { href: href(it) }, photo(m, it.id, 0, it.title)),
      el('h3', {}, el('a', { href: href(it) }, it.title)), el('p', { class: 'dim small' }, `${it.kind === 'listing' ? 'Stay' : it.kind === 'experience' ? 'Experience' : 'Service'} in ${CITY_NAMES[it.city_id]} \u00b7 saved ${short(it.added_at)}`),
      el('button', { class: 'linkish small', type: 'button', 'data-remove': it.id, onclick: ev => write(T('wishlists.update'), { action: 'remove', wishlist_id: id, item_kind: it.kind, item_id: it.id }, { done: `Removed ${it.title}.`, where: ev.target.parentElement }) }, 'Remove')))) : el('p', { class: 'dim' }, 'Nothing saved here yet.'),
    el('section', { class: 'sec' }, rename, delBox));
}

// ---- Experiences and Services in Chicago
const EXP_CAT = { history_culture: 'History and culture', food_drink: 'Food and drink', nature_outdoors: 'Nature and outdoors', art_design: 'Art and design', entertainment: 'Entertainment', sports: 'Sports' };
const SVC_CAT = { chef: 'Chefs', photography: 'Photography', massage: 'Massage', training: 'Training', beauty: 'Hair and makeup', catering: 'Prepared meals' };
const hours = mins => mins % 60 ? `${(mins / 60).toFixed(1)} hours` : plural(mins / 60, 'hour');
function catChips(base, cats, cur, q) {
  return el('nav', { class: 'cats', 'aria-label': 'Categories' }, el('ul', {}, [['', 'All'], ...Object.entries(cats)].map(([k, label]) => {
    const qq = new URLSearchParams(q); if (k) qq.set('category', k); else qq.delete('category');
    return el('li', {}, el('a', { href: base + (qq.toString() ? '?' + qq.toString() : ''), 'aria-current': (cur || '') === k ? 'true' : false, 'data-category': k || 'all' }, label));
  })));
}
function dateFilter(base, q) {
  const d = el('input', { type: 'date', name: 'date', min: today(), max: '2027-03-31', value: q.get('date') && q.get('date') >= today() ? q.get('date') : '', 'aria-label': 'Date' });
  const f = el('form', { class: 'inline-form', 'data-form': 'date', onsubmit: e => { e.preventDefault(); const qq = new URLSearchParams(q); if (d.value) qq.set('date', d.value); else qq.delete('date'); location.hash = base + (qq.toString() ? '?' + qq.toString() : ''); } },
    field('Date', d), el('button', { class: 'btn ghost', type: 'submit' }, 'Show'));
  return f;
}
export async function experiences({ query: q }) {
  const args = {}; if (q.get('category')) args.category = q.get('category'); if (q.get('date') && q.get('date') >= today()) args.date = q.get('date');
  const [s, m, w] = await Promise.all([call(T('experiences.search'), args), loadMedia(), call(T('wishlists.list'))]);
  return el('div', { class: 'wrap page' }, title('Experiences in Chicago'), el('p', { class: 'dim' }, 'Small-group activities led by local hosts.'),
    catChips('#/experiences', EXP_CAT, q.get('category'), q), dateFilter('#/experiences', q),
    s.results.length ? el('ul', { class: 'cards cards-4' }, s.results.map(x => el('li', { class: 'card', 'data-experience-id': x.experience_id },
      el('a', { href: '#/experiences/' + x.experience_id, tabindex: '-1', 'aria-hidden': 'true' }, photo(m, x.experience_id, 0, x.title)),
      el('h3', {}, el('a', { href: '#/experiences/' + x.experience_id }, x.title)),
      el('p', { class: 'dim small' }, `${EXP_CAT[x.category]} \u00b7 ${hours(x.duration_minutes)} \u00b7 ${x.meeting_area}`),
      el('p', { class: 'price' }, 'From ', el('strong', {}, usd(x.price_per_guest_cents)), ' / guest'),
      x.next_slots.length ? el('p', { class: 'small' }, 'Next: ', at(x.next_slots[0].starts_at)) : el('p', { class: 'small dim' }, 'No open times on this date'))))
      : el('div', { class: 'empty' }, el('p', {}, 'No experiences match. Try another category or date.')));
}
function slotPicker(slots, kind, maxGuests) {
  const byDay = {};
  for (const s of slots) (byDay[s.slot_start.slice(0, 10)] = byDay[s.slot_start.slice(0, 10)] || []).push(s);
  return el('fieldset', { class: 'slots' }, el('legend', {}, 'Choose a time'), Object.entries(byDay).map(([d, list]) => el('div', { class: 'slot-day' }, el('h3', {}, day(d)),
    el('div', { class: 'slot-row' }, list.map(s => el('label', { class: 'slot' + (s.spots_left ? '' : ' full'), 'data-slot': s.slot_start },
      el('input', { type: 'radio', name: 'slot', value: s.slot_start, disabled: s.spots_left ? false : true }),
      el('span', {}, clock(s.slot_start.slice(11, 16))), el('span', { class: 'dim small' }, s.spots_left ? (kind === 'experience' ? `${s.spots_left} of ${s.capacity} spots left` : 'Available') : 'Full')))))));
}
export async function experience({ parts, query: q }) {
  const from = q.get('from') && q.get('from') >= today() ? q.get('from') : today();
  const [x, m, a] = await Promise.all([call(T('experiences.get'), { experience_id: parts[1], from, days: 14 }), loadMedia(), call(T('account.get'))]);
  const e = x.experience;
  const guests = el('select', { name: 'guests', 'aria-label': 'Guests' }, Array.from({ length: e.max_guests }, (_, i) => el('option', { value: String(i + 1) }, plural(i + 1, 'guest'))));
  const infants = el('select', { name: 'infants', 'aria-label': 'Infants' }, [0, 1, 2].map(n => el('option', { value: String(n) }, n ? plural(n, 'infant') : 'No infants')));
  const total = el('p', { class: 'book-total', 'aria-live': 'polite' });
  const btn = el('button', { class: 'btn brand wide', type: 'submit', 'data-action': 'bookings.create' }, 'Confirm and pay');
  const form = el('form', { class: 'slot-form', 'data-form': 'experience', novalidate: true }, slotPicker(e.slots, 'experience', e.max_guests),
    el('div', { class: 'row2' }, field('Guests (adults and children)', guests), field('Infants (free)', infants)),
    el('p', { class: 'small' }, `Pay with ${a.account.guest.card.brand} ending in ${a.account.guest.card.last4} (simulated card). Full refund up to 24 hours before the start.`), total, el('div', { class: 'confirm-box' }, btn));
  const keep = draft('experience:' + e.experience_id, form);
  const sum = () => { total.textContent = `${usd(e.price_per_guest_cents)} x ${plural(Number(guests.value), 'guest')} = ${usd(e.price_per_guest_cents * Number(guests.value))}`; };
  form.addEventListener('change', sum); sum();
  form.addEventListener('submit', async ev => {
    ev.preventDefault(); const box = form.querySelector('.confirm-box'); clearInline(box);
    const slot = form.querySelector('[name=slot]:checked');
    if (!slot) return inline(box, 'Choose a time first.');
    const r = await write(T('bookings.create'), { experience_id: e.experience_id, slot_start: slot.value, adults: Number(guests.value), infants: Number(infants.value) },
      { saved: keep.clear, done: 'Your experience is booked.', next: res => '#/trips/' + res.booking.booking_id + '/confirmed', where: box, button: btn });
  });
  const nav = (n, label) => { const d = addDays(from, n); return d < today() || d > '2027-03-31' ? null : el('a', { class: 'btn ghost small', href: `#/experiences/${e.experience_id}?from=${d}` }, label); };
  return el('div', { class: 'wrap page item-page', 'data-experience-id': e.experience_id }, back('#/experiences', 'Experiences'), title(e.title),
    el('p', { class: 'subtitle' }, `${EXP_CAT[e.category]} \u00b7 ${hours(e.duration_minutes)} \u00b7 ${e.meeting_area}, Chicago`),
    el('div', { class: 'gallery' }, [0, 1, 2].map(n => photo(m, e.experience_id, n, e.title, n ? 'side' : 'main'))),
    (m.photos[e.experience_id] || []).length ? el('p', { class: 'small dim' }, m.photos[e.experience_id].map((p, i) => [i ? ' | ' : '', credit(p)])) : null,
    el('div', { class: 'listing-grid' },
      el('div', {},
        el('section', { class: 'sec host-line' }, el('span', { class: 'avatar', 'aria-hidden': 'true' }, e.host.name[0]), el('div', {}, el('strong', {}, `Hosted by ${e.host.name}`), el('p', { class: 'dim small' }, `Hosting since ${e.host.hosting_since} \u00b7 speaks ${e.languages.join(', ')}`))),
        el('section', { class: 'sec' }, el('h2', {}, 'What you will do'), el('p', { class: 'prose' }, e.description), el('p', { class: 'dim' }, e.host.about)),
        el('section', { class: 'sec' }, el('h2', {}, 'What to bring'), el('ul', {}, e.what_to_bring.map(t => el('li', {}, t)))),
        el('section', { class: 'sec' }, el('h2', {}, 'Good to know'), el('ul', {}, el('li', {}, `Up to ${plural(e.max_guests, 'guest')} per time`), el('li', {}, 'Cancel at least 24 hours before the start for a full refund'), el('li', {}, 'Infants join for free')))),
      el('aside', { class: 'book-card' }, el('div', { class: 'book-card-in' }, el('p', { class: 'book-price' }, 'From ', el('strong', {}, usd(e.price_per_guest_cents)), ' / guest'),
        el('div', { class: 'slot-nav' }, nav(-14, 'Earlier dates'), el('span', { class: 'dim small' }, `${short(from)} to ${short(addDays(from, 13))}`), nav(14, 'Later dates')), form))));
}
export async function services({ query: q }) {
  const args = {}; if (q.get('category')) args.category = q.get('category'); if (q.get('date') && q.get('date') >= today()) args.date = q.get('date');
  const [s, m] = await Promise.all([call(T('services.search'), args), loadMedia()]);
  return el('div', { class: 'wrap page' }, title('Services in Chicago'), el('p', { class: 'dim' }, 'Chefs, photographers, massage and more, at your stay.'),
    catChips('#/services', SVC_CAT, q.get('category'), q), dateFilter('#/services', q),
    s.results.length ? el('ul', { class: 'cards cards-4' }, s.results.map(x => el('li', { class: 'card', 'data-service-id': x.service_id },
      el('a', { href: '#/services/' + x.service_id, tabindex: '-1', 'aria-hidden': 'true' }, photo(m, x.service_id, 0, x.title)),
      el('h3', {}, el('a', { href: '#/services/' + x.service_id }, x.title)),
      el('p', { class: 'dim small' }, `${SVC_CAT[x.category]} \u00b7 ${x.service_area} \u00b7 ${x.provider.name}`),
      el('p', { class: 'price' }, 'From ', el('strong', {}, usd(x.price_from_cents)))))) : el('div', { class: 'empty' }, el('p', {}, 'No services match. Try another category or date.')));
}
export async function service({ parts, query: q }) {
  const from = q.get('from') && q.get('from') >= today() ? q.get('from') : today();
  const [x, m, a] = await Promise.all([call(T('services.get'), { service_id: parts[1], from, days: 14 }), loadMedia(), call(T('account.get'))]);
  const s = x.service;
  const total = el('p', { class: 'book-total', 'aria-live': 'polite' });
  const btn = el('button', { class: 'btn brand wide', type: 'submit', 'data-action': 'bookings.create' }, 'Confirm and pay');
  const pk = el('fieldset', { class: 'packages' }, el('legend', {}, 'Choose a package'), s.packages.map((p, i) => el('label', { class: 'radio pkg', 'data-package': p.package_id },
    el('input', { type: 'radio', name: 'package', value: p.package_id, checked: i === 0 }), el('span', {}, el('strong', {}, p.name), el('span', { class: 'dim small' }, ` \u00b7 ${hours(p.duration_minutes)}`)), el('span', { class: 'pkg-price' }, usd(p.price_cents)))));
  const form = el('form', { class: 'slot-form', 'data-form': 'service', novalidate: true }, pk, slotPicker(s.slots, 'service'),
    el('p', { class: 'small' }, `Pay with ${a.account.guest.card.brand} ending in ${a.account.guest.card.last4} (simulated card). Full refund up to 24 hours before the start.`), total, el('div', { class: 'confirm-box' }, btn));
  const keep = draft('service:' + s.service_id, form);
  const sum = () => { const p = s.packages.find(x => x.package_id === (form.querySelector('[name=package]:checked') || {}).value); total.textContent = p ? `Total ${usd(p.price_cents)}` : ''; };
  form.addEventListener('change', sum); sum();
  form.addEventListener('submit', async ev => {
    ev.preventDefault(); const box = form.querySelector('.confirm-box'); clearInline(box);
    const slot = form.querySelector('[name=slot]:checked'), p = form.querySelector('[name=package]:checked');
    if (!p) return inline(box, 'Choose a package first.');
    if (!slot) return inline(box, 'Choose a time first.');
    const r = await write(T('bookings.create'), { service_id: s.service_id, package_id: p.value, slot_start: slot.value }, { saved: keep.clear, done: 'Your service is booked.', next: res => '#/trips/' + res.booking.booking_id + '/confirmed', where: box, button: btn });
  });
  const nav = (n, label) => { const d = addDays(from, n); return d < today() || d > '2027-03-31' ? null : el('a', { class: 'btn ghost small', href: `#/services/${s.service_id}?from=${d}` }, label); };
  return el('div', { class: 'wrap page item-page', 'data-service-id': s.service_id }, back('#/services', 'Services'), title(s.title),
    el('p', { class: 'subtitle' }, `${SVC_CAT[s.category]} \u00b7 ${s.service_area} and nearby, Chicago`),
    el('div', { class: 'gallery' }, [0, 1, 2].map(n => photo(m, s.service_id, n, s.title, n ? 'side' : 'main'))),
    el('div', { class: 'listing-grid' },
      el('div', {}, el('section', { class: 'sec host-line' }, el('span', { class: 'avatar', 'aria-hidden': 'true' }, s.provider.name[0]), el('div', {}, el('strong', {}, s.provider.name), el('p', { class: 'dim small' }, `In business since ${s.provider.in_business_since}`))),
        el('section', { class: 'sec' }, el('h2', {}, 'About this service'), el('p', { class: 'prose' }, s.description), el('p', { class: 'dim' }, s.provider.about))),
      el('aside', { class: 'book-card' }, el('div', { class: 'book-card-in' }, el('p', { class: 'book-price' }, 'From ', el('strong', {}, usd(s.price_from_cents))),
        el('div', { class: 'slot-nav' }, nav(-14, 'Earlier dates'), el('span', { class: 'dim small' }, `${short(from)} to ${short(addDays(from, 13))}`), nav(14, 'Later dates')), form))));
}

// ---- Account
export async function account() {
  const a = (await call(T('account.get'))).account, g = a.guest;
  return el('div', { class: 'wrap page account' }, title('Account'),
    el('div', { class: 'account-grid' },
      el('section', { class: 'profile-card' }, el('span', { class: 'avatar big', 'aria-hidden': 'true' }, g.first_name[0]), el('h2', {}, g.display_name), el('p', { class: 'dim' }, 'Guest'),
        el('dl', { class: 'facts' }, el('dt', {}, 'Trips'), el('dd', {}, String(a.trips.past.length)), el('dt', {}, 'Reviews'), el('dd', {}, String(a.reviews_written.length)), el('dt', {}, 'Member since'), el('dd', {}, monthName(g.member_since.slice(0, 7)))),
        g.identity_verified ? el('p', { class: 'small' }, '\u2713 Identity verified') : null),
      el('div', {},
        el('section', { class: 'sec' }, el('h2', {}, 'Personal info'), el('dl', { class: 'facts wide' }, el('dt', {}, 'Legal name'), el('dd', {}, `${g.first_name} ${g.last_name}`), el('dt', {}, 'Email'), el('dd', {}, g.email), el('dt', {}, 'Phone'), el('dd', {}, g.phone), el('dt', {}, 'About'), el('dd', {}, g.about))),
        el('section', { class: 'sec' }, el('h2', {}, 'Payments'), el('p', {}, `${g.card.brand} ending in ${g.card.last4}`, el('span', { class: 'dim small' }, ' (simulated card, nothing is charged)'))),
        el('section', { class: 'sec' }, el('h2', {}, 'Saved guests'), el('ul', { class: 'plain' }, a.saved_guests.map(s => el('li', { 'data-saved-guest': s.guest_id }, s.name, el('span', { class: 'dim small' }, ` (${s.kind})`))))),
        el('section', { class: 'sec' }, el('h2', {}, 'Preferences'), el('p', {}, `Currency: ${a.preferences.currency} \u00b7 Language: ${a.preferences.language}`)),
        el('section', { class: 'sec' }, el('h2', {}, 'Trips'), el('p', {}, el('a', { href: '#/trips' }, `${plural(a.trips.upcoming.length + a.trips.current.length, 'upcoming trip')}`), ' \u00b7 ', el('a', { href: '#/trips?tab=past' }, plural(a.trips.past.length, 'past trip')), ' \u00b7 ', el('a', { href: '#/trips?tab=cancelled' }, `${a.trips.cancelled.length} cancelled`))),
        el('section', { class: 'sec' }, el('h2', {}, 'Reviews you have written'), a.reviews_written.length ? el('ul', { class: 'reviews' }, a.reviews_written.slice().reverse().map(r => el('li', { class: 'review', 'data-review': r.review_id },
          el('p', {}, el('a', { href: '#/rooms/' + r.listing_id }, r.title), el('span', { class: 'dim small' }, ` \u00b7 ${monthName(r.created_at.slice(0, 7))} \u00b7 ${'\u2605'.repeat(r.overall)}`)), el('p', {}, r.text)))) : el('p', { class: 'dim' }, 'No reviews yet.')))));
}

// ---- Host view (read only): today, listings, reservations, earnings and each listing's calendar with its reason
export async function host({ query: q }) {
  const month = /^\d{4}-\d{2}$/.test(q.get('month') || '') ? q.get('month') : today().slice(0, 7);
  const h = await call(T('host.summary'), { month });
  const shift = n => { const d = new Date(month + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  const earn = Object.entries(h.earnings.by_month).slice(-12);
  const max = Math.max(1, ...earn.map(([, v]) => v));
  const title2 = id => (h.listings.find(l => l.listing_id === id) || {}).title || id;
  const guestOf = Object.fromEntries([...h.reservations, ...h.upcoming].map(r => [r.reservation_id, r.guest_first_name]));
  const SRC = { booking: 'Booked', stay: 'Booked', host_block: 'Blocked by you', host_cancellation_block: 'Blocked after a cancellation' };
  return el('div', { class: 'wrap page host' }, title(`Welcome back, ${h.host.name}`),
    el('p', { class: 'dim' }, `${h.host.superhost ? 'Superhost \u00b7 ' : ''}Hosting since ${h.host.joined_year} \u00b7 response rate ${h.host.response_rate_pct}%`),
    el('section', { class: 'sec' }, el('h2', {}, 'Upcoming reservations'), h.upcoming.length ? el('table', { class: 'table' }, el('thead', {}, el('tr', {}, ['Guest', 'Listing', 'Dates', 'Guests', 'Payout'].map(x => el('th', {}, x)))),
      el('tbody', {}, h.upcoming.slice(0, 10).map(r => el('tr', { 'data-reservation': r.reservation_id }, el('td', {}, r.guest_first_name), el('td', {}, title2(r.listing_id)), el('td', { class: 'nowrap' }, range(r.check_in, r.check_out)), el('td', {}, guestLine(r.guests)), el('td', { class: 'num' }, usd(r.payout_cents)))))) : el('p', { class: 'dim' }, 'No upcoming reservations.')),
    el('section', { class: 'sec' }, el('h2', {}, 'Your listings'), el('ul', { class: 'plain listing-rows' }, h.listings.map(l => el('li', {}, el('a', { href: '#/rooms/' + l.listing_id }, l.title), ' ', rating(l.rating), el('span', { class: 'dim small' }, ` \u00b7 ${l.neighborhood} \u00b7 ${l.instant_book ? 'Instant Book on' : 'Instant Book off'}`))))),
    el('section', { class: 'sec' }, el('div', { class: 'row-head' }, el('h2', {}, `Calendar and reservations, ${monthName(month)}`),
      el('div', { class: 'cal-nav' }, el('a', { class: 'btn ghost small', href: '#/host?month=' + shift(-1), 'aria-label': 'Previous month' }, '\u2039'), el('a', { class: 'btn ghost small', href: '#/host?month=' + shift(1), 'aria-label': 'Next month' }, '\u203A'))),
      h.calendar.map(c => el('div', { class: 'host-cal', 'data-listing': c.listing_id }, el('h3', {}, title2(c.listing_id)), el('div', { class: 'host-days' }, c.nights.map(n => el('span', { class: 'hd ' + (n.status === 'available' ? 'free' : 'busy'), title: n.status === 'available' ? `${day(n.date)}: available, ${usd(n.price_cents)}` : `${day(n.date)}: ${SRC[n.source.kind] || 'Unavailable'}${guestOf[n.source.id] ? ', ' + guestOf[n.source.id] : ''}`, 'data-date': n.date, 'data-source': n.status === 'available' ? '' : n.source.kind },
        String(Number(n.date.slice(8)))))))),
      el('p', { class: 'dim small' }, 'Dark days are booked or blocked; hover a day for the reason.'),
      h.reservations.length ? el('table', { class: 'table' }, el('thead', {}, el('tr', {}, ['Guest', 'Listing', 'Dates', 'Status', 'Guest paid', 'Payout'].map(x => el('th', {}, x)))),
        el('tbody', {}, h.reservations.map(r => el('tr', {}, el('td', {}, r.guest_first_name), el('td', {}, title2(r.listing_id)), el('td', { class: 'nowrap' }, range(r.check_in, r.check_out)), el('td', {}, el('span', { class: 'badge ' + r.status }, r.status === 'completed' ? 'Completed' : r.status === 'current' ? 'Checked in' : r.status === 'cancelled' ? 'Cancelled' : 'Upcoming')), el('td', { class: 'num' }, usd(r.guest_paid_cents)), el('td', { class: 'num' }, usd(r.payout_cents)))))) : el('p', { class: 'dim' }, 'No reservations this month.')),
    el('section', { class: 'sec' }, el('h2', {}, 'Earnings'), el('p', { class: 'dim small' }, 'Payouts after the 3% host service fee, by month of check-in.'),
      el('ul', { class: 'bars' }, earn.map(([mo, v]) => el('li', { 'data-month': mo }, el('span', { class: 'bar-v' }, el('span', { class: 'fill h' + Math.round(v / max * 20) })), el('span', { class: 'small nowrap' }, short(mo + '-01').split(' ')[0]), el('span', { class: 'small num nowrap' }, usd(Math.round(v / 100) * 100)))))));
}

// ---- Credits
export async function credits() {
  const m = await loadMedia();
  const rows = Object.entries(m.photos).flatMap(([id, list]) => list.map(p => ({ id, ...p })));
  return el('div', { class: 'wrap page' }, title('Photo and map credits'),
    el('section', { class: 'sec' }, el('h2', {}, 'Maps'), el('p', {}, `${m.maps.source ? m.maps.source.name : 'USGS The National Map'}, public domain (US Government work). `,
      m.maps.source ? el('a', { href: m.maps.source.licence_url, target: '_blank', rel: 'noopener' }, 'USGS copyright and credits') : null),
      el('ul', { class: 'plain' }, Object.values(m.maps.cities).map(c => el('li', {}, `${c.name}: ${Object.values(c.levels).map(L => `${Math.round(L.half_height_mi * 2)} miles top to bottom, retrieved ${day(L.retrieved_on)}`).join('; ')}`)))),
    el('section', { class: 'sec' }, el('h2', {}, 'Photos'),
      rows.length ? el('table', { class: 'table credits' }, el('thead', {}, el('tr', {}, ['Shown on', 'Author', 'Licence', 'Source'].map(x => el('th', {}, x)))),
        el('tbody', {}, rows.map(r => el('tr', {}, el('td', {}, r.item_title), el('td', {}, r.author), el('td', {}, r.licence_url ? el('a', { href: r.licence_url, target: '_blank', rel: 'noopener' }, r.licence) : r.licence), el('td', {}, el('a', { href: r.source, target: '_blank', rel: 'noopener' }, 'Wikimedia Commons'))))))
        : el('p', { class: 'dim', 'data-photos': '0' }, 'No photos are bundled yet. Photos will be openly licensed pictures from Wikimedia Commons, each credited here with its author and licence.')));
}
