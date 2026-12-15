'use strict';
// Entry point of npm test and of app:verify's business stage: loads every tests/*.test.cjs (one file per area).
const fs = require('node:fs'), path = require('node:path');
for (const name of fs.readdirSync(__dirname).filter(n => n.endsWith('.test.cjs') && n !== 'business.test.cjs').sort()) require(path.join(__dirname, name));
