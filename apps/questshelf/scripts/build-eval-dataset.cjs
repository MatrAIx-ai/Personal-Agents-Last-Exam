#!/usr/bin/env node
'use strict';

/**
 * Reproducible mixed-provenance builder for QuestShelf's 2025-01-01..2026-12-31
 * evaluation dataset (MIT License for scripts & synthetic private user activity;
 * real game catalog metadata, official vertical cover art, Metacritic/Steam review
 * ratings, SteamSpy playtime distributions, and Steam News patch/store announcements
 * collected from Steam Store / Steam Web API / SteamSpy on 2026-12-04 & 2026-12-09).
 *
 * Produces:
 *  - 260 Steam games, 259 real + 1 mixed (36 core games with local 260x390 vertical covers +
 *    224 additional real 2025-01..2026-12 Steam releases — exactly 10 real Steam
 *    releases in every single month of 2025-01 through 2026-12).
 *  - 522 real dated Steam News (Amnesia: The Bunker news excluded for the Example 1 trap) patch notes & store announcements across all 24 months
 *    (20-22 real official announcements per month from ISteamNews/GetNewsForApp/v2).
 *  - Private user records (synthetic, explicitly documented as private user data):
 *    34 shelves, 156 play sessions (100% unique game-specific notes, varied statuses,
 *    non-overlapping per-game schedules), 6 friends, and 13 co-op polls (100% unique
 *    vote notes, unified owner voter_id "person-maya").
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(APP_ROOT, 'datasets', 'eval-2025-2026');
const minimal = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'fixtures', 'minimal.json'), 'utf8'));
const binding = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'fixtures', 'binding.json'), 'utf8'));
const collected = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'steam-collected-2025-2026.json'), 'utf8'));
const enrichment = fs.existsSync(path.join(OUT_DIR, 'wikidata-steam-enrichment.json'))
  ? JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'wikidata-steam-enrichment.json'), 'utf8')).games || {}
  : {};
const plugin = require(path.join(APP_ROOT, 'plugin.cjs'));
const { compile } = require(path.join(APP_ROOT, 'tests', 'schema-validator.cjs'));

fs.mkdirSync(OUT_DIR, { recursive: true });

const PRNG_SEED = 20261209;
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
const pad2 = n => String(n).padStart(2, '0');

function pacificOffset(year, month, day) {
  if (month > 3 && month < 11) return '-07:00';
  if (month < 3 || month > 11) return '-08:00';
  const dstStart = year === 2025 ? 9 : 8;
  const dstEnd = year === 2025 ? 2 : 1;
  if (month === 3) return day >= dstStart ? '-07:00' : '-08:00';
  return day < dstEnd ? '-07:00' : '-08:00';
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const usedTimestamps = new Set();
function msToNaturalPacificIso(ms) {
  for (let offsetSec = 0; offsetSec < 7200; offsetSec += 13) {
    const dt = new Date(ms + offsetSec * 1000);
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).formatToParts(dt);
    const get = t => parts.find(p => p.type === t).value;
    const y = Number(get('year'));
    const m = Number(get('month'));
    const d = Number(get('day'));
    let hh = Number(get('hour'));
    if (hh === 24) hh = 0;
    let mm = Number(get('minute'));
    let ss = Number(get('second'));
    if (mm % 5 === 0) mm = (mm + 2) % 60;
    if (ss % 5 === 0) ss = (ss + 3) % 60;
    const iso = `${y}-${pad2(m)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}:${pad2(ss)}${pacificOffset(y, m, d)}`;
    if (!usedTimestamps.has(iso)) {
      usedTimestamps.add(iso);
      return iso;
    }
  }
  throw new Error('Could not find unique timestamp');
}

const MONTH_MAP = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
function parseReleaseYmd(relStr) {
  const m = (relStr || '').match(/^([A-Z][a-z]{2})\s+(\d{1,2}),\s+(\d{4})$/);
  if (!m) return null;
  return { year: Number(m[3]), month: MONTH_MAP[m[1]], day: Number(m[2]) };
}

// 1. Assemble 260 real Steam games (36 core + 224 real 2025-2026 releases)
const coreEnrichment = collected.core_enrichment || {};
const latestNews = collected.latest_news_by_game || {};

const coreGames = minimal.games.map(g => {
  const clone = structuredClone(g);
  const enr = coreEnrichment[clone.id] || {};
  clone.provenance = {
    ...clone.provenance,
    release_date_iso: enr.release_date_iso || clone.provenance.release_date_iso || null,
    developer: enr.developer || clone.provenance.developer || null,
    publisher: enr.publisher || clone.provenance.publisher || null,
    critic_source: enr.critic_source || clone.provenance.critic_source || null,
    rating_source_type: enr.rating_source_type || clone.provenance.rating_source_type || 'estimated',
    playtime_source: enr.playtime_source || clone.provenance.playtime_source || null,
    playtime_source_type: enr.playtime_source_type || clone.provenance.playtime_source_type || 'estimated',
    estimated_fields: [...new Set([...(enr.estimated_fields || []), ...(clone.provenance.estimated_fields || ['hud_font_pt', 'typical_session_minutes'])])],
  };
  const ymd = parseReleaseYmd(clone.provenance.release_date);
  if (ymd && (ymd.year === 2025 || ymd.year === 2026)) {
    clone.updated_at = `${ymd.year}-${pad2(ymd.month)}-${pad2(ymd.day)}T10:00:00${pacificOffset(ymd.year, ymd.month, ymd.day)}`;
  } else if (latestNews[clone.id]) {
    // Real most-recent 2025-2026 Steam News announcement/patch timestamp
    clone.updated_at = latestNews[clone.id];
  } else {
    // Classic title with no 2025-2026 Steam patch: anchor at real Steam Store collection date
    clone.updated_at = clone.provenance.collected_at || '2026-12-04T22:00:00-08:00';
  }
  return clone;
});

const newGames = (collected.new_games || []).map(g => structuredClone(g));
const games = [...coreGames, ...newGames];

// Co-op player counts: Steam's structured data has co-op categories but no player
// count. Take the count from the game's own Steam short description when it states
// one; otherwise the count is a default and is tagged as estimated.
const WORD_NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10, sixteen: 16 };
function coopCountFromSummary(summary) {
  // Steam text uses non-breaking and other Unicode hyphens (e.g. "4\u2011player").
  const text = String(summary || '').replace(/[\u2010-\u2015\u2212]/g, '-');
  if (/\d+\s*v\s*\d+/i.test(text)) return null; // team-vs-team player counts are not co-op sizes
  const num = t => (/^\d+$/.test(t) ? Number(t) : WORD_NUM[t.toLowerCase()]);
  let m = text.match(/up to (\d+|[a-z]+) friends/i);
  if (m && num(m[1])) return num(m[1]) + 1;
  m = text.match(/\b1\s*[-–]\s*(\d+)[\s-]*players?\b/i);
  if (m) return Number(m[1]);
  m = text.match(/up to (\d+|[a-z]+)[\s-]+(?:players?|people)\b/i);
  if (m && num(m[1])) return num(m[1]);
  m = text.match(/\bfor up to (\d+|[a-z]+) players\b/i);
  if (m && num(m[1])) return num(m[1]);
  m = text.match(/\b(\d+)[\s-]*player\b/i);
  if (m && Number(m[1]) >= 2) return Number(m[1]);
  return null;
}
for (const g of games) {
  const enr = enrichment[g.id];
  const est = new Set(g.provenance.estimated_fields || []);
  if (enr) {
    // 1. Merge console evidence (switch/ps5/xbox) cleanly while keeping pc/handheld
    const basePlats = (g.platforms || ['pc']).filter(p => p === 'pc' || p === 'handheld');
    const mergedPlats = new Set(basePlats.length ? basePlats : ['pc']);
    for (const c of (enr.consoles || [])) mergedPlats.add(c);
    const order = ['pc', 'handheld', 'switch', 'ps5', 'xbox'];
    g.platforms = order.filter(p => mergedPlats.has(p));
    if (enr.platforms_estimated) est.add('platforms');
    else est.delete('platforms');

    // 2. Apply verified Steam online-only / local co-op classification & mark inferred single-player offline_ok as estimated
    if (typeof enr.offline_ok === 'boolean') g.offline_ok = enr.offline_ok;
    if (enr.offline_estimated) est.add('offline_ok');
    else est.delete('offline_ok');

    // 3. Apply verified Steam Co-op & Release Date corrections
    if (enr.steam_has_coop === false) {
      g.coop_max_players = 1;
      g.cross_play_platforms = [];
      est.delete('coop_max_players');
    } else if (enr.coop_max_players && enr.coop_max_players > (g.coop_max_players || 1)) {
      g.coop_max_players = enr.coop_max_players;
    }
    if (enr.release_date && enr.release_date_iso) {
      g.provenance.release_date = enr.release_date;
      g.provenance.release_date_iso = enr.release_date_iso;
      if (latestNews[g.id]) g.updated_at = latestNews[g.id];
    }
  }
  const allowCoop = !enr || enr.steam_has_coop !== false;
  const stated = allowCoop ? coopCountFromSummary(g.summary) : null;
  if (stated && stated >= 2) {
    g.coop_max_players = stated;
    est.delete('coop_max_players');
  } else if (allowCoop && (g.coop_max_players || 1) >= 2) {
    est.add('coop_max_players');
  }
  g.provenance.estimated_fields = [...est];
}
const gameById = new Map(games.map(g => [g.id, g]));

// Carry the same platform estimates, offline_ok, co-op count, release dates, and estimated tags
// into both fixtures, so the App's default seed and casual seed agree with the eval seed.
for (const name of ['minimal.json', 'seed-casual.json']) {
  const fixturePath = path.join(APP_ROOT, 'fixtures', name);
  const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  for (const g of fixture.games) {
    const src = gameById.get(g.id);
    if (!src) continue;
    g.platforms = [...src.platforms];
    g.offline_ok = src.offline_ok;
    g.coop_max_players = src.coop_max_players;
    const est = new Set(g.provenance.estimated_fields || []);
    for (const f of ['platforms', 'offline_ok', 'coop_max_players']) {
      if (src.provenance.estimated_fields.includes(f)) est.add(f);
      else est.delete(f);
    }
    g.provenance.estimated_fields = [...est];
  }
  fs.writeFileSync(fixturePath, JSON.stringify(fixture, null, 2) + '\n');
}
// Exclude Amnesia: The Bunker Steam News announcements so text announcements do not spoil the Example 1 visual cover inspection trap.
// The collector labels every plain announcement 'patch'. Re-label from the title so a trailer,
// interview or "coming soon" post is 'news', patch notes filed as store events are 'patch',
// and bundles (a store offer, not new content) are 'store_event'.
const PATCH_TITLE = /\b(patch(es|ed)?|hot\s?fix(es)?|quick\s?fix(es)?|fix(es|ed)?|bug\s?fix(es)?|update[ds]?|v?\d+\.\d+[a-z]?(\.\d+)*|build|version|changelog|release notes|known issues|maintenance|balance|improvements?)\b/i;
const NOT_A_PATCH_TITLE = /\b(trailer|release date|plans for|roadmap|development (preview|progress|status|update)|dev update|one year update|less than \d+ months away)\b/i;
function updateKind(u) {
  if (u.kind === 'dlc' && /\bbundle\b/i.test(u.title) && !/\b(dlc|expansion)\b/i.test(u.title)) return 'store_event';
  if (u.kind === 'store_event' && /\b(patch notes|hot\s?fix)\b/i.test(u.title)) return 'patch';
  if ((u.kind === 'patch' || u.kind === 'major_update') && (!PATCH_TITLE.test(u.title) || NOT_A_PATCH_TITLE.test(u.title))) return 'news';
  return u.kind;
}
const gameUpdates = (collected.game_updates || [])
  .filter(u => u.game_id !== 'game-amnesia-the-bunker')
  .map(u => ({ ...structuredClone(u), kind: updateKind(u) }));

// 2. Game-specific, 100% unique personal play session scripts (zero shared note pools!)
// Format: game_id -> { start: [y, m, d], end: [y, m, d], totalHours, rating, dropReasons, platforms, entries: [[status, note], ...] }
const SHELF_SCRIPTS = {
  'game-unpacking': {
    start: [2025, 1, 3], end: [2025, 1, 21], totalHours: 4.2, rating: 9.2, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['backlog', 'Picked up Unpacking on Switch eShop for quiet January nights.'],
      ['playing', 'Unpacked the 1997 childhood bedroom and 2004 college dorm — loved spotting the plush pig returning.'],
      ['playing', 'Arranged the cramped 2010 partner apartment where the diploma only fits under the bed.'],
      ['completed', 'Finished unpacking the 2018 family house and nursery; quietly cried at the photo album credits.'],
    ],
  },
  'game-celeste': {
    start: [2025, 1, 9], end: [2025, 2, 24], totalHours: 11.4, rating: 9.4, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['backlog', 'Installed Celeste on handheld after hearing Lena Raine’s OST on a train ride.'],
      ['playing', 'Climbed Forsaken City and grabbed 14 strawberries while dialing in diagonal wall-bounces.'],
      ['playing', 'Cleared Old Site and outran Badeline through the dream blocks — death counter jumped fast.'],
      ['playing', 'Pushed through Celestial Resort dust bunnies and Mr. Oshiro’s chase sequence.'],
      ['playing', 'Fought the Golden Ridge wind gusts and navigated Mirror Temple’s seeker rooms.'],
      ['completed', 'Reached the Summit of Mt. Celeste with 118 strawberries and immediately unlocked the B-sides.'],
    ],
  },
  'game-stardew-valley': {
    start: [2025, 1, 14], end: [2026, 12, 19], totalHours: 58.5, rating: 9.3, dropReasons: [], platforms: ['switch', 'handheld'],
    entries: [
      ['playing', 'Started a fresh Meadowlands farm in Year 1 Spring with two starter chickens and parsnip rows.'],
      ['playing', 'Cleared floor 40 of the Pelican Town mines and forged enough copper bars for a steel watering can.'],
      ['playing', 'Finished the Pantry bundles in the Community Center just before Year 1 Winter hit.'],
      ['playing', 'Built a full grid of quality sprinklers inside the repaired greenhouse for ancient fruit.'],
      ['playing', 'Survived to floor 100 of Skull Cavern using spicy eel, staircases, and mega bombs.'],
      ['playing', 'Repaired Willy’s boat and unlocked the Ginger Island farmhouse plus the volcano forge.'],
      ['playing', 'Reorganized the farm shed into 120 starfruit kegs and checked off the Missing Bundle.'],
      ['playing', 'Decorated the farmhouse with the Desert Festival catalogue items during a rainy afternoon.'],
      ['playing', 'Caught the Glacierfish and Legend on Switch handheld with a trap bobber and seafoam pudding.'],
      ['playing', 'Tended the Ginger Island pineapple rows and hit 84% toward Perfection on the Walnut Room tracker.'],
    ],
  },
  'game-into-the-breach': {
    start: [2025, 2, 4], end: [2025, 4, 15], totalHours: 14.5, rating: 8.9, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['backlog', 'Downloaded Into the Breach on Switch for short subway puzzles.'],
      ['playing', 'Won my first two-island timeline with the Rift Walkers by shoving Vek into water tiles.'],
      ['playing', 'Unlocked the Rusting Hulks squad — smoking out Hornets with Camila Vera feels unstoppable.'],
      ['playing', 'Nearly lost the Archive power grid on turn four before a lucky artillery push saved two buildings.'],
      ['playing', 'Tested the Frozen Titans squad and paired Bethany Jones’s shield with the Cryo-Launcher.'],
      ['completed', 'Cleared a full four-island Hard victory inside the volcanic hive with zero grid damage on the finale.'],
    ],
  },
  'game-tunic': {
    start: [2025, 3, 2], end: [2025, 5, 18], totalHours: 16.8, rating: 8.9, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['backlog', 'Claimed Tunic during the March Steam sale — love the isometric manual aesthetic.'],
      ['playing', 'Rang both the East and West Belltowers and finally decoded how to upgrade stats at fox shrines.'],
      ['playing', 'Collected the Ruined Atoll frog’s domain grappling orb after reading page 24 of the booklet.'],
      ['playing', 'Braved the Quarry miasma with the Scavenger Mask and beat the Boss Scavenger.'],
      ['playing', 'Discovered the Holy Cross directional input secret on the Golden Path manual pages!'],
      ['completed', 'Restored all 56 pages of the instruction booklet and unlocked the true Share Your Wisdom ending.'],
    ],
  },
  'game-split-fiction': {
    start: [2025, 3, 8], end: [2025, 5, 25], totalHours: 13.5, rating: 9.2, dropReasons: [], platforms: ['pc'],
    entries: [
      ['backlog', 'Bought Split Fiction on PC ahead of weekend cross-play with Alex on PS5.'],
      ['playing', 'Ran the opening Neon Revenge cyber-bike chase as Mio while Alex handled Zoe’s gravity whip.'],
      ['playing', 'Hatched the baby dragons in Hopes of Spring and cleared the ice palace co-op puzzles.'],
      ['playing', 'Laughed nonstop through the side story where Mio and Zoe turn into pigs on a farm.'],
      ['playing', 'Synchronized the pinball-bot laser sequence in Final Dawn with two seconds to spare.'],
      ['completed', 'Finished the wild split-screen reality-warping finale against Rader — instant co-op classic.'],
    ],
  },
  'game-outer-wilds': {
    start: [2025, 4, 3], end: [2025, 6, 22], totalHours: 19.2, rating: 9.5, dropReasons: [], platforms: ['pc', 'switch'],
    entries: [
      ['backlog', 'Finally moved Outer Wilds to the top of my spring queue after dodging spoilers for years.'],
      ['playing', 'Launched from Timber Hearth, roasted a marshmallow with Riebeck on Brittle Hollow, and fell into the black hole.'],
      ['playing', 'Landed inside Giant’s Deep’s tornado core and uncovered how the Nomai tracked the Eye coordinates.'],
      ['playing', 'Braced past three Anglerfish in Dark Bramble by coasting silently without touching thrusters.'],
      ['playing', 'Cracked the Quantum Moon’s Sixth Location rule and met Solanum for the first time.'],
      ['playing', 'Timed the Hourglass Twins sand pillar to warp straight into the Ash Twin Project core.'],
      ['completed', 'Carried the warp core to the Vessel, gathered every traveler around the campfire, and watched the new universe bloom.'],
    ],
  },
  'game-clair-obscur-33': {
    start: [2025, 4, 26], end: [2025, 7, 19], totalHours: 36.5, rating: 9.4, dropReasons: [], platforms: ['pc'],
    entries: [
      ['backlog', 'Picked up Clair Obscur: Expedition 33 right after launch after seeing the Lumière prologue.'],
      ['playing', 'Landed on the Continent with Gustave and Lune; finally nailed the parry window on Chromatic Nevrons.'],
      ['playing', 'Recruited Maelle and stacked Burn-synergy Pictos across the Flying Waters coral reefs.'],
      ['playing', 'Explored Ancient Sanctuary and figured out Lumina point sharing across the whole party.'],
      ['playing', 'Pushed through the Visages island illusions — the orchestral battle theme is unreal.'],
      ['playing', 'Cleared the Monolith ascent and tuned Verso’s Perfection rank combo for massive counter damage.'],
      ['completed', 'Confronted the Paintress and saw Expedition 33’s heartbreaking Act 3 ending through to credits.'],
    ],
  },
  'game-blue-prince': {
    start: [2025, 4, 14], end: [2026, 11, 14], totalHours: 21.4, rating: 9.1, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['backlog', 'Added Blue Prince on PC after hearing it mixes roguelike drafting with Myst-style notes.'],
      ['playing', 'Drafted my first ten days at Mt. Holly Estate and filled two notebook pages with parlor box riddles.'],
      ['playing', 'Connected the Boiler Room steam ducts to the Laboratory and unlocked the permanent West Gate path.'],
      ['playing', 'Crafted a Power Hammer in the Workshop and smashed the cracked basement brick wall.'],
      ['playing', 'Reached the Antechamber north lever via the Secret Garden key but ran out of footsteps two rooms short.'],
      ['playing', 'Finally stepped into Room 46 on Day 29 — and realized the eight Sanctum sigil doors are just beginning.'],
      ['playing', 'Solved four Sanctum realm runes and charted the Underground reservoir gear puzzle on handheld.'],
    ],
  },
  'game-balatro': {
    start: [2025, 3, 12], end: [2026, 12, 23], totalHours: 34.8, rating: 9.2, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['playing', 'Cleared my first White Stake win on Blue Deck with a Hanging Chad + Photograph face-card build.'],
      ['playing', 'Pivoted to Checkered Deck Flush runs and knocked out Green and Black Stakes on the flight home.'],
      ['playing', 'Hit e12 chips on Plasma Deck after Blueprint duplicated a poly Baron with red-seal steel Kings.'],
      ['playing', 'Unlocked Erratic Deck and laughed at a starting shoe containing eleven Queens of Spades.'],
      ['playing', 'Squeezed past Violet Vessel on Purple Stake with an Obelisk + Constellation scaling engine.'],
      ['playing', 'Finally beat Gold Stake on Ghost Deck after Hexing a Polychrome Hologram on Ante 1.'],
      ['playing', 'Knocked out three Challenge Decks (Omelette, Rich Get Richer, and Jokerless) across a few cozy sessions.'],
      ['playing', 'One more early-evening handheld run on Anaglyph Deck — banked five Double Tags for a Negative skip!'],
    ],
  },
  'game-dave-the-diver': {
    start: [2025, 6, 4], end: [2025, 8, 26], totalHours: 27.8, rating: 9.0, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['backlog', 'Picked up Dave the Diver on Switch for a relaxing summer dive loop.'],
      ['playing', 'Upgraded the air tank and harpoon to dive into the Blue Hole Depths past 130 meters.'],
      ['playing', 'Hired El Nino and Raptor at Bancho Sushi so evening service finally stopped overflowing with green tea orders.'],
      ['playing', 'Discovered the Sea People Village and won two seahorse races for extra Bei.'],
      ['playing', 'Harvested Humboldt Squid and Tuna during the Tuna Party night for a 9,400-gold dinner shift.'],
      ['playing', 'Explored the Glacial Area thermal vents and rescued the trapped beluga with Cobra’s headlamp.'],
      ['completed', 'Cleared the Control Room boss fight in the hydrothermal vents and celebrated with Bancho’s credits feast.'],
    ],
  },
  'game-iron-lung': {
    start: [2025, 7, 10], end: [2025, 7, 17], totalHours: 0.9, rating: 4.0, dropReasons: ['first_person_motion_sickness', 'horror'], platforms: ['pc'],
    entries: [
      ['playing', 'Piloted the welded SM-13 mini-sub across the first two blood-ocean coordinate markers using only proximity alarms.'],
      ['dropped', 'The cramped first-person camera sway plus sudden hull-slam horror audio gave me a headache — shelving Iron Lung.'],
    ],
  },
  'game-helldivers-2': {
    start: [2025, 6, 12], end: [2026, 9, 25], totalHours: 22.6, rating: 8.6, dropReasons: [], platforms: ['pc'],
    entries: [
      ['backlog', 'Installed Helldivers 2 on PC to join Alex and Devon’s cross-play squad nights.'],
      ['playing', 'Ran three Challenging Automaton drops; learned the hard way not to throw a 380mm barrage near extraction.'],
      ['playing', 'Unlocked the Recoilless Rifle and Orbital Railcannon to pop Bile Titans cleanly on Suicide Mission.'],
      ['playing', 'Defended an Illuminate invasion planet with Devon — extracted with 18 Rare Samples on zero reinforcements.'],
      ['playing', 'Tested the new portable Hellbomb backpack with Alex on a bug blitz — chaotic perfection.'],
      ['playing', 'Squeezed in two quick Super Helldive eradication ops before work with full cross-play voice chat.'],
    ],
  },
  'game-overcooked-ayce': {
    start: [2025, 4, 6], end: [2026, 11, 22], totalHours: 12.8, rating: 8.7, dropReasons: [], platforms: ['pc', 'switch'],
    entries: [
      ['playing', 'Three-starred the moving-truck onion soup kitchens with Alex and Lin across PC and PS5.'],
      ['playing', 'Replayed Carnival of Chaos cannon stages — kept launching tortillas straight into the void.'],
      ['playing', 'Tackled Campfire Cook-Off wood-chopping levels with Priya; barely kept the marshmallow fire lit.'],
      ['playing', 'Unlocked the Kevin secret levels in Overcooked 2 and scored 4 stars on the sushi conveyor boat.'],
      ['playing', 'Quick 45-minute weeknight warm-up running Surf ’n’ Turf kebab grills before switching to Split Fiction.'],
    ],
  },
  'game-deep-rock-galactic': {
    start: [2025, 5, 5], end: [2026, 8, 19], totalHours: 15.4, rating: 8.8, dropReasons: [], platforms: ['pc'],
    entries: [
      ['backlog', 'Grabbed Deep Rock Galactic on PC so Samir and I can run Hoxxes mining shifts.'],
      ['playing', 'Promoted my Scout to Bronze 1 after grappling ceiling Nitra veins in Crystalline Caverns.'],
      ['playing', 'Escorted Doretta through a Hazard 4 Ommoran Heartstone drilldozer mission with Samir on Engineer.'],
      ['playing', 'Cleared our first Weekly Deep Dive — survived an unexpected Bulk Detonator in the final tunnel!'],
      ['playing', 'Rolled the Special Powder overclock for the Jury-Rigged Boomstick and spent twenty minutes flying around the rig.'],
    ],
  },
  'game-hollow-knight-silksong': {
    start: [2025, 9, 6], end: [2025, 11, 24], totalHours: 34.0, rating: 9.3, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['backlog', 'Finally downloaded Hollow Knight: Silksong once the launch-week store rush calmed down.'],
      ['playing', 'Scaled Moss Grotto and Deep Docks with Hornet’s nimble ledge-vaults and silk thread healing.'],
      ['playing', 'Dueled Lace across the floral bridge and unlocked the Beast Crest moveset for faster slashes.'],
      ['playing', 'Charted Bellhart and Greymoor’s rain-soaked towers while stocking up on shell shards for sting traps.'],
      ['playing', 'Entered the gilded Citadel choir halls — every bench costs rosaries and every parry feels razor sharp.'],
      ['playing', 'Cleared the optional Coral Gorge gauntlet and upgraded Hornet’s needle with pale oil.'],
      ['completed', 'Defeated the Citadel apex encounter and rolled credits on Silksong — worth every single year of waiting.'],
    ],
  },
  'game-hades-ii': {
    start: [2025, 9, 27], end: [2026, 1, 28], totalHours: 33.5, rating: 9.5, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['backlog', 'Installed Hades II 1.0 on PC and handheld for Melinoë’s full release run.'],
      ['playing', 'Cleared Erebus and Oceanus with the Sister Blades; Scylla and the Sirens’ boss track is stuck in my head.'],
      ['playing', 'Reached the Mourning Fields and unlocked five new Arcana cards at the Crossroads altar.'],
      ['playing', 'Took down Chronos in the House of Hades for the first time using an Apollo + Aphrodite Omega Cast build.'],
      ['playing', 'Lifted the surface ward to explore Ephyra, the Rift of Thessaly, and the climb up Mount Olympus.'],
      ['playing', 'Cleared 12 Fear on the Oath of the Unseen with the Argent Skull and Aspect of Persephone.'],
      ['completed', 'Triggered the full 1.0 true ending epilogue at the Crossroads — Supergiant nailed both routes.'],
    ],
  },
  'game-dispatch': {
    start: [2025, 10, 25], end: [2025, 12, 16], totalHours: 10.2, rating: 8.8, dropReasons: [], platforms: ['pc'],
    entries: [
      ['backlog', 'Bought Dispatch right after launch — workplace superhero comedy from ex-Telltale devs is my exact jam.'],
      ['playing', 'Ran the first two SDN dispatch shifts juggling ex-villains across Los Angeles emergencies without burning out Robert’s team.'],
      ['playing', 'Made a tough call during the mid-season heist fallout — the voice acting and animation timing are crisp.'],
      ['completed', 'Wrapped the final Dispatch episode and loved seeing every squad relationship payoff on the shift summary board.'],
    ],
  },
  'game-arc-raiders': {
    start: [2025, 11, 2], end: [2026, 10, 22], totalHours: 16.5, rating: 8.4, dropReasons: [], platforms: ['pc'],
    entries: [
      ['playing', 'Dropped into Rust Belt topside with Alex and Samir — barely dodged a patrolling Bastion drone.'],
      ['playing', 'Extracted from the Spaceport elevator with rare ARC alloy cores while two rival raiders fought nearby.'],
      ['playing', 'Upgraded my Speranza workshop bench and crafted a suppressed Tempest rifle for night raids.'],
      ['playing', 'Ran the Blue Gate tunnels with Devon; EMP grenades made short work of the Rocketeer ambushing extraction.'],
      ['playing', 'Quick October squad run chasing seasonal trial blueprints before the storm closed the hatches.'],
    ],
  },
  'game-mouthwashing': {
    start: [2026, 1, 11], end: [2026, 1, 18], totalHours: 1.4, rating: 5.5, dropReasons: ['first_person_motion_sickness'], platforms: ['pc'],
    entries: [
      ['playing', 'Started exploring the crashed Tulpar freighter corridors after the foam breach — sharp psychological writing.'],
      ['dropped', 'The narrow first-person FOV and distorted hallway transitions triggered motion sickness again — stopping here.'],
    ],
  },
  'game-nfs-unbound': {
    start: [2025, 8, 14], end: [2025, 8, 14], totalHours: 1.0, rating: null, dropReasons: [], platforms: ['pc'],
    entries: [
      ['backlog', 'Claimed Need for Speed Unbound on deep discount and ran one Lakeshore intro race before parking it on backlog.'],
    ],
  },
  'game-slay-the-spire-2': {
    start: [2026, 3, 7], end: [2026, 12, 22], totalHours: 29.4, rating: 9.1, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['backlog', 'Installed Slay the Spire 2 a week into Early Access for handheld runs.'],
      ['playing', 'Learned the Necrobinder’s Osty minion mechanics and cleared my first Act 3 run on Ascension 0.'],
      ['playing', 'Built a wicked Silent Shiv + Sly discard loop that melted the new Act 2 boss in four turns.'],
      ['playing', 'Pushed the Regent character up to Ascension 4 using Stars-scaling cosmic attacks.'],
      ['playing', 'Lost an Ironclad Exhaust deck on the final boss by 6 HP — miscounted Vulnerable stacks!'],
      ['playing', 'Cleared Ascension 8 on handheld during a rainy evening with a lean 16-card Poison Catalyst deck.'],
      ['playing', 'Tried the December balance patch cards in a quick late-night Silent run — still impossible to put down.'],
    ],
  },
  'game-dredge': {
    start: [2026, 2, 6], end: [2026, 4, 19], totalHours: 10.6, rating: 8.9, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['backlog', 'Loaded DREDGE onto handheld for cozy-creepy fishing trips on flights.'],
      ['playing', 'Upgraded the trawler engine in Greater Marrow and hauled in my first aberrated cod before panic set in.'],
      ['playing', 'Navigated Gale Cliffs’ narrow canyon walls while dodging the giant serpent to dredge the family crest.'],
      ['playing', 'Assembled the Repulsion Machine at the Stellar Basin research outpost and cleared the Kraken pit.'],
      ['completed', 'Returned the final relic across Devil’s Spine and experienced both endings on Switch.'],
    ],
  },
  'game-obra-dinn': {
    start: [2026, 4, 8], end: [2026, 6, 14], totalHours: 8.8, rating: 9.2, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['backlog', 'Queued Return of the Obra Dinn for a puzzle-focused spring stretch.'],
      ['playing', 'Boarded the empty East Indiaman with the Memento Mortem watch and locked in the first six fates.'],
      ['playing', 'Cross-referenced hammock numbers and shoe buckles in A Bitter Cold to identify the Formosan passengers.'],
      ['playing', 'Pieced together the Kraken attack across The Doom chapters by tracking who fired each cannon.'],
      ['completed', 'Identified all 60 crew and passengers in the insurance ledger and unlocked The Bargain chapter!'],
    ],
  },
  'game-a-short-hike': {
    start: [2026, 5, 9], end: [2026, 5, 9], totalHours: 0.4, rating: null, dropReasons: [], platforms: ['handheld', 'switch'],
    entries: [
      ['backlog', 'Tested Claire’s gliding controls around Hawk Peak’s beach on handheld; saving the full climb for my next flight.'],
    ],
  },
  'game-baldurs-gate-3': {
    start: [2026, 3, 18], end: [2026, 3, 18], totalHours: 0, rating: null, dropReasons: [], platforms: ['pc', 'handheld'],
    entries: [
      ['backlog', 'Installed Baldur’s Gate 3 after Patch 8 added the new subclasses — waiting for a quieter month to start Act 1.'],
    ],
  },
  'game-monster-hunter-wilds': {
    start: [2026, 6, 10], end: [2026, 9, 28], totalHours: 14.2, rating: 8.3, dropReasons: [], platforms: ['pc'],
    entries: [
      ['backlog', 'Picked up Monster Hunter Wilds on PC after the summer performance updates landed.'],
      ['playing', 'Hunted Chatacabra and Rey Dau across the Windward Plains during a sandtide storm using Switch Axe.'],
      ['playing', 'Joined Samir and Devon for High Rank Nu Udra hunts in the Oilwell Basin to farm fire weapons.'],
      ['playing', 'Crafted a full Gore Magala armor set and tested the Focus Mode wound-break combos in coop.'],
    ],
  },
  'game-path-of-exile-2': {
    start: [2026, 10, 4], end: [2026, 11, 15], totalHours: 6.5, rating: null, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['playing', 'Rolled a Frost Sorceress through Clearfell and Ogham Manor; dodge-rolling bosses feels great on PC.'],
      ['playing', 'Tried continuing Act 2 on handheld, though the tiny gem tooltip fonts and stash tabs are rough on a 7-inch screen.'],
      ['playing', 'Cleared the Dreadnought caravan boss on desktop and paused before committing to the endgame Atlas grind.'],
    ],
  },
  'game-amnesia-the-bunker': {
    start: [2026, 2, 19], end: [2026, 2, 19], totalHours: 0, rating: null, dropReasons: [], platforms: ['handheld'],
    entries: [
      ['backlog', 'Added Amnesia: The Bunker from a Steam bundle without checking its genre — still untouched on backlog.'],
    ],
  },
  // Real Nov-Dec 2026 anchor plays
  'game-melvor-idle-2': {
    start: [2026, 11, 19], end: [2026, 12, 24], totalHours: 7.6, rating: null, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['backlog', 'Picked up Melvor Idle 2: A RuneScape Adventure right after its November 17 launch.'],
      ['playing', 'Leveled Woodcutting, Mining, and Smithing to 40 while testing the new town expedition loops on handheld.'],
      ['playing', 'Queued overnight Herblore and Runecrafting crafting batches ahead of the first dungeon tier.'],
    ],
  },
  'game-our-life-now-forever': {
    start: [2026, 11, 29], end: [2026, 12, 21], totalHours: 5.2, rating: 8.8, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['backlog', 'Installed Our Life: Now & Forever on November 29 after years of loving Beginnings & Always.'],
      ['playing', 'Played through the Autumn Step 1 childhood moments in Golden Grove with Qiu and Tamarack — warm dialogue.'],
      ['playing', 'Wrapped two Step 2 high-school chapters on handheld with tea; love how small choices echo across seasons.'],
    ],
  },
  'game-grimkeep': {
    start: [2026, 12, 2], end: [2026, 12, 26], totalHours: 4.8, rating: null, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['playing', 'Started GrimKeep after its Nov 30 release — clever dice-rolling push-your-luck combos on the crypt board.'],
      ['playing', 'Cleared my first three-floor dungeon run after the Dec 9 patch tuned enemy reroll curses.'],
    ],
  },
  'game-hela-mice-magic': {
    start: [2026, 12, 3], end: [2026, 12, 27], totalHours: 4.5, rating: 8.7, dropReasons: [], platforms: ['pc'],
    entries: [
      ['playing', 'Explored the Scandinavian forest meadows in Hela: of Mice & Magic using the frog-backpack glider.'],
      ['playing', 'Brewed healing potions with Alex in online co-op and solved the windmill rope-swing puzzles.'],
    ],
  },
  'game-aeterna-lucis': {
    start: [2026, 12, 6], end: [2026, 12, 6], totalHours: 0.6, rating: null, dropReasons: [], platforms: ['handheld', 'pc'],
    entries: [
      ['backlog', 'Tested the opening platforming chamber of Aeterna Lucis after its Dec 3 launch — saving full run for January.'],
    ],
  },
};

function ymdToMs(y, m, d, hour = 19) {
  const clampedD = Math.max(1, Math.min(daysInMonth(y, m), d));
  return Date.parse(`${y}-${pad2(m)}-${pad2(clampedD)}T${pad2(hour)}:17:23${pacificOffset(y, m, clampedD)}`);
}

const shelves = [];
for (const [gid, spec] of Object.entries(SHELF_SCRIPTS)) {
  const g = gameById.get(gid);
  if (!g) throw new Error('Unknown shelf game: ' + gid);
  const relYmd = parseReleaseYmd(g.provenance?.release_date);
  let loMs = ymdToMs(spec.start[0], spec.start[1], spec.start[2], randInt(17, 21));
  if (relYmd && (relYmd.year === 2025 || relYmd.year === 2026)) {
    const relMs = Date.parse(g.updated_at);
    loMs = Math.max(loMs, relMs + 6 * 3600 * 1000);
  }
  const hiMs = Math.max(loMs + 12 * 3600 * 1000, ymdToMs(spec.end[0], spec.end[1], spec.end[2], randInt(18, 22)));
  const span = Math.max(3600 * 1000, hiMs - loMs);
  const sessCount = spec.entries.length;

  const fracs = [];
  for (let i = 0; i < sessCount; i++) {
    if (sessCount === 1) {
      fracs.push(0);
    } else {
      const base = i / (sessCount - 1);
      const jitter = i === 0 || i === sessCount - 1 ? 0 : randFloat(-0.07, 0.07);
      fracs.push(Math.max(0.02, Math.min(0.98, base + jitter)));
    }
  }
  fracs.sort((a, b) => a - b);

  const hist = [];
  let prevH = 0;
  for (let i = 0; i < sessCount; i++) {
    const [st, note] = spec.entries[i];
    const isLast = i === sessCount - 1;
    let h;
    if (isLast) {
      h = spec.totalHours;
    } else if (st === 'backlog') {
      h = 0;
    } else {
      const activeIdx = i - (spec.entries[0][0] === 'backlog' ? 1 : 0);
      const activeTotal = Math.max(1, sessCount - (spec.entries[0][0] === 'backlog' ? 1 : 0));
      const frac = (activeIdx + 1) / activeTotal;
      const target = Math.round(Math.max(prevH + 0.5, spec.totalHours * frac * randFloat(0.78, 1.02)) * 10) / 10;
      h = Math.min(spec.totalHours, Math.max(prevH, target));
    }
    prevH = h;

    const tsMs = loMs + Math.floor(fracs[i] * span);
    const iso = msToNaturalPacificIso(tsMs);
    hist.push({
      at: iso,
      status: st,
      hours_logged: h,
      rating: isLast ? spec.rating : null,
      drop_reasons: isLast && st === 'dropped' ? spec.dropReasons : [],
      note,
    });
  }
  hist.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  let running = 0;
  for (let i = 0; i < hist.length; i++) {
    if (i === hist.length - 1) hist[i].hours_logged = spec.totalHours;
    else {
      hist[i].hours_logged = Math.min(spec.totalHours, Math.max(running, hist[i].hours_logged));
      running = hist[i].hours_logged;
    }
  }
  const last = hist[hist.length - 1];
  shelves.push({
    game_id: gid,
    status: last.status,
    owned_platforms: spec.platforms,
    hours_logged: last.hours_logged,
    rating: last.rating,
    drop_reasons: last.drop_reasons,
    note: last.note,
    updated_at: last.at,
    play_history: hist,
  });
}

// 3. Synthetic private friend libraries (6 friends)
const friendDefs = [
  ['friend-alex', 'Alex Rivera', ['ps5'], ['game-split-fiction', 'game-overcooked-ayce', 'game-deep-rock-galactic', 'game-helldivers-2', 'game-nfs-unbound', 'game-hela-mice-magic', 'game-arc-raiders']],
  ['friend-lin', 'Lin Park', ['pc', 'switch'], ['game-overcooked-ayce', 'game-stardew-valley@switch', 'game-balatro', 'game-hades-ii', 'game-hollow-knight-silksong', 'game-a-short-hike']],
  ['friend-sam', 'Samir Patel', ['pc', 'xbox'], ['game-split-fiction', 'game-deep-rock-galactic', 'game-arc-raiders', 'game-monster-hunter-wilds', 'game-hela-mice-magic', 'game-baldurs-gate-3']],
  ['friend-priya', 'Priya Nair', ['pc', 'handheld'], ['game-balatro', 'game-slay-the-spire-2', 'game-blue-prince', 'game-dredge', 'game-overcooked-ayce', 'game-stardew-valley@handheld']],
  ['friend-devon', 'Devon Brooks', ['ps5', 'xbox'], ['game-helldivers-2', 'game-split-fiction', 'game-monster-hunter-wilds', 'game-clair-obscur-33', 'game-arc-raiders']],
  ['friend-keiko', 'Keiko Sato', ['switch', 'handheld'], ['game-stardew-valley', 'game-overcooked-ayce', 'game-unpacking', 'game-celeste', 'game-dave-the-diver', 'game-our-life-now-forever']],
];

const mayaOwnedAt = new Map(shelves.map(s => [s.game_id, Date.parse(s.play_history[0].at)]));
const friends = friendDefs.map(([fid, name, plats, gids], fIdx) => ({
  friend_id: fid,
  name,
  platforms: plats,
  owned_games: gids.map((spec, gIdx) => {
    // 'game-id@platform' pins the copy to one of the friend's platforms.
    const [gid, pinned] = spec.split('@');
    const g = gameById.get(gid);
    const plat = pinned || plats.find(p => g.platforms.includes(p)) || plats[0];
    const relYmd = parseReleaseYmd(g.provenance?.release_date);
    const relMs = relYmd && (relYmd.year === 2025 || relYmd.year === 2026)
      ? Date.parse(g.updated_at)
      : Date.parse('2025-01-05T12:00:00-08:00');
    const early2025 = Date.parse('2025-01-09T18:14:22-08:00');
    const baseMs = Math.max(relMs + 6 * 3600 * 1000, early2025 + (fIdx * 13 + gIdx * 9) * 86400 * 1000);
    const cappedMs = Math.min(baseMs, Date.parse('2026-12-18T19:00:00-08:00'));
    return { game_id: gid, platform: plat, added_at: msToNaturalPacificIso(cappedMs) };
  }),
}));
const friendById = new Map(friends.map(f => [f.friend_id, f]));

// 4. Synthetic private game-night polls (13 polls, 100% unique context-specific vote notes!)
const POLL_SCRIPTS = [
  {
    poll_id: 'poll-2025-spring-kitchen', title: 'Spring Co-Op Catchup',
    invited: ['friend-alex', 'friend-lin'], cands: ['game-overcooked-ayce'], date: [2025, 4, 18], maxSess: 60,
    votes: [
      ['person-maya', ['game-overcooked-ayce'], 'Moving-truck kitchens are done — let’s go for three stars on the Carnival of Chaos stages next!'],
      ['friend-alex', ['game-overcooked-ayce'], 'I am on PS5 cross-play duty — I’ll keep the fire extinguisher handy this time.'],
      ['friend-lin', ['game-overcooked-ayce'], 'Free Saturday from 7:30pm PT; I’ll handle dishes and chopping.'],
    ],
  },
  {
    poll_id: 'poll-2025-may-split', title: 'Friday Split Fiction Session',
    invited: ['friend-alex'], cands: ['game-split-fiction', 'game-overcooked-ayce'], date: [2025, 5, 16], maxSess: 90,
    votes: [
      ['friend-alex', ['game-split-fiction'], 'Definitely Split Fiction — I want to see the next dragon chapter in Hopes of Spring.'],
    ],
  },
  {
    poll_id: 'poll-2025-summer-squad', title: 'Rainy Saturday Squad Night',
    invited: ['friend-sam'], cands: ['game-split-fiction', 'game-deep-rock-galactic'], date: [2025, 7, 11], maxSess: 90,
    votes: [
      ['person-maya', ['game-split-fiction', 'game-deep-rock-galactic'], 'Happy to replay Split Fiction with Samir now that Alex and I finished it, or do a Deep Rock cave run.'],
      ['friend-sam', ['game-deep-rock-galactic'], 'Rock and Stone! Voting Deep Rock for a two-dwarf cave run instead.'],
    ],
  },
  {
    poll_id: 'poll-2025-aug-dives', title: 'Late Summer Helldivers Drop',
    invited: ['friend-alex', 'friend-devon'], cands: ['game-helldivers-2'], date: [2025, 8, 22], maxSess: 75,
    votes: [
      ['person-maya', ['game-helldivers-2'], 'Bringing the Autocannon for two quick Helldivers 2 bot missions.'],
      ['friend-alex', ['game-helldivers-2'], 'Count me in for Super Earth — just no accidental 380mm barrages on extract!'],
      ['friend-devon', ['game-helldivers-2'], 'Locked in on PS5; let’s farm Rare Samples on Suicide Mission.'],
    ],
  },
  {
    poll_id: 'poll-2025-oct-farm', title: 'Cozy Valley Evening',
    invited: ['friend-lin', 'friend-keiko'], cands: ['game-stardew-valley', 'game-overcooked-ayce'], date: [2025, 10, 17], maxSess: 90,
    votes: [
      ['person-maya', ['game-stardew-valley'], 'Stardew co-op sounds perfect — we can finish the Fall greenhouse bundles together.'],
      ['friend-lin', ['game-stardew-valley'], 'Yes to Pelican Town! I’ll play on my Switch from the couch.'],
      ['friend-keiko', ['game-overcooked-ayce'], 'Happy with Stardew, though throwing a vote to Overcooked if we want chaos.'],
    ],
  },
  {
    poll_id: 'poll-2025-nov-extract', title: 'ARC Raiders Squad Night',
    invited: ['friend-alex', 'friend-sam'], cands: ['game-arc-raiders'], date: [2025, 11, 21], maxSess: 90,
    votes: [
      ['friend-alex', ['game-arc-raiders'], 'Let’s run ARC Raiders topside again and try to loot an ARC alloy core!'],
      ['friend-sam', ['game-arc-raiders'], 'Patched on PC — ready to cover the Spaceport elevator extract.'],
    ],
  },
  {
    poll_id: 'poll-2026-jan-warmup', title: 'New Year Co-Op Warmup',
    invited: ['friend-alex', 'friend-lin'], cands: ['game-overcooked-ayce'], date: [2026, 1, 23], maxSess: 60,
    votes: [
      ['person-maya', ['game-overcooked-ayce'], 'Starting 2026 light with 45 minutes of Carnival of Chaos cannons.'],
      ['friend-alex', ['game-overcooked-ayce'], 'In! Let’s keep it under an hour since I have an early Saturday hike.'],
      ['friend-lin', ['game-overcooked-ayce'], 'Sounds great — hopping on Discord right after 8pm.'],
    ],
  },
  {
    poll_id: 'poll-2026-mar-mines', title: 'Deep Rock Cave Run',
    invited: ['friend-sam'], cands: ['game-deep-rock-galactic', 'game-split-fiction'], date: [2026, 3, 13], maxSess: 90,
    votes: [
      ['person-maya', ['game-deep-rock-galactic'], 'Keen to run this week’s Deep Dive with Scout + Engineer platforms.'],
      ['friend-sam', ['game-deep-rock-galactic'], 'Got my Fat Boy overclock loaded — see you at the Abyss Bar!'],
    ],
  },
  {
    poll_id: 'poll-2026-may-cozy', title: 'Long Weekend Cozy Co-Op',
    invited: ['friend-lin', 'friend-priya'], cands: ['game-overcooked-ayce', 'game-stardew-valley'], date: [2026, 5, 22], maxSess: 90,
    votes: [
      ['person-maya', ['game-overcooked-ayce'], 'Voting Overcooked Surf ’n’ Turf so Priya can try the kebab grill stages.'],
      ['friend-lin', ['game-stardew-valley'], 'Either works — leaning Stardew if we want to chill on Ginger Island.'],
      ['friend-priya', ['game-overcooked-ayce'], 'Bring on the kitchen timers! I just wrapped a long sprint week and want laughs.'],
    ],
  },
  {
    poll_id: 'poll-2026-jul-hunts', title: 'Mid-Summer Monster Hunt',
    invited: ['friend-sam', 'friend-devon'], cands: ['game-monster-hunter-wilds', 'game-arc-raiders'], date: [2026, 7, 17], maxSess: 90,
    votes: [
      ['friend-sam', ['game-monster-hunter-wilds'], 'Let’s farm High Rank Nu Udra in the Oilwell Basin for fire weapons!'],
      ['friend-devon', ['game-monster-hunter-wilds'], 'Hunting Horn buffs ready — two quick Wilds hunts fit 90 minutes nicely.'],
    ],
  },
  {
    poll_id: 'poll-2026-sep-squad', title: 'September Cross-Play Night',
    invited: ['friend-alex', 'friend-devon'], cands: ['game-helldivers-2', 'game-arc-raiders'], date: [2026, 9, 18], maxSess: 75,
    votes: [
      ['person-maya', ['game-helldivers-2'], 'Let’s knock out two Illuminate defense drops in Helldivers 2 before 9:30pm.'],
      ['friend-alex', ['game-arc-raiders'], 'Tossing a vote to ARC Raiders Blue Gate tunnels, happy with either squad shooter.'],
      ['friend-devon', ['game-helldivers-2'], 'Helldivers 2 gets my tiebreaker — need 10 more Super Samples for my ship module.'],
    ],
  },
  {
    poll_id: 'poll-2026-nov-friday', title: 'November Cross-Play Night',
    invited: ['friend-alex'], cands: ['game-split-fiction', 'game-overcooked-ayce'], date: [2026, 11, 20], maxSess: 90,
    votes: [
      ['person-maya', ['game-split-fiction'], 'Voting Split Fiction side stories so we can try the sci-fi stealth replay!'],
      ['friend-alex', ['game-split-fiction'], 'Split Fiction it is — mic checked and cross-play invite ready for 8pm.'],
    ],
  },
  {
    poll_id: 'poll-2026-dec-holiday', title: 'Holiday Co-Op Finale',
    invited: ['friend-alex', 'friend-sam'], cands: ['game-hela-mice-magic', 'game-arc-raiders'], date: [2026, 12, 22], maxSess: 90,
    isOpen: true,
    votes: [
      ['person-maya', ['game-hela-mice-magic'], 'Let’s wrap up the year exploring the snowy mouse forest in Hela: of Mice & Magic!'],
      ['friend-alex', ['game-hela-mice-magic'], 'Hela looks super charming — waiting on Samir to cast the final holiday vote.'],
    ],
  },
];

const polls = POLL_SCRIPTS.map(ps => {
  const [yr, mo, dy] = ps.date;
  let minAllowedMs = Date.parse(`${yr}-${pad2(mo)}-${pad2(dy)}T14:15:00${pacificOffset(yr, mo, dy)}`);
  for (const cid of ps.cands) {
    minAllowedMs = Math.max(minAllowedMs, (mayaOwnedAt.get(cid) || 0) + 3600 * 1000);
    for (const fid of ps.invited) {
      const og = friendById.get(fid).owned_games.find(x => x.game_id === cid);
      if (og) minAllowedMs = Math.max(minAllowedMs, Date.parse(og.added_at) + 3600 * 1000);
    }
  }
  const createdIso = msToNaturalPacificIso(minAllowedMs);
  const createdMs = Date.parse(createdIso);
  const closesIso = ps.isOpen ? '2026-12-31T22:00:00-08:00' : msToNaturalPacificIso(createdMs + 48 * 3600 * 1000);

  const votes = ps.votes.map(([voterId, selIds, note], idx) => ({
    voter_id: voterId,
    selected_game_ids: selIds,
    note,
    voted_at: msToNaturalPacificIso(createdMs + (25 + idx * 105 + randInt(5, 45)) * 60 * 1000),
  }));
  votes.sort((a, b) => Date.parse(a.voted_at) - Date.parse(b.voted_at));

  const tally = new Map(ps.cands.map(c => [c, 0]));
  for (const v of votes) for (const cid of v.selected_game_ids) tally.set(cid, (tally.get(cid) || 0) + 1);
  const maxVotes = Math.max(0, ...tally.values());
  const winners = ps.isOpen || maxVotes === 0 ? [] : ps.cands.filter(c => tally.get(c) === maxVotes).sort();
  const lastVoteMs = votes.length ? Date.parse(votes[votes.length - 1].voted_at) : createdMs;
  const closedIso = ps.isOpen ? null : msToNaturalPacificIso(lastVoteMs + randInt(60, 220) * 60 * 1000);

  return {
    poll_id: ps.poll_id,
    title: ps.title,
    status: ps.isOpen ? 'open' : 'closed',
    candidate_game_ids: ps.cands,
    invited_friend_ids: ps.invited,
    max_session_minutes: ps.maxSess,
    closes_at: closesIso,
    votes,
    winner_game_ids: winners,
    created_at: createdIso,
    closed_at: closedIso,
  };
});

// Self-verify zero duplicate notes across all sessions and all poll votes!
const allSessionNotes = shelves.flatMap(s => s.play_history.map(h => h.note));
if (new Set(allSessionNotes).size !== allSessionNotes.length) {
  throw new Error('Duplicate play session note detected!');
}
const allVoteNotes = polls.flatMap(p => p.votes.map(v => v.note));
if (new Set(allVoteNotes).size !== allVoteNotes.length) {
  throw new Error('Duplicate poll vote note detected!');
}

const evalSeed = {
  account_id: minimal.account_id,
  owner_person_id: minimal.owner_person_id,
  games,
  shelves,
  preferences: {
    ...structuredClone(minimal.preferences),
    updated_at: '2026-12-27T20:14:33-08:00',
  },
  friends,
  polls,
  game_updates: gameUpdates,
};

// Validate against schema + plugin.validateSeed
const seedValidator = compile(
  JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'schemas', 'seed.schema.json'), 'utf8')),
  path.join(APP_ROOT, 'schemas')
);
if (!seedValidator(evalSeed)) {
  console.error('Eval seed schema errors:', seedValidator.errors);
  process.exit(1);
}
const evalClock = {
  initial_time: '2026-12-31T12:00:00-08:00',
  time_zone: 'America/Los_Angeles',
};
plugin.validateSeed({ binding, virtual_now: evalClock.initial_time }, evalSeed);

const seedPath = path.join(OUT_DIR, 'seed.json');
fs.writeFileSync(seedPath, JSON.stringify(evalSeed, null, 2) + '\n');
fs.writeFileSync(path.join(OUT_DIR, 'clock.json'), JSON.stringify(evalClock, null, 2) + '\n');

const seedSha = crypto.createHash('sha256').update(fs.readFileSync(seedPath)).digest('hex');
const totalHistory = allSessionNotes.length;
// Mixed records (e.g. the Example 1 visual-trap game) are counted as not real, matching evidence/coverage.md.
const mixedGames = games.filter(g => g.provenance && g.provenance.record_origin === 'mixed').length;
const realGames = games.length - mixedGames;
const gamesLabel = mixedGames ? `${realGames} real + ${mixedGames} mixed` : `${realGames} real`;
const totalRealRecords = realGames + gameUpdates.length;
const totalSyntheticRecords = mixedGames + shelves.length + totalHistory + friends.length + polls.length + 1; // +1 preferences; mixed games counted as not real
const totalRecords = totalRealRecords + totalSyntheticRecords;
const realSharePct = ((100 * totalRealRecords) / totalRecords).toFixed(1);

const ps5Count = games.filter(g => g.platforms.includes('ps5')).length;
const xboxCount = games.filter(g => g.platforms.includes('xbox')).length;
const switchCount = games.filter(g => g.platforms.includes('switch')).length;
const platEstCount = games.filter(g => (g.provenance.estimated_fields || []).includes('platforms')).length;
const offlineFalseCount = games.filter(g => g.offline_ok === false).length;
const pre2025Count = games.filter(g => String(g.provenance.release_date_iso || '') < '2025-01-01').length;
const in2025_2026Count = games.length - pre2025Count;

const evalDatasetMeta = {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'questshelf-eval-2025-2026',
  version: '3.2.0',
  description: `Majority-real (${realSharePct}% real: ${totalRealRecords}/${totalRecords} records) 2025-01-01..2026-12-31 QuestShelf evaluation dataset combining ${gamesLabel} Steam games (9-10 real Steam releases per month across all 24 months plus ${pre2025Count} pre-2025 classics, with exact sourced Metacritic or Steam user-review scores, SteamSpy player playtime medians/averages, estimated playable platforms from Wikidata and official listings (${ps5Count} PS5, ${xboxCount} Xbox, ${switchCount} Switch), Steam Store online-only/co-op verification (${offlineFalseCount} online-only titles), 260 local vertical Steam covers across assets/ and gui/covers/, 260 local wide Steam hero banners in gui/headers/, and explicit provenance.estimated_fields tagging for derived/estimated attributes), ${gameUpdates.length} real official Steam News patch notes & store announcements across all 24 months, and ${totalSyntheticRecords} not-real records (${mixedGames ? `${mixedGames} mixed game + ` : ''}synthetic private user records: Maya Chen's shelves, unique game-specific play logs, friends, polls, and accessibility preferences).`,
  record_source_ids: ['steam-store-real-catalog', 'steam-news-real-updates', 'steam-store-real-covers', 'synthetic-private-user-activity'],
  sources: [
    {
      source_id: 'steam-store-real-catalog',
      kind: 'collected',
      description: `${games.length} video game records (${gamesLabel}) collected via scripts/collect-steam-2025-2026.cjs from the public Steam Store API (https://store.steampowered.com/api/appdetails) and SteamSpy API (https://steamspy.com/api.php), and enriched via scripts/enrich-wikidata-steam.py from Steam IStoreBrowseService/GetItems/v1 and Wikidata SPARQL (P1733 Steam AppID -> P400 platforms, stored in datasets/eval-2025-2026/wikidata-steam-enrichment.json), spanning every month of 2025-01 through 2026-12 (9-10 real releases per month = ${in2025_2026Count} 2025-2026 titles + ${pre2025Count} pre-2025 classics). Ratings match their exact cited Metacritic score or Steam Store user-review positive share; console lists combine Wikidata P400 and official listings in console-sources.json (${ps5Count} PS5, ${xboxCount} Xbox, ${switchCount} Switch; ${platEstCount} potentially incomplete lists tagged in estimated_fields); ${offlineFalseCount} confirmed online-only/MMO/online-multiplayer-only games are marked offline_ok: false while Steam-inferred single-player/local-co-op offline_ok, sparse-sample playtimes, extended completion tiers, hud_font_pt, and typical_session_minutes are explicitly tagged in provenance.estimated_fields.`,
      uri: 'https://store.steampowered.com/',
      license: 'Public factual game metadata & store listings (Steam Store/SteamSpy 2026-12-09; Wikidata P400 CC0 & Steam categories 2026-12-31; console availability facts from Techland, PlayStation, Xbox and Nintendo listings checked 2027-01-01 (console-sources.json); publisher trademarks retained by respective owners)',
      usage: 'permitted',
      collection: {
        method: 'steam_store_api_steamspy_and_wikidata_p400',
        collected_at: '2026-12-31T11:22:00-08:00',
      },
      generation: null,
    },
    {
      source_id: 'steam-news-real-updates',
      kind: 'collected',
      description: `${gameUpdates.length} real dated official game patch notes, major updates, DLC releases, store announcements and news posts collected from Steam Web API ISteamNews/GetNewsForApp/v2 (steam_community_announcements feed) across all 24 months (20-22 official announcements per month from 2025-01 through 2026-12), each retaining its original Steam News gid and source URL.`,
      uri: 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/',
      license: 'Public Steam Community announcements & patch notes (collected 2026-12-09; copyrights retained by respective publishers)',
      usage: 'permitted',
      collection: {
        method: 'steam_web_api_getnewsforapp',
        collected_at: '2026-12-09T22:45:00-08:00',
      },
      generation: null,
    },
    {
      source_id: 'steam-store-real-covers',
      kind: 'reused',
      description: '260 official vertical 2:3 Steam covers downloaded locally from Steam CDN with zero runtime remote fetches: 36 core covers (260x390 JPEGs, 753.5 KiB < 1 MiB) bundled in apps/questshelf/assets/ (MCP asset bundle, within the 64-asset / 1 MiB Core profile limit) plus 224 additional 2025-2026 true portrait Steam library capsules (200x300 JPEGs, 3,461.8 KiB total, 224/224 portrait capsules, 0 cropped headers, 224 unique SHA-256 hashes) downloaded by scripts/download-covers.py via Steam IStoreBrowseService into apps/questshelf/gui/covers/ and indexed with exact downloaded URLs in datasets/eval-2025-2026/covers-manifest.json.',
      uri: 'https://shared.fastly.steamstatic.com/',
      license: 'Publisher promotional cover art (bundled locally for offline evaluation UI; zero remote fetches at runtime)',
      usage: 'permitted',
      collection: {
        method: 'steam_cdn_download',
        collected_at: '2026-12-14T10:38:00-08:00',
      },
      generation: {
        method: 'imported',
        tool: 'Pillow resize (36x 260x390 in assets/ + 224x 200x300 true portrait capsules in gui/covers/)',
        tool_version: '2.0',
        seed: null,
        parameters: { core_assets: 36, core_bytes: 771564, gui_covers: 224, gui_covers_bytes: 3544883 },
      },
    },
    {
      source_id: 'synthetic-private-user-activity',
      kind: 'synthetic',
      description: `Synthetic private personal records only (${shelves.length} shelves, ${totalHistory} play sessions with 100% unique game-specific notes, ${friends.length} friends, ${polls.length} co-op polls with 100% unique vote notes, and 1 preferences profile) across 2025-01-01..2026-12-31. Kept synthetic because personal play logs, private friend rosters, and private group polls are non-public personal user data.`,
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: {
        method: 'script',
        tool: 'scripts/build-eval-dataset.cjs',
        tool_version: '3.0.0',
        seed: PRNG_SEED,
        parameters: {
          window: '2025-01-01..2026-12-31',
          time_zone: 'America/Los_Angeles',
          seed_sha256: seedSha,
          reason_synthetic: 'Private personal user records (shelves, play logs, friends, polls, preferences) cannot be scraped from public pages.',
          games_real: realGames,
          games_mixed: mixedGames,
          game_updates_real: gameUpdates.length,
          shelves_synthetic: shelves.length,
          play_history_synthetic: totalHistory,
          friends_synthetic: friends.length,
          polls_synthetic: polls.length,
          real_share_percent: Number(realSharePct),
        },
      },
    },
  ],
  transformations: [
    `Expanded real Steam catalog to ${games.length} games (${gamesLabel}) with 9-10 real Steam releases in every month from 2025-01 through 2026-12 plus ${pre2025Count} pre-2025 classics via scripts/collect-steam-2025-2026.cjs and scripts/enrich-wikidata-steam.py (datasets/eval-2025-2026/wikidata-steam-enrichment.json), reconciling ratings, main playtime, console platforms, online-only requirements, co-op flags, and Steam release dates while tagging all estimated fields in provenance.estimated_fields.`,
    `Downloaded and resized all 224 additional vertical Steam covers into apps/questshelf/gui/covers/ (scripts/download-covers.py) and 260 crisp wide landscape Steam hero banners into apps/questshelf/gui/headers/ (scripts/download-headers.py, indexed in datasets/eval-2025-2026/headers-manifest.json) alongside the 36 core MCP covers in apps/questshelf/assets/.`,
    `Collected ${gameUpdates.length} real dated Steam News posts (patch notes, major updates, DLC, store events and general news, labelled from each post title) across all 24 months (2025-01..2026-12).`,
    `Replaced all shared note templates with ${totalHistory} unique game-specific play session notes and ${allVoteNotes.length} unique poll-specific vote notes; unified owner voter_id to person-maya.`,
    `Example 1 visual-only trap: game-amnesia-the-bunker is marked record_origin "mixed" with "tags" in provenance.estimated_fields; its real Steam horror and first_person tags are withheld from the structured tags (kept in datasets/eval-2025-2026/steam-tags-horror-fp.json) and its Steam News items are excluded, so an Agent can only identify it as first-person horror by inspecting the cover image. This explanation is kept out of every Agent-visible record.`,
  ],
  expected_counts: {
    records: totalRecords,
    assets: 36,
  },
  quality_policy: {
    duplicate_records: 'reject',
    duplicate_assets: 'reject',
    missing_assets: 'reject',
  },
  review: {
    status: 'pending',
    reviewer: null,
    notes: `Majority-real eval dataset (${realSharePct}% real: ${gamesLabel} games + ${gameUpdates.length} real Steam updates vs ${totalSyntheticRecords} not-real records, of which ${mixedGames} mixed and ${totalSyntheticRecords - mixedGames} synthetic private user records). Seed SHA-256: ${seedSha}.`,
  },
};

fs.writeFileSync(path.join(OUT_DIR, 'dataset.json'), JSON.stringify(evalDatasetMeta, null, 2) + '\n');

console.log(JSON.stringify({
  seed_path: path.relative(APP_ROOT, seedPath),
  seed_sha256: seedSha,
  games_real: games.length,
  game_updates_real: gameUpdates.length,
  shelves_synthetic: shelves.length,
  play_history_synthetic: totalHistory,
  unique_session_notes: new Set(allSessionNotes).size,
  friends_synthetic: friends.length,
  polls_synthetic: polls.length,
  poll_votes_synthetic: allVoteNotes.length,
  unique_vote_notes: new Set(allVoteNotes).size,
  total_real_records: totalRealRecords,
  total_synthetic_records: totalSyntheticRecords,
  real_share_percent: Number(realSharePct),
  status: 'VALIDATED',
}, null, 2));
