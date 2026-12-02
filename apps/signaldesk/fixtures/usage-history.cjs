'use strict';
// Replay a fictional household's trips, monthly service changes and traffic against the
// same allocator and ledger as live events. Seeded choices keep every snapshot repeatable.
const {sweep, postUsage}=require('../src/billing.cjs');
const {changeTerms, commitChange}=require('../src/changes.cjs');
const {destinations}=require('../src/catalog.cjs');
const iso=ms=>new Date(ms).toISOString();
const lines=['owner','sam','lee'].map((person,i)=>({id:'line-0'+(i+1),person_id:'person-'+person}));
const beginning=Date.UTC(2025,0,1);
const end=Date.UTC(2027,0,1);

function historicalAccount(cutoff){
  const stop=Date.parse(cutoff);
  if(!Number.isFinite(stop)||stop<beginning||stop>=end)throw RangeError('Choose a snapshot within 2025–2026.');
  let randomState=174;
  function between(low,high){
    randomState=(Math.imul(1664525,randomState)+1013904223)>>>0;
    return low+Math.floor(randomState/2**32*(high-low+1));
  }
  const d={account_id:'carrier-household',owner_person_id:'person-owner',role:'owner',actor_id:'person-owner',
    sequence:1,settled_at:'2024-12-31T23:59:59.999Z',plan_id:'basic',pending:null,lines:structuredClone(lines),
    usage:[],passes:[],charges:[],notices:[],previews:[],receipts:[]};
  const events=[];
  function add(at,body){if(at<=stop)events.push({at,body});}
  for(let m=0;m<24;m++){
    const day=(n,h=0)=>Date.UTC(2025,m,n,h);
    // Owner works away from Wi-Fi, Sam tethers a laptop, Lee mostly uses home Wi-Fi.
    for(const [i,line] of lines.entries()){
      for(let dayOfMonth=1+i;dayOfMonth<=28;dayOfMonth+=between(3,6)){
        const at=day(dayOfMonth,i===0&&dayOfMonth===1?0:between(7,21));
        if(at===Date.UTC(2026,0,1))continue;
        const kind=i===1&&between(0,2)!==0?'hotspot':'domestic_data';
        const low=[730,380,90][i], high=[1780,1150,520][i];
        add(at,{kind,line_id:line.id,amount_mb:between(low,high),occurred_at:iso(at)});
      }
    }
    // Household watch parties during school breaks produce several separate streams.
    if([5,11,12,17,23].includes(m)){
      for(let n=11;n<=17;n++){
        const at=day(n,22);
        add(at,{kind:'domestic_data',line_id:lines[n%3].id,amount_mb:between(1950,2850),occurred_at:iso(at)});
      }
    }
    if(m%2===0){
      const trip=m/2,destination=destinations[trip%6],line_id=lines[trip%3].id;
      const start=day(9+trip%4,6),product_id=['JP','KR'].includes(destination)?'world':'regional';
      add(start-86400000,{action:'buy_pass',line_id,product_id,destination,start:iso(start)});
      for(let n=0;n<3;n++){
        const at=start+(n*24+4)*3600000;
        add(at,{kind:'roaming',line_id,destination,amount_mb:between(240,810),occurred_at:iso(at)});
      }
    }
    const newPlan=({2:'family',7:'global',10:'family',14:'global',19:'family'})[m];
    if(newPlan)add(day(24,19),{action:'change_plan',plan_id:newPlan});
  }
  // Sam uses their usual hotspot for the household's year-end video call.
  const yearEndCall=Date.UTC(2026,11,31,16);
  add(yearEndCall,{kind:'hotspot',line_id:'line-02',amount_mb:742,occurred_at:iso(yearEndCall)});
  for(const {at,body} of events.sort((a,b)=>a.at-b.at)){
    const time=iso(at);sweep(d,time);
    if(body.action){
      const terms=changeTerms(d,body,time),id='history-change-'+d.sequence++;
      const source=commitChange(d,terms,id,time);d.receipts.push({id,source,at:time,terms});
    }else postUsage(d,body,time,'traffic-'+d.usage.length);
  }
  sweep(d,iso(stop));
  return d;
}
module.exports={historicalAccount,usageHistoryAt:(at=require('./clock.json').initial_time)=>historicalAccount(at).usage};
if(require.main===module)console.log(JSON.stringify(module.exports.usageHistoryAt(process.argv[2]),null,2));
