#!/usr/bin/env node
'use strict';
// The side-by-side pictures the real-data check asks for: each drawn record as the raw
// folder holds it, beside the record as the seeds store it and the logins that use it.
//   node scripts/real-data-examples.cjs --raw <folder> <record id> ...
// A record ID is the label key: a site ID, a breach name, a two-step entry's domain, an
// equivalent domain group's type number or a plan ID. The raw files stay in the author's
// folder; only the pictures are written, to evidence/data/examples/<record id>.png. Needs
// Playwright's Chromium, as the browser tests do. No record holds personal data.
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2), at = args.indexOf('--raw'), raw = at >= 0 && path.resolve(args[at + 1]);
const ids = args.filter((a, i) => i !== at && i !== at + 1);
if (!raw || !ids.length) { console.error('Usage: node scripts/real-data-examples.cjs --raw <folder> <record id> ...'); process.exit(2); }
const sources = require('./dataset-sources.json');
const accounts = require('../src/accounts.cjs');
const NAMES = require('../data/evaluation/index.json').datasets.map(d => d.name);
const seeds = NAMES.map(n => [n, JSON.parse(fs.readFileSync(path.join(ROOT, 'data/evaluation', n, 'seed.json'), 'utf8'))]);
const readRaw = file => fs.readFileSync(path.join(raw, file), 'utf8');
const escape = s => String(s).replace(/[&<>]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'})[c]);
const pre = value => '<pre>' + escape(typeof value === 'string' ? value : JSON.stringify(value, null, 2)) + '</pre>';

// The record, its kind and the raw material it was read from.
function find(id) {
  for (const [kind, list, key] of [['site', 'sites', 'id'], ['breach', 'breaches', 'id'], ['two-step directory entry', 'two_factor_directory', 'domain'],
    ['equivalent domain group', 'equivalent_domains', 'type'], ['plan', 'plans', 'id']]) {
    const held = seeds.filter(([, s]) => s.reference[list].some(r => String(r[key]) === id));
    if (!held.length) continue;
    const record = held[0][1].reference[list].find(r => String(r[key]) === id);
    return {kind, list, record, held:held.map(([n]) => n)};
  }
  throw Error(id + ' is not a real record in any seed.');
}
function original({kind, record}) {
  const f = sources.files;
  if (kind === 'site') {
    // Each site is read from the collection that holds it, as the source selection recorded.
    const file = sources.site_checks[record.id].file, entry = JSON.parse(readRaw(file)).find(s => s.id === record.id), host = new URL(entry.login_url).hostname;
    const icon = path.join(raw, 'site-icons', host + '.png');
    return {title:'As collected in ' + file + ', checked ' + entry.checked_at, note:'The entry with its check log, and the icon Bitwarden\'s icon service serves for ' + host + '.',
      body:(fs.existsSync(icon) ? '<p><img class="icon" src="data:image/png;base64,' + fs.readFileSync(icon).toString('base64') + '"></p>' : '') + pre(entry)};
  }
  if (kind === 'two-step directory entry') {
    const entry = JSON.parse(readRaw(f.directory.path)).find(([name]) => name === record.name);
    return {title:'As collected in ' + f.directory.path + ' on ' + sources.collected['2fa-directory'], note:'The entry as 2fa.directory\'s API lists it, [name, fields].', body:pre(entry)};
  }
  if (kind === 'breach') {
    const entry = JSON.parse(readRaw(f.breaches.path)).find(b => b.Name === record.id);
    return {title:'As collected in ' + f.breaches.path + ' on ' + sources.collected['hibp-breaches'], note:'The breach as Have I Been Pwned\'s API lists it.', body:pre(entry)};
  }
  if (kind === 'equivalent domain group') {
    const line = readRaw(f.store.path).split('\n').find(l => l.includes('GlobalEquivalentDomainsType.' + record.id + ','));
    return {title:'As saved in ' + f.store.path, note:'The line of StaticStore.cs that defines the group.', body:pre(line.trim())};
  }
  const lines = require('./public-records.cjs').pageLines(readRaw(['teams', 'enterprise'].includes(record.id) ? f.business.path : f.personal.path));
  const from = lines.indexOf(record.name, lines.indexOf('Premium'));
  return {title:'As saved from Bitwarden\'s pricing page', note:'The text of the plan\'s card.', body:pre(lines.slice(from, from + 18).join('\n'))};
}
// The logins that save a site's sign-in address, by name only.
function uses({kind, record}) {
  if (kind !== 'site') return '';
  const rows = seeds.flatMap(([n, s]) => accounts.allItems(s).filter(i => i.type === 'login' && i.login.uris.some(u => u.uri === record.login_url)).map(i => n + ': ' + i.name + ' (' + i.id + ')'));
  return '<h3>Logins that save its sign-in address</h3>' + pre(rows.join('\n'));
}

(async () => {
  const browser = await chromium.launch(), out = path.join(ROOT, 'evidence/data/examples');
  fs.mkdirSync(out, {recursive:true});
  for (const id of ids) {
    const found = find(id), left = original(found);
    const page = await browser.newPage({viewport:{width:1600, height:900}});
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:24px;font:14px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#1d2730;background:#f2f4f6}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:start}
      h2{font-size:15px;margin:0 0 6px}h3{font-size:13px;margin:16px 0 6px}p{margin:0 0 10px;color:#62707c}.icon{width:32px;height:32px}
      pre{margin:0;padding:14px;background:#fff;border:1px solid #dde2e7;border-radius:8px;white-space:pre-wrap;word-break:break-word;font:12px/1.5 ui-monospace,Menlo,monospace}
    </style><div class="grid"><div><h2>${escape(left.title)}</h2><p>${escape(left.note)}</p>${left.body}</div>
      <div><h2>The ${escape(found.kind)} ${escape(id)}, as the seeds store it</h2><p>Held by: ${found.held.map(n => 'data/evaluation/' + n + '/seed.json').join(', ')}, at reference.${found.list}.</p>
      ${pre(found.record)}${uses(found)}</div></div>`);
    await page.screenshot({path:path.join(out, id + '.png'), fullPage:true});
    await page.close();
    console.log(id + ': written to evidence/data/examples/' + id + '.png');
  }
  await browser.close();
})();
