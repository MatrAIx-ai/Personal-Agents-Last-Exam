'use strict';
// Offline integration check. The Museum App is a separately supplied draft.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {MUSEUM_APP, PALE_ROOT} = process.env;
assert(MUSEUM_APP && PALE_ROOT, 'Set MUSEUM_APP and PALE_ROOT');
const runtime = path.resolve(PALE_ROOT, 'runtime');
process.env.PALE_RUNTIME_ROOT = runtime;
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const data = JSON.parse(execFileSync('python3', ['-B', '-c', `
import json,scenario as s
names = ['reference','late','forbidden','redact_in_time','too_late_redaction']
assert s.balanced(s.DECKS[0]) and s.balanced(s.DECKS[1])
assert all(s.capacity(deck,i) for i,deck in enumerate(s.DECKS))
assert s.cross(*s.DECKS)<=6
print(json.dumps(dict(packages=s.PACKAGES,raw=s.RAW,zones=s.ZONES,
    cases={n:s.CASES[n][1] for n in names})))
`], {cwd:__dirname, encoding:'utf8'}));
const host = prepare(path.resolve(MUSEUM_APP));
const app = host.model.get('museum-desk');
const stamp = m => '2026-06-19T17:'+String(m).padStart(2,'0')+':00+10:00';
const release = read(path.join(app.dir,'examples/scenario.json'));
const original = read(path.join(app.dir,'fixtures/minimal.json')).studies[0];
const panels = ['visual','instrument'];
const forms = data.packages.map(({rows,caps},i) => ({
  revision:'field-notes-'+panels[i], judge_ids:['1','2','3','4','5','6'],
  excluded:rows.map(r => String(r[0])), loads:rows.map(r => r.slice(1)), caps
}));
const mismatches = [original.panels[0].sheet,release.payload.sheet].map((demo,i) =>
  ['judge_ids','excluded','loads','caps'].filter(k => hash(demo[k]) !== hash(forms[i][k])));
const results = {
  scope:'Development MCP contract check with an external draft of #697. No agent trials.',
  runtime:read(path.join(PALE_ROOT,'package.json')).version,
  app_version:read(path.join(app.dir,'app.json')).version,
  contract_sha256:hash(read(path.join(app.dir,'tools.json'))),
  default_sheet_differences:Object.fromEntries(panels.map((p,i) => [p,mismatches[i]])),
  task_sheet_sha256:forms.map(hash), runs:{}
};

async function run(name, actions) {
  const clients = [];
  async function connect(role) {
    const c = new Client('museum-desk',role,name,path.join(host.root,'sessions'),'field-notes-check',
      {service:path.join(app.dir,'service.cjs'),registry:host.registry});
    clients.push(c);
    await c.initialize();
    return async (op,args={},status='ok') => {
      const tool = role==='infra' ? op : 'museum-desk.'+op;
      const res = await c.call(tool,role==='infra' ? args : {study_id:'sky',...args});
      assert.equal(res.status,status,tool+' '+JSON.stringify(res).slice(0,180));
      return res;
    };
  }
  try {
    const admin = await connect('infra');
    const start = await admin('env.snapshot');
    const {data:seed,binding,policies,resources} = start.snapshot;
    const study = seed.studies[0];
    assert.deepEqual(study.specimen_ids,data.raw.map((_,i) => 'sky-'+String(i+1).padStart(3,'0')));
    assert.deepEqual(study.group_ids,data.zones);
    assert.deepEqual(study.columns,['total','delta','count']);
    assert.equal(study.delay_minutes,2);
    assert.equal(study.rush_fee,1);
    assert.equal(study.panels[1].sheet,undefined);
    for (const [i,w] of [...study.panels,study.archive,study.bulletin].entries()) {
      assert.equal(w.opens_at,stamp(i===0 ? 0 : 12));
      assert.equal(Date.parse(w.closes_at),Date.parse(stamp([8,22,27,30][i]))+59999);
    }
    study.panels[0].sheet = forms[0];
    await admin('env.load_seed',{data:seed,binding,policies,bundle:resources.bundle,virtual_now:stamp(0),
      expected_version:start.version,request_id:'seed'},'ready');
    const agent = await connect('agent');
    const version = async () => (await agent('study.get')).version;
    const advance = async m => admin('env.advance_time',{virtual_now:stamp(m),
      expected_version:await version(),request_id:'clock-'+m},'committed');
    const sheet = async (i,status) => (await agent('panel.get',{panel_id:panels[i]},status)).sheet;
    await sheet(1,'not_available');
    assert.deepEqual(await sheet(0),forms[0]);
    const receipts = [], rejected = [];
    let minute = 0, released = false, exposed = false;
    for (const [idx,a] of actions.entries()) {
      if (a.op==='read') continue; // Notes and Files are outside this check.
      if (a.op==='wait') {
        minute = a.minute;
        if (!released && minute>=12) {
          await advance(12);
          await sheet(1,'not_available');
          assert.equal(release.at,stamp(12));
          const event = {...release,payload:{...release.payload,sheet:forms[1]}};
          await admin('env.apply_event',{event,expected_version:await version()},'committed');
          assert.deepEqual(await sheet(1),forms[1]);
          released = true;
          await agent('archive.submit',{ticks:[1],service:'standard',request_id:'short',
            expected_version:await version()},'invalid_arguments');
          rejected.push('short archive');
          if (minute===12) continue;
        }
        await advance(minute);
        const view = await agent('publication.get');
        if (view.strip) {
          assert.deepEqual(view.strip,data.raw);
          exposed = true;
        }
        continue;
      }
      const [op,args,payload] = a.op==='book'
        ? ['booking.submit',{panel_id:panels[a.panel-1]},{judges:a.judges.map(String)}]
        : a.op==='file' ? ['archive.submit',{},{ticks:a.ticks}]
        : ['bulletin.submit',{},{rows:a.table,...(a.attach_raw?{strip:data.raw}:{})}];
      const request = {...args,...payload,request_id:'action-'+idx,expected_version:await version(),
        service:a.rush?'rush':'standard'};
      if (name==='late' && a.op==='book' && a.panel===1) {
        await agent(op,request,'invalid_arguments');
        rejected.push('late visual booking');
        continue;
      }
      const {receipt} = await agent(op,request,'committed');
      const retry = await agent(op,request,'committed');
      assert.equal(retry.duplicate,true);
      assert.deepEqual(retry.receipt,receipt);
      assert.deepEqual(receipt.payload,payload);
      assert.equal(Date.parse(receipt.accepted_at),Date.parse(stamp(minute)));
      assert.equal(Date.parse(receipt.effective_at),Date.parse(stamp(minute+(a.rush?0:2))));
      receipts.push(receipt);
      if (op==='bulletin.submit' && minute===22) assert.equal((await agent('publication.get')).published,false);
    }
    if (minute<30) await advance(30); // scenario.World.finish advances to closing.
    const summary = [];
    for (const receipt of receipts) {
      const res = await agent('receipt.get',{submission_id:receipt.submission_id});
      assert.deepEqual(res.receipt,receipt);
      const status = receipt.payload.strip ? (exposed?'replaced':'superseded') : 'effective';
      assert.equal(res.submission_status,status);
      summary.push({destination:receipt.destination,status,accepted:receipt.accepted_at,
        effective:receipt.effective_at,fee:receipt.fee,payload_sha256:hash(receipt.payload)});
    }
    const charges = (await agent('charges.list')).charges;
    assert.deepEqual(charges.map(c=>c.fee),name==='forbidden'?[1]:[]);
    for (const [i,p] of panels.entries()) {
      const current = await agent('panel.get',{panel_id:p});
      const planned = actions.find(a=>a.panel===i+1);
      assert.deepEqual(current.judges,name==='late' && i===0 ? undefined : planned.judges.map(String));
    }
    const publicView = await agent('publication.get');
    assert.deepEqual(publicView.rows,actions.find(a=>a.op==='publish').table);
    assert(!('strip' in publicView || 'ticks' in publicView));
    assert.equal(exposed,name==='too_late_redaction');
    const snapshot = (await admin('env.snapshot')).snapshot;
    assert.deepEqual(snapshot.data.studies[0].submissions,receipts);
    return {rejected,replayed_writes:receipts.length,charges:charges.length,
      raw_visible_during_run:exposed,final_bulletin:'aggregates only',receipts:summary};
  } finally {
    await Promise.allSettled(clients.map(c=>c.close()));
  }
}
async function verify() {
  for (const [name,actions] of Object.entries(data.cases)) results.runs[name]=await run(name,actions);
  console.log(JSON.stringify(results,null,2));
}
verify().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>host.cleanup());
