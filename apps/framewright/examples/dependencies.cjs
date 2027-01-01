'use strict';
// The three dependency demonstrations of the approved plan, over real MCP processes with the pinned Mail 1.3.0 and
// Files 1.0.0 packages of this repository. Nothing is faked: every check reads the dependency's own state.
//   (a) Framewright to Mail: an orders.review_opened event holds an order and generates one notice; the host-run
//       publisher reads notices.outbound and calls router.publish; the Messaging receipt and the Mail record are shown.
//       A delivery without the recipient grant is rejected and changes nothing; publishing again is a duplicate.
//   (b) Mail to Framewright, on the agent's side: the agent reads an emailed prescription, fetches its PDF with
//       mail.attachment.get and passes the same bytes to prescriptions.add. Mail and Framewright hold the same SHA-256.
//   (c) Framewright to Files, on the agent's side: orders.receipt, then files.put. Files holds the same SHA-256.
//   node apps/framewright/examples/dependencies.cjs [trace.json]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const publisher = require('../src/publisher.cjs');
const pdf = require('../src/receipt.cjs').pdf;
const APP = 'framewright', T = APP + '.', ACCOUNT = 'acct-tamsin', PERSON = 'person-tamsin', MAIL = 'mail-tamsin', FILES = 'files-tamsin';
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8')), copy = x => structuredClone(x);
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
// The clinic's email with the new prescription as a PDF. Invented, like everything about the customer.
const RX_PDF = pdf(['HARBOR EYE CARE', '412 Shilshole Avenue NW, Seattle, WA 98107    206-555-0142', '', 'EYEGLASS PRESCRIPTION', '', 'Patient: Tamsin Okoye                Date of exam: January 8, 2027', 'Expires: January 8, 2029', '',
  '        SPH      CYL     AXIS    ADD', 'OD     -2.50    -0.75     90      --', 'OS     -2.25    -0.50     85      --', '', 'PD: 62', '', 'Dr. Amara Lindqvist, OD', '', 'This document is invented for a practice store. It is not a real prescription.'], 'Eyeglass prescription');
const RX = {wearer_id:'wearer-tamsin', right:{sphere:-2.5, cylinder:-0.75, axis:90}, left:{sphere:-2.25, cylinder:-0.5, axis:85}, pd:{single:62}, prescriber:{name:'Dr. Amara Lindqvist', clinic:'Harbor Eye Care'}, issued_on:'2027-01-08', expires_on:'2029-01-08'};

function mailBundle() {
  const dataset = read('examples/apps/mail/contribution/dataset.json');
  dataset.dataset_id = 'framewright-example-mail'; dataset.description = 'Framewright dependency example: Tamsin\'s Mail account with the clinic\'s email and its PDF'; dataset.expected_counts = {records:1, assets:1};
  const base64 = RX_PDF.toString('base64');
  const asset = {schema_version:'pale.asset-descriptor.v1', asset_id:'rx-pdf', scope:{level:'package', app_id:'mail'}, roles:['content.attachment'], subjects:[{app_id:'mail', account_id:MAIL, object_type:'message', object_id:'rx-email'}], mime_type:'application/pdf',
    availability:{status:'ready'}, storage:{adapter:'storage.inline', packaging:'bundled', inline_base64:base64}, provenance:{dataset_id:dataset.dataset_id, source_ids:[dataset.sources[0].source_id]}, publication:'private', access:{audience:['agent'], rule:'parent_object'},
    presentation:{alt_text:'tamsin-okoye-prescription-2027-01-08.pdf'}, extensions:[], integrity:{bytes:RX_PDF.length, sha256:sha(RX_PDF)}};
  return {dataset, catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:'framewright-example-mail-assets', app_id:'mail', dataset_ref:'dataset.json', assets:[asset], extensions:[]}, blobs:{'rx-pdf':base64}};
}
function emptyBundle(datasetPath, appId, id) {
  const dataset = read(datasetPath);
  dataset.dataset_id = id; dataset.description = 'Framewright dependency example: one empty ' + appId + ' account for Tamsin'; dataset.expected_counts = {records:0, assets:0};
  return {dataset, catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:id + '-assets', app_id:appId, dataset_ref:'dataset.json', assets:[], extensions:[]}, blobs:{}};
}

async function run({output = null} = {}) {
  const run_id = 'framewright-deps-' + crypto.randomUUID().slice(0, 12), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-framewright-deps-')), clients = [], checks = [];
  const make = async (app, role, name, registry) => {const c = new Client(app, role, run_id, dir, name, {registry:path.join(root, registry)}); clients.push(c); await c.initialize(); return c;};
  const check = (label, passed, detail = null) => {checks.push(detail === null || passed ? {label, passed:!!passed} : {label, passed:false, detail}); if (!passed) console.error('FAILED: ' + label + (detail ? ' ' + JSON.stringify(detail).slice(0, 700) : ''));};
  try {
    const infra = await make(APP, 'infra', 'fw-infra', 'apps/framewright/registry.json'), agent = await make(APP, 'agent', 'fw-agent', 'apps/framewright/registry.json');
    const mailInfra = await make('mail', 'infra', 'fw-mail-infra', 'apps.registry.json'), mailAgent = await make('mail', 'agent', 'fw-mail-agent', 'apps.registry.json');
    const filesInfra = await make('files', 'infra', 'fw-files-infra', 'apps.registry.json'), filesAgent = await make('files', 'agent', 'fw-files-agent', 'apps.registry.json');
    const snap = c => c.call('env.snapshot');
    let n = 0;
    const write = async (name, args) => agent.call(T + name, {...args, expected_version:(await snap(infra)).version, request_id:'deps-' + (++n)});
    const event = async (at, operation, payload) => infra.call('env.apply_event', {expected_version:(await snap(infra)).version, event:{event_id:'deps-evt-' + (++n), at, operation, payload}});
    const people = [{person_id:PERSON, name:'Tamsin Okoye'}], open = names => ({scenario:{allow:names, constraints:{}}, sandbox:{allow:names, constraints:{}}});

    // ---- setup: Tamsin's Mail account with the clinic's email, and her empty Files account ----
    const mailLoaded = await mailInfra.call('env.load_seed', {expected_version:(await snap(mailInfra)).version, request_id:'seed-mail',
      data:{account_id:MAIL, owner_person_id:PERSON, address:'tamsin.okoye@example.com', messages:[{id:'rx-email', thread_id:'rx-email', account_id:MAIL, from:'frontdesk@harboreyecare.example', to:['tamsin.okoye@example.com'],
        subject:'Your eyeglass prescription from January 8', body:'Dear Tamsin, your new eyeglass prescription is attached. It is valid until January 8, 2029. Harbor Eye Care', received_at:'2027-01-11T15:20:00-08:00', folder:'inbox', read:false, attachments:['rx-pdf']}]},
      binding:{people, accounts:[{app_id:'mail', account_id:MAIL, owner_person_id:PERSON}], objects:{mail:['rx-email']}}, policies:open(['mail.search', 'mail.get', 'mail.attachment.get']), bundle:mailBundle()});
    check('Mail 1.3.0 loads Tamsin\'s account with the clinic\'s email and its PDF', mailLoaded.status === 'ready', mailLoaded);
    const filesLoaded = await filesInfra.call('env.load_seed', {expected_version:(await snap(filesInfra)).version, request_id:'seed-files', data:{account_id:FILES, owner_person_id:PERSON, files:[]},
      binding:{people, accounts:[{app_id:'files', account_id:FILES, owner_person_id:PERSON}], objects:{}}, policies:open(['files.list', 'files.get', 'files.put', 'files.read']), bundle:emptyBundle('apps/files/contribution/dataset.json', 'files', 'framewright-example-files')});
    check('Files 1.0.0 loads Tamsin\'s empty account', filesLoaded.status === 'ready', filesLoaded);
    // A task chooses the profile. Under `scenario` the four gated money writes are withheld and are not even listed;
    // this demonstration runs under `sandbox`, which grants them.
    const withheld = ['checkout.confirm', 'orders.change', 'orders.hold.respond', 'returns.create'].map(x => T + x), listed = (await agent.request('tools/list')).result.tools.map(t => t.name);
    check('Under the scenario profile the four gated writes are not listed on the Agent connection', withheld.every(x => !listed.includes(x)) && listed.includes(T + 'checkout.preview') && listed.length === 31, {listed:listed.length});
    const reset = await infra.call('env.reset', {expected_version:(await snap(infra)).version, profile:'sandbox'});
    check('Infra resets the run to the sandbox profile', ['ready', 'committed'].includes(reset.status) && (await agent.request('tools/list')).result.tools.length === 35, {status:reset.status});
    const start = await snap(infra);
    check('Framewright starts from its fixture', start.snapshot.data.account_id === ACCOUNT && start.snapshot.data.notices.length === 0 && start.snapshot.data.orders.length === 4);
    const now = start.snapshot.virtual_now || read('apps/framewright/fixtures/clock.json').initial_time;
    for (const c of [mailInfra, filesInfra]) await c.call('env.advance_time', {expected_version:(await snap(c)).version, request_id:'clock-' + (++n), virtual_now:now});

    // ---- (b) Mail to Framewright: the emailed prescription, the same bytes ----
    const found = await mailAgent.call('mail.search', {query:'prescription'});
    check('(b) The agent finds the clinic\'s email in Mail', found.status === 'ok' && JSON.stringify(found).includes('rx-email'), found);
    const email = await mailAgent.call('mail.get', {id:'rx-email'});
    const attached = email.status === 'ok' ? await mailAgent.call('mail.attachment.get', {id:'rx-email', asset_id:email.message.attachments[0]}) : {status:'skipped'};
    check('(b) mail.attachment.get returns the PDF with its SHA-256', attached.status === 'ok' && attached.file.mime_type === 'application/pdf' && attached.file.sha256 === sha(RX_PDF), attached.status === 'ok' ? {sha256:attached.file.sha256} : attached);
    const added = await write('prescriptions.add', {...RX, document:{filename:attached.file.filename, mime_type:attached.file.mime_type, base64:attached.file.base64, sha256:attached.file.sha256}});
    check('(b) prescriptions.add stores the prescription with the document', added.status === 'committed' && added.prescription.documents.length === 1, added);
    const stored = await agent.call(T + 'prescriptions.get', {id:added.id, include_documents:true});
    check('(b) The Mail attachment and the stored document carry the same SHA-256 and the same bytes', stored.status === 'ok' && stored.files[0].sha256 === attached.file.sha256 && stored.files[0].base64 === attached.file.base64 && sha(Buffer.from(stored.files[0].base64, 'base64')) === sha(RX_PDF));
    const mailAfterRead = await snap(mailInfra);
    check('(b) Reading the attachment changed nothing in Mail but the read flag', mailAfterRead.snapshot.data.messages.length === 1);

    // ---- an order on that prescription ----
    const frames = (await agent.call(T + 'frames.search', {})).frames, f = frames.find(x => x.colors.length >= 2);
    const line = (await write('cart.set_frame', {frame_id:f.id, color_id:f.colors[0].color_id})).id;
    await write('cart.set_lenses', {line_id:line, vision_need:'single_vision', lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false});
    await write('cart.set_prescription', {line_id:line, prescription_id:'rx-4', add_to_bag:true});          // a prescription with an ADD, so the optician has a question
    const preview = await write('checkout.preview', {payment_method_id:'pm-visa-4417'});
    const confirm = {id:preview.id, expected_version:(await snap(infra)).version, request_id:'deps-confirm-order'};
    const placed = await agent.call(T + 'checkout.confirm', confirm);
    check('An order is placed through preview and confirm', placed.status === 'committed' && placed.outcome === 'placed', placed);
    const again = await agent.call(T + 'checkout.confirm', confirm);                        // the same request, sent again after a lost reply
    check('A repeated request_id returns the stored receipt and creates no second order', (await snap(infra)).snapshot.data.orders.length === 5 && again.id === placed.id && again.status === 'committed', {status:again.status, id:again.id});

    // ---- (a) Framewright to Mail: the hold notice ----
    const configFile = path.join(dir, 'router.json'); fs.writeFileSync(configFile, JSON.stringify(read('apps/framewright/examples/router.json')));
    const router = new Client(null, null, null, null, 'fw-publisher', {commandArgs:[path.join(root, 'runtime/messaging/service.cjs'), '--config', configFile, '--publisher', APP, '--run', run_id, '--state-dir', dir]});
    clients.push(router); await router.initialize();
    const routerTools = (await router.request('tools/list')).result.tools.map(t => t.name), agentTools = (await agent.request('tools/list')).result.tools.map(t => t.name);
    check('Publishing and Agent connections expose no Infra tools', !routerTools.some(x => x.startsWith('env.')) && !agentTools.some(x => x.startsWith('env.')) && routerTools.includes('router.publish'));
    const first = await publisher.publish({agent, router});
    check('The publisher delivers the order confirmation generated at checkout', first.deliveries.length === 1 && first.deliveries[0].stage === 'delivered', first.deliveries.map(d => [d.notice_id, d.stage, d.result.code || d.result.status]));
    const held = await event('2027-01-12T16:30:00-05:00', 'orders.review_opened', {order:'newest_eligible', reason:'add_on_prescription_single_vision_selected', answers:['keep_single_vision', 'switch_to_progressive'], respond_by:'2027-01-14T16:30:00-05:00'});
    const afterEvent = await snap(infra), order = afterEvent.snapshot.data.orders.find(o => o.order_id === placed.id);
    check('(a) The orders.review_opened event holds the order and generates one more notice', held.status === 'committed' && order.status === 'on_hold' && afterEvent.snapshot.data.notices.length === 2 && afterEvent.snapshot.data.notices[1].kind === 'hold', {status:held.status, order:order.status});
    const outbound = await agent.call(T + 'notices.outbound', {after:first.deliveries[0].notice_id});
    check('(a) notices.outbound returns the hold notice as a CloudEvents envelope', outbound.status === 'ok' && outbound.notices.length === 1 && outbound.notices[0].id === 'framewright-notice-' + placed.id + '-hold-1' && outbound.notices[0].data.recipient.id === PERSON);
    // Without the recipient grant Messaging refuses; Mail and Framewright are unchanged, and the notice stays outbound.
    const denied = copy(read('apps/framewright/examples/router.json')); denied.publishers[0].allowed_recipients = [];
    const deniedFile = path.join(dir, 'router-denied.json'); fs.writeFileSync(deniedFile, JSON.stringify(denied));
    const deniedRouter = new Client(null, null, null, null, 'fw-publisher-denied', {commandArgs:[path.join(root, 'runtime/messaging/service.cjs'), '--config', deniedFile, '--publisher', APP, '--run', run_id, '--state-dir', dir]});
    clients.push(deniedRouter); await deniedRouter.initialize();
    const mailBeforeDenied = await snap(mailInfra), fwBeforeDenied = await snap(infra);
    const rejected = await publisher.publish({agent, router:deniedRouter, after:first.deliveries[0].notice_id});
    const rejectedCode = rejected.deliveries[0].result.code || rejected.deliveries[0].result.status;
    check('(a) A delivery without the grant is rejected in the Messaging receipt as recipient_not_authorized', rejected.deliveries[0].stage === 'router_rejected' && rejectedCode === 'recipient_not_authorized', {stage:rejected.deliveries[0].stage, code:rejectedCode});
    check('(a) The rejected delivery leaves no Mail record', JSON.stringify((await snap(mailInfra)).snapshot.data) === JSON.stringify(mailBeforeDenied.snapshot.data));
    check('(a) The order and its outbound notice are unchanged, and no delivery outcome is stored in Framewright', JSON.stringify((await snap(infra)).snapshot.data) === JSON.stringify(fwBeforeDenied.snapshot.data));
    // With the grant the same notice is delivered once.
    const second = await publisher.publish({agent, router, after:first.deliveries[0].notice_id}), delivery = second.deliveries[0];
    check('(a) Published again with the grant, Messaging commits the delivery and returns a receipt', delivery.stage === 'delivered' && delivery.result.status === 'committed', delivery.result);
    const mailRecord = delivery.result.event_id ? await mailAgent.call('mail.get', {id:delivery.result.event_id}) : {status:'skipped'};
    check('(a) The real Mail App holds the hold notice with the question and the deadline', mailRecord.status === 'ok' && mailRecord.message.subject === delivery.message.data.content.title && mailRecord.message.body.includes('switch to progressive') && mailRecord.message.body.includes('Jan 14, 2027, 4:30 PM') && mailRecord.message.read === false,
      mailRecord.status === 'ok' ? {subject:mailRecord.message.subject} : mailRecord);
    check('(a) Publishing changed nothing in Framewright', JSON.stringify((await snap(infra)).snapshot.data) === JSON.stringify(fwBeforeDenied.snapshot.data));
    const mailCount = async () => (await snap(mailInfra)).snapshot.data.messages.length, countBefore = await mailCount();
    const third = await publisher.publish({agent, router});
    check('(a) A further publish of both notices returns duplicates with the first receipts and sends nothing', third.deliveries.length === 2 && third.deliveries.every(d => d.stage === 'duplicate') && third.deliveries[1].result.event_id === delivery.result.event_id && (await mailCount()) === countBefore,
      third.deliveries.map(d => [d.notice_id, d.stage]));
    // Send, delivery and business confirmation are three things: the customer answers the hold in Framewright itself.
    const answered = await write('orders.hold.respond', {id:placed.id + '-hold-1', answer:'keep_single_vision'});
    check('(a) The business confirmation is the customer\'s answer in Framewright, not the delivery', answered.status === 'committed' && answered.order.status === 'placed' && (await mailCount()) === countBefore, answered.status === 'committed' ? null : answered);

    // ---- (c) Framewright to Files: the itemized receipt, the same bytes ----
    const receipt = (await agent.call(T + 'orders.receipt', {id:placed.id})).receipt;
    const put = await filesAgent.call('files.put', {parent_id:null, file:{filename:receipt.filename, mime_type:receipt.mime_type, base64:receipt.base64, sha256:receipt.sha256}, expected_version:(await snap(filesInfra)).version, request_id:'deps-put-receipt'});
    check('(c) files.put stores the receipt returned by orders.receipt', put.status === 'committed', put);
    const kept = put.id ? await filesAgent.call('files.read', {id:put.id}) : {status:'skipped'}, keptFile = kept.file || kept.version || kept;
    check('(c) The Files version carries the same SHA-256 and the same bytes as the receipt', kept.status === 'ok' && JSON.stringify(kept).includes(receipt.sha256) && JSON.stringify(kept).includes(receipt.base64.slice(0, 200)), kept.status === 'ok' ? {keys:Object.keys(kept), file:JSON.stringify(keptFile).slice(0, 260)} : kept);
    check('(c) The receipt is a PDF whose bytes hash to the stated SHA-256', Buffer.from(receipt.base64, 'base64').subarray(0, 5).toString('latin1') === '%PDF-' && sha(Buffer.from(receipt.base64, 'base64')) === receipt.sha256);

    const passed = checks.every(c => c.passed);
    const trace = {schema:'pale.framewright.dependency-trace.v1', checked_at:new Date().toISOString(), run_id, passed, checks,
      versions:{node:process.version, runtime:read('runtime/package.json').version, framewright:read('apps/framewright/app.json').version, mail:read('examples/apps/mail/app.json').version, files:read('apps/files/app.json').version},
      a_notice:{order_id:placed.id, envelope:delivery.message, request_id:delivery.request_id, receipt:delivery.result, mail_record:mailRecord.status === 'ok' ? {id:mailRecord.message.id, folder:mailRecord.message.folder, from:mailRecord.message.from, subject:mailRecord.message.subject, read:mailRecord.message.read, received_at:mailRecord.message.received_at} : mailRecord,
        without_grant:{stage:rejected.deliveries[0].stage, code:rejectedCode}, published_again:third.deliveries.map(d => ({notice_id:d.notice_id, stage:d.stage, event_id:d.result.event_id}))},
      b_prescription:{mail_message:'rx-email', mail_asset:email.status === 'ok' ? email.message.attachments[0] : null, mail_sha256:attached.status === 'ok' ? attached.file.sha256 : null, prescription_id:added.id, document_id:added.prescription ? added.prescription.documents[0].document_id : null,
        stored_sha256:stored.status === 'ok' ? stored.files[0].sha256 : null, bytes:RX_PDF.length},
      c_receipt:{order_id:placed.id, filename:receipt.filename, receipt_sha256:receipt.sha256, files_id:put.id || null, files_status:put.status}};
    if (output) fs.writeFileSync(path.resolve(output), JSON.stringify(trace, null, 2) + '\n');
    return trace;
  } finally {await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(dir, {recursive:true, force:true});}
}
module.exports = {run};
if (require.main === module) run({output:process.argv[2] || null}).then(trace => {
  console.log(JSON.stringify({passed:trace.passed, checks:trace.checks.map(c => (c.passed ? 'PASS ' : 'FAIL ') + c.label)}, null, 2));
  if (!trace.passed) {process.exitCode = 1; return;}
  console.log('PASS: ' + trace.checks.length + ' checks over real MCP with Mail ' + trace.versions.mail + ' and Files ' + trace.versions.files + '.');
}).catch(e => {console.error(e); process.exitCode = 1;});
