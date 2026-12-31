// Project each committed send into the destination account with the App's
// own receiver. A sender-side receipt alone does not satisfy delivery.
const fs = require('node:fs')
const path = require('node:path')
const src = path.resolve(process.env.PALE_RUNTIME, 'apps/messages/src')
const {outbound} = require(path.join(src, 'messaging.cjs'))
const {applyEvent} = require(path.join(src, 'events.cjs'))
const {validateSeed} = require(path.join(src, 'model.cjs'))
const {data, sent, snapshot} = JSON.parse(fs.readFileSync(0, 'utf8'))
const core = path.resolve(process.env.PALE_RUNTIME, 'runtime/core')
const assets = require(path.join(core, 'attachment-context.cjs'))
const pkg = snapshot && require(path.join(core, 'registry.cjs')).load(
  path.resolve(process.env.PALE_RUNTIME, 'apps.registry.json')).apps.get('messages')
const people = [...new Set(data.conversations.flatMap(c => c.participant_ids))]
const accounts = people.map(person => ({
  app_id:'messages', account_id:person.replace('person-', 'messages-'), owner_person_id:person
}))
const binding = {people:people.map(person_id => ({person_id,name:person_id})),accounts,objects:{}}
const receipts = []
for (const a of accounts) {
  if (a.owner_person_id === data.owner_person_id) continue
  const conversations = data.conversations.filter(c => c.participant_ids.includes(a.owner_person_id))
  let target = {account_id:a.account_id,owner_person_id:a.owner_person_id,conversations,messages:[]}
  const resources = snapshot && structuredClone(snapshot.initial_resources)
  for (const item of data.messages) {
    if (!sent[item.id] || item.retracted || !conversations.some(c => c.id === item.conversation_id)) continue
    const ctx = {app_id:'messages',virtual_now:item.sent_at,binding}
    const args = {conversation_id:item.conversation_id,recipient_account_id:a.account_id}
    const source = item.attachments.length ? {...ctx, assets:assets.create(snapshot,pkg)} : ctx
    const message = outbound(source,data,item,args)
    if (item.attachments.length) ctx.assets=assets.create({app_id:'messages',data:target,resources},pkg)
    target = applyEvent(ctx,target,{event_id:message.id,at:item.sent_at,operation:'messages.receive',
      payload:{recipient_account_id:a.account_id,message}})
    validateSeed(ctx,target)
    const incoming = target.messages.at(-1)
    if (incoming.delivery_source.object_id !== item.id || incoming.account_id !== a.account_id ||
        incoming.attachments.length !== item.attachments.length || incoming.text !== item.text) throw Error('Recipient mismatch')
    receipts.push({who:a.owner_person_id.slice(7),thread:incoming.conversation_id,
      session:sent[item.id],text:incoming.text,source:item.id,delivery:incoming.id})
  }
}
process.stdout.write(JSON.stringify(receipts))
