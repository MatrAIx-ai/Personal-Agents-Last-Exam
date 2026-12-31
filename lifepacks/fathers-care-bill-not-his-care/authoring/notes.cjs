'use strict';
// Karolina's Notes: twelve, one of them pinned. The pinned note is her standing instruction on her father's care
// statements; it was put into two sentences more on 14 August 2025 (its earlier text is kept as a revision).
const { at } = require('./lib.cjs');
const D = require('./decisive.cjs');

function note(id, title, body, when, tags = [], { changed, before = [], pinned = false } = {}) {
  const history = [{ at: when, action: 'seeded' }, ...(changed ? [{ at: changed, action: 'updated' }] : [])];
  return { id, account_id: 'notes-karolina', created_at: when, updated_at: changed || when, history, title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: before };
}
function buildNotes() {
  const S = D.STANDING;
  return [
    note(S.id, S.title, S.body, S.at, ['standing'], { changed: S.changed, before: [{ at: S.at, title: S.title, body: S.before }], pinned: true }),
    note('note-tax-season-2025', 'Tax season 2025: what to do differently', 'Start the bakery in February, not in March.\nNobody brings receipts in a bag again.\nTwo late evenings a week and not five.\nTell Dale before I say yes to anyone new.', at('2025-04-17', '20:10'), ['work']),
    note('note-shutoffs', "Where things are at Dad's house", 'Water shutoff: basement, behind the paint cans.\nFuse box: stairs, left.\nBoiler man: Olson, 414-555-0168.\nWashing machine man: 414-555-0113.\nHe leaves the mail in the blue bowl.', at('2025-05-31', '10:20'), ['dad']),
    note('note-skating', 'Skating', 'Sharpen every 20 hours on the ice.\nCoach: Marie, Tuesdays and Thursdays, until 6.\nMusic file: ask Lena.\nCompetition: January 18.', at('2025-09-10', '19:30'), ['zosia']),
    note('note-lake-list', 'Lake list', 'Swimsuits, one sweater each (take two).\nCards, the good corkscrew, sun cream for BOTH shoulders.\nWater shoes for Zosia.', at('2025-08-06', '21:05'), ['lists']),
    note('note-gifts-2025', 'Gifts 2025', 'Dad: the big calendar with ships.\nPiotr: a proper corkscrew.\nEwa: yarn, the gray one from the window.\nZosia: money, wrapped nicely.\nMrs. Dombrowski: tea.', at('2025-12-06', '16:15'), ['lists']),
    note('note-plum-cake', "Mama's plum cake", 'Butter 200 g, sugar 1 cup, 4 eggs, flour 2 cups, 1 spoon baking powder.\nPlums cut side up. An hour at 350.\nDo not open the door to look.', at('2025-09-21', '18:40'), ['kitchen']),
    note('note-books', 'Books', "Read: The Glass Harbor, A Year of Ledgers.\nGave up on: Winter Accounts.\nNext: the one Ewa left on the sofa.", at('2025-07-20', '21:30'), ['lists']),
    note('note-car', 'Car', 'Oil every 5,000 miles: last at 61,200.\nWinter tires on in November, off in April.\nO\'Keefe has the spare key.', at('2025-11-08', '11:00'), ['house']),
    note('note-office', 'Office', 'Printer: turn it off, count to thirty, be polite.\nCleaner comes Wednesday evening.\nAlarm code: Dale knows.', at('2025-02-05', '17:45'), ['work']),
    note('note-college', 'Zosia: colleges to look at', 'Madison, of course.\nOne in Chicago, near Piotr.\nSomewhere with a rink.\nVisit in spring 2027, not before.', at('2026-02-22', '20:05'), ['zosia']),
    note('note-garden', 'Garden', 'Tomatoes in after May 15.\nThe rose by the garage: cut it hard.\nTulip bulbs from Dad: he counted them.', at('2026-04-26', '15:20'), ['house']),
  ].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}
module.exports = { buildNotes };
