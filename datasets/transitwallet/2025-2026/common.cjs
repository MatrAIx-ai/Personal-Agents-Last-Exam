'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const clone=x=>structuredClone(x),iso=x=>new Date(x).toISOString(),day=86400000;
const hash=x=>crypto.createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
function write(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');}
function environment(id,dir){const app=path.resolve(process.env.PALE_APP_ROOT||path.join(dir,'../../../apps',id)),config=require(path.join(dir,'config.json')),binding=clone(require(path.join(app,'fixtures/binding.json')));binding.people.push(...config.extra_people);return {id,dir,app,config,binding,plugin:require(path.join(app,'plugin.cjs'))};}
const dateFields={transitwallet:{records:'created_at',equipment:'updated_at',services:'created_at',bookings:'created_at',requests:'created_at',journeys:'created_at',ledger:'created_at',history:'at'},warrantydesk:{records:'created_at',offers:'created_at',cases:'created_at',requests:'created_at',pickups:'created_at',receipts:'received_at',postings:'at',history:'at'}};
function coverage(e,dataset,options={}){
 const scope=options.scope||dataset.history_scope||'environment',cutoff=dataset.first_session_cutoff||'2027-01-01T00:00:00Z',months={},sources={},accounts={},dates=new Set(),projections=[],excluded=[],errors=[];
 let business=0,dated=0,replies=0,audit=0;
 if(scope==='environment')for(let y=2025;y<=2026;y++)for(let m=1;m<=12;m++)months[y+'-'+String(m).padStart(2,'0')]={timestamp_rows:0,dates:[],synthetic:0,real:0};
 for(const s of dataset.seeds){assert.equal(s.data_sha256,hash(s.data));accounts[s.account_id]={timestamp_rows:0,dates:[],months:{}};
  for(const [collection,rows]of Object.entries(s.data)){if(!Array.isArray(rows))continue;for(const [i,r]of rows.entries()){
   const isAudit=collection==='history';if(isAudit)audit++;else business++;
   const key=s.id+'/'+collection+'/'+(r.id||r.sequence||i),field=dateFields[e.id][collection];
   if(!field){excluded.push({record:key,reason:'structural object has no occurrence date; scheduled windows are not occurred activity'});continue;}
   if(!isAudit)dated++;
   add(s.account_id,key,collection==='records'?'records.'+(s.source_catalog[r.id]?.type||'context'):collection,field,r[field],isAudit?'audit_event':'business_object');
   if(collection==='requests'&&r.reply){replies++;add(s.account_id,key+'#reply','actor_replies','reply.at',r.reply.at,'actor_reply');}
  }}
 }
 function add(account,record,source,field,value,kind){
  if(typeof value!=='string'||!Number.isFinite(Date.parse(value))){errors.push({record,field,value:value??null,reason:'missing/invalid occurrence date'});return;}
  const d=iso(value).slice(0,10);if(scope==='environment'&&(d<'2025-01-01'||d>'2026-12-31')){excluded.push({record,field,value,reason:'outside Environment window'});return;}
  if(scope==='task-selected'&&Date.parse(value)>=Date.parse(cutoff)){excluded.push({record,field,value,reason:'not before Task first-session cutoff'});return;}
  const m=d.slice(0,7);months[m]||={timestamp_rows:0,dates:[],synthetic:0,real:0};dates.add(d);months[m].timestamp_rows++;months[m].synthetic++;months[m].dates.push(d);
  const ac=accounts[account];ac.timestamp_rows++;ac.dates.push(d);ac.months[m]=(ac.months[m]||0)+1;
  const src=sources[source]||(sources[source]={timestamp_rows:0,dates:[],fields:[],kind});src.timestamp_rows++;src.dates.push(d);src.fields.push(field);
  projections.push({record,account_id:account,source,field,represented_at:value,date:d,kind,provenance:'original-synthetic'});
 }
 for(const m of Object.values(months))m.dates=[...new Set(m.dates)].sort();
 for(const s of Object.values(sources)){s.dates=[...new Set(s.dates)].sort();s.distinct_dates=s.dates.length;s.fields=[...new Set(s.fields)];}
 for(const a of Object.values(accounts)){a.dates=[...new Set(a.dates)].sort();a.distinct_dates=a.dates.length;a.earliest=a.dates[0]||null;a.latest=a.dates.at(-1)||null;a.missing_months=Object.keys(months).filter(m=>!a.months[m]);}
 return {schema:'pale.environment-coverage.v3',scope,app_id:e.id,time_zone:'Etc/UTC',window:scope==='environment'?['2025-01-01','2026-12-31']:null,first_session_cutoff:scope==='task-selected'?cutoff:null,synthetic_statement:'This dataset is fully synthetic; no records are observed provider or customer history.',dataset_sha256:hash(dataset),seed_count:dataset.seeds.length,business_object_rows:business,dated_object_rows:dated,actor_reply_rows:replies,audit_rows:audit,counting_note:'Business objects, nested actor replies and audit entries are reported separately. A record.add audit row is not counted as a second business record. Date projections include audit timestamps for actions such as confirmation; their union counts each calendar date once.',timestamp_projection_rows:projections.length,global_distinct_dates:dates.size,earliest:[...dates].sort()[0]||null,latest:[...dates].sort().at(-1)||null,months,accounts,sources,date_breakdown:[...dates].sort().map(date=>({date,timestamp_rows:projections.filter(x=>x.date===date).length})),missing_months:Object.keys(months).filter(k=>!months[k].timestamp_rows),inactive_dates:scope==='environment'?Array.from({length:730},(_,i)=>iso(Date.parse('2025-01-01T00:00:00Z')+i*day).slice(0,10)).filter(d=>!dates.has(d)):[],exclusions:excluded,errors,date_projections:projections};
}
function deliver(e,seeds,description,options={}){e.binding.objects={[e.id]:[...new Set(seeds.flatMap(s=>Object.entries(s.data).filter(([k,v])=>Array.isArray(v)&&k!=='history').flatMap(([,v])=>v.map(x=>x.id))))]};const files=['common.cjs','timeline.cjs','generate.cjs','config.json',...(e.config.source_files||[])];const dataset={schema:'pale.synthetic-history.v2',app_id:e.id,version:e.config.version,history_scope:options.output?'task-selected':'environment',time_zone:'Etc/UTC',description,policy_revision:'6933c430942c64f94874083815829e4a4b20920a',app_revision:e.config.app_revision,app_package_sha256:require(path.join(path.resolve(process.env.PALE_RUNTIME_ROOT||path.resolve(e.app,'../../runtime')),'verify.cjs')).digestTree(e.app),source_hashes:Object.fromEntries(files.map(f=>[f,hash(fs.readFileSync(path.join(e.dir,f)))]).concat(['binding.json','minimal.json'].map(f=>['apps/'+e.id+'/fixtures/'+f,hash(fs.readFileSync(path.join(e.app,'fixtures',f)))]))),provenance:{classification:'original-synthetic',author:'Haixiang Tang',generated_on:'2026-11-30',real_records:0,observed_history:false},binding:e.binding,date_fields:dateFields[e.id],first_session_cutoff:options.before||'2027-01-01T00:00:00.000Z',seeds};for(const s of seeds)s.data_sha256=hash(s.data);if(options.output){write(options.output,dataset);return dataset;}write(path.join(e.dir,'data.json'),dataset);const report=coverage(e,dataset);assert.equal(report.errors.length,0);assert.equal(report.missing_months.length,0);for(const ac of Object.values(report.accounts)){if(e.config.require_all_months_per_account)assert.equal(ac.missing_months.length,0);assert.equal(ac.earliest,'2025-01-01');assert.equal(ac.latest,'2026-12-31');}write(path.join(e.dir,'coverage.json'),report);console.log(JSON.stringify({app:e.id,accounts:seeds.length,dates:report.global_distinct_dates,per_account:Object.fromEntries(Object.entries(report.accounts).map(([k,a])=>[k,a.distinct_dates]))}));return dataset;}
function options(){
 const args=process.argv.slice(2),usage='Usage: node generate.cjs [--before ISO_TIMESTAMP --output FILE]';
 function stop(message,code=2){process.stderr.write(message+'\n'+usage+'\n');process.exit(code);}
 if(args.includes('--help')){process.stdout.write(usage+'\n');process.exit(0);}
 for(const a of args.filter(x=>x.startsWith('--')))if(!['--before','--output'].includes(a))stop('Unknown option '+a);
 function value(flag){const i=args.indexOf(flag);if(i<0)return null;const v=args[i+1];if(!v||v.startsWith('--'))stop('Missing value for '+flag);return v;}
 const raw=value('--before')||'2027-01-01T00:00:00.000Z',output=value('--output');
 if(!Number.isFinite(Date.parse(raw)))stop('Invalid cutoff timestamp: '+raw);
 if(Date.parse(raw)<Date.parse('2025-02-01T00:00:00Z'))stop('The earliest shared loadable business baseline is 2025-02-01. Earlier dates precede an initial case/service required by the approved App schema.');
 if(args.includes('--before')&&!output)stop('A historical prefix needs --output so the committed full corpus is preserved.');
 return {before:iso(raw),output:output?path.resolve(output):null};
}
module.exports={fs,path,assert,clone,iso,day,hash,write,environment,coverage,deliver,options};
