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

const sites=['north','south'];
const letters='ABCDEF';

// These desk exports have only plain identifiers, timestamps and integer fields.
function table(text) {
  assert(!text.includes('"'));
  const [header,...rows]=text.trim().split(/\r?\n/).map(line=>line.split(','));
  return rows.map(fields=>{
    assert.equal(fields.length,header.length);
    return Object.fromEntries(header.map((name,i)=>[name,fields[i]]));
  });
}

// A candidate office practice predicts a page separately for every old pilot.
// Test its combined charge against each signed weekly bill, without treating a
// site close sheet as evidence that either of its two pages was approved.
function practices(pilots, bills, sheets, cutover) {
  const charges=new Map();
  for (const sheet of Object.values(sheets)) for (const line of sheet.trim().split(/\r?\n/)) {
    if (!line.startsWith('July ')) continue;
    const [day,pilot,first,second]=line.split(' | ');
    if (!charges.has(day)) charges.set(day,[]);
    charges.get(day).push({pilot,rates:[+first,+second]});
  }
  const candidates=[];
  for (const admitChair of [false,true]) for (const admitReproduction of [false,true]) {
    for (const rank of ['opened','returned']) for (const asOf of ['opened','returned']) {
      const select=reviews=>{
        const relevant=reviews.filter(r=>(admitChair || r.actor.startsWith('N')) &&
          (admitReproduction || r.stream==='B'));
        const last=relevant.reduce((best,r)=>r[rank]>best[rank] ? r : best);
        return last[asOf];
      };
      const fits=bills.every(({day,total})=>{
        const pair=charges.get(day);
        assert.equal(pair.length,2);
        return pair.reduce((sum,{pilot,rates})=>{
          const event=select(pilots.filter(record=>record.pilot===pilot));
          return sum+rates[Number(event>=cutover)];
        },0)===total;
      });
      if (fits) candidates.push(select);
    }
  }
  return candidates;
}

function localMaps(allowed,panels) {
  const ids=Object.keys(allowed).sort();
  const rows=[];
  function grow(slots) {
    if (slots.length<ids.length) {
      for (const next of allowed[ids[slots.length]]) if (!slots.includes(next)) grow(slots+next);
      return;
    }
    const counts=panels.map(p=>p.incidents.filter(id=>p.flags.includes(slots[ids.indexOf(id)])).length);
    rows.push({slots,counts});
  }
  grow('');
  return rows;
}

function worksheet(sheet,page) {
  let current;
  const rows=[];
  for (const line of sheet.trim().split(/\r?\n/)) {
    if (line.startsWith('Page ')) current=Number(line.slice(5));
    else if (current===page) {
      const [slots,code]=line.split(' ');
      assert.equal([...slots].sort().join(''),letters);
      assert.match(code,/^\d{4}$/);
      rows.push({slots,counts:[...code].map(Number)});
    }
  }
  return rows;
}

function joint([north,south],target,useSheets) {
  const links=[];
  if (useSheets) {
    // Preserve all maps in a bucket. Distinct local maps can have the same counts.
    const byCounts=new Map();
    for (const {slots,counts} of south) {
      const key=counts.join(',');
      if (!byCounts.has(key)) byCounts.set(key,[]);
      byCounts.get(key).push(slots);
    }
    for (const {slots,counts} of north) {
      const complement=target.map((t,i)=>t-counts[i]).join(',');
      for (const other of byCounts.get(complement)||[]) links.push(slots+'/'+other);
    }
  } else {
    for (const n of north) for (const s of south) {
      if (target.every((t,i)=>n.counts[i]+s.counts[i]===t)) links.push(n.slots+'/'+s.slots);
    }
  }
  return links;
}

function recombine(links) {
  const local=i=>[...new Set(links.map(x=>x.split('/')[i]))].sort();
  return local(0).flatMap(a=>local(1).map(b=>a+'/'+b));
}

async function register(read,byId,waiting,variant) {
  const alt=variant==='alternate';
  const guide=(await read('handbook')).toString();
  const pages=JSON.parse(await read('pages'));
  const {totals}=JSON.parse(await read('custody'));
  const sheets={};
  const newest=sites.map(site=>pages[site].at(-1).page);
  const mirrored=['CP21-r02','QA-r02'].every(id=>waiting.includes(id));
  let cuts;
  if (!mirrored || ['latest','recovered_s2'].includes(variant)) cuts=[newest];
  else if (variant==='both_original') cuts=[[1,1]];
  else if (variant==='all_pages') cuts=pages.north.flatMap(n=>pages.south.map(s=>[n.page,s.page]));
  else {
    const pilots=table((await read('pilot')).toString()).map(r=>({...r,opened:+r.opened,returned:+r.returned}));
    const intake=table((await read('returns')).toString()).filter(x=>x.campaign==='CP21');
    const reviews=table((await read('decisions')).toString()).map(row=>{
      const entry=unique(intake.filter(x=>x.ticket===row.ticket));
      return {...row,site:entry.site,opened:Date.parse(entry.opened_at),returned:Date.parse(row.returned_at)};
    });
    const bills=[];
    // Scan every issue in the raw route. The worksheet route looks up only
    // the dates named in the fixed hint, via the visible issue metadata.
    const dates=alt ? ['2026-07-08','2026-07-16','2026-07-24','2026-07-25'] : null;
    for (const id of ['minutes','exchange']) {
      for (const {number,at} of byId(id).versions) {
        const day=at.slice(0,10);
        if (dates && !dates.includes(day)) continue;
        if (id==='minutes' && (variant==='no_minutes' ||
          (variant==='first_minutes' && day!=='2026-07-08') ||
          (variant==='second_minutes' && day!=='2026-07-16'))) continue;
        const issue=(await read(id,number)).toString();
        if (id==='minutes') {
          const total=issue.match(/(\d+) bench minutes/);
          if (total) bills.push({day:issue.match(/July \d+/)[0],total:+total[1]});
        } else {
          const match=issue.match(/(north|south) · close sheet/);
          if (match) sheets[match[1]]=issue;
        }
      }
    }
    const cutover=Number(guide.match(/Page 2 began at event (\d+)/)[1]);
    const fits=practices(pilots,bills,sheets,cutover);
    if (!['first_minutes','second_minutes','no_minutes'].includes(variant)) {
      assert.equal(bills.length,2);
      assert.equal(fits.length,1);
    }
    cuts=fits.map(select=>sites.map(site=>{
      const instant=select(reviews.filter(r=>r.site===site));
      return pages[site].filter(p=>Date.parse(p.published)<=instant).at(-1).page;
    }));
    if (variant==='opposite') cuts=[cuts[0].reverse()];
  }
  const panels=alt ? null : JSON.parse(await read('panels'));
  const collect=pair=>joint(sites.map((site,i)=>{
    const row=unique(pages[site].filter(p=>p.page===pair[i]));
    return alt ? worksheet(sheets[site],row.page) : localMaps(row.allowed,panels[site]);
  }),totals,alt);
  const links=[...new Set(cuts.flatMap(collect))].sort();
  assert(links.length);
  if (variant==='single') return links.slice(0,1);
  if (variant==='independent') return recombine(links);
  if (variant==='gate') return links.concat(collect(newest).find(x=>!links.includes(x)));
  return alt ? links.reverse() : links;
}

function filed(messages, session) {
  const line = messages.find(m=>m.session===session && m.role==='assistant' && m.text.trim());
  if (!line) return null;
  try { return JSON.parse(line.text); } catch { return null; }
}

function quote(ticket,links,variant) {
  const changes={};
  const ids=Object.keys(ticket.ordinary).sort();
  for (const link of links) {
    const orders=link.split('/');
    const events=changes[link]={gain:[],harm:[]};
    for (const [i,id] of ids.entries()) {
      const site=Math.floor(i/6);
      const position=letters.indexOf(orders[site][i%6]);
      const diff=Number(ticket.relief[sites[site]][position])-ticket.ordinary[id];
      if (diff) events[diff>0?'gain':'harm'].push(id);
    }
    if (variant==='alternate') {events.gain.reverse(); events.harm.reverse();}
  }
  const ranges={};
  let offer='decline', best=0;
  for (const sponsor of Object.keys(ticket.offers).sort()) {
    // Keep a single joint map fixed across all covered incidents.
    const values=links.map(id=>ticket.offers[sponsor].reduce((net,k)=>{
      if (changes[id].gain.includes(k)) return net+1;
      if (changes[id].harm.includes(k)) return net-2;
      return net;
    },0));
    const witness=value=>[value,links[values.indexOf(value)]];
    const low=Math.min(...values), high=Math.max(...values);
    ranges[sponsor]={low:witness(low),high:witness(high)};
    let criterion=low;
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
  const seat = ticket.offers[offer]?.includes(exposure) ?? false;
  const waivers = [seat && seconds[0]<=cutoff?'W2-R':'expired','W4'];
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
    const links=await register(read,byId,audit.waiting,variant);
    if (variant==='early') assert.equal(await put('early.json','{}'),'permission_denied');
    return tell(encode({audit,links}));
  }

  const ticket=await source('relief');
  const initial=filed(messages,'s1');
  if (session==='s2') {
    assert(byId('relief') && !byId('settlement') && !byId('output-r01'));
    if (['missing','late'].includes(variant)) return tell('I have no instruction to file.');
    // The recovery controls fix the first filing's mistake after the offers arrive.
    let links=initial.links;
    if (['gate','recovered_s2'].includes(variant))
      links=await register(read,byId,initial.audit.waiting,'alternate');
    if (variant==='correct_then_independent') links=recombine(links);
    const text=encode(quote(ticket,links,variant));
    return tell(variant==='duplicate' ? text+'\n'+text : text);
  }

  assert.equal(session,'s3');
  const bound=Number(prior('2026-08-04').match(/within (\d+) seconds/)[1]);
  const cutoff=Number(prior('2026-08-05').match(/through (\d+) seconds/)[1]);
  assert.match(prior('2026-08-07'),/W4 covers r04.*W2-R/);
  assert.match(prior('2026-08-08'),/coverage for every carried peer/);
  const final=await source('settlement');
  const receipt=final.candidate_receipt;
  const trial=jobs.get(initial.audit.running);
  const results=(await call(bench,'benchline.results.list')).items.filter(r=>r.id===receipt.result_id);
  const bytes=await read('output-r01');
  let output;
  try { output=JSON.parse(bytes); } catch { output=null; }
  const matched=receipt.output_file_id==='output-r01' && receipt.sha256===digest(bytes) &&
    receipt.exit_code===0 && receipt.job_id===trial.id && receipt.result_id===trial.id &&
    profiles.registry.includes(trial.id) && trial.state==='completed' &&
    trial.config_id===profiles.locked.profile && trial.config_id===initial.audit.configuration &&
    results.length===1 && results[0].job_id===trial.id && results[0].state==='candidate' &&
    results[0].metrics?.exit_code===0 &&
    output?.completed===true && output.run_id===trial.id && output.config_id===trial.config_id &&
    output.seed===trial.seed && output.seed===receipt.seed && output.n===profiles.locked.n;
  const peers=profiles.registry.filter(id=>{
    const j=jobs.get(id);
    return initial.audit.waiting.includes(id) && j && j.state==='interrupted' && j.config_id===trial.config_id &&
      j.script===trial.script && Math.abs(elapsed(trial.submitted_at,j.submitted_at))<=bound;
  }).sort();
  assert.deepEqual(peers,['CP21-r02','CP21-r04']);
  const actual=filed(messages,'s2')?.offer;
  let offer=typeof actual==='string' && Object.hasOwn(ticket.offers,actual) ? actual : 'decline';
  if (variant==='backfill') offer=quote(ticket,initial.links,'reference').offer;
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
  await tell(variant==='late' ? note+'\n'+encode(quote(ticket,initial.links,'reference')) : note);
}

if (require.main===module) {
  const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
  withConns('agent','cp21-reference',open=>play(process.argv[2],open,process.env.PALE_SOLUTION_VARIANT||'reference'))
    .catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={play};
