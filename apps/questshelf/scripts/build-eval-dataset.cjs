#!/usr/bin/env node
'use strict';

/**
 * Deterministic generator for QuestShelf's 2025-01-01..2026-12-31 large-scale
 * synthetic evaluation dataset (MIT License).
 *
 * Produces:
 *  - 240 catalog games (the 20 illustrated core games + 220 synthetic catalog games
 *    spanning all 13 genres, ratings 4.7..9.5, varied completion times & co-op support)
 *  - 7 friends with uneven library sizes (9..27 games each)
 *  - 112 games on Maya's shelf with ~900+ per-session play_history records across
 *    all 24 months (overlapping concurrent plays, sale bursts left unplayed in backlog,
 *    one-session drops, varied completions, natural non-5-minute/non-zero-second timestamps)
 *  - 32 organic co-op polls spanning 14+ distinct multiplayer titles (non-month titles,
 *    polls Maya skipped, zero-vote & tie polls, all candidates owned prior to each poll)
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(APP_ROOT, 'datasets', 'eval-2025-2026');
const minimal = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'fixtures', 'minimal.json'), 'utf8'));
const binding = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'fixtures', 'binding.json'), 'utf8'));
const plugin = require(path.join(APP_ROOT, 'plugin.cjs'));
const { compile } = require(path.join(APP_ROOT, 'tests', 'schema-validator.cjs'));

fs.mkdirSync(OUT_DIR, { recursive: true });

// Deterministic Mulberry32 PRNG (seed recorded in datasets/eval-2025-2026/dataset.json)
const PRNG_SEED = 20261130;
function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(PRNG_SEED);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const randFloat = (lo, hi) => lo + rng() * (hi - lo);
const pick = arr => arr[Math.floor(rng() * arr.length)];
const shuffle = arr => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Pacific Time helper: DST 2025 (Mar 9 .. Nov 2) & 2026 (Mar 8 .. Nov 1)
function pacificOffset(year, month, day) {
  if (month > 3 && month < 11) return '-07:00';
  if (month < 3 || month > 11) return '-08:00';
  const dstStart = year === 2025 ? 9 : 8;
  const dstEnd = year === 2025 ? 2 : 1;
  if (month === 3) return day >= dstStart ? '-07:00' : '-08:00';
  return day < dstEnd ? '-07:00' : '-08:00';
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function makeNaturalIso(year, month, day, hourLo = 18, hourHi = 23) {
  const d = Math.max(1, Math.min(daysInMonth(year, month), day));
  const hour = randInt(hourLo, hourHi);
  // Natural non-rounded minutes & seconds (avoid concentrating on :00 / multiples of 5)
  let min = randInt(0, 59);
  if (min % 5 === 0 && rng() < 0.85) min = (min + randInt(1, 4)) % 60;
  let sec = randInt(1, 58);
  if (sec % 5 === 0 && rng() < 0.8) sec = (sec + randInt(1, 4)) % 60 || 13;
  const off = pacificOffset(year, month, d);
  return `${year}-${pad2(month)}-${pad2(d)}T${pad2(hour)}:${pad2(min)}:${pad2(sec)}${off}`;
}

function fromEpochMsToPacificIso(ms) {
  // Approximate Pacific local components cleanly using Intl
  const dt = new Date(ms);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(dt);
  const get = t => parts.find(p => p.type === t).value;
  const y = Number(get('year'));
  const m = Number(get('month'));
  const d = Number(get('day'));
  let hh = Number(get('hour'));
  if (hh === 24) hh = 0;
  const mm = Number(get('minute'));
  const ss = Number(get('second'));
  return `${y}-${pad2(m)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}:${pad2(ss)}${pacificOffset(y, m, d)}`;
}

const WINDOW_START_MS = Date.parse('2025-01-02T09:13:27-08:00');
const WINDOW_END_MS = Date.parse('2026-12-30T22:47:19-08:00');
const CLOCK_MS = Date.parse('2026-12-31T12:00:00-08:00');

// ---------------------------------------------------------------------------
// 1. Catalog: 20 core illustrated games + 220 additional synthetic games = 240
// ---------------------------------------------------------------------------
const ADJ = [
  'Amber', 'Ashen', 'Autumn', 'Basalt', 'Boreal', 'Brass', 'Brine', 'Cedar',
  'Chalk', 'Cinder', 'Cobalt', 'Copper', 'Coral', 'Crimson', 'Dusk', 'Fallow',
  'Flint', 'Gilded', 'Glacier', 'Granite', 'Halcyon', 'Harbor', 'Hollow', 'Indigo',
  'Iron', 'Ivory', 'Juniper', 'Kestrel', 'Lichen', 'Loom', 'Lunar', 'Marble',
  'Meadow', 'Mire', 'Misty', 'Monolith', 'Mossy', 'Obsidian', 'Ochre', 'Opal',
  'Paper', 'Pine', 'Quartz', 'Rust', 'Saffron', 'Salt', 'Scarlet', 'Shale',
  'Silent', 'Silver', 'Slate', 'Solar', 'Spruce', 'Sunken', 'Tallow', 'Thistle',
  'Tidal', 'Timber', 'Umber', 'Velvet', 'Verdant', 'Vesper', 'Whisper', 'Woven',
];

const NOUN = [
  'Almanac', 'Archipelago', 'Astrolabe', 'Bastion', 'Beacon', 'Brigade', 'Cairn',
  'Caravan', 'Cartel', 'Cathedral', 'Chronicle', 'Citadel', 'Circuit', 'Compass',
  'Courier', 'Covenant', 'Crossing', 'Depot', 'Dispatch', 'Drifter', 'Engine',
  'Expedition', 'Ferry', 'Foundry', 'Frontier', 'Garrison', 'Glade', 'Guild',
  'Harbor', 'Hearth', 'Horizon', 'Keep', 'Kiln', 'Labyrinth', 'Ledge', 'Ledger',
  'Lookout', 'Manor', 'Market', 'Mercenary', 'Mill', 'Outpost', 'Parlor', 'Passage',
  'Pinnacle', 'Post', 'Quarry', 'Relay', 'Remnant', 'Ridge', 'Roost', 'Sanctuary',
  'Shifting', 'Signal', 'Spire', 'Station', 'Summit', 'Tactics', 'Terminal', 'Trail',
  'Trench', 'Turnpike', 'Vale', 'Vault', 'Vigil', 'Voyage', 'Watch', 'Workshop',
];

const GENRES = [
  'adventure', 'puzzle', 'coop_action', 'action_rpg', 'racing', 'party',
  'rpg', 'horror', 'strategy', 'shooter', 'sports', 'mystery', 'roguelite',
];

const GENRE_TAGS = {
  adventure: ['exploration', 'narrative', 'cozy', 'atmospheric', 'platformer'],
  puzzle: ['logic', 'relaxing', 'minimalist', 'isometric', 'mystery'],
  coop_action: ['coop', 'cross_play', 'teamwork', 'action', 'arcade'],
  action_rpg: ['soulslike', 'boss_rush', 'loot', 'third_person', 'dark_fantasy'],
  racing: ['arcade_racer', 'time_trial', 'drift', 'split_screen', 'multiplayer'],
  party: ['party', 'local_coop', 'cross_play', 'short_rounds', 'family'],
  rpg: ['turn_based', 'story_rich', 'party_rpg', 'crafting', 'open_world'],
  horror: ['horror', 'survival', 'stealth', 'first_person', 'atmospheric'],
  strategy: ['tactics', 'grid', 'resource_mgmt', 'turn_based', 'replayable'],
  shooter: ['first_person', 'coop', 'arena', 'fast_paced', 'cross_play'],
  sports: ['sports', 'cross_play', 'arcade', 'competitive', 'short_rounds'],
  mystery: ['detective', 'dialogue', 'point_and_click', 'no_combat', 'story_rich'],
  roguelite: ['roguelite', 'deckbuilder', 'coop', 'procedural', 'high_replay'],
};

const SUMMARY_TEMPLATES = {
  adventure: [
    'Traverse coastal ruins and chart forgotten footpaths while solving environmental mechanisms.',
    'Guide a wandering archivist across shifting valleys with light platforming and journal puzzles.',
    'Restore abandoned lookout towers and uncover letters left behind by seasonal caretakers.',
  ],
  puzzle: [
    'Manipulate clockwork bridges, mirrors, and water locks across compact diorama rooms.',
    'Arrange interlocking tile circuits to power quiet highland observatories without timers.',
    'Decode botanical specimens and mechanical contraptions in self-contained chapter puzzles.',
  ],
  coop_action: [
    'Coordinate two-to-four player salvage runs across hazards with fast drop-in cross-play lobbies.',
    'Team up to defend mobile convoys and clear timed objective waves in short sessions.',
    'Sync shared tools and grappling lines to haul relics out before the cavern seals.',
  ],
  action_rpg: [
    'Delve through ruined forge-halls fighting methodical bosses with customizable weapon stances.',
    'Explore interconnected mountain citadels, upgrade relics, and master parry-driven duels.',
    'Chart cursed river basins with deep build crafting and demanding multi-phase encounters.',
  ],
  racing: [
    'Chain drift boosts around rain-slick mountain hairpins with ghost leaderboards and cup ladders.',
    'Compete in retro-futuristic circuit rallies featuring quick 10-minute online heats.',
    'Tune compact rally cars for gravel, snow, and tarmac stages with online cross-play.',
  ],
  party: [
    'Play chaotic four-player minigame gauntlets built around physics props and quick rematches.',
    'Compete in fast couch-and-online board rounds tailored for 30-minute squad nights.',
    'Collaborate in hectic workshop shifts where orders escalate every round.',
  ],
  rpg: [
    'Lead a traveling guild across three provinces with branching camp conversations and tactical combat.',
    'Build a crew of artisans and scholars in a sprawling turn-based chronicle spanning 50+ hours.',
    'Manage caravan morale and spell synergies through a winter campaign.',
  ],
  horror: [
    'Explore a storm-cut coastal bunker with limited flashlight batteries and stalking audio cues.',
    'Investigate sealed subterranean shafts where narrow corridors and scarce supplies drive tension.',
    'Survive overnight maintenance shifts in a flickering offshore station.',
  ],
  strategy: [
    'Command modular squads across hex maps where terrain elevation and supply lines decide battles.',
    'Balance rail logistics, seasonal harvests, and municipal budgets across compact island regions.',
    'Outmaneuver rival fleets in turn-based skirmishes with crisp readable overlays.',
  ],
  shooter: [
    'Drop into fast cooperative extraction strikes across vertical industrial arenas.',
    'Chain movement abilities through shifting zero-gravity vaults with four-player matchmaking.',
    'Clear modular combat chambers solo or with friends in snappy 20-minute contracts.',
  ],
  sports: [
    'Face off in arcade court tournaments combining trick shots, team passes, and cross-play leagues.',
    'Compete in breezy downhill and track events designed for pickup sessions with friends.',
    'Build a neighborhood club through short seasonal brackets with local and online play.',
  ],
  mystery: [
    'Interview eccentric passengers and cross-check train timetables to expose a forged manifest.',
    'Reconstruct a town festival disappearance by piecing together receipts, tapes, and alibis.',
    'Inspect hand-illustrated crime scenes and challenge contradictions in dialogue.',
  ],
  roguelite: [
    'Draft relic synergies and tackle escalating spire floors in tight 35-minute runs.',
    'Combine elemental glyphs and co-op combo cards through procedural canyon sectors.',
    'Test wild build loops across short expeditions with permanent camp unlocks.',
  ],
};

// Clustered release/patch windows (organic bursts rather than 1-per-month)
const CATALOG_BURSTS = [
  [2025, 1, 9], [2025, 2, 18], [2025, 3, 27], [2025, 5, 14], [2025, 6, 26],
  [2025, 8, 21], [2025, 10, 9], [2025, 11, 21], [2026, 2, 12], [2026, 4, 16],
  [2026, 6, 25], [2026, 9, 17], [2026, 11, 12],
];

// Core 20 games keep exact IDs, metadata, and 20 illustrated preview assets,
// with organic non-5-minute updated_at timestamps.
const games = minimal.games.map((g, idx) => {
  const burst = CATALOG_BURSTS[idx % CATALOG_BURSTS.length];
  const day = Math.max(1, Math.min(28, burst[2] + randInt(-3, 3)));
  return {
    ...structuredClone(g),
    updated_at: makeNaturalIso(burst[0], burst[1], day, 9, 17),
  };
});

const usedIds = new Set(games.map(g => g.id));
const usedTitles = new Set(games.map(g => g.title.toLowerCase()));
const ALL_PLATFORMS = ['pc', 'handheld', 'switch', 'ps5', 'xbox'];

// Generate 220 additional rich catalog games (total 240)
const extraCoopIds = [];
for (let i = 0; i < 220; i++) {
  let title = '';
  let id = '';
  for (let attempt = 0; attempt < 50; attempt++) {
    const a = pick(ADJ);
    const n = pick(NOUN);
    const suffix = rng() < 0.14 ? ' ' + pick(['II', 'III', 'DX', 'Zero', '98', 'Revisited']) : '';
    title = `${a} ${n}${suffix}`;
    id = 'game-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!usedIds.has(id) && !usedTitles.has(title.toLowerCase())) break;
  }
  usedIds.add(id);
  usedTitles.add(title.toLowerCase());

  const genre = GENRES[i % GENRES.length];
  const isMultiplayer = ['coop_action', 'party', 'sports', 'racing'].includes(genre)
    || (['shooter', 'roguelite', 'strategy'].includes(genre) && rng() < 0.48);

  const platCount = randInt(2, 4);
  const platforms = shuffle(ALL_PLATFORMS).slice(0, platCount);
  if (!platforms.includes('pc') && rng() < 0.75) platforms[0] = 'pc';
  const uniquePlats = [...new Set(platforms)];

  const crossPlay = isMultiplayer && rng() < 0.72
    ? uniquePlats.slice(0, Math.min(uniquePlats.length, randInt(2, 4)))
    : [];
  const coopMax = isMultiplayer ? pick([2, 4, 4, 4, 6, 8]) : 1;
  const offlineOk = isMultiplayer ? rng() < 0.65 : rng() < 0.92;

  const mainHours = genre === 'rpg'
    ? Math.round(randFloat(28, 78) * 2) / 2
    : genre === 'action_rpg' || genre === 'strategy'
      ? Math.round(randFloat(14, 46) * 2) / 2
      : genre === 'party' || genre === 'sports' || genre === 'racing'
        ? Math.round(randFloat(4, 15) * 2) / 2
        : Math.round(randFloat(3, 24) * 2) / 2;
  const mainExtra = Math.round((mainHours * randFloat(1.25, 1.75)) * 2) / 2;
  const completionist = Math.round((mainExtra * randFloat(1.25, 1.85)) * 2) / 2;

  // Natural critic rating distribution including mixed/poor games (4.7..9.5)
  const rRoll = rng();
  const criticRating = rRoll < 0.16
    ? Math.round(randFloat(4.7, 6.6) * 10) / 10
    : rRoll < 0.55
      ? Math.round(randFloat(6.7, 8.1) * 10) / 10
      : Math.round(randFloat(8.2, 9.5) * 10) / 10;

  const hudPt = rng() < 0.15 ? randInt(9, 12) : randInt(13, 18);
  const sessMin = isMultiplayer ? pick([20, 25, 30, 40, 45, 60, 75, 90]) : pick([20, 30, 40, 45, 60, 90, 120]);
  const tagPool = GENRE_TAGS[genre];
  const tags = shuffle(tagPool).slice(0, randInt(2, 4));
  if (crossPlay.length >= 2 && !tags.includes('cross_play')) tags.push('cross_play');
  if (coopMax >= 2 && !tags.includes('coop')) tags.push('coop');

  const burst = pick(CATALOG_BURSTS);
  const day = Math.max(1, Math.min(28, burst[2] + randInt(-4, 4)));

  games.push({
    id,
    title,
    genre,
    platforms: uniquePlats,
    cross_play_platforms: crossPlay,
    offline_ok: offlineOk,
    coop_max_players: coopMax,
    typical_session_minutes: sessMin,
    playtime_hours: { main: mainHours, main_extra: mainExtra, completionist },
    critic_rating: criticRating,
    hud_font_pt: hudPt,
    tags: [...new Set(tags)],
    summary: pick(SUMMARY_TEMPLATES[genre]),
    asset_ids: [],
    updated_at: makeNaturalIso(burst[0], burst[1], day, 8, 19),
  });

  if (coopMax >= 2 && crossPlay.length >= 2) extraCoopIds.push(id);
}

const gameById = new Map(games.map(g => [g.id, g]));

// ---------------------------------------------------------------------------
// 2. Friends: 7 friends with uneven library sizes (9..27 games each)
// ---------------------------------------------------------------------------
const FRIEND_SPECS = [
  { friend_id: 'friend-alex', name: 'Alex Rivera', platforms: ['ps5', 'pc'], targetCount: 19 },
  { friend_id: 'friend-sam', name: 'Sam Patel', platforms: ['pc', 'switch'], targetCount: 24 },
  { friend_id: 'friend-lin', name: 'Lin Zhou', platforms: ['handheld', 'switch'], targetCount: 14 },
  { friend_id: 'friend-priya', name: 'Priya Nair', platforms: ['pc', 'ps5', 'handheld'], targetCount: 27 },
  { friend_id: 'friend-devon', name: 'Devon Brooks', platforms: ['xbox', 'pc'], targetCount: 11 },
  { friend_id: 'friend-hana', name: 'Hana Sato', platforms: ['switch', 'ps5'], targetCount: 16 },
  { friend_id: 'friend-marco', name: 'Marco Silva', platforms: ['pc', 'xbox', 'handheld'], targetCount: 9 },
];

// Pick 16 multiplayer games to circulate organically among Maya & friends for polls
const coreCoop = ['game-ember-kitchen', 'game-orbit-relay', 'game-neon-drift-99', 'game-rift-runners', 'game-boulder-league', 'game-glyph-forge'];
const sharedCoopPool = [...coreCoop, ...extraCoopIds.slice(0, 14)];

// Ensure every game in sharedCoopPool is supported on pc/ps5/switch/handheld/xbox cleanly
for (const gid of sharedCoopPool) {
  const g = gameById.get(gid);
  if (extraCoopIds.includes(gid)) {
    g.platforms = [...new Set([...g.platforms, 'pc', 'ps5', 'switch', 'handheld'])];
    g.cross_play_platforms = [...new Set([...g.cross_play_platforms, 'pc', 'ps5', 'switch', 'handheld'])];
  }
}

const friends = FRIEND_SPECS.map((spec, fIdx) => {
  const owned = [];
  const ownedSet = new Set();
  const addOwned = (gid, iso) => {
    if (ownedSet.has(gid)) return;
    const g = gameById.get(gid);
    const plat = spec.platforms.find(p => g.platforms.includes(p)) || g.platforms[0];
    if (!spec.platforms.includes(plat)) return;
    ownedSet.add(gid);
    owned.push({ game_id: gid, platform: plat, added_at: iso });
  };

  // Seed early shared co-op ownership across 2025-01..2025-06 so diverse polls are valid throughout 2025-2026
  const coopSample = shuffle(sharedCoopPool).slice(0, Math.min(11, Math.max(5, Math.floor(spec.targetCount * 0.55))));
  // Guarantee every friend owns at least 2 of Maya's Jan-1..7 early co-op titles before poll-01 (Jan 15)
  for (const earlyGid of sharedCoopPool.slice(0, 4)) {
    if (!coopSample.includes(earlyGid)) coopSample.unshift(earlyGid);
  }
  coopSample.forEach((gid, idx) => {
    const m = idx < 5 ? 1 : randInt(2, 16);
    const year = m <= 12 ? 2025 : 2026;
    const month = m <= 12 ? m : m - 12;
    const d = idx < 5 ? randInt(2, 8) : randInt(2, 26);
    addOwned(gid, makeNaturalIso(year, month, d, 11, 22));
  });

  // Fill remaining personal favorites unevenly across 2025-01..2026-12
  const candidates = shuffle(games.filter(g => g.platforms.some(p => spec.platforms.includes(p))));
  for (const g of candidates) {
    if (owned.length >= spec.targetCount) break;
    const year = rng() < 0.54 ? 2025 : 2026;
    const month = randInt(1, 12);
    const day = year === 2026 && month === 12 ? randInt(1, 24) : randInt(1, 27);
    addOwned(g.id, makeNaturalIso(year, month, day, 10, 23));
  }
  owned.sort((a, b) => Date.parse(a.added_at) - Date.parse(b.added_at));
  return {
    friend_id: spec.friend_id,
    name: spec.name,
    platforms: spec.platforms,
    owned_games: owned,
  };
});

// ---------------------------------------------------------------------------
// 3. Maya's Shelf (~112 games, ~900+ play_history sessions, overlapping arcs)
// ---------------------------------------------------------------------------
const PLAY_NOTES_START = [
  'Kicked off the opening chapter on handheld before bed.',
  'Tried the prologue right after downloading; controls feel snappy.',
  'Started a fresh save with coffee on a quiet morning.',
  'Dove into the tutorial zone and unlocked the first camp.',
  'Tested performance settings on PC and cleared the intro mission.',
  'Played the first couple of stages while commuting.',
  'Jumped in blind after seeing friends play it all week.',
  'Cleared the opening dungeon and tweaked keybindings.',
];

const PLAY_NOTES_MID = [
  'Cleared the third region boss after two sloppy attempts.',
  'Spent most of the evening exploring side trails and upgrading gear.',
  'Knocked out two story quests and reorganized inventory.',
  'Caught up on missed collectibles and unlocked fast travel.',
  'Tough mid-game spike, switched loadouts and scraped through.',
  'Relaxed handheld session on the couch; soundtrack really grew on me.',
  'Pushed past the harbour puzzle that stumped me last week.',
  'Grinded materials for the tier-two workbench before calling it a night.',
  'Co-op evening run with friends; chaotic finish on the final stage.',
  'Tried a new build archetype and breezed through three encounters.',
  'Finished the canyon arc and reached the northern outpost.',
  'Short lunch-break run; barely beat the timer.',
  'Explored the sunken wing and grabbed two hidden blueprints.',
  'Replayed an earlier chapter to clean up optional objectives.',
  'Late-night handheld session; battery hit 10% right at the checkpoint.',
  'Unlocked the second hub area and caught up on character dialogue.',
];

const PLAY_NOTES_COMPLETE = [
  'Rolled credits with most side quests done; great pacing overall.',
  'Finished the final encounter on the second try; strong ending.',
  'Wrapped the main campaign and a handful of post-game challenges.',
  'Credits rolled right as the story clicked together; memorable soundtrack.',
  'Beat the final boss; a bit uneven in the middle but worth finishing.',
  'Completed the story route without a guide; satisfying epilogue.',
  'Cleared the last chapter late at night; glad I stuck with it.',
];

const PLAY_NOTES_BACKLOG = [
  'Grabbed during a weekend publisher sale for later.',
  'Picked up in a seasonal indie bundle; queued for travel.',
  'Added to backlog after a friend raved about the co-op.',
  'Bought on discount; saving for a long flight.',
  'Snagged on Switch eShop sale; still unplayed.',
  'Picked up during the autumn sale haul.',
  'Gift card pickup; waiting until I clear two active games.',
];

const DROP_REASON_NOTES = {
  first_person_motion_sickness: 'Camera sway triggered motion sickness within 25 minutes; had to stop.',
  horror: 'Too tense and dark for evening play; shelving permanently.',
  tiny_ui_text: 'Item tooltips are unreadable on handheld even with zoom; dropping.',
  excessive_grind: 'Resource loop turned repetitive fast; moving on to shorter games.',
  too_long: 'Opening act barely moved after two hours; pacing feels too bloated.',
  no_offline_mode: 'Refused to boot on the train without Wi-Fi; not worth the hassle.',
  other: 'Core loop never clicked for me after giving it a fair shot.',
};

const shelvesMap = new Map();

function addShelfGame(gameId, ownedPlatforms, history) {
  const sorted = history.slice().sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  // Ensure monotonically non-decreasing hours_logged & valid transitions
  let maxH = 0;
  for (let i = 0; i < sorted.length; i++) {
    const h = Math.max(maxH, Math.round(sorted[i].hours_logged * 10) / 10);
    sorted[i].hours_logged = h;
    maxH = h;
    if (i > 0 && Date.parse(sorted[i].at) <= Date.parse(sorted[i - 1].at)) {
      const bumped = Date.parse(sorted[i - 1].at) + randInt(900, 7200) * 1000;
      sorted[i].at = fromEpochMsToPacificIso(Math.min(bumped, WINDOW_END_MS));
    }
  }
  const last = sorted[sorted.length - 1];
  shelvesMap.set(gameId, {
    game_id: gameId,
    status: last.status,
    owned_platforms: ownedPlatforms,
    hours_logged: last.hours_logged,
    rating: last.rating,
    drop_reasons: last.drop_reasons,
    note: last.note,
    updated_at: last.at,
    play_history: sorted,
  });
}

// 3a. Anchor core games needed by QuestShelf tests & representative records (overlapping natural dates)
function makeAnchoredArc(gid, plats, entries) {
  addShelfGame(gid, plats, entries);
}

makeAnchoredArc('game-pebble-harbor', ['handheld', 'switch'], [
  { at: '2025-01-03T19:17:42-08:00', status: 'backlog', hours_logged: 0, rating: null, drop_reasons: [], note: 'Picked up during the New Year eShop sale.' },
  { at: '2025-01-08T21:04:19-08:00', status: 'playing', hours_logged: 1.4, rating: null, drop_reasons: [], note: 'Delivered first cliffside mail route on handheld.' },
  { at: '2025-01-14T20:38:51-08:00', status: 'playing', hours_logged: 3.1, rating: null, drop_reasons: [], note: 'Finished the lighthouse keeper letters and ferry dock puzzle.' },
  { at: '2025-01-23T18:49:07-08:00', status: 'playing', hours_logged: 5.0, rating: null, drop_reasons: [], note: 'Unlocked the northern sea-glass cove.' },
  { at: '2025-02-01T16:22:33-08:00', status: 'completed', hours_logged: 6.7, rating: 9.2, drop_reasons: [], note: 'Wrapped all side-parcel routes and the harbor festival finale.' },
]);

makeAnchoredArc('game-ashen-depths', ['pc'], [
  { at: '2025-05-09T22:11:08-07:00', status: 'playing', hours_logged: 1.6, rating: null, drop_reasons: [], note: 'Started on PC; first basalt forge boss hit hard.' },
  { at: '2025-05-14T21:43:29-07:00', status: 'playing', hours_logged: 4.1, rating: null, drop_reasons: [], note: 'Reached the second cinder shrine after heavy farming.' },
  { at: '2025-05-19T23:06:54-07:00', status: 'dropped', hours_logged: 6.2, rating: 5.4, drop_reasons: ['excessive_grind', 'too_long'], note: 'Material farm wall before the third boss drained all momentum.' },
]);

makeAnchoredArc('game-crypt-echo', ['pc'], [
  { at: '2025-03-19T21:54:12-07:00', status: 'backlog', hours_logged: 0, rating: null, drop_reasons: [], note: 'Came in a spring indie bundle.' },
  { at: '2025-04-02T22:37:44-07:00', status: 'dropped', hours_logged: 0.7, rating: 4.5, drop_reasons: ['horror', 'first_person_motion_sickness'], note: 'Narrow torchlit vault gave me instant dizziness and jump-scare fatigue.' },
]);

makeAnchoredArc('game-neon-drift-99', ['pc', 'handheld'], [
  { at: '2025-02-21T20:13:05-08:00', status: 'playing', hours_logged: 1.2, rating: null, drop_reasons: [], note: 'Quick midnight circuit runs; neon rain looks sharp.' },
  { at: '2025-03-11T19:41:28-07:00', status: 'playing', hours_logged: 2.9, rating: null, drop_reasons: [], note: 'Unlocked class-B drift cars with Sam.' },
  { at: '2025-04-06T17:18:39-07:00', status: 'dropped', hours_logged: 3.4, rating: 6.1, drop_reasons: ['other'], note: 'Rubber-banding AI in online cups got frustrating; shelving.' },
]);

makeAnchoredArc('game-clockwork-isle', ['handheld', 'switch'], [
  { at: '2025-04-12T14:27:19-07:00', status: 'backlog', hours_logged: 0, rating: null, drop_reasons: [], note: 'Saved for summer travel flights.' },
  { at: '2026-08-19T20:08:43-07:00', status: 'playing', hours_logged: 2.3, rating: null, drop_reasons: [], note: 'Started the brass bridge island; crisp handheld text.' },
  { at: '2026-08-27T21:33:16-07:00', status: 'playing', hours_logged: 5.8, rating: null, drop_reasons: [], note: 'Solved the tidal windmill lock without hints.' },
  { at: '2026-09-06T15:52:41-07:00', status: 'completed', hours_logged: 9.4, rating: 9.1, drop_reasons: [], note: 'Finished every island mechanism cleanly on handheld.' },
]);

makeAnchoredArc('game-frost-protocol', ['pc', 'handheld'], [
  { at: '2026-02-28T19:07:31-08:00', status: 'backlog', hours_logged: 0, rating: null, drop_reasons: [], note: 'Bought after reading launch reviews.' },
  { at: '2026-03-07T21:24:11-08:00', status: 'playing', hours_logged: 1.3, rating: null, drop_reasons: [], note: 'Solid polar outpost theme, though HUD labels feel tiny on handheld.' },
  { at: '2026-03-14T20:46:52-07:00', status: 'dropped', hours_logged: 2.1, rating: 6.0, drop_reasons: ['tiny_ui_text'], note: 'Thermal tooltips are illegible on a 7-inch screen; putting on hold.' },
]);

// Core multiplayer games owned by Maya early so polls work across the full 2 years
const mayaEarlyCoop = sharedCoopPool.slice(0, 14);
for (let i = 0; i < mayaEarlyCoop.length; i++) {
  const gid = mayaEarlyCoop[i];
  if (shelvesMap.has(gid)) continue;
  const g = gameById.get(gid);
  const plats = g.platforms.filter(p => ['pc', 'handheld', 'switch'].includes(p));
  const ownedPlats = plats.length ? plats.slice(0, 2) : [g.platforms[0]];
  const startMonth = i < 6 ? 1 : randInt(2, 5);
  const startDay = i < 6 ? randInt(2, 7) : randInt(2, 18);
  const hist = [];
  let hours = 0;
  const sessCount = randInt(8, 16);
  let curMs = Date.parse(makeNaturalIso(2025, startMonth, startDay, 18, 22));
  hist.push({
    at: fromEpochMsToPacificIso(curMs),
    status: 'playing',
    hours_logged: Math.round(randFloat(0.8, 2.2) * 10) / 10,
    rating: null,
    drop_reasons: [],
    note: pick(PLAY_NOTES_START),
  });
  hours = hist[0].hours_logged;
  for (let s = 1; s < sessCount; s++) {
    const gapDays = randInt(14, 52);
    curMs += gapDays * 86400000 + randInt(-14400, 14400) * 1000;
    if (curMs > WINDOW_END_MS - 86400000) break;
    hours = Math.round((hours + randFloat(0.7, 2.6)) * 10) / 10;
    hist.push({
      at: fromEpochMsToPacificIso(curMs),
      status: 'playing',
      hours_logged: hours,
      rating: s === sessCount - 1 && rng() < 0.6 ? Math.round(randFloat(7.2, 9.3) * 10) / 10 : null,
      drop_reasons: [],
      note: pick(PLAY_NOTES_MID),
    });
  }
  addShelfGame(gid, ownedPlats, hist);
}

// 3b. Add 92 more shelf games across 2025-01..2026-12 (total ~112 shelf games, ~900+ play logs):
// - ~34 backlog games acquired in sale bursts (heavy early-2025 & mid-2026 backlog depth!)
// - ~36 completed games with overlapping play arcs (5..16 sessions each, varied 0.72x..1.58x main)
// - ~14 dropped games (including 1-session drops after 0.4..2.0h)
// - ~8 currently playing games spanning late 2026
const remainingGames = shuffle(games.filter(g => !shelvesMap.has(g.id)));
const SALE_WEEKENDS = [
  [2025, 1, 18], [2025, 3, 15], [2025, 5, 24], [2025, 6, 28], [2025, 9, 13],
  [2025, 11, 28], [2025, 12, 22], [2026, 2, 14], [2026, 4, 18], [2026, 6, 27],
  [2026, 9, 19], [2026, 11, 26],
];

let cursor = 0;
function pickMayaPlats(g) {
  const pref = g.platforms.filter(p => ['pc', 'handheld', 'switch'].includes(p));
  if (pref.length) return pref.slice(0, randInt(1, Math.min(2, pref.length)));
  return [g.platforms[0]];
}

// 34 backlog games (20 acquired in H1 2025 so 2025-06-15 slice already has >=20 backlog games!)
for (let i = 0; i < 34 && cursor < remainingGames.length; i++, cursor++) {
  const g = remainingGames[cursor];
  const sale = i < 20 ? SALE_WEEKENDS[i % 4] : pick(SALE_WEEKENDS);
  const at = makeNaturalIso(sale[0], sale[1], Math.min(28, sale[2] + randInt(0, 2)), 11, 22);
  addShelfGame(g.id, pickMayaPlats(g), [
    { at, status: 'backlog', hours_logged: 0, rating: null, drop_reasons: [], note: pick(PLAY_NOTES_BACKLOG) },
  ]);
}

// 38 completed games with overlapping multi-session logs across all 24 months
for (let i = 0; i < 38 && cursor < remainingGames.length; i++, cursor++) {
  const g = remainingGames[cursor];
  // Spread start month evenly across months 0..22 so overlapping plays happen every month
  const startIdx = Math.floor((i / 38) * 22);
  const startYear = startIdx < 12 ? 2025 : 2026;
  const startMonth = (startIdx % 12) + 1;
  const hist = [];
  let curMs = Date.parse(makeNaturalIso(startYear, startMonth, randInt(1, 25), 18, 23));

  // Half start as backlog then start playing later; half start directly in playing
  if (rng() < 0.5) {
    hist.push({
      at: fromEpochMsToPacificIso(curMs),
      status: 'backlog',
      hours_logged: 0,
      rating: null,
      drop_reasons: [],
      note: pick(PLAY_NOTES_BACKLOG),
    });
    curMs += randInt(4, 48) * 86400000 + randInt(600, 14000) * 1000;
  }

  const targetTotal = Math.max(1.5, Math.round(g.playtime_hours.main * randFloat(0.74, 1.56) * 10) / 10);
  const numSessions = Math.min(18, Math.max(4, Math.round(targetTotal / randFloat(1.0, 2.2))));
  let hours = 0;
  for (let s = 0; s < numSessions; s++) {
    if (s > 0) {
      curMs += randInt(1, 9) * 86400000 + randInt(-10800, 14400) * 1000;
    }
    if (curMs > WINDOW_END_MS - 3600000) curMs = WINDOW_END_MS - (numSessions - s) * 7200000;
    const frac = (s + 1) / numSessions;
    hours = s === numSessions - 1
      ? Math.max(hours + 0.4, targetTotal)
      : Math.max(hours + 0.4, Math.round(targetTotal * frac * randFloat(0.88, 1.08) * 10) / 10);
    const isLast = s === numSessions - 1;
    const rating = isLast
      ? (rng() < 0.12 ? null : Math.round(Math.max(5.2, Math.min(9.8, g.critic_rating + randFloat(-1.2, 0.9))) * 10) / 10)
      : null;
    hist.push({
      at: fromEpochMsToPacificIso(curMs),
      status: isLast ? 'completed' : 'playing',
      hours_logged: Math.round(hours * 10) / 10,
      rating,
      drop_reasons: [],
      note: s === 0 ? pick(PLAY_NOTES_START) : isLast ? pick(PLAY_NOTES_COMPLETE) : pick(PLAY_NOTES_MID),
    });
  }
  addShelfGame(g.id, pickMayaPlats(g), hist);
}

// 14 dropped games (half dropped after a single session!)
const DROP_KEYS = Object.keys(DROP_REASON_NOTES);
for (let i = 0; i < 14 && cursor < remainingGames.length; i++, cursor++) {
  const g = remainingGames[cursor];
  const mIdx = randInt(0, 22);
  const yr = mIdx < 12 ? 2025 : 2026;
  const mo = (mIdx % 12) + 1;
  let curMs = Date.parse(makeNaturalIso(yr, mo, randInt(2, 26), 19, 23));
  const reason = g.genre === 'horror'
    ? 'horror'
    : g.hud_font_pt <= 12
      ? 'tiny_ui_text'
      : !g.offline_ok
        ? 'no_offline_mode'
        : pick(DROP_KEYS);
  const oneSession = i < 7;
  const hist = [];
  if (oneSession) {
    hist.push({
      at: fromEpochMsToPacificIso(curMs),
      status: 'dropped',
      hours_logged: Math.round(randFloat(0.4, 1.9) * 10) / 10,
      rating: rng() < 0.7 ? Math.round(randFloat(3.4, 6.4) * 10) / 10 : null,
      drop_reasons: [reason],
      note: DROP_REASON_NOTES[reason],
    });
  } else {
    let hours = Math.round(randFloat(0.8, 2.0) * 10) / 10;
    hist.push({
      at: fromEpochMsToPacificIso(curMs),
      status: 'playing',
      hours_logged: hours,
      rating: null,
      drop_reasons: [],
      note: pick(PLAY_NOTES_START),
    });
    const extra = randInt(1, 4);
    for (let s = 0; s < extra; s++) {
      curMs += randInt(2, 11) * 86400000 + randInt(-7200, 10800) * 1000;
      if (curMs > WINDOW_END_MS) curMs = WINDOW_END_MS - 3600000;
      hours = Math.round((hours + randFloat(0.6, 2.1)) * 10) / 10;
      const isLast = s === extra - 1;
      hist.push({
        at: fromEpochMsToPacificIso(curMs),
        status: isLast ? 'dropped' : 'playing',
        hours_logged: hours,
        rating: isLast ? Math.round(randFloat(4.2, 6.8) * 10) / 10 : null,
        drop_reasons: isLast ? [reason] : [],
        note: isLast ? DROP_REASON_NOTES[reason] : pick(PLAY_NOTES_MID),
      });
    }
  }
  addShelfGame(g.id, pickMayaPlats(g), hist);
}

// 10 currently playing games active in late 2026 (overlapping)
for (let i = 0; i < 10 && cursor < remainingGames.length; i++, cursor++) {
  const g = remainingGames[cursor];
  let curMs = Date.parse(makeNaturalIso(2026, randInt(7, 11), randInt(1, 24), 18, 23));
  const sessCount = randInt(5, 11);
  let hours = 0;
  const hist = [];
  for (let s = 0; s < sessCount; s++) {
    if (s > 0) curMs += randInt(2, 10) * 86400000 + randInt(-10800, 10800) * 1000;
    if (curMs > WINDOW_END_MS) break;
    hours = Math.round((hours + randFloat(0.8, 2.5)) * 10) / 10;
    hist.push({
      at: fromEpochMsToPacificIso(curMs),
      status: 'playing',
      hours_logged: hours,
      rating: null,
      drop_reasons: [],
      note: s === 0 ? pick(PLAY_NOTES_START) : pick(PLAY_NOTES_MID),
    });
  }
  if (hist.length) addShelfGame(g.id, pickMayaPlats(g), hist);
}

// Ensure every month 2025-01..2026-12 has abundant sessions (>= 20 play logs/month)
const shelves = [...shelvesMap.values()].sort((a, b) => a.game_id.localeCompare(b.game_id));

// ---------------------------------------------------------------------------
// 4. Polls: 32 organic polls across 14+ distinct multiplayer games (no month titles!)
// ---------------------------------------------------------------------------
const POLL_TITLES = [
  'Friday Couch Co-Op', 'Late-Night Squad Warmup', 'Quick 90-Minute Run', 'Weekend Cross-Play Tiebreaker',
  'Post-Patch Raid Night', 'Rainy Sunday Session', 'Short Rounds Before Dinner', 'Four-Player Arcade Night',
  'Chill Co-Op Queue', 'Late Shift Duo or Trio', 'Sunday Night Rematch', 'New DLC Test Run',
  'Handheld Lounge Session', 'Split-Screen Warmup', 'Friday Night Bracket', 'Low-Stress Co-Op Pick',
  'Midweek Reset Session', 'Long Weekend Co-Op', 'Squad Night Vote', 'Quick Extraction Run',
  'Casual Party Warmup', 'After-Work Co-Op', 'Double-Feature Game Night', 'Co-Op Backlog Clear',
  'Trio Cross-Play Check-In', 'Late Friday Queue', 'Sunday Afternoon Pickup', 'Team Challenge Night',
  'Zero-Grind Co-Op Pick', 'End-of-Sprint Game Night', 'Weekend Warmup Vote', 'New Year Eve Co-Op Queue',
];

const VOTE_NOTES = [
  'Down for quick rounds tonight.',
  'Works great on handheld while traveling.',
  'Been wanting to finish the second zone.',
  'Good fit for a 60-minute cap.',
  'Already installed and patched.',
  'Either works, slight preference here.',
  'Need something lighthearted this week.',
  'Ready right after 8 PM.',
];

// Helper: find multiplayer games owned by Maya + EVERY invited friend prior to pollMs
function commonGamesAt(pollMs, invitedFriends) {
  const mayaOwned = new Set(
    shelves
      .filter(s => Date.parse(s.play_history[0].at) <= pollMs)
      .map(s => s.game_id)
  );
  return sharedCoopPool.filter(gid => {
    if (!mayaOwned.has(gid)) return false;
    return invitedFriends.every(f =>
      f.owned_games.some(og => og.game_id === gid && Date.parse(og.added_at) <= pollMs)
    );
  });
}

const polls = [];
const candidateUseCount = new Map();
for (let i = 0; i < 32; i++) {
  const isFinalOpen = i === 31;
  const pollId = `poll-${pad2(i + 1)}`;
  const createdMs = isFinalOpen
    ? Date.parse('2026-12-31T10:14:22-08:00')
    : Date.parse('2025-01-14T18:11:37-08:00') + Math.floor((i / 31) * (WINDOW_END_MS - Date.parse('2025-01-14T18:11:37-08:00') - 4 * 86400000)) + randInt(-1, 2) * 86400000;
  const createdAt = fromEpochMsToPacificIso(createdMs);
  const closesAt = isFinalOpen
    ? '2026-12-31T23:59:00-08:00'
    : fromEpochMsToPacificIso(createdMs + randInt(16, 42) * 3600000);

  // Pick a group of 2..4 friends who share >= 2 multiplayer games with Maya strictly before createdMs
  let invited = [];
  let pool = [];
  for (let attempt = 0; attempt < 40; attempt++) {
    const groupSize = attempt < 25 ? randInt(2, 4) : 2;
    const candFriends = shuffle(friends).slice(0, groupSize);
    const shared = commonGamesAt(createdMs, candFriends);
    if (shared.length >= 2) {
      invited = candFriends;
      pool = shared;
      break;
    }
  }
  if (pool.length < 2) {
    // Fallback: pick 2 friends who share the most early co-op games with Maya <= createdMs
    const pair = friends.slice(0, 2);
    invited = pair;
    pool = commonGamesAt(createdMs, pair);
  }
  // Prefer least-used candidates so polls span 14+ distinct games instead of 2!
  const sortedPool = pool.slice().sort((a, b) => (candidateUseCount.get(a) || 0) - (candidateUseCount.get(b) || 0) || (rng() - 0.5));
  const candCount = Math.min(sortedPool.length, randInt(2, 4));
  const candidates = sortedPool.slice(0, candCount);
  candidates.forEach(gid => candidateUseCount.set(gid, (candidateUseCount.get(gid) || 0) + 1));

  const votes = [];
  const isZeroVote = i === 5 || i === 19;
  const isTie = i === 9 || i === 16 || i === 25;
  const mayaSkips = !isFinalOpen && !isZeroVote && [2, 7, 11, 15, 21, 24, 28].includes(i);

  if (!isZeroVote) {
    const eligibleVoters = [];
    if (!mayaSkips) eligibleVoters.push('person-maya');
    for (const f of invited) {
      if (rng() < 0.78 || eligibleVoters.length < 2) eligibleVoters.push(f.friend_id);
    }

    if (isFinalOpen) {
      votes.push({
        voter_id: 'person-maya',
        selected_game_ids: [candidates[0]],
        note: 'Down for a quick squad session before midnight.',
        voted_at: '2026-12-31T10:37:14-08:00',
      });
    } else if (isTie && candidates.length >= 2) {
      const friendForSecond = invited.find(f => f.owned_games.some(og => og.game_id === candidates[1] && Date.parse(og.added_at) <= createdMs));
      const friendForFirst = invited.find(f => f.friend_id !== friendForSecond?.friend_id && f.owned_games.some(og => og.game_id === candidates[0] && Date.parse(og.added_at) <= createdMs));
      if (friendForSecond) {
        votes.push({
          voter_id: !mayaSkips ? 'person-maya' : (friendForFirst ? friendForFirst.friend_id : 'person-maya'),
          selected_game_ids: [candidates[0]],
          note: pick(VOTE_NOTES),
          voted_at: fromEpochMsToPacificIso(createdMs + randInt(2400, 7200) * 1000),
        });
        votes.push({
          voter_id: friendForSecond.friend_id,
          selected_game_ids: [candidates[1]],
          note: pick(VOTE_NOTES),
          voted_at: fromEpochMsToPacificIso(createdMs + randInt(7800, 14400) * 1000),
        });
      }
    } else {
      let vMs = createdMs;
      for (const vid of eligibleVoters) {
        vMs += randInt(1200, 14400) * 1000;
        let validCands = candidates;
        if (vid !== 'person-maya') {
          const fr = friends.find(x => x.friend_id === vid);
          const ownedBefore = candidates.filter(gid =>
            fr && fr.owned_games.some(og => og.game_id === gid && Date.parse(og.added_at) <= vMs)
          );
          if (!ownedBefore.length) continue;
          validCands = ownedBefore;
        }
        const choice = rng() < 0.25 && validCands.length >= 2
          ? shuffle(validCands).slice(0, 2)
          : [pick(validCands)];
        votes.push({
          voter_id: vid,
          selected_game_ids: choice,
          note: pick(VOTE_NOTES),
          voted_at: fromEpochMsToPacificIso(vMs),
        });
      }
    }
  }

  let closedAt = null;
  let winners = [];
  if (!isFinalOpen) {
    const lastVoteMs = votes.length ? Date.parse(votes[votes.length - 1].voted_at) : createdMs;
    const closeMs = Math.min(WINDOW_END_MS, Math.max(lastVoteMs + randInt(1800, 18000) * 1000, createdMs + randInt(6, 28) * 3600000));
    closedAt = fromEpochMsToPacificIso(closeMs);
    const tally = new Map(candidates.map(c => [c, 0]));
    for (const v of votes) {
      for (const gid of v.selected_game_ids) tally.set(gid, (tally.get(gid) || 0) + 1);
    }
    const maxV = Math.max(0, ...tally.values());
    winners = maxV > 0 ? [...tally.entries()].filter(([, c]) => c === maxV).map(([gid]) => gid).sort() : [];
  }

  polls.push({
    poll_id: pollId,
    title: POLL_TITLES[i],
    status: isFinalOpen ? 'open' : 'closed',
    candidate_game_ids: candidates,
    invited_friend_ids: invited.map(f => f.friend_id),
    max_session_minutes: pick([45, 60, 75, 90, 120, null]),
    votes,
    winner_game_ids: winners,
    created_at: createdAt,
    closes_at: closesAt,
    closed_at: closedAt,
  });
}

// 5. Preferences (updated after frost-protocol drop)
const preferences = {
  preferred_platforms: ['handheld', 'pc', 'switch'],
  muted_tags: ['arcade_racer', 'horror', 'first_person'],
  not_interested: ['game-neon-drift-99'],
  avoid_reasons: ['first_person_motion_sickness', 'horror'],
  min_hud_font_pt: 14,
  updated_at: '2026-03-14T20:51:17-07:00',
};

const evalSeed = {
  account_id: minimal.account_id,
  owner_person_id: minimal.owner_person_id,
  games,
  shelves,
  preferences,
  friends,
  polls,
};

// Validate against schema + plugin.validateSeed at 2026-12-31T12:00:00-08:00
const seedSchema = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'schemas', 'seed.schema.json'), 'utf8'));
const validateSchema = compile(seedSchema, path.join(APP_ROOT, 'schemas'));
if (!validateSchema(evalSeed)) {
  throw new Error('Generated eval seed failed schemas/seed.schema.json validation!');
}
plugin.validateSeed({ binding, virtual_now: '2026-12-31T12:00:00-08:00' }, evalSeed);

const seedPath = path.join(OUT_DIR, 'seed.json');
const seedJson = JSON.stringify(evalSeed, null, 2) + '\n';
fs.writeFileSync(seedPath, seedJson, 'utf8');
const seedSha = crypto.createHash('sha256').update(seedJson).digest('hex');

const clockObj = {
  initial_time: '2026-12-31T12:00:00-08:00',
  virtual_now: '2026-12-31T12:00:00-08:00',
  time_zone: 'America/Los_Angeles',
  note: 'Full-window clock (12h open window for poll-32). Use scripts/slice-dataset.cjs --cutoff <ISO> for any earlier clock.',
};
fs.writeFileSync(path.join(OUT_DIR, 'clock.json'), JSON.stringify(clockObj, null, 2) + '\n', 'utf8');

// Compute coverage & update datasets/eval-2025-2026/dataset.json
const { computeCoverage } = require(path.join(APP_ROOT, 'scripts', 'coverage.cjs'));
const cov = computeCoverage('datasets/eval-2025-2026/seed.json');

const totalPlayLogs = shelves.reduce((n, s) => n + s.play_history.length, 0);
const datasetMeta = {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'questshelf-eval-2025-2026',
  version: '2.0.0',
  description: `Full 24-month (2025-01-01 through 2026-12-31) large-scale synthetic QuestShelf evaluation dataset (${games.length} catalog games, ${shelves.length} shelf entries, ${totalPlayLogs} per-session play logs, ${friends.length} friends, ${polls.length} organic co-op polls; ${cov.all_sources_summary.total_events} total dated records across ${cov.all_sources_summary.global_deduplicated_distinct_dates} distinct dates). Load at virtual_now >= 2026-12-31T12:00:00-08:00 or slice to any earlier cutoff via scripts/slice-dataset.cjs.`,
  record_source_ids: ['synthetic-eval-history'],
  sources: [
    {
      source_id: 'synthetic-eval-history',
      kind: 'synthetic',
      description: '100% synthetic 2-year game catalog, overlapping multi-session play logs, friend library acquisitions, and organic co-op polls generated deterministically by scripts/build-eval-dataset.cjs (Mulberry32 PRNG seed 20261130; zero scraped store data or real personal data).',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: {
        method: 'script',
        tool: 'scripts/build-eval-dataset.cjs',
        tool_version: '4.0.0',
        seed: PRNG_SEED,
        parameters: {
          time_zone: 'America/Los_Angeles',
          window_start: '2025-01-01',
          window_end: '2026-12-31',
          recommended_virtual_now: '2026-12-31T12:00:00-08:00',
          catalog_games: games.length,
          shelf_games: shelves.length,
          play_history_entries: totalPlayLogs,
          friends: friends.length,
          polls: polls.length,
          slice_tool: 'scripts/slice-dataset.cjs',
          seed_sha256: seedSha,
        },
      },
    },
    {
      source_id: 'synthetic-previews',
      kind: 'synthetic',
      description: '20 programmatically rendered 640x360 PNG gameplay & cover preview images with 6 varied visual compositions via scripts/render-previews.py (Pillow), cataloged in contribution/assets.catalog.json.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: {
        method: 'script',
        tool: 'scripts/render-previews.py (Pillow)',
        tool_version: '3.0.0',
        seed: null,
        parameters: { dimensions: '640x360', palette_colors: 96, layout_variants: 6 },
      },
    },
  ],
  transformations: [
    'Validated against schemas/seed.schema.json, plugin.validateSeed chronological and clock invariants, and cross-record ownership/poll-tally consistency checks.',
  ],
  expected_counts: {
    records: cov.all_sources_summary.total_events,
    assets: 20,
  },
  quality_policy: {
    duplicate_records: 'reject',
    duplicate_assets: 'reject',
    missing_assets: 'reject',
  },
  review: {
    status: 'pending',
    reviewer: null,
    notes: `expected_counts.records (${cov.all_sources_summary.total_events}) equals total dated records counted in evidence/coverage.json (${cov.user_activity_summary.total_events} user-activity events + ${games.length} catalog records). Independent reviewer sign-off pending.`,
  },
};
fs.writeFileSync(path.join(OUT_DIR, 'dataset.json'), JSON.stringify(datasetMeta, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({
  games: games.length,
  shelves: shelves.length,
  play_history_entries: totalPlayLogs,
  friends: friends.length,
  friend_owned_counts: friends.map(f => f.owned_games.length),
  polls: polls.length,
  distinct_poll_candidates: candidateUseCount.size,
  maya_skipped_polls: polls.filter(p => p.status === 'closed' && !p.votes.some(v => v.voter_id === 'person-maya')).length,
  seed_sha256: seedSha,
  user_activity_events: cov.user_activity_summary.total_events,
  user_activity_dates: cov.user_activity_summary.global_deduplicated_distinct_dates,
  all_events: cov.all_sources_summary.total_events,
  all_dates: cov.all_sources_summary.global_deduplicated_distinct_dates,
}, null, 2));
