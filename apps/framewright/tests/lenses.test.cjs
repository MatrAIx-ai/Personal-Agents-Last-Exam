'use strict';
// Business tests for prescriptions (workflow 3) and for lenses and the bag (workflow 4), on the App-only harness:
// every call is checked against its input and output schema, a read may not change state, and the seed is validated
// again after every write and event. Frames are taken from the seed by what they are, never by a hand-written name.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const S = require('../fixtures/minimal.json');
const LENS = require('../data/lenses.store.json');
const T = 'framewright.';
const code = fn => {try {fn();} catch (e) {return e.code || 'no code: ' + e.message;} return null;};
const message = fn => {try {fn();} catch (e) {return e.message;} return null;};
const pairs = S.frames.flatMap(f => f.colors.map(x => [f, x]));
const FULL = pairs.find(([, x]) => x.price_cents === x.list_price_cents);                       // a color at full price
const DEEP = pairs.find(([, x]) => x.price_cents < Math.round(x.list_price_cents * 0.6));       // on sale for more than the 40% offer
const sixty = cents => Math.round(cents * 0.6);
const EYE = (sphere, cylinder = null, axis = null, add = null) => ({sphere, cylinder, axis, add});
const RX = (over = {}) => ({wearer_id:'wearer-tamsin', right:EYE(-1.5), left:EYE(-1.25), pd:{single:63}, prescriber:{name:'Dr. Test Example'}, issued_on:'2026-11-02', expires_on:'2027-11-02', ...over});
const start = (f, pair = FULL) => f.call(T + 'cart.set_frame', {frame_id:pair[0].frame_id, color_id:pair[1].color_id}).id;
// Every pair being built or in the bag, in the order they were started: the bag's pairs and the drafts.
const every = f => {const c = f.call(T + 'cart.get').cart; return [...c.lines, ...c.drafts].sort((a, b) => a.id.localeCompare(b.id, undefined, {numeric:true}));};
const step = (line, name) => line.steps.find(s => s.step === name);
const opt = (line, name, value) => step(line, name).options.find(o => o.value === value);

test('the seed holds what these tests rely on', () => {
  assert.ok(FULL && DEEP);
  assert.deepEqual(S.prescriptions.map(r => [r.prescription_id, r.status]), [['rx-1', 'verified'], ['rx-2', 'verified'], ['rx-3', 'unverified'], ['rx-4', 'verified']]);
  assert.equal(S.cart.lines.length, 0);
});

test('prescriptions: list newest first, one wearer, read one, and the account counts them', () => {
  const f = fixture();
  const all = f.call(T + 'prescriptions.list');
  assert.deepEqual(all.prescriptions.map(r => r.id), ['rx-3', 'rx-4', 'rx-1', 'rx-2']);
  assert.deepEqual(all.wearers.map(w => w.wearer_id), ['wearer-tamsin', 'wearer-dayo', 'wearer-ngozi']);
  assert.deepEqual(f.call(T + 'prescriptions.list', {wearer_id:'wearer-tamsin'}).prescriptions.map(r => r.id), ['rx-1', 'rx-2']);
  assert.equal(code(() => f.call(T + 'prescriptions.list', {wearer_id:'wearer-nobody'})), 'unknown_wearer');
  const one = f.call(T + 'prescriptions.get', {id:'rx-1'}).prescription;
  assert.equal(one.summary, 'Right -2.25 -0.75 x 90 · Left -2.00 -0.50 x 85 · PD 62');
  assert.deepEqual([one.wearer_name, one.expired, one.expires_label, one.has_add, one.in_bag], ['Tamsin Okoye', false, 'Valid until Mar 14, 2028', false, 0]);
  const old = f.call(T + 'prescriptions.get', {id:'rx-2'}).prescription, kid = f.call(T + 'prescriptions.get', {id:'rx-3'}).prescription;
  assert.deepEqual([old.expired, old.expires_label], [true, 'Expired Jan 22, 2026']);
  assert.match(kid.summary, /PD 29.5 \/ 30$/);
  assert.equal(code(() => f.call(T + 'prescriptions.get', {id:'rx-99'})), 'not_found');
  const a = f.call(T + 'account.get').account;
  assert.deepEqual([a.prescriptions, a.bag, a.wearers.length], [4, 0, 3]);
});

test('prescriptions.add saves what is on the paper and refuses what cannot be right', () => {
  const f = fixture();
  const r = f.call(T + 'prescriptions.add', RX({right:EYE(-1.5, -0.5, 180), left:{sphere:-1.25}, pd:{right:31, left:31.5}}));
  assert.deepEqual([r.id, r.outcome, r.prescription.status, r.prescription.verification], ['rx-5', 'added', 'unverified', null]);
  assert.deepEqual(r.prescription.left, EYE(-1.25));
  assert.equal(f.call(T + 'prescriptions.list').prescriptions[0].id, 'rx-5');
  // A cylinder of zero is no cylinder.
  assert.equal(f.call(T + 'prescriptions.add', RX({right:EYE(-1, 0)})).prescription.right.cylinder, null);
  const refused = [
    [{wearer_id:'wearer-nobody'}, 'unknown_wearer'],
    [{right:EYE(-1.5, -0.5)}, 'invalid_prescription'],            // a cylinder without an axis
    [{right:EYE(-1.5, -0.5, 181)}, 'invalid_prescription'],       // an axis outside 1 to 180
    [{right:EYE(-1.5, -0.5, 0)}, 'invalid_prescription'],
    [{left:EYE(-1.5, null, 90)}, 'invalid_prescription'],         // an axis without a cylinder
    [{right:EYE(-1.6)}, 'invalid_prescription'],                  // not a step of 0.25
    [{right:EYE(1, null, null, 0.5)}, 'invalid_prescription'],    // ADD below +0.75
    [{pd:{single:63, right:31, left:32}}, 'invalid_prescription'],
    [{pd:{right:31}}, 'invalid_prescription'],
    [{pd:{single:80}}, 'invalid_prescription'],
    [{issued_on:'2027-02-01', expires_on:'2028-02-01'}, 'invalid_prescription'],   // issued in the future
    [{issued_on:'2026-11-02', expires_on:'2026-11-02'}, 'invalid_prescription'],
    [{issued_on:'2026-02-30', expires_on:'2027-02-28'}, 'invalid_prescription'],   // not a calendar day
    [{issued_on:'2025-01-05', expires_on:'2026-01-05'}, 'prescription_expired']
  ];
  const before = f.data.prescriptions.length;
  for (const [over, want] of refused) assert.equal(code(() => f.call(T + 'prescriptions.add', RX(over))), want, JSON.stringify(over));
  assert.equal(f.data.prescriptions.length, before);
  // No pupillary distance on the paper is allowed: the store asks for it later.
  assert.deepEqual(f.call(T + 'prescriptions.add', RX({pd:{}})).prescription.pd, {single:null, right:null, left:null});
});

test('prescriptions.update: a corrected value is unverified again, and remove', () => {
  const f = fixture();
  assert.equal(f.call(T + 'prescriptions.update', {id:'rx-1', prescriber:{name:'Dr. Amara Lindqvist', clinic:'Harbor Eye Care', phone:'206-555-0142'}}).outcome, 'unchanged');
  const phone = f.call(T + 'prescriptions.update', {id:'rx-1', prescriber:{name:'Dr. Amara Lindqvist', clinic:'Harbor Eye Care', phone:'206-555-0199'}});
  assert.deepEqual([phone.outcome, phone.prescription.status], ['updated', 'verified']);      // the values did not change
  const fixed = f.call(T + 'prescriptions.update', {id:'rx-1', left:EYE(-2.25, -0.5, 85)});
  assert.deepEqual([fixed.prescription.status, fixed.prescription.verification, fixed.prescription.left.sphere, fixed.prescription.right.sphere], ['unverified', null, -2.25, -2.25]);
  assert.equal(code(() => f.call(T + 'prescriptions.update', {id:'rx-1', right:EYE(-2.25, -0.75)})), 'invalid_prescription');
  assert.equal(code(() => f.call(T + 'prescriptions.update', {id:'rx-1', expires_on:'2026-12-01'})), 'prescription_expired');
  assert.equal(code(() => f.call(T + 'prescriptions.update', {id:'rx-99', prism:true})), 'not_found');
  assert.deepEqual(f.call(T + 'prescriptions.remove', {id:'rx-2'}), {id:'rx-2', outcome:'removed'});
  assert.equal(code(() => f.call(T + 'prescriptions.remove', {id:'rx-2'})), 'not_found');
});

test('a single vision pair, step by step, costs what the reference store showed for the same choices', () => {
  const f = fixture();
  // The frame the lens prices were read on: 296.00 with classic clear single vision lenses was 446.00, 267.60 after 40% off.
  // The page read was another colour of this frame, at the same price; the seed holds the colours that have a photograph.
  const READ = pairs.find(([f, x]) => f.frame_id === 'frm-' + LENS.read_on_page.split('/')[2] + '-be2340' && x.price_cents === 29600);
  assert.ok(READ, 'the frame the lens prices were read on is in the seed at the price read');
  const id = start(f, READ);
  let line = every(f)[0];
  assert.deepEqual([line.id, line.next_step, line.complete, line.lenses, line.prescription], [id, 'vision_need', false, null, null]);
  assert.deepEqual([line.price.frame.price_cents, line.price.lenses, line.price.total_cents], [READ[1].price_cents, null, READ[1].price_cents]);   // no lenses yet, no offer
  assert.deepEqual(step(line, 'vision_need').options.map(o => o.value), ['single_vision', 'progressive', 'non_prescription', 'frame_only']);
  line = f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'single_vision'}).line;
  assert.deepEqual(line.steps.map(s => s.step), ['vision_need', 'prescription', 'lens_type', 'thickness', 'addon', 'protection_plan']);
  assert.deepEqual([line.next_step, line.price.frame.price_cents, line.price.frame.promotion_id], ['prescription', sixty(READ[1].list_price_cents), 'promo-pair-40']);
  // The prescription step offers every saved prescription and "send it later"; the expired one cannot be chosen.
  const rx = step(line, 'prescription').options;
  assert.deepEqual(rx.map(o => [o.value, o.available]), [['rx-3', true], ['rx-4', true], ['rx-1', true], ['rx-2', false], ['send_later', true]]);
  assert.match(rx[3].reason, /expired on Jan 22, 2026/);
  line = f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-1'}).line;
  assert.deepEqual([line.next_step, line.prescription, line.prescription_label], ['lens_type', {kind:'saved', prescription_id:'rx-1'}, 'Right -2.25 -0.75 x 90 · Left -2.00 -0.50 x 85 · PD 62']);
  assert.deepEqual(step(line, 'lens_type').options.map(o => [o.value, o.list_price_cents, o.price_cents, o.list_price_label, o.price_label]),
    [['clear', 15000, 9000, '$150.00', '$90.00'], ['blue_light', 24000, 14400, '$240.00', '$144.00'], ['light_responsive', 39000, 23400, '$390.00', '$234.00']]);
  line = f.call(T + 'cart.set_lenses', {line_id:id, lens_type:'clear'}).line;
  assert.deepEqual(step(line, 'thickness').options.map(o => [o.value, o.list_price_cents, o.price_cents, o.available]), [['1.50', 0, 0, true], ['1.59', 16000, 9600, true], ['1.67', 29000, 17400, true], ['1.74', 49000, 29400, true]]);
  line = f.call(T + 'cart.set_lenses', {line_id:id, thickness:'1.50'}).line;
  assert.deepEqual(step(line, 'addon').options.map(o => [o.value, o.list_price_cents, o.price_cents]), [['none', 0, 0], ['ar_standard', 9000, 5400], ['ar_premium', 15000, 9000]]);
  line = f.call(T + 'cart.set_lenses', {line_id:id, addon:'none'}).line;
  assert.deepEqual([line.next_step, line.complete], ['protection_plan', false]);
  assert.deepEqual(step(line, 'protection_plan').options.map(o => [o.value, o.price_cents, o.list_price_label]), [['yes', 3499, null], ['no', 0, null]]);   // the plan has no offer
  line = f.call(T + 'cart.set_lenses', {line_id:id, protection_plan:false}).line;
  assert.deepEqual([line.next_step, line.complete, line.problems, line.notices], [null, true, [], []]);
  assert.deepEqual([line.price.frame.list_label, line.price.frame.price_label, line.price.lenses.list_label, line.price.lenses.price_label, line.price.list_total_label, line.price.total_label],
    ['$296.00', '$177.60', '$150.00', '$90.00', '$446.00', '$267.60']);
  assert.deepEqual(line.summary.map(r => r.label + ': ' + r.value), ['Vision need: Single vision lenses', 'Prescription: Tamsin Okoye, issued Mar 14, 2026', 'Lens type: Classic clear lenses', 'Thickness: Standard lenses', 'Finishings: Proceed as is', 'Protection plan: Not added']);
  // Every step is chosen, and the pair is still a draft: it is in the bag once it is added.
  assert.deepEqual([line.in_bag, f.call(T + 'cart.get').cart.count, f.call(T + 'cart.get').cart.draft_count], [false, 0, 1]);
  assert.equal(f.call(T + 'cart.set_lenses', {line_id:id, add_to_bag:true}).line.in_bag, true);
  const cart = f.call(T + 'cart.get').cart;
  assert.deepEqual([cart.count, cart.draft_count, cart.list_total_label, cart.total_label, cart.savings_label, cart.promo], [1, 0, '$446.00', '$267.60', '$178.40', null]);
  assert.equal(f.call(T + 'prescriptions.get', {id:'rx-1'}).prescription.in_bag, 1);
  // With the plan the total rises by its full price.
  assert.equal(f.call(T + 'cart.set_lenses', {line_id:id, protection_plan:true}).line.price.total_cents, 26760 + 3499);
});

test('one call builds a pair too, and the other prices follow the store\'s list', () => {
  const f = fixture(), id = start(f);
  f.call(T + 'cart.set_prescription', {line_id:id, send_later:true});
  const line = f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'progressive', lens_type:'light_responsive', light_treatment:'xtractive', thickness:'1.74', addon:'ar_premium', protection_plan:false}).line;
  assert.deepEqual([line.complete, line.steps.map(s => s.step).join(' ')], [true, 'vision_need prescription lens_type light_treatment thickness addon protection_plan']);
  assert.equal(line.price.lenses.list_cents, 54000 + 4000 + 56000 + 15000);
  assert.equal(line.price.lenses.price_cents, sixty(54000) + sixty(4000) + sixty(56000) + sixty(15000));
  assert.deepEqual(line.notices.map(n => n.code), ['prescription_send_later']);
  assert.match(line.notices[0].message, /after 10 days is cancelled/);
  // With no prescription on file every thickness can be chosen.
  assert.ok(step(line, 'thickness').options.every(o => o.available));
  // A new lens type asks for the thickness again: it is priced per lens type.
  const again = f.call(T + 'cart.set_lenses', {line_id:id, lens_type:'clear'}).line;
  assert.deepEqual([again.lenses.thickness, again.lenses.light_treatment, again.lenses.addon, again.next_step], [null, null, 'ar_premium', 'thickness']);
  // A new vision need starts the lenses over.
  assert.deepEqual(f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'single_vision'}).line.lenses, {vision_need:'single_vision', lens_type:null, light_treatment:null, thickness:null, addon:null, protection_plan:null});
});

test('progressive lenses need an ADD; single vision with an ADD is allowed with a notice', () => {
  const f = fixture(), id = start(f);
  f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'progressive'});
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-1'})), 'add_required');
  const ok = f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-4'}).line;
  assert.deepEqual([ok.prescription.prescription_id, ok.notices], ['rx-4', []]);
  assert.equal(opt(ok, 'lens_type', 'clear').list_price_cents, 30000);
  // The other order: the prescription first, then the vision need.
  const id2 = start(f);
  f.call(T + 'cart.set_prescription', {line_id:id2, prescription_id:'rx-1'});
  assert.equal(opt(every(f)[1], 'vision_need', 'progressive').available, false);
  assert.equal(code(() => f.call(T + 'cart.set_lenses', {line_id:id2, vision_need:'progressive'})), 'add_required');
  assert.equal(f.data.cart.lines[1].lenses, null);
  const single = f.call(T + 'cart.set_prescription', {line_id:id2, prescription_id:'rx-4'}).line;
  assert.deepEqual(f.call(T + 'cart.set_lenses', {line_id:id2, vision_need:'single_vision'}).line.notices.map(n => n.code), ['add_on_prescription_single_vision_selected']);
  assert.equal(single.prescription.prescription_id, 'rx-4');
  // A correction that would break a pair in the bag is refused.
  assert.equal(code(() => f.call(T + 'prescriptions.update', {id:'rx-4', right:EYE(1), left:EYE(1.25)})), 'add_required');
  // A pair in the bag holds its prescription; an unfinished pair gives it up when it is removed.
  f.call(T + 'cart.set_lenses', {line_id:id2, lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false, add_to_bag:true});
  assert.match(message(() => f.call(T + 'prescriptions.remove', {id:'rx-4'})), /is chosen for line-2 in the bag\. To correct a value, edit the prescription/);
  assert.equal(code(() => f.call(T + 'prescriptions.remove', {id:'rx-4'})), 'prescription_in_use');
  f.call(T + 'cart.clear', {line_id:id2});
  assert.equal(f.call(T + 'prescriptions.remove', {id:'rx-4'}).outcome, 'removed');
  assert.deepEqual([f.data.cart.lines.length, f.data.cart.lines[0].line_id, f.data.cart.lines[0].prescription], [1, id, null]);
});

test('a prescription the store cannot fill online is refused for the pair', () => {
  const f = fixture(), id = start(f);
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-2'})), 'prescription_expired');
  const prism = f.call(T + 'prescriptions.add', RX({prism:true})).id, strong = f.call(T + 'prescriptions.add', RX({right:EYE(-21)})).id;
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:prism})), 'in_store_only');
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:strong})), 'in_store_only');
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-99'})), 'not_found');
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:id})), 'invalid_arguments');
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-1', send_later:true})), 'invalid_arguments');
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:'line-9', send_later:true})), 'not_found');
  assert.equal(f.data.cart.lines[0].prescription, null);
  // A prescription that expires while the pair waits in the bag shows as a problem of the pair.
  f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-4'});
  const later = fixture({clock:'2027-06-06T09:00:00-04:00', patch:d => {d.cart.lines.push({line_id:'line-1', frame_id:FULL[0].frame_id, color_id:FULL[1].color_id, prescription:{kind:'saved', prescription_id:'rx-4'}, lenses:null, in_bag:false, added_at:'2027-01-12T09:00:00-05:00', updated_at:'2027-01-12T09:00:00-05:00'});}});
  assert.deepEqual(every(later)[0].problems.map(p => p.code), ['prescription_expired']);
});

test('a thickness must suit the prescription, as the store states for each index', () => {
  const f = fixture(), id = start(f);
  const strong = f.call(T + 'prescriptions.add', RX({right:EYE(-6, -0.5, 90), left:EYE(-5.75)})).id;     // strongest power 6.50
  f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'single_vision', lens_type:'clear'});
  const line = f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:strong}).line;
  assert.deepEqual(step(line, 'thickness').options.map(o => [o.value, o.available]), [['1.50', false], ['1.59', false], ['1.67', true], ['1.74', true]]);
  assert.match(opt(line, 'thickness', '1.59').reason, /strongest power is 6.50/);
  assert.equal(code(() => f.call(T + 'cart.set_lenses', {line_id:id, thickness:'1.59'})), 'lens_not_suitable');
  assert.equal(f.call(T + 'cart.set_lenses', {line_id:id, thickness:'1.67'}).line.lenses.thickness, '1.67');
  // Choosing a stronger prescription clears a thickness that no longer suits, and says so.
  const id2 = start(f);
  f.call(T + 'cart.set_prescription', {line_id:id2, prescription_id:'rx-3'});
  f.call(T + 'cart.set_lenses', {line_id:id2, vision_need:'single_vision', lens_type:'clear', thickness:'1.50'});
  const swapped = f.call(T + 'cart.set_prescription', {line_id:id2, prescription_id:strong});
  assert.deepEqual([swapped.cleared, swapped.line.lenses.thickness, swapped.line.next_step], [['thickness'], null, 'thickness']);
  // A correction that would leave a pair with an unsuitable thickness is refused.
  assert.equal(code(() => f.call(T + 'prescriptions.update', {id:strong, right:EYE(-7.5), left:EYE(-7.25)})), 'lens_not_suitable');
});

test('non-prescription lenses and frame only ask for fewer steps', () => {
  const f = fixture(), id = start(f);
  let line = f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'non_prescription'}).line;
  assert.deepEqual(line.steps.map(s => s.step), ['vision_need', 'lens_type', 'protection_plan']);
  assert.deepEqual(step(line, 'lens_type').options.map(o => [o.value, o.list_price_cents, o.price_cents]), [['clear', 0, 0], ['blue_light', 10000, 6000], ['light_responsive', 21000, 12600]]);
  assert.equal(code(() => f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-1'})), 'prescription_not_needed');
  assert.equal(code(() => f.call(T + 'cart.set_lenses', {line_id:id, lens_type:'clear', thickness:'1.59'})), 'invalid_lenses');
  assert.equal(code(() => f.call(T + 'cart.set_lenses', {line_id:id, lens_type:'clear', light_treatment:'gen_s'})), 'invalid_lenses');
  line = f.call(T + 'cart.set_lenses', {line_id:id, lens_type:'light_responsive'}).line;
  assert.deepEqual([line.steps.map(s => s.step).join(' '), line.next_step], ['vision_need lens_type light_treatment protection_plan', 'light_treatment']);
  line = f.call(T + 'cart.set_lenses', {line_id:id, light_treatment:'gen_s', protection_plan:false}).line;
  assert.deepEqual([line.complete, line.price.lenses.list_cents, line.price.lenses.price_cents, line.price.frame.price_cents], [true, 21000, 12600, sixty(FULL[1].list_price_cents)]);
  // Frame only: one step, no lenses, and no offer on the frame.
  const id2 = start(f);
  assert.equal(code(() => f.call(T + 'cart.set_lenses', {line_id:id2, lens_type:'clear'})), 'invalid_lenses');          // the vision need comes first
  const only = f.call(T + 'cart.set_lenses', {line_id:id2, vision_need:'frame_only'}).line;
  assert.deepEqual([only.complete, only.steps.length, only.price.lenses, only.price.frame.price_cents, only.price.frame.promotion_id], [true, 1, null, FULL[1].price_cents, null]);
  assert.equal(code(() => f.call(T + 'cart.set_lenses', {line_id:id2, vision_need:'frame_only', lens_type:'clear'})), 'invalid_lenses');
  // Switching a pair with a prescription to non-prescription lenses lets the prescription go.
  const id3 = start(f);
  f.call(T + 'cart.set_lenses', {line_id:id3, vision_need:'single_vision'}); f.call(T + 'cart.set_prescription', {line_id:id3, prescription_id:'rx-1'});
  assert.equal(f.call(T + 'cart.set_lenses', {line_id:id3, vision_need:'non_prescription'}).line.prescription, null);
});

test('promotions: the frame pays the lower of its own sale price and the offer, and a code changes the lenses only', () => {
  const f = fixture(), id = start(f, DEEP);
  let line = f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'non_prescription', lens_type:'blue_light', protection_plan:false, add_to_bag:true}).line;
  assert.deepEqual([line.price.frame.price_cents, line.price.frame.promotion_id, line.price.lenses.promotion_id], [DEEP[1].price_cents, null, 'promo-pair-40']);   // its own sale is deeper than 40%
  assert.equal(code(() => f.call(T + 'cart.apply_promo', {code:'NOSUCH'})), 'unknown_promo');
  assert.equal(code(() => f.call(T + 'cart.apply_promo', {code:'SPRING15'})), 'promo_ended');
  const applied = f.call(T + 'cart.apply_promo', {code:'lenses50'});
  assert.deepEqual([applied.outcome, applied.cart.promo, applied.cart.lines[0].price.lenses.price_cents, applied.cart.lines[0].price.lenses.promotion_label],
    ['applied', {code:'LENSES50', promotion_id:'promo-lenses-50', name:'Half off lenses'}, 5000, '50% off: Half off lenses']);
  assert.equal(opt(applied.cart.lines[0], 'lens_type', 'light_responsive').price_cents, 10500);
  assert.equal(f.call(T + 'cart.apply_promo', {code:'LENSES50'}).outcome, 'unchanged');
  assert.deepEqual([f.call(T + 'cart.apply_promo', {code:null}).outcome, f.call(T + 'cart.apply_promo', {code:null}).outcome], ['removed', 'unchanged']);
  // Removing one pair, then emptying the bag.
  const id2 = start(f);
  f.call(T + 'cart.apply_promo', {code:'LENSES50'});
  const one = f.call(T + 'cart.clear', {line_id:id});
  assert.deepEqual([one.outcome, one.cart.lines.map(l => l.id), one.cart.drafts.map(l => l.id), one.cart.promo.code], ['line_removed', [], [id2], 'LENSES50']);
  assert.equal(code(() => f.call(T + 'cart.clear', {line_id:id})), 'not_found');
  const none = f.call(T + 'cart.clear');
  assert.deepEqual([none.outcome, none.cart.count, none.cart.promo, none.cart.total_cents], ['emptied', 0, null, 0]);
});

test('cart.set_frame: a new pair, another color for a pair, a color no longer sold, and a full bag', () => {
  const f = fixture(), [A, x] = FULL, other = A.colors.find(y => y.color_id !== x.color_id) || x;
  const id = start(f);
  assert.equal(id, 'line-1');
  const changed = f.call(T + 'cart.set_frame', {line_id:id, frame_id:A.frame_id, color_id:other.color_id});
  assert.deepEqual([changed.outcome, changed.line.color_id, changed.line.frame.color_name], ['changed', other.color_id, other.name]);
  assert.equal(code(() => f.call(T + 'cart.set_frame', {frame_id:'frm-nothing-50', color_id:'black'})), 'not_found');
  assert.equal(code(() => f.call(T + 'cart.set_frame', {frame_id:A.frame_id, color_id:'no-such-color'})), 'unknown_color');
  assert.equal(code(() => f.call(T + 'cart.set_frame', {line_id:'line-9', frame_id:A.frame_id, color_id:x.color_id})), 'not_found');
  f.event({event_id:'evt-1', at:'2027-01-13T08:00:00-05:00', operation:'catalog.stock_changed', payload:{frame_id:A.frame_id, color_id:other.color_id, state:'discontinued'}});
  assert.deepEqual(every(f)[0].problems.map(p => p.code), ['out_of_stock']);
  assert.equal(code(() => f.call(T + 'cart.set_frame', {frame_id:A.frame_id, color_id:other.color_id})), 'out_of_stock');
  f.event({event_id:'evt-2', at:'2027-01-13T09:00:00-05:00', operation:'catalog.stock_changed', payload:{frame_id:A.frame_id, color_id:other.color_id, state:'backordered', available_on:'2027-02-22'}});
  assert.deepEqual(every(f)[0].notices.map(n => n.code), ['backordered']);
  // Ten pairs at most, drafts included. The same frame and color asked for again is the same draft, so ten different colors.
  const others = pairs.filter(([g, y]) => !(g.frame_id === A.frame_id && (y.color_id === x.color_id || y.color_id === other.color_id)));
  for (let i = 0; f.data.cart.lines.length < 10; i++) start(f, others[i]);
  assert.equal(code(() => start(f, others[12])), 'cart_full');
  assert.deepEqual([f.call(T + 'account.get').account.bag, f.call(T + 'account.get').account.drafts], [0, 10]);   // ten drafts, and nothing in the bag
});

test('nothing is in the bag before "Add to bag": a pair is a draft until it is added, and a draft is not counted, does not block checkout and takes no benefit', () => {
  const f = fixture(), get = () => f.call(T + 'cart.get').cart, account = () => f.call(T + 'account.get').account;
  // "Select lenses" pressed twice starts one draft, and nothing is in the bag.
  const first = f.call(T + 'cart.set_frame', {frame_id:FULL[0].frame_id, color_id:FULL[1].color_id}), again = f.call(T + 'cart.set_frame', {frame_id:FULL[0].frame_id, color_id:FULL[1].color_id});
  assert.deepEqual([first.outcome, again.outcome, again.id, f.data.cart.lines.length], ['added', 'resumed', first.id, 1]);
  let cart = get();
  assert.deepEqual([cart.count, cart.draft_count, cart.lines, cart.drafts.map(d => [d.id, d.in_bag, d.complete, d.next_step]), cart.total_cents, cart.ready, account().bag, account().drafts], [0, 1, [], [[first.id, false, false, 'vision_need']], 0, false, 0, 1]);
  // Adding a pair with a step still open is refused and names the step.
  const id = first.id;
  assert.equal(code(() => f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'single_vision', add_to_bag:true})), 'pair_incomplete');
  assert.equal(f.data.cart.lines[0].lenses, null);                                                    // nothing was changed
  f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'single_vision', lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false});
  assert.equal(code(() => f.call(T + 'cart.set_lenses', {line_id:id, add_to_bag:true})), 'pair_incomplete');                 // the prescription is still open
  // Every step chosen: still a draft, with its price. "Add to bag" puts it in the bag.
  const ready = f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-1'}).line;
  assert.deepEqual([ready.complete, ready.in_bag, get().count, get().draft_count, get().ready, account().bag], [true, false, 0, 1, false, 0]);
  const added = f.call(T + 'cart.set_lenses', {line_id:id, add_to_bag:true}).line;
  cart = get();
  assert.deepEqual([added.in_bag, cart.count, cart.draft_count, cart.lines.map(l => l.id), cart.ready, cart.total_cents, account().bag], [true, 1, 0, [id], true, ready.price.total_cents, 1]);
  // A pair left unfinished (the lens page closed, or Back) is a draft beside the bag: checkout goes ahead without it.
  const left = start(f, pairs.find(([g]) => g.frame_id !== FULL[0].frame_id));
  f.call(T + 'cart.set_lenses', {line_id:left, vision_need:'single_vision'});
  cart = get();
  assert.deepEqual([cart.count, cart.draft_count, cart.ready, cart.total_cents], [1, 1, true, cart.lines[0].price.total_cents]);
  // A pair of the bag taken back to an open step is out of the bag until that step is chosen again; it need not be added twice.
  f.call(T + 'cart.set_lenses', {line_id:id, lens_type:'blue_light'});
  assert.deepEqual([get().count, get().draft_count, get().ready], [0, 2, false]);
  f.call(T + 'cart.set_lenses', {line_id:id, thickness:'1.50'});
  assert.deepEqual([get().count, get().lines[0].id], [1, id]);
  // The last choice and "Add to bag" in one call, and the prescription chosen last.
  const one = start(f, pairs.find(([g]) => ![FULL[0].frame_id, f.data.cart.lines[1].frame_id].includes(g.frame_id)));
  assert.equal(f.call(T + 'cart.set_lenses', {line_id:one, vision_need:'frame_only', add_to_bag:true}).line.in_bag, true);
  f.call(T + 'cart.set_lenses', {line_id:left, lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false});
  assert.equal(f.call(T + 'cart.set_prescription', {line_id:left, send_later:true, add_to_bag:true}).line.in_bag, true);
  assert.deepEqual([get().count, get().draft_count], [3, 0]);
  // An older draft never takes the insurance benefit from the pair in the bag (the abandoned first pair of the review).
  const g = fixture(), draft = g.call(T + 'cart.set_frame', {frame_id:FULL[0].frame_id, color_id:FULL[1].color_id}).id;
  g.call(T + 'insurance.check', {plan_id:'plan-brightwell', first_name:'Tamsin', last_name:'Okoye', date_of_birth:'1988-04-19', zip_code:'98107'});
  const other = pairs.find(([h]) => h.frame_id !== FULL[0].frame_id), real = start(g, other);
  g.call(T + 'cart.set_lenses', {line_id:real, vision_need:'single_vision', lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false});
  const bagged = g.call(T + 'cart.set_prescription', {line_id:real, prescription_id:'rx-1', add_to_bag:true}).line;
  assert.deepEqual([bagged.in_bag, bagged.price.coverage, bagged.price.frame.plan_paid_cents > 0], [true, 'benefit', true]);
  const view = g.call(T + 'cart.get').cart;
  assert.deepEqual([view.lines.map(l => l.id), view.drafts.map(d => [d.id, d.price.coverage]), view.plan_paid_cents], [[real], [[draft, 'additional']], bagged.price.plan_paid_cents]);
  // Checkout orders the pair in the bag, and the draft stays a draft.
  const o = g.call(T + 'checkout.confirm', {id:g.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'}).id}).order;
  assert.deepEqual([o.lines.length, o.lines[0].line_id, g.data.cart.lines.map(l => l.line_id), g.call(T + 'cart.get').cart.count], [1, real, [draft], 0]);
  assert.equal(g.call(T + 'cart.clear', {line_id:draft}).cart.draft_count, 0);
});

test('events: a verification result by selector and by name, and a price change of each kind', () => {
  const f = fixture(), at = n => '2027-01-1' + n + 'T10:00:00-05:00';
  const verify = (n, payload) => f.event({event_id:'evt-' + n, at:at(n), operation:'prescription.verification_result', payload});
  const added = f.call(T + 'prescriptions.add', RX({wearer_id:'wearer-dayo', right:EYE(1.5), left:EYE(1.5)})).id;
  verify(3, {prescription:'newest_unverified', wearer_id:'wearer-dayo', result:'verified', method:'document'});
  assert.deepEqual(f.data.prescriptions.filter(r => r.wearer_id === 'wearer-dayo').map(r => [r.prescription_id, r.status]), [['rx-3', 'unverified'], [added, 'verified']]);   // the newer of the two
  assert.deepEqual(f.logs.at(-1).details, {record_id:added, selector:'newest_unverified', fitted:2, result:'verified', orders_held:[]});
  verify(4, {prescription:'newest_unverified', wearer_id:'wearer-ngozi', result:'verified', method:'prescriber'});   // she has none waiting
  assert.deepEqual([f.logs.at(-1).step, f.logs.at(-1).details.reason], [T + 'event_skipped', 'no_match']);
  verify(5, {prescription:'rx-1', result:'verified', method:'prescriber'});                                        // already decided
  assert.equal(f.logs.at(-1).details.reason, 'already_decided');
  const theirs = {right:EYE(1.25), left:EYE(1.75, -0.5, 10), pd:{single:null, right:29.5, left:30}};
  verify(6, {prescription:'rx-3', result:'mismatch', method:'prescriber', prescriber_values:theirs});
  const r = f.call(T + 'prescriptions.get', {id:'rx-3'}).prescription;
  assert.deepEqual([r.status, r.status_label, r.verification.prescriber_values.left.sphere, r.left.sphere], ['mismatch', 'Does not match the prescriber\'s record', 1.75, 1.5]);
  assert.equal(code(() => verify(7, {prescription:'rx-99', result:'verified', method:'document'})), 'unknown_record');
  assert.equal(code(() => verify(7, {prescription:'newest_unverified', wearer_id:'wearer-nobody', result:'verified', method:'document'})), 'unknown_record');
  // A pair with the mismatched prescription carries a notice.
  const id = start(f);
  assert.deepEqual(f.call(T + 'cart.set_prescription', {line_id:id, prescription_id:'rx-3'}).line.notices.map(n => n.code), ['prescription_mismatch']);
  // Prices: a lens price, a frame color's price, and the offer ending.
  const price = (n, payload) => f.event({event_id:'evt-' + n, at:at(n), operation:'catalog.price_changed', payload});
  f.call(T + 'cart.set_lenses', {line_id:id, vision_need:'single_vision', lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false});
  price(7, {price_id:'type:single_vision:clear', price_cents:17000});
  assert.equal(every(f)[0].price.lenses.list_cents, 17000);
  const [A, x] = FULL, lead = A.colors[0] === x;
  price(8, {frame_id:A.frame_id, color_id:x.color_id, price_cents:x.list_price_cents + 1000});
  const after = f.call(T + 'frames.get', {id:A.frame_id}).frame, color = after.colors.find(y => y.color_id === x.color_id);
  assert.deepEqual([color.price_cents, color.list_price_cents, color.on_sale], [x.list_price_cents + 1000, x.list_price_cents + 1000, false]);
  if (lead) assert.equal(after.price_cents, x.list_price_cents + 1000);
  price(9, {promotion_id:'promo-pair-40', state:'ended'});
  const plain = every(f)[0].price;
  assert.deepEqual([plain.frame.promotion_id, plain.lenses.promotion_id, plain.total_cents, plain.on_sale], [null, null, x.list_price_cents + 1000 + 17000, false]);
  for (const bad of [{}, {price_id:'plan'}, {promotion_id:'promo-pair-40', price_cents:5}, {frame_id:A.frame_id, price_cents:5}, {price_id:'plan', promotion_id:'promo-pair-40', price_cents:5}])
    assert.equal(code(() => price(9, bad)), 'invalid_event', JSON.stringify(bad));
  assert.equal(code(() => price(9, {price_id:'no-such-row', price_cents:5})), 'unknown_record');
  assert.equal(code(() => price(9, {promotion_id:'promo-none', state:'ended'})), 'unknown_record');
});

test('every new operation answers signed_out while the session is expired', () => {
  const f = fixture();
  f.event({event_id:'evt-1', at:'2027-01-13T08:00:00-05:00', operation:'account.session_expired', payload:{account_id:S.account_id}});
  for (const [name, args] of [['prescriptions.list', {}], ['prescriptions.get', {id:'rx-1'}], ['prescriptions.add', RX()], ['prescriptions.remove', {id:'rx-2'}], ['cart.get', {}],
    ['cart.set_frame', {frame_id:FULL[0].frame_id, color_id:FULL[1].color_id}], ['cart.apply_promo', {code:'LENSES50'}], ['cart.clear', {}]]) assert.equal(code(() => f.call(T + name, args)), 'signed_out', name);
});

test('the seed check refuses broken prescriptions, an incomplete price list and a bag that points nowhere', () => {
  const refuses = patch => code(() => fixture({patch}));
  assert.equal(refuses(d => {d.prescriptions[0].right.axis = null;}), 'invalid_seed');                       // a cylinder and no axis
  assert.equal(refuses(d => {d.prescriptions[0].wearer_id = 'wearer-nobody';}), 'invalid_seed');
  assert.equal(refuses(d => {d.prescriptions[2].status = 'verified';}), 'invalid_seed');                       // verified with no result on file
  assert.equal(refuses(d => {d.prescriptions[1].prescription_id = 'rx-1';}), 'invalid_seed');
  assert.equal(refuses(d => {d.lens_catalog.prices = d.lens_catalog.prices.filter(p => p.price_id !== 'addon:ar_premium');}), 'invalid_seed');
  assert.equal(refuses(d => {d.lens_catalog.prices.push({...d.lens_catalog.prices[0], price_id:'type:again'});}), 'invalid_seed');
  assert.equal(refuses(d => {d.promotions[2].code = 'lenses50';}), 'invalid_seed');
  assert.equal(refuses(d => {d.cart.promo_code = 'NOSUCH';}), 'invalid_seed');
  const line = over => ({line_id:'line-1', frame_id:FULL[0].frame_id, color_id:FULL[1].color_id, prescription:null, lenses:null, in_bag:false, added_at:'2027-01-12T09:00:00-05:00', updated_at:'2027-01-12T09:00:00-05:00', ...over});
  assert.equal(refuses(d => {d.cart.lines.push(line({color_id:'no-such-color'}));}), 'invalid_seed');
  assert.equal(refuses(d => {d.cart.lines.push(line({prescription:{kind:'saved', prescription_id:'rx-99'}}));}), 'invalid_seed');
  assert.equal(refuses(d => {d.cart.lines.push(line({lenses:{vision_need:'frame_only', lens_type:'clear', light_treatment:null, thickness:null, addon:null, protection_plan:null}}));}), 'invalid_seed');
  assert.equal(refuses(d => {d.cart.lines.push(line());}), null);                                              // a pair waiting for its lenses is a valid seed
});
