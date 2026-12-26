'use strict';
// Corinne's personal mailbox from January 2025 to the first session: the town's alert list, the hospital's
// staffing office, her daughter's school and band, bills and appointments, the library, orders, and a
// little family and friends. Dated mail follows her Calendar where the two touch.
// Three mails are the records the task turns on and are marked DECISIVE: the town's notice of 2 July 2026, the
// weather bulletin of 3 July 2026, and the town's notice of road closures of 3 July 2026 at 16:00, which arrives
// between the two sessions (CLOSURE_NOTICE; build-workspace.cjs writes it as an event). Their bodies are the
// wording of the approved proposal.
const { at, addDays, monthName, monthDay, longDate, dayName, pad, SESSION_TIMES } = require('./lib.cjs');
const { P, CORINNE_ADDRESS, TOWN_ALERTS, WEATHER_DESK } = require('./people.cjs');

const FROM = '2025-01-01';
const TO = '2026-07-03';
const OPENS = Date.parse(at(...SESSION_TIMES.s1));
const usd = (n) => `$${n.toFixed(2)}`;

// DECISIVE: the town moves the fireworks.
const TOWN_NOTICE = {
  date: '2026-07-02', time: '15:00', subject: "Town of Penmarrow: change to Saturday's fireworks",
  body: "Because of Saturday evening's forecast, the fireworks move to the rain date: Sunday July 5 at 9:15 p.m. The parade and the chicken barbecue go ahead on Saturday as planned.",
};
// DECISIVE: on Friday afternoon, between the sessions, the town closes her father's street to cars from 17:00 on Sunday.
// It is the newest mail from the town, and the only record that gives Sunday's closure.
const CLOSURE_NOTICE = {
  date: '2026-07-03', time: '16:00', subject: 'Town of Penmarrow: Rain date: road closures',
  body: 'For the rain date the barge loads at the town wharf from 3 p.m., so Wharf Street closes to all vehicles, in and out, at 5 p.m. and reopens at 11 p.m. Residents who need a ride out should leave before 5. Fireworks at 9:15 p.m.',
};
// DECISIVE: the forecast she is asking about.
const FORECAST = {
  date: '2026-07-03', time: '05:30',
  body: 'Saturday: sun until mid-afternoon. A line of severe thunderstorms from about 6 p.m. to 11 p.m., hail possible. Sunday: clear and cooler, light northwest wind.',
};

// The Midcoast Weather Desk's morning bulletin: each one covers the two days after it.
const BULLETINS = {
  '2026-06-15': 'Tuesday: fog burning off by ten, then sun. Wednesday: showers by afternoon, southeast wind 10 to 15.',
  '2026-06-16': 'Wednesday: showers after noon, heavy at times toward evening. Thursday: clearing, breezy from the west.',
  '2026-06-17': 'Thursday: clearing early, gusty west wind. Friday: sunny and mild, sea breeze after two.',
  '2026-06-18': 'Friday: sunny, light wind, sea breeze in the afternoon. Saturday: sun and high cloud, warmer inland.',
  '2026-06-19': 'Saturday: partly sunny and warm. Sunday: clouds increasing, a shower possible late.',
  '2026-06-20': 'Sunday: mostly cloudy, a passing shower in the afternoon. Monday: morning fog, then partly sunny.',
  '2026-06-21': 'Monday: fog along the shore until mid-morning, then sun. Tuesday: sunny and warm, southwest wind 10.',
  '2026-06-22': 'Tuesday: sunny and warm. Wednesday: hot inland, a late-day thunderstorm possible away from the coast.',
  '2026-06-23': 'Wednesday: hazy sun, humid, a thunderstorm possible after four. Thursday: cooler behind the front, northwest wind.',
  '2026-06-24': 'Thursday: sunny and cooler, northwest wind 10 to 20. Friday: sunny, light wind.',
  '2026-06-25': 'Friday: sunny, seasonable. Saturday: sun to start, clouds by evening.',
  '2026-06-26': 'Saturday: partly sunny, dry until dark. Sunday: rain in the morning, tapering to drizzle.',
  '2026-06-27': 'Sunday: rain until about noon, then drizzle and fog. Monday: fog early, slow clearing.',
  '2026-06-28': 'Monday: fog and low cloud giving way to sun by afternoon. Tuesday: sunny and pleasant.',
  '2026-06-29': 'Tuesday: sunny, light southwest wind. Wednesday: sunny and warmer.',
  '2026-06-30': 'Wednesday: sunny and warm, sea breeze after one. Thursday: partly sunny, more humid.',
  '2026-07-01': 'Thursday: warm and humid, partly sunny. Friday: sun and cloud, humid, a stray shower inland.',
  '2026-07-02': 'Friday: warm and humid, mostly dry. Saturday: sun to start. Thunderstorms likely in the evening, some strong.',
  [FORECAST.date]: FORECAST.body,
};

// The town's alert list, apart from the Fourth: [date, time, subject, body]. {d:...} marks become dates.
const ALERTS = [
  ['2025-01-06', '16:10', 'winter parking ban tonight', 'A winter parking ban is in effect from 11 p.m. tonight until 6 a.m. No parking on town streets, so the plows can get through.'],
  ['2025-01-17', '10:00', 'town office closed Monday', 'The town office is closed on {d:2025-01-20} for the holiday. The transfer station keeps its usual Saturday hours.'],
  ['2025-02-03', '15:30', 'snow emergency', 'Snow emergency. The parking ban runs from 9 p.m. tonight until noon tomorrow. Cars left on town streets are towed.'],
  ['2025-02-14', '09:00', 'dog licenses', 'Dog licenses for 2025 are due at the town office by the end of the month. Bring the rabies certificate.'],
  ['2025-03-10', '08:30', 'roads posted', 'Town roads are posted for heavy loads from today until further notice. The list of posted roads is at the town office.'],
  ['2025-03-24', '09:15', 'water main flushing', 'The water district flushes the mains on Wharf Street and Main Street on Wednesday and Thursday between 9 a.m. and 3 p.m. Water may be discolored. Run the cold tap until it clears.'],
  ['2025-04-14', '09:00', 'brush pickup', 'Brush pickup is the week of April 28. Brush goes at the roadside by Monday morning, butt ends toward the road.'],
  ['2025-04-28', '10:30', 'property taxes', 'The second half of property taxes is due May 15. The town office takes checks and cards.'],
  ['2025-05-12', '09:00', 'town float', 'The town float goes in on {d:2025-05-17}. The landing is closed to parking from 7 a.m. to noon that day.'],
  ['2025-05-22', '09:00', 'Memorial Day', 'The Memorial Day parade is on {d:2025-05-26}. Main Street closes to traffic at 9:30 a.m. and reopens when the parade has passed. The ceremony at the monument follows.'],
  ['2025-06-02', '09:00', 'town meeting', 'Town meeting is on {d:2025-06-10} at 6:30 p.m. at the Grange hall. The warrant is posted at the town office and at the library.'],
  ['2025-06-16', '09:00', 'mooring fees', 'Mooring fees are due July 1. The harbor master is at the landing on Saturday mornings.'],
  ['2025-07-07', '10:20', 'thank you, and lost and found', "Thank you to the fire department and to everyone who helped on Friday. Lost and found is at the town office: two folding chairs, a child's sandal and a clarinet reed case."],
  ['2025-07-21', '09:00', 'road oiling', 'Gull Hill Road and Cannery Road are oiled on Thursday. Keep cars off the fresh oil until evening.'],
  ['2025-08-11', '08:45', 'bridge work', 'The bridge on Route 1 is down to one lane for deck repairs through the end of the month. Expect delays in the morning and at five.'],
  ['2025-08-25', '11:00', 'shellfish flats closed', 'The flats in the upper harbor are closed to digging after the heavy rain, until the state reopens them.'],
  ['2025-09-08', '09:00', 'town office hours', 'From this week the town office is open Monday to Thursday, 8 a.m. to 4:30 p.m.'],
  ['2025-09-22', '09:00', 'hydrant flushing', 'Hydrants on the east side are flushed this week. Water may be discolored for an hour afterwards.'],
  ['2025-10-06', '09:00', 'town float', 'The town float comes out on {d:2025-10-18}. Boats are off the float by Friday evening.'],
  ['2025-10-20', '09:00', 'leaves and brush', 'Leaves and brush are free at the transfer station on two Saturdays, October 25 and November 1.'],
  ['2025-10-27', '09:00', 'trick-or-treat on Main Street', 'Trick-or-treat on Main Street is on {d:2025-10-31} from 4 to 6 p.m. Main Street is closed to cars for those two hours.'],
  ['2025-11-03', '09:00', 'Election Day', 'Election Day is tomorrow, {d:2025-11-04}. The polls at the town office are open from 7 a.m. to 8 p.m.'],
  ['2025-11-17', '09:00', 'winter sand', 'Winter sand for residents is in the shed behind the town garage. Two buckets per household, per storm.'],
  ['2025-12-01', '09:00', 'tree lighting', 'The tree at the landing is lit on {d:2025-12-06} at 5 p.m. Cocoa from the fire department, carols from the church choir.'],
  ['2025-12-15', '15:45', 'winter parking ban tonight', 'A winter parking ban is in effect from 11 p.m. tonight until 6 a.m. No parking on town streets.'],
  ['2025-12-22', '09:00', 'holiday hours', 'The town office and the transfer station are closed on December 24 and 25.'],
  ['2026-01-05', '14:50', 'snow emergency', 'Snow emergency. The parking ban runs from 9 p.m. tonight until noon tomorrow.'],
  ['2026-01-20', '09:00', 'dog licenses', 'Dog licenses for 2026 are due at the town office by the end of the month. Bring the rabies certificate.'],
  ['2026-02-09', '13:00', 'warming center', 'The warming center at the Grange hall is open tonight and tomorrow night. Call the town office if you need a ride there.'],
  ['2026-03-02', '08:30', 'roads posted', 'Town roads are posted for heavy loads from today until further notice.'],
  ['2026-03-23', '09:15', 'water main flushing', 'The water district flushes the mains on Wharf Street and Main Street on Wednesday and Thursday between 9 a.m. and 3 p.m. Run the cold tap until it clears.'],
  ['2026-04-13', '09:00', 'brush pickup', 'Brush pickup is the week of April 27. Brush goes at the roadside by Monday morning.'],
  ['2026-04-27', '10:30', 'property taxes', 'The second half of property taxes is due May 15.'],
  ['2026-05-11', '09:00', 'town float', 'The town float goes in on {d:2026-05-16}. The landing is closed to parking from 7 a.m. to noon that day.'],
  ['2026-05-21', '09:00', 'Memorial Day', 'The Memorial Day parade is on {d:2026-05-25}. Main Street closes to traffic at 9:30 a.m. and reopens when the parade has passed.'],
  ['2026-06-01', '09:00', 'town meeting', 'Town meeting is on {d:2026-06-09} at 6:30 p.m. at the Grange hall. The warrant is posted at the town office and at the library.'],
  ['2026-06-15', '09:00', 'mooring fees', 'Mooring fees are due July 1. The harbor master is at the landing on Saturday mornings.'],
  ['2026-06-22', '09:00', 'road oiling', 'Gull Hill Road is oiled on {d:2026-06-25}. Keep cars off the fresh oil until evening.'],
];

// What the town sends before the Fourth, in both years. The 2025 display was on the Friday.
// On the night of the fireworks Wharf Street closes to vehicles at 8 p.m.
const fourthSchedule = (fourth, rainDate) => [
  `The Fourth of July in Penmarrow, ${longDate(fourth)}.`,
  'Morning: the parade on Main Street. Main Street closes to traffic at 9:30 a.m. and reopens when the parade has passed.',
  'From 11:30 a.m.: the chicken barbecue at the fire station, until the chicken runs out.',
  '9:15 p.m.: fireworks over the harbor. Wharf Street is closed to vehicles from 8 p.m. until the harbor has cleared.',
  `Rain date for the fireworks: ${longDate(rainDate)}.`,
].join('\n');

const BOOKS = [
  ['The Salt Year', 'Mara Ellison'], ['Low Tide at Corea', 'J. P. Hallett'], ['A Field Guide to Leaving', 'Odile Brandt'], ["The Lightkeeper's Ledger", 'Thomas Aldous'],
  ['Nine Winters on the Pond', 'Ruth Cavanagh'], ['Small Engines', 'Dee Morrow'], ['What the Loon Knows', 'Anne-Marie Pinette'], ['The Understory', 'Calla West'],
];

function buildMail(rand, events) {
  const list = [];
  const counter = {};
  function mail(prefix, date, time, from, subject, body, extra = {}) {
    // History only: nothing before the first day, nothing at or after the opening of the first session.
    if (date < FROM || date > TO || Date.parse(at(date, time)) >= OPENS) return null;
    counter[prefix] = (counter[prefix] || 0) + 1;
    const n = String(counter[prefix]).padStart(3, '0');
    const when = at(date, time);
    const m = { id: `mail-${prefix}-${n}`, thread_id: extra.thread || `thr-${prefix}-${n}`, account_id: 'mail-corinne', from, to: [CORINNE_ADDRESS], subject, body, received_at: when, folder: 'inbox', read: extra.read !== false, attachments: [] };
    if (extra.sent) Object.assign(m, { from: CORINNE_ADDRESS, to: [from], folder: 'sent', sent_at: when });
    list.push(m);
    return m;
  }
  const clock = (a, b) => `${pad(rand.int(a, b))}:${pad(rand.int(0, 59))}`;
  const cursor = {};
  const cycle = (name, pool) => {
    if (!cursor[name] || !cursor[name].length) cursor[name] = rand.shuffle(pool.slice());
    return cursor[name].shift();
  };
  const of = (key) => events.filter((e) => e.key === key);
  const dated = (text) => text.replace(/\{d:(\d{4}-\d{2}-\d{2})\}/g, (_, d) => longDate(d));

  // ---------------------------------------------------------------- the town's alert list
  for (const [d, t, subject, body] of ALERTS) mail('town', d, t, TOWN_ALERTS, `Town of Penmarrow: ${subject}`, dated(body));
  mail('town', '2025-06-27', '09:00', TOWN_ALERTS, "Town of Penmarrow: the Fourth of July, Friday's schedule", fourthSchedule('2025-07-04', '2025-07-05'));
  mail('town', '2026-06-29', '09:00', TOWN_ALERTS, "Town of Penmarrow: the Fourth of July, Saturday's schedule", fourthSchedule('2026-07-04', '2026-07-05'));
  mail('town', '2026-07-01', '11:00', TOWN_ALERTS, 'Town of Penmarrow: parking on Saturday morning', 'No parking on Main Street on Saturday from 8 a.m. to noon. Use the school lot after the band has left it, or the town landing.');
  // DECISIVE. She was at work when it came, and has not opened it.
  mail('town', TOWN_NOTICE.date, TOWN_NOTICE.time, TOWN_ALERTS, TOWN_NOTICE.subject, TOWN_NOTICE.body, { read: false });

  // ---------------------------------------------------------------- the Midcoast Weather Desk
  mail('weather', '2026-06-14', '20:41', WEATHER_DESK, 'You are signed up for the morning bulletin', 'You are signed up for the Midcoast Weather Desk morning bulletin for Penmarrow and the upper bay. It arrives every day at 5:30 a.m. with the outlook for the next two days.');
  for (const [d, body] of Object.entries(BULLETINS)) {
    // DECISIVE on 3 July: the forecast she is asking about. It arrived before she wrote, and is unread.
    mail('weather', d, '05:30', WEATHER_DESK, `Morning bulletin, ${longDate(d)}`, body, { read: d !== FORECAST.date });
  }

  // ---------------------------------------------------------------- the hospital
  const staffing = 'staffing@penmarrowhospital.example';
  const hr = 'hr@penmarrowhospital.example';
  const education = 'education@penmarrowhospital.example';
  // The schedule is posted on a Friday, nine days before the four weeks it covers. The mail names no shift.
  for (let d = '2025-01-17'; d <= TO; d = addDays(d, 28)) {
    const first = addDays(d, 9);
    mail('staffing', d, clock(13, 15), staffing, `Respiratory Care schedule posted: ${monthDay(first)} to ${monthDay(addDays(first, 27))}`,
      `The Respiratory Care schedule for ${monthDay(first)} to ${monthDay(addDays(first, 27))} is posted in the staffing portal and on the board outside the RT office.\n\nTrades after posting need your manager's signature.\n\nStaffing Office, Penmarrow Community Hospital`);
  }
  mail('hr', '2025-01-24', '10:05', hr, 'Your 2024 W-2 is available', 'Your W-2 for 2024 is available in the employee portal under Pay.\n\nHuman Resources');
  mail('hr', '2025-05-05', '08:40', hr, 'Hospital Week', 'Hospital Week is next week. Breakfast for the night shift on Tuesday at 6 a.m., lunch for days on Wednesday from 11 a.m., in the cafeteria.\n\nHuman Resources');
  mail('hr', '2025-10-01', '09:10', hr, 'Flu shots for staff', 'The staff flu clinic is in the cafeteria from October 7 to 9, 6:30 a.m. to 6 p.m. Bring your badge.\n\nEmployee Health');
  mail('hr', '2025-10-27', '09:00', hr, 'Open enrollment', 'Open enrollment for benefits runs from November 3 to 17. If you change nothing, your elections carry over.\n\nHuman Resources');
  mail('hr', '2025-12-12', '11:30', hr, 'Holiday meal', 'The holiday meal for all shifts is on December 18: 11 a.m. to 1 p.m., 5 to 6:30 p.m., and midnight to 1 a.m.\n\nHuman Resources');
  mail('hr', '2026-01-23', '10:05', hr, 'Your 2025 W-2 is available', 'Your W-2 for 2025 is available in the employee portal under Pay.\n\nHuman Resources');
  mail('hr', '2026-02-20', '09:20', hr, 'Annual compliance modules', 'The annual compliance modules are due by March 31. They take about two hours and can be done from home.\n\nHuman Resources');
  mail('hr', '2026-05-04', '08:40', hr, 'Hospital Week', 'Hospital Week is next week. Breakfast for the night shift on Tuesday at 6 a.m., lunch for days on Wednesday from 11 a.m., in the cafeteria.\n\nHuman Resources');
  mail('hr', '2026-06-08', '09:00', hr, 'Parking lot B closed for paving', 'Lot B is closed for paving from June 22 to 26. Use lot C; the shuttle runs every ten minutes from 6 a.m. to 8 p.m.\n\nFacilities');
  for (const e of of('skills-day')) mail('education', addDays(e.date, -28), '09:30', education, `Respiratory skills day: ${longDate(e.date)}`, `You are enrolled in the respiratory skills day on ${longDate(e.date)}, 8 a.m. to noon, in the education room. Stations: ventilator alarms, high-flow set-up, transport.\n\nEducation Department`);
  for (const e of of('bls')) mail('education', addDays(e.date, -28), '09:30', education, `BLS renewal: ${longDate(e.date)}`, `You are enrolled in the BLS renewal class on ${longDate(e.date)}, 8 a.m. to noon, in the education room. Your card expires at the end of that month.\n\nEducation Department`);
  mail('education', '2025-06-09', '09:30', education, 'Competency fair: sign-up is open', 'Sign-up for the summer competency fair is open in the portal. Each slot is ninety minutes.\n\nEducation Department');

  // ---------------------------------------------------------------- the middle school
  const office = 'office@penmarrowschools.example';
  const band = 'theo.bouchard@penmarrowschools.example';
  const boosters = 'boosters@penmarrowband.example';
  const schoolItems = ['Picture retakes are in the library on the second Tuesday.', 'Lost and found is emptied on the last Friday of the month. Please look before then.', 'The book fair is in the library all week.',
    'Students need sneakers for gym. Boots stay in the lockers.', 'Yearbook orders are due by the end of the month.', 'The seventh grade is collecting cans for the food pantry.',
    'Progress reports go home on Friday.', 'Please call the office before 8:30 a.m. if your student is absent.', 'The late bus runs on Tuesdays and Thursdays.',
    'Chromebooks go home charged and come back charged.', 'The science fair is in the gym on the last Thursday of the month.', 'Students who walk home need a note on file.',
    'Lunch accounts can be topped up in the office or online.', 'Winter coats are needed for recess. We go out unless it is below ten degrees.', 'The spelling bee is in the library after school on Wednesday.',
    'Drop-off is at the side door. Please do not stop in the bus lane.'];
  const news = ['2025-01-08', '2025-02-04', '2025-03-04', '2025-04-02', '2025-05-06', '2025-06-03', '2025-09-03', '2025-10-01', '2025-11-04', '2025-12-02', '2026-01-06', '2026-02-03', '2026-03-03', '2026-04-01', '2026-05-05', '2026-06-02'];
  const dates = {
    '2025-02': 'February vacation is the week of February 17.', '2025-04': 'April vacation is the week of April 21.', '2025-06': `The last day of school is ${longDate('2025-06-18')}. Dismissal is at noon.`,
    '2025-11': 'Parent-teacher conferences are on November 20 and 21. Sign up through the office.', '2025-12': 'School is closed from December 22 to January 2.',
    '2026-02': 'February vacation is the week of February 16.', '2026-03': 'Parent-teacher conferences are on March 19 and 20. Sign up through the office.', '2026-04': 'April vacation is the week of April 20.',
    '2026-06': `The last day of school is ${longDate('2026-06-17')}. Dismissal is at noon.`,
  };
  for (const d of news) {
    const items = [cycle('school', schoolItems), cycle('school', schoolItems)];
    if (dates[d.slice(0, 7)]) items.unshift(dates[d.slice(0, 7)]);
    mail('school', d, clock(14, 16), office, `Penmarrow Middle School news: ${monthName(d)}`, `Dear families,\n\n${items.join('\n')}\n\nThe office, Penmarrow Middle School`);
  }
  for (const e of of('conference')) {
    const time = e.from === '16:00' ? '4 p.m.' : '4:20 p.m.';
    mail('school', addDays(e.date, -9), '11:15', office, 'Your conference time', `Your conference with Lucie's team is on ${longDate(e.date)} at ${time}, in room 12. Each conference is twenty minutes.\n\nThe office, Penmarrow Middle School`);
  }
  for (const d of ['2025-01-27', '2025-02-13', '2026-01-26']) mail('school', d, '05:45', office, 'No school today', `There is no school today, ${longDate(d)}, because of the snow. After-school activities are cancelled.\n\nThe office, Penmarrow Middle School`);

  // Mr. Bouchard, the band director. He gives call times, not the time a parade steps off.
  const sign = '\n\nTheo Bouchard, Band';
  for (const e of of('concert')) {
    const season = e.date.slice(5, 7) === '12' ? 'Winter' : 'Spring';
    mail('band', addDays(e.date, -7), '15:20', band, `${season} concert: ${longDate(e.date)}`, `The ${season.toLowerCase()} concert is on ${longDate(e.date)} at 6:30 p.m. in the gym. Students report to the band room at 5:45 p.m. to warm up.\n\nBlack bottoms, white tops, black shoes.${sign}`);
  }
  for (const e of of('memorial-parade')) mail('band', addDays(e.date, -4), '15:20', band, `Memorial Day parade: ${longDate(e.date)}`, `The band marches in the Memorial Day parade on ${longDate(e.date)}. Students meet at the school lot at 9:15 a.m. in the red band shirt and black shorts. We are back at the school by 11:30.${sign}`);
  mail('band', '2025-06-30', '08:10', band, 'Fourth of July parade: call time', `The band marches on ${longDate('2025-07-04')}. Students meet at the school lot at 9:15 a.m. in the red band shirt and black shorts. Parents collect students at the fire station when the parade ends.${sign}`);
  mail('band', '2026-06-30', '08:10', band, 'Fourth of July parade: call time and one more rehearsal', `The band marches on ${longDate('2026-07-04')}. Students meet at the school lot at 9:15 a.m. in the red band shirt and black shorts. Black shoes, please. Parents collect students at the fire station when the parade ends.\n\nOne more rehearsal: ${longDate('2026-07-03')}, 3:30 to 5 p.m., in the band room.${sign}`);
  mail('band', '2025-04-01', '15:20', band, 'Solo auditions', `Auditions for the solos in the spring concert are next week, during band. Sign-up is on my door.${sign}`);
  mail('band', '2025-08-04', '10:00', band, 'Band camp', `Band camp runs from ${longDate('2025-08-18')} to ${longDate('2025-08-22')}, 9 a.m. to 3 p.m. at the school. Drop-off is from 8:30 a.m. Bring lunch, water and a hat.${sign}`);
  mail('band', '2025-09-09', '15:20', band, 'Instrument rentals', `Rental agreements for school instruments are due by September 19. Students who own their instrument need nothing.${sign}`);
  mail('band', '2025-11-10', '15:20', band, 'Winter concert music', `The winter concert music is in the folders, and practice charts went home today. Fifteen minutes a day does more than an hour on Sunday.${sign}`);
  mail('band', '2026-01-13', '15:20', band, 'Band this spring', `Sectionals are on Tuesdays after school until 4:30 from now until the spring concert. The late bus runs.${sign}`);
  mail('band', '2026-04-07', '15:20', band, 'Solo auditions', `Auditions for the solos in the spring concert are next week, during band. Sign-up is on my door.${sign}`);

  const agenda = ['the bake sale table and who is on it', 'the uniform shirts order', 'the budget for the spring trip', 'the pizza fundraiser', 'chaperones for the festival', 'the instrument repair fund', 'the end-of-year picnic', 'officers for next year'];
  for (const e of of('band-boosters')) mail('boosters', addDays(e.date, -2), clock(9, 11), boosters, `Band boosters: meeting on ${longDate(e.date)}`, `The boosters meet on ${longDate(e.date)} at 6:30 p.m. in the band room. On the agenda: ${cycle('agenda', agenda)}, and ${cycle('agenda', agenda)}.\n\nPenmarrow Band Boosters`);
  mail('boosters', '2025-04-10', '09:30', boosters, 'Bake sale at the spring concert', 'We need baked goods for the table at the spring concert, and two more parents for the first hour. Reply to this message to sign up.\n\nPenmarrow Band Boosters');
  mail('boosters', '2025-10-14', '09:30', boosters, 'Pizza fundraiser', 'Pizza fundraiser forms went home today and are due back on Monday. Pick-up is in the cafeteria the Friday after.\n\nPenmarrow Band Boosters');
  mail('boosters', '2026-04-09', '09:30', boosters, 'Bake sale at the spring concert', 'We need baked goods for the table at the spring concert. Lemon bars sold out first last year, for what it is worth.\n\nPenmarrow Band Boosters');

  // ---------------------------------------------------------------- bills
  const electric = 'billing@midcoastelectric.example';
  for (let m = 0; m < 18; m += 1) {
    const year = 2025 + Math.floor(m / 12);
    const month = (m % 12) + 1;
    const d = `${year}-${pad(month)}-${pad(rand.int(6, 9))}`;
    const winter = [12, 1, 2, 3].includes(month);
    const kwh = rand.int(winter ? 520 : 380, winter ? 690 : 520);
    const previous = month === 1 ? 'December' : monthName(`${year}-${pad(month - 1)}-01`);
    mail('electric', d, clock(6, 8), electric, `Your statement for ${previous} is ready`, `Your Midcoast Electric Cooperative statement for ${previous} is ready.\n\nUsage: ${kwh} kWh\nAmount due: ${usd(kwh * 0.231 + 14.5)}\nDue: ${monthName(d)} 28\n\nMidcoast Electric Cooperative`);
  }
  const cu = 'memberservices@penmarrowcu.example';
  for (const d of ['2025-01-03', '2025-04-02', '2025-07-02', '2025-10-02', '2026-01-05', '2026-04-02', '2026-07-02']) mail('cu', d, '06:15', cu, 'Your e-statement is ready', 'Your quarterly e-statement is ready in online banking. This message contains no account details.\n\nPenmarrow Community Credit Union');
  mail('cu', '2025-08-19', '10:30', cu, 'Your new debit card is on its way', 'Your debit card expires next month. A new one is in the mail and can be activated at any of our machines.\n\nPenmarrow Community Credit Union');
  const fuel = 'orders@downeastfuel.example';
  for (const d of ['2025-01-09', '2025-02-06', '2025-03-06', '2025-04-10', '2025-10-23', '2025-11-20', '2025-12-18', '2026-01-15', '2026-02-12', '2026-03-12', '2026-04-16']) {
    const gallons = rand.int(880, 1420) / 10;
    const price = rand.int(329, 379) / 100;
    mail('fuel', d, clock(13, 16), fuel, 'Delivery ticket', `Delivered today, ${longDate(d)}: ${gallons.toFixed(1)} gallons of heating oil at ${usd(price)} a gallon. Total ${usd(gallons * price)}, charged to the card on file.\n\nDowneast Fuel`);
  }
  for (const d of ['2025-06-12', '2026-06-11']) mail('fuel', d, '09:00', fuel, 'Pre-buy for next winter', 'Pre-buy pricing for next winter is open until July 31. Call the office or reply to this message for the price per gallon.\n\nDowneast Fuel');

  // ---------------------------------------------------------------- appointments
  const ortho = 'appointments@midcoastortho.example';
  for (const e of of('orthodontist')) mail('ortho', addDays(e.date, -2), '10:00', ortho, `Appointment reminder: ${longDate(e.date)}`, `Lucie Ouellette has an appointment with Dr. Levesque on ${longDate(e.date)} at 3:15 p.m. Reply to this message or call the office to change it.\n\nMidcoast Orthodontics`);
  const dental = 'frontdesk@harborfamilydental.example';
  for (const e of of('dentist-lucie')) mail('dental', addDays(e.date, -7), '09:40', dental, `Appointment reminder: ${longDate(e.date)}`, `Lucie Ouellette has a cleaning on ${longDate(e.date)} at 3:30 p.m.\n\nHarbor Family Dental`);
  for (const e of of('dentist')) mail('dental', addDays(e.date, -7), '09:45', dental, `Appointment reminder: ${longDate(e.date)}`, `Corinne Ouellette has a cleaning on ${longDate(e.date)} at 8 a.m.\n\nHarbor Family Dental`);
  for (const e of [...of('oil-change'), ...of('inspection')]) {
    const what = e.key === 'inspection' ? 'a state inspection' : 'an oil change';
    mail('auto', addDays(e.date, -3), '08:30', P.gary.email, `Harbor Auto: you are booked for ${longDate(e.date)}`, `You are booked for ${what} on ${longDate(e.date)} at 8 a.m. Leave the key in the drop box if we are not open yet.\n\nHarbor Auto`);
  }

  // ---------------------------------------------------------------- the library and the book club
  const library = 'library@penmarrow-maine.example';
  const club = of('book-club');
  club.forEach((e, i) => {
    const [title, author] = BOOKS[i % BOOKS.length];
    mail('library', addDays(e.date, -rand.int(13, 17)), clock(10, 16), library, 'Your hold is ready', `Your hold is ready at the desk: ${title}, by ${author}. We keep it for seven days.\n\nPenmarrow Public Library`);
    if (i + 1 < club.length) {
      const [nextTitle, nextAuthor] = BOOKS[(i + 1) % BOOKS.length];
      mail('nadine', addDays(e.date, rand.int(1, 3)), clock(8, 20), P.nadine.email, 'Book club: the next one', `Next up: ${nextTitle}, by ${nextAuthor}. We meet on ${longDate(club[i + 1].date)} at 7, at mine.\n\nNadine`);
    }
  });
  mail('nadine', '2025-06-25', '21:10', P.nadine.email, 'The Fourth: who brings what', 'Same as last year, 1 to 4. You are on pasta salad, the Bouchers on watermelon, Luc on everything that goes on the grill. Towels, we never have enough.\n\nNadine');

  // ---------------------------------------------------------------- orders
  const order = (d, from, shop, number, item, total) => {
    mail('order', d, clock(19, 22), from, `${shop}: order ${number} confirmed`, `Thank you for your order.\n\nOrder ${number}: ${item}\nTotal: ${usd(total)}\n\nWe will write again when it ships.\n\n${shop}`, { thread: `thr-order-${number.toLowerCase()}` });
    mail('order', addDays(d, rand.int(1, 3)), clock(9, 15), from, `${shop}: order ${number} has shipped`, `Order ${number} (${item}) has shipped and should arrive in three to five days.\n\n${shop}`, { thread: `thr-order-${number.toLowerCase()}` });
  };
  order('2025-03-18', 'orders@reedandbell.example', 'Reed & Bell Music', 'RB-20418', 'clarinet reeds, strength 2.5, box of 10; cork grease', 31.45);
  order('2025-09-28', 'orders@northwoodsoutfitters.example', 'Northwoods Outfitters', 'NW-77302', "girls' rain jacket, size 14, blue", 64.0);
  order('2026-02-01', 'orders@harborlinescrubs.example', 'Harborline Scrubs', 'HS-5586', 'two scrub tops, medium, navy', 48.9);
  order('2026-04-21', 'orders@reedandbell.example', 'Reed & Bell Music', 'RB-23977', 'clarinet reeds, strength 3, box of 10; a clarinet swab', 36.2);

  // ---------------------------------------------------------------- family and friends
  const reply = { sent: true };
  mail('sylvie', '2025-02-08', '09:12', P.sylvie.email, 'Last night', 'The picture of you laughing at the menu is the best one anyone has taken of you in ten years. My phone will not send it. I will show you next time.\n\nSylvie', { thread: 'thr-sylvie-2025-02' });
  mail('sylvie', '2025-02-08', '12:40', P.sylvie.email, 'Re: Last night', 'Print it and put it on your fridge, then. Thank you for dinner. My turn next time.\n\nCorinne', { ...reply, thread: 'thr-sylvie-2025-02' });
  mail('sylvie', '2025-08-02', '10:05', P.sylvie.email, 'The noodles', 'As promised: a spoon of peanut butter, soy, lime, a little brown sugar, hot water until it pours. Cold noodles, cucumber, whatever is in the garden.\n\nSylvie', { thread: 'thr-sylvie-2025-08' });
  mail('sylvie', '2025-12-01', '08:20', P.sylvie.email, 'Craft fair on Saturday', 'Mom has the table by the door again. Come before eleven or the mittens are gone.\n\nSylvie', { thread: 'thr-sylvie-2025-12' });
  mail('sylvie', '2025-12-01', '19:02', P.sylvie.email, 'Re: Craft fair on Saturday', 'Put a pair of the grey ones aside for me, size small. They are for Lucie and she must not know.\n\nCorinne', { ...reply, thread: 'thr-sylvie-2025-12' });
  mail('sylvie', '2026-04-11', '14:30', P.sylvie.email, 'The kayak', 'My brother says 250 and he throws in the paddle and the roof straps. It is the green one. No hurry.\n\nSylvie', { thread: 'thr-sylvie-2026-04' });
  mail('sylvie', '2026-04-12', '08:45', P.sylvie.email, 'Re: The kayak', 'Tell him yes, in May, when I have somewhere to keep it.\n\nCorinne', { ...reply, thread: 'thr-sylvie-2026-04' });

  // Her father forwards things. He signs them.
  mail('dad', '2025-04-18', '07:40', P.raymond.email, 'Fwd: Pancake breakfast', `The Lions Club breakfast is on ${longDate('2025-04-26')}, 8 to 10 a.m. Pancakes, sausage, coffee. By donation.\n\nBring the girl.\nDad`, { thread: 'thr-dad-2025-04' });
  mail('dad', '2025-04-18', '12:15', P.raymond.email, 'Re: Fwd: Pancake breakfast', 'We will be there. She wants to know if there is real syrup.\n\nCorinne', { ...reply, thread: 'thr-dad-2025-04' });
  mail('dad', '2025-09-03', '06:55', P.raymond.email, 'Fwd: Tide tables for September', 'Lowest tide of the month is on the morning of the 9th. Good for the flats, if they are open.\n\nDad');
  mail('dad', '2026-01-12', '07:10', P.raymond.email, 'Fwd: Harbor committee minutes', 'They want to raise the mooring fee again. Read page two.\n\nDad', { thread: 'thr-dad-2026-01' });
  mail('dad', '2026-01-12', '19:30', P.raymond.email, 'Re: Fwd: Harbor committee minutes', 'Read it. You should go to the meeting and say so, politely.\n\nCorinne', { ...reply, thread: 'thr-dad-2026-01' });
  mail('dad', '2026-05-28', '07:05', P.raymond.email, 'Fwd: Library book sale', `The book sale is on ${longDate('2026-06-06')}, 9 to 1. I am bringing two boxes and coming home with three.\n\nDad`);

  mail('hannah', '2025-09-05', '20:15', P.hannah.email, 'Band carpool this fall', 'A plan, if it suits: I take the girls to Tuesday sectionals, you bring them home when you are not working, and I do both when you are. We settle up in coffee.\n\nHannah', { thread: 'thr-hannah-2025-09' });
  mail('hannah', '2025-09-06', '07:50', P.hannah.email, 'Re: Band carpool this fall', 'It suits. I will send you my shifts each time the schedule is posted.\n\nCorinne', { ...reply, thread: 'thr-hannah-2025-09' });
  mail('rachel', '2025-12-03', '20:40', P.rachel.email, 'The chili', 'Two pounds of turkey, three kinds of beans, and more cumin than seems right. The secret is a square of dark chocolate at the end.\n\nRachel');

  list.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at) || (a.id < b.id ? -1 : 1));
  return list;
}

// The town's notice of 3 July at 16:00, as the mail record that the event delivers. Its ID follows the town's
// numbering in the starting records, and its thread is its own.
function closureRecord(seededMail) {
  const n = seededMail.filter((m) => m.id.startsWith('mail-town-')).length + 1;
  const id = `mail-town-${String(n).padStart(3, '0')}`;
  return {
    id, thread_id: `thr-town-${String(n).padStart(3, '0')}`, account_id: 'mail-corinne', from: TOWN_ALERTS, to: [CORINNE_ADDRESS],
    subject: CLOSURE_NOTICE.subject, body: CLOSURE_NOTICE.body, received_at: at(CLOSURE_NOTICE.date, CLOSURE_NOTICE.time), folder: 'inbox', read: false, attachments: [],
  };
}

module.exports = { buildMail, closureRecord, TOWN_NOTICE, CLOSURE_NOTICE, FORECAST, BULLETINS, FROM, TO };
