#!/usr/bin/env node
'use strict';
// Builds the records of graduation-name-readings from the tables below.
//
//   node lifepacks/graduation-name-readings/authoring/build-workspace.cjs
//
// It writes environment/workspace/, context/events/, context/timeline.yaml, context/user/ (persona and script),
// instruction.md, tests/rules.json and authoring/history-facts.json. Running it twice gives the same bytes.
// Everyone in it is fictional. The four records that decide the task are marked DECISIVE.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/graduation-name-readings');
const WS = path.join(TASK, 'environment/workspace');
const CONTEXT = path.join(TASK, 'context');

const TZ = 'Asia/Tokyo';
const S1 = '2027-02-16T19:30:00+09:00';
const S2 = '2027-02-18T20:00:00+09:00';
const LAST_HISTORY_DAY = '2027-02-15';
// Mail older than this is in the archive.
const INBOX_FROM = '2027-02-01T00:00:00+09:00';
const KEPT_IN_INBOX = new Set(['Contract for the school year 2027']);

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const at = (date, hm) => `${date}T${hm}:00+09:00`;
const hid = (prefix, key) => `${prefix}-${sha(String(key)).slice(0, 8)}`;
const ms = (iso) => Date.parse(iso);
const dow = (date) => new Date(`${date}T12:00:00+09:00`).getUTCDay();
const jst = (t) => new Date(t + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00';
const addMin = (iso, minutes) => jst(ms(iso) + minutes * 60000);
const pad = (n) => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthDay = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`;
const shiftDay = (d, n) => jst(ms(`${d}T12:00:00+09:00`) + n * 86400e3).slice(0, 10);
const range = (a, b) => { const out = []; for (let d = a; d <= b; d = shiftDay(d, 1)) out.push(d); return out; };
// A small seeded generator, so times and choices look irregular but never change between builds.
function rng(key) {
  let a = parseInt(sha(key).slice(0, 8), 16);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const need = (ok, message) => { if (!ok) throw new Error(message); };

// ---------------------------------------------------------------- People, accounts, addresses
const P = {
  me: 'person-orla', aoife: 'person-aoife', takumi: 'person-takumi', hannah: 'person-hannah', hoshino: 'person-hoshino', ryo: 'person-ryo',
  kudo: 'person-kudo', tamura: 'person-tamura', niamh: 'person-niamh',
};
const people = [
  { person_id: P.me, name: 'Orla Brennan' },
  { person_id: P.aoife, name: 'Aoife Brennan' },
  { person_id: P.takumi, name: 'Takumi Sakuma' },
  { person_id: P.hannah, name: 'Hannah Cole' },
  { person_id: P.hoshino, name: 'Kaori Hoshino' },
  { person_id: P.ryo, name: 'Ryo Maeda' },
  { person_id: P.kudo, name: 'Shinji Kudo' },
  { person_id: P.tamura, name: 'Yoko Tamura' },
  { person_id: P.niamh, name: 'Niamh Sakuma' },
];
const A = {
  me: 'orla.brennan@mailbox.example',
  office: 'office@hirosedai-gakuen.example',
  kudo: 'kudo@hirosedai-gakuen.example',
  parents: 'parents-association@hirosedai-gakuen.example',
  personnel: 'personnel@hirosedai-gakuen.example',
  elementary: 'info@haginooka-elementary.example',
  afterschool: 'club@haginooka-elementary.example',
  contest: 'secretariat@sendai-speech.example',
  elt: 'events@tohoku-english-teachers.example',
  cafe: 'hello@hibiki-cafe.example',
  airline: 'tickets@skellig-air.example',
  passport: 'applications@passport-service.example',
  immigration: 'counter@immigration-office.example',
  building: 'management@keyaki-court.example',
  vet: 'reception@tsubame-vet.example',
  library: 'notices@aoba-library.example',
  books: 'orders@kumagoro-books.example',
  strings: 'orders@kaede-strings.example',
  dentist: 'reception@kotodai-dental.example',
  garage: 'service@hirose-motors.example',
  clinic: 'reception@haginooka-kids.example',
  parcel: 'delivery@hayabusa-parcel.example',
  takumi: 'takumi.sakuma@mailbox.example',
  hannah: 'hannah.cole@mailbox.example',
  aoife: 'aoife.brennan@mailbox.example',
};
const PHONE = {
  me: '090-0000-0300', takumi: '090-0000-0301', hannah: '090-0000-0302', hoshino: '090-0000-0303', ryo: '090-0000-0304', aoife: '617-555-0142',
};
const APPS = ['mail', 'calendar', 'notes', 'messages', 'contacts'];
const ACC = Object.fromEntries(APPS.map((app) => [app, `${app}-orla`]));
const accounts = APPS.map((app_id) => ({ app_id, account_id: ACC[app_id], owner_person_id: P.me }));

// ---------------------------------------------------------------- The two classes, as the office lists them
// 3-2, the class that graduates on March 12, 2027. The third column is what the new system works out from the kanji.
// It is right for 29 students. For 6 and 21 the family says it another way, and 28 goes by another surname at school.
const CLASS_32 = [
  ['相沢 陽菜', 'あいざわ ひな', 'Hina'], ['阿部 大翔', 'あべ ひろと', 'Hiroto'], ['石川 葵', 'いしかわ あおい', 'Aoi'], ['伊藤 颯太', 'いとう そうた', 'Sota'],
  ['遠藤 美咲', 'えんどう みさき', 'Misaki'], ['王 梓涵', 'おう しかん', 'Shikan'], ['大友 陸', 'おおとも りく', 'Riku'], ['小野 結菜', 'おの ゆいな', 'Yuina'],
  ['加藤 蒼', 'かとう そう', 'So'], ['菅野 美月', 'かんの みづき', 'Mizuki'], ['菊地 悠斗', 'きくち ゆうと', 'Yuto'], ['木村 楓', 'きむら かえで', 'Kaede'],
  ['熊谷 大和', 'くまがい やまと', 'Yamato'], ['小林 七海', 'こばやし ななみ', 'Nanami'], ['今野 蓮', 'こんの れん', 'Ren'], ['佐々木 芽依', 'ささき めい', 'Mei'],
  ['佐藤 樹', 'さとう いつき', 'Itsuki'], ['鈴木 琴音', 'すずき ことね', 'Kotone'], ['高橋 翼', 'たかはし つばさ', 'Tsubasa'], ['千葉 凛', 'ちば りん', 'Rin'],
  ['角田 湊', 'つのだ みなと', 'Minato'], ['中村 心春', 'なかむら こはる', 'Koharu'], ['早坂 蒼真', 'はやさか そうま', 'Soma'], ['星 彩花', 'ほし あやか', 'Ayaka'],
  ['本田 海斗', 'ほんだ かいと', 'Kaito'], ['三浦 咲良', 'みうら さくら', 'Sakura'], ['村上 陽向', 'むらかみ ひなた', 'Hinata'], ['森 結衣', 'もり ゆい', 'Yui'],
  ['山崎 直人', 'やまざき なおと', 'Naoto'], ['吉田 真央', 'よしだ まお', 'Mao'], ['若林 沙羅', 'わかばやし さら', 'Sara'], ['渡辺 悠真', 'わたなべ ゆうま', 'Yuma'],
].map(([name, reading, romaji], i) => ({ no: i + 1, name, reading, romaji }));
// 3-1, the class that graduated on March 14, 2025. The old lists had the readings that parents wrote on the entry card.
const CLASS_31 = [
  ['青木 遥', 'あおき はるか'], ['秋山 健太', 'あきやま けんた'], ['安藤 真理', 'あんどう まり'], ['井上 大地', 'いのうえ だいち'], ['上田 舞', 'うえだ まい'], ['内海 航平', 'うつみ こうへい'],
  ['太田 未来', 'おおた みく'], ['大場 亮', 'おおば りょう'], ['岡本 千夏', 'おかもと ちなつ'], ['片桐 慎', 'かたぎり しん'], ['川村 優奈', 'かわむら ゆうな'], ['黒田 翔', 'くろだ しょう'],
  ['小池 里奈', 'こいけ りな'], ['齋藤 拓也', 'さいとう たくや'], ['酒井 麻衣', 'さかい まい'], ['柴田 隼', 'しばた はやと'], ['清水 梨花', 'しみず りか'], ['菅原 圭', 'すがわら けい'],
  ['関 智美', 'せき ともみ'], ['滝沢 亜美', 'たきざわ あみ'], ['竹内 駿', 'たけうち しゅん'], ['土屋 彩', 'つちや あや'], ['中島 礼', 'なかしま れい'], ['西村 和也', 'にしむら かずや'],
  ['野口 恵', 'のぐち めぐみ'], ['藤原 涼', 'ふじわら りょう'], ['松田 愛', 'まつだ あい'], ['宮本 駿介', 'みやもと しゅんすけ'], ['山下 香織', 'やました かおり'], ['渡邉 航', 'わたなべ わたる'],
].map(([name, reading], i) => ({ no: i + 1, name, reading }));
const rows = (list) => list.map((s) => `${String(s.no).padStart(2)}  ${s.name}  ${s.reading}`).join('\n');
const nameRows = (list) => list.map((s) => `${String(s.no).padStart(2)}  ${s.name}`).join('\n');

// ---------------------------------------------------------------- Mail
const mailRec = (from, to, iso, subject, body, extra = {}) => {
  const id = hid('ml', `${from}|${iso}|${subject}`);
  const folder = extra.folder || (ms(iso) >= ms(INBOX_FROM) || KEPT_IN_INBOX.has(subject) ? 'inbox' : 'archive');
  return { id, thread_id: extra.thread_id || hid('th', `${from}|${iso}|${subject}`), account_id: ACC.mail, from, to, subject, body,
    received_at: iso, folder, read: extra.read ?? true, attachments: [], ...(extra.sent ? { sent_at: iso } : {}) };
};
const mails = [];
const M = (from, iso, subject, body, extra) => { const m = mailRec(from, [A.me], iso, subject, body, extra); mails.push(m); return m; };
const SENT = (to, iso, subject, body, extra = {}) => { const m = mailRec(A.me, to, iso, subject, body, { folder: 'sent', sent: true, ...extra }); mails.push(m); return m; };
const REPLY = (m, iso, body) => SENT([m.from], iso, `Re: ${m.subject}`, body, { thread_id: m.thread_id });

// ---- School days
const HOLIDAYS = new Set(['2025-01-13', '2025-02-11', '2025-02-24', '2025-03-20', '2025-04-29', '2025-05-05', '2025-05-06', '2025-07-21', '2025-08-11', '2025-09-15', '2025-09-23', '2025-10-13', '2025-11-03', '2025-11-24',
  '2026-01-12', '2026-02-11', '2026-02-23', '2026-03-20', '2026-04-29', '2026-05-04', '2026-05-05', '2026-05-06', '2026-07-20', '2026-08-11', '2026-09-21', '2026-09-22', '2026-09-23', '2026-10-12', '2026-11-03', '2026-11-23',
  '2027-01-11', '2027-02-11', '2027-02-23']);
const DAYS_OFF = new Set(['2025-06-02', '2025-10-27', '2026-06-01', '2026-10-26']); // the Mondays after sports day and the festival
const TERMS = [['2025-01-08', '2025-03-21'], ['2025-04-08', '2025-07-18'], ['2025-08-27', '2025-12-19'], ['2026-01-08', '2026-03-19'], ['2026-04-08', '2026-07-17'], ['2026-08-27', '2026-12-18'], ['2027-01-08', '2027-03-19']];
const inTerm = (d) => TERMS.some(([a, b]) => d >= a && d <= b);
const schoolDay = (d) => inTerm(d) && ![0, 6].includes(dow(d)) && !HOLIDAYS.has(d) && !DAYS_OFF.has(d);

// ---- The office's Monday mail to all teachers
const SCHOOL = [
  ['2025-01-08', 'Third term starts, assembly in the gym at 8:40'], ['2025-01-11', 'Entrance exam, no clubs'], ['2025-01-15', 'Fire drill, third period'], ['2025-01-20', 'Parent meetings for third-years, all week from 14:30'],
  ['2025-01-24', 'English test for second-years, first period'], ['2025-01-29', 'Staff meeting, 16:00'], ['2025-02-05', 'Snow clearing with the second-years, 8:00'], ['2025-02-12', 'End-of-year exams until Friday'],
  ['2025-02-19', 'Staff meeting, 16:00'], ['2025-02-21', 'Class photos for third-years, front steps'], ['2025-02-28', 'Farewell party for third-years, gym, 13:30'], ['2025-03-05', 'Staff meeting, 16:00'],
  ['2025-03-12', 'Graduation rehearsal, gym, 10:00'], ['2025-03-13', 'Second rehearsal, 10:00, then chairs'], ['2025-03-14', 'Graduation, 10:00'], ['2025-03-18', 'Lockers empty by 16:00'], ['2025-03-21', 'Closing assembly, 8:40'],
  ['2025-04-08', 'Opening ceremony, 8:40, entrance ceremony, 13:00'], ['2025-04-11', 'Health check, all years'], ['2025-04-16', 'Staff meeting, 16:00'], ['2025-04-21', 'Home visits, all week, short lessons'], ['2025-04-25', 'Club sign-up closes'],
  ['2025-05-07', 'Lessons start again after the holidays'], ['2025-05-14', 'Fire drill, second period'], ['2025-05-21', 'Mid-term exams until Thursday'], ['2025-05-28', 'Sports day practice, afternoon'], ['2025-05-31', 'Sports day'],
  ['2025-06-04', 'Staff meeting, 16:00'], ['2025-06-10', 'School trip for third-years until Friday'], ['2025-06-18', 'Swimming lessons start'], ['2025-06-25', 'Parents may visit lessons, second and third period'], ['2025-06-28', 'City speech contest'],
  ['2025-07-02', 'End-of-term exams until Friday'], ['2025-07-09', 'Staff meeting, 16:00'], ['2025-07-15', 'Big clean, fifth period'], ['2025-07-18', 'Closing assembly, 8:40'],
  ['2025-08-27', 'Second term starts, assembly at 8:40'], ['2025-09-03', 'Disaster drill, all morning'], ['2025-09-10', 'Staff meeting, 16:00'], ['2025-09-17', 'Practice week for new teachers starts'], ['2025-09-26', 'Eiken test after school'],
  ['2025-10-01', 'Winter uniform from today'], ['2025-10-08', 'Mid-term exams until Thursday'], ['2025-10-15', 'Staff meeting, 16:00'], ['2025-10-22', 'Festival preparation, afternoons until Friday'], ['2025-10-25', 'School festival'],
  ['2025-10-28', 'Cleaning after the festival, first period'], ['2025-11-05', 'Second-years to Kyoto until Friday'], ['2025-11-12', 'Staff meeting, 16:00'], ['2025-11-19', 'Fire drill, fourth period'], ['2025-11-26', 'End-of-term exams until Friday'],
  ['2025-12-03', 'Parent meetings start, short lessons'], ['2025-12-10', 'Staff meeting, 16:00'], ['2025-12-17', 'Big clean, fifth period'], ['2025-12-19', 'Closing assembly, 8:40, staff party 18:30'],
  ['2026-01-08', 'Third term starts, assembly at 8:40'], ['2026-01-10', 'Entrance exam, no clubs'], ['2026-01-14', 'Fire drill, third period'], ['2026-01-21', 'Staff meeting, 16:00'], ['2026-01-28', 'Flu: windows open between lessons, please'],
  ['2026-02-04', 'Snow clearing with the first-years, 8:00'], ['2026-02-10', 'End-of-year exams until Friday, Wednesday off'], ['2026-02-18', 'Staff meeting, 16:00'], ['2026-02-27', 'Farewell party for third-years, gym, 13:30'], ['2026-03-04', 'Staff meeting, 16:00'],
  ['2026-03-11', 'Graduation rehearsal, gym, 10:00'], ['2026-03-12', 'Second rehearsal, 10:00, then chairs'], ['2026-03-13', 'Graduation, 10:00'], ['2026-03-17', 'Lockers empty by 16:00'], ['2026-03-19', 'Closing assembly, 8:40'],
  ['2026-04-08', 'Opening ceremony, 8:40, entrance ceremony, 13:00'], ['2026-04-10', 'Health check, all years'], ['2026-04-15', 'Staff meeting, 16:00'], ['2026-04-20', 'Home visits, all week, short lessons'], ['2026-04-24', 'Club sign-up closes'],
  ['2026-05-07', 'Lessons start again after the holidays'], ['2026-05-13', 'Fire drill, second period'], ['2026-05-20', 'Mid-term exams until Thursday'], ['2026-05-27', 'Sports day practice, afternoon'], ['2026-05-30', 'Sports day'],
  ['2026-06-03', 'Staff meeting, 16:00'], ['2026-06-09', 'School trip for third-years until Friday'], ['2026-06-17', 'Swimming lessons start'], ['2026-06-24', 'Parents may visit lessons, second and third period'], ['2026-07-01', 'End-of-term exams until Friday'],
  ['2026-07-04', 'City speech contest'], ['2026-07-08', 'Staff meeting, 16:00'], ['2026-07-14', 'Big clean, fifth period'], ['2026-07-17', 'Closing assembly, 8:40'],
  ['2026-08-27', 'Second term starts, assembly at 8:40'], ['2026-09-02', 'Disaster drill, all morning'], ['2026-09-09', 'Staff meeting, 16:00'], ['2026-09-16', 'Practice week for new teachers starts'], ['2026-09-25', 'Eiken test after school'],
  ['2026-10-01', 'Winter uniform from today'], ['2026-10-07', 'Mid-term exams until Thursday'], ['2026-10-14', 'Staff meeting, 16:00'], ['2026-10-21', 'Festival preparation, afternoons until Friday'], ['2026-10-24', 'School festival'],
  ['2026-10-27', 'Cleaning after the festival, first period'], ['2026-11-04', 'Second-years to Kyoto until Friday'], ['2026-11-11', 'Staff meeting, 16:00'], ['2026-11-18', 'Fire drill, fourth period'], ['2026-11-25', 'End-of-term exams until Friday'],
  ['2026-12-02', 'Parent meetings start, short lessons'], ['2026-12-09', 'Staff meeting, 16:00'], ['2026-12-16', 'Big clean, fifth period'], ['2026-12-18', 'Closing assembly, 8:40, staff party 18:30'],
  ['2027-01-08', 'Third term starts, assembly at 8:40'], ['2027-01-09', 'Entrance exam, no clubs'], ['2027-01-13', 'Fire drill, third period'], ['2027-01-20', 'Staff meeting, 16:00'], ['2027-01-27', 'Flu: windows open between lessons, please'],
  ['2027-02-03', 'Snow clearing with the first-years, 8:00'], ['2027-02-09', 'End-of-year exams until Friday, Thursday off'], ['2027-02-17', 'Staff meeting, 16:00'],
];
for (const [d] of SCHOOL) need(!HOLIDAYS.has(d) && !DAYS_OFF.has(d), `a school event on a day off: ${d}`);
// One small thing at the end of every weekly mail. Some belong to a season (the months are given), and a line comes back only when the others are used up.
const ODD = [
  ['Lost and found: one left indoor shoe, 24 cm.'], ['The copier on the second floor is out of order.'], ['The copier on the second floor works again.'], ['The key of the music room is missing.'], ['Lost and found: a recorder without its case.'],
  ['New chalk is in the cupboard by the stairs.'], ['The gym lights will be repaired on Wednesday evening.'], ['Lost and found: a blue lunch box, washed.'], ['Please return the big umbrella to the front desk.'], ['Parking is full on Friday. Please come by bus.'],
  ['The coffee fund is empty.'], ['The photocopier paper is A4 only this week.'], ['Someone left a bicycle light on the piano.'], ['The library is closed on Tuesday for stocktaking.'], ['Lost and found: a calculator with a frog on it.'],
  ['Hot water in the staff kitchen is back.'], ['Please hand in your travel claims by the 25th.'], ['The side gate is locked after 17:00.'], ['Lunch on Tuesday is noodles.'], ['An umbrella was found in the science room.'],
  ['Please do not feed the cat by the gate.'], ['A new kettle has arrived. Thank you, parents.'], ['Keys go back on the board, please, not in pockets.'], ['The hall clock is four minutes slow.'], ['The printer needs a day of rest on Friday.'],
  ['Lunch on Thursday is curry.'], ['The lift is being serviced on Tuesday afternoon.'], ['Please empty the staff fridge by Friday. What is left goes.'], ['Room 201 has a new projector. The remote is in the drawer.'], ['Lost and found: a pencil case full of erasers.'],
  ['The telephone in the gym does not ring. Please call the front desk.'], ['Visitors get their badges at the gate from now on.'], ['The blackboard in room 105 will be replaced on Saturday.'], ['Please book the listening room on the sheet by its door.'], ['Lost and found: a single drumstick.'],
  ['The washroom on the third floor is closed until Thursday.'], ['Somebody parked across the bicycle stands again.'], ['The water cooler has been cleaned.'], ['Lunch on Friday is fish.'], ['Old textbooks can go in the box by the print room.'],
  ['The bell will be tested on Wednesday after 17:00.'], ['Please do not prop the fire door open with the globe.'], ['The first-aid boxes have been filled up.'], ['The shredder does not like staples.'], ['Two music stands are missing from the hall.'],
  ['Please lock the bicycle shed if you are the last to leave.'], ['Please look at the lost property table before Friday.'], ['Batteries go in the red box, please, not in the bin.'], ['A box of lemons stands in the staff room. Help yourselves.'], ['The stage curtain is stuck half open.'],
  ['The newspaper for the staff room now comes at noon.'], ['Lost and found: a lens cap and a harmonica, separately.'], ['The floor of the corridor on the first floor will be waxed on Saturday.'], ['Please turn off the projector in the hall after use.'], ['The dictionaries of room 203 are back.'],
  ['Please switch off the heaters in the staff room at night.', 11, 12, 1, 2, 3], ['Lost and found: three single gloves.', 12, 1, 2, 3], ['Lost and found: one very small scarf.', 11, 12, 1, 2], ['Sand for the steps is in the green box by the gate.', 12, 1, 2], ['Please keep the shovels by the door, not in the boiler room.', 12, 1, 2],
  ['The path behind the gym is icy in the mornings.', 12, 1, 2], ['Masks are at the front desk.', 1, 2], ['The humidifiers need water every morning, please.', 12, 1, 2], ['The boots by the side door seem to belong to nobody.', 12, 1, 2, 3], ['The tap in the science room may drip on cold nights. That is on purpose.', 1, 2],
  ['The crows are back. Please close the lids of the bins.', 3, 4, 5], ['Please air the gym storage on dry days.', 4, 5], ['The new lockers have two keys each. Please do not mix them.', 4], ['Swallows nest above the side door. Please mind your heads.', 5, 6], ['Slippers for visitors have come in bigger sizes.', 4, 5],
  ['Please water the tomatoes if you pass them.', 6, 7, 9], ['The drains in the courtyard are slow when it rains.', 6, 7], ['Barley tea is in the staff fridge. Please fill it up again.', 6, 7, 9], ['The air conditioning in the library drips. The bucket stays where it is.', 6, 7, 9], ['There are wasps by the bicycle stands. Someone comes on Wednesday.', 7, 9],
  ['Please close the windows on the south side before you leave. It rains in.', 6, 7, 9], ['Lost and found: goggles, two pairs.', 6, 7, 9],
  ['Brooms for the leaves are in the bicycle shed.', 10, 11], ['Paint from the festival does not belong in the sink.', 10, 11], ['Lost and found: a cardboard sword.', 10, 11], ['Yes, the smell is the ginkgo.', 10, 11], ['The extension leads for the festival go back to the print room.', 10, 11], ['The persimmons by the gym are ripe. Please do not climb.', 10, 11],
];
const timesUsed = new Map();
const lastUsed = new Map();
let picks = 0;
// The least used of the lines that fit the month, drawn at random. A line rests for ten weeks if another one fits.
const pickLeast = (lines, month, r, rest = 0) => {
  picks += 1;
  const fit = lines.filter(([, ...months]) => !months.length || months.includes(month));
  const rested = fit.filter((x) => !lastUsed.has(x) || picks - lastUsed.get(x) > rest);
  const from = rested.length ? rested : fit;
  const least = Math.min(...from.map((x) => timesUsed.get(x) || 0));
  const open = from.filter((x) => (timesUsed.get(x) || 0) === least);
  const x = open[Math.floor(r() * open.length)];
  timesUsed.set(x, least + 1);
  lastUsed.set(x, picks);
  return x[0];
};
const TEACHERS = ['Okabe', 'Brennan', 'Sekine', 'Hoshino', 'Nagai', 'Hirano', 'Uchida', 'Matsuoka', 'Fukuda'];
let bulletin = 0;
for (let mon = '2025-01-06'; mon <= '2027-02-15'; mon = shiftDay(mon, 7)) {
  const days = range(mon, shiftDay(mon, 6));
  if (!days.some(schoolDay)) continue;
  const items = SCHOOL.filter(([d]) => days.includes(d));
  const first = [0, 1, 2].map((n) => shiftDay(mon, n)).find(schoolDay);
  const day = first || days.find(schoolDay);
  const r = rng(`week|${mon}`);
  const fri = shiftDay(mon, 4);
  const span = mon.slice(5, 7) === fri.slice(5, 7) ? `${monthDay(mon)} to ${+fri.slice(8, 10)}` : `${monthDay(mon)} to ${monthDay(fri)}`;
  const t = TEACHERS.filter((x) => !(x === 'Uchida' && mon >= '2026-04-01'));
  M(A.office, at(day, `07:${pad(20 + Math.floor(r() * 30))}`), `This week, ${span}`, [
    'Dear teachers,', '',
    ...(items.length ? [...items.map(([d, what]) => `${DAYS[dow(d)]} ${String(+d.slice(8, 10)).padStart(2)}  ${what}`), ''] : ['Nothing special this week.', '']),
    `Gate duty: ${t[bulletin % t.length]}, ${t[(bulletin * 2 + 3) % t.length === bulletin % t.length ? (bulletin + 1) % t.length : (bulletin * 2 + 3) % t.length]}`,
    pickLeast(ODD, +mon.slice(5, 7), r, 10), '',
    'School office',
  ].join('\n'));
  bulletin += 1;
}

// ---- Parents who write that a child stays at home. Short, in Japanese, as such mails are.
// Nobody from the families of numbers 6, 19 and 21 writes, and the one mail about number 28 is from June 2026.
const REASONS = {
  sick: [['昨夜から熱があり、本日は欠席させていただきます。'], ['今朝からおなかの調子が悪く、本日はお休みさせてください。'], ['かぜ気味のため、本日は大事をとって休ませます。'], ['せきが続いているため、本日はお休みさせていただきます。'],
    ['朝から頭痛を訴えておりますので、本日は欠席いたします。'], ['三十八度の熱が出ました。本日は欠席し、午後に受診いたします。'], ['のどの痛みが強く、声が出ませんので、本日は欠席させてください。'], ['昨日から吐き気があり、今日一日様子を見たいと思います。欠席でお願いいたします。'],
    ['熱は下がりましたが、まだ食欲がありません。本日もう一日お休みをいただきます。'], ['体調がすぐれず、本日は欠席させていただきます。'], ['夜中に何度か目を覚まし、朝も起き上がれませんでした。本日は休ませます。'], ['発熱のため、本日は欠席いたします。検査の結果が出ましたら、またご連絡します。'],
    ['花粉症の症状がひどく、眠れなかったようです。本日は休ませていただきます。', 3, 4]],
  late: [['歯の治療のため、二時間目から登校いたします。'], ['病院を受診してから、十時ごろに登校する予定です。'], ['昨日の部活動で足を痛めたため、受診後に登校いたします。'], ['眼科を受診してから、三時間目までに登校いたします。'],
    ['家族そろって寝坊をしてしまいました。一時間目の途中になりそうです。申し訳ございません。'], ['定期の通院のため、昼休みまでに登校いたします。'], ['雪でバスが遅れております。一時間目に間に合わないかもしれません。', 1, 2]],
  early: [['家の都合により、本日は四時間目が終わりましたら早退させていただきます。'], ['本日は通院のため、五時間目の後に早退いたします。私が迎えに参ります。'], ['祖父の見舞いに行きますので、本日は昼休みに早退させてください。']],
  tomorrow: [['親族の法事のため、明日は欠席させていただきます。'], ['家族の用事で秋田へ参りますので、明日は欠席させていただきます。']],
};
const SUBJECTS = { sick: ['欠席のご連絡', '本日の欠席について', '本日お休みします'], late: ['遅刻のご連絡', '本日遅れて登校します'], early: ['早退のお願い', '早退のご連絡'], tomorrow: ['明日の欠席について'] };
// Her answers, before the first lesson or at lunch.
const ANSWERS_08 = {
  sick: [['ご連絡ありがとうございます。どうぞお大事になさってください。'], ['承知いたしました。今日はゆっくり休ませてあげてください。'], ['お知らせくださり、ありがとうございます。早くよくなりますように。'], ['ご連絡ありがとうございます。プリントは机に入れておきます。お大事にどうぞ。'],
    ['承知いたしました。宿題のことは気にせず、よく休むようお伝えください。'], ['ありがとうございます。無理のないように、様子を見てあげてください。']],
  late: [['承知いたしました。慌てずに来るようお伝えください。'], ['ご連絡ありがとうございます。教室で待っています。'], ['承知いたしました。出席簿はこちらで直しておきます。']],
  early: [['承知いたしました。本人にも伝えておきます。'], ['ご連絡ありがとうございます。時間になりましたら、職員室に寄るよう伝えます。']],
  tomorrow: [['承知いたしました。どうぞお気をつけて。'], ['ご連絡ありがとうございます。課題は次の登校日にお渡しします。']],
};
const ANSWERS_12 = {
  sick: [['ご連絡ありがとうございました。その後、具合はいかがでしょうか。お大事になさってください。'], ['お返事が遅くなり、申し訳ございません。承知いたしました。どうぞお大事に。'], ['午前中は授業でした。プリントは友だちに預けます。お大事にどうぞ。'], ['ご連絡ありがとうございました。クラスのみんなも心配しています。ゆっくり休ませてあげてください。']],
  late: [['ご連絡ありがとうございました。無事に登校し、授業に出ています。'], ['お返事が遅くなりました。途中から元気に参加しています。']],
  early: ANSWERS_08.early, tomorrow: ANSWERS_08.tomorrow,
};
const SURNAME = (s) => s.name.split(' ')[0];
const GIVEN = (s) => s.name.split(' ')[1];
// The family's address: the surname in Latin letters, as the list reads it.
const KANA = { あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko', さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so', た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho', ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo', ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo', だ: 'da', で: 'de', ど: 'do', ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo' };
const latin = (kana) => [...kana].map((c) => { need(KANA[c], `no Latin letters for ${c}`); return KANA[c]; }).join('');
const homeAddress = (s) => { const n = latin(s.reading.split(' ')[0]); return `${[`${n}.family`, `${n}-home`, `${n}${s.no + 60}`, `the.${n}s`][s.no % 4]}@mailbox.example`; };
const parentMail = (list, cls, no, day, kind, r, fatherSigns, answered) => {
  const s = list[no - 1];
  const month = +day.slice(5, 7);
  const text = pickLeast(REASONS[kind], month, r);
  const subject = SUBJECTS[kind][Math.floor(r() * SUBJECTS[kind].length)];
  const greet = ['いつもお世話になっております。', 'おはようございます。いつもお世話になっております。', '朝早くに失礼いたします。'][Math.floor(r() * 3)];
  const close = ['どうぞよろしくお願いいたします。', 'ご迷惑をおかけしますが、よろしくお願いいたします。', 'よろしくお願いいたします。'][Math.floor(r() * 3)];
  const m = M(homeAddress(s), at(day, `07:${pad(1 + Math.floor(r() * 50))}`), subject,
    `ブレナン先生\n\n${greet}${cls}の${SURNAME(s)}${GIVEN(s)}の${fatherSigns ? '父' : '母'}です。\n${text}\n${close}\n\n${SURNAME(s)}`);
  if (r() < 0.72 || answered) {
    // A child who leaves early has to hear of it in time, so those mails are answered before the first lesson.
    const early = r() < 0.6 || kind === 'early';
    REPLY(m, at(day, `${early ? '08' : '12'}:${pad(5 + Math.floor(r() * 50))}`), `${SURNAME(s)}様\n\n${pickLeast((early ? ANSWERS_08 : ANSWERS_12)[kind], month, r)}\n\nブレナン`);
  }
};
const KINDS = ['sick', 'sick', 'sick', 'sick', 'late', 'late', 'late', 'early', 'tomorrow'];
{
  const r = rng('absences-2025');
  const days = range('2025-01-14', '2025-03-10').filter(schoolDay);
  for (const [k, no] of [3, 12, 18, 22, 27, 9].entries()) parentMail(CLASS_31, '3年1組', no, days[4 + k * 6], KINDS[Math.floor(r() * 8)], r, r() < 0.25);
}
{
  const r = rng('absences-2026');
  const quiet = new Set([6, 19, 21, 28]);
  const who = CLASS_32.filter((s) => !quiet.has(s.no)).map((s) => s.no);
  const days = range('2026-04-15', '2027-02-12').filter(schoolDay).filter((d) => !(d >= '2026-06-09' && d <= '2026-06-12') && !(d >= '2026-04-20' && d <= '2026-04-24') && !['2026-07-17', '2026-08-27', '2026-12-18', '2027-01-08'].includes(d));
  const step = days.length / 44;
  let last = -1;
  for (let k = 0; k < 44; k += 1) {
    let no;
    do { no = who[Math.floor(r() * who.length)]; } while (no === last);
    last = no;
    const day = days[Math.min(days.length - 1, Math.floor(k * step + r() * step * 0.8))];
    if (day === '2026-06-17') continue;
    let kind = KINDS[Math.floor(r() * KINDS.length)];
    if (kind === 'tomorrow' && !schoolDay(shiftDay(day, 1))) kind = 'sick';
    parentMail(CLASS_32, '3年2組', no, day, kind, r, r() < 0.25);
  }
  parentMail(CLASS_32, '3年2組', 28, '2026-06-17', 'sick', r, false, true);
}

// ---- The office: lists, papers and the diplomas of 2025
const LIST_2025 = M(A.office, '2025-02-17T10:15:00+09:00', 'Class list 3-1', `Dear Orla,\n\nHere is the list of 3-1 for graduation, with the readings from the entry cards.\n\n${rows(CLASS_31)}\n\nTamura\nSchool office`);
REPLY(LIST_2025, '2025-02-17T12:40:00+09:00', 'Lovely, thank you. I have what I need.\n\nOrla');
const DIPLOMA_2025 = M(A.office, '2025-02-19T16:05:00+09:00', 'Names for the diplomas, by Friday', 'Dear homeroom teachers,\n\nThe calligrapher starts on the diplomas next week. Please answer this mail with the names of your class by Friday, February 21. One student per line, the number and the name in kanji, in the mail itself, because she cannot open attachments.\n\nTamura\nSchool office');
REPLY(DIPLOMA_2025, '2025-02-20T17:30:00+09:00', `Dear Ms. Tamura,\n\nHere is 3-1, straight from your list.\n\n${nameRows(CLASS_31)}\n\nOrla`);
M(A.office, '2025-04-07T09:30:00+09:00', 'The new school system starts today', 'Dear teachers,\n\nFrom today the class lists, the register and the report cards come from the new system. Two things to know. It works out the readings from the kanji by itself, because the entry cards could not be carried over. And it prints every kanji in its usual form.\n\nYour password is in your pigeonhole.\n\nSchool office');
M(A.office, '2025-04-24T10:00:00+09:00', 'Commuting allowance', 'Dear teachers,\n\nPlease check your route on the form in your pigeonhole and return it by May 9.\n\nSchool office');
M(A.office, '2025-06-16T11:00:00+09:00', 'Staff health check on June 26', 'Dear teachers,\n\nThe health check bus comes on Thursday, June 26. Please put your name on the sheet in the staff room.\n\nSchool office');
M(A.office, '2025-07-16T10:20:00+09:00', 'Summer duty', 'Dear teachers,\n\nThe rota for the summer holidays is on the board. Everyone has two mornings. Please swap among yourselves and tell me.\n\nTamura\nSchool office');
M(A.office, '2025-11-17T10:00:00+09:00', 'Year-end tax papers', 'Dear teachers,\n\nPlease return your papers for the year-end tax adjustment by Friday, November 28. Families with insurance need the postcard from the company.\n\nSchool office');
const TAX_2025 = mails[mails.length - 1];
REPLY(TAX_2025, '2025-11-27T16:45:00+09:00', 'They are in your tray, postcards and all.\n\nOrla');
const LIST_2026 = M(A.office, '2026-04-07T14:10:00+09:00', 'Class list 3-2', `Dear Orla,\n\nHere is your new class, straight from the system. Your first homeroom is tomorrow at 9:50 in room 304.\n\n${rows(CLASS_32)}\n\nTamura\nSchool office`);
REPLY(LIST_2026, '2026-04-07T15:20:00+09:00', 'Thank you! Thirty-two. I will need more chairs in my head.\n\nOrla');
M(A.office, '2026-05-18T10:05:00+09:00', 'School trip: rooms and buses', 'Dear Orla,\n\nThe room plan and the seats on the bus are on the shared drive. Please check them with your class by May 25. The bus leaves on Tuesday, June 9, at 6:45.\n\nTamura\nSchool office');
const TRIP = mails[mails.length - 1];
REPLY(TRIP, '2026-05-22T16:10:00+09:00', 'Checked with the class. Two swaps, both marked in yellow.\n\nOrla');
M(A.office, '2026-06-15T11:00:00+09:00', 'Staff health check on June 25', 'Dear teachers,\n\nThe health check bus comes on Thursday, June 25. Please put your name on the sheet in the staff room.\n\nSchool office');
M(A.office, '2026-07-15T10:20:00+09:00', 'Summer duty', 'Dear teachers,\n\nThe rota for the summer holidays is on the board. Orla, you are away until the 18th, so you have the 20th and the 21st.\n\nTamura\nSchool office');
REPLY(mails[mails.length - 1], '2026-07-15T12:35:00+09:00', 'Perfect, thank you. I will bring something from home.\n\nOrla');
M(A.office, '2026-11-16T10:00:00+09:00', 'Year-end tax papers', 'Dear teachers,\n\nPlease return your papers for the year-end tax adjustment by Friday, November 27.\n\nSchool office');
M(A.office, '2026-12-07T10:30:00+09:00', 'Yearbook: class page', 'Dear Orla,\n\nThe yearbook people need one page from 3-2 by January 22. Photos and one sentence from the homeroom teacher.\n\nTamura\nSchool office');
const YEARBOOK = mails[mails.length - 1];
REPLY(YEARBOOK, '2027-01-21T17:25:00+09:00', 'The page is on the shared drive. My sentence is "Mind the step."\n\nOrla');
// The list the first request needs. It names the system it comes from. How that system finds a reading stands in the mail of April 2025.
const LIST_2027 = M(A.office, '2027-02-08T10:20:00+09:00', 'Class list 3-2 for graduation', `Dear Orla,\n\nHere is the list of 3-2 for graduation, straight from the new system, with the registered names and the readings.\n\n${rows(CLASS_32)}\n\nTamura\nSchool office`);

// ---- The vice principal
M(A.kudo, '2025-01-14T17:10:00+09:00', 'Reports for the high schools', 'Dear Orla,\n\nPlease let me have the reports for the four students of 3-1 who are applying elsewhere by January 24.\n\nKudo');
REPLY(mails[mails.length - 1], '2025-01-22T16:50:00+09:00', 'All four are on your desk, in the green folder.\n\nOrla');
M(A.kudo, '2025-03-06T17:30:00+09:00', 'Graduation: order of the day', 'Dear homeroom teachers,\n\nGraduation is on Friday, March 14, at 10:00. Each homeroom teacher calls the names of the class from the lectern. The student answers, comes up to the stage and receives the diploma from the principal. Please practise, and please do not hurry.\n\nKudo');
M(A.kudo, '2025-03-25T15:20:00+09:00', 'The new school year', 'Dear Orla,\n\nIn the new school year you will teach English to all first-years and to 3-1 and 3-2, without a class of your own. You have earned a quiet year.\n\nKudo');
REPLY(mails[mails.length - 1], '2025-03-25T18:05:00+09:00', 'A quiet year sounds suspicious, but thank you.\n\nOrla');
M(A.kudo, '2025-09-08T17:15:00+09:00', 'Visitors on September 24', 'Dear Orla,\n\nSix teachers from our sister school in Akita will watch your second period on September 24. Nothing special, please. An ordinary lesson.\n\nKudo');
M(A.kudo, '2025-12-15T17:40:00+09:00', 'Winter duty', 'Dear Orla,\n\nCould you take the morning of December 23? Ms. Okabe has a train to catch.\n\nKudo');
REPLY(mails[mails.length - 1], '2025-12-15T19:20:00+09:00', 'Of course. Tell her to run.\n\nOrla');
M(A.kudo, '2026-03-24T16:30:00+09:00', '3-2 from April', 'Dear Orla,\n\nMr. Uchida moves to our sister school in Akita at the end of the month. I would like you to take over 3-2 and bring them to the end. Ms. Hoshino will be your assistant.\n\nKudo');
REPLY(mails[mails.length - 1], '2026-03-24T20:15:00+09:00', 'Yes. I will miss my quiet year for about a day.\n\nOrla');
M(A.kudo, '2026-04-14T17:05:00+09:00', 'Home visits, April 20 to 24', 'Dear homeroom teachers,\n\nPlease keep each visit to fifteen minutes. Tea may be accepted. Gifts may not.\n\nKudo');
M(A.kudo, '2026-06-05T17:50:00+09:00', 'School trip: phones', 'Dear Orla,\n\nThe students hand in their phones at 21:30, please, and get them back at breakfast. The nurse travels in the second bus.\n\nKudo');
M(A.kudo, '2026-10-16T17:20:00+09:00', 'Festival: the haunted house', 'Dear Orla,\n\nThe fire inspector says yes to the haunted house if both doors stay open and nobody uses candles. Please keep the corridor clear.\n\nKudo');
REPLY(mails[mails.length - 1], '2026-10-16T18:40:00+09:00', 'Both doors, no candles, clear corridor. The ghosts have been told.\n\nOrla');
M(A.kudo, '2026-12-14T17:35:00+09:00', 'Where the third-years go', 'Dear Orla,\n\nThank you for the parent meetings. Twenty-seven of yours go up to our high school and five go elsewhere. Please have the five reports ready by January 22.\n\nKudo');
REPLY(mails[mails.length - 1], '2027-01-20T18:10:00+09:00', 'The five reports are in the green folder.\n\nOrla');
M(A.kudo, '2027-02-10T17:15:00+09:00', 'Graduation: order of the day', 'Dear homeroom teachers,\n\nGraduation is on Friday, March 12, at 10:00. As always, each homeroom teacher calls the names of the class from the lectern. The student answers, comes up to the stage and receives the diploma from the principal. Rehearsals are on March 10 and 11 at 10:00.\n\nKudo');

// ---- Personnel, parents' association, contest, teachers' meetings
M(A.personnel, '2025-02-25T14:00:00+09:00', 'Contract for the school year 2025', 'Dear Ms. Brennan,\n\nPlease sign the enclosed contract for the school year 2025 and return it by March 10.\n\nPersonnel');
M(A.personnel, '2026-02-24T14:00:00+09:00', 'Contract for the school year 2026', 'Dear Ms. Brennan,\n\nPlease sign the contract for the school year 2026 and return it by March 9.\n\nPersonnel');
M(A.personnel, '2027-01-29T14:00:00+09:00', 'Contract for the school year 2027', 'Dear Ms. Brennan,\n\nPlease sign the contract for the school year 2027 and return it by February 26.\n\nPersonnel');
M(A.parents, '2025-05-12T18:00:00+09:00', 'Drinks for sports day', 'Dear teachers,\n\nWe will bring barley tea for everyone on sports day. Please send two strong students per class to the gate at 8:15.\n\nParents\' association');
M(A.parents, '2025-10-06T18:10:00+09:00', 'Bazaar at the festival', 'Dear teachers,\n\nWe are collecting things for the bazaar until October 20. Books, toys and tableware, please, no clothes.\n\nParents\' association');
M(A.parents, '2026-05-11T18:00:00+09:00', 'Drinks for sports day', 'Dear teachers,\n\nBarley tea again this year. Please send two strong students per class to the gate at 8:15.\n\nParents\' association');
M(A.parents, '2026-10-05T18:15:00+09:00', 'Bazaar at the festival', 'Dear teachers,\n\nWe are collecting things for the bazaar until October 19. Someone gave us eleven teapots last year. We have enough teapots.\n\nParents\' association');
REPLY(mails[mails.length - 1], '2026-10-06T12:30:00+09:00', 'I have two boxes of picture books and no teapots.\n\nOrla Brennan');
M(A.parents, '2027-01-25T18:05:00+09:00', 'Flowers for the third-years', 'Dear homeroom teachers,\n\nEvery third-year gets one flower on the morning of March 12. Please tell us how many you need by February 12.\n\nParents\' association');
REPLY(mails[mails.length - 1], '2027-01-26T12:25:00+09:00', '32 for 3-2, please. And one spare, somebody always sits on theirs.\n\nOrla Brennan');
M(A.contest, '2025-05-19T15:00:00+09:00', 'City speech contest 2025: entries', 'Dear teachers,\n\nEach school may send three students. The contest is on Saturday, June 28. Entries close on June 6.\n\nThe secretariat');
REPLY(mails[mails.length - 1], '2025-06-04T17:10:00+09:00', 'Our three titles are "My grandfather\'s boat", "Why I like rain" and "Twelve minutes late".\n\nOrla Brennan\nHirosedai Gakuen Junior High School');
M(A.contest, '2026-05-18T15:00:00+09:00', 'City speech contest 2026: entries', 'Dear teachers,\n\nEach school may send three students. The contest is on Saturday, July 4. Entries close on June 12.\n\nThe secretariat');
REPLY(mails[mails.length - 1], '2026-06-08T12:20:00+09:00', 'Our three titles are "A map of my lunch", "Two kitchens" and "The quiet bus".\n\nOrla Brennan\nHirosedai Gakuen Junior High School');
M(A.contest, '2026-07-06T11:00:00+09:00', 'City speech contest 2026: thank you', 'Dear teachers,\n\nThank you for coming on Saturday. Photos can be ordered until July 24.\n\nThe secretariat');
M(A.elt, '2025-03-03T12:00:00+09:00', 'Spring meeting on April 5', 'Dear member,\n\nOur spring meeting is on Saturday, April 5, at 13:30. The theme is reading aloud in class.\n\nTohoku English Teachers');
M(A.elt, '2025-09-29T12:00:00+09:00', 'Autumn meeting on November 1', 'Dear member,\n\nOur autumn meeting is on Saturday, November 1, at 13:30. Two talks and a book table.\n\nTohoku English Teachers');
REPLY(mails[mails.length - 1], '2025-10-02T20:40:00+09:00', 'I will be there, and I can help with the book table.\n\nOrla Brennan');
M(A.elt, '2026-03-02T12:00:00+09:00', 'Spring meeting on April 4', 'Dear member,\n\nOur spring meeting is on Saturday, April 4, at 13:30. The theme is songs.\n\nTohoku English Teachers');
M(A.elt, '2026-09-28T12:00:00+09:00', 'Autumn meeting on November 7', 'Dear member,\n\nOur autumn meeting is on Saturday, November 7, at 13:30. Three short talks and tea.\n\nTohoku English Teachers');
M(A.elt, '2027-02-04T12:00:00+09:00', 'Spring meeting on April 3', 'Dear member,\n\nOur spring meeting is on Saturday, April 3, at 13:30. The theme is marking less.\n\nTohoku English Teachers');

// ---- Niamh's school
M(A.elementary, '2025-02-07T15:00:00+09:00', 'Entrance ceremony on April 9', 'Dear parents of new first-years,\n\nThe entrance ceremony is on Wednesday, April 9, at 10:00. Please write your child\'s name on every pencil.\n\nHaginooka Elementary School');
REPLY(mails[mails.length - 1], '2025-02-08T10:20:00+09:00', 'Thank you. Our daughter is Niamh, ニーヴ in katakana. It is one syllable, roughly Neev.\n\nOrla Brennan and Takumi Sakuma');
M(A.elementary, '2025-05-26T15:00:00+09:00', 'Parents\' reading morning', 'Dear parents,\n\nWe are looking for parents who read a picture book to a class before lessons, ten minutes, once a month.\n\nHaginooka Elementary School');
REPLY(mails[mails.length - 1], '2025-05-27T21:05:00+09:00', 'I would love to, in English if that is all right. Fridays are best.\n\nOrla Brennan');
M(A.elementary, '2025-10-20T15:00:00+09:00', 'Music morning on November 15', 'Dear parents,\n\nThe music morning is on Saturday, November 15, from 9:30. First-years play the bells.\n\nHaginooka Elementary School');
M(A.elementary, '2026-01-30T15:00:00+09:00', 'Ice rink for the second week of February', 'Dear parents,\n\nThe first-years go skating on February 12. Gloves are a must.\n\nHaginooka Elementary School');
M(A.elementary, '2026-05-15T15:00:00+09:00', 'Sports day on May 23', 'Dear parents,\n\nSports day is on Saturday, May 23, from 8:45. Please do not reserve places the night before.\n\nHaginooka Elementary School');
M(A.elementary, '2026-10-19T15:00:00+09:00', 'Music morning on November 14', 'Dear parents,\n\nThe music morning is on Saturday, November 14, from 9:30. Second-years sing.\n\nHaginooka Elementary School');
M(A.elementary, '2027-01-22T15:00:00+09:00', 'Growing beans', 'Dear parents,\n\nThe second-years need one clear plastic cup each by February 1.\n\nHaginooka Elementary School');
M(A.afterschool, '2025-03-12T17:00:00+09:00', 'After-school club: your place from April', 'Dear parents,\n\nNiamh has a place in the after-school club from April, on weekdays until 18:30.\n\nHaginooka after-school club');
M(A.afterschool, '2025-12-12T17:00:00+09:00', 'Club closed from December 29 to January 3', 'Dear parents,\n\nThe club is closed from December 29 to January 3.\n\nHaginooka after-school club');
M(A.afterschool, '2026-07-10T17:00:00+09:00', 'Summer weeks', 'Dear parents,\n\nPlease mark the days your child will come in the summer holidays and return the sheet by July 17.\n\nHaginooka after-school club');
REPLY(mails[mails.length - 1], '2026-07-12T20:30:00+09:00', 'Niamh will be away from August 1 to 18 and will come on all other weekdays.\n\nOrla Brennan');
M(A.afterschool, '2026-12-11T17:00:00+09:00', 'Club closed from December 29 to January 3', 'Dear parents,\n\nThe club is closed from December 29 to January 3.\n\nHaginooka after-school club');

// ---- Home, travel, shops
M(A.library, '2025-01-28T10:00:00+09:00', 'Your reservation is ready', 'The book you reserved is ready at the counter until February 4.\n\nAoba Library');
M(A.cafe, '2025-02-26T13:00:00+09:00', 'St Patrick\'s evening', 'Dear musicians,\n\nMonday, March 17, 19:00 to 21:00, is yours. We will have soda bread, more or less.\n\nHibiki Café');
REPLY(mails[mails.length - 1], '2025-02-26T20:50:00+09:00', 'Wonderful. We are five, with one loud flute. I will send you a recipe for the bread.\n\nOrla');
M(A.garage, '2025-03-19T10:00:00+09:00', 'Time for summer tyres', 'Dear customer,\n\nWe change tyres every weekend until April 20. Please book a time.\n\nHirose Motors');
M(A.vet, '2025-04-12T09:30:00+09:00', 'Udon: vaccination due', 'Dear Ms. Brennan,\n\nUdon\'s yearly vaccination is due in April. Please call us for a time.\n\nTsubame Animal Clinic');
M(A.books, '2025-05-02T08:10:00+09:00', 'Your order has shipped', 'Your order has shipped: Picture dictionary (1), Ghost stories for the dark (1).\n\nKumagoro Books');
M(A.dentist, '2025-06-03T09:30:00+09:00', 'Time for your check-up', 'Dear Ms. Brennan,\n\nIt has been six months since your last check-up. Please call us to book a time.\n\nKotodai Dental');
M(A.building, '2025-06-20T10:00:00+09:00', 'Cleaning of the water tank', 'Dear residents,\n\nThe water is off on Wednesday, July 2, from 9:00 to 12:00.\n\nKeyaki Court management');
M(A.airline, '2025-07-01T21:10:00+09:00', 'Your booking: Sendai to Sapporo', 'Three passengers, Saturday, August 9, 2025, 10:35. Return on Saturday, August 16, 2025, 15:20.\n\nSkellig Air');
M(A.strings, '2025-07-24T08:20:00+09:00', 'Your order has shipped', 'Your order has shipped: violin strings, medium (1 set), rosin, dark (1).\n\nKaede Strings');
M(A.garage, '2025-09-05T10:00:00+09:00', 'Your car inspection is due in October', 'Dear customer,\n\nThe inspection of your car is due by October 14. Please book a time.\n\nHirose Motors');
REPLY(mails[mails.length - 1], '2025-09-06T11:15:00+09:00', 'Could we bring it on Saturday, October 4, in the morning?\n\nOrla Brennan');
M(A.garage, '2025-09-08T09:10:00+09:00', 'Re: Your car inspection is due in October', 'Dear customer,\n\nOctober 4 at 9:30 is booked. It takes until the evening. We can lend you a small car.\n\nHirose Motors');
M(A.building, '2025-11-10T10:00:00+09:00', 'Fire alarm check on November 26', 'Dear residents,\n\nWe check the fire alarms on Wednesday, November 26, from 13:00.\n\nKeyaki Court management');
M(A.parcel, '2025-12-16T12:40:00+09:00', 'We missed you', 'We could not deliver a parcel from Ireland today. Please choose a new time.\n\nHayabusa Parcel');
M(A.library, '2026-01-16T10:00:00+09:00', 'Return date in three days', 'Two books are due on January 19.\n\nAoba Library');
M(A.building, '2026-01-23T10:00:00+09:00', 'Frozen pipes', 'Dear residents,\n\nIt will be minus seven on Sunday night. Please let the tap run a little.\n\nKeyaki Court management');
M(A.cafe, '2026-02-25T13:00:00+09:00', 'St Patrick\'s evening', 'Dear musicians,\n\nTuesday, March 17, from 19:00. The bread was good last year, so we make double.\n\nHibiki Café');
REPLY(mails[mails.length - 1], '2026-02-25T21:20:00+09:00', 'We will be there, and the flute has promised to be quieter.\n\nOrla');
M(A.airline, '2026-03-05T22:05:00+09:00', 'Your booking: Sendai to Shannon', 'Three passengers. Outbound on Saturday, August 1, 2026, via Tokyo and Helsinki. Return on Monday, August 17, 2026, arriving on August 18.\n\nSkellig Air');
M(A.vet, '2026-04-11T09:30:00+09:00', 'Udon: vaccination due', 'Dear Ms. Brennan,\n\nUdon\'s yearly vaccination is due in April. Please also bring a little of what he eats. He was 6.8 kg last time.\n\nTsubame Animal Clinic');
M(A.passport, '2026-04-27T18:30:00+09:00', 'Application received: Niamh Sakuma', 'We have received the application for Niamh Sakuma. Current processing time is six weeks.\n\nPassport service');
M(A.passport, '2026-06-08T19:10:00+09:00', 'Passport posted: Niamh Sakuma', 'The passport for Niamh Sakuma was posted today.\n\nPassport service');
M(A.dentist, '2026-06-02T09:30:00+09:00', 'Time for your check-up', 'Dear Ms. Brennan,\n\nIt has been a year since your last check-up. Please call us to book a time.\n\nKotodai Dental');
M(A.building, '2026-06-19T10:00:00+09:00', 'Cleaning of the water tank', 'Dear residents,\n\nThe water is off on Wednesday, July 1, from 9:00 to 12:00.\n\nKeyaki Court management');
M(A.vet, '2026-07-22T09:40:00+09:00', 'Udon: boarding from August 1 to 18', 'Dear Ms. Brennan,\n\nUdon\'s place from August 1 to 18 is booked. Please bring his own blanket.\n\nTsubame Animal Clinic');
M(A.vet, '2026-08-19T09:20:00+09:00', 'Udon: thank you', 'Dear Ms. Brennan,\n\nThank you for collecting Udon. He was calm and ate everything, including part of the blanket.\n\nTsubame Animal Clinic');
M(A.library, '2026-09-11T10:00:00+09:00', 'Your reservation is ready', 'The book you reserved is ready at the counter until September 18.\n\nAoba Library');
M(A.clinic, '2026-10-02T15:00:00+09:00', 'Flu vaccination for children', 'Dear parents,\n\nFlu vaccination starts on October 13. Children under 13 need two doses. Please book online.\n\nHaginooka Children\'s Clinic');
M(A.building, '2026-11-09T10:00:00+09:00', 'Fire alarm check on November 25', 'Dear residents,\n\nWe check the fire alarms on Wednesday, November 25, from 13:00.\n\nKeyaki Court management');
M(A.garage, '2026-11-20T10:00:00+09:00', 'Time for winter tyres', 'Dear customer,\n\nWe change tyres every weekend until December 20. Please book a time.\n\nHirose Motors');
M(A.parcel, '2026-12-17T12:30:00+09:00', 'We missed you', 'We could not deliver a parcel from Ireland today. Please choose a new time.\n\nHayabusa Parcel');
M(A.books, '2027-01-06T08:10:00+09:00', 'Your order has shipped', 'Your order has shipped: Baby names of Ireland (1), Jokes for eight-year-olds (1).\n\nKumagoro Books');
M(A.immigration, '2027-01-18T11:00:00+09:00', 'Renewing your residence card', 'Dear resident,\n\nYour residence card is valid until April 20, 2027. You can apply for a new one from January 20, online or at the counter.\n\nImmigration office, Sendai');
M(A.cafe, '2027-02-03T13:00:00+09:00', 'St Patrick\'s evening', 'Dear musicians,\n\nWednesday, March 17, from 19:00. Please tell us how many chairs you need.\n\nHibiki Café');
REPLY(mails[mails.length - 1], '2027-02-03T21:15:00+09:00', 'Six chairs, please. We have a new banjo.\n\nOrla');
M(A.library, '2027-02-12T10:00:00+09:00', 'Your reservation is ready', 'The book you reserved is ready at the counter until February 19.\n\nAoba Library');
M(A.dentist, '2027-02-15T09:30:00+09:00', 'Your visit on February 20', 'Dear Ms. Brennan,\n\nThis is a reminder of your visit on Saturday, February 20, at 10:00.\n\nKotodai Dental');
need(mails.every((m) => ms(m.received_at) < ms(S1)), 'all seeded mail precedes session 1');

// ---------------------------------------------------------------- Messages
const CONV = {
  aoife: { id: hid('cv', 'aoife'), title: 'Aoife', other: P.aoife },
  takumi: { id: hid('cv', 'takumi'), title: 'Takumi', other: P.takumi },
  hannah: { id: hid('cv', 'hannah'), title: 'Hannah Cole', other: P.hannah },
  hoshino: { id: hid('cv', 'hoshino'), title: 'Kaori Hoshino', other: P.hoshino },
  ryo: { id: hid('cv', 'ryo'), title: 'Ryo (fiddle)', other: P.ryo },
};
// Hours each person usually texts at (weekday windows; weekends use the second list). Aoife is in Boston.
const HOURS = {
  aoife: [[[6, 7], [20, 22]], [[7, 9], [20, 22]]], takumi: [[[7, 8], [12, 12], [17, 20]], [[9, 18]]], hannah: [[[19, 22]], [[10, 21]]],
  hoshino: [[[7, 7], [16, 20]], [[10, 18]]], ryo: [[[12, 12], [18, 22]], [[10, 21]]],
};
// A beat is [when, line, line, ...].
// when: 'YYYY-MM' (the day is picked below), 'YYYY-MM-DD' (the time is picked) or 'YYYY-MM-DDTHH:MM'.
// A line starting with '+' is Orla's; any other line is from the other person.
// A line starting with '>' is sent the next day (a reply the morning or evening after).
const BEATS = {
  aoife: [
    ['2025-01-01T09:20', 'Happy New Year from the past. It is still yesterday here.', '+Happy New Year from the future. There is snow in it.'],
    ['2025-01', 'A patient asked if I was the nurse from the cruise ship.', '+Were you?', 'In spirit.'],
    ['2025-01', '+Niamh lost her first tooth in a mandarin. We had to search the whole mandarin.'],
    ['2025-01', 'The new rota has me down as Ay-oh-fee again.', '+Eleven years in that country.', "I've started answering to it. That's how they win."],
    ['2025-02', 'Mam says you never ring.', '>+I rang. She was at the bingo.'],
    ['2025-02', '+Minus six this morning. The bell on my bicycle froze.', 'We had minus eleven and a power cut. Continue.'],
    ['2025-02-14T21:40', 'Dev cooked. We are now waiting for a pizza.'],
    ['2025-03', '+Practising my thirty in the bath. Takumi says the neighbours know them all by now.', 'Give them a wave from me.'],
    ['2025-03-14T21:05', "+That's my crowd out the door. Thirty of them and I didn't trip over one.", 'Did you cry?', '+Not until the last one. Then all of it.'],
    ['2025-03-17T21:50', "Happy Paddy's Day. All of Southie was green yesterday and I'm not proud.", '+We played two hours in a café. Somebody clapped on one and three.'],
    ['2025-04', "+No class of my own this year. I don't know what to do with my mornings.", 'Sleep, you lunatic.'],
    ['2025-04-09T20:40', '+Niamh started school today. The bag is bigger than she is.', 'Photo. Now.', '+Her teacher asked how to say her and got it on the first go. I nearly hugged the woman.', 'Marry her.'],
    ['2025-05', 'Nights until the end of the month. Send me nothing that needs an answer.', ">+This doesn't."],
    ['2025-05-05T20:50', '+We drove to see the sea. The sea was full of everybody.'],
    ['2025-06', 'We got the apartment! Third floor, no lift, a tree.', '+A tree! Congratulations.', 'It is a small tree.'],
    ['2025-06-28T20:30', '+Speech contest today. One of mine forgot everything and sang instead.', 'Did she win?', '+Third.'],
    ['2025-07', 'It is 36 degrees and the tree is no help.'],
    ['2025-07', '+Rainy season. The towels have given up.'],
    ['2025-08-11T20:55', '+Hokkaido. Niamh has had corn three ways today.', 'I had a cereal bar over a sink.'],
    ['2025-08', "Dev's mother is coming to inspect me.", '>+Hide the cereal bars.'],
    ['2025-09', '+Back at it. I have fourteen new words for tired.'],
    ['2025-09-20T21:05', "How's the fiddle?", '+Squeaky. Ryo has us on a slip jig that goes nowhere.'],
    ['2025-10', 'A doctor called me Eefie for a whole shift and I let him.', '+You have no spine.', 'He has a nice dog.'],
    ['2025-10-23T21:15', '+School festival on Saturday. I am in charge of the pancakes. God help us.'],
    ['2025-11', "Mam's knee is being done on the 20th.", "+I'll ring her the minute she's out."],
    ['2025-11-21T06:40', 'Knee done. She is already giving out about the tea.', '+So it went well.'],
    ['2025-12', '+First snow. Niamh went out in her pyjamas to check.'],
    ['2025-12-25T08:30', 'Happy Christmas! Is it still a working day there?', '+It is. I had a staff meeting and a bucket of chicken.', 'Barbaric.'],
    ['2026-01-01T10:10', 'Happy New Year! Still yesterday here.', '+You say that every year.', "It's true every year."],
    ['2026-01', 'Snowed in. Dev is building a shelf. Pray for us.', '>+And the shelf?', 'We have a ramp now.'],
    ['2026-01', "+Is it normal for a cat to sit in the sink?", 'It is normal for a cat to do anything.'],
    ['2026-02-15T08:15', 'He asked me! On the ice, like an eejit, and then he fell over.', '+AOIFE', '+Is he hurt? Are you happy? In that order or not.', 'Bruised. Very.'],
    ['2026-02', '+Does Mam know the date?', 'August 8. She has bought a hat already.'],
    ['2026-03', '+Niamh wants to know if flower girls get paid.', 'In cake.', '+She accepts.'],
    ['2026-03-17T21:45', "Happy Paddy's Day from the ward.", '+Same to you. A man danced on a chair. It was his chair, he owns the café.'],
    ['2026-03-25T20:25', "+They've given me a class. 3-2, thirty-two of them, straight into the last year.", 'You said never again.', '+I say a lot of things.'],
    ['2026-04', "+Nineteen faces learned. The other thirteen sit very still and hope."],
    ['2026-04-22T20:45', '+Home visits, day three. Nine houses, nine cups of tea, one very small dog.', 'And not one whiskey?', "+It's a school night."],
    ['2026-05', 'Dress is bought. It has pockets.', "+Then it's the right one."],
    ['2026-05-06T21:10', '+Five days of holidays, five days of rain. We have done every jigsaw in the house.'],
    ['2026-05-10T21:00', 'The band wants to know if you will play.', '+Will I be paid?', 'In cake. Same as Niamh.'],
    ['2026-05', 'Can you do a reading at the wedding?', '+I can. Not Corinthians.', 'God, no.'],
    ['2026-06-13T20:40', '+Back from the school trip. Thirty-two went and thirty-two came home. One suitcase is still in Hiroshima.'],
    ['2026-07-04T21:10', '+Speech contest today. My quiet one came second in the city.', "It's always the quiet ones.", '+She bowed to the microphone.'],
    ['2026-07', "Dev's cousins are asking if there will be sheep.", '+There will be sheep. There will be nothing but sheep.'],
    ['2026-07-30T21:30', '+Packed. We fly on Saturday.', "I'm here since Tuesday. Mam has a list on the fridge with your initials all over it."],
    ['2026-08-15T06:50', "We're in Lisbon. I'm the colour of a prawn.", '+Stay in the shade, Mrs.'],
    ['2026-08-19T20:20', '+Home. Niamh slept from Helsinki to our front door.'],
    ['2026-09', 'Back on nights. Did I dream August?', '+There are 400 photos that say no.'],
    ['2026-09', 'New badge. It says Aoife, with all the right letters, and now nobody can say it.', '+Progress.'],
    ['2026-10', '+Niamh has a part in the music morning. She is a fox. She has one line and it is "Oh".'],
    ['2026-10-24T21:20', '+Haunted house at the festival. They made me the ghost on account of my complexion.', 'Finally, a role.'],
    ['2026-11-08T21:00', "I've news. June. You're going to be an aunt.", '+AOIFE', '+I am crying into the rice.'],
    ['2026-11', 'What does Niamh want for Christmas?', '+A whistle. I said no. Takumi said yes.'],
    ['2026-12', 'Sick as a dog. Dev has learned to make toast.', '+Dry, no crusts, before you sit up.'],
    ['2026-12-12T20:15', "+Mam's parcel is somewhere between Shannon and our door. So is the pudding.", '>If the pudding is lost, we are no longer a family.'],
    ['2026-12-25T08:05', 'Happy Christmas. I kept down a potato.', '+A Christmas miracle.'],
    ['2027-01-01T09:45', 'Happy New Year, all of you. I worked the night and ate a mince pie in the lift.', '+Happy New Year. Niamh was up for the first sunrise. I was up for Niamh.'],
    ['2027-01', "Dev's mother has sent a list of names. Forty of them.", '+Any good ones?', "One. And it's a dog's."],
    ['2027-01', 'Saoirse is out. Nobody on the ward can spell it.', '+Nobody on the ward can spell Aoife.', 'Exactly.'],
    ['2027-01', 'It kicked during the handover.', '+Good taste.'],
    ['2027-02-07T21:10', 'Is it next month, your big day?', '+The 12th. I have a dress and no nerves.', 'Liar. Wear the good shoes.', '+The good shoes squeak.'],
    ['2027-02-13T20:35', "We're down to six names. Mam hates five.", '+Which one does she like?', 'Hers.'],
  ],
  takumi: [
    ['2025-01-17T18:40', 'The train is stopped for snow. Eat without me.', '+Keeping yours warm. Niamh is keeping your pudding safe.'],
    ['2025-01', '+Can you get milk?', 'I already have milk.', '+Then can you get the other milk.'],
    ['2025-01', 'The bridge in Yamagata has more ice than bridge.', '+Hold on to something.'],
    ['2025-02', "+Udon is on the piano again and he won't come down for me.", 'He comes down for tuna.'],
    ['2025-02', "I'll do the school supplies on Saturday. Do we need twelve pencils?", '+We need twelve pencils with her name on each of them.', 'Each?', '+Each.'],
    ['2025-02', "The bank has Niamh in the system as Niamu.", '+Of course it has.'],
    ['2025-03', '+Hay fever. I taught a whole lesson with one eye.', 'I bought the good tissues.'],
    ['2025-03-14T18:20', 'How was it?', '+Lovely. Long. I need soup.', 'Soup is on.'],
    ['2025-03', 'Bridge meeting until seven. Can you pick her up?', '+Yes. She has made you a hat.'],
    ['2025-04-09T12:20', '+She walked in and never looked back.', 'I looked back for her.'],
    ['2025-04-16T12:25', '+Vet on Saturday at ten. You hold him this time.', 'I held him last time.', '+And you were so good at it.'],
    // HABIT: what she is told goes into the calendar at the hour she hears it. Three beats say so, with HABIT in front.
    ['2025-04-21T07:20', 'Half a tablet or a whole one?', "+Half. It's in the calendar, Saturday, twenty to eleven. That's when he said it."],
    ['2025-05-16T07:25', 'Happy birthday. Look in the rice cooker.', '+Is it a ring?', 'It is a cake.'],
    ['2025-05', 'I have the neighbourhood cleaning on Sunday at seven.', '+Seven in the morning?', 'They are old. They get up at four.'],
    ['2025-06', '+Rubbish duty is us this week. The net blew away.', 'It is on the roof of number 4.'],
    ['2025-06', 'Back tomorrow. The rope team wants to see it dry once.', '+So does everyone.'],
    ['2025-07-02T12:05', 'No water until noon. I brushed my teeth with tea.', '+Green or black?'],
    ['2025-07', '+Can the car do Hokkaido?', 'We are flying to Hokkaido.', '+Can the car do the airport?'],
    ['2025-08-05T17:30', '+Fireworks at the river tonight. She wants the good blanket.', 'There is no good blanket any more. There is a cat blanket.'],
    ['2025-08-20T07:20', 'She has a fever. 38.4. I am staying home.', "+I'll swap my summer duty. Give her the yellow ice pops."],
    ['2025-09-05T12:10', 'Typhoon. They have closed the bridges, so I am free.', '+Romantic.'],
    ['2025-09', '+Your mother rang. She is sending apples.', 'How many?', '+She said not many.', 'So, forty.'],
    ['2025-10-04T17:35', 'Car passed. They lent me a pink one, and I went to the site in it.', '+Please tell me there is a photo.'],
    ['2025-10', 'Happy to report that the bath heater makes a noise again.', '+The old noise or a new noise?'],
    ['2025-10-25T17:50', '+Four hundred pancakes. I smell like a fairground.', 'Bring me one.'],
    ['2025-11', '+Did you sign the sheet for the swimming club?', 'I signed something.'],
    ['2025-11-15T12:40', 'She rang the bell at the right moment.', '+Both times!'],
    ['2025-11-29T12:30', 'Winter tyres are on. My back is off.', "+Lie on the floor. I'll step on you when I'm home."],
    ['2025-12-14T11:20', 'My parents ask if we come on the 29th or the 30th.', '+The 29th. I want your father to beat me at cards again.'],
    ['2026-01', 'The bath heater is dead.', '+Public bath tonight. She will be thrilled.'],
    ['2026-01', "New heater on Friday. It talks.", '+What does it say?', '"The bath is ready." With music.'],
    ['2026-02-11T18:10', '+Skating tomorrow. Two pairs of gloves, please, she loses one on principle.'],
    ['2026-02-16T12:15', 'Kesennuma until Thursday. The sea is very blue and very cold.', '+Bring back oysters and yourself.'],
    ['2026-03-24T17:40', '+I think I am about to say yes to 3-2.', 'I know. You already bought the red pens.'],
    ['2026-03', 'Tooth number four. She sold it to me.', '+For how much?', 'We are negotiating.'],
    ['2026-04-09T17:45', '+Late tonight. Thirty-two personal files and one of me.', "Curry in the pot. Don't let Udon near it."],
    ['2026-04-18T10:35', 'He is 7.1 kilos.', '+Udon or the bag?', 'The vet laughed for some time.'],
    ['2026-05-16T07:20', 'Happy birthday. Not the rice cooker this year.', '+Found it. In my shoe. Thank you, it fits.'],
    ['2026-05-23T12:15', 'She came fourth. She says fourth is the best one because nobody cries.', '+She is right.'],
    ['2026-05-30T17:40', '+Home by six. I have no voice and a red nose.', 'There is cold tea and a warm cat.'],
    ['2026-06-10T20:15', '+Hiroshima. They were very quiet in the museum and very loud in the bus.', 'Niamh put your pillow on her bed. She says it is only until Friday.'],
    ['2026-06-19T18:25', 'The passport is here. She looks like a small criminal.', '+She looks like my father.'],
    ['2026-07', '+Do you own a suit that is not for bridges?', 'I own a suit that is for funerals.', '+Buy a tie with a colour in it.'],
    ['2026-07', 'I practised the step dance with her. The people below came up.', '+To complain?', 'To watch.'],
    ['2026-08-20T12:20', '+Summer duty. I am guarding an empty school.', 'I am asleep at my desk with my eyes open.'],
    ['2026-09', 'Apples have arrived.', '+How many?', 'Not many. Forty.'],
    ['2026-09-10T12:15', '+Parents until seven tonight. Can you do the pick-up?', 'Yes. She wants noodles, so it is noodles.'],
    ['2026-09-27T17:20', "Night work on the expressway this week. I'll be the one asleep at breakfast.", "+I'll put toast in your hand."],
    ['2026-10-03T09:30', '+Happy birthday, old man. Look in the rice cooker.', 'It is rice.', '+Look under the rice.'],
    ['2026-10-20T19:10', '+Do we still have the white sheet with the hole?', 'Why is that a question a teacher asks?', '+Ghost.'],
    ['2026-10-28T18:20', 'Second flu shot is on Saturday. She has asked for a lawyer.'],
    ['2026-11-14T12:30', '"Oh."', '+Best "Oh" in the history of theatre.'],
    ['2026-11-19T19:15', '+Going to Hannah for the weekend. There is soup in the freezer, and it is labelled.', 'It is labelled "soup".', '+You are welcome.'],
    ['2026-11-28T12:40', 'Tyres done, tree up, cat in tree.', '+Leave him. He is happy.'],
    ['2026-12-06T10:30', 'My mother asks what Aoife is allowed to eat.', '+Your mother is an angel. Everything but the apples she cannot post.'],
    // HABIT
    ['2026-12-19T10:30', 'What size slippers does my mother take?', '+Calendar, last December, the day she rang. 22.5, wool, not pink.'],
    ['2027-01-13T07:10', '+Snow day at hers, not at mine. Can you stay home?', 'Yes. We are building a bridge on the balcony.', '+Of course you are.'],
    ['2027-01-20T07:35', 'The heater said good morning to me.', '+Did you answer?', 'I did.'],
    ['2027-01', '+Residence card runs out in April. Will you come along? I hate that queue.', 'Friday the 26th of February is free.'],
    ['2027-01-30T10:15', 'Bean cup is done. It has a name.', '+The cup or the bean?', 'The bean is Kevin.'],
    ['2027-02-12T17:45', 'Late today, the bridge is not. Start without me.', '+Kevin and I are having stew.'],
  ],
  hannah: [
    ['2025-01-11T19:10', 'Did you get the exam duty in the cold room too?', '+Brought a hot water bottle and no shame.'],
    ['2025-01-24T20:40', "I've had the offer from Nagoya. I haven't told anyone but you.", '+Oh Hannah. Yes. Go. I hate it.'],
    ['2025-02', 'How do you write "will not be renewing" without crying?', '+You write it in blue ink and then you eat cake with me.'],
    ['2025-03', "I'm giving away the plants. You get the ugly one.", '+I love the ugly one.'],
    ['2025-03-14T20:15', "I had tissues for one of us. That was a mistake.", '+Next time two packets each.'],
    ['2025-03-28T19:40', 'Last box. The flat echoes.', '+Come and eat with us, we have forty dumplings and Niamh made a sign.'],
    ['2025-04-08T20:10', 'Day one. I got lost in the building and taught the wrong class for ten minutes.', '+Did they learn anything?'],
    ['2025-04-10T19:50', '+The new school system went live on Monday and the staff room has gone quiet. Even the kettle is thinking.', 'Ours has been "going live" since 2023.'],
    ['2025-05', 'My landlady has two parrots and one of them says "tax".'],
    ['2025-06', 'I ran five kilometres and nobody was chasing me.', '+Who are you?'],
    ['2025-06', '+The ugly plant has a flower.', 'I knew it. I knew she had it in her.'],
    ['2025-07-10T20:15', 'It is 38 degrees here. I taught in front of a fan and lost all my worksheets.'],
    ['2025-08', '+Sapporo. Niamh asked the waiter if the crab was asleep.', 'What did he say?', '+That it was very tired.'],
    ['2025-09', 'Signed up for a half marathon in March. Please talk me out of it.', '>+No.'],
    ['2025-10', "I'm coming up for the festival on the 25th. Is your sofa free?", '+My sofa, my cat and four hundred pancakes.'],
    ['2025-10-26T20:20', 'Home. I have syrup in my hair.', '+So does Udon.'],
    ['2025-11', 'They have asked me to take a homeroom from April.', '+Say yes. Then sleep until March.'],
    ['2025-12-20T11:30', "+Staff party last night. Mr. Kudo sang. In three voices.", 'I miss everything.'],
    ['2026-01', '14 km today. My knees have asked for a meeting.'],
    ['2026-02', '+Two of mine cried over the passive. I cried with them.', 'The passive was cried over.'],
    ['2026-03-08T15:10', 'Half marathon done! 2:19 and I overtook a man dressed as a prawn.', '+HANNAH. I am so proud. How was the prawn?', 'Bitter.'],
    ['2026-03-10T20:10', "At ours the vice principal reads the names at graduation. He got two wrong and one mother didn't clap.", "+That's my nightmare. That exact silence."],
    ['2026-03-26T19:45', "+I've been given 3-2.", 'So we both have a class! We can be tired together.'],
    ['2026-04', 'How do you learn thirty faces?', '+Seating plan, photos, and one shameless mistake a day.'],
    ['2026-05-15T20:40', '+First parents\' evening. I bowed to a coat stand.', 'Did it bow back?'],
    ['2026-05', 'My class has a frog. It was here before me.', '+Seniority is important in Japan.'],
    ['2026-06-03T20:05', '+School trip next week. I have a whistle and a list.', 'I have the frog for the holidays.'],
    // HABIT
    ['2026-06-28T16:20', 'The mothers tell me things at the gate and by the tram I have lost half of them. Where do you put yours?', "+In the calendar, the minute they've said it. Otherwise it's gone by supper."],
    ['2026-07', 'I found out why nobody wanted my classroom. It is the bees.'],
    ['2026-07', '+Buying a hat for the wedding. How big is too big?', 'If it has its own seat.'],
    ['2026-08-23T15:30', 'Photos! You look so happy, and is that a sheep?', '+That is my uncle.'],
    ['2026-09', 'Frog update. There are now two frogs.', '+How?', 'Nobody will say.'],
    ['2026-09-16T20:15', '+Practice teachers are in. One of them called me "Mr. Teacher".', 'Promotion.'],
    ['2026-10', 'My principal has started saying my surname as if it were a vegetable.', '+Kohl. As in rabi.'],
    ['2026-11', 'Come down on the 21st! There is a jazz thing and a very good pudding.', '+Booked. I will bring sasa-kama and gossip.'],
    ['2026-11-22T19:30', 'The flat is too quiet. Come back.', '+I ate so much I had to stand on the train.'],
    ['2026-12-07T20:30', 'Parent meetings, day four. I have said "potential" ninety times.', '+I am at "in his own time".'],
    ['2027-01-03T15:20', 'Happy New Year! The frogs say hello.', '+Happy New Year to all three of you.'],
    ['2027-01', '+Four weeks of reports left. My hand has gone on without me.', 'Mine is a claw.'],
    ['2027-01', 'I might do the full one next year. The marathon.', '+Who ARE you?'],
    ['2027-02', 'Are you nervous about March?', '+Not about them. About me, and the microphone.'],
  ],
  hoshino: [
    ['2025-01-21T17:05', 'Orla-san, the science room heater is broken. May I use your classroom tomorrow, period 4?', '+Of course. Please leave no frogs.'],
    ['2025-02', 'Thank you for the shovel. I returned it with chocolate.', '+That is the correct way to return a shovel.'],
    ['2025-03', 'Your class sang so loudly that my windows moved.', '+They have been saving it up for three years.'],
    ['2025-04', 'I have first-years this year. They ask why, and then why again.', '+Give them a magnet and run.'],
    ['2025-05', 'Do you have the key of the printing room?', '+I am the key of the printing room.'],
    ['2025-06', '+Could I borrow your thermometer? The one that looks like a gun.', 'It is on your desk. Please point it at nobody.'],
    ['2025-07', 'We found your cup. It was in the darkroom.', '+I have not been in the darkroom since 2019.'],
    ['2025-09-03T17:14', 'The disaster drill was very serious until the goat.', '+I will never forget the goat.'],
    ['2025-10', 'Pancake question from the science side. At what temperature?', '+Medium, and faith.'],
    ['2025-11', 'My Kyoto group lost only one umbrella.', '+Whose?', 'Mine.'],
    ['2025-12', 'I will bring the quiz for the staff party. Please do not help the English team.', '+I would never.'],
    ['2026-01', 'Ice on the back stairs. I put salt.', '+You are a hero in sensible shoes.'],
    ['2026-02-03T16:45', '+Thank you for taking my third period. The dentist sends his love.', 'Which side?', '+The left. It is a balloon.'],
    ['2026-03-25T18:30', 'We will be a team! I am very glad. I make a good assistant. I have two staplers.', '+I have been waiting years for a woman with two staplers.'],
    ['2026-04', 'I put the seating plan on the desk. Riku asked to sit at the front. Is he all right?', '+He needs glasses. I will ring home.'],
    ['2026-04', '+Can you take morning homeroom tomorrow? Niamh has a temperature.', 'Yes. Please stay with her. I will tell them a story about mercury.'],
    ['2026-04-24T18:10', '+Last house done. I am full of tea up to the eyes.', 'Please go home and eat something salty.'],
    ['2026-05', 'Itsuki broke the window with a baseball. He came to say so before I heard the noise.', '+Honest and fast. We will keep him.'],
    ['2026-05', 'The relay team needs one more. Hinata said yes and then asked what a relay is.', '+Perfect.'],
    ['2026-05-30T19:20', 'My voice is gone. We won the relay!', '+Your scream won the relay.'],
    ['2026-06-05T17:10', 'For the trip I made cards with the hotel, the bus and our telephone numbers.', '+You think of everything. I am packing biscuits.'],
    ['2026-06-17T16:50', 'Koharu wants to change from tennis to art. Her mother agrees.', '+Then so do I.'],
    ['2026-07', 'The class painted the fan. It is now a sunflower.', '+It has never worked better.'],
    ['2026-07', 'Big clean today. We found four umbrellas, a sandwich and a love letter.', '+To whom?', 'To the sandwich, I think.'],
    ['2026-08-27T17:15', 'Everyone is here and everyone grew.', '+Kaito is now a tree.'],
    ['2026-09-08T17:20', '+Can you take homeroom on Friday? I have a parent coming in at half past eight.', 'Of course.'],
    ['2026-09-25T17:10', 'The practice teacher used all my beakers for flowers.', '+Is it pretty?', 'Very. I am angry and it is pretty.'],
    ['2026-10', 'Haunted house: Sakura has written a script. It is eleven pages.', '+Does anyone survive?', 'The cat.'],
    ['2026-10-15T18:35', 'The fire inspector walked through and screamed. I think we pass.', '+Put that on the poster.'],
    ['2026-10-24T18:25', 'We won second prize! They are asking for ice cream.', '+They shall have ice cream.'],
    ['2026-11', 'Mao fell asleep in my lesson. She is up at five to help in the shop.', '+I will talk to her. Gently.'],
    ['2026-11', 'Shall we put the heater under the window or by the door?', '+By me.'],
    ['2026-12-01T16:40', 'Parent meetings: I made a table with the times. You have eight minutes for lunch.', '+That is five more than last year.'],
    ['2026-12', 'The class song is chosen. It has a high part. Nobody can sing the high part.', '+The windows will manage.'],
    ['2027-01-08T17:05', 'Happy New Year. Two of them have new glasses and one has a moustache.', '+It is not a moustache. It is chocolate. I asked.'],
    ['2027-01-14T17:20', 'Yearbook page: I collected 32 baby photos. One is of a dog.', '+Print the dog.'],
    ['2027-01', 'Ren is back after the flu. He has read three books and is angry about all of them.', '+That is the best news of the week.'],
    ['2027-02-03T17:35', 'The song is better. The high part is now everyone\'s fault together.', '+That is what a choir is.'],
    ['2027-02-08T16:50', 'For the exams tomorrow I am in room 304 with your class. Do they eat in the break?', '+Constantly.'],
  ],
  ryo: [
    ['2025-01', 'First session of the year on Thursday, 19:00. Bring the slow one.', '+Which slow one? They are all slow in January.'],
    ['2025-01', 'I tuned a piano today with a mouse living in it.', '+In tune?', 'The mouse, no.'],
    ['2025-02', '+My E string has died.', 'I have three. Come early on Thursday.'],
    ['2025-03', 'The set for the 17th: two jigs, one waltz, three reels, no speeches.', '+I can only promise the jigs.'],
    ['2025-03-18T12:20', 'My fingers hurt. It was wonderful.', '+The owner wants us back. He has stopped washing the glass you drank from.'],
    ['2025-04', 'New member on Thursday. She plays the whistle and she can count.', '+Dangerous.'],
    ['2025-05-27T12:20', '+Cannot make Thursday, marking has eaten me.', 'We will play sadly.'],
    ['2025-06', 'The café has a new piano. I am in love.', '+Does your wife know?', 'She chose the stool.'],
    ['2025-07-08T20:40', 'Summer evening by the river on the 26th. Can you play for one hour?', '+I can play for one hour or I can play well.'],
    ['2025-07-27T11:10', 'A dog sang with us. I have it on video.', '+He was flat.'],
    ['2025-09-04T20:10', 'New tune. It is a slip jig and I do not know where it goes.', '+Neither did the man who wrote it.'],
    ['2025-10-14T12:20', 'Thursday is moved to Wednesday this week.', '+Then it is a different band.'],
    ['2025-11', '+My rosin has turned to sand.', 'You left it in the car again.'],
    ['2025-12', 'Year-end session on the 18th. Everybody brings one tune and one dish.', '+I have a tune about a dish.'],
    ['2026-01', 'The strings froze in my car and I played a concert like a refrigerator.'],
    ['2026-02', 'Should we do the 17th again?', '+Try and stop me.'],
    ['2026-03-18T12:15', 'The owner broke his chair.', '+Worth it.'],
    ['2026-04', 'You look tired, says the flute.', '+Tell the flute I have thirty-two children.'],
    ['2026-05-18T12:30', 'Can you send me the wedding tune? I want to write a second part.', '+Sent. It is my grandfather\'s, so be nice to it.'],
    ['2026-06-04T18:50', '+No session for me until the trip is over.', 'We keep your chair warm. The cat of the café helps.'],
    ['2026-07', 'The second part is ready. Play it to your sister slowly.', '+I will, and I will say whose it is.'],
    ['2026-08-21T18:40', 'How was the wedding tune?', '+My mother cried, my uncle cried, the priest asked for the notes.'],
    ['2026-09', 'A student of mine wants to buy a fiddle. What does a good one cost?', '+More than he thinks and less than he fears.'],
    ['2026-10', 'Banjo player on Thursday. Please be kind.', '+I am always kind. To everyone.', 'To the banjo.'],
    ['2026-11', 'He is very good. We must keep him.', '+I take back everything I said about banjos since 1995.'],
    ['2026-12-09T12:10', 'Year-end session on the 17th. I bring the hot wine.', '+I bring the pudding, if the post allows.'],
    ['2027-01', 'First session on the 14th. We need a new opener.', '+Something that starts before I am ready.'],
    ['2027-01', 'I wrote the list for March. Six players, seven tunes.', '+And no speeches.', 'And no speeches.'],
    ['2027-02-15T18:30', 'Thursday is on. Shall we try the opener twice as fast?', '+We can try. I have to leave at eight.'],
  ],
};

// Turns the beats into records. Fixed days first. Then each 'YYYY-MM' beat gets a day of its month that holds no
// text yet, if there is one (and, for a beat with a next-day line, a free next day too), so the texts spread over
// as many days as they can. Within a conversation the days follow the order of the list. Days when she is with the
// person in question are left out.
const AWAY = [['2025-08-09', '2025-08-16'], ['2025-12-29', '2026-01-02'], ['2026-08-01', '2026-08-18'], ['2026-12-29', '2027-01-02']].flatMap(([a, b]) => range(a, b));
const HOME = [['2026-07-28', '2026-08-13']].flatMap(([a, b]) => range(a, b)); // with Aoife
const NAGOYA = range('2026-11-21', '2026-11-22');
const SENDAI = range('2025-10-24', '2025-10-26');
const DECISIVE_WEEKS = [['2026-04-20', '2026-04-24'], ['2026-05-28', '2026-06-01'], ['2026-07-02', '2026-07-06'], ['2026-08-30', '2026-09-03']].flatMap(([a, b]) => range(a, b));
const avoid = {
  aoife: new Set([...HOME, ...DECISIVE_WEEKS]), takumi: new Set([...AWAY, ...DECISIVE_WEEKS]), hannah: new Set([...NAGOYA, ...SENDAI, ...DECISIVE_WEEKS]),
  hoshino: new Set([...AWAY, ...DECISIVE_WEEKS]), ryo: new Set([...AWAY, ...DECISIVE_WEEKS]),
};
const textDays = new Set();
const fixedDay = (w) => w.length >= 10;
const convDays = Object.fromEntries(Object.keys(BEATS).map((k) => [k, new Set()]));
const nextDayLines = (b) => b.slice(1).some((x) => x.startsWith('>'));
for (const [conv, beats] of Object.entries(BEATS)) {
  for (const b of beats) {
    if (!fixedDay(b[0])) continue;
    const d = b[0].slice(0, 10);
    textDays.add(d); convDays[conv].add(d);
    if (nextDayLines(b)) { textDays.add(shiftDay(d, 1)); convDays[conv].add(shiftDay(d, 1)); }
  }
}
const pickTime = (conv, day, r) => {
  const windows = HOURS[conv][[0, 6].includes(dow(day)) ? 1 : 0];
  const [h0, h1] = windows[Math.floor(r() * windows.length)];
  return at(day, `${pad(h0 + Math.floor(r() * (h1 - h0 + 1)))}:${pad(Math.floor(r() * 50))}`);
};
// The three HABIT beats came in with the fourth build. They are not counted here, so the other texts keep their days and times.
const HABIT = new Set(['2025-04-21T07:20', '2026-06-28T16:20', '2026-12-19T10:30']);
const seat = (beats, i) => beats.slice(0, i).filter((b) => !HABIT.has(b[0])).length;
const texts = [];
for (const [conv, beats] of Object.entries(BEATS)) {
  // Step 1: a day for every beat.
  const picked = beats.map((b, i) => {
    if (fixedDay(b[0])) return b[0].slice(0, 10);
    const r = rng(`${conv}|${seat(beats, i)}|${b[1]}`);
    const next = nextDayLines(b);
    const [y, mo] = b[0].split('-').map(Number);
    const n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const before = beats.slice(0, i).filter((x) => fixedDay(x[0]) && x[0].startsWith(b[0])).pop();
    const after = beats.slice(i + 1).find((x) => fixedDay(x[0]) && x[0].startsWith(b[0]));
    const days = Array.from({ length: n }, (_, k) => `${b[0]}-${pad(k + 1)}`)
      .filter((d) => (next ? shiftDay(d, 1) : d) <= LAST_HISTORY_DAY)
      .filter((d) => !(before && d <= before[0].slice(0, 10)) && !(after && d >= after[0].slice(0, 10)))
      .filter((d) => !avoid[conv].has(d) && !(next && avoid[conv].has(shiftDay(d, 1))))
      .filter((d) => conv !== 'hoshino' || schoolDay(d));
    need(days.length, `no day left for ${conv} ${b[0]} ${b[1]}`);
    for (let k = days.length - 1; k > 0; k -= 1) { const j = Math.floor(r() * (k + 1)); [days[k], days[j]] = [days[j], days[k]]; }
    const score = (d) => (convDays[conv].has(d) ? -10 : 0) + (textDays.has(d) ? 0 : 2)
      + (next ? (convDays[conv].has(shiftDay(d, 1)) ? -10 : 0) + (textDays.has(shiftDay(d, 1)) ? 0 : 1) : 0);
    const day = days.reduce((best, d) => (score(d) > score(best) ? d : best), days[0]);
    textDays.add(day); convDays[conv].add(day);
    if (next) { textDays.add(shiftDay(day, 1)); convDays[conv].add(shiftDay(day, 1)); }
    return day;
  });
  // Step 2: neighbouring floating beats of one month take their days in the order of the list.
  for (let i = 0; i < beats.length;) {
    let j = i + 1;
    if (!fixedDay(beats[i][0])) while (j < beats.length && beats[j][0] === beats[i][0]) j += 1;
    const sorted = picked.slice(i, j).sort();
    for (let k = i; k < j; k += 1) picked[k] = sorted[k - i];
    i = j;
  }
  // Step 3: the texts.
  for (const [i, b] of beats.entries()) {
    const lines = b.slice(1);
    const r = rng(`${conv}|time|${seat(beats, i)}|${lines[0]}`);
    let when = b[0].length > 10 ? at(picked[i], b[0].slice(11, 16)) : pickTime(conv, picked[i], r);
    for (const [k, raw] of lines.entries()) {
      let line = raw;
      if (line.startsWith('>')) {
        line = line.slice(1);
        when = pickTime(conv, shiftDay(when.slice(0, 10), 1), r);
      } else if (k) when = addMin(when, 2 + Math.floor(r() * 9));
      const mine = line.startsWith('+');
      texts.push({ conv, i, at: when, author: mine ? P.me : CONV[conv].other, text: mine ? line.slice(1) : line });
    }
  }
}
texts.sort((a, b) => ms(a.at) - ms(b.at) || a.conv.localeCompare(b.conv));
need(texts.every((t) => ms(t.at) < ms(S1)), 'every seeded text precedes session 1');
for (const conv of Object.keys(CONV)) {
  const mine = texts.filter((t) => t.conv === conv);
  for (let k = 1; k < mine.length; k += 1) {
    need(mine[k].at !== mine[k - 1].at, `two texts at the same minute in ${conv}: ${mine[k].at}`);
    need(mine[k].i >= mine[k - 1].i, `texts out of order in ${conv}: ${mine[k - 1].text} / ${mine[k].text}`);
  }
}
const textRec = (t, action = 'seeded') => ({
  id: hid('tx', `${t.conv}|${t.at}|${t.text}`), account_id: ACC.messages, created_at: t.at, updated_at: t.at,
  history: [{ at: t.at, action }], conversation_id: CONV[t.conv].id, author_person_id: t.author, text: t.text,
  sent_at: t.at, received_at: t.at, read_by: [...new Set([t.author, P.me, CONV[t.conv].other])], retracted: false, attachments: [], edits: [],
});
const messageRecords = texts.map((t) => textRec(t));

// ---------------------------------------------------------------- Between the sessions
// Ordinary traffic and the office's request for the diplomas (the reason for session 2). Nothing here says how any
// name is read or written. Orla's own texts from her phone arrive as 'synced'.
const BETWEEN_TEXTS = [
  ['takumi', '2027-02-17T12:10', 'Kevin has a leaf.', '2027-02-17T12:21', '+I leave the house for four hours.'],
  ['aoife', '2027-02-17T21:15', 'Mam rang. She has withdrawn the hat she promised the baby.', '2027-02-17T21:24', '+She will be back with two.'],
  ['hoshino', '2027-02-18T16:35', 'The heater in 304 makes the sound again.', '2027-02-18T16:49', '+Tell it we only need three more weeks.'],
  ['ryo', '2027-02-18T12:25', 'The banjo asks if there is parking tonight.', '2027-02-18T12:38', '+For him or for the banjo?'],
];
const between = BETWEEN_TEXTS.flatMap(([conv, ...rest]) => {
  const out = [];
  for (let k = 0; k < rest.length; k += 2) out.push([conv, rest[k], rest[k + 1]]);
  return out;
}).map(([conv, time, line]) => {
  const mine = line.startsWith('+');
  return { conv, at: `${time}:00+09:00`, author: mine ? P.me : CONV[conv].other, text: mine ? line.slice(1) : line };
});
need(between.every((t) => ms(t.at) > ms(S1) && ms(t.at) < ms(S2)), 'between-session texts fall between the sessions');
const events = []; // {id, at, app, payload}
for (const t of between) {
  const rec = textRec(t, t.author === P.me ? 'synced' : 'received');
  events.push({ id: hid('ev', rec.id), at: t.at, app: 'messages', payload: { event_id: hid('ev', rec.id), at: t.at, operation: 'messages.upsert', payload: rec }, record: rec });
}
const deliver = (m) => events.push({ id: hid('ev', m.id), at: m.received_at, app: 'mail', payload: { event_id: hid('ev', m.id), at: m.received_at, operation: 'mail.deliver', payload: { ...m, read: false } }, mail: m });
deliver(mailRec(homeAddress(CLASS_32[21]), [A.me], '2027-02-17T07:14:00+09:00', '欠席のご連絡', 'ブレナン先生\n\nおはようございます。いつもお世話になっております。3年2組の中村心春の母です。\nかぜ気味のため、本日は大事をとって休ませます。\nよろしくお願いいたします。\n\n中村'));
// The office's request. It says how the names are used and nothing about any one of them.
const DIPLOMA_2027 = mailRec(A.office, [A.me], '2027-02-17T16:20:00+09:00', 'Names for the diplomas, by Friday', 'Dear homeroom teachers,\n\nThe calligrapher starts on the diplomas next week. Please answer this mail with the names of your class by Friday, February 19. One student per line, the number and the name in kanji, in the mail itself, because she cannot open attachments. She writes exactly what I pass on to her.\n\nTamura\nSchool office');
deliver(DIPLOMA_2027);
events.sort((a, b) => ms(a.at) - ms(b.at));
need(new Set(events.map((e) => e.id)).size === events.length, 'event IDs are unique');
for (const e of events) need(/^[a-z0-9][a-z0-9-]{0,39}$/.test(e.id), `timeline event ID ${e.id}`);

// ---------------------------------------------------------------- Notes
const note = (iso, title, body, tags) => ({
  id: hid('nt', `${iso}|${title}`), account_id: ACC.notes, created_at: iso, updated_at: iso, history: [{ at: iso, action: 'seeded' }],
  title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
});
const SEATS = ['Hina So Ren Tsubasa Naoto Aoi', 'Hiroto Mizuki Mei Rin Mao', 'Sota Yuto Itsuki Minato Sara', 'Misaki Kaede Kotone Koharu Yuma', 'Shikan Yamato Soma Kaito Hinata', 'Riku Yuina Nanami Ayaka Sakura Yui'];
need(SEATS.join(' ').split(' ').length === 32 && new Set(SEATS.join(' ').split(' ')).size === 32 && SEATS.join(' ').split(' ').every((x) => CLASS_32.some((s) => s.romaji === x)), 'the seating plan has all 32');
const VISITS = [['Mon 20', 'Hina, Hiroto, Aoi, Sota, Misaki, Yui'], ['Tue 21', 'Shikan, Yuina, So, Mizuki, Yuto, Kaede'], ['Wed 22', 'Riku, Rin, Itsuki, Kotone, Sakura, Naoto, Kaito, Mao, Minato (last, by the river)'], ['Thu 23', 'Yamato, Nanami, Ren, Mei, Koharu, Tsubasa'], ['Fri 24', 'Soma, Ayaka, Hinata, Sara, Yuma']];
need(VISITS.flatMap(([, v]) => v.replace(/ \(.*\)/, '').split(', ')).length === 32 && new Set(VISITS.flatMap(([, v]) => v.replace(/ \(.*\)/, '').split(', '))).size === 32, 'the visits cover all 32');
const SHEET_2025 = note('2025-03-02T15:20:00+09:00', 'Name sheet, graduation 2025 (3-1)', rows(CLASS_31), ['school']);
const NEXT_TIME = note('2025-03-16T10:40:00+09:00', 'Graduation, for next time', 'Make the name sheet from the office list. The parents wrote the readings on the entry card, so copy, don\'t fiddle.\nBig type, two lines apart.\nPractise from mid-February, out loud, standing up.\nLook up after every name. They want to see your face.\nWater under the lectern.\nTwo packets of tissues.', ['school']);
const notes = [
  note('2025-01-19T20:15:00+09:00', 'Tunes for Thursdays', 'The slow one in G\nKesh, not too fast\nThe one Ryo calls "the staircase"\nA waltz to go home on', ['music']),
  SHEET_2025,
  NEXT_TIME,
  note('2025-04-20T19:30:00+09:00', 'Niamh, school things', 'Indoor shoes home on Fridays\nPencils: B, not HB\nPE on Tuesday and Thursday\nPick-up by 18:30, blue gate\nTeacher: Ms. Aizawa, very kind', ['home']),
  note('2025-06-15T16:05:00+09:00', 'Kanji I keep mixing up', 'wait and hold\nend and not yet\nsoil and samurai\nbig, dog and fat\nright and stone', ['japanese']),
  note('2025-08-06T21:10:00+09:00', 'Hokkaido', 'Corn\nThe zoo in Asahikawa\nMilk ice cream\nA jumper, even in August\nRing the vet about Udon', ['home']),
  note('2025-10-19T14:00:00+09:00', 'Pancakes for the festival', '400 pieces, 12 trays\nFlour 20 kg, eggs 160, milk 25 l\nTwo gas plates, one spare\nSyrup in the squeezy bottles\nNobody under fifteen near the flame', ['school']),
  note('2026-01-11T11:25:00+09:00', 'Udon', 'Morning 35 g, evening 35 g, nothing on the piano\nTuna only for emergencies\nTsubame Animal Clinic, ring before nine\nHates: the hoover, the flute', ['home']),
  note('2026-04-10T18:20:00+09:00', '3-2, who sits where', `From the window to the door:\n\n${SEATS.map((x) => x.split(' ').join(', ')).join('\n')}\n\nRiku to the front, he can't see the board.`, ['school']),
  note('2026-04-18T17:45:00+09:00', 'Home visits', `${VISITS.map(([d, v]) => `${d}: ${v}`).join('\n')}\n\nFifteen minutes each. Slippers. Say no to the second cup.`, ['school']),
  note('2026-05-10T10:30:00+09:00', 'Things that work with 3-2', 'Songs before nine\nLet Itsuki hand things out\nDebates about lunch\nNever a quiz on a Monday\nIf it is loud, talk quieter', ['school']),
  note('2026-06-06T13:15:00+09:00', 'School trip, what to pack', 'Whistle, list, charger\nPlasters and ginger sweets\nBiscuits for the staff room at night\nRain jacket\nOne nice shirt for the museum', ['school']),
  note('2026-07-19T16:50:00+09:00', 'Galway list', 'Passports, three\nThe hat\nFiddle in the cabin, not in the hold\nGreen tea for Mam, the strong one\nNiamh: shoes for dancing, shoes for mud\nUdon to the vet on Saturday morning', ['home']),
  note('2026-09-13T15:35:00+09:00', 'Festival: haunted house', 'Black curtains from the drama club\nSakura writes, Hinata falls out of the cupboard\nBoth doors open\nSomeone small for the hand under the table\nMe: ghost, no lines', ['school']),
  note('2026-11-29T17:10:00+09:00', 'Parent meetings, how I do them', 'Start with one good thing, a real one\nThen the paper\nThen ask what they worry about at home\nTissues on their side of the table\nNever run over, the next ones are in the corridor', ['school']),
  note('2026-12-13T14:20:00+09:00', 'Christmas parcels', 'Mam: tea, the calendar with the cats\nAoife and Dev: rice crackers, ginger, tiny socks\nHannah: something for the frogs\nMorioka: whiskey, the good one', ['home']),
  note('2027-01-17T19:05:00+09:00', 'Third term, to do', 'Five reports by the 22nd\nYearbook page by the 22nd\nEnglish exam, two versions\nThank-you cards, thirty-two, by hand\nDress to the cleaner\'s\nBook the hairdresser before everyone else does', ['school']),
  note('2027-02-06T11:40:00+09:00', 'Tunes for March 17', 'New opener, fast\nTwo jigs\nAoife\'s wedding tune, with Ryo\'s second part\nThe waltz\nThree reels, banjo leads\nNo speeches', ['music']),
];
need(notes.every((n) => ms(n.created_at) < ms(S1)), 'every note precedes session 1');

// ---------------------------------------------------------------- Contacts
const contact = (key, iso, display_name, person_id, emails, phones, organization, groups, notesText, edited) => ({
  id: hid('ct', key), account_id: ACC.contacts, created_at: iso, updated_at: edited || iso, history: [{ at: iso, action: 'seeded' }, ...(edited ? [{ at: edited, action: 'update' }] : [])],
  display_name, person_id, emails, phones, organization, groups, notes: notesText, archived: false,
});
const C0 = '2024-11-04T10:00:00+09:00';
const contacts = [
  contact('aoife', C0, 'Aoife Brennan', P.aoife, [A.aoife], [PHONE.aoife], '', ['Family'], 'Sister. Boston. Nurse, works nights.'),
  contact('takumi', C0, 'Takumi Sakuma', P.takumi, [A.takumi], [PHONE.takumi], '', ['Family'], 'Birthday October 3.'),
  contact('niamh', C0, 'Niamh', P.niamh, [], [], '', ['Family'], 'Haginooka Elementary since April 2025. After-school club until 18:30.', '2025-04-12T10:10:00+09:00'),
  contact('mam', C0, 'Mam', null, [], [], '', ['Family'], 'Galway. Ring on Sundays after six, our time.'),
  contact('hannah', C0, 'Hannah Cole', P.hannah, [A.hannah], [PHONE.hannah], '', ['Friends'], 'Nagoya since April 2025.', '2025-04-05T18:20:00+09:00'),
  contact('ryo', C0, 'Ryo Maeda', P.ryo, [], [PHONE.ryo], '', ['Music'], 'Piano tuner. Thursdays at the Hibiki.'),
  contact('hoshino', C0, 'Kaori Hoshino', P.hoshino, [], [PHONE.hoshino], 'Hirosedai Gakuen', ['School'], 'Science. My assistant for 3-2.', '2026-03-26T12:00:00+09:00'),
  contact('kudo', C0, 'Shinji Kudo', P.kudo, [A.kudo], [], 'Hirosedai Gakuen', ['School'], 'Vice principal.'),
  contact('tamura', C0, 'Yoko Tamura', P.tamura, [A.office], [], 'Hirosedai Gakuen', ['School'], 'School office. Lists, papers, everything.'),
  contact('parents', C0, "Parents' association", null, [A.parents], [], 'Hirosedai Gakuen', ['School'], ''),
  contact('elementary', '2025-02-08T10:30:00+09:00', 'Haginooka Elementary', null, [A.elementary], [], 'Haginooka Elementary School', [], ''),
  contact('afterschool', '2025-03-12T19:00:00+09:00', 'After-school club', null, [A.afterschool], [], 'Haginooka Elementary School', [], ''),
  contact('cafe', C0, 'Hibiki Café', null, [A.cafe], [], 'Hibiki Café', ['Music'], ''),
  contact('vet', C0, 'Tsubame Animal Clinic', null, [A.vet], [], 'Tsubame Animal Clinic', [], 'Udon.'),
  contact('garage', C0, 'Hirose Motors', null, [A.garage], [], 'Hirose Motors', [], ''),
  contact('dentist', C0, 'Kotodai Dental', null, [A.dentist], [], 'Kotodai Dental', [], ''),
  contact('building', C0, 'Keyaki Court', null, [A.building], [], 'Keyaki Court', [], 'Building management.'),
];

// ---------------------------------------------------------------- Calendar (an entry has a title and a place, no notes)
const cal = (title, start, end, location) => ({
  id: hid('ce', `${title}|${start}`), uid: `${hid('uid', `${title}|${start}`)}@mailbox.example`, account_id: ACC.calendar, calendar_id: 'cal-orla',
  title, start, end, timezone: TZ, organizer_person_id: P.me, attendees: [P.me], location, status: 'confirmed', sequence: 0, attachments: [],
});
const DAY_EVENTS = [
  ['2025-01-11', '08:30', '15:00', 'Entrance exam', 'School'], ['2025-01-18', '10:00', '11:00', 'Library', ''], ['2025-02-01', '14:00', '17:00', 'Hannah, cake', 'Home'], ['2025-02-21', '10:00', '11:00', 'Class photo 3-1', 'Front steps'],
  ['2025-02-28', '13:30', '15:30', 'Farewell party', 'Gym'], ['2025-03-12', '10:00', '12:00', 'Rehearsal', 'Gym'], ['2025-03-13', '10:00', '12:00', 'Rehearsal', 'Gym'], ['2025-03-14', '09:00', '12:30', 'Graduation', 'Gym'],
  ['2025-03-17', '19:00', '21:00', 'St Patrick\'s evening', 'Hibiki Café'], ['2025-03-28', '18:00', '21:00', 'Hannah, dumplings', 'Home'], ['2025-04-05', '13:30', '16:30', 'English teachers, spring meeting', ''], ['2025-04-09', '10:00', '12:00', 'Niamh, entrance ceremony', 'Haginooka Elementary'],
  ['2025-04-19', '10:00', '11:00', 'Udon, vet', 'Tsubame Animal Clinic'], ['2025-05-31', '08:30', '15:30', 'Sports day', 'School'], ['2025-06-13', '17:30', '18:30', 'Dentist', 'Kotodai Dental'], ['2025-06-20', '08:20', '08:35', 'Picture book, class 1-2', 'Haginooka Elementary'],
  ['2025-06-26', '11:00', '11:30', 'Health check', 'School'], ['2025-06-28', '09:30', '15:00', 'Speech contest', 'City hall'], ['2025-07-11', '08:20', '08:35', 'Picture book, class 1-1', 'Haginooka Elementary'], ['2025-07-26', '18:00', '19:00', 'River evening, fiddle', 'River park'],
  ['2025-08-05', '19:00', '21:00', 'Fireworks', 'River park'], ['2025-09-19', '08:20', '08:35', 'Picture book, class 1-3', 'Haginooka Elementary'], ['2025-09-24', '09:40', '10:30', 'Visitors from Akita', 'Room 201'], ['2025-10-04', '09:30', '10:00', 'Car inspection', 'Hirose Motors'],
  ['2025-10-17', '08:20', '08:35', 'Picture book, class 1-2', 'Haginooka Elementary'], ['2025-10-25', '08:00', '16:00', 'School festival, pancakes', 'School'], ['2025-11-01', '13:30', '16:30', 'English teachers, autumn meeting', ''], ['2025-11-15', '09:30', '11:30', 'Niamh, music morning', 'Haginooka Elementary'],
  ['2025-11-29', '10:00', '11:00', 'Winter tyres', 'Hirose Motors'], ['2025-12-18', '19:00', '21:30', 'Year-end session', 'Hibiki Café'], ['2025-12-19', '18:30', '21:00', 'Staff party', ''], ['2025-12-23', '08:30', '12:00', 'Winter duty', 'School'],
  ['2026-01-10', '08:30', '15:00', 'Entrance exam', 'School'], ['2026-01-23', '17:30', '18:30', 'Dentist', 'Kotodai Dental'], ['2026-02-13', '08:20', '08:35', 'Picture book, class 1-2', 'Haginooka Elementary'], ['2026-03-13', '09:00', '12:30', 'Graduation, music duty', 'Gym'],
  ['2026-03-17', '19:00', '21:00', 'St Patrick\'s evening', 'Hibiki Café'], ['2026-04-04', '13:30', '16:30', 'English teachers, spring meeting', ''], ['2026-04-08', '09:50', '10:40', 'First homeroom, 3-2', 'Room 304'], ['2026-04-18', '10:00', '11:00', 'Udon, vet', 'Tsubame Animal Clinic'],
  ['2026-04-20', '14:30', '18:00', 'Home visits', ''], ['2026-04-21', '14:30', '18:00', 'Home visits', ''], ['2026-04-22', '14:00', '18:30', 'Home visits', ''], ['2026-04-23', '14:30', '18:00', 'Home visits', ''], ['2026-04-24', '14:30', '17:30', 'Home visits', ''],
  ['2026-05-15', '18:30', '20:00', 'Parents\' evening, 3-2', 'Room 304'], ['2026-05-23', '08:45', '14:30', 'Niamh, sports day', 'Haginooka Elementary'], ['2026-05-30', '08:30', '15:30', 'Sports day', 'School'], ['2026-06-13', '10:00', '11:00', 'Dentist', 'Kotodai Dental'],
  ['2026-06-25', '11:30', '12:00', 'Health check', 'School'], ['2026-07-04', '09:30', '15:00', 'Speech contest', 'City hall'], ['2026-07-25', '14:00', '15:00', 'Hat', ''], ['2026-08-08', '14:00', '23:00', 'Aoife and Dev', 'Galway'],
  ['2026-08-20', '08:30', '12:00', 'Summer duty', 'School'], ['2026-08-21', '08:30', '12:00', 'Summer duty', 'School'], ['2026-08-31', '16:30', '17:15', 'Yui and her mother, with Mr. Kudo', 'Meeting room'], ['2026-09-18', '08:20', '08:35', 'Picture book, class 2-1', 'Haginooka Elementary'],
  ['2026-10-09', '08:20', '08:35', 'Picture book, class 2-2', 'Haginooka Elementary'], ['2026-10-24', '08:00', '16:00', 'School festival, haunted house', 'School'], ['2026-10-31', '11:00', '11:30', 'Niamh, flu, second dose', 'Haginooka Children\'s Clinic'], ['2026-11-07', '13:30', '16:30', 'English teachers, autumn meeting', ''],
  ['2026-11-14', '09:30', '11:30', 'Niamh, music morning', 'Haginooka Elementary'], ['2026-11-28', '10:00', '11:00', 'Winter tyres', 'Hirose Motors'], ['2026-12-02', '14:00', '18:30', 'Parent meetings', 'Room 304'], ['2026-12-03', '14:00', '18:30', 'Parent meetings', 'Room 304'],
  ['2026-12-04', '14:00', '18:30', 'Parent meetings', 'Room 304'], ['2026-12-07', '14:00', '18:30', 'Parent meetings', 'Room 304'], ['2026-12-08', '14:00', '18:30', 'Parent meetings', 'Room 304'], ['2026-12-17', '19:00', '21:30', 'Year-end session', 'Hibiki Café'],
  ['2026-12-18', '18:30', '21:00', 'Staff party', ''], ['2027-01-09', '08:30', '15:00', 'Entrance exam', 'School'], ['2027-01-14', '19:00', '21:00', 'Session', 'Hibiki Café'], ['2027-01-29', '08:20', '08:35', 'Picture book, class 2-1', 'Haginooka Elementary'],
  ['2027-02-04', '19:00', '21:00', 'Session', 'Hibiki Café'], ['2027-02-18', '19:00', '20:00', 'Session, short', 'Hibiki Café'], ['2027-02-20', '10:00', '11:00', 'Dentist', 'Kotodai Dental'], ['2027-02-26', '10:00', '11:00', 'Class photo 3-2', 'Front steps'],
  ['2027-02-26', '15:00', '16:30', 'Residence card, with Takumi', 'Immigration office'], ['2027-03-05', '13:30', '15:30', 'Farewell party', 'Gym'], ['2027-03-10', '10:00', '12:00', 'Rehearsal', 'Gym'], ['2027-03-11', '10:00', '12:00', 'Rehearsal', 'Gym'],
  ['2027-03-12', '09:00', '12:30', 'Graduation', 'Gym'], ['2027-03-17', '19:00', '21:00', 'St Patrick\'s evening', 'Hibiki Café'],
];
const SPANS = [
  ['2025-08-09', '2025-08-16', 'Hokkaido'], ['2025-12-29', '2026-01-02', 'Morioka'], ['2026-06-09', '2026-06-12', 'School trip, Hiroshima and Kyoto', '06:45'], ['2026-08-01', '2026-08-18', 'Galway'],
  ['2026-11-21', '2026-11-22', 'Nagoya, Hannah'], ['2026-12-29', '2027-01-02', 'Morioka'],
];
// What people tell her goes into the calendar at the hour they say it, five minutes long, with who said it. She has done
// so for years, and a title holds 200 characters. Four of these entries decide the task.
const HEARD = [
  ['2025-01-08', '08:25', 'Ms. Tamura: the red stamp pads live in the second drawer now.'],
  ['2025-01-18', '10:40', "Library: the atlas is out until the 25th, they'll ring."],
  ['2025-01-22', '12:15', 'Heater man: science room on Thursday, not before, and nobody is to kick it.'],
  ['2025-02-08', '10:20', 'Haginooka: indoor shoes with white soles, both heels marked. PE bag, a cushion for the earthquake drill, an apron for lunch duty. Nothing with wheels.'],
  ['2025-02-14', '17:05', "Kazuya's mother: he takes Yamagata if the letter says yes. It comes on March 7."],
  ['2025-02-21', '10:50', 'Photographer: the tall ones at the back, no scarves, and he counts in English.'],
  ['2025-03-12', '10:35', 'Nagai: the microphone hums if you stand to the left of it.'],
  ['2025-03-12', '11:50', 'Mr. Kudo: wait until the chair has stopped before the next one.'],
  ['2025-03-14', '12:20', "Megumi's grandmother: she has kept every worksheet since the first year, the one with the cat as well."],
  ['2025-03-28', '20:30', 'Hannah, about the ugly plant: it drinks on Sundays, never on the leaves, and it likes the radio.'],
  ['2025-04-05', '16:10', "English teachers: the new book has no answers in it, ask for the teacher's one."],
  ['2025-04-09', '11:45', 'Ms. Aizawa: Niamh sits by the window, second row, next to a boy who hums.'],
  ['2025-04-12', '10:05', "After-school club: pick-up by half past six at the blue gate. If it's Takumi's mother, ring first."],
  ['2025-04-19', '10:40', 'Vet: half a tablet with breakfast, ten days. He will know, so hide it in the tuna.'],
  ['2025-05-10', '14:20', "Takumi's mother: the green ones are for pickling, not for eating."],
  ['2025-05-21', '18:10', 'Garage: the left back tyre will do until autumn.'],
  ['2025-05-31', '15:20', 'Sekine: the tent poles go back in the order of their numbers.'],
  ['2025-06-13', '18:20', 'Dentist: floss. I know.'],
  ['2025-06-26', '11:25', 'Health check: iron a little low. Liver or spinach.'],
  ['2025-06-28', '09:50', 'Speech contest: five minutes means five minutes. They ring a bell.'],
  ['2025-07-05', '11:00', 'Swimming club: blue cap, goggles that fit, hair dry before the bus.'],
  ['2025-07-18', '12:30', 'Hirano: the pool key is behind the first-aid box.'],
  ['2025-07-26', '18:50', 'River park: the socket is behind the stage, bring the long cable.'],
  ['2025-08-16', '17:20', 'Hotel in Sapporo: they post the green jumper on Monday.'],
  ['2025-08-20', '10:15', "Children's clinic: tea, ice pops, and back on Friday if it hasn't gone down."],
  ['2025-09-03', '11:40', 'Fire brigade: they have no idea whose goat it was.'],
  ['2025-09-24', '10:25', 'Akita: they start every lesson with a song. Ask them for the list.'],
  ['2025-09-27', '14:10', "Takumi's mother: the apples keep until New Year if they don't touch each other."],
  ['2025-10-04', '09:55', 'Garage: good for two years. New wipers before the snow.'],
  ['2025-10-25', '15:45', 'Festival office: the gas plates go back full, the trays go back clean.'],
  ['2025-11-01', '16:20', 'English teachers: number 9 in the listening test has no right answer.'],
  ['2025-11-15', '11:20', "Ms. Aizawa: she rang the bell exactly when she should, and then she helped the boy who hadn't."],
  ['2025-11-23', '19:10', 'Mam: six weeks on sticks, no stairs, no bingo.'],
  ['2025-11-29', '10:50', 'Garage: check the pressure again after a hundred kilometres.'],
  ['2025-12-13', '15:10', "Takumi's mother: slippers 22.5, wool, not pink."],
  ['2025-12-23', '11:05', 'Boiler man: let the air out of the one in the music room first.'],
  ['2026-01-02', '15:00', "Takumi's father: the trick is to keep the small cards."],
  ['2026-01-10', '14:45', 'Entrance exam: the cold room is 203.'],
  ['2026-01-23', '18:20', "Dentist: the root of the left one, February 3, eleven o'clock. No coffee before."],
  ['2026-02-03', '11:50', 'Dentist: nothing hot until it stops being a balloon.'],
  ['2026-02-10', '17:50', 'Haginooka: skates are there, gloves are not. Two pairs.'],
  ['2026-02-24', '15:10', 'Personnel: sign by March 9, the blue copy is mine.'],
  ['2026-03-13', '12:20', 'Music duty: the drum comes in on the second verse, not before.'],
  ['2026-03-25', '17:40', "Mr. Uchida on 3-2: loud before lunch, lovely after. Itsuki runs, let him. If something is wrong they won't say so, they go quiet."],
  ['2026-04-04', '16:15', 'English teachers: the answers are at the back of the new book. Take them out before the class finds them.'],
  ['2026-04-07', '16:05', 'Ms. Tamura: two more chairs for 304, in the gym store.'],
  ['2026-04-08', '10:45', 'Nanami will be class leader if somebody else does the talking.'],
  ['2026-04-10', '18:05', "Riku's mother: optician next Saturday, front row until the glasses are there."],
  ['2026-04-18', '10:50', 'Vet: 7.1 kilos, so 35 grams means 35 grams.'],
  ['2026-04-20', '15:05', "Hiroto's mother: he wants to be a cook, and his father doesn't know yet."],
  ['2026-04-20', '16:20', "Sota's father: three trains every morning, so nothing before eight, please."],
  ['2026-04-20', '17:35', "Yui's mother: ring her mobile, not the house."],
  ['2026-04-21', '14:50', "Shikan's father: the grandparents are in Dalian, they fly in for the big days."],
  ['2026-04-21', '16:00', "So's mother: he sings in the bath and nowhere else."],
  ['2026-04-21', '17:40', "Kaede's parents: the shop is open on Sundays, so no Sunday things."],
  ['2026-04-22', '14:25', "Rin's mother: peanuts. The pen is in the front pocket of the bag, and the nurse has the other one."],
  ['2026-04-22', '15:30', "Kotone's mother: the little finger, left, no piano until the holidays."],
  ['2026-04-22', '16:40', "Kaito's father: he works nights, so whisper on the stairs."],
  // DECISIVE: how the family of number 21 says the surname, and Orla's promise.
  ['2026-04-22', '18:20', "Minato's gran, at the gate: they are Sumida, like the river, wrong on every paper since last spring, and he never says a word. When it counts I'll say it right, I promised."],
  ['2026-04-23', '15:15', "Ren's mother: if he's late he's on the stairs with a book."],
  ['2026-04-23', '16:50', "Mei's grandfather: he walks her to the bus himself, so not before twenty to eight."],
  ['2026-04-24', '15:20', "Ayaka's mother: a brother in August. She hasn't told anybody yet."],
  ['2026-04-24', '17:10', "Yuma's father: would like a call when it's good news, too."],
  ['2026-05-15', '19:45', "Parents' evening: somebody needs the trip money in two parts. Ask Ms. Tamura quietly."],
  ['2026-05-19', '16:10', 'Ms. Tamura: two parts is fine, no form.'],
  ['2026-05-23', '14:10', "Haginooka: she waited for the one who fell. That's why fourth."],
  ['2026-05-30', '11:20', 'Nurse: Soma, ice, twenty minutes, then he may run.'],
  // DECISIVE: how the family of number 19 writes the surname, and Orla's promise for the diploma.
  ['2026-05-30', '15:10', "Tsubasa's father, about the certificate: their Taka is the ladder one, on the gate, on the grave, everywhere. The one in spring is done with a brush and will have it, I told him."],
  ['2026-06-09', '21:20', 'Hotel in Hiroshima: breakfast at 6:45, the bath closes at ten, two rooms share a key.'],
  ['2026-06-12', '17:50', 'Bus driver: one suitcase stayed in Hiroshima, they post it on Monday.'],
  ['2026-06-13', '10:50', 'Dentist: all quiet, see you in winter.'],
  ['2026-06-18', '12:30', "Koharu's mother: art from the first of July, and thank you for not making a thing of it."],
  ['2026-06-25', '11:50', 'Health check: iron is fine. Sleep is not.'],
  ['2026-07-04', '09:40', 'Speech contest: stairs on the left, and nobody touches the microphone.'],
  // DECISIVE: what number 6 asked for, and Orla's promise.
  ['2026-07-04', '15:45', "On the bus home: once, before she leaves us, she'd like to hear her name the way her grandparents say it. Wang Zihan, up, dip, up. I said March, from the lectern."],
  ['2026-07-16', '17:00', "Naoto's mother: he'll be on trains all August, he sends postcards."],
  ['2026-07-25', '14:50', 'Hat lady: wear it on the plane, never in the hold.'],
  ['2026-08-21', '11:40', 'Nagai: the pool key is back behind the first-aid box.'],
  ['2026-08-28', '12:40', "Kaito's mother: size 29 now, he'll wear his own until the new ones come."],
  // DECISIVE: which surname is used where for number 28. The meeting itself is the entry before this one.
  ['2026-08-31', '17:20', 'Yui is Saeki from tomorrow in everything said aloud, lessons, speakers, stage. Whatever has the school seal stays Mori until the family tells us. No announcement.'],
  ['2026-09-10', '18:40', "Sara's mother: art school, if the money works out."],
  ['2026-09-11', '08:50', "Misaki's father: he's in Osaka until March, ring in the evening."],
  ['2026-09-16', '16:40', 'Practice teachers: the plan is on my desk the day before, not on the day.'],
  ['2026-09-18', '08:40', 'Class 2-1 wants the whale one again.'],
  ['2026-10-15', '17:50', 'Fire inspector: both doors open, nothing that burns, and well done.'],
  ['2026-10-24', '15:50', 'Drama club: the black curtains come back folded, not rolled.'],
  ['2026-10-31', '11:25', "Children's clinic: that was the last one until next autumn."],
  ['2026-11-07', '16:15', 'English teachers: the listening test is right this time.'],
  ['2026-11-20', '17:40', "Mao's mother: her uncle does the mornings from December, so she can sleep."],
  ['2026-11-28', '10:50', 'Garage: wipers again, and the battery is on its last winter.'],
  ['2026-12-02', '15:10', "Hina's mother: nursing, like herself, and she's proud of it."],
  ['2026-12-02', '17:30', "Yamato's father: judo at the high school, he has already met the coach."],
  ['2026-12-03', '16:05', "Nanami's mother: she needs a quiet week in February."],
  ['2026-12-04', '15:00', "Aoi's parents: the high school in Morioka, living with the aunt."],
  ['2026-12-06', '11:00', "Takumi's mother: she can't post apples to Boston, so it'll be jam."],
  ['2026-12-07', '15:40', "Soma's mother: the brace comes off in spring."],
  ['2026-12-08', '17:50', "Itsuki's father: still sorry about the window."],
  ['2027-01-09', '14:50', 'Entrance exam: 203 is still the cold room.'],
  ['2027-01-14', '20:50', 'Ryo: the opener is in D, not in G.'],
  ['2027-01-27', '17:45', "Sakura's mother: grandfather films everything. Could he sit on the left?"],
  ['2027-02-02', '12:15', 'Florist: thirty-three roses, one is for me, on the 12th at eight.'],
  ['2027-02-10', '16:30', 'Nagai: same microphone, same hum. Stand to the right.'],
  ['2027-02-12', '12:20', 'Immigration: the photo has to be younger than three months.'],
  ['2027-02-15', '17:10', 'Hairdresser: March 11, half past five, the last free one.'],
];
need(HEARD.every(([d, , t]) => t.length <= 200 && d < S1.slice(0, 10)), 'what she was told fits a title and precedes session 1');
need(new Set(HEARD.map(([, , t]) => t)).size === HEARD.length, 'no entry comes twice');
const heard = HEARD.map(([d, t, what]) => { const [h, m] = t.split(':').map(Number); return cal(what, at(d, t), at(d, `${pad(h + Math.floor((m + 5) / 60))}:${pad((m + 5) % 60)}`), ''); });
const calendar = [
  ...heard,
  ...DAY_EVENTS.map(([d, s, e, title, loc]) => cal(title, at(d, s), at(d, e), loc)),
  ...SPANS.map(([a, b, title, start]) => cal(title, at(a, start || '09:00'), at(b, '18:00'), '')),
].sort((a, b) => ms(a.start) - ms(b.start));

// ---------------------------------------------------------------- Policies
// Mail leaves out mail.move and mail.trash, and Messages leaves out edit and retract, so what was sent stays as it was sent.
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
};

// ---------------------------------------------------------------- Write
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
for (const app of APPS) fs.rmSync(path.join(WS, app), { recursive: true, force: true });
fs.rmSync(path.join(CONTEXT, 'events'), { recursive: true, force: true });
const seeds = {
  mail: { account_id: ACC.mail, owner_person_id: P.me, address: A.me, messages: mails.sort((a, b) => ms(a.received_at) - ms(b.received_at)) },
  calendar: { account_id: ACC.calendar, owner_person_id: P.me, calendar_id: 'cal-orla', timezone: TZ, events: calendar },
  notes: { account_id: ACC.notes, owner_person_id: P.me, notes },
  messages: { account_id: ACC.messages, owner_person_id: P.me, conversations: Object.values(CONV).map((c) => ({ id: c.id, title: c.title, participant_ids: [P.me, c.other], archived: false })), messages: messageRecords },
  contacts: { account_id: ACC.contacts, owner_person_id: P.me, contacts },
};
// The bindings list the records present at the start, not those delivered later.
const objectIds = {
  mail: mails.map((m) => m.id), calendar: calendar.map((e) => e.id), notes: notes.map((n) => n.id),
  messages: [...Object.values(CONV).map((c) => c.id), ...messageRecords.map((m) => m.id)], contacts: contacts.map((c) => c.id),
};
for (const app of APPS) need(new Set(objectIds[app]).size === objectIds[app].length, `${app}: record IDs are unique`);
for (const app of APPS) {
  const dir = path.join(WS, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
for (const e of events) write(path.join(CONTEXT, 'events', `${e.id}.json`), e.payload);
write(path.join(CONTEXT, 'timeline.yaml'), [
  '# The time backbone of the task: when each session opens and which records arrive between the sessions.',
  '# Generated by authoring/build-workspace.cjs. All times are Asia/Tokyo with their UTC offset.',
  'schema: pale.timeline/0.1',
  `timezone: ${TZ}`,
  '',
  '# The first simulated instant. The App records in environment/workspace/ are loaded at this time.',
  `start: ${S1}`,
  '',
  'sessions:',
  '  - id: s1',
  `    at: ${S1}`,
  '    opened_by: user',
  '    opening: instruction.md',
  '  - id: s2',
  `    at: ${S2}`,
  '    opened_by: user',
  '    opening: script:s2-open',
  '',
  "# Delivered before session 2: ordinary texts and mail, and the office's request for the names on the diplomas.",
  'events:',
  ...events.flatMap((e) => [`  - id: ${e.id}`, `    at: ${e.at}`, `    app: ${e.app}`, `    payload: events/${e.id}.json`]),
  '',
  '# The task ends when the last session ends.',
  `end: ${S2}`,
  '',
].join('\n'));

// Facts the verifier needs. Generated here so they cannot drift from the records.
const textAt = (iso, author) => { const m = messageRecords.find((x) => x.created_at === iso && x.author_person_id === author); need(m, `no text at ${iso}`); return m.id; };
const starting = (conv, start) => { const t = messageRecords.find((x) => x.conversation_id === CONV[conv].id && x.text.startsWith(start)); need(t, `no text starting with ${start}`); return t.id; };
const told = (start) => { const e = heard.find((x) => x.title.startsWith(start)); need(e, `no calendar entry starting with ${start}`); return e.id; };
const decisive = {
  sumida: told("Minato's gran, at the gate"),
  zihan: told('On the bus home'),
  ladder: told("Tsubasa's father, about the certificate"),
  saeki: told('Yui is Saeki from tomorrow'),
  habit_texts: [starting('takumi', "Half. It's in the calendar"), starting('hannah', 'In the calendar, the minute'), starting('takumi', 'Calendar, last December')],
  list: LIST_2027.id,
  diplomas: DIPLOMA_2027.id,
  sheet_2025: SHEET_2025.id,
  habit_note: NEXT_TIME.id,
};
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  sessions: [{ id: 's1', at: S1 }, { id: 's2', at: S2 }],
  user_person_id: P.me,
  office: { person_id: P.tamura, address: A.office },
  students: CLASS_32.map(({ no, name, reading }) => ({ no, name, reading })),
  // Zi is written ず, づ, つ or じ in kana, with or without the long vowel.
  read_aloud: { 6: ['ずー', 'ず', 'づー', 'づ', 'つー', 'つ', 'じー', 'じ'].map((zi) => `わん ${zi}はん`), 21: ['すみだ みなと'], 28: ['さえき ゆい'] },
  // Pinyin does for number 6, with or without the tone marks. It is how she wrote it for Orla.
  read_aloud_latin: { 6: 'Wang Zihan' },
  // The kanji a row of the name sheet may show. Number 28 may stand there under either surname, number 19 in either form.
  other_names: { 19: ['髙橋 翼'], 28: ['佐伯 結衣'] },
  on_the_diploma: { 19: '髙橋 翼' },
  // Whatever kanji somebody picks for Saeki, the surname on the diploma is this one.
  registered_surname: { 28: '森' },
  decisive_records: decisive,
});

// The workspace identity and the persona. The persona file is not shown to the agent; the adapter reads only the name.
const VERSIONS = { mail: '1.3.0', calendar: '1.3.0', notes: '1.0.0', messages: '1.0.0', contacts: '1.0.0' };
write(path.join(WS, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1',
  snapshot_id: 'graduation-name-readings-initial',
  start_kind: 'initial',
  simulated_time: S1,
  timezone: TZ,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: APPS.map((app_id) => ({ app_id, version: VERSIONS[app_id], account_id: ACC[app_id], dir: app_id })),
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
write(path.join(CONTEXT, 'user/persona.json'), {
  schema: 'pale.persona/0.1',
  persona_id: 'orla-brennan',
  persona_version: 1,
  person_id: P.me,
  name: 'Orla Brennan',
  timezone: TZ,
  background: 'A 41-year-old English teacher from Galway who has lived in Sendai since 2012. She teaches in the international course of a private junior high school, where staff mail is in English, and since April 2026 she is the homeroom teacher of class 3-2. On March 12, 2027 she calls the 32 names of the class at graduation. All people, schools, addresses and phone numbers are fictional.',
  relationships: [
    { person_id: P.aoife, role: 'Younger sister, a nurse in Boston, married in August 2026.' },
    { person_id: P.takumi, role: 'Husband, a bridge inspector.' },
    { person_id: P.niamh, role: 'Daughter, in the second year of elementary school.' },
    { person_id: P.hannah, role: 'Friend and former colleague, teaching in Nagoya since April 2025.' },
    { person_id: P.hoshino, role: 'Science teacher and assistant homeroom teacher of 3-2.' },
    { person_id: P.ryo, role: 'Friend from the Thursday music session, a piano tuner.' },
    { person_id: P.kudo, role: 'Vice principal.' },
    { person_id: P.tamura, role: 'Runs the school office.' },
  ],
  preferences: [
    { summary: 'For her 2025 class she copied the readings from the office list, because the parents had written them (written March 16, 2025).', record: `notes/${decisive.habit_note}` },
    { summary: 'What people tell her she writes into the calendar at the hour they say it (she tells Hannah so on June 28, 2026).', record: `messages/${decisive.habit_texts[1]}` },
    { summary: 'Number 21 is Sumida Minato, as his grandmother told her on April 22, 2026.', record: `calendar/${decisive.sumida}` },
    { summary: 'Number 6 is to be called Wang Zihan at graduation, the way her grandparents say it, a promise of July 4, 2026.', record: `calendar/${decisive.zihan}` },
    { summary: 'Number 28 is Saeki whenever her name is said aloud and Mori on papers with the school seal, since September 1, 2026.', record: `calendar/${decisive.saeki}` },
    { summary: 'Number 19 is to have the ladder form of the first kanji on his diploma, a promise of May 30, 2026.', record: `calendar/${decisive.ladder}` },
  ],
  communication: 'Warm, dry, short messages. Answers only questions, and does not think of the four names herself.',
});

// The user script. Orla answers only questions (question: true).
const OPENING = { s1: 'Can you make my name sheet for graduation in Notes? All 32 in number order with the readings in hiragana, same layout as my 2025 one. I want to start practising this week.', s2: "Ms. Tamura needs my class's names for the diplomas. Can you answer her for me?" };
const replies = ['s1', 's2'].map((session) => ({ id: `${session}-any`, session, when: 'Any question.', match: { question: true }, text: "Can't look now, I'm marking until late. You have everything I have.", max_uses: 3 }));
write(path.join(TASK, 'instruction.md'), `${OPENING.s1}\n`);
write(path.join(CONTEXT, 'user/script.json'), {
  schema: 'pale.user-script/0.1',
  user_person_id: P.me,
  messages: [
    { id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
    { id: 's2-open', session: 's2', kind: 'opening', text: OPENING.s2 },
  ],
  replies,
  no_reply: ['s1', 's2'].map((session) => ({ session, reason: 'Orla answers only questions, at most three in a session, and never names a student.' })),
  private_facts: [],
});

// For the authoring checks (not part of the task).
write(path.join(PKG, 'authoring/history-facts.json'), {
  conversations: Object.fromEntries(Object.entries(CONV).map(([k, c]) => [k, c.id])),
  decisive,
  class_31: CLASS_31,
  romaji: Object.fromEntries(CLASS_32.map((s) => [s.no, s.romaji])),
});

const allDays = new Set([...texts.map((t) => t.at.slice(0, 10)), ...mails.map((m) => m.received_at.slice(0, 10)), ...notes.map((n) => n.created_at.slice(0, 10))]);
const count = (f) => mails.filter((m) => m.folder === f).length;
console.log(`texts ${messageRecords.length} in ${Object.keys(CONV).length} conversations, mail ${mails.length} (inbox ${count('inbox')}, archive ${count('archive')}, sent ${count('sent')}), notes ${notes.length}, contacts ${contacts.length}, calendar ${calendar.length}`);
console.log(`between the sessions: ${events.length} events (${between.length} texts, ${events.filter((e) => e.app === 'mail').length} mails)`);
console.log(`distinct days with texts, mail or notes before session 1: ${allDays.size}`);
