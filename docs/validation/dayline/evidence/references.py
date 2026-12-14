#!/usr/bin/env python3
"""Make the Google News reference pictures of this evidence index. From the repository root, with Playwright 1.56 and
Google Chrome (the same Python as the layout run):

    MHTML=/path/to/mhtml-folder python3 docs/validation/dayline/evidence/references.py [NAME.jpg ...]

With names, only those reference pictures are made.

Every reference picture gets the blur of the layout run, imported from
apps/dayline/evidence/layout/capture/prepare_reference.py: each area is shrunk 16 times, scaled back up and given a
24 px Gaussian blur, and the picture is saved as JPEG at quality 0.8.

1. Ten references are the top of the layout run's reference pictures (apps/dayline/evidence/layout/shots-ref/,
   phone/shots-ref/, saved-empty/shots-ref/ and real-news/phone/shots-ref/), at the viewport of Dayline's screenshots:
   1360x900 for the desktop pages and 390x844 for the phone pages. The Home page at phone width (reference-r5-01) was
   saved on 2026-12-14 in Google Chrome's DevTools device mode (iPhone 16 preset). They are the Google News pages saved by hand in the contributor's Brave
   browser (Chromium), as installed Google Chrome rendered them, which prepare_reference.py has already blurred (the
   account, other people's posts, bylines and the journalists named in an open menu, news photos, the contributor's
   saved stories).
2. Two references show the notice after removing a saved story, which no saved page holds: screenshots taken by hand
   on 2026-12-03 in the same account and browser, right after a removal, on the desktop page and in the DevTools device
   toolbar (iPhone 16 Pro Max, 440x956). They are read from the folder of saved pages (MHTML, kept outside the
   repository), cut to the page's viewport (NOTICES: the browser's tabs, address and bookmarks bars, DevTools, the
   desktop and the Dock are left out, and so are the desktop window's scroll bar and rounded corners), scaled to CSS
   pixels, and blurred over the rectangles listed there: the account
   avatar, and the contributor's saved stories (their photos, outlets, headlines, times and bylines). The page's
   interface and the notice stay readable.
"""
import asyncio, base64, os, re, sys
from playwright.async_api import async_playwright

ROOT = os.getcwd()
sys.dont_write_bytecode = True  # import without writing __pycache__ into the App package
sys.path.insert(0, os.path.join(ROOT, "apps/dayline/evidence/layout/capture"))
from prepare_reference import BLUR, BLUR_PX, SHRINK, QUALITY  # noqa: E402  the layout run's one treatment

OUT = os.path.join(ROOT, "docs/validation/dayline/evidence")
LAYOUT = os.path.join(ROOT, "apps/dayline/evidence/layout")
TOP = {  # reference picture: the layout run's picture (folder, pair), cut to the top of the given size
    "reference-w1-01.jpg": ("shots-ref", "section", 1360, 900),
    "reference-w1-02.jpg": ("shots-ref", "full-coverage", 1360, 900),
    "reference-w3-01.jpg": ("phone/shots-ref", "save-menu", 390, 844),
    "reference-w3-02.jpg": ("shots-ref", "saved", 1360, 900),
    "reference-w3-05.jpg": ("saved-empty/shots-ref", "saved-empty", 1360, 900),
    "reference-w3-06.jpg": ("shots-ref", "saved-after-remove", 1360, 900),
    "reference-m1-01.jpg": ("phone/shots-ref", "section", 390, 844),
    "reference-m1-02.jpg": ("phone/shots-ref", "saved", 390, 844),
    "reference-w8-01.jpg": ("shots-ref", "home", 1360, 900),
    "reference-r5-01.jpg": ("real-news/phone/shots-ref", "home", 390, 844),
}
NOTICES = {  # reference picture: (screenshot in MHTML/2026-12-03/, the page's viewport in its pixels, areas in CSS pixels)
    "reference-w3-03.jpg": ("remove-notice-desktop.png", {"x": 32, "y": 290, "w": 4528, "h": 2380}, [
        {"x": 2187, "y": 0, "w": 77, "h": 70},     # the account avatar
        {"x": 557, "y": 196, "w": 1140, "h": 460},  # the saved stories
    ]),
    "reference-w3-04.jpg": ("remove-notice-phone.png", {"x": 1255, "y": 424, "w": 880, "h": 1912}, [
        {"x": 376, "y": 0, "w": 64, "h": 62},      # the account avatar
        {"x": 8, "y": 128, "w": 424, "h": 764},    # the saved stories, down to the notice's top edge
    ]),
}
CROP = r"""async ([src, x, y, w, h, scale, quality]) => {
  const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
  return c.toDataURL(scale === 1 ? 'image/jpeg' : 'image/png', quality);
}"""


def data_url(raw, kind="jpeg"):
    return "data:image/" + kind + ";base64," + base64.b64encode(raw).decode()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        page = await browser.new_page()
        only = set(sys.argv[1:])
        for out, (folder, pair, w, h) in TOP.items():
            if only and out not in only:
                continue
            shots = os.path.join(LAYOUT, folder)
            shot = next(f for f in sorted(os.listdir(shots)) if re.fullmatch(re.escape(pair) + r"-[0-9a-f]{64}\.jpg", f))
            url = await page.evaluate(CROP, [data_url(open(os.path.join(shots, shot), "rb").read()), 0, 0, w, h, 1, QUALITY])
            open(os.path.join(OUT, out), "wb").write(base64.b64decode(url.split(",", 1)[1]))
            print(out, "top %dx%d of" % (w, h), folder + "/" + shot)
        mhtml = os.environ.get("MHTML")
        for out, (name, view, rects) in NOTICES.items():
            if only and out not in only:
                continue
            if not mhtml:
                print(out, "kept: set MHTML to rebuild it from", name)
                continue
            raw = open(os.path.join(mhtml, "2026-12-03", name), "rb").read()
            cut = await page.evaluate(CROP, [data_url(raw, "png"), view["x"], view["y"], view["w"], view["h"], 0.5, QUALITY])
            url = await page.evaluate(BLUR, [cut, rects, BLUR_PX, SHRINK, QUALITY])
            open(os.path.join(OUT, out), "wb").write(base64.b64decode(url.split(",", 1)[1]))
            print(out, "the page's viewport of", name, "at CSS pixels,", len(rects), "areas blurred")
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
