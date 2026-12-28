'use strict';
/*
 * A member's paid service lines: services[] (paid to other offices) plus the paid lines of the
 * practice's processed claims. Depends on dates.cjs only.
 */

/**
 * @typedef {object} PaidLine
 * @property {string} date 'YYYY-MM-DD' (the service date or the claim's date_of_service)
 * @property {string} procedure_id
 * @property {string|null} tooth
 * @property {number} allowed_cents
 * @property {number} deductible_cents
 * @property {number} paid_cents
 * @property {{kind: 'service', id: string}|{kind: 'claim', id: string, line_no: number}} source
 */

/**
 * The member's paid lines, newest date first. Lines of the same date keep seed order: services in
 * array order, then claim lines in claim and line order. Denied lines and lines of claims that are
 * not processed are not history.
 * @param {object} data the seed
 * @param {string} memberId
 * @returns {PaidLine[]}
 */
function paidLines(data, memberId) {
  const lines = [];
  for (const s of data.services) {
    if (s.member_id !== memberId) continue;
    lines.push({date: s.date, procedure_id: s.procedure_id, tooth: s.tooth ?? null, allowed_cents: s.allowed_cents,
      deductible_cents: s.deductible_cents, paid_cents: s.paid_cents, source: {kind: 'service', id: s.id}});
  }
  for (const c of data.claims) {
    if (c.member_id !== memberId || c.status !== 'processed') continue;
    c.lines.forEach((l, i) => {
      if (l.outcome !== 'paid') return;
      lines.push({date: c.date_of_service, procedure_id: l.procedure_id, tooth: l.tooth ?? null, allowed_cents: l.allowed_cents,
        deductible_cents: l.deductible_cents, paid_cents: l.paid_cents, source: {kind: 'claim', id: c.id, line_no: i + 1}});
    });
  }
  // Array.prototype.sort is stable: lines of one date keep seed order.
  return lines.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/**
 * The IDs of every member on the member's subscriber ID (the family), the member included, in seed
 * order. Family deductible sums over them.
 * @param {object} data
 * @param {object} member seed members[] entry
 * @returns {string[]}
 */
function familyIds(data, member) {
  return data.members.filter(m => m.subscriber_id === member.subscriber_id).map(m => m.id);
}

module.exports = {paidLines, familyIds};
