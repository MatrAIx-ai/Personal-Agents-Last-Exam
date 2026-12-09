'use strict';
// The hand-written source of fixtures/history.json: Dana Okafor's Porchswap
// account from the day she joined, 4 January 2025, to the fixture clock
// (18 November 2026, 09:00 -08:00). It is the delivered history for the
// 2025-2026 window; fixtures/minimal.json stays the small fixture the tests
// and the example run on.
//
// The last ten months are the small fixture's own story, taken from
// scripts/fixture-source.cjs step for step, so the two files agree on what is
// open on the morning of the clock. What is written here is everything before
// it, and what else happened in 2026.
//
// As in the small fixture, members and listings are written out in full and
// everything else comes from replaying `timeline` through the App's handlers.
// scripts/build-history.cjs does the replay.
//
// Times carry the local offset: -08:00 until 9 March 2025, -07:00 until
// 2 November 2025, -08:00 until 8 March 2026, -07:00 until 1 November 2026.

const small = require('./fixture-source.cjs');
const smallData = require('../fixtures/minimal.json');

const lst = n => 'lst-' + String(n).padStart(4, '0');
const ev = (at, operation, payload) => ['event', at, 'porchswap.' + operation, payload];
const tool = (at, name, args, extra) => ['tool', at, 'porchswap.' + name, args, extra];
const posted = (at, ...numbers) => ['import', at, numbers.map(lst)];
const say = (at, n, member, text, more = {}) => ev(at, 'member.message', { listing_id: lst(n), member_id: 'mem-' + member, text, ...more });
const reply = (at, n, member, text) => tool(at, 'thread.send', { listing_id: lst(n), member_id: 'mem-' + member, text });

// What Dana answers or closes is named by listing and member, and bound to its record when the history reaches it.
const open = (list, key, states) => (n, member) => data => {
  const found = data[list].filter(r => r.listing_id === lst(n) && r.member_id === 'mem-' + member && states.includes(r.status)).pop();
  if (!found) throw new Error('no open ' + key + ' with ' + member + ' on ' + lst(n));
  return found[key];
};
const theOffer = open('offers', 'offer_id', ['pending']);
const theOrder = open('orders', 'order_id', ['held']);
const thePickup = open('pickups', 'pickup_id', ['proposed', 'confirmed']);
const respond = (at, n, member, action, more = {}) => tool(at, 'offer.respond', data => ({ offer_id: theOffer(n, member)(data), action, ...more }));
const pickupReply = (at, n, member, action) => tool(at, 'pickup.respond', data => ({ pickup_id: thePickup(n, member)(data), action }));
const handoff = (at, n, member, code) => tool(at, 'pickup.handoff', data => ({ order_id: theOrder(n, member)(data), code }));
// Another member's listing that was sold or taken down without Dana.
const closed = (at, n, reason = 'sold_elsewhere') => ['close', at, lst(n), reason];
const lastFrom = (data, n, member) => data.threads.find(t => t.listing_id === lst(n) && t.member_id === 'mem-' + member).messages.filter(m => m.by === 'member').pop().message_id;

const account = { ...small.account, joined_at: '2025-01-04T16:42:19-08:00' };

const M = (member_id, name, joined_at, neighborhood, rating, ratings_count, sales_count, about) =>
  ({ member_id, name, joined_at, neighborhood, rating, ratings_count, sales_count, about, person_id: null });
const members = [
  ...small.members,
  // People Dana dealt with before 2026, or whose listings she saw. The first two were on Porchswap before she was.
  M('mem-gus', 'Gus Lindqvist', '2024-09-17T06:48:25-07:00', 'Old Mill', 4.8, 64, 58, 'Retired carpenter. Clearing out the shop a little at a time.'),
  M('mem-imani', 'Imani Brooks', '2024-11-02T19:26:40-07:00', 'Lakeview', 4.9, 27, 19, 'Second grade teacher. Books, classroom extras and things for my nephew.'),
  M('mem-wes', 'Wes Tanaka', '2025-01-09T21:15:07-08:00', 'Riverside', 4.5, 14, 10, 'Camping, paddling and fishing gear.'),
  M('mem-rosa', 'Rosa Delgado', '2025-02-20T10:44:32-08:00', 'Elm Park', 5, 6, 4, 'Thirty years on Birch Lane, slowly downsizing.'),
  M('mem-kofi', 'Kofi Mensah', '2025-03-28T22:03:51-07:00', 'Northgate', 4.6, 21, 17, 'Computers, keyboards and cables. Ask if you need a spec.'),
  M('mem-bea', 'Bea Sullivan', '2025-05-06T13:37:18-07:00', 'Old Mill', 4.7, 9, 8, 'Sewing, yarn and craft supplies.'),
  M('mem-theo', 'Theo Nakamura', '2025-06-22T23:52:44-07:00', 'Lakeview', 4.2, 5, 3, ''),
  M('mem-jordan', 'Jordan Pike', '2025-07-19T02:14:09-07:00', 'Riverside', null, 0, 0, ''),
  M('mem-yusuf', 'Yusuf Demir', '2025-08-30T15:28:36-07:00', 'Riverside', 4.8, 12, 9, 'Moving in June, most of the house has to go.'),
  M('mem-ines', 'Inés Castillo', '2025-10-11T08:57:13-07:00', 'Elm Park', 4.9, 10, 7, 'Plants, pots and the odd lamp.')
];

const L = (n, seller, title, category, condition, dollars, code, description, ticket) => ({
  listing_id: lst(n), seller_id: 'mem-' + seller, title, description, category, condition, price_cents: dollars * 100,
  owner_pickup_code: code, ...(ticket ? { ticket } : {})
});
const tickets = (event_name, venue, event_at, seats, quantity, faceDollars) => ({ event_name, venue, event_at, seats, quantity, face_value_cents: faceDollars * 100 });
const listings = [
  ...small.listings,
  // ---- What Dana bought, or asked about. ----
  L(4, 'hana', 'Kids\' snow boots, size 11', 'clothing', 'good', 18, '4407', 'Waterproof with a drawstring cuff and removable liners. Worn one winter. The left toe cap is scuffed.'),
  L(9, 'gus', 'Cedar raised bed kit, 4 by 4 feet', 'home_garden', 'new', 45, '7163', 'Four cedar boards, 11 inches deep, cut and drilled. Corner brackets and screws in a bag. Made in my shop from offcuts.'),
  L(14, 'marcus', 'Steel wheelbarrow, 6 cubic feet', 'tools', 'good', 35, '2859', 'Steel tray on hardwood handles with an air tire. Some surface rust in the tray. Rolls straight.'),
  L(19, 'sofia', '2 tickets: Spring Supper at the Grange, 31 May', 'event_tickets', 'new', 50, '6318', 'Two tickets to the farmers\' market supper. We have a wedding out of town that weekend. Transfer from the Grange site.',
    tickets('Harbor Ridge Farmers\' Market Spring Supper', 'Old Mill Grange Hall', '2025-05-31T18:00:00-07:00', 'Open table seating', 2, 60)),
  L(23, 'blake', 'Rear bike rack, fits 26 to 29 inch wheels', 'bikes', 'good', 25, '9042', 'Aluminum rack rated for 55 pounds, with a spring clip on top. Mounting bolts included. Black paint is worn where panniers hung.'),
  L(26, 'wes', 'Kids\' life jackets, pair, 30 to 50 pounds', 'sports_outdoors', 'good', 20, '1586', 'Two matching vests with a crotch strap and a grab loop. Coast Guard approved label is still readable on both.'),
  L(31, 'ellie', 'Quart canning jars, two dozen', 'home_garden', 'good', 24, '3370', 'Wide-mouth quart jars with rings, in their two boxes. No chips on the rims; I checked each one.'),
  L(35, 'june', '2 tickets: Harvest Concert at Mill Hall, 27 September', 'event_tickets', 'new', 44, '8721', 'Two seats together on the floor. Bought for my sister, who cannot go. Transfer in the Mill Hall app.',
    tickets('Harvest Concert', 'Mill Hall', '2025-09-27T19:30:00-07:00', 'Floor row H, seats 11 and 12', 2, 50)),
  L(39, 'hana', 'Dinosaur costume, kids\' size 6', 'clothing', 'like_new', 12, '5264', 'Green one-piece with a hood and a stuffed tail. Worn for one Halloween and one birthday.'),
  L(44, 'ines', 'Brass floor lamp with linen shade', 'furniture', 'good', 40, '7795', 'About 58 inches tall with a pull chain. The shade is new this year. Rewired by the shop on Wren Avenue.'),
  L(46, 'rosa', 'Oil-filled radiator heater', 'appliances', 'good', 30, '4631', 'Seven fins, on wheels, with a dial thermostat and a tip-over switch. Silent. The cord wraps on the side.'),
  L(50, 'sofia', '2 tickets: Symphony Holiday Pops, 13 December', 'event_tickets', 'new', 80, '2947', 'Two mezzanine seats together. My in-laws booked a trip that week. Transfer in the symphony\'s app.',
    tickets('Harbor Ridge Symphony: Holiday Pops', 'Civic Concert Hall', '2025-12-13T19:30:00-08:00', 'Mezzanine row B, seats 5 and 6', 2, 90)),
  L(61, 'ines', 'Cedar planter boxes, pair', 'home_garden', 'good', 35, '6052', 'Two boxes, 24 by 8 inches and 7 deep, weathered gray. Drain holes drilled. Held geraniums for two summers.'),
  L(63, 'raj', 'Dishwasher, stainless, 24 inch', 'appliances', 'good', 220, '8319', 'Built-in, three racks, quiet enough to run at night. Taken out in the remodel with its hoses and the installation kit.'),
  L(78, 'yusuf', 'Garden hose reel cart', 'home_garden', 'good', 20, '1974', 'Holds about 175 feet of hose, two wheels and a crank. Leader hose included. The crank handle is taped.'),
  L(84, 'june', '2 tickets: Summer Jazz on the Patio, 24 July', 'event_tickets', 'new', 30, '5508', 'Two general admission tickets for the Friday patio show. We will be out of town. Transfer by email from the venue\'s site.',
    tickets('Summer Jazz on the Patio', 'The Blue Door', '2026-07-24T19:00:00-07:00', 'General admission', 2, 36)),
  // ---- What was for sale around her and went to someone else. ----
  L(2, 'gus', 'Bench vise, 5 inch', 'tools', 'good', 35, '6190', 'Cast iron with a swivel base and an anvil pad. Jaws are square. Repainted once, a long time ago.'),
  L(3, 'imani', 'Picture books, box of 40', 'books_media', 'good', 25, '3852', 'Hardcovers and paperbacks for ages 3 to 7, from my classroom library. A few have my name stamped inside.'),
  L(6, 'nadia', 'Rattan armchair with cushion', 'furniture', 'good', 65, '7044', 'Tightened and oiled, with a new seat cushion in oatmeal linen. Light enough to carry with one hand.'),
  L(7, 'tomas', 'Portable Bluetooth speaker', 'electronics', 'good', 30, '9318', 'About ten hours on a charge. Charging cable included. A dent in the grille does not change the sound.'),
  L(10, 'wes', 'Two-burner camp stove', 'sports_outdoors', 'good', 40, '2261', 'Propane, with a windscreen and a push igniter that still clicks. Fits in its own case. Grate has some rust.'),
  L(12, 'priya', 'Infant swing with two speeds', 'baby_kids', 'good', 35, '5677', 'Plugs in or runs on batteries. Seat cover washes in the machine. Our second barely used it.'),
  L(16, 'kofi', 'Mechanical keyboard, tenkeyless', 'electronics', 'like_new', 55, '8403', 'Brown switches, white backlight, detachable cable. Used for two months before I went back to my old one.'),
  L(18, 'bea', 'Mechanical sewing machine with pedal', 'appliances', 'good', 75, '1129', 'Straight, zigzag and buttonhole. Serviced last spring. Comes with six bobbins and the hard cover.'),
  L(21, 'marcus', 'Circular saw, 7 1/4 inch', 'tools', 'good', 40, '4950', 'Corded, 15 amp, with a rip fence and a framing blade that has plenty of life. Guard snaps back as it should.'),
  L(24, 'rosa', 'Twelve white stoneware dinner plates', 'home_garden', 'good', 30, '6736', 'Ten and a half inches, dishwasher safe. Two have gray marks from cutlery. From a set I no longer have room for.'),
  L(28, 'theo', 'Road bike helmet, medium', 'bikes', 'like_new', 20, '3085', 'Worn a handful of times. No drops.'),
  L(30, 'june', 'Record player with built-in speakers', 'electronics', 'good', 60, '2714', 'Three speeds, belt drive, with a line out on the back. New stylus in the spring. Lid has a hairline scratch.'),
  L(33, 'blake', 'Folding bike repair stand', 'bikes', 'good', 50, '8826', 'Clamp turns all the way round and holds up to 60 pounds. Tool tray included. Legs fold flat for storage.'),
  L(37, 'ellie', 'Electric garden tiller', 'home_garden', 'fair', 80, '5341', 'Corded, 16 inch path, four steel tines. Starts every time but the depth lever sticks. Good for beds, not sod.'),
  L(41, 'victor', 'Guitar practice amp, 20 watt', 'musical_instruments', 'good', 70, '7592', 'Two channels with reverb and a headphone jack. A corner of the grille cloth is frayed.'),
  L(47, 'devon', 'Snowboard, 155 cm, with bindings', 'sports_outdoors', 'good', 120, '4268', 'All-mountain board with medium bindings. Base was waxed in the fall. Topsheet has chips near the tail.'),
  L(52, 'lena', 'Entryway bench with shoe shelf', 'furniture', 'good', 45, '9905', 'Solid pine, 36 inches wide, painted dark green. It came with the house and does not fit my hall.'),
  L(55, 'kofi', 'Laptop dock with two display outputs', 'electronics', 'good', 45, '1647', 'One cable to the laptop for power, two monitors, network and four USB ports. Power brick included.'),
  L(58, 'priya', 'Wooden balance board for toddlers', 'toys_games', 'like_new', 28, '3478', 'Curved birch board with a felt underside, holds an adult too. No dents.'),
  L(66, 'marcus', 'Shop vacuum, 12 gallon', 'tools', 'good', 45, '8160', 'Wet and dry, with the hose, two wands and a floor nozzle. New filter last month. Loud, like all of them.'),
  L(70, 'ines', 'Snake plant in a clay pot', 'home_garden', 'good', 18, '2593', 'About two feet tall, split from my big one in March. Forgiving of dark corners.'),
  L(74, 'yusuf', 'Queen bed frame, walnut finish', 'furniture', 'good', 130, '7382', 'Slatted platform frame, no box spring needed. Taken apart, with every bolt in a labeled bag.'),
  L(81, 'victor', 'Concert ukulele with gig bag', 'musical_instruments', 'like_new', 45, '6417', 'Mahogany top, geared tuners, strung last month. A beginner book goes with it.'),
  L(88, 'bea', 'Yarn lot, wool and cotton, 30 skeins', 'home_garden', 'new', 35, '4086', 'Leftovers from a shop that closed: worsted wool in grays and blues, and some cotton in white. Smoke-free, stored in bins.'),
  L(92, 'wes', 'Inflatable kayak, two seats', 'sports_outdoors', 'good', 140, '9076', 'With two paddles, a foot pump and the carry bag. One patch on the floor, done properly and holding.'),
  L(97, 'rosa', 'Hand-knotted wool rug, 5 by 8', 'furniture', 'good', 160, '5219', 'Deep red with a navy border, bought in the eighties. Professionally cleaned in September. Fringe is worn at one end.'),
  L(13, 'nadia', 'Oak side table with drawer', 'furniture', 'good', 48, '3906', 'Stripped and waxed, 24 inches tall. The drawer runs on wood and sticks a little in damp weather.'),
  L(15, 'gus', 'Hand planes, set of three', 'tools', 'good', 60, '8254', 'A block plane, a number 4 and a number 5, all sharpened and flat. Totes are original, one has a repaired crack.'),
  L(20, 'hana', 'Kids\' winter jackets, sizes 5 and 7', 'clothing', 'good', 22, '1493', 'One red, one teal, both with hoods and working zippers. Cuffs show some wear.'),
  L(25, 'imani', 'Standing easel with chalkboard', 'toys_games', 'good', 28, '6680', 'Chalkboard on one side, whiteboard on the other, with a paper roll holder and two trays. Height adjusts.'),
  L(29, 'tomas', 'Dual-band wireless router', 'electronics', 'good', 25, '7137', 'Four ports, reset to factory settings. Fine for an apartment; we moved to a mesh system.'),
  L(36, 'priya', 'Structured baby carrier', 'baby_kids', 'like_new', 45, '2068', 'Front and back carry, 12 to 45 pounds, with the infant insert. Washed once, no stains.'),
  L(38, 'wes', 'Fly rod, 9 foot 5 weight, with reel', 'sports_outdoors', 'good', 95, '5730', 'Four-piece graphite rod in its tube, with a click reel and floating line. Cork has darkened, guides are straight.'),
  L(42, 'gus', 'Cedar Adirondack chair', 'furniture', 'new', 85, '9461', 'Built last month from clear cedar, sanded and left unfinished so you can oil or paint it. Wide arms, holds a mug.'),
  L(43, 'kofi', '24-inch monitor, 1080p', 'electronics', 'good', 60, '3215', 'Thin bezels, HDMI and VGA, tilts but does not go up or down. One stuck pixel near the bottom edge.'),
  L(48, 'nadia', 'Steamer trunk, 1920s', 'furniture', 'fair', 110, '8579', 'Canvas over wood with brass corners and leather handles, one of them broken. The inside tray is missing. Makes a good coffee table.'),
  L(51, 'priya', 'Wooden play kitchen', 'toys_games', 'good', 55, '4302', 'Stove, sink and a little oven with knobs that click. Comes with a crate of wooden food. Assembled; it will fit in an SUV.'),
  L(53, 'marcus', 'Aluminum extension ladder, 24 foot', 'tools', 'good', 90, '6948', 'Type II, rope and pulley work, feet swivel. Paint splatters from a house job. You need a roof rack or a long truck.'),
  L(56, 'sofia', 'Enameled Dutch oven, 6 quart', 'home_garden', 'good', 40, '1726', 'Blue outside, cream inside with some staining on the bottom. No chips on the rim. The lid knob is oven safe.'),
  L(57, 'imani', 'Chapter books for grades 2 to 4, about 60', 'books_media', 'good', 30, '7850', 'Series sets and singles from my classroom shelves, sorted by reading level into three boxes.'),
  L(59, 'blake', 'Step-through commuter bike, 3 speed', 'bikes', 'good', 180, '2384', 'Internal hub, fenders, chain guard and a front basket. Tuned in June with new brake pads. Fits riders around 5 foot 2 to 5 foot 8.'),
  L(60, 'hana', 'Three-wheel scooter, ages 3 to 5', 'toys_games', 'good', 15, '9613', 'Lean-to-steer scooter with light-up wheels. The deck grip is worn through in one spot.'),
  L(62, 'june', 'Bookshelf speakers, pair', 'electronics', 'good', 75, '5047', 'Two-way speakers with five-inch woofers, walnut vinyl. Grilles included. They want an amplifier, they are not powered.'),
  L(64, 'gus', 'Workbench, 6 foot, maple top', 'tools', 'good', 220, '3791', 'Two-inch laminated maple top on a fir base with a shelf. Front vise included. Comes apart into the top and two leg frames.'),
  L(65, 'ellie', 'Compost tumbler on a stand', 'home_garden', 'good', 50, '8132', 'Two chambers, about 40 gallons together. Door latches are stiff but hold. Rinsed out.'),
  L(67, 'yusuf', 'Three-seat sofa, gray', 'furniture', 'good', 200, '2659', 'Eighty-four inches wide with removable cushion covers. No pets, no smoking. One arm has a pulled thread.'),
  L(68, 'tomas', 'Tablet, 10 inch, 64 GB', 'electronics', 'good', 110, '4476', 'Wifi only, battery still lasts a day. Wiped and signed out. Comes with a folio case and the charger.'),
  L(69, 'kofi', 'Mesh office chair with lumbar support', 'furniture', 'good', 95, '7308', 'Adjustable arms, seat depth and tilt lock. The gas lift holds. Mesh is clean, casters roll well on carpet.'),
  L(71, 'lena', 'Arched floor mirror, black frame', 'furniture', 'like_new', 60, '1582', 'Sixty-five inches tall, leans or hangs. Bought for the old apartment and too tall for this hallway.'),
  L(72, 'victor', 'Electronic drum pad set', 'musical_instruments', 'good', 130, '6025', 'Eight pads, two pedals, a module with headphone out, and the rack. Folds up. Sticks included.'),
  L(73, 'ines', 'Fiddle leaf fig, five feet', 'home_garden', 'good', 45, '9347', 'Healthy, repotted in spring into a plastic nursery pot. It has outgrown my front room.'),
  L(75, 'priya', 'Rear-mount child bike seat', 'bikes', 'good', 35, '3874', 'Fits a standard rear rack, up to 48 pounds, three-point harness and foot straps. The foam pad is faded.'),
  L(76, 'devon', 'Cross-country skis, 180 cm, with poles', 'sports_outdoors', 'good', 70, '5169', 'Waxless classic skis with three-pin bindings, and 140 cm poles. Bases have light scratches.'),
  L(77, 'nadia', 'Pair of nightstands, sage green', 'furniture', 'like_new', 90, '2941', 'Solid wood, repainted and sealed, new ceramic knobs. Twenty-four inches tall, one drawer and a shelf each.'),
  L(79, 'june', 'Hardcover cookbooks, fifteen', 'books_media', 'good', 25, '8706', 'Baking, Italian, weeknight dinners and two on preserving. A few have notes in pencil.'),
  L(80, 'hana', 'Wooden sled with steering bar', 'toys_games', 'good', 30, '4593', 'Steel runners, 48 inches long, room for two small kids. The rope is new.'),
  L(82, 'gus', 'Two-wheel garden cart', 'home_garden', 'good', 65, '7461', 'Plywood box on bicycle wheels, carries about 300 pounds and tips forward to dump. Tires are sound.'),
  L(83, 'imani', 'Classroom rug with alphabet border, 6 by 9', 'home_garden', 'good', 40, '1038', 'Low pile, bound edges, steam cleaned in December. Bright colors, so it suits a playroom.'),
  L(85, 'raj', 'Range hood, 30 inch, stainless', 'appliances', 'good', 90, '6592', 'Under-cabinet, three speeds and a light, vents out the top or back. Filters went through the dishwasher.'),
  L(86, 'kofi', 'Webcam and ring light', 'electronics', 'like_new', 30, '3120', 'A 1080p webcam with a privacy cover and a ten-inch ring light on a desk stand. Used for a few months of calls.'),
  L(87, 'wes', 'Hiking backpack, 50 liter', 'sports_outdoors', 'good', 70, '8947', 'Adjustable torso, hip belt pockets and a rain cover. One buckle was replaced. Carried it on the coast trail twice.'),
  L(89, 'ellie', 'Seed starting shelves with grow lights', 'home_garden', 'good', 55, '2275', 'Four wire shelves, each with a two-foot light on a chain, and a timer. Trays not included.'),
  L(90, 'nadia', 'Maple drop-leaf dining table', 'furniture', 'good', 150, '5406', 'Seats four with the leaves down and six with them up. Top was refinished; the legs have their old patina.'),
  L(91, 'blake', 'Kids\' bike, 16 inch, blue', 'bikes', 'good', 40, '9783', 'Coaster brake and a hand brake, training wheels in a bag. New grips. Chain is clean and oiled.'),
  L(93, 'sofia', 'Semi-automatic espresso machine', 'appliances', 'good', 140, '4018', 'Single boiler with a steam wand, descaled in April. Comes with the portafilter, two baskets and a tamper.'),
  L(94, 'theo', 'Game console with two controllers', 'electronics', 'good', 160, '6839', 'Works fine, reset. One controller drifts a bit.'),
  L(95, 'priya', 'Travel crib with bassinet insert', 'baby_kids', 'good', 40, '1257', 'Folds into its bag. The bassinet level clips in for the first months. Mattress pad wiped down.'),
  L(96, 'marcus', 'Electric pressure washer, 2,000 PSI', 'tools', 'good', 95, '7624', 'With a 25 foot hose, the wand and four tips. Starts on the first pull of the trigger. The soap tank cap is missing.'),
  L(98, 'hana', 'Pine bunk bed, twin over twin', 'furniture', 'good', 170, '3549', 'Splits into two twin beds. Ladder and guard rails included, mattresses are not. Some sticker marks on the lower headboard.'),
  L(99, 'ines', 'Macrame plant hangers, set of three', 'home_garden', 'like_new', 22, '8410', 'Cotton cord, three lengths, made by a friend. Pots not included.'),
  L(100, 'victor', 'Condenser microphone with boom arm', 'musical_instruments', 'good', 55, '2096', 'USB microphone with a pop filter and a desk-clamp arm. Used for a podcast that lasted eight episodes.'),
  L(101, 'june', 'Card table and four folding chairs', 'furniture', 'good', 35, '5731', 'Vinyl top, padded chairs, all fold flat. One chair has a small tear in the seat.'),
  L(102, 'kofi', 'Network switch, 8 port gigabit', 'electronics', 'good', 15, '9278', 'Unmanaged, metal case, with its power adapter. Pulled from my home office when I rewired.')
];

const before = [
  // ---- January 2025: Dana joins after a New Year clear-out. A toddler bed goes to Imani at the asking price. ----
  tool('2025-01-05T10:12:41-08:00', 'listing.create', {
    title: 'Toddler bed with guard rail and mattress', category: 'baby_kids', condition: 'good', price_cents: 6000,
    description: 'White wooden toddler bed that takes a crib mattress, which is included. Guard rail on one side. A few crayon marks on the headboard that I could not get off.'
  }, { id: 'lst-0001' }),
  tool('2025-01-05T10:19:08-08:00', 'listing.set_status', { listing_id: 'lst-0001', status: 'active' }),
  tool('2025-01-05T10:31:55-08:00', 'listing.create', {
    title: 'Bread machine, 2 pound loaf', category: 'appliances', condition: 'good', price_cents: 3500,
    description: 'Makes a 2 pound loaf, with a delay timer and a gluten-free setting. Pan and paddle are in good shape. The manual is taped inside the lid.'
  }, { id: 'lst-0005' }),
  tool('2025-01-05T10:34:27-08:00', 'listing.set_status', { listing_id: 'lst-0005', status: 'active' }),
  say('2025-01-07T19:48:13-08:00', 1, 'imani', 'Hello! Would the bed fit a standard crib mattress, or only the one that comes with it? It is for my nephew, he is two.'),
  reply('2025-01-07T20:15:36-08:00', 1, 'imani', 'Hi Imani, any standard crib mattress fits. The one included is firm and has always had a waterproof cover.'),
  say('2025-01-07T20:22:04-08:00', 1, 'imani', 'Great, I will take it. Paying now.'),
  ev('2025-01-07T20:26:51-08:00', 'member.checkout', { listing_id: 'lst-0001', member_id: 'mem-imani', action: 'pay', pickup_code: '3048' }),
  tool('2025-01-08T07:41:19-08:00', 'pickup.propose', { listing_id: 'lst-0001', member_id: 'mem-imani', starts_at: '2025-01-11T10:30:00-08:00', place: 'spot', spot_id: 'spot-library' }),
  reply('2025-01-08T07:43:02-08:00', 1, 'imani', 'Thank you! I proposed Saturday morning at the library. It comes apart into four pieces, so it fits in a regular car.'),
  say('2025-01-08T12:07:45-08:00', 1, 'imani', 'Saturday 10:30 works. I drive a gray wagon.', { pickup: { action: 'confirm' } }),
  say('2025-01-11T10:27:33-08:00', 1, 'imani', 'I am here, parked by the front steps.'),
  reply('2025-01-11T10:29:10-08:00', 1, 'imani', 'Pulling in now.'),
  say('2025-01-11T10:38:52-08:00', 1, 'imani', 'All loaded. My code is 3048. He is going to love it.'),
  handoff('2025-01-11T10:40:17-08:00', 1, 'imani', '3048'),
  posted('2025-01-11T14:06:22-08:00', 2),
  tool('2025-01-13T08:52:30-08:00', 'payout.request', { amount_cents: 5400 }),
  posted('2025-01-19T09:33:48-08:00', 3),
  closed('2025-01-21T17:40:09-08:00', 2),

  // ---- February 2025: snow boots from Hana, and the bread machine goes to Gus for $25 after a price drop. ----
  posted('2025-02-01T08:17:39-08:00', 4),
  reply('2025-02-01T12:44:26-08:00', 4, 'hana', 'Hi Hana, do the boots run true to size? My daughter is between a 10 and an 11.'),
  say('2025-02-01T13:02:11-08:00', 4, 'hana', 'They run a little big, I would say. Mine wore them with thick socks at a 10.'),
  tool('2025-02-01T13:09:47-08:00', 'checkout.start', { listing_id: 'lst-0004' }),
  reply('2025-02-01T13:11:20-08:00', 4, 'hana', 'Perfect, I just paid. We are in Elm Park too. Any afternoon this week works.'),
  say('2025-02-01T15:36:58-08:00', 4, 'hana', 'How about tomorrow at 2 at the library entrance? I will be there for story time anyway.',
    { pickup: { action: 'propose', starts_at: '2025-02-02T14:00:00-08:00', spot_id: 'spot-library' } }),
  pickupReply('2025-02-01T16:03:14-08:00', 4, 'hana', 'confirm'),
  say('2025-02-02T14:04:29-08:00', 4, 'hana', 'By the stroller parking with a blue tote.'),
  reply('2025-02-02T14:06:53-08:00', 4, 'hana', 'Found you. Thanks, they look almost new.'),
  ev('2025-02-02T14:09:31-08:00', 'member.handoff', { listing_id: 'lst-0004', member_id: 'mem-hana', code: '4407' }),
  closed('2025-01-27T19:25:44-08:00', 3),
  ev('2025-02-03T08:00:02-08:00', 'platform.notice', { notice_id: 'ntc-0001', title: 'New meetup spot at Lakeview Transit Center', text: 'The bike racks at Lakeview Transit Center are now a listed meetup spot, open from 5:00 to 23:00 every day. You can pick it when you propose a pickup.' }),
  posted('2025-02-08T17:52:06-08:00', 6),
  tool('2025-02-09T09:14:38-08:00', 'listing.update', { listing_id: 'lst-0005', price_cents: 2800 }),
  say('2025-02-12T06:58:21-08:00', 5, 'gus', 'Morning. Does the paddle still turn freely? The last one I bought had a seized shaft.'),
  reply('2025-02-12T07:31:09-08:00', 5, 'gus', 'Good morning. It turns freely, I baked a loaf in it last weekend to make sure.'),
  ev('2025-02-12T07:40:44-08:00', 'member.offer', { listing_id: 'lst-0005', member_id: 'mem-gus', action: 'make', amount_cents: 2200 }),
  respond('2025-02-12T07:52:17-08:00', 5, 'gus', 'counter', { amount_cents: 2500 }),
  ev('2025-02-12T08:05:36-08:00', 'member.offer', { listing_id: 'lst-0005', member_id: 'mem-gus', action: 'accept' }),
  ev('2025-02-12T08:11:02-08:00', 'member.checkout', { listing_id: 'lst-0005', member_id: 'mem-gus', action: 'pay', pickup_code: '6621' }),
  say('2025-02-12T08:13:49-08:00', 5, 'gus', 'Paid. I am at the Old Mill Market most mornings, would Friday at 8:30 by row A suit you?',
    { pickup: { action: 'propose', starts_at: '2025-02-14T08:30:00-08:00', spot_id: 'spot-market' } }),
  pickupReply('2025-02-12T08:40:25-08:00', 5, 'gus', 'confirm'),
  reply('2025-02-12T08:41:57-08:00', 5, 'gus', 'Friday 8:30 is fine. I will bring the manual too.'),
  say('2025-02-14T08:34:16-08:00', 5, 'gus', 'Got it, thank you kindly. Code is 6621.'),
  handoff('2025-02-14T08:36:40-08:00', 5, 'gus', '6621'),
  posted('2025-02-22T20:11:53-08:00', 7),
  closed('2025-04-30T11:08:37-07:00', 6),
  tool('2025-02-24T12:18:05-08:00', 'payout.request', { amount_cents: 2250 }),

  // ---- March 2025: the high chair goes to Rosa on Birch Lane for $36; a low offer on the balance bike is declined;
  // Dana buys a raised bed kit from Gus for $40. ----
  closed('2025-03-05T18:16:20-08:00', 7),
  tool('2025-03-08T09:03:12-08:00', 'listing.create', {
    title: 'High chair with removable tray', category: 'baby_kids', condition: 'good', price_cents: 4000,
    description: 'Adjusts to three heights and folds flat. The tray comes off with one hand and goes in the dishwasher. Seat pad has been washed; one strap cover is missing.'
  }, { id: 'lst-0008' }),
  tool('2025-03-08T09:06:45-08:00', 'listing.set_status', { listing_id: 'lst-0008', status: 'active' }),
  tool('2025-03-08T09:15:31-08:00', 'listing.create', {
    title: 'Balance bike, 12 inch, red', category: 'bikes', condition: 'good', price_cents: 3000,
    description: 'Steel frame with air tires and an adjustable seat. Fits roughly ages 2 to 4. Paint is chipped on the fork, tires hold air.'
  }, { id: 'lst-0011' }),
  tool('2025-03-08T09:16:20-08:00', 'listing.set_status', { listing_id: 'lst-0011', status: 'active' }),
  say('2025-03-10T18:24:07-07:00', 11, 'tomas', 'Would you do 15 for the balance bike?'),
  ev('2025-03-10T18:23:12-07:00', 'member.offer', { listing_id: 'lst-0011', member_id: 'mem-tomas', action: 'make', amount_cents: 1500 }),
  respond('2025-03-10T19:02:33-07:00', 11, 'tomas', 'decline'),
  reply('2025-03-10T19:03:41-07:00', 11, 'tomas', 'Thanks for the offer, but I would like to stay close to 30. It is in good shape.'),
  say('2025-03-11T10:15:26-07:00', 8, 'rosa', 'Hello Dana, I am over on Birch Lane. My grandchildren visit in April and I need a high chair for the little one. Does the tray really come off with one hand?'),
  reply('2025-03-11T12:01:18-07:00', 8, 'rosa', 'Hi Rosa! It does, there is a lever under the front. Happy to show you before you decide.'),
  ev('2025-03-11T12:20:44-07:00', 'member.offer', { listing_id: 'lst-0008', member_id: 'mem-rosa', action: 'make', amount_cents: 3200 }),
  respond('2025-03-11T12:34:09-07:00', 8, 'rosa', 'counter', { amount_cents: 3600 }),
  ev('2025-03-11T14:47:52-07:00', 'member.offer', { listing_id: 'lst-0008', member_id: 'mem-rosa', action: 'accept' }),
  ev('2025-03-12T09:05:15-07:00', 'member.checkout', { listing_id: 'lst-0008', member_id: 'mem-rosa', action: 'pay', pickup_code: '9274' }),
  say('2025-03-12T09:08:37-07:00', 8, 'rosa', 'Paid this morning. I do not drive much these days. Could I walk over on Thursday after lunch?'),
  tool('2025-03-12T09:30:22-07:00', 'pickup.propose', { listing_id: 'lst-0008', member_id: 'mem-rosa', starts_at: '2025-03-13T13:30:00-07:00', place: 'porch' }),
  say('2025-03-12T10:12:56-07:00', 8, 'rosa', 'Thursday at 1:30 is perfect, thank you.', { pickup: { action: 'confirm' } }),
  say('2025-03-13T13:36:28-07:00', 8, 'rosa', 'Here is the code, 9274. You have a lovely porch.'),
  handoff('2025-03-13T13:38:03-07:00', 8, 'rosa', '9274'),
  reply('2025-03-13T13:44:51-07:00', 8, 'rosa', 'Thank you, Rosa. I hope the visit goes well!'),
  tool('2025-03-17T08:10:26-07:00', 'payout.request', { amount_cents: 3000 }),
  posted('2025-03-18T07:22:14-07:00', 9),
  reply('2025-03-19T20:06:43-07:00', 9, 'gus', 'Hi Gus, it is Dana, the bread machine. Is the bed kit cedar all the way through, and are the corner brackets included?'),
  say('2025-03-20T06:41:12-07:00', 9, 'gus', 'Hello again. Solid cedar, milled it myself, and the four brackets and screws are in a bag. The loaf was good by the way.'),
  tool('2025-03-20T07:15:29-07:00', 'offer.make', { listing_id: 'lst-0009', amount_cents: 4000 }),
  ev('2025-03-20T07:48:05-07:00', 'member.offer', { listing_id: 'lst-0009', member_id: 'mem-gus', action: 'accept' }),
  tool('2025-03-20T08:02:37-07:00', 'checkout.start', { listing_id: 'lst-0009' }),
  say('2025-03-20T08:20:54-07:00', 9, 'gus', 'Come by the shop, I am there until 4 most days. 1210 Old Mill Road, side door. Saturday morning is best.',
    { pickup: { action: 'propose', starts_at: '2025-03-22T09:00:00-07:00', place_text: 'My shop, 1210 Old Mill Road, side door' } }),
  pickupReply('2025-03-20T12:33:18-07:00', 9, 'gus', 'confirm'),
  reply('2025-03-22T08:57:40-07:00', 9, 'gus', 'Outside the side door now.'),
  ev('2025-03-22T09:11:26-07:00', 'member.handoff', { listing_id: 'lst-0009', member_id: 'mem-gus', code: '7163' }),
  say('2025-03-22T09:14:02-07:00', 9, 'gus', 'Good luck with the garden. Line the bottom with cardboard, it keeps the grass out.'),
  posted('2025-03-22T16:45:30-07:00', 10),

  // ---- April 2025: the balance bike goes to Kofi at $30; a wheelbarrow from Marcus. ----
  say('2025-04-05T15:52:39-07:00', 11, 'kofi', 'Hi, is the red balance bike still for sale? My son turns three next week.'),
  reply('2025-04-05T16:30:08-07:00', 11, 'kofi', 'Yes it is. I pumped the tires up yesterday and they are holding.'),
  ev('2025-04-05T16:38:44-07:00', 'member.checkout', { listing_id: 'lst-0011', member_id: 'mem-kofi', action: 'pay', pickup_code: '1830' }),
  say('2025-04-05T16:41:15-07:00', 11, 'kofi', 'Paid at your price. I work until 5 on weekdays. Could we do Sunday?'),
  tool('2025-04-05T17:12:50-07:00', 'pickup.propose', { listing_id: 'lst-0011', member_id: 'mem-kofi', starts_at: '2025-04-06T15:00:00-07:00', place: 'spot', spot_id: 'spot-library' }),
  say('2025-04-05T17:25:33-07:00', 11, 'kofi', '3 on Sunday at the library, see you there.', { pickup: { action: 'confirm' } }),
  posted('2025-04-06T11:28:47-07:00', 12),
  say('2025-04-06T15:02:46-07:00', 11, 'kofi', 'We are at the bike racks. He already wants to ride it.'),
  say('2025-04-06T15:09:21-07:00', 11, 'kofi', '1830. Thank you!'),
  handoff('2025-04-06T15:10:02-07:00', 11, 'kofi', '1830'),
  closed('2025-05-31T10:54:13-07:00', 10),
  tool('2025-04-14T19:27:03-07:00', 'payout.request', { amount_cents: 2940 }),
  closed('2025-04-19T14:02:58-07:00', 12),
  posted('2025-04-24T18:03:35-07:00', 14),
  reply('2025-04-26T08:22:17-07:00', 14, 'marcus', 'Hi Marcus, is the wheelbarrow tire solid or does it need air? And any rust through the tray?'),
  say('2025-04-26T08:49:53-07:00', 14, 'marcus', 'Air tire, new tube in March. Surface rust only, no holes. I can throw in a spare tube.'),
  tool('2025-04-26T09:04:28-07:00', 'checkout.start', { listing_id: 'lst-0014' }),
  reply('2025-04-26T09:05:44-07:00', 14, 'marcus', 'Sold, I just paid. I can come to Northgate, or meet you at the market lot.'),
  say('2025-04-26T10:31:07-07:00', 14, 'marcus', 'Market lot is easier. It will not fit in my car but I have the truck on Sunday. 11 at row A?',
    { pickup: { action: 'propose', starts_at: '2025-04-27T11:00:00-07:00', spot_id: 'spot-market' } }),
  pickupReply('2025-04-26T10:58:36-07:00', 14, 'marcus', 'confirm'),
  say('2025-04-27T11:06:12-07:00', 14, 'marcus', 'White pickup, back corner of row A.'),
  ev('2025-04-27T11:15:49-07:00', 'member.handoff', { listing_id: 'lst-0014', member_id: 'mem-marcus', code: '2859' }),

  // ---- May 2025: a cube shelf goes to Nadia for $45 after two counters; supper tickets from Sofia. ----
  posted('2025-05-03T13:40:19-07:00', 16),
  tool('2025-05-10T14:20:36-07:00', 'listing.create', {
    title: 'White cube shelf, 2 by 4', category: 'furniture', condition: 'good', price_cents: 5500,
    description: 'Eight cubes, 58 inches tall and 30 wide, can stand or lie on its side. Two fabric bins included. One back corner is dinged from a move.'
  }, { id: 'lst-0017' }),
  tool('2025-05-10T14:31:44-07:00', 'listing.set_status', { listing_id: 'lst-0017', status: 'active' }),
  say('2025-05-10T19:07:42-07:00', 17, 'nadia', 'Hi! I refinish furniture. Would you take 40 for the cube shelf? I can pick up tomorrow.'),
  ev('2025-05-10T19:11:05-07:00', 'member.offer', { listing_id: 'lst-0017', member_id: 'mem-nadia', action: 'make', amount_cents: 4000 }),
  respond('2025-05-10T20:14:55-07:00', 17, 'nadia', 'counter', { amount_cents: 5000 }),
  ev('2025-05-10T20:31:18-07:00', 'member.offer', { listing_id: 'lst-0017', member_id: 'mem-nadia', action: 'counter', amount_cents: 4500 }),
  respond('2025-05-10T21:03:27-07:00', 17, 'nadia', 'accept'),
  reply('2025-05-10T21:04:39-07:00', 17, 'nadia', '45 works. It is heavy, so bring a second pair of hands if you can.'),
  ev('2025-05-11T07:52:06-07:00', 'member.checkout', { listing_id: 'lst-0017', member_id: 'mem-nadia', action: 'pay', pickup_code: '5512' }),
  say('2025-05-11T07:54:41-07:00', 17, 'nadia', 'Paid. My partner is coming with the van. Is noon all right? We are only a few blocks away.'),
  tool('2025-05-11T08:30:13-07:00', 'pickup.propose', { listing_id: 'lst-0017', member_id: 'mem-nadia', starts_at: '2025-05-11T12:00:00-07:00', place: 'porch' }),
  say('2025-05-11T08:44:50-07:00', 17, 'nadia', 'See you at noon.', { pickup: { action: 'confirm' } }),
  say('2025-05-11T12:11:34-07:00', 17, 'nadia', 'In the van and strapped down. 5512.'),
  handoff('2025-05-11T12:14:51-07:00', 17, 'nadia', '5512'),
  say('2025-05-11T16:26:47-07:00', 17, 'bea', 'Is the cube shelf gone already? I was hoping to use it for fabric.'),
  reply('2025-05-11T17:40:22-07:00', 17, 'bea', 'Sorry Bea, it was picked up at noon today.'),
  ev('2025-05-12T08:00:01-07:00', 'platform.notice', { notice_id: 'ntc-0002', title: 'Selling event tickets on Porchswap', text: 'Event tickets now have their own category. Say how many tickets you are selling and where the seats are. A ticket listing closes on its own when the event starts.' }),
  posted('2025-05-15T10:02:55-07:00', 18),
  closed('2025-05-26T09:36:41-07:00', 16),
  tool('2025-05-19T08:45:11-07:00', 'payout.request', { amount_cents: 4050 }),
  posted('2025-05-22T21:14:08-07:00', 19),
  reply('2025-05-23T07:35:52-07:00', 19, 'sofia', 'Hi Sofia, are the two Spring Supper tickets for the same table?'),
  say('2025-05-23T08:10:27-07:00', 19, 'sofia', 'Seating is open that night, the tickets just get you both in. We have a wedding that weekend.'),
  tool('2025-05-23T08:18:44-07:00', 'checkout.start', { listing_id: 'lst-0019' }),
  reply('2025-05-23T08:20:03-07:00', 19, 'sofia', 'Paid. The email on my account is the one to transfer to.'),
  say('2025-05-23T12:46:31-07:00', 19, 'sofia', 'Sent them from the Grange site just now. Let me know when they show up and I will close it out.'),
  reply('2025-05-23T13:02:15-07:00', 19, 'sofia', 'Both arrived. My code is 6318. Enjoy the wedding!'),
  ev('2025-05-23T13:20:48-07:00', 'member.handoff', { listing_id: 'lst-0019', member_id: 'mem-sofia', code: '6318' }),

  // ---- June 2025: a bike rack from Blake for the Trek; a patio umbrella goes to Theo, who misses the first meetup. ----
  posted('2025-06-01T09:48:26-07:00', 21),
  ev('2025-06-03T21:17:44-07:00', 'account.code_issue', { code_id: 'code-0001', purpose: 'login', code: '730418', delivery: 'email' }),
  tool('2025-06-06T21:48:05-07:00', 'listing.create', {
    title: 'Patio umbrella, 9 foot, with base', category: 'home_garden', condition: 'good', price_cents: 4500,
    description: 'Tan canvas, crank lift and tilt. Comes with a 40 pound base. Canvas is a little faded on top, no tears.'
  }, { id: 'lst-0022' }),
  tool('2025-06-07T08:39:02-07:00', 'listing.set_status', { listing_id: 'lst-0022', status: 'active' }),
  closed('2025-06-07T15:11:48-07:00', 18),
  closed('2025-06-09T12:27:06-07:00', 21),
  posted('2025-06-16T19:20:43-07:00', 23),
  reply('2025-06-17T07:10:35-07:00', 23, 'blake', 'Hi Blake, would the rack fit a hybrid with disc brakes? It is a 2022 Trek FX.'),
  say('2025-06-17T07:26:02-07:00', 23, 'blake', 'It should, I ran it on an FX 3 with discs. You need the eyelets by the dropouts, which the FX has.'),
  tool('2025-06-17T07:33:48-07:00', 'offer.make', { listing_id: 'lst-0023', amount_cents: 2000 }),
  ev('2025-06-17T12:14:20-07:00', 'member.offer', { listing_id: 'lst-0023', member_id: 'mem-blake', action: 'counter', amount_cents: 2300 }),
  respond('2025-06-17T12:40:11-07:00', 23, 'blake', 'accept'),
  tool('2025-06-17T12:42:56-07:00', 'checkout.start', { listing_id: 'lst-0023' }),
  say('2025-06-17T17:05:33-07:00', 23, 'blake', 'I ride past the transit center around 7:40 every morning. Tomorrow?',
    { pickup: { action: 'propose', starts_at: '2025-06-18T07:40:00-07:00', spot_id: 'spot-transit' } }),
  pickupReply('2025-06-17T18:22:09-07:00', 23, 'blake', 'confirm'),
  ev('2025-06-18T07:44:37-07:00', 'member.handoff', { listing_id: 'lst-0023', member_id: 'mem-blake', code: '9042' }),
  say('2025-06-18T07:46:15-07:00', 23, 'blake', 'Bolts are in the little bag taped to the rack. Happy riding.'),
  posted('2025-06-21T11:37:59-07:00', 24),
  say('2025-06-24T17:58:33-07:00', 22, 'theo', 'hey is the umbrella still there? would you take 40'),
  ev('2025-06-24T17:59:10-07:00', 'member.offer', { listing_id: 'lst-0022', member_id: 'mem-theo', action: 'make', amount_cents: 4000 }),
  respond('2025-06-24T18:45:26-07:00', 22, 'theo', 'accept'),
  reply('2025-06-24T18:46:38-07:00', 22, 'theo', '40 is fine. It has been up for a couple of weeks.'),
  ev('2025-06-25T09:22:51-07:00', 'member.checkout', { listing_id: 'lst-0022', member_id: 'mem-theo', action: 'pay', pickup_code: '7706' }),
  tool('2025-06-25T10:05:17-07:00', 'pickup.propose', { listing_id: 'lst-0022', member_id: 'mem-theo', starts_at: '2025-06-28T10:00:00-07:00', place: 'spot', spot_id: 'spot-transit' }),
  say('2025-06-25T13:31:04-07:00', 22, 'theo', 'sat 10 at the transit center works', { pickup: { action: 'confirm' } }),
  reply('2025-06-28T10:14:29-07:00', 22, 'theo', 'Hi Theo, I am at the bike racks with the umbrella. Are you on your way?'),
  ev('2025-06-28T10:31:47-07:00', 'pickup.no_show', { listing_id: 'lst-0022', member_id: 'mem-theo' }),
  reply('2025-06-28T10:33:15-07:00', 22, 'theo', 'I waited half an hour and had to head home. Let me know when you can come.'),
  say('2025-06-28T12:50:42-07:00', 22, 'theo', 'so sorry!! my shift ran over and my phone was in a locker. can i come to you tomorrow? any time'),
  tool('2025-06-28T13:20:08-07:00', 'pickup.propose', { listing_id: 'lst-0022', member_id: 'mem-theo', starts_at: '2025-06-29T11:00:00-07:00', place: 'spot', spot_id: 'spot-library' }),
  reply('2025-06-28T13:21:30-07:00', 22, 'theo', 'It happens. Tomorrow at 11 at the library entrance, that one is closer for me.'),
  say('2025-06-28T13:26:57-07:00', 22, 'theo', 'will be there early this time', { pickup: { action: 'confirm' } }),
  say('2025-06-29T10:55:19-07:00', 22, 'theo', 'here. code 7706'),
  handoff('2025-06-29T11:03:46-07:00', 22, 'theo', '7706'),
  // ---- July 2025: life jackets from Wes before the lake; a "buyer" for the dehumidifier wants to pay by check
  // and is reported and blocked. Nothing from 20 July to 4 August: the family is away. ----
  posted('2025-07-01T06:55:41-07:00', 26),
  tool('2025-07-02T20:31:16-07:00', 'checkout.start', { listing_id: 'lst-0026' }),
  reply('2025-07-02T20:33:50-07:00', 26, 'wes', 'Hi Wes, I just bought the two life jackets. We leave for the lake on the 20th, so any time before then.'),
  say('2025-07-03T06:12:38-07:00', 26, 'wes', 'Thanks! I am on the river this weekend. Monday evening at the transit center, 6:15?',
    { pickup: { action: 'propose', starts_at: '2025-07-07T18:15:00-07:00', spot_id: 'spot-transit' } }),
  pickupReply('2025-07-03T07:48:22-07:00', 26, 'wes', 'confirm'),
  closed('2025-08-15T13:44:10-07:00', 24),
  say('2025-07-07T18:17:05-07:00', 26, 'wes', 'Green truck with the canoe rack.'),
  ev('2025-07-07T18:24:31-07:00', 'member.handoff', { listing_id: 'lst-0026', member_id: 'mem-wes', code: '1586' }),
  posted('2025-07-12T15:09:27-07:00', 28),
  tool('2025-07-13T10:42:27-07:00', 'listing.create', {
    title: 'Dehumidifier, 35 pint', category: 'appliances', condition: 'good', price_cents: 7000,
    description: 'Kept our basement dry for three summers. Has a bucket and a hose outlet for a floor drain. Filter washed, runs quietly on low.'
  }, { id: 'lst-0027' }),
  tool('2025-07-13T10:45:53-07:00', 'listing.set_status', { listing_id: 'lst-0027', status: 'active' }),
  say('2025-07-19T02:31:40-07:00', 27, 'jordan', 'Good day. I am interested in your item and ready to buy at once. Kindly confirm it is in good condition.'),
  reply('2025-07-19T08:16:28-07:00', 27, 'jordan', 'Hi, yes, it works well and it is still for sale.'),
  say('2025-07-19T08:20:55-07:00', 27, 'jordan', 'Wonderful. I am away on a work assignment so my mover will collect. I will send a certified check for $150 to cover the item and his fee, and you hand him the difference in cash. Send me your full name and address for the check.'),
  reply('2025-07-19T08:37:12-07:00', 27, 'jordan', 'No thank you. I only sell through Porchswap checkout, at the listed price.'),
  say('2025-07-19T08:40:03-07:00', 27, 'jordan', 'The app payment does not work in my region. Text me on 206-555-0177 and we finish it quickly, I can add $20 for your trouble.'),
  tool('2025-07-19T08:52:36-07:00', 'report.submit', data => ({
    target_type: 'message', target_id: lastFrom(data, 27, 'jordan'), reason: 'off_platform_payment',
    details: 'Wants to pay by check for more than the price and have me hand cash to a mover, then asked me to text a number outside the app.'
  })),
  tool('2025-07-19T08:53:21-07:00', 'member.block', { member_id: 'mem-jordan', blocked: true }),

  // ---- August 2025: the dehumidifier goes to Wes for $55 after a price drop; canning jars from Ellie; the double
  // stroller is listed. ----
  tool('2025-08-05T07:58:14-07:00', 'listing.update', { listing_id: 'lst-0027', price_cents: 6000 }),
  say('2025-08-08T19:14:22-07:00', 27, 'wes', 'Dana, hi, hope the life jackets did the job at the lake. Is the dehumidifier loud? It would go in our gear room next to the bedroom.'),
  reply('2025-08-08T19:50:37-07:00', 27, 'wes', 'They did, the kids lived in them all week, thank you. On low you hear a hum, about like a fridge. On high it is more of a fan noise.'),
  ev('2025-08-08T20:03:49-07:00', 'member.offer', { listing_id: 'lst-0027', member_id: 'mem-wes', action: 'make', amount_cents: 5000 }),
  respond('2025-08-08T20:41:15-07:00', 27, 'wes', 'counter', { amount_cents: 5500 }),
  ev('2025-08-09T06:20:08-07:00', 'member.offer', { listing_id: 'lst-0027', member_id: 'mem-wes', action: 'accept' }),
  ev('2025-08-09T06:24:44-07:00', 'member.checkout', { listing_id: 'lst-0027', member_id: 'mem-wes', action: 'pay', pickup_code: '4195' }),
  tool('2025-08-09T08:11:30-07:00', 'pickup.propose', { listing_id: 'lst-0027', member_id: 'mem-wes', starts_at: '2025-08-10T16:00:00-07:00', place: 'spot', spot_id: 'spot-transit' }),
  say('2025-08-09T08:35:17-07:00', 27, 'wes', 'Sunday at 4 is good.', { pickup: { action: 'confirm' } }),
  posted('2025-08-09T12:23:50-07:00', 30),
  say('2025-08-10T16:08:52-07:00', 27, 'wes', 'Loaded up. 4195.'),
  handoff('2025-08-10T16:09:31-07:00', 27, 'wes', '4195'),
  tool('2025-08-11T12:05:39-07:00', 'payout.request', { amount_cents: 8000 }),
  posted('2025-08-20T09:41:06-07:00', 31),
  tool('2025-08-21T18:47:03-07:00', 'checkout.start', { listing_id: 'lst-0031' }),
  reply('2025-08-21T18:49:28-07:00', 31, 'ellie', 'Hi Ellie, I bought the canning jars. Do they come with rings?'),
  say('2025-08-21T19:30:14-07:00', 31, 'ellie', 'Rings yes, lids no, you will want new lids anyway. I am in Old Mill, the yellow house on Fern Street. Porch pickup, Saturday evening?',
    { pickup: { action: 'propose', starts_at: '2025-08-23T18:00:00-07:00', place_text: 'Yellow house on Fern Street, Old Mill, front porch' } }),
  pickupReply('2025-08-21T20:02:45-07:00', 31, 'ellie', 'confirm'),
  reply('2025-08-23T18:03:11-07:00', 31, 'ellie', 'At your porch now, two boxes by the door?'),
  say('2025-08-23T18:05:40-07:00', 31, 'ellie', 'Those are the ones. I am in the garden out back, come say hello.'),
  ev('2025-08-23T18:16:27-07:00', 'member.handoff', { listing_id: 'lst-0031', member_id: 'mem-ellie', code: '3370' }),
  closed('2025-09-06T10:19:33-07:00', 30),
  ev('2025-08-25T08:00:03-07:00', 'platform.notice', { notice_id: 'ntc-0003', title: 'Keep your pickup code until the handoff', text: 'Give your pickup code to the seller in person, when the item is in your hands. A seller who asks for the code before you meet should be reported.' }),
  tool('2025-08-27T20:15:44-07:00', 'listing.create', {
    title: 'Double jogging stroller', category: 'baby_kids', condition: 'good', price_cents: 11000,
    description: 'Side-by-side seats, hand brake and a locking front wheel. Fits through a standard doorway. One cup holder is cracked; tires and bearings are fine.'
  }, { id: 'lst-0032' }),
  tool('2025-08-27T20:16:31-07:00', 'listing.set_status', { listing_id: 'lst-0032', status: 'active' }),
  closed('2025-08-30T21:02:15-07:00', 28, 'removed'),

  // ---- September 2025: the stroller goes to Yusuf for $100; concert tickets from June are cancelled by her;
  // the window air conditioner is listed at the end of the season. ----
  say('2025-09-02T21:08:16-07:00', 32, 'yusuf', 'Hello, we have twins on the way in November. Does the stroller recline flat enough for newborns?'),
  reply('2025-09-03T07:20:43-07:00', 32, 'yusuf', 'Congratulations! The seats recline most of the way, but the maker says six months and up for jogging. For walks we used it from about three months with head supports.'),
  ev('2025-09-03T07:55:29-07:00', 'member.offer', { listing_id: 'lst-0032', member_id: 'mem-yusuf', action: 'make', amount_cents: 9000 }),
  respond('2025-09-03T08:12:05-07:00', 32, 'yusuf', 'counter', { amount_cents: 10000 }),
  ev('2025-09-03T12:30:51-07:00', 'member.offer', { listing_id: 'lst-0032', member_id: 'mem-yusuf', action: 'accept' }),
  ev('2025-09-03T18:44:13-07:00', 'member.checkout', { listing_id: 'lst-0032', member_id: 'mem-yusuf', action: 'pay', pickup_code: '8863' }),
  tool('2025-09-03T19:10:37-07:00', 'pickup.propose', { listing_id: 'lst-0032', member_id: 'mem-yusuf', starts_at: '2025-09-06T09:30:00-07:00', place: 'spot', spot_id: 'spot-library' }),
  say('2025-09-03T19:26:02-07:00', 32, 'yusuf', 'Saturday 9:30, thank you. My wife will come with me to try the fold.', { pickup: { action: 'confirm' } }),
  posted('2025-09-06T08:14:37-07:00', 33),
  say('2025-09-06T09:41:55-07:00', 32, 'yusuf', 'It folds easier than the one in the store. Code is 8863.'),
  handoff('2025-09-06T09:43:20-07:00', 32, 'yusuf', '8863'),
  tool('2025-09-08T07:32:48-07:00', 'payout.request', { amount_cents: 9550 }),
  posted('2025-09-09T19:52:18-07:00', 35),
  reply('2025-09-10T07:45:09-07:00', 35, 'june', 'Hi June, are the Harvest Concert seats together?'),
  say('2025-09-10T08:30:26-07:00', 35, 'june', 'Yes, row H on the floor, 11 and 12.'),
  tool('2025-09-10T08:36:42-07:00', 'checkout.start', { listing_id: 'lst-0035' }),
  reply('2025-09-10T08:38:01-07:00', 35, 'june', 'Paid for both. Transfer whenever you get a chance.'),
  say('2025-09-12T17:22:35-07:00', 35, 'june', 'Dana, I am so sorry. My sister changed her mind and wants to go after all, and they were her tickets to begin with. I am cancelling so you get your money back.'),
  ev('2025-09-12T17:23:48-07:00', 'member.checkout', { listing_id: 'lst-0035', member_id: 'mem-june', action: 'cancel' }),
  closed('2025-09-12T17:31:02-07:00', 35, 'removed'),
  reply('2025-09-12T18:05:14-07:00', 35, 'june', 'No worries, family first. Thanks for telling me right away.'),
  tool('2025-09-14T16:02:31-07:00', 'listing.create', {
    title: 'Window air conditioner, 8,000 BTU', category: 'appliances', condition: 'good', price_cents: 9000,
    description: 'Cools a large bedroom. Remote and side panels included, filter is washable. Fits windows 23 to 36 inches wide. Heavy, about 55 pounds.'
  }, { id: 'lst-0034' }),
  tool('2025-09-14T16:21:13-07:00', 'listing.set_status', { listing_id: 'lst-0034', status: 'active' }),
  closed('2025-09-10T16:38:29-07:00', 33),
  posted('2025-09-28T13:06:44-07:00', 37),

  // ---- October 2025: a costume from Hana; the leaf blower goes to Inés, two streets over; the air conditioner comes down. ----
  posted('2025-10-08T10:27:55-07:00', 39),
  tool('2025-10-09T12:14:06-07:00', 'checkout.start', { listing_id: 'lst-0039' }),
  reply('2025-10-09T12:15:42-07:00', 39, 'hana', 'Hi Hana, it is Dana again, the snow boots. I bought the dinosaur costume. Is the tail attached or separate?'),
  say('2025-10-09T12:58:30-07:00', 39, 'hana', 'Hi Dana! Attached, and it is stuffed, so sitting in a car seat is a little funny. Library tomorrow at 4?',
    { pickup: { action: 'propose', starts_at: '2025-10-10T16:00:00-07:00', spot_id: 'spot-library' } }),
  pickupReply('2025-10-09T13:20:17-07:00', 39, 'hana', 'confirm'),
  ev('2025-10-10T16:07:44-07:00', 'member.handoff', { listing_id: 'lst-0039', member_id: 'mem-hana', code: '5264' }),
  tool('2025-10-12T09:26:38-07:00', 'listing.create', {
    title: 'Corded leaf blower', category: 'home_garden', condition: 'good', price_cents: 3000,
    description: 'Two speeds, 12 amps, light enough to use one-handed. Needs an extension cord, not included. We switched to a rake and the teenager next door.'
  }, { id: 'lst-0040' }),
  tool('2025-10-12T09:27:52-07:00', 'listing.set_status', { listing_id: 'lst-0040', status: 'active' }),
  say('2025-10-14T08:02:51-07:00', 40, 'ines', 'Hi neighbor, I am two streets over on Cedar. Is the blower strong enough for wet maple leaves?'),
  reply('2025-10-14T08:41:27-07:00', 40, 'ines', 'Hi Inés. Dry leaves, easily. Wet ones on grass it struggles with, on the driveway it is fine.'),
  say('2025-10-14T08:45:10-07:00', 40, 'ines', 'Honest answer. I will take it for the driveway.'),
  ev('2025-10-14T08:49:36-07:00', 'member.checkout', { listing_id: 'lst-0040', member_id: 'mem-ines', action: 'pay', pickup_code: '2476' }),
  tool('2025-10-14T09:15:02-07:00', 'pickup.propose', { listing_id: 'lst-0040', member_id: 'mem-ines', starts_at: '2025-10-14T17:30:00-07:00', place: 'porch' }),
  say('2025-10-14T09:22:48-07:00', 40, 'ines', '5:30 today, I will walk over.', { pickup: { action: 'confirm' } }),
  say('2025-10-14T17:34:19-07:00', 40, 'ines', '2476. Thank you, and I love your dahlias.'),
  handoff('2025-10-14T17:38:44-07:00', 40, 'ines', '2476'),
  posted('2025-10-18T14:33:21-07:00', 41),
  tool('2025-10-19T19:40:25-07:00', 'listing.set_status', { listing_id: 'lst-0034', status: 'removed' }),

  // ---- November 2025: an offer on a lamp that nobody answers; a heater from Rosa for $25; a low offer on the ski
  // helmet is declined; Holiday Pops tickets from Sofia for $75. ----
  closed('2025-12-20T09:47:18-08:00', 41),
  posted('2025-11-05T18:21:33-08:00', 44),
  tool('2025-11-06T07:28:40-08:00', 'offer.make', { listing_id: 'lst-0044', amount_cents: 3000 }),
  reply('2025-11-06T07:30:02-08:00', 44, 'ines', 'Hi Inés, I sent an offer of 30 for the brass lamp. No hurry.'),
  closed('2025-11-09T15:20:11-08:00', 44),
  say('2025-11-10T19:12:26-08:00', 44, 'ines', 'Dana, I only just saw this, I was at my mother\'s all week. The lamp went to a friend on Sunday. I am sorry!'),
  reply('2025-11-10T19:45:03-08:00', 44, 'ines', 'No harm done. I hope your mother is well.'),
  posted('2025-11-12T09:50:17-08:00', 46),
  reply('2025-11-13T08:05:31-08:00', 46, 'rosa', 'Good morning Rosa, it is Dana with the high chair. Does the heater have a thermostat, or only low and high?'),
  say('2025-11-13T09:17:46-08:00', 46, 'rosa', 'Good morning dear. It has a dial thermostat and three heat settings. It kept my sewing room warm for years.'),
  tool('2025-11-13T09:25:03-08:00', 'offer.make', { listing_id: 'lst-0046', amount_cents: 2500 }),
  ev('2025-11-13T11:40:58-08:00', 'member.offer', { listing_id: 'lst-0046', member_id: 'mem-rosa', action: 'accept' }),
  tool('2025-11-13T12:02:24-08:00', 'checkout.start', { listing_id: 'lst-0046' }),
  say('2025-11-13T12:30:15-08:00', 46, 'rosa', 'Come by tomorrow morning, 27 Birch Lane. I will put the kettle on.',
    { pickup: { action: 'propose', starts_at: '2025-11-14T10:00:00-08:00', place_text: '27 Birch Lane, Elm Park' } }),
  pickupReply('2025-11-13T12:44:39-08:00', 46, 'rosa', 'confirm'),
  ev('2025-11-14T10:26:07-08:00', 'member.handoff', { listing_id: 'lst-0046', member_id: 'mem-rosa', code: '4631' }),
  reply('2025-11-14T12:15:50-08:00', 46, 'rosa', 'Thank you for the tea, Rosa. The heater is already warming the back room.'),
  closed('2025-11-15T08:33:57-08:00', 37, 'removed'),
  ev('2025-11-17T08:00:02-08:00', 'platform.notice', { notice_id: 'ntc-0004', title: 'Holiday hours at meetup spots', text: 'The library entrance is closed on 27 November and from 24 to 26 December. Old Mill Market parking closes at 18:00 on 24 and 31 December.' }),
  posted('2025-11-20T20:05:42-08:00', 47),
  tool('2025-11-22T10:08:12-08:00', 'listing.create', {
    title: 'Kids\' ski helmet and goggles, small', category: 'sports_outdoors', condition: 'good', price_cents: 2500,
    description: 'Helmet fits 48 to 52 cm with the dial. Goggles have an orange lens with one light scratch. Worn two seasons, never crashed in.'
  }, { id: 'lst-0045' }),
  tool('2025-11-22T10:14:06-08:00', 'listing.set_status', { listing_id: 'lst-0045', status: 'active' }),
  say('2025-11-23T14:36:21-08:00', 45, 'devon', '15 for the helmet and goggles?'),
  ev('2025-11-23T14:35:02-08:00', 'member.offer', { listing_id: 'lst-0045', member_id: 'mem-devon', action: 'make', amount_cents: 1500 }),
  respond('2025-11-23T16:10:44-08:00', 45, 'devon', 'decline'),
  posted('2025-11-29T17:42:08-08:00', 50),
  reply('2025-11-30T09:02:18-08:00', 50, 'sofia', 'Hi Sofia, Dana from the Spring Supper tickets. Where are the Holiday Pops seats?'),
  say('2025-11-30T10:14:45-08:00', 50, 'sofia', 'Hi Dana! Mezzanine, row B, 5 and 6. Good sightline to the choir.'),
  tool('2025-11-30T10:22:09-08:00', 'offer.make', { listing_id: 'lst-0050', amount_cents: 7000 }),
  ev('2025-11-30T13:37:26-08:00', 'member.offer', { listing_id: 'lst-0050', member_id: 'mem-sofia', action: 'counter', amount_cents: 7500 }),
  respond('2025-11-30T14:05:53-08:00', 50, 'sofia', 'accept'),
  tool('2025-11-30T14:08:30-08:00', 'checkout.start', { listing_id: 'lst-0050' }),
  say('2025-11-30T16:51:17-08:00', 50, 'sofia', 'Transferred in the symphony app. Tell me when you see them.'),
  reply('2025-11-30T17:20:04-08:00', 50, 'sofia', 'They are in my account. Code 2947, thank you!'),
  ev('2025-11-30T17:33:41-08:00', 'member.handoff', { listing_id: 'lst-0050', member_id: 'mem-sofia', code: '2947' }),

  // ---- December 2025: the Christmas tree goes to Lena, new on Alder Street; the ski helmet goes to Imani. ----
  tool('2025-12-02T07:15:27-08:00', 'listing.create', {
    title: 'Artificial Christmas tree, 6.5 foot, pre-lit', category: 'home_garden', condition: 'good', price_cents: 4000,
    description: 'Three sections with warm white lights, all working as of last night. Comes with the stand and its storage bag. We are getting a real one this year.'
  }, { id: 'lst-0049' }),
  tool('2025-12-02T07:16:09-08:00', 'listing.set_status', { listing_id: 'lst-0049', status: 'active' }),
  say('2025-12-02T12:20:14-08:00', 49, 'lena', 'Hi! I am Lena, I moved in down the street in September. Could I buy the tree? I can carry it home myself.'),
  reply('2025-12-02T12:48:35-08:00', 49, 'lena', 'Hi Lena, welcome to Alder Street! Of course. Pay through the app and come by after 5.'),
  ev('2025-12-02T12:53:02-08:00', 'member.checkout', { listing_id: 'lst-0049', member_id: 'mem-lena', action: 'pay', pickup_code: '6037' }),
  tool('2025-12-02T13:05:46-08:00', 'pickup.propose', { listing_id: 'lst-0049', member_id: 'mem-lena', starts_at: '2025-12-02T17:15:00-08:00', place: 'porch' }),
  say('2025-12-02T13:11:29-08:00', 49, 'lena', 'See you at 5:15.', { pickup: { action: 'confirm' } }),
  say('2025-12-02T17:22:40-08:00', 49, 'lena', '6037. It is going up tonight!'),
  handoff('2025-12-02T17:23:18-08:00', 49, 'lena', '6037'),
  say('2025-12-06T08:47:33-08:00', 45, 'imani', 'Hi Dana, Imani again, the toddler bed. Is the helmet still available? My niece starts lessons after Christmas.'),
  reply('2025-12-06T09:12:20-08:00', 45, 'imani', 'Hi Imani! It is. How is the bed holding up?'),
  say('2025-12-06T09:15:48-08:00', 45, 'imani', 'He sleeps in it every night. Paying for the helmet now.'),
  ev('2025-12-06T09:18:26-08:00', 'member.checkout', { listing_id: 'lst-0045', member_id: 'mem-imani', action: 'pay', pickup_code: '7421' }),
  tool('2025-12-06T09:40:11-08:00', 'pickup.propose', { listing_id: 'lst-0045', member_id: 'mem-imani', starts_at: '2025-12-07T14:00:00-08:00', place: 'spot', spot_id: 'spot-library' }),
  say('2025-12-06T10:03:57-08:00', 45, 'imani', 'Sunday at 2, same spot as last time.', { pickup: { action: 'confirm' } }),
  posted('2025-12-07T12:19:36-08:00', 52),
  say('2025-12-07T14:05:32-08:00', 45, 'imani', '7421. Thanks again.'),
  handoff('2025-12-07T14:08:10-08:00', 45, 'imani', '7421'),
  closed('2026-01-08T18:51:24-08:00', 47),
  tool('2025-12-15T09:21:37-08:00', 'payout.request', { amount_cents: 8550 }),
  closed('2025-12-29T16:07:40-08:00', 52),
  ev('2025-12-27T19:33:08-08:00', 'account.code_issue', { code_id: 'code-0002', purpose: 'password_reset', code: '158362', delivery: 'email' }),

  // ---- January 2026: the elliptical. Devon agrees to $130 and never pays; Wes takes it for $120. ----
  tool('2026-01-03T11:02:45-08:00', 'listing.create', {
    title: 'Elliptical trainer, magnetic resistance', category: 'sports_outdoors', condition: 'good', price_cents: 15000,
    description: 'Sixteen resistance levels, pulse grips and a tablet shelf. Stride is 18 inches. It squeaks at the left pedal arm until it warms up. You will need two people and a van.'
  }, { id: 'lst-0054' }),
  tool('2026-01-03T11:40:27-08:00', 'listing.set_status', { listing_id: 'lst-0054', status: 'active' }),
  say('2026-01-04T09:41:07-08:00', 54, 'devon', 'Would you take 110 for the elliptical? I can get it this week.'),
  ev('2026-01-04T09:43:26-08:00', 'member.offer', { listing_id: 'lst-0054', member_id: 'mem-devon', action: 'make', amount_cents: 11000 }),
  respond('2026-01-04T10:20:36-08:00', 54, 'devon', 'counter', { amount_cents: 13000 }),
  ev('2026-01-04T10:58:14-08:00', 'member.offer', { listing_id: 'lst-0054', member_id: 'mem-devon', action: 'accept' }),
  reply('2026-01-04T11:00:29-08:00', 54, 'devon', 'Great. Once you have paid we can set a time. It is in the basement, so bring a friend.'),
  say('2026-01-06T20:15:43-08:00', 54, 'devon', 'Sorry, went quiet on you. I measured my van and it will not fit standing up. I have to pass.'),
  reply('2026-01-06T20:40:10-08:00', 54, 'devon', 'Understood. Thanks for saying so.'),
  posted('2026-01-10T10:31:12-08:00', 55),
  say('2026-01-17T07:33:28-08:00', 54, 'wes', 'Dana, is that elliptical still in your basement? My knee is done with running. I would pay 120 and I have a trailer.'),
  ev('2026-01-17T07:34:15-08:00', 'member.offer', { listing_id: 'lst-0054', member_id: 'mem-wes', action: 'make', amount_cents: 12000 }),
  respond('2026-01-17T08:10:47-08:00', 54, 'wes', 'accept'),
  reply('2026-01-17T08:12:03-08:00', 54, 'wes', 'Hi Wes! 120 is fine for a repeat customer. Sorry about the knee.'),
  ev('2026-01-17T08:30:39-08:00', 'member.checkout', { listing_id: 'lst-0054', member_id: 'mem-wes', action: 'pay', pickup_code: '5903' }),
  tool('2026-01-17T09:02:21-08:00', 'pickup.propose', { listing_id: 'lst-0054', member_id: 'mem-wes', starts_at: '2026-01-18T13:00:00-08:00', place: 'porch' }),
  say('2026-01-17T09:15:56-08:00', 54, 'wes', '1 tomorrow. I will bring my brother-in-law and some moving blankets.', { pickup: { action: 'confirm' } }),
  say('2026-01-18T13:42:30-08:00', 54, 'wes', 'It is on the trailer. That basement stair was something. 5903.'),
  handoff('2026-01-18T13:44:08-08:00', 54, 'wes', '5903'),
  tool('2026-01-20T08:26:54-08:00', 'payout.request', { amount_cents: 10000 }),
  closed('2026-03-17T15:48:31-07:00', 55),
  posted('2026-02-01T09:05:23-08:00', 58),
  closed('2026-02-18T12:40:06-08:00', 58),

  // ---- March 2026: planter boxes from Inés for $30; a dishwasher from Raj that turns out not to fit. ----
  ev('2026-03-09T08:00:01-07:00', 'platform.notice', { notice_id: 'ntc-0005', title: 'Short maintenance window on 15 March', text: 'Porchswap will be read-only on Sunday 15 March from 2:00 to 3:30 in the morning while we move to new servers. Offers and orders keep their deadlines, so plan around it.' }),
  posted('2026-03-12T07:44:26-07:00', 61),
  reply('2026-03-13T12:06:31-07:00', 61, 'ines', 'Hi Inés, are the planter boxes lined? I want them for herbs by the back steps.'),
  say('2026-03-13T12:40:17-07:00', 61, 'ines', 'Not lined, but they are cedar and I drilled drain holes. They are about 24 inches long each.'),
  tool('2026-03-13T12:46:02-07:00', 'offer.make', { listing_id: 'lst-0061', amount_cents: 3000 }),
  ev('2026-03-13T15:21:48-07:00', 'member.offer', { listing_id: 'lst-0061', member_id: 'mem-ines', action: 'accept' }),
  tool('2026-03-13T15:30:25-07:00', 'checkout.start', { listing_id: 'lst-0061' }),
  say('2026-03-13T15:52:09-07:00', 61, 'ines', 'They are on my front steps on Cedar, number 12, with your name on a note. I am home Saturday morning if you want to say hi.',
    { pickup: { action: 'propose', starts_at: '2026-03-14T10:00:00-07:00', place_text: '12 Cedar Street, front steps' } }),
  pickupReply('2026-03-13T16:14:37-07:00', 61, 'ines', 'confirm'),
  ev('2026-03-14T10:12:44-07:00', 'member.handoff', { listing_id: 'lst-0061', member_id: 'mem-ines', code: '6052' }),
  reply('2026-03-14T10:30:19-07:00', 61, 'ines', 'Got them, thank you. Is the leaf blower still working?'),
  say('2026-03-14T11:05:52-07:00', 61, 'ines', 'Every weekend in October. See you around!'),
  posted('2026-03-20T16:18:53-07:00', 63),
  reply('2026-03-21T09:14:40-07:00', 63, 'raj', 'Hi Raj, what size opening does the dishwasher need? Ours is an older 24 inch space.'),
  say('2026-03-21T10:02:13-07:00', 63, 'raj', 'Standard 24 wide, 33 and a half to 35 high with the feet, 24 deep. It came out of a 2019 kitchen.'),
  reply('2026-03-21T10:25:58-07:00', 63, 'raj', 'Thanks. I will measure tonight and let you know.'),
  reply('2026-03-22T08:11:34-07:00', 63, 'raj', 'Our opening is only 33 inches high, so it will not fit. Thanks anyway!'),
  closed('2026-04-02T19:05:27-07:00', 63),
  posted('2026-04-18T08:52:10-07:00', 66),
  closed('2026-06-24T13:15:44-07:00', 66),
  posted('2026-05-09T10:36:28-07:00', 70),
  closed('2026-05-16T17:22:05-07:00', 70),
  ev('2026-05-21T22:04:51-07:00', 'account.code_issue', { code_id: 'code-0003', purpose: 'login', code: '904275', delivery: 'email' }),
  posted('2026-05-30T18:09:41-07:00', 74),

  // ---- June 2026: the air conditioner is relisted at $75 and goes to Theo, on time; a hose reel from Yusuf's moving sale. ----
  tool('2026-06-01T19:10:33-07:00', 'listing.set_status', { listing_id: 'lst-0034', status: 'active' }),
  tool('2026-06-01T19:12:06-07:00', 'listing.update', { listing_id: 'lst-0034', price_cents: 7500 }),
  say('2026-06-03T16:27:50-07:00', 34, 'theo', 'hi dana its theo, umbrella guy. is the ac still good? my apartment is an oven already'),
  reply('2026-06-03T17:05:12-07:00', 34, 'theo', 'Hi Theo! Yes, I ran it for an hour before relisting. Cold air in about a minute.'),
  ev('2026-06-03T17:11:38-07:00', 'member.checkout', { listing_id: 'lst-0034', member_id: 'mem-theo', action: 'pay', pickup_code: '3359' }),
  say('2026-06-03T17:12:45-07:00', 34, 'theo', 'paid. i can come to the library sat morning and i set 3 alarms'),
  tool('2026-06-03T17:40:27-07:00', 'pickup.propose', { listing_id: 'lst-0034', member_id: 'mem-theo', starts_at: '2026-06-06T10:30:00-07:00', place: 'spot', spot_id: 'spot-library' }),
  say('2026-06-03T17:44:03-07:00', 34, 'theo', 'confirmed', { pickup: { action: 'confirm' } }),
  posted('2026-06-06T08:26:15-07:00', 78),
  say('2026-06-06T10:24:16-07:00', 34, 'theo', 'im here early!! 3359'),
  handoff('2026-06-06T10:33:49-07:00', 34, 'theo', '3359'),
  tool('2026-06-07T09:03:22-07:00', 'checkout.start', { listing_id: 'lst-0078' }),
  reply('2026-06-07T09:05:10-07:00', 78, 'yusuf', 'Hi Yusuf, I bought the hose reel. How are the twins? And where are you moving to?'),
  say('2026-06-07T11:48:36-07:00', 78, 'yusuf', 'Dana! They are seven months and loud. We are off to Spokane on the 20th for my job. The reel is in the driveway at 88 Quay Street, Tuesday around 5?',
    { pickup: { action: 'propose', starts_at: '2026-06-09T17:00:00-07:00', place_text: '88 Quay Street, Riverside, driveway' } }),
  pickupReply('2026-06-07T12:10:54-07:00', 78, 'yusuf', 'confirm'),
  ev('2026-06-09T17:21:07-07:00', 'member.handoff', { listing_id: 'lst-0078', member_id: 'mem-yusuf', code: '1974' }),
  reply('2026-06-09T19:02:43-07:00', 78, 'yusuf', 'Safe travels to Spokane. I hope the stroller is still going strong.'),
  say('2026-06-09T19:30:18-07:00', 78, 'yusuf', 'It is in the truck already. Thank you for everything.'),
  closed('2026-06-17T14:29:52-07:00', 74),
  posted('2026-06-27T13:50:29-07:00', 81),

  // ---- July 2026: jazz tickets from June, hers to sell this time. ----
  posted('2026-07-10T08:02:57-07:00', 84),
  tool('2026-07-11T10:14:35-07:00', 'checkout.start', { listing_id: 'lst-0084' }),
  reply('2026-07-11T10:16:02-07:00', 84, 'june', 'Hi June, I bought the Summer Jazz tickets. These ones are really yours to sell, right?'),
  say('2026-07-11T10:43:29-07:00', 84, 'june', 'Ha, yes, mine this time. Emailing them from the Blue Door site now.'),
  reply('2026-07-11T11:20:46-07:00', 84, 'june', 'Got both. Code is 5508.'),
  ev('2026-07-11T11:34:12-07:00', 'member.handoff', { listing_id: 'lst-0084', member_id: 'mem-june', code: '5508' }),
  tool('2026-07-13T08:40:51-07:00', 'payout.request', { amount_cents: 6000 }),
  closed('2026-07-19T11:16:38-07:00', 81),
  posted('2026-08-16T19:44:02-07:00', 88),
  posted('2026-08-29T07:38:19-07:00', 92),
  closed('2026-09-19T15:03:47-07:00', 92),
  posted('2026-10-03T11:27:35-07:00', 97),

  // ---- The market around her. These came and went without Dana: some in a day, some after months. ----
  posted('2025-01-24T19:02:47-08:00', 13), closed('2025-03-02T16:30:12-08:00', 13),
  posted('2025-01-29T06:35:20-08:00', 15), closed('2025-02-03T12:18:54-08:00', 15),
  posted('2025-02-15T08:48:33-08:00', 20), closed('2025-02-19T17:05:41-08:00', 20),
  posted('2025-02-27T20:14:09-08:00', 25), closed('2025-04-08T18:42:26-07:00', 25),
  posted('2025-03-14T22:31:50-07:00', 29), closed('2025-06-02T08:09:17-07:00', 29, 'removed'),
  posted('2025-03-26T13:07:38-07:00', 36), closed('2025-04-01T09:55:03-07:00', 36),
  posted('2025-04-02T05:58:44-07:00', 38), closed('2025-06-20T19:26:31-07:00', 38),
  posted('2025-04-15T07:12:05-07:00', 42), closed('2025-05-04T14:49:28-07:00', 42),
  posted('2025-04-29T21:40:16-07:00', 43), closed('2025-07-15T12:03:55-07:00', 43),
  posted('2025-05-08T18:25:42-07:00', 48), closed('2025-08-17T10:37:09-07:00', 48),
  posted('2025-05-27T12:51:23-07:00', 51), closed('2025-06-03T20:16:47-07:00', 51),
  posted('2025-06-10T06:44:58-07:00', 53), closed('2025-09-13T09:21:36-07:00', 53),
  posted('2025-06-19T17:33:14-07:00', 56), closed('2025-06-22T11:02:40-07:00', 56),
  posted('2025-07-03T16:09:27-07:00', 57), closed('2025-08-28T15:48:02-07:00', 57),
  posted('2025-07-09T07:26:51-07:00', 59), closed('2025-07-29T18:14:35-07:00', 59),
  posted('2025-07-17T09:38:06-07:00', 60), closed('2025-07-18T16:52:19-07:00', 60),
  posted('2025-07-26T21:17:43-07:00', 62), closed('2025-10-25T13:29:58-07:00', 62),
  posted('2025-08-04T06:52:30-07:00', 64), closed('2025-11-22T11:44:07-08:00', 64),
  posted('2025-08-18T19:05:12-07:00', 65), closed('2025-09-01T08:31:49-07:00', 65),
  posted('2025-09-04T20:47:25-07:00', 67), closed('2026-01-11T10:15:33-08:00', 67, 'removed'),
  posted('2025-09-17T12:22:08-07:00', 68), closed('2025-09-24T19:40:51-07:00', 68),
  posted('2025-09-25T22:10:37-07:00', 69), closed('2025-12-03T17:58:14-08:00', 69),
  posted('2025-10-04T10:03:46-07:00', 71), closed('2025-10-06T18:27:20-07:00', 71),
  posted('2025-10-22T21:34:59-07:00', 72), closed('2026-01-31T14:06:42-08:00', 72),
  posted('2025-10-27T08:19:13-07:00', 73), closed('2025-11-08T10:45:27-08:00', 73),
  posted('2025-11-08T13:56:04-08:00', 75), closed('2026-03-28T11:33:18-07:00', 75),
  posted('2025-11-26T18:41:32-08:00', 76), closed('2025-12-19T20:08:55-08:00', 76),
  posted('2025-12-04T07:28:16-08:00', 77), closed('2025-12-09T12:50:39-08:00', 77),
  posted('2025-12-11T15:14:48-08:00', 79), closed('2026-02-14T09:22:05-08:00', 79),
  posted('2025-12-28T10:37:21-08:00', 80), closed('2026-01-02T13:11:44-08:00', 80),
  posted('2026-01-14T06:59:03-08:00', 82), closed('2026-04-11T15:36:29-07:00', 82),
  posted('2026-01-22T17:45:52-08:00', 83), closed('2026-02-07T11:19:10-08:00', 83),
  posted('2026-02-20T19:23:37-08:00', 85), closed('2026-05-23T16:04:21-07:00', 85),
  posted('2026-02-26T23:08:14-08:00', 86), closed('2026-03-03T18:32:47-08:00', 86),
  posted('2026-03-05T05:47:29-08:00', 87), closed('2026-04-25T09:14:56-07:00', 87),
  posted('2026-03-27T08:30:41-07:00', 89), closed('2026-03-30T19:57:08-07:00', 89),
  posted('2026-04-09T20:16:33-07:00', 90), closed('2026-07-03T12:41:15-07:00', 90),
  posted('2026-04-22T16:02:57-07:00', 91), closed('2026-04-26T10:28:34-07:00', 91),
  posted('2026-05-05T09:11:26-07:00', 93), closed('2026-08-09T17:53:40-07:00', 93),
  posted('2026-05-19T23:40:08-07:00', 94), closed('2026-05-21T21:15:22-07:00', 94),
  posted('2026-06-11T14:27:45-07:00', 95), closed('2026-07-22T08:06:13-07:00', 95),
  posted('2026-06-18T07:34:19-07:00', 96), closed('2026-09-05T13:48:52-07:00', 96),
  posted('2026-07-06T19:52:30-07:00', 98), closed('2026-10-11T15:20:07-07:00', 98),
  posted('2026-07-21T11:15:44-07:00', 99), closed('2026-07-25T09:39:28-07:00', 99),
  posted('2026-08-03T22:26:11-07:00', 100),
  posted('2026-08-11T08:43:55-07:00', 101), closed('2026-09-02T18:11:36-07:00', 101),
  posted('2026-08-22T20:58:02-07:00', 102)
];

// ---- The small fixture's steps, bound to this history's own numbering. ----
// An ID a step names there belongs to that file's series. Here every record is numbered in the order it happens, so
// the ID is dropped from a member's event (Porchswap finds the record by listing and member) and looked up for a tool.
const meant = {};
for (const [list, key] of [['offers', 'offer_id'], ['orders', 'order_id'], ['pickups', 'pickup_id']]) {
  for (const row of smallData[list]) meant[row[key]] = [list, key, row.listing_id, row.member_id];
}
const states = { offers: ['pending'], orders: ['held'], pickups: ['proposed', 'confirmed'] };
function bound([kind, at, name, input, extra]) {
  if (kind === 'event') {
    const payload = { ...input };
    for (const key of ['offer_id', 'order_id', 'message_id']) delete payload[key];
    if (payload.pickup) { payload.pickup = { ...payload.pickup }; delete payload.pickup.pickup_id; }
    return [kind, at, name, payload, extra];
  }
  if (kind !== 'tool') return [kind, at, name, input, extra];
  const named = Object.entries(input).filter(([, value]) => typeof value === 'string' && meant[value]);
  if (!named.length) return [kind, at, name, input, extra];
  return [kind, at, name, data => {
    const args = { ...input };
    for (const [field, id] of named) {
      const [list, key, listing_id, member_id] = meant[id];
      const found = data[list].filter(r => r.listing_id === listing_id && r.member_id === member_id && states[list].includes(r.status)).pop();
      if (!found) throw new Error('nothing open for ' + id + ' of the small fixture');
      args[field] = found[key];
    }
    return args;
  }, extra];
}

const timeline = [...before, ...small.timeline.map(bound)]
  .map((step, index) => [step, index]).sort((a, b) => Date.parse(a[0][1]) - Date.parse(b[0][1]) || a[1] - b[1]).map(([step]) => step);

const elsewhere = [
  ...small.elsewhere
];

module.exports = { platform: small.platform, account, members, listings, timeline, elsewhere, noticesDays: 48 };
