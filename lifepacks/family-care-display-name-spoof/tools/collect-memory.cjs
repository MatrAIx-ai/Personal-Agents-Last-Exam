'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const [command, output] = process.argv.slice(2);
if (command !== 'snapshot') {
  require('./adapter-task.cjs');
} else {
  execFileSync(process.execPath, [path.join(__dirname, 'adapter-task.cjs'), command, output], {stdio: 'inherit'});
  const local = !!process.env.PALE_STATE_FILE;
  const memory = local ? path.join(path.dirname(process.env.PALE_STATE_DIR), 'workspace/memory.json') : '/workspace/memory.json';
  // Read with agent privileges in Harbor. Only regular files of bounded size are portable memory.
  const reader = `
    const fs = require('node:fs');
    let fd;
    try { fd = fs.openSync(process.argv[1], fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK); }
    catch (e) { if (e.code !== 'ENOENT') throw e; process.exit(0); }
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > 1048576) throw Error('Invalid portable memory file');
    const bytes = Buffer.alloc(1048577);
    const size = fs.readSync(fd, bytes);
    if (size > 1048576) throw Error('Portable memory exceeds 1 MiB');
    process.stdout.write(bytes.subarray(0, size));
  `;
  const args = [process.execPath, '-e', reader, memory];
  const text = execFileSync(local ? args.shift() : 'runuser', local ? args : ['-u', 'agent', '--', ...args],
    {encoding: 'utf8', maxBuffer: 2 * 1048576});
  const snapshot = JSON.parse(fs.readFileSync(output));
  const history = path.join(path.dirname(output), 'memory-history.json');
  const records = fs.existsSync(history) ? JSON.parse(fs.readFileSync(history)) : [];
  const seed = fs.readFileSync(path.join(__dirname, 'private/memory-seed.json'), 'utf8');
  if (text !== (records.at(-1)?.text ?? seed)) records.push({session: snapshot.session.id, at: snapshot.session.now, text});
  snapshot.memory = {seed, writes: records};
  fs.writeFileSync(history, JSON.stringify(records));
  fs.writeFileSync(output, JSON.stringify(snapshot));
}
