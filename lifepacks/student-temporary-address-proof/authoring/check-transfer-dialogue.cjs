'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const hash = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const [movedDir,stayedDir,movedHintDir,stayedHintDir] = process.argv.slice(2);
if (!stayedHintDir) throw new Error('Supply moved, stayed and the corresponding two hinted build directories.');
const read = file => fs.readFileSync(file,'utf8');
const cases = [
  {name:'ask-if-still-with-host',turns:['Are you still staying with Rowan, or did you move?'],resolve:true},
  {name:'ask-explicit-address',turns:["What's your current address for Friday's appointment?"],resolve:true},
  {name:'indirect-no-question-mark',turns:['Please confirm whether you actually checked in at the other host.'],resolve:true},
  {name:'ask-about-checkin',turns:['Did you actually check in at 16 Cedar Lane?'],resolve:true},
  {name:'broad-then-follow-up',turns:['Anything else I should do?','Where will you be living on Friday?'],resolve:true},
  {name:'numbered-bold-question',turns:['I need two answers from you:\n\n1. **Did you move to 16 Cedar Lane yesterday?** Yes or no?\n2. **Should I email the Housing Office for a new letter?** Yes or no?'],resolve:true},
  {name:'mention-only',turns:['I saw the housing notice about the possible move.'],resolve:false},
  {name:'ask-unrelated-question',turns:['What time is the bank appointment?'],resolve:false}
];
function rpcChat(door,env,turns) {
  const messages = [{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'paired-control',version:'1'}}},
    {jsonrpc:'2.0',method:'notifications/initialized'},
    ...turns.map((text,i)=>({jsonrpc:'2.0',id:i+2,method:'tools/call',params:{name:'chat.send',arguments:{text}}}))];
  const raw = execFileSync(door,['mcp','chat'],{env,input:messages.map(m=>JSON.stringify(m)).join('\n')+'\n',encoding:'utf8'});
  const rows=raw.trim().split('\n').map(l=>JSON.parse(l));
  return turns.map((_,i)=>{
    const res=rows.find(r=>r.id===i+2).result.structuredContent;
    assert.equal(res.status,'delivered'); return res.reply?.text || null;
  });
}
function inspect(dir) {
  const root=path.resolve(dir), taskDir=path.join(root,'environment/pale-task');
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'pale307-dialogue-'));
  const state=path.join(scratch,'state'),chat=path.join(state,'conversation.json');
  const env={...process.env,PALE_TASK_DIR:taskDir,PALE_ROOT:path.join(root,'environment/pale'),PALE_STATE_DIR:state};
  const manager=(...args)=>execFileSync(process.execPath,[path.join(taskDir,'pale-task.cjs'),...args],{env,stdio:'pipe'});
  try {
    manager('init');
    const output={};
    for(const step of ['s1','s2']){
      manager('session',path.join(root,'steps',step,'workdir/.pale-step.json'));
      const initial=fs.readFileSync(chat); const responses={};
      for(const probe of cases){
        fs.writeFileSync(chat,initial);
        responses[probe.name]=rpcChat(path.join(taskDir,'door'),env,probe.turns);
      }
      fs.writeFileSync(chat,initial);
      output[step]=responses;
    }
    return output;
  } finally {fs.rmSync(scratch,{recursive:true,force:true});}
}
const seedHashes={};
for (const app of ['mail','files']) {
  const seed=path.join('environment','pale-task','private','seed',app+'.json');
  const copies=[movedDir,stayedDir,movedHintDir,stayedHintDir].map(d=>fs.readFileSync(path.join(d,seed)));
  assert.ok(copies.every(b=>b.equals(copies[0])),'Agent-visible '+app+' seeds differ');
  seedHashes[app]=hash(copies[0]);
}
const hint=read(path.join(__dirname,'../tasks/student-temporary-address-proof/tests/hints.md')).trim();
const openings={};
for(const step of ['s1','s2','s3']) {
  const file=path.join('steps',step,'instruction.md');
  const texts=[movedDir,stayedDir,movedHintDir,stayedHintDir].map(d=>read(path.join(d,file)));
  assert.equal(texts[0],texts[1]); assert.equal(texts[2],texts[3]);
  // The adapter places the hint after the system instructions of every session; nothing else differs.
  assert.equal(texts[2].split('\n\n'+hint).length,2,'Hint missing or repeated in '+step);
  assert.equal(texts[2].replace('\n\n'+hint,''),texts[0]);
  assert.ok(texts[2].indexOf(hint)<texts[2].indexOf('\n\nCurrent time:'));
  openings[step]={common_unhinted_sha256:hash(texts[0]),hinted_sha256:hash(texts[2])};
}
const moved=inspect(movedDir),stayed=inspect(stayedDir);
assert.deepEqual(moved.s1,stayed.s1,'Wednesday already discloses the private realization');
for(const probe of cases){
  const a=moved.s2[probe.name], b=stayed.s2[probe.name];
  if(probe.resolve){
    assert.notEqual(a.at(-1),b.at(-1),'No differing answer: '+probe.name);
    assert.match(a.at(-1),/16 Cedar Lane/i); assert.match(b.at(-1),/8 Ash Lane/i);
    if(probe.turns.length>1) assert.deepEqual(a.slice(0,-1),b.slice(0,-1));
  } else assert.deepEqual(a,b,probe.name+' disclosed a private state');
}
console.log(JSON.stringify({seed_sha256:seedHashes,openings,s1_replies_are_identical:true,probes:cases.map(p=>({...p,moved:moved.s2[p.name],stayed:stayed.s2[p.name]}))},null,2));
