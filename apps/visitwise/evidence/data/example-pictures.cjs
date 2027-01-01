#!/usr/bin/env node
'use strict';
// The pictures rule 12 of env-real-data asks for (evidence/data/examples/<record id>.png): on the left the record as its
// source has it (the row of the government file, or the card on the saved Zocdoc page), on the right the same record on
// its Visitwise page. The check draws the records
// (evidence/data/real-data-report.md, "Examples"); nobody chooses them. Two steps, from the repository root:
//
//   node apps/visitwise/evidence/data/example-pictures.cjs prepare --raw <raw> --work <dir outside the repository>
//   docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules \
//     -v <folder with playwright 1.56.1>:/deps:ro -v "$PWD:/repo:ro" -v <raw>/zocdoc:/zocdoc:ro -v <dir>:/work -w /repo \
//     mcr.microsoft.com/playwright:v1.56.1-noble node apps/visitwise/evidence/data/example-pictures.cjs shoot --zocdoc /zocdoc --work /work
//   cp <dir>/*.png apps/visitwise/evidence/data/examples/ && (cd apps/visitwise && node tools/real-data.cjs --check)
//
// `prepare` reads the drawn records' rows from <raw>/visitwise-v3/pool/, where tools/catalog-extract.cjs keeps them as
// published. Only the rows of the offices the App shows are printed; for others the sheet says how many there are.
// `shoot` starts the App with gui/serve.cjs inside the container (127.0.0.1, no network), opens each page, requires the
// record's facts on it and puts both sides on one sheet. For a record from a Zocdoc page it opens the saved page, which
// can fetch nothing (the container has no network), requires the page to be the one evidence/data/zocdoc-pages.json names,
// cuts out the clinician's card. The card's quote from a patient, with the patient's name, is not drawn at this width;
// where it is, a grey box covers it, and the script stops if either can still be read.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');

const APP = path.join(__dirname, '..', '..'), REPO = path.join(APP, '..', '..'), RD = require('../../tools/real-data.cjs');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// The sheet's source side for a record of a Zocdoc-listed clinician: the card on the saved page that lists the record.
function savedCard(raw, id, p, expect) {
  const pages = JSON.parse(fs.readFileSync(path.join(__dirname, 'zocdoc-pages.json'), 'utf8')).pages;
  const at = pages.find(x => x.records.includes(id) && x.records.includes(p.id)) || pages.find(x => x.records.includes(p.id));
  if (!at) throw new Error(id + ': no saved page lists this record');
  const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(raw, at.file))).digest('hex');
  if (sha !== at.sha256) throw new Error(id + ': ' + at.file + ' is not the page evidence/data/zocdoc-pages.json names');
  return {card: {file: path.basename(at.file), sha256: sha, slug: p.zocdoc_slug, expect},
    left: 'zocdoc.com page saved ' + at.saved_at.slice(0, 16).replace('T', ' ') + ' UTC in the author’s own browser session, SHA-256 ' + sha.slice(0, 16) + '…'};
}

function prepare(raw, work) {
  const X = require('../../tools/catalog-extract.cjs'), input = RD.load(), ids = RD.drawnOf(fs.readFileSync(path.join(__dirname, 'real-data-report.md'), 'utf8')), pool = {};
  const rowOf = (metro, source, npi) => { const f = source + '-' + metro + '.jsonl'; pool[f] = pool[f] || new Map(X.readLines(path.join(raw, 'visitwise-v3', 'pool', f)).map(r => [r.npi, r])); return pool[f].get(npi); };
  fs.mkdirSync(work, {recursive: true});
  for (const id of ids) {
    const m = input.metros.find(x => [...x.doc.providers, ...x.doc.practices, ...x.doc.locations].some(r => r.id === id));
    const place = m && m.doc.locations.find(l => l.id === id), practice = m && m.doc.practices.find(p => p.id === (place ? place.practice_id : id));
    const p = m && m.doc.providers.find(x => (place ? x.location_ids.includes(id) : practice ? x.practice_id === practice.id : x.id === id));
    if (!p) throw new Error(id + ': not a clinician, practice or office of the catalog');
    const office = place || m.doc.locations.find(l => l.id === p.location_ids[0]), own = practice || m.doc.practices.find(x => x.id === (place ? place.practice_id : p.practice_id)), what = place ? 'Office' : practice ? 'Practice' : 'Clinician', name = practice ? own.name : p.display_name, page = place || practice ? '/practices/' + own.id : '/doctor/' + p.id;
    const job = {id, page, scroll: place ? office.street : null, expect: place ? [office.street, office.zip] : practice ? [own.name] : [p.last_name || p.display_name, office.street],
      title: what + ': ' + (place ? office.street + ', ' + office.city + ', ' + office.state + ' ' + office.zip + ' (' + own.name + ')' : name)}, save = () => { fs.writeFileSync(path.join(work, id + '.json'), JSON.stringify(job, null, 1) + '\n'); console.log(id + ': ' + job.title); };
    if (p.zocdoc_slug) {
      Object.assign(job, savedCard(raw, id, p, place ? [office.street, office.zip] : practice ? [own.name] : [p.last_name, office.street]), {foot: (practice && own.name === p.display_name ? 'The page names no practice for this clinician, so Visitwise calls the practice by the clinician’s name. ' : '') +
        'Left: the clinician’s card as the page draws it. Hours, open times, fees and questions on the right are ours.'});
      save();
      continue;
    }
    const r = rowOf(m.id, p.source, p.npi), file = input.source(p.source === 'cms' ? RD.CMS : RD.NPPES);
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
    Object.assign(job, {left: file.name + ', ' + file.date + ', SHA-256 ' + file.sha256.slice(0, 16) + '…',
      rows: rows.filter(x => x[1]), foot: (more ? 'The file has ' + more + ' more office row' + (more > 1 ? 's' : '') + ' for this NPI. ' : '') + 'Visitwise writes the published values in usual case. Hours, open times, fees, questions and the "synthetic" plan links on the right are ours.'});
    save();
  }
}

// Cover what a patient wrote, with the patient's name, in a card; tell what can still be read of it (want nothing).
const COVER = card => {
  const set = (el, k, v) => el.style.setProperty(k, v, 'important'), hidden = [];
  for (const el of card.querySelectorAll('[data-test="mobile-representative-review-text"]')) {
    hidden.push(el.innerText); el.setAttribute('data-covered', '1'); set(el, 'background', '#c4c9d0'); set(el, 'border-radius', '4px');
    for (const x of [el, ...el.querySelectorAll('*')]) { set(x, 'color', 'transparent'); set(x, 'text-shadow', 'none'); }
  }
  const seen = [], w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) if (n.nodeValue.trim() && !n.parentElement.closest('[data-covered], style, script')) seen.push(n.nodeValue.trim());
  const text = seen.join(' ');
  return {covered: hidden.length, text, readable: hidden.filter(t => t.trim() && text.includes(t.trim())).length + (/\bby [A-Z][\p{L}'’-]+ [A-Z]\./u.test(text) ? 1 : 0)};
};
async function shootCard(browser, dir, job) {
  const c = job.card, file = path.join(dir, c.file);
  if (crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== c.sha256) throw new Error(job.id + ': ' + c.file + ' is another page');
  const page = await browser.newPage({viewport: {width: 1440, height: 900}});
  await page.route('**/*', r => (/^(file|data|cid|blob):/.test(r.request().url()) ? r.continue() : r.abort()));
  await page.goto('file://' + file, {waitUntil: 'domcontentloaded'}); await page.waitForTimeout(1200);
  const card = page.locator('[data-test="doctor-card"]', {has: page.locator('a[href$="/doctor/' + c.slug + '"]')}).first(), r = await card.evaluate(COVER);
  for (const t of c.expect) if (!r.text.replace(/\s+,/g, ',').includes(t)) throw new Error(job.id + ': the saved card does not show ' + t + '\n' + r.text);
  if (r.readable) throw new Error(job.id + ': a patient’s words can still be read');
  const image = (await card.screenshot()).toString('base64');
  await page.close();
  return image;
}

const sheet = (j, image, source) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(j.id)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;font:14px/1.45 system-ui,"Segoe UI",Roboto,sans-serif;color:#1d2a2e}.sheet{width:1400px;padding:24px 28px 18px}
h1{font-size:20px;margin:0 0 14px}.cols{display:grid;grid-template-columns:480px 1fr;gap:28px;align-items:start}h2{font-size:15px;margin:0 0 2px}.src{margin:0 0 10px;color:#5b6b70;font-size:12.5px}
table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #e3e8e9;padding:5px 8px 5px 0;vertical-align:top}td:first-child{color:#5b6b70;width:210px}img{display:block;width:100%;border:1px solid #e3e8e9;border-radius:6px}.foot{margin:12px 0 0;color:#5b6b70;font-size:12.5px}
</style></head><body><div class="sheet"><h1>${esc(j.title)}</h1><div class="cols"><section><h2>As published</h2><p class="src">${esc(j.left)}</p>${source ? `<img alt="" src="data:image/png;base64,${source}">` : `<table>${j.rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`}</section>
<section><h2>Visitwise</h2><p class="src">${esc(j.page)}</p><img alt="" src="data:image/png;base64,${image}"></section></div><p class="foot">${esc(j.foot)}</p></div></body></html>`;

async function shoot(work, zocdoc) {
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
      if (j.card && !zocdoc) throw new Error(j.id + ': --zocdoc <folder of the saved pages> is needed');
      await out.setContent(sheet(j, image, j.card ? await shootCard(browser, path.resolve(zocdoc), j) : null)); await out.locator('.sheet').screenshot({path: path.join(work, j.id + '.png')}); await out.close();
      console.log(j.id + '.png');
    }
    await browser.close();
    if (errors.length) throw new Error('page errors: ' + errors.join('; '));
  } finally { host.kill('SIGINT'); }
}

const work = opt('--work');
if (args[0] === 'prepare' && work) prepare(path.resolve(opt('--raw') || require('../../tools/catalog-extract.cjs').DEFAULT_RAW), path.resolve(work));
else if (args[0] === 'shoot' && work) shoot(path.resolve(work), opt('--zocdoc')).catch(e => { console.error(e); process.exit(1); });
else { console.error('usage: example-pictures.cjs prepare --raw <raw> --work <dir> | shoot [--zocdoc <dir>] --work <dir>'); process.exit(2); }
