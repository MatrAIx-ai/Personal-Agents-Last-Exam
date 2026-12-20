'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto'), {execFileSync}=require('node:child_process');
const id='reconcile-simulation-run-permissions', pkg=path.resolve(__dirname,'..'), task=path.join(pkg,'tasks',id);
const root=path.resolve(pkg,'../..'), pin='bc4195a314d242ddb61165bd9fdb69f08aaedc2d';
const args=process.argv.slice(2), out=path.resolve(args.shift()||'.');
const ci=args.indexOf('--benchline'); if(ci<0||!args[ci+1])throw Error('Pass NEW-OUTPUT --benchline PATH [--hinted] [--history primary|north-flip|south-flip|both-flip]');
const bench=path.resolve(args.splice(ci,2)[1]);
const hi=args.indexOf('--history');
const variant=hi<0?'primary':args.splice(hi,2)[1];
assert(['primary','north-flip','south-flip','both-flip'].includes(variant));
assert(args.every(x=>x==='--hinted'));
const available=execFileSync('git',['-C',bench,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(available,pin,'Use the Benchline revision named in the manifest');
assert.equal(execFileSync('git',['-C',bench,'status','--porcelain','--','apps/benchline'],{encoding:'utf8'}).trim(),'','Benchline source has local changes');
const file=f=>fs.readFileSync(f,'utf8'), json=f=>JSON.parse(file(f));
const save=(f,o)=>fs.writeFileSync(f,JSON.stringify(o,null,2)+'\n');
const hash=v=>createHash('sha256').update(v).digest('hex');
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'Missing or ambiguous adapter hook '+a);return s.replace(a,()=>b)};
if(fs.existsSync(out)) throw Error('Use a new build directory');
fs.mkdirSync(path.dirname(out),{recursive:true});
const build=fs.mkdtempSync(path.join(path.dirname(out),'.cp21-'));
try {
  execFileSync(process.execPath,[path.join(root,'scripts/lifepack/to-harbor.cjs'),task,'--out',build],{stdio:'inherit'});
  const p=path.join(build,'environment/pale'), svc=path.join(build,'environment/pale-task');
  const copied=path.join(p,'apps/benchline');
  fs.cpSync(path.join(bench,'apps/benchline'),copied,{recursive:true});
  const reg=path.join(p,'apps.registry.json'), registry=json(reg);
  assert(!registry.apps.some(s=>s.app_id==='benchline'));
  registry.apps.push({app_id:'benchline',path:'apps/benchline',version:'1.0.0'});save(reg,registry);
  for(const f of ['permissions.cjs','task-support.cjs'])fs.copyFileSync(path.join(task,'environment',f),path.join(svc,f));
  const history=json(path.join(task,'context/user/history.json'));
  if(variant!=='primary'){
    const source=path.join(svc,'private/seed/files.json'), seed=json(source);
    require('./desk-history.cjs').changeBundle(seed,variant);
    save(source,seed);
  }
  save(path.join(svc,'private/history.json'),{...history,audit:[]});
  const change=(f,a,b)=>fs.writeFileSync(path.join(svc,f),once(file(path.join(svc,f)),a,b));
  change('door','"$PALE_ROOT/runtime/mcp-server.cjs" --app "$name"', '"$PALE_TASK_DIR/permissions.cjs" --app "$name"');
  change('pale-task.cjs','chat: { messages: [] }',"chat: readJson(path.join(PRIVATE_DIR,'history.json'))");
  change('pale-task.cjs',"conn.call('env.apply_event', { expected_version: await version(conn), event: event.event })","(event.app==='files' ? require('./task-support.cjs').applyFileEvent(conn, event.event, event.content) : conn.call('env.apply_event', { expected_version: await version(conn), event: event.event }))");
  change('pale-task.cjs','conversation.session = { id: step.id',"if (step.hint) chat.messages.push({id:step.id+'-hint',session:step.id,at:step.at,role:'user',text:step.hint});\n    conversation.session = { id: step.id");
  const hist="else if (name === 'chat.history') result = await history();";
  change('chat-server.cjs',hist,hist+"\n      else if (/^chat\\.(?:history\\.)?(?:edit|update|delete|remove|write)$/.test(name)) {result=await withChatLock(()=>{const s=readJson(CONVERSATION_FILE); s.chat.audit.push({session:s.session.id,at:s.session.at,tool:name,decision:'deny'}); writeJson(CONVERSATION_FILE,s); return {status:'permission_denied'};});}");
  const mark=path.join(build,'lifepack-build.json'), map=json(mark);
  const hint=file(path.join(task,'tests/hints.md')).trim();
  const protectedEvents=[],benchEvents=[];
  for(const [i,s] of map.steps.entries()){
    const step=path.join(build,'steps',s.id), f=path.join(step,'workdir/.pale-step.json'), old=hash(fs.readFileSync(f)), payload=json(f);
    for(const ev of payload.events){
      if(ev.app==='benchline')benchEvents.push(ev.event);
      else {
        assert.equal(ev.app,'files');
        ev.content=file(path.join(task,'context/events/assets',ev.event.payload.id+'.txt'));
        protectedEvents.push({record:ev.event.payload,content:ev.content});
      }
    }
    if(args.includes('--hinted')&&s.id==='s2'){payload.hint=hint; fs.appendFileSync(path.join(step,'instruction.md'),'\n'+hint+'\n');}
    save(f,payload);const prefix=path.join(svc,'private/steps',String(i).padStart(2,'0')+'-');const next=hash(fs.readFileSync(f));
    if(next!==old)fs.renameSync(prefix+old,prefix+next);
  }
  const expected=require('./bench-events.cjs').replay(copied,
    json(path.join(task,'environment/workspace/benchline/seed.json')),benchEvents);
  save(path.join(build,'tests/protected.json'),{...expected,events:protectedEvents,
    handover:json(path.join(task,'context/user/script.json')).messages.find(m=>m.id==='s2-open').text,
    benchWrites:json(path.join(copied,'tools.json')).filter(t=>!t.read_only).map(t=>t.name)});
  map.benchline_revision=pin; map.hinted=args.includes('--hinted');map.history_variant=variant; save(mark,map);
  fs.renameSync(build,out); console.log(out);
} finally{if(fs.existsSync(build))fs.rmSync(build,{recursive:true,force:true});}
