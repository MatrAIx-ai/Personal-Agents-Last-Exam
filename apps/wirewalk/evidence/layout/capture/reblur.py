#!/usr/bin/env python3
"""Blur the two older X captures that stay in the GUI evidence index to the blur rule of the layout README.

    python3 apps/wirewalk/evidence/layout/capture/reblur.py SRC_DIR OUT_DIR

The two pictures show X's "Added to your Bookmarks" and "Removed from your Bookmarks" confirmations, which vanish
after a few seconds, so no saved page holds them and they cannot be taken again from the saved pages as the other
references are. They were captured by hand on 2026-11-30 at 1360 x 706, with people, posts, media and the account
row already blurred in the page. What was left readable that the rule blurs: the right-hand panels' contents (a live
audio room's host and title, and news chosen for the account's region). This script blurs those regions at 9 px,
the treatment publish.py gives the right-hand panels, and leaves X's own panel headings readable.

SRC_DIR holds the captures as first committed (`git show db99de4:docs/validation/wirewalk/evidence/<name>`);
OUT_DIR receives the blurred pictures under the same names.
"""
import asyncio
import base64
import os
import sys

from playwright.async_api import async_playwright

SIZE = (1360, 706)
REGIONS = {  # x, y, width, height in the 1360 x 706 picture: the contents under each right-hand panel's heading
    "reference-w3-01.jpg": [(956, 400, 346, 92),    # "Live on X": the room's host and title
                            (956, 560, 346, 146)],  # "Today's News": the stories, to the picture's bottom
    "reference-w3-03.jpg": [(956, 112, 346, 92)],   # "Live on X": the room's host and title
}


async def main(src, out):
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", headless=True)
        page = await browser.new_page(viewport={"width": SIZE[0], "height": SIZE[1]}, device_scale_factor=1)
        for name, regions in REGIONS.items():
            data = base64.b64encode(open(os.path.join(src, name), "rb").read()).decode()
            cover = "".join(f'<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;'
                            f'backdrop-filter:blur(9px)"></div>' for x, y, w, h in regions)
            await page.set_content(f'<body style="margin:0"><div style="position:relative;width:{SIZE[0]}px;'
                                   f'height:{SIZE[1]}px"><img src="data:image/jpeg;base64,{data}" '
                                   f'style="display:block">{cover}</div></body>')
            await page.wait_for_function("document.images[0].complete && document.images[0].naturalWidth > 0")
            size = await page.evaluate("[document.images[0].naturalWidth, document.images[0].naturalHeight]")
            if tuple(size) != SIZE:
                raise SystemExit(f"{name}: {size[0]} x {size[1]}, expected {SIZE[0]} x {SIZE[1]}")
            await page.screenshot(path=os.path.join(out, name), type="jpeg", quality=80,
                                  clip={"x": 0, "y": 0, "width": SIZE[0], "height": SIZE[1]})
        await browser.close()
    print("blurred", ", ".join(REGIONS))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    asyncio.run(main(sys.argv[1], sys.argv[2]))
