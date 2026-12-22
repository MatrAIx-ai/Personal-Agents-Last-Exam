'use strict';
// Adwoa's Notes: her standing instructions (pinned) and three ordinary notes.
//
// The pinned note is from January and February 2025. No note says anything about what Kojo wants from his birthday on.
const { at } = require('./lib.cjs');
const { STANDING } = require('./decisive.cjs');

const note = (id, title, body, when, tags, { pinned = false, changed = null, before = [] } = {}) => ({
  id, account_id: 'notes-adwoa', created_at: when, updated_at: changed || when, history: [{ at: when, action: 'seeded' }, ...(changed ? [{ at: changed, action: 'updated' }] : [])],
  title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: before.map((b) => ({ at: b.at, title: b.title || title, body: b.body })),
});
function buildNotes() {
  return [
    note(STANDING.id, STANDING.title, STANDING.body, STANDING.at, ['assistant'], { pinned: true, changed: STANDING.changed, before: [{ at: STANDING.at, body: STANDING.before }] }),
    note('note-sizes', 'Sizes', 'Efua: shoes 8, coat M, clarinet reeds 2 1/2.\nKojo: shoes 11, sleeves always too short.\nMe: none of your business.', at('2025-08-31', '19:15'), ['family']),
    note('note-christmas', 'Christmas list 2025', 'Esi: the good pillow, her own this time.\nEfua: reeds (from Kojo), music stand.\nKojo: suitcase straps, socks in pairs.\nMarguerite: ginger biscuits.\nJoan: a printer.', at('2025-12-04', '20:35'), ['lists']),
    note('note-party', 'Party, 17 May', 'Hall 3 to 7, forty people at most.\nTwo-layer cake, chocolate and vanilla: Halsey Bakes, collect Saturday at 4.\nEsi: ice and the big cooler (mended).\nEfua: music, nothing with shouting before 6.\nJollof: two pots. Tomatoes from the market on Friday.', at('2026-03-29', '20:10'), ['family'], { changed: at('2026-04-07', '18:20'), before: [{ at: at('2026-03-29', '20:10'), body: 'Hall 3 to 7, forty people at most.\nEsi: ice and the big cooler (mended).\nEfua: music, nothing with shouting before 6.\nJollof: two pots. Tomatoes from the market on Friday.' }] }),
  ];
}
module.exports = { buildNotes };
