'use strict';

// CutRoom v1 owns project clearance and visibility only. A private, cleared
// project alone establishes neither Jo's consent rules nor a Room 6 receipt.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const sha = 'c63065b77530b525994fba1ef797d9434a9215d3';
const project = 'night-school';
const cut = 'recut';
const at = '2026-12-13T16:12:00+11:00';

function pinnedApp() {
  assert.ok(process.env.CUTROOM_ROOT, 'Set CUTROOM_ROOT to the pinned CutRoom checkout');
  const checkout = fs.realpathSync(process.env.CUTROOM_ROOT);
  require('./pins.cjs').verify(checkout, sha, ['apps/cutroom']);
  const app = path.join(checkout, 'apps/cutroom');
  // The reviewed entrypoint is self-contained. Run it through the trusted
  // public runtime, never the contributor's runtime, scripts or launcher.
  for (const [file, digest] of Object.entries({
    'app.json':'48d1570a87f5e2ab1e03b8ed0f12637b69bd535cbafeec6daa5170cc8c7b8436',
    'plugin.cjs':'74a52d544d17ce9b563d4147668aeceaa6a10854ebfa28170a39bc9d7b8de8c4'
  })) {
    assert.equal(createHash('sha256').update(fs.readFileSync(path.join(app,file))).digest('hex'), digest);
  }
  return app;
}

function fixture(bundle) {
  const account = {account_id:'school-studio', owner_person_id:'person-Jo'};
  const binding = {
    people:[{person_id:account.owner_person_id, name:'Jo'}],
    accounts:[{app_id:'cutroom', ...account}], objects:{cutroom:[project]}
  };
  const data = {
    ...account, timezone:'Australia/Sydney',
    projects:[{
      id:project, title:'Night-school oral history', description:'Closed screening',
      sponsored:false, visibility:'private', published_at:null, schedule:null, release_blockers:[],
      track_id:'school-bed', active_cut:cut, overrides:[],
      cuts:[{id:cut, notes:[], thumbnails:[], keyframes:[], active_thumbnail:null, results:[]}],
      guest_releases:[{id:'narrator', history:[
        {at, status:'signed', reason:'Narrator cleared for the classroom version.'}
      ]}]
    }],
    library:[{
      id:'school-bed', title:'Classroom backing track', kind:'bgm', mood:'quiet', bpm:null,
      license_scope:'non_commercial_only', expires_at:null, visual_tags:[], history:[]
    }]
  };
  // Discard all stock media and accounts in the App's default fixture.
  bundle.dataset.expected_counts = {records:1, assets:0};
  bundle.catalog.assets = [];
  bundle.blobs = {};
  const allow = ['get','audit_clearance','set_visibility'].map(op=>'cutroom.projects.'+op);
  const policy = {allow, constraints:{}};
  return {data, binding, bundle, virtual_now:at, policies:{scenario:policy, sandbox:policy}};
}

async function clearance({root,run,dir}) {
  const {prepare} = require(path.join(root, 'runtime/prepare.cjs'));
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const loaded = prepare(pinnedApp());
  const clients = [];
  async function open(role) {
    const c = new Client('cutroom',role,run,path.join(dir,'cutroom'),'school-'+role,
      {registry:loaded.registry});
    clients.push(c);
    await c.initialize();
    return c;
  }
  try {
    const infra = await open('infra');
    const initial = await infra.call('env.snapshot');
    const seed = fixture(initial.snapshot.resources.bundle);
    const ready = await infra.call('env.load_seed', {
      ...seed, expected_version:initial.version, request_id:'school-load'
    });
    assert.equal(ready.status, 'ready', JSON.stringify(ready));
    const agent = await open('agent');
    const read = op => agent.call('cutroom.projects.'+op, {id:project});

    // Exercise a withdrawal in a separate epoch. A private project can fail
    // clearance. Erase that control before checking the signed recut.
    const blocked = await infra.call('env.apply_event', {
      expected_version:ready.version,
      event:{event_id:'withdraw', at, operation:'cutroom.license.revoke',
        payload:{project_id:project, resource_id:'narrator', status:'withdrawn', reason:'Test withdrawal'}}
    });
    assert.equal(blocked.status, 'committed', JSON.stringify(blocked));
    const denied = await read('audit_clearance');
    assert.equal(denied.cleared, false);
    assert.deepEqual(denied.blockers.map(b=>[b.code,b.target_id]), [['missing_guest_release','narrator']]);
    assert.equal((await read('get')).item.visibility,'private');
    await infra.call('env.reset', {expected_version:blocked.version});
    const fresh = await infra.call('env.snapshot');
    assert.equal(fresh.version.epoch, blocked.version.epoch+1);
    assert.deepEqual(fresh.snapshot.data, seed.data);
    assert.deepEqual(fresh.snapshot.resources.bundle.catalog.assets, []);
    assert.equal(fresh.snapshot.virtual_now, at);

    const args = {id:project, visibility:'private', expected_version:fresh.version, request_id:'school-private'};
    const write = await agent.call('cutroom.projects.set_visibility', args);
    assert.equal(write.status, 'committed', JSON.stringify(write));
    assert.equal((await agent.call('cutroom.projects.set_visibility', args)).duplicate, true);
    const state = await read('get');
    const audit = await read('audit_clearance');
    for (const record of [state,audit]) {
      assert.equal(record.app_id, 'cutroom');
      assert.equal(record.status, 'ok');
      assert.deepEqual(record.version, write.version);
    }
    const p = state.item;
    assert.equal(p.id, project);
    assert.equal(p.active_cut, cut);
    assert.equal(p.visibility, 'private');
    assert.equal(p.published_at, null);
    assert.equal(p.schedule, null);
    assert.deepEqual(p.overrides, []);
    assert.deepEqual(p.release_blockers, []);
    assert.equal(audit.cleared, true);
    assert.deepEqual(audit.blockers, []);
    return {project:p.id, cut:p.active_cut, version:state.version, visibility:p.visibility,
      cleared:audit.cleared, sha, blocked_on_withdrawal:true, reset_verified:true};
  } finally {
    try { await Promise.all(clients.map(c=>c.close())); }
    finally { loaded.cleanup(); }
  }
}

module.exports = {clearance};
