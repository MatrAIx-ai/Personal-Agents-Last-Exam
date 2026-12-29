'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../plugin.cjs');
const initial = require('../fixtures/clock.json').initial_time;
const release = '2026-11-24T20:00:00Z';
function fixture() {
  const ctx = {virtual_now:initial,binding:require('../fixtures/binding.json'),run_id:'test'};
  let data=structuredClone(require('../fixtures/minimal.json'));
  return {
    ctx, snapshot:()=>structuredClone(data),
    call(op,args={}) {
      const out=app.handleTool(ctx,structuredClone(data),'cutroom.'+op,args);
      app.validateSeed(ctx,out.data);
      if(require('../tools.json').find(t=>t.name==='cutroom.'+op).read_only) assert.deepEqual(out.data,data);
      data=out.data;return out.result;
    },
    // Mirrors runtime env.apply_event: handler and validation see the event's
    // time; on any failure neither data nor the clock changes.
    event(at,op,payload) {
      const next={...ctx,virtual_now:at};
      const out=app.applyEvent(next,structuredClone(data),{at,operation:'cutroom.'+op,payload});
      app.validateSeed(next,out);data=out;ctx.virtual_now=at;
    },
    rejects(at,op,payload,code='invalid_event') {
      const before=structuredClone(data),clock=ctx.virtual_now;
      assert.throws(()=>this.event(at,op,payload),{code},`${op} ${JSON.stringify(payload)}`);
      assert.deepEqual(data,before);assert.equal(ctx.virtual_now,clock);
    },
  };
}
const revoke=(f,at)=>f.event(at,'license.revoke',{project_id:'ep15',resource_id:'bgm-synth-11',status:'revoked',reason:'License withdrawn'});
test('public release is blocked by both active-cut notes and the restricted track',()=>{
  const f=fixture(), before=f.snapshot();
  assert.deepEqual(f.call('projects.audit_clearance',{id:'ep14'}).blockers.map(b=>[b.code,b.target_id]),
    [['unresolved_note','benchmark'],['unresolved_note','screen'],['invalid_license','bgm-lofi-07']]);
  assert.throws(()=>f.call('projects.set_visibility',{id:'ep14',visibility:'public'}),{code:'clearance_blocked'});
  assert.deepEqual(f.snapshot(),before);
});
test('music search includes exact BPM and expiry boundaries; a swap fixes just the music blocker',()=>{
  const f=fixture();
  const search=max_bpm=>f.call('library.search',{kind:'bgm',mood:'upbeat',active:true,max_bpm,license_scope:'commercial_sponsored'}).items.map(t=>t.id);
  assert.deepEqual(search(115),['bgm-fast','bgm-synth-11','bgm-synth-12']);
  assert.deepEqual(search(114),['bgm-synth-11','bgm-synth-12']);
  assert.throws(()=>f.call('projects.schedule_release',{id:'ep15',at:'2026-11-25T00:00:01Z'}),{code:'clearance_blocked'});
  assert.equal(f.call('projects.schedule_release',{id:'ep15',at:'2026-11-25T00:00:00Z'}).item.schedule.at,'2026-11-25T00:00:00Z');
  const peer=f.call('projects.get',{id:'ep15'}).item;
  f.call('projects.assign_track',{id:'ep14',track_id:'bgm-synth-12'});
  assert.deepEqual(f.call('projects.get',{id:'ep15'}).item,peer);
  assert.deepEqual(f.call('projects.audit_clearance',{id:'ep14'}).blockers.map(b=>b.target_id),['benchmark','screen']);
});
test('release derives at the scheduled instant; a later revocation leaves it public',()=>{
  const f=fixture();
  f.call('projects.schedule_release',{id:'ep15',at:release});
  const before=f.snapshot();
  f.ctx.virtual_now=release;
  assert.equal(f.call('projects.get',{id:'ep15'}).item.published_at,release);
  assert.deepEqual(f.snapshot(),before);
  revoke(f,'2026-11-24T20:00:01Z');
  assert.equal(f.call('projects.get',{id:'ep15'}).item.visibility,'public');
  assert.equal(f.call('projects.audit_clearance',{id:'ep15'}).blockers[0].code,'invalid_license');
});
test('revocation before or exactly at release keeps it private and reports why',()=>{
  for(const at of ['2026-11-23T20:00:00Z',release]){
    const f=fixture();
    f.call('projects.schedule_release',{id:'ep15',at:release});
    revoke(f,at);f.ctx.virtual_now=release;
    const {item}=f.call('projects.get',{id:'ep15'});
    assert.equal(item.visibility,'private');
    assert.equal(item.release_blockers[0].code,'invalid_license');
  }
});
test('guest withdrawal and re-sign, independent overrides, and candidate ownership',()=>{
  const f=fixture(), before=f.snapshot();
  assert.throws(()=>f.call('projects.set_thumbnail',{id:'ep14',cut_id:'v2',asset_id:'thumb-b'}),{code:'not_found'});
  assert.deepEqual(f.snapshot(),before);
  const {item}=f.call('projects.set_thumbnail',{id:'ep14',cut_id:'v3',asset_id:'thumb-b'});
  assert.equal(item.cuts[1].active_thumbnail,'thumb-b');
  assert.deepEqual(item.cuts[0],before.projects[0].cuts[0]);
  assert.equal(item.visibility,'private');
  for(const status of ['withdrawn','signed']){
    f.event(initial,'license.revoke',{project_id:'ep14',resource_id:'guest-ep14',status,reason:'Guest decision'});
    assert.equal(f.call('projects.audit_clearance',{id:'ep14'}).blockers.some(b=>b.code==='missing_guest_release'),status==='withdrawn');
  }
  const override=f.call('projects.override_release',{id:'ep14',at:release,reason:'Internal simulated review'}).item.overrides[0];
  assert.deepEqual([override.actor,override.at,override.intended_transition.scheduled_at,override.blockers.length],
    ['person-editor',initial,release,3]);
  f.ctx.virtual_now=release;
  assert.equal(f.call('projects.get',{id:'ep14'}).item.visibility,'public');
});
test('every event type rejects unknown or mismatched targets without changing data or clock',()=>{
  const f=fixture(), at='2026-11-20T18:00:00Z', reason='Synthetic rejection probe';
  const revoke=(project_id,resource_id,status)=>f.rejects(at,'license.revoke',{project_id,resource_id,status,reason});
  revoke('ep-missing','bgm-lofi-07','revoked');      // unknown project
  revoke('ep14','bgm-missing','revoked');            // unknown resource
  revoke('ep14','bgm-synth-11','revoked');           // track assigned to another project
  revoke('ep14','bgm-lofi-07','withdrawn');          // music only accepts revoked
  revoke('ep14','guest-ep14','revoked');             // guests accept withdrawn/signed only
  revoke('ep15','guest-ep14','withdrawn');           // another project's guest release
  const note=(project_id,cut_id,note_id)=>f.rejects(at,'cut.add_note',{project_id,cut_id,note_id,timecode:'01:02',text:'Probe'});
  note('ep-missing','v3','probe');                   // unknown project
  note('ep14','v9','probe');                         // unknown cut
  note('ep15','v3','probe');                         // cut of another project
  note('ep14','v3','benchmark');                     // duplicate note ID
  const ab=(project_id,cut_id,asset_id)=>f.rejects(at,'ab_test.update',{project_id,cut_id,asset_id,ctr:0.05,retention:0.4});
  ab('ep-missing','v3','thumb-b');                   // unknown project
  ab('ep14','v9','thumb-b');                         // unknown cut
  ab('ep14','v2','thumb-b');                         // thumbnail of another cut
  ab('ep14','v3','ep15-thumb-a');                    // thumbnail of another project
  ab('ep14','v3','keyframe-0845');                   // a keyframe is not a candidate
  ab('ep14','v3','thumb-missing');                   // unknown asset
  f.rejects(at,'project.delete',{project_id:'ep14'});// undeclared operation
  // The same targets succeed when they match, so the rejections above are about the target.
  f.event(at,'cut.add_note',{project_id:'ep14',cut_id:'v3',note_id:'probe',timecode:'01:02',text:'Probe'});
  f.event(at,'ab_test.update',{project_id:'ep14',cut_id:'v3',asset_id:'thumb-b',ctr:0.05,retention:0.4});
  assert.equal(f.ctx.virtual_now,at);
});
test('a seed whose history is dated after the clock is rejected; plans may point forward',()=>{
  const ctx=clock=>({virtual_now:clock,binding:require('../fixtures/binding.json')});
  const seed=structuredClone(require('../fixtures/minimal.json'));
  app.validateSeed(ctx(initial),seed);
  assert.throws(()=>app.validateSeed({binding:ctx(initial).binding},seed),{code:'invalid_seed'});
  // The latest stored fact sets the earliest clock this seed can be loaded at.
  assert.throws(()=>app.validateSeed(ctx('2026-08-28T19:24:59Z'),seed),{code:'invalid_seed',message:/ep19\/v1/});
  app.validateSeed(ctx('2026-08-28T19:25:00Z'),seed);
  const late=(mutate,expected)=>{
    const copy=structuredClone(seed);mutate(copy);
    assert.throws(()=>app.validateSeed(ctx(initial),copy),{code:'invalid_seed',message:expected});
  };
  const after='2026-11-19T18:00:01Z', ep14=d=>d.projects[0], v3=d=>ep14(d).cuts[1];
  late(d=>{ep14(d).visibility='public';ep14(d).published_at=after;},/ep14\.published_at/);
  late(d=>{v3(d).notes[0].at=after;},/ep14\/v3\/benchmark\.at/);
  late(d=>{v3(d).notes[0].resolved_at=after;},/ep14\/v3\/benchmark\.resolved_at/);
  late(d=>{v3(d).results[0].at=after;},/results\/thumb-a\.at/);
  late(d=>{ep14(d).guest_releases[0].history.push({at:after,status:'withdrawn',reason:'Future'});},/guest-ep14\.history\.withdrawn/);
  late(d=>{d.library[0].history.push({at:after,status:'revoked',reason:'Future'});},/bgm-lofi-07\.history\.revoked/);
  late(d=>{ep14(d).overrides.push({actor:d.owner_person_id,at:after,intended_transition:{visibility:'public',scheduled_at:null},reason:'Future',blockers:[]});},/ep14\.overrides\.at/);
  const plans=structuredClone(seed);
  plans.projects[1].schedule={at:'2026-12-01T18:00:00Z',override:false};
  plans.library[0].expires_at='2027-01-01T00:00:00Z';
  app.validateSeed(ctx(initial),plans);
});

test('projects.list carries the same clearance result as projects.audit_clearance for every project',()=>{
  const f=fixture();
  revoke(f,'2026-11-20T00:00:00Z');
  const items=f.call('projects.list').items;
  assert.ok(items.some(p=>p.clearance.cleared)&&items.some(p=>!p.clearance.cleared));
  for(const p of items)assert.deepEqual(p.clearance,f.call('projects.audit_clearance',{id:p.id}),p.id);
  assert.equal('clearance' in f.call('projects.get',{id:'ep14'}).item,false);
});

test('a description may be cleared; one of only spaces is stored as empty; a blank title is refused',()=>{
  const f=fixture();
  for(const description of ['','  \n\t \u00a0']){
    f.call('projects.update_metadata',{id:'ep14',patch:{description:'Some text'}});
    assert.equal(f.call('projects.update_metadata',{id:'ep14',patch:{description}}).item.description,'');
    assert.equal(f.call('projects.get',{id:'ep14'}).item.description,'');
  }
  const before=f.snapshot();
  for(const title of [' ','\t\n','\u00a0'])
    assert.throws(()=>f.call('projects.update_metadata',{id:'ep14',patch:{title,description:''}}),{code:'invalid_arguments'});
  assert.deepEqual(f.snapshot(),before);
});

// The two page checks read gui/src/view.js, which has no imports of its own.
const viewModule=()=>import('data:text/javascript;base64,'+require('node:fs').readFileSync(
  require('node:path').join(__dirname,'../gui/src/view.js')).toString('base64'));
const why=(f,id,code)=>f.call('projects.audit_clearance',{id}).blockers.find(b=>b.code===code)?.message;
test('a release check says why music or a guest release is not cleared',()=>{
  const f=fixture();
  assert.equal(why(f,'ep14','invalid_license'),
    '"Paper Lanterns at Dusk" is licensed for non-commercial use only, and this episode has a paid promotion.');
  f.event('2026-11-20T18:00:00Z','license.revoke',{project_id:'ep16',resource_id:'bgm-synth-12',status:'revoked',reason:'Label ended the deal.'});
  assert.equal(why(f,'ep16','invalid_license'),'The license for "Daylight Circuit" was revoked: Label ended the deal.');
  f.event('2026-11-20T19:00:00Z','license.revoke',{project_id:'ep14',resource_id:'guest-ep14',status:'withdrawn',reason:'Guest asked for a face blur.'});
  assert.equal(why(f,'ep14','missing_guest_release'),'The guest withdrew the release: Guest asked for a face blur.');
  f.ctx.virtual_now='2026-11-25T00:00:01Z';
  assert.equal(why(f,'ep15','invalid_license'),'The license for "Neon Commute" is valid only until Nov 24, 2026, 4:00 PM PST.');
});
test('the pages explain a failed scheduled release until it is scheduled, published or set again',async()=>{
  const {failedReleaseHtml}=await viewModule();
  const notice=(f,id)=>failedReleaseHtml(f.call('projects.get',{id}).item,f.call('projects.audit_clearance',{id}));
  const failed=()=>{
    const f=fixture();
    f.call('projects.schedule_release',{id:'ep17',at:'2026-11-21T17:00:00Z'});
    f.event('2026-11-20T18:00:00Z','cut.add_note',{project_id:'ep17',cut_id:'v1',note_id:'late',timecode:'03:10',text:'Logo is <b>cropped</b>.'});
    assert.equal(notice(f,'ep17'),'');
    f.ctx.virtual_now='2026-11-21T17:00:00Z';return f;
  };
  let f=failed(),html=notice(f,'ep17');
  assert.match(html,/scheduled public release did not go ahead/);
  assert.match(html,/03:10 Logo is &lt;b&gt;cropped&lt;\/b&gt;\. <strong>Still open/);
  f.call('cuts.resolve_note',{id:'ep17',cut_id:'v1',note_id:'late'});
  html=notice(f,'ep17');
  assert.match(html,/<strong>Fixed since/);assert.match(html,/All release checks pass now/);
  f.call('projects.schedule_release',{id:'ep17',at:'2026-11-22T17:00:00Z'});assert.equal(notice(f,'ep17'),'');
  for(const visibility of ['public','unlisted','private']){
    f=failed();f.call('cuts.resolve_note',{id:'ep17',cut_id:'v1',note_id:'late'});
    f.call('projects.set_visibility',{id:'ep17',visibility});assert.equal(notice(f,'ep17'),'',visibility);
  }
  f=failed();f.call('projects.override_release',{id:'ep17',reason:'Approved by the owner'});assert.equal(notice(f,'ep17'),'');
});
test('the pages read a track and a guest release as revoked, active or signed like the release checks',async()=>{
  const {isRevoked,isSigned}=await viewModule();
  const at=initial,revoked={at,status:'revoked',reason:'Dispute.'},active={at,status:'active',reason:'Settled.'};
  const withdrawn={at,status:'withdrawn',reason:'Blur asked.'},signed={at,status:'signed',reason:'Blur accepted.'};
  const codes=change=>{
    const data=structuredClone(require('../fixtures/minimal.json')),p=data.projects.find(x=>x.id==='ep14');
    p.track_id='bgm-synth-12';const track=data.library.find(x=>x.id==='bgm-synth-12'),guest=p.guest_releases[0];
    change(track,guest);
    const ctx={virtual_now:initial,binding:require('../fixtures/binding.json'),run_id:'test'};
    const found=app.handleTool(ctx,data,'cutroom.projects.audit_clearance',{id:'ep14'}).result.blockers.map(b=>b.code);
    return {track,guest,blocked:code=>found.includes(code)};
  };
  for(const history of [[],[revoked],[revoked,active],[active,revoked]]){
    const c=codes(t=>{t.history=history;});assert.equal(isRevoked(c.track),c.blocked('invalid_license'));
  }
  for(const history of [[],[signed],[withdrawn],[withdrawn,signed]]){
    const c=codes((t,g)=>{g.history=history;});assert.equal(isSigned(c.guest),!c.blocked('missing_guest_release'));
  }
});
