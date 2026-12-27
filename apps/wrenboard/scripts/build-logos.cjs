#!/usr/bin/env node
'use strict';
// Which picture stands for which federal employer. The only logos Wrenboard ships are seals of the departments that
// published the federal announcements, as Wikimedia Commons serves them (192 px PNG renderings of its SVG files). Commons
// lists each as in the public domain as a work of the U.S. federal government; its notes on use as insignia are copied to
// the credits. A department without a file, and every invented employer, keeps the mark the page draws from the name.
// Reads data/sources/commons/imageinfo.json (the unchanged API response) and data/catalog/logos.json (department -> file);
// writes gui/public/logos/index.json and gui/public/credits.json. `--check` compares without writing and verifies the bytes.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), federal = require('./usajobs.cjs').load(root);
const info = JSON.parse(fs.readFileSync(path.join(root, 'data/sources/commons/imageinfo.json'), 'utf8')), catalog = JSON.parse(fs.readFileSync(path.join(root, 'data/catalog/logos.json'), 'utf8'));
const pages = new Map(Object.values(info.response.query.pages).filter(p => p.imageinfo).map(p => [p.title, p.imageinfo[0]]));
const plain = html => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#160;|&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const credits = [], byDepartment = new Map();
for (const row of catalog.logos) {
  const page = pages.get(row.commons_title); assert.ok(page, 'Not in the Commons response: ' + row.commons_title);
  const meta = page.extmetadata, body = fs.readFileSync(path.join(root, 'gui/public/logos', row.file));
  assert.equal(crypto.createHash('sha256').update(body).digest('hex'), row.sha256, 'Logo bytes changed: ' + row.file);
  assert.equal(meta.License?.value, 'pd', 'Only files Commons lists as public domain are shipped: ' + row.commons_title);
  assert.ok(info.thumbnails.some(t => t.file === row.file && t.bytes === body.length), 'Not the thumbnail that was retrieved: ' + row.file);
  const credit = {department: row.department, file: 'logos/' + row.file, commons_title: row.commons_title, page: page.descriptionurl, license: meta.LicenseShortName.value, usage_terms: plain(meta.UsageTerms?.value) || null,
    restrictions: (meta.Restrictions?.value || '').split('|').filter(Boolean), author: plain(meta.Artist?.value).slice(0, 200) || null, retrieved_at: info.retrieved_at, sha256: row.sha256};
  credits.push(credit); byDepartment.set(row.department, credit);
}
// An agency shows the seal of its department; the page names it as the department's seal.
const departments = new Map(federal.employers.filter(e => e.parent_employer_id === null).map(e => [e.employer_id, e.name])), index = {};
for (const e of federal.employers) { const name = departments.get(e.parent_employer_id ?? e.employer_id), c = byDepartment.get(name); if (c) index[e.employer_id] = {file: c.file, department: name}; }
const without = [...new Set([...departments.values()].filter(n => !byDepartment.has(n)))].sort();
const out = {'gui/public/logos/index.json': index, 'gui/public/credits.json': {note: 'Seals are shown only to identify the department that published an announcement. Wrenboard is not operated, sponsored or endorsed by any of them. Copyright status is as Wikimedia Commons lists it; "insignia" and "trademarked" are Commons\' notes that laws other than copyright may limit some uses.',
  logos: credits, departments_without_a_logo: without, employers_with_a_logo: Object.keys(index).length, employers_federal: federal.employers.length}};
const check = process.argv.includes('--check');
for (const [file, value] of Object.entries(out)) { const text = JSON.stringify(value, null, 1) + '\n', target = path.join(root, file);
  if (check) assert.equal(fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '', text, file + ' is not up to date; run node scripts/build-logos.cjs'); else fs.writeFileSync(target, text); }
const shipped = fs.readdirSync(path.join(root, 'gui/public/logos')).filter(f => f.endsWith('.png')).sort();
assert.deepEqual(shipped, catalog.logos.map(l => l.file).sort(), 'Every shipped picture is in data/catalog/logos.json');
console.log('Logos: ' + credits.length + ' department seals for ' + Object.keys(index).length + ' of ' + federal.employers.length + ' federal employers; none for: ' + (without.join(', ') || 'nobody') + '.');
