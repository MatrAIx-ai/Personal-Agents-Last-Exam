#!/usr/bin/env node
'use strict';
// The web page's preview pictures: one JPEG per record of the reference library, in gui/public/previews/
// (<record id>.jpg), which contribution/gui.json declares as the page's static root (`pale.web` root
// gui/public). The Host serves them as same-origin page assets; they are never returned over MCP and are
// not part of the asset catalog (the runtime profile allows 64 assets and 1 MiB per bundle; assets/ holds
// the 64 that fernshelf.items.read returns). dev/preview-scenes.cjs says how each preview is obtained.
//
//   node scripts/build-previews.cjs ORIGINALS_DIR   build: the 64 asset-backed previews are copies of
//        their asset files; derived ones are made from those files or from the generated originals in
//        ORIGINALS_DIR (sc-<record id>.jpg, kept outside the repository) by dev/encode-previews.py
//        (python3 with Pillow); records whose original is missing are skipped and listed. Also writes the
//        list of preview IDs into gui/src/app.js (the PREVIEWS line).
//   node scripts/build-previews.cjs --check        verify (Node built-ins only; run by npm test): every
//        record has exactly one preview and nothing else is published; each is a JPEG whose pixel size
//        has the record's orientation and aspect ratio; the 64 asset-backed previews are byte for byte
//        their assets and exact copies are byte for byte their original's preview; sizes are within budget;
//        the PREVIEWS line of gui/src/app.js lists exactly the previews.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const PUBLIC = 'gui/public', DIR = 'gui/public/previews', CONTROLLER = 'gui/src/app.js';
const LONG_EDGE = 560, TARGET_BYTES = 26500, MAX_FILE_BYTES = 48000, MAX_TOTAL_BYTES = 12000000;
const MARKER = /^const PREVIEWS=new Set\(\[[^\n]*\]\); \/\/ filled in by scripts\/build-previews\.cjs$/m;
const {scenesOf, records} = require('../dev/preview-scenes.cjs');

function load() {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/reference.json'), 'utf8'));
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'contribution/assets.catalog.json'), 'utf8'));
  const assetPath = new Map(catalog.assets.map(a => [a.asset_id, a.storage.path]));
  const {plan, scenes} = scenesOf(data), recs = records(data);
  return {data, plan, scenes, recs, assetOf: id => assetPath.get(recs.get(id).file)};
}
// Pixel size of a baseline or progressive JPEG (the SOFn marker).
function jpegSize(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let o = 2; o + 9 < b.length;) {
    if (b[o] !== 0xff) return null;
    const m = b[o + 1], len = b.readUInt16BE(o + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return {height: b.readUInt16BE(o + 5), width: b.readUInt16BE(o + 7)};
    o += 2 + len;
  }
  return null;
}
const markerLine = ids => 'const PREVIEWS=new Set(' + JSON.stringify(ids) + '); // filled in by scripts/build-previews.cjs';

function build(originals) {
  const {plan, recs, assetOf} = load(), out = path.join(root, DIR);
  fs.mkdirSync(out, {recursive: true});
  const jobs = [], copies = [], missing = [], written = new Set();
  const target = id => path.join(out, id + '.jpg');
  for (const [id, p] of Object.entries(plan)) {
    const r = recs.get(id);
    if (p.how === 'asset') { fs.copyFileSync(path.join(root, assetOf(id)), target(id)); written.add(id); continue; }
    const src = p.from_item ? path.join(root, assetOf(p.from_item)) : path.join(originals, p.scene + '.jpg');
    if (!fs.existsSync(src)) { missing.push(id); continue; }
    if (p.op === 'copy') { copies.push([p.from_item || Object.keys(plan).find(k => plan[k].scene === p.scene && plan[k].how === 'scene'), id]); continue; }
    jobs.push({src, out: target(id), width: r.width, height: r.height, op: p.op, long: LONG_EDGE, target: TARGET_BYTES});
    written.add(id);
  }
  if (jobs.length) {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fernshelf-previews-')), 'jobs.json');
    fs.writeFileSync(file, JSON.stringify(jobs));
    const r = spawnSync('python3', [path.join(root, 'dev/encode-previews.py'), file], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']});
    fs.rmSync(path.dirname(file), {recursive: true, force: true});
    if (r.status !== 0) throw Error('dev/encode-previews.py failed');
  }
  // An exact copy shows its original's preview, byte for byte.
  for (const [from, id] of copies) if (written.has(from)) { fs.copyFileSync(target(from), target(id)); written.add(id); } else missing.push(id);
  // The directory holds exactly the previews built now.
  for (const f of fs.readdirSync(out)) if (!written.has(f.replace(/\.jpg$/, ''))) fs.rmSync(path.join(out, f));
  const ids = [...written].sort();
  const controller = fs.readFileSync(path.join(root, CONTROLLER), 'utf8');
  if (!MARKER.test(controller)) throw Error(CONTROLLER + ' must contain the PREVIEWS line exactly once');
  fs.writeFileSync(path.join(root, CONTROLLER), controller.replace(MARKER, markerLine(ids)));
  const bytes = ids.reduce((n, id) => n + fs.statSync(target(id)).size, 0);
  console.log(ids.length + ' previews written (' + bytes + ' bytes); ' + missing.length + ' records without an original yet' + (missing.length ? ': ' + missing.join(' ') : '') + '.');
  return {ids, missing};
}

function check() {
  const {plan, recs, assetOf} = load(), problems = [], dir = path.join(root, DIR);
  const pub = fs.readdirSync(path.join(root, PUBLIC));
  if (pub.length !== 1 || pub[0] !== 'previews') problems.push(PUBLIC + ' must hold only previews/ (found ' + pub.join(', ') + ')');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
  const want = Object.keys(plan).sort();
  for (const f of files) if (!/^[a-z0-9-]+\.jpg$/.test(f) || !plan[f.slice(0, -4)]) problems.push('unexpected file ' + DIR + '/' + f);
  let total = 0;
  const counts = {asset: 0, scene: 0, derived: 0, video: 0, contribution: 0};
  for (const id of want) {
    const file = path.join(dir, id + '.jpg');
    if (!fs.existsSync(file)) { problems.push('no preview for ' + id); continue; }
    const bytes = fs.readFileSync(file), size = jpegSize(bytes), r = recs.get(id), p = plan[id];
    total += bytes.length;
    counts[p.how]++; if (r.kind === 'video') counts.video++; if (p.contribution) counts.contribution++;
    if (!size) { problems.push(id + ': not a JPEG'); continue; }
    if (bytes.length > MAX_FILE_BYTES) problems.push(id + ': ' + bytes.length + ' bytes, more than ' + MAX_FILE_BYTES);
    if (Math.max(size.width, size.height) > LONG_EDGE) problems.push(id + ': long edge ' + Math.max(size.width, size.height) + ' px');
    if ((size.width > size.height) !== (r.width > r.height)) problems.push(id + ': ' + size.width + ' x ' + size.height + ' is not in the orientation of ' + r.width + ' x ' + r.height);
    if (Math.abs(size.width / size.height - r.width / r.height) > 0.02 * (r.width / r.height)) problems.push(id + ': aspect ' + size.width + ' x ' + size.height + ' differs from ' + r.width + ' x ' + r.height);
    if (p.how === 'asset' && !bytes.equals(fs.readFileSync(path.join(root, assetOf(id))))) problems.push(id + ': differs from its asset file ' + assetOf(id));
    if (p.op === 'copy') {
      const from = p.from_item || want.find(k => plan[k].scene === p.scene && plan[k].how === 'scene');
      const other = p.from_item && plan[from].how === 'asset' ? path.join(root, assetOf(from)) : path.join(dir, from + '.jpg');
      if (fs.existsSync(other) && !bytes.equals(fs.readFileSync(other))) problems.push(id + ': an exact copy of ' + from + ' but its preview differs');
    }
  }
  if (total > MAX_TOTAL_BYTES) problems.push('previews total ' + total + ' bytes, more than ' + MAX_TOTAL_BYTES);
  const controller = fs.readFileSync(path.join(root, CONTROLLER), 'utf8'), m = controller.match(new RegExp(MARKER.source, 'mg')) || [];
  const listed = files.filter(f => /\.jpg$/.test(f)).map(f => f.slice(0, -4)).sort();
  if (m.length !== 1 || m[0] !== markerLine(listed)) problems.push(CONTROLLER + ': the PREVIEWS line does not list exactly the files in ' + DIR + ' (run node scripts/build-previews.cjs ORIGINALS_DIR)');
  return {problems, records: want.length, files: files.length, total, counts};
}
module.exports = {check, jpegSize, LONG_EDGE, MAX_TOTAL_BYTES};
if (require.main === module) {
  const arg = process.argv[2];
  if (arg === '--check') {
    const r = check();
    if (r.problems.length) { console.error(r.problems.slice(0, 40).join('\n') + (r.problems.length > 40 ? '\n… ' + (r.problems.length - 40) + ' more' : '')); process.exitCode = 1; }
    else console.log('Previews match the reference library: ' + r.records + ' records, ' + r.files + ' files, ' + r.total + ' bytes (' + JSON.stringify(r.counts) + ').');
  } else if (arg && fs.existsSync(arg)) build(path.resolve(arg));
  else { console.error('Usage: node scripts/build-previews.cjs ORIGINALS_DIR | --check'); process.exitCode = 2; }
}
