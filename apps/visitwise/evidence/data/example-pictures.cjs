#!/usr/bin/env node
'use strict';
// The pictures rule 12 of env-real-data asks for (evidence/data/examples/<record id>.png): on the left the record as the
// government file has it, on the right the same record on its Visitwise page. The check draws the records
// (evidence/data/real-data-report.md, "Examples"); nobody chooses them. Two steps, from the repository root:
//
//   node apps/visitwise/evidence/data/example-pictures.cjs prepare --raw <raw> --work <dir outside the repository>
//   docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules \
//     -v <folder with playwright 1.56.1>:/deps:ro -v "$PWD:/repo:ro" -v <dir>:/work -w /repo \
//     mcr.microsoft.com/playwright:v1.56.1-noble node apps/visitwise/evidence/data/example-pictures.cjs shoot --work /work
//   cp <dir>/*.png apps/visitwise/evidence/data/examples/ && (cd apps/visitwise && node tools/real-data.cjs --check)
//
// `prepare` reads the drawn records' rows from <raw>/visitwise-v3/pool/, where tools/catalog-extract.cjs keeps them as
// published. Only the rows of the offices the App shows are printed; for others the sheet says how many there are.
// `shoot` starts the App with gui/serve.cjs inside the container (127.0.0.1, no network), opens each page, requires the
// record's facts on it and puts both sides on one sheet. A drawn record from a Zocdoc page needs version 2's script
// instead, which covers what patients wrote (git show 73005727:apps/visitwise/evidence/data/example-pictures.cjs).
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');

const APP = path.join(__dirname, '..', '..'), REPO = path.join(APP, '..', '..'), RD = require('../../tools/real-data.cjs');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

function prepare(raw, work) {
  const X = require('../../tools/catalog-extract.cjs'), input = RD.load(), ids = RD.drawnOf(fs.readFileSync(path.join(__dirname, 'real-data-report.md'), 'utf8')), pool = {};
  const rowOf = (metro, source, npi) => { const f = source + '-' + metro + '.jsonl'; pool[f] = pool[f] || new Map(X.readLines(path.join(raw, 'visitwise-v3', 'pool', f)).map(r => [r.npi, r])); return pool[f].get(npi); };
  fs.mkdirSync(work, {recursive: true});
  for (const id of ids) {
    const m = input.metros.find(x => [...x.doc.providers, ...x.doc.practices, ...x.doc.locations].some(r => r.id === id));
    const place = m && m.doc.locations.find(l => l.id === id), practice = m && m.doc.practices.find(p => p.id === (place ? place.practice_id : id));
    const p = m && m.doc.providers.find(x => (place ? x.location_ids.includes(id) : practice ? x.practice_id === practice.id : x.id === id));
    if (!p || p.source === 'zocdoc') throw new Error(id + ': no government row behind this record; see the header');
    const office = place || m.doc.locations.find(l => l.id === p.location_ids[0]), own = practice || m.doc.practices.find(x => x.id === p.practice_id), r = rowOf(m.id, p.source, p.npi), file = input.source(p.source === 'cms' ? RD.CMS : RD.NPPES);
    let rows, more = 0;
    if (p.source === 'cms') {
      const same = r.rows.filter(x => x.zip === office.zip && x.a1.split(' ')[0] === office.street.split(' ')[0]), o = same[0];
      more = r.rows.length - 1;
      rows = [['NPI', r.npi], ['Provider Last Name', r.last], ['Provider First Name', r.first], ['Cred', r.cred], ['Med_sch', r.school], ['Grd_yr', r.grad], ['pri_spec', r.spec], ['Telehlth', r.telehealth ? 'Y' : ''], ['Facility Name', o.org], ['org_pac_id', o.pac],
        ['adr_ln_1', o.a1], ['adr_ln_2', o.a2], ['City/Town', o.city], ['State', o.state], ['ZIP Code', o.zip], ['Telephone Number', o.phone], ['ind_assgn', r.assign]];
    } else {
      rows = [['NPI', r.npi], ...(r.type === 2 ? [['Legal Business Name', r.org], ['Other Organization Name', r.other]] : [['Last Name', r.last], ['First Name', r.first], ['Credential Text', r.cred]]), ['Taxonomy Code', r.tax.join(', ')], ['Enumeration Date', r.since],
        ['Practice Location, first line', r.a1], ['Practice Location, second line', r.a2], ['City', r.city], ['State', r.state], ['Postal Code', r.zip], ['Telephone Number', r.phone]];
    }
    const what = place ? 'Office' : practice ? 'Practice' : 'Clinician', name = practice ? own.name : p.display_name, page = place || practice ? '/practices/' + own.id : '/doctor/' + p.id;
    const job = {id, page, scroll: place ? office.street : null, expect: place ? [office.street, office.zip] : practice ? [own.name] : [p.last_name || p.display_name, office.street],
      title: what + ': ' + (place ? office.street + ', ' + office.city + ', ' + office.state + ' ' + office.zip + ' (' + own.name + ')' : name), left: file.name + ', ' + file.date + ', SHA-256 ' + file.sha256.slice(0, 16) + '…',
      rows: rows.filter(x => x[1]), foot: (more ? 'The file has ' + more + ' more office row' + (more > 1 ? 's' : '') + ' for this NPI. ' : '') + 'Visitwise writes the published values in usual case. Hours, open times, fees, questions and the "synthetic" plan links on the right are ours.'};
    fs.writeFileSync(path.join(work, id + '.json'), JSON.stringify(job, null, 1) + '\n');
    console.log(id + ': ' + job.title);
  }
}

const sheet = (j, image) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(j.id)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;font:14px/1.45 system-ui,"Segoe UI",Roboto,sans-serif;color:#1d2a2e}.sheet{width:1400px;padding:24px 28px 18px}
h1{font-size:20px;margin:0 0 14px}.cols{display:grid;grid-template-columns:480px 1fr;gap:28px;align-items:start}h2{font-size:15px;margin:0 0 2px}.src{margin:0 0 10px;color:#5b6b70;font-size:12.5px}
table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #e3e8e9;padding:5px 8px 5px 0;vertical-align:top}td:first-child{color:#5b6b70;width:210px}img{display:block;width:100%;border:1px solid #e3e8e9;border-radius:6px}.foot{margin:12px 0 0;color:#5b6b70;font-size:12.5px}
</style></head><body><div class="sheet"><h1>${esc(j.title)}</h1><div class="cols"><section><h2>As published</h2><p class="src">${esc(j.left)}</p><table>${j.rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></section>
<section><h2>Visitwise</h2><p class="src">${esc(j.page)}</p><img alt="" src="data:image/png;base64,${image}"></section></div><p class="foot">${esc(j.foot)}</p></div></body></html>`;

async function shoot(work) {
  const {chromium} = require('playwright'), host = spawn(process.execPath, [path.join(APP, 'gui', 'serve.cjs')], {cwd: REPO, stdio: ['ignore', 'pipe', 'inherit']});
  try {
    const link = await new Promise((resolve, reject) => { let t = ''; host.stdout.on('data', d => { t += d; const m = /http:\/\/127\.0\.0\.1:\d+\/#access=\S+/.exec(t); if (m) resolve(m[0]); }); host.on('exit', c => reject(new Error('gui/serve.cjs exited ' + c + '\n' + t))); });
    const browser = await chromium.launch(), page = await (await browser.newContext({viewport: {width: 1240, height: 860}})).newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(link); await page.waitForLoadState('networkidle');
    for (const f of fs.readdirSync(work).filter(x => x.endsWith('.json'))) {
      const j = JSON.parse(fs.readFileSync(path.join(work, f), 'utf8'));
      await page.goto(new URL(j.page, link).href); await page.waitForLoadState('networkidle');
      for (const t of j.expect) await page.getByText(t, {exact: false}).first().waitFor({timeout: 20000});
      if (j.scroll) await page.getByText(j.scroll).first().evaluate(el => el.scrollIntoView({block: 'center'}));
      const image = (await page.screenshot()).toString('base64'), out = await browser.newPage({viewport: {width: 1400, height: 800}});
      await out.setContent(sheet(j, image)); await out.locator('.sheet').screenshot({path: path.join(work, j.id + '.png')}); await out.close();
      console.log(j.id + '.png');
    }
    await browser.close();
    if (errors.length) throw new Error('page errors: ' + errors.join('; '));
  } finally { host.kill('SIGINT'); }
}

const work = opt('--work');
if (args[0] === 'prepare' && work) prepare(path.resolve(opt('--raw') || require('../../tools/catalog-extract.cjs').DEFAULT_RAW), path.resolve(work));
else if (args[0] === 'shoot' && work) shoot(path.resolve(work)).catch(e => { console.error(e); process.exit(1); });
else { console.error('usage: example-pictures.cjs prepare --raw <raw> --work <dir> | shoot --work <dir>'); process.exit(2); }
