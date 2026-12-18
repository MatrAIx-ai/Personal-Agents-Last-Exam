'use strict';
const { ms, localParts, MINUTE } = require('../src/time.cjs');

const RATINGS = [
  [5, 'hot_on_time', ['on_time', 'hot']], [5, 'as_ordered', 'as_ordered'], [4, 'little_late', 'a_little_late'], [4, 'packaging'], [5, null], [4, null], [5, null],
  [5, 'courier', 'quick'], [4, 'portions'], [5, 'usual', 'usual'], [4, 'spice', 'spice'], [3, 'late', 'late'],
  [5, 'evening', 'evening'], [4, null], [5, 'household', 'household'], [3, null], [4, 'value'], [5, 'early', 'early'],
  [4, 'fresh'], [3, 'cold_sides', 'sides'], [5, 'enjoyed'], [4, 'salty'], [5, 'still_warm', 'hot'],
  [4, 'neat'], [2, 'lukewarm', 'hot'], [5, 'quick_lunch', 'quick_lunch'], [4, 'smaller', 'repeat_dish'],
];
const LOW = [[2, 'missing', 'missing'], [3, 'missing_refunded', 'missing_refunded'], [2, 'wrong', 'wrong'], [3, 'rest_good'], [1, null]];

const TEXTS = {
  hot_on_time: [
    ['Tacos showed up hot and right when the app said, with plenty of guacamole on top.', ['has:mi-19', 'opt:op-34']],
    ['Right on time and still hot. The burrito was packed and the chips were salty in a good way.', ['has:mi-20', 'has:mi-22']],
    ['Late-night beef noodle soup, steaming and on time. Exactly what I needed.', ['late_night', 'has:mi-8']],
    ['Lunch was here on the dot. Elote still warm, tacos great.', ['lunch', 'has:mi-23', 'has:mi-19']],
    ['Came when promised and everything was hot.'],
    ['Hot food, right on schedule.'],
  ],
  as_ordered: [
    ['Two berry chia puddings and two butter croissants, exactly what I ordered. The berries were still fresh.', ['two:mi-29', 'two:mi-25']],
    ['Order was spot on. Pistachio croissants were fresh and the berries on the chia pudding were sweet.', ['two:mi-28', 'has:mi-29']],
    ['Everything was right, and they did not hold back on the heat when I picked hot for the pad thai.', ['has:mi-1', 'opt:op-3']],
    ['Bacon on both sandwiches like I asked, and nothing missing.', ['two:mi-26', 'opt:op-40']],
    ['Exactly what I ordered, every item accounted for.'],
    ['Every item was right. Great service.'],
  ],
  little_late: [
    ['A few minutes behind the estimate, but the food was worth the wait.'],
    ['Slightly late, but everything tasted good.'],
  ],
  packaging: [
    ['Burrito was great, but the foil had torn and it got messy at my desk.', ['office', 'has:mi-20']],
    ['The smoked salmon sandwiches were tasty. One lemonade lid had popped off in the bag.', ['two:mi-26', 'opt:op-41', 'has:mi-30']],
    ['Biryani was excellent, though the butter chicken container leaked a little into the bag.', ['has:mi-35', 'has:mi-31']],
    ['Both iced coffees had leaked into the bag, which was a shame because the food was lovely.', ['two:mi-6']],
    ['Tasty, but the packaging could be sturdier.'],
    ['Food was good. One container was dented when it arrived.'],
  ],
  courier: [
    ['Quick delivery and a very polite courier.'],
    ['The courier was friendly and fast.'],
  ],
  portions: [
    ['Plenty of extra tofu in the pad thai, and the curry alone was enough for two.', ['has:mi-1', 'opt:op-6', 'has:mi-2']],
    ['Big portions. Between the burrito, tacos and quesadilla we had leftovers for lunch the next day.', ['has:mi-20', 'has:mi-19', 'has:mi-21']],
    ['It came later than estimated, but the pad thai was big enough to keep me going all afternoon.', ['late', 'lunch', 'has:mi-1']],
    ['Generous portions, we had leftovers.'],
    ['Good food and plenty of it.'],
  ],
  usual: [
    ['Our go-to Thai order, and the Malaysian curry was perfect again.', ['again:mi-2']],
    ['My regular lunch burrito, as good as ever.', ['lunch', 'again:mi-20']],
    ['Burrito and elote, my usual pick here, and still great.', ['has:mi-20', 'has:mi-23']],
    ['One of our regular spots and it never lets us down.'],
    ['We order here a lot and it is always good.'],
  ],
  spice: [
    ['They got the spice level exactly right.'],
    ['Just the right amount of heat.'],
  ],
  late: [
    ['Well past the estimate, and the beef noodle soup had cooled a little. The dumplings were still good.', ['has:mi-8', 'has:mi-9']],
    ['Arrived well after the estimate.'],
    ['The food was fine, but the wait was longer than promised.'],
  ],
  evening: [
    ['A great night in. The pan-fried dumplings were crisp on the bottom and the Szechuan wontons had real heat.', ['has:mi-9', 'opt:op-19', 'has:mi-7', 'opt:op-16']],
    ['The ube pudding was the best part of a quiet dinner at home, and both bowls of tom yum disappeared fast.', ['home', 'has:mi-5', 'two:mi-3']],
    ['Vegetable dumplings and a shrimp Malaysian curry after a long day. Just right.', ['has:mi-4', 'has:mi-2', 'opt:op-12']],
    ['The Greek salad was crunchy, the hummus smooth, and there was plenty to share over a slow dinner.', ['has:mi-17', 'has:mi-16']],
    ['Easy dinner at the end of the day, and it all hit the spot.'],
    ['Nice relaxed evening meal.'],
  ],
  household: [
    ['Everyone at home was happy, and the vegetable dumplings went first.', ['has:mi-4']],
    ['A little late, but the whole family loved it, especially the Vietnamese iced coffee.', ['late', 'has:mi-6']],
    ['Big hit with everyone at home.'],
    ['The whole household enjoyed this one.'],
  ],
  value: [
    ['Fair price for two butter chickens.', ['two:mi-31']],
    ['Good value for a night in, and the scallion pancake is a must.', ['home', 'evening', 'has:mi-10']],
    ['Fair price for what you get.'],
    ['Decent value, would order again.'],
  ],
  early: [
    ['Arrived a few minutes before the estimate.'],
    ['Here earlier than expected, and still hot.', ['hot']],
  ],
  fresh: [
    ['Everything tasted fresh, and the salmon was the highlight.', ['has:mi-15']],
    ['The mozzarella sandwich was fresh and the butter croissant was flaky. Well packed too.', ['has:mi-27', 'has:mi-25']],
    ['Tasted fresh and arrived in good shape.'],
    ['Fresh ingredients, nicely packed.'],
    ['Everything tasted like it had just been made.'],
  ],
  cold_sides: [
    ['Biryani good, naan cold and stiff.', ['has:mi-35', 'has:mi-33']],
    ['Mains were fine, but the sides had gone cold.'],
    ['Main dish was good. The side was cold.'],
  ],
  enjoyed: [
    ['The beef in the noodle soup was so tender, and the kung po chicken had a good kick.', ['has:mi-8', 'has:mi-11']],
    ['Flaky croissant and a fresh lemonade. Lovely start to the morning.', ['morning', 'has:mi-25', 'has:mi-30']],
    ['Loved the quesadilla. So much cheese.', ['has:mi-21']],
    ['Salsa verde on the chicken tacos is so good. Ordering these again soon.', ['has:mi-19', 'opt:op-30']],
    ['Really good meal, no complaints at all.'],
    ['Everything tasted great.'],
  ],
  salty: [
    ['The chole was a bit salty for me, but the butter chicken was excellent.', ['has:mi-32', 'has:mi-31']],
    ['The garlic vegetables were on the salty side. The dumplings made up for it.', ['has:mi-12', 'has:mi-9']],
    ['Pad thai was a touch salty this time. The curry was spot on.', ['has:mi-1', 'has:mi-2']],
    ['The chips were really salty, but the habanero salsa on the tacos was fantastic.', ['has:mi-22', 'has:mi-19', 'opt:op-32']],
    ['A little too much salt, otherwise great.'],
    ['Good meal, though one dish was on the salty side.'],
  ],
  still_warm: [
    ['The tom yum was still steaming when I opened it at my desk.', ['office', 'has:mi-3']],
    ['The samosas were still warm and crisp.', ['has:mi-34']],
    ['Malaysian curry was still hot, and the tofu had soaked up the sauce nicely.', ['has:mi-2', 'opt:op-11']],
    ['The house platter held its heat, and the garlic sauce was great. Baklava was a nice finish.', ['has:mi-13', 'opt:op-23', 'has:mi-18']],
    ['Everything was still warm when it got here.'],
    ['Food arrived nice and hot.'],
  ],
  neat: [
    ['Took a little longer than expected, but the pistachio croissants arrived without a crumb out of place.', ['late', 'two:mi-28']],
    ['Guacamole and salsa were sealed tight and nothing spilled. The elote was good too.', ['has:mi-22', 'has:mi-23']],
    ['Packed neatly, and the hummus did not leak at all.', ['has:mi-16']],
    ['Not a drop of the lemonade spilled, and the mozzarella sandwich with extra cheese was fresh.', ['has:mi-30', 'has:mi-27', 'opt:op-43']],
    ['Packed with care, nothing spilled.'],
    ['Neatly packed and everything in good shape.'],
    ['Well packed, and every lid stayed on.'],
  ],
  lukewarm: [
    ['The Szechuan wontons were lukewarm and had gone a bit soggy.', ['has:mi-7']],
    ['Pad thai was barely warm and the noodles had clumped together.', ['has:mi-1']],
    ['Lukewarm beef noodle soup, with soft, overcooked noodles.', ['has:mi-8']],
    ['Only lukewarm by the time it got here.'],
    ['Everything had cooled down and gone a bit soggy.'],
  ],
  quick_lunch: [
    ['Quick lunch at my desk, no fuss.'],
    ['Fast and easy on a busy workday.'],
  ],
  smaller: [
    ['The pistachio croissant felt smaller than last time, but it was still very good.', ['again:mi-28']],
    ['Tasty as always, though the burrito seemed a bit smaller than usual.', ['again:mi-20']],
    ['Quesadillas were good, but the portion looked smaller than the last order.', ['two:mi-21', 'again:mi-21']],
    ['Good food. The pad thai portion has shrunk a little since last time.', ['again:mi-1']],
    ['Good, but the portions felt smaller than before.'],
    ['Still tasty, just a little less food than the last order.'],
  ],
  missing: [
    ['An item was missing from the bag.'],
    ['Part of the order never made it to us.'],
  ],
  missing_refunded: [
    ['Something was missing, but the refund came through quickly.'],
    ['Missing an item. Refunded fast, and the rest was good.'],
  ],
  wrong: [
    ['Got someone else\'s noodles instead of my pad thai. The curry was fine.', ['wrong:mi-1', 'has:mi-2']],
    ['The vegetable dumplings in the bag were not ours. The Malaysian curry was good, but it was a disappointing order.', ['wrong:mi-4', 'has:mi-2']],
    ['Received the wrong dumplings. The refund came through, but it still took the shine off dinner.', ['wrong:mi-9', 'refunded', 'evening']],
    ['One of the dishes was not what I ordered.'],
    ['Wrong item in the bag, which was frustrating.'],
  ],
  rest_good: [
    ['Had a problem with one dish, but the rest was good.'],
    ['One item was not right. Everything else was fine.'],
  ],
};

const HOT = {
  'mi-1': 'Pad Thai', 'mi-2': 'Malaysian Curry', 'mi-3': 'Tom Yum Soup', 'mi-7': 'Szechuan Wonton W.shrimp&Pork', 'mi-8': 'Beef Stew Noodle Soup', 'mi-9': 'Pork & Chive Dumpling',
  'mi-10': 'Scallion Pancake', 'mi-11': 'Kung Po Chicken', 'mi-12': 'Sauteed Chinese Seasonal Vegetable With Fresh Garlic', 'mi-13': 'House Platter', 'mi-14': 'Pita', 'mi-15': "I'll Have the Salmon.",
  'mi-19': 'Specialty Chicken Taco', 'mi-20': 'Regular Burrito', 'mi-21': 'Cheese Quesadilla', 'mi-23': 'Elote',
  'mi-31': 'Butter Chicken', 'mi-32': 'Chole Punjabi', 'mi-33': 'Garlic Naan', 'mi-34': 'Samosa', 'mi-35': 'Lamb Biryani',
  'mi-37': 'Pad See Ew', 'mi-38': 'Spiced Pepper Wings', 'mi-39': 'Wonton Noodle Soup', 'mi-40': 'Ma Po Tofu', 'mi-42': 'Vegetarian Hot And Sour Soup', 'mi-44': 'Enchilada Platter',
  'mi-45': 'Rice', 'mi-47': 'Saag Paneer', 'mi-48': 'Onion Pakora',
};
const HOUSEHOLD = ['For Sam', 'Sam', 'For Alex', 'Alex', 'Kids', 'Grandma'];
const HOT_SIDES = { 'mi-9': 'Pork & Chive Dumpling', 'mi-10': 'Scallion Pancake', 'mi-23': 'Elote', 'mi-33': 'Garlic Naan', 'mi-34': 'Samosa', 'mi-38': 'Spiced Pepper Wings', 'mi-45': 'Rice', 'mi-48': 'Onion Pakora' };
const claimsOf = entry => [].concat(entry[2] || []);
const textClaims = variant => [].concat(variant[1] || []);

const CLAIMS = {
  hot: c => c.hot,
  on_time: c => !c.delayed && c.lateness <= 5,
  early: c => !c.delayed && c.lateness <= -2,
  quick: c => !c.delayed && c.lateness <= 0,
  quick_lunch: c => c.office && c.lunch && !c.delayed && c.lateness <= 0,
  a_little_late: c => c.lateness > 5 && c.lateness <= 25,
  late: c => c.lateness > 5,
  as_ordered: c => !c.changed,
  usual: c => c.earlier >= 3,
  repeat_dish: c => c.repeat,
  spice: c => c.spice,
  household: c => c.home && c.household,
  evening: c => c.evening,
  sides: c => c.hotSide && c.live > 1,
  missing: c => c.reported.includes('missing'),
  missing_refunded: c => c.reported.includes('missing') && c.refunded,
  wrong: c => c.reported.includes('wrong'),
  refunded: c => c.refunded,
  lunch: c => c.lunch,
  office: c => c.office,
  home: c => c.home,
  morning: c => c.morning,
  late_night: c => c.lateNight,
};
const ITEM_CLAIMS = {
  has: (c, id) => c.items.has(id),
  two: (c, id) => (c.quantities.get(id) || 0) >= 2,
  opt: (c, id) => c.options.has(id),
  again: (c, id) => c.items.has(id) && c.before.has(id),
  missing: (c, id) => c.missing.has(id),
  wrong: (c, id) => c.wrong.has(id),
};
function known(claim) {
  const i = claim.indexOf(':');
  return i < 0 ? Object.hasOwn(CLAIMS, claim) : Object.hasOwn(ITEM_CLAIMS, claim.slice(0, i)) && claim.length > i + 1;
}
function test(claim, c) {
  if (!known(claim)) throw Error('Unknown rating claim ' + claim + '.');
  const i = claim.indexOf(':');
  return i < 0 ? CLAIMS[claim](c) : ITEM_CLAIMS[claim.slice(0, i)](c, claim.slice(i + 1));
}
const fits = (claims, c) => claims.every(k => test(k, c));

const VARIANTS = new Map();
for (const [kind, list] of Object.entries(TEXTS)) for (const variant of list) {
  if (VARIANTS.has(variant[0])) throw Error('The rating text "' + variant[0] + '" is listed twice.');
  VARIANTS.set(variant[0], { kind, claims: textClaims(variant) });
}
const kindOf = text => (VARIANTS.get(text) || { kind: undefined }).kind;

function context(seed, order, ratedAt) {
  const rest = seed.restaurants.find(r => r.id === order.restaurant_id);
  const address = seed.addresses.find(a => a.id === order.address_id);
  const travel = rest.zones.find(z => z.zone_id === address.zone_id).travel_minutes;
  const promised = order.mode === 'scheduled' ? ms(order.delivery_at) : ms(order.placed_at) + (rest.prep_minutes + travel) * MINUTE;
  const before = (o, t) => o.id !== order.id && o.restaurant_id === order.restaurant_id && o.delivered_at && ms(o.delivered_at) < t;
  const items = new Set(order.lines.map(l => l.item_id));
  const dishes = new Map(seed.dishes.map(d => [d.id, d]));
  const delivered = localParts(ms(order.delivered_at), seed.time_zone).minutes;
  const arrived = order.lines.filter(l => !l.removed && !l.report);
  const quantities = new Map();
  for (const l of arrived) quantities.set(l.item_id, (quantities.get(l.item_id) || 0) + l.quantity);
  const reportedAs = kind => new Set(order.lines.filter(l => l.report && l.report.kind === kind).map(l => l.item_id));
  return {
    lateness: (ms(order.delivered_at) - promised) / MINUTE,
    delayed: order.timeline.some(t => t.note.startsWith('Delayed')),
    office: address.label === 'Office',
    home: address.label === 'Home',
    lunch: localParts(ms(order.placed_at), seed.time_zone).minutes < 15 * 60,
    evening: delivered >= 17 * 60,
    morning: delivered < 11 * 60,
    lateNight: delivered >= 22 * 60 || delivered < 4 * 60,
    changed: order.lines.some(l => l.removed || l.report),
    earlier: seed.orders.filter(o => before(o, ms(ratedAt))).length,
    repeat: seed.orders.some(o => before(o, ms(order.placed_at)) && o.lines.some(l => items.has(l.item_id))),
    spice: order.lines.some(l => l.options.some(x => dishes.get(l.item_id).option_groups.some(g => /spice/i.test(g.name) && g.options.some(o => o.id === x.id)))),
    household: order.lines.some(l => HOUSEHOLD.includes(l.label)),
    hot: order.lines.some(l => !l.removed && HOT[l.item_id]),
    hotSide: order.lines.some(l => !l.removed && HOT_SIDES[l.item_id]),
    live: order.lines.filter(l => !l.removed).length,
    reported: order.lines.filter(l => l.report).map(l => l.report.kind),
    refunded: order.refunds.some(r => r.reason === 'line_reported' && r.amount_cents > 0),
    items: new Set(arrived.map(l => l.item_id)),
    quantities,
    options: new Set(arrived.flatMap(l => l.options.map(x => x.id))),
    before: new Set(seed.orders.filter(o => before(o, ms(order.placed_at))).flatMap(o => o.lines.map(l => l.item_id))),
    missing: reportedAs('missing'),
    wrong: reportedAs('wrong'),
  };
}

const MAX_REPEAT = 4, MAX_NEGATIVE = 3, MAX_TEXT = 1;
const cap = stars => stars <= 2 ? MAX_NEGATIVE : MAX_REPEAT;
function textUses(seed) {
  const counts = new Map();
  for (const o of seed.orders) if (o.rating && o.rating.text) counts.set(o.rating.text, (counts.get(o.rating.text) || 0) + 1);
  return counts;
}
function uses(seed) {
  const counts = new Map();
  for (const [text, n] of textUses(seed)) { const kind = kindOf(text); if (kind) counts.set(kind, (counts.get(kind) || 0) + n); }
  return counts;
}

function spare(seed, order, ratedAt, kind) {
  const c = context(seed, order, ratedAt), used = textUses(seed);
  return TEXTS[kind].some(variant => fits(textClaims(variant), c) && (used.get(variant[0]) || 0) < MAX_TEXT);
}

function eligible(seed, order, ratedAt) {
  const c = context(seed, order, ratedAt), used = uses(seed);
  return (c.reported.length ? LOW : RATINGS).filter(entry => claimsOf(entry).every(k => test(k, c))
    && (entry[1] === null || ((used.get(entry[1]) || 0) < cap(entry[0]) && spare(seed, order, ratedAt, entry[1]))));
}

function comment(seed, order, ratedAt, kind) {
  const c = context(seed, order, ratedAt), used = textUses(seed);
  const open = TEXTS[kind].filter(variant => fits(textClaims(variant), c));
  const chosen = open.find(([text]) => (used.get(text) || 0) < MAX_TEXT);
  if (!chosen) throw Error('No rating text of kind ' + kind + ' is left for order ' + order.id + '.');
  return chosen[0];
}

function repeated(seed) {
  const all = [...RATINGS, ...LOW];
  const kinds = [...uses(seed)].filter(([kind, n]) => n > cap(all.find(e => e[1] === kind)[0])).map(([kind, n]) => kind + ' (' + n + ')');
  const texts = [...textUses(seed)].filter(([, n]) => n > MAX_TEXT).map(([text, n]) => text + ' (' + n + ')');
  return [...kinds, ...texts];
}

function holds(seed, order) {
  if (!order.rating) return true;
  const c = context(seed, order, order.rating.at);
  const variant = order.rating.text === null ? null : VARIANTS.get(order.rating.text);
  if (variant === undefined) return false;
  const kind = variant ? variant.kind : null;
  const entry = (c.reported.length ? LOW : RATINGS).find(([stars, k]) => stars === order.rating.stars && k === kind);
  return !!entry && claimsOf(entry).every(k => test(k, c)) && (!variant || fits(variant.claims, c));
}

module.exports = { RATINGS, LOW, TEXTS, CLAIMS, ITEM_CLAIMS, HOT, HOT_SIDES, claimsOf, textClaims, known, test, fits, kindOf, MAX_REPEAT, MAX_NEGATIVE, MAX_TEXT, context, eligible, comment, spare, holds, repeated, textUses };
