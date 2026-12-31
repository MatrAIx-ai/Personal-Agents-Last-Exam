import * as api from '/bridge.js';
import {showMap, configureCity, pickPlace, stopPicking} from '/map.js';
import '/history-query.js';
import '/ride-products.js';
import '/booking-time.js';
const {localValue, toUTC} = globalThis.LyftBookingTime;
let stopId, scheduledPickup = null, guestRider = null, riderConstraints = null;
const bookingArgs = () => ({...(stopId ? {stop_id:stopId} : {}), ...(riderConstraints ? {constraints: riderConstraints} : {}), ...(scheduledPickup ? {scheduled_pickup_at: scheduledPickup} : {}), ...(guestRider ? {rider: guestRider} : {})});
const quoteBookingArgs = q => ({...(q.stop_id ? {stop_id:q.stop_id} : {}), ...(q.constraints ? {constraints: q.constraints} : {}), ...(q.scheduled_pickup_at ? {scheduled_pickup_at: q.scheduled_pickup_at} : {}), ...(q.rider ? {rider: q.rider} : {})});
function restoreBooking(q) { stopId=q?.stop_id; riderConstraints = q?.constraints || null; scheduledPickup = q?.scheduled_pickup_at || null; guestRider = q?.rider || null; }
const {marketAt,marketPrice,marketLabel,products, productById, canEditPickup, tipLimit, eligibility, pickupETA, arrivalTime, amount: productAmount} = globalThis.LyftProducts;
const {queryHistory} = globalThis.LyftHistory;
const activityParams = new URLSearchParams(location.search);
let historyFilters = {month: activityParams.get('month') || '', status: activityParams.get('status') || '', search: activityParams.get('search') || '', offset: Math.max(0, Number(activityParams.get('offset')) || 0)};
const tripDate = at => new Intl.DateTimeFormat('en-US', {timeZone: view.city.timezone, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(at));
const $ = s => document.querySelector(s), money = cents => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(cents / 100);
const terminal = new Set(['completed', 'cancelled', 'unavailable', 'driver_cancelled']);
const labels = {driver_cancelled: 'Your driver cancelled', scheduled: 'Ride scheduled', requested: 'Finding your driver', matched: 'Your driver is on the way', arriving: 'Your driver is approaching', arrived: 'Your driver has arrived', in_progress: 'Enjoy the ride', completed: 'You’ve arrived', cancelled: 'Ride cancelled', unavailable: 'No cars available'};
const copy = {driver_cancelled: 'Your driver cancelled before pickup. You were not charged. Search again to request another ride.', scheduled: 'Your reservation is saved. Automatic demos leave one minute to make changes before jumping to dispatch. A driver is not guaranteed.', requested: 'We’re finding a nearby driver for your trip.', matched: 'Your pickup is reserved. Get ready to head out.', arriving: 'Make your way to the selected pickup point.', arrived: 'Your driver is waiting at the pickup point.', in_progress: 'Your trip is underway. Sit back and relax.', completed: 'Thanks for riding. Your receipt is ready below.', cancelled: 'Your cancellation has been confirmed.', unavailable: 'We couldn’t find a driver. Try requesting another ride.'};
let view = null, busy = false, ready = false, timer, selectedOrigin, selectedDestination, selectionsInitialized = false, mode = location.pathname === '/activity' ? 'activity' : 'ride';
let quoteId = new URLSearchParams(location.search).get('quote'), tripId = new URLSearchParams(location.search).get('trip'), observedQuoteVersion = null;
let receiptId = activityParams.get('receipt');
let preferredRide = null, exportSelection = null;
const activeTrip = () => view.trips.find(t => !terminal.has(t.status));
let quoteIdentity = null, cancelContext = null, renderSignature = '';
// Native form errors otherwise follow the browser's language.
const inputErrors = {
  'guest-name': 'Enter the rider’s name.',
  'guest-phone': 'Enter a phone number starting with + and a country code, for example +12025550123.',
  'scheduled-time': 'Choose a valid pickup date and time.',
  'arrival-deadline': 'Choose a valid arrival date and time.',
  'passenger-count': 'Enter a whole number from 1 to 6.',
  'ride-budget': 'Enter a nonnegative fare with up to two decimal places.',
  'tip-amount': 'Enter a tip from $0.01 to the maximum shown, with up to two decimal places.',
  'history-month': 'Choose a valid month and year.'
};
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  if (tag === 'input' && inputErrors[attrs.id]) {
    node.addEventListener('invalid', () => {
      if (!node.validity.customError) node.setCustomValidity(inputErrors[node.id]);
    });
    for (const event of ['input', 'change']) node.addEventListener(event, () => node.setCustomValidity(''));
  }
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
  const next = await api.read('lyft.view.get');
  const signature = JSON.stringify(next.version);
  if (view && view.version.epoch !== next.version.epoch) {
    exportSelection = preferredRide = tripId = quoteId = receiptId = cancelContext = null;
    selectionsInitialized = false;
    document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    updateURL(true);
  }
  view = next;
  configureCity(view.city);
  document.querySelector('.city').textContent = view.city.name;
  document.title = 'Lyft · ' + view.city.name + ' simulation';
  document.querySelector('.map-wrap').setAttribute('aria-label', view.city.name + ' route map');
  $('#app').dataset.version = next.version.epoch + ':' + next.version.revision;
  const restoredQuote = view.quotes.find(q => q.id === quoteId || q.id === view.trips.find(t => t.id === tripId)?.quote_id);
  if (!selectionsInitialized || selectedOrigin && !place(selectedOrigin)) selectedOrigin = restoredQuote?.origin_id || view.locations[0]?.id;
  if (!selectionsInitialized || selectedDestination && !place(selectedDestination)) selectedDestination = restoredQuote?.destination_id || place('osm-way-202372249')?.id || view.locations[1]?.id;
  if (!selectionsInitialized) restoreBooking(restoredQuote);
  selectionsInitialized = true;
  if (tripId && !view.trips.some(t => t.id === tripId)) tripId = null;
  if (quoteId && !view.quotes.some(q => q.id === quoteId)) { quoteId = null; quoteIdentity = null; }
  if (!tripId && !quoteId && mode === 'ride') tripId = activeTrip()?.id || null;
  if (force || signature !== renderSignature) { renderSignature = signature; render(); }
}
async function action(fn) {
  if (busy) return; setBusy(true); $('#notice').hidden = true;
  try { await fn(); }
  catch (error) { notice(error); }
  finally { setBusy(false); try { await refresh(true); } catch (error) { notice(error); } }
}
const draftPoints=()=>[place(selectedOrigin),place(stopId),place(selectedDestination)].filter(Boolean);
const routePoints=q=>[place(q.origin_id),place(q.stop_id),place(q.destination_id)].filter(Boolean);
function routeSummary(quote) {
  return el('div', {class:'route-summary'}, ...routePoints(quote).map((p,i)=>
    el('div',{class:'route-stop'},(quote.stop_id && i===1 ? 'Stop · ' : '')+p.name)));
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
  const unavailable = view.unavailable_products.includes(quote.ride_type);
  const selectedDisabled = document.querySelector('[data-product][aria-checked=true]')?.dataset.ineligible === 'true';
  $('#confirm-ride').disabled = changed || selectedDisabled || !api.can(expired ? 'lyft.quotes.create' : 'lyft.rides.request');
  document.querySelectorAll('[data-product]').forEach(row => { row.disabled = changed || row.dataset.ineligible === 'true' || !api.can('lyft.quotes.create'); });
  $('#quote-note').textContent = unavailable ? 'This option just became unavailable. Choose another ride.' : selectedDisabled ? 'The selected ride no longer meets your requirements.' : changed ? 'Ride details changed. Search again to update your route and price before confirming.' : expired ? 'This quote has expired. Get a new price before booking.' : 'Simulated fares and availability. No real charge.';
  showMap(draftPoints(), changed ? null : quote);
}
function locationField(label, key, className) {
  const field = el('div', {class: 'location-field ' + className}), id = key === 'origin' ? selectedOrigin : key==='stop' ? stopId : selectedDestination;
  function select(id) {
    if(key==='origin') selectedOrigin=id;
    else if(key==='stop') stopId=id;
    else selectedDestination=id;
  }
  const input = el('input', {id: key, autocomplete: 'off', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': key + '-options', placeholder: label});
  input.value = place(id)?.name || '';
  const list = el('div', {id: key + '-options', class: 'suggestions', role: 'listbox', hidden: true});
  let activeIndex = -1;
  function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function choose(p) { select(p.id); input.value = p.name; close(); input.focus(); close(); showMap(draftPoints()); syncRouteDraft(); }
  function search() {
    const query = input.value.trim().toLowerCase(); const matches = view.locations.filter(p => p.simulation_enabled && p.name.toLowerCase().includes(query));
    list.replaceChildren(...matches.map((p, i) => el('button', {type: 'button', id: key + '-option-' + i, role: 'option', 'data-location-id': p.id, 'aria-selected': 'false', onmousedown: event => event.preventDefault(), onclick: () => choose(p)}, p.name)));
    if (!matches.length) list.append(el('p', {class: 'muted'}, 'No matching location. Choose a pilot location.'));
    list.hidden = false; input.setAttribute('aria-expanded', 'true'); activeIndex = -1;
  }
  input.addEventListener('focus', () => { input.select(); search(); });
  input.addEventListener('input', () => { select(null); search(); syncRouteDraft(); });
  input.addEventListener('blur', close);
  input.addEventListener('keydown', event => {
    if (list.hidden && ['ArrowDown', 'ArrowUp'].includes(event.key)) search();
    const options = [...list.querySelectorAll('button')];
    if (event.key === 'Escape') close();
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); activeIndex = Math.max(0, Math.min(options.length - 1, activeIndex + (event.key === 'ArrowDown' ? 1 : -1))); options.forEach((o, i) => o.setAttribute('aria-selected', String(i === activeIndex))); if (options[activeIndex]) { input.setAttribute('aria-activedescendant', options[activeIndex].id); options[activeIndex].scrollIntoView({block: 'nearest'}); } }
    if (event.key === 'Enter' && !list.hidden) { event.preventDefault(); if (options[activeIndex < 0 ? 0 : activeIndex]) options[activeIndex < 0 ? 0 : activeIndex].click(); }
  });
  const picker=button('⌖','pick-place',()=>{
    const available=view.locations.filter(p=>p.simulation_enabled);
    pickPlace(available,id=>{ select(id); render(); });
  },{'aria-label':'Choose '+label.toLowerCase()+' on map'});
  field.append(el('label', {for: key}, label), el('div', {class: 'input-wrap'}, input, picker, button('×', 'clear-location', () => { input.value = ''; select(null); input.focus(); search(); showMap(draftPoints()); syncRouteDraft(); }, {'aria-label': 'Clear ' + label.toLowerCase()})), list); return field;
}
function stopPolicy() {
  return el('p',{class:'note'},'Simulated stop · 90 sec. First 30 sec free, then $0.30/min. The $0.30 wait fee is added at completion.');
}
function bookingSummary(q) {
  return el('div', {class: 'booking-summary'},
    q.stop_id && !terminal.has(q.status) ? stopPolicy() : null,
    q.constraints ? el('p', {}, 'Ride requirements: ' + (q.constraints.passenger_count || 1) + ' passengers · ' + (q.constraints.max_fare_cents === undefined ? 'No budget limit' : 'Budget ' + money(q.constraints.max_fare_cents)) + ' · ' + (q.constraints.preference || 'any').replace('_', ' ') + (q.constraints.arrive_by ? ' · Arrive by ' + tripDate(q.constraints.arrive_by) + ' ' + view.city.timezone : '')) : null,
    q.scheduled_pickup_at ? el('p', {}, 'Scheduled pickup: ' + tripDate(q.scheduled_pickup_at) + ' · ' + view.city.timezone) : null,
    q.rider ? el('p', {}, 'For ' + q.rider.name + ' · ' + q.rider.phone + ' · Paid by your account. No SMS is sent.') : null,
    q.scheduled_pickup_at && !terminal.has(q.status) && q.status !== 'in_progress' ? el('p', {class: 'note'}, 'Simulation policy: free cancellation until 60 minutes before pickup; ' + money(view.pricing_rules.cancel_fee_cents) + ' afterward. No reservation surcharge.') : null);
}
function preferenceDialog(title, build) {
  const dialog = $('#preference-dialog');
  dialog.replaceChildren(el('div', {class: 'dialog-content'}, button('×', 'close-dialog', () => dialog.close(), {'aria-label': 'Close preferences'}), el('h2', {id: 'preference-title'}, title)));
  build(dialog.firstChild, dialog); dialog.showModal();
}
// Reprice an edit without committing a ride. Keep the chosen product whenever eligible.
async function getQuote(args, preferred) {
  const version = view.version;
  if (preferred) {
    const {items} = await api.read('lyft.rides.options', args);
    if (items.some(item => item.ride_type === preferred && item.eligible)) args.ride_type = preferred;
  }
  const result = await api.write('lyft.quotes.create', args, version);
  restoreBooking(result.quote);
  navigateResult(result);
  if (preferred && result.quote.ride_type !== preferred) {
    notice(new Error(productById(preferred).name + ' is unavailable for these details. Review ' +
      productById(result.quote.ride_type).name + ' and the updated price before booking.'));
  }
}
function openSchedule({quote, trip} = {}) {
  const version = view.version;
  function apply(at) {
    if (trip) return action(async () => navigateResult(await api.write('lyft.rides.reschedule',
      {id:trip.id, scheduled_pickup_at:at}, version)));
    if (quote) {
      const args = {origin_id:quote.origin_id, destination_id:quote.destination_id, ...quoteBookingArgs(quote)};
      if (at) args.scheduled_pickup_at = at;
      else delete args.scheduled_pickup_at;
      return action(() => getQuote(args, quote.ride_type));
    }
    scheduledPickup = at;
    render();
  }
  preferenceDialog('When do you want to be picked up?', (content, dialog) => {
    const input = el('input', {type: 'datetime-local', id: 'scheduled-time', required: true});
    input.value = localValue(trip?.scheduled_pickup_at || quote?.scheduled_pickup_at || scheduledPickup || new Date(Date.parse(view.virtual_now) + 7200000), view.city.timezone);
    const error = el('p', {role: 'alert', class: 'note'});
    content.append(el('p', {}, 'Times use ' + view.city.timezone + '. Simulation clock: ' + tripDate(view.virtual_now)),
      el('form', {onsubmit: event => {
        event.preventDefault();
        try {
          const at = toUTC(input.value, view.city.timezone), lead = Date.parse(at) - Date.parse(view.virtual_now);
          if (lead < 1800000 || lead > 90 * 86400000) throw new Error('Choose a pickup from 30 minutes to 90 days after the simulation clock.');
          if (trip && Date.parse(trip.scheduled_pickup_at) === Date.parse(at)) throw new Error('Choose a different pickup time.');
          dialog.close(); apply(at);
        } catch (e) { error.textContent = e.message; }
      }}, el('label', {for: 'scheduled-time'}, 'Pickup date and time'), input,
      el('p', {}, 'Schedule 30 minutes to 90 days ahead. Free cancellation until 60 minutes before pickup; ' + money(view.pricing_rules.cancel_fee_cents) + ' afterward. Simulated policy, with no reservation surcharge.'), error,
      trip ? el('p', {class:'note'}, 'The fare and rider stay the same. Changes close one hour before your current pickup.') : null,
      el('button', {type: 'submit', class: 'primary'}, trip ? 'Save pickup time' : 'Next'),
      trip ? null : button('Clear · Now', 'secondary', () => { dialog.close(); apply(null); })));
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
    content.append(button('Me', 'secondary', () => { guestRider = null; dialog.close(); render(); }), button('Order ride for someone else', 'secondary', () => { form.hidden = false; name.focus(); }), form);
  });
}
function openConstraints() {
  preferenceDialog('Ride requirements', (content, dialog) => {
    const count = el('input', {id: 'passenger-count', type: 'number', min: 1, max: 6, step: 1, required: true}); count.value = riderConstraints?.passenger_count || 1;
    const budget = el('input', {id: 'ride-budget', type: 'number', min: 0, step: '.01'}); budget.value = riderConstraints?.max_fare_cents === undefined ? '' : (riderConstraints.max_fare_cents / 100).toFixed(2);
    const preference = el('select', {id: 'ride-preference'}, ...[['any','Any ride'],['comfort','Extra Comfort or Black'],['large_vehicle','Large vehicle (XL)'],['premium','Premium (Black)']].map(([value,label]) => el('option', {value}, label))); preference.value = riderConstraints?.preference || 'any';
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
  panel.append(el('h1', {}, 'Where are you going?'));
  const recent = [...new Set(view.trips.slice().reverse().filter(t => t.status === 'completed')
    .map(t => tripPlan(t).destination_id))].filter(id => id && id !== selectedOrigin).slice(0,3);
  const form = el('form', {onsubmit: event => { event.preventDefault(); action(async () => {
    if (!selectedOrigin || !selectedDestination) throw new Error('Select a pickup and destination from the suggestions.');
    if (stopId===null) throw new Error('Choose a stop from the suggestions or remove it.');
    if (selectedOrigin === selectedDestination) throw new Error('Choose a different destination.');
    await getQuote({origin_id: selectedOrigin, destination_id: selectedDestination, ...bookingArgs()}, preferredRide);
  }); }});
  form.append(el('div', {class: 'fields'}, locationField('Pickup location', 'origin', 'pickup'),
      stopId!==undefined ? locationField('Stop location','stop','stop') : null, locationField('Dropoff location', 'destination', 'destination')),
    button(stopId===undefined ? 'Add a stop' : 'Remove stop','text-button',()=>{
      stopId=stopId===undefined ? null : undefined; render(); $('#stop')?.focus();
    },{id:'toggle-stop'}),
    stopId!==undefined ? stopPolicy() : null,
    el('div', {class: 'trip-preferences'}, button(scheduledPickup ? '◷ ' + tripDate(scheduledPickup) : '◷ Now', 'preference', () => openSchedule(), {id: 'pickup-time'}), button(guestRider ? 'For ' + guestRider.name : 'Me', 'preference', openRider, {id: 'choose-rider'})),
    button(riderConstraints ? 'Edit ride requirements' : 'Ride requirements', 'text-button', openConstraints, {id: 'ride-requirements'}),
    button('Swap locations', 'text-button', () => { [selectedOrigin, selectedDestination] = [selectedDestination, selectedOrigin]; render(); }),
    el('button', {type: 'submit', class: 'primary', disabled: !api.can('lyft.quotes.create')}, 'See rides'));
  if (scheduledPickup && Date.parse(scheduledPickup) - Date.parse(view.virtual_now) < 1800000) {
    form.append(el('p', {class: 'note', role: 'alert'}, 'The original pickup is too soon. Choose a new time or select Now.'));
  }
  panel.append(form, el('details', {class: 'service-note'}, el('summary', {}, view.city.name + ' service area'), el('p', {}, view.locations.length + ' selected places. Pickup points are provisional. Immediate or reserved rides, for you or a guest. One unfinished ride per account.')));
  if (recent.length) {
    panel.append(el('h2', {class:'recent-title'}, 'Recent destinations'));
    for (const id of recent) panel.append(button(place(id).name, 'recent', () => {
      if (id === selectedOrigin) return notice(new Error('Choose a destination different from pickup.'));
      selectedDestination = id; render();
    }));
  }
  if (!api.can('lyft.quotes.create')) panel.append(el('p', {class: 'readonly'}, 'This run is read-only. You can view existing rides.'));
  showMap(draftPoints());
}
function newRide(quote = null, keepDetails = true) {
  restoreBooking(keepDetails ? quote : null);
  preferredRide = keepDetails ? quote?.ride_type : null;
  if (quote) {
    selectedOrigin = quote.origin_id;
    selectedDestination = quote.destination_id;
  }
  receiptId = null; tripId = quoteId = quoteIdentity = null; observedQuoteVersion = null;
  mode = 'ride'; updateURL(); render();
}
function renderQuote(panel, quote) {
  if (quoteIdentity !== quote.id || !$('#pickup-dialog').open) { observedQuoteVersion = view.version; quoteIdentity = quote.id; }
  const expired = Date.parse(view.virtual_now) >= Date.parse(quote.expires_at);
  const baseFare = quote.fare_breakdown.lines.filter(l => !['ride_option','demand'].includes(l.code)).reduce((n, l) => n + l.amount_cents, 0);
  panel.append(el('div', {class:'heading-actions'},
    button('← Change ride details', 'text-button', () => newRide(quote)),
    button(quote.scheduled_pickup_at ? 'Edit time' : 'Schedule', 'preference calendar', () => openSchedule({quote}),
      {id:'schedule-quote', disabled:!api.can('lyft.quotes.create')})), el('h1', {}, 'Choose a ride'),
    el('p', {class:'route-compact'}, routePoints(quote).map(p=>p.name).join(' → ')));
  const currentMarket=marketAt(quote.scheduled_pickup_at || view.virtual_now,view.city.timezone,view.unavailable_products.length);
  if (quote.market?.percent) panel.append(el('p',{class:'demand'}, marketLabel(quote.market)+' · Included in price'));
  if (currentMarket.percent!==(quote.market?.percent || 0)) panel.append(el('p',{class:'note'},'Your selection keeps its quote until expiry. Other rides show current prices.'));
  const options = el('div', {role: 'radiogroup', 'aria-label': 'Ride options'});
  for (const product of products) {
    const selected = product.id === quote.ride_type;
    const eta = pickupETA(view.pricing_rules, product.id);
    const arrival = arrivalTime(view.pricing_rules, product.id, quote.duration_s, view.virtual_now, quote.scheduled_pickup_at);
    const arrivalLabel = new Date(arrival).toLocaleTimeString('en-US', {timeZone:view.city.timezone,hour:'numeric',minute:'2-digit'});
    const price=selected ? quote.fare_cents : marketPrice(productAmount(baseFare,product.id),currentMarket);
    const ineligible = eligibility(product, price+(quote.stop_fee_cents || 0), arrival, quote.constraints, quote.scheduled_pickup_at, view.unavailable_products);
    const row = button('', 'ride-option', () => {
      if (selected) return;
      action(async () => navigateResult(await api.write('lyft.quotes.create', {origin_id: quote.origin_id, destination_id: quote.destination_id, ride_type: product.id, ...quoteBookingArgs(quote)}, view.version))).then(() => panel.querySelector('[role=radio][aria-checked=true]')?.focus());
    }, {role: 'radio', 'aria-checked': String(selected), 'aria-label': product.name + ', ' + product.seats + ' seats', disabled: !api.can('lyft.quotes.create'), 'data-ineligible': String(!!ineligible), 'data-product': product.id, tabindex: selected ? 0 : -1});
    row.append(el('img', {src: '/vehicles/' + product.image + '.jpg', class: 'car', alt: ''}), el('div', {class: 'option-info'}, el('strong', {}, product.name), el('span', {class: 'seats'}, product.seats + ' seats'), el('p', {}, ineligible || (quote.scheduled_pickup_at ? 'Reserved pickup' : Math.ceil(eta / 60) + ' min pickup') + ' · Arrive ' + arrivalLabel)), el('span', {class: 'price', ...(selected ? {'data-testid': 'quote-price'} : {})}, money(price)));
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
  if (options.querySelector('[aria-checked=true]').dataset.ineligible === 'true') {
    const fallback = options.querySelector('[data-ineligible=false]');
    if (fallback) fallback.tabIndex = 0;
  }
  panel.append(bookingSummary(quote), options, fareDetails(quote.fare_breakdown));
  panel.append(el('div', {class: 'payment-row'}, el('span', {}, 'Payment'), button('Simulation balance', 'text-button', () => $('#account-dialog').showModal())));
  panel.append(button(expired ? 'Refresh price' : 'Select ' + productById(quote.ride_type).name, 'primary', () => {
    if (expired) return action(async () => navigateResult(await api.write('lyft.quotes.create', {
      origin_id: quote.origin_id, destination_id: quote.destination_id, ride_type: quote.ride_type, ...quoteBookingArgs(quote)
    }, view.version)));
    reviewPickup(quote);
  }, {id:'confirm-ride'}), el('p', {class:'note', id:'quote-note'}));
  syncRouteDraft();
}
function reviewPickup(quote) {
  const dialog = $('#pickup-dialog');
  const product = productById(quote.ride_type);
  const policy = quote.scheduled_pickup_at ? null : el('p', {class:'note'},
    'A simulated ' + money(view.pricing_rules.cancel_fee_cents) + ' fee applies if you cancel more than ' +
    view.pricing_rules.free_cancel_s + ' seconds after ' + (quote.ride_type === 'wait_save' ? 'requesting Wait & Save.' : 'a driver accepts.'));
  const version = observedQuoteVersion;
  const note = el('input', {id:'pickup-note', maxlength:200, autocomplete:'off',
    placeholder:'For example, meet by the east entrance'});
  dialog.replaceChildren(el('div', {class:'dialog-content'},
    button('×','close-dialog', () => dialog.close(), {'aria-label':'Back to rides'}),
    el('h2', {id:'pickup-title'}, 'Confirm pickup'),
    routeSummary(quote), bookingSummary(quote),
    el('strong', {}, product.name + ' · ' + money(quote.fare_cents)),
    el('p', {class:'muted'}, quote.scheduled_pickup_at ? 'Scheduled ride' : product.description + ' · ' + Math.ceil(quote.pickup_eta_s/60) + ' min pickup'),
    el('label', {for:'pickup-note'}, 'Pickup notes (optional)'), note,
    el('p', {class:'note'}, 'Use fictional details only. Notes stay in this simulation.'),
    quote.stop_id ? el('p',{class:'note'},'Expected total with waiting '+money(quote.fare_cents+quote.stop_fee_cents)) : null,
    policy, el('p', {class:'note'}, 'Pickup and dropoff points are provisional. No real charge.'),
    button(quote.scheduled_pickup_at ? 'Schedule ride' : 'Confirm and request', 'primary', () => {
      dialog.close();
      action(async () => {
        const pickup_note = note.value.trim();
        try { navigateResult(await api.write('lyft.rides.request',
          {quote_id:quote.id, ...(pickup_note ? {pickup_note} : {})}, version)); }
        catch (error) { if (error.code === 'stale_version') quoteIdentity = null; throw error; }
      });
    }, {id:'request-ride'}),
    button('Change pickup', 'secondary', () => { dialog.close(); newRide(quote); })));
  dialog.showModal();
}
function receiptCard(receipt) {
  return el('section', {class: 'receipt-card', 'aria-label': 'Receipt'}, el('div', {class: 'receipt-title'}, el('strong', {}, receipt.kind === 'trip' ? 'Trip receipt' : 'Cancellation receipt'), el('span', {class: 'badge'}, receipt.amount_cents ? 'Simulated payment' : 'No charge')), el('p', {class: 'note'}, productById(view.quotes.find(q => q.trip_id === receipt.trip_id).ride_type).name + ' · ' + receipt.id + ' · ' + tripDate(receipt.created_at) + ' ' + view.city.timezone), fareDetails(receipt.fare_breakdown, true), el('p', {class: 'note'}, 'USD · No real payment was made.'));
}
function openTip(receipt, limit) {
  const version = view.version;
  preferenceDialog('Tip driver', (content, dialog) => {
    const input = el('input', {type:'number', id:'tip-amount', min:'0.01', max:(limit/100).toFixed(2), step:'0.01', required:true, inputmode:'decimal'});
    const submit = el('button', {type:'submit', class:'primary', disabled:true}, 'Add tip');
    function preview() {
      const cents = Math.round(input.valueAsNumber * 100);
      submit.disabled = !input.checkValidity();
      submit.textContent = submit.disabled ? 'Add tip' : 'Add ' + money(cents) + ' tip · Total ' + money(receipt.amount_cents + cents);
    }
    input.oninput = preview;
    content.append(el('p', {}, 'Ride fare ' + money(receipt.amount_cents) + ' · Maximum tip ' + money(limit)),
      el('form', {onsubmit:event => {
        event.preventDefault();
        const tip_cents = Math.round(input.valueAsNumber * 100);
        dialog.close();
        action(() => api.write('lyft.receipts.tip', {id:receipt.id, tip_cents}, version));
      }}, el('div', {class:'tip-options'}, ...[100, 300, 500].filter(c => c <= limit).map(c =>
        button(money(c), 'preference', () => {input.value = (c/100).toFixed(2); preview();}))),
      el('label', {for:'tip-amount'}, 'Tip amount (USD)'), input,
      el('p', {class:'note'}, 'This one-time tip cannot be changed or refunded. No real money is sent.'), submit));
  });
}
function rideProgress(trip, quote) {
  if (trip.status === 'scheduled') return 'Pickup ' + tripDate(trip.scheduled_pickup_at);
  if (trip.status === 'arrived') return 'Ready when you are';
  const driving = trip.status === 'in_progress';
  const anchor = trip.history.find(h => h.status === (driving ? 'in_progress' : 'matched'))?.at;
  const elapsed = anchor ? (Date.parse(view.virtual_now) - Date.parse(anchor))/1000 : 0;
  const remaining = (driving ? quote.duration_s : quote.pickup_eta_s) - elapsed;
  if (remaining <= 0) return driving ? 'Near your destination' : 'Pickup expected soon';
  return Math.ceil(remaining / 60) + (driving ? ' min drive' : ' min estimated pickup');
}
function tripPlan(trip) {
  return {...view.quotes.find(q=>q.id===trip.quote_id),...trip.changes?.at(-1)};
}
function openDestination(trip,quote) {
  preferenceDialog('Change destination',(content,dialog)=>{
    const options=view.locations.filter(p=>p.simulation_enabled && ![quote.origin_id,quote.stop_id,quote.destination_id].includes(p.id));
    const select=el('select',{id:'new-destination'},el('option',{value:''},'Choose a new dropoff'),
      ...options.map(p=>el('option',{value:p.id},p.name)));
    const review=el('div',{'aria-live':'polite',id:'change-preview'});
    const error=el('p',{role:'alert'});
    let choice,serial=0;
    const confirm=button('Confirm change','primary',async()=>{
      if (!choice || busy) return;
      const {version,preview}=choice;
      setBusy(true); confirm.disabled=true; select.disabled=true;
      try {
        const result=await api.write('lyft.rides.change_destination',
          {id:trip.id,destination_id:preview.destination_id,accepted_total_cents:preview.total_cents},version);
        dialog.close(); navigateResult(result);
      } catch(e) {
        if (e.code==='stale_version' || e.code==='fee_changed') {
          await previewChange();
          if (choice) error.textContent='Your driver moved. Review the latest total and confirm again.';
        } else {dialog.close();notice(e);}
      } finally {setBusy(false);select.disabled=false;await refresh(true).catch(notice);}
    },{id:'confirm-change',disabled:true});
    async function previewChange() {
      const ticket=++serial;
      choice=null; confirm.disabled=true; confirm.textContent='Confirm change';
      review.replaceChildren();error.textContent='';
      if(!select.value) return;
      try {
        const result=await api.read('lyft.rides.destination_preview',{id:trip.id,destination_id:select.value});
        if(ticket!==serial || !dialog.open) return;
        choice=result;
        const p=result.preview;
        review.append(el('p',{},'Current total '+money(quote.fare_cents+(quote.stop_fee_cents || 0))),
          el('strong',{},'New total '+money(p.total_cents)),
          el('p',{},'Arrive '+tripDate(p.estimated_arrival)+' · '+(p.distance_m/1609.344).toFixed(1)+' mi overall'),
          fareDetails(p.fare_breakdown),quote.stop_id ? el('p',{class:'note'},'New total includes the $0.30 stop fee.') : null);
        confirm.textContent='Confirm change · '+money(p.total_cents);
        confirm.disabled=false;
      } catch(e) {if(ticket===serial) error.textContent=e.message;}
    }
    select.onchange=previewChange;
    content.append(el('p',{},'Current dropoff · '+place(quote.destination_id).name),
      el('label',{for:'new-destination'},'New dropoff'),select,review,error,confirm,
      button('Keep current destination','secondary',()=>dialog.close()));
  });
}
function openRating(trip) {
  preferenceDialog('Rate your driver',(content,dialog)=>{
    const version=view.version;
    const feedback=el('input',{id:'driver-feedback',maxlength:300,autocomplete:'off',placeholder:'What stood out?'});
    const form=el('form',{onsubmit:event=>{
      event.preventDefault();
      const stars=Number(new FormData(form).get('stars')), note=feedback.value.trim();
      dialog.close();
      action(async()=>navigateResult(await api.write('lyft.rides.rate',
        {id:trip.id,stars,...(note ? {feedback:note} : {})},version)));
    }});
    const stars=el('div',{class:'stars',role:'radiogroup','aria-label':'Stars'});
    const summary=el('p',{'aria-live':'polite'},'Choose 1 to 5 stars');
    const send=el('button',{type:'submit',class:'primary',disabled:true},'Submit rating');
    for (const value of [1,2,3,4,5]) {
      const input=el('input',{type:'radio',name:'stars',required:true,value,'aria-label':value+(value===1?' star':' stars'),
        onchange:()=>{
          [...stars.children].forEach((child,i)=>child.classList.toggle('lit',i<value));
          summary.textContent=value+' out of 5';send.disabled=false;
        }});
      stars.append(el('label',{},input,el('span',{'aria-hidden':'true'},'★')));
    }
    form.append(stars,summary,el('label',{for:'driver-feedback'},'Feedback (optional)'),feedback,
      el('p',{class:'note'},'You can submit feedback once. It stays in this simulation.'),send);
    content.append(el('p',{},'How was your ride with Alex?'),form);
  });
}
function renderTrip(panel, trip) {
  const quote = tripPlan(trip), receipt = view.receipts.find(r => r.id === trip.receipt_id);
  panel.append(el('span', {class: 'eyebrow'}, 'YOUR RIDE'), el('h1', {'data-testid': 'ride-status', 'data-status': trip.status}, labels[trip.status]), el('p', {class: 'muted'}, copy[trip.status]), routeSummary(quote), bookingSummary(trip));
  panel.append(el('p', {class: 'note'}, trip.id + ' · ' + tripDate(trip.created_at) + ' ' + view.city.timezone + (trip.provenance ? ' · Synthetic history' : '')));
  if (!terminal.has(trip.status)) {
    if (trip.pickup_note && trip.status !== 'in_progress') {
      panel.append(el('p', {class:'pickup-note'}, 'Pickup notes · ' + trip.pickup_note));
    }
    if (trip.driver_id) panel.append(el('div', {class: 'driver'}, el('span', {class: 'avatar'}, 'A'), el('div', {}, el('strong', {}, 'Alex'), el('p', {}, (products.find(p => p.id === quote.ride_type)?.name || 'Standard') + ' · ' + (products.find(p => p.id === quote.ride_type)?.vehicle || 'Silver sedan')), el('p', {}, 'SIM 001 · Simulated driver'))));
    panel.append(el('div', {class: 'status-card'}, el('strong', {class: 'status-title'}, rideProgress(trip, quote)), el('p', {}, (trip.changes ? 'Updated fare ' : 'Upfront fare ') + money(quote.fare_cents))));
  }
  if (trip.changes) panel.append(el('p',{class:'note'},'Dropoff updated · Original destination '+
    place(view.quotes.find(q=>q.id===trip.quote_id).destination_id).name));
  if (trip.status==='in_progress' && api.can('lyft.rides.change_destination') && view.locations.length>routePoints(quote).length) {
    panel.append(button('Change destination','secondary',()=>openDestination(trip,quote),{id:'change-destination'}));
  }
  if (trip.schedule_changes) panel.append(el('p', {class:'note'}, 'Pickup updated from ' + tripDate(quote.scheduled_pickup_at) + ' · ' + trip.schedule_changes.length + (trip.schedule_changes.length === 1 ? ' edit' : ' edits')));
  if (trip.status === 'scheduled' && api.can('lyft.rides.reschedule')) {
    panel.append(canEditPickup(trip, view.virtual_now)
      ? button('Edit pickup time', 'primary calendar', () => openSchedule({trip}))
      : el('p', {class:'note'}, 'Edits are closed within one hour of pickup.'));
  }
  panel.append(el('details', {class: 'trip-details'}, el('summary', {}, 'Trip details'), el('ol', {class: 'timeline', 'aria-label': 'Trip status history'}, ...trip.history.map(h => el('li', {}, labels[h.status], el('time', {}, new Date(h.at).toLocaleString('en-US', {timeZone:view.city.timezone, month:'short', day:'numeric', hour:'numeric', minute:'2-digit'})))))));
  if (trip.status==='completed') {
    if (trip.rating?.source==='rider') {
      panel.append(el('div',{class:'rating-result'},el('strong',{},'Your rating · '+trip.rating.stars+' of 5 stars'),
        trip.rating.feedback ? el('p',{},trip.rating.feedback) : null));
    } else if (api.can('lyft.rides.rate')) {
      panel.append(button('Rate your driver','secondary',()=>openRating(trip)),
        el('p',{class:'note'},'Automatic rating · 5 stars unless you submit your own.'));
    }
  }
  if (receipt) panel.append(receiptCard(receipt), button('View receipt', 'secondary', () => { receiptId = receipt.id; updateURL(); openReceipt(receipt); }));
  if (trip.status === 'completed' && receipt && !receipt.tipped_at && api.can('lyft.receipts.tip')) {
    const limit = tipLimit(receipt.amount_cents, trip.updated_at, view.virtual_now);
    if (limit) panel.append(button('Tip driver', 'secondary', () => openTip(receipt, limit)));
  }
  if (trip.status === 'unavailable') panel.append(el('p', {class: 'note'}, 'You were not charged. A retry creates a new quote and ride.'));
  if (terminal.has(trip.status) && activeTrip()) {
    panel.append(button('Return to current ride', 'primary', () => $('#ride-nav').click()));
  } else if (terminal.has(trip.status)) {
    const retry = ['unavailable', 'driver_cancelled'].includes(trip.status);
    panel.append(button(retry ? 'Try again' : 'Book another ride', 'primary', () => newRide(quote, retry)));
  }
  else if (trip.status !== 'in_progress') panel.append(button('Cancel ride', 'secondary', () => action(() => openCancel(trip)), {disabled: !api.can('lyft.rides.cancel')}));
  const tracking = view.tracking?.trip_id===trip.id ? view.tracking : null;
  if (tracking) {
    const description={pickup:'En route to pickup',waiting:'Waiting at pickup',to_stop:'Heading to your stop',at_stop:'Waiting at your stop',to_destination:'Heading to dropoff'};
    panel.querySelector('.status-card').append(el('p',{class:'tracking'},description[tracking.phase]+' · Simulated GPS'));
  }
  showMap(routePoints(quote), quote, tracking);
}
async function openCancel(trip) {
  const result = await api.read('lyft.rides.cancel_preview', {id: trip.id});
  cancelContext = {id: trip.id, fee: result.preview.fee_cents, version: result.version};
  $('#cancel-copy').textContent = cancelContext.fee ? 'A ' + money(cancelContext.fee) + ' cancellation fee applies. Confirm only if you accept this simulated charge.' : 'You can cancel this ride for free. No cancellation fee will be charged.';
  $('#confirm-cancel').textContent = cancelContext.fee ? 'Cancel ride for ' + money(cancelContext.fee) : 'Cancel for free';
  $('#confirm-cancel').disabled = false; $('#cancel-error').hidden = true; $('#cancel-dialog').showModal();
}
function renderActivity(panel) {
  const download = button('', 'primary', () => {
    const selected = view.receipts.filter(r => exportSelection.has(r.id));
    if (selected.length) downloadReceipts(selected, 'lyft-ride-report.html');
  }, {id:'download-report'});
  function updateSelection() {
    download.disabled = !exportSelection.size;
    download.textContent = 'Download ride report (' + exportSelection.size + ')';
  }
  panel.append(el('div', {class:'heading-actions'}, el('h1', {}, 'Ride history'),
    button(exportSelection ? 'Done' : 'Export', 'text-button', () => {
      exportSelection = exportSelection ? null : new Set();
      render();
    }, {disabled:!view.receipts.length})));
  if (exportSelection) {
    updateSelection();
    panel.append(el('p', {class:'note'}, 'Select receipts across pages. Download a printable report on this device. No email is sent.'), download);
  } else if (activeTrip()?.status === 'scheduled') {
    const upcoming = activeTrip();
    panel.append(button('Upcoming · ' + tripDate(upcoming.scheduled_pickup_at), 'secondary calendar', () => $('#ride-nav').click()));
  }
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
  panel.append(el('p', {class: 'muted', 'data-testid': 'history-summary'}, result.total + ' trips · ' + money(result.charged_cents) + ' charged, including fees and tips'));
  if (view.trips.some(t => t.provenance)) panel.append(el('p', {class: 'note'}, 'Preloaded history is synthetic. No real Lyft trips or payments.'));
  if (!view.trips.length) panel.append(el('p', {class: 'empty'}, 'Your first ride starts here.'), button('Plan a ride', 'primary', () => newRide()));
  else if (!result.total) panel.append(el('p', {class: 'empty'}, 'No trips match these filters.'));
  for (const trip of result.items) {
    const q = tripPlan(trip), r = view.receipts.find(r => r.id === trip.receipt_id);
    const details = [
      el('strong', {}, place(q.destination_id)?.name || 'Trip'), el('p', {}, productById(q.ride_type).name + ' · From ' + (place(q.origin_id)?.name || 'Pickup')),
      el('p', {}, tripDate(trip.scheduled_pickup_at || trip.created_at) + (trip.rider ? ' · For ' + trip.rider.name : '')), el('div', {class: 'small-row'}, el('span', {}, labels[trip.status]), el('span', {}, r ? money(r.amount_cents) : trip.status === 'unavailable' ? 'No charge' : money(q.fare_cents)))];
    if (exportSelection) {
      if (!r) continue;
      const select = el('input', {type:'checkbox', value:r.id, checked:exportSelection.has(r.id),
        'aria-label':'Select ' + r.id, onchange:() => {
          if (select.checked) exportSelection.add(r.id);
          else exportSelection.delete(r.id);
          updateSelection();
        }});
      panel.append(el('label', {class:'export-row'}, select, el('div', {class:'activity-item'}, ...details)));
    } else {
      panel.append(el('button', {class:'activity-item', 'data-trip-id':trip.id, onclick:() => {
        receiptId = null; tripId = trip.id; quoteId = null; mode = 'ride'; updateURL(); render();
      }}, ...details));
    }
  }
  if (exportSelection && result.items.length && !result.items.some(t => t.receipt_id))
    panel.append(el('p', {class:'note'}, 'No receipts on this page.'));
  if (result.total > 20) panel.append(el('div', {class: 'history-pages'},
    button('Previous', 'secondary', () => { historyFilters.offset = Math.max(0, historyFilters.offset - 20); updateURL(); render(); }, {disabled: !historyFilters.offset}),
    el('span', {}, (historyFilters.offset + 1) + '–' + Math.min(historyFilters.offset + 20, result.total) + ' of ' + result.total),
    button('Next', 'secondary', () => { historyFilters.offset += 20; updateURL(); render(); }, {disabled: !result.has_more})));
  showMap([]);
}
function render() {
  if (!view) return;
  stopPicking();
  if (mode !== 'activity') exportSelection = null;
  const panel = $('#panel'); panel.replaceChildren();
  $('#ride-nav').classList.toggle('active', mode === 'ride'); $('#activity-nav').classList.toggle('active', mode === 'activity');
  let trip = view.trips.find(t => t.id === tripId), quote = view.quotes.find(q => q.id === quoteId);
  if (mode === 'ride' && quote?.trip_id) { trip = view.trips.find(t => t.id === quote.trip_id); tripId = trip?.id || null; quoteId = null; quote = null; updateURL(true); }
  $('#app').dataset.screen = mode === 'activity' ? 'activity' : trip ? 'trip' : quote ? 'quote' : 'booking';
  $('#ride-nav').setAttribute('aria-current', mode === 'ride' ? 'page' : 'false'); $('#activity-nav').setAttribute('aria-current', mode === 'activity' ? 'page' : 'false');

  if (mode === 'activity') renderActivity(panel); else if (trip) renderTrip(panel, trip); else if (quote) renderQuote(panel, quote); else renderBooking(panel);
  if (receiptId) { const receipt = view.receipts.find(r => r.id === receiptId && r.trip_id === tripId); if (receipt) openReceipt(receipt); else { receiptId = null; updateURL(true); } }
  else if ($('#receipt-dialog').open) $('#receipt-dialog').close();
}
$('#ride-nav').onclick = () => { if (!ready) { location.href='/'; return; } receiptId = null;
  if (activeTrip() || tripId) { tripId = activeTrip()?.id || null; quoteId = null; restoreBooking(null); preferredRide = null; }
  mode = 'ride'; updateURL(); render(); };
$('#activity-nav').onclick = () => { if (!ready) { location.href='/activity'; return; } receiptId = null; mode = 'activity'; updateURL(); render(); };
function receiptDocument(receipt) {
  const trip = view.trips.find(t => t.id === receipt.trip_id), quote = tripPlan(trip);
  return el('article', {}, el('p', {}, view.city.name + ' · ' + tripDate(receipt.created_at)),
    routeSummary(quote), trip.rider ? el('p', {}, 'For ' + trip.rider.name) : null,
    trip.scheduled_pickup_at ? el('p', {}, 'Scheduled pickup: ' + tripDate(trip.scheduled_pickup_at) + ' · ' + view.city.timezone) : null,
    receiptCard(receipt));
}
function openReceipt(receipt) {
  $('#receipt-content').replaceChildren(receiptDocument(receipt));
  if (!$('#receipt-dialog').open) $('#receipt-dialog').showModal();
}
$('#close-account').onclick = () => $('#account-dialog').close();
$('#account-nav').onclick = () => $('#account-dialog').showModal();
$('#account-activity').onclick = () => { $('#account-dialog').close(); $('#activity-nav').click(); };
$('#close-receipt').onclick = () => { receiptId = null; updateURL(); $('#receipt-dialog').close(); };
$('#receipt-dialog').addEventListener('cancel', () => { receiptId = null; updateURL(); });
$('#print-receipt').onclick = () => window.print();
$('#download-receipt').onclick = () => {
  const receipt = view.receipts.find(r => r.id === receiptId);
  if (receipt) downloadReceipts([receipt], receipt.id + '.html');
};
function downloadReceipts(receipts, filename) {
  const content = el('main', {}, ...receipts.map(receiptDocument));
  // The generated content uses textContent; user/source text never becomes HTML markup.
  content.querySelectorAll('details').forEach(node => node.open = true);
  const html = '<!doctype html><html lang="en"><meta charset="utf-8"><title>Simulated trip receipt</title><style>body{font:16px Arial;max-width:640px;margin:40px auto;padding:24px}.fare-line{display:flex;justify-content:space-between;padding:8px 0}.note{color:#555;font-size:12px}.route-summary{padding:20px 0}.total{border-top:1px solid #ddd}summary{font-weight:bold}article+article{break-before:page;border-top:1px solid #ccc;margin-top:40px}</style><h1>Lyft · Simulated ride report</h1>' + content.outerHTML + '</html>';
  const url = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
  const link = el('a', {href: url, download: filename}); document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
window.addEventListener('popstate', () => {
  const params = new URLSearchParams(location.search);
  quoteId = params.get('quote'); tripId = params.get('trip'); receiptId = params.get('receipt');
  quoteIdentity = null; mode = location.pathname === '/activity' ? 'activity' : 'ride';
  historyFilters = {month: params.get('month') || '', status: params.get('status') || '', search: params.get('search') || '', offset: Math.max(0, Number(params.get('offset')) || 0)};
  const restored = view?.quotes.find(q => q.id === quoteId || q.id === view.trips.find(t => t.id === tripId)?.quote_id);
  if (restored) { selectedOrigin = restored.origin_id; selectedDestination = restored.destination_id; restoreBooking(restored); }
  $('#preference-dialog').close(); $('#pickup-dialog').close(); $('#cancel-dialog').close(); cancelContext = null; render();
});
$('#keep-ride').onclick = () => { $('#cancel-dialog').close(); cancelContext = null; };
$('#confirm-cancel').onclick = async () => {
  if (!cancelContext || busy) return; setBusy(true); $('#confirm-cancel').disabled = true;
  try { const r = await api.write('lyft.rides.cancel', {id: cancelContext.id, accepted_fee_cents: cancelContext.fee, reason: $('#cancel-reason').value}, cancelContext.version); navigateResult(r); $('#cancel-dialog').close(); cancelContext = null; }
  catch (error) { $('#cancel-error').textContent = error.code === 'stale_version' || error.code === 'fee_changed' ? 'The ride changed. Keep this ride, then reopen cancellation to review the current fee.' : error.message; $('#cancel-error').hidden = false; $('#confirm-cancel').disabled = !!error.confirmed; }
  finally { setBusy(false); try { await refresh(true); } catch (error) { notice(error); } }
};
async function boot() {
  try {
    await api.connect();
    if (activityParams.get('welcome') === '1') {
      $('#app').hidden = true;
      $('#welcome').hidden = false;
      $('.city').textContent = 'Rider preview';
      return;
    }
    ready = true; setBusy(false); await refresh(true);
    if (activityParams.get('schedule') === '1' && !activeTrip() && !quoteId && !tripId) {
      updateURL(true); openSchedule();
    }
  }
  catch (error) { setBusy(false); notice(error); }
  timer = setInterval(() => refresh().catch(notice), 1200);
}
window.addEventListener('pagehide', () => clearInterval(timer));
boot();
