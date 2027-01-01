#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/site-check.cjs --raw DIR --playwright DIR --url LINK [--chrome PATH] [/path ...]
//       write evidence/data/site-check.{md,json}: each carried page beside the page of weather.gov it was made from
//
// LINK is the access link of a running `examples/web.cjs`. The page of weather.gov is laid out in Chromium from the HTML,
// the style sheets and the pictures that were collected (DIR/r9/site), 960 pixels wide as the site is; the carried page is
// opened on the App's own host. Every line of text of the one is looked for in the other, with its distance from the
// left edge, its size, weight and colour. Parts that open on a click are opened on both sides. Left out of the count:
// the site's news strip of the day, in whose place the App shows its own clock's.
const fs = require('node:fs'), path = require('node:path'), { words } = require('./words.cjs'), { value } = require('./packs.cjs');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'evidence/data'), argv = process.argv.slice(2), arg = n => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
const LINES = `(root => {
  const box = root.getBoundingClientRect(), out = [], walk = document.createTreeWalker(root, 4);
  for (let n; (n = walk.nextNode());) {
    const text = n.data.replace(/\\s+/g, ' ').trim(), e = n.parentElement;
    if (text.length < 6 || ['STYLE', 'SCRIPT', 'NOSCRIPT', 'OPTION'].includes(e.tagName)) continue;
    const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(), s = getComputedStyle(e);
    if (!b.width || s.visibility === 'hidden') continue;
    out.push([text.slice(0, 300), Math.round(b.left - box.left), Math.round(parseFloat(s.fontSize) * 10) / 10, +s.fontWeight >= 600 ? 1 : 0, s.color]);
  }
  return { lines: out, text: root.textContent.replace(/\\s+/g, ''), height: Math.round(box.height), pictures: [...root.querySelectorAll('img')].filter(i => i.getClientRects().length && i.naturalWidth > 1).length };
})`;

async function main() {
  const raw = arg('--raw'), pw = arg('--playwright'), url = arg('--url');
  if (!raw || !pw || !url) { console.error('usage: node dev/site-check.cjs --raw DIR --playwright DIR --url LINK [--chrome PATH] [/path ...]'); process.exit(2); }
  const dir = path.join(path.resolve(raw), 'r9/site'), read = re => fs.readdirSync(dir).filter(f => re.test(f)).sort().map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const sets = read(/^pages(-\d+)?\.json$/), pages = Object.assign({}, ...sets.map(s => s.pages)), css = Object.assign({}, ...sets.map(s => s.css)), pictures = Object.assign({}, ...read(/^pictures(-\d+)?\.json$/).map(s => s.pictures));
  const plain = u => { let t = u.replace(/^https?:\/\//, '').replace(/^www\.nws\.noaa\.gov\/|^weather\.gov\//, 'www.weather.gov/'); try { t = decodeURIComponent(t); } catch { /* as it is */ } return t.replace(/\/{2,}/g, '/'); };
  const held = new Map(Object.entries(pictures).map(([u, p]) => [plain(u), p]));
  const bundles = new Map(), bundle = f => bundles.get(f) ?? bundles.set(f, value(fs.readFileSync(path.join(ROOT, 'gui/www/site', f), 'utf8'))).get(f);
  const index = bundle('index.js').pages, wanted = argv.filter((a, i) => a.startsWith('/') && !(argv[i - 1] || '').startsWith('--')), list = wanted.length ? wanted : Object.keys(index);
  const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(pw)] })), chrome = arg('--chrome');
  const browser = await chromium.launch({ ...(chrome ? { executablePath: chrome } : {}), args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update'] });
  const theirs = await (await browser.newContext({ viewport: { width: 1360, height: 960 } })).newPage(), ours = await (await browser.newContext({ viewport: { width: 1360, height: 960 } })).newPage();
  await theirs.route('**/*', r => {
    const u = r.request().url(); if (u.startsWith('about:') || u.startsWith('data:')) return r.continue();
    const p = held.get(plain(u)), f = p && path.join(dir, 'pictures', p.file); return f && fs.existsSync(f) ? r.fulfill({ status: 200, headers: { 'content-type': 'image/webp' }, body: fs.readFileSync(f) }) : r.abort();
  });
  const ready = () => ours.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false', null, { timeout: 60000 }), settled = p => p.evaluate(() => Promise.all([...document.querySelectorAll('img')].map(i => { i.loading = 'eager'; return i.complete ? 0 : new Promise(done => { i.onload = i.onerror = done; setTimeout(done, 2000); }); })));
  await ours.goto(url); await ready();
  const rows = [];
  for (const address of list) {
    const from = bundle(index[address][0])[address].path, page = pages[from];
    await theirs.goto('about:blank');
    await theirs.evaluate(({ html, sheets }) => {
      document.open(); document.write('<!doctype html><html><head><base href="https://www.weather.gov/"></head><body style="margin:0"></body></html>'); document.close();
      for (const t of sheets) { const s = document.createElement('style'); s.textContent = t.replace(/@import[^;]+;/g, ''); document.head.append(s); }
      const t = document.createElement('template'), outer = document.createElement('div'), root = document.createElement('div'); t.innerHTML = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<(\/?)(iframe|video|audio|object|embed)\b/gi, '<$1x-$2');
      for (const x of t.content.querySelectorAll('.five-sixth-last')) if (x.querySelector('#topnews')) (x.parentElement ?? x).remove();
      for (const x of t.content.querySelectorAll('details')) x.open = true;
      for (const f of t.content.querySelectorAll('x-iframe, x-video, x-audio, x-object, x-embed')) for (const [k, none] of [['display', 'inline-block'], ['width', '300px'], ['height', f.localName === 'x-audio' ? '54px' : '150px']]) { const v = f.getAttribute(k); if (!f.style[k]) f.style[k] = k !== 'display' && v ? (/%$/.test(v) ? v : parseFloat(v) + 'px') : none; }
      outer.className = 'center'; outer.style.width = '960px'; root.className = 'center-content'; root.id = 'the-page'; root.append(t.content); outer.append(root); document.body.append(outer);
    }, { html: page.html, sheets: [...page.css.map(h => css[h] ?? ''), ...(page.styles ?? [])] });
    await settled(theirs);
    const mended = r => ({ ...r, lines: r.lines.map(([t, ...l]) => [words(t).trim(), ...l]).filter(l => l[0].length > 5) }), a = mended(await theirs.evaluate(LINES + '(document.getElementById("the-page"))'));
    await ours.evaluate(p => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate', { state: {} })); }, address);
    await ours.waitForFunction(p => location.pathname === p && document.querySelector('.rs-site') && document.querySelector('#app')?.getAttribute('aria-busy') === 'false', address, { timeout: 30000 });
    await settled(ours);
    // What a script of the site opens (a tab, a fold, the next picture) may stand open in the plain page: such a line is
    // looked for in the parts that the App keeps shut as well.
    const open = async which => {
      await ours.evaluate(w => { for (const e of document.querySelectorAll('.rs-site ' + w)) e.hidden = false; for (const i of document.querySelectorAll('.rs-site img')) i.loading = 'eager'; }, which);
      await settled(ours); return mended(await ours.evaluate(LINES + "(document.querySelector('.rs-site'))"));
    };
    const b = await open('[id^="site-answer-"]'), whole = await open('[hidden]');
    const by = lines => { const m = new Map(); for (const l of lines) m.set(l[0], [...(m.get(l[0]) ?? []), l]); return m; }, mine = by(b.lines), all = by(whole.lines), used = new Map();
    const next = t => { const k = used.get(t) ?? 0; used.set(t, k + 1); return mine.get(t)?.[k] ?? all.get(t)?.[k]; };
    const row = { address, lines: 0, found: 0, within: 0, place: 0, size: 0, weight: 0, colour: 0, height: [a.height, whole.height], pictures: [a.pictures, whole.pictures] };
    for (const l of a.lines) {
      if (l[0] === 'Weather.gov') continue;
      row.lines++; const c = next(l[0]); if (!c) { if (whole.text.includes(l[0].replace(/\s+/g, ''))) row.within++; else (row.missing ??= []).push(l[0].slice(0, 80)); continue; }
      row.found++; if (Math.abs(l[1] - c[1]) <= 14) row.place++; if (Math.abs(l[2] - c[2]) <= 0.6) row.size++; if (l[3] === c[3]) row.weight++; if (l[4] === c[4]) row.colour++;
    }
    rows.push(row); if (rows.length % 100 === 0) console.log(rows.length + ' pages');
  }
  await browser.close();
  const none = rows.flatMap(r => (r.missing ?? []).map(t => [r.address, t]));
  const sum = k => rows.reduce((n, r) => n + r[k], 0), of = (k, base) => (100 * sum(k) / sum(base)).toFixed(1) + ' %', n = v => v.toLocaleString('en-US'), far = rows.filter(r => r.found && r.place / r.found < 0.9).sort((x, y) => x.place / x.found - y.place / y.found);
  console.log(rows.length + ' pages: ' + sum('found') + ' of ' + sum('lines') + ' lines; same place ' + of('place', 'found') + ', size ' + of('size', 'found') + ', weight ' + of('weight', 'found') + ', colour ' + of('colour', 'found') + '; inside a longer line ' + sum('within') + '; not there ' + rows.reduce((n, r) => n + (r.missing?.length ?? 0), 0));
  if (wanted.length) { for (const r of rows) console.log(JSON.stringify(r)); return; }
  fs.writeFileSync(path.join(OUT, 'site-check.json'), '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
  fs.writeFileSync(path.join(OUT, 'site-check.md'), `# The carried pages beside weather.gov's

Written by \`node dev/site-check.cjs\`. Each of the ${n(rows.length)} pages of weather.gov that Rainshadow carries (Safety, Information, Education,
About and what lies behind them) was laid out twice in the same browser, 960 pixels wide: from the HTML, the style sheets
and the pictures collected from weather.gov on 30 and 31 December 2026, and as the App shows it. Every line of text of the
first was looked for in the second. Parts that open on a click were opened on both sides.

| | Lines of text | Share |
| --- | ---: | ---: |
| On weather.gov's pages | ${n(sum('lines'))} | |
| Found on the App's, word for word | ${n(sum('found'))} | ${of('found', 'lines')} |
| of these, at the same distance from the left edge (14 pixels or less apart) | ${n(sum('place'))} | ${of('place', 'found')} |
| in the same size | ${n(sum('size'))} | ${of('size', 'found')} |
| in the same weight | ${n(sum('weight'))} | ${of('weight', 'found')} |
| in the same colour | ${n(sum('colour'))} | ${of('colour', 'found')} |

${n(sum('within'))} more lines stand on the App's page inside a longer one (a sentence that the site cuts in two at a sign or an address).
Not there: ${n(none.length)}${none.length ? ' (' + none.map(([a, t]) => '\`' + a + '\`: “' + t.replace(/\|/g, '/') + '”').join('; ') + ')' : ''}. Left out of the count is the site's
news strip of the day, in whose place the App shows its own clock's headline. Letters that the site itself stores wrongly
(“doesnâ€™t”) are read as they are meant on both sides.

${far.length} pages have more than a tenth of their lines elsewhere: those of the Spotter's Field Guide, which the site sets wider than its
other pages; pages of the aviation program, whose web font was not collected and is another one in the original laid out
here; pages with a box in the place of a picture; and tables whose columns are as wide as their longest word: ${far.map(r => '\`' + r.address + '\` (' + Math.round(100 * r.place / r.found) + ' %)').join(', ')}.

Page by page: \`site-check.json\` (lines, found, inside a longer line, at the same place, size, weight and colour; the height of the page and the
number of its pictures on both sides).
`);
}
main().catch(e => { console.error(e); process.exit(1); });
