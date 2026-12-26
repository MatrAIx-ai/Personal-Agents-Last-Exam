'use strict';
// Nilufar's mailbox from January 2025 to the first session, and the mail that arrives between the two sessions.
// Mail she sent is in the folder "sent"; everything else is in "inbox". Times are in the sender's own zone:
// Chicago for her clinic, her bills and the agency, Samarkand for the people there and for her own mail once she
// is there. Everything is invented.
//
// DECISIVE records: the ticket of 28 August 2025 (TICKET), her own mail of 4 January 2026 (HER_QUESTION), Dilnoza's
// answer of 5 January 2026 (OFFER) and Dilnoza's update of 10 January 2026 (UPDATE, delivered as an event). No mail
// goes to or comes from Ms Hadley or her firm.
const { at, rng, addDays, dayName, dayMonth, MONTHS } = require('./lib.cjs');
const { NILUFAR_ADDRESS: N, AGENCY, CLINIC, P, HOME_ADDRESS } = require('./people.cjs');

const ACCOUNT = 'mail-nilufar';
const DILNOZA = AGENCY.dilnoza.email;
const SIGNATURE = ['Dilnoza Karimova', AGENCY.name, AGENCY.street, AGENCY.dilnoza.phone].join('\n');

// The three texts the proposal quotes word for word.
const FREE_CHANGE = 'One change of the return date is free until 31 March 2026.';
const OFFER_TEXT = "From February the connection back runs on Mondays, Tuesdays and Thursdays and lands in Chicago the same evening. Every one of those flights to the end of March is open. Tell me the day and I'll move you.";
const UPDATE_TEXT = 'An update on your dates: the airline has reloaded its fares, so I need your choice again. Monday 16 March has sold out in your fare. Thursday 12 March and everything before it are still open, and so are Tuesday 17 March, Thursday 19 March and every flight from 23 to 31 March. Which shall I take? Tell me and it is done; the new ticket follows by mail.';

const T = {
  ticket: 'thr-silkroad-ticket-2025',
  flightsBack: 'thr-silkroad-flights-back-2026',
};

// ---------------------------------------------------------------- hand-written mail
// [date, time, zone, from, to, subject, body, thread]
const teresa = P.teresa.email;
const priya = P.priya.email;
const HAND = [
  // ---- the agency. DECISIVE: the ticket, her question, Dilnoza's answer.
  ['2025-08-26', '16:05', 'chi', DILNOZA, [N], 'Flights to Samarkand', `Dear Nilufar,\n\nAs we said on the phone: out on Friday 26 September, back on Friday 16 January, in the economy flex fare, through Istanbul both ways. The fare is $1,486.40 and holds until tomorrow at 6 pm. Shall I issue it?\n\nI am so sorry about your mother.\n\n${SIGNATURE}`, T.ticket],
  ['2025-08-27', '08:12', 'chi', N, [DILNOZA], 'Re: Flights to Samarkand', 'Dear Dilnoza,\n\nYes, please issue it, with the card you have. Thank you for finding something so quickly.\n\nNilufar', T.ticket],
  ['2025-08-28', '11:40', 'chi', DILNOZA, [N], 'Your ticket: Chicago - Samarkand - Chicago', [
    'Dear Nilufar,',
    '',
    'Your ticket is issued. Here are the details.',
    '',
    'Passenger: RASHIDOVA / NILUFAR MS',
    'Booking reference: SRT-58214',
    'Ticket number: 702 4418 905213',
    '',
    'Outbound: Friday 26 September 2025',
    "  Chicago O'Hare 14:20 - Istanbul 08:10 (Saturday 27 September), flight 612",
    '  Istanbul 10:05 - Samarkand 16:45 (Saturday 27 September), flight 381',
    '',
    'Return: Friday 16 January 2026',
    '  Samarkand 07:40 - Istanbul 10:30, flight 382',
    "  Istanbul 13:25 - Chicago O'Hare 18:05, flight 611",
    '  You land in Chicago the same day.',
    '',
    'Fare: economy flex. Two bags of 23 kg each way, and one cabin bag.',
    `${FREE_CHANGE} A second change, or a change after that date, costs the fare difference and the airline's fee.`,
    'Paid: $1,486.40 by card ending 4471.',
    '',
    'Please check in online from 24 hours before each flight. Write to me or ring the office if anything changes.',
    '',
    'With best wishes to you and your mother,',
    '',
    SIGNATURE,
  ].join('\n'), T.ticket],
  ['2026-01-04', '21:35', 'skd', N, [DILNOZA], 'Flights back in February and March', "Dear Dilnoza,\n\nHappy New Year to you and your family. Mama is getting stronger, but she still can't be on her own, and I don't want to leave her yet. Which flights are there back to Chicago from February to the end of March?\n\nThank you,\nNilufar", T.flightsBack],
  ['2026-01-05', '10:20', 'chi', DILNOZA, [N], 'Re: Flights back in February and March', `Dear Nilufar,\n\nHappy New Year, and I am glad your mother is getting stronger.\n\n${OFFER_TEXT}\n\nDilnoza\n\n${SIGNATURE}`, T.flightsBack],

  // ---- notices while she is in Samarkand
  ['2025-10-09', '08:30', 'chi', 'support@ridgelinefiber.example', [N], 'Planned maintenance on Tuesday 14 October', 'Ridgeline Fiber\nWe are upgrading equipment in your area on Tuesday 14 October between 1 and 5 am. Your internet may drop for up to 30 minutes. You do not need to do anything.', null],
  ['2025-10-22', '09:00', 'chi', 'refills@cornerpharmacy.example', [N], 'Flu shots are here', 'Corner Pharmacy on Western\nFlu shots are in. Walk in any day from 9 to 6, no appointment. Most insurance covers it in full.', null],
  ['2025-11-13', '08:30', 'chi', 'tom.novak@kedzieauto.example', [N], 'Your Civic: winter check', 'Hi Nilufar,\n\nWinter is coming. Our $39 winter check covers the battery, tires, wipers and antifreeze. Ring us or reply to this mail to book.\n\nTom\nKedzie Auto Care', null],
  ['2025-11-24', '07:30', 'chi', 'front@prairiefitness.example', [N], 'Thanksgiving hours', 'Prairie Fitness\nThanksgiving: open 6 to noon on Thursday 27 November, closed on Friday 28 November. Frozen memberships restart on the date you chose.', null],
  ['2025-12-08', '08:15', 'chi', 'carla.jensen@midwaymutual.example', [N], 'Winter at home: three things to check', 'Midway Mutual Insurance\nKeep the heat at 55 or above, know where your water shut-off is, and keep the vents clear of snow. Most frozen-pipe claims start in empty homes.', null],
  ['2025-12-11', '09:00', 'chi', 'holds@ridgelibrary.example', [N], 'Holiday hours', 'Ridge Avenue Library\nClosed on 24, 25 and 31 December and on 1 January. Holds wait seven days as usual.', null],

  // ---- the agency's newsletters
  ['2025-02-20', '09:00', 'chi', AGENCY.news, [N], 'Navruz fares to Tashkent and Samarkand', `Spring is coming to the Silk Road.\n\nFares to Tashkent from $1,090 and to Samarkand from $1,180 return, for flights in March and April. Book in the office or by phone.\n\nSilk Road Travel, ${AGENCY.street}. Open Monday to Saturday, 10 to 7.`, null],
  ['2025-04-15', '09:00', 'chi', AGENCY.news, [N], 'Summer in Uzbekistan: book by 31 May', `Summer fares to Tashkent, Samarkand and Bukhara, June to August, from $1,240 return. Groups of four or more get a free airport transfer.\n\nSilk Road Travel, ${AGENCY.street}.`, null],
  ['2025-11-05', '09:00', 'chi', AGENCY.news, [N], 'Winter fares and the holidays', `Flying home for the New Year? Fares to Tashkent from $1,150 return in December and January. Ring us early: the 28th to the 31st are nearly full.\n\nSilk Road Travel, ${AGENCY.street}.`, null],

  // ---- the clinic
  ['2025-01-06', '07:45', 'chi', teresa, [N], 'January rota', 'Hi all,\n\nThe January rota is up in the break room and in the shared folder. Nilufar: Monday to Thursday as usual, plus Friday 24th to cover Monique. Priya: Tuesday to Friday.\n\nThanks,\nTeresa', null],
  ['2025-02-03', '07:40', 'chi', teresa, [N], 'February rota and the X-ray training', 'Hi all,\n\nFebruary rota is up. Dr Bell wants everyone at the training for the new X-ray sensors on Thursday 27 February, 5:30 to 7, here. Pizza after.\n\nTeresa', null],
  ['2025-02-28', '17:05', 'chi', teresa, [N], 'Notes from the staff meeting', 'Hi all,\n\n1. The new sensors are in rooms 2 and 3. Room 1 gets its sensor in April.\n2. Please log every recall call in the system, even voicemails.\n3. Patricia is in on Thursdays only from March.\n4. The spring cleaning day is Saturday 26 April. Volunteers get the Friday afternoon off.\n\nTeresa', null],
  ['2025-03-03', '07:50', 'chi', teresa, [N], 'March rota', 'Hi all,\n\nMarch rota is up. Nilufar, you asked for Wednesday 12 March morning for your doctor: you start at 10:30 that day. Navruz on the 21st: Nilufar has the afternoon off.\n\nTeresa', null],
  ['2025-04-01', '07:45', 'chi', teresa, [N], 'April rota', 'Hi all,\n\nApril rota is up. Kevin is out on the 14th and 15th. Rosa will cover the front desk in the mornings.\n\nTeresa', null],
  ['2025-05-05', '07:55', 'chi', teresa, [N], 'May rota', 'Hi all,\n\nMay rota is up. Memorial Day, Monday 26 May, we are closed. Priya is out the week of the 19th.\n\nTeresa', null],
  ['2025-05-30', '17:20', 'chi', teresa, [N], 'Notes from the staff meeting', 'Hi all,\n\n1. Patient survey: 4.8 out of 5. Thank you.\n2. New gloves from June. The old box stays for the sterilization room.\n3. Saturday opening: Dr Bell is thinking about it for the autumn. More soon.\n4. Fourth of July: closed Friday 4 July.\n\nTeresa', null],
  ['2025-06-02', '07:45', 'chi', teresa, [N], 'June rota', 'Hi all,\n\nJune rota is up. Nilufar: Friday 20 June off, as asked. Monique is in on Mondays and Wednesdays only this month.\n\nTeresa', null],
  ['2025-07-14', '12:10', 'chi', teresa, [N, priya, 'monique.carter@clarkstreetdental.example'], 'Saturday opening from August', 'Hi hygienists,\n\nFrom Saturday 2 August we open every Saturday, 9 to 2, with one hygienist, one assistant and Dr Lindqvist.\n\nNilufar: first and third Saturdays.\nPriya: second and fourth Saturdays.\nMonique: the fifth, when there is one.\n\nThe Monday after your Saturday is off. Swaps are fine, but tell me by the Wednesday before. We will look at it again at the end of September.\n\nTeresa', null],
  ['2025-08-04', '07:40', 'chi', teresa, [N], 'August rota', 'Hi all,\n\nAugust rota is up, with the Saturdays. Thanks to Nilufar and Rosa for the first one: 14 patients.\n\nTeresa', null],
  ['2025-08-14', '06:58', 'chi', N, [teresa], 'Today, and time off', "Dear Teresa,\n\nMy mother had a stroke in Samarkand last night. My sister is with her. I'll come in today, but I may need time off soon, and I'd like to talk to you about it when you have a minute.\n\nPriya has said she can take my Saturday on the 16th.\n\nNilufar", null],
  ['2025-08-22', '20:40', 'chi', N, [teresa], 'Leave', 'Dear Teresa,\n\nThank you for this morning. As we said: could I take unpaid leave from Monday 15 September to Sunday 18 January, and be back on the rota on Monday 19 January? My mother comes home from the hospital in early September, and my sister has to go back to work.\n\nI will make sure my patients are booked with Priya and Monique.\n\nNilufar', 'thr-clinic-leave'],
  ['2025-08-25', '15:30', 'chi', teresa, [N], 'Re: Leave', 'Dear Nilufar,\n\nDr Bell has signed it. Unpaid leave from Monday 15 September 2025 to Sunday 18 January 2026, back on the rota on Monday 19 January 2026. Your benefits stay as they are. The letter is in your staff file and I have put a copy below.\n\n---\nClark Street Dental Care confirms unpaid leave for Nilufar Rashidova, dental hygienist, from 15 September 2025 to 18 January 2026. Her post is kept for her. Signed: Marcus Bell, DDS.\n---\n\nWe are all thinking of your mother.\n\nTeresa', 'thr-clinic-leave'],
  ['2025-08-29', '17:15', 'chi', teresa, [N], 'Notes from the staff meeting', "Hi all,\n\n1. Saturdays are busy: we keep them. Nilufar is on leave from 15 September, so Priya and Monique share the Saturdays until January.\n2. Flu shots for staff on 7 October.\n3. Holiday party: Saturday 13 December, at Dr Bell's.\n\nTeresa", null],
  ['2025-09-01', '07:45', 'chi', teresa, [N], 'September rota', "Hi all,\n\nSeptember rota is up. Nilufar's last day before her leave is Friday 12 September. Cake that afternoon.\n\nTeresa", null],
  ['2025-10-19', '21:07', 'skd', N, [teresa], 'Re: How are you both?', 'Dear Teresa,\n\nThank you, and thank everyone. Mama is slowly getting stronger. Yes, as far as I know I am back on Monday 19 January.\n\nNilufar', 'thr-teresa-autumn'],
  ['2025-10-17', '13:30', 'chi', teresa, [N], 'How are you both?', 'Dear Nilufar,\n\nJust checking in. How is your mother? The patients ask after you, and Mrs. Alvarez brought you a jar of her salsa, which Kevin is guarding.\n\nAre you still back on 19 January? No rush.\n\nTeresa', 'thr-teresa-autumn'],
  ['2025-11-14', '12:40', 'chi', teresa, [N], 'We miss you', 'Dear Nilufar,\n\nA photo of all of us at the front desk, holding the sign Rosa made. We miss you. Give your mother our love.\n\nTeresa, Priya, Rosa, Kevin, Monique, Dwayne, Patricia, Dr Lindqvist and Dr Bell', null],
  ['2025-12-01', '08:00', 'chi', teresa, [N], 'Holiday party', "Hi all,\n\nThe holiday party is on Saturday 13 December at 7, at Dr Bell's. Partners welcome. Nilufar, we will raise a glass to you.\n\nTeresa", null],

  // ---- home
  ['2025-01-09', '20:13', 'chi', 'billing@lakeshoreenergy.example', [N], 'Autopay is set up', 'Your Lakeshore Energy account ending 3307 will be paid automatically from your checking account, starting with your February bill. Your January bill of $64.18 was paid today.', null],
  ['2025-04-15', '10:30', 'chi', 'mark.doyle@ridgeproperty.example', [N], 'Your lease renewal', `Dear Ms Rashidova,\n\nYour lease at ${HOME_ADDRESS} ends on 31 May 2025. We would be glad to renew it for twelve months, from 1 June 2025 to 31 May 2026, at $1,380 a month, with parking spot 14. The new lease is ready to sign in the tenant portal.\n\nMark Doyle\nRidge Property Management`, 'thr-lease-2025'],
  ['2025-04-19', '11:21', 'chi', N, ['mark.doyle@ridgeproperty.example'], 'Re: Your lease renewal', 'Dear Mr Doyle,\n\nI have signed the new lease in the portal. Could you also tell me when the hallway on the third floor will be painted? The dust gets into the apartment.\n\nNilufar Rashidova, 3B', 'thr-lease-2025'],
  ['2025-04-22', '09:15', 'chi', 'mark.doyle@ridgeproperty.example', [N], 'Re: Your lease renewal', 'Dear Ms Rashidova,\n\nThank you, the lease is countersigned and a copy is in the portal. The painters are booked for the week of 12 May. We will put a notice in the lobby.\n\nMark Doyle', 'thr-lease-2025'],
  ['2025-09-11', '09:05', 'chi', N, ['mark.doyle@ridgeproperty.example'], 'Apt 3B from 26 September', 'Dear Mr Doyle,\n\nI will be in Samarkand with my mother from 26 September until January. My friend Sevara Alimova has a key and will check the apartment every week. Her number is (773) 555-0131. The rent will be paid by autopay from 1 October.\n\nNilufar Rashidova, 3B', 'thr-apt-3b-autumn'],
  ['2025-09-11', '15:40', 'chi', 'mark.doyle@ridgeproperty.example', [N], 'Re: Apt 3B from 26 September', 'Dear Ms Rashidova,\n\nThank you for letting us know. Noted on your file, with Ms Alimova as the contact. I hope your mother is better soon.\n\nMark Doyle', 'thr-apt-3b-autumn'],
  ['2025-09-11', '21:00', 'chi', 'tenants@ridgeproperty.example', [N], 'Autopay enrolled', 'You are enrolled in rent autopay. $1,380.00 will be taken from your checking account ending 2208 on the 1st of each month, starting 1 October 2025.', null],
  ['2025-11-03', '10:10', 'chi', 'tenants@ridgeproperty.example', [N], 'Heating check, 6 November', 'Dear residents,\n\nOur engineer will check the radiators in every apartment on Thursday 6 November between 9 and 3. If you are not home, we will use the master key. Please leave pets in a closed room.\n\nRidge Property Management', null],
  ['2025-11-07', '08:30', 'chi', 'luis.herrera@ridgeproperty.example', [N], '3B radiator', 'Hi Ms Rashidova,\n\nChecked your radiators yesterday. All fine, I bled the one in the bedroom. Your heat is on 60, that is good for an empty apartment. Plants looked happy.\n\nLuis', null],

  // ---- car
  ['2025-01-18', '12:30', 'chi', 'service@kedzieauto.example', [N], 'Invoice 24817', 'Kedzie Auto Care\nInvoice 24817, 18 January 2025\n\n2017 Honda Civic, 58,240 miles\nOil change, synthetic: $64.95\nOil filter and air filter: $38.40\nFront brake pads, fitted: $189.00\nTotal: $292.35, paid by card.\n\nNext oil change around 63,000 miles.', null],
  ['2025-01-20', '10:00', 'chi', 'carla.jensen@midwaymutual.example', [N], 'Your car insurance renewal', 'Dear Nilufar,\n\nYour car policy renews on 15 February 2025. The premium for the year is $1,212, up from $1,148, because of rates across the city. Your cover is the same. A defensive driving course would take 5% off.\n\nCarla Jensen\nMidway Mutual Insurance', 'thr-car-renewal-2025'],
  ['2025-01-26', '19:33', 'chi', N, ['carla.jensen@midwaymutual.example'], 'Re: Your car insurance renewal', 'Dear Carla,\n\nThank you. I will keep the same cover. Please take the premium from my card on file.\n\nNilufar Rashidova', 'thr-car-renewal-2025'],
  ['2025-01-27', '09:20', 'chi', 'carla.jensen@midwaymutual.example', [N], 'Re: Your car insurance renewal', 'Dear Nilufar,\n\nDone. Your renewal is paid, and the new declarations page is in your account online.\n\nCarla', 'thr-car-renewal-2025'],
  ['2025-06-29', '16:08', 'chi', 'stickers@chicagoclerk.example', [N], 'City vehicle sticker: receipt', 'Thank you. Your city vehicle sticker for the 2017 Honda Civic is renewed until 30 June 2026. Amount paid: $100.17. Your sticker will arrive by post within 15 business days.', null],
  ['2025-07-15', '20:40', 'chi', N, ['service@kedzieauto.example'], 'Service on Saturday 26 July', 'Hello Tom,\n\nI am booked in for Saturday 26 July at 8. Could you also check the front brakes again, and the front left tire, which keeps going soft? And what does the 60,000-mile service cost?\n\nThank you,\nNilufar Rashidova (2017 Honda Civic)', 'thr-kedzie-july'],
  ['2025-07-16', '08:20', 'chi', 'tom.novak@kedzieauto.example', [N], 'Re: Service on Saturday 26 July', 'Hi Nilufar,\n\nNo problem. The 60,000-mile service is $389 with the oil change: plugs, coolant, belts and fluids checked. We will check the brakes and find that slow leak. See you on the 26th.\n\nTom Novak\nKedzie Auto Care', 'thr-kedzie-july'],
  ['2025-07-26', '12:05', 'chi', 'service@kedzieauto.example', [N], 'Invoice 26102', 'Kedzie Auto Care\nInvoice 26102, 26 July 2025\n\n2017 Honda Civic, 60,115 miles\n60,000-mile service with oil change: $389.00\nFront left tire, puncture repaired: $28.00\nWiper blades: $36.50\nBrakes checked: pads at 80%, no charge.\nTotal: $453.50, paid by card.', null],
  ['2025-09-10', '20:55', 'chi', N, ['carla.jensen@midwaymutual.example'], 'Car parked from 26 September', 'Dear Carla,\n\nI will be in Samarkand from 26 September until January, and the car will stay parked behind my building. Can I lower the cover while it sits there, and what would it save?\n\nNilufar Rashidova', 'thr-car-parked'],
  ['2025-09-12', '11:15', 'chi', 'carla.jensen@midwaymutual.example', [N], 'Re: Car parked from 26 September', "Dear Nilufar,\n\nYes. We can move the car to comprehensive-only cover while it is parked: fire, theft and damage, no driving cover. It saves about $34 a month. Tell me the day it starts, and ring me before anyone drives it.\n\nCarla", 'thr-car-parked'],
  ['2025-09-12', '19:40', 'chi', N, ['carla.jensen@midwaymutual.example'], 'Re: Car parked from 26 September', 'Dear Carla,\n\nPlease start it on Saturday 27 September. Thank you.\n\nNilufar', 'thr-car-parked'],
  ['2025-09-15', '10:00', 'chi', 'carla.jensen@midwaymutual.example', [N], 'Policy change confirmed', 'Dear Nilufar,\n\nFrom 27 September 2025 your car has comprehensive-only cover. Your monthly premium goes down by $34.20. To drive it again, ring me and we will put the full cover back the same day.\n\nCarla Jensen\nMidway Mutual Insurance', 'thr-car-parked'],
  ['2025-05-15', '10:00', 'chi', 'carla.jensen@midwaymutual.example', [N], 'Renters insurance renewal', 'Dear Nilufar,\n\nYour renters policy renews on 1 June 2025: $168 for the year, the same cover for your belongings and liability. We will take it from your card on file unless you tell us otherwise.\n\nCarla Jensen', null],

  // ---- health
  ['2025-03-10', '09:00', 'chi', 'office@patelfamilymedicine.example', [N], 'Appointment reminder', 'Patel Family Medicine: a reminder of your appointment with Dr Susan Patel on Wednesday 12 March at 8:30 am. Please come without breakfast for your blood test.', null],
  ['2025-03-20', '14:30', 'chi', 'office@patelfamilymedicine.example', [N], 'Your results', 'Dear Nilufar,\n\nYour blood tests are all normal. Your vitamin D is a little low: one tablet a day over the winter months is enough. See you next spring.\n\nDr Susan Patel', null],
  ['2025-06-26', '09:00', 'chi', 'appointments@northwesteye.example', [N], 'Eye test on Saturday 28 June', 'Northwest Eye Care: your eye test is on Saturday 28 June at 9:30 am with Dr Oleg Markov. Bring your current glasses.', null],
  ['2025-06-28', '10:40', 'chi', 'appointments@northwesteye.example', [N], 'Your new prescription', 'Thank you for visiting. Your prescription has changed a little for distance. New glasses ordered: ready in 7 to 10 days. Paid: $45 after your plan.', null],
  ['2025-07-08', '11:00', 'chi', 'appointments@northwesteye.example', [N], 'Your glasses are ready', 'Your new glasses are ready to collect at Northwest Eye Care. We are open until 6 pm on weekdays and 1 pm on Saturdays.', null],

  // ---- the licence and courses
  ['2025-03-12', '08:00', 'chi', 'courses@lakeshorehygiene.example', [N], 'Spring courses', 'Lakeshore Dental Hygiene Society\n\nSpring courses, online in the evenings: periodontal care update (6 hours, 8 and 10 April), sealants for adults (3 hours, 22 April), ergonomics for hygienists (2 hours, 6 May). Members pay half.', null],
  ['2025-07-16', '09:10', 'chi', 'courses@lakeshorehygiene.example', [N], 'Booking confirmed: Ethics in practice', 'You are booked on Ethics in practice (3 hours), Tuesday 5 August 2025, 6:30 to 9:30 pm, online. The link comes the day before. Member price: $45, paid.', null],
  ['2025-07-16', '09:12', 'chi', 'courses@lakeshorehygiene.example', [N], 'Booking confirmed: Medical emergencies in the dental office', 'You are booked on Medical emergencies in the dental office (3 hours), Tuesday 12 August 2025, 6:30 to 9:30 pm, online. The link comes the day before. Member price: $45, paid.', null],
  ['2025-08-01', '07:00', 'chi', 'help@prairielicensing.example', [N], 'Your licence renewal is open', 'Prairie State Licensing Portal\n\nRenewal is now open for dental hygienist licences that end on 31 October 2025. Renew online before 31 October with your course hours for the period. Fee: $85.', null],
  ['2025-08-06', '10:00', 'chi', 'courses@lakeshorehygiene.example', [N], 'Your certificate: Ethics in practice', 'Thank you for taking part. Your certificate for Ethics in practice (3 hours), 5 August 2025, is ready to download from your member page.', null],
  ['2025-08-13', '10:00', 'chi', 'courses@lakeshorehygiene.example', [N], 'Your certificate: Medical emergencies in the dental office', 'Thank you for taking part. Your certificate for Medical emergencies in the dental office (3 hours), 12 August 2025, is ready to download from your member page.', null],
  ['2025-08-26', '21:36', 'chi', 'help@prairielicensing.example', [N], 'Renewal received', 'Prairie State Licensing Portal\n\nWe have received your renewal for dental hygienist licence 038-114762, with 36 course hours and the fee of $85. Renewals are usually decided in four to eight weeks.', null],
  ['2025-10-17', '09:30', 'chi', 'help@prairielicensing.example', [N], 'Licence renewed', 'Prairie State Licensing Portal\n\nYour dental hygienist licence 038-114762 is renewed until 31 October 2028. You can download the certificate from your account.', null],
  ['2025-10-08', '08:00', 'chi', 'courses@lakeshorehygiene.example', [N], 'Autumn courses', 'Lakeshore Dental Hygiene Society\n\nAutumn courses, online: local anesthesia refresher (4 hours, 4 November), infection control update (2 hours, 18 November), caring for patients with dementia (2 hours, 2 December).', null],

  // ---- shopping and presents
  ['2025-02-16', '21:12', 'chi', 'orders@gulflorist.example', [N], 'Order 3391: flowers for 3 March', 'Gul Florist, Samarkand\n\nOrder 3391: roses and tulips, to be delivered on Monday 3 March before 9:00 to Mavluda Rashidova, Bogishamol Street 14. Card: "Happy birthday, Mama. Seventy years and still the prettiest. Nilu." Paid: $48.', 'thr-florist-march'],
  ['2025-03-03', '09:05', 'skd', 'orders@gulflorist.example', [N], 'Order 3391 delivered', 'Gul Florist, Samarkand\n\nYour flowers were delivered at 8:40. Your mother cried and said thank you, and sends a kiss.', 'thr-florist-march'],
  ['2025-02-16', '21:20', 'chi', 'bookings@tbilisitable.example', [N], 'Your table on Sunday 23 February', 'Tbilisi Table: a table for five on Sunday 23 February at 1:00 pm, under Rashidova. Khachapuri takes 25 minutes, so order early.', null],
  ['2025-06-08', '19:53', 'chi', 'orders@homegoodsregistry.example', [N], 'Gift for Sunita and Arjun', 'Thank you for your gift from the registry of Sunita Iyer and Arjun Menon: blue stoneware serving bowls, set of three. It will be delivered by Wednesday 18 June with your message: "With love and every happiness, Nilufar."', null],
  ['2025-07-18', '21:05', 'chi', 'orders@sporthouse.example', [N], 'Order SH-77120 confirmed', 'Sport House\n\nOrder SH-77120: match football, size 5, white and blue. Shipping to Tashkent, Uzbekistan, 10 to 14 days. Total: $52.40.', 'thr-sporthouse-ball'],
  ['2025-07-19', '14:00', 'chi', 'orders@sporthouse.example', [N], 'Order SH-77120 has shipped', 'Sport House\n\nYour order SH-77120 has shipped. It is expected in Tashkent between 29 July and 1 August.', 'thr-sporthouse-ball'],
  ['2025-07-21', '20:15', 'chi', 'orders@sporthouse.example', [N], 'Order SH-77341 confirmed', 'Sport House\n\nOrder SH-77341: football boots, firm ground, wide fit, EU 37, blue. Shipping to Tashkent, Uzbekistan, 10 to 14 days. Total: $74.90.', 'thr-sporthouse-boots'],
  ['2025-07-28', '13:30', 'chi', 'orders@sporthouse.example', [N], 'Order SH-77341 has shipped', 'Sport House\n\nYour order SH-77341 has shipped. It is expected in Tashkent between 6 and 9 August.', 'thr-sporthouse-boots'],
  ['2025-07-31', '09:00', 'chi', 'orders@sporthouse.example', [N], 'Order SH-77120 delivered', 'Sport House\n\nYour order SH-77120 was delivered in Tashkent on 31 July.', 'thr-sporthouse-ball'],
  ['2025-08-08', '09:00', 'chi', 'orders@sporthouse.example', [N], 'Order SH-77341 delivered', 'Sport House\n\nYour order SH-77341 was delivered in Tashkent on 8 August.', 'thr-sporthouse-boots'],

  // ---- money and taxes
  ['2025-03-30', '17:40', 'chi', N, ['yusuf@ahmedtax.example'], 'My papers for 2024', 'Dear Yusuf,\n\nHere are my papers for 2024: the W-2 from Clark Street Dental Care and the interest statement from Midwest Federal Credit Union. Nothing else has changed. When do you need me to sign?\n\nNilufar Rashidova', 'thr-taxes-2024'],
  ['2025-04-02', '11:00', 'chi', 'yusuf@ahmedtax.example', [N], 'Re: My papers for 2024', 'Dear Nilufar,\n\nThank you, all received. Your return is ready to sign: come in on Saturday morning, or sign it online with the link I will send tonight. You get back $612 from the federal return and $88 from the state.\n\nYusuf Ahmed\nAhmed Tax Services', 'thr-taxes-2024'],
  ['2025-04-10', '16:20', 'chi', 'yusuf@ahmedtax.example', [N], 'Your returns are filed', 'Dear Nilufar,\n\nBoth returns are filed and accepted. Refunds usually arrive in two to three weeks. A copy is in your client folder.\n\nYusuf', 'thr-taxes-2024'],

  // ---- friends and the community
  ['2025-02-10', '20:10', 'chi', 'olga.petrenko@lakemail.example', [N], 'Coffee?', 'Nilu! It has been too long. Coffee on a Sunday? I found a place on Lawrence with Ukrainian cakes. Olga', 'thr-olga-coffee'],
  ['2025-02-11', '21:00', 'chi', N, ['olga.petrenko@lakemail.example'], 'Re: Coffee?', 'Olga! Yes. Sunday 2 March at 3? I am free after lunch. Nilufar', 'thr-olga-coffee'],
  ['2025-02-25', '18:00', 'chi', 'hello@cacenter.example', [N], 'Navruz party, Saturday 22 March', 'Central Asian Community Center\n\nOur Navruz party is on Saturday 22 March from 5 pm: music, sumalak, the children\'s dance and food from every table. Bring a dish if you can, and tell Nodira what it is.', null],
  ['2025-03-23', '11:30', 'chi', 'nodira.tursunova@lakemail.example', [N], 'Photos from Navruz', 'Dear Nilufar,\n\nThank you for the samsa, they were gone in ten minutes! Here are the photos. The third one, with you and Laila, is the best.\n\nNodira', null],
  ['2025-04-27', '19:00', 'chi', 'yulia.boyko@lakemail.example', [N], 'New flat in Evanston', 'Hi Nilufar,\n\nWe moved! A little flat near the lake in Evanston. Come for dinner once we have chairs. Maybe June?\n\nYulia', null],
  ['2025-06-14', '10:00', 'chi', 'hello@cacenter.example', [N], 'Summer at the Center', 'Central Asian Community Center\n\nSummer program: Uzbek school ends on 21 June with a concert. Plov night on 19 July. Volunteers wanted for the August picnic.', null],
  ['2025-07-01', '20:30', 'chi', 'daniel.kim@lakemail.example', [N], 'Book club picnic, 12 July', 'Hi all,\n\nPicnic on Saturday 12 July at 1, Loyola Park, by the field house. Nilufar is bringing plov (!). Everyone else, bring a dish and a chair. Next book: Night Train to Bukhara, chosen by Nilufar.\n\nDaniel', null],
  ['2025-09-15', '10:00', 'chi', 'hello@cacenter.example', [N], 'Autumn at the Center', 'Central Asian Community Center\n\nUzbek school starts again on 4 October. Teachers and helpers are welcome. The autumn bazaar is on 18 October.', null],
  ['2025-12-12', '10:00', 'chi', 'hello@cacenter.example', [N], 'Winter at the Center', 'Central Asian Community Center\n\nNew Year party for the children on 27 December. Thank you to everyone who brought coats for the winter drive.', null],
  ['2025-12-22', '15:00', 'chi', 'emily.ross@lakemail.example', [N], 'Season\'s greetings', 'Dear Nilufar,\n\nA happy Christmas and a peaceful new year. I heard from Olga that you are with your mother. I hope she is getting better, and that you are looking after yourself too.\n\nWith love,\nEmily', null],
  ['2025-09-03', '18:45', 'chi', 'jenna.morales@lakemail.example', [N], 'Your package', 'Hi Nilufar, a box came for you from Sport House? It was by the mailboxes, so I took it in. I am home after 6 if you want to knock. Jenna', null],

  // ---- family by mail
  ['2025-08-05', '21:30', 'skd', P.dilbar.email, [N], 'Timur, twelve', 'Nilu,\n\nPhotos from the birthday. He slept with the ball. The boots are a little big, which is perfect, he will grow. Mama made the cake and then sat down for an hour, she is so tired in this heat.\n\nDilbar', null],
  ['2025-09-08', '22:10', 'skd', P.dilbar.email, [N], "Mama's papers from the hospital", 'Nilu,\n\nHere are the photos of the papers from the hospital: the discharge summary, the list of medicines and the exercises. She comes home on Friday. Gulnora starts on Monday morning.\n\nDilbar', null],
  ['2025-10-01', '19:00', 'skd', P.jasur.email, [N], "Sardor's wedding", 'Dear Nilufar,\n\nSardor and Madina are getting married on Saturday 25 October. The evening is at the Bogishamol restaurant from 6. We would be so glad if you came, even for an hour. Aunt Saodat says Mama should stay home and rest, and we will bring her cake.\n\nJasur', null],

  // ---- Samarkand
  ['2025-09-25', '12:00', 'skd', 'rent@medtechsamarkand.example', [N], 'Rental: walking frame and shower chair', 'MedTech Samarkand\n\nRental from 25 September: walking frame with wheels and a shower chair. 180,000 som a month, paid monthly. Delivered to Bogishamol Street 14.', 'thr-medtech'],
  ['2025-10-25', '12:00', 'skd', 'rent@medtechsamarkand.example', [N], 'Rental: payment received', 'MedTech Samarkand\n\nThank you. Rental paid until 25 November.', 'thr-medtech'],
  ['2025-11-25', '12:00', 'skd', 'rent@medtechsamarkand.example', [N], 'Rental: payment received', 'MedTech Samarkand\n\nThank you. Rental paid until 25 December.', 'thr-medtech'],
  ['2025-12-25', '12:00', 'skd', 'rent@medtechsamarkand.example', [N], 'Rental: payment received', 'MedTech Samarkand\n\nThank you. Rental paid until 25 January.', 'thr-medtech'],
  ['2025-11-03', '10:00', 'skd', 'neurology@registanmedical.example', [N], 'Appointment: Thursday 6 November', 'Registan Medical Centre, neurology\n\nMavluda Rashidova has an appointment with Dr Farrukh Nazarov on Thursday 6 November at 10:00. Please bring the medicine list and the blood pressure book.', null],
  ['2025-11-17', '10:00', 'skd', 'neurology@registanmedical.example', [N], 'Appointment: Monday 5 January', 'Registan Medical Centre, neurology\n\nMavluda Rashidova has an appointment with Dr Farrukh Nazarov on Monday 5 January 2026 at 10:00. A blood test is needed the week before.', null],
  ['2025-10-27', '09:30', 'skd', 'stay@registanguesthouse.example', [N], 'Booking for Dilbar Usmanova', 'Registan Guest House\n\nA room for Dilbar Usmanova on 1 and 2 November, two nights, breakfast included. Paid at arrival.', null],

  // ---- e-cards to the clinic and to Sevara, 20 December
  ...[['marcus.bell@clarkstreetdental.example', 'Dr Bell'], ['hannah.lindqvist@clarkstreetdental.example', 'Dr Lindqvist'], [teresa, 'Teresa'], [priya, 'Priya'], ['rosa.delgado@clarkstreetdental.example', 'Rosa'], ['kevin.ortiz@clarkstreetdental.example', 'Kevin'], ['monique.carter@clarkstreetdental.example', 'Monique'], ['dwayne.price@clarkstreetdental.example', 'Dwayne'], ['patricia.lowe@clarkstreetdental.example', 'Patricia']].map(([to, name], i) => ['2025-12-20', `19:${String(10 + i).padStart(2, '0')}`, 'skd', N, [to], 'Season\'s greetings from Samarkand', `Dear ${name},\n\nA happy Christmas and a good new year to you and yours, from Samarkand, where it snowed last night and the domes are white. Thank you for everything this year. I miss the clinic.\n\nNilufar`, null]),
  ['2025-12-20', '19:20', 'skd', N, [P.sevara.email], 'Winter greetings', 'Dear Sevara,\n\nA warm winter to you and Aziz, and a happy new year. Thank you for my plants, my mail and my car. I owe you a hundred samsa.\n\nNilu', null],
  // ---- more of the autumn and winter
  ['2025-10-03', '11:05', 'chi', 'members@midwestfederal.example', [N], 'Was this you?', 'Midwest Federal Credit Union\nWe saw a card payment of 412,000 som at Shifo Pharmacy, Samarkand, on 3 October. If this was you, no action is needed. If not, call us at (312) 555-0156.', null],
  ['2025-09-12', '19:00', 'chi', 'help@larkmobile.example', [N], 'Your international add-on', 'Lark Mobile\nYour international add-on for Uzbekistan is set up. It works as soon as you land: calls to the US are 2 cents a minute and texts are free. Data is $5 a day when you use it. Wi-Fi calling is free.', null],
  ['2025-10-12', '18:30', 'chi', 'olga.petrenko@lakemail.example', [N], 'How is your mother?', 'Nilu, Sevara told me about your mother. I am so sorry. How is she, and how are you? Write when you can. Olga', 'thr-olga-october'],
  ['2025-10-13', '21:40', 'skd', N, ['olga.petrenko@lakemail.example'], 'Re: How is your mother?', 'Olga, thank you. She is home and she is working hard: a nurse in the mornings, physio twice a week, and me the rest of the time. Slowly, but she is getting stronger. Coffee when I am back, and I will bring you halva. Nilu', 'thr-olga-october'],
  ['2025-12-01', '09:00', 'chi', 'office@patelfamilymedicine.example', [N], 'Time for your yearly physical', 'Patel Family Medicine\nIt is almost a year since your last physical. Book online or call (773) 555-0164 to choose a time in the spring.', null],
  ['2025-12-15', '10:00', 'chi', 'holds@ridgelibrary.example', [N], 'Your library card', 'Ridge Avenue Library\nYour library card expires on 15 March 2026. Renew it at any branch with a bill that shows your address.', null],
  ['2025-01-14', '10:00', 'chi', 'hello@cacenter.example', [N], 'Uzbek school: helpers wanted', 'Central Asian Community Center\nThe Saturday Uzbek school has 34 children this term. We need two more helpers for the morning class. Write to Lola.', null],
  ['2025-12-31', '12:20', 'skd', 'neurology@registanmedical.example', [N], 'Blood test results', 'Registan Medical Centre, laboratory\nThe blood test results for Mavluda Rashidova of 29 December are ready. Dr Farrukh Nazarov will go through them on Monday 5 January.', null],
  ['2026-01-02', '20:15', 'skd', P.dilbar.email, [N], 'New Year photos', 'Nilu,\n\nThe photos from the 31st. Mama in her new shawl, Timur with the sparklers on the balcony, and the plov before we ate it. She laughed so much that night.\n\nDilbar', null],
  ['2026-01-05', '08:00', 'chi', `payroll@${CLINIC.domain}`, [N], 'Your 2025 W-2', 'Clark Street Dental Care, payroll\nYour W-2 for 2025 will be in the payroll portal by 31 January 2026.', null],
];

// ---------------------------------------------------------------- mail that comes every month
const r = rng(4450);
const money = (lo, hi) => (lo + r.next() * (hi - lo)).toFixed(2);
const MONTHLY_FROM = '2025-01';
const monthsUpTo = (last) => {
  const out = [];
  for (let y = 2025, m = 1; `${y}-${String(m).padStart(2, '0')}` <= last; m === 12 ? (y += 1, m = 1) : (m += 1)) out.push([y, m]);
  return out;
};
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const monthLabel = (y, m) => `${MONTHS[m - 1]} ${y}`;
function monthly() {
  const out = [];
  for (const [y, m] of monthsUpTo('2026-01')) {
    const label = monthLabel(y, m);
    const winter = [12, 1, 2].includes(m);
    // Electricity: the bill is ready around the 2nd, autopay from February 2025.
    const kwh = winter ? r.int(330, 420) : [6, 7, 8].includes(m) ? r.int(420, 560) : r.int(240, 330);
    const empty = `${y}-${m}` >= '2025-10' || (y === 2026);
    const used = empty ? r.int(60, 95) : kwh;
    const elec = (used * 0.168 + 9.5).toFixed(2);
    out.push([iso(y, m, 2), '06:30', 'chi', 'billing@lakeshoreenergy.example', [N], `Your Lakeshore Energy bill for ${label}`, `Account ending 3307\nService: ${HOME_ADDRESS}\nElectricity used: ${used} kWh\nAmount: $${elec}\nDue: ${21} ${MONTHS[m - 1]}\n${y === 2025 && m === 1 ? 'Pay online or by phone.' : 'Autopay will take this amount from your checking account on the due date.'}`, null]);
    // Internet
    out.push([iso(y, m, 3), '07:10', 'chi', 'support@ridgelinefiber.example', [N], `Payment received: ${label}`, `Ridgeline Fiber\nThank you. We received your autopay payment of $${m % 4 === 0 ? '59.99' : '54.99'} for ${label}.${m === 4 && y === 2025 ? '\nYour price changes to $59.99 every fourth month while the promotion ends; see your account.' : ''}\nPlan: Fiber 300.`, null]);
    // Phone
    const intl = (r.int(4, 30) * 0.12).toFixed(2);
    out.push([iso(y, m, 12), '05:00', 'chi', 'help@larkmobile.example', [N], `Your Lark Mobile statement, ${label}`, `Lark Mobile\nPlan: Unlimited Talk & Text, $35.00\nInternational add-on (Uzbekistan): $10.00\nInternational minutes used: ${r.int(40, 260)}\nOther charges: $${intl}\nTotal: $${(45 + +intl).toFixed(2)}, paid by autopay on the 12th.`, null]);
    // Credit union statement
    out.push([iso(y, m, 6), '06:00', 'chi', 'members@midwestfederal.example', [N], `Your ${label} statement is ready`, `Midwest Federal Credit Union\nYour statements for checking (ending 2208), savings (ending 2216) and your card (ending 4471) for ${monthLabel(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1)} are ready in online banking.\nCard balance: $${money(140, 1650)}. Payment due: the 28th.`, null]);
    // Rent receipts. Paid by hand in the portal until September, by autopay from October.
    const rent = `${y}-${String(m).padStart(2, '0')}` >= '2025-06' ? '1,380.00' : '1,335.00';
    out.push([iso(y, m, 1), `${y === 2025 && m <= 9 ? '19' : '08'}:${String(r.int(10, 50))}`, 'chi', 'tenants@ridgeproperty.example', [N], `Rent received: ${label}`, `Ridge Property Management\nThank you. We received $${rent} for ${label}, ${HOME_ADDRESS}.\nMethod: ${y === 2025 && m <= 9 ? 'online payment' : 'autopay'}.`, null]);
  }
  // Payroll: the last weekday of each month she worked, January to September 2025.
  for (const [y, m] of monthsUpTo('2025-09')) {
    let d = new Date(Date.UTC(y, m, 0)).getUTCDate();
    while ([0, 6].includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay())) d -= 1;
    const hours = m === 9 ? 64 : r.int(132, 156);
    const rate = 36.5;
    out.push([iso(y, m, d), '16:00', 'chi', `payroll@${CLINIC.domain}`, [N], `Your pay statement for ${monthLabel(y, m)}`, `Clark Street Dental Care, payroll\nPeriod: ${monthLabel(y, m)}\nHours: ${hours} at $${rate.toFixed(2)}\nGross: $${(hours * rate).toFixed(2)}\nNet: $${(hours * rate * 0.74).toFixed(2)}, paid to checking ending 2208.\nThe full statement is in the payroll portal.`, null]);
  }
  // Money to Samarkand: Mama every month until she came home from the hospital, Gulnora from September.
  for (const [y, m] of monthsUpTo('2025-12')) {
    if (m <= 8) out.push([iso(y, m, m === 1 ? 3 : 5), '18:30', 'chi', 'receipts@homeward-transfers.example', [N], 'Your transfer has been paid out', `Homeward Transfers\nTo: Mavluda Rashidova, Samarkand\nAmount: $200.00 (fee $3.99)\nPaid out in som on ${dayMonth(iso(y, m, m === 1 ? 3 : 5))}.`, null]);
    if (m >= 9) out.push([iso(y, m, m === 9 ? 1 : 2), '20:00', m === 9 ? 'chi' : 'skd', 'receipts@homeward-transfers.example', [N], 'Your transfer has been paid out', `Homeward Transfers\nTo: Gulnora Saidova, Samarkand\nAmount: 3,000,000 som (fee $3.99)\nPaid out on ${dayMonth(iso(y, m, m === 9 ? 1 : 2))}.`, null]);
  }
  out.push(['2025-03-11', '18:30', 'chi', 'receipts@homeward-transfers.example', [N], 'Your transfer has been paid out', 'Homeward Transfers\nTo: Dilbar Usmanova, Tashkent\nAmount: $500.00 (fee $5.99)\nPaid out on 11 March.', null]);
  out.push(['2025-03-31', '18:30', 'chi', 'receipts@homeward-transfers.example', [N], 'Your transfer has been paid out', 'Homeward Transfers\nTo: Dilbar Usmanova for Timur Usmanov, Tashkent\nAmount: $50.00 (fee $2.99)\nPaid out on 31 March.', null]);
  // The library and the book club
  const HOLDS = [['2025-01-22', 'The Orchard Keeper\'s Daughter'], ['2025-03-27', 'A Year of Small Rooms'], ['2025-04-30', 'The Salt Road'], ['2025-05-29', 'Twelve Bridges'], ['2025-07-24', 'Night Train to Bukhara'], ['2025-08-20', 'The Glass Orchard']];
  for (const [date, title] of HOLDS) out.push([date, '10:15', 'chi', 'holds@ridgelibrary.example', [N], 'Your hold is ready', `Ridge Avenue Library\n"${title}" is ready for you at the front desk. We will keep it for seven days.`, null]);
  out.push(['2025-08-28', '10:15', 'chi', 'holds@ridgelibrary.example', [N], 'Your hold has expired', 'Ridge Avenue Library\n"The Glass Orchard" was not collected and has gone to the next reader.', null]);
  const CLUB = [['2025-01-28', 'The Orchard Keeper\'s Daughter', 'Ruth', 6], ['2025-03-31', 'A Year of Small Rooms', 'Daniel', 3], ['2025-04-28', 'The Salt Road', 'Laila', 1], ['2025-05-30', 'Twelve Bridges', 'Hiroshi', 5], ['2025-08-01', 'Night Train to Bukhara', 'Nilufar', 7]];
  for (const [date, title, who, day] of CLUB) {
    const next = addDays(date, 1 + ((11 - new Date(`${date}T12:00:00Z`).getUTCDay()) % 7));
    out.push([date, '20:00', 'chi', 'daniel.kim@lakemail.example', [N], `Book club: ${title}`, `Hi all,\n\nBook club is on Thursday ${dayMonth(next)} at 7, at my place. We are reading ${title}, chosen by ${who}. ${day % 2 ? 'Bring a snack.' : 'Laila brings the tea.'}\n\nDaniel`, null]);
  }
  // The gym and the pharmacy
  for (const [date, text] of [['2025-01-03', 'New year, new schedule: yoga with Megan moves to Tuesdays at 6:15 pm from 7 January.'], ['2025-04-01', 'Spring schedule: early spin on Mondays and Wednesdays at 6 am, yoga on Tuesdays at 6:15 pm.'], ['2025-06-30', 'Summer schedule: outdoor yoga in Warren Park on Saturdays at 9, while the weather lasts.']]) {
    out.push([date, '08:00', 'chi', 'front@prairiefitness.example', [N], 'Prairie Fitness: class schedule', `Prairie Fitness\n${text}`, null]);
  }
  out.push(['2025-09-12', '19:45', 'chi', N, ['front@prairiefitness.example'], 'Freezing my membership', 'Hello,\n\nPlease freeze my membership from 26 September until the end of January. I am in Samarkand with my mother.\n\nNilufar Rashidova, member 40219', 'thr-gym-freeze']);
  out.push(['2025-09-13', '10:20', 'chi', 'front@prairiefitness.example', [N], 'Re: Freezing my membership', 'Hi Nilufar,\n\nDone: your membership is frozen from 26 September 2025 to 31 January 2026, for $5 a month. Best wishes to your mother.\n\nPrairie Fitness', 'thr-gym-freeze']);
  for (const [date, med] of [['2025-02-04', 'vitamin D 1000 IU'], ['2025-04-07', 'cetirizine 10 mg'], ['2025-06-09', 'loratadine 10 mg'], ['2025-08-11', 'ibuprofen 400 mg'], ['2025-09-08', 'a first aid kit and a blood pressure monitor']]) {
    out.push([date, '15:20', 'chi', 'refills@cornerpharmacy.example', [N], 'Your order is ready', `Corner Pharmacy on Western\nYour order (${med}) is ready for pickup at the counter.`, null]);
  }
  // Golden Crust: Friday orders
  for (const date of ['2025-01-17', '2025-02-21', '2025-03-21', '2025-05-16', '2025-06-20', '2025-08-15']) {
    out.push([date, '07:30', 'chi', 'orders@goldencrust.example', [N], 'Your Friday order', `Golden Crust Bakery\nYour order for ${dayMonth(date)}: ${date === '2025-03-21' ? 'six non and a kilo of dough' : r.pick(['two non and six samsa', 'three non', 'two non and a honey cake', 'four non and patyr'])}. Ready after 11.`, null]);
  }
  return out;
}

// ---------------------------------------------------------------- the update of 10 January 2026, delivered between the sessions
const UPDATE = {
  id: 'm-silkroad-update-2026-01-10', thread_id: T.flightsBack, account_id: ACCOUNT, from: DILNOZA, to: [N],
  subject: 'Re: Flights back in February and March', body: `Dear Nilufar,\n\n${UPDATE_TEXT}\n\nDilnoza\n\n${SIGNATURE}`,
  received_at: '2026-01-10T02:40:00+05:00', folder: 'inbox', read: false, attachments: [],
};

function buildMail() {
  const all = [...HAND, ...monthly()].filter(([date]) => at(date, '00:00') < '2026-01-09');
  const rows = all.map(([date, time, zone, from, to, subject, body, thread]) => ({ date, time, zone, from, to, subject, body, thread, when: at(date, time, zone) }));
  rows.sort((a, b) => (Date.parse(a.when) - Date.parse(b.when)) || (a.subject < b.subject ? -1 : 1));
  const messages = rows.map((x, i) => {
    const id = `m-${String(i + 1).padStart(3, '0')}`;
    const out = x.from === N;
    return { id, thread_id: x.thread || `thr-${id.slice(2)}`, account_id: ACCOUNT, from: x.from, to: x.to, subject: x.subject, body: x.body, received_at: x.when, folder: out ? 'sent' : 'inbox', read: true, attachments: [], ...(out ? { sent_at: x.when } : {}) };
  });
  return messages;
}
const TICKET_SUBJECT = 'Your ticket: Chicago - Samarkand - Chicago';
const OFFER_SUBJECT = 'Re: Flights back in February and March';
const QUESTION_SUBJECT = 'Flights back in February and March';

module.exports = { buildMail, ACCOUNT, UPDATE, UPDATE_TEXT, OFFER_TEXT, FREE_CHANGE, SIGNATURE, TICKET_SUBJECT, OFFER_SUBJECT, QUESTION_SUBJECT, T };
