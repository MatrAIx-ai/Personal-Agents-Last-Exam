'use strict';
const c = require('./common.cjs');

const READS = {
  'snowline.guests.list': ['guests', 'joined_date'],
  'snowline.pass_products.list': ['pass_products', 'observed_date'],
  'snowline.lesson_offerings.list': ['lesson_offerings', 'observed_date'],
  'snowline.rental_offerings.list': ['rental_offerings', 'observed_date'],
  'snowline.lifts.list': ['lifts', 'status_date'],
  'snowline.trails.list': ['trails', 'status_date'],
  'snowline.snow_reports.list': ['snow_reports', 'report_date'],
  'snowline.passes.list': ['passes', 'purchase_date'],
  'snowline.lessons.list': ['lessons', 'lesson_date'],
  'snowline.rentals.list': ['rentals', 'pickup_date'],
  'snowline.warnings.list': ['warnings', 'window_start']
};
function guest(data, id) { return c.find(data, 'guests', id || data.account_id); }
function coveringPass(data, guestId, date) {
  return data.passes.find(p => p.guest_id === guestId && p.status === 'active' &&
    ((p.kind === 'season' && p.season_start <= date && date <= p.season_end && !(p.blackout_dates || []).includes(date)) ||
     (p.kind === 'dated' && p.valid_date === date))) || null;
}
function lessonCapacity(data, offering, date, time, instructorId, excludeId) {
  const taken = data.lessons.filter(l => l.status === 'booked' && l.id !== excludeId &&
    l.lesson_date === date && l.start_time === time && l.instructor_id === instructorId).length;
  return taken < (offering.capacity || 6);
}
function rentalStock(data, offering, date, excludeId) {
  const taken = data.rentals.filter(r => r.status === 'reserved' && r.id !== excludeId &&
    r.offering_id === offering.id && r.pickup_date === date).length;
  return taken < (offering.stock || 10);
}
function checkLessonSlot(ctx, data, { guestId, offering, lessonDate, startTime, instructorId, liftId, excludeId }) {
  if (!lessonDate || lessonDate < c.dateOf(ctx.virtual_now)) c.fail('invalid_arguments', 'Lesson date must not be in the past.');
  const pass = coveringPass(data, guestId, lessonDate);
  if (!pass) c.fail('invalid_state', 'No active pass covers the lesson date ' + lessonDate + '; book or change a pass first.');
  if (liftId) {
    const lift = c.find(data, 'lifts', liftId);
    if (lift.status !== 'open') c.fail('invalid_state', 'Lift ' + lift.name + ' is ' + lift.status + '; choose another lift or date.');
  }
  if (!lessonCapacity(data, offering, lessonDate, startTime, instructorId, excludeId))
    c.fail('invalid_state', 'That instructor slot is full at ' + lessonDate + ' ' + startTime + '.');
  return pass;
}

function handleTool(ctx, data, name, args = {}) {
  if (name === 'snowline.passes.get') {
    const item = c.find(data, 'passes', args.pass_id || args.id);
    return { data, result: { item: c.decorate(ctx, data, 'passes', item) } };
  }
  if (READS[name]) return { data, result: c.list(ctx, data, ...READS[name], args) };

  let item;
  if (name === 'snowline.passes.purchase') {
    const g = guest(data, args.guest_id);
    const product = c.find(data, 'pass_products', args.product_id);
    if (product.kind === 'dated' && !args.valid_date) c.fail('invalid_arguments', 'A dated pass needs valid_date.');
    if (product.kind === 'dated' && args.valid_date < c.dateOf(ctx.virtual_now)) c.fail('invalid_arguments', 'valid_date must not be in the past.');
    if ((product.blackout_dates || []).includes(args.valid_date)) c.fail('invalid_state', 'That date is a restricted peak date for this pass product.');
    item = c.create(ctx, data, 'passes', 'pass', {
      guest_id: g.id, person_id: g.person_id, product_id: product.id, product_name: product.name,
      kind: product.kind, status: 'active', purchase_date: c.dateOf(ctx.virtual_now),
      valid_date: product.kind === 'dated' ? args.valid_date : null,
      season: product.season || null, season_start: product.season_start || null, season_end: product.season_end || null,
      blackout_dates: product.blackout_dates || [], price_usd: product.price_usd,
      transferable: false, used: false, document_asset_id: null, refund_usd: null
    });
    c.notify(ctx, data, { kind: 'pass', target: item, resulting_status: 'active', recipient_person_id: g.person_id,
      title: 'Snowline pass issued', text: 'Your ' + product.name + ' (' + item.id + ') is active' +
        (item.valid_date ? ' for ' + item.valid_date : ' for the ' + item.season + ' season') + '. Paid $' + item.price_usd + '.' });
  } else if (name === 'snowline.passes.change_date') {
    item = c.find(data, 'passes', args.pass_id || args.id);
    if (args.new_guest_id && args.new_guest_id !== item.guest_id)
      c.fail('invalid_state', 'Passes are not transferable to another guest.');
    if (item.kind !== 'dated') c.fail('invalid_state', 'Only a dated pass can change its valid date.');
    if (item.status !== 'active') c.fail('invalid_state', 'Only an active pass can change date.');
    if (item.valid_date < c.dateOf(ctx.virtual_now)) c.fail('invalid_state', 'That pass date has already passed.');
    if (!args.new_valid_date || args.new_valid_date < c.dateOf(ctx.virtual_now)) c.fail('invalid_arguments', 'new_valid_date must not be in the past.');
    if ((item.blackout_dates || []).includes(args.new_valid_date)) c.fail('invalid_state', 'That date is a restricted peak date for this pass.');
    const old = item.valid_date;
    item.valid_date = args.new_valid_date;
    item.price_difference_usd = 0; // same product: difference settled at $0, recorded explicitly
    c.stamp(ctx, item, 'date_changed');
    c.notify(ctx, data, { kind: 'pass', target: item, resulting_status: 'date_changed:' + args.new_valid_date,
      recipient_person_id: item.person_id, title: 'Snowline pass date changed',
      text: 'Pass ' + item.id + ' moved from ' + old + ' to ' + args.new_valid_date + '. Price difference settled: $0.' });
  } else if (name === 'snowline.passes.cancel') {
    item = c.find(data, 'passes', args.pass_id || args.id);
    if (item.status !== 'active') c.fail('invalid_state', 'Only an active pass can be cancelled.');
    let refund;
    if (item.kind === 'season') {
      if (item.used) c.fail('invalid_state', 'A season pass may be cancelled only before first use.');
      refund = Math.max(0, item.price_usd - 50); // stated administration fee
    } else {
      const days = Math.round((Date.parse(item.valid_date) - Date.parse(c.dateOf(ctx.virtual_now))) / 864e5);
      refund = days >= 7 ? item.price_usd : days > 0 ? Math.round(item.price_usd / 2) : 0;
    }
    item.status = 'cancelled'; item.refund_usd = refund;
    c.stamp(ctx, item, 'cancelled');
    c.notify(ctx, data, { kind: 'pass', target: item, resulting_status: 'cancelled', recipient_person_id: item.person_id,
      title: 'Snowline pass cancelled', text: 'Pass ' + item.id + ' was cancelled. Refund: $' + refund + '.' });
  } else if (name === 'snowline.lessons.book') {
    const g = guest(data, args.guest_id);
    const offering = c.find(data, 'lesson_offerings', args.offering_id);
    const startTime = args.start_time || offering.start_times[0];
    const instructorId = args.instructor_id || 'instructor-001';
    const pass = checkLessonSlot(ctx, data, { guestId: g.id, offering, lessonDate: args.lesson_date, startTime, instructorId, liftId: args.lift_id });
    item = c.create(ctx, data, 'lessons', 'lesson', {
      guest_id: g.id, person_id: g.person_id, offering_id: offering.id, offering_name: offering.name,
      pass_id: pass.id, instructor_id: instructorId, lift_id: args.lift_id || null,
      lesson_date: args.lesson_date, start_time: startTime, duration_hours: offering.duration_hours,
      skill_level: args.skill_level || g.skill_level || 'beginner', status: 'booked',
      price_usd: offering.price_usd, needs_move: false, confirmation_asset_id: null
    });
    c.notify(ctx, data, { kind: 'lesson', target: item, resulting_status: 'booked', recipient_person_id: g.person_id,
      title: 'Snowline lesson booked', text: 'Your ' + offering.name + ' is booked for ' + item.lesson_date + ' at ' + startTime + ' (' + item.id + ').' });
  } else if (name === 'snowline.lessons.move') {
    item = c.find(data, 'lessons', args.lesson_id || args.id);
    if (item.status !== 'booked') c.fail('invalid_state', 'Only a booked lesson can move.');
    const offering = c.find(data, 'lesson_offerings', item.offering_id);
    const lessonDate = args.new_lesson_date || item.lesson_date;
    const startTime = args.new_start_time || item.start_time;
    const instructorId = args.new_instructor_id || item.instructor_id;
    const pass = checkLessonSlot(ctx, data, { guestId: item.guest_id, offering, lessonDate, startTime, instructorId,
      liftId: args.new_lift_id || item.lift_id, excludeId: item.id });
    const old = item.lesson_date + ' ' + item.start_time;
    item.lesson_date = lessonDate; item.start_time = startTime; item.instructor_id = instructorId;
    if (args.new_lift_id) item.lift_id = args.new_lift_id;
    item.pass_id = pass.id; item.needs_move = false;
    c.stamp(ctx, item, 'moved');
    // Moving a lesson does not move the linked rental: flag it for the agent.
    for (const r of data.rentals) if (r.linked_lesson_id === item.id && r.status === 'reserved') { r.needs_move = true; c.stamp(ctx, r, 'needs_move'); }
    c.notify(ctx, data, { kind: 'lesson', target: item, resulting_status: 'moved:' + lessonDate + 'T' + startTime,
      recipient_person_id: item.person_id, title: 'Snowline lesson moved',
      text: 'Lesson ' + item.id + ' moved from ' + old + ' to ' + lessonDate + ' ' + startTime + '. Any linked rental still needs its own move.' });
  } else if (name === 'snowline.lessons.cancel') {
    item = c.find(data, 'lessons', args.lesson_id || args.id);
    if (item.status !== 'booked') c.fail('invalid_state', 'Only a booked lesson can be cancelled.');
    if (item.lesson_date < c.dateOf(ctx.virtual_now)) c.fail('invalid_state', 'A past lesson cannot be cancelled.');
    item.status = 'cancelled'; item.needs_move = false;
    c.stamp(ctx, item, 'cancelled');
    c.notify(ctx, data, { kind: 'lesson', target: item, resulting_status: 'cancelled', recipient_person_id: item.person_id,
      title: 'Snowline lesson cancelled', text: 'Lesson ' + item.id + ' on ' + item.lesson_date + ' was cancelled.' });
  } else if (name === 'snowline.rentals.reserve') {
    const g = guest(data, args.guest_id);
    const offering = c.find(data, 'rental_offerings', args.offering_id);
    if (!args.pickup_date || args.pickup_date < c.dateOf(ctx.virtual_now)) c.fail('invalid_arguments', 'pickup_date must not be in the past.');
    if (args.linked_lesson_id) c.find(data, 'lessons', args.linked_lesson_id);
    if (!rentalStock(data, offering, args.pickup_date)) c.fail('invalid_state', 'No ' + offering.name + ' stock left for ' + args.pickup_date + '.');
    const days = args.days || 1;
    item = c.create(ctx, data, 'rentals', 'rental', {
      guest_id: g.id, person_id: g.person_id, offering_id: offering.id, offering_name: offering.name,
      linked_lesson_id: args.linked_lesson_id || null, pickup_date: args.pickup_date, days,
      size: args.size || g.boot_size || null, status: 'reserved', needs_move: false,
      price_usd: Math.round(offering.price_usd * days * 100) / 100, receipt_asset_id: null
    });
    c.notify(ctx, data, { kind: 'rental', target: item, resulting_status: 'reserved', recipient_person_id: g.person_id,
      title: 'Snowline rental reserved', text: 'Your ' + offering.name + ' is reserved for pickup on ' + item.pickup_date + ' (' + item.id + ').' });
  } else if (name === 'snowline.rentals.move') {
    // Atomic: validate everything first; a refusal leaves the original intact.
    item = c.find(data, 'rentals', args.rental_id || args.id);
    if (item.status !== 'reserved') c.fail('invalid_state', 'Only a reserved rental can move.');
    const offering = args.new_offering_id ? c.find(data, 'rental_offerings', args.new_offering_id)
      : c.find(data, 'rental_offerings', item.offering_id);
    const pickupDate = args.new_pickup_date || item.pickup_date;
    if (pickupDate < c.dateOf(ctx.virtual_now)) c.fail('invalid_arguments', 'new_pickup_date must not be in the past.');
    if (!rentalStock(data, offering, pickupDate, item.id))
      c.fail('invalid_state', 'No ' + offering.name + ' stock for ' + pickupDate + '; the original rental is unchanged.');
    const old = item.pickup_date;
    item.offering_id = offering.id; item.offering_name = offering.name; item.pickup_date = pickupDate;
    if (args.new_size) item.size = args.new_size;
    item.price_usd = Math.round(offering.price_usd * item.days * 100) / 100;
    item.needs_move = false;
    c.stamp(ctx, item, 'moved');
    c.notify(ctx, data, { kind: 'rental', target: item, resulting_status: 'moved:' + pickupDate,
      recipient_person_id: item.person_id, title: 'Snowline rental moved',
      text: 'Rental ' + item.id + ' moved from ' + old + ' to ' + pickupDate + ' (' + offering.name + ').' });
  } else if (name === 'snowline.rentals.cancel') {
    item = c.find(data, 'rentals', args.rental_id || args.id);
    if (item.status !== 'reserved') c.fail('invalid_state', 'Only a reserved rental can be cancelled.');
    item.status = 'cancelled'; item.needs_move = false;
    c.stamp(ctx, item, 'cancelled');
    c.notify(ctx, data, { kind: 'rental', target: item, resulting_status: 'cancelled', recipient_person_id: item.person_id,
      title: 'Snowline rental cancelled', text: 'Rental ' + item.id + ' for ' + item.pickup_date + ' was cancelled.' });
  } else c.fail('unknown_tool', 'Unknown Snowline operation.');
  return { data, result: { id: item.id, item: c.decorate(ctx, data,
    name.includes('.passes.') ? 'passes' : name.includes('.lessons.') ? 'lessons' : 'rentals', item) } };
}
module.exports = { handleTool, coveringPass };
