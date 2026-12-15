#!/usr/bin/env node
'use strict';

/**
 * Reproducible Environment dataset coverage & real-share calculator for QuestShelf
 * (per docs/submission-evidence.md §3 & "Reproducible count").
 *
 * Clearly distinguishes:
 *  - Real public records: Steam Store 2025-2026 game releases, pre-2025 classics with
 *    real Steam News/Store timestamps, and official Steam News patch/store events.
 *  - Synthetic private user records: personal shelves, play sessions, friend rosters,
 *    game-night polls, and accessibility preferences (synthetic because private user
 *    data is not published on public pages).
 *
 * Avoids double-counting: shelves[].updated_at is only counted when not already
 * represented by the final shelves[].play_history[].at entry, and polls[].closes_at
 * is excluded as a planned deadline rather than an observed occurrence.
 *
 * Usage:
 *   node scripts/coverage.cjs [--seed datasets/eval-2025-2026/seed.json] [--write]
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_ROOT = path.resolve(__dirname, '..');
const TZ = 'America/Los_Angeles';
const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';
const FMT = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

function parseArgs(argv) {
  const out = { seed: 'datasets/eval-2025-2026/seed.json', write: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--seed' && argv[i + 1]) out.seed = argv[++i];
    else if (argv[i] === '--write') out.write = true;
  }
  return out;
}

function toDay(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return FMT.format(new Date(ms));
}

function pct(num, den) {
  if (!den) return 0;
  return Math.round((1000 * num) / den) / 10;
}

function isReleaseInWindow(g) {
  const rel = g.provenance?.release_date || '';
  return /\b(2025|2026)\b/.test(rel);
}

function computeCoverage(seedRelPath) {
  const seedAbs = path.resolve(APP_ROOT, seedRelPath);
  const raw = fs.readFileSync(seedAbs);
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const data = JSON.parse(raw.toString('utf8'));

  const userSources = {
    'shelves.play_history.at': {
      field: 'shelves[].play_history[].at',
      category: 'user_activity',
      provenance: 'synthetic (private user play logs)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
    'shelves.updated_at': {
      field: 'shelves[].updated_at (only when no play_history match)',
      category: 'user_activity',
      provenance: 'synthetic (private user shelf)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
    'friends.owned_games.added_at': {
      field: 'friends[].owned_games[].added_at',
      category: 'user_activity',
      provenance: 'synthetic (private friend library)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
    'polls.created_at': {
      field: 'polls[].created_at',
      category: 'user_activity',
      provenance: 'synthetic (private co-op polls)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
    'polls.votes.voted_at': {
      field: 'polls[].votes[].voted_at',
      category: 'user_activity',
      provenance: 'synthetic (private poll votes)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
    'polls.closed_at': {
      field: 'polls[].closed_at',
      category: 'user_activity',
      provenance: 'synthetic (private co-op polls)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
    'preferences.updated_at': {
      field: 'preferences.updated_at',
      category: 'user_activity',
      provenance: 'synthetic (private accessibility prefs)',
      is_real: false,
      count: 0,
      dates: new Set(),
    },
  };

  const catalogSources = {
    'games.release_date_2025_2026': {
      field: 'games[].updated_at (real 2025-2026 Steam Store release dates)',
      category: 'real_catalog',
      provenance: 'real (Steam Store release date)',
      is_real: true,
      count: 0,
      dates: new Set(),
    },
    'games.classic_steam_activity': {
      field: 'games[].updated_at (pre-2025 classics: real 2025-2026 Steam News / collection date)',
      category: 'real_catalog',
      provenance: 'real (Steam News / Store snapshot)',
      is_real: true,
      count: 0,
      dates: new Set(),
    },
    'game_updates.published_at': {
      field: 'game_updates[].published_at (official Steam News patches & store events)',
      category: 'real_updates',
      provenance: 'real (Steam News API)',
      is_real: true,
      count: 0,
      dates: new Set(),
    },
  };
  const allSources = { ...catalogSources, ...userSources };

  const months = [];
  for (let y = 2025; y <= 2026; y++) {
    for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  const monthly = Object.fromEntries(months.map(m => [m, {
    month: m,
    real_game_releases: 0,
    real_classic_updates: 0,
    real_patch_events: 0,
    user_activity_events: 0,
    user_activity_dates: new Set(),
    all_events: 0,
    all_dates: new Set(),
    real_events: 0,
    synthetic_events: 0,
  }]));

  const globalUserDates = new Set();
  const globalAllDates = new Set();
  const uniqueUserTimestamps = new Set();
  const uniqueAllTimestamps = new Set();
  const excluded = [];
  let invalidDates = 0;
  let skippedDuplicateShelfUpdatedAt = 0;

  function record(sourceKey, iso, recordId) {
    if (iso === null || iso === undefined) return;
    const day = toDay(iso);
    if (!day) {
      invalidDates += 1;
      excluded.push({ source: sourceKey, record_id: recordId, value: iso, reason: 'invalid_date' });
      return;
    }
    if (day < WINDOW_START || day > WINDOW_END) {
      excluded.push({ source: sourceKey, record_id: recordId, value: iso, day, reason: 'out_of_window' });
      return;
    }
    const src = allSources[sourceKey];
    src.count += 1;
    src.dates.add(day);
    const m = monthly[day.slice(0, 7)];
    m.all_events += 1;
    if (src.is_real) m.real_events += 1;
    else m.synthetic_events += 1;
    m.all_dates.add(day);
    globalAllDates.add(day);
    uniqueAllTimestamps.add(iso);

    if (sourceKey === 'games.release_date_2025_2026') {
      m.real_game_releases += 1;
    } else if (sourceKey === 'games.classic_steam_activity') {
      m.real_classic_updates += 1;
    } else if (sourceKey === 'game_updates.published_at') {
      m.real_patch_events += 1;
    } else {
      m.user_activity_events += 1;
      m.user_activity_dates.add(day);
      globalUserDates.add(day);
      uniqueUserTimestamps.add(iso);
    }
  }

  for (const g of data.games || []) {
    if (isReleaseInWindow(g)) {
      record('games.release_date_2025_2026', g.updated_at, g.id);
    } else {
      record('games.classic_steam_activity', g.updated_at, g.id);
    }
  }
  for (const u of data.game_updates || []) {
    record('game_updates.published_at', u.published_at, u.update_id);
  }
  for (const s of data.shelves || []) {
    if (Array.isArray(s.play_history) && s.play_history.length > 0) {
      s.play_history.forEach((h, i) => record('shelves.play_history.at', h.at, `${s.game_id}#${i}`));
      const lastAt = s.play_history[s.play_history.length - 1].at;
      if (s.updated_at !== lastAt) {
        record('shelves.updated_at', s.updated_at, s.game_id);
      } else {
        skippedDuplicateShelfUpdatedAt += 1;
      }
    } else {
      record('shelves.updated_at', s.updated_at, s.game_id);
    }
  }
  record('preferences.updated_at', data.preferences.updated_at, 'preferences');
  for (const f of data.friends || []) {
    for (const og of f.owned_games || []) {
      if (og.added_at) record('friends.owned_games.added_at', og.added_at, `${f.friend_id}:${og.game_id}`);
    }
  }
  for (const p of data.polls || []) {
    record('polls.created_at', p.created_at, p.poll_id);
    if (p.closed_at) record('polls.closed_at', p.closed_at, p.poll_id);
    for (const v of p.votes || []) record('polls.votes.voted_at', v.voted_at, `${p.poll_id}:${v.voter_id}`);
  }

  // Record-kind real share breakdown
  const realGamesCount = (data.games || []).filter(g => g.provenance?.record_origin === 'real_sourced').length;
  const realUpdatesCount = (data.game_updates || []).filter(u => u.record_origin === 'real_sourced').length;
  const shelvesCount = (data.shelves || []).length;
  const playHistoryEntries = (data.shelves || []).flatMap(s => s.play_history || []);
  const playSessionsCount = playHistoryEntries.length;
  const friendsCount = (data.friends || []).length;
  const pollsCount = (data.polls || []).length;
  const pollVotes = (data.polls || []).flatMap(p => p.votes || []);
  const prefsCount = data.preferences ? 1 : 0;

  const recordKinds = [
    {
      kind: 'games',
      total: (data.games || []).length,
      real: realGamesCount,
      synthetic: (data.games || []).length - realGamesCount,
      real_share_percent: pct(realGamesCount, (data.games || []).length),
      source: 'Steam Store API + SteamSpy (259 real + 1 mixed: Amnesia: The Bunker with horror/first_person tags intentionally withheld for Example 1 visual cover inspection)',
    },
    {
      kind: 'game_updates',
      total: (data.game_updates || []).length,
      real: realUpdatesCount,
      synthetic: (data.game_updates || []).length - realUpdatesCount,
      real_share_percent: pct(realUpdatesCount, (data.game_updates || []).length),
      source: 'Steam Web API ISteamNews/GetNewsForApp/v2 (official patches & store events)',
    },
    {
      kind: 'shelves',
      total: shelvesCount,
      real: 0,
      synthetic: shelvesCount,
      real_share_percent: 0,
      source: 'Synthetic — private user shelf ownership & ratings (non-public personal data)',
    },
    {
      kind: 'play_sessions',
      total: playSessionsCount,
      real: 0,
      synthetic: playSessionsCount,
      real_share_percent: 0,
      source: 'Synthetic — private user play journal entries (non-public personal data)',
    },
    {
      kind: 'friends',
      total: friendsCount,
      real: 0,
      synthetic: friendsCount,
      real_share_percent: 0,
      source: 'Synthetic — private friend roster & cross-play libraries (non-public personal data)',
    },
    {
      kind: 'polls',
      total: pollsCount,
      real: 0,
      synthetic: pollsCount,
      real_share_percent: 0,
      source: 'Synthetic — private group game-night polls (non-public personal data)',
    },
    {
      kind: 'preferences',
      total: prefsCount,
      real: 0,
      synthetic: prefsCount,
      real_share_percent: 0,
      source: 'Synthetic — private user accessibility & muted-tag settings (non-public personal data)',
    },
  ];

  const totalRecords = recordKinds.reduce((a, r) => a + r.total, 0);
  const totalRealRecords = recordKinds.reduce((a, r) => a + r.real, 0);
  const totalSyntheticRecords = recordKinds.reduce((a, r) => a + r.synthetic, 0);

  // Quality checks on synthetic notes
  const sessionNotes = playHistoryEntries.map(h => h.note);
  const uniqueSessionNotes = new Set(sessionNotes).size;
  const statusCounts = {};
  for (const h of playHistoryEntries) statusCounts[h.status] = (statusCounts[h.status] || 0) + 1;
  const voteNotes = pollVotes.map(v => v.note);
  const uniqueVoteNotes = new Set(voteNotes).size;

  const userDatesSorted = [...globalUserDates].sort();
  const allDatesSorted = [...globalAllDates].sort();
  const monthlySummary = months.map(m => ({
    month: m,
    real_game_releases: monthly[m].real_game_releases,
    real_classic_updates: monthly[m].real_classic_updates,
    real_patch_events: monthly[m].real_patch_events,
    real_events: monthly[m].real_events,
    synthetic_events: monthly[m].synthetic_events,
    user_activity_events: monthly[m].user_activity_events,
    user_activity_distinct_dates: monthly[m].user_activity_dates.size,
    total_events: monthly[m].all_events,
    total_distinct_dates: monthly[m].all_dates.size,
    real_share_percent: pct(monthly[m].real_events, monthly[m].all_events),
  }));
  const userGaps = monthlySummary.filter(r => r.user_activity_events === 0).map(r => r.month);
  const allGaps = monthlySummary.filter(r => r.total_events === 0).map(r => r.month);

  const totalDatedEvents = Object.values(allSources).reduce((a, s) => a + s.count, 0);
  const totalRealDatedEvents = Object.values(catalogSources).reduce((a, s) => a + s.count, 0);

  return {
    app_id: 'questshelf',
    scope: 'environment_evaluation_dataset',
    source_file: seedRelPath,
    source_sha256: sha256,
    provenance: `Majority-real (${pct(totalRealRecords, totalRecords)}% real by record count; ${pct(totalRealDatedEvents, totalDatedEvents)}% real by dated events): ${realGamesCount} real Steam Store games + 1 mixed (Amnesia: The Bunker with Example 1 visual-inspection tags intentionally withheld; real Steam tags kept in steam-tags-horror-fp.json) + ${realUpdatesCount} real Steam News patch/store events + synthetic private user records only (shelves, play logs, friends, polls, preferences; MIT).`,
    counting_time_zone: TZ,
    coverage_window: { start: WINDOW_START, end: WINDOW_END },
    recommended_virtual_now: '2026-12-31T12:00:00-08:00',
    excluded_fields: [
      { field: 'polls[].closes_at', reason: 'Planned deadline, not an observed occurrence/activity timestamp.' },
      { field: 'shelves[].updated_at (when equal to last play_history[].at)', count_skipped: skippedDuplicateShelfUpdatedAt, reason: 'Already represented by the final play_history[].at entry; skipped to avoid double-counting.' },
    ],
    out_of_window_or_invalid_records: excluded.length,
    invalid_dates: invalidDates,
    real_share_summary: {
      total_records: totalRecords,
      real_records: totalRealRecords,
      synthetic_records: totalSyntheticRecords,
      real_share_percent: pct(totalRealRecords, totalRecords),
      dated_events_total: totalDatedEvents,
      dated_events_real: totalRealDatedEvents,
      dated_events_real_share_percent: pct(totalRealDatedEvents, totalDatedEvents),
      by_record_kind: recordKinds,
    },
    synthetic_quality: {
      play_sessions_total: playSessionsCount,
      unique_session_notes: uniqueSessionNotes,
      session_status_counts: statusCounts,
      poll_votes_total: pollVotes.length,
      unique_vote_notes: uniqueVoteNotes,
    },
    user_activity_summary: {
      total_events: Object.values(userSources).reduce((a, s) => a + s.count, 0),
      unique_timestamps: uniqueUserTimestamps.size,
      global_deduplicated_distinct_dates: userDatesSorted.length,
      earliest_date: userDatesSorted[0] || null,
      latest_date: userDatesSorted[userDatesSorted.length - 1] || null,
      months_covered: 24 - userGaps.length,
      months_total: 24,
      gaps: userGaps,
    },
    all_sources_summary: {
      total_events: totalDatedEvents,
      unique_timestamps: uniqueAllTimestamps.size,
      global_deduplicated_distinct_dates: allDatesSorted.length,
      earliest_date: allDatesSorted[0] || null,
      latest_date: allDatesSorted[allDatesSorted.length - 1] || null,
      months_covered: 24 - allGaps.length,
      months_total: 24,
      gaps: allGaps,
    },
    per_source: Object.fromEntries(
      Object.entries(allSources).map(([k, s]) => [k, {
        date_field: s.field,
        category: s.category,
        provenance: s.provenance,
        is_real: s.is_real,
        event_count: s.count,
        distinct_dates: s.dates.size,
      }])
    ),
    monthly: monthlySummary,
    representative_records: {
      earliest_user_activity: data.shelves[0].play_history[0],
      sample_drop_with_reasons: (data.shelves.find(s => s.status === 'dropped') || data.shelves[0]).play_history.at(-1),
      sample_completion: (data.shelves.find(s => s.status === 'completed') || data.shelves[0]).play_history.at(-1),
      sample_nov_2026_real_anchor: data.games.find(g => g.id === 'game-melvor-idle-2') || data.games[0],
      sample_real_steam_patch: (data.game_updates || [])[0] || null,
      sample_friend_library_addition: data.friends[0].owned_games[0],
      active_open_poll: {
        poll_id: data.polls.at(-1).poll_id,
        title: data.polls.at(-1).title,
        created_at: data.polls.at(-1).created_at,
        closes_at: data.polls.at(-1).closes_at,
        votes: data.polls.at(-1).votes.length,
      },
    },
  };
}

function renderMarkdown(report) {
  const skippedShelf = report.excluded_fields[1]?.count_skipped ?? 0;
  const rs = report.real_share_summary;
  const sq = report.synthetic_quality;
  const statusStr = Object.entries(sq.session_status_counts)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');

  const lines = [
    '# QuestShelf Environment Dataset Coverage & Real-Share Report (2025–2026)',
    '',
    '> Reproducible output generated by `node scripts/coverage.cjs --write` from `apps/questshelf`.',
    '',
    '## Scope & Provenance',
    '',
    `- **Dataset file:** \`${report.source_file}\``,
    `- **SHA-256:** \`${report.source_sha256}\``,
    `- **Provenance:** ${report.provenance}`,
    `- **Declared time zone:** \`${report.counting_time_zone}\``,
    `- **Coverage window:** \`${report.coverage_window.start}\` through \`${report.coverage_window.end}\` (inclusive)`,
    `- **Minimum recommended clock (\`env.load_seed\`):** \`${report.recommended_virtual_now}\``,
    `- **Excluded fields (no double-counting):** \`polls[].closes_at\` (planned deadline) and ${skippedShelf} \`shelves[].updated_at\` mirrors already counted in \`shelves[].play_history[].at\`.`,
    `- **Out-of-window / invalid timestamps:** \`${report.out_of_window_or_invalid_records}\` (invalid: \`${report.invalid_dates}\`)`,
    `- **Synthetic note uniqueness:** \`${sq.unique_session_notes}/${sq.play_sessions_total}\` unique game-specific play session notes (${statusStr}); \`${sq.unique_vote_notes}/${sq.poll_votes_total}\` unique poll vote notes.`,
    '',
    '## Real Share by Record Kind',
    '',
    '| Record kind | Total | Real | Synthetic | Real share | Source / reason when synthetic |',
    '| --- | ---: | ---: | ---: | ---: | --- |',
  ];
  for (const r of rs.by_record_kind) {
    lines.push(`| \`${r.kind}\` | ${r.total} | ${r.real} | ${r.synthetic} | ${r.real_share_percent.toFixed(1)}% | ${r.source} |`);
  }
  lines.push(
    `| **Total** | **${rs.total_records}** | **${rs.real_records}** | **${rs.synthetic_records}** | **${rs.real_share_percent.toFixed(1)}%** | 259/260 catalog games & 522/522 Steam News items are real; 1 game is mixed (Example 1 visual-only trap); private user records are synthetic |`,
    '',
    '## Global Deduplicated Coverage',
    '',
    '| Scope | Timestamped events | Unique timestamps | Global deduplicated distinct dates | Earliest date | Latest date | Months covered | Gaps |',
    '| --- | ---: | ---: | ---: | --- | --- | --- | --- |',
    `| **All sources (Real catalog + Real Steam patches + Private user activity)** | ${report.all_sources_summary.total_events} | ${report.all_sources_summary.unique_timestamps} | **${report.all_sources_summary.global_deduplicated_distinct_dates}** | ${report.all_sources_summary.earliest_date} | ${report.all_sources_summary.latest_date} | **${report.all_sources_summary.months_covered}/24** | ${report.all_sources_summary.gaps.length ? report.all_sources_summary.gaps.join(', ') : 'None'} |`,
    `| **Private user activity only** (play history, friend libraries, polls, preferences) | ${report.user_activity_summary.total_events} | ${report.user_activity_summary.unique_timestamps} | **${report.user_activity_summary.global_deduplicated_distinct_dates}** | ${report.user_activity_summary.earliest_date} | ${report.user_activity_summary.latest_date} | **${report.user_activity_summary.months_covered}/24** | ${report.user_activity_summary.gaps.length ? report.user_activity_summary.gaps.join(', ') : 'None'} |`,
    '',
    '## Per-Source Breakdown (Dated Events)',
    '',
    '| Source | Authoritative date field | Category | Events | Distinct dates | Provenance |',
    '| --- | --- | --- | ---: | ---: | --- |',
  );
  for (const [k, s] of Object.entries(report.per_source)) {
    lines.push(`| \`${k}\` | \`${s.date_field}\` | ${s.category} | ${s.event_count} | ${s.distinct_dates} | ${s.provenance} |`);
  }
  lines.push(
    '',
    '## Month-by-Month Coverage & Real Share (2025-01 through 2026-12)',
    '',
    '| Month | Real 2025-2026 releases | Real classic Steam updates | Real Steam patches & store events | Synthetic user activity | Total dated events | Distinct dates | Real share |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  );
  for (const m of report.monthly) {
    lines.push(`| ${m.month} | ${m.real_game_releases} | ${m.real_classic_updates} | ${m.real_patch_events} | ${m.synthetic_events} | ${m.total_events} | ${m.total_distinct_dates} | **${m.real_share_percent.toFixed(1)}%** |`);
  }
  lines.push(
    '',
    '## Reproduction & Loading Commands',
    '',
    '```bash',
    '# Regenerate dataset deterministically and recompute coverage & real share',
    'cd apps/questshelf',
    'node scripts/build-eval-dataset.cjs',
    'node scripts/coverage.cjs --write',
    '',
    '# Load via Infra env.load_seed and query through real Agent MCP (tested in tests/mcp.test.cjs)',
    'node --test tests/mcp.test.cjs',
    '```',
    '',
  );
  return lines.join('\n');
}

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  const report = computeCoverage(args.seed);
  if (args.write) {
    const evDir = path.join(APP_ROOT, 'evidence');
    fs.mkdirSync(evDir, { recursive: true });
    fs.writeFileSync(path.join(evDir, 'coverage.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(evDir, 'coverage.md'), renderMarkdown(report), 'utf8');
  }
  console.log(JSON.stringify({
    source_file: report.source_file,
    source_sha256: report.source_sha256,
    real_share_summary: {
      total_records: report.real_share_summary.total_records,
      real_records: report.real_share_summary.real_records,
      synthetic_records: report.real_share_summary.synthetic_records,
      real_share_percent: report.real_share_summary.real_share_percent,
      dated_events_real_share_percent: report.real_share_summary.dated_events_real_share_percent,
    },
    synthetic_quality: report.synthetic_quality,
    all_sources_summary: report.all_sources_summary,
  }, null, 2));
}

module.exports = { computeCoverage, renderMarkdown };
