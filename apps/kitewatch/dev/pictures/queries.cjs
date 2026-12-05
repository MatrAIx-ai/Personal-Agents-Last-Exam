'use strict';
// Turns what a record is about into Wikimedia Commons search phrases, best first. A file takes the first unused picture
// of the first phrase that still has one, so a narrow phrase ("hand plane") comes before a wide one ("woodworking").
// Gaming channels have no free screenshots under the allowed licences in quantity, so they get photographs of the
// real-world subject (a go-kart, a lighthouse, a game cartridge); animation channels use Blender open-movie stills.
const DEFAULT_ALIAS = {
  can: 'paint can', slab: 'wood slab', lathe: 'wood lathe', clamp: 'bar clamp', table: 'wooden table', knife: 'carving knife', stone: 'sharpening stone', square: 'try square',
  tenon: 'mortise and tenon', cabinet: 'wooden cabinet', drill: 'hand drill', bowl: 'turned wooden bowl', gauge: 'marking gauge', sandpaper: 'sandpaper', bench: 'workbench',
  dovetail: 'dovetail joint', scraper: 'card scraper', bandsaw: 'band saw', spokeshave: 'spokeshave', vise: 'bench vise', tape: 'tape measure', glue: 'wood glue',
  axe: 'axe', chair: 'wooden chair', drawers: 'chest of drawers', spoon: 'carved wooden spoon', box: 'wooden box', glasses: 'safety glasses', grinder: 'bench grinder',
  chest: 'wooden chest', level: 'spirit level', bookcase: 'bookcase', hammer: 'hammer', trestle: 'trestle', stool: 'wooden stool', rasp: 'wood rasp', magnet: 'magnet',
  desk: 'wooden desk', screwdriver: 'screwdriver', vacuum: 'shop vacuum', calipers: 'calipers', brace: 'brace and bit', router: 'wood router', mallet: 'wooden mallet',
  clock: 'clock', hinge: 'door hinge', brush: 'paint brush', top: 'spinning top', house: 'birdhouse', ruler: 'steel ruler', burnisher: 'burnisher', earmuffs: 'ear defenders',
  toolbox: 'toolbox', calendar: 'calendar', saw: 'hand saw', plane: 'hand plane', chisel: 'wood chisel',
  kart: 'go-kart', banana: 'banana', ship: 'sailing ship', map: 'old map', sword: 'sword', castle: 'castle', cartridge: 'game cartridge', moon: 'moon', pancake: 'pancakes',
  frog: 'frog', scroll: 'scroll', confetti: 'confetti', turnip: 'turnip', controller: 'game controller', bridge: 'bridge', ghost: 'ghost', chart: 'bar chart', tree: 'tree',
  lighthouse: 'lighthouse', pot: 'cooking pot', cloud: 'clouds', pie: 'pie', cake: 'cake', sandwich: 'sandwich', note: 'sheet music', comet: 'comet', cat: 'cat',
  sticky: 'sticky notes', snowman: 'snowman', sock: 'socks', muffin: 'muffin', mask: 'theatre mask', dragon: 'dragon statue', rooster: 'rooster', parrot: 'parrot', skeleton: 'skeleton model',
  doorbell: 'doorbell', remote: 'remote control', eyes: 'googly eyes', onion: 'onion', jar: 'glass jar',
  slime: 'slime', pumpkin: 'pumpkin', snowglobe: 'snow globe', paperlantern: 'paper lantern', mobile: 'hanging mobile', popup: 'pop-up card', paperboat: 'paper boat', origami: 'origami', puppet: 'hand puppet', camera: 'camera',
  numbers: 'numbers', pizza: 'pizza', triangle: 'triangle', honeycomb: 'honeycomb', shapes: 'geometric shapes', hand: 'hand tools', abacus: 'abacus', cards: 'playing cards', jellybeans: 'jelly beans', wolf: 'wolf', magichat: 'top hat', tangram: 'tangram',
  mountain: 'mountain', river: 'river', wave: 'sea waves', dune: 'sand dunes', globe: 'globe', waterfall: 'waterfall', pond: 'pond', cave: 'cave', island: 'island',
  rain: 'rain', rocks: 'rocks', lens: 'magnifying glass', sun: 'sun', whale: 'whale', spider: 'spider', sprout: 'seedling', rainbow: 'rainbow', fish: 'fish', crystal: 'crystal', butterfly: 'butterfly',
  planet: 'planet', bug: 'beetle', flask: 'laboratory flask', volcano: 'volcano', egg: 'egg', lightning: 'lightning', ice: 'ice', firefly: 'firefly', bee: 'bee', popcorn: 'popcorn', helicopter: 'helicopter',
  gecko: 'gecko', lemon: 'lemon', bat: 'bat', ant: 'ant', rocket: 'rocket launch', dam: 'dam', marble: 'marbles', blackhole: 'galaxy', penguin: 'penguin', star: 'star', worm: 'earthworm', lavalamp: 'lava lamp',
  tardigrade: 'microscope', dragonfly: 'dragonfly', leaf: 'leaf', kettle: 'kettle', snowflake: 'snowflake',
  bread: 'bread', egghalf: 'boiled egg', icecream: 'ice cream', apple: 'apple', soda: 'soda bottle', bottle: 'bottle', chili: 'chili', potato: 'potato',
  barrel: 'barrel', horse: 'horse', market: 'market stall', money: 'old coins', candle: 'candle', plague: 'medieval', wheat: 'wheat field', cathedral: 'cathedral', signpost: 'signpost',
  storm: 'storm clouds', torch: 'torch', wheel: 'wooden wheel', milestone: 'milestone', roof: 'thatched roof', rope: 'rope', churn: 'butter churn', apothecary: 'apothecary jar', tollgate: 'toll gate',
  anvil: 'anvil', boot: 'leather boot', pigeon: 'pigeon', watermill: 'watermill', glassblow: 'glassblowing', pyramid: 'pyramid', coach: 'horse-drawn carriage', letter: 'handwritten letter',
  bell: 'bell', seamonster: 'old sea chart', hat: 'hat', coffee: 'coffee',
};
// Phrases used after the object's own: a related picture of the subject, then the channel's whole setting.
const SETTING = {
  shop: ['woodworking', 'workshop tools', 'hand tools', 'lumber', 'carpentry', 'wood shavings', 'sawdust', 'timber'],
  game: ['video game console', 'arcade machine', 'game cartridge', 'retro computer', 'toy', 'board game', 'miniature'],
  comedy: ['funny animal', 'cardboard', 'colourful', 'party', 'toy', 'costume'],
  science: ['laboratory', 'nature', 'experiment', 'microscope', 'insect', 'plant'],
  kitchen: ['food', 'kitchen', 'cooking', 'baking', 'ingredients', 'fruit'],
  history: ['old town', 'medieval', 'historic building', 'antique', 'old road', 'village'],
  math: ['geometry', 'pattern', 'blackboard', 'puzzle', 'symmetry', 'dice'],
  earth: ['landscape', 'coast', 'valley', 'hills', 'lake', 'forest'],
  craft: ['paper craft', 'handmade', 'colourful', 'toy', 'art supplies'],
};
// Channels whose picture shows a subject of their own (the drawn avatars named a presenter's face for some).
const CHANNEL_SUBJECT = {
  'ch-hollow-bench': 'hand plane', 'ch-shavings-hour': 'wood shavings', 'ch-tool-drawer': 'toolbox', 'ch-mitre-moss': 'paint brush', 'ch-grumblecart': 'go-kart', 'ch-yetiframe': 'snow mountain',
  'ch-wobblejaw': 'googly eyes', 'ch-pixel-pantry': 'pie', 'ch-starcrumb': 'star', 'ch-starclips': 'comet', 'ch-fizzwick': 'laboratory flask', 'ch-mapleward': 'castle', 'ch-numberwhirl': 'numbers',
  'ch-bramble-atlas': 'globe', 'ch-gloopwell': 'slime', 'ch-spoon-bench': 'carved wooden spoon', 'ch-quarter-sawn': 'sawn lumber', 'ch-lathe-linden': 'wooden bowl', 'ch-offcut-office': 'wood offcuts',
  'ch-rasp-ruler': 'wood rasp', 'ch-clamp-rack': 'bar clamp', 'ch-bargain-bench': 'flea market', 'ch-pocket-raccoon': 'raccoon', 'ch-lagspire': 'bar chart', 'ch-turnip-arcade': 'turnip',
  'ch-cobble-carto': 'compass', 'ch-respawn-rooster': 'rooster', 'ch-sock-drawer': 'socks', 'ch-muffin-tin': 'muffin tin', 'ch-pondwater': 'pond frog', 'ch-orbit-kettle': 'kettle',
  'ch-kitchen-atom': 'kitchen scale', 'ch-mossy-scope': 'microscope', 'ch-lantern-ledger': 'lantern', 'ch-old-road': 'signpost', 'ch-granary': 'wheat', 'ch-abacus-alley': 'abacus',
  'ch-tideline': 'sea waves', 'ch-ridge-river': 'mountain river', 'ch-paper-comet': 'paper boat',
};
// A commenter's picture is a pet, a landscape or an object, as many people use.
const PERSON_SUBJECTS = ['cat', 'dog', 'sunset', 'wildflower', 'songbird', 'mountain lake', 'coffee cup', 'bicycle', 'beach', 'autumn leaves', 'houseplant', 'sailboat', 'snow forest', 'owl', 'lighthouse',
  'rabbit', 'cactus', 'butterfly', 'old bridge', 'tulips', 'hedgehog', 'bookshelf', 'tea', 'vintage car', 'sunflower', 'starry sky', 'waterfall', 'fox', 'seashell', 'hot air balloon', 'village street'];
const hash = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; };

const words = title => (title.toLowerCase().match(/[a-z]{5,}/g) || []);
function videoPhrases(domain, motif, title) {
  const base = DEFAULT_ALIAS[motif] || motif, setting = SETTING[domain] || SETTING.shop, h = hash(title);
  const rot = setting.slice(h % setting.length).concat(setting.slice(0, h % setting.length));
  return [base, base.split(' ').slice(-1)[0], base + ' ' + rot[0], motif, ...rot, ...setting];
}
function channelPhrases(id, domain) {
  const s = CHANNEL_SUBJECT[id] || (SETTING[domain] || SETTING.shop)[0];
  return [s, s.split(' ').slice(-1)[0], ...(SETTING[domain] || SETTING.shop)];
}
function personPhrases(name) {
  const h = hash(name), s = PERSON_SUBJECTS[h % PERSON_SUBJECTS.length], t = PERSON_SUBJECTS[(h >>> 5) % PERSON_SUBJECTS.length];
  return [s, t, 'landscape', 'flower', 'bird', 'cat'];
}
module.exports = {videoPhrases, channelPhrases, personPhrases, DEFAULT_ALIAS, SETTING, words};
