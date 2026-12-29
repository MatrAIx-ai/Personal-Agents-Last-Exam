'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const corpus=path.join(__dirname,'accounts-v1.json'),report=path.join(__dirname,'COVERAGE.md'),provenance=path.join(__dirname,'dataset.json');
const {rate}=require('../prices.cjs');
const publicCatalogue=require('./catalogue.json');
const publicMedia=publicCatalogue.releases.flatMap(r=>r.tracks.map((title,i)=>({key:r.id+'-'+(i+1),title,collection:r.id,media_type:'track',artist:r.artist,album:r.album}))).concat(publicCatalogue.podcasts.map(p=>({key:p.id,title:p.title,collection:p.id,media_type:'podcast',show:p.title,publisher:p.publisher})));
const people=['Theo Maren','Ada Solberg','Ivo Calder','Noor Vale','Mina Hartwell','Eli Sato','Celia Anwar','Soren Dahl'];
const profiles=[
 {first:0,last:12,day:1,hour:0,min:0,saves:[[0,8,20,14],[2,2,6,51],[11,23,14,7]],clock:[12,14,7,18],status:'paid_active',actions:[]},
 {first:3,last:11,day:9,hour:7,min:24,saves:[[3,12,8,30],[4,25,21,5],[10,11,18,17]],clock:[12,9,9,12],status:'free',actions:[['cancel',[9,21,6,49],[9,21,7,3]],['revoke',[9,24,16,21],[9,24,20,35]],['cancel',[11,28,18,41],[11,29,9,27]]]},
 {first:10,last:12,day:19,hour:16,min:6,saves:[[10,19,21,55],[11,4,11,28],[12,22,8,13]],clock:[12,31,18,3],status:'cancellation_scheduled',actions:[['cancel',[12,29,11,38],[12,29,11,45]]]},
 {first:12,last:16,day:26,hour:5,min:53,saves:[[12,28,5,44],[13,18,19,2],[16,27,8,59]],clock:[17,7,16,42],status:'paid_active',actions:[['cancel',[15,2,22,5],[15,2,22,7]],['revoke',[15,18,16,25],[15,19,4,51]]]},
 {first:15,last:21,day:5,hour:13,min:11,saves:[[15,7,8,31],[17,12,20,44],[20,14,16,6]],clock:[22,5,16,33],status:'free',actions:[['cancel',[21,17,10,12],[21,20,8,20]]]},
 {first:19,last:23,day:12,hour:19,min:39,saves:[[19,13,7,15],[21,23,21,52],[23,31,12,6]],clock:[23,31,20,14],status:'paid_active',actions:[['cancel',[21,26,14,6],[21,26,15,51]],['revoke',[22,4,12,27],[22,4,12,30]]]},
 {first:0,last:11,day:17,hour:19,min:26,plan:'student',saves:[[0,19,18,14],[2,26,7,36],[5,21,16,43]],clock:[11,29,14,23],status:'paid_active',actions:[['cancel',[3,6,22,13],[3,7,8,26]],['revoke',[3,9,10,35],[3,11,20,19]]]},
 {first:1,last:13,day:6,hour:11,min:43,plan:'student',saves:[[1,18,20,45],[2,11,15,22],[6,24,12,1]],clock:[14,6,18,16],status:'free',actions:[['cancel',[3,21,7,14],[3,22,9,20]],['revoke',[4,1,22,50],[4,2,20,17]],['cancel',[13,11,16,44],[13,13,19,13]]]}
];
const t=(m,day,h,min=0)=>new Date(Date.UTC(2025,m,day,h,min)).toISOString();
const floor='2025-01-01T00:00:00.000Z', ceiling='2027-01-01T00:00:00.000Z';
const extraSaveDates=[
 [[1,16,6,23],[5,9,7,32],[14,7,21,1],[19,3,8,29],[22,16,8,12]],
 [[6,10,10,21]],
 [[11,20,19,32],[13,7,20,41]],
 [[15,6,19,11],[18,5,10,45],[22,21,21,43]],
 [],[[20,5,11,0],[23,12,22,21]]
];
// Hand-authored listening collections: no generated filler account-page visits.
const richerSaveDates=[
 [[0,21,7,50],[1,27,22,47],[2,13,12,8],[3,2,6,24],[4,28,19,35],[6,6,20,59],[7,17,18,17],[8,29,7,53],[9,23,16,26],[10,4,5,18]],
 [[4,2,7,43],[5,19,21,55],[6,22,11,15],[7,7,6,39],[8,19,8,14],[9,15,20,46],[11,12,13,17]],
 [[12,3,20,28],[13,22,21,17],[15,11,17,10],[18,14,8,54],[21,20,23,21]],
 [[12,31,12,41],[14,25,13,17],[15,8,8,22],[16,29,11,9],[18,2,10,23],[20,9,19,48],[23,10,17,5]],
 [[15,23,18,46],[16,17,7,6],[17,3,20,29],[18,23,11,49],[19,20,14,55],[20,7,9,20],[21,8,8,39],[22,2,17,38]],
 [[19,22,13,41],[20,17,6,33],[21,11,19,21],[22,22,15,4],[23,8,20,28]],
 [[0,24,9,5],[1,11,19,42],[2,3,13,4],[2,19,22,36],[3,28,7,51],[4,20,18,16],[5,5,15,11],[6,26,19,44],[7,13,10,56],[8,2,20,55],[11,23,21,3]],
 [[1,15,12,12],[1,28,5,47],[2,28,8,39],[3,21,20,20],[4,7,9,27],[5,17,14,22],[7,23,21,23],[8,18,18,43],[10,2,9,57],[13,21,22,55]]
];
// Distinct, authored listening preferences for the eight fictional accounts.
const tastes=[
 {music:['discovery','moon-safari','mezzanine','blue-train'],shows:[[1,'song-exploder'],[9,'99pi']]},
 {music:['carrie-lowell','spaces','airports','blue-train'],shows:[[3,'radiolab'],[6,'tal']]},
 {music:['blue-train','mezzanine','moon-safari','airports'],shows:[[2,'99pi']]},
 {music:['mezzanine','spaces','airports','carrie-lowell'],shows:[[1,'allusionist'],[6,'song-exploder']]},
 {music:['moon-safari','carrie-lowell','blue-train','discovery'],shows:[[2,'tal'],[8,'99pi']]},
 {music:['spaces','airports','blue-train','mezzanine'],shows:[[1,'radiolab'],[5,'allusionist']]},
 {music:['carrie-lowell','discovery','mezzanine','moon-safari'],shows:[[3,'song-exploder'],[9,'tal']]},
 {music:['blue-train','moon-safari','airports','carrie-lowell'],shows:[[2,'allusionist'],[7,'radiolab']]}
];
function listenerSaves(index,account_id){
 const taste=tastes[index],shows=new Map(taste.shows);
 const ranks=publicMedia.filter(m=>taste.music.includes(m.collection)).map(m=>{
  const hash=crypto.createHash('sha256').update('favorites-v6:'+account_id+':'+m.key).digest();
  const u=(hash.readUInt32BE(0)+1)/4294967297;
  return {m,race:-Math.log(u)/[2.2,1.8,1.4,1][taste.music.indexOf(m.collection)]};
 }).sort((a,b)=>a.race-b.race||a.m.key.localeCompare(b.m.key));
 const dates=profiles[index].saves.concat(extraSaveDates[index]||[],richerSaveDates[index]);
 let cursor=0;
 return dates.map((when,i)=>{
  const m=shows.has(i)?publicMedia.find(p=>p.key===shows.get(i)):ranks[cursor++]?.m;
  if(!m)throw Error('Insufficient catalogue for '+account_id);
  const {key,collection,...credits}=m;
  return {id:'media-'+(i+1),...credits,saved_at:t(...when)};
 });
}
// Complete authored histories, projected at the requested clock. Future renewals
// are metadata only. When replay starts earlier, the existing App still allows
// only one modeled renewal per session, not an indefinite simulation.
const partition=(person,index,until)=>{
 const p=profiles[index],account_id='listener-cohort-'+(index+1),clock=until||t(...p.clock);
 const boundary=m=>t(m,p.day,p.hour,p.min);
 const permanentEnd=p.status==='free'||p.status==='cancellation_scheduled'?boundary(p.last+1):null;
 const joined=clock>=boundary(p.first), ended=permanentEnd&&clock>=permanentEnd;
 let month=p.first;
 while(boundary(month+1)<=clock&&(!permanentEnd||boundary(month+1)<permanentEnd))month++;
 const seed={account_id,plan_code:p.plan||'individual',status:!joined||ended?'free':'paid_active',
  period_start:joined?boundary(month):floor,period_end:joined?boundary(month+1):boundary(p.first),
  next_period_end:joined?boundary(month+2):boundary(p.first+1),
  phase:ended?1:0,decision_revision:0,ended_at:ended?permanentEnd:null,
  saved:listenerSaves(index,account_id).filter(r=>r.saved_at<=clock),
  history:[],previews:[],action_receipts:[]};
 const timeline=joined?[{kind:'subscription_started',at:boundary(p.first),amount_minor:rate(p.plan,boundary(p.first),'subscription_started')}]:[];
 if(joined)for(let j=p.first+1;j<=month;j++)timeline.push({kind:'period_started',at:boundary(j),amount_minor:rate(p.plan,boundary(j))});
 if(ended)timeline.push({kind:'paid_access_ended',at:permanentEnd});
 let decision='paid_active';
 for(const [action,created,confirmed] of p.actions){
  const n=seed.previews.length+1, at=t(...confirmed), created_at=t(...created);
  const effective_at=boundary(at<boundary(confirmed[0])?confirmed[0]:confirmed[0]+1);
  if(created_at>clock)break;
  if(!(created_at<=at&&at<effective_at)||((action==='cancel')!==(decision==='paid_active')))throw Error('Invalid authored action');
  // An unconfirmed historical draft is omitted; its future decision must not
  // affect state. Count and binding are computed from the emitted records.
  if(at>clock)break;
  decision=action==='cancel'?'cancellation_scheduled':'paid_active';
  seed.previews.push({id:'SE-P'+n,action,status:'confirmed',phase:0,decision_revision:n-1,created_at});
  seed.action_receipts.push({id:'SE-R'+n,preview_id:'SE-P'+n,action,confirmed_at:at,resulting_status:decision,effective_at});
  timeline.push({kind:action==='cancel'?'cancellation_scheduled':'cancellation_revoked',at});
  seed.decision_revision++;
 }
 if(joined&&!ended)seed.status=decision;
 seed.history=timeline.sort((a,b)=>a.at.localeCompare(b.at)).map((e,i)=>({id:'history-'+(i+1),...e})).filter(e=>e.at<=clock);
 const binding={people:[{person_id:account_id,name:person}],accounts:[{app_id:'subscription-exit',account_id,owner_person_id:account_id}],
  objects:{'subscription-exit':['plan-1',...['saved','history','previews','action_receipts'].flatMap(k=>seed[k].map(r=>r.id))]}};
 return {label:person,virtual_now:clock,binding,seed};
};
const inventoryClock='2026-12-31T23:59:59.999Z';
const generate=()=>JSON.stringify({dataset_id:'subscription-exit-evaluation-v6',source:'public-catalogues-with-deterministic-fictional-account-events',timezone:'UTC',
 accounts:people.map((person,i)=>partition(person,i)), inventory:people.map((person,i)=>partition(person,i,inventoryClock))},null,2)+'\n';
function evaluationDatasetTemplate(bytes){
 const source=structuredClone(require('../contribution/dataset.json'));
 const {inventory}=JSON.parse(bytes);
 source.record_source_ids.push('podcast-public-identifiers','blue-note-track-facts');
 source.sources.push({source_id:'blue-note-track-facts',kind:'collected',description:'Blue Note release, artist and track names only; no copy, art or audio.',uri:publicCatalogue.releases.find(r=>r.id==='blue-train').url,license:'Factual identifiers only; no publisher content licence asserted',usage:'permitted',collection:{method:'Manual verification against the label track list',collected_at:'2026-12-09T12:58:00Z'},generation:null});
 source.sources.push({source_id:'podcast-public-identifiers',kind:'collected',description:'Public publisher-confirmed show title and producer only; no summaries, art or audio.',uri:publicCatalogue.podcasts[0].url,license:'Factual identifiers only; no publisher content licence asserted',usage:'permitted',collection:{method:'Manual publisher-page verification; per-show URLs in catalogue.json',collected_at:'2026-12-09T12:58:00Z'},generation:null});
 return {...source,dataset_id:'subscription-exit-evaluation-v6',version:'6.0.0',description:'Public US plan rates and sourced media metadata, with eight fictional private account histories projected at the requested UTC cutoff.',expected_counts:{records:inventory.reduce((sum,{seed})=>sum+['saved','history','previews','action_receipts'].reduce((n,k)=>n+seed[k].length,0),0),assets:0}};
}
function withBundle(row, snapshot, request_id='evaluation-'+row.seed.account_id){
 const base=snapshot.snapshot??snapshot;
 const bundle=structuredClone(base.resources.bundle);
 bundle.dataset={...require('./dataset.json'),
   description:'Clock-projected fictional account events using sourced public catalogue values.',
   expected_counts:{records:['saved','history','previews','action_receipts'].reduce((n,k)=>n+row.seed[k].length,0),assets:0}};
 return {expected_version:snapshot.version??base.version,virtual_now:row.virtual_now,request_id,data:row.seed,binding:row.binding,bundle};
}
function at(account,until){
 const index=people.findIndex((name,i)=>account===name||account==='listener-cohort-'+(i+1));
 if(index<0)throw Error('Unknown account: '+account);
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(until??'')||!Number.isFinite(Date.parse(until)))throw Error('Provide an ISO UTC clock with Z.');
 const clock=new Date(until).toISOString();
 if(clock<floor||clock>=ceiling)throw Error('Clock must be in 2025 or 2026 UTC.');
 return partition(people[index],index,clock);
}
function summarize(bytes){
 const x=JSON.parse(bytes),parts={history:'at',saved:'saved_at',action_receipts:'confirmed_at',previews:'created_at'};
 const interactionKeys=new Set();const totals=Object.fromEntries(Object.keys(parts).map(k=>[k,new Set()])),all=new Set(),counts=new Map();let records=0;
 for(const {seed} of x.inventory)for(const [kind,field] of Object.entries(parts))for(const item of seed[kind]){
  const when=new Date(item[field]).toISOString(),day=when.slice(0,10),month=day.slice(0,7);
  if(day<'2025-01-01'||day>'2026-12-31')throw Error('Unexpected out-of-window date: '+day);
  if(kind==='saved'&&!publicMedia.some(({key,collection,...m})=>Object.entries(m).every(([k,v])=>item[k]===v)))throw Error('Unsourced title: '+item.title);
  if(kind==='history'&&item.amount_minor!==undefined&&item.amount_minor!==rate(seed.plan_code,item.at,item.kind))throw Error('Incorrect rate: '+item.id);
  const c=counts.get(month)||{history:0,saved:0,action_receipts:0,previews:0,priced:0,dates:new Set()};
  if(kind==='history'&&item.amount_minor!==undefined)c.priced++;
  c[kind]++;c.dates.add(day);counts.set(month,c);records++;interactionKeys.add([seed.account_id,when,kind==='action_receipts'||['cancellation_scheduled','cancellation_revoked'].includes(item.kind)?'decision':item.kind||item.id].join('|'));totals[kind].add(day);all.add(day);
 }
 const mediaByTitle=new Map(publicMedia.map(m=>[m.title,m]));
 const selected=new Set();
 const diversity=x.inventory.map(({label,seed})=>{
  const rows=seed.saved.map(({title})=>mediaByTitle.get(title));
  const distinct=new Set(rows.map(m=>m.title));
  if(distinct.size!==rows.length)throw Error('Duplicate favorite in '+label);
  for(const name of distinct)selected.add(name);
  const releases=new Set(rows.filter(m=>publicCatalogue.releases.some(r=>r.id===m.collection)).map(m=>m.collection));
  const shows=rows.length-rows.filter(m=>publicCatalogue.releases.some(r=>r.id===m.collection)).length;
  if(releases.size<3||shows<1)throw Error('Insufficient selection diversity in '+label);
  return '| '+[label,distinct.size,releases.size,shows].join(' | ')+' |';
 });
 const dates=[...all].sort(), digest=crypto.createHash('sha256').update(bytes).digest('hex');
 const rows=[...counts].sort(([a],[b])=>a.localeCompare(b)).map(([k,c])=>'| '+[k,k==='2026-01'?'5/5 (two schedules)':'5/5',c.priced+'/'+c.history,c.saved+'/'+c.saved,c.previews,c.action_receipts,c.dates.size].join(' | ')+' |').join('\n');
 return '# Subscription Exit evaluation history (v6)\n\n'+
  'Public reference facts and fictional private activity are counted separately. [catalogue.json](catalogue.json) contains the source URLs, collection date, two public price schedules, and verified titles and credits. MusicBrainz core metadata is CC0; for Blue Note, podcasts and prices only short factual identifiers/figures are included, not page copy, audio, art or accounts. No public-source licence is changed to MIT.\n\n'+
  '- Public records: 5 plan tiers × 2 observed price schedules (10 rate observations); '+publicCatalogue.releases.length+' album records, '+publicCatalogue.releases.flatMap(r=>r.tracks).length+' track records and '+publicCatalogue.podcasts.length+' podcast records. Each class is 100% public-source facts; carried-forward monthly regime coverage does not create new source observations. New subscriptions use the updated public rate from 15 January 2026; existing fictional subscribers move to that rate at their February renewal. The February migration in the private replay is a documented scenario rule, not an observed account charge.\n'+
  '- Private records: all subscriber identities, selection events, renewals, cancellations, withdrawals, previews and receipts are authored for fictional customers. Saved links are mixed (real title and artist/album or show/publisher, fictional account/date), as are priced billing rows (public rate, fictional charge/date); other private rows are synthetic. No private records were collected. The public and private layers have different record kinds; a raw-count majority is not claimed.\n'+
  '- Source: the shipped `accounts-v1.json` (SHA-256 `'+digest+'`) and the pinned catalogue (SHA-256 `'+crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'catalogue.json'))).digest('hex')+'`). Eight overlapping accounts, UTC clocks and bill anniversaries; the small default smoke data is excluded.\n'+
  '- Occurrence fields: `history.at`, `saved.saved_at`, `action_receipts.confirmed_at`, `previews.created_at` (UTC); '+records+' dated records; '+interactionKeys.size+' distinct recorded occurrences after coalescing a confirmation receipt with its paired history entry; '+all.size+' global distinct days; '+dates[0]+'–'+dates.at(-1)+'. Distinct dates by record source: '+Object.entries(totals).map(([k,v])=>k+' '+v.size).join(', ')+'.\n'+
  '- '+counts.size+'/24 months. No missing months, malformed or out-of-window counted dates. Monthly real/mixed coverage below: public plan rates are source-backed calendar coverage, saved titles and billed amounts are mixed links/values, and all monthly private events themselves are 0% observed. No prospective monthly source capture is claimed; the unelapsed part of December 2026 consists only of scenario activity.\n'+
  '- Runtime cutoff: run `node evaluation/build.cjs --until 2026-11-20T12:00:00Z --account listener-cohort-4 --snapshot /tmp/infra-snapshot.json` where the input JSON is the public `env.snapshot` result. Pass stdout directly as `env.load_seed` arguments; the bundle and record count match without hand edits. Add a unique `--request-id` when loading repeatedly into the same run. Earlier cutoffs expose only records at or before the clock. Before the authored subscription start, the account is free with no ended subscription and no paid action.\n'+
  '- Recount actual delivered bytes: `node evaluation/build.cjs --check`. Deterministically rebuild the dataset and report: `node evaluation/build.cjs`.\n\n'+
  '## Saved listening selections\n\n'+
  'The '+selected.size+' distinct titles saved across the eight accounts are linked to public sources. Each fictional account has its own preferred releases and scheduled podcast saves. Tracks are chosen without replacement using a stable account/title hash and preference weights, not a common rotation. The complete selection is assigned before applying the clock cutoff; earlier views cannot see later saves, and IDs and previously visible titles stay stable.\n\n'+
  '| Listener | Distinct saved titles | Album sources | Podcast shows |\n| --- | ---: | ---: | ---: |\n'+diversity.join('\n')+'\n\n'+
  '## Monthly coverage\n\n'+
  '| Month | Source-backed plan tiers | History with public rates / all history | Saved entries linked to public titles / all saves | Synthetic previews | Synthetic receipts | Distinct private dates |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: |\n'+rows+'\n';
}
module.exports={at,withBundle};
if(require.main===module){
const args=process.argv.slice(2),arg=key=>args[args.indexOf(key)+1];
if(args.includes('--until')){
 const row=at(arg('--account'),arg('--until'));
 console.log(JSON.stringify(args.includes('--snapshot')?withBundle(row,JSON.parse(fs.readFileSync(arg('--snapshot'),'utf8')),args.includes('--request-id')?arg('--request-id'):undefined):row,null,2));
}else if(process.argv.includes('--check')){
 const bytes=fs.readFileSync(corpus,'utf8'), summary=summarize(bytes);
 if(bytes!==generate()||summary!==fs.readFileSync(report,'utf8')||JSON.stringify(evaluationDatasetTemplate(bytes),null,2)+'\n'!==fs.readFileSync(provenance,'utf8'))throw Error('Corpus or report is not reproducible');
 console.log(summary);
}else{
 const bytes=generate();fs.writeFileSync(corpus,bytes);fs.writeFileSync(report,summarize(bytes));fs.writeFileSync(provenance,JSON.stringify(evaluationDatasetTemplate(bytes),null,2)+'\n');
}
}
