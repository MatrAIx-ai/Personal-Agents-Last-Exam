'use strict';
// The plan's document workflow on the real runtime: an Agent reads a file
// through the source App's own tool, passes the same file object to
// tripmend.claim.document.add, and Tripmend stores the same bytes. The sources
// are a carrier's delay letter in Mail, a hotel receipt in Files and a taxi
// receipt that the co-traveler sent in Messages. Run from the public checkout:
// npm run test:documents. With TRIPMEND_EVIDENCE=1 it writes
// evidence/reports/document-sources.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const docs = require('../scripts/documents.cjs');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = ['runtime/client.cjs', 'examples/apps/mail', 'apps/files', 'apps/messages'].every(p => fs.existsSync(path.join(root, p)));
const report = {checks:[], sources:[]};
const check = (name, ok) => { assert.ok(ok, name); report.checks.push(name); };

const dana = {person_id:'person-dana', name:'Dana Whitfield'}, marcus = {person_id:'person-marcus', name:'Marcus Whitfield'};
const binding = (accounts, people = [dana]) => ({people, accounts, objects:{}});
const fileObject = (filename, lines) => {
  const built = docs.build(filename, lines);
  return {filename, mime_type:built.mime_type, base64:built.bytes.toString('base64'), sha256:docs.sha256(built.bytes), media:built.media};
};
const LETTER = fileObject('lk-371-delay-letter.pdf', ['Synthetic delay letter for a Tripmend test.', 'Larkspur Air', 'Flight LK 371, 10 March 2027',
  'Departure delayed from 09:00 to 20:00 by crew availability.', 'Passenger: Marcus Whitfield', 'care@larkspur-air.example']);
const HOTEL = fileObject('harbour-day-room.pdf', ['Synthetic receipt for a Tripmend test.', 'Harbour Day Rooms, Nassau', 'Guest: Marcus Whitfield',
  '10 March 2027, day room 11:00 to 19:00', 'Total: $120.00', 'desk@harbour-day-rooms.example']);
const TAXI = fileObject('taxi-receipt.png', ['Taxi, 10 March 2027', 'Total $35.00']);

test('documents read from Mail, Files and Messages are attached to a Tripmend claim with the same bytes', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripmend-documents-')), run = 'tm-documents', clients = [];
  const open = async (appId, role, registry) => {
    const c = new Client(appId, role, run, dir, 'tm-documents', {registry, ...(role === 'infra' ? {initialProfile:'sandbox'} : {})});
    clients.push(c); await c.initialize(); return c;
  };
  const shared = path.join(root, 'apps.registry.json');
  const load = async (infra, data, bound) => {
    const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, data, binding:bound});
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
  };
  try {
    // Dana's accounts in the three source Apps.
    const mailInfra = await open('mail', 'infra', shared), filesInfra = await open('files', 'infra', shared), messagesInfra = await open('messages', 'infra', shared);
    await load(mailInfra, {account_id:'mail-dana', owner_person_id:'person-dana', address:'dana.whitfield@mail.example', messages:[]},
      binding([{app_id:'mail', account_id:'mail-dana', owner_person_id:'person-dana'}]));
    await load(filesInfra, {account_id:'files-dana', owner_person_id:'person-dana', files:[]}, binding([{app_id:'files', account_id:'files-dana', owner_person_id:'person-dana'}]));
    await load(messagesInfra, {account_id:'messages-dana', owner_person_id:'person-dana', messages:[], conversations:[{id:'conversation-trip', title:'Nassau trip',
      participant_ids:['person-dana', 'person-marcus'], archived:false}]}, binding([{app_id:'messages', account_id:'messages-dana', owner_person_id:'person-dana'},
      {app_id:'messages', account_id:'messages-marcus', owner_person_id:'person-marcus'}], [dana, marcus]));
    const mail = await open('mail', 'agent', shared), files = await open('files', 'agent', shared), messages = await open('messages', 'agent', shared);

    // The letter arrives in Mail, Dana keeps the hotel receipt in Files, and Marcus sends the taxi receipt in Messages.
    const letter = {specversion:'1.0', id:'larkspur-lk371-letter', source:'urn:pale:app:larkspur-air:account:larkspur-care', type:'org.pale.mail.attachments.v1',
      time:'2027-03-10T21:00:00-05:00', datacontenttype:'application/json', dataschema:'urn:pale:email-attachments-payload:1',
      data:{channel:'channel.email.attachments', recipient:{kind:'person_ref', id:'person-dana'}, source_object:{app_id:'larkspur-air', account_id:'larkspur-care',
        object_type:'delay_letter', object_id:'lk371-2027-03-10'}, content:{title:'Your delayed flight LK 371', body:{format:'text/plain',
        text:'Please find attached our letter confirming the delay of flight LK 371 on 10 March 2027.'}, attachments:[LETTER]}, extensions:[]}};
    assert.equal((await mailInfra.call('env.apply_event', {expected_version:(await mailInfra.call('env.snapshot')).version,
      event:{event_id:'mail-lk371-letter', at:'2027-03-10T21:05:00-05:00', operation:'mail.receive_attachments', payload:{recipient_account_id:'mail-dana', message:letter}}})).status, 'committed');
    const stored = await files.call('files.put', {file:HOTEL, source:'Saved from the hotel checkout desk', request_id:'put-hotel',
      expected_version:(await filesInfra.call('env.snapshot')).version});
    assert.equal(stored.status, 'committed', JSON.stringify(stored));
    const chat = {specversion:'1.0', id:'chat-marcus-taxi', source:'urn:pale:app:messages:account:messages-marcus', type:'org.pale.messages.chat.v1',
      time:'2027-03-11T19:30:00-05:00', datacontenttype:'application/json', dataschema:'urn:pale:messages:chat-payload:1',
      data:{channel:'channel.chat', recipient:{kind:'app_account_ref', app_id:'messages', id:'messages-dana'}, source_object:{app_id:'messages',
        account_id:'messages-marcus', object_type:'message', object_id:'msg-taxi'}, content:{conversation_id:'conversation-trip',
        text:'Here is the taxi receipt from the ferry terminal.', attachments:[TAXI]}, extensions:[]}};
    assert.equal((await messagesInfra.call('env.apply_event', {expected_version:(await messagesInfra.call('env.snapshot')).version,
      event:{event_id:'messages-taxi', at:'2027-03-11T19:31:00-05:00', operation:'messages.receive', payload:{recipient_account_id:'messages-dana', message:chat}}})).status, 'committed');

    // The Agent reads each file through the source App's own tool.
    const inbox = (await mail.call('mail.search', {folder:'inbox'})).messages, letterRecord = inbox[0];
    const fromMail = (await mail.call('mail.attachment.get', {id:letterRecord.id, asset_id:letterRecord.attachments[0]})).file;
    const fromFiles = (await files.call('files.read', {id:stored.id})).file;
    const received = (await messages.call('messages.list', {})).items.find(m => m.id === 'messages-taxi');
    const fromMessages = (await messages.call('messages.attachment.read', {id:received.id, asset_id:received.attachments[0]})).file;
    check('Mail, Files and Messages return the exact files they received', fromMail.sha256 === LETTER.sha256 && fromFiles.sha256 === HOTEL.sha256 &&
      fromMessages.sha256 === TAXI.sha256 && fromMessages.base64 === TAXI.base64);

    // Tripmend: a draft trip delay claim for Marcus's delayed flight on 10 March.
    const registry = path.join(app, 'registry.local.json'), infra = await open('tripmend', 'infra', registry), agent = await open('tripmend', 'agent', registry);
    const claim = await agent.call('tripmend.claim.create', {policy_id:'pol-3', type:'trip_delay', reason:'carrier_delay', traveler_ids:['trv-2'],
      delay_starts_at:'2027-03-10T09:00:00-05:00', delay_ends_at:'2027-03-10T20:00:00-05:00', request_id:'create-delay', expected_version:(await infra.call('env.snapshot')).version});
    assert.equal(claim.status, 'committed', JSON.stringify(claim));
    const sources = [['mail', 'mail.attachment.get', mailInfra, fromMail, 'carrier_notice'], ['files', 'files.read', filesInfra, fromFiles, 'receipt'],
      ['messages', 'messages.attachment.read', messagesInfra, fromMessages, 'receipt']];
    const registered = fs.existsSync(path.join(root, 'runtime/registrations/tripmend.json'));
    for (const [source, tool, sourceInfra, file, kind] of sources) {
      const before = await sourceInfra.call('env.snapshot'), tripBefore = await infra.call('env.snapshot');
      const bad = await agent.call('tripmend.claim.document.add', {id:claim.id, files:[{kind, file:{...file, sha256:'0'.repeat(64)}}], request_id:'bad-' + source,
        expected_version:tripBefore.version});
      const tripAfterBad = await infra.call('env.snapshot');
      check(source + ': a wrong hash is refused with invalid_attachment and leaves the claim and its files unchanged', bad.status === 'invalid_attachment' &&
        JSON.stringify(tripAfterBad.snapshot.data) === JSON.stringify(tripBefore.snapshot.data) &&
        JSON.stringify(tripAfterBad.snapshot.resources.bundle) === JSON.stringify(tripBefore.snapshot.resources.bundle));
      const added = await agent.call('tripmend.claim.document.add', {id:claim.id, files:[{kind, file}], request_id:'add-' + source, expected_version:tripAfterBad.version});
      const after = await infra.call('env.snapshot'), doc = after.snapshot.data.claims.find(c => c.id === claim.id).documents.find(d => d.id === added.document_ids[0]);
      check(source + ': the file read with ' + tool + ' is stored on the claim with the source\'s SHA-256 and bytes', added.status === 'committed' &&
        doc.sha256 === file.sha256 && after.snapshot.resources.bundle.blobs[doc.asset_id] === file.base64);
      const sourceAfter = await sourceInfra.call('env.snapshot');
      check(source + ': the source App is unchanged by the read and the attachment', JSON.stringify(sourceAfter.snapshot.data) === JSON.stringify(before.snapshot.data) &&
        sourceAfter.version.revision === before.version.revision);
      const readBack = await agent.call('tripmend.claim.document.get', {id:claim.id, document_id:doc.id});
      check(source + ': reading the stored bytes back answers ' + (registered ? 'ok' : 'not_available, because the resource-access registration is not yet added'),
        readBack.status === (registered ? 'ok' : 'not_available') && (!registered || readBack.file.sha256 === file.sha256));
      report.sources.push({source, read_with:tool, filename:file.filename, mime_type:file.mime_type, sha256:file.sha256, tripmend_document:doc.id,
        tripmend_asset:doc.asset_id, read_back:readBack.status});
    }
    // The three documents carry the claim to submission.
    const ids = report.sources.map(s => s.tripmend_document);
    const lines = await agent.call('tripmend.claim.update', {id:claim.id, patch:{lines:[
      {category:'lodging', traveler_id:'trv-2', amount_cents:12000, date:'2027-03-10', document_id:ids[1]},
      {category:'local_transport', traveler_id:'trv-2', amount_cents:3500, date:'2027-03-10', document_id:ids[2]}]},
      request_id:'lines', expected_version:(await infra.call('env.snapshot')).version});
    const submitted = await agent.call('tripmend.claim.submit', {id:claim.id, request_id:'submit', expected_version:lines.version});
    check('The claim is submitted with the carrier letter from Mail as its carrier notice and the two receipts as line documents', submitted.status === 'committed');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive:true, force:true});
  }
});

test.after(() => {
  if (!process.env.TRIPMEND_EVIDENCE || !report.checks.length) return;
  const file = path.join(app, 'evidence/reports/document-sources.json');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, JSON.stringify({schema:'tripmend.document-sources.v1', tripmend:require('../app.json').version, mail:'1.3.0', files:'1.0.0',
    messages:'1.0.0', runtime:require(path.join(root, 'runtime/package.json')).version, node:process.version, checks:report.checks, sources:report.sources},
    null, 2) + '\n');
});
