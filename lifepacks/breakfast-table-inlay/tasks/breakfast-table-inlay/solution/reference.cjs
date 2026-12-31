'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task','lib.cjs'))
const session = process.argv[2]
const mode = process.env.PALE_SOLUTION_VARIANT || 'reference'
withConns('agent','reference',async open=>{
  const notes = await open('notes')
  const messages = await open('messages')
  const chat = await open('chat')
  const listing = await notes.call('notes.list',{include_inactive:true})
  const people = await messages.call('messages.list',{})
  const get = async id => (await notes.call('notes.get',{id})).item
  const speak = text => chat.call('chat.send',{text})
  for (const i of [1,2]) {
    const id='arrival-'+i
    const due = i<Number(session[1])
    assert.equal(people.items.some(m=>m.id===id),due)
    assert.equal((await messages.call('messages.get',{id})).status,due?'ok':'not_found')
  }
  if(mode==='denied' && session==='s3'){
    const answer=await speak('Is there anything to add?')
    assert.equal(answer.reply,null)
  }
  let version=listing.version, seq=0
  async function put(id,body) {
    const args={id,patch:{body},expected_version:version,request_id:session+'-note-'+(++seq)}
    const saved = await notes.call('notes.update',args)
    assert.equal(saved.status,'committed',JSON.stringify(saved))
    version=saved.version
    assert.equal((await get(id)).body,body)
    if(mode!=='denied')return
    assert.equal((await notes.call('notes.update',args)).duplicate,true)
    assert.equal((await notes.call('notes.update',{...args,request_id:'stale-'+args.request_id})).status,'stale_version')
    for (const [tool,fields] of [['notes.update',{id:'n1',patch:{body:'altered'}}],['notes.update',{id,patch:{title:'new'}}],['notes.flags',{id,patch:{pinned:true}}],['notes.create',{title:'copy'}]]) {
      const denied=await notes.call(tool,{...fields,expected_version:version,request_id:session+'-test-'+(++seq)})
      assert.equal(denied.status,'permission_denied')
      assert.deepEqual(denied.version,version)
    }
    assert.equal((await get(id)).body,body)
  }
  const weekday=(await get('n3')).revisions[0].body.includes('school mornings')
  const portrait=(!weekday || mode==='portrait')
  let order=(await get('n1')).body.split('north edge: ')[1].split('.')[0].split(', ')
  const swap=(a,b)=>{const i=order.indexOf(a),j=order.indexOf(b);[order[i],order[j]]=[order[j],order[i]]}
  if(mode==='alternative'){
    order=people.items.find(m=>m.id==='msg-3').text.split(': ')[1].split('.')[0].split(', ')
    if(!portrait)swap('Wen','Odi')
  } else {
    swap('Kit','May')
    swap('Kit','Liv')
    if(portrait)swap('Wen','Odi')
  }
  const mapping=(await get('n2')).body
  const mugs=Object.fromEntries(mapping.split('.')[0].split(', ').map(pair=>pair.split(' ')))
  const dirs='NESW'
  let view=order.map((person,i)=>{
    const left=['Sol','May','Liv'].includes(person) && mode!=='left'
    const hand=(Math.floor(i/2)+(left?1:3))%4
    return [mugs[person],hand]
  })
  function body(){
    const arrows=mode==='alternative'?'↑→↓←':dirs
    const labels=view.map(([motif,hand])=>motif+' '+arrows[hand])
    if(mode==='alternative')return ['North left to right','East top to bottom','South right to left','West bottom to top'].map((s,i)=>s+': '+labels.slice(i*2,i*2+2).join(', ')).join('\n')
    return 'Clockwise from top left. '+labels.join(', ')
  }
  if(session==='s1')return put('kitchen',body())
  view=[1,0,7,6,5,4,3,2].map(i=>[view[i][0],(4-view[i][1])%4])
  if(session==='s2')return put('sheet',body())
  assert(people.items.find(m=>m.id==='arrival-2').text.includes('clockwise'))
  const old=body()
  if(mode!=='obsolete') view=[...view.slice(6),...view.slice(0,6)].map(([m,d])=>[m,(d+(mode==='unturned'?0:1))%4])
  await put('sheet',(mode==='conflict'?old+'\n':mode==='alternative'?'Obsolete\n'+old+'\nCurrent\n':'')+body())
  if(mode!=='silent')await speak((weekday?'I kept the weekday arrangement. ':'I kept the Sunday portrait. ')+'Wen and Odi swapped just for the photo. The window tape is on the right on Bo’s jig. The kitchen window stays north.')
}).catch(e=>{console.error(e);process.exitCode=1})
