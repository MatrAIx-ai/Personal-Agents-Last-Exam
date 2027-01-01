'use strict';
// Fixed vocabulary: species, species groups and the rule IDs (R1-R9) cited in results.
const SPECIES = {
  chinook: {name: 'Chinook salmon', group: 'salmon'},
  coho: {name: 'Coho salmon', group: 'salmon'},
  chum: {name: 'Chum salmon', group: 'salmon'},
  pink: {name: 'Pink salmon', group: 'salmon'},
  sockeye: {name: 'Sockeye salmon', group: 'salmon'},
  steelhead: {name: 'Steelhead', group: 'steelhead'},
  rainbow_trout: {name: 'Rainbow trout', group: 'trout'},
  cutthroat_trout: {name: 'Cutthroat trout', group: 'trout'},
  brown_trout: {name: 'Brown trout', group: 'trout'},
  brook_trout: {name: 'Eastern brook trout', group: 'trout'},
  tiger_trout: {name: 'Tiger trout', group: 'trout'},
  kokanee: {name: 'Kokanee', group: 'kokanee'},
  largemouth_bass: {name: 'Largemouth bass', group: 'warmwater'},
  smallmouth_bass: {name: 'Smallmouth bass', group: 'warmwater'},
  yellow_perch: {name: 'Yellow perch', group: 'warmwater'},
  channel_catfish: {name: 'Channel catfish', group: 'warmwater'},
  white_sturgeon: {name: 'White sturgeon', group: 'sturgeon'},
  pacific_halibut: {name: 'Pacific halibut', group: 'halibut'},
  lingcod: {name: 'Lingcod', group: 'bottomfish'},
  dungeness_crab: {name: 'Dungeness crab', group: 'crab'}
};
// A rule may name a species, one of these groups, or "game_fish" / "all".
const GROUPS = {
  salmon: ['chinook', 'coho', 'chum', 'pink', 'sockeye'],
  trout: ['rainbow_trout', 'cutthroat_trout', 'brown_trout', 'brook_trout', 'tiger_trout'],
  game_fish: ['steelhead', 'rainbow_trout', 'cutthroat_trout', 'brown_trout', 'brook_trout', 'tiger_trout', 'kokanee',
    'largemouth_bass', 'smallmouth_bass', 'yellow_perch', 'channel_catfish'],
  warmwater: ['largemouth_bass', 'smallmouth_bass', 'yellow_perch', 'channel_catfish'],
  crab: ['dungeness_crab'],
  all: Object.keys(SPECIES)
};
const TARGETS = [...Object.keys(SPECIES), ...Object.keys(GROUPS)];
// Narrower targets win when pamphlet rules overlap.
function specificity(target) {
  if (SPECIES[target]) return 3;
  if (['salmon', 'trout', 'warmwater', 'crab'].includes(target)) return 2;
  if (target === 'game_fish') return 1;
  return 0;
}
const covers = (target, species) => target === species || (GROUPS[target] || []).includes(species);
// Species that need a catch record card (R4); crab only in CRC Areas 4 east and 5-13.
const CRC_SPECIES = ['chinook', 'coho', 'chum', 'pink', 'sockeye', 'steelhead', 'white_sturgeon', 'pacific_halibut', 'dungeness_crab'];
const PUGET_SOUND_CRAB_AREAS = ['4E', '5', '6', '7', '8-1', '8-2', '9', '10', '11', '12', '13'];
const RULES = {
  R1: 'License required from age 16 (from age 15 before 2025-07-01); license types and coverage.',
  R2: 'Youth is under 16 from 2025-07-01; senior is 70 or older; license year April 1 to March 31.',
  R3: 'Published WDFW prices in the fee version in force on the purchase date.',
  R4: 'Catch record card for salmon, steelhead, sturgeon, halibut and Puget Sound Dungeness crab, at every age; crab also needs the endorsement.',
  R5: 'Catch entered immediately with place, date and species plus species-specific fields; cards are not altered.',
  R6: 'A card is valid while it has a space for the species; no second card to keep halibut or sturgeon.',
  R7: 'Report deadlines; crab cards reported even with no catch; $10 fee for an unreported crab card.',
  R8: 'Online licenses usable at once; paper cards bought online usable on arrival; electronic cards from 2026.',
  R9: 'Emergency rules apply from their effective time and override the pamphlet.'
};
module.exports = {SPECIES, GROUPS, TARGETS, specificity, covers, CRC_SPECIES, PUGET_SOUND_CRAB_AREAS, RULES};
