#!/usr/bin/env node
'use strict';
// Publishes Ladlebox notices to real Mail 1.3.0 through the public Messaging
// runtime, modelled on examples/workflows/delivery-to-mail/run.cjs.
//
// The Router only accepts a registry whose Apps sit under the registry's own
// folder, inside the runtime checkout. This script therefore assembles exact
// copies of both packages under .state/ladlebox-mail/<run>/assembly/ (the same
// approach as the public verifier) from integrations/mail/registry.json and
// config.json, rewriting only the two checkout-relative paths in the config.
// Mail is never substituted: if it is missing, the script fails.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {runtimeRoot} = require('./serve-web.cjs');
const appDir = path.resolve(__dirname, '..');
const integration = path.join(appDir, 'integrations', 'mail');

function locate() {
  const runtime = runtimeRoot(), root = path.dirname(runtime);
  const mail = path.resolve(process.env.PALE_MAIL_APP || path.join(root, 'examples/apps/mail'));
  if (!fs.existsSync(path.join(mail, 'app.json'))) throw Object.assign(Error(`Mail 1.3.0 is required for this run and was not found at ${mail}. Copy examples/apps/mail into the checkout or set PALE_MAIL_APP.`), {code: 'missing_dependency'});
  const version = JSON.parse(fs.readFileSync(path.join(mail, 'app.json'), 'utf8')).version;
  if (version !== '1.3.0') throw Object.assign(Error(`Mail ${version} found; this integration is pinned to Mail 1.3.0.`), {code: 'incompatible_dependency'});
  return {runtime, root, mail};
}
// Builds the run folder and returns paths for the Router, the registry and the state.
function assemble(run, {grant = true, mutateSchema = null} = {}) {
  const {runtime, root, mail} = locate();
  const base = path.join(root, '.state', 'ladlebox-mail', run);
  fs.rmSync(base, {recursive: true, force: true});
  const assembly = path.join(base, 'assembly');
  fs.mkdirSync(path.join(assembly, 'apps'), {recursive: true});
  fs.cpSync(mail, path.join(assembly, 'apps', 'mail'), {recursive: true});
  fs.cpSync(appDir, path.join(assembly, 'apps', 'ladlebox'), {recursive: true, filter: f => !f.includes(`${path.sep}node_modules`)});
  fs.copyFileSync(path.join(integration, 'registry.json'), path.join(assembly, 'registry.json'));
  if (mutateSchema) {
    const f = path.join(assembly, 'apps', 'ladlebox', 'schemas', 'router-message.schema.json');
    fs.writeFileSync(f, JSON.stringify(mutateSchema(JSON.parse(fs.readFileSync(f, 'utf8'))), null, 2) + '\n');
  }
  const config = JSON.parse(fs.readFileSync(path.join(integration, 'config.json'), 'utf8'));
  const rel = path.relative(root, base).split(path.sep).join('/');
  config.registry = config.registry.replace(/^assembly\//, rel + '/assembly/');
  for (const p of config.publishers) {
    p.package_root = p.package_root.replace(/^assembly\//, rel + '/assembly/');
    if (!grant) p.allowed_recipients = [];
  }
  const configFile = path.join(base, 'config.json');
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n');
  return {runtime, root, base, registry: path.join(assembly, 'registry.json'), configFile, stateDir: path.join(base, 'state')};
}

// CloudEvent for one notice. The id carries Ladlebox's own epoch (see README).
function message(notice, {run, epoch, account_id}) {
  return {specversion: '1.0', id: `ladlebox:${run}:e${epoch}:${notice.notice_id}`, source: `urn:pale:app:ladlebox:account:${account_id}`,
    type: 'org.pale.mail.notification.v1', time: notice.at, datacontenttype: 'application/json', dataschema: 'urn:pale:email-payload:1',
    data: {channel: 'channel.email', recipient: {kind: 'person_ref', id: notice.recipient_person_id},
      source_object: {app_id: 'ladlebox', account_id, object_type: notice.object_type, object_id: notice.object_id},
      content: {title: notice.title, body: {format: 'text/plain', text: notice.text}, asset_ids: []},
      subscription_ref: `${account_id}-${notice.object_type === 'box' ? 'box-updates' : 'account-updates'}`, extensions: []}};
}

// Opens the clients for one run: Ladlebox Infra, Mail Infra and Agent, and the Router.
async function open(run, options = {}) {
  const a = assemble(run, options);
  const {Client} = require(path.join(a.runtime, 'client.cjs'));
  const clients = [];
  const client = async (...args) => { const c = new Client(...args); clients.push(c); await c.initialize(); return c; };
  const ladlebox = await client('ladlebox', 'infra', run, a.stateDir, 'ladlebox-infra', {registry: a.registry});
  const mailInfra = await client('mail', 'infra', run, a.stateDir, 'mail-infra', {registry: a.registry});
  const mailAgent = await client('mail', 'agent', run, a.stateDir, 'mail-reader', {registry: a.registry});
  // The household's Mail account, bound to the same person as the Ladlebox account.
  const snap = await mailInfra.call('env.snapshot');
  const loaded = await mailInfra.call('env.load_seed', {expected_version: snap.version, request_id: 'mail-hh2',
    data: JSON.parse(fs.readFileSync(path.join(integration, 'mail-hh2.json'), 'utf8')),
    binding: JSON.parse(fs.readFileSync(path.join(integration, 'binding.json'), 'utf8'))});
  assert.equal(loaded.status, 'ready', 'Mail companion seed loads');
  const router = await client(null, null, null, null, 'ladlebox-publisher', {commandArgs: [path.join(a.runtime, 'messaging/service.cjs'),
    '--config', a.configFile, '--publisher', 'ladlebox', '--run', run, '--state-dir', a.stateDir]});
  // Publishes every notice of the current epoch after `after` (a count); the Router deduplicates repeats.
  // By default only notices created in this run are published, not the seeded history.
  const seeded = (await ladlebox.call('env.snapshot')).snapshot.data.notices.length;
  async function publish({after = seeded} = {}) {
    const s = (await ladlebox.call('env.snapshot')).snapshot;
    const out = [];
    for (const n of s.data.notices.slice(after)) {
      const msg = message(n, {run, epoch: s.epoch, account_id: s.data.account_id});
      const receipt = await router.call('router.publish', {request_id: `ladlebox-e${s.epoch}-${n.notice_id}`, message: msg});
      const mail = receipt.status === 'committed' ? await mailAgent.call('mail.get', {id: receipt.event_id}) : null;
      out.push({notice_id: n.notice_id, cloud_event_id: msg.id, receipt, mail});
      if (receipt.status === 'unknown') throw Object.assign(Error('Unknown acknowledgement: the run is halted for reconciliation; no resend.'), {receipt});
    }
    return out;
  }
  return {run, paths: a, ladlebox, mailInfra, mailAgent, router, publish,
    async close() { await Promise.allSettled(clients.map(c => c.close())); }};
}

if (require.main === module) {
  // Demonstration: the worked scenario's substitution notice reaches Mail.
  (async () => {
    const run = process.argv[2] || 'ladlebox-mail-demo';
    const s = await open(run);
    try {
      const event = JSON.parse(fs.readFileSync(path.join(appDir, 'examples/scenario.json'), 'utf8'));
      const v = (await s.ladlebox.call('env.snapshot')).version;
      console.log('event', (await s.ladlebox.call('env.apply_event', {expected_version: v, event})).status);
      for (const r of await s.publish()) console.log(r.notice_id, r.receipt.status, r.receipt.event_id || r.receipt.code, '→', r.mail?.message?.subject || '');
    } finally { await s.close(); }
  })().catch(e => { console.error(e.message); process.exitCode = 1; });
}
module.exports = {open, assemble, message, locate};
