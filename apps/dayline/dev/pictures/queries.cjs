'use strict';
// Turns what an edition is about into Wikimedia Commons search phrases, best first. The evaluation dataset is invented,
// so a picture only stands in for the kind of subject a headline names (a ballpark, a harbour, a town hall); it is never
// a picture of the invented event. A file takes the first unused picture of the first phrase that still has one, so a
// narrow phrase comes before a wide one. Phrases avoid what searches answer with people or brands: they name places,
// buildings, objects, animals, weather and landscapes.
const S = require('./subjects.cjs');
const MOTIF = {
  // sports (the invented Harbor City Gulls play baseball)
  stadiumWide: ['baseball stadium', 'baseball park interior', 'ballpark', 'minor league ballpark', 'baseball stadium aerial'],
  ballparkGate: ['ballpark entrance', 'baseball stadium entrance', 'stadium gate', 'ticket booth', 'stadium exterior'],
  fansStands: ['stadium seats', 'empty bleachers', 'grandstand', 'baseball stadium seating', 'bleachers'],
  scheduleBoard: ['turnstile', 'ticket booth', 'stadium concourse', 'stadium entrance gate', 'stadium seats'],
  teamBus: ['team bus', 'charter bus', 'coach bus', 'bus on highway'],
  pitcherWindup: ['baseball on grass', 'baseball closeup', 'baseball diamond empty', 'baseball field sunset', 'pitching machine'],
  gloveBall: ['baseball glove', 'baseballs', 'baseball and glove', 'baseball bat and ball', 'softball glove'],
  dugout: ['baseball dugout', 'bullpen', 'baseball bench', 'baseball bat rack'],
  outfieldCatch: ['baseball outfield', 'outfield fence', 'baseball field grass', 'outfield wall', 'ballfield'],
  homerArc: ['baseball home run fence', 'baseball in flight', 'ballpark sunset', 'baseball outfield wall', 'foul pole'],
  plateCelebration: ['home plate dirt', 'baseball seams', 'baseball infield dirt', 'chalk line field', 'baseball closeup'],
  scoreboard: ['stadium floodlights', 'stadium lights at night', 'light tower', 'stadium roof', 'empty bleachers'],
  batterSwing: ['baseball bat closeup', 'baseballs', 'batting cage net', 'baseball glove leather', 'baseball seams'],
  slideBase: ['baseball base', 'baseball infield dirt', 'second base baseball', 'baseball diamond', 'infield'],
  // regional
  cruisePort: ['cruise ship', 'cruise terminal', 'cruise ship in port', 'cruise ship harbor'],
  touristsDock: ['harbor pier', 'seaside pier', 'dock', 'harbour promenade', 'pier at sunset'],
  promenade: ['seaside promenade', 'waterfront promenade', 'boardwalk', 'beach promenade', 'waterfront'],
  lighthouse: ['lighthouse', 'lighthouse coast', 'lighthouse at night', 'lighthouse tower', 'coastal lighthouse'],
  sailboats: ['sailboats', 'sailing boats harbour', 'marina boats', 'sailboat', 'yacht harbour'],
  windPalms: ['palm trees wind', 'palm trees', 'windy palm trees', 'palm trees beach', 'palm tree'],
  pierWaves: ['pier waves', 'waves on pier', 'stormy sea waves', 'waves breaking', 'rough sea'],
  windTrees: ['trees bending in wind', 'windswept trees', 'wind turbine', 'windswept tree', 'wind in the trees'],
  fishCatch: ['fish catch', 'fresh fish market', 'fish on ice', 'fish in nets', 'fishing catch'],
  fishingBoats: ['fishing boats', 'fishing boat harbor', 'fishing harbour', 'fishing port', 'trawler'],
  festival: ['festival lights', 'street festival decorations', 'festival lanterns', 'festival stalls', 'folk festival'],
  lanterns: ['paper lanterns', 'lanterns', 'lantern festival', 'string lights', 'lanterns at night'],
  bikeLane: ['bike lane', 'cycle path', 'bicycle lane', 'cycleway', 'bicycle path'],
  treeRecycling: ['recycling bins', 'recycling containers', 'christmas tree recycling', 'compost bin', 'glass recycling'],
  paving: ['road paving', 'asphalt paving', 'road resurfacing', 'road works', 'paving machine'],
  clinic: ['clinic building', 'health center building', 'ambulance', 'hospital building', 'medical clinic exterior'],
  busStreet: ['city bus', 'bus stop', 'bus on street', 'public transport bus', 'bus station'],
  pedestrianStreet: ['pedestrian street', 'pedestrian zone', 'cobblestone street', 'old town street', 'shopping street'],
  waterWorks: ['water pipe', 'water tower', 'water treatment plant', 'pipeline', 'water main repair'],
  crane: ['construction crane', 'building under construction', 'tower crane', 'construction site', 'apartment building construction'],
  councilVote: ['ballot box', 'town hall building', 'council chamber', 'voting booth', 'city hall'],
  councilChamber: ['council chamber', 'legislative chamber', 'parliament chamber empty', 'meeting room', 'assembly hall'],
  townHall: ['town hall', 'city hall', 'town hall building', 'municipal building', 'civic center'],
  // economy and business
  jobFair: ['help wanted sign', 'office building', 'employment office', 'factory entrance', 'workshop'],
  factory: ['factory', 'factory chimney', 'industrial plant', 'manufacturing plant', 'factory building'],
  officeDesks: ['office desks', 'empty office', 'open plan office', 'office interior', 'computer desk'],
  chartBoard: ['financial district', 'skyscrapers', 'office tower', 'bank building'],
  shoppers: ['fruit display', 'vegetables basket', 'wicker basket', 'paper bags', 'fresh vegetables pile', 'apples crate'],
  groceryAisle: ['supermarket aisle', 'grocery shelves', 'grocery store', 'vegetable market', 'supermarket'],
  fuelPrices: ['oil barrels', 'pipeline valve', 'fuel storage tanks', 'oil refinery at night', 'oil pumpjack'],
  coins: ['coins', 'banknotes', 'euro coins', 'dollar bills', 'piggy bank', 'money'],
  centralBank: ['bank building', 'central bank building', 'federal reserve building', 'bank facade', 'classical bank building'],
  containerPort: ['container port', 'container ship', 'shipping containers', 'harbour cranes', 'cargo port'],
  counterInside: ['bread loaves', 'coffee beans', 'jars on shelf', 'pastries closeup', 'spice jars'],
  shopFront: ['old wooden door shop', 'window shutters', 'bread loaves shelf', 'awning building', 'flower pots window'],
  // politics
  capitolDome: ['capitol building dome', 'state capitol', 'capitol building', 'capitol rotunda', 'domed building', 'state house'],
  podium: ['lectern', 'microphone stand', 'empty lecture hall', 'empty auditorium', 'curtain stage'],
  billSigning: ['gavel', 'law books', 'law books', 'desk lamp', 'quill pen'],
  rally: ['ballot box', 'polling place', 'empty polling booth', 'voting booth', 'election day'],
  ballotBox: ['ballot box', 'ballot papers', 'voting booth', 'polling station', 'election ballot'],
  courthouse: ['courthouse', 'courthouse building', 'court building columns', 'courtroom empty', 'gavel and scales'],
  mapDesk: ['globe', 'compass', 'harbour at dawn', 'airport apron', 'continent from space'],
  // weather
  frostField: ['frost field', 'frosty grass', 'hoar frost', 'frozen field', 'frost covered leaves'],
  frostCar: ['frost on car windshield', 'frosted car', 'ice on windshield', 'frost window', 'icy car'],
  snowStreet: ['snowy street', 'snow covered road', 'snowfall street', 'snow plow', 'winter street'],
  rainStreet: ['rain street', 'wet street rain', 'rain on road', 'umbrella rain', 'rainy city', 'raindrops'],
  stormClouds: ['storm clouds', 'thunderstorm clouds', 'dark clouds', 'supercell', 'lightning storm'],
  rainbowValley: ['rainbow valley', 'rainbow over hills', 'rainbow landscape', 'double rainbow', 'rainbow'],
  floodCreek: ['flooded creek', 'flooded river', 'flood water', 'swollen river', 'flooded street'],
  fogRoad: ['fog road', 'foggy road', 'misty road', 'fog on highway', 'foggy lane'],
  fogBridge: ['fog bridge', 'bridge in fog', 'foggy bridge', 'suspension bridge fog', 'misty bridge'],
  fogHarbor: ['fog harbor', 'foggy harbour', 'fog over sea', 'misty harbor', 'foggy pier'],
  fogFields: ['fog fields', 'foggy meadow', 'morning mist fields', 'misty farmland', 'foggy countryside'],
  sunnyValley: ['sunny valley', 'sunny meadow', 'valley landscape sun', 'green valley', 'sunny hills'],
  picnicPark: ['park bench', 'picnic table park', 'city park', 'park lawn', 'park pond'],
  heatBeach: ['beach sun', 'sunny beach', 'empty beach', 'beach umbrella', 'sandy beach'],
  heatCity: ['thermometer', 'heat haze road', 'city summer heat', 'hot asphalt', 'desert road'],
  smokeHaze: ['smoke haze', 'smoky sky', 'hazy sunset smoke', 'wildfire smoke sky', 'smog city skyline'],
  // environment, transport, community, education
  snowSurvey: ['snow pack mountains', 'snowy mountains', 'snow covered mountain forest', 'snow measurement', 'alpine snow'],
  forestRiver: ['forest river', 'mountain stream', 'river in forest', 'forest creek', 'woodland stream'],
  wildfire: ['wildfire', 'forest fire', 'wildfire smoke', 'burning forest', 'fire in the forest'],
  burnScar: ['burned forest', 'burnt trees', 'wildfire aftermath', 'charred trees', 'burn scar'],
  controlTower: ['airport control tower', 'control tower', 'air traffic control tower', 'airport tower', 'airport apron'],
  airportCrowd: ['airport terminal', 'airport departure board', 'airport hall', 'airliner at gate', 'airport runway'],
  trainStation: ['train station', 'railway station', 'station platform empty', 'railway platform', 'train station roof'],
  platformCrowd: ['railway platform', 'platform sign', 'train platform', 'railway station clock', 'station platform'],
  nightTrain: ['night train', 'train at night', 'railway at night', 'train lights night', 'evening train'],
  trackRepair: ['railway track repair', 'railway tracks', 'rail maintenance', 'railroad tracks', 'railway track'],
  highway: ['highway', 'interstate highway', 'motorway', 'highway traffic', 'freeway overpass'],
  stamps: ['postal van', 'post office building', 'mail truck', 'mail sorting', 'letter box'],
  mailbox: ['mailbox', 'post box', 'letterbox', 'postbox', 'mail slot'],
  fireStation: ['fire station', 'fire truck', 'fire engine', 'firehouse', 'fire station exterior'],
  library: ['library interior', 'library bookshelves', 'public library', 'library building', 'reading room'],
  kidsReading: ['picture books', 'children books shelf', 'books on table', 'bookshelf', 'storybooks'],
  countyFair: ['county fair', 'ferris wheel', 'fairground', 'carnival ride', 'fair rides'],
  lightsParade: ['christmas lights', 'holiday lights', 'christmas lights street', 'illuminated decorations', 'lights at night'],
  fireworks: ['fireworks', 'fireworks night sky', 'fireworks display', 'fireworks over water', 'fireworks celebration'],
  toyDrive: ['toys', 'toy boxes', 'teddy bear', 'wooden toys', 'toy shelf', 'donation box'],
  iceRink: ['ice rink', 'empty ice rink', 'skating rink', 'outdoor ice rink', 'ice rink at night'],
  graduation: ['graduation cap', 'mortarboard', 'diploma', 'university building', 'school auditorium'],
  schoolBus: ['school bus', 'yellow school bus', 'school buses', 'school bus road', 'bus depot'],
  schoolFront: ['school building', 'school entrance', 'elementary school', 'school facade', 'school yard'],
  classroom: ['classroom', 'empty classroom', 'school desks', 'chalkboard', 'school classroom interior']
};
// Used after a subject's own phrases: the section's wider setting.
const SECTION = {
  sports: ['baseball field', 'ballpark', 'stadium', 'sports stadium', 'stadium lights', 'sports field', 'grandstand', 'athletic field', 'baseball diamond', 'softball field', 'sports arena', 'floodlights', 'grass field', 'seagull', 'harbour seagulls', 'gull on pier', 'pier at dusk', 'harbour lights', 'pelican', 'heron', 'owl', 'fox', 'otter'],
  region: ['harbour', 'coastal town', 'seaside', 'port city', 'fishing village', 'coastline', 'beach town', 'marina'],
  economy: ['financial district', 'office building', 'bank building', 'industrial area', 'stock exchange', 'shopping street', 'warehouse'],
  politics: ['government building', 'parliament', 'capitol', 'state house', 'courthouse', 'city hall', 'legislature building'],
  weather: ['clouds', 'sky', 'weather', 'landscape weather', 'sunset', 'storm', 'sunrise sky'],
  national: ['highway', 'american landscape', 'post office', 'road', 'courthouse', 'national park road'],
  'local-government': ['city hall', 'town hall', 'municipal building', 'road works', 'water tower', 'civic building'],
  transport: ['train', 'railway station', 'airport', 'bus', 'tram', 'railway'],
  education: ['school building', 'classroom', 'school bus', 'university campus', 'library'],
  business: ['shop front', 'storefront', 'bakery', 'cafe exterior', 'market', 'shop window', 'street shops'],
  community: ['park', 'festival', 'library', 'town square', 'fair', 'christmas lights', 'community garden'],
  environment: ['forest', 'river', 'mountain', 'wildfire', 'snow', 'wetland', 'lake'],
  world: ['globe', 'harbour', 'city skyline', 'ballot box', 'landscape', 'coastline', 'mountains']
};
// A real-news snapshot item without a picture of its own gets a photograph of an object of its section, never a
// recognisable place (it would be read as where the reported event happened) and never of the event.
const REAL_SECTION = {
  world: ['antique globe', 'globe', 'compass', 'hourglass', 'binoculars', 'old typewriter', 'stack of newspapers', 'magnifying glass'],
  politics: ['ballot box', 'gavel', 'lectern', 'law books', 'balance scales', 'quill and ink'],
  business: ['coins', 'banknotes', 'pocket calculator', 'piggy bank', 'abacus', 'stack of coins'],
  science: ['telescope', 'galaxy', 'nebula', 'microscope', 'laboratory glassware', 'moon surface', 'prism light'],
  health: ['stethoscope', 'medicine tablets', 'laboratory flask', 'medical thermometer', 'syringe', 'pill capsules'],
  sports: ['football on grass', 'running track', 'tennis ball', 'basketball hoop', 'swimming pool lanes', 'shuttlecock']
};
function words(motifs, start) { return motifs.slice(start % motifs.length).concat(motifs.slice(0, start % motifs.length)); }
// Phrases for an evaluation edition: the subjects its headline names, rotated by the edition's ID so that neighbours differ,
// each subject's phrases narrow first, then the section's wider setting.
function editionPhrases(e) {
  const list = S.candidates(e).list, rot = words(list, S.hash(e.edition_id) % list.length);
  // Ballpark searches mostly answer with players and crowds, which the screening rejects, so a sports edition tries
  // objects and empty venues first.
  const phrases = e.section === 'sports' ? [['baseball seams', 'empty stadium seats', 'stadium floodlight pylon', 'grass closeup', 'empty bleachers'][S.hash(e.edition_id) % 5]] : [];
  for (const m of rot) phrases.push(MOTIF[m][S.hash(e.edition_id + m) % MOTIF[m].length], ...MOTIF[m]);
  const sec = SECTION[e.section] || SECTION.region, k = S.hash(e.edition_id) % sec.length;
  phrases.push(...sec.slice(k), ...sec.slice(0, k));
  return [...new Set(phrases)];
}
function realPhrases(e) {
  const list = REAL_SECTION[e.section] || REAL_SECTION.world, k = S.hash(e.edition_id) % list.length;
  return list.slice(k).concat(list.slice(0, k));
}
module.exports = {MOTIF, SECTION, REAL_SECTION, editionPhrases, realPhrases};
