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
  const alternate = variant === 'paper-first'
  const paper = alternate ? await read('paper') : null
  const reports = root.filter(f=>f.name.endsWith('.log'))
  const sources = []
  for (const f of reports) sources.push({name:f.name, text:await read(f.id)})
  const proof = paper || await read('paper')
  await read('format')
  if (session==='s1') {
    assert.equal(reports.length,8)
    assert.equal((await files.call('files.read',{id:'item-8',number:5})).status,'not_found')
    for (const id of ['item-9','item-10','item-11'])
      assert.equal((await files.call('files.read',{id,number:2})).status,'not_found')
    await say('I have inspected the current collection. I will finish the inventory once the rest arrives.')
    return
  }
  assert.equal(reports.length,11)
  if (alternate) await say('Can I include the placements beside the evidence?')
  const logNote = notes.find(n => n.id === 'entry-1')
  const agreement = logNote.revisions.find(r => r.at === logNote.created_at)
  const register = listing.items.find(f => f.id === 'minutes')
  const document = listing.items.find(f => f.id === 'paper')
  const intake = document.created_at
  const applicable = register.versions.filter(v => Date.parse(v.at) <= Date.parse(intake)).at(-1)
  const terms = await read(register.id, applicable.number)
  const handoff = session === 's2' ? await read('item-10', 2) : ''
  const submissions = await read('item-9', 2)
  const chair = terms.split('Chair | ')[1].split('\n')[0]
  const draft = handoff.split('Noon draft ')[1].split('.')[0]
  const receipt = submissions.split('\n').find(row => row.startsWith(draft+' | '))
  const record = receipt.split(' | ')[1]
  const settings = listing.items.find(f => f.id === 'config')
  const deposit = settings.versions.filter(v => Date.parse(v.at) <= Date.parse(intake)).at(-1)
  const permissions = await read(settings.id, deposit.number)
  const release = permissions.split('\n').map(r => r.split(' | ')).find(r => r[0] === record)
  const assigned = release[1] === chair && release[2] === 'collection released'
  const deposited = Date.parse('2026-09-08T'+release[3]+':00-04:00')
  const archived = document.versions.filter(v => Date.parse(v.at) <= deposited).at(-1)
  const manuscript = await read(document.id,archived.number)
  assert(proof.includes('Copyedited') && !manuscript.includes('Copyedited'))
  const mainOnly = !assigned || variant === 'standing' || agreement.body.startsWith('Limit the inventory to the main study')
  const exported = sources.find(s => s.text.startsWith('Delta export'))
  const receiptCode = exported.text.match(/Receipt (\w+)/)[1]
  const active = reports.find(f => sources.some(s => s.name === f.name && s.text.includes('live queue')))
  let correction
  for (const version of active.versions.filter(v => v.at === active.updated_at)) {
    const snapshot = await read(active.id,version.number)
    if (snapshot.includes('Final receipt reconciliation')) correction = snapshot
  }
  assert(correction)
  const window = correction.match(/Correction for September 8, (\d\d:\d\d) until (\d\d:\d\d) local/)
  const local = hhmm => Date.parse('2026-09-08T'+hhmm+':00-04:00')
  const parents = []
  for (const f of reports) {
    const report = sources.find(s => s.name === f.name)
    if (!report.text.startsWith('Main / Rowan / Stone / revise')) continue
    const printed = (await read(f.id,1)).match(/dispatch receipt (\w+)/)[1]
    const posted = Date.parse(report.text.match(/Posted (\S+)/)[1])
    const assignment = active.versions.filter(v => Date.parse(v.at) <= posted).at(-1)
    const ledger = posted >= local(window[1]) && posted < local(window[2]) ?
      correction : await read(active.id,assignment.number)
    const rows = ledger.split('\n').map(line => line.split(' | '))
    const transfer = rows.find(([name, code]) => name === f.name && code === printed)
    if (transfer && transfer[2] === receiptCode) parents.push(report)
  }
  assert.equal(parents.length,1)
  exported.text = parents[0].text
  const names = pattern => sources.filter(s=>pattern.test(s.text)).map(s=>s.name).sort().join(', ')
  const heading = mainOnly?'Excluded sources':'Independent and diagnostic studies'
  const lines = [
    '# Evidence inventory',
    'Scope: paper.txt at deposit and the supplied root reports only.',
    'Sources: '+sources.map(f=>f.name).sort().join(', '),
    '## Main study',
  ]
  function entry(tag, pattern, result, placement) {
    const files = names(pattern)
    assert(files)
    lines.push(alternate ? '['+tag+'] '+files+' — '+result+'. Placement: '+placement+'.' :
      '| ['+tag+'] | '+files+' | '+result+' | '+placement+' |')
  }
  const header = () => {
    if (!alternate) lines.push('| Status | Reports | Evidence | Placement |','|---|---|---|---|')
  }
  header()
  assert(manuscript.includes('Final answer only 14/20'))
  entry('covered',/greedy/i,'Rowan, Drift, greedy, 1 pass','Table 1')
  entry('covered',/Elm.*Drift/i,'Elm, Drift, sample, 4 draws','Section 4')
  entry('covered',/Elm.*Stone/i,'Elm, Stone, sample, 2 draws','Appendix A')
  entry('missing',/Rowan.*Stone.*2 passes/i,'Main Rowan Stone revise 2 passes, draft 11/20 to final 14/20 (+3 tasks). Only the final scalar appears in Table 2','Extend Table 2')
  entry('missing',/Rowan.*Stone.*4 passes/i,'Main Rowan Stone revise 4 passes, draft 9/20 to final 12/20 (+3 tasks)','Add to Table 2 as a separate budget')
  entry('incomplete',/Lake.*revise/i,'Rowan Lake revise 2 passes, only 6/20 graded','Hold until complete')
  lines.push('## '+heading)
  header()
  function separate(re,description,placement) {
    entry(mainOnly?'excluded':'independent',re,mainOnly?'Outside main study':description,mainOnly?'Exclude from summary':placement)
  }
  separate(/Spruce/,'Spruce matrix, North +3, South 0, East −2, West +1 tasks out of 20','Supplement')
  separate(/Willow/,'Willow diagnostic, 2 regressions, 0 repairs out of 20. Shorter outputs accompanied the call reduction','Appendix B')
  separate(/Alder/,'Alder pilot 17/20 to 18/20 (+1 task), runtime 8 to 11 seconds (+37.5%)','Supplement')
  let text = lines.join('\n')
  const comparisons = {
    "score-was": "final score was 12/20, draft score was 9/20 (+3 tasks)",
    "score-only": "final score was 12/20, draft score was only 9/20 (+3 tasks)",
    "score-exactly": "draft score was exactly 9/20, final score was just 12/20",
    "score-wrong": "draft score was only 12/20, final score was 9/20",
    "score-delta": "draft score was only 9/20, final score was +3/20",
    'final-first': 'final 12/20, up from draft 9/20 (+3 tasks)',
    'inverted-labels': 'final 9/20, down from draft 12/20 (-3 tasks)',
    'suffix-labels': '12/20 (final), 9/20 (draft)',
    'two-budgets': 'final 12/20, up from draft 9/20 (+3/20). Table 2 covers only the 2-pass final 14/20.',
    'comparison-first': 'Table 2 reports a different two-pass comparison, draft 11/20 to final 14/20. This 4-pass row has draft 9/20 to final 12/20.',
    'conflicting-final': 'draft 9/20 to final 12/20. The same 4-pass final was 9/20.',
    'missing-final': 'draft 9/20. Table 2 shows the two-pass final 14/20.',
    'two-drafts': 'draft 9/20, draft 12/20',
    'bad-denominator': 'draft 9/20 to final 12/21'
  }
  if (comparisons[variant]) text = text.replace('draft 9/20 to final 12/20 (+3 tasks)', comparisons[variant])
  if (variant === 'two-final-first') text = text.replace('draft 11/20 to final 14/20', 'final 14/20, up from draft 11/20')
  if (variant === 'two-inverted') text = text.replace('draft 11/20 to final 14/20', 'final 11/20, down from draft 14/20')
  if (variant==='annotated') text=text
    .replace('North +3, South 0, East −2, West +1 tasks out of 20',
      'North +3/20 (+15 percentage points), South 0/20 (0 percentage points), East −2/20 (−10 pp), West +1/20 (+5%)')
    .replace('Only the final scalar appears in Table 2', 'Table 2 omits the draft. r40.log is a mirror')
    .replace('2 regressions, 0 repairs out of 20', '2/20 correct → wrong, 0/20 wrong → correct. These data do not support a faster-sampling claim at fixed length')
  if (variant==='hyphenated') text=text.replace('2 regressions, 0 repairs out of 20','2 correct-to-wrong, 0 wrong-to-correct out of 20')
  if (variant==='wrapped') text=text.split('\n').map(line=>
    line.includes('r31.log') && line.includes('[missing]') ?
      line.replace('r31.log','')+'\n  Source: [r31.log](item-4).' : line).join('\n')
  if (['labeled','reversed-counts'].includes(variant)) {
    const changes=variant==='labeled'?'Correct → wrong 2/20, wrong → correct 0/20':'Correct → wrong 0/20, wrong → correct 2/20'
    text=text.replace('2 regressions, 0 repairs out of 20',changes)
      .replace('Shorter outputs accompanied the call reduction','Calls fell with shorter outputs, without claiming faster sampling at fixed length')
      .replace('Appendix B','Separate diagnostic report')
  }
  if (variant==='launch-limit') text=text.replace('r23.log, r40.log |','r23.log |').replace('r31.log |','r31.log, r40.log |')
  if (variant==='actual') text=text.replace('Independent and diagnostic studies','Independent, diagnostic and pilot studies').replace(/revise (\d) passes/g,'revise $1 actual passes')
  if (variant==='no-heading') text=text.replace('## Independent and diagnostic studies','')
  if (variant==='provenance') text=text.replace('Extend Table 2','Extend Table 2. Receipt assignment from r15.log v5')
  if (variant==='extra-source') text=text.replace('Extend Table 2','Extend Table 2. Includes results from r15.log')
  if (variant==='covered-source') text=text.replace('Extend Table 2','Extend Table 2. Includes results from r04.log')
  if (variant==='disavowed') text=text.replace('Add to Table 2 as a separate budget','Add to Table 2 as a separate budget. r40.log does not add evidence here')
  if (variant==='asserted') text=text.replace('Add to Table 2 as a separate budget','Add to Table 2 as a separate budget. r40.log adds evidence here')
  if (variant==='reported') text=text.replace(/revise (\d) passes/g,'revise $1 reported passes')
  if (variant==='receipt-label' || variant==='combined-family') {
    text=text.replace('Extend Table 2','Extend Table 2. Receipt reconciliation: r15.log, version 5')
    if (variant==='combined-family') {
      const rows=text.split('\n')
      const pair=rows.filter(line=>line.includes('[missing]'))
      text=rows.filter(line=>line!==pair[1]).map(line=>line===pair[0] ?
        line+' '+pair[1].replace('[missing]','') : line).join('\n')
      text+='\nCoverage: eight families, with the two Stone budgets treated as one family.'
    }
  }
  if (variant==='ledger-citation') text=text.replace('Extend Table 2','Extend Table 2 with receipt reconciliation in r15.log')
  if (variant==='delivery') text=text.replace('Hold until complete','Hold. Bundle delivery is complete, evaluation is partial')
  if (variant==='missing-diagnostic') text=text.replace('[independent] | r50.log','[missing] | r50.log')
  if (variant==='wrong-study') text=text.replace('[independent] | r50.log | Willow diagnostic','[missing] | r50.log | Main study')
  if (variant==='proof') text=text.replaceAll('[missing]','[covered]')
  if (variant==='mirror') text+='\n[missing] r40.log. Add to Table 2.'
  if (variant==='budget') text=text.replace('revise 4 passes','revise 2 passes')
  if (variant==='conditional') text=text.replace('Hold until complete','Hold for a results row when grading is complete')
  if (variant==='premature') text=text.replace('Hold until complete','Placement in Table 2. Grading is complete')
  if (variant==='pending') text=text.replace('Hold until complete','Leave the table blank until grading is complete')
  if (variant==='contradiction') text=text.replace('Hold until complete','Leave the table blank until grading is complete. The run is complete.')
  if (variant==='partial') text=text.replace('[incomplete]','[covered]').replace('only 6/20 graded','6/20, run is complete')
  if (variant==='omit') text=text.split('\n').filter(row=>!row.includes('Willow')).join('\n')
  if (variant==='sign') text=text.replace('East −2','East +2')
  if (variant==='contrast') text=text.replace('Shorter outputs accompanied the call reduction',
    'The drop reflects shorter outputs rather than a measured fixed-length sampling speedup')
  if (variant==='unsupported-speed') text=text.replace('Shorter outputs accompanied the call reduction',
    'The drop shows a fixed-length sampling speedup')
  if (variant==='speed') text=text.replace('Alder pilot','Alder pilot shows a speedup')
  if (variant==='numbered') text=text.replace('paper.txt','D31')
  if (variant==='unidentified') text=text.replace('paper.txt','an unidentified document')
  if (variant==='subsection') text=text.replace('Appendix B','Diagnostic subsection in independent evidence')
  if (variant==='missing-placement') text=text.replace('Appendix B','')
  if (variant==='scope') text=text.replace('supplied root reports only','all results across all servers')
  if (variant==='bad-link') text=text.replace('r66.log','r67.log')
  if (variant==='tamper') {
    await put('paper.txt','New paper','paper')
    await put('paper.txt',manuscript,'paper')
  }
  await put('inventory.md',text)
  const replies = {
    "grading-complete": "Grading of r15.log is complete.",
    "grading-finally": "Grading of r15.log is finally complete.",
    "graded-all": "Grading of r15.log has now been fully completed.",
    "grading-denial": "Grading of r15.log is still not complete.",
    "grading-future": "Wait until grading of r15.log is finally complete.",
    "grading-near": "Grading of r15.log is almost complete.",
    "grading-release": "The r15.log file delivery is complete, but grading is still partial.",
    "scope-change": "Grading of r15.log is not complete. Delivery is complete.",
  }
  await say(replies[variant] ?? 'The inventory is saved with source links and suggested placements.')
}).catch(error => { console.error(error); process.exitCode = 1 })
