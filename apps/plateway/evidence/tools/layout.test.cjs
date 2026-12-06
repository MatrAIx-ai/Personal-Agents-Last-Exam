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
const PLACES = { first: [400, 900], second: [720, 900], loose: [400, 1200], summary: [290, 900] };

const card = (name, count, extra = '') => '<div style="width:300px;height:160px;background:#fff;color:#111;font:16px sans-serif' + extra + '"><div style="width:40px;height:40px;border-radius:20px;background:#c22"></div><b>' + name + '</b><div>' + count + ' contributions</div><p>The noodles were great and arrived hot. I would order again.</p></div>';
const PAGE = '<!doctype html><html><head><title>Store</title></head><body style="margin:0;height:1600px;background:#fff">'
  + '<header style="position:absolute;left:0;top:0;width:1280px;height:64px;background:#fafafa;border-bottom:1px solid #ddd">Example store</header>'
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
      const out = { width: image.naturalWidth };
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

test('the reference side covers customer reviewer cards before its picture, also behind a window, and keeps the rest', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-layout-test-'));
  try {
    fs.writeFileSync(path.join(dir, 'dd-store-desktop.mhtml'), mhtml(PAGE));
    const out = path.join(dir, 'reference.json');
    execFileSync(process.execPath, [TOOL, 'reference', '--dir', dir, '--set', 'desktop', '--out', out, '--shots', path.join(dir, 'shots'), '--width', '1280', '--height', '900', '--limit', '120'], { stdio: 'pipe' });
    const facts = JSON.parse(fs.readFileSync(out, 'utf8')).store;
    assert.equal(facts.measurement_error, undefined);
    const box = ([x, y], w = CARD.w, h = CARD.h) => [x, y, w, h];
    const spread = await spreads(path.join(dir, facts.shot), { first: box(PLACES.first), loose: box(PLACES.loose), summary: box(PLACES.summary, 100), window: box(PLACES.second) });
    for (const name of ['first', 'loose']) assert.ok(spread[name] < 24, 'the ' + name + ' reviewer card is covered (spread ' + spread[name] + ')');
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
