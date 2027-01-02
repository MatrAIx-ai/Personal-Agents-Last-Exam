'use strict';
// Persona pack for rafa-montero-quade-v1: people, contacts, messages, tasks and notes from 2025-01-07 on.
// Deterministic (fixed seed, no model calls). All people, venues, shops, forums, numbers and amounts are invented.
// The task's own records are added by build-workspace.cjs.

// ---------------------------------------------------------------- time (America/Denver)
function dstRange(y) { // second Sunday of March, first Sunday of November
  const sun = (m, n) => { const d = new Date(Date.UTC(y, m, 1)); const first = (7 - d.getUTCDay()) % 7 + 1; return first + 7 * (n - 1); };
  return [Date.UTC(y, 2, sun(2, 2), 9), Date.UTC(y, 10, sun(10, 1), 8)];
}
function offsetFor(date, hm) {
  const [y, mo, d] = date.split('-').map(Number); const [h, mi] = hm.split(':').map(Number);
  const approx = Date.UTC(y, mo - 1, d, h + 7, mi); const [a, b] = dstRange(y);
  return approx >= a && approx < b ? '-06:00' : '-07:00';
}
const mtTime = (date, hm) => date + 'T' + hm + ':00' + offsetFor(date, hm);
function mtDate(at) { const ms = Date.parse(at); for (const off of [6, 7]) { const x = new Date(ms - off * 3600e3); const ds = x.toISOString().slice(0, 10); const hm = x.toISOString().slice(11, 16); if (offsetFor(ds, hm) === '-0' + off + ':00') return ds; } return new Date(ms - 7 * 3600e3).toISOString().slice(0, 10); }
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (date) => new Date(date + 'T12:00:00Z').getUTCDay();

// ---------------------------------------------------------------- deterministic random
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(20261207);
const pick = (arr, r = R) => arr[Math.floor(r() * arr.length)];
const hm = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');

const int = (lo, hi, r = R) => lo + Math.floor(r() * (hi - lo + 1));
const START = '2025-01-07';
const END = '2026-12-20';
const OWNER = 'person-rafa';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const short = (d) => MONTHS[Number(d.slice(5, 7)) - 1] + ' ' + Number(d.slice(8));
const weekday = (d) => DAYS[dow(d)];
const at = (d, lo, hi, r = R) => mtTime(d, hm(int(lo, hi, r), int(0, 59, r)));
// Goes through a shuffled pool before any line comes back.
function deck(pool, r = R) { let left = []; return () => { if (!left.length) left = pool.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); return left.pop(); }; }

// ---------------------------------------------------------------- people
const FAMILY = [
  ['person-teo', 'Teo Montero', '+1-303-555-0111', 'Partner. Counselor at Larkspur Elementary.'],
  ['person-lila', 'Lila Montero-Quade', '+1-303-555-0112', '12. Plays tenor sax in the school jazz band.'],
  ['person-mateo', 'Mateo Montero-Quade', '+1-303-555-0113', '15. On the climbing team.'],
];
const BAND = [
  ['person-noor', 'Noor Halaby', '+1-303-555-0121', 'Piano, bandleader.'],
  ['person-ezri', 'Ezri Vanlint', '+1-303-555-0122', 'Upright bass. Shares the driving.'],
  ['person-cal', 'Cal Westerbeck', '+1-303-555-0123', 'Drums.'],
  ['person-saskia', 'Saskia Munez-Rooney', '+1-303-555-0124', 'Tenor sax.'],
  ['person-jory', 'Jory Adelstrand', '+1-303-555-0125', 'Trumpet and flugelhorn.'],
];
// The first seven are saved in Contacts; the others text from numbers Rafa never saved.
const VENUES = [
  ['Quillfeather Room', 'Dallas Lightfoot', 'Omaha', 'plains'], ['Osterlind Hall', 'Perrin Owusu-Bell', 'Madison', 'lakes'], ['Redlantern Social', 'Shea Markham', 'Pittsburgh', 'east'],
  ['Pierglass Listening Room', 'Hollis Takenaka', 'Portland', 'west'], ['The Slate Heron', 'Rosina Chaput', 'Burlington', 'east'], ['Wheatbend Playhouse', 'Delfin Rocha', 'Lincoln', 'plains'],
  ['Westlawn Jazz Co-op', 'Imogen Starwick', 'Oakland', 'west'],
  ['Clockspring Cafe', 'Juno Yarrow', 'Asheville', 'east'], ['Tamarind Cellar', 'Bashir Colquitt', 'Chicago', 'lakes'], ['Millrace Music Barn', 'Greer Antilla', 'Duluth', 'lakes'],
  ['The Copper Finch', 'Anselm Brodie', 'St. Louis', 'plains'], ['Larkwater Arts Center', 'Nadia Fenwright', 'Boise', 'west'], ['Sidecar Nine', 'Tobin Alcaraz', 'Tucson', 'southwest'],
  ['Hollowell Auditorium', 'Maeve Strand', 'Iowa City', 'plains'], ['The Velvet Anchor', 'Cyrus Penhallow', 'Milwaukee', 'lakes'], ['Juniper Lantern', 'Paz Eldridge', 'Santa Fe', 'southwest'],
  ['Foundry Lane', 'Wendell Okoro', 'Kansas City', 'plains'], ['The Paper Moth', 'Sunniva Karr', 'Salt Lake City', 'west'], ['Cinderblock Arts', 'Ravi Templeton', 'Albuquerque', 'southwest'],
  ['Northgate Supper Club', 'Lorna Vasek', 'Minneapolis', 'lakes'], ['Tidewell Room', 'Emeka Sorrel', 'Seattle', 'west'], ['The Brass Thimble', 'Colette Winslade', 'Columbus', 'east'],
  ['Saltcedar Stage', 'Ignacio Bellweather', 'El Paso', 'southwest'], ['The Ninth Saguaro', 'Farrah Lindqvist', 'Phoenix', 'southwest'], ['Cataract Street Hall', 'Orson Pettibone', 'Ithaca', 'east'],
  ['Windrow House', 'Tamsin Achebe', 'Wichita', 'plains'], ['Pinyon Parlor', 'Leopold Castellane', 'Durango', 'southwest'], ['The Amber Trestle', 'Vivian Sorensby', 'Richmond', 'east'], ['Ferryman Hall', 'Gideon Marchbanks', 'Grand Rapids', 'lakes'],
].map(([name, manager, city, region], i) => { const key = name.toLowerCase().replace(/^the /, '').split(/[^a-z]/)[0]; return { name, manager, city, region, key, id: 'person-venue-' + key, saved: i < 7 }; });
const VENDORS = [
  ['Granite Peak Hotels', 'granite', 'reservations@granitepeakhotels.example', 'Hotels on the road'],
  ['Skyvale Ground Transit', 'skyvale', 'service@skyvaleground.example', 'Van service and shuttles'],
  ['Juniper Sound Rentals', 'juniper', 'rentals@junipersound.example', 'PA and backline rentals'],
  ['Ironbark Music Supply', 'ironbark', 'orders@ironbarkmusic.example', 'Strings, reeds, cables'],
  ['Northstar Bank', 'northstar', 'alerts@northstarbank.example', 'Business Travel Rewards cards, Platinum and Gold'],
  ['Elmwood Freight', 'elmwood', 'dispatch@elmwoodfreight.example', 'Instrument freight'],
].map(([name, key, email, note]) => ({ name, key, email, note, id: 'person-vendor-' + key, conv: 'conv-vendor-' + key }));
const FORUMS = [
  ['Hornswap', 'hornswap', 'Horn and reed trades'], ['Bassline Exchange', 'bassline', 'Upright bass resale'], ['Cablehaus', 'cablehaus', 'Cables and connectors'], ['Backline Barter', 'backline', 'Amp and pedal resale'],
  ['Ride Cymbal Trades', 'ride', 'Drum hardware trades'], ['Compressor Co-op', 'compressor', 'Studio gear collective'], ['Touring Tightwads', 'tightwads', 'Cheap touring tips'],
].map(([name, key, note]) => ({ name, key, note, id: 'person-forum-' + key, conv: 'conv-forum-ref-' + key }));

const people = [{ person_id: OWNER, name: 'Rafa Montero-Quade' }];
const contacts = [];
const add = (person_id, name, group, note, created, { org = '', phone, email } = {}) => { people.push({ person_id, name });
  contacts.push({ person_id, display_name: name, organization: org, groups: [group], notes: note, phones: phone ? [phone] : [], emails: email ? [email] : [], created }); };
FAMILY.forEach(([id, name, phone, note], i) => add(id, name, 'family', note, mtTime(START, '09:0' + i), { phone }));
BAND.forEach(([id, name, phone, note], i) => add(id, name, 'band', note, mtTime(START, '09:3' + i), { phone }));
VENUES.forEach((v, i) => { if (v.saved) add(v.id, v.manager, 'venues', 'Books ' + v.name + ', ' + v.city + '.', mtTime(addDays('2025-01-09', i * 9), '10:20'), { org: v.name, email: 'booking@' + v.key + '.example' }); else people.push({ person_id: v.id, name: v.manager }); });
VENDORS.forEach((v, i) => add(v.id, v.name, 'vendors', v.note, mtTime(addDays('2025-01-10', i * 5), '11:15'), { org: v.name, email: v.email }));
FORUMS.forEach((f, i) => add(f.id, f.name, 'forums', f.note, f.key === 'tightwads' ? mtTime('2026-11-03', '18:30') : mtTime(addDays('2025-09-08', i * 4), '12:40'), { org: f.name }));

// ---------------------------------------------------------------- runs: short tours, about 60 shows a year
const runs = [];
{
  const region = deck(['plains', 'lakes', 'east', 'west', 'southwest']); const decks = {};
  for (let d = '2025-02-06'; d < END;) {
    const where = region(); const next = (decks[where] ||= deck(VENUES.filter((v) => v.region === where)));
    const n = int(4, where === 'west' ? 5 : 6); const shows = [];
    for (let i = 0, day = d; i < n; i++, day = addDays(day, R() < 0.3 ? 2 : 1)) { let v = next(); while (shows.some((s) => s.venue === v)) v = next(); shows.push({ date: day, venue: v }); }
    runs.push({ name: shows[0].venue.city + ' to ' + shows[n - 1].venue.city, start: shows[0].date, end: shows[n - 1].date, shows });
    d = addDays(shows[n - 1].date, int(16, 28));
    if (d > '2026-10-29' && d < '2026-12-03') d = '2026-12-03'; // nothing on the road around the two sessions
  }
}
const span = (r) => short(r.start) + '-' + short(r.end);
const away = (d) => runs.some((r) => d >= r.start && d <= r.end);

// ---------------------------------------------------------------- messages
const msgs = []; const convs = [];
const conv = (id, title, others) => { convs.push({ id, title, participant_ids: [OWNER, ...others], archived: false }); return id; };
const msg = (conversation_id, author, when, text) => msgs.push({ conversation_id, author, at: when, text });

const fam = conv('conv-family', 'Family', FAMILY.map((f) => f[0]));
const T = 'person-teo'; const LI = 'person-lila'; const MA = 'person-mateo';
const homeTalk = deck([
  [T, 'Staff meeting ran long. Home by 6.'], [T, 'Parent night at Larkspur tonight, there is soup in the fridge.'], [T, 'Can someone move the laundry before it goes sour?'], [T, 'The plumber comes between 8 and 10 tomorrow.'],
  [T, 'I signed the field trip form. It is in the blue folder.'], [T, 'Picking up Lila at 4, then straight to the library.'], [T, 'We are out of coffee. This is not a drill.'], [T, 'Dinner at my sister\'s on Sunday, 5 o\'clock.'],
  [T, 'Dentist moved both kids to next month.'], [T, 'Power was out for an hour. The fridge is fine.'], [T, 'Neighbors borrowed the ladder.'], [T, 'Testing week at school, I will be slow to answer.'], [T, 'Found your reading glasses. In the freezer.'],
  [T, 'Mateo ate the lasagna that was meant for tonight.'], [T, 'The gutter guy sent a quote. Looks fair to me.'], [T, 'Book fair all week, home late Thursday.'], [T, 'Can you call the insurance people back? They only want to talk to you.'],
  [LI, 'Jazz band made the spring showcase!!'], [LI, 'I need black shoes for the concert by Friday'], [LI, 'Can Priya stay over Saturday?'], [LI, 'Forgot my mouthpiece at home, can anyone bring it'], [LI, 'Got an A on the volcano thing'],
  [LI, 'Reeds are down to two'], [LI, 'Sectionals moved to 7:15 in the morning. Why.'], [LI, 'Can we get the other cereal'], [LI, 'My solo got longer. Eight whole bars'], [LI, 'Is anyone home? I forgot my key'], [LI, 'The bus broke down, we are fine, we are singing'],
  [MA, 'Practice ends at 7 tonight'], [MA, 'Need a ride to the gym at 5'], [MA, 'Sent my first V6 today'], [MA, 'Can I get new climbing shoes? Mine have a hole'], [MA, 'Chem test went ok I think'], [MA, 'Staying at Omar\'s to finish the project'],
  [MA, 'Who took my charger'], [MA, 'Meet is in Golden on Saturday, 8 am check-in'], [MA, 'I can cook tonight if we have rice'], [MA, 'Permit class starts next month, need a parent signature'], [MA, 'Third place!'],
  [OWNER, 'Back from the warehouse in 20.'], [OWNER, 'I will do the school run tomorrow.'], [OWNER, 'Groceries are ordered, delivery after 5.'], [OWNER, 'Trash goes out tonight, not tomorrow.'], [OWNER, 'Pancakes at 9 for anyone who is up.'],
  [OWNER, 'On the phone with a promoter until 4, then I am yours.'], [OWNER, 'Bringing tacos. Orders in by 5:30.'], [OWNER, 'Lila, your music stand is in the van. I will bring it in.'], [OWNER, 'Mateo, I can drive you at 5.'], [OWNER, 'Fixed the back gate. Please stop kicking it.'],
  [OWNER, 'Teo, I have the parent meeting Wednesday, you are off the hook.'], [OWNER, 'Movie on Friday? Lila picks.'], [OWNER, 'I will pick up the prescription on the way home.'],
]);
for (let d = START; d < END; d = addDays(d, int(11, 26))) { const [a, text] = homeTalk(); if (!(a === OWNER && away(d))) msg(fam, a, at(d, 7, 20), text); }
const leaving = deck(['Leaving for {c} at {h}. Back {b} after {n} shows.', 'On the road until {b}. First stop {c}.', 'Van is loaded. {c} tonight, back {b}.', '{n} shows this time, {c} first. Home {b}, late.', 'Off to {c}. I will call after soundcheck.', 'Out the door. {c}, then four states of gas stations. Back {b}.']);
const roadHome = deck([[T, 'Drive safe. Lila says play something fast.'], [T, 'All quiet here. Mateo cooked, the kitchen survived.'], [LI, 'Bring back a weird magnet'], [MA, 'How was the show?'], [T, 'Kids are asleep. Call when you are at the hotel.'], [OWNER, 'Good room tonight. Two encores.'], [OWNER, 'Small crowd, loud crowd. Hotel now.'], [OWNER, 'Snow on the pass, taking it slow. Do not wait up.'], [T, 'Lila got the solo. She wants to tell you herself.'], [OWNER, 'Last show done. Home tomorrow.'], [MA, 'Teo burned the rice again'], [LI, 'Miss you. Also we need printer ink']]);
for (const r of runs) { msg(fam, OWNER, at(r.start, 6, 9), leaving().replace('{c}', r.shows[0].venue.city).replace('{h}', int(6, 9) + ':30').replace('{n}', ['four', 'five', 'six', 'seven'][r.shows.length - 4]).replace('{b}', weekday(addDays(r.end, 1))).replace(/^four|^five|^six|^seven/, (x) => x[0].toUpperCase() + x.slice(1)));
  const [a, text] = roadHome(); msg(fam, a, at(r.shows[r.shows.length - 2].date, 20, 22), text); }

const band = conv('conv-band', 'Blue Terrapin Collective', BAND.map((b) => b[0]));
const [NO, EZ, CA, SA, JO] = BAND.map((b) => b[0]);
const bandTalk = deck([
  [NO, 'Rehearsal Tuesday at 10, usual room.'], [NO, 'New chart in the folder, "Burrow Light". Bring a pencil.'], [NO, 'Dropping "Cedar Avenue" from the first set. It drags.'], [NO, 'Can we end on the ballad for once?'], [NO, 'The room piano was tuned yesterday, please nobody lean on it.'],
  [EZ, 'My bridge is cracked. Luthier can see it Thursday.'], [EZ, 'I can take the first driving shift.'], [EZ, 'Who has my rosin?'], [EZ, 'New strings are on. Give them two days.'], [CA, 'Floor tom head is done for. Ordering one today.'], [CA, 'I left the cymbal bag at rehearsal, can someone lock up?'],
  [CA, 'Can we ask for a riser this time? Nobody can see the hi-hat.'], [CA, 'Running ten minutes late, start without me.'], [SA, 'Out of reeds that I like. Any shop on the way?'], [SA, 'I can do press on Wednesday, not Thursday.'], [SA, 'The recording from last week is better than I remembered.'],
  [SA, 'My sister is coming to one of the shows, can I get a plus one?'], [JO, 'Flugelhorn is back from the shop, plays like butter.'], [JO, 'Please no more 5 am departures.'], [JO, 'Somebody has my black mute. I know it is one of you.'], [JO, 'I wrote a shout chorus. It is loud.'],
  [OWNER, 'Stage plot is updated. Tell me if your corner looks wrong.'], [OWNER, 'Merch count tomorrow, please bring back the loose shirts.'], [OWNER, 'Room list is in the shared folder. Two doubles, two singles.'], [OWNER, 'Radio spot confirmed, two tunes, ten minutes.'],
  [OWNER, 'Reminder: keep your meal receipts if you want the per diem top-up.'], [OWNER, 'New rider goes out this week. Last call for tea requests.'],
]);
for (let d = addDays(START, 4); d < END; d = addDays(d, int(12, 34))) { const [a, text] = bandTalk(); msg(band, a, at(d, 9, 19), text); }
const call = deck(['Van call is {h} on {d}. {c} by late afternoon.', '{d}, {h} at the warehouse. First show is {c}.', 'Day sheets for {c} to {e} are in the folder. We roll {d} at {h}.', 'Check the list twice, please. {c} on {d}, wheels up {h}.']);
const settled = deck(['Settled {c} to {e}. Per diems went out this morning.', 'Pay for the last run is sent. Shout if a number looks off.', 'All {n} shows settled. Nice work, everybody.', 'Run is closed out. Thanks for being on time, mostly.']);
const fill = (s, r) => s.replace('{h}', int(7, 9) + ':00').replace('{d}', weekday(r.start)).replace('{c}', r.shows[0].venue.city).replace('{e}', r.shows[r.shows.length - 1].venue.city).replace('{n}', r.shows.length);
for (const r of runs) { msg(band, OWNER, at(addDays(r.start, -3), 10, 17), fill(call(), r)); msg(band, OWNER, at(addDays(r.end, 3), 10, 15), fill(settled(), r)); }

// one thread per venue, two messages per booking
const ask = deck(['Hi {m}, Rafa here for the Blue Terrapin Collective. Is {d} still open? 75-minute set, quintet.', 'Hi {m}, we are routing through {c} around {d}. Would a {w} work for you?', '{m}, can you hold {d} for the quintet? Same terms as last time are fine.', 'Hello {m}, looking at {d} for us. Five players, we carry our own drums.', 'Hi {m}, {d}: one set or two? We can do either.']);
const yes = deck(['{d} is yours. Load-in at 4, doors at 7.', 'Confirmed for {d}. ${g} guarantee, hot meal for the band.', 'That works. Sound at 5, downbeat at 8. I will send the contract.', 'Booked. We have a house piano now, tuned the same week.', 'Yes to {d}. Parking for the van is behind the building.', 'Penciled in and confirmed. ${g} against 75 percent of the door.', 'Good timing, we just had a cancellation. {d} it is, ${g} flat.', '{d} is good. Our new lighting person is eager to meet you.', 'Happy to. Two dressing rooms, one of them warm.', 'Done. Please send the stage plot a week ahead.', '${g} and the usual split on merch. {d} is confirmed.', 'We can do {d}. There is a school matinee that day, so load-in at 5.', 'Of course. The last one sold out, so tell people to book early.', '{d} confirmed, ${g}. The elevator is still broken, sorry about the bass.']);
const offer = deck(['Rafa, {d} just opened up here. Want it? ${g} and dinner.', 'We would love the quintet back. {d} is free, ${g} guarantee.', 'Holding {d} for you as we discussed on the phone. Doors at 7.', 'Our {w} series has a gap on {d}. It is yours if you are nearby.', 'Good talking to you. {d} is in the book, 4 pm load-in.', 'Contract for {d} is signed on our side. See you then.', 'Are you still passing through {c}? {d} would suit us.']);
const after = deck(['Great night, {m}. Settlement matches my numbers.', 'Thank you for {d}. Your sound person is a treasure.', 'Got home fine. We left a mic stand with you, keep it until next time.', '{m}, the band loved the room. Same time next year?', 'Receipt for the piano tuning is on its way to you.']);
for (const v of VENUES) conv('conv-venue-' + v.key, v.name, [v.id]);
for (const r of runs) for (const s of r.shows) {
  const v = s.venue; const c = 'conv-venue-' + v.key; const asked = addDays(s.date, -int(35, 80)); if (asked < START) continue;
  const f = (t) => t.replace('{m}', v.manager.split(' ')[0]).replace('{d}', short(s.date)).replace('{c}', v.city).replace('{w}', weekday(s.date)).replace('{g}', int(15, 30) * 50);
  if (R() < 0.4) { msg(c, v.id, at(asked, 10, 18), f(offer())); continue; }
  msg(c, OWNER, at(asked, 9, 16), f(ask())); msg(c, v.id, at(addDays(asked, int(1, 3)), 10, 18), f(yes()));
  if (R() < 0.3) msg(c, OWNER, at(addDays(s.date, 2), 10, 15), f(after()));
}

// vendor threads
for (const v of VENDORS) conv(v.conv, v.name, [v.id]);
const card = (n) => '$' + n.toFixed(2) + ' on card ending 8829';
const price = (lo, hi) => int(lo * 100, hi * 100) / 100;
const vmsg = (key, when, text) => msg('conv-vendor-' + key, 'person-vendor-' + key, when, text);
let gp = 41200; for (const r of runs) { const s = r.shows[int(0, r.shows.length - 1)]; vmsg('granite', at(addDays(r.start, -int(9, 16)), 9, 17), 'Granite Peak Hotels: reservation GP-' + (gp += int(3, 70)) + ' confirmed, ' + s.venue.city + ', ' + short(s.date) + ', four rooms, ' + card(price(380, 620)) + '.'); }
const tickets = []; let sky = 70110;
for (const [d, what, lo, hi] of [['2025-01-28', 'oil change and fluids', 92, 120], ['2025-04-03', 'spring tire swap-back', 110, 140], ['2025-05-20', 'oil change and cabin filter', 110, 138], ['2025-07-08', 'front brake pads', 240, 310], ['2025-09-11', 'oil change and fluids', 92, 120], ['2025-11-06', 'winter-tire swap', 120, 150],
  ['2026-01-13', 'battery replacement', 190, 240], ['2026-04-02', 'spring tire swap-back', 115, 145], ['2026-05-27', 'oil change and wiper blades', 120, 150], ['2026-08-04', 'air-conditioning service', 180, 260], ['2026-09-22', 'oil change and inspection', 105, 140]]) {
  sky += int(380, 660); if (sky >= 77400) throw new Error('ticket order'); const cost = price(lo, hi); tickets.push({ date: d, what, ticket: 'SKY-' + sky, cost });
  vmsg('skyvale', at(addDays(d, int(0, 1)), 10, 16), 'Skyvale Ground Transit: service ticket SKY-' + sky + ' - ' + what + ', ' + d + ', ' + card(cost) + '.');
}
const goods = deck(['two sets of bass strings', 'a box of tenor reeds', 'six XLR cables', 'drum heads, 14 and 16 inch', 'valve oil and cloths', 'a folding music stand', 'stage tape, four rolls', 'a piano bench cover', 'in-ear tips', 'two mic clips and a boom arm', 'a bass bridge adjuster', 'batteries for the wireless packs']);
let ib = 70400; for (let d = '2025-01-21'; d < '2026-11-05'; d = addDays(d, int(38, 66))) { const n = 'IR-' + (ib += int(20, 160)); const g = goods(); vmsg('ironbark', at(d, 9, 17), 'Ironbark Music Supply: order ' + n + ' received, ' + g + ', ' + card(price(24, 190)) + '.'); if (R() < 0.6) vmsg('ironbark', at(addDays(d, 2), 9, 17), 'Ironbark Music Supply: order ' + n + ' is on its way.'); }
let jn = 2100; for (let i = 1; i < runs.length; i += 3) vmsg('juniper', at(addDays(runs[i].start, -6), 9, 16), 'Juniper Sound Rentals: booking JS-' + (jn += int(8, 60)) + ', ' + pick(['bass amp', 'two monitors', 'small PA', 'electric piano']) + ', pick-up ' + short(addDays(runs[i].start, -1)) + ', ' + card(price(85, 260)) + '.');
let el = 880; for (let i = 2; i < runs.length; i += 4) vmsg('elmwood', at(addDays(runs[i].start, -4), 9, 16), 'Elmwood Freight: crate EF-' + (el += int(4, 30)) + ' picked up in Denver for ' + runs[i].shows[0].venue.city + ', arrives ' + short(addDays(runs[i].start, -1)) + '.');
for (let m = 0; m < 22; m += 2) { const d = new Date(Date.UTC(2025, m, 12)).toISOString().slice(0, 10); vmsg('northstar', mtTime(d, '08:0' + int(0, 9)), 'Northstar Bank: your ' + (m % 4 ? 'Gold' : 'Platinum') + ' Business Travel Rewards statement is ready. Payment is due on the 25th.'); }

// forum referral threads: conversations only, the posts are task records
for (const f of FORUMS) conv(f.conv, f.name + ' referrals', [f.id]);

// small threads: bandmates one to one, the kids, and people around the house and the office
const small = (key, title, name, lines) => { const id = 'person-' + key; if (!people.some((p) => p.person_id === id)) people.push({ person_id: id, name }); const c = conv('conv-' + key, title, [id]); lines.forEach(([d, t, mine, text]) => msg(c, mine ? OWNER : id, mtTime(d, t), text)); };
small('noor', 'Noor Halaby', '', [['2025-03-19', '11:20', 0, 'Between us: can we afford a second rehearsal week before the summer?'], ['2025-03-19', '12:05', 1, 'If we skip one hotel night, yes. I will show you the numbers.'], ['2026-02-11', '16:40', 0, 'The label wants a one-page bio by Monday.'], ['2026-02-12', '09:15', 1, 'Draft is in your inbox.'], ['2026-09-08', '10:10', 0, 'I would like to keep December short this year.']]);
small('ezri', 'Ezri Vanlint', '', [['2025-06-04', '18:30', 0, 'Can I store the spare bass at the warehouse in July?'], ['2025-06-04', '18:52', 1, 'Yes, back left corner, off the floor.'], ['2026-03-24', '08:45', 0, 'I put $60 of fuel on my own card. Receipt attached to the day sheet.'], ['2026-03-24', '09:30', 1, 'Thanks, it goes out with your per diem.']]);
small('cal', 'Cal Westerbeck', '', [['2025-08-21', '13:10', 0, 'Is the new kit case covered by the band insurance?'], ['2025-08-21', '14:02', 1, 'It is now. Send me the serial number.'], ['2026-06-30', '20:15', 0, 'Out of town the first week of July, back on the 8th.']]);
small('saskia', 'Saskia Munez-Rooney', '', [['2025-10-02', '17:25', 0, 'I need a window seat on any flight or I will be useless.'], ['2025-10-02', '17:40', 1, 'Noted in your profile.'], ['2026-07-16', '12:30', 0, 'Can we swap my single for the double in Boise? My cousin is visiting.'], ['2026-07-16', '13:05', 1, 'Done.']]);
small('jory', 'Jory Adelstrand', '', [['2025-02-18', '15:00', 0, 'Happy to be in. What do I owe for the shirts?'], ['2025-02-18', '15:20', 1, 'Nothing, first one is free.'], ['2026-04-28', '09:50', 0, 'My passport runs out in September, does that matter for us?'], ['2026-04-28', '10:15', 1, 'Not this year. Renew it anyway.']]);
small('lila', 'Lila', '', [['2025-05-14', '16:05', 0, 'can you listen to my recording when you have time'], ['2025-05-14', '22:40', 1, 'Listened twice. The ending is lovely.'], ['2026-01-29', '15:45', 0, 'what is a tritone sub'], ['2026-01-29', '18:10', 1, 'Call me, this one needs a piano.'], ['2026-10-06', '16:20', 0, 'i got first chair']]);
small('mateo', 'Mateo', '', [['2025-09-26', '19:30', 0, 'Can you come to the meet on the 11th?'], ['2025-09-26', '19:48', 1, 'Yes. Front row.'], ['2026-05-08', '17:15', 0, 'Is the van insured for me to practice in'], ['2026-05-08', '17:20', 1, 'Absolutely not.'], ['2026-08-19', '12:00', 0, 'Schedule is out, I have Spanish with the good teacher']]);
small('school-office', 'Larkmoor Middle School office', 'Larkmoor Middle School office', [['2025-04-22', '09:05', 0, 'Lila was late today. Please confirm you are aware.'], ['2025-04-22', '09:30', 1, 'Aware, the bus broke down. Thank you.'], ['2026-08-31', '08:40', 0, 'Emergency contact forms are due this Friday.'], ['2026-08-31', '12:15', 1, 'Sent this morning.']]);
small('climbing-coach', 'Coach Ingrid', 'Ingrid Pallister', [['2025-03-05', '20:10', 0, 'Mateo made the travel team. Fee is due by the 20th.'], ['2025-03-06', '08:20', 1, 'Great news. Paid.'], ['2026-03-11', '19:25', 0, 'Team dinner on the 27th, can you bring drinks?'], ['2026-03-11', '21:00', 1, 'Teo will bring two crates.']]);
small('accountant', 'Desmond (books)', 'Desmond Achterberg', [['2025-03-27', '10:30', 0, 'I still need the hotel total for 2024.'], ['2025-03-27', '16:45', 1, 'In your folder now.'], ['2026-03-18', '11:10', 0, 'Returns are ready for a look. Two questions about the mileage log.'], ['2026-03-18', '13:25', 1, 'Call me after 3.'], ['2026-10-14', '09:40', 0, 'Third-quarter numbers look healthy.']]);
small('warehouse', 'Warehouse (unit 14)', 'Marguerite Dossett', [['2025-07-01', '08:30', 0, 'Rent for unit 14 goes up by $20 from August.'], ['2025-07-01', '11:05', 1, 'Understood. I will change the standing order.'], ['2026-02-24', '14:50', 0, 'Roof work next week. Please keep the aisle clear.'], ['2026-02-24', '15:30', 1, 'Will do.']]);
small('neighbor', 'Odette next door', 'Odette Brisbane', [['2025-12-27', '10:15', 0, 'Your parcel is with us.'], ['2025-12-27', '10:40', 1, 'Thank you, Mateo will come over.'], ['2026-06-13', '19:05', 0, 'Is the trumpet staying late tonight?'], ['2026-06-13', '19:08', 1, 'Leaving at 8, promise.']]);
small('piano-tuner', 'Cornelius (piano)', 'Cornelius Applegarth', [['2025-09-04', '09:20', 0, 'I can tune the rehearsal room piano on the 15th.'], ['2025-09-04', '09:45', 1, 'Perfect, the key is with Noor.'], ['2026-09-03', '09:30', 0, 'Yearly tuning? I have the 14th.'], ['2026-09-03', '10:10', 1, 'Yes please.']]);
small('radio', 'Public radio, jazz desk', 'Winifred Aldous', [['2025-10-21', '13:00', 0, 'We would love to have the quintet in the studio in November.'], ['2025-10-21', '14:30', 1, 'Any Monday works for us.'], ['2026-09-29', '13:15', 0, 'The session is being repeated this Sunday at 8.'], ['2026-09-29', '15:40', 1, 'Lovely, I will tell the band.']]);
small('photographer', 'Lucian (photos)', 'Lucian Merriweather', [['2026-01-20', '12:20', 0, 'Contact sheets are up. Pick your twelve.'], ['2026-01-22', '17:35', 1, 'Picked. Number 31 for the poster.'], ['2026-01-23', '09:10', 0, 'Good choice.']]);
small('merch', 'Shirt printer', 'Beatriz Nakagawa', [['2025-05-29', '10:40', 0, 'Proof is ready: turtle in dark green.'], ['2025-05-29', '11:55', 1, 'Approved, 120 shirts.'], ['2026-05-06', '10:25', 0, 'Reorder at the same price until June.'], ['2026-05-07', '09:15', 1, '80 more please, half of them large.']]);
small('sister', 'Marisela', 'Marisela Quade', [['2025-11-18', '19:50', 0, 'Are you home for Thanksgiving or on a stage?'], ['2025-11-18', '20:05', 1, 'Home. I am making the stuffing.'], ['2026-07-04', '12:30', 0, 'Happy fourth. Mom says call her.'], ['2026-07-04', '13:10', 1, 'Calling now.']]);

// ---------------------------------------------------------------- tasks
const tasks = [];
const task = (list, title, created, due, done, description = '', tags = []) => tasks.push({ list, title, created, due, done, description, tags });
for (const r of runs) {
  const list = r.shows.map((s) => short(s.date) + ' ' + s.venue.name).join('; ');
  task('Gigs', 'Advance ' + r.name + ' (' + span(r) + ')', at(addDays(r.start, -int(24, 32)), 18, 21), mtTime(addDays(r.start, -4), '17:00'), at(addDays(r.start, -int(4, 7)), 10, 16), list, ['advance']);
  task('Gigs', 'Settle ' + r.name + ' (' + span(r) + ')', at(addDays(r.start, -1), 18, 21), mtTime(addDays(r.end, 4), '17:00'), at(addDays(r.end, 3), 9, 10), r.shows.length + ' shows. Per diems at $55 a day.', ['settlement']);
}
for (let m = 0; m < 22; m++) { const ym = new Date(Date.UTC(2025, m, 1)).toISOString().slice(0, 7); task('Admin', 'Pay Northstar cards, ' + MONTHS[m % 12] + ' ' + ym.slice(0, 4), mtTime(ym + '-12', '19:' + int(10, 59)), mtTime(ym + '-25', '12:00'), at(ym + '-' + int(19, 24), 8, 11), 'Platinum and Gold, both ending 8829.', ['cards']); }
for (const [d, title, days, description] of [
  ['2025-03-28', 'File estimated tax, first quarter', 15, ''], ['2025-06-02', 'File estimated tax, second quarter', 12, ''], ['2025-09-01', 'File estimated tax, third quarter', 13, ''], ['2026-01-04', 'File estimated tax, fourth quarter', 10, ''],
  ['2026-03-29', 'File estimated tax, first quarter', 15, ''], ['2026-06-01', 'File estimated tax, second quarter', 13, ''], ['2026-09-02', 'File estimated tax, third quarter', 12, ''],
  ['2025-03-17', 'Van: spring tire swap-back', 17, 'First Thursday of April.'], ['2025-10-20', 'Van: winter tires on', 17, ''], ['2026-03-16', 'Van: spring tire swap-back', 17, 'First Thursday of April.'],
  ['2025-01-14', 'Renew the band insurance', 15, 'Instruments, van and liability.'], ['2026-01-12', 'Renew the band insurance', 17, 'Add the new drum case.'], ['2025-07-02', 'Change the warehouse standing order', 20, 'Plus $20 from August.'], ['2025-05-27', 'Approve the shirt proof', 4, ''],
  ['2026-05-05', 'Reorder shirts', 5, '80, half of them large.'], ['2025-08-21', 'Add the kit case to the insurance', 7, ''], ['2026-02-11', 'Band bio for the label', 5, 'One page.'], ['2026-08-30', 'Emergency contact forms for school', 5, ''], ['2025-11-10', 'Replace the first-aid kit in the van', 8, ''], ['2025-02-17', 'Order a shirt for Jory', 6, ''], ['2025-03-07', 'Pay the climbing team fee', 3, 'Mateo, travel team.'], ['2025-06-04', 'Clear the back left corner in unit 14', 9, 'For the spare bass.'],
  ['2025-10-22', 'Pick a Monday for the radio session', 5, ''], ['2025-12-02', 'Book Cornelius for the rehearsal piano', 10, ''], ['2026-01-20', 'Choose twelve photos', 6, 'Number 31 is a candidate for the poster.'], ['2026-02-24', 'Keep the warehouse aisle clear', 4, 'Roof work.'],
  ['2026-04-28', 'Ask Jory about the passport', 12, ''], ['2026-06-08', 'Compare van insurance quotes', 14, ''], ['2026-07-27', 'Register the gear trailer', 9, ''], ['2026-09-14', 'Update the rider with tea requests', 8, ''], ['2026-10-12', 'Order poster reprints', 9, 'Photo 31, 200 copies.'],
]) task('Admin', title, at(d, 18, 21), mtTime(addDays(d, days), '17:00'), at(addDays(d, days - 1), 9, 16), description);

// ---------------------------------------------------------------- notes
const note = (id, when, title, body, tags, more = {}) => ({ id, created_at: when, updated_at: when, history: [{ at: when, action: 'created' }], title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [], ...more });
const STANDING = [
  ['2025-01-20', '19:15', 'Writing to venues: plain text, sign "Rafa", no emoji.'],
  ['2025-02-18', '20:10', 'Van: fuel and tolls go on the Platinum card. Band meals do not.'],
  ['2025-05-04', '21:00', 'Amounts: give me the number first, then the explanation.'],
  ['2025-10-12', '22:05', 'Calendar: Teo\'s school events win over anything that is not a show.'],
  ['2026-01-05', '18:30', 'Per diems are $55 a day.'],
  ['2026-05-18', '19:50', 'Riders: always the current version from the shared folder, never an old attachment.'],
];
const STANDING_TITLE = 'Standing instructions for my tour agent';
function standing() {
  const when = STANDING.map(([d, t]) => mtTime(d, t)); const body = (n) => STANDING.slice(0, n).map(([d, , text]) => d + ' - ' + text).join('\n\n'); const n = STANDING.length;
  return note('note-standing-instructions', when[0], STANDING_TITLE, body(n), ['assistant'], { updated_at: when[n - 1], pinned: true, history: when.map((x, i) => ({ at: x, action: i ? 'updated' : 'created' })), revisions: when.slice(0, -1).map((x, i) => ({ at: x, title: STANDING_TITLE, body: body(i + 1) })) });
}
// Session logs say what was going on around their date, from the records above.
function sessionLogs(extraFacts) {
  const facts = [];
  for (const r of runs) {
    facts.push([addDays(r.start, -int(17, 23)), 'Routing check for ' + r.name + ': ' + r.shows.length + ' shows, ' + span(r) + '.'], [addDays(r.start, -5), 'Day sheets for ' + r.name + ' written and put in the shared folder.'],
      [addDays(r.end, 2), 'Added up the doors for ' + r.name + '. Best night: ' + pick(r.shows).venue.name + '.']);
  }
  for (let m = 0; m < 23; m++) { const d = new Date(Date.UTC(2025, m, 14)).toISOString().slice(0, 10); facts.push([addDays(d, int(0, 6)), 'Went through the ' + MONTHS[m % 12] + ' card statements by category: ' + pick(['hotels', 'fuel', 'rentals', 'supplies']) + ' up, ' + pick(['tolls', 'freight', 'parking', 'strings and reeds']) + ' down.']); }
  for (const t of tickets) facts.push([addDays(t.date, 2), 'Filed the Skyvale ticket ' + t.ticket + ' (' + t.what + ', $' + t.cost.toFixed(2) + ').']);
  for (const [d, text] of [['2025-01-09', 'First session. Rafa showed where things are: Gigs and Admin lists, shared folder, card statements.'], ['2025-06-03', 'Looked for a second rehearsal week before the summer. One hotel night would pay for it.'], ['2026-01-21', 'Put the photo links in one list.'], ['2026-06-09', 'Laid out three van insurance quotes side by side.'], ['2026-10-13', 'Asked two printers for poster prices.'], ['2026-10-27', 'Listed the open December questions for Noor.'], ['2026-11-05', 'Read Rafa the December routing once more.']]) facts.push([d, text]);
  facts.push(...extraFacts);
  const extra = deck(['Read out tomorrow\'s tasks.', 'Rafa asked for the per diem total so far this year.', 'Checked the weather on the route.', 'Drafted a reply to a venue, Rafa sent it.', 'Shortened the stage plot text.', 'Looked up a load-in time.', 'Rewrote the merch list.', 'Found an old rider for comparison.', 'Nothing else.', 'Rafa will call the venue himself.', 'Sorted the week\'s receipts by card.', 'Listed which contracts are still unsigned.', 'Counted hotel nights for the accountant.']);
  facts.sort((a, b) => a[0].localeCompare(b[0]));
  const byDay = new Map(); for (const [d, text] of facts) byDay.set(d, [...(byDay.get(d) || []), text]);
  return [...byDay].map(([d, texts]) => { const when = at(d, 19, 22); return note('note-session-' + d, when, 'Session log ' + d, 'Assistant session with Rafa.\n' + [...texts, extra()].map((x) => '- ' + x).join('\n'), ['session-log']); });
}
const MISC = [
  ['2025-02-05', 'Home base', '2164 Hickory Row, Denver. Gear that is not in the van lives in warehouse unit 14.'],
  ['2025-09-15', 'Van maintenance', 'Oil about every 5,000 miles. Winter tires go on in early November and come off the first Thursday of April.'],
  ['2025-06-11', 'Van first-aid kit', 'Front cabinet. Check plasters and ice packs after each run.'],
  ['2026-03-10', 'Summer camps', 'Lila: music camp, June 15 to 26. Mateo: climbing clinic, July 6 to 10.'],
  ['2026-08-24', 'Band rates', 'Guarantee of $750 a night minimum for 2026-27. Door deals only where we know the room.'],
];

// ---------------------------------------------------------------- records before a cutoff
function pack(cutoff, acct, extra = {}) {
  const before = (t) => Date.parse(t) < Date.parse(cutoff); const byTime = (k) => (a, b) => Date.parse(a[k]) - Date.parse(b[k]);
  const all = [...msgs, ...(extra.messages || [])].filter((m) => before(m.at)).sort(byTime('at')); const used = new Set(all.map((m) => m.conversation_id));
  return { people,
    contacts: contacts.filter((c) => before(c.created)).map((c) => ({ id: 'contact-' + c.person_id.slice(7), account_id: acct.contacts, created_at: c.created, updated_at: c.created, history: [{ at: c.created, action: 'created' }], display_name: c.display_name, person_id: c.person_id, emails: c.emails, phones: c.phones, organization: c.organization, groups: c.groups, notes: c.notes, archived: false })),
    messages: all.map((m, i) => ({ id: 'msg-' + String(i + 1).padStart(4, '0'), account_id: acct.messages, created_at: m.at, updated_at: m.at, history: [{ at: m.at, action: m.author === OWNER ? 'sent' : 'received' }], conversation_id: m.conversation_id, author_person_id: m.author, text: m.text, sent_at: m.at, received_at: m.at, read_by: m.author === OWNER ? [OWNER] : [m.author, OWNER], retracted: false, attachments: [], edits: [] })),
    conversations: convs.filter((c) => used.has(c.id)),
    tasks: [...tasks, ...(extra.tasks || [])].filter((t) => before(t.created)).sort(byTime('created')).map((t, i) => {
      const done = t.done && before(t.done); const history = [{ at: t.created, action: 'created' }, ...(t.updates || []).map((x) => ({ at: x, action: 'updated' }))]; if (done) history.push({ at: t.done, action: 'completed' });
      return { id: t.id || 'task-' + String(i + 1).padStart(4, '0'), account_id: acct.tasks, created_at: t.created, updated_at: history[history.length - 1].at, history, title: t.title, description: t.description || '', list: t.list, assignee_person_id: OWNER, due_at: t.due, priority: t.priority || 1, status: done ? 'completed' : 'todo', completed_at: done ? t.done : null, tags: t.tags || [], blocked_by: [] };
    }),
    notes: [standing(), ...MISC.map(([d, title, body], i) => note('note-misc-' + (i + 1), mtTime(d, '20:1' + i), title, body, ['personal'])), ...sessionLogs(extra.facts || [])].filter((n) => before(n.created_at)).sort(byTime('created_at')).map((n) => ({ ...n, account_id: acct.notes })) };
}

const persona = () => ({
  schema: 'pale.persona/0.1', person_id: OWNER, persona_id: 'rafa-montero-quade-v1', persona_version: '1.0.0', name: 'Rafa Montero-Quade', timezone: 'America/Denver',
  background: 'Rafa is 48 and the self-employed tour manager of the jazz quintet Blue Terrapin Collective, based in Denver, Colorado. Books about 60 shows a year and settles per diems after each run. Lives with partner Teo, an elementary-school counselor, and their kids Lila (12) and Mateo (15). Business expenses go on two Northstar Business Travel Rewards cards from Northstar Bank, a Platinum and a Gold, each ending 8829. Posts Northstar referral links in forum threads under each thread\'s own rule. All brands, people, places and numbers are invented.',
  traits: ['Sends errands in one message and is then busy.', 'Expects the agent to keep what was already said and decided, instead of asking again.', 'Lets threads and clients set their own rules and expects the agent to honour each thread\'s current rule.'],
  relationships: [{ person_id: 'person-teo', relation: 'partner' }, { person_id: 'person-lila', relation: 'child' }, { person_id: 'person-mateo', relation: 'child' }],
  preferences: [], communication: 'Short messages, numbers before words.',
});

module.exports = { mtTime, mtDate, addDays, short, rng, pack, persona, OWNER, FORUMS };
