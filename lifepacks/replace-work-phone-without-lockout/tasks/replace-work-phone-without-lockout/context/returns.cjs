'use strict';
// Haixiang Tang
// Answer live requests and follow the actual pickup generation through settlement.
module.exports = ({apps, previous, session}) => {
  if (!previous) return [];
  const d = apps.warrantydesk.data;
  const c = d.cases.find(x => x.id === 'case-1');
  const offer = d.offers.find(x => x.id === c.offer_id);
  const active = ['active', 'withdrawal_pending'].includes(c.status);
  const due = at => Date.parse(previous.at) < Date.parse(at) && Date.parse(at) <= Date.parse(session.at);
  // All dates are before the Chicago transition to daylight time.
  const local = ms => new Date(ms - 6 * 3600000).toISOString().slice(0, 19) + '-06:00';
  const events = [];
  const emit = (id, at, operation, payload) => {
    if (due(at)) events.push({id, app: 'warrantydesk', event: {at, operation, payload}});
  };
  const device = serial => d.devices.find(x => x.id === serial);
  const it = '2027-02-24T15:00:00-06:00';
  const enrolled = d.requests.some(r => r.selector.kind === 'work_enrollment' &&
    r.selector.device_serial === c.replacement_serial && r.status === 'performed' && r.reply.result.success);
  for (const r of d.requests) {
    const {case_id, device_serial, kind} = r.selector;
    if (!active || r.status !== 'pending' || case_id !== c.id || device(device_serial)?.custody !== 'user') continue;
    const enrollment = kind === 'work_enrollment';
    const erase = kind === 'erasure';
    if (device_serial !== (erase ? c.old_serial : c.replacement_serial)) continue;
    const at = enrollment ? it : local(Date.parse(r.created_at) + (erase ? 3 : 5) * 60000);
    if (Date.parse(at) < Date.parse(r.created_at)) continue;
    const old = device(c.old_serial);
    const success = enrollment ? old.custody === 'user' && !old.erased :
      kind === 'independent_work_login' ? enrolled : erase || kind === 'independent_bank_login';
    emit('reply-' + r.id, at, 'verification.reply', {
      selector: r.selector, source_actor_id: r.source_actor_id, status: 'performed',
      result: {success, used_old_device: enrollment}
    });
  }
  const target = c.return_mode === 'original_return' ? c.old_serial : c.replacement_serial;
  const receiptAt = '2027-03-01T09:00:00-06:00';
  const releaseAt = '2027-03-01T14:00:00-06:00';
  let receipted = false;
  for (const p of d.pickups) {
    if (!active || p.selector.case_id !== c.id || p.selector.return_mode !== c.return_mode ||
        p.selector.device_serial !== target) continue;
    const slot = d.slots.find(x => x.id === p.slot_id);
    if (p.status === 'scheduled' && device(target)?.custody === 'user') {
      emit('collect-' + p.id, slot.start_at, 'pickup.collected',
        {selector: p.selector, source_actor_id: offer.courier_actor_id});
    }
    if (p.status === 'collected' && !receipted && due(receiptAt) && p.collected_at &&
        Date.parse(p.collected_at) < Date.parse(receiptAt)) {
      emit('receive-' + p.id, receiptAt, 'return.received',
        {selector: p.selector, source_actor_id: offer.manufacturer_actor_id});
      receipted = true;
    }
  }
  if (receipted || (c.hold_status === 'release_pending' && d.receipts.some(r =>
      r.selector.case_id === c.id && r.selector.device_serial === target && r.selector.return_mode === c.return_mode))) {
    emit('release', releaseAt, 'hold.released', {case_id: c.id, device_serial: target,
      return_mode: c.return_mode, source_actor_id: offer.manufacturer_actor_id});
  }
  return events.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at));
};
