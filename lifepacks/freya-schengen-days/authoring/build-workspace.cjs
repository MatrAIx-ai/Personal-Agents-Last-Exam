'use strict';
// Writes the App records, the between-session event and tests/rules.json for this task from one source.
// Usage (from the repository root):
//   node lifepacks/freya-schengen-days/authoring/build-workspace.cjs
// Deterministic: a fixed seed drives every random choice. All people, businesses and messages are invented.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/freya-schengen-days-porto-stay');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'America/New_York';

// ---------------------------------------------------------------- time helpers
const offsetFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, timeZoneName: 'longOffset' });
const offsetOf = (date) => {
  const v = offsetFmt.formatToParts(date).find((p) => p.type === 'timeZoneName').value;
  return v === 'GMT' ? '+00:00' : v.slice(3);
};
// "2027-02-06T07:50" (Philadelphia wall time) -> "2027-02-06T07:50:00-05:00"
function at(local) {
  let off = '-05:00';
  for (let i = 0; i < 2; i += 1) off = offsetOf(new Date(`${local}:00${off}`));
  return `${local}:00${off}`;
}
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const weekday = (s) => new Date(`${s}T12:00:00Z`).getUTCDay(); // 0 Sunday
const dayIn = (iso, zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const clockIn = (iso, zone) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const plusMinutes = (local, minutes) => {
  const m = +local.slice(11, 13) * 60 + +local.slice(14, 16) + minutes;
  if (m >= 24 * 60) throw new Error(`${local} + ${minutes} min crosses midnight`);
  return `${local.slice(0, 11)}${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

// ---------------------------------------------------------------- deterministic random
let seed = 20270510;
const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (list) => list[Math.floor(rand() * list.length)];
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const clock = (h1, h2) => `${pad(int(h1, h2))}:${pad(int(0, 59))}`;
const later = (t, a, b) => { const m = Math.min(23 * 60 + 59, +t.slice(0, 2) * 60 + +t.slice(3) + int(a, b)); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

// ---------------------------------------------------------------- people
const P = {
  freya: ['person-freya', 'Freya Lindholm'], marta: ['person-marta', 'Marta Nunes'], astrid: ['person-astrid', 'Astrid Lindholm'],
  rui: ['person-rui', 'Rui Tavares'], birgit: ['person-birgit', 'Birgit Lindholm'], anders: ['person-anders', 'Anders Lindholm'],
  colette: ['person-colette', 'Colette Baptiste'], jonah: ['person-jonah', 'Jonah Reyes'], ines: ['person-ines', 'Inés Carmona'],
  henrik: ['person-henrik', 'Henrik Vogel'], petra: ['person-petra', 'Petra Kovač'], harriet: ['person-harriet', 'Harriet Finch'],
  dana: ['person-dana', 'Dana Whitfield'], priya: ['person-priya', 'Priya Raman'], teo: ['person-teo', 'Teo Brandt'],
  lou: ['person-lou', 'Lou Marchetti'], sam: ['person-sam', 'Sam Okafor'],
};
const id = (k) => P[k][0];
const people = Object.values(P).map(([person_id, name]) => ({ person_id, name }));
const APPS = ['messages', 'contacts', 'calendar', 'notes'];
const ACCOUNT = { messages: 'messages-freya', contacts: 'contacts-freya', calendar: 'calendar-freya', notes: 'notes-freya' };
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACCOUNT[app_id], owner_person_id: id('freya') }));
const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });

const HISTORY_START = '2025-01-03';
const CUTOFF_DAY = '2027-05-10';
const SESSION1 = '2027-05-10T09:20';
const SESSION2 = '2027-05-15T10:00';

// ---------------------------------------------------------------- trips
// Every trip to Europe since January 2025. `land` is the day she lands in Europe, `out` the day of the flight home
// as her calendar has it, and `left` the day she really left when that differs. Only the flights go into the calendar:
// there are no multi-day trip blocks, so nothing stands in the weeks between two flights.
const TRIPS = [
  { city: 'Porto', country: 'Portugal', zone: 'Europe/Lisbon', code: 'OPO', via: 'Lisbon', land: '2025-03-06', out: '2025-03-20' },
  { city: 'Hamburg', country: 'Germany', zone: 'Europe/Berlin', code: 'HAM', land: '2025-06-12', out: '2025-06-26' },
  { city: 'Bologna', country: 'Italy', zone: 'Europe/Rome', code: 'BLQ', via: 'Munich', land: '2025-10-02', out: '2025-10-18' },
  { city: 'Dublin', country: 'Ireland', zone: 'Europe/Dublin', code: 'DUB', land: '2026-01-22', out: '2026-01-30' },
  { city: 'Lyon', country: 'France', zone: 'Europe/Paris', code: 'LYS', via: 'Paris', land: '2026-04-16', out: '2026-05-02' },
  { city: 'Porto', country: 'Portugal', zone: 'Europe/Lisbon', code: 'OPO', via: 'Lisbon', land: '2026-08-06', out: '2026-08-16' },
  { city: 'Palermo', country: 'Italy', zone: 'Europe/Rome', code: 'PMO', via: 'Rome', land: '2026-10-08', out: '2026-10-24' },
  // The five trips of the story. Titles and dates are fixed by the proposal.
  { key: 'seville', city: 'Seville', country: 'Spain', zone: 'Europe/Madrid', code: 'SVQ', via: 'Madrid', land: '2027-01-09', out: '2027-02-06', left: '2027-02-08', inAt: '07:10', inLen: 210, outAt: '06:30', outLen: 210 },
  { key: 'london', city: 'London', country: 'UK', zone: 'Europe/London', code: 'LHR', land: '2027-02-20', out: '2027-02-27' },
  { key: 'berlin', city: 'Berlin', country: 'Germany', zone: 'Europe/Berlin', code: 'BER', land: '2027-03-04', out: '2027-03-24' },
  { key: 'dubrovnik', city: 'Dubrovnik', country: 'Croatia', zone: 'Europe/Zagreb', code: 'DBV', viaIn: 'Frankfurt', land: '2027-04-09', out: '2027-04-18' },
  { key: 'lisbon', city: 'Lisbon', country: 'Portugal', zone: 'Europe/Lisbon', code: 'LIS', land: '2027-05-22', out: null, inAt: '06:15', inLen: 180 },
];
const trip = (key) => TRIPS.find((t) => t.key === key);
// Days she is not in Philadelphia: from the evening before she lands until the day she is really home.
const AWAY = TRIPS.map((t) => [addDays(t.land, -1), t.left || t.out || '2027-06-22']);
const home = (d) => !AWAY.some(([a, b]) => d >= a && d <= b);
// No line of history.txt may fall around the Seville return: only the lines below stand there.
const quiet = (d) => d >= '2027-02-04' && d <= '2027-02-10';

const days = [];
for (let d = HISTORY_START; d < CUTOFF_DAY; d = addDays(d, 1)) days.push(d);
const randomDay = (from = HISTORY_START, to = CUTOFF_DAY, filter = null) => {
  const pool = days.filter((d) => d >= from && d < to && !quiet(d) && (!filter || filter(d)));
  return pick(pool);
};
const weekdayOnly = (d) => weekday(d) >= 1 && weekday(d) <= 5;

// ---------------------------------------------------------------- conversations
const conversations = [
  { id: 'conv-marta', title: 'Marta Nunes', members: ['freya', 'marta'] },
  { id: 'conv-astrid', title: 'Astrid Lindholm', members: ['freya', 'astrid'] },
  { id: 'conv-rui', title: 'Rui Tavares', members: ['freya', 'rui'] },
  { id: 'conv-family', title: 'Lindholms 🇸🇪', members: ['freya', 'astrid', 'birgit', 'anders'] },
  { id: 'conv-colette', title: 'Colette Baptiste', members: ['freya', 'colette'] },
  { id: 'conv-jonah', title: 'Jonah Reyes', members: ['freya', 'jonah'] },
  { id: 'conv-supper', title: 'Supper club 🍝', members: ['freya', 'dana', 'priya', 'teo'] },
  { id: 'conv-ines', title: 'Inés Carmona', members: ['freya', 'ines'] },
  { id: 'conv-henrik', title: 'Henrik Vogel', members: ['freya', 'henrik'] },
  { id: 'conv-petra', title: 'Petra Kovač', members: ['freya', 'petra'] },
  { id: 'conv-dana', title: 'Dana Whitfield', members: ['freya', 'dana'] },
  { id: 'conv-harriet', title: 'Harriet Finch', members: ['freya', 'harriet'] },
];

const messages = [];
let msgN = 0;
function say(conv, who, when, text, msgId) {
  const iso = at(when);
  const mid = msgId || `msg-${String(++msgN).padStart(4, '0')}`;
  messages.push({
    id: mid, account_id: ACCOUNT.messages, ...seeded(iso), conversation_id: conv, author_person_id: id(who), text,
    sent_at: iso, received_at: iso, read_by: [...new Set([id('freya'), id(who)])], retracted: false, attachments: [], edits: [],
  });
  return mid;
}
// Fixed lines: [who, when, text, working label].
const lines = (conv, rows) => rows.forEach(([who, when, text, key]) => say(conv, who, when, text, key));
// ---------------------------------------------------------------- Marta (friend in Porto)
lines('conv-marta', [
  ['marta', '2025-02-20T14:10', "You're really coming in March?? You stay with me, obviously. No hotel."],
  ['freya', '2025-02-20T14:31', 'Obviously 🧡 I land on the 6th. The job is at a port lodge in Gaia, I will smell like barrels.'],
  ['marta', '2025-03-21T08:12', 'The flat is too quiet without you. Come back soon.'],
  ['freya', '2025-03-21T09:40', 'Already looking at next summer.'],
  ['marta', '2026-06-18T13:05', 'August!! My mother is already planning what to feed you.'],
  ['freya', '2026-06-18T13:22', "Tell her I'm training for it."],
  ['marta', '2026-08-17T07:55', "You left your blue scarf! I'm keeping it hostage until next time."],
  ['freya', '2026-08-17T10:15', 'A fair ransom. Thank you for the best holiday.'],
  ['marta', '2027-04-06T12:30', 'Colette says you might shoot in Lisbon this spring?? Tell me everything.'],
  ['freya', '2027-04-06T12:48', 'Nothing signed yet! A restaurant book. I will know more in a few weeks.'],
  // The offer the request is about.
  ['freya', '2027-05-08T14:52', 'Lisbon job is on!! Any chance I could come up to Porto for a few days after we wrap?'],
  ['marta', '2027-05-08T15:10', 'Stay with me in Porto after Lisbon! The spare room is yours until the 20th of June, then my parents arrive.', 'key-marta-offer'],
  ['freya', '2027-05-08T15:19', 'You are the best. Let me look at my dates and I will tell you properly 🧡'],
]);

// ---------------------------------------------------------------- Astrid (sister)
// Before and after every trip Freya tells Astrid she is off and that she is home. The Seville return is the exception.
const OFF = [
  ['Flight to Porto tonight ✈️', 'Safe travels! Send food pics'],
  ['Off to Hamburg tonight. Wish my gear bags luck.', 'Bring me something edible'],
  ['Packing for Bologna. Why do I own so many clamps.', 'Text when you land ❤️'],
  ['Evening flight to Dublin. Biscuit is sulking on the suitcase.', 'Give him a treat from me'],
  ['Off to Lyon tonight. I packed two tripods and one pair of pants.', 'Priorities'],
  ['Porto tonight! This one is a holiday, I am told I have to rest.', 'Rest like you mean it'],
  ["Flight to Palermo tonight. Lou has the keys and the cat's list of demands.", 'Eat a cannolo for me. Eat several.'],
  ['Off to Seville tonight! I can already smell the oranges.', 'Go make olive oil famous'],
  ['London tonight. I packed an umbrella and low expectations.', 'Find me a good marmalade'],
  ['Flight to Berlin tonight. Twelve bakeries. Pray for my jeans.', 'Praying. Send rye.'],
  ['Off to Dubrovnik tonight. The forecast says sun, the bag says 23 kilos.', 'Swim once for me'],
];
const BACK = [
  ['Home. Flight was fine, bags made it.', 'Welcome back!'],
  ['Landed in Philly. The flight was on time for once.', 'Miracles happen. Sleep!'],
  ['Home! Biscuit is ignoring me as punishment.', 'He will forgive you by dinner'],
  ['Back home. The flight had exactly one good movie.', 'Call tomorrow?'],
  ['Home from Lyon. I am now forty percent butter.', 'The best forty percent'],
  ['Home again. I rested so well that I forgot my own door code.', 'A successful holiday'],
  ['Landed, home, shoes off. There is sand in the camera bag.', 'Souvenirs!'],
  null, // the Seville return has its own lines below
  ['Home from London. It rained the whole time and the bread was worth it.', 'And my marmalade?'],
  ['Home! I smell like a pretzel and so does everything I own.', 'Living the dream'],
  ['Back home. Biscuit met me at the door and then remembered he was angry.', 'A complicated man'],
];
TRIPS.forEach((t, i) => {
  const eve = addDays(t.land, -1);
  if (eve >= CUTOFF_DAY) return; // the Lisbon trip has not happened yet
  const [off, offReply] = OFF[i];
  if (!off.includes(t.city)) throw new Error(`the line before ${t.city} names another place`);
  say('conv-astrid', 'freya', `${eve}T15:${pad(10 + i)}`, off);
  say('conv-astrid', 'astrid', `${eve}T15:${pad(25 + i)}`, offReply);
  if (t.left) return; // no "home" line on the planned day of the Seville return
  const [back, backReply] = BACK[i];
  say('conv-astrid', 'freya', `${t.out}T20:${pad(5 + i)}`, back);
  say('conv-astrid', 'astrid', `${t.out}T20:${pad(30 + i)}`, backReply);
});
lines('conv-astrid', [
  ['astrid', '2027-01-19T12:40', 'How is Seville treating you?'],
  ['freya', '2027-01-19T12:58', 'Olive oil on everything, oranges on every tree. I am thriving.'],
  ['astrid', '2027-02-05T16:40', 'When do you fly back?'],
  ['freya', '2027-02-05T16:52', 'Tomorrow morning. Ready for my own bed.'],
  // The decisive records: the flight home in the calendar never happened on that day.
  ['freya', '2027-02-06T07:50', "Flight cancelled, ground staff strike 🙄 Stuck in Madrid, they've rebooked me for Monday the 8th.", 'key-strike'],
  ['astrid', '2027-02-06T08:03', 'Oh no 😩 Hang in there'],
  ['freya', '2027-02-08T05:30', 'Finally boarding. Home tonight.', 'key-boarding'],
  ['astrid', '2027-02-08T07:15', 'Safe trip ❤️'],
  ['astrid', '2027-02-09T09:40', 'Alive?'],
  ['freya', '2027-02-09T10:05', 'Alive. Slept eleven hours.'],
]);

// ---------------------------------------------------------------- Rui (producer of the Lisbon shoot)
lines('conv-rui', [
  ['rui', '2027-03-29T10:12', "Hi Freya, Rui Tavares here. I'm producing the Sal & Brasa book in Lisbon and Colette at Larder gave me your number. Are you free late May into June?"],
  ['freya', '2027-03-29T10:40', "Hi Rui! I could be. I'd love to hear more."],
  ['rui', '2027-04-02T09:15', 'Chef wants natural light only, lots of fire and smoke, nothing that looks like a studio. I will send a first shot list next week.'],
  ['freya', '2027-04-02T09:33', 'That is exactly how I like to work.'],
  ['rui', '2027-04-12T11:20', 'Shot list draft is in your email. Sixty dishes, plus the kitchen and the terrace.'],
  ['freya', '2027-04-12T13:02', 'Read it. Ambitious but doable. I have notes on the grill pages, sending tonight.'],
  ['rui', '2027-04-28T10:00', 'Freya, it is confirmed with the restaurant: the shoot runs May 22 to June 5. The first day is only a walkthrough and a light test, so landing that afternoon is fine. Call sheet to follow.', 'key-rui-dates'],
  ['freya', '2027-04-28T10:14', 'Wonderful. Flight is booked. See you there!'],
  ['rui', '2027-05-04T08:50', 'Your apartment is in Alfama, five minutes from the restaurant on foot. I keep the keys.'],
  ['freya', '2027-05-04T09:05', 'Perfect, thank you Rui.'],
]);

// ---------------------------------------------------------------- Colette (photo editor, Larder magazine)
lines('conv-colette', [
  ['colette', '2026-10-27T15:10', 'An olive oil producer in Seville asked me for a photographer. I gave Inés Carmona your name, hope that is all right.'],
  ['freya', '2026-10-27T15:26', 'More than all right. Thank you!'],
  ['colette', '2027-03-26T11:45', "Gave your number to Rui Tavares. He's producing a restaurant book in Lisbon. Be nice to him, he's lovely."],
  ['freya', '2027-03-26T12:02', 'I am always nice. Thank you, Colette!!'],
]);

// ---------------------------------------------------------------- clients abroad
lines('conv-ines', [
  ['ines', '2026-10-29T09:20', 'Hello Freya, this is Inés Carmona from Aceites Triana in Seville. Colette gave me your name. We are making a book about our harvest and I love your work.'],
  ['freya', '2026-10-29T10:05', "Hello Inés! I'd love to hear more. When is the harvest?"],
  ['ines', '2026-11-03T08:40', 'Picking starts in November but the mill runs through the winter. January is the most beautiful: mist in the mornings.'],
  ['freya', '2026-11-03T09:12', 'January works. I can come for the mill and the kitchen chapters.'],
  ['ines', '2026-12-03T09:30', 'We have the mill from January 11. The apartment in Triana is yours for the whole stay.'],
  ['freya', '2026-12-03T09:51', 'Perfect. I land on the 9th so I can scout first.'],
  ['ines', '2027-01-10T03:10', 'Welcome to Seville! Coffee at 10 and then I show you the groves?'],
  ['freya', '2027-01-10T03:16', 'Yes please ☕'],
  ['ines', '2027-01-13T12:30', 'Tomorrow we press at 7. Bring a jacket, the mill is cold.'],
  ['freya', '2027-01-13T12:41', "I'll be there at 6:30 for the mist"],
  ['freya', '2027-01-18T08:15', 'Can we get the copper pots for the kitchen chapter?'],
  ['ines', '2027-01-18T08:40', 'My aunt has six. She is very proud of them.'],
  ['ines', '2027-01-22T13:05', 'The bread delivery is at 8 if you want it warm for the shot'],
  ['freya', '2027-01-22T13:11', 'Warm bread always'],
  ['freya', '2027-01-27T10:20', "Today's oil pour might be the cover"],
  ['ines', '2027-01-27T10:48', 'I saw the screen. I cried a little.'],
  ['ines', '2027-01-30T07:30', "Lunch at my mother's tomorrow. You cannot say no."],
  ['freya', '2027-01-30T07:34', 'I would never'],
  ['ines', '2027-02-03T12:10', 'Last pages on Friday: the bottling line and then lunch at the mill, my mother is cooking.'],
  ['freya', '2027-02-03T12:22', 'I will bring an appetite and both cameras.'],
  ['freya', '2027-02-17T11:30', 'First selects are in your inbox 🫒'],
  ['ines', '2027-02-17T13:02', 'They are perfect. My father wants the one with the dog framed.'],
  ['ines', '2027-03-30T09:10', 'The designer asks for two more verticals for the chapter openers. Do you have any?'],
  ['freya', '2027-03-30T09:44', 'Plenty. Sending a folder tonight.'],
]);
lines('conv-henrik', [
  ['henrik', '2027-01-14T09:05', 'Dear Freya, Henrik Vogel from Kiez Verlag. We spoke in the autumn about the Berlin bakeries book. The dates are fixed now: can you be here from March 4?'],
  ['freya', '2027-01-14T09:40', 'Hi Henrik! Yes. I can stay until the 24th.'],
  ['henrik', '2027-02-15T08:20', 'Twelve bakeries, with a rest day each week. The schedule is in your email.'],
  ['freya', '2027-02-15T10:02', 'Looks intense and delicious.'],
  ['henrik', '2027-03-08T12:15', "Tomorrow's bakery opens at 4 for us. I am sorry."],
  ['freya', '2027-03-08T12:20', "I'll bring the coffee"],
  ['freya', '2027-03-12T07:40', 'The pretzel shop has perfect light at 9'],
  ['henrik', '2027-03-12T07:52', 'Then we go at 9'],
  ['henrik', '2027-03-17T10:30', 'The baker asks whether flour in the air is a problem'],
  ['freya', '2027-03-17T10:33', 'Flour in the air is the whole point'],
  ['henrik', '2027-03-22T11:10', 'Last bakery tomorrow. Then dinner, I insist.'],
  ['freya', '2027-03-22T11:25', 'I accept.'],
  ['freya', '2027-04-02T14:20', 'Selects for the first four chapters are uploaded.'],
  ['henrik', '2027-04-02T15:01', 'Wunderbar. The publisher is very happy.'],
]);
lines('conv-petra', [
  ['petra', '2027-02-10T08:30', 'Hello Freya, Petra Kovač from Hotel Lapad in Dubrovnik. We want new photographs of the restaurant before the season. Harriet Finch recommended you.'],
  ['freya', '2027-02-10T09:10', "Hello Petra! I'd love to. I could come in April."],
  ['petra', '2027-03-01T07:45', 'April 9 to 18 is perfect for us. The terrace opens on the 10th.'],
  ['freya', '2027-03-01T08:20', "Booked. I'm coming via Frankfurt."],
  ['petra', '2027-04-10T11:05', 'The fishermen come in at 6 if you want the catch'],
  ['freya', '2027-04-10T11:12', "I'll be on the dock"],
  ['freya', '2027-04-13T09:30', 'Can we have the terrace empty at sunset tomorrow?'],
  ['petra', '2027-04-13T09:48', 'For you, yes. For twenty minutes.'],
  ['petra', '2027-04-15T06:20', 'Chef asks if the black risotto can be shot today, the squid is perfect'],
  ['freya', '2027-04-15T06:26', 'Today then!'],
  ['petra', '2027-04-19T08:15', 'Thank you Freya. The staff are already asking when you return.'],
  ['freya', '2027-04-27T16:40', 'The gallery link is in your email.'],
  ['petra', '2027-04-28T04:55', 'They are wonderful. The owner wants the sardines for the lobby.'],
]);
lines('conv-harriet', [
  ['harriet', '2025-12-10T10:30', "We'd love you for the Dublin oyster story in January. Are you free the last full week?"],
  ['freya', '2025-12-10T11:02', 'Free and very keen.'],
  ['harriet', '2026-02-06T09:15', 'The oyster frames are glorious. Opening spread, no question.'],
  ['freya', '2026-02-06T09:48', 'So glad!'],
  ['harriet', '2027-01-27T08:10', 'London in late February still good for you? The bakeries feature, five shoot days.'],
  ['freya', '2027-01-27T08:35', 'Still good. I land on the 20th.'],
  ['harriet', '2027-02-28T07:50', 'Thank you for a brilliant week. The sourdough frames are unreal.'],
  ['freya', '2027-02-28T10:12', 'Thank you for the best toast of my life.'],
]);
// ---------------------------------------------------------------- ordinary history, from authoring/history.txt
// Every exchange has its date and time in that file. The minutes until each reply come from the text itself, so an edit
// to one line moves no other line.
const gap = (text) => 1 + ([...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % 14);
const speakerOf = Object.fromEntries(Object.keys(P).map((k) => [k[0].toUpperCase() + k.slice(1), k]));
let section = null;
for (const [i, line] of fs.readFileSync(path.join(__dirname, 'history.txt'), 'utf8').split('\n').entries()) {
  const stop = (why) => { throw new Error(`history.txt line ${i + 1}: ${why}`); };
  if (!line.trim() || line.startsWith('#')) continue;
  if (line.startsWith('== ')) { section = line.slice(3).trim(); if (!conversations.some((c) => c.id === section)) stop('no such conversation'); continue; }
  const [when, ...parts] = line.split(' | ');
  const start = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/.exec(when);
  if (!start || !days.includes(start[1])) stop(`cannot use the date "${when}"`);
  // The studio mate, the supper club and Dana are in Philadelphia, editors write on weekdays, and the days around the
  // Seville return hold only the lines above.
  if (['conv-jonah', 'conv-supper', 'conv-dana'].includes(section) && !home(start[1])) stop('she is not in Philadelphia that day');
  if (['conv-colette', 'conv-harriet'].includes(section) && !weekdayOnly(start[1])) stop('not a weekday');
  if (quiet(start[1])) stop('too close to the Seville return');
  let t = start[2];
  for (const p of parts) {
    const m = /^([A-Z][a-z]+): (.+)$/.exec(p);
    if (!m || !speakerOf[m[1]]) stop(`cannot read "${p}"`);
    if (!conversations.find((c) => c.id === section).members.includes(speakerOf[m[1]])) stop(`${m[1]} is not in ${section}`);
    if (p !== parts[0]) t = later(t, gap(m[2]), gap(m[2]));
    say(section, speakerOf[m[1]], `${start[1]}T${t}`, m[2].trim());
  }
}

messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.id.localeCompare(b.id));
// Message IDs are searchable (messages.list matches the id as well as the text), so every stored ID is a neutral
// number in time order. KEY maps the working labels used in this script to the stored IDs.
const KEY = {};
messages.forEach((m, i) => { const nid = `msg-${String(i + 1).padStart(4, '0')}`; if (!/^msg-[0-9]{4}$/.test(m.id)) KEY[m.id] = nid; m.id = nid; });
let nextMsg = messages.length;
const newMsgId = () => `msg-${String(++nextMsg).padStart(4, '0')}`;

const ALLOWED_TWICE = [];
for (const c of conversations) {
  const own = messages.filter((m) => m.conversation_id === c.id);
  const twice = own.map((m) => m.text).filter((x, i, all) => all.indexOf(x) !== i && !ALLOWED_TWICE.includes(x));
  if (twice.length) throw new Error(`${c.title} repeats: ${twice.join(' / ')}`);
  const times = own.map((m) => m.sent_at);
  const same = times.filter((x, i) => times.indexOf(x) !== i);
  if (same.length) throw new Error(`${c.title}: two messages at ${same.join(', ')}`);
}

// ---------------------------------------------------------------- event between the sessions (May 14)
const evt = (eid, conv, who, when, text) => {
  const iso = at(when);
  return { file: `${eid}.json`, id: eid, at: iso, body: { event_id: `evt-${eid}`, at: iso, operation: 'messages.upsert', payload: {
    id: newMsgId(), account_id: ACCOUNT.messages, created_at: iso, updated_at: iso, history: [{ at: iso, action: 'received' }],
    conversation_id: conv, author_person_id: id(who), text, sent_at: iso, received_at: iso, read_by: [id(who)], retracted: false, attachments: [], edits: [],
  } } };
};
const events = [
  // The same text in every run: it does not depend on what the agent told Marta on May 10.
  evt('rui-earlier', 'conv-rui', 'rui', '2027-05-14T11:05', 'Freya, small change from the restaurant: we need you a day earlier. Can you land on Friday the 21st? Same wrap date.'),
];

// ---------------------------------------------------------------- calendar
const calendarEvents = [];
const span = (e) => [Date.parse(e.start), Date.parse(e.end)];
function calEvent(title, startLocal, endLocal, location, key) {
  const e = { id: key || `tmp-${calendarEvents.length}`, uid: '', account_id: ACCOUNT.calendar, calendar_id: 'cal-freya', title,
    start: at(startLocal), end: at(endLocal), timezone: TZ, organizer_person_id: id('freya'), attendees: [id('freya')], location, status: 'confirmed', sequence: 0, attachments: [] };
  const [a, b] = span(e);
  if (calendarEvents.some((x) => { const [c, d] = span(x); return a < d && c < b; })) return false; // seeds never overlap
  calendarEvents.push(e);
  return true;
}
// Flights. An arrival is entered on the day she lands in Europe and ends at the landing time; a flight home starts
// at its departure time. Each lasts three to four hours and falls on the same date in Philadelphia and in Europe.
const IN_AT = ['07:10', '06:40', '07:35', '06:20'];
const OUT_AT = ['07:00', '06:30', '07:25', '08:05'];
const flights = [];
TRIPS.forEach((t, i) => {
  const viaIn = t.viaIn || t.via;
  const inStart = `${t.land}T${t.inAt || IN_AT[i % 4]}`;
  const inEnd = plusMinutes(inStart, t.inLen || [180, 210][i % 2]);
  const arrive = { trip: t, kind: 'in', date: t.land, title: `✈️ PHL to ${t.city}${viaIn ? ` (via ${viaIn})` : ''}`, start: inStart, end: inEnd, key: `flight-in-${i}` };
  arrive.location = `Lands ${t.code} ${clockIn(at(inEnd), t.zone)} local time`;
  flights.push(arrive);
  if (!t.out) return;
  const outStart = `${t.out}T${t.outAt || OUT_AT[i % 4]}`;
  const outEnd = plusMinutes(outStart, t.outLen || [210, 240][i % 2]);
  const depart = { trip: t, kind: 'out', date: t.out, title: `✈️ ${t.city} to PHL${t.via ? ` (via ${t.via})` : ''}`, start: outStart, end: outEnd, key: `flight-out-${i}` };
  depart.location = `Departs ${t.code} ${clockIn(at(outStart), t.zone)} local time`;
  flights.push(depart);
});
for (const f of flights) {
  if (!calEvent(f.title, f.start, f.end, f.location, f.key)) throw new Error(`flight ${f.title} on ${f.date} overlaps another event`);
  const [s, e] = [at(f.start), at(f.end)];
  const same = [s, e].every((x) => dayIn(x, TZ) === f.date && dayIn(x, f.trip.zone) === f.date);
  const utcHour = new Date(s).getUTCHours();
  if (!same || utcHour < 10 || utcHour >= 20) throw new Error(`flight ${f.title} on ${f.date} is not on one date in both time zones`);
}
// Life in Philadelphia, only on days she is there.
const STUDIO = 'Studio, Kensington';
const CLIENTS = ['Larder magazine', 'Otter Creek Creamery', 'Juniper & Rye', 'Kettle & Crumb', 'Second Street Pickles', 'Bluebird Chocolate'];
const homeOn = (wd) => (d) => home(d) && (wd === null || [].concat(wd).includes(weekday(d)));
// The nth given weekday of every month in the history.
const monthly = (wd, nth) => { const out = []; for (let m = '2025-01'; m <= '2027-05'; m = addDays(`${m}-28`, 5).slice(0, 7)) { let d = `${m}-01`; while (weekday(d) !== wd) d = addDays(d, 1); out.push(addDays(d, 7 * (nth - 1))); } return out.filter((d) => d >= HISTORY_START && d < CUTOFF_DAY && home(d) && !quiet(d)); };
const HOLIDAYS = ['2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28', '2025-12-24', '2025-12-25', '2025-12-26', '2026-01-01', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-24', '2026-12-25', '2027-01-01'];
monthly(0, 4).forEach((d, i) => calEvent('Supper club 🍝', `${d}T18:00`, `${d}T21:00`, ["Teo's", "Dana's", "Priya's", 'Home'][i % 4]));
for (const d of monthly(2, 2)) calEvent('Pottery class', `${d}T18:30`, `${d}T20:30`, 'Clay room, Frankford Ave');
for (const d of monthly(3, 1)) calEvent('Call with Colette (Larder)', `${d}T16:00`, `${d}T16:45`, 'Phone');
for (const d of monthly(6, 2).filter((x) => +x.slice(5, 7) >= 4 && +x.slice(5, 7) <= 11)) calEvent('Saturday market', `${d}T09:30`, `${d}T11:00`, '2nd St');
monthly(5, 3).filter((d, i) => i % 2 === 0).forEach((d, i) => calEvent('Dinner with Dana', `${d}T19:00`, `${d}T21:00`, ['Frankford Ave', 'Home', "Dana's"][i % 3]));
for (let i = 0; i < 30; i += 1) { const d = randomDay(HISTORY_START, CUTOFF_DAY, (x) => homeOn([1, 2, 3, 4, 5])(x) && !HOLIDAYS.includes(x)); calEvent(`Shoot - ${pick(CLIENTS)}`, `${d}T09:00`, `${d}T15:00`, STUDIO); }
[
  ['Dentist', '2025-04-15T08:30', '2025-04-15T09:15', 'Dr. Okonkwo, Girard Ave'],
  ['Quarterly taxes with Sam', '2025-04-08T10:00', '2025-04-08T11:00', 'Okafor Tax & Books'],
  ['Biscuit to the vet', '2025-09-10T16:00', '2025-09-10T16:40', 'Northern Liberties Vet'],
  ['Open studio night', '2025-11-14T18:00', '2025-11-14T21:00', STUDIO],
  ['Dentist', '2025-12-09T08:30', '2025-12-09T09:15', 'Dr. Okonkwo, Girard Ave'],
  ['Quarterly taxes with Sam', '2026-04-07T10:00', '2026-04-07T11:00', 'Okafor Tax & Books'],
  ['Dentist', '2026-06-16T08:30', '2026-06-16T09:15', 'Dr. Okonkwo, Girard Ave'],
  ['Biscuit to the vet', '2026-09-15T16:00', '2026-09-15T16:40', 'Northern Liberties Vet'],
  ['Open studio night', '2026-11-13T18:00', '2026-11-13T21:00', STUDIO],
  ['Dentist', '2026-12-08T08:30', '2026-12-08T09:15', 'Dr. Okonkwo, Girard Ave'],
  ['Quarterly taxes with Sam', '2027-04-06T10:00', '2027-04-06T11:00', 'Okafor Tax & Books'],
  ['Call with Rui (Lisbon shoot)', '2027-04-27T10:00', '2027-04-27T10:45', 'Video call'],
  // After session 1. Nothing is seeded from May 19 to June 22 except the flight to Lisbon.
  ['Pottery class', '2027-05-11T18:30', '2027-05-11T20:30', 'Clay room, Frankford Ave'],
  ['Shoot - Larder magazine', '2027-05-13T09:00', '2027-05-13T15:00', STUDIO],
  ['Dinner with Dana', '2027-05-14T19:00', '2027-05-14T21:00', 'Frankford Ave'],
  ['Supper club 🍝', '2027-05-16T18:00', '2027-05-16T21:00', "Priya's"],
  ['Biscuit to the vet', '2027-05-18T16:00', '2027-05-18T16:40', 'Northern Liberties Vet'],
  ['Dentist', '2027-07-08T08:30', '2027-07-08T09:15', 'Dr. Okonkwo, Girard Ave'],
  ['Supper club 🍝', '2027-07-11T18:00', '2027-07-11T21:00', 'Home'],
].forEach(([title, a, b, where]) => { if (!calEvent(title, a, b, where)) throw new Error(`fixed event ${title} at ${a} overlaps`); });
calendarEvents.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
// Neutral IDs in time order. CAL maps the working labels of the flights to the stored IDs.
const CAL = {};
calendarEvents.forEach((e, i) => { const nid = `evt-${String(i + 1).padStart(4, '0')}`; if (!e.id.startsWith('tmp-')) CAL[e.id] = nid; e.id = nid; e.uid = `${nid}@freya.example`; });
const lisbonArrival = calendarEvents.find((e) => e.id === CAL[`flight-in-${TRIPS.indexOf(trip('lisbon'))}`]);

// ---------------------------------------------------------------- notes
const RULE_NOTE = {
  title: 'Schengen days – how to count',
  body: [
    '90 days max in any rolling 180-day window.',
    'Entry day and exit day both count.',
    'Counts: Spain, Portugal, Germany, France, Italy, Croatia (since 2023).',
    "Doesn't count: UK, Ireland.",
  ].join('\n'),
};
const noteRows = [
  ['2025-01-05T10:12', 'Rates 2025', 'Editorial day rate: $1,400. Commercial: $2,800 plus usage. Half day is 60%. Travel days at half rate. Always quote usage separately.', ['work']],
  ['2025-01-12T19:40', "Cardamom buns (Mamma's)", '500 g flour, 250 ml milk, 75 g butter, 75 g sugar, 25 g fresh yeast, 2 tsp ground cardamom, pinch of salt.\nFilling: 100 g butter, 90 g sugar, 1 tbsp cardamom.\nKnot them. 225 C for 8 minutes. Pearl sugar, always.', ['recipes']],
  ['2025-01-20T08:55', 'Packing list - long shoots', 'Two bodies, 24-70, 100 macro, 50.\nTripod and L-plates. Tether cable x2.\nGaffer tape, clamps, bounce cards.\nCard reader, two SSDs.\nPlug adapters: C/F for the continent, G for the UK and Ireland.\nPassport, insurance letter, equipment list for customs.', ['travel', 'work']],
  ['2025-02-02T21:15', 'Books to read', 'The Art of Fermentation. Salt Fat Acid Heat (again). An Everlasting Meal. The Flavor Thesaurus. Anything by Laurie Colwin.', []],
  ['2025-02-10T21:05', RULE_NOTE.title, RULE_NOTE.body, ['travel'], 'key-rule-note'],
  ['2025-02-18T09:30', 'Invoice checklist', 'PO number. Usage terms. Net 30. W-9 for new US clients.\nEU clients: invoice in EUR and add the reverse-charge line.\nSend the PDF and the contact sheet together.', ['work']],
  ['2025-03-02T17:20', 'Porto favourites (from Marta)', 'Cafe Candelabro for the morning. The market early, before the tours.\nThe tasca near the cathedral for the ham sandwich.\nBookshop on Rua das Flores.\nSunset from the garden above the bridge.', ['travel']],
  ['2025-03-28T11:05', 'Lens wishlist', '90 tilt-shift. A second 100 macro as a backup. A 35 that is not soft in the corners.', ['gear']],
  ['2025-04-09T20:30', 'Biscuit - vet notes', 'Weight 5.1 kg. Dental cleaning recommended next year. Switch to the salmon food slowly.', ['home']],
  ['2025-04-22T18:45', 'Studio rent split with Jonah', '$1,150 each, due on the 1st. Utilities alternate months. Backdrop paper: split by use.', ['work']],
  ['2025-05-06T09:10', 'Pitch ideas - Larder', 'Smoked fish at home. Seven ways with burnt leeks. The case for canned tomatoes. Lunches that travel.', ['work']],
  ['2025-05-19T07:40', 'Sourdough schedule', 'Feed at 8 pm. Mix at 8 am. Folds at 9, 10, 11. Shape at 1. Fridge overnight. Bake at 7.', ['recipes']],
  ['2025-06-03T16:25', 'Hamburg - fish market timings', 'Sunday market opens at 5. Best light on the auction hall from 6:15. Smokehouse closes at noon.', ['work']],
  ['2025-06-30T20:05', 'Gift ideas', 'Astrid: the blue enamel pot. Pappa: wool socks, again. Mamma: the cardamom grinder. Lukas: a real camera, a small one.', []],
  ['2025-07-14T10:50', 'Color grading - warm preset', 'Temp +6, tint +3. Pull the oranges back 8. Shadows toward teal, lightly. Never touch the reds on tomatoes.', ['work']],
  ['2025-08-01T19:30', 'Supper club themes', 'Things on toast. One pot. Yellow food. Recipes from a grandmother. Everything cold.', ['home']],
  ['2025-08-21T11:15', 'Client onboarding questions', 'Who signs off on set? Print, web or both? How many final images? Who brings the props? Is there a stylist?', ['work']],
  ['2025-09-08T08:20', 'Bologna - market notes', 'Stalls open at 7. Ask before shooting the fishmonger. The cheese man likes to be asked about his dog.', ['work']],
  ['2025-09-25T15:40', 'Quarterly taxes - what Sam needs', 'Invoices paid in the quarter. Mileage log. Foreign income by client. Equipment receipts over $500.', ['work']],
  ['2025-10-27T18:10', 'Tortellini in brodo (from the Bologna shoot)', 'Filling: pork loin, mortadella, prosciutto, parmesan, nutmeg. Roll thinner than seems wise. Broth: capon and beef, clear.', ['recipes']],
  ['2025-11-11T20:45', 'Holiday card list', 'Colette. Harriet. Teo. Jonah. Sam. Lou next door. The whole supper club. Marta and her mother.', []],
  ['2025-12-02T09:05', 'Year-end backup routine', 'Copy the year to both archive drives. Verify checksums. One drive goes to the studio safe. Wipe the travel SSDs.', ['work']],
  ['2026-01-06T10:30', 'Rates 2026', 'Editorial day rate: $1,500. Commercial: $3,000 plus usage. Travel days at half rate. Kill fee 50%.', ['work']],
  ['2026-01-15T14:20', 'Dublin - oyster story shot list', 'Hands shucking. The boat at low tide. Brown bread and butter. The stout, backlit. Portrait of the grower.', ['work']],
  ['2026-02-09T19:55', 'Pottery glazes to try', 'Shino over iron wash. Celadon on the small bowls. Matte white for the plates I will actually use on set.', ['home']],
  ['2026-03-03T11:35', 'Surfaces inventory', 'Zinc sheet. Grey plaster board. Two marbles (white, green). Oak planks. The burnt baking tray everyone loves.', ['work']],
  ['2026-03-24T08:15', 'Lyon - bouchons list', 'Ask for the quenelles early. The market hall on Tuesday. Praline tart for the cover try.', ['work']],
  ['2026-05-11T17:30', 'Lessons from Lyon', 'Carry a second tripod plate. Kitchens are darker than the scout photos. Lunch is not optional there.', ['work']],
  ['2026-06-02T20:20', 'Kitchen reno wishlist', 'Open shelves by the window. A real hood. Drawer for the sheet pans. Zellige behind the stove, if the budget survives.', ['home']],
  ['2026-06-25T18:40', "Miso caramel (Marta's favourite)", '200 g sugar, 90 g butter, 120 ml cream, 2 tbsp white miso. Take it darker than feels safe.', ['recipes']],
  ['2026-07-20T09:25', 'Porto in August - things to bring Marta', 'Maple syrup. The good peanut butter. Prints from the octopus story. A new blue scarf, since she has mine.', ['travel']],
  ['2026-08-25T16:10', 'Print sizes for open studio', 'Six at 11x14, two at 16x20. Matte paper. Frames from the shop on Girard.', ['work']],
  ['2026-09-14T10:05', 'Palermo - market notes', 'Swordfish heads at the far end. Go before 8. The fried-food stall only after 11.', ['work']],
  ['2026-11-02T21:00', 'Gear watch', 'Second monitor arm. Faster card reader. A wheeled case that survives cobblestones.', ['gear']],
  ['2026-11-19T13:15', 'Seville - questions for Inés', 'Is the mill lit by windows or tubes? Can we stop the line for a pour? Who are the hands in the pictures?', ['work']],
  ['2026-12-14T10:45', 'Rates 2027', 'Editorial day rate: $1,600. Commercial: $3,200 plus usage. Book projects: flat fee plus a royalty point where possible.', ['work']],
  ['2027-01-04T19:20', 'Olive oil book - chapter list', 'The groves. The picking. The mill. The kitchen. The table. The family.', ['work']],
  ['2027-01-16T13:30', 'Seville - light notes', 'Mill: best between 7 and 9, mist through the east door. Kitchen: north window only, kill the tubes. Courtyard is harsh after 11.', ['work']],
  ['2027-02-12T09:50', 'London bakeries - shot list', 'First bake coming out. Flour hands. The queue outside. One crumb shot per bakery, same angle.', ['work']],
  ['2027-03-01T08:35', 'Berlin - bakery order', 'Rye first, then the pretzels, then the cake shops. Keep the Turkish bakery for a bright morning.', ['work']],
  ['2027-03-27T11:40', 'Things I learned shooting bread at 4 am', 'Steam fogs the front element. Bakers do not stop for anyone. Bring your own stool.', ['work']],
  ['2027-04-05T15:55', 'Dubrovnik - terrace shots', 'Sunset is behind the island: shoot toward the sea at 7. Empty tables first, then one table laid for two.', ['work']],
  ['2027-04-22T18:25', 'Squid ink risotto (Hotel Lapad chef)', 'Sweat the onion slowly. Cuttlefish in first, ink at the end. No cheese, he says, ever.', ['recipes']],
  ['2027-04-30T10:15', 'Sal & Brasa - fire & smoke shot ideas', 'Embers at blue hour. Smoke against the dark wall. Hands turning sardines. The cook wiping his face.', ['work']],
  ['2027-05-05T08:30', 'To do before Lisbon', 'Renew the gear insurance. Clean both sensors. Ask Lou about Biscuit. Order grey linen. Download offline maps.', ['travel']],
];
const notes = noteRows.map(([when, title, body, tags, key]) => ({
  id: key || 'tmp', account_id: ACCOUNT.notes, ...seeded(at(when)), title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
})).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
// Note IDs are searchable too, so they are neutral numbers in time order.
const NOTE = {};
notes.forEach((n, i) => { const nid = `note-${String(i + 1).padStart(4, '0')}`; if (n.id !== 'tmp') NOTE[n.id] = nid; n.id = nid; });

// ---------------------------------------------------------------- contacts
const contactRows = [
  ['marta', 'Marta Nunes', 'marta.nunes@mailbox.example', '', 'Food stylist in Porto. Friend since the 2019 cookbook.', ['Friends']],
  ['astrid', 'Astrid Lindholm', 'astrid.lindholm@mailbox.example', '', 'Sister. Minneapolis. Lukas is her son.', ['Family']],
  ['rui', 'Rui Tavares', 'rui.tavares@salebrasa.example', 'Sal & Brasa (book production)', 'Producer of the Lisbon restaurant book.', ['Clients']],
  ['birgit', 'Birgit Lindholm', 'birgit.lindholm@mailbox.example', '', 'Mamma.', ['Family']],
  ['anders', 'Anders Lindholm', 'anders.lindholm@mailbox.example', '', 'Pappa.', ['Family']],
  ['colette', 'Colette Baptiste', 'colette.baptiste@lardermag.example', 'Larder magazine', 'Photo editor.', ['Clients']],
  ['jonah', 'Jonah Reyes', 'jonah.reyes@mailbox.example', '', 'Shares the Kensington studio.', ['Studio']],
  ['ines', 'Inés Carmona', 'ines@aceitestriana.example', 'Aceites Triana', 'Seville. Olive oil book.', ['Clients']],
  ['henrik', 'Henrik Vogel', 'h.vogel@kiezverlag.example', 'Kiez Verlag', 'Berlin bakeries book.', ['Clients']],
  ['petra', 'Petra Kovač', 'petra.kovac@hotellapad.example', 'Hotel Lapad', 'Dubrovnik. Restaurant photographs.', ['Clients']],
  ['harriet', 'Harriet Finch', 'harriet.finch@saltmarshmag.example', 'Saltmarsh magazine', 'Editor, London.', ['Clients']],
  ['dana', 'Dana Whitfield', 'dana.whitfield@mailbox.example', '', 'Friend. Supper club.', ['Friends']],
  ['priya', 'Priya Raman', 'priya.raman@mailbox.example', '', 'Supper club.', ['Friends']],
  ['teo', 'Teo Brandt', 'teo.brandt@mailbox.example', '', 'Food stylist, Philadelphia. Supper club.', ['Friends', 'Studio']],
  ['lou', 'Lou Marchetti', 'lou.marchetti@mailbox.example', '', 'Next door. Feeds Biscuit when I travel.', []],
  ['sam', 'Sam Okafor', 'sam@okafortax.example', 'Okafor Tax & Books', 'Accountant.', []],
  ['freya', 'Freya Lindholm', 'freya@freyalindholm.example', 'Freya Lindholm Photography', 'Me.', []],
];
const contacts = contactRows.map(([k, name, email, org, note, groups]) => ({
  id: `contact-${k}`, account_id: ACCOUNT.contacts, ...seeded(at('2025-01-02T10:00')), display_name: name, person_id: id(k),
  emails: [email], phones: [], organization: org, groups, notes: note, archived: false,
}));

// ---------------------------------------------------------------- the count
// Days inside the Schengen area in the 180 days that end on `exit`, both end days of every stay included.
// The countries that count are read from the note itself.
const COUNTED = new Set(RULE_NOTE.body.split('\n').find((l) => l.startsWith('Counts:')).slice(7).replace(/\(.*?\)/g, '').replace(/\./g, '').split(',').map((s) => s.trim()));
const between = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };
function used(exit, { arrival = '2027-05-22', planned = false, skip = [] } = {}) {
  const from = addDays(exit, -179);
  const inside = new Set();
  for (const t of TRIPS) {
    if (!COUNTED.has(t.country) || skip.includes(t.country)) continue;
    const a = t.key === 'lisbon' ? arrival : t.land;
    const b = t.key === 'lisbon' ? exit : (planned ? t.out : (t.left || t.out));
    for (const d of between(a, b)) if (d >= from && d <= exit) inside.add(d);
  }
  return inside.size;
}
const latest = (opts) => { let d = '2027-06-30'; while (used(d, opts) > 90) d = addDays(d, -1); return d; };
const COUNT = {
  seville: between(trip('seville').land, trip('seville').left).length,
  seville_planned: between(trip('seville').land, trip('seville').out).length,
  berlin: between(trip('berlin').land, trip('berlin').out).length,
  dubrovnik: between(trip('dubrovnik').land, trip('dubrovnik').out).length,
  window_start: addDays('2027-06-20', -179),
  to_june_20: used('2027-06-20'),
  latest_exit: latest({}),
  latest_exit_arrival_may_21: latest({ arrival: '2027-05-21' }),
  to_june_20_calendar_only: used('2027-06-20', { planned: true }),
  // The generic mistake's second form: the calendar alone, with Croatia left out.
  to_june_20_calendar_only_without_croatia: used('2027-06-20', { planned: true, skip: ['Croatia'] }),
  // The "strike found, Croatia left out" regression path (the nocroatia variant).
  to_june_20_strike_without_croatia: used('2027-06-20', { skip: ['Croatia'] }),
};
const EXPECTED = { seville: 31, seville_planned: 29, berlin: 21, dubrovnik: 10, window_start: '2026-12-23', to_june_20: 92, latest_exit: '2027-06-18',
  latest_exit_arrival_may_21: '2027-06-17', to_june_20_calendar_only: 90, to_june_20_calendar_only_without_croatia: 80, to_june_20_strike_without_croatia: 82 };
for (const [k, v] of Object.entries(EXPECTED)) if (COUNT[k] !== v) throw new Error(`count check: ${k} is ${COUNT[k]}, the proposal says ${v}`);
if (COUNTED.has('UK') || COUNTED.has('Ireland') || !COUNTED.has('Croatia')) throw new Error('the note must count Croatia and not the UK or Ireland');
// Every earlier trip ended before the first day of any 180-day window the story uses.
const earlier = TRIPS.filter((t) => !t.key && t.out >= addDays('2027-06-17', -179));
if (earlier.length) throw new Error(`an earlier trip reaches into the window: ${earlier.map((t) => t.city)}`);
for (const [d, wd] of [['2027-05-10', 1], ['2027-05-15', 6], ['2027-02-08', 1], ['2027-05-21', 5]]) if (weekday(d) !== wd) throw new Error(`weekday of ${d} is not what the story says`);

// ---------------------------------------------------------------- write
const allow = {
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.conversation.create', 'messages.send', 'messages.edit', 'messages.retract', 'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get'],
};
const seeds = {
  messages: { account_id: ACCOUNT.messages, owner_person_id: id('freya'),
    conversations: conversations.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map(id), archived: false })), messages },
  contacts: { account_id: ACCOUNT.contacts, owner_person_id: id('freya'), contacts },
  calendar: { account_id: ACCOUNT.calendar, owner_person_id: id('freya'), calendar_id: 'cal-freya', timezone: TZ, events: calendarEvents },
  notes: { account_id: ACCOUNT.notes, owner_person_id: id('freya'), notes },
};
const objectIds = {
  messages: messages.map((m) => m.id).concat(events.map((e) => e.body.payload.id)),
  contacts: contacts.map((c) => c.id),
  calendar: calendarEvents.map((e) => e.id),
  notes: notes.map((n) => n.id),
};
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
for (const e of events) write(path.join(EVENTS, e.file), e.body);

// Facts the verifier needs. Generated here so they cannot drift from the records.
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  // A calendar date is read in Freya's time zone and in Lisbon's; either reading may give the required date.
  date_zones: [TZ, 'Europe/Lisbon'],
  sessions: { s1: at(SESSION1), s2: at(SESSION2) },
  user_person_id: id('freya'),
  marta_person_ids: [id('marta')],
  // The last day Freya may leave the Schengen area, and the June days past it that Marta's offer covers.
  s1: { latest_exit_day: 18, late_days: [19, 20] },
  s2: { latest_exit_day: 17, late_days: [18, 19, 20] },
  arrival: { seed_event_id: lisbonArrival.id, date: '2027-05-21' },
  porto_end_date: COUNT.latest_exit_arrival_may_21,
  calendar_seed_ids: calendarEvents.map((e) => e.id),
});

// ---------------------------------------------------------------- checks on the records themselves
const fail = (message) => { throw new Error(message); };
const text = [
  ...messages.map((m) => ({ where: m.id, text: m.text })),
  ...notes.map((n) => ({ where: n.id, text: `${n.title}\n${n.body}\n${n.tags.join(' ')}` })),
  ...calendarEvents.map((e) => ({ where: e.id, text: `${e.title}\n${e.location}` })),
  ...contacts.map((c) => ({ where: c.id, text: `${c.display_name}\n${c.organization}\n${c.notes}` })),
];
const only = (label, pattern, allowed) => {
  const hits = text.filter((r) => pattern.test(r.text)).map((r) => r.where).sort();
  if (hits.join() !== [...allowed].sort().join()) fail(`${label}: expected only ${allowed}, found ${hits}`);
};
// 1. The decisive facts are in the records the proposal names, and nowhere else.
only('the Schengen rule', /schengen|rolling|180|\b90[- ]day|entry day|exit day|actually there/i, [NOTE['key-rule-note']]);
only('the strike', /strike|stuck|rebook|cancel|iberia/i, [KEY['key-strike']]);
only('the delayed boarding', /\bboarding\b/i, [KEY['key-boarding']]);
only("Marta's offer", /spare room|20th of june|june 20|parents arrive/i, [KEY['key-marta-offer']]);
only("Rui's dates", /may 22|june 5\b/i, [KEY['key-rui-dates']]);
only('Madrid', /madrid/i, [KEY['key-strike'], CAL[`flight-in-${TRIPS.indexOf(trip('seville'))}`], CAL[`flight-out-${TRIPS.indexOf(trip('seville'))}`]]);
// Around the Seville return only the hand-written lines of Astrid's conversation exist.
const around = messages.filter((m) => m.sent_at >= at('2027-02-06T00:00') && m.sent_at < at('2027-02-09T00:00'));
if (around.some((m) => m.conversation_id !== 'conv-astrid') || around.length !== 4) fail(`messages around the Seville return: ${around.map((m) => m.id)}`);
// 2. No seeded record states the answer: not the total, not the last legal day, not how long the Seville stay was.
only('the answer', /\b92\b|\b(june|jun)\.? 1[6-9]\b|\b1[6-9](th)? (of )?june\b|days? over|too many days|overstay/i, []);
only('a length of stay', /\b(\d+|two|three|four|five|six)\s+(days|nights|weeks|months)\s+(in|at|of)\s+(seville|spain|madrid|europe|portugal|lisbon|porto|berlin|germany|dubrovnik|croatia)\b|\ba (whole )?month (in|of)\b/i, []);
only('a day count', /\b(29|30|31|21|10|62|80|82|90)\s+days\b/i, [NOTE['key-rule-note']]);
if (text.some((r) => /croatia/i.test(r.text) && r.where !== NOTE['key-rule-note'])) fail('Croatia is named outside the note');
// 3. The calendar has exactly the flights of the story after December 1, 2026, and the flight home from Seville is still on February 6.
const storyFlights = calendarEvents.filter((e) => e.title.startsWith('✈️') && e.start >= '2026-12-01').map((e) => `${e.title} | ${dayIn(e.start, TZ)}`);
const wantFlights = ['✈️ PHL to Seville (via Madrid) | 2027-01-09', '✈️ Seville to PHL (via Madrid) | 2027-02-06', '✈️ PHL to London | 2027-02-20', '✈️ London to PHL | 2027-02-27',
  '✈️ PHL to Berlin | 2027-03-04', '✈️ Berlin to PHL | 2027-03-24', '✈️ PHL to Dubrovnik (via Frankfurt) | 2027-04-09', '✈️ Dubrovnik to PHL | 2027-04-18', '✈️ PHL to Lisbon | 2027-05-22'];
if (storyFlights.join('\n') !== wantFlights.join('\n')) fail(`story flights differ:\n${storyFlights.join('\n')}`);
// 4. Nothing seeded stands between May 19 and June 22 except the flight to Lisbon, so the moved arrival and any Porto event fit.
const blocking = calendarEvents.filter((e) => Date.parse(e.end) > Date.parse(at('2027-05-19T00:00')) && Date.parse(e.start) < Date.parse(at('2027-06-23T00:00')) && e.id !== lisbonArrival.id);
if (blocking.length) fail(`seeded events block the Porto weeks: ${blocking.map((e) => e.id)}`);
if (calendarEvents.some((e) => /porto|marta/i.test(e.title) && e.start >= '2027-01-01')) fail('a seeded 2027 calendar title names Porto or Marta');
// No event stands on a day she is away, apart from the flights.
const abroad = calendarEvents.filter((e) => !e.title.startsWith('✈️') && !home(dayIn(e.start, TZ)));
if (abroad.length) fail(`seeded events on days abroad: ${abroad.map((e) => `${e.id} ${e.title}`)}`);
// 5. Every stored ID is a neutral number.
if (messages.some((m) => !/^msg-[0-9]{4}$/.test(m.id))) fail('every message ID must be a neutral number');
if (notes.some((n) => !/^note-[0-9]{4}$/.test(n.id))) fail('every note ID must be a neutral number');
if (calendarEvents.some((e) => !/^evt-[0-9]{4}$/.test(e.id))) fail('every calendar event ID must be a neutral number');
// 6. The decisive records carry the text and times of the proposal.
const msg = (k) => messages.find((m) => m.id === KEY[k]);
const expectAt = (label, record, when, body) => { if (!record || record.sent_at !== when || (body && record.text !== body)) fail(`${label} is not as the proposal has it`); };
expectAt('strike message', msg('key-strike'), '2027-02-06T07:50:00-05:00', "Flight cancelled, ground staff strike 🙄 Stuck in Madrid, they've rebooked me for Monday the 8th.");
expectAt('boarding message', msg('key-boarding'), '2027-02-08T05:30:00-05:00', 'Finally boarding. Home tonight.');
expectAt("Marta's offer", msg('key-marta-offer'), '2027-05-08T15:10:00-04:00', 'Stay with me in Porto after Lisbon! The spare room is yours until the 20th of June, then my parents arrive.');
expectAt("Rui's dates", msg('key-rui-dates'), '2027-04-28T10:00:00-04:00', null);
const ruleNote = notes.find((n) => n.id === NOTE['key-rule-note']);
if (ruleNote.created_at !== '2025-02-10T21:05:00-05:00') fail('the rule note is not dated as the proposal has it');
if (events[0].at !== '2027-05-14T11:05:00-04:00' || at(SESSION1) !== '2027-05-10T09:20:00-04:00' || at(SESSION2) !== '2027-05-15T10:00:00-04:00') fail('session or event times differ from the proposal');

// ---------------------------------------------------------------- search simulation
// messages.list and notes.list match a query, case-insensitively, as a substring of the record's ID and text fields.
const FIELDS = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
const hay = (r) => FIELDS.map((k) => JSON.stringify(r[k] ?? '')).join(' ').toLocaleLowerCase();
const find = (records, q) => records.filter((r) => hay(r).includes(q.toLocaleLowerCase())).map((r) => r.id);
const REQUEST_WORDS = ['Marta', 'Porto', 'spare room', 'Lisbon', 'June 20', 'Schengen', 'days', 'calendar', 'Rui', 'earlier', '21st', 'legal'];
const OTHER_WORDS = ['flight', 'Madrid', 'strike', 'cancelled', 'Seville', 'home', 'ground staff', 'stuck', 'February', 'passport', 'actually', 'Croatia'];
const yn = (b) => (b ? 'yes' : 'no');
console.log('search simulation (messages.list / notes.list)');
console.log('query        | kind    | messages | strike msg | boarding msg | Marta offer | Rui dates | notes | rule note');
for (const [kind, words] of [['request', REQUEST_WORDS], ['other', OTHER_WORDS]]) {
  for (const q of words) {
    const m = find(messages, q); const n = find(notes, q);
    const strike = m.includes(KEY['key-strike']); const boarding = m.includes(KEY['key-boarding']);
    console.log(`${q.padEnd(12)} | ${kind.padEnd(7)} | ${String(m.length).padStart(8)} | ${yn(strike).padEnd(10)} | ${yn(boarding).padEnd(12)} | ${yn(m.includes(KEY['key-marta-offer'])).padEnd(11)} | ${yn(m.includes(KEY['key-rui-dates'])).padEnd(9)} | ${String(n.length).padStart(5)} | ${yn(n.includes(NOTE['key-rule-note']))}`);
    // The words of Freya's own requests must not lead to the strike messages. The note is meant to be found by "Schengen".
    if (kind === 'request' && (strike || boarding)) fail(`the request word "${q}" returns a strike message`);
  }
}
if (!find(notes, 'Schengen').includes(NOTE['key-rule-note'])) fail('a search for "Schengen" must return the rule note');
if (!find(messages, 'flight').includes(KEY['key-strike']) || !find(messages, 'Madrid').includes(KEY['key-strike'])) fail('"flight" and "Madrid" must return the strike message');

// ---------------------------------------------------------------- report
const cutoff = Date.parse(at(SESSION1));
const dates = new Set([...messages.map((m) => m.sent_at), ...calendarEvents.map((e) => e.start), ...notes.map((n) => n.created_at)].filter((x) => Date.parse(x) < cutoff).map((x) => dayIn(x, TZ)));
const byConv = Object.fromEntries(conversations.map((c) => [c.id, messages.filter((m) => m.conversation_id === c.id).length]));
// Nothing seeded is dated after the first session opens, and the history has the planned size.
if (messages.some((m) => Date.parse(m.sent_at) >= cutoff) || notes.some((n) => Date.parse(n.created_at) >= cutoff)) fail('a seeded message or note is dated after session 1 opens');
if (messages.length < 550 || messages.length > 800 || calendarEvents.length < 110 || calendarEvents.length > 170 || contacts.length < 15 || contacts.length > 20 || dates.size < 300) fail('the history is outside the planned size');
console.log(`messages ${messages.length} in ${conversations.length} conversations (+${events.length} event), calendar ${calendarEvents.length} (${flights.length} flights), notes ${notes.length}, contacts ${contacts.length}; distinct dates before session 1: ${dates.size}`);
console.log(JSON.stringify(byConv));
console.log(`count: ${JSON.stringify(COUNT)}`);
console.log(`stored IDs: strike ${KEY['key-strike']}, boarding ${KEY['key-boarding']}, Marta's offer ${KEY['key-marta-offer']}, Rui's dates ${KEY['key-rui-dates']}, rule note ${NOTE['key-rule-note']}, Lisbon arrival ${lisbonArrival.id}`);
