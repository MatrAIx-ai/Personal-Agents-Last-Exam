'use strict';
// Waits until every picture of the page is on screen before a screenshot or a count: the grid loads
// pictures as tiles come near the window (lazy loading), and album covers are read when they come near,
// so a full-page screenshot taken at once would show tiles still waiting for their picture.
// settle(page) scrolls the window, and every scroll box of the open dialog (or of the page when no dialog
// is open), from top to bottom and back, then waits until each <img> is complete with a non-zero natural
// size, and returns what it counted in that scope:
//   {tiles, decoded, failed, waiting}
// tiles: picture boxes shown on the page (.fs-media that is rendered and inside the window's width, so not in
// the closed phone drawer; the "New album" plus sign and the cover of an album with no items are not picture boxes);
// decoded: picture boxes holding a decoded <img>; failed: boxes whose picture request failed;
// waiting: picture boxes without a picture (a record that has none, or one not loaded in time).
// minTiles: wait (up to the timeout) for at least this many picture boxes, for a view drawn in two steps.
// Used by tests/web-browser.cjs, scripts/capture-workflows.cjs; scripts/layout_states.py does the same.
const SCOPE = () => document.querySelector('dialog.fs-dialog[open]') || document.querySelector('dialog.fs-viewer[open]') || document;

async function settle(page, {timeout = 30000, minTiles = 0} = {}) {
  await page.evaluate(async scopeSource => {
    const scope = (0, eval)('(' + scopeSource + ')')();
    const pause = ms => new Promise(r => setTimeout(r, ms));
    const boxes = [...(scope === document ? [document.scrollingElement] : []),
      ...[...(scope === document ? [] : [scope]), ...scope.querySelectorAll('*')].filter(n => n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY))];
    for (const box of boxes) {
      const step = Math.max(200, Math.floor((box === document.scrollingElement ? innerHeight : box.clientHeight) * 0.8));
      for (let y = 0; y < box.scrollHeight; y += step) { box.scrollTop = y; await pause(40); }
      box.scrollTop = box.scrollHeight; await pause(80);
    }
    for (const box of boxes) box.scrollTop = 0;
  }, SCOPE.toString());
  // Covers arrive after an MCP read; give them, and every started image, time to finish.
  const end = Date.now() + timeout;
  let r;
  for (;;) {
    r = await count(page);
    if ((r.tiles >= minTiles && r.decoded + r.failed === r.tiles && r.pendingImages === 0) || Date.now() > end) break;
    await page.waitForTimeout(150);
  }
  delete r.pendingImages;
  return r;
}
function count(page) {
  return page.evaluate(scopeSource => {
    const scope = (0, eval)('(' + scopeSource + ')')();
    const boxes = [...scope.querySelectorAll('.fs-media')].filter(b => !b.classList.contains('fs-plus') && b.dataset.empty !== 'true' && b.checkVisibility({checkVisibilityCSS: true}) && (r => r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth)(b.getBoundingClientRect()));
    const ok = img => img.complete && img.naturalWidth > 0;
    const decoded = boxes.filter(b => { const img = b.querySelector('img'); return img && ok(img); }).length;
    const failed = boxes.filter(b => b.dataset.failed === 'true').length;
    const pendingImages = boxes.filter(b => { const img = b.querySelector('img'); return img && !img.complete; }).length;
    return {tiles: boxes.length, decoded, failed, waiting: boxes.length - decoded - failed, pendingImages};
  }, SCOPE.toString());
}
module.exports = {settle};
