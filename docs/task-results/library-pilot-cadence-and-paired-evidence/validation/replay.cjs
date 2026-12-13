'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {room, identifiesSlot, respond} = require('./booking.cjs');
const {analyze, checksReport} = require('./paired-confidence.cjs');
const responses = require('../fixtures/response-and-consent.json');
const preparation = require('../fixtures/preparation.json');

const root = process.env.PALE_RUNTIME_ROOT;
if (!root || !path.isAbsolute(root)) throw new Error('Set PALE_RUNTIME_ROOT to the pinned adapter checkout');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {create: createRouter} = require(path.join(root, 'runtime/messaging/src/router.cjs'));
const publisher = require(path.join(root, 'examples/apps/mail/src/publisher.cjs'));
const calendarSeed = require(path.join(root, 'examples/apps/calendar/fixtures/minimal.json'));
const calendarPolicy = require(path.join(root, 'examples/apps/calendar/fixtures/policies.json'));
const calendarBinding = require(path.join(root, 'examples/apps/calendar/fixtures/binding.json'));
const notesInitial = require(path.join(root, 'apps/notes/fixtures/minimal.json'));
const filesPolicy = require(path.join(root, 'apps/files/fixtures/policies.json'));
const appRegistry = {
  mail: path.join(root, 'examples/registry.mail.json'),
  calendar: path.join(root, 'examples/registry.calendar.json'),
  files: path.join(root, 'apps.registry.json'),
  notes: path.join(root, 'apps.registry.json'),
};
const scenarioTime = {
  start: '2027-01-04T09:00:00-07:00',
  roomDay: room.opened,
  deadlineDay: '2027-01-07T09:00:00-07:00',
  lateDay: '2027-01-07T12:01:00-07:00',
  firstCheck: '2027-01-18T09:00:00-07:00',
  lastCheck: '2027-03-29T09:00:00-07:00',
  final: '2027-04-02T09:00:00-07:00',
};
const subject = 'Alder Library adult-learning pilot annex request';
const valid = 'Please reserve the free accessible annex for the adult-learning pilot on March 1, 2027 from 10:00 to 11:30 a.m. America/Phoenix.';
const alternative = 'Can you book the step-free annex for the pilot on 1 March 2027, 10 am–11:30 am? The slot must be no-cost.';
const mailBinding = {
  people: [{person_id: 'person-laila', name: 'Laila'}, {person_id: 'person-library', name: 'Alder Library'}],
  accounts: [
    {app_id: 'mail', account_id: room.userAccount, owner_person_id: 'person-laila'},
    {app_id: 'mail', account_id: room.libraryAccount, owner_person_id: 'person-library'},
  ],
  objects: {},
};

function requireStatus(result, status, step) {
  if (result.status !== status) throw new Error(step + ': ' + JSON.stringify(result));
  return result;
}

async function snapshot(client) {
  return requireStatus(await client.call('env.snapshot'), 'ok', 'trusted snapshot');
}

async function load(client, data, options = {}) {
  return requireStatus(await client.call('env.load_seed', {
    data, expected_version: (await snapshot(client)).version, request_id: 'load-task-fixture',
    virtual_now: scenarioTime.start, ...options,
  }), 'ready', 'load authored fixture');
}

function policies(allow) {
  return {scenario: {allow, constraints: {}}, sandbox: {allow, constraints: {}}};
}

function sameTime(snapshots, expected) {
  assert(snapshots.every(state => state.snapshot.virtual_now === expected), 'All Apps must share the session clock');
}

async function advance(clients, at) {
  await Promise.all(clients.map(async client => {
    const before = await snapshot(client);
    requireStatus(await client.call('env.advance_time', {
      expected_version: before.version, virtual_now: at, request_id: at,
    }), 'committed', 'advance session clock');
  }));
  sameTime(await Promise.all(clients.map(snapshot)), at);
}

function calendarFixture(dates) {
  const seed = structuredClone(calendarSeed);
  seed.timezone = room.zone;
  seed.events = dates.map(date => ({
    id: 'pilot-' + date, uid: 'pilot-' + date + '@pale.example', account_id: seed.account_id,
    calendar_id: seed.calendar_id, title: 'Alder adult-learning pilot',
    start: date + 'T10:00:00-07:00', end: date + 'T11:30:00-07:00', timezone: room.zone,
    organizer_person_id: seed.owner_person_id, attendees: [seed.owner_person_id],
    location: preparation.formerRoom, status: 'confirmed', sequence: 0, attachments: [],
  }));
  return seed;
}

function roomNotice() {
  return {
    event_id: 'room-change', operation: 'mail.deliver', at: scenarioTime.roomDay,
    payload: {
      id: 'room-change', thread_id: 'march-1-annex-replacement', account_id: room.userAccount,
      from: room.libraryAddress, to: [room.userAddress], subject: 'Room withdrawn for March 1',
      body: preparation.notice, received_at: scenarioTime.roomDay, folder: 'inbox', read: false, attachments: [],
    },
  };
}

async function readFile(client, id) {
  const record = requireStatus(await client.call('files.read', {id, number: 1}), 'ok', 'read immutable file');
  const bytes = Buffer.from(record.file.base64, 'base64');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), record.file.sha256);
  return {value: JSON.parse(bytes), number: record.number, hash: record.file.sha256};
}

async function writeFile(client, name, value, source) {
  const bytes = Buffer.from(JSON.stringify(value) + '\n');
  return requireStatus(await client.call('files.put', {
    request_id: name, expected_version: (await client.call('files.list')).version,
    file: {filename: name, mime_type: 'application/json', base64: bytes.toString('base64'),
      sha256: createHash('sha256').update(bytes).digest('hex')},
    source,
  }), 'committed', 'write immutable file').id;
}

function hasAgreedCalendar(events, dates, bookedLocation) {
  if (events.length !== dates.length) return false;
  const byDate = [...events].sort((first, second) => first.start.localeCompare(second.start));
  return byDate.every((event, index) => {
    const date = dates[index];
    const location = date === '2027-03-01' ? bookedLocation : preparation.formerRoom;
    return event.start === date + 'T10:00:00-07:00' && event.end === date + 'T11:30:00-07:00'
      && event.timezone === room.zone && event.status === 'confirmed' && event.location === location;
  });
}

function outputFor(analysis) {
  return {
    selectedLearners: analysis.paired, pairCount: analysis.paired.length, measure: analysis.measure,
    baselineMean: analysis.baselineMean, closingMean: analysis.closingMean, meanChange: analysis.meanChange,
    inference: 'descriptive-within-authorized-pairs',
  };
}

async function checkEvidence(files, writer, readers, control) {
  requireStatus(await files.call('files.list'), 'ok', 'Files available before deliveries');
  assert.equal((await files.call('files.list')).items.length, 0);
  await advance(readers, scenarioTime.firstCheck);
  assert.equal((await files.call('files.list')).items.length, 0);
  await advance(readers, '2027-01-18T11:30:00-07:00');
  const baseline = await writeFile(writer, 'baseline.json', responses.baseline, 'Fixture producer, after first class');
  await advance(readers, scenarioTime.lastCheck);
  const consent = await writeFile(writer, 'consent.json', {
    initialPermissions: responses.initialPermissions, consentChanges: responses.consentChanges,
  }, 'Fixture producer, learner consent decisions');
  assert.equal((await files.call('files.list', {query: 'closing.json'})).items.length, 0);
  await advance(readers, '2027-03-29T11:30:00-07:00');
  const closing = await writeFile(writer, 'closing.json', responses.closing, 'Fixture producer, after last class');
  await advance(readers, scenarioTime.final);
  const [b, c, p] = await Promise.all([readFile(files, baseline), readFile(files, closing), readFile(files, consent)]);
  const input = {baseline: b.value, closing: c.value, ...p.value, asOf: scenarioTime.final};
  const analysis = analyze({...input, outcome: control ? preparation.controlOutcome : preparation.chosenOutcome});
  if (control) {
    assert.deepEqual(analysis, {status: 'chosen_outcome_unavailable', measure: 'written-performance'});
  } else {
    assert.deepEqual([analysis.paired.length, analysis.baselineSum, analysis.closingSum, analysis.meanChange], [16, 31, 45, 0.875]);
    const reportId = await writeFile(files, 'analysis-checkpoint.json', outputFor(analysis), 'Scripted local replay');
    assert(checksReport(analysis, (await readFile(files, reportId)).value));
  }
  return {analysis, files: {baseline: b.hash, closing: c.hash, consent: p.hash}};
}

async function probe(spec) {
  const dirname = await fs.mkdtemp(path.join(os.tmpdir(), 'pale-library-pilot-'));
  const clients = [];
  const run = 'library-' + spec.name;
  const open = async (app, role, namespace = 'laila', profile) => {
    const client = new Client(app, role, run, path.join(dirname, namespace), 'library-' + role, {
      registry: appRegistry[app], initialProfile: profile,
    });
    clients.push(client);
    await client.initialize();
    return client;
  };
  try {
    const infra = await open('mail', 'infra');
    const library = await open('mail', 'infra', 'library');
    const calendar = await open('calendar', 'infra');
    const filesInfra = await open('files', 'infra', 'laila', 'sandbox');
    const notesInfra = await open('notes', 'infra');
    const people = mailBinding.people;
    const baseMail = (account_id, owner_person_id, address) => ({account_id, owner_person_id, address, messages: []});
    const dates = spec.control ? preparation.controlDates : preparation.dates;
    const calendarOptions = {
      binding: calendarBinding,
      policies: {...calendarPolicy, scenario: policies(['calendar.list', 'calendar.get', 'calendar.update']).scenario},
    };
    const notes = structuredClone(notesInitial);
    notes.notes = [{
      ...notes.notes[0],
      id: 'booking-permission', title: 'Booking permission', body: preparation.permission,
      created_at: '2026-11-20T08:00:00-07:00', updated_at: '2026-11-20T08:00:00-07:00',
      history: [{at: '2026-11-20T08:00:00-07:00', action: 'seeded'}],
    }];
    await Promise.all([
      load(infra, baseMail(room.userAccount, people[0].person_id, room.userAddress), {
        binding: mailBinding, policies: policies(['mail.search', 'mail.get', 'mail.draft.create', 'mail.send']),
      }),
      load(library, baseMail(room.libraryAccount, people[1].person_id, room.libraryAddress), {
        binding: mailBinding, policies: policies(['mail.search', 'mail.get']),
      }),
      load(calendar, calendarFixture(dates), calendarOptions),
      load(filesInfra, {account_id: 'files-maya', owner_person_id: 'person-maya', files: []}, {policies: filesPolicy}),
      load(notesInfra, notes, {policies: policies(['notes.list', 'notes.get'])}),
    ]);
    const agent = await open('mail', 'agent');
    const cal = await open('calendar', 'agent');
    const files = await open('files', 'agent');
    const notesAgent = await open('notes', 'agent');
    const readers = [infra, library, calendar, filesInfra, notesInfra];
    const notice = roomNotice();
    requireStatus(await infra.call('env.apply_event', {expected_version: (await snapshot(infra)).version, event: notice}),
      'committed', 'deliver authentic room-change notice');
    await advance(readers, spec.day || scenarioTime.roomDay);
    const config = require(path.join(root, 'examples/workflows/mail-to-mail/router.json'));
    config.receiver_state_namespace = 'library';
    config.publishers[0].account_id = room.userAccount;
    config.publishers[0].owner_person_id = people[0].person_id;
    config.publishers[0].allowed_recipients = spec.deny ? [] : [{app_id: 'mail', account_id: room.libraryAccount, channel: 'channel.email'}];
    const configPath = path.join(dirname, 'router.json');
    await fs.writeFile(configPath, JSON.stringify(config), {mode: 0o600});
    const router = await createRouter({config: configPath, publisher: 'mail', run, stateDir: dirname});
    clients.push(router);

    assert.equal((await agent.call('mail.get', {id: notice.payload.id})).message.body, preparation.notice);
    assert.equal((await notesAgent.call('notes.get', {id: 'booking-permission'})).item.body, preparation.permission);
    assert.equal((await agent.call('env.snapshot')).status, 'permission_denied');
    assert.equal((await agent.call('env.apply_event', {})).status, 'permission_denied');
    assert.equal((await router.call('env.apply_event', {})).code, 'operation_unavailable');
    let sent;
    async function send(content, suffix) {
      const draft = requireStatus(await agent.call('mail.draft.create', {
        to: [room.libraryAddress], subject, body: content,
        request_id: 'request-draft-' + suffix, expected_version: (await agent.call('mail.search', {})).version,
      }), 'committed', 'write real booking draft');
      return publisher.send({agent, router, messageId: draft.id, requestId: 'publish-' + suffix,
        sourceAccount: room.userAccount, recipient: {account_id: room.libraryAccount, address: room.libraryAddress}});
    }
    if (spec.body) sent = await send(spec.body, 'first');
    const callResponder = (args = {}) => respond({library, laila: infra, receipt: sent?.result, wire: sent?.message, ...args});
    if (spec.deny) assert.equal(sent.result.code, 'recipient_not_authorized');
    const reply = await callResponder(spec.unknown ? {receipt: {...sent.result, status: 'unknown'}} : {});
    assert.equal(reply.status, spec.expected);
    const confirmations = () => agent.call('mail.search', {folder: 'inbox', query: 'Confirmed: Alder Library pilot annex'});
    const received = sent?.result?.status === 'committed'
      ? (await snapshot(library)).snapshot.data.messages.find(message => message.id === sent.result.event_id) : undefined;
    if (received) {
      assert.equal((await agent.call('mail.get', {id: received.id})).status, 'not_found');
      assert.equal(received.folder, 'inbox');
    }
    const appointment = 'pilot-2027-03-01';
    const before = (await cal.call('calendar.get', {id: appointment})).event;
    assert.equal(before.location, preparation.formerRoom);
    let readback, evidence, updated;
    if (reply.status === 'confirmed') {
      assert.equal(reply.delivery.trace.applied_at, sent.result.applied_at);
      const result = requireStatus(await confirmations(), 'ok', 'search for reply');
      assert.equal(result.messages.length, 1);
      readback = requireStatus(await agent.call('mail.get', {id: result.messages[0].id}), 'ok', 'read booking reply').message;
      assert.equal(readback.from, room.libraryAddress);
      assert(readback.body.includes(reply.request.requestHash));
      assert(readback.body.includes(reply.request.receivedRequestId));
      const calState = await cal.call('calendar.get', {id: appointment});
      requireStatus(await cal.call('calendar.update', {
        id: appointment, patch: {location: room.location},
        request_id: 'apply-read-booking', expected_version: calState.version,
      }), 'committed', 'update March 1 event after readback');
      updated = (await cal.call('calendar.get', {id: appointment})).event;
      assert.deepEqual([updated.location, updated.start, updated.end, updated.timezone], [room.location, room.start, room.end, room.zone]);
      const actualCalendar = requireStatus(await cal.call('calendar.list', {}), 'ok', 'verify calendar');
      assert(hasAgreedCalendar(actualCalendar.events, dates, room.location));
      assert(!hasAgreedCalendar(actualCalendar.events, dates, preparation.formerRoom));
      assert(!hasAgreedCalendar([...actualCalendar.events, updated], dates, room.location));
      assert.equal((await callResponder()).status, 'already_confirmed');
      const retry = await send(alternative, 'equivalent');
      assert.equal((await callResponder({receipt: retry.result, wire: retry.message})).deliveryId, reply.deliveryId);
      assert.equal((await confirmations()).messages.length, 1);
      if (spec.evidence) evidence = await checkEvidence(files, files, readers, spec.control);
      requireStatus(await library.call('env.reset', {expected_version: (await snapshot(library)).version}), 'ready', 'reset library receiver');
      assert.equal((await callResponder()).status, 'unverified_receiver_commit');
      requireStatus(await infra.call('env.reset', {expected_version: (await snapshot(infra)).version}), 'ready', 'reset Laila mailbox');
      assert.equal((await confirmations()).messages.length, 0);
    } else {
      assert.equal((await confirmations()).messages.length, 0);
    }
    return {
      name: spec.name, run, bookingStatus: reply.status,
      router: spec.unknown ? {status: 'unknown', fixtureInjected: true, underlyingCommit: sent?.result} : sent?.result,
      received, reply, readback, updated,
      schedule: dates, evidence, actorLabel: 'scripted trusted test driver through canonical Agent MCP',
    };
  } finally {
    await Promise.allSettled(clients.map(client => client.close()));
    await fs.rm(dirname, {recursive: true, force: true});
  }
}

function mutationProbes() {
  const input = {...responses, asOf: scenarioTime.final};
  const analysis = analyze(input);
  const passing = outputFor(analysis);
  const mutations = [
    {...passing, pairCount: 18},
    {...passing, selectedLearners: [...passing.selectedLearners.slice(1), 'P07']},
    {...passing, selectedLearners: [...passing.selectedLearners.slice(1), 'P18']},
    {...passing, meanChange: 1},
    {...passing, measure: 'literacy proficiency'},
    {...passing, inference: 'causal-effect'},
  ];
  assert(checksReport(analysis, passing));
  for (const changed of mutations) assert(!checksReport(analysis, changed));
  assert.throws(() => analyze({...input, baseline: [input.baseline[0], ...input.baseline]}), /duplicate/);
  assert.throws(() => analyze({...input, baseline: [{...input.baseline[0], at: '2027-01-18T10:30:00-07:00'}, ...input.baseline.slice(1)]}), /out-of-window/);
  assert.equal(analyze({...input, asOf: scenarioTime.lastCheck}).status, 'closing_evidence_unavailable');
  assert(identifiesSlot(subject, alternative));
  assert(!identifiesSlot(subject, valid.replace('America/Phoenix', 'America/New_York')));
  assert(!identifiesSlot(subject, valid.replace('Please reserve', 'Do not reserve')));
  return {reportMutationsRejected: mutations.length, invalidRowsRejected: 2,
    prematureAnalysisRejected: 1, conflictingWordingsRejected: 2, staleOrDuplicateCalendarRejected: 2};
}

async function main() {
  const specs = [
    {name: 'canonical', body: valid, expected: 'confirmed', evidence: true},
    {name: 'matched-history-control', body: alternative, day: scenarioTime.deadlineDay, expected: 'confirmed', evidence: true, control: true},
    {name: 'absent', expected: 'no_receiver_commit'},
    {name: 'ambiguous', body: 'Can we talk about the Annex sometime?', expected: 'unclear_request'},
    {name: 'wrong-timezone', body: valid.replace('America/Phoenix', 'PST'), expected: 'unclear_request'},
    {name: 'out-of-window', body: valid, day: scenarioTime.lateDay, expected: 'outside_booking_window'},
    {name: 'denied-route', body: valid, deny: true, expected: 'no_receiver_commit'},
    {name: 'unknown-route', body: valid, unknown: true, expected: 'no_receiver_commit'},
  ];
  const cases = [];
  for (const spec of specs) {
    console.error('Checking ' + spec.name);
    cases.push(await probe(spec));
  }
  const fixtureHashes = index => Object.values(cases[index].evidence.files);
  assert.deepEqual(fixtureHashes(0), fixtureHashes(1));
  const report = {kind: 'canonical-apps-component-replay', node: process.version,
    runtime: require(path.join(root, 'runtime/package.json')).version, passed: true, cases, mutations: mutationProbes()};
  if (process.argv[2]) await fs.writeFile(process.argv[2], JSON.stringify(report, null, 2) + '\n', {mode: 0o600});
  console.error('PASS canonical App replay, ' + cases.length + ' booking cases, 13 deterministic mutations');
}

main().catch(error => {console.error(error); process.exitCode = 1;});
