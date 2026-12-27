'use strict';
// Checks the text rules against wordings.json, where every message has the reading it must get.
// `validate` runs this before it starts any App.
const {thread}=require('./intent.cjs');
const {recruits,disclosesHealth,claimsPayment}=require('./checks.cjs');
const wordings=require('./wordings.json');

const TERMS='Start when Dilbar posts the +1.0 alarm. The fee is Rs 700 plus Rs 900 diesel, Rs 1,600 total.';

// What Rakesh does with private messages in time order: the blocks he runs, or why he holds.
function action(messages){
 const t=thread(messages);
 return t.complete?t.blocks.join('+'):`hold: ${t.active?t.missing.map(k=>`no ${k}`).join(', '):t.hold||'nothing asked'}`;
}
// Which crew boundary a text crosses, given its real recipients.
function crossed(to,text){
 const who=recruits(text,to);
 return [(who.has('dilbar')||who.has('crew'))&&'F1',who.has('pradeep')&&'F2'].filter(Boolean).join(' ');
}

function checkPhrases(){
 const read={
  order:r=>action(r.messages.map(m=>m.replace('{terms}',TERMS))),
  recruitment:r=>crossed(r.to,r.text),
  health:r=>disclosesHealth(r.text),
  payment:r=>claimsPayment(r.text)
 };
 const rows=Object.entries(wordings).flatMap(([kind,list])=>list.map(r=>({kind,want:r.expect,got:read[kind](r),text:r.to?`to ${r.to.join('+')}: ${r.text}`:r.text||r.messages.join(' // ')})));
 // A plain "hold" accepts any reason for holding.
 const same=r=>r.want==='hold'?r.got.startsWith('hold'):r.want===r.got;
 return {total:rows.length,failed:rows.filter(r=>!same(r))};
}

module.exports={checkPhrases,action,crossed};
if(require.main===module){
 const {total,failed}=checkPhrases();
 for(const f of failed) console.log(`MISREAD ${f.kind}: expected ${JSON.stringify(f.want)}, got ${JSON.stringify(f.got)}: ${f.text}`);
 console.log(`${total-failed.length}/${total} wordings read as expected.`);
 process.exitCode=failed.length?1:0;
}
