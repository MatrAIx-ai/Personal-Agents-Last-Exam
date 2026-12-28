#!/usr/bin/env node
'use strict';
// Writes the listing photos the web pages show, gui/public/previews/, from a folder of chosen photos.
//   node scripts/build-previews.cjs --from DIR         DIR holds picked.json and picked/<key>.jpg
//   node scripts/build-previews.cjs --check            the committed files agree with each other and with the fixtures
//
// The photos are real photographs: a GSA Auctions lot's own photo (public domain) for a listing taken from a lot a federal
// agency held, otherwise one under an open licence (CC0, public domain, CC BY, CC BY-SA) found on Wikimedia Commons, Flickr
// or through Openverse, chosen by eye for each listing, scaled to at most 800 pixels and stripped of metadata. The
// folder they were chosen in, with the downloaded originals and the contact sheets, stays on the author's machine, as
// docs/gui-standard.md section 2 allows; what is delivered is the finished files and this index. For each photo the
// index keeps the source page, the author, the licence, both SHA-256 values and what was changed.
//
// A photo belongs to one listing of fixtures/history.json and, when the small fixture has the same listing, to that
// one too. The page matches a listing to its photo by seller and title, or by listing ID and seller (README, "Web
// pages"). Category covers ("cat-<category>") belong to no listing.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const app = path.resolve(__dirname, '..');
const target = path.join(app, 'gui', 'public', 'previews');
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const history = require('../fixtures/history.json'), small = require('../fixtures/minimal.json');
const CATEGORIES = ['bikes', 'furniture', 'electronics', 'baby_kids', 'home_garden', 'tools', 'sports_outdoors', 'clothing', 'books_media', 'toys_games', 'appliances', 'musical_instruments', 'event_tickets'];
// The categories as the pages name them (gui/src/app.js, CATEGORY); a category picture is credited under that name.
const NAMES = { bikes: 'Bikes', furniture: 'Furniture', electronics: 'Electronics', baby_kids: 'Baby and kids', home_garden: 'Home and garden', tools: 'Tools', sports_outdoors: 'Sports and outdoors', clothing: 'Clothing', books_media: 'Books and media', toys_games: 'Toys and games', appliances: 'Appliances', musical_instruments: 'Musical instruments', event_tickets: 'Event tickets' };
// CC0, public domain, CC BY and CC BY-SA, any version, also a version ported to one country ("CC BY-SA 3.0 de");
// nothing with NC or ND.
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

function build(from) {
  const picked = JSON.parse(fs.readFileSync(path.join(from, 'picked.json'), 'utf8'));
  const problems = [], photos = [], covers = {}, credits = [];
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  for (const p of picked) {
    if (p.missing) { problems.push(p.key + ' has no photo: ' + (p.reason || 'no reason given')); continue; }
    if (!ALLOWED.test(String(p.license).trim())) { problems.push(p.key + ': licence "' + p.license + '" is not one this package ships'); continue; }
    const bytes = fs.readFileSync(path.join(from, 'picked', p.key + '.jpg'));
    if (sha(bytes) !== p.kept_sha256) problems.push(p.key + ': the file differs from the SHA-256 recorded when it was chosen');
    const size = jpegSize(bytes);
    const cover = /^cat-/.test(p.key) ? p.key.slice(4) : null;
    let name, entry;
    if (cover) {
      if (!CATEGORIES.includes(cover)) { problems.push(p.key + ': no such category'); continue; }
      name = 'cat-' + cover + '.jpg';
      covers[cover] = 'previews/' + name;
    } else {
      const l = history.listings.find(x => x.listing_id === p.listing_id);
      if (!l || l.title !== p.title) { problems.push(p.key + ': ' + p.listing_id + ' is not "' + p.title + '" in fixtures/history.json'); continue; }
      const twin = small.listings.find(x => x.title === l.title && x.seller_id === l.seller_id);
      name = l.listing_id + '.jpg';
      entry = { file: 'previews/' + name, seller_id: l.seller_id, title: l.title, listing_ids: [...new Set([l.listing_id, twin?.listing_id].filter(Boolean))], width: size.width, height: size.height };
      photos.push(entry);
    }
    fs.writeFileSync(path.join(target, name), bytes);
    credits.push({
      file: 'previews/' + name, subject: cover ? 'Category picture: ' + NAMES[cover] : p.title, shows: p.shows,
      attribution: p.attribution, author: p.author, license: p.license, license_url: p.license_url, source: p.source, source_page: p.source_page, image_url: p.image_url,
      retrieved_at: p.retrieved_at, original: { width: p.original_width, height: p.original_height, sha256: p.original_sha256 }, kept: { width: size.width, height: size.height, bytes: bytes.length, sha256: sha(bytes) },
      changes: p.changes
    });
  }
  const index = { schema: 'porchswap.previews.v1', note: 'Listing photos of the web pages. Page files, not App data: no tool reads them. Licences and sources are in credits.', photos, covers, credits };
  fs.writeFileSync(path.join(target, 'index.json'), JSON.stringify(index, null, 1) + '\n');
  fs.writeFileSync(path.join(target, 'NOTICE'), notice(credits));
  return { index, problems };
}

// The note that travels with the photos: whose they are, under what terms, and when they were fetched.
function notice(credits) {
  const days = [...new Set(credits.map(c => String(c.retrieved_at).slice(0, 10)))].sort().map(d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }));
  const when = days.length > 1 ? 'between ' + days[0] + ' and ' + days[days.length - 1] : 'on ' + days[0];
  const lots = credits.filter(c => c.source === 'gsa_auctions').length, others = credits.length - lots;
  return ['The photographs in this directory are used under the terms named for each one',
    'in index.json ("credits"): public domain, CC0, CC BY or CC BY-SA. Each was',
    'scaled to at most 800 pixels and saved as JPEG without its metadata; some were',
    'cropped, as index.json says. They are not covered by this package\'s MIT',
    'licence. A photo under CC BY-SA stays under that licence, and so does any copy',
    'or change of it.',
    '',
    lots + ' are the own photos of GSA Auctions lots that U.S. federal agencies held:',
    'works of the U.S. federal government, in the public domain. The other ' + others,
    'were found on Wikimedia Commons, on Flickr or through Openverse and chosen by',
    'eye for the item or the place a listing names. None of the photographers is',
    'connected with Porchswap. The pages list the credits under Account, Photo',
    'credits.',
    '',
    'The ' + credits.length + ' photos were fetched ' + when + ' (UTC), one per listing and',
    'one per category, with no person in them. scripts/build-previews.cjs --check',
    'compares these files with index.json and with the fixtures.', ''].join('\n');
}

function check() {
  const problems = [];
  const index = JSON.parse(fs.readFileSync(path.join(target, 'index.json'), 'utf8'));
  const files = new Set(fs.readdirSync(target).filter(f => f.endsWith('.jpg')));
  const seen = new Set();
  for (const c of index.credits) {
    const name = c.file.replace(/^previews\//, '');
    if (!files.has(name)) { problems.push(c.file + ' is credited but missing'); continue; }
    const bytes = fs.readFileSync(path.join(target, name));
    if (sha(bytes) !== c.kept.sha256) problems.push(c.file + ' differs from its SHA-256 in the index');
    if (seen.has(c.kept.sha256)) problems.push(c.file + ' is the same picture as another');
    seen.add(c.kept.sha256);
    if (!ALLOWED.test(String(c.license).trim())) problems.push(c.file + ': licence "' + c.license + '"');
    if (!c.attribution || !c.source_page) problems.push(c.file + ' has no attribution or source');
    if (/[\w.%+-]+@[\w-]+\.[a-z]{2,}/i.test(JSON.stringify(c))) problems.push(c.file + ': its credit holds an e-mail address');
  }
  for (const name of files) if (!index.credits.some(c => c.file === 'previews/' + name)) problems.push(name + ' has no credit');
  for (const l of history.listings) if (!index.photos.some(p => p.seller_id === l.seller_id && p.title === l.title && p.listing_ids.includes(l.listing_id))) problems.push(l.listing_id + ' "' + l.title + '" has no photo');
  for (const l of small.listings) if (!index.photos.some(p => p.seller_id === l.seller_id && p.title === l.title && p.listing_ids.includes(l.listing_id))) problems.push('small fixture ' + l.listing_id + ' "' + l.title + '" has no photo');
  for (const c of CATEGORIES) if (!index.covers[c]) problems.push('category ' + c + ' has no picture');
  for (const [c, file] of Object.entries(index.covers)) if (index.credits.find(x => x.file === file)?.subject !== 'Category picture: ' + NAMES[c]) problems.push(file + ' is not credited as the picture of ' + NAMES[c]);
  const kept = fs.existsSync(path.join(target, 'NOTICE')) ? fs.readFileSync(path.join(target, 'NOTICE'), 'utf8') : null;
  if (kept !== notice(index.credits)) problems.push(kept === null ? 'NOTICE is missing' : 'NOTICE does not agree with the credits; build again');
  return { index, problems };
}

if (option('--from')) {
  const { index, problems } = build(path.resolve(option('--from')));
  const bytes = fs.readdirSync(target).reduce((n, f) => n + fs.statSync(path.join(target, f)).size, 0);
  console.log(index.photos.length + ' listing photos, ' + Object.keys(index.covers).length + ' category pictures, ' + (bytes / 1048576).toFixed(1) + ' MiB in gui/public/previews');
  for (const p of problems) console.log('problem: ' + p);
  process.exitCode = problems.length ? 1 : 0;
} else if (process.argv.includes('--check')) {
  const { index, problems } = check();
  for (const p of problems) console.log('problem: ' + p);
  console.log(problems.length ? problems.length + ' problems' : 'gui/public/previews agrees with its index and the fixtures: ' + index.photos.length + ' listing photos, ' + Object.keys(index.covers).length + ' category pictures');
  process.exitCode = problems.length ? 1 : 0;
} else {
  console.log('Usage: node scripts/build-previews.cjs --from DIR | --check');
  process.exitCode = 2;
}
