'use strict';

// Build with the shared adapter, then install exactly the same chat-time observer
// that the task Dockerfile installs. local-run.cjs does not execute a Dockerfile.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const [repo, task, out, flag] = process.argv.slice(2);
if (!repo || !task || !out || fs.existsSync(out) || (flag !== undefined && flag !== '--hinted')) {
  throw new Error('Usage: node build-observed.cjs <pale-checkout> <task-dir> <new-build-dir> [--hinted]');
}
const run = (script, args) => execFileSync(process.execPath, [script, ...args], {stdio:'inherit'});
run(path.resolve(repo, 'scripts/lifepack/to-harbor.cjs'), [path.resolve(task),'--out',path.resolve(out),...(flag ? [flag] : [])]);
const env = path.resolve(out,'environment');
run(path.join(env,'handoff-observer/install.cjs'), [path.join(env,'pale-task'), path.join(env,'pale')]);
const marker = path.join(out,'lifepack-build.json');
const metadata = JSON.parse(fs.readFileSync(marker,'utf8'));
metadata.task_observer = 'pale.address-proof.handoff/v1';
fs.writeFileSync(marker,JSON.stringify(metadata,null,2)+'\n');
