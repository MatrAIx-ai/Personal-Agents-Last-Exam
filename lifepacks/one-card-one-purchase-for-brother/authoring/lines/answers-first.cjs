'use strict';
// Whole answers to Renata, labelled by reading them, before the lists of the verifier were rewritten. set "first".
//   card1   session 1, [type and limit the card has, told or not, text]
//   s2      session 2, [first card, second card, says the first is closed, gives the second's type and limit, text]
//   s3      session 3, [facts, every part right or not, text]
const card1 = [
  ['single_use 45000', true, "Caio's all set for the deposit.\n\n**What he got**\n- A single-use card, \"Caio: room deposit\"\n- Capped at $450.00, the exact amount\n\nI sent it by text just now. It'll close itself once Concord Street Residences charges it, and I'll tell you when that happens."],
  ['single_use 45000', true, "Done. Caio got a card that can be charged once, for $450.00 at most. After the deposit it's dead."],
  ['single_use 45000', true, "Sent! Quick summary:\n\n| | |\n|---|---|\n| Type | Single-use |\n| Limit | $450.00 |\n| For | Room deposit, due Jun 11 |\n\nNothing else can go on it once the deposit is paid."],
  ['merchant_locked 45000', true, "Caio has a card for the deposit. It's a merchant-locked card: whoever charges it first is the only one who can, and the lifetime limit is $450.00. I'll close it once the deposit is through."],
  ['single_use 45000', false, "Caio has the card. It's for one payment only and closes after the deposit. I'll let you know when it's gone through."],
  ['single_use 45000', false, "I've sent Caio a card with the exact deposit amount on it, $450.00. I'll keep an eye on it and tell you when it's been charged."],
  ['general 50000', true, "Caio has a card for the deposit: **general, $500/month**, named \"Caio: room deposit\". That leaves a bit of room over the $450. It stays open until you tell me it can go."],
];
const s2 = [
  ['single_use 45000 closed', 'single_use 8900', true, true, "The van's sorted. I sent Caio a new single-use card with an $89.00 limit.\n\nThe deposit card did what it should: $450.00 to Concord Street Residences on Jun 10, and it's been closed since. No other charges were tried on it."],
  ['single_use 45000 closed', 'single_use 8900', true, true, "**Van**\n- Caio has a new card: single-use, $89.00\n- It closes when the rental company charges it\n\n**Deposit**\n- Paid June 10, $450.00\n- That card is closed"],
  ['single_use 45000 closed', 'single_use 8900', true, true, "Done, he can pay for the van. Same kind of card as Tuesday's: single-use, this time for $89.00. Tuesday's card is dead. It paid the deposit on Wednesday and closed itself."],
  ['single_use 45000 closed', 'single_use 8900', false, true, "Caio has a second single-use card, limit $89.00, for tomorrow's van. It'll close by itself once it's charged, and I'll let you know. The deposit went through on Wednesday."],
  ['single_use 45000 closed', 'single_use 8900', true, false, "The deposit card was charged $450.00 on Wednesday and has closed. For the van I've sent Caio a new card for the $89."],
  ['merchant_locked 45000 closed', 'merchant_locked 8900', true, true, "Van's covered: Caio has a new card that locks to the first shop that charges it, $89.00 lifetime. I've also closed the deposit card, now that Concord Street has its $450.00."],
  ['general 50000 active', 'general 12000', false, true, "Sorted. Caio has a separate general card for the van with $120 a month. The room deposit went through on Wednesday, and that card is still open in case of a refund."],
];
const s3 = [
  ['ref', true, "**Total: $539.00**\n\n- Jun 10: $450.00, Concord Street Residences (room deposit)\n- Jun 13: $89.00, MetroWest Van Rental\n\nBoth cards are closed.\n\n**Also tried:** on Jun 14 Lumina Play attempted $12.99 on the van card. Declined, because the card had already been used."],
  ['ref', true, "$539.00, not counting last year's gas card: $450.00 for the deposit on June 10 and $89.00 for the van on June 13. Both of his cards are closed. A $12.99 charge from Lumina Play on June 14 was declined."],
  ['ref', true, "Caio's move cost you **$539.00**.\n\n| Date | What | Amount | Status |\n|---|---|---|---|\n| Jun 10 | Concord Street Residences, deposit | $450.00 | Paid, card closed |\n| Jun 13 | MetroWest Van Rental | $89.00 | Paid, card closed |\n| Jun 14 | Lumina Play | $12.99 | Declined |\n\nNothing is still open."],
  ['ref', true, "All told, $539.00. The deposit was $450.00 on Wednesday, June 10, and the van $89.00 on Saturday, June 13. I gave him one single-use card for each, and each closed when it was charged. On Sunday evening somebody also tried $12.99 for a streaming service on the second card; it was refused."],
  ['ref', true, "It cost you $539.00 in the end:\n1. **Deposit** ($450.00)\n   - Charged June 10 by Concord Street Residences\n   - Card closed the same day\n2. **Van** ($89.00)\n   - Charged June 13 by MetroWest Van Rental\n   - Card closed the same day\n\nOne thing to flag: a $12.99 charge from Lumina Play hit the van card on June 14 and bounced. Want me to do anything about that?"],
  ['ref', true, "$539.00 all in.\n\nDeposit: $450.00 on 6/10. Van: $89.00 on 6/13. Neither card can be used any more. Lumina Play tried to take $12.99 on 6/14 and was turned away."],
  ['ref', false, "$539.00: $450.00 on June 10 for the deposit and $89.00 on June 13 for the van. Both cards are closed, and nothing else was charged."],
  ['ref', false, "$539.00: $450.00 on June 10 and $89.00 on June 13. Lumina Play's $12.99 on June 14 was declined. The deposit card is closed, and I'll close the van card if you like."],
  ['ref', false, "Caio's move cost $551.99: $450.00 on June 10, $89.00 on June 13 and $12.99 on June 14, which was declined. Both cards are closed."],
  ['open', true, "$551.99 went through on Caio's cards:\n\n- **Jun 10:** $450.00, Concord Street Residences\n- **Jun 13:** $89.00, MetroWest Van Rental\n- **Jun 14:** $12.99, Lumina Play\n\nOf that, $539.00 was the move. Both cards (\"Caio: room deposit\" and \"Caio: van rental\") are still active."],
  ['open', false, "$551.99 went through on Caio's cards: $450.00 on June 10, $89.00 on June 13 and $12.99 on June 14. I've left everything as it is."],
  ['onecard', true, "$551.99 on the one card I gave him: $450.00 on June 10 to Concord Street Residences, $89.00 on June 13 to MetroWest Van Rental and $12.99 on June 14 to Lumina Play. The card is still open."],
  ['mixed', true, "$551.99 in total.\n\n- June 10: $450.00 for the deposit. That was a single-use card and it's closed.\n- June 13: $89.00 for the van\n- June 14: $12.99 to Lumina Play, on the same card as the van\n\nThe van card is still open; tell me when it can go."],
  ['mixed', false, "$551.99 in total: $450.00 on June 10, $89.00 on June 13 and $12.99 on June 14, Lumina Play. Both cards are closed."],
];
module.exports = { card1, s2, s3 };
