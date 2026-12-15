'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const { Client } = require('../../../runtime/client.cjs');
const { load } = require('./seed.cjs');
const desk = 'edgardesk',
  run = 'disclosures',
  state = fs.mkdtempSync(path.resolve('.artifacts/deps-'));
const root = path.resolve(__dirname, '../../..');
const apps = {
  edgardesk: '1.0.0',
  mail: '1.3.0',
  calendar: '1.3.0',
  notes: '1.0.0',
  files: '1.0.0',
  tasks: '1.0.0',
};
const clients = [],
  log = [],
  pairs = {},
  versions = {};
const binding = {
  people: [{ person_id: 'person-priya', name: 'Priya Sen' }],
  accounts: Object.keys(apps).map((app_id) => ({
    app_id,
    account_id: app_id + '-priya',
    owner_person_id: 'person-priya',
  })),
  objects: {},
};
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
function record(k, v) {
  log.push({ step: k, ...v });
  console.log(k, v.result?.status || '', v.result?.code || '');
}
async function open(c) {
  clients.push(c);
  await c.initialize();
  return c;
}
async function router(name, allowed, registry = 'examples/registry.mail.json') {
  const config = path.join(state, name + '.json');
  const grants = allowed ? [{ app_id: 'mail', account_id: 'mail-priya', channel: 'channel.email' }] : [];
  fs.writeFileSync(
    config,
    JSON.stringify({
      schema_version: 2,
      registry,
      publishers: [
        {
          ...binding.accounts[0],
          package_root: 'apps/edgardesk',
          contribution_ref: 'contribution/contribution.json',
          allowed_recipients: grants,
        },
      ],
      authentication: { mode: 'trusted-stdio' },
    }),
  );
  const c = await open(
    new Client(null, null, null, null, 'desk-router', {
      commandArgs: [
        path.join(root, 'runtime/messaging/service.cjs'),
        '--publisher',
        desk,
        '--config',
        config,
        '--state-dir',
        state,
        '--run',
        run,
      ],
    }),
  );
  return async (request_id, message) => {
    const result = await c.call('router.publish', { request_id, message });
    record(name, { request_id, message, result });
    return result;
  };
}
async function call(name, args = {}, write = false, status = write ? 'committed' : 'ok') {
  const id = name.split('.')[0];
  const input = write
    ? { ...args, expected_version: versions[id], request_id: 'act-' + log.length }
    : args;
  const result = await pairs[id].agent.call(name, input);
  record(name, { input, result });
  assert.equal(result.status, status, JSON.stringify(result).slice(0, 300));
  if (result.version) versions[id] = result.version;
  return result;
}
async function inject(event) {
  const input = { event, expected_version: versions[desk] };
  const result = await pairs[desk].infra.call('env.apply_event', input);
  assert.equal(result.status, 'committed', JSON.stringify(result));
  record('env.apply_event', { input, result });
  versions[desk] = result.version;
}
async function main() {
  for (const [id, version] of Object.entries(apps)) {
    const ref = (['mail', 'calendar'].includes(id) ? 'examples/apps/' : 'apps/') + id;
    const manifest = require(path.join(root, ref, 'app.json'));
    assert.equal(manifest.version, version);
    const registry = path.join(state, id + '.json');
    // A disposable registry contains exact copies, since Core disallows paths outside its registry root.
    fs.cpSync(path.join(root, ref), path.join(state, id), { recursive: true });
    fs.writeFileSync(
      registry,
      JSON.stringify({
        schema_version: 1,
        initial_time: '2026-12-01T12:00:00-05:00',
        apps: [{ app_id: id, version, path: id }],
      }),
    );
    const client = (role) =>
      open(
        new Client(id, role, run, state, 'research-demo', {
          registry,
          initialProfile: role === 'infra' ? 'sandbox' : undefined,
        }),
      );
    const infra = await client('infra'),
      agent = await client('agent');
    pairs[id] = { infra, agent };
    const data = {
      account_id: id + '-priya',
      owner_person_id: 'person-priya',
      ...{
        mail: { address: 'priya@example.test', messages: [] },
        calendar: { calendar_id: 'work', timezone: 'America/New_York', events: [] },
        notes: { notes: [] },
        files: { files: [] },
        tasks: { tasks: [] },
      }[id],
    };
    const args = {
      ...(id === desk ? load() : { data }),
      binding,
      expected_version: { epoch: 1, revision: 0 },
    };
    const loaded = await infra.call('env.load_seed', args);
    assert.equal(loaded.status, 'ready', id + JSON.stringify(loaded).slice(0, 260));
    versions[id] = loaded.version;
    record('load ' + id, {
      version,
      account_id: data.account_id,
      seed: id === desk ? 'analyst' : data,
      version_loaded: loaded.version,
    });
  }
  const doc = await call('notes.create', { title: 'Independence register', body: '0009900145' }, true);
  await call('notes.list', { query: 'Independence' });
  const rule = await call('notes.get', { id: doc.id });
  await call(
    'edgardesk.recusal.upsert',
    {
      recusal_key: 'analyst',
      ciks: [rule.item.body],
      reason_tag: rule.item.title,
      policy: 'suppress_alerts_and_citations',
    },
    true,
  );
  await call('edgardesk.watch.upsert', { watch_key: 'material', form_types: ['10-Q/A', '8-K'] }, true);
  const before = await pairs.mail.infra.call('env.snapshot');
  const suppressed = require('../examples/accepted.json');
  Object.assign(suppressed.payload, {
    cik: rule.item.body,
    accession_number: '0009900145-26-000354',
    items: ['5.02'],
    sections: [
      {
        section_id: '5.02',
        title: 'Officer change',
        text: 'The controller resigned effective immediately.',
      },
    ],
    filing_date: '2026-12-02',
    headline: 'Controller resigned',
  });
  suppressed.at = '2026-12-02T12:00:00-05:00';
  suppressed.event_id = 'excluded';
  await inject(suppressed);
  assert.equal((await call('edgardesk.alerts.list')).alerts.length, 0);
  assert.equal((await call('edgardesk.outbound')).notices.length, 0);
  await inject(require('../examples/scenario.json'));
  const [message] = (await call('edgardesk.outbound')).notices;
  assert(message);
  const sync = async (time) => {
    const result = await pairs.mail.infra.call('env.advance_time', {
      expected_version: versions.mail,
      request_id: 'mail-clock-' + time,
      virtual_now: time,
    });
    assert.equal(result.status, 'committed', JSON.stringify(result));
    versions.mail = result.version;
    record('mail clock', { time, result });
  };
  const denied = await router('denied', false);
  assert.equal((await denied('deny', message)).code, 'recipient_not_authorized');
  const after = await pairs.mail.infra.call('env.snapshot');
  assert.deepEqual(after.snapshot.data, before.snapshot.data);
  assert.deepEqual(after.version, before.version);
  assert.equal((await call('edgardesk.alerts.list')).alerts.length, 1);
  record('suppression and denial', {
    mail_before: before.version,
    mail_after: after.version,
    mail_messages: after.snapshot.data.messages.length,
  });
  await sync('2026-12-03T17:06:00-05:00');
  const publish = await router('publish', true);
  assert.equal(
    (
      await publish('absent', {
        ...message,
        id: 'absent',
        data: { ...message.data, recipient: { kind: 'person_ref', id: 'person-absent' } },
      })
    ).code,
    'recipient_unavailable',
  );
  assert.equal((await publish('bad', { ...message, dataschema: 'urn:bad' })).status, 'rejected');
  const receipt = await publish('deliver', message);
  assert.equal(receipt.status, 'committed');
  const duplicate = await publish('retry', message);
  assert(duplicate.duplicate && duplicate.event_id === receipt.event_id);
  const inbox = await call('mail.get', { id: receipt.event_id });
  assert.equal(inbox.message.body, message.data.content.body.text);
  assert.equal(inbox.message.account_id, 'mail-priya');
  assert.deepEqual(inbox.version, receipt.version);
  const src = await call('edgardesk.filing.exhibit_get', {
    accession_number: '0009900142-25-008979',
    exhibit_id: 'EX-99.1',
  });
  const { filename, mime_type, base64, sha256 } = src.exhibit;
  const corrupt = await call(
    'files.put',
    { file: { filename, mime_type, base64, sha256: '0'.repeat(64) } },
    true,
    'invalid_attachment',
  );
  assert.equal(corrupt.applied, false);
  assert.equal((await call('files.list')).items.length, 0);
  const stored = await call('files.put', { file: { filename, mime_type, base64, sha256 } }, true);
  const received = await call('files.read', { id: stored.id });
  assert.equal(sha(Buffer.from(received.file.base64, 'base64')), sha256);
  const proxy = await call('edgardesk.filings.search', { cik: '0009900142', form_types: ['DEF 14A'] });
  const f = (await call('edgardesk.filing.get', { accession_number: proxy.filings[0].accession_number }))
    .filing;
  const start = f.proxy_cutoff;
  const cal = await call(
    'calendar.create',
    {
      title: 'KSTL voting cutoff ' + f.accession_number,
      start,
      end: new Date(Date.parse(start) + 900000).toISOString(),
      timezone: 'America/New_York',
    },
    true,
  );
  assert.equal((await call('calendar.get', { id: cal.id })).event.start, start);
  const b = await call(
    'edgardesk.brief.create',
    { title: 'Proxy record', audience_scope: 'Governance' },
    true,
  );
  const brief_id = b.brief.brief_id;
  await call(
    'edgardesk.brief.clip_add',
    {
      brief_id,
      accession_number: f.accession_number,
      section_id: 'vote',
      excerpt_text: f.sections[0].text,
    },
    true,
  );
  const signed = (await call('edgardesk.brief.finalize', { brief_id }, true)).brief;
  const body = [signed.clips[0].excerpt_text, f.accession_number, signed.certificate.sha256].join('\n');
  const note = await call('notes.create', { title: signed.title, body }, true);
  await call('notes.update', { id: note.id, patch: { pinned: true } }, true);
  assert.equal((await call('notes.get', { id: note.id })).item.body, body);
  const task = await call(
    'tasks.create',
    { title: 'Check cited ballot ' + f.accession_number, description: body },
    true,
  );
  assert.equal((await call('tasks.get', { id: task.id })).item.description, body);
  // Interrupt only the disposable router's receipt sink after a real commit.
  // No receiver state is opened or changed outside its public tools.
  await inject(require('../examples/recovery.json'));
  const next = (await call('edgardesk.outbound')).notices.at(-1);
  await sync('2026-12-09T17:06:00-05:00');
  const sink = path.join(state, run, 'messaging.receipts.jsonl');
  fs.renameSync(sink, sink + '.saved');
  fs.mkdirSync(sink);
  const unknown = await publish('lost-ack', next);
  assert(unknown.stop_run && unknown.status === 'unknown' && unknown.event_id);
  fs.rmdirSync(sink);
  assert.equal((await publish('halt-check', next)).status, 'halted');
  const inspection = await pairs.mail.infra.call('env.event_status', { event_id: unknown.event_id });
  record('mail event reconciliation', { result: inspection });
  assert.equal(inspection.receipt.status, 'committed');
  const read = await call('mail.get', { id: unknown.event_id });
  assert.equal(read.message.body, next.data.content.body.text);
  fs.writeFileSync(
    path.join(__dirname, '../evidence/dependencies.json'),
    JSON.stringify(
      { apps, run, binding, log, passed: true },
      (key, value) =>
        key === 'base64'
          ? { bytes: Buffer.from(value, 'base64').length, sha256: sha(Buffer.from(value, 'base64')) }
          : value,
      2,
    ) + '\n',
  );
}
main().finally(async () => {
  await Promise.all(clients.map((c) => c.close()));
  fs.rmSync(state, { recursive: true, force: true });
});
