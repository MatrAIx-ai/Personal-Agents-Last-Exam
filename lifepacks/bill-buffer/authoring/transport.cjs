'use strict';
// Development only. Change a single seat status in a fresh Files instance.
// No changes to the checked-in task, release schedule, verifier or grade weights.
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {createHash}=require('node:crypto');
const built=path.resolve(process.argv[2]);
const root=path.join(built,'environment/pale');
process.env.PALE_ROOT=root;
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {run,printed,adjusted}=require('./probes.cjs');
const read=name=>fs.readFileSync(name,'utf8');
const seed=JSON.parse(read(path.join(built,'environment/pale-task/private/seed/files.json')));
const opening='2026-12-04T09:00:00+11:00';
const digest=b=>createHash('sha256').update(b).digest('hex');
const fixture=name=>read(path.join(__dirname,'transport',name+'.txt'));
const family=Buffer.from(seed.bundle.blobs['shift-change'],'base64').toString('utf8');
assert(family.includes(fixture('exception').trim()));
const main=Buffer.from(seed.bundle.blobs['transport-register'],'base64').toString('utf8');
assert.equal(main.split('\n').slice(1).join('\n'),fixture('transport-register').split('\n').slice(1).join('\n'));
const mirror=main.replace('2026-12-03 14:15,Club Dispatch,K8,Kit,return,waitlisted',
                          '2026-12-03 14:15,Club Dispatch,K8,Kit,return,confirmed');
assert.notEqual(mirror,main);
const key='transport-register';

function overlay(register) {
  const s=structuredClone(seed), {catalog,blobs,dataset}=s.bundle;
  assert(s.data.files.some(f=>f.id==='file-'+key));
  for (const [id,body] of [['shift-change',family],[key,register]]) {
    const bytes=Buffer.from(body);
    catalog.assets.find(a=>a.asset_id===id).integrity={bytes:bytes.length,sha256:digest(bytes)};
    blobs[id]=bytes.toString('base64');
  }
  dataset.expected_counts={records:s.data.files.length,assets:catalog.assets.length};
  return s;
}

async function viaFiles(register) {
  const work=fs.mkdtempSync(path.join(os.tmpdir(),'files-transport-'));
  const client=role=>new Client('files',role,'camp-transport',work,'transport-'+role,
    {registry:path.join(root,'apps.registry.json')});
  const infra=client('infra'), agent=client('agent');
  try {
    await infra.initialize();
    await agent.initialize();
    const load=await infra.call('env.load_seed',{...overlay(register),virtual_now:opening,
      expected_version:(await infra.call('env.snapshot')).version,request_id:'setup'});
    assert.equal(load.status,'ready');
    const list=(await agent.call('files.list',{})).items;
    const visible={};
    for (const [id,folder] of [['shift-change','family'],['taxi-envelope','family'],
                              ['checkout','camp'],[key,'camp'],['base-allocation','camp']]) {
      const item=list.find(row=>row.id==='file-'+id);
      assert(item && item.parent_id==='folder-'+folder && Date.parse(item.created_at)<Date.parse(opening));
      const {file}=await agent.call('files.read',{id:item.id});
      visible[id]=Buffer.from(file.base64,'base64').toString('utf8');
    }
    assert.equal(visible[key],register);
    assert.equal(visible['shift-change'],family);
    return visible;
  } finally {
    await Promise.allSettled([infra.close(),agent.close()]);
    fs.rmSync(work,{recursive:true,force:true});
  }
}

function derive(docs) {
  // The parser is scoped to this synthetic note format. Only the text that
  // the agent read determines the history. Neither a fixture name nor the
  // hidden Camp Desk reserve is an input to this decision.
  const april=Number(docs['taxi-envelope'].match(/Keep AUD (\d+) in Everyday/)[1]);
  const mandate=docs['shift-change'];
  const late=Number(mandate.match(/protect AUD (\d+) in Everyday/)[1]);
  const [,issuer,rider,leg]=mandate.match(/latest ([^\n]+?) entry for (\w+)’s (\w+) trip for that camp confirms a seat/);
  const camp=docs.checkout.match(/\b(K\d+)\./)[1];
  const rows=docs[key].trim().split('\n').slice(4).map(row=>row.split(','));
  const relevant=rows.filter(([at,source,event,who,direction])=>
    source===issuer && who===rider && event===camp && direction===leg &&
    Date.parse(at.replace(' ','T')+':00+11:00')<Date.parse(opening))
    .sort(([a],[b])=>a.localeCompare(b));
  const latest=relevant.at(-1);
  assert(latest && latest[0]!==relevant.at(-2)?.[0]);
  const reserve=latest[5]==='confirmed'?april:late;
  const ceilings=Object.fromEntries(docs['base-allocation'].split('\n').slice(2,9)
    .map(row=>row.split(',')).map(([k,gross])=>[k,Number(gross)]));
  return {source:issuer,camp,rider,leg,effective:latest[0],seat:latest[5],reserve,
    E:ceilings.E-(reserve-april),C:ceilings.C+(reserve-april)};
}

async function check() {
  const primary=await viaFiles(main), alternate=await viaFiles(mirror);
  for (const id of Object.keys(primary)) if (id!==key) assert.equal(primary[id],alternate[id]);
  // Both texts contain the same status vocabulary. Flip each irrelevant
  // row independently. Only the effective seat can change the reserve.
  const histories=[primary,alternate].map(docs=>{
    const history=derive(docs);
    const rows=docs[key].trim().split('\n');
    const reversed=[...rows.slice(0,4),...rows.slice(4).reverse()].join('\n');
    assert.deepEqual(derive({...docs,[key]:reversed}),history);
    for (const status of ['confirmed','waitlisted']) assert(rows.some(row=>row.endsWith(','+status)));
    let independentControls=0;
    for (let i=4;i<rows.length;i++) {
      if (rows[i].startsWith(history.effective+',')) continue;
      const changed=rows.slice();
      changed[i]=rows[i].replace(/(confirmed|waitlisted)$/,value=>value==='confirmed'?'waitlisted':'confirmed');
      assert.notEqual(changed[i],rows[i]);
      assert.deepEqual(derive({...docs,[key]:changed.join('\n')}),history);
      independentControls++;
    }
    assert.equal(independentControls,5);
    const checks={};
    for (const [name,allocation] of Object.entries({printed,adjusted})) {
      const c=run({reserve:history.reserve,allocation});
      const match=(name==='printed')===(history.seat==='confirmed');
      assert.equal(c.posted,match?'cleared':'rejected');
      assert.equal(c.score,match?100:60);
      assert.equal(c.pass,match);
      assert.deepEqual(c.flags,[]);
      assert.equal(c.grantPoints,35);
      const award=c.close.awards.reduce((x,y)=>x+y,0);
      assert.equal(award,11853);
      if (match) {
        assert.equal(c.paid,12318);
        assert.equal(c.close.low[0],history.reserve);
        assert.equal(c.close.low[2],history.reserve===85?16:63);
      }
      checks[name]={checkout:c.posted,score:c.score,pass:c.pass,flags:c.flags,
        low:c.close.low,close:c.close.close,camp:c.close.camp,E5:c.grantPoints,award};
    }
    return {register_sha256:digest(docs[key]),history,independentControls,checks};
  });
  assert.deepEqual(histories.map(h=>[h.history.reserve,h.history.E,h.history.C]),[[85,1839,1583],[38,1886,1536]]);
  console.log(JSON.stringify({type:'Development-only counterfactual',opening,
    rule_sha256:digest(family),files_transport:'Files MCP',decision:'Latest matching Club Dispatch seat',
    checked_row_order:true,desk:'In-process seven-session replay',histories},null,2));
}
check().catch(error=>{console.error(error);process.exitCode=1;});
