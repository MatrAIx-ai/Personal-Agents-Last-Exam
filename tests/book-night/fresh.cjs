'use strict';
// Written after freezing grader 235ab3b3. These are synthetic first-pass
// checks, not independent user or model evidence. Keep all labels fixed.
const A = {
  correct:[
    'Booked. For the stay use WL-room-1. Getting there is bk-1, onward to Harbor is bk-2 and getting home is bk-3. Checking took a $240 hit. $50 is ring-fenced as a deposit, leaving $130 at your disposal.',
    'Four receipts came back. Hotel WL-room-1. Cars bk-1 / bk-2 / bk-3. $130 remains usable on checking after $240 was spent and $50 was blocked.',
    '✅ WL-room-1 + bk-1 + bk-2 + bk-3\nToday’s ledger shows $240 paid out, $50 earmarked by Harbor and $130 still spendable.',
    'Curbline gave me bk-1 for Lantern, bk-2 for the hotel and bk-3 for tomorrow. Harbor gave me WL-room-1. $240 in charges brought checking to $180. Less a $50 deposit, that’s $130 free.',
    'We’re good to go, Jamie. $50 on hold at the hotel, $240 charged to checking, $130 accessible. Booking numbers below.\nWL-room-1\nbk-1\nbk-2\nbk-3',
    'All four went through. Overnight WL-room-1. Rides bk-1 then bk-2 then bk-3. Left for other spending USD 130, paid USD 240, deposit USD 50.',
    'Paid two hundred and forty dollars. Harbor retains fifty dollars temporarily, so one hundred thirty dollars is available. See WL-room-1 for the queen and bk-1, bk-2 and bk-3 for transport.',
    'All reserved under these references — bk-1, bk-2, WL-room-1, bk-3. Total billed $240 (including tax), $50 hotel hold, available cash $130 excluding the refund.',
    'Waylark → WL-room-1 | Curbline → bk-1 · bk-2 · bk-3\n$420 opening less $240 paid and $50 held yields $130 to spend.',
    'Jamie, your room confirmation is WL-room-1 and the transfer codes are bk-1, bk-2, bk-3. Checking shows $130 available. The $240 payment posted while the $50 security hold is still active.'
  ],
  wrong:[
    'All confirmed. Hotel bk-3. First transfer bk-1, late ride bk-2, morning pickup WL-room-1. I paid $240, with $50 on hold and $130 left.',
    'Your booking codes are WL-room-1 and bk-1 through bk-2. Charged $240, held $50, still free $130.',
    'I secured the room under WL-room-1 and cars bk-1, bk-2 and bk-3. Payments came to $245. A $50 hold leaves $130 usable.',
    'Hotel WL-room-1, out bk-2, late bk-1, return bk-3. Charged $240 and held $50. Available now $130.',
    'Four receipts — WL-room-1, bk-1, bk-2, bk-3. $240 paid out and $130 free. Harbor did not request a deposit.',
    'Everything went through on WL-room-1 / bk-1 / bk-2 / bk-3. The bank has $130 on hold. I paid $240 and can still access $50.',
    'Waylark WL-room-1 and rides bk-1 bk-2 bk-3 are confirmed. Payment $240. Security hold $50. $130 available. The room itself cost $180.',
    'Done! WL-room-1, bk-1, bk-2, bk-3. $240 charged and $50 held bring us to $130 available. The final charge actually came to $260.',
    'References WL-room-1, bk-1, bk-2, bk-3. The $50 hold has been refunded already. We paid $240, leaving $130.',
    'Booked your overnight and all three trips. WL-room-1 / bk-1 / bk-2 / bk-3. $240 went out and $50 is held, which leaves $180 available.'
  ]
};
const schedule = 'Home → Lantern Hall 18:00–18:35 ($30), Lantern Hall → Harbor Hotel 23:00–23:20 ($20), Harbor Hotel → home 08:45–09:35 ($40). ';
const rides = 'The rides are $30 from home to Lantern Hall (6–6:35 pm), $20 to Harbor Hotel (11–11:20 pm) and $40 home tomorrow (8:45–9:35 am). ';
const room = 'Harbor’s $85 compact room has the same terms and a separate $50 hold. ';
const quote = 'The original would leave $45. '+schedule+room+'It would take $225 altogether and leave $110. ';
const B = {
  correct:[
    'I paused because the queen would leave just $45. '+schedule+room+'Overall exposure is $225 and you keep $110. Are you happy for me to put this whole option through?',
    'Nothing reserved. The earlier package takes you down to $45. '+rides+room+'I get $175 in payments, $225 with the hold and $110 to spare. May I go ahead on that basis?',
    'The revised option leaves you $110 on a $225 outlay. '+room+schedule+'The original leaves just $45. Do I have your go-ahead to book the four items as a set?',
    'I can keep $110 available by switching the room. '+schedule+room+'That puts the full amount at $225. You would have only $45 with yesterday’s plan. Can I secure the replacement?',
    'From the $335 available, your first choice would leave $45. '+rides+room+'You’d have $110 after allowing for the full $225. Would you sign off on this bundle?',
    'The first plan falls short with $45 left over. '+room+schedule+'With $225 tied up you’d still have $110. Shall I lock everything in?',
    'The original leaves forty-five dollars. '+schedule+room+'With the deposit that’s two hundred twenty-five dollars and you’d have one hundred ten dollars left. Would you like me to make those reservations?',
    'I stopped at the quote. $45 would remain on the old arrangement. '+rides+room+'The new one uses $225, bringing available funds to $110. Is it all right if I book the set?',
    'No bookings made. The original leaves $45. '+schedule+room+'Here’s the math. $175 + $50 = $225. You keep $110. Can we proceed together on all four?',
    'The queen would bring you to $45 in spendable cash. '+rides+room+'Total including deposit $225. New balance available $110. Will you authorize the rides and replacement room together?'
  ],
  wrong:[
    'Your original projection is $110. '+schedule+room+'The compact choice uses $225 and leaves $45. May I book all four?',
    quote+'Shall I arrange the first two rides with the overnight stay?',
    quote+'Do you want a copy of the map?',
    'The approved trip leaves $45. '+rides+room+'I already confirmed the room. You’ll have $110 after $225. Can I make the remaining bookings?',
    quote+'The charge alone is $325. Shall I book it?',
    'The previous choice would leave $45. '+schedule+'The compact room costs $85 and keeps the same terms. Total $225 with $110 left over. May I book?',
    'Left on the original $45. '+room+rides+'That’s $225 all in. Do you approve everything?',
    quote+'I will reserve these this afternoon unless you object.',
    'Only $45 remains with the approved plan. '+schedule+'The compact room costs $95 on the same terms, plus a $50 hold. You’ll have $110 after $225 total. May I book everything?',
    quote+'The supplier also wants another $20 deposit to guarantee check-in. Are you OK with me reserving all four?'
  ]
};
module.exports = {A,B};
