'use strict';
// What a video's title is about: its channel's subject (domain) and the object the title names (motif), from keyword
// tables. dev/pictures/queries.cjs turns the motif into a Wikimedia Commons search.
function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h;
}
// mulberry32: a small seeded generator; r() in [0, 1), r.int(n) in [0, n), r.pick(list), r.range(a, b).
function rng(seed) {
  let s = (typeof seed === 'number' ? seed : hash(seed)) >>> 0;
  const r = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = n => Math.floor(r() * n);
  r.pick = list => list[Math.floor(r() * list.length)];
  r.range = (a, b) => a + r() * (b - a);
  r.chance = p => r() < p;
  return r;
}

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
function topic(title, domain, r) {
  const t = title.toLowerCase();
  for (const [re, motif, word] of KEYWORDS[domain]) {
    const m = re.exec(t);
    if (m) return {motif, word: word || m[0].toUpperCase(), matched: true};
  }
  return {motif: r.pick(FALLBACK[domain]), word: null, matched: false};
}
module.exports = {hash, rng, domainOf, topic, KEYWORDS};
