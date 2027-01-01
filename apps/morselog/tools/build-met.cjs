#!/usr/bin/env node
'use strict';
// Build data/met.json (the activities and MET values of the 2024 Adult Compendium of Physical Activities) from the saved
// pages of https://pacompendium.com/: the index of the 22 major headings and one page per heading.
//
// Build time only. Node built-ins only and deterministic; nothing is fetched. Every row of every table is taken, and a
// row this script cannot read stops the build. Codes, MET values and descriptions are kept as published: only HTML
// entities are decoded and runs of white space (which a browser draws as one space) become one space.
//
//   node tools/build-met.cjs [--raw <raw>]          build data/met.json
//   node tools/build-met.cjs --check [--raw <raw>]  rebuild in memory and require the committed bytes; without the saved
//                                                   pages, check only the committed file's own counts and rules
// <raw> is the folder holding compendium/ (the contributor's download folder, outside the repository; default ../../../raw).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_DIR = path.join(__dirname, '..');
const OUT_FILE = path.join(APP_DIR, 'data', 'met.json');
const DEFAULT_RAW = path.resolve(APP_DIR, '..', '..', '..', 'raw');
const SITE = 'https://pacompendium.com/';
const HEADINGS = 22;

const die = message => { throw new Error(message); };
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const ENTITIES = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“'};
function text(html) {
  return html.replace(/<[^>]+>/g, '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    return ENTITIES[e] ?? die('Unknown HTML entity ' + all);
  }).replace(/\s+/g, ' ').trim();
}
const content = html => html.slice(html.indexOf('class="entry-content"'));

// The index page links the 22 headings as "Bicycling (01)".
function headings(html) {
  const out = [];
  for (const [, href, label] of content(html).matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const m = /^(.+?) ?\((\d\d)\)$/.exec(text(label));
    if (m) out.push({code: m[2], name: m[1], url: href.replace(/^http:/, 'https:').replace(/\/?$/, '/')});
  }
  out.sort((a, b) => a.code.localeCompare(b.code));
  if (out.length !== HEADINGS || out.some((c, i) => Number(c.code) !== i + 1)) die('The index page does not list headings 01 to ' + HEADINGS + '.');
  return out;
}

// One table row: code, MET value, description. The header row is the only other row a page may have.
function rows(html, file) {
  const out = [];
  for (const [, tr] of content(html).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(m => text(m[1]));
    if (/^Specific Activity Code$/.test(cells[0])) continue;
    if (cells.length !== 3 || !/^\d{5}$/.test(cells[0]) || !/^\d+(\.\d+)?$/.test(cells[1]) || !cells[2]) die(file + ' has a row that cannot be read: ' + JSON.stringify(cells));
    out.push({code: cells[0], met: Number(cells[1]), name: cells[2]});
  }
  return out;
}

function build(raw) {
  const dir = path.join(raw, 'compendium');
  const files = fs.readdirSync(dir).filter(f => /^act-.*\.html$/.test(f)).sort();
  // Each saved page names its own address, which ties it to its heading.
  const pages = new Map(files.map(file => {
    const bytes = fs.readFileSync(path.join(dir, file)), html = bytes.toString('utf8');
    const m = /<link rel="canonical" href="([^"]+)"/.exec(html);
    return [m ? m[1] : die(file + ' has no canonical address.'), {file, html, sha256: sha256(bytes)}];
  }));
  const index = fs.readFileSync(path.join(dir, 'adult-compendium.html'));
  const categories = [], activities = [];
  for (const h of headings(index.toString('utf8'))) {
    const page = pages.get(h.url) || die('No saved page for ' + h.url);
    const id = new URL(h.url).pathname.replace(/\//g, ''), list = rows(page.html, page.file);
    for (const a of list) {
      if (!a.code.startsWith(h.code)) die('Code ' + a.code + ' is on the page of heading ' + h.code + '.');
      activities.push({...a, category: id});
    }
    categories.push({id, code: h.code, name: h.name, activities: list.length, url: h.url, file: page.file, sha256: page.sha256});
  }
  if (pages.size !== categories.length) die('A saved page belongs to no heading.');
  activities.sort((a, b) => a.code.localeCompare(b.code));
  return {
    schema: 'morselog.met.v1',
    source: '2024 Adult Compendium of Physical Activities',
    url: SITE,
    notice: 'NOTICE-compendium.md',
    retrieved: '2026-12-23',
    index: {url: SITE + 'adult-compendium/', file: 'adult-compendium.html', sha256: sha256(index)},
    categories, activities
  };
}
// One record per line, so a change shows as one line in a diff.
function serialize(met) {
  const lines = list => '[\n' + list.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]';
  return '{\n' + Object.entries(met).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + (Array.isArray(v) ? lines(v) : JSON.stringify(v))).join(',\n') + '\n}\n';
}
function checkFile(met) {
  const ids = new Set(met.categories.map(c => c.id)), codes = new Set(met.activities.map(a => a.code));
  if (met.categories.length !== HEADINGS || ids.size !== HEADINGS) die('met.json must have ' + HEADINGS + ' headings.');
  if (codes.size !== met.activities.length) die('An activity code is used twice.');
  for (const c of met.categories) if (met.activities.filter(a => a.category === c.id).length !== c.activities) die('Wrong activity count for ' + c.id + '.');
  for (const a of met.activities) if (!ids.has(a.category) || !(a.met > 0) || !a.name) die('Activity ' + a.code + ' is incomplete.');
}

function main(argv) {
  const at = argv.indexOf('--raw'), check = argv.includes('--check');
  const raw = at >= 0 ? path.resolve(argv[at + 1]) : DEFAULT_RAW;
  const saved = fs.existsSync(path.join(raw, 'compendium'));
  if (!saved && (!check || at >= 0)) die('No saved pages in ' + path.join(raw, 'compendium') + '.');
  if (saved) {
    const met = build(raw), out = serialize(met);
    checkFile(met);
    if (!check) fs.writeFileSync(OUT_FILE, out);
    else if (fs.readFileSync(OUT_FILE, 'utf8') !== out) die('data/met.json differs from the saved pages. Run node tools/build-met.cjs.');
    console.log((check ? 'Checked' : 'Wrote') + ' data/met.json: ' + met.activities.length + ' activities under ' + met.categories.length + ' headings' + (check ? ', identical to a rebuild.' : '.'));
  } else {
    const met = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
    checkFile(met);
    console.log('Checked data/met.json on its own (no saved pages here): ' + met.activities.length + ' activities under ' + met.categories.length + ' headings.');
  }
}
try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
