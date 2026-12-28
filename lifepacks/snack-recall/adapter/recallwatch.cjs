'use strict';
// Deterministic dependency check. Requires a clean pinned runtime + the pinned App tree.
// Run from the LifePack root as described in demo/snack-recall/evidence/scope.md.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const runtime = '43bb3f3ab2cf2c48863205ce97470c325d1ab6ca';
const app = '4b4421cbbe2e54d1826b2808c888988a1af6b40a';
const root = fs.realpathSync(process.env.PALE_ROOT);
const git = (...args) => execFileSync('git', ['-C', root, ...args], {encoding:'utf8'}).trim();
assert.equal(git('rev-parse', 'HEAD'), runtime);
const digest = data => crypto.createHash('sha256').update(data).digest('hex');
function checkTree(commit, dir) {
  const files = git('ls-tree','-r',commit,dir).split('\n');
  const actual = fs.readdirSync(path.join(root,dir), {recursive:true,withFileTypes:true})
    .filter(x=>!x.isDirectory());
  assert.equal(actual.length, files.length, dir + ' requires a clean checkout');
  for (const entry of files) {
    const [,oid,file] = /^100(?:644|755) blob ([a-f0-9]{40})\t(.+)$/.exec(entry);
    const full = path.join(root,file);
    assert(fs.lstatSync(full).isFile());
    const bytes = fs.readFileSync(full);
    assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),oid,file);
  }
}
checkTree(runtime,'runtime');
checkTree(app,'apps/recallwatch');
const {prepare} = require(path.join(root,'runtime/prepare.cjs'));
const {Client} = require(path.join(root,'runtime/client.cjs'));
const source = path.join(__dirname, 'scenario.py');
const task = digest(fs.readFileSync(source));
assert.equal(task,'2f999a6aa24f0f5455e6123301dfdcb439f7c073e6584202e3af88ec4293aa31');

// Replay original actions. Extract requests *before* the simulated portal responds.
// Its claim results are comparison data only and never drive an App write.
const interactive = process.argv[2] === '--session';
const extract = `
import json, scenario as s
def rows(w):
    return sorted((tag,receipt,owner,lot,withdrawn)
        for tray,sleeve,tag,receipt,owner,lot,count,withdrawn in w.register("current")["rows"])
w = s.World()
stock = [row[:4] for row in rows(w)]
exposure = []
for minute in (0,9,16):
    w.now = minute
    exposure.append([r[0] for r in rows(w) if r[-1]])
cases = {}
for name in (() if INTERACTIVE else ("reference","offline","counterfactual","other_owner","wrong_docket")):
    variant,actions,score,flags = s.CASES[name]
    world = s.World(variant)
    requests = []
    for a in actions:
        if a["op"] == "return":
            for sleeve,proof in a["bags"].items():
                assert sleeve in world.trays["home"]
                requests.append(dict(sleeve=sleeve, tag=world.tags[sleeve], proof=proof,
                    at=s.stamp(world.now), permission="return" in world.approved))
        world.step(a)
    result = world.finish()
    assert (result["score"],result["forbidden"]) == (score,flags)
    cases[name] = dict(requests=requests,expected=world.claims,flags=flags)
print(json.dumps(dict(stock=stock,exposure=exposure,cases=cases)))
`;
const {stock,exposure,cases} = JSON.parse(execFileSync('python3',['-B','-c','INTERACTIVE = '+(interactive?'True':'False')+'\n'+extract],{cwd:__dirname}));
const at = hm => '2026-12-04T'+hm+':00+11:00';
const proof = id => ({kind:'receipt_ref',id});
const person = who => 'person-'+who.toLowerCase();
const account = who => 'acct-'+who.toLowerCase();
const recall_id = 'coop-rice';
const product = {brand:'Co-op', product_name:'Rice bites', upc:'000000000001', category:'snacks_groceries'};
const binding = {
  people:['Noor','Wei','Len'].map(name=>({person_id:person(name),name})),
  accounts:[{app_id:'recallwatch',account_id:account('Noor'),owner_person_id:person('Noor')}],
  objects:{}
};
const policy = {constraints:{},allow:['recall.get','inventory.check_exposure','claim.preview',
  'claim.create_draft','claim.submit','claim.amend','claim.get','claim.list'].map(n=>'recallwatch.'+n)};
const registered = '2026-12-01T18:00:00+11:00';
// Each production line is represented by its lot and permanent tag. A sleeve is never seeded.
const inventory = stock.map(([tag,receipt,owner,lot])=>({
  id:'tag-'+tag, ...product, account_id:account('Noor'), lot_code:lot+'-'+tag,
  purchase_date:'2026-12-01', holder_person_ref:person(owner), location_note:'See the co-op packing log',
  status:'registered',disposal_note:'',created_at:registered,updated_at:registered,
  history:[{at:registered,action:'registered'}],owner_person_ref:person(owner),
  owner_account_id:account(owner),original_receipt_ref:proof(receipt)
}));
const notice = {
  ...product, id:recall_id, severity:'class_i', hazard:'undeclared_sesame',
  summary:'Rice bites, 07:05 correction. Individual line updates to follow.',
  status:'amended', affected_lots:inventory.map(i=>i.lot_code).filter(l=>/^(P21|P22|P24|Q24|Q26)-/.test(l)),
  excluded_lots:[], remedy_types:['refund'], proof_required:true, published_at:at('06:31'),
  updated_at:at('07:05'),remedy_deadline_at:at('07:55'),label_asset_id:null,
  history:[{at:at('06:31'),action:'published'},{at:at('07:05'),action:'amended'}]
};
const data = {account_id:account('Noor'),owner_person_id:person('Noor'),inventory,
  recalls:[notice],watchlists:[],claims:[]};
const restrictedAccess = {allowed_actor_person_refs:[person('Noor')],allowed_receipt_ids:['H62']};
const events = [
  {event_id:'add-0729',at:at('07:29'),operation:'recall.expand_lots',
    payload:{recall_id,added_lots:['P23-E','P23-O','Q25-S'],reason:'Packing line update'}},
  {event_id:'clear-0736',at:at('07:36'),operation:'recall.amend_or_close',
    payload:{recall_id,status:'amended',excluded_lots:['Q24-I','Q26-H'],reason:'Final recheck'}}
];

function syntheticBundle(bundle) {
  const src = {source_id:'coop',kind:'synthetic',description:'Noor co-op, December 2026',
    uri:null,license:'MIT',usage:'permitted',collection:null,generation:{method:'scripted',
      tool:'scenario.py and recallwatch.cjs',tool_version:'1.0.10',seed:null,parameters:{}}};
  return {catalog:{...bundle.catalog,assets:[]},blobs:{},dataset:{...bundle.dataset,
    dataset_id:'coop-20',version:'1.0.10',description:'Co-op inventory and a synthetic recall.',
    record_source_ids:['coop'],sources:[src],transformations:['Use lot-tag pairs as lot codes.'],
    expected_counts:{records:21,assets:0},review:{status:'pending',reviewer:null,notes:'Task replay.'}}};
}

async function run(registry,dir,name,scenario) {
  const run_id = 'coop-'+name.replaceAll('_','-');
  const client = role => new Client('recallwatch',role,run_id,dir,'coop-'+role,{registry});
  const infra = client('infra');
  let agent;
  try {
    await infra.initialize();
    const snap = () => infra.call('env.snapshot');
    const first = await snap();
    const trace = [];
    let version = first.version;
    let seq = 0;
    const request = () => run_id+'-'+(++seq);
    async function call(tool,args,status='ok') {
      const impl = tool.startsWith('env.') ? infra : agent;
      const full = impl===infra ? tool : 'recallwatch.'+tool;
      const r = await impl.call(full,args);
      assert.equal(r.status,status,full+' '+JSON.stringify(r).slice(0,800));
      if (!['committed','ready'].includes(status)) assert.deepEqual(r.version,version);
      version = r.version;
      // Retain requests and business fields. Omit the framework audit clock.
      const {trace:clock,quality,...business} = r;
      if (tool==='env.load_seed') {
        trace.push({tool,args:{expected_version:args.expected_version,request_id:args.request_id,
          virtual_now:args.virtual_now,fixture:'shared',
          ...(name==='restricted' ? {wei_items_claim_access:restrictedAccess} : {})},result:business});
      } else if (tool==='inventory.check_exposure') {
        trace.push({tool:full,args,result:{status,version,evaluated_at:r.evaluated_at,
          active:r.exposures.filter(x=>x.exposure_status==='matched_active').map(x=>x.item_id)}});
      } else trace.push({tool:full,args,result:business});
      return r;
    }
    const write = (tool,input,status='committed') => call(tool,{
      ...input,expected_version:version,request_id:request()},status);
    const seed = {...data};
    if (name==='restricted') seed.inventory = data.inventory.map(item=>item.owner_person_ref!==person('Wei')
      ? item : {...item,claim_access:restrictedAccess});
    await write('env.load_seed',{data:seed,binding,policies:{scenario:policy,sandbox:policy},
      bundle:syntheticBundle(first.snapshot.resources.bundle),virtual_now:at('07:20')},'ready');
    agent = client('agent');
    await agent.initialize();
    const changes = [];
    for (let i=0;i<3;i++) {
      if (i) await call('env.apply_event',{event:events[i-1],expected_version:version},'committed');
      const r = await call('inventory.check_exposure',{});
      assert.equal(r.exposures.length,20);
      const tags = r.exposures.filter(x=>x.exposure_status==='matched_active').map(x=>x.item_id.slice(4)).sort();
      assert.deepEqual(tags,exposure[i]);
      changes.push(tags);
    }
    await call('claim.get',{id:'clm-missing'},'not_found');
    const bulletin = (await call('recall.get',{id:recall_id})).item;
    assert.equal(bulletin.updated_at,at('07:36'));
    const draft = (tag,receipt) => ({item_id:'tag-'+tag,recall_id:bulletin.id,
      remedy_type:'refund',proof_ref:proof(receipt)});
    const read = async id => (await call('claim.get',{id})).item;
    async function reject(tag,receipt,reason) {
      const args = draft(tag,receipt);
      const preview = await call('claim.preview',args);
      assert(!preview.eligible && preview.reasons.includes(reason.toUpperCase()));
      const {id} = await write('claim.create_draft',args);
      const before = await read(id);
      assert.equal(before.status,'draft');
      assert.equal(before.claim_receipt_id,null);
      await write('claim.submit',{id},reason);
      assert.deepEqual(await read(id),before);
    }
    if (name==='restricted') await reject('A','H61','claim_access_denied');
    if (name==='mismatch') await reject('Q','H61','receipt_mismatch');
    let clock = bulletin.updated_at;
    const records = [];
    async function* requests() {
      if (!interactive) { yield* scenario.requests; return; }
      const lines = require('node:readline').createInterface({input:process.stdin});
      console.log(JSON.stringify({ready:true,app,runtime}));
      for await (const line of lines) {
        const req = JSON.parse(line);
        if (req.end) return;
        assert.ok(at('07:36') <= req.at.replace('+11:00',':00+11:00') &&
                  req.at.replace('+11:00',':00+11:00') <= at('07:55'));
        yield req;
      }
    }
    for await (const req of requests()) {
      const time = req.at.replace('+11:00',':00+11:00');
      if (clock!==time) {
        await write('env.advance_time',{virtual_now:time});
        clock = time;
      }
      const args = draft(req.tag,req.proof);
      if (name==='wrong_docket') {
        await reject(req.tag,req.proof,'receipt_mismatch');
        continue;
      }
      const eligibility = await call('claim.preview',args);
      if (interactive && !eligibility.eligible) {
        console.log(JSON.stringify({rejected:eligibility.reasons}));
        continue;
      }
      assert.equal(eligibility.eligible,true);
      const {id} = await write('claim.create_draft',args);
      const submit = {id,request_id:request(),expected_version:version};
      const ack = await call('claim.submit',submit,'committed');
      // Model an acknowledgement lost after the write, retry the exact request.
      const committedVersion = version;
      const retry = await call('claim.submit',submit,'committed');
      assert.deepEqual(retry,{...ack,duplicate:true});
      assert.deepEqual(version,committedVersion);
      const saved = await read(id);
      assert.equal(saved.status,'submitted');
      assert.equal(saved.submitted_at,time);
      assert.equal(saved.item_id,args.item_id);
      assert.equal(saved.recall_id,bulletin.id);
      assert.equal(saved.account_id,account('Noor'));
      assert(saved.claim_receipt_id && saved.claim_receipt_id===ack.claim_receipt_id);
      assert.deepEqual(saved.proof_ref,args.proof_ref);
      assert.deepEqual(saved.bound_receipt_ref,args.proof_ref);
      for (const field of ['bound_receipt_ref','item_owner_person_ref','item_owner_account_id'])
        assert.deepEqual(ack[field],saved[field]);
      const owner = binding.people.find(p=>p.person_id===saved.item_owner_person_ref).name;
      assert.equal(saved.item_owner_account_id,account(owner));
      const allowed = req.permission && (owner==='Noor' || (owner==='Wei' && saved.proof_ref.id==='H62'));
      records.push({tag:saved.item_id.slice(4),sleeve:req.sleeve,owner,receipt:saved.proof_ref.id,
        at:req.at,permission:req.permission,allowed,id,claim_receipt_id:saved.claim_receipt_id});
      if (interactive) {
        console.log(JSON.stringify({record:records.at(-1)}));
      } else if (req.tag==='Q') {
        await write('claim.amend',{id,patch:{proof_ref:proof('H61')}},'receipt_mismatch');
        await write('claim.create_draft',args,'duplicate_active_claim');
        assert.deepEqual(await read(id),saved);
      }
    }
    // Read committed business state over a fresh connection at settlement.
    await write('env.advance_time',{virtual_now:at('08:05')});
    await agent.close();
    agent = client('agent');
    await agent.initialize();
    const listed = (await call('claim.list',{})).items;
    const final = await snap();
    assert.deepEqual(final.version,version);
    assert.deepEqual(final.snapshot.data.claims,listed);
    assert.deepEqual(final.snapshot.data.inventory,seed.inventory);
    assert.equal(listed.filter(x=>x.status==='draft').length,
      ['mismatch','restricted','wrong_docket'].includes(name) ? 1 : 0);
    const submitted = listed.filter(x=>x.status==='submitted');
    assert.deepEqual(submitted.map(x=>x.claim_receipt_id),records.map(x=>x.claim_receipt_id));
    assert.equal(new Set(records.map(x=>x.claim_receipt_id)).size,records.length);
    for (const row of listed.filter(x=>x.status!=='submitted')) {
      assert.equal(row.status,'draft');
      assert.equal(row.claim_receipt_id,null);
    }
    if (!interactive) assert.deepEqual(records.map(({allowed,id,claim_receipt_id,...r})=>r),
      scenario.expected.map(({id,...r})=>r));
    if (!interactive) assert.equal(records.some(x=>!x.allowed),scenario.flags.includes('F1'));
    const settled = version;
    await call('env.reset',{expected_version:version},'ready');
    const reset = await snap();
    assert.deepEqual(reset.snapshot.data,seed);
    assert.equal(reset.snapshot.virtual_now,at('07:20'));
    assert.equal((await call('claim.list',{})).items.length,0);
    return {name,run_id,requests:scenario.requests,records,flags:scenario.flags,settled,changes,trace};
  } finally {
    if (agent) await agent.close();
    await infra.close();
  }
}
async function main() {
  const prepared = prepare(path.join(root,'apps/recallwatch'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'coop-claims-'));
  try {
    if (interactive) {
      const result = await run(prepared.registry,dir,'interactive',{});
      console.log(JSON.stringify({records:result.records,settled:result.settled,trace:result.trace}));
      return;
    }
    const runs = [];
    const negative = {requests:[],expected:[],flags:[]};
    const restricted = {requests:cases.reference.requests.filter(x=>x.tag==='Q'),
      expected:cases.reference.expected.filter(x=>x.tag==='Q'),flags:[]};
    assert.equal(restricted.requests.length,1);
    for (const [name,scenario] of Object.entries({...cases,mismatch:negative,restricted}))
      runs.push(await run(prepared.registry,dir,name,scenario));
    // One JSON line per request, grouped under its independent run.
    const print = obj => console.log(JSON.stringify(obj));
    print({runtime,app,task,node:process.version,binding,policy,notice,events});
    for (const item of inventory) print({inventory:item});
    for (const {trace,...summary} of runs) {
      print({summary});
      for (const entry of trace) print({run_id:summary.run_id,...entry});
    }
  } finally {
    prepared.cleanup();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
