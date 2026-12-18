'use strict';
// Walkthrough on the minimal fixture: buy a dated pass, book a lesson against
// a covering pass, reserve a rental, move the lesson (rental flagged), move
// the rental atomically, then a storm warning with exactly one Mail.
const plugin = require('../plugin.cjs');
let data = structuredClone(require('../fixtures/minimal.json'));
const ctx = { app_id: 'snowline', virtual_now: require('../fixtures/clock.json').initial_time, binding: require('../fixtures/binding.json') };
const call = (n, a) => { const o = plugin.handleTool(ctx, structuredClone(data), n, a); data = o.data; return o.result; };
console.log('dated pass:', call('snowline.passes.purchase', { guest_id: 'guest-002', product_id: 'product-007', valid_date: '2026-11-21' }).id);
console.log('lesson:', call('snowline.lessons.book', { guest_id: 'guest-001', offering_id: 'lesson-offering-006', lesson_date: '2026-11-22', start_time: '09:00', instructor_id: 'instructor-003', lift_id: 'lift-001' }).id);
data = plugin.applyEvent(ctx, structuredClone(data), require('./scenario.json'));
data = plugin.applyEvent(ctx, structuredClone(data), require('./scenario.json')); // retry: no second Mail
call('snowline.lessons.move', { lesson_id: 'lesson-001', new_lesson_date: '2026-11-23' });
console.log('rental needs_move after lesson move:', data.rentals[0].needs_move);
call('snowline.rentals.move', { rental_id: 'rental-001', new_pickup_date: '2026-11-23' });
console.log('rental needs_move after rental move:', data.rentals[0].needs_move);
console.log(JSON.stringify({ notifications: data.notifications.map(n => n.dedup_key),
  warning_mail: data.notifications.filter(n => n.kind === 'weather_warning').map(n => n.message) }, null, 2));
