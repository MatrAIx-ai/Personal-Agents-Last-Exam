#!/usr/bin/env python3
"""Blur the ESPN app screenshots for publication, at phone width (the ESPN app's screens are references beside
Tallyhorn's screens, not layout pairs: the skill measures web pages only).

    python3 blur-app.py SCREENSHOT_DIR OUT_DIR

SCREENSHOT_DIR holds the contributor's iPhone screenshots (outside the repository; they are never committed). For each
file named in app-blur.json, beside this script, the picture is drawn at 466 px wide (the phone's width in points; 932
pixels at 2x; a landscape screenshot, such as one taken through iPhone Mirroring, is drawn at the same width) and each
rectangle listed for it is blurred with the same treatment as the reference pages, blur(10px) (drawn on a canvas,
scaled to the drawn size). It covers the screen behind each sheet, account data (a followed team), the contributor's
location (the watch region) and third-party artwork (team and channel logos). Interface text and the per-game
broadcasters stay readable. The result is OUT_DIR/reference-app-<name>.jpg (JPEG, quality 70). Each output is also
checked by eye, whole and zoomed.
"""
import asyncio, base64, json, os, struct, sys
from pathlib import Path
from playwright.async_api import async_playwright

WIDTH, SCALE = 466, 2


async def main(src, out):
    rects = {k: v for k, v in json.load(open(Path(__file__).with_name("app-blur.json"))).items() if not k.startswith("_")}
    os.makedirs(out, exist_ok=True)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        for name, boxes in rects.items():
            path = Path(src, name)
            if not path.exists():
                sys.exit(f"missing {path}")
            data = path.read_bytes()
            if data[:8] != b"\x89PNG\r\n\x1a\n":
                sys.exit(f"{path} is not a PNG")
            w, h = struct.unpack(">II", data[16:24])  # the PNG header's width and height
            src_uri = "data:image/png;base64," + base64.b64encode(data).decode()
            page = await browser.new_page()
            # Drawn on a canvas at phone width (WIDTH points at SCALE pixels each); each rectangle is redrawn through
            # blur(10px) at that scale and clipped to the rectangle. The canvas is saved as JPEG, quality 70.
            jpeg = await page.evaluate("""async ([uri, w, h, width, scale, boxes]) => {
              const img = new Image(); img.src = uri; await img.decode();
              const W = width * scale, H = Math.round(h * W / w), k = W / w, c = document.createElement('canvas');
              c.width = W; c.height = H; const ctx = c.getContext('2d');
              ctx.drawImage(img, 0, 0, W, H);
              for (const [x0, y0, x1, y1] of boxes) {
                ctx.save(); ctx.beginPath(); ctx.rect(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k); ctx.clip();
                ctx.filter = 'blur(' + (10 * scale) + 'px)'; ctx.drawImage(img, 0, 0, W, H); ctx.restore();
              }
              return c.toDataURL('image/jpeg', 0.7);
            }""", [src_uri, w, h, WIDTH, SCALE, list(boxes.values())])
            dst = Path(out, "reference-app-" + name.removeprefix("espn-app-").removesuffix(".png") + ".jpg")
            dst.write_bytes(base64.b64decode(jpeg.split(",", 1)[1]))
            await page.close()
            print(f"{dst.name}: {len(boxes)} areas blurred: {', '.join(boxes)}")
        await browser.close()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    asyncio.run(main(*sys.argv[1:]))
