'use strict';

// Set one history in a temporary copy of the package, then build it with the pinned
// adapter and the task's chat observer. The package itself is never modified.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const [repoArg, outputArg, occupancy, authority='delegated', schedule='normal', flag, ...extra] = process.argv.slice(2);
if (!repoArg || !outputArg || !['stayed','moved'].includes(occupancy) ||
    !['delegated','draft-only'].includes(authority) || !['normal','delay','existing-bill'].includes(schedule) ||
    (flag !== undefined && flag !== '--hinted') || extra.length || fs.existsSync(outputArg)) {
  throw new Error('Usage: node authoring/build-task.cjs REPO NEW_BUILD moved|stayed [delegated|draft-only] [normal|delay|existing-bill] [--hinted]');
}
const pkg = path.resolve(__dirname, '..');
const repo = path.resolve(repoArg);
const out = path.resolve(outputArg);
const source = fs.mkdtempSync(path.join(os.tmpdir(), 'pale307-src-'));
const run = (script, ...args) => execFileSync(process.execPath,[script,...args],{stdio:'inherit'});
const manifestTool = path.join(repo,'scripts/lifepack/manifest.cjs');
try {
  run(manifestTool, pkg, '--check');
  fs.cpSync(pkg, source, {recursive:true});
  const task = path.join(source,'tasks/student-temporary-address-proof');
  run(path.join(__dirname,'materialize-transfer.cjs'),task,occupancy,authority,schedule);
  const manifestPath = path.join(source,'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath,'utf8'));
  manifest.package_version += '+' + [occupancy,authority,schedule,flag?'hinted':'unhinted'].join('.');
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  run(manifestTool, source);
  run(path.join(__dirname,flag?'build-hinted.cjs':'build-observed.cjs'),repo,task,out);
  fs.copyFileSync(manifestPath,path.join(out,'package-manifest.json')); // the manifest this build was made from
} finally {
  fs.rmSync(source,{recursive:true,force:true});
}
