'use strict';
const path = require('node:path');
const runtime = process.env.PALE_RUNTIME_ROOT || path.resolve(__dirname, '../../runtime');
require(path.join(runtime,'launch.cjs')).main({appDirectory:__dirname, fixedApp:'brightfold'});
