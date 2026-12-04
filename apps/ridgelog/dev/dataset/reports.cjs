'use strict';
// Trip reports from the condition model: members (invented display names with their own habits), hike days weighted
// by season, weekends and holidays, trail choice by area, popularity and what is open that day, routes that turn
// around at snow or a closure, per-segment tags and notes, and text built from the same conditions in the author's
// own voice (dev/dataset/voice.cjs).
const {month} = require('./util.cjs');
const V = require('./voice.cjs');

const TAG_ORDER = ['snow', 'ice', 'mud', 'blowdown', 'water_flowing', 'water_dry', 'bugs', 'crowded', 'clear'];
const LW = 'area-larkspur-wilderness', TP = 'area-tamarack-point', OH = 'area-oak-hollow';

// ---- Members ----
const FIRST = ['Abel', 'Adaeze', 'Aiko', 'Alba', 'Alden', 'Amara', 'Anders', 'Anika', 'Ansel', 'Arlo', 'Asha', 'Astrid', 'Bao', 'Beatriz', 'Bennett',
  'Bianca', 'Bodhi', 'Brielle', 'Caius', 'Camila', 'Cedric', 'Celeste', 'Chandra', 'Cormac', 'Dalia', 'Dario', 'Delphine', 'Desmond', 'Dmitri', 'Eamon',
  'Edith', 'Elio', 'Elodie', 'Emeka', 'Esme', 'Ezra', 'Farid', 'Fern', 'Fiona', 'Gael', 'Greta', 'Gwen', 'Hana', 'Hector', 'Hollis', 'Idris', 'Ines',
  'Ingrid', 'Isak', 'Jalen', 'Jasper', 'Joelle', 'Jun', 'Kaia', 'Kamal', 'Keiko', 'Kieran', 'Lachlan', 'Laila', 'Lars', 'Leona', 'Lior', 'Lucia', 'Lyle',
  'Maeve', 'Malik', 'Marisol', 'Matteo', 'Mei', 'Milo', 'Mirela', 'Nadia', 'Nasser', 'Nell', 'Niall', 'Noor', 'Odette', 'Omar', 'Orla', 'Otis', 'Paloma',
  'Pascal', 'Petra', 'Quinn', 'Rafael', 'Ravi', 'Reza', 'Rhea', 'Rocco', 'Ruth', 'Sabine', 'Samir', 'Saoirse', 'Silas', 'Simone', 'Soren', 'Sunita',
  'Tamsin', 'Tariq', 'Thea', 'Tobias', 'Uma', 'Valentin', 'Vera', 'Wade', 'Willa', 'Xavier', 'Yara', 'Yusuf', 'Zadie', 'Zane', 'Zora', 'Bram', 'Cosima', 'Dov',
  'Elsa', 'Faye', 'Gus', 'Hugo', 'Iris', 'Juno', 'Knox', 'Lena', 'Mabel', 'Nico', 'Opal', 'Pia', 'Rex', 'Sage', 'Teo', 'Una', 'Viggo', 'Wren'];
const INITIALS = 'ABCDEFGHJKLMNOPRSTVWYZ'.split('');

function makeMembers(r, fixtureMembers, count) {
  const taken = new Set(fixtureMembers.map(m => m.display_name)), firsts = new Set(fixtureMembers.map(m => m.display_name.split(' ')[0]));
  const out = [];
  for (const first of r.shuffle(FIRST)) {
    if (out.length >= count) break;
    if (firsts.has(first)) continue;
    const name = first + ' ' + r.pick(INITIALS) + '.';
    if (taken.has(name)) continue;
    taken.add(name);
    out.push({member_id: 'mem-' + name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-+$/, ''), display_name: name});
  }
  return out;
}
// Habits: where a member hikes, whether they hike weekdays, when and how they post, and how often.
function habits(r, members) {
  const n = members.length;
  return new Map(members.map((m, i) => {
    const home = r.weighted([['wild', 40], ['coast', 25], ['hills', 20], ['all', 15]]);
    const post = r.weighted([['evening', 55], ['next', 22], ['lunch', 13], ['batch', 10]]);
    return [m.member_id, {
      weight: 1 / Math.pow(i + 1.5, 0.85), home, post, weekdays: r.chance(0.2), early: r.chance(0.5),
      eveningHour: r.int(18, 21), batchEvery: r.int(18, 34), batchOffset: r.int(0, 20), index: i, of: n,
    }];
  }));
}

// ---- Days and areas ----
const MONTH_WEIGHT = [0.55, 0.55, 0.7, 0.85, 1.0, 1.2, 1.45, 1.45, 1.15, 0.95, 0.65, 0.55];
const AREA_WEIGHT = {
  [LW]: [0.1, 0.1, 0.12, 0.22, 0.45, 0.7, 0.76, 0.76, 0.66, 0.45, 0.18, 0.1],
  [TP]: [0.46, 0.46, 0.44, 0.4, 0.3, 0.17, 0.14, 0.14, 0.19, 0.3, 0.42, 0.46],
  [OH]: [0.44, 0.44, 0.44, 0.38, 0.25, 0.13, 0.1, 0.1, 0.15, 0.25, 0.4, 0.44],
};
const HOME = {wild: {[LW]: 2.2, [TP]: 0.6, [OH]: 0.6}, coast: {[LW]: 0.6, [TP]: 2.2, [OH]: 0.7}, hills: {[LW]: 0.6, [TP]: 0.7, [OH]: 2.2},
  all: {[LW]: 1, [TP]: 1, [OH]: 1}};

const ft = n => n.toLocaleString('en-US');
const COMPANIONS = ['solo', 'with my sister', 'with two friends', 'with my partner', 'with my dad', 'with our hiking group', 'with a friend from work', 'with my brother',
  'with my neighbor', 'with my mom', 'with three friends', 'with my cousin', 'with a couple of coworkers', 'with my running club', 'with my in-laws'];

// ---- One report ----
function conditionsOn(model, id, date, r, trailPop, crowdedSeg) {
  const c = {snow: model.snow(id, date), ice: model.iceOn(id, date), mud: model.mud(id, date), blowdown: model.blowdown(id, date),
    water: model.waterOn(id, date), bugs: null, crowded: crowdedSeg === id};
  if (c.snow && !c.ice && [4, 5, 6, 10, 11].includes(month(date)) && r.chance(0.25)) c.ice = true;
  const b = model.bugs(id, date);
  if (b && r.chance(b.odds)) c.bugs = b.kind;
  return c;
}
function tagsFor(c, r) {
  const tags = [];
  if (c.snow) tags.push('snow');
  if (c.ice) tags.push('ice');
  if (c.mud) tags.push('mud');
  if (c.blowdown) tags.push('blowdown');
  const mention = c.water.filter(w => w.state === 'high' || r.chance(0.45));
  if (mention.some(w => w.state !== 'dry')) tags.push('water_flowing');
  if (mention.some(w => w.state === 'dry')) tags.push('water_dry');
  if (c.bugs) tags.push('bugs');
  if (c.crowded) tags.push('crowded');
  if (!c.snow && !c.ice && !c.mud && !c.blowdown) tags.push('clear');
  c.mentioned = mention;
  return TAG_ORDER.filter(t => tags.includes(t));
}
function noteFor(c, s) {
  const trees = c.blowdown ? '; ' + c.blowdown + (c.blowdown === 1 ? ' tree' : ' trees') + ' down' : '';
  if (c.snow) return (c.snow.deep ? 'Snow-covered end to end' : c.snow.miles >= 0.3 ? c.snow.miles + ' mi of snow above ' + ft(c.snow.from_ft) + ' ft'
    : 'Patchy snow above ' + ft(c.snow.from_ft) + ' ft') + trees;
  if (c.blowdown) return trees.slice(2)[0].toUpperCase() + trees.slice(3);
  const ford = c.mentioned.find(w => w.state === 'high' && s.segment_id === 'seg-ashby-ford');
  if (ford) return 'Ford thigh deep in the afternoon';
  const dry = c.mentioned.find(w => w.state === 'dry');
  if (dry) return dry.name + ' dry';
  return null;
}

// A segment as a place in a sentence: "the climb to Brannock Saddle", "the north side of Larkspur Pass", "Marten Meadow".
const GENERIC = /^(Water tank|Live oak bench|Fir switchbacks|Bay grove|Granite benches|Prairie bench|Canyon viewpoint|Elk pond|Hollis Creek pools|Gulch footbridge)$/;
function placeName(s) {
  const n = s.name;
  let m = n.match(/^(.*), (upper|lower)$/);
  if (m) return `the ${m[2]} part of ${/(Trail|Loop|Road)$/.test(m[1]) ? 'the ' : ''}${m[1]}`;
  m = n.match(/^(.*), (north|south|east|west)( side| leg)?$/);
  if (m) return `the ${m[2]}${m[3] ?? ' side'} of ${/(Trail|Loop|Road)$/.test(m[1]) ? 'the ' : ''}${m[1]}`;
  m = n.match(/^(.*) to (.*)$/);
  if (m) {
    const to = GENERIC.test(m[2]) ? 'the ' + m[2][0].toLowerCase() + m[2].slice(1) : m[2];
    const way = s.elevation_gain_ft > s.elevation_loss_ft + 100 ? 'climb' : s.elevation_loss_ft > s.elevation_gain_ft + 100 ? 'descent' : 'stretch';
    return `the ${way} to ${to}`;
  }
  if (/(Trail|Road|Loop|spur|approach|climb|return|footbridge|stairway|connector|path|highline|meadows|crossing|ford|trail|road|summit road|ridge)$/.test(n)) return 'the ' + n;
  return n;
}
// A junction as a destination: "the Dune Trail lot", "the east bank of the Ashby Creek ford", "Seal Cove".
function spotName(n) {
  const m = n.match(/^(.*), (east|west) (bank|end)$/);
  if (m) return `the ${m[2]} ${m[3]} of the ${m[1]}`;
  if (/^Top of /.test(n)) return 'the t' + n.slice(1);
  if (/(lot|Lot|Trailhead|gate|Gate|footbridge|ford|fork|bridge|camp|junction|bench|benches|viewpoint|overlook|Overlook|spring|pools|pond|tank|grove|field|switchbacks|crossing|notch|cascades|stream|boundary|Arch|Light|Headland|mouth|meadows|Flat|stairs|corral)$/.test(n)
    && !/^(Whitebark Flat|Sand Flat|Deer Flat|Chamise Flat)$/.test(n)) return 'the ' + n;
  return n;
}
// Texts already used, by their words and by trail as word 5-gram sets.
const words = t => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), wordKey = t => words(t).join(' ');
const shingles = t => {const w = words(t), out = new Set(); for (let i = 0; i + 5 <= w.length; i++) out.add(w.slice(i, i + 5).join(' ')); return out;};
const jaccard = (a, b) => {let n = 0; for (const g of a) if (b.has(g)) n++; return n ? n / (a.size + b.size - n) : 0;};
function remember(memory, trailId, text) {
  memory.keys.add(wordKey(text));
  memory.byTrail.set(trailId, [...(memory.byTrail.get(trailId) ?? []), shingles(text)]);
}
function textMemory(reports) {
  const memory = {keys: new Set(), byTrail: new Map()};
  for (const x of reports) remember(memory, x.trail_id, x.text);
  return memory;
}

// Build a report body for a hike: route segments as hiked (unique, in order), tags, notes, text and rating.
function makeReport(r, ctx) {
  const {model, segs, trail, date, route} = ctx;
  const crowdedSeg = r.chance(model.crowdOdds(ctx.popularity, date)) ? route[0] : null;
  const conds = new Map(route.map(id => [id, conditionsOn(model, id, date, r, ctx.popularity, crowdedSeg)]));
  const segments = route.map(id => {const c = conds.get(id), tags = tagsFor(c, r); return {segment_id: id, tags, note: noteFor(c, segs.get(id))};});
  // The text names a place, not the trail, for a full loop or traverse: its highest point.
  const dest = spotName(ctx.destinationIsTrail ? ctx.highlight : ctx.destination);
  const tctx = {...ctx, conds, dest, place: id => placeName(segs.get(id)), junction: id => spotName(ctx.junctionName.get(id))};
  // A short text that would repeat another report's words (ignoring case and punctuation), or share half its word
  // 5-grams with an earlier report on the trail, gets another clause or two.
  const memory = ctx.texts, same = memory.byTrail.get(trail.trail_id) ?? [];
  const clash = t => {if (memory.keys.has(wordKey(t))) return true; const g = shingles(t); return same.some(x => jaccard(g, x) >= 0.5);};
  let text = V.compose(r, tctx);
  for (let extra = 1; clash(text) && extra <= 4; extra++) text = V.compose(r, {...tctx, extra});
  if (memory.keys.has(wordKey(text))) throw Error('repeated report text: ' + text);
  remember(memory, trail.trail_id, text);
  let rating = 5;
  if (route.some(id => conds.get(id).snow)) rating--;
  if (ctx.outing === 'turnback') rating--;
  if (route.some(id => conds.get(id).mud)) rating -= r.chance(0.6) ? 1 : 0;
  if (route.some(id => conds.get(id).blowdown > 5)) rating--;
  if (route.some(id => conds.get(id).crowded) && r.chance(0.5)) rating--;
  if (route.some(id => conds.get(id).bugs === 'mosquitoes') && r.chance(0.4)) rating--;
  if (r.chance(0.15)) rating--;
  return {segments, text, rating: Math.max(2, Math.min(5, rating))};
}

module.exports = {makeMembers, habits, makeReport, textMemory, placeName, spotName, MONTH_WEIGHT, AREA_WEIGHT, HOME, COMPANIONS, TAG_ORDER, persona: V.persona, HOUSEHOLD: V.HOUSEHOLD};
