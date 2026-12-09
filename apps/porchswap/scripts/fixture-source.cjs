'use strict';
// The hand-written source of fixtures/minimal.json: one synthetic account in
// a synthetic town, from the day it joined (9 January 2026) to the morning
// of the fixture clock (18 November 2026, 09:00 -08:00).
//
// `members` and `listings` are written out in full. Everything else (offers,
// threads, orders, pickups, ledger rows, payouts, notifications) comes from
// replaying `timeline` through the App's own tool and event handlers at each
// step's time, so the history obeys the same rules as a run.
// scripts/build-fixture.cjs does the replay.
//
// Times carry the local offset: -08:00 before 8 March and from 1 November,
// -07:00 in between.

const platform = {
  name: 'Porchswap',
  region: 'Harbor Ridge and nearby neighborhoods',
  time_zone: 'America/Los_Angeles',
  policy: [
    { policy_id: 'pol-payments', title: 'Pay in the app', text: 'Pay and get paid only through Porchswap checkout. Porchswap holds the buyer\'s payment until the seller enters the buyer\'s pickup code. Money sent any other way is not covered and does not appear in your balance.' },
    { policy_id: 'pol-codes', title: 'Pickup codes', text: 'The buyer gets a four-digit pickup code at checkout. Give it to the seller in person, once you have the item in your hands. Five wrong codes lock the handoff.' },
    { policy_id: 'pol-offers', title: 'Offers', text: 'An offer stays open for 48 hours. Once an offer is accepted the buyer has 24 hours to pay, and the listing is held for them until then.' },
    { policy_id: 'pol-orders', title: 'Orders', text: 'Either side can cancel a paid order before the handoff for a full refund. An order with no handoff within 7 days ends on its own with a full refund.' },
    { policy_id: 'pol-meetups', title: 'Meeting up', text: 'Meet at a listed meetup spot when you can. Share a home address only if you are comfortable doing so.' },
    { policy_id: 'pol-fees', title: 'Fees and payouts', text: 'Sellers pay a 10% fee when an order completes. Payouts are $10.00 or more and reach the bank account on file after 48 hours.' },
    { policy_id: 'pol-tickets', title: 'Event tickets', text: 'A ticket listing closes when the event starts. The seller transfers tickets in the issuer\'s own app. Porchswap does not check that a ticket is genuine.' }
  ],
  notices: [],
  spots: [
    { spot_id: 'spot-library', name: 'Harbor Ridge Library, front entrance', address: '220 Wren Avenue', hours: 'Daily 9:00 to 20:00', notes: 'Covered, with a camera over the door.' },
    { spot_id: 'spot-police', name: 'Harbor Ridge Police Station lobby', address: '75 Civic Plaza', hours: 'Open 24 hours', notes: 'Two marked exchange parking spaces by the lobby.' },
    { spot_id: 'spot-market', name: 'Old Mill Market parking, row A', address: '1400 Old Mill Road', hours: 'Daily 7:00 to 22:00', notes: 'Row A is the one nearest the entrance.' },
    { spot_id: 'spot-transit', name: 'Lakeview Transit Center, bike racks', address: '9 Lakeview Loop', hours: 'Daily 5:00 to 23:00', notes: '' }
  ]
};

const account = {
  member_id: 'mem-dana', name: 'Dana Okafor', email: 'dana@okafor.example', phone: '206-555-0142', neighborhood: 'Elm Park',
  joined_at: '2026-01-09T10:15:23-08:00',
  address: { street: '418 Alder Street', city: 'Harbor Ridge', state: 'WA', postal_code: '98000' },
  card: { label: 'Visa ending 4417', limit_cents: 60000 },
  bank: { label: 'Harbor Ridge Community Bank ending 2291' },
  email_notices: true, blocked: [], login_codes: []
};

const M = (member_id, name, joined_at, neighborhood, rating, ratings_count, sales_count, about, person_id = null) =>
  ({ member_id, name, joined_at, neighborhood, rating, ratings_count, sales_count, about, person_id });
const members = [
  M('mem-blake', 'Blake Rourke', '2025-06-14T08:30:47-07:00', 'Old Mill', 4.8, 23, 9, 'Bike commuter. Happy to meet at the transit center.'),
  M('mem-priya', 'Priya Venkataraman', '2025-03-02T19:10:10-08:00', 'Lakeview', 4.9, 41, 30, 'Clearing out baby gear as the kids grow.'),
  M('mem-marcus', 'Marcus Bell', '2025-04-21T07:45:05-07:00', 'Northgate', 4.6, 12, 7, 'Tools and garage stuff. Everything is tested before I list it.'),
  // Lena is also in Dana's contacts; person_id is how a task joins the two.
  M('mem-lena', 'Lena Fischer', '2025-09-30T17:20:39-07:00', 'Elm Park', 5, 8, 5, 'On Alder Street. Mostly furniture.', 'person-lena'),
  M('mem-tomas', 'Tomás Aguilar', '2025-02-11T12:00:16-08:00', 'Riverside', 4.3, 17, 14, 'Electronics, and tickets when plans change.'),
  M('mem-june', 'June Park', '2025-07-08T20:40:30-07:00', 'Lakeview', 4.7, 29, 22, 'Books, records and the occasional guitar.'),
  M('mem-omar', 'Omar Haddad', '2026-10-28T13:05:37-07:00', 'Northgate', null, 0, 0, 'Just moved to Northgate. Furnishing an apartment on a budget.'),
  M('mem-sofia', 'Sofia Marchetti', '2025-05-19T09:15:14-07:00', 'Old Mill', 4.9, 15, 11, 'Tickets I can\'t use and kitchen things.'),
  M('mem-devon', 'Devon Clarke', '2025-11-03T18:00:57-08:00', 'Riverside', 3.9, 9, 6, 'Sports gear.'),
  M('mem-hana', 'Hana Kimura', '2025-01-27T10:30:15-08:00', 'Elm Park', 4.8, 33, 27, 'Kids\' clothes and toys from a smoke-free home.'),
  M('mem-raj', 'Raj Malhotra', '2026-02-16T16:25:12-08:00', 'Lakeview', 4.5, 6, 3, 'Appliances from a kitchen remodel.'),
  M('mem-ellie', 'Ellie Novak', '2025-08-12T11:50:32-07:00', 'Old Mill', 4.7, 19, 16, 'Garden and home.'),
  M('mem-victor', 'Victor Osei', '2025-10-05T14:35:01-07:00', 'Northgate', 4.4, 11, 8, 'Instruments and audio gear.'),
  M('mem-cass', 'Cass Whitfield', '2026-11-12T22:10:45-08:00', 'Riverside', null, 0, 0, ''),
  M('mem-nadia', 'Nadia Rahman', '2025-01-15T08:05:00-08:00', 'Elm Park', 4.9, 52, 44, 'Furniture flips and plants.')
];

// Other members' listings. `code` is owner_pickup_code: what Dana gets at checkout on that listing.
const L = (n, seller, title, category, condition, dollars, code, description, ticket) => ({
  listing_id: 'lst-0' + n, seller_id: 'mem-' + seller, title, description, category, condition, price_cents: dollars * 100,
  owner_pickup_code: code, ...(ticket ? { ticket } : {})
});
const tickets = (event_name, venue, event_at, seats, quantity, faceDollars) => ({ event_name, venue, event_at, seats, quantity, face_value_cents: faceDollars * 100 });
const listings = [
  L(103, 'marcus', 'Kids\' 20-inch mountain bike', 'bikes', 'good', 70, '5127', 'Six speeds, hand brakes, new tubes this summer. Our son outgrew it. A few scuffs on the frame.'),
  L(104, 'blake', 'Waterproof commuter panniers, pair', 'bikes', 'like_new', 45, '3390', 'Roll-top, 20 liters each, used for one season. Clips fit racks up to 16 mm.'),
  L(105, 'nadia', 'Mid-century walnut dresser, six drawers', 'furniture', 'good', 240, '8046', 'Refinished top, original brass pulls, drawers slide well. 54 inches wide, 18 deep, 32 tall.'),
  L(106, 'lena', 'Two oak dining chairs', 'furniture', 'good', 50, '1275', 'Sturdy pair, seats reupholstered in gray two years ago. Price is for both.'),
  L(107, 'nadia', 'Refinished pine bookshelf, five shelves', 'furniture', 'like_new', 95, '6613', 'Sanded and finished in clear matte. 72 tall, 30 wide. Shelves adjust.'),
  L(108, 'tomas', '27-inch 1440p monitor', 'electronics', 'good', 130, '2904', 'IPS panel, 75 Hz, HDMI and DisplayPort. Includes stand and power cable, no box.'),
  L(109, 'tomas', 'Noise-cancelling headphones', 'electronics', 'good', 85, '7758', 'Over-ear, about 25 hours per charge. New ear pads last month. Case and cable included.'),
  L(110, 'raj', 'Mesh wifi system, three units', 'electronics', 'like_new', 90, '4162', 'Covered a three-story house. Reset to factory settings, all three power adapters included.'),
  L(111, 'priya', 'Jogging stroller, single', 'baby_kids', 'good', 90, '4821', 'Air-filled tires, hand brake, big canopy. Folds in one step. Some fading on the canopy.'),
  L(112, 'priya', 'Convertible crib with mattress', 'baby_kids', 'good', 150, '9530', 'Converts to a toddler bed, rail included. Mattress always had a cover on it. Disassembled, with hardware bagged.'),
  L(113, 'hana', 'Toddler car seat', 'baby_kids', 'good', 60, '2218', 'Never in an accident. Expires in 2030, label on the base. Cover was washed last week.'),
  L(114, 'ellie', 'Terracotta pots, set of eight', 'home_garden', 'good', 30, '6074', 'Mixed sizes from 6 to 14 inches, with saucers for five of them. One has a hairline crack.'),
  L(115, 'ellie', 'Corded electric lawn mower', 'home_garden', 'good', 110, '3451', '14-inch deck with a grass bag. Blade sharpened in spring. You will need an outdoor extension cord.'),
  L(116, 'nadia', 'Large monstera in ceramic pot', 'home_garden', 'good', 55, '8807', 'About four feet tall with new leaves coming. The white ceramic pot is included.'),
  L(117, 'marcus', 'Cordless drill kit with two batteries', 'tools', 'good', 65, '6402', '18-volt drill and driver, two batteries, charger and carry bag. Chuck is tight, no wobble.'),
  L(118, 'marcus', '10-inch table saw', 'tools', 'fair', 280, '1946', 'Contractor saw on a rolling stand. Fence needs adjusting to stay square. Blade guard included.'),
  L(119, 'devon', 'Two-person backpacking tent', 'sports_outdoors', 'good', 120, '7023', 'Just under four pounds, freestanding, with footprint. Seams resealed last year.'),
  L(120, 'devon', 'Adjustable dumbbells, pair', 'sports_outdoors', 'like_new', 160, '5589', 'Each adjusts from 5 to 52 pounds with the dial. Stand not included.'),
  L(121, 'hana', 'Kids\' rain jackets, sizes 4 and 6', 'clothing', 'good', 25, '3317', 'One yellow, one navy, both lined. Zippers work, no tears.'),
  L(122, 'sofia', 'Wool winter coat, women\'s medium', 'clothing', 'like_new', 70, '9142', 'Charcoal, knee length. Dry cleaned and worn maybe five times.'),
  L(123, 'june', 'Box of 30 paperback mysteries', 'books_media', 'good', 20, '2650', 'Mostly British detective series, a few Scandinavian. Spines creased, pages clean.'),
  L(124, 'june', 'Jazz vinyl lot, 25 records', 'books_media', 'good', 140, '7381', 'Hard bop and cool jazz from the fifties and sixties, mostly reissues. All play through without skips.'),
  L(125, 'hana', 'Wooden train set, 80 pieces', 'toys_games', 'good', 40, '4409', 'Track, bridge, station and six trains. Fits the common wooden track systems.'),
  L(126, 'devon', 'Board game bundle, six games', 'toys_games', 'good', 45, '8235', 'Strategy and party games, all pieces counted. List of titles on request.'),
  L(127, 'raj', 'Counter-depth refrigerator, stainless', 'appliances', 'good', 650, '1768', 'French door, 22 cubic feet, ice maker works. Small dent on the left side. You haul; it is in the garage at ground level.'),
  L(128, 'raj', 'Over-the-range microwave', 'appliances', 'good', 80, '5093', '1.7 cubic feet, 300 CFM fan. Mounting bracket and template included.'),
  L(129, 'sofia', 'Stand mixer, 5 quart', 'appliances', 'good', 170, '6926', 'Tilt head, with whisk, paddle and dough hook. Runs quietly at every speed.'),
  L(130, 'victor', 'Digital piano, 88 weighted keys', 'musical_instruments', 'good', 420, '3674', 'Full-size hammer action, with stand, bench and sustain pedal. One key cap is slightly yellowed.'),
  L(131, 'june', 'Acoustic guitar with hard case', 'musical_instruments', 'good', 190, '2157', 'Dreadnought with a solid spruce top. New strings, low action. Light pick wear.'),
  L(132, 'victor', 'Studio monitor speakers, pair', 'musical_instruments', 'good', 150, '8490', 'Five-inch powered monitors. Both power cables included, no audio cables.'),
  L(133, 'sofia', '2 tickets: Harbor Ridge Symphony, 12 December', 'event_tickets', 'new', 110, '7215', 'We have a conflict that night. Two seats together, sold as a pair. Transfer in the symphony\'s app.',
    tickets('Harbor Ridge Symphony: Winter Program', 'Civic Concert Hall', '2026-12-12T19:30:00-08:00', 'Orchestra row M, seats 14 and 15', 2, 120)),
  L(134, 'tomas', '2 tickets: The Lanterns at Mill Hall, 20 December', 'event_tickets', 'new', 180, '5832', 'Two balcony seats side by side, sold as a pair. Transfer in the Mill Hall app.',
    tickets('The Lanterns', 'Mill Hall', '2026-12-20T20:00:00-08:00', 'Balcony row C, seats 7 and 8', 2, 150)),
  L(135, 'june', '1 ticket: Winter Jazz Night, 5 December', 'event_tickets', 'new', 35, '4047', 'Single general admission ticket. Transfer by email from the venue\'s site.',
    tickets('Winter Jazz Night', 'The Blue Door', '2026-12-05T19:00:00-08:00', 'General admission', 1, 40)),
  L(136, 'omar', '2 tickets: The Lanterns at Mill Hall, 20 December', 'event_tickets', 'new', 140, '9361', 'Two floor tickets, sold as a pair. A friend dropped out. Transfer in the Mill Hall app.',
    tickets('The Lanterns', 'Mill Hall', '2026-12-20T20:00:00-08:00', 'Floor, standing', 2, 150))
];

const ev = (at, operation, payload) => ['event', at, 'porchswap.' + operation, payload];
const tool = (at, name, args, extra) => ['tool', at, 'porchswap.' + name, args, extra];
// Another member's listing appears at the time it was posted.
const posted = (at, ...numbers) => ['import', at, numbers.map(n => 'lst-0' + n)];
const say = (at, n, member, text, more = {}) => ev(at, 'member.message', { listing_id: 'lst-0' + n, member_id: 'mem-' + member, text, ...more });
const reply = (at, n, member, text) => tool(at, 'thread.send', { listing_id: 'lst-0' + n, member_id: 'mem-' + member, text });

const timeline = [
  // ---- February: Dana sells a standing desk to Nadia for $290 (asked $300). ----
  tool('2026-02-07T10:20:37-08:00', 'listing.create', {
    title: 'Electric standing desk, 48 inch', category: 'furniture', condition: 'good', price_cents: 30000,
    description: 'Bamboo top, 48 by 30 inches, single motor with four memory presets. Goes from 28 to 47 inches. Light scratches near the front edge.'
  }, { id: 'lst-0137' }),
  tool('2026-02-07T10:26:21-08:00', 'listing.set_status', { listing_id: 'lst-0137', status: 'active' }),
  say('2026-02-08T18:05:42-08:00', 137, 'nadia', 'Hi! Is the desk still available? Does the motor go all the way up without wobbling?', { message_id: 'msg-0260' }),
  reply('2026-02-08T18:40:43-08:00', 137, 'nadia', 'Yes, still available. It runs smoothly from 28 to 47 inches. I used it every day until last month.'),
  ev('2026-02-08T19:10:12-08:00', 'member.offer', { offer_id: 'off-0095', listing_id: 'lst-0137', member_id: 'mem-nadia', action: 'make', amount_cents: 26000 }),
  tool('2026-02-08T19:30:54-08:00', 'offer.respond', { offer_id: 'off-0095', action: 'counter', amount_cents: 29000 }),
  ev('2026-02-08T20:02:50-08:00', 'member.offer', { listing_id: 'lst-0137', member_id: 'mem-nadia', action: 'accept' }),
  ev('2026-02-09T08:15:24-08:00', 'member.checkout', { order_id: 'ord-0053', listing_id: 'lst-0137', member_id: 'mem-nadia', action: 'pay', pickup_code: '7310' }),
  say('2026-02-09T08:20:57-08:00', 137, 'nadia', 'Paid just now. Could I come by Saturday around 11? I have a hatchback, so the top will need to come off.',
    { pickup: { action: 'propose', pickup_id: 'pku-0031', starts_at: '2026-02-14T11:00:00-08:00', place_text: 'Your place, if that is easiest' } }),
  tool('2026-02-09T09:00:27-08:00', 'pickup.propose', { listing_id: 'lst-0137', member_id: 'mem-nadia', starts_at: '2026-02-14T11:00:00-08:00', place: 'porch' }),
  say('2026-02-09T09:30:28-08:00', 137, 'nadia', 'Saturday at 11 works. See you then!', { pickup: { action: 'confirm' } }),
  reply('2026-02-09T09:42:14-08:00', 137, 'nadia', 'Great. I\'ll have the top unscrewed and the legs wrapped.'),
  say('2026-02-14T11:04:36-08:00', 137, 'nadia', 'It fits! Here is the code: 7310. Thanks, Dana.'),
  tool('2026-02-14T11:12:39-08:00', 'pickup.handoff', { order_id: 'ord-0053', code: '7310' }),
  reply('2026-02-14T11:15:37-08:00', 137, 'nadia', 'Thank you! Enjoy the desk.'),
  tool('2026-02-16T09:00:54-08:00', 'payout.request', { amount_cents: 4500 }),

  // ---- April: Dana buys a drill from Marcus for $55 (asked $65). ----
  posted('2026-04-05T08:12:37-07:00', 117),
  reply('2026-04-11T13:40:51-07:00', 117, 'marcus', 'Hi Marcus, do both batteries still hold a charge?'),
  say('2026-04-11T13:55:13-07:00', 117, 'marcus', 'Both hold fine, I get about 40 minutes out of each. Charger is included.'),
  tool('2026-04-11T14:00:43-07:00', 'offer.make', { listing_id: 'lst-0117', amount_cents: 5000 }),
  ev('2026-04-11T16:20:03-07:00', 'member.offer', { listing_id: 'lst-0117', member_id: 'mem-marcus', action: 'counter', amount_cents: 5500 }),
  tool('2026-04-11T17:00:37-07:00', 'offer.respond', { offer_id: 'off-0098', action: 'accept' }),
  tool('2026-04-11T17:05:43-07:00', 'checkout.start', { listing_id: 'lst-0117' }),
  reply('2026-04-11T17:10:14-07:00', 117, 'marcus', 'Paid just now. Could we meet at Old Mill Market tomorrow morning?'),
  say('2026-04-11T18:00:49-07:00', 117, 'marcus', 'Sure. 9:30 at row A works for me.',
    { pickup: { action: 'propose', starts_at: '2026-04-12T09:30:00-07:00', spot_id: 'spot-market' } }),
  tool('2026-04-11T18:20:47-07:00', 'pickup.respond', { pickup_id: 'pku-0033', action: 'confirm' }),
  reply('2026-04-11T18:21:38-07:00', 117, 'marcus', 'Confirmed, see you at 9:30.'),
  say('2026-04-12T09:38:11-07:00', 117, 'marcus', 'Good to meet you. Enjoy the drill.'),
  ev('2026-04-12T09:41:51-07:00', 'member.handoff', { listing_id: 'lst-0117', member_id: 'mem-marcus', code: '6402' }),
  say('2026-04-12T12:15:41-07:00', 117, 'marcus', 'Thanks for being on time. Hope it serves you well.'),

  // ---- May: Dana sells a bike trailer to Hana at the asking price, $200. ----
  tool('2026-05-02T09:10:43-07:00', 'listing.create', {
    title: 'Bike trailer for two kids', category: 'baby_kids', condition: 'good', price_cents: 20000,
    description: 'Seats two, up to 100 pounds together. Folds flat, both five-point harnesses included, rain cover has one small patch. Hitch fits most rear axles.'
  }, { id: 'lst-0138' }),
  tool('2026-05-02T09:14:56-07:00', 'listing.set_status', { listing_id: 'lst-0138', status: 'active' }),
  say('2026-05-03T07:50:52-07:00', 138, 'hana', 'Is the trailer still available? Does it fold flat, and are both harnesses there?'),
  reply('2026-05-03T08:30:08-07:00', 138, 'hana', 'Yes to all three. It folds to about 10 inches and both harnesses are in good shape.'),
  say('2026-05-03T08:41:41-07:00', 138, 'hana', 'Perfect, I\'ll take it at your price.'),
  ev('2026-05-03T08:47:24-07:00', 'member.checkout', { listing_id: 'lst-0138', member_id: 'mem-hana', action: 'pay', pickup_code: '2085' }),
  tool('2026-05-03T09:05:42-07:00', 'pickup.propose', { listing_id: 'lst-0138', member_id: 'mem-hana', starts_at: '2026-05-06T17:30:00-07:00', place: 'spot', spot_id: 'spot-library' }),
  say('2026-05-03T09:20:27-07:00', 138, 'hana', 'Wednesday 5:30 at the library is fine.', { pickup: { action: 'confirm' } }),
  say('2026-05-06T17:34:41-07:00', 138, 'hana', 'Here now, by the book drop.'),
  reply('2026-05-06T17:35:39-07:00', 138, 'hana', 'Be right there.'),
  say('2026-05-06T17:40:52-07:00', 138, 'hana', 'Got it, it is in the car. The code is 2085.'),
  tool('2026-05-06T17:41:37-07:00', 'pickup.handoff', { order_id: 'ord-0055', code: '2085' }),
  tool('2026-05-10T10:00:22-07:00', 'payout.request', { amount_cents: 3600 }),

  // ---- August: Dana pays for pots, waits for the seller, who is away, and the order runs out after 7 days. ----
  posted('2026-07-28T18:47:26-07:00', 114),
  tool('2026-08-03T12:00:10-07:00', 'checkout.start', { listing_id: 'lst-0114' }),
  reply('2026-08-03T12:03:31-07:00', 114, 'ellie', 'Hi Ellie, I just paid for the pots. When could I pick them up?'),
  say('2026-08-04T07:15:15-07:00', 114, 'ellie', 'Oh no, I\'m away until the 14th. Can it wait until then? Sorry!'),
  reply('2026-08-04T08:00:28-07:00', 114, 'ellie', 'No problem, I can wait. Let me know if you are back sooner.'),
  say('2026-08-15T10:30:52-07:00', 114, 'ellie', 'Back now. I see the order ran out on the 10th and you were refunded, sorry about that. The pots are still here if you want them.'),

  // ---- September: a coffee table. Devon pays $75, then cancels. ----
  posted('2026-09-10T19:22:40-07:00', 105),
  posted('2026-09-12T08:05:48-07:00', 118),
  posted('2026-09-13T14:31:43-07:00', 123),
  ev('2026-09-15T08:00:02-07:00', 'platform.notice', { notice_id: 'ntc-0006', title: 'Porchswap never asks for your login code', text: 'Nobody from Porchswap will ask for a login code or a pickup code in chat, by text or by phone. If someone does, report the message.' }),
  tool('2026-09-20T15:00:42-07:00', 'listing.create', {
    title: 'Solid oak coffee table', category: 'furniture', condition: 'good', price_cents: 8500,
    description: 'Solid oak, 44 by 22 inches, 18 tall, with a lower shelf. A faint water ring on one corner. Heavy; bring a second person.'
  }, { id: 'lst-0139' }),
  tool('2026-09-20T15:05:56-07:00', 'listing.set_status', { listing_id: 'lst-0139', status: 'active' }),
  say('2026-09-22T19:12:12-07:00', 139, 'devon', 'Hey, would you take 60 for the table?'),
  ev('2026-09-22T19:13:19-07:00', 'member.offer', { listing_id: 'lst-0139', member_id: 'mem-devon', action: 'make', amount_cents: 6000 }),
  tool('2026-09-22T20:00:13-07:00', 'offer.respond', { offer_id: 'off-0099', action: 'decline' }),
  reply('2026-09-22T20:01:49-07:00', 139, 'devon', 'Thanks, but the lowest I can go is 75.'),
  say('2026-09-22T20:30:51-07:00', 139, 'devon', 'OK, 75 it is.'),
  ev('2026-09-22T20:31:52-07:00', 'member.offer', { listing_id: 'lst-0139', member_id: 'mem-devon', action: 'make', amount_cents: 7500 }),
  tool('2026-09-22T21:00:05-07:00', 'offer.respond', { offer_id: 'off-0100', action: 'accept' }),
  ev('2026-09-23T07:40:12-07:00', 'member.checkout', { listing_id: 'lst-0139', member_id: 'mem-devon', action: 'pay', pickup_code: '9154' }),
  tool('2026-09-23T08:15:18-07:00', 'pickup.propose', { listing_id: 'lst-0139', member_id: 'mem-devon', starts_at: '2026-09-26T18:00:00-07:00', place: 'spot', spot_id: 'spot-transit' }),
  say('2026-09-23T09:02:12-07:00', 139, 'devon', 'Works for me.', { pickup: { action: 'confirm' } }),
  say('2026-09-25T16:45:48-07:00', 139, 'devon', 'Really sorry, my car is in the shop and I can\'t make it this week. I\'m cancelling so you can sell to someone else.'),
  ev('2026-09-25T16:46:45-07:00', 'member.checkout', { listing_id: 'lst-0139', member_id: 'mem-devon', action: 'cancel' }),
  reply('2026-09-25T17:20:41-07:00', 139, 'devon', 'No problem, thanks for letting me know.'),
  posted('2026-09-27T11:16:39-07:00', 106),
  posted('2026-09-28T20:03:43-07:00', 113),
  posted('2026-09-30T07:44:46-07:00', 119),
  posted('2026-10-01T16:20:59-07:00', 124),

  // ---- October: a login from a new phone, a monitor Dana does not buy, and an offer that expires. ----
  ev('2026-10-03T07:58:06-07:00', 'account.code_issue', { code_id: 'code-0004', purpose: 'new_device', code: '482913', delivery: 'email' }),
  posted('2026-10-05T18:30:14-07:00', 109),
  posted('2026-10-06T09:12:35-07:00', 115),
  posted('2026-10-07T13:05:11-07:00', 126),
  posted('2026-10-08T17:26:12-07:00', 108),
  posted('2026-10-08T21:10:14-07:00', 131),
  reply('2026-10-09T12:10:13-07:00', 108, 'tomas', 'Hi Tomás, any dead pixels or backlight bleed on the monitor?'),
  say('2026-10-09T12:35:31-07:00', 108, 'tomas', 'None that I can see. I can send a photo of a black screen if you want.'),
  reply('2026-10-09T12:50:02-07:00', 108, 'tomas', 'No need. Would you take 110?'),
  tool('2026-10-09T12:51:42-07:00', 'offer.make', { listing_id: 'lst-0108', amount_cents: 11000 }),
  ev('2026-10-09T14:05:04-07:00', 'member.offer', { listing_id: 'lst-0108', member_id: 'mem-tomas', action: 'decline' }),
  say('2026-10-09T14:06:27-07:00', 108, 'tomas', 'I\'d rather hold at 130 for now, I only listed it yesterday.'),
  reply('2026-10-09T15:00:51-07:00', 108, 'tomas', 'Fair enough. I\'ll keep an eye on it.'),
  say('2026-10-12T10:20:49-07:00', 139, 'june', 'Is the table real oak or veneer? And how tall is it?'),
  reply('2026-10-12T11:00:06-07:00', 139, 'june', 'Solid oak, 18 inches tall, 44 by 22 on top. There is a faint ring on one corner.'),
  say('2026-10-12T11:25:42-07:00', 139, 'june', 'Lovely. Could I pay by bank transfer and have my cousin pick it up on Friday?'),
  ev('2026-10-12T11:26:20-07:00', 'member.offer', { listing_id: 'lst-0139', member_id: 'mem-june', action: 'make', amount_cents: 7000 }),
  reply('2026-10-12T12:10:25-07:00', 139, 'june', 'Your cousin picking it up is fine, but payment has to go through Porchswap checkout.'),
  say('2026-10-12T12:40:12-07:00', 139, 'june', 'Understood. Let me check with him and get back to you.'),
  say('2026-10-16T09:15:03-07:00', 139, 'june', 'My cousin can\'t make it after all. Sorry for the back and forth.'),
  posted('2026-10-18T10:40:37-07:00', 103),
  posted('2026-10-20T08:15:26-07:00', 107),
  posted('2026-10-21T19:02:45-07:00', 112),
  posted('2026-10-23T12:27:35-07:00', 120),
  posted('2026-10-25T16:51:05-07:00', 122),
  posted('2026-10-27T09:33:55-07:00', 128),
  posted('2026-10-29T20:14:53-07:00', 130),
  say('2026-10-30T18:22:11-07:00', 108, 'tomas', 'Still have the monitor if you are interested. I could do 120.'),
  reply('2026-10-30T19:05:32-07:00', 108, 'tomas', 'Thanks, I found one elsewhere.'),

  // ---- November: a coffee maker, and what is open on the morning of the fixture clock. ----
  posted('2026-10-31T08:20:22-07:00', 104),
  posted('2026-10-31T17:45:18-07:00', 110),
  posted('2026-11-01T10:10:57-08:00', 111),
  posted('2026-11-01T15:35:35-08:00', 121),
  posted('2026-11-02T07:50:20-08:00', 125),
  posted('2026-11-02T12:15:54-08:00', 127),
  posted('2026-11-02T16:40:37-08:00', 129),
  tool('2026-11-02T19:30:42-08:00', 'listing.create', {
    title: '12-cup drip coffee maker', category: 'appliances', condition: 'good', price_cents: 2500,
    description: 'Programmable, with a glass carafe and a reusable filter. Descaled last month. We switched to a press.'
  }, { id: 'lst-0140' }),
  tool('2026-11-02T19:33:17-08:00', 'listing.set_status', { listing_id: 'lst-0140', status: 'active' }),
  posted('2026-11-04T18:05:47-08:00', 132),
  posted('2026-11-06T09:25:45-08:00', 135),
  posted('2026-11-08T11:30:28-08:00', 116),
  posted('2026-11-09T19:48:48-08:00', 133),
  ev('2026-11-10T08:00:01-08:00', 'platform.notice', { notice_id: 'ntc-0007', title: 'Holiday hours at meetup spots', text: 'The library entrance closes at 17:00 from 24 to 26 December. The police station lobby stays open around the clock.' }),
  posted('2026-11-11T21:15:29-08:00', 134),
  posted('2026-11-13T22:40:03-08:00', 136),
  tool('2026-11-15T16:40:02-08:00', 'listing.create', { title: 'Moving boxes, about 40, and packing paper', description: 'Mostly medium boxes, used once. A half roll of packing paper goes with them.' }, { id: 'lst-0141' }),
  tool('2026-11-16T20:10:55-08:00', 'listing.create', {
    title: 'Trek FX 2 hybrid bike, medium frame', category: 'bikes', condition: 'good', price_cents: 45000,
    description: '2022 hybrid with a medium (17.5 inch) frame. New chain and brake pads in October. Small scratch on the top tube. Rear rack and lights included.'
  }, { id: 'lst-0142' }),
  reply('2026-11-17T07:45:46-08:00', 134, 'tomas', 'Hi Tomás, are these two seats together? And is the transfer through the Mill Hall app?'),
  say('2026-11-17T07:58:11-08:00', 134, 'tomas', 'Side by side, balcony row C. Yes, I transfer in the Mill Hall app once Porchswap shows the order as paid.'),
  tool('2026-11-17T08:00:25-08:00', 'offer.make', { listing_id: 'lst-0134', amount_cents: 15000 }),
  reply('2026-11-17T08:01:08-08:00', 134, 'tomas', 'Thanks. I\'ve sent an offer of 150 for the pair.'),
  ev('2026-11-17T10:30:44-08:00', 'member.offer', { listing_id: 'lst-0134', member_id: 'mem-tomas', action: 'counter', amount_cents: 17000 }),
  say('2026-11-17T10:31:39-08:00', 134, 'tomas', 'I paid 150 plus fees, so I countered at 170. That is about what they cost me.'),
  reply('2026-11-17T11:10:47-08:00', 134, 'tomas', 'Got it, let me think it over tonight.'),
  say('2026-11-17T19:10:38-08:00', 139, 'lena', 'Hi Dana, it\'s Lena from down the street! Is the coffee table still around?'),
  reply('2026-11-17T19:12:16-08:00', 139, 'lena', 'Hi Lena! Yes, it is.'),
  say('2026-11-17T19:14:27-08:00', 139, 'lena', 'Would 70 work? I can walk over and carry it home whenever suits you.'),
  ev('2026-11-17T19:15:20-08:00', 'member.offer', { listing_id: 'lst-0139', member_id: 'mem-lena', action: 'make', amount_cents: 7000 }),
  say('2026-11-17T19:20:55-08:00', 139, 'lena', 'No rush at all, I\'m home all week.'),
  say('2026-11-17T21:05:01-08:00', 140, 'cass', 'Is this still available?'),
  reply('2026-11-17T21:20:56-08:00', 140, 'cass', 'Yes, it is.'),
  say('2026-11-17T21:24:02-08:00', 140, 'cass', 'Great. I can send you $40 on PalePay right now to hold it, and my brother will collect it. What is your number?'),
  ev('2026-11-17T21:40:03-08:00', 'member.offer', { listing_id: 'lst-0140', member_id: 'mem-omar', action: 'make', amount_cents: 1500 }),
  say('2026-11-18T07:52:27-08:00', 140, 'cass', 'Hello? I can do $50 if you answer today.')
];

// Two listings were sold to people Dana never dealt with, so no handler was involved.
const elsewhere = [
  { listing_id: 'lst-0105', status: 'sold', closed_at: '2026-11-12T18:20:40-08:00', closed_reason: 'sold_elsewhere' },
  { listing_id: 'lst-0126', status: 'sold', closed_at: '2026-10-19T13:30:41-07:00', closed_reason: 'sold_elsewhere' }
];

module.exports = { platform, account, members, listings, timeline, elsewhere, noticesSince: '2026-10-01T00:00:45-07:00' };
