"""Mask the street address in the reference pictures of the GUI layout comparison, and keep only file names as URLs.

The reference pages are MHTML captures of the ShiftCare Family Portal (a free trial agency with made-up people). When
the client was entered, ShiftCare's address search turned the made-up address into a street that may exist, so its
pictures cover that text with a black box before they are committed. The facts are measured before masking
(layout_facts.py) and are not changed; the boxes are drawn over the text without moving anything.

  python3 layout_mask_reference.py <reference.json> <directory of the MHTML files> TEXT...

Each page is opened from <directory>/<file name of its url>, every piece of text containing one of TEXT is covered,
and the picture named in its "shot" is written again with the same clip. The url of each page becomes its file name.
"""
import asyncio
import json
import os
import sys

REF, MHTML_DIR, NEEDLES = sys.argv[1], sys.argv[2], sys.argv[3:]
COVER = r"""needles => {
  const hits = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!needles.some(n => t.textContent.includes(n))) continue;
    const range = document.createRange(); range.selectNodeContents(t);
    for (const r of range.getClientRects()) {
      const box = document.createElement('div');
      Object.assign(box.style, {position: 'absolute', left: (r.left + scrollX - 2) + 'px', top: (r.top + scrollY - 1) + 'px',
        width: (r.width + 4) + 'px', height: (r.height + 2) + 'px', background: '#000', zIndex: 2147483647});
      document.body.appendChild(box); hits.push(1);
    }
  }
  return hits.length;
}"""


async def main():
    from playwright.async_api import async_playwright
    ref = json.load(open(REF))
    base = os.path.dirname(os.path.abspath(REF))
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        for name, f in ref.items():
            file = os.path.basename(f['url'].split('file://')[-1])
            f['url'] = file
            if 'shot' not in f:
                continue
            page = await browser.new_page(viewport={'width': f['viewport'], 'height': 900}, device_scale_factor=1)
            await page.goto('file://' + os.path.join(os.path.abspath(MHTML_DIR), file), wait_until='domcontentloaded')
            await page.wait_for_timeout(1200)
            n = await page.evaluate(COVER, NEEDLES)
            await page.screenshot(path=os.path.join(base, f['shot']), full_page=True, type='jpeg', quality=70,
                                  clip={'x': 0, 'y': 0, 'width': f['viewport'], 'height': min(2400, f['scroll_h'])})
            print(f'{name}: {file}, {n} text boxes covered', flush=True)
            await page.close()
        await browser.close()
    json.dump(ref, open(REF, 'w'), indent=1)


asyncio.run(main())
