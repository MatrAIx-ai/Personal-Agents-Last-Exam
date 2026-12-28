#!/usr/bin/env node
'use strict';
// Writes the members' profile pictures the web pages show, gui/public/avatars/, from a folder of chosen pictures.
//   node scripts/build-avatars.cjs --from DIR         DIR holds picked.json and picked/<member_id>.jpg
//   node scripts/build-avatars.cjs --check            the committed files agree with each other and with the fixtures
//
// The pictures are real photographs under an open licence (CC0, public domain, CC BY, CC BY-SA) found through
// Openverse (on Flickr, Wikimedia Commons and rawpixel), chosen by eye for each member, cropped to a square, scaled to 192 pixels and stripped of metadata. None
// shows a person: as many people on a marketplace do, each member has a pet, a plant or a thing they like as their
// picture. The members are invented, so no picture is of them. Members without a picture get the page's default
// one, as on the original platform. The folder they were chosen in, with the downloaded originals and the contact
// sheets, stays on the author's machine, as docs/gui-standard.md section 2 allows; what is delivered is the finished
// files and this index, which keeps for each picture the source page, the author, the licence, both SHA-256 values and
// what was changed.
//
// A picture belongs to a member of fixtures/history.json (or to its account holder) by member ID and name; the page
// matches a member to a picture the same way (README, "Web pages").
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const app = path.resolve(__dirname, '..');
const target = path.join(app, 'gui', 'public', 'avatars');
const previews = path.join(app, 'gui', 'public', 'previews', 'index.json');
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const history = require('../fixtures/history.json'), small = require('../fixtures/minimal.json');
const SIZE = 192;
// CC0, public domain, CC BY and CC BY-SA, any version, also a version ported to one country; nothing with NC or ND.
const ALLOWED = /^(CC0( 1\.0)?|Public domain|PDM( 1\.0)?|CC BY(-SA)? [1-4]\.[05]( [a-z]{2})?)$/i;

function jpegSize(bytes) {
  for (let i = 2; i < bytes.length;) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1], length = bytes.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) };
    i += 2 + length;
  }
  return null;
}
// Everyone a page can show: the account holder and the members, in both fixtures.
function people() {
  const all = new Map();
  for (const data of [history, small]) for (const p of [data.account, ...data.members]) {
    if (all.has(p.member_id) && all.get(p.member_id) !== p.name) throw new Error(p.member_id + ' has two names in the fixtures');
    all.set(p.member_id, p.name);
  }
  return all;
}

function build(from) {
  const picked = JSON.parse(fs.readFileSync(path.join(from, 'picked.json'), 'utf8'));
  const known = people(), problems = [], avatars = [], credits = [];
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  for (const p of picked) {
    if (known.get(p.member_id) !== p.name) { problems.push(p.member_id + ' is not "' + p.name + '" in the fixtures'); continue; }
    if (!ALLOWED.test(String(p.license).trim())) { problems.push(p.member_id + ': licence "' + p.license + '" is not one this package ships'); continue; }
    const bytes = fs.readFileSync(path.join(from, 'picked', p.member_id + '.jpg'));
    if (sha(bytes) !== p.kept_sha256) problems.push(p.member_id + ': the file differs from the SHA-256 recorded when it was chosen');
    const size = jpegSize(bytes), name = p.member_id + '.jpg';
    avatars.push({ member_id: p.member_id, name: p.name, file: 'avatars/' + name, width: size.width, height: size.height });
    fs.writeFileSync(path.join(target, name), bytes);
    credits.push({
      file: 'avatars/' + name, member_id: p.member_id, subject: 'Profile picture of ' + p.name, shows: p.shows,
      attribution: p.attribution, author: p.author, license: p.license, license_url: p.license_url, source: p.source, source_page: p.source_page, image_url: p.image_url,
      retrieved_at: p.retrieved_at, original: { width: p.original_width, height: p.original_height, sha256: p.original_sha256 }, kept: { width: size.width, height: size.height, bytes: bytes.length, sha256: sha(bytes) },
      changes: p.changes
    });
  }
  const index = {
    schema: 'porchswap.avatars.v1',
    note: 'Members\' profile pictures of the web pages. Page files, not App data: no tool reads them. None shows a person. A member without a picture here gets the page\'s default picture (a head and shoulders in a grey circle). Licences and sources are in credits.',
    avatars, credits
  };
  fs.writeFileSync(path.join(target, 'index.json'), JSON.stringify(index, null, 1) + '\n');
  fs.writeFileSync(path.join(target, 'NOTICE'), notice(credits, known.size));
  return { index, problems };
}

// The note that travels with the pictures: whose they are, under what terms, and when they were fetched.
const SOURCE_NAME = { flickr: 'Flickr', wikimedia_commons: 'Wikimedia Commons', rawpixel: 'rawpixel' };
function notice(credits, everyone) {
  const where = [...new Set(credits.map(c => SOURCE_NAME[c.source] || c.source))].sort();
  const sites = where.length > 1 ? where.slice(0, -1).join(', ') + ' and ' + where[where.length - 1] : where[0];
  const days = [...new Set(credits.map(c => String(c.retrieved_at).slice(0, 10)))].sort().map(d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }));
  const when = days.length > 1 ? 'between ' + days[0] + ' and ' + days[days.length - 1] : 'on ' + days[0];
  return ['The photographs in this directory are the profile pictures of ' + credits.length + ' of the ' + everyone,
    'people the pages show. Each is used under the terms named for it in index.json',
    '("credits"): public domain, CC0, CC BY or CC BY-SA. Each was cropped to a square,',
    'scaled to ' + SIZE + ' pixels and saved as JPEG without its metadata. They are not',
    'covered by this package\'s MIT licence. A photo under CC BY-SA stays under that',
    'licence, and so does any copy or change of it.',
    '',
    'They were found through Openverse, on ' + sites + ', and chosen by eye.',
    'None shows a person; the members are invented, and none of the photographers',
    'is connected with Porchswap. The pages list the credits under Account, Photo',
    'credits.',
    '',
    'The pictures were fetched ' + when + ' (UTC).',
    'scripts/build-avatars.cjs --check compares these files with index.json and',
    'with the fixtures.', ''].join('\n');
}

function check() {
  const problems = [], known = people();
  const index = JSON.parse(fs.readFileSync(path.join(target, 'index.json'), 'utf8'));
  const files = new Set(fs.readdirSync(target).filter(f => f.endsWith('.jpg')));
  const listingPhotos = new Set(JSON.parse(fs.readFileSync(previews, 'utf8')).credits.map(c => c.kept.sha256));
  const seen = new Set();
  for (const a of index.avatars) {
    if (known.get(a.member_id) !== a.name) problems.push(a.file + ': ' + a.member_id + ' is not "' + a.name + '" in the fixtures');
    if (!index.credits.some(c => c.file === a.file && c.member_id === a.member_id)) problems.push(a.file + ' has no credit');
    if (a.width !== SIZE || a.height !== SIZE) problems.push(a.file + ' is not ' + SIZE + 'x' + SIZE);
  }
  for (const c of index.credits) {
    const name = c.file.replace(/^avatars\//, '');
    if (!files.has(name)) { problems.push(c.file + ' is credited but missing'); continue; }
    const bytes = fs.readFileSync(path.join(target, name));
    if (sha(bytes) !== c.kept.sha256) problems.push(c.file + ' differs from its SHA-256 in the index');
    const size = jpegSize(bytes);
    if (!size || size.width !== c.kept.width || size.height !== c.kept.height) problems.push(c.file + ' is not the size its credit gives');
    if (seen.has(c.kept.sha256) || listingPhotos.has(c.kept.sha256)) problems.push(c.file + ' is the same picture as another');
    seen.add(c.kept.sha256);
    if (!ALLOWED.test(String(c.license).trim())) problems.push(c.file + ': licence "' + c.license + '"');
    if (!c.attribution || !c.source_page || !c.shows) problems.push(c.file + ' has no attribution, source or description');
    if (/[\w.%+-]+@[\w-]+\.[a-z]{2,}/i.test(JSON.stringify(c))) problems.push(c.file + ': its credit holds an e-mail address');
  }
  for (const name of files) if (!index.avatars.some(a => a.file === 'avatars/' + name)) problems.push(name + ' is not in the index');
  const kept = fs.existsSync(path.join(target, 'NOTICE')) ? fs.readFileSync(path.join(target, 'NOTICE'), 'utf8') : null;
  if (kept !== notice(index.credits, known.size)) problems.push(kept === null ? 'NOTICE is missing' : 'NOTICE does not agree with the credits; build again');
  return { index, problems, everyone: known.size };
}

if (option('--from')) {
  const { index, problems } = build(path.resolve(option('--from')));
  const bytes = fs.readdirSync(target).reduce((n, f) => n + fs.statSync(path.join(target, f)).size, 0);
  console.log(index.avatars.length + ' profile pictures, ' + (bytes / 1024).toFixed(0) + ' KiB in gui/public/avatars');
  for (const p of problems) console.log('problem: ' + p);
  process.exitCode = problems.length ? 1 : 0;
} else if (process.argv.includes('--check')) {
  const { index, problems, everyone } = check();
  for (const p of problems) console.log('problem: ' + p);
  console.log(problems.length ? problems.length + ' problems' : 'gui/public/avatars agrees with its index and the fixtures: ' + index.avatars.length + ' profile pictures for ' + everyone + ' people; the others get the default picture');
  process.exitCode = problems.length ? 1 : 0;
} else {
  console.log('Usage: node scripts/build-avatars.cjs --from DIR | --check');
  process.exitCode = 2;
}
