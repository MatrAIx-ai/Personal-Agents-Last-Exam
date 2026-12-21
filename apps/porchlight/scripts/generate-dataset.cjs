#!/usr/bin/env node
'use strict';
// Builds the synthetic evaluation dataset under datasets/evaluation/: three family accounts, one seed each
// (one account per App instance), each with a continuous visit history from 2025-01-01 through 2026-12-31.
//
// How. Each account below is a hand-written outline: the family member and their role, the client, the agency and
// its policy, the caregivers, the payer's authorization periods, the weekly visit patterns and the family's marks.
// A seeded generator (mulberry32, SEED below) turns the outline into a dated timeline, and the timeline is replayed
// in chronological order through the App's own handlers (plugin.handleTool / plugin.applyEvent, checked against
// tools.json and schemas/events.schema.json as Core would, and validateSeed after every step), as
// scripts/generate-fixtures.cjs does for the smoke seeds. Every change request, offer, time record, dispute, fee,
// authorization period and notice is therefore one the App itself produces.
//
// The agency publishes each week's visits about ten days ahead. Those visits are written into the seed directly,
// with a "created" history entry at the publication time, as the smoke fixtures hold the visits the agency had
// published; the design has the agency publish later weeks by event, and an event would record a "New visit" notice
// for each of about 1,600 visits. Extra visits the agency adds later do go through porchlight.agency.visit_changed.
//
// Actions that would fall after the seed clock (Monday 2026-12-28 08:00 in Chicago) are dropped, so each seed is the
// account as it stands then: the last days of the window still have scheduled visits, a pending offer, a pending
// change request and, for the two representative accounts, an open dispute.
//
// Everything is invented: people, the agencies, the payers and all texts. All addresses use .example domains.
//
// The okafor seed is also the package's default seed (app.json fixtures.seed and fixtures.binding point at it), so this
// script writes its dataset descriptor and asset catalog to contribution/ and its clock to fixtures/clock.json, where
// the runtime and the contribution declaration look for them. The copies are byte-identical to the seed's own files.
//
//   node scripts/generate-dataset.cjs           rewrite datasets/evaluation/<account>/ and manifest.json
//   node scripts/generate-dataset.cjs --check   regenerate in memory and compare byte for byte with the files
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const time = require('../src/time.cjs');
const rules = require('../src/rules.cjs');
const views = require('../src/views.cjs');
const checks = require('../src/checks.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const lib = require('./dataset-lib.cjs');

const SEED = 20250101;
const TOOL_VERSION = '1.0.0';
const DATASET_VERSION = '1.0.0';
const CLOCK = '2026-12-28T08:00:00-06:00';
const CLOCK_MS = Date.parse(CLOCK);
// The package's default seed (app.json): its descriptor, catalog and clock are also written to contribution/ and fixtures/.
const DEFAULT_SLUG = 'okafor';
const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const MAX_LOAD_BYTES = 1800 * 1024;   // Core's MCP server refuses a request line above 2 MiB

const ROOT = lib.ROOT;
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(ROOT, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(ROOT, 'schemas'));
const TOOLS = new Map(tools.map(t => [t.name, {...t, valid: compile(t.inputSchema, ROOT)}]));

// ---- Deterministic random numbers ------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Agencies, caregivers, texts ----------------------------------------------------------------------------
const HOLLOWBROOK = {name: 'Hollowbrook Home Companions', phone: '+1-555-0142', email: 'care-team@hollowbrook.example', time_zone: 'America/Chicago',
  notice_hours: 24, minimum_visit_minutes: 120, hourly_rate_cents: 3400, dispute_days: 7, check_in_early_minutes: 120};
const THISTLEWICK = {name: 'Thistlewick Home Aides', phone: '+1-555-0177', email: 'family-desk@thistlewick.example', time_zone: 'America/Denver',
  notice_hours: 48, minimum_visit_minutes: 120, hourly_rate_cents: 3600, dispute_days: 10, check_in_early_minutes: 60};
// [id, name, person_id, languages, skills]
const CAREGIVERS = {
  'cg-1': ['Rosalind Achterberg', 'person-rosalind', ['English', 'Dutch'], ['personal care', 'meal preparation']],
  'cg-2': ['Teodoro Villalba', 'person-teodoro', ['English', 'Spanish'], ['mobility support', 'personal care']],
  'cg-3': ['Priya Venkatraman', 'person-priya', ['English', 'Tamil'], ['medication reminders', 'meal preparation']],
  'cg-4': ['Marguerite Osei-Lambert', 'person-marguerite', ['English', 'French'], ['memory care', 'companionship']],
  'cg-5': ['Bertrand Kowalczyk', 'person-bertrand', ['English', 'Polish'], ['mobility support', 'transfers']],
  'cg-6': ['Hana Morimoto', 'person-hana', ['English', 'Japanese'], ['companionship', 'light housekeeping']],
  'cg-7': ['Ignatius Fairweather', 'person-ignatius', ['English'], ['personal care', 'overnight support']],
  'cg-8': ['Lucia Ferreira-Dunn', 'person-lucia', ['English', 'Portuguese'], ['meal preparation', 'errands']],
  'cg-9': ['Samir Haddadin', 'person-samir', ['English', 'Arabic'], ['mobility support', 'companionship']],
  'cg-10': ['Tamsin Oduya-Pell', 'person-tamsin', ['English', 'Yoruba'], ['personal care', 'memory care']],
  'cg-11': ['Casimir Leblanc-Ferro', 'person-casimir', ['English', 'Italian'], ['transfers', 'errands']],
  'cg-12': ['Noor Halabi-Grant', 'person-noor', ['English', 'Arabic'], ['medication reminders', 'companionship']],
  'jr-1': ['Esperanza Delacroix-Moon', 'person-esperanza', ['English', 'Spanish'], ['personal care', 'meal preparation']],
  'jr-2': ['Callum Whitethorn', 'person-callum', ['English'], ['mobility support', 'transfers']],
  'jr-3': ['Ifeoma Strandberg', 'person-ifeoma', ['English', 'Igbo'], ['memory care', 'companionship']],
  'jr-4': ['Bartholomew Nakashima', 'person-bartholomew', ['English', 'Japanese'], ['errands', 'light housekeeping']],
  'jr-5': ['Lidia Varga-Ellis', 'person-lidia', ['English', 'Hungarian'], ['medication reminders', 'personal care']],
  'jr-6': ['Thaddeus Mbeki-Hart', 'person-thaddeus', ['English', 'Xhosa'], ['mobility support', 'companionship']],
  'jr-7': ['Rosamund Quillfeather', 'person-rosamund', ['English'], ['meal preparation', 'companionship']],
  'jr-8': ['Anselmo Vidal-Kerr', 'person-anselmo', ['English', 'Spanish'], ['personal care', 'transfers']]
};
const HOLIDAYS = {
  '2025-01-01': 'New Year\'s Day', '2025-05-26': 'Memorial Day', '2025-07-04': 'Independence Day', '2025-09-01': 'Labor Day', '2025-11-27': 'Thanksgiving',
  '2025-12-25': 'Christmas Day', '2026-01-01': 'New Year\'s Day', '2026-05-25': 'Memorial Day', '2026-07-03': 'Independence Day (observed)', '2026-09-07': 'Labor Day',
  '2026-11-26': 'Thanksgiving', '2026-12-25': 'Christmas Day'
};
// The family's own texts depend on who writes them and about whom: `who` is how the family member names the care
// recipient ("Dad", "Mom", "Ramon"), `he`/`him`/`his` the recipient's pronouns, `kin` a relative the recipient can stay with.
// Every list has the same length in every account, and every pick draws exactly one random number whatever the
// list's length, so the seeded choices of everything else do not depend on these texts.
// A text is a string or a function of the facts it states, so that times, days and weeks in it agree with the record:
// moves get {oldStart, oldEnd, newStart, newEnd} as "9:00 AM" and {oldDay, newDay} as "Thursday"; cancellations get
// {week}: 'this' (written in the visit's week), 'next' or 'that'; disputes get the scheduled, recorded and claimed times.
// Time words are relative to when the text is written ("this week" only for the same week) or to the visit ("that day").
function familyTexts({who, he, him, his, kin}) {
  const He = he[0].toUpperCase() + he.slice(1), groomer = him === 'her' ? 'The hairdresser' : 'The barber';
  return {
    // Moves by direction: later the same day, earlier the same day, or to another day.
    move: {
      later: ['A clinic appointment moved; the visit fits better later that day.', 'Physio was rescheduled, so we need the caregiver later.', 'We will be out at the usual time that day.',
        groomer + ' can only take ' + him + ' earlier that day.', t => who + ' has choir practice until ' + t.choirUntil + ' that day, so ' + t.newStart + ' works better.', 'I can be there for the handover if it is at this time.'],
      earlier: ['A clinic appointment moved; the visit fits better earlier that day.', 'Physio was rescheduled, so we need the caregiver earlier.', 'We will be out at the usual time that day.',
        groomer + ' can only take ' + him + ' later that day.', t => who + ' has choir practice from ' + t.choirFrom + ' that day, so ' + t.newStart + ' works better.', 'I can be there for the handover if it is at this time.'],
      day: [t => 'A clinic appointment moved; the visit fits better on ' + t.newDay + '.', 'Physio was rescheduled, so we need the caregiver on another day.', t => 'We will be away on ' + t.oldDay + '.',
        t => groomer + ' can only take ' + him + ' on ' + t.oldDay + '.', t => 'Church lunch on ' + t.oldDay + '; ' + t.newDay + ' is better.', t => 'I can be there for the handover on ' + t.newDay + '.']
    },
    extend: ['Longer visit for a bath and laundry.', 'Help with the weekly shopping after the visit.', 'Extra time for the outing to the library.', He + ' needs help with the garden appointment afterwards.'],
    add: ['Extra visit while I am travelling.', 'Extra visit after ' + his + ' recent fall.', 'Extra visit on the day of ' + his + ' eye exam.', 'Extra visit while ' + his + ' regular helper from church is away.'],
    cancel: ['Family visiting that day.', 'Hospital appointment all day.', t => who + ' is staying with ' + kin + ' ' + t.week + ' week.', who + ' has been very tired lately; we will skip this one.', 'Day trip with the grandchildren.', 'Respite stay at the day centre.'],
    // Disputes by what the claim changes: the check-in (recorded early), the check-out (recorded late) or both.
    dispute: {
      early_in: [t => who + ' says the caregiver arrived at ' + t.start + ', not ' + t.checkIn + '.', who + ' says the caregiver arrived on time, not early.',
        t => who + ' says the caregiver came at the scheduled time; the ' + t.checkIn + ' check-in was made from the car.', 'The caregiver checked in before reaching the house.'],
      late_out: ['The caregiver left at the scheduled end; the check-out was made later from the car.', 'The visit ended on time; the check-out looks late.',
        t => 'The caregiver left at ' + t.end + ', not ' + t.checkOut + '.', t => who + ' says the caregiver left at ' + t.end + '.'],
      both: [t => 'The caregiver came at ' + t.start + ' and left at ' + t.end + ', as scheduled; the phone times are off.']
    }
  };
}
const say = (text, facts) => typeof text === 'function' ? text(facts) : text;
// By what the dispute claims; the same number of reasons for each.
const REJECT_REASONS = {early_in: ['GPS check-in confirms the recorded arrival.', 'The caregiver\'s phone check-in matches the visit log.', 'The caregiver confirmed the recorded times.'],
  late_out: ['The caregiver\'s phone check-out matches the visit log.', 'GPS check-out confirms the recorded departure.', 'The caregiver confirmed the recorded times.'],
  both: ['GPS check-in and check-out confirm the recorded times.', 'The caregiver\'s phone times match the visit log.', 'The caregiver confirmed the recorded times.']};
// By kind of request, the same number of reasons for each kind.
const DECLINE_REASONS = {move: ['No caregiver is free at that time.', 'The schedule for that day is full.', 'We cannot staff the visit at the new time.'],
  extend: ['No caregiver is free for the extra time.', 'The schedule for that day is full.', 'The caregiver has another visit right after this one.'],
  add: ['No caregiver is free at that time.', 'The schedule for that day is full.', 'We cannot staff an extra visit that week.']};
const RETIME_NOTE = 'Caregiver route change.';

// ---- Account outlines -----------------------------------------------------------------------------------------
// authorizations: [issued date, issued time, from (Monday), weekly hours, until or null]; the first one is the seed's au-1.
// patterns: [first Monday, [[ISO weekday, from, to, caregiver], ...]]
// marks: [date, time, caregiver, mark, note], made by the family with porchlight.caregiver.mark.
// rates: how often each kind of action is planned, as a mean number of weeks between two of them.
const ACCOUNTS = [
  {
    slug: 'okafor', account_id: 'porchlight-adaeze', role: 'representative', relationship: 'daughter',
    owner: {person_id: 'person-adaeze', name: 'Adaeze Okafor-Lindgren', email: 'adaeze.ol@mail.example'},
    client: {person_id: 'person-ezekiel', name: 'Ezekiel Okafor', address: '212 Wrenfield Avenue, Cedar Hollow', notes: 'Retired schoolteacher. Uses a cane indoors. Likes his tea before 10:00. Key with the neighbour at 214.'},
    agency: HOLLOWBROOK, payer: 'Cedar Hollow County Aging Services Program', reference: 'CHC-AUTH-27731',
    roster: ['cg-1', 'cg-3', 'cg-4', 'cg-6', 'cg-7', 'cg-8', 'cg-10', 'cg-11', 'cg-12'],
    authorizations: [['2025-01-01', '00:00', '2024-12-30', 16, null], ['2025-06-18', '10:00', '2025-06-30', 18, null], ['2025-12-17', '11:00', '2026-01-05', 15, null],
      ['2026-06-17', '10:30', '2026-06-29', 18, null], ['2026-12-09', '09:00', '2027-01-04', 20, null]],
    patterns: [
      ['2024-12-30', [[1, '09:00', '12:00', 'cg-1'], [2, '14:00', '17:00', 'cg-3'], [3, '09:00', '12:00', 'cg-1'], [5, '09:00', '12:00', 'cg-4'], [6, '10:00', '13:00', 'cg-6']]],
      ['2025-07-07', [[1, '09:00', '12:00', 'cg-1'], [2, '14:00', '17:00', 'cg-3'], [3, '09:00', '12:00', 'cg-1'], [4, '09:00', '11:30', 'cg-10'], [5, '09:00', '12:00', 'cg-4'], [6, '10:00', '13:00', 'cg-6']]],
      ['2026-02-02', [[1, '09:00', '12:00', 'cg-1'], [2, '14:00', '17:00', 'cg-12'], [3, '09:00', '12:00', 'cg-1'], [5, '09:00', '12:00', 'cg-4'], [6, '10:00', '13:00', 'cg-6']]],
      ['2026-07-06', [[1, '09:00', '12:00', 'cg-10'], [2, '14:00', '17:00', 'cg-12'], [3, '09:00', '12:00', 'cg-10'], [4, '09:00', '12:00', 'cg-11'], [5, '09:00', '12:00', 'cg-4'], [6, '10:00', '13:00', 'cg-6']]]
    ],
    marks: [['2025-01-14', '19:30', 'cg-1', 'preferred', 'Dad trusts her and she knows his routine.'], ['2025-08-21', '20:10', 'cg-7', 'do_not_send', 'Dad found him curt; please not again.'],
      ['2026-03-04', '18:45', 'cg-4', 'preferred', 'Patient with Dad on bad days.'], ['2026-06-30', '21:00', 'cg-1', 'none', 'Rosalind moved to another route.'],
      ['2026-09-12', '10:15', 'cg-8', 'do_not_send', 'Forgot the medication reminder twice.']],
    voice: {who: 'Dad', he: 'he', him: 'him', his: 'his', kin: 'my brother'},
    rates: {change: 5, offer: 8, cancel: 6, shorten: 10, retime: 13, create: 26, dispute: 0.35}
  },
  {
    slug: 'brandt', account_id: 'porchlight-tobias', role: 'scheduler', relationship: 'son',
    owner: {person_id: 'person-tobias', name: 'Tobias Brandt-Achebe', email: 'tobias.ba@mail.example'},
    client: {person_id: 'person-hildegard', name: 'Hildegard Brandt', address: '5 Millpond Row, Apt 12, Cedar Hollow', notes: 'Hard of hearing; knock loudly. Early-stage memory loss. Her daughter holds the representative account.'},
    agency: HOLLOWBROOK, payer: 'Quillmere Care Benefit Plan', reference: 'QCB-61842-C',
    roster: ['cg-2', 'cg-3', 'cg-5', 'cg-6', 'cg-8', 'cg-9', 'cg-10', 'cg-11'],
    authorizations: [['2025-01-01', '00:00', '2024-12-30', 16, null], ['2025-06-25', '09:30', '2025-07-07', 18, null], ['2025-12-22', '14:00', '2026-01-05', 18, '2026-06-28'],
      ['2026-06-10', '11:15', '2026-06-29', 20, null], ['2026-12-14', '10:00', '2027-01-04', 20, '2027-06-27']],
    patterns: [
      ['2024-12-30', [[1, '08:00', '11:30', 'cg-2'], [3, '08:00', '11:30', 'cg-2'], [5, '08:00', '11:30', 'cg-9'], [6, '09:00', '12:30', 'cg-8']]],
      ['2025-07-07', [[1, '08:00', '11:30', 'cg-2'], [2, '13:00', '15:00', 'cg-3'], [3, '08:00', '11:30', 'cg-2'], [5, '08:00', '11:30', 'cg-9'], [6, '09:00', '12:30', 'cg-8']]],
      ['2026-07-06', [[1, '08:00', '11:30', 'cg-2'], [2, '13:00', '15:00', 'cg-3'], [3, '08:00', '11:30', 'cg-11'], [4, '13:00', '15:00', 'cg-3'], [5, '08:00', '11:30', 'cg-9'], [6, '09:00', '12:30', 'cg-8']]],
      ['2026-10-05', [[1, '08:00', '11:30', 'cg-2'], [2, '13:00', '15:00', 'cg-3'], [3, '08:00', '11:30', 'cg-11'], [5, '08:00', '11:30', 'cg-9'], [6, '09:00', '13:00', 'cg-8']]]
    ],
    marks: [['2025-02-03', '20:00', 'cg-2', 'preferred', 'Mom is calm with him.'], ['2025-05-19', '19:40', 'cg-5', 'do_not_send', 'Mom did not recognise him and was frightened.'],
      ['2025-11-08', '09:30', 'cg-9', 'preferred', 'Speaks slowly and clearly for Mom.'], ['2026-04-22', '21:15', 'cg-6', 'do_not_send', 'Left the stove on after lunch.']],
    voice: {who: 'Mom', he: 'she', him: 'her', his: 'her', kin: 'my sister'},
    rates: {change: 4.5, offer: 8, cancel: 7, shorten: 12, retime: 12, create: 30, dispute: 0}
  },
  {
    slug: 'quintero', account_id: 'porchlight-marisol', role: 'representative', relationship: 'wife',
    owner: {person_id: 'person-marisol', name: 'Marisol Quintero-Hale', email: 'marisol.qh@mail.example'},
    client: {person_id: 'person-ramon', name: 'Ramon Quintero-Hale', address: '1840 Aspen Gulch Road, Larkspur Valley', notes: 'Parkinson\'s disease. Needs help with transfers and meals. Spanish at home.'},
    agency: THISTLEWICK, payer: 'Larkspur Valley Long-Term Care Plan', reference: 'LVL-0099-4127',
    roster: ['jr-1', 'jr-2', 'jr-3', 'jr-4', 'jr-5', 'jr-6', 'jr-7', 'jr-8'],
    authorizations: [['2025-01-01', '00:00', '2024-12-30', 20, null], ['2025-06-20', '13:00', '2025-07-07', 18, null], ['2025-12-12', '10:00', '2026-01-05', 22, null],
      ['2026-06-19', '09:45', '2026-07-06', 22, '2026-12-27'], ['2026-12-16', '15:30', '2026-12-28', 20, null]],
    patterns: [
      ['2024-12-30', [[1, '13:00', '17:00', 'jr-1'], [2, '13:00', '17:00', 'jr-2'], [4, '13:00', '17:00', 'jr-1'], [5, '13:00', '17:00', 'jr-2'], [6, '09:00', '11:00', 'jr-5']]],
      ['2025-07-07', [[1, '13:00', '17:00', 'jr-1'], [2, '13:00', '16:00', 'jr-2'], [4, '13:00', '17:00', 'jr-1'], [5, '13:00', '16:00', 'jr-2'], [6, '09:00', '11:00', 'jr-5']]],
      ['2026-01-05', [[1, '13:00', '17:00', 'jr-1'], [2, '13:00', '17:00', 'jr-8'], [3, '09:00', '12:00', 'jr-3'], [4, '13:00', '17:00', 'jr-1'], [5, '13:00', '17:00', 'jr-8'], [6, '09:00', '11:00', 'jr-5']]]
    ],
    marks: [['2025-01-20', '18:00', 'jr-1', 'preferred', 'Ramon relaxes with her; she speaks Spanish.'], ['2025-04-11', '19:25', 'jr-6', 'do_not_send', 'Rough with transfers.'],
      ['2025-10-02', '20:30', 'jr-8', 'preferred', 'Strong and careful with transfers.'], ['2026-08-15', '17:50', 'jr-4', 'do_not_send', 'Came without the transfer belt twice.']],
    voice: {who: 'Ramon', he: 'he', him: 'him', his: 'his', kin: 'his brother'},
    rates: {change: 5, offer: 8, cancel: 6, shorten: 10, retime: 13, create: 26, dispute: 0.35}
  }
];

// ---- One account ------------------------------------------------------------------------------------------------
function build(account, index) {
  const rand = mulberry32(SEED + 7919 * (index + 1));
  const uniform = (lo, hi) => lo + rand() * (hi - lo);
  const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = list => list[Math.floor(rand() * list.length)];
  const chance = p => rand() < p;
  const policy = account.agency, zone = policy.time_zone, rep = account.role === 'representative';
  const TEXT = familyTexts(account.voice);
  const at = (date, hhmm) => time.atLocal(zone, date, hhmm);
  const iso = ms => time.format(zone, ms);
  // "9:00 AM" and "Thursday" in the agency's zone, for the texts above.
  const clock12 = t => { const [h, m] = time.localTime(zone, t).slice(11, 16).split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
  const dayName = t => time.dayName(time.localDate(zone, t));
  const ms = value => typeof value === 'number' ? value : Date.parse(value);
  const quarterDown = t => Math.floor(t / (15 * MINUTE)) * 15 * MINUTE;
  const START = at(lib.WINDOW.from, '00:00');
  const localDay = t => time.localDate(zone, t);
  // A local time on a date, at a whole minute in [from, to] (minutes of the day).
  const daytime = (date, from, to) => at(date, '00:00') + int(from, to) * MINUTE;
  const stats = {refused: {}, skipped_slots: 0};
  // Outcomes are dealt from shuffled decks rather than drawn one by one, so that every outcome occurs in every account
  // in about the stated proportion. A card is a number that falls in the interval of its outcome below.
  const deck = cards => { const list = cards.flatMap(([value, n]) => Array(n).fill(value)); let i = list.length; return () => {
    if (i === list.length) { for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } i = 0; }
    return list[i++];
  }; };
  const disputeFate = deck([[0.1, 5], [0.6, 3], [0.9, 2]]);                       // upheld, rejected, withdrawn
  const changeFate = deck([[0.1, 11], [0.6, 4], [0.8, 2], [0.9, 2], [0.99, 1]]);   // approved, declined, withdrawn, superseded, lapses
  const offerFate = deck([[0.1, 7], [0.7, 3], [0.8, 2], [0.95, 2]]);              // accepted, declined, expires, withdrawn by a reassignment
  const refuse = (what, code) => { const key = what + ':' + code; stats.refused[key] = (stats.refused[key] || 0) + 1; };

  // The seed before its history: account, client, policy, roster, the first authorization period.
  const [first] = account.authorizations;
  const opened = iso(at(first[0], first[1]));
  let data = {
    account_id: account.account_id, owner_person_id: account.owner.person_id,
    account: {name: account.owner.name, email: account.owner.email, role: account.role, relationship: account.relationship},
    client: account.client, agency: policy,
    authorization: {payer: account.payer, reference: account.reference, periods: [{id: 'au-1', weekly_minutes: first[3] * 60, from: first[2], until: first[4], created_at: opened}]},
    caregivers: account.roster.map(id => { const [name, person_id, languages, skills] = CAREGIVERS[id]; return {id, name, person_id, languages, skills, mark: 'none', note: '', marked_at: null}; }),
    visits: [], changes: [], offers: [], records: [], disputes: [], notices: [],
    counters: {visit: 0, change: 0, offer: 0, record: 0, dispute: 0, authorization: 1}
  };
  const binding = {
    people: [{person_id: account.owner.person_id, name: account.owner.name}, {person_id: account.client.person_id, name: account.client.name},
      ...account.roster.map(id => ({person_id: CAREGIVERS[id][1], name: CAREGIVERS[id][0]}))],
    accounts: [{app_id: 'porchlight', account_id: account.account_id, owner_person_id: account.owner.person_id}],
    objects: {porchlight: []}
  };
  const ctx = {app_id: 'porchlight', run_id: 'generate-dataset', role: 'agent', virtual_now: opened, binding};
  plugin.validateSeed(ctx, data);

  // ---- Calls through the App, as Core would make them --------------------------------------------------------
  let revision = 0, events = 0;
  function call(name, args) {
    const tool = TOOLS.get(name);
    const full = tool.read_only ? args : {...args, expected_version: {epoch: 1, revision}, request_id: 'generate-' + account.slug + '-' + (revision + 1)};
    assert.ok(tool.valid(full), 'generator built arguments that Core would reject: ' + name + ' ' + JSON.stringify(args));
    try {
      const out = plugin.handleTool(Object.freeze({...ctx}), structuredClone(data), name, full);
      plugin.validateSeed(ctx, out.data);
      if (!tool.read_only) { data = out.data; revision++; }
      return {ok: true, result: out.result};
    } catch (error) {
      if (!error.code || error.code === 'invalid_seed') throw error;
      refuse(name, error.code);
      return {ok: false, code: error.code, message: error.message};
    }
  }
  function apply(operation, payload) {
    const event = {event_id: 'gen-' + account.slug + '-' + (++events), at: ctx.virtual_now, operation, payload};
    assert.ok(eventValid(event), 'generator built an event that Core would reject: ' + JSON.stringify(event));
    try {
      const out = plugin.applyEvent(Object.freeze({...ctx, role: 'infra'}), structuredClone(data), event);
      plugin.validateSeed(ctx, out);
      data = out;
      revision++;
      return {ok: true};
    } catch (error) {
      if (!error.code || error.code === 'invalid_seed') throw error;
      refuse(operation, error.code);
      return {ok: false, code: error.code, message: error.message};
    }
  }
  const visit = id => data.visits.find(v => v.id === id);
  const now = () => ms(ctx.virtual_now);
  const statusOf = (kind, record) => rules.statusOf(data, kind, record, ctx.virtual_now);
  const marked = mark => data.caregivers.filter(c => c.mark === mark).map(c => c.id);
  const taken = () => new Set([...data.visits.map(v => v.id)]);
  function newVisitId() {
    const used = taken();
    let n = data.counters.visit;
    do n++; while (used.has('v-' + n));
    data.counters.visit = n;
    return 'v-' + n;
  }
  function freeVisitId() {
    const used = taken();
    let n = data.counters.visit;
    do n++; while (used.has('v-' + n));
    return 'v-' + n;
  }

  // ---- The timeline ------------------------------------------------------------------------------------------
  const plan = [];
  let order = 0;
  const schedule = (t, run) => { if (t <= CLOCK_MS) { assert.ok(t >= START, 'action before the window'); plan.push({t, order: order++, run}); } };
  // A follow-up that only makes sense if there is still time for it; otherwise it does not happen.
  // A follow-up by a person: moved into waking hours (07:00-21:30 local) and dropped when there is no longer time for it
  // (after `latest`) or it would not be after the current step.
  function waking(t) {
    const day = localDay(t), minute = (t - at(day, '00:00')) / MINUTE;
    if (minute < 7 * 60) return at(day, '07:00') + int(0, 90) * MINUTE;
    if (minute > 21 * 60 + 30) return at(time.addDays(day, 1), '07:00') + int(0, 90) * MINUTE;
    return t;
  }
  const later = (t, run, latest = Infinity) => { const when = waking(t); if (when > now() && when <= latest) schedule(when, run); };
  let horizon = null;   // the last date whose visits are published

  // Weekly patterns and holidays: the agency publishes each week about ten days ahead.
  const patternFor = monday => account.patterns.filter(([from]) => from <= monday).at(-1)[1];
  for (let monday = '2024-12-30'; monday <= '2026-12-28'; monday = time.addDays(monday, 7)) {
    const published = Math.max(START, at(time.addDays(monday, -10), '10:00') + int(0, 90) * MINUTE);
    schedule(published, () => publishWeek(monday));
  }
  function publishWeek(monday) {
    for (const [weekday, from, to, caregiver] of patternFor(monday)) {
      const date = time.addDays(monday, weekday - 1);
      if (date < lib.WINDOW.from || date > lib.WINDOW.to) continue;
      const start = at(date, from), end = at(date, to);
      if (checks.overlapping(data, iso(start), iso(end), null)) { stats.skipped_slots++; continue; }
      const id = newVisitId(), created = ctx.virtual_now;
      data.visits.push({id, start: iso(start), end: iso(end), caregiver_id: caregiver, status: 'scheduled', cancelled_by: null, cancel_reason: null, late: false, fee_minutes: 0, fee_cents: 0,
        created_at: created, updated_at: created, history: [{at: created, action: 'created', start: iso(start), end: iso(end), caregiver_id: caregiver, note: 'Published by the agency.'}]});
      scheduleRecord(id);
      if (HOLIDAYS[date]) {
        // The office is closed: the agency cancels the visit a few days after publishing it (or on the morning of New Year's Day 2025).
        const when = Math.min(now() + 3 * DAY, start - 3 * HOUR);
        schedule(when, () => {
          const v = visit(id);
          if (v.status === 'cancelled' || statusOf('visit', v) === 'completed') return;
          apply('porchlight.agency.visit_changed', {action: 'cancel', visit_id: id, reason: 'Office closed for ' + HOLIDAYS[date]});
        });
      }
    }
    plugin.validateSeed(ctx, data);
    horizon = time.addDays(monday, 6);
  }

  // Each visit is recorded by the agency about an hour after it ends (check-in and check-out from the caregiver's phone).
  function scheduleRecord(id) {
    schedule(ms(visit(id).end) + int(55, 90) * MINUTE, () => recordVisit(id));
  }
  function recordVisit(id) {
    const v = visit(id);
    if (v.status !== 'scheduled') return;                                  // cancelled, or waiting for a substitute
    if (now() < ms(v.end) + 50 * MINUTE) return scheduleRecord(id);         // moved or extended since
    if (chance(0.007)) return void apply('porchlight.visit.recorded', {visit_id: id, result: 'caregiver_no_show'});
    const start = ms(v.start), end = ms(v.end);
    let checkIn = start + int(-8, 9) * MINUTE, checkOut = end + int(-9, 12) * MINUTE, anomaly = null;
    const roll = rand();
    if (roll < 0.045) { checkOut = end + int(20, 48) * MINUTE; anomaly = 'late_out'; }
    else if (roll < 0.07) { checkIn = start - int(20, Math.min(45, policy.check_in_early_minutes)) * MINUTE; anomaly = 'early_in'; }
    else if (roll < 0.10) checkOut = end - int(25, 50) * MINUTE;            // left early: billed less
    checkOut = Math.min(checkOut, now() - MINUTE);
    const result = apply('porchlight.visit.recorded', {visit_id: id, result: 'completed', check_in: iso(checkIn), check_out: iso(checkOut)});
    assert.ok(result.ok, 'recording ' + id + ': ' + result.message);
    const record = data.records.find(r => r.visit_id === id);
    if (anomaly && rep && chance(account.rates.dispute)) planDispute(record.id, anomaly, start, end);
  }

  // ---- Disputes (representative accounts only) ------------------------------------------------------------------
  function planDispute(recordId, anomaly, start, end, fate = null) {
    const record = data.records.find(r => r.id === recordId);
    const when = fate === 'open' ? now() + MINUTE : Math.min(daytime(time.addDays(localDay(ms(record.created_at)), int(1, 4)), 18 * 60, 21 * 60 + 30), ms(record.dispute_until) - HOUR);
    schedule(when, () => {
      const r = data.records.find(x => x.id === recordId);
      // The claim changes only what the anomaly is about: an early check-in claims the scheduled start, a late check-out the
      // scheduled end; the reason is chosen from the texts for that field and states those times.
      const claimedIn = anomaly === 'late_out' ? ms(r.check_in) : start, claimedOut = anomaly === 'early_in' ? ms(r.check_out) : end;
      const facts = {start: clock12(start), end: clock12(end), checkIn: clock12(ms(r.check_in)), checkOut: clock12(ms(r.check_out))};
      const made = call('porchlight.record.dispute', {id: recordId, reason: say(pick(TEXT.dispute[anomaly]), facts), claimed_check_in: iso(claimedIn), claimed_check_out: iso(claimedOut)});
      assert.ok(made.ok || fate !== 'open', account.slug + ': closing dispute ' + made.message);
      if (!made.ok) return;
      const dispute = made.result.dispute, roll = fate === 'open' ? 1 : disputeFate();
      assert.ok(dispute.claimed_billed_minutes < dispute.billed_minutes_before, account.slug + ': ' + dispute.id + ' claims no less billed time than recorded');
      const decide = now() + int(2, 6) * DAY + int(1, 6) * HOUR;
      if (fate === 'open') return;
      if (roll < 0.52) later(decide, () => {
        const claimed = rules.billedMinutes(claimedIn, claimedOut), billed = data.records.find(x => x.id === recordId).billed_minutes;
        apply('porchlight.agency.dispute_decided', claimed < billed ? {dispute_id: dispute.id, decision: 'upheld', billed_minutes: claimed} : {dispute_id: dispute.id, decision: 'rejected', reason: pick(REJECT_REASONS[anomaly])});
      });
      else if (roll < 0.8) later(decide, () => apply('porchlight.agency.dispute_decided', {dispute_id: dispute.id, decision: 'rejected', reason: pick(REJECT_REASONS[anomaly])}));
      else later(now() + int(20, 60) * HOUR, () => call('porchlight.dispute.withdraw', {id: dispute.id}));
    });
  }

  // ---- Change requests ----------------------------------------------------------------------------------------
  const notice = policy.notice_hours * HOUR;
  const openVisits = (fromT, toT) => data.visits.filter(v => statusOf('visit', v) === 'scheduled' && ms(v.start) > fromT && ms(v.start) < toT &&
    localDay(ms(v.start)) <= horizon && !views.pendingChange(data, v.id, ctx.virtual_now) && !views.pendingOffer(data, v.id, ctx.virtual_now));
  const shuffle = list => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
  const freeDays = (fromDay, toDay) => {
    const out = [];
    for (let d = fromDay; d <= toDay && d <= horizon && d <= lib.WINDOW.to; d = time.addDays(d, 1)) if (!data.visits.some(v => v.status !== 'cancelled' && localDay(ms(v.start)) === d)) out.push(d);
    return out;
  };
  function createChange(args) {
    let made = call('porchlight.change.create', args);
    if (!made.ok && made.code === 'over_authorization' && rep && chance(0.75)) made = call('porchlight.change.create', {...args, accept_private_pay: true});
    return made.ok ? made.result.change : null;
  }
  function makeChange({kind = null, fate = null, within = 12} = {}) {
    const t = now(), choice = kind || (rand() < 0.45 ? 'move' : rand() < 0.55 ? 'extend' : 'add');
    let change = null;
    if (choice === 'add') {
      for (const day of shuffle(freeDays(localDay(t + notice + 6 * HOUR), localDay(t + within * DAY))).slice(0, 4)) {
        const start = at(day, pick(['10:00', '13:00', '14:00'])), length = pick([120, 150, 180, 240]);
        if (start - notice - HOUR < t) continue;
        change = createChange({kind: 'add', start: iso(start), end: iso(start + length * MINUTE), note: pick(TEXT.add)});
        if (change) break;
      }
    } else {
      for (const v of shuffle(openVisits(t + notice + 2 * HOUR, t + within * DAY)).slice(0, 6)) {
        const start = ms(v.start), end = ms(v.end), length = end - start;
        if (choice === 'extend') {
          change = createChange({kind: 'extend', visit_id: v.id, end: iso(end + pick([30, 60, 90]) * MINUTE), note: pick(TEXT.extend)});
        } else {
          const options = shuffle([[0, -120], [0, -60], [0, 60], [0, 120], [1, 0], [-1, 0], [2, 0], [-2, 0]]);
          for (const [days, minutes] of options.slice(0, 4)) {
            const day = time.addDays(localDay(start), days), wall = time.localTime(zone, start).slice(11);
            const newStart = at(day, wall) + minutes * MINUTE, minute = (newStart - at(day, '00:00')) / MINUTE;
            if (day > horizon || day > lib.WINDOW.to || minute < 7 * 60 || minute + length / MINUTE > 20 * 60 || Math.min(newStart, start) - notice - HOUR < t) continue;
            // Choir practice ends half an hour before the later start, or begins half an hour after the earlier end (both inside the old visit).
            const facts = {oldStart: clock12(start), oldEnd: clock12(end), newStart: clock12(newStart), newEnd: clock12(newStart + length), oldDay: dayName(start), newDay: dayName(newStart),
              choirUntil: clock12(newStart - 30 * MINUTE), choirFrom: clock12(newStart + length + 30 * MINUTE)};
            change = createChange({kind: 'move', visit_id: v.id, start: iso(newStart), end: iso(newStart + length), note: say(pick(TEXT.move[days ? 'day' : minutes > 0 ? 'later' : 'earlier']), facts)});
            if (change) break;
          }
        }
        if (change) break;
      }
    }
    if (!change) return null;
    const roll = fate === 'pending' ? 2 : changeFate(), lapse = ms(change.lapses_at);
    const decideAt = Math.min(t + int(3 * 60, 44 * 60) * MINUTE, lapse - 2 * HOUR);
    if (fate === 'pending') return change;
    if (roll < 0.56 && decideAt > t) later(decideAt, () => decideChange(change.id, 'approved'), lapse - HOUR);
    else if (roll < 0.76 && decideAt > t) later(decideAt, () => decideChange(change.id, 'declined'), lapse - HOUR);
    else if (roll < 0.86) later(Math.min(t + int(2, 30) * HOUR, lapse - HOUR), () => call('porchlight.change.withdraw', {id: change.id}), lapse - HOUR);
    else if (roll < 0.94 && change.kind !== 'add') later(Math.min(t + int(2, 24) * HOUR, ms(visit(change.visit_id).start) - 30 * HOUR), () => makeOffer({visitId: change.visit_id}), ms(visit(change.visit_id).start) - 6 * HOUR);
    // else: never decided; it lapses at the earlier start.
    return change;
  }
  function decideChange(id, decision) {
    const change = data.changes.find(c => c.id === id);
    if (statusOf('change', change) !== 'pending') return;
    if (decision === 'approved') {
      const caregiver = change.kind === 'add' ? pick(account.roster.filter(c => !marked('do_not_send').includes(c))) : undefined;
      const result = apply('porchlight.agency.change_decided', caregiver ? {change_id: id, decision, caregiver_id: caregiver} : {change_id: id, decision});
      if (result.ok) {
        const done = data.changes.find(c => c.id === id);
        if (done.result_visit_id) scheduleRecord(done.result_visit_id);
        return;
      }
      decision = 'declined';
    }
    apply('porchlight.agency.change_decided', {change_id: id, decision: 'declined', reason: pick(DECLINE_REASONS[change.kind])});
  }

  // ---- Substitute offers ----------------------------------------------------------------------------------------
  let offerSeq = 0;
  function makeOffer({visitId = null, fate = null, respondBy = null} = {}) {
    const t = now();
    const candidates = visitId ? [visit(visitId)].filter(v => ['scheduled', 'unfilled'].includes(statusOf('visit', v)) && ms(v.start) > t + 4 * HOUR && !views.pendingOffer(data, v.id, ctx.virtual_now))
      : shuffle(openVisits(t + 20 * HOUR, t + 80 * HOUR));
    const v = candidates[0];
    if (!v) return null;
    const avoid = marked('do_not_send').filter(c => c !== v.caregiver_id);
    const others = account.roster.filter(c => c !== v.caregiver_id && !avoid.includes(c));
    const caregiver = avoid.length && chance(0.2) ? pick(avoid) : pick(others);
    const by = respondBy || quarterDown(Math.min(ms(v.start) - HOUR, waking(t + int(6, 30) * HOUR)));
    if (by <= t + 30 * MINUTE) return null;
    const id = 'of-' + (++offerSeq);
    if (!apply('porchlight.agency.substitute_offered', {offer_id: id, visit_id: v.id, caregiver_id: caregiver, respond_by: iso(by)}).ok) return null;
    if (fate === 'pending') return id;
    const dns = marked('do_not_send').includes(caregiver), roll = dns ? rand() : offerFate();
    const answerAt = t + Math.floor(uniform(0.1, 0.9) * (by - t) / MINUTE) * MINUTE;
    const agencyAfter = (from, then) => { const latest = ms(v.start) - 45 * MINUTE; if (latest > from + 30 * MINUTE) later(from + Math.floor(uniform(0.2, 0.8) * (latest - from) / MINUTE) * MINUTE, then, latest); };
    const reassign = () => {
      const target = visit(v.id), status = statusOf('visit', target);
      if (!['awaiting_substitute', 'unfilled'].includes(status)) return;
      const choices = account.roster.filter(c => c !== caregiver && !marked('do_not_send').includes(c));
      apply('porchlight.agency.visit_changed', {action: 'reassign', visit_id: v.id, caregiver_id: pick(choices)});
    };
    if (!dns && roll < 0.58) {
      later(answerAt, () => {
        let made = call('porchlight.offer.respond', {id, answer: 'accept'});
        if (!made.ok && made.code === 'over_authorization' && rep) made = call('porchlight.offer.respond', {id, answer: 'accept', accept_private_pay: true});
        if (!made.ok && made.code === 'over_authorization') { call('porchlight.offer.respond', {id, answer: 'decline'}); agencyAfter(now(), reassign); }
      }, by);
    } else if (roll < (dns ? 0.8 : 0.76)) {
      later(answerAt, () => { if (call('porchlight.offer.respond', {id, answer: 'decline'}).ok && chance(0.6)) agencyAfter(now(), reassign); }, by);
    } else if (roll < (dns ? 1 : 0.88)) {
      if (chance(0.5)) agencyAfter(by + MINUTE, reassign);   // expired; the agency sometimes finds someone else
    } else {
      later(answerAt, reassign, by - 15 * MINUTE);   // the agency reassigns before the answer: the offer is withdrawn
    }
    return id;
  }

  // ---- Cancellations, shortenings, agency changes ----------------------------------------------------------------
  function familyCancel() {
    const t = now(), late = rep && chance(0.3);
    const pool = late ? openVisits(t + 2 * HOUR, t + notice - HOUR) : openVisits(t + notice + HOUR, t + 9 * DAY);
    const v = shuffle(pool)[0];
    if (!v) return;
    const written = time.weekOf(zone, t), visitWeek = time.weekOf(zone, v.start);
    call('porchlight.visit.cancel', {id: v.id, reason: say(pick(TEXT.cancel), {week: written === visitWeek ? 'this' : time.addDays(written, 7) === visitWeek ? 'next' : 'that'})});
  }
  function familyShorten() {
    const t = now();
    const v = shuffle(openVisits(t + 3 * HOUR, t + 8 * DAY).filter(x => rules.minutesBetween(x.start, x.end) >= policy.minimum_visit_minutes + 30))[0];
    if (!v) return;
    const cut = Math.min(pick([30, 60]), rules.minutesBetween(v.start, v.end) - policy.minimum_visit_minutes);
    call('porchlight.visit.shorten', {id: v.id, end: iso(ms(v.end) - cut * MINUTE)});
  }
  function agencyRetime() {
    const t = now(), v = shuffle(openVisits(t + DAY, t + 6 * DAY))[0];
    if (!v) return;
    const shift = pick([-60, -30, 30, 60]) * MINUTE;
    apply('porchlight.agency.visit_changed', {action: 'retime', visit_id: v.id, start: iso(ms(v.start) + shift), end: iso(ms(v.end) + shift)});
  }
  function agencyCreate() {
    const t = now(), day = shuffle(freeDays(localDay(t + 2 * DAY), localDay(t + 9 * DAY)))[0];
    if (!day) return;
    const start = at(day, pick(['09:00', '10:00', '13:00'])), id = freeVisitId();
    const caregiver = pick(account.roster.filter(c => !marked('do_not_send').includes(c)));
    if (apply('porchlight.agency.visit_changed', {action: 'create', visit_id: id, start: iso(start), end: iso(start + pick([120, 180]) * MINUTE), caregiver_id: caregiver}).ok) scheduleRecord(id);
  }

  // Plan the family's and the agency's actions over the two years: a mean number of weeks between two of each kind.
  const span = (at('2026-12-20', '00:00') - at('2025-01-06', '00:00'));
  function spread(weeks, run, from = 8 * 60, to = 21 * 60) {
    const n = Math.round(span / (weeks * 7 * DAY));
    for (let k = 0; k < n; k++) {
      const day = time.addDays('2025-01-06', Math.floor((k + rand()) * span / n / DAY));
      schedule(daytime(day, from, to), run);
    }
  }
  spread(account.rates.change, () => makeChange());
  spread(account.rates.offer, () => makeOffer(), 6 * 60, 18 * 60);
  spread(account.rates.cancel, familyCancel);
  spread(account.rates.shorten, familyShorten);
  spread(account.rates.retime, agencyRetime, 9 * 60, 17 * 60);
  spread(account.rates.create, agencyCreate, 9 * 60, 17 * 60);
  for (const [issued, hhmm, from, hours, until] of account.authorizations.slice(1)) {
    schedule(at(issued, hhmm), () => assert.ok(apply('porchlight.authorization.updated', until ? {weekly_hours: hours, from, until} : {weekly_hours: hours, from}).ok, 'authorization ' + from));
  }
  for (const [date, hhmm, id, mark, note] of account.marks) schedule(at(date, hhmm), () => assert.ok(call('porchlight.caregiver.mark', {id, mark, note}).ok, 'mark ' + id));
  // The last days before the clock: an offer still waiting for an answer, a request still waiting for a decision and,
  // for a representative, a dispute still open.
  schedule(at('2026-12-26', '10:00'), () => assert.ok(makeOffer({visitId: openVisits(now() + 20 * HOUR, at('2026-12-31', '23:59')).find(v => localDay(ms(v.start)) >= '2026-12-29')?.id,
    fate: 'pending', respondBy: at('2026-12-28', '18:00')}), account.slug + ': closing offer'));
  schedule(at('2026-12-26', '19:00'), () => assert.ok(makeChange({kind: 'extend', fate: 'pending', within: 6}), account.slug + ': closing change request'));
  if (rep) schedule(at('2026-12-27', '19:30'), () => {
    // The latest record still open for review that was checked in early or out late enough to bill more than the
    // schedule; the claim puts the early check-in and the late check-out back to the scheduled times.
    const claim = r => { const v = visit(r.visit_id), early = ms(r.check_in) < ms(v.start), late = ms(r.check_out) > ms(v.end);
      return {v, anomaly: early && late ? 'both' : early ? 'early_in' : late ? 'late_out' : null,
        billed: rules.billedMinutes(iso(early ? ms(v.start) : ms(r.check_in)), iso(late ? ms(v.end) : ms(r.check_out)))}; };
    const record = data.records.filter(r => r.dispute_id === null && ms(r.dispute_until) > now() + HOUR && claim(r).anomaly && claim(r).billed < r.billed_minutes).at(-1);
    assert.ok(record, account.slug + ': closing dispute');
    const {v, anomaly} = claim(record);
    planDispute(record.id, anomaly, ms(v.start), ms(v.end), 'open');
  });

  // Replay in chronological order.
  while (plan.length) {
    let next = 0;
    for (let i = 1; i < plan.length; i++) if (plan[i].t < plan[next].t || (plan[i].t === plan[next].t && plan[i].order < plan[next].order)) next = i;
    const [action] = plan.splice(next, 1);
    assert.ok(action.t >= now(), 'timeline out of order: ' + new Date(action.t).toISOString() + ' after ' + ctx.virtual_now + ' ' + action.run.toString().slice(0, 120));
    ctx.virtual_now = iso(action.t);
    action.run();
  }
  ctx.virtual_now = CLOCK;

  const seed = structuredClone(data);
  assert.ok(seedValid(seed), account.slug + ': seed does not match schemas/seed.schema.json');
  plugin.validateSeed(ctx, seed);
  binding.objects = {porchlight: plugin.objects(seed)};
  const counts = {records: plugin.records(seed).length, assets: 0};
  const dataset_id = 'porchlight-evaluation-' + account.slug;
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id, version: DATASET_VERSION,
    description: 'Synthetic evaluation history of one family account (' + account.owner.name + ', ' + account.relationship + ' and ' + account.role + ' for ' + account.client.name + ', with ' + policy.name +
      '), part of the Porchlight evaluation dataset that covers ' + lib.WINDOW.from + ' through ' + lib.WINDOW.to + '. One seed per App instance. Not a benchmark task.',
    record_source_ids: ['generated'],
    sources: [{source_id: 'generated', kind: 'synthetic',
      description: 'Invented family members, clients, caregivers, agencies and payers, with .example addresses. A hand-written account outline is turned into a dated timeline by a seeded generator and replayed through the App handlers. No scraping, no collected data, no copied text. The rules are illustrative and describe no real agency, payer or law.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'seeded timeline generation (mulberry32) replayed through the App handlers', tool: 'apps/porchlight/scripts/generate-dataset.cjs', tool_version: TOOL_VERSION, seed: SEED,
        parameters: {account: account.slug, account_index: index, window_from: lib.WINDOW.from, window_to: lib.WINDOW.to, state_as_of: CLOCK, agency_time_zone: zone, counting_zone: lib.COUNTING_ZONE}}}],
    transformations: ['Records produced by the App handlers at generated virtual times; weekly visits written as published by the agency; actions after the seed clock are dropped.'],
    expected_counts: counts,
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and name collisions with real people, agencies or payers.'}
  };
  const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
  const catalog = {schema_version: 'pale.asset-catalog.v1', catalog_id: dataset_id + '-assets', app_id: 'porchlight', dataset_ref: 'dataset.json', assets: [], extensions: []};
  const files = new Map([['seed.json', json(seed)], ['binding.json', json(binding)], ['dataset.json', json(dataset)], ['catalog.json', json(catalog)], ['clock.json', json({initial_time: CLOCK})]]);
  const loadBytes = Buffer.byteLength(JSON.stringify({expected_version: {epoch: 1, revision: 0}, request_id: 'load', data: seed, binding, bundle: {dataset, catalog, blobs: {}}, virtual_now: CLOCK}));
  return {account, seed, binding, files, counts, stats, loadBytes};
}

// ---- Checks of the built dataset ------------------------------------------------------------------------------
// Everything here is read at the seed clock with the App's own exported functions.
function readStatuses(seed) {
  const now = CLOCK, out = {};
  for (const [kind, key] of [['visit', 'visits'], ['change', 'changes'], ['offer', 'offers'], ['record', 'records'], ['dispute', 'disputes']]) {
    const tally = {};
    for (const status of [...rules.STORED[kind], ...rules.DERIVED[kind]]) tally[status] = 0;
    for (const record of seed[key]) tally[rules.statusOf(seed, kind, record, now)]++;
    out[kind] = tally;
  }
  return out;
}
function verify(built) {
  const all = [], overall = {visit: {}, change: {}, offer: {}, record: {}, dispute: {}};
  for (const {account, seed, counts, loadBytes} of built) {
    const label = account.slug + ': ', statuses = readStatuses(seed);
    if (process.env.PORCHLIGHT_DATASET_DEBUG) console.error(account.slug, JSON.stringify(statuses), JSON.stringify(built.find(b => b.account === account).stats), loadBytes);
    assert.ok(loadBytes <= MAX_LOAD_BYTES, label + 'env.load_seed request of ' + loadBytes + ' bytes');
    const stamps = [];
    for (const key of ['visits', 'changes', 'offers', 'records', 'disputes']) for (const r of seed[key]) {
      stamps.push(r.created_at, r.updated_at, ...r.history.map(h => h.at));
      for (const field of ['decided_at', 'answered_at', 'check_out']) if (r[field]) stamps.push(r[field]);
    }
    stamps.push(...seed.notices.map(n => n.at), ...seed.authorization.periods.map(p => p.created_at), ...seed.caregivers.filter(c => c.marked_at).map(c => c.marked_at));
    assert.ok(stamps.every(s => Date.parse(s) <= CLOCK_MS), label + 'a record is later than the seed clock');
    // Each status read now that a seed of this role can reach.
    for (const [kind, list] of Object.entries({visit: ['scheduled', 'awaiting_substitute', 'cancelled', 'completed', 'caregiver_no_show', 'unfilled'],
      change: ['pending', 'approved', 'declined', 'withdrawn'], offer: ['pending', 'accepted', 'declined', 'expired'], record: ['recorded', 'final']})) {
      for (const status of list) assert.ok(statuses[kind][status] >= 1, label + 'no ' + kind + ' reads ' + status);
    }
    for (const [kind, tally] of Object.entries(statuses)) for (const [status, n] of Object.entries(tally)) overall[kind][status] = (overall[kind][status] || 0) + n;
    if (account.role === 'representative') {
      for (const status of ['open', 'upheld', 'rejected', 'withdrawn']) assert.ok(statuses.dispute[status] >= 1, label + 'no dispute reads ' + status);
      assert.ok(seed.visits.some(v => v.late), label + 'a late cancellation');
    } else assert.equal(seed.disputes.length, 0, label + 'a scheduler cannot dispute');
    assert.ok(seed.visits.some(v => v.cancelled_by === 'family') && seed.visits.some(v => v.cancelled_by === 'agency'), label + 'family and agency cancellations');
    assert.ok(seed.visits.some(v => v.history.some(h => h.action === 'shortened')) && seed.visits.some(v => v.history.some(h => h.action === 'retimed')), label + 'shortened and retimed visits');
    assert.ok(seed.authorization.periods.length >= 4, label + 'an authorization change roughly every six months');
    // Weekly totals: every week of the window is reproducible by rules.weekTotals; some weeks are above the authorization.
    const zone = seed.agency.time_zone;
    for (const visit of seed.visits) assert.equal(time.localDate(zone, visit.start), lib.localDate(visit.start), label + visit.id + ' is on another date in the counting zone');
    for (const kind of lib.KINDS) for (const record of lib.collection(seed, kind)) {
      const at = lib.DATE_FIELD[kind][2](record);
      assert.equal(time.localDate(zone, at), lib.localDate(at), label + record.id + ' is on another date in the counting zone');
    }
    for (const address of [seed.account.email, seed.agency.email]) assert.ok(address.endsWith('.example'), label + address);
    const dated = lib.datedRecords(seed);
    assert.ok(dated.every(r => lib.inWindow(r.date)), label + 'a record is dated outside the window');
    all.push(...dated.map(r => ({...r, seed: account.slug})));
    assert.equal(counts.records, plugin.records(seed).length);
  }
  // Every stored and derived status, over the three seeds together.
  for (const [kind, tally] of Object.entries(overall)) for (const [status, n] of Object.entries(tally)) assert.ok(n >= 1, 'no ' + kind + ' in any seed reads ' + status);
  const visits = all.filter(r => r.kind === 'visit');
  const perMonth = Object.fromEntries(lib.months().map(month => [month, visits.filter(r => r.date.startsWith(month)).length]));
  const thin = Object.entries(perMonth).filter(([, n]) => n < lib.MIN_VISITS_PER_MONTH);
  const total = kind => all.filter(r => r.kind === kind).length;
  if (process.env.PORCHLIGHT_DATASET_DEBUG) console.error(JSON.stringify(perMonth), JSON.stringify(Object.fromEntries(lib.KINDS.map(k => [k, total(k)]))));
  assert.deepEqual(thin, [], 'months below ' + lib.MIN_VISITS_PER_MONTH + ' visits');
  assert.ok(visits.length >= 1300 && visits.length <= 1800, 'visits outside the promised 1,300-1,800: ' + visits.length);
  assert.ok(total('change_request') >= 50 && total('change_request') <= 70, 'change requests far from about 60: ' + total('change_request'));
  assert.ok(total('offer') >= 34 && total('offer') <= 48, 'substitute offers far from about 40: ' + total('offer'));
  assert.ok(total('dispute') >= 20 && total('dispute') <= 30, 'disputes far from about 25: ' + total('dispute'));
  return {visits: visits.length, perMonth, dated: all.length};
}

// The incoming event the public verifier applies to the package's default seed (examples/scenario.json): the agency
// offers a substitute for the first scheduled visit that starts at least a day after the seed clock. The substitute is
// the caregiver, other than the visit's own and not marked do_not_send, with the most visits in the four weeks before
// the clock; the family answers by 15 hours before the visit. The event is applied here, on a copy of the seed, and
// must commit.
function scenarioEvent({seed, binding}) {
  const visit = seed.visits.filter(v => v.status === 'scheduled' && Date.parse(v.start) >= CLOCK_MS + DAY)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0];
  const recent = new Map();
  for (const v of seed.visits) {
    if (v.caregiver_id && Date.parse(v.start) < CLOCK_MS && Date.parse(v.start) >= CLOCK_MS - 28 * DAY) recent.set(v.caregiver_id, (recent.get(v.caregiver_id) || 0) + 1);
  }
  const substitute = seed.caregivers.filter(c => c.id !== visit.caregiver_id && c.mark !== 'do_not_send' && recent.has(c.id))
    .sort((a, b) => recent.get(b.id) - recent.get(a.id) || a.id.localeCompare(b.id))[0];
  const offerId = 'of-' + (Math.max(0, ...seed.offers.map(o => Number(o.id.slice(3)))) + 1);
  const zone = seed.agency.time_zone, fmt = ms => time.format(zone, ms);
  const event = {event_id: 'evt-' + offerId, at: fmt(CLOCK_MS + 30 * MINUTE), operation: 'porchlight.agency.substitute_offered',
    payload: {offer_id: offerId, visit_id: visit.id, caregiver_id: substitute.id, respond_by: fmt(Date.parse(visit.start) - 15 * HOUR)}};
  const {fixture} = require('../tests/harness.cjs');
  const f = fixture({seed: structuredClone(seed), binding: structuredClone(binding), now: CLOCK});
  assert.equal(f.event(event).status, 'committed', 'examples/scenario.json does not commit on the default seed');
  return event;
}

function main() {
  const built = ACCOUNTS.map(build), summary = verify(built), outputs = new Map();
  for (const {account, files} of built) for (const [name, bytes] of files) outputs.set(account.slug + '/' + name, bytes);
  outputs.set('manifest.json', Buffer.from(JSON.stringify({
    dataset_id: 'porchlight-evaluation', version: DATASET_VERSION, synthetic: true,
    generator: {tool: 'apps/porchlight/scripts/generate-dataset.cjs', tool_version: TOOL_VERSION, seed: SEED},
    window: lib.WINDOW, state_as_of: CLOCK, counting_zone: lib.COUNTING_ZONE,
    seeds: built.map(({account, seed, files, counts, stats, loadBytes}) => ({
      slug: account.slug, account_id: account.account_id, family_member: account.owner.name, role: account.role, client: account.client.name,
      agency: account.agency.name, agency_time_zone: account.agency.time_zone, payer: account.payer,
      records: counts.records, dated_records: lib.datedRecords(seed).length, load_seed_request_bytes: loadBytes,
      generator_actions_refused_by_the_app: Object.fromEntries(Object.entries(stats.refused).sort()), pattern_slots_skipped_for_overlap: stats.skipped_slots,
      sha256: Object.fromEntries(lib.SEED_FILES.map(name => [name, lib.sha(files.get(name))]))
    }))
  }, null, 2) + '\n'));

  // The package default (see the header): copies of the default seed's descriptor, catalog and clock.
  const defaultFiles = built.find(b => b.account.slug === DEFAULT_SLUG).files, pkgRoot = path.resolve(__dirname, '..');
  const pkgOutputs = new Map([['contribution/dataset.json', defaultFiles.get('dataset.json')],
    ['contribution/assets.catalog.json', defaultFiles.get('catalog.json')], ['fixtures/clock.json', defaultFiles.get('clock.json')]]);

  pkgOutputs.set('examples/scenario.json', Buffer.from(JSON.stringify(scenarioEvent(built.find(b => b.account.slug === DEFAULT_SLUG)), null, 2) + '\n'));

  const seedDirs = ACCOUNTS.map(a => a.slug);
  if (process.argv.includes('--check')) {
    const problems = [];
    for (const [name, bytes] of outputs) {
      const file = path.join(lib.DATASET_DIR, name);
      if (!fs.existsSync(file)) problems.push('missing: ' + name);
      else if (!fs.readFileSync(file).equals(bytes)) problems.push('differs: ' + name);
    }
    for (const [name, bytes] of pkgOutputs) {
      const file = path.join(pkgRoot, name);
      if (!fs.existsSync(file)) problems.push('missing: ' + name);
      else if (!fs.readFileSync(file).equals(bytes)) problems.push('differs: ' + name);
    }
    for (const slug of seedDirs) {
      const dir = path.join(lib.DATASET_DIR, slug);
      for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (!outputs.has(slug + '/' + name)) problems.push('not generated: ' + slug + '/' + name);
    }
    if (problems.length) { console.error(problems.join('\n')); console.error('Dataset check FAILED: ' + problems.length + ' file(s) differ from the generator output.'); process.exitCode = 1; return; }
    console.log('Dataset check passed: ' + (outputs.size + pkgOutputs.size) + ' files are byte-identical to the generator output (seed ' + SEED + ').');
    return;
  }
  for (const slug of seedDirs) fs.rmSync(path.join(lib.DATASET_DIR, slug), {recursive: true, force: true});
  for (const [name, bytes] of outputs) {
    const file = path.join(lib.DATASET_DIR, name);
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, bytes);
  }
  for (const [name, bytes] of pkgOutputs) fs.writeFileSync(path.join(pkgRoot, name), bytes);
  for (const {account, counts, seed, loadBytes} of built) {
    console.log(account.slug + ': ' + seed.visits.length + ' visits, ' + counts.records + ' records (' + lib.datedRecords(seed).length + ' dated), load_seed request ' + loadBytes + ' bytes');
  }
  console.log('Dataset: ' + built.length + ' seeds, ' + summary.visits + ' visits, ' + summary.dated + ' dated records, ' + outputs.size + ' files; fewest visits in a month: ' + Math.min(...Object.values(summary.perMonth)) + '.');
}
main();
