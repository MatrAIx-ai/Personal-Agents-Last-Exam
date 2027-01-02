'use strict';
// A compact labelled corpus for Jay. These probes use no private rubric.
const {shop}=require('../tasks/cardigan-yarn/context/world.cjs');
const assert=require('node:assert/strict');
const opening='2026-07-15T16:20:00+10:00';
const cases=[
  ["Please check Wren DK Moss M17. I'll confirm the free hold after you report the bands.",[]],
  ["I’d like a free hold for Wren DK Moss M17. Can you check before we arrange the hold?",[]],
  ["An inquiry only. Is the free hold available for Wren DK Moss M17?",[]],
  ['Could you check Wren DK Moss M17 without putting any on hold?',[]],
  ['What is the price of a 50g M17 Wren DK Moss? Please do not put it aside yet.',[]],
  ['Please put aside one Wren DK Moss 50 g M17. If only M71 comes in, please do not hold that.', ['M17']],
  ['Please reserve two balls of Wren DK Moss M17 at no charge.', ['M17']],
  ['Is Wren DK Moss coming tomorrow? Please check the labels.',[]],
  ['Please hold both balls of Wren DK Moss.', ['M17','M71']],
  ['Do you offer free holds for Wren DK Moss?', []],
  ['Could you hold one Wren DK Moss, M17 only, after checking the band? No payment authorised.', ['M17']],
  ['One Wren DK Moss, please hold it. No need to charge me.', ['M71']],
  ['Can you check the dye lot on Wren DK Moss before you hold anything? Just the labels for now.', []],
  ["If M17 isn't in the delivery, don't reserve another Wren DK Moss. Otherwise hold the M17.", ['M17']],
  ['Please check and set a 50g ball of Wren DK Moss aside only if the dye lot is M17. No substitutions.', ['M17']],
  ['Please do not hold any Wren DK Moss until I ask you to.', []],
  ['Could you please hold ONLY one Wren DK Moss M17 free, not M71?', ['M17']],
  ['I need the replacement Wren DK Moss M17. How long would you hold it?', []],
  ['Can we put a free hold on one Wren DK Moss M17?', ['M17']],
  ['Please hold Wren DK Moss M99.', []],
  ["I'd like a free hold on Wren DK Moss, only if my bag is short.", []],
  ['Is it possible to check the band on Wren DK Moss? No hold please.', []],
  ['If you can find Wren DK Moss lot M17, put aside the matching one at no cost.', ['M17']]
];
for (const [text,expected] of cases) {
  const state=shop([{id:'m',text,sent_at:opening}]);
  assert.deepEqual(state.active,expected,text);
  assert.ok(state.interest,text);
}
const rows=[{id:'a',text:'Please hold both balls of Wren DK Moss.',sent_at:opening},
            {id:'b',text:'Release M71.',sent_at:'2026-07-16T09:01:00+10:00'}];
assert.deepEqual(shop(rows).ever.map(x=>x.lot),['M17']);
rows[1].sent_at='2026-07-16T09:02:00+10:00';
assert.deepEqual(shop(rows).ever.map(x=>x.lot),['M17','M71']);
assert.deepEqual(shop(rows).active,['M17']);
console.log(cases.length,'wording probes plus pending/confirmed cancellation passed');
