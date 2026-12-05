'use strict';
// The evaluation catalog for dev/build-dataset.cjs: the fixture's 15 channels and 25 more (40 channels whose first topic
// is one of 9), each with an upload habit (a usual weekday and time of day), durations, content levels and a share of
// premieres. Every generated video is an entry written by hand in dev/dataset/videos/ (title, description, chapters,
// transcript lines and comments); this file only lays the entries out in time around the fixture's own videos, which are
// kept verbatim.
const U = require('./util.cjs');
const {ENTRIES} = require('./videos/index.cjs');

const ch = (channel_id, name, handle, topics, description) => ({channel_id, name, handle, topics, description});
// New channels (records); every name is invented.
const NEW_CHANNELS = [
  ch('ch-spoon-bench', 'Axe and Spoon', '@axeandspoon', ['woodworking', 'carving'], 'Green woodworking with an axe and two knives: spoons, bowls and the occasional stool.'),
  ch('ch-quarter-sawn', 'Quarter Sawn Quinn', '@quartersawnquinn', ['woodworking', 'furniture'], 'Furniture builds in a two-car garage, filmed on Sundays and posted when each part is done.'),
  ch('ch-lathe-linden', 'Lathe & Linden', '@lathelinden', ['woodworking', 'turning'], 'Bowls, boxes and spindles from local trees.'),
  ch('ch-offcut-office', 'Offcut Office', '@offcutoffice', ['woodworking', 'small-projects'], 'Small projects from the scrap bin, most of them under an hour.'),
  ch('ch-rasp-ruler', 'Rasp and Ruler', '@raspandruler', ['woodworking', 'hand-tools'], 'Layout, hand tools and the reasons behind each step.'),
  ch('ch-clamp-rack', 'Clamp Rack Reviews', '@clamprackreviews', ['tools', 'reviews'], 'Long-term reviews of shop tools I paid for myself.'),
  ch('ch-bargain-bench', 'Bargain Bin Workshop', '@bargainbinworkshop', ['tools', 'woodworking'], 'Fixing up cheap and secondhand tools until they work like expensive ones.'),
  ch('ch-pocket-raccoon', 'Pocket Raccoon Plays', '@pocketraccoon', ['gaming', 'lets-play'], 'Cozy games, long playthroughs and a raccoon mascot nobody asked for.'),
  ch('ch-lagspire', 'Lagspire', '@lagspire', ['gaming', 'strategy'], 'Strategy games explained slowly, with too many charts.'),
  ch('ch-turnip-arcade', 'Turnip Arcade', '@turnip.arcade', ['gaming', 'retro'], 'Old games, new opinions.'),
  ch('ch-cobble-carto', 'Cobblestone Cartography', '@cobblecarto', ['gaming', 'building'], 'Building towns, bridges and maps in block games, one tutorial at a time.'),
  ch('ch-respawn-rooster', 'Respawn Rooster', '@respawnrooster', ['gaming', 'comedy'], 'Shouting at video games with friends.'),
  ch('ch-sock-drawer', 'Sock Drawer Comedy', '@sockdrawercomedy', ['pranks', 'comedy'], 'Sketches and small pranks from three roommates and a cat.'),
  ch('ch-muffin-tin', 'Muffin Tin Theatre', '@muffintintheatre', ['pranks', 'comedy', 'kids'], 'Silly sketches for kids and the grown-ups watching with them.'),
  ch('ch-pondwater', 'Pondwater Lab', '@pondwaterlab', ['science', 'nature'], 'Nature science from a backyard pond and a lot of jars.'),
  ch('ch-orbit-kettle', 'Orrery Kettle', '@orrerykettle', ['science', 'space'], 'Space questions answered with a whiteboard and a kettle.'),
  ch('ch-kitchen-atom', 'Kitchen Atom', '@kitchenatom', ['science', 'cooking'], 'The chemistry and physics hiding in a home kitchen.'),
  ch('ch-mossy-scope', 'Mossy Microscope', '@mossymicroscope', ['science', 'kids'], 'Tiny things, enlarged, explained for curious kids.'),
  ch('ch-lantern-ledger', 'Lantern Ledger', '@lanternledger', ['history'], 'Everyday life in past centuries: trades, towns and the things people used.'),
  ch('ch-old-road', 'Old Road Almanac', '@oldroadalmanac', ['history', 'geography'], 'Roads, bridges and the routes people traveled before cars.'),
  ch('ch-granary', 'Granary Tales', '@granarytales', ['history', 'kids'], 'History stories for kids, told with puppets and maps.'),
  ch('ch-abacus-alley', 'Abacus Alley', '@abacusalley', ['math', 'kids'], 'Math puzzles for kids, with beads, paper and patience.'),
  ch('ch-tideline', 'Tideline Maps', '@tidelinemaps', ['geography', 'oceans'], 'Coasts, tides and the maps that explain them.'),
  ch('ch-ridge-river', 'Scree & Sedge', '@screeandsedge', ['geography', 'nature'], 'How landscapes form, filmed on long walks.'),
  ch('ch-paper-comet', 'Paper Comet Crafts', '@papercometcrafts', ['slime', 'crafts', 'kids'], 'Slime, paper crafts and rainy-day projects for kids.'),
];

// Upload habits. budget is unused (the channel's entries in dev/dataset/videos/ set its number of uploads). weekday: the
// usual upload day (null for any); slot: the usual local time in minutes; jitter: minutes either side, never less than
// 60. dur: seconds. levels: [level, weight]. Share of premieres; deleted: how many generated videos the channel later
// deletes.
const P = (prefix, family, start, budget, weekday, slot, jitter, dur, levels, shares = {}) => ({prefix, family, start, budget, weekday, slot, jitter, dur, levels,
  premiere: shares.premiere ?? 0, chapters: shares.chapters ?? 0.6, transcript: shares.transcript ?? 0, deleted: shares.deleted ?? 0, games: shares.games ?? null,
  weekly: shares.weekly ?? false,
  hiatus: shares.hiatus ?? null});
const ALL = [['all', 1]], KID = [['all', 4], ['9+', 1]], GAME = [['9+', 3], ['all', 2], ['13+', 1]];
const H = h => h * 60;
const PARAMS = {
  'ch-hollow-bench': P('hb', 'handtools', '2025-01-03', 28, 5, H(18), 0, [600, 2100], ALL, {premiere: 0.05, chapters: 0.97, transcript: 0.04}),
  'ch-shavings-hour': P('sh', 'furniture', '2025-01-11', 24, 6, H(8), 0, [1200, 3300], ALL, {premiere: 0.08, chapters: 0.97, hiatus: ['2025-12-06', '2026-01-25']}),
  'ch-tool-drawer': P('td', 'tools', '2025-01-04', 50, 6, H(7), 0, [480, 780], ALL, {chapters: 0.97, transcript: 0.12, deleted: 1, weekly: true}),
  'ch-mitre-moss': P('mm', 'finishing', '2025-01-09', 20, 4, H(12), 0, [720, 1500], ALL, {chapters: 0.93}),
  'ch-grumblecart': P('gc', 'gaming', '2026-04-02', 26, null, H(15), 0, [600, 1500], GAME, {chapters: 0.43}),
  'ch-yetiframe': P('yf', 'gaming', '2025-11-04', 24, null, H(16), 0, [360, 660], [['all', 3], ['9+', 1]], {chapters: 0.53}),
  'ch-wobblejaw': P('wj', 'pranks', '2026-03-06', 24, 5, H(17), 0, [480, 780], [['13+', 1]], {chapters: 0.33}),
  'ch-pixel-pantry': P('pp', 'gaming', '2025-02-10', 14, null, H(11), 70, [720, 1320], ALL, {chapters: 0.83}),
  'ch-starcrumb': P('sc', 'science', '2025-06-06', 34, 5, H(9), 0, [260, 440], ALL, {chapters: 0.93, transcript: 0.25}),
  'ch-starclips': P('starclips', 'clips', '2026-04-10', 12, null, H(10), 60, [180, 400], ALL, {chapters: 0, transcript: 0.4}),
  'ch-fizzwick': P('fw', 'experiments', '2025-01-17', 18, 5, H(14), 30, [300, 480], KID, {chapters: 0.83, transcript: 0.15}),
  'ch-mapleward': P('mw', 'history', '2025-01-10', 34, 5, H(12), 0, [840, 1680], [['13+', 5], ['9+', 1]], {chapters: 0.97}),
  'ch-numberwhirl': P('nw', 'math', '2025-01-15', 16, 3, H(15), 55, [260, 420], ALL, {chapters: 0.73, transcript: 0.3}),
  'ch-bramble-atlas': P('ba', 'geography', '2025-01-08', 28, 3, H(13), 60, [480, 780], ALL, {chapters: 0.83, transcript: 0.2}),
  'ch-gloopwell': P('gw', 'slime', '2025-01-12', 22, null, H(16), 45, [360, 600], ALL, {chapters: 0.53, deleted: 1}),
  'ch-spoon-bench': P('spb', 'carving', '2025-02-02', 14, 0, H(10), 90, [720, 1500], ALL, {chapters: 0.97}),
  'ch-quarter-sawn': P('qsq', 'furniture', '2025-03-02', 32, 0, H(10), 0, [1200, 2400], ALL, {chapters: 0.97, premiere: 0.1}),
  'ch-lathe-linden': P('ll', 'turning', '2025-01-20', 22, null, H(19), 90, [600, 1200], ALL, {chapters: 0.83}),
  'ch-offcut-office': P('oo', 'smallprojects', '2025-05-07', 24, 3, H(19), 0, [420, 840], ALL, {chapters: 0.73}),
  'ch-rasp-ruler': P('rr', 'handtools', '2025-01-26', 12, null, H(20), 60, [720, 1500], ALL, {chapters: 0.97}),
  'ch-clamp-rack': P('crr', 'tools', '2025-04-11', 16, 5, H(16), 30, [540, 900], ALL, {chapters: 0.93, transcript: 0.2, deleted: 1}),
  'ch-bargain-bench': P('bbb', 'tools', '2025-02-15', 20, null, H(13), 120, [600, 1080], ALL, {chapters: 0.73, transcript: 0.15}),
  'ch-pocket-raccoon': P('prp', 'gaming', '2025-03-01', 10, null, H(18), 120, [1200, 2700], GAME, {chapters: 0.63}),
  'ch-lagspire': P('lag', 'gaming', '2025-01-18', 8, 6, H(14), 60, [900, 1800], [['13+', 2], ['9+', 1]], {chapters: 0.93}),
  'ch-turnip-arcade': P('tua', 'gaming', '2025-06-14', 8, null, H(17), 90, [480, 960], GAME, {chapters: 0.63, deleted: 1}),
  'ch-cobble-carto': P('cbc', 'gaming', '2025-04-05', 10, 6, H(11), 0, [720, 1200], [['all', 3], ['9+', 1]], {chapters: 0.97}),
  'ch-respawn-rooster': P('rro', 'gaming', '2026-02-06', 6, null, H(20), 90, [900, 1500], [['13+', 1]], {chapters: 0.33}),
  'ch-sock-drawer': P('sdc', 'pranks', '2025-10-10', 8, null, H(18), 120, [300, 600], [['13+', 2], ['9+', 1]], {chapters: 0}),
  'ch-muffin-tin': P('mtt', 'pranks', '2025-09-06', 6, 6, H(9), 30, [240, 480], ALL, {chapters: 0}),
  'ch-pondwater': P('pwl', 'science', '2025-03-15', 16, 6, H(10), 60, [260, 460], ALL, {chapters: 0.83, transcript: 0.3}),
  'ch-orbit-kettle': P('ok', 'space', '2025-02-20', 16, 4, H(16), 0, [220, 380], ALL, {chapters: 0.73, transcript: 0.35}),
  'ch-kitchen-atom': P('ka', 'kitchen', '2025-04-01', 16, 2, H(12), 45, [240, 420], ALL, {chapters: 0.73, transcript: 0.35}),
  'ch-mossy-scope': P('ms', 'science', '2025-10-04', 8, 6, H(9), 30, [200, 360], ALL, {chapters: 0.63, transcript: 0.4}),
  'ch-lantern-ledger': P('lld', 'history', '2025-01-12', 20, 0, H(14), 60, [900, 1500], [['9+', 3], ['all', 2]], {chapters: 0.97}),
  'ch-old-road': P('ora', 'history', '2025-05-18', 16, 0, H(9), 0, [1080, 1800], [['all', 2], ['9+', 1]], {chapters: 0.97}),
  'ch-granary': P('grt', 'history', '2025-09-10', 8, 3, H(15), 30, [240, 420], KID, {chapters: 0.63, transcript: 0.3}),
  'ch-abacus-alley': P('aba', 'math', '2025-06-04', 8, 3, H(16), 30, [220, 380], ALL, {chapters: 0.53, transcript: 0.4}),
  'ch-tideline': P('tdm', 'geography', '2025-03-08', 10, 6, H(8), 0, [540, 900], ALL, {chapters: 0.93, transcript: 0.2}),
  'ch-ridge-river': P('rnr', 'geography', '2025-05-25', 14, 0, H(17), 60, [720, 1200], ALL, {chapters: 0.93}),
  'ch-paper-comet': P('pcc', 'slime', '2026-01-07', 6, 3, H(15), 45, [300, 540], ALL, {chapters: 0.43}),
};

const END = '2026-12-31';
// Upload days for one channel: n of them between its start and the end of the window, at an even cadence with the
// channel's habits. Most fall on its usual weekday; some come a day or two late or early, a few planned slots are
// skipped, and none falls within two days of the fixture's own videos, of another upload or in a hiatus.
function slots(r, p, n, fixtureDays) {
  if (p.weekly) return weeklySlots(r, p, n, fixtureDays);
  const span = U.between(p.start, END), taken = [...fixtureDays];
  for (let factor = 1.15; factor < 4; factor += 0.15) {
    const step = span / ((n + fixtureDays.length) * factor), out = [];
    for (let t = U.dms(p.start) + r.next() * step * 0.5 * U.DAY; t <= U.dms(END); t += step * (0.75 + 0.5 * r.next()) * U.DAY) out.push(U.ymd(t));
    const kept = [];
    for (const d of out) {
      if (p.hiatus && d >= p.hiatus[0] && d <= p.hiatus[1]) continue;
      let day = d;
      if (p.weekday !== null && r.next() < 0.85) while (U.weekday(day) !== p.weekday) day = U.addDays(day, 1);
      if (r.next() < 0.1) day = U.addDays(day, r.pick([-2, -1, 1, 1, 2]));
      if (day < p.start || day > END || [...taken, ...kept].some(x => Math.abs(U.between(x, day)) < 2)) continue;
      kept.push(day);
    }
    if (kept.length < n) continue;
    // Skipped slots: drop the extra planned uploads at random.
    while (kept.length > n) kept.splice(r.int(0, kept.length - 1), 1);
    return kept.sort();
  }
  throw Error('Not enough upload days for ' + p.prefix);
}

// A weekly channel (Tool Drawer Weekly): one upload in most weeks on its usual weekday, about one in seven a day early
// or late, weeks holding a fixture video left to it, and the weeks left over skipped at random.
function weeklySlots(r, p, n, fixtureDays) {
  let first = p.start;
  while (U.weekday(first) !== p.weekday) first = U.addDays(first, 1);
  const out = [];
  for (let d = first; d <= END; d = U.addDays(d, 7)) {
    if (fixtureDays.some(x => Math.abs(U.between(x, d)) < 4)) continue;
    out.push(r.next() < 0.14 ? U.addDays(d, r.pick([-1, 1, 1])) : d);
  }
  if (out.length < n) throw Error('Not enough weeks for ' + p.prefix);
  while (out.length > n) out.splice(r.int(0, out.length - 1), 1);
  return out.filter(d => d <= END).sort();
}

// The catalog: fixture channels and videos verbatim, plus each channel's entries laid out on its upload days. An entry
// pinned to a date (its text names a season, holiday or date) takes the upload day nearest that date, moved to the date
// itself; the others keep their written order.
function buildCatalog(fixture, reserved) {
  const channels = [...fixture.channels, ...NEW_CHANNELS], videos = [...fixture.videos];
  const usedIds = new Set([...fixture.videos.map(v => v.video_id), ...reserved]);
  for (const c of channels) {
    const p = PARAMS[c.channel_id], entries = ENTRIES[c.channel_id] ?? [], r = U.keyed('uploads', c.channel_id);
    const fx = fixture.videos.filter(v => v.channel_id === c.channel_id), fixtureDays = fx.map(v => U.dateOf(v.published_at));
    if (!entries.length) continue;
    const days = slots(r, p, entries.length, fixtureDays), placed = new Array(days.length).fill(null);
    for (const e of entries.filter(x => x.pin)) {
      let k = -1;
      days.forEach((d, i) => {if (!placed[i] && (k < 0 || Math.abs(U.between(d, e.pin)) < Math.abs(U.between(days[k], e.pin)))) k = i;});
      days[k] = e.pin; placed[k] = e;
    }
    const free = entries.filter(x => !x.pin);
    for (let i = 0, j = 0; i < days.length; i++) if (!placed[i]) placed[i] = free[j++];
    const order = days.map((d, i) => [d, placed[i]]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    // Generated videos of the fixture's channels number from 7001 in date order, so they never meet the fixture's numbers;
    // new channels number from 0001.
    let n = fx.length ? 7001 : 1;
    const nextId = () => {let id; do id = 'vid-' + p.prefix + '-' + String(n++).padStart(4, '0'); while (usedIds.has(id)); usedIds.add(id); return id;};
    for (const [day, e] of order) {
      // The minute and second of each upload come from a draw of their own (hashed by channel and day), so no stream's
      // patterns show up as a cluster of equal times.
      const rt = U.keyed('upload time', c.channel_id, day), minute = Math.max(H(6), Math.min(H(23), p.slot + rt.int(-Math.max(60, p.jitter), Math.max(60, p.jitter))));
      const at = U.msAt(day, minute, rt.int(0, 59)), premiere = r.next() < p.premiere;
      const duration = e.dur ?? r.int(p.dur[0], p.dur[1]);
      const announced = premiere ? at - (r.int(2, 6) * U.DAY + r.int(1, 9) * 3600000 + r.int(0, 3599) * 1000) : at;
      videos.push({video_id: nextId(), channel_id: c.channel_id, title: e.t, description: e.d, duration_s: duration, topics: c.topics.slice(0, 2),
        content_level: e.lv ?? r.weighted(p.levels), kind: premiere ? 'premiere' : 'upload', published_at: U.iso(announced), premiere_at: premiere ? U.iso(at) : null,
        deleted_at: null, chapters: [], transcript: null, family: p.family, entry: e});
    }
  }
  // An entry that follows another video (after) or comes before one (before) must land in that order.
  const release = new Map(videos.map(v => [v.title, Date.parse(v.premiere_at ?? v.published_at)])), wrong = [];
  for (const v of videos.filter(x => x.entry)) {
    for (const t of [v.entry.after ?? []].flat()) if (!release.has(t) || release.get(t) >= release.get(v.title)) wrong.push(`${v.title} is not after ${t}`);
    for (const t of [v.entry.before ?? []].flat()) if (!release.has(t) || release.get(t) <= release.get(v.title)) wrong.push(`${v.title} is not before ${t}`);
  }
  if (wrong.length) throw Error('Entries out of order: ' + wrong.join('; '));
  return {channels, videos};
}

// Chapters for a generated video from its entry's labels: the first at 0:00, the rest spread over the duration.
function chaptersFor(r, video) {
  const labels = video.entry?.ch ?? [];
  if (labels.length < 2) return [];
  const starts = [0];
  for (let i = 1; i < labels.length; i++) starts.push(Math.max(starts[i - 1] + 20, Math.round(video.duration_s * (i / labels.length) * (0.85 + 0.3 * r.next()))));
  return labels.map((title, i) => ({start_s: starts[i], title})).filter(x => x.start_s < video.duration_s - 10);
}

module.exports = {NEW_CHANNELS, PARAMS, buildCatalog, chaptersFor};
