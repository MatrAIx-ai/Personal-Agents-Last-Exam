#!/usr/bin/env node
'use strict';
// Measures the Files App's bundle limit on built seeds: what the seed holds, what the reference's save adds, and how many
// further saves of a new version are accepted before the App refuses one. Needs Playwright 1.56.1 for the reference.
//   node files-limit.cjs SEED=BUILD_DIR [SEED=BUILD_DIR ...] [--out FILE]
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const LOCAL_RUN = path.resolve(__dirname, '../../../../../scripts/lifepack/local-run.cjs');
const LETTER = 'file-letter-achebe';
const size = (bundle) => ({assets: Object.keys(bundle.blobs).length, bytes: Object.values(bundle.blobs).reduce((n, b) => n + Buffer.from(b, 'base64').length, 0)});

async function measure(seed, build) {
  const pale = path.join(build, 'environment/pale');
  const limits = JSON.parse(fs.readFileSync(path.join(pale, 'runtime/profiles/local-reference.json'), 'utf8'));
  const find = (v, key) => v && typeof v === 'object' ? (key in v ? v[key] : Object.values(v).map((x) => find(x, key)).find((x) => x !== undefined)) : undefined;
  const start = size(JSON.parse(fs.readFileSync(path.join(build, 'environment/pale-task/private/seed/files.json'), 'utf8')).bundle);
  const output = execFileSync(process.execPath, [LOCAL_RUN, build, '--agent', 'oracle', '--keep'], {encoding: 'utf8'});
  const kept = /^kept: (.+)$/m.exec(output)[1].trim();
  try {
    const afterReference = size(JSON.parse(fs.readFileSync(path.join(kept, 'collect/state.json'), 'utf8')).apps.files.resources.bundle);
    const {Client} = require(path.join(pale, 'runtime/client.cjs'));
    const client = new Client('files', 'agent', 'task', path.join(kept, 'state'), 'files-limit', {registry: path.join(pale, 'apps.registry.json')});
    await client.initialize();
    let accepted = 0, refusal = null;
    while (!refusal && accepted < 100) {
      const {version} = await client.call('files.get', {id: LETTER});
      const bytes = Buffer.from(`save ${accepted}\n`);
      const receipt = await client.call('files.put', {id: LETTER, source: 'files-limit', expected_version: version, request_id: `save-${accepted}`,
        file: {filename: 'Achebe, Rosalind - 2026-10-15.txt', mime_type: 'text/plain', base64: bytes.toString('base64'), sha256: crypto.createHash('sha256').update(bytes).digest('hex')}});
      if (receipt.status === 'committed') accepted += 1; else refusal = {status: receipt.status, message: receipt.message};
    }
    await client.close();
    return {seed, limit: {assets: find(limits, 'max_assets'), bytes: find(limits, 'max_bundle_bytes')}, at_start: start, after_reference: afterReference,
      further_saves_accepted: accepted, next_save: refusal};
  } finally { fs.rmSync(kept, {recursive: true, force: true}); }
}

(async () => {
  const args = process.argv.slice(2);
  const at = args.indexOf('--out');
  const out = at < 0 ? null : args.splice(at, 2)[1];
  if (!args.length || args.some((a) => !a.includes('='))) { console.error('Usage: files-limit.cjs SEED=BUILD_DIR [...] [--out FILE]'); process.exit(2); }
  const seeds = [];
  for (const arg of args) { const i = arg.indexOf('='); seeds.push(await measure(arg.slice(0, i), path.resolve(arg.slice(i + 1)))); }
  const text = JSON.stringify({schema: 'crown-estimate.files-limit/1.0', seeds}, null, 2) + '\n';
  if (out) fs.writeFileSync(path.resolve(out), text);
  process.stdout.write(text);
})().catch((error) => { console.error(error.message); process.exit(1); });
