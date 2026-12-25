'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const TOOL = path.join(__dirname, 'layout.cjs');
const CARD = { w: 300, h: 160 };
const PLACES = { first: [400, 900], second: [720, 900], loose: [400, 1200], summary: [290, 900], address: [500, 8], again: [60, 6000], end: [60, 6400] };
const TALL = 6500;

const card = (name, count, extra = '') => '<div style="width:300px;height:160px;background:#fff;color:#111;font:16px sans-serif' + extra + '"><div style="width:40px;height:40px;border-radius:20px;background:#c22"></div><b>' + name + '</b><div>' + count + ' contributions</div><p>The noodles were great and arrived hot. I would order again.</p></div>';
const PAGE = '<!doctype html><html><head><title>Store</title></head><body style="margin:0;height:' + TALL + 'px;background:#fff">'
  + '<header style="position:absolute;left:0;top:0;width:1280px;height:64px;background:#fafafa;border-bottom:1px solid #ddd">Example store<button data-testid="addressTextButton" style="position:absolute;left:500px;top:8px;width:200px;height:48px;font:bold 24px sans-serif;color:#000;background:#fff"><span>12 Sample Street</span></button></header>'
  + '<p style="position:absolute;left:60px;top:6000px;width:300px;height:60px;margin:0;font:bold 32px sans-serif;color:#000;z-index:7">To 12 Sample Street</p>'
  + '<div style="position:absolute;left:60px;top:6400px;width:300px;height:80px;font:bold 48px sans-serif;color:#000;z-index:7">The end</div>'
  + '<section style="position:absolute;left:290px;top:850px;width:900px"><div><span><a href="#r">Reviews</a></span></div></section>'
  + '<div data-testid="carousel-slider">'
  + '<div role="button" style="position:absolute;left:290px;top:900px;width:100px;height:160px;background:#fff;color:#000;font:bold 40px sans-serif"><div>4.5</div><div>of 5 stars</div></div>'
  + '<div style="position:absolute;left:400px;top:900px">' + card('Pat Example', 12) + '</div>'
  + '<div style="position:absolute;left:720px;top:900px">' + card('Lee Sample', 6) + '</div>'
  + '</div>'
  + '<div style="position:absolute;left:400px;top:1200px"><div>' + card('Sam Person', 3) + '</div></div>'
  + '<div style="position:absolute;left:0;top:0;width:1280px;height:1600px;background:rgba(0,0,0,0.5);z-index:5"></div>'
  + '<div role="dialog" style="position:absolute;left:700px;top:880px;width:400px;height:220px;background:#fff;color:#000;z-index:6;font:bold 48px/1.2 sans-serif">Green Curry with jasmine rice</div>'
  + '</body></html>';

function mhtml(html) {
  const boundary = '----MultipartBoundary--layoutTest----';
  return ['From: <Saved by Blink>', 'Snapshot-Content-Location: https://store.example/page', 'Subject: Store', 'MIME-Version: 1.0', 'Content-Type: multipart/related;', '\ttype="text/html";', '\tboundary="' + boundary + '"', '', '', '--' + boundary, 'Content-Type: text/html', 'Content-Transfer-Encoding: base64', 'Content-Location: https://store.example/page', '', Buffer.from(html, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n'), '', '--' + boundary + '--', ''].join('\r\n');
}

async function spreads(file, boxes) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    return await page.evaluate(async ({ src, boxes }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const g = canvas.getContext('2d');
      g.drawImage(image, 0, 0);
      const out = { width: image.naturalWidth, height: image.naturalHeight };
      for (const [name, [x, y, w, h]] of Object.entries(boxes)) {
        const { data } = g.getImageData(x + 4, y + 4, w - 8, h - 8);
        let lo = 255, hi = 0;
        for (let i = 0; i < data.length; i += 4) { const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]; lo = Math.min(lo, l); hi = Math.max(hi, l); }
        out[name] = Math.round(hi - lo);
      }
      return out;
    }, { src: 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64'), boxes });
  } finally { await browser.close(); }
}

test('the reference side covers customer reviewer cards, also behind a window, and the delivery address before its picture, keeps the rest and shows the page to its end', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-layout-test-'));
  try {
    fs.writeFileSync(path.join(dir, 'dd-store-desktop.mhtml'), mhtml(PAGE));
    const out = path.join(dir, 'reference.json');
    execFileSync(process.execPath, [TOOL, 'reference', '--dir', dir, '--set', 'desktop', '--out', out, '--shots', path.join(dir, 'shots'), '--width', '1280', '--height', '900', '--limit', '120'], { stdio: 'pipe' });
    const facts = JSON.parse(fs.readFileSync(out, 'utf8')).store;
    assert.equal(facts.measurement_error, undefined);
    const box = ([x, y], w = CARD.w, h = CARD.h) => [x, y, w, h];
    const spread = await spreads(path.join(dir, facts.shot), { first: box(PLACES.first), loose: box(PLACES.loose), summary: box(PLACES.summary, 100), window: box(PLACES.second), address: box(PLACES.address, 200, 48), again: box(PLACES.again, 300, 60), end: box(PLACES.end, 300, 80) });
    for (const name of ['first', 'loose']) assert.ok(spread[name] < 24, 'the ' + name + ' reviewer card is covered (spread ' + spread[name] + ')');
    for (const name of ['address', 'again']) assert.ok(spread[name] < 24, 'the delivery address is covered (' + name + ', spread ' + spread[name] + ')');
    assert.deepEqual([spread.width, spread.height], [1280, TALL], 'the picture is as long as the page');
    assert.ok(spread.end > 80, 'the end of the page is in the picture (spread ' + spread.end + ')');
    assert.ok(spread.summary > 80, 'the rating summary stays readable (spread ' + spread.summary + ')');
    assert.ok(spread.window > 80, 'the window over the second card stays readable (spread ' + spread.window + ')');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the reference side draws each saved page at the pixel ratio it was saved at, 2 on the desktop and 3 on the phone unless --scales names another, and keeps its picture at the window size', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-layout-test-'));
  try {
    for (const [set, width, height, ratio, extra] of [['desktop', 1280, 900, 2, []], ['phone', 390, 844, 3, []], ['desktop', 1280, 900, 1, ['--scales', 'store=1']]]) {
      const html = '<!doctype html><html><head><title>Store</title><style>#mark{display:none;position:absolute;left:20px;top:100px;width:200px;height:200px;background:#000}@media (resolution: ' + ratio + 'dppx){#mark{display:block}}</style></head><body style="margin:0;height:1200px;background:#fff"><div id="mark"></div></body></html>';
      fs.writeFileSync(path.join(dir, 'dd-store-' + set + '.mhtml'), mhtml(html));
      const out = path.join(dir, set + '.json');
      execFileSync(process.execPath, [TOOL, 'reference', '--dir', dir, '--set', set, '--out', out, '--shots', path.join(dir, 'shots-' + set), '--width', String(width), '--height', String(height), '--limit', '120', ...extra], { stdio: 'pipe' });
      const facts = JSON.parse(fs.readFileSync(out, 'utf8')).store;
      assert.equal(facts.measurement_error, undefined);
      const spread = await spreads(path.join(dir, facts.shot), { mark: [0, 60, 300, 300] });
      assert.ok(spread.mark > 80, 'the ' + set + ' page is drawn at ' + ratio + 'x (spread ' + spread.mark + ')');
      assert.equal(spread.width, width, 'the ' + set + ' picture is ' + width + ' px wide');
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

const REPORTS = [['reference.json', 'report'], ['390/reference.json', '390/report']];

test('each report page shows sixteen pictures, the reference and the Plateway page of all eight pairs, and every one is a file in the report', () => {
  const dir = path.join(__dirname, '..', 'layout');
  for (const [facts, folder] of REPORTS) {
    const html = fs.readFileSync(path.join(dir, folder, 'index.html'), 'utf8');
    const shown = [...html.matchAll(/<img src="([^"]+)"/g)].map(m => m[1]);
    assert.equal(shown.length, 16, folder + ': pictures shown');
    assert.equal(new Set(shown).size, 16, folder + ': different pictures');
    assert.deepEqual([shown.filter(src => src.startsWith('shots/ref-')).length, shown.filter(src => src.startsWith('shots/app-')).length], [8, 8], folder + ': eight of each side');
    assert.ok(!html.includes('no picture'), folder + ': no pane is empty');
    for (const src of shown) assert.ok(fs.readFileSync(path.join(dir, folder, src)).subarray(0, 2).equals(Buffer.from([0xff, 0xd8])), folder + '/' + src + ' is a JPEG');
    assert.deepEqual(fs.readdirSync(path.join(dir, folder, 'shots')).map(name => 'shots/' + name).sort(), [...shown].sort(), folder + ': no other picture is kept');
    assert.equal(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, facts), 'utf8'))).length, 8);
  }
});

test('the saved mode puts each reference picture back from the report, unchanged, under the name its facts give', () => {
  const dir = path.join(__dirname, '..', 'layout'), scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-layout-test-'));
  try {
    for (const [facts, folder] of REPORTS) {
      const shots = path.join(scratch, folder);
      execFileSync(process.execPath, [TOOL, 'saved', '--facts', path.join(dir, facts), '--report', path.join(dir, folder), '--shots', shots], { stdio: 'pipe' });
      const kept = fs.readdirSync(path.join(dir, folder, 'shots')).filter(name => name.startsWith('ref-')).map(name => fs.readFileSync(path.join(dir, folder, 'shots', name)).toString('base64')).sort();
      const names = Object.values(JSON.parse(fs.readFileSync(path.join(dir, facts), 'utf8'))).map(page => path.basename(page.shot)).sort();
      assert.deepEqual(fs.readdirSync(shots).sort(), names, folder);
      assert.deepEqual(names.map(name => fs.readFileSync(path.join(shots, name)).toString('base64')).sort(), kept, folder);
    }
    const empty = path.join(scratch, 'empty');
    fs.mkdirSync(path.join(empty, 'shots'), { recursive: true });
    assert.throws(() => execFileSync(process.execPath, [TOOL, 'saved', '--facts', path.join(dir, 'reference.json'), '--report', empty, '--shots', path.join(scratch, 'none')], { stdio: 'pipe' }), /no saved picture of the reference page home/);
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
});

test('the layout index gives every pair the score the measurement recorded, at both widths', () => {
  const dir = path.join(__dirname, '..', 'layout');
  const scores = file => Object.fromEntries([...fs.readFileSync(path.join(dir, file), 'utf8').matchAll(/^([a-z-]+) +(0\.\d\d)/gm)].map(m => [m[1], m[2]]));
  const desktop = scores('layout-compare.txt'), phone = scores('390/layout-compare.txt');
  const index = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
  const rows = [...index.matchAll(/^\| `([a-z-]+)` \|.*\| (0\.\d\d) \| (0\.\d\d) \|$/gm)];
  assert.equal(rows.length, 8);
  for (const [, pair, wide, narrow] of rows) {
    assert.equal(wide, desktop[pair], pair + ' at 1280');
    assert.equal(narrow, phone[pair], pair + ' at 390');
  }
  const recorded = file => fs.readFileSync(path.join(dir, file), 'utf8').match(/^average (0\.\d\d) over (\d+) page\(s\)/m);
  for (const [file, width] of [['layout-compare.txt', '1280 × 900'], ['390/layout-compare.txt', '390 × 844']]) {
    const [, average, pages] = recorded(file);
    assert.equal(pages, '8', width + ' pages measured');
    assert.ok(index.includes('| ' + width + ' | 8 of 8 | **' + average + '** |'), width + ' average ' + average);
  }
  const evidence = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  const shown = [...evidence.matchAll(/^\| `([a-z-]+)` \|[^|]*\| (0\.\d\d) \| (0\.\d\d) \|/gm)];
  assert.equal(shown.length, 8, 'the evidence index scores eight pairs');
  for (const [, pair, wide, narrow] of shown) {
    assert.equal(wide, desktop[pair], 'the evidence index gives ' + pair + ' at 1280');
    assert.equal(narrow, phone[pair], 'the evidence index gives ' + pair + ' at 390');
  }
  const [, wideAverage] = recorded('layout-compare.txt'), [, narrowAverage] = recorded('390/layout-compare.txt');
  assert.ok(evidence.includes('| **Average** | | **' + wideAverage + '**, pass | **' + narrowAverage + '**, pass | |'), 'the evidence index averages');
  assert.ok(evidence.includes('average **' + wideAverage + '** at 1280 \u00d7 900 and **' + narrowAverage + '**'), 'the evidence index summary line');
});
