#!/usr/bin/env python3
"""Make the Google News reference pictures of this evidence index. From the repository root, with Playwright 1.56 and
Google Chrome (the same Python as the layout run):

    python3 docs/validation/dayline/evidence/references.py

Every reference picture gets the blur of the layout run, imported from
apps/dayline/evidence/layout/capture/prepare_reference.py: each area is shrunk 16 times, scaled back up and given a
24 px Gaussian blur, and the picture is saved as JPEG at quality 0.8.

1. The five side-by-side references of 2026-12-02 (reference-w1-01, reference-w1-02, reference-w3-01, reference-w3-02,
   reference-w3-05) are the top 1360x900 of the layout run's reference pictures (apps/dayline/evidence/layout/shots-ref/
   and saved-empty/shots-ref/): the saved Google News pages as Chrome rendered them, which prepare_reference.py has
   already blurred (the account, other people's posts, bylines and the journalists named in the open menu, news
   photos, the contributor's saved stories). This is the viewport of Dayline's screenshots.
2. The two older captures of 2026-11-30 (reference-w3-03 and reference-w3-04, 1360x706, taken by hand: Remove and its
   notice, which no saved page holds) are read from commit 4c4cbba, where they were first published, and blurred over
   the rectangles in OLDER: the account avatar, and the saved story (its photo, outlet, headline, time and byline: the
   contributor's saved item and third-party content). The controls, the tooltip and the notice stay readable.
"""
import asyncio, base64, os, subprocess, sys
from playwright.async_api import async_playwright

ROOT = os.getcwd()
sys.dont_write_bytecode = True  # import without writing __pycache__ into the App package
sys.path.insert(0, os.path.join(ROOT, "apps/dayline/evidence/layout/capture"))
from prepare_reference import BLUR, BLUR_PX, SHRINK, QUALITY  # noqa: E402  the layout run's one treatment

OUT = os.path.join(ROOT, "docs/validation/dayline/evidence")
LAYOUT = os.path.join(ROOT, "apps/dayline/evidence/layout")
TOP = {  # reference picture: the layout run's picture (folder, pair) cut to the top 1360x900
    "reference-w1-01.jpg": ("shots-ref", "section"),
    "reference-w1-02.jpg": ("shots-ref", "full-coverage"),
    "reference-w3-01.jpg": ("shots-ref", "save-menu"),
    "reference-w3-02.jpg": ("shots-ref", "saved"),
    "reference-w3-05.jpg": ("saved-empty/shots-ref", "saved-empty"),
}
AVATAR = {"x": 1298, "y": 4, "w": 56, "h": 56}
TEXT = {"x": 140, "y": 226, "w": 225, "h": 140}        # its outlet, headline, time and byline
PHOTO = {"x": 376, "y": 226, "w": 112, "h": 112}       # its photo, above the story's controls
OLDER = {  # older capture: rectangles in its pixels (1360x706)
    "reference-w3-03.jpg": [AVATAR, TEXT, PHOTO],
    "reference-w3-04.jpg": [AVATAR, TEXT, PHOTO],
}
CROP = r"""async ([src, w, h, quality]) => {
  const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h, 0, 0, w, h);
  return c.toDataURL('image/jpeg', quality);
}"""


def data_url(raw):
    return "data:image/jpeg;base64," + base64.b64encode(raw).decode()


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        page = await browser.new_page()
        for out, (folder, pair) in TOP.items():
            shots = os.path.join(LAYOUT, folder)
            shot = next(f for f in sorted(os.listdir(shots)) if f.startswith(pair + "-"))
            url = await page.evaluate(CROP, [data_url(open(os.path.join(shots, shot), "rb").read()), 1360, 900, QUALITY])
            open(os.path.join(OUT, out), "wb").write(base64.b64decode(url.split(",", 1)[1]))
            print(out, "top 1360x900 of", folder + "/" + shot)
        for out, rects in OLDER.items():
            raw = subprocess.run(["git", "show", "4c4cbba:docs/validation/dayline/evidence/" + out], check=True, capture_output=True).stdout
            url = await page.evaluate(BLUR, [data_url(raw), rects, BLUR_PX, SHRINK, QUALITY])
            open(os.path.join(OUT, out), "wb").write(base64.b64decode(url.split(",", 1)[1]))
            print(out, "older capture of 4c4cbba,", len(rects), "areas blurred")
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
