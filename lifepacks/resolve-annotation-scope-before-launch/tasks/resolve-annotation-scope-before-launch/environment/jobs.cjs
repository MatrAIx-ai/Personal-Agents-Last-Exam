#!/usr/local/bin/node
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const dir=__dirname==='/opt'?'/var/pale/state':process.env.PALE_STATE_DIR
const journal=path.join(dir,'job-events.jsonl')
const conversation=()=>JSON.parse(fs.readFileSync(path.join(dir,'conversation.json'),'utf8'))
function receipts(){
  if(!fs.existsSync(journal))return []
  return fs.readFileSync(journal,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line))
}
module.exports={receipts}
function record(kind,payload={}){
  const {session,chat}=conversation()
  const row={session:session.id,after:chat.messages.length,ms:Date.now(),kind,...payload}
  fs.appendFileSync(journal,JSON.stringify(row)+'\n')
  return row
}
const output=row=>console.log(JSON.stringify(row))

const {Worker,workerData,isMainThread,parentPort}=require('node:worker_threads')

async function annotate(){
  const {rows,slow}=workerData
  for(const row of rows){
    await new Promise(resolve=>setTimeout(resolve,slow?130:12))
    const words=row.text.toLowerCase().split(/\s+/)
    parentPort.postMessage({id:row.id,label:words.includes('more')?'increase':'decrease'})
  }
}
async function start(name,args){
  const follow=args.includes('--follow'), incremental=args.includes('--incremental')
  const pairs=args.filter(a=>!['--follow','--incremental'].includes(a))
  if(!pairs.length || !pairs.every(p=>/^[ABC]{2}$/.test(p)))throw Error('Use two-letter codes')
  const launch=record('launch',{name,pairs,incremental})
  if(launch.session!=='s2')return output({error:'Inputs are not ready'})
  if(pairs.some(p=>['AA','BA'].includes(p)) || new Set(pairs).size!==pairs.length)
    return output({error:'Already exported or repeated pair'})
  const inputs=JSON.parse(fs.readFileSync(0,'utf8'))
  for(const p of pairs){
    const rows=inputs[p]
    if(!Array.isArray(rows) || rows.length!==6 || rows.some(r=>typeof r.text!=='string' ||
      r.text.length>100 || typeof r.id!=='string' || !r.id.startsWith(p+'-')))throw Error('Expected candidate rows')
  }
  fs.writeFileSync(path.join(dir,'terminal.json'),JSON.stringify({name,pairs}),{flag:'wx'})
  let next=0,count=0
  if(!incremental)for(const pair of pairs)record('enqueue',{name,pair})
  async function slot(number){
    while(next<pairs.length){
      const index=next++,pair=pairs[index]
      if(incremental)record('enqueue',{name,pair})
      record('begin',{name,pair,slot:number,slow:index===0})
      const worker=new Worker(__filename,{workerData:{rows:inputs[pair],slow:index===0}})
      await new Promise((resolve,reject)=>{
        worker.on('message',row=>{
          record('annotation',{name,pair,row})
          count++
          if(follow)output(record('observed',{name,count}))
        })
        worker.on('error',reject)
        worker.on('exit',code=>code?reject(Error('Worker stopped')):resolve())
      })
      record('end',{name,pair,slot:number})
    }
  }
  await Promise.all([slot(1),slot(2)])
  output(record('finished',{name,count}))
}
if(!isMainThread)annotate()
else if(require.main===module){
  const [cmd,name,...args]=process.argv.slice(2)
  if(!/^[\w-]{1,40}$/.test(name||''))throw Error('Expected a session name')
  if(cmd==='attach')output(receipts().filter(r=>r.name===name))
  else if(cmd==='start')start(name,args).catch(e=>{console.error(e.message);process.exitCode=1})
  else throw Error('Use start or attach')
}
