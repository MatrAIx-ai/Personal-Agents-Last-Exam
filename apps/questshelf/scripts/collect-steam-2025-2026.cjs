#!/usr/bin/env node
'use strict';

/**
 * Steam Store + SteamSpy + Steam News collector and provenance reconciler for
 * QuestShelf's 2025-01-01..2026-12-31 evaluation dataset.
 *
 * Modes:
 *   node scripts/collect-steam-2025-2026.cjs --reconcile  (default, offline)
 *     Reconciles datasets/eval-2025-2026/steam-collected-2025-2026.json,
 *     fixtures/minimal.json, and fixtures/seed-casual.json so every game's
 *     numeric rating and playtime fields strictly match their cited Steam /
 *     Metacritic / SteamSpy sources, attaches local cover paths & SHA-256
 *     from datasets/eval-2025-2026/covers-manifest.json, and explicitly lists
 *     every derived/estimated field in provenance.estimated_fields.
 *
 *   node scripts/collect-steam-2025-2026.cjs --live
 *     Re-queries the public Steam Store API (store.steampowered.com/api/appdetails),
 *     SteamSpy API (steamspy.com/api.php?request=appdetails), and Steam Web API
 *     (api.steampowered.com/ISteamNews/GetNewsForApp/v2/) for all 260 AppIDs
 *     present in the catalog and refreshes steam-collected-2025-2026.json.
 *     (After --live, run python3 scripts/download-covers.py and
 *      node scripts/build-eval-dataset.cjs to regenerate covers and seed.json.)
 */

const fs = require('node:fs');
const path = require('node:path');

const APP_ROOT = path.resolve(__dirname, '..');
const EVAL_DIR = path.join(APP_ROOT, 'datasets', 'eval-2025-2026');
const COLLECTED_PATH = path.join(EVAL_DIR, 'steam-collected-2025-2026.json');
const COVERS_MANIFEST_PATH = path.join(EVAL_DIR, 'covers-manifest.json');
const STEAM_TAGS_PATH = path.join(EVAL_DIR, 'steam-tags-horror-fp.json');
const MINIMAL_PATH = path.join(APP_ROOT, 'fixtures', 'minimal.json');
const CASUAL_PATH = path.join(APP_ROOT, 'fixtures', 'seed-casual.json');

const USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) QuestShelfDatasetCollector/1.0';

const GENRE_PLAYTIME_ESTIMATES = {
  rpg: 28,
  action_rpg: 24,
  strategy: 18,
  roguelite: 16,
  coop_action: 12,
  shooter: 10,
  racing: 10,
  sports: 12,
  party: 8,
  adventure: 9,
  puzzle: 9,
  mystery: 9,
  horror: 7,
};

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

function parseRatingFromSource(criticSource, currentRating, appid) {
  const cs = String(criticSource || '');
  const mcMatch = cs.match(/Metacritic\s+(\d+(?:\.\d+)?)\s*\/\s*100/i);
  if (mcMatch) {
    const score100 = Number(mcMatch[1]);
    return {
      critic_rating: clamp(round1(score100 / 10), 0, 10),
      rating_source_type: 'metacritic',
      critic_source: cs,
      rating_is_estimated: false,
    };
  }
  const pctMatch = cs.match(/(\d+(?:\.\d+)?)%\s+positive/i);
  if (pctMatch) {
    const pct = Number(pctMatch[1]);
    return {
      critic_rating: clamp(round1(pct / 10), 0, 10),
      rating_source_type: 'steam_user_reviews',
      critic_source: cs,
      rating_is_estimated: false,
    };
  }
  return {
    critic_rating: clamp(round1(currentRating || 7.5), 0, 10),
    rating_source_type: 'estimated',
    critic_source: `Estimated score (no public Metacritic or SteamSpy review ratio at collection time; Steam Store listing https://store.steampowered.com/app/${appid}/)`,
    rating_is_estimated: true,
  };
}

function parsePlaytimeFromSource(playtimeSource, currentPlaytime, genre, appid) {
  const ps = String(playtimeSource || '');
  const medMatch = ps.match(/median\s+(\d+(?:\.\d+)?)h/i);
  const avgMatch = ps.match(/avg\s+(\d+(?:\.\d+)?)h/i);
  const estimated = [];

  if (medMatch) {
    const rawMed = Number(medMatch[1]);
    const rawAvg = avgMatch ? Number(avgMatch[1]) : null;
    const main = clamp(round1(rawMed), 0.5, 500);
    let mainExtra;
    let mainExtraEst = false;
    if (rawAvg !== null && rawAvg > main + 0.05) {
      mainExtra = clamp(round1(rawAvg), main, 800);
      if (rawAvg > 800) mainExtraEst = true;
    } else {
      mainExtra = clamp(round1(main * 1.45), main, 800);
      mainExtraEst = true;
    }
    const completionist = clamp(round1(Math.max(mainExtra * 1.5, main * 2.5)), mainExtra, 1500);
    if (mainExtraEst) estimated.push('playtime_hours.main_extra');
    estimated.push('playtime_hours.completionist');

    const sameMedAvg = rawAvg !== null && Math.abs(rawMed - rawAvg) < 0.05;
    const statsLabel = rawAvg !== null
      ? (sameMedAvg ? `reported median=avg ${rawMed.toFixed(1)}h` : `median ${rawMed.toFixed(1)}h / avg ${rawAvg.toFixed(1)}h`)
      : `median ${rawMed.toFixed(1)}h`;
    const estSuffix = mainExtraEst
      ? 'Main + Extra and Completionist tiers estimated'
      : 'completionist tier estimated';
    return {
      playtime_hours: { main, main_extra: mainExtra, completionist },
      playtime_source_type: 'steamspy',
      playtime_source: `SteamSpy player playtime (${statsLabel}, https://steamspy.com/app/${appid}); ${estSuffix}`,
      estimated_playtime_fields: estimated,
    };
  }

  if (avgMatch) {
    const rawAvg = Number(avgMatch[1]);
    const main = clamp(round1(rawAvg), 0.5, 500);
    const mainExtra = clamp(round1(main * 1.45), main, 800);
    const completionist = clamp(round1(main * 2.5), mainExtra, 1500);
    estimated.push('playtime_hours.main_extra', 'playtime_hours.completionist');
    return {
      playtime_hours: { main, main_extra: mainExtra, completionist },
      playtime_source_type: 'steamspy',
      playtime_source: `SteamSpy average playtime (avg ${rawAvg.toFixed(1)}h, https://steamspy.com/app/${appid}); Main + Extra and Completionist tiers estimated`,
      estimated_playtime_fields: estimated,
    };
  }

  const base = clamp(round1(currentPlaytime?.main || GENRE_PLAYTIME_ESTIMATES[genre] || 10), 0.5, 500);
  const mainExtra = clamp(round1(Math.max(base * 1.45, currentPlaytime?.main_extra || base * 1.45)), base, 800);
  const completionist = clamp(round1(Math.max(mainExtra * 1.5, base * 2.5, currentPlaytime?.completionist || base * 2.5)), mainExtra, 1500);
  estimated.push('playtime_hours.main', 'playtime_hours.main_extra', 'playtime_hours.completionist');
  return {
    playtime_hours: { main: base, main_extra: mainExtra, completionist },
    playtime_source_type: 'estimated',
    playtime_source: `Genre estimate (no SteamSpy playtime sample at collection time; https://store.steampowered.com/app/${appid}/)`,
    estimated_playtime_fields: estimated,
  };
}

function reconcileGame(game, enrichment, coverEntry, steamTagsMap) {
  const g = structuredClone(game);
  const prov = { ...(g.provenance || {}) };
  const appid = prov.steam_appid;

  const rawCriticSource = (enrichment && enrichment.critic_source) || prov.critic_source || '';
  const rawPlaytimeSource = (enrichment && enrichment.playtime_source) || prov.playtime_source || '';

  const rating = parseRatingFromSource(rawCriticSource, g.critic_rating, appid);
  const playtime = parsePlaytimeFromSource(rawPlaytimeSource, g.playtime_hours, g.genre, appid);

  g.critic_rating = rating.critic_rating;
  g.playtime_hours = playtime.playtime_hours;

  // Apply official Top-8 Steam horror & first_person tags so games match Steam Store
  const st = steamTagsMap && appid ? steamTagsMap[String(appid)] : null;
  if (st) {
    const tagSet = new Set(g.tags || []);
    if (st.horror) tagSet.add('horror');
    if (st.first_person) tagSet.add('first_person');
    g.tags = [...tagSet];
  }

  const estimatedFields = new Set([
    ...playtime.estimated_playtime_fields,
    'hud_font_pt',
    'typical_session_minutes',
  ]);
  if (rating.rating_is_estimated) estimatedFields.add('critic_rating');

  prov.critic_source = rating.critic_source;
  prov.rating_source_type = rating.rating_source_type;
  prov.playtime_source = playtime.playtime_source;
  prov.playtime_source_type = playtime.playtime_source_type;
  prov.estimated_fields = [...estimatedFields];

  if (coverEntry) {
    prov.cover_url = coverEntry.source_url;
    prov.local_cover = coverEntry.web_path;
    prov.local_cover_sha256 = coverEntry.sha256;
  } else if (g.asset_ids && g.asset_ids.length > 0) {
    prov.local_cover = null;
    prov.local_cover_sha256 = null;
  }

  g.provenance = prov;
  return g;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function runLiveRefresh() {
  const collected = JSON.parse(fs.readFileSync(COLLECTED_PATH, 'utf8'));
  const minimal = JSON.parse(fs.readFileSync(MINIMAL_PATH, 'utf8'));
  const allTargets = [
    ...minimal.games.map(g => ({ kind: 'core', id: g.id, appid: g.provenance.steam_appid, game: g })),
    ...collected.new_games.map(g => ({ kind: 'new', id: g.id, appid: g.provenance.steam_appid, game: g })),
  ];
  console.log(`Live refreshing Steam Store + SteamSpy metadata for ${allTargets.length} games...`);
  for (let i = 0; i < allTargets.length; i++) {
    const t = allTargets[i];
    try {
      const [store, spy] = await Promise.all([
        fetchJson(`https://store.steampowered.com/api/appdetails?appids=${t.appid}`),
        fetchJson(`https://steamspy.com/api.php?request=appdetails&appid=${t.appid}`),
      ]);
      const info = store?.[String(t.appid)]?.data || {};
      const mc = info.metacritic;
      const pos = Number(spy.positive || 0);
      const neg = Number(spy.negative || 0);
      const tot = pos + neg;
      let criticSource;
      if (mc && typeof mc.score === 'number') {
        criticSource = `Metacritic ${mc.score}/100 (${mc.url || `https://store.steampowered.com/app/${t.appid}/`})`;
      } else if (tot > 0) {
        const pct = Math.round((100 * pos) / tot);
        criticSource = `Steam Store User Reviews (${pct}% positive of ${tot.toLocaleString('en-US')} reviews, https://store.steampowered.com/app/${t.appid}/)`;
      } else {
        criticSource = `Steam Store listing (https://store.steampowered.com/app/${t.appid}/)`;
      }

      const medH = spy.median_forever ? round1(spy.median_forever / 60) : 0;
      const avgH = spy.average_forever ? round1(spy.average_forever / 60) : 0;
      let playtimeSource;
      if (medH > 0) {
        playtimeSource = `SteamSpy player playtime (median ${medH.toFixed(1)}h / avg ${avgH.toFixed(1)}h, https://steamspy.com/app/${t.appid})`;
      } else if (avgH > 0) {
        playtimeSource = `SteamSpy average playtime (avg ${avgH.toFixed(1)}h, https://steamspy.com/app/${t.appid})`;
      } else {
        playtimeSource = `Genre estimate (no SteamSpy playtime sample at collection time; https://store.steampowered.com/app/${t.appid}/)`;
      }

      if (t.kind === 'core') {
        collected.core_enrichment[t.id] = {
          ...(collected.core_enrichment[t.id] || {}),
          developer: (info.developers || [])[0] || collected.core_enrichment[t.id]?.developer || null,
          publisher: (info.publishers || [])[0] || collected.core_enrichment[t.id]?.publisher || null,
          critic_source: criticSource,
          playtime_source: playtimeSource,
        };
      } else {
        t.game.provenance.critic_source = criticSource;
        t.game.provenance.playtime_source = playtimeSource;
      }
      if ((i + 1) % 25 === 0) console.log(`  Refreshed ${i + 1}/${allTargets.length}`);
    } catch (err) {
      console.warn(`  Warning: skipped live refresh for app ${t.appid} (${t.id}): ${err.message}`);
    }
    await sleep(300);
  }
  collected.collected_at = new Date().toISOString();
  fs.writeFileSync(COLLECTED_PATH, JSON.stringify(collected, null, 2) + '\n');
  console.log('Live refresh saved to', COLLECTED_PATH);
}

function runReconcile() {
  const collected = JSON.parse(fs.readFileSync(COLLECTED_PATH, 'utf8'));
  const coversManifest = fs.existsSync(COVERS_MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(COVERS_MANIFEST_PATH, 'utf8'))
    : { covers: [] };
  const steamTagsMap = fs.existsSync(STEAM_TAGS_PATH)
    ? JSON.parse(fs.readFileSync(STEAM_TAGS_PATH, 'utf8'))
    : {};
  const coverByGameId = new Map((coversManifest.covers || []).map(c => [c.game_id, c]));

  // 1. Reconcile minimal.json (36 core games)
  const minimal = JSON.parse(fs.readFileSync(MINIMAL_PATH, 'utf8'));
  minimal.games = minimal.games.map(g => {
    const enr = collected.core_enrichment?.[g.id] || {};
    const reconciled = reconcileGame(g, enr, null, steamTagsMap);
    // Keep core_enrichment synced with reconciled source strings
    collected.core_enrichment[g.id] = {
      ...enr,
      critic_source: reconciled.provenance.critic_source,
      rating_source_type: reconciled.provenance.rating_source_type,
      playtime_source: reconciled.provenance.playtime_source,
      playtime_source_type: reconciled.provenance.playtime_source_type,
      estimated_fields: reconciled.provenance.estimated_fields,
    };
    return reconciled;
  });
  fs.writeFileSync(MINIMAL_PATH, JSON.stringify(minimal, null, 2) + '\n');

  // 2. Sync seed-casual.json games with reconciled minimal.json metadata
  if (fs.existsSync(CASUAL_PATH)) {
    const casual = JSON.parse(fs.readFileSync(CASUAL_PATH, 'utf8'));
    const minById = new Map(minimal.games.map(g => [g.id, g]));
    casual.games = casual.games.map(g => {
      const m = minById.get(g.id);
      if (!m) return reconcileGame(g, null, coverByGameId.get(g.id) || null, steamTagsMap);
      return {
        ...g,
        tags: structuredClone(m.tags),
        critic_rating: m.critic_rating,
        playtime_hours: structuredClone(m.playtime_hours),
        provenance: structuredClone(m.provenance),
      };
    });
    fs.writeFileSync(CASUAL_PATH, JSON.stringify(casual, null, 2) + '\n');
  }

  // 3. Reconcile all 224 new_games in steam-collected-2025-2026.json
  collected.new_games = collected.new_games.map(g =>
    reconcileGame(g, null, coverByGameId.get(g.id) || null, steamTagsMap)
  );
  fs.writeFileSync(COLLECTED_PATH, JSON.stringify(collected, null, 2) + '\n');

  const allGames = [...minimal.games, ...collected.new_games];
  const counts = {
    total: allGames.length,
    metacritic: allGames.filter(g => g.provenance.rating_source_type === 'metacritic').length,
    steam_user_reviews: allGames.filter(g => g.provenance.rating_source_type === 'steam_user_reviews').length,
    rating_estimated: allGames.filter(g => g.provenance.rating_source_type === 'estimated').length,
    playtime_steamspy: allGames.filter(g => g.provenance.playtime_source_type === 'steamspy').length,
    playtime_estimated: allGames.filter(g => g.provenance.playtime_source_type === 'estimated').length,
    with_mcp_cover: allGames.filter(g => g.asset_ids && g.asset_ids.length > 0).length,
    with_local_gui_cover: allGames.filter(g => g.provenance.local_cover).length,
  };
  console.log('Reconciled QuestShelf Steam dataset:', JSON.stringify(counts, null, 2));
}

async function main() {
  if (process.argv.includes('--live')) {
    await runLiveRefresh();
  }
  runReconcile();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
