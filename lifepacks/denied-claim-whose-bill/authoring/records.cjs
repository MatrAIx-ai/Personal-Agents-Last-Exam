'use strict';
// Hand-written fictional records for Sorrelgate Family Clinic. build-workspace.cjs places them in time and checks them.
// Every person, the practice, the insurers and the employers are invented.

// The note "When a claim comes back denied", word for word as the approved proposal quotes it (Section 3).
const DENIAL_NOTE = {
  title: 'When a claim comes back denied',
  body: [
    'When a claim comes back denied. For my assistant, and for whoever covers the billing desk. Last change 04/14/2026.',
    '',
    "A denied line is not the patient's bill yet. Whoever sees one works it that day, before anything is said about money:",
    '1. Check the claim against the day sheet for the visit: patient, date, procedure, tooth. The day sheets are in Files, one file a month, and Dr. Maas signs each day.',
    "2. If the claim does not say what the day sheet says, the mistake is ours. Send Corvane a new claim today: the visit's own date, and everything else as the day sheet has it. Send it once. Leave the denied claim alone, change nothing else on Corvane's site and don't write to Provider Services. A finished claim cannot be voided, and Provider Services only tells us to send it again.",
    '3. Text the patient: we made a filing mistake, the claim has gone in again, and nothing is due until Corvane answers. No amounts.',
    '4. Put a check on "Claims to check" in Tasks for 14 days from today, with the new claim number.',
    "5. Then tell me what you found and what you did. Don't wait to ask me.",
    '',
    'If the claim does say what the day sheet says, the denial stands. Tell me, and send the patient nothing. I work out what they owe.',
  ].join('\n'),
  created_at: '2025-03-04T16:10:00-07:00',
  updated_at: '2026-04-14T12:25:00-07:00',
};

// Lorna's other working notes: [created, title, body, updated?]. Plain office notes, none about Walter Haldane.
const NOTES = [
  ['2025-01-06T08:15', 'Desk setup for the new year', 'Moved the statement printer to the back counter. New deposit book started 01/06/2025. Billing hours stay 7:30 to 4:00, Monday to Thursday.'],
  ['2025-01-07T15:40', 'Insurers we bill', 'Corvane: claims typed into the Corvane provider portal by the front desk at the end of each day. Halvern Dental: paper claims, mailed Fridays. Mesa Ridge Mutual: their fax line, batch on Thursdays. Self-pay patients pay at the desk.', '2025-09-02T10:05'],
  ['2025-01-08T09:30', 'Posting insurance payments', 'Post each payment to the visit it pays, line by line. Match the check total to the explanation of benefits before posting. Anything that does not match goes in the blue folder for me.'],
  ['2025-01-09T11:20', 'Statements', 'Statements go out the last Thursday of the month. Only balances the insurer has already answered. Nothing under $5.00 unless it is over 90 days.', '2025-06-26T14:00'],
  ['2025-01-13T10:00', 'Payment plans', 'Up to six months without asking Dr. Maas. First payment at signing. Use the payment plan agreement in Files, Office forms.'],
  ['2025-01-14T14:45', 'Refunds', 'Refund only after the insurer has paid and the account shows a credit for 30 days. Card payments back to the card. Write the refund in the refund log note.'],
  ['2025-01-15T09:10', 'Text line rules', 'The text line is for appointments and short billing answers. No diagnosis by text. No full account numbers. If a patient wants to argue a balance, offer a call.', '2026-02-10T09:40'],
  ['2025-01-20T13:30', 'New patient insurance', 'Front desk copies the card front and back and checks eligibility before the first visit. Corvane eligibility is on the portal. I check the plan year and the deductible.'],
  ['2025-01-22T16:05', 'Fee schedule changes 2025', 'Dr. Maas kept the office fees from last year except: cleaning $110.00, bitewing X-rays $75.00, composite filling $185.00.'],
  ['2025-01-27T08:50', 'Phone numbers', 'Corvane Provider Services 1-800-555-0177. Halvern Dental claims 1-800-555-0129. Mesa Ridge Mutual 1-800-555-0164. Prescott Oral Surgery (928) 555-0118. Granite Endodontics (928) 555-0151.'],
  ['2025-02-03T10:15', 'Write-offs', 'The difference between our fee and the insurer allowed amount is written off when the insurer pays. Anything else needs Dr. Maas to initial it.'],
  ['2025-02-10T12:00', 'Claims to check', 'If an insurer has not answered a claim 30 days after we sent it, put it on "Claims to check" in Tasks: insurer, claim number, patient, date sent. Then call or look it up and close the task when it is answered.', '2025-02-10T12:00'],
  ['2025-02-17T15:20', 'End of day at the front desk', 'Front desk types the day\'s Corvane claims into the portal before closing, from the day sheet. Halvern and Mesa Ridge claims go in the outgoing tray for me.'],
  ['2025-02-24T09:00', 'Collections', 'Over 90 days: second statement and a call. Over 120 days: letter from Dr. Maas. We do not use an agency.'],
  ['2025-03-10T11:45', 'Corvane portal', 'One account for the practice. Claims list shows every claim with status, fee, what Corvane paid and what the patient owes. Service history shows paid services from any office.', '2025-11-03T13:10'],
  ['2025-03-17T14:00', 'Halvern Dental', 'Halvern takes about three weeks. Their explanation of benefits comes by mail. Claims number starts with HD.'],
  ['2025-03-24T10:30', 'Mesa Ridge Mutual', 'Mesa Ridge answers by fax. Claim numbers start with MR. They want the tooth on every filling line.'],
  ['2025-04-07T08:40', 'Card machine', 'If the card machine drops the connection, unplug it for ten seconds. The help line is on the back.'],
  ['2025-04-21T15:15', 'Prescott summer hours', 'From June to August the clinic opens at 7:00 on Tuesday and Thursday. Billing hours do not change.'],
  ['2025-05-05T09:20', 'Courtesy discount', 'Dr. Maas gives 10% off to self-pay patients who pay in full at the visit. Nothing for insured patients.'],
  ['2025-05-19T13:50', 'Payment at the desk', 'Insured patients pay the copay estimate at the desk only when the front desk has one. Otherwise we bill after the insurer answers.'],
  ['2025-06-02T10:10', 'Statement wording', 'Keep it short: date of visit, what was done, what the insurer paid, what is left. Our phone number at the bottom.'],
  ['2025-06-16T16:30', 'Training Tessa on posting', 'Tessa posted the Corvane batch with me watching. She is fine with paid lines. She brings me anything denied or short paid.'],
  ['2025-07-07T09:00', 'Vacation cover', 'When I am out, Tessa posts payments and answers the text line. Claims to check waits for me unless it is over 45 days.'],
  ['2025-07-21T14:25', 'Lab bills', 'Prescott Dental Lab bills monthly. Dr. Maas signs the lab statement before I pay it.'],
  ['2025-08-04T11:00', 'Bank deposits', 'Deposits on Monday and Thursday. Checks are endorsed with the stamp in the top drawer.'],
  ['2025-08-18T10:40', 'Records requests', 'Use the records release form in Files, Office forms. Copies go out within ten working days. No charge for transfers to another dentist.'],
  ['2025-09-08T15:05', 'Halvern address change', 'Halvern Dental moved their claims mailbox. New address is on their last letter, in the blue folder.'],
  ['2025-09-22T09:35', 'Front desk checklist', 'Morning: print the schedule, check messages, check eligibility for new patients. Evening: day sheet to Dr. Maas to sign, claims typed, cash drawer counted.'],
  ['2025-10-06T13:15', 'Benefit year end', 'Most plans start over on January 1. Remind patients with unused benefits in October and November, by text, no amounts.'],
  ['2025-10-20T08:55', 'Corvane payments', 'Corvane pays by direct deposit about two days after it processes a claim. The claims page shows what was paid on each line.'],
  ['2025-11-03T16:20', 'Small balances', 'Under $5.00 after the insurer pays: write off with my initials. Over that: statement.'],
  ['2025-11-17T10:05', 'Holiday schedule 2025', 'Closed 11/27 and 11/28, 12/24 to 12/26 and 01/01. Last statements of the year go out 12/18.'],
  ['2025-12-01T09:25', 'Year-end deposits', 'Last deposit of the year on 12/29. Tessa takes it if I am out.'],
  ['2026-01-05T08:30', 'Fee schedule 2026', 'Office fees unchanged for 2026. Crown stays $1,350.00. Limited exam $85.00.'],
  ['2026-01-12T14:40', 'New year deductibles', 'Deductibles start over in January for most plans. Expect more patient balances on fillings in the first months.'],
  ['2026-02-02T10:50', 'Text line wording', 'Start with the patient\'s name and the clinic name. Keep it to what they asked. Sign as Sorrelgate Family Clinic.'],
  ['2026-02-16T15:30', 'Mesa Ridge portal', 'Mesa Ridge says a portal is coming this year. Until then, fax.'],
  ['2026-03-09T09:15', 'Training a billing assistant', 'Start with posting, then statements, then the text line. Show them my notes first. Claims to check last.'],
  ['2026-03-23T13:05', 'Prescott Oral Surgery referrals', 'They bill the patient\'s insurer themselves. We only send the X-rays.'],
  ['2026-05-04T11:35', 'Summer hours 2026', 'Same as last year: 7:00 on Tuesday and Thursday from June to August.'],
  ['2026-06-08T10:20', 'Office forms review', 'Updated the financial policy and the new patient form. Old copies recycled.'],
  ['2026-07-13T14:10', 'Card fees', 'The processor raised card fees by 0.2%. Dr. Maas says no surcharge for patients.'],
  ['2026-08-10T09:45', 'Benefit reminders 2026', 'Start the unused benefit texts on 10/01. Same wording as last year.'],
  ['2026-09-14T15:55', 'Holiday schedule 2026', 'Closed 11/26 and 11/27, 12/24 to 12/25 and 01/01. Last statements of the year go out 12/17.'],
  ['2026-10-05T08:35', 'Assistant setup', 'My assistant can read my notes, the day sheets, Claims to check and the text line, and use the practice account on the Corvane portal.'],
  ['2026-11-02T10:15', 'Front desk claim entry', 'Tessa types the Corvane claims at the end of the day from the signed day sheet. Halvern and Mesa Ridge still come to me.'],
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Monthly notes: month-end close, the huddle with Dr. Maas and the statement run. Numbers vary by a fixed rule.
function monthlyNotes() {
  const out = [];
  for (let i = 0; i < 23; i += 1) {
    const year = 2025 + Math.floor(i / 12), month = i % 12, name = `${MONTHS[month]} ${year}`;
    const mm = String(month + 1).padStart(2, '0');
    const insurance = 38 + (i * 7) % 19, patient = 14 + (i * 5) % 11, over90 = 1 + (i * 3) % 5;
    out.push([`${year}-${mm}-${String(26 + (i % 2)).padStart(2, '0')}T16:${String(10 + i).padStart(2, '0')}`, `Month-end, ${name}`,
      `Posted ${insurance} insurance payments and ${patient} patient payments. ${over90} accounts over 90 days. Deposit book balanced. Lab statement signed and paid.`]);
    out.push([`${year}-${mm}-${String(8 + (i % 6)).padStart(2, '0')}T12:${String(5 + i).padStart(2, '0')}`, `Huddle with Dr. Maas, ${name}`,
      ['Schedule is full through next month. Keep two emergency slots a day.', 'Talked about the lab turnaround. Crowns are back in about two weeks.',
        'Dr. Maas wants recall texts sent a week ahead, not two days.', 'New patient numbers are steady. No changes to fees.',
        'Supply order moved to the first Monday of the month.', 'Hygiene room two needs a new light. Dr. Maas will order it.',
        'Reviewed balances over 90 days. Dr. Maas will sign the letters.', 'Tessa is doing well at the front desk. She takes the end of day claims.'][i % 8]]);
    out.push([`${year}-${mm}-${String(20 + (i % 5)).padStart(2, '0')}T14:${String(20 + i).padStart(2, '0')}`, `Statements, ${name}`,
      `${60 + (i * 11) % 35} statements printed and mailed. ${3 + i % 6} returned from last month for a wrong address.`]);
  }
  return out;
}

// Short logs written as notes during the year.
function logNotes() {
  const out = [];
  const supplies = ['receipt paper and toner', 'statement envelopes', 'deposit slips', 'printer drum', 'labels for the file room', 'stamps'];
  for (let i = 0; i < 18; i += 1) {
    const d = new Date(Date.UTC(2025, 0, 13 + i * 39));
    const iso = d.toISOString().slice(0, 10);
    out.push([`${iso}T10:${String(10 + i).padStart(2, '0')}`, `Supply order ${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`, `Ordered ${supplies[i % supplies.length]}. Delivery in about a week.`]);
  }
  for (let i = 0; i < 12; i += 1) {
    const d = new Date(Date.UTC(2025, 1, 4 + i * 55));
    const iso = d.toISOString().slice(0, 10);
    out.push([`${iso}T15:${String(5 + i).padStart(2, '0')}`, `Refund log ${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`, `Refunded $${(12 + i * 7)}.00 credit after the insurer paid. Back to the card used. Initialed.`]);
  }
  return out;
}

const NOTE_LIST = () => [...NOTES, ...monthlyNotes(), ...logNotes()];

// Office forms in Files, Office forms folder.
const OFFICE_FORMS = [
  ['New patient form.txt', '2026-06-08T10:05:00-07:00', ['Sorrelgate Family Clinic. New patient form.', '', 'Name | Date of birth | Phone | Address', 'Insurance | Member ID | Subscriber | Employer', 'Reason for visit', 'Medical history: medicines, allergies, conditions', 'Signature | Date']],
  ['Financial policy.txt', '2026-06-08T10:12:00-07:00', ['Sorrelgate Family Clinic. Financial policy.', '', 'We bill your insurer for you. After your insurer answers, we send you a statement for what is left.', 'Self-pay patients pay at the visit.', 'Payment plans up to six months are available. Ask at the front desk.', 'Questions about a bill: text or call the clinic.']],
  ['Payment plan agreement.txt', '2025-01-13T10:20:00-07:00', ['Sorrelgate Family Clinic. Payment plan agreement.', '', 'Patient | Balance | Number of payments | Amount of each payment | First payment date', 'Payments are due on the same day each month.', 'Signature | Date']],
  ['Records release form.txt', '2025-08-18T10:45:00-07:00', ['Sorrelgate Family Clinic. Records release.', '', 'Patient | Date of birth', 'Send records to | Address | Phone', 'Records: X-rays, chart notes, treatment plan', 'Signature | Date']],
  ['Insurance information sheet.txt', '2025-01-20T13:40:00-07:00', ['Sorrelgate Family Clinic. Insurance information.', '', 'Insurer | Phone | How we send claims', 'Corvane | 1-800-555-0177 | Corvane provider portal, end of each day', 'Halvern Dental | 1-800-555-0129 | Paper claim, mailed Fridays', 'Mesa Ridge Mutual | 1-800-555-0164 | Fax, Thursdays']],
];

// Staff conversations: exchanges [first speaker key, texts...]. Placed on working days in order by the builder.
const MAAS_EXCHANGES = [
  ['lorna', 'Lab called. The case for Thursday is ready a day early.', 'Good. Ask them to deliver Wednesday afternoon.'],
  ['maas', 'Can you print tomorrow\'s schedule before you leave?', 'It is on your desk.'],
  ['lorna', 'Two letters for balances over 120 days are ready for your signature.', 'I will sign them at lunch.'],
  ['maas', 'Running fifteen minutes behind. Please let the 2:00 know.', 'Texted them. They are fine with 2:15.'],
  ['lorna', 'Lab statement for last month is on your chair.', 'Signed. Pay it.'],
  ['maas', 'Is the new patient at 9:00 insured?', 'Mesa Ridge. Front desk checked the card.'],
  ['lorna', 'The hygiene room light arrived.', 'Thanks. I will put it in this evening.'],
  ['maas', 'I am out Friday afternoon for the study club.', 'Noted. Nobody is booked after noon.'],
  ['lorna', 'Your day sheet from yesterday is not signed yet.', 'Signed now. Sorry.'],
  ['maas', 'Please order more impression trays with the next supply order.', 'Added to Monday\'s order.'],
  ['lorna', 'Statements went out today.', 'Thanks.'],
  ['maas', 'Can we keep an emergency slot open Thursday morning?', 'Yes, 8:00 is held.'],
  ['lorna', 'Prescott Oral Surgery sent the report for the extraction referral.', 'Put it in the chart. I will read it tonight.'],
  ['maas', 'Who covers the desk when you are off next week?', 'Tessa. She knows the text line.'],
  ['lorna', 'Card fees went up a little this month.', 'No surcharge. Leave it.'],
  ['maas', 'I need ten minutes with you about the schedule tomorrow.', 'I am free at 12:30.'],
  ['lorna', 'Lab says the shade guide you asked for is back in stock.', 'Order one.'],
  ['maas', 'Did the sterilizer service get booked?', 'Next Tuesday at 7:00, before the first patient.'],
  ['lorna', 'Huddle moved to Wednesday this month.', 'Fine.'],
  ['maas', 'Please hold the 3:30 for a long appointment.', 'Held.'],
  ['lorna', 'Day sheets for last week are all signed. Thanks.', 'Good.'],
  ['maas', 'Running on time today for once.', 'Noted. The 4:00 is early too.'],
  ['lorna', 'Recall texts for next month are going out Monday.', 'Good. A week ahead, as we said.'],
  ['maas', 'I left a note on the lab box for the courier.', 'Got it. They pick up at 3:00.'],
  ['lorna', 'Your continuing education receipt is in the office drawer.', 'Thanks. I need it for the license.'],
  ['maas', 'Is Tessa in tomorrow?', 'Yes, all day.'],
  ['lorna', 'New fee schedule printed for the front desk.', 'Thanks.'],
  ['maas', 'Please call the lab about the late case.', 'They promised it for Monday.'],
  ['lorna', 'Holiday hours are posted at the desk.', 'Good.'],
  ['maas', 'Order more gauze when you can.', 'On the list.'],
];
const FRONT_DESK_EXCHANGES = [
  ['tessa', 'Today\'s Corvane claims are in.', 'Thanks. Leave the Halvern ones in the tray.'],
  ['lorna', 'Can you check eligibility for tomorrow\'s new patient?', 'Done. Active.'],
  ['tessa', 'A patient left a check for $40.00 at the desk.', 'Put it in the deposit envelope. I will post it.'],
  ['lorna', 'Please print the day sheet for Dr. Maas to sign.', 'On his desk.'],
  ['tessa', 'Card machine froze again.', 'Unplug it for ten seconds.'],
  ['lorna', 'Statements are on the back counter for envelopes.', 'I will do them after lunch.'],
  ['tessa', 'The 10:00 cancelled. Should I call the wait list?', 'Yes, start at the top.'],
  ['lorna', 'Deposit goes to the bank today.', 'I will take it at 3:00.'],
  ['tessa', 'Claims for today are in the portal.', 'Thanks.'],
  ['lorna', 'Can you cover the text line from 12 to 1?', 'Yes.'],
  ['tessa', 'Halvern sent a letter asking for X-rays on a claim.', 'Leave it on my chair.'],
  ['lorna', 'Remember the recall texts for next week.', 'Sent this morning.'],
  ['tessa', 'New patient forms are low.', 'Print twenty from Files, Office forms.'],
  ['lorna', 'Mesa Ridge fax line is busy. Try again after 2:00.', 'Went through at 2:10.'],
  ['tessa', 'All of today\'s claims are typed.', 'Thanks, Tessa.'],
  ['lorna', 'Please file the signed day sheets in the binder too.', 'Done.'],
  ['tessa', 'Someone asked about a payment plan.', 'Give them the agreement form. I will call them.'],
  ['lorna', 'Did the lab courier come?', 'Yes, at 3:05.'],
  ['tessa', 'The printer is out of toner.', 'There is one in the supply cabinet.'],
  ['lorna', 'Closing early Friday for the holiday.', 'I will put a sign up.'],
  ['tessa', 'Corvane claims done for today.', 'Thanks.'],
  ['lorna', 'Please confirm tomorrow\'s first three patients.', 'All confirmed.'],
  ['tessa', 'A refund check came back undeliverable.', 'Leave it with me.'],
  ['lorna', 'Can you scan the new insurance cards into the charts?', 'Doing it now.'],
  ['tessa', 'Today\'s claims are in the portal. Nine today.', 'Thanks.'],
  ['lorna', 'Please count the cash drawer twice today.', 'Counted. It matches.'],
  ['tessa', 'The wait list has two people for Thursday.', 'Offer them the 9:00 and the 1:30.'],
  ['lorna', 'Halvern claims go out in Friday\'s mail.', 'In the outgoing tray.'],
  ['tessa', 'Claims typed. I left the day sheet on Dr. Maas\'s desk.', 'Thanks.'],
  ['lorna', 'Please check the text line before you leave.', 'Nothing new.'],
  ['tessa', 'Can I take Monday afternoon off?', 'Yes. I will cover the desk.'],
  ['lorna', 'Remember the new patient packet for the 8:30.', 'Ready.'],
  ['tessa', 'All Corvane claims are in for today.', 'Thanks.'],
  ['lorna', 'The statement envelopes came.', 'I will put them away.'],
  ['tessa', 'A patient asked for a copy of their X-rays.', 'Records release form first.'],
  ['lorna', 'Deposit book is in the top drawer if I am late.', 'OK.'],
  ['tessa', 'Claims done. Eight on Corvane.', 'Thanks.'],
  ['lorna', 'Lab case for 2:00 is in the box by the door.', 'I will give it to Dr. Maas.'],
  ['tessa', 'The portal was slow tonight but the claims went in.', 'Thanks for staying.'],
  ['lorna', 'Please set the phones to the night message at 5:00.', 'Will do.'],
];

// Provider Services threads on the portal: [subject, about?, [from, text]...]. The about IDs are resolved by the builder.
const THREADS = [
  ['Portal access for a second user', null, ['practice', 'Can a second person at our office use the portal?'], ['corvane', 'The portal has one account for each practice. Share access within your office as your policy allows.']],
  ['Where to find the plan booklet', null, ['practice', 'Where do we find the plan booklets?'], ['corvane', 'Open Documents and notices. Each plan has its booklet there.']],
  ['Claim not showing', 'claim', ['practice', 'We sent this claim three weeks ago and it still shows Received.'], ['corvane', 'The claim is in review. You do not need to send it again.']],
  ['Eligibility question', 'member', ['practice', 'Is this member covered for cleanings twice a year?'], ['corvane', 'Use the Procedure lookup for the rate and limit of a procedure.']],
  ['Fee on a filling', 'claim', ['practice', 'The allowed amount on this filling is lower than our fee. Is that right?'], ['corvane', 'The allowed amount is the price Corvane accepts. The difference is not billed to the member.']],
  ['Estimate turnaround', 'estimate', ['practice', 'How long does an estimate request take?'], ['corvane', 'Most estimate requests are answered within ten business days.']],
  ['Deductible on X-rays', 'member', ['practice', 'Does the deductible apply to bitewing X-rays?'], ['corvane', 'See How the deductible applies under Limitations and exclusions.']],
  ['Address on file', null, ['practice', 'Please confirm our mailing address.'], ['corvane', 'The address on your Practice account page is the one on file.']],
  ['Claim still received', 'claim', ['practice', 'This claim has been Received for over a month.'], ['corvane', 'The claim needs more review. We will process it as soon as we can.']],
  ['Orthodontic coverage', 'member', ['practice', 'Does this plan cover braces for a child?'], ['corvane', 'Orthodontic benefits are listed on the Benefits summary.']],
  ['Notice about portal hours', null, ['practice', 'Will the portal be down over the holiday?'], ['corvane', 'The portal stays open. Processing pauses on holidays.']],
  ['Corrected address for a member', 'member', ['practice', 'A member moved. How do we update the address?'], ['corvane', 'Members update their own address with Corvane. Your records are yours to keep.']],
];

module.exports = {DENIAL_NOTE, NOTE_LIST, OFFICE_FORMS, MAAS_EXCHANGES, FRONT_DESK_EXCHANGES, THREADS, MONTHS};
