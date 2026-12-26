'use strict';

// The side-by-side pictures the env-real-data check asks for (rule 12): for each record it draws, the saved
// page as kept on the author's machine (an excerpt of the passages used, or the saved screenshot of a page
// capture) beside the record as data/evaluation.json stores it and its label. Published business facts stay
// visible (#633); the pages hold no personal data. Nothing is fetched.
// Usage: node tests/real-data-examples.cjs --raw <dir> (--check-json <file> | <record id>...)
//   <dir>         the raw pages (data/collect.cjs --raw <dir>), outside the App
//   --check-json  the --json output of check_real_data.py, whose "samples" name the drawn records
// Writes evidence/data/examples/<record id>.png and evidence/data/examples/examples.json.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {KINDS} = require('../data/labels.cjs');
const {appRevision} = require('./revision.cjs');

const out = path.join(appRoot, 'evidence/data/examples');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const KIND_LABEL = {archived_page: 'Internet Archive capture', archived_api: 'Internet Archive capture of the pricing endpoint', live_api: 'pricing endpoint, read live',
  live_page: 'page, read live', page_capture: 'page capture'};

// Terms of the stored record to find on the page: the city, or the price book's amounts.
function terms(kind, record) {
  if (kind === 'service_areas') return [record.city];
  if (kind === 'pricebooks') return [...Object.values(record.rates), ...Object.values(record.fees)].filter(c => c > 0).map(c => (c / 100).toFixed(2));
  if (kind === 'services') return ['Standard turnaround is 3–4 days', 'cannot be rushed', 'Rush', 'pounds'];
  if (kind === 'items') return [record.label];
  return [];
}

// The excerpt as lines; a city list is shown one city per line so the drawn one can be found.
function pageLines(text, file) {
  if (file.endsWith('.json')) {
    const json = JSON.parse(text);
    const keep = ['washAndFold', 'washAndFoldPerLb', 'dryClean', 'deliveryFee', 'serviceFee', 'rushFee', 'minimumOrderValue'];
    return JSON.stringify(Object.fromEntries(keep.filter(k => k in json).map(k => [k, json[k]])), null, 2).split('\n');
  }
  return text.trim().split('\n').flatMap(line => {
    const m = line.match(/^(Cities we serve in the San Francisco Bay Area:) (.*)$/);
    if (m) return [m[1], ...m[2].split(', ').map(c => '  ' + c)];
    // The price list with its headings, one heading and one item per line.
    const list = line.match(/^(Price list by category:) (.*)\.$/);
    if (list) return [list[1], ...list[2].split(' | ').flatMap(part => { const at = part.indexOf(': '); return ['  ' + part.slice(0, at) + ':', ...part.slice(at + 2).split('; ').map(i => '    ' + i)]; })];
    return [line];
  });
}

function mark(line, found) {
  let html = esc(line);
  for (const t of found) {
    const re = /^\d+\.\d\d$/.test(t) ? new RegExp('(\\$ ?' + t.replace('.', '\\.') + ')(?!\\d)', 'g') : new RegExp('(?<![A-Za-z])(' + esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![A-Za-z])', 'g');
    html = html.replace(re, '<mark>$1</mark>');
  }
  return html;
}

async function main() {
  const args = process.argv.slice(2);
  const rawAt = args.indexOf('--raw');
  if (rawAt < 0) throw new Error('Usage: node tests/real-data-examples.cjs --raw <dir> (--check-json <file> | <record id>...)');
  const raw = path.resolve(args[rawAt + 1]);
  const jsonAt = args.indexOf('--check-json');
  const ids = jsonAt >= 0 ? Object.values(JSON.parse(fs.readFileSync(args[jsonAt + 1], 'utf8')).samples).flat()
    : args.filter((a, i) => !a.startsWith('--') && i !== rawAt + 1);
  const labels = JSON.parse(fs.readFileSync(path.join(appRoot, 'evidence/data/labels.json'), 'utf8'));
  const seed = JSON.parse(fs.readFileSync(path.join(appRoot, 'data/evaluation.json'), 'utf8'));
  const observations = JSON.parse(fs.readFileSync(path.join(appRoot, 'data/public-sources.json'), 'utf8')).observations;
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch();
  const version = browser.version();
  const made = [];
  try {
    for (const id of ids) {
      const kind = KINDS.find(k => seed[k.path].some(r => r.id === id));
      const record = seed[kind.path].find(r => r.id === id);
      const label = labels[id];
      const o = observations.find(x => x.id === label.observation);
      const capture = o.kind === 'page_capture';
      const file = capture ? 'captures/' + path.basename(o.evidence) : o.kind.endsWith('api') ? o.id + '.json' : o.id + '.excerpt.txt';
      const bytes = fs.readFileSync(path.join(raw, file));
      const found = terms(kind.kind, record);
      // A page capture is a screenshot: the stored values are read from the picture (its values in data/public-sources.json).
      const lines = capture ? ['Values read from the screenshot: ' + JSON.stringify(o.values)] : pageLines(bytes.toString('utf8'), file);
      const hit = lines.map(l => found.some(t => mark(l, [t]) !== mark(l, [])));
      const shot = capture ? '<img alt="" style="display:block;width:100%;border:1px solid #d6dbe4;margin:0 0 12px" src="data:image/png;base64,' + bytes.toString('base64') + '">' : '';
      const html = '<!doctype html><meta charset="utf-8"><style>' +
        'body{margin:0;font:15px/1.45 "Segoe UI",Arial,sans-serif;color:#1d2433;background:#fff}.wrap{display:grid;grid-template-columns:1fr 1fr;gap:0}' +
        'section{padding:22px 26px}section+section{border-left:2px solid #d6dbe4;background:#f7f9fc}h1{font-size:17px;margin:0 0 6px}' +
        '.cap{font-size:13px;color:#4b5567;margin:0 0 14px}.cap code{font-size:12px;word-break:break-all}pre{margin:0;font:13px/1.5 Consolas,monospace;white-space:pre-wrap;word-break:break-word}' +
        '.line{padding:0 6px}.line.hit{background:#fff4c2}mark{background:#ffd54a;padding:0 2px}.mask{background:#1d2433;color:#1d2433;border-radius:2px}' +
        'footer{grid-column:1/3;font-size:12px;color:#4b5567;padding:10px 26px;border-top:2px solid #d6dbe4}</style><div class="wrap">' +
        '<section><h1>Saved page: ' + esc(KIND_LABEL[o.kind] || o.kind) + ', ' + esc(o.observed_at.slice(0, 10)) + '</h1>' +
        '<p class="cap">Observation <code>' + esc(o.id) + '</code>, fetched ' + esc(o.fetched_at.slice(0, 10)) + '. Kept on the author\'s machine as <code>' + esc(file) +
        '</code> (the passages used; ' + bytes.length + ' bytes, SHA-256 <code>' + sha(bytes).slice(0, 16) + '…</code>). SHA-256 of the page as fetched: <code>' + esc(o.sha256) +
        '</code>. Business names and products are shown as published.</p>' + shot + '<pre>' + lines.map((l, i) => '<div class="line' + (hit[i] ? ' hit' : '') + '">' + mark(l, found) + '</div>').join('') + '</pre></section>' +
        '<section><h1>Stored record: <code>' + esc(kind.path) + '</code> in data/evaluation.json</h1><p class="cap">As the seed stores it, and its label in evidence/data/labels.json.</p>' +
        '<pre>' + esc(JSON.stringify(record, null, 2)) + '</pre><h1 style="margin-top:18px">Label</h1><pre>' + esc(JSON.stringify(label, null, 2)) + '</pre></section>' +
        '<footer>Drawn by check_real_data.py (pale-env:env-real-data) from the labels file\'s hash. Highlighted: the stored value' + (found.length > 1 ? 's' : '') + ' ' +
        esc(found.join(', ')) + ' on the saved page.</footer></div>';
      const page = await browser.newPage({viewport: {width: 1400, height: 900}, deviceScaleFactor: 1});
      try {
        await page.setContent(html);
        const target = path.join(out, id + '.png');
        await page.screenshot({path: target, fullPage: true});
        made.push({record: id, kind: kind.kind, observation: o.id, raw_file: file, raw_sha256: sha(bytes), page_sha256: o.sha256, picture: 'evidence/data/examples/' + id + '.png',
          picture_sha256: sha(fs.readFileSync(target)), highlighted: found.filter(t => lines.some(l => mark(l, [t]) !== mark(l, [])))});
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
  // Pictures of records the check no longer draws are removed.
  for (const f of fs.readdirSync(out)) if (f.endsWith('.png') && !made.some(m => m.picture.endsWith('/' + f))) fs.rmSync(path.join(out, f));
  fs.writeFileSync(path.join(out, 'examples.json'), JSON.stringify({schema: 'brightfold.real-data-examples.v1', made_at: new Date().toISOString(), app_revision: appRevision(appRoot),
    browser: 'Chromium ' + version, examples: made}, null, 2) + '\n');
  for (const m of made) console.log(m.picture + ': ' + m.observation + ', found ' + (m.highlighted.join(', ') || 'nothing'));
  if (made.some(m => !m.highlighted.length)) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
