import {mount, el, tag, metadata} from '/shared/client.js';
// App-owned controller for the Parcel Delivery Manager business page. The shared Web Host
// serves this file and forwards permitted Agent MCP tools; it holds no business logic.
// Everything shown comes from those tools. The browser clock and the browser's time zone are
// never used for business state: validity and deadlines are the flags the App returns
// (valid_now, passed), "today" is the run clock the App reports (as_of) read in the zone the App
// names, and every time is shown in that zone.
//
// Layout uses the shared stylesheet's classes and native elements only. The one exception is the
// width of the progress bar, which the stylesheet has no rule for and is set on the element.

const TOOL = {
  list: 'parcel-delivery-manager.shipments.list', get: 'parcel-delivery-manager.shipments.get',
  options: 'parcel-delivery-manager.options.get', addresses: 'parcel-delivery-manager.addresses.list',
  points: 'parcel-delivery-manager.points.list', preview: 'parcel-delivery-manager.change.preview',
  submit: 'parcel-delivery-manager.change.submit', cancel: 'parcel-delivery-manager.change.cancel',
  changes: 'parcel-delivery-manager.changes.list', collectors: 'parcel-delivery-manager.collectors.list',
  grants: 'parcel-delivery-manager.grants.list', grantPreview: 'parcel-delivery-manager.grant.preview',
  grantCreate: 'parcel-delivery-manager.grant.create', grantRevoke: 'parcel-delivery-manager.grant.revoke',
  pass: 'parcel-delivery-manager.pass.get', notices: 'parcel-delivery-manager.notices.list'
};
const STATUS = {in_transit: 'In transit', out_for_delivery: 'Out for delivery', attempt_failed: 'Delivery failed', at_pickup: 'Ready for pickup',
  delivered: 'Delivered', collected: 'Collected', returning: 'Returning to sender', returned: 'Returned to sender'};
const CLOSED = ['delivered', 'collected', 'returned'];
const KIND = {reschedule: 'Change delivery date', address: 'Deliver to another address', hold: 'Hold the parcel',
  redirect: 'Send to a pickup point', home_delivery: 'Deliver to a home address'};
const WHY = {
  parcel_closed: 'This parcel is closed.', return_started: 'The parcel is being returned to the sender.',
  change_pending: 'Another request is waiting for the carrier.', out_for_delivery: 'The parcel is out for delivery.',
  cutoff_passed: 'The change cutoff has passed.', deadline_passed: 'The deadline has passed.',
  not_applicable: 'Does not apply to the current delivery plan.', not_permitted: 'Not permitted for this parcel.',
  not_ready: 'The parcel is not waiting at a pickup point.', no_available_date: 'No date can be chosen for this parcel.',
  no_eligible_destination: 'There is nowhere eligible to choose.', invalid_time: 'The run clock is earlier than this parcel\'s history.'
};
const DEADLINE = {pickup: 'Collect by', failure_action: 'Choose a new option by', hold_end: 'Hold ends'};
// The stages of a parcel, by how it reaches the recipient. A failed attempt or a return replaces the usual ending.
const STAGES = {home: ['Label created', 'In transit', 'Out for delivery', 'Delivered'], pickup: ['Label created', 'In transit', 'Ready for pickup', 'Collected'],
  failed: ['Label created', 'In transit', 'Delivery failed', 'Delivered'], back: ['Label created', 'In transit', 'Returning to sender', 'Returned to sender']};
const EVENT = {label_created: 'Label created', in_transit: 'In transit', out_for_delivery: 'Out for delivery', delivered: 'Delivered', delivery_failed: 'Delivery failed',
  pickup_ready: 'Ready for pickup', collected: 'Collected', change_requested: 'Change requested', change_applied: 'Change applied', change_rejected: 'Change declined',
  change_cancelled: 'Request withdrawn', hold_ended: 'Hold ended', relocated: 'Moved to another point', return_started: 'Return started', returned: 'Returned to sender',
  collector_authorized: 'Collector authorized', collector_revoked: 'Authorization revoked'};
const GRANT = {active: 'Current', revoked: 'Revoked', replaced: 'Replaced', expired: 'Expired', invalidated: 'Ended', consumed: 'Used for collection'};
const NOTICE = {pickup_ready: 'Ready for pickup', change_applied: 'Change applied', change_rejected: 'Change declined', delivered: 'Delivered',
  delivery_failed: 'Delivery failed', collected: 'Collected', relocated: 'Moved to another point', hold_ended: 'Hold ended',
  point_closed: 'Pickup point closed', point_reopened: 'Pickup point reopened', return_started: 'Return started', returned: 'Returned to sender',
  collection_authorized: 'You may collect a parcel'};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Times are shown where they matter: in the carrier's time zone, and in the pickup point's own
// zone for anything about collection. The zone always comes from the App, so the page reads the
// same in every browser. Wording is built from numeric parts and matches the App's own text.
const formatters = new Map();
function parts(value, zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', weekday: 'short',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}));
  return Object.fromEntries(formatters.get(zone).formatToParts(new Date(value)).map(x => [x.type, x.value]));
}
const zoneName = zone => (zone === 'UTC' ? 'UTC' : zone.split('/').pop().replace(/_/g, ' ') + ' time');
const clock = (value, zone) => { const p = parts(value, zone); return Number(p.day) + ' ' + MONTHS[p.month - 1] + ' ' + p.year + ', ' + p.hour + ':' + p.minute; };
// "Wed 4 Mar 2026, 10:00 Toronto time"
const when = (value, zone) => (value ? parts(value, zone).weekday + ' ' + clock(value, zone) + ' ' + zoneName(zone) : '—');
// "Wed 4 Mar 2026", for delivery and hold dates, which are calendar days in the carrier's zone.
const day = value => { const d = new Date(value + 'T00:00:00Z'); return DAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
// The calendar day of an instant in a zone, and day arithmetic on such days.
const localDay = (value, zone) => { const p = parts(value, zone); return p.year + '-' + p.month + '-' + p.day; };
const addDays = (value, n) => new Date(Date.parse(value + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
// "today", "tomorrow" or "yesterday" against the run clock the App reported with this record.
const today = s => localDay(s.as_of, s.time_zone);
const near = (value, s) => ({[today(s)]: 'today', [addDays(today(s), 1)]: 'tomorrow', [addDays(today(s), -1)]: 'yesterday'})[value] || null;
const dayAnd = (value, s) => day(value) + (near(value, s) ? ' — ' + near(value, s) : '');
const metres = m => (m < 1000 ? m + ' m' : (m / 1000).toFixed(1) + ' km');
const text = value => String(value ?? '');
const searchText = () => (document.querySelector('.toolbar input[type=search]')?.value || '').trim().toLowerCase();
const matches = (...values) => { const q = searchText(); return !q || values.some(v => text(v).toLowerCase().includes(q)); };

const pointOf = (ui, id) => ui.aux.points.find(p => p.id === id);
const pointName = (ui, id) => pointOf(ui, id)?.name || id;
// The carrier's zone travels with every parcel; a page with no parcel has no parcel times to show.
const carrierZone = ui => ui.records[0]?.time_zone || ui.aux.points[0]?.time_zone || 'UTC';
const pointZone = (ui, id) => pointOf(ui, id)?.time_zone || carrierZone(ui);
const addressLabel = (ui, id) => { const a = ui.aux.addresses.find(x => x.id === id); return a ? a.label + ' — ' + a.line1 + ', ' + a.city : id; };
const parcelName = (ui, id) => ui.records.find(s => s.id === id)?.contents_label || id;
function planText(ui, plan) {
  if (!plan) return '—';
  if (plan.mode === 'pickup') return 'Pickup at ' + pointName(ui, plan.point_id);
  const where = addressLabel(ui, plan.address_id);
  if (plan.mode === 'hold') return 'On hold until ' + day(plan.hold_until) + ', then delivery to ' + where;
  return 'Home delivery to ' + where + (plan.delivery_date ? ' on ' + day(plan.delivery_date) : ' (date to be scheduled)');
}
function hoursText(point) {
  const groups = new Map();
  for (const h of point.hours) { const key = h.opens + '–' + h.closes; groups.set(key, [...(groups.get(key) || []), h.weekday]); }
  // Consecutive days are shown as a range, for example Mon–Sat.
  const days = list => {
    if (list.length === 7) return 'Every day';
    const sorted = [...list].sort(), runs = [];
    for (const d of sorted) { const run = runs.at(-1); if (run && d === run[1] + 1) run[1] = d; else runs.push([d, d]); }
    return runs.map(([a, b]) => (a === b ? DAYS[a] : DAYS[a] + '–' + DAYS[b])).join(', ');
  };
  return [...groups].map(([time, list]) => days(list) + ' ' + (time === '00:00–24:00' ? 'open 24 hours' : time)).join('; ') + ' (' + zoneName(point.time_zone) + ')';
}

// ---------- dialogs: every write is reviewed before it is sent ----------
// A field is a list of choices, a set of cards to pick one from, or a plain input. Dates and
// times are always offered as choices worded like the rest of the page, never typed.
function field({name, label, type = 'text', required = false, options, cards, value, help, emptyLabel = 'None', placeholder, missing}) {
  let input;
  if (cards) {
    // One card per choice; the chosen one is marked like a selected row.
    const hidden = el('input', {type: 'hidden', 'data-field': name, 'data-missing': required ? missing || 'Choose one.' : null});
    const group = el('div', {role: 'group', 'aria-label': label, 'data-choice': name});
    for (const card of cards) {
      const button = el('button', {type: 'button', class: 'record', 'aria-pressed': 'false', 'data-value': card.value, onclick: () => {
        hidden.value = card.value;
        for (const other of group.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
      }}, ...card.content);
      group.append(button);
    }
    return el('div', {class: 'field'}, el('span', {}, label + (required ? ' *' : '')), help ? el('small', {}, help) : null, group, hidden);
  }
  if (options) {
    input = el('select', {'data-field': name, required});
    // A required choice with a placeholder starts empty, so nothing is sent that the person did not pick.
    if (!required || placeholder) input.append(el('option', {value: ''}, required ? placeholder : emptyLabel));
    for (const o of options) input.append(el('option', {value: o.value}, o.label));
    if (value !== undefined && value !== null) input.value = value;
  } else {
    input = el('input', {type, 'data-field': name, required});
    if (value !== undefined && value !== null) input.value = value;
  }
  return el('label', {class: 'field'}, el('span', {}, label + (required ? ' *' : '')), help ? el('small', {}, help) : null, input);
}
// spec.preview is optional. With it the dialog has two steps: the App checks the request and
// returns a confirmation, the person reviews the effect, then the confirmed request is sent.
function openDialog(ui, spec) {
  const fields = el('div', {class: 'fields'}, spec.intro ? el('p', {}, spec.intro) : null, (spec.fields || []).map(field));
  const review = el('div', {class: 'fields'});
  const error = el('p', {role: 'alert', class: 'form-error'});
  const submit = el('button', {type: 'submit', class: 'primary'}, spec.preview ? 'Preview' : spec.confirmLabel);
  const back = el('button', {type: 'button'}, 'Edit');
  const cancel = el('button', {type: 'button'}, 'Cancel');
  const actions = el('div', {class: 'form-actions'}, cancel, submit);
  const form = el('form', {}, el('h2', {}, spec.title), fields, review, error, actions);
  const dialog = el('dialog', {'aria-label': spec.title, 'data-operation': spec.operation, 'data-step': spec.preview ? 'edit' : 'confirm'}, form);
  let args = null, checked = null, working = false;
  const inputs = () => [...fields.querySelectorAll('[data-field]')];
  const controls = () => [...fields.querySelectorAll('[data-field], [data-choice] button')];
  const fail = (message, code) => { error.textContent = message; error.dataset.code = code || 'request_failed'; };
  function edit() {
    checked = null;
    dialog.dataset.step = 'edit';
    review.replaceChildren();
    for (const control of controls()) control.disabled = false;
    submit.textContent = 'Preview';
    back.remove();
  }
  back.addEventListener('click', edit);
  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (working) return;
    working = true; submit.disabled = true; error.textContent = ''; delete error.dataset.code;
    try {
      if (spec.preview && !checked) {
        const unchosen = inputs().find(input => input.dataset.missing && input.value === '');
        if (unchosen) return fail(unchosen.dataset.missing, 'nothing_chosen');
        args = {};
        for (const input of inputs()) if (input.value !== '') args[input.dataset.field] = input.value;
        const result = await spec.preview(args);
        if (!result.allowed) return fail(result.summary, result.reason);
        checked = result;
        dialog.dataset.step = 'review';
        for (const control of controls()) control.disabled = true;
        review.replaceChildren(el('fieldset', {'data-review': 'true'}, el('legend', {}, 'Review before sending'),
          (spec.reviewLines?.(result) || []).map(([label, value]) => metadata(label, value)), el('p', {}, result.summary)));
        submit.textContent = spec.confirmLabel;
        cancel.after(back);
      } else {
        await spec.commit(args, checked?.confirmation);
        dialog.close();
      }
    } catch (e) {
      fail(e.message, e.code);
    } finally {
      working = false; submit.disabled = false;
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  (fields.querySelector('select, input:not([type=hidden]), [data-choice] button') || submit).focus();
}

// Every calendar day from the first to the last the App allows, worded as on the rest of the page.
function dayChoices(range, s) {
  const out = [];
  for (let d = range.earliest_date; d && d <= range.latest_date; d = addDays(d, 1)) out.push({value: d, label: dayAnd(d, s)});
  return out;
}
// The address distances are measured from: where the parcel is going, or else the person's own first usable address.
const measuredFrom = (ui, s) => ui.aux.addresses.find(a => a.id === s.plan?.address_id) || ui.aux.addresses.find(a => a.verified) || ui.aux.addresses[0] || null;
// What a pickup point shows wherever it can be chosen or looked up: name, distance, address, kind, access, whether it is open, hours.
const pointCard = p => [
  el('span', {class: 'row-top'}, el('span', {class: 'record-title'}, p.name), p.distance_m === null ? null : el('span', {'data-distance': p.distance_m}, metres(p.distance_m))),
  el('span', {class: 'snippet'}, p.address_text),
  el('span', {class: 'row-bottom'}, tag(p.kind === 'locker' ? 'Locker' : 'Counter'), tag(p.accessible ? 'Step-free' : 'Not step-free'),
    tag(p.status === 'closed' ? 'Closed' : p.open_now ? 'Open now' : 'Closed at this hour'), p.accepts_redirects ? null : tag('No redirects')),
  el('span', {class: 'snippet'}, hoursText(p) + (p.status_note ? ' — ' + p.status_note : ''))];

async function changeDialog(ui, s, kind, options) {
  const addresses = ids => ids.map(id => ({value: id, label: addressLabel(ui, id)}));
  const date = (name, label, range, extra = {}) => ({name, label, options: dayChoices(range, s), ...extra});
  const optional = range => (range.earliest_date ? [date('delivery_date', 'Delivery date', range, {emptyLabel: 'Next available delivery day'})] : []);
  let specs;
  if (kind === 'redirect') {
    // Nearest first, measured by the App from the address the parcel is going to.
    const from = measuredFrom(ui, s), listed = from && ui.has(TOOL.points) ? (await ui.call(TOOL.points, {near_address_id: from.id})).items : ui.aux.points;
    const eligible = listed.filter(p => options.redirect.point_ids.includes(p.id));
    specs = [{name: 'point_id', label: 'Pickup point', required: true, missing: 'Choose a pickup point.', cards: eligible.map(p => ({value: p.id, content: pointCard(p)})),
      help: (from ? 'Nearest first. Distances are straight-line from ' + from.label + ' (' + from.line1 + '). ' : '') + 'There is no map.'}];
  } else {
    specs = {
      reschedule: [date('delivery_date', 'New delivery date', options.reschedule, {required: true, placeholder: 'Choose a date'})],
      address: [{name: 'address_id', label: 'Deliver to', required: true, options: addresses(options.address.address_ids)}, ...optional(options.address)],
      hold: [date('hold_until', 'Hold until', options.hold, {required: true, placeholder: 'Choose a date', help: 'Delivery resumes after the hold ends.'})],
      home_delivery: [{name: 'address_id', label: 'Deliver to', required: true, options: addresses(options.home_delivery.address_ids)}, ...optional(options.home_delivery)]
    }[kind];
  }
  openDialog(ui, {
    operation: TOOL.submit, title: KIND[kind], fields: specs, confirmLabel: 'Send request to carrier',
    intro: 'The carrier decides each request. The delivery plan changes only after the carrier applies it.',
    preview: async args => (await ui.call(TOOL.preview, {id: s.id, kind, ...args})).preview,
    reviewLines: result => [['Current plan', planText(ui, result.current_plan)], ['Requested', planText(ui, result.proposed_plan)]],
    commit: (args, confirmation) => ui.perform(TOOL.submit, {id: s.id, kind, ...args, confirmation})
  });
}

// When an authorization may end: every full hour from the next one to the latest the App allows,
// worded in the pickup point's zone, and that latest moment itself.
const stamp = at => new Date(at).toISOString().replace('.000Z', 'Z');
function expiryChoices(options, zone) {
  const from = Date.parse(options.as_of), latest = Date.parse(options.delegation.latest_expires_at), HOUR = 3600000;
  const step = latest - from <= 72 * HOUR ? HOUR : latest - from <= 240 * HOUR ? 3 * HOUR : 6 * HOUR, out = [];
  const add = (at, note = '') => { const p = parts(at, zone); out.push({value: stamp(at), label: day(localDay(at, zone)) + ', ' + p.hour + ':' + p.minute + note}); };
  for (let at = (Math.floor(from / step) + 1) * step; at < latest; at += step) add(at);
  add(latest, ' — latest allowed');
  return out;
}
function grantDialog(ui, s, options, replace) {
  const latest = options.delegation.latest_expires_at, zone = pointZone(ui, s.pickup.point_id);
  const current = ui.aux.grants.filter(g => g.shipment_id === s.id && g.status === 'active');
  openDialog(ui, {
    operation: TOOL.grantCreate, title: replace ? 'Replace authorization' : 'Authorize a collector', confirmLabel: 'Authorize collection',
    intro: 'The collector gets their own pass for this parcel only. They cannot change the parcel or authorize anyone else.',
    fields: [
      {name: 'collector_person_id', label: 'Collector', required: true, value: replace?.collector_person_id,
        options: ui.aux.collectors.map(c => ({value: c.person_id, label: (c.name || c.person_id) + ' (' + c.relationship + ')'}))},
      {name: 'expires_at', label: 'Valid until (' + zoneName(zone) + ')', required: true, options: expiryChoices(options, zone), value: stamp(Date.parse(latest)),
        help: 'No later than ' + when(latest, zone) + '.'},
      ...(current.length ? [{name: 'replaces_grant_id', label: 'Replaces authorization', value: replace?.id,
        options: current.map(g => ({value: g.id, label: (g.collector_name || g.collector_person_id) + ', until ' + when(g.expires_at, zone)}))}] : [])
    ],
    preview: async args => (await ui.call(TOOL.grantPreview, {id: s.id, ...args})).preview,
    reviewLines: result => [['Pickup point', pointName(ui, result.point_id)], ['Valid until', when(result.expires_at, zone)]],
    commit: (args, confirmation) => ui.perform(TOOL.grantCreate, {id: s.id, ...args, confirmation})
  });
}

// ---------- what a parcel is waiting for ----------
// The one date that matters next, for a list row and for the top of the detail view. `at` is set
// when the moment has a time of day; `zone` is where that time is read.
function keyDate(ui, s) {
  const due = kind => s.deadlines.find(d => d.kind === kind), zone = s.point_id ? pointZone(ui, s.point_id) : s.time_zone;
  if (s.status === 'delivered') return {label: 'Delivered', day: localDay(s.completed_at, s.time_zone)};
  if (s.status === 'collected') return {label: 'Collected', day: localDay(s.completed_at, s.time_zone)};
  if (s.status === 'returned') return {label: 'Returned to sender', day: localDay(s.completed_at, s.time_zone)};
  if (s.status === 'returning') return {label: 'Returning to sender', day: null, none: 'On its way back'};
  if (s.status === 'at_pickup') return {label: 'Collect by', day: localDay(due('pickup').at, zone), at: due('pickup').at, zone, passed: due('pickup').passed};
  if (s.status === 'attempt_failed') return {label: 'Choose a new option by', day: localDay(due('failure_action').at, s.time_zone), at: due('failure_action').at, zone: s.time_zone, passed: due('failure_action').passed};
  if (due('hold_end')) return {label: 'On hold until', day: localDay(due('hold_end').at, s.time_zone)};
  if (s.estimated_delivery) return {label: s.status === 'out_for_delivery' ? 'Arriving' : 'Estimated delivery', day: s.estimated_delivery};
  return s.point_id ? {label: 'Going to a pickup point', day: null, none: 'Arrival not yet announced'} : {label: 'Estimated delivery', day: null, none: 'To be scheduled'};
}
// A calendar tile: weekday, day of the month, month. Empty when no date is known yet.
function dateTile(value, large = false) {
  const d = value ? new Date(value + 'T00:00:00Z') : null;
  return el('span', {class: 'date-tile' + (large ? ' large' : ''), 'data-date': value || ''}, el('span', {}, d ? DAYS[d.getUTCDay()] : ' '),
    el('strong', {}, d ? d.getUTCDate() : '—'), el('span', {}, d ? MONTHS[d.getUTCMonth()] + (large ? ' ' + d.getUTCFullYear() : '') : ' '));
}
const receivedText = r => (r ? [r.left_at ? 'Left at: ' + r.left_at : null, r.signed_by ? 'Signed for by ' + r.signed_by : null].filter(Boolean).join(' · ') : '');
// One line saying where the parcel stands, for a list row.
function rowLine(ui, s) {
  const k = keyDate(ui, s), received = receivedText(s.received);
  if (s.status === 'delivered') return 'Delivered ' + dayAnd(k.day, s) + (received ? ' · ' + received : '');
  if (s.status === 'collected') return 'Collected ' + dayAnd(k.day, s);
  if (s.status === 'returned') return 'Returned to the sender ' + dayAnd(k.day, s);
  if (s.status === 'returning') return 'On its way back to the sender';
  if (s.status === 'at_pickup') return (k.passed ? 'Pickup deadline passed: ' : 'Collect by ') + when(k.at, k.zone) + ' at ' + pointName(ui, s.point_id);
  if (s.status === 'attempt_failed') return (k.passed ? 'Deadline passed: ' : 'Choose a new delivery option by ') + when(k.at, k.zone);
  if (k.label === 'On hold until') return 'On hold until ' + dayAnd(k.day, s);
  if (k.day) return (s.status === 'out_for_delivery' ? 'Out for delivery, arriving ' : 'Arriving ') + (near(k.day, s) || day(k.day));
  return s.point_id ? 'On its way to ' + pointName(ui, s.point_id) : 'Delivery date to be scheduled';
}

// ---------- parcel detail ----------
// The top of the page: the date, in large, and one sentence about where the parcel is.
function hero(ui, s) {
  const k = keyDate(ui, s), recipient = s.access === 'recipient', where = recipient && s.plan?.address_id ? addressLabel(ui, s.plan.address_id) : null;
  const point = s.point ? s.point.name + ' — ' + s.point.address_text : null;
  const line = {
    in_transit: s.plan?.mode === 'hold' ? 'The carrier is holding the parcel. Delivery to ' + where + ' resumes after the hold.'
      : point ? 'On its way to ' + point + '. It can be collected once it is ready there.' : 'In transit to ' + where + '.',
    out_for_delivery: 'Out for delivery to ' + where + '.',
    attempt_failed: 'Delivery failed: ' + s.attempt?.reason + ' Choose a new delivery option below, or the parcel will be returned.',
    at_pickup: 'Ready at ' + point + '. Bring the pass shown below.' + (k.passed ? ' The pickup deadline has passed.' : ''),
    delivered: 'Delivered to ' + where + '.' + (receivedText(s.received) ? ' ' + receivedText(s.received) + '.' : ''),
    collected: 'Collected at ' + (point || 'the pickup point') + '.',
    returning: 'The parcel is on its way back to the sender and can no longer be changed or collected.',
    returned: 'The parcel went back to the sender.'
  }[s.status];
  // "Wed 4 Mar 2026, 10:00 Toronto time — tomorrow"
  const headline = k.day ? day(k.day) + (k.at ? ', ' + parts(k.at, k.zone).hour + ':' + parts(k.at, k.zone).minute + ' ' + zoneName(k.zone) : '') + (near(k.day, s) ? ' — ' + near(k.day, s) : '') : k.none;
  return el('div', {class: 'event-time', 'data-hero': s.status, 'data-hero-date': k.day || ''}, dateTile(k.day, true),
    el('section', {}, el('span', {class: 'muted', 'data-hero-label': 'true'}, k.label), el('p', {class: 'section-title', 'data-hero-headline': 'true'}, headline), el('p', {'data-hero-line': 'true'}, line)));
}
// Stage progress: a bar and the four stages under it, with the time each was reached.
function progressPanel(s) {
  const reached = kind => s.timeline.filter(e => e.kind === kind).at(-1)?.at || null, moving = s.timeline.some(e => ['in_transit', 'out_for_delivery', 'pickup_ready', 'delivery_failed'].includes(e.kind));
  const back = ['returning', 'returned'].includes(s.status), pickup = !back && (s.access === 'delegate' || s.plan?.mode === 'pickup' || s.status === 'collected');
  const names = STAGES[back ? 'back' : s.status === 'attempt_failed' ? 'failed' : pickup ? 'pickup' : 'home'];
  // How many stages are behind the parcel; the next one is where it is now.
  const done = {in_transit: s.access === 'delegate' || moving ? 1 : 0, out_for_delivery: 2, attempt_failed: 2, at_pickup: 2, returning: 2, delivered: 4, collected: 4, returned: 4}[s.status];
  const times = back ? [s.created_at, reached('in_transit'), s.return_info?.started_at, s.return_info?.completed_at]
    : [s.created_at, reached('in_transit'), pickup ? s.pickup?.ready_at || reached('pickup_ready') : s.status === 'attempt_failed' ? s.attempt?.at : reached('out_for_delivery'), s.completed_at];
  const current = Math.min(done, 3), bar = el('progress', {max: 3, value: current, 'aria-label': 'Stage ' + (current + 1) + ' of 4: ' + names[current]});
  bar.style.width = '100%';
  const steps = names.map((name, i) => {
    const state = i < done ? 'done' : i === done ? 'current' : 'todo', at = state === 'todo' || s.access === 'delegate' ? null : times[i];
    return el('span', {'data-stage': name, 'data-state': state}, el('strong', {class: state === 'todo' ? 'muted' : null}, (state === 'done' ? '✓ ' : state === 'current' ? '● ' : '○ ') + name),
      el('small', {}, at ? clock(at, s.time_zone).replace(/ \d{4},/, ',') : ' '));
  });
  return el('section', {'data-panel': 'progress', 'data-stage-index': String(current), 'aria-label': 'Delivery progress'}, bar, el('div', {class: 'row-top'}, steps));
}
function panel(name, title) {
  return el('section', {class: 'query-result', 'data-panel': name, 'data-ready': 'false'}, el('h3', {}, title));
}
const ready = section => { section.dataset.ready = 'true'; return section; };

function pendingPanel(ui, s) {
  const change = s.pending_change, section = ready(panel('pending', 'Request waiting for the carrier'));
  section.append(metadata('Requested', planText(ui, change.target)), metadata('Sent', when(change.created_at, s.time_zone)),
    el('p', {}, 'The current delivery plan stays in effect until the carrier applies this request.'));
  if (ui.has(TOOL.cancel)) section.append(el('button', {type: 'button', onclick: () => openDialog(ui, {
    operation: TOOL.cancel, title: 'Withdraw this request?', confirmLabel: 'Withdraw request',
    intro: 'The carrier will not act on it and the delivery plan stays as it is.',
    commit: () => ui.perform(TOOL.cancel, {id: change.id})
  })}, 'Withdraw request'));
  return section;
}

function optionsPanel(ui, s, loaded) {
  const section = panel('options', 'Delivery options');
  loaded.then(options => {
    if (options.cutoff_at) section.append(metadata('Changes close', when(options.cutoff_at, options.time_zone)));
    const canWrite = ui.has(TOOL.preview) && ui.has(TOOL.submit), rows = el('div', {class: 'people'});
    // When one condition blocks every change (a pending request, a passed deadline, a return), say it once.
    const reasons = new Set(Object.keys(KIND).map(kind => options[kind].reason));
    const blocked = reasons.size === 1 && !reasons.has(null) ? [...reasons][0] : null;
    if (blocked) rows.append(el('div', {class: 'person', 'data-blocked': blocked}, el('strong', {}, 'No changes available'), el('small', {}, WHY[blocked] || blocked)));
    for (const kind of blocked ? [] : Object.keys(KIND)) {
      const o = options[kind];
      if (o.reason === 'not_applicable') continue;
      // An unavailable option is shown as text with its reason, never as a control.
      rows.append(el('div', {class: 'person', 'data-option': kind, 'data-allowed': String(o.allowed)}, o.allowed && canWrite
        ? el('button', {type: 'button', 'data-change': kind, onclick: () => changeDialog(ui, s, kind, options).catch(ui.error)}, KIND[kind])
        : [el('strong', {}, KIND[kind]), el('small', {}, o.allowed ? 'Read-only access.' : WHY[o.reason] || o.reason)]));
    }
    section.append(rows);
    ready(section);
  }).catch(e => { section.append(el('p', {class: 'form-error'}, e.message)); ready(section); });
  return section;
}

function collectionPanel(ui, s, loaded) {
  const section = panel('collection', 'Collection');
  const recipient = s.access === 'recipient', zone = s.point?.time_zone || s.time_zone;
  const grants = recipient ? ui.aux.grants.filter(g => g.shipment_id === s.id) : [];
  const pass = s.status === 'at_pickup' && ui.has(TOOL.pass)
    ? ui.call(TOOL.pass, {id: s.id}).then(r => r.pass).catch(() => null) : Promise.resolve(null);
  Promise.all([pass, loaded.catch(() => null)]).then(([p, options]) => {
    if (p) {
      // Plain text at the page's normal size: the code, where it works and until when.
      section.append(el('div', {class: 'attachment-card', 'data-pass': p.id, 'data-valid': String(p.valid_now)},
        el('div', {}, el('span', {}, p.role === 'delegate' ? 'Your pass as authorized collector' : 'Your pickup pass'), el('h2', {'data-pass-code': 'true'}, p.code),
          el('span', {'data-pass-validity': 'true'}, (p.valid_now ? 'Valid at ' : 'Expired. It was valid at ') + p.point_name + ' until ' + when(p.expires_at, zone) + '.'))));
    } else if (s.status === 'at_pickup') section.append(el('p', {class: 'muted'}, 'No current pass.'));
    const rows = el('div', {class: 'people'});
    for (const g of grants) {
      const state = g.status === 'active' && !g.valid_now ? 'Expired' : GRANT[g.status];
      const row = el('div', {class: 'person', 'data-grant': g.id}, el('strong', {}, g.collector_name || g.collector_person_id), tag(state),
        el('small', {}, 'until ' + when(g.expires_at, zone)));
      if (g.status === 'active' && ui.has(TOOL.grantRevoke)) row.append(el('button', {type: 'button', onclick: () => openDialog(ui, {
        operation: TOOL.grantRevoke, title: 'Revoke this authorization?', confirmLabel: 'Revoke authorization',
        intro: (g.collector_name || g.collector_person_id) + ' will no longer be able to collect this parcel. Their pass stops working at once.',
        commit: () => ui.perform(TOOL.grantRevoke, {id: g.id})
      })}, 'Revoke'));
      if (g.status === 'active' && options?.delegation.allowed && ui.has(TOOL.grantCreate)) {
        row.append(el('button', {type: 'button', onclick: () => grantDialog(ui, s, options, g)}, 'Replace'));
      }
      rows.append(row);
    }
    if (recipient && options) {
      const d = options.delegation, can = d.allowed && ui.has(TOOL.grantPreview) && ui.has(TOOL.grantCreate) && ui.aux.collectors.length > 0;
      const note = d.allowed ? (ui.aux.collectors.length ? (can ? 'Until ' + when(d.latest_expires_at, zone) + ' at the latest.' : 'Read-only access.') : 'No saved collectors.') : WHY[d.reason] || d.reason;
      rows.append(el('div', {class: 'person', 'data-option': 'delegation', 'data-allowed': String(d.allowed)}, can
        ? el('button', {type: 'button', 'data-authorize': 'true', onclick: () => grantDialog(ui, s, options)}, 'Authorize a collector')
        : el('strong', {}, 'Authorize a collector'), el('small', {}, note)));
    }
    section.append(rows);
    ready(section);
  });
  return section;
}

function view(s, ui) {
  const recipient = s.access === 'recipient';
  const options = recipient && ui.has(TOOL.options) ? ui.call(TOOL.options, {id: s.id}).then(r => r.options) : Promise.reject(Error('Delivery options are not available.'));
  options.catch(() => {});
  // The summary fields a row uses are on the full record too, except the pickup point's ID.
  const facts = {...s, point_id: s.point?.id ?? null};
  const article = el('article', {'data-parcel': s.id, 'data-status': s.status},
    el('span', {class: 'kicker'}, recipient ? 'Tracking ' + s.tracking_number : 'Authorized pickup'),
    el('h2', {}, s.contents_label),
    hero(ui, facts), progressPanel(s),
    s.pending_change || s.deadlines.some(d => d.passed) ? el('div', {class: 'tags'}, s.pending_change ? tag('Change pending') : null, s.deadlines.some(d => d.passed) ? tag('Deadline passed') : null) : null,
    recipient ? metadata('From', s.sender_label) : null,
    recipient ? metadata('Delivery plan', planText(ui, s.plan)) : null,
    s.point ? metadata('Pickup point', s.point.name + ' — ' + s.point.address_text) : null,
    s.point ? metadata('Point status', (s.point.status === 'closed' ? 'Closed' : s.point.open_now ? 'Open now' : 'Closed at this hour') + (s.point.status_note ? ' — ' + s.point.status_note : '')) : null,
    s.point ? metadata('Opening hours', hoursText(s.point)) : null,
    s.deadlines.map(d => metadata(DEADLINE[d.kind], when(d.at, d.kind === 'pickup' && s.point ? s.point.time_zone : s.time_zone) + (d.passed ? ' — passed' : ''))),
    s.attempt ? metadata('Failed attempt', s.attempt.reason) : null,
    s.return_info ? metadata('Return', s.return_info.reason + (s.return_info.completed_at ? ' Completed ' + when(s.return_info.completed_at, s.time_zone) + '.' : '')) : null,
    s.received && receivedText(s.received) ? metadata('Received', receivedText(s.received)) : null,
    s.completed_at ? metadata('Closed', when(s.completed_at, s.time_zone)) : null);
  if (s.pending_change) article.append(pendingPanel(ui, s));
  if (recipient && !CLOSED.includes(s.status) && ui.has(TOOL.options)) article.append(optionsPanel(ui, s, options));
  if (s.status === 'at_pickup' || (recipient && ui.aux.grants.some(g => g.shipment_id === s.id))) article.append(collectionPanel(ui, s, options));
  if (s.timeline.length) {
    // Tracking history, newest day first: one heading per day, then the time and what happened.
    const days = new Map();
    for (const e of [...s.timeline].reverse()) { const key = localDay(e.at, s.time_zone); days.set(key, [...(days.get(key) || []), e]); }
    article.append(el('section', {'data-panel': 'timeline'}, el('h3', {}, 'Tracking history'), el('p', {class: 'muted'}, 'Newest first. Times are ' + zoneName(s.time_zone) + '.'),
      [...days].flatMap(([key, entries]) => [el('h3', {'data-day': key}, dayAnd(key, s)),
        ...entries.map(e => {
          const name = EVENT[e.kind] || null, same = name && e.summary.startsWith(name);
          // The event is named in bold; the carrier's own sentence follows, without repeating the name.
          return el('div', {class: 'metadata-line', 'data-event': e.kind}, el('span', {}, parts(e.at, s.time_zone).hour + ':' + parts(e.at, s.time_zone).minute),
            el('p', {}, name ? el('strong', {}, name) : null, same ? e.summary.slice(name.length) : (name ? ' — ' : '') + e.summary));
        })])));
  }
  return article;
}

// ---------- lists ----------
// The strip appears at the shared Host's own breakpoint. When the window crosses it only the
// names are swapped in place; nothing is fetched or redrawn.
const narrow = window.matchMedia('(max-width: 760px)');
narrow.addEventListener('change', () => document.querySelectorAll('.sidebar nav button').forEach((button, i) => {
  const name = button.querySelector('span:not(.nav-symbol)');
  if (name && SECTIONS[i]) name.textContent = narrow.matches ? SECTIONS[i].short : SECTIONS[i].title;
}));
async function load(ui) {
  const read = (tool, key, args = {}) => (ui.has(tool) ? ui.call(tool, args).then(r => r[key]).catch(() => []) : Promise.resolve([]));
  const [addresses, changes, grants, notices, collectors] = await Promise.all([
    read(TOOL.addresses, 'items'), read(TOOL.changes, 'items'), read(TOOL.grants, 'items'), read(TOOL.notices, 'items'), read(TOOL.collectors, 'items')]);
  // The directory is measured from the person's own first usable address, nearest first; without one it has no distances.
  const home = addresses.find(a => a.verified) || addresses[0] || null;
  const points = await read(TOOL.points, 'items', home ? {near_address_id: home.id} : {});
  return {points, addresses, changes, grants, notices, collectors, home};
}
const none = () => false;
// On a narrow screen the shared Host lays the sections out as one scrolling strip, so each
// gets a one-word name there; the heading above the list always carries the full name.
const SECTIONS = [
  {id: 'inbox', title: 'Active parcels', short: 'Active', symbol: '▤', filter: s => !CLOSED.includes(s.status)},
  {id: 'action', title: 'Needs action', short: 'To do', symbol: '!', filter: s => ['attempt_failed', 'at_pickup'].includes(s.status)},
  {id: 'waiting', title: 'Waiting for carrier', short: 'Waiting', symbol: '…', filter: s => s.has_pending_change},
  {id: 'closed', title: 'Closed', short: 'Closed', symbol: '✓', filter: s => CLOSED.includes(s.status)},
  {id: 'points', title: 'Pickup points', short: 'Points', symbol: '⌂', filter: none, count: false},
  {id: 'changes', title: 'Change requests', short: 'Requests', symbol: '⇄', filter: none, count: false},
  {id: 'collectors', title: 'Collectors', short: 'Collectors', symbol: '☺', filter: none, count: false},
  {id: 'notices', title: 'Notices', short: 'Notices', symbol: '✉', filter: none, count: false}
];
const sections = () => SECTIONS.map(s => ({...s, label: narrow.matches ? s.short : s.title}));
async function openParcel(ui, id) {
  const s = ui.records.find(x => x.id === id);
  if (!s) return;
  await ui.navigate(CLOSED.includes(s.status) ? 'closed' : 'inbox');
  await ui.select(id);
}
const linked = (ui, id, attrs, ...content) => (ui.records.some(s => s.id === id)
  ? el('button', {type: 'button', class: 'record', ...attrs, onclick: () => openParcel(ui, id).catch(ui.error)}, ...content)
  : el('div', {class: 'record', ...attrs}, ...content));
const title = value => el('span', {class: 'record-title'}, value);
const subtitle = value => el('span', {class: 'record-subtitle'}, value);

// Parcels are grouped by what is happening to them, most pressing first, as a tracking page does:
// the ones that need the person, the ones arriving today, the rest on the way, then what is over.
const GROUPS = [
  {id: 'action', title: 'Needs your attention', has: s => ['attempt_failed', 'at_pickup'].includes(s.status)},
  {id: 'today', title: 'Arriving today', has: s => s.status === 'out_for_delivery' || (s.status === 'in_transit' && s.estimated_delivery === today(s))},
  {id: 'coming', title: 'On the way', has: s => s.status === 'in_transit'},
  {id: 'returning', title: 'Going back to the sender', has: s => s.status === 'returning'},
  {id: 'done', title: 'Delivered and collected', has: s => ['delivered', 'collected'].includes(s.status)},
  {id: 'returned', title: 'Returned to the sender', has: s => s.status === 'returned'}
];
const groupOf = s => GROUPS.findIndex(g => g.has(s));
// Within a group: the nearest date first for what is still coming, the most recent first for what is over.
function byArrival(a, b) {
  const group = groupOf(a) - groupOf(b);
  if (group) return group;
  if (CLOSED.includes(a.status)) return Date.parse(b.completed_at) - Date.parse(a.completed_at) || a.id.localeCompare(b.id);
  const key = s => s.deadlines[0]?.at || (s.estimated_delivery ? s.estimated_delivery + 'T00:00:00Z' : '9999');
  return key(a).localeCompare(key(b)) || a.id.localeCompare(b.id);
}
// A row leads with the date that matters and the stage; the last update is not what people look for.
function parcelRow(ui, s) {
  const k = keyDate(ui, s);
  return ui.record(s, el('span', {class: 'thread-row'}, dateTile(k.day), el('span', {},
    el('span', {class: 'row-top'}, title(s.contents_label), tag(STATUS[s.status])),
    subtitle(s.access === 'delegate' ? 'Authorized pickup' : s.sender_label + ' · ' + s.tracking_number),
    el('span', {class: 'snippet', 'data-row-line': 'true'}, rowLine(ui, s)),
    s.has_pending_change || s.deadline_passed ? el('span', {class: 'row-bottom'}, s.has_pending_change ? tag('Change pending') : null, s.deadline_passed ? tag('Deadline passed') : null) : null)));
}
const LISTS = {
  parcels: (shown, ui) => GROUPS.flatMap(group => {
    const rows = shown.filter(s => GROUPS[groupOf(s)] === group);
    return rows.length ? [el('div', {class: 'collection-head', 'data-group': group.id}, el('h3', {}, group.title), el('span', {class: 'collection-count'}, rows.length)), ...rows.map(s => parcelRow(ui, s))] : [];
  }),
  points: (shown, ui) => [
    el('div', {class: 'collection-head', 'data-points-note': 'true'}, el('span', {class: 'snippet'}, (ui.aux.home ? 'Nearest first. Distances are straight-line from ' + ui.aux.home.label + ' (' + ui.aux.home.line1 + '). ' : '') + 'There is no map.')),
    ...ui.aux.points.filter(p => matches(p.name, p.address_text, p.kind)).map(p => el('div', {class: 'record', 'data-point': p.id}, pointCard(p)))],
  changes: (shown, ui) => [...ui.aux.changes].reverse().filter(c => matches(parcelName(ui, c.shipment_id), c.status, c.reason)).map(c => linked(ui, c.shipment_id, {'data-change-id': c.id},
    el('div', {class: 'row-top'}, title(planText(ui, c.target)), tag(c.status[0].toUpperCase() + c.status.slice(1))),
    subtitle(parcelName(ui, c.shipment_id) + ' · requested ' + when(c.created_at, carrierZone(ui))),
    c.reason ? el('span', {class: 'snippet'}, c.reason) : null)),
  collectors: (shown, ui) => [
    ...ui.aux.collectors.filter(c => matches(c.name, c.relationship)).map(c => el('div', {class: 'record', 'data-collector': c.person_id}, title(c.name || c.person_id), subtitle('Saved collector · ' + c.relationship))),
    ...[...ui.aux.grants].reverse().filter(g => matches(g.collector_name, parcelName(ui, g.shipment_id))).map(g => linked(ui, g.shipment_id, {'data-grant-id': g.id},
      el('div', {class: 'row-top'}, title((g.collector_name || g.collector_person_id) + ' — ' + parcelName(ui, g.shipment_id)), tag(g.status === 'active' && !g.valid_now ? 'Expired' : GRANT[g.status])),
      subtitle('At ' + pointName(ui, g.point_id) + ' until ' + when(g.expires_at, pointZone(ui, g.point_id)))))],
  notices: (shown, ui) => [...ui.aux.notices].reverse().filter(n => matches(n.message, NOTICE[n.type])).map(n => linked(ui, n.shipment_id, {'data-notice-id': n.id},
    el('div', {class: 'row-top'}, title(NOTICE[n.type] || n.type), el('time', {}, clock(n.at, carrierZone(ui)))),
    el('span', {class: 'snippet'}, n.message)))
};
const EMPTY = {
  points: ['No pickup points', 'No point matches this search.'], changes: ['No change requests', 'Requests you send to the carrier appear here with their decisions.'],
  collectors: ['No collectors', 'Saved collectors and the authorizations you give them appear here.'], notices: ['No notices', 'Carrier notices for your parcels appear here.'],
  parcels: ['No parcels here', 'Parcels appear when the carrier has them.']
};
function renderList(shown, ui) {
  const kind = LISTS[ui.section] ? ui.section : 'parcels';
  const rows = LISTS[kind](shown, ui);
  const count = document.querySelector('.collection-count'), heading = document.querySelector('.collection-head .section-title');
  if (count) count.textContent = rows.filter(row => row.classList.contains('record')).length;
  if (heading) heading.textContent = SECTIONS.find(s => s.id === ui.section)?.title || heading.textContent;
  // Keep the current section in view when the sections are a scrolling strip.
  document.querySelector('.sidebar nav [aria-current=page]')?.scrollIntoView({block: 'nearest', inline: 'center'});
  const wrap = el('div', {'data-list': kind});
  if (rows.some(row => row.classList.contains('record'))) wrap.append(...rows);
  else wrap.append(el('div', {class: 'empty'}, el('h3', {}, EMPTY[kind][0]), el('p', {}, searchText() ? 'Try a different search.' : EMPTY[kind][1])));
  return wrap;
}
const HINT = {
  points: 'Opening hours are local to each point. A parcel can be collected only while its point is open and before its pickup deadline.',
  changes: 'A request changes nothing until the carrier applies it. Select a request to open its parcel.',
  collectors: 'A collector can collect one parcel at its pickup point with their own pass, until the authorization ends.',
  notices: 'Notices are kept for the parcels you can currently see.'
};
const emptyView = ui => el('div', {class: 'empty'}, el('h3', {}, SECTIONS.find(s => s.id === ui.section)?.title || 'Parcels'),
  el('p', {}, HINT[ui.section] || 'Select a parcel to see its plan, deadlines and timeline.'));

mount({
  id: 'parcel-delivery-manager', title: 'Parcels', symbol: '▣', searchLabel: 'Search parcels, points and notices', initialSection: 'inbox',
  list: TOOL.list, collection: 'items', queryField: 'query', listArgs: {include_closed: true}, get: TOOL.get, item: 'shipment',
  heading: s => s.contents_label, subtitle: s => STATUS[s.status], actions: [], sort: byArrival,
  load, sections, renderList, view, emptyView
});
