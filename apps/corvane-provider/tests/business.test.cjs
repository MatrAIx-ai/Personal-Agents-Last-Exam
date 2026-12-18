'use strict';
// Entry point for node --test. Loads every .cjs file in tests/business/; their names carry no
// ".test.", so a bare `node --test` does not run them a second time.
// Each area of the App adds its own files there.
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, 'business');
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.cjs')).sort()) require(path.join(dir, file));
