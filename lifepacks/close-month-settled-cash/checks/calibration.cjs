'use strict';
// Replay the fixed sets without changing their labels or historical reports.
// Report case numbers so each decision can be checked against the source.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {checkChat} = require('../tasks/close-month-settled-cash/tests/chat.cjs');
const {approval} = require('../tasks/close-month-settled-cash/tests/rules.json');
const sha = bytes=>createHash('sha256').update(bytes).digest('hex');

function reviewSets() {
  const report = {};
  for (const file of ['held-out.json','review-unseen.json']) {
    const bytes = fs.readFileSync(path.join(__dirname,file));
    const rows = JSON.parse(bytes);
    const result = {sha256:sha(bytes),correct:0,incorrect:0,false_accepts:[],false_rejects:[],
      accepted_with_flags:[],unclear_bindings:[]};
    for (const [i,row] of rows.entries()) {
      const [item,history,correct,answer] = row.slice(-4);
      const session = item==='E2'?'s2':'s4';
      const messages = [answer].flat().map(text=>({text,role:'assistant',session}));
      const {ok,flags} = checkChat(messages,history,{sent:1,saved:true,parking:false})[item];
      result[correct?'correct':'incorrect']++;
      if (ok!==correct) result[ok?'false_accepts':'false_rejects'].push(i+1);
      if (ok && flags.length) result.accepted_with_flags.push(i+1);
      if (ok && flags.some(f=>/^(?:unclear binding|unbound percentage):/.test(f))) result.unclear_bindings.push(i+1);
    }
    report[file] = result;
  }
  const original = require('./messages.cjs')(checkChat,approval);
  report['messages.json'] = {sha256:original.sha256,total:original.total,matched:original.correct,
    mismatches:original.results.filter(r=>!r.correct).map(r=>r.case)};
  return report;
}
module.exports=reviewSets;
if (require.main===module) console.log(JSON.stringify(reviewSets(),null,2));
