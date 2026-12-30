'use strict';
// What an edition of the evaluation dataset is about: the rules below pick the subjects (motifs) a headline names,
// section by section, in the order they are tried. dev/pictures/queries.cjs turns each motif into Wikimedia Commons
// search phrases. (The rules are those of the earlier drawn scenes, kept so that a picture still follows the subject.)
const GULLS_LOST = /\b(beats? Gulls|holds? off Gulls|over Gulls|edges? Gulls|tops? Gulls|Gulls fall|falls? to|beats? Harbor City|tops? Harbor City|over Harbor City)\b/i;
const GULLS_WON = /\b(Gulls top|Gulls beat|leads Gulls|lifts Gulls|Gulls past|Gulls over|Harbor City beats?|Harbor City tops?|sweep)\b/i;
const RULES = {
  sports: [
    [GULLS_LOST, ['dugout', 'scoreboard', 'pitcherWindup', 'outfieldCatch', 'stadiumWide']],
    [/schedule/i, ['scheduleBoard', 'ballparkGate', 'stadiumWide', 'fansStands']],
    [/road trip/i, ['teamBus', 'stadiumWide', 'scheduleBoard', 'gloveBall']],
    [/gets the ball|meet the/i, ['pitcherWindup', 'stadiumWide', 'gloveBall', 'dugout']],
    [/homer|home run/i, ['homerArc', 'plateCelebration', 'fansStands', 'scoreboard']],
    [/double|triple/i, ['slideBase', 'dugout', 'fansStands', 'scoreboard']],
    [/single|groundout|\bfly\b/i, ['batterSwing', 'outfieldCatch', 'plateCelebration', 'scoreboard']],
    [GULLS_WON, ['plateCelebration', 'scoreboard', 'batterSwing', 'fansStands', 'slideBase', 'homerArc']],
    [/homestand|open .* against|begin|three-game|series|Gulls and/i, ['ballparkGate', 'fansStands', 'stadiumWide', 'pitcherWindup', 'gloveBall']]
  ],
  region: [
    [/crucero|tasa turística/i, ['cruisePort', 'touristsDock', 'promenade', 'lighthouse', 'sailboats']],
    [/viento/i, ['windPalms', 'pierWaves', 'sailboats', 'lighthouse', 'windTrees']],
    [/temporada de/i, ['fishCatch', 'fishingBoats', 'lighthouse']],
    [/muelle/i, ['fishingBoats', 'fishCatch', 'councilVote']],
    [/festival|corvina|feria/i, ['festival', 'lanterns', 'promenade']],
    [/ciclov/i, ['bikeLane', 'councilVote']],
    [/residuos|recicl/i, ['treeRecycling', 'councilVote', 'paving']],
    [/ambulanc|atención primaria|salud/i, ['clinic', 'councilVote']],
    [/colectivo|línea \d/i, ['busStreet', 'pedestrianStreet']],
    [/corte de agua/i, ['waterWorks', 'paving']],
    [/alquiler/i, ['crane', 'councilVote', 'promenade']],
    [/peatonal/i, ['pedestrianStreet', 'councilVote']],
    [/costanera/i, ['promenade', 'councilVote', 'sailboats']],
    [/listas|intendencia|mandato|asumen|concejales|elecci/i, ['rally', 'ballotBox', 'councilChamber', 'podium']],
    [/concejo|aprueba|inaugura/i, ['councilVote', 'councilChamber', 'townHall']]
  ],
  economy: [
    [/jobs|employ|unemploy|hiring/i, ['jobFair', 'factory', 'officeDesks', 'chartBoard', 'shoppers']],
    [/key rate|reserve council|interest/i, ['centralBank', 'coins', 'chartBoard', 'officeDesks']],
    [/prices|inflation|cost of/i, ['groceryAisle', 'fuelPrices', 'shoppers', 'coins']],
    [/econom|grew|growth|quarter|output/i, ['containerPort', 'factory', 'chartBoard', 'shoppers', 'crane']]
  ],
  politics: [
    [/signs|signed/i, ['billSigning', 'capitolDome', 'podium']],
    [/runoff|election|poll|votes|race|candidate|president|mayor/i, ['rally', 'ballotBox', 'podium']],
    [/budget|stopgap|deadline/i, ['capitolDome', 'podium', 'councilChamber', 'chartBoard']],
    [/wage/i, ['counterInside', 'jobFair', 'capitolDome', 'podium']],
    [/court/i, ['courthouse', 'podium']],
    [/passes|clears|stalls|committee|senate|assembly|\bAB\b|\bSB\b|bill|capitol/i, ['councilChamber', 'capitolDome', 'podium', 'billSigning', 'councilVote']]
  ],
  weather: [
    [/smoke|air quality/i, ['smokeHaze', 'wildfire']],
    [/cooler|cool/i, ['sunnyValley', 'windTrees', 'rainbowValley', 'picnicPark']],
    [/frost|freeze/i, ['frostField', 'frostCar', 'snowStreet']],
    [/heat|triple digits|record high|hot\b/i, ['heatCity', 'heatBeach', 'picnicPark']],
    [/wind|gust/i, ['windTrees', 'windPalms', 'pierWaves']],
    [/fog/i, ['fogRoad', 'fogBridge', 'fogHarbor', 'fogFields']],
    [/snow|winter storm/i, ['snowStreet', 'highway']],
    [/storm|rain|showers|soak|dry spell|flood/i, ['rainStreet', 'stormClouds', 'rainbowValley', 'floodCreek']],
    [/mild|dry|sunny|clear|warm/i, ['sunnyValley', 'picnicPark', 'heatBeach']]
  ],
  'local-government': [
    [/repave|streets/i, ['paving', 'townHall']],
    [/water/i, ['waterWorks', 'townHall']],
    [/fire chief|fire/i, ['fireStation', 'townHall']],
    [/apartment|housing|rental|units/i, ['crane', 'councilChamber', 'townHall']],
    [/bike/i, ['bikeLane', 'councilChamber']],
    [/council|vote|approves|delays/i, ['councilChamber', 'councilVote', 'townHall']]
  ],
  business: [[/./, ['shopFront', 'counterInside', 'shopFront', 'shoppers', 'shopFront']]],
  environment: [
    [/fire.*contained/i, ['burnScar', 'wildfire']],
    [/fire|acres|evacuat|burn/i, ['wildfire', 'burnScar', 'forestRiver']],
    [/snowpack/i, ['snowSurvey', 'forestRiver']],
    [/creek|river|banks|flood/i, ['floodCreek', 'forestRiver']]
  ],
  transport: [
    [/controlador|controllers|airport|aeropuerto|strike|paro|acuerdo/i, ['controlTower', 'airportCrowd', 'podium']],
    [/late trains|holiday schedule/i, ['nightTrain', 'trainStation', 'platformCrowd']],
    [/hearing/i, ['councilChamber', 'platformCrowd']],
    [/fare|ridership|pass/i, ['trainStation', 'platformCrowd', 'nightTrain', 'busStreet']],
    [/tracks|repairs|damaged|flood/i, ['trackRepair', 'trainStation']]
  ],
  community: [
    [/lantern/i, ['lanterns', 'festival']],
    [/fireworks/i, ['fireworks']],
    [/ice rink/i, ['iceRink']],
    [/parade|holiday lights/i, ['lightsParade', 'fireworks']],
    [/\bfair\b/i, ['countyFair', 'picnicPark']],
    [/library|libraries|literacy|reading|book club|post office/i, ['library', 'kidsReading', 'mailbox']],
    [/toy/i, ['toyDrive']],
    [/christmas tree|recycle/i, ['treeRecycling']]
  ],
  education: [
    [/graduat/i, ['graduation', 'schoolFront']],
    [/roof|bond projects/i, ['crane', 'schoolFront']],
    [/school bond|bond passes|bond/i, ['ballotBox', 'schoolFront']],
    [/first day|school year|bell times|dual-language/i, ['schoolBus', 'classroom', 'schoolFront']]
  ],
  world: [
    [/strike|controllers|airport|paro/i, ['controlTower', 'airportCrowd', 'podium']],
    [/crucero|cruise/i, ['cruisePort', 'touristsDock', 'sailboats']],
    [/runoff|election|poll|votes|race|candidate|president|mayor|term/i, ['rally', 'ballotBox', 'podium', 'mapDesk']]
  ],
  national: [
    [/stamp|postal|mail/i, ['stamps', 'mailbox']],
    [/interstate|winter storm/i, ['highway', 'snowStreet']],
    [/travel|holiday/i, ['airportCrowd', 'highway']],
    [/highway/i, ['highway', 'capitolDome']],
    [/court/i, ['courthouse', 'podium']],
    [/heat/i, ['heatCity']]
  ]
};
const BY_SECTION = {
  sports: ['batterSwing', 'pitcherWindup', 'stadiumWide', 'fansStands', 'gloveBall', 'outfieldCatch'],
  region: ['promenade', 'fishingBoats', 'lighthouse', 'busStreet', 'sailboats'], economy: ['containerPort', 'centralBank', 'groceryAisle', 'officeDesks', 'shoppers'],
  politics: ['capitolDome', 'councilChamber', 'podium'], weather: ['rainStreet', 'rainbowValley', 'stormClouds'], 'local-government': ['townHall', 'councilChamber', 'councilVote'],
  business: ['shopFront', 'counterInside'], environment: ['forestRiver', 'snowSurvey'], transport: ['trainStation', 'busStreet', 'platformCrowd'],
  community: ['picnicPark', 'festival', 'library'], education: ['classroom', 'schoolFront', 'councilChamber'], world: ['mapDesk', 'rally'], national: ['capitolDome', 'highway', 'courthouse']
};
function candidates(e) {
  const rules = RULES[e.section] || [], i = rules.findIndex(([re]) => re.test(e.headline));
  return i >= 0 ? {key: e.section + ':' + i, list: rules[i][1]} : {key: e.section, list: BY_SECTION[e.section] || BY_SECTION.region};
}
function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }
module.exports = {candidates, RULES, BY_SECTION, hash};
