'use strict';
// The 15 field types. Each has one rule. A value is a string unless noted.

function calendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const filledText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;

const RULES = {
  // Filled by Inkwell when the signer signs; nobody enters these.
  signature: { auto: true, rule: 'the signer\'s signature text, set by Inkwell at signing' },
  date_signed: { auto: true, rule: 'the date of signing in the account\'s time zone (YYYY-MM-DD), set by Inkwell' },
  // Entered by the signer.
  initials: { rule: 'the signer\'s initials; for the account holder, exactly as on the account', check: (v, f, who) => who.initials === null ? filledText(v, 10) : v === who.initials },
  full_name: { rule: '1 to 120 characters', check: v => filledText(v, 120) },
  text: { rule: '1 to 500 characters', check: v => filledText(v, 500) },
  email: { rule: 'one address such as name@host.example', check: v => typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) },
  phone: { rule: '7 to 15 digits; +, spaces, hyphens and parentheses allowed', check: v => typeof v === 'string' && /^\+?[0-9 ()-]{7,24}$/.test(v) && v.replace(/\D/g, '').length >= 7 && v.replace(/\D/g, '').length <= 15 },
  date: { rule: 'a calendar date as YYYY-MM-DD', check: v => typeof v === 'string' && calendarDate(v) },
  number: { rule: 'a JSON number', check: v => typeof v === 'number' && Number.isFinite(v) },
  currency: { rule: 'a whole number of cents, 0 or more', check: v => Number.isSafeInteger(v) && v >= 0 },
  checkbox: { rule: 'true or false', check: v => typeof v === 'boolean' },
  choice: { rule: 'one of the field\'s options', check: (v, f) => typeof v === 'string' && Array.isArray(f.options) && f.options.includes(v) },
  ssn: { rule: 'NNN-NN-NNNN', check: v => typeof v === 'string' && /^\d{3}-\d{2}-\d{4}$/.test(v) },
  bank_account: { rule: '4 to 17 digits', check: v => typeof v === 'string' && /^\d{4,17}$/.test(v) },
  routing_number: { rule: 'exactly 9 digits', check: v => typeof v === 'string' && /^\d{9}$/.test(v) }
};

const TYPES = Object.keys(RULES);
const isAuto = type => RULES[type].auto === true;

// `who.initials` is the account holder's initials, or null for any other
// signer: Inkwell holds no initials for them and accepts 1 to 10 characters.
// Auto fields accept only the kind of value Inkwell writes.
function validValue(field, value, who) {
  const rule = RULES[field.type];
  if (rule.auto) return field.type === 'signature' ? filledText(value, 120) : typeof value === 'string' && calendarDate(value);
  return rule.check(value, field, who);
}

// A required checkbox is an acknowledgement, so it counts only when ticked.
function isFilled(field, value) {
  if (value === undefined || value === null) return false;
  return field.type === 'checkbox' && field.required ? value === true : true;
}

module.exports = { RULES, TYPES, isAuto, validValue, isFilled, calendarDate };
