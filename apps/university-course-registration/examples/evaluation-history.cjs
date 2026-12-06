#!/usr/bin/env node
'use strict';
// Loads every seed of the evaluation history on the public runtime and reads it
// back through the Agent's tools.
//
//   node examples/evaluation-history.cjs          load, read back, check, print a summary
//   node examples/evaluation-history.cjs --write  also write evidence/dataset/readback.json
//
// One run per student. Each of the student's terms is loaded in order through
// the Infra connection (env.load_seed with the dataset's binding), and then read
// through a separate Agent connection: the academic record, the schedule, the
// waitlists and the dated history of receipts and notices. Everything read is
// compared with the seed file. A closed term refuses changes; the last term
// loaded is restored by a reset.
//
// Needs the public checkout (or PALE_RUNTIME_ROOT). Run state goes to a
// temporary directory, or to a new subdirectory of UCR_STATE_DIR.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
const DIR = 'data/evaluation';
const T = name => APP + '.' + name;
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = pkg; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
  }
}

async function readback({stateDir} = {}) {
  const runtime = runtimeRoot(), {Client} = require(path.join(runtime, 'client.cjs'));
  const registry = path.join(pkg, 'registry.local.json');
  const keep = Boolean(stateDir || process.env.UCR_STATE_DIR), parent = stateDir || process.env.UCR_STATE_DIR || os.tmpdir();
  fs.mkdirSync(parent, {recursive: true});
  const state = fs.mkdtempSync(path.join(parent, keep ? 'evaluation-' : 'ucr-evaluation-'));
  const index = read(DIR + '/index.json'), binding = read(DIR + '/binding.json'), policies = read('fixtures/policies.json');
  const clients = [], seeds = [];
  let checks = 0;
  const same = (actual, expected, what) => { assert.deepEqual(actual, expected, what); checks++; };
  try {
    for (const student of index.students) {
      const run = 'evaluation-' + student.student_id;
      const connect = async role => {
        const client = new Client(APP, role, run, state, 'ucr-evaluation-readback', {registry, ...(role === 'infra' ? {initialProfile: 'sandbox'} : {})});
        clients.push(client);
        await client.initialize();
        return client;
      };
      const infra = await connect('infra'), agent = await connect('agent');
      let previous = null, last = null;
      for (const seed of index.seeds.filter(s => s.account_id === student.account_id)) {
        const data = read(DIR + '/' + seed.file), self = data.student.id, label = seed.file;
        const base = await infra.call('env.snapshot');
        const loaded = await infra.call('env.load_seed', {data, binding, policies, virtual_now: seed.virtual_now, expected_version: base.version, request_id: 'evaluation-load-' + seed.file});
        same([loaded.status, loaded.loaded], ['ready', seed.records], label + ': loads through env.load_seed');
        const stored = await infra.call('env.snapshot');
        same([stored.snapshot.data, stored.snapshot.virtual_now], [data, seed.virtual_now], label + ': the stored ledger is the file');

        // What the Agent can read of it.
        const record = await agent.call(T('record.get'), {});
        same([record.student.id, record.term.id, record.completed_courses], [self, seed.term_id, data.student.completed_courses], label + ': academic record');
        const activity = await agent.call(T('activity.list'), {});
        same([activity.receipts, activity.notices], [data.receipts, data.notices], label + ': dated history of receipts and notices');
        const schedule = await agent.call(T('schedule.get'), {});
        const held = data.enrollments.filter(e => e.occupant_ref === self && e.status === 'enrolled');
        same(schedule.enrollments.map(e => [e.id, e.enrolled_at]), held.map(e => [e.id, e.enrolled_at]), label + ': current enrollments');
        const waiting = await agent.call(T('waitlist.list'), {});
        same(waiting.entries.map(e => e.id), data.waitlist_entries.filter(e => e.occupant_ref === self && ['queued', 'offered'].includes(e.status)).map(e => e.id), label + ': open waitlist entries');
        const catalog = await agent.call(T('catalog.search'), {});
        same([catalog.term.id, catalog.courses.length], [seed.term_id, data.courses.length], label + ': catalog of the term');
        // The record carries forward: what one term completed is in the next term's record.
        if (previous) {
          const carried = [...previous.data.student.completed_courses.map(c => c.code), ...previous.seed.completed_in_term];
          same(record.completed_courses.map(c => c.code), carried, label + ': record continues from ' + previous.seed.file);
        }
        // A closed term refuses changes and stays as loaded; an open one would accept them.
        const refused = {};
        if (seed.state === 'term closed to changes') {
          const free = catalog.courses.filter(c => !c.requires_lab).flatMap(c => c.sections).find(s => s.available > 0);
          refused.enroll = (await agent.call(T('enrollment.enroll'), {section_ids: [free.id], expected_version: stored.version, request_id: 'evaluation-late-enroll-' + seed.file})).status;
          if (held.length) refused.withdraw = (await agent.call(T('enrollment.withdraw'), {id: held[0].id, expected_version: stored.version, request_id: 'evaluation-late-withdraw-' + seed.file})).status;
          same([refused.enroll, refused.withdraw || 'withdrawal_closed'], ['registration_closed', 'withdrawal_closed'], label + ': a closed term refuses changes');
          same((await infra.call('env.snapshot')).snapshot.data, data, label + ': and is unchanged');
        } else if (held.length) {
          const preview = await agent.call(T('change.preview'), {action: 'withdraw', id: held[0].id});
          same(preview.allowed, true, label + ': registration is open, a withdrawal would be allowed');
        }
        const dates = [...activity.receipts, ...activity.notices].map(x => x.at).sort((a, b) => Date.parse(a) - Date.parse(b));
        seeds.push({file: seed.file, term: seed.term, account_id: seed.account_id, state: seed.state, virtual_now: seed.virtual_now, records_loaded: loaded.loaded,
          read_back: {completed_courses: record.completed_courses.length, current_enrollments: schedule.enrollments.length, open_waitlist_entries: waiting.entries.length,
            receipts: activity.receipts.length, notices: activity.notices.length, first_history_time: dates[0] || null, last_history_time: dates.at(-1) || null},
          ...(Object.keys(refused).length ? {refused_changes: refused} : {})});
        previous = {seed, data};
        last = data;
      }
      const reset = await infra.call('env.reset', {expected_version: (await infra.call('env.snapshot')).version});
      same([reset.status, (await infra.call('env.snapshot')).snapshot.data], ['ready', last], run + ': reset returns to the seed loaded last');
    }
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    if (!keep) fs.rmSync(state, {recursive: true, force: true});
  }
  return {
    schema: 'ucr.evaluation-readback.v1',
    versions: {app: require('../app.json').version, runtime: require(path.join(runtimeRoot(), 'package.json')).version, core_api: require('../app.json').core_api_version},
    interface: {load: 'env.load_seed (Infra MCP connection)', read: ['record.get', 'schedule.get', 'waitlist.list', 'activity.list', 'catalog.search'].map(T).join(', ') + ' (Agent MCP connection)'},
    totals: {seeds: seeds.length, students: index.students.length, records_loaded: seeds.reduce((n, s) => n + s.records_loaded, 0),
      receipts_read: seeds.reduce((n, s) => n + s.read_back.receipts, 0), notices_read: seeds.reduce((n, s) => n + s.read_back.notices, 0), checks_passed: checks},
    seeds
  };
}

module.exports = {readback};

if (require.main === module) {
  readback().then(report => {
    const t = report.totals;
    console.log('evaluation history: ' + t.seeds + ' seeds for ' + t.students + ' students loaded and read back on runtime ' + report.versions.runtime
      + ' (' + t.records_loaded + ' records, ' + t.receipts_read + ' receipts and ' + t.notices_read + ' notices read through the Agent tools, ' + t.checks_passed + ' checks passed)');
    if (process.argv.includes('--write')) {
      const file = path.join(pkg, 'evidence/dataset/readback.json');
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, JSON.stringify({...report, node: process.version}, null, 2) + '\n');
      console.log('wrote ' + path.relative(pkg, file));
    }
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
