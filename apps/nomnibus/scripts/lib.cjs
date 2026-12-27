'use strict';
// Helpers shared by the package scripts. writeJson writes JSON plus a newline and returns the text written.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (file, value, indent) => {const s = JSON.stringify(value, null, indent) + '\n'; fs.writeFileSync(file, s); return s;};
const arg = name => {const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null;};
const has = name => process.argv.includes(name);
module.exports = {root:path.resolve(__dirname, '..'), readJson, writeJson, arg, has, sha256};
