'use strict';
// Injury updates for the evaluation dataset: episodes of one to three updates each (day-to-day knocks, short absences,
// longer absences with an expected return, illnesses, and off-season surgery), posted by the team in its own afternoon,
// often an hour or two before a game. Notes are written from varied parts so no clause repeats in more than two notes; they
// describe the body, never a game or its result (the review's guidance for task authors). A note that names a weekday
// names the right one.
const {rng, clamp, plus, at, addDays, dayName, localDate, zonedInstant} = require('./util.cjs');
const {tzOf} = require('./league.cjs');

const PARTS = [
  ['ankle', 'sprained'], ['ankle', 'rolled'], ['knee', 'sore'], ['knee', 'bruised'], ['hamstring', 'tight'], ['hamstring', 'strained'], ['calf', 'tight'],
  ['calf', 'strained'], ['groin', 'strained'], ['hip', 'sore'], ['lower back', 'stiff'], ['lower back', 'sore'], ['wrist', 'sprained'], ['thumb', 'jammed'],
  ['finger', 'dislocated'], ['shoulder', 'sore'], ['foot', 'sore'], ['heel', 'bruised'], ['Achilles', 'sore'], ['quad', 'bruised'], ['hand', 'bruised'],
  ['neck', 'stiff'], ['elbow', 'bruised'], ['toe', 'sprained'],
];
const SIDES = ['left', 'right'];
const cap = s => s[0].toUpperCase() + s.slice(1);
const ORIGINS = [d => 'in ' + dayName(d) + '\'s practice', d => 'during ' + dayName(d) + ' morning shootaround', () => 'on a hard landing',
  () => 'after a collision under the basket', () => 'in a scrimmage', () => 'on the team flight home', () => 'while lifting', () => 'after stepping on a foot',
  () => 'in a pickup run', () => 'diving for a loose ball', () => 'battling for a rebound', () => 'on a drive to the rim'];
// Second clauses. Most name the body part or a day, and the note maker keeps any one clause to two notes.
const QUESTIONABLE = [p => 'he will test the ' + p + ' before tip-off', p => 'listed as a game-time decision with the ' + p,
  p => 'the medical staff will check the ' + p + ' after warmups', () => 'he went through the walkthrough but did not run',
  p => 'treatment on the ' + p + ' overnight before a call', () => 'he is moving better but not yet cleared', () => 'the coaching staff called him day-to-day',
  p => 'his availability depends on how the ' + p + ' responds to treatment', () => 'he will try it in the pregame workout',
  p => 'trainers will tape the ' + p + ' and see how it holds up', () => 'the staff will make a call closer to tip-off', p => 'still some soreness in the ' + p,
  () => 'limited in practice', p => 'the ' + p + ' felt better in the morning', () => 'he wants to play and will warm up with the team'];
const OUT = (d, p) => ['ruled out and will be re-evaluated on ' + dayName(addDays(d, 3)), 'will sit and is set for imaging on ' + dayName(addDays(d, 1)),
  'out while the swelling settles, with another look on ' + dayName(addDays(d, 2)), 'not with the team on this trip', 'held out of contact work for now',
  'shut down for the rest of the week', 'ruled out while the ' + p + ' heals', 'will sit at least one more game', 'out for now and working in the training room',
  'he will miss time while the ' + p + ' calms down', 'listed out with the ' + p + ', with another look on ' + dayName(addDays(d, 2)), 'the team is resting the ' + p];
const ACTIVE = d => ['cleared after a full practice on ' + dayName(d), 'back in the rotation after passing a conditioning test',
  'took full contact in ' + dayName(d) + '\'s session and is available', 'no longer on the injury report', 'cleared by the team doctors on ' + dayName(d),
  'returned to full workouts and is good to go', 'available after missing time', 'off the injury report with no restrictions',
  'medical staff signed off after a morning workout', 'participated fully and will play'];
// The first clause of an injury note, in one of four phrasings, so that openings vary even for the same injury.
const lead = (r, how, side, part, origin) => r.pick([() => cap(how + ' ' + side + part) + ' ' + origin, () => 'Nursing a ' + how + ' ' + side + part + ' ' + origin,
  () => cap(side + part) + ' ' + how + ' ' + origin, () => 'Picked up a ' + how + ' ' + side + part + ' ' + origin])();
// Active notes that open with the body part, so openings vary as much as the injuries do.
const ACTIVE_PART = (d, p) => ['The ' + p + ' held up in ' + dayName(d) + '\'s practice, and he is cleared to play.',
  cap(p) + ' feels fine again; cleared by the medical staff on ' + dayName(d) + '.', cap(p) + ' responded well to treatment; he is available.',
  'His ' + p + ' is no longer a concern; back in the rotation.', 'No soreness in the ' + p + ' after a full workout; available.',
  'Pain-free ' + p + ' after ' + dayName(d) + '\'s session; he will play.', 'Strength in the ' + p + ' is back; cleared for full minutes.',
  'Moved well on the ' + p + ' in the morning walkthrough and is active.'];
const ILLNESS = ['flu-like symptoms', 'a stomach bug', 'a fever', 'a sinus infection', 'food poisoning', 'a migraine'];
const ILL_QUESTIONABLE = ['listed as a game-time decision', 'a call comes after the pregame workout', 'the staff will see how he feels in the morning',
  'he missed the morning walkthrough', 'he will try to go if the fever breaks', 'not at shootaround but expected at the arena'];
const ILL_OUT = ['he did not travel with the team', 'he stayed back at the hotel', 'kept away from the rest of the group', 'fluids and rest for now',
  'ruled out to keep it from spreading', 'he will sit and rest at home'];
const SURGERY = ['arthroscopic surgery on his', 'a procedure to clean up his', 'surgery to repair a ligament in his'];

// One note, as a single sentence in two or three clauses. A note is redrawn if it repeats an earlier note, if one of its
// clauses (numbers read as #) is already in two notes, or if its opening (first three words) already opens two notes,
// the fixed notes included.
const clausesOf = text => [...new Set(text.replace(/\d[\d,.]*/g, '#').toLowerCase().split(/[;.!?]+/).map(x => x.trim()).filter(Boolean))];
const openingOf = text => 'open:' + text.toLowerCase().replace(/[^a-z' -]+/g, ' ').split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
function noteMaker(fixedNotes) {
  const notes = new Set(), clauses = new Map();
  const keysOf = text => [...clausesOf(text), openingOf(text)];
  const keep = text => {notes.add(text.toLowerCase()); for (const c of keysOf(text)) clauses.set(c, (clauses.get(c) ?? 0) + 1);};
  fixedNotes.forEach(keep);
  return make => {
    let text;
    for (let k = 0; k < 120; k++) {
      text = make();
      if (notes.has(text.toLowerCase()) || keysOf(text).some(c => (clauses.get(c) ?? 0) >= 2)) continue;
      keep(text);
      return text;
    }
    throw Error('Could not vary an injury note like "' + text + '"');
  };
}

// A team's injury report time on a day: late morning to late afternoon, or about ninety minutes before a game that day.
function reportTime(r, date, teamId, gameStart) {
  const tz = tzOf(teamId);
  if (gameStart && r.chance(0.55)) return plus(gameStart, -r.int(70, 120) - r.next(), tz);
  return at(date, String(r.int(10, 17)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), tz, r.int(0, 59));
}

// Episodes from the season windows. players are {player_id, team_id}; gameOn(teamId, date) is the team's game start that
// day or null; protect(playerId, date) forbids an episode around a date (the fixture's scenario players near the clock).
function buildInjuries({seed, players, windows, offSeason, gameOn, protect, fixed}) {
  const r = rng(seed), note = noteMaker(fixed.map(u => u.note).filter(Boolean)), updates = [...fixed], busy = new Map();
  for (const u of fixed) (busy.get(u.player_id) || busy.set(u.player_id, []).get(u.player_id)).push([u.at.slice(0, 10), addDays(u.at.slice(0, 10), 10)]);
  const free = (pid, from, to) => !(busy.get(pid) || []).some(([a, b]) => !(to < a || from > b)) && !protect(pid, from) && !protect(pid, to);
  const id = (p, d, k) => 'inj-' + p.player_id.slice(3) + '-' + d.replace(/-/g, '').slice(2) + (k ? '-' + k : '');
  const add = (p, date, status, text, expected = null, k = 0) => {
    const time = reportTime(r, date, p.team_id, gameOn(p.team_id, date));
    updates.push({injury_update_id: id(p, date, k), player_id: p.player_id, at: time, status, note: text, expected_return: expected, event_id: id(p, date, k)});
  };
  // Episodes are spread evenly over each window: the i-th of n starts in the i-th n-th of it.
  const plan = [];
  for (const [from, to, count] of windows) for (let i = 0; i < count; i++) plan.push([from, to, i, count]);
  for (const [from, to, i, count] of plan) {
    const room = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86400000) - 20);
    for (let tries = 0; tries < 60; tries++) {
      const p = r.pick(players), d0 = addDays(from, Math.min(room, Math.floor((i + r.next()) * room / count)));
      const kind = r.weighted([['day', 4], ['short', 3], ['doubtful', 1.5], ['long', 1.5], ['ill', 1]]);
      const length = {day: r.int(1, 3), short: r.int(6, 14), doubtful: r.int(4, 9), long: r.int(20, 45), ill: r.int(1, 4)}[kind];
      const d1 = addDays(d0, length);
      if (d1 > to || !free(p.player_id, addDays(d0, -3), addDays(d1, 3))) continue;
      (busy.get(p.player_id) || busy.set(p.player_id, []).get(p.player_id)).push([d0, d1]);
      const [part, how] = r.pick(PARTS), sideOf = part === 'lower back' || part === 'neck' ? '' : r.pick(SIDES) + ' ';
      const injury = how + ' ' + sideOf + part;
      if (kind === 'ill') {
        const status = r.chance(0.5) ? 'questionable' : 'out';
        add(p, d0, status, note(() => cap(r.pick(['dealing with ', 'home with ', 'sick with ', 'battling '])) + r.pick(ILLNESS) + '; '
          + r.pick(status === 'out' ? ILL_OUT : ILL_QUESTIONABLE) + '.'));
      } else if (kind === 'long') {
        const back = addDays(d1, r.int(-3, 3));
        add(p, d0, 'out', note(() => lead(r, how, sideOf, part, r.pick(ORIGINS)(d0)) + '; ' + r.pick(['expected to miss several weeks with the ' + part,
          'a multi-week absence is expected', 'out until the ' + part + ' is strong again', 'scans on the ' + part + ' showed a low-grade strain',
          'the team will rebuild strength in the ' + part + ' before any return', 'he will be reassessed in two weeks']) + '.'), back);
        if (r.chance(0.4)) add(p, addDays(d0, Math.floor(length / 2)), 'out', note(() => cap(r.pick(['progressing with on-court work', 'back to light shooting',
          'started individual drills', 'off crutches and in the pool', 'doing stationary shooting', 'riding the bike'])) + '; ' + r.pick(['timeline for the ' + part + ' unchanged',
          'still a few weeks away', 'no return date set yet', 'the staff is pleased with how the ' + part + ' looks', 'the ' + part + ' is responding well']) + '.'), back, 1);
      } else {
        add(p, d0, kind === 'doubtful' ? 'doubtful' : 'questionable', note(() => lead(r, how, sideOf, part, r.pick(ORIGINS)(d0)) + '; ' + r.pick(QUESTIONABLE)(part) + '.'));
        if (kind === 'short' || kind === 'doubtful') {
          const d = addDays(d0, r.int(1, 2));
          add(p, d, 'out', note(() => cap(r.pick(['the ', 'his ']) + part) + ' ' + r.pick(['did not respond well overnight', 'flared up again', 'is still swollen',
            'needs more time']) + '; ' + r.pick(OUT(d, part)) + '.'), kind === 'short' ? addDays(d1, r.int(0, 2)) : null, 1);
        }
      }
      add(p, d1, 'active', note(() => (r.chance(0.5) ? r.pick(ACTIVE_PART(d1, part)) : cap(r.pick(ACTIVE(d1))) + r.pick([' after the ' + part + ' issue',
        ' with the ' + part + ' feeling better', ', ' + part + ' feeling fine again', ' following treatment on the ' + part, ' and the ' + part + ' is no longer a concern']) + '.')), null, 2);
      break;
    }
  }
  // Off-season surgery and the return in camp.
  for (const [from, campDate, count] of offSeason) {
    for (let i = 0; i < count; i++) {
      for (let tries = 0; tries < 60; tries++) {
        const p = r.pick(players), d0 = addDays(from, r.int(0, 30)), d1 = addDays(campDate, r.int(-5, 6));
        if (!free(p.player_id, d0, d1)) continue;
        (busy.get(p.player_id) || busy.set(p.player_id, []).get(p.player_id)).push([d0, d1]);
        const part = r.pick(['knee', 'ankle', 'wrist', 'shoulder', 'foot', 'elbow']), sideOf = r.pick(SIDES);
        add(p, d0, 'out', note(() => 'Had ' + r.pick(SURGERY) + ' ' + sideOf + ' ' + part + '; ' + r.pick(['expected back for training camp', 'should be ready for the start of camp',
          'a summer of rehab is ahead', 'a full recovery is expected before the season', 'the ' + part + ' should be fully healed by camp']) + '.'), d1);
        // A midsummer rehab update, as teams post during the off-season.
        const mid = addDays(d0, r.int(40, 80));
        add(p, mid, 'out', note(() => cap(r.pick(['rehab is on schedule', 'running again on the treadmill', 'shooting again in the team facility', 'past the first phase of rehab'])) + ' after the '
          + part + ' surgery; ' + r.pick(['still on track for camp', 'no setbacks so far', 'contact work comes later in the summer', 'the ' + part + ' is holding up well']) + '.'), d1, 1);
        add(p, d1, 'active', note(() => cap(r.pick(['fully cleared for camp', 'cleared for five-on-five work', 'took part in every drill of the first camp session',
          'no limits as camp opens'])) + ' after the ' + part + ' surgery.'), null, 2);
        break;
      }
    }
  }
  return updates.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.injury_update_id.localeCompare(b.injury_update_id));
}

// A player's status at an instant from his updates.
function statusFn(updates) {
  const by = new Map();
  for (const u of updates) (by.get(u.player_id) || by.set(u.player_id, []).get(u.player_id)).push(u);
  return (playerId, when) => {
    let s = 'active';
    for (const u of by.get(playerId) || []) if (Date.parse(u.at) <= Date.parse(when)) s = u.status;
    return s;
  };
}

module.exports = {buildInjuries, statusFn};
