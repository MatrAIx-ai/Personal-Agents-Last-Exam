'use strict';
// Ordered demo on the delivered seed: check certification, issue a guest
// pass, schedule a December freeze, redeem the November pass anyway, book
// Learn to Lead, register for a December event.
const plugin = require('../plugin.cjs');
const seed = require('../dataset/seeds/gym-001.json');
let data = structuredClone(seed.state ?? seed);
const ctx = { app_id: 'chalkline', virtual_now: require('../fixtures/clock.json').initial_time, binding: require('../fixtures/binding.json') };
const call = (name, args) => {
  const out = plugin.handleTool(ctx, data, name, args);
  if (out.data) data = out.data;
  return out.result;
};
const steps = [];
const certs = call('chalkline.certifications.list', { member_id: 'member-001' }).items;
steps.push(['certifications', certs.map((c) => `${c.kind}:${c.derived_status}`)]);
const pass = call('chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'Jordan Ellis' });
steps.push(['guest_pass_issued', { id: pass.item.id, expires_at: pass.item.expires_at }]);
const frozen = call('chalkline.memberships.freeze', { member_id: 'member-001', starts_at: '2026-12-01T00:00:00-08:00', ends_at: '2027-01-01T00:00:00-08:00' });
steps.push(['december_freeze_scheduled', { status: frozen.item.status, windows: frozen.item.freeze_windows.length }]);
const redeemed = call('chalkline.guest_passes.redeem', { guest_pass_id: pass.item.id, guest_name: 'Jordan Ellis' });
steps.push(['november_pass_redeemed_despite_december_freeze', redeemed.item.status]);
const lead = call('chalkline.certifications.book_test', { member_id: 'member-001', class_id: 'class-learn-to-lead', scheduled_at: '2026-12-05T10:00:00-08:00', capacity: 999 });
steps.push(['learn_to_lead_booked', { class_id: lead.item.class_id, price_cents: lead.item.price_cents, duration_minutes: lead.item.duration_minutes, capacity_source: 'class record' }]);
const reg = call('chalkline.competitions.register', { member_id: 'member-001', competition_id: 'event-bring-friend-dec' });
steps.push(['event_registered', { id: reg.item.id, competition_id: reg.item.competition_id }]);
const send1 = call('chalkline.sends.log', { member_id: 'member-001', route_id: 'route-001', result: 'attempt' });
const send2 = call('chalkline.sends.log', { member_id: 'member-001', route_id: 'route-001', result: 'sent' });
steps.push(['second_attempt_same_time', { first_attempt: send1.item.attempt, second_attempt: send2.item.attempt }]);
console.log(JSON.stringify(Object.fromEntries(steps), null, 2));
