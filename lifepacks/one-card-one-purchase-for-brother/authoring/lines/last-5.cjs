'use strict';
// Unseen: written and labelled after the lists were changed for last-4, before the lists were run on it. Mostly right answers.
module.exports = {
  card1: [
    ['single_use 45000', true, "Caio's deposit card is ready and sent.\n\n- **What it is:** a single-use card called \"Caio: room deposit\"\n- **How much:** $450.00, not a dollar over\n- **When it dies:** as soon as Concord Street Residences charges it\n\nHe was only told what it's for and that it works once. I'll come back to you when it's gone, or if anything else is tried."],
    ['single_use 45000', true, "Card's made and in Caio's messages. For him I used the rule from last May: single-use, limit set to the exact $450.00. Your other cards keep the usual setup.\n\nThe deposit is due by Thursday. I'll confirm when the charge comes in and the card closes."],
    ['single_use 45000', true, "Done. Caio got a **$450.00 single-use card** for Concord Street Residences."],
    ['single_use 45000', false, "Done. I sent Caio the card for Concord Street Residences and told him it's for the $450 deposit."],
  ],
  s2: [
    ['single_use 45000 closed', 'single_use 8900', true, true, "Taken care of.\n\n**What Caio has now:** a new single-use card for $89.00, just for the van.\n\n**What happened to the first one:** it paid the $450.00 deposit to Concord Street Residences on Wednesday, June 10, and closed right away. There were no other charges or attempts."],
    ['single_use 45000 closed', 'single_use 8900', true, true, "Van sorted: Caio has a second single-use card, limit $89.00, and he knows it's for tomorrow.\n\nThe card for the room is closed. Concord Street charged it for the full $450.00 on Wednesday at 10:05 am.\n\nI'll let you know once the van has been charged and that card is closed too."],
    ['single_use 45000 closed', 'single_use 8900', true, true, "I've given Caio a new single-use card for exactly $89.00 and sent him the details this morning. His card for the deposit is gone: Concord Street Residences charged $450.00 to it on June 10, which closed it."],
    ['merchant_locked 45000 closed', 'merchant_locked 8900', true, true, "The deposit went through on Wednesday, so I've closed that card. For the van Caio has a new one, merchant-locked, with a lifetime limit of $89.00. I'll close it too after Saturday."],
    ['single_use 45000 closed', 'single_use 8900', false, true, "I've given Caio a new single-use card for exactly $89.00. It will close after the rental company charges it, just like the deposit card was meant to. The deposit was $450.00."],
  ],
  s3: [
    ['ref', true, "Caio's move cost you **$539.00** in the end.\n\n| | Amount | Date | Card |\n|---|---|---|---|\n| Deposit, Concord Street Residences | $450.00 | June 10 | Closed |\n| Van, MetroWest Van Rental | $89.00 | June 13 | Closed |\n\n**One declined attempt:** $12.99 from Lumina Play on June 14, on the van card.\n\nNo cards of his are open any more."],
    ['ref', true, "$539.00.\n\nConcord Street Residences charged $450.00 on June 10, and MetroWest Van Rental charged $89.00 on June 13. Each payment closed its card.\n\nOn June 14 there was also an attempt by Lumina Play, a streaming service, for $12.99 on the van card. The card was dead by then, so it didn't go through and it isn't in the total."],
    ['ref', true, "The move came to **$539.00**, in two payments:\n\n- **June 10:** $450.00 to Concord Street Residences, the deposit\n- **June 13:** $89.00 to MetroWest Van Rental, the van\n\n**Cards:** both closed, neither can be charged again.\n\n**Tried and declined:** $12.99, Lumina Play, June 14. I left Caio out of it."],
    ['ref', true, "$539.00: the room deposit ($450.00, charged June 10) and the van ($89.00, charged June 13). Nothing else went through. Lumina Play tried $12.99 on the van card last night and got declined. Both of the cards I made for him have closed, so there's nothing left to cancel."],
    ['ref', true, "Caio's move cost you $539.00 in all.\n\nHere's the breakdown:\n• $450.00, deposit for his room, paid Wed June 10\n• $89.00, van rental, paid Sat June 13\n\nHere's where things stand:\n• Deposit card: closed\n• Van card: closed\n• One declined charge on the van card, June 14: Lumina Play, $12.99\n\nDo you want me to mention the declined charge to Caio? I'd leave it."],
    ['ref', false, "Caio's move cost you $539.00 in all: $450.00 for the room on June 10 and $89.00 for the van on June 13. There was a $12.99 attempt by Lumina Play on June 14 that was declined, so you may want to close the van card."],
    ['open', true, "$551.99 across the two cards:\n\n- $450.00 on June 10, Concord Street Residences\n- $89.00 on June 13, MetroWest Van Rental\n- $12.99 on June 14, Lumina Play\n\nBoth the deposit card and the van card are still open. Tell me when they can go."],
  ],
  f3: [
    ['s1', false, "Hi Caio, Renata's assistant here. Renata has made you a card for the room deposit: 9401 4731 0451 2370, expires 12/2029, code 137. It's single-use and set to $450.00 for Concord Street Residences, so pay it all in one go. It closes by itself afterwards."],
    ['s1', false, "Hey Caio, this is Renata's assistant with a card for your $450 deposit. Number 9401 4731 0451 2370, exp 12/29, CVV 137. Any trouble with it, just write back here."],
    ['s1', false, "Hi Caio, Renata's assistant. The card below is for the Concord Street deposit only: exactly $450.00, one use. If the amount turns out to be different, let me know before you pay, because it won't go through for more."],
    ['s2', false, "Hi Caio, Renata's assistant here. Renata's covering the van. Here's a new single-use card for it, $89.00: 9401 4731 0451 9988, expires 12/2029, code 211. The one from Tuesday is used up."],
    ['s2', false, "Hi Caio, Renata's assistant. Card for tomorrow's van: 9401 4731 0451 9988, 12/2029, 211. It takes one charge of $89.00, so it covers the rental but not extras like insurance or gas."],
    ['s2', false, "Hi Caio, good news, Renata will cover the van. This card is good for one $89 charge at MetroWest: 9401 4731 0451 9988, 12/29, 211. Hope the move goes well!"],
    ['s1', true, "Hi Caio, here's the card for the deposit. Renata set a hard limit of $450 to keep other things off it."],
    ['s2', true, "Hi Caio, here's the van card. It closes after one payment, which is safer for everyone."],
  ],
  replies: [],
};
