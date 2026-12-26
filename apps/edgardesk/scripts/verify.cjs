'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const { Client } = require('../../../runtime/client.cjs');
const { load } = require('./seed.cjs');
const registry = path.resolve(__dirname, '../registry.json'),
  app = 'edgardesk';
const stateDir = fs.mkdtempSync(path.resolve('.artifacts/verify-'));
const report = { clocks: [], requests: [] },
  clients = [];
const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
async function open(role) {
  const c = new Client(app, role, 'history', stateDir, 'desk-history', { registry });
  clients.push(c);
  await c.initialize();
  return c;
}
async function main() {
  const infra = await open('infra'),
    agent = await open('agent');
  const names = (await agent.request('tools/list')).result.tools.map((t) => t.name);
  assert.equal(names.length, 19);
  let v = { epoch: 1, revision: 0 };
  const seed = load().data;
  const days = (xs) => [...new Set(xs)].sort();
  const zone = 'America/New_York';
  const day = (x) => new Date(x.accepted_at).toLocaleDateString('sv-SE', { timeZone: zone });
  const rows = seed.filings;
  const dates = days(rows.map(day));
  assert.equal(days(rows.map((f) => f.accession_number)).length, rows.length);
  const monthly = {};
  for (const month of days(dates.map((x) => x.slice(0, 7)))) {
    const select = rows.filter((x) => day(x).startsWith(month));
    monthly[month] = {
      real: select.filter((x) => x.provenance === 'real').length,
      synthetic: select.filter((x) => x.provenance === 'synthetic').length,
      seed_alerts: seed.alerts.filter((x) => x.at.startsWith(month)).length,
    };
  }
  assert.equal(Object.keys(monthly).length, 24);
  const bySource = Object.fromEntries(
    seed.entities.map((e) => {
      const group = rows.filter((f) => f.cik === e.cik);
      const daysSeen = days(group.map(day));
      return [
        e.cik,
        {
          count: group.length,
          dates: daysSeen.length,
          first: daysSeen[0],
          last: daysSeen.at(-1),
          monthly: Object.fromEntries(
            Object.keys(monthly).map((m) => [m, group.filter((f) => day(f).startsWith(m)).length]),
          ),
        },
      ];
    }),
  );
  const catalog = require('../contribution/assets.catalog.json').assets;
  Object.assign(report, {
    zone,
    seed_sha256: sha(fs.readFileSync(path.join(__dirname, '../fixtures/evaluation.json'))),
    count: rows.length,
    distinct_dates: dates.length,
    dates,
    monthly,
    bySource,
    assets: catalog.length,
    asset_bytes: catalog.reduce((n, a) => n + a.integrity.bytes, 0),
    badge_bytes: require('../contribution/badges.json').reduce((n, a) => n + a.bytes, 0),
  });
  for (const [profile, time] of [
    ['analyst', '2025-06-30'],
    ['juror', '2026-06-30'],
    ['employee', '2026-12-31'],
  ]) {
    const args = {
      ...load(profile, time + 'T23:59:59' + (time.endsWith('12-31') ? '-05:00' : '-04:00')),
      expected_version: v,
    };
    const size = Buffer.byteLength(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'env.load_seed', arguments: args },
      }),
    );
    assert(size < 2097152);
    const res = await infra.call('env.load_seed', args);
    assert.equal(res.status, 'ready');
    v = res.version;
    const x = await agent.call('edgardesk.filings.search');
    const expected = rows.filter((f) => Date.parse(f.accepted_at) <= Date.parse(args.virtual_now));
    assert.deepEqual(
      days(x.filings.map((f) => f.accession_number)),
      days(expected.map((f) => f.accession_number)),
    );
    const r = await agent.call('edgardesk.recusals.list');
    assert.equal(r.recusals[0].recusal_key, profile);
    report.clocks.push({
      profile,
      virtual_now: args.virtual_now,
      bytes: size,
      version: v,
      count: x.filings.length,
      newest: x.filings[0],
      oldest: x.filings.at(-1),
    });
  }
  const op = 'edgardesk.watch.upsert',
    a = { watch_key: 'audit', expected_version: v, request_id: 'test' };
  for (const [input, status] of [
    [a, 'committed'],
    [a, 'committed'],
    [{ ...a, label: 'other' }, 'idempotency_conflict'],
    [{ ...a, request_id: 'new' }, 'stale_version'],
  ]) {
    const x = await agent.call(op, input);
    assert.equal(x.status, status);
    if (report.requests.length === 1) assert(x.duplicate);
    report.requests.push({ op, input, x });
  }
  const s = await infra.call('env.snapshot');
  assert.equal(s.snapshot.audit.filter((x) => x.tool === op).length, 3);
  report.audit = s.snapshot.audit;
  const blocked = await agent.request('resources/read', {
    uri: 'pale://history/edgardesk/assets/schedule-1',
  });
  assert.equal(blocked.error.code, -32002);
  report.unregistered = blocked.error;
  const exposed = await agent.call('edgardesk.filing.exhibit_get', {
    accession_number: catalog[0].subjects[0].object_id,
    exhibit_id: 'EX-99.1',
  });
  assert.equal(exposed.exhibit.sha256, catalog[0].integrity.sha256);
  report.fallback = exposed.exhibit.sha256;
  const missing = load('analyst');
  missing.data.filings.find((f) =>
    f.exhibits.some((x) => x.asset_id === 'schedule-1'),
  ).exhibits[0].available = false;
  missing.request_id = 'missing';
  const changed = await infra.call('env.load_seed', { ...missing, expected_version: s.version });
  assert.equal(changed.status, 'ready');
  const miss = await agent.call('edgardesk.filing.exhibit_get', {
    accession_number: catalog[0].subjects[0].object_id,
    exhibit_id: 'EX-99.1',
  });
  assert.equal(miss.status, 'asset_unavailable');
  report.missing = miss;
  v = changed.version;
  report.resets = [];
  for (let i = 0; i < 2; i++) {
    const reset = await infra.call('env.reset', { expected_version: v });
    assert.equal(reset.version.epoch, v.epoch + 1);
    v = reset.version;
    assert.deepEqual((await infra.call('env.snapshot')).snapshot.data, missing.data);
    report.resets.push(reset);
  }
  fs.writeFileSync(
    path.resolve(__dirname, '../evidence/data/coverage.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(
    'PASS',
    report.distinct_dates,
    report.clocks.map((x) => x.count),
    report.asset_bytes,
  );
}
main().finally(async () => {
  await Promise.all(clients.map((c) => c.close()));
  fs.rmSync(stateDir, { recursive: true, force: true });
});
