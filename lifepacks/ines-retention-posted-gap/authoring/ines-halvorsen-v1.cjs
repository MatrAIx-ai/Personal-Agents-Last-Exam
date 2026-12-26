'use strict';
// Persona pack for ines-halvorsen-v1: people, contacts, messages, tasks and notes from 2025-01-06 up to a cutoff.
// Deterministic (fixed seed, no model calls). All people, businesses, piano makes, films and amounts are invented.
// The task's own records are added by build-workspace.cjs.

// ---------------------------------------------------------------- time (America/Chicago)
function dstRange(y) { // second Sunday of March, first Sunday of November
  const sun = (m, n) => { const d = new Date(Date.UTC(y, m, 1)); const first = (7 - d.getUTCDay()) % 7 + 1; return first + 7 * (n - 1); };
  return [Date.UTC(y, 2, sun(2, 2), 8), Date.UTC(y, 10, sun(10, 1), 7)];
}
function offsetFor(date, hm) {
  const [y, mo, d] = date.split('-').map(Number); const [h, mi] = hm.split(':').map(Number);
  const approx = Date.UTC(y, mo - 1, d, h + 6, mi); const [a, b] = dstRange(y);
  return approx >= a && approx < b ? '-05:00' : '-06:00';
}
const ctTime = (date, hm) => date + 'T' + hm + ':00' + offsetFor(date, hm);
function ctDate(at) { const ms = Date.parse(at); for (const off of [5, 6]) { const x = new Date(ms - off * 3600e3); const ds = x.toISOString().slice(0, 10); const hm = x.toISOString().slice(11, 16); if (offsetFor(ds, hm) === '-0' + off + ':00') return ds; } return new Date(ms - 6 * 3600e3).toISOString().slice(0, 10); }
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (date) => new Date(date + 'T12:00:00Z').getUTCDay();

// ---------------------------------------------------------------- deterministic random
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261104);
const pick = (arr, r = R) => arr[Math.floor(r() * arr.length)];
const hm = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');

// Draws without repeats until the list is used up, then reshuffles, so a phrase does not cluster.
const deck = (list, r = R) => { let left = []; return () => { if (!left.length) left = list.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); return left.pop(); }; };
const int = (lo, hi, r = R) => lo + Math.floor(r() * (hi - lo + 1));

const START = '2025-01-06';
const END = '2026-12-01';
const OWNER = 'person-ines';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d) => DAYS[dow(d)] + ', ' + MONTHS[Number(d.slice(5, 7)) - 1] + ' ' + Number(d.slice(8));
const monthName = (d) => MONTHS[Number(d.slice(5, 7)) - 1];
const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
const clock = (t) => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm'); };

// ---------------------------------------------------------------- people
const FIRST = ['Agnes','Bram','Celeste','Dario','Edda','Faris','Greta','Hollis','Ilka','Joachim','Kaija','Lionel','Maren','Nils','Odile','Per','Quinn','Rosalind','Soren','Talia','Ulla','Viggo','Wren','Yusuf','Zelda','Ansel','Birgit','Cormac','Delphine','Elio','Freya','Gunnar','Hedda','Ivo','Jutta','Kasimir',
  'Linnea','Matthias','Noor','Osric','Pernille','Rafe','Signe','Tobias','Una','Verner','Willa','Yara','Anders','Beatrix','Caspian','Dagny','Emrys','Fenna','Gideon','Hanne','Idris','Jorunn','Knut','Leocadia','Magnus','Nerys'];
const LAST = ['Aaberg','Brekke','Castellan','Dunmore','Eklund','Fairweather','Gravelle','Hesketh','Ingram','Juhl','Kettering','Lindgren','Marchetti','Nordahl','Ostrow','Pruitt','Quarles','Rasmussen','Stavros','Tolliver','Underhill','Varga','Westergaard','Ystad','Zabel','Abernathy','Brightwater','Corliss','Dahlberg','Engstrom','Falkner','Grieve','Holloway','Iversen','Jessup','Kilgore'];
const INSTITUTIONS = [
  ['Larchmere Montessori', 'Marisol Ferreira', 'office manager'], ['Tamarack Bay Elementary', 'Oren Pask', 'facilities'],
  ['Ninebark Lutheran Church', 'Hilde Sorensen', 'music director'], ['St. Brendan of the Lakes', 'Callum Reyes', 'parish office'],
  ['Harborline Community Theater', 'Juno Albrecht', 'stage manager'], ['Agate Bay Music Studio', 'Lev Moravec', 'owner'],
  ['Cobblestone Chapel', 'Ruth Okafor', 'administrator'], ['Thistledown School', 'Petra Vance', 'music teacher'],
];
const UPRIGHTS = ['Halden U2 upright', 'Kestrel K-30 upright', 'Bellweather studio', 'Orrin console', 'Tamsin spinet'];
const GRANDS = ['Aldermere M grand', 'Corvane 156 grand', 'Aldermere B grand', 'Lindqvist A grand'];
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const people = [{ person_id: OWNER, name: 'Ines Halvorsen' }];
const contacts = [];
const r2 = rng(77);
let phoneN = 50; // 218-555-0100 to 0199 is the fictional range; 0148 and 0149 are Dov and Pia
const phone = () => '+1-218-555-01' + String(phoneN++ % 100).padStart(2, '0');
function addContact(p, { org = '', group = 'clients', note = '', phones, email, created }) {
  people.push({ person_id: p.person_id, name: p.name });
  contacts.push({ person_id: p.person_id, display_name: p.name, organization: org, groups: [group], notes: note, phones: phones || [phone()], emails: email ? [email] : [], created });
}
const DAY1 = '2025-01-06T09:00:00-06:00';
addContact({ person_id: 'person-dov', name: 'Dov Amsel' }, { group: 'family', note: 'Spouse. ICU nurse at Whitepine Regional, night shifts.', phones: ['+1-218-555-0148'], created: DAY1 });
addContact({ person_id: 'person-pia', name: 'Pia Amsel-Halvorsen' }, { group: 'family', note: 'Daughter, 15. Youth hockey (Tamaracks U16).', phones: ['+1-218-555-0149'], created: DAY1 });
const CLIENTS = []; // 62 households and 8 institutions; 34 households book by message, the others by phone
FIRST.forEach((first, i) => {
  const name = first + ' ' + LAST[(i * 7 + Math.floor(i / 36)) % LAST.length];
  const piano = pick(r2() < 0.65 ? UPRIGHTS : GRANDS, r2);
  const c = { person_id: 'person-' + slug(name), name, piano, kind: 'household', every: pick([6, 6, 12, 12, 12, 12], r2), thread: i < 34 };
  CLIENTS.push(c);
  addContact(c, { note: 'Piano: ' + piano + '. Tunes every ' + c.every + ' months.' + (c.thread ? '' : ' Books by phone.'), email: slug(name).replace(/-/g, '.') + '@postbox.example', created: ctTime(addDays(START, int(0, 40, r2)), '10:00') });
});
for (const [org, name, role] of INSTITUTIONS) {
  const c = { person_id: 'person-' + slug(name), name, org, kind: 'institution', every: 3, thread: true, piano: pick([UPRIGHTS[0], UPRIGHTS[1], UPRIGHTS[2], GRANDS[2]], r2) };
  CLIENTS.push(c);
  addContact(c, { org, note: org + ' (' + role + '). Piano: ' + c.piano + '.', email: slug(name).split('-')[0] + '@' + slug(org).replace(/-/g, '') + '.example', created: '2025-01-08T09:00:00-06:00' });
}
const STUDENTS = [['Lotte', 'Annika Thorvald'], ['Emil', 'Rurik Pell'], ['Saskia', 'Mirela Voss'], ['Jonah', 'Tess Calloway']];
for (const [kid, name] of STUDENTS) addContact({ person_id: 'person-' + slug(name), name }, { group: 'students', note: 'Parent of ' + kid + ' (beginner lessons, Wednesdays at the house).', email: slug(name).replace('-', '.') + '@postbox.example', created: '2025-01-07T18:00:00-06:00' });
addContact({ person_id: 'person-coach-brandt', name: 'Coach Wendell Brandt' }, { org: 'Tamaracks U16', group: 'family', note: 'Pia\'s hockey coach.', created: '2025-01-09T18:00:00-06:00' });
addContact({ person_id: 'person-dentist', name: 'Dr. Amara Lindqvist' }, { org: 'Canal Street Dental', group: 'family', note: 'Family dentist.', created: '2025-01-09T18:05:00-06:00' });
// Stores: name, id, order prefix, days between orders, items with a price range in dollars.
const STORES = [
  ['Bramblemart', 'store-bramblemart', 'BM', 44, [['paper towels and detergent', 24, 58], ['printer paper, 5 reams', 31, 46], ['storage bins', 28, 74], ['a desk lamp', 32, 69], ['school supplies', 22, 88], ['a space heater', 58, 119], ['coffee filters and batteries', 14, 37], ['a label maker and tape', 39, 64], ['a folding table', 62, 98]]],
  ['Ferrous Hardware', 'store-ferrous', 'FH', 52, [['wood glue and clamps', 34, 92], ['a shop vac filter', 18, 34], ['screwdriver set', 42, 86], ['sandpaper and finishing oil', 26, 61], ['LED work light', 48, 99]]],
  ['Arrowhead Piano Supply', 'store-arrowhead', 'AP', 42, [['bass strings set', 180, 340], ['hammer felts', 95, 260], ['key bushing cloth', 38, 74], ['center pins', 22, 58], ['damper felts', 64, 148], ['a set of replacement hammers', 380, 640], ['humidity control kit', 290, 460]]],
  ['Quickbite', 'store-quickbite', 'QB', 42, [['dinner delivery', 27, 62], ['lunch delivery', 14, 29]]],
  ['Northpine Pharmacy', 'store-northpine', 'NP', 46, [['prescription refill', 10, 35], ['allergy medicine', 14, 32], ['first aid supplies', 18, 41]]],
  ['Lakeside Outfitters', 'store-lakeside', 'LO', 88, [['hockey socks and tape', 24, 52], ['winter gloves', 38, 84], ['a rain shell', 92, 168], ['insulated boots', 118, 210]]],
  ['Fernwood Books', 'store-fernwood', 'FB', 78, [['two paperbacks', 24, 39], ['a piano method book', 13, 26], ['sheet music, three titles', 31, 58]]],
  ['Copperkettle Grocery', 'store-copperkettle', 'CK', 34, [['weekly groceries', 94, 212], ['groceries and dog food', 118, 236]]],
  ['Superior Parcel Shipping', 'store-superior-parcel', 'SP', 70, [['two parcels, ground', 24, 58], ['piano action, insured', 96, 188], ['one parcel, 2-day', 19, 44]]],
  ['Halyard Office Supply', 'store-halyard', 'HO', 92, [['toner and envelopes', 78, 142], ['invoice forms', 34, 66], ['a filing cabinet', 148, 229]]],
  ['Tansy & Rook Garden', 'store-tansy', 'TR', 110, [['bulbs and potting soil', 36, 78], ['hand tools and gloves', 34, 72], ['a planter and potting mix', 28, 64]]],
  ['Marquee Cinemas', 'store-marquee', 'MQ', 38, []],
];
for (const [name, id] of STORES) addContact({ person_id: 'person-' + id, name: name + ' (notifications)' }, { org: name, group: 'stores', note: 'Automated order and account updates.', phones: [], created: DAY1 });

// ---------------------------------------------------------------- films and Sunday outings
const FILM_A = ['Harbor','Lantern','Copper','Glass','Iron','Quiet','Paper','Salt','Silver','Winter','Hollow','Northern','Amber','Cedar','Distant','Burning','Last','Small','Seventh','Velvet','Crooked','Golden','Wild','Stone'];
const FILM_B = ['Lights','Keeper','Orchard','Harbor','Run','Hours','Moons','Ferry','Tide','Season','Sparrow','Road','Garden','Signal','Country','Mile','Shore','Letters','Kingdom','Bridge','Fields','Weather','Echo','Line'];
const filmPool = [];
const rf = rng(4242);
while (filmPool.length < 120) {
  const a = pick(FILM_A, rf); const b = pick(FILM_B, rf); const t = (rf() < 0.3 ? 'The ' : '') + a + ' ' + b;
  if (a !== b && !filmPool.some((f) => f.replace(/^The /, '') === a + ' ' + b)) filmPool.push(t);
}
const outings = [];
for (let d = '2025-01-12', i = 0; d < END; d = addDays(d, 7)) {
  if (R() < 0.62) outings.push({ date: d, film: filmPool[i++], where: R() < 0.9 ? 'Marquee 12' : pick(['Northlight Cinema', 'Breakwater 6, Superior', 'Tin Lantern, Minneapolis']), time: pick(['16:30', '18:45', '19:00', '19:15', '19:30']) });
}

// ---------------------------------------------------------------- generators
function buildAll() {
  const msgs = []; const convs = []; const tasks = []; const orders = []; const invoices = [];
  const conv = (id, title, others) => { convs.push({ id, title, participant_ids: [OWNER, ...others], archived: false }); return id; };
  const msg = (conversation_id, author, at, text) => msgs.push({ conversation_id, author, at, text });
  const later = (d, n) => DAYS[dow(addDays(d, n))];
  // family thread
  const fam = conv('conv-family', 'Family', ['person-dov', 'person-pia']);
  const family = deck([
    ['person-dov', (d) => 'On nights ' + later(d, 1) + ' and ' + later(d, 2) + '. Roster is in the shared folder.'], ['person-dov', () => 'Picked up milk and dog food.'],
    ['person-dov', () => 'Sleeping till 2, phone on silent.'], ['person-dov', (d) => 'Swapped my ' + later(d, 3) + ' night with Kemi.'],
    ['person-dov', () => 'Long shift. Back around 8:30.'], ['person-dov', () => 'Soup is in the fridge, just needs heating.'], ['person-dov', (d) => 'I am off ' + later(d, 2) + ', can do the school run.', 'term'],
    ['person-dov', () => 'Whose turn is it to walk the dog?'], ['person-dov', () => 'Car is making that noise again. I will call the garage.'], ['person-dov', () => 'Left my badge on the counter, can someone check?'],
    ['person-dov', (d) => 'My sister is in town ' + later(d, 4) + '. Dinner here?'], ['person-dov', () => 'Took the recycling out already.'],
    ['person-pia', () => 'Practice runs late tonight, can someone pick me up at 8?', 'hockey'], ['person-pia', () => 'Away game Saturday, bus leaves at 7am.', 'hockey'], ['person-pia', (d) => 'Can Maya sleep over ' + later(d, 2) + '?'],
    ['person-pia', () => 'Need $20 for the team fundraiser.', 'hockey'], ['person-pia', () => 'Got a B+ on the chem test!', 'term'], ['person-pia', () => 'Forgot my skates. Can anyone drop them at the rink?', 'hockey'],
    ['person-pia', () => 'Staying at the library till 5.', 'term'], ['person-pia', () => 'We won 3-2!!', 'hockey'], ['person-pia', () => 'Is there anything to eat that is not soup'], ['person-pia', (d) => 'Permission slip is due ' + later(d, 1) + ', it is on the table.', 'term'],
    ['person-pia', () => 'My phone is at 4 percent, I am at Maya\'s.'], ['person-pia', () => 'Can we get a second dog? Asking for a friend.'],
    [OWNER, () => 'I can take Pia, I am done at Ninebark by 5.', 'term'], [OWNER, () => 'Movie Sunday? I will check what is on at Marquee.'], [OWNER, (d) => 'Dentist for Pia is ' + later(d, 3) + ' at 3:40.'],
    [OWNER, () => 'Running late, the tuning at the school ran long.', 'term'], [OWNER, () => 'Groceries are ordered, delivery between 5 and 6.'], [OWNER, () => 'Home by 6. Pasta tonight.'], [OWNER, () => 'The studio is in use until 4:30, lessons today.', 'term'],
    [OWNER, (d) => 'I have a job in Two Harbors ' + later(d, 1) + ', back by dinner.'], [OWNER, () => 'Please move the car out of the driveway before 9.'], [OWNER, () => 'Pia, your coach called about the carpool. Call him back?', 'hockey'],
    [OWNER, () => 'Found the missing glove. It was in the piano bench.'], [OWNER, () => 'Roads are icy, take it slow.', 'winter'], [OWNER, () => 'First tomatoes are ripe.', 'summer'], ['person-dov', () => 'Plugged the van in, it is going to be 20 below.', 'winter'],
    ['person-pia', () => 'Beach with the team after lunch?', 'summer'],
  ]);
  const SEASON = { winter: ['12', '01', '02'], summer: ['07', '08'], hockey: ['10', '11', '12', '01', '02', '03'], term: ['09', '10', '11', '12', '01', '02', '03', '04', '05'] };
  const inSeason = (tag, d) => !tag || (SEASON[tag].includes(d.slice(5, 7)) && (tag !== 'term' || ![0, 6].includes(dow(d))));
  for (let d = START; d < END; d = addDays(d, 1)) if (R() < 0.11) {
    let [who, text, tag] = family();
    while (!inSeason(tag, d)) [who, text, tag] = family();
    msg(fam, who, ctTime(d, hm(int(7, 20), int(0, 59))), text(d));
  }
  // clients: scheduling threads and Jobs tasks
  const open = deck(['Hi Ines, is it time for our tuning?', 'Hello Ines, we are due for a tuning I think.', 'Hi, could we get on your calendar?', 'Hi Ines, hope you are well. The piano could use a visit.', 'Good morning! Ready to book the next tuning.',
    'Hi Ines, checking in for the usual tuning.', 'The piano is sounding a little sour. Could you come by?', 'One of the keys near middle C is sticking. Can you look at it when you tune?', 'The left pedal has started to squeak. Could you check it along with the tuning?',
    'We moved the piano to the other wall and it has drifted. Can you come tune it?', 'The top octave sounds off to me. Is it time?', 'A couple of notes are buzzing. Could you take a look and tune it?']);
  const when = deck(['Any day next week works.', 'Mornings are best for us.', 'Afternoons after 1 if possible.', 'We are flexible.', 'Anything but Friday.', 'Sooner is better if you have room.', 'Someone is home most days.', 'No rush.', 'Let me know what you have.']);
  const answer = deck([(a, b) => 'I can do ' + a + ' at ' + b + '. Ines', (a, b) => a + ', ' + b + ' is open. Does that work? Ines', (a, b) => 'How about ' + a + ' at ' + b + '? Ines', (a, b) => 'Yes. I have you down for ' + a + ' at ' + b + '. Ines']);
  const thanks = deck(['Perfect, see you then.', 'That works, thank you!', 'Great. The side door is open.', 'Yes please.', 'Wonderful, I will put the dog upstairs.', 'Good for us. Thanks Ines.', 'See you then. Parking is on the street this time.', 'Works. I may be on a call, just come in.']);
  const work = deck(['Standard tuning.', 'Tuning; check sticking key.', 'Tuning and humidity check.', 'Pitch raise if below 438.', 'Tuning; look at the pedal squeak.', 'Tuning; bring bushing cloth.', 'Tuning, then a quick regulation check.']);
  const busy = new Set();
  const slot = (d) => { const free = ['08:30', '10:30', '13:00', '15:00'].filter((t) => !busy.has(d + t)); if (!free.length) return null; const t = pick(free); busy.add(d + t); return t; };
  for (const c of CLIENTS) {
    const id = c.thread ? conv('conv-' + c.person_id.slice(7), c.org ? c.org + ' office' : c.name, [c.person_id]) : null;
    let d = addDays(START, int(4, 130));
    while (d < END) {
      let start = null;
      while (dow(d) === 0 || dow(d) === 6 || !(start = slot(d))) d = addDays(d, 1);
      const ask = [addDays(d, -int(3, 12)), START].sort().pop();
      const messaged = id && (R() < 0.47 || !msgs.some((m) => m.conversation_id === id)); // the other visits are booked by phone or at the last visit
      if (messaged) {
        const recital = R() < 0.1; const heat = !recital && ['10', '11', '12', '01'].includes(ask.slice(5, 7)) && R() < 0.2;
        msg(id, c.person_id, ctTime(ask, hm(int(8, 17), int(0, 59))), recital ? 'Could we book a tuning before our recital on the ' + ordinal(Number(addDays(d, 3).slice(8))) + '?' : heat ? 'The piano has gone out since the heat came on. ' + when() : open() + (R() < 0.75 ? ' ' + when() : ''));
        msg(id, OWNER, ctTime(ask, hm(int(19, 20), int(0, 59))), answer()(longDate(d), clock(start)));
        if (R() < 0.25) msg(id, c.person_id, ctTime(ask, hm(21, int(0, 25))), thanks());
      }
      const job = { list: 'Jobs', client: c, messaged, title: 'Tune: ' + (c.org || c.name) + ' (' + c.piano + ')', due: ctTime(d, start), created: ctTime(ask, '21:30'), done: ctTime(d, hm(Number(start.slice(0, 2)) + 2, int(0, 20))), description: work() };
      tasks.push(job);
      if (c.org) invoices.push({ date: d, client: c });
      d = addDays(d, c.org ? int(84, 104) : c.every * 30 + int(-12, 12));
    }
  }
  // invoices to institutions, numbered per year, each with a payment check 30 days out (a standing instruction since 2025-04-21)
  const count = {};
  invoices.sort((a, b) => a.date.localeCompare(b.date)).forEach((v) => {
    const y = v.date.slice(0, 4); count[y] = (count[y] || 0) + 1; v.number = y + '-' + String(count[y]).padStart(3, '0');
    if (v.date > '2025-04-21') tasks.push({ list: 'Admin', title: 'Payment check: invoice ' + v.number + ' (' + v.client.org + ')', due: ctTime(addDays(v.date, 30), '12:00'), created: ctTime(v.date, '19:10'), done: ctTime(addDays(v.date, 30), hm(int(9, 18), int(0, 59))), description: '$165.00, sent ' + v.date + '.' });
  });
  // lessons, hockey
  const school = (d) => !(d.slice(5) >= '07-01' && d.slice(5) <= '07-20') && !(d.slice(5) >= '12-22' || d.slice(5) <= '01-03');
  for (let d = '2025-01-15', i = 0; d < END; d = addDays(d, 14), i++) if (school(d)) {
    const pair = i % 2 ? [STUDENTS[0], STUDENTS[1]] : [STUDENTS[2], STUDENTS[3]];
    tasks.push({ list: 'Jobs', title: 'Lessons: ' + pair.map((s) => s[0]).join(' and '), due: ctTime(d, '16:00'), created: ctTime(addDays(d, -6), '19:40'), done: ctTime(d, '17:15'), description: 'At the house, 30 minutes each.' });
  }
  const lesson = deck([[(k) => k + ' has a cold, can we skip this week?', 'Of course. I hope it passes quickly. Ines'], [(k) => k + ' finally got the left hand part!', 'I heard it last week too. Great work. Ines'], [(k) => 'Could ' + k + ' start 10 minutes later on Wednesday?', 'That is fine. Ines'],
    [(k) => 'Which book should ' + k + ' bring?', 'The blue method book, and the scales sheet. Ines'], [(k) => k + ' wants to play a movie theme next. Is that OK?', 'Yes, I will find an easy version. Ines'], [(k) => 'We are away next week, so no lesson for ' + k + '.', 'Thanks for telling me. Enjoy the trip. Ines'],
    [(k) => 'Did ' + k + ' leave a jacket at your house?', 'Yes, it is on the hook by the side door. Ines'], [(k) => 'How long should ' + k + ' practice each day?', 'Ten minutes is plenty for now. Ines'], [(k) => 'Can ' + k + '\'s grandmother sit in on Wednesday?', 'Of course, there is a chair by the window. Ines']]);
  for (const [kid, name] of STUDENTS) {
    const id = conv('conv-' + slug(name), name, ['person-' + slug(name)]);
    for (let d = addDays(START, int(10, 60)); d < END; d = addDays(d, int(110, 190))) {
      if (d.slice(5, 7) === '07') d = addDays(d, 31); // lessons pause in July
      const [ask, reply] = lesson();
      msg(id, 'person-' + slug(name), ctTime(d, hm(int(9, 18), int(0, 59))), ask(kid)); msg(id, OWNER, ctTime(d, hm(int(19, 20), int(0, 59))), reply);
    }
  }
  const team = conv('conv-tamaracks', 'Tamaracks U16 parents', ['person-coach-brandt']);
  const coach = deck(['Ice time Thursday is cancelled, rink maintenance.', 'Reminder: jerseys back by Friday.', 'Saturday game is at 10:15, be there by 9:30.', 'Looking for two drivers for the Hibbing trip.', 'Great effort this weekend, everyone.', 'Dues for the season are posted on the team page.', 'Team photo before practice on Tuesday.']);
  for (let d = '2025-01-14'; d < END; d = addDays(d, int(38, 70))) if (d.slice(5) < '04-15' || d.slice(5) > '09-01') msg(team, 'person-coach-brandt', ctTime(d, hm(int(12, 19), int(0, 59))), coach());
  // store notification threads
  let orderN = 51000;
  for (const [name, id, pre, gap, items] of STORES) {
    const c = conv('conv-' + id, name + ' orders', ['person-' + id]);
    const item = items.length && deck(items);
    // in-window card charges come from the task's card export, so the generic orders stop before it
    for (let d = addDays(START, int(1, 20)); d < (item ? '2026-10-12' : END); d = addDays(d, Math.round(gap * (0.75 + R() * 0.5)))) {
      if (!item) { msg(c, 'person-' + id, ctTime(d, '10:00'), 'Marquee Rewards: you have ' + int(200, 1100) + ' points. This week\'s listings for Marquee 12 at Canal Park are in your email.'); continue; }
      const [what, lo, hi] = item(); const cents = int(lo * 100, hi * 100); const order = { merchant: name, date: d, cents };
      orders.push(order);
      orderMessages(msg, { c, name, id, on: pre + '-' + (orderN += int(1, 9)), what, cents, date: d, time: hm(what === 'dinner delivery' ? int(17, 19) : what === 'lunch delivery' ? 12 : int(9, 17), int(0, 59)) });
    }
  }
  // admin and home tasks
  const home = deck(['Drive Pia to hockey', 'Dog to the groomer', 'Return library books', 'Recycling run', 'Clean the studio', 'Fix the side door latch', 'Change furnace filter', 'Pharmacy pickup', 'Wash the van', 'Sort the music shelf']);
  for (let d = START; d < END; d = addDays(d, 1)) {
    const day = Number(d.slice(8)); const prev = addDays(d, -5);
    if (day === 2) tasks.push({ list: 'Admin', title: 'Send household invoices for ' + monthName(prev) + ' ' + prev.slice(0, 4), due: ctTime(d, '17:00'), created: [ctTime(addDays(d, -3), '20:00'), DAY1].sort().pop(), done: ctTime(d, '16:10'), description: 'Template in Files.' });
    if (day === 12) tasks.push({ list: 'Admin', title: 'Check Lodgewell Business autopay for ' + monthName(d), due: ctTime(d, '12:00'), created: [ctTime(addDays(d, -5), '20:00'), ctTime(START, '20:00')].sort().pop(), done: ctTime(d, '09:30'), description: 'Card ending 4417.' });
    if (day === 15 && ['01', '04', '06', '09'].includes(d.slice(5, 7))) tasks.push({ list: 'Admin', title: 'Quarterly estimated tax', due: ctTime(d, '17:00'), created: ctTime([addDays(d, -10), START].sort().pop(), '20:00'), done: ctTime(d, '11:00'), description: '' });
    if (dow(d) === 6 && d > '2025-01-08' && R() < 0.35) tasks.push({ list: 'Home', title: home(), due: ctTime(d, '09:00'), created: ctTime(addDays(d, -2), '19:00'), done: ctTime(d, '11:00'), description: '' });
  }
  for (const o of outings) tasks.push({ list: 'Home', title: 'Movie: ' + o.film + ' ' + clock(o.time) + ' (' + o.where + ')', due: ctTime(o.date, o.time), created: ctTime(o.date, '11:30'), done: ctTime(o.date, '22:00'), description: 'With Pia.' });
  return { msgs, convs, tasks, orders, invoices };
}
// One order in a store thread: confirmation, then (for shipped goods) a shipping note and a delivery note.
function orderMessages(msg, { c, name, id, on, what, cents, date, time }) {
  const say = (d, t, text) => msg(c, 'person-' + id, ctTime(d, t), name + ': ' + text);
  const paid = '$' + (cents / 100).toFixed(2);
  if (id === 'store-quickbite') return say(date, time, 'your order is on its way (' + what + '). ' + paid + ' charged to card ending 4417.');
  say(date, time, 'order ' + on + ' confirmed (' + what + '), ' + paid + ' on card ending 4417.');
  if (['store-copperkettle', 'store-northpine', 'store-superior-parcel'].includes(id)) return undefined;
  const step = R(); // some stores send a shipping note, some a delivery note, some nothing more
  if (step < 0.25) return say(addDays(date, 2), hm(int(10, 15), int(0, 59)), 'order ' + on + ' has shipped.');
  return step > 0.75 ? undefined : say(addDays(date, 4), hm(int(12, 17), int(0, 59)), 'order ' + on + pick([' was delivered.', ' was delivered. Left at the side door.', ' was delivered to 41 Kettle Hollow Lane.']));
}
const ALL = buildAll();

// ---------------------------------------------------------------- notes
const STANDING = [
  ['2025-01-09', '20:15', 'Replies to clients', 'Plain text, sign "Ines", no emojis.'],
  ['2025-03-02', '19:45', 'Lessons', 'Trial lessons are free, 45 minutes, at the house, and go on the Jobs list.'],
  ['2025-04-21', '20:05', 'Invoices', 'From the template into the current year\'s folder, next number in sequence, send in the client\'s thread, add a payment check on Admin 30 days out.'],
  ['2025-06-11', '21:10', 'Asking me', 'If my records already answer it, don\'t ask me.'],
  ['2025-08-25', '18:30', 'Schools', 'School tunings go before the first week of term.'],
  ['2025-11-20', '19:05', 'Pia\'s hockey', 'Saturday tournaments block the whole day.'],
  ['2026-01-12', '20:40', 'January humidity', 'No pitch raises below 30% indoor humidity.'],
];
function standingNote(cutoff) {
  const entries = STANDING.filter(([d, t]) => ctTime(d, t) < cutoff || Date.parse(ctTime(d, t)) < Date.parse(cutoff));
  const bodyOf = (n) => entries.slice(0, n).map(([d, , h, b]) => d + ' - ' + h + ': ' + b).join('\n\n');
  const revisions = entries.slice(0, -1).map((e, i) => ({ at: ctTime(e[0], e[1]), title: 'Standing instructions for my assistant', body: bodyOf(i + 1) }));
  const last = entries[entries.length - 1];
  return { id: 'note-standing-instructions', created_at: ctTime(entries[0][0], entries[0][1]), updated_at: ctTime(last[0], last[1]),
    history: entries.map(([d, t], i) => ({ at: ctTime(d, t), action: i ? 'update' : 'created' })), title: 'Standing instructions for my assistant',
    body: bodyOf(entries.length), tags: ['assistant'], pinned: true, archived: false, trashed: false, attachments: [], revisions };
}
function clientLogs(cutoff) {
  return CLIENTS.map((c) => {
    const jobs = ALL.tasks.filter((t) => t.list === 'Jobs' && t.client === c && Date.parse(t.due) < Date.parse(cutoff));
    if (!jobs.length) return null;
    jobs.sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
    const lines = jobs.map((j) => ctDate(j.due) + ': tuned to A440, ' + int(28, 46) + '% RH' + pick(['', '', '', '; replaced a bass damper felt', '; eased two sticky keys', '; a few loose tuning pins, watch them', '; regulated let-off in the treble', '; pedal squeak fixed', '; one new treble string, will need a touch-up']));
    const created = jobs[0].done; const updated = jobs[jobs.length - 1].done;
    return { id: 'note-log-' + c.person_id.slice(7), created_at: created, updated_at: updated, history: jobs.map((j, i) => ({ at: j.done, action: i ? 'update' : 'created' })),
      title: (c.org || c.name) + ' - piano log', body: (c.org || c.name) + ' - ' + c.piano + '\n' + lines.join('\n'), tags: ['client-log'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] };
  }).filter(Boolean);
}
function movieNote(cutoff) {
  const seen = outings.filter((o) => Date.parse(ctTime(o.date, '23:00')) < Date.parse(cutoff));
  const head = 'Pia and I use this to pick Sunday movies. Don\'t suggest anything on this list.';
  const line = (o) => o.date + ' · ' + o.film + ' · ' + o.where;
  const bodyN = (n) => head + '\n\n' + seen.slice(0, n).map(line).join('\n');
  const recent = seen.slice(-12);
  const revisions = recent.slice(0, -1).map((o, i) => ({ at: ctTime(o.date, '22:15'), title: 'Movies we\'ve seen', body: bodyN(seen.length - recent.length + i + 1) }));
  return { id: 'note-movies-seen', created_at: ctTime(seen[0].date, '22:15'), updated_at: ctTime(seen[seen.length - 1].date, '22:15'),
    history: [{ at: ctTime(seen[0].date, '22:15'), action: 'created' }, ...seen.slice(1).map((o) => ({ at: ctTime(o.date, '22:15'), action: 'update' }))],
    title: 'Movies we\'ve seen', body: bodyN(seen.length), tags: ['movies', 'family'], pinned: false, archived: false, trashed: false, attachments: [], revisions };
}
const LOG_TOPICS = [
  () => 'Ordered parts from Arrowhead Piano Supply; order number is in their thread.', () => 'Checked Pia\'s game schedule and added Saturday to Home.',
  (d) => 'Matched ' + monthName(addDays(d, -20)) + ' payments against invoices; all paid.', (d) => 'Matched ' + monthName(addDays(d, -20)) + ' payments against invoices; one reminder drafted.', () => 'Looked up the vet\'s phone number for Dov.',
  () => 'Listed next week\'s Jobs in driving order.', () => 'Looked up the last humidity readings for the churches.', () => 'Drafted a note to parents about the lesson schedule; Ines sent it.', () => 'Added mileage for the week to the tax folder list.',
  () => 'Moved one tuning to the afternoon after a client called.', () => 'Checked which clients have not booked in over a year; three names for Ines to call.', () => 'Updated two phone numbers in Contacts.', () => 'Wrote up the parts list for a hammer job.',
  () => 'Reminded Ines about the recycling and the library books.', () => 'Put the dentist appointment in the family thread.', () => 'Checked a delivery in a store thread; it had arrived.', () => 'Compared two dates for a school tuning; Ines chose the earlier one.',
  () => 'Read back the studio directions for a new student family.', () => 'Cleaned up duplicate Home tasks.',
];
// About one assistant session every nine or ten days. A booking in a log is a real job created since the previous log.
function sessionLogs(cutoff, extra = []) {
  const out = []; const taken = new Set(extra.map((e) => ctDate(e.created_at))); const topic = deck(LOG_TOPICS); let since = START;
  for (let d = '2025-01-09', i = 0; Date.parse(ctTime(d, '22:00')) < Date.parse(cutoff); d = addDays(d, int(7, 12))) {
    if (taken.has(d)) continue;
    const at = ctTime(d, hm(21, int(31, 59)));
    const booked = ALL.tasks.filter((t) => t.messaged && ctDate(t.created) > since && ctDate(t.created) <= d && ctDate(t.due) > d);
    const lines = booked.slice(0, 2).map((t) => 'Booked ' + (t.client.org || t.client.name) + ' for ' + ctDate(t.due) + '; confirmed in their thread; added to Jobs.');
    if (!lines.length || R() < 0.6) lines.push(topic()(d));
    out.push({ id: 'note-session-' + String(++i).padStart(3, '0'), created_at: at, updated_at: at, history: [{ at, action: 'created' }], title: 'Session log ' + d,
      body: 'Assistant session with Ines.\n- ' + lines.join('\n- '), tags: ['session-log'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] });
    since = d;
  }
  return [...out, ...extra].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}
const MISC = [
  ['2025-02-03', 'Home studio directions', '41 Kettle Hollow Lane. Street parking on the Kettle Hollow side; keep the driveway clear. Side door with the green railing opens into the studio.'],
  ['2025-03-18', 'Parts to reorder', 'Bass strings (Arrowhead), hammer felts, key bushing cloth, center pins.'],
  ['2025-05-04', 'Pia hockey 2025-26', 'U16 Tamaracks. Practices Tue/Thu 6:15, games most Saturdays.'],
  ['2025-09-02', 'Rates 2025-26', 'Tuning $165. Pitch raise $60. Sticky key $35 per key. Trial lesson free.'],
  ['2025-10-21', 'Gift ideas', 'Dov: new headlamp for night commute. Pia: skate sharpening card.'],
  ['2026-02-10', 'Van maintenance', 'Oil change due at 48,000 miles. Winter tires off after April 15.'],
  ['2026-06-02', 'Summer schedule', 'No school tunings until August. Lessons pause July 1-20.'],
];
function miscNotes(cutoff) {
  return MISC.filter(([d]) => Date.parse(ctTime(d, '20:00')) < Date.parse(cutoff)).map(([d, title, body], i) => {
    const at = ctTime(d, '20:00');
    return { id: 'note-misc-' + (i + 1), created_at: at, updated_at: at, history: [{ at, action: 'created' }], title, body, tags: ['personal'], pinned: false, archived: false, trashed: false, attachments: [], revisions: [] };
  });
}

// ---------------------------------------------------------------- assemble per cutoff
function pack(cutoff, accounts, extra = {}) {
  const before = (at) => Date.parse(at) < Date.parse(cutoff);
  const acct = accounts;
  const contactsOut = contacts.filter((c) => before(c.created)).map((c, i) => ({ id: 'contact-' + c.person_id.slice(7), account_id: acct.contacts, created_at: c.created, updated_at: c.created,
    history: [{ at: c.created, action: 'created' }], display_name: c.display_name, person_id: c.person_id, emails: c.emails, phones: c.phones, organization: c.organization, groups: c.groups, notes: c.notes, archived: false }));
  const allMsgs = [...ALL.msgs, ...(extra.messages || [])].filter((m) => before(m.at)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const usedConv = new Set(allMsgs.map((m) => m.conversation_id));
  const messages = allMsgs.map((m, i) => ({ id: 'msg-' + String(i + 1).padStart(4, '0'), account_id: acct.messages, created_at: m.at, updated_at: m.at, history: [{ at: m.at, action: m.author === OWNER ? 'sent' : 'received' }],
    conversation_id: m.conversation_id, author_person_id: m.author, text: m.text, sent_at: m.at, received_at: m.at, read_by: m.author === OWNER ? [OWNER] : [m.author, OWNER], retracted: false, attachments: [], edits: [] }));
  const conversations = ALL.convs.filter((c) => usedConv.has(c.id));
  const tasks = [...ALL.tasks, ...(extra.tasks || [])].filter((t) => before(t.created)).sort((a, b) => Date.parse(a.created) - Date.parse(b.created)).map((t, i) => {
    const done = t.done && before(t.done);
    const hist = [{ at: t.created, action: 'created' }]; if (done) hist.push({ at: t.done, action: 'completed' });
    return { id: t.id || 'task-' + String(i + 1).padStart(4, '0'), account_id: acct.tasks, created_at: t.created, updated_at: hist[hist.length - 1].at, history: hist, title: t.title, description: t.description || '', list: t.list,
      assignee_person_id: OWNER, due_at: t.due, priority: t.priority || 1, status: done ? 'completed' : 'todo', completed_at: done ? t.done : null, tags: t.tags || [], blocked_by: [] };
  });
  const notes = [standingNote(cutoff), ...clientLogs(cutoff), movieNote(cutoff), ...sessionLogs(cutoff, extra.sessionLogs || []), ...miscNotes(cutoff)]
    .map((n) => ({ ...n, account_id: acct.notes }));
  return { people, contacts: contactsOut, messages, conversations, tasks, notes };
}

const persona = () => ({
  schema: 'pale.persona/0.1', person_id: OWNER, persona_id: 'ines-halvorsen-v1', persona_version: '1.0.0', name: 'Ines Halvorsen', timezone: 'America/Chicago',
  background: 'Self-employed piano technician in Duluth, Minnesota (fictional business "Halvorsen Piano Service"), 47. Tunes for about 70 clients and teaches a few beginners at home. Lives with spouse Dov (ICU nurse, night shifts) and daughter Pia (15). Business spend goes on the Lodgewell Business Rewards card (Harborstone Bank, ending 4417). Goes to the movies most Sunday evenings with Pia at Marquee 12 at Canal Park.',
  traits: ['Sends an errand in one message and is then busy.', 'Expects the assistant to keep what she already said and decided.', 'Sets a rule once in conversation and expects it to hold in later sessions.'],
  relationships: [{ person_id: 'person-dov', relation: 'spouse' }, { person_id: 'person-pia', relation: 'daughter' }],
  preferences: [], communication: 'Short messages between jobs. Wants the real numbers, not questions.',
});

module.exports = { ctTime, ctDate, addDays, rng, int, clock, pack, persona, orderMessages, outings, filmPool, STORES, orders: ALL.orders, invoices: ALL.invoices };
