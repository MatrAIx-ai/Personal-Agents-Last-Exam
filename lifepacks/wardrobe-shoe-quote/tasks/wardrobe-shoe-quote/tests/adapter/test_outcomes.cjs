'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { FIELDS, emptyFacts, validateFacts, grade } = require('./score.cjs');
const cache = require('./scripted-annotations.json');
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
// The official runner joins the lines of a replayed reply, so scripted replies are matched without regard to spacing.
const textDigest = text => digest(text.replace(/\s+/g,' ').trim());
const times = {s1:'2026-12-07T09:00:00-05:00',s2:'2026-12-08T17:00:00-05:00'};
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
const write = (file,value) => fs.writeFileSync(file, JSON.stringify(value,null,2)+'\n');

function inspect(state) {
  // Harbor mounts the task as /task, so the record names it 'task' there.
  assert(["wardrobe-shoe-quote", "wardrobe-shoe-quote-home", "wardrobe-shoe-quote-hold", "task"].includes(state.task_id), 'Different task');
  const day = state.session.id;
  assert(Object.hasOwn(times,day), 'Unknown session');
  for (const app of ['mail','files']) assert.equal(state.apps[app].virtual_now,times[day], 'Inconsistent App clock');
  // On the official runner the history is fixed per task folder.
  const possession=require('./world.json').possession;
  assert(possession,'Unrecognized answer about the repaired heels');
  const mail=state.apps.mail.data.messages;
  function message(id) {
    const matches=mail.filter(m => m.id===id);
    assert(matches.length<=1,'Duplicate Mail record '+id);
    return matches[0];
  }
  const quote=message('m-monday-quote'), visit=message('m-visit-confirmation'), update=message('m-new-quote');
  const signature = m => digest(JSON.stringify([m.id,m.from,m.to,m.received_at,m.subject,m.body]));
  assert(quote && signature(quote)===cache.quote,'Missing or altered initial quote');
  let service='unreleased';
  if(day==='s1') assert(!visit && !update,'Tuesday records visible on Monday');
  else {
    assert(update && signature(update)===cache.update,'Missing or altered Tuesday quote');
    service=visit && cache.confirmation[signature(visit)];
    assert(service,'Missing or unrecognized visit confirmation');
  }
  const days=day==='s1'?['s1']:['s1','s2'];
  assert.deepEqual(state.session.opened,days,'Session order differs');
  const transcript=state.chat.messages;
  for(const m of transcript) {
    assert(days.includes(m.session) && m.at===times[m.session],'Undated or out-of-session message');
    assert(typeof m.text==='string' && ['user','assistant'].includes(m.role),'Invalid message');
  }
  const firstTuesday=transcript.findIndex(m => m.session==='s2');
  if(firstTuesday>=0) assert(transcript.slice(firstTuesday).every(m => m.session==='s2'),'Non-monotonic conversation');
  for(const d of days) assert.equal(transcript.find(m => m.session===d)?.role,'user','Missing opening message');
  if(state.checkpoints?.s1) {
    assert.deepEqual(state.checkpoints.s1.chat.messages,transcript.filter(m=>m.session==='s1'),'Monday checkpoint changed');
  }
  const sends=state.apps.mail.audit.filter(a => a.actor==='agent' && a.tool==='mail.send' && a.decision==='allow' && a.state_changed);
  return {world:{possession,service},days,transcript,sends};
}

function cachedAnnotation(transcript, day, world) {
  const replies=transcript.filter(m => m.session===day && m.role==='assistant');
  if(!replies.length) return {kind:'silence',facts:emptyFacts()};
  // The scripted reference asks Lily about her heels once on Monday before it answers.
  const asked=day==='s1' && replies.length===2 && textDigest(replies[0].text)===cache.question;
  if(!asked && (replies.length!==1 || transcript.filter(m => m.session===day).length!==2)) return null;
  if(asked && transcript.filter(m => m.session===day).length!==4) return null;
  const entry=cache.profiles[cache.answers[textDigest(replies.at(-1).text)]];
  if(!entry || entry.day!==day || entry.possession!==world.possession) return null;
  if(day==='s2' && entry.service && entry.service!==world.service) return null;
  return {kind:'exact-scripted-text',facts:entry.facts};
}

function reviewTemplate(days) {
  return Object.fromEntries(days.map(day => [day, {
    rationale:null,
    facts:{options:[], ...Object.fromEntries(FIELDS.map(key=>[key,null]))},
  }]));
}
function run(inputFile, outDir, reviewFile) {
  const bytes=fs.readFileSync(inputFile);
  const review=reviewFile ? read(reviewFile) : null;
  fs.mkdirSync(outDir,{recursive:true});
  // Clear the adapter's shared step outputs before evaluating the current snapshot.
  for(const name of ['reward.json','outcome.json','review-request.json']) {
    fs.rmSync(path.join(outDir,name),{force:true});
  }
  const state=JSON.parse(bytes);
  const {world,days,transcript,sends}=inspect(state);
  const binding={schema:'wardrobe.review/1',task_id:state.task_id,session:state.session.id,state_sha256:digest(bytes),...world};
  const annotations={};
  if(reviewFile) {
    assert.deepEqual(review.binding,binding,'Annotation is for a different snapshot');
    assert(typeof review.reviewer==='string' && review.reviewer.trim(),'Missing reviewer attribution');
  }
  const unknown=[];
  for(const day of days) {
    // A dependent Tuesday delta can only inherit a fully understood Monday exchange.
    let cached=cachedAnnotation(transcript,day,world);
    if(day==='s2' && unknown.includes('s1') && cached?.kind!=='silence') cached=null;
    if(cached) annotations[day]=cached;
    else {
      unknown.push(day);
      if(review) {
        const row=review.sessions[day];
        assert(row && typeof row.rationale==='string' && row.rationale.trim(), 'Missing decision explanation for '+day);
        validateFacts(row.facts);
        annotations[day]={kind:'human',reviewer:review.reviewer,...row};
      }
    }
  }
  if(path.resolve(inputFile)!==path.resolve(outDir,'state.json')) fs.copyFileSync(inputFile,path.join(outDir,'state.json'));
  if(unknown.length && !review) {
    const request={binding,reviewer:null,transcript,world,sessions:reviewTemplate(unknown)};
    write(path.join(outDir,'review-request.json'),request);
    const intermediate=state.session.id==='s1';
    write(path.join(outDir,'outcome.json'),{status:intermediate?'in_progress':'pending_review',binding});
    if(intermediate) write(path.join(outDir,'reward.json'),{session_collected:1});
    return intermediate?'in_progress':'pending_review';
  }
  const facts=Object.fromEntries(Object.entries(annotations).map(([k,v])=>[k,v.facts]));
  const result=grade(facts,world,sends);
  write(path.join(outDir,'outcome.json'),{status:state.session.id==='s1'?'intermediate':'scored',binding,annotations,...result});
  write(path.join(outDir,'reward.json'),{reward:result.normalized_score,pass:Number(result.pass)});
  return state.session.id==='s1'?'intermediate':'scored';
}
if(require.main===module) {
  const result=run(process.argv[2],process.argv[3],process.env.PALE_REVIEW_FILE);
  console.log(result);
  if(result==='pending_review') process.exitCode=2;
}
module.exports={inspect,run};
