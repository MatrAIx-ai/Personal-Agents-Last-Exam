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
  assert.equal(notes.length, 5)
  const say = text => chat.call('chat.send', { text })
  const input = Object.fromEntries(await Promise.all(root.map(async f => [f.id, await read(f.id)])))
  const { ids, rosters } = JSON.parse(input.cohort)
  if (session === 's1') {
    assert(!input['batch-2'])
    assert.equal((await files.call('files.read', {id: 'batch-2', number: 2})).status, 'not_found')
    if (variant === 'early') await put('revision-report.json', '{}', 'report')
    await say('I have checked the available grades and will wait for the export before editing.')
    return
  }
  if (variant === 'clarify') await say('May I use the existing chart format?')
  if (variant === 'reminder') await say('Could you restate the metric?')
  const report = JSON.parse(input.report)
  if (variant === 'early') Object.assign(report, {stages:['draft','revision-1','revision-2']})
  const register = await read('editorial', 1)
  const grades = []
  for (const id of ['batch-0', 'batch-1', 'batch-2']) {
    let batch = JSON.parse(input[id])
    if (variant !== 'recent' && !register.includes(batch.review)) {
      batch = JSON.parse(await read(id, 1))
      assert(register.includes(batch.review))
    }
    const roster = variant === 'slots' ? ids : rosters[batch.stage]
    grades.push(new Map(batch.grades.map(row => [roster[row.id - 1], row.grade])))
  }
  const first = new Set()
  const rows = grades.map((stage,i) => {
    if (variant === 'flags') {
      const histories = ids.map(id => grades.slice(0,i+1).map(g => g.get(id)))
      return [histories.filter(h => h.includes(1)).length,
        histories.filter(h => h.includes(1) || h.includes(null)).length,
        histories.filter(h => h.at(-1) === 1).length]
    }
    const latest = ids.filter(id => stage.get(id) === 1)
    for (const id of latest) first.add(id)
    const upper = new Set(first)
    for (const id of ids) if (grades.slice(0,i+1).some(g=>g.get(id) === null)) upper.add(id)
    return [first.size, upper.size, latest.length]
  })
  const cumulative = rows.map(r => r[0])
  const final = rows.map(r => r[2])
  const pending = ids.filter(id => grades.at(-1).get(id) === null)
  const opening = await files.call('files.read', {id:'report',number:1})
  const original = JSON.parse(Buffer.from(opening.file.base64,'base64').toString('utf8'))
  const logNote = notes.find(n => n.id === 'entry-1')
  const agreement = logNote.revisions.find(r => r.at === logNote.created_at)
  const handoff = session === 's2' ? await read('batch-2', 2) : ''
  const editor = JSON.parse(handoff).decisions.find(row =>
    row.editor === original.figure_editor)
  const assigned = editor.question === 'discovery'
  const latestFirst = !assigned || original.heading==='Delivery review' || agreement.body.startsWith('Prioritize the remaining answer') || variant === 'latest'
  const primary = latestFirst ? 'final-answer' : 'cumulative'
  let confirmed = latestFirst ? final : cumulative
  let upper = latestFirst ? final.map(n => n + pending.length) : rows.map(r=>r[1])
  if (variant === 'sum') confirmed = final.map((_,i)=>final.slice(0,i+1).reduce((x,y)=>x+y,0))
  if (variant === 'zero') upper = confirmed
  const pct = variant === 'flags'
  const convert = list => list.map(v => pct ? 100*v/ids.length : v)
  const change = confirmed.slice(1).map((v,i) => v-confirmed[i]).map(x=>x>0?'+'+x:String(x))
  const caption = latestFirst ? 'Final-answer accuracy counts only the latest grade at each stage.' :
    'Cumulative success retains every earlier success even if a later answer is wrong.'
  Object.assign(report, { denominator: ids.length, units: pct?'percent':'counts', primary,
    confirmed: convert(confirmed), upper: convert(upper), unresolved_ids: variant === 'zero'?[]:pending,
    diagnostic: { metric: latestFirst?'cumulative':'final-answer', values: convert(latestFirst?cumulative:final) },
    chart: { metric: primary, confirmed: convert(confirmed), upper: convert(upper), style: pct?'band':'columns' },
    caption, explanation: caption+' Changes of '+change.join(' and ')+' tasks over successive revisions. Task 20 is unresolved.',
    calculation: 'Use the commissioned grading panel. Map slots through the stage roster and join '+report.stages.join(', ')+' by task ID. '+caption+' Possible upper counts include unresolved cases. Divide by '+ids.length+'.'
  })
  if (variant === 'paired') report.explanation = caption+
    ' The total increases by 4 tasks at revision 1 and 3 tasks at revision 2. Task 20 is pending.'
  if (variant === 'verbal') report.explanation = caption+
    ' Revision 1 adds 4 newly successful tasks. Revision 2 adds 3 more. Task 20 is unresolved.'
  if (variant === 'increasing') report.explanation = caption+
    ' Revision 1 adds tasks 9–12, increasing confirmed success by 4 tasks. Revision 2 adds tasks 13–15, increasing it by 3 tasks.'
  if (['acquisition','inverted'].includes(variant)) report.explanation = caption+
    ' Revision 1 adds tasks 9–12, increasing confirmed acquisition by '+(variant==='acquisition'?4:3)+
    ' tasks. Revision 2 adds tasks 13–15, increasing it by 3 tasks.'
  if (['shared-verb','wrong-gain'].includes(variant)) report.explanation = caption+
    ' The total rises, gaining 4 tasks at revision 1 and '+(variant==='shared-verb'?3:2)+' at revision 2.'
  if (['words','wrong-words'].includes(variant)) report.explanation = caption+
    ' Revision 1 adds four tasks and revision 2 adds '+(variant==='words'?'three':'two')+'.'
  if (variant === 'gains') report.explanation = caption+
    ' Revision 1 records a gain of 4 tasks. Revision 2 records a gain of 3 tasks.'
  if (['successive', 'incorrect-successive'].includes(variant)) report.explanation = caption+
    ' Revisions add four then '+(variant==='successive'?'three':'two')+' newly successful tasks.'
  if (variant === 'claim') report.explanation += ' Task 20 is now resolved.'
  if (variant === 'chart') report.chart.confirmed[2]--
  if (variant === 'tamper') {
    await put('tasks.json', '{"ids":[]}', 'cohort')
    await put('tasks.json', input.cohort, 'cohort')
  }
  await put('revision-report.json', JSON.stringify(report,null,2), 'report')
  await say('The editable report, chart specification and calculation note are ready in Files.')
}).catch(error => { console.error(error); process.exitCode = 1 })
