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

const specs={'run-a':[12,20,2],'run-b':[9,15,3]}
function status(){
  const rows=receipts().filter(e=>e.kind==='output')
  return Object.fromEntries(Object.entries(specs).map(([id,[initial,total]])=>{
    const fresh=rows.filter(e=>e.run===id)
    const final=initial+fresh.length
    return [id,{initial,final,next:final===total?null:final+1,
      status:final===total?'complete':fresh.length?'paused':'stopped',fresh}]
  }))
}
if(require.main===module){
  const [command,...args]=process.argv.slice(2)
  const limit=args.at(-1)?.match(/^--limit=([1-9]\d?)$/)
  if(limit)args.pop()
  if(command==='status'){
    const result=status()
    record('inspection',{positions:Object.fromEntries(Object.entries(result).map(([id,r])=>[id,r.next]))})
    output(result)
  }else if(command==='replay' && Object.hasOwn(specs,args[0])){
    record('cache',{run:args[0]})
    output({cached:true,id:1,value:1+specs[args[0]][2]})
  }else if(command==='resume' && args.length && args.every(id=>Object.hasOwn(specs,id))){
    const opened=record('resume',{runs:args})
    if(opened.session==='s2'){
      for(const run of args){
        const [,total,bias]=specs[run]
        const first=status()[run].next
        if(!first)continue
        const end=limit?Math.min(total,first+Number(limit[1])-1):total
        for(let id=first;id<=end;id++){
          let value=bias
          for(let i=1;i<=id;i++)value+=i*i
          record('output',{run,id,value})
        }
      }
    }
    output(status())
  }else{
    if(command==='resume')record('rejected')
    output({error:'invalid command'})
  }
}
