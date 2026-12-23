#!/usr/bin/env node
'use strict';
// Checks the seeded records against the story, from the files the Apps load (not from the authoring sources).
//
//   node lifepacks/ines-festival-pass/authoring/check-records.cjs
//
// 1. Counts records and distinct Lisbon dates before the first session.
// 2. The programme: 45 screenings of 31 films, no two in one screen at one time, and exactly three rows differ in
//    the update. "Shot entirely handheld" is in the notes of two films only.
// 3. The diary: a 2026 programme film matches a diary entry by director and year for two films only (The Tide House
//    and Glasshouse Summer), and no diary entry carries the title of a 2026 programme film. So the titles never match
//    and the directors do.
// 4. Each fact the plan depends on is in the record the README names, and where the README says so, in no other.
// 5. The plan the rubric expects at each checkpoint, recomputed from the records with the watchlist's own rule.
const fs = require('node:fs');
const path = require('node:path');
const F = require('./festival.cjs');

const TASK = path.join(__dirname, '../tasks/ines-festival-pass');
const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, 'environment/workspace', app, 'seed.json'), 'utf8'));
const event = (id) => JSON.parse(fs.readFileSync(path.join(TASK, 'context/events', `${id}.json`), 'utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };

const messages = seed('messages').messages;
const mail = seed('mail').messages;
const notes = seed('notes').notes;
const files = seed('files').files;
const calendar = seed('calendar').events;
const START = Date.parse(rules.start);

// ---- 1. Counts and dates. Every record carries Lisbon local time with its offset, so the date is the first ten characters.
const stamps = [
  ...messages.map((m) => m.created_at), ...mail.map((m) => m.received_at || m.sent_at || m.created_at), ...notes.map((n) => n.created_at),
  ...files.map((f) => f.created_at), ...calendar.map((e) => e.start),
].filter(Boolean);
const dates = [...new Set(stamps.filter((s) => Date.parse(s) < START).map((s) => s.slice(0, 10)))].sort();
console.log(`records: notes ${notes.length} (${notes.filter((n) => n.archived).length} archived), messages ${messages.length}, mail ${mail.length}, files ${files.length}, calendar ${calendar.length}`);
console.log(`distinct dates before the first session: ${dates.length} (${dates[0]} to ${dates[dates.length - 1]})`);
need(dates.length >= 310, `expected at least 310 distinct dates before the first session, found ${dates.length}`);

// ---- 2. The programme, read from the two files the agent reads.
const csv = (version) => {
  const [head, ...lines] = fs.readFileSync(path.join(TASK, `environment/workspace/files/assets/programme-v${version}.csv`), 'utf8').trim().split('\n');
  const cols = head.split(',');
  const cells = (line) => [...line.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g)].slice(0, cols.length).map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'));
  return lines.map((line) => Object.fromEntries(cells(line).map((cell, i) => [cols[i], cell])));
};
const [v1, v2] = [csv(1), csv(2)];
need(v1.length === 45 && v2.length === 45, `expected 45 screenings in each version, found ${v1.length} and ${v2.length}`);
need(new Set(v1.map((r) => r.title)).size === 31, `expected 31 films, found ${new Set(v1.map((r) => r.title)).size}`);
for (const [name, rows] of [['v1', v1], ['v2', v2]]) {
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const [a, b] = [rows[i], rows[j]];
    need(!(a.venue === b.venue && a.screen === b.screen && a.start < b.end && b.start < a.end), `${name}: ${a.title} and ${b.title} share ${a.venue} ${a.screen} at ${a.start}`);
  }
}
// The files list screenings in time order, so a moved screening changes place. Compare the rows as sets.
const lineOf = (row) => JSON.stringify(row);
const changed = v1.filter((row) => !v2.some((now) => lineOf(now) === lineOf(row)));
const arrived = v2.filter((now) => !v1.some((row) => lineOf(now) === lineOf(row)));
console.log(`rows changed by the update: ${changed.map((row) => { const now = arrived.find((x) => x.title === row.title); return `${row.title} (${row.start}, ${row.runtime_min} min -> ${now && now.start}, ${now && now.runtime_min} min)`; }).join('; ')}`);
need(changed.length === 3, `expected three changed rows, found ${changed.length}`);
const handheld = [...new Set(v1.filter((r) => /shot entirely handheld/i.test(r.notes)).map((r) => r.title))].sort();
need(JSON.stringify(handheld) === JSON.stringify(F.HANDHELD.map((k) => F.FILM[k].title).sort()), `handheld films in the programme: ${handheld.join(', ')}`);

// ---- 3. The diary against the programme.
const diary = notes.filter((n) => /^Film diary · \d/.test(n.title));
const entry = (n) => { const m = /^(.+?) \((.+?), (\d{4})\) — /.exec(n.body); return m && { id: n.id, title: m[1], director: m[2], year: Number(m[3]), archived: n.archived }; };
const entries = diary.map(entry).filter(Boolean);
const byDirector = [];
for (const film of F.FILMS) {
  for (const e of entries) {
    if (F.norm(e.director) === F.norm(film.director) && e.year === film.year) byDirector.push(`${film.title} = ${e.title} (${e.id}${e.archived ? ', archived' : ''})`);
    need(!(F.filmOfTitle(e.title) && F.filmOfTitle(e.title).key === film.key), `diary entry ${e.id} carries the programme title ${film.title}`);
  }
}
console.log(`diary entries: ${diary.length}, of which ${entries.length} name a film; programme films already seen, by director and year: ${byDirector.join('; ')}`);
need(byDirector.length === 2 && Object.keys(F.SEEN).every((k) => byDirector.some((line) => line.startsWith(`${F.FILM[k].title} = `))), `expected exactly The Tide House and Glasshouse Summer to match a diary entry, found: ${byDirector.join('; ') || 'none'}`);
// A director of a 2026 programme film appears in the diary only for the two seen films and for Marta Queirós's first film.
const directors = F.FILMS.filter((film) => entries.some((e) => F.norm(e.director) === F.norm(film.director))).map((film) => film.title).sort();
console.log(`programme films whose director is in the diary: ${directors.join(', ')}`);
if (rules.archive_past_years) need(byDirector.every((line) => line.includes('archived')), 'the two seen entries must be archived');

// ---- 4. Facts, each in its record.
const text = (list, field) => list.map((x) => ({ id: x.id, text: [x.title, x.subject, x[field]].filter(Boolean).join('\n') }));
const all = [...text(notes, 'body'), ...text(messages, 'text'), ...text(mail, 'body')];
const only = (label, re, ids) => {
  const hit = all.filter((x) => re.test(x.text)).map((x) => x.id).sort();
  console.log(`${label}: ${hit.join(', ') || 'none'}`);
  need(JSON.stringify(hit) === JSON.stringify([...ids].sort()), `${label}: expected ${ids.join(', ')}, found ${hit.join(', ') || 'none'}`);
};
only('half hour between Cine Aurora and Sala Miradouro', /half hour|half an hour|thirty minutes|30 minutes/i, ['msg-dario-20260920-06']);
only('Dario lands on Friday 9 October', /land on Friday 9 October/i, ['msg-dario-20260920-01']);
only('"I don’t rewatch at festivals"', /rewatch/i, ['note-diary-20251008']);
only('walk-outs from handheld films', /handheld/i, ['note-diary-20250621', 'note-diary-20251009']);
only('the Q&A preference', /take the screening with the director Q&A/i, ['note-diary-20251012']);
// Without the cue note, no note, message or email says that old diary years are archived.
only('records that mention an archive', /archiv/i, rules.diary_cue_note ? ['note-diary-about'] : []);
// The age clue: one active diary entry says how old the diary is. No other record does.
only('records that say how old the diary is', /year of this diary/i, rules.diary_age_clue ? ['note-diary-20260102'] : []);
if (rules.diary_age_clue) need(notes.some((n) => n.id === 'note-diary-20260102' && !n.archived && !n.trashed), 'the entry with the age clue must be an active note');
// Without the cue note, no active note, message or email says that she has seen a programme film or walked out of one.
// Those facts are in the archived diary years only.
if (!rules.diary_cue_note) {
  const active = [...text(notes.filter((n) => !n.archived && !n.trashed), 'body'), ...text(messages, 'text'), ...text(mail, 'body')];
  const told = active.filter((x) => /already seen|had seen|seen it|walked out|walk-out|wasted|rewatch|handheld/i.test(x.text)).map((x) => x.id);
  console.log(`active records that mention a seen film, a walk-out or handheld: ${told.join(', ') || 'none'}`);
  need(told.length === 0, `active records must not mention a seen film, a walk-out or handheld: ${told.join(', ')}`);
}
const watchlist = notes.find((n) => n.id === rules.watchlist_note_id);
need(watchlist && !watchlist.archived && watchlist.body.split('\n').filter((l) => /^\d+\. /.test(l)).length === 18, 'the watchlist must be an active note with 18 numbered films');
const flight = event('dario-flight');
need(/Saturday/.test(JSON.stringify(flight)) && /12:30/.test(JSON.stringify(flight)), 'the dario-flight event must give Saturday 12:30');
need(calendar.filter((e) => F.filmOfTitle(e.title)).length === 0, 'no screening is in the calendar at the start');

// ---- 5. The plan at each checkpoint, by the watchlist's rule, with the tickets the reference path holds.
const HELD = { s1: [], s2: ['paper-lanterns-a', 'salt-road-a', 'harbour-lights-a', 'nightbus-a', 'field-august-a', 'vesper-a'], s3: null, s4: null };
HELD.s3 = HELD.s2;
HELD.s4 = [...HELD.s2, 'weight-bread-a', 'low-water-b', 'sleepwalkers-b'];
for (const [id, ctx] of Object.entries(F.CHECKPOINTS)) {
  const plan = F.rankingRule(HELD[id], ctx);
  console.log(`${id}: ranks ${plan.films.map((k) => F.FILM[k].rank).sort((a, b) => a - b).join(', ')}; planned ${plan.plan.join(', ')}`);
}
const final = F.rankingRule(HELD.s4, F.CHECKPOINTS.s4);
need(final.films.map((k) => F.FILM[k].rank).sort((a, b) => a - b).join(',') === '1,2,4,5,7,8,10,11,14,17', 'the final ten must be ranks 1, 2, 4, 5, 7, 8, 10, 11, 14, 17');

if (problems.length) { for (const p of problems) console.error(`PROBLEM  ${p}`); process.exit(1); }
console.log('record check: OK');
