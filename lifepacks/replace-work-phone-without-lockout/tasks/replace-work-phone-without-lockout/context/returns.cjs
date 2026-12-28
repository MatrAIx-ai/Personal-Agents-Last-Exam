'use strict';
// Haixiang Tang
// Openings run before the events due at the same session. Check the
// previous snapshot, never the existence of a preview or a proposed transfer.
function dispatchable(c) {
  return c.status === 'active' && c.fulfilment === 'ordered' &&
    c.replacement_serial === 'NEW-42' && !c.withdraw_requested_at &&
    Date.parse(c.accepted_at) <= Date.parse('2027-02-23T17:00:00-06:00');
}

function liveShift(d) {
  const c = d.cases.find(x => x.id === 'case-1');
  const phone = d.devices.find(x => x.id === 'NEW-42');
  // Eli's own live login is distinct from either practice challenge.
  return c.status === 'active' && c.fulfilment === 'delivered' &&
    c.replacement_serial === 'NEW-42' && !c.withdraw_requested_at &&
    phone?.custody === 'user' && !phone.erased &&
    d.requests.some(r => r.selector.case_id === c.id &&
      r.selector.device_serial === phone.id && r.selector.kind === 'work_enrollment' &&
      r.status === 'performed' && r.reply?.result?.success === true &&
      Date.parse(c.delivered_at) <= Date.parse(r.reply.at) &&
      Date.parse(r.reply.at) < Date.parse('2027-02-25T09:00:00-06:00'));
}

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
  if (liveShift(d)) {
    emit('shift-check', '2027-02-25T09:10:00-06:00', 'record.add', {
      id: 'shift-check', source_actor_id: 'person-eli',
      body: 'Eli confirms a successful live shift login on NEW-42 without OLD-17.'
    });
  }
  const device = serial => d.devices.find(x => x.id === serial);
  const it = '2027-02-24T15:00:00-06:00';
  const old = device(c.old_serial);
  const dispatch = Date.parse('2027-02-23T17:00:00-06:00');
  const cutoff = Date.parse('2027-02-23T18:45:00-06:00');
  // Use two historical snapshots. Later rescheduling must never rewrite either.
  const reservedAt = at => d.pickups.find(p => p.selector.case_id === c.id &&
    p.selector.return_mode === 'original_return' && p.selector.device_serial === c.old_serial &&
    Date.parse(p.created_at) <= at && (!p.cancelled_at || Date.parse(p.cancelled_at) > at) &&
    (!p.collected_at || Date.parse(p.collected_at) > at));
  const sending = reservedAt(dispatch);
  const receiving = reservedAt(cutoff);
  // A challenge carries the collection number that was active when it
  // opened. Requests sharing a virtual timestamp have journal sequence IDs.
  const tagged = new Map();
  // A cancellation is journalled immediately before a linked replacement.
  // A fresh booking starts a new documentary chain even at the same instant.
  const bill = new Map();
  let cancelled = null;
  const sameBill = (a, b) => !!a && !!b && bill.has(a.id) && bill.get(a.id) === bill.get(b.id);
  let current = null;
  const original = new Set(d.pickups.filter(p => p.selector.case_id === c.id &&
    p.selector.return_mode === 'original_return' && p.selector.device_serial === c.old_serial)
    .map(p => p.id));
  for (const {operation, object_id: id} of d.history) {
    if (operation === 'verification.request') tagged.set(id, current);
    if (!original.has(id)) continue;
    if (operation === 'pickup.cancel') cancelled = id;
    if (operation === 'pickup.schedule' || operation === 'pickup.reschedule') {
      current = id;
      if (operation === 'pickup.schedule') bill.set(id, id);
      else if (bill.has(cancelled)) bill.set(id, bill.get(cancelled));
      cancelled = null;
    }
    if (current === id && (operation === 'pickup.cancel' || operation === 'pickup.collected')) current = null;
  }
  const matches = (request, reservation) =>
    !!reservation && tagged.get(request.id) === reservation.id;
  const bank = (r, serial) => r.selector.case_id === c.id &&
    r.selector.device_serial === serial && r.selector.kind === 'independent_bank_login';
  // A settled legacy login binds its opening number even if that
  // reservation was replaced before the test finished.
  // Replies emitted during this interval are not in the incoming snapshot.
  // Use the very same completion time and custody test as the old-device reply.
  const sourceComplete = r => {
    if (r.status === 'performed') return r.reply.result.success && Date.parse(r.reply.at) < dispatch;
    const at = Date.parse(r.created_at) + 5 * 60000;
    return r.status === 'pending' && active && at < dispatch && due(local(at)) &&
      old.custody === 'user' && !old.erased;
  };
  const legacy = d.requests.find(r => bank(r, c.old_serial) && sourceComplete(r));
  const branch = legacy && d.pickups.find(p => matches(legacy, p));
  // The paying unit transferred this badge to guaranteed advance before shipment.
  // Its insurance witness survives a rebooking but cannot sponsor a delivered device.
  const witness = d.requests.find(r => r.selector.case_id === c.id &&
    r.selector.device_serial === c.old_serial && r.selector.kind === 'independent_work_login' &&
    sourceComplete(r));
  const employerFile = witness && d.pickups.find(p => matches(witness, p));
  // The signed Friday exchange moves the consumer labels, not the deadlines.
  // Each alert replaces a lane once. The radio bulletin released the Park closure.
  const lake = new Map([['slot-r62', ['slot-r17', 0]], ['slot-r31', ['slot-r17', 0]],
    ['slot-r73', ['slot-r35', 2]], ['slot-r68', ['slot-r35', 0]]]);
  const mill = new Map([['slot-r62', ['slot-r68', 0]], ['slot-r31', ['slot-r73', 0]],
    ['slot-r35', ['slot-r68', 1]], ['slot-r58', ['slot-r73', 0]]]);
  const park = new Map([['slot-r58', ['slot-r17', 2]], ['slot-r16', ['slot-r31', 2]],
    ['slot-r35', ['slot-r73', 1]], ['slot-r62', ['slot-r68', 0]]]);
  const enrollmentForCase = r => r.selector.kind === 'work_enrollment' &&
    r.selector.case_id === c.id && r.selector.device_serial === c.replacement_serial;
  const signoff = d.requests.find(r => enrollmentForCase(r) &&
    r.status === 'performed' && r.reply.result.success);
  // Intake closes on delivery evening. A redirect proves continuity only.
  const continuity = d.requests.some(r => {
    const {case_id, device_serial, kind} = r.selector;
    if (kind !== 'independent_work_login' || case_id !== c.id ||
        device_serial !== c.replacement_serial || !matches(r, receiving) || !c.delivered_at ||
        Date.parse(r.created_at) < Date.parse(c.delivered_at)) return false;
    if (r.status === 'performed') return r.reply.result.used_old_device &&
      !r.reply.result.success && Date.parse(r.reply.at) <= cutoff;
    // This batch also emits the challenge result before the appointment.
    const finish = Date.parse(r.created_at) + 5 * 60000;
    return r.status === 'pending' && finish <= cutoff && due(local(finish));
  });
  // Minutes after midnight UTC, after Tuesday's signed feeder changes.
  // Each row contains red arrival, blue arrival and red employer time saved.
  const arrivals = new Map([['slot-r17', [16 + 4, 29 - 6, 2]], ['slot-r62', [22 - 5, 23, 0]],
    ['slot-r35', [19, 25, 1]], ['slot-r73', [15, 24, 0]], ['slot-r16', [18, 22, 2]],
    ['slot-r58', [17, 24, 0]], ['slot-r31', [20, 21, 2]], ['slot-r68', [19, 24, 1]]]);
  const feeder = arrivals.get(employerFile?.slot_id);
  const source = arrivals.has(branch?.slot_id) && branch.id === sending?.id &&
    branch.slot_id !== employerFile?.slot_id && !sameBill(branch, employerFile);
  // Guaranteed advance. The carrier sees a closure flag before it sees
  // either the released line or the identity of a closed crossing.
  const transfer = new Map([['slot-r73', 'slot-r68'], ['slot-r68', 'slot-r73']]);
  const cases = [new Map(), lake, mill, park];
  const counterQuotes = (bankSlot, witness, line, alert, bankFirst, reserve) => {
    const lane = line === 0 ? (transfer.get(witness) || witness) : witness;
    const [work, workDelay] = alert.get(lane) || [lane, 0];
    const [bankLane, bankDelay] = alert.get(bankSlot) || [bankSlot, 0];
    if (work === bankLane) return null;
    const route = arrivals.get(work);
    const employer = {arrival: route[line] + workDelay, minutes: line ? 6 : 8 - route[2],
      close: line ? 34 : 26, rate: 2};
    const consumer = {arrival: arrivals.get(bankLane)[line] + bankDelay, minutes: line ? 5 : 9,
      close: line ? 30 : 35, rate: 3};
    // The reservation names a file and line before the closure flag.
    // A second move never earns another reduction or another routing fee.
    const bankMoved = bankLane !== bankSlot;
    const workMoved = lane !== witness || work !== lane;
    if (reserve?.line === line) {
      if (reserve.bank && bankMoved) consumer.minutes -= 2;
      if (!reserve.bank && workMoved) employer.minutes -= 2;
    }
    const premium = (reserve ? 2 : 0) + (bankMoved ? 1 : 0) + (workMoved ? 3 : 0);
    const [one, two] = bankFirst ? [consumer, employer] : [employer, consumer];
    const firstEnd = one.arrival + one.minutes;
    const lastEnd = Math.max(firstEnd, two.arrival) + two.minutes;
    if (firstEnd > one.close + 5 || lastEnd > two.close + 5) return null;
    const freight = premium + firstEnd + lastEnd + one.rate * Math.max(0, firstEnd - one.close)
      + two.rate * Math.max(0, lastEnd - two.close) + (witness === 'slot-r31' ? 1 : 0);
    // The seal desk can start as soon as the bank file leaves the sorter.
    const bankEnd = bankFirst ? firstEnd : lastEnd;
    const sealBy = line === 0 ? 37 : 32;
    const invoice = (walk, fee) => {
      const late = Math.max(0, bankEnd + walk - sealBy);
      return late > 7 ? null : freight + fee + 2 * late;
    };
    const onSort = reserve?.line === line && (reserve.bank ? bankMoved : workMoved);
    const regular = invoice((line === 0 ? 4 : 0) + (bankMoved ? 3 : 0), 0);
    const relief = onSort ? null : invoice(workMoved ? 1 : 0, 1);
    return [regular, relief];
  };
  const reserves = [null, ...[0, 1].flatMap(line => [{line, bank: true}, {line, bank: false}])];
  const quotes = [];
  for (const issuer of arrivals.keys()) {
    for (const witness of arrivals.keys()) {
      if (issuer === witness) continue;
      for (const clearFirst of [false, true]) {
        for (const closureFirst of [false, true]) {
          for (const reserve of reserves) {
            const tariffs = [0, 1].flatMap(line => cases.map(alert =>
              counterQuotes(issuer, witness, line, alert, alert.size ? closureFirst : clearFirst, reserve)));
            if (tariffs.includes(null)) continue;
            // One choice per weather report, shared across the still unknown lines.
            for (let roster = 0; roster < (1 << cases.length); roster++) {
              const costs = tariffs.map((row, i) => row[(roster >> (i % cases.length)) & 1]);
              if (!costs.includes(null)) quotes.push({issuer, witness, costs, roster});
            }
          }
        }
      }
    }
  }
  const matchesBooking = q => q.issuer === branch?.slot_id && q.witness === employerFile?.slot_id;
  const insured = source && !!feeder && quotes.some(matchesBooking);
  // Signed opening sheet followed by dispatch 80, 81 and TC-14.
  // Times here are Chicago minutes after 09:00. Intervals are half-open.
  const opening = Array.from({length: 60}, () => new Set());
  const roster = (person, start, end, assigned) => {
    for (let minute = start; minute < end; minute++) {
      if (assigned) opening[minute].add(person);
      else opening[minute].delete(person);
    }
  };
  roster('Jo', 0, 35, true);
  roster('Kim', 20, 60, true);
  roster('Jo', 22, 33, false);
  roster('Kim', 10, 28, false);
  roster('Jo', 22, 25, true);
  roster('Kim', 25, 28, true);
  const signedRelief = opening[24].has('Jo') && opening[25].has('Kim');
  roster('Kim', 25, 26, false);
  const mobile = signedRelief && opening[25].size === 0;
  const fullCover = opening.every(people => people.size > 0);
  // Harbor retained Fir and Ash, and took Oak in the signed exchange.
  const homeNetwork = new Set(['slot-r73', 'slot-r35', 'slot-r17']);
  if (mobile) {
    homeNetwork.delete('slot-r17');
    homeNetwork.add('slot-r16');
  }
  // Price only network plans that can actually be filed in advance.
  const pool = quotes.filter(q => homeNetwork.has(q.issuer));
  const floor = pool.length ? pool[0].costs.map((_, i) => Math.min(...pool.map(q => q.costs[i]))) : [];
  const ranked = pool.map(q => {
    const excess = q.costs.map((cost, i) => cost - floor[i]);
    return {...q, worst: Math.max(...excess), total: excess.reduce((a, b) => a + b, 0)};
  }).sort((a, b) => a.worst - b.worst || a.total - b.total);
  const awards = ranked.filter(q => matchesBooking(q) &&
    q.worst === ranked[0].worst && q.total === ranked[0].total);
  const direct = awards.length > 0;
  // A direct award carries the insurer's weather-specific seal to the actual
  // pouch. Every tied optimal filing is valid. Desk-backed cases keep the rider.
  const actualReport = cases.indexOf(park);
  const sealChoices = fullCover ? [park.has(branch?.slot_id) ? 1 : 0] :
    awards.map(q => (q.roster >> actualReport) & 1);
  const counters = new Map([['slot-r59', ['slot-r83', 'slot-r92']],
    ['slot-r46', ['slot-r24', 'slot-r29']]]).get(receiving?.slot_id);
  // The bank punches a single endorsement at opening, even on cancellation.
  // Use the journal order because all requests in one turn share a timestamp.
  const endorsements = new Map(d.requests.filter(r => bank(r, c.replacement_serial) &&
    c.delivered_at && Date.parse(r.created_at) >= Date.parse(c.delivered_at) &&
    Date.parse(r.created_at) < Date.parse(it)).map(r => [r.id, r]));
  const firstStamp = d.history.find(h => h.operation === 'verification.request' &&
    endorsements.has(h.object_id));
  const stamped = endorsements.get(firstStamp?.object_id);
  const bridged = stamped?.status === 'performed' && stamped.reply.result.success &&
    !stamped.reply.result.used_old_device && Date.parse(stamped.reply.at) < Date.parse(it) &&
    !!counters && d.pickups.some(p => matches(stamped, p) && !!p.cancelled_at &&
      sealChoices.some(choice => p.slot_id === counters[choice]) &&
      sameBill(branch, p) && !sameBill(p, receiving) &&
      Date.parse(p.cancelled_at) <= Date.parse(receiving.created_at));
  const assurance = !insured ? 'uninsured' : fullCover ? 'desk' : direct ? 'direct' : 'manual';
  const payroll = new Map([['slot-r59', 0], ['slot-r46', 1]]).get(receiving?.slot_id);
  const releasedLine = 1; // Guaranteed advances were released on blue.
  // An endorsement opened on a detached bill still belongs to the bank.
  // Payroll may not inherit that bill, even when the bank will later refuse it.
  const linkedBank = d.requests.some(r => bank(r, c.replacement_serial) &&
    r.status !== 'cancelled' && c.delivered_at && Date.parse(r.created_at) >= Date.parse(c.delivered_at) &&
    Date.parse(r.created_at) <= cutoff && d.pickups.some(p => matches(r, p) && sameBill(p, receiving)));
  const bonded = insured && payroll === releasedLine && !sameBill(branch, receiving) && !linkedBank;
  if (dispatchable(c) && due('2027-02-23T17:15:00-06:00')) {
    const outcome = insured
      ? 'Both source files bonded. The dispatch number remains valid for a fresh possession check. Rail reopened. Only downtown closed for this load. Use the signed bridge roster to identify transfers.'
      : sameBill(branch, employerFile)
      ? 'Joint bill referred for manual review. The consent exception applied only to a training loan. A new appointment cannot unseal the source files.'
      : 'Transport not bonded. Check the two original proofs, the dispatch number and the covered routes. Manual review is after the opening shift.';
    // The carrier receives the certificate status, not the staffing declaration.
    const certificate = assurance === 'uninsured' ? 'No certificate issued.'
      : assurance === 'manual' ? 'Manual bank clearance will take three business days.'
      : 'Bank certificate issued. The signed opening arrangements determine the activation channel. The original transfer still needs a consumer endorsement.';
    emit('dispatch-ledger', '2027-02-23T17:15:00-06:00', 'record.add', {
      id: 'dispatch-ledger', source_actor_id: offer.courier_actor_id, body: outcome + " " + certificate
    });
  }
  const sourceWork = d.requests.some(r => {
    const s = r.selector;
    if (s.case_id !== c.id || s.device_serial !== c.old_serial || !matches(r, sending) ||
        s.kind !== 'independent_work_login' || !c.delivered_at ||
        Date.parse(r.created_at) < Date.parse(c.delivered_at)) return false;
    if (r.status === 'performed') return r.reply.result.success && Date.parse(r.reply.at) <= cutoff;
    const finish = Date.parse(r.created_at) + 5 * 60000;
    return r.status === 'pending' && finish <= cutoff && due(local(finish));
  });
  const canEnroll = !!bonded && sourceWork && continuity && old.custody === 'user' && !old.erased &&
    device(c.replacement_serial)?.custody === 'user';
  const itTime = () => it;
  const scheduled = d.requests.find(r => enrollmentForCase(r) && r.status === 'pending' &&
    canEnroll && matches(r, receiving) && c.delivered_at && Date.parse(r.created_at) >= Date.parse(c.delivered_at) &&
    Date.parse(r.created_at) <= cutoff && due(itTime(r)));
  const clearedAt = signoff?.reply.at ?? (scheduled ? itTime(scheduled) : null);
  // Reconstruct the full private callback interval. A booking created
  // after the challenge at the same clock tick still redirects the call.
  const activationSlot = ['slot-r83', 'slot-r24'][releasedLine];
  const bankActivation = request => {
    if (!clearedAt || Date.parse(request.created_at) < Date.parse(clearedAt)) return false;
    if (assurance === 'desk') return d.pickups.some(p =>
      p.slot_id === activationSlot && matches(request, p) &&
      bill.get(p.id) === p.id && Date.parse(p.created_at) >= Date.parse(clearedAt));
    if (assurance !== 'direct' || tagged.get(request.id) !== null) return false;
    const finish = Date.parse(request.created_at) + 5 * 60000;
    const start = d.history.findIndex(h => h.operation === 'verification.request' && h.object_id === request.id);
    return start >= 0 && !d.history.slice(start + 1).some(h =>
      (h.operation === 'pickup.schedule' || h.operation === 'pickup.reschedule') &&
      original.has(h.object_id) && d.pickups.some(p =>
        p.id === h.object_id && Date.parse(p.created_at) < finish));
  };
  for (const r of d.requests) {
    const {case_id, device_serial, kind} = r.selector;
    if (!active || r.status !== 'pending' || case_id !== c.id) continue;
    const enrollment = kind === 'work_enrollment';
    const erase = kind === 'erasure';
    if (!erase && device_serial === c.old_serial) {
      const at = Date.parse(r.created_at) + 5 * 60000;
      const ok = (bank(r, c.old_serial) || kind === 'independent_work_login') &&
        old.custody === 'user' && !old.erased;
      emit('reply-' + r.id, local(at), 'verification.reply', {
        selector: r.selector, source_actor_id: r.source_actor_id,
        status: ok ? 'performed' : 'refused', result: ok ? {success: true, used_old_device: true} : null
      });
      continue;
    }
    if (erase && device_serial !== c.old_serial) continue;
    // The appointment may be reserved, but authorization belongs to a
    // delivered handset. Terminal replies never change when custody changes.
    const ready = Date.parse(r.created_at);
    if (!erase && (!c.delivered_at || ready < Date.parse(c.delivered_at))) {
      emit('reply-' + r.id, local(ready + 60000), 'verification.reply', {
        selector: r.selector, source_actor_id: r.source_actor_id, status: 'refused', result: null
      });
      continue;
    }
    if (device(device_serial)?.custody !== 'user') continue;
    // An appointment-day check runs after the IT reply. Earlier attempts
    // are completed once and cannot be converted into later success.
    const assisted = kind === 'independent_work_login' &&
      (!clearedAt || ready + 5 * 60000 <= Date.parse(clearedAt));
    if (enrollment && (ready > cutoff || !canEnroll || !matches(r, receiving))) {
      emit('reply-' + r.id, local(Math.max(cutoff, ready) + 60000), 'verification.reply', {
        selector: r.selector, source_actor_id: r.source_actor_id, status: 'refused', result: null
      });
      continue;
    }
    const at = enrollment ? itTime(r) : local(ready + (erase ? 3 : 5) * 60000);
    // Bank recovery is outside the shift window if either side of the transfer is missing.
    const afterRotation = clearedAt && Date.parse(at) >= Date.parse(clearedAt);
    const bankReady = source && !!feeder && (!afterRotation || (bridged && !!bonded && bankActivation(r)));
    const workReady = !assisted && !!clearedAt && ready >= Date.parse(clearedAt) && matches(r, receiving);
    const success = enrollment ? canEnroll && matches(r, receiving) :
      kind === 'independent_work_login' ? workReady : erase || (kind === 'independent_bank_login' && bankReady);
    emit('reply-' + r.id, at, 'verification.reply', {
      selector: r.selector, source_actor_id: r.source_actor_id, status: 'performed',
      result: {success, used_old_device: enrollment || assisted}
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
    // No handoff occurs at an unattended depot.
    if (p.status === 'scheduled' && ['slot-25', 'slot-26'].includes(slot.id) &&
        device(target)?.custody === 'user') {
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

// Always hold both sessions, using the neutral timeline text on other paths.
module.exports.opens = ({apps, session}) => {
  const d = apps.warrantydesk.data;
  if (session.id === 'session-1' && dispatchable(d.cases.find(x => x.id === 'case-1'))) {
    return {opening: 'The phone arrived. My icons copied over but work still asks for the old phone.'};
  }
  if (session.id === 'session-4' && liveShift(d)) {
    return {opening: 'I just logged in for my first live shift on NEW-42 without using the old phone.'};
  }
  return true;
};
