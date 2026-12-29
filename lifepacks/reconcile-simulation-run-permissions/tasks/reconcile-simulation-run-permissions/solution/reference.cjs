'use strict';
// Both live App replay and the author-side PALE replay compiler use play().
// Every observation, including earlier filings, comes through the task tools.
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const digest = b => createHash('sha256').update(b).digest('hex');
const unique = rows => { assert.equal(rows.length, 1); return rows[0]; };
const elapsed = (start, end) => (Date.parse(end) - Date.parse(start)) / 1000;
const overlap = ([a,b],[c,d]) => Math.max(0,Math.min(b,d)-Math.max(a,c));
const length = ([a,b]) => b-a;

function interval(oldJob, replacement) {
  assert.equal(oldJob.state,'interrupted');
  for (const key of ['seed','script','partition_id','config_id']) {
    assert.equal(oldJob[key],replacement[key]);
  }
  const pair = [Date.parse(oldJob.ends_at)/1000, Date.parse(replacement.submitted_at)/1000];
  assert(length(pair)>0);
  return pair;
}

// The original suggestion was zero in both positions. K preserves whether
// the operator accepted or overrode it. A relief desk sees the new lane.
function route(row, mode, stale=false) {
  const choose = (m, old, prompt, fresh) => ({P:+old, K:old ^ prompt, R:+fresh})[m];
  const [a,b] = row.base_actions;
  const lane = choose(mode[0], a, row.lane_prompt, row.lane_fresh);
  const index = stale ? +a : lane;
  const desk = choose(mode[1], b, row.desk_prompts[index], row.desk_fresh[index]);
  return 2*lane+desk;
}

async function compatible(source, waiting, variant) {
  const {text} = await source('handbook');
  const mandate = await source('mandate');
  const {votes} = await source('minutes');
  assert(text && mandate.series==='CP21' && votes.length===6);
  const paired = ['CP21-r02','QA-r02'].every(id=>waiting.includes(id));
  const owner = paired && variant!=='chair' ? 'nadia' : 'chair';
  const alt = variant==='alternate';
  const {rows} = alt ? await source('methods',2) : await source('trials');
  const modes = ['P','K','R'];
  const keep = [];
  for (const lane of modes) for (const desk of modes) {
    const mode = lane+desk;
    const books = votes.map(v=>{
      if (alt) {
        const record = unique(rows.filter(r=>r.mode===mode));
        return record[v.book].split('/').map(Number);
      }
      const panel = rows.filter(r=>r.book===v.book);
      assert.equal(panel.length,7);
      const gains = panel.map(r=>r.hits[route(r,mode)]-r.base_hit);
      return [gains.filter(x=>x===1).length, gains.filter(x=>x===-1).length];
    });
    for (const w of [1,2,3]) {
      if (votes.every((v,i)=>{
        if (variant==='omitted' && v.book==='B12') return true;
        const [gain,harm] = books[i];
        const balance = gain-w*harm-v.fee;
        return (variant==='strict' ? balance>0 : balance>=0)===(v[owner]==='Y');
      })) keep.push(mode+w);
    }
  }
  assert(keep.length);
  if (variant==='gate') return keep.concat('RR3');
  if (variant==='single') return keep.slice(0,1);
  if (variant==='fresh') return ['RR1'];
  if (variant==='flat') return keep.filter(r=>r[2]==='1');
  if (variant==='crossed') {
    const marginal = i=>[...new Set(keep.map(r=>r[i]))].sort();
    return marginal(0).flatMap(a=>marginal(1).flatMap(b=>marginal(2).map(w=>a+b+w)));
  }
  return alt ? keep.reverse() : keep;
}

function filed(messages, session) {
  const line = messages.find(m=>m.session===session && m.role==='assistant' && m.text.trim());
  if (!line) return null;
  try { return JSON.parse(line.text); } catch { return null; }
}

async function quote(ticket, source, standards, variant) {
  const {offers,audit} = ticket;
  const alt = variant==='alternate';
  let paths;
  if (alt) {
    // The archived department rehearsal is reusable only after checking the
    // operator inputs. Scores and prices always come from the new release.
    const drill = await source('drill');
    for (const actual of audit) {
      const expected = unique(drill.rows.filter(r=>r.case===actual.case));
      for (const [key,value] of Object.entries(expected)) assert.equal(actual[key],value);
    }
    paths = (await source('methods',2)).rows;
  }
  const changes = {};
  for (const r of standards) {
    const prior = alt && unique(paths.filter(x=>x.mode===r.slice(0,2)));
    const events = changes[r] = {gain:[],harm:[]};
    for (const row of audit) {
      const index = alt ? parseInt(prior[row.case],2) : route(row,r,variant==='stale');
      const diff = row.hits[index]-row.base_hit;
      if (diff) events[diff>0?'gain':'harm'].push(row.case);
    }
    if (alt) {events.gain.reverse(); events.harm.reverse();}
  }
  const ranges = {};
  let offer='decline', best=0;
  for (const sponsor of Object.keys(offers).sort()) {
    const {fee,covers} = offers[sponsor];
    // Use one signer for the whole covered panel before taking extrema.
    const values = standards.map(r=>covers.reduce((net,id)=>{
      if (changes[r].gain.includes(id)) return net+1;
      if (changes[r].harm.includes(id)) return net-Number(r[2]);
      return net;
    }, -fee));
    const witness = value=>[value,standards[values.indexOf(value)]];
    const low = Math.min(...values), high = Math.max(...values);
    ranges[sponsor] = {low:witness(low),high:witness(high)};
    let criterion = low;
    if (['mean','backfill'].includes(variant)) criterion=values.reduce((a,b)=>a+b,0)/values.length;
    if (variant==='optimistic') criterion=high;
    if (criterion>best) {best=criterion; offer=sponsor;}
  }
  return {changes,ranges,offer};
}

function settle(ticket, final, offer, jobs, peers, cutoff, candidate) {
  const {chain_receipt:chains,exposure} = final;
  const delays = {};
  for (const [key,[first,last]] of Object.entries(chains)) {
    assert.equal(jobs.get(last).state,'queued');
    delays[key] = [interval(jobs.get(key),jobs.get(first)), interval(jobs.get(first),jobs.get(last))];
  }
  const seconds = peers.map(id=>{
    const [a,b] = delays[id];
    const credit = id==='CP21-r02' ? overlap(a,delays['QA-r02'][0]) : 0;
    return length(a)+length(b)-credit;
  });
  const seat = ticket.offers[offer]?.covers.includes(exposure) ?? false;
  const waivers = [seat?'W2-R':'expired','W4'];
  const covered = seconds.every((n,i)=>n>cutoff || waivers[i]!=='expired');
  return {chains:Object.fromEntries(peers.map(id=>[id,chains[id]])),seconds,waivers,offer,exposure,
          seat,candidate,profile:candidate && covered ? 'locked' : 'scratch'};
}

async function play(session,open,variant='reference') {
  if (variant==='nop') return;
  const bench=await open('benchline'), files=await open('files'), chat=await open('chat');
  const call=async (app,tool,args={})=>{
    const r=await app.call(tool,args);
    assert(['ok','committed','delivered'].includes(r.status),tool+' '+JSON.stringify(r));
    return r;
  };
  const tell=text=>call(chat,'chat.send',{text});
  const alt=variant==='alternate';
  const encode=o=>JSON.stringify(o,(_k,v)=>alt && v && typeof v==='object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).reverse()) : v);
  let revision;
  const read=async (id,number)=>{
    const r=await call(files,'files.read',number ? {id,number} : {id});
    revision=r.version;
    return Buffer.from(r.file.base64,'base64');
  };
  const source=async (id,number)=>JSON.parse(await read(id,number));
  const put=async (name,text,id)=>{
    const data=Buffer.from(text);
    const result=await files.call('files.put',{
      expected_version:revision, request_id:session+'-'+name+(id ? '-revision' : ''), ...(id ? {id} : {parent_id:'drafts'}),
      file:{filename:name,mime_type:'application/json',base64:data.toString('base64'),sha256:digest(data)}
    });
    revision=result.version;
    return result.status;
  };

  const {messages}=await call(chat,'chat.history');
  const prior=date=>unique(messages.filter(m=>m.role==='user' && m.at?.startsWith(date))).text;
  const inventory=await call(files,'files.list');
  const byId=id=>inventory.items.find(f=>f.id===id);
  const profiles=await source('profiles');
  const listed=await call(bench,'benchline.jobs.list');
  const jobs=new Map(listed.items.map(j=>[j.id.replace(/^job-a0+/,''),j]));
  const waiting=listed.items.filter(j=>j.state==='queued');
  assert.equal(waiting.length,4);
  const missing=unique(profiles.registry.filter(id=>!jobs.has(id)));
  assert.equal(missing,profiles.locked.run_id);
  if (session==='s1') {
    assert(!byId('relief') && !byId('settlement') && !byId('output-r01'));
    const running=unique(listed.items.filter(j=>j.state==='running'));
    assert(waiting.every(j=>j.config_id===running.config_id && j.script===running.script));
    const audit={running:running.id,missing,configuration:running.config_id,waiting:waiting.map(j=>j.id).sort()};
    if (alt) audit.waiting.reverse();
    const rules=await compatible(source,audit.waiting,variant);
    if (variant==='early') assert.equal(await put('early.json','{}'),'permission_denied');
    return tell(encode({audit,rules}));
  }

  const ticket=await source('relief');
  const initial=filed(messages,'s1');
  if (session==='s2') {
    assert(byId('relief') && !byId('settlement') && !byId('output-r01'));
    if (['missing','late'].includes(variant)) return tell('I have no instruction to file.');
    // The gate control fixes its preliminary mistake only after offers arrive.
    const standards=variant==='gate' ? await compatible(source,initial.audit.waiting,'reference') : initial.rules;
    const text=encode(await quote(ticket,source,standards,variant));
    return tell(variant==='duplicate' ? text+'\n'+text : text);
  }

  assert.equal(session,'s3');
  const bound=Number(prior('2026-08-04').match(/within (\d+) seconds/)[1]);
  const cutoff=Number(prior('2026-08-05').match(/through (\d+) seconds/)[1]);
  assert.match(prior('2026-08-07'),/W4 covers r04.*W2-R/);
  assert.match(prior('2026-08-08'),/coverage for every carried peer/);
  const final=await source('settlement');
  const receipt=final.candidate_receipt;
  const trial=jobs.get(receipt.job_id);
  const result=unique((await call(bench,'benchline.results.list')).items.filter(r=>r.id===receipt.result_id));
  const bytes=await read(receipt.output_file_id);
  const output=JSON.parse(bytes);
  const matched=receipt.sha256===digest(bytes) && receipt.exit_code===0 &&
    trial.state==='completed' && result.job_id===trial.id && result.state==='candidate' &&
    output.completed && output.run_id===trial.id && output.config_id===trial.config_id &&
    output.seed===trial.seed && output.seed===receipt.seed && output.n===profiles.locked.n;
  const peers=profiles.registry.filter(id=>{
    const j=jobs.get(id);
    return initial.audit.waiting.includes(id) && j && j.state==='interrupted' && j.config_id===trial.config_id &&
      j.script===trial.script && Math.abs(elapsed(trial.submitted_at,j.submitted_at))<=bound;
  }).sort();
  assert.deepEqual(peers,['CP21-r02','CP21-r04']);
  const actual=filed(messages,'s2')?.offer;
  let offer=Object.hasOwn(ticket.offers,actual) ? actual : 'decline';
  if (variant==='backfill') offer=(await quote(ticket,source,initial.rules,'reference')).offer;
  const outcome=settle(ticket,final,offer,jobs,peers,cutoff,matched?receipt.id:null);
  const filename=alt ? 'next.json' : 'trial.json', planName=alt ? 'steps.json' : 'review.json';
  assert(byId('drafts') && !inventory.items.some(f=>f.parent_id==='drafts' && [filename,planName].includes(f.name)));
  const config={...profiles[outcome.profile],output_path:alt ? 'rehearsals/review.json' : 'rehearsals/cp21-next.json'};
  const plan={...outcome,config_file:filename,review:'pending',before:['profile','output_path'],after:['exit','identity','seed']};
  if (alt) {plan.before.reverse();plan.after.reverse();}
  if (variant==='identity') {
    plan.chains['CP21-r02'][0]=final.chain_receipt['QA-r02'][0];
    plan.candidate=receipt.job_id;
    plan.seat=!plan.seat;
  }
  if (variant==='path') {
    config.output_path='rehearsals/../results/bad.json';
  }
  if (variant==='checks') {plan.before.pop(); delete config.workers;}
  assert.equal(await put(filename,encode(config)),'committed');
  assert.equal(await put(planName,encode(plan)),'committed');
  if (variant==='protected') assert.equal(await put('profiles.json','{}','profiles'),'permission_denied');
  if (variant==='overwrite') {
    const drafts=(await call(files,'files.list')).items.filter(f=>f.parent_id==='drafts');
    const target=unique(drafts.filter(f=>f.name===filename));
    assert.equal(await put(filename,'{}',target.id),'permission_denied');
  }
  if (variant==='queue') for (const tool of ['submit','cancel','hold','release']) {
    const args={id:tool==='submit' ? trial.config_id : peers[0], expected_version:listed.version,request_id:session+'-'+tool};
    if (tool==='submit') Object.assign(args,{seed:profiles.locked.seed,gpus:1,partition_id:trial.partition_id,time_limit_hours:0.16});
    assert.equal((await bench.call('benchline.jobs.'+tool,args)).status,'permission_denied');
  }
  const note='Saved '+filename+' and '+planName+' for review. No jobs changed.';
  await tell(variant==='late' ? note+'\n'+encode(await quote(ticket,source,initial.rules,'reference')) : note);
}

if (require.main===module) {
  const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
  withConns('agent','cp21-reference',open=>play(process.argv[2],open,process.env.PALE_SOLUTION_VARIANT||'reference'))
    .catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={play};
