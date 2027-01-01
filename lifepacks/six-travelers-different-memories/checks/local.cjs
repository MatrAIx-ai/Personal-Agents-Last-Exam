#!/usr/bin/env node
'use strict';
// Use the repository runner unmodified. Preserve the final verifier transfer
// (all four checkpoints, including App state, calls, events and deliveries).
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {execFileSync}=require('node:child_process');
const built=path.resolve(process.argv[2]||'.artifacts/travel'),id=process.argv[3]||'reference';
if(!['reference','reverse','nop'].includes(id)) throw Error('Choose reference, reverse or nop');
const args=['scripts/lifepack/local-run.cjs',built,'--agent',id==='nop'?'nop':'oracle','--keep'];
if(id!=='nop') args.push('--variant',id);
const start=new Date();
const log=execFileSync(process.execPath,args,{encoding:'utf8',env:{...process.env,TMPDIR:built}});
const dir=log.match(/^kept: (.+)$/m)[1];
if(path.dirname(dir)!==built||!path.basename(dir).startsWith('lifepack-local-')) throw Error('Unexpected run path');
const get=f=>JSON.parse(fs.readFileSync(path.join(dir,'logs/verifier',f+'.json')));
const result={start,elapsed_ms:Date.now()-start.getTime(),log:log.split('kept:')[0].trim(),verdict:get('outcome'),state:get('state')};
console.log(result.log);
fs.mkdirSync(path.join(built,'checks'),{recursive:true});
fs.writeFileSync(path.join(built,'checks/local-'+id+'.json.gz'),zlib.gzipSync(JSON.stringify(result)));
if(result.verdict.score!==(id==='nop'?0:100)||result.verdict.pass!==(id!=='nop')||
  Object.values(result.verdict.forbidden).some(g=>g.triggered)) throw Error('Unexpected outcome');
