export const LEAVE_STATES = {
  pending: ['Waiting for approval', 'waiting'], approved: ['Approved', 'good'], denied: ['Denied', 'bad'], cancelled: ['Cancelled', 'muted'],
  taken: ['Taken', 'done'], lapsed: ['Lapsed', 'muted'],
};
export const CHANGE_STATES = {waiting: ['Waiting', 'waiting'], locked: ['Locked', 'locked'], applied: ['Applied', 'done'], cancelled: ['Cancelled', 'muted'], replaced: ['Replaced', 'muted']};
export const INQUIRY_STATES = {open: ['Open', 'waiting'], answered: ['Answered', 'done'], withdrawn: ['Withdrawn', 'muted']};
export const DEPOSIT_STATES = {sent: ['Sent', 'done'], returned: ['Returned', 'bad'], reissued: ['Sent again', 'good']};
export const WINDOW_STATES = {upcoming: ['Opens soon', 'waiting'], open: ['Open now', 'good'], closed: ['Closed', 'muted']};
export const SET_STATES = {submitted: ['Submitted', 'good'], final: ['Final', 'done'], defaulted: ['Default choices', 'muted']};
export const SETTING_NAMES = {deposit: 'Direct deposit', withholding: 'Tax withholding form', retirement: 'Retirement savings'};
export const FILING = {single: 'Single', married_jointly: 'Married, filing jointly', head_of_household: 'Head of household'};
export const FLAGS = {
  change_waiting: ['A pay setting change is waiting for its pay run.', 'clock', '/pay/deposit'],
  deposit_returned: ['A deposit was returned by the bank. Check your deposit setup.', 'bank', '/pay/deposit'],
  leave_expiring: ['Some time off hours will expire at the carryover date.', 'sun', '/time-off'],
  enrollment_open: ['Benefits enrollment is open and nothing is submitted yet.', 'heart', '/benefits'],
  will_default: ['If you submit nothing, some benefits fall back to default choices.', 'heart', '/benefits'],
};
export const NOTICE_KINDS = {
  'payroll.run_posted': ['Pay posted', 'money'], 'calendar.changed': ['Pay calendar', 'calendar'], 'deposit.updated': ['Deposit', 'bank'],
  'inquiry.answered': ['Pay question', 'question'], 'leave.decided': ['Time off', 'sun'], 'leave.adjusted': ['Time off balance', 'history'],
  'enrollment.opened': ['Benefits', 'heart'],
};
export const ENTRY_REASONS = {accrual: 'Earned this pay period', carryover: 'Carried over', forfeited: 'Above the carryover cap', correction: 'Correction', grant: 'Extra hours granted'};
const LEAVE_ICONS = {vacation: 'sun', personal: 'star', sick: 'thermo'};
export const leaveIcon = id => LEAVE_ICONS[id] || 'calendar';

export function makeOffice(emp) {
  const tz = emp.employer.timezone;
  const date = new Intl.DateTimeFormat('en-US', {timeZone: tz, month: 'short', day: 'numeric', year: 'numeric'});
  const time = new Intl.DateTimeFormat('en-US', {timeZone: tz, hour: 'numeric', minute: '2-digit'});
  const ymd = new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'});
  const plain = (opts) => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...opts});
  const dayFull = plain({weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'}), dayShort = plain({month: 'short', day: 'numeric'}), dayYear = plain({month: 'short', day: 'numeric', year: 'numeric'});
  const asDay = d => new Date(d + 'T12:00:00Z');
  return {
    emp, tz, now: emp.now, today: emp.now.slice(0, 10),
    me: {name: emp.employment.name, person_id: 'me'},
    dateTime: iso => iso ? date.format(new Date(iso)) + ', ' + time.format(new Date(iso)) : '',
    date: iso => iso ? date.format(new Date(iso)) : '',
    dayOf: iso => ymd.format(new Date(iso)),
    day: d => d ? dayYear.format(asDay(d)) : '',
    weekday: d => d ? dayFull.format(asDay(d)) : '',
    range: (a, b) => {
      if (!a) return '';
      if (a === b) return dayYear.format(asDay(a));
      return a.slice(0, 4) === b.slice(0, 4) ? dayShort.format(asDay(a)) + ' to ' + dayYear.format(asDay(b)) : dayYear.format(asDay(a)) + ' to ' + dayYear.format(asDay(b));
    },
  };
}

export const money = n => n == null ? '' : Number(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export const hours = n => n == null ? '' : Number(n).toLocaleString('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' h';
export const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
export const percent = n => Number(n).toLocaleString('en-US', {maximumFractionDigits: 1}) + '%';
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);

export function accountLine(a) {
  const share = a.remainder ? 'The rest of the pay' : a.percent != null ? percent(a.percent) + ' of the pay' : money(a.amount) + ' each pay';
  return {name: a.label, kind: a.kind === 'savings' ? 'Savings' : 'Checking', last4: '•••• ' + a.last4, share};
}

export function changeValue(change) {
  if (change.setting === 'deposit') return change.value.accounts.map(a => { const x = accountLine(a); return x.name + ' ' + x.last4 + ': ' + x.share; }).join('; ');
  if (change.setting === 'retirement') return 'Save ' + percent(change.value.percent) + ' of salary';
  const w = change.value;
  return FILING[w.filing_status] + (w.multiple_jobs ? ', more than one job' : '') + (w.extra_withholding ? ', ' + money(w.extra_withholding) + ' extra each pay' : '');
}
