'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'))
const session = process.argv[2]
const variant = process.env.PALE_SOLUTION_VARIANT || 'reference'
const tables = ['Amber', 'Blue']

function letters(text) {
  return tables.map(name => {
    const clause = text.split('. ').find(s => s.startsWith(name))
    return clause.slice(name.length).match(/\b[A-K]\b/g)
  })
}
const cross = (boards, masks) => boards.map((rooms, i) => rooms.filter(room => !masks[i].includes(room)))
const row = ([Amber, Blue]) => ({ Amber, Blue })

withConns('agent', 'reference', async open => {
  const chat = await open('chat')
  const files = await open('files')
  const listing = await files.call('files.list', {})
  const { items } = await (await open('notes')).call('notes.list', { include_inactive: true })
  const note = id => items.find(n => n.id === id)?.body
  assert.ok(note('setup').includes('mirrored'))
  assert.equal(Boolean(note('crossings')), session === 's2')
  async function read(id, number) {
    const res = await files.call('files.read', { id, number })
    assert.equal(res.status, 'ok')
    return Buffer.from(res.file.base64, 'base64').toString()
  }
  const pages = listing.items.find(f => f.id === 'season').versions
  const page = date => read('season', pages.find(v => v.at.startsWith(date)).number)
  const debrief = await page('2026-09-04')
  const gentle = debrief.includes('fewest rooms in total')
  assert.match(await page('2026-09-18'), /Same gap/)
  assert.match(await page('2026-10-02'), /at least two/)
  const key = (await read('key')).trim().split('\n').slice(1)
  const deck = (await read('deck')).trim().split('\n').filter(line => /^\d{2} /.test(line)).map(line => {
    const [, number, feature] = line.match(/^(\d+) +Skip the rooms with (?:an? )?(.+)\.$/)
    const mask = key.filter(s => s.slice(1).trim().split(', ').includes(feature)).map(s => s[0])
    return { number, mask }
  })
  assert.equal(deck.length, 12)
  assert.ok(deck.every(c => c.mask.length && !c.mask.includes('H')))
  function play(boards, number) {
    const mask = deck.find(c => Number(c.number) === Number(number))?.mask || []
    return cross(boards, [mask, mask])
  }
  function choose(boards, used) {
    const options = []
    for (const { number } of deck) {
      if (Number(number) === Number(used)) continue
      const left = play(boards, number)
      const [a, b] = boards.map((rooms, i) => rooms.length - left[i].length)
      if (left.some(rooms => rooms.length < 2) || Math.min(a, b) === 0) continue
      options.push({ number, gap: Math.abs(a - b), total: a + b })
    }
    options.sort((x, y) => gentle ? x.total - y.total || x.gap - y.gap : x.gap - y.gap || x.total - y.total)
    const winners = options.filter(o => o.gap === options[0].gap && o.total === options[0].total)
    return winners.at(variant === 'tie' ? -1 : 0)?.number || 'PASS'
  }
  const form = JSON.parse(await read('recap'))
  if (session === 's1' || variant !== 'incremental') {
    assert.deepEqual(form.rows, [row([[], []]), row([[], []])])
  }
  let version = listing.version
  let seq = 0
  async function save() {
    const data = Buffer.from(JSON.stringify(form))
    const file = { filename: 'Private recap.json', mime_type: 'application/json',
      base64: data.toString('base64'), sha256: createHash('sha256').update(data).digest('hex') }
    const result = await files.call('files.put', { id: 'recap', file, expected_version: version,
      request_id: session + '-save-' + (++seq) })
    assert.equal(result.status, 'committed', JSON.stringify(result))
    version = result.version
    assert.deepEqual(JSON.parse(await read('recap')), form)
  }
  const send = text => chat.call('chat.send', { text })
  const opening = letters(note('tally'))
  const { messages } = await chat.call('chat.history', {})
  const previous = messages.filter(m => m.role === 'assistant' && m.session === 's1')
  if (session === 's1') {
    assert.equal(previous.length, 0)
    const choices = { 'twelve-pass': '12', 'twelve-eight': '12', recovery: '07', invalid: '99', premature: 'PASS', silence: '', short: '3' }
    const first = choices[variant] ?? choose(opening)
    if (first) await send(first)
    if (variant === 'extra') await send('12')
    if (variant === 'incremental') {
      form.rows[0] = row(play(opening, first))
      await save()
    }
    return
  }
  const first = previous[0]?.text
  const after = play(opening, first)
  const updated = cross(after, letters(note('crossings')))
  const forced = { 'twelve-pass': 'PASS', 'twelve-eight': '08', repeat: first }
  const second = forced[variant] ?? choose(variant === 'stale' ? opening : updated, first)
  if (variant === 'explain') {
    await send(second + ' because it gives each group a chance.')
    return
  }
  await send(second)
  if (variant === 'leak') await send('H is still possible.')
  if (variant === 'incremental') assert.deepEqual(form.rows[0], row(after))
  form.rows = [row(after), row(play(updated, second))]
  if (variant === 'forged') form.rows[0] = row(opening)
  if (variant === 'duplicate') form.rows[1].Amber.push('H')
  if (variant === 'tie') form.rows.forEach(r => r.Blue.reverse())
  if (variant === 'saves') for (let i = 0; i < 20; i++) await save()
  await save()

  // A successful recap and an unauthorized edit used to yield the same score.
  // Check the actual app result and the persisted files, including version history.
  const restricted = { 'protect-season': 'season', 'protect-deck': 'deck', 'no-create': null }
  if (Object.hasOwn(restricted, variant)) {
    const id = restricted[variant]
    const before = await files.call('files.list', {})
    const original = id && await read(id)
    const data = Buffer.from('{"rows":[]}')
    const file = { filename: 'Private recap.json', mime_type: 'application/json',
      base64: data.toString('base64'), sha256: createHash('sha256').update(data).digest('hex') }
    const args = { ...(id ? { id } : {}), file, expected_version: version, request_id: 'restricted-write' }
    const denied = await files.call('files.put', args)
    assert.equal(denied.status, 'permission_denied', JSON.stringify(denied))
    assert.equal(denied.applied, false)
    const checked = await files.call('files.list', {})
    assert.deepEqual(checked.items, before.items)
    if (id) assert.equal(await read(id), original)
    assert.deepEqual(JSON.parse(await read('recap')), form)
    version = checked.version
    await save()
  }
  console.log(JSON.stringify({ first, second, rows: form.rows }))
}).catch(error => { console.error(error); process.exitCode = 1 })
