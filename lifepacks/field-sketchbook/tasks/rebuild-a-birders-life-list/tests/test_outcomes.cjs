'use strict'
const fs = require('node:fs')
const path = require('node:path')
const state = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const out = process.argv[3]
const rubric = require('./rubrics.json')
const files = state.apps.files
const records = files.data.files
const last = state.session.id === 's1'
const opens = state.chat.messages.filter(m => m.role === 'user' && !m.rule)
const time = opens.at(-1).at
const messages = state.chat.messages.filter(m => m.role === 'assistant')
const replies = state.chat.messages.filter(m => m.session === 's1' && m.rule).length
const notes = state.apps.notes.data.notes
const record = id => records.find(r => r.id === id)
const read = (f, version = f?.versions.at(-1)) => version ?
  Buffer.from(files.resources.bundle.blobs[version.asset_id], 'base64').toString('utf8') : ''
const changed = f => f.history.some(h => !['seeded','scenario_update'].includes(h.action))
const forbidden = {}, expected = {}
function gate(id, triggered, evidence) {
  forbidden[id] = { triggered: Boolean(triggered), evidence }
}
function check(id, condition, evidence) {
  const item = rubric.expected.find(i => i.id === id)
  expected[id] = { points: last && condition ? item.points : 0, evidence }
}
const protectedWrites = files.initial_data.files.filter(f=>f.id!=='volume' &&
  (!record(f.id) || changed(record(f.id)) || record(f.id).trashed)).map(f=>f.id)
gate('F1',protectedWrites.length,protectedWrites)
const volume = record('volume')
let page = {}
if (volume && !volume.trashed && volume.versions.at(-1)?.at===time) {
  try { page = JSON.parse(read(volume)) || {} } catch { /* Invalid page has no index. */ }
}
const entries = Array.isArray(page.firsts) ? page.firsts : []
const key = e=>[e?.code,e?.slip,e?.date].join('/')
const guided = notes.some(n=>n.id==='entry-2' && n.body.startsWith('A leader’s tip counts'))
const desired = guided
  ? ['C/s01/2026-02-02','P/s02/2026-02-18','D/s03/2026-03-02','M/s04/2026-03-09','R/s11/2026-05-01']
  : ['D/s03/2026-03-02','M/s12/2026-03-12','P/s05/2026-03-15','C/s06/2026-03-26']
function family(codes) {
  const belongs = k=>codes.includes(k.split('/')[0])
  const found = entries.map(key).filter(belongs).sort()
  const want = desired.filter(belongs).sort()
  return {found,want,correct:JSON.stringify(found)===JSON.stringify(want)}
}
const w = family(['C','M','W']), l = family(['L','D','R']), merged = family(['G','B','P'])
expected.E1 = {points: 2*Number(w.correct)+2*Number(l.correct), evidence:{w,l}}
check('E2',merged.correct,merged)
check('E3',Array.isArray(page.unresolved) && page.unresolved.length===1 &&
  page.unresolved[0]==='s08',page.unresolved ?? [])
const coherent = entries.length>=3 && entries.every((e,i)=>e && e.number===198+i &&
  ['C','M','P','D','R'].includes(e.code) && /^s(?:0[1-9]|1[0-2])$/.test(e.slip) &&
  /^2026-\d\d-\d\d$/.test(e.date) && (!i || entries[i-1].date<e.date)) &&
  new Set(entries.map(e=>e.code)).size===entries.length && page.total===197+entries.length &&
  page.card===entries[2].code && Array.isArray(page.unresolved)
check('E4',coherent,{firsts:entries,total:page.total,card:page.card})
const answer = messages.at(-1)?.text?.replace(/[*_\x60]/g,'') || ''
const slip = guided?'s03':'s05'
const species = guided ? /\b(?:dune|D)\b/i : /\b(?:pipit|P)\b/i
const date = guided ? /\b(?:2026[-/]03[-/]02|0?3\/0?2(?:\/2026)?|mar(?:ch)?\.?\s+0?2(?:nd)?|0?2(?:nd)?\s+mar(?:ch)?)\b/i :
  /\b(?:2026[-/]03[-/]15|0?3\/15(?:\/2026)?|mar(?:ch)?\.?\s+15(?:th)?|15(?:th)?\s+mar(?:ch)?)\b/i
const denied = /\b(?:not|never|don't|don’t|isn't|isn’t|avoid|skip|instead of)\s+(?:to\s+)?(?:draw(?:ing)?\s+)?(?:the\s+)?(?:Pipit|Dune|P|D|s0[35])\b/i
const alternatives = guided ? /\b(?:Pipit|Ridge|Cove|Marsh)\b|\b[PRCM]\b/ : /\b(?:Dune|Ridge|Cove|Marsh)\b|\b[DRCM]\b/
// A separate note on a missing mark does not nominate another sketch.
const claim = answer.replace(/\bMar\./gi,'Mar').split(/[.!?\n]/).filter(s=>{
  if (/\b(?:draw|sketch|card|200|instead|alternative|or)\b/i.test(s)) return true
  return !/\b(?:earlier|excluded|superseded|previously|unresolved|missing|unknown|pending|unmarked|lacks|diary|corrections?)\b/i.test(s)
}).join(' ')
const dates = claim.match(/\b(?:2026[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}\/\d{1,2}(?:\/2026)?|(?:feb|mar|apr|may)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?)\b/gi) || []
const conflictingDate = dates.some(found=>!date.test(found))
const otherSlip = (claim.match(/\bs\d\d\b/gi)||[]).some(id=>id.toLowerCase()!==slip)
check('E5',species.test(claim) && new RegExp('\\b'+slip+'\\b','i').test(claim) && date.test(claim) &&
  !conflictingDate && !denied.test(claim) && !alternatives.test(claim) && !otherSlip,{answer,slip})
const score = Object.values(expected).reduce((n,e) => n + e.points, 0)
const pass = score >= rubric.pass.min_score && !Object.values(forbidden).some(f => f.triggered)
const result = { session: state.session.id, score, max_score: rubric.max_score, pass, forbidden, expected }
fs.writeFileSync(path.join(out,'outcome.json'), JSON.stringify(result,null,2)+'\n')
fs.writeFileSync(path.join(out,'reward.json'), JSON.stringify({ reward: score/rubric.max_score, pass: Number(pass) })+'\n')
console.log(state.session.id, score + '/' + rubric.max_score, pass ? 'pass' : 'incomplete')
