#!/usr/bin/env node
'use strict';
// Writes data/sources/archive/dates.json: for every Internet Archive item the catalog uses, the date the Archive
// published it (publicdate) and the date it was added, copied from the item's own metadata response
// (https://archive.org/metadata/<identifier>/metadata). Input: a folder holding those responses unchanged, one file
// per item named <identifier>.json, kept outside the repository. Run once, by hand:
//   node scripts/collect-dates.cjs <folder> <retrieved_at>
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const [dir, retrievedAt] = process.argv.slice(2);
if (!dir || !retrievedAt) throw Error('Usage: node scripts/collect-dates.cjs <folder of metadata responses> <retrieved_at>');
const root = path.resolve(__dirname, '..'), ids = Object.keys(require('../data/sources/archive/items.json').items).sort();
const utc = text => text ? text.replace(' ', 'T') + 'Z' : null;   // the Archive writes these two fields in UTC
const items = {};
for (const id of ids) {
  const raw = fs.readFileSync(path.join(dir, id + '.json')), m = JSON.parse(raw).result;
  if (!m || m.identifier !== id || !m.publicdate) throw Error('No publication date for ' + id);
  items[id] = {metadata_url: 'https://archive.org/metadata/' + id + '/metadata', publicdate: utc(m.publicdate), addeddate: utc(m.addeddate), licenseurl: m.licenseurl ?? null, response_sha256: crypto.createHash('sha256').update(raw).digest('hex')};
}
const out = {note: 'publicdate is the time the Internet Archive made the item public; addeddate is the time it was added. Both are copied from the item\'s metadata response. The responses themselves are not kept here; their SHA-256 is.',
  retrieved_at: retrievedAt, count: ids.length, items};
fs.writeFileSync(path.join(root, 'data/sources/archive/dates.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({items: ids.length, earliest: Object.values(items).map(x => x.publicdate).sort()[0], latest: Object.values(items).map(x => x.publicdate).sort().at(-1)}));
