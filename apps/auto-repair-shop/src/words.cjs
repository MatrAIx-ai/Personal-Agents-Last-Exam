'use strict';
// How the App writes a sentence. A notice, a receipt and a refusal are read by
// the customer on the page and by an Agent through MCP, so they name things
// the way the customer knows them: a vehicle by year, make and model, a line
// by its description, a person by name, a time as the shop's wall clock and an
// amount in the shop's currency. Record IDs, stored instants and integer cents
// stay in the structured fields beside the text (refs, details, line_id),
// where a program reads them. A message that says an ID does not exist repeats
// the ID it was given, and a rejected Infra event names records by ID, because
// its reader is the Task author who wrote those IDs.
const time = require('./time.cjs');
const rec = require('./records.cjs');

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_NAMES = {MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday'};

const formatters = new Map();
// "$1,234.50"
function usd(data, cents) {
  const currency = data.shop.currency;
  if (!formatters.has(currency)) formatters.set(currency, new Intl.NumberFormat('en-US', {style: 'currency', currency}));
  return formatters.get(currency).format(cents / 100);
}
// A calendar date: "Thu, Mar 5, 2026".
function day(date) {
  const [year, month, dayOfMonth] = date.split('-').map(Number);
  return DAYS[new Date(Date.UTC(year, month - 1, dayOfMonth)).getUTCDay()] + ', ' + MONTHS[month - 1] + ' ' + dayOfMonth + ', ' + year;
}
// A wall-clock time: "8:10 AM".
function clock(hhmm) {
  const [hour, minute] = hhmm.split(':').map(Number);
  return (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') + ' ' + (hour < 12 ? 'AM' : 'PM');
}
// An instant as the shop's wall clock: "Tue, Mar 3, 2026, 10:00 AM".
function when(data, instant) {
  const at = time.local(instant, rec.zone(data));
  return day(at.date) + ', ' + clock(at.time);
}
const today = (data, instant) => day(time.localDate(instant, rec.zone(data)));
const miles = n => n.toLocaleString('en-US') + ' miles';
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const plain = value => String(value).replace(/_/g, ' ');
const GRADES = {oem: 'OEM', aftermarket: 'aftermarket', recycled: 'recycled'};
// A line by its description; a part with its grade, which is what tells two offers of the same part apart.
const line = l => '“' + l.description + '”' + (l.kind === 'part' && l.grade ? ' (' + GRADES[l.grade] + ')' : '');
const vehicle = v => v.year + ' ' + v.make + ' ' + v.model;
const vehicleOf = (data, order) => vehicle(rec.byId(data.vehicles, order.vehicle_id));
const person = (data, id) => id === rec.ACCOUNT_HOLDER ? 'the account holder' : (rec.byId(data.authorized_persons, id) || {display_name: id}).display_name;
const estimate = e => e.kind === 'initial' ? 'the estimate' : e.kind === 'supplement' ? 'the supplement' : 'the reissued estimate';
// The shop's hours on the weekday of an instant, as a sentence.
function hoursOn(data, instant) {
  const weekday = time.local(instant, rec.zone(data)).weekday, hours = data.policy.business_hours.find(h => h.day === weekday);
  return hours ? 'On ' + WEEKDAY_NAMES[weekday] + 's the shop is open ' + clock(hours.open) + ' to ' + clock(hours.close) + '.'
    : 'The shop is closed on ' + WEEKDAY_NAMES[weekday] + 's.';
}

module.exports = {usd, day, clock, when, today, miles, plural, plain, line, vehicle, vehicleOf, person, estimate, hoursOn};
