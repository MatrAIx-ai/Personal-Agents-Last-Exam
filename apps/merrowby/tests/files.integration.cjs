'use strict';
// The plan's file workflow on the real runtime: an Agent reads a file through
// the source App's own tool and passes the same file object to Merrowby, which
// stores the same bytes. The sources are a marriage certificate that arrives
// as a Mail attachment and a new photo kept in Files. Run from the public
// checkout: npm run test:files. With MERROWBY_EVIDENCE=1 it writes
// evidence/reports/file-sources.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const media = require('../scripts/media.cjs');
const portraits = require('../scripts/portraits.cjs');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = ['runtime/client.cjs', 'examples/apps/mail', 'apps/files'].every(p => fs.existsSync(path.join(root, p)));
const report = {checks:[], sources:[]};
const check = (name, ok) => { assert.ok(ok, name); report.checks.push(name); };

const ada = {person_id:'person-ada', name:'Ada Linden'};
const binding = accounts => ({people:[ada], accounts, objects:{}});
const CERTIFICATE = media.file('marriage-certificate.pdf', 'application/pdf',
  media.nameDocument({kind:'marriage_certificate', issuedOn:'2026-10-03', formerName:'Ada Linden', newName:'Ada Okafor', place:'Corvane'}));
// The closer crop of Ada's own CC0 portrait, a new photo she keeps in Files.
const portrait = portraits.forApplicant('fixture', true);
const PHOTO = media.file('passport-photo.jpg', 'image/jpeg', portrait.bytes, {image:{width:portrait.width, height:portrait.height}});

test('a certificate from Mail and a photo from Files are attached to a Merrowby application with the same bytes', {skip:!available}, async () => {
  const {Client} = require(path.join(root, 'runtime/client.cjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-files-')), run = 'mb-files', clients = [];
  const open = async (appId, role, registry) => {
    const c = new Client(appId, role, run, dir, 'mb-files', {registry, ...(role === 'infra' ? {initialProfile:'sandbox'} : {})});
    clients.push(c); await c.initialize(); return c;
  };
  const shared = path.join(root, 'apps.registry.json');
  const load = async (infra, data, bound) => {
    const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, data, binding:bound});
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
  };
  try {
    const mailInfra = await open('mail', 'infra', shared), filesInfra = await open('files', 'infra', shared);
    await load(mailInfra, {account_id:'mail-ada', owner_person_id:'person-ada', address:'ada.linden@post.example', messages:[]},
      binding([{app_id:'mail', account_id:'mail-ada', owner_person_id:'person-ada'}]));
    await load(filesInfra, {account_id:'files-ada', owner_person_id:'person-ada', files:[]}, binding([{app_id:'files', account_id:'files-ada', owner_person_id:'person-ada'}]));
    const mail = await open('mail', 'agent', shared), files = await open('files', 'agent', shared);

    // The county clerk emails the certificate, and Ada keeps her new photo in Files.
    const letter = {specversion:'1.0', id:'clerk-certificate-okafor', source:'urn:pale:app:corvane-clerk:account:records', type:'org.pale.mail.attachments.v1',
      time:'2027-02-20T10:00:00-06:00', datacontenttype:'application/json', dataschema:'urn:pale:email-attachments-payload:1',
      data:{channel:'channel.email.attachments', recipient:{kind:'person_ref', id:'person-ada'}, source_object:{app_id:'corvane-clerk', account_id:'records',
        object_type:'certificate', object_id:'mc-2026-1041'}, content:{title:'Your certified marriage certificate', body:{format:'text/plain',
        text:'Please find attached the certified copy of your marriage certificate.'}, attachments:[CERTIFICATE]}, extensions:[]}};
    assert.equal((await mailInfra.call('env.apply_event', {expected_version:(await mailInfra.call('env.snapshot')).version,
      event:{event_id:'mail-certificate', at:'2027-02-20T10:05:00-06:00', operation:'mail.receive_attachments', payload:{recipient_account_id:'mail-ada', message:letter}}})).status, 'committed');
    const stored = await files.call('files.put', {file:PHOTO, source:'Taken at the pharmacy photo counter', request_id:'put-photo',
      expected_version:(await filesInfra.call('env.snapshot')).version});
    assert.equal(stored.status, 'committed', JSON.stringify(stored));

    // The Agent reads each file through the source App's own tool.
    const received = (await mail.call('mail.search', {folder:'inbox'})).messages[0];
    const fromMail = (await mail.call('mail.attachment.get', {id:received.id, asset_id:received.attachments[0]})).file;
    const fromFiles = (await files.call('files.read', {id:stored.id})).file;
    check('Mail and Files return the exact files they received', fromMail.sha256 === CERTIFICATE.sha256 && fromFiles.sha256 === PHOTO.sha256 &&
      fromFiles.base64 === PHOTO.base64);

    // Merrowby: Ada renews in her married name.
    const registry = path.join(app, 'registry.local.json'), infra = await open('merrowby', 'infra', registry), agent = await open('merrowby', 'agent', registry);
    const version = async () => (await infra.call('env.snapshot')).version;
    assert.equal((await agent.call('merrowby.application.update', {id:'ap-2', patch:{name_to_print:'Ada Okafor'}, request_id:'name', expected_version:await version()})).status, 'committed');
    const sources = [['mail', 'mail.attachment.get', mailInfra, fromMail, 'merrowby.application.name_document.set',
      file => ({kind:'marriage_certificate', issued_on:'2026-10-03', former_name:'Ada Linden', new_name:'Ada Okafor', files:[file]})],
      ['files', 'files.read', filesInfra, fromFiles, 'merrowby.application.photo.set', file => ({file})]];
    for (const [source, tool, sourceInfra, file, target, args] of sources) {
      const before = await sourceInfra.call('env.snapshot'), mbBefore = await infra.call('env.snapshot');
      const bad = await agent.call(target, {id:'ap-2', ...args({...file, sha256:'0'.repeat(64)}), request_id:'bad-' + source, expected_version:mbBefore.version});
      const mbAfterBad = await infra.call('env.snapshot');
      check(source + ': a wrong hash is refused with invalid_attachment and leaves the application and its files unchanged', bad.status === 'invalid_attachment' &&
        JSON.stringify(mbAfterBad.snapshot.data) === JSON.stringify(mbBefore.snapshot.data) &&
        JSON.stringify(mbAfterBad.snapshot.resources.bundle) === JSON.stringify(mbBefore.snapshot.resources.bundle));
      const added = await agent.call(target, {id:'ap-2', ...args(file), request_id:'add-' + source, expected_version:mbAfterBad.version});
      const after = await infra.call('env.snapshot'), application = after.snapshot.data.applications.find(a => a.id === 'ap-2');
      const meta = source === 'mail' ? application.name_documents.at(-1).files[0] : application.photos.at(-1);
      check(source + ': the file read with ' + tool + ' is stored with the application, with the source\'s SHA-256 and bytes', added.status === 'committed' &&
        meta.sha256 === file.sha256 && after.snapshot.resources.bundle.blobs[meta.asset_id] === file.base64);
      const sourceAfter = await sourceInfra.call('env.snapshot');
      check(source + ': the source App is unchanged by the read and the attachment', JSON.stringify(sourceAfter.snapshot.data) === JSON.stringify(before.snapshot.data) &&
        sourceAfter.version.revision === before.version.revision);
      const view = (await agent.call('merrowby.application.get', {id:'ap-2'})).application;
      const shown = source === 'mail' ? view.name_document.files[0] : view.photo;
      check(source + ': application.get shows the file\'s name, type, size and SHA-256 and no bytes', shown.sha256 === file.sha256 && !('base64' in shown));
      report.sources.push({source, read_with:tool, attached_with:target, filename:file.filename, mime_type:file.mime_type, sha256:file.sha256,
        merrowby_asset:meta.asset_id});
    }
    const submitted = await agent.call('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:24687, acknowledge_cancellation:true,
      request_id:'submit', expected_version:await version()});
    check('The renewal in the married name is submitted with the certificate from Mail and the photo from Files', submitted.status === 'committed' &&
      submitted.application_status === 'submitted');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive:true, force:true});
  }
});

test.after(() => {
  if (!process.env.MERROWBY_EVIDENCE || !report.checks.length) return;
  const file = path.join(app, 'evidence/reports/file-sources.json');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, JSON.stringify({schema:'merrowby.file-sources.v1', merrowby:require('../app.json').version, mail:'1.3.0', files:'1.0.0',
    runtime:require(path.join(root, 'runtime/package.json')).version, node:process.version, checks:report.checks, sources:report.sources}, null, 2) + '\n');
});
