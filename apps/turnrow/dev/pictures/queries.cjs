'use strict';
// Turns what a record is about into Wikimedia Commons search phrases, best first. Turnrow's shows, venues and teams are
// invented, so a picture only stands in for the kind of subject a record names (a drum kit for a concert, a pitch for a
// game, a view of stage or field from the seats); it is never a picture of the invented event or place. A file takes the
// first unused picture of the first phrase that still has one, so a narrow phrase comes before a wide one. Phrases name
// objects, empty halls, stands and fields, never people.
const hash = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; };
const rotate = (list, key) => { const k = hash(key) % list.length; return list.slice(k).concat(list.slice(0, k)); };

// Show pictures, by title: a narrow subject the title suggests, then the kind's wider pool (rotated by title).
const TITLE = {
  'Port Ellery Saltjacks v Harlow Bend Ferrymen': ['Association football goal in training football field', 'Football goal 20050521', 'football goal'],
  'The Wrenfold Saints': ['church organ pipes', 'electric guitar', 'guitar amplifier'],
  'Larkspire': ['guitar strings', 'acoustic guitar', 'classical guitar'],
  'Meltwater Serenades': ['cello', 'viola', 'violin bow'],
  'Harbor Static': ['synthesizer', 'vintage microphone', 'keyboard synthesizer'],
  'Juniper Kettle': ['kettle drum', 'drum kit', 'snare drum'],
  'Calder Moth': ['bass guitar', 'moth', 'electric bass'],
  'Tidelight Holiday Revue': ['christmas lights', 'trumpet', 'brass instruments'],
  'Tallow & Pine': ['banjo', 'candles', 'pine forest'],
  'The Fenwrights': ['double bass', 'fiddle', 'ukulele'],
  'Lilac Hour': ['grand piano', 'lilac flowers', 'piano keys'],
  'Sable Coast': ['saxophone', 'rocky coast', 'clarinet'],
  'Winter Program': ['concert hall organ', 'snow covered trees', 'sheet music stand'],
  'Brine and Bellwether': ['brass bell', 'theatre curtains', 'ship bell'],
  'The Orrery Room': ['orrery', 'theatre stage empty', 'armillary sphere'],
  "A Winter's Ledger": ['old ledger book', 'quill pen and ink', 'snowy window'],
  'Paper Ferns': ['fern fronds', 'paper cutout', 'fern leaves'],
  'The Glass Orchard': ['greenhouse', 'orchard blossoms', 'glass house'],
};
const KIND = {
  concert: ['concert stage lighting', 'empty stage', 'stage microphone', 'loudspeaker', 'music amplifier', 'electric keyboard', 'drum kit', 'guitar', 'concert hall interior', 'stage spotlights'],
  theatre: ['theatre curtain', 'theatre stage', 'stage spotlight', 'theatre masks', 'opera house interior', 'proscenium arch', 'empty auditorium', 'stage lighting'],
  sports: ['stadium floodlights', 'soccer goal net', 'football goalposts', 'football pitch', 'soccer ball on grass', 'running track', 'corner flag', 'pitch markings', 'empty grandstand', 'stadium roof',
    'stadium seats', 'stadium tunnel', 'floodlight tower', 'training cones', 'grass pitch', 'football turf', 'stadium turnstile', 'goal line'],
};
function showPhrases(title, kind) {
  const pool = rotate(KIND[kind] || KIND.concert, title);
  return [...(TITLE[title] || []), ...pool, ...(KIND[kind] || KIND.concert)];
}

// A venue's own picture: one photograph of the kind of building.
const VENUE = {
  'venue-wexley-pavilion': ['indoor stadium', 'gymnasium interior', 'multi-purpose hall interior'],
  'venue-brannock-field': ['football ground floodlights', 'municipal stadium', 'football stadium exterior', 'sports ground', 'stadium floodlights'],
  'venue-orrin-hall': ['theatre auditorium', 'concert hall interior'],
};
// The view from a seat: by venue and level, then a rotation so two sections of one level do not search the same phrase first.
const VIEW = {
  'venue-wexley-pavilion': {
    'Lower bowl': ['arena seating', 'arena seats', 'indoor arena interior', 'stadium seats', 'seats in arena', 'grandstand seats', 'arena interior', 'multi purpose arena', 'sports hall seating', 'auditorium seats'],
    'Upper bowl': ['arena upper deck', 'arena balcony', 'upper deck seats', 'stadium upper tier', 'arena roof', 'arena ceiling', 'arena concourse', 'stadium seating', 'bleachers', 'grandstand'],
  },
  'venue-brannock-field': {
    'Field level': ['stadium stand', 'football stadium stand', 'stadium seating', 'football stadium interior', 'stadium grandstand', 'football ground', 'sports stadium', 'stadium seats', 'stadium pitch', 'football stadium'],
    'Terrace level': ['stadium upper stand', 'stadium terrace', 'stadium upper tier', 'stadium roof', 'stadium steps', 'football stadium stand', 'stadium stairs', 'stadium seating'],
  },
  'venue-orrin-hall': {
    'Orchestra': ['theatre auditorium', 'theatre stalls', 'concert hall interior', 'theatre interior', 'opera house interior', 'auditorium seats'],
    'Mezzanine': ['theatre balcony', 'theatre dress circle', 'opera house boxes', 'theatre boxes', 'concert hall balcony', 'theatre circle'],
    'Balcony': ['theatre upper gallery', 'theatre gallery', 'theatre upper circle', 'opera house gallery', 'theatre gods', 'concert hall gallery'],
  },
};
// How many view pictures each level has: a level's sections take them in turn, so two neighbouring sections show different
// pictures, and a section shows the same one on every show of its venue.
const COUNT = {'venue-wexley-pavilion': {'Lower bowl': 4, 'Upper bowl': 5}, 'venue-brannock-field': {'Field level': 13, 'Terrace level': 3}, 'venue-orrin-hall': {Orchestra: 1, Mezzanine: 1, Balcony: 1}};
const viewCount = (venueId, level) => (COUNT[venueId] || {})[level] || 1;
const slug = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const viewFile = (venueId, level, n) => 'view/' + venueId + '-' + slug(level) + '-' + n + '.jpg';
const viewFor = (venue, section) => {
  const same = venue.sections.filter(s => s.level === section.level), i = same.findIndex(s => s.section_id === section.section_id);
  return viewFile(venue.venue_id, section.level, i % viewCount(venue.venue_id, section.level) + 1);
};
// Pictures chosen by hand from the Commons search results: the exact title is searched first, so a reviewed file is
// taken before any search phrase finds another. A title that is later rejected is skipped like any other.
const PREFER = {
  'show/harbor-static.jpg': ['Natural Trumpet MET 219948'],
  'show/port-ellery-saltjacks-v-cascade-forge.jpg': ['Kaukajärvi artificial turf pitch'],
  'venue/venue-brannock-field.jpg': ['Football and athletics stadium, Dolný Kubín, Slovakia'],
  'view/venue-wexley-pavilion-lower-bowl-3.jpg': ['EmslandArena- Erstes Viertel'],
  'view/venue-wexley-pavilion-upper-bowl-4.jpg': ['Nord-West.jpg'],
};
const preferred = key => PREFER[key] || [];
function venuePhrases(venueId) { return VENUE[venueId] || ['theatre']; }
function viewPhrases(venueId, level, ordinal) {
  const list = (VIEW[venueId] || {})[level] || ['theatre auditorium'];
  const k = ordinal % list.length;
  return list.slice(k).concat(list.slice(0, k));
}
module.exports = {preferred, showPhrases, venuePhrases, viewPhrases, viewCount, viewFile, viewFor, slug};
