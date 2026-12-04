'use strict';
// Trip report text in each author's own voice. Every member has a style (terse, chatty, numbers-heavy, family, dog
// walker, trail runner, photographer or section by section) and a few constants (a dog's name, the kids' names, a
// shorthand for elevations), fixed by their ID. Sentences are built from clauses that recombine, and every clause
// names something specific to the hike: the segment, a junction, the water source, the elevation where the snow starts,
// the kind of mud or downed tree, the month's bugs, the day's crowd. Short clauses (the start, a counter, a holiday)
// are attached to a clause that names a place, so no stock sentence repeats across reports. Claims stay inside what
// tests/realism.cjs checks: start times only with a start word, no end times, and condition words only with their tags.
const {clockText, NUMBERS, ORDINALS, month, dayName, weekday, unit, round1} = require('./util.cjs');

const STYLES = [['terse', 14], ['chatty', 15], ['numbers', 12], ['family', 12], ['dog', 11], ['runner', 8], ['photo', 12], ['sections', 16]];
const DOGS = ['Juniper', 'Moose', 'Pepper', 'Biscuit', 'Scout', 'Hazel', 'Maple', 'Ranger', 'Luna', 'Tater', 'Mocha', 'Ziggy', 'Clover', 'Bodie', 'Willow',
  'Rufus', 'Penny', 'Sadie', 'Banjo', 'Koda', 'Pippa', 'Waffles', 'Dottie', 'Fennel'];
const KIDS = [['Noah'], ['Ada', 'Leo'], ['Mila'], ['the twins'], ['Sam', 'Rosie'], ['Eli'], ['June', 'Max'], ['Nora'], ['Felix'], ['Wes', 'Cal'], ['Pearl']];
const byUnit = (u, items) => {let x = u * items.reduce((n, [, w]) => n + w, 0); for (const [v, w] of items) if ((x -= w) < 0) return v; return items[items.length - 1][0];};
// A member's voice, the same in every report they write.
function persona(id) {
  const u = k => unit('voice', id, k), style = byUnit(u('style'), STYLES);
  return {style, dog: style === 'dog' || u('dog') < 0.12 ? DOGS[Math.floor(u('dogname') * DOGS.length)] : null, kids: KIDS[Math.floor(u('kids') * KIDS.length)],
    short: style !== 'terse' && u('short') < 0.18, shorthand: u('shorthand') < 0.3};
}
// The household's own voices.
const HOUSEHOLD = {'person-maya': {style: 'chatty', dog: null, kids: [], short: false, shorthand: false},
  'person-theo': {style: 'numbers', dog: null, kids: [], short: true, shorthand: false},
  'person-arjun': {style: 'sections', dog: null, kids: [], short: false, shorthand: false}};

const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const words = n => NUMBERS[n] ?? String(n);
const fmtFt = (n, P) => P.shorthand ? (n / 1000).toFixed(1) + 'k' : n.toLocaleString('en-US') + ' ft';
const fmtMi = n => n === 1 ? 'a mile' : n + ' miles';
const list = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
const sentence = s => {const t = cap(s.trim()); return /[.!?]$/.test(t) ? t : t + '.';};
const tidy = s => s.replace(/\s+/g, ' ').replace(/ ([,;:])/g, '$1').trim();
// A trail as a noun: "the Hollis Falls Trail", "the North Fork Lake trail".
const trailRef = t => 'the ' + t.name + (/(Trail|Loop|Traverse|Walk)$/.test(t.name) ? '' : ' trail');

// Animals by area and month (null for any month), and for some the terrain where they are seen.
const SHORE = ['bluff', 'beach', 'dune'], ROCK = ['talus', 'granite', 'ridge'];
const ANIMALS = {
  'area-larkspur-wilderness': [['a marmot', [6, 7, 8, 9], [...ROCK, 'meadow']], ['a pika calling', [7, 8, 9], ROCK], ['two mule deer', null], ['a coyote', null], ['a black bear across the drainage', [5, 6, 7, 8, 9, 10]],
    ['a sooty grouse', [5, 6, 7, 8]], ['Clark\'s nutcrackers', [6, 7, 8, 9, 10]], ['a pine marten', [10, 11, 12, 1, 2, 3]], ['a golden-mantled ground squirrel', [5, 6, 7, 8, 9]],
    ['a doe and fawn', [6, 7, 8]], ['a red-tailed hawk', null]],
  'area-tamarack-point': [['elk', null], ['harbor seals on the rocks', [6, 7, 8, 9, 10, 11, 12, 1, 2], SHORE], ['pelicans', [5, 6, 7, 8, 9, 10], SHORE],
    ['sea otters in the kelp', null, SHORE], ['an osprey', [4, 5, 6, 7, 8, 9]], ['a gray whale', [12, 1, 2, 3, 4], SHORE], ['black oystercatchers', null, SHORE],
    ['a banana slug', [11, 12, 1, 2, 3, 4], ['forest', 'gulch']], ['a harrier hunting the grass', null, ['grass', 'bluff']]],
  'area-oak-hollow': [['a bobcat', null], ['wild turkeys', null], ['a coyote', null], ['red-tailed hawks', null], ['deer under the oaks', null],
    ['a rattlesnake', [4, 5, 6, 7, 8, 9, 10]], ['a golden eagle', null], ['acorn woodpeckers', null, ['oak']], ['a gopher snake', [4, 5, 6, 7, 8, 9]], ['a tarantula', [9, 10]],
    ['a newt on the trail', [12, 1, 2, 3], ['oak', 'creek']]],
};
const TREES = {'area-larkspur-wilderness': ['red fir', 'lodgepole', 'white fir', 'big fir'], 'area-tamarack-point': ['spruce', 'Douglas fir', 'alder'],
  'area-oak-hollow': ['oak', 'bay laurel', 'live oak']};
const CROSSINGS = new Set(['seg-ashby-ford', 'seg-millcreek-crossing', 'seg-cascade-crossing', 'seg-creekside-upper']);

// ---- Clauses: each returns a lower-case clause without a final period ----
function snowClause(r, s, p, P, m) {
  if (s.deep) return [11, 12, 1, 2, 3, 4].includes(m) ? r.pick([`${p} is buried and we broke trail on snowshoes`, `snowshoes from the start on ${p}`,
    `full winter cover on ${p}, with an old snowshoe track partway`, `${p} is under deep snow; snowshoes needed`])
    : r.pick([`${p} is still under deep snow end to end`, `old, deep snow covers ${p}`, `${p} is buried in consolidated snow`]);
  if (s.storm) return r.pick([`fresh snow from the ${s.storm.name} on ${p} above ${fmtFt(s.from_ft, P)}`, `the ${s.storm.name} left ${fmtMi(s.miles)} of new snow on ${p}`,
    `new snow on ${p} from about ${fmtFt(s.from_ft, P)} after the ${s.storm.name}`]);
  if (s.miles < 0.3) return r.pick([`a few old drifts left on ${p} above ${fmtFt(s.from_ft, P)}`, `patchy snow on ${p}, easy to skirt`, `the last snowbanks on ${p}, nothing hard`,
    `a couple of snow patches on ${p} around ${fmtFt(s.from_ft, P)}`]);
  const lead = r.pick([`continuous snow on ${p} from about ${fmtFt(s.from_ft, P)}`, `${fmtMi(s.miles)} of snow on ${p} above ${fmtFt(s.from_ft, P)}`,
    `snow starts around ${fmtFt(s.from_ft, P)} on ${p}`, `${p} is snow-covered above ${fmtFt(s.from_ft, P)}`, `solid snow for ${fmtMi(s.miles)} on ${p}`]);
  const detail = [10, 11].includes(m) ? ['thin early-season snow over the rocks', 'crusty in the shade', 'slick where it had refrozen']
    : [12, 1, 2, 3].includes(m) ? ['deep and soft', 'we broke trail most of it', 'knee-deep in the drifts']
      : ['firm early, soft by noon', 'suncupped and slow', 'postholing after 11', 'a good boot track to follow', 'no track, so we picked our own line',
        'microspikes were plenty', 'kicking steps on the steep part'];
  return lead + (r.chance(0.8) ? ', ' + r.pick(detail) : '');
}
const iceClause = (r, p) => r.pick([`icy before 10 on ${p}`, `hard ice on ${p} first thing`, `${p} was icy in the shade`, `thin ice on the rocks of ${p}`]);
function mudClause(r, kind, p, area) {
  return r.pick({
    rain: area === 'area-oak-hollow' ? [`sticky adobe clay on ${p}`, `${p} is greasy clay after the rain`, `clay balled up on our boots on ${p}`, `soft clay on ${p}; it needs another dry day`,
      `slick mud on ${p}`] : [`puddles and mud on ${p}`, `muddy in the low spots of ${p}`, `${p} is muddy after the rain`, `soft, muddy tread on ${p}`],
    winter: [`black gulch muck on ${p}`, `ankle-deep mud on ${p}`, `${p} is its usual winter mud`, `deep mud on ${p}; waterproof boots`],
    snowmelt: [`${p} is boggy with snowmelt`, `meltwater running down the tread on ${p}, muddy in spots`, `wet, muddy edges along ${p}`, `soft and muddy through ${p}`],
    storm: [`the storm left ${p} muddy`, `fresh mud on ${p} from the storm`, `muddy patches on ${p} after the storm`],
    seeps: [`seeps keep ${p} muddy in places`, `spring seeps make ${p} soft and muddy`],
  }[kind]);
}
function blowdownClause(r, n, p, area) {
  const kind = r.pick(TREES[area]), trees = n === 1 ? 'tree' : 'trees', how = n <= 3 ? r.pick(['all easy step-overs', 'nothing hard', 'easy to step over'])
    : r.pick(['one is a belly crawl', 'one needs a scramble over', 'a short detour around the worst one', 'slow going with a pack']);
  return r.pick([`${words(n)} ${kind} ${trees} down across ${p}, ${how}`, `${p} has ${words(n)} ${trees} down, ${how}`, `counted ${words(n)} downed ${kind} ${trees} on ${p}; ${how}`,
    `the trail crew hasn't reached ${p} yet: ${words(n)} ${trees} down`]);
}
function waterClause(r, w, segId, m) {
  if (w.state === 'high') {
    if (CROSSINGS.has(segId)) return r.pick([`the crossing at ${w.name} was knee deep`, `${w.name} was fast and cold at the crossing`, `wet feet at ${w.name}; it is running high`]);
    if (w.kind === 'lake') return r.pick([`${w.name} is brim full`, `${w.name} is up over its banks`]);
    return r.pick([`${w.name} is running high and loud`, `${w.name} is up with snowmelt`, `${w.name} is full and fast`]);
  }
  if (w.state === 'dry') return r.pick([`${w.name} is dry`, `no water at ${w.name}`, `${w.name} was dry, so carry what you need`]);
  if (w.kind === 'lake') return r.pick([`${w.name} is full`, [7, 8].includes(m) ? `swam in ${w.name}` : `${w.name} is cold and clear`, `filtered water at ${w.name}`]);
  if (w.kind === 'spring') return r.pick([`${w.name} is still trickling`, `${w.name} is running`, `topped off at ${w.name}`]);
  return r.pick([`${w.name} is flowing`, `good water at ${w.name}`, `filtered at ${w.name}`, [8, 9, 10].includes(m) ? `${w.name} is low but flowing` : `${w.name} is running well`]);
}
function bugClause(r, kind, p, m) {
  if (kind === 'ticks') return r.pick([`picked a few ticks off after ${p}`, `ticks in the tall grass on ${p}; check yourself`, `${words(r.int(1, 3))} ticks on our legs after ${p}`]);
  return r.pick({5: [`mosquitoes just starting at ${p}`], 6: [`the first mosquitoes of the year at ${p}`, `a few early mosquitoes on ${p}`],
    7: [`mosquitoes thick at ${p} whenever the wind dropped`, `bring a head net for ${p}; the mosquitoes are bad`, `mosquitoes at ${p}, worst near the water`],
    8: [`mosquitoes fading but still around ${p}`, `some mosquitoes at ${p} in the evening shade`]}[m] ?? [`some mosquitoes at ${p}`, `a few mosquitoes on ${p}`]);
}
function crowdClause(r, ctx, p) {
  // The lot filling up is told only by someone who got there before it filled (by 10:40 am).
  const {date, holiday, dest} = ctx, w = dayName(date), lot = /lot$/i.test(ctx.startTrailhead) ? 'the ' + ctx.startTrailhead : `the ${ctx.startTrailhead} lot`;
  const full = ctx.start <= 10 * 60 + 15 ? [`${lot} was full by ${clockText(Math.min(ctx.start + r.int(25, 70), 10 * 60 + 40))}`] : [];
  if (holiday) return r.pick([...full.map(x => `${holiday.name} crowd: ${x}`), `a holiday-weekend crowd at ${dest}`, `${holiday.name} crowd on ${p}`]);
  if ([0, 6].includes(weekday(date))) return r.pick([`${w} crowd at ${dest}`, `busy ${w} at ${dest}`, `a steady line of people on ${p}`, ...full]);
  return r.pick([`busy for a ${w} at ${dest}`, `a school group on ${p}`, `lots of people on ${p} for a weekday`]);
}
function clearClause(r, ctx, id) {
  const s = ctx.segs.get(id), p = ctx.place(id), j = ctx.junction(s.to_junction_id), late = [5, 6, 7].includes(month(ctx.date)) && s.high_point_ft > 8000;
  return r.pick([`dry, firm tread on ${p}`, `good tread on ${p}`, `${p} is in fine shape`, `${p} was brushed out recently`, `no obstacles on ${p}`, `clean trail up to ${j}`,
    `easy walking on ${p}`, `${p} is dusty but fine`, ...(late ? [`no snow left on ${p}`, `${p} has melted out`] : [])]);
}
// The day reference: as an opening that names the destination, or bare, attached to another opening.
function whenClause(r, ctx, bare = false) {
  const dest = ctx.dest, day = dayName(ctx.date), n = words(ctx.weeks);
  switch (ctx.dayRef) {
    case 'today': return bare ? (ctx.overnight ? 'walked out today' : ctx.start < 10 * 60 ? 'this morning' : 'today')
      : r.pick([`today's hike to ${dest}`, `out to ${dest} today`, ctx.start < 10 * 60 ? `${dest} this morning` : ctx.start >= 12 * 60 ? `${dest} this afternoon` : `${dest} today`]);
    case 'yesterday': return bare ? (ctx.overnight ? 'walked out yesterday' : 'yesterday') : r.pick([`yesterday's hike to ${dest}`, `${dest} yesterday`, `hiked to ${dest} yesterday`]);
    case 'weekday': return bare ? (ctx.overnight ? `walked out on ${day}` : `on ${day}`) : r.pick([`hiked to ${dest} on ${day}`, `${dest} on ${day}`]);
    case 'weeks': return bare ? `${n} weeks ago` : r.pick([`catching up: ${dest}, ${n} weeks ago`, `late post from ${n} weeks ago: ${dest}`]);
    default: return null;
  }
}
// Sunrise by month in local time (minutes), about 38 degrees north with daylight saving time.
const SUNRISE = [445, 425, 435, 400, 365, 350, 360, 385, 410, 435, 410, 435];
// When the hike started, in the author's own words (attached to the clause before it).
function startClause(r, ctx) {
  const T = clockText(ctx.start), h = Math.round(ctx.start / 60), round = (h % 12 || 12) + (h < 12 ? ' am' : ' pm'), dark = ctx.start < SUNRISE[month(ctx.date) - 1];
  // On an overnight trip this is the walk out, from camp.
  if (ctx.overnight) return r.pick([`on the trail at ${T}`, `broke camp and started at ${T}`, `walking by ${T}`]);
  // Numbers people give the exact minute.
  if (ctx.persona.style === 'numbers') return r.pick([`out at ${T}`, `on the trail at ${T}`, `started at ${T}`, `parked at ${T}`, `got going at ${T}`, `left the car at ${T}`,
    `walking by ${T}`, `hit the trailhead at ${T}`]);
  return r.pick([`started at ${T}`, `on the trail at ${T}`, `left the car at ${T}`, `hit the trailhead at ${T}`, `boots on the trail at ${T}`, `parked at ${T}`,
    `walking by ${T}`, `got going at ${T}`, `started around ${round}`, `on the trail around ${round}`,
    ...(dark ? ['early start, in the dark', `headlamp start at ${T}`] : ctx.start < 8 * 60 + 30 ? ['early start', 'up and out early']
      : ctx.start < 10 * 60 ? ['started mid-morning'] : ctx.start < 12 * 60 ? ['late-morning start'] : ['afternoon start', `started after lunch, around ${T}`])]);
}
const counterClause = (r, ctx) => r.pick([`${ORDINALS[ctx.counter - 1]} time on this trail this year`, `my ${ORDINALS[ctx.counter - 1]} time up here this year`,
  `${ORDINALS[ctx.counter - 1]} time out here this year`]);
const holidayClause = (r, ctx) => ctx.holiday.on ? r.pick([`spent ${ctx.holiday.name} out here`, `a ${ctx.holiday.name} hike`])
  : r.pick([`${ctx.holiday.name} weekend`, `out for ${ctx.holiday.name} weekend`]);

// Season and place color.
function colorClause(r, ctx) {
  const m = month(ctx.date), out = [], a = ctx.area;
  for (const id of ctx.route) {
    const s = ctx.segs.get(id), t = ctx.terrain[id], p = ctx.place(id);
    if (a === 'area-larkspur-wilderness' && t === 'meadow' && [6, 7, 8].includes(m)) out.push(r.pick([`wildflowers in ${p}: lupine, paintbrush and shooting stars`, `${p} is full of lupine and corn lilies`, `elephant heads and paintbrush along ${p}`]));
    if (['seg-marten-meadow', 'seg-sawmill-meadow', 'seg-sawmill-falls', 'seg-sawmill-creek', 'seg-spring-meadow'].includes(id) && [9, 10].includes(m)) out.push(r.pick([`the aspens along ${p} are turning gold`, `peak fall color at ${p}`, `the aspens on ${p} are half gold, half green`]));
    if (a === 'area-tamarack-point' && t === 'bluff' && [12, 1, 2, 3, 4].includes(m)) out.push(r.pick([`gray whales spouting off ${p}`, `${words(r.int(2, 4))} gray whales headed north below ${p}`, `a gray whale spouting off ${ctx.dest}`,
      `whale spouts offshore from ${ctx.dest}`, `a gray whale close in below ${ctx.dest}`]));
    if (a === 'area-tamarack-point' && ['beach', 'bluff', 'dune'].includes(t) && [6, 7, 8].includes(m)) out.push(r.pick([`fog on ${p} until late morning`, `socked in with fog on ${p}`, `cool and foggy along ${p}`, `the fog lifted off ${ctx.dest} around noon`,
      `foghorn going the whole time at ${ctx.dest}`]));
    if (a === 'area-tamarack-point' && ['bluff', 'grass'].includes(t) && [3, 4, 5].includes(m)) out.push(r.pick([`wildflowers on ${p}: poppies and sea pinks`, `lupine and Douglas iris blooming on ${p}`]));
    if (a === 'area-tamarack-point' && id.startsWith('seg-elk') && [9, 10].includes(m)) out.push(r.pick([`a bull elk bugling below ${p}`, `elk bugling near ${p}`]));
    if (a === 'area-oak-hollow' && [12, 1, 2, 3].includes(m)) out.push(r.pick([`the hills around ${p} are bright green`, `green grass and running water along ${p}`]));
    if (a === 'area-oak-hollow' && ['grass', 'chaparral'].includes(t) && [3, 4, 5].includes(m)) out.push(r.pick([`poppies and lupine on ${p}`, `wildflowers all over ${p}: poppies, blue dicks and goldfields`]));
    if (a === 'area-oak-hollow' && ['grass', 'fire-road', 'chaparral'].includes(t) && [6, 7, 8, 9, 10].includes(m)) out.push(r.pick([`golden hills, and ${p} was hot by 11`, `no shade on ${p}; hot well before noon`, `dry golden grass all along ${p}`]));
    if (a === 'area-larkspur-wilderness' && s.high_point_ft < 8000 && t !== 'talus' && [10, 11].includes(m)) out.push(r.pick([`frost on the grass at ${p}`, `cold start with frost along ${p}`]));
  }
  return out.length ? r.pick(out) : null;
}
function animalClause(r, ctx) {
  const m = month(ctx.date), seen = ANIMALS[ctx.area].filter(([, ms]) => !ms || ms.includes(m))
    .flatMap(([name, , terrains]) => ctx.route.filter(id => !terrains || terrains.includes(ctx.terrain[id])).map(id => [name, id]));
  const [what, id] = r.pick(seen), where = ctx.place(id);
  return r.pick([`saw ${what} near ${where}`, `${what} on ${where}`, `spotted ${what} on the way back along ${where}`, `${what} just off ${where}`]);
}

// What was hiked, in the author's style.
function opening(r, ctx) {
  const {trail, dest, outing, persona: P} = ctx, comp = ctx.companion ?? '', dir = () => r.pick(['clockwise', 'counterclockwise']), bare = dest.replace(/^the /, '');
  if (ctx.overnight && outing === 'full') {
    const n = ctx.nights === 1 ? 'one night' : words(ctx.nights) + ' nights';
    return r.pick([`${n} at ${ctx.overnight} ${comp}`, `back from ${n} at ${ctx.overnight}`, `${n} out at ${ctx.overnight} ${comp}`]);
  }
  if (outing === 'turnback') return r.pick([`turned around at ${dest}: ${ctx.turnReason}`, `made it to ${dest}, then turned back; ${ctx.turnReason}`]);
  if (outing === 'partial') return P.style === 'terse' ? r.pick([`${bare} and back`, `part of ${trailRef(trail)}, to ${bare}`])
    : r.pick([`only went as far as ${dest} on ${trailRef(trail)}`, `short version: ${dest} and back ${comp}`, `${dest} and back on ${trailRef(trail)}`,
      `walked the first part of ${trailRef(trail)}, to ${dest}`]);
  if (P.style === 'terse') return trail.kind === 'loop' ? r.pick([`${trail.name}, ${dir()}`, `${trail.name}`, `went ${dir()} on ${trailRef(trail)}`])
    : r.pick([`${bare}, out and back`, `${bare} and back`, `${bare}`, `quick trip to ${dest}`, `${trail.name} to ${bare}`, `${bare} via ${trailRef(trail)}`]);
  if (P.style === 'runner') return trail.kind === 'loop' ? r.pick([`ran ${trailRef(trail)} ${dir()}`, `${trail.name} as a run, ${dir()}`]) : r.pick([`ran out to ${dest} and back`, `trail run to ${dest}`]);
  if (trail.kind === 'loop') return r.pick([`${trailRef(trail)}, ${dir()}`, `did ${trailRef(trail)} ${dir()} ${comp}`, `${trail.name} ${comp}, by way of ${dest}`, `full loop on ${trailRef(trail)}`]);
  if (trail.kind === 'point_to_point') return r.pick([`${trailRef(trail)} end to end, with a car at ${ctx.endTrailhead}`, `point to point on ${trailRef(trail)} ${comp}`]);
  return r.pick([`out and back to ${dest}`, `${dest} and back ${comp}`, `hiked to ${dest} ${comp}`, `up to ${dest}`, `round trip to ${dest} on ${trailRef(trail)}`, `day hike to ${dest} ${comp}`]);
}
// A closure that cut the hike short.
const closureClause = (r, p) => r.pick([`${p} is closed beyond here, so we turned around`, `turned back at the closure on ${p}`, `the closure sign on ${p} sent us back`,
  `${p} is closed, so that was as far as we went`, `couldn't go past the start of ${p}; it's closed`]);

// The conditions along the route, most important first; each kind once (water once per source).
function findings(r, ctx) {
  const out = [], told = new Set(), first = k => !told.has(k) && told.add(k), m = month(ctx.date);
  for (const id of ctx.route) {
    const c = ctx.conds.get(id), p = ctx.place(id);
    if (c.snow && first('snow' + id)) out.push({kind: 'snow', id, text: snowClause(r, c.snow, p, ctx.persona, m)});
    if (c.ice && first('ice')) out.push({kind: 'ice', id, text: iceClause(r, p)});
    if (c.blowdown && first('blowdown')) out.push({kind: 'blowdown', id, text: blowdownClause(r, c.blowdown, p, ctx.area)});
    if (c.mud && first('mud')) out.push({kind: 'mud', id, text: mudClause(r, c.mud, p, ctx.area)});
    for (const w of c.mentioned) if (first('water' + w.name)) out.push({kind: 'water', id, text: waterClause(r, w, id, m)});
    if (c.bugs && first('bugs')) out.push({kind: 'bugs', id, text: bugClause(r, c.bugs, p, m)});
    if (c.crowded && first('crowd')) out.push({kind: 'crowd', id, text: crowdClause(r, ctx, p)});
  }
  const order = {snow: 0, ice: 1, blowdown: 2, mud: 3, water: 4, bugs: 5, crowd: 6};
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

// The report text for one hike. ctx.extra asks for more clauses (used when a short text would repeat another).
function compose(r, ctx) {
  const P = ctx.persona, style = P.style, F = findings(r, ctx), clauses = [], extra = ctx.extra ?? 0, dest = ctx.dest;
  // Clauses about conditions may be paired into one sentence; openings and details stand alone.
  const add = (s, pair = false) => {if (s) clauses.push({text: tidy(s), pair});};
  const attach = (s, sep = r.chance(0.6) ? ', ' : '; ') => {if (!s) return; const c = clauses[clauses.length - 1]; if (c) c.text += sep + tidy(s); else add(s);};
  const hazard = ctx.route.some(id => {const c = ctx.conds.get(id); return c.snow || c.ice || c.mud || c.blowdown;});
  // A place for the clear-trail clause, away from the places already named when possible.
  const quiet = () => {const named = new Set(F.map(f => f.id)), free = ctx.route.filter(id => !named.has(id)); return r.pick(free.length ? free : ctx.route);};
  if (ctx.dayRef && ctx.outing === 'full' && !ctx.overnight && style !== 'terse') add(whenClause(r, ctx) + (ctx.companion ? ' ' + ctx.companion : ''));
  else {add(opening(r, ctx)); if (ctx.dayRef) attach(whenClause(r, ctx, true), ', ');}
  if (ctx.holiday && !F.some(f => f.kind === 'crowd')) attach(holidayClause(r, ctx));
  if (ctx.counter) attach(counterClause(r, ctx));
  if (r.chance({numbers: 0.8, runner: 0.6, sections: 0.45, terse: 0.2, chatty: 0.5, family: 0.35, dog: 0.3, photo: 0.55}[style]) && ctx.dayRef !== 'weeks') attach(startClause(r, ctx));
  if (ctx.closedAt) add(closureClause(r, ctx.closedAt));
  // Terse and short writers: the opening and the most important condition or two.
  if (style === 'terse' || P.short) {
    for (const f of F.slice(0, r.int(F.length ? 1 : 0, Math.min(2, F.length)) + extra)) add(f.text);
    if (!hazard && (r.chance(0.4) || extra)) add(clearClause(r, ctx, quiet()));
    if (extra > 1) add(animalClause(r, ctx));
    return clauses.map(c => sentence(c.text)).join(' ');
  }
  if (style === 'sections') {
    // Section by section: a short word for a clear section, the conditions for the others, in route order.
    const shown = ctx.route.slice(0, 5), labels = r.shuffle(['clear', 'dry', 'fine', 'good tread', 'no issues', 'easy', 'dry and fast', 'nothing to note', 'brushed and clear']);
    for (const id of shown) {
      const here = F.filter(f => f.id === id);
      if (here.length) for (const f of here) add(f.text);
      else add(`${ctx.place(id)}: ${labels.pop()}`);
    }
    for (const f of F.filter(f => !shown.includes(f.id)).slice(0, 2)) add(f.text);
  } else {
    for (const f of F.slice(0, (style === 'chatty' ? 5 : 3) + extra)) add(f.text, true);
    if (!hazard) add(clearClause(r, ctx, quiet()), true);
  }
  // Details by style.
  const hours = Math.max(1, Math.round(ctx.hours * 2) / 2), middle = ctx.place(ctx.route[Math.floor(ctx.route.length / 2)]);
  if (style === 'numbers') add(r.pick([`${trailRef(ctx.trail)}: ${round1(ctx.miles)} mi and ${ctx.gain.toLocaleString('en-US')} ft of climbing`,
    `${round1(ctx.miles)} miles to ${dest} and back, about ${hours} hours with stops`, `${hours} hours car to car for ${round1(ctx.miles)} miles on ${trailRef(ctx.trail)}`]));
  if (style === 'runner') add(r.pick([`${Math.round(ctx.hours * 0.55 * 60)} minutes moving on ${trailRef(ctx.trail)}`, ...(hazard ? [`slow going to ${dest}`] : [`fast and runnable all the way to ${dest}`]),
    `walked the steep part of ${middle}`, `legs were done by ${dest}`]));
  if (ctx.kids.length) add(r.pick([`${list(ctx.kids)} made it to ${dest} without complaint`, `snack stop at ${dest} for ${list(ctx.kids)}`,
    `${list(ctx.kids)} set the pace on ${ctx.place(ctx.route[0])}`, `${list(ctx.kids)} wanted to turn around at ${ctx.junction(ctx.segs.get(ctx.route[0]).to_junction_id)}, but kept going`]));
  if (ctx.dogOut) add(r.pick([`${P.dog} loved ${ctx.place(r.pick(ctx.route))}`, `${P.dog} found every puddle on ${ctx.place(ctx.route[0])}`,
    `kept ${P.dog} leashed near ${dest}`, `${P.dog} was tired by ${dest}`, `${P.dog} met a lot of friends on ${ctx.place(ctx.route[0])}`]));
  if (ctx.dogLeftHome) add(r.pick([`no dogs at ${dest}, so ${P.dog} stayed home`, `${P.dog} stayed home; dogs aren't allowed at ${dest}`]));
  if (style === 'photo') add(r.pick([`good light at ${dest} in the ${ctx.start < 11 * 60 ? 'morning' : 'afternoon'}`, `took too many pictures at ${dest}`,
    ...(ctx.route.some(id => ctx.conds.get(id).water.some(x => x.state !== 'dry')) ? [`reflections on the water near ${dest}`] : []), `clouds made for good photos at ${dest}`, `the view from ${dest} was worth carrying the camera`]));
  const color = colorClause(r, ctx);
  if (color && (style === 'photo' || style === 'chatty' || r.chance(0.45))) add(color);
  if (style === 'chatty' || r.chance(0.3) || extra) add(animalClause(r, ctx));
  if (style === 'chatty') add(r.pick([`lunch at ${dest}`, `long break at ${dest} before heading back`, `we sat at ${dest} for an hour`, `${dest} was worth every step`,
    `would happily do ${trailRef(ctx.trail)} again`, `next time we'll start earlier for ${dest}`]));
  // Pair some condition clauses into one sentence so sentence shapes vary.
  const out = [];
  for (let i = 0; i < clauses.length; i++) {
    const a = clauses[i], b = clauses[i + 1];
    if (a.pair && b?.pair && r.chance(0.3) && a.text.length + b.text.length < 140) {out.push(sentence(a.text + ', and ' + b.text)); i++;}
    else out.push(sentence(a.text));
  }
  return out.join(' ');
}

module.exports = {compose, persona, HOUSEHOLD};
