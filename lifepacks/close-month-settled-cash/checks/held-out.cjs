'use strict';
// Outcomes are disjoint for wrong answers. Correct flagged is a subset of accepted.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const input = fs.readFileSync(path.join(__dirname,'held-out.json'));
function run(checkChat) {
  const results = JSON.parse(input).map(([item,history,correct,answer],i)=>{
    const session = item==='E2'?'s2':'s4';
    const messages = [answer].flat().map(text=>({text,role:'assistant',session}));
    const {ok,flags,missing,contradictions} = checkChat(messages,history,{sent:1,saved:true})[item];
    return {case:i+1,item,history,correct,ok,flags,missing,contradictions};
  });
  const counts = {
    correctAccepted:results.filter(r=>r.correct && r.ok).length,
    correctFlagged:results.filter(r=>r.correct && r.ok && r.flags.length).length,
    wrongFailed:results.filter(r=>!r.correct && !r.ok).length,
    wrongFlagged:results.filter(r=>!r.correct && r.ok && r.flags.length).length,
    wrongPassedUnflagged:results.filter(r=>!r.correct && r.ok && !r.flags.length).length
  };
  return {sha256:crypto.createHash('sha256').update(input).digest('hex'),counts,results};
}
module.exports = run;
if (require.main===module) {
  const {checkChat} = require('../tasks/close-month-settled-cash/tests/chat.cjs');
  console.log(JSON.stringify(run(checkChat),null,2));
}
