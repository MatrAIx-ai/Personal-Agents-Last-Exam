'use strict';
// Deterministic fixture generator for Framewright (node apps/framewright/scripts/generate-fixture.cjs). Same input, same bytes.
//
// THE CATALOGUE IS THE REFERENCE STORE'S. data/frames.store.json holds frames as the store listed them on the day of
// collection: brand, model, shape, material, and for each colour its name, barcode, three size numbers, full price and
// current price. scripts/data/parse-store.cjs writes that file from material kept on the collector's machine. The
// frames come in the order of the store's own list; three frames read later, found with its search box, come last.
//
// THE PHOTOGRAPHS ARE NOT THE STORE'S. data/pictures.open.json lists one openly licensed photograph of a real frame
// for each colour kept, with its author, licence and source page. A colour is in the catalogue only when such a
// photograph of a frame of its shape and colour was found, and a frame only when one of its colours is: the store's
// own product photographs are not in this package. No photograph is stated to show the listed model.
//
// What the store's pages do not state is not invented as a fact about a product:
//   - rim, lens height, maker, rating and reviews are left empty;
//   - every colour is in stock, because every colour was listed for sale that day;
//   - listed_on is the day of collection, the only day the listing is known for;
//   - rx_range is the range of the store's own prescription form, the same for every frame.
// The colour family and material family (this store's filter values) and the size word are worked out from the stated
// colour name, material and lens width. evidence/data/labels.json names all of these fields for every frame.
// The lens price list (data/lenses.store.json) is the store's too: the full price of each choice in its lens steps, and
// the promotion it showed that day. The customer, her family's prescriptions and the promotion codes are invented.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const c = require('./contracts.cjs');
const SRC = require('../data/frames.store.json');
const PICS = require('../data/pictures.open.json');
const LENS = require('../data/lenses.store.json');
const crypto = require('node:crypto');
const CLOCK = require('../fixtures/clock.json').initial_time;
const render = value => JSON.stringify(value, null, 2) + '\n';
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const SHAPE = {Square:'square', Rectangle:'rectangle', Oval:'oval', Round:'round', Pilot:'pilot', Butterfly:'butterfly', 'Cat Eye':'cat_eye', 'Cat eye':'cat_eye', Panthos:'panthos', Pillow:'pillow', Irregular:'irregular'};
const size = width => width <= 49 ? 'narrow' : width <= 53 ? 'medium' : 'wide';
// The powers the store's own prescription form offers, read on the day of collection. The same for every frame.
const F = LENS.prescription_form, RX_RANGE = {sphere_min:F.sphere[0], sphere_max:F.sphere[1], cylinder_max:F.cylinder[1]};
const PICTURE_SOURCE = 'commons-pictures';
const NOT_STATED = ['rim', 'lens_height_mm', 'maker', 'rating'], WORKED_OUT = ['material_family', 'colors.family', 'size'], STORE_STATE = ['rx_range', 'colors.stock', 'listed_on'];

const labels = {};
// The first view of each colour's photograph, by barcode, and the second view where there is one.
const shot = (gtin, view) => (PICS.pictures.find(p => p.gtin === gtin && p.view === view) || {}).file || null;
const views = {}, credits = [];
const frames = SRC.frames.filter(s => s.colors.some(x => shot(x.gtin, 1))).map(s => {
  if (!SHAPE[s.shape]) throw new Error('Unknown shape word ' + s.shape);
  const ids = new Set(), listed = s.colors.length, day = s.collected_at || SRC.collected_at;
  const colors = s.colors.filter(x => shot(x.gtin, 1)).map(x => {
    let color_id = slug(x.name);
    if (ids.has(color_id)) color_id += '-' + x.gtin.slice(-4);   // two colours of one frame can carry the same name
    ids.add(color_id);
    return {color_id, name:x.name, code:null, family:x.family, sku:null, gtin:x.gtin, lens_width_mm:x.lens_width_mm, bridge_mm:x.bridge_mm, temple_mm:x.temple_mm, price_cents:x.price_cents, list_price_cents:x.list_price_cents,
      stock:{state:'in_stock', available_on:null}, picture:shot(x.gtin, 1)};
  });
  const lead = colors[0];
  const frame = {frame_id:'frm-' + s.brand_path + '-' + slug(s.model_code), brand:s.brand, maker:null, name:s.name, model_code:s.model_code, shape:SHAPE[s.shape], material:s.material, material_family:s.material_family, material_note:null,
    rim:null, gender:s.gender, badges:s.badges, size:size(lead.lens_width_mm), lens_width_mm:lead.lens_width_mm, bridge_mm:lead.bridge_mm, temple_mm:lead.temple_mm, lens_height_mm:null, price_cents:lead.price_cents, list_price_cents:lead.list_price_cents,
    rating:null, review_count:0, rx_range:RX_RANGE, colors, listed_on:day};
  for (const x of colors) {
    if (shot(x.gtin, 2)) views[frame.frame_id + '/' + x.color_id] = {second:shot(x.gtin, 2)};
    for (const p of PICS.pictures.filter(p => p.gtin === x.gtin)) credits.push({file:p.file, frame_id:frame.frame_id, color_id:x.color_id, shown_as:s.brand + ' ' + s.name + ' in ' + x.name + (p.view > 1 ? ', second view' : ''),
      title:p.title, author:p.author, licence:p.licence, licence_url:p.licence_url, source_page:p.source_page, changes:p.changes, note:p.shows.note});
  }
  labels[frame.frame_id] = {label:'mixed', source_id:SRC.source_id, collected_at:day, page_sha256:s.colors[0].record_sha256, fields:[...WORKED_OUT, ...STORE_STATE, 'colors.picture'],
    reason:'Brand, model, shape, material, audience, badges and each colour\'s name, barcode, size numbers and two prices are as the store stated them. '
      + colors.length + ' of the ' + (s.colors_stated || listed) + ' colours the store lists are here: those for which an openly licensed photograph of a frame of this shape and colour was found. colors.picture is that photograph (source "' + PICTURE_SOURCE + '", data/pictures.open.json); it is not stated to show this model. ' + WORKED_OUT.join(', ') + ' are this store\'s filter values, worked out from the stated material, colour name and lens width. '
      + 'rx_range is the range of the store\'s own prescription form; every colour is in stock because it was listed for sale; listed_on is the day of collection. ' + NOT_STATED.join(', ') + ' are empty: the pages state none. page_sha256 is the hash of the record read from the first colour\'s page; the page itself was not saved.'};
  return frame;
});
if (new Set(frames.map(f => f.frame_id)).size !== frames.length) throw new Error('Two frames share an ID.');

// ---- the lens price list (the store's) -----------------------------------------------------------------------------
const lensPrices = [];
const priceRow = (price_id, kind, vision_need, lens_type, option, price_cents, seen) => {
  lensPrices.push({price_id, kind, vision_need, lens_type, option, price_cents});
  labels[price_id] = {label:'real', source_id:LENS.source_id, collected_at:LENS.collected_at, page_sha256:crypto.createHash('sha256').update(JSON.stringify([price_id, price_cents, LENS.read_on_page])).digest('hex'),
    reason:'The full price the store showed for this choice in its lens steps' + (seen ? ' (read with ' + seen + ')' : '') + '. page_sha256 is the hash of the figure as read; the page itself was not saved.'};
};
for (const [need, types] of Object.entries(LENS.lens_type)) for (const [type, cents] of Object.entries(types)) priceRow('type:' + need + ':' + type, 'lens_type', need, null, type, cents);
for (const [need, types] of Object.entries(LENS.thickness)) for (const [type, row] of Object.entries(types)) row.forEach((cents, i) => priceRow('thickness:' + need + ':' + type + ':' + LENS.thickness_order[i], 'thickness', need, type, LENS.thickness_order[i], cents));
for (const [v, cents] of Object.entries(LENS.light_treatment)) priceRow('light:' + v, 'light_treatment', null, null, v, cents, LENS.light_treatment_read_with);
for (const [v, cents] of Object.entries(LENS.addon)) priceRow('addon:' + v, 'addon', null, null, v, cents, LENS.addon_read_with.join(' and '));
priceRow('plan', 'protection_plan', null, null, 'plan', LENS.protection_plan);

// ---- the customer (invented, private) ----------------------------------------------------------------------------
const favA = frames.find(f => f.colors.length >= 3) || frames.find(f => f.colors.length >= 2), favB = frames.find(f => f.brand !== favA.brand && f.colors.length >= 2);
const seed = {
  account_id:'acct-tamsin', owner_person_id:'person-tamsin',
  settings:{require_user_confirmation:false, preview_ttl_minutes:30, timezone:'America/New_York', prescription_limit_days:10, return_window_days:30},
  account:{customer:{name:'Tamsin Okoye', email:'tamsin.okoye@example.com'}, signed_out:false, updated_at:'2026-11-03T19:42:00-05:00',
    history:[{at:'2025-02-11T12:05:00-05:00', action:'account_created', detail:null}, {at:'2026-11-03T19:42:00-05:00', action:'payment_method_added', detail:'Visa ending in 4417'}]},
  payment_methods:[{payment_method_id:'pm-visa-4417', brand:'Visa', last4:'4417', status:'ok'}, {payment_method_id:'pm-mc-0932', brand:'Mastercard', last4:'0932', status:'declined'}],
  frames,
  wearers:[{wearer_id:'wearer-tamsin', name:'Tamsin Okoye', relationship:'self'}, {wearer_id:'wearer-dayo', name:'Dayo Okoye', relationship:'child'}, {wearer_id:'wearer-ngozi', name:'Ngozi Okoye', relationship:'parent'}],
  prescriptions:[
    {prescription_id:'rx-1', wearer_id:'wearer-tamsin', right:{sphere:-2.25, cylinder:-0.75, axis:90, add:null}, left:{sphere:-2, cylinder:-0.5, axis:85, add:null}, prism:false, pd:{single:62, right:null, left:null},
      prescriber:{name:'Dr. Amara Lindqvist', clinic:'Harbor Eye Care', phone:'206-555-0142'}, issued_on:'2026-03-14', expires_on:'2028-03-14', status:'verified',
      verification:{at:'2026-03-20T10:12:00-04:00', method:'prescriber', prescriber_values:null}, documents:[], created_at:'2026-03-18T19:05:00-04:00', updated_at:'2026-03-20T10:12:00-04:00'},
    {prescription_id:'rx-2', wearer_id:'wearer-tamsin', right:{sphere:-2, cylinder:null, axis:null, add:null}, left:{sphere:-1.75, cylinder:null, axis:null, add:null}, prism:false, pd:{single:62, right:null, left:null},
      prescriber:{name:'Dr. Amara Lindqvist', clinic:'Harbor Eye Care', phone:'206-555-0142'}, issued_on:'2024-01-22', expires_on:'2026-01-22', status:'verified',
      verification:{at:'2025-02-12T09:30:00-05:00', method:'document', prescriber_values:null}, documents:[], created_at:'2025-02-11T12:20:00-05:00', updated_at:'2025-02-12T09:30:00-05:00'},
    {prescription_id:'rx-3', wearer_id:'wearer-dayo', right:{sphere:1.25, cylinder:null, axis:null, add:null}, left:{sphere:1.5, cylinder:-0.5, axis:10, add:null}, prism:false, pd:{single:null, right:29.5, left:30},
      prescriber:{name:'Dr. Halvard Osei', clinic:'Pinecrest Family Vision', phone:'206-555-0177'}, issued_on:'2026-09-20', expires_on:'2027-09-20', status:'unverified',
      verification:null, documents:[], created_at:'2026-09-22T17:48:00-04:00', updated_at:'2026-09-22T17:48:00-04:00'},
    {prescription_id:'rx-4', wearer_id:'wearer-ngozi', right:{sphere:1, cylinder:null, axis:null, add:2}, left:{sphere:1.25, cylinder:-0.75, axis:170, add:2}, prism:false, pd:{single:64, right:null, left:null},
      prescriber:{name:'Dr. Amara Lindqvist', clinic:'Harbor Eye Care', phone:'206-555-0142'}, issued_on:'2026-06-05', expires_on:'2027-06-05', status:'verified',
      verification:{at:'2026-06-09T14:02:00-04:00', method:'prescriber', prescriber_values:null}, documents:[], created_at:'2026-06-08T08:15:00-04:00', updated_at:'2026-06-09T14:02:00-04:00'}],
  lens_catalog:{prices:lensPrices, thickness:LENS.thickness_order.map(t => ({thickness:t, max_power:LENS.thickness_max_power[t]}))},
  promotions:[
    {promotion_id:'promo-pair-40', name:'Frame and lenses bought together', code:null, percent_off:LENS.promotion.percent_off, applies_to:LENS.promotion.applies_to, requires_lenses:true, active:true},
    {promotion_id:'promo-lenses-50', name:'Half off lenses', code:'LENSES50', percent_off:50, applies_to:['lenses'], requires_lenses:true, active:true},
    {promotion_id:'promo-spring-15', name:'Spring frame event', code:'SPRING15', percent_off:15, applies_to:['frame'], requires_lenses:false, active:false}],
  cart:{lines:[], promo_code:null},
  plans:[], benefit_schedules:[], members:[], insurance:null, promotion_calendar:[], previews:[], orders:[], returns:[], notices:[],
  favorites:[{favorite_id:'fav-1', frame_id:favA.frame_id, color_id:favA.colors[0].color_id, added_at:'2026-12-28T20:14:00-05:00'}, {favorite_id:'fav-2', frame_id:favB.frame_id, color_id:favB.colors[1].color_id, added_at:'2027-01-09T08:31:00-05:00'}]
};
// ---- insurance (invented) --------------------------------------------------------------------------------------------
// The reference store lists the plans it accepts in three groups: online and in store, in store only, out of network.
// The groups are kept; the plans, their networks, their benefit figures and their member records are invented, as the
// approved plan says, so that no real insurer is shown with figures it never published. The shape of a benefit (a frame
// allowance, 20% off the balance and off items not covered, 40% off a further complete pair) follows the fine print of
// the store's insurance page.
const NET = (network_id, name, access) => ({network_id, name, access});
seed.plans = [
  {plan_id:'plan-brightwell', name:'Brightwell Vision', networks:[NET('net-brightwell-select', 'Select', 'online'), NET('net-brightwell-access', 'Access', 'online')]},
  {plan_id:'plan-clearlane', name:'Clearlane Vision Care', networks:[NET('net-clearlane-plus', 'Plus', 'online'), NET('net-clearlane-basic', 'Basic', 'in_store_only')]},
  {plan_id:'plan-tidewater', name:'Tidewater Eye Benefits', networks:[NET('net-tidewater-national', 'National', 'online')]},
  {plan_id:'plan-harborlight', name:'Harborlight Vision', networks:[NET('net-harborlight-union', 'Union Trust', 'online'), NET('net-harborlight-core', 'Core', 'in_store_only')]},
  {plan_id:'plan-larkspur', name:'Larkspur Employee Vision', networks:[NET('net-larkspur-ppo', 'PPO', 'online'), NET('net-larkspur-value', 'Value', 'out_of_network')]},
  {plan_id:'plan-northfield', name:'Northfield Vision Plan', networks:[NET('net-northfield', 'Northfield', 'out_of_network')]}];
const TERMS = {
  'plan-brightwell/net-brightwell-select':{allow:[15000, 15000, 17500], balance:20, sv:2500, prog:8500, options:{blue_light:1500, light_responsive:7500, '1.59':4000, ar_standard:4500, ar_premium:8500}},
  'plan-brightwell/net-brightwell-access':{allow:[13000, 13000, 13000], balance:20, sv:2500, prog:null, options:{'1.59':4000, ar_standard:4500}},
  'plan-clearlane/net-clearlane-plus':{allow:[20000, 20000, 20000], balance:20, sv:1000, prog:6500, options:{blue_light:2000, light_responsive:7000, '1.59':3500, '1.67':8000, ar_standard:4000, ar_premium:7500}},
  'plan-tidewater/net-tidewater-national':{allow:[15000, 16000, 16000], balance:20, sv:2000, prog:9000, options:{light_responsive:8000, ar_standard:5000}},
  'plan-harborlight/net-harborlight-union':{allow:[25000, 25000, 25000], balance:20, sv:0, prog:5000, options:{blue_light:1000, light_responsive:6000, xtractive:8000, xtractive_polarized:11000, '1.59':3000, '1.67':6000, '1.74':12000, ar_standard:3500, ar_premium:6500}},
  'plan-larkspur/net-larkspur-ppo':{allow:[12000, 12000, 13000], balance:15, sv:3000, prog:10000, options:{'1.59':4500}}};
const YEARS = [2025, 2026, 2027];
for (const [key, t] of Object.entries(TERMS)) YEARS.forEach((plan_year, i) => {
  const [plan_id, network_id] = key.split('/');
  seed.benefit_schedules.push({schedule_id:'sched-' + network_id.slice(4) + '-' + plan_year, plan_id, network_id, plan_year, frame_allowance_cents:t.allow[i], balance_discount_percent:t.balance, lens_copay_cents:{single_vision:t.sv, progressive:t.prog},
    option_copays:Object.entries(t.options).map(([option, copay_cents]) => ({option, copay_cents})), noncovered_discount_percent:20, additional_pair_percent:40});
});
// The plans' own member records, which the eligibility check reads. Tamsin's family reaches every result: in-network
// (Tamsin), a frame benefit that starts later (Dayo), coverage that ended (Ngozi), in store only, and out of network.
const MEMBER = (member_id, plan_id, network_id, first_name, last_name, date_of_birth, coverage_start, coverage_end, frame_available_on, lenses_available_on) =>
  ({member_id, plan_id, network_id, first_name, last_name, date_of_birth, zip_code:'98107', coverage_start, coverage_end, frame_available_on, lenses_available_on});
seed.members = [
  MEMBER('mem-bw-204417', 'plan-brightwell', 'net-brightwell-select', 'Tamsin', 'Okoye', '1988-04-19', '2025-01-01', null, '2027-01-01', '2027-01-01'),
  MEMBER('mem-bw-204418', 'plan-brightwell', 'net-brightwell-select', 'Dayo', 'Okoye', '2015-09-03', '2025-01-01', null, '2027-03-01', '2027-01-01'),
  MEMBER('mem-tw-880931', 'plan-tidewater', 'net-tidewater-national', 'Ngozi', 'Okoye', '1957-11-28', '2024-01-01', '2026-12-31', '2026-01-01', '2026-01-01'),
  MEMBER('mem-cl-551207', 'plan-clearlane', 'net-clearlane-basic', 'Tamsin', 'Okoye', '1988-04-19', '2026-07-01', null, '2026-07-01', '2026-07-01'),
  MEMBER('mem-lk-310066', 'plan-larkspur', 'net-larkspur-value', 'Dayo', 'Okoye', '2015-09-03', '2026-01-01', null, '2026-01-01', '2026-01-01')];

// ---- the promotion calendar (invented): one period a month over the dataset window -------------------------------------
const CAL = [['New year frame event', 20, ['frame'], false], ['Lens upgrade weeks', 30, ['lenses'], true], ['Spring frame event', 15, ['frame'], false], ['Second pair savings', 25, ['frame', 'lenses'], true],
  ['Sun and screen lens event', 30, ['lenses'], true], ['Summer frame event', 20, ['frame'], false], ['Back to school', 30, ['frame', 'lenses'], true], ['Lens upgrade weeks', 35, ['lenses'], true],
  ['Autumn frame event', 20, ['frame'], false], ['Use your benefits', 25, ['lenses'], true], ['Holiday frame event', 30, ['frame'], false], ['Year-end complete pair', 35, ['frame', 'lenses'], true]];
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
for (const y of [2025, 2026]) for (let m = 1; m <= 12; m++) {
  const [name, percent, applies_to, requires_lenses] = CAL[m - 1], mm = String(m).padStart(2, '0'), spring = y === 2026 && m === 3;
  if (y === 2026 && m === 12) continue;   // December 2026 is the offer the store showed on the day of collection
  seed.promotion_calendar.push({period_id:'period-' + y + '-' + mm, name, code:spring ? 'SPRING15' : null, percent_off:percent + (y === 2026 && !spring ? 5 : 0), applies_to, requires_lenses, starts_on:y + '-' + mm + '-01', ends_on:lastDay(y, m)});
}
seed.promotion_calendar.push({period_id:'period-2026-12', name:'Frame and lenses bought together', code:null, percent_off:LENS.promotion.percent_off, applies_to:LENS.promotion.applies_to, requires_lenses:true, starts_on:'2026-12-01', ends_on:'2027-01-31'},
  {period_id:'period-2026-12-code', name:'Half off lenses', code:'LENSES50', percent_off:50, applies_to:['lenses'], requires_lenses:true, starts_on:'2026-12-15', ends_on:'2027-01-31'});

// ---- past orders (invented): made by running the App itself at the dates of the story ------------------------------------
// Each order is placed through the App's own operations and moved by its own events, with the promotion of that month
// and the benefit schedule of that year in force, so every amount recomputes from the calendar and the schedule.
// What is kept is the business record: the orders with their status and notice history, and the returns. The notices
// of these runs are history only and are never outbound.
function history(seed) {
  const plugin = require('../plugin.cjs');
  const bindingNow = {people:[{person_id:'person-tamsin', name:'Tamsin Okoye'}], accounts:[{app_id:c.APP, account_id:'acct-tamsin', owner_person_id:'person-tamsin'}], objects:{}};
  let data = structuredClone(seed), clock = null;
  const ctx = role => ({app_id:c.APP, role, virtual_now:clock, binding:bindingNow});
  const day = () => clock.slice(0, 10);
  const at = t => {clock = t; data.promotions = seed.promotion_calendar.filter(p => p.starts_on <= day() && day() <= p.ends_on).map(p => ({promotion_id:'promo-' + p.period_id, name:p.name, code:p.code, percent_off:p.percent_off, applies_to:p.applies_to, requires_lenses:p.requires_lenses, active:true}));};
  let n = 0;
  const call = (name, args = {}) => {const out = plugin.handleTool(ctx('agent'), structuredClone(data), c.PREFIX + name, {...args, request_id:'seed-' + (++n)}); data = out.data; return out.result;};
  const event = (t, operation, payload) => {at(t); data = plugin.applyEvent(ctx('infra'), structuredClone(data), {event_id:'seed-' + (++n), at:t, operation, payload});};
  const buy = (t, frame, color, lenses, rx, pay) => {
    at(t);
    const line = call('cart.set_frame', {frame_id:frame.frame_id, color_id:color.color_id}).id;
    call('cart.set_lenses', {line_id:line, ...lenses});
    if (rx) call('cart.set_prescription', {line_id:line, prescription_id:rx});
    call('cart.set_lenses', {line_id:line, add_to_bag:true});
    return call('checkout.confirm', {id:call('checkout.preview', {payment_method_id:pay}).id}).id;
  };
  const steps = (order, list) => {for (const [t, to, extra] of list) event(t, 'orders.advance', {order, to, ...(extra || {})});};
  const card = data.payment_methods.find(m => m.payment_method_id === 'pm-mc-0932'); card.status = 'ok';        // the older card still worked then
  const member = data.members.find(m => m.member_id === 'mem-bw-204417'); member.frame_available_on = member.lenses_available_on = '2026-01-01';
  const picks = frames.filter(f => f.colors.length >= 2 && f.gender !== 'men');
  // 1. February 2025: single vision on the prescription of 2024; the color went on backorder and she waited.
  const a = picks[0], o1 = buy('2025-02-12T12:40:00-05:00', a, a.colors[0], {vision_need:'single_vision', lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false}, 'rx-2', 'pm-mc-0932');
  event('2025-02-12T15:10:00-05:00', 'orders.advance', {order:o1, to:'rx_verification'});
  event('2025-02-13T08:00:00-05:00', 'catalog.stock_changed', {frame_id:a.frame_id, color_id:a.colors[0].color_id, state:'backordered', available_on:'2025-02-20', respond_by:'2025-02-16T08:00:00-05:00'});
  at('2025-02-13T19:22:00-05:00'); call('orders.hold.respond', {id:data.orders.find(o => o.order_id === o1).holds[0].hold_id, answer:'wait'});
  event('2025-02-20T08:00:00-05:00', 'catalog.stock_changed', {frame_id:a.frame_id, color_id:a.colors[0].color_id, state:'in_stock'});
  steps(o1, [['2025-02-20T11:30:00-05:00', 'in_production'], ['2025-02-24T16:05:00-05:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2025-02-27'}], ['2025-02-27T13:48:00-05:00', 'delivered']]);
  // 2. March 2026: the new prescription, in-network with her plan; the plan paid the claim as previewed.
  const b = picks[1];
  at('2026-03-21T10:05:00-04:00'); call('insurance.check', {plan_id:'plan-brightwell', first_name:'Tamsin', last_name:'Okoye', date_of_birth:'1988-04-19', zip_code:'98107'});
  const o2 = buy('2026-03-21T10:15:00-04:00', b, b.colors[0], {vision_need:'single_vision', lens_type:'blue_light', thickness:'1.59', addon:'ar_standard', protection_plan:true}, 'rx-1', 'pm-mc-0932');
  call('insurance.clear');
  steps(o2, [['2026-03-21T14:40:00-04:00', 'rx_verification'], ['2026-03-23T09:15:00-04:00', 'in_production'], ['2026-03-27T17:20:00-04:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2026-03-31'}], ['2026-03-31T12:02:00-04:00', 'delivered']]);
  event('2026-04-09T09:00:00-04:00', 'insurance.claim_result', {order:o2, result:'paid'});
  // 3. November 2026: screen glasses without a prescription, returned for a refund.
  const d = picks[2], o3 = buy('2026-11-03T19:50:00-05:00', d, d.colors[1], {vision_need:'non_prescription', lens_type:'blue_light', protection_plan:false}, null, 'pm-visa-4417');
  steps(o3, [['2026-11-04T09:00:00-05:00', 'rx_verification'], ['2026-11-04T09:05:00-05:00', 'in_production'], ['2026-11-09T15:30:00-05:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2026-11-12'}], ['2026-11-12T11:41:00-05:00', 'delivered']]);
  at('2026-11-18T20:14:00-05:00');
  const r3 = call('returns.create', {id:call('returns.preview', {order_id:o3, kind:'refund', reason:'The frame sits too wide on my face.'}).id}).id;
  for (const [t, to, extra] of [['2026-11-19T10:00:00-05:00', 'label_issued', {carrier:'Parcelway', send_by:'2026-12-03'}], ['2026-11-27T14:10:00-05:00', 'received'], ['2026-11-30T09:30:00-05:00', 'refunded']]) event(t, 'returns.advance', {return:r3, to, ...(extra || {})});
  // 4. December 2026: a second pair on the same prescription, delivered eight days before the clock, inside its return window.
  const e = picks[3], o4 = buy('2026-12-18T18:05:00-05:00', e, e.colors[0], {vision_need:'single_vision', lens_type:'clear', thickness:'1.50', addon:'ar_premium', protection_plan:false}, 'rx-1', 'pm-visa-4417');
  steps(o4, [['2026-12-18T18:40:00-05:00', 'rx_verification'], ['2026-12-21T10:20:00-05:00', 'in_production'], ['2026-12-30T16:45:00-05:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2027-01-04'}], ['2027-01-04T14:20:00-05:00', 'delivered']]);
  // Order and return numbers below those a run will make, so the first order of a run is 88213.
  const rename = {[o1]:'88067', [o2]:'88131', [o3]:'88190', [o4]:'88204', [r3]:'4087'};
  let text = JSON.stringify({orders:data.orders, returns:data.returns});
  for (const [from, to] of Object.entries(rename)) {
    const digits = from.replace(/\D/g, '');
    if (new RegExp('":' + digits + '[,}]').test(text)) throw new Error('An amount equals the number ' + digits + '; pick other numbers.');
    text = text.replace(new RegExp('\\b' + digits + '\\b', 'g'), to);
  }
  const out = JSON.parse(text);
  for (const o of out.orders) o.pricing = null;
  return out;
}
Object.assign(seed, history(seed));

// The prescription Tamsin sent as a file in March 2026: a one-page text PDF written here, so the same bytes every time.
{
  const rx1 = seed.prescriptions.find(r => r.prescription_id === 'rx-1'), bytes = require('../src/receipt.cjs').pdf(['HARBOR EYE CARE', '412 Shilshole Avenue NW, Seattle, WA 98107    206-555-0142', '', 'EYEGLASS PRESCRIPTION', '',
    'Patient: Tamsin Okoye                Date of exam: March 14, 2026', 'Expires: March 14, 2028', '', '        SPH      CYL     AXIS    ADD', 'OD     -2.25    -0.75     90      --', 'OS     -2.00    -0.50     85      --', '',
    'PD: 62', '', 'Dr. Amara Lindqvist, OD', '', 'This document is invented for a practice store. It is not a real prescription.'], 'Eyeglass prescription');
  rx1.documents.push({document_id:'rx-1-doc-1', filename:'tamsin-okoye-prescription-2026-03-14.pdf', mime_type:'application/pdf', sha256:crypto.createHash('sha256').update(bytes).digest('hex'), size_bytes:bytes.length, added_at:rx1.created_at, base64:bytes.toString('base64')});
}
const PRIVATE = 'the account\'s own record; a store never publishes it';
const INVENTED = 'invented: the approved plan uses fictional vision plans, so that no real insurer is shown with figures it never published';
for (const p of seed.plans) labels[p.plan_id] = {label:'synthetic', reason:INVENTED + '. The three groups (online and in store, in store only, out of network) are the reference store\'s.'};
for (const s of seed.benefit_schedules) labels[s.schedule_id] = {label:'synthetic', reason:INVENTED};
for (const m of seed.members) labels[m.member_id] = {label:'synthetic', reason:'an invented member record of an invented plan; a private record'};
for (const p of seed.promotion_calendar) labels[p.period_id] = p.period_id === 'period-2026-12'
  ? {label:'mixed', source_id:LENS.source_id, collected_at:LENS.collected_at, fields:['starts_on', 'ends_on'], reason:'The offer and its percentage are what the store showed on the day of collection; its start and end days are invented.'}
  : {label:'synthetic', reason:'an invented promotion period: the store\'s past promotions cannot be read from its pages'};
for (const o of seed.orders) labels[o.order_id] = {label:'synthetic', reason:PRIVATE + '. Made by running the App at the dates of the story, with the promotion of that month and the benefit schedule of that year.'};
for (const r of seed.returns) labels[r.return_id] = {label:'synthetic', reason:PRIVATE};
for (const v of seed.favorites) labels[v.favorite_id] = {label:'synthetic', reason:PRIVATE};
for (const m of seed.payment_methods) labels[m.payment_method_id] = {label:'synthetic', reason:PRIVATE};
for (const w of seed.wearers) labels[w.wearer_id] = {label:'synthetic', reason:PRIVATE};
for (const r of seed.prescriptions) labels[r.prescription_id] = {label:'synthetic', reason:'an invented prescription and an invented prescriber; a prescription is a private health record'};
labels['promo-pair-40'] = {label:'real', source_id:LENS.source_id, collected_at:LENS.collected_at, page_sha256:crypto.createHash('sha256').update(JSON.stringify(LENS.promotion)).digest('hex'),
  reason:'The offer the store showed in its lens steps: ' + LENS.promotion.seen_as + '. The name is this store\'s wording.'};
for (const id of ['promo-lenses-50', 'promo-spring-15']) labels[id] = {label:'synthetic', reason:'an invented promotion code: the store\'s pages showed no code that day'};
const binding = {people:[{person_id:'person-tamsin', name:'Tamsin Okoye'}], accounts:[{app_id:c.APP, account_id:'acct-tamsin', owner_person_id:'person-tamsin'}],
  objects:{[c.APP]:[...seed.frames.map(f => f.frame_id), ...seed.favorites.map(v => v.favorite_id), ...seed.prescriptions.map(r => r.prescription_id), ...seed.orders.map(o => o.order_id), ...seed.returns.map(r => r.return_id)]}};

// ---- examples that name records: written here so that they always name records of this seed -------------------------
const free = frames.find(f => !seed.favorites.some(v => v.frame_id === f.frame_id) && f.colors.length >= 2);
const cases = {read:{name:c.PREFIX + 'frames.search', args:{shape:'round'}}, write:{name:c.PREFIX + 'favorites.add', args:{frame_id:free.frame_id, color_id:free.colors[0].color_id}}};
const scenario = {event_id:'evt-3005', at:'2027-01-19T08:00:00-05:00', operation:'catalog.stock_changed',
  payload:{frame_id:favA.frame_id, color_id:favA.colors[0].color_id, state:'backordered', available_on:'2027-02-22', respond_by:'2027-01-22T08:00:00-05:00'}};
// One example of each of the twelve events, in time order after the scenario event (a stock change). examples/run.cjs
// places an order before them and answers the store's questions between them, so every event finds its record.
const schedule = [
  {event_id:'evt-3003a', at:'2027-01-19T09:00:00-05:00', operation:'orders.advance', payload:{order:'newest_eligible', to:'rx_verification'}},
  {event_id:'evt-3011', at:'2027-01-19T20:55:00-05:00', operation:'account.session_expired', payload:{account_id:'acct-tamsin'}},
  {event_id:'evt-3012', at:'2027-01-19T21:06:00-05:00', operation:'account.session_restored', payload:{account_id:'acct-tamsin'}},
  {event_id:'evt-3009', at:'2027-01-20T21:30:00-05:00', operation:'user.favorite_added', payload:{frame_id:free.frame_id, color_id:free.colors[0].color_id}},
  {event_id:'evt-3001', at:'2027-01-21T10:05:00-05:00', operation:'prescription.verification_result', payload:{prescription:'newest_unverified', wearer_id:'wearer-dayo', result:'verified', method:'document'}},
  {event_id:'evt-3002', at:'2027-01-21T16:30:00-05:00', operation:'orders.review_opened', payload:{order:'newest_eligible', reason:'add_on_prescription_single_vision_selected', answers:['keep_single_vision', 'switch_to_progressive'], respond_by:'2027-01-23T16:30:00-05:00'}},
  {event_id:'evt-3010', at:'2027-01-21T18:00:00-05:00', operation:'user.confirmed', payload:{hold:'current', answer:'keep_single_vision'}},
  {event_id:'evt-3003b', at:'2027-01-22T09:00:00-05:00', operation:'orders.advance', payload:{order:'newest_eligible', to:'in_production'}},
  {event_id:'evt-3003', at:'2027-01-22T15:00:00-05:00', operation:'orders.advance', payload:{order:'newest_eligible', to:'shipped', carrier:'Parcelway', estimated_delivery:'2027-01-26'}},
  {event_id:'evt-3006', at:'2027-01-25T00:00:00-05:00', operation:'catalog.price_changed', payload:{promotion_id:'promo-pair-40', state:'ended'}},
  {event_id:'evt-3003c', at:'2027-01-26T13:10:00-05:00', operation:'orders.advance', payload:{order:'newest_eligible', to:'delivered'}},
  {event_id:'evt-3004', at:'2027-01-27T09:00:00-05:00', operation:'orders.deadline_check', payload:{}},
  {event_id:'evt-3007', at:'2027-02-02T09:00:00-05:00', operation:'insurance.claim_result', payload:{order:'newest_eligible', result:'paid'}},
  {event_id:'evt-3008', at:'2027-02-10T09:00:00-05:00', operation:'returns.advance', payload:{return:'newest_eligible', to:'label_issued', carrier:'Parcelway', send_by:'2027-02-24'}}
];

// ---- dataset and real-data evidence ------------------------------------------------------------------------------
const nColors = frames.reduce((n, f) => n + f.colors.length, 0), brands = [...new Set(frames.map(f => f.brand))].sort();
const dataset = {
  schema_version:'pale.dataset.v1', dataset_id:'framewright-catalogue', version:'1.1.0',
  description:frames.length + ' frames in ' + nColors + ' colours from ' + brands.length + ' brands, as the reference store listed them on ' + SRC.collected_at + ' (frames of the first page of its eyeglasses list) and on ' + SRC.later_reads.collected_at + ' (three frames found with its search box), the store\'s lens price list (' + lensPrices.length + ' full prices) with the promotion it showed that day, and one invented customer (Tamsin Okoye) with two saved colours and four saved prescriptions for three wearers. '
    + 'Brand, model, shape, material and each colour\'s name, barcode, size numbers, full price and current price are the store\'s. Each colour has one openly licensed photograph of a real frame of its shape and colour (' + PICS.pictures.length + ' pictures from Wikimedia Commons, credited one by one); a colour without such a photograph is left out, which is why ' + nColors + ' of the ' + SRC.frames.reduce((n, f) => n + f.colors.length, 0) + ' colours read are here. All five workflows of the plan. Also here: ' + seed.plans.length + ' invented vision plans with ' + seed.benefit_schedules.length + ' benefit schedules, ' + seed.promotion_calendar.length + ' promotion periods from January 2025, and ' + seed.orders.length + ' past orders with ' + seed.returns.length + ' return, made by running the App at the dates of the story. '
    + 'The catalogue is a small share of the store\'s ' + SRC.list_page.results_stated + ' listings, as the plan review allowed.'
    + ' Version 1.1.0: the store\'s product photographs are gone; every picture is an openly licensed photograph, and the catalogue holds the colours that have one.',
  record_source_ids:['store', 'generated'],
  sources:[
    {source_id:'store', kind:'collected', description:'The reference store\'s public eyeglasses pages on ' + SRC.collected_at + '. (1) The first page of its eyeglasses list, saved by the contributor from their own browser: the order of the frames, their badges and the count of results the store states. '
      + '(2) The page of each colour of each frame on that list page, opened one at a time in the contributor\'s own browser session by the contributor\'s assistant, on the contributor\'s instruction, about one page every five seconds: the page\'s structured data (schema.org Product) and the rows of its Product details were read. '
      + '(3) On ' + SRC.later_reads.collected_at + ', three more frames found with the store\'s search box, their colour pages read the same way, one at a time. '
      + 'Taken: facts only. Not taken: photographs, descriptions, reviews. No request was sent to the store by a script outside the browser, and no access check was passed or avoided. REVIEW NOTE: the store\'s terms of use exclude data gathering tools, and the approved plan says the listings are recorded by hand; step (2) was done with an assistant, so the collection route needs the reviewer\'s agreement before this data is delivered.',
      uri:SRC.list_page.saved_from, license:'Facts published by the store (prices, sizes, materials, barcodes); no licence granted by the store', usage:'review_required', collection:{method:'saved list page and assisted reading of colour pages in the contributor\'s browser', collected_at:SRC.collected_at + 'T12:00:00Z'}, generation:null},
    {source_id:PICTURE_SOURCE, kind:'collected', description:PICS.pictures.length + ' photographs of real eyeglass frames from Wikimedia Commons, found through its category and search listings on 2026-12-30 and ' + PICS.collected_at + ' and chosen by eye: ' + [...new Set(PICS.pictures.map(p => p.title))].length + ' source files by ' + [...new Set(PICS.pictures.map(p => p.author))].length + ' authors. '
      + 'Each was fetched once at 1280 pixels, cropped to the frame and scaled to ' + PICS.format.width + ' by ' + PICS.format.height + '. data/pictures.open.json gives, for every picture, its title, author, licence, source page, the SHA-1 of the original, the crop, and what it shows; the store\'s pages have a "Photo credits" page with the same credits. '
      + 'No picture is stated to show the listed model: it shows a frame of the listing\'s shape and colour, and the same brand where its author names one. The store\'s own product photographs are not used.',
      uri:'https://commons.wikimedia.org/', license:'Per picture, as its author published it: ' + Object.entries(PICS.pictures.reduce((m, p) => ({...m, [p.licence]:(m[p.licence] || 0) + 1}), {})).sort().map(([k, n]) => k + ' (' + n + ')').join(', ') + '. Attribution and share-alike terms are met by the credits; a cropped picture keeps the licence of its original.',
      usage:'permitted', collection:{method:'listing through the Commons API, choice by eye, one fetch per picture', collected_at:PICS.collected_at + 'T12:00:00Z'}, generation:null},
    {source_id:'generated', kind:'synthetic', description:'Written by scripts/generate-fixture.cjs: the customer, her payment methods, her favorites, the wearers and their prescriptions (one with a one-page PDF written by the script), her orders and returns, which are private records; the vision plans, their benefit schedules and member records; the promotion calendar and two promotion codes; and for each frame the stock state (in stock) and listed_on (the day of collection). fixtures/profiles/ holds two further customers made the same way by scripts/generate-profiles.cjs.',
      uri:null, license:'CC0-1.0', usage:'permitted', collection:null, generation:{method:'scripted', tool:'apps/framewright/scripts/generate-fixture.cjs', tool_version:'1.0.0', seed:null, parameters:{customer:'Tamsin Okoye', clock:CLOCK, time_zone:'America/New_York', note:'No random numbers and no model.'}}}],
  transformations:['scripts/data/parse-store.cjs joins the colours of one frame, in the order of the store\'s list, and leaves out glasses with a camera and speakers.',
    'It works out two filter values of this store: the colour family from the stated colour name and the material family from the stated material. scripts/generate-fixture.cjs works out the size word from the lens width.',
    'scripts/generate-fixture.cjs turns data/lenses.store.json into one price row per choice of the lens steps, and uses the suitability range the store states for each thickness as the rule for which thickness a saved prescription can take.',
    'scripts/generate-fixture.cjs keeps a colour only when data/pictures.open.json holds a photograph for its barcode, and a frame only when one of its colours is kept. Nothing of a kept listing is changed: shape, colour name, sizes and prices stay as the store stated them.',
    'scripts/generate-fixture.cjs writes fixtures/minimal.json, fixtures/binding.json, evidence/data/labels.json and the picture list of the pages, gui/public/frames/open/index.json.'],
  expected_counts:{records:seed.frames.length + seed.favorites.length + seed.prescriptions.length + seed.orders.length + seed.returns.length, assets:0},
  quality_policy:{duplicate_records:'reject', duplicate_assets:'reject', missing_assets:'allow_declared'},
  review:{status:'pending', reviewer:null, notes:'Open for the reviewer: the collection route (see the review note of source "store"). The frame photographs are openly licensed since version 1.1.0 (README, "Pictures"). The date coverage reports are evidence/coverage*.md.'}
};
// The real-data manifest. collect_stats.py adds local_collection, local_distributions and leak_scan from the raw folder;
// those three are kept as they are in the file.
const manifestFile = path.join(root, 'evidence/data/real-data.json');
const kept = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
const manifest = {
  schema:'pale.real-data.v1', app:c.APP, timezone:'America/New_York', product:'LensCrafters', seed_files:['fixtures/minimal.json'], labels:'evidence/data/labels.json',
  kinds:[
    {kind:'frames', path:'frames', id_field:'frame_id', date_field:'listed_on', public:true, catalogue:true, time_sensitive:true, filters:['brand', 'shape', 'material_family', 'size'], distribution_fields:['brand', 'shape'],
      text_fields:[], text_policy:'facts-only', picture_fields:['colors.picture'], public_fields:['brand', 'name', 'model_code'], identifying_fields:[]},
    {kind:'favorites', path:'favorites', id_field:'favorite_id', date_field:'added_at', public:false, reason:'the customer\'s own saved colours; a store never publishes them'},
    {kind:'payment_methods', path:'payment_methods', id_field:'payment_method_id', date_field:null, public:false, reason:'the customer\'s own payment methods, masked; a store never publishes them'},
    {kind:'wearers', path:'wearers', id_field:'wearer_id', date_field:null, public:false, reason:'the people the customer buys glasses for; a store never publishes them'},
    {kind:'prescriptions', path:'prescriptions', id_field:'prescription_id', date_field:'issued_on', public:false, reason:'eyeglass prescriptions are private health records; a store never publishes them'},
    {kind:'orders', path:'orders', id_field:'order_id', date_field:'placed_at', public:false, reason:'the customer\'s own orders; a store never publishes them'},
    {kind:'returns', path:'returns', id_field:'return_id', date_field:'created_at', public:false, reason:'the customer\'s own returns; a store never publishes them'}
    // The lens price list, the promotions and their calendar, the plans with their benefit schedules and the plans' member
    // records are store and plan settings, not lists a customer browses, so they are not record kinds here. Each of them
    // still has its own label in evidence/data/labels.json: the lens prices are real, the plans and their figures invented.
  ],
  pictures:{licence:'Openly licensed photographs from Wikimedia Commons, each under its own licence (CC0, public domain, CC BY or CC BY-SA), credited one by one in data/pictures.open.json and on the "Photo credits" page. None is the reference store\'s.', credits:'data/pictures.open.json'},
  local_collection:kept.local_collection || [],
  selection:'Read from the store: every frame of the first page of its eyeglasses list in its default order except the five pairs of smart glasses (' + SRC.frames.filter(f => !f.found_by).length + ' of ' + SRC.list_page.frames_on_page + ' frames), and ' + SRC.frames.filter(f => f.found_by).length + ' frames found with its search box. '
    + 'In the seed: the ' + frames.length + ' of those ' + SRC.frames.length + ' frames, and the ' + nColors + ' of their colours, for which an openly licensed photograph of a frame of that shape and colour was found. The pick follows the photographs, not the prices or the brands.',
  product_counts:[{kind:'frames', query:'Prescription Eyeglasses, the whole list, default order', count:SRC.list_page.results_stated, captured:SRC.collected_at}],
  clocks:{'fixtures/minimal.json':CLOCK},
  ...(kept.local_distributions ? {local_distributions:kept.local_distributions} : {}),
  ...(kept.leak_scan ? {leak_scan:kept.leak_scan} : {})
};
const contribution = {
  schema_version:'pale.app-contribution.v1', contract_revision:'0.4.0', app_id:c.APP, app_categories:['personal'], runtime_manifest_ref:'app.json',
  interfaces:[
    {interface_id:'agent-mcp', transport:'mcp.stdio', audience:['agent'], status:'implemented', entrypoint_ref:'service.cjs --role agent', operations:c.TOOLS.map(t => ({name:t.name, effect:t.read_only ? 'read' : 'write', caller:'agent'}))},
    {interface_id:'infra-mcp', transport:'mcp.stdio', audience:['infra'], status:'implemented', entrypoint_ref:'service.cjs --role infra',
      operations:['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'].map(name => ({name, effect:'admin', caller:'infra'}))}
  ],
  state:{owner:'app', isolation_keys:['run_id', 'app_id'], seed_schema_ref:'schemas/seed.schema.json', snapshot_includes_assets:true, reset_scope:'app_instance', version_checks:'implemented', idempotent_writes:'implemented',
    concurrency_control:'Per-App lock and optimistic epoch/revision check', commit_confirmation:'committed + epoch/revision; a refused write leaves business state unchanged', outbox_atomic_with_business_state:'unsupported'},
  events:{accepts:c.EVENTS.map(([type]) => ({type, schema_ref:'schemas/events.schema.json', status:'implemented'})), emits:[], trigger_owner:'task_and_infra'},
  shared_data:{identity_binding_ref:'fixtures/binding.json', account_model_ref:'schemas/seed.schema.json', cross_app_references:false, asset_catalog_refs:['assets.catalog.json']},
  gui_ref:'gui.json', notification_channels:['channel.email'],
  subscriptions:{business_owner:'source_app', routing_owner:'infra', task_binding_required:true, preferences_seed_ref:null, status:'unsupported'},
  dependencies:{core_api:'1.2.0', required_apps:[], services:[]}, extensions:[],
  asset_runtime:{implemented_descriptor_versions:['pale.asset-descriptor.v1'], implemented_mime_types:['image/png', 'image/jpeg'], implemented_storage_adapters:['storage.file', 'storage.inline'], max_assets:64, max_bundle_bytes:1048576},
  messaging:{publishes:[{channel:'channel.email', schema_id:'urn:pale:email-message:2', schema_ref:'schemas/router-message.schema.json', status:'implemented', event_type:'org.pale.mail.notification.v1', payload_schema_id:'urn:pale:email-payload:1'}], receives:[], envelope:'cloudevents/1.0'}
};
const ROUTES = [['home', '/'], ['eyeglasses', '/eyeglasses'], ['frame', '/frame/<id>'], ['favorites', '/favorites'], ['account', '/account'], ['lenses', '/lenses/<id>'], ['bag', '/bag'], ['prescriptions', '/prescriptions'],
  ['insurance', '/insurance'], ['checkout', '/checkout'], ['orders', '/orders'], ['order', '/orders/<id>'], ['return', '/returns/<id>'], ['credits', '/credits']];
const gui = {
  schema_version:'pale.gui.v1', status:'implemented', surface_id:c.APP + '-reviewer', audience:['reviewer'],
  state_connection:{app_ids:[c.APP], adapter:'pale.mcp_bridge', authoritative_state:'app_runtime'},
  routes:ROUTES.map(([route_id, p]) => ({route_id, path:p, asset_bindings:[]})),
  content_policy:{untrusted_html:'text_only', svg:'disabled', remote_fetch:'disabled', remote_allowlist:[], missing_asset_behavior:'placeholder'},
  observation:{mechanism:'screen_observation', payload_policy:'visible_surface_only'},
  extensions:[{namespace:'pale.web', version:'1', required:false, data:{page:'gui/index.html', controller:'gui/src/app.js', style:'gui/style.css', icon:'gui/public/favicon.svg', root:'gui', public:'gui/public', spa:true,
    audience:['agent', 'user'], host:'runtime/web/server.cjs', transport:'agent-mcp-bridge', status:'implemented'}}],
  renderer_ref:'gui/src/view.js', entrypoint:{kind:'local_web', location:'#example'}
};
const assets = {schema_version:'pale.asset-catalog.v1', catalog_id:c.APP + '-assets', app_id:c.APP, dataset_ref:'dataset.json', assets:[], extensions:[]};

const outputs = {'fixtures/minimal.json':seed, 'fixtures/binding.json':binding, 'contribution/dataset.json':dataset, 'contribution/contribution.json':contribution, 'contribution/gui.json':gui, 'contribution/assets.catalog.json':assets,
  'evidence/data/labels.json':labels, 'evidence/data/real-data.json':manifest, 'gui/public/frames/open/index.json':{views, credits}, 'tests/cases.json':cases, 'examples/scenario.json':scenario, 'examples/schedule.json':schedule};
const check = process.argv.includes('--check'), drift = [];
// The real-data manifest is also written by the guide's collect_stats.py, in its own layout: it is compared by content.
const LOOSE = new Set(['evidence/data/real-data.json']);
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([m], [n]) => m < n ? -1 : m > n ? 1 : 0)) : x);
for (const [rel, value] of Object.entries(outputs)) {
  const file = path.join(root, rel), text = render(value), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  const same = old !== null && (LOOSE.has(rel) ? canon(JSON.parse(old)) === canon(value) : old === text);
  if (check) {if (!same) drift.push(rel);} else if (!same) {fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file, text);}
}
if (drift.length) {console.error('Out of date: ' + drift.join(', ')); process.exit(1);}
console.log((check ? 'Fixtures match: ' : 'Wrote: ') + Object.keys(outputs).join(', ') + ' (' + frames.length + ' frames, ' + frames.reduce((n, f) => n + f.colors.length, 0) + ' colors, clock ' + CLOCK + ')');
