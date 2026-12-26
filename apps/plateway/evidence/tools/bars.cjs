'use strict';

const move = height => {
  const down = Math.round(height) - innerHeight;
  if (down <= 0) return 0;
  const bars = [...document.querySelectorAll('body *')].filter(node => {
    if (getComputedStyle(node).position !== 'fixed' || node.closest('dialog') || !node.getClientRects().length || getComputedStyle(node).visibility === 'hidden') return false;
    const box = node.getBoundingClientRect();
    return box.height > 0 && Math.abs(box.bottom - innerHeight) < 1 && box.top > innerHeight / 2 && box.width >= document.documentElement.clientWidth - 1;
  });
  for (const bar of bars) {
    bar.dataset.pictureStyle = bar.getAttribute('style') ?? '';
    bar.style.translate = '0 ' + down + 'px';
  }
  return bars.length;
};

const back = () => {
  for (const bar of document.querySelectorAll('[data-picture-style]')) {
    if (bar.dataset.pictureStyle) bar.setAttribute('style', bar.dataset.pictureStyle);
    else bar.removeAttribute('style');
    delete bar.dataset.pictureStyle;
  }
};

async function withBarsAtEnd(page, height, take) {
  const bars = await page.evaluate(move, height);
  try { return await take(bars); }
  finally { await page.evaluate(back); }
}

module.exports = { withBarsAtEnd };
