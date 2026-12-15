#!/usr/bin/env node
'use strict';
// One picture for each real course the repository's data check draws: the course's own rows on the saved
// page, with instructors' names masked, beside the record this package stores.
//
//   node dev/public-course-examples.cjs --raw FOLDER     (FOLDER as for dev/collect-public-courses.py)
//
// The description and the photograph of a row are the site's own expression and are hidden before the picture
// is taken. Uses the installed Chrome through tests/support-browser.cjs and opens the saved file only, with the
// network switched off. The check is skills/env/skills/env-real-data in the public checkout; it picks the
// records from the labels file, so nobody chooses them. Nothing at run time uses this script.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const {launch} = require('../tests/support-browser.cjs');

const pkg = path.resolve(__dirname, '..'), raw = process.argv[process.argv.indexOf('--raw') + 1];
if (!process.argv.includes('--raw') || !raw || !fs.existsSync(raw)) { console.error('Usage: node dev/public-course-examples.cjs --raw FOLDER'); process.exit(2); }
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ucr-examples-')), out = path.join(pkg, 'evidence/data/examples');
const check = path.resolve(pkg, '../../skills/env/skills/env-real-data/scripts/check_real_data.py');

(async () => {
  spawnSync('python3', ['-B', check, '--app', pkg, '--json', path.join(tmp, 'check.json')], {stdio: 'ignore'});
  const drawn = Object.values(JSON.parse(fs.readFileSync(path.join(tmp, 'check.json'), 'utf8')).samples).flat();
  const courses = read('data/public-courses/courses.json').courses, labels = read('evidence/data/labels.json');
  const saved = fs.readFileSync(path.join(raw, 'parsed.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
  fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(out, {recursive: true});
  const browser = await launch({width: 1280, height: 900});
  try {
    const page = await browser.newPage();
    await page.cmd('Network.enable'); await page.cmd('Network.emulateNetworkConditions', {offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0});
    const open = async (file, ready) => { await page.cmd('Page.navigate', {url: pathToFileURL(file).href}); await page.waitFor(ready, [], path.basename(file) + ' to open'); };
    // A picture of one element and nothing around it.
    const picture = async (selector, file) => {
      const clip = await page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.x, y: r.y, width: Math.ceil(r.width), height: Math.ceil(r.height)}; }, selector);
      const {data} = await page.cmd('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true, clip: {...clip, scale: 1}});
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
    };
    for (const id of drawn) {
      const record = courses.find(c => c.id === id), source = saved.find(p => p.source_id === labels[id].source_id && p.fields.code === record.code);
      await open(path.resolve(raw, source.page), () => document.querySelectorAll('article.st').length > 0);
      const kept = await page.evaluate(code => {
        const rows = [...document.querySelectorAll('article.st')].filter(r => r.querySelector('.st--section-name').textContent.trim() === code && r.querySelector('.st--section-code').textContent.trim() === 'LEC');
        for (const r of rows) {
          for (const n of r.querySelectorAll('.st--instructors')) n.textContent = '[instructor name masked]';
          for (const n of r.querySelectorAll('.st--description, .st--image, .st--open-toggle, svg')) n.remove();
        }
        const sheet = document.createElement('div');
        sheet.id = 'sheet';
        sheet.style.cssText = 'width:620px;padding:0 8px 8px;background:#fff';
        sheet.append(...rows);
        document.body.replaceChildren(sheet);
        document.documentElement.style.cssText = document.body.style.cssText = 'margin:0;padding:0;min-height:0;height:auto;background:#fff';
        return rows.length;
      }, record.code);
      if (kept !== record.lectures.length) throw Error(id + ': the saved page shows ' + kept + ' lectures, the record ' + record.lectures.length);
      const left = path.join(tmp, id + '-page.png');
      await picture('#sheet', left);
      const text = JSON.stringify({...record, lectures: record.lectures.map(l => l.label + ': ' + l.meetings.map(m => m.days.join(' ') + ' ' + m.start + '-' + m.end).join('; '))}, null, 2);
      const escape = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const both = path.join(tmp, id + '.html');
      fs.writeFileSync(both, '<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:0;font:14px/1.5 system-ui;background:#fff}table{border-collapse:collapse;width:1080px}td,th{border:1px solid #ccc;padding:10px;vertical-align:top;text-align:left}img{display:block}pre{margin:0;font:12px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap}</style>'
        + '<table><tr><th>The saved public page (' + labels[id].collected_at.slice(0, 10) + '), instructor names masked, description and photograph hidden</th><th>The record as stored: ' + id + '</th></tr>'
        + '<tr><td><img src="' + pathToFileURL(left).href + '"></td><td><pre>' + escape(text) + '</pre></td></tr></table>');
      await open(both, () => document.images.length === 1 && document.images[0].complete && document.images[0].naturalWidth > 0);
      await picture('table', path.join(out, id + '.png'));
      console.log('evidence/data/examples/' + id + '.png');
    }
  } finally { await browser.close(); fs.rmSync(tmp, {recursive: true, force: true}); }
})().catch(error => { console.error(error); process.exitCode = 1; });
