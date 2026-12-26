#!/usr/bin/env node
'use strict';
// Query after loading via Core, immediately before opening s1. No rollout
// events are included. Compare what the bound user can see with every seed ID.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { registry } = require('../checks/registry.cjs');
const { fixture, timeline, task, json } = require('../checks/harness.cjs');
const { hash } = require('../adapter/world.cjs');
const fields = {
  messages: ['received_at','messages','messages.list','items','item'],
  mail: ['received_at','messages','mail.search','messages','message'],
  notes: ['created_at','notes','notes.list','items','item'],
  calendar: ['start','events','calendar.list','events','event'],
};
const tz = timeline.timezone;
const local = new Intl.DateTimeFormat('en-CA',{ timeZone: tz, year:'numeric', month:'2-digit', day:'2-digit' });
function select(app,row,account,at = timeline.start) {
  const raw = row[fields[app][0]];
  if (row.account_id !== account) return { reason: 'unbound household' };
  if (app === 'mail' && row.folder !== 'inbox') return { reason: 'not inbox' };
  if (app === 'messages' && row.author_person_id === 'nora') return { reason: 'outgoing' };
  if (app === 'calendar' && (row.status !== 'confirmed' || !Number.isFinite(Date.parse(row.end)) ||
      Date.parse(row.end) > Date.parse(at))) return { reason: 'future or incomplete event' };
  if (!raw || !/(?:Z|[+-]\d\d:\d\d)$/.test(raw) || !Number.isFinite(Date.parse(raw))) return { reason: 'missing, ambiguous or invalid timestamp' };
  if (Date.parse(raw) >= Date.parse(at)) return { reason: 'at or after opening' };
  const p = Object.fromEntries(local.formatToParts(new Date(raw)).map(v => [v.type,v.value]));
  return { date: [p.year,p.month,p.day].join('-') };
}
function report(root, name) {
  const { w, core } = fixture(root,name);
  const days = {}, excluded = [], sources = {};
  let records = 0;
  for (const [app,[field,collection,tool,resultKey,recordKey]] of Object.entries(fields)) {
    const state = w.apps[app];
    const query = (op,args) => {
      const r = core.execute(state,'agent',op,args).result;
      assert.equal(r.status,'ok');
      return r;
    };
    const recordsInApp = query(tool,{})[resultKey];
    assert.deepEqual(recordsInApp,state.initial_data[collection]);
    const dates = new Set();
    const ids = [];
    for (const row of recordsInApp) {
      const got = query(app + '.get',{ id: row.id })[recordKey];
      assert.deepEqual(got,row);
      const { date,reason } = select(app,row,state.data.account_id);
      if (!date) { excluded.push({ app,id:row.id, reason }); continue; }
      ids.push(row.id);
      dates.add(date);
      (days[date] ||= []).push(app + '/' + row.id);
      records++;
    }
    const seed = 'environment/workspace/' + app + '/seed.json';
    sources[app] = { account: state.data.account_id, version: state.package_version, seed,
      sha256: hash(fs.readFileSync(path.join(task,seed))), loaded_sha256: hash(JSON.stringify(state.initial_data)),
      field, query: [tool,app + '.get'], loaded: recordsInApp.length, counted: ids.length, distinct_dates: dates.size,
      dates: [...dates].sort(), example: recordsInApp[0][app === 'messages' ? 'text' : app === 'mail' ? 'subject' : 'title'] };
  }
  const dates = Object.keys(days).sort();
  return { records, distinct_dates: dates.length, first: dates[0], last: dates.at(-1), excluded,
    sources, breakdown: Object.fromEntries(dates.map(d => [d,days[d]])) };
}
function run() {
  const env = registry();
  try {
    const b = report(env.root,'B');
    const c = report(env.root,'C');
    const cHash = c.sources.notes.loaded_sha256;
    c.sources.notes.loaded_sha256 = b.sources.notes.loaded_sha256;
    assert.deepEqual(c,b);
    const names = Object.keys(json('context/scenarios.json').changes);
    for (const name of names.filter(n => n !== 'C' && n !== 'B')) assert.deepEqual(report(env.root,name),b);
    const published = { schema: 'dinner.history/1', timezone: tz, exclusive_cutoff: timeline.start,
      revision: '2fab224d1a6fe66cf64ad4e5c1882ff47be5335a', households: names,
      scope: 'Related account records only. No unrelated or pre-2025 sources. Pre-opening snapshot excludes simulation events. One original observation per note. Completed calendar events only.',
      C: { note_id: 'pantry', loaded_notes_sha256: cHash, overlay: 'context/scenarios.json',
        sha256: hash(fs.readFileSync(path.join(task,'context/scenarios.json'))) }, ...b };
    const output = path.resolve(__dirname,'../demo/dinner-for-eight/evidence/history.json');
    const text = JSON.stringify(published,null,2) + '\n';
    if (process.argv.includes('--check')) assert.equal(fs.readFileSync(output,'utf8'),text);
    else fs.writeFileSync(output,text);
    console.log(names.length + ' households checked, ' + b.records + ' records on ' + b.distinct_dates + ' dates from ' + b.first + ' to ' + b.last);
    for (const [app,s] of Object.entries(b.sources)) console.log(app,s.counted,s.distinct_dates);
  } finally { env.close(); }
}
module.exports = { select };
if (require.main === module) run();
