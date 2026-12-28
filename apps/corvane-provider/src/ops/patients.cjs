'use strict';
/*
 * Patient search and Eligibility.
 * Handlers: (ctx, data, args) -> {data, result}; result has exactly the keys of the operation's output in
 * src/contract.cjs, without status, app_id and version (Core adds them). Writes change and return data.
 */
const {fail, LIMITS, benefitYearType} = require('../contract.cjs');
const {benefitYear} = require('../engine/dates.cjs');
const coverage = require('../engine/coverage.cjs');
const shared = require('./shared.cjs');

/** How names are compared: without accents, case and surrounding spaces, inner spaces single. */
const fold = name => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** A family as listed: the subscriber first, then oldest first, then by member ID. */
const familyOrder = (a, b) => (b.id === b.subscriber_id) - (a.id === a.subscriber_id) ||
  compare(a.date_of_birth, b.date_of_birth) || compare(a.id, b.id);

function listed(data, member) {
  const subscriber = data.members.find(m => m.id === member.subscriber_id);
  return {...shared.memberRef(member), relationship: member.relationship, subscriber: shared.memberRef(subscriber)};
}

/** By member ID: exact, or the family on that ID when the date of birth is another family member's. */
function byId(data, memberId, dateOfBirth) {
  const member = data.members.find(m => m.id === memberId);
  if (!member) return {match: 'none', found: []};
  if (member.date_of_birth === dateOfBirth) return {match: 'exact', found: [member]};
  const family = data.members.filter(m => m.subscriber_id === member.subscriber_id);
  if (!family.some(m => m.date_of_birth === dateOfBirth)) return {match: 'none', found: []};
  return {match: 'family', found: family.sort(familyOrder)};
}

/** By name: the full last name and a prefix of the first name, ignoring case and accents. */
function byName(data, lastName, firstName, dateOfBirth) {
  const found = data.members.filter(m => m.date_of_birth === dateOfBirth && fold(m.last_name) === lastName &&
    fold(m.first_name).startsWith(firstName)).sort((a, b) => compare(a.id, b.id));
  return {match: found.length === 0 ? 'none' : found.length === 1 ? 'exact' : 'multiple', found};
}

/** members.search */
function search(ctx, data, args) {
  const withId = args.member_id !== undefined;
  const withName = args.last_name !== undefined || args.first_name !== undefined;
  if (withId && withName) fail('invalid_input', 'Search by member ID or by name, not both.');
  if (!withId && !withName) fail('invalid_input', 'Give a member ID, or a last name and a first name, with the date of birth.');
  let outcome;
  if (withId) {
    const memberId = args.member_id.trim();
    if (!memberId) fail('invalid_input', 'Member ID cannot be blank.');
    outcome = byId(data, memberId, args.date_of_birth);
  } else {
    const lastName = fold(args.last_name ?? ''), firstName = fold(args.first_name ?? '');
    if (!lastName) fail('invalid_input', 'Give the last name to search by name.');
    if (firstName.length < LIMITS.first_name_prefix) {
      fail('invalid_input', 'Give at least the first ' + LIMITS.first_name_prefix + ' letters of the first name.');
    }
    outcome = byName(data, lastName, firstName, args.date_of_birth);
  }
  return {data, result: {match: outcome.match, members: outcome.found.map(m => listed(data, m))}};
}

/** eligibility.get */
function eligibility(ctx, data, args) {
  const member = shared.findMember(data, args.member_id);
  const plan = data.plans.find(p => p.id === member.plan_id);
  const defaulted = [];
  const date = shared.dateInput(ctx, data, args, defaulted);
  const year = benefitYear(date, plan.benefit_year_start_month);
  return {
    data,
    result: {
      member: shared.memberEcho(data, member, date),
      date,
      network: null,
      defaulted,
      covered_since: coverage.coveredSince(member),
      terminated_on: member.terminated_on ?? null,
      benefit_year: {type: benefitYearType(plan.benefit_year_start_month), start: year.start, end: year.end},
      views: shared.views(data, plan)
    }
  };
}

module.exports = {search, eligibility};
