'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const lock = require('../deps.lock.json');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
function verify(dir = path.join(root, '.deps/.artifacts/kinthread')) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json')));
  const pin = manifest.dependencies.find(d => d.id === 'kinthread');
  if (pin.lock_sha256 !== hash(fs.readFileSync(path.join(root, 'deps.lock.json'))) ||
      pin.revision !== lock.revision) throw Error('Kinthread lock identity mismatch');
  const seen = new Set();
  function visit(relative) {
    for (const entry of fs.readdirSync(path.join(dir, relative), {withFileTypes: true})) {
      const file = path.join(relative, entry.name);
      if (entry.isDirectory()) visit(file);
      else {
        if (!entry.isFile() || lock.files[file] !== hash(fs.readFileSync(path.join(dir, file)))) {
          throw Error('Kinthread file mismatch: ' + file);
        }
        seen.add(file);
      }
    }
  }
  visit('');
  if (seen.size !== Object.keys(lock.files).length) throw Error('Incomplete Kinthread tree');
  return seen.size;
}
if (require.main === module) console.log('Verified ' + verify(process.argv[2]) + ' Kinthread files');
module.exports = verify;
