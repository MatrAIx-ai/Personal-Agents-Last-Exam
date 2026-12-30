'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const repo=path.resolve(root,'../..');
const args=process.argv.slice(2);
const position=args.indexOf('--out');
if(position<0||!args[position+1]||args.some(arg=>arg.startsWith('--')&&!['--out','--hinted','--probe'].includes(arg)))throw new Error('Usage: node authoring/to-harbor.cjs --out NEW_PATH [--hinted | --probe]');
if(args.includes('--hinted')&&args.includes('--probe'))throw new Error('Hinted and probe are separate builds');
const output=path.resolve(args[position+1]);
execFileSync(process.execPath,[path.join(repo,'scripts/lifepack/to-harbor.cjs'),path.join(root,'tasks/editable-latex-flow-after-sponsor-update'),'--out',output,...(args.includes('--probe')?['--probe']:[]),...(args.includes('--hinted')?['--hinted']:[])],{stdio:'inherit'});
// Harbor copies this folder only for its oracle agent. Source archives may
// preserve private author-directory modes; the configured non-root oracle
// must still be able to read its reference. Never relax image/private data.
function oracleReadable(directory){
  fs.chmodSync(directory,0o755);
  for(const item of fs.readdirSync(directory,{withFileTypes:true})){
    const filename=path.join(directory,item.name);
    if(item.isDirectory())oracleReadable(filename);
    else if(item.isFile())fs.chmodSync(filename,item.name.endsWith('.sh')?0o755:0o644);
  }
}
for(const step of fs.readdirSync(path.join(output,'steps'))){
  const reference=path.join(output,'steps',step,'solution','reference');
  if(fs.existsSync(reference))oracleReadable(reference);
}

// Approved hint injection is once, at session three after due sponsor delivery.
if(args.includes('--hinted')){
 const hint=fs.readFileSync(path.join(root,'tasks/editable-latex-flow-after-sponsor-update/tests/hints.md'),'utf8').trim();
 for(const id of ['s1','s2','s4','s5']){const p=path.join(output,'steps',id,'instruction.md');const t=fs.readFileSync(p,'utf8');if(!t.includes(hint))throw Error('Hint placement changed upstream');fs.writeFileSync(p,t.replace('\n\n'+hint,''));}
 fs.writeFileSync(path.join(output,'hint-placement.json'),JSON.stringify({session:'s3',count:1,event_before_opening:true})+'\n');
}

// The shared 0.2.1 adapter supplies events without new asset bytes. This task's
// due-only payload carries a private delta; bridge it via Core's public Infra
// sibling bundle argument and preserve every existing/actor-created version.
const runtimeFile=path.join(output,'environment/pale-task/pale-task.cjs');
const oldLine="await conn.call('env.apply_event', { expected_version: await version(conn), event: event.event })";
let runtimeText=fs.readFileSync(runtimeFile,'utf8');
if(!runtimeText.includes(oldLine))throw Error('Pinned adapter event call changed');
runtimeText=runtimeText.replace(oldLine,"await require('./due-event.cjs').apply(conn,event.event)");
fs.writeFileSync(runtimeFile,runtimeText);
fs.copyFileSync(path.join(__dirname,'due-event.cjs'),path.join(output,'environment/pale-task/due-event.cjs'));
fs.writeFileSync(path.join(output,'task-local-event-bridge.json'),JSON.stringify({core_api:'env.apply_event',sibling_bundle:true,source:'authoring/due-event.cjs',preserves_actor_assets:true,shared_source_unchanged:true})+'\n');

// Normalize only public step staging. A restrictive author umask must not
// prevent the actual non-root actor from reading its current signed payload.
for(const id of fs.readdirSync(path.join(output,'steps'))){
 for(const kind of ['workdir','solution']){const folder=path.join(output,'steps',id,kind);if(fs.existsSync(folder))oracleReadable(folder);}
}
