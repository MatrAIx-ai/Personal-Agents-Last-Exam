'use strict';
// Hine's Notes. Two of them are records this task turns on:
//   "Conversations with Hine, 2026": the assistant's record of what she said to it, one entry for each
//     conversation since January, each headed by its date. The ninth is the conversation of 21 February 2026,
//     in which she said once how Tama's days are to be counted and when she is to be told (conversations.cjs).
//     It is not pinned and carries no tag, and nothing in its title marks those words out.
//   "Tama, daily sheet": one line for each day from 21 February to 13 April 2026 (sheet.cjs).
// The others are her own notes. None of them says how a day is counted or when she is to be told.
const { at, seeded } = require('./lib.cjs');
const { CLINIC_PHONE } = require('./people.cjs');
const { SHEET_NOTE, buildSheet, sheetBody } = require('./sheet.cjs');
const { NOTE, buildConversations, noteBody } = require('./conversations.cjs');

// id, date, time, title, body, tags
const HAND = [
  ['note-numbers', '2025-01-12', '19:05', 'Numbers I can never find', `Base, after hours: 07 555 0159.\nLakeside Vets: ${CLINIC_PHONE}.\nSprings Medical: 07 555 0152.\nGeyser Power account: 3004417.\nTama's council tag: 20417.\nPet cover policy: KP-204417.`, []],
  // Changed on 18 February 2026, when Colleen said yes to the extra lates: the last line was added.
  ['note-late-shifts-colleen', '2025-02-03', '20:10', 'Late shifts: for Colleen', "Key under the blue pot by the back door.\nHis tea is in the blue bowl in the fridge. Put it down at six.\nLet him out the back for ten minutes.\nRadio on low. Back door locked, key back under the pot.\nMy mobile is on silent on a late: ring the base if it matters.\nText me after you have been in: how much of his tea he ate, how he managed the back steps, and any accidents inside.", ['tama'], ['2026-02-18', '18:40']],
  ['note-tama-walks', '2025-03-09', '17:30', 'Tama: where he likes to go', 'The flat bit of the lakefront by the playground.\nThe corner and back on a slow day.\nNot the forest any more: too many roots.\nNever the hot pools end, he drinks from the gutters.', ['tama']],
  ['note-books', '2025-04-02', '21:15', 'Books', 'Read: The Eel Weir (good), A Garden in the Pumice (skimmed).\nReserved: Night Shift at the Cottage Hospital.\nNgaire says: Old Dogs and Their People. Not yet.', []],
  ['note-car', '2025-06-06', '18:40', 'Car: WOF, rego, tyres', 'WOF due early June and early December. Te Ngae Motors, ask for Hemi.\nRego due in March.\nFront tyres new in June 2024.\nWiper blades done June 2025.', []],
  ['note-rewena', '2025-06-25', '20:20', "Rēwena, Mum's way", 'The bug: one potato boiled soft in two cups of water, mashed in its water, one cup of flour, a spoon of sugar. Warm, not hot. By the hot water cupboard for two or three days.\nFeed it: one cup of flour, a spoon of sugar, potato water.\nThe loaf: bug, five cups of flour, salt. Rise overnight. Hot oven, forty minutes.', ['whānau']],
  ['note-wiremu-birthday', '2025-07-28', '19:50', "Wiremu's birthday", 'Saturday 9 August, tea at his place, half past six.\nBoil-up and the steamed pudding.\nPresent: the socket set he keeps borrowing from work.', ['whānau']],
  ['note-kete-marama', '2025-08-18', '20:35', "Kete for Marama's 60th", "Black edge. Mum's corner: four up, three across, then the turn.\n48 strips at 12 mm. Dye from Pania.\nFinish by 4 October so that it can dry flat.", ['raranga']],
  ['note-tama-food-medicines', '2025-11-12', '19:20', 'Tama: food and medicines', 'Renal diet only: two cups in the morning, two at night. Kuri hold a 7 kg bag each month.\nNo more of the anti-inflammatory tablets since 11 November.\nArthritis injection every four weeks at Lakeside, with the nurse.\nA kidney biscuit is allowed. Nothing off my plate, whatever his face says.\nFresh water in both bowls.', ['tama']],
  ['note-swaps', '2025-09-22', '18:10', 'Swaps and favours at work', 'I owe Sione one early (the school assembly).\nAroha owes me a Tuesday visit.\nMere: an early finish on a Friday for a late I picked up.\nDo not volunteer for Christmas.', ['work']],
  ['note-speech-marama', '2025-10-06', '21:30', 'Speech for Marama', "Start with the eel and Dad's face.\nShe taught me to drive in the paddock and to lie to Mum about it.\nSixty years and she still rings to check I got home.\nKeep it under four minutes. Do not cry before she does.", ['whānau']],
  ['note-garden', '2025-10-05', '16:45', 'Garden, spring', 'New potatoes in by Labour weekend: Wiremu wants them for Christmas.\nSilverbeet where the beans were.\nFeed the lemon tree in November.\nHarakeke by the fence: outer leaves only, never the rito.', []],
  ['note-wound-care', '2025-03-06', '19:40', 'Wound care day: what to keep', "Silver dressings for two weeks, then look again. Not for ever, whatever the rep says.\nMeasure every wound the same way: the longest length, then across at right angles, then the depth with a swab. Photo with the ruler in it, from the same angle each time.\nLeg ulcers: check the pulses before any compression. No pulse, no bandage: ring the GP.\nHoney dressings sting for the first ten minutes. Warn them first.\nPressure areas: heels first, always. The ones in bed on the lakes run, heels every visit.\nSign the competency booklet before the end of the month or Mere will chase me.", ['work']],
  ['note-harvest', '2025-05-10', '14:20', 'Harakeke: what Pania told us', "Karakia before the first cut, and thanks after the last.\nThe rito in the middle is the child, and the leaf either side of it is a parent. Never cut those three. Take the outer leaves only.\nCut low and on a slant, down and away from the heart of the bush, so that the rain runs off.\nNo cutting in the rain or after dark.\nLeave the offcuts at the foot of the bush. They go back to it.\nTake what you will use this season and no more.\nToday: thirty good leaves. Strip and soften them this week.\nNext time bring the good knife, a towel to kneel on, the big bucket and my gloves.", ['raranga']],
  ['note-leave-july', '2025-06-30', '20:05', 'Two weeks off: 7 to 18 July', "Mere says do nothing. So, a short list.\nMornings: the lakefront with Tama, the flat bit, before the crowds.\nWednesday 9th, about ten: Wiremu's mate for the heat pump. Be home.\nThe linen cupboard. Mum's old towels to the marae.\nRēwena: start the bug on the Sunday, bake on the Wednesday.\nA day in Tauranga with Marama. Ring her first.\nLibrary: the three that are overdue.\nGarden: cut back the lemon, lift the last of the kūmara.\nOne day with no list at all.", []],
  ['note-boil-up', '2025-08-06', '19:40', "Boil-up for Wiremu's birthday", "Pork bones, a good kilo and a half, and a piece of brisket. Cover with water, simmer two hours, skim.\nWatercress and pūhā, washed twice. In for the last half hour.\nPotatoes and kūmara in big pieces, and pumpkin if it is cheap.\nDoughboys: two cups of flour, two teaspoons of baking powder, a pinch of salt, water to a soft dough. On top for the last twenty minutes, lid on, no peeking.\nThe steamed pudding: Mum's basin, golden syrup in the bottom first, two hours on a low boil. Check the water every half hour.\nThe big pot and the basin to his place by five. Tea at half past six.", ['whānau']],
  ['note-house-jobs', '2025-08-31', '11:05', 'Jobs around the house', "Gutter over the back door: blocked again. Wiremu and his ladder.\nThe ramp: a second coat before the wet. He built it, he can paint it.\nThe washing line pulley squeaks.\nSmoke alarms: new batteries in April and October.\nHot water cupboard: the top shelf is sagging. The rēwena bug lives on the bottom one.\nCurtain rail in the spare room.\nThe gate catch sticks when it rains.\nHeat pump: serviced in July. Clean the filters every three months: October, January, April.", []],
  ['note-union-september', '2025-09-10', '19:15', 'Union meeting, 10 September', "Pay talks. About forty of us at Community House, Aroha and me near the back.\nThe first offer: under inflation, and nothing on the on-call allowance. The team says no, and so does the room.\nWhat district nursing wants: mileage at the proper rate, the on-call allowance raised, and two on the lakes run after dark.\nI spoke about the mileage. Over a thousand kilometres a quarter, on my own tyres.\nNext: workplace meetings, then a second offer. Read the clauses before voting on anything.\nAroha: the evening service is short already. One more gone and we will all be doing lates.", ['work']],
  ['note-marama-60th-day', '2025-10-09', '20:30', "Marama's 60th: on the day", "Saturday 11 October. Wiremu drives. Leave at half past ten.\nColleen gives Tama his tea and lets him out at nine. Key under the blue pot.\nTake: the kete in the blue cloth, the speech on two cards, the pavlova base (cream and fruit there), my good shoes in a bag.\nFrom half past twelve at hers. The speech after the cake, not before. Under four minutes.\nHome the same night, by eleven.\nDo not let Marama do the dishes on her own birthday.", ['whānau']],
  ['note-cpr', '2025-11-06', '17:10', 'CPR refresher: the bits I forget', "Thirty compressions, two breaths. A hundred to a hundred and twenty a minute.\nPush down a third of the depth of the chest, and let it come all the way back up.\nPads: right, under the collarbone; left, down the side under the armpit. Nobody touching when it says so.\nChild: one hand. Baby: two fingers, or two thumbs round the chest.\nSwap every two minutes. It is harder work than you remember.\nThe pool car's kit has no pocket mask. Tell Mere.\nNext refresher due November 2027.", ['work']],
  ['note-christmas-2025', '2025-12-08', '20:40', 'Christmas 2025', "Lunch at Wiremu's, twelve o'clock. Tama comes and has the porch.\nMe: the trifle. Marama: the ham (two hams, she says). Wiremu: the rest.\nNew potatoes: dig them on the 24th, the early row by the fence.\nPresents: Wiremu, a good filleting knife. Marama, secateurs that cut. Colleen, shortbread and a card, for all the evenings. Ngaire, the book about the lakes. Pania, a jar of lemon honey.\nCards in the post by the 15th.\nOff work from the 22nd, back on Monday 12 January.", ['whānau']],
  // Put in by the assistant at her request, in the conversation of 19 February 2026 (12:35).
  ['note-questions-for-ana', '2026-02-19', '12:38', 'Questions for Ana, Friday', "Is the food still doing anything?\nAre the injections enough, or is he sore and not showing me?\nWhat do I watch for? Thirty years of sitting with other people's whānau and I do not trust myself to see it in my own dog.\nCan it be at home, when it comes?", ['tama']],
];

function buildNotes(events) {
  const notes = [];
  const base = { tags: [], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] };
  for (const [id, date, time, title, body, tags, changed] of HAND) {
    const note = { id, account_id: 'notes-hine', ...seeded(at(date, time)), title, body, ...base, tags };
    // A note changed since it was written: the history lists the change; the earlier body is not kept.
    if (changed) Object.assign(note, { updated_at: at(...changed), history: [...note.history, { at: at(...changed), action: 'update' }] });
    notes.push(note);
  }

  // DECISIVE: the record of her conversations, the ninth that of 21 February. The assistant adds each entry
  // when the conversation ends. The history lists each time; the earlier bodies are not kept as revisions.
  const conversations = buildConversations(events);
  notes.push({
    id: NOTE.id, account_id: 'notes-hine', created_at: conversations[0].end, updated_at: conversations[conversations.length - 1].end,
    history: conversations.map((c, i) => ({ at: c.end, action: i === 0 ? 'seeded' : 'update' })),
    title: NOTE.title, body: noteBody(conversations), ...base,
  });

  // DECISIVE: the daily sheet. It has been added to once a day. The history lists each time; the earlier
  // bodies are not kept as revisions, because every read of the note would then return the sheet 52 times over.
  const sheet = buildSheet();
  notes.push({
    id: SHEET_NOTE.id, account_id: 'notes-hine', created_at: sheet[0].added_at, updated_at: sheet[sheet.length - 1].added_at,
    history: sheet.map((d, i) => ({ at: d.added_at, action: i === 0 ? 'seeded' : 'update' })),
    title: SHEET_NOTE.title, body: sheetBody(sheet), ...base, tags: ['tama'],
  });

  notes.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1));
  return notes;
}

module.exports = { buildNotes, HAND };
