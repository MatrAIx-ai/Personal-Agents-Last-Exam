'use strict';
const observations = require('./observations.json');
const destinations = ['CA','MX','FR','DE','JP','KR'];
const months = Object.keys(observations).sort();
// No look-ahead. The initial January 2025 bill alone uses that month's first
// tariff as a proxy for the period before the first archived price.
function available(now) {
  const result={};
  for(const month of months){
    if(month>now.slice(0,7))break;
    const entries=Object.entries(observations[month]).filter(([,v])=>Date.parse(v.observed_at)<=Date.parse(now));
    if(entries.length)result[month]=Object.fromEntries(entries);
  }
  return result;
}
function latest(kind,now) {
  return months.slice().reverse().map(m=>observations[m][kind]).find(x=>Date.parse(x.observed_at)<=Date.parse(now));
}
function entitlements(tier, source) {
  return {
    domestic_mb:source.data_gb*1000, hotspot_mb:(source.hotspot_gb??source.data_gb)*1000,
    roaming_mb:tier==='global'?50000:tier==='family'?500:0,
    coverage:tier==='global'?destinations:tier==='family'?['CA','MX']:[]
  };
}
function seedCatalogue(now) {
  const seed={plans:[],phones:[],rates:[]};
  for(const [month,batch] of Object.entries(available(now))){
    for(const [kind,observation] of Object.entries(batch)){
      const at=observation.observed_at, source=observation.records;
      if(kind==='plans'){
        for(const [tier,p] of Object.entries(source)){
          const row={id:month+'-'+tier,at,tier,source:p};
          if(tier!=='metered')row.household=entitlements(tier,p);
          seed.plans.push(row);
        }
      }else if(kind==='phones'){
        Object.entries(source).forEach(([name,cents],i)=>seed.phones.push({id:month+'-phone-'+i,at,name,cents}));
      }else{
        source.destinations.forEach((name,i)=>seed.rates.push({id:month+'-rate-'+i,at,name,
          call:source.included_calls.includes(name)?0:source.abroad_call_cents_per_minute,text:source.text_cents}));
      }
    }
  }
  return seed;
}
function plansAt(now,seed){
  const obs=latest('plans',now)||observations[months[0]].plans;
  const rows=seed?.plans.filter(r=>r.at===obs.observed_at);
  return ['global','family','basic'].filter(id=>obs.records[id]).map(id=>{
    const stored=rows?.find(r=>r.tier===id),p=stored?.source||obs.records[id];
    return {id,name:p.name,price:p.cents[2],prices:p.cents,source:p,label:'mixed',
      ...(stored?.household||entitlements(id,p))};
  });
}
function catalog(now,month,seed){
  const history=available(now),keys=Object.keys(history);
  if(month&&!history[month])throw Object.assign(Error('Choose an available month.'),{code:'invalid_arguments'});
  const selected=month||keys.at(-1),batch={...history[selected]};
  for(const [kind,obs] of Object.entries(batch)){
    const rows=seed?.[kind].filter(r=>r.at===obs.observed_at);
    if(!rows?.length)continue;
    let records;
    if(kind==='plans')records=Object.fromEntries(rows.map(r=>[r.tier,r.source]));
    if(kind==='phones')records=Object.fromEntries(rows.map(r=>[r.name,r.cents]));
    if(kind==='rates')records={destinations:rows.map(r=>r.name),included_calls:rows.filter(r=>!r.call).map(r=>r.name),
      abroad_call_cents_per_minute:rows.find(r=>r.call).call,text_cents:rows[0].text};
    batch[kind]={observed_at:obs.observed_at,records};
  }
  return {plans:plansAt(now,seed),products:products.map(p=>({...p,simulation:true})),months:keys,selected,observations:batch};
}
// No Fi pass is sold. These two add-ons belong to the approved simulation.
const products = [
  {id:'regional', price:1200, days:3, data_mb:1500, coverage:['CA','MX','FR','DE']},
  {id:'world', price:2800, days:7, data_mb:5000, coverage:destinations}
];
module.exports = {plansAt, catalog, seedCatalogue, available, products, destinations};
