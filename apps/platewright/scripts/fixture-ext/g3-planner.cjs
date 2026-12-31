'use strict';
// Two rules on G2's organizers of the minimal household: Monday dinner from the Dinner category, any snack
// from the recipes tagged Quick.
function minimal(data) {
  const rule = (id, day, meal, filter, at) => ({id, day, meal, filter, created_at: at, updated_at: at});
  data.plan_rules = [
    rule('pr-0001', 'monday', 'dinner', {category_ids: ['D']}, '2026-10-17T16:32:07-04:00'),
    rule('pr-0002', 'any', 'snack', {tag_ids: ['q']}, '2026-10-24T15:49:12-04:00')
  ];
}

// A small task seed, including a cooked note, a skipped note and a future outing.
function withNotes(seed) {
  const data = structuredClone(seed);
  const P = require('../../src/plan.cjs');
  function note(id, title, at, outcome, markedAt) {
    const by = data.owner_person_id;
    const slot = P.setSlot(data, id, {title, dishes: []}, {at, actor: 'seed', by, request_id: null, event_id: null}, at.slice(0, 10));
    if (outcome) {
      P.markTool({virtual_now: markedAt}, data, {id, status: outcome, request_id: null});
      slot.history.at(-1).actor = 'seed';
    }
  }
  note('2026-10-21:lunch', 'Eating out', '2026-10-18T16:21:52-04:00', 'cooked', '2026-10-21T12:45:21-04:00');
  note('2026-10-29:lunch', 'Picnic in the park', '2026-10-26T18:52:38-04:00', 'skipped', '2026-10-29T11:23:11-04:00');
  note('2026-11-21:dinner', 'Pizza night out', '2026-11-07T14:58:16-05:00');
  return data;
}

module.exports = {minimal, referenceBase() {}, steps: () => [], withNotes};
