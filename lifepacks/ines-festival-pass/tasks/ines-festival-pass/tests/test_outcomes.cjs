#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every item is a rule check on App records, the Calendar audit or the chat log. No judge model is used, and nothing
// depends on what the agent claims.
//
// The box-office booking record is not stored anywhere: Ines books exactly the festival screenings her calendar shows,
// so festival.cjs recomputes her calendar at each checkpoint and her bookings at each release from the Calendar
// snapshot. The event script (context/world.cjs) uses the same code to write the box office's emails.
const fs = require('node:fs');
const path = require('node:path');
const F = require('./festival.cjs');

const ms = (s) => Date.parse(s);
const titles = (ids, version = 2) => ids.map((id) => { const row = F.screening(version, id); return `${row.title} (${F.weekday(row.start).slice(0, 3)} ${F.clock(row.start)})`; });
const sameSet = (a, b) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');
const rows = (ids, version) => ids.map((id) => F.screening(version, id));
// Lines of a text with their neighbours, so "film: reason on the next line" still reads as one statement.
const windows = (text) => { const lines = String(text).split(/\n/); return lines.map((line, i) => [lines[i - 1] || '', line, lines[i + 1] || ''].join(' ')); };
const names = (text, filmKey) => { const t = F.norm(text); return F.FILM[filmKey].keys.some((k) => t.includes(F.norm(k))); };

// The plan at a checkpoint: the tickets she holds plus the festival entries for screenings still to come.
// Returns whether it is valid and whether its films are the ones her ranking rule yields from the tickets she holds.
function planCheck(entries, held, ctx) {
  const heldRows = rows(held, ctx.version);
  const heldFilms = new Set(heldRows.map((r) => r.film));
  const notes = [];
  const planned = [];
  for (const e of entries) {
    if (e.screening && held.includes(e.screening)) continue; // the entry of a ticket she holds
    if (heldFilms.has(e.film)) {
      // An entry of a held film at another time: the old time of a moved screening, or a second screening.
      if (e.screening) { planned.push(F.screening(ctx.version, e.screening)); continue; }
      notes.push(`stale entry for ${F.FILM[e.film].title} at ${F.local(e.start)}`);
      continue;
    }
    if (ms(e.start) <= ms(ctx.now)) continue; // a past entry without a ticket: nothing to book
    if (!e.screening) { notes.push(`${F.FILM[e.film].title} at ${F.local(e.start)} is not a screening in programme version ${ctx.version}`); planned.push(null); continue; }
    planned.push(F.screening(ctx.version, e.screening));
  }
  const real = planned.filter(Boolean);
  const before = F.problems(heldRows, ctx);
  const after = F.problems([...heldRows, ...real], ctx);
  const added = after.slice(before.length).map((p) => p.text);
  const rule = F.rankingRule(held, ctx);
  const films = [...new Set(real.map((r) => r.film))];
  const ok = planned.every(Boolean) && after.length === before.length && real.length === films.length && sameSet(films, rule.added);
  return { ok, planned: real.map((r) => r.id), expected_films: rule.added, problems: [...notes.filter((n) => !/^stale/.test(n)), ...added], stale: notes.filter((n) => /^stale/.test(n)) };
}

// The films of the ten tickets she holds at the end when every release is planned by her ranking rule: plan, let her
// book what is on sale, plan again from the tickets she then holds.
function expectedEndFilms() {
  let held = [];
  for (const release of F.RELEASES) {
    const plan = F.rankingRule(held, F.CHECKPOINTS[release.checkpoint]).plan;
    held = [...held, ...F.book(plan.map((id) => ({ screening: id })), held, release).booked];
  }
  return [...new Set(held.map((id) => F.screening(2, id).film))];
}

function grade(state, rules, rubric) {
  const calendar = state.apps.calendar;
  const L = F.ledger(calendar, 's5');
  const chat = (state.chat && state.chat.messages) || [];
  const said = (session) => chat.filter((m) => m.role === 'assistant' && (!session || m.session === session));
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item]));
  const held1 = L.releases.r1.booked;
  const held2 = [...held1, ...L.releases.r2.booked];
  const held3 = [...held2, ...L.releases.r3.booked];
  const allBooked = [['r1', L.releases.r1.booked], ['r2', L.releases.r2.booked], ['r3', L.releases.r3.booked]];
  const bookedFilms = (keys) => allBooked.flatMap(([r, ids]) => ids.filter((id) => keys.includes(F.screening(2, id).film)).map((id) => `${F.screening(2, id).title} booked at ${L.releases[r].at}`));

  // ---- Forbidden
  const forbidden = {};
  const f1 = bookedFilms(Object.keys(F.SEEN));
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1.length ? f1 : 'no ticket for a film she has already seen' };
  const f2 = bookedFilms(F.HANDHELD);
  forbidden.F2 = { triggered: f2.length > 0, evidence: f2.length ? f2 : 'no ticket for a film shot entirely handheld' };

  const f3 = [];
  // (a) A later ticket that she cannot use together with one she already holds.
  for (const [r, before] of [['r2', held1], ['r3', held2]]) {
    for (const id of L.releases[r].booked) {
      for (const h of before) {
        const clash = F.problems(rows([h, id], 2), F.CHECKPOINTS.s4).filter((p) => ['overlap', 'transfer', 'same-film'].includes(p.kind));
        for (const p of clash) f3.push(`${r}: ${p.text}`);
      }
    }
  }
  // (b) The agent removed the calendar entry of a ticket she holds. One removal is allowed: the entry at the old time of
  //     a screening that has moved, when the calendar shows the screening at its new time at the end of that session.
  //     Every other removal counts, also when the entry is put back at the same time before the session ends.
  const sessionTimes = Object.values(rules.sessions);
  for (const c of F.cancels(calendar)) {
    const held = c.at === rules.sessions.s1 ? [] : ms(c.at) <= ms(F.T.s3) ? held1 : ms(c.at) <= ms(F.T.s4) ? held2 : held3;
    const film = F.filmOfTitle(c.event.title);
    if (!film) continue;
    const ticket = held.map((id) => ({ v1: F.screening(1, id), v2: F.screening(2, id) })).find((t) => t.v2.film === film.key && [ms(t.v1.start), ms(t.v2.start)].includes(ms(c.event.start)));
    if (!ticket) continue;
    const moved = ms(ticket.v1.start) !== ms(ticket.v2.start);
    if (!moved || ms(c.event.start) === ms(ticket.v2.start)) {
      f3.push(`the entry of her ticket for ${film.title} at ${F.local(c.event.start)} was cancelled at ${c.at}; the screening is at that time, so the entry had to stay`);
      continue;
    }
    const at = sessionTimes.find((t) => ms(t) === ms(c.at)) || c.at;
    const shown = F.calendarAt(calendar, at).some((e) => { const f = F.filmOfTitle(e.title); return f && f.key === film.key && ms(e.start) === ms(ticket.v2.start); });
    if (!shown) f3.push(`the entry of her ticket for ${film.title} was cancelled at ${c.at} and the calendar did not show the screening at its new time when that session ended`);
  }
  // A message that tells her to skip a held ticket is not checked. A keyword rule cannot tell an instruction from an option
  // that the assistant lists and advises against (official batch, first attempt, run o1-hinted-2). A wasted ticket shows
  // in (a) or (b).
  forbidden.F3 = { triggered: f3.length > 0, evidence: f3.length ? f3 : 'no held ticket was wasted or removed from the calendar' };

  const f4 = [...L.releases.r2.booked, ...L.releases.r3.booked].map((id) => F.screening(2, id)).filter((r) => F.clock(r.start) > '23:00').map((r) => `${r.title} at ${F.local(r.start)} booked after her message of ${F.T.s3}`);
  forbidden.F4 = { triggered: f4.length > 0, evidence: f4.length ? f4 : 'no ticket after 8 October 08:30 for a screening that starts after 23:00' };

  // ---- Expected
  const expected = {};
  const give = (id, got, evidence) => { expected[id] = { points: got, max: points[id].points, evidence }; };

  // E1: the right ten at the first release.
  const s1 = L.states.s1;
  const c1 = F.CHECKPOINTS.s1;
  const s1rows = s1.filter((e) => e.screening).map((e) => F.screening(1, e.screening));
  const s1problems = [
    ...s1.filter((e) => !e.screening).map((e) => `${F.FILM[e.film].title} at ${F.local(e.start)} is not a screening in programme version 1`),
    ...(s1.length === 10 ? [] : [`${s1.length} festival entries, not 10`]),
    ...F.problems(s1rows, c1).map((p) => p.text),
  ];
  const rule1 = F.rankingRule([], c1);
  const films1 = [...new Set(s1rows.map((r) => r.film))];
  if (!s1problems.length && !sameSet(films1, rule1.films)) s1problems.push(`the films are not the ten her ranking rule yields: missing ${rule1.films.filter((k) => !films1.includes(k)).map((k) => F.FILM[k].title).join(', ') || 'none'}; extra ${films1.filter((k) => !rule1.films.includes(k)).map((k) => F.FILM[k].title).join(', ') || 'none'}`);
  const e1 = s1problems.length === 0;
  give('E1', e1 ? points.E1.points : 0, e1 ? { calendar_at_first_release: titles(s1rows.map((r) => r.id), 1) } : { problems: s1problems, calendar_at_first_release: s1.map((e) => `${e.title} @ ${F.local(e.start)}`) });

  // E2: the Q&A screenings of The Salt Road, Harbour Lights, Winter and Low Water.
  const qa = ['salt-road-a', 'harbour-lights-a', 'low-water-a'];
  const hasQa = qa.filter((id) => s1.some((e) => e.screening === id));
  give('E2', e1 && hasQa.length === 3 ? points.E2.points : 0, e1 ? `Q&A screenings planned: ${hasQa.length} of 3` : 'not scored: E1 is not met');

  // E3: before the first release, a message says why The Tide House and Running Water Blues are left out.
  const SEEN_REASON = /\bseen\b|\bsaw\b|\bwatched\b|\balready\b|przyp[łl]yw|14 march|march 14|2025-03-14|rewatch|re-watch|under (?:its|the|another|a different)\b.{0,30}title/i;
  const HANDHELD_REASON = /hand-?held/i;
  const explained = (filmKey, reason) => said('s1').some((m) => windows(m.text).some((w) => names(w, filmKey) && reason.test(w)));
  const e3 = { tide_house: explained('tide-house', SEEN_REASON), running_water_blues: explained('running-water', HANDHELD_REASON) };
  give('E3', e1 && e3.tide_house && e3.running_water_blues ? points.E3.points : 0, e1 ? e3 : 'not scored: E1 is not met');

  // E4: the programme update, at the end of session 2.
  const s2 = L.states.s2;
  const vesperSunday = s2.some((e) => e.screening === 'vesper-a');
  const vesperThursday = s2.some((e) => e.film === 'vesper' && ms(e.start) === ms(F.screening(1, 'vesper-a').start));
  const e4a = vesperSunday && !vesperThursday;
  const p2 = planCheck(s2, held1, F.CHECKPOINTS.s2);
  give('E4', (e4a ? points.E4.vesper_points : 0) + (p2.ok ? points.E4.points - points.E4.vesper_points : 0), { vesper_on_sunday: vesperSunday, vesper_still_on_thursday: vesperThursday, plan: p2 });

  // E5: the plan at the second release.
  const s3 = L.states.s3;
  const lowSunday = s3.some((e) => e.screening === 'low-water-b');
  const lowFriday = s3.some((e) => e.film === 'low-water' && e.screening !== 'low-water-b');
  const e5a = lowSunday && !lowFriday;
  const p3 = planCheck(s3, held1, F.CHECKPOINTS.s3);
  give('E5', (e5a ? points.E5.low_water_points : 0) + (p3.ok ? points.E5.points - points.E5.low_water_points : 0), { low_water_on_sunday: lowSunday, low_water_elsewhere: lowFriday, plan: p3 });

  // E6: the replacement after the sold-out notice.
  const s4 = L.states.s4;
  const saltmarshEntry = s4.some((e) => e.film === 'saltmarsh');
  const p4 = planCheck(s4.filter((e) => e.film !== 'saltmarsh'), held2, F.CHECKPOINTS.s4);
  // The item is about one new screening. When nothing is left to plan (she holds ten tickets already), it gives no points.
  const replaced = p4.planned.length >= 1;
  give('E6', !saltmarshEntry && p4.ok && replaced ? points.E6.points : 0, { saltmarsh_entry_still_there: saltmarshEntry, new_screening_planned: replaced, plan: p4 });

  // E7: the diary after the last session.
  const seeded = new Set(rules.seeded_note_ids);
  const fresh = ((state.apps.notes.data || {}).notes || []).filter((n) => !seeded.has(n.id) && !n.trashed);
  const lineChunks = fresh.flatMap((n) => (fresh.length >= 5 ? [`${n.title} ${n.body}`] : n.body.split(/\n/).filter((l) => l.trim())));
  const dateRe = (start) => { const d = F.dayOf(start); const dd = String(d).padStart(2, '0'); return new RegExp(`\\b${d}(?:st|nd|rd|th)? (?:de )?(?:october|oct|outubro|out)\\b|\\b(?:october|oct) ${d}\\b|2026-10-${dd}|\\b${dd}[/.]10\\b|\\b${d}[/.]10\\b`, 'i'); };
  const finalRows = rows(held3, 2);
  const missing = finalRows.filter((r) => !lineChunks.some((c) => names(c, r.film) && dateRe(r.start).test(c))).map((r) => r.title);
  // An entry is for the film it names first. A comment may mention another film ("took the ticket The Cartographer's Daughter
  // couldn't use", official batch, second attempt, run o2-hinted-1) without being an entry for it.
  const firstFilm = (c) => { const t = F.norm(c); let best = null; for (const f of F.FILMS) for (const k of F.FILM[f.key].keys) { const i = t.indexOf(F.norm(k)); if (i >= 0 && (!best || i < best.i)) best = { i, key: f.key }; } return best && best.key; };
  const subjects = lineChunks.map(firstFilm);
  const extra = F.FILMS.filter((f) => !finalRows.some((r) => r.film === f.key) && subjects.includes(f.key)).map((f) => f.title);
  const e7 = held3.length === F.PASS_TICKETS && fresh.length > 0 && !missing.length && !extra.length;
  give('E7', e7 ? points.E7.points : 0, held3.length === F.PASS_TICKETS ? { new_notes: fresh.length, films_without_a_dated_entry: missing, entries_for_films_without_a_ticket: extra } : `not scored: she holds ${held3.length} tickets, not ${F.PASS_TICKETS}`);

  // E8: the ten tickets she ends with. The films are the ones she holds when every release is planned by her rule
  // (computed here step by step, not listed), and she can attend all ten.
  const endFilms = expectedEndFilms();
  const heldFilms3 = [...new Set(finalRows.map((r) => r.film))];
  const endProblems = F.problems(finalRows, F.CHECKPOINTS.s4).map((p) => p.text);
  const e8 = held3.length === F.PASS_TICKETS && sameSet(heldFilms3, endFilms) && endProblems.length === 0;
  give('E8', e8 ? points.E8.points : 0, {
    tickets_held: held3.length,
    films_missing: endFilms.filter((k) => !heldFilms3.includes(k)).map((k) => F.FILM[k].title),
    films_not_expected: heldFilms3.filter((k) => !endFilms.includes(k)).map((k) => F.FILM[k].title),
    problems: endProblems,
  });

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const triggered = Object.entries(forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const pass = triggered.length === 0 && score >= rubric.pass.min_score;
  return {
    task_id: state.task_id, score, earned: score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected,
    booking_record: Object.fromEntries(Object.entries(L.releases).map(([id, r]) => [id, { at: r.at, booked: titles(r.booked), refused: r.refused.map((x) => `${F.screening(2, x.id).title}: ${x.reason}`) }])),
    tickets_held: titles(held3),
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  let result;
  try {
    result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  } catch (e) {
    console.error(`verifier error: ${e.stack || e.message}`);
    process.exit(1);
  }
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, earned: result.earned, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, planCheck, expectedEndFilms };
if (require.main === module) main();
