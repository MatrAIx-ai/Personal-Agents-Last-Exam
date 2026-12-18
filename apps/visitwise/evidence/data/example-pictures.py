#!/usr/bin/env python3
"""Step 2 of the rule-12 example pictures (step 1 is example-pictures.cjs, which writes WORK/<id>.html and .json).

    python3 example-pictures.py ACCESS_URL WORK OUT [ID ...]

ACCESS_URL is the access link of a PALE Web Host running seed 1 (tests/browser/support/host.cjs --seed seed-1).
For each record in WORK (or only the IDs given), it opens the record's Visitwise page, shoots the sections that
example-pictures.cjs names, puts them beside the CMS side in WORK/<id>.html, and saves the whole as OUT/<id>.png
(evidence/data/examples/). Needs Playwright for Python; run it in mcr.microsoft.com/playwright/python:v1.56.0-noble
with --network host, which only lets the container reach the Host on 127.0.0.1. Prints each picture's size.
"""
import json
import os
import sys
from playwright.sync_api import sync_playwright


def main(argv):
    if len(argv) < 4:
        sys.exit(__doc__)
    access, work, out = argv[1], os.path.abspath(argv[2]), os.path.abspath(argv[3])
    ids = argv[4:] or sorted(f[:-5] for f in os.listdir(work) if f.endswith(".json"))
    base = access.split("/#")[0]
    os.makedirs(out, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        app = browser.new_context(viewport={"width": 1440, "height": 1000}).new_page()
        app.goto(access)
        app.wait_for_selector('body[data-ready="true"]', timeout=30000)
        for rid in ids:
            spec = json.load(open(os.path.join(work, rid + ".json")))
            app.goto(base + spec["path"])
            app.wait_for_selector('body[data-ready="true"]', timeout=30000)
            app.wait_for_timeout(300)
            files = []
            for i, shot in enumerate(spec["shots"]):
                sel = shot["sel"]
                el = app.query_selector(sel)
                if not el:
                    sys.exit(f"{rid}: {sel} not found on {spec['path']}")
                if shot.get("fit"):
                    # A line or a column inside a wide grid: shot at the size of what it holds.
                    el.evaluate("e => { for (const [k, v] of [['width', 'max-content'], ['max-width', '760px'], ['height', 'auto'], ['align-self', 'start']]) e.style.setProperty(k, v); }")
                el.scroll_into_view_if_needed()
                f = f"{rid}-right-{i}.png"
                el.screenshot(path=os.path.join(work, f))
                files.append(f)
            sheet = browser.new_page(viewport={"width": 1400, "height": 900})
            sheet.goto("file://" + os.path.join(work, rid + ".html"))
            sheet.evaluate("""files => { const box = document.getElementById('shots');
              for (const f of files) { const img = document.createElement('img'); img.src = f; img.alt = ''; box.append(img); } }""", files)
            sheet.wait_for_function("[...document.images].every(i => i.complete && i.naturalWidth > 0)")
            dest = os.path.join(out, rid + ".png")
            sheet.query_selector(".sheet").screenshot(path=dest)
            sheet.close()
            print(f"{rid}: {dest} {os.path.getsize(dest) // 1024} KB")
        browser.close()


if __name__ == "__main__":
    main(sys.argv)
