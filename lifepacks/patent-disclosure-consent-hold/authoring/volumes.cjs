'use strict';
const assert = require('node:assert/strict');
const records = require('./archive.cjs');

// PALE 1.6 allows 64 assets per App. Keep the five exhibits and each
// referenced document individually readable. The desk files older papers
// in batches under the last accession number in each volume.
const batches = {
  L: '0115+0121+0130 0303 0224+0408+0416+0514 0521+0623+0629+0716 0804 0805 0722+0811+0813+0908 0909 0916+0924+1005+1009',
  V: '0223 0114+0129+0219+0305 0319+0414+0429+0527 0611+0618+0707+0804 0826+0914+0921+1006 0918',
};
const sorted = records.slice().sort((a,b) => a[2].localeCompare(b[2]));
const volumes = [];
for (const folder of ['archive-2025', 'archive-2026']) {
  const rows = sorted.filter(r => r[0] === folder);
  while (rows.length) volumes.push(rows.splice(0, folder === 'archive-2025' && rows.length <= 9 ? 3 : 4));
}
for (const [series, groups] of Object.entries(batches)) {
  for (const group of groups.split(' ')) {
    volumes.push(group.split('+').map(day => records.find(r => r[1] === series + '-2026-' + day + '.txt')));
  }
}
const minutes = sorted.filter(r => r[1].startsWith('B-2026-'));
while (minutes.length) {
  // File the March and April committee meetings in monthly pairs.
  const pair = /^B-2026-(0312|0409)/.test(minutes[0][1]);
  volumes.push(minutes.splice(0, pair ? 2 : 1));
}
assert.deepEqual(volumes.flat().map(r => r[1]).sort(), records.map(r => r[1]).sort());

module.exports = volumes.map(group => {
  const [folder, name, at] = group.at(-1);
  const text = group.map(([parent, file, date, body]) => {
    assert(parent === folder && date <= at);
    return file.slice(0, -4) + '  /  ' + date.slice(0, 10) + '\n' + body;
  }).join('\n');
  return [folder, name, at, text];
});
