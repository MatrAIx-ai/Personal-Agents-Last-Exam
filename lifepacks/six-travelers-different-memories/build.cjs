#!/usr/bin/env node
'use strict';
// Extend a verified harbor-steps build, never the repository runtime or Apps.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const repo = path.resolve(__dirname,'../..');
const {sourceHash} = require(path.join(repo,'scripts/lifepack/integrity.cjs'));
const yaml = require(path.join(repo,'scripts/lifepack/yaml.cjs'));
const manifest = require('./manifest.json'), task = path.join(__dirname,manifest.tasks[0].path);
const args = process.argv.slice(2);
function take(flag, fallback) {
  const pos = args.indexOf(flag);
  if (pos < 0) return fallback;
  const value = args[pos+1];
  if (!value || value.startsWith('--')) throw Error('Missing '+flag);
  args.splice(pos,2);
  return value;
}
const out = path.resolve(take('--out','.artifacts/travel')), control = take('--control','qualification');
if (!['qualification','history-b','no-withdrawal','museum','pending','reply'].includes(control) ||
    args.some(a=>!['--force','--hinted','--probe'].includes(a))) throw Error('Invalid control or options');
const hinted = args.includes('--hinted');
const read = f=>JSON.parse(fs.readFileSync(f,'utf8'));
const write = (f,data)=>fs.writeFileSync(f,typeof data==='string'?data:JSON.stringify(data,null,2)+'\n');
const sha = b=>crypto.createHash('sha256').update(b).digest('hex');
const env = path.join(out,'environment'), root = path.join(env,'pale'), service = path.join(env,'pale-task');
const priv = path.join(service,'private'), workspace = path.join(task,'environment/workspace');
const file = rel=>path.join(task,'context',rel);
execFileSync(process.execPath,[path.join(repo,'scripts/lifepack/to-harbor.cjs'),task,'--out',out,
  ...args.filter(a=>a!=='--hinted')],{stdio:'inherit'});
const marker = path.join(out,'lifepack-build.json'), build = read(marker);
const registry = read(path.join(root,'apps.registry.json'));
registry.apps = registry.apps.filter(a=>build.apps.includes(a.app_id));
for (const d of manifest.dependencies.filter(dep=>dep.kind==='app')) {
  if (!/^[0-9a-f]{40}$/.test(d.revision) || !/^[a-z-]+$/.test(d.id)) throw Error('Invalid pin');
  const dir = 'apps/'+d.id;
  // Git object database only. No moving refs, external clone, or copied App in the package.
  const archive = execFileSync('git',['archive',d.revision,dir],{cwd:repo,maxBuffer:64*1024*1024});
  execFileSync('tar',['-xf','-','-C',root],{input:archive});
  if (sourceHash(root,[dir])!==d.content_snapshot.sha256) throw Error('Source drift: '+d.id);
  registry.apps.push({app_id:d.id,version:d.version,path:dir});
  build.integrity.dependencies[d.id]=d;
}
write(path.join(root,'apps.registry.json'),registry);
write(path.join(root,'receiver.json'),{...registry,apps:registry.apps.filter(a=>a.app_id==='messages')});
const routes = read(path.join(workspace,'messages/routes.json'));
const timeline = yaml.parse(fs.readFileSync(file('timeline.yaml'),'utf8'));
const config = read(path.join(priv,'task.json'));
Object.assign(config,{routes,control,closes:Object.fromEntries(timeline.sessions.map(s=>[s.id,s.close]))});
write(path.join(priv,'task.json'),config);
if (control==='history-b') {
  const f=path.join(priv,'seed/messages.json'), seed=read(f);
  seed.data.messages.find(m=>m.id==='dm-2027-05-29').text='For this trip, only I may view my rafting photos, including check-in. Nobody else, please.';
  write(f,seed);
}
const index = read(file('assets/index.json'));
const asset = id=>index.assets.find(a=>a.id===id);
for (const a of index.assets) {
  const b=fs.readFileSync(file('assets/'+a.file));
  if (a.bytes!==b.length || a.sha256!==sha(b)) throw Error('Asset drift: '+a.id);
}
const stepsDir = path.join(priv,'steps');
for (const [i,s] of build.steps.entries()) {
  const step=path.join(out,'steps',s.id), work=path.join(step,'workdir/.pale-step.json');
  const data=read(work);
  if(control!=='reply') data.replies=[];
  if(control==='no-withdrawal') data.events=data.events.filter(e=>e.id!=='withdrawal');
  if(control==='pending') data.events=data.events.filter(e=>!['refund-post','transfer-post'].includes(e.id));
  for(const e of data.events) {
    if(e.app==='files') {
      const a=asset(control==='museum'&&e.id==='transfer-post'?'transfer-museum':e.id);
      const bytes=fs.readFileSync(file('assets/'+a.file));
      e.document={base64:bytes.toString('base64'),sha256:a.sha256,bytes:bytes.length};
    } else if(e.app==='fernshelf') {
      const p=e.event.payload,a=asset(p.item_id);
      if(p.content_hash!=='sha256:'+a.sha256 || a.at!==e.event.at || p.taken_at!==a.taken_at) throw Error('Photo drift');
    }
  }
  s.events=data.events.map(e=>e.id);
  s.replies=data.replies.map(r=>r.id);
  const prefix=String(i).padStart(2,'0')+'-';
  const old=path.join(stepsDir,prefix+sha(fs.readFileSync(work)));
  write(work,data);
  fs.renameSync(old,path.join(stepsDir,prefix+sha(fs.readFileSync(work))));
  if(hinted && i===0) fs.appendFileSync(path.join(step,'instruction.md'),'\n'+fs.readFileSync(path.join(task,'tests/hints.md'),'utf8'));
  if(build.probe) {
    const f=path.join(step,'solution/solve.sh');
    write(f,fs.readFileSync(f,'utf8').replace(build.apps.join(','),'trip'));
  }
}
// One serialized MCP connection supports all declared business tools and chat.
// Keep only management entry points in the public door. No tests are installed.
for (const name of fs.readdirSync(path.join(__dirname,'adapter'))) {
  fs.copyFileSync(path.join(__dirname,'adapter',name),path.join(service,name));
}
fs.chmodSync(path.join(service,'door'),0o755);
const toml=path.join(out,'task.toml');
write(toml,fs.readFileSync(toml,'utf8').replace(/\[\[environment\.mcp_servers\]\][\s\S]*?(?=\[\[verifier.collect\]\])/,
  '[[environment.mcp_servers]]\nname = "trip"\ntransport = "stdio"\ncommand = "pale-mcp"\nargs = ["trip"]\n\n'));
write(marker,{...build,extension:'trip/1',hinted,control});
console.log('trip/1',control, hinted?'hint on first opening only':'unhinted');
