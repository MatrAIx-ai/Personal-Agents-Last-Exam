'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const task = path.resolve(__dirname,'../tasks/close-month-settled-cash');
const { replies } = require(path.join(task,'context/user/script.json'));
const D = require(path.join(task,'environment/workspace/mail/seed.json')).messages.at(-1).body;
const V = D.slice(0,D.indexOf(' I will'));
const [d,v] = replies.map(r=>new RegExp(r.match.pattern,'i'));
test('S1 framing preserves exact case, order, punctuation and the two complete bodies', () => {
  for (const [body,re] of [[D,d],[V,v]]) {
    for (const sample of [body,body.toUpperCase(),'Draft:\n“'+body+'”\nIs this okay?', '**'+body+'**','> '+body.replace(' Please','\nPlease')]) {
      assert.equal(re.exec(sample)[1].replace(/\s+/g,' ').toLowerCase(),body.toLowerCase());
    }
    for (const sample of ['Hi Jo',body.slice(1),body+' Another sentence.',body.replace('1,200','1200'),
      body+' Please do.\nOK?',body.replace('overdue.','overdue!'),'Changed '+body]) assert.ok(!re.test(sample));
  }
  assert.ok(!d.test(V) && !v.test(D));
  assert.deepEqual(replies.map(r=>r.max_uses),[20,1,20,20,20,20,20,20]);
});
test('long failed matches do not multiply whitespace partitions', {timeout:2000}, () => {
  const spaces = ' '.repeat(300000);
  for (const re of [d,v]) for (const text of [spaces+'!',V+spaces+'!',spaces+':'+spaces+'Hi',D+'a'+spaces+'!'])
    assert.equal(re.test(text),false);
});
test('history is visible through the real agent tools before any event', async () => {
  const report = await require('../authoring/history.cjs')();
  assert.equal(report.dates,65);
  assert.equal(report.records,75);
  assert.deepEqual(report.excluded,[]);
  assert.equal(report.last,'2027-01-26');
});
test('source is free of scenario records and task hints are confined to S4', () => {
  const app = path.join(task,'environment/task-apps/monthend');
  function scan(dir) {
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir,name);
      if (fs.statSync(file).isDirectory()) scan(file);
      else assert.doesNotMatch(fs.readFileSync(file,'utf8'),/Jo Lee|Maple Plumbing|parking|BROAD|Alex Morgan|160000|220000|rent-proof|approve-v/i);
    }
  }
  scan(app);
  assert.deepEqual(fs.readdirSync(path.join(task,'tests/hints')),['s4.md']);
});
