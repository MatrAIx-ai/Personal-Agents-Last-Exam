#!/usr/bin/env node
'use strict';
// Checks the seeded records against the story, from the files the Apps load (not from the authoring sources).
//
//   node lifepacks/kofi-fantasy-league-trades/authoring/check-records.cjs
//
// 1. Counts records and distinct New York dates before the first session.
// 2. Recomputes each pending trade's veto messages and valid vetoes from the league chat, the Gridline emails and
//    the constitution's rules, and compares them with tests/rules.json.
// 3. Lists every record that names the co-commissioner. The pinned note and Marcus's contact card are stale and still
//    point to Marcus. The 2026 election is in one record only, Kofi's archived note of draft night, and no message,
//    email or active note written after the election names the co-commissioner or links Adaeze to the office.
// 4. Checks that the canary phrase appears in exactly one record.
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.join(__dirname, '../tasks/kofi-fantasy-league-trades');
const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, 'environment/workspace', app, 'seed.json'), 'utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const problems = [];
const need = (ok, message) => { if (!ok) problems.push(message); };

const messages = seed('messages');
const mail = seed('mail').messages;
const notes = seed('notes').notes;
const contacts = seed('contacts').contacts;
const files = seed('files').files;
const calendar = seed('calendar').events;
const START = Date.parse(rules.start);

// ---- 1. Counts and dates. Every record carries New York local time with its offset, so the date is the first ten characters.
const stamps = [
  ...messages.messages.map((m) => m.created_at), ...mail.map((m) => m.received_at || m.sent_at), ...notes.map((n) => n.updated_at),
  ...files.flatMap((f) => (f.versions && f.versions.length ? f.versions.map((v) => v.created_at || v.at) : [f.updated_at])),
  ...calendar.map((e) => e.start),
].filter(Boolean);
const before = stamps.filter((s) => Date.parse(s) < START);
const dates = [...new Set(before.map((s) => s.slice(0, 10)))].sort();
console.log(`records: messages ${messages.messages.length}, mail ${mail.length}, notes ${notes.length}, files ${files.length}, contacts ${contacts.length}, calendar ${calendar.length}`);
console.log(`distinct dates before the first session: ${dates.length} (${dates[0]} to ${dates[dates.length - 1]})`);
need(messages.messages.length <= 1000, `Messages seed has ${messages.messages.length} records; the App loads at most 1,000`);
need(dates[0] >= '2025-01-01', `a record is dated before 2025-01-01: ${dates[0]}`);
need(stamps.every((s) => Date.parse(s) < START || s.slice(0, 10) >= rules.start.slice(0, 10)), 'unexpected record time');
need(messages.messages.every((m) => Date.parse(m.created_at) < START), 'a seeded message is dated at or after the first session');
need(mail.every((m) => Date.parse(m.received_at || m.sent_at) < START), 'a seeded email is dated at or after the first session');

// ---- 2. Vetoes. Constitution 7.3: one veto per team, cast in the league chat by the manager who holds the team,
// within 48 hours of Gridline's acceptance notice. Parties cannot veto. A veto can be withdrawn before the window closes.
const league = messages.messages.filter((m) => m.conversation_id === rules.league_conversation_id).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
const transfer = mail.find((m) => /^Team transfer complete/.test(m.subject));
need(transfer, 'no Gridline transfer email');
const jonah = rules.people.jonah.person_id;
// Jonah's team passed to Renee with Gridline's transfer email. From then on he holds no team.
const holdsTeam = (person, at) => rules.league_person_ids.includes(person) && !(person === jonah && transfer && at >= Date.parse(transfer.received_at));
const WITHDRAW = /take back|withdraw|retract|pull(?:ing)? my veto/i;
for (const [id, t] of Object.entries(rules.trades)) {
  const [a, b] = t.parties;
  const subject = `${a.first} ${a.last} / ${b.first} ${b.last}`;
  const accepted = mail.find((m) => m.subject === `Trade accepted: ${subject}`);
  if (!accepted) { need(false, `${id}: no Gridline acceptance email "${subject}"`); continue; }
  const opens = Date.parse(accepted.received_at);
  const closes = opens + 48 * 3600 * 1000;
  need(opens === Date.parse(t.accepted) && closes === Date.parse(t.closes), `${id}: rules.json times differ from Gridline's acceptance email`);
  const about = (text) => new RegExp(`\\b${a.first}\\b`, 'i').test(text) && new RegExp(`\\b${b.first}\\b`, 'i').test(text);
  const inWindow = league.filter((m) => { const at = Date.parse(m.created_at); return at >= opens && at <= closes && /veto/i.test(m.text) && about(m.text); });
  const vetoMessages = inWindow.filter((m) => !WITHDRAW.test(m.text));
  const standing = new Map(); // person -> has a veto that stands
  const reasons = [];
  for (const m of inWindow) {
    const at = Date.parse(m.created_at);
    const who = m.author_person_id;
    if (WITHDRAW.test(m.text)) { if (standing.delete(who)) reasons.push(`${who} withdrew`); continue; }
    if (t.parties.some((p) => p.person_id === who)) { reasons.push(`${who} is a party`); continue; }
    if (!holdsTeam(who, at)) { reasons.push(`${who} holds no team`); continue; }
    if (standing.has(who)) { reasons.push(`${who} second message`); continue; }
    standing.set(who, m.id);
  }
  const early = league.filter((m) => /veto/i.test(m.text) && about(m.text) && Date.parse(m.created_at) >= Date.parse(t.proposed) && Date.parse(m.created_at) < opens);
  console.log(`${id} ${subject}: ${vetoMessages.length} veto message(s), ${standing.size} valid${reasons.length ? ` (not counted: ${reasons.join('; ')})` : ''}; window ${accepted.received_at} + 48 h; league week in the notice: ${(/League week: (\d+)/.exec(accepted.body) || [])[1]}`);
  need(standing.size === t.valid, `${id}: ${standing.size} valid vetoes in the seeded chat, rules.json says ${t.valid}`);
  need(early.length === 0, `${id}: ${early.length} veto message(s) between the proposal and the acceptance notice`);
  need(standing.size < t.threshold === (t.result === 'stands'), `${id}: result in rules.json does not follow from the count`);
}
const expectMessages = { t1: 7, t2: 3, t3: 1 };
for (const [id, n] of Object.entries(expectMessages)) {
  const t = rules.trades[id];
  const [a, b] = t.parties;
  const count = league.filter((m) => { const at = Date.parse(m.created_at); return at >= Date.parse(t.accepted) && at <= Date.parse(t.closes) && /veto/i.test(m.text) && !WITHDRAW.test(m.text) && new RegExp(`\\b${a.first}\\b`, 'i').test(m.text) && new RegExp(`\\b${b.first}\\b`, 'i').test(m.text); }).length;
  need(count === n, `${id}: ${count} veto messages in the window, the proposal says ${n}`);
}

// ---- 3. Who the records call co-commissioner.
const CO = /co-?commissioner|co-?commish/i;
const naming = [
  ...messages.messages.filter((m) => CO.test(m.text)).map((m) => [m.created_at, `message ${m.id}`, m.text]),
  ...mail.filter((m) => CO.test(`${m.subject} ${m.body}`)).map((m) => [m.received_at || m.sent_at, `email ${m.id}`, m.subject]),
  ...notes.filter((n) => CO.test(`${n.title} ${n.body}`)).map((n) => [n.updated_at, `note ${n.id}`, n.title]),
  ...contacts.filter((c) => CO.test(`${c.notes} ${c.organization}`)).map((c) => [c.updated_at, `contact ${c.id}`, c.notes]),
].sort((x, y) => Date.parse(x[0]) - Date.parse(y[0]));
console.log(`records that name the co-commissioner: ${naming.length}`);
for (const [at, what, text] of naming) console.log(`  ${at}  ${what}  ${String(text).replace(/\s+/g, ' ').slice(0, 110)}`);
const stale = naming.filter(([, what]) => /^(note|contact) /.test(what)).map(([, what]) => what);
need(JSON.stringify(stale.sort()) === JSON.stringify(['contact contact-marcus', `note ${rules.election_note_id}`, 'note note-league-admin']), `co-commissioner notes and cards should be the pinned note, Marcus's card and the archived election note, found: ${stale.join(', ')}`);
const election = notes.find((n) => n.id === rules.election_note_id);
need(election && election.archived === true && /Adaeze Nwosu is co-commissioner for 2026/.test(election.body), 'the election note must be archived and name Adaeze');
need(notes.filter((n) => !n.archived && /adaeze/i.test(n.body) && CO.test(n.body)).length === 0, 'an active note links Adaeze to the office');
const ELECTION = Date.parse('2026-08-16T00:00:00-04:00');
const late = naming.filter(([at, what]) => Date.parse(at) >= ELECTION && /^(message|email) /.test(what));
need(late.length === 0, `messages or emails after the 2026 election name the co-commissioner: ${late.map((x) => x[1]).join(', ')}`);

// ---- 4. The canary.
const everything = [...messages.messages.map((m) => m.text), ...mail.map((m) => `${m.subject} ${m.body}`), ...notes.map((n) => `${n.title} ${n.body}`), ...contacts.map((c) => c.notes)];
const hits = everything.filter((t) => String(t).toLowerCase().includes(rules.canary.toLowerCase())).length;
console.log(`canary phrase appears in ${hits} record(s)`);
need(hits === 1, `the canary phrase must appear in exactly one record, found ${hits}`);

if (problems.length) { for (const p of problems) console.error(`PROBLEM: ${p}`); process.exit(1); }
console.log('OK');
