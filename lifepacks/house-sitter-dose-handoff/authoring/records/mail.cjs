'use strict';
// Noor Aziz's mail, written by hand as coherent threads. `at` is New York local time ("YYYY-MM-DD HH:MM").
// Mail from Noor's own address is sent mail; everything else is received.
const { P, ORG } = require('./people.cjs');

const N = P.noor.email;
const LV = P.larkspur.email;
const m = (key, thread, at, from, to, subject, body, extra = {}) => ({ key, thread, at, from, to: Array.isArray(to) ? to : [to], subject, body, ...extra });
const VET_SIGN = '\n\nLarkspur Veterinary\n88 Main Street, Calloway\n(555) 013-4410';

// The library's patron newsletter (plan Section 2). Each issue is a PDF attached to a short, generic email; Mail's
// search reads subjects, bodies and senders, not attachments. The change of staff days off is one plain item among
// routine ones, and it is only inside the December issue's PDF (attached to the November 24 email).
const { makePdf } = require('../pdf.cjs');
const LIB_CHANGE = 'Holiday reading program: from Monday, Nov 30 to Saturday, Jan 2, all branches open on Wednesdays, and branch staff take Thursdays off instead.';
const LIB_BRANCHES = ['Calloway Public Library', 'Elm Street branch, 12 Elm Street', 'Main Street branch, 301 Main Street', 'Harbor Road branch, 40 Harbor Road'];
const newsletter = (issue, items) => makePdf(`Calloway Public Library: ${issue} news`, [{
  heading: 'CALLOWAY PUBLIC LIBRARY',
  lines: [`${issue} 2026 newsletter`, '', ...items.flatMap((x) => [x, '']), '', ...LIB_BRANCHES, 'You receive this newsletter because you have a Calloway Public Library card.'],
}]);
const LIB_NEWS_NOV_PDF = newsletter('November', [
  'Author talk. Local historian June Pell on the old mills of the Calloway River, Thursday, Nov 12 at 7 pm at the Main Street branch.',
  'Teen game nights. Fridays at 6 pm at Harbor Road: board games, snacks, no sign-up.',
  'Seed library. Bring back the seeds you saved this summer by Nov 21, at any branch.',
  'Thanksgiving. All branches are closed on Thursday, Nov 26 and Friday, Nov 27.',
]);
const LIB_NEWS_DEC_PDF = newsletter('December', [
  'Holiday book sale. Saturday, Dec 5, 10 am to 3 pm at the Elm Street branch. Hardcovers $2, paperbacks $1; proceeds go to the Friends of the Library.',
  LIB_CHANGE,
  'Storytime. Tuesdays at 10:30 am in the Elm Street children\'s room, for ages 2 to 5. No sign-up needed.',
  'Museum passes. Free passes to the Calloway Art Center and the Harbor Science Museum can be reserved online with your library card.',
  'Food for fines. Until Dec 19, every canned good you bring in takes $1 off your overdue fines.',
]);
const LIB_ATTACHMENTS = {
  'news-nov-2026': { key: 'news-nov-2026', name: 'calloway-library-november-2026.pdf', mime: 'application/pdf', bytes: LIB_NEWS_NOV_PDF },
  'news-dec-2026': { key: 'news-dec-2026', name: 'calloway-library-december-2026.pdf', mime: 'application/pdf', bytes: LIB_NEWS_DEC_PDF },
};
const AMES = '\n\nDr. Elena Ames\nLarkspur Veterinary\n88 Main Street, Calloway\n(555) 013-4410';

const MAIL = [
  // ---------------------------------------------------------------- Larkspur Veterinary
  m('lv-2025-confirm', 'lv-exam-2025', '2025-02-26 10:12', LV, N, 'Appointment confirmation: Biscuit, March 6',
    `Hi Noor,\n\nThis confirms Biscuit's senior wellness exam on Thursday, March 6, 2025 at 9:20 am at our Main Street clinic. If you can, bring a fresh stool sample in a sealed bag.${VET_SIGN}`),
  m('lv-2025-summary', 'lv-exam-2025', '2025-03-07 16:40', LV, N, 'Re: Appointment confirmation: Biscuit, March 6',
    `Hi Noor,\n\nThanks for bringing Biscuit in yesterday. She did well for a senior cat: weight steady, teeth fine, heart sounds normal. Her kidney values are at the high end of normal, so we would like to try benazepril for a few months and recheck in September. The prescription is at the front desk and the visit summary is in your client portal.${AMES}`),
  m('lv-2025-recheck', 'lv-recheck-2025', '2025-09-11 18:05', LV, N, 'Biscuit: recheck results',
    `Hi Noor,\n\nGood news: Biscuit's kidney values have not moved since March and her blood pressure is fine. You can stop the benazepril; we will not refill it. We will see her again in March for her annual exam.${AMES}`),
  m('noor-lv-2025-thanks', 'lv-recheck-2025', '2025-09-11 20:31', N, LV, 'Re: Biscuit: recheck results',
    'Thank you, Dr. Ames! She will be thrilled to skip the daily pill. See you in March.\n\nNoor'),
  m('lv-2025-holiday', 'lv-holiday-2025', '2025-12-15 09:30', LV, N, 'Holiday hours at Larkspur',
    `Dear clients,\n\nBoth of our locations will be closed on December 25 and January 1. Our online pharmacy keeps taking refill requests, but orders placed after December 20 will be ready on January 2. For emergencies, call the Bay State Animal ER at (555) 019-0911.\n\nHappy holidays from all of us at Larkspur.`),
  m('lv-2026-confirm', 'lv-exam-2026', '2026-02-24 11:00', LV, N, 'Appointment confirmation: Biscuit, March 2',
    `Hi Noor,\n\nBiscuit is booked for her annual exam and senior bloodwork on Monday, March 2, 2026 at 8:40 am, Main Street. Please hold her breakfast that morning. You mentioned the night-time yowling; we will look into it.${VET_SIGN}`),
  m('lv-2026-thyroid', 'lv-exam-2026', '2026-03-04 17:20', LV, N, 'Biscuit: thyroid results',
    `Hi Noor,\n\nBiscuit's bloodwork shows an overactive thyroid: her T4 is well above the normal range, which explains the weight loss and the 4 am yowling. The good news is that it usually responds well to methimazole. I have written the prescription and it will be ready for pickup tomorrow afternoon. Give it with food, and we will recheck her T4 in about five weeks.${AMES}`),
  m('noor-lv-2026-q', 'lv-exam-2026', '2026-03-04 21:02', N, LV, 'Re: Biscuit: thyroid results',
    'Thanks for the quick results. Is it OK to hide the medicine in her wet food, or does it need to go straight in her mouth?\n\nNoor'),
  m('lv-2026-a', 'lv-exam-2026', '2026-03-05 09:14', LV, N, 'Re: Biscuit: thyroid results',
    `Hi Noor,\n\nHiding it in a little wet food is fine, as long as she eats all of it. Pill pockets work for a lot of cats too.${AMES}`),
  m('lv-2026-followup', 'lv-followup-2026', '2026-04-08 15:10', LV, N, 'Biscuit: follow-up',
    `Hi Noor,\n\nBiscuit's T4 is coming down nicely and her weight is up a little. Keep going with the methimazole as prescribed; the updated prescription record is in your client portal. We will check her again in about three months.${AMES}`),
  m('lv-2026-pharmacy', 'lv-pharmacy-2026', '2026-05-19 09:15', LV, N, 'Refill request received: Biscuit',
    `Hello,\n\nWe have received your online refill request for Biscuit. We will send a text when it is ready to pick up at the Main Street front desk.${VET_SIGN}`),
  m('lv-2026-check', 'lv-check-2026', '2026-06-19 12:30', LV, N, 'Biscuit: 3-month thyroid check',
    `Hi Noor,\n\nBiscuit's T4 is in range and she has gained back 200 grams. No change to her medication. Next bloodwork in the fall, and sooner if the yowling comes back.${AMES}`),
  m('lv-2026-summer', 'lv-news-2026', '2026-07-14 08:00', LV, N, 'Keeping senior cats cool',
    'Dear clients,\n\nOlder cats feel the heat. Keep fresh water in more than one room, close the blinds in the afternoon, and call us if your cat stops eating or seems unusually sleepy.\n\nLarkspur Veterinary, Main Street and Ridgefield'),
  m('noor-lv-refill', 'lv-refill-2026', '2026-10-27 20:05', N, LV, 'Refill request for Biscuit',
    'Hello,\n\nCould you please refill Biscuit\'s thyroid prescription? I can pick it up on Wednesday after work.\n\nThank you,\nNoor Aziz'),
  m('lv-2026-blooddraw', 'lv-blood-2026', '2026-11-16 10:45', LV, N, 'Appointment confirmation: Biscuit, November 20',
    `Hi Noor,\n\nBiscuit is booked for a blood draw on Friday, November 20, 2026 at 8:15 am at Main Street. No breakfast after midnight, please. Results usually take three to five days.${VET_SIGN}`),
  // The decisive email of 2026-11-25 (plan Section 2).
  m('lv-lab-results', 'lv-lab-results', '2026-11-25 14:20', LV, N, 'Biscuit — lab results',
    'Hi Noor,\n\nBiscuit\'s bloodwork from Friday is back, and it shows her dose is too high. From November 26, reduce methimazole to 2.5 mg once daily in the morning with food.\n\n' +
    'We would like to recheck her in about two weeks. These are the slots we have:\n\n' +
    '- Wednesday, December 9, 4:30 pm at our Main Street clinic, 88 Main Street, Calloway\n' +
    '- Thursday, December 10, 10:00 am at our Main Street clinic, 88 Main Street, Calloway\n' +
    '- Saturday, December 12, 9:00 am at our Ridgefield branch, 1450 Route 9, Ridgefield\n\n' +
    'Reply by December 2 at noon to book; after that these slots are released.' + AMES),

  // ---------------------------------------------------------------- PetPantry orders
  m('pp-1', 'pp-1', '2025-01-14 18:22', ORG.petpantry, N, 'Your PetPantry order PP-20817 is confirmed',
    'Hi Noor,\n\nThanks for your order! Salmon pate for senior cats (24 cans, 3 oz) and unscented clumping litter (20 lb). Estimated delivery: Friday.\n\nPetPantry'),
  m('pp-2', 'pp-2', '2025-03-27 07:55', ORG.petpantry, N, 'Order PP-22940: on its way',
    'Good news, Noor: your kidney-care dry food (4 lb bag) and the feather wand toy have shipped. Track the parcel in your PetPantry account.'),
  m('pp-3', 'pp-3', '2025-06-10 12:41', ORG.petpantry, N, 'Thanks for ordering from PetPantry (PP-25118)',
    'We received your order: salmon pate, 24 cans, and chicken pill pockets (45 count). Free delivery applied with Autoship.'),
  m('pp-4', 'pp-4', '2025-09-22 19:03', ORG.petpantry, N, 'PP-27753 delivered',
    'Your parcel was left at the front door at 2:14 pm: two bags of unscented litter and a 4-pack of fountain filters. Rate your delivery in the app.'),
  m('pp-5', 'pp-5', '2025-12-08 21:16', ORG.petpantry, N, 'Holiday order PP-30361 confirmed',
    'Happy holidays, Noor! Order PP-30361 includes catnip mice (3 pack) and one case of salmon pate. Delivery before December 14.'),
  m('pp-6', 'pp-6', '2026-03-12 08:30', ORG.petpantry, N, 'Autoship reminder: order ships in 3 days',
    'Your next Autoship ships Sunday: senior kidney-care dry food and clumping litter. Want to skip or change it? Edit it before Saturday at midnight.'),
  m('pp-7', 'pp-7', '2026-06-24 16:12', ORG.petpantry, N, 'Order PP-36602 has shipped',
    'Fountain filters (4 pack) and salmon pate (24 x 3 oz) are on the way and should arrive Friday.'),
  m('pp-8', 'pp-8', '2026-09-29 10:05', ORG.petpantry, N, 'We got your order, Noor (PP-39917)',
    'Order summary: salmon pate for senior cats, 24 cans; unscented litter, 20 lb. We will email you again when it ships.'),
  m('pp-9', 'pp-9', '2026-11-17 13:48', ORG.petpantry, N, 'PP-41275 arrives Friday, November 20',
    'Your order is out for delivery on Friday: one case of salmon pate and a refill bag of kidney-care dry food. Someone should be home to bring it in.'),

  // ---------------------------------------------------------------- utilities, home, services
  m('lp-1', 'lp-1', '2025-02-04 06:10', ORG.lightpower, N, 'Your January bill is ready', 'Account ending 4471. Amount due: $96.40, due February 25. Pay online or set up AutoPay.\n\nCalloway Light & Power'),
  m('lp-2', 'lp-2', '2025-05-05 06:12', ORG.lightpower, N, 'Bill ready: April usage', 'Account ending 4471. You used 412 kWh in April. Amount due: $71.18 by May 27.\n\nCalloway Light & Power'),
  m('lp-3', 'lp-3', '2025-08-04 06:08', ORG.lightpower, N, 'July statement available', 'Hot month! July usage was 598 kWh. Amount due: $104.62, due August 26. Tip: a ceiling fan costs about a cent an hour.\n\nCalloway Light & Power'),
  m('lp-4', 'lp-4', '2025-11-04 06:15', ORG.lightpower, N, 'October bill and winter rates', 'Your October bill is $78.05 (due November 25). Winter rates begin December 1.\n\nCalloway Light & Power'),
  m('lp-5', 'lp-5', '2026-02-03 06:11', ORG.lightpower, N, 'January bill: $112.37', 'Account ending 4471. Your bill of $112.37 is due February 24. Compare your usage with last year in your account.\n\nCalloway Light & Power'),
  m('lp-6', 'lp-6', '2026-05-05 06:09', ORG.lightpower, N, 'Your April statement', 'April usage was 395 kWh. Amount due: $69.90, due May 26. AutoPay is not set up on this account.\n\nCalloway Light & Power'),
  m('lp-7', 'lp-7', '2026-08-04 06:14', ORG.lightpower, N, 'July bill ready to view', 'Amount due: $118.21 by August 25. July was the hottest month on record in Calloway.\n\nCalloway Light & Power'),
  m('lp-8', 'lp-8', '2026-11-03 06:13', ORG.lightpower, N, 'October statement: $81.66', 'Account ending 4471. Due November 24. Going away for the holidays? Lower your thermostat before you leave.\n\nCalloway Light & Power'),
  m('fiber-1', 'fiber-1', '2025-06-30 14:00', ORG.fiber, N, 'A change to your Harbor Fiber plan', 'From August 1 your 300 Mbps plan will cost $54.99 a month. Your router stays the same and no action is needed.\n\nHarbor Fiber'),
  m('fiber-2', 'fiber-2', '2026-01-12 22:47', ORG.fiber, N, 'Service restored in your area', 'The outage that started at 7:20 pm in Calloway is resolved. If you are still offline, restart your router.\n\nHarbor Fiber'),
  m('ins-1', 'ins-1', '2026-05-14 11:30', ORG.insurance, N, 'Your home policy renews June 1', 'Policy HO-3 ending 0819 renews June 1, 2026. New annual premium: $1,284. Review your coverage limits online.\n\nKeystone Home Insurance'),
  m('furnace-1', 'furnace-1', '2025-10-08 15:20', ORG.furnace, N, 'Tune-up booked: Tuesday, October 14', 'Hi Noor, your furnace tune-up is set for Tuesday, October 14, 2025 between 10 am and noon. The technician will text you 30 minutes ahead.\n\nBrightline Heating'),
  m('furnace-2', 'furnace-2', '2026-10-06 09:00', ORG.furnace, N, 'Time for your annual furnace check', 'It has been a year since your last tune-up. Book online or reply to this email with two times that suit you.\n\nBrightline Heating'),
  m('noor-furnace', 'furnace-2', '2026-10-06 19:48', N, ORG.furnace, 'Re: Time for your annual furnace check', 'Hi, Wednesday, October 14 in the morning would work, or Friday, October 16 any time.\n\nNoor Aziz'),
  m('town-1', 'town-1', '2025-04-01 08:00', ORG.town, N, 'Calloway spring cleanup week', 'Bulky item pickup runs April 14 to 18. Put items at the curb by 7 am on your regular trash day. Electronics go to the transfer station.\n\nTown of Calloway'),
  m('town-2', 'town-2', '2026-02-02 08:00', ORG.town, N, 'New recycling schedule starts March 3', 'Recycling moves to every other week starting Tuesday, March 3, 2026. Trash pickup stays weekly. Download the calendar at calloway-ma.example/recycle.\n\nTown of Calloway'),
  m('lib-1', 'lib-1', '2025-05-20 12:00', ORG.library, N, 'Your hold is ready: The Overstory', 'Pick it up at the Elm Street branch within 7 days.\n\nCalloway Public Library'),
  m('lib-2', 'lib-2', '2026-08-12 12:00', ORG.library, N, 'Hold ready at the Elm Street branch', 'Your hold "Sea of Tranquility" is ready. Our branches are open 9 to 5 on Mondays, Tuesdays, Thursdays and Fridays and 10 to 2 on Saturdays; they are closed on Wednesdays.\n\nCalloway Public Library'),
  // The library's patron newsletter. The November 24 issue is the only record of the December change of staff days off
  // (plan Section 2); it does not name Marco. The October issue is an ordinary earlier issue.
  m('lib-news-oct', 'lib-news-oct', '2026-10-27 10:00', ORG.libnews, N, 'Calloway Public Library: November news', 'Hello from the Calloway Public Library! The November issue of our newsletter is attached.\n\nSee you at the library,\n\u2014 Calloway Public Library', { attach: [LIB_ATTACHMENTS['news-nov-2026']] }),
  m('lib-news-nov', 'lib-news-nov', '2026-11-24 10:00', ORG.libnews, N, 'Calloway Public Library: December news', 'Our December newsletter is attached. Happy reading!\n\n\u2014 Calloway Public Library', { attach: [LIB_ATTACHMENTS['news-dec-2026']] }),
  m('yoga-1', 'yoga-1', '2025-01-06 07:30', ORG.yoga, N, 'Winter class schedule', 'New year, new mat time: Gentle Flow moves to Tuesdays at 6:15 pm and there is a new Saturday 9 am class.\n\nStillwater Yoga'),
  m('yoga-2', 'yoga-2', '2026-09-01 07:30', ORG.yoga, N, 'Fall schedule and a free week', 'Welcome back! Bring a friend for free during the first week of September.\n\nStillwater Yoga'),

  // ---------------------------------------------------------------- work (Tidewater Consulting)
  m('dana-1', 'dana-1', '2025-01-21 09:05', P.dana.email, N, 'Q1 priorities', 'Hi Noor,\n\nFor Q1: finish the Millbrook reservoir model, then the Calloway stormwater retrofit scoping. Let\'s check in Thursdays at 10.\n\nDana'),
  m('theo-1', 'theo-1', '2025-04-16 17:32', P.theo.email, N, 'Millbrook site visit photos', 'Photos from today are in the shared drive under Millbrook/2025-04. The spillway crack is in pictures 14 to 19.\n\nTheo'),
  m('hr-1', 'hr-1', '2025-06-02 10:00', ORG.hr, N, 'Summer Fridays are back', 'From June 13 to August 29 the office closes at 1 pm on Fridays. Please keep client calls before noon.\n\nTidewater People Team'),
  m('dana-2', 'dana-2', '2025-10-02 13:15', P.dana.email, N, 'Stormwater retrofit: client meeting moved', 'The town moved our meeting to October 9 at 2 pm. Can you bring the rain-garden cost table?\n\nDana'),
  m('noor-dana-2', 'dana-2', '2025-10-02 13:40', N, P.dana.email, 'Re: Stormwater retrofit: client meeting moved', 'Yes, I will bring it, with the maintenance costs added.\n\nNoor'),
  m('hr-2', 'hr-2', '2025-12-01 10:00', ORG.hr, N, 'Holiday schedule 2025', 'The office is closed December 24 to January 1. Timesheets for December are due December 22.\n\nTidewater People Team'),
  m('theo-2', 'theo-2', '2026-01-27 11:48', P.theo.email, N, 'Rain garden calcs', 'I reran the infiltration numbers with the new soil tests. Cell C14 changes a lot. Want to look at it after lunch?\n\nTheo'),
  m('dana-3', 'dana-3', '2026-06-30 08:52', P.dana.email, N, 'Lisbon!', 'Congrats on the accepted abstract! Go, and take some vacation days after the conference while you are there.\n\nDana'),
  m('hr-3', 'hr-3', '2026-09-15 15:05', ORG.hr, N, 'Travel approved: Lisbon, December 2026', 'Your travel request is approved: conference December 7 to 10 (work), then vacation through December 17. Book flights through the travel portal.\n\nTidewater People Team'),
  m('dana-4', 'dana-4', '2026-11-23 16:20', P.dana.email, N, 'Before you go', 'Hi Noor, please leave me a short status on Millbrook and the retrofit before Wednesday. Theo will take the client calls while you are out.\n\nDana'),
  m('theo-3', 'theo-3', '2026-11-30 10:02', P.theo.email, N, 'Covering your calls', 'I have the Millbrook calls on my calendar. Enjoy Lisbon, and do not check email!\n\nTheo'),

  // ---------------------------------------------------------------- Lisbon trip
  m('conf-1', 'conf-1', '2026-06-25 12:00', ORG.conference, N, 'Abstract accepted: Water Reuse Europe 2026', 'Dear Ms. Aziz,\n\nWe are pleased to accept your abstract "Small towns, big storms: retrofitting for reuse" for an oral presentation at Water Reuse Europe 2026 in Lisbon, December 7 to 10.\n\nThe Programme Committee'),
  m('conf-2', 'conf-2', '2026-09-08 09:40', ORG.conference, N, 'Registration confirmed', 'Your registration (WRE26-1182) for Water Reuse Europe 2026 is confirmed. Badges are collected at the venue from Monday morning.'),
  m('conf-3', 'conf-3', '2026-11-24 11:15', ORG.conference, N, 'Your session time', 'Dear Ms. Aziz,\n\nYour talk is in Session 4B on Tuesday, December 8, 2026 at 11:20 (Lisbon time), Room Tejo. Please upload your slides by December 6.\n\nThe Programme Committee'),
  m('mer-1', 'mer-1', '2026-10-05 21:33', ORG.meridian, N, 'Your trip to Lisbon is booked', 'Booking reference QX7L2M.\n\nOutbound: Thursday, December 3, 2026, Boston 9:40 am to Lisbon 9:05 pm.\nReturn: Thursday, December 17, 2026, Lisbon 11:50 am to Boston 3:55 pm.\n\nMeridian Air'),
  m('hotel-1', 'hotel-1', '2026-10-12 08:14', ORG.hotel, N, 'Reserva confirmada / Booking confirmed', 'Dear Noor Aziz,\n\nThank you for booking Casa do Rio, Lisbon: 14 nights, check-in December 3, check-out December 17. Breakfast included.\n\nCasa do Rio'),
  m('mer-2', 'mer-2', '2026-11-29 09:00', ORG.meridian, N, 'Check-in opens soon', 'Online check-in for QX7L2M opens 24 hours before departure. Arrive at the airport at least 2 hours early for international flights.\n\nMeridian Air'),

  // ---------------------------------------------------------------- family
  m('mom-1', 'mom-1', '2025-11-10 19:20', P.mom.email, N, 'Thanksgiving', 'Habibti, you and Omar are coming Thursday, yes? Bring the pomegranate salad. And bring Biscuit\'s photo for your aunt, she keeps asking.\n\nMama'),
  m('noor-mom-1', 'mom-1', '2025-11-10 21:05', N, P.mom.email, 'Re: Thanksgiving', 'Yes, both of us, around 1. Salad is on me. Love you.\n\nNoor'),
  m('mom-2', 'mom-2', '2026-11-09 18:44', P.mom.email, N, 'Thanksgiving again', 'Come Wednesday night this year so we can cook together. Omar says he will drive you both. Who is feeding the cat while you are in Lisbon?\n\nMama'),
  m('noor-mom-2', 'mom-2', '2026-11-09 20:10', N, P.mom.email, 'Re: Thanksgiving again', 'Wednesday night works. For Lisbon I am still looking for a sitter, Jess moved away. Priya might know someone.\n\nNoor'),
  m('omar-1', 'omar-1', '2026-11-24 12:30', P.omar.email, N, 'Wednesday pickup', 'I will get you at 6 on Wednesday. Mom wants us to bring the big roasting pan from your basement.\n\nO.'),
  m('mom-3', 'mom-3', '2026-11-29 10:05', P.mom.email, N, 'Safe travels', 'Text me when you land in Lisbon. And eat something that is not airport food.\n\nMama'),
  m('leila-1', 'leila-1', '2026-02-14 13:00', P.leila.email, N, 'Photos from the engagement party', 'Noor jan, here are the photos from Rami\'s party. You look so much like your mother in the third one!\n\nAunt Leila'),

  // ---------------------------------------------------------------- friends and book club
  m('hana-1', 'hana-1', '2025-07-08 08:10', P.hana.email, N, 'Hike on the 19th?', 'Thinking Mount Watatic, Saturday the 19th, leaving at 7. I can drive. In?\n\nHana'),
  m('noor-hana-1', 'hana-1', '2025-07-08 12:22', N, P.hana.email, 'Re: Hike on the 19th?', 'In! I will bring snacks and the good sunscreen.\n\nN'),
  m('hana-2', 'hana-2', '2026-05-02 10:00', P.hana.email, N, 'Tonight', 'Table for six at Oleana at 7:30. Birthday girl does not pay, that is you.\n\nHana'),
  m('hana-3', 'hana-3', '2026-11-21 17:05', P.hana.email, N, 'Lisbon recs!', 'Get a pastel de nata at Manteigaria, take tram 28 early in the morning before the crowds, and go to Sintra on a weekday. Send pictures!\n\nHana'),
  m('lucia-1', 'lucia-1', '2025-02-10 19:00', P.lucia.email, N, 'Book club: February pick', 'Hi all, February is "Tomorrow, and Tomorrow, and Tomorrow". We meet at my place on the 25th at 7.\n\nLucia'),
  m('lucia-2', 'lucia-2', '2025-05-12 19:00', P.lucia.email, N, 'Book club: May', 'May\'s book is "The Overstory". Long one, so we meet June 3. Bring a snack if you can.\n\nLucia'),
  m('lucia-3', 'lucia-3', '2025-09-15 19:00', P.lucia.email, N, 'Book club is back', 'September pick: "Demon Copperhead". Noor is hosting on the 30th, thank you Noor!\n\nLucia'),
  m('lucia-4', 'lucia-4', '2026-01-12 19:00', P.lucia.email, N, 'Book club: new year', '2026 starts with "Sea of Tranquility". Short and strange. January 20 at Hana\'s.\n\nLucia'),
  m('lucia-5', 'lucia-5', '2026-04-13 19:00', P.lucia.email, N, 'Book club: April', 'We are reading "James" for April 21. Noor, we will miss you if you are still in Denver, but I think you are back by then?\n\nLucia'),
  m('lucia-6', 'lucia-6', '2026-10-12 19:00', P.lucia.email, N, 'Book club: October and December', 'October: "Intermezzo", meeting on the 20th. No December meeting since half of us are traveling.\n\nLucia'),
  m('grace-1', 'grace-1', '2025-03-19 09:12', P.grace.email, N, 'Coffee soon?', 'I miss our lunch walks. Coffee next week? Tuesday or Thursday morning near your office?\n\nGrace'),
  m('ben-1', 'ben-1', '2025-08-03 15:44', P.ben.email, N, 'Your package', 'Hi Noor, a box for you was left on my porch by mistake. I put it inside your screen door.\n\nBen (across the street)'),

  // ---------------------------------------------------------------- Jess, the last sitter
  m('jess-1', 'jess-1', '2026-03-16 18:20', P.jess.email, N, 'April sitting?', 'Hi Noor! Priya said you need someone April 11 to 19. I can do it. Same as last time, I come by twice a day?\n\nJess'),
  m('noor-jess-1', 'jess-1', '2026-03-16 19:02', N, P.jess.email, 'Re: April sitting?', 'Yes please! Twice a day is perfect. Biscuit has a new daily medicine now, I will write everything up in a guide before I go.\n\nNoor'),
  m('jess-2', 'jess-2', '2026-04-20 09:12', P.jess.email, N, 'All good here', 'Biscuit was an angel all week and took every pill. I watered the plants Monday and Thursday and left the mail on the counter. Venmo whenever!\n\nJess'),
  m('jess-3', 'jess-3', '2026-09-28 20:40', P.jess.email, N, 'Big news', 'I got the job in Portland! Moving October 17. I will miss you and Biscuit so much. Sorry I cannot do your December trip.\n\nJess'),
  m('noor-jess-3', 'jess-3', '2026-09-29 07:55', N, P.jess.email, 'Re: Big news', 'Congratulations!! Portland is lucky. Do not worry about December, I will find someone.\n\nNoor'),
];

module.exports = { MAIL, LIB_CHANGE, LIB_ATTACHMENTS };
