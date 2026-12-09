'use strict';

// Pixelates personal details in third-party reference pictures before they are kept as review
// evidence: the visitor location a site shows in its header (a ZIP code derived from the
// capturing network) and photographs of real customers or staff (review faces, contact
// portraits). Detection reads the live page's DOM; pixelation runs in a local browser canvas,
// so no image library is needed. Marketing photography and the vendor's own App Store images
// are left as published.
//
//   node tests/redact.cjs FILE x,y,w,h[,reason] [...]     pixelate explicit boxes in FILE

const fs = require('node:fs');
const path = require('node:path');

// Boxes of sensitive elements. `page` coordinates suit a full-page shot from the top;
// `viewport` coordinates suit a screenshot of the current viewport.
const FIND = `(coords) => {
  const out = [];
  const visible = n => { const r = n.getBoundingClientRect(), s = getComputedStyle(n);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
  const box = (n, reason, pad, padLeft) => { const r = n.getBoundingClientRect(); const dy = coords === 'page' ? scrollY : 0;
    out.push({reason, x: Math.max(0, Math.floor(r.left - padLeft)), y: Math.max(0, Math.floor(r.top + dy - pad)),
      w: Math.ceil(r.width + pad + padLeft), h: Math.ceil(r.height + 2 * pad)}); };
  // A location shown in the site header: a leaf whose whole text is a US ZIP code, near the top.
  for (const n of document.querySelectorAll('body *')) {
    if (n.children.length || !/^\\s*\\d{5}(-\\d{4})?\\s*$/.test(n.textContent) || !visible(n)) continue;
    const top = n.getBoundingClientRect().top + (coords === 'page' ? scrollY : 0);
    if (top < 200) box(n, 'visitor location (ZIP code)', 6, 24);
  }
  // Photographs of people: images described as faces or customers, and small round portraits.
  for (const n of document.querySelectorAll('img')) {
    if (!visible(n)) continue;
    const r = n.getBoundingClientRect(), s = getComputedStyle(n), src = n.currentSrc || n.src || '';
    const described = /face|customer|review|avatar|portrait|headshot|staff|team/i.test(n.alt + ' ' + n.className);
    const round = /50%/.test(s.borderRadius) || parseFloat(s.borderRadius) >= Math.min(r.width, r.height) * 0.4;
    const portrait = round && r.width >= 24 && r.width <= 160 && r.height >= 24 && r.height <= 160 && !/\\.svg|image\\/svg/i.test(src);
    if (described || portrait) box(n, 'photo of a real person', 4, 4);
  }
  return out;
}`;

async function findSensitive(page, coords = 'page') {
  return page.evaluate(`(${FIND})(${JSON.stringify(coords)})`);
}

// Mosaic each box in the picture (blocks of at least 12 px, a quarter of the box's short side
// for larger boxes) and write the file back in its own format.
async function pixelate(browser, file, boxes) {
  if (!boxes.length) return;
  const type = /\.png$/i.test(file) ? 'image/png' : 'image/jpeg';
  const page = await browser.newPage();
  try {
    const data = await page.evaluate(async ({bytes, type, boxes}) => {
      const img = new Image();
      img.src = 'data:' + type + ';base64,' + bytes;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext('2d', {willReadFrequently: true});
      g.drawImage(img, 0, 0);
      for (const b of boxes) {
        const x = Math.max(0, b.x), y = Math.max(0, b.y);
        const w = Math.min(c.width - x, b.w), h = Math.min(c.height - y, b.h);
        if (w <= 0 || h <= 0) continue;
        const block = Math.max(12, Math.round(Math.min(w, h) / 4));
        for (let by = y; by < y + h; by += block) for (let bx = x; bx < x + w; bx += block) {
          const bw = Math.min(block, x + w - bx), bh = Math.min(block, y + h - by);
          const d = g.getImageData(bx, by, bw, bh).data;
          let r = 0, gr = 0, bl = 0;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; bl += d[i + 2]; }
          const n = d.length / 4;
          g.fillStyle = 'rgb(' + Math.round(r / n) + ',' + Math.round(gr / n) + ',' + Math.round(bl / n) + ')';
          g.fillRect(bx, by, bw, bh);
        }
      }
      return c.toDataURL(type, 0.8).split(',')[1];
    }, {bytes: fs.readFileSync(file).toString('base64'), type, boxes});
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  } finally {
    await page.close();
  }
}

module.exports = {findSensitive, pixelate};

if (require.main === module) {
  const [file, ...specs] = process.argv.slice(2);
  if (!file || !specs.length) { console.error('Usage: node tests/redact.cjs FILE x,y,w,h[,reason] ...'); process.exit(2); }
  const boxes = specs.map(s => { const [x, y, w, h, ...reason] = s.split(','); return {x: +x, y: +y, w: +w, h: +h, reason: reason.join(',') || 'redacted'}; });
  const repo = path.resolve(__dirname, '../../..');
  const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
  (async () => {
    const browser = await chromium.launch();
    try { await pixelate(browser, path.resolve(file), boxes); } finally { await browser.close(); }
    console.log('pixelated ' + boxes.length + ' box(es) in ' + file);
  })().catch(e => { console.error(e); process.exitCode = 1; });
}
