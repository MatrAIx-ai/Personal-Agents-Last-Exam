'use strict';
// Maintainer build for the delivery evaluation dataset (2025-01-01 .. 2026-12-31).
// Deterministic: the same seed always writes byte-identical files. Run:
//   node apps/cutroom/scripts/build-history.cjs
// The shipped files are committed; neither tests nor the runtime need this step.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'datasets/history');
const write=(file,x)=>{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,file),JSON.stringify(x,null,2)+'\n');};
const core=JSON.parse(fs.readFileSync(path.join(root,'fixtures/minimal.json'),'utf8'));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'contribution/assets.catalog.json'),'utf8'));
const CLOCK=JSON.parse(fs.readFileSync(path.join(root,'fixtures/clock.json'),'utf8')).initial_time;
const SEED=239, DATASET_ID='cutroom-history';
let s=SEED; const rnd=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const pick=a=>a[Math.floor(rnd()*a.length)];
const iso=(y,m,d,h=17,min=0)=>new Date(Date.UTC(y,m-1,d,h,min)).toISOString().replace('.000Z','Z');
const plus=(at,days,h)=>{const d=new Date(at);d.setUTCDate(d.getUTCDate()+days);if(h!==undefined)d.setUTCHours(h,0,0);return d.toISOString().replace('.000Z','Z');};
const before=(a,b)=>Date.parse(a)<Date.parse(b);
// Earliest clock the seed can be loaded at: its latest stored past fact.
const minimumClock=data=>require('../plugin.cjs').pastFacts(data).map(x=>x.at).sort((a,b)=>Date.parse(a)-Date.parse(b)).at(-1);

// Licensed music signed and expiring across the window. History entries record
// the signing ("active") and any revocation; expiry is inclusive at expires_at.
const historyTracks=[
 ['bgm-h01','Morning desk pads',84,'calm','non_commercial_only','2025-01-08',null,null],
 ['bgm-h02','Pocket groove',104,'upbeat','commercial_sponsored','2025-01-15','2025-12-31',null],
 ['bgm-h03','Glass tones',96,'calm','commercial_sponsored','2025-02-20',null,null],
 ['bgm-h04','Night drive pulse',118,'upbeat','commercial_sponsored','2025-03-12','2025-08-31',null],
 ['bgm-h05','Paper lanterns',78,'calm','non_commercial_only','2025-04-02',null,null],
 ['bgm-h06','Signal bloom',112,'upbeat','commercial_sponsored','2025-05-14',null,'2025-09-18'],
 ['bgm-h07','Workshop shuffle',100,'upbeat','commercial_sponsored','2025-08-27','2026-06-30',null],
 ['bgm-h08','Soft focus',88,'calm','commercial_sponsored','2025-12-03',null,null],
 ['bgm-h09','Bright transit',114,'upbeat','commercial_sponsored','2026-02-11','2026-12-31',null],
 ['bgm-h10','Late edit hum',90,'calm','commercial_sponsored','2026-06-17','2026-12-15',null],
];
const library=[...core.library.map(x=>structuredClone(x)),...historyTracks.map(([id,title,bpm,mood,license_scope,signed,expires,revoked])=>({
 id,title,bpm,mood,license_scope,expires_at:expires?`${expires}T23:59:59Z`:null,kind:'bgm',visual_tags:[],
 history:[{at:`${signed}T16:00:00Z`,status:'active',reason:'License signed with production music catalog.'},
  ...(revoked?[{at:`${revoked}T16:00:00Z`,status:'revoked',reason:'Catalog withdrew the track.'}]:[])]}))];
const track=id=>library.find(t=>t.id===id);
const cleared=(t,at,sponsored)=>{
 const signed=t.history.find(h=>h.status==='active');
 const revoked=t.history.find(h=>h.status==='revoked'&&!before(at,h.at));
 return (!signed||!before(at,signed.at))&&!revoked&&(!t.expires_at||!before(t.expires_at,at))&&(!sponsored||t.license_scope==='commercial_sponsored');
};

// Episodes come from the authored plan: titles, descriptions, planned exceptions
// and the hand-written review notes ([timecode, text]) of each episode. The
// generator only spreads the notes over cut rounds and draws dates, cadence and
// A/B numbers.
const plan=JSON.parse(fs.readFileSync(path.join(__dirname,'history-episodes.json'),'utf8')).episodes;
const DAY=864e5,HOUR=36e5,clockMs=Date.parse(CLOCK),scheduleLimit=Date.parse('2026-12-15T00:00:00Z');
const isoMs=ms=>new Date(Math.round(ms/9e5)*9e5).toISOString().replace('.000Z','Z'); // releases: 15-minute grid
const isoMin=ms=>new Date(Math.round(ms/6e4)*6e4).toISOString().replace('.000Z','Z'); // notes: any minute
const between=(a,b)=>a+rnd()*(b-a);
// Notes are written between 09:00 and 21:59 in the studio's time zone: a day is
// drawn in [lo, hi], then a local time of day on it.
const localHours=(f=>ms=>{const [h,m]=f.format(new Date(ms)).split(':').map(Number);return h%24+m/60;})(
 new Intl.DateTimeFormat('en-GB',{timeZone:core.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
const workTime=(lo,hi)=>{
 for(let i=0;i<20;i++){
  let ms=between(lo,hi);ms+=(9+rnd()*12.95-localHours(ms))*HOUR;
  if(ms<lo)ms+=DAY;if(ms>hi)ms-=DAY;
  if(ms>=lo&&ms<=hi&&localHours(ms)>=9&&localHours(ms)<22)return ms;
 }
 throw new Error(`No working hours between ${new Date(lo).toISOString()} and ${new Date(hi).toISOString()}`);
};
const timeline=[];
const projects=[];
const coreIds=new Set(core.projects.map(p=>p.id));
for(const e of plan){
 if(e.skip)continue;
 const id=`ep-${e.slot}`,[y,m]=e.slot.slice(0,7).split('-').map(Number),second=e.slot.endsWith('b');
 if(coreIds.has(id))throw new Error('ID clash');
 let kickoff=e.kickoff?Date.parse(e.kickoff):Date.UTC(y,m-1,second?14+Math.floor(rnd()*12):1+Math.floor(rnd()*11),16+Math.floor(rnd()*6),rnd()<.5?0:30);
 let release;
 if(e.release)release=Date.parse(e.release);
 else {
  const d=new Date(kickoff+(6+Math.floor(rnd()*6)+(e.delay||0))*DAY);
  d.setUTCHours(15+Math.floor(rnd()*8),pick([0,0,15,30,45]),0,0);release=d.getTime();
 }
 const past=release<clockMs;
 // Planned work is authored before the clock even when its release is later.
 if(!past&&kickoff>clockMs-3*DAY)kickoff=clockMs-(3+Math.floor(rnd()*6))*DAY;
 const winEnd=Math.min(release-12*HOUR,clockMs-6*HOUR),span=winEnd-kickoff;
 if(span<2*DAY)throw new Error(`Edit window too short for ${id}`);
 // Hand-written notes in the order they were written, spread over one to three
 // cut rounds (at least two notes a round); a round lists its notes by timecode.
 if(!e.notes||e.notes.length<4||e.notes.length>8)throw new Error(`${id} needs 4-8 authored notes`);
 const rounds=Math.min(1+(rnd()<.75?1:0)+(rnd()<.35?1:0),Math.floor(e.notes.length/2));
 const cuts=[];let used=0;
 for(let r=0;r<rounds;r++){
  const start=kickoff+span*r/rounds,end=kickoff+span*(r+1)/rounds;
  const count=Math.floor(e.notes.length/rounds)+(r<e.notes.length%rounds?1:0);
  const chunk=e.notes.slice(used,used+=count).sort((a,b)=>a[0].localeCompare(b[0]));
  const notes=chunk.map(([timecode,text],k)=>{
   const at=workTime(start,start+(end-start)*.55),resolved=workTime(at+2*HOUR,end);
   return {id:`v${r+1}-n${k+1}`,timecode,text,at:isoMin(at),resolved_at:isoMin(resolved)};
  });
  cuts.push({id:`v${r+1}`,notes,thumbnails:[],keyframes:[],active_thumbnail:null,results:[]});
 }
 const sponsored=!!e.sponsored;
 // Music is chosen during the edit: it must be signed (and not revoked or
 // expired) at kickoff and still cleared at release.
 const pickable=t=>t.kind==='bgm'&&cleared(t,isoMs(kickoff),false)&&cleared(t,isoMs(release),sponsored);
 const usable=library.filter(t=>t.id.startsWith('bgm-h')&&pickable(t));
 const t=e.track?track(e.track):pick(usable.length?usable:[track('bgm-synth-12')]);
 if(e.track&&!cleared(t,isoMs(kickoff),false))throw new Error(`${id}: authored track not signed at kickoff`);
 const guest=e.guest?[{id:`guest-${e.slot}`,history:[{at:isoMs(kickoff-between(1,3)*DAY),status:'signed',reason:'Signed at guest intake.'}]}]:[];
 const description=e.description+(e.delay?` Release slipped ${e.delay} days because ${e.delay_reason}.`:'');
 const p={id,title:e.title,description,sponsored,visibility:'private',published_at:null,schedule:null,release_blockers:[],
  track_id:t.id,active_cut:cuts.at(-1).id,cuts,guest_releases:guest,overrides:[]};
 const active=cuts.at(-1);
 // What a clock earlier than CLOCK may know: when the project started and when
 // it was released, unlisted or pulled (scripts/history-at.cjs reads this).
 timeline.push({id,kickoff:isoMin(kickoff),released_at:past?isoMs(release):null,
  release_visibility:past?(e.unlisted?'unlisted':'public'):null,pulled_at:null});
 if(past&&e.pulled){ // Released, then taken down; the follow-up note is still open.
  if(!e.pulled_note)throw new Error(`${id}: a pulled episode needs its authored pulled_note`);
  const at=isoMin(workTime(release+1.5*DAY,release+2.5*DAY));timeline.at(-1).pulled_at=at;
  active.notes.push({id:`${active.id}-pulled`,timecode:e.pulled_note[0],text:e.pulled_note[1],at,resolved_at:null});
 } else if(past&&e.unlisted)p.visibility='unlisted';
 else if(past){p.visibility='public';p.published_at=isoMs(release);}
 else if(release<=scheduleLimit)p.schedule={at:isoMs(release),override:false};
 else active.notes[0].resolved_at=null; // Draft still in review at the clock.
 if(e.ab){ // Two candidates tested after release; the winner is the active thumbnail.
  if(!past)throw new Error(`A/B history needs a past release: ${id}`);
  active.thumbnails=['a','b'].map(s=>`${id}-thumb-${s}`);
  const base=.025+rnd()*.045;
  active.results=active.thumbnails.map((asset_id,k)=>({asset_id,ctr:Math.round((base+(k?rnd()*.03-.012:0))*1e4)/1e4,
   retention:Math.round((.35+rnd()*.3)*1e3)/1e3,at:isoMs(release+between(3,8)*DAY)}));
  active.active_thumbnail=active.results.reduce((a,b)=>b.ctr>a.ctr?b:a).asset_id;
 }
 projects.push(p);
}
// Curated history that exercises the approved release semantics on past data.
const byId=id=>projects.find(p=>p.id===id);
{ // Guest withdrew, then re-signed before release (status values: signed / withdrawn).
 const p=byId('ep-2025-06a');p.guest_releases=[{id:'guest-2025-06a',history:[
  {at:'2025-06-02T16:00:00Z',status:'signed',reason:'Signed at guest intake.'},
  {at:'2025-06-08T19:30:00Z',status:'withdrawn',reason:'Guest asked to blur a whiteboard.'},
  {at:'2025-06-11T18:00:00Z',status:'signed',reason:'Re-signed after the blur was added.'}]}];
}
{ // Guest withdrew after release: the release stays public; a current audit shows the blocker.
 const p=byId('ep-2025-10b');p.guest_releases=[{id:'guest-2025-10b',history:[
  {at:'2025-10-17T16:00:00Z',status:'signed',reason:'Signed at guest intake.'},
  {at:'2025-11-03T21:00:00Z',status:'withdrawn',reason:'Guest changed employers and withdrew consent.'}]}];
}
{ // Explicit override with recorded actor, time, intended transition and blockers.
 const p=byId('ep-2025-11a'),c=p.cuts.at(-1),n=c.notes.find(n=>n.text.startsWith('Caption on the sponsor read'));
 if(!n)throw new Error('ep-2025-11a: the caption note must be in the last cut');
 n.resolved_at=plus(p.published_at,3,20);
 p.overrides=[{actor:core.owner_person_id,at:p.published_at,reason:'Time-sensitive launch; caption fix shipped after release.',
  intended_transition:{visibility:'public',scheduled_at:null},
  blockers:[{code:'unresolved_note',target_id:n.id,message:`${n.timecode} ${n.text}`}]}];
}
const seed={account_id:core.account_id,owner_person_id:core.owner_person_id,timezone:core.timezone,
 projects:[...projects,...core.projects.map(p=>structuredClone(p))],library};
require('../plugin.cjs').validateSeed({virtual_now:CLOCK,binding:{accounts:[{app_id:'cutroom',account_id:core.account_id,owner_person_id:core.owner_person_id}]}},seed);

// Real history A/B thumbnails (assets/<asset_id>.jpg, downloaded from Wikimedia Commons) join the package images.
const photoManifest=JSON.parse(fs.readFileSync(path.join(root,'evidence/photos-manifest.json'),'utf8'));
const photoById=new Map(photoManifest.assets.map(a=>[a.asset_id,a]));
const template=catalog.assets[0];
const historyAssets=projects.flatMap(p=>p.cuts.flatMap(c=>c.thumbnails.map(asset_id=>{
 const meta=photoById.get(asset_id);
 if(!meta)throw new Error(`Missing photo manifest entry for history asset ${asset_id}`);
 const file=meta.path,bytes=fs.readFileSync(path.join(root,file));
 return {...structuredClone(template),asset_id,subjects:[{...template.subjects[0],object_id:p.id}],
  mime_type:'image/jpeg',
  storage:{adapter:'storage.file',path:file,packaging:'bundled'},
  integrity:{bytes:bytes.length,sha256:require('node:crypto').createHash('sha256').update(bytes).digest('hex')},
  provenance:{dataset_id:DATASET_ID,source_ids:['wikimedia-commons-photos']},
  presentation:{alt_text:`Thumbnail candidate ${asset_id.slice(-1).toUpperCase()} for "${p.title}": ${meta.description}`},
  media:{image:{width:meta.width,height:meta.height}}};
})));
const historyCatalog={...catalog,catalog_id:'cutroom-history-assets',
 assets:[...catalog.assets.map(a=>({...a,provenance:{...a.provenance,dataset_id:DATASET_ID}})),...historyAssets]};
const counts={planned_slots:plan.length,skipped:plan.filter(e=>e.skip).length,delayed:plan.filter(e=>e.delay).length,
 unlisted:plan.filter(e=>e.unlisted).length,pulled:plan.filter(e=>e.pulled).length,ab_tested:plan.filter(e=>e.ab).length};
const syntheticSource={source_id:'synthetic',kind:'synthetic',
 description:'All 51 projects (titles, descriptions, cuts, timecoded review notes, guest release logs, A/B telemetry, schedules) and all 39 library items (music tracks, B-roll and transcripts) are authored synthetic records, 2025-01..2026-12, within the approved synthetic scope (proposals/environment/cutroom.md: "All records and media are synthetic"; "No external collection").',
 uri:null,license:'MIT',usage:'permitted',collection:null,
 generation:{method:'authored synthetic studio records within the approved synthetic scope; no field is copied from a collected page',tool:'apps/cutroom/scripts/build-history.cjs',tool_version:'4.0.0',seed:SEED,
  parameters:{window_start:'2025-01-01',window_end:'2026-12-31',timezone:core.timezone,clock:CLOCK,
   plan:'apps/cutroom/scripts/history-episodes.json',images:'apps/cutroom/evidence/photos-manifest.json',
   notes:'hand-written per episode in the plan (4-8 each, with timecodes); dated between 09:00 and 21:59 local time',
   cadence:'up to two planned episodes a month on varying days; release 6-11 days after kickoff at varying times, plus authored delays',
   exceptions:counts,
   load_clock:{default_virtual_now:CLOCK,minimum_virtual_now:minimumClock(seed),
    any_clock:'apps/cutroom/scripts/history-at.cjs seedAt(virtual_now) (or history-bundle.cjs loadSeedArgs({virtual_now})) gives the dataset as known at any clock from 2025-01-01T00:00:00Z: later projects, notes, results, signings and releases are left out, using datasets/history/timeline.json.',
    rule:'env.load_seed rejects (invalid_seed) a virtual_now earlier than any stored past fact (published_at, note at/resolved_at, A/B result at, guest and license history, override at). Schedules and license expiries are plans and may point forward.'}}}};
const realSources=[
 {source_id:'wikimedia-commons-photos',kind:'collected',description:'48 permissively licensed Wikimedia Commons photographs used as thumbnails and keyframes (24 core + 24 history A/B thumbnails), with exact URLs, licences, and SHA-256 hashes in evidence/photos-manifest.json. The 33 Content-page frames for episodes without a thumbnail are local GUI files, recorded in evidence/frames-manifest.json (collected 2026-12-16).',
  uri:'https://commons.wikimedia.org/',license:'CC0 / Public Domain / CC BY / CC BY-SA',usage:'permitted',
  collection:{method:'Wikimedia Commons API, licence filter, 16:9 crop, and visual inspection of every photo against its episode and review note',collected_at:'2026-12-14T21:30:00Z'},generation:null}
];
const dataset={schema_version:'pale.dataset.v1',dataset_id:DATASET_ID,version:'4.0.0',
 description:'CutRoom delivery evaluation dataset covering 2025-01-01 through 2026-12-31. Every project and library record is synthetic, within the approved synthetic scope; the pictures are real Wikimedia Commons photographs (48 MCP assets plus 33 local GUI frames). See evidence/coverage.md and evidence/data/record-kinds.md.',
 record_source_ids:['synthetic'],
 sources:[syntheticSource,...realSources],transformations:[],
 expected_counts:{records:seed.projects.length,assets:historyCatalog.assets.length},
 quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'reject'},
 review:{status:'pending',reviewer:null,notes:'Awaiting a visual and provenance sign-off by a reader other than the commit author. Contributor self-checks (not a sign-off): contact sheets of all 48 assets and 33 frames, keyframe notes checked against their photos, licences and SHA-256 hashes in evidence/photos-manifest.json and evidence/frames-manifest.json.'}};
write('seed.json',seed);
write('dataset.json',dataset);
write('assets.catalog.json',historyCatalog);
write('binding.json',{people:[{person_id:core.owner_person_id,name:'Quinn Vale'}],
 accounts:[{app_id:'cutroom',account_id:core.account_id,owner_person_id:core.owner_person_id}],objects:{cutroom:seed.projects.map(p=>p.id)}});
// Per project: created_at (its kickoff or its first stored fact, whichever is
// earlier) and the release facts the stored records cannot date on their own.
const firstFact=p=>require('../plugin.cjs').pastFacts({projects:[p],library:[]}).map(x=>x.at).sort((a,b)=>Date.parse(a)-Date.parse(b))[0];
const earliest=(...xs)=>xs.filter(Boolean).sort((a,b)=>Date.parse(a)-Date.parse(b))[0];
write('timeline.json',{about:'When each project of seed.json started and was released, unlisted or pulled. Read by scripts/history-at.cjs to load the dataset at a clock before default_virtual_now; not part of the App seed.',
 default_virtual_now:CLOCK,projects:seed.projects.map(p=>{
  const t=timeline.find(x=>x.id===p.id);
  return {id:p.id,created_at:earliest(t?.kickoff,firstFact(p)),released_at:t?t.released_at:p.published_at,
   release_visibility:t?t.release_visibility:(p.published_at?'public':null),pulled_at:t?t.pulled_at:null};
 })});
console.log(`wrote ${seed.projects.length} projects, ${library.length} library items and ${historyAssets.length} history images to ${path.relative(process.cwd(),out)}`);

