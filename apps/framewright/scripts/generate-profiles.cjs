'use strict';
// Two further reset fixtures for other customers (node apps/framewright/scripts/generate-profiles.cjs [--check]).
// Same catalogue, lens prices, plans and promotion calendar as fixtures/minimal.json; another customer with their own
// wearers, prescriptions, favorites, payment methods, plan membership and order history. Like the first fixture's, the
// past orders are made by running the App itself at the dates of the story, so every amount recomputes.
//   fixtures/profiles/idris.json    a new customer: in-network with a plan, two prescriptions (one with an ADD), no order yet
//   fixtures/profiles/meilin.json   two wearers, an out-of-network plan, two past orders, one of them remade
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id, T = APP + '.';
const base = require('../fixtures/minimal.json');
const plugin = require('../plugin.cjs');
const render = v => JSON.stringify(v, null, 2) + '\n';
const RX = (prescription_id, wearer_id, right, left, pd, prescriber, issued_on, expires_on, status, verified_at, created_at) => ({prescription_id, wearer_id, right:{cylinder:null, axis:null, add:null, ...right}, left:{cylinder:null, axis:null, add:null, ...left}, prism:false,
  pd:{single:null, right:null, left:null, ...pd}, prescriber, issued_on, expires_on, status, verification:verified_at ? {at:verified_at, method:'prescriber', prescriber_values:null} : null, documents:[], created_at, updated_at:verified_at || created_at});
const frames = base.frames, pick = n => frames.filter(f => f.colors.length >= 2)[n];

const PROFILES = {
  idris:{
    account_id:'acct-idris', person:{person_id:'person-idris', name:'Idris Halvorsen'}, email:'idris.halvorsen@example.com',
    account_history:[{at:'2026-12-27T18:22:00-05:00', action:'account_created', detail:null}, {at:'2026-12-27T18:25:00-05:00', action:'payment_method_added', detail:'Amex ending in 3051'}],
    payment_methods:[{payment_method_id:'pm-amex-3051', brand:'Amex', last4:'3051', status:'ok'}],
    wearers:[{wearer_id:'wearer-idris', name:'Idris Halvorsen', relationship:'self'}],
    prescriptions:[
      RX('rx-1', 'wearer-idris', {sphere:0.75, add:1.75}, {sphere:1, cylinder:-0.5, axis:95, add:1.75}, {single:65}, {name:'Dr. Petra Okafor', clinic:'Greenlake Optometry', phone:'206-555-0119'}, '2026-12-19', '2027-12-19', 'verified', '2026-12-29T11:40:00-05:00', '2026-12-27T18:31:00-05:00'),
      RX('rx-2', 'wearer-idris', {sphere:0.5, add:1.25}, {sphere:0.75, add:1.25}, {single:65}, {name:'Dr. Petra Okafor', clinic:'Greenlake Optometry', phone:'206-555-0119'}, '2024-10-02', '2025-10-02', 'unverified', null, '2026-12-27T18:35:00-05:00')],
    favorites:[{favorite_id:'fav-1', frame_id:pick(4).frame_id, color_id:pick(4).colors[0].color_id, added_at:'2027-01-03T21:10:00-05:00'}],
    members:[{member_id:'mem-cl-771540', plan_id:'plan-clearlane', network_id:'net-clearlane-plus', first_name:'Idris', last_name:'Halvorsen', date_of_birth:'1974-06-11', zip_code:'98103', coverage_start:'2026-01-01', coverage_end:null, frame_available_on:'2026-01-01', lenses_available_on:'2026-01-01'}],
    story:() => {}
  },
  meilin:{
    account_id:'acct-meilin', person:{person_id:'person-meilin', name:'Mei-Lin Castellanos'}, email:'meilin.castellanos@example.com',
    account_history:[{at:'2025-08-02T10:12:00-04:00', action:'account_created', detail:null}, {at:'2025-08-02T10:15:00-04:00', action:'payment_method_added', detail:'Visa ending in 8820'}, {at:'2026-05-30T09:02:00-04:00', action:'payment_method_added', detail:'Discover ending in 6114'}],
    payment_methods:[{payment_method_id:'pm-visa-8820', brand:'Visa', last4:'8820', status:'ok'}, {payment_method_id:'pm-disc-6114', brand:'Discover', last4:'6114', status:'ok'}],
    wearers:[{wearer_id:'wearer-meilin', name:'Mei-Lin Castellanos', relationship:'self'}, {wearer_id:'wearer-rafael', name:'Rafael Castellanos', relationship:'partner'}],
    prescriptions:[
      RX('rx-1', 'wearer-meilin', {sphere:-4.25, cylinder:-1, axis:175}, {sphere:-4.5, cylinder:-0.75, axis:5}, {right:30.5, left:31}, {name:'Dr. Soren Abiodun', clinic:'Ballard Vision Clinic', phone:'206-555-0163'}, '2025-07-28', '2026-07-28', 'verified', '2025-08-04T13:05:00-04:00', '2025-08-02T10:20:00-04:00'),
      RX('rx-2', 'wearer-meilin', {sphere:-4.5, cylinder:-1, axis:175}, {sphere:-4.75, cylinder:-0.75, axis:5}, {right:30.5, left:31}, {name:'Dr. Soren Abiodun', clinic:'Ballard Vision Clinic', phone:'206-555-0163'}, '2026-05-26', '2027-05-26', 'verified', '2026-06-01T10:30:00-04:00', '2026-05-30T09:05:00-04:00'),
      RX('rx-3', 'wearer-rafael', {sphere:-1}, {sphere:-1.25}, {single:66}, {name:'Dr. Soren Abiodun', clinic:'Ballard Vision Clinic', phone:'206-555-0163'}, '2026-11-14', '2027-11-14', 'unverified', null, '2026-11-20T19:44:00-05:00')],
    favorites:[{favorite_id:'fav-1', frame_id:pick(5).frame_id, color_id:pick(5).colors[1].color_id, added_at:'2026-11-20T19:50:00-05:00'}, {favorite_id:'fav-2', frame_id:pick(6).frame_id, color_id:pick(6).colors[0].color_id, added_at:'2026-12-09T08:05:00-05:00'},
      {favorite_id:'fav-3', frame_id:pick(7).frame_id, color_id:pick(7).colors[0].color_id, added_at:'2027-01-06T22:31:00-05:00'}],
    members:[{member_id:'mem-lk-420918', plan_id:'plan-larkspur', network_id:'net-larkspur-value', first_name:'Mei-Lin', last_name:'Castellanos', date_of_birth:'1991-02-23', zip_code:'98117', coverage_start:'2025-01-01', coverage_end:null, frame_available_on:'2025-01-01', lenses_available_on:'2025-01-01'}],
    // August 2025: her first pair, strong prescription, thin lenses. June 2026: a pair on the new prescription; the
    // axis of the right eye was wrong on the paper, the clinic corrected it, and the store remade the pair once.
    story:r => {
      const a = pick(5), o1 = r.buy('2025-08-05T12:10:00-04:00', a, a.colors[0], {vision_need:'single_vision', lens_type:'clear', thickness:'1.67', addon:'ar_standard', protection_plan:false}, 'rx-1', 'pm-visa-8820');
      r.steps(o1, [['2025-08-05T15:00:00-04:00', 'rx_verification'], ['2025-08-06T09:10:00-04:00', 'in_production'], ['2025-08-12T16:20:00-04:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2025-08-15'}], ['2025-08-15T11:55:00-04:00', 'delivered']]);
      const b = pick(6), o2 = r.buy('2026-06-02T19:30:00-04:00', b, b.colors[0], {vision_need:'single_vision', lens_type:'blue_light', thickness:'1.67', addon:'ar_premium', protection_plan:true}, 'rx-2', 'pm-disc-6114');
      r.steps(o2, [['2026-06-02T20:00:00-04:00', 'rx_verification'], ['2026-06-03T09:30:00-04:00', 'in_production'], ['2026-06-09T15:10:00-04:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2026-06-12'}], ['2026-06-12T12:40:00-04:00', 'delivered']]);
      r.at('2026-06-20T09:15:00-04:00');
      const fixed = r.call('prescriptions.add', {wearer_id:'wearer-meilin', right:{sphere:-4.5, cylinder:-1, axis:170}, left:{sphere:-4.75, cylinder:-0.75, axis:5}, pd:{right:30.5, left:31}, prescriber:{name:'Dr. Soren Abiodun', clinic:'Ballard Vision Clinic', phone:'206-555-0163'}, issued_on:'2026-06-19', expires_on:'2027-06-19'}).id;
      r.event('2026-06-22T10:00:00-04:00', 'prescription.verification_result', {prescription:fixed, result:'verified', method:'prescriber'});
      r.at('2026-06-22T18:02:00-04:00');
      const ret = r.call('returns.create', {id:r.call('returns.preview', {order_id:o2, kind:'remake', prescription_id:fixed, reason:'Straight lines look tilted with the right eye. The clinic corrected the axis.'}).id}).id;
      for (const [t, to, extra] of [['2026-06-23T10:00:00-04:00', 'label_issued', {carrier:'Parcelway', send_by:'2026-07-07'}], ['2026-06-29T13:20:00-04:00', 'received'], ['2026-06-30T09:00:00-04:00', 'remade']]) r.event(t, 'returns.advance', {return:ret, to, ...(extra || {})});
      const o3 = r.data().orders.at(-1).order_id;
      r.steps(o3, [['2026-06-30T09:30:00-04:00', 'rx_verification'], ['2026-06-30T14:00:00-04:00', 'in_production'], ['2026-07-06T15:45:00-04:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2026-07-09'}], ['2026-07-09T10:25:00-04:00', 'delivered']]);
      return {orders:{[o1]:'88052', [o2]:'88157', [o3]:'88161'}, returns:{[ret]:'4063'}};
    }
  }
};

function build(name) {
  const p = PROFILES[name];
  const seed = {...structuredClone(base), account_id:p.account_id, owner_person_id:p.person.person_id,
    account:{customer:{name:p.person.name, email:p.email}, signed_out:false, updated_at:p.account_history.at(-1).at, history:p.account_history},
    payment_methods:p.payment_methods, wearers:p.wearers, prescriptions:p.prescriptions, favorites:p.favorites, members:p.members, cart:{lines:[], promo_code:null}, insurance:null, previews:[], orders:[], returns:[], notices:[]};
  const binding = {people:[p.person], accounts:[{app_id:APP, account_id:p.account_id, owner_person_id:p.person.person_id}], objects:{}};
  // Run the story on the App itself: see history() in scripts/generate-fixture.cjs for why.
  let data = structuredClone(seed), clock = null, n = 0;
  const ctx = role => ({app_id:APP, role, virtual_now:clock, binding});
  const r = {
    data:() => data,
    at:t => {clock = t; const day = t.slice(0, 10); data.promotions = seed.promotion_calendar.filter(x => x.starts_on <= day && day <= x.ends_on).map(x => ({promotion_id:'promo-' + x.period_id, name:x.name, code:x.code, percent_off:x.percent_off, applies_to:x.applies_to, requires_lenses:x.requires_lenses, active:true}));},
    call:(tool, args = {}) => {const out = plugin.handleTool(ctx('agent'), structuredClone(data), T + tool, {...args, request_id:'seed-' + (++n)}); data = out.data; return out.result;},
    event:(t, operation, payload) => {r.at(t); data = plugin.applyEvent(ctx('infra'), structuredClone(data), {event_id:'seed-' + (++n), at:t, operation, payload});},
    buy:(t, frame, color, lenses, rx, pay) => {
      r.at(t);
      const line = r.call('cart.set_frame', {frame_id:frame.frame_id, color_id:color.color_id}).id;
      r.call('cart.set_lenses', {line_id:line, ...lenses});
      if (rx) r.call('cart.set_prescription', {line_id:line, prescription_id:rx});
      r.call('cart.set_lenses', {line_id:line, add_to_bag:true});
      return r.call('checkout.confirm', {id:r.call('checkout.preview', {payment_method_id:pay}).id}).id;
    },
    steps:(order, list) => {for (const [t, to, extra] of list) r.event(t, 'orders.advance', {order, to, ...(extra || {})});}
  };
  const rename = p.story(r) || {orders:{}, returns:{}};
  let text = JSON.stringify({orders:data.orders, returns:data.returns, prescriptions:data.prescriptions, account:data.account});
  for (const [from, to] of [...Object.entries(rename.orders), ...Object.entries(rename.returns)]) {
    const digits = from.replace(/\D/g, '');
    if (new RegExp('":' + digits + '[,}]').test(text)) throw new Error('An amount equals the number ' + digits + '; pick other numbers.');
    text = text.replace(new RegExp('\\b' + digits + '\\b', 'g'), to);
  }
  const made = JSON.parse(text);
  for (const o of made.orders) o.pricing = null;
  Object.assign(seed, made);
  binding.objects[APP] = [...seed.frames.map(f => f.frame_id), ...seed.favorites.map(v => v.favorite_id), ...seed.prescriptions.map(x => x.prescription_id), ...seed.orders.map(o => o.order_id), ...seed.returns.map(x => x.return_id)];
  plugin.validateSeed({app_id:APP, role:'infra', virtual_now:require('../fixtures/clock.json').initial_time, binding}, seed);
  return {['fixtures/profiles/' + name + '.json']:seed, ['fixtures/profiles/' + name + '.binding.json']:binding};
}
const outputs = Object.assign({}, ...Object.keys(PROFILES).map(build)), check = process.argv.includes('--check'), drift = [];
for (const [rel, value] of Object.entries(outputs)) {
  const file = path.join(root, rel), text = render(value), same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text;
  if (check) {if (!same) drift.push(rel);} else if (!same) {fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file, text);}
}
if (drift.length) {console.error('Out of date: ' + drift.join(', ')); process.exit(1);}
console.log((check ? 'Profiles match: ' : 'Wrote: ') + Object.keys(outputs).join(', '));
module.exports = {PROFILES};
