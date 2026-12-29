#!/usr/bin/env node
'use strict';
// The pictures of the reference library, all made from the real photographs listed in
// contribution/image-sources.json, as contribution/image-uses.json says (which photograph each record
// shows and how its picture is derived):
// - the 64 image files in assets/ (the files fernshelf.items.read returns; long edge 360 px, at most
//   24 KB each and 1,048,576 bytes in all, the runtime profile's limit);
// - one preview per record in gui/public/previews/<record id>.jpg (long edge 560 px), which
//   contribution/gui.json declares as the page's static root (`pale.web` root gui/public). The Host
//   serves them as same-origin page assets; they are never returned over MCP and are not in the asset
//   catalogue. A record with an image file has that file as its preview, byte for byte; an exact copy
//   (`copy`) has its original's preview, byte for byte;
// - one viewer picture per record in gui/public/viewer/<record id>.jpg, what the full-screen viewer shows:
//   the same crop and derivation as the preview, long edge 1280 px or the photograph's own size if that
//   is smaller (never enlarged), progressive JPEG at quality 60 (lower, not below 50, for those that would pass 260,000 bytes). Page assets as the previews, outside
//   the runtime's asset limit; an exact copy has its original's viewer picture, byte for byte.
//
//   node scripts/build-previews.cjs ORIGINALS_DIR [--viewer DIR[:DIR]] [--skip-controller]   build: reads <sha1>.jpg for
//        each photograph from ORIGINALS_DIR (the downloaded renditions, kept outside the repository;
//        their SHA-1 must be the one image-sources.json records; for a photograph whose source records a
//        larger viewer rendition, viewer_rendition_url / viewer_rendition_sha1, its viewer picture is made
//        from the <sha1>.jpg with that SHA-1 in the --viewer directories), encodes with dev/encode-previews.py
//        (python3 with Pillow), writes contribution/picture-hashes.json and the list of preview IDs
//        into gui/src/app.js (the PREVIEWS line; --skip-controller leaves that file alone). Run
//        scripts/build-reference-fixture.cjs afterwards to catalogue the asset files.
//   node scripts/build-previews.cjs --check        verify (Node built-ins only; run by npm test): every
//        record has exactly one preview and nothing else is published; each is a JPEG whose pixel size
//        has the record's orientation and aspect ratio; every picture's SHA-256 is the one
//        contribution/picture-hashes.json records; asset-backed previews are byte for byte their assets
//        and exact copies byte for byte their original's preview; every photograph used has a catalogue
//        row with source page, author and a licence from the allowed list; sizes are within budget;
//        the PREVIEWS line of gui/src/app.js lists exactly the previews.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const PUBLIC = 'gui/public', DIR = 'gui/public/previews', VDIR = 'gui/public/viewer', CONTROLLER = 'gui/src/app.js', HASHES = 'contribution/picture-hashes.json';
const LONG_EDGE = 560, TARGET_BYTES = 25000, MAX_FILE_BYTES = 48000, MAX_TOTAL_BYTES = 12000000;
const VIEW_EDGE = 1280, VIEW_QUALITY = 60, VIEW_TARGET = 260000, VIEW_MAX_FILE = 500000, VIEW_MAX_TOTAL = 110000000;
const ASSET_EDGE = 360, ASSET_TARGET = 15500, ASSET_MAX = 24 * 1024, ASSET_TOTAL = 1048576;
const ALLOWED = ['CC0', 'Public domain', 'CC BY 1.0', 'CC BY 2.0', 'CC BY 2.5', 'CC BY 3.0', 'CC BY 4.0'];
const MARKER = /^const PREVIEWS=new Set\(\[[^\n]*\]\); \/\/ filled in by scripts\/build-previews\.cjs$/m;
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');

function load() {
  const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
  const data = read('fixtures/reference.json'), uses = read('contribution/image-uses.json'), sources = read('contribution/image-sources.json');
  const recs = new Map();
  for (const i of data.items) if (i.state !== 'purged') recs.set(i.id, i);
  for (const a of data.albums) for (const c of a.contributions) recs.set(c.id, c);
  return {data, uses: uses.records, recs, photo: new Map(sources.photos.map(p => [p.id, p])), sources};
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

function build(originals, {controller = true, viewer = null} = {}) {
  const {uses, recs, photo} = load(), out = path.join(root, DIR);
  fs.mkdirSync(out, {recursive: true});
  fs.mkdirSync(path.join(root, 'assets'), {recursive: true});
  const vout = path.join(root, VDIR); fs.mkdirSync(vout, {recursive: true});
  const target = id => path.join(out, id + '.jpg'), vtarget = id => path.join(vout, id + '.jpg'), jobs = [], srcOf = new Map();
  for (const [id, u] of Object.entries(uses)) {
    const r = recs.get(id), ph = photo.get(u.photo);
    if (!r || !ph) throw Error(id + ': no record or no photograph ' + u.photo);
    const src = path.join(originals, ph.source.sha1 + '.jpg');
    if (!srcOf.has(src)) {
      if (!fs.existsSync(src)) throw Error(id + ': ' + src + ' is missing');
      if (crypto.createHash('sha1').update(fs.readFileSync(src)).digest('hex') !== ph.source.rendition_sha1) throw Error(src + ' is not the recorded rendition');
      srcOf.set(src, true);
    }
    if (u.op === 'copy') continue;
    // The viewer picture is made from the larger rendition (source.viewer_rendition_*) where one was collected.
    let vsrc = src;
    if (ph.source.viewer_rendition_sha1) {
      vsrc = (viewer || []).map(d => path.join(d, ph.source.sha1 + '.jpg')).find(f => fs.existsSync(f) && crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex') === ph.source.viewer_rendition_sha1);
      if (!vsrc) throw Error(id + ': the recorded viewer rendition of ' + ph.id + ' is in none of the --viewer directories');
    }
    jobs.push({src: vsrc, out: vtarget(id), width: r.width, height: r.height, op: u.op, long: VIEW_EDGE, quality: VIEW_QUALITY, target: VIEW_TARGET});
    if (u.asset) jobs.push({src, out: path.join(root, u.asset), width: r.width, height: r.height, op: u.op, long: ASSET_EDGE, target: ASSET_TARGET});
    else jobs.push({src, out: target(id), width: r.width, height: r.height, op: u.op, long: LONG_EDGE, target: TARGET_BYTES});
  }
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fernshelf-previews-')), 'jobs.json');
  fs.writeFileSync(file, JSON.stringify(jobs));
  const r = spawnSync('python3', [path.join(root, 'dev/encode-previews.py'), file], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']});
  fs.rmSync(path.dirname(file), {recursive: true, force: true});
  if (r.status !== 0) throw Error('dev/encode-previews.py failed');
  // A record with an image file shows that file; an exact copy shows its original's picture.
  for (const [id, u] of Object.entries(uses)) if (u.asset) fs.copyFileSync(path.join(root, u.asset), target(id));
  for (const [id, u] of Object.entries(uses)) if (u.op === 'copy') { fs.copyFileSync(target(u.same_as), target(id)); fs.copyFileSync(vtarget(u.same_as), vtarget(id)); }
  const ids = Object.keys(uses).sort(), assets = new Set(Object.values(uses).filter(u => u.asset).map(u => path.basename(u.asset)));
  // The directories hold exactly the pictures built now.
  for (const d of [out, vout]) for (const f of fs.readdirSync(d)) if (!uses[f.replace(/\.jpg$/, '')]) fs.rmSync(path.join(d, f));
  for (const f of fs.readdirSync(path.join(root, 'assets'))) if (!assets.has(f)) fs.rmSync(path.join(root, 'assets', f));
  const hashes = {assets: {}, previews: {}, viewer: {}};
  for (const a of [...assets].sort()) hashes.assets[a] = sha256(fs.readFileSync(path.join(root, 'assets', a)));
  for (const id of ids) { hashes.previews[id] = sha256(fs.readFileSync(target(id))); hashes.viewer[id] = sha256(fs.readFileSync(vtarget(id))); }
  fs.writeFileSync(path.join(root, HASHES), JSON.stringify({description: 'SHA-256 of every picture scripts/build-previews.cjs made from the photographs of contribution/image-sources.json (asset files by name, previews and viewer pictures by record ID).', ...hashes}, null, 1) + '\n');
  if (controller) {
    const text = fs.readFileSync(path.join(root, CONTROLLER), 'utf8');
    if (!MARKER.test(text)) throw Error(CONTROLLER + ' must contain the PREVIEWS line exactly once');
    fs.writeFileSync(path.join(root, CONTROLLER), text.replace(MARKER, markerLine(ids)));
  }
  const bytes = ids.reduce((n, id) => n + fs.statSync(target(id)).size, 0);
  const vbytes = ids.reduce((n, id) => n + fs.statSync(vtarget(id)).size, 0);
  console.log(ids.length + ' previews (' + bytes + ' bytes), ' + ids.length + ' viewer pictures (' + vbytes + ' bytes) and ' + assets.size + ' asset files written from ' + srcOf.size + ' photographs.');
}

function check() {
  const {uses, recs, photo, sources} = load(), problems = [], dir = path.join(root, DIR);
  const hashes = fs.existsSync(path.join(root, HASHES)) ? JSON.parse(fs.readFileSync(path.join(root, HASHES), 'utf8')) : {assets: {}, previews: {}, viewer: {}};
  const pub = fs.readdirSync(path.join(root, PUBLIC));
  if (pub.sort().join() !== 'previews,viewer') problems.push(PUBLIC + ' must hold only previews/ and viewer/ (found ' + pub.join(', ') + ')');
  const vfiles = fs.existsSync(path.join(root, VDIR)) ? fs.readdirSync(path.join(root, VDIR)).sort() : [];
  for (const f of vfiles) if (!/^[a-z0-9-]+\.jpg$/.test(f) || !recs.has(f.slice(0, -4))) problems.push('unexpected file ' + VDIR + '/' + f);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
  const want = [...recs.keys()].sort();
  for (const id of want) if (!uses[id]) problems.push(id + ': no photograph in contribution/image-uses.json');
  for (const id of Object.keys(uses)) if (!recs.has(id)) problems.push(id + ': in contribution/image-uses.json but not a record with a picture');
  for (const f of files) if (!/^[a-z0-9-]+\.jpg$/.test(f) || !recs.has(f.slice(0, -4))) problems.push('unexpected file ' + DIR + '/' + f);
  // Every photograph used: a catalogue row with its source, author and an allowed licence.
  if (JSON.stringify(sources.allowed_licences) !== JSON.stringify(ALLOWED)) problems.push('image-sources.json: allowed licences differ from ' + ALLOWED.join(', '));
  for (const u of Object.values(uses)) {
    const ph = photo.get(u.photo), s = ph && ph.source;
    if (!ph) { problems.push('photograph ' + u.photo + ' is not catalogued'); continue; }
    if (!ALLOWED.includes(s.licence) || !s.page_url || !s.file_url || !/^[0-9a-f]{40}$/.test(s.sha1 || '') || !/^[0-9a-f]{40}$/.test(s.rendition_sha1 || '')) problems.push(ph.id + ': incomplete source or licence ' + s.licence);
    if (/^CC BY/.test(s.licence) && (!s.author || !s.licence_url)) problems.push(ph.id + ': CC BY without author or licence URL');
    if ((s.viewer_rendition_url || s.viewer_rendition_sha1) && (!/^[0-9a-f]{40}$/.test(s.viewer_rendition_sha1 || '') || !/\/(1280|1920)px-/.test(s.viewer_rendition_url || ''))) problems.push(ph.id + ': incomplete viewer rendition');
  }
  let total = 0, assetTotal = 0, viewTotal = 0;
  const counts = {asset: 0, photo: 0, derived: 0, copy: 0, video: 0, contribution: 0};
  for (const id of want) {
    const file = path.join(dir, id + '.jpg'), r = recs.get(id), u = uses[id];
    if (!u) continue;
    if (!fs.existsSync(file)) { problems.push('no preview for ' + id); continue; }
    const bytes = fs.readFileSync(file), size = jpegSize(bytes);
    total += bytes.length;
    counts[u.asset ? 'asset' : u.op === 'copy' ? 'copy' : u.op === 'none' ? 'photo' : 'derived']++; if (r.kind === 'video') counts.video++; if (/^ct-/.test(id)) counts.contribution++;
    if (!size) { problems.push(id + ': not a JPEG'); continue; }
    if (hashes.previews[id] !== sha256(bytes)) problems.push(id + ': preview differs from ' + HASHES);
    if (bytes.length > MAX_FILE_BYTES) problems.push(id + ': ' + bytes.length + ' bytes, more than ' + MAX_FILE_BYTES);
    if (Math.max(size.width, size.height) > LONG_EDGE) problems.push(id + ': long edge ' + Math.max(size.width, size.height) + ' px');
    if ((size.width > size.height) !== (r.width > r.height)) problems.push(id + ': ' + size.width + ' x ' + size.height + ' is not in the orientation of ' + r.width + ' x ' + r.height);
    if (Math.abs(size.width / size.height - r.width / r.height) > 0.02 * (r.width / r.height)) problems.push(id + ': aspect ' + size.width + ' x ' + size.height + ' differs from ' + r.width + ' x ' + r.height);
    if (u.asset) {
      const a = path.join(root, u.asset), ab = fs.existsSync(a) ? fs.readFileSync(a) : null;
      if (!ab || !bytes.equals(ab)) problems.push(id + ': differs from its asset file ' + u.asset);
      if (ab) { assetTotal += ab.length; if (ab.length > ASSET_MAX) problems.push(u.asset + ': more than ' + ASSET_MAX + ' bytes'); if (hashes.assets[path.basename(u.asset)] !== sha256(ab)) problems.push(u.asset + ' differs from ' + HASHES); }
    }
    // The viewer picture: same orientation and aspect, larger than the preview unless the photograph is
    // itself no larger, at most VIEW_EDGE, within the size budget, recorded hash.
    const vfile = path.join(root, VDIR, id + '.jpg'), vb = fs.existsSync(vfile) ? fs.readFileSync(vfile) : null, vs = vb && jpegSize(vb);
    if (!vs) problems.push(id + ': no viewer picture in ' + VDIR);
    else {
      viewTotal += vb.length;
      const vl = Math.max(vs.width, vs.height);
      if (hashes.viewer[id] !== sha256(vb)) problems.push(id + ': viewer picture differs from ' + HASHES);
      if (vl > VIEW_EDGE) problems.push(id + ': viewer picture long edge ' + vl + ' px');
      if (vl < Math.max(size.width, size.height)) problems.push(id + ': viewer picture smaller than its preview');
      if (vb.length > VIEW_MAX_FILE) problems.push(id + ': viewer picture ' + vb.length + ' bytes, more than ' + VIEW_MAX_FILE);
      if ((vs.width > vs.height) !== (r.width > r.height) || Math.abs(vs.width / vs.height - r.width / r.height) > 0.02 * (r.width / r.height)) problems.push(id + ': viewer picture ' + vs.width + ' x ' + vs.height + ' differs in aspect from ' + r.width + ' x ' + r.height);
      if (u.op === 'copy') { const o = path.join(root, VDIR, u.same_as + '.jpg'); if (!fs.existsSync(o) || !vb.equals(fs.readFileSync(o))) problems.push(id + ': an exact copy of ' + u.same_as + ' but its viewer picture differs'); }
    }
    if (u.op === 'copy') {
      const other = path.join(dir, u.same_as + '.jpg');
      if (uses[u.same_as]?.photo !== u.photo || !fs.existsSync(other) || !bytes.equals(fs.readFileSync(other))) problems.push(id + ': an exact copy of ' + u.same_as + ' but its preview differs');
    }
  }
  if (total > MAX_TOTAL_BYTES) problems.push('previews total ' + total + ' bytes, more than ' + MAX_TOTAL_BYTES);
  if (viewTotal > VIEW_MAX_TOTAL) problems.push('viewer pictures total ' + viewTotal + ' bytes, more than ' + VIEW_MAX_TOTAL);
  if (vfiles.length !== want.length) problems.push(VDIR + ' holds ' + vfiles.length + ' pictures for ' + want.length + ' records');
  if (assetTotal > ASSET_TOTAL) problems.push('asset files total ' + assetTotal + ' bytes, more than ' + ASSET_TOTAL);
  const controller = fs.readFileSync(path.join(root, CONTROLLER), 'utf8'), m = controller.match(new RegExp(MARKER.source, 'mg')) || [];
  const listed = files.filter(f => /\.jpg$/.test(f)).map(f => f.slice(0, -4)).sort();
  if (m.length !== 1 || m[0] !== markerLine(listed)) problems.push(CONTROLLER + ': the PREVIEWS line does not list exactly the files in ' + DIR + ' (run node scripts/build-previews.cjs ORIGINALS_DIR)');
  return {problems, records: want.length, files: files.length, total, viewer_bytes: viewTotal, asset_bytes: assetTotal, photographs: new Set(Object.values(uses).map(u => u.photo)).size, counts};
}
module.exports = {check, jpegSize, LONG_EDGE, MAX_TOTAL_BYTES, VIEW_EDGE, VIEW_MAX_TOTAL};
if (require.main === module) {
  const arg = process.argv[2];
  if (arg === '--check') {
    const r = check();
    if (r.problems.length) { console.error(r.problems.slice(0, 40).join('\n') + (r.problems.length > 40 ? '\n… ' + (r.problems.length - 40) + ' more' : '')); process.exitCode = 1; }
    else console.log('Pictures match the reference library: ' + r.records + ' records, ' + r.files + ' previews (' + r.total + ' bytes), ' + r.records + ' viewer pictures (' + r.viewer_bytes + ' bytes), asset files ' + r.asset_bytes + ' bytes, from ' + r.photographs + ' photographs (' + JSON.stringify(r.counts) + ').');
  } else if (arg && fs.existsSync(arg)) { const v = process.argv.indexOf('--viewer'); build(path.resolve(arg), {controller: !process.argv.includes('--skip-controller'), viewer: v > 0 ? process.argv[v + 1].split(':').map(d => path.resolve(d)) : null}); }
  else { console.error('Usage: node scripts/build-previews.cjs ORIGINALS_DIR [--viewer DIR[:DIR...]] [--skip-controller] | --check'); process.exitCode = 2; }
}
