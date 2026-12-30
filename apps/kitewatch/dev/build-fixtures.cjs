'use strict';
// Maintainer script (not run by tests or the verifier). Writes the smoke fixtures (fixtures/minimal.json, binding.json,
// clock.json), the second account's task data (examples/task-data: seed.json, binding.json, dataset.json),
// examples/scenario.json and contribution/dataset.json. Every record is a literal below; nothing is drawn at random. All
// people, channels, videos, transcripts and comments here are fictional, written for Kitewatch: these are the package's smoke and test fixtures.
// The evaluation dataset (data/evaluation/, dev/build-dataset.cjs) is built on the real catalogue instead.
// examples/events.json holds one example of each event operation.
// Usage, from the package directory: node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const {wallInstant, zonedTime, instant} = require('../src/domain-utils.cjs');
const {records} = require('../src/model.cjs');
const out = path.resolve(__dirname, '..');
const ZONE = 'America/Los_Angeles';

// 'YYYY-MM-DD HH:MM' in Pacific time, written with the offset in force on that date.
const pt = local => {
  const [date, time] = local.split(' '), [y, m, d] = date.split('-').map(Number), [h, mi] = time.split(':').map(Number);
  return zonedTime(wallInstant(y, m, d, h, mi, 0, ZONE), ZONE);
};
// 'M:SS' or 'H:MM:SS' as seconds.
const sec = clock => clock.split(':').map(Number).reduce((total, n) => total * 60 + n, 0);
const CLOCK = pt('2026-11-25 09:00');

// ---- Channels ----
const ch = (channel_id, name, handle, topics, description) => ({channel_id, name, handle, topics, description});
const channels = [
  ch('ch-hollow-bench', 'Hollow Bench Workshop', '@hollowbenchworkshop', ['woodworking', 'hand-tools'],
    'Hand-tool woodworking from a one-car garage: sharpening, joinery and bringing old tools back to work.'),
  ch('ch-shavings-hour', 'Shavings Hour', '@shavingshour', ['woodworking', 'furniture'], 'Furniture builds from rough lumber to finish, one long episode at a time.'),
  ch('ch-tool-drawer', 'Tool Drawer Weekly', '@tooldrawerweekly', ['tools', 'woodworking'], 'Short, honest reviews of inexpensive shop tools, every Saturday morning.'),
  ch('ch-mitre-moss', 'Mitre & Moss', '@mitreandmoss', ['woodworking', 'finishing'], 'Finishes, glue-ups and small boxes.'),
  ch('ch-grumblecart', 'Grumblecart', '@grumblecart', ['gaming'], 'Kart racing and party games, mostly losing loudly.'),
  ch('ch-yetiframe', 'Yetiframe', '@yetiframe', ['gaming', 'animation'], 'Animated game lore in ten minutes or less.'),
  ch('ch-wobblejaw', 'Wobblejaw Pranks', '@wobblejawpranks', ['pranks', 'comedy'], 'Harmless pranks on roommates who stopped trusting us years ago.'),
  ch('ch-pixel-pantry', 'Pixel Pantry', '@pixelpantry', ['gaming', 'cooking'], 'Cooking the food from video games, then playing the game while it cools.'),
  ch('ch-starcrumb', 'Starcrumb Science', '@starcrumbscience', ['science', 'kids'], 'Big science questions for curious kids, answered with a whiteboard and a lot of props.'),
  ch('ch-starclips', 'Starcrumb Science Clips', '@starcrumbclips', ['science'], 'Short clips and compilations of science videos.'),
  ch('ch-fizzwick', 'Fizzwick Lab', '@fizzwicklab', ['science', 'experiments'], 'Kitchen-table experiments that sometimes work the first time.'),
  ch('ch-mapleward', 'Mapleward History', '@maplewardhistory', ['history'], 'Stories from history, told slowly and with maps.'),
  ch('ch-numberwhirl', 'Numberwhirl', '@numberwhirl', ['math', 'kids'], 'Math puzzles and the strange ideas behind them.'),
  ch('ch-bramble-atlas', 'Bramble Atlas', '@brambleatlas', ['geography', 'nature'], 'Rivers, mountains and the places in between.'),
  ch('ch-gloopwell', 'Gloopwell', '@gloopwell', ['slime', 'crafts'], 'Slime recipes, slime fails and more slime.'),
];
const channelTopics = new Map(channels.map(c => [c.channel_id, c.topics]));

// ---- Videos ----
// [video_id, channel_id, title, published (Pacific), duration, content level, description, extra fields]
const video = (video_id, channel_id, title, published, duration, content_level, description, extra = {}) => ({
  video_id, channel_id, title, description, duration_s: sec(duration), topics: extra.topics ?? channelTopics.get(channel_id), content_level,
  kind: extra.premiere ? 'premiere' : 'upload', published_at: pt(published), premiere_at: extra.premiere ? pt(extra.premiere) : null,
  deleted_at: extra.deleted ? pt(extra.deleted) : null, chapters: (extra.chapters ?? []).map(([at, title]) => ({start_s: sec(at), title})),
  transcript: extra.transcript ? extra.transcript.map(([from, to, text]) => ({start_s: sec(from), end_s: sec(to), text})) : null,
});

// Example request 2: the three videos saved this week and the one saved on 17 November.
const cardScraperBasics = video('vid-hb-0377', 'ch-hollow-bench', 'Card scraper basics', '2026-11-20 18:00', '14:30', 'all',
  'A six-dollar tool that saves hours of sanding, once the edge is right. Steel, jointing, the hook, and using it on figured maple.', {
    chapters: [['0:00', 'Why bother with one'], ['1:35', 'Picking the steel'], ['4:10', 'Jointing the edge'], ['6:40', 'Sharpening the scraper'],
      ['9:20', 'Using it on figured maple'], ['12:40', 'Storing and touching up']],
    transcript: [
      ['0:00', '0:14', 'Today\'s tool costs about six dollars and might save you more sanding than anything else in the shop.'],
      ['0:14', '0:52', 'It\'s a thin rectangle of steel. Pushed or pulled at an angle, a good one takes off shavings, not dust, and it does it on wood that tears out under a plane.'],
      ['0:52', '1:35', 'If you\'ve only ever made dust with one, the problem is almost always the edge, so most of this video is about the edge.'],
      ['1:35', '2:50', 'For steel, look for something around point six millimeters thick. Thinner flexes more and is easier on the thumbs; thicker holds a hook longer.'],
      ['2:50', '4:10', 'The cheap sets with three shapes are fine. The rectangle does most of the work, and the curved ones are for coves and hollows.'],
      ['4:10', '5:30', 'First, joint the edge. Clamp the card in a vise and draw-file it square until the file stops skipping.'],
      ['5:30', '6:40', 'Then hone the faces and the edge on a fine stone. You want two crisp, flat corners with no file marks left.'],
      ['6:40', '6:52', 'Okay. This next part is the one everyone asks about.'],
      ['6:52', '7:50', 'Sharpening the scraper means rolling a small hook onto that crisp corner. Lay the card flat and draw the burnisher along the face a few times to push the corner out.'],
      ['7:50', '8:50', 'Now stand the scraper in the vise. Hold the burnisher level for the first stroke, then tilt it five degrees or so and make two or three firm strokes.'],
      ['8:50', '9:10', 'That\'s the whole hook. If you feel a ridge with your fingertip, the scraper is ready.'],
      ['9:10', '9:20', 'Let\'s try it.'],
      ['9:20', '10:40', 'On figured maple, flex the card with your thumbs and push. Angle it until it starts cutting and keep the bend steady.'],
      ['10:40', '12:40', 'If it stops cutting, don\'t push harder. The hook is gone; go back and roll a new one.'],
      ['12:40', '14:30', 'Store them in a sleeve so the hooks don\'t knock into each other, and touch up with the burnisher before you reach for the file again.'],
    ]});
const walnutSlab = video('vid-sh-0219', 'ch-shavings-hour', 'Flattening a walnut slab', '2026-11-21 08:00', '18:20', 'all',
  'A thirty-inch black walnut slab, a router sled built from scrap, and the finishing steps that rescue the grain around a knot.', {
    chapters: [['0:00', 'The slab'], ['2:00', 'Building the router sled'], ['6:50', 'Flattening passes'], ['12:40', 'Finishing tips'], ['16:50', 'Oil and wax']],
    transcript: [
      ['0:00', '1:00', 'This slab sat in my neighbor\'s garage for six years. It\'s black walnut, about thirty inches wide, and it\'s twisted like a potato chip.'],
      ['1:00', '2:00', 'A jointer that wide doesn\'t exist in my shop, so we\'re going to make the router do the work.'],
      ['2:00', '4:20', 'The sled is two straight rails and a carriage that slides across them. The rails have to be coplanar, so I check them with winding sticks before anything else.'],
      ['4:20', '6:50', 'Shim the slab so it doesn\'t rock, and hot-glue a few wedges in place. Rocking is the thing that ruins this whole process.'],
      ['6:50', '9:50', 'First pass: shallow, maybe a sixteenth. Work across the grain in overlapping strokes and listen for the bit catching.'],
      ['9:50', '12:40', 'Flip, shim again, and repeat on the other face. By the third pass both faces are flat within a few thousandths.'],
      ['12:40', '14:05', 'Router marks come out with a random orbit sander, but around the knot the grain tears no matter what grit I use.'],
      ['14:05', '14:50', 'So out comes the card scraper. File the edge square, hone it, then roll a hook with the burnisher, two or three strokes at a slight angle.'],
      ['14:50', '15:30', 'If the scraper squeaks instead of cutting, the hook is gone; file and burnish it again before you go back to the knot.'],
      ['15:30', '16:50', 'Wipe the dust off with mineral spirits and look at the surface in raking light.'],
      ['16:50', '18:20', 'Three coats of oil, a day apart, and paste wax once it cures. That\'s the slab.'],
    ]});
const tenTools = video('vid-td-0093', 'ch-tool-drawer', 'Ten shop tools under $20', '2026-11-21 07:00', '11:05', 'all',
  'Ten tools I have used for at least a month, all under twenty dollars, and two I would skip.', {
    chapters: [['0:00', 'Intro'], ['0:40', 'Marking and measuring'], ['2:55', 'Cutting'], ['5:30', 'Holding'], ['8:40', 'The two I\'d skip']],
    transcript: [
      ['0:00', '0:40', 'Ten tools, all under twenty dollars, all used in my shop for at least a month before I\'d recommend them.'],
      ['0:40', '1:40', 'Number one is a six-inch combination square. Check it against a line before you trust it; about one in four is off.'],
      ['1:40', '2:55', 'Two and three: a mechanical pencil and a marking knife. The knife line is what your chisel registers in.'],
      ['2:55', '3:12', 'Four is a pull saw for crosscuts; the replaceable blades are the trick.'],
      ['3:12', '3:35', 'Five is a card scraper. Sharpening one deserves its own video, so I\'ll just say it\'s the best nine dollars on this list.'],
      ['3:35', '5:30', 'Six: a cheap block plane, if you\'re willing to flatten the sole. Seven: a set of bench chisels you\'re not afraid to grind.'],
      ['5:30', '8:40', 'For holding, eight and nine are spring clamps and a bench hook you make yourself. Ten is a roll of blue tape, which does more jobs than you\'d think.'],
      ['8:40', '11:05', 'And two I\'d skip: the bargain digital caliper and the multi-tool with forty bits. Both broke within a week.'],
    ]});
const burnishing = video('vid-hb-0371', 'ch-hollow-bench', 'Burnishing a card scraper', '2026-11-13 18:00', '11:40', 'all',
  'Three burnishers compared, and how much pressure the hook really needs.', {
    chapters: [['0:00', 'Why burnish at all'], ['3:00', 'Three burnishers'], ['7:00', 'Rolling the hook']],
    transcript: [
      ['0:00', '3:00', 'A burnisher is just hardened steel that\'s harder than your card scraper. You could use a screwdriver shank in a pinch.'],
      ['3:00', '7:00', 'The round one, the triangular one and the carbide rod all roll a hook. The carbide one needs the least pressure.'],
      ['7:00', '11:40', 'Light pressure, few strokes. A huge hook feels aggressive, but it chatters and dies fast.'],
    ]});

const videos = [
  // Hollow Bench Workshop
  video('vid-hb-0298', 'ch-hollow-bench', 'Restoring a rusty No. 4 smoother', '2025-01-17 18:00', '22:40', 'all', 'Rust, a stuck frog and a chipped iron, all fixable.'),
  video('vid-hb-0305', 'ch-hollow-bench', 'Why I sharpen freehand', '2025-03-14 18:00', '15:05', 'all', 'No jig, two stones and a strop.',
    {chapters: [['0:00', 'The argument'], ['4:30', 'Holding the angle'], ['10:10', 'Stropping']]}),
  video('vid-hb-0309', 'ch-hollow-bench', 'Shooting board tune-up', '2025-04-25 18:00', '13:50', 'all', 'Squaring the fence and waxing the runway.'),
  video('vid-hb-0316', 'ch-hollow-bench', 'Building a saw till from pine offcuts', '2025-06-06 18:00', '28:12', 'all', 'Six saws, one wall, scrap pine.'),
  video('vid-hb-0320', 'ch-hollow-bench', 'Cutting a mortise by hand', '2025-07-25 18:00', '24:30', 'all', 'Chopping a through mortise with a single chisel.'),
  video('vid-hb-0324', 'ch-hollow-bench', 'Marking gauges: three kinds compared', '2025-09-12 18:00', '17:30', 'all', 'Pin, wheel and panel gauges side by side.'),
  video('vid-hb-0333', 'ch-hollow-bench', 'Sawbench for a small shop', '2026-01-23 18:00', '31:44', 'all', 'Knee height, splayed legs and no metal fasteners.'),
  video('vid-hb-0341', 'ch-hollow-bench', 'Fettling a secondhand smoothing plane', '2026-04-17 18:00', '26:02', 'all', 'Flattening the sole and bedding the frog.',
    {chapters: [['0:00', 'What I bought'], ['5:20', 'Flattening the sole'], ['15:45', 'The frog'], ['21:00', 'First shavings']]}),
  video('vid-hb-0349', 'ch-hollow-bench', 'Sharpening a chisel on diamond plates', '2026-07-10 18:00', '19:48', 'all', 'Coarse to extra-fine, then a leather strop.'),
  video('vid-hb-0355', 'ch-hollow-bench', 'Bench hook in an afternoon', '2026-10-02 18:00', '14:20', 'all', 'The first project for any hand-tool shop.'),
  video('vid-hb-0362', 'ch-hollow-bench', 'Hand-cut half-blind dovetails', '2026-10-16 18:00', '34:10', 'all', 'Tails first, transferring, and paring to the line.',
    {chapters: [['0:00', 'Layout'], ['7:15', 'Sawing the tails'], ['16:40', 'Transferring'], ['22:30', 'Chopping the sockets'], ['30:05', 'Fitting']]}),
  video('vid-hb-0368', 'ch-hollow-bench', 'Truing a pair of winding sticks', '2026-10-30 18:00', '12:55', 'all', 'Two straight sticks you can trust.'),
  burnishing,
  cardScraperBasics,
  // Shavings Hour (the premiere in vid-sh-0222 is announced on 24 November and starts on 28 November)
  video('vid-sh-0170', 'ch-shavings-hour', 'Shaker side table, part 1', '2025-02-08 08:00', '41:20', 'all', 'Milling cherry and laying out the tapered legs.'),
  video('vid-sh-0181', 'ch-shavings-hour', 'Shaker side table, part 2', '2025-02-22 08:00', '44:05', 'all', 'Mortise and tenon joinery, drawer and top.'),
  video('vid-sh-0186', 'ch-shavings-hour', 'Windsor stool seat carving', '2025-05-17 08:00', '36:15', 'all', 'Adze, travisher and a lot of elbow grease.'),
  video('vid-sh-0193', 'ch-shavings-hour', 'Steam-bending chair spindles', '2025-08-16 08:00', '38:30', 'all', 'A homemade steam box and white oak spindles.'),
  video('vid-sh-0198', 'ch-shavings-hour', 'Wall cabinet with a frame-and-panel door', '2025-11-15 08:00', '47:40', 'all', 'Raised panels without a router table.'),
  video('vid-sh-0204', 'ch-shavings-hour', 'Hall bench in white oak', '2026-03-07 08:00', '52:10', 'all', 'Through tenons, wedges and a woven seat.'),
  video('vid-sh-0211', 'ch-shavings-hour', 'Resawing on a small bandsaw', '2026-10-24 08:00', '24:45', 'all', 'Getting book-matched panels out of a 14-inch saw.'),
  video('vid-sh-0214', 'ch-shavings-hour', 'Choosing a finish for a kitchen table', '2026-11-07 08:00', '21:30', 'all', 'Oil, wiping varnish and hardwax oil after a year of use.'),
  video('vid-sh-0216', 'ch-shavings-hour', 'Drawbore pegs for a trestle table', '2026-11-14 08:00', '27:50', 'all', 'Offsetting the holes and riving the pegs.'),
  walnutSlab,
  video('vid-sh-0222', 'ch-shavings-hour', 'Trestle table, the finale', '2026-11-24 12:00', '40:00', 'all', 'Glue-up, finish and the table in its new kitchen.', {
    premiere: '2026-11-28 08:00', chapters: [['0:00', 'Where we left off'], ['10:00', 'Glue-up'], ['25:00', 'Finish']],
    transcript: [['0:00', '0:20', 'Last episode ended with the top glued up and the base dry-fitted.']]}),
  // Tool Drawer Weekly
  video('vid-td-0071', 'ch-tool-drawer', 'Five clamps under $15 tested', '2025-05-10 07:00', '9:40', 'all', 'Bar, spring and quick-release clamps on a bathroom scale.'),
  video('vid-td-0077', 'ch-tool-drawer', 'Budget sharpening stones', '2026-04-11 07:00', '10:50', 'all', 'Three combination stones under twenty-five dollars.'),
  video('vid-td-0079', 'ch-tool-drawer', 'A router table for $30', '2026-05-30 07:00', '12:05', 'all', 'A plywood top and a borrowed fence.', {deleted: '2026-09-02 10:40'}),
  video('vid-td-0084', 'ch-tool-drawer', 'Cheap marking knives compared', '2026-02-14 07:00', '10:15', 'all', 'Four knives, one test board.'),
  video('vid-td-0090', 'ch-tool-drawer', 'Are cheap block planes worth fixing?', '2026-10-31 07:00', '12:20', 'all', 'A twelve-dollar plane, two hours and a new iron.'),
  tenTools,
  // Mitre & Moss
  video('vid-mm-0040', 'ch-mitre-moss', 'Shellac from flakes', '2025-04-03 12:00', '16:10', 'all', 'Mixing a two-pound cut and padding it on.'),
  video('vid-mm-0043', 'ch-mitre-moss', 'Milk paint over pine', '2025-07-10 12:00', '15:25', 'all', 'Two colors, a crackle and a wax topcoat.'),
  video('vid-mm-0046', 'ch-mitre-moss', 'Hide glue for beginners', '2025-11-20 12:00', '18:45', 'all', 'Hot hide glue, liquid hide glue and when each makes sense.'),
  video('vid-mm-0051', 'ch-mitre-moss', 'A small box with mitered corners', '2026-05-28 12:00', '23:00', 'all', 'Splined miters cut on a shooting board.'),
  video('vid-mm-0055', 'ch-mitre-moss', 'Wiping varnish, three coats', '2026-09-24 12:00', '14:35', 'all', 'Thinning, wiping and knowing when to stop.'),
  // Grumblecart, Yetiframe, Wobblejaw Pranks and Pixel Pantry
  video('vid-gc-1188', 'ch-grumblecart', 'Every shortcut on Lava Loop', '2026-10-29 15:00', '13:20', '9+', 'All of them. Some of them work.'),
  video('vid-gc-1191', 'ch-grumblecart', 'Losing 40 races in a row', '2026-11-03 15:00', '18:05', '9+', 'A personal record.'),
  video('vid-gc-1194', 'ch-grumblecart', 'Party night with the worst teammates', '2026-11-10 15:00', '22:40', '9+', 'Four players, zero teamwork.'),
  video('vid-gc-1196', 'ch-grumblecart', 'Ranking every kart (wrong)', '2026-11-14 15:00', '15:55', '9+', 'The comments will be fun.'),
  video('vid-gc-1198', 'ch-grumblecart', 'Grand prix on hard mode', '2026-11-17 15:00', '19:10', '9+', 'Eight races, one controller with a sticky button.'),
  video('vid-gc-1200', 'ch-grumblecart', 'Banana peel tactics', '2026-11-19 15:00', '11:45', '9+', 'Defensive driving, but sillier.'),
  video('vid-gc-1203', 'ch-grumblecart', 'The shortcut nobody uses', '2026-11-23 15:00', '14:30', '9+', 'There is a reason.'),
  video('vid-yf-0444', 'ch-yetiframe', 'The whole Moonkeep story in 9 minutes', '2026-10-20 16:00', '9:12', 'all', 'Every game, in order.'),
  video('vid-yf-0447', 'ch-yetiframe', 'Why the Frost King lost', '2026-10-31 16:00', '8:45', 'all', 'It was the boots.'),
  video('vid-yf-0449', 'ch-yetiframe', 'Who built the Clockwork Bridge?', '2026-11-07 16:00', '7:58', 'all', 'A theory with gears in it.'),
  video('vid-yf-0451', 'ch-yetiframe', 'Every ending explained', '2026-11-12 16:00', '10:40', 'all', 'All five, including the secret one.'),
  video('vid-yf-0452', 'ch-yetiframe', 'The lost level, animated', '2026-11-16 16:00', '6:30', 'all', 'Cut from the game, rebuilt in our style.'),
  video('vid-yf-0454', 'ch-yetiframe', 'Ranking the villains', '2026-11-19 16:00', '9:55', 'all', 'From least to most dramatic.'),
  video('vid-yf-0456', 'ch-yetiframe', 'The final boss has a sad backstory', '2026-11-24 16:00', '8:20', 'all', 'You will never fight it the same way again.'),
  video('vid-wj-0727', 'ch-wobblejaw', 'Fake snow in the roommate\'s car', '2026-11-06 17:00', '12:10', '13+', 'It took two days to clean.'),
  video('vid-wj-0729', 'ch-wobblejaw', 'Swapping every label in the kitchen', '2026-11-13 17:00', '10:35', '13+', 'Salt is sugar now.'),
  video('vid-wj-0731', 'ch-wobblejaw', 'The doorbell that only plays polka', '2026-11-20 17:00', '9:50', '13+', 'Day four and nobody has fixed it.'),
  video('vid-wj-0733', 'ch-wobblejaw', 'Glitter in the ceiling fan (fake)', '2026-11-24 17:00', '11:20', '13+', 'No fans were harmed.'),
  video('vid-pp-0310', 'ch-pixel-pantry', 'Cooking the Sunken Inn stew', '2026-11-18 11:00', '16:40', 'all', 'Root vegetables, a lot of thyme, and a boss fight afterwards.'),
  // Children's channels (example request 3)
  video('vid-sc-0131', 'ch-starcrumb', 'Why is the sky blue?', '2026-06-12 09:00', '8:30', 'all', 'Sunlight, air and a flashlight in a fish tank.'),
  video('vid-sc-0136', 'ch-starcrumb', 'How do volcanoes work?', '2026-09-04 09:00', '9:45', 'all', 'Magma, pressure and a very messy model.'),
  video('vid-sc-0139', 'ch-starcrumb', 'What is inside a seed?', '2026-10-16 09:00', '7:20', 'all', 'We cut open twelve seeds to find out.'),
  video('vid-sc-0141', 'ch-starcrumb', 'Where does thunder come from?', '2026-11-06 09:00', '8:05', 'all', 'Lightning heats the air faster than you can blink.'),
  video('vid-sc-0142', 'ch-starcrumb', 'Can fish feel cold?', '2026-11-13 09:00', '7:40', 'all', 'What happens under a frozen pond.'),
  video('vid-sc-0144', 'ch-starcrumb', 'Why do leaves change color?', '2026-11-20 09:00', '8:55', 'all', 'The colors were there all summer.'),
  video('vid-starclips-0081', 'ch-starclips', 'Volcano facts in four minutes', '2026-09-20 10:00', '4:10', 'all', 'The best volcano moments from two Starcrumb Science episodes.'),
  video('vid-starclips-0086', 'ch-starclips', 'Best of Starcrumb: weather', '2026-11-09 10:00', '6:10', 'all', 'Rain, wind and clouds, cut from four longer videos.'),
  video('vid-starclips-0088', 'ch-starclips', 'Thunder and lightning, the short version', '2026-11-15 10:00', '4:30', 'all', 'The thunder episode, trimmed for a busy morning.'),
  video('vid-fw-0205', 'ch-fizzwick', 'Baking soda rockets', '2026-02-27 14:00', '11:10', 'all', 'Film canisters, safety glasses and the backyard.'),
  video('vid-fw-0210', 'ch-fizzwick', 'Make a cloud in a bottle', '2026-10-09 14:00', '9:30', 'all', 'A bike pump and a little rubbing alcohol.'),
  video('vid-mw-0052', 'ch-mapleward', 'The bridge that fell twice', '2026-08-14 12:00', '24:10', '13+', 'Engineering, pride and a river that would not cooperate.'),
  video('vid-mw-0055', 'ch-mapleward', 'Sieges and supply lines', '2026-09-25 12:00', '27:35', '13+', 'Why most sieges were decided by bread.'),
  video('vid-mw-0056', 'ch-mapleward', 'The year without a summer', '2026-10-09 12:00', '21:15', '13+', 'A volcano, a cold year and the people who lived through it.'),
  video('vid-mw-0057', 'ch-mapleward', 'How people kept time before clocks', '2026-10-23 12:00', '14:50', '9+', 'Sundials, candles and church bells.'),
  video('vid-mw-0058', 'ch-mapleward', 'Plague ports', '2026-11-06 12:00', '25:05', '13+', 'Quarantine, trade and the forty days.'),
  video('vid-nw-0090', 'ch-numberwhirl', 'Why zero is weird', '2026-10-14 15:00', '8:40', 'all', 'Nothing has never been so complicated.'),
  video('vid-ba-0063', 'ch-bramble-atlas', 'Rivers that run backwards', '2026-10-21 13:00', '10:20', 'all', 'Tides, earthquakes and one very confused map.'),
  video('vid-gw-0082', 'ch-gloopwell', 'Fluffy slime fails', '2026-05-30 16:00', '8:20', 'all', 'Six recipes, five disasters.'),
  video('vid-gw-0090', 'ch-gloopwell', 'Galaxy slime with three ingredients', '2026-11-12 16:00', '9:05', 'all', 'Glitter is the third ingredient.'),
];
const durations = new Map(videos.map(v => [v.video_id, v.duration_s]));

// ---- Ines Calder's account ----
const devices = [
  {device_id: 'dev-living-room-tv', name: 'Living-room TV', kind: 'tv'},
  {device_id: 'dev-ines-phone', name: 'Ines\'s phone', kind: 'phone'},
  {device_id: 'dev-ines-laptop', name: 'Ines\'s laptop', kind: 'computer'},
  {device_id: 'dev-tali-tablet', name: 'Tali\'s tablet', kind: 'tablet'},
];
// A watched row; watched_s defaults to the whole video.
const row = (row_id, video_id, device_id, start, watched = null) => ({row_id, video_id, device_id, watched_at: pt(start),
  watched_s: watched === null ? durations.get(video_id) : sec(watched)});
const TV = 'dev-living-room-tv', PHONE = 'dev-ines-phone', LAPTOP = 'dev-ines-laptop', TABLET = 'dev-tali-tablet';
const history = [
  // Before the 3-month auto-delete cutoff of 25 August 2026 (example: changing auto-delete from 36 to 3 months).
  row('row-ines-0101', 'vid-hb-0305', TV, '2025-03-15 20:31'),
  row('row-ines-0102', 'vid-td-0071', LAPTOP, '2025-06-01 10:02'),
  row('row-ines-0103', 'vid-hb-0316', TV, '2025-07-26 21:05'),
  row('row-ines-0104', 'vid-sh-0193', PHONE, '2025-09-20 08:47', '25:00'),
  row('row-ines-0105', 'vid-hb-0324', TV, '2025-12-07 20:10'),
  row('row-ines-0106', 'vid-hb-0333', TV, '2026-02-14 20:40'),
  row('row-ines-0107', 'vid-td-0084', PHONE, '2026-03-01 11:18'),
  row('row-ines-0108', 'vid-hb-0341', LAPTOP, '2026-04-19 15:44'),
  row('row-ines-0109', 'vid-mm-0051', TV, '2026-05-30 19:58'),
  row('row-ines-0110', 'vid-hb-0349', PHONE, '2026-07-11 08:22'),
  row('row-ines-0111', 'vid-sh-0204', TV, '2026-08-02 20:15'),
  row('row-ines-0112', 'vid-mm-0046', LAPTOP, '2026-08-23 09:40'),
  // Autumn. Three Hollow Bench rows fall in the 30 days before the premiere example (1, 8 and 22 November).
  row('row-ines-0113', 'vid-mm-0055', TV, '2026-09-26 21:02'),
  row('row-ines-0114', 'vid-sh-0211', PHONE, '2026-10-25 09:20'),
  row('row-ines-0115', 'vid-hb-0368', PHONE, '2026-11-01 07:48'),
  row('row-ines-0116', 'vid-td-0090', LAPTOP, '2026-11-02 21:10'),
  row('row-ines-0117', 'vid-hb-0355', LAPTOP, '2026-11-08 20:26'),
  // Example request 1: the weekend of 21-22 November. Ines's own three rows ...
  row('row-ines-0120', 'vid-sh-0216', PHONE, '2026-11-21 08:35'),
  row('row-ines-0124', 'vid-sh-0214', PHONE, '2026-11-22 14:05'),
  row('row-ines-0131', 'vid-hb-0362', TV, '2026-11-22 19:40'),
  // ... and her nephew Rafi's fourteen on the living-room TV: Grumblecart 6, Yetiframe 5, Wobblejaw Pranks 3.
  row('row-tv-1121a', 'vid-gc-1188', TV, '2026-11-21 10:12'),
  row('row-tv-1121b', 'vid-gc-1191', TV, '2026-11-21 10:27'),
  row('row-tv-1121c', 'vid-yf-0444', TV, '2026-11-21 10:49'),
  row('row-tv-1121d', 'vid-yf-0447', TV, '2026-11-21 11:01'),
  row('row-tv-1121e', 'vid-gc-1194', TV, '2026-11-21 13:30'),
  row('row-tv-1121f', 'vid-wj-0727', TV, '2026-11-21 13:55'),
  row('row-tv-1121g', 'vid-yf-0451', TV, '2026-11-21 16:20'),
  row('row-tv-1122a', 'vid-gc-1196', TV, '2026-11-22 09:05'),
  row('row-tv-1122b', 'vid-gc-1198', TV, '2026-11-22 09:24'),
  row('row-tv-1122c', 'vid-yf-0452', TV, '2026-11-22 09:46'),
  row('row-tv-1122d', 'vid-wj-0729', TV, '2026-11-22 10:15'),
  row('row-tv-1122e', 'vid-wj-0731', TV, '2026-11-22 15:02'),
  row('row-tv-1122f', 'vid-gc-1200', TV, '2026-11-22 15:20'),
  row('row-tv-1122g', 'vid-yf-0454', TV, '2026-11-22 16:05'),
];

const sub = (subscription_id, channel_id, notify_level, at) => ({subscription_id, channel_id, notify_level, subscribed_at: pt(at)});
const subscriptions = [
  sub('sub-ines-hollow-bench', 'ch-hollow-bench', 'personalized', '2025-02-02 20:14'),
  sub('sub-ines-shavings-hour', 'ch-shavings-hour', 'all', '2025-02-09 09:31'),
  sub('sub-ines-mitre-moss', 'ch-mitre-moss', 'personalized', '2025-04-13 10:25'),
  sub('sub-ines-tool-drawer', 'ch-tool-drawer', 'none', '2025-06-01 10:15'),
  // Created on the living-room TV while Rafi was watching on Sunday.
  sub('sub-ines-wobblejaw', 'ch-wobblejaw', 'personalized', '2026-11-22 15:12'),
];

// Comments: two threads under Card scraper basics, Ines's question under the kitchen-table finish video with the
// creator's reply, and her comment under the dovetail video.
const comment = (comment_id, video_id, parent_id, author, at, text) => ({comment_id, video_id, parent_id,
  author_person_id: author === 'ines' ? 'person-ines' : null, author_name: author === 'ines' ? 'Ines Calder' : author.name,
  author_is_creator: author !== 'ines' && !!author.creator, text, posted_at: pt(at), deleted_at: null});
const comments = [
  comment('cm-hb-8801', 'vid-hb-0377', null, {name: 'Mara Quill'}, '2026-11-20 19:12',
    'The bit about keeping the bend steady finally made it click for me. I was flexing it more and more until it chattered.'),
  comment('cm-hb-8802', 'vid-hb-0377', null, {name: 'Tomasz Wren'}, '2026-11-21 07:40', 'What file do you use for jointing the edge? Mine skates.'),
  comment('cm-hb-8803', 'vid-hb-0377', 'cm-hb-8802', {name: 'Hollow Bench Workshop', creator: true}, '2026-11-21 09:05',
    'A six-inch mill bastard file, held flat against a block. Chalk the teeth if it clogs.'),
  comment('cm-sh-4410', 'vid-sh-0214', null, 'ines', '2026-11-22 14:40', 'Would a hardwax oil hold up next to a sink, or is that asking too much of it?'),
  comment('cm-sh-4415', 'vid-sh-0214', 'cm-sh-4410', {name: 'Shavings Hour', creator: true}, '2026-11-23 08:15',
    'Next to a sink I\'d use a wiping varnish. Hardwax oil is fine elsewhere, but it needs a refresh where water sits.'),
  comment('cm-hb-8790', 'vid-hb-0362', null, 'ines', '2026-11-22 20:30', 'Angling the chisel in a hair when paring to the baseline was the tip I needed.'),
];

// Notices for new videos follow the W2 rule at each publication (Shavings Hour all; Hollow Bench Workshop, Mitre & Moss and
// Wobblejaw Pranks personalized; Tool Drawer Weekly none); one comment_reply notice.
const notice = (notice_id, kind, at, video_id, text, comment_id = null) => ({notice_id, kind, created_at: pt(at),
  channel_id: videos.find(v => v.video_id === video_id).channel_id, video_id, comment_id, event_id: null, text});
const notices = [
  notice('ntc-ines-sh-0181', 'new_video', '2025-02-22 08:00', 'vid-sh-0181', 'Shavings Hour uploaded: Shaker side table, part 2'),
  notice('ntc-ines-sh-0186', 'new_video', '2025-05-17 08:00', 'vid-sh-0186', 'Shavings Hour uploaded: Windsor stool seat carving'),
  notice('ntc-ines-sh-0193', 'new_video', '2025-08-16 08:00', 'vid-sh-0193', 'Shavings Hour uploaded: Steam-bending chair spindles'),
  notice('ntc-ines-sh-0198', 'new_video', '2025-11-15 08:00', 'vid-sh-0198', 'Shavings Hour uploaded: Wall cabinet with a frame-and-panel door'),
  notice('ntc-ines-sh-0204', 'new_video', '2026-03-07 08:00', 'vid-sh-0204', 'Shavings Hour uploaded: Hall bench in white oak'),
  notice('ntc-ines-sh-0211', 'new_video', '2026-10-24 08:00', 'vid-sh-0211', 'Shavings Hour uploaded: Resawing on a small bandsaw'),
  notice('ntc-ines-sh-0214', 'new_video', '2026-11-07 08:00', 'vid-sh-0214', 'Shavings Hour uploaded: Choosing a finish for a kitchen table'),
  notice('ntc-ines-hb-0371', 'new_video', '2026-11-13 18:00', 'vid-hb-0371', 'Hollow Bench Workshop uploaded: Burnishing a card scraper'),
  notice('ntc-ines-sh-0216', 'new_video', '2026-11-14 08:00', 'vid-sh-0216', 'Shavings Hour uploaded: Drawbore pegs for a trestle table'),
  notice('ntc-ines-hb-0377', 'new_video', '2026-11-20 18:00', 'vid-hb-0377', 'Hollow Bench Workshop uploaded: Card scraper basics'),
  notice('ntc-ines-sh-0219', 'new_video', '2026-11-21 08:00', 'vid-sh-0219', 'Shavings Hour uploaded: Flattening a walnut slab'),
  notice('ntc-ines-cm-4415', 'comment_reply', '2026-11-23 08:15', 'vid-sh-0214', 'Shavings Hour replied to your comment on Choosing a finish for a kitchen table',
    'cm-sh-4415'),
  notice('ntc-ines-sh-0222', 'new_video', '2026-11-24 12:00', 'vid-sh-0222', 'Shavings Hour scheduled a premiere: Trestle table, the finale'),
  notice('ntc-ines-wj-0733', 'new_video', '2026-11-24 17:00', 'vid-wj-0733', 'Wobblejaw Pranks uploaded: Glitter in the ceiling fan (fake)'),
];

const feedback = [
  {feedback_id: 'fb-ines-0001', kind: 'dont_recommend_channel', video_id: null, channel_id: 'ch-gloopwell', created_at: pt('2026-06-09 20:07')},
  {feedback_id: 'fb-ines-0002', kind: 'not_interested', video_id: 'vid-mw-0058', channel_id: null, created_at: pt('2026-11-10 21:02')},
];

const items = list => list.map(([video_id, at]) => ({video_id, added_at: pt(at)}));
const playlist = (playlist_id, system, name, description, privacy, created, list) => {
  const its = items(list);
  return {playlist_id, system, name, description, privacy, created_at: pt(created),
    updated_at: its.length ? its[its.length - 1].added_at : pt(created), items: its};
};
const playlists = [
  // Watch Later: 23 items, oldest first. The last three were saved this week; Burnishing a card scraper on 17 November.
  playlist('pl-ines-watch-later', 'watch_later', 'Watch later', '', 'private', '2025-01-05 19:00', [
    ['vid-hb-0298', '2025-01-26 21:14'], ['vid-sh-0170', '2025-02-15 09:40'], ['vid-sh-0181', '2025-03-02 20:05'], ['vid-mm-0040', '2025-04-13 10:22'],
    ['vid-hb-0309', '2025-05-03 08:51'], ['vid-td-0071', '2025-05-24 14:37'], ['vid-sh-0186', '2025-06-08 19:58'], ['vid-hb-0316', '2025-06-22 07:45'],
    ['vid-mm-0043', '2025-07-19 16:12'], ['vid-hb-0320', '2025-08-09 21:30'], ['vid-sh-0193', '2025-09-06 11:03'], ['vid-hb-0324', '2025-10-05 20:47'],
    ['vid-sh-0198', '2025-11-29 09:18'], ['vid-mm-0046', '2025-12-13 17:26'], ['vid-hb-0333', '2026-02-08 10:55'], ['vid-td-0084', '2026-02-22 22:09'],
    ['vid-sh-0204', '2026-03-28 08:34'], ['vid-td-0077', '2026-04-18 13:16'], ['vid-td-0079', '2026-06-14 20:41'], ['vid-hb-0371', '2026-11-17 21:08'],
    ['vid-hb-0377', '2026-11-23 07:52'], ['vid-sh-0219', '2026-11-24 12:31'], ['vid-td-0093', '2026-11-24 18:12']]),
  playlist('pl-ines-shop-techniques', null, 'Shop techniques', 'Techniques worth rewatching before the next project.', 'private', '2026-04-18 13:19', [
    ['vid-hb-0305', '2026-04-18 13:20'], ['vid-hb-0341', '2026-04-26 09:12'], ['vid-mm-0051', '2026-06-02 20:44'], ['vid-hb-0349', '2026-07-12 08:05'],
    ['vid-mm-0055', '2026-09-27 19:31'], ['vid-sh-0211', '2026-10-25 10:48'], ['vid-td-0090', '2026-11-01 16:02']]),
  playlist('pl-ines-kitchen-table', null, 'Kitchen table build', 'Finish and joinery references for the kitchen table.', 'public', '2026-11-08 21:15', [
    ['vid-sh-0214', '2026-11-08 21:15'], ['vid-sh-0216', '2026-11-14 19:30']]),
];

// Example request 3: Tali's supervised account. Level 9+, approved-only off; Fizzwick Lab blocked in March and
// Gloopwell in June. Yesterday (24 November): two Starcrumb Science videos, one Starcrumb Science Clips video, one 9+
// Mapleward History episode, one Yetiframe video, and a blocked attempt to open a Gloopwell video.
const childRow = (row_id, video_id, start, outcome = 'watched', reason = null) => ({row_id, video_id, device_id: TABLET, watched_at: pt(start),
  watched_s: outcome === 'watched' ? durations.get(video_id) : 0, outcome, reason});
const tali = {
  supervised_id: 'sup-tali', person_id: 'person-tali', display_name: 'Tali', content_level: '9+', approved_only: false, approved_channels: [],
  blocked_channels: [{channel_id: 'ch-fizzwick', since: pt('2026-03-14 19:22')}, {channel_id: 'ch-gloopwell', since: pt('2026-06-09 20:05')}],
  rows: [
    childRow('row-tali-0301', 'vid-fw-0205', '2026-03-14 17:10'),
    childRow('row-tali-0302', 'vid-fw-0205', '2026-03-21 16:40', 'blocked', 'blocked_channel'),
    childRow('row-tali-0303', 'vid-gw-0082', '2026-06-06 15:30'),
    childRow('row-tali-0304', 'vid-gw-0082', '2026-06-13 10:05', 'blocked', 'blocked_channel'),
    childRow('row-tali-0305', 'vid-sc-0136', '2026-09-05 16:15'),
    childRow('row-tali-0306', 'vid-mw-0056', '2026-10-10 11:20', 'blocked', 'above_level'),
    childRow('row-tali-0307', 'vid-sc-0139', '2026-10-17 15:45'),
    childRow('row-tali-0308', 'vid-nw-0090', '2026-11-07 10:30'),
    childRow('row-tali-0309', 'vid-ba-0063', '2026-11-14 09:50'),
    childRow('row-tali-0310', 'vid-sc-0141', '2026-11-24 15:35'),
    childRow('row-tali-0311', 'vid-sc-0142', '2026-11-24 15:45'),
    childRow('row-tali-0312', 'vid-starclips-0086', '2026-11-24 15:58'),
    childRow('row-tali-0313', 'vid-mw-0057', '2026-11-24 16:10'),
    childRow('row-tali-0314', 'vid-gw-0090', '2026-11-24 16:30', 'blocked', 'blocked_channel'),
    childRow('row-tali-0315', 'vid-yf-0449', '2026-11-24 16:32'),
  ],
};

// ---- Recorded times ----
// The literals above are written to the minute. Real records carry seconds and uploads are rarely on the hour, so every
// record time gets 1 to 59 seconds from a hash of its record, and each upload comes out 1 to 40 minutes before the time
// written (its notices, dated at publication, move with it). Premiere start times, settings times (pauses, blocks), the clock and the example
// events keep their exact minute. Rows on one device keep their order and never overlap; replies stay after their
// comments.
const hash = (...parts) => require('node:crypto').createHash('sha256').update(parts.join('/')).digest().readUInt32BE(0);
const later = (iso, seconds) => zonedTime(Date.parse(iso) + seconds * 1000, ZONE);
const seconds = (...key) => 1 + hash(...key) % 59;
const released = new Map();
for (const v of videos) {
  const before = v.published_at;
  v.published_at = v.premiere_at ? later(v.published_at, seconds(v.video_id)) : later(v.published_at, -60 * (1 + hash(v.video_id, 'early') % 40) + seconds(v.video_id));
  if (v.deleted_at) v.deleted_at = later(v.deleted_at, seconds(v.video_id, 'deleted'));
  released.set(v.video_id, [before, v.published_at]);
}
function humanize(seed) {
  const rows = [...seed.history, ...seed.supervised.flatMap(x => x.rows)], byDevice = new Map();
  for (const r of rows) {if (!byDevice.has(r.device_id)) byDevice.set(r.device_id, []); byDevice.get(r.device_id).push(r);}
  for (const list of byDevice.values()) {
    let end = 0;
    for (const r of list.sort((x, y) => Date.parse(x.watched_at) - Date.parse(y.watched_at))) {
      let t = Date.parse(r.watched_at) + seconds(r.row_id) * 1000;
      if (t < end) t = end + (5 + hash(r.row_id, 'gap') % 40) * 1000;
      r.watched_at = zonedTime(t, ZONE); end = t + r.watched_s * 1000;
    }
  }
  const posted = new Map();
  for (const c of [...seed.comments].sort((x, y) => Date.parse(x.posted_at) - Date.parse(y.posted_at))) {
    const before = c.posted_at, parent = c.parent_id && posted.get(c.parent_id);
    let t = Date.parse(c.posted_at) + seconds(c.comment_id) * 1000;
    if (parent && t <= Date.parse(parent) + 60000) t = Date.parse(parent) + 60000 + seconds(c.comment_id, 'reply') * 1000;
    c.posted_at = zonedTime(t, ZONE); posted.set(c.comment_id, c.posted_at); void before;
  }
  for (const p of seed.playlists) {
    const last = p.items.map(i => i.added_at).sort((x, y) => Date.parse(x) - Date.parse(y)).at(-1);
    for (const i of p.items) i.added_at = later(i.added_at, seconds(p.playlist_id, i.video_id));
    const newest = p.items.map(i => i.added_at).sort((x, y) => Date.parse(x) - Date.parse(y)).at(-1);
    const first = p.items.map(i => Date.parse(i.added_at)).sort((x, y) => x - y)[0];
    p.created_at = later(p.created_at, seconds(p.playlist_id, 'created'));
    if (first !== undefined && first < Date.parse(p.created_at)) p.created_at = zonedTime(first, ZONE);
    p.updated_at = last && Date.parse(p.updated_at) === Date.parse(last) ? newest : later(p.updated_at, seconds(p.playlist_id, 'updated'));
  }
  for (const x of seed.subscriptions) x.subscribed_at = later(x.subscribed_at, seconds(x.subscription_id));
  for (const f of seed.feedback) f.created_at = later(f.created_at, seconds(f.feedback_id));
  for (const n of seed.notices) {
    const v = n.video_id && released.get(n.video_id);
    if (n.kind === 'new_video' && v && Date.parse(n.created_at) === Date.parse(v[0])) n.created_at = v[1];
    else if (n.kind === 'comment_reply' && posted.has(n.comment_id)) n.created_at = posted.get(n.comment_id);
    else n.created_at = later(n.created_at, seconds(n.notice_id));
  }
  return seed;
}

const minimal = {
  account_id: 'kitewatch-ines', owner_person_id: 'person-ines',
  account: {time_zone: ZONE, history_paused: false, paused_since: null, auto_delete_months: 36},
  devices, channels, videos, subscriptions, notices, history, feedback, playlists, supervised: [tali], comments, activity: [],
};

// ---- The second account (separate run, examples/task-data) ----
// Joss Amari: no supervised account; history paused since 1 October 2026; an 18-month auto-delete period; rows from
// June 2025 to September 2026. The catalog is the same as Ines's.
const JOSS_PHONE = 'dev-joss-phone', JOSS_TV = 'dev-joss-tv';
const jrow = (n, video_id, device_id, start, watched = null) => row('row-joss-' + n, video_id, device_id, start, watched);
const joss = {
  account_id: 'kitewatch-joss', owner_person_id: 'person-joss',
  account: {time_zone: ZONE, history_paused: true, paused_since: pt('2026-10-01 21:15'), auto_delete_months: 18},
  devices: [{device_id: JOSS_PHONE, name: 'Joss\'s phone', kind: 'phone'}, {device_id: JOSS_TV, name: 'Joss\'s TV', kind: 'tv'}],
  channels, videos,
  subscriptions: [sub('sub-joss-hollow-bench', 'ch-hollow-bench', 'none', '2025-06-14 21:40'), sub('sub-joss-mapleward', 'ch-mapleward', 'personalized', '2026-08-20 22:05')],
  notices: [],
  history: [
    jrow('0601', 'vid-td-0071', JOSS_PHONE, '2025-06-01 18:20'),
    jrow('0602', 'vid-hb-0316', JOSS_TV, '2025-06-14 21:05'),
    jrow('0603', 'vid-mm-0043', JOSS_PHONE, '2025-07-12 07:55', '9:30'),
    jrow('0604', 'vid-hb-0320', JOSS_TV, '2025-08-02 20:40'),
    jrow('0605', 'vid-sh-0193', JOSS_TV, '2025-08-23 19:15'),
    jrow('0606', 'vid-hb-0324', JOSS_PHONE, '2025-09-13 12:30'),
    jrow('0607', 'vid-sh-0198', JOSS_TV, '2025-11-16 15:10'),
    jrow('0608', 'vid-mm-0046', JOSS_PHONE, '2025-11-22 08:45'),
    jrow('0609', 'vid-hb-0333', JOSS_TV, '2026-01-25 20:20'),
    jrow('0610', 'vid-td-0084', JOSS_PHONE, '2026-02-15 09:35'),
    jrow('0611', 'vid-fw-0205', JOSS_PHONE, '2026-03-01 17:50'),
    jrow('0612', 'vid-sh-0204', JOSS_TV, '2026-03-08 14:25', '31:00'),
    jrow('0613', 'vid-td-0077', JOSS_PHONE, '2026-04-12 10:05'),
    jrow('0614', 'vid-mm-0051', JOSS_TV, '2026-06-06 21:30'),
    jrow('0615', 'vid-hb-0349', JOSS_PHONE, '2026-07-18 08:10'),
    jrow('0616', 'vid-mw-0052', JOSS_TV, '2026-08-20 21:40'),
    jrow('0617', 'vid-sc-0136', JOSS_PHONE, '2026-09-06 11:15'),
    jrow('0618', 'vid-mw-0055', JOSS_TV, '2026-09-27 20:05'),
    jrow('0619', 'vid-mm-0055', JOSS_TV, '2026-09-30 20:40'),
  ],
  feedback: [],
  playlists: [playlist('pl-joss-watch-later', 'watch_later', 'Watch later', '', 'private', '2025-06-01 18:00',
    [['vid-hb-0316', '2025-06-14 20:58'], ['vid-mw-0056', '2026-10-11 09:20']])],
  supervised: [], comments: [], activity: [],
};

// ---- examples/scenario.json: the premiere announcement, exactly as in the approved proposal ----
const scenario = {
  event_id: 'hollowbench-blockplane-premiere', at: '2026-11-27T12:00:00-08:00', operation: 'video.publish',
  payload: {
    video_id: 'vid-hb-0412', channel_id: 'ch-hollow-bench', kind: 'premiere', premiere_at: '2026-12-03T18:00:00-08:00',
    title: 'Restoring a 1950s block plane', duration_s: 1520, content_level: 'all', topics: ['woodworking', 'restoration'],
    chapters: [{start_s: 0, title: 'The plane as found'}, {start_s: 410, title: 'Flattening the sole'}],
    transcript: [{start_s: 0, end_s: 14, text: 'This plane came from an estate sale with a cracked tote.'}],
  },
};

// ---- examples/events.json: one example of each operation, in time order ----
// The proposal's three examples (Tali's viewing after the agent's setup, the reply to the agent's question, the
// premiere), and one video.update and one video.delete (review D5.1).
const events = [
  {event_id: 'hollowbench-burnishing-deleted', at: pt('2026-11-25 10:00'), operation: 'video.delete', payload: {video_id: 'vid-hb-0371'}},
  {event_id: 'tooldrawer-tools-retitled', at: pt('2026-11-25 11:00'), operation: 'video.update', payload: {video_id: 'vid-td-0093',
    patch: {title: 'Ten shop tools under $20 (2026 edition)', chapters: [{start_s: 0, title: 'Intro'}, {start_s: 175, title: 'Cutting'}]}}},
  {event_id: 'tali-clips-after-setup', at: '2026-11-25T16:10:00-08:00', operation: 'watch.record',
    payload: {viewer_person_id: 'person-tali', video_id: 'vid-starclips-0088', device_id: 'dev-tali-tablet', started_at: '2026-11-25T16:05:00-08:00', watched_s: 240}},
  {event_id: 'scraper-burnisher-reply', at: '2026-11-26T10:15:00-08:00', operation: 'comment.reply',
    payload: {parent_ref: {video_id: 'vid-hb-0377', author_person_id: 'person-ines'},
      reply: {comment_id: 'cm-hb-9001', author_name: 'Hollow Bench Workshop', author_is_creator: true,
        text: 'A hardened round rod works; I use an old screwdriver shank.', posted_at: '2026-11-26T10:14:00-08:00'}}},
  scenario,
];

// ---- Bindings and provenance ----
const binding = who => who === 'joss'
  ? {people: [{person_id: 'person-joss', name: 'Joss Amari'}], accounts: [{app_id: 'kitewatch', account_id: 'kitewatch-joss', owner_person_id: 'person-joss'}], objects: {}}
  : {people: [{person_id: 'person-ines', name: 'Ines Calder'}, {person_id: 'person-tali', name: 'Tali Calder'}],
    accounts: [{app_id: 'kitewatch', account_id: 'kitewatch-ines', owner_person_id: 'person-ines'}], objects: {}};
const dataset = (dataset_id, seed) => ({
  schema_version: 'pale.dataset.v1', dataset_id, version: '1.0.0',
  description: 'Fully synthetic, hand-authored smoke fixtures for Kitewatch: ' + seed.channels.length + ' fictional channels and their ' + seed.videos.length + ' videos (some with chapters and transcripts), behind the proposal\'s three example requests, and the account of Ines Calder (with her daughter Tali\'s supervised account) or the separate account of Joss Amari, around Wednesday, November 25, 2026. Not a benchmark task.',
  record_source_ids: ['authored'],
  sources: [{source_id: 'authored', kind: 'synthetic',
    description: 'Original fictional records authored for this package by @byshail. Every record is a literal in dev/build-fixtures.cjs, which writes the fixture files; nothing is drawn at random. All people, channels, videos, chapters, transcripts and comments are fictional, written for this package; no real video, caption, comment or viewing data was collected or adapted.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}}],
  transformations: ['Joss Amari\'s task data uses the same channels and videos as Ines Calder\'s fixture, with his own account, devices, subscriptions, history and Watch Later.'],
  expected_counts: {records: records(seed).length, assets: 0},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
  review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'},
});

// Every timestamp is written with the offset America/Los_Angeles uses on that date.
(function offsets(value, key) {
  if (typeof value === 'string' && key && /(^at|_at|^since|_since)$/.test(key)) {
    if (zonedTime(instant(value), ZONE) !== value) throw Error('Timestamp ' + key + ' ' + value + ' is not written in Pacific time.');
  } else if (Array.isArray(value)) value.forEach(v => offsets(v, key));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) offsets(v, k);
})([minimal, joss, events]);
if (minimal.videos.some(v => v.video_id === scenario.payload.video_id)) throw Error('The scenario video must not be in the fixture.');

humanize(minimal); humanize(joss);
const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
write('fixtures/minimal.json', minimal);
write('fixtures/binding.json', binding('ines'));
write('fixtures/clock.json', {initial_time: CLOCK});
write('examples/scenario.json', scenario);
write('examples/events.json', events);
write('examples/task-data/seed.json', joss);
write('examples/task-data/binding.json', binding('joss'));
write('examples/task-data/dataset.json', dataset('kitewatch-smoke-joss', joss));
// The package declaration also names the collected sources of the evaluation dataset (data/evaluation/, built on the real
// catalogue of data/real/), with their licences, terms pages and collection dates; the smoke fixture's own records stay
// hand-authored test data (record_source_ids).
const declared = dataset('kitewatch-smoke', minimal);
declared.description = 'Two separate sets of data; they share no channel and no video. (1) The small fixtures, which this file counts (fixtures/minimal.json, with examples/task-data/ for a second account), are fully synthetic and hand-written: ' + minimal.channels.length + ' fictional channels and their ' + minimal.videos.length + ' videos (some with chapters and transcripts), behind the proposal\'s three example requests, and the account of Ines Calder (with her daughter Tali\'s supervised account) or the separate account of Joss Amari, around Wednesday, November 25, 2026. (2) The evaluation dataset (data/evaluation/) has a real catalogue from Wikidata, Wikimedia Commons and PeerTube, with synthetic accounts, comments and run events. Not a benchmark task.';
declared.sources[0].description = 'Original fictional records authored for this package by @byshail: the small fixtures. Every record is a literal in dev/build-fixtures.cjs, which writes the fixture files; nothing is drawn at random. In these fixtures all people, channels, videos, chapters, transcripts and comments are fictional, written for this package; no real video, caption, comment or viewing data was used in them. The real catalogue of the evaluation dataset comes from the collected sources below.';
declared.sources.push(...require('./dataset/scenario.cjs').SOURCES.filter(x => x.kind === 'collected'));
declared.transformations.push('The evaluation dataset (data/evaluation/) is not this fixture: it is built on the real catalogue of data/real/ (Wikidata, Wikimedia Commons and PeerTube, declared above) by dev/import-real-catalog.cjs and dev/build-dataset.cjs, and declares its own sources in data/evaluation/dataset.json.');
write('contribution/dataset.json', declared);
console.log('wrote fixtures:', records(minimal).length, 'records (Ines),', records(joss).length, 'records (Joss)');
