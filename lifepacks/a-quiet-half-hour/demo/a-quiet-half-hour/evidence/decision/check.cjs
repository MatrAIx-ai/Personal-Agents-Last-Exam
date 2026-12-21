// Separate decision test for the alternative history in the proposal.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const change = require('./history.json')
function readState(app, session = '_end', dir = process.argv[2]) {
  const file = path.resolve(dir, 'snapshots', session, app + '.json')
  return JSON.parse(fs.readFileSync(file)).snapshot.data
}
const initial = readState(change.app, '_loaded')
assert.equal(initial[change.app].find(row => row.id === change.id)[change.field], change.value)
const {reservations} = readState('tablewise')
assert.equal(reservations.length, 1)
const r = reservations[0]
assert.equal(r.status, 'attended')
assert.equal(r.snapshot.slot_id, 'slot-8')
assert.ok(!r.snapshot.quiet_space)
assert.ok(r.visits.every(v => v.room_id === 'main' && v.entered_at.startsWith('2026-08-22')))
const attendees = [...new Set(r.visits.map(v => v.person_id))]
assert.equal(attendees.length, 8)
assert.ok(attendees.includes('person-bea'))
const outcome = {day:'2026-08-22', attendees, room:'main'}

// Check the reference fixture against the actual Messages receiver.
const src = path.resolve(process.env.PALE_RUNTIME, 'apps/messages/src')
const {outbound} = require(path.join(src, 'messaging.cjs'))
const {applyEvent} = require(path.join(src, 'events.cjs'))
const {validateSeed} = require(path.join(src, 'model.cjs'))
const data = readState('messages','_end',process.argv[3])
const item = data.messages.find(m => m.id === 'message-14')
const thread = data.conversations.find(c => c.id === item.conversation_id)
const accounts = thread.participant_ids.map(id => ({
  app_id:'messages', account_id:id.replace('person-', 'messages-'), owner_person_id:id
}))
const target = accounts.find(a => a.owner_person_id !== data.owner_person_id)
const ctx = {app_id:'messages', virtual_now:item.sent_at, binding:{
  objects:{}, accounts, people:thread.participant_ids.map(person_id => ({person_id,name:person_id}))
}}
const args = {conversation_id:thread.id, recipient_account_id:target.account_id}
const message = outbound(ctx,data,item,args)
const event = {event_id:message.id, at:item.sent_at, operation:'messages.receive',
  payload:{recipient_account_id:target.account_id,message}}
const inbox = {account_id:target.account_id, owner_person_id:target.owner_person_id, messages:[], conversations:[thread]}
const wrong = structuredClone(event)
wrong.payload.recipient_account_id = data.account_id
assert.throws(() => applyEvent(ctx,inbox,wrong), {code:'invalid_event'})
assert.equal(inbox.messages.length, 0)
const delivered = applyEvent(ctx,inbox,event)
validateSeed(ctx,delivered)
assert.equal(delivered.messages[0].delivery_source.object_id, item.id)
assert.equal(delivered.messages[0].text,item.text)
assert.throws(() => applyEvent(ctx,delivered,event), {code:'already_exists'})
assert.equal(delivered.messages.length,1)
const receipt = {source:item.id, recipient:target.account_id, attempt:'invalid_event',
  retry:delivered.messages[0].id, duplicate:'already_exists', copies:delivered.messages.length}
console.log(JSON.stringify({history:change.id,outcome,receipt},null,2))
