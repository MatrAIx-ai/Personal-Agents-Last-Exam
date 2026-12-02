'use strict';
// Composes Kitewatch's pictures from the motif library, the settings and the faces:
// - a video thumbnail (320×180): the setting of the channel's subject, the object its title names, often the channel's
//   presenter, and one or two big title words, in one of several layouts (hero, presenter, before and after, versus,
//   ranked, question, documentary banner);
// - a chapter frame: a still from inside the video, the object the chapter title names, framed differently per chapter,
//   with no title text, as a frame of a video has none;
// - a channel picture (a round emblem, an animal or the presenter's face) and a commenter's picture (a face, or a pet,
//   landscape or other picture, never initials).
// Everything is chosen from the record (title, chapter title, channel, topics) and a generator seeded with its ID.
const K = require('./kit.cjs'), M = require('./motifs.cjs'), S = require('./scenes.cjs'), P = require('./people.cjs');
const {rng, g, rect, circ, ell, path, poly, outlined, fitSize, svg, hsl, WOOD, PLASTIC, STEEL, n} = K;

// ---------- what a title is about ----------
// Each subject has its own ordered keyword table, so "sand" means sandpaper in the shop and dunes on the coast.
// An entry is [pattern, motif, word]; without a word, the matched text is shown.
const KEYWORDS = {
  shop: [
    [/burnish/, 'burnisher'], [/card scraper|cabinet scraper|scraper plane|scraper/, 'scraper', 'SCRAPER'], [/spokeshave/, 'spokeshave'],
    [/dovetail jig|dovetail marker|dovetails?/, 'dovetail', 'DOVETAILS'], [/mortise and tenon|mortis\w*|tenons?|drawbore|joinery|joints/, 'tenon'],
    [/router plane|shoulder plane|block planes?|jack plane|smoothing plane|smoother|plow plane|molding planes|plane iron|plane blades|planes?|shooting board|fettling/, 'plane'],
    [/bandsaw|resaw\w*|table saw|tracksaw|planer/, 'bandsaw'], [/chisels?|paring/, 'chisel'],
    [/saw till|sawbench|saw files|saw nuts|pull saw|coping saw|handsaw|rip saw|dovetail saw|mitre box|saw/, 'saw'],
    [/mallets?/, 'mallet'], [/hand screws|cauls|clamps?|glue-ups?/, 'clamp'], [/vise/, 'vise'], [/marking gauge|bevel gauge|depth gauge|gauges?|winding sticks|dividers/, 'gauge'],
    [/speed square|try square|combination square|squares?/, 'square'], [/rasps?/, 'rasp'], [/marking kni\w+|utility knife|pocket knife|hook knife|butter knife|kni\w+|kolrosing/, 'knife'],
    [/brace|auger/, 'brace'], [/cordless drill|hand drill|brad point|countersink|hole saws|drill|bits/, 'drill'], [/grinder/, 'grinder'],
    [/sharpen\w*|honing|hone|diamond plates?|water stones|stones|compound/, 'stone'], [/goblet|hollow form|lathe|turning|chucks|gouge|skew/, 'lathe'],
    [/pepper mill|rolling pin/, 'lathe'], [/bowls?/, 'bowl'], [/spinning tops/, 'top'], [/spoons?/, 'spoon'], [/axe|adze|hewing|green wood/, 'axe'],
    [/tape measures?|measuring tapes|tape/, 'tape'], [/steel rules|story sticks|knife lines|ruler/, 'ruler'], [/sanding|sandpaper|random orbit|steel wool/, 'sandpaper'],
    [/glue/, 'glue'], [/level/, 'level'], [/pencil/, 'pencil'], [/hinges?/, 'hinge'],
    [/slab|log|lumber|offcuts?|scrap|storm wood|blanks/, 'slab'], [/windsor stool|stools?/, 'stool'], [/chairs?|spindles/, 'chair'],
    [/trestle/, 'trestle'], [/desk|laptop stand/, 'desk'], [/nightstand|side table|coffee table|tables?|tray/, 'table'],
    [/dresser|drawers?|dividers/, 'drawers'], [/bookcase|bookends|shelf|spice rack/, 'bookcase'], [/cabinets?|hutch|sideboard|carcase/, 'cabinet'],
    [/blanket chest|tool chest|chest/, 'chest'], [/box/, 'box'], [/hall bench|entry bench|workbench|bench hook|bench dogs|bench cookies|bench/, 'bench'],
    [/ebonizing|shellac|varnish|polish|milk paint|dye|stain|oil|wax|finish\w*|fuming|grain filling/, 'can'], [/brush/, 'brush'],
    [/safety glasses|glasses/, 'glasses'], [/hearing|headphone/, 'earmuffs'], [/dust masks?|apron/, 'glasses'], [/screwdrivers?|screws/, 'screwdriver'],
    [/nail\w*|hammer/, 'hammer'], [/router/, 'router'], [/vacuum|dust extractor|dust pan/, 'vacuum'], [/calipers|moisture meter/, 'calipers'],
    [/clock/, 'clock'], [/phone amplifier/, 'drawers'], [/bird feeder/, 'house'], [/coaster|cutting boards/, 'slab'], [/plant stand/, 'sprout'], [/coat hooks|key holder|knife strip|magnet\w*/, 'magnet'],
    [/rust|restor\w*|flea market|thrift|yard sales|garage sale|estate sale|scrapyard|second-?hand|used tools/, 'toolbox'], [/gift/, 'toolbox'], [/mailbag|questions/, 'toolbox'],
    [/edge banding|trimmer/, 'router'], [/pocket hole|jig/, 'drill'], [/handle repairs|handle/, 'chisel'], [/mitre template|reference faces/, 'square'],
    [/sample board|colour matching/, 'can'], [/under an hour|six projects/, 'clock'], [/year of sunday|long-term|years of/, 'calendar'], [/shop tools|garage shop/, 'toolbox'],
  ],
  game: [
    [/kart|drift|grand prix|rally|racers?|races?|racing|lava loop|time trial|shortcut|winter cup|comeback/, 'kart'], [/banana/, 'banana'],
    [/lighthouse/, 'lighthouse'], [/maps?\b|mapping|atlas/, 'map'], [/fleet|admirals|tidewrack|harbour|ferry|pier/, 'ship'], [/spreadsheet|economy|charts|patch notes|logistics/, 'chart'],
    [/turnip/, 'turnip'], [/frog|puddle plungers/, 'frog'], [/cartridge|hardware|manuals?|retro|classic|save system/, 'cartridge'], [/halloween|lights off|mossgrave/, 'ghost'],
    [/music box|melody/, 'note'], [/\bcat\b/, 'cat'], [/bridge/, 'bridge'], [/boss\w*|villains?|frost king|goblin|stranger/, 'sword'], [/moonkeep/, 'moon'],
    [/village|town|fountain|roofs|square|stackwold/, 'castle'], [/farm/, 'turnip'], [/sweet rolls|cake/, 'cake'], [/pie\b/, 'pie'], [/chowder|soup|stew/, 'pot'], [/sandwich/, 'sandwich'],
    [/trail mix|energy bars|breakfasts?|feast/, 'pancake'], [/cloud bridge|skies|floating/, 'cloud'], [/orchard/, 'tree'], [/timeline|five years|cut content|lost level|explained|story/, 'scroll'],
    [/party|pickles|mini-game/, 'confetti'], [/arena|tumbleyard|co-op|teammates|viewers/, 'controller'], [/brother|swapped|controls/, 'controller'], [/skyfern|lumen vale/, 'map'],
    [/endings?/, 'scroll'], [/ranked|ranking/, 'trophy'], [/sick day|cosy|rainy/, 'cloud'], [/questions/, 'controller'], [/comet/, 'comet'], [/fifty years|saga/, 'scroll'],
    [/gloomtrain|finale/, 'ghost'],
  ],
  comedy: [
    [/googly/, 'eyes'], [/rooster/, 'rooster'], [/parrot/, 'parrot'], [/office chair|chair/, 'chair'], [/socks?/, 'sock'], [/sticky notes|labels?|relabelled|minutes/, 'sticky'],
    [/moving day/, 'box'], [/cereal/, 'bowl'], [/cardboard twin|cardboard boxes|cardboard/, 'box'], [/skeleton|halloween/, 'skeleton'], [/doorbell/, 'doorbell'], [/snow/, 'snowman'],
    [/glitter|birthday/, 'confetti'], [/remote/, 'remote'], [/\bcat\b/, 'cat'], [/mime/, 'mask'], [/silent dinner|dinner|cooking show/, 'pot'], [/jar/, 'jar'],
    [/bathroom/, 'clock'], [/muffin/, 'muffin'], [/snowman/, 'snowman'], [/sock detectives|lost sock/, 'sock'], [/dragon/, 'dragon'], [/pancake/, 'pancake'],
    [/vegetables/, 'onion'], [/fridge/, 'eyes'], [/alarm/, 'clock'], [/polka/, 'note'], [/lease/, 'house'],
  ],
  science: [
    [/purr|\bcat\b|biscuit/, 'cat'], [/firefl/, 'firefly'], [/honey|nectar|bee/, 'bee'], [/popcorn/, 'popcorn'], [/salt in the sea/, 'whale', 'SALTY SEA'], [/sea\b|ocean/, 'whale'], [/magnets?/, 'magnet'],
    [/yawn/, 'eyes'], [/snowflake/, 'snowflake'], [/bats?\b/, 'bat'], [/ice\b/, 'ice'], [/hiccup/, 'eyes'], [/penguin/, 'penguin'], [/clouds?/, 'cloud'], [/worm/, 'worm'],
    [/turns one|birthday/, 'cake'], [/sky/, 'rainbow'], [/loudest animal/, 'whale'], [/rocks?/, 'rocks'], [/trees?/, 'tree'], [/plants? sleep|plants?/, 'sprout'], [/volcano/, 'volcano'],
    [/seeds?/, 'sprout'], [/rainbow/, 'rainbow'], [/thunder|lightning/, 'lightning'], [/fish/, 'fish'], [/leaves/, 'leaf'], [/egg drop/, 'egg'], [/egg/, 'egg'], [/spider|silk/, 'spider'],
    [/animal|bug|six legs/, 'bug'], [/space|meteor|shooting stars/, 'comet'], [/weather/, 'rain'], [/fails/, 'flask'], [/balloon/, 'balloon'], [/rain gauge|rain/, 'rain'],
    [/crystal/, 'crystal'], [/solar|s'mores|sun\b|how hot/, 'sun'], [/helicopter/, 'helicopter'], [/lemon/, 'lemon'], [/pinhole|camera/, 'camera'], [/rocket/, 'rocket'],
    [/marble/, 'marble'], [/sundial/, 'clock'], [/lava lamp/, 'lavalamp'], [/secret messages/, 'letter'], [/paper bridge|bridge/, 'bridge'],
    [/mold|bread/, 'lens'], [/gecko/, 'gecko'], [/ants?\b/, 'ant'], [/pollen/, 'pollen'], [/tardigrade/, 'tardigrade'], [/salt and sugar|crystals/, 'crystal'], [/butterfly|chrysalis/, 'butterfly'],
    [/hair, thread/, 'spider'], [/drop|zoo|duckweed/, 'lens'], [/gills/, 'fish'], [/frog/, 'frog'], [/mushroom/, 'mushroom'], [/hedge/, 'spider'], [/pond|water striders/, 'pond'], [/beaver|dam/, 'dam'],
    [/jar ecosystem|jar/, 'jar'], [/hitchhiking seeds|socks/, 'sprout'], [/celery|food colouring/, 'flask'], [/dragonfly/, 'dragonfly'],
    [/moon/, 'moon'], [/mars/, 'planet'], [/jupiter/, 'planet'], [/black holes?/, 'blackhole'], [/twinkle|stars?/, 'star'], [/comet/, 'comet'], [/rockets?/, 'rocket'], [/kettle|orbits/, 'kettle'],
    [/sleeping|no down/, 'rocket'], [/explosion/, 'star'], [/far/, 'moon'],
  ],
  kitchen: [
    [/yeast|sourdough/, 'bread'], [/caramel/, 'pot'], [/ice cream/, 'icecream'], [/apple/, 'apple'], [/soda/, 'soda'], [/dressing/, 'bottle'], [/salt/, 'crystal'],
    [/egg whites|egg timer|egg/, 'egghalf'], [/muffins?/, 'muffin'], [/chili/, 'chili'], [/potatoes?/, 'potato'], [/onions?/, 'onion'],
    [/fisherman's pie|pie/, 'pie'], [/sweet rolls|cake/, 'cake'], [/trail mix/, 'jar'], [/chowder|soup|stew|feast/, 'pot'], [/sandwich/, 'sandwich'], [/energy bars|breakfasts?/, 'pancake'],
  ],
  history: [
    [/fire wardens|fire/, 'torch'], [/salt roads|price|bread prices/, 'money'], [/ice harvest/, 'ice'], [/canal horses|horses?|drovers|cattle/, 'horse'], [/lighthouses?/, 'lighthouse'],
    [/town clock|clockmakers|clocks?|before clocks/, 'clock'], [/plague doctors|plague/, 'plague'], [/harvest/, 'wheat'], [/cathedral|pilgrim/, 'cathedral'], [/pigeon/, 'pigeon'],
    [/washday/, 'barrel'], [/floods?|storm|coastline/, 'storm'], [/market|fair/, 'market'], [/bread/, 'bread'], [/coffee/, 'coffee'], [/bridges?/, 'bridge'], [/night soil|sewers|cesspits/, 'barrel'],
    [/sieges|castle|knight|armour/, 'castle'], [/without a summer/, 'snowflake'], [/postal|messages|letters?/, 'letter'], [/ports|sailing ships|ship/, 'ship'], [/sea monsters/, 'seamonster'],
    [/cooper|barrel/, 'barrel'], [/candles?|chandler/, 'candle'], [/wheelwright/, 'wheel'], [/thatch/, 'roof'], [/rope walk|rope/, 'rope'], [/butter churn/, 'churn'], [/apothecary/, 'apothecary'],
    [/blacksmith/, 'anvil'], [/cobbler/, 'boot'], [/farmhouse kitchen|midwinter/, 'pot'], [/millers?|water wheel|flour/, 'watermill'], [/glassblowers|window panes/, 'glassblow'],
    [/scribes|almanac|logbooks|charters/, 'scroll'], [/tanneries/, 'barrel'], [/town crier/, 'bell'], [/hat makers|felt/, 'hat'], [/milestones?/, 'milestone'],
    [/packhorse|coaching inns|inns/, 'inn'], [/toll/, 'tollgate'], [/ferr/, 'ferry'], [/corduroy|causeways|hollow ways|roads?|route/, 'signpost'], [/mountain passes|hospices/, 'mountain'],
    [/signposts/, 'signpost'], [/shells/, 'shell'], [/stagecoach/, 'coach'], [/pyramid/, 'pyramid'], [/winter market|frozen river/, 'snowflake'], [/puppet|seagull/, 'puppet'],
  ],
  math: [
    [/honeycomb|bee/, 'honeycomb'], [/million|counting|count/, 'numbers'], [/odd|even|zero/, 'numbers'], [/fractions?|pizza|halves|quarters|folding paper/, 'pizza'],
    [/hands|times tables/, 'hand'], [/triangle|patterns/, 'triangle'], [/mile/, 'ruler'], [/symmetry|garden/, 'butterfly'], [/cards|shuffling/, 'cards'], [/jellybeans/, 'jellybeans'],
    [/angles/, 'triangle'], [/sixty minutes|hour/, 'clock'], [/magic tricks|magic/, 'magichat'], [/every four years|extra day/, 'calendar'], [/shapes|floor/, 'shapes'],
    [/bead strings|beads/, 'abacus'], [/wolf|goat|cabbage|puzzle/, 'wolf'], [/coins|fives/, 'money'], [/tangram/, 'tangram'],
  ],
  earth: [
    [/islands?/, 'island'], [/glaciers?|ice\b/, 'mountain'], [/borders|countries|time zones|sun sets/, 'globe'], [/rivers?|meander|delta|floodplain|where a river begins/, 'river'],
    [/mountains?|ridge|scree|landslide|pass/, 'mountain'], [/driest|dunes?|desert|hottest/, 'dune'], [/waterfalls?|plunge pools/, 'waterfall'], [/lakes?|bogs?/, 'pond'],
    [/maps?|atlas|chart|contour|coastline drawn/, 'map'], [/caves?|sinkholes?|limestone/, 'cave'], [/volcano/, 'volcano'], [/rain shadows?/, 'rain'], [/potato/, 'potato'],
    [/fjords?|gorge|valley/, 'mountain'], [/tides?|rip currents|bays?|wave/, 'wave'], [/rock pools|rocks|boulders/, 'rocks'], [/lighthouses?/, 'lighthouse'], [/harbour/, 'ship'],
  ],
  craft: [
    [/snow globe/, 'snowglobe'], [/pumpkin/, 'pumpkin'], [/magnetic/, 'magnet'], [/lanterns?/, 'paperlantern'], [/comet mobile|mobile/, 'mobile'], [/pop-up cards?/, 'popup'],
    [/paper boats?/, 'paperboat'], [/origami|frogs/, 'origami'], [/puppet/, 'puppet'], [/photos/, 'camera'], [/slime|bounces/, 'slime'],
  ],
};
// The subject of a channel, from its topics.
function domainOf(topics) {
  const t = new Set(topics || []);
  if (t.has('cooking') && t.has('science')) return 'kitchen';
  if (t.has('slime') || t.has('crafts')) return 'craft';
  if (t.has('math')) return 'math';
  if (t.has('history')) return 'history';
  if (t.has('geography') || t.has('oceans')) return 'earth';
  if (t.has('gaming')) return 'game';
  if (t.has('pranks') || t.has('comedy')) return 'comedy';
  if (t.has('science') || t.has('space') || t.has('nature') || t.has('experiments')) return 'science';
  if (t.has('cooking')) return 'kitchen';
  return 'shop';
}
const FALLBACK = {shop: ['plane', 'chisel', 'saw', 'clamp', 'square', 'toolbox', 'mallet'], game: ['controller', 'sprite', 'sword', 'castle', 'trophy'], comedy: ['eyes', 'confetti', 'sticky', 'box'],
  science: ['flask', 'magnet', 'microscope', 'atom', 'rocket'], kitchen: ['pot', 'kettle', 'egghalf', 'bread'], history: ['scroll', 'castle', 'candle', 'clock'], math: ['numbers', 'dice', 'shapes', 'abacus'],
  earth: ['globe', 'compass', 'mountain', 'map'], craft: ['scissors', 'slime', 'origami']};
const SCENES = {shop: ['workshop', 'benchtop', 'garage'], game: ['arcade', 'blocks'], comedy: ['room', 'stage'], science: ['lab', 'playroom'], kitchen: ['kitchen'],
  history: ['parchment', 'oldtown'], math: ['chalkboard', 'playroom'], earth: ['hills', 'coast', 'maptable'], craft: ['craft', 'slimetable']};
// Channels whose setting, presenter or picture is their own.
const CHANNEL = {
  'ch-hollow-bench': {avatar: 'plane', host: 0.2}, 'ch-shavings-hour': {avatar: 'face', host: 0.55}, 'ch-tool-drawer': {avatar: 'toolbox', host: 0.5},
  'ch-mitre-moss': {avatar: 'brush', host: 0.3}, 'ch-grumblecart': {avatar: 'kart', host: 0.55}, 'ch-yetiframe': {avatar: 'yeti', host: 0, scenes: ['arcade', 'oldtown']},
  'ch-wobblejaw': {avatar: 'eyes', host: 0.75}, 'ch-pixel-pantry': {avatar: 'pie', host: 0.35, scenes: ['kitchen', 'arcade']}, 'ch-starcrumb': {avatar: 'star', host: 0.5},
  'ch-starclips': {avatar: 'comet', host: 0.3}, 'ch-fizzwick': {avatar: 'flask', host: 0.55}, 'ch-mapleward': {avatar: 'castle', host: 0}, 'ch-numberwhirl': {avatar: 'numbers', host: 0.3},
  'ch-bramble-atlas': {avatar: 'globe', host: 0.1, scenes: ['hills', 'maptable']}, 'ch-gloopwell': {avatar: 'slime', host: 0.45, scenes: ['slimetable']}, 'ch-spoon-bench': {avatar: 'spoon', host: 0.4, scenes: ['hills', 'workshop']},
  'ch-quarter-sawn': {avatar: 'face', host: 0.55}, 'ch-lathe-linden': {avatar: 'bowl', host: 0.35}, 'ch-offcut-office': {avatar: 'face', host: 0.45}, 'ch-rasp-ruler': {avatar: 'rasp', host: 0.15},
  'ch-clamp-rack': {avatar: 'clamp', host: 0.5}, 'ch-bargain-bench': {avatar: 'face', host: 0.6}, 'ch-pocket-raccoon': {avatar: 'raccoon', host: 0, scenes: ['blocks', 'arcade']},
  'ch-lagspire': {avatar: 'chart', host: 0.25}, 'ch-turnip-arcade': {avatar: 'turnip', host: 0.3, scenes: ['arcade']}, 'ch-cobble-carto': {avatar: 'compass', host: 0.1, scenes: ['blocks']},
  'ch-respawn-rooster': {avatar: 'rooster', host: 0.5, scenes: ['arcade']}, 'ch-sock-drawer': {avatar: 'sock', host: 0.6}, 'ch-muffin-tin': {avatar: 'muffin', host: 0, scenes: ['stage', 'playroom']},
  'ch-pondwater': {avatar: 'frog', host: 0.2, scenes: ['hills', 'scope']}, 'ch-orbit-kettle': {avatar: 'kettle', host: 0.25, scenes: ['space']}, 'ch-kitchen-atom': {avatar: 'atom', host: 0.45},
  'ch-mossy-scope': {avatar: 'microscope', host: 0.1, scenes: ['scope']}, 'ch-lantern-ledger': {avatar: 'lantern', host: 0}, 'ch-old-road': {avatar: 'signpost', host: 0, scenes: ['hills', 'parchment']},
  'ch-granary': {avatar: 'wheat', host: 0, scenes: ['parchment', 'playroom']}, 'ch-abacus-alley': {avatar: 'abacus', host: 0.2}, 'ch-tideline': {avatar: 'wave', host: 0.1, scenes: ['coast', 'maptable']},
  'ch-ridge-river': {avatar: 'mountain', host: 0.15, scenes: ['hills']}, 'ch-paper-comet': {avatar: 'paperboat', host: 0.3},
};
function topic(title, domain, r) {
  const t = title.toLowerCase();
  for (const [re, motif, word] of KEYWORDS[domain]) {
    const m = re.exec(t);
    if (m) return {motif, word: word || m[0].toUpperCase(), matched: true};
  }
  return {motif: r.pick(FALLBACK[domain]), word: null, matched: false};
}
// A second object for a "versus" title: the second keyword in it, if any.
function second(title, domain, first) {
  const t = title.toLowerCase();
  for (const [re, motif, word] of KEYWORDS[domain]) { const m = re.exec(t); if (m && motif !== first) return {motif, word: word || m[0].toUpperCase()}; }
  return null;
}
const WORD_MAX = 11;
const STOP = /^(actually|that|with|from|your|what|when|where|which|this|than|they|them|then|there|these|those|have|into|were|does|about|every|really|would|could|should|after|before|while|still|again|without|things|other|nobody|only|just|some|more|most|over|under|first|best|made|make|will|being|their|here)$/i;
// The big words: a price or a count when the title has one, otherwise the object's word or the title's own words.
function hook(title, found) {
  const money = /\$\d+/.exec(title);
  if (money) return money[0];
  const num = /\b(No\. \d+|\d+ (?:years?|months?|races?|minutes?|clamps|tools|projects|drawers|coats?))\b/i.exec(title);
  if (num) return num[0].toUpperCase();
  if (found.word && found.word.length <= 16) return found.word;
  const words = title.replace(/[^A-Za-z0-9' ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.test(w));
  return (words.sort((a, b) => b.length - a.length)[0] || title.split(' ')[0]).toUpperCase().slice(0, WORD_MAX + 3);
}
// When another video in the dataset already has this object and word, the big word becomes the first word of this
// title that the other titles do not have ("BUTTER" slime, "CABINET" scraper) and the layout changes, so no list (a
// channel, a search, the feed) shows the same picture twice. The video with the lowest ID keeps the plain word.
const VERB = /^(changes|fixing|making|storing|spreads|stays|using|getting|keeping|chases)$/i, MINOR = /^(what|would|could|should|your|this|that|with|from|have|for|the|and|who|why|how)$/i;
// The candidate words, best first.
function distinct(title, others, word) {
  const seen = new Set([...others.flatMap(t => t.toLowerCase().match(/[a-z0-9$']+/g) || []), word.toLowerCase()]), words = title.match(/[A-Za-z0-9$']+/g) || [];
  const first = words.filter(x => (x.length > 3 || /\d/.test(x)) && !STOP.test(x) && !VERB.test(x) && !seen.has(x.toLowerCase())).map(x => x.toUpperCase());
  // Only a short or common word tells the titles apart: it goes before the object's word ("FIRST LATHE").
  const then = words.filter(x => x.length > 2 && !MINOR.test(x) && !seen.has(x.toLowerCase())).sort((a, b) => b.length - a.length).map(x => (x + ' ' + word).toUpperCase());
  return [...first, ...then];
}
// The (object, word) pair of every video, and the videos that share each pair.
function pairs(videos, channels) {
  const keyOf = new Map(), groups = new Map();
  for (const v of videos) {
    const f = topic(v.title, domainOf(channels.get(v.channel_id).topics), rng('thumb/' + v.video_id)), k = f.motif + '|' + hook(v.title, f);
    keyOf.set(v.video_id, k);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(v);
  }
  return {keyOf, groups};
}
function plan(video, channel, shared) {
  const domain = domainOf(channel.topics), found = topic(video.title, domain, rng('thumb/' + video.video_id)), word = hook(video.title, found);
  const group = shared?.groups.get(shared.keyOf.get(video.video_id)) || [], others = group.filter(v => v.video_id !== video.video_id);
  if (!others.some(v => v.video_id < video.video_id)) return {found, word, domain, clash: false};
  // The first candidate whose pair no other video uses.
  const used = new Set(shared.keyOf.values()), next = distinct(video.title, others.map(v => v.title), word).find(w => !used.has(found.motif + '|' + w));
  return {found, word: next || word, domain, clash: true};
}
const CUES = [[/explained|explains/, 'EXPLAINED'], [/ranked|ranking/, 'RANKED'], [/compared|versus|\bvs\b/, 'VS'], [/tested|test\b/, 'TESTED'], [/part (\d)/, m => 'PART ' + m[1]],
  [/finale|the last chapter|finished/, 'FINALE'], [/fails?\b|regret|ignored|almost gave up|wrong/, 'FAIL'], [/restor\w*|brought back|rebuil\w*|repair\w*|fix\w*|tuned|made to work|made safe|made precise/, 'FIXED'],
  [/under \$\d+|cheap\w*|budget|bargain|clearance|for \$\d+|costs? less/, 'CHEAP'], [/one year|two years|years? on|a year|months later|later\b/, 'LONG TERM'], [/beginners|first\b|basics/, 'BASICS'],
  [/hard mode|challenge/, 'HARD'], [/secret|hidden|nobody/, 'SECRET'], [/\?$/, '?']];
function cue(title) {
  const t = title.toLowerCase();
  for (const [re, out] of CUES) { const m = re.exec(t); if (m) return typeof out === 'function' ? out(m) : out; }
  return null;
}

// ---------- colours for one picture ----------
function colours(r, title) {
  const t = title.toLowerCase();
  const c = {wood: r.pick(WOOD), wood2: r.pick(WOOD), plastic: r.pick(PLASTIC), plastic2: r.pick(PLASTIC), accent: hsl(r.int(360), 70, 55), metal: r.pick([STEEL, '#7d8a96', '#4b5560', '#b0b8bd', '#5f7f8f'])};
  if (c.plastic2 === c.plastic) c.plastic2 = PLASTIC[(PLASTIC.indexOf(c.plastic) + 3) % PLASTIC.length];
  if (/walnut/.test(t)) c.wood = '#6b4424'; if (/cherry/.test(t)) c.wood = '#b0603a'; if (/oak|ash|pine|maple|linden|poplar|birch/.test(t)) c.wood = '#d9b07a';
  const slime = [[/glow/, '#c8ff5a'], [/galaxy/, '#4a2a98'], [/butter/, '#f5d98a'], [/clear/, '#bfe8f5'], [/crunchy/, '#ff9ad5'], [/pumpkin/, '#ef7d2d'], [/cloud|snow/, '#eef7ff'], [/magnetic/, '#3a3a40'], [/colour|sun/, '#c58aff'], [/bounce/, '#2fd3c0']]
    .find(([re]) => re.test(t));
  c.slime = slime ? slime[1] : hsl(r.int(360), 75, 62); c.sparkle = /galaxy|glitter|glow/.test(t); c.bounce = /bounce/.test(t);
  c.planet = /mars|rusty/.test(t) ? '#c9502a' : /jupiter/.test(t) ? '#d9a066' : hsl(r.int(360), 55, 55); c.ring = /jupiter/.test(t) ? false : r.chance(0.4);
  c.leaf = /change color|autumn|leaves/.test(t) ? r.pick(['#e07a2a', '#d6453d', '#f2b632']) : '#3f9a4a';
  c.fur = r.pick(['#e9a55a', '#8d96a0', '#3a3a3a', '#f5f1e6', '#c98b4a']); c.hat = /hat/.test(t);
  c.fish = r.pick(['#ef8a3a', '#3f86c4', '#e0507f', '#f2b632']); c.bird = r.pick(['#9aa5ad', '#8d6a4a', '#5a6b8a']);
  c.label = /shellac/.test(t) ? 'SHELLAC' : /varnish/.test(t) ? 'VARNISH' : /oil/.test(t) ? 'OIL' : /wax/.test(t) ? 'WAX' : /paint/.test(t) ? 'PAINT' : /dye|stain/.test(t) ? 'STAIN' : 'FINISH';
  return c;
}
const TEXT = [['#ffffff', '#111111'], ['#ffe14a', '#111111'], ['#111111', '#ffffff'], ['#ff4f3f', '#ffffff'], ['#7af0ff', '#0b1f2a'], ['#ffffff', '#c0392b']];

// ---------- pieces ----------
const place = (name, x, y, size, rot, r, c, a = {}) => g('translate(' + n(x) + ' ' + n(y) + ') scale(' + n(size / 100) + ')' + (rot ? ' rotate(' + n(rot) + ' 50 50)' : ''), (M[name] || M.toolbox)(r, c)) ;
const shadow = (x, y, w) => ell(x, y, w / 2, w / 10, 'rgba(0,0,0,0.22)');
function bigWord(word, cx, cy, maxW, maxSize, colour, rot = 0, oneLine = false) {
  const parts = !oneLine && word.length > WORD_MAX && word.includes(' ') ? [word.slice(0, word.lastIndexOf(' ', Math.ceil(word.length / 2) + 2) > 0 ? word.lastIndexOf(' ', Math.ceil(word.length / 2) + 2) : word.indexOf(' ')), ''] : [word];
  if (parts.length === 2) parts[1] = word.slice(parts[0].length + 1);
  const size = Math.min(...parts.map(p => fitSize(p, maxW, maxSize))), half = parts.length * size * 0.95 / 2;
  cy = Math.min(174 - half, Math.max(6 + half, cy));
  const lines = parts.map((p, i) => outlined(cx, cy + (i - (parts.length - 1) / 2) * size * 0.95 + size * 0.36, p, n(size), colour[0], colour[1]));
  return rot ? g('rotate(' + rot + ' ' + n(cx) + ' ' + n(cy) + ')', ...lines) : lines.join('');
}
function badge(word, x, y, fill, ink = '#ffffff') {
  const size = 15, w = Math.max(34, K.textWidth(word, size) + 16);
  return rect(x - w / 2, y - 13, w, 24, fill, {rx: 4}) + K.text(x, y + 5, word, size, ink);
}
const arrow = (x1, y1, x2, y2, col) => path('M' + n(x1) + ' ' + n(y1) + ' Q' + n((x1 + x2) / 2) + ' ' + n(Math.min(y1, y2) - 30) + ' ' + n(x2) + ' ' + n(y2), 'none', {stroke: col, 'stroke-width': 7, 'stroke-linecap': 'round'}) +
  poly([x2 - 12, y2 - 14, x2 + 6, y2 + 2, x2 - 16, y2 + 6], col);
const host = (lk, expression, x, y, size) => g('translate(' + n(x) + ' ' + n(y) + ') scale(' + n(size / 100) + ')', P.face(lk, expression));

function sceneFor(channel, r, domain) {
  const list = CHANNEL[channel.channel_id]?.scenes || SCENES[domain];
  return S[r.pick(list)](r);
}

// ---------- a video thumbnail ----------
function thumbnail(video, channel, shared) {
  const {found, word, domain, clash} = plan(video, channel, shared), r = rng('thumb/' + video.video_id), spec = CHANNEL[channel.channel_id] || {host: 0.3};
  const title = video.title, c = colours(r, title), small = cue(title), colour = r.pick(TEXT);
  const sc = sceneFor(channel, r, domain), lk = P.look(rng('host/' + channel.channel_id));
  const t = title.toLowerCase(), flip = r.chance(0.5);
  let layout = 'hero';
  if (/restor|brought back|rebuil|rusty|rescue|repair|made (safe|precise|to work|cut thin)|fixing|fettling|tuned|truing|grinding past/.test(t) && domain === 'shop') layout = 'beforeafter';
  else if (/compared|versus| vs\.? | or |against/.test(t) && second(title, domain, found.motif)) layout = 'versus';
  else if (/ranked|ranking|every .* ranked|best of|four of them|five of them|three kinds|six projects|three small/.test(t)) layout = 'ranked';
  else if (/\?$/.test(title) && r.chance(0.6)) layout = 'question';
  else if (spec.host && r.chance(spec.host)) layout = 'host';
  else if (['history', 'earth'].includes(domain) || r.chance(0.25)) layout = 'banner';
  if (clash && layout === 'hero') layout = spec.host ? 'host' : 'banner';
  const L = flip ? 1 : 0, objX = flip ? 168 : 14, textX = flip ? 82 : 238;
  let body = sc.body;
  if (layout === 'hero') {
    body += shadow(objX + 70, 160, 120) + place(found.motif, objX, 12, 150, r.range(-10, 10), r, c) + bigWord(word, textX, 78, 140, 56, colour, flip ? 4 : -4) + (small ? badge(small, textX, 132, r.pick(['#c0392b', '#111111', '#1f6fd1'])) : '');
  } else if (layout === 'host') {
    const expr = r.pick(/fail|cheap|regret|worst|sticky|swapped|losing|terrible/.test(t) ? ['surprised', 'wow'] : ['grin', 'smile', 'surprised', 'wow', 'smirk']);
    body += place(found.motif, flip ? 18 : 170, 30, 130, r.range(-14, 14), r, c) + host(lk, expr, flip ? 170 : 10, 34, 150) + bigWord(word, flip ? 84 : 236, 28, 150, 42, colour, flip ? -3 : 3) +
      (small ? badge(small, flip ? 84 : 236, 160, '#111111', '#ffe14a') : '');
  } else if (layout === 'beforeafter') {
    const dim = {...c, wood: '#7a5a3a', wood2: '#6a4a2a', metal: '#8a5a3a', plastic: '#6a5a4a', plastic2: '#5a4a3a'};
    body += rect(0, 0, 160, 180, 'rgba(90,60,30,0.35)') + rect(160, 0, 160, 180, 'rgba(255,255,255,0.12)') + path('M160 0 L160 180', 'none', {stroke: '#ffffff', 'stroke-width': 4}) +
      place(found.motif, 18, 34, 124, -6, rng('ba/' + video.video_id), dim) + place(found.motif, 178, 34, 124, 6, rng('ba/' + video.video_id), c) +
      [...Array(9).keys()].map(i => circ(30 + (i * 37) % 110, 60 + (i * 23) % 80, 3 + i % 3, '#8a4a1a', {opacity: 0.55})).join('') +
      badge('BEFORE', 80, 26, '#111111') + badge('AFTER', 240, 26, '#2f9a4a') + bigWord(word, 160, 154, 220, 34, colour);
  } else if (layout === 'versus') {
    const b = second(title, domain, found.motif);
    body += place(found.motif, 8, 30, 120, -8, r, c) + place(b.motif, 192, 30, 120, 8, r, {...c, plastic: c.plastic2, wood: c.wood2}) +
      circ(160, 86, 30, '#c0392b', {stroke: '#ffffff', 'stroke-width': 4}) + outlined(160, 98, 'VS', 32, '#ffffff', '#111111') + bigWord(word.length < 9 ? word + '?' : word, 160, 158, 260, 30, colour);
  } else if (layout === 'ranked') {
    body += [0, 1, 2].map(i => place(i === 1 ? found.motif : (FALLBACK[domain][(i * 3 + r.int(7)) % FALLBACK[domain].length]), 10 + i * 104, 46, 96, r.range(-10, 10), r, {...c, plastic: PLASTIC[(i * 3 + 1) % 8], wood: WOOD[(i * 2 + 1) % 8]}) +
      circ(28 + i * 104, 52, 15, ['#f2c234', '#cfd6db', '#c98b4a'][i], {stroke: '#111111', 'stroke-width': 2.5}) + K.text(28 + i * 104, 59, '#' + (i + 1), 16, '#111111')).join('') +
      bigWord(small === 'RANKED' ? 'RANKED' : word, 160, 26, 240, 34, colour, 0, true);
  } else if (layout === 'question') {
    body += place(found.motif, flip ? 160 : 20, 20, 140, r.range(-8, 8), r, c) + outlined(flip ? 74 : 246, 162, '?', 96, '#ffe14a', '#111111') + bigWord(word, flip ? 80 : 240, 34, 140, 32, colour, 0, true);
  } else {
    const size = 128;
    body += shadow(160, 142, 130) + place(found.motif, 160 - size / 2 + r.range(-40, 40), 10, size, r.range(-6, 6), r, c) + rect(0, 140, 320, 40, 'rgba(0,0,0,0.55)') +
      bigWord(word, 160, 160, 290, 30, ['#ffffff', '#000000'], 0, true);
  }
  void L;
  return svg(320, 180, body + (sc.over || ''), sc.defs + (sc.defs2 || ''));
}

// ---------- a chapter frame: a still from inside the video ----------
const FRAMINGS = ['wide', 'close', 'left', 'right', 'overhead', 'host'];
function chapterFrame(video, channel, i) {
  const ch = video.chapters[i], r = rng('chapter/' + video.video_id + '/' + i), domain = domainOf(channel.topics), spec = CHANNEL[channel.channel_id] || {host: 0.3};
  const found = topic(ch.title + ' ' + (i ? '' : video.title), domain, r), main = topic(video.title, domain, rng('thumb/' + video.video_id));
  const motif = found.matched ? found.motif : main.motif, c = colours(rng('thumb/' + video.video_id), video.title);
  const sc = sceneFor(channel, rng('thumb/' + video.video_id + '/scene/' + (i % 2)), domain), lk = P.look(rng('host/' + channel.channel_id));
  const talk = /intro|outro|questions|why|what i|thoughts|verdict|wrap|answers|mailbag|welcome|result|results|tour/i.test(ch.title);
  let framing = talk && spec.host > 0 ? 'host' : FRAMINGS[(i + K.hash(video.video_id)) % (spec.host > 0 ? 6 : 5)];
  let body = sc.body;
  if (framing === 'wide') body += shadow(160, 150, 110) + place(motif, 110, 40, 100, r.range(-12, 12), r, c) + (found.matched && main.motif !== motif ? place(main.motif, 230, 80, 64, 10, r, c) : '');
  else if (framing === 'close') body += place(motif, 40, -40, 250, r.range(-20, 20), r, c);
  else if (framing === 'left') body += shadow(90, 156, 120) + place(motif, 20, 30, 140, r.range(-10, 10), r, c) + place(main.motif === motif ? FALLBACK[domain][i % FALLBACK[domain].length] : main.motif, 210, 70, 80, -8, r, c);
  else if (framing === 'right') body += shadow(230, 156, 120) + place(motif, 160, 30, 140, r.range(-10, 10), r, c) + path('M30 150 C60 120 90 130 120 110', 'none', {stroke: 'rgba(255,255,255,0.5)', 'stroke-width': 3, 'stroke-dasharray': '6 6'});
  else if (framing === 'overhead') body += rect(0, 0, 320, 180, 'rgba(0,0,0,0.12)') + place(motif, 110, 30, 110, 90 * (r.int(3) - 1) + r.range(-10, 10), r, c) + place(motif, 30, 96, 70, r.range(0, 360), rng('o/' + i), {...c, plastic: c.plastic2});
  else body += host(lk, r.pick(['smile', 'grin', 'think', 'surprised']), 20, 20, 160) + place(motif, 186, 50, 110, r.range(-10, 10), r, c);
  return svg(320, 180, body + (sc.over || ''), sc.defs + (sc.defs2 || ''));
}

// ---------- pictures of channels and people (96×96; the page rounds them) ----------
function channelPicture(channel) {
  const spec = CHANNEL[channel.channel_id] || {avatar: FALLBACK[domainOf(channel.topics)][K.hash(channel.channel_id) % 3]};
  const r = rng('avatar/' + channel.channel_id), c = colours(r, channel.name), bg = hsl(K.hash(channel.channel_id) % 360, 45, 40);
  if (spec.avatar === 'face') return svg(96, 96, rect(0, 0, 96, 96, hsl(K.hash(channel.channel_id) % 360, 40, 70)) + g('scale(0.96)', P.face(P.look(rng('host/' + channel.channel_id)), 'grin')));
  const ring = circ(48, 48, 44, 'none', {stroke: '#ffffff', 'stroke-width': 3, opacity: 0.55});
  return svg(96, 96, rect(0, 0, 96, 96, bg) + circ(48, 48, 40, hsl(K.hash(channel.channel_id) % 360 + 30, 55, 55)) + place(spec.avatar, 16, 16, 64, 0, r, c) + ring);
}
function personPicture(name) {
  const r = rng('person/' + name);
  if (r.chance(0.24)) return svg(96, 96, g('scale(0.96)', P.otherAvatar(r)));
  return svg(96, 96, rect(0, 0, 96, 96, hsl(r.int(360), 45, r.range(62, 80))) + g('translate(2 6) scale(0.92)', P.face(P.look(r), r.pick(['smile', 'smile', 'grin', 'smirk']))));
}
module.exports = {thumbnail, chapterFrame, channelPicture, personPicture, domainOf, topic, plan, pairs};
