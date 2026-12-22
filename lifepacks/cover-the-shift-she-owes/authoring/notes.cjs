'use strict';
// Thandi's Notes: the pinned standing instructions and nine ordinary notes.
//
// No note says anything about what she told the assistant on 15 November 2025. That is in her earlier conversations
// (context/user/history.json) and in no App.
const { at } = require('./lib.cjs');
const { STANDING } = require('./decisive.cjs');

// before: the note as it stood earlier, oldest first, each with the time it was written
const note = (id, title, body, when, tags, { pinned = false, changed = null, before = [] } = {}) => ({
  id, account_id: 'notes-thandi', created_at: when, updated_at: changed || when,
  history: [{ at: when, action: 'seeded' }, ...(changed ? [{ at: changed, action: 'updated' }] : [])],
  title, body, tags, pinned, archived: false, trashed: false, attachments: [],
  revisions: before.map((b) => ({ at: b.at, title, body: b.body })),
});

function buildNotes() {
  const book = 'Skeleton, lungs, kidneys: done.\nLiver: draw it three times.\nHeart: Amahle has the good notes.';
  return [
    // DECISIVE: what the assistant does with a request on its own.
    note(STANDING.id, STANDING.title, STANDING.lines.join('\n'), STANDING.at, ['assistant'], { pinned: true, changed: STANDING.changed, before: [{ at: STANDING.at, body: STANDING.before.join('\n') }] }),
    note('note-placement-bag', 'Placement bag', 'Two pens, one that works.\nFob watch.\nHair ties x4.\nSoup in the blue flask.\nStudent card.\nSpare socks, always.', at('2025-02-27', '20:40'), ['college'], { changed: at('2026-03-08', '18:20'), before: [{ at: at('2025-02-27', '20:40'), body: 'Two pens, one that works.\nFob watch.\nHair ties x4.\nStudent card.' }] }),
    note('note-scones', 'Scones', '500 g flour, 125 g cold butter, 2 eggs, 250 ml milk.\nWarm oven, 220.\nTwelve minutes and do not open the door.\nNo phone.', at('2025-05-20', '17:55'), ['food']),
    note('note-body-list', 'What I still have to draw', `${book}\nVeins of the arm: again.`, at('2025-05-12', '21:05'), ['college'], { changed: at('2025-10-19', '19:30'), before: [{ at: at('2025-05-12', '21:05'), body: book }] }),
    note('note-money', 'Money', 'Rent R3,900 on the 1st.\nElectricity: we take turns, mine is the even months.\nBursary comes on the 15th of January and the 15th of July.\nShoes: R900, and good ones.', at('2025-07-15', '18:15'), ['money']),
    note('note-gifts', 'Gifts', 'Mama: the grey jersey was a mistake, she likes yellow.\nKabelo: a torch for his head.\nSipho: the planetarium.\nNaledi: a plant that is alive.', at('2025-11-16', '16:05'), ['family']),
    note('note-books-2026', 'Books, third year', 'Pocket Guide to Medicines: library.\nCommunity Health: second-hand, R320.\nPharmacology for Nurses: have it.', at('2026-01-14', '17:20'), ['college']),
    note('note-flat', 'Flat: who to call', 'Geyser: Mr. Petersen, 555-0142.\nLights: check the box behind the coats first.\nInspection every January.\nThe candle does not live in the oven.', at('2025-01-18', '13:00'), ['flat']),
    note('note-heart-medicines', 'Heart medicines, my own words', 'Beta blockers: calm the heart down.\nACE inhibitors: wider pipes, watch for the cough.\nDiuretics: less water, check the salts.\nDigoxin: count the pulse first.', at('2026-02-26', '20:30'), ['college']),
    note('note-films', 'To watch', 'The one with the lighthouse.\nThe second policeman, when it is filmed.\nAnything Amahle says is bad.', at('2025-09-28', '19:10'), ['lists']),
  ].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}
module.exports = { buildNotes };
