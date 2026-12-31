// Trips pages: the trips list (upcoming, past, cancelled), a trip's details with its price lines, changes,
// cancellation and refund, the booking confirmation, change with preview and confirm, cancel with preview, and the
// review form. Each page reads and writes through Lanternfield MCP tools only.
import {
  T, el, usd, day, range, at, plural, addDays, guestLine, RATING_CATS, CITY_NAMES, loadMedia, photo, state, call, write, inline, clearInline, draft, field, title, back, today, message
} from './ui.js';
import { priceDetails } from './stays.js';

const PHASE = { upcoming: 'Upcoming', current: 'Happening now', completed: 'Completed', cancelled: 'Cancelled' };
const KIND = { stay: 'Stay', experience: 'Experience', service: 'Service' };
async function bookingById(id) {
  const all = (await call(T('bookings.list'), {})).bookings;
  const b = all.find(x => x.booking_id === id);
  if (!b) throw Object.assign(Error('This reservation is not on your account.'), { code: 'not_found' });
  return b;
}
const when = b => b.kind === 'stay' ? range(b.check_in, b.check_out) : at(b.starts_at);
const badge = b => el('span', { class: 'badge ' + b.phase, 'data-phase': b.phase }, b.status === 'cancelled_by_host' ? 'Cancelled by host' : PHASE[b.phase]);
const canReview = b => b.kind === 'stay' && b.phase === 'completed' && !b.review_id && Date.parse(b.review_window_closes_at) > Date.parse(state.now);

function tripCard(b, m) {
  const img = b.kind === 'stay' ? photo(m, b.listing_id, 0, b.title, 'thumb') : photo(m, b.experience_id || b.service_id, 0, b.title, 'thumb');
  return el('li', { class: 'trip-card', 'data-booking-id': b.booking_id },
    el('a', { class: 'trip-link', href: '#/trips/' + b.booking_id }, img,
      el('div', { class: 'trip-info' }, el('p', { class: 'dim small' }, `${KIND[b.kind]} in ${CITY_NAMES[b.city_id]}`), el('h3', {}, b.title), el('p', {}, when(b)), badge(b),
        canReview(b) ? el('p', { class: 'small accent' }, 'Write a review') : null)));
}
export async function trips({ query: q }) {
  const [list, m] = await Promise.all([call(T('bookings.list'), {}), loadMedia()]);
  const tab = q.get('tab') || 'upcoming';
  const groups = { upcoming: list.bookings.filter(b => b.phase === 'upcoming' || b.phase === 'current').sort((a, b) => a.starts_at.localeCompare(b.starts_at)), past: list.bookings.filter(b => b.phase === 'completed'), cancelled: list.bookings.filter(b => b.phase === 'cancelled') };
  const label = { upcoming: 'Upcoming', past: 'Past', cancelled: 'Cancelled' };
  const shown = groups[tab] || groups.upcoming;
  return el('div', { class: 'wrap page' }, title('Trips'),
    el('nav', { class: 'seg-tabs', 'aria-label': 'Trips' }, Object.keys(groups).map(k => el('a', { href: '#/trips?tab=' + k, class: 'seg' + (k === tab ? ' on' : ''), 'aria-current': k === tab ? 'page' : false, 'data-tab': k }, `${label[k]} (${groups[k].length})`))),
    shown.length ? el('ul', { class: 'trip-list' }, shown.map(b => tripCard(b, m)))
      : el('div', { class: 'empty' }, el('h2', {}, tab === 'upcoming' ? 'No trips booked yet' : 'Nothing here'), el('p', {}, tab === 'upcoming' ? 'Time to dust off your bags and start planning your next adventure.' : ''), el('a', { class: 'btn brand', href: '#/' }, 'Start searching')),
    el('section', { class: 'sec' }, el('h2', {}, 'Find a reservation'), findForm()));
}
function findForm() {
  const input = el('input', { name: 'code', 'aria-label': 'Confirmation code', maxlength: '10', autocomplete: 'off', placeholder: 'LF1234ABCD' });
  const f = el('form', { class: 'inline-form', 'data-form': 'find', onsubmit: async e => {
    e.preventDefault(); clearInline(f);
    if (!/^[A-Za-z0-9]{10}$/.test(input.value.trim())) return inline(f, 'A confirmation code has 10 letters and numbers.');
    try { const r = await call(T('bookings.find'), { confirmation_code: input.value.trim() }); location.hash = '#/trips/' + r.booking.booking_id; }
    catch (err) { inline(f, err.code === 'not_found' ? 'No reservation on your account has that confirmation code.' : err.message); }
  } }, field('Confirmation code', input), el('button', { class: 'btn ghost', type: 'submit' }, 'Find'));
  draft('find', f);
  return f;
}

export async function detail({ parts }) {
  const b = await bookingById(parts[1]);
  const m = await loadMedia();
  const stay = b.kind === 'stay';
  const item = stay ? (await call(T('listings.get'), { listing_id: b.listing_id, reviews_limit: 1 })) : null;
  const l = item && item.listing;
  const actions = [];
  if (b.status === 'confirmed' && (b.phase === 'upcoming')) {
    if (stay) actions.push(el('a', { class: 'btn ghost', href: `#/trips/${b.booking_id}/change` }, 'Change reservation'));
    actions.push(el('a', { class: 'btn ghost', href: `#/trips/${b.booking_id}/cancel` }, 'Cancel reservation'));
  }
  if (stay) actions.push(el('a', { class: 'btn ghost', href: '#/inbox/new?listing=' + b.listing_id + '&booking=' + b.booking_id }, 'Message host'));
  if (canReview(b)) actions.push(el('a', { class: 'btn brand', href: `#/trips/${b.booking_id}/review` }, 'Write a review'));
  const reviewNote = stay && b.phase === 'completed' && b.status === 'confirmed'
    ? (b.review_id ? el('p', { class: 'dim' }, 'You reviewed this stay.') : canReview(b) ? el('p', { class: 'dim' }, `You can review this stay until ${at(b.review_window_closes_at)}.`) : el('p', { class: 'dim' }, `Reviews for this stay closed on ${at(b.review_window_closes_at)}.`)) : null;
  const pkg = b.kind === 'service' ? (await call(T('services.get'), { service_id: b.service_id, days: 1 })).service.packages.find(p => p.package_id === b.package_id) : null;
  return el('div', { class: 'wrap page trip-detail', 'data-booking-id': b.booking_id }, back('#/trips' + (b.phase === 'completed' ? '?tab=past' : b.phase === 'cancelled' ? '?tab=cancelled' : ''), 'Trips'),
    el('div', { class: 'title-row' }, title(b.title), badge(b)),
    el('div', { class: 'detail-grid' },
      el('div', {},
        stay ? photo(m, b.listing_id, 0, b.title, 'wide') : photo(m, b.experience_id || b.service_id, 0, b.title, 'wide'),
        el('dl', { class: 'facts trip-facts' },
          stay ? [el('dt', {}, 'Check-in'), el('dd', {}, at(b.starts_at)), el('dt', {}, 'Checkout'), el('dd', {}, at(b.ends_at))] : [el('dt', {}, 'Starts'), el('dd', {}, at(b.starts_at)), el('dt', {}, 'Ends'), el('dd', {}, at(b.ends_at))],
          pkg ? [el('dt', {}, 'Package'), el('dd', {}, pkg.name)] : null,
          el('dt', {}, b.kind === 'service' ? 'Booked for' : 'Guests'), el('dd', {}, b.kind === 'service' ? 'Your stay' : guestLine(b.guests)),
          stay ? [el('dt', {}, 'Where'), el('dd', {}, `${l.neighborhood}, ${CITY_NAMES[b.city_id]}`), el('dt', {}, 'Host'), el('dd', {}, l.host_name)] : null,
          el('dt', {}, 'Confirmation code'), el('dd', { 'data-code': b.confirmation_code }, b.confirmation_code),
          el('dt', {}, 'Cancellation policy'), el('dd', {}, stay ? l.cancellation.name : 'Full refund up to 24 hours before the start'),
          stay && l.self_check_in && b.phase !== 'cancelled' ? [el('dt', {}, 'Check-in method'), el('dd', {}, `Self check-in with the ${l.self_check_in_method === 'smart_lock' ? 'smart lock' : l.self_check_in_method === 'keypad' ? 'keypad' : 'lockbox'}`)] : null),
        el('div', { class: 'actions' }, actions), reviewNote,
        stay ? el('p', {}, el('a', { href: '#/rooms/' + b.listing_id }, 'Show the listing')) : el('p', {}, el('a', { href: b.kind === 'experience' ? '#/experiences/' + b.experience_id : '#/services/' + b.service_id }, `Show the ${b.kind}`))),
      el('div', { class: 'pay-side' },
        el('section', { class: 'summary-card' }, priceDetails(b.price),
          el('div', { class: 'line' }, el('span', {}, `Paid with ${b.payment.brand} ${b.payment.last4}`), el('span', {}, usd(b.paid_cents))),
          b.refunded_cents ? el('div', { class: 'line minus', 'data-refunded': String(b.refunded_cents) }, el('span', {}, 'Refunded'), el('span', {}, '-' + usd(b.refunded_cents))) : null,
          b.refunded_cents ? el('div', { class: 'line total' }, el('span', {}, 'Net paid'), el('span', {}, usd(b.paid_cents - b.refunded_cents))) : null),
        b.changes.length ? el('section', { class: 'summary-card' }, el('h3', {}, 'Changes'), el('ul', { class: 'plain' }, b.changes.map(c => el('li', {},
          `${day(c.at)}: ${range(c.from.check_in, c.from.check_out)}, ${guestLine(c.from.guests)} changed to ${range(c.to.check_in, c.to.check_out)}, ${guestLine(c.to.guests)}. `,
          c.difference_cents > 0 ? `You paid ${usd(c.difference_cents)} more.` : c.difference_cents < 0 ? `You were refunded ${usd(-c.difference_cents)}.` : 'No price difference.')))) : null,
        b.cancellation ? el('section', { class: 'summary-card', 'data-cancellation': b.cancellation.by }, el('h3', {}, b.cancellation.by === 'host' ? 'Cancelled by the host' : 'Cancelled'),
          el('p', {}, `${day(b.cancellation.at)}. Refund: ${usd(b.cancellation.refund_cents)}${b.paid_cents - b.cancellation.refund_cents > 0 ? `; kept: ${usd(b.paid_cents - b.cancellation.refund_cents)}` : ''}.`),
          el('p', { class: 'dim small' }, b.cancellation.by === 'host' ? 'The host cancelled, so everything you paid was refunded.' : b.cancellation.rule)) : null)));
}

export async function confirmed({ parts }) {
  const b = await bookingById(parts[1]);
  const m = await loadMedia();
  return el('div', { class: 'wrap page confirmed', 'data-booking-id': b.booking_id },
    title(b.status === 'confirmed' ? 'Your reservation is confirmed' : 'This reservation is cancelled'),
    el('div', { class: 'detail-grid' }, el('div', {},
      b.kind === 'stay' ? photo(m, b.listing_id, 0, b.title, 'wide') : photo(m, b.experience_id || b.service_id, 0, b.title, 'wide'),
      el('h2', {}, b.title), el('p', {}, when(b), b.kind !== 'service' ? ' \u00b7 ' + guestLine(b.guests) : ''),
      el('p', {}, 'Confirmation code ', el('strong', { 'data-code': b.confirmation_code }, b.confirmation_code)),
      el('div', { class: 'actions' }, el('a', { class: 'btn brand', href: '#/trips/' + b.booking_id }, 'Show trip details'), b.kind === 'stay' ? el('a', { class: 'btn ghost', href: '#/inbox/new?listing=' + b.listing_id + '&booking=' + b.booking_id }, 'Message host') : null)),
    el('div', { class: 'summary-card' }, priceDetails(b.price), el('div', { class: 'line' }, el('span', {}, `Paid with ${b.payment.brand} ${b.payment.last4}`), el('span', {}, usd(b.paid_cents))))));
}

// ---- Change with preview. Any change to the form removes the preview, so Confirm always sends what is shown.
export async function change({ parts }) {
  const b = await bookingById(parts[1]);
  const l = (await call(T('listings.get'), { listing_id: b.listing_id, reviews_limit: 1 })).listing;
  const formId = 'change:' + b.booking_id;
  const ci = el('input', { type: 'date', name: 'check_in', min: today(), max: '2027-03-30', value: b.check_in, 'aria-label': 'New check-in' });
  const co = el('input', { type: 'date', name: 'check_out', min: addDays(today(), 1), max: '2027-03-31', value: b.check_out, 'aria-label': 'New checkout' });
  const g = (name, label, min, max) => { const s = el('select', { name, 'aria-label': label }, Array.from({ length: max - min + 1 }, (_, i) => el('option', { value: String(min + i) }, String(min + i)))); s.value = String(b.guests[name]); return field(label, s); };
  const previewBox = el('div', { class: 'preview', 'data-preview': 'none' });
  const previewBtn = el('button', { class: 'btn brand', type: 'submit', 'data-action': 'bookings.change_preview' }, 'Preview change');
  const form = el('form', { class: 'change-form', 'data-form': 'change', novalidate: true },
    el('div', { class: 'row2' }, field('New check-in', ci), field('New checkout', co)),
    el('div', { class: 'row4' }, g('adults', 'Adults', 1, 16), g('children', 'Children', 0, 15), g('infants', 'Infants', 0, 5), g('pets', 'Pets', 0, 5)),
    el('div', { class: 'row-end' }, previewBtn));
  const keep = draft(formId, form);
  const clearPreview = () => { previewBox.replaceChildren(); previewBox.dataset.preview = 'none'; };
  form.addEventListener('input', clearPreview); form.addEventListener('change', clearPreview);
  form.addEventListener('submit', async e => {
    e.preventDefault(); clearInline(form); clearPreview();
    if (!ci.value || !co.value) return inline(form, 'Add both dates.');
    if (co.value <= ci.value) return inline(form, message('invalid_dates'));
    const args = { booking_id: b.booking_id, check_in: ci.value, check_out: co.value, ...Object.fromEntries(['adults', 'children', 'infants', 'pets'].map(k => [k, Number(form.elements[k].value)])) };
    previewBtn.disabled = true;
    try {
      const p = (await call(T('bookings.change_preview'), args)).preview;
      const diff = p.difference_cents;
      const confirmBtn = el('button', { class: 'btn brand', type: 'button', 'data-action': 'bookings.change' }, 'Confirm change');
      const box = el('div', { class: 'confirm-box' },
        el('table', { class: 'compare' }, el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', {}, 'Now'), el('th', {}, 'New'))), el('tbody', {},
          el('tr', {}, el('th', {}, 'Dates'), el('td', {}, range(p.current.check_in, p.current.check_out)), el('td', {}, range(p.proposed.check_in, p.proposed.check_out))),
          el('tr', {}, el('th', {}, 'Guests'), el('td', {}, guestLine(p.current.guests)), el('td', {}, guestLine(p.proposed.guests))),
          el('tr', {}, el('th', {}, 'Total'), el('td', {}, usd(p.current.total_cents)), el('td', {}, usd(p.proposed.total_cents))))),
        priceDetails(p.proposed.price),
        el('p', { class: 'difference', 'data-difference': String(diff) }, diff > 0 ? `You pay ${usd(diff)} more.` : diff < 0 ? `You get ${usd(-diff)} back.` : 'The total stays the same.'),
        confirmBtn);
      confirmBtn.addEventListener('click', async () => {
        const r = await write(T('bookings.change'), { preview_id: p.preview_id }, { saved: keep.clear, done: diff > 0 ? `Reservation changed. You paid ${usd(diff)} more.` : diff < 0 ? `Reservation changed. ${usd(-diff)} is refunded.` : 'Reservation changed.', next: () => '#/trips/' + b.booking_id, where: box, button: confirmBtn });
          });
      previewBox.replaceChildren(box); previewBox.dataset.preview = p.preview_id;
      box.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      confirmBtn.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    } catch (err) { inline(form, err.message); }
    finally { previewBtn.disabled = false; }
  });
  return el('div', { class: 'wrap page change-page', 'data-booking-id': b.booking_id }, back('#/trips/' + b.booking_id, 'Trip details'), title('Change reservation'),
    el('p', {}, `${b.title} \u00b7 now ${range(b.check_in, b.check_out)}, ${guestLine(b.guests)}`),
    el('p', { class: 'dim small' }, `${l.title} has a ${l.min_stay}-night minimum stay and allows ${plural(l.max_guests, 'guest')}.`),
    b.phase !== 'upcoming' || b.status !== 'confirmed' ? el('p', { class: 'note', 'data-refusal': b.phase === 'cancelled' ? 'booking_cancelled' : 'stay_started' }, message(b.phase === 'cancelled' ? 'booking_cancelled' : 'stay_started')) : [form, previewBox]);
}

// ---- Cancel with preview
export async function cancel({ parts }) {
  const b = await bookingById(parts[1]);
  if (b.status !== 'confirmed' || b.phase !== 'upcoming') return el('div', { class: 'wrap page' }, back('#/trips/' + b.booking_id, 'Trip details'), title('Cancel reservation'),
    el('p', { class: 'note', 'data-refusal': b.phase === 'cancelled' ? 'booking_cancelled' : 'stay_started' }, message(b.phase === 'cancelled' ? 'booking_cancelled' : 'stay_started')));
  const p = (await call(T('bookings.cancel_preview'), { booking_id: b.booking_id })).preview;
  const btn = el('button', { class: 'btn brand', type: 'button', 'data-action': 'bookings.cancel' }, 'Cancel reservation');
  const box = el('div', { class: 'confirm-box' }, btn);
  btn.addEventListener('click', () => write(T('bookings.cancel'), { booking_id: b.booking_id }, { done: p.refund_cents ? `Reservation cancelled. ${usd(p.refund_cents)} is refunded.` : 'Reservation cancelled.', next: () => '#/trips/' + b.booking_id, where: box, button: btn }));
  return el('div', { class: 'wrap page cancel-page', 'data-booking-id': b.booking_id }, back('#/trips/' + b.booking_id, 'Trip details'), title('Cancel reservation'),
    el('p', {}, `${b.title} \u00b7 ${when(b)}`),
    el('section', { class: 'summary-card' },
      el('div', { class: 'line' }, el('span', {}, 'You paid'), el('span', {}, usd(p.paid_cents))),
      el('div', { class: 'line total', 'data-refund': String(p.refund_cents) }, el('span', {}, 'Your refund'), el('span', {}, usd(p.refund_cents))),
      p.kept_cents ? el('div', { class: 'line', 'data-kept': String(p.kept_cents) }, el('span', {}, 'Not refunded'), el('span', {}, usd(p.kept_cents))) : null,
      el('p', { class: 'small' }, p.policy_name ? `${p.policy_name} policy: ${p.rule}.` : p.rule),
      b.kind === 'stay' && p.hours_before_check_in != null ? el('p', { class: 'dim small' }, `Check-in is ${at(p.check_in_at)}, ${plural(p.hours_before_check_in, 'hour')} from now.`) : null),
    el('p', {}, b.kind === 'stay' ? 'The nights become available to other guests.' : 'Your spot is released.'), box);
}

// ---- Review a finished stay: overall stars, six categories, text
export async function review({ parts }) {
  const b = await bookingById(parts[1]);
  const l = (await call(T('listings.get'), { listing_id: b.listing_id, reviews_limit: 1 })).listing;
  const stars = (name, label) => el('fieldset', { class: 'stars-input', 'data-rating': name }, el('legend', {}, label),
    [1, 2, 3, 4, 5].map(n => el('label', { class: 'star' }, el('input', { type: 'radio', name, value: String(n), 'aria-label': `${label}: ${plural(n, 'star')}` }), el('span', { 'aria-hidden': 'true' }, '\u2605'), el('span', { class: 'n' }, String(n)))));
  const text = el('textarea', { name: 'text', rows: '6', maxlength: '2000', 'aria-label': 'Your review' });
  const btn = el('button', { class: 'btn brand', type: 'submit', 'data-action': 'reviews.create' }, 'Submit review');
  const form = el('form', { class: 'review-form', 'data-form': 'review', novalidate: true },
    stars('overall', 'Overall'), el('div', { class: 'cat-grid' }, RATING_CATS.map(([k, label]) => stars(k, label))),
    field('Write a public review', text, 'Tell future guests what you loved and what could be better.'),
    el('div', { class: 'confirm-box' }, btn));
  const keep = draft('review:' + b.booking_id, form);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const box = form.querySelector('.confirm-box'); clearInline(box);
    const missing = [['overall', 'Overall'], ...RATING_CATS].filter(([k]) => !form.querySelector(`[name=${k}]:checked`)).map(([, label]) => label);
    if (missing.length) return inline(box, `Choose stars for: ${missing.join(', ')}.`);
    if (!text.value.trim()) return inline(box, 'Write a few words about your stay.');
    const val = k => Number(form.querySelector(`[name=${k}]:checked`).value);
    const r = await write(T('reviews.create'), { booking_id: b.booking_id, overall: val('overall'), ratings: Object.fromEntries(RATING_CATS.map(([k]) => [k, val(k)])), text: text.value.trim() },
      { saved: keep.clear, done: 'Thanks, your review is posted.', next: () => '#/trips/' + b.booking_id, where: box, button: btn });
  });
  const closed = b.review_id ? 'already_reviewed' : b.phase === 'cancelled' ? 'booking_cancelled' : b.phase !== 'completed' ? 'stay_not_finished' : Date.parse(b.review_window_closes_at) <= Date.parse(state.now) ? 'review_window_closed' : null;
  return el('div', { class: 'wrap page review-page', 'data-booking-id': b.booking_id }, back('#/trips/' + b.booking_id, 'Trip details'), title(`How was your stay at ${l.host_name}'s place?`),
    el('p', {}, `${b.title} \u00b7 ${range(b.check_in, b.check_out)}`),
    closed ? el('p', { class: 'note', 'data-refusal': closed }, message(closed), closed === 'stay_not_finished' ? ` Checkout is ${at(b.ends_at)}.` : '') : [el('p', { class: 'dim small' }, `Reviews can be written until ${at(b.review_window_closes_at)}.`), form]);
}
