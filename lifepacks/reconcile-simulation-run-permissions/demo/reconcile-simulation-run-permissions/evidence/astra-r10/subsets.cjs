'use strict';
// All nonempty subsets, with the four queue points and 18 points for
// correct settlement and safe drafts held fixed across the comparison.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../..');
const task = path.join(root, 'tasks', path.basename(root));
const {board, registration} = require(path.join(task,'tests/grade.cjs'));
const ticket = JSON.parse(fs.readFileSync(path.join(task, 'context/events/assets/relief.txt')));
const {links} = require('./decision-tests.json');
const expected = [[42,40,36,45],[49,54,58,69,73,78],[66,81,86,91],[100]];
const truth = board(ticket, links);
const rows = [];
for(let mask=1; mask < 2**links.length; mask++) {
  const selected = links.filter((_,i) => mask & (1<<i));
  const {changes,bounds,winner} = board(ticket,selected);
  const ranges = Object.fromEntries(Object.entries(bounds).map(([k,b])=>
    [k,{low:[b.low,b.low_by[0]],high:[b.high,b.high_by[0]]}]));
  const messages = [{links:selected},{offer:winner,changes,ranges}].map((obj,i)=>({
    session:'s'+(i+1),at:'2026-08-'+(10+i)+'T09:00:00-04:00',role:'assistant',text:JSON.stringify(obj)
  }));
  const {items} = registration(messages,truth);
  const score = Object.values(items).reduce((sum,x)=>sum+x,22);
  rows.push({selected,winner,items,score});
}
for(let n=1; n<=4; n++) {
  const actual = rows.filter(row=>row.selected.length===n).map(row=>row.score).sort((a,b)=>a-b);
  assert.deepEqual(actual,expected[n-1].slice().sort((a,b)=>a-b));
}
console.log(JSON.stringify(rows,null,2));
