'use strict';
// The agency's rules page, returned by porchlight.policy.get so that every business rule is discoverable.
// Values come from the seed; the text states the rules with them.
const {hours, money} = require('./checks.cjs');

const MAX_WINDOW_DAYS = 62;
const BILLING_INCREMENT_MINUTES = 15;

// The zone's name for readers from Intl, e.g. America/Chicago is "Central Time"; the IANA name stays in time_zone.
function zoneName(zone) {
  const part = new Intl.DateTimeFormat('en-US', {timeZone: zone, timeZoneName: 'longGeneric'}).formatToParts(new Date(0)).find(x => x.type === 'timeZoneName');
  return part && !/^GMT/.test(part.value) ? part.value : zone;
}
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

function page(data) {
  const p = data.agency, notice = p.notice_hours + ' hours', minimum = hours(p.minimum_visit_minutes), rate = money(p.hourly_rate_cents);
  const example = 4 * 60;
  return {
    agency: p.name, time_zone: p.time_zone, notice_hours: p.notice_hours, minimum_visit_minutes: p.minimum_visit_minutes,
    hourly_rate_cents: p.hourly_rate_cents, dispute_days: p.dispute_days, check_in_early_minutes: p.check_in_early_minutes,
    billing_increment_minutes: BILLING_INCREMENT_MINUTES, week_starts_on: 'Monday', max_window_days: MAX_WINDOW_DAYS,
    roles: {
      representative: 'Can do everything the portal offers.',
      scheduler: 'Can change visits and answer offers, but cannot agree to private pay, cancel late, or open or withdraw a dispute.'
    },
    rules: [
      {heading: 'Time', text: 'All dates and times in the portal are the agency\'s local time, ' + zoneName(p.time_zone) + '. Notice periods are counted in real hours, so a daylight-saving change can move a deadline by an hour on the clock. A deadline includes its own minute: acting exactly at the deadline is still in time. Each visit belongs to the day, and to the Monday-to-Sunday week, on which it starts, even when it runs past midnight. Visits start and end on the quarter hour. Two visits that are not cancelled cannot overlap, but one can start at the minute another ends; a cancelled visit does not block its time.'},
      {heading: 'Cancelling', text: 'A visit can be cancelled until it starts. Up to ' + notice + ' before its start a cancellation costs nothing. After that it is late: you are charged ' + rate + ' an hour for the visit\'s length as it stood ' + notice + ' before its start, so shortening first does not reduce the fee; for example a ' + example / 60 + '-hour visit cancelled late costs ' + money(example / 60 * p.hourly_rate_cents) + '. Only the authorized representative can cancel late. Cancelling a visit that is waiting for a substitute or is unfilled is never late, and neither is cancelling a visit that was created, moved or retimed after that limit had already passed. Late-cancellation fees never use authorized hours. Cancelling also withdraws a pending substitute offer and a pending change request for the visit.'},
      {heading: 'Shortening', text: 'Instead of cancelling, you can shorten a scheduled visit that has not started by ending it earlier, on a quarter hour, to no less than the minimum visit of ' + minimum + '. It then runs and is billed for the shortened length. A visit with a pending change request cannot be shortened.'},
      {heading: 'Change requests', text: 'Moving a visit, extending its end or adding a visit is a request to the agency, made no later than ' + notice + ' before the earlier of the old and new start times. Times are on quarter hours and the visit lasts at least ' + minimum + '. The agency approves or declines it. A request still undecided at that earlier start lapses. A visit has at most one pending request. A substitute offer or an agency change to the visit closes a pending request as superseded; you can ask again if the limit has not passed. You can withdraw a request while it is still waiting for a decision.'},
      {heading: 'Authorized hours and private pay', text: 'The payer authorizes a number of hours per week for the dates its authorization covers; a week outside those dates has no authorized hours. Visits that are scheduled or waiting for a substitute count toward their week at their scheduled length, and completed visits at their billed minutes; cancelled and unfilled visits and caregiver no-shows do not count. Hours above the authorization are billed to the family at ' + rate + ' an hour.'},
      {heading: 'Agreeing to private pay', text: 'You only agree to private pay by acting yourself. If a change request or accepting an offer would take the week further above its authorization than you have already agreed to, counting requests still waiting for a decision, the portal asks the representative to agree to private pay first. The agreement then covers all the time above the authorization that you had not yet agreed to, whatever caused it. A request or answer that does not add time to the week never needs it. Your agreement stays in effect while the request is waiting or approved, or the offer is accepted, and its visit is not cancelled. Time above the authorization can also come from the agency or the payer without your agreement; the week view shows how much of it you agreed to and how much you did not.'},
      {heading: 'Substitutes', text: 'When the scheduled caregiver cannot come, the agency offers a substitute with a reply deadline. The visit waits for a substitute; accept or decline by the deadline. After the deadline the offer is expired, and a visit without a pending offer is unfilled until the agency offers or assigns someone else. An unfilled visit whose start has passed is final and is not billed. Offers do not check your marks.'},
      {heading: 'Caregiver marks', text: 'You can mark a caregiver as preferred or as not to be sent, with a note. A mark is your own scheduling note: the agency does not see it, and it changes no visit, offer or request. The portal shows the mark wherever that caregiver appears.'},
      {heading: 'Recorded hours', text: 'After each visit the agency records check-in and check-out. Billed time is the time between them rounded up to the next quarter hour; it is not clipped to the schedule and has no minimum. For example 09:05 to 12:10 is 185 minutes and is billed 195. A completed visit counts at its billed minutes. Check-in can be at most ' + hours(p.check_in_early_minutes) + ' before the scheduled start.'},
      {heading: 'Disputes', text: 'A representative can dispute a record once, giving a reason and the times they believe are right, until the end of the ' + ordinal(p.dispute_days) + ' day after the day the visit was recorded. The record becomes final when that window has ended and no dispute on it is open. The agency upholds the dispute, setting new billed minutes, or rejects it. An open dispute can be withdrawn.'},
      {heading: 'Notices', text: 'The portal keeps a notice for you when a substitute is offered, a change request is decided, the agency changes a visit, a dispute is decided or the authorization changes. A notice may also be sent to your email; the portal does not show whether an email arrived.'},
      {heading: 'Scope', text: 'These rules are the portal\'s own and are illustrative; they do not describe any real agency, payer or law. Complaints and safety incidents about caregivers, invoices and payments are not handled here.'}
    ]
  };
}

module.exports = {page, MAX_WINDOW_DAYS, BILLING_INCREMENT_MINUTES};
