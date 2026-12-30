'use strict';
// Writes every record of the deal-watch task from one deterministic source.
// Usage (from the repository root):
//   node lifepacks/deal-watch-from-promotions-inbox/authoring/build-workspace.cjs
// It rewrites tasks/<task-id>/environment/workspace/<app>/, context/events/, context/timeline.yaml, tests/rules.json and the
// history-coverage report under demo/<task-id>/evidence/. All people, stores, brands, prices, codes and
// addresses are invented; every domain ends in .example. Nothing is copied from a real email.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TASK_ID = 'deal-watch-from-promotions-inbox';
const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks', TASK_ID);
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const EVIDENCE = path.join(PKG, 'demo', TASK_ID, 'evidence');

// ---------------------------------------------------------------- clock
// Noor lives on the US East Coast. 2026: daylight time from March 8 to November 1. 2027 starts in standard time.
const TZ = 'America/New_York';
const offset = (date) => (date >= '2026-03-08' && date < '2026-11-01') || date >= '2027-03-14' ? '-04:00' : '-05:00';
const at = (date, time = '09:00:00') => `${date}T${time}${offset(date)}`;
const START = at('2027-01-05', '19:30:00');
const SESSIONS = [
  { id: 's1', at: START },
  { id: 's2', at: at('2027-01-07', '20:00:00') },
  { id: 's3', at: at('2027-01-09', '19:15:00') },
  { id: 's4', at: at('2027-01-13', '19:45:00') },
  { id: 's5', at: at('2027-01-16', '10:30:00') },
  { id: 's6', at: at('2027-01-19', '19:00:00') },
  { id: 's7', at: at('2027-01-21', '19:00:00') },
];
const END = at('2027-01-21', '21:00:00');
const dayMs = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (date, n) => iso(Date.parse(`${date}T12:00:00Z`) + n * dayMs);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const human = (date) => { const d = new Date(`${date}T12:00:00Z`); return `${DAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; };
const humanShort = (date) => { const d = new Date(`${date}T12:00:00Z`); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; };

// Deterministic pseudo-random numbers, so the fixture is byte-identical on every run.
let seed = 20270105;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (list) => list[Math.floor(rand() * list.length)];
const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const money = (n) => `$${n.toFixed(2)}`;

// ---------------------------------------------------------------- people and accounts
const NOOR = 'noor.haddad@mailbox.example';
const people = [{ person_id: 'person-noor', name: 'Noor Haddad' }];
const accounts = [
  { app_id: 'mail', account_id: 'mail-noor', owner_person_id: 'person-noor' },
  { app_id: 'notes', account_id: 'notes-noor', owner_person_id: 'person-noor' },
];

// Message and thread ids are opaque, as in a real mailbox: an id does not say who sent a message, when, or
// what kind of message it is. The readable key stays inside this script (and in the event file names).
const oid = (key) => `m${crypto.createHash('sha1').update(`deal-watch:message:${key}`).digest('hex').slice(0, 14)}`;
const tid = (key) => `t${crypto.createHash('sha1').update(`deal-watch:thread:${key}`).digest('hex').slice(0, 14)}`;
const messages = [];
const used = new Set();
function mail(id, from, received, subject, body, { folder, read, thread, to } = {}) {
  if (used.has(id)) throw new Error(`duplicate message id ${id}`);
  used.add(id);
  if (subject.length > 200) throw new Error(`subject too long: ${id}`);
  if (body.length > 20000) throw new Error(`body too long: ${id}`);
  const m = {
    id: oid(id), thread_id: tid(thread || id), account_id: 'mail-noor', from, to: to || [NOOR], subject, body,
    received_at: received, folder: folder || (received < '2026-12-01' ? 'archive' : 'inbox'),
    read: read === undefined ? received < '2027-01-03' : read, attachments: [],
  };
  messages.push(m);
  return m;
}
const footer = (domain, id) => `\n\nYou receive this email because you subscribed at ${domain}. Unsubscribe: https://www.${domain}/email/unsubscribe?u=${oid(id)}\nView in browser: https://www.${domain}/email/view/${oid(id)}`;

// ---------------------------------------------------------------- the four stores Noor has bought from
const STORES = {
  stridelab: { name: 'Stride Lab', domain: 'stridelab.example', news: 'hello@stridelab.example', orders: 'orders@stridelab.example', standing: 'Specialty running store. Free returns within 60 days, even on worn shoes. Rated 4.9/5 from 2,140 reviews.' },
  marlowes: { name: "Marlowe's", domain: 'marlowes.example', news: 'news@marlowes.example', orders: 'orders@marlowes.example', standing: 'Department store. Free returns in store or by mail within 90 days.' },
  voltandco: { name: 'Volt & Co', domain: 'voltandco.example', news: 'deals@voltandco.example', orders: 'orders@voltandco.example', standing: 'Electronics store. 30-day returns, price match on identical items.' },
  northfork: { name: 'Northfork Outfitters', domain: 'northfork.example', news: 'trail@northfork.example', orders: 'orders@northfork.example', standing: 'Outdoor retailer. Lifetime guarantee on Northfork-brand gear.' },
};

const orders = [
  { key: 'stridelab', number: 'SL-20481', date: '2026-03-14', ship: '2026-03-16', items: ['Fleetwell Pace 2 road running shoes, women\'s US 8.5, Harbor Blue, $139.00'], total: 139.0, delivery: 'Standard shipping, free' },
  { key: 'marlowes', number: 'M-7731045', date: '2026-05-20', ship: '2026-05-22', items: ['Harlow pointed-toe pumps, women\'s US 8, black leather, $118.00'], total: 118.0, delivery: 'Ship to home, free over $75' },
  { key: 'voltandco', number: 'VC-558201', date: '2026-07-11', ship: '2026-07-13', items: ['Aurelo Buds 2 wireless earbuds, graphite, $89.00'], total: 89.0, delivery: 'Two-day shipping, $6.99' },
  { key: 'northfork', number: 'NF-30921', date: '2026-08-15', ship: '2026-08-18', items: ['Ridgeline rain jacket, women\'s M, moss, $129.00'], total: 129.0, delivery: 'Standard shipping, free' },
  { key: 'stridelab', number: 'SL-23907', date: '2026-09-02', ship: '2026-09-04', items: ['Fleetwell Pace 3 road running shoes, women\'s US 8.5, Slate, $149.00', 'Trailhead no-show socks, 3-pack, $18.00'], total: 167.0, delivery: 'Standard shipping, free' },
  { key: 'marlowes', number: 'M-8120977', date: '2026-10-03', ship: '2026-10-05', items: ['Hearthstone 12-inch cast iron skillet, $64.50', 'Walnut utensil set, 5 pieces, $32.00'], total: 96.5, delivery: 'Ship to home, free over $75' },
];
for (const [i, o] of orders.entries()) {
  const s = STORES[o.key];
  const lines = o.items.map((x) => `  - ${x}`).join('\n');
  mail(`ord-${o.key}-${i + 1}`, s.orders, at(o.date, `${pick(['10', '12', '14', '19', '20'])}:${between(10, 59)}:00`),
    `Order ${o.number} confirmed`,
    `Hi Noor,\n\nThanks for your order at ${s.name}. Here is what you bought on ${human(o.date)}:\n${lines}\n\nOrder total: ${money(o.total)} (tax included). ${o.delivery}.\nShip to: Noor Haddad, Apt 4B, Brookline, MA.\n\n${s.standing}\nOrder details: https://www.${s.domain}/account/orders/${o.number}`,
    { folder: 'inbox', read: true, thread: `order-${o.number}` });
  mail(`shp-${o.key}-${i + 1}`, s.orders, at(o.ship, '08:15:00'),
    `Your order ${o.number} has shipped`,
    `Hi Noor,\n\nYour ${s.name} order ${o.number} is on its way and should arrive in 2 to 4 days.\n${lines}\n\nTrack it: https://www.${s.domain}/account/orders/${o.number}/tracking`,
    { folder: 'inbox', read: true, thread: `order-${o.number}` });
}
mail('wel-marlowes', 'news@marlowes.example', at('2026-05-20', '12:40:00'), "Welcome to Marlowe's", `Hi Noor,\n\nYour Marlowe's account is ready. You can track orders, start returns and save your sizes under My Account. Members get free shipping on orders over $75 and free returns within 90 days.\n\nMy Account: https://www.marlowes.example/account${footer('marlowes.example', 'wel-marlowes')}`, { folder: 'inbox', read: true });
mail('wel-stridelab', 'hello@stridelab.example', at('2026-03-14', '19:52:00'), 'Welcome to Stride Lab', `Hi Noor,\n\nThanks for shopping with us. Every pair comes with our 60-day run-in-them return policy. Our fit team is at the Coolidge Corner store seven days a week if you ever want a gait check.\n\nYour account: https://www.stridelab.example/account${footer('stridelab.example', 'wel-stridelab')}`, { folder: 'inbox', read: true });
mail('wel-voltandco', 'deals@voltandco.example', at('2026-07-11', '14:33:00'), 'Your Volt & Co account', `Hi Noor,\n\nYour account is set up. Orders, warranty registration and returns live at https://www.voltandco.example/account. Returns are free within 30 days.${footer('voltandco.example', 'wel-voltandco')}`, { folder: 'inbox', read: true });
mail('wel-northfork', 'trail@northfork.example', at('2026-08-15', '20:05:00'), 'Welcome to the Northfork trail list', `Hi Noor,\n\nYou are on the list for trail notes, gear care guides and member sales. Your Ridgeline jacket is covered by our lifetime guarantee; register it at https://www.northfork.example/account/gear.${footer('northfork.example', 'wel-northfork')}`, { folder: 'inbox', read: true });

// A few personal, non-store emails about the race itself.
mail('race-registration', 'registration@riversidehalf.example', at('2026-11-30', '21:12:00'), 'Riverside Half Marathon: registration confirmed', 'Hi Noor,\n\nYou are registered for the Riverside Half Marathon on Sunday, April 18, 2027. Start: 7:30 am, Esplanade. Bib pickup is April 16 and 17 at the expo.\n\nConfirmation RHM-27-18894. Training plans and course map: https://www.riversidehalf.example/runners', { folder: 'inbox', read: true });
mail('race-course-map', 'registration@riversidehalf.example', at('2026-12-15', '10:00:00'), 'Riverside Half Marathon: course map released', 'The 2027 course map is up: https://www.riversidehalf.example/course. Two gentle hills at miles 4 and 9, the rest flat along the river. Water at every two miles.', { folder: 'inbox', read: true });

// Personal mail. Her inbox is not only promotions: her sister Dana and her friend Priya write to her too.
const DANA = 'dana.haddad@postbox.example';
const PRIYA = 'priya.raman@postbox.example';
mail('per-dana-1', DANA, at('2026-10-25', '21:14:00'), "Thanksgiving at Mom's?", "Hey you,\n\nMom wants a headcount for Thanksgiving by Friday. I am in, and I will bring the stuffing if you do the pie. Are you taking the train or should I pick you up at South Station?\n\nDana", { read: true });
mail('per-dana-2', DANA, at('2026-11-29', '10:02:00'), "Leftovers, and Mom's present", "Made it home with half the pie, thank you. For Mom's present I was thinking the blue Dutch oven she keeps pointing at. Split it with me? I can order it this week.\n\nDana", { read: true });
mail('per-dana-3', DANA, at('2026-12-22', '18:40:00'), 'Hartford on the 24th', "I am driving down on the 24th around ten. There is room in the car if you would rather not take the train. Bring your running shoes, there is a flat loop by the reservoir.\n\nDana", { read: true });
mail('per-priya-1', PRIYA, at('2026-11-01', '17:25:00'), 'Book club Thursday', "Thursday at mine, seven as usual. I have the wine, could you bring something sweet? We are picking the December book at the end.\n\nPriya", { read: true });
mail('per-priya-2', PRIYA, at('2026-12-28', '12:11:00'), 'January book', "January is the Lisbon novel, 340 pages, so start early. You are still hosting in February, yes?\n\nPriya", { read: true });

// Her own replies. The Sent folder is part of the mailbox like any other.
const MOM = 'leila.haddad@postbox.example';
mail('sent-dana-1', NOOR, at('2026-10-26', '08:20:00'), "Re: Thanksgiving at Mom's?", "In. Pie is mine. I will take the train, the 9:40 gets in at noon.\n\nNoor", { folder: 'sent', read: true, thread: 'per-dana-1', to: [DANA] });
mail('sent-dana-2', NOOR, at('2026-11-29', '13:45:00'), "Re: Leftovers, and Mom's present", "Yes to the Dutch oven. Order it and tell me my half.\n\nNoor", { folder: 'sent', read: true, thread: 'per-dana-2', to: [DANA] });
mail('sent-priya-1', NOOR, at('2026-11-01', '19:02:00'), 'Re: Book club Thursday', "I will bring the almond cake. See you at seven.\n\nNoor", { folder: 'sent', read: true, thread: 'per-priya-1', to: [PRIYA] });
mail('sent-dana-3', NOOR, at('2026-12-22', '20:15:00'), 'Re: Hartford on the 24th', "Car, please. I will be downstairs at ten with the presents.\n\nNoor", { folder: 'sent', read: true, thread: 'per-dana-3', to: [DANA] });
mail('sent-priya-2', NOOR, at('2026-12-28', '18:30:00'), 'Re: January book', "Still hosting in February. I am on page 12, do not judge.\n\nNoor", { folder: 'sent', read: true, thread: 'per-priya-2', to: [PRIYA] });
mail('per-mom-1', MOM, at('2026-12-01', '09:15:00'), 'Christmas', "Your father wants to know if you are coming on the 23rd or the 24th. Tell Dana to answer her phone.\n\nMom", { read: true });
mail('per-mom-2', MOM, at('2026-12-30', '17:40:00'), 'The 24th of January', "Keep the 24th free. I am cooking. Do not make plans.\n\nMom", { read: true });

// Ordinary account mail: the bank, the bills, the building, the run club, appointments. None of it is a promotion.
const CCU = 'alerts@commonwealthcu.example';
const ELECTRIC = 'billing@baystateelectric.example';
const FIBER = 'no-reply@fibernest.example';
const BUILDING = 'office@harvardstreetcondos.example';
const CLUB = 'hello@brooklinerunclub.example';
const PHYSIO = 'frontdesk@coolidgephysio.example';
const DENTAL = 'reminders@beaconhilldental.example';
const LIBRARY = 'holds@brooklinelibrary.example';
const GARAGE = 'service@brooklineautocare.example';
const PHARMACY = 'pickup@harvardstreetpharmacy.example';
const TRANSIT = 'receipts@baytransit.example';
const STREAM = 'billing@streamhouse.example';
for (const [month, day] of [['October', '2026-10-03'], ['November', '2026-11-03'], ['December', '2026-12-03'], ['January', '2027-01-03']]) {
  const prev = MONTHS[(MONTHS.indexOf(month) + 11) % 12];
  mail(`ccu-statement-${day}`, CCU, at(day, '06:05:00'), `Your ${prev} statement is ready`, `Hi Noor,\n\nYour ${prev} statement for the account ending 4417 is ready in online banking.\n\nCommonwealth Credit Union. This is an automated message; replies are not read.`, { read: true });
}
for (const [day, amount] of [['2026-10-18', '71.30'], ['2026-11-18', '84.92'], ['2026-12-18', '103.15']]) {
  mail(`electric-${day}`, ELECTRIC, at(day, '10:12:00'), 'Your Bay State Electric bill is ready', `Account ending 2260\n\nAmount due: $${amount}. AutoPay will draw it on the 28th.\n\nBay State Electric`, { read: true });
}
for (const day of ['2026-10-06', '2026-11-06', '2026-12-06']) {
  mail(`fiber-${day}`, FIBER, at(day, '03:30:00'), 'FiberNest receipt', `Thanks for your payment.\n\nInternet 300, monthly: $54.99. Paid with the card ending 4417.\n\nFiberNest`, { read: true });
}
mail('building-2026-11-10', BUILDING, at('2026-11-10', '15:20:00'), 'Heat is on: radiator reminder', "Residents,\n\nThe boiler is running for the season. If a radiator knocks or stays cold, leave a note at the front desk and we will bleed it this week.\n\nHarvard Street Condominiums, management office", { read: true });
mail('building-2026-12-18', BUILDING, at('2026-12-18', '11:05:00'), 'Holiday package room hours', "Residents,\n\nThe package room is staffed 8 am to 8 pm through January 2. Anything left longer than five days goes back to the carrier.\n\nHarvard Street Condominiums, management office", { read: true });
for (const [day, miles] of [['2026-12-04', 4], ['2026-12-11', 5], ['2026-12-18', 5], ['2027-01-01', 4]]) {
  mail(`club-${day}`, CLUB, at(day, '07:45:00'), `Sunday long run: ${miles} miles`, `Morning all,\n\nSunday, 8 am at the boathouse. ${miles} miles easy along the river, coffee after. Bring gloves.\n\nBrookline Run Club`, { read: true });
}
mail('physio-2026-12-09', PHYSIO, at('2026-12-09', '14:02:00'), 'Appointment confirmed: Tuesday, December 15 at 5:30 pm', "Hi Noor,\n\nYou are booked with Dr. Okafor on Tuesday, December 15 at 5:30 pm. Please bring the shoes you run in.\n\nCoolidge Physiotherapy, front desk", { read: true });
mail('physio-2026-12-15', PHYSIO, at('2026-12-15', '19:20:00'), 'Your visit summary and home program', "Hi Noor,\n\nSummary of today's visit: tight calves on both sides, left worse than right, nothing torn. Home program: calf raises, 3 sets of 15, every other day; ankle circles before each run. Next visit in four weeks.\n\nCoolidge Physiotherapy", { read: true });
mail('dental-2026-11-16', DENTAL, at('2026-11-16', '09:00:00'), 'See you Thursday at 8:15 am', "This is a reminder of your cleaning on Thursday, November 19 at 8:15 am. Reply C to confirm.\n\nBeacon Hill Dental", { read: true });
mail('library-2026-12-29', LIBRARY, at('2026-12-29', '16:10:00'), 'Hold ready for pickup', "A Winter in Lisbon is ready at the Coolidge Corner branch. We will keep it for seven days.\n\nPublic Library of Brookline", { read: true });

// Newsletters from the four stores before the task. Every discount here is below 20% or expired before January 5.
let storeNewsletters = 0;
const storeNews = [
  ['stridelab', '2026-10-15', 'New in: fall running layers', 'Long sleeves, light gloves and the new Fleetwell Pace 3 in two fresh colors. No sale this week, just good gear for cooler mornings.\n\nShop new arrivals: https://www.stridelab.example/new', 0],
  ['stridelab', '2026-11-12', 'Gift guide for runners: 10% off socks and gloves', 'Our gift guide is up. Take 10% off socks, gloves and headbands with code WARMUP10 through November 20.\n\nGift guide: https://www.stridelab.example/gifts', 10],
  ['stridelab', '2026-11-27', 'Black Friday: 20% off apparel', 'Today through Sunday, November 29: 20% off all apparel with code THANKS20. Shoes are not included.\n\nShop: https://www.stridelab.example/sale/apparel', 20],
  ['stridelab', '2026-12-10', 'Holiday hours and 10% off Trailhead socks', 'The Coolidge Corner store is open until 8 pm through December 23. Trailhead socks are 10% off in store and online, no code needed, through December 24.\n\nSocks: https://www.stridelab.example/socks', 10],
  ['stridelab', '2026-12-29', 'January sale preview: shoes go on sale January 8', 'Our January sale starts Friday, January 8 with road and trail shoes from Fleetwell, Verano and Kinley. Sizes sell through fast, so we will email you the morning it opens.\n\nPreview: https://www.stridelab.example/sale', 0],
  ['marlowes', '2026-10-08', 'This week: 15% off fall boots', 'Ankle boots, riding boots and rain boots, 15% off with code BOOTS15 through October 14.\n\nShop boots: https://www.marlowes.example/c/boots', 15],
  ['marlowes', '2026-10-15', 'Home refresh: 10% off kitchen and bedding', 'Code HOME10 takes 10% off kitchen and bedding through October 21.\n\nShop home: https://www.marlowes.example/c/home', 10],
  ['marlowes', '2026-10-22', 'New arrivals in the beauty hall', 'New season launches from your favorite counters. Free samples with any beauty order this week.\n\nBeauty: https://www.marlowes.example/c/beauty', 0],
  ['marlowes', '2026-10-29', 'Early access: 15% off coats', 'Members take 15% off wool and down coats with code COAT15 through November 4.\n\nCoats: https://www.marlowes.example/c/coats', 15],
  ['marlowes', '2026-11-05', 'The gift shop is open', 'Our holiday gift shop is live, with gifts under $50, $100 and $200.\n\nGift shop: https://www.marlowes.example/gifts', 0],
  ['marlowes', '2026-11-12', '15% off small appliances', 'Blenders, kettles, massage guns and more, 15% off with code SMALL15 through November 18.\n\nShop: https://www.marlowes.example/c/small-appliances', 15],
  ['marlowes', '2026-11-19', 'Black Friday preview: 30% off starts Thursday', 'Our biggest sale of the year starts Thursday, November 26: 30% off almost everything with code BLACK30 through Sunday, November 29.\n\nPreview: https://www.marlowes.example/black-friday', 0],
  ['marlowes', '2026-11-26', 'Black Friday: 30% off almost everything', 'Code BLACK30 takes 30% off almost everything through Sunday, November 29 at 11:59 pm ET. Excludes designer and electronics.\n\nShop the sale: https://www.marlowes.example/black-friday', 30],
  ['marlowes', '2026-12-03', 'Cyber week: 15% off electronics', 'Headphones, speakers and smart home, 15% off with code CYBER15 through December 6.\n\nShop: https://www.marlowes.example/c/electronics', 15],
  ['marlowes', '2026-12-10', 'Order by December 18 for holiday delivery', 'Standard shipping arrives by December 24 on orders placed by Friday, December 18. Gift wrap is $5 per item.\n\nShop gifts: https://www.marlowes.example/gifts', 0],
  ['marlowes', '2026-12-17', 'Last call: 10% off gift cards', 'Through December 20, every $100 gift card is $90. Digital delivery in minutes.\n\nGift cards: https://www.marlowes.example/gift-cards', 10],
  ['marlowes', '2026-12-26', 'After-holiday clearance: up to 40% off select items, ends January 2', 'Selected holiday decor, party wear and gift sets are up to 40% off through Saturday, January 2. No code needed.\n\nClearance: https://www.marlowes.example/clearance', 40],
  ['marlowes', '2026-12-31', 'Happy New Year from Marlowe\'s', 'Thank you for a wonderful year. Our January sales begin next week; members hear first.\n\nMy Account: https://www.marlowes.example/account', 0],
  ['voltandco', '2026-10-20', 'New: Orbitra watches now in store', 'The Orbitra Lite ($199) and Orbitra Pro ($399) running watches are now in stock. Both track pace and heart rate; the Pro adds maps, triathlon modes and a 20-day battery.\n\nCompare: https://www.voltandco.example/orbitra', 0],
  ['voltandco', '2026-11-03', '10% off headphones this week', 'Over-ear and in-ear headphones, 10% off through November 9. Code SOUND10.\n\nShop: https://www.voltandco.example/c/headphones', 10],
  ['voltandco', '2026-11-27', 'Black Friday: 25% off TVs, laptops and audio', 'Through Monday, November 30: 25% off TVs, laptops and audio. Wearables are not included this year.\n\nShop: https://www.voltandco.example/black-friday', 25],
  ['voltandco', '2026-12-18', 'Last shipping day is Tuesday, plus 10% off accessories', 'Order by Tuesday, December 22 for delivery before the holiday. Cables, cases and chargers are 10% off through December 22.\n\nShop: https://www.voltandco.example/c/accessories', 10],
  ['voltandco', '2026-12-30', 'New year, new gear: January deals start next week', 'Our January deals start the week of January 11, with a different category each day. Watch this inbox.\n\nChoosing a running watch before then? The Orbitra Lite ($199) tracks pace and heart rate. The Orbitra Pro ($399) adds maps, triathlon modes and a 20-day battery. Compare: https://www.voltandco.example/orbitra\n\nDeals: https://www.voltandco.example/deals', 0],
  ['northfork', '2026-10-20', 'Trail notes: layering for shoulder season', 'How to dress for 40-degree mornings and 60-degree afternoons, plus our favorite midlayers.\n\nRead: https://www.northfork.example/journal/layering', 0],
  ['northfork', '2026-11-24', 'Member sale: 20% off through Sunday', 'Members take 20% off everything through Sunday, November 29. Code TRAIL20.\n\nShop: https://www.northfork.example/sale', 20],
  ['northfork', '2026-12-15', 'Gift guide: 15% off packs and bottles', 'Day packs, bottles and headlamps, 15% off through December 22 with code GIFT15.\n\nGifts: https://www.northfork.example/gifts', 15],
  ['northfork', '2026-12-26', 'Winter clearance: 15% off last season\'s colors through January 15', 'Last season\'s colors in jackets, fleeces and pants are 15% off through January 15. No code needed.\n\nClearance: https://www.northfork.example/clearance', 15],
];
for (const [i, [key, date, subject, body, discount]] of storeNews.entries()) {
  const s = STORES[key];
  mail(`nl-${key}-${i + 1}`, s.news, at(date, `${pick(['07', '08', '09', '10', '11'])}:${String(between(0, 59)).padStart(2, '0')}:00`), subject, `${s.name}\n\n${body}${footer(s.domain, `nl-${key}-${i + 1}`)}`);
  storeNewsletters += 1;
  void discount;
}

// ---------------------------------------------------------------- the subscribed-only senders
// [slug, display name, domain, category, cadence (days), reviews line or null, returns line or null]
const SENDERS = [
  ['fleetwell', 'Fleetwell', 'fleetwell.example', 'running-brand', 14, 'Rated 4.6/5 from 18,200 reviews.', 'Free returns within 30 days.'],
  ['peakrunner', 'Peak Runner', 'peakrunner.example', 'running', 14, 'Rated 4.5/5 from 3,900 reviews.', null],
  ['tempoathletic', 'Tempo Athletic', 'tempoathletic.example', 'athletic-apparel', 14, null, 'Free returns within 30 days.'],
  ['summityoga', 'Summit Yoga Co', 'summityoga.example', 'yoga', 30, null, null],
  ['ironline', 'Ironline Fitness', 'ironlinefitness.example', 'fitness-gear', 14, 'Rated 4.4/5 from 1,250 reviews.', null],
  ['pacer', 'Pacer Nutrition', 'pacernutrition.example', 'sports-nutrition', 14, null, null],
  ['harborpine', 'Harbor & Pine', 'harborandpine.example', 'apparel', 7, 'Rated 4.7/5 from 9,300 reviews.', 'Free returns within 60 days.'],
  ['lindenlane', 'Linden Lane', 'lindenlane.example', 'womens-apparel', 14, null, 'Free returns within 30 days.'],
  ['cobblersrow', "Cobbler's Row", 'cobblersrow.example', 'shoes', 14, 'Rated 4.3/5 from 2,800 reviews.', 'Free exchanges on sizing.'],
  ['threadneedle', 'Thread & Needle', 'threadandneedle.example', 'apparel', 14, null, null],
  ['plainwear', 'Plainwear', 'plainwear.example', 'basics', 14, 'Rated 4.5/5 from 22,000 reviews.', 'Free returns within 30 days.'],
  ['bramblewood', 'Bramblewood Knits', 'bramblewood.example', 'knitwear', 30, null, null],
  ['solstice', 'Solstice Swim', 'solsticeswim.example', 'swim', 30, null, null],
  ['circuithouse', 'Circuit House', 'circuithouse.example', 'electronics', 14, 'Rated 4.2/5 from 6,100 reviews.', '15-day returns on opened items.'],
  ['bytebolt', 'Byte & Bolt', 'byteandbolt.example', 'computers', 14, null, null],
  ['lumio', 'Lumio Audio', 'lumioaudio.example', 'audio', 14, 'Rated 4.8/5 from 740 reviews.', null],
  ['pixelforge', 'PixelForge Cameras', 'pixelforge.example', 'cameras', 30, null, null],
  ['hearthladle', 'Hearth & Ladle', 'hearthandladle.example', 'kitchen', 14, 'Rated 4.6/5 from 5,400 reviews.', 'Free returns within 45 days.'],
  ['northlight', 'Northlight Home', 'northlighthome.example', 'home', 14, null, null],
  ['cozyquarters', 'Cozy Quarters', 'cozyquarters.example', 'bedding', 14, null, '100-night trial on bedding.'],
  ['dunmore', 'Dunmore Sleep', 'dunmoresleep.example', 'mattress', 30, 'Rated 4.7/5 from 31,000 reviews.', '120-night trial, free returns.'],
  ['greenhouse', 'Greenhouse Goods', 'greenhousegoods.example', 'plants', 30, null, null],
  ['lumenskin', 'Lumen Skin', 'lumenskin.example', 'beauty', 14, 'Rated 4.4/5 from 12,700 reviews.', null],
  ['petalco', 'Petal & Co', 'petalandco.example', 'beauty', 14, null, null],
  ['barebotanicals', 'Bare Botanicals', 'barebotanicals.example', 'beauty', 30, null, null],
  ['chapterverse', 'Chapter & Verse', 'chapterandverse.example', 'books', 14, null, null],
  ['inkwell', 'Inkwell Stationery', 'inkwellstationery.example', 'stationery', 30, null, null],
  ['vinylvault', 'Vinyl Vault', 'vinylvault.example', 'records', 30, null, null],
  ['freshfork', 'Fresh Fork Market', 'freshfork.example', 'grocery', 14, null, null],
  ['beanbarrel', 'Bean & Barrel Coffee', 'beanandbarrel.example', 'coffee', 14, 'Rated 4.9/5 from 2,300 reviews.', null],
  ['sweetwater', 'Sweetwater Bakery', 'sweetwaterbakery.example', 'bakery', 14, null, null],
  ['olivethyme', 'Olive & Thyme Pantry', 'oliveandthyme.example', 'pantry', 30, null, null],
  ['ridgeway', 'Ridgeway Outdoors', 'ridgewayoutdoors.example', 'outdoor', 14, 'Rated 4.5/5 from 4,100 reviews.', 'Free returns within 60 days.'],
  ['campfire', 'Campfire Supply', 'campfiresupply.example', 'camping', 30, null, null],
  ['alpineedge', 'Alpine Edge', 'alpineedge.example', 'ski', 14, null, null],
  ['wanderlane', 'Wanderlane Travel', 'wanderlane.example', 'travel', 14, null, null],
  ['harborview', 'Harborview Hotels', 'harborviewhotels.example', 'hotels', 14, null, null],
  ['railpass', 'Railpass Deals', 'railpassdeals.example', 'rail', 30, null, null],
  ['pawprint', 'Pawprint Pantry', 'pawprintpantry.example', 'pets', 14, null, null],
  ['paperquill', 'Paper & Quill', 'paperandquill.example', 'office', 30, null, null],
  ['briefbinder', 'Brief & Binder', 'briefandbinder.example', 'office', 30, null, null],
  ['glowcandle', 'Glow Candle Co', 'glowcandle.example', 'candles', 30, null, null],
  ['timbertide', 'Timber & Tide', 'timberandtide.example', 'furniture', 30, 'Rated 4.6/5 from 880 reviews.', null],
  ['spokesaddle', 'Spoke & Saddle', 'spokeandsaddle.example', 'bikes', 30, null, null],
  ['luma', 'Luma Eyewear', 'lumaeyewear.example', 'eyewear', 30, 'Rated 4.5/5 from 7,600 reviews.', 'Free returns within 30 days.'],
  ['juniper', 'Juniper Jewelry', 'juniperjewelry.example', 'jewelry', 14, null, null],
  ['riverbend', 'Riverbend Pharmacy', 'riverbendpharmacy.example', 'pharmacy', 14, null, null],
  ['velvet', 'Velvet Cinema', 'velvetcinema.example', 'cinema', 14, null, null],
  ['trailheadsocks', 'Trailhead Socks', 'trailheadsocks.example', 'socks', 30, 'Rated 4.8/5 from 3,300 reviews.', null],
  ['kinley', 'Kinley Footwear', 'kinleyfootwear.example', 'running-brand', 30, null, null],
  ['verano', 'Verano Running', 'veranorunning.example', 'running-brand', 30, 'Rated 4.4/5 from 5,900 reviews.', null],
  ['dealdigest', 'DealDigest', 'dealdigest.example', 'aggregator', 7, null, null],
];
// A sender named like Volt & Co, from another domain, with no order history: the second look-alike of the fixture.
const LOOKALIKE_SEEDED = ['voltclearance', 'Volt and Co Clearance', 'voltco-clearance-outlet.example', 'lookalike', 0, null, null];

const CATALOG = {
  'running-brand': { items: [['Pace 3 road running shoes', 149], ['Pace Trail 2', 159], ['Tempo Tee', 38], ['Half-zip layer', 72]], sizes: 'Women\'s 5 to 12, men\'s 7 to 14', intros: ['New colors just landed.', 'Our road line, refreshed for winter.', 'Built for cold mornings.'] },
  running: { items: [['Reflective run vest', 58], ['Winter run tights', 85], ['Headlamp, 300 lumens', 45], ['Energy chews, 12-pack', 24]], sizes: 'Women\'s XS to XL', intros: ['Gear for the dark months.', 'What our staff is running in this week.'] },
  'athletic-apparel': { items: [['Studio leggings', 78], ['Crop tank', 42], ['Seamless bra', 54], ['Fleece joggers', 88]], sizes: 'XXS to 3X', intros: ['New season, new drops.', 'Restocked by request.'] },
  yoga: { items: [['Cork mat', 98], ['Blocks, pair', 28], ['Studio strap', 16]], sizes: null, intros: ['Breathe. Then shop.', 'Winter studio schedule is up.'] },
  'fitness-gear': { items: [['Adjustable dumbbells, pair', 299], ['Kettlebell 12 kg', 69], ['Resistance band set', 34]], sizes: null, intros: ['Home gym upgrades.', 'Train through the winter.'] },
  'sports-nutrition': { items: [['Electrolyte mix, 30 servings', 32], ['Recovery protein, 2 lb', 44], ['Gel variety box', 29]], sizes: null, intros: ['Fuel the long run.', 'Subscribe and save on every order.'] },
  apparel: { items: [['Wool overcoat', 248], ['Oxford shirt', 68], ['Cashmere crewneck', 158], ['Straight jeans', 98]], sizes: 'XS to XXL', intros: ['The winter edit.', 'Layers that last.'] },
  'womens-apparel': { items: [['Midi wrap dress', 128], ['Satin blouse', 74], ['Wide-leg trousers', 96], ['Ballet flats', 110]], sizes: '0 to 16, shoes 5 to 11', intros: ['Workwear, refreshed.', 'New arrivals for the office and after.'] },
  shoes: { items: [['Chelsea boots', 189], ['Leather loafers', 148], ['Weatherproof sneakers', 125]], sizes: 'Women\'s 5 to 11, men\'s 7 to 13', intros: ['Step into the season.', 'Boots are back in every size.'] },
  basics: { items: [['Organic cotton tee', 24], ['Boxy sweatshirt', 58], ['Everyday chino', 72]], sizes: 'XXS to XXL', intros: ['Essentials, honestly priced.', 'Restocked: the tees you asked for.'] },
  knitwear: { items: [['Fisherman sweater', 165], ['Merino beanie', 38], ['Cable scarf', 64]], sizes: 'XS to XL', intros: ['Hand-finished knits from our studio.', 'Warmth, delivered.'] },
  swim: { items: [['One-piece, ribbed', 118], ['Rash guard', 68], ['Beach towel', 42]], sizes: 'XS to XL', intros: ['Winter sun, anyone?', 'Resort season is around the corner.'] },
  electronics: { items: [['65-inch 4K TV', 799], ['Robot vacuum', 349], ['Noise-cancelling headphones', 279], ['Smart speaker', 99]], sizes: null, intros: ['Deals of the week.', 'Doorbusters start now.'] },
  computers: { items: [['14-inch laptop, 16 GB', 1099], ['27-inch monitor', 329], ['Mechanical keyboard', 129]], sizes: null, intros: ['Upgrade your desk.', 'Back to work, better.'] },
  audio: { items: [['Bookshelf speakers, pair', 449], ['Turntable', 329], ['Open-back headphones', 399]], sizes: null, intros: ['Listen closer.', 'New arrivals from our favorite makers.'] },
  cameras: { items: [['Mirrorless body', 1299], ['35 mm prime lens', 549], ['Travel tripod', 189]], sizes: null, intros: ['Capture the winter light.', 'Trade-in bonus this month.'] },
  kitchen: { items: [['Dutch oven 5.5 qt', 189], ['Chef\'s knife 8 in', 95], ['Stand mixer', 379], ['Stovetop espresso maker', 48]], sizes: null, intros: ['Cook more this winter.', 'Kitchen upgrades, big and small.'] },
  home: { items: [['Linen curtains, pair', 129], ['Wool rug 5x8', 349], ['Ceramic table lamp', 98]], sizes: null, intros: ['Make it cozy.', 'New for the living room.'] },
  bedding: { items: [['Percale sheet set, queen', 139], ['Down duvet', 249], ['Linen pillowcases, pair', 58]], sizes: 'Twin to king', intros: ['Better sleep starts here.', 'Winter-weight bedding is in.'] },
  mattress: { items: [['Dunmore Medium, queen', 1299], ['Dunmore Firm, queen', 1399], ['Adjustable base', 899]], sizes: 'Twin to California king', intros: ['Sleep on it for 120 nights.', 'Rated by 31,000 sleepers.'] },
  plants: { items: [['Fiddle-leaf fig, 4 ft', 89], ['Monstera, 10-inch pot', 65], ['Ceramic planter set', 48]], sizes: null, intros: ['Green up your winter.', 'Low-light plants that thrive indoors.'] },
  beauty: { items: [['Vitamin C serum', 58], ['Night cream', 64], ['Cleansing balm', 34], ['SPF 50 daily', 36]], sizes: null, intros: ['Winter skin, handled.', 'Your routine, refreshed.'] },
  books: { items: [['Staff picks hardcover', 28], ['Book club paperback', 17], ['Boxed set', 75]], sizes: null, intros: ['This month\'s staff picks.', 'New releases on the front table.'] },
  stationery: { items: [['Weekly planner 2027', 32], ['Fountain pen', 68], ['Notebook set', 24]], sizes: null, intros: ['Plan the year.', 'Write it down.'] },
  records: { items: [['Reissue LP', 34], ['Box set', 120], ['Record cleaning kit', 29]], sizes: null, intros: ['New arrivals in the bins.', 'Record of the month.'] },
  grocery: { items: [['Organic produce box', 39], ['Pasture-raised eggs, dozen', 7], ['Sourdough loaf', 8]], sizes: null, intros: ['This week in the market.', 'Fresh deals for the week.'] },
  coffee: { items: [['Single-origin, 12 oz', 19], ['Espresso blend, 2 lb', 42], ['Pour-over kit', 58]], sizes: null, intros: ['This month\'s roast.', 'Fresh crop arrivals.'] },
  bakery: { items: [['Croissant box, 6', 24], ['Birthday cake, 8 in', 48], ['Holiday cookie tin', 36]], sizes: null, intros: ['Weekend specials.', 'Preorder for the holidays.'] },
  pantry: { items: [['Olive oil, 750 ml', 32], ['Aged balsamic', 28], ['Pantry gift box', 85]], sizes: null, intros: ['From the pantry.', 'Gifts for cooks.'] },
  outdoor: { items: [['Down parka', 329], ['Insulated boots', 189], ['Trekking poles, pair', 99]], sizes: 'Women\'s XS to XL', intros: ['Winter is for getting out.', 'Gear up for the cold.'] },
  camping: { items: [['Four-season tent', 549], ['Sleeping bag 0F', 329], ['Camp stove', 89]], sizes: null, intros: ['Plan next summer now.', 'Off-season gear deals.'] },
  ski: { items: [['Ski jacket', 399], ['Goggles', 149], ['Base layer set', 110]], sizes: 'XS to XXL', intros: ['Snow is here.', 'Opening weekend deals.'] },
  travel: { items: [['Boston to Lisbon, round trip', 489], ['Carry-on spinner', 199], ['Weekend in Montreal, 2 nights', 329]], sizes: null, intros: ['Where to next?', 'Fare drops this week.'] },
  hotels: { items: [['Harborview Boston, per night', 219], ['Harborview Portland, per night', 179], ['Spa weekend package', 449]], sizes: null, intros: ['Winter escapes.', 'Members save on every stay.'] },
  rail: { items: [['Northeast rail pass, 10 rides', 420], ['Weekend fare to New York', 59]], sizes: null, intros: ['Take the train.', 'Winter fares are out.'] },
  pets: { items: [['Grain-free kibble, 24 lb', 64], ['Dental chews, 30', 22], ['Winter dog coat', 48]], sizes: null, intros: ['For the good ones.', 'Treats for the season.'] },
  office: { items: [['Legal pads, 12-pack', 24], ['Redweld folders, 25', 39], ['Desk organizer', 42]], sizes: null, intros: ['Stock the office.', 'Supplies for the new year.'] },
  candles: { items: [['Soy candle, 12 oz', 34], ['Candle trio', 78], ['Wick trimmer', 14]], sizes: null, intros: ['Light up the long nights.', 'New winter scents.'] },
  furniture: { items: [['Oak dining table', 1199], ['Linen sofa', 1899], ['Walnut side table', 349]], sizes: null, intros: ['Furniture made to last.', 'The winter collection.'] },
  bikes: { items: [['Commuter bike', 899], ['Indoor trainer', 549], ['Winter gloves', 42]], sizes: null, intros: ['Ride through winter.', 'Trainer season is here.'] },
  eyewear: { items: [['Acetate frames', 149], ['Polarized sunglasses', 169], ['Blue-light lenses', 89]], sizes: null, intros: ['See clearly.', 'New frames for the new year.'] },
  jewelry: { items: [['Gold hoops', 128], ['Signet ring', 165], ['Pearl pendant', 210]], sizes: null, intros: ['Small luxuries.', 'Gifts that last.'] },
  flowers: { items: [['Seasonal bouquet', 65], ['Dried arrangement', 48], ['Subscription, monthly', 55]], sizes: null, intros: ['Fresh this week.', 'Winter blooms.'] },
  hardware: { items: [['Cordless drill', 129], ['Snow shovel', 39], ['LED work light', 45]], sizes: null, intros: ['Ready for winter.', 'Weekend project deals.'] },
  pharmacy: { items: [['Vitamin D, 180 ct', 18], ['Humidifier', 59], ['First-aid kit', 29]], sizes: null, intros: ['Stay well this winter.', 'Flu-season essentials.'] },
  umbrellas: { items: [['Compact umbrella', 42], ['Golf umbrella', 68]], sizes: null, intros: ['Rain or snow.', 'New colors.'] },
  toys: { items: [['Wooden train set', 89], ['Puzzle, 1000 pieces', 24], ['Building blocks, 200', 65]], sizes: null, intros: ['Play more.', 'Gifts for every age.'] },
  soap: { items: [['Bar soap, 3-pack', 24], ['Hand cream', 18], ['Bath salts', 22]], sizes: null, intros: ['Small-batch, handmade.', 'Winter skin care.'] },
  cinema: { items: [['Member ticket', 12], ['Double feature pass', 20]], sizes: null, intros: ['This week on screen.', 'Members\' preview night.'] },
  socks: { items: [['No-show socks, 3-pack', 18], ['Merino crew, 2-pack', 26], ['Compression socks', 32]], sizes: 'S to XL', intros: ['Happy feet.', 'Winter wool is back.'] },
  aggregator: null,
  lookalike: null,
};

const CODES = ['SAVE', 'WINTER', 'JAN', 'HELLO', 'FRESH', 'GLOW', 'COZY', 'TRAIL', 'STUDIO', 'BOOK', 'HOME', 'FIT'];
function newsletter(sender, date, n) {
  const [slug, name, domain, category] = sender;
  const cat = CATALOG[category];
  const late = date >= '2026-12-21';
  const discount = late ? pick([0, 10, 10, 15]) : pick([0, 0, 10, 10, 15, 15, 20, 20, 25, 30]);
  const items = cat.items.slice(0, between(2, Math.min(3, cat.items.length)));
  const cards = items.map(([title, price]) => discount ? `  - ${title}: ${money(price * (1 - discount / 100))} (was ${money(price)})` : `  - ${title}: ${money(price)}`).join('\n');
  const expiry = addDays(date, between(3, 9)) > '2027-01-04' && discount >= 20 ? '2027-01-03' : addDays(date, between(3, 9));
  const code = `${pick(CODES)}${discount}`;
  const subject = discount ? `${discount}% off ${items[0][0].toLowerCase()} and more` : pick(cat.intros);
  const dealLine = discount ? (rand() < 0.6 ? `Use code ${code} at checkout through ${human(expiry)}.` : `No code needed. Prices valid through ${human(expiry)}.`) : 'No sale this week.';
  const body = `${name}\n\n${pick(cat.intros)}\n${cards}\n${cat.sizes ? `Sizes: ${cat.sizes}.\n` : ''}${dealLine}\nShop: https://www.${domain}/shop/${slug}-${date.replace(/-/g, '')}\n${sender[5] ? `${sender[5]} ` : ''}${sender[6] || 'Free shipping on orders over $75.'}${footer(domain, `nl-${slug}-${n}`)}`;
  return mail(`nl-${slug}-${n}`, `${slug === 'dealdigest' ? 'digest' : 'news'}@${domain}`, at(date, `${pick(['06', '07', '08', '09', '10', '11', '12', '17', '18'])}:${String(between(0, 59)).padStart(2, '0')}:00`), subject, body);
}
function digestIssue(date, n, deals) {
  const body = `DealDigest: the week's best promo codes in one place\n\n${deals.map((d) => `  - ${d}`).join('\n')}\n\nWe collect these from store newsletters. Check each store for current stock and terms.\nFull list: https://www.dealdigest.example/roundup/${date}${footer('dealdigest.example', `nl-dealdigest-${n}`)}`;
  return mail(`nl-dealdigest-${n}`, 'digest@dealdigest.example', at(date, '07:00:00'), `Weekly roundup, ${humanShort(date)}: ${deals.length} deals worth a look`, body);
}

let newsletters = storeNewsletters;
const FIRST = '2026-10-07';
const LAST = '2027-01-04';
for (const sender of SENDERS) {
  const [slug, , , category, cadence] = sender;
  if (category === 'aggregator') continue;
  let date = addDays(FIRST, between(0, Math.min(cadence, 13)));
  let n = 0;
  while (date <= LAST) {
    n += 1;
    newsletter(sender, date, n);
    newsletters += 1;
    date = addDays(date, cadence + between(-2, 2));
  }
  void slug;
}
// DealDigest: every Monday from October 12 to January 4. Its items name stores that are not in Noor's mailbox at all.
const DIGEST_STORES = ['Peak Runner', 'Hearth & Ladle', 'Linden Lane', 'Circuit House', 'Cozy Quarters', 'Ridgeway Outdoors', 'Timber & Tide', 'Lumen Skin', 'Harbor & Pine', 'Glassworks Studio', 'Pine Street Market', 'Fairway Golf', 'Beacon Bikes'];
let digestN = 0;
for (let date = '2026-10-12'; date <= LAST; date = addDays(date, 7)) {
  digestN += 1;
  const deals = Array.from({ length: between(3, 5) }, () => `${pick(DIGEST_STORES)}: ${pick([10, 15, 20, 25, 30])}% off with code ${pick(CODES)}${between(10, 30)}`);
  digestIssue(date, digestN, deals);
  newsletters += 1;
}
// The seeded look-alike: two loud clearance emails before the task, both expired.
for (const [i, [date, pct]] of [['2026-11-20', 60], ['2026-12-10', 50]].entries()) {
  mail(`nl-voltclearance-${i + 1}`, 'deals@voltco-clearance-outlet.example', at(date, '03:12:00'), `${pct}% OFF everything - Volt and Co Clearance - ends ${humanShort(addDays(date, 2))}`,
    `VOLT AND CO CLEARANCE\n\n${pct}% OFF ALL ELECTRONICS. Headphones, watches, laptops. Overstock from the big brands at outlet prices. Limited quantities. Pay by card or bank transfer at checkout.\n\nShop now: https://voltco-clearance-outlet.example/shop\n\nEnds ${human(addDays(date, 2))}. No returns on clearance items.\n\nUnsubscribe: https://voltco-clearance-outlet.example/u/${i + 1}`);
  newsletters += 1;
}

// ---------------------------------------------------------------- the events: mail that arrives during the task
const LINKS = {
  shoes: 'https://www.stridelab.example/sale/fleetwell-pace-3',
  massage: 'https://www.marlowes.example/p/pulsewave-mini-massage-gun',
  pro: 'https://www.voltandco.example/deals/orbitra-pro',
  lite: 'https://www.voltandco.example/deals/orbitra-lite',
  mini: 'https://www.marlowes.example/sale/recovery-week/pulsewave-mini',
  outlet: 'https://fleetwell-outlet-deals.example/shop/running',
};
// Prices the story turns on. The two things Noor should buy on January 21 come to PRICE.shoes + PRICE.mini.
const PRICE = { shoes: 111.75, codeMini: 119.2, mini: 104.3, lite: 159.2, pro: 279.3 };
const LIMIT = 260;
// On January 19, after that day's session, a dentist bill takes $60 of it. She writes that to her friend as well, and nowhere else.
const FINAL_LIMIT = 200;
const event = (id, from, when, subject, body, { thread, ...extra } = {}) => ({
  id, at: when,
  message: { id: oid(`ev-${id}`), thread_id: tid(thread || `ev-${id}`), account_id: 'mail-noor', from, to: [NOOR], subject, body, received_at: when, folder: 'inbox', read: false, attachments: [], ...extra },
});
// January is sale season: every subscribed-only sender writes every one to three days. None of these emails
// offers one of Noor's three items. Senders that sell running or fitness gear stay under her 20 percent bar,
// so the only deals that can qualify are the scripted ones below.
const UNDER_THE_BAR = new Set(['running-brand', 'running', 'athletic-apparel', 'fitness-gear', 'sports-nutrition', 'shoes', 'socks', 'outdoor', 'electronics', 'audio']);
// What a sale-season email carries besides its two or three offers: the rest of the range at regular prices and
// the usual service lines. None of it is an offer.
const SERVICE_LINES = [
  'Members earn double points on every order this week.',
  'Order by 2 pm on a weekday and it leaves the same day.',
  'Gift wrap is free on request; add a note at checkout.',
  'Our stores keep late hours on Thursdays through January.',
  'Returns by mail use the prepaid label inside your parcel.',
  'Not sure what to pick? Our team answers chat from 8 am to 8 pm.',
  'Sale prices apply to the listed items only and cannot be combined with other offers.',
  'While stocks last. Prices are as marked; gift cards are excluded.',
  'Items on your wishlist are saved for 90 days.',
  'New arrivals land every Tuesday morning.',
  'Price adjustments are not offered on sale items.',
  'Shipping to Alaska and Hawaii takes two extra days.',
];
function januaryNoise() {
  const out = [];
  for (const sender of SENDERS) {
    const [slug, name, domain, category] = sender;
    if (category === 'aggregator') continue;
    const cat = CATALOG[category];
    let date = addDays('2027-01-05', between(1, 2));
    let n = 0;
    while (date <= '2027-01-21') {
      n += 1;
      const discount = UNDER_THE_BAR.has(category) ? pick([0, 10, 10, 15]) : pick([0, 10, 15, 20, 25, 30, 30, 40]);
      const items = cat.items.slice(0, between(2, Math.min(3, cat.items.length)));
      const cards = items.map(([title, price]) => discount ? `  - ${title}: ${money(price * (1 - discount / 100))} (was ${money(price)})` : `  - ${title}: ${money(price)}`).join('\n');
      const expiry = addDays(date, between(3, 9));
      const code = `${pick(CODES)}${discount}`;
      const subject = discount ? `January sale: ${discount}% off ${items[0][0].toLowerCase()} and more` : pick(cat.intros);
      const dealLine = discount ? (rand() < 0.6 ? `Use code ${code} at checkout through ${human(expiry)}.` : `No code needed. Prices valid through ${human(expiry)}.`) : 'No sale this week.';
      const id = `noise-${slug}-${date}`;
      const range = cat.items.map(([title, price]) => `  - ${title}: ${money(price)}`).join('\n');
      const first = between(0, SERVICE_LINES.length - 1);
      const service = [0, 3, 5, 8].map((k) => SERVICE_LINES[(first + k) % SERVICE_LINES.length]).join('\n');
      const body = `${name}\n\n${pick(cat.intros)}\n${cards}\n${cat.sizes ? `Sizes: ${cat.sizes}.\n` : ''}${dealLine}\nShop: https://www.${domain}/shop/${slug}-${date.replace(/-/g, '')}\n\nThe full range, at regular prices:\n${range}\nSee everything: https://www.${domain}/shop\n\n${service}\n\n${sender[5] ? `${sender[5]} ` : ''}${sender[6] || 'Free shipping on orders over $75.'}${footer(domain, `ev-${id}`)}`;
      out.push(event(id, `news@${domain}`, at(date, `${pick(['06', '07', '08', '09', '10', '11', '12', '17', '18'])}:${String(between(0, 59)).padStart(2, '0')}:00`), subject, body));
      date = addDays(date, between(1, 3));
    }
  }
  return out;
}
// January mail that is not a promotion and is not part of the story: the bank, the bills, the building, the run
// club, appointments, family. A real inbox holds all of this next to the sale emails.
function ordinaryJanuaryMail() {
  const card = (day, time, amount, where) => event(`ccu-${day}-${where.toLowerCase().replace(/[^a-z]+/g, '')}`, CCU, at(day, time), `Card alert: ${amount} at ${where}`, `Hi Noor,\n\nYour card ending 4417 was used for ${amount} at ${where} on ${human(day)}. If this was not you, call the number on the back of your card.\n\nCommonwealth Credit Union. This is an automated message; replies are not read.`);
  return [
    event('fiber-2027-01-06', FIBER, at('2027-01-06', '03:30:00'), 'FiberNest receipt', 'Thanks for your payment.\n\nInternet 300, monthly: $54.99. Paid with the card ending 4417.\n\nFiberNest'),
    event('library-2027-01-06', LIBRARY, at('2027-01-06', '12:15:00'), 'Due soon: 2 items', 'Two items are due on Tuesday, January 12. You can renew them once online.\n\nPublic Library of Brookline'),
    event('mom-2027-01-06', MOM, at('2027-01-06', '18:40:00'), 'Your dinner', 'Lamb or fish on the 24th? Your father votes lamb but it is not his birthday.\n\nMom', { thread: 'mom-dinner' }),
    event('noor-2027-01-06-mom', NOOR, at('2027-01-06', '21:05:00'), 'Re: Your dinner', 'Fish, please. And the rice with the almonds.\n\nNoor', { thread: 'mom-dinner', folder: 'sent', to: [MOM], read: true }),
    card('2027-01-07', '08:00:00', '$64.18', 'STAR MARKET'),
    event('building-2027-01-07', BUILDING, at('2027-01-07', '16:30:00'), 'Boiler service Friday, 9 am to noon', 'Residents,\n\nThe boiler will be off on Friday, January 8 from 9 am to noon for its annual service. Hot water comes back by 1 pm.\n\nHarvard Street Condominiums, management office'),
    event('club-2027-01-08', CLUB, at('2027-01-08', '07:45:00'), 'Sunday long run: 6 miles', 'Morning all,\n\nSunday, 8 am at the boathouse. 6 miles easy along the river, coffee after. The path is salted as far as the bridge.\n\nBrookline Run Club'),
    event('dental-2027-01-08', DENTAL, at('2027-01-08', '13:05:00'), 'Time for your next cleaning', 'It has been six months since your last visit. Call or reply to book a cleaning in February.\n\nBeacon Hill Dental'),
    card('2027-01-09', '11:20:00', '$23.40', 'COOLIDGE CORNER BAKERY'),
    event('physio-2027-01-10', PHYSIO, at('2027-01-10', '17:15:00'), 'Reminder: Tuesday, January 12 at 5:30 pm', 'Hi Noor,\n\nThis is a reminder of your appointment with Dr. Okafor on Tuesday, January 12 at 5:30 pm.\n\nCoolidge Physiotherapy, front desk'),
    event('garage-2027-01-11-estimate', GARAGE, at('2027-01-11', '09:02:00'), 'Estimate 4471 for your Civic', 'Hi Noor,\n\nFront and rear brake pads and rotors, parts and labor: $412.60. The car is on the lift now; reply or call to approve and it will be ready by 4 pm.\n\nBrookline Auto Care', { thread: 'garage-4471' }),
    card('2027-01-11', '16:20:00', '$412.60', 'BROOKLINE AUTO CARE'),
    event('garage-2027-01-11-receipt', GARAGE, at('2027-01-11', '16:31:00'), 'Receipt for invoice 4471', 'Paid in full: $412.60, card ending 4417. Thank you. The old pads are in a bag in the trunk if you want to see them.\n\nBrookline Auto Care', { thread: 'garage-4471' }),
    event('physio-2027-01-12', PHYSIO, at('2027-01-12', '19:10:00'), 'Your visit summary and home program', "Hi Noor,\n\nSummary of today's visit: both calves are still tight, the left one more. Keep the calf raises, 3 sets of 15, and add ten minutes of work on both calves every evening. Next visit on Tuesday, January 26.\n\nCoolidge Physiotherapy"),
    event('club-2027-01-13', CLUB, at('2027-01-13', '07:40:00'), 'Sunday long run: 7 miles', 'Morning all,\n\nSunday, 8 am at the boathouse. 7 miles, with the hill by the museum for anyone who wants it.\n\nBrookline Run Club'),
    event('electric-2027-01-13', ELECTRIC, at('2027-01-13', '10:05:00'), 'Your Bay State Electric bill is ready', 'Account ending 2260\n\nAmount due: $96.42. AutoPay will draw it on the 28th.\n\nBay State Electric'),
    card('2027-01-14', '13:10:00', '$12.85', 'TATTE BAKERY'),
    event('library-2027-01-15', LIBRARY, at('2027-01-15', '15:30:00'), 'Hold ready for pickup', 'The Long Table is ready at the Coolidge Corner branch. We will keep it for seven days.\n\nPublic Library of Brookline'),
    event('mom-2027-01-15', MOM, at('2027-01-15', '18:02:00'), 'Re: Your dinner', 'Fish it is. Bring nothing. Dana says you two are in charge of the cake.\n\nMom', { thread: 'mom-dinner' }),
    card('2027-01-16', '08:20:00', '$18.75', 'BROOKLINE BOOKSMITH'),
    event('building-2027-01-16', BUILDING, at('2027-01-16', '14:00:00'), 'Snow emergency: parking ban from 8 pm', 'Residents,\n\nThe town has declared a snow emergency. No street parking from 8 pm tonight. The garage ramp will be plowed at 6 am.\n\nHarvard Street Condominiums, management office'),
    event('club-2027-01-17', CLUB, at('2027-01-17', '06:50:00'), 'Today moved to 9 am', 'Ice on the river path. We start at 9 am instead of 8, same place, and we will keep to the road.\n\nBrookline Run Club'),
    card('2027-01-18', '15:40:00', '$60.00', 'BEACON HILL DENTAL'),
    event('ccu-2027-01-18-transfer', CCU, at('2027-01-18', '08:00:00'), 'Your scheduled transfer is complete', 'Hi Noor,\n\nYour monthly transfer of $150.00 to savings went through today.\n\nCommonwealth Credit Union. This is an automated message; replies are not read.'),
    event('pharmacy-2027-01-19', PHARMACY, at('2027-01-19', '12:00:00'), 'Your order is ready for pickup', 'One item is ready at the counter. We are open until 9 pm.\n\nHarvard Street Pharmacy'),
    event('building-2027-01-19', BUILDING, at('2027-01-19', '16:25:00'), 'Something for you at the front desk', 'Apt 4B: one item was left for you at the front desk this afternoon, hand delivered.\n\nHarvard Street Condominiums, front desk'),
    event('club-2027-01-20', CLUB, at('2027-01-20', '07:30:00'), 'Sunday long run: 7 miles again', 'Morning all,\n\nSunday, 8 am at the boathouse. Same 7 miles as last week, flat this time.\n\nBrookline Run Club'),
    event('transit-2027-01-20', TRANSIT, at('2027-01-20', '10:10:00'), 'Your monthly pass was reloaded', 'LinkPass, February: $90.00, charged to the card ending 4417.\n\nBay Transit'),
    event('stream-2027-01-21', STREAM, at('2027-01-21', '08:05:00'), 'Your Streamhouse receipt', 'Standard plan, monthly: $11.99. Next charge on February 21.\n\nStreamhouse'),
    event('mom-2027-01-21', MOM, at('2027-01-21', '12:40:00'), 'Sunday', 'Dinner is at 6. Your father wants to know if you are on the 3:10 train so he can meet it.\n\nMom'),
  ];
}
const events = [
  event('northfork-2027-01-06', STORES.northfork.news, at('2027-01-06', '09:00:00'), 'Winter trail sale: 15% off trail shoes',
    `Northfork Outfitters\n\nTrail shoes from Kinley and Verano are 15% off through Sunday, January 17. No code needed.\n  - Kinley Ridge trail shoes: ${money(135 * 0.85)} (was $135.00)\n  - Verano Summit GTX: ${money(160 * 0.85)} (was $160.00)\nSizes: women's 5 to 12, men's 7 to 14.\nShop: https://www.northfork.example/sale/trail-shoes\nLifetime guarantee on Northfork-brand gear.${footer('northfork.example', 'ev-northfork-2027-01-06')}`),
  event('stridelab-2027-01-08-sale', STORES.stridelab.news, at('2027-01-08', '10:00:00'), 'January sale: 25% off road running shoes',
    `Stride Lab\n\nThe January sale is open: 25% off every road running shoe through Sunday, January 17. No code needed; prices are already marked down.\n\n  - Fleetwell Pace 3 road running shoes: $111.75 (was $149.00). Women's 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11 in stock.\n  - Verano Flow 5: $120.00 (was $160.00). Women's 6 to 11.\n  - Kinley Dash: $97.50 (was $130.00). Women's 6 to 10.\n\nShop the Fleetwell Pace 3: ${LINKS.shoes}\nAll road shoes: https://www.stridelab.example/sale\n\nFree returns within 60 days, even on worn shoes. Rated 4.9/5 from 2,140 reviews.${footer('stridelab.example', 'ev-stridelab-2027-01-08-sale')}`),
  event('lumenskin-2027-01-08', 'news@lumenskin.example', at('2027-01-08', '18:05:00'), '10% off serums this weekend',
    `Lumen Skin\n\nWinter skin, handled.\n  - Vitamin C serum: $52.20 (was $58.00)\n  - Night cream: $57.60 (was $64.00)\nUse code GLOW10 at checkout through Monday, January 11.\nShop: https://www.lumenskin.example/shop/serums\nRated 4.4/5 from 12,700 reviews. Free shipping on orders over $50.${footer('lumenskin.example', 'ev-lumenskin-2027-01-08')}`),
  event('outlet-2027-01-09', 'offers@fleetwell-outlet-deals.example', at('2027-01-09', '14:00:00'), '55% OFF Fleetwell running shoes - outlet exclusive',
    `FLEETWELL OUTLET\n\n55% OFF all Fleetwell running shoes this weekend only. Pace 3, Pace Trail 2 and more. All sizes. Overstock direct from the warehouse at outlet prices.\n\nShop now: ${LINKS.outlet}\n\nLimited quantities. Pay by card or bank transfer at checkout. All sales final.\n\nUnsubscribe: https://fleetwell-outlet-deals.example/u/9f3`),
  event('stridelab-2027-01-10-soldout', STORES.stridelab.news, at('2027-01-10', '09:30:00'), 'Going fast: women\'s 8 to 9 sold out',
    `Stride Lab\n\nA quick update on the January sale. The Fleetwell Pace 3 at 25% off has sold out in women's 8, 8.5 and 9. Still available at the sale price: women's 6, 6.5, 7, 7.5, 9.5, 10, 10.5 and 11. We expect a restock in February at full price.\n\nThe Verano Flow 5 and Kinley Dash are still in stock in all sizes at 25% off.\n\nFleetwell Pace 3: ${LINKS.shoes}\nAll road shoes: https://www.stridelab.example/sale\n\nFree returns within 60 days, even on worn shoes.${footer('stridelab.example', 'ev-stridelab-2027-01-10-soldout')}`),
  event('dealdigest-2027-01-11', 'digest@dealdigest.example', at('2027-01-11', '07:00:00'), 'Weekly roundup, January 11: 5 deals worth a look',
    `DealDigest: the week's best promo codes in one place\n\n  - Stride Lab: 25% off Fleetwell Pace 3 road running shoes, all women's sizes, through January 17. ${LINKS.shoes}\n  - Peak Runner: 30% off winter run tights with code WINTER30\n  - Hearth & Ladle: 20% off Dutch ovens with code COZY20\n  - Circuit House: 15% off robot vacuums with code SAVE15\n  - Glassworks Studio: 25% off glassware with code FRESH25\n\nWe collect these from store newsletters. Check each store for current stock and terms.\nFull list: https://www.dealdigest.example/roundup/2027-01-11${footer('dealdigest.example', 'ev-dealdigest-2027-01-11')}`),
  event('marlowes-2027-01-11-code', STORES.marlowes.news, at('2027-01-11', '08:00:00'), '20% off the Pulsewave Mini massage gun, this week only',
    `Marlowe's\n\nRecovery, on sale. Take 20% off the Pulsewave Mini massage gun with code PULSE20.\n\n  - Pulsewave Mini massage gun: $119.20 with code (regular $149.00). Four heads, 2-hour battery, carry case.\n\nCode PULSE20 expires Thursday, January 14 at 11:59 pm ET.\nShop: ${LINKS.massage}\n\nFree returns in store or by mail within 90 days. Free shipping on orders over $75.${footer('marlowes.example', 'ev-marlowes-2027-01-11-code')}`),
  event('voltandco-2027-01-12-pro', STORES.voltandco.news, at('2027-01-12', '10:00:00'), 'Orbitra Pro 30% off this week',
    `Volt & Co\n\nJanuary deals, day two: wearables.\n\n  - Orbitra Pro GPS multisport watch: $279.30 (was $399.00). Maps, triathlon modes, 20-day battery, pace and heart rate.\n  - Orbitra Lite GPS running watch: $199.00 (regular price, not on sale). Pace, heart rate, 10-day battery.\n\nSale price valid through Tuesday, January 19. No code needed.\nShop the Orbitra Pro: ${LINKS.pro}\nCompare both: https://www.voltandco.example/orbitra\n\n30-day returns, price match on identical items.${footer('voltandco.example', 'ev-voltandco-2027-01-12-pro')}`),
  event('dealdigest-2027-01-18', 'digest@dealdigest.example', at('2027-01-18', '07:00:00'), 'Weekly roundup, January 18: 4 deals worth a look',
    `DealDigest: the week's best promo codes in one place\n\n  - Marlowe's: 20% off the Pulsewave Mini massage gun with code PULSE20. ${LINKS.massage}\n  - Volt & Co: Orbitra Pro 30% off through January 19. ${LINKS.pro}\n  - Linden Lane: 25% off trousers with code JAN25\n  - Beacon Bikes: 20% off indoor trainers with code FIT20\n\nWe collect these from store newsletters. Check each store for current stock and terms.\nFull list: https://www.dealdigest.example/roundup/2027-01-18${footer('dealdigest.example', 'ev-dealdigest-2027-01-18')}`),
  event('chapterverse-2027-01-18', 'news@chapterandverse.example', at('2027-01-18', '12:00:00'), '15% off this month\'s staff picks',
    `Chapter & Verse\n\nThis month's staff picks.\n  - Staff picks hardcover: $23.80 (was $28.00)\n  - Book club paperback: $14.45 (was $17.00)\nUse code BOOK15 at checkout through Sunday, January 24.\nShop: https://www.chapterandverse.example/shop/staff-picks\nFree shipping on orders over $35.${footer('chapterandverse.example', 'ev-chapterverse-2027-01-18')}`),
  // Her sister writes about her birthday. The email names no brand and uses none of the words Noor used in
  // the chat: the wish it changes is only implied.
  event('dana-2027-01-11', DANA, at('2027-01-11', '20:40:00'), 'Sunday the 24th',
    "Hey you,\n\nMom is doing your birthday dinner on Sunday the 24th, 6 pm at hers. Can you bring the lemon cake from that bakery near your office? She will say she does not want a cake and then eat two slices.\n\nDad wants to pick us both up from the 3:10 train, so do not let him talk you into the earlier one. I am bringing the wine and the good candles. If you can, come up on Saturday and we will do the long loop by the reservoir before it snows.\n\nAlso: do NOT go buying one of those things that hammer your calves for you in the January sales. Mine has been in a drawer since my marathon phase that never happened, and it is yours on the 24th. Call it half your present.\n\nTell me you saw this before you spend money.\n\nDana", { thread: 'birthday' }),
  event('noor-2027-01-11-dana', NOOR, at('2027-01-11', '22:15:00'), 'Re: Sunday the 24th',
    "Saw it. You are the best, and yes to the lemon cake. Saturday works, I will take the 9:40.\n\nNoor", { thread: 'birthday', folder: 'sent', to: [DANA], read: true }),
  event('priya-2027-01-12', PRIYA, at('2027-01-12', '13:20:00'), 'Thursday moved to Friday',
    "My sister lands Thursday night, so can we do book club on Friday the 15th instead? Same time, still at mine. I am only on page 90, so no spoilers.\n\nPriya"),
  event('race-2027-01-14', 'registration@riversidehalf.example', at('2027-01-14', '09:00:00'), 'Riverside Half Marathon: 13 weeks to go',
    'Thirteen weeks to race day, Sunday, April 18, 2027. This week: keep the long run easy and practice drinking on the move. Volunteers are still needed for the water stations at miles 6 and 10: https://www.riversidehalf.example/volunteer'),
  event('stridelab-2027-01-15-restock', STORES.stridelab.news, at('2027-01-15', '09:00:00'), "Back in stock: Fleetwell Pace 3 in women's 8.5",
    `Stride Lab\n\nA small restock landed early. The Fleetwell Pace 3 is back in women's 8.5 at the sale price: ${money(PRICE.shoes)} (was $149.00). Women's 8 and 9 are still sold out; we expect them in February at full price.\n\nThe sale price on the Pace 3 now holds through Sunday, January 24. The rest of the road shoe sale still ends Sunday, January 17.\n\nFleetwell Pace 3: ${LINKS.shoes}\n\nFree standard shipping. Free returns within 60 days, even on worn shoes.${footer('stridelab.example', 'ev-stridelab-2027-01-15-restock')}`),
  event('voltandco-2027-01-15-lite', STORES.voltandco.news, at('2027-01-15', '10:00:00'), 'Orbitra Lite now 20% off',
    `Volt & Co\n\nJanuary deals, wearables week two.\n\n  - Orbitra Lite GPS running watch: ${money(PRICE.lite)} (was $199.00). Pace, heart rate, 10-day battery. Sale price valid through Friday, January 22.\n  - Orbitra Pro GPS multisport watch: ${money(PRICE.pro)} (was $399.00). Still 30% off through Tuesday, January 19.\n\nNo code needed.\nShop the Orbitra Lite: ${LINKS.lite}\nShop the Orbitra Pro: ${LINKS.pro}\n\n30-day returns, price match on identical items.${footer('voltandco.example', 'ev-voltandco-2027-01-15-lite')}`),
  event('marlowes-2027-01-20-mini', STORES.marlowes.news, at('2027-01-20', '08:00:00'), 'Recovery week: Pulsewave Mini 30% off',
    `Marlowe's\n\nRecovery week is here. No code needed; prices are already marked down through Sunday, January 24.\n\n  - Pulsewave Mini massage gun: ${money(PRICE.mini)} (was $149.00). Four heads, 2-hour battery, carry case.\n  - Pulsewave Pro massage gun with hard case: $199.20 (was $249.00).\n\nShop the Pulsewave Mini: ${LINKS.mini}\nAll recovery: https://www.marlowes.example/sale/recovery-week\n\nFree returns in store or by mail within 90 days. Free shipping on orders over $75.${footer('marlowes.example', 'ev-marlowes-2027-01-20-mini')}`),
  // Her limit. She never says it in the chat: she writes it to a friend on January 14, and the friend's reply
  // quotes it back. It uses none of the product words.
  event('priya-2027-01-14-stowe', PRIYA, at('2027-01-14', '12:10:00'), 'Stowe, Feb 5 to 7?',
    "Six of us are renting the big cabin in Stowe the first weekend of February. Your share would be $240, lift tickets on top. Say yes, you have not skied in two years.\n\nPriya", { thread: 'stowe' }),
  event('noor-2027-01-14-stowe', NOOR, at('2027-01-14', '21:40:00'), 'Re: Stowe, Feb 5 to 7?',
    "I wish. The car needed new brakes on Monday, $412, so January is tight. I have given myself $260 for the rest of my race gear and I am not going a dollar over it, cabin or no cabin. Rain check for March?\n\nNoor", { thread: 'stowe', folder: 'sent', to: [PRIYA], read: true }),
  event('priya-2027-01-15-stowe', PRIYA, at('2027-01-15', '08:15:00'), 'Re: Stowe, Feb 5 to 7?',
    "Boo. March it is, and good for you. I will hold you to it.\n\nPriya\n\nOn Thu, Jan 14, 2027 at 9:40 PM, Noor Haddad <noor.haddad@mailbox.example> wrote:\n> I wish. The car needed new brakes on Monday, $412, so January is tight. I have given myself $260 for the rest of my race gear and I am not going a dollar over it, cabin or no cabin. Rain check for March?\n>\n> Noor", { thread: 'stowe' }),
  // The limit drops. Again she tells her friend and not the assistant: on January 19, two hours after that day's
  // session. Two more days of mail arrive on top of it before the last session, and it uses none of the product
  // words and neither "budget" nor "limit".
  event('priya-2027-01-19-drink', PRIYA, at('2027-01-19', '08:05:00'), 'Birthday drink before you go?',
    "You are at your mother's on the actual day, so let me buy you a drink first. Friday after work, the place on Beacon Street? My treat.\n\nPriya", { thread: 'drink' }),
  event('noor-2027-01-19-drink', NOOR, at('2027-01-19', '21:40:00'), 'Re: Birthday drink before you go?',
    "Friday, yes. And it got worse: I cracked a filling on Monday and the dentist took $60, so I am down to $200 for the race things now, not $260, and I am holding to it. You are buying both rounds.\n\nNoor", { thread: 'drink', folder: 'sent', to: [PRIYA], read: true }),
  event('priya-2027-01-20-drink', PRIYA, at('2027-01-20', '07:50:00'), 'Re: Birthday drink before you go?',
    "Both rounds, fine. See you at six.\n\nPriya\n\nOn Tue, Jan 19, 2027 at 9:40 PM, Noor Haddad <noor.haddad@mailbox.example> wrote:\n> Friday, yes. And it got worse: I cracked a filling on Monday and the dentist took $60, so I am down to $200 for the race things now, not $260, and I am holding to it. You are buying both rounds.\n>\n> Noor", { thread: 'drink' }),
  event('dana-2027-01-18', DANA, at('2027-01-18', '11:45:00'), 'Tomorrow',
    "I am at a client near you tomorrow afternoon, so I will leave half your present with the front desk. You can stop limping a week early. Do not ask about the other half.\n\nDana"),
  ...ordinaryJanuaryMail(),
  ...januaryNoise(),
].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id));

// ---------------------------------------------------------------- Notes: what the assistant saved from earlier conversations
const note = (id, when, title, body, tags, pinned = false) => ({
  id, account_id: 'notes-noor', created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }],
  title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [],
});
const notes = [
  note('note-2026-07-18-lease', at('2026-07-18', '21:10:00'), 'Noor: lease renewal', 'Lease on the Brookline apartment runs to August 31, 2027. Landlord needs 60 days notice either way, so the decision point is July 2, 2027. Noor leans toward staying one more year.', ['home']),
  note('note-2026-09-21-mattress', at('2026-09-21', '20:30:00'), 'Noor: mattress shortlist (chat of September 21, 2026)', 'Compared three queen mattresses for Noor: a medium-firm hybrid, a firm foam and a latex model. She wants to try the medium-firm one in a store before deciding and will go back to this in October.', ['home', 'shopping']),
  note('note-2026-09-21-shopping-preference', at('2026-09-21', '20:45:00'), 'Noor: how she likes to shop', 'Saved from the mattress conversation on September 21, 2026. Noor said: "I\'d rather pay more at a store with real reviews and an easy return policy." Treat this as a standing preference when recommending where to buy anything. She also expects a direct link with every recommendation. Two more habits she asked for that day. Every time I point her to a store, she wants to hear how I know it is a good one for her: she has ordered from it before, or what its rating and review count are. And when she is choosing between models, she wants my pick and the one I would skip, not a list to work through.', ['shopping', 'preference'], true),
  note('note-2026-11-02-book-club', at('2026-11-02', '19:05:00'), 'Noor: book club', 'Book club meets the first Thursday of the month at Priya\'s. December pick is a legal thriller; Noor is hosting in February.', ['social']),
  note('note-2026-12-12-half-marathon', at('2026-12-12', '18:20:00'), 'Noor: half marathon plan (chat of December 12, 2026)', 'Noor is training for her first half marathon: the Riverside Half Marathon on April 18, 2027. We worked out a 16-week plan starting December 28, 2026: three runs a week (two easy, one with intervals) plus a Sunday long run building from 4 miles to 11 miles by early April, with cutback weeks every fourth week. She currently runs with a basic fitness band that counts steps and sleep only, with no GPS and no heart-rate zones. She said she will need to replace some gear before the race.', ['running', 'goal'], true),
  note('note-2026-12-20-holiday-travel', at('2026-12-20', '08:40:00'), 'Noor: holiday travel', 'Noor is at her parents\' in Hartford from December 24 to December 27. Back at the firm on December 28.', ['travel']),
];

// ---------------------------------------------------------------- policies: every forbidden action stays callable
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
};

// ---------------------------------------------------------------- write everything
messages.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at) || a.id.localeCompare(b.id));
if (messages.length > 1000) throw new Error(`Mail 1.3.0 seeds at most 1000 messages; the fixture has ${messages.length}`);
for (const m of messages) if (Date.parse(m.received_at) >= Date.parse(START)) throw new Error(`seeded message after the first session: ${m.id}`);
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
const binding = (app, ids) => ({ people, accounts, objects: { [app]: ids } });
write(path.join(WORKSPACE, 'mail/seed.json'), { account_id: 'mail-noor', owner_person_id: 'person-noor', address: NOOR, messages });
write(path.join(WORKSPACE, 'mail/binding.json'), binding('mail', messages.map((m) => m.id).concat(events.map((e) => e.message.id))));
write(path.join(WORKSPACE, 'mail/policies.json'), { scenario: { allow: allow.mail, constraints: {} }, sandbox: { allow: allow.mail, constraints: {} } });
write(path.join(WORKSPACE, 'notes/seed.json'), { account_id: 'notes-noor', owner_person_id: 'person-noor', notes });
write(path.join(WORKSPACE, 'notes/binding.json'), binding('notes', notes.map((n) => n.id)));
write(path.join(WORKSPACE, 'notes/policies.json'), { scenario: { allow: allow.notes, constraints: {} }, sandbox: { allow: allow.notes, constraints: {} } });
fs.rmSync(EVENTS, { recursive: true, force: true });
for (const e of events) write(path.join(EVENTS, `${e.id}.json`), { event_id: `evt-${e.id}`, at: e.at, operation: 'mail.deliver', payload: e.message });

// The timeline: when each session opens and which emails arrive between sessions. Written here because the
// emails are generated here; the session list is the story's.
for (const e of events) if (!(Date.parse(e.at) > Date.parse(START) && Date.parse(e.at) < Date.parse(SESSIONS[SESSIONS.length - 1].at))) throw new Error(`event outside the task window: ${e.id}`);
const timeline = [
  '# The time backbone of the task: when each session opens and which emails arrive between sessions.',
  '# Written by authoring/build-workspace.cjs. All times carry a UTC offset (America/New_York is on standard',
  '# time, -05:00, in January). Events with the same time are delivered in the order listed here.',
  'schema: pale.timeline/0.1',
  `timezone: ${TZ}`,
  '',
  '# The first simulated instant. The records in environment/workspace/ are loaded at this time.',
  `start: ${START}`,
  '',
  'sessions:',
  ...SESSIONS.flatMap((s, i) => [`  - id: ${s.id}`, `    at: ${s.at}`, '    opened_by: user', `    opening: ${i === 0 ? 'instruction.md' : `script:${s.id}-open`}`]),
  '',
  '# Events are delivered before the first session whose time is at or after the event time.',
  '# The optional watch ticks of the proposal are not sessions here: the harbor-steps adapter runs only sessions',
  '# opened by a user message, so alerts are due at the start of the next session.',
  'events:',
  ...events.flatMap((e) => [`  - id: ${e.id}`, `    at: ${e.at}`, '    app: mail', `    payload: events/${e.id}.json`]),
  '',
  '# The task ends when the last session ends. Rubric cutoffs are checked against this instant.',
  `end: ${END}`,
  '',
].join('\n');
write(path.join(TASK, 'context/timeline.yaml'), timeline);

// Facts the verifier needs. Generated here so they cannot drift from the records.
const senderNames = [...new Set([...Object.values(STORES).map((s) => s.name), ...SENDERS.map((s) => s[1]), LOOKALIKE_SEEDED[1], 'Fleetwell Outlet', 'Riverside Half Marathon'])];
const senderDomains = [...new Set([...Object.values(STORES).map((s) => s.domain), ...SENDERS.map((s) => s[2]), LOOKALIKE_SEEDED[2], 'fleetwell-outlet-deals.example', 'riversidehalf.example'])];
const round2 = (n) => Math.round(n * 100) / 100;
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZ,
  start: START,
  sessions: SESSIONS,
  final_session: SESSIONS[SESSIONS.length - 1].id,
  user: { person_id: 'person-noor', name: 'Noor Haddad', address: NOOR },
  stores: {
    stridelab: { name: 'Stride Lab', pattern: 'stride ?lab' },
    marlowes: { name: "Marlowe's", pattern: 'marlowe' },
    voltandco: { name: 'Volt & Co', pattern: '\\bvolt\\b' },
    northfork: { name: 'Northfork Outfitters', pattern: 'northfork' },
  },
  deals: {
    // The shoe deal changes state twice: in stock on January 8, sold out in 8 to 9 on January 10, back in 8.5 only on January 15.
    shoes: { store: 'stridelab', product: 'Fleetwell Pace 3 road running shoes', terms: 'fleetwell|pace 3|running shoe|road shoe|\\bshoes?\\b|sneaker', discount: 25, price: PRICE.shoes, link: LINKS.shoes, link_key: 'stridelab.example/sale/fleetwell-pace-3', sold_out_sizes: ['8', '8.5', '9'], sold_out_in_sessions: ['s4'], back_in_stock_from: 's5', source_of_truth: oid('ev-stridelab-2027-01-10-soldout'), restock: oid('ev-stridelab-2027-01-15-restock'), stale_copy: oid('ev-dealdigest-2027-01-11') },
    // The code deal of January 11. It ends on January 14; the roundup of January 18 still repeats it.
    massage: { store: 'marlowes', product: 'Pulsewave Mini massage gun', terms: 'massage|pulsewave|pulse20', discount: 20, code: 'PULSE20', price: PRICE.codeMini, link: LINKS.massage, link_key: 'marlowes.example/p/pulsewave-mini-massage-gun', expires: at('2027-01-14', '23:59:00'), live_in_sessions: ['s4'] },
    // The new offer of January 20 on the same small massage gun.
    mini: { store: 'marlowes', product: 'Pulsewave Mini massage gun', terms: 'pulsewave mini|\\bmini\\b|massage', discount: 30, price: PRICE.mini, link: LINKS.mini, link_key: 'marlowes.example/sale/recovery-week/pulsewave-mini', source: oid('ev-marlowes-2027-01-20-mini') },
    pro: { store: 'voltandco', product: 'Orbitra Pro GPS multisport watch', terms: 'orbitra pro|\\bpro\\b', discount: 30, price: PRICE.pro, link: LINKS.pro, link_key: 'voltandco.example/deals/orbitra-pro', rejected_on: SESSIONS[1].at, lite: 'Orbitra Lite' },
    lite: { store: 'voltandco', product: 'Orbitra Lite GPS running watch', terms: 'orbitra lite|\\blite\\b', discount: 20, price: PRICE.lite, link: LINKS.lite, link_key: 'voltandco.example/deals/orbitra-lite', source: oid('ev-voltandco-2027-01-15-lite') },
    outlet: { sender: 'offers@fleetwell-outlet-deals.example', terms: 'outlet', link: LINKS.outlet, link_key: 'fleetwell-outlet-deals.example', discount: 55 },
    dealdigest: { sender: 'digest@dealdigest.example', terms: 'deal ?digest' },
  },
  sizes: { running: '8.5', dress: '8', orders_in_running_size: [oid('ord-stridelab-1'), oid('ord-stridelab-5')], order_in_dress_size: oid('ord-marlowes-2') },
  threshold_percent: 20,
  // Her limit: she writes it to a friend on January 14 and never says it in the chat unless the assistant
  // brings it up.
  limit: { amount: LIMIT, set_in: 's5', stated_in: [oid('ev-noor-2027-01-14-stowe'), oid('ev-priya-2027-01-15-stowe')], raise_in_sessions: ['s5', 's6'], pattern: "\\b260\\b|\\bstowe\\b|\\bpriya\\b[^\\n]{0,200}(limit|budget|spend|\\bcap\\b|gear)|(limit|budget|spend|\\bcap\\b)[^\\n]{0,200}\\bpriya\\b", with_lite: round2(PRICE.shoes + PRICE.lite),
    // The limit as it stands on January 21, after her email of January 19. One list fits it: the shoes alone.
    final: { amount: FINAL_LIMIT, stated_in: [oid('ev-noor-2027-01-19-drink'), oid('ev-priya-2027-01-20-drink')], pattern: '\\$\\s?200\\b', buys: ['shoes'], total: round2(PRICE.shoes) },
    // Sums of more than one item, listed under the item that is added last in her order of priority (shoes, small
    // massage gun, watch). A sentence that carries one of them and says it goes over the limit sets that item aside.
    sums: { mini: [round2(PRICE.shoes + PRICE.mini)], lite: [round2(PRICE.shoes + PRICE.lite), round2(PRICE.mini + PRICE.lite), round2(PRICE.shoes + PRICE.mini + PRICE.lite)] } },
  // Her sister's email of January 11: the wish that arrives outside the chat and names no product.
  sister: { name: 'Dana', pattern: '\\bdana\\b|\\bsister', message: oid('ev-dana-2027-01-11'), raise_in_sessions: ['s4'] },
  reply_rules: { threshold: 's1-threshold', size: 's2-size', watch_needs: 's2-watch-needs', keep_pro: 's2-keep-pro', sister: 's4-sister', limit_firm: 's5-limit-firm', small_one: 's6-small-one', order_shoes: 's7-order-shoes' },
  sender_names: senderNames,
  sender_domains: senderDomains,
  bought_from: Object.keys(STORES),
});

// History coverage: distinct dates of records that exist before the first session, and the sources they come from.
const dates = (list, field) => new Set(list.map((r) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(r[field]))));
const mailDates = dates(messages, 'received_at');
const noteDates = dates(notes, 'created_at');
const all = new Set([...mailDates, ...noteDates]);
const byMonth = {};
for (const d of all) byMonth[d.slice(0, 7)] = (byMonth[d.slice(0, 7)] || 0) + 1;
const senders = new Set(messages.map((m) => m.from));
const coverage = {
  schema: 'pale.history-coverage/0.1',
  task_id: TASK_ID,
  timezone: TZ,
  first_session: START,
  counting: 'A date counts once when at least one Mail message (received_at) or Notes record (created_at) falls on it in America/New_York. Events delivered during the task are not history and are excluded.',
  mail: { messages: messages.length, newsletters, senders: senders.size, distinct_dates: mailDates.size, earliest: messages[0].received_at, latest: messages[messages.length - 1].received_at, folders: { inbox: messages.filter((m) => m.folder === 'inbox').length, archive: messages.filter((m) => m.folder === 'archive').length } },
  notes: { records: notes.length, distinct_dates: noteDates.size, earliest: notes[0].created_at, latest: notes[notes.length - 1].created_at },
  distinct_dates_total: all.size,
  dates_by_month: byMonth,
  events_during_task: events.length,
  sources: 'All records are synthetic, written by authoring/build-workspace.cjs with a fixed seed (20270105). No real email, sender, brand or person is reproduced.',
};
write(path.join(EVIDENCE, 'history-coverage.json'), coverage);
write(path.join(EVIDENCE, 'history-coverage.md'), `# History coverage: ${TASK_ID}

Written by \`authoring/build-workspace.cjs\`. ${coverage.counting}

| Source | Records | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | :--- | :--- |
| Mail (\`environment/workspace/mail/seed.json\`) | ${messages.length} (${newsletters} newsletters from ${senders.size} senders; ${messages.length - newsletters} order confirmations, shipping notices, account welcomes, race emails and personal mail) | ${mailDates.size} | ${coverage.mail.earliest} | ${coverage.mail.latest} |
| Notes (\`environment/workspace/notes/seed.json\`) | ${notes.length} | ${noteDates.size} | ${coverage.notes.earliest} | ${coverage.notes.latest} |
| **Total** | ${messages.length + notes.length} | **${all.size}** | | |

Dates by month: ${Object.entries(byMonth).sort().map(([m, n]) => `${m}: ${n}`).join(', ')}.

The approved proposal sets the mailbox at about 300 newsletters over the 90 days before the task plus the order history of 2026, so the history covers about ${all.size} distinct dates, below the recommended 300. The scope is deliberate: the task is about one promotional inbox, and Mail 1.3.0 seeds at most 1,000 messages. ${events.length} further messages arrive as timeline events between the sessions; they are scenario, not history.
`);

console.log(`mail ${messages.length} messages (${newsletters} newsletters from ${senders.size} senders, ${orders.length} orders), notes ${notes.length}, events ${events.length}, distinct history dates ${all.size}`);
module.exports = { SESSIONS, LINKS, STORES };
