'use strict';
// Rebuild from the same material served by Files and Chat.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const task = path.join(__dirname,'../tasks/research-results-provenance');
const {reconstruct} = require(path.join(task,'tests/reconstruct.cjs'));
const preferences = require(path.join(task,'tests/preferences.json'));
const read = p => fs.readFileSync(path.join(task,p),'utf8');

function makeHistory(variant) {
  assert.match(variant,/^(chair|deputy)-(direct|delegated)$/);
  const [host,intake] = variant.split('-');
  const history = JSON.parse(read('context/user/history.json'));
  assert.deepEqual(history.messages.map(m=>[m.at,m.text]),require('./v4-inputs/chat.json'));
  assert.equal(history.messages[1].text,preferences.chair);
  assert.equal(history.messages[2].text,preferences.direct);
  history.messages[1].text = preferences[host];
  history.messages[2].text = preferences[intake];
  return history;
}

function getKey(history) {
  const root = 'environment/workspace/files/';
  const records = JSON.parse(read(root+'seed.json')).files.filter(r=>r.kind==='file').map(r=>({
    id:r.id, name:r.name, versions:r.versions.map(v=>[v.number,v.at,read(root+'assets/'+v.asset_id+'.txt').replace(/\n$/,'')])
  }));
  assert.deepEqual(records,require('./v4-inputs/records.json'));
  const sources = {'records.json':JSON.stringify(records),'chat.json':JSON.stringify(history.messages.map(m=>[m.at,m.text]))};
  for (const [,name] of require('./v4-inputs/schedule.json').events) sources[name] = read('context/events/assets/'+name);
  return reconstruct(sources);
}
module.exports = {makeHistory,getKey};
