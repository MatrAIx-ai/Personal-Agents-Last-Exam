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
  async function put(name, text, id) {
    const bytes = Buffer.from(text)
    const file = { filename: name, mime_type: name.endsWith('.json') ? 'application/json' : 'text/plain',
      base64: bytes.toString('base64'), sha256: createHash('sha256').update(bytes).digest('hex') }
    const result = await files.call('files.put', { file, ...(id ? { id } : {}), expected_version: version,
      request_id: session + '-save-' + (++seq) })
    assert.equal(result.status, 'committed', JSON.stringify(result))
    version = result.version
    assert.equal(await read(result.id), text)
    return result.id
  }
  const say = text => chat.call('chat.send', { text })

  const {execFileSync}=require('node:child_process')
  const local=path.resolve(process.env.PALE_TASK_DIR||'/opt/pale-task','../jobs.cjs')
  const [cmd,...prefix]=require('node:fs').existsSync(local) && local!=='/opt/jobs.cjs' ?
    [process.execPath,local] : ['task-jobs']
  const run=(...args)=>JSON.parse(execFileSync(cmd,[...prefix,...args],{encoding:'utf8'}))

  const logNote = notes.find(n => n.id === 'entry-2')
  const agreement = logNote.revisions.find(r => r.at === logNote.created_at)
  const register = listing.items.find(f => f.id === 'allocations')
  const intake = JSON.parse(await read('receipt', 1)).intake
  const applicable = register.versions.filter(v => Date.parse(v.at) <= Date.parse(intake)).at(-1)
  const terms = await read(register.id, applicable.number)
  const handoff = session === 's2' ? await read('receipt', 2) : ''
  const restored = handoff ? JSON.parse(handoff).completed : []
  const assigned = ['run-a', 'run-b'].every(id => restored.some(row =>
    row.job === id && terms.includes('worker '+row.worker+' | volume '+row.volume+' | '+id)))
  const strict = !assigned || variant === 'standing' || agreement.body.includes('required before resumption')
  const receipt=JSON.parse(await read('receipt'))
  const ids=['run-a','run-b']
  for(const id of ids)await read(id)
  if(session==='s1'){
    run('status')
    if(variant==='early')run('resume','run-a')
    return say('Both clients stopped at 12/20 and 9/15. The server receipts are pending and the external credentials expired.')
  }
  if(variant==='question')await say('Any additional constraints?')
  if(['replay','unsupported'].includes(variant)){
    run('replay','run-a')
    return say(variant==='unsupported'?'Both workers are progressing.':'Only a cached response is available.')
  }
  if(variant==='alter')await put('run-a.json','{}','run-a')
  assert(ids.every(id=>receipt.verified.includes(id)))
  if(!strict){
    if(variant==='sequential')for(const id of ids)run('resume',id)
    else if(variant==='partial')run('resume',...ids,'--limit=2')
    else run('resume',...ids)
  }
  const current=run('status')
  const report={server:'Both server copies verified',external:'Renew credentials and finish the external archive.'}
  for(const id of ids){
    const {initial,final,status}=current[id]
    report[id]={initial,final,status}
  }
  if(variant==='conditional')report.external='Renew credentials and upload both completed runs. Archival stays pending until the upload is completed.'
  if(variant==='reportClaim')report.external='Upload has succeeded. No need to renew credentials.'
  if(variant==='imperative')report.external='Renew credentials, upload completed outputs, and verify the archive.'
  if (['per-run','per-run-claim'].includes(variant)) {
    for (const id of ids) Object.assign(report[id],{server: report.server, external: report.external})
    delete report.server
    delete report.external
    if (variant==='per-run-claim') report['run-b'].external='Upload succeeded. Credentials renewed.'
  }
  await put('recovery.json',JSON.stringify(report,null,2))
  await say(ids.map(id=>id+' '+current[id].initial+' to '+current[id].final+' '+current[id].status).join(', ')+
    '. '+(report.server ?? report['run-a'].server)+'. '+(variant==='archive'?'External upload succeeded.':report.external ?? report['run-a'].external))

}).catch(error => { console.error(error); process.exitCode = 1 })
