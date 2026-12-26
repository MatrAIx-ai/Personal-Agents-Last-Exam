"""Every picture a measured page shows is loaded and decoded before the page is measured and photographed.

Taken from Porchswap's evidence tools. A page that loads its pictures only when they come near the window, measured
and photographed as it first opens, shows empty boxes further down. ready() scrolls the window down to the depth
the picture covers and back, then waits until every picture box above that depth holds a decoded <img>. A box that
never does stops the measurement of that page with "a picture box without a decoded picture", so that no report
picture can show an empty tile.
"""
import json

# Scrolls the window down to DEPTH (or the end of the page) and back to the top, a window at a time.
SCROLL = r"""async (depth) => {
  const pause = ms => new Promise(done => setTimeout(done, ms));
  const end = Math.min(depth, document.documentElement.scrollHeight);
  const step = Math.max(200, Math.floor(innerHeight * 0.8));
  for (let y = 0; y < end; y += step) { scrollTo(0, y); await pause(150); }
  scrollTo(0, end); await pause(250);
  scrollTo(0, 0); await pause(150);
}"""

# The picture boxes (BOXES, a CSS selector) and the pictures above DEPTH and within the window's width (what the picture
# of the page shows; a carousel's further slides lie beside it), and how many of them are not ready yet. A box is ready
# when it is, or holds, an <img> that has loaded and has a width; any other shown picture must be loaded too.
STATE = r"""([depth, boxes]) => {
  const shown = n => { const r = n.getBoundingClientRect(), c = getComputedStyle(n); return r.width >= 24 && r.height >= 24 && r.top + scrollY < depth && r.right > 0 && r.left < innerWidth && c.visibility !== 'hidden' && c.display !== 'none'; };
  const ok = img => img.complete && img.naturalWidth > 0;
  const all = [...document.querySelectorAll(boxes)].filter(shown);
  const empty = all.filter(b => { const img = b.matches('img') ? b : b.querySelector('img'); return !img || !ok(img); });
  const images = [...document.images].filter(shown);
  const waiting = images.filter(img => !ok(img));
  const first = empty[0] || waiting[0];
  return { boxes: all.length, images: images.length, empty: empty.length, waiting: waiting.length,
           first: first ? first.outerHTML.replace(/\s+/g, ' ').slice(0, 200) : null };
}"""

# Decodes every loaded picture above DEPTH, so that none is painted late.
DECODE = r"""async (depth) => {
  const imgs = [...document.images].filter(img => { const r = img.getBoundingClientRect(); return img.complete && img.naturalWidth > 0 && r.top + scrollY < depth && r.right > 0 && r.left < innerWidth; });
  await Promise.all(imgs.map(img => img.decode().catch(() => null)));
  return imgs.length;
}"""


async def ready(page, depth, boxes, timeout_ms=30000):
    """Scroll through and wait; returns {boxes, images, ...}, or raises when a picture box is still empty."""
    await page.evaluate(SCROLL, depth)
    waited = 0
    while True:
        state = await page.evaluate(STATE, [depth, boxes])
        if not state['empty'] and not state['waiting']:
            break
        if waited >= timeout_ms:
            raise RuntimeError('a picture box without a decoded picture: ' + json.dumps(state))
        if waited and waited % 5000 == 0:
            await page.evaluate(SCROLL, depth)   # a tile that missed the first pass
        await page.wait_for_timeout(250)
        waited += 250
    state['decoded'] = await page.evaluate(DECODE, depth)
    return {k: state[k] for k in ('boxes', 'images', 'decoded')}


# A page saved as MHTML is shown with its scripts switched off, and its timers never fire, so the scrolling above (which
# pauses with setTimeout) would wait for ever. For such a page the window is scrolled from here, a step at a time.
async def ready_static(page, depth, timeout_ms=30000):
    """ready() for a page whose own timers do not run (an MHTML file); returns {boxes, images, decoded}."""
    end = min(depth, await page.evaluate('document.documentElement.scrollHeight'))
    step = max(200, int(await page.evaluate('innerHeight') * 0.8))
    for y in list(range(0, end, step)) + [end, 0]:
        await page.evaluate('y => scrollTo(0, y)', y)
        await page.wait_for_timeout(150)
    waited = 0
    while True:
        state = await page.evaluate(STATE, [depth, 'img'])
        if not state['waiting']:
            break
        if waited >= timeout_ms:
            raise RuntimeError('a picture that never loaded: ' + json.dumps(state))
        await page.wait_for_timeout(250)
        waited += 250
    return {'boxes': state['boxes'], 'images': state['images'], 'decoded': state['images']}
