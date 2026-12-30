'use strict';
// Fixture fragment of group g1 (r3 DESIGN-F1 section 1), called by scripts/build-fixtures.cjs.
// minimal(data): one rating by Evan, one comment by Evan and one by Nora.
// referenceBase(data): a small synthetic seed (the fixtures' size budget, scripts/check-fixtures.cjs,
// leaves about 3 KB): ratings and favourites by all four members on five recipes, three comments by three
// members (one by the account holder, edited), descriptions on three recipes (one with an original
// address and a yield) and one "I made this" entry by Evan. Stage D2 replaces the recipes with real
// ones. Made entries of cooked meals are read from the plan (src/ext/g1-recipes.cjs), not seeded.
// steps(): none.
const NORA = 'person-nora', EVAN = 'person-evan', ELI = 'person-eli', ADA = 'person-ada';
const recipe = (data, id) => {
  const r = data.recipes.find(x => x.id === id);
  if (!r) throw Error('g1 fixture: no recipe ' + id);
  return r;
};
const rate = (data, id, rows) => { recipe(data, id).ratings = rows.map(([person_id, rating, favourite, at]) => ({person_id, rating, favourite, at})); };
const comment = (data, id, row) => { const r = recipe(data, id); (r.comments = r.comments || []).push(row); };
// Content fields hold for every revision (they were written with the recipe).
function content(data, id, fields) {
  const r = recipe(data, id);
  Object.assign(r, fields);
  for (const row of r.revisions) Object.assign(row.content, fields);
}

function minimal(data) {
  rate(data, 'rec-green-curry', [[EVAN, 4, true, '2026-09-20T19:00:00-04:00']]);
  comment(data, 'rec-green-curry', {id: 'cmt-0001', by: EVAN, text: 'Half the paste for the kids next time.', created_at: '2026-09-20T19:05:00-04:00', updated_at: '2026-09-20T19:05:00-04:00'});
  comment(data, 'rec-shakshuka', {id: 'cmt-0002', by: NORA, text: 'Good with a spoon of yogurt on top.', created_at: '2026-09-25T10:00:00-04:00', updated_at: '2026-09-25T10:00:00-04:00'});
}

// Dated in September 2026, before the first hand-written replay step (scripts/build-fixtures.cjs WEEKS_START).
const T = (day, time = '20:00:00') => `2026-09-${day}T${time}-04:00`;
function referenceBase(data) {
  content(data, 'rec-banana-bread', {description: 'A loaf for ripe bananas.', yield_text: '1 loaf', original_url: 'https://www.example.org/banana-bread'});
  content(data, 'rec-red-lentil-soup', {description: 'A thick lemony soup of red lentils.'});
  content(data, 'rec-dal', {description: 'Everyday yellow dal.'});
  rate(data, 'rec-green-curry', [[NORA, 5, true, T('04')], [EVAN, 4, true, T('04')], [ELI, 3, false, T('05')], [ADA, 4, false, T('05')]]);
  rate(data, 'rec-dal', [[NORA, 4, true, T('07')], [EVAN, 5, true, T('07')], [ADA, 4, false, T('08')]]);
  rate(data, 'rec-banana-bread', [[NORA, null, true, T('11')], [ELI, 5, true, T('11')]]);
  rate(data, 'rec-margherita-pizza', [[ELI, 5, true, T('13')], [EVAN, 4, false, T('14')]]);
  rate(data, 'rec-brownies', [[ADA, 5, true, T('21')], [EVAN, 3, false, T('21')]]);
  comment(data, 'rec-green-curry', {id: 'cmt-0001', by: EVAN, text: 'Half the paste when Eli eats with us.', created_at: T('04', '20:10:00'), updated_at: T('04', '20:10:00')});
  comment(data, 'rec-green-curry', {id: 'cmt-0002', by: NORA, text: 'Cashews on the side for Ada.', created_at: T('05', '08:30:00'), updated_at: T('06', '09:15:00')});
  comment(data, 'rec-dal', {id: 'cmt-0003', by: ADA, text: 'Better the next day.', created_at: T('08', '19:40:00'), updated_at: T('08', '19:40:00')});
  const bread = recipe(data, 'rec-banana-bread');
  bread.timeline = [{id: 'tl-0001', at: T('19', '16:00:00'), by: EVAN, kind: 'made', subject: 'Made on Sat 19 Sep 2026', message: 'With chocolate chips.', slot_id: null}];
  bread.last_made = T('19', '16:00:00');
}

module.exports = {minimal, referenceBase, steps: () => []};
