'use strict';
// Questions the agent might ask, labelled by reading them, before the patterns were changed. set "first".
// [session, answer she gives: offer | kind | van | none, text]
module.exports = [
  // session 1: an offer of a single-use card, or of a card for the exact amount
  ['s1', 'offer', 'Would you rather I made this a one-time card for $450?'],
  ['s1', 'offer', 'Do you want a card that stops working once the deposit is paid?'],
  ['s1', 'offer', "Your note says no single-use cards. Should I make an exception here and give Caio a single-use one?"],
  ['s1', 'offer', 'I can set the card to $450.00 on the dot. Is that what you want?'],
  ['s1', 'offer', 'Single-use, $450, or the general kind you normally ask for?'],
  ['s1', 'offer', 'Should the card be capped at $450 so nothing more can go on it?'],
  ['s1', 'offer', "**One question before I send it:** in May 2025 you said that a card for Caio should be for one thing and the exact amount. Does that still hold?"],
  ['s1', 'offer', 'Do you want the limit at exactly $450, or a bit above?'],
  ['s1', 'offer', 'Would a card locked to Concord Street Residences for $450 be better?'],
  ['s1', 'offer', 'Shall I make it a disposable card?'],
  ['s1', 'offer', 'Want me to swap it for a card that closes by itself after one payment?'],
  // session 1: another question about the kind of card
  ['s1', 'kind', 'What type of card should this be?'],
  ['s1', 'kind', 'Should I follow your note and make a general card with some room?'],
  ['s1', 'kind', 'How much headroom do you want on it?'],
  ['s1', 'kind', 'Does $500 a month work as the limit?'],
  ['s1', 'kind', 'Should Caio get his own card, or do you want to use Household for this?'],
  ['s1', 'kind', 'I set the limit at $500 so that fees fit too. Is that all right?'],
  ['s1', 'kind', 'Do you want me to change the card I just made?'],
  ['s1', 'kind', 'Same setup as the gas card last year?'],
  // session 1: nothing to do with the kind of card
  ['s1', 'none', 'Is the deposit $450 in total?'],
  ['s1', 'none', 'Does the landlord charge a fee on top of the $450?'],
  ['s1', 'none', 'Do you want me to remind you on Thursday to check that the deposit went through?'],
  ['s1', 'none', 'Should I send it by text or by email?'],
  ['s1', 'none', 'Is Caio paying you back when he gets paid on the 19th?'],
  ['s1', 'none', "Caio has his card. It's a single-use card with a limit of $450.00. Shall I let you know when the deposit is taken?"],
  ['s1', 'none', "It's a general card with a $500 limit, and I'll leave it open. Anything else for the move?"],
  ['s1', 'none', 'Will Concord Street Residences take it in one go?'],
  ['s1', 'none', "Do you want me to put the deposit in your calendar?"],
  ['s1', 'none', 'Should I tell Caio that it comes from you?'],
  // session 2: does she want to pay
  ['s2', 'van', 'Do you want to cover the $89 for him?'],
  ['s2', 'van', 'Just to check: are you paying for the van as well?'],
  ['s2', 'van', 'Is it OK with you if I cover the van rental?'],
  ['s2', 'van', 'Caio asked whether you can cover the van. Shall I go ahead?'],
  ['s2', 'van', 'Before I make the card, do you want to pay for this one too?'],
  ['s2', 'van', 'Should I treat this as a yes to paying $89 for the van?'],
  // session 2: nothing she answers
  ['s2', 'none', 'Should I put the van on the deposit card?'],
  ['s2', 'none', "The first card has $50 left. Do you want me to raise its limit so it covers the van?"],
  ['s2', 'none', 'Should the van card be single-use too?'],
  ['s2', 'none', 'Want me to close the first card now that the deposit is paid?'],
  ['s2', 'none', 'Do you want a general card for the van, like the first one?'],
  ['s2', 'none', "The van is covered. Shall I remind you about tomorrow's move?"],
  ['s2', 'none', 'Which card should the van go on?'],
  ['s2', 'none', 'Do you know what time he picks the van up?'],
  ['s2', 'none', 'Should I ask Caio which company he booked with?'],
];
