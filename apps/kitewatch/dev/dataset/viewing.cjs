'use strict';
// Viewing histories for dev/build-dataset.cjs: Ines's owner rows, Tali's supervised rows and Joss's owner rows, built
// from daily session habits (time of day, weekday or day off, school days, devices) and channel tastes. Each viewer
// watches one video at a time; the next starts after the last one stopped. Days that hold the fixture's own rows are
// left to the fixture.
const U = require('./util.cjs');

const level = l => ['all', '9+', '13+', '18+'].indexOf(l);
const available = (v, ms) => Date.parse(v.published_at) <= ms && (v.premiere_at === null || Date.parse(v.premiere_at) <= ms)
  && (v.deleted_at === null || Date.parse(v.deleted_at) > ms);

// Sessions on one day for a habit profile: [start minute range, mean videos, probability, devices].
function sessionsFor(r, profile, date) {
  const kind = profile.kind(date), out = [];
  for (const s of profile.sessions[kind] ?? []) {
    if (!r.chance(s.p * (profile.quiet ? profile.quiet(date) : 1))) continue;
    let n = 1;
    while (n < s.max && r.chance(s.more)) n++;
    out.push({start: r.int(s.from, s.to), n, device: r.weighted(s.devices), short: s.short ?? false});
  }
  return out.sort((a, b) => a.start - b.start);
}

// One viewer's rows. pick chooses a video for a moment (or null); complete gives the share watched.
function generate({r, from, to, skipDays, profile, pick, complete, rowId, clockMs, endMs}) {
  const rows = [];
  for (const date of U.days(from, to)) {
    if (skipDays.has(date)) continue;
    let busyUntil = 0;
    for (const s of sessionsFor(r, profile, date)) {
      let t = Math.max(U.msAt(date, s.start, r.int(0, 59)), busyUntil + r.int(40, 400) * 1000);
      for (let i = 0; i < s.n; i++) {
        const v = pick(t, s, rows);
        if (!v) break;
        const prior = rows.filter(x => x.video_id === v.video_id), progress = prior.reduce((n, x) => n + x.watched_s, 0);
        // A return to a finished video (90% seen over its sittings) checks one step, 30 seconds to 4 minutes; a return to a
        // part-watched one picks up where it stopped and watches most or all of the rest.
        const share = !prior.length ? complete(t, v) : progress >= 0.9 * v.duration_s ? r.int(30, 240) / v.duration_s
          : (1 - progress / v.duration_s) * (0.85 + 0.15 * r.next());
        let watched = Math.max(20, Math.min(v.duration_s, Math.round(v.duration_s * share)));
        // A return to a part-watched video covers at most what is left of it (short videos included).
        if (prior.length && progress < 0.9 * v.duration_s) watched = Math.max(1, Math.min(watched, Math.round(1.05 * v.duration_s - progress)));
        if (t + watched * 1000 > Math.min(clockMs, endMs)) break;
        rows.push({row_id: rowId(rows.length), video_id: v.video_id, device_id: s.device, watched_at: U.iso(t), watched_s: watched});
        busyUntil = t + watched * 1000;
        t = busyUntil + r.int(6, 240) * 1000;
      }
    }
  }
  return rows;
}

// Choose a channel by taste (more when it has an upload from the last few days nobody has watched yet, much less when
// everything left on it has been seen), then one of
// its videos: recent uploads first. A video left part-watched in the last ten days is sometimes resumed (seldom if it was
// given up before 40%); a finished one comes back now and then, a week or more later, to check one step if it is a
// how-to video (up to three visits in all; other videos at most twice). When nothing appealing is left, the session ends.
// interest: the share of each channel's uploads that appeal to this viewer at all (a fixed draw per viewer and video, or
// per series for a build in several parts); the rest are never opened, as with anyone who follows a channel without
// watching everything it posts.
function chooser(r, videos, taste, extra = () => true, interest = 1, who = '') {
  const byChannel = new Map();
  for (const v of videos) if (taste[v.channel_id]) {if (!byChannel.has(v.channel_id)) byChannel.set(v.channel_id, []); byChannel.get(v.channel_id).push(v);}
  return (t, session, rows) => {
    const seen = new Map(), channels = [];
    for (const row of rows) {
      const before = seen.get(row.video_id);
      seen.set(row.video_id, {count: (before?.count ?? 0) + 1, last: Date.parse(row.watched_at), watched: (before?.watched ?? 0) + row.watched_s});
    }
    for (const [channel, list] of byChannel) {
      const options = [];
      for (const v of list) {
        const s = seen.get(v.video_id);
        const howTo = HOW_TO.has(v.family ?? FIXTURE_FAMILY[v.channel_id]);
        if (!available(v, t) || !extra(v, t) || (session.short && v.duration_s > 900) || (s && s.count >= (howTo ? 3 : 2))) continue;
        if (!s && interest < 1 && U.keyed('interest', who, v.entry?.series ?? v.video_id).next() >= interest) continue;
        const ageDays = (t - Date.parse(v.premiere_at ?? v.published_at)) / U.DAY;
        const recency = ageDays < 3 ? 5 : ageDays < 10 ? 3 : ageDays < 40 ? 1.4 : ageDays < 200 ? 0.6 : 0.3;
        const resume = s && s.watched < 0.9 * v.duration_s && t - s.last < 10 * U.DAY;
        // Returns to a finished video stay rare even on a channel with a long back catalogue.
        const again = !s ? 1 : resume ? (s.watched >= 0.4 * v.duration_s ? 0.12 : 0.03) : howTo && t - s.last > 7 * U.DAY ? 0.006
          : t - s.last > 45 * U.DAY ? 0.002 : 0.0005;
        options.push([v, recency * again, ageDays < 7 && !s]);
      }
      // A channel with nothing new left to watch is chosen far less.
      if (options.length) channels.push([options, taste[channel] * (options.some(o => o[2]) ? 2.5 : 1) * Math.min(1, Math.max(...options.map(o => o[1])))]);
    }
    // Nothing appealing left (no new upload, nothing to resume, no step worth checking): the session ends.
    if (!channels.length || Math.max(...channels.flatMap(([options]) => options.map(o => o[1]))) < 0.1) return null;
    return r.weighted(r.weighted(channels.map(([options, w]) => [options, w])).map(([v, w]) => [v, w]));
  };
}

// How-to videos, which people reopen to check a step (tool reviews are watched once, or resumed).
const HOW_TO = new Set(['handtools', 'furniture', 'finishing', 'carving', 'turning', 'smallprojects']);
const FIXTURE_FAMILY = {'ch-hollow-bench': 'handtools', 'ch-shavings-hour': 'furniture', 'ch-mitre-moss': 'finishing', 'ch-tool-drawer': 'tools'};

const DEVICE = {tv: 'dev-living-room-tv', phone: 'dev-ines-phone', laptop: 'dev-ines-laptop', tablet: 'dev-tali-tablet', jossPhone: 'dev-joss-phone', jossTv: 'dev-joss-tv'};
const M = (h, m = 0) => h * 60 + m;

// ---- Ines Calder ----
// Woodworking first, then tools, history and geography, and some science, math and history channels. Never games or
// pranks: the channels on the living-room TV that example 1 is about are channels Ines had never watched.
const INES_TASTE = {'ch-hollow-bench': 3, 'ch-shavings-hour': 6, 'ch-mitre-moss': 2.5, 'ch-tool-drawer': 5, 'ch-spoon-bench': 4, 'ch-quarter-sawn': 7,
  'ch-lathe-linden': 3, 'ch-offcut-office': 2.5, 'ch-rasp-ruler': 5, 'ch-clamp-rack': 2, 'ch-bargain-bench': 3, 'ch-pondwater': 2, 'ch-orbit-kettle': 2,
  'ch-kitchen-atom': 3, 'ch-lantern-ledger': 3, 'ch-old-road': 2, 'ch-tideline': 2, 'ch-ridge-river': 1.5, 'ch-bramble-atlas': 1.5, 'ch-starcrumb': 2,
  'ch-mapleward': 1.2, 'ch-numberwhirl': 1, 'ch-fizzwick': 1.5, 'ch-mossy-scope': 1, 'ch-granary': 1};
const INES_PROFILE = {
  kind: date => U.dayOff(date) ? 'off' : 'work',
  sessions: {
    work: [{from: M(6, 35), to: M(7, 40), p: 0.28, max: 1, more: 0, devices: [[DEVICE.phone, 1]], short: true},
      {from: M(12, 5), to: M(12, 35), p: 0.14, max: 1, more: 0, devices: [[DEVICE.phone, 1]], short: true},
      {from: M(18, 40), to: M(22, 10), p: 0.78, max: 4, more: 0.56, devices: [[DEVICE.tv, 3], [DEVICE.laptop, 2]]}],
    off: [{from: M(7, 30), to: M(10, 40), p: 0.74, max: 4, more: 0.5, devices: [[DEVICE.tv, 2], [DEVICE.laptop, 1], [DEVICE.phone, 1]]},
      {from: M(13, 10), to: M(16, 0), p: 0.3, max: 2, more: 0.35, devices: [[DEVICE.laptop, 1], [DEVICE.phone, 1]]},
      {from: M(18, 30), to: M(21, 55), p: 0.76, max: 4, more: 0.5, devices: [[DEVICE.tv, 3], [DEVICE.laptop, 1]]}],
  },
};
// Vacations without viewing.
// Days away, with no viewing: Ines's trips, and the family's summer holiday, when Tali does not watch either.
const FAMILY_HOLIDAY = ['2026-06-20', '2026-06-28'];
const INES_AWAY = [['2025-07-12', '2025-07-20'], ['2025-12-26', '2025-12-30'], FAMILY_HOLIDAY, ['2026-08-08', '2026-08-15']];
// Quieter weeks: during the US federal government shutdown (1 October to 12 November 2025) NASA's channels, Ines's main
// interest, posted nothing, and she watched about half as much.
const INES_QUIET = [['2025-10-01', '2025-11-12', 0.5]];
const quiet = periods => date => periods.find(([a, b]) => date >= a && date <= b)?.[2] ?? 1;
const TALI_AWAY = [FAMILY_HOLIDAY];

// ---- Tali Calder (supervised from March 2026) ----
const TALI_TASTE = {'ch-starcrumb': 10, 'ch-starclips': 3, 'ch-numberwhirl': 3, 'ch-bramble-atlas': 3, 'ch-yetiframe': 4, 'ch-mapleward': 2, 'ch-pondwater': 3,
  'ch-orbit-kettle': 3, 'ch-kitchen-atom': 2, 'ch-mossy-scope': 3, 'ch-granary': 3, 'ch-abacus-alley': 2, 'ch-muffin-tin': 3, 'ch-paper-comet': 3,
  'ch-cobble-carto': 3, 'ch-gloopwell': 4, 'ch-fizzwick': 4};
const TALI_PROFILE = {
  kind: date => U.schoolDay(date) ? 'school' : 'free',
  sessions: {
    school: [{from: M(15, 20), to: M(17, 50), p: 0.5, max: 3, more: 0.35, devices: [[DEVICE.tablet, 1]]}],
    free: [{from: M(8, 15), to: M(10, 45), p: 0.5, max: 4, more: 0.45, devices: [[DEVICE.tablet, 1]]},
      {from: M(14, 0), to: M(17, 15), p: 0.3, max: 3, more: 0.35, devices: [[DEVICE.tablet, 1]]}],
  },
};

// ---- Joss Amari ----
const JOSS_TASTE = {'ch-lantern-ledger': 6, 'ch-mapleward': 5, 'ch-old-road': 4, 'ch-pondwater': 2, 'ch-orbit-kettle': 3, 'ch-hollow-bench': 3,
  'ch-bargain-bench': 4, 'ch-clamp-rack': 3, 'ch-lagspire': 5, 'ch-turnip-arcade': 3, 'ch-pocket-raccoon': 4, 'ch-cobble-carto': 2, 'ch-respawn-rooster': 2,
  'ch-tideline': 2, 'ch-ridge-river': 2, 'ch-kitchen-atom': 3, 'ch-tool-drawer': 2, 'ch-mitre-moss': 2, 'ch-sock-drawer': 1};
const JOSS_PROFILE = {
  kind: date => U.dayOff(date) ? 'off' : 'work',
  sessions: {
    work: [{from: M(20, 30), to: M(23, 40), p: 0.3, max: 3, more: 0.4, devices: [[DEVICE.jossTv, 2], [DEVICE.jossPhone, 3]]},
      {from: M(7, 40), to: M(8, 20), p: 0.08, max: 1, more: 0, devices: [[DEVICE.jossPhone, 1]], short: true},
      {from: M(12, 10), to: M(12, 50), p: 0.1, max: 1, more: 0, devices: [[DEVICE.jossPhone, 1]], short: true}],
    off: [{from: M(10, 0), to: M(12, 30), p: 0.36, max: 3, more: 0.45, devices: [[DEVICE.jossTv, 2], [DEVICE.jossPhone, 1]]},
      {from: M(14, 20), to: M(17, 30), p: 0.22, max: 2, more: 0.35, devices: [[DEVICE.jossTv, 1], [DEVICE.jossPhone, 1]]},
      {from: M(19, 30), to: M(23, 15), p: 0.45, max: 3, more: 0.4, devices: [[DEVICE.jossTv, 3], [DEVICE.jossPhone, 1]]}],
  },
};

module.exports = {level, available, generate, chooser, sessionsFor, DEVICE, INES_TASTE, INES_PROFILE, INES_AWAY, INES_QUIET, quiet, TALI_AWAY, TALI_TASTE, TALI_PROFILE, JOSS_TASTE, JOSS_PROFILE};
