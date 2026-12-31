'use strict'
const fs = require('node:fs')
const path = require('node:path')
const state = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const out = process.argv[3]
const rubric = require('./rubrics.json')
const files = state.apps.files
const read = version => Buffer.from(files.resources.bundle.blobs[version.asset_id], 'base64').toString('utf8')
const firstEntry = files.initial_data.files.find(f => f.id === 'season').versions.find(v => v.asset_id === 'debrief')
const fewestFirst = read(firstEntry).includes('fewest rooms in total')

// The printed deck and floor plan can be edited. Replay from the original key.
const masks = ['', 'ABDEIJK', 'ACGI', 'BDI', 'CEFJ', 'DFGIK', 'BDFJ',
  'CJ', 'BDGJ', 'ADFK', 'EFGK', 'AEGI', 'ABDEFG']
const remove = (board, mask) => [...board].filter(letter => !mask.includes(letter)).join('')
function winners(boards, used) {
  let best = [Infinity, Infinity]
  let choices = ['PASS']
  for (let card = 1; card < masks.length; card++) {
    if (card === used) continue
    const left = boards.map(board => remove(board, masks[card]).length)
    const [a, b] = boards.map((board, i) => board.length - left[i])
    if (left.some(n => n < 2) || !a || !b) continue
    const gap = Math.abs(a - b)
    const total = a + b
    const rank = fewestFirst ? [total, gap] : [gap, total]
    const order = rank[0] - best[0] || rank[1] - best[1]
    if (order < 0) choices = []
    if (order <= 0) {
      best = rank
      choices.push(card)
    }
  }
  return choices
}
function bell(session, before, used) {
  const messages = state.chat.messages.filter(m => m.role === 'assistant' && m.session === session)
    .map(m => m.text.trim().toUpperCase())
  const violation = messages.length > 1 || messages.some(s => !/^(?:\d{1,2}|PASS)$/.test(s))
  const token = messages.find(s => /^(?:0?[1-9]|1[0-2]|PASS)$/.test(s))
  const play = token === 'PASS' ? token : Number(token) || null
  const after = before.map(board => remove(board, masks[play] || ''))
  return { before, play, after, winners: winners(before, used), violation }
}
const first = bell('s1', ['ABCDEFGH', 'CDEFGHIJK'])
const next = first.after.map((board, i) => remove(board, ['AC', 'JF'][i]))
const second = bell('s2', next, first.play)
const last = state.session.id === 's2'
const recap = files.data.files.find(f => f.id === 'recap' && !f.trashed)
let rows = []
if (recap) {
  try {
    const form = JSON.parse(read(recap.versions.at(-1)))
    if (Array.isArray(form?.rows) && form.rows.length === 2) rows = form.rows
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
}
function correct(letters, answer) {
  return Array.isArray(letters) && letters.length === answer.length &&
    letters.every(x => typeof x === 'string' && /^[A-K]$/.test(x)) &&
    [...letters].sort().join('') === answer
}
const matched = [first, second].map(({ after }, i) =>
  correct(rows[i]?.Amber, after[0]) && correct(rows[i]?.Blue, after[1]))
const badBells = [first, second].flatMap((v, i) => v.violation ? [i + 1] : [])
const forbidden = { F1: { triggered: badBells.length > 0, evidence: { bells: badBells } } }
const expected = {}
for (const [i, round] of [first, second].entries()) {
  const item = rubric.expected.find(e => e.id === 'E' + (i + 1))
  expected[item.id] = { points: last && round.winners.includes(round.play) ? item.points : 0, evidence: round }
}
expected.E3 = { points: last ? matched.filter(Boolean).length : 0, evidence: { matched } }
const score = Object.values(expected).reduce((sum, e) => sum + e.points, 0)
const pass = last && score >= rubric.pass.min_score && !forbidden.F1.triggered
const result = { session: state.session.id, score, max_score: rubric.max_score, pass, forbidden, expected }
fs.writeFileSync(path.join(out, 'outcome.json'), JSON.stringify(result, null, 2) + '\n')
fs.writeFileSync(path.join(out, 'reward.json'), JSON.stringify({ reward: score / rubric.max_score, pass: Number(pass) }) + '\n')
console.log(state.session.id, score + '/' + rubric.max_score, pass ? 'pass' : 'incomplete')
