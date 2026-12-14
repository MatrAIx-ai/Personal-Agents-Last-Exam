'use strict';
// Injury updates for the evaluation dataset, as a league's injury report runs. During a season each team's players get
// hurt at the team's own rate for that season (some teams are hit harder than others), so on a given day most teams list
// one to four players and a few list none; a team never lists more than `maxListed` at once. The report mixes
// day-to-day knocks and illnesses with absences of one to two weeks, multi-week injuries with an expected return, and
// long ones. An injury that runs past the team's last game ends at the next training camp, with a rehab update in the
// summer; players also have off-season surgery. A team posts in its own afternoon, often an hour or two before a game.
// A player is removed from the report by an active update, usually with no note. Notes are written from varied parts so
// that no clause and no opening (first three words) is in more than `cap` notes; they describe the body, never a game or
// its result (the review's guidance for task authors), and a note that names a weekday names the right one. The
// simulation starts before the window so the first day already has a full report: an injury that began before `start`
// and still runs then is carried in by one update in its first days. Updates after `until` (the dataset clock) are not
// kept: a player still out then stays out, with his expected return.
const {rng, plus, at, addDays, dayName} = require('./util.cjs');
const {tzOf} = require('./league.cjs');

const PARTS = [
  ['ankle', 'sprained'], ['ankle', 'rolled'], ['knee', 'sore'], ['knee', 'bruised'], ['hamstring', 'tight'], ['hamstring', 'strained'], ['calf', 'tight'],
  ['calf', 'strained'], ['groin', 'strained'], ['hip', 'sore'], ['lower back', 'stiff'], ['lower back', 'sore'], ['wrist', 'sprained'], ['thumb', 'jammed'],
  ['finger', 'dislocated'], ['shoulder', 'sore'], ['foot', 'sore'], ['heel', 'bruised'], ['Achilles', 'sore'], ['quad', 'bruised'], ['hand', 'bruised'],
  ['neck', 'stiff'], ['elbow', 'bruised'], ['toe', 'sprained'],
];
const SIDES = ['left', 'right'];
// The kinds of injury and how often each starts: day-to-day knocks, illnesses, one to two weeks, multi-week, long.
const MIX = [['day', 26], ['ill', 7], ['short', 27], ['multi', 28], ['long', 12]];
const cap = s => s[0].toUpperCase() + s.slice(1);
const an = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ');
const ORIGINS = [d => 'in ' + dayName(d) + '\'s practice', d => 'during ' + dayName(d) + ' morning shootaround', () => 'on a hard landing',
  () => 'after a collision under the basket', () => 'in a scrimmage', () => 'on the team flight home', () => 'while lifting', () => 'after stepping on a foot',
  () => 'in a pickup run', () => 'diving for a loose ball', () => 'battling for a rebound', () => 'on a drive to the rim', () => 'in a conditioning drill',
  () => 'closing out on a shooter', () => 'on an awkward fall', () => 'fighting through a screen', () => 'in a full-court drill'];
// Second clauses of a questionable note. Most name the body part or a day.
const QUESTIONABLE = [p => 'he will test the ' + p + ' before tip-off', p => 'listed as a game-time decision with the ' + p,
  p => 'the medical staff will check the ' + p + ' after warmups', () => 'he went through the walkthrough but did not run',
  p => 'treatment on the ' + p + ' overnight before a call', () => 'he is moving better but not yet cleared', () => 'the coaching staff called him day-to-day',
  p => 'his availability depends on how the ' + p + ' responds to treatment', () => 'he will try it in the pregame workout',
  p => 'trainers will tape the ' + p + ' and see how it holds up', () => 'the staff will make a call closer to tip-off', p => 'still some soreness in the ' + p,
  () => 'limited in practice', p => 'the ' + p + ' felt better in the morning', () => 'he wants to play and will warm up with the team',
  p => 'the ' + p + ' is still tender', p => 'he is getting treatment on the ' + p, () => 'the team lists him as day-to-day',
  p => 'he will go through shootaround with the ' + p + ' wrapped', () => 'a decision comes after the morning shootaround'];
const DOUBTFUL = [() => 'unlikely to play', () => 'he is not expected to suit up', p => 'the ' + p + ' is too sore to go full speed', () => 'a long shot to play',
  p => 'he could not run on the ' + p + ' at practice', () => 'the team is leaning toward resting him', p => 'the ' + p + ' kept him out of practice'];
const OUT = (d, p) => ['ruled out and will be re-evaluated on ' + dayName(addDays(d, 3)), 'will sit and is set for imaging on ' + dayName(addDays(d, 1)),
  'out while the swelling settles, with another look on ' + dayName(addDays(d, 2)), 'not with the team on this trip', 'held out of contact work for now',
  'shut down for the rest of the week', 'ruled out while the ' + p + ' heals', 'will sit at least one more game', 'out for now and working in the training room',
  'he will miss time while the ' + p + ' calms down', 'listed out with the ' + p + ', with another look on ' + dayName(addDays(d, 2)), 'the team is resting the ' + p,
  'out until the ' + p + ' settles down', 'he stays out while the staff manages the ' + p, 'ruled out with a re-check on ' + dayName(addDays(d, 4))];
// The first clause of the update that rules a day-to-day player out.
const SETBACK = [...['did not respond well overnight', 'flared up again', 'is still swollen', 'needs more time', 'stiffened up overnight', 'is still bothering him',
  'did not loosen up', 'is still sore after treatment'].map((v, i) => p => cap((i % 2 ? 'the ' : 'his ') + p) + ' ' + v),
  p => 'Swelling in the ' + p + ' has not gone down', p => 'Still feeling the ' + p, p => 'No improvement in the ' + p, p => 'More soreness in the ' + p,
  p => 'Woke up with the ' + p + ' tight', p => 'A setback with the ' + p, p => 'Could not shake the ' + p + ' soreness'];
const ACTIVE = d => ['cleared after a full practice on ' + dayName(d), 'back in the rotation after passing a conditioning test',
  'took full contact in ' + dayName(d) + '\'s session and is available', 'no longer on the injury report', 'cleared by the team doctors on ' + dayName(d),
  'returned to full workouts and is good to go', 'available after missing time', 'off the injury report with no restrictions',
  'medical staff signed off after a morning workout', 'participated fully and will play'];
// The first clause of a short-injury note, in one of eight phrasings, so that openings vary even for the same injury.
const lead = (r, how, side, part, origin) => r.pick([() => cap(how + ' ' + side + part) + ' ' + origin, () => 'Nursing ' + an(how) + how + ' ' + side + part + ' ' + origin,
  () => cap(side + part) + ' ' + how + ' ' + origin, () => 'Picked up ' + an(how) + how + ' ' + side + part + ' ' + origin,
  () => 'Dealing with ' + an(how) + how + ' ' + side + part + ' ' + origin, () => 'Has ' + an(how) + how + ' ' + side + part + ' ' + origin,
  () => 'Tweaked his ' + side + part + ' ' + origin, () => cap(side + part) + ' soreness ' + origin])();
// Active notes that open with the body part, so openings vary as much as the injuries do.
const ACTIVE_PART = (d, p) => ['The ' + p + ' held up in ' + dayName(d) + '\'s practice, and he is cleared to play.',
  cap(p) + ' feels fine again; cleared by the medical staff on ' + dayName(d) + '.', cap(p) + ' responded well to treatment; he is available.',
  'His ' + p + ' is no longer a concern; back in the rotation.', 'No soreness in the ' + p + ' after a full workout; available.',
  'Pain-free ' + p + ' after ' + dayName(d) + '\'s session; he will play.', 'Strength in the ' + p + ' is back; cleared for full minutes.',
  'Moved well on the ' + p + ' in the morning walkthrough and is active.'];
const ILLNESS = ['flu-like symptoms', 'a stomach bug', 'a fever', 'a sinus infection', 'food poisoning', 'a migraine', 'a respiratory illness', 'a viral infection',
  'strep throat', 'a bad cold', 'a stomach virus', 'tonsillitis'];
const ILL_LEAD = ['dealing with ', 'home with ', 'sick with ', 'battling ', 'under the weather with ', 'laid up with ', 'fighting off '];
const ILL_QUESTIONABLE = ['listed as a game-time decision', 'a call comes after the pregame workout', 'the staff will see how he feels in the morning',
  'he missed the morning walkthrough', 'he will try to go if the fever breaks', 'not at shootaround but expected at the arena', 'he is resting and drinking fluids',
  'he will be checked again before tip-off'];
const ILL_OUT = ['he did not travel with the team', 'he stayed back at the hotel', 'kept away from the rest of the group', 'fluids and rest for now',
  'ruled out to keep it from spreading', 'he will sit and rest at home', 'the team sent him home from practice', 'he is out until the symptoms clear'];
// Longer injuries: a diagnosis (text, and the body part later notes name), how it is announced, and what comes next.
const DX = [s => ['grade 2 ' + s + 'hamstring strain', 'hamstring'], s => ['stress reaction in the ' + s + 'foot', 'foot'], s => ['bone bruise in the ' + s + 'knee', 'knee'],
  s => ['sprained MCL in the ' + s + 'knee', 'knee'], s => ['fractured ' + s + 'wrist', 'wrist'], s => ['torn ligament in the ' + s + 'thumb', 'thumb'],
  s => ['high ' + s + 'ankle sprain', 'ankle'], s => ['strained ' + s + 'calf', 'calf'], s => ['partially torn plantar fascia in the ' + s + 'foot', 'foot'],
  s => ['broken ' + s + 'hand', 'hand'], () => ['herniated disc in the lower back', 'back'], s => ['torn meniscus in the ' + s + 'knee', 'knee'],
  s => ['strained ' + s + 'adductor', 'adductor'], s => ['dislocated ' + s + 'shoulder', 'shoulder'], s => ['sprained ' + s + 'elbow', 'elbow'],
  () => ['abdominal strain', 'abdomen'], s => ['fractured ' + s + 'big toe', 'toe'], s => ['grade 1 ' + s + 'quad strain', 'quad'],
  s => ['strained ' + s + 'oblique', 'oblique'], s => ['sore patellar tendon in the ' + s + 'knee', 'knee'], s => ['fractured ' + s + 'rib', 'rib'],
  s => ['sprained ' + s + 'ankle ligament', 'ankle'], s => ['strained ' + s + 'hip flexor', 'hip'], s => ['bruised ' + s + 'tailbone', 'tailbone']];
const DX_LEAD = [(dx, o) => 'Diagnosed with ' + an(dx) + dx + ' ' + o, dx => 'An MRI confirmed ' + an(dx) + dx, dx => 'Imaging showed ' + an(dx) + dx,
  (dx, o) => 'Suffered ' + an(dx) + dx + ' ' + o, (dx, o) => cap(dx) + ' ' + o, dx => 'Out with ' + an(dx) + dx, dx => 'Sidelined by ' + an(dx) + dx,
  dx => 'Scans revealed ' + an(dx) + dx, (dx, o, p) => 'Hurt his ' + p + ' ' + o + '; tests showed ' + an(dx) + dx];
const DX_NEXT = [p => 'expected to miss several weeks with the ' + p, () => 'a multi-week absence is expected', p => 'out until the ' + p + ' is strong again',
  () => 'he will be reassessed in two weeks', p => 'the team will rebuild strength in the ' + p + ' before any return', () => 'surgery is not needed',
  p => (['foot', 'ankle', 'toe'].includes(p) ? 'he will be in a walking boot for now' : ['knee', 'wrist', 'thumb', 'elbow', 'shoulder', 'hand', 'back'].includes(p)
    ? 'he will wear a brace on the ' + p + ' for now' : 'he will limit work on the ' + p + ' for now'), () => 'no timeline beyond a few weeks', (p, w) => 'he is expected to miss about ' + w + ' weeks',
  p => 'rehab on the ' + p + ' starts this week', () => 'the staff will re-examine him later this month', p => 'the ' + p + ' needs time to heal before any court work',
  () => 'a specialist confirmed the plan', () => 'he will be immobilized for a couple of weeks', () => 'he is out indefinitely',
  p => 'a second opinion on the ' + p + ' backed the plan', (p, w) => 'the team expects him back in ' + (w - 1) + ' to ' + (w + 1) + ' weeks'];
// For an injury that will end the player's season.
const DX_SEASON = [() => 'he will miss the rest of the season', () => 'season-ending surgery is planned', () => 'he is expected back for training camp',
  p => 'the ' + p + ' needs a full summer of rehab', () => 'the team has ruled him out for the season'];
const PROGRESS = ['progressing with on-court work', 'back to light shooting', 'started individual drills', 'off crutches and in the pool', 'doing stationary shooting',
  'riding the bike', 'out of the walking boot', 'running on an anti-gravity treadmill', 'doing form shooting', 'back on the court for set shots', 'started light jogging',
  'lifting with the upper body', 'doing pool workouts', 'went through a light workout', 'working on balance and mobility', 'shooting free throws again',
  'did some ballhandling drills', 'back at the practice facility'];
const PROGRESS_NEXT = [p => 'timeline for the ' + p + ' unchanged', () => 'still a few weeks away', () => 'no return date set yet',
  p => 'the staff is pleased with how the ' + p + ' looks', p => 'the ' + p + ' is responding well', () => 'contact work is the next step',
  () => 'he has not practiced with the team yet', () => 'he remains out for now', p => 'no setbacks with the ' + p, () => 'the plan has not changed',
  p => 'swelling in the ' + p + ' is down', () => 'another check comes next week'];
// A player close to a return: upgraded to questionable.
const NEARING = [p => 'upgraded to questionable after a full practice', p => 'went through contact work with the ' + p + ' taped', () => 'back at full-team practice',
  p => 'the ' + p + ' held up in a five-on-five scrimmage', () => 'close to a return after a week of contact drills', () => 'took part in the morning walkthrough',
  p => 'allowed contact on the ' + p + ' but not yet games', () => 'practiced fully for the first time in weeks', p => 'no pain in the ' + p + ' after a hard workout',
  () => 'moved up to questionable as he ramps up', () => 'did all of the team session', p => p + ' feels close to full strength', p => 'his ' + p + ' is close to full strength',
  () => 'listed questionable after two full practices', () => 'now questionable as he works back', () => 'ramping up after a full week of practice',
  () => 'returned to practice with the second unit', () => 'scrimmaged with the reserves', () => 'expected back soon after a week of contact drills',
  p => 'the ' + p + ' responded well to a full practice', () => 'went through the whole shootaround', () => 'finished a full-court workout without trouble'];
const NEARING_NEXT = [() => 'a game-time decision', () => 'listed day-to-day', () => 'the staff wants one more practice first', () => 'his minutes would be limited at first',
  p => 'the team will see how the ' + p + ' responds overnight', () => 'a return is close', () => 'the coaches will decide after warmups',
  () => 'he could be back this week', p => 'conditioning, not the ' + p + ', is the last hurdle'];
const CARRY = ['Remains out with the ', 'Still sidelined by the ', 'Continues rehab on the ', 'Still working back from the ', 'Out again this week with the '];
const CARRY_LISTED = ['Still listed with the ', 'Day-to-day with the ', 'Still managing the ', 'Playing through the ', 'Questionable again with the '];
const SURGERY = ['arthroscopic surgery on his', 'a procedure to clean up his', 'surgery to repair a ligament in his', 'minor surgery on his'];

// One note, as a single sentence in two or three clauses. A note is redrawn if it repeats an earlier note, if one of its
// clauses (numbers read as #) is already in `limit` notes, or if its opening (first three words) already opens `limit`
// notes, the fixed notes included. An optional note (a return's) is left out when no variant is left.
const clausesOf = text => [...new Set(text.replace(/\d[\d,.]*/g, '#').toLowerCase().split(/[;.!?]+/).map(x => x.trim()).filter(Boolean))];
const openingOf = text => 'open:' + text.toLowerCase().replace(/[^a-z' -]+/g, ' ').split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
function noteMaker(fixedNotes, limit) {
  const notes = new Set(), clauses = new Map();
  const keysOf = text => [...clausesOf(text), openingOf(text)];
  const keep = text => {notes.add(text.toLowerCase()); for (const c of keysOf(text)) clauses.set(c, (clauses.get(c) ?? 0) + 1);};
  fixedNotes.forEach(keep);
  return (make, optional = false) => {
    let text;
    for (let k = 0; k < 200; k++) {
      text = make();
      if (notes.has(text.toLowerCase()) || keysOf(text).some(c => (clauses.get(c) ?? 0) >= limit)) continue;
      keep(text);
      return text;
    }
    if (optional) return null;
    if (process.env.DEBUG) console.error(notes.size, keysOf(text).map(c => c + '=' + (clauses.get(c) ?? 0)).join(' | '));
    throw Error('Could not vary an injury note like "' + text + '"');
  };
}

// A team's injury report time on a day: late morning to late afternoon, or about ninety minutes before a game that day
// when that is still within the team's own day (a late game in another zone falls back to the afternoon).
function reportTime(r, date, teamId, gameStart) {
  const tz = tzOf(teamId);
  if (gameStart && r.chance(0.55)) {
    const time = plus(gameStart, -r.int(70, 120) - r.next(), tz), hour = Number(time.slice(11, 13));
    if (time.slice(0, 10) === date && hour >= 9 && hour < 21) return time;
  }
  return at(date, String(r.int(10, 17)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), tz, r.int(0, 59));
}

// players are {player_id, team_id}. seasons are [{from, end: Map(team -> its last game day), camp}] in order: a team is in
// season from the season's first day to its own last game, and camp is the next training camp. gameOn(teamId, date) is
// the team's game start that day or null; protect(playerId, date) forbids an injury around a date (the fixture's scenario
// players near the clock). rate is the chance a team has a new injury on a day of its season (times the team's own
// factor for that season); offSeason is [[from, campDate, count]] surgeries. followed are the players the accounts follow.
function buildInjuries({seed, players, seasons, offSeason, gameOn, protect, fixed, warmup, start, until, rate, maxListed, limit, followed = new Set()}) {
  const r = rng(seed), note = noteMaker(fixed.map(u => u.note).filter(Boolean), limit), updates = [...fixed], busy = new Map(), listed = new Map();
  const spans = (map, key) => map.get(key) || map.set(key, []).get(key);
  const teamOf = new Map(players.map(p => [p.player_id, p.team_id]));
  for (const u of fixed) {
    spans(busy, u.player_id).push([u.at.slice(0, 10), addDays(u.at.slice(0, 10), 10)]);
    if (u.status !== 'active') spans(listed, teamOf.get(u.player_id)).push([u.at.slice(0, 10), addDays(u.at.slice(0, 10), 10)]);
  }
  const free = (pid, from, to) => !spans(busy, pid).some(([a, b]) => !(to < a || from > b)) && !protect(pid, from) && !protect(pid, to);
  const id = (p, d, k) => 'inj-' + p.player_id.slice(3) + '-' + d.replace(/-/g, '').slice(2) + (k ? '-' + k : '');
  const roster = new Map();
  for (const p of players) spans(roster, p.team_id).push(p);
  const teams = [...roster.keys()].sort();
  const untilDate = until.slice(0, 10);
  // A team's season on a day, if it is in one.
  const seasonOf = (teamId, d) => seasons.find(s => d >= s.from && d <= (s.end.get(teamId) ?? s.from)) || null;
  // Each team's own injury rate for each season.
  const factor = new Map(seasons.flatMap(s => teams.map(t => [s.from + '|' + t, 0.55 + r.next() * 0.95])));

  // One injury: its updates, worked out in full; start and until are applied after.
  function episode(p, d0, season) {
    const t = p.team_id, end = season.end.get(t), list = [];
    const add = (date, status, text, expected = null, k = 0) => {
      const time = reportTime(r, date, t, gameOn(t, date));
      list.push({injury_update_id: id(p, date, k), player_id: p.player_id, at: time, status, note: text, expected_return: expected && expected > date ? expected : null,
        event_id: id(p, date, k)});
    };
    // The return, usually with no note (the team takes him off the report), but always with one for a player the
    // accounts follow (their notices show it); an illness's note names no body part.
    const back = (date, part) => add(date, 'active', !r.chance(0.2) && !followed.has(p.player_id) ? null : part ? note(() => (r.chance(0.5) ? r.pick(ACTIVE_PART(date, part)) : cap(r.pick(ACTIVE(date)))
      + r.pick([' after the ' + part + ' issue', ' with the ' + part + ' feeling better', ', ' + part + ' feeling fine again', ' following treatment on the ' + part,
        ' and the ' + part + ' is no longer a concern']) + '.'), true) : note(() => cap(r.pick(ACTIVE(date))) + r.pick([' after the illness', ' now that he is feeling better',
        ' after a few days of rest']) + '.', true), null, 2);
    // An upgrade to questionable a few days before the return, on a date after every earlier update.
    const nearing = (date, part, d1, k) => {
      if (date <= list.at(-1).at.slice(0, 10) || date >= d1) return;
      add(date, 'questionable', note(() => cap(r.pick(NEARING)(part)) + '; ' + r.pick(NEARING_NEXT)(part) + '.'), d1, k);
    };
    const kind = r.weighted(MIX);
    let length = {day: r.int(3, 12), ill: r.int(1, 5), short: r.int(8, 21), multi: r.int(24, 66), long: r.int(70, 170)}[kind], d1 = addDays(d0, length);
    // A long injury that outlasts the team's season ends at the next camp.
    const seasonEnding = kind === 'long' && d1 > addDays(end, 7) && season.camp && r.chance(0.5);
    if (seasonEnding) d1 = addDays(season.camp, r.int(-4, 6));
    const from = addDays(d0, -3), to = addDays(d1, 3);
    if (!free(p.player_id, from, to)) return null;
    const side = r.pick(SIDES) + ' ';
    if (kind === 'ill') {
      const status = r.chance(0.5) ? 'questionable' : 'out';
      add(d0, status, note(() => cap(r.pick(ILL_LEAD)) + r.pick(ILLNESS) + '; ' + r.pick(status === 'out' ? ILL_OUT : ILL_QUESTIONABLE) + '.'));
      back(d1, null);
      return {list, d1, from, to, part: null};
    }
    if (kind === 'multi' || kind === 'long') {
      const [dx, part] = r.pick(DX)(side), weeks = Math.max(2, Math.round(length / 7));
      const expected = seasonEnding ? d1 : addDays(d1, r.int(-3, 3));
      add(d0, 'out', note(() => r.pick(DX_LEAD)(dx, r.pick(ORIGINS)(d0), part) + '; ' + (seasonEnding ? r.pick(DX_SEASON)(part) : r.pick(DX_NEXT)(part, weeks)) + '.'), expected);
      const step = (date, k) => add(date, 'out', note(() => cap(r.pick(PROGRESS)) + '; ' + r.pick(PROGRESS_NEXT)(part) + '.'), expected, k);
      if (seasonEnding) {
        // A rehab update in the summer, as teams post during the off-season.
        const mid = addDays(end, r.int(30, 70));
        if (mid > addDays(d0, 5) && mid < addDays(d1, -5)) step(mid, 1);
      } else if (kind === 'long' || r.chance(0.35)) step(addDays(d0, Math.floor(length * (kind === 'long' ? 0.4 : 0.5))), 1);
      if (kind === 'long' && !seasonEnding && r.chance(0.3)) step(addDays(d0, Math.floor(length * 0.75)), 3);
      // Near the end he is often upgraded to questionable for a few days, as teams list a player close to a return.
      if (!seasonEnding && r.chance(0.5)) nearing(addDays(d1, -Math.max(3, Math.round(length * (0.2 + 0.15 * r.next())))), part, d1, 5);
      back(d1, part);
      return {list, d1, from, to, part};
    }
    const [part, how] = r.pick(PARTS), sideOf = part === 'lower back' || part === 'neck' ? '' : side;
    const first = kind === 'short' && r.chance(0.3) ? 'doubtful' : 'questionable';
    add(d0, first, note(() => lead(r, how, sideOf, part, r.pick(ORIGINS)(d0)) + '; ' + r.pick(first === 'doubtful' ? DOUBTFUL : QUESTIONABLE)(part) + '.'));
    if (kind === 'short' || (length >= 3 && r.chance(0.25))) {
      const d = addDays(d0, kind === 'short' ? r.int(1, 2) : 1);
      add(d, 'out', note(() => r.pick(SETBACK)(part) + '; ' + r.pick(OUT(d, part)) + '.'),
      kind === 'short' ? addDays(d1, r.int(0, 2)) : null, 1);
      if (kind === 'short' && r.chance(0.25)) nearing(addDays(d1, -r.int(2, 4)), part, d1, 5);
    }
    back(d1, part);
    return {list, d1, from, to, part};
  }

  // Off-season surgery and the return in camp, placed first so the season's injuries respect the team's limit.
  for (const [from, campDate, count] of offSeason) {
    for (let i = 0; i < count; i++) {
      for (let tries = 0; tries < 60; tries++) {
        const p = r.pick(players), d0 = addDays(from, r.int(0, 30)), d1 = addDays(campDate, r.int(-5, 6));
        if (!free(p.player_id, d0, d1) || spans(listed, p.team_id).filter(([a, b]) => a <= d1 && d0 <= b).length >= maxListed) continue;
        spans(busy, p.player_id).push([d0, d1]);
        spans(listed, p.team_id).push([d0, d1]);
        const part = r.pick(['knee', 'ankle', 'wrist', 'shoulder', 'foot', 'elbow']), sideOf = r.pick(SIDES);
        const add = (date, status, text, expected, k) => updates.push({injury_update_id: id(p, date, k), player_id: p.player_id, at: reportTime(r, date, p.team_id, null),
          status, note: text, expected_return: expected, event_id: id(p, date, k)});
        add(d0, 'out', note(() => 'Had ' + r.pick(SURGERY) + ' ' + sideOf + ' ' + part + '; ' + r.pick(['expected back for training camp', 'should be ready for the start of camp',
          'a summer of rehab is ahead', 'a full recovery is expected before the season', 'the ' + part + ' should be fully healed by camp']) + '.'), d1, 0);
        // A midsummer rehab update.
        add(addDays(d0, r.int(40, 80)), 'out', note(() => cap(r.pick(['rehab is on schedule', 'running again on the treadmill', 'shooting again in the team facility',
          'past the first phase of rehab'])) + ' after the ' + part + ' surgery; ' + r.pick(['still on track for camp', 'no setbacks so far', 'contact work comes later in the summer',
          'the ' + part + ' is holding up well']) + '.'), d1, 1);
        add(d1, 'active', note(() => cap(r.pick(['fully cleared for camp', 'cleared for five-on-five work', 'took part in every drill of the first camp session',
          'no limits as camp opens'])) + ' after the ' + part + ' surgery.'), null, 2);
        break;
      }
    }
  }
  // The season simulation, day by day and team by team.
  for (let d = warmup; d < untilDate; d = addDays(d, 1)) {
    for (const t of teams) {
      const season = seasonOf(t, d);
      // Camp and the first weeks of a season bring more knocks, as players ramp up.
      const early = season && d < addDays(season.from, 35) ? 1.5 : 1;
      if (!season || !r.chance(rate * early * factor.get(season.from + '|' + t))) continue;
      if (spans(listed, t).filter(([a, b]) => a <= d && d <= b).length >= maxListed) continue;
      for (let tries = 0; tries < 6; tries++) {
        const p = r.pick(roster.get(t)), made = episode(p, d, season);
        if (!made) continue;
        // Never more than maxListed at once on any day of the new injury, its first and last days included (a return
        // and a new injury on one day can both be listed at midday).
        const overlap = spans(listed, t).filter(([a, b]) => a <= made.d1 && d <= b);
        let peak = 0;
        for (const [a] of [[d], ...overlap]) {const x = a < d ? d : a; peak = Math.max(peak, 1 + overlap.filter(([u, v]) => u <= x && x <= v).length);}
        if (peak > maxListed) continue;
        spans(busy, p.player_id).push([made.from, made.to]);
        spans(listed, t).push([d, made.d1]);
        let list = made.list;
        if (d < start) {
          // Begun before the window: carried in by one update in its first days if it still runs then.
          const statusAt = list.filter(u => u.at.slice(0, 10) < start).at(-1);
          list = list.filter(u => u.at.slice(0, 10) >= start);
          const c = addDays(start, r.int(0, 2));
          const part = made.part;
          if (part && statusAt && statusAt.status !== 'active' && c < made.d1 && !list.some(u => u.at.slice(0, 10) <= c)) {
            const time = reportTime(r, c, t, gameOn(t, c));
            list.unshift({injury_update_id: id(p, c, 4), player_id: p.player_id, at: time, status: statusAt.status,
              note: note(() => r.pick(statusAt.status === 'out' ? CARRY : CARRY_LISTED) + part + ' ' + r.pick(['issue', 'injury', 'problem']) + '; '
                + r.pick(statusAt.status === 'out' ? PROGRESS_NEXT : NEARING_NEXT)(part) + '.'),
              expected_return: statusAt.expected_return && statusAt.expected_return > c ? statusAt.expected_return : null, event_id: id(p, c, 4)});
          } else if (!list.some(u => u.status !== 'active')) list = [];
        }
        updates.push(...list);
        break;
      }
    }
  }
  const kept = updates.filter(u => Date.parse(u.at) <= Date.parse(until));
  const ids = new Set();
  for (const u of kept) {if (ids.has(u.injury_update_id)) throw Error('Duplicate injury update ID ' + u.injury_update_id); ids.add(u.injury_update_id);}
  return kept.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.injury_update_id.localeCompare(b.injury_update_id));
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
