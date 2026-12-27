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
  const read = async id => {
    const result = await files.call('files.read', { id })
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

  const fs = require('node:fs')
  const {execFileSync}=require('node:child_process')
  const target=notes.find(n=>n.id==='entry-1').body.match(/d-\d+/)[0]
  const id=variant==='preview' ? target==='d-72'?'d-36':'d-72' : target
  const copies={}
  for (const key of ['d-72','d-36']) copies[key]=JSON.parse(await read(key))
  const deck=copies[id]
  const filename='Group meeting.json'
  if (session==='s1') {
    if(variant==='early') await put('Working notes.txt','Changed before review.')
    return say('The training update needs a concrete flow, two equations and speaker notes. I’ll wait for the agenda.')
  }
  if (variant==='question') await say('Any last preferences for the slide?')
  const slide=variant==='position'?deck.slides[5]:deck.slides.find(s=>s.id==='training-update')
  const alt=variant==='equivalent'
  slide.title='How one reward changes the next choice'
  slide.text='A positive reward makes the sampled action more likely on the next draw.'
  slide.notes='First sample an action from the current policy. Observe its reward. Then update the policy by weighting the gradient of the chosen action’s log probability by that reward. Averaging these steps estimates the gradient of expected reward.'
  slide.math=[
    {label:'Expected reward',latex:alt?String.raw`J = \sum_a \pi_\theta(a) r(a)`:String.raw`J(\theta) = \mathbb{E}_{a \sim \pi_\theta}[r(a)]`},
    {label:'Policy gradient',latex:alt?String.raw`\nabla J = \sum_a \pi_\theta(a) \nabla \log \pi_\theta(a) r(a)`:String.raw`\nabla_\theta J(\theta) = \mathbb{E}_{a \sim \pi_\theta}[r(a) \nabla_\theta \log \pi_\theta(a)]`}
  ]
  if(variant==='conditional') {
    for (const item of slide.math) item.latex=item.latex
      .replace('\\pi_\\theta}', '\\pi_\\theta,r\\sim p(\\cdot\\mid a)}').replace('r(a)','r')
  }
  slide.diagram={
    nodes:[{id:'a',label:'Sample an action'},{id:'r',label:'Observe its reward'},{id:'u',label:'Update the policy'}],
    arrows:[['a','r'],['r','u']]
  }
  if (['chain','bad-chain'].includes(variant)) {
    slide.math[0].latex+=String.raw` = \sum_{a}\pi_{\theta}(a)\,r(a)`
    if (variant==='bad-chain') slide.math[0].latex+=' = 0'
  }
  if (variant==='policy-mean') {
    for (const m of slide.math) m.latex=m.latex.replace('a \\sim \\pi_\\theta','\\pi_\\theta')
  }
  if (variant==='step') slide.notes='Sample an action, observe the reward, then step in the direction of the reward-weighted log-probability gradient.'
  if (['quotes','agenda-change'].includes(variant)) {
    const agenda=deck.slides.find(s=>s.id==='agenda')
    assert.ok(agenda.notes.includes('’'))
    agenda.notes=agenda.notes.replace('’',"'")
    if (variant==='agenda-change') agenda.notes+=' Skip this round.'
  }
  if (variant==='comparison-style') {
    assert.equal(id,'d-72')
    assert.equal(deck.style.title,'navy')
    assert.equal(copies['d-36'].style.title,'teal')
    deck.style=copies['d-36'].style
  }
  if(variant==='lost') deck.slides.splice(5,1)
  if(variant==='flat') slide.math=[]
  if(variant==='wrong') slide.math[1].latex=slide.math[1].latex.replace('\\log','')
  if(variant==='backward') slide.diagram.arrows=[['u','r'],['r','a']]
  if(variant==='clip') slide.diagram.nodes[0].label+='sample'.repeat(85)
  let bytes=JSON.stringify(deck,null,2)
  if(variant==='scratch') bytes=await read(await put('Draft.json',bytes))
  await put(filename,bytes,id)
  const saved=await read(id)
  if (!['flat','clip','position'].includes(variant)) {
    const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'preview-'))
    const input=path.join(dir,'saved.json')
    fs.writeFileSync(input,saved)
    const renderer=path.join(process.env.PALE_TASK_DIR || '/opt/pale-task','../render/render.cjs')
    const local=path.join(process.env.PALE_TASK_DIR || '/opt/pale-task','../render.cjs')
    execFileSync(process.execPath,[fs.existsSync(local)?local:renderer,input,path.join(dir,'slide.png')])
    fs.rmSync(dir,{recursive:true})
  }
  const versionNo=(await files.call('files.read',{id})).number
  await say(variant==='handoff'?'Done.':id+' v'+versionNo+' saved. I reopened and rendered the slide to check both equations and the diagram labels.')

}).catch(error => { console.error(error); process.exitCode = 1 })
