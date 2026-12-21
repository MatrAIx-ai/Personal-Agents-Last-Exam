export const COVERAGES = {
  collision: {name: 'Collision', about: 'Your car hit another car or an object, or it rolled over.'},
  comprehensive: {name: 'Comprehensive', about: 'Theft, vandalism, fire, weather, falling objects or an animal.'},
  personal_property: {name: 'Personal property', about: 'Your belongings were stolen or damaged, at home or away.'},
};
export const CLAIM_STATES = {open: ['Open', 'open'], closed: ['Closed', 'done'], withdrawn: ['Withdrawn', 'muted']};
export const OUTCOMES = {paid: 'Paid', denied: 'Denied', no_response: 'Closed with no response'};
export const REQUEST_STATES = {open: ['Waiting for you', 'open'], answered: ['Answered', 'good'], void: ['No longer needed', 'muted']};
export const DISPUTE_STATES = {open: ['Under review', 'open'], upheld: ['Decision kept', 'bad'], changed: ['Decision changed', 'good'], void: ['Ended', 'muted']};
export const OFFER_STATES = {open: ['Waiting for your answer', 'open'], accepted: ['Accepted', 'good'], rejected: ['Rejected', 'bad'], expired: ['Expired', 'muted'], superseded: ['Replaced by a newer offer', 'muted']};
export const EVIDENCE_KINDS = {photo: ['Photo', 'camera'], receipt: ['Receipt', 'receipt'], report: ['Report', 'report'], statement: ['Statement', 'statement'], other: ['Other document', 'doc']};
export const PAYMENT_KINDS = {repair: 'Repair payment', settlement: 'Settlement payment', rental: 'Rental payment'};
export const ESTIMATE_SOURCES = {shop: 'repair shop', adjuster: 'adjuster', policyholder: 'you'};
export const ROLES = {named_insured: 'Named insured', driver: 'Listed driver', household_member: 'Household member'};
export const FLAGS = {
  request_overdue: ['An information request is past its due time. Answer it as soon as you can.', 'bad'],
  lines_pending: ['Some repair lines are waiting for a decision.', 'info'],
  lines_denied: ['Some repair lines were denied. The reason is on each line.', 'info'],
  under_deductible: ['The approved total is not more than your deductible, so Alderbrook Mutual owes nothing on it.', 'info'],
  overpaid: ['More was paid than Alderbrook Mutual owes on this claim.', 'bad'],
  payee_mismatch: ['A repair payment went to someone other than the payee on file.', 'bad'],
  offer_expired: ['The last settlement offer expired before it was answered.', 'bad'],
  below_payoff: ['The settlement is less than the loan payoff. You still owe the lender the difference.', 'bad'],
  rental_uncovered: ['Some rental days are not covered by your rental benefit.', 'info'],
};
export const HISTORY = {
  'claims.file': ['You reported the claim', 'flag'], 'claims.update': ['You changed the claim details', 'edit'], 'claims.add_evidence': ['You added evidence', 'clip'],
  'claims.withdraw': ['You withdrew the claim', 'close'], 'requests.respond': ['You answered questions', 'statement'], 'request.answered': ['Every question of the request is answered', 'check'],
  'request.issued': ['Alderbrook Mutual asked for information', 'question'], 'request.void': ['An open request was no longer needed', 'close'],
  'estimates.submit': ['You sent an estimate', 'doc'], 'estimate.submitted': ['A repair estimate arrived', 'doc'], 'determination.issued': ['A written decision on the repair lines', 'scale'],
  'determinations.dispute': ['You disputed a decision', 'flag'], 'dispute.decided': ['Your dispute was decided', 'scale'], 'dispute.void': ['An open dispute ended', 'close'],
  'payee.set': ['You chose who gets the repair payment', 'money'], 'offer.issued': ['A settlement offer was made', 'money'], 'offer.superseded': ['An offer was replaced', 'money'],
  'offers.accept': ['You accepted the offer', 'check'], 'offers.reject': ['You rejected the offer', 'close'], 'claim.total_loss': ['The car was declared a total loss', 'car'],
  'rental.start': ['You started a rental car', 'rental'], 'rental.end': ['You returned the rental car', 'rental'], 'rental.ended': ['The rental period ended', 'rental'],
  'payment.issued': ['A payment was issued', 'money'], 'repair.completed': ['The repair was reported complete', 'tool'], 'claim.closed': ['The claim was closed', 'check'],
};
export const NOTICE_KINDS = {
  'request.issued': ['Information request', 'question'], 'estimate.submitted': ['Estimate', 'doc'], 'determination.issued': ['Written decision', 'scale'],
  'dispute.decided': ['Dispute', 'flag'], 'offer.issued': ['Settlement offer', 'money'], 'payment.issued': ['Payment', 'money'],
  'repair.completed': ['Repair', 'tool'], 'claim.closed': ['Claim closed', 'check'],
};

export const money = n => n == null ? '' : '$' + Number(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
export const claimNumber = id => String(id).replace(/^clm-/, '');
export const ZONES = {'America/New_York': 'Eastern Time', 'America/Chicago': 'Central Time', 'America/Denver': 'Mountain Time', 'America/Los_Angeles': 'Pacific Time', 'America/Phoenix': 'Arizona Time'};

function offsetMinutes(instant, tz) {
  const p = new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'}).formatToParts(new Date(instant));
  const g = type => Number(p.find(x => x.type === type).value);
  return (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - instant) / 60000;
}

export function makeClock(now, tz) {
  const date = new Intl.DateTimeFormat('en-US', {timeZone: tz, month: 'short', day: 'numeric', year: 'numeric'});
  const long = new Intl.DateTimeFormat('en-US', {timeZone: tz, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
  const time = new Intl.DateTimeFormat('en-US', {timeZone: tz, hour: 'numeric', minute: '2-digit'});
  const ymd = new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'});
  const hm = new Intl.DateTimeFormat('en-GB', {timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const plain = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'});
  const dayOf = iso => ymd.format(new Date(iso));
  return {
    tz, now, today: dayOf(now), zoneName: ZONES[tz] || tz.replace(/_/g, ' ').replace('/', ': '),
    dateTime: iso => iso ? date.format(new Date(iso)) + ', ' + time.format(new Date(iso)) : '',
    date: iso => iso ? date.format(new Date(iso)) : '',
    long: iso => iso ? long.format(new Date(iso)) : '',
    time: iso => iso ? time.format(new Date(iso)) : '',
    dayOf, hourMinute: iso => hm.format(new Date(iso)),
    day: d => d ? plain.format(new Date(d + 'T12:00:00Z')) : '',
    // A local day and time in the account's time zone, as a timestamp with its UTC offset.
    toIso(day, clock) {
      const guess = Date.parse(day + 'T' + clock + ':00Z');
      let off = offsetMinutes(guess, tz);
      const second = offsetMinutes(guess - off * 60000, tz);
      if (second !== off) off = second;
      const a = Math.abs(off);
      return day + 'T' + clock + ':00' + (off < 0 ? '-' : '+') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
    },
    addDays: (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10),
    greeting() { const h = Number(hm.format(new Date(now)).slice(0, 2)); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; },
  };
}

export function vehicleName(v) { return v.year + ' ' + v.make + ' ' + v.model; }
export function subjectName(policy, id) {
  if (!policy) return '';
  const v = policy.vehicles.find(x => x.id === id);
  if (v) return vehicleName(v);
  return policy.insured_address && policy.insured_address.id === id ? policy.insured_address.line : '';
}
export const policyTitle = p => p.kind === 'auto' ? 'Auto policy' : 'Renters policy';
export const namedInsured = policies => (policies.find(p => p.named_insured) || {}).named_insured?.name || '';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Notice text names records by their IDs. Show them the way the pages do.
export function readableText(text, lookup = {}) {
  return String(text ?? '')
    .replace(/\bon line (ln-[\w]+) of claim (clm-\d+)/g, (m, line, claim) => lookup.lines?.[claim + '/' + line] ? 'on the line "' + lookup.lines[claim + '/' + line] + '" of claim ' + claimNumber(claim) : 'on a repair line of claim ' + claimNumber(claim))
    .replace(/\bdispute dsp-\d+ /g, 'your dispute ')
    .replace(/\bsettlement offer off-\d+ /g, 'a settlement offer ')
    .replace(/\bclaim (clm-\d+)/gi, (m, id) => m.slice(0, 5) + ' ' + claimNumber(id))
    .replace(/(^|[\s(])(\d{1,3}(,\d{3})*\.\d{2})\b/g, '$1$$$2')
    .replace(/ with the outcome "(paid|denied|no response)"\./g, (m, o) => ': ' + {paid: 'Paid', denied: 'Denied', 'no response': 'Closed with no response'}[o] + '.')
    .replace(/\b(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4}), (\d{2}):(\d{2})\b/g, (m, d, mo, y, h, mi) =>
      new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(Date.UTC(y, MONTHS.indexOf(mo), d, h, mi))))
    .replace(/\b(\d{4}-\d{2}-\d{2})(T[\d:.]+([+-]\d{2}:\d{2}|Z))?\b/g, (m, d) => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'}).format(new Date(d + 'T12:00:00Z')));
}
