'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { withBarsAtEnd } = require('./bars.cjs');

const PAGE = '<!doctype html><html><head><title>Phone page</title></head><body style="margin:0;background:#fff">'
  + '<header style="position:fixed;inset:0 0 auto;height:50px;background:rgb(0,0,255)"></header>'
  + '<main style="height:2000px;padding-bottom:60px"></main>'
  + '<div class="list" style="position:fixed;left:20px;bottom:120px;width:200px;height:200px;background:rgb(255,255,0)"></div>'
  + '<nav style="position:fixed;inset:auto 0 0;height:60px;background:rgb(255,0,0)"></nav></body></html>';
const COLOURS = { '255,0,0': 'tabs', '0,0,255': 'top bar', '255,255,0': 'list', '255,255,255': 'page' };

async function coloursAt(page, bytes, places) {
  const found = await page.evaluate(async ({ src, places }) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const g = canvas.getContext('2d');
    g.drawImage(image, 0, 0);
    return { height: canvas.height, colours: places.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3).join()) };
  }, { src: 'data:image/png;base64,' + bytes.toString('base64'), places });
  return { height: found.height, seen: found.colours.map(colour => COLOURS[colour] ?? colour) };
}

test('a picture of a page longer than a phone screen has the bar of the bottom of the screen at its end, not across its middle', async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), reader = await browser.newPage();
    await page.setContent(PAGE);
    const middle = [300, 820], places = [[200, 25], [100, 600], middle, [200, 1200]];
    const before = await coloursAt(reader, await page.screenshot({ fullPage: true }), places);
    assert.deepEqual(before, { height: 2060, seen: ['top bar', 'list', 'tabs', 'page'] });
    const full = await withBarsAtEnd(page, 2060, async bars => { assert.equal(bars, 1); return page.screenshot({ fullPage: true }); });
    assert.deepEqual(await coloursAt(reader, full, [...places, [200, 1990], [200, 2030]]), { height: 2060, seen: ['top bar', 'list', 'page', 'page', 'page', 'tabs'] });
    const top = await withBarsAtEnd(page, 1500, () => page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: 390, height: 1500 } }));
    assert.deepEqual(await coloursAt(reader, top, [middle, [200, 1430], [200, 1470]]), { height: 1500, seen: ['page', 'page', 'tabs'] });
    assert.deepEqual(await coloursAt(reader, await page.screenshot(), [middle]), { height: 844, seen: ['tabs'] });
    assert.equal(await page.locator('nav').getAttribute('style'), 'position:fixed;inset:auto 0 0;height:60px;background:rgb(255,0,0)');
    await assert.rejects(withBarsAtEnd(page, 2060, async () => { throw Error('no picture'); }), /no picture/);
    assert.deepEqual(await coloursAt(reader, await page.screenshot(), [middle]), { height: 844, seen: ['tabs'] });
  } finally { await browser.close(); }
});
