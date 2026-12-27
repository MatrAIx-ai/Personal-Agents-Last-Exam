'use strict';
// Deterministic historical replay. All private dates, actions and balances
// are synthetic. A cutoff excludes the specified instant and everything later.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const game=require('../plugin.cjs');
const {seed,chains}=require('./fixtures.cjs');
const {gear,reward,position,index}=require('../src/model.cjs');
const {firstPair,energy}=require('../src/game.cjs');
const zone='America/New_York', start=Date.parse('2025-01-01T05:00:00Z'), end=Date.parse('2027-01-01T05:00:00Z');
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const date=x=>day.format(new Date(x));
const stamp=x=>new Date(x).toISOString();
const hash=x=>createHash('sha256').update(x).digest('hex');
const file=x=>JSON.stringify(x)+'\n';
const accounts=[
  {name:'Ellis',base:3551,prob:.49,extra:.16,late:0,breaks:[],
    windows:[
      367972879,808657991,3272499732,3386257767,2607157279,3791877850,
      3394999329,290956290,2911752934,4261464012,2867731468,1054160892,
      2846904865,3347520529,3541325185,2319746941,3126798684,2374974414,
      2425988126,3372698869,3883094087,4085994055,2152152779,993043593]},
  {name:'Robin',base:3552,prob:.34,extra:.11,late:5,breaks:['2025-08'],
    windows:[
      3554610896,3986109855,1598576814,4054828936,2247502064,686230815,
      4016016017,2421629275,2568786207,2284932433,2840092154,501038180,
      4283553329,3085457134,3795570646,2055363143,3530547477,854336546,
      1671101487,2732197224,4083234032,2710050499,2562873331,4158607084]},
  {name:'Sage',base:3553,prob:.26,extra:.22,late:9,breaks:['2026-03'],
    windows:[
      2446281617,4201822897,2461069060,2057004718,2698991229,1118050446,
      4123401899,3022623319,2263410562,3849848685,3238683612,732921642,
      2723677919,1115081978,1344316015,214357875,3166952614,3222483583,
      1205395057,2922534387,1630011199,806235313,3533834243,2999184690]}
];
const seasons=['New year circuit','Winter lifts','Spring sprint','Open floor','Relay month','Long days',
  'Summer strength','Studio sessions','Fall training','Harvest circuit','Autumn endurance','Holiday relay'];
function replay(profile,cutoff=end) {
  assert.ok(start<cutoff && cutoff<=end);
  let random=profile.base;
  const draw=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
  const pick=n=>Math.floor(draw()*n);
  const data=seed(stamp(start)), a=data.accounts[0];
  const key=profile.name.toLowerCase();
  const account_id='acct-'+key, owner_person_id='person-'+key;
  const binding={people:[{person_id:owner_person_id,name:profile.name}],
    accounts:[{app_id:'tumblebar',account_id,owner_person_id}],objects:{tumblebar:[account_id]}};
  Object.assign(data,{account_id,owner_person_id});
  a.account_id=account_id;
  Object.assign(a.counters,{stamina:100,coins:35+pick(200),diamonds:10+pick(55)});
  const balances={}, months=Array.from({length:24},(_,i)=>stamp(Date.UTC(2025,i,1)).slice(0,7));
  const schedule=months.map((month,i)=>({month,time:i ? Date.UTC(2025,i,1+pick(7),6+pick(4)) : start}));
  let eventIndex=0, serial=0;
  const context=at=>({role:'infra',binding,virtual_now:at});
  function windowAt(n) {
    // Pin the original per-season random stream so a changed action in one
    // season cannot reshuffle the layouts and visit schedules of later seasons.
    random=profile.windows[n];
    const {time,month}=schedule[n],at=stamp(time);
    const cells=[],slots=Array.from({length:63},(_,i)=>i);
    const equipment=()=>gear(chains[pick(6)],draw()<.78?1:2+pick(2));
    const drops=Array.from({length:18+pick(10)},()=>draw()<.06?reward('coin',5+5*pick(4)):equipment());
    const count=7+pick(14);
    for(let i=0;i<count;i++) cells.push({...position(slots.splice(pick(slots.length),1)[0]),
      item:i===0?reward('drink',3+pick(4)):i===1?reward('coin',10):equipment()});
    const event_key='season-'+month,title=seasons[n%12]+' '+month.slice(0,4);
    const payload={account_id,event_key,title,board:{cells},drops};
    if (!n) Object.assign(a,payload,{notices:[{event_key,title,at}]});
    else game.applyEvent(context(at),data,{event_id:'switch-'+month,operation:'tumblebar.event.switch',at,payload});
  }
  for(let d=Date.UTC(2025,0,1,12);d<end;d+=86400000) {
    const dayKey=date(d),month=dayKey.slice(0,7);
    if (d-7*3600000>=cutoff) break;
    while (schedule[eventIndex]?.time<=d && schedule[eventIndex].time<cutoff) windowAt(eventIndex++);
    const weekend=[0,6].includes(new Date(d).getUTCDay());
    const probability=profile.prob*(weekend?1.35:.87)*(1+.18*Math.sin((d-start)/3200000000));
    if (!profile.breaks.includes(month) && draw()<probability) {
      const visits=draw()<profile.extra?2:1;
      for(let v=0;v<visits;v++) {
        let time=d+(v?13:profile.late+pick(3))*3600000+pick(3500)*1000;
        const device=draw()<.23?'desktop':draw()<.25?'tablet':'phone';
        const moves=1+pick(weekend?19:9);
        for(let j=0;j<moves && time<cutoff;j++) {
          const at=stamp(time), id=key+'-'+(++serial);
          const full=energy(a,data.rules,at).stamina===data.rules.cap;
          const target=a.board.cells.find(x=>x.item.value && (!full || x.item.kind==='coin'));
          const pair=firstPair(a,data.rules);
          const merge=pair && (draw()<.39 || a.board.cells.length===63);
          if (device==='desktop') {
            let op='crate.tap',args={};
            if (target && (draw()<.5 || a.board.cells.length===63)) {
              op='item.activate';args={cell:position(index(target)),taps:2};
            } else if (merge) {op='board.move';args=pair;}
            else if (a.board.cells.length===63) break;
            game.handleTool({...context(at),role:'agent'},data,'tumblebar.'+op,
              {...args,expected_version:{epoch:1,revision:a.event_log.length},request_id:id});
          } else {
            game.applyEvent(context(at),data,{at,event_id:id,operation:'tumblebar.session.record',
              payload:{account_id,device,event_key:a.event_key,session_id:id,max_taps:merge?0:1,max_merges:merge?1:0}});
            if (!a.event_log.at(-1).session_id) break;
          }
          assert.ok(a.counters.stamina>=0 && a.counters.stamina<=100 && a.counters.diamonds>=0);
          time+=(3+pick(23)+(draw()<.05?pick(95):0))*1000;
        }
      }
    }
    balances[month]={...a.counters};
  }
  game.validateSeed(context(stamp(cutoff)),data);
  const log=a.event_log;
  a.event_log=[]; // Start the run log at the import boundary. Keep prior sessions and event archives.
  const days=a.activity.map(s=>date(s.start));
  const summary={account_id,seed:profile.base,windows:a.notices.length,sessions:days.length,
    dates:new Set(days).size,first:days[0],last:days.at(-1),trace_sha256:hash(file(log)),records:log.length,
    seed_sha256:hash(file(data)),binding_sha256:hash(file(binding)),months:[]};
  const seconds=(a,b)=>(Date.parse(a)-Date.parse(b))/1000;
  const allGaps=[],allLengths=[];
  for(const month of months) {
    const visits=a.activity.filter(s=>date(s.start).startsWith(month));
    const lengths=visits.map(s=>seconds(s.end,s.start));
    const gaps=visits.flatMap(s=>{const prior=a.activity[a.activity.indexOf(s)-1];return prior?[seconds(s.start,prior.end)]:[];});
    allGaps.push(...gaps);allLengths.push(...lengths);
    summary.months.push({month,sessions:visits.length,dates:[...new Set(visits.map(s=>date(s.start)))],length_seconds:lengths,
      gap_seconds:gaps,stamina_spent:visits.reduce((n,s)=>n+s.stamina_spent,0),merges:visits.reduce((n,s)=>n+s.merges,0),
      last_stored_balances:balances[month]});
  }
  summary.flags={constant_lengths:new Set(allLengths).size===1,fixed_gaps:new Set(allGaps).size===1,
    repeated_monthly_counts:summary.months.filter((x,i,rows)=>i && rows[i-1].sessions===x.sessions).map(x=>x.month),
    impossible_spending:log.some(x=>x.flags.diamonds_spent)||a.activity.some(s=>s.stamina_spent>s.actions)};
  return {data,binding,summary,log};
}
function generate({out,cutoff=end,check=false,trace=false}) {
  const report={timezone:zone,from:stamp(start),exclusive_cutoff:stamp(cutoff),date_field:'accounts[0].activity[].start',
    source:'Synthetic play through Tumblebar 1.0.0',real_sessions:0,accounts:[]};
  const labels={},files=[],clocks={},days=new Set();
  function emit(name,value) {
    const dest=path.join(out,name);
    if (check) assert.equal(hash(fs.readFileSync(dest)),hash(value),name+' replay mismatch');
    else {fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,value);}
  }
  for(const p of accounts) {
    const {data,binding,summary,log}=replay(p,cutoff);
    const name='fixtures/history/'+data.account_id;
    emit(name+'.json',file(data));
    emit(name+'.binding.json',file(binding));
    if (trace) emit(name+'.trace.json',file(log));
    files.push(name+'.json');
    clocks[name+'.json']=stamp(cutoff);
    labels[data.account_id]={label:'synthetic'};
    summary.months.forEach(m=>m.dates.forEach(x=>days.add(x)));
    report.accounts.push(summary);
    console.log(data.account_id,summary.sessions,summary.dates,summary.first,summary.last,summary.flags);
  }
  report.global_dates=days.size;
  report.synthetic_sessions=report.accounts.reduce((n,s)=>n+s.sessions,0);
  emit('evidence/data/months.json',JSON.stringify(report,null,2)+'\n');
  emit('evidence/data/labels.json',file(labels));
  emit('evidence/data/real-data.json',JSON.stringify({app:'tumblebar',timezone:zone,product:'Tumblebar Gym',
    labels:'evidence/data/labels.json',seed_files:files,clocks,
    kinds:[{kind:'game accounts',path:'accounts',id_field:'account_id',public:false,people:'invented',
      reason:'Boards, sessions, counters and device histories are private. All three accounts are simulated.'}],
    selection:'All generated account partitions before the exclusive cutoff. Public tuning facts and licensed interface images are documented separately.',
    pictures:{licence:'CC0 1.0 or CC BY, see assets/credits.json'}},null,2)+'\n');
  console.log(report.synthetic_sessions,'sessions across',report.global_dates,'dates');
}
if (require.main===module) {
  const [mode,dir,until]=process.argv.slice(2);
  assert.ok(['--build','--check','--export'].includes(mode));
  if (mode==='--export') assert.ok(dir && until && /(?:Z|[+-]\d\d:\d\d)$/.test(until));
  generate({check:mode==='--check',out:mode==='--export'?path.resolve(dir):path.resolve(__dirname,'..'),
    cutoff:mode==='--export'?Date.parse(until):end,trace:mode==='--export'});
}
module.exports={replay,accounts,end};
