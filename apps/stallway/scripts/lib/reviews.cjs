'use strict';
// Reviews are invented: sentences written per kind of product, joined by the seeded generator. No text comes from a real shop.
const GROUP = {sofas: 'seat', chairs: 'seat', ottomans: 'seat', stools: 'seat', beds: 'bed', headboards: 'bed', tables: 'case', desks: 'case', storage: 'case', 'floor-lamps': 'lamp', 'table-lamps': 'lamp', 'wall-lights': 'fixture', 'ceiling-lights': 'fixture', rugs: 'rug', 'wall-art': 'art', mirrors: 'mirror', clocks: 'clock',
  vases: 'pot', planters: 'pot', pillows: 'pillow', throws: 'throw', sheets: 'linen', bedding: 'linen', towels: 'towel', 'outdoor-furniture': 'outdoor', 'outdoor-cushions': 'cushion', 'womens-shoes': 'shoe', 'mens-shoes': 'shoe', bags: 'bag', rings: 'ring', earrings: 'jewel', necklaces: 'jewel', bracelets: 'jewel'};
const lines = s => s.trim().split('\n').map(x => x.trim()).filter(Boolean);
const BANK = {
  seat: {good: lines(`
    Firmer than I expected for the first week, then it settled into something I look forward to.
    The seat is deep enough that I can tuck my feet up, and I am not short.
    My back has stopped complaining about movie night.
    The stitching is straight everywhere, including underneath where nobody looks.
    It has survived two kids, one dog and a glass of grape juice.
    The legs were the only thing to attach and that took five minutes.
    It looks more expensive in the room than it does on the page.
    No wobble at all, even on our old uneven floor.
    The fabric does not grab cat hair, which was the whole point.
    My father-in-law fell asleep on it within ten minutes, his highest honor.
    We measured twice and it fit the alcove with an inch to spare.
    Still looks new after eight months of daily use.
    The height is right for getting up without a push.
    Heavier than it looks, in a good way.`), mixed: lines(`
    Comfortable, but the cushions need turning every week or they go flat at the front.
    Nice shape. The seat is shallower than the pictures suggest.
    Good piece, though one foot needed a felt pad to sit level.
    I like it, but it shows every crumb.
    Sturdy frame, slightly scratchy fabric. A throw fixes that.`), bad: lines(`
    The seat sagged on one side after about three months.
    It arrived with a pulled thread on the front edge and a smell that took weeks to leave.
    Far too low for us; my knees were above my hips.
    One leg bolt was stripped and I had to find my own.`)},
  bed: {good: lines(`
    Not one squeak so far, and I turn over a lot.
    Two of us put it together in under an hour without an argument.
    The padding is thick enough to lean on with a book.
    It lined up with our old frame on the first try.
    The color is calm in daylight and warm under a lamp.
    Solid at every corner. I tried to make it wobble and failed.
    Our mattress sits flush, no gap at the wall any more.
    The headboard height is right for a tall stack of pillows.
    It made a rented bedroom look like somebody lives there.
    The hardware came in labeled bags, bless whoever did that.`), mixed: lines(`
    Looks lovely, but the bolts needed tightening again after two weeks.
    Good quality, a shade darker than on my screen.
    Easy to build. The box was a two-person job up our stairs.
    Nice headboard, though it sits an inch lower than I wanted.`), bad: lines(`
    One of the pre-drilled holes was off by half an inch.
    The corner was crushed in transit and the fabric had split.
    It rattles against the wall whatever I put behind it.`)},
  case: {good: lines(`
    Every hole lined up and the drawers slide without sticking.
    I expected to repaint it and now I will not touch it.
    It holds a printer, two monitors and my coffee without complaint.
    The grain is prettier in person.
    Forty minutes with the included tool and a podcast.
    The finish shrugged off a ring from a wet glass.
    Fits the narrow wall by the door as if it was made for it.
    Heavy enough that it does not shift when the cat lands on it.
    The back panel is real wood and not cardboard, which is rare.
    I bought a second one for the guest room.
    The edges are properly smoothed; no splinters for small hands.
    Straight, square and quiet.`), mixed: lines(`
    Good for the price, but the instructions skip a step around page four.
    Pretty, though the top scratches if you look at it hard.
    Works well. The color is cooler than I expected.
    One drawer sits slightly proud; I may be the only one who sees it.
    Smaller than I pictured, so check the measurements.`), bad: lines(`
    A side panel arrived cracked and the replacement took two weeks.
    The veneer lifted at the corner within a month.
    It leans. I have checked my floor and it is not my floor.
    Two screws missing and none of the spares fit.`)},
  lamp: {good: lines(`
    The light is soft enough for evenings and bright enough to read by.
    It has a switch where a switch should be.
    The base is heavy, so it stays put on a crowded table.
    It made a dark corner into the place everyone sits.
    The shade came double wrapped without a dent.
    The cord is long enough to reach behind the couch.
    Guests ask about it more than anything else in the room.
    Looks good even when it is off.
    Two minutes from box to lit.
    It throws a warm circle on the wall that I did not expect and love.`), mixed: lines(`
    Lovely lamp, but the shade sits a little crooked unless you fuss with it.
    Nice, although the switch is stiff.
    A bit shorter than I pictured. Fine on a high dresser.
    Good looking. I swapped the bulb for a warmer one.`), bad: lines(`
    It flickered from the first night and I tried three bulbs.
    The base arrived chipped.
    The shade was creased and would not steam out.`)},
  fixture: {good: lines(`
    Our electrician said it was one of the easier ones this year.
    The glass is thick and hides fingerprints well.
    It fills the hallway with light without glaring at you on the stairs.
    The finish matches our older door handles almost exactly.
    Mounting plate, screws and wire nuts were all in the box.
    It replaced a builder's fixture and the kitchen grew up overnight.
    The proportions are right for an eight-foot ceiling.
    Clean lines and no visible seam on the metal.
    We hung a pair of these and they are level with each other.`), mixed: lines(`
    Handsome, but the wires inside are short and it takes patience.
    Good fixture. The finish is glossier than in the photo.
    Bright enough for a hall, not for a workroom.
    Takes a second pair of hands to hang.`), bad: lines(`
    One glass shade came in pieces.
    The mounting holes did not match our box, so back it went.
    It hums. Not loudly, but I can hear it.`)},
  rug: {good: lines(`
    It lay flat after two days under some books.
    The colors are richer than on my phone.
    Soft enough that I have stopped wearing slippers.
    The dog has claimed it, so that is settled.
    It hides crumbs between vacuum days.
    The edges are bound neatly and have not frayed.
    It pulled the whole room together, as everyone always says.
    Thin enough that the door still opens over it.
    No smell when I unrolled it.
    We dragged a dining chair over it for months and it shows nothing.`), mixed: lines(`
    Beautiful, but it sheds. A lot. For weeks.
    The corners curled for a week before they gave up.
    A touch more yellow than I expected. I kept it.
    You will want a pad under it on wood floors.
    It measured two inches short on one side.`), bad: lines(`
    It smelled of the warehouse for a month and I gave in.
    The pattern does not meet at the seam.
    Threads were coming loose along one edge in the first week.`)},
  art: {good: lines(`
    The print is sharp right up to the edge.
    It was hanging ten minutes after the box was open.
    The colors are true to the photo, which I did not trust until now.
    It is large enough to carry the wall alone.
    The frame has some weight and the corners meet.
    My daughter stands and tells it stories.
    I moved it three times and it looked right everywhere.
    It covers the fuse box perfectly.
    Bought for a waiting room and patients comment on it.`), mixed: lines(`
    Nice print, a bit darker than the picture.
    Good size. The hook was not quite centered.
    I like it, but the canvas needed a day to relax.
    Attractive, though the glass reflects the window opposite.`), bad: lines(`
    It came with a dent in one corner of the frame.
    Blurry when you stand closer than six feet.
    The color was washed out next to the photo.`)},
  mirror: {good: lines(`
    No distortion, even at the edges.
    It bounces the morning light right down the hall.
    Packed like a museum piece.
    The frame looks hand finished.
    The bracket on the back made it easy to hang level.
    It makes our tiny bathroom feel like it has a second window.
    Everyone who leaves the house now checks their teeth in it.`), mixed: lines(`
    Lovely mirror, very heavy. Use proper anchors.
    Smaller glass area than I expected with that frame.
    Nice piece, no hardware for plaster walls.`), bad: lines(`
    It arrived cracked across the middle.
    A dark spot behind the glass that does not wipe off.`)},
  clock: {good: lines(`
    It keeps time and it does not tick. That is all I wanted.
    I can read it from the far end of the kitchen.
    One battery and it has run since spring.
    The face is matte, so no glare from the window.`), mixed: lines(`
    Looks great, but you can hear it at night. Not for a bedroom.
    Good clock. The hanger on the back is shallow.`), bad: lines(`
    It loses about ten minutes a week.
    The minute hand catches on the hour hand at half past six.`)},
  pot: {good: lines(`
    The glaze pools at the bottom in a way the photo does not show.
    Heavy enough that a tall stem does not tip it.
    My fern has never looked so well dressed.
    Packed in a ridiculous amount of paper and not a chip on it.
    I bought one and went back for its sibling.
    It looks good empty, which is lucky given how I am with plants.
    Watertight. I left it on wood overnight to check.
    The inside is glazed too, so it rinses clean.
    A small thing that makes the windowsill look planned.`), mixed: lines(`
    Pretty, but smaller than it looks. Read the inches.
    No drainage hole, so mind how you water.
    The color varies from the photo. I like mine better, but it varies.`), bad: lines(`
    It came with a hairline crack and leaked onto the shelf.
    The base is not level and it rocks.`)},
  pillow: {good: lines(`
    It bounced back after a day out of the bag.
    The zipper is hidden and has not snagged.
    The fabric is soft on the side that touches your face.
    Two of these made an old couch look deliberate.
    It has been washed twice and kept its color.
    The insert is full enough to sit up straight.
    The color is exactly between the rug and the curtains.
    The dog is not allowed on it. The dog is on it.`), mixed: lines(`
    Nice cover, slightly flat insert.
    The color is brighter than on my screen.
    Good pillow, but the back is plain and the photo does not say so.`), bad: lines(`
    A seam opened the first week.
    The filling clumped into one corner after a wash.`)},
  throw: {good: lines(`
    Warm without being heavy.
    Big enough for two people who do not like sharing.
    It came out of the wash softer than it went in.
    It lives on the arm of the couch and never stays there.
    The fringe has survived a kitten.`), mixed: lines(`
    Soft, but it left fluff on a black sweater.
    Good blanket, a little shorter than I am.`), bad: lines(`
    It pilled badly after one wash.
    Scratchier than the word throw suggests.`)},
  linen: {good: lines(`
    Crisp the first night and soft by the third wash.
    The deep pockets actually hold on to our thick mattress.
    No shrinking after a warm wash, and I measured.
    The hems are straight and double stitched.
    Cool in summer, which my last set was not.
    The color matches the set I bought last year.
    I ironed it once to see. It does not need it.
    Feels like the good hotel, not the airport one.`), mixed: lines(`
    Lovely cotton, but it creases if you leave it in the dryer.
    Nice set. The pillowcases run a little short.
    A thinner cloth than I expected, still comfortable.`), bad: lines(`
    It shrank enough that the corners pop off.
    The dye ran onto a white pillowcase.`)},
  towel: {good: lines(`
    They dry you instead of pushing the water around.
    Still fluffy after a dozen washes.
    Heavy, soft and no lint on the first use.
    The hand towels are a proper size.`), mixed: lines(`
    Very thick, so they take two cycles to dry.
    Good towels that shed in the first two washes.`), bad: lines(`
    Loops pulled out along the edge within a month.`)},
  outdoor: {good: lines(`
    It spent a wet spring outside and wiped clean.
    Light enough to move into the shade by myself.
    We eat out there most nights now.
    No rust after a season near the sea.
    It folds flat behind the shed door.
    Comfortable even without a cushion.
    The assembly drawings were clear for once.`), mixed: lines(`
    Good set, though the feet mark a wood deck. Add caps.
    Sturdy once built. Building it took an afternoon.
    The color faded a little on the sunny side.`), bad: lines(`
    One bolt sheared off while I was tightening it by hand.
    The finish began to flake after the first frost.`)},
  cushion: {good: lines(`
    Rain beads up and rolls off.
    The ties are long enough to actually tie.
    It fits the old chair as if they had met before.
    No fading after a full summer.
    Thick enough for a long lunch.`), mixed: lines(`
    Comfortable, a bit slippery on a metal frame.
    Good cushion. It takes a day to dry after a storm.`), bad: lines(`
    Two inches too long for the frame it is meant for.
    The color ran in the first rain.`)},
  shoe: {good: lines(`
    True to size for me, and I walked in them the same day.
    I wore these to a wedding and danced until the end.
    The sole is grippy on wet pavement.
    No blisters, and I break in shoes with my eyes closed and teeth clenched.
    The color is exactly the one in the photo.
    Enough room for my toes without slipping at the heel.
    I stand all day at work and my feet do not hate me.
    They look dressier than they feel.
    The insole is padded where you want it.
    A stranger stopped me to ask where they came from.
    I ordered them again in another color.
    The leather softened after a week.`), mixed: lines(`
    They run about half a size small. Order up.
    Beautiful shoes, stiff for the first few wears.
    Narrow across the front; my wider foot noticed.
    I went down half a size and they fit.
    Comfortable, but the lining rubs with bare feet.`), bad: lines(`
    The heel tip came off the second time out.
    Far too narrow for me and I had to send them back.
    The dye came off on my socks.
    One shoe was visibly longer than the other.`)},
  bag: {good: lines(`
    It holds a phone, keys, cards and one regrettable amount of lip balm.
    The strap length is right for wearing across a coat.
    The clasp closes with a proper click.
    It keeps its shape when it is full.
    The lining is a color that lets you find things.`), mixed: lines(`
    Pretty, but my larger phone only just fits.
    Nice bag. The chain is a bit loud on a quiet train.`), bad: lines(`
    The strap ring opened after a month.
    It creased across the flap in the first week.`)},
  ring: {good: lines(`
    It fits exactly by the size chart.
    It catches the light across a room and is comfortable enough to forget.
    The setting is smooth and does not snag on sweaters.
    She said yes, so five stars.
    It came in a box that needed no wrapping.
    I wear it with my grandmother's band and they get along.
    Three months of dish washing and it still looks new.`), mixed: lines(`
    Lovely ring, daintier than it looks in the enlarged photo.
    It runs a little snug. I would go up half a size if they had halves.
    Pretty, though it needs polishing now and then.`), bad: lines(`
    A stone was loose after two weeks.
    It turned my finger green by the weekend.`)},
  jewel: {good: lines(`
    Light enough to forget I have it on.
    The clasp is easy to do up with cold hands.
    It has not tarnished and I am not careful.
    Bought as a gift and I nearly kept it.
    The size is just right for every day.
    It came in a small box with a card, ready to give.
    My sister wears it every time I see her.
    Pretty without shouting.`), mixed: lines(`
    Smaller than the photo suggests, still lovely.
    Nice piece, but the chain tangles in a bag.
    Good quality. I wish it were an inch longer.`), bad: lines(`
    The clasp bent the first time I used it.
    The finish wore off at the back within a month.`)}
};
const WHY = lines(`
  Bought for our first apartment.
  This was a birthday present to myself.
  I replaced one I had for eleven years.
  I ordered it for my mother and she called twice to say thank you.
  We moved in March and this was the first thing we bought.
  I read every review before buying, so here is mine.
  I do not usually write these.
  My partner picked it and was right, annoyingly.
  It was for a friend's new place.
  Ordered on a Sunday night with low expectations.
  I had it in my bag for a month before I gave in.
  This is my second order from this store.
  I work from home, so I look at it all day.
  Bought to match one we already had.`);
const SHIP = {good: lines(`
  It came two days before the date they gave.
  Shipping was slow but they told me it would be.
  Well packed and on time.
  The box was battered and what was inside was perfect.
  The store answered my question the same afternoon.
  The tracking was accurate to the hour.`), bad: lines(`
  The store sent a refund without arguing, so one star back for that.
  I wrote to the store and waited four days for an answer.
  Returning it was easy at least.
  The replacement was better, but I should not have needed one.`)};
const END = {5: lines(`
  Would buy again.
  Very happy with it.
  No regrets.
  Highly recommended.
  Exactly what I hoped for.
  I keep finding reasons to walk past it.
  Worth every cent.`), 4: lines(`
  Glad I bought it.
  Good value.
  Nearly perfect.
  I would recommend it with that in mind.
  Happy overall.`), 3: lines(`
  It is fine.
  Decent, not special.
  I kept it, which says something.
  Know that before you order.`), 2: lines(`
  Disappointed.
  I expected more at this price.
  I would not buy it again.`), 1: lines(`
  Sent it back.
  Avoid.
  Not acceptable.`)};
const FIRST = 'Ada Priya Marcus Lena Tomas Grace Yusuf Hanna Diego Ruth Kofi Ellen Jorge Mina Paul Asha Colin Bea Omar Tess Ivan Joan Li Nora Felix Carmen Dev Sylvia Abel Rosa Hugh Imani Petra Sam Vera Walt Zoe Emil Farah Glen'.split(' '), LAST = 'ABCDEFGHJKLMNOPRSTVWZ'.split('');
const texts = new Set(), used = new Map();
function reviewsFor(p, r, returnable) {
  const bank = BANK[GROUP[p.category]], x = r(), n = x < 0.13 ? 0 : x < 0.38 ? 1 : x < 0.68 ? 2 : x < 0.88 ? 3 : r.int(4, 6), rows = [], quality = r();
  const take = list => { const order = r.shuffle(list).sort((a, b) => (used.get(a) || 0) - (used.get(b) || 0)), s = order[0]; used.set(s, (used.get(s) || 0) + 1); return s; };
  for (let i = 0; i < n; i++) {
    const y = r() * (quality < 0.12 ? 0.62 : 1), rating = y < 0.05 ? 1 : y < 0.13 ? 2 : y < 0.25 ? 3 : y < 0.52 ? 4 : 5, v = r.pick(p.variants);
    const main = rating === 5 ? [take(bank.good), ...(r.chance(0.55) ? [take(bank.good)] : [])] : rating === 4 ? [take(bank.good), ...(r.chance(0.6) ? [take(bank.mixed)] : [])] : rating === 3 ? [take(bank.mixed), ...(r.chance(0.3) ? [take(bank.good)] : [])] : [take(bank.bad.filter(x => returnable || !/back/.test(x)))];
    const parts = [...(r.chance(0.3) ? [take(WHY)] : []), ...new Set(main), ...(r.chance(0.28) ? [take(rating >= 3 ? SHIP.good : SHIP.bad.filter(x => returnable || !/Returning/.test(x)))] : []), ...(r.chance(0.6) ? [r.pick(END[rating].filter(x => returnable || !/Sent it back/.test(x)))] : [])];
    const text = parts.join(' '); if (texts.has(text)) { i--; continue; } texts.add(text);
    const day = Date.UTC(2025, 0, 6) + Math.floor(Math.sqrt(r()) * 682) * 86400000;
    rows.push({review_id: 'rev-' + p.product_id + '-' + (i + 1), product_id: p.product_id, rating, author: r.pick(FIRST) + ' ' + r.pick(LAST) + '.', date: new Date(day).toISOString().slice(0, 10), color: v.color, size: v.size, text});
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}
module.exports = {reviewsFor};
