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
execFileSync(process.execPath,[path.join(repo,'scripts/lifepack/to-harbor.cjs'),path.join(root,'tasks/appointment-note-partial-plan-adoption'),'--out',output,...(args.includes('--probe')?['--probe']:[]),...(args.includes('--hinted')?['--hinted']:[])],{stdio:'inherit'});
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
  const publicWorkdir=path.join(output,'steps',step,'workdir');
  if(fs.existsSync(publicWorkdir))oracleReadable(publicWorkdir);
  const reference=path.join(output,'steps',step,'solution','reference');
  if(fs.existsSync(reference))oracleReadable(reference);
}
