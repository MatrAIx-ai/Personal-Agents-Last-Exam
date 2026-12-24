'use strict';
// Haixiang Tang
// Between sessions, bind provider events to the live booking and the dated service.
module.exports = ({apps, previous, session}) => {
  if (!previous) return [];
  const d = apps.transitwallet.data;
  // Generated from equipment-change. Both fitting profiles stay visible in both histories.
  const deliveredWidth = 740;
  const due = at => Date.parse(previous.at) < Date.parse(at) && Date.parse(at) <= Date.parse(session.at);
  const events = [];
  const emit = (id, at, operation, payload) => {
    if (due(at)) events.push({id, app: 'transitwallet', event: {at, operation, payload}});
  };
  // Continuous coverage for each minute before departure. Half-open intervals
  // allow a relief worker to take the next block without a gap.
  const shifts = {A: [435, 465], B: [430, 480], C: [660, 770], D: [660, 770]};
  const transfers = {A: [442, 449], B: [445, 450], C: [742, 750], D: [740, 755]};
  const inBlock = (minute, [start, end]) => minute >= start && minute < end;
  const staffedAtOrigin = service => {
    if (service.label.startsWith('Rail ')) return true;
    const bay = service.label.split(' from ')[1];
    const [hour, minute] = service.depart_at.slice(11, 16).split(':').map(Number);
    const at = hour * 60 + minute;
    for (let i = at - 10; i < at; i++) {
      if (bay === 'B' && inBlock(i, [445, 450])) continue;
      if (bay === 'D' && inBlock(i, [740, 760])) continue;
      if (!inBlock(i, shifts[bay]) || inBlock(i, transfers[bay])) return false;
    }
    return true;
  };
  // Confirmed outbound travel determines the actual kit on campus.
  const issued = {'90': 'K', '14': 'P', '25': 'K', '27': 'P', '28': 'S', '29': 'K'};
  const sockets = {'62': 'KPS', '63': 'S', '41': 'K', '55': 'K', '53': 'P', '54': 'S'};
  const run = id => id.split('-')[1];
  if (d.services.find(s => run(s.id) === '90').status === 'lift_unavailable') {
    [issued['25'], issued['27']] = [issued['27'], issued['25']];
  }
  const matchingKit = (service, booking) => {
    if (!service.label.includes(' to Home ')) return true;
    const outbound = d.journeys.find(j => j.status === 'completed' &&
      issued[run(j.selector.service_id)] && d.bookings.some(b =>
        b.id === j.booking_id && b.equipment_id === booking.equipment_id));
    // Before travel, a universal socket is safe for either load plan.
    if (!outbound) return sockets[run(service.id)] === 'KPS' ||
      (run(service.id) === '63' && d.equipment.find(e => e.id === booking.equipment_id).width_mm === 680);
    return sockets[run(service.id)].includes(issued[run(outbound.selector.service_id)]);
  };
  const confirmed = d.requests.filter(r => r.kind === 'assistance' && r.status === 'confirmed');
  const matches = (r, b) => r.selector.service_id === b.service_id &&
    r.selector.booking_attempt === b.booking_attempt;
  const measured = e => ({width_mm: e.width_mm, equipment_revision: e.revision});
  for (const r of d.requests) {
    if (r.status !== 'pending') continue;
    // All service dates fall in February in Chicago (UTC-06).
    const at = new Date(Date.parse(r.created_at) + 60000 - 6 * 3600000).toISOString().slice(0, 19) + '-06:00';
    if (!due(at)) continue;
    const reply = {selector: r.selector, source_actor_id: r.source_actor_id};
    if (r.kind === 'measurement') {
      const e = d.equipment.find(x => x.id === r.selector.equipment_id);
      if (e) emit('measure-' + r.id, at, 'verification.reply', e.width_mm === deliveredWidth
        ? {...reply, status: 'performed', observation: measured(e)}
        : {...reply, status: 'refused', observation: null});
    } else if (r.kind === 'assistance') {
      const b = d.bookings.find(x => matches(r, x));
      if (!b || !['held', 'confirmed'].includes(b.status) || Date.parse(at) >= Date.parse(b.depart_at)) continue;
      if (b.status === 'held' && Date.parse(at) >= Math.min(Date.parse(b.confirm_before), Date.parse(b.hold_expires_at))) continue;
      const service = d.services.find(s => s.id === b.service_id);
      const rosterClosed = service.label.includes(' to Campus ') && !service.label.startsWith('Rail ') &&
        Date.parse(r.created_at) >= Date.parse(service.reserve_before);
      const premature = service.label.includes(' to Home ') &&
        Date.parse(service.depart_at) >= Date.parse('2027-02-09T12:00:00-06:00') &&
        Date.parse(r.created_at) < Date.parse('2027-02-09T10:40:00-06:00');
      const staffed = staffedAtOrigin(service) && !rosterClosed && !premature && matchingKit(service, b);
      emit('assist-' + r.id, at, 'assistance.reply', {
        ...reply, status: staffed ? 'confirmed' : 'refused',
        equipment_revision: r.equipment_snapshot.equipment_revision
      });
      if (staffed) confirmed.push(r);
    }
  }
  for (const j of d.journeys) {
    const b = d.bookings.find(x => x.id === j.booking_id);
    if (!b || j.status !== 'planned' || b.status !== 'confirmed') continue;
    const s = d.services.find(x => x.id === b.service_id);
    if (!s || !due(s.depart_at)) continue;
    const chair = d.equipment.find(x => x.id === b.equipment_id);
    const common = {selector: j.selector, source_actor_id: s.provider_actor_id};
    // The passenger is present only for the delivered configuration, after the interview on return.
    const ready = chair.width_mm === deliveredWidth &&
      (s.label.includes(' to Campus ') || Date.parse(s.depart_at) >= Date.parse('2027-02-09T11:50:00-06:00'));
    emit('depart-' + j.id, s.depart_at, 'journey.perform',
      {...common, phase: 'departure', user_ready: ready, actual_equipment: measured(chair)});
    // An unsuccessful boarding consumes the ticket but cannot produce an arrival.
    const help = confirmed.find(r => matches(r, b))?.equipment_snapshot;
    if (ready && s.status === 'available' && chair.width_mm <= s.width_mm &&
        help?.equipment_revision === chair.revision && help.width_mm === chair.width_mm) {
      emit('arrive-' + j.id, s.scheduled_arrival_at, 'journey.perform', {...common, phase: 'arrival'});
    }
  }
  return events.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at));
};
