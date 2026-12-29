'use strict';
// The delivery dataset as it was known at an earlier clock, so a Task can start
// anywhere in 2025-01-01..2026-12-31 instead of only at the default clock.
//   const {seedAt}=require('apps/cutroom/scripts/history-at.cjs');
//   const {data,catalog,binding,dataset}=seedAt('2025-06-01T00:00:00Z');
//   node apps/cutroom/scripts/history-at.cjs 2025-06-01T00:00:00Z [out.json]
//
// Rules, applied to datasets/history/seed.json with datasets/history/timeline.json:
// - A project exists once it was created (its kickoff or first stored fact).
// - Notes written later are left out; a note resolved later is open.
// - A/B results recorded later are left out; the active thumbnail is the best
//   result so far, else the first candidate once released, else none.
// - Guest and music history entries recorded later are left out. A guest with no
//   entry yet is left out; a track whose signing is later is left out.
// - Overrides recorded later are left out.
// - A release (public, unlisted, later pulled) counts from its recorded time.
//   A project released after the clock is private. It keeps a schedule for that
//   release only when the release would clear on the data known at the clock;
//   otherwise it is a draft with no schedule.
// At or after the default clock the committed seed is returned unchanged.
const fs=require('node:fs'),path=require('node:path');
const app=require('../plugin.cjs');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'datasets/history');
const json=file=>JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
const time=Date.parse;
const WINDOW_START='2025-01-01T00:00:00Z',WINDOW_END='2026-12-31T23:59:59Z';

function truncate(seed,timeline,clock){
  const now=time(clock),known=at=>at&&time(at)<=now;
  const data=structuredClone(seed);
  const library=data.library.filter(t=>{
    const signed=t.history.find(h=>h.status==='active');
    return !signed||known(signed.at);
  });
  for(const t of library)t.history=t.history.filter(h=>known(h.at));
  const projects=[];
  for(const p of data.projects){
    const line=timeline.find(x=>x.id===p.id);
    if(!line)throw new Error(`timeline.json has no entry for ${p.id}`);
    if(!known(line.created_at))continue;
    for(const c of p.cuts){
      c.notes=c.notes.filter(n=>known(n.at));
      for(const n of c.notes)if(!known(n.resolved_at))n.resolved_at=null;
      c.results=c.results.filter(r=>known(r.at));
    }
    p.guest_releases=p.guest_releases.map(g=>({...g,history:g.history.filter(h=>known(h.at))})).filter(g=>g.history.length);
    p.overrides=p.overrides.filter(o=>known(o.at));
    const released=known(line.released_at),pulled=known(line.pulled_at);
    const planned=p.schedule?.at??(released?null:line.released_at);
    if(released){
      p.visibility=pulled?'private':line.release_visibility;
      p.published_at=!pulled&&line.release_visibility==='public'?line.released_at:null;
      p.schedule=null;
    } else {
      p.visibility='private';p.published_at=null;p.schedule=null;p.release_blockers=[];
    }
    for(const c of p.cuts){
      const best=c.results.length?c.results.reduce((a,b)=>b.ctr>a.ctr?b:a).asset_id:null;
      c.active_thumbnail=best??(released&&c.thumbnails.length?c.thumbnails[0]:null);
    }
    projects.push({p,planned:!released&&planned&&time(planned)>now?planned:null});
  }
  data.library=library;
  data.projects=projects.map(x=>x.p);
  const ids=new Set(library.map(t=>t.id));
  for(const p of data.projects)
    if(!ids.has(p.track_id))throw new Error(`${p.id} uses ${p.track_id}, which is not signed at ${clock}`);
  // A schedule is kept only when the release clears on what is known now.
  const ctx={virtual_now:clock,binding:{accounts:[]},run_id:'history-at'};
  for(const {p,planned} of projects){
    if(!planned)continue;
    const check=app.handleTool({...ctx,virtual_now:planned},data,'cutroom.projects.audit_clearance',{id:p.id}).result;
    if(check.cleared)p.schedule={at:planned,override:false};
  }
  return data;
}

function seedAt(clock){
  const now=time(clock);
  if(Number.isNaN(now))throw new Error(`Not a time: ${clock}`);
  if(now<time(WINDOW_START)||now>time(WINDOW_END))throw new Error(`The dataset covers ${WINDOW_START} to ${WINDOW_END}; got ${clock}`);
  const seed=json('seed.json'),line=json('timeline.json'),catalog=json('assets.catalog.json');
  const dataset=json('dataset.json'),binding=json('binding.json');
  const data=now>=time(line.default_virtual_now)?seed:truncate(seed,line.projects,clock);
  if(data===seed)return {data,catalog,binding,dataset,virtual_now:clock};
  const kept=new Set(data.projects.map(p=>p.id));
  const refs=new Set(app.assetReferences(data).map(r=>r.asset_id));
  const assets=catalog.assets.filter(a=>refs.has(a.asset_id)&&a.subjects.every(s=>kept.has(s.object_id)));
  const out={
    data,
    catalog:{...catalog,assets},
    binding:{...binding,objects:{cutroom:data.projects.map(p=>p.id)}},
    dataset:{...dataset,expected_counts:{records:data.projects.length,assets:assets.length},
      transformations:[...dataset.transformations,`Truncated to the records known at ${clock} by apps/cutroom/scripts/history-at.cjs.`]},
    virtual_now:clock};
  app.validateSeed({virtual_now:clock,binding:out.binding},data);
  return out;
}

module.exports={seedAt,truncate,WINDOW_START,WINDOW_END};

if(require.main===module){
  const [clock,file]=process.argv.slice(2);
  if(!clock){console.error('usage: node history-at.cjs <virtual_now> [out.json]');process.exit(2);}
  const out=seedAt(clock),text=JSON.stringify(out,null,2)+'\n';
  if(file)fs.writeFileSync(file,text);else process.stdout.write(text);
  if(file)console.error(`${clock}: ${out.data.projects.length} projects, ${out.catalog.assets.length} images -> ${file}`);
}
