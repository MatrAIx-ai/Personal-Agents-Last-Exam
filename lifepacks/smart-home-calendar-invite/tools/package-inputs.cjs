'use strict';
// Preload only for the manifest and adapter commands. Their default file
// walker predates the package's detached dependency checkout.
const path = require('node:path');
const entry = path.resolve(process.argv[1]);
const pkg = path.resolve(__dirname, '..');
const manifest = path.resolve(pkg, '../../scripts/lifepack/manifest.cjs');
const adapter = path.resolve(pkg, '.deps/pale-pr86/scripts/lifepack/to-harbor.cjs');
if (entry !== manifest && entry !== adapter) throw new Error('Unsupported package command');
const integrity = require(path.join(path.dirname(entry), 'integrity.cjs'));
integrity.IGNORED.add('.deps');
