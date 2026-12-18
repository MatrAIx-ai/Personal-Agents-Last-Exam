'use strict';
// Photo pools for event pictures, by group: an event takes the first rule of
// its group whose pattern matches its title. Within one fixture no photo
// belongs to two groups, so neighbouring cards from different groups never
// repeat a photo; scripts/picture-map.cjs spreads each pool over the group's
// events in date order. Every file is in gui/img/photos/ and listed in
// gui/img/PROVENANCE.md.
const range = (stem, n) => Array.from({length: n}, (_, i) => `${stem}-${String(i + 1).padStart(2, '0')}`);

// Group covers (one each).
const GROUP_PHOTO = {
  'g-choir': 'g-choir', 'g-dogpark': 'g-dogpark', 'g-cycling': 'g-cycling', 'g-library': 'g-library',
  'g-coop': 'g-coop', 'g-otters': 'g-otters', 'g-bookcircle': 'g-bookcircle',
  'g-parents': 'g-parents', 'g-garden': 'g-garden', 'g-block': 'g-block', 'g-runclub': 'g-runclub',
};

const RULES = {
  // Hillcrest
  'g-choir': [
    [/rehearsal/i, [...range('rehearsal', 19), 'choir-rehearsal', 'choir-dress', 'concert-03', 'choir-sing']],
    [/concert/i, ['concert-spring', 'concert-winter', 'concert-01']],
    [/meeting|planning/i, ['meeting-room', 'tea-table']],
    [/./, ['sing-01', 'sing-02', 'choir-sing']],
  ],
  'g-library': [
    [/book (sale|fair)/i, ['booksale-02', 'booksale-03', 'book-sale']],
    [/reading/i, ['reading-01', 'reading-02']],
    [/story/i, ['story-corner']],
    [/./, ['booklaunch-01', 'author-talk']],
  ],
  'g-dogpark': [
    [/cleanup/i, ['parkcleanup-01', 'parkcleanup-02', 'cleanup-litter', 'dogpark-field']],
    [/splash|swim/i, ['dogs-splash', 'dogs-03']],
    [/./, ['dogs-02', 'dogs-portrait', 'dogs-play', 'dogs-01', 'dogs-stick']],
  ],
  'g-cycling': [
    [/./, ['ride-01', 'ride-02', 'ride-03', 'ride-04', 'ride-05', 'ride-group']],
  ],
  // Riverside
  'g-bookcircle': [
    [/swap|sale/i, ['booksale-02', 'booksale-03']],
    [/./, ['bookclub-02', 'bookclub-03', 'bookclub-04', 'bookclub-05', 'book-table', 'booklaunch-01']],
  ],
  'g-coop': [
    [/potluck/i, ['potluck-pie', 'harvest-basket']],
    [/garden|seed/i, ['garden-beds', 'seedlings-tray', 'seedlings-flat']],
    [/bike/i, ['bikeroom-01', 'bikeroom-02']],
    [/lights|party/i, ['string-lights']],
    [/work day|cleanup/i, ['leaf-raking']],
    [/meeting|planning/i, ['meeting-room', 'meeting-table']],
    [/./, ['coop-courtyard']],
  ],
  'g-otters': [
    [/picnic/i, ['picnic-lawn']],
    [/pumpkin/i, ['pumpkin-field', 'pumpkins']],
    [/awards|futsal|indoor/i, ['school-hall', 'school-room']],
    [/meeting|planning/i, ['tea-table']],
    [/./, ['soccer-01', 'soccer-02', 'soccer-03', 'track-oval']],
  ],
  // Maple St
  'g-parents': [
    [/carnival/i, ['carnival-01', 'school-hall']],
    [/picnic/i, ['picnic-lawn']],
    [/ice cream/i, ['ice-cream']],
    [/harvest/i, ['harvest-basket', 'pumpkins']],
    [/craft/i, ['craft-brushes']],
    [/bake sale/i, ['bake-sale']],
    [/book (sale|fair)/i, ['book-sale']],
    [/field day/i, ['soccer-02']],
    [/dance|social|party/i, ['string-lights']],
    [/./, ['school-room', 'school-hall']],
  ],
  'g-runclub': [
    [/track/i, ['track-lanes', 'track-oval']],
    [/./, ['run-01', 'run-02', 'run-03', 'run-park', 'run-trail', 'track-oval']],
  ],
  'g-garden': [
    [/concert/i, ['outdoorconcert-01']],
    [/seed|plant sale/i, ['seedlings-tray', 'seedlings-flat', 'harvest-peas']],
    [/potluck/i, ['potluck-pie', 'tea-table']],
    [/tomato|tasting/i, ['harvest-veg']],
    [/./, ['garden-beds', 'harvest-peas', 'seedlings-flat']],
  ],
  'g-block': [
    [/cleanup/i, ['cleanup-litter', 'parkcleanup-01', 'parkcleanup-02']],
    [/block party/i, ['blockparty-01', 'blockparty-02', 'blockparty-03']],
    [/leaf/i, ['leaf-raking']],
    [/meeting|planning/i, ['meeting-room', 'meeting-table']],
    [/./, ['street-trees', 'leaf-raking']],
  ],
};
// A group with no rules of its own (none in the fixtures) uses these.
const DEFAULT_POOL = ['street-trees', 'coop-courtyard', 'tea-table'];

module.exports = {GROUP_PHOTO, RULES, DEFAULT_POOL};
