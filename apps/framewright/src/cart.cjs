'use strict';
// Workflow 4, operations: the bag. A pair is built in three writes that can come in any sensible order: the frame
// (cart.set_frame), the prescription (cart.set_prescription) and the lenses (cart.set_lenses, in one call or step by
// step). A pair starts as a draft: it is kept, shown apart and priced, but it is not in the bag, so it is not counted, does
// not stand in the way of checkout and takes no insurance benefit. It enters the bag when it is added (add_to_bag on
// cart.set_lenses or cart.set_prescription), which needs every lens step chosen: the "Add to bag" at the end of the
// reference store's lens steps. The bag is state of the run: a reset empties it.
const c = require('./common.cjs');
const lenses = require('./lenses.cjs');
const {fail} = c;
const MAX_LINES = 10;

const line = (data, id) => data.cart.lines.find(l => l.line_id === id) || fail('not_found', 'Pair ' + id + ' does not exist.');
const savedRx = (data, l) => l.prescription && l.prescription.kind === 'saved' ? c.prescription(data, l.prescription.prescription_id) : null;
function touch(ctx, l) {l.updated_at = ctx.virtual_now;}
const STEP_WORD = {vision_need:'the vision need', prescription:'the prescription', lens_type:'the lens type', light_treatment:'the light treatment', thickness:'the lens thickness', addon:'the coating', protection_plan:'the protection plan'};
// "Add to bag": a pair with every lens step chosen enters the bag; one with a step still open is refused.
function addToBag(data, l) {
  if (!lenses.complete(l)) {
    const f = c.frame(data, l.frame_id), open = lenses.stepsFor(l.lenses).find(s => !lenses.chosen(l, s));
    fail('pair_incomplete', f.brand + ' ' + f.name + ' (' + l.line_id + ') still needs ' + (l.lenses ? STEP_WORD[open] : 'its lenses') + ' before it can be added to the bag. Nothing was changed.');
  }
  l.in_bag = true;
}

function lineView(ctx, data, l) {
  const f = c.frame(data, l.frame_id), x = c.color(f, l.color_id), L = l.lenses, r = savedRx(data, l);
  const steps = lenses.stepsFor(L), next = steps.find(s => !lenses.chosen(l, s)) || null;
  const notices = [], problems = [];
  if (x.stock.state === 'backordered') notices.push({code:'backordered', message:x.name + ' is backordered until ' + c.dayLabel(x.stock.available_on) + '. The pair ships after that.'});
  if (x.stock.state === 'discontinued') problems.push({code:'out_of_stock', message:f.brand + ' ' + f.name + ' is no longer sold in ' + x.name + '.' + alternatives(f)});
  if (l.prescription && l.prescription.kind === 'send_later')
    notices.push({code:'prescription_send_later', message:'We will ask for the prescription after checkout. An order still without one after ' + data.settings.prescription_limit_days + ' days is cancelled and refunded.'});
  if (r) {
    const p = lenses.rxProblem(ctx, data, f, L ? L.vision_need : null, r);
    if (p) problems.push(p);
    if (L && L.vision_need === 'single_vision' && lenses.hasAdd(r)) notices.push({code:'add_on_prescription_single_vision_selected', message:'This prescription has an ADD power. Single vision lenses leave it out; progressive lenses would include it.'});
    if (lenses.benefitOf(data) && !lenses.forMember(data, l)) notices.push({code:'benefit_other_member', message:'The insurance benefit held is ' + data.insurance.member_name + '\'s. This pair is for ' + c.wearer(data, r.wearer_id).name
      + ', so it gets the plan\'s discount for a further pair, not the frame allowance and the lens copays. Check ' + c.wearer(data, r.wearer_id).name + '\'s own eligibility to use their benefit.'});
    if (r.status === 'mismatch') notices.push({code:'prescription_mismatch', message:'The prescriber\'s record differs from the values saved for this prescription. An order with it waits until that is settled.'});
    if (L && L.thickness !== null && !lenses.thicknessFits(data, r, L.thickness)) problems.push({code:'lens_not_suitable', message:lenses.THICKNESS[L.thickness][0] + ' do not suit this prescription. Choose another thickness.'});
  }
  const summary = [];
  if (L) {
    summary.push({label:'Vision need', value:lenses.NEED[L.vision_need][0]});
    if (steps.includes('prescription')) summary.push({label:'Prescription', value:l.prescription === null ? 'Not chosen yet' : r ? c.wearer(data, r.wearer_id).name + ', issued ' + c.dayLabel(r.issued_on) : 'We will ask for it after checkout'});
    if (L.lens_type !== null) summary.push({label:'Lens type', value:lenses.TYPE[L.lens_type][0]});
    if (L.light_treatment !== null) summary.push({label:'Light treatment', value:lenses.LIGHT[L.light_treatment][0]});
    if (L.thickness !== null) summary.push({label:'Thickness', value:lenses.THICKNESS[L.thickness][0]});
    if (L.addon !== null) summary.push({label:'Finishings', value:lenses.ADDON[L.addon][0]});
    if (L.protection_plan !== null) summary.push({label:'Protection plan', value:L.protection_plan ? 'Added' : 'Not added'});
  }
  return {id:l.line_id, ...c.copy(l),
    frame:{brand:f.brand, name:f.name, color_name:x.name, color_family:x.family, shape:f.shape, picture:x.picture, measurements_label:c.measurements(x), stock_label:c.stockLabel(x.stock), available:c.available(x)},
    prescription_label:r ? lenses.rxSummary(r) : null, steps:lenses.steps(ctx, data, l), next_step:next, complete:L !== null && next === null, notices, problems, summary, price:lenses.price(data, l, lenses.env(ctx, data, l))};
}
function cartView(ctx, data) {
  const all = data.cart.lines.map(l => lineView(ctx, data, l)), lines = all.filter(v => v.in_bag && v.complete), drafts = all.filter(v => !(v.in_bag && v.complete));
  const list = lines.reduce((n, v) => n + v.price.list_total_cents, 0), total = lines.reduce((n, v) => n + v.price.total_cents, 0);
  const promo = data.cart.promo_code === null ? null : data.promotions.find(p => p.code === data.cart.promo_code);
  const planPaid = lines.reduce((n, v) => n + v.price.plan_paid_cents, 0), held = data.insurance;
  return {lines, count:lines.length, drafts, draft_count:drafts.length, promo:promo ? {code:promo.code, promotion_id:promo.promotion_id, name:promo.name} : null,
    list_total_cents:list, total_cents:total, savings_cents:list - total - planPaid, list_total_label:c.money(list), total_label:c.money(total), savings_label:c.money(list - total - planPaid),
    plan_paid_cents:planPaid, plan_paid_label:planPaid ? c.money(planPaid) : null,
    insurance:held ? {eligibility_id:held.eligibility_id, plan_name:c.plan(data, held.plan_id).name, result:held.result, applied:!!lenses.benefitOf(data)} : null,
    ready:lines.length > 0 && lines.every(v => v.problems.length === 0)};
}
const alternatives = f => {const open = f.colors.filter(c.available); return open.length ? ' In stock: ' + open.map(y => y.name + ' (' + y.color_id + ')').join(', ') + '.' : ' No other color is in stock.';};

const get = (ctx, data) => ({cart:cartView(ctx, data)});
function setFrame(ctx, data, args) {
  const f = c.frame(data, args.frame_id), x = c.color(f, args.color_id);
  if (x.stock.state === 'discontinued') fail('out_of_stock', f.brand + ' ' + f.name + ' is no longer sold in ' + x.name + '.' + alternatives(f) + ' Nothing was changed.');
  let l, outcome;
  if (args.line_id !== undefined) {
    l = line(data, args.line_id);
    const r = savedRx(data, l), p = r ? lenses.rxProblem(ctx, data, f, l.lenses ? l.lenses.vision_need : null, r) : null;
    if (p) fail(p.code, p.message + ' Nothing was changed.');
    l.frame_id = f.frame_id; l.color_id = x.color_id; touch(ctx, l); outcome = 'changed';
  } else {
    // Asking twice for the same frame and color starts one draft, not two: a draft nothing was chosen for yet is taken up again.
    l = data.cart.lines.find(d => d.frame_id === f.frame_id && d.color_id === x.color_id && d.lenses === null && d.prescription === null);
    if (l) outcome = 'resumed';
    else {
      if (data.cart.lines.length >= MAX_LINES) fail('cart_full', 'The bag and its unfinished pairs hold ' + MAX_LINES + ' pairs at most. Remove one first. Nothing was added.');
      l = {line_id:c.nextId(data, 'line', data.cart.lines, 'line_id'), frame_id:f.frame_id, color_id:x.color_id, prescription:null, lenses:null, in_bag:false, added_at:ctx.virtual_now, updated_at:ctx.virtual_now};
      data.cart.lines.push(l); outcome = 'added';
    }
  }
  c.log(ctx, c.PREFIX + 'cart_frame_set', {record_id:l.line_id, outcome});
  return {id:l.line_id, outcome, line:lineView(ctx, data, l)};
}
function setPrescription(ctx, data, args) {
  const l = line(data, args.line_id), need = l.lenses ? l.lenses.vision_need : null;
  if ((args.prescription_id !== undefined) === (args.send_later === true)) fail('invalid_arguments', 'Give either prescription_id or send_later true, not both and not neither. Nothing was changed.');
  if (need === 'non_prescription' || need === 'frame_only') fail('prescription_not_needed', lenses.NEED[need][0] + ' take no prescription. Nothing was changed.');
  const cleared = [];
  if (args.send_later) l.prescription = {kind:'send_later', prescription_id:null};
  else {
    const r = c.prescription(data, args.prescription_id), p = lenses.rxProblem(ctx, data, c.frame(data, l.frame_id), need, r);
    if (p) fail(p.code, p.message + ' Nothing was changed.');
    l.prescription = {kind:'saved', prescription_id:r.prescription_id};
    if (l.lenses && l.lenses.thickness !== null && !lenses.thicknessFits(data, r, l.lenses.thickness)) {l.lenses.thickness = null; cleared.push('thickness');}
  }
  if (args.add_to_bag === true) addToBag(data, l);
  touch(ctx, l);
  c.log(ctx, c.PREFIX + 'cart_prescription_set', {record_id:l.line_id, kind:l.prescription.kind, in_bag:lenses.inBag(l)});
  return {id:l.line_id, outcome:'set', cleared, line:lineView(ctx, data, l)};
}
function setLenses(ctx, data, args) {
  const l = line(data, args.line_id), f = c.frame(data, l.frame_id), bad = m => fail('invalid_lenses', m + ' Nothing was changed.');
  let L = {...lenses.EMPTY, ...(l.lenses || {})};
  // A new vision need starts the pair's lenses over.
  if (args.vision_need !== undefined && args.vision_need !== L.vision_need) L = {...lenses.EMPTY, vision_need:args.vision_need};
  if (L.vision_need === null) bad('Choose the vision need first.');
  const need = L.vision_need, rx = lenses.RX_NEEDS.includes(need);
  if (args.lens_type !== undefined && args.lens_type !== L.lens_type) {L.lens_type = args.lens_type; L.light_treatment = null; L.thickness = null;}   // the thickness is priced per lens type, so it is asked again
  for (const k of ['light_treatment', 'thickness', 'addon', 'protection_plan']) if (args[k] !== undefined) L[k] = args[k];
  if (need === 'frame_only' && ['lens_type', 'light_treatment', 'thickness', 'addon', 'protection_plan'].some(k => L[k] !== null)) bad('Frame only takes no lens choices.');
  if (!rx && (L.thickness !== null || L.addon !== null)) bad(lenses.NEED[need][0] + ' come in one thickness with no added coating: leave thickness and addon out.');
  if (L.light_treatment !== null && L.lens_type !== 'light_responsive') bad('A light treatment goes with light-responsive lenses only.');
  if (L.lens_type === null && (L.thickness !== null || L.addon !== null || L.light_treatment !== null)) bad('Choose the lens type before the steps that depend on it.');
  const r = rx ? savedRx(data, l) : null;
  if (r) {
    const p = lenses.rxProblem(ctx, data, f, need, r);
    if (p) fail(p.code, p.message + ' Nothing was changed.');
    if (L.thickness !== null && !lenses.thicknessFits(data, r, L.thickness))
      fail('lens_not_suitable', lenses.THICKNESS[L.thickness][0] + ' do not suit prescription ' + r.prescription_id + ': its strongest power is ' + lenses.strongest(r).toFixed(2) + '. Choose a thinner lens. Nothing was changed.');
  }
  if (!rx) l.prescription = null;
  l.lenses = L;
  if (args.add_to_bag === true) addToBag(data, l);
  touch(ctx, l);
  c.log(ctx, c.PREFIX + 'cart_lenses_set', {record_id:l.line_id, vision_need:need, in_bag:lenses.inBag(l)});
  return {id:l.line_id, outcome:'set', line:lineView(ctx, data, l)};
}
function applyPromo(ctx, data, args) {
  const code = args.code === null ? null : args.code.trim().toUpperCase();
  let outcome = 'unchanged';
  if (code === null) {if (data.cart.promo_code !== null) {data.cart.promo_code = null; outcome = 'removed';}}
  else {
    const p = data.promotions.find(x => x.code !== null && x.code.toUpperCase() === code);
    if (!p) fail('unknown_promo', 'The store has no promotion code ' + args.code + '. Nothing was changed.');
    if (!p.active) fail('promo_ended', 'The promotion ' + p.name + ' has ended. Nothing was changed.');
    if (lenses.benefitOf(data)) fail('promo_not_combinable', 'A promotion code cannot be combined with insurance benefits. Remove the insurance benefit first, or order without the code. Nothing was changed.');
    if (data.cart.promo_code !== p.code) {data.cart.promo_code = p.code; outcome = 'applied';}
  }
  c.log(ctx, c.PREFIX + 'cart_promo', {outcome});
  return {outcome, cart:cartView(ctx, data)};
}
function clear(ctx, data, args) {
  let outcome;
  if (args.line_id !== undefined) {const l = line(data, args.line_id); data.cart.lines = data.cart.lines.filter(x => x.line_id !== l.line_id); outcome = 'line_removed';}
  else {data.cart.lines = []; data.cart.promo_code = null; outcome = 'emptied';}
  c.log(ctx, c.PREFIX + 'cart_cleared', {outcome});
  return {outcome, cart:cartView(ctx, data)};
}
module.exports = {get, setFrame, setPrescription, setLenses, applyPromo, clear, lineView, cartView};
