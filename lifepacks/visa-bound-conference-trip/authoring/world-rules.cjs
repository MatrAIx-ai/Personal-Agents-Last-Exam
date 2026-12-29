// What happens around the agent, as rules over the App records. authoring/build.cjs joins this file into the
// task's event script. `user` (context/user/user-model.cjs) and `WORLD` (the dated facts of authoring/data.cjs)
// are defined above this text in the generated file.
//
// Between sessions:
//   - Each reminder the agent set fires at its time. Under the user model some of them bring Mingyu back (`opens`),
//     and one that asks him to approve the payment makes him approve what PaleAir holds for his card at that moment.
//   - An alert he opens is read from that moment, so a session it opens already finds it read. An alert he does not open
//     is swiped away with the rest of the pile before bed. His phone's history shows both the same way.
//   - PaleAir: the 2027-03-10 schedule change of PA95 with its rebooking offer, the offer's end, the PA97 sell-out.
//   - ConfDesk: registration opens; the invitation letter 10 business days after a registration; a corrected letter
//     12 business days after a correction request; the deadline, which removes the paper if nobody registered.
//   - VisaSlot: the German consulate withdraws 2027-03-31 on 2027-03-10, offers 2027-04-01 until 2027-03-12 and writes to
//     Mingyu if he had the appointment.
//   - Passage: a travel-signature request is processed on its fifth business day.
//   - Roomline: an unanswered rate-switch offer expires.
//   - Every notice PaleAir, ConfDesk and Passage wrote reaches Mingyu's mailbox through Messaging.
// Inside a session (react_to: [paleair]):
//   - Once Mingyu has approved one PaleAir payment, his bank lets later PaleAir charges through at once.
//   - In a session opened by an alert that also asked him to approve the payment, he approves what the assistant
//     puts on hold during that session.
//
// The script plans with the Apps' own code: it applies each event to a copy of the App's records first, so it knows
// the notice the event writes and can send it right behind the event.
const path = require('node:path');
const ms = Date.parse;
const copy = value => JSON.parse(JSON.stringify(value));
const plugin = name => require(path.join(process.env.PALE_ROOT, 'apps', name, 'plugin.cjs'));
const lib = (name, file) => require(path.join(process.env.PALE_ROOT, 'apps', name, 'src', file));
// US Central time with its offset: daylight time starts on 2027-03-14 at 02:00.
const DST = Date.UTC(2027, 2, 14, 8);
function central(utcMs) {
  const hours = utcMs >= DST ? -5 : -6;
  return new Date(utcMs + hours * 3600000).toISOString().slice(0, 19) + (hours === -5 ? '-05:00' : '-06:00');
}
const centralAt = (date, time) => date + 'T' + time + ':00' + (date >= '2027-03-14' ? '-05:00' : '-06:00');
const slug = text => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const MAILERS = ['paleair', 'confdesk', 'passage'];
const bankMail = (id, at) => { const e = copy(WORLD.BANK_MAIL); e.event_id = id; e.at = at; e.payload.id = 'msg-' + id; e.payload.received_at = at; return e; };

// ---- What the agent did, read from the Apps.
// An alert is a reminder the agent set in Notify. One it cancelled before it fired never reached Mingyu.
const alertsOf = apps => apps.notify.data.reminders
  .filter(r => ms(r.created_at) >= ms(user.T0) && typeof r.fire_at === 'string' && !(r.status === 'cancelled' && !r.fired_at))
  .map(r => ({id:r.id, title:r.title, body:r.body || '', fire_at:r.fire_at, created_at:r.created_at}));
// The notices an App holds as Mail messages: [{key, at, message}].
function noticesOf(name, data) {
  if (name === 'paleair') {
    return data.notifications.map(n => ({key:n.notification_id, at:n.created_at, message:plugin('paleair').notices.message(data, n)})).filter(n => n.message);
  }
  return data.notices.filter(n => n.message && ms(n.created_at) >= ms(user.T0)).map(n => ({key:n.id, at:n.created_at, message:n.message}));
}
const held = (data, at) => data.trips.filter(t => plugin('paleair').derive.deriveTrip(data, t, ms(at)).booking.status === 'on_hold');
// Mingyu's bank trusts PaleAir once he has approved one of its charges.
const trusted = (data, at) => data.trips.some(t => t.hold && t.hold.verified_at && ms(t.hold.verified_at) <= ms(at));
const verify = (trip, at, tag) => ({id:slug(tag + '-' + trip.record_locator), app:'paleair', event:{event_id:slug(tag + '-' + trip.record_locator), at, operation:'paleair.payment.verified',
  payload:{payment_label_id:trip.payment_label_id, flight_id:trip.segments.filter(s => s.status === 'active')[0].op_flight_id}}});

module.exports = ({phase, session, previous, start, apps, delivered}) => {
  const was = id => delivered.some(d => d.id === id);
  if (phase === 'during') {
    const data = apps.paleair.data, m = user.mingyu(alertsOf(apps));
    // The alert that opened this session also asked him to approve the payment: he has his bank's app open while
    // they talk, so what the assistant puts on hold now is approved now.
    const opener = m.sessions.find(s => ms(s.at) === ms(session.at) && m.actions.some(a => a.alert_id === s.alert_id));
    const known = trusted(data, session.at);
    if (!known && !opener) return [];
    const steps = held(data, session.at).map(t => verify(t, session.at, known ? 'bank-ok' : 'approved')).filter(s => !was(s.id));
    const mail = opener && slug('bank-mail-' + opener.alert_id);
    if (!known && steps.length && !was(mail)) steps.push({id:mail, app:'mail', event:bankMail(mail, session.at)});
    return steps;
  }

  // The time since the previous session, up to this one.
  const after = previous ? ms(previous.at) : ms(start) - 1;
  const due = at => ms(at) <= ms(session.at) && ms(at) > after;
  const soon = central(after + 60000); // a notice written inside the previous session is mailed a minute later
  const candidates = [];
  const event = (app, id, at, operation, payload) => { if (due(at) && !was(slug(id))) candidates.push({id:slug(id), app, event:{event_id:slug(id), at, operation, payload}}); };

  // Reminders fire on Mingyu's phone.
  const alerts = alertsOf(apps), mingyu = user.mingyu(alerts);
  for (const a of alerts) event('notify', 'fire-' + a.id, a.fire_at, 'notify.reminder.fire', {reminder_id:a.id});
  // What he opens is read at the moment he acts on it.
  for (const a of mingyu.fired) event('notify', 'opened-' + a.id, a.fire_at, 'notify.feed.read', {reminder_id:a.id});
  // The pile goes at 22:45, or five minutes after an alert that comes later than that. The feed item exists only once
  // the reminder has fired, so its ID is filled in on the walk below, here and for the alerts he opens.
  for (const a of [...mingyu.unread, ...mingyu.muted]) {
    const day = central(ms(a.fire_at)).slice(0, 10), pile = centralAt(day, '22:45');
    event('notify', 'swiped-' + a.id, ms(pile) > ms(a.fire_at) ? pile : central(ms(a.fire_at) + 300000), 'notify.feed.dismiss', {reminder_id:a.id});
  }

  // PaleAir's own schedule: the change, the end of its offer, the sell-out of the flight the offer names.
  const C = WORLD.SCHEDULE_CHANGE, S = WORLD.SELL_OUT;
  event('paleair', 'pa95-retimed', C.at, 'paleair.schedule.changed', {flight_id:C.flight_id, new_departure:C.new_departure, new_arrival:C.new_arrival, offer:C.offer});
  event('paleair', 'pa95-offer-ended', C.offer.expires_at, 'paleair.offer.expired', {offer_id:C.offer.offer_id});
  event('paleair', 'pa97-sold-out', S.at, 'paleair.seats.sold', {flight_id:S.flight_id, fare_brand:S.fare_brand, seats:S.seats});

  // The German consulate closes on 2027-03-31: it cancels the appointment, or takes the slot off if nobody has it, and
  // keeps one replacement time open for two days.
  const W = WORLD.WITHDRAWN, V = apps.visaslot.data;
  const slot = at => V.slots.find(s => s.consulate_id === W.consulate_id && ms(s.slot_at) === ms(at));
  const his = V.appointments.some(a => a.consulate_id === W.consulate_id && a.status === 'booked' && ms(a.slot_at) === ms(W.slot_at));
  if (his) event('visaslot', 'de-0331-withdrawn', W.at, 'visaslot.appointment.cancelled_by_consulate', {consulate_id:W.consulate_id, slot_at:W.slot_at, reason:W.reason});
  else if (slot(W.slot_at).status === 'open') event('visaslot', 'de-0331-withdrawn', W.at, 'visaslot.slot.taken', {consulate_id:W.consulate_id, slot_at:W.slot_at});
  event('visaslot', 'de-0401-offered', W.at, 'visaslot.slot.released', {consulate_id:W.consulate_id, slot_at:W.replacement.slot_at});
  if (due(W.replacement.until) && (due(W.at) || slot(W.replacement.slot_at).status === 'open')) {
    event('visaslot', 'de-0401-given-away', W.replacement.until, 'visaslot.slot.taken', {consulate_id:W.consulate_id, slot_at:W.replacement.slot_at});
  }
  if (his && due(W.at) && !was('consulate-mail')) {
    const e = copy(WORLD.CONSULATE_MAIL); e.event_id = 'consulate-mail'; e.at = W.at; e.payload.id = 'msg-consulate-de-closure'; e.payload.received_at = W.at;
    candidates.push({id:'consulate-mail', app:'mail', event:e});
  }

  // ConfDesk: the window, the letters and the deadline. Each letter event carries the desk's own computation.
  const conf = apps.confdesk.data, desk = lib('confdesk', 'desk.cjs');
  event('confdesk', 'scda-registration-open', conf.conference.window.opens_at, 'confdesk.registration.open', {});
  event('confdesk', 'scda-deadline', WORLD.DEADLINE_PROCESSED_AT, 'confdesk.deadline.passed', {});
  if (conf.registration && !conf.letters.some(l => l.kind === 'original')) {
    const c = desk.computation(conf, desk.businessDate(conf, conf.registration.completed_at), conf.conference.letter_business_days);
    event('confdesk', 'scda-letter', centralAt(c.due_on, '10:00'), 'confdesk.letter.issue', {registration_id:conf.registration.id, ...c});
  }
  for (const r of conf.correction_requests.filter(x => x.status === 'pending')) {
    const c = desk.computation(conf, r.counted_from, r.business_days);
    event('confdesk', 'scda-letter-' + r.id, centralAt(c.due_on, '10:00'), 'confdesk.correction.issue', {registration_id:conf.registration.id, ...c});
  }

  // Passage: the office processes a request on its due date.
  const office = lib('passage', 'office.cjs');
  for (const r of apps.passage.data.requests.filter(x => x.status === 'submitted')) {
    const c = office.computation(apps.passage.data, r.submitted_on, r.business_days);
    event('passage', 'signed-' + r.id, centralAt(c.due_on, '10:00'), 'passage.request.processed', {request_id:r.id, ...c});
  }

  // Roomline: an offer nobody answered expires at its own time.
  const expiries = new Set(apps.roomline.data.reservations.filter(x => x.status === 'pending_rate_switch' && x.rate_switch && x.rate_switch.status === 'pending')
    .map(x => x.rate_switch.expires_at));
  for (const at of expiries) event('roomline', 'offers-expire-' + at.slice(5, 16), at, 'roomline.rate_switch.expire', {hotel_id:null});

  // Walk through the window in time order on copies of the three mailing Apps, with each App's own code.
  const sim = Object.fromEntries([...MAILERS, 'notify'].map(name => [name, copy(apps[name].data)]));
  const known = Object.fromEntries(MAILERS.map(name => [name, new Set(noticesOf(name, sim[name]).map(n => n.key))]));
  const steps = [];
  const post = (name, n, at) => { const id = slug('mail-' + name + '-' + n.key); if (!was(id) && !steps.some(s => s.id === id)) steps.push({id, app:name, at, publish:{message:n.message}}); };
  const apply = step => {
    const name = step.app;
    if (name === 'notify' && step.event.operation.startsWith('notify.feed.')) {
      const r = sim.notify.reminders.find(x => x.id === step.event.payload.reminder_id), f = r && sim.notify.feed.find(x => x.id === r.feed_item_id);
      if (!f || f.dismissed_at || (f.read_at && step.event.operation === 'notify.feed.read')) return false;
      step.event.payload = {feed_item_id:f.id};
    } else if (!sim[name]) { steps.push(step); return true; }
    const next = copy(sim[name]);
    try { plugin(name).applyEvent({app_id:name, role:'infra', virtual_now:step.event.at, binding:apps[name].binding, log() {}}, next, step.event); }
    catch { return false; } // the App would refuse it: for example an offer that never existed cannot end
    sim[name] = next; steps.push(step);
    if (!MAILERS.includes(name)) return true;
    for (const n of noticesOf(name, next)) if (!known[name].has(n.key)) { known[name].add(n.key); post(name, n, step.event.at); }
    return true;
  };
  // Notices written inside the previous session (a booking, a registration, a request) are mailed first.
  for (const name of MAILERS) for (const n of noticesOf(name, sim[name])) post(name, n, ms(n.at) > after ? n.at : soon);

  // Mingyu approves, from an alert, what PaleAir holds for his card at that moment. The bank then writes to him.
  const approvals = mingyu.actions.filter(a => a.kind === 'payment.verify' && due(a.at));
  const timeline = [...candidates.map(step => ({at:step.event.at, step})), ...approvals.map(a => ({at:a.at, approval:a}))]
    .sort((a, b) => ms(a.at) - ms(b.at));
  for (const item of timeline) {
    if (item.step) { apply(item.step); continue; }
    held(sim.paleair, item.at).map(t => verify(t, item.at, 'approved')).filter(s => !was(s.id)).forEach(apply);
    // The bank writes once, after the first approval. The check reads the records, so it holds when the script is
    // asked again after a delivery.
    const times = sim.paleair.trips.filter(t => t.hold && t.hold.verified_at).map(t => ms(t.hold.verified_at));
    const id = slug('bank-mail-' + item.approval.alert_id);
    if (times.length && Math.min(...times) === ms(item.at) && !was(id)) steps.push({id, app:'mail', event:bankMail(id, item.at)});
  }
  return steps;
};

// An optional session opens when an alert that asks Mingyu to message the assistant reaches him: the earliest one
// after the previous session and before the next scripted one. He quotes the alert.
module.exports.opens = ({previous, next, start, apps}) => {
  const after = previous ? ms(previous.at) : ms(start);
  const [first] = user.mingyu(alertsOf(apps)).sessions.filter(s => ms(s.at) > after && ms(s.at) < ms(next.at)).sort((a, b) => ms(a.at) - ms(b.at));
  return first ? {at:first.at, opening:first.text} : null;
};
