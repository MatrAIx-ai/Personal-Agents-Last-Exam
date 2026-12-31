'use strict';
// Writes the arguments of the platform's env.load_seed for one fixture: its seed, binding, the shared policies, its clock, and
// the bundle (the fixture's own dataset file, its asset catalog and the document files as base64 strings). Load the result with
// env.load_seed after adding expected_version (from env.snapshot) and a request_id.
//   node apps/civicdesk/scripts/bundle.cjs [dana|marcus|priya] [output.json]      (no output file: prints a one-line summary)
const fs = require('node:fs'), path = require('node:path');
const lib = require('./fixture-lib.cjs');
const [name = 'dana', output] = process.argv.slice(2);
if (!fs.existsSync(path.join(__dirname, 'profiles', name + '.cjs'))) {console.error('Unknown fixture "' + name + '". Use dana, marcus or priya.'); process.exit(1);}
const profile = require('./profiles/' + name + '.cjs'), args = lib.loadSeedArguments(profile), text = JSON.stringify(args, null, 2) + '\n';
if (output) fs.writeFileSync(path.resolve(output), text);
console.log((output ? 'Wrote ' + output + ': ' : '') + 'fixture ' + name + ', dataset ' + args.bundle.dataset.dataset_id + ', ' + args.data.dockets.length + ' dockets, ' + args.bundle.catalog.assets.length + ' document files, ' + Buffer.byteLength(text) + ' bytes');
