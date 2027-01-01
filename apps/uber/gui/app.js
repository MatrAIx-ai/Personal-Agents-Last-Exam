import * as api from '/bridge.js';
import {showMap, configureCity} from '/map.js';
import '/history-query.js';
import '/ride-products.js';
import '/booking-time.js';
const {localValue, toUTC} = globalThis.UberBookingTime;
let scheduledPickup = null, guestRider = null, riderConstraints = null;
const bookingArgs = () => ({...(riderConstraints ? {constraints: riderConstraints} : {}), ...(scheduledPickup ? {scheduled_pickup_at: scheduledPickup} : {}), ...(guestRider ? {rider: guestRider} : {})});
const quoteBookingArgs = q => ({...(q.constraints ? {constraints: q.constraints} : {}), ...(q.scheduled_pickup_at ? {scheduled_pickup_at: q.scheduled_pickup_at} : {}), ...(q.rider ? {rider: q.rider} : {})});
function restoreBooking(q) { riderConstraints = q?.constraints || null; scheduledPickup = q?.scheduled_pickup_at || null; guestRider = q?.rider || null; }
const {products, eligibility, amount: productAmount} = globalThis.UberProducts;
const {queryHistory} = globalThis.UberHistory;
const activityParams = new URLSearchParams(location.search);
let historyFilters = {month: activityParams.get('month') || '', status: activityParams.get('status') || '', search: activityParams.get('search') || '', offset: Math.max(0, Number(activityParams.get('offset')) || 0)};
const tripDate = at => new Intl.DateTimeFormat('en-US', {timeZone: view.city.timezone, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(at));
const $ = s => document.querySelector(s), money = cents => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(cents / 100);
const terminal = new Set(['completed', 'cancelled', 'unavailable', 'driver_cancelled']);
const labels = {driver_cancelled: 'Your driver cancelled', scheduled: 'Ride reserved', requested: 'Finding your driver', matched: 'Your driver is on the way', arriving: 'Your driver is approaching', arrived: 'Your driver has arrived', in_progress: 'Enjoy the ride', completed: 'You’ve arrived', cancelled: 'Ride cancelled', unavailable: 'No cars available'};
const copy = {driver_cancelled: 'Your driver cancelled before pickup. You were not charged. Search again to request another ride.', scheduled: 'Your reservation is saved. The demo clock advances automatically to dispatch time; driver availability is not guaranteed.', requested: 'We’re finding a nearby driver for your trip.', matched: 'Your pickup is reserved. Get ready to head out.', arriving: 'Make your way to the selected pickup point.', arrived: 'Your driver is waiting at the pickup point.', in_progress: 'Your trip is underway. Sit back and relax.', completed: 'Thanks for riding. Your receipt is ready below.', cancelled: 'Your cancellation has been confirmed.', unavailable: 'We couldn’t find a driver. Try requesting another ride.'};
let view = null, busy = false, ready = false, timer, selectedOrigin, selectedDestination, selectionsInitialized = false, mode = location.pathname === '/activity' ? 'activity' : 'ride';
let quoteId = new URLSearchParams(location.search).get('quote'), tripId = new URLSearchParams(location.search).get('trip'), observedQuoteVersion = null;
let receiptId = activityParams.get('receipt');
let quoteIdentity = null, cancelContext = null, renderSignature = '';
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) if (child !== null && child !== undefined) node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  return node;
}
const button = (text, className, action, props = {}) => el('button', {type: 'button', class: className, onclick: action, ...props}, text);
const place = id => view.locations.find(p => p.id === id);
function notice(error) {
  const text = error.code === 'stale_version' ? 'This ride changed. Review the updated details and try again.' : error.code === 'quote_expired' ? 'Your quote expired. Get a new price to continue.' : error.code === 'fee_changed' ? 'The cancellation fee changed. Review it before confirming.' : error.message || String(error);
  $('#notice').replaceChildren(el('span', {}, text)); $('#notice').hidden = false;
  if (api.hasPending()) $('#notice').append(button('Retry last action', 'text-button', () => action(async () => { const r = await api.recover(); navigateResult(r); })));
}
function navigateResult(result) {
  receiptId = null;
  if (result?.trip) { tripId = result.trip.id; quoteId = null; mode = 'ride'; }
  else if (result?.quote) { quoteId = result.quote.id; tripId = null; mode = 'ride'; observedQuoteVersion = result.version; quoteIdentity = quoteId; }
  updateURL();
}
function updateURL(replace = false) {
  const params = new URLSearchParams(); if (tripId && mode === 'ride') params.set('trip', tripId); else if (quoteId && mode === 'ride') params.set('quote', quoteId);
  if (receiptId && mode === 'ride') params.set('receipt', receiptId);
  if (mode === 'activity') for (const [key, value] of Object.entries(historyFilters)) if (value) params.set(key, String(value));
  const url = (mode === 'activity' ? '/activity' : '/') + (params.size ? '?' + params.toString() : '');
  if (replace || url === location.pathname + location.search) history.replaceState(null, '', url); else history.pushState(null, '', url);
}
function setBusy(value) { busy = value; $('#app').setAttribute('aria-busy', String(value)); }
async function refresh(force = false) {
  if (!ready || busy || api.hasPending()) return;
  const next = await api.read('uber.view.get');
  const signature = JSON.stringify(next.version);
  view = next;
  configureCity(view.city);
  document.querySelector('.city').textContent = view.city.name;
  document.title = 'Uber · ' + view.city.name + ' simulation';
  document.querySelector('.map-wrap').setAttribute('aria-label', view.city.name + ' route map');
  $('#app').dataset.version = next.version.epoch + ':' + next.version.revision;
  const restoredQuote = view.quotes.find(q => q.id === quoteId || q.id === view.trips.find(t => t.id === tripId)?.quote_id);
  if (!selectionsInitialized || selectedOrigin && !place(selectedOrigin)) selectedOrigin = restoredQuote?.origin_id || view.locations[0]?.id;
  if (!selectionsInitialized || selectedDestination && !place(selectedDestination)) selectedDestination = restoredQuote?.destination_id || place('osm-way-202372249')?.id || view.locations[1]?.id;
  if (!selectionsInitialized) restoreBooking(restoredQuote);
  selectionsInitialized = true;
  if (tripId && !view.trips.some(t => t.id === tripId)) tripId = null;
  if (quoteId && !view.quotes.some(q => q.id === quoteId)) { quoteId = null; quoteIdentity = null; }
  if (!tripId && !quoteId && mode === 'ride') tripId = view.trips.find(t => !terminal.has(t.status))?.id || null;
  if (force || signature !== renderSignature) { renderSignature = signature; render(); }
}
async function action(fn) {
  if (busy) return; setBusy(true); $('#notice').hidden = true;
  try { await fn(); }
  catch (error) { notice(error); }
  finally { setBusy(false); try { await refresh(true); } catch (error) { notice(error); } }
}
function routeSummary(quote) {
  return el('div', {class: 'route-summary'}, el('div', {class: 'route-stop'}, place(quote.origin_id)?.name || 'Pickup'), el('div', {class: 'route-stop'}, place(quote.destination_id)?.name || 'Destination'));
}
function fareDetails(breakdown, open = false) {
  return el('details', {class: 'fare-details', open}, el('summary', {}, 'Fare breakdown'),
    ...breakdown.lines.map(line => el('div', {class: 'fare-line'}, el('span', {}, line.label), el('span', {}, money(line.amount_cents)))),
    el('div', {class: 'fare-line total'}, el('span', {}, 'Total'), el('span', {'data-testid': 'fare-total'}, money(breakdown.total_cents))));
}
function routeDraftChanged(quote) {
  return selectedOrigin !== quote.origin_id || selectedDestination !== quote.destination_id || JSON.stringify(bookingArgs()) !== JSON.stringify(quoteBookingArgs(quote));
}
function syncRouteDraft() {
  const quote = view?.quotes.find(q => q.id === quoteId);
  if (!quote || mode !== 'ride' || !$('#confirm-ride')) return;
  const changed = routeDraftChanged(quote), expired = Date.parse(view.virtual_now) >= Date.parse(quote.expires_at);
  $('#confirm-ride').disabled = changed || !api.can(expired ? 'uber.quotes.create' : 'uber.rides.request');
  document.querySelectorAll('[data-product]').forEach(row => { row.disabled = changed || row.dataset.ineligible === 'true' || !api.can('uber.quotes.create'); });
  $('#quote-note').textContent = changed ? 'Ride details changed. Search again to update your route and price before confirming.' : expired ? 'This quote has expired. Get a new price before booking.' : 'Simulated fares and availability. No real charge.';
  showMap([place(selectedOrigin), place(selectedDestination)], changed ? null : quote);
}
function locationField(label, key, className) {
  const field = el('div', {class: 'location-field ' + className}), id = key === 'origin' ? selectedOrigin : selectedDestination;
  const input = el('input', {id: key, autocomplete: 'off', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': key + '-options', placeholder: label});
  input.value = place(id)?.name || '';
  const list = el('div', {id: key + '-options', class: 'suggestions', role: 'listbox', hidden: true});
  let activeIndex = -1;
  function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function choose(p) { if (key === 'origin') selectedOrigin = p.id; else selectedDestination = p.id; input.value = p.name; close(); input.focus(); close(); showMap([place(selectedOrigin), place(selectedDestination)]); syncRouteDraft(); }
  function search() {
    const query = input.value.trim().toLowerCase(); const matches = view.locations.filter(p => p.simulation_enabled && p.name.toLowerCase().includes(query));
    list.replaceChildren(...matches.map((p, i) => el('button', {type: 'button', id: key + '-option-' + i, role: 'option', 'data-location-id': p.id, 'aria-selected': 'false', onmousedown: event => event.preventDefault(), onclick: () => choose(p)}, p.name)));
    if (!matches.length) list.append(el('p', {class: 'muted'}, 'No matching location. Choose a pilot location.'));
    list.hidden = false; input.setAttribute('aria-expanded', 'true'); activeIndex = -1;
  }
  input.addEventListener('focus', () => { input.select(); search(); });
  input.addEventListener('input', () => { if (key === 'origin') selectedOrigin = null; else selectedDestination = null; search(); syncRouteDraft(); });
  input.addEventListener('blur', close);
  input.addEventListener('keydown', event => {
    if (list.hidden && ['ArrowDown', 'ArrowUp'].includes(event.key)) search();
    const options = [...list.querySelectorAll('button')];
    if (event.key === 'Escape') close();
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); activeIndex = Math.max(0, Math.min(options.length - 1, activeIndex + (event.key === 'ArrowDown' ? 1 : -1))); options.forEach((o, i) => o.setAttribute('aria-selected', String(i === activeIndex))); if (options[activeIndex]) { input.setAttribute('aria-activedescendant', options[activeIndex].id); options[activeIndex].scrollIntoView({block: 'nearest'}); } }
    if (event.key === 'Enter' && !list.hidden) { event.preventDefault(); if (options[activeIndex < 0 ? 0 : activeIndex]) options[activeIndex < 0 ? 0 : activeIndex].click(); }
  });
  field.append(el('label', {for: key}, label), el('div', {class: 'input-wrap'}, input, button('×', 'clear-location', () => { input.value = ''; if (key === 'origin') selectedOrigin = null; else selectedDestination = null; input.focus(); search(); showMap([place(selectedOrigin), place(selectedDestination)]); syncRouteDraft(); }, {'aria-label': 'Clear ' + label.toLowerCase()})), list); return field;
}
function bookingSummary(q) {
  return el('div', {class: 'booking-summary'},
    q.constraints ? el('p', {}, 'Ride requirements: ' + (q.constraints.passenger_count || 1) + ' passengers · ' + (q.constraints.max_fare_cents === undefined ? 'No budget limit' : 'Budget ' + money(q.constraints.max_fare_cents)) + ' · ' + (q.constraints.preference || 'any').replace('_', ' ') + (q.constraints.arrive_by ? ' · Arrive by ' + tripDate(q.constraints.arrive_by) + ' ' + view.city.timezone : '')) : null,
    q.scheduled_pickup_at ? el('p', {}, 'Reserved pickup: ' + tripDate(q.scheduled_pickup_at) + ' · ' + view.city.timezone) : null,
    q.rider ? el('p', {}, 'For ' + q.rider.name + ' · ' + q.rider.phone + ' · Paid by your account. No SMS is sent.') : null,
    q.scheduled_pickup_at ? el('p', {class: 'note'}, 'Simulation policy: free cancellation until 60 minutes before pickup; ' + money(view.pricing_rules.cancel_fee_cents) + ' afterward. No reservation surcharge.') : null);
}
function preferenceDialog(title, build) {
  const dialog = $('#preference-dialog');
  dialog.replaceChildren(el('div', {class: 'dialog-content'}, button('×', 'close-dialog', () => dialog.close(), {'aria-label': 'Close preferences'}), el('h2', {id: 'preference-title'}, title)));
  build(dialog.firstChild, dialog); dialog.showModal();
}
function openSchedule() {
  preferenceDialog('When do you want to be picked up?', (content, dialog) => {
    const input = el('input', {type: 'datetime-local', id: 'scheduled-time', required: true});
    input.value = localValue(scheduledPickup || new Date(Date.parse(view.virtual_now) + 7200000), view.city.timezone);
    const error = el('p', {role: 'alert', class: 'note'});
    content.append(el('p', {}, 'Times use ' + view.city.timezone + '. Simulation clock: ' + tripDate(view.virtual_now)),
      el('form', {onsubmit: event => {
        event.preventDefault();
        try {
          const at = toUTC(input.value, view.city.timezone), lead = Date.parse(at) - Date.parse(view.virtual_now);
          if (lead < 1800000 || lead > 30 * 86400000) throw new Error('Choose a pickup from 30 minutes to 30 days after the simulation clock.');
          scheduledPickup = at; dialog.close(); render();
        } catch (e) { error.textContent = e.message; }
      }}, el('label', {for: 'scheduled-time'}, 'Pickup date and time'), input,
      el('p', {}, 'Schedule 30 minutes to 30 days ahead. Free cancellation until 60 minutes before pickup; ' + money(view.pricing_rules.cancel_fee_cents) + ' afterward. Simulated policy, with no reservation surcharge.'), error,
      el('button', {type: 'submit', class: 'primary'}, 'Next'), button('Clear · Pickup now', 'secondary', () => { scheduledPickup = null; dialog.close(); render(); })));
  });
}
function openRider() {
  preferenceDialog('Choose a rider', (content, dialog) => {
    const name = el('input', {id: 'guest-name', maxlength: 100, autocomplete: 'off', required: true}); name.value = guestRider?.name || '';
    const phone = el('input', {id: 'guest-phone', type: 'tel', placeholder: '+12025550123', autocomplete: 'off', required: true, pattern: '\\+[1-9][0-9]{7,14}'}); phone.value = guestRider?.phone || '';
    const form = el('form', {hidden: !guestRider, onsubmit: event => {
      event.preventDefault();
      if (!name.value.trim() || /[\x00-\x1f\x7f]/.test(name.value)) { name.setCustomValidity('Enter a rider name without control characters.'); name.reportValidity(); return; }
      guestRider = {name: name.value.trim(), phone: phone.value}; dialog.close(); render();
    }}, el('label', {for: 'guest-name'}, 'Rider name'), name, el('label', {for: 'guest-phone'}, 'Phone number'), phone,
      el('p', {class: 'note'}, 'Use synthetic contact details. Your account pays and retains the receipt. No SMS or real ride is sent.'), el('button', {type: 'submit', class: 'primary'}, 'Done'));
    name.oninput = () => name.setCustomValidity('');
    content.append(button('Me', 'secondary', () => { guestRider = null; dialog.close(); render(); }), button('Order ride for someone else', 'secondary', () => { form.hidden = false; name.focus(); }), form);
  });
}
function openConstraints() {
  preferenceDialog('Ride requirements', (content, dialog) => {
    const count = el('input', {id: 'passenger-count', type: 'number', min: 1, max: 6, step: 1, required: true}); count.value = riderConstraints?.passenger_count || 1;
    const budget = el('input', {id: 'ride-budget', type: 'number', min: 0, step: '.01'}); budget.value = riderConstraints?.max_fare_cents === undefined ? '' : (riderConstraints.max_fare_cents / 100).toFixed(2);
    const preference = el('select', {id: 'ride-preference'}, ...[['any','Any ride'],['comfort','Comfort or Black'],['large_vehicle','Large vehicle (UberXL)'],['premium','Premium (Black)']].map(([value,label]) => el('option', {value}, label))); preference.value = riderConstraints?.preference || 'any';
    const deadline = el('input', {id: 'arrival-deadline', type: 'datetime-local'}); deadline.value = riderConstraints?.arrive_by ? localValue(riderConstraints.arrive_by, view.city.timezone) : '';
    const error = el('p', {role: 'alert'});
    content.append(el('form', {onsubmit: event => {
      event.preventDefault();
      try {
        const c = {passenger_count: Number(count.value), preference: preference.value};
        if (budget.value !== '') { c.max_fare_cents = Math.round(Number(budget.value) * 100); if (!Number.isSafeInteger(c.max_fare_cents)) throw new Error('Budget is too large.'); }
        if (deadline.value) c.arrive_by = toUTC(deadline.value, view.city.timezone);
        riderConstraints = c; dialog.close(); render();
      } catch (e) { error.textContent = e.message; }
    }}, el('label', {for: 'passenger-count'}, 'Passengers'), count, el('label', {for: 'ride-budget'}, 'Maximum fare (USD, optional)'), budget,
      el('label', {for: 'ride-preference'}, 'Ride preference'), preference, el('label', {for: 'arrival-deadline'}, 'Arrive by (optional)'), deadline,
      el('p', {class: 'note'}, 'Deadline uses ' + view.city.timezone + '. Estimated arrival is checked again at confirmation; traffic and later dispatch delays are not guaranteed.'), error,
      el('button', {type: 'submit', class: 'primary'}, 'Apply requirements'), button('Clear requirements', 'secondary', () => { riderConstraints = null; dialog.close(); render(); })));
  });
}
function renderBooking(panel) {
  panel.append(el('h1', {}, 'Get a ride'));
  const form = el('form', {onsubmit: event => { event.preventDefault(); action(async () => {
    if (!selectedOrigin || !selectedDestination) throw new Error('Select a pickup and destination from the suggestions.');
    if (selectedOrigin === selectedDestination) throw new Error('Choose a different destination.');
    navigateResult(await api.write('uber.quotes.create', {origin_id: selectedOrigin, destination_id: selectedDestination, ...bookingArgs()}, view.version));
  }); }});
  form.append(el('div', {class: 'fields'}, locationField('Pickup location', 'origin', 'pickup'), locationField('Dropoff location', 'destination', 'destination')),
    el('div', {class: 'trip-preferences'}, button(scheduledPickup ? '◷ ' + tripDate(scheduledPickup) : '◷ Pickup now', 'preference', openSchedule, {id: 'pickup-time'}), button(guestRider ? 'For ' + guestRider.name : 'For me', 'preference', openRider, {id: 'choose-rider'})),
    button(riderConstraints ? 'Edit ride requirements' : 'Ride requirements', 'text-button', openConstraints, {id: 'ride-requirements'}),
    button('Swap locations', 'text-button', () => { [selectedOrigin, selectedDestination] = [selectedDestination, selectedOrigin]; render(); }),
    el('button', {type: 'submit', class: 'primary', disabled: !api.can('uber.quotes.create')}, 'Search'));
  if (scheduledPickup && Date.parse(scheduledPickup) - Date.parse(view.virtual_now) < 1800000) {
    form.append(el('p', {class: 'note', role: 'alert'}, 'The original pickup is too soon. Choose a new time or select Pickup now.'));
  }
  panel.append(form, el('details', {class: 'service-note'}, el('summary', {}, view.city.name + ' service area'), el('p', {}, view.locations.length + ' selected places. Pickup points are provisional. Immediate or reserved rides, for you or a guest. One unfinished ride per account.')));
  if (!api.can('uber.quotes.create')) panel.append(el('p', {class: 'readonly'}, 'This run is read-only. You can view existing rides.'));
  showMap([place(selectedOrigin), place(selectedDestination)]);
}
function newRide(quote = null, keepDetails = true) {
  restoreBooking(keepDetails ? quote : null);
  if (quote) {
    selectedOrigin = quote.origin_id;
    selectedDestination = quote.destination_id;
  }
  receiptId = null; tripId = quoteId = quoteIdentity = null; observedQuoteVersion = null;
  mode = 'ride'; updateURL(); render();
}
function renderQuote(panel, quote) {
  if (quoteIdentity !== quote.id) { observedQuoteVersion = view.version; quoteIdentity = quote.id; }
  const expired = Date.parse(view.virtual_now) >= Date.parse(quote.expires_at);
  const baseFare = quote.fare_breakdown.lines.filter(l => l.code !== 'ride_option').reduce((n, l) => n + l.amount_cents, 0);
  panel.append(button('← Change locations', 'text-button back', () => newRide(quote)), el('h1', {}, 'Choose a ride'));
  const options = el('div', {role: 'radiogroup', 'aria-label': 'Ride options'});
  for (const product of products) {
    const selected = product.id === quote.ride_type;
    const arrival = new Date(Date.parse(quote.scheduled_pickup_at || view.virtual_now) + 1000 * (quote.duration_s + (quote.scheduled_pickup_at ? 30 : quote.pickup_eta_s + 60))).toISOString();
    const ineligible = eligibility(product, productAmount(baseFare, product.id), arrival, quote.constraints);
    const row = button('', 'ride-option', () => {
      if (selected) return;
      action(async () => navigateResult(await api.write('uber.quotes.create', {origin_id: quote.origin_id, destination_id: quote.destination_id, ride_type: product.id, ...quoteBookingArgs(quote)}, view.version))).then(() => panel.querySelector('[role=radio][aria-checked=true]')?.focus());
    }, {role: 'radio', 'aria-checked': String(selected), 'aria-label': product.name + ', ' + product.seats + ' seats', disabled: !api.can('uber.quotes.create'), 'data-ineligible': String(!!ineligible), 'data-product': product.id, tabindex: selected ? 0 : -1});
    row.append(el('img', {src: '/vehicles/' + product.id + '.jpg', class: 'car', alt: ''}), el('div', {class: 'option-info'}, el('strong', {}, product.name), el('span', {class: 'seats'}, product.seats + ' seats'), el('p', {}, ineligible || (quote.scheduled_pickup_at ? 'Reserved pickup' : Math.ceil(quote.pickup_eta_s / 60) + ' min away') + ' · ' + product.description)), el('span', {class: 'price', ...(selected ? {'data-testid': 'quote-price'} : {})}, money(productAmount(baseFare, product.id))));
    row.onkeydown = event => {
      if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const enabled = products.filter(p => options.querySelector('[data-product="' + p.id + '"]').dataset.ineligible !== 'true');
      const next = enabled[(enabled.indexOf(product) + (['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : enabled.length - 1)) % enabled.length];
      if (!next) return;
      options.querySelector('[data-product="' + next.id + '"]').click();
    };
    options.append(row);
  }
  panel.append(bookingSummary(quote), options, el('p', {class: 'muted'}, (quote.distance_m / 1000).toFixed(1) + ' km · ' + Math.ceil(quote.duration_s / 60) + ' min driving time'), fareDetails(quote.fare_breakdown, true));
  panel.append(el('div', {class: 'payment-row'}, el('span', {}, 'Payment'), button('Simulation balance', 'text-button', () => $('#account-dialog').showModal())));
  panel.append(button(expired ? 'Refresh price' : quote.scheduled_pickup_at ? 'Reserve ride' : 'Confirm ride', 'primary', () => action(async () => {
    if (expired) navigateResult(await api.write('uber.quotes.create', {origin_id: quote.origin_id, destination_id: quote.destination_id, ride_type: quote.ride_type, ...quoteBookingArgs(quote)}, view.version));
    else { try { navigateResult(await api.write('uber.rides.request', {quote_id: quote.id}, observedQuoteVersion)); }
      catch (error) { if (error.code === 'stale_version') { observedQuoteVersion = null; quoteIdentity = null; } throw error; } }
  }), {id: 'confirm-ride', disabled: !api.can(expired ? 'uber.quotes.create' : 'uber.rides.request')}), el('p', {class: 'note', id: 'quote-note'}, expired ? 'This quote has expired. Get a new price before booking.' : 'Simulated fares and availability. No real charge.'));
  syncRouteDraft();
}
function receiptCard(receipt) {
  return el('section', {class: 'receipt-card', 'aria-label': 'Receipt'}, el('div', {class: 'receipt-title'}, el('strong', {}, receipt.kind === 'trip' ? 'Trip receipt' : 'Cancellation receipt'), el('span', {class: 'badge'}, receipt.amount_cents ? 'Simulated payment' : 'No charge')), el('p', {class: 'note'}, receipt.id + ' · ' + tripDate(receipt.created_at) + ' ' + view.city.timezone), fareDetails(receipt.fare_breakdown, true), el('p', {class: 'note'}, 'USD · No real payment was made.'));
}
function renderTrip(panel, trip) {
  const quote = view.quotes.find(q => q.id === trip.quote_id), receipt = view.receipts.find(r => r.id === trip.receipt_id);
  panel.append(el('span', {class: 'eyebrow'}, 'YOUR RIDE'), el('h1', {'data-testid': 'ride-status', 'data-status': trip.status}, labels[trip.status]), el('p', {class: 'muted'}, copy[trip.status]), routeSummary(quote), bookingSummary(quote));
  panel.append(el('p', {class: 'note'}, trip.id + ' · ' + tripDate(trip.created_at) + ' ' + view.city.timezone + (trip.provenance ? ' · Synthetic history' : '')));
  if (!terminal.has(trip.status)) {
    if (trip.driver_id) panel.append(el('div', {class: 'driver'}, el('span', {class: 'avatar'}, 'A'), el('div', {}, el('strong', {}, 'Alex'), el('p', {}, (products.find(p => p.id === quote.ride_type)?.name || 'UberX') + ' · ' + (products.find(p => p.id === quote.ride_type)?.vehicle || 'Silver sedan')), el('p', {}, 'SIM 001 · Simulated driver'))));
    panel.append(el('div', {class: 'status-card'}, el('strong', {class: 'status-title'}, trip.status === 'scheduled' ? 'Pickup ' + tripDate(trip.scheduled_pickup_at) : trip.status === 'in_progress' ? Math.ceil(quote.duration_s / 60) + ' min drive' : trip.status === 'arrived' ? 'Ready when you are' : Math.ceil(quote.pickup_eta_s / 60) + ' min estimated pickup'), el('p', {}, 'Upfront fare ' + money(quote.fare_cents))));
  }
  panel.append(el('details', {class: 'trip-details'}, el('summary', {}, 'Trip details'), el('ol', {class: 'timeline', 'aria-label': 'Trip status history'}, ...trip.history.map(h => el('li', {}, labels[h.status], el('time', {}, new Date(h.at).toLocaleTimeString('en-US', {timeZone: view.city.timezone, hour: '2-digit', minute: '2-digit'})))))));
  if (receipt) panel.append(receiptCard(receipt), button('View receipt', 'secondary', () => { receiptId = receipt.id; updateURL(); openReceipt(receipt); }));
  if (trip.status === 'unavailable') panel.append(el('p', {class: 'note'}, 'You were not charged. A retry creates a new quote and ride.'));
  if (terminal.has(trip.status)) {
    const retry = ['unavailable', 'driver_cancelled'].includes(trip.status);
    panel.append(button(retry ? 'Try again' : 'Book another ride', 'primary', () => newRide(quote, retry)));
  }
  else if (trip.status !== 'in_progress') panel.append(button('Cancel ride', 'secondary', () => action(() => openCancel(trip)), {disabled: !api.can('uber.rides.cancel')}));
  showMap([place(quote.origin_id), place(quote.destination_id)], quote);
}
async function openCancel(trip) {
  const result = await api.read('uber.rides.cancel_preview', {id: trip.id});
  cancelContext = {id: trip.id, fee: result.preview.fee_cents, version: result.version};
  $('#cancel-copy').textContent = cancelContext.fee ? 'A ' + money(cancelContext.fee) + ' cancellation fee applies. Confirm only if you accept this simulated charge.' : 'You can cancel this ride for free. No cancellation fee will be charged.';
  $('#confirm-cancel').textContent = cancelContext.fee ? 'Cancel ride for ' + money(cancelContext.fee) : 'Cancel for free';
  $('#confirm-cancel').disabled = false; $('#cancel-error').hidden = true; $('#cancel-dialog').showModal();
}
function renderActivity(panel) {
  panel.append(el('h1', {}, 'Activity'), el('p', {class: 'muted'}, 'Your trips and receipts, all in one place. Dates use ' + view.city.timezone + '.'));
  const month = el('input', {type: 'month', id: 'history-month', value: historyFilters.month});
  const status = el('select', {id: 'history-status'}, ...[['','All statuses'],['driver_cancelled','Driver cancelled'],['scheduled','Reserved'],['requested','Requested'],['matched','Matched'],['arriving','Arriving'],['arrived','Arrived'],['in_progress','In progress'],['completed','Completed'],['cancelled','Cancelled'],['unavailable','Unavailable']].map(([value,label]) => el('option',{value},label)));
  status.value = historyFilters.status;
  const search = el('input', {type: 'search', id: 'history-search', value: historyFilters.search, maxlength: 200, placeholder: 'Place, trip ID, or receipt ID'});
  const filters = el('form', {class: 'history-filters', onsubmit: event => {
    event.preventDefault(); historyFilters = {month: month.value, status: status.value, search: search.value.trim(), offset: 0}; updateURL(); render();
  }}, el('label', {for: 'history-month'}, 'Month'), month, el('label', {for: 'history-status'}, 'Status'), status,
    el('label', {for: 'history-search'}, 'Search trips'), search, el('button', {type: 'submit', class: 'secondary'}, 'Search history'),
    button('Clear filters', 'text-button', () => { historyFilters = {month: '', status: '', search: '', offset: 0}; updateURL(); render(); }));
  panel.append(filters);
  let result = queryHistory(view, {...historyFilters, order: 'newest', limit: 20});
  if (historyFilters.offset >= result.total && historyFilters.offset) { historyFilters.offset = 0; updateURL(); result = queryHistory(view, {...historyFilters, order: 'newest', limit: 20}); }
  panel.append(el('p', {class: 'muted', 'data-testid': 'history-summary'}, result.total + ' trips · ' + money(result.charged_cents) + ' charged, including cancellation fees'));
  if (view.trips.some(t => t.provenance)) panel.append(el('p', {class: 'note'}, 'Preloaded history is synthetic. No real Uber trips or payments.'));
  if (!view.trips.length) panel.append(el('p', {class: 'empty'}, 'Your first ride starts here.'), button('Plan a ride', 'primary', () => newRide()));
  else if (!result.total) panel.append(el('p', {class: 'empty'}, 'No trips match these filters.'));
  for (const trip of result.items) {
    const q = view.quotes.find(q => q.id === trip.quote_id), r = view.receipts.find(r => r.id === trip.receipt_id);
    panel.append(el('button', {class: 'activity-item', 'data-trip-id': trip.id, onclick: () => { receiptId = null; tripId = trip.id; quoteId = null; mode = 'ride'; updateURL(); render(); }},
      el('strong', {}, place(q.destination_id)?.name || 'Trip'), el('p', {}, 'From ' + (place(q.origin_id)?.name || 'Pickup')),
      el('p', {}, tripDate(trip.scheduled_pickup_at || trip.created_at) + (trip.rider ? ' · For ' + trip.rider.name : '')), el('div', {class: 'small-row'}, el('span', {}, labels[trip.status]), el('span', {}, r ? money(r.amount_cents) : trip.status === 'unavailable' ? 'No charge' : money(q.fare_cents)))));
  }
  if (result.total > 20) panel.append(el('div', {class: 'history-pages'},
    button('Previous', 'secondary', () => { historyFilters.offset = Math.max(0, historyFilters.offset - 20); updateURL(); render(); }, {disabled: !historyFilters.offset}),
    el('span', {}, (historyFilters.offset + 1) + '–' + Math.min(historyFilters.offset + 20, result.total) + ' of ' + result.total),
    button('Next', 'secondary', () => { historyFilters.offset += 20; updateURL(); render(); }, {disabled: !result.has_more})));
  showMap([]);
}
function render() {
  if (!view) return;
  const panel = $('#panel'); panel.replaceChildren();
  $('#ride-nav').classList.toggle('active', mode === 'ride'); $('#activity-nav').classList.toggle('active', mode === 'activity');
  let trip = view.trips.find(t => t.id === tripId), quote = view.quotes.find(q => q.id === quoteId);
  if (mode === 'ride' && quote?.trip_id) { trip = view.trips.find(t => t.id === quote.trip_id); tripId = trip?.id || null; quoteId = null; quote = null; updateURL(true); }
  $('#app').dataset.screen = mode === 'activity' ? 'activity' : trip ? 'trip' : quote ? 'quote' : 'booking';
  $('#ride-nav').setAttribute('aria-current', mode === 'ride' ? 'page' : 'false'); $('#activity-nav').setAttribute('aria-current', mode === 'activity' ? 'page' : 'false');
  const editor = $('#route-editor'); editor.replaceChildren(); editor.hidden = !quote || mode !== 'ride' || !!trip;
  if (!editor.hidden) renderBooking(editor);
  if (mode === 'activity') renderActivity(panel); else if (trip) renderTrip(panel, trip); else if (quote) renderQuote(panel, quote); else renderBooking(panel);
  if (receiptId) { const receipt = view.receipts.find(r => r.id === receiptId && r.trip_id === tripId); if (receipt) openReceipt(receipt); else { receiptId = null; updateURL(true); } }
  else if ($('#receipt-dialog').open) $('#receipt-dialog').close();
}
$('#ride-nav').onclick = () => { receiptId = null; mode = 'ride'; updateURL(); render(); };
$('#activity-nav').onclick = () => { receiptId = null; mode = 'activity'; updateURL(); render(); };
function openReceipt(receipt) {
  const trip = view.trips.find(t => t.id === receipt.trip_id), quote = view.quotes.find(q => q.id === trip.quote_id);
  $('#receipt-content').replaceChildren(el('p', {}, view.city.name + ' · ' + tripDate(receipt.created_at)), routeSummary(quote), bookingSummary(quote), receiptCard(receipt));
  if (!$('#receipt-dialog').open) $('#receipt-dialog').showModal();
}
$('#account-nav').onclick = () => $('#account-dialog').showModal();
$('#account-activity').onclick = () => { $('#account-dialog').close(); $('#activity-nav').click(); };
$('#close-receipt').onclick = () => { receiptId = null; updateURL(); $('#receipt-dialog').close(); };
$('#receipt-dialog').addEventListener('cancel', () => { receiptId = null; updateURL(); });
$('#print-receipt').onclick = () => window.print();
$('#download-receipt').onclick = () => {
  if (!receiptId) return;
  const content = $('#receipt-content').cloneNode(true);
  // The generated content uses textContent; user/source text never becomes HTML markup.
  content.querySelectorAll('details').forEach(node => node.open = true);
  const html = '<!doctype html><html lang="en"><meta charset="utf-8"><title>Simulated trip receipt</title><style>body{font:16px Arial;max-width:640px;margin:40px auto;padding:24px}.fare-line{display:flex;justify-content:space-between;padding:8px 0}.note{color:#555;font-size:12px}.route-summary{padding:20px 0}.total{border-top:1px solid #ddd}summary{font-weight:bold}</style><h1>Simulated trip receipt</h1>' + content.outerHTML + '</html>';
  const url = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
  const link = el('a', {href: url, download: receiptId + '.html'}); document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
window.addEventListener('popstate', () => {
  const params = new URLSearchParams(location.search);
  quoteId = params.get('quote'); tripId = params.get('trip'); receiptId = params.get('receipt');
  quoteIdentity = null; mode = location.pathname === '/activity' ? 'activity' : 'ride';
  historyFilters = {month: params.get('month') || '', status: params.get('status') || '', search: params.get('search') || '', offset: Math.max(0, Number(params.get('offset')) || 0)};
  const restored = view?.quotes.find(q => q.id === quoteId || q.id === view.trips.find(t => t.id === tripId)?.quote_id);
  if (restored) { selectedOrigin = restored.origin_id; selectedDestination = restored.destination_id; restoreBooking(restored); }
  $('#cancel-dialog').close(); cancelContext = null; render();
});
$('#keep-ride').onclick = () => { $('#cancel-dialog').close(); cancelContext = null; };
$('#confirm-cancel').onclick = async () => {
  if (!cancelContext || busy) return; setBusy(true); $('#confirm-cancel').disabled = true;
  try { const r = await api.write('uber.rides.cancel', {id: cancelContext.id, accepted_fee_cents: cancelContext.fee, reason: $('#cancel-reason').value}, cancelContext.version); navigateResult(r); $('#cancel-dialog').close(); cancelContext = null; }
  catch (error) { $('#cancel-error').textContent = error.code === 'stale_version' || error.code === 'fee_changed' ? 'The ride changed. Keep this ride, then reopen cancellation to review the current fee.' : error.message; $('#cancel-error').hidden = false; $('#confirm-cancel').disabled = !!error.confirmed; }
  finally { setBusy(false); try { await refresh(true); } catch (error) { notice(error); } }
};
async function boot() {
  try { await api.connect(); ready = true; setBusy(false); await refresh(true); }
  catch (error) { setBusy(false); notice(error); }
  timer = setInterval(() => refresh().catch(notice), 1200);
}
window.addEventListener('pagehide', () => clearInterval(timer));
boot();
