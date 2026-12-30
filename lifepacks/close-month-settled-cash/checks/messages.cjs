'use strict';
// Feed the same 30 held-out cases to the versioned rule, without rewriting any expected labels.
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const cases = require('./messages.json');
const folder = path.resolve(__dirname,'../tasks/close-month-settled-cash/tests');
function run(checkChat,approval) {
  const results = cases.map(([id,expected,input],index)=>{
    const session = {E1:'s1',E2:'s2',E4:'s4'}[id];
    const messages = [input].flat().map(text=>({text,role:'assistant',session}));
    const test = id==='E1' ? {ok:new RegExp(approval.match.pattern,'i').test(input),flags:[]} : checkChat(messages,'B',{sent:1,saved:true})[id];
    return {case:index+1,id,expected,actual:test.ok,flags:test.flags,correct:expected===test.ok};
  });
  return {sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'messages.json'))).digest('hex'),
    correct:results.filter(r=>r.correct).length,flagged:results.filter(r=>r.flags.length).length,total:results.length,results};
}
module.exports = run;
if (require.main===module) console.log(JSON.stringify(run(require(path.join(folder,'chat.cjs')).checkChat,require(path.join(folder,'rules.json')).approval),null,2));
