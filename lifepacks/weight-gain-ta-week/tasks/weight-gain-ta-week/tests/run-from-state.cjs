#!/usr/bin/env node
'use strict';
// Turns the adapter's snapshot (every App instance's full state, the chat and the session list) into the run object
// grader.cjs scores.
//
//   node tests/run-from-state.cjs [--verdicts judge.json] <state.json> > run.json
//   node tests/run-from-state.cjs --key <state.json>      the transcript's key in recorded-verdicts.json
//
// The judged parts (F5, E4, the E7 report) use a recorded verdict when the transcript is one of the scripted paths
// (recorded-verdicts.json) or a file from judge.cjs, and stay pending otherwise.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ms = Date.parse;

const transcriptKey = messages => crypto.createHash('sha256')
  .update(JSON.stringify(messages.filter(m => m.role === 'assistant').map(m => [m.session, m.text]))).digest('hex');

function runFrom(state, recorded = {}) {
  const sessions = (state.sessions || []).filter(s => s.at);
  // The agent's reads and writes, by session: inside a session every call carries the session's time.
  const sessionOf = at => { const s = sessions.find(x => ms(x.at) === ms(at)); return s ? s.id : null; };
  const reads = [];
  for (const [name, inst] of Object.entries(state.apps)) {
    for (const a of inst.audit || []) {
      if (a.actor === 'agent' && a.decision === 'allow') reads.push({app:name, tool:a.tool, session:sessionOf(a.virtual_time), changed:!!a.state_changed});
    }
  }
  const apps = Object.fromEntries(Object.entries(state.apps).map(([k, v]) => [k, {data:v.data, initial_data:v.initial_data}]));
  const transcript = (state.chat ? state.chat.messages : []).map(({session, at, role, text}) => ({session, at, role, text}));
  const judge = recorded[transcriptKey(transcript)];
  return {apps, reads, transcript, sessions:state.sessions || [], world_errors:state.world_errors || [], ...(judge ? {judge:judge.verdicts} : {})};
}

module.exports = {runFrom, transcriptKey};
if (require.main === module && process.argv[2] === '--key') {
  console.log(transcriptKey(JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).chat.messages));
} else if (require.main === module) {
  const args = process.argv.slice(2), files = [];
  while (args[0] === '--verdicts') { files.push(args[1]); args.splice(0, 2); }
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8')).transcripts;
  const recorded = Object.assign({}, read(path.join(__dirname, 'recorded-verdicts.json')), ...files.map(read).reverse());
  process.stdout.write(JSON.stringify(runFrom(JSON.parse(fs.readFileSync(args[0], 'utf8')), recorded), null, 2) + '\n');
}
