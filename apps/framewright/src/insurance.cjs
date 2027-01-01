'use strict';
// Workflow 2: the plans the store accepts and the eligibility check. The store shows only what the check returns and
// never works out a plan's rules beyond the figures in that result. The result is held for the session: it is state
// of the run, never of the account, so a reset or an expired session drops it and a later session checks again.
// The three groups of plans, the two steps of the check and its fields follow the reference store's insurance page.
const crypto = require('node:crypto');
const c = require('./common.cjs');
const lenses = require('./lenses.cjs');
const benefits = require('./benefit.cjs');
const {fail} = c;

const ACCESS_LABEL = {online:'Accepted online and in store', in_store_only:'Accepted in store only', out_of_network:'Out-of-network'};
const RESULT_LABEL = {in_network:'In-network', in_store_only:'In-network, in store only', out_of_network:'Out-of-network', coverage_ended:'Coverage ended', not_found:'Member not found'};
const OPTION_LABEL = {blue_light:'Blue-violet light filtering', light_responsive:'Light-responsive', xtractive:'Transitions XTRActive', xtractive_polarized:'Transitions XTRActive Polarized',
  '1.59':'Thin lenses (1.59)', '1.67':'Extra-thin lenses (1.67)', '1.74':'Ultimate thinnest lenses (1.74)', ar_standard:'Standard anti-reflective coating', ar_premium:'Premium anti-reflective coating'};
const RANK = ['online', 'in_store_only', 'out_of_network'];
// A plan is shown under the widest access any of its networks has.
const best = p => RANK.find(a => p.networks.some(n => n.access === a));
const planView = p => ({id:p.plan_id, ...c.copy(p), access:best(p), access_label:ACCESS_LABEL[best(p)]});
const plans = (ctx, data) => ({plans:data.plans.map(planView)});

function message(data, e, p) {
  if (e.result === 'in_network') return 'Your plan is in-network. Your benefits are applied to the bag: every pair shows what the plan pays and what you pay. Insurance benefits cannot be combined with a promotion.';
  if (e.result === 'in_store_only') return p.name + ' is accepted in our stores only. Online, the order goes ahead at the store\'s prices; visit a store to use your benefit.';
  if (e.result === 'out_of_network') return 'Your plan is out-of-network. You can order at the store\'s prices and send the itemized receipt of your order to ' + p.name + ' for reimbursement.';
  if (e.result === 'coverage_ended') return p.name + ' reports that this coverage has ended. No benefit was applied.';
  return p.name + ' found no member with these details. Check the name, date of birth and zip code against the plan\'s records. No benefit was applied.';
}
function view(ctx, data, e) {
  const p = c.plan(data, e.plan_id), n = e.network_id ? p.networks.find(x => x.network_id === e.network_id) : null, b = e.benefit, today = c.today(ctx, data);
  // A part an order of this store took is used for the plan year; it says which order, and when it is available again.
  const open = (on, what, part) => {
    const o = b && e.member_id ? benefits.usedBy(data, e.member_id, b.plan_year, part) : null, used = o && on > today;
    return {available:on <= today, available_on:on, used_by_order:used ? o.order_id : null,
      label:on <= today ? what + ' benefit available now' : used ? what + ' benefit of ' + b.plan_year + ' used on order ' + o.order_id.replace(/^[a-z]+-/, '') + '. Available again from ' + c.dayLabel(on) : what + ' benefit available from ' + c.dayLabel(on)};
  };
  const summary = [{label:'Plan', value:p.name + (n ? ' (' + n.name + ')' : '')}];
  if (e.member_name) summary.push({label:'Member', value:e.member_name});
  summary.push({label:'Result', value:RESULT_LABEL[e.result]});
  if (b) {
    const copay = k => b.lens_copay_cents[k] === null ? 'not covered' : c.money(b.lens_copay_cents[k]) + ' copay';
    summary.push({label:'Frame', value:c.money(b.frame_allowance_cents) + ' allowance, then ' + b.balance_discount_percent + '% off the balance. ' + open(b.frame_available_on, 'Frame', 'frame').label + '.'});
    summary.push({label:'Lenses', value:'Single vision: ' + copay('single_vision') + '. Progressive: ' + copay('progressive') + '. ' + open(b.lenses_available_on, 'Lens', 'lenses').label + '.'});
    summary.push({label:'Lens options', value:b.option_copays.length ? b.option_copays.map(o => OPTION_LABEL[o.option] + ' ' + c.money(o.copay_cents)).join('; ') + '.' : 'No option is covered.'});
    summary.push({label:'Items not covered', value:b.noncovered_discount_percent + '% off the full price.'});
    summary.push({label:'A further pair', value:b.additional_pair_percent + '% off a complete pair in the same order.'});
    summary.push({label:'Plan year', value:String(b.plan_year)});
  }
  return {id:e.eligibility_id, ...c.copy(e), plan_name:p.name, network_name:n ? n.name : null, result_label:RESULT_LABEL[e.result], message:message(data, e, p), applies_online:e.result === 'in_network',
    frame:b ? open(b.frame_available_on, 'Frame', 'frame') : null, lenses:b ? open(b.lenses_available_on, 'Lens', 'lenses') : null, summary};
}
const get = (ctx, data) => ({insurance:data.insurance ? view(ctx, data, data.insurance) : null});
const realDay = day => {const t = Date.parse(day + 'T00:00:00Z'); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day;};
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

function check(ctx, data, args) {
  const p = c.plan(data, args.plan_id), today = c.today(ctx, data);
  if (data.cart.promo_code !== null) fail('promo_not_combinable', 'Insurance benefits cannot be combined with a promotion code. Take the code ' + data.cart.promo_code + ' off the bag first. Nothing was checked.');
  const e = {eligibility_id:null, plan_id:p.plan_id, network_id:null, member_id:null, member_name:null, result:'not_found', checked_at:ctx.virtual_now, benefit:null};
  if (p.networks.every(n => n.access === 'out_of_network')) {e.result = 'out_of_network'; e.network_id = p.networks[0].network_id;}   // as on the reference: known from the plan alone
  else {
    for (const k of ['first_name', 'last_name', 'date_of_birth', 'zip_code']) if (args[k] === undefined) fail('invalid_arguments', 'Give the member\'s first name, last name, date of birth and zip code. Nothing was checked.');
    if (!realDay(args.date_of_birth)) fail('invalid_arguments', 'The date of birth ' + args.date_of_birth + ' is not a calendar day. Nothing was checked.');
    e.member_name = args.first_name.trim() + ' ' + args.last_name.trim();
    const m = data.members.find(x => x.plan_id === p.plan_id && same(x.first_name, args.first_name) && same(x.last_name, args.last_name) && x.date_of_birth === args.date_of_birth && x.zip_code === args.zip_code.trim()
      && (args.member_id === undefined || x.member_id === args.member_id));
    if (m && m.coverage_start <= today) {
      const n = p.networks.find(x => x.network_id === m.network_id);
      e.network_id = n.network_id; e.member_id = m.member_id;
      if (m.coverage_end !== null && m.coverage_end < today) e.result = 'coverage_ended';
      else if (n.access !== 'online') e.result = n.access;
      else {
        const year = Number(today.slice(0, 4)), s = data.benefit_schedules.find(x => x.plan_id === p.plan_id && x.network_id === n.network_id && x.plan_year === year);
        if (!s) fail('not_available', p.name + ' has published no benefit schedule for ' + year + '. Nothing was checked.');
        const {plan_id, network_id, ...terms} = c.copy(s);
        e.result = 'in_network'; e.benefit = {...terms, frame_available_on:m.frame_available_on, lenses_available_on:m.lenses_available_on};
      }
    }
  }
  e.eligibility_id = 'elig-' + crypto.createHash('sha256').update(JSON.stringify([e.plan_id, e.member_id, e.member_name, e.result, e.checked_at])).digest('hex').slice(0, 10);
  data.insurance = e;
  c.log(ctx, c.PREFIX + 'insurance_checked', {record_id:e.eligibility_id, plan_id:p.plan_id, result:e.result});
  return {id:e.eligibility_id, outcome:e.result, insurance:view(ctx, data, e)};
}
function clear(ctx, data) {
  const had = data.insurance !== null;
  data.insurance = null;
  c.log(ctx, c.PREFIX + 'insurance_cleared', {outcome:had ? 'cleared' : 'unchanged'});
  return {outcome:had ? 'cleared' : 'unchanged'};
}
// One line for the pages and the notices: which plan priced an order or a preview.
const label = (data, e) => e ? c.plan(data, e.plan_id).name + ': ' + RESULT_LABEL[e.result].toLowerCase() + (lenses.benefitOf({insurance:e}) ? ', benefit applied' : ', no benefit applied') : null;
module.exports = {plans, get, check, clear, view, planView, label, RESULT_LABEL, ACCESS_LABEL, OPTION_LABEL};
