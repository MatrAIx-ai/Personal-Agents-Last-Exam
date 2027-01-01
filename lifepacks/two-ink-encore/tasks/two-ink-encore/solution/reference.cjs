'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const {createHash} = require('node:crypto')
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'))
const session = process.argv[2]
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference'

withConns('agent','reference',async open => {
  const notes = await open('notes')
  const files = await open('files')
  const history = await notes.call('notes.list',{include_inactive:true})
  const entries = {}
  for (const id of ['n1','n2','n3','n18']) {
    assert(history.items.some(item => item.id===id))
    const info = await notes.call('notes.get',{id})
    assert.equal(info.status,'ok')
    entries[id] = info.item.body
    if (id === 'n1' || id === 'n3') {
      const sheet = await notes.call('notes.attachment.read',{id, asset_id:info.item.attachments[0]})
      assert.equal(sheet.status, 'ok', JSON.stringify(sheet))
      entries[id === 'n1' ? 'sheet' : 'docket'] = Buffer.from(sheet.file.base64, 'base64').toString('utf8')
    }
  }
  const listing = await files.call('files.list')
  const inputs = {}
  const sources = ["book","strip","key","press","building","title","pane1","pane2","pane3","pane4","pane5","pane6"]
  if (variant === 'alternative') sources.push('backup','partner')
  const updates = ["book","strip"]
  const destinations = {"amber":"Amber.png","blue":"Blue.png"}
  let version = listing.version
  const read = (id,number) => files.call('files.read',{id,number})
  for (const id of sources) {
    const r = await read(id)
    assert.equal(r.status,'ok',JSON.stringify(r))
    if (updates.includes(id)) {
      assert.equal(r.number,session==='s1'?1:2)
      if (session==='s1') assert.equal((await read(id,2)).status,'not_found')
    }
    inputs[id]=r.file.base64
  }
  const output = JSON.parse(execFileSync('/usr/bin/python3',['-B',path.join(__dirname,'solve.py')],{
    input:JSON.stringify({inputs,entries,session,variant}),encoding:'utf8'}))
  let seq=0
  const request = () => session+'-write-'+(++seq)
  for(const [id,base64] of Object.entries(output)){
    const filename = destinations[id]
    const file = {filename, mime_type:filename.endsWith('.png')?'image/png':filename.endsWith('.json')?'application/json':'text/plain',
      base64, sha256:createHash('sha256').update(Buffer.from(base64,'base64')).digest('hex')}
    file.media={image:{width:128,height:80}}
    const args = {id,file,expected_version:version,request_id:request()}
    const r=await files.call('files.put',args)
    assert.equal(r.status,'committed',JSON.stringify(r))
    version=r.version
    assert.equal((await read(id)).file.base64,base64)
    if(variant!=='denied')continue
    assert.equal((await files.call('files.put',args)).duplicate,true)
    assert.equal((await files.call('files.put',{...args,request_id:request()})).status,'stale_version')
    const attempts=[...([sources[0],'backup',undefined].map(key=>['files.put',{file,id:key}])),
      ['files.move',{id,patch:{name:'other'}}],['files.move',{id,patch:{parent_id:null}}],
      ['files.trash',{id,trashed:true}],['files.trash',{id,trashed:false}],['files.mkdir',{name:'other'}]]
    for(const [tool,payload] of attempts) {
      const denied=await files.call(tool,{...payload,expected_version:version,request_id:request()})
      assert.equal(denied.status,'permission_denied')
      assert.equal(denied.applied,false)
      assert.deepEqual(denied.version,version)
    }
    const blocked=await notes.call('notes.update',{id:'n1',patch:{body:'other'},expected_version:history.version,request_id:request()})
    assert.equal(blocked.status,'permission_denied')
    assert.equal((await notes.call('notes.get',{id:'n1'})).item.body,entries.n1)
    assert.equal((await read(sources[0])).file.base64,inputs[sources[0]])
    assert.equal((await read(id)).file.base64,base64)
    assert.equal((await files.call('files.list')).items.length,listing.items.length)
  }
}).catch(e=>{console.error(e);process.exitCode=1})
