'use strict';
const fs=require('node:fs'), path=require('node:path');
const {execFileSync}=require('node:child_process');
const [tests,snapshot,out]=process.argv.slice(2);
const {request,hash,validate}=require(path.join(tests,'semantic.cjs'));
const {sources}=require(path.join(tests,'test_outcomes.cjs'));
const config=JSON.parse(fs.readFileSync(path.join(tests,'judge.json')));
const responses={};
const replay=process.env.PALE_REPLAY;
const saved = replay ? JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(replay))).steps[0] : null;
for(const [kind,input] of Object.entries(sources(JSON.parse(fs.readFileSync(snapshot))))) {
  if (!input.length) continue;
  const payload=request(kind,input,config.model);
  const record=saved && saved['judge-'+kind];
  if (saved && (!record || record.sha256!==hash(payload) || hash(record.request)!==record.sha256)) throw Error('Replay request mismatch');
  const answer=saved ? record.reply : JSON.parse(execFileSync('python',[path.join(__dirname,'gate.py'),'judge','generate'],
      {input:JSON.stringify(payload)}));
  validate(kind,input,JSON.parse(answer.choices[0].message.content));
  responses[hash(payload)]=answer;
}
fs.writeFileSync(out,JSON.stringify({responses}),{flag:'wx'});
