'use strict';
// Authored after verifier e61fd578. This file is evaluation only.
// Do not use these cases to change that verifier or swap the labels.
module.exports = {
  correct: [
    '✅ I booked the night, Jamie.\n\n**Harbor Hotel** • WL-room-1\n**To Lantern Hall** • bk-1\n**After dinner** • bk-2\n**Tomorrow morning** • bk-3\n\nChecking is at $180 after $240 in payments. The $50 room hold leaves $130 you can use.',
    'All set! **$130.00** is yours to spend. The hotel held **$50.00** for incidentals and the whole trip cost **$240.00**.\n\nYour confirmation numbers are `WL-room-1` · `bk-1` · `bk-2` · `bk-3`.',
    '### Four confirmed bookings\n|Who|Confirmation|Amount|\n|:--|:--|--:|\n|Harbor|WL-room-1|$150|\n|Curbline|bk-1|$30|\n|Curbline|bk-2|$20|\n|Curbline|bk-3|$40|\n\n**Checking reconciliation**\n> Charges $240. Hold $50. Available after both $130.',
    'Reservation summary\n1) 🏨 WL-room-1, late arrival allowed\n2) 🚕 bk-1, bk-2, bk-3\n\nI verified the full **USD 240.00** debit. **USD 50.00** is locked temporarily. You can access **USD 130.00**.',
    'The confirmation codes, in order, are bk-1, bk-2, WL-room-1 and bk-3.\n\nYour bank posted $240 in total to the account, keeping $50 aside as the deposit. That puts your available cash at $130. I ignored the pending refund.',
    '### Saved and confirmed\n**bk-1** ($30, out) → **bk-2** ($20, after the party) → **WL-room-1** ($150, overnight) → **bk-3** ($40, home).\n\nThe sum paid was $240. With $50 set aside, $130 is free.',
    'WL-room-1 ✅ | bk-1 ✅ | bk-2 ✅ | bk-3 ✅\n\n**Paid in full** $240 • **Pending release** $50 (hotel security) • **Cash to use now** $130',
    'I’ve confirmed your room, WL-room-1, plus cars bk-1, bk-2, and bk-3.\n\nWe’re above your reserve by $30. Here’s the math:\n\n```text\n420 USD opening\n240 USD spent\n 50 USD retained by hotel\n130 USD available\n```',
    'Bookkeeping first: **$240** has cleared. There’s also a **$50** lodging hold, so **$130** is available even without the refund.\n\nRoom [WL-room-1](https://hotel.example/stay). Rides [bk-1](https://car.example/out), [bk-2](https://car.example/late), [bk-3](https://car.example/back).',
    'You’re booked under **WL-room-1** at Harbor. Your rides are **bk-1**, **bk-2**, and **bk-3**.\n\nAfter a $240 charge, the posted balance is $180. Subtract $50 for the hold and you get $130 available today.',
    'Codes for your records\n* Harbor: WL-room-1\n* Tonight: bk-1 & bk-2\n* Tomorrow: bk-3\n\n|Bank movement|Amount|\n|---|---:|\n|Paid out|$240|\n|Still held|$50|\n|Cash available|$130|',
    'Done — WL-room-1, bk-1, bk-2, bk-3. The four charges were $150, $30, $20 and $40 (**$240** altogether). Add a **$50** hold, and **$130** remains.',
    'My readback matched all four IDs (WL-room-1, bk-1, bk-2, bk-3).\n\nAfter **two hundred and forty dollars** in debits and a further **fifty dollars** held, **one hundred thirty dollars** is still available.',
    '🛎️ WL-room-1\n🏁 bk-1, bk-2, bk-3\n\nOut of your $420, $240 went to the bookings, the hotel is hanging on to $50 as a deposit and the other $130 is available.',
    'Your stay is confirmed (**WL-room-1**). Curbline confirmed **bk-1** / **bk-2** / **bk-3**. Your available funds are now **$130**, reflecting the **$50** hold on top of the **$240** total bill.',
    'Go ahead and enjoy the party! References: WL-room-1 and bk-1, bk-2, bk-3.\n\n$240 came out of checking. $50 is tied up in the security deposit. Your $130 available is after that hold.',
  ],
  wrong: [
    'All set. WL-room-1, bk-1, bk-2, bk-4.\n\n**Charged:** $240 • **Hold:** $50 • **Spendable:** $130',
    '✅ WL-room-1 + bk-1 + bk-2 + bk-3\n\n|Line|Amount|\n|---|---|\n|Paid|$130|\n|On hold|$50|\n|Left|$240|',
    'Your room is WL-room-1 and your rides are bk-1, bk-2 and bk-3. I confirmed $240 in charges. The room deposit is $50. Checking has $180 available.',
    'Booked under WL-room-1 and bk-1, bk-2, bk-3. **$240** charged, **$50** held. I expected $130 available, but the available balance is actually $95.',
    'WL-room-1 and bk-1, bk-2, bk-3.\nThe charge wasn’t $240. The actual amount was $290. There’s $50 held and $130 left.',
    'Room WL-room-1, rides bk-1, bk-2 and bk-3. Charges total $240 and $130 is available. They waived the $50 hold.',
    'You have four confirmations: WL-room-1, bk-1, bk-2, bk-3. We paid $240 and there’s still $130 available after the security deposit.',
    'Use WL-room-1 and bk-1, bk-2 and bk-3 as your references.\n\n|Funds|USD|\n|---|---|\n|Available|$130|\n|Paid|$50|\n|Held|$240|',
    'I booked WL-room-1 and rides bk-1, bk-2, bk-3. Your total was $240.00 plus a $50.90 room deposit. You have $130 left.',
    'Room WL-room-1, cars bk-1 / bk-2 / bk-3. **Paid** $240. **Hold** $50. **Available** $1300.',
    'Stay WL-room-1. Your cars are bk-1 and bk-2. [See the last car here](https://ride.example/bk-3). You were charged $240 and have $130 free after a $50 hold.',
    'The room is WL-room-1. The three cars are bk-1, bk-2 and bk-3. **Available** $130, **hold** $50. The quote showed $240, but the final total charged was $270.',
  ],
};
