'use strict';
// What each record's picture shows, as Wikimedia Commons search phrases, best first. A file takes the first unused picture
// of the first phrase that still has one, so a narrow phrase comes before a wide one. Tidepool's catalog is invented, so a
// picture shows a kind of subject that the title or name suggests (a harbour at night, a piano), never the record itself.
// An artist's picture is an instrument or a place, never a person.
const ALBUMS = {
  'alb-saltline-1': ['harbour at night', 'harbor lights dusk', 'fishing harbour dusk'],
  'alb-saltline-2': ['overcast coast', 'fog over hills', 'low clouds'],
  'alb-marrow-1': ['kitchen window sill', 'window sill with plants', 'kitchen window curtains'],
  'alb-marrow-2': ['river bend', 'river valley autumn', 'river'],
  'alb-halcyon-1': ['night street', 'wet road at night', 'city at night'],
  'alb-juno-1': ['paper boat', 'paper boats on water', 'origami boat'],
  'alb-juno-2': ['empty hall interior', 'empty room window light', 'empty auditorium'],
  'alb-kestrel-1': ['road through prairie', 'dirt road fields', 'gravel road'],
  'alb-copperleaf-1': ['basement window', 'storm clouds', 'thunderstorm'],
  'alb-copperleaf-2': ['fuse box', 'old electrical panel', 'old switchboard'],
  'alb-mbali-1': ['railway platform empty', 'train station platform', 'railway tracks'],
  'alb-lowtide-1': ['rocky coast', 'sea cliffs', 'coastline'],
  'alb-gutterglow-1': ['brick wall', 'old brick building', 'red brick building'],
  'alb-gutterglow-2': ['street lamp dusk', 'streetlight', 'street lamp'],
  'alb-tamsin-1': ['highway overpass', 'overpass bridge sky', 'motorway bridge'],
};
const ARTISTS = {
  'art-saltline': ['seagull', 'lighthouse', 'harbour pier'],
  'art-marrow': ['acoustic guitar', 'banjo', 'folk instrument'],
  'art-halcyon': ['tram overhead wires', 'tram tracks', 'railway signal'],
  'art-juno': ['piano strings', 'piano hammers', 'grand piano'],
  'art-kestrel': ['kestrel bird', 'common kestrel', 'falcon'],
  'art-copperleaf': ['copper beech leaves', 'copper leaf', 'autumn leaves'],
  'art-mbali': ['saxophone', 'trumpet', 'double bass'],
  'art-lowtide': ['low tide beach', 'tide pool', 'tidal flat'],
  'art-gutterglow': ['record player', 'vinyl record', 'dj turntable'],
  'art-tamsin': ['tambourine', 'snare drum', 'maracas'],
};
const SHOWS = {
  'show-fieldnotes': ['woodland path', 'wren bird', 'bramble thicket'],
  'show-harborhours': ['breakwater', 'quayside', 'harbour wall'],
  'show-kettletheory': ['stovetop kettle', 'saucepan on stove', 'steaming kettle'],
  'show-overtimealmanac': ['stopwatch', 'empty stadium seats', 'baseball stadium empty'],
  'show-staticsignal': ['radio tower', 'antenna tower', 'old radio'],
  'show-lanternledger': ['oil lantern', 'paper lantern', 'old lantern'],
  'show-bedtimebramble': ['hedgehog', 'badger', 'bramble'],
  'show-loudlibrary': ['library bookshelves', 'stack of books', 'bookshelf'],
};
// Generic fall-backs for any record without its own phrases (a record added later).
const FALLBACK = {a: ['landscape', 'sky', 'street'], r: ['musical instrument', 'guitar'], s: ['books', 'radio', 'microphone']};
const phrases = (kind, id) => ({a: ALBUMS, r: ARTISTS, s: SHOWS}[kind][id] || []).concat(FALLBACK[kind]);
module.exports = {ALBUMS, ARTISTS, SHOWS, phrases};
