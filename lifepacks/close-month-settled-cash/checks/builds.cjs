'use strict';
// Pass the four output directories in order B, A, short and B --hinted.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [B,A,short,hinted] = process.argv.slice(2).map(p=>path.resolve(p));
const task = path.resolve(__dirname,'../tasks/close-month-settled-cash');
const text = file => fs.readFileSync(file,'utf8');
const hint = text(path.join(task,'tests/hints/s4.md')).trim();
const read = (dir,file) => JSON.parse(text(path.join(dir,file)));
for (const root of [B,A,short,hinted]) {
  const marker = read(root,'lifepack-build.json');
  assert.equal(marker.hinted,root===hinted);
  assert.equal(marker.task_apps[0].app_id,'monthend');
  assert.equal(marker.adapter.version,'0.3.0');
  assert.equal(fs.existsSync(path.join(root,'tests/hints')),false);
  assert.equal(fs.existsSync(path.join(root,'environment/workspace')),false);
  assert.equal(fs.existsSync(path.join(root,'environment/task-apps')),false);
  for (const app of marker.apps) {
    const file = 'environment/pale-task/private/seed/'+app+'.json';
    assert.deepEqual(read(root,file),read(B,file));
  }
  for (const {id} of marker.steps) {
    const step = 'steps/'+id+'/';
    const opening = text(path.join(root,step+'instruction.md'));
    const hintedStep = root===hinted && id==='s4';
    assert.equal(opening.includes(hint),hintedStep);
    assert.equal(opening.replace('\n\n'+hint,''),text(path.join(B,step+'instruction.md')));
    const data = dir => {
      const {nonce,...rest} = read(dir,step+'workdir/.pale-step.json');
      assert.ok(nonce);
      return rest;
    };
    const expected=data(B);
    if (root===A || root===short) expected.events=expected.events.filter(e=>e.event.event_id!=='maple');
    if (root===short) expected.events=expected.events.filter(e=>e.event.event_id!=='rent-2');
    assert.deepEqual(data(root),expected);
    assert.deepEqual(fs.readdirSync(path.join(root,step+'workdir')).sort(),['.pale-step.json','setup.sh']);
    assert.doesNotMatch(opening,/Maple|Pine|BROAD|TECH|approve-v|\$600|rubric|proposal-1/);
  }
}
console.log('Same seeds, clocks, prompts and replies. Only designated events omitted. Hint visible only in hinted S4.');
