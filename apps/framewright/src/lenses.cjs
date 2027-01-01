'use strict';
// Workflow 4, rules and prices: which lens steps a pair asks for, which options each step offers, whether a
// prescription can be used for a pair, what everything costs and which promotion applies. Pure functions over the
// state; src/cart.cjs holds the operations. The steps, the option names and the full prices are the reference store's.
const c = require('./common.cjs');

// ---- words (one wording for the tools and the pages) --------------------------
const NEED = {
  single_vision:['Single vision lenses', 'Corrects one field of vision, near or distance.'],
  progressive:['Progressive lenses', 'Corrects near, intermediate and distance vision in one lens. Needs a prescription with an ADD power.'],
  non_prescription:['Non-prescription lenses', 'Lens treatments without vision correction.'],
  frame_only:['Frame only', 'Buy the frame now and add prescription lenses in a store.']
};
const TYPE = {
  clear:['Classic clear lenses', 'Clear lens for everyday use. Scratch-resistant.'],
  blue_light:['Blue-violet light filtering lenses', 'Filters blue-violet light from the sun and from screens. UV protection, scratch-resistant.'],
  light_responsive:['Light-responsive lenses', 'Clear indoors, dark outdoors. UV protection, scratch-resistant.']
};
const LIGHT = {
  gen_s:['Transitions GEN S', 'Darkens in seconds outdoors and fades back to clear in under two minutes.'],
  xtractive:['Transitions XTRActive', 'Extra dark outdoors, for light-sensitive wearers. Recommended for driving.'],
  xtractive_polarized:['Transitions XTRActive Polarized', 'XTRActive with a polarized treatment that cuts glare in very bright light.']
};
const THICKNESS = {
  '1.50':['Standard lenses', 'Index 1.50. For low prescriptions, from +3.00 to -3.00.'],
  '1.59':['Thin lenses', 'Index 1.59 polycarbonate. For low and moderate prescriptions, from +6.00 to -6.00.'],
  '1.67':['Extra-thin lenses', 'Index 1.67. For moderate to strong prescriptions, from +7.00 to -7.00.'],
  '1.74':['Ultimate thinnest lenses', 'Index 1.74. For strong prescriptions, above +7.00 or below -7.00.']
};
const ADDON = {
  none:['Proceed as is', 'No added coating.'],
  ar_standard:['Standard anti-reflective coating', 'Cuts reflections and glare.'],
  ar_premium:['Premium anti-reflective coating', 'Cuts reflections and glare, repels water and oil, and stays clean longer.']
};
const PLAN = {yes:['Eyewear Protection Plan', 'Repair and replacement cover for this pair.'], no:['I do not want it', '']};
const TITLE = {vision_need:'Choose your vision need', prescription:'Enter your prescription', lens_type:'Choose your lens type', light_treatment:'Choose your light responsive treatment',
  thickness:'Choose your lens thickness', addon:'Enhance your lens performance', protection_plan:'Enhance your coverage plan'};
const RX_NEEDS = ['single_vision', 'progressive'];
const EMPTY = {vision_need:null, lens_type:null, light_treatment:null, thickness:null, addon:null, protection_plan:null};

// ---- which steps a pair asks for ------------------------------------------------
function stepsFor(lenses) {
  const need = lenses ? lenses.vision_need : null;
  if (need === null || need === 'frame_only') return ['vision_need'];
  const light = lenses.lens_type === 'light_responsive' ? ['light_treatment'] : [];
  if (need === 'non_prescription') return ['vision_need', 'lens_type', ...light, 'protection_plan'];
  return ['vision_need', 'prescription', 'lens_type', ...light, 'thickness', 'addon', 'protection_plan'];
}
const chosen = (line, step) => step === 'prescription' ? line.prescription !== null : !!line.lenses && line.lenses[step] !== null;
// A pair is complete once every step its vision need asks for is chosen. A pair is in the bag once it is complete and was
// added ("Add to bag", add_to_bag). Until then it is a draft, which the bag's count, its total, checkout and the insurance
// benefit all leave out.
const complete = line => line.lenses !== null && stepsFor(line.lenses).every(s => chosen(line, s));
const inBag = line => line.in_bag === true && complete(line);

// ---- prescriptions against a pair -----------------------------------------------
// The strongest power in any direction of either eye: the sphere, or the sphere with the cylinder added.
const strongest = r => Math.max(...[r.right, r.left].flatMap(e => [Math.abs(e.sphere), Math.abs(e.sphere + (e.cylinder ?? 0))]));
const hasAdd = r => r.right.add !== null || r.left.add !== null;
const expired = (ctx, data, r) => r.expires_on < c.today(ctx, data);
function thicknessFits(data, r, thickness) {
  const row = data.lens_catalog.thickness.find(t => t.thickness === thickness);
  return !row || row.max_power === null || strongest(r) <= row.max_power;
}
// Why this prescription cannot be used for a pair in this frame with this vision need, or null.
function rxProblem(ctx, data, f, need, r) {
  const who = 'Prescription ' + r.prescription_id;
  if (expired(ctx, data, r)) return {code:'prescription_expired', message:who + ' expired on ' + c.dayLabel(r.expires_on) + '. The store needs a prescription that is still valid.'};
  if (r.prism) return {code:'in_store_only', message:who + ' has prism. Glasses with prism are made in a store, not online.'};
  const g = f.rx_range;
  for (const [side, e] of [['right', r.right], ['left', r.left]]) {
    if (e.sphere < g.sphere_min || e.sphere > g.sphere_max || Math.abs(e.cylinder ?? 0) > g.cylinder_max)
      return {code:'in_store_only', message:who + ': the ' + side + ' eye is outside what the store fills online for ' + f.brand + ' ' + f.name + ' (' + c.rxRangeLabel(g) + '). It can be made in a store.'};
  }
  if (need === 'progressive' && !hasAdd(r)) return {code:'add_required', message:who + ' has no ADD power. Progressive lenses need one; single vision lenses do not.'};
  return null;
}

// ---- prices ---------------------------------------------------------------------
function listPrice(data, kind, need, type, option) {
  const row = data.lens_catalog.prices.find(p => p.kind === kind && p.option === option && (p.vision_need === null || p.vision_need === need) && (p.lens_type === null || p.lens_type === type));
  if (!row) c.fail('not_available', 'The price list has no ' + kind + ' price for ' + [need, type, option].filter(Boolean).join(', ') + '.');
  return row.price_cents;
}
const off = (list, p) => p ? Math.round(list * (100 - p.percent_off) / 100) : list;
// The promotion that takes the most off one part of a pair. A code promotion counts only while its code is on the bag.
function promotion(data, part, hasLenses) {
  let found = null;
  for (const p of data.promotions) {
    if (!p.active || !p.applies_to.includes(part) || (p.requires_lenses && !hasLenses) || (p.code !== null && p.code !== data.cart.promo_code)) continue;
    if (!found || p.percent_off > found.percent_off) found = p;
  }
  return found;
}
const promoLabel = p => p.percent_off + '% off: ' + p.name;
// One part of a pair in money. list = discount + plan paid + price, to the cent.
const amount = (list, price, p = null, planPaid = 0, benefit = null) => ({list_cents:list, price_cents:price, discount_cents:list - price - planPaid, plan_paid_cents:planPaid, list_label:c.money(list), price_label:c.money(price), on_sale:price < list,
  promotion_id:p ? p.promotion_id : null, promotion_label:p ? promoLabel(p) : null, benefit_label:benefit});
const withLenses = line => !!line.lenses && line.lenses.vision_need !== 'frame_only';
const pct = (list, percent) => Math.round(list * (100 - percent) / 100);

// ---- the insurance benefit ----------------------------------------------------------
// The benefit prices the bag only while an in-network result is held (workflow 2). The plan's discounts and a
// promotion never add up, as the reference store states, so under a benefit every price starts from the full price.
const benefitOf = data => data.insurance && data.insurance.result === 'in_network' && data.insurance.benefit ? data.insurance.benefit : null;
// A benefit is the member's own: a pair made to a saved prescription of another wearer cannot take it.
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
function forMember(data, line) {
  if (!line.prescription || line.prescription.kind !== 'saved' || !data.insurance.member_name) return true;   // not known yet
  const r = data.prescriptions.find(x => x.prescription_id === line.prescription.prescription_id), w = r && data.wearers.find(x => x.wearer_id === r.wearer_id);
  return !w || sameName(w.name, data.insurance.member_name);
}
// One pair is the benefit pair: the first pair in the bag that takes a prescription and is not for another wearer. Every
// other pair in the bag is an additional pair. A draft is not in the bag and never takes the benefit from a pair that is:
// it is priced as it would be once added, the benefit pair if the bag has none yet. An order line carries the role it
// was priced with.
const eligible = (data, l) => (l.lenses === null || RX_NEEDS.includes(l.lenses.vision_need)) && forMember(data, l);
function role(data, line) {
  if (line.coverage) return line.coverage;
  if (!benefitOf(data)) return 'none';
  const first = data.cart.lines.find(l => inBag(l) && eligible(data, l));
  if (first) return first.line_id === line.line_id ? 'benefit' : 'additional';
  return !inBag(line) && eligible(data, line) ? 'benefit' : 'additional';
}
// What pricing a pair depends on besides the catalogue: its role, and the day (a benefit can start on a later day).
const env = (ctx, data, line) => ({role:role(data, line), today:data.priced_on || c.today(ctx, data)});
const NONE = {role:'none', today:'9999-12-31'};

// The parts of the lenses chosen so far, at full price. The lens type is split in two for the plan: the clear lens of
// the vision need (the lens design, covered for the lens copay) and what a better lens type adds to it (an option).
function lensParts(data, L) {
  const parts = [];
  if (L.lens_type !== null) {
    const base = listPrice(data, 'lens_type', L.vision_need, null, 'clear'), full = listPrice(data, 'lens_type', L.vision_need, null, L.lens_type);
    parts.push({key:'base', list:Math.min(base, full)});
    if (L.lens_type !== 'clear') parts.push({key:L.lens_type, list:Math.max(0, full - base)});
  }
  if (L.light_treatment !== null) parts.push({key:L.light_treatment, list:listPrice(data, 'light_treatment', null, null, L.light_treatment)});
  if (L.thickness !== null && L.lens_type !== null) parts.push({key:L.thickness, list:listPrice(data, 'thickness', L.vision_need, L.lens_type, L.thickness)});
  if (L.addon !== null) parts.push({key:L.addon, list:listPrice(data, 'addon', null, null, L.addon)});
  return parts;
}
// What one lens part costs the customer and what the plan pays for it.
function partPrice(data, e, need, part) {
  const b = benefitOf(data);
  if (e.role === 'none' || !b) return {price:off(part.list, promotion(data, 'lenses', true)), plan:0};
  if (e.role === 'additional') return {price:pct(part.list, b.additional_pair_percent), plan:0};
  if (part.list === 0) return {price:0, plan:0};
  const listed = part.key === 'base' ? (b.lens_copay_cents[need] ?? null) : (b.option_copays.find(o => o.option === part.key) || {copay_cents:null}).copay_cents;
  const copay = b.lenses_available_on <= e.today ? listed : null;
  if (copay === null) return {price:pct(part.list, b.noncovered_discount_percent), plan:0};
  const price = Math.min(copay, part.list);
  return {price, plan:part.list - price};
}
function framePrice(data, e, x, lensed) {
  const b = benefitOf(data), list = x.list_price_cents;
  if (e.role === 'none' || !b) {
    // The frame costs the lower of its own current price and its full price with the promotion: the two do not add up.
    const fp = promotion(data, 'frame', lensed), promoted = off(list, fp);
    return promoted < x.price_cents ? amount(list, promoted, fp) : amount(list, x.price_cents, null);
  }
  if (e.role === 'additional') {
    const percent = lensed ? b.additional_pair_percent : b.noncovered_discount_percent;
    return amount(list, pct(list, percent), null, 0, percent + '% off with your plan: ' + (lensed ? 'a further complete pair' : 'not a complete pair'));
  }
  if (b.frame_available_on > e.today)
    return amount(list, pct(list, b.noncovered_discount_percent), null, 0, 'Your frame benefit is available from ' + c.dayLabel(b.frame_available_on) + '. Until then: ' + b.noncovered_discount_percent + '% off with your plan');
  const plan = Math.min(list, b.frame_allowance_cents);
  return amount(list, pct(list - plan, b.balance_discount_percent), null, plan, 'Frame allowance ' + c.money(b.frame_allowance_cents) + (list > plan ? ', then ' + b.balance_discount_percent + '% off the balance' : ''));
}
function lensBenefitLabel(data, e, need) {
  const b = benefitOf(data);
  if (e.role === 'none' || !b) return null;
  if (e.role === 'additional') return b.additional_pair_percent + '% off with your plan: a further complete pair';
  if (b.lenses_available_on > e.today) return 'Your lens benefit is available from ' + c.dayLabel(b.lenses_available_on) + '. Until then: ' + b.noncovered_discount_percent + '% off with your plan';
  const copay = b.lens_copay_cents[need] ?? null;
  return (copay === null ? NEED[need][0] + ' are not covered: ' + b.noncovered_discount_percent + '% off' : 'Lens copay ' + c.money(copay)) + '; covered options at their copay, other options ' + b.noncovered_discount_percent + '% off';
}
// What a pair costs. e is its role and the day (see env); without it the store's own prices and promotions apply.
function price(data, line, e = NONE) {
  const f = c.frame(data, line.frame_id), x = c.color(f, line.color_id), lensed = withLenses(line), covered = e.role !== 'none' && !!benefitOf(data);
  const frame = framePrice(data, e, x, lensed);
  let lenses = null;
  if (lensed) {
    const need = line.lenses.vision_need, parts = lensParts(data, line.lenses).map(p => ({list:p.list, ...partPrice(data, e, need, p)}));
    const list = parts.reduce((a, b) => a + b.list, 0), now = parts.reduce((a, b) => a + b.price, 0), plan = parts.reduce((a, b) => a + b.plan, 0);
    lenses = amount(list, now, !covered && now < list ? promotion(data, 'lenses', true) : null, plan, lensBenefitLabel(data, e, need));
  }
  const plan = line.lenses && line.lenses.protection_plan ? listPrice(data, 'protection_plan', null, null, 'plan') : 0;
  const listTotal = frame.list_cents + (lenses ? lenses.list_cents : 0) + plan, total = frame.price_cents + (lenses ? lenses.price_cents : 0) + plan;
  const planPaid = frame.plan_paid_cents + (lenses ? lenses.plan_paid_cents : 0);
  return {frame, lenses, protection_plan_cents:plan, protection_plan_label:plan ? c.money(plan) : null, list_total_cents:listTotal, total_cents:total, list_total_label:c.money(listTotal), total_label:c.money(total), on_sale:total < listTotal,
    coverage:covered ? e.role : 'none', discount_cents:listTotal - total - planPaid, plan_paid_cents:planPaid, plan_paid_label:planPaid ? c.money(planPaid) : null};
}

// ---- the steps with their options ---------------------------------------------------
const option = (value, [label, detail], list, now, selected, problem = null) => ({value, label, detail, list_price_cents:list, price_cents:now, price_label:c.money(now), list_price_label:now < list ? c.money(list) : null,
  selected, available:problem === null, reason:problem});
function steps(ctx, data, line) {
  const f = c.frame(data, line.frame_id), L = line.lenses || EMPTY, need = L.vision_need, e = env(ctx, data, line);
  const saved = line.prescription && line.prescription.kind === 'saved' ? c.prescription(data, line.prescription.prescription_id) : null;
  // What an option adds now: a lens type is its clear lens plus what the type adds, each priced by the pair's role.
  const now = (kind, v, list) => {
    if (kind !== 'lens_type') return partPrice(data, e, need, {key:v, list}).price;
    const base = Math.min(listPrice(data, 'lens_type', need, null, 'clear'), list);
    return partPrice(data, e, need, {key:'base', list:base}).price + (v === 'clear' ? 0 : partPrice(data, e, need, {key:v, list:list - base}).price);
  };
  const priced = (kind, table, values, pick, needArg, typeArg, problem = () => null) => values.map(v => {const list = listPrice(data, kind, needArg, typeArg, v); return option(v, table[v], list, now(kind, v, list), pick === v, problem(v));});
  const build = {
    vision_need:() => Object.keys(NEED).map(v => option(v, NEED[v], 0, 0, need === v,
      v === 'progressive' && saved && !hasAdd(saved) ? 'The prescription chosen for this pair has no ADD power.' : null)),
    prescription:() => [
      ...data.prescriptions.map((r, i) => [r, i]).sort((a, b) => c.parse(b[0].created_at) - c.parse(a[0].created_at) || b[1] - a[1]).map(([r]) => {
        const p = rxProblem(ctx, data, f, need, r), w = c.wearer(data, r.wearer_id);
        return option(r.prescription_id, [w.name + ', issued ' + c.dayLabel(r.issued_on), rxSummary(r)], 0, 0, !!saved && saved.prescription_id === r.prescription_id, p ? p.message : null);
      }),
      option('send_later', ['Send it later', 'We will ask for your prescription after checkout.'], 0, 0, !!line.prescription && line.prescription.kind === 'send_later')],
    lens_type:() => priced('lens_type', TYPE, Object.keys(TYPE), L.lens_type, need, null),
    light_treatment:() => priced('light_treatment', LIGHT, Object.keys(LIGHT), L.light_treatment, null, null),
    thickness:() => L.lens_type === null ? [] : priced('thickness', THICKNESS, Object.keys(THICKNESS), L.thickness, need, L.lens_type,
      v => saved && !thicknessFits(data, saved, v) ? 'Not suitable for this prescription: its strongest power is ' + c.power(strongest(saved)).replace(/^[+-]/, '') + '.' : null),
    addon:() => priced('addon', ADDON, Object.keys(ADDON), L.addon, null, null),
    protection_plan:() => {const cost = listPrice(data, 'protection_plan', null, null, 'plan'); return [option('yes', PLAN.yes, cost, cost, L.protection_plan === true), option('no', PLAN.no, 0, 0, L.protection_plan === false)];}
  };
  return stepsFor(line.lenses).map(step => ({step, title:TITLE[step], priced:!['vision_need', 'prescription'].includes(step), done:chosen(line, step), options:build[step]()}));
}
const eyeText = e => c.power(e.sphere) + (e.cylinder !== null ? ' ' + c.power(e.cylinder) + ' x ' + e.axis : '') + (e.add !== null ? ' ADD ' + c.power(e.add) : '');
const pdText = p => p.single !== null ? String(p.single) : p.right !== null ? p.right + ' / ' + p.left : 'not given';
const rxSummary = r => 'Right ' + eyeText(r.right) + ' · Left ' + eyeText(r.left) + ' · PD ' + pdText(r.pd) + (r.prism ? ' · prism' : '');

module.exports = {NEED, TYPE, LIGHT, THICKNESS, ADDON, PLAN, RX_NEEDS, EMPTY, stepsFor, chosen, complete, inBag, strongest, hasAdd, expired, thicknessFits, rxProblem, listPrice, promotion, price, steps, withLenses, rxSummary, eyeText, pdText,
  benefitOf, role, env, pct, forMember};
