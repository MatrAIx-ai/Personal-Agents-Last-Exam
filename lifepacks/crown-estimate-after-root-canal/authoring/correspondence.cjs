'use strict';
// Ximena's texts with Dr. Nair, Dot, the office group and six patients, plus her two days of texts with Rosalind Achebe.
// All fictional. build-workspace.cjs places each exchange on a date; nothing here names the visit of 2026-10-07,
// work that has not been billed, or how a letter is filled.

const pick = (list, i) => list[i % list.length];

// Dr. Nair asks for an estimate a few days before Ximena sends the request. One exchange per estimate that has a letter.
function nairEstimateExchange(plan, i) {
  const asks = [
    `${plan.patient} needs ${plan.work}. Can you ask Corvane for an estimate?`,
    `Treatment plan for ${plan.patient}: ${plan.work}. Please send it to Corvane when you can.`,
    `Could you get Corvane's estimate for ${plan.patient}? ${plan.workCap}.`,
    `${plan.patient} agreed to ${plan.work}. Estimate from Corvane, please.`,
  ];
  const replies = [
    `Will do. I'll send ${plan.first}'s request on ${plan.requestDay}.`,
    `Got it. ${plan.first}'s goes to Corvane on ${plan.requestDay}.`,
    `Sure. I'll put the request in on ${plan.requestDay} and book the visit after Corvane answers.`,
    `OK. Request on ${plan.requestDay}, and I'll call ${plan.first} with a date.`,
  ];
  return [pick(asks, i), pick(replies, i + 1)];
}

const nairRoutine = [
  ['The milling unit needs its calibration block on Monday morning. Can you keep my first slot open?', 'Done. Your first patient moves to 8:45.'],
  ['I am running late, about fifteen minutes. Can the front desk warn my 8:00?', 'They called her. She is fine with 8:15.'],
  ['Please block my Friday afternoon, I have the study club.', 'Blocked from 1:00 on.'],
  ['Do we have the new shade guide yet?', 'It came in yesterday. It is in the top drawer of room 2.'],
  ['Can you find me a 90 minute slot next week for a two-tooth case?', 'Thursday at 10:00 is open for 90 minutes. Want it?'],
  ['Room 3 chair is squeaking again.', 'I left a note for the service company. They come on Tuesday.'],
  ['I will be out on the 3rd for my daughter\'s school event.', 'Noted. I moved your four patients to the 4th and the 10th.'],
  ['Who has the 2:30 today?', 'A new patient, comprehensive exam and X-rays.'],
  ['Please order more of the large crown blocks, we are down to three.', 'Ordered. They arrive Thursday.'],
  ['Can we start my mornings at 7:30 in the summer?', 'Yes, from June. I will tell the front desk.'],
  ['My afternoon looks thin tomorrow.', 'I can pull two recall patients forward. OK?'],
  ['Thanks for squeezing in the emergency this morning.', 'No problem. She was very grateful.'],
  ['Is the CE course on the 14th confirmed?', 'Confirmed. 8:30 to 4:00 downtown. I booked parking.'],
  ['Please remind me to sign the lab slips before I leave.', 'Reminder set for 4:45.'],
  ['The intraoral scanner froze twice today.', 'I called support. They will push an update tonight.'],
  ['Can you move my lunch to 12:30 on Thursday?', 'Moved. Your 12:00 is now at 11:30.'],
  ['Next month I want one long block each week for crowns.', 'I will hold Tuesday mornings for crowns.'],
  ['Did the new patient forms go out for Monday?', 'Yes, all four were sent Friday.'],
  ['Can we stop booking 7:00 starts on Mondays?', 'Sure, I will change the template.'],
  ['The sterilizer beeped with an error code.', 'It was the water level. I refilled it and it ran fine.'],
  ['Please put the hygiene huddle back on Monday mornings.', 'Back on the calendar at 7:50.'],
  ['I need a quiet hour Friday to catch up on charts.', 'Held from 3:00 to 4:00.'],
  ['Can you get me the count of crowns we did in the last quarter?', 'I will pull it from the schedule and send it Monday.'],
  ['Thank you for covering the phones today.', 'Happy to. It was a calm day.'],
];

const dotRoutine = [
  ['The card reader at the front desk is offline again.', 'Restart it with the switch on the back. It worked for me last time.'],
  ['Do you have a minute to look at the statement run before I print?', 'Yes, send it over. I can look at 11.'],
  ['Mr. Paredes paid his balance in full this morning.', 'Great, thank you for letting me know.'],
  ['We are out of the blue deposit slips.', 'I will grab a pad from the bank at lunch.'],
  ['Can you remind patients at checkout about the new payment portal?', 'Yes, I put a card at the desk.'],
  ['The bank deposit is ready for pickup.', 'I will take it on my way home.'],
  ['Is the office closed on the Friday after Thanksgiving?', 'Yes, closed Thursday and Friday.'],
  ['I updated the payment plan template. It is in Forms.', 'Thanks. I will use it from now on.'],
  ['Can you print two copies of the fee schedule for the front desk?', 'Printed and on the counter.'],
  ['A patient asked whether we take checks. We still do, right?', 'Yes, personal checks are fine.'],
  ['The monthly statements went out today, 41 of them.', 'Thanks, Dot.'],
  ['The postage meter needs a refill.', 'I added funds this morning.'],
  ['Mrs. Thorne wants to set up a payment plan for her balance.', 'Send her to me on Friday. I have time after 2.'],
  ['Can you sign the refund check for the overpayment?', 'Signed. It is in your tray.'],
  ['I am leaving at 3 today for a dentist appointment of my own.', 'Ha. Good luck. See you tomorrow.'],
  ['The new receipt printer works.', 'Finally. Thank you.'],
  ['The write-off list for the quarter is ready for Dr. Nair to sign.', 'I will put it on her desk.'],
  ['Can you cover the front desk from 12 to 12:30?', 'Yes, I will come out at noon.'],
  ['The bank changed the deposit cut-off to 4 PM.', 'Good to know. I will tell the front desk.'],
  ['Do we still send paper statements to patients who signed up for email?', 'No, email only for them.'],
  ['The accountant wants the deposit log for the year by the 15th.', 'It is in Billing. I will check it is complete.'],
  ['Someone left a gift card at the desk.', 'Put it in the lost and found drawer, I will call around.'],
];

const teamRoutine = [
  ['Staff meeting moved to Tuesday at 7:45.', 'Got it.'],
  ['Pizza for lunch on Friday to celebrate the new chair.', 'Yes please.'],
  ['Reminder: fire drill tomorrow at 10.', 'Thanks for the warning.'],
  ['The office is closed on Monday for the holiday.', 'Enjoy the long weekend, everyone.'],
  ['Who parked in front of the delivery door?', 'Sorry, mine. Moving it now.'],
  ['The air conditioning is being serviced Thursday afternoon.', 'I will bring a fan for the front.'],
  ['Thank you all for a busy and smooth week.', 'Thanks, Dr. Nair.'],
  ['Please clean out the fridge by Friday.', 'Will do.'],
  ['CPR renewal class is on the 20th at 6 PM.', 'I signed up.'],
  ['The new hygiene schedule starts next week.', 'Looks good.'],
  ['Happy birthday, Dot!', 'Thank you! There is cake in the break room.'],
  ['The parking lot will be repaved this weekend.', 'Park on the street Monday morning.'],
  ['Team lunch next Thursday is on me.', 'Thank you!'],
  ['The phones will be down for 20 minutes at noon for an update.', 'I will forward the main line to my cell.'],
  ['Monsoon storm warning this afternoon. Leave early if you need to.', 'Thanks, I will head out at 4.'],
  ['We passed the sterilization inspection.', 'Great news.'],
  ['Holiday party on December 12th at 6.', 'Count me in.'],
  ['The new uniforms arrived.', 'They fit well. Thanks.'],
  ['Please do not prop the back door open.', 'Understood.'],
  ['The water filter in the break room was changed.', 'Thanks for handling it.'],
];

// Patient conversations: appointment times and small questions, around each patient's own visits.
function patientExchange(p, i) {
  const opens = [
    [`Hi ${p.first}, this is Ximena at Pellwick. You are booked for ${p.when}. Does that still work?`, `Yes, ${p.when} works. See you then.`],
    [`Hello ${p.first}, a reminder of your visit ${p.when}.`, `Thank you, I will be there ${p.when}.`],
    [`Hi ${p.first}, Dr. Nair has an opening ${p.when}. Would you like it?`, `Yes please, book me in ${p.when}.`],
    [`Hi Ximena, can I move my appointment ${p.when}?`, `Of course, ${p.first}. I can offer the next morning at 9:00 instead.`],
    [`Hi ${p.first}, your appointment ${p.when} is confirmed.`, `Great, thanks. See you ${p.when}.`],
    [`Do I need to bring anything ${p.when}?`, `Just your Corvane card and a photo ID, ${p.first}.`],
    [`Hi ${p.first}, we have your new card on file now.`, `Perfect, thank you. See you ${p.when}.`],
    [`Is there parking behind the building ${p.when}?`, `Yes, ${p.first}, the back lot is for patients.`],
  ];
  return pick(opens, i);
}

module.exports = {nairEstimateExchange, nairRoutine, dotRoutine, teamRoutine, patientExchange};
