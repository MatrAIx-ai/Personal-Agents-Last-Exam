'use strict';
// The agreement PDF (lungelot.agreement.get with with_document) [§3 Shared data "Documents"]: the parties, the plans and
// every dated price, the promotion, fees, billing, freezes, past due, guests, household, PT, cancellation with its method
// and clause, the drafted paragraphs named by agreement.text_ids and the signature line. It reads only the agreement,
// the profile, the plans, the price book and the clubs it names, never the clock.
const fs = require('node:fs');
const path = require('node:path');
const zone = require('../zone.cjs');
const money = require('../money.cjs');
const pdf = require('./pdf.cjs');

const BANK = path.join(__dirname, '..', '..', 'data', 'text', 'bank.json');
let bank;
// A drafted paragraph by key from data/text/bank.json ({entries: {key: {text}}}); null when the bank or key is missing.
function bankText(key) {
  if (bank === undefined) bank = fs.existsSync(BANK) ? JSON.parse(fs.readFileSync(BANK, 'utf8')) : null;
  const entries = bank && (bank.entries || bank), entry = entries ? entries[key] : null;
  return typeof entry === 'string' ? entry : entry && typeof entry.text === 'string' ? entry.text : null;
}

const PLAN_NAMES = {addon:'Household add-on'};
const address = club => club.name + ', ' + club.address.line1 + ', ' + club.address.city + ', ' + club.address.region + ' ' + club.address.postal;
const days = n => n + ' day' + (n === 1 ? '' : 's');
// 'agreement:past_due' -> 'Past due'.
function headingOf(key) {
  const s = String(key).split(':').pop().replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function agreement(data, texts = bankText) {
  const a = data.agreement, t = a.terms, p = data.profile, fz = t.freeze, g = t.guests, hh = t.household;
  const clubs = new Map((data.clubs || []).map(c => [c.club_id, c]));
  const plans = data.plans || [], planName = id => (plans.find(x => x.plan_id === id) || {}).name || PLAN_NAMES[id] || id;
  const home = clubs.get(p.home_club_id), cxlClub = clubs.get(a.cancellation.club_id);
  const blocks = [
    {type:'title', text:'Lungelot membership agreement'},
    {type:'small', text:'Agreement ' + a.agreement_id + ' - signed ' + zone.longDate(a.signed_on) + ' - member since ' + zone.longDate(a.member_since)},
    {type:'rule'},
    {type:'heading', text:'Parties'},
    {type:'text', text:'Lungelot, operator of the Lungelot clubs, and ' + p.name + ' (member ' + p.member_id + ', ' + p.email + ', ' + p.phone + ').' +
      (home ? ' Home club: ' + address(home) + '.' : '')},
    {type:'heading', text:'Plans'}
  ];
  for (const plan of plans) {
    blocks.push({type:'row', bold:true, left:plan.name, right:''});
    blocks.push({type:'text', text:(plan.clubs === 'all' ? 'Access to every Lungelot club. ' : 'Access to the home club only. ') +
      (plan.passes_per_cycle ? plan.passes_per_cycle + ' guest passes per billing cycle. ' : 'No guest passes. ') +
      (plan.addons_allowed ? 'Household add-ons allowed.' : 'No household add-ons.') + (plan.description ? '\n' + plan.description : '')});
  }
  blocks.push({type:'heading', text:'Prices'});
  const rank = id => { const i = plans.findIndex(x => x.plan_id === id); return i < 0 ? plans.length : i; };
  const book = (data.price_book || []).slice().sort((x, y) => rank(x.plan_id) - rank(y.plan_id) || (x.effective_from < y.effective_from ? -1 : 1));
  for (const e of book) {
    blocks.push({type:'row', left:planName(e.plan_id) + ' from ' + zone.longDate(e.effective_from) + (e.notice_id ? ' (notice ' + e.notice_id + ')' : ''),
      right:money.format(e.monthly_cents) + ' a month'});
  }
  const pr = a.promotion;
  if (pr) {
    blocks.push({type:'text', text:'Promotion ' + pr.promotion_id + ': ' + planName(pr.plan_id) + ' at ' + money.format(pr.monthly_cents) + ' a month from ' +
      zone.longDate(pr.from) + ' through ' + zone.longDate(pr.through) + '. The promotion is lost at any plan change.'});
  }
  blocks.push({type:'text', text:'A price change takes effect only after at least ' + days(t.price_notice_days) + ' of written notice.'});
  blocks.push(
    {type:'heading', text:'Fees'},
    {type:'row', left:'Enrollment fee (paid ' + zone.longDate(a.enrollment.paid_on) + ')', right:money.format(a.enrollment.fee_cents)},
    {type:'row', left:'Annual fee, each ' + zone.monthDay('2000-' + t.annual_fee_date) + ' while the membership is in effect, frozen or pending cancellation included',
      right:money.format(t.annual_fee_cents)},
    {type:'row', left:'Freeze fee, per frozen billing cycle, instead of dues', right:money.format(fz.fee_cents)},
    {type:'heading', text:'Billing'},
    {type:'text', text:'Dues are billed in advance on day ' + t.billing_day + ' of each month to the default card on file. A change during a cycle is ' +
      'prorated: price x days left / days in the cycle, counted in local calendar days and rounded half up to the cent, applied once ' +
      'to the monthly total. Upgrades and household add-ons take effect at once with a prorated charge; downgrades and add-on removals ' +
      'take effect on the next billing date.'},
    {type:'heading', text:'Freezes'},
    {type:'text', text:'A freeze covers ' + fz.min_cycles + ' to ' + fz.max_cycles + ' whole billing cycles from a billing date and must be asked at least ' +
      days(fz.lead_days) + ' before it starts. At most ' + fz.yearly_cap_cycles + ' frozen cycles count per calendar year, by the year a freeze ' +
      'starts. Add-ons freeze too: no access and no PT booking while frozen. Each frozen cycle costs the freeze fee instead of dues; ' +
      'the annual fee is still charged.' + (fz.medical_waiver ? ' For a medical freeze the fee is waived once a valid provider note is ' +
      'attached (PDF, PNG or JPEG, up to ' + Math.floor(fz.note_max_bytes / 1024) + ' KiB, at most ' + fz.note_max_count + ' per account); if ' +
      'the club rejects the note, the fee applies again to the cycles posted later.' : '') + ' Ending a freeze early charges the ' +
      'prorated dues for the rest of the cycle less that cycle\'s freeze fee.'},
    {type:'heading', text:'Past due'},
    {type:'text', text:'A declined charge makes the account past due. Check-ins are refused from day ' + t.past_due_grace_days + ' after the first ' +
      'unpaid charge was declined. While past due, freezes, upgrades, add-ons, guest passes and PT bookings are not available; ' +
      'cancellation is. Paying the balance ends it.'},
    {type:'heading', text:'Guests'},
    {type:'text', text:'Guest passes come with the plan, per billing cycle of the visit date, shared by the account. One guest per member per ' +
      'day; the guest must be ' + g.min_age + ' or older on the visit date and have a waiver on file or sign it at the desk, and the host ' +
      'checks in at that club that day. Passes are issued up to ' + days(g.window_days) + ' ahead and count once issued unless ' +
      'cancelled before the visit date.'},
    {type:'heading', text:'Household'},
    {type:'text', text:'Up to ' + hh.max_addons + ' add-ons on a plan that allows them. Adults (' + hh.adult_min_age + ' or older) may use every club ' +
      'or the home club; teens (' + hh.teen_min_age + ' to ' + hh.teen_max_age + ') use the home club from ' + zone.clock(hh.teen_hours.from) +
      ' to ' + zone.clock(hh.teen_hours.to) + '. A removal takes effect on the next billing date.'},
    {type:'heading', text:'Personal training'},
    {type:'text', text:'Sessions last ' + t.pt.session_minutes + ' minutes and are booked ' + t.pt.book_min_hours + ' hours to ' +
      days(t.pt.book_max_days) + ' ahead within the package\'s validity. Cancelling ' + t.pt.cancel_hours + ' hours or more ahead returns ' +
      'the session; a later cancellation forfeits it. Sessions left when a cancellation takes effect are forfeited.'},
    {type:'heading', text:'Cancellation'},
    {type:'text', text:(a.cancellation.method === 'online' ? 'The member may cancel online in the member portal, in writing by mail or at the club. '
      : 'The member cancels in writing, in person at a club or by mail. ') + 'Cancellation takes effect on the first billing date on or after ' +
      days(a.cancellation.notice_days) + ' from the day the notice is received; no dues are charged that day.'}
  );
  if (a.cancellation.clause) blocks.push({type:'text', text:a.cancellation.clause});
  if (cxlClub) blocks.push({type:'text', text:'Club address for notices: ' + address(cxlClub) + '.'});
  const keys = Array.isArray(a.text_ids) ? a.text_ids : Object.values(a.text_ids || {});
  for (const key of keys) {
    const text = texts(key);
    if (text) blocks.push({type:'heading', text:headingOf(key)}, {type:'text', text});
  }
  blocks.push(
    {type:'space', size:12},
    {type:'rule'},
    {type:'text', text:'Signed online by ' + p.name + ' on ' + zone.longDate(a.signed_on) + '.'}
  );
  const bytes = pdf.render({title:'Lungelot membership agreement ' + a.agreement_id, created:a.signed_on, blocks});
  return pdf.fileOf('agreement-' + a.agreement_id + '.pdf', 'application/pdf', bytes);
}

module.exports = {agreement};
