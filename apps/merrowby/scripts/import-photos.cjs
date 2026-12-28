'use strict';
// One-time import of the page photographs: the home page's photo and one photo for
// each "Related information" card. It re-encodes each CC0 photo smaller, removes
// camera and editing metadata, adds a comment naming the source, and writes
// gui/public/photos/sources.json. It needs macOS `sips`; the committed files are the
// result, so reviewers and the checks never run this script.
//
//   node scripts/import-photos.cjs RAW_FOLDER SELECTION_JSON
//
// RAW_FOLDER holds KEY.jpg for each entry of SELECTION_JSON (Commons thumbnails);
// SELECTION_JSON lists each photo's key, Commons title, page, author, licence and
// original size.
const {execFileSync} = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..');
const [raw, selectionFile] = process.argv.slice(2);
if (!raw || !selectionFile) { console.error('Usage: node scripts/import-photos.cjs RAW_FOLDER SELECTION_JSON'); process.exit(2); }
const selection = JSON.parse(fs.readFileSync(selectionFile, 'utf8'));
// The home photo fills the page width behind the title; a card photo is at most about 400 pixels wide.
// Each is saved at the highest JPEG quality that keeps it within its byte budget.
const WIDTH = {home:1600}, CARD_WIDTH = 720, BUDGET = {home:180 * 1024}, CARD_BUDGET = 100 * 1024;

const size = file => {
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file], {encoding:'utf8'});
  return [Number(/pixelWidth: (\d+)/.exec(out)[1]), Number(/pixelHeight: (\d+)/.exec(out)[1])];
};
// As in import-media.cjs: keep only the image data, dropping APP1 to APP15 (EXIF, XMP, ICC) and comments, then add one comment.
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
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'merrowby-photos-'));
const outDir = path.join(app, 'gui/public/photos');
fs.mkdirSync(outDir, {recursive:true});
const sources = selection.map(photo => {
  const input = path.join(raw, photo.key + '.jpg'), out = path.join(work, photo.key + '.jpg');
  const [w] = size(input), target = Math.min(w, WIDTH[photo.key] || CARD_WIDTH), resized = path.join(work, photo.key + '-full.jpg');
  execFileSync('sips', ['--resampleWidth', String(target), '-s', 'formatOptions', '100', input, '--out', resized], {stdio:'ignore'});
  for (const quality of [80, 70, 60, 50, 40, 30]) {
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), resized, '--out', out], {stdio:'ignore'});
    if (fs.statSync(out).size <= (BUDGET[photo.key] || CARD_BUDGET)) break;
  }
  const [width, height] = size(out), file = photo.key + '.jpg';
  const bytes = clean(fs.readFileSync(out), ascii(`CC0 photo "${photo.title}" by ${photo.author}, Wikimedia Commons.`));
  fs.writeFileSync(path.join(outDir, file), bytes);
  return {file, used_on:photo.key === 'home' ? 'home page' : 'related information card', title:photo.title, page:photo.page, author:photo.author,
    licence:photo.licence, original:{width:photo.original.width, height:photo.original.height}, width, height, bytes:bytes.length,
    sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
});
fs.writeFileSync(path.join(outDir, 'sources.json'), JSON.stringify({note:'Each photo is a CC0 photo from Wikimedia Commons, downloaded on 2026-12-28 with the author\'s approval and re-encoded smaller. The photos illustrate pages of a fictional agency; no record in Merrowby describes them.', accessed_on:'2026-12-28', photos:sources}, null, 1) + '\n');
fs.rmSync(work, {recursive:true, force:true});
console.log(sources.length + ' photos written; total bytes ' + sources.reduce((a, s) => a + s.bytes, 0));
