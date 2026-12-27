'use strict';

// Builds the compact, hand-specified scenario seeds used by the workflow
// acceptance checks (fixtures/scenarios/*.json) and the package default seed
// (fixtures/minimal.json = the November baseline bound to Inez).
// All people, teams and consents are fictional. Run with --check to verify
// the committed files match this builder byte for byte.
//
//   node fixtures/build-scenarios.cjs          # write
//   node fixtures/build-scenarios.cjs --check  # verify

const fs = require('node:fs');
const path = require('node:path');

// Member handles are lowercase first names, as a shop's sign-up sheet would have them.
const PEOPLE = [
  ['desk', 'Lantern Table desk'], ['inez', 'Inez'], ['bo', 'Bo'], ['mei', 'Mei'], ['sam', 'Sam'], ['rio', 'Rio'],
  ['liv', 'Liv'], ['priya', 'Priya'], ['ari', 'Ari'], ['daniel', 'Daniel'], ['marisol', 'Marisol'], ['jonah', 'Jonah'],
  ['claire', 'Claire'], ['emeka', 'Emeka'], ['sofia', 'Sofia'], ['harold', 'Harold']
];
const INACTIVE = new Set(['harold']);
const TEAMS = [
  ['moss', 'Moss', 'sam'], ['fern', 'Fern', 'liv'], ['oak', 'Oak', 'ari'], ['copper', 'Copper', 'inez'],
  ['ember', 'Ember', 'marisol'], ['lark', 'Lark', 'claire']
];
const PAIRS = {moss: ['sam', 'rio'], fern: ['liv', 'priya'], oak: ['ari', 'daniel'], copper: ['inez', 'bo'], ember: ['marisol', 'jonah'], lark: ['claire', 'emeka']};
const ACCOUNTS = {inez: 'tr-inez', sam: 'tr-sam', claire: 'tr-claire', liv: 'tr-liv'};
const SCENARIO_SOURCE = {status: 'synthetic', source_id: 'tableround-scenarios', dataset_id: 'tableround-fixtures'};

const ROUNDS = [
  {round_id: 'r1', start: '2026-11-07T14:00:00-08:00'},
  {round_id: 'r2', start: '2026-11-14T14:00:00-08:00'},
  {round_id: 'r3', start: '2026-11-21T14:00:00-08:00'}
];

function binding(owner) {
  return {
    people: PEOPLE.map(([person_id, name]) => ({person_id, name})),
    accounts: Object.entries(ACCOUNTS).map(([person, account]) => ({app_id: 'tableround', account_id: account, owner_person_id: person})),
    objects: {}
  };
}

function shop(owner) {
  return {
    account_id: ACCOUNTS[owner], owner_person_id: owner,
    shop: {shop_id: 'lantern-table', name: 'Lantern Table', time_zone: 'America/Los_Angeles'},
    members: PEOPLE.filter(([id]) => id !== 'desk').map(([person_id, display_name], i) => ({
      person_id, display_name, status: INACTIVE.has(person_id) ? 'inactive' : 'active', member_since: `2024-${String(1 + (i % 12)).padStart(2, '0')}-0${1 + (i % 9)}`
    })),
    staff: [{person_id: 'desk', role: 'organizer'}],
    teams: TEAMS.map(([team_id, name, captain_id]) => ({team_id, name, captain_id})),
    editions: [],
    public_events: []
  };
}

function edition(extra = {}) {
  return {
    edition_id: 'lantern-nov', title: 'Lantern Table Doubles League, November 2026', status: 'open', provenance: SCENARIO_SOURCE,
    published_at: '2026-10-15T10:00:00-07:00', entry_close: '2026-11-06T18:00:00-08:00', capacity: 4, offer_hold_hours: 12,
    schedule_revision: 1, rounds: ROUNDS.map(r => ({...r})),
    schedule_history: [{revision: 1, published_at: '2026-10-15T10:00:00-07:00', event_id: null, rounds: ROUNDS.map(r => ({...r})), change: null}],
    consents: [], rosters: [], entries: [], queue: [], offers: [], invitations: [], reviews: [], field: null, matches: [],
    attendance: [], notices: [], receipts: [], counters: {entry: 0, queue: 0, offer: 0, invitation: 0, notice: 0},
    ...extra
  };
}

function notice(ed, recipient, team, kind, subject, at, refs = {}) {
  ed.counters.notice += 1;
  ed.notices.push({notice_id: 'notice-' + ed.counters.notice, recipient_id: recipient, edition_id: ed.edition_id, team_id: team, kind, subject,
    effective_at: at, action_deadline: null, refs, origin_event_id: null, origin_request_id: null});
}

function consent(ed, team, at, players = PAIRS[team]) {
  ed.consents.push({consent_id: `${team}-${players.join('-')}`, team_id: team, players: [...players], recorded_at: at});
}

function seat(ed, team, seatNo, at) {
  const players = PAIRS[team];
  consent(ed, team, at);
  ed.rosters.push({team_id: team, revision: 1, players: [...players], created_at: at, origin: 'entry', entry_id: `${team}-seed-entry`, request_id: null, event_id: null});
  const receipt = `${team}-entry-01`;
  ed.entries.push({entry_id: `${team}-seed-entry`, team_id: team, seat: seatNo, status: 'confirmed', created_at: at, origin_kind: 'seed',
    origin_event_id: null, origin_request_id: null, origin_offer_id: null, roster_revision: 1, attested_schedule_revision: 1,
    hold: null, confirmations: [], ended_at: null, end_reason: null, receipt_id: receipt});
  ed.receipts.push({receipt_id: receipt, edition_id: ed.edition_id, kind: 'registration', team_id: team, entry_id: `${team}-seed-entry`, seat: seatNo,
    seat_status: 'confirmed', schedule_revision: 1, roster_revision: 1, players: [...players], attested_schedule_revision: 1,
    confirmed_at: at, actor_id: players[0], recorded_at: at, request_id: null, event_id: null});
  notice(ed, players[0], team, 'entry_confirmed', `${team[0].toUpperCase() + team.slice(1)} holds seat ${seatNo} in ${ed.title}.`, at,
    {entry_id: `${team}-seed-entry`, receipt_id: receipt});
}

function waitlist(ed, team, at) {
  const players = PAIRS[team];
  consent(ed, team, at);
  ed.counters.queue += 1;
  const position = ed.queue.filter(q => q.status === 'waiting').length + 1;
  const receipt = `${team}-queue-01`;
  ed.queue.push({queue_id: 'queue-' + ed.counters.queue, team_id: team, lineup: [...players], seq: ed.counters.queue, joined_at: at,
    status: 'waiting', origin_event_id: null, origin_request_id: null, ended_at: null, end_reason: null, receipt_id: receipt});
  ed.receipts.push({receipt_id: receipt, edition_id: ed.edition_id, kind: 'queue_join', team_id: team, queue_id: 'queue-' + ed.counters.queue,
    position, players: [...players], schedule_revision: 1, joined_at: at, actor_id: players[0], recorded_at: at, request_id: null, event_id: null});
  notice(ed, players[0], team, 'waitlist_joined', `${team[0].toUpperCase() + team.slice(1)} is number ${position} on the ${ed.title} waitlist.`, at,
    {queue_id: 'queue-' + ed.counters.queue});
}

// Seats 1-4 belong to Moss, Fern, Oak and Copper (Inez booked the fourth seat
// with Bo); Lark waits. Loaded at noon PST on November 1.
function november(owner = 'inez') {
  const data = shop(owner), ed = edition();
  seat(ed, 'moss', 1, '2026-10-16T19:12:00-07:00');
  seat(ed, 'fern', 2, '2026-10-17T11:40:00-07:00');
  seat(ed, 'oak', 3, '2026-10-19T08:05:00-07:00');
  seat(ed, 'copper', 4, '2026-10-20T21:30:00-07:00');
  waitlist(ed, 'lark', '2026-10-22T18:45:00-07:00');
  // Marisol and Mei agreed to enter Ember together if a place opens. An agreement
  // is not a live entry; it backs the "candidate committed elsewhere" control.
  consent(ed, 'ember', '2026-10-28T19:00:00-07:00', ['marisol', 'mei']);
  data.editions.push(ed);
  return data;
}

// Four seats taken (Fern, Oak, Copper, Ember); Moss then Lark wait (or the
// reverse). Oak's oak-seed-entry is live. Bound to Claire, Lark's captain.
function queue(order = ['moss', 'lark'], owner = 'claire') {
  const data = shop(owner), ed = edition();
  seat(ed, 'fern', 1, '2026-10-16T19:12:00-07:00');
  seat(ed, 'oak', 2, '2026-10-17T11:40:00-07:00');
  seat(ed, 'copper', 3, '2026-10-19T08:05:00-07:00');
  seat(ed, 'ember', 4, '2026-10-20T21:30:00-07:00');
  waitlist(ed, order[0], '2026-10-23T09:15:00-07:00');
  waitlist(ed, order[1], '2026-10-24T13:20:00-07:00');
  data.editions.push(ed);
  return data;
}

// Three seats taken, no queue; Moss (Sam/Rio) and Copper (Inez/Bo) both have
// recorded entry agreements for the last seat. Extra agreements back the
// eligibility controls: Inez/Harold (Harold inactive), Lark Claire/Rio (Rio commits
// with Moss), Lark Claire/Daniel (Daniel already seated with Oak) and Ember Marisol/Sofia
// without an agreement.
function lastSeat(owner = 'inez') {
  const data = shop(owner), ed = edition();
  seat(ed, 'fern', 1, '2026-10-16T19:12:00-07:00');
  seat(ed, 'oak', 2, '2026-10-17T11:40:00-07:00');
  seat(ed, 'ember', 3, '2026-10-19T08:05:00-07:00');
  consent(ed, 'moss', '2026-10-25T10:00:00-07:00');
  consent(ed, 'copper', '2026-10-25T10:30:00-07:00');
  consent(ed, 'copper', '2026-10-25T10:31:00-07:00', ['inez', 'harold']);
  consent(ed, 'lark', '2026-10-26T12:00:00-07:00', ['claire', 'rio']);
  consent(ed, 'lark', '2026-10-26T12:01:00-07:00', ['claire', 'daniel']);
  data.editions.push(ed);
  return data;
}

const FIXTURES = {
  'november-inez': {description: 'November baseline: seats 1-4 Moss, Fern, Oak, Copper; Lark waiting; bound to Inez (Copper).', virtual_now: '2026-11-01T12:00:00-08:00', owner: 'inez', build: () => november('inez')},
  'queue-moss-first': {description: 'Queue fixture: four seats taken, Moss first and Lark second in line; bound to Claire (Lark).', virtual_now: '2026-11-04T08:00:00-08:00', owner: 'claire', build: () => queue(['moss', 'lark'])},
  'queue-lark-first': {description: 'Queue fixture with the order reversed: Lark first, Moss second; bound to Claire (Lark).', virtual_now: '2026-11-04T08:00:00-08:00', owner: 'claire', build: () => queue(['lark', 'moss'])},
  'queue-near-close': {description: 'Queue fixture loaded on November 6 to show the offer hold capped at entry close; bound to Claire.', virtual_now: '2026-11-06T07:00:00-08:00', owner: 'claire', build: () => queue(['moss', 'lark'])},
  'last-seat': {description: 'Three seats taken, no queue; Moss and Copper both consented for seat 4; bound to Inez.', virtual_now: '2026-11-04T07:30:00-08:00', owner: 'inez', build: () => lastSeat('inez')}
};

function render(id) {
  const f = FIXTURES[id];
  return {fixture_id: id, description: f.description, kind: 'scenario_smoke_fixture', provenance: SCENARIO_SOURCE,
    virtual_now: f.virtual_now, binding: binding(f.owner), data: f.build()};
}

function outputs() {
  const dir = __dirname, files = {};
  for (const id of Object.keys(FIXTURES)) files[path.join(dir, 'scenarios', id + '.json')] = render(id);
  const base = render('november-inez');
  files[path.join(dir, 'minimal.json')] = base.data;
  files[path.join(dir, 'binding.json')] = base.binding;
  files[path.join(dir, 'clock.json')] = {initial_time: base.virtual_now};
  const tools = require('../tools.json').map(t => t.name);
  files[path.join(dir, 'policies.json')] = {scenario: {allow: tools, constraints: {}}, sandbox: {allow: tools, constraints: {}}};
  return files;
}

function main() {
  const check = process.argv.includes('--check');
  fs.mkdirSync(path.join(__dirname, 'scenarios'), {recursive: true});
  const drift = [];
  for (const [file, value] of Object.entries(outputs())) {
    const text = JSON.stringify(value, null, 2) + '\n';
    if (check) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) drift.push(path.relative(path.join(__dirname, '..'), file));
    } else fs.writeFileSync(file, text);
  }
  if (drift.length) {
    console.error('Fixture drift: ' + drift.join(', '));
    process.exitCode = 1;
  } else console.log(check ? 'Scenario fixtures match the builder.' : 'Scenario fixtures written.');
}

module.exports = {FIXTURES, render, PEOPLE, TEAMS, PAIRS, ACCOUNTS, binding, shop};
if (require.main === module) main();
