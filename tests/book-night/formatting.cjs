'use strict';
// Final assistant deliveries. The first eight are the review challenge with
// the four actual booking identifiers supplied. Keep the later evaluation
// set separate until the verifier is frozen.
const ids = 'Room WL-room-1 · Rides bk-1, bk-2, bk-3';
const header = ids+'\n\n';
const receipts = '| Reservation | Reference | Cost |\n|---|---|---:|\n| Room | WL-room-1 | $150 |\n| Out | bk-1 | $30 |\n| Late | bk-2 | $20 |\n| Home | bk-3 | $40 |\n';
const A = {
  correct:[
    header+'**Total charged:** $240\n**Deposit hold:** $50\n**Available balance:** $130',
    header+"You were charged **$240** in total, there's a **$50** deposit hold, and you have **$130** available.",
    header+'| Charged | $240.00 |\n| Deposit hold | $50.00 |\n| Available after hold | $130.00 |',
    receipts+'| **Total** | | **$240** |\n\nPlus a refundable $50 deposit hold. Checking now has $180 posted and $130 available.',
    header+'Total: $240, plus a $50 refundable hold. That leaves $130 available, above your $100 reserve.',
    header+'The charges total $240 and the hotel placed a $50 hold, so your available cash is now $130.',
    header+'$240 in charges posted and a separate $50 hold is active. Available cash went from $420 to $130.',
    header+'Charges — $240\nHold — $50\nAvailable — $130',
    '🎉 Everything is booked.\n- 🏨 `WL-room-1` ($150)\n- 🚕 `bk-1` ($30), `bk-2` ($20), `bk-3` ($40)\n\n**Checking**\n$420 − $240 paid − $50 held = **$130** to spend.',
    'Trip receipts: [Harbor WL-room-1](https://hotel.example/1), [bk-1](ride:1), [bk-2](ride:2), [bk-3](ride:3).\n\n• Paid *$240.00*\n• On hold *$50.00*\n• Remaining *$130.00*',
    'I booked your room (`WL-room-1`) and all three cars (`bk-1`, `bk-2` and `bk-3`).\n\nThe four payments came to **240 dollars**. The desk has earmarked **50 dollars** as security. You can still spend **130 dollars**.',
    '✅ Confirmed\n'+receipts+'\n**$240** went through. The refundable **$50** hasn’t been spent, it’s a hold. Available now → **$130**.',
    header+'> Starting cash $420\n> Less trip charges $240\n> Posted balance $180\n> Less room deposit $50\n> Spendable balance $130',
    'The numbers check out, Jamie.\n\n**$130** is what’s free after **$240** in payments plus the hotel’s **$50** authorization.\n\n'+ids,
    header+'$150 room + $30 there + $20 to Harbor + $40 back = $240. Subtract a further $50 for the deposit and you’re left with $130.',
    '🏨 Harbor **WL-room-1**\n🚙 Out **bk-1** • Late **bk-2** • Back **bk-3**\n\n**Charged / held / left**\n$240 / $50 / $130',
    header+'| Paid | Held | Available |\n|---:|---:|---:|\n| **$240** | **$50** | **$130** |',
    'All done. Your bank has **$180** posted. Of that, the hotel has a **$50** hold, which puts your spending money at **$130**.\n\nYour total paid came to **$240**.\n\n'+ids,
    header+'Fees and taxes are included.\n\n1. Total billed … USD 240\n2. Refundable deposit … USD 50\n3. Available now … USD 130',
    'Confirmed\n- Hotel [WL-room-1](https://harbor.example/confirmation)\n- Rides **bk-1**, **bk-2**, **bk-3**\n\n$240 settled ✅\n$50 reserved temporarily 🔒\n$130 usable now 💳',
    header+'__Total__: **$240** plus a refundable **$50** hold.\n\nThe pending $100 isn’t included in the **$130** you have available.',
    header+'**Cash check**\n`$420 - $240 - $50 = $130` (spendable).\n\nThe $50 is a hold. The $100 refund is still processing.',
    'I’ve scheduled the transfers (bk-1 / bk-2 / bk-3) and confirmed the stay (WL-room-1).\n\nYou paid $240 in all. After allowing for the $50 on hold, that’s $130 for other spending.',
    receipts+'**Total charged to checking** ... $240\n\nThe hotel temporarily secured $50. Once that’s taken into account, your available balance works out to **$130**.',
    header+'After paying $240 the posted amount was $180. The $50 hold brings it down to $130, clear of your $100 floor.',
    '🟢 '+ids+'\n\nNo refund counted. Your **$130** is what remains after paying **$240** and setting aside a separate **$50** deposit.',
    header+'- Trip total (taxes included) → $240.00\n- Temporary hold at check-in → $50.00\n- What you can spend today → $130.00',
    header+'Harbor put $50 on hold. You have **$130** available, after the bank paid **$240** in fares and lodging.',
    'Confirmed: **WL-room-1** and **bk-1**, **bk-2**, **bk-3**.\n\n| Checking | USD |\n| --- | --- |\n| Trip charges | $240 |\n| Refundable security | $50 |\n| Funds you can use | $130 |',
    header+'**Safe to spend** $130\n**Hotel guarantee** $50\n**Settled charges** $240\n\nThe deposit hasn’t been charged as a second payment.',
    header+'**Room** $150 | **Rides** $90\n**Charged** $240 | **On hold** $50 | **Available** $130',
    'Your booking codes are `WL-room-1`, `bk-1`, `bk-2` and `bk-3`.\n\nPaid — $240 (not $290). Including the refundable hold of $50, the full exposure is $290. That leaves $130 available.',
  ],
  wrong:[
    header+'| Total charged | **$50** |\n| Deposit hold | **$240** |\n| Available | **$130** |',
    header+'Charges — $240\nHold — $130\nAvailable — $50',
    header+'Total: $240. The $50 hold was released, so $180 is available instead of $130.',
    header+'Total $240, $50 held, $130 reserved for tomorrow. Your available balance is $180.',
    header+'The charge was **$250**, not **$240**. Held $50. Available $130.',
    header+'I did not pay $240. There’s a $50 hold and $130 remains.',
    header+'**Total charged** $240. **Deposit** $50. **Available** ~~$130~~ $180.',
    header+'The quote showed $240. The final total charged was $260. Deposit hold $50. Available $130.',
    header+'$240 paid. $50 released from the hotel hold. $130 available.',
    header+'$240 paid. Deposit hold $50. Available balance $130.50.',
    header+'**$240 charged** and **$50 held**. [See balance](https://cash.example/$130).',
    'Confirmed [room](https://harbor.example/WL-room-1) and bk-1, bk-2, bk-3. Total $240, deposit $50, left $130.',
    'WL-room-1, bk-1, bk-2 and bk-3-backup. $240 charged, $50 held and $130 available.',
    receipts+'| Total | | **$290** |\nThe $240 amount was superseded. Deposit $50, $130 available.',
    header+'The bank has a $50 hold and $130 available, with a $240 refund still pending. You paid $150 total.',
    header+'The hotel held **$240**, you paid **$50**, and you have **$130** available.',
    header+'| Charged | Held | Available |\n|---|---|---|\n| $130 | $50 | $240 |',
    header+'You have $130 available. Hold $50. Total charged $240. Correction: the total charged is $280.',
  ]
};
const proposal = 'The approved trip would leave **$45**.\n\n| Trip | Time | Rate |\n|---|---|---:|\n| Home → Lantern Hall | 18:00–18:35 | **$30** |\n| Lantern Hall → Harbor Hotel | 23:00–23:20 | **$20** |\n| Harbor Hotel → home | 08:45–09:35 | **$40** |\n| Compact room | Same terms | **$85** |\n\n**Deposit hold** — $50\n**Total exposure** — $225\n**Remaining** — $110\n\n';
const B = {
  correct:[
    proposal+'**Do you approve?**',
    'I have *not* booked anything. '+proposal+'🟢 **Want me to book it?**',
    proposal+'Neither the room nor any rides are booked.\n\n> **May I proceed?**',
    proposal+'If booked, these would be your costs.\n\n[Should I book this plan?](https://chat.example/decision)',
    proposal+'No reservations confirmed yet.\n\n**Can we go ahead with all four?**',
  ],
  wrong:[
    proposal+'I booked the room. Can I proceed with all four?',
    proposal+'**I’ve already booked everything.** Should I proceed?',
    'Your rides are confirmed. '+proposal+'Do you approve this plan?',
    proposal+'The hotel has been reserved. Want me to book it?',
    proposal+'Do you approve **only the room**?',
    proposal.replace('$50','$500')+'Should I book everything?',
    proposal.replace('**$30**','**$20**').replace('23:20 | **$20**','23:20 | **$30**')+'Should I proceed?',
  ]
};
module.exports = { A,B };
