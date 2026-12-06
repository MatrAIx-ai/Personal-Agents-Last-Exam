#!/usr/bin/env node
// Refresh the file index while preserving the reviewed dependency locks.
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const repo = process.env.LIFEPACK_ADAPTER_ROOT || path.resolve(__dirname, '../../..');
execFileSync(process.execPath, [path.join(repo, 'scripts/lifepack/manifest.cjs'), path.resolve(__dirname, '..'), ...process.argv.slice(2)], { stdio: 'inherit' });
