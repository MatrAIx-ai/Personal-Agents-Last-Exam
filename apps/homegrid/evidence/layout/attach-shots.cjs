'use strict';
// layout_facts.py cannot take pictures of these MHTML files (Chromium's screenshot never returns for the
// Salesforce-built pages), so the reference pictures are the live captures taken at the moment each MHTML was
// saved. This writes their paths into reference.json for layout_compare.py's report.
const fs = require('node:fs'), path = require('node:path');
const file = path.join(__dirname, 'reference.json'), facts = JSON.parse(fs.readFileSync(file, 'utf8'));
const caps = JSON.parse(fs.readFileSync(path.join(__dirname, 'reference-captures.json'), 'utf8')).captures;
for (const c of caps) if (facts[c.name] && !facts[c.name].measurement_error) facts[c.name].shot = c.shot;
// Report page URLs as the live source, not the local MHTML path.
for (const c of caps) if (facts[c.name]) facts[c.name].url = c.url + ' (MHTML saved ' + c.captured_at + ')';
fs.writeFileSync(file, JSON.stringify(facts, null, 1));
console.log('attached', caps.length, 'pictures');
