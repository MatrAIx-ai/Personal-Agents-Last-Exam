'use strict';
// The records that need a picture, read from the package's own seeds, and the names of their files.
// avatars: an organization has a photograph (a/<id>.jpg); a person has initials drawn by the page, no file.
// banners: every account has a landscape-format photograph (b/<id>.jpg).
// links: every link card has a photograph (l/<name>.jpg); the picture only stands in for the story, it is not taken from the linked page.
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const SOURCES = ['fixtures/minimal.json', 'examples/task-data/seed.json', 'data/evaluation/seed.json'];
const accounts = new Map(), links = new Map(), images = new Map();
for (const file of SOURCES) {
  const seed = read(file);
  for (const a of seed.accounts) if (!accounts.has(a.id)) accounts.set(a.id, a);
  for (const p of seed.posts) {
    for (const l of p.links) if (!links.has(l.url)) links.set(l.url, l);
    for (const m of p.media) if (!images.has(m.asset_id)) images.set(m.asset_id, m.alt_text);
  }
}
function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }
// A link card's file: the site's first label and six characters of the address' hash.
const linkFile = url => url.replace(/^https:\/\//, '').split('/')[0].split('.')[0] + '-' + hash(url).toString(36).padStart(7, '0').slice(0, 6) + '.jpg';
const byId = (a, b) => a < b ? -1 : a > b ? 1 : 0;
module.exports = {accounts, links, images, hash, linkFile, byId, read, pkg, SOURCES};
