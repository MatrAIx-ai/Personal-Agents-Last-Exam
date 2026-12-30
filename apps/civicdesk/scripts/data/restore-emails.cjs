#!/usr/bin/env node
'use strict';
// Restores the e-mail addresses that the collection of 2026-12-08 stored as "[email protected]": the Federal Register's HTML
// pages hide addresses behind a script, and the hidden placeholder was kept in 33 document texts of scripts/data/fr-anchor.json.
// For each such text this script reads the document's full text in XML from the Federal Register (public domain, no
// script in the XML), finds each placeholder by the words before it, and puts the address back. It edits the anchor in place
// and records the source in sources.federal_register. Run, then regenerate the fixtures:
//   node apps/civicdesk/scripts/data/restore-emails.cjs
//   node apps/civicdesk/scripts/generate-fixture.cjs dana && ... marcus && ... priya
const fs = require('node:fs'), path = require('node:path');
const file = path.join(__dirname, 'fr-anchor.json');
const anchor = JSON.parse(fs.readFileSync(file, 'utf8'));
const PLACEHOLDER = /\[email protected\]|\[email protected\]|\[email&#160;protected\]/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Bullets and similar marks are dropped on both sides: the XML writes "• Email:" where the stored text has "Email:".
const norm = (s) => s.replace(/[\u2022\u00b7\u25aa\u25cf\u2023]/g, ' ').replace(/\s+/g, ' ');
const strip = (xml) => norm(xml.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#160;|&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n))));
async function fullText(doc) {
  const m = /\/documents\/(\d{4})\/(\d{2})\/(\d{2})\/([^/]+)\//.exec(doc.html_url); if (!m) throw new Error('no date in ' + doc.html_url);
  const url = `https://www.federalregister.gov/documents/full_text/xml/${m[1]}/${m[2]}/${m[3]}/${m[4]}.xml`;
  const r = await fetch(url, {headers:{'User-Agent':'pale-env-collection/1.0 (restoring hidden addresses)'}});
  if (!r.ok) throw new Error(url + ' -> HTTP ' + r.status);
  return {url, text:strip(await r.text())};
}
function restore(text, full, log) {
  let out = '', last = 0, m;
  const re = new RegExp(PLACEHOLDER.source, 'g');
  while ((m = re.exec(text))) {
    const before = norm(text.slice(Math.max(0, m.index - 60), m.index)).trim();
    // The words before the placeholder, shortest useful tail first, looked up in the full text.
    let address = null;
    for (const n of [40, 30, 20, 12, 8]) {
      const tail = before.slice(-n).trim(); if (tail.length < 6) continue;
      let at = -1; while ((at = full.indexOf(tail, at + 1)) >= 0) {const after = full.slice(at + tail.length, at + tail.length + 120); const e = EMAIL.exec(after); if (e && e.index <= 3) {address = e[0]; break;}}
      if (address) break;
    }
    log.push({before:before.slice(-40), address});
    out += text.slice(last, m.index) + (address || m[0]); last = m.index + m[0].length;
  }
  return out + text.slice(last);
}
(async () => {
  const docs = [];
  for (const [name, profile] of Object.entries(anchor.profiles)) for (const d of profile.dockets) {
    for (const x of d.documents) docs.push({name, docket:d.docket_id, doc:x});
    for (const c of d.corrections || []) if (c.document) docs.push({name, docket:d.docket_id, doc:c.document});
    for (const e of d.extensions || []) if (e.document) docs.push({name, docket:d.docket_id, doc:e.document});
  }
  const affected = docs.filter((x) => PLACEHOLDER.test(x.doc.text) && (PLACEHOLDER.lastIndex = 0, true));
  console.log(affected.length + ' texts carry the placeholder');
  const report = [];
  let unresolved = 0;
  for (const x of affected) {
    const {url, text:full} = await fullText(x.doc); await sleep(1500);
    const log = []; x.doc.text = restore(x.doc.text, full, log);
    for (const l of log) {if (!l.address) unresolved++; report.push({profile:x.name, docket:x.docket, document:x.doc.document_id || x.doc.fr_document_number, source:url, ...l});}
    console.log((log.every((l) => l.address) ? 'ok   ' : 'MISS ') + x.doc.document_id + '  ' + log.map((l) => l.address || '?').join(', '));
  }
  anchor.sources.federal_register.addresses_restored = {at:new Date().toISOString(), from:'https://www.federalregister.gov/documents/full_text/xml/<date>/<document number>.xml', texts:affected.length, placeholders:report.length, unresolved, why:'the HTML pages hide e-mail addresses behind a script; the hidden placeholder "[email protected]" had been stored in these texts on 2026-12-08'};
  fs.writeFileSync(file, JSON.stringify(anchor, null, 1) + '\n');
  fs.writeFileSync(path.join(__dirname, 'restored-addresses.json'), JSON.stringify(report, null, 1) + '\n');
  console.log(`${report.length} placeholders, ${unresolved} unresolved; anchor rewritten; report in scripts/data/restored-addresses.json`);
  if (unresolved) process.exitCode = 1;
})().catch((e) => {console.error(e); process.exitCode = 1;});
