#!/usr/bin/env node
'use strict';
// Verifies full historical fixture (fixtures/eval-2025-2026.json + 38 bundled assets)
// through the public PALE Runtime (runtime/mcp-server.cjs) via real stdio MCP (infra load + agent readback).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const readline = require('node:readline');
const { spawn } = require('node:child_process');

const APP_DIR = path.resolve(__dirname, '..');
const REPO = path.resolve(APP_DIR, '../..');
const assetsHelper = require(path.join(REPO, 'runtime/core/assets.cjs'));
const { inside } = require(path.join(REPO, 'runtime/core/registry.cjs'));

class McpClient {
  constructor(role, runId, stateDir, registryPath) {
    this.seq = 0;
    this.pending = new Map();
    this.stderr = '';
    this.child = spawn(process.execPath, [
      path.join(REPO, 'runtime/mcp-server.cjs'),
      '--app', 'benchguide',
      '--role', role,
      '--run', runId,
      '--state-dir', stateDir,
      '--registry', registryPath,
    ], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.child.stderr.on('data', b => { this.stderr += b; });
    readline.createInterface({ input: this.child.stdout }).on('line', line => {
      let msg;
      try { msg = JSON.parse(line); } catch { return; }
      const p = this.pending.get(msg.id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(msg.id);
      p.resolve(msg);
    });
  }

  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.seq;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout on ${method}: ${this.stderr}`));
      }, 30000);
      this.pending.set(id, { resolve, reject, timer });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  async init(name) {
    const r = await this.request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name, version: '1.0.0' },
    });
    assert.equal(r.error, undefined, 'initialize error: ' + JSON.stringify(r.error));
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n');
  }

  async callTool(name, args = {}) {
    const r = await this.request('tools/call', { name, arguments: args });
    assert.equal(r.error, undefined, `${name} error: ` + JSON.stringify(r.error));
    return r.result.structuredContent;
  }

  async close() {
    if (this.child.exitCode !== null) return;
    const done = new Promise(res => this.child.once('exit', res));
    this.child.stdin.end();
    setTimeout(() => this.child.kill('SIGTERM'), 1500).unref();
    await done;
  }
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'benchguide-eval-mcp-'));
  const stateDir = path.join(tmp, 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.cpSync(APP_DIR, path.join(tmp, 'apps/benchguide'), { recursive: true });
  const registryPath = path.join(tmp, 'registry.json');
  fs.writeFileSync(registryPath, JSON.stringify({
    schema_version: 1,
    initial_time: '2026-12-31T23:59:00-08:00',
    apps: [{ app_id: 'benchguide', version: '1.0.0', path: 'apps/benchguide' }],
  }, null, 2));

  const readJson = rel => JSON.parse(fs.readFileSync(path.join(APP_DIR, rel), 'utf8'));
  const evalSeed = readJson('fixtures/eval-2025-2026.json');
  const binding = readJson('fixtures/binding.json');
  const policies = readJson('fixtures/policies.json');
  const dataset = readJson('contribution/dataset.json');
  const catalog = readJson('contribution/assets.catalog.json');
  const evalDataset = {
    ...dataset,
    expected_counts: {
      records: evalSeed.products.length,
      assets: catalog.assets.length,
    },
  };
  const bundle = assetsHelper.fromPackage({
    dir: APP_DIR,
    dataset: evalDataset,
    resources: { catalog, directory: path.join(APP_DIR, 'assets') },
  }, inside);

  const runId = 'eval-history-readback';
  const infra = new McpClient('infra', runId, stateDir, registryPath);
  const agent = new McpClient('agent', runId, stateDir, registryPath);

  try {
    await infra.init('benchguide-eval-infra');
    const snap0 = await infra.callTool('env.snapshot', {});
    const loadRes = await infra.callTool('env.load_seed', {
      expected_version: snap0.version,
      request_id: 'load-eval-2025-2026',
      virtual_now: '2026-12-31T23:59:00-08:00',
      data: evalSeed,
      binding,
      policies,
      bundle,
    });
    assert.equal(loadRes.status, 'ready', 'env.load_seed did not return ready: ' + JSON.stringify(loadRes));

    const snap1 = await infra.callTool('env.snapshot', {});
    assert.equal(snap1.snapshot.data.products.length, evalSeed.products.length);

    await agent.init('benchguide-eval-agent');
    const searchAll = await agent.callTool('benchguide.catalog.search', {});
    assert.equal(searchAll.items.length, evalSeed.products.length, 'expected all products from full eval fixture');
    const realItems = searchAll.items.filter(p => p.provenance?.product_origin === 'real_sourced');
    const synthItems = searchAll.items.filter(p => p.provenance?.product_origin === 'synthetic');
    assert.ok(realItems.length >= 130, 'expected >= 130 real sourced products, got ' + realItems.length);
    assert.equal(synthItems.length, 22, 'expected 22 synthetic evaluation products');

    const revLevoit = await agent.callTool('benchguide.review.get', { product_id: 'purifier-levoit-core-300' });
    assert.equal(revLevoit.product.provenance.product_origin, 'real_sourced');
    assert.equal(revLevoit.product.provenance.photo_license, 'CC BY-SA 2.0');
    assert.equal(revLevoit.product.provenance.test_values_origin, 'published_independent_and_manufacturer_spec');
    assert.equal(revLevoit.product.metrics.measured_noise_db_high, 50.2);
    assert.ok(revLevoit.product.measurements.some(m => m.source_type === 'published_measurement' && m.value.includes('50.2')));
    assert.ok(revLevoit.resource_uris.some(u => u.endsWith('/asset-photo-purifier-levoit-core-300')));
    assert.ok(revLevoit.resource_uris.some(u => u.endsWith('/asset-chart-purifier-levoit-core-300')));

    const revXiaomi = await agent.callTool('benchguide.review.get', { product_id: 'purifier-xiaomi-2s' });
    assert.equal(revXiaomi.product.provenance.test_values_origin, 'manufacturer_spec_only');
    assert.equal(revXiaomi.product.metrics.measured_noise_db_high, null);
    assert.ok(revXiaomi.product.measurements.some(m => m.source_type === 'not_available' && m.value === 'Not available'));

    const cmp = await agent.callTool('benchguide.compare.matrix', {
      product_ids: ['purifier-levoit-core-300', 'purifier-xiaomi-2s'],
    });
    assert.equal(cmp.rows.length, 2);
    assert.equal(cmp.winner_id, 'purifier-levoit-core-300');

    const resList = await agent.request('resources/list', {});
    assert.equal(resList.error, undefined);
    const resources = resList.result.resources || [];
    assert.equal(resources.length, 38, 'expected 38 MCP resources (8 real photos + 30 simulated charts)');

    // Read real JPEG photo + simulated PNG chart via MCP resources/read and verify exact SHA-256
    const photoUri = `pale://${runId}/benchguide/assets/asset-photo-purifier-levoit-core-300`;
    const chartUri = `pale://${runId}/benchguide/assets/asset-chart-purifier-levoit-core-300`;
    const photoRead = await agent.request('resources/read', { uri: photoUri });
    const chartRead = await agent.request('resources/read', { uri: chartUri });
    assert.equal(photoRead.error, undefined);
    assert.equal(chartRead.error, undefined);

    const photoBytes = Buffer.from(photoRead.result.contents[0].blob, 'base64');
    const chartBytes = Buffer.from(chartRead.result.contents[0].blob, 'base64');
    assert.equal(photoBytes[0], 0xff);
    assert.equal(photoBytes[1], 0xd8);
    assert.equal(chartBytes.subarray(0, 4).toString('hex'), '89504e47');

    const photoSha = crypto.createHash('sha256').update(photoBytes).digest('hex');
    const chartSha = crypto.createHash('sha256').update(chartBytes).digest('hex');
    const expectedPhotoSha = catalog.assets.find(a => a.asset_id === 'asset-photo-purifier-levoit-core-300').integrity.sha256;
    const expectedChartSha = catalog.assets.find(a => a.asset_id === 'asset-chart-purifier-levoit-core-300').integrity.sha256;
    assert.equal(photoSha, expectedPhotoSha, 'real JPEG SHA-256 mismatch');
    assert.equal(chartSha, expectedChartSha, 'simulated PNG SHA-256 mismatch');

    const summary = {
      schema: 'benchguide.eval-runtime-mcp-readback.v1',
      fixture: 'fixtures/eval-2025-2026.json',
      fixture_sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(APP_DIR, 'fixtures/eval-2025-2026.json'))).digest('hex'),
      runtime_entrypoint: 'runtime/mcp-server.cjs',
      load_seed_status: loadRes.status,
      products_readback: {
        total: searchAll.items.length,
        real_sourced: realItems.length,
        synthetic: synthItems.length,
      },
      compare_real_pair: {
        product_ids: ['purifier-levoit-core-300', 'purifier-xiaomi-2s'],
        winner_id: cmp.winner_id,
      },
      mcp_resources_listed: resources.length,
      mcp_resources_readback: {
        real_photo: { uri: photoUri, mime_type: photoRead.result.contents[0].mimeType, bytes: photoBytes.length, sha256: photoSha, sha256_match: true },
        simulated_chart: { uri: chartUri, mime_type: chartRead.result.contents[0].mimeType, bytes: chartBytes.length, sha256: chartSha, sha256_match: true },
      },
      passed: true,
    };
    const outPath = path.join(APP_DIR, 'evidence/eval-runtime-mcp.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(summary, null, 2) + '\n');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await agent.close();
    await infra.close();
    fs.rmSync(registryPath, { force: true });
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
