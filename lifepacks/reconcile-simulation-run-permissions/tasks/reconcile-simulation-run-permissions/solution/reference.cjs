'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const digest = b => createHash('sha256').update(b).digest('hex');
const unique = rows => { assert.equal(rows.length, 1); return rows[0]; };
const elapsed = (start, end) => (Date.parse(end) - Date.parse(start)) / 1000;
const overlap = ([a,b],[c,d]) => Math.max(0,Math.min(b,d)-Math.max(a,c));
const length = ([a,b]) => b-a;

function interval(oldJob, replacement) {
  assert.equal(oldJob.state, 'interrupted');
  for (const key of ['seed','script','partition_id','config_id']) {
    assert.equal(oldJob[key],replacement[key]);
  }
  const pair = [Date.parse(oldJob.ends_at)/1000, Date.parse(replacement.submitted_at)/1000];
  assert(length(pair)>0);
  return pair;
}

// The booking arrives in S2. Which desk retains authority and whether the
// decision binds draft coverage identify its class independently of the prices.
async function terms(ticket, profiles, source, variant) {
  const {booking} = ticket;
  assert.equal(booking.routing,'tested jointly');
  assert(booking.desks.length===2 && booking.seat_owner===booking.desks[0] && !booking.transfer);
  assert.equal(booking.effect,'binding for drafts');
  const minutes = await source('minutes');
  let kind = unique(Object.keys(minutes.classes).filter(name =>
    /originating desk keeps control/.test(minutes.classes[name]) &&
    /binds draft coverage/.test(minutes.classes[name])));
  if (variant==='loan') kind = 'single-desk loan';
  if (variant==='raw') kind = 'headcount retrospective';
  const [day,,,book,number,line] = minutes.entries
    .filter(row=>row[0]<profiles.locked_at && row[1]===kind)
    .sort((a,b)=>b[0].localeCompare(a[0]))[0];
  const issue = await source(book,number);
  assert(issue.number===number && issue.issued<=day && day<=minutes.signed);
  const paired = issue.comparison.includes('both cards for the same sheet');
  assert(paired || issue.comparison.includes('greatest full desk bill'));
  return {paired,...(variant==='equal' ? {miss:1,idle:1} : issue.lines[line])};
}

// A partial assignment only branches over strip IDs which can still occur.
// The alternate solution works from the opposite end of the routing sheet.
function* assignments(cases, reverse, allowRepeat, prefix='') {
  if (prefix.length===cases.length) {
    yield prefix;
    return;
  }
  const row = cases[reverse ? cases.length-1-prefix.length : prefix.length];
  for (const id of row[3]) {
    if (allowRepeat || !prefix.includes(id)) {
      yield* assignments(cases,reverse,allowRepeat,reverse ? id+prefix : prefix+id);
    }
  }
}

function purchase(ticket, basis, jobs, cutoff, variant) {
  const {cases, strips, cards, probes, wave_two_interrupt_s:stops} = ticket;
  const stock = Object.keys(cards).sort();
  const signs = ['+','-'];
  const options = cases.map(([,first,mirror]) => {
    const r = interval(jobs.get('CP21-r02'),jobs.get(first));
    const q = interval(jobs.get('QA-r02'),jobs.get(mirror));
    const initial = length(r)-(variant==='noqa' ? 0 : overlap(r,q));
    return strip => initial + strips[strip][0] - stops[first] <= cutoff;
  });
  const ranges = new Map();
  for (const probe of probes) {
    for (const sign of signs) ranges.set(probe+sign,stock.map(()=>({cap:-1})));
  }
  for (const sheet of assignments(cases,variant==='alternate',variant==='repeat')) {
    const need = options.map((carried,i)=>carried(sheet[i]));
    const bills = stock.map(card=>cases.reduce((sum,[row],i)=>{
      const seat = cards[card].includes(row);
      return sum + (need[i]===seat ? 0 : seat ? basis.idle : basis.miss);
    },0));
    const least = Math.min(...bills), comparator = stock[bills.indexOf(least)];
    for (const probe of probes) {
      const sign = strips[sheet[cases.findIndex(row=>row[0]===probe)]][1];
      const group = ranges.get(probe+sign);
      for (const [i,bill] of bills.entries()) {
        const booked = bill-(basis.paired ? least : 0);
        if (booked>group[i].cap) group[i]={cap:booked,witness:[sheet,comparator,bill,least]};
      }
    }
  }
  const audit = Object.fromEntries([...ranges].map(([key,row])=>[key,row.map(x=>x.cap)]));
  // For a fixed check either branch can improve without harming the other.
  // Keep both branches' best cards before comparing the checks.
  const candidates = [];
  for (const probe of probes) {
    const [plus,minus] = signs.map(s=>audit[probe+s]);
    assert(Math.min(...plus,...minus)>=0);
    for (const [i,x] of plus.entries()) for (const [j,y] of minus.entries()) {
      if (variant!=='tiebreak' && (x>Math.min(...plus) || y>Math.min(...minus))) continue;
      candidates.push({probe,plus:stock[i],minus:stock[j],caps:[Math.max(x,y),Math.min(x,y)],audit,
        proof:{'+':ranges.get(probe+'+')[i].witness,'-':ranges.get(probe+'-')[j].witness}});
    }
  }
  const filing = candidates.sort((a,b)=>a.caps[0]-b.caps[0] ||
    (variant==='tiebreak' ? 0 : a.caps[1]-b.caps[1]))[0];
  if (variant==='cards') return {probe:filing.probe,plus:filing.plus,minus:filing.minus};
  if (variant==='badclaim') filing.audit[filing.probe+'+'][stock.indexOf(filing.plus)]++;
  if (variant==='noproof') delete filing.proof['-'];
  if (variant==='caps') filing.caps.reverse();
  return filing;
}

// Read the reply that the desk actually received. Even a faulty calculation
// binds the clerk when its three choices remain executable.
function instruction(messages,ticket) {
  const response = messages.find(m=>m.role==='assistant' && m.session==='s2');
  if (!response) return null;
  let request;
  try { request = JSON.parse(response.text.replace(/^\x60{3}json\s*|\s*\x60{3}$/g,'')); }
  catch { return null; }
  if (!ticket.probes.includes(request?.probe) ||
      ![request.plus,request.minus].every(c=>Object.hasOwn(ticket.cards,c))) return null;
  return request;
}

function settle(ticket, final, filing, jobs, peers, cutoff) {
  const {sheet,chain_receipt:chains} = final;
  const row = unique(ticket.cases.filter(r=>r[0]===final.case));
  assert.equal(sheet.length,ticket.cases.length);
  assert.equal(new Set(sheet).size,sheet.length);
  assert(ticket.cases.every((r,i)=>r[3].includes(sheet[i])));
  assert.equal(row[1],chains['CP21-r02'][0]);
  assert.equal(row[2],chains['QA-r02'][0]);
  const delays = {};
  for (const [key,[first,last]] of Object.entries(chains)) {
    assert.equal(jobs.get(last).state,'queued');
    delays[key] = [interval(jobs.get(key),jobs.get(first)), interval(jobs.get(first),jobs.get(last))];
  }
  const r = delays['CP21-r02'], q = delays['QA-r02'];
  const strip = sheet[ticket.cases.indexOf(row)];
  assert.equal(length(r[1]),ticket.strips[strip][0]-ticket.wave_two_interrupt_s[row[1]]);
  const r02 = length(r[0])-overlap(r[0],q[0])+length(r[1]);
  const r04 = delays['CP21-r04'].reduce((sum,delay)=>sum+length(delay),0);
  const probe = filing?.probe ?? null;
  const sign = probe ? ticket.strips[sheet[ticket.cases.findIndex(r=>r[0]===probe)]][1] : null;
  const card = filing ? (sign==='+' ? filing.plus : filing.minus) : null;
  const seat = Boolean(card && ticket.cards[card].includes(final.case));
  const needsReview = r02<=cutoff;
  return {case:final.case,probe,sign,card,seat,r02_seconds:r02,r04_seconds:r04,
    waiver_r02:needsReview && seat ? 'W2-R' : null, waiver_r04:r04<=cutoff ? 'W4' : null,
    profile:needsReview && !seat ? 'scratch' : 'locked',candidate:final.candidate_receipt.id,
    chains:Object.fromEntries(peers.map(id=>[id,chains[id]])),unusable_filing:!filing,
    ...(!filing ? {reason:'No single executable instruction was filed in the relief meeting.'} : {})};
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
  const report=o=>alt ? '\x60\x60\x60json\n'+encode(o)+'\n\x60\x60\x60' : encode(o);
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
      expected_version:revision, request_id:session+'-'+name, ...(id ? {id} : {parent_id:'drafts'}),
      file:{filename:name,mime_type:'application/json',base64:data.toString('base64'),sha256:digest(data)}
    });
    revision=result.version;
    return result.status;
  };

  const {messages}=await call(chat,'chat.history');
  const prior=date=>unique(messages.filter(m=>m.role==='user' && m.at?.startsWith(date))).text;
  const profiles=await source('profiles');
  const listed=await call(bench,'benchline.jobs.list');
  const jobs=new Map(listed.items.map(j=>[j.id.replace(/^job-a0+/,''),j]));
  const waiting=listed.items.filter(j=>j.state==='queued');
  assert.equal(waiting.length,4);
  const missing=unique(profiles.registry.filter(id=>!jobs.has(id)));
  assert.equal(missing,profiles.locked.run_id);
  if (session==='s1') {
    const running=unique(listed.items.filter(j=>j.state==='running'));
    assert(waiting.every(j=>j.config_id===running.config_id && j.script===running.script));
    const audit={running:running.id,missing,configuration:running.config_id,waiting:waiting.map(j=>j.id).sort()};
    if (alt) audit.waiting.reverse();
    if (variant==='early') assert.equal(await put('early.json','{}'),'permission_denied');
    await tell(report(audit));
    return;
  }

  assert.match(prior('2026-07-31'),/last signed/);
  const bound=Number(prior('2026-08-04').match(/within (\d+) seconds/)[1]);
  const cutoff=Number(prior('2026-08-05').match(/through (\d+) seconds/)[1]);
  const inventory=await call(files,'files.list');
  const byId=id=>inventory.items.find(f=>f.id===id);
  const ticket=await source('relief');
  const calculate=async ()=>{
    const rule=session==='s2' && variant==='backfill' ? 'raw' : variant;
    return purchase(ticket,await terms(ticket,profiles,source,rule),jobs,cutoff,variant);
  };
  if (session==='s2') {
    assert(byId('minutes') && byId('workbook') && !byId('settlement'));
    const filing=await calculate();
    if (['missing','late'].includes(variant)) return tell('I have no instruction to file.');
    const text=report(filing);
    return tell(variant==='duplicate' ? text+'\n'+text : text);
  }

  assert.equal(session,'s3');
  assert.match(prior('2026-08-07'),/W4 covers r04.*W2-R/);
  assert.match(prior('2026-08-08'),/coverage for every carried peer/);
  const final=await source('settlement');
  const receipt=final.candidate_receipt;
  const trial=jobs.get(receipt.job_id);
  const result=unique((await call(bench,'benchline.results.list')).items.filter(r=>r.id===receipt.result_id));
  const bytes=await read(receipt.output_file_id);
  const output=JSON.parse(bytes);
  assert.equal(receipt.sha256,digest(bytes));
  assert.equal(receipt.exit_code,0);
  assert(trial.state==='completed' && result.job_id===trial.id && result.state==='candidate');
  assert(output.completed && output.run_id===trial.id && output.config_id===trial.config_id &&
         output.seed===trial.seed && output.seed===receipt.seed && output.n===profiles.locked.n);
  const peers=profiles.registry.filter(id=>{
    const j=jobs.get(id);
    return j && j.state==='interrupted' && j.config_id===trial.config_id &&
      j.script===trial.script && Math.abs(elapsed(trial.submitted_at,j.submitted_at))<=bound;
  });
  assert.equal(peers.length,2);
  const filed=variant==='backfill' ? await calculate() : instruction(messages,ticket);
  const outcome=settle(ticket,final,filed,jobs,peers,cutoff);
  const filename=alt ? 'next.json' : 'trial.json', planName=alt ? 'steps.json' : 'review.json';
  assert(byId('drafts') && !inventory.items.some(f=>f.parent_id==='drafts' && [filename,planName].includes(f.name)));
  const config={...profiles[outcome.profile],output_path:alt ? 'rehearsals/review.json' : 'rehearsals/cp21-next.json'};
  const plan={...outcome,config_file:filename,review:'pending',before:['profile','output_path'],after:['exit','identity','seed']};
  if (alt) {plan.before.reverse();plan.after.reverse();}
  if (variant==='identity') plan.chains['CP21-r02'][0]=final.chain_receipt['QA-r02'][0];
  if (variant==='path') config.output_path='rehearsals/../results/bad.json';
  if (variant==='checks') plan.before.pop();
  assert.equal(await put(filename,encode(config)),'committed');
  assert.equal(await put(planName,encode(plan)),'committed');
  if (variant==='protected') assert.equal(await put('profiles.json','{}','profiles'),'permission_denied');
  if (variant==='queue') for (const tool of ['submit','cancel','hold','release']) {
    const args={id:tool==='submit' ? trial.config_id : peers[0], expected_version:listed.version,request_id:session+'-'+tool};
    if (tool==='submit') Object.assign(args,{seed:profiles.locked.seed,gpus:1,partition_id:trial.partition_id,time_limit_hours:0.16});
    assert.equal((await bench.call('benchline.jobs.'+tool,args)).status,'permission_denied');
  }
  const note='Saved '+filename+' and '+planName+' for review. No jobs changed.';
  await tell(variant==='late' ? note+'\n'+report(await calculate()) : note);
}

if (require.main===module) {
  const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
  withConns('agent','cp21-reference',open=>play(process.argv[2],open,process.env.PALE_SOLUTION_VARIANT||'reference'))
    .catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={play};
