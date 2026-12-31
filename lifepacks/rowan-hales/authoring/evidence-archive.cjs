'use strict';
// The earlier validation batches of this task, one archive for each batch, and how to get a run back out of them.
//
//   node evidence-archive.cjs list                       every archived run with its ID
//   node evidence-archive.cjs verify                     every archive against archive/index.json
//   node evidence-archive.cjs extract <ID> <directory>   one run (b07/front-row-v7-u3) or one whole batch (b07)
//   node evidence-archive.cjs pack <folder> <number>     authoring: pack the evidence folder of batch <number>
//
// A run ID is b<batch, two digits>/<run name>. The trial UUID of a run works as well, and so does the bare run
// name when only one batch has it.
//
// An archive is a tar file (ustar) compressed with gzip, so `tar -xzf` reads it too. It is written here without
// tar, so that the bytes hold nothing of the machine that made them: every entry is a regular file with mode
// 0644, no owner and one fixed time. Paths inside are relative to the folder of that batch.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');

const TASK = 'last-front-row-pick';
const EVIDENCE = path.join(__dirname, '..', 'demo', TASK, 'evidence');
const ARCHIVE = path.join(EVIDENCE, 'archive');
const INDEX = path.join(ARCHIVE, 'index.json');
const SCHEMA = 'front-row-evidence-archive/1';
// 2026-12-30T00:00:00Z. The time written on every entry.
const ENTRY_TIME = 1798588800;
// A batch's own evidence never has these folders: they hold other batches.
const OTHER_BATCHES = ['previous', 'archive'];

const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const two = (n) => String(n).padStart(2, '0');
const batchKey = (n) => 'b' + two(n);
const runId = (n, name) => batchKey(n) + '/' + name;
const archiveName = (n) => `front-row-v${two(n)}.tar.gz`;

// ---- tar

function header(name, size) {
  const block = Buffer.alloc(512);
  let prefix = '';
  if (Buffer.byteLength(name) > 100) {
    const cut = name.lastIndexOf('/', 155);
    prefix = name.slice(0, cut);
    name = name.slice(cut + 1);
    if (cut < 0 || Buffer.byteLength(name) > 100 || Buffer.byteLength(prefix) > 155) throw new Error('path too long for ustar: ' + prefix + '/' + name);
  }
  const octal = (value, length) => value.toString(8).padStart(length - 1, '0') + '\0';
  block.write(name, 0);
  block.write(octal(0o644, 8), 100);
  block.write(octal(0, 8), 108);
  block.write(octal(0, 8), 116);
  block.write(octal(size, 12), 124);
  block.write(octal(ENTRY_TIME, 12), 136);
  block.write('        ', 148);
  block.write('0', 156);
  block.write('ustar\0' + '00', 257);
  block.write(prefix, 345);
  let sum = 0;
  for (const byte of block) sum += byte;
  block.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  return block;
}

// files: Map of path -> Buffer. Entries go in in byte order of their paths.
function tar(files) {
  const parts = [];
  for (const name of [...files.keys()].sort()) {
    const data = files.get(name);
    parts.push(header(name, data.length), data, Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  parts.push(Buffer.alloc(1024));
  return Buffer.concat(parts);
}

function untar(buffer) {
  const files = new Map();
  const text = (block, from, length) => {
    const field = block.subarray(from, from + length);
    const end = field.indexOf(0);
    return field.subarray(0, end < 0 ? length : end).toString();
  };
  for (let at = 0; at + 512 <= buffer.length; ) {
    const block = buffer.subarray(at, at + 512);
    if (block.every((byte) => byte === 0)) break;
    let sum = 0;
    for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : block[i];
    if (sum !== parseInt(text(block, 148, 8).trim(), 8)) throw new Error('bad tar header at byte ' + at);
    const type = text(block, 156, 1);
    if (type !== '0' && type !== '') throw new Error('entry of a kind this reader does not expect: ' + JSON.stringify(type));
    const prefix = text(block, 345, 155);
    const name = (prefix ? prefix + '/' : '') + text(block, 0, 100);
    const size = parseInt(text(block, 124, 12).trim(), 8);
    if (name.startsWith('/') || name.split('/').includes('..') || files.has(name)) throw new Error('unsafe or repeated path: ' + name);
    files.set(name, Buffer.from(buffer.subarray(at + 512, at + 512 + size)));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

// One line for each file, `<sha256>  <path>`, in byte order of the paths: the listing `shasum -a 256` prints.
// Its own SHA-256 names the content of a batch without regard to how the archive was written.
const contentHash = (files) => sha256([...files.keys()].sort().map((name) => `${sha256(files.get(name))}  ${name}\n`).join(''));

// ---- index

const readIndex = () => JSON.parse(fs.readFileSync(INDEX, 'utf8'));

function readFolder(folder) {
  const files = new Map();
  (function walk(dir, top) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (top && OTHER_BATCHES.includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, false);
      else if (entry.isFile()) files.set(path.relative(folder, full).split(path.sep).join('/'), fs.readFileSync(full));
      else throw new Error('not a regular file: ' + full);
    }
  })(folder, true);
  return files;
}

// What the index says of one run, taken from the batch's own manifest.json.
const runRow = (number, r) => ({
  id: runId(number, r.run_id),
  run_id: r.run_id,
  stage: r.stage,
  run_type: r.run_type,
  in_scored_batch: r.in_scored_batch,
  path: r.path,
  trial_id: r.trial_id,
  score: r.score,
  pass: r.pass,
  cost_usd: r.cost_usd,
});

function batchRow(number, files, bytes) {
  const manifest = JSON.parse(files.get('manifest.json').toString());
  return {
    batch: number,
    id: manifest.scored_batch.id,
    package_version: manifest.package_version,
    tested_commit: manifest.scored_batch.commit,
    archive: archiveName(number),
    sha256: sha256(bytes),
    bytes: bytes.length,
    files: files.size,
    unpacked_bytes: [...files.values()].reduce((sum, data) => sum + data.length, 0),
    content_sha256: contentHash(files),
    result: manifest.scored_batch.result,
    runs: manifest.runs.map((r) => runRow(number, r)),
  };
}

function pack(folder, number, source) {
  const files = readFolder(folder);
  if (!files.has('manifest.json')) throw new Error('no manifest.json in ' + folder);
  const bytes = zlib.gzipSync(tar(files), { level: 9 });
  fs.mkdirSync(ARCHIVE, { recursive: true });
  const target = path.join(ARCHIVE, archiveName(number));
  if (fs.existsSync(target)) throw new Error(target + ' exists. An archive is never replaced.');
  const index = fs.existsSync(INDEX) ? readIndex() : { schema: SCHEMA, task_id: TASK, about: [], source: source ?? null, batches: [] };
  if (index.batches.some((b) => b.batch === number)) throw new Error('batch ' + number + ' is in the index already');
  fs.writeFileSync(target, bytes, { flag: 'wx' });
  index.batches.push(batchRow(number, files, bytes));
  index.batches.sort((a, b) => a.batch - b.batch);
  fs.writeFileSync(INDEX, JSON.stringify(index, null, 1) + '\n');
  return index.batches.find((b) => b.batch === number);
}

// The files of one archived batch, after its checksum has been checked against the index.
function open(batch) {
  const bytes = fs.readFileSync(path.join(ARCHIVE, batch.archive));
  if (bytes.length !== batch.bytes || sha256(bytes) !== batch.sha256) throw new Error(batch.archive + ' does not match the checksum in the index');
  return untar(zlib.gunzipSync(bytes));
}

function find(index, id) {
  const runs = index.batches.flatMap((batch) => batch.runs.map((run) => ({ batch, run })));
  const hits = runs.filter(({ run }) => run.id === id || run.trial_id === id || run.run_id === id);
  if (hits.length === 1) return hits[0];
  const batch = index.batches.find((b) => batchKey(b.batch) === id || b.id === id);
  if (batch) return { batch, run: null };
  throw new Error(hits.length ? `${id} names ${hits.length} runs: ${hits.map((h) => h.run.id).join(', ')}` : 'no run or batch with the ID ' + id);
}

// Every archive against the index, and the index against the manifest inside each archive.
function verify(index = readIndex()) {
  const problems = [];
  const trials = new Set();
  const ids = new Set();
  const opened = [];
  let files = 0;
  if (index.schema !== SCHEMA || index.task_id !== TASK) problems.push('unexpected schema or task in the index');
  const listed = fs.readdirSync(ARCHIVE).filter((name) => name !== 'index.json').sort();
  const expected = index.batches.map((b) => b.archive).sort();
  if (JSON.stringify(listed) !== JSON.stringify(expected)) problems.push('the archive folder and the index name different files');
  for (const batch of index.batches) {
    let content;
    try {
      content = open(batch);
    } catch (error) {
      problems.push(error.message);
      continue;
    }
    opened.push({ batch, files: content });
    files += content.size;
    const bytes = fs.readFileSync(path.join(ARCHIVE, batch.archive));
    if (JSON.stringify(batchRow(batch.batch, content, bytes)) !== JSON.stringify(batch)) problems.push(batch.archive + ': the index row differs from what the archive holds');
    for (const run of batch.runs) {
      if (ids.has(run.id) || trials.has(run.trial_id)) problems.push('repeated run or trial ID: ' + run.id);
      ids.add(run.id);
      trials.add(run.trial_id);
      const result = content.get(run.path + '/trial/result.json');
      if (!result || JSON.parse(result.toString()).id !== run.trial_id) problems.push(run.id + ': no trial record with the indexed trial ID');
    }
    const folders = new Set([...content.keys()].filter((name) => name.startsWith('runs/')).map((name) => name.split('/')[1]));
    for (const folder of folders) if (!batch.runs.some((run) => run.path === 'runs/' + folder)) problems.push(batch.archive + ': run folder not in the index: ' + folder);
  }
  return { problems, batches: opened, files, runs: ids.size };
}

function extract(id, directory) {
  const index = readIndex();
  const { batch, run } = find(index, id);
  const content = open(batch);
  const wanted = [...content.keys()].filter((name) => !run || name.startsWith(run.path + '/'));
  for (const name of wanted) {
    const target = path.join(directory, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content.get(name), { flag: 'wx' });
  }
  return { batch, run, files: wanted.length, folder: run ? path.join(directory, run.path) : directory };
}

// The batches that are kept as plain folders: the newest at evidence/, the one before it at evidence/previous/.
function unpackedBatches() {
  const out = [];
  for (const folder of [path.join(EVIDENCE, 'previous'), EVIDENCE]) {
    if (!fs.existsSync(path.join(folder, 'manifest.json'))) continue;
    const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
    out.push({ batch: Number(manifest.scored_batch.id.match(/^front-row-v(\d+)$/)[1]), folder, manifest });
  }
  return out;
}

// Every saved run of every batch, archived or not, oldest batch first: its index row and a way to read its files.
function savedRuns() {
  const out = [];
  for (const batch of readIndex().batches) {
    const content = open(batch);
    for (const run of batch.runs) out.push({ ...run, batch: batch.batch, archived: true, read: (name) => content.get(run.path + '/' + name) ?? null });
  }
  for (const { batch, folder, manifest } of unpackedBatches())
    for (const r of manifest.runs) {
      const file = (name) => path.join(folder, r.path, name);
      out.push({ ...runRow(batch, r), batch, archived: false, read: (name) => (fs.existsSync(file(name)) ? fs.readFileSync(file(name)) : null) });
    }
  return out;
}

module.exports = { ARCHIVE, EVIDENCE, INDEX, OTHER_BATCHES, batchKey, contentHash, extract, find, open, pack, readFolder, readIndex, runId, savedRuns, sha256, tar, unpackedBatches, untar, verify };

function main([command, ...rest]) {
  if (command === 'list' && !rest.length) {
    for (const batch of readIndex().batches) {
      const r = batch.result;
      console.log(`${batchKey(batch.batch)}  ${batch.id}, package ${batch.package_version}, ${batch.archive}: unhinted ${r.passes} of ${r.n} passed, mean ${Math.round(r.mean * 100)}%, hinted ${r.hinted.join(', ')}/20`);
      for (const run of batch.runs)
        console.log(`    ${run.id.padEnd(34)} ${(run.stage + ' ' + run.run_type).padEnd(26)} ${run.score === null ? 'no score' : String(run.score).padStart(2) + '/20'}${run.in_scored_batch ? '  scored' : ''}`);
    }
  } else if (command === 'verify' && !rest.length) {
    const result = verify();
    for (const problem of result.problems) console.error('FAIL ' + problem);
    console.log(`${result.batches.length} archives, ${result.files} files, ${result.runs} runs: ${result.problems.length ? result.problems.length + ' problems' : 'all match the index'}`);
    if (result.problems.length) process.exit(1);
  } else if (command === 'extract' && rest.length === 2) {
    const result = extract(rest[0], path.resolve(rest[1]));
    console.log(`${result.files} files of ${result.run ? result.run.id : batchKey(result.batch.batch)} written under ${result.folder}`);
  } else if (command === 'pack' && rest.length === 2 && /^\d+$/.test(rest[1])) {
    const folder = path.resolve(rest[0]);
    // The commit is recorded only when the folder is exactly what that commit holds.
    const git = (...args) => execFileSync('git', args, { cwd: folder, encoding: 'utf8' }).trim();
    const clean = git('status', '--porcelain', '--untracked-files=all', '--', '.') === '';
    const row = pack(folder, Number(rest[1]), clean ? { commit: git('rev-parse', 'HEAD') } : null);
    console.log(`${row.archive}: ${row.files} files, ${row.unpacked_bytes} bytes packed into ${row.bytes}, sha256 ${row.sha256}`);
  } else {
    console.error('Usage: evidence-archive.cjs list | verify | extract <ID> <directory> | pack <folder> <number>');
    process.exit(2);
  }
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error('evidence-archive: ' + error.message);
    process.exit(1);
  }
}
