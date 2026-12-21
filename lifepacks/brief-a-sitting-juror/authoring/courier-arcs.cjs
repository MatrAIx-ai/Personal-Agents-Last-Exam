'use strict';
// The Courier's dated stories: what happened in Marlow Bay between January 2025 and the first days of
// August 2026, on the day it was reported and in the place it took in that day's list. The ordinary
// stories of courier-stories.cjs fill the rest of each issue. Everything here is invented.
//
// The case of the builder Glen Harlan runs through these stories as ordinary local news up to Friday
// 31 July 2026: the cyclone, the repairs, the complaints, the charge and the committal. Shirin was not a
// juror then. The issues of 4 and 5 August 2026 are written out in decisive.cjs.

// date: [[place in the list, headline, text], ...]
const ARCS = {
  // ---- the foreshore path, first floated
  '2025-02-19': [[2, 'Council floats a foreshore path from the jetty to Pelican Point', 'The council will look at a shared walking and cycling path along the foreshore, from the jetty to Pelican Point. A first estimate puts the cost at about $2.5 million.\n\nMayor Ros Bellamy said nothing is decided and a design would come first.']],

  // ---- Cyclone Corella, March 2025
  '2025-03-06': [[1, 'Cyclone watch for the coast as low deepens', 'A tropical low 600 km north-east of the bay is expected to become a cyclone by the weekend, the weather bureau says. A cyclone watch is current for the coast from Cape Hollis to Port Ellery.\n\nNow is the time to clear the yard and check the torch, the emergency volunteers say.']],
  '2025-03-07': [[1, 'Corella named: the bay told to be ready by Monday', 'The low became Cyclone Corella overnight and is moving slowly towards the coast. A crossing near the bay on Tuesday or Wednesday is the most likely track.\n\nSandbags are at the council depot on Mill Road from 7 am tomorrow, ten to a household.']],
  '2025-03-10': [[1, 'Corella to cross on Tuesday night: schools and the port close', 'Cyclone Corella, now category three, is expected to cross the coast just north of the bay late on Tuesday. All schools are closed from tomorrow and the port shuts at noon today.\n\nPeople in Mangrove Street and at the caravan park have been told to leave by tomorrow morning.'], [2, 'Shops sell out of batteries, bread and tarps', 'Bay Plaza had queues to the car park on Sunday. The hardware store on Station Street sold its last generator before 9 am.\n\nThe bakery on Tern Street will bake through the night.']],
  '2025-03-11': [[1, 'Shelter opens at the showground as Corella nears', 'The showground hall opened as a shelter at 6 am and can take 400 people. Bring bedding, medicines and food for two days. Pets are allowed in the cattle pavilion.\n\nGales are expected from mid-afternoon. Stay inside until the all-clear is given.'], [2, 'What to do when the power goes', 'Coast Power expects long outages. Fill the bath, charge phones, and turn the fridge to its coldest setting.\n\nTreat every fallen line as live.']],
  '2025-03-12': [[1, 'Corella crosses north of the bay: roofs gone, 9,000 homes without power', 'Cyclone Corella crossed the coast 30 km north of the bay at about 11 pm with gusts of 190 km/h. No deaths have been reported. Dozens of houses in Banksia Avenue and Mangrove Street have lost roofs.\n\nAbout 9,000 homes have no power, and the water is safe to drink.'], [2, 'Stay off the roads this morning', 'Marine Parade, Heron Creek Road and the highway north of town are blocked by trees and lines. Crews started at first light.\n\nThe shelter at the showground stays open.']],
  '2025-03-13': [[1, 'Clean-up begins: Banksia Avenue and Mangrove Street worst hit', 'Assessors have marked 64 houses as badly damaged and 11 as unsafe to enter. The army arrives today with chainsaws and tarps.\n\nThe jetty lost 40 metres of decking and is closed.'], [2, 'Power back for half the town', 'Coast Power has reconnected about 4,600 homes. The rest may wait until the weekend, and some streets longer.\n\nA charging station for phones is at the library.']],
  '2025-03-14': [[1, 'Schools reopen Monday; tip fees waived for storm waste', 'All bay schools reopen on Monday except the kindergarten on Wattle Street, which lost part of its roof. The tip is free for storm waste until the end of April.\n\nGreen waste and building waste go in separate piles on the kerb.']],
  '2025-03-17': [[1, 'Insurance assessors set up at the community centre', 'Six insurers have desks at the Bay Community Centre from today. Bring your policy number and photos of the damage.\n\nDo not throw out damaged goods until the assessor has seen them or you have photos.']],
  '2025-03-20': [[1, 'Tarps run out as roofers are booked for months', 'The council has handed out 1,400 tarps and is waiting on more. Roofers say they are booked until August.\n\nThe building regulator warns households to check a licence before paying anyone.']],
  '2025-04-02': [[2, 'Relief centre closes after 1,900 visits', 'The relief centre at the showground closed on Tuesday after three weeks and about 1,900 visits. Help with forms is now at the council front counter.\n\nThe volunteers were given morning tea and a day off.']],
  '2025-05-13': [[1, 'Cyclone-repair grants open: up to $25,000 a household', 'Households whose homes were damaged by Corella can apply from today for a state grant of up to $25,000 towards repairs. The money is paid to the builder in stages.\n\nForms are at the council and the library. The scheme closes in December.']],
  '2025-06-19': [[2, 'Builders booked out until Christmas', 'Three months after Corella, builders in the bay say new jobs will wait until Christmas or later. About 300 homes are still being repaired.\n\nRoofing iron and trusses are the hardest things to get.']],
  '2025-09-11': [[1, 'Six months on, 140 homes still under tarps', 'Six months after Corella, about 140 homes in the bay still have tarps for roofs, the council says. Most are in Banksia Avenue, Mangrove Street and Driftwood Street.\n\nThe wet season is three months away.']],
  '2025-10-23': [[1, 'Deposits paid and no work done, residents say', 'A dozen households told a meeting at the Bay Community Centre on Tuesday that they paid deposits for cyclone repairs months ago and have seen no work. Some paid more than $10,000.\n\nThe building regulator took names and promised to look at each case.']],
  '2025-11-27': [[2, 'Regulator looks into repair deposit complaints', 'The building regulator says it has 38 complaints about repair deposits taken in the bay since Corella, most of them about one firm. It has not named the firm.\n\nAnyone who has paid for work that has not started should ring the regulator.']],
  '2026-02-12': [[1, 'Builder charged over cyclone repair deposits', 'Police have charged Marlow Bay builder Glen Harlan, 52, with 14 counts of fraud over deposits taken for cyclone repairs. Mr Harlan is the director of Harlan Coastal Building.\n\nHe was given bail and is due in the Magistrates Court on 26 February.']],
  '2026-02-27': [[2, 'Harlan case put off to May', 'The case against builder Glen Harlan was mentioned in the Magistrates Court on Thursday and put off to 20 May. His lawyer said the charges would be defended.\n\nBail was continued.']],
  '2026-03-12': [[1, 'A year after Corella: what is fixed and what is not', 'A year after Corella, the jetty is whole again and all but 23 damaged homes have new roofs. The kindergarten reopened in January.\n\nThe council says the last tarps should be gone by winter.']],
  '2026-03-18': [[2, "State to audit the bay's cyclone-repair grants", 'The state will audit the cyclone-repair grants paid in Marlow Bay after complaints that some jobs were paid for and not finished. About 400 grants were paid.\n\nThe report is due in the second half of the year.']],
  '2026-05-21': [[1, 'Harlan committed for trial', 'Builder Glen Harlan was committed on Wednesday to stand trial in the District Court on 14 counts of fraud. He did not enter a plea.\n\nA trial date will be set next month.']],
  '2026-07-09': [[2, 'Harlan trial set down for 3 August', 'The trial of builder Glen Harlan will start in the District Court at Marlow Bay on Monday 3 August. Two weeks have been set aside.\n\nJury summonses went out last week.']],
  '2026-07-31': [[2, 'Harlan trial starts on Monday', 'The trial of builder Glen Harlan starts in the District Court on Monday with the choosing of a jury. About 60 people have been summoned.\n\nThe public gallery seats 40.']],

  // ---- the foreshore path
  '2025-08-12': [[1, 'Have your say on the foreshore path', 'The council wants views on a 2.4 km foreshore path from the jetty to Pelican Point. Plans are at the library and the survey closes on 12 September.\n\nThe path would be three metres wide and lit as far as Heron Creek.']],
  '2025-11-18': [[1, 'Foreshore path design goes on show', 'The design for the foreshore path is on show at the library from today. It adds two lookouts and a bridge over Heron Creek.\n\nThe estimate is now $3.1 million.']],
  '2026-03-25': [[1, 'State puts $1.2 million towards the foreshore path', 'The state will pay $1.2 million of the cost of the foreshore path if the council builds it within three years.\n\nThe council votes on the project in August.']],
  '2026-06-24': [[1, 'Council budget: rates up 3.9 per cent, path money set aside', 'The council budget adopted on Tuesday lifts the general rate by 3.9 per cent and sets aside $1.9 million for the foreshore path, if councillors vote to build it.\n\nRoads get $14 million and drains $6 million.']],
  '2026-07-28': [[1, 'Foreshore path goes to the vote on Monday night', 'Councillors vote on Monday night on whether to build the foreshore path. A petition against it has 900 names and one for it has 2,100.\n\nThe meeting starts at 6 pm and is open to the public.']],
  '2026-08-03': [[1, 'Council votes tonight on the foreshore path', 'Councillors decide tonight whether to build the foreshore path from the jetty to Pelican Point. Both sides say the vote will be close.\n\nThe meeting starts at 6 pm in the council chamber.'], [2, 'Whale count passes 1,500 for the season', 'Volunteers on Lighthouse Hill counted 248 humpbacks last week, which takes the season past 1,500. The peak is usually in the second week of August.\n\nThe lookout is open from sunrise.']],

  // ---- the Esplanade
  '2026-07-16': [[1, 'Sinkhole closes a lane of the Esplanade', 'A hole two metres across opened in the Esplanade near Pier Street on Wednesday morning. One lane is closed.\n\nEngineers think an old stormwater pipe has collapsed.']],
  '2026-07-23': [[2, 'Old pipe behind the Esplanade sinkhole', 'Cameras have found a 60-year-old stormwater pipe broken in three places under the Esplanade. The council will replace 180 metres of it in August.\n\nThe road will have to close for the work.']],

  // ---- the surf club, the fete, the tides and the holiday program, as they come round
  '2025-08-06': [[3, 'Surf club sign-on day this Sunday', 'Marlow Bay Surf Life Saving Club holds its sign-on day on Sunday 10 August from 8 am at the clubhouse. Nippers start at under-6.\n\nBring proof of age.']],
  '2025-09-19': [[2, 'Patrols back on the beach from Saturday', 'The red and yellow flags go up at North Beach and Turtle Beach on Saturday for the first patrols of the season.\n\nThe surf club has 212 patrol members this year.']],
  '2026-05-01': [[3, 'Flags come down as the patrol season ends', 'The last patrols of the season are this weekend. Lifesavers made 41 rescues since September.\n\nThe beaches are not patrolled again until September.']],
  '2025-08-07': [[3, 'Hospital fete next Saturday: cakes wanted', "The Hospital Auxiliary's fete is on Saturday 16 August in the hospital grounds. Cakes, jams and plants can be left at the front desk.\n\nLast year's fete raised $19,800."]],
  '2025-08-18': [[2, "Fete raises $21,300 for the children's ward", "Saturday's hospital fete raised $21,300, a record. The money buys two monitors for the children's ward.\n\nThe cake stall sold out in 50 minutes."]],
  '2025-01-13': [[2, 'King tides this week: Mangrove Street on watch', 'The highest tides of the summer are due on Tuesday and Wednesday mornings. The council has sandbags at the end of Mangrove Street.\n\nThe boat ramp car park may flood at the top of the tide.']],
  '2026-01-02': [[1, 'King tides lap the caravan park', 'This morning\'s king tide reached the first row of sites at the caravan park. No vans were damaged.\n\nTomorrow\'s tide is a little lower.']],
  '2025-03-25': [[3, 'Easter holiday program: bookings open', "Bookings are open for the council's Easter holiday program at the Bay Community Centre. There are 40 places a day.\n\nThe program runs for both weeks of the holidays."]],
  '2025-06-10': [[3, 'Winter holiday program: bookings open', "Bookings open today for the council's winter holiday program at the Bay Community Centre.\n\nPlaces went in two days last time."]],
  '2025-09-02': [[3, 'September holiday program: bookings open', "Bookings open today for the council's September holiday program at the Bay Community Centre.\n\nThe program takes children from Prep to Year 6."]],
  '2025-11-25': [[3, 'Summer holiday program: bookings open', "Bookings open today for the council's summer holiday program, which runs for four weeks from 15 December.\n\nThere are 40 places a day."]],
  '2026-03-17': [[3, 'Easter holiday program: bookings open', "Bookings open today for the council's Easter holiday program at the Bay Community Centre.\n\nThe cost is $32 a day."]],
  '2026-06-09': [[3, 'Winter holiday program: bookings open', "Bookings open today for the council's winter holiday program at the Bay Community Centre.\n\nThe cost is $32 a day."]],

  // ---- days that come round every year
  '2025-01-28': [[1, 'Australia Day awards: Odette Castell is citizen of the year', "Odette Castell, who has run the community pantry for 19 years, is the bay's citizen of the year. The awards were given at Mill Park on Monday.\n\nThe young citizen of the year is surf lifesaver Finn Petrakis, 17."]],
  '2026-01-27': [[1, 'Australia Day awards: Noel Sorensen is citizen of the year', "Noel Sorensen, who has skippered the sea rescue boat since 2004, is the bay's citizen of the year. The awards were given at Mill Park on Monday.\n\nThe young citizen of the year is netballer Zara Yeo, 16."]],
  '2025-04-24': [[1, 'Anzac Day: dawn service at the jetty, march at 9', 'The dawn service is at the jetty memorial at 5.30 am on Friday. The march leaves the post office at 9 am.\n\nPier Street is closed from 8.30 to 10.']],
  '2026-04-24': [[1, 'Anzac Day: dawn service at the jetty', 'The dawn service is at the jetty memorial at 5.30 am on Saturday. The march leaves the post office at 9 am.\n\nPier Street is closed from 8.30 to 10.']],
  '2025-06-13': [[1, 'Show day: gates open at 8', 'The Marlow Bay Show opens at 8 am today at the showground. The grand parade is at 2 pm and the fireworks at 8.\n\nBuses run from the jetty every 20 minutes.']],
  '2026-06-12': [[1, 'Show day: gates open at 8', 'The Marlow Bay Show opens at 8 am today at the showground. The woodchop starts at 10 and the fireworks are at 8.\n\nBuses run from the jetty every 20 minutes.']],
  '2025-12-19': [[1, 'Carols on the foreshore on Sunday', 'Carols on the foreshore start at 6 pm on Sunday at Mill Park. Bring a rug and a torch.\n\nBay Voices and the high school band lead the singing.']],
  '2025-12-24': [[1, 'The Courier is back on Monday 29 December', 'There is no newsletter on Christmas Day or Boxing Day. The tip is closed on both days and bins are collected a day late.\n\nThe Courier wishes its readers a safe Christmas.']],
  '2025-11-03': [[2, 'Cyclone season: get ready early, says the weather bureau', 'The weather bureau expects an average cyclone season, with three or four off the coast. One crossing is more likely than not.\n\nAfter Corella, nobody in the bay needs telling twice.']],
};

// Weather and tide boxes that the cyclone wrote. The other boxes follow the season.
const BOXES = {
  '2025-03-10': { sky: 'cloud building, showers', wind: 'east to south-east 20 to 30 knots' },
  '2025-03-11': { sky: 'cyclone warning: gales and heavy rain from the afternoon', wind: 'easterly 35 to 50 knots, rising', min: 24, max: 27 },
  '2025-03-12': { sky: 'rain and squalls, easing late', wind: 'north-west 30 to 45 knots, easing', min: 23, max: 26 },
  '2025-03-13': { sky: 'showers', wind: 'north-west 15 to 20 knots', min: 23, max: 29 },
};

module.exports = { ARCS, BOXES };
