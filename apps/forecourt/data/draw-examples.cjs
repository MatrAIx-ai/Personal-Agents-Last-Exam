'use strict';
// Reproduce the checker-selected comparisons from public CSVs and delivered records.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const { sources } = require('./registration.json');
const [csv, check] = process.argv.slice(2);
const dir = path.join(__dirname, '../evidence/data');
const escape = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
async function draw() {
  const ids = JSON.parse(fs.readFileSync(check)).samples.listings;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  try {
    const context = await browser.newContext({
      offline: true,
      viewport: { width: 1280, height: 670 },
    });
    const page = await context.newPage();
    for (const id of ids) {
      assert(/^\d{8}-F\d\d$/.test(id));
      const date = id.slice(0, 4) + '-' + id.slice(4, 6) + '-' + id.slice(6, 8);
      const seed = JSON.parse(fs.readFileSync(path.join(dir, 'seeds', date + '.json')));
      const row = seed.listings.find((l) => l.id === id);
      const [month, number] = row.registration.split('#');
      const bytes = fs.readFileSync(path.join(csv, month + '.csv'));
      const hash = createHash('sha256').update(bytes).digest('hex');
      assert.equal(hash, sources.find((r) => r.month === month).sha256);
      const raw = bytes.toString('utf8').split(/\r?\n/);
      const body = raw
        .slice(+number - 3, +number + 2)
        .map(
          (line, i) =>
            '<div class="' +
            (i === 2 ? 'hit' : '') +
            '">' +
            (+number - 2 + i) +
            '   ' +
            escape(line) +
            '</div>',
        )
        .join('');
      const details = ['model', 'trim', 'colour', 'year', 'location', 'condition', 'seats', 'price']
        .map((k) => '<div class="fact"><span>' + k + '</span><b>' + escape(row[k]) + '</b></div>')
        .join('');
      await page.setContent(`<!doctype html><html><meta charset="utf-8"><style>
      body{font:18px Arial;margin:35px;background:#f2f5f9;color:#14243d}h1{font-size:32px;margin:4px 0 18px}
      h2{font-size:22px;margin:0 0 14px}section{display:grid;grid-template-columns:1.25fr 1fr;gap:25px}
      article{padding:26px;background:white;border-top:5px solid #246e87;height:345px}
      pre{font:16px/2 Menlo,monospace;margin:18px 0 0} .hit{background:#c5eedf;color:#07583d;font-weight:bold}
      .fact{display:flex;justify-content:space-between;padding:6px 4px;border-bottom:1px solid #dae1e9}
      footer{line-height:1.45;font-size:18px} small{font:13px Menlo,monospace}p{margin-bottom:8px}
      </style><body><h1>Forecourt &nbsp; / &nbsp; ${date} &nbsp; / &nbsp; ${id}</h1><section>
      <article><h2>Source &nbsp; · &nbsp; Victoria DTP</h2>Monthly New Vehicle Registration &nbsp; ${month}
      <p>CSV line ${number} &nbsp; · &nbsp; make, model code, colour, year, total</p><pre>${body}</pre>
      <small>SHA-256 &nbsp;${hash}</small></article>
      <article><h2>Loaded episode &nbsp; · &nbsp; ${id}</h2>${details}</article></section>
      <footer><p>The source matches the model, grade, paint and build year. The total is a Victorian registration count.<br>
      The Sydney listing, condition, seat count and price are simulated. The source provides no VIN or drivetrain.</p>
      <small>State of Victoria (Department of Transport and Planning) · CC BY 4.0 · opendata.transport.vic.gov.au · excerpt with line numbers</small></footer></body></html>`);
      await page.screenshot({ path: path.join(dir, 'examples', id + '.png') });
    }
  } finally {
    await browser.close();
  }
}
draw().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
