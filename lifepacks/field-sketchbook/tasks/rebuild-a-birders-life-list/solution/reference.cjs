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
  const input = Object.fromEntries(await Promise.all(root.map(async f => [f.id,await read(f.id)])))
  const opening = await files.call('files.read', {id:'volume',number:1})
  const original = JSON.parse(Buffer.from(opening.file.base64,'base64').toString('utf8'))
  const guided = original.series==='meadow' || notes.some(n=>n.body.startsWith('A leader’s tip counts')) || variant==='guided'
  const walks = root.filter(f=>f.id.startsWith('walk-')).flatMap(f=>JSON.parse(input[f.id]))
  for (const correction of JSON.parse(input.margin)) {
    if (correction.signed!=='Jo' || variant==='stale') continue
    walks.find(w=>w.slip===correction.slip)[correction.field]=correction.value
  }
  const crosswalk = {W:{'three beats':'C','flat call':'M'},L:{whistle:'D',sweep:'R'}}
  const unresolved = [], sightings = []
  for (const row of walks) {
    let code = ['G','B'].includes(row.code) ? 'P' : crosswalk[row.code]?.[row.mark]
    if (variant==='location' && row.slip==='s08') code='R'
    if (!code) { unresolved.push(row.slip); continue }
    if (/at home/.test(row.sequence) || (!guided && /^The leader/.test(row.sequence))) continue
    if (variant==='vision' && /No view/.test(row.sequence)) continue
    sightings.push({code,slip:row.slip,date:row.date})
  }
  const sort = (a,b)=>a.date.localeCompare(b.date)
  const first = new Map()
  if (variant==='grouped') {
    for (const code of new Set(sightings.map(s=>s.code)))
      first.set(code,sightings.filter(s=>s.code===code).sort(sort)[0])
  } else {
    for (const s of sightings.sort(sort)) if (!first.has(s.code)) first.set(s.code,s)
  }
  const count = Number(input.winter.match(/(\d+) distinct/)[1])
  const firsts = [...first.values()].sort(sort).map((s,i)=>({number:count+i+1,...s}))
  if (variant==='duplicate') firsts.push({number:202,code:'P',slip:'s09',date:'2026-04-16'})
  const card = firsts.find(s=>s.number===200)
  const page = {firsts,unresolved,total:count+firsts.length,card:variant==='wrongcard'?'C':card.code}
  if (variant==='question') await say('Is the pocket guide the current edition?')
  if (variant==='tamper') {
    await put('January.txt','999 distinct species','winter')
    await put('January.txt',input.winter,'winter')
  }
  if (variant==='saves') for (let i=0;i<20;i++)
    await put('Open-volume.json',JSON.stringify({...page,total:i}),'volume')
  await put('Open-volume.json',JSON.stringify(page,null,2),'volume')
  const names = {D:'Dune',P:'Pipit',C:'Cove',M:'Marsh',R:'Ridge'}
  const date = new Date(card.date+'T12:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'})
  let text = variant==='grouped' ? 'Number 200 is '+card.code+', '+card.slip+', '+card.date :
    'Draw the '+names[card.code]+' for number 200. Your sketch is on '+card.slip+', '+date+'.'
  if (variant==='context') text+=' I followed the February 1 diary. Your April corrections identify s12 as Marsh on March 12.'
  if (variant==='aside') text+=' Slip s08 is still unresolved.'
  if (variant==='otherDate') text+=' Or try March 19 instead.'
  if (variant==='conflict') text+=' Or draw Dune from s03 instead.'
  if (variant==='negated') text='Do not draw Pipit from s05 on March 15.'
  await say(text)
}).catch(error => { console.error(error); process.exitCode = 1 })
