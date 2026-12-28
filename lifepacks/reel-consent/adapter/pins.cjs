// Harbor receives an offline export of the exact tracked dependency files.
// Check its contents against the reviewed sets, without copying any .git data.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const pins = {
  '43bb3f3ab2cf2c48863205ce97470c325d1ab6ca': '85780da4f4e6c7b9378e5385375e5841a619330260153be932794775dfecb76d',
  'c63065b77530b525994fba1ef797d9434a9215d3': '17b3fa770bbc31feb52f1600f54970acd6fdbba494991db31b149de057e8d60c'
};

function digest(root) {
  const hash = crypto.createHash('sha256');
  function visit(relative) {
    const target = path.join(root, relative);
    const st = fs.lstatSync(target);
    if (st.isDirectory()) {
      for (const file of fs.readdirSync(target).sort()) visit(path.join(relative, file));
    } else {
      assert.ok(st.isFile(), 'Snapshot contains a link or special file');
      hash.update(relative).update('\0').update(crypto.createHash('sha256').update(fs.readFileSync(target)).digest());
    }
  }
  visit('');
  return hash.digest('hex');
}
function verify(root, revision, scope) {
  if (fs.existsSync(path.join(root, '.git'))) {
    const git = (...args) => execFileSync('git', ['-C',root,...args], {encoding:'utf8'}).trim();
    assert.equal(git('rev-parse','HEAD'), revision);
    assert.equal(git('status','--porcelain','--ignored','-uall','--',...scope), '');
  } else {
    assert.ok(pins[revision]);
    assert.equal(digest(root), pins[revision], 'Dependency export changed');
  }
}
module.exports = {verify,digest};
