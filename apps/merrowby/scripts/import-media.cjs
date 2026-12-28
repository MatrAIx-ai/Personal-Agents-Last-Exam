'use strict';
// One-time import of the downloaded photos and map. It crops each CC0 portrait
// to a 400 by 400 head-and-shoulders photo, re-encodes the map, removes camera
// and editing metadata, adds a comment naming the source, and writes
// assets/portraits/sources.json. It needs macOS `sips`; the committed files are
// the result, so reviewers and the dataset check never run this script.
//
//   node scripts/import-media.cjs RAW_FOLDER SELECTION_JSON
//
// RAW_FOLDER holds 01.jpg to 25.jpg (Commons thumbnails, in selection order) and
// usgs-central-us.jpg; SELECTION_JSON lists each photo's Commons title, page,
// author, licence, original size and the gender of the applicant it serves.
const {execFileSync} = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..');
const [raw, selectionFile] = process.argv.slice(2);
if (!raw || !selectionFile) { console.error('Usage: node scripts/import-media.cjs RAW_FOLDER SELECTION_JSON'); process.exit(2); }
const selection = JSON.parse(fs.readFileSync(selectionFile, 'utf8'));

// Where the face sits differs by photo: [square side as a share of the shorter edge, left and top of the square as shares of the free room].
const CROP = {default:[0.9, 0.5, 0.15]};
// Chosen by eye after a first pass: these photos show more of the body, or less, than a passport photo does.
const OVERRIDES = {'01':[0.55, 0.5, 0.04], '02':[0.7, 0.45, 0.3], '13':[0.6, 0.5, 0.06], '16':[0.42, 0.5, 0.1], '17':[1, 0.5, 0], '18':[0.6, 0.52, 0.18]};

const size = file => {
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file], {encoding:'utf8'});
  return [Number(/pixelWidth: (\d+)/.exec(out)[1]), Number(/pixelHeight: (\d+)/.exec(out)[1])];
};
// Keep only the image data: drop APP1 to APP15 (EXIF, XMP, ICC) and comments, then add one comment.
function clean(bytes, comment) {
  const parts = [bytes.subarray(0, 2)];
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) throw Error('Unexpected JPEG structure');
    const marker = bytes[i + 1];
    if (marker === 0xda) {
      const note = Buffer.from(comment, 'latin1');
      parts.push(Buffer.from([0xff, 0xfe, (note.length + 2) >> 8, (note.length + 2) & 255]), note, bytes.subarray(i));
      break;
    }
    const length = bytes.readUInt16BE(i + 2);
    if (!((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe)) parts.push(bytes.subarray(i, i + 2 + length));
    i += 2 + length;
  }
  return Buffer.concat(parts);
}
const ascii = text => text.normalize('NFKD').replace(/[^\x20-\x7e]/g, '');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-media-'));
const outDir = path.join(app, 'assets/portraits');
fs.mkdirSync(outDir, {recursive:true});
const sources = [];
selection.forEach((photo, index) => {
  const n = String(index + 1).padStart(2, '0'), input = path.join(raw, n + '.jpg'), [w, h] = size(input);
  const [share, left, top] = OVERRIDES[n] || CROP.default;
  // Two crops of each photo: the second, slightly closer, is what an applicant sends when a photo is asked for again.
  for (const [suffix, closer] of [['', 1], ['b', 0.88]]) {
    const side = Math.round(Math.min(w, h) * share * closer);
    const x = Math.round((w - side) * left), y = Math.round((h - side) * Math.min(1, top + (1 - closer) * 0.4)), cropped = path.join(work, n + suffix + '.jpg');
    execFileSync('sips', ['--cropToHeightWidth', String(side), String(side), '--cropOffset', String(y), String(x), input, '--out', cropped], {stdio:'ignore'});
    execFileSync('sips', ['-z', '400', '400', '-s', 'formatOptions', '82', cropped, '--out', cropped], {stdio:'ignore'});
    const file = 'portrait-' + n + suffix + '.jpg';
    const bytes = clean(fs.readFileSync(cropped), ascii(`CC0 photo "${photo.title}" by ${photo.artist}, Wikimedia Commons. Used as the photo of a fictional Merrowby applicant.`));
    fs.writeFileSync(path.join(outDir, file), bytes);
    sources.push({file, person:'portrait-' + n, gender:photo.gender, title:photo.title, page:photo.page, author:photo.artist, licence:photo.lic,
      original:{width:photo.w, height:photo.h}, thumbnail_width:w, crop:{x, y, side}, width:400, height:400, bytes:bytes.length,
      sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
  }
});
fs.writeFileSync(path.join(outDir, 'sources.json'), JSON.stringify({note:'Each portrait is a CC0 photo from Wikimedia Commons, downloaded on 2026-12-28 with the author\'s approval, cropped to 400 by 400 and used only as the photo of a fictional applicant. The people shown are real stock models; no record in Merrowby describes them.', accessed_on:'2026-12-28', portraits:sources}, null, 1) + '\n');
// The map: re-encoded smaller, metadata removed.
const map = path.join(work, 'map.jpg'), publicDir = path.join(app, 'gui/public');
fs.mkdirSync(publicDir, {recursive:true});
execFileSync('sips', ['-s', 'formatOptions', '55', path.join(raw, 'usgs-central-us.jpg'), '--out', map], {stdio:'ignore'});
fs.writeFileSync(path.join(publicDir, 'usgs-central-us.jpg'), clean(fs.readFileSync(map), 'Map: USGS The National Map, USGSTopo basemap, U.S. public domain. Exported on 2026-12-28.'));
fs.rmSync(work, {recursive:true, force:true});
console.log(sources.length + ' portraits and the map written; total portrait bytes ' + sources.reduce((a, s) => a + s.bytes, 0));
