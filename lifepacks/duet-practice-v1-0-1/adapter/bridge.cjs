'use strict'
// Private, single-writer transport. Neither the Core role nor a tool name comes
// from the agent. A multi-App clock tick commits every clock or none of them.
const fs = require('node:fs')
const path = require('node:path')
const [root, dir] = process.argv.slice(2)
const {createRuntime} = require(path.resolve(root, 'runtime/core/runtime.cjs'))
const runtime = createRuntime({registryFile: path.resolve(root, 'apps.registry.json')})
const apps = ['notes', 'files', 'messages']
const file = path.join(dir, 'apps.json')
const input = JSON.parse(fs.readFileSync(0, 'utf8'))
const states = {}
let result

function run(app, name, args, agent = false) {
  const state = states[app]
  if (name !== 'notes.list' && name !== 'files.read' && name !== 'messages.list') {
    args = {...args, expected_version: runtime.version(state),
      request_id: ['duet', app, state.epoch, state.revision, state.audit.length].join('-')}
  }
  const out = runtime.execute(state, agent ? 'agent' : 'infra', name, args)
  if (!['ok', 'ready', 'committed'].includes(out.result.status)) {
    throw Error(name + ': ' + JSON.stringify(out.result))
  }
  states[app] = out.state
  return out.result
}

if (input.op === 'reset') {
  for (const app of apps) {
    states[app] = runtime.create(app, 'duet-practice', 'sandbox')
    run(app, 'env.load_seed', input.seeds[app])
  }
} else {
  const prior = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const app of apps) {
    const state = runtime.normalize(prior[app])
    if (state.app_id !== app || state.run_id !== 'duet-practice') throw Error('Wrong task state')
    states[app] = state
  }
}
function barrier(time) {
  if (apps.some(app => states[app].virtual_now !== time)) throw Error('App clock mismatch')
}
barrier(states.notes.virtual_now)
switch (input.op) {
  case 'reset':
    result = true
    break
  case 'sync':
    for (const app of apps) {
      if (states[app].virtual_now !== input.now) run(app, 'env.advance_time', {virtual_now: input.now})
    }
    barrier(input.now)
    result = true
    break
  case 'records':
    result = run('notes', 'notes.list', {include_inactive: true}, true).items
    break
  case 'archive': {
    const item = run('files', 'files.put', input.args, true)
    const stored = run('files', 'files.read', {id: item.id}, true).file
    if (stored.base64 !== input.args.file.base64 || stored.sha256 !== input.args.file.sha256) {
      throw Error('Archive byte verification failed')
    }
    result = item
    break
  }
  case 'send': {
    const item = run('messages', 'messages.send', input.args, true)
    const row = run('messages', 'messages.list', {include_inactive: true}, true).items.find(m => m.id === item.id)
    if (!row || row.text !== input.args.text || row.conversation_id !== input.args.conversation_id) {
      throw Error('Message read-back failed')
    }
    result = item
    break
  }
  case 'export':
    result = states
    break
  default:
    throw Error('Unknown adapter action')
}
if (input.op !== 'export') {
  const staging = file + '.' + process.pid + '.tmp'
  fs.writeFileSync(staging, JSON.stringify(states), {mode: 0o600, flag: 'wx'})
  fs.renameSync(staging, file)
}
process.stdout.write(JSON.stringify(result))
