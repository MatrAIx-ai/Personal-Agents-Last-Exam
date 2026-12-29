'use strict';
// Answers that cannot be true or cannot be used, refused with invalid_value before they are
// stored. The questionnaire and the profile share the contact checks.
const { fail, isDate, today, longDay } = require('./util.cjs');
const { ageOn } = require('./court.cjs');

const ADULT = 18;
const OLDEST = 120;

function checkEmail(email) {
  if (email != null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('invalid_value', 'Enter an email address such as name@example.com.');
}
function checkPhone(phone) {
  if (phone == null) return;
  const digits = phone.replace(/\D/g, '');
  if (!/^\+?[\d\s().-]+$/.test(phone) || digits.length < 10 || digits.length > 15) fail('invalid_value', 'Enter a mobile phone number with its area code, such as 609-555-0143.');
}

// `given` is what this call sends, `answers` the result of merging it into the stored
// answers. Only what the call touches is checked, so an old answer never blocks another one.
function checkAnswers(ctx, data, summons, given, answers) {
  const now = today(ctx, data), part1 = given.part1 || {}, part2 = given.part2 || {};
  checkEmail(given.email);
  checkPhone(given.mobile_phone);
  if (given.date_of_birth != null) {
    if (!isDate(given.date_of_birth) || given.date_of_birth >= now) fail('invalid_value', 'Your date of birth must be a date in the past.');
    if (ageOn(given.date_of_birth, now) > OLDEST) fail('invalid_value', 'Check the year of your date of birth.');
  }
  // A "no" is always accepted, so a juror who got both wrong corrects the age answer first.
  if (('date_of_birth' in given || 'age_18_or_older' in part1) && answers.date_of_birth !== null && answers.part1.age_18_or_older === true &&
    ageOn(answers.date_of_birth, summons.service_date) < ADULT) {
    fail('invalid_value', 'Your date of birth makes you under ' + ADULT + ' on ' + longDay(summons.service_date) + ', but you answered that you are ' + ADULT + ' or older. Correct the age question first, or your date of birth.');
  }
  if (part2.last_service_date != null && (!isDate(part2.last_service_date) || part2.last_service_date > now)) {
    fail('invalid_value', 'The date of your last service cannot be in the future.');
  }
}

module.exports = { checkEmail, checkPhone, checkAnswers };
