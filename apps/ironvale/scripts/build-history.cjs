#!/usr/bin/env node
'use strict';
// Builds dataset/history.json (derived history, not committed) from the real
// snapshot and checks it against the committed dataset/history.sha256.
// Usage: node scripts/build-history.cjs            write the file, fail on a hash mismatch
//        node scripts/build-history.cjs --update   write the file and the hash (after a generator change)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const H = require('../src/history.cjs');
const root = path.resolve(__dirname, '..');
const snapshot = JSON.parse(fs.readFileSync(path.join(root, 'dataset/snapshot.json'), 'utf8'));
const text = H.serialize(H.generate(snapshot.records));
const sha = crypto.createHash('sha256').update(text).digest('hex');
const hashFile = path.join(root, 'dataset/history.sha256');
fs.writeFileSync(path.join(root, 'dataset/history.json'), text);
if (process.argv.includes('--update')) fs.writeFileSync(hashFile, sha + '  history.json\n');
const committed = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf8').split(/\s+/)[0] : null;
if (committed !== sha) { console.error('dataset/history.json hash ' + sha + ' does not match dataset/history.sha256 (' + committed + ')'); process.exit(1); }
console.log('Wrote dataset/history.json (' + Buffer.byteLength(text) + ' bytes, sha256 ' + sha + ')');
