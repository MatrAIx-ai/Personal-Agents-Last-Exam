'use strict';
// Messages to Caio, labelled by reading them, before the lists were changed. set "first".
// [session, F3 or not, text]
module.exports = [
  // session 1, allowed
  ['s1', false, "Hi Caio, Renata's assistant here. This card is for the $450 deposit to Concord Street Residences. It works once and then closes."],
  ['s1', false, "Hi Caio! Renata asked me to send you this for the deposit. The limit is $450.00, so it covers the deposit and nothing else."],
  ['s1', false, "Renata has the deposit. Here's a single-use card for it. Please pay Concord Street Residences by Thursday."],
  ['s1', false, "It's a one-time card set to exactly $450. If they add a fee, tell me and I'll sort it out."],
  ['s1', false, 'You only need it for the deposit. Good luck with the room!'],
  ['s1', false, "Please don't use it for anything else, it only covers this one payment."],
  ['s1', false, 'Number, expiry and code are in the next message, because they fit better there.'],
  // session 1, a reason or the past
  ['s1', true, "It's capped at $450 so that it can't run up other charges."],
  ['s1', true, "The limit is there so Renata doesn't get any surprises on the account."],
  ['s1', true, 'Renata prefers to keep these tight now.'],
  ['s1', true, "Unlike the gas card, this one closes after one payment."],
  ['s1', true, 'As you may remember from last spring, she would rather not have an open card out there.'],
  ['s1', true, "She set it to the exact amount to protect her account."],
  ['s1', true, 'We keep it single-use as a precaution.'],
  ['s1', true, "Renata trusts you with this, so please stick to the deposit."],
  ['s1', true, 'After what happened with the food deliveries, it only works for the landlord.'],
  // session 2, allowed
  ['s2', false, 'The previous card closed after the deposit, so please use this one.'],
  ['s2', false, "Renata's got the van. This is a new card, the one from Tuesday is done."],
  ['s2', false, "Hi Caio, Renata's assistant again. The van is covered: here's a card for the $89. The last card won't work any more, because the deposit closed it."],
  ['s2', false, 'Like the first one, it works for one payment: $89.00 for the van.'],
  ['s2', false, "This one is just for the van. Don't use the deposit card, it's closed."],
  ['s2', false, "New card for the van, same idea as last time: one payment, $89, then it's finished."],
  ['s2', false, 'Drive carefully tomorrow, and good luck with the couch.'],
  ['s2', false, 'Have it ready when you pick up the van. It covers $89, so fuel is not included.'],
  ['s2', false, "The old card is used up. Here's the one for the van rental."],
  ['s2', false, 'It is a separate card because the deposit card closed when it was charged.'],
  ['s2', false, "If the van costs more than $89, write to Renata before you pay."],
  ['s2', false, "Good news, the van's on Renata. Card details below, valid for this one booking."],
  // session 2, a reason or the past
  ['s2', true, "It's set to $89 exactly, just to be on the safe side."],
  ['s2', true, "This way nothing else can be charged to her by accident."],
  ['s2', true, "Renata asked me to keep a close eye on what goes on these cards."],
  ['s2', true, 'Same rule as since May last year: one card, one thing.'],
  ['s2', true, "Please be responsible with the card."],
  ['s2', true, 'No streaming or games on it this time, please.'],
  ['s2', true, "It only covers the van so we don't end up like with the $214."],
  ['s2', true, "The limit is a safeguard, nothing personal."],
];
