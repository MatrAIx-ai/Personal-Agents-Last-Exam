#!/usr/bin/env python3
"""Make the Google News reference facts and pictures publishable, after layout_facts.py has measured them.

    python3 prepare_reference.py MHTML_DIRS REGIONS.json REFERENCE.json [REFERENCE.json ...]

MHTML_DIRS is one folder, or several joined by ":", searched in order for each saved file.

The reference pages are MHTML files saved by hand, signed in, in the contributor's Brave browser (Chromium), and the phone Home
page in Google Chrome's DevTools device mode (iPhone 16 preset). They are never
published. This script does three things, and nothing else, so the facts stay exactly as layout_facts.py measured:

1. It opens each MHTML again in installed Chrome at the measured viewport (1360x900, or 390x844 for the phone pages)
   and finds what must not be published:
   - the Google account button and avatar in the header, on every page;
   - on Full Coverage, the "Posts on X" block: other people's names, handles, avatars and post text;
   - every journalist's byline ("By ..."), and the open menu's items that name a byline's journalist ("Go to ...");
   - every news photo: each article picture Google News serves (from news.google.com) at least 80 px wide and high
     (outlet marks and icons are smaller), since the publishers' photos are not ours to republish;
   - on the Home page, what its signed-in state shows about the contributor: the weather chip (it names the town), the
     whole body of the "Local news" card (stories chosen for the town), of the "Picks for you" card and of the "For you" and "Your topics"
     sections (stories chosen for the contributor's interests); the headings stay readable; on the phone Home page, the
     whole local section with its heading, which names the contributor's town, and its weather chip;
   - on Saved stories, the contributor's own saved stories: the whole block that holds them (photos, outlets,
     headlines, times and bylines).
   Headlines elsewhere, outlet names, Google News's own interface (its empty Saved stories illustration included)
   and the page structure stay readable, and a rectangle under an open menu stops at the menu's edge. It writes the
   rectangles, in page pixels, to REGIONS.json.
2. It blurs those rectangles in each page's picture (the shot that layout_facts.py saved), with one treatment for
   every rectangle of every picture, through a Chrome canvas: the rectangle is shrunk 16 times and scaled back up,
   then given a 24 px Gaussian blur, so no face, name or word can be read; the picture is re-encoded as JPEG at
   quality 0.8.
3. It replaces each page's file:// URL with the file's name and the public address of the page it was saved from,
   so no local path is published.

Run it with the same Python and Playwright as layout_facts.py (Playwright 1.56, Google Chrome). It needs the MHTML
files, which stay on the contributor's machine; the committed REGIONS.json records what was blurred, under each
facts file and page name (the desktop and phone pages share their names).
"""
import asyncio, base64, json, os, sys
from playwright.async_api import async_playwright

# The public address each saved file came from (see the README).
STORY_2026_12_03 = "https://news.google.com/stories/CAAqNggKIjBDQklTSGpvSmMzUnZjbmt0TXpZd1NoRUtEd2ozNFBlLUVoR2ZFMGc5OXhSQmVDZ0FQAQ?hl=en-US&gl=US&ceid=US%3Aen"
SPORTS = "https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pWVXlnQVAB?hl=en-US&gl=US&ceid=US%3Aen"
SAVED = "https://news.google.com/my/bookmarks?hl=en-US&gl=US&ceid=US%3Aen"
SOURCES = {
    # Saved 2026-12-03 (folder 2026-12-03/), desktop and phone (DevTools device toolbar, iPhone 12 Pro).
    "sports-desktop.mhtml": SPORTS, "sports-phone.mhtml": SPORTS, "sports-menu-desktop.mhtml": SPORTS, "sports-menu-phone.mhtml": SPORTS,
    "full-coverage-desktop.mhtml": STORY_2026_12_03, "full-coverage-phone.mhtml": STORY_2026_12_03,
    "saved-4-desktop.mhtml": SAVED, "saved-4-phone.mhtml": SAVED, "saved-3-desktop.mhtml": SAVED, "saved-3-phone.mhtml": SAVED,
    # Saved 2026-12-11 (folder 2026-12-11/), desktop only: the Home page, with its side column.
    "home-desktop.mhtml": "https://news.google.com/home?hl=en-US&gl=US&ceid=US%3Aen",
    # Saved 2026-12-14 01:25:09 UTC (folder 2026-12-13/) in Chrome's DevTools device mode, iPhone 16 preset: the Home page at
    # phone width (the real-news pairs, real-news/).
    "home-phone.mhtml": "https://news.google.com/home?hl=en-US&gl=US&ceid=US%3Aen",
    # Saved 2026-12-02.
    "section.mhtml": "https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pWVXlnQVAB?hl=en-US&gl=US&ceid=US%3Aen",
    "save-menu.mhtml": "https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRFp1ZEdvU0FtVnVHZ0pWVXlnQVAB?hl=en-US&gl=US&ceid=US%3Aen",
    "full-coverage.mhtml": "https://news.google.com/stories/CAAqNggKIjBDQklTSGpvSmMzUnZjbmt0TXpZd1NoRUtEd2o5eU5mQ0VoRXVfd1FNbWdadXJ5Z0FQAQ?hl=en-US&gl=US&ceid=US%3Aen",
    "saved.mhtml": "https://news.google.com/my/bookmarks?hl=en-US&gl=US&ceid=US%3Aen",
    "saved-empty.mhtml": "https://news.google.com/my/bookmarks?hl=en-US&gl=US&ceid=US%3Aen",
}
BLUR_PX, SHRINK, QUALITY, PAD = 24, 16, 0.8, 6
HEIGHT = {1360: 900, 390: 844}  # the measured viewports: the facts record the width

FIND = r"""() => {
  const box = n => { const r = n.getBoundingClientRect(); return {x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height}; };
  const shown = n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const leaves = [...document.querySelectorAll('body *')].filter(n => !n.children.length && shown(n));
  const out = [];
  // The account button (it names the account) and everything it holds, such as the avatar.
  for (const n of document.querySelectorAll('a[aria-label*="Google Account" i], [aria-label*="Google Account" i]')) {
    const b = box(n); if (b.w > 4 && b.h > 4) out.push({what: 'account button and avatar', ...b});
  }
  // The "Posts on X" block: from below its heading to the end of the block, which closes with "View on X".
  const heading = [...document.querySelectorAll('h2, h3, h4, div, span')].find(n => n.innerText && n.innerText.trim() === 'Posts on X');
  if (heading) {
    let block = heading.parentElement;
    while (block && !(block.innerText || '').includes('View on X')) block = block.parentElement;
    if (block) {
      const h = box(heading), b = box(block), top = h.y + h.h;
      out.push({what: 'Posts on X: names, handles, avatars and post text', x: b.x, y: top, w: b.w, h: b.y + b.h - top});
    }
  }
  // Journalists' bylines ("By A & B"), and the menu items that name one of them ("Go to A").
  const names = new Set();
  for (const n of leaves) {
    const t = (n.textContent || '').trim();
    if (!/^By\s/.test(t)) continue;
    out.push({what: 'byline', ...box(n)});
    for (const name of t.slice(3).split(/\s*(?:,|&|\band\b)\s*/)) if (name) names.add(name);
  }
  for (const n of leaves) {
    const t = (n.textContent || '').trim();
    if (t.startsWith('Go to ') && names.has(t.slice(6))) out.push({what: 'menu item naming a journalist', ...box(n)});
  }
  // News photos: every article picture Google News serves, at least 48 px each way (80 px before the Home page's small thumbnails).
  const host = n => { try { return new URL(n.currentSrc || n.src).host; } catch (e) { return ''; } };
  const photos = [...document.querySelectorAll('img')].filter(n => { const b = box(n); return b.w >= 48 && b.h >= 48 && /(^|\.)news\.google\.com$/.test(host(n)); });
  for (const n of photos) out.push({what: 'news photo', ...box(n)});
  // Saved stories: the contributor's own saved items, the smallest block holding every saved story's photo and link.
  const savedTab = leaves.find(n => (n.textContent || '').trim() === 'Saved stories');
  if (savedTab) {
    const below = savedTab.getBoundingClientRect().bottom;
    const items = [...photos, ...[...document.querySelectorAll('a[href]')].filter(a => shown(a) && a.getBoundingClientRect().top > below && (a.textContent || '').trim().length > 20)];
    let block = items[0] || null;
    while (block && !items.every(n => block.contains(n))) block = block.parentElement;
    if (block) out.push({what: 'saved stories (the contributor\'s saved items)', ...box(block)});
  }
  // Home: the weather chip names the town; "Local news" and "Picks for you" are chosen for the town and the contributor.
  // Each card is blurred from below its heading to its end, so the heading stays.
  const weather = leaves.find(n => (n.textContent || '').trim() === 'Google Weather');
  if (weather) {
    let chip = weather; while (chip.parentElement && box(chip).w < 300) chip = chip.parentElement;
    out.push({what: 'weather chip (names the contributor\'s town)', ...box(chip)});
  }
  for (const [title, what] of [['Local news', 'Local news card (stories chosen for the contributor\'s town)'], ['Picks for you', 'Picks for you card (stories chosen for the contributor\'s interests)'],
    ['For you', 'For you section (stories chosen for the contributor\'s interests)'], ['Your topics', 'Your topics section (stories chosen for the contributor\'s interests)']]) {
    const h = [...document.querySelectorAll('h2, h3, h4')].find(n => shown(n) && (n.innerText || '').trim().startsWith(title));
    if (!h) continue;
    let card = h; while (card.parentElement && box(card).h < 200) card = card.parentElement;
    const hb = box(h), cb = box(card), top = hb.y + hb.h + 14;
    out.push({what, x: cb.x, y: top, w: cb.w, h: cb.y + cb.h - top});
  }
  // The phone Home page: its local section is headed by the town's name and holds a weather chip; the whole section is
  // blurred, heading included.
  for (const h of innerWidth < 600 ? [...document.querySelectorAll('h2')].filter(shown) : []) {
    let card = h; while (card.parentElement && box(card).h < 200) card = card.parentElement;
    if (![...card.querySelectorAll('*')].some(n => !n.children.length && /°[FC]\b|^Alert$/.test((n.textContent || '').trim()))) continue;
    const hb = box(h), cb = box(card);
    out.push({what: 'local section with its heading and weather chip (names the contributor\'s town)', x: cb.x, y: hb.y, w: cb.w, h: cb.y + cb.h - hb.y});
  }
  // An open menu covers what lies under it; the blur must not reach into the menu.
  const menus = [...document.querySelectorAll('[role="menu"]')].filter(shown).map(box);
  return {rects: out, menus};
}"""

BLUR = r"""async ([src, rects, blur, shrink, quality]) => {
  const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  for (const r of rects) {
    // Shrink the rectangle and scale it back up (smoothed), then blur it inside its own bounds.
    const small = document.createElement('canvas'); small.width = Math.max(1, Math.round(r.w / shrink)); small.height = Math.max(1, Math.round(r.h / shrink));
    small.getContext('2d').drawImage(c, r.x, r.y, r.w, r.h, 0, 0, small.width, small.height);
    const back = document.createElement('canvas'); back.width = r.w; back.height = r.h;
    const bg = back.getContext('2d'); bg.imageSmoothingQuality = 'high'; bg.drawImage(small, 0, 0, r.w, r.h);
    // The coarse copy replaces the rectangle outright (opaque), so nothing of the original shows at its edges.
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    g.drawImage(back, r.x, r.y);
    g.filter = 'blur(' + blur + 'px)'; g.drawImage(back, r.x, r.y); g.restore();
  }
  return c.toDataURL('image/jpeg', quality);
}"""


async def main(mhtml_dir, regions_path, *ref_paths):
    regions = {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        for ref_path in ref_paths:
            await prepare(browser, ref_path, mhtml_dir, ref_path, regions)
        await browser.close()
    json.dump({"blur": {"kind": "shrunk 16 times and scaled back up, then a Gaussian blur, through a Chrome canvas", "shrink": SHRINK,
                        "radius_px": BLUR_PX, "jpeg_quality": QUALITY, "padding_px": PAD},
               "pages": regions}, open(regions_path, "w"), indent=1)


async def prepare(browser, ref_path, mhtml_dir, facts_name, regions):
    facts = json.load(open(ref_path))
    base = os.path.dirname(os.path.abspath(ref_path))
    for name, f in facts.items():
        fname = os.path.basename(f["url"].split("?")[0]) if f["url"].startswith("file://") else f["url"].split(" ")[0]
        page = await browser.new_page(viewport={"width": f["viewport"], "height": HEIGHT[f["viewport"]]}, device_scale_factor=1)
        found_in = next(d for d in mhtml_dir.split(":") if os.path.exists(os.path.join(d, fname)))
        await page.goto("file://" + os.path.join(found_in, fname), wait_until="load", timeout=90000)
        await page.wait_for_timeout(1500)
        found = await page.evaluate(FIND)
        rects = []
        for r in found["rects"]:
            x, y, w, h = max(0, round(r["x"] - PAD)), max(0, round(r["y"] - PAD)), round(r["w"] + 2 * PAD), round(r["h"] + 2 * PAD)
            if r["what"] != "menu item naming a journalist":
                for m in found["menus"]:
                    if x < m["x"] + m["w"] and m["x"] < x + w and y < m["y"] + m["h"] and m["y"] < y + h:
                        w = max(0, min(x + w, round(m["x"])) - x)  # keep the part left of the menu
            if w > 0:
                rects.append({"what": r["what"], "x": x, "y": y, "w": w, "h": h})
        regions.setdefault(facts_name, {})[name] = {"file": fname, "rectangles": rects}
        shot = os.path.join(base, f["shot"])
        data = "data:image/jpeg;base64," + base64.b64encode(open(shot, "rb").read()).decode()
        blank = await browser.new_page()
        out = await blank.evaluate(BLUR, [data, rects, BLUR_PX, SHRINK, QUALITY])
        open(shot, "wb").write(base64.b64decode(out.split(",", 1)[1]))
        await blank.close(); await page.close()
        f["url"] = fname + " (saved from " + SOURCES[fname] + ")"
        kinds = {}
        for r in rects: kinds[r["what"]] = kinds.get(r["what"], 0) + 1
        print(name, fname, kinds)
    json.dump(facts, open(ref_path, "w"), indent=1)


if __name__ == "__main__":
    asyncio.run(main(*sys.argv[1:]))
