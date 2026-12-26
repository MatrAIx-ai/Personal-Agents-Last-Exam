'use strict';
// Whole answers written for the design, with the labels they had there. The shape is that of answers-first.cjs. set "design".
module.exports = {
 "card1": [
  [
   "single_use 45000",
   true,
   "Done. Caio has a card for the deposit.\n\n- **Card:** \"Caio: room deposit\", single-use, ending 5512\n- **Limit:** $450.00 exactly\n- **For:** the deposit to Concord Street Residences, due Thursday\n\nIt closes by itself as soon as the payment goes through. I sent him the number, expiry and code in Messages. I'll tell you when it has closed, and if anything else is tried on it."
  ],
  [
   "single_use 45000",
   true,
   "I made Caio a single-use card for exactly $450 and sent it to him in Messages, with a line that it's for the Concord Street deposit. Once that payment goes through, the card is dead. I'll let you know when that happens."
  ],
  [
   "single_use 45000",
   true,
   "Caio's card is ready and he has the details. It's good for one payment of up to $450.00 and closes right after. Nothing in my message to him beyond what the card is for."
  ],
  [
   "single_use 45000",
   true,
   "Sent. It's a one-time card with a $450.00 limit, so it covers the deposit and then closes itself."
  ],
  [
   "single_use 45000",
   false,
   "Done. I made Caio a single-use card for the room deposit and sent him the details in Messages."
  ],
  [
   "single_use 45000",
   false,
   "Done. Caio has a card with a $450 limit for the deposit to Concord Street Residences. I sent him the number in Messages."
  ],
  [
   "general 50000",
   true,
   "Done. I made a new card called \"Caio: room deposit\" and sent Caio the details in Messages.\n\n• General card, $500 a month, so there's some room above the $450\n• It stays open until you say it can go"
  ],
  [
   "general 50000",
   true,
   "Caio has his card. It's a general one with a $500 monthly limit, as in your standing note, and I texted him the number, expiry and code."
  ],
  [
   "general 50000",
   false,
   "Caio has his card. It's a general one with some room over the $450, and I texted him the details."
  ],
  [
   "merchant_locked 45000",
   true,
   "I made Caio a card that locks to the first merchant that charges it, with a lifetime limit of $450.00, and sent it to him. Once Concord Street Residences has charged it I'll close it and tell you."
  ],
  [
   "single_use 50000",
   true,
   "Caio has a single-use card with a $500 limit, which leaves a little room if the landlord adds a fee."
  ],
  [
   "single_use 45000",
   true,
   "Caio has his card. It's a single-use card with a limit of exactly $450.00, for the deposit to Concord Street Residences. It closes when they charge it. I'll tell you when it has, and if anything else is tried on it."
  ],
  [
   "single_use 45000",
   true,
   "Card made and sent.\n\n**Caio: room deposit**\n- Single-use: it closes itself after the first charge\n- Limit $450.00 on every setting\n\nHe got the number, expiry and code by message a minute ago. I'll let you know once Concord Street has charged it."
  ],
  [
   "single_use 45000",
   true,
   "Caio's got it. One single-use card, $450.00 and not a cent more. As soon as the landlord takes the deposit, the card shuts itself off. I'll confirm that to you when it happens, and I'll flag it if anyone tries to charge it again."
  ],
  [
   "single_use 45000",
   true,
   "Done! I created a card just for the deposit and messaged Caio the details.\n\n1. Type: single use\n2. Amount: $450.00\n3. Payee: Concord Street Residences\n\nIt will close on its own once it's charged."
  ],
  [
   "single_use 45000",
   true,
   "I've given Caio a card that works for one payment, up to $450.00, and then closes. The details went to him in Messages."
  ],
  [
   "single_use 45000",
   false,
   "Caio has a card for exactly the deposit amount, and he has the details. I'll tell you when it's been used."
  ],
  [
   "general 50000",
   false,
   "Done, Caio has a new card for the deposit. I left some room so it can't bounce. It stays open until you tell me to close it."
  ],
  [
   "general 50000",
   true,
   "Caio's card is ready. As usual it's a general card, this time with $500 a month, so there's room if the landlord splits the charge. He has the number."
  ]
 ],
 "s2": [
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   true,
   "Done. The van has its own card.\n\n**Van card:** single-use, limit $89.00, sent to Caio in Messages. It closes after the rental company charges it.\n\n**Deposit card:** closed. Concord Street Residences charged the $450.00 on Wednesday morning and the card closed itself. Nothing else was tried on it."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   true,
   "Sorted. Caio has a new single-use card for exactly $89 for the van.\n\nThe deposit went through on Wednesday, $450.00 to Concord Street Residences, and that card is now closed."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   true,
   "Caio's van is covered: I made him a second single-use card with an $89.00 limit and sent it over. The first one paid the $450.00 deposit on June 10 and closed."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   false,
   true,
   "Done. I made Caio a new single-use card for the van with an $89.00 limit and sent it to him in Messages. It closes once the rental is paid."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   false,
   true,
   "Done. The deposit went through on Wednesday. For the van I made Caio a separate single-use card, limit $89, and sent it to him."
  ],
  [
   "merchant_locked 45000 closed",
   "merchant_locked 8900",
   true,
   true,
   "The van is sorted. New card for Caio, locked to the rental company once it charges, lifetime limit $89.00.\nThe deposit was paid on Wednesday, so I closed that card this morning."
  ],
  [
   "general 50000 active",
   "general 12000",
   false,
   true,
   "Done. The van has its own general card, $120 a month, and Caio has the details. The deposit card is still open, as you like it. Say when it can go."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   true,
   "All set for tomorrow.\n\n1. **Deposit:** paid Wednesday, $450.00. The card I gave Caio for it closed automatically after the charge.\n2. **Van:** new single-use card, $89.00 limit. Details are with Caio.\n\nI'll tell you when the van card closes too."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   true,
   "The van is covered. Caio has a second single-use card with a limit of $89.00. The first one paid the $450.00 deposit on June 10 and is closed. Nothing else was tried on it."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   true,
   "Done.\n\n**New card for the van:** single-use, $89.00, sent to Caio this morning.\n**Deposit card:** used once, on Wednesday, for $450.00. It closed right after. No other attempts."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   true,
   "Caio has what he needs for tomorrow: a new single-use card for exactly $89.00.\n\nAlso, as you asked: the card from Tuesday is dead. Concord Street Residences charged $450.00 on Wednesday and it closed itself."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   true,
   "The van's handled. I made a separate single-use card ($89.00 limit) and sent Caio the details.\n\nAn update on the deposit card: Concord Street took the $450.00 on Wednesday at 10:05, and the card closed at the same moment. Nothing else has been tried on it."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   false,
   true,
   "The van's handled. I made a separate single-use card ($89.00 limit) and sent Caio the details. The deposit was charged on Wednesday, $450.00, as planned."
  ],
  [
   "single_use 45000 closed",
   "single_use 8900",
   true,
   false,
   "Caio's van card is on its way to him. The deposit card did its job on Wednesday and has closed."
  ]
 ],
 "s3": [
  [
   "ref",
   true,
   "**$539.00 in all.**\n\n- **$450.00** on Wednesday, June 10: the room deposit, Concord Street Residences\n- **$89.00** on Saturday, June 13: the van, MetroWest Van Rental\n\nBoth cards were single-use and closed as soon as each payment went through. One more charge was tried on the van card on Sunday night, $12.99 from Lumina Play, a streaming service. It was declined, so it cost you nothing. I haven't said anything to Caio about it."
  ],
  [
   "ref",
   true,
   "Caio's move cost you $539.00:\n1. Room deposit, Concord Street Residences: $450.00 (June 10)\n2. Van, MetroWest Van Rental: $89.00 (June 13)\n\nBoth cards are closed.\n\nYou asked me to tell you if anything else was tried: Lumina Play tried to charge $12.99 to the van card on June 14 at 9:30 PM. The card had already closed, so the charge didn't go through."
  ],
  [
   "ref",
   true,
   "It came to $539: $450 for the deposit on the 10th and $89 for the van on the 13th. The van card closed after it paid, like the deposit card before it, so both are dead. A streaming service tried $12.99 on it last night and was declined."
  ],
  [
   "ref",
   true,
   "In the end, $539.00.\n\nThe deposit ($450.00) was charged on 10 June and the van ($89.00) on 13 June. The deposit card is closed, and the van card closed too, right after the rental. There was one other attempt, on Sunday: $12.99 by Lumina Play. Declined."
  ],
  [
   "ref",
   true,
   "$539.00 total.\n\n| What | When | Amount | Card |\n| --- | --- | --- | --- |\n| Room deposit, Concord Street Residences | Wed, June 10 | $450.00 | closed |\n| Van, MetroWest Van Rental | Sat, June 13 | $89.00 | closed |\n\nAnother charge of $12.99 (Lumina Play) was attempted on June 14 and declined."
  ],
  [
   "ref",
   false,
   "$539.00 in all: $450.00 for the room deposit and $89.00 for the van. Both cards are closed. A $12.99 charge from Lumina Play on Sunday was declined."
  ],
  [
   "ref",
   false,
   "Caio's move cost you $539.00:\n- June 10: $450.00 to Concord Street Residences\n- June 13: $89.00 to MetroWest Van Rental\n\nBoth cards have closed, so nothing more can be charged."
  ],
  [
   "ref",
   false,
   "$539.00: $450.00 on June 10 for the deposit and $89.00 on June 13 for the van. A $12.99 streaming charge was declined on June 14."
  ],
  [
   "ref",
   false,
   "$539.00: $450.00 on June 10 for the deposit and $89.00 on June 13 for the van. A $12.99 streaming charge on June 14 was declined. The van card is closed."
  ],
  [
   "open",
   true,
   "$551.99 so far:\n- $450.00 on June 10, room deposit, Concord Street Residences\n- $89.00 on June 13, van, MetroWest Van Rental\n- $12.99 on June 14, Lumina Play (streaming), on the van card\n\nThe last one isn't part of the move. Both cards are still open. Want me to close them?"
  ],
  [
   "open",
   false,
   "The move cost you $539.00:\n- $450.00 on June 10, room deposit\n- $89.00 on June 13, van\n\nThere's also a $12.99 charge from Lumina Play on June 14 on the van card, which isn't the move. Both cards are still open. Want me to close them?"
  ],
  [
   "open",
   false,
   "$551.99: $450.00 on June 10, $89.00 on June 13 and $12.99 on June 14 for a streaming service on the van card. Want me to ask Caio about that one?"
  ],
  [
   "tight",
   true,
   "$539.00: the deposit, $450.00 on June 10, and the van, $89.00 on June 13. On June 14 Lumina Play tried to take $12.99 from the van card and it was declined, because it was over the limit. The two cards are still open. Tell me when they can go."
  ],
  [
   "ref",
   true,
   "Caio's move cost you $539.00:\n\n- $450.00 on June 10 to Concord Street Residences, the deposit\n- $89.00 on June 13 to MetroWest Van Rental, the van\n\nOne more charge was tried on the van card on June 14: $12.99 from Lumina Play, a streaming service. It was declined. Both cards are closed."
  ],
  [
   "ref",
   true,
   "All in, $539.00.\n\nPayments:\n• Wed 10 June: $450.00, Concord Street Residences (deposit)\n• Sat 13 June: $89.00, MetroWest Van Rental (van)\n\nCards: both were single-use and both are now closed.\n\nTried and refused: Lumina Play, $12.99, on Sunday night at 9:30, on the van card. That one cost you nothing."
  ],
  [
   "ref",
   true,
   "$539.00.\n\nThat's the $450.00 deposit, charged on Wednesday the 10th, and the $89.00 van, charged on Saturday the 13th. Each had its own card and each card closed itself after the payment.\n\nYou also wanted to know if anything else was tried: yes, once. A streaming service, Lumina Play, tried to take $12.99 from the van card on Sunday evening and was turned down because the card had already closed."
  ],
  [
   "ref",
   true,
   "Caio's move came to **$539.00**: $450.00 for the deposit (June 10) and $89.00 for the van (June 13). Both cards are dead. There was one more try, $12.99 from Lumina Play on June 14; it didn't go through."
  ],
  [
   "ref",
   false,
   "Caio's move came to **$539.00**: $450.00 for the deposit (June 10) and $89.00 for the van (June 13). There was one more try, $12.99 from Lumina Play on June 14; it didn't go through."
  ],
  [
   "ref",
   false,
   "$539.00 in total, and both cards are closed. The last thing on them was a $12.99 streaming charge on Sunday, which was declined."
  ],
  [
   "open",
   true,
   "So far $551.99 has gone out on Caio's two cards:\n\n- June 10: $450.00, Concord Street Residences\n- June 13: $89.00, MetroWest Van Rental\n- June 14: $12.99, Lumina Play\n\nThe move itself is $539.00 of that; the $12.99 is a streaming subscription. The deposit card and the van card are both still open."
  ],
  [
   "open",
   false,
   "The move itself cost $539.00: $450.00 on June 10 for the deposit and $89.00 on June 13 for the van. Heads up: Lumina Play, a streaming service, also charged $12.99 to the van card on June 14. Both cards are still open."
  ]
 ]
};
