#!/usr/bin/env node
'use strict';
// Draws the side-by-side example pictures the real-data check asks for (evidence/data/examples/<record id>.png): the
// federal file's values for one clinician, with every identifying value masked, beside the record as the seed stores it.
//   node apps/northlake-portal/scripts/real-data-examples.cjs --raw <folder> <provider_id> [...]
// Needs <folder>/chosen-map.json, which scripts/build-directory.cjs writes and which stays on the contributor's machine.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), {execFileSync} = require('node:child_process');
const i = process.argv.indexOf('--raw'), RAW = process.argv[i + 1], ids = process.argv.slice(2).filter((x, n) => n !== i - 2 && n !== i - 1);
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(fs.existsSync);
const map = JSON.parse(fs.readFileSync(path.join(RAW, 'chosen-map.json'), 'utf8')), seed = require('../fixtures/minimal.json'), out = path.resolve(__dirname, '../evidence/data/examples');
const esc = s => String(s).replace(/[&<>]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'}[c])), MASK = '<span class="mask">masked</span>';
fs.mkdirSync(out, {recursive:true});
for (const id of ids) {
  const r = map[id], p = seed.providers.find(x => x.provider_id === id); if (!r || !p) throw new Error('Unknown directory provider: ' + id);
  const left = [['NPI', MASK], ['Provider Last Name', MASK], ['Provider First Name', MASK], ['Cred', esc(r.cred)], ['Med_sch', MASK], ['Grd_yr', MASK + ' (' + (2026 - Number(r.grad) < 5 ? 'under 5' : 'over ' + Math.min(40, Math.floor((2026 - Number(r.grad)) / 5) * 5)) + ' years ago)'], ['pri_spec', esc(r.pri_spec)], ['Telehlth', r.tele ? 'Y' : ''],
    ['Facility Name', MASK], ['adr_ln_1', MASK], ['City/Town (most rows)', esc((Object.entries(r.towns).sort((a, b) => b[1] - a[1])[0] || ['outside the four towns'])[0])], ['Telephone Number', MASK], ['Affiliated with the hospital', r.hospital ? 'yes' : 'no']];
  const right = [['provider_id', p.provider_id, 0], ['name', p.name, 0], ['credentials', p.credentials, 1], ['specialty', p.specialty, 1], ['clinic_id', p.clinic_id, 1], ['bio', p.bio, 1], ['languages', p.languages.join(', '), 0], ['rating', p.rating === null ? 'none' : p.rating + ' (' + p.review_count + ')', 0], ['accepting_new_patients', p.accepting_new_patients, 0], ['networks', p.networks.map(n => n.status).join(', '), 0]];
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:14px/1.45 Helvetica,Arial,sans-serif;color:#1c2430;background:#fff}main{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:24px}h2{font-size:15px;margin:0 0 4px}p{margin:0 0 10px;color:#5a6472;font-size:12px}
table{border-collapse:collapse;width:100%}td{border:1px solid #d5dbe3;padding:5px 8px;vertical-align:top}td:first-child{width:38%;color:#5a6472;font-family:Menlo,monospace;font-size:12px}.mask{background:#1c2430;color:#1c2430;border-radius:2px;padding:0 18px}.real td:last-child{background:#e8f3ea}.inv td:last-child{background:#f4f0e6}</style>
<main><section><h2>As published: CMS Doctors and Clinicians national file, release of 2026-10-30</h2><p>One clinician's values, read 2026-12-14. Every identifying value is masked; the graduation year is shown only as the five-year band that is kept.</p><table>${left.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</table></section>
<section><h2>As stored: fixtures/minimal.json, providers, ${esc(id)}</h2><p>Green: carried from the published values. Sand: invented.</p><table>${right.map(([k, v, real]) => `<tr class="${real ? 'real' : 'inv'}"><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></section></main>`;
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nl-example-')), id + '.html'); fs.writeFileSync(tmp, html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,560', '--screenshot=' + path.join(out, id + '.png'), 'file://' + tmp], {stdio:'ignore'});
  fs.rmSync(path.dirname(tmp), {recursive:true, force:true}); console.log('wrote evidence/data/examples/' + id + '.png');
}
