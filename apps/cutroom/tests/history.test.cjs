'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const app=require('../plugin.cjs');
const {coverage}=require('../scripts/coverage.cjs');
const root=path.resolve(__dirname,'..');
const seed=require('../datasets/history/seed.json');
const binding=require('../datasets/history/binding.json');
const clock=require('../fixtures/clock.json').initial_time;
const call=(at,op,args={})=>app.handleTool({virtual_now:at,binding,run_id:'history'},structuredClone(seed),'cutroom.'+op,args).result;
const project=(at,id)=>call(at,'projects.get',{id}).item;

test('delivery dataset is a valid seed that covers every month of 2025-2026',()=>{
  app.validateSeed({virtual_now:clock,binding},seed);
  const r=coverage(seed,{clock});
  assert.deepEqual(r.window,['2025-01-01','2026-12-31']);
  assert.equal(r.outside_window,0);assert.equal(r.invalid,0);
  assert.deepEqual(r.months_without_records,[]);
  assert.equal(r.earliest.slice(0,7),'2025-01');assert.equal(r.latest.slice(0,7),'2026-12');
  assert.ok(r.distinct_dates>=300,`distinct dates ${r.distinct_dates}`);
  const dataset=require('../datasets/history/dataset.json');
  assert.equal(dataset.expected_counts.records,seed.projects.length);
  assert.ok(dataset.sources[0].kind==='synthetic'&&dataset.sources[0].generation.seed===239);
  assert.ok(dataset.sources.some(s=>s.kind==='collected'),'history dataset includes real collected sources');
});

test('committed coverage report matches the committed seed',()=>{
  const report=JSON.parse(fs.readFileSync(path.join(root,'evidence/coverage.json'),'utf8'));
  const sha=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'datasets/history/seed.json'))).digest('hex');
  assert.equal(report.sha256,sha);
  const {input,sha256,...rest}=report;
  assert.deepEqual(rest,JSON.parse(JSON.stringify(coverage(seed,{clock}))));
});

test('no stored past fact is dated after the clock; only schedules and expiries point forward',()=>{
  const {events}=require('../scripts/coverage.cjs');
  const late=events(seed).filter(e=>Date.parse(e.at)>Date.parse(clock));
  assert.ok(late.length>0);
  assert.deepEqual([...new Set(late.map(e=>e.field))].sort(),['expires_at','schedule.at']);
});

test('the full history seed cannot be loaded at a clock earlier than its minimum (use seedAt instead)',()=>{
  const rule=require('../datasets/history/dataset.json').sources[0].generation.parameters.load_clock;
  const latest=app.pastFacts(seed).map(x=>x.at).sort((a,b)=>Date.parse(a)-Date.parse(b)).at(-1);
  assert.equal(rule.minimum_virtual_now,latest);
  assert.equal(rule.default_virtual_now,clock);
  assert.ok(Date.parse(latest)<=Date.parse(clock));
  const second=new Date(Date.parse(latest)-1000).toISOString().replace('.000Z','Z');
  for(const early of ['2025-06-01T00:00:00Z',second])
    assert.throws(()=>app.validateSeed({virtual_now:early,binding},seed),{code:'invalid_seed',message:/dated after the clock/});
  app.validateSeed({virtual_now:latest,binding},seed);
  app.validateSeed({virtual_now:clock,binding},seed);
  app.validateSeed({virtual_now:'2026-12-31T23:59:59Z',binding},seed);
});

test('every historical release was cleared at its own release time unless it carries an override',()=>{
  for(const p of seed.projects.filter(p=>p.published_at)){
    const check=call(p.published_at,'projects.audit_clearance',{id:p.id});
    if(p.overrides.length){
      assert.equal(check.cleared,false);
      const o=p.overrides[0];
      assert.equal(o.actor,seed.owner_person_id);assert.equal(o.at,p.published_at);
      assert.deepEqual(o.intended_transition,{visibility:'public',scheduled_at:null});
      assert.deepEqual(o.blockers,check.blockers);
    } else assert.equal(check.cleared,true,p.id);
  }
});

test('later revocations and withdrawals leave past releases public but add audit blockers',()=>{
  const music=project(clock,'ep-2025-08b');
  assert.equal(music.visibility,'public');
  assert.deepEqual(call(clock,'projects.audit_clearance',{id:'ep-2025-08b'}).blockers.map(b=>b.code),['invalid_license']);
  const guest=project(clock,'ep-2025-10b');
  assert.equal(guest.visibility,'public');
  assert.deepEqual(call(clock,'projects.audit_clearance',{id:'ep-2025-10b'}).blockers.map(b=>b.code),['missing_guest_release']);
  // Withdrawn then re-signed before release: cleared at release.
  const resign=seed.projects.find(p=>p.id==='ep-2025-06a');
  assert.deepEqual(resign.guest_releases[0].history.map(h=>h.status),['signed','withdrawn','signed']);
  assert.equal(call(resign.published_at,'projects.audit_clearance',{id:resign.id}).cleared,true);
  assert.equal(call('2025-06-09T00:00:00Z','projects.audit_clearance',{id:resign.id}).blockers.at(-1).code,'missing_guest_release');
});

test('planned releases become public on read at their instant without a write',()=>{
  for(const p of seed.projects.filter(p=>p.schedule)){
    assert.equal(project(clock,p.id).visibility,'private');
    const out=app.handleTool({virtual_now:p.schedule.at,binding,run_id:'history'},structuredClone(seed),'cutroom.projects.get',{id:p.id});
    assert.equal(out.result.item.visibility,'public');
    assert.equal(out.result.item.published_at,p.schedule.at);
    assert.deepEqual(out.data,seed);
  }
  assert.ok(seed.projects.some(p=>p.schedule&&p.schedule.at.startsWith('2026-12')));
});

test('history notes are the hand-written notes of each episode, with their own timecodes',()=>{
  const plan=require('../scripts/history-episodes.json').episodes.filter(e=>!e.skip);
  for(const e of plan){
    const p=seed.projects.find(p=>p.id===`ep-${e.slot}`);
    const stored=p.cuts.flatMap(c=>c.notes).filter(n=>!n.id.endsWith('-pulled')).map(n=>[n.timecode,n.text]);
    assert.ok(e.notes.length>=4&&e.notes.length<=8,`${e.slot}: ${e.notes.length} notes`);
    assert.deepEqual(stored.slice().sort(),e.notes.slice().sort(),e.slot);
    for(const c of p.cuts)assert.deepEqual(c.notes.filter(n=>!n.id.endsWith('-pulled')).map(n=>n.timecode),
      c.notes.filter(n=>!n.id.endsWith('-pulled')).map(n=>n.timecode).sort(),`${p.id}/${c.id} lists notes by timecode`);
  }
  const notes=seed.projects.flatMap(p=>p.cuts.flatMap(c=>c.notes));
  assert.equal(new Set(notes.map(n=>n.text)).size,notes.length,'every note text is distinct');
  // Written and resolved between 09:00 and 21:59 local time, at any minute.
  const hour=(f=>at=>Number(f.format(new Date(at)))%24)(new Intl.DateTimeFormat('en-GB',{timeZone:seed.timezone,hour:'2-digit',hourCycle:'h23'}));
  const history=seed.projects.filter(p=>p.id.startsWith('ep-')).flatMap(p=>p.cuts.flatMap(c=>c.notes));
  for(const n of history)for(const at of [n.at,n.resolved_at].filter(Boolean))
    assert.ok(hour(at)>=9&&hour(at)<22,`${n.id} at ${at}`);
  assert.ok(new Set(history.map(n=>n.at.slice(14,16))).size>=40,'note minutes are not on a 15-minute grid');
  for(const n of notes)if(n.resolved_at)assert.ok(Date.parse(n.resolved_at)>Date.parse(n.at),n.id);
});

test('the dataset loads coherently at any clock in 2025-01-01..2026-12-31',()=>{
  const {seedAt}=require('../scripts/history-at.cjs');
  const timeline=require('../datasets/history/timeline.json').projects;
  const start=Date.parse('2025-01-01T00:00:00Z'),end=Date.parse('2026-12-31T23:59:59Z');
  let previous=-1;
  for(let t=start;t<=end;t+=3.3*864e5){
    const at=new Date(t).toISOString().replace(/\.\d+Z$/,'Z'),out=seedAt(at),data=out.data;
    app.validateSeed({virtual_now:at,binding:out.binding},data);
    assert.ok(app.pastFacts(data).every(x=>Date.parse(x.at)<=t),at);
    assert.ok(data.projects.length>=previous,'projects only accumulate');previous=data.projects.length;
    assert.deepEqual(out.binding.objects.cutroom,data.projects.map(p=>p.id));
    assert.equal(out.dataset.expected_counts.records,data.projects.length);
    assert.equal(out.dataset.expected_counts.assets,out.catalog.assets.length);
    const owners=new Set(data.projects.map(p=>p.id));
    assert.ok(out.catalog.assets.every(a=>owners.has(a.subjects[0].object_id)),at);
    for(const p of data.projects){
      const line=timeline.find(x=>x.id===p.id);
      assert.ok(Date.parse(line.created_at)<=t);
      // After the default clock the full seed loads as is; a schedule already due
      // there settles on read (tested in "planned releases become public…").
      if(p.schedule&&t<Date.parse(clock)){
        assert.ok(Date.parse(p.schedule.at)>t);
        // A kept schedule is one that would release on what is known now.
        const out2=app.handleTool({virtual_now:p.schedule.at,binding:out.binding,run_id:'h'},structuredClone(data),'cutroom.projects.get',{id:p.id});
        assert.equal(out2.result.item.visibility,'public',`${at} ${p.id}`);
        assert.equal(out2.result.item.schedule,null);
      }
      for(const c of p.cuts)if(c.active_thumbnail)assert.ok(c.thumbnails.includes(c.active_thumbnail));
    }
  }
  // The clocks the review tried, and the edges of the window.
  const count=at=>seedAt(at).data.projects.length;
  assert.equal(count('2025-01-01T00:00:00Z'),0);
  assert.ok(count('2025-06-01T00:00:00Z')>0&&count('2026-01-01T00:00:00Z')>count('2025-06-01T00:00:00Z'));
  assert.ok(count('2026-06-15T00:00:00Z')<seed.projects.length);
  assert.deepEqual(seedAt(clock).data,seed);
  assert.deepEqual(seedAt('2026-12-31T23:59:59Z').data,seed);
  assert.throws(()=>seedAt('2024-12-31T23:59:59Z'),/covers/);
  // A release, unlisting or take-down counts only from its own time.
  const pulled=timeline.find(x=>x.pulled_at),before=at=>seedAt(at).data.projects.find(p=>p.id===pulled.id);
  const mid=new Date((Date.parse(pulled.released_at)+Date.parse(pulled.pulled_at))/2).toISOString();
  assert.equal(before(mid).visibility,'public');assert.equal(before(mid).published_at,pulled.released_at);
  assert.equal(before(pulled.pulled_at).visibility,'private');
  const unlisted=timeline.find(x=>x.release_visibility==='unlisted');
  const just=new Date(Date.parse(unlisted.released_at)-60e3).toISOString();
  assert.equal(seedAt(just).data.projects.find(p=>p.id===unlisted.id).visibility,'private');
  assert.equal(seedAt(unlisted.released_at).data.projects.find(p=>p.id===unlisted.id).visibility,'unlisted');
  // A guest withdrawal after release is not known before it happens.
  const guestAudit=at=>app.handleTool({virtual_now:at,binding,run_id:'h'},seedAt(at).data,'cutroom.projects.audit_clearance',{id:'ep-2025-10b'}).result;
  assert.equal(guestAudit('2025-11-01T00:00:00Z').cleared,true);
  assert.equal(guestAudit('2025-11-04T00:00:00Z').blockers[0].code,'missing_guest_release');
});

test('history is varied: descriptions, cadence and planned exceptions',()=>{
  const notes=seed.projects.flatMap(p=>p.cuts.flatMap(c=>c.notes));
  assert.equal(new Set(seed.projects.map(p=>p.description)).size,seed.projects.length);
  const released=seed.projects.filter(p=>p.published_at).map(p=>p.published_at);
  assert.ok(new Set(released.map(r=>r.slice(8,10))).size>=15,'releases fall on many days of the month');
  assert.ok(new Set(released.map(r=>r.slice(11,16))).size>=10,'releases happen at many times of day');
  assert.ok(new Set(notes.map(n=>n.at.slice(8,10))).size>=25,'notes are written on most days of the month');
  const plan=require('../scripts/history-episodes.json').episodes;
  const ids=new Set(seed.projects.map(p=>p.id));
  for(const e of plan.filter(e=>e.skip))assert.ok(!ids.has(`ep-${e.slot}`),`skipped ${e.slot}`);
  const byId=id=>seed.projects.find(p=>p.id===id);
  for(const e of plan.filter(e=>e.unlisted))assert.equal(byId(`ep-${e.slot}`).visibility,'unlisted');
  for(const e of plan.filter(e=>e.pulled)){
    const p=byId(`ep-${e.slot}`);
    assert.equal(p.visibility,'private');assert.equal(p.published_at,null);
    assert.ok(p.cuts.at(-1).notes.some(n=>n.resolved_at===null&&/^Pulled after release/.test(n.text)));
  }
  for(const e of plan.filter(e=>e.delay))assert.match(byId(`ep-${e.slot}`).description,new RegExp(`slipped ${e.delay} days`));
});

test('A/B history spans the window on real thumbnails, and the winner is the active thumbnail',()=>{
  const catalog=require('../datasets/history/assets.catalog.json').assets;
  const rows=seed.projects.filter(p=>p.id.startsWith('ep-')).flatMap(p=>p.cuts.flatMap(c=>c.results.map(r=>({p,c,r}))));
  const months=new Set(rows.map(x=>x.r.at.slice(0,7)));
  assert.ok(rows.length>=20,`rows ${rows.length}`);
  assert.ok([...months].some(m=>m<'2025-07')&&[...months].some(m=>m>'2026-08'),[...months].join(','));
  for(const {p,c,r} of rows){
    assert.ok(c.thumbnails.includes(r.asset_id));
    assert.ok(Date.parse(r.at)>Date.parse(p.published_at)&&Date.parse(r.at)<=Date.parse(clock));
    const best=c.results.reduce((a,b)=>b.ctr>a.ctr?b:a);
    assert.equal(c.active_thumbnail,best.asset_id);
    const asset=catalog.find(a=>a.asset_id===r.asset_id);
    const bytes=fs.readFileSync(path.join(root,asset.storage.path));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),asset.integrity.sha256);
    assert.equal(asset.subjects[0].object_id,p.id);
  }
  const {historyBundle}=require('../scripts/history-bundle.cjs');
  const b=historyBundle();
  assert.equal(Object.keys(b.blobs).length,b.dataset.expected_counts.assets);
  assert.ok(Object.values(b.blobs).reduce((n,x)=>n+Buffer.from(x,'base64').length,0)<=1024*1024);
});

test('music search respects license expiry across the window',()=>{
  const active=at=>call(at,'library.search',{kind:'bgm',active:true}).items.map(t=>t.id);
  assert.ok(active('2025-08-31T23:59:59Z').includes('bgm-h04'));
  assert.ok(!active('2025-09-01T00:00:00Z').includes('bgm-h04'));
  assert.ok(active('2025-09-18T15:59:59Z').includes('bgm-h06'));
  assert.ok(!active('2025-09-18T16:00:00Z').includes('bgm-h06'));
});
