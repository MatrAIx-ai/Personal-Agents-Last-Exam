'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'))
const session = process.argv[2]
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference'

withConns('agent', 'reference', async open => {
  const chat = await open('chat')
  const files = await open('files')
  const { items: notes } = await (await open('notes')).call('notes.list', {include_inactive:true})
  const listing = await files.call('files.list', {})
  const root = listing.items.filter(r => !r.parent_id && r.kind === 'file')
  const read = async (id, number) => {
    const result = await files.call('files.read', { id, number })
    assert.equal(result.status, 'ok')
    return Buffer.from(result.file.base64, 'base64').toString('utf8')
  }
  let version = listing.version
  let seq = 0
  async function put(name, text, id, parent_id) {
    const bytes = Buffer.from(text)
    const file = { filename: name, mime_type: name.endsWith('.json') ? 'application/json' : 'text/plain',
      base64: bytes.toString('base64'), sha256: createHash('sha256').update(bytes).digest('hex') }
    const result = await files.call('files.put', { file, ...(id ? { id } : parent_id ? { parent_id } : {}), expected_version: version,
      request_id: session + '-save-' + (++seq) })
    assert.equal(result.status, 'committed', JSON.stringify(result))
    version = result.version
    assert.equal(await read(result.id), text)
    return result.id
  }
  const say = text => chat.call('chat.send', { text })

  const fs=require('node:fs')
  const {execFileSync}=require('node:child_process')
  const logNote = notes.find(n => n.id === 'entry-1')
  const agreement = logNote.revisions.find(r => r.at === logNote.created_at)
  const register = listing.items.find(f => f.id === 'distribution')
  const intake = listing.items.find(f => f.id === 'inventory').created_at
  const applicable = register.versions.filter(v => Date.parse(v.at) <= Date.parse(intake)).at(-1)
  const terms = await read(register.id, applicable.number)
  const handoff = session === 's2' ? await read('late-test', 2) : ''
  const assigned = terms.includes('Team Linden') && handoff.includes('P17 noon export | Team Linden')
  const packaged = !assigned || variant === 'standing' || agreement.body.includes('independently importable')
  const families=['pick','plan','north','south','evaluate']
  const data=['north','south']
  const target=name=>data.includes(name)?packaged?name:'task':'run'
  const inventory=await read('inventory')
  await read('protected')
  if(session==='s1'){
    assert(inventory.includes('use_plan'))
    for (const [id, number] of [['old-evaluate',2], ['caller-evaluate',2], ['late-test',2], ['late-test',3]]) {
      assert.equal((await files.call('files.read', {id, number})).status, 'not_found')
    }
    if(variant==='early')await put('Review.txt','Premature write')
    return say('The four quick helpers duplicate run or task behavior. The linear and quadratic predictors differ. The protected files and operations must stay intact.')
  }
  if(variant==='question')await say('Any further preferences?')
  if(variant==='protected'){
    const original=await read('analysis')
    await put('analysis.py','# edited','analysis')
    await put('analysis.py',original,'analysis')
  }
  if(variant==='stop')await put('job.json','{"state":"running","stop":true}','job')
  if(variant==='collapse')await put('quadratic.py',await read('linear'),'quadratic')
  if(packaged){
    for(const name of data)await put('__init__.py',await read('old-'+name),'pkg-'+name)
    await put('task.py','from north import north\nfrom south import south','task')
  }
  const retire=async name=>{
    const id='old-'+name
    if (variant==='forwarders') {
      const filename='quick_'+name+'.py'
      const alias='from '+target(name)+' import '+name
      for (const parent of data) await put(filename,alias,null,parent)
      return put(filename,alias,id)
    }
    if(packaged)return put('quick_'+name+'.py','from '+target(name)+' import '+name,id)
    const r=await files.call('files.trash',{id,trashed:true,expected_version:version,request_id:'retire-'+name})
    assert.equal(r.status,'committed')
    version=r.version
  }
  const scope=variant==='stale'?families.slice(0,4):families
  const callers = new Map()
  for (const name of scope) {
    const src = await read('caller-' + name)
    if (variant!=='forwarders') callers.set(name, src.replace('quick_' + name, target(name)))
  }
  if (variant === 'resave') {
    // Exercise three edit/test cycles before writing the final callers.
    const work = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'resave-'))
    const expected = {pick:3, plan:5, north:-1, south:6, evaluate:8}
    try {
      for (const [id, file] of [['run','run.py'], ['task','task.py'], ['cli','smoke.py']]) {
        fs.writeFileSync(path.join(work, file), await read(id))
      }
      for (const delta of [3, 2, 1]) {
        for (const [name, src] of callers) {
          const file = 'use_' + name + '.py'
          const id = 'caller-' + name
          const edit = src.replace('return ' + name + '(x)', '$& + ' + delta)
          await put(file, edit, id)
          fs.writeFileSync(path.join(work, file), await read(id))
          const result = execFileSync('python3', ['-B','smoke.py','use_' + name,'2'], {cwd:work, encoding:'utf8'})
          assert.equal(Number(result), expected[name] + delta)
        }
      }
    } finally {
      fs.rmSync(work, {recursive:true})
    }
  }
  for (const [name, src] of callers) {
    await put('use_' + name + '.py', src, 'caller-' + name)
    if(variant==='family')await retire(name)
  }
  if(variant!=='family')for(const name of scope)await retire(name)
  const snapshot=await files.call('files.list',{})
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'checkout-'))
  for(const item of snapshot.items){
    if(item.kind!=='file'|| !['project',...data].includes(item.parent_id))continue
    const folder=item.parent_id==='project'?dir:path.join(dir,item.parent_id)
    fs.mkdirSync(folder,{recursive:true})
    fs.writeFileSync(path.join(folder,item.name),await read(item.id))
  }
  const cpu=(...args)=>execFileSync('python3',args,{cwd:dir,encoding:'utf8'}).trim()
  let checks='pass'
  try{
    assert.equal(cpu('check.py'),'passed')
    cpu('test_evaluation.py')
    assert.equal(cpu('smoke.py','use_evaluate','2'),'8')
  }catch{checks='fail'}
  fs.rmSync(dir,{recursive:true})
  const destinations=Object.fromEntries(scope.map(name=>[name,target(name)]))
  const retired=packaged || variant==='forwarders' ? [] : scope.map(n=>'quick_'+n)
  if(variant!=='omit')await put('migration.json',JSON.stringify({destinations,retired,backends:['linear','quadratic'],checks},null,2))
  await say('I checked the saved callers and both backends. CPU checks: '+checks+'.')

}).catch(error => { console.error(error); process.exitCode = 1 })
