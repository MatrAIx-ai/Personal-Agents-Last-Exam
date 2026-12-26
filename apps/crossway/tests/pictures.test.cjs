'use strict';
// Every picture the pages can show is a file under gui/public/ and is listed in
// gui/PICTURES.md with its subject, author, source, licence and check date.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const appDir = path.resolve(__dirname, '..');
const publicDir = path.join(appDir, 'gui/public');
const ALLOWED = /^(CC0|Public domain|CC BY \d\.\d|CC BY-SA \d\.\d|MIT)$/i;
const PHOTO = /\.(jpe?g|webp)$/i;

function rows() {
  const out = new Map();
  for (const line of fs.readFileSync(path.join(appDir, 'gui/PICTURES.md'), 'utf8').split('\n')) {
    const m = /^\| `([^`]+)` \|(.*)\|\s*$/.exec(line);
    if (!m) continue;
    const [subject, shown, author, source, license, licenseUrl, checked] = m[2].split('|').map(x => x.trim());
    assert.ok(!out.has(m[1]), `${m[1]} is listed twice`);
    out.set(m[1], {subject, shown, author, source, license, licenseUrl, checked});
  }
  return out;
}
const shipped = () => fs.readdirSync(publicDir, {recursive: true}).filter(f => fs.statSync(path.join(publicDir, f)).isFile()).map(f => f.split(path.sep).join('/')).sort();

test('every file under gui/public is listed in gui/PICTURES.md, and every listed file exists', () => {
  const listed = rows(), files = shipped();
  assert.deepEqual(files.filter(f => !listed.has(f)), [], 'files missing from PICTURES.md');
  assert.deepEqual([...listed.keys()].filter(f => !files.includes(f)), [], 'listed files that do not exist');
});

test('every row has all its fields and an allowed licence', () => {
  for (const [file, r] of rows()) {
    for (const [k, v] of Object.entries(r)) assert.ok(v, `${file}: ${k} is empty`);
    assert.match(r.license, ALLOWED, `${file}: licence ${r.license}`);
    assert.ok(!/\bN[CD]\b/.test(r.license), `${file}: NC or ND licence`);
    assert.match(r.licenseUrl, /^https?:\/\//, `${file}: licence URL`);
    assert.match(r.checked, /^\d{4}-\d{2}-\d{2}$/, `${file}: check date`);
  }
});

test('content pictures are photographs from Wikimedia Commons under 200 KB; only icons and the logo are drawn', () => {
  const listed = rows();
  for (const file of shipped()) {
    const r = listed.get(file), size = fs.statSync(path.join(publicDir, file)).size;
    if (PHOTO.test(file)) {
      assert.ok(size < 200 * 1024, `${file} is ${size} bytes`);
      assert.match(r.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, `${file}: source page`);
      assert.notEqual(r.license, 'MIT', `${file}: a photograph needs its own licence`);
      const head = fs.readFileSync(path.join(publicDir, file)).subarray(0, 12);
      assert.ok(head[0] === 0xff && head[1] === 0xd8 || head.subarray(8, 12).toString() === 'WEBP', `${file} is not JPEG or WebP`);
    } else {
      assert.match(file, /^(favicon\.svg|img\/brand-mark\.svg|icons\/[\w-]+\.svg)$/, `${file}: a drawn file that is not an icon or the logo`);
      assert.equal(r.license, 'MIT');
    }
  }
});

test('the controller and stylesheet name only listed pictures, and each vehicle body style has its photographs', () => {
  const listed = rows();
  const code = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8') + fs.readFileSync(path.join(appDir, 'gui/crossway.css'), 'utf8') +
    fs.readFileSync(path.join(appDir, 'gui/index.html'), 'utf8');
  for (const m of code.matchAll(/['"(]\/((?:img|icons|vehicles)\/[\w.-]+|favicon\.svg)/g)) assert.ok(listed.has(m[1]), `${m[1]} is used but not listed`);
  const counts = JSON.parse(/const PHOTOS = (\{[^}]+\})/.exec(code)[1].replace(/(\w+):/g, '"$1":'));
  for (const [style, n] of Object.entries(counts)) {
    for (let i = 1; i <= n; i++) assert.ok(listed.has(`vehicles/${style}-${i}.jpg`), `vehicles/${style}-${i}.jpg`);
    assert.ok(!listed.has(`vehicles/${style}-${n + 1}.jpg`), `${style} has more photographs than PHOTOS says`);
  }
});
