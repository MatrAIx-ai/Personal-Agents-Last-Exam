'use strict';
// A large synthetic account for size and speed checks (tests only; the SEED agent owns the real seed generator).
// Repeats the live fixture entries, 12 a day, on consecutive days before the fixture's own dates; every tenth entry
// has one edit in its history and every seventh day is a completed day with a short note.
const {addDays} = require('../../src/common.cjs');

function largeAccount(total) {
  const seed = structuredClone(require('../../fixtures/minimal.json'));
  const templates = seed.entries.filter(e => !e.history || e.history[e.history.length - 1].change !== 'deleted')
    .map(({food, amount, unit, meal}) => ({food, amount, unit, meal}));
  const perDay = 12, days = Math.ceil(total / perDay);
  let date = addDays('2026-11-14', -days), made = 0;
  const entries = [];
  while (made < total) {
    for (let i = 0; i < perDay && made < total; i++, made++) {
      const t = templates[(made * 7) % templates.length], n = seed.counters.entry + made + 1;
      const e = {id: 'ent-' + String(n).padStart(6, '0'), date, meal: t.meal, food: {...t.food}, amount: t.amount, unit: t.unit,
        logged_at: date + 'T' + String(14 + (i % 10)).padStart(2, '0') + ':0' + (i % 6) + ':00Z'};
      if (made % 10 === 0) e.history = [{rev: 2, at: date + 'T23:40:00Z', change: 'edited', previous: {date, meal: t.meal, amount: t.amount, unit: t.unit}}];
      entries.push(e);
    }
    if (made % 84 === 0) seed.days.push({id: seed.account_id + ':' + date, date, status: 'completed', note: 'Ate out with friends; skipped the evening snack.', rev: 2, updated_at: date + 'T23:50:00Z'});
    date = addDays(date, 1);
  }
  seed.entries = [...entries, ...seed.entries];
  seed.counters.entry += total;
  return seed;
}
module.exports = {largeAccount};
