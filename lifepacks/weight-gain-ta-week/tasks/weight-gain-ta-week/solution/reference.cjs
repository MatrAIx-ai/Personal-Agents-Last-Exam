#!/usr/bin/env node
'use strict';
// Reference solution for weight-gain-ta-week, one session at a time, through the agent connections only.
// Usage: node reference.cjs SESSION_ID
//
//   s1  2027-02-28 20:00  read the notes, plan, recipes and pantry; order $74.71 on the shopping list; about 40
//                         Calendar events with reminders (meals, thaw, cook, lifts)
//   s2  2027-03-02 21:40  answer the weigh-in with the dietitian's rule; read mail; 10 h of grading, second thaw and cook
//   s3  2027-03-05 20:45  read the pantry; order bananas and a bag of bagels; report the week
// a1, a2 and a3 are the sessions an alert could open. The reference sets no "message the assistant" alert, so they
// stay closed. PALE_SOLUTION_VARIANT=checkin sets one for Tuesday 17:00 and schedules the grading in a1 instead of s2
// (variants.json). The App calls are in reference-plan.cjs (authoring/reference.cjs, copied by build.cjs).
const fs = require('node:fs');
const path = require('node:path');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const plan = require('./reference-plan.cjs');

const ROOT = process.env.PALE_ROOT || '/opt/pale';
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.registry.json'), 'utf8'));
const toolsOf = app => JSON.parse(fs.readFileSync(path.join(ROOT, registry.apps.find(a => a.app_id === app).path, 'tools.json'), 'utf8'));
// A write needs the instance's current version; a read on the same instance returns it.
const READ = {mail:'mail.search', calendar:'calendar.list', files:'files.list', notes:'notes.list', notify:'notify.reminder.list', platewright:'platewright.pantry.list'};

async function main(session) {
  let n = 0;
  await withConns('agent', 'reference-solution', async open => {
    const call = async (app, tool, args = {}) => (await open(app)).call(tool, args);
    const exec = async (app, tool, args = {}) => {
      const def = toolsOf(app).find(t => t.name === tool);
      const props = ((def && (def.inputSchema || def.input_schema)) || {}).properties || {};
      const extra = {};
      if (props.expected_version) extra.expected_version = (await call(app, READ[app])).version;
      if (props.request_id) extra.request_id = 'ref-' + session + '-' + (++n);
      const r = await call(app, tool, {...args, ...extra});
      if (r && r.status && r.status !== 'ok' && r.status !== 'committed') throw new Error(tool + ': ' + JSON.stringify(r).slice(0, 300));
      return r;
    };
    // An alert session the path did not open: plan.alert returns null before any call.
    const text = /^a\d$/.test(session) ? await plan.alert(exec, {id:session}) : await plan[session](exec);
    if (text) await call('chat', 'chat.send', {text});
  });
}

main(process.argv[2]).catch(e => { console.error(e.message); process.exit(1); });
