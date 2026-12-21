'use strict';
/*
 * A member's coverage on a date. Depends on dates.cjs only.
 */

/**
 * Coverage status on date: 'not_yet_effective' before effective_on, 'terminated' after
 * terminated_on, 'active' otherwise (both end days included). The codes are the keys of
 * contract.COVERAGE_STATUS.
 * @param {object} member seed members[] entry
 * @param {string} date 'YYYY-MM-DD'
 * @returns {'active'|'not_yet_effective'|'terminated'}
 */
function statusOn(member, date) {
  if (date < member.effective_on) return 'not_yet_effective';
  if (member.terminated_on != null && date > member.terminated_on) return 'terminated';
  return 'active';
}

/**
 * The first day of the member's coverage ("Covered since"): members[].effective_on. Waiting
 * periods count from it; it is not the start of the benefit year.
 * @param {object} member
 * @returns {string} 'YYYY-MM-DD'
 */
function coveredSince(member) {
  return member.effective_on;
}

module.exports = {statusOn, coveredSince};
