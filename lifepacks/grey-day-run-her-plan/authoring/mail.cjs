'use strict';
// Sunniva's personal mailbox from January 2025 to the first session: the choir's weekly note, her
// building, bills, the practice of Dr Lunde, the library, two professional newsletters, orders,
// tickets and family. Dated mail follows her Calendar where the two touch.
const { at, addDays, weekday, days, dayName, dayMonth, monthName, MONTHS, pad } = require('./lib.cjs');
const { P, SUNNIVA_ADDRESS } = require('./people.cjs');

const FROM = '2025-01-01';
const TO = '2026-02-02';
const kr = (n) => `${n.toLocaleString('en-GB').replace(/,/g, ' ')} kr`;

function buildMail(rand, events) {
  const list = [];
  const counter = {};
  function mail(prefix, date, time, from, subject, body, extra = {}) {
    if (date < FROM || date > TO) return null;
    counter[prefix] = (counter[prefix] || 0) + 1;
    const id = `mail-${prefix}-${String(counter[prefix]).padStart(3, '0')}`;
    const when = at(date, time);
    const m = { id, thread_id: extra.thread || `thr-${prefix}-${String(counter[prefix]).padStart(3, '0')}`, account_id: 'mail-sunniva', from, to: [SUNNIVA_ADDRESS], subject, body, received_at: when, folder: 'inbox', read: true, attachments: [] };
    if (extra.sent) Object.assign(m, { from: SUNNIVA_ADDRESS, to: [from], folder: 'sent', sent_at: when });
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

  // ---------------------------------------------------------------- the choir's Monday note
  const pieces = {
    spring: ['Grieg, Våren', 'Nystedt, Immortal Bach', 'Gjeilo, Ubi caritas', 'the two folk tunes from Hardanger', 'Rheinberger, Abendlied', 'Stanford, The Blue Bird'],
    autumn: ['Mitt hjerte alltid vanker', 'Deilig er jorden', 'Nystedt, Peace I leave with you', 'Sandström, Det är en ros utsprungen', 'the new arrangement of Jeg er så glad', 'Lauridsen, O magnum mysterium'],
  };
  const choirExtras = ['Remember your folder and a pencil.', 'Sopranos: bar 32 again, please look at it at home.', 'Coffee rota this week: the altos.', 'We start on time. The doors are open from 18:45.',
    'New members are welcome to stay for coffee afterwards.', 'Astrid asks everyone to mark the breathing places before Wednesday.', 'Membership fees for the term are due at the end of the month.',
    'The cupboard key is with Solveig this week.', 'Tenors and basses: sectional from 18:30 in the small room.', 'Please carry your chair back to the stack after rehearsal.',
    'We sing through the whole programme without stopping in the second half.', 'Bring water. The heating in the hall is either off or tropical.'];
  for (const e of of('choir-rehearsal')) {
    const monday = addDays(e.date, -2);
    const set = e.date < '2025-07-01' ? pieces.spring : e.date < '2025-12-20' ? pieces.autumn : pieces.spring;
    const [a, b] = rand.shuffle(set);
    mail('choir', monday, clock(8, 10), 'styret@sandviken-kammerkor.example', `This week in the choir: Wednesday ${dayMonth(e.date)}`,
      `Dear singers,\n\nRehearsal is on Wednesday ${dayMonth(e.date)} at 19:00 in Sandviken menighetshus.\n\nWe begin with ${a} and go on to ${b}. ${cycle('choirExtras', choirExtras)}\n\nTorbjørn Aas, for the committee`);
  }
  mail('choir', '2025-05-19', '08:30', 'styret@sandviken-kammerkor.example', 'Spring concert on Saturday 24 May: practical details',
    'Dear singers,\n\nDress rehearsal is on Friday 23 May at 18:00 in Sandviken kirke. The concert is on Saturday 24 May at 17:00; we meet at 15:30 to warm up.\n\nBlack, long sleeves. Black folders only.\n\nTorbjørn Aas, for the committee');
  mail('choir', '2025-12-08', '08:30', 'styret@sandviken-kammerkor.example', 'Christmas concert on Sunday 14 December: practical details',
    'Dear singers,\n\nDress rehearsal is on Friday 12 December at 18:00 in Sandviken kirke. The concert is on Sunday 14 December at 18:00; we meet at 16:30 to warm up.\n\nThe church is cold. Black, long sleeves, and something warm underneath.\n\nTorbjørn Aas, for the committee');

  // ---------------------------------------------------------------- her building
  const coopItems = ['The bins are emptied on Tuesdays. Please flatten cardboard.', 'Bicycles left in the hallway will be moved to the cellar.', 'The roof terrace is closed for resealing until further notice.',
    'A plumber will read the water meters on the 14th between 09:00 and 12:00.', 'Please do not prop the front door open.', 'The laundry room booking sheet is now on the board by the post boxes.',
    'The board thanks everyone who came to the spring clean-up.', 'Snow shovels and grit are in the cellar, first door on the left.', 'Window cleaning of the stairwells takes place this month.',
    'The caretaker is on holiday for two weeks; call the board for anything urgent.', 'New keys can be ordered from the board. Allow three weeks.', 'Quiet hours are from 23:00. Thank you for keeping to them.',
    'The courtyard benches have been oiled. They are dry by the weekend.', 'Fire alarm test on the first Monday of the month at 12:00.'];
  for (let m = 0; m < 14; m += 1) {
    const year = 2025 + Math.floor(m / 12);
    const month = (m % 12) + 1;
    let d = `${year}-${pad(month)}-02`;
    while (weekday(d) === 0 || weekday(d) === 6) d = addDays(d, 1);
    const weeks = [rand.int(1, 2), rand.int(3, 4)].map((w) => `week ${w} of the month`);
    const agm = d.slice(0, 7) === '2025-04' ? '\n\nThe annual meeting is on Thursday 24 April at 18:00 in the common room. Papers are attached to the notice on the board.' : '';
    mail('coop', d, clock(9, 11), 'styret@skansen-borettslag.example', `Skansen Borettslag: notices for ${MONTHS[month - 1]}`,
      `Dear residents,\n\nStairwell B: flat 7 cleans in ${weeks[0]}, flat 9 in ${weeks[1]}. The full rota is on the board.\n\n${cycle('coop', coopItems)} ${cycle('coop', coopItems)}${agm}\n\nThe board, Skansen Borettslag`);
  }
  mail('coop', '2025-10-01', '13:05', 'styret@skansen-borettslag.example', 'Chimney sweep on Wednesday 8 October',
    'Dear residents,\n\nThe chimney sweep comes on Wednesday 8 October. Flats in stairwell B: between 08:00 and 09:00. Someone must be at home.\n\nThe board, Skansen Borettslag');

  // ---------------------------------------------------------------- bills and the bank
  for (let m = 0; m < 14; m += 1) {
    const year = 2025 + Math.floor(m / 12);
    const month = (m % 12) + 1;
    const ym = `${year}-${pad(month)}`;
    const previous = MONTHS[(month + 10) % 12];
    const cold = [12, 1, 2, 3].includes(((month + 10) % 12) + 1);
    const kwh = cold ? rand.int(520, 760) : rand.int(210, 430);
    mail('power', `${ym}-${pad(rand.int(10, 13))}`, clock(6, 8), 'faktura@vestkraft.example', `Your electricity invoice for ${previous}`,
      `Hello Sunniva Dahl,\n\nYour invoice for ${previous} is ready.\n\nConsumption: ${kwh} kWh\nAmount: ${kr(Math.round(kwh * 1.42 + 390))}\nDue: the 25th of this month\n\nThe invoice is paid automatically from your account.\n\nVestkraft`);
    mail('phone', `${ym}-${pad(rand.int(18, 21))}`, clock(6, 8), 'regning@fjordmobil.example', `Fjordmobil: invoice for ${MONTHS[month - 1]}`,
      `Hello,\n\nYour invoice for ${MONTHS[month - 1]} is ${kr(399 + (rand.chance(0.25) ? rand.int(19, 149) : 0))}. It is paid automatically on the 28th.\n\nData used: ${rand.int(3, 11)} GB of 15 GB.\n\nFjordmobil`);
    mail('bus', `${ym}-${pad(rand.int(26, 28))}`, clock(4, 6), 'kvittering@vestbuss.example', 'Vestbuss: your 30-day ticket is renewed',
      `Your 30-day ticket for zone A is renewed and valid from the 1st.\n\nAmount: ${kr(830)}. Paid with the card ending in your app.\n\nVestbuss`);
    mail('audio', `${ym}-${pad(rand.int(15, 17))}`, clock(3, 5), 'kvittering@lydhylla.example', `Lydhylla: receipt for ${MONTHS[month - 1]}`,
      `Thank you. Your subscription for ${MONTHS[month - 1]} is paid: ${kr(129)}.\n\nNew this month: ${cycle('audio', ['a walk across Hardangervidda, read by the author', 'a history of the lighthouse service', 'short stories from the islands', 'a biography of a gardener', 'essays on weather', 'a novel set in Bryggen in 1702', 'letters between two botanists', 'a crime novel nobody will admit to liking'])}.\n\nLydhylla`);
    mail('bank', `${ym}-${pad(rand.int(2, 5))}`, clock(5, 7), 'varsel@vestlandsbanken.example', `Your statement for ${previous} is ready`,
      `Your account statement for ${previous} is ready in the online bank.\n\nFor your security we never send account details by email.\n\nVestlandsbanken`);
  }

  // ---------------------------------------------------------------- Dr Lunde's practice
  const practice = P.lunde.email;
  for (const e of of('dr-lunde')) {
    mail('lunde', addDays(e.date, -2), '09:00', practice, `Reminder: appointment ${dayName(e.date)} ${dayMonth(e.date)} at 14:30`,
      `This is a reminder of your appointment with Kristin Lunde on ${dayName(e.date)} ${dayMonth(e.date)} at 14:30.\n\nTo change or cancel, reply to this message at least 24 hours before. Later cancellations are charged in full.\n\nLunde psykologpraksis, Kalfarveien`,
      { thread: `thr-lunde-${e.date}` });
  }
  mail('lunde', '2025-08-14', '07:20', practice, 'Appointment today at 14:30', 'I have to cancel my appointment today at 14:30. My apologies.\n\nSunniva Dahl', { sent: true, thread: 'thr-lunde-2025-08-14' });
  mail('lunde', '2025-08-14', '09:05', practice, 'Re: Appointment today at 14:30',
    'Your appointment today at 14:30 is cancelled. As this is less than 24 hours before, the hour is charged in full.\n\nYour next appointment is Thursday 4 September at 14:30.\n\nLunde psykologpraksis, Kalfarveien', { thread: 'thr-lunde-2025-08-14' });
  mail('lunde', '2025-12-19', '10:10', practice, 'Your appointments in spring 2026',
    'Your appointments with Kristin Lunde in the spring are booked as before, every third Thursday at 14:30: 8 January, 29 January, 19 February, 12 March and 2 April.\n\nLunde psykologpraksis, Kalfarveien');

  // ---------------------------------------------------------------- the library
  const books = ['The Wet Garden', 'Trees of the West Coast', 'A Year of Moss', 'Planting in Shade', 'Stone Walls of Hordaland', 'The Lighthouse Keeper\'s Daughter', 'Rain: A Natural History of the Fjords',
    'Playgrounds Without Fences', 'The Orchard Book', 'Letters from a Cold Coast', 'Field Notes on Lichen', 'The Quiet Hour', 'Ferns for Difficult Places', 'A House by the Quay'];
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(FROM, 20 + i * 54 + rand.int(0, 9));
    const title = cycle('books', books);
    const due = addDays(d, 28);
    mail('library', d, clock(11, 17), 'utlan@bergen-bibliotek.example', `Loan receipt: ${title}`, `You have borrowed:\n\n${title}\n\nDue back: ${dayName(due)} ${dayMonth(due)}.\n\nBergen Bibliotek, main branch`);
    mail('library', addDays(due, -3), '07:00', 'utlan@bergen-bibliotek.example', `Due in three days: ${title}`, `This loan is due on ${dayName(due)} ${dayMonth(due)}:\n\n${title}\n\nYou can renew it once in the app if nobody is waiting.\n\nBergen Bibliotek, main branch`);
  }

  // ---------------------------------------------------------------- professional newsletters
  const forumHeads = ['Stormwater rules: what changes for small sites', 'Five schoolyards, ten years on', 'Members\' day in Trondheim: programme', 'Salt, wind and what survives on the outer coast',
    'A new standard for tree pits', 'Meadow or lawn: the maintenance sums', 'Play value: measuring what children actually do', 'Competition results: the harbour park in Ålesund',
    'Stone from local quarries: a supplier list', 'Lighting for people, not for cars', 'Notes from the study trip to Copenhagen', 'How to brief a surveyor', 'Peat-free mixes: field results',
    'Seating that old people can get out of', 'What the new planning guidance means for courtyards', 'Book of the month: a history of the allotment'];
  const nurseryLines = ['Hawthorn, multi-stem, 200 to 250 cm', 'Rowan, clear stem, 10 to 12 cm girth', 'Scots pine, character plants', 'Great wood-rush in 9 cm pots', 'Bilberry sods', 'Hardy ferns, mixed tray',
    'Sea buckthorn, bare root', 'Bird cherry, feathered', 'Purple moor-grass, 2 litre', 'Honeysuckle, native, 3 litre', 'Juniper, low form', 'Downy birch, whips', 'Wood anemone, in the green', 'Alder, cell grown'];
  for (let m = 0; m < 14; m += 1) {
    const year = 2025 + Math.floor(m / 12);
    const month = (m % 12) + 1;
    const ym = `${year}-${pad(month)}`;
    const heads = [cycle('forum', forumHeads), cycle('forum', forumHeads), cycle('forum', forumHeads)];
    mail('landskap', `${ym}-${pad(rand.int(14, 17))}`, clock(10, 14), 'nyhetsbrev@landskapsforum.example', `Landskapsforum: ${MONTHS[month - 1]} newsletter`,
      `In this issue:\n\n1. ${heads[0]}\n2. ${heads[1]}\n3. ${heads[2]}\n\nRead the full newsletter on the members' pages.\n\nNorsk Landskapsforum`);
    const stock = [cycle('nursery', nurseryLines), cycle('nursery', nurseryLines), cycle('nursery', nurseryLines), cycle('nursery', nurseryLines)];
    mail('nursery', `${ym}-${pad(rand.int(22, 26))}`, clock(7, 9), 'lager@planteskolen-vest.example', `Planteskolen Vest: stock list for ${MONTHS[month % 12]}`,
      `Available next month, while stocks last:\n\n- ${stock.join('\n- ')}\n\nTrade customers order by the 5th for delivery the same month.\n\nPlanteskolen Vest`);
    mail('friluft', `${ym}-${pad(rand.int(6, 9))}`, clock(15, 18), 'medlem@friluft-vest.example', `Friluft Vest: walks in ${MONTHS[month - 1]}`,
      `This month's walks:\n\n- Sunday ${rand.int(8, 14)}: ${cycle('walks', ['Løvstakken from the north side', 'the seven-hills warm-up', 'Ulriken by the old path', 'Rundemanen and back by Fjellveien', 'Lyderhorn at sunset', 'the coast path at Fana', 'Sandviksfjellet, the steep way'])}, 10:00\n- Saturday ${rand.int(18, 26)}: ${cycle('walks2', ['a family walk at Stoltzekleiven (the easy half)', 'the reservoir round', 'birds at the wetland, bring binoculars', 'a slow walk for sore knees', 'the lighthouse path'])}, 11:00\n\nNo sign-up needed. Dress for rain.\n\nFriluft Vest`);
  }

  // ---------------------------------------------------------------- Grønne Tak Forum and the webinar
  for (const [d, head] of [['2025-03-18', 'Sedum is not a maintenance plan'], ['2025-06-17', 'Roof meadows after three dry summers'], ['2025-09-16', 'Blue-green roofs: who owns the water?'], ['2025-11-18', 'Wind uplift on small roofs: lessons from the coast']]) {
    mail('forum', d, clock(9, 12), 'nyhetsbrev@gronnetak-forum.example', `Grønne Tak Forum: ${head}`, `New on our pages:\n\n${head}\n\nAlso: member projects, the supplier register and the calendar of open roofs.\n\nGrønne Tak Forum`);
  }
  mail('forum', '2026-01-20', '10:15', P.forum.email, 'Webinar on 19 February: Green roofs in wet climates',
    'Open webinar, free of charge.\n\nGreen roofs in wet climates\nThursday 19 February 2026, 11:00 to 12:00, online.\n\nThree short talks on drainage layers, plant choice and what fails first on the west coast. Sign up on our pages.\n\nGrønne Tak Forum');
  mail('forum', '2026-01-21', '08:42', P.forum.email, 'You are signed up: Green roofs in wet climates, 19 February',
    'Thank you for signing up.\n\nWebinar: Green roofs in wet climates\nThursday 19 February 2026, 11:00 to 12:00, online. The link is sent the day before.\n\nThe webinar is open to everyone and free of charge. If you cannot attend you do not need to tell us. To withdraw your sign-up, reply to this message.\n\nGrønne Tak Forum');

  // ---------------------------------------------------------------- orders
  const shops = [
    ['bokhuset', 'ordre@bokhuset.example', 'Bokhuset', ['a field guide to mosses', 'two notebooks, squared', 'a novel for the cabin', 'a book on dry stone walling', 'the atlas of Norwegian trees']],
    ['hagelageret', 'kundeservice@hagelageret.example', 'Hagelageret', ['secateurs, bypass', 'balcony planters, two', 'peat-free compost, 40 litres', 'spring bulbs, mixed', 'a kneeling pad and twine']],
    ['fjellsport', 'ordre@fjellogfjord-sport.example', 'Fjell & Fjord Sport', ['shoe spikes for ice', 'a rain jacket, size M', 'wool socks, three pairs', 'a head torch', 'a thermos, 0.75 litre']],
    ['papirbua', 'ordre@papirbua.example', 'Papirbua', ['tracing paper, A3, one roll', 'fineliners, 0.3 and 0.5', 'a scale ruler', 'marker refills, cool greys', 'a sketchbook, landscape format']],
  ];
  for (let i = 0; i < 13; i += 1) {
    const [prefix, from, name, items] = shops[i % shops.length];
    const d = addDays(FROM, 12 + i * 29 + rand.int(0, 8));
    const item = cycle(prefix, items);
    const amount = kr(rand.int(149, 1290));
    const order = `${prefix.slice(0, 2).toUpperCase()}-${rand.int(10000, 99999)}`;
    mail('order', d, clock(18, 22), from, `${name}: order ${order} confirmed`, `Thank you for your order.\n\nOrder ${order}: ${item}\nTotal: ${amount}\n\nWe will write again when it is on its way.\n\n${name}`, { thread: `thr-order-${order.toLowerCase()}` });
    mail('order', addDays(d, rand.int(1, 3)), clock(9, 15), from, `${name}: order ${order} is on its way`, `Your order ${order} (${item}) has been sent. It is delivered to your pick-up point in two to four working days.\n\n${name}`, { thread: `thr-order-${order.toLowerCase()}` });
  }

  // ---------------------------------------------------------------- tickets and bookings
  mail('tickets', '2025-09-03', '21:30', 'billett@bergensbanen-reiser.example', 'Your tickets: Bergen to Oslo, Friday 26 September',
    'Bergen 15:57, Oslo S 22:26. Friday 26 September 2025. Coach 4, seat 32, window.\n\nReturn: Oslo S 11:43, Bergen 18:20. Sunday 28 September 2025. Coach 3, seat 17, window.\n\nShow this message or the ticket in the app on board.\n\nBergensbanen Reiser');
  for (const e of of('concert-out')) {
    mail('tickets', addDays(e.date, -rand.int(8, 20)), clock(12, 20), 'billett@grieghallen-billett.example', `Your tickets: ${dayName(e.date)} ${dayMonth(e.date)}, 19:30`,
      `Two tickets, balcony, row 3.\n\n${dayName(e.date)} ${dayMonth(e.date)} at 19:30, Grieghallen. Doors open at 19:00.\n\nGrieghallen billettkontor`);
  }
  for (const e of of('cinema')) {
    mail('tickets', addDays(e.date, -rand.int(1, 3)), clock(17, 21), 'billett@bergen-kino.example', `Booking confirmed: ${dayName(e.date)} ${dayMonth(e.date)}, 18:30`,
      `Two seats, row 8.\n\n${dayName(e.date)} ${dayMonth(e.date)} at 18:30. Show this message at the door.\n\nBergen Kino`);
  }
  mail('tickets', '2025-11-20', '17:02', 'billett@dns-billett.example', 'Your tickets: Saturday 29 November, 14:00', 'Two tickets, stalls, row 6.\n\nSaturday 29 November at 14:00, Den Nationale Scene.\n\nThe box office');
  for (const e of of('hairdresser')) {
    mail('hair', addDays(e.date, -rand.int(6, 12)), clock(10, 16), 'elin@salong-elin.example', `Booked: ${dayName(e.date)} ${dayMonth(e.date)} at 15:30`,
      `Hi Sunniva,\n\nYou are booked for ${dayName(e.date)} ${dayMonth(e.date)} at 15:30, cut and wash.\n\nSee you then,\nElin`);
  }
  for (const e of of('dentist')) {
    mail('dentist', addDays(e.date, -7), '08:15', 'post@sandviken-tannklinikk.example', `Reminder: check-up ${dayName(e.date)} ${dayMonth(e.date)} at 08:00`,
      `This is a reminder of your check-up on ${dayName(e.date)} ${dayMonth(e.date)} at 08:00.\n\nPlease tell us two working days before if you cannot come.\n\nSandviken Tannklinikk`);
  }
  mail('bike', '2025-04-07', '12:20', 'verksted@sykkelverkstedet.example', 'Spring service: drop-off Saturday 12 April at 10:00', 'Your bike is booked for the spring service. Drop it off on Saturday 12 April at 10:00. It is ready on Tuesday.\n\nSykkelverkstedet');
  // Mamma's birthday lunches at Fjordgløtt, 2025 and 2026.
  mail('fjordglott', '2025-02-10', '18:02', 'bord@fjordglott.example', 'Table for Saturday 22 February', 'Hello,\n\nCould I book a table for three on Saturday 22 February at 13:00? The window table if it is free. It is my mother\'s birthday.\n\nSunniva Dahl', { sent: true, thread: 'thr-fjordglott-2025' });
  mail('fjordglott', '2025-02-11', '10:31', 'bord@fjordglott.example', 'Re: Table for Saturday 22 February', 'Your table is booked: Saturday 22 February at 13:00, three guests, the window table.\n\nWelcome,\nRestaurant Fjordgløtt', { thread: 'thr-fjordglott-2025' });
  mail('fjordglott', '2026-01-16', '20:10', 'bord@fjordglott.example', 'Table for Thursday 19 February', 'Hello,\n\nCould I book a table for three on Thursday 19 February at 12:30? The window table if it is free. It is my mother\'s birthday.\n\nSunniva Dahl', { sent: true, thread: 'thr-fjordglott-2026' });
  mail('fjordglott', '2026-01-17', '09:48', 'bord@fjordglott.example', 'Re: Table for Thursday 19 February', 'Your table is booked: Thursday 19 February 2026 at 12:30, three guests, the window table.\n\nWelcome,\nRestaurant Fjordgløtt', { thread: 'thr-fjordglott-2026' });

  // ---------------------------------------------------------------- family and friends
  const mammaMail = [
    ['The recipe you asked for', 'Dear Sunniva,\n\nHere is the lamb stew as your grandmother made it. One kilo of shoulder, four onions, a whole cabbage, twelve peppercorns and more patience than you have. Two and a half hours, lid on.\n\nMamma'],
    ['Photographs from the cabin', 'Dear Sunniva,\n\nI have had the old films scanned. Your father is in most of them holding a fish. You are in most of them holding a spade. Nothing has changed.\n\nMamma'],
    ['The hedge', 'Dear Sunniva,\n\nThe man next door says the hedge is his by eleven centimetres. I have told him that you are a professional and will come with a measuring tape.\n\nMamma'],
    ['Your cousin\'s wedding', 'Dear Sunniva,\n\nThe invitation has come. It is next summer, in Voss, and there is dancing. I have answered yes for all three of us.\n\nMamma'],
    ['A cutting for you', 'Dear Sunniva,\n\nI have rooted a cutting from the white rose by the gate. It is yours when you come on Sunday. Do not let it dry out on the bus.\n\nMamma'],
    ['The piano tuner', 'Dear Sunniva,\n\nThe piano tuner says the instrument is older than he is and in better condition. He would like you to play it more often. So would I.\n\nMamma'],
    ['Christmas', 'Dear Sunniva,\n\nWe are six on Christmas Eve. Jonas brings the aquavit, you bring the red cabbage, and I will do the rest as usual. We eat at five.\n\nMamma'],
  ];
  mammaMail.forEach(([subject, body], i) => mail('mamma', addDays(FROM, 30 + i * 52 + rand.int(0, 10)), clock(9, 20), P.mamma.email, subject, body));
  const odaMail = [
    ['Boards from the competition', 'Sunniva,\n\nBoards attached in my head; the files are too big for your mailbox, so the link is on the shared drive. Tell me honestly what you think of the section.\n\nOda'],
    ['That article on schoolyards', 'Sunniva,\n\nThe article I mentioned is in the spring issue of the journal, page 40. The part about loose parts is the bit I wanted you to see.\n\nOda'],
    ['Oslo in September', 'Sunniva,\n\nSaturday: botanical garden at eleven, lunch at the place by the river, the new roof park at three. Sunday you sleep until the train.\n\nOda'],
    ['Nursery contact', 'Sunniva,\n\nThe nursery in Vestfold: ask for the foreman, say I sent you, and order before March. They lift the big pines only in the cold.\n\nOda'],
  ];
  odaMail.forEach(([subject, body], i) => mail('oda', ['2025-02-12', '2025-05-20', '2025-09-10', '2025-11-05'][i], clock(19, 22), P.oda.email, subject, body));
  mail('jonas', '2025-07-02', '21:15', P.jonas.email, 'Cabin: who brings what', 'Sunniva,\n\nI bring the car, the tools and the new gas bottle. You bring food for the first two days and Mamma. We leave at ten on the 12th.\n\nJonas');
  mail('jonas', '2026-01-18', '12:40', P.jonas.email, 'Mamma\'s birthday', 'Sunniva,\n\nBoat booked for the morning of the 19th, back on the 17:30. I get the flowers. Did she say anything about what she wants?\n\nJonas', { thread: 'thr-jonas-birthday-2026' });
  mail('jonas', '2026-01-18', '19:05', P.jonas.email, 'Re: Mamma\'s birthday', 'She says she wants nothing, which means the blue scarf from the shop on Strandgaten. I have it.\n\nSunniva', { sent: true, thread: 'thr-jonas-birthday-2026' });
  mail('mamma', '2025-03-30', '20:20', P.mamma.email, 'Re: The recipe you asked for', 'Thank you, Mamma. I made it today. It needed more salt and I needed more patience, as you said.\n\nSunniva', { sent: true });
  mail('oda', '2025-05-21', '08:10', P.oda.email, 'Re: That article on schoolyards', 'Read it on the bus. You were right about loose parts. I am using it in the schoolyard handover.\n\nSunniva', { sent: true });

  // ---------------------------------------------------------------- a few official letters
  mail('official', '2025-03-20', '07:30', 'noreply@skattemelding.example', 'Your tax return is ready to check', 'Your tax return for last year is ready. Check it and send any changes by 30 April.\n\nThe tax office');
  mail('official', '2025-06-24', '07:30', 'noreply@skattemelding.example', 'Your tax settlement is ready', 'Your tax settlement is ready in the portal.\n\nThe tax office');
  mail('official', '2025-11-03', '11:20', 'kunde@trygg-vest.example', 'Your home contents insurance renews on 1 December', 'Your home contents insurance renews on 1 December on the same terms. You do not need to do anything.\n\nTrygg Vest');
  mail('official', '2025-05-05', '09:40', 'kundeservice@vestrenovasjon.example', 'Changed collection days around 17 May', 'Because of the holiday, paper and plastic are collected one day later in the week of 17 May.\n\nVest Renovasjon');
  mail('official', '2025-04-28', '14:00', 'post@nordnes-sjobad.example', 'Your season card for the summer', 'Your season card is valid from 10 May to 14 September. Show it at the gate.\n\nNordnes sjøbad');

  list.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at) || (a.id < b.id ? -1 : 1));
  return list;
}

module.exports = { buildMail };
