'use strict';
// Pure derivations: everything Wrenboard reads from the clock or from the employer table, and nothing else.
// The handlers call these, and a grader calls them on an env.snapshot with the snapshot's virtual_now:
//   const d = require('apps/wrenboard/src/derive.cjs'); d.postingState(posting, now); d.openView(data);
// Nothing here writes, and no stored record changes when time passes.
const {ms, shift, HOUR_MS} = require('./util.cjs');
const LIVE = ['submitted', 'viewed', 'in_review', 'interviewing', 'offer'];
const OPEN_ROUND = ['proposed', 'scheduled', 'reschedule_requested'];
const LIMITS = {headline: 120, cover_note: 2000, private_note: 2000, message: 2000, answer: 500, summary: 1500, role: 600, roles: 12, searches: 10};
const CHANGE_HOURS = 24;

// A posting is open up to but not including closes_at, and closed from closes_at; withdrawn is stored.
const postingState = (p, now) => p.withdrawn_at ? 'withdrawn' : ms(now) < ms(p.closes_at) ? 'open' : 'closed';
// A proposed round reads lapsed from respond_by; an open offer reads expired from respond_by.
const lapsed = (i, now) => i.x_status === 'proposed' && ms(now) >= ms(i.respond_by);
const expired = (o, now) => o.x_status === 'open' && ms(now) >= ms(o.respond_by);
const live = a => LIVE.includes(a.x_status);
const chosenSlot = i => i.slots.find(s => s.slot_id === i.chosen_slot_id) || null;
// A chosen slot can be changed strictly before this instant: 24 x 60 minutes before it starts.
const changeUntil = i => { const s = chosenSlot(i); return s && i.x_status === 'scheduled' ? shift(s.starts_at, -CHANGE_HOURS) : null; };
const tooLate = (i, now) => { const s = chosenSlot(i); return Boolean(s) && i.x_status === 'scheduled' && ms(now) >= ms(s.starts_at) - CHANGE_HOURS * HOUR_MS; };

const employer = (data, id) => data.employers.find(e => e.employer_id === id) || null;
// An employer followed by its parents, nearest first. A cycle is refused by seed validation; the guard keeps this total.
function chain(data, id) {
  const out = [];
  for (let e = employer(data, id); e && !out.includes(e.employer_id); e = e.parent_employer_id ? employer(data, e.parent_employer_id) : null) out.push(e.employer_id);
  return out;
}
// The nearest employer on this employer's chain that is also on the current employer's chain, or null.
function sharedParent(data, id) {
  const current = data.account.current_employer_id;
  if (!current || id === current) return null;
  const mine = chain(data, current);
  return chain(data, id).find(x => mine.includes(x)) || null;
}
const affiliate = (data, id) => sharedParent(data, id) !== null;

// Who can see that the candidate is looking. This is Wrenboard's own rule, written for this App.
function openView(data, proposed = {}) {
  const a = data.account, status = proposed.search_status ?? a.search_status, hidden = proposed.hidden_from_employer_ids ?? a.hidden_from_employer_ids;
  const named = id => { const e = employer(data, id); return {employer_id: id, name: e ? e.name : id}; };
  // Federal employers are reference records with no recruiters; they are left out.
  const affiliates = skip => data.employers.filter(e => e.source === 'synthetic' && !skip.includes(e.employer_id) && affiliate(data, e.employer_id))
    .map(e => ({employer_id: e.employer_id, name: e.name, shared_parent_id: sharedParent(data, e.employer_id)}));
  if (status === 'not_looking') return {search_status: status, audience: 'nobody', excluded: [], affiliates_not_excluded: [], hidden_list_has_effect: false,
    note: 'Nobody is shown that the candidate is looking. An application still shows the candidate\'s interest to the employer that receives it.'};
  if (status === 'open_to_everyone') return {search_status: status, audience: 'everyone', excluded: [], affiliates_not_excluded: affiliates([]), hidden_list_has_effect: false,
    note: 'Everyone is shown that the candidate is looking, including the current employer. The hidden list has no effect with this setting.'};
  const excluded = [...(a.current_employer_id ? [{...named(a.current_employer_id), reason: 'current_employer'}] : []), ...hidden.map(id => ({...named(id), reason: 'hidden_list'}))];
  return {search_status: status, audience: 'recruiters', excluded, affiliates_not_excluded: affiliates(hidden), hidden_list_has_effect: true,
    note: 'Recruiters of every employer except those excluded are shown that the candidate is looking. The exclusion covers exactly the employers named; an employer that shares a parent with the current employer is not excluded unless it is on the hidden list.'};
}
const excludedIds = data => openView(data).excluded.map(e => e.employer_id);

// Saved-search criteria, used by postings.search and by alerts alike. A posting without a stated salary never matches a salary floor;
// a posting matches a floor when the top of its range reaches it. Telework eligibility is never read as remote.
function matches(data, p, c, foldText) {
  const e = employer(data, p.employer_id), hay = foldText(p.title + ' ' + (e ? e.name : '') + ' ' + p.location);
  if (c.query !== undefined && !foldText(c.query).split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
  if (c.employer_id !== undefined && p.employer_id !== c.employer_id) return false;
  if (c.location !== undefined && !foldText(p.location).includes(foldText(c.location))) return false;
  if (c.work_mode !== undefined && p.work_mode !== c.work_mode) return false;
  if (c.salary_min !== undefined && (p.salary_max === null || p.salary_max < c.salary_min)) return false;
  if (c.source !== undefined && p.source !== c.source) return false;
  return true;
}
module.exports = {LIVE, OPEN_ROUND, LIMITS, CHANGE_HOURS, postingState, lapsed, expired, live, chosenSlot, changeUntil, tooLate, employer, chain, sharedParent, affiliate, openView, excludedIds, matches};
