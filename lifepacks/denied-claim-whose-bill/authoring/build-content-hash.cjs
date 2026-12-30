#!/usr/bin/env node
// SHA-256 of the task content of a to-harbor.cjs build, without what changes on every build of the same sources.
// Usage: node build-content-hash.cjs <build>...
//   One line per file, sorted: relative path, NUL, SHA-256 of the file. The result is the SHA-256 of these lines, each ended by a newline.
//   Left out: lifepack-build.json (the package manifest hash and the checkout revision) and steps/s1/workdir/.pale-step.json (a random nonce).
//   environment/pale-task/private/steps/<nn>-<hash> is listed as <nn>, because its name comes from the nonce. Its content counts.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const sha256 = data => createHash('sha256').update(data).digest('hex');
const SKIP = new Set(['lifepack-build.json', 'steps/s1/workdir/.pale-step.json']);

function files(root, dir = '') {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const relative = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) return files(root, relative);
    if (!entry.isFile()) throw new Error(`Not a regular file: ${relative}`);
    return SKIP.has(relative) ? [] : [relative];
  });
}

for (const build of process.argv.slice(2)) {
  const lines = files(build).map(file => {
    const name = file.replace(/^(environment\/pale-task\/private\/steps\/\d+)-[0-9a-f]{64}$/, '$1');
    return `${name}\0${sha256(fs.readFileSync(path.join(build, file)))}\n`;
  }).sort();
  console.log(JSON.stringify({ build: path.basename(build), task_content_sha256: sha256(lines.join('')), files: lines.length }));
}
