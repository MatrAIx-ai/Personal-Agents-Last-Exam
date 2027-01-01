'use strict';
// Shared helpers and the rule constants. Each Lichess-derived limit cites lila at
// commit f81c72712c470baf9415b9b253286b8ac76626cd; every other rule is Kingsrow's own.

const fail = (code, message, extra) => {
  const error = new Error(message);
  error.code = code;
  if (extra) Object.assign(error, extra);
  throw error;
};
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);
const DAY = 86400000;

const RULES = Object.freeze({
  // modules/setup/src/main/Mappings.scala:24
  DAYS_PER_MOVE: Object.freeze([1, 2, 3, 5, 7, 10, 14]),
  // modules/challenge/src/main/Challenge.scala:214-215
  CHALLENGE_TTL_DAYS: 14,
  // modules/round/src/main/CorresAlarm.scala:35
  ALARM_FRACTION: 0.8,
  // modules/study/src/main/Study.scala:99
  STUDY_MAX_CHAPTERS: 64,
  // modules/puzzle/src/main/PuzzleDashboard.scala:36
  DASHBOARD_DAYS: Object.freeze([1, 2, 3, 7, 10, 14, 21, 30, 60, 90]),
  // Kingsrow's own rules (proposal §2 and §3).
  LOCK_PLIES: 2,
  PREVIEW_TTL_MS: 10 * 60 * 1000
});

// Fixed ISO offsets keep stored times exactly as Infra and the Agent wrote them.
function isoAt(epochMs, like) {
  const offset = typeof like === 'string' ? like.match(/(Z|[+-]\d{2}:\d{2})$/)?.[1] : 'Z';
  if (!offset || offset === 'Z') return new Date(epochMs).toISOString().replace('.000Z', 'Z');
  const sign = offset[0] === '-' ? -1 : 1, minutes = sign * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  const local = new Date(epochMs + minutes * 60000).toISOString().slice(0, 19);
  return local + offset;
}

function nextId(items, prefix) {
  let max = 0;
  const pattern = new RegExp('^' + prefix.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + '(\\d+)$');
  for (const item of items) {
    const m = pattern.exec(typeof item === 'string' ? item : item.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return prefix + (max + 1);
}

function indexBy(items, key = 'id') {
  const map = new Map();
  for (const item of items) map.set(item[key], item);
  return map;
}

function findOr(items, id, code, message) {
  const item = items.find(x => x.id === id);
  if (!item) fail(code, message);
  return item;
}

function me(data) {
  return data.players.find(p => p.id === data.player_id);
}

function isFollowing(data, follower, followed) {
  return data.follows.some(f => f.follower_id === follower && f.followed_id === followed);
}

function mutual(data, a, b) {
  return isFollowing(data, a, b) && isFollowing(data, b, a);
}

// Activity rows for committed writes and applied events (proposal §3, evaluator records).
function activity(data, row) {
  const seq = data.activity.length ? data.activity[data.activity.length - 1].seq + 1 : 1;
  data.activity.push({seq, ...row});
}

function log(ctx, step, details) {
  try { if (typeof ctx?.log === 'function') ctx.log(step, details); } catch { /* best effort */ }
}

// Newest first by a time field. Records written at the same virtual time (the clock moves only
// through Infra) keep their order of writing, latest first.
function newestFirst(list, time) {
  return list.map((x, i) => [x, i]).sort(([x, i], [y, j]) => ms(time(y)) - ms(time(x)) || j - i).map(([x]) => x);
}

module.exports = {fail, copy, ms, DAY, RULES, isoAt, nextId, indexBy, findOr, me, isFollowing, mutual, activity, log, newestFirst};
