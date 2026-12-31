'use strict';
const {execFileSync} = require('node:child_process');
const {cities} = require('../src/cities.cjs');
for (const city of cities()) {
  execFileSync(process.execPath, [require.resolve('./generate-history.cjs'), '--city', city.id, ...process.argv.slice(2)], {stdio: 'inherit'});
}
