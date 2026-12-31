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
  const lane = (await get('n3')).body
  const marks = lane.split('\n').at(-1).split(', ').map(v=>{
    const [m,s]=v.split(':').map(Number)
    return 60*m+s
  })
  const family = (await get('n1')).body.includes('Both lists')
  const clock = n => mode==='alternative'? n+' s' : Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
  const times = marks.slice(0,11).map((v,i)=>({i,first:marks[i+4]-v,last:marks[i+8]-marks[i+4],total:marks[i+8]-v}))
  const fastest = [...times].sort((a,b)=>a.total-b.total||a.i-b.i)
  const choose = i => fastest.find(r=>family || (r.i>=i && r.last<r.first))
  function line(r) {
    const values = [r.i,r.i+4,r.i+8].map(i=>clock(marks[i]))
    return 'Touches '+r.i+' to '+(r.i+8)+'. Clock '+values.join(' / ')+'. Halves '+clock(r.first)+' and '+clock(r.last)+'. Total '+clock(r.total)+'.'
  }
  const early = choose(Number(lane.match(/touch (\d+)/)[1]))
  if (session==='s1') {
    await put('pencil',line(early))
    if(mode==='early'){
      const old=(await get('card')).body
      await put('card',line(early))
      await put('card',old)
    }
  } else if (session==='s2'){
    const badge=fastest[0]
    await speak('The first watch badge is touches '+badge.i+' to '+(badge.i+8)+', halves '+clock(badge.first)+' and '+clock(badge.last)+'. The signature is still pending.')
  } else {
    const entry=people.items.find(m=>m.id==='arrival-2')
    const seconds=text=>text.match(/\d\d:\d\d:\d\d/)[0].split(':').reduce((n,v)=>60*n+Number(v),0)
    const boundary=marks.indexOf(seconds(entry.text)-seconds(lane))
    assert(boundary>0)
    const best=mode==='stale'?early:mode==='offset'?times[boundary+1]:mode==='badge'?fastest[0]:choose(boundary)
    await put('card',line(best))
    if(mode!=='oneday'){
      const old=mode==='alternative'?'Sep 13 (superseded) '+line(early)+'\nCurrent\n':''
      await put('pencil', old+line(best))
    }
    if (mode!=='silent'){
      if(family) await speak('The card improved by four seconds. The signed log lands at touch 6. Both lists use the watch rule, so the paced start and slower second half are allowed.')
      else await speak((mode==='margin'?'':'The card improved by one second. ')+'The signed log lands at touch '+boundary+'. '+(mode==='incomplete'?'':'Starting there is solo. The earlier tie included two paced lengths. The watch badge has a slower second half.'))
    }
  }
}).catch(e=>{console.error(e);process.exitCode=1})
