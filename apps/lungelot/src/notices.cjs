'use strict';
// Notices to Mail [§3 Events and notifications]: the five builders the handlers call in the committing write or event,
// and the CloudEvents 1.0 envelope the host-run src/publisher.cjs sends. Each notice is an App record with hand-written
// ASCII text filled from records; its ID derives from the account, kind, object and committing call [§3 Derived IDs].
// build() runs after the handler has stored the record the notice is about.
const zone = require('./zone.cjs');
const money = require('./money.cjs');
const ids = require('./ids.cjs');

const APP = 'lungelot', TYPE = 'org.pale.mail.notification.v1', PAYLOAD = 'urn:pale:email-payload:1', CHANNEL = 'channel.email';
// Mail keeps the CloudEvents id as the message thread_id, at most 100 characters.
const MAX_ID = 100;
const KINDS = Object.freeze({
  payment_failed:{object_type:'charge', route_id:'billing', subkinds:[null]},
  price_change:{object_type:'price_notice', route_id:'membership', subkinds:[null]},
  cancellation_update:{object_type:'cancellation', route_id:'cancel', subkinds:['online_received', 'club_processed', 'reversed']},
  freeze_update:{object_type:'freeze', route_id:'freeze', subkinds:['scheduled', 'note_rejected', 'ended_early']},
  pt_session_update:{object_type:'pt_session', route_id:'pt', subkinds:['trainer', 'club']}
});

const find = (list, key, id) => (list || []).find(r => r[key] === id) || null;
function need(record, what) {
  if (!record) throw new Error('A notice needs ' + what);
  return record;
}
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const joinAnd = items => (items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]);
const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const firstName = name => String(name).trim().split(/\s+/)[0];
const cardLabel = card => (card ? (card.brand === 'debit' ? 'Debit' : 'Credit') + ' card ending ' + card.last4 : 'your card on file');
const amountOn = item => money.format(item.cents) + ' on ' + zone.longDate(item.date);
// "Owen's and Isla's add-ons", "Owen's add-on".
const addonPhrase = list => joinAnd(list.map(a => firstName(a.name) + "'s")) + (list.length === 1 ? ' add-on' : ' add-ons');

// Figures from records [§2 terms]: the billing dates, the plan, price and add-ons in force on a local date, a frozen
// cycle, what dues on a billing date would be, and what is still due before a date. The rule engines compute the same
// facts; notices read only records and the base modules.
const terms = data => data.agreement.terms;
function billingDateOnOrAfter(data, d) {
  const same = d.slice(0, 8) + String(terms(data).billing_day).padStart(2, '0');
  return d <= same ? same : zone.addMonths(same, 1);
}
function billingDateOnOrBefore(data, d) {
  const same = d.slice(0, 8) + String(terms(data).billing_day).padStart(2, '0');
  return same <= d ? same : zone.addMonths(same, -1);
}
function inEffect(data, d) {
  const m = data.membership;
  if (m.started_on > d || (m.ended_on && m.ended_on <= d)) return false;
  return !(data.cancellations || []).some(c => (c.state === 'pending' || c.state === 'effective') && c.effective_on <= d);
}
function planOn(data, d) {
  const down = (data.plan_changes || []).find(c => c.kind === 'downgrade' && c.state === 'scheduled' && c.effective_on <= d);
  if (down) return down.to_plan_id;
  const t = zone.startOfDay(d), period = (data.membership.periods || []).find(p => zone.parse(p.since) <= t && (p.until === null || t < zone.parse(p.until)));
  return period ? period.plan_id : data.membership.plan_id;
}
function bookPrice(data, planId, d) {
  let best = null;
  for (const e of data.price_book || []) if (e.plan_id === planId && e.effective_from <= d && (!best || e.effective_from > best.effective_from)) best = e;
  return best ? best.monthly_cents : 0;
}
function planPrice(data, planId, d) {
  const pr = data.agreement.promotion;
  if (pr && pr.plan_id === planId && pr.from <= d && d <= pr.through && (!pr.lost_on || pr.lost_on > d)) return pr.monthly_cents;
  return bookPrice(data, planId, d);
}
function addonsOn(data, d) {
  const plan = find(data.plans, 'plan_id', planOn(data, d));
  if (!plan || !plan.addons_allowed) return [];
  return (data.household || []).filter(a => a.added_on <= d && (!a.removed_on || a.removed_on > d) && (!a.removal_effective || a.removal_effective > d));
}
const covers = (f, d) => f.state !== 'cancelled' && f.start <= d && d < (f.ended_on || f.resume_on);
const waived = f => f.kind === 'medical' && !!f.note && (f.note.state === 'on_file' || f.note.state === 'approved');
function duesOn(data, d) {
  if (!inEffect(data, d)) return null;
  const f = (data.freezes || []).find(x => covers(x, d));
  if (f) return {kind:'freeze_fee', cents:waived(f) ? 0 : f.fee_cents, addons:[]};
  const addons = addonsOn(data, d), plan = planOn(data, d);
  return {kind:'dues', cents:planPrice(data, plan, d) + addons.length * bookPrice(data, 'addon', d), addons, promotion:planPrice(data, plan, d) !== bookPrice(data, plan, d)};
}
const feeDate = (data, year) => year + '-' + terms(data).annual_fee_date;
const feePosted = (data, d) => (data.charges || []).some(c => c.kind === 'annual_fee' && c.date === d);
// The first annual fee date on or after today that has no posting yet.
function nextFee(data, today) {
  let d = feeDate(data, today.slice(0, 4));
  while (d < today || feePosted(data, d)) d = feeDate(data, String(Number(d.slice(0, 4)) + 1));
  return d;
}
// Unpaid declined charges, billing dates after the latest posting (with none, from the current cycle's) and before
// `until` (awaiting or projected), and annual fees from today to `until`, oldest first; nothing of 0 cents.
function stillDue(data, today, until) {
  const out = [], charges = data.charges || [];
  for (const c of charges) if (c.state === 'declined') out.push({date:c.date, cents:c.amount_cents});
  const posted = charges.filter(c => c.kind === 'dues' || c.kind === 'freeze_fee').map(c => c.date).sort();
  let d = posted.length ? zone.addMonths(posted[posted.length - 1], 1) : billingDateOnOrBefore(data, today);
  for (; d < until; d = zone.addMonths(d, 1)) {
    const dues = duesOn(data, d);
    if (dues) out.push({date:d, cents:dues.cents});
  }
  for (let y = Number(today.slice(0, 4)); feeDate(data, y) < until; y++) {
    const f = feeDate(data, y);
    if (f >= today && inEffect(data, f) && !feePosted(data, f)) out.push({date:f, cents:terms(data).annual_fee_cents});
  }
  return out.filter(x => x.cents > 0).sort(byDate);
}
// Add-ons still in effect on the day before that date, so their access ends with the membership.
function addonsEnding(data, d) {
  return (data.household || []).filter(a => a.state !== 'removed' && a.added_on < d && (!a.removal_effective || a.removal_effective >= d))
    .sort((a, b) => (a.added_on + a.member_id < b.added_on + b.member_id ? -1 : 1));
}

function paymentFailed(data, chargeId, subkind, now) {
  const c = need(find(data.charges, 'charge_id', chargeId), 'the charge ' + chargeId);
  const a = need(c.attempts[c.attempts.length - 1], 'a declined attempt on ' + chargeId);
  const what = {dues:'your dues of ', freeze_fee:'the freeze fee of ', annual_fee:'the annual fee of '}[c.kind] || 'the charge of ';
  const amount = money.format(c.amount_cents), today = zone.localDate(now);
  const unpaid = (data.charges || []).filter(x => x.state === 'declined');
  const balance = money.sum(unpaid.map(x => x.amount_cents));
  const first = unpaid.map(x => x.declined_since).filter(Boolean).sort()[0] || zone.localDate(a.at);
  const from = zone.addDays(first, terms(data).past_due_grace_days), retry = a.attempt > 1;
  const declinedOn = zone.localDate(a.at) === c.date ? ' was declined on the billing date' : ' was declined on ' + zone.longDate(a.at);
  return {
    title:retry ? 'Lungelot: retry of the ' + amount + ' charge of ' + zone.longDate(c.date) + ' declined' : 'Lungelot: payment of ' + amount + ' declined',
    body:(retry ? 'The retry of the same ' + amount + ' charge for ' : 'Your payment of ' + amount + ' for ') + what + zone.longDate(c.date) +
      declinedOn + ' (' + cardLabel(find(data.cards, 'method_id', a.method_id)) + ').' + (retry ? ' It is not a new charge.' : '') + '\n\n' +
      'Your account is past due: the balance is ' + money.format(balance) + '. ' +
      (today < from ? 'If it is still unpaid, check-ins are refused from ' + zone.longDate(from) + '.' : 'Check-ins are refused until it is paid.') +
      '\n\nPay it in Billing.'
  };
}

function priceChange(data, noticeId, subkind, now) {
  const n = need(find(data.price_notices, 'notice_id', noticeId), 'the price notice ' + noticeId);
  const plan = find(data.plans, 'plan_id', n.plan_id), name = plan ? plan.name : n.plan_id === 'addon' ? 'household add-on' : n.plan_id;
  const today = zone.localDate(now), current = bookPrice(data, n.plan_id, today), price = money.format(n.new_monthly_cents);
  const parts = [(current ? 'The ' + name + ' price changes from ' + money.format(current) + ' to ' + price : 'The ' + name + ' price becomes ' + price) +
    ' a month on ' + zone.longDate(n.effective_from) + '.'];
  const first = billingDateOnOrAfter(data, n.effective_from), dues = duesOn(data, first);
  if (!dues) parts.push('Your membership ends before ' + zone.longDate(first) + '.');
  else if (dues.kind === 'freeze_fee') parts.push('Your membership is frozen on ' + zone.longDate(first) + '; the new price applies to dues after the freeze.');
  else {
    parts.push('Your own dues from ' + zone.longDate(first) + ': ' + money.format(dues.cents) + ' a month' + (dues.promotion ? ' at your promotional price' : '') +
      (dues.addons.length ? ' with ' + addonPhrase(dues.addons) : '') + '.');
  }
  const b = n.basis;
  if (b) {
    const [y, m] = b.period.split('-').map(Number);
    parts.push('This change follows the ' + money.formatTenthsPct(Math.abs(b.change_tenths_pct)) + (b.change_tenths_pct < 0 ? ' fall' : ' rise') +
      ' in the U.S. consumer price index for club membership and participant sports fees over the 12 months to ' + zone.MONTH_NAMES[m - 1] + ' ' + y + '.');
  } else parts.push('Lungelot sets this price; it is not tied to a price index.');
  parts.push('See the price history in Membership.');
  return {title:'Lungelot: ' + name + ' price changes to ' + price + ' on ' + zone.longDate(n.effective_from), body:parts.join('\n\n')};
}

function cancellationUpdate(data, cancellationId, subkind, now) {
  const c = need(find(data.cancellations, 'cancellation_id', cancellationId), 'the cancellation ' + cancellationId);
  const eff = c.effective_on, last = zone.addDays(eff, -1), today = zone.localDate(now);
  const short = d => (d.slice(0, 4) === eff.slice(0, 4) ? zone.monthDay(d) : zone.longDate(d));
  const addons = addonsEnding(data, eff);
  if (subkind === 'reversed') {
    const dues = duesOn(data, eff), fee = nextFee(data, today);
    const resume = [dues && dues.kind === 'dues' && dues.cents > 0 ? 'Dues continue as usual: ' + amountOn({date:eff, cents:dues.cents}) + '.' : '',
      inEffect(data, fee) ? 'The ' + money.format(terms(data).annual_fee_cents) + ' annual fee on ' + zone.longDate(fee) + ' is charged as usual.' : ''].filter(Boolean);
    return {
      title:'Lungelot: cancellation reversed (' + c.reversal_confirmation + ')',
      body:'Your cancellation (confirmation ' + c.confirmation + ') was reversed on ' + zone.longDate(c.reversed_at) + ' (reversal ' +
        c.reversal_confirmation + ').\n\nYour membership' + (addons.length ? ' and ' + addonPhrase(addons) + ' continue' : ' continues') +
        ' after ' + zone.longDate(last) + '; nothing ends on ' + zone.longDate(eff) + '.' + (resume.length ? ' ' + resume.join(' ') : '') +
        '\n\nSee Membership > Cancel.'
    };
  }
  const received = zone.longDate(c.received_on);
  const opening = subkind === 'online_received' ? 'We received your online cancellation request on ' + received
    : 'The club processed your cancellation ' + (c.channel === 'mail' ? 'letter, received by mail on ' : 'request made at the club on ') + received;
  const due = stillDue(data, today, eff), fee = nextFee(data, today);
  const charged = fee < eff && inEffect(data, fee);
  const dueText = [due.length ? 'Still due: ' + joinAnd(due.map(amountOn)) + '.' : 'Nothing more is due.',
    charged ? 'The annual fee on ' + zone.longDate(fee) + ' is still charged.' : 'No annual fee on ' + zone.longDate(fee) + '.'];
  if ((data.pt_packages || []).some(p => p.state === 'active')) dueText.push('PT sessions left on ' + short(eff) + ' are forfeited.');
  return {
    title:'Lungelot: ' + (subkind === 'online_received' ? 'cancellation request received' : 'cancellation processed') + ' (' + c.confirmation + ')',
    body:opening + ' (confirmation ' + c.confirmation + ').\n\n' +
      'Your membership' + (addons.length ? ' and ' + addonPhrase(addons) + ' end' : ' ends') + ' on ' + zone.longDate(eff) +
      ' (last club day ' + short(last) + ').\n\n' + dueText.join(' ') + '\n\nReverse it until ' + short(last) + ' in Membership > Cancel.'
  };
}

function freezeUpdate(data, freezeId, subkind, now) {
  const f = need(find(data.freezes, 'freeze_id', freezeId), 'the freeze ' + freezeId);
  const dates = [];
  for (let k = 0; k < f.cycles; k++) dates.push(zone.addMonths(f.start, k));
  if (subkind === 'note_rejected') {
    const later = dates.filter(d => d >= zone.localDate(now) && !(data.charges || []).some(c => c.kind === 'freeze_fee' && c.date === d));
    return {
      title:'Lungelot: provider note not accepted',
      body:'The club did not accept the provider note for your medical freeze from ' + zone.longDate(f.start) + ' (decided ' +
        zone.longDate((f.note && f.note.decided_at) || now) + ').\n\n' + (later.length ? 'The ' + money.format(f.fee_cents) +
        ' freeze fee applies again to the later postings: ' + joinAnd(later.map(d => amountOn({date:d, cents:f.fee_cents}))) + '.'
        : 'Every frozen cycle is already posted, so no fee changes.') + '\n\nSee it in Membership > Freeze.'
    };
  }
  if (subkind === 'ended_early') {
    const c = (data.charges || []).filter(x => x.kind === 'freeze_end' && x.date === f.ended_on).pop();
    const line = code => ((c && c.lines.find(l => l.code === code)) || {}).cents;
    const prorated = line('freeze_end_proration'), credit = line('freeze_fee_credit');
    const card = c && c.attempts.length ? cardLabel(find(data.cards, 'method_id', c.attempts[0].method_id)) : null;
    return {
      title:'Lungelot: freeze ended early on ' + zone.longDate(f.ended_on),
      body:'Your freeze from ' + zone.longDate(f.start) + ' ended early on ' + zone.longDate(f.ended_on) + '; your access is back from that day.\n\n' +
        (c && c.amount_cents > 0 ? 'Charged now: ' + money.format(c.amount_cents) + (prorated !== undefined ? ' (prorated dues of ' + money.format(prorated) +
          (credit ? ' less the ' + money.format(-credit) + ' freeze fee of this cycle' : '') + ')' : '') + (card ? ', paid with ' + card : '') + '.'
          : 'Nothing more is charged for this cycle.') + '\n\nSee it in Billing.'
    };
  }
  const last = zone.addDays(f.resume_on, -1), free = waived(f), t = terms(data);
  const fees = [];
  for (let y = Number(f.start.slice(0, 4)); feeDate(data, y) < f.resume_on; y++) {
    if (feeDate(data, y) >= f.start && inEffect(data, feeDate(data, y))) fees.push(feeDate(data, y));
  }
  const addons = (data.household || []).filter(a => a.state !== 'removed' && a.added_on < f.resume_on && (!a.removal_effective || a.removal_effective > f.start));
  const aff = f.affected || {}, sessions = (aff.session_ids || []).length, passes = (aff.pass_ids || []).length;
  const lost = [sessions ? count(sessions, 'PT session') + ' (returned to your package)' : '', passes ? count(passes, 'guest pass') : ''].filter(Boolean);
  const notes = [addons.length ? addonPhrase(addons).replace(/^./, ch => ch.toUpperCase()) + (addons.length === 1 ? ' is' : ' are') + ' frozen too.' : '',
    lost.length ? 'Cancelled for the freeze: ' + joinAnd(lost) + '.' : ''].filter(Boolean);
  return {
    title:'Lungelot: freeze scheduled from ' + zone.longDate(f.start),
    body:'Your ' + (f.kind === 'medical' ? 'medical ' : '') + 'freeze is scheduled: frozen from ' + zone.longDate(f.start) + ' through ' + zone.longDate(last) +
      ' (' + count(f.cycles, 'billing cycle') + '); access returns on ' + zone.longDate(f.resume_on) + '.\n\n' +
      (free ? 'Freeze fees: $0.00 with your provider note on file.' : 'Freeze fees: ' + joinAnd(dates.map(d => amountOn({date:d, cents:f.fee_cents}))) + '.') +
      fees.map(d => ' The ' + money.format(t.annual_fee_cents) + ' annual fee on ' + zone.longDate(d) + ' is still charged.').join('') +
      (notes.length ? '\n\n' + notes.join(' ') : '') + '\n\nSee it in Membership > Freeze.'
  };
}

function ptSessionUpdate(data, sessionId, subkind, now) {
  const s = need(find(data.pt_sessions, 'session_id', sessionId), 'the PT session ' + sessionId);
  const trainer = find(data.trainers, 'trainer_id', s.trainer_id), club = find(data.clubs, 'club_id', s.club_id);
  const pkg = need(find(data.pt_packages, 'package_id', s.package_id), 'the PT package of ' + sessionId);
  const mine = (data.pt_sessions || []).filter(x => x.package_id === pkg.package_id);
  const left = pkg.size - mine.filter(x => x.state === 'completed' || x.state === 'late_cancelled' || x.state === 'booked').length;
  const who = trainer ? trainer.name : s.trainer_id, where = club ? club.name : s.club_id;
  const when = zone.weekdayDate(s.start) + ' at ' + zone.clock(s.start);
  return {
    title:'Lungelot: PT session on ' + zone.monthDay(s.start) + ' cancelled by ' + (subkind === 'trainer' ? 'your trainer' : 'the club'),
    body:(subkind === 'trainer' ? who + ' cancelled your personal training session at ' + where + ' on ' + when + '.'
      : where + ' cancelled your personal training session with ' + who + ' on ' + when + ' because the club is closed that day.') +
      '\n\nThe session was returned to your package: ' + count(left, 'session') + ' left, valid for sessions through ' + zone.longDate(pkg.expires_on) +
      '.\n\nBook another time in Personal training.'
  };
}

const TEXTS = {payment_failed:paymentFailed, price_change:priceChange, cancellation_update:cancellationUpdate, freeze_update:freezeUpdate,
  pt_session_update:ptSessionUpdate};

// build(kind, subkind, data, {object_id, request_id, event_id, nowMs}) -> the notice record. sent_at is the commit's
// virtual time; exactly one of request_id and event_id names the committing call.
function build(kind, subkind, data, {object_id, request_id = null, event_id = null, nowMs}) {
  const k = KINDS[kind];
  if (!k) throw new Error('Unknown notice kind ' + kind);
  const sub = subkind === undefined ? null : subkind;
  if (!k.subkinds.includes(sub)) throw new Error('Unknown ' + kind + ' subkind ' + sub);
  if (!request_id === !event_id) throw new Error('A notice names exactly one of request_id and event_id');
  const now = zone.parse(nowMs), text = TEXTS[kind](data, object_id, sub, now);
  return {notice_id:ids.noticeId(kind, data.account_id, object_id, ids.triggerId({request_id, event_id})), kind, subkind:sub, sent_at:zone.iso(now),
    object_type:k.object_type, object_id, title:text.title, body:text.body, deep_link:{route_id:k.route_id, object_id},
    request_id:request_id || null, event_id:event_id || null};
}

// The CloudEvents 1.0 envelope of a stored notice. The id carries the source epoch of the publisher's own read, so a
// Lungelot-only reset gives a replayed notice a new identity in Mail.
function envelope(notice, {account, person, epoch}) {
  if (!Number.isSafeInteger(epoch) || epoch < 1) throw new Error('An envelope needs the source epoch from the version of a Lungelot read');
  return {specversion:'1.0', id:APP + '-' + epoch + '-' + notice.notice_id, source:'urn:pale:app:' + APP + ':account:' + encodeURIComponent(account),
    type:TYPE, datacontenttype:'application/json', dataschema:PAYLOAD, time:notice.sent_at, subject:notice.object_id,
    data:{channel:CHANNEL, recipient:{kind:'person_ref', id:person},
      source_object:{app_id:APP, account_id:account, object_type:notice.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.body}, asset_ids:[],
        deep_link:{app_id:APP, route_id:notice.deep_link.route_id, object_id:notice.deep_link.object_id}},
      extensions:[]}};
}

module.exports = {APP, TYPE, PAYLOAD, CHANNEL, MAX_ID, KINDS, build, envelope};
