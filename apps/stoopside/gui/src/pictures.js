// Pictures for groups and events. Presentation only: the tools carry no
// pictures, so the page picks one from the event title and the group.
// Photos are CC0 or public domain files from Wikimedia Commons, listed with
// their source, author and license in gui/img/PROVENANCE.md. Where no photo
// fits, or to vary long series of the same event, the page draws abstract art
// seeded by the record, the way the original shows generated art for events
// without a photo.
import {el} from '/shared/client.js';

const PHOTO = name => '/img/photos/' + name + '.jpg';
const ART = 'art';

// One cover photo per group of the seeded fixtures.
const GROUP_PHOTO = {
  'g-choir': 'g-choir', 'g-dogpark': 'g-dogpark', 'g-cycling': 'g-cycling', 'g-library': 'g-library',
  'g-coop': 'g-coop', 'g-otters': 'g-otters', 'g-bookcircle': 'g-bookcircle',
  'g-parents': 'g-parents', 'g-garden': 'g-garden', 'g-block': 'g-block', 'g-runclub': 'g-runclub',
};

// Event photo pools, most specific first. The event's id picks one entry of
// the first pool whose pattern matches its title; ART draws generated art.
const EVENT_POOLS = [
  [/dress rehearsal/i, ['choir-dress']],
  [/rehearsal/i, ['choir-rehearsal', 'choir-dress', ART]],
  [/winter concert/i, ['concert-winter']],
  [/concert/i, ['concert-spring']],
  [/sing/i, ['choir-sing']],
  [/book (sale|fair)/i, ['book-sale']],
  [/author/i, ['author-talk']],
  [/story time/i, ['story-time']],
  [/reading/i, ['reading-swap']],
  [/book night/i, ['book-night-2', 'reading-swap', ART]],
  [/splash/i, ['dogs-splash']],
  [/costume|pup photos/i, ['dogs-portrait', 'dogs-play']],
  [/leaf/i, ['leaf-raking']],
  [/bike room/i, ['cleanup-street']],
  [/cleanup/i, ['dogpark-field', 'cleanup-park'], 'g-dogpark'],
  [/cleanup/i, ['cleanup-park', 'cleanup-street']],
  [/ride|century|hill climb|lakeshore/i, ['ride-road', ART]],
  [/movie/i, ['movie-lawn']],
  [/lights|block party|dance|carnival/i, ['string-lights', 'street-trees']],
  [/potluck/i, ['potluck-pie', 'harvest-veg']],
  [/tomato/i, ['harvest-veg']],
  [/seed|plant sale/i, ['seedlings-tray', 'seedlings-flat']],
  [/garden|bed prep|garlic|bulb|work day/i, ['garden-beds', 'seedlings-flat']],
  [/meeting|planning/i, ['meeting-room', 'meeting-table', 'tea-table']],
  [/social/i, ['tea-table']],
  [/picnic/i, ['picnic-lawn']],
  [/pumpkin/i, ['pumpkin-field', 'pumpkins']],
  [/harvest/i, ['harvest-basket', 'pumpkins']],
  [/ice cream/i, ['ice-cream']],
  [/bake sale/i, ['bake-sale']],
  [/craft/i, ['craft-brushes']],
  [/awards|futsal/i, ['school-hall']],
  [/field day|track/i, ['track-oval', 'track-lanes']],
  [/kickoff/i, ['choir-sing', 'choir-rehearsal'], 'g-choir'],
  [/kickoff|team photo|opener/i, ['track-lanes', 'track-oval', ART]],
  [/run|miles|repeats|trot/i, ['run-trail', 'run-park', ART]],
];
// A group's own pool, for titles no pattern matches.
const GROUP_POOL = {
  'g-choir': ['choir-rehearsal', 'choir-sing'], 'g-dogpark': ['dogpark-path', 'dogs-stick'],
  'g-cycling': ['ride-road'], 'g-library': ['author-talk', 'story-time'], 'g-coop': ['coop-courtyard'],
  'g-otters': ['track-oval'], 'g-bookcircle': ['book-night-2'], 'g-parents': ['school-room'],
  'g-garden': ['garden-beds'], 'g-block': ['street-trees'], 'g-runclub': ['run-park'],
};

export const CATEGORIES = [
  {key: 'music', label: 'Music', test: /rehears|concert|sing|choir/i},
  {key: 'books', label: 'Books', test: /book|author|story time|reading|library/i},
  {key: 'pets', label: 'Pets', test: /pup|dog|howl|splash/i},
  {key: 'cycling', label: 'Cycling', test: /ride|century|hill climb|lakeshore|cycling|bike/i},
  {key: 'running', label: 'Running', test: /run|miles|repeats|trot|track night|\d+k\b/i},
  {key: 'food', label: 'Food and drink', test: /potluck|bake sale|ice cream|picnic|tomato|tasting/i},
  {key: 'social', label: 'Socials and parties', test: /party|movie|lights|dance|social|carnival|awards/i},
  {key: 'meetings', label: 'Meetings', test: /meeting|planning/i},
  {key: 'garden', label: 'Gardening', test: /garden|seed|plant|garlic|bulb|bed prep|harvest/i},
  {key: 'outdoors', label: 'Volunteering', test: /cleanup|cleanout|leaf|work day|volunteer|setup crew/i},
  {key: 'soccer', label: 'Sports and kids', test: /soccer|futsal|season kickoff|team photo|field day|pumpkin/i},
  {key: 'school', label: 'School', test: /school|craft|fair/i},
];
const GROUP_CATEGORY = {
  'g-choir': 'music', 'g-library': 'books', 'g-bookcircle': 'books', 'g-dogpark': 'pets', 'g-cycling': 'cycling',
  'g-runclub': 'running', 'g-garden': 'garden', 'g-otters': 'soccer', 'g-parents': 'school', 'g-block': 'outdoors',
  'g-coop': 'social',
};

// The category an event is filed under: food, parties, meetings and
// volunteering by its title in any group; otherwise its group's subject, and
// for other groups the first category its title names.
const CROSS = new Set(['food', 'social', 'meetings', 'outdoors']);
export function categoryOf(e) {
  const found = CATEGORIES.filter(c => c.test.test(e.title));
  const cross = found.find(c => CROSS.has(c.key));
  if (cross) return cross.key;
  return GROUP_CATEGORY[e.group_id] || (found[0] && found[0].key) || 'social';
}

// A group's subject, for the group search strip.
export function groupCategory(g) {
  if (GROUP_CATEGORY[g.id]) return GROUP_CATEGORY[g.id];
  const found = CATEGORIES.find(c => c.test.test(`${g.name} ${g.description || ''}`));
  return found ? found.key : 'social';
}

export const categoryIcon = key => el('img', {class: 'st-caticon', src: `/img/icons/cat-${key}.svg`, alt: '', width: 28, height: 28});

function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const photo = (name, alt) => el('img', {src: PHOTO(name), alt, width: 720, height: 405, 'data-photo': name});

// Generated abstract art: soft overlapping shapes on a tinted ground, seeded
// by the record id so each record keeps its own picture.
const SVGNS = 'http://www.w3.org/2000/svg';
const PALETTES = [
  ['#fde68a', '#f59e0b', '#c2410c', '#7c2d12'], ['#bfdbfe', '#60a5fa', '#1d4ed8', '#1e3a8a'],
  ['#bbf7d0', '#4ade80', '#15803d', '#14532d'], ['#fbcfe8', '#f472b6', '#be185d', '#831843'],
  ['#ddd6fe', '#a78bfa', '#6d28d9', '#4c1d95'], ['#fecaca', '#f87171', '#b91c1c', '#7f1d1d'],
  ['#a5f3fc', '#22d3ee', '#0e7490', '#164e63'], ['#fed7aa', '#fb923c', '#9a3412', '#431407'],
];
function art(seed, label) {
  let h = hash(seed);
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const pal = PALETTES[hash(seed + '#') % PALETTES.length];
  const svg = document.createElementNS(SVGNS, 'svg');
  for (const [k, v] of Object.entries({viewBox: '0 0 320 180', preserveAspectRatio: 'xMidYMid slice', role: 'img', 'aria-label': label, 'data-art': ''})) svg.setAttribute(k, v);
  const add = (tag, attrs) => { const n = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); svg.appendChild(n); };
  add('rect', {width: 320, height: 180, fill: pal[0]});
  for (let i = 0; i < 5; i++) {
    const cx = Math.round(rnd() * 320), cy = Math.round(rnd() * 180), r = 30 + Math.round(rnd() * 70);
    const pts = [];
    for (let a = 0; a < 6; a++) {
      const ang = a / 6 * Math.PI * 2, rr = r * (0.75 + rnd() * 0.5);
      pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
    }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    let d = `M${mid(pts[5], pts[0]).map(Math.round).join(' ')}`;
    for (let a = 0; a < 6; a++) d += ` Q${pts[a].map(Math.round).join(' ')} ${mid(pts[a], pts[(a + 1) % 6]).map(Math.round).join(' ')}`;
    add('path', {d: d + 'Z', fill: pal[1 + (i % 3)], 'fill-opacity': (0.55 + rnd() * 0.4).toFixed(2)});
  }
  return svg;
}

export function groupPicture(g) {
  const name = GROUP_PHOTO[g.id];
  return name ? photo(name, '') : art(g.id, '');
}

export function eventPicture(e, g) {
  const rule = EVENT_POOLS.find(([re, , group]) => re.test(e.title) && (!group || group === e.group_id));
  const pool = (rule && rule[1]) || GROUP_POOL[e.group_id] || [ART];
  const pick = pool[hash(e.id) % pool.length];
  return pick === ART ? art(e.id, '') : photo(pick, '');
}
