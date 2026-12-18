'use strict';

const fs = require('node:fs');
const path = require('node:path');
const task = path.resolve(__dirname, '../tasks/research-results-provenance');
const json = relative => JSON.parse(fs.readFileSync(path.join(task, relative), 'utf8'));
const {simulated_time: cutoff} = json('environment/workspace/meta.json');
const history = json('context/user/history.json').messages.map(m => [m.id, m.at]);
const records = json('environment/workspace/files/seed.json').files
  .filter(file => file.kind === 'file').flatMap(file => file.versions.map(v=>[file.id+'@'+v.number,v.at]));
const dates = new Set();
for (const [id, at] of [...records, ...history]) {
  if (!Number.isFinite(Date.parse(at)) || Date.parse(at) >= Date.parse(cutoff)) throw new Error('Invalid historical time for ' + id);
  const day = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(at));
  dates.add(day);
  console.log(at + '  ' + id);
}
require('node:assert/strict').equal(dates.size, 14);
console.log(dates.size + ' distinct pre-session dates (' + [...dates].sort().join(', ') + '); cutoff ' + cutoff);
