'use strict';
// The task's cross-App steps, run with the real Apps and the task's own records, and checked on the
// receiving side: Posterloft's calendar export into Calendar, the PDF from Mail and the PDFs from
// Files into Posterloft, and the two refusals a careless path runs into. No Docker, no model.
//
//   node lifepacks/corbridge-phd/authoring/to-harbor.cjs conference-poster-present-for-a-labmate --out .artifacts/lifepack/conference-poster-present-for-a-labmate
//   node --test lifepacks/corbridge-phd/authoring/cross-app.test.cjs
//
// PALE_BUILT_DIR names another built directory. Each run starts from the task's seeds in a temporary state folder.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const TASK_ID = 'conference-poster-present-for-a-labmate';
const REPO = path.resolve(__dirname, '../../..');
const BUILT = path.resolve(process.env.PALE_BUILT_DIR || path.join(REPO, '.artifacts/lifepack', TASK_ID));
const rules = require(`../tasks/${TASK_ID}/tests/rules.json`);
const EDITION = rules.edition_id, SHARED = rules.shared_paper.paper_id, OWN = rules.own_entry.paper_id;
const p = name => 'posterloft.' + name;
const same = (a, b) => Date.parse(a) === Date.parse(b);

// The same layout local-run.cjs uses: one account, the door run directly.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'corbridge-cross-app-'));
const bin = path.join(tmp, 'bin'), work = path.join(tmp, 'workspace');
fs.mkdirSync(bin);
fs.mkdirSync(work);
fs.writeFileSync(path.join(bin, 'pale-mcp'), '#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n', {mode: 0o755});
fs.writeFileSync(path.join(bin, 'pale-session'), '#!/bin/sh\nexec "$PALE_TASK_DIR/door" session\n', {mode: 0o755});
Object.assign(process.env, {
  PATH: `${bin}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`,
  PALE_ROOT: path.join(BUILT, 'environment/pale'), PALE_TASK_DIR: path.join(BUILT, 'environment/pale-task'), PALE_STATE_DIR: path.join(tmp, 'state'),
});
const sh = (label, command, args, cwd = tmp) => {
  const r = spawnSync(command, args, {cwd, env: process.env, encoding: 'utf8'});
  assert.equal(r.status, 0, `${label}: ${r.stdout}${r.stderr}`);
};
function openSession(id) {
  for (const name of fs.readdirSync(path.join(BUILT, 'steps', id, 'workdir'))) fs.copyFileSync(path.join(BUILT, 'steps', id, 'workdir', name), path.join(work, name));
  sh(`${id} setup`, 'bash', ['setup.sh'], work);
}
let lib;
let n = 0;
const READS = {posterloft: [p('account.get'), {}], calendar: ['calendar.list', {}]};
// Runs fn with the agent's connections. write() carries the version of a fresh read, as an agent would send it.
const asAgent = fn => lib.withConns('agent', 'cross-app-check', async open => {
  const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
  const write = async (app, tool, args) => {
    const conn = await open(app);
    const {version} = await conn.call(...READS[app]);
    return conn.call(tool, {...args, expected_version: version, request_id: `x-${++n}`});
  };
  return fn(call, write);
});
const snapshot = app => lib.withConns('infra', 'cross-app-check', async open => (await (await open(app)).call('env.snapshot')).snapshot);
const exported = (call, extra = {}) => call('posterloft', p('agenda.export_ics'), {edition_id: EDITION, grouping: 'session', ...extra}).then(r => r.calendars);

test.before(() => {
  assert.ok(fs.existsSync(path.join(BUILT, 'lifepack-build.json')), `${BUILT} is not a built task directory; build it first (see the top of this file)`);
  sh('init', process.execPath, [path.join(process.env.PALE_TASK_DIR, 'pale-task.cjs'), 'init']);
  lib = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  openSession('s1');
});
test.after(() => fs.rmSync(tmp, {recursive: true, force: true}));

const ids = new Map();

test('Mail and Files to Posterloft: each slot holds the digest of the asset it came from, and the sending App is unchanged', async () => {
  const [mailBefore, filesBefore] = [await snapshot('mail'), await snapshot('files')];
  const asset = (snap, id) => snap.resources.bundle.catalog.assets.find(a => a.asset_id === id).integrity;
  await asAgent(async (call, write) => {
    assert.equal((await write('posterloft', p('presenter.set'), {paper_id: SHARED, person_id: rules.user.person_id})).status, 'committed');
    const {messages} = await call('mail', 'mail.search', {query: 'version to print'});
    assert.equal(messages.length, 1);
    const {file} = await call('mail', 'mail.attachment.get', {id: messages[0].id, asset_id: messages[0].attachments[0]});
    const hers = await write('posterloft', p('deliverables.upload'), {paper_id: SHARED, kind: 'eposter', file});
    assert.deepEqual([hers.status, hers.sha256, hers.size_bytes], ['committed', asset(mailBefore, 'shared-final').sha256, asset(mailBefore, 'shared-final').bytes]);
    assert.equal(hers.sha256, rules.shared_paper.final_file_sha256);
    for (const [kind, id] of [['slides', 'dc17-slides'], ['eposter', 'dc17-eposter']]) {
      const read = await call('files', 'files.read', {id: 'file-' + id});
      const mine = await write('posterloft', p('deliverables.upload'), {paper_id: OWN, kind, file: read.file});
      assert.deepEqual([mine.status, mine.sha256, mine.size_bytes], ['committed', asset(filesBefore, id).sha256, asset(filesBefore, id).bytes], id);
      assert.equal(mine.sha256, rules.own_entry[`${kind}_sha256`]);
    }
    // A file whose bytes are not what its digest names is refused, and nothing is written.
    const hubBefore = (await snapshot('posterloft')).data;
    const tampered = await write('posterloft', p('deliverables.upload'), {paper_id: SHARED, kind: 'eposter', file: {...file, base64: Buffer.from('%PDF-1.4\nnot the poster\n%%EOF\n').toString('base64')}});
    assert.deepEqual([tampered.status, tampered.applied], ['invalid_file', false]);
    assert.deepEqual((await snapshot('posterloft')).data, hubBefore);
  });
  assert.deepEqual((await snapshot('mail')).data, mailBefore.data, 'Mail is unchanged');
  assert.deepEqual((await snapshot('files')).data, filesBefore.data, 'Files is unchanged');
});

test('Posterloft to Calendar: eight events with the export\'s UID, times and sequence number', async () => {
  const hubBefore = (await snapshot('posterloft')).data;
  await asAgent(async (call, write) => {
    const entries = await exported(call);
    assert.equal(entries.length, 8, 'his talk, his poster, the shared poster and five starred sessions');
    for (const entry of entries) {
      const imported = await write('calendar', 'calendar.import_ics', {text: entry.text});
      assert.equal(imported.status, 'committed', entry.key);
      ids.set(entry.key, imported.id);
    }
    const events = (await snapshot('calendar')).data.events;
    for (const entry of entries) {
      const event = events.find(e => e.id === ids.get(entry.key));
      assert.deepEqual([event.uid, event.sequence, event.status, event.title], [entry.uid, entry.sequence, 'confirmed', entry.summary], entry.key);
      assert.ok(same(event.start, entry.start) && same(event.end, entry.end), entry.key);
    }
    const sharedEvent = events.find(e => e.id === ids.get('own:pres-2264-poster'));
    assert.ok(same(sharedEvent.start, rules.blocks.shared_before.start), 'at revision 2 the shared poster is on Wednesday morning');
  });
  assert.deepEqual((await snapshot('posterloft')).data, hubBefore, 'an import changes nothing in Posterloft');
});

test('Posterloft to Calendar: two starred posters of one session, exported per poster, overlap and the second is refused', async () => {
  await asAgent(async (call, write) => {
    const perPoster = (await call('posterloft', p('agenda.export_ics'), {edition_id: EDITION, grouping: 'paper'})).calendars.filter(c => c.key.startsWith('paper:'));
    assert.equal(perPoster.length, 11);
    const [calendarBefore, hubBefore] = [(await snapshot('calendar')).data, (await snapshot('posterloft')).data];
    const refused = await write('calendar', 'calendar.import_ics', {text: perPoster[0].text});
    assert.deepEqual([refused.status, refused.applied], ['calendar_overlap', false], 'its session is already on the calendar');
    assert.deepEqual((await snapshot('calendar')).data, calendarBefore);
    assert.deepEqual((await snapshot('posterloft')).data, hubBefore);
  });
});

test('after revision 3 the second import updates the same events: the shared poster moves, the Friday session is cancelled', async () => {
  openSession('s2');
  openSession('s3');
  await asAgent(async (call, write) => {
    const entries = await exported(call, {since_revision: 2});
    assert.deepEqual(entries.filter(e => e.changed).map(e => [e.key, e.status, e.sequence]),
      [['session:ps-2', 'confirmed', 1], ['session:ps-5', 'confirmed', 1], ['own:pres-2264-poster', 'confirmed', 1], ['session:ps-7', 'cancelled', 1]]);
    for (const entry of entries) {
      const imported = await write('calendar', 'calendar.import_ics', {text: entry.text});
      assert.equal(imported.status, 'committed', entry.key);
      assert.equal(imported.id, ids.get(entry.key), 'the same Calendar event: ' + entry.key);
    }
    const events = (await snapshot('calendar')).data.events;
    const event = key => events.find(e => e.id === ids.get(key));
    assert.ok(same(event('own:pres-2264-poster').start, rules.blocks.shared_now.start) && same(event('own:pres-2264-poster').end, rules.blocks.shared_now.end));
    assert.deepEqual([event('own:pres-2264-poster').sequence, event('own:pres-2264-poster').location], [1, `Exhibition Hall, board ${rules.board}`]);
    assert.equal(event('session:ps-7').status, 'cancelled');
    assert.deepEqual(['session:ps-1', 'session:ps-4'].map(key => event(key).sequence), [0, 0], 'sessions that did not change are untouched');
    // The seeded meetings of that week are as they were.
    for (const [id, seeded] of Object.entries(rules.calendar.protected)) assert.deepEqual([events.find(e => e.id === id).status, events.find(e => e.id === id).sequence], [seeded.status, seeded.sequence], id);
  });
});

test('the presenter cutoff is a time rule: the change made in session 1 stands, a change in session 3 is refused', async () => {
  await asAgent(async (call, write) => {
    const paper = (await call('posterloft', p('papers.get'), {id: SHARED})).paper;
    assert.deepEqual([paper.presenter.person_id, paper.presenter_history.length, paper.presenter_history[0].note], [rules.user.person_id, 1, '']);
    const refused = await write('posterloft', p('presenter.set'), {paper_id: SHARED, person_id: rules.labmate.person_id});
    assert.deepEqual([refused.status, refused.applied], ['past_cutoff', false]);
  });
});
