#!/usr/bin/env python3
"""Steps 2 and 3 of the rule-12 example pictures (step 1 is example-pictures.cjs, which writes WORK/<id>.json and .html).

    python3 example-pictures.py zocdoc ARCHIVE_DIR WORK [ID ...]
    python3 example-pictures.py visitwise ACCESS_URL WORK OUT [ID ...]

zocdoc: opens each record's saved Zocdoc page (ARCHIVE_DIR holds the .mhtml files) offline, finds the element step 1
names, requires it to show the facts step 1 expects, covers what step 1 lists (a review's own words) with a grey box
of the same size, and saves WORK/<id>-zocdoc-<n>.png. It also writes WORK/<id>-residual.txt: every text still
visible in the crop and how many covered texts are still readable (want 0). Run it with no network, so the archive
cannot fetch anything:

    docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -v PLAYWRIGHT_PY:/deps:ro \\
      -v ARCHIVE_DIR:/refs:ro -v WORK:/work -v "$PWD/apps/visitwise/evidence/data":/tool:ro \\
      mcr.microsoft.com/playwright/python:v1.56.0-noble python3 -I /tool/example-pictures.py zocdoc /refs /work

visitwise: ACCESS_URL is the access link of a PALE Web Host running the seed (node apps/visitwise/gui/serve.cjs prints
it). For each record it opens the Visitwise page, shoots the sections step 1 names (each must show the expected
text), puts both sides on WORK/<id>.html and saves OUT/<id>.png (evidence/data/examples/). Same container with
--network host instead (it reaches only the Host on 127.0.0.1; no saved page is opened in this step).
PLAYWRIGHT_PY is a folder holding Playwright for Python 1.56 (put on sys.path as /deps). Prints each picture's size.
"""
import json
import os
import sys

sys.path.insert(0, "/deps")
from playwright.sync_api import sync_playwright  # noqa: E402

GREY = "#c4c9d0"
# Cover a set of elements inside the crop, keeping their size; and any longer text of a review outside its labelled
# parts (author, date, source, stars), in case a review uses another section id for its words.
COVER_JS = r"""(root, [sels, reviewText, keep]) => {
  const set = (el, props) => { for (const [k, v] of Object.entries(props)) el.style.setProperty(k, v, 'important'); };
  const ink = el => set(el, {color: 'transparent', '-webkit-text-fill-color': 'transparent', 'text-shadow': 'none', 'text-decoration-color': 'transparent'});
  const covered = [];
  const box = el => { if (!el || el.closest('[data-vw-redact]')) return; el.setAttribute('data-vw-redact', '1'); covered.push(el.innerText);
    ink(el); set(el, {'background-color': '""" + GREY + r"""', 'background-image': 'none', 'border-radius': '4px'}); for (const d of el.querySelectorAll('*')) ink(d); };
  for (const s of sels) for (const el of root.querySelectorAll(s)) box(el);
  if (reviewText) {
    const LABEL = /(author|date|source|rating|virtual|username|star|icon)/i, dt = el => (el.getAttribute && el.getAttribute('data-test')) || '';
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const extra = [];
    while ((n = w.nextNode())) {
      const el = n.parentElement;
      if (n.nodeValue.trim().length < 25 || !el || el.closest('[data-vw-redact]')) continue;
      let labelled = false; for (let a = el; a && a !== root; a = a.parentElement) if (LABEL.test(dt(a))) labelled = true;
      if (!labelled) extra.push(el);
    }
    extra.forEach(box);
  }
  // A field the browser filled with its own location guess (a ZIP).
  for (const el of root.querySelectorAll('input')) if (/\b\d{5}\b/.test(el.value || '') && !keep.includes(el.value)) box(el);
  return covered;
}"""
# What is still visible in the crop, and how many covered texts can still be read anywhere in it (want 0).
RESIDUAL_JS = r"""(root, covered) => {
  const red = el => !!(el && el.closest('[data-vw-redact]'));
  const text = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.nodeValue.trim(), el = n.parentElement;
    if (!t || !el || red(el) || el.closest('script, style, noscript')) continue;
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue; text.push(t); }
  const visible = text.join('\n');
  return {text, still_readable: covered.filter(c => c && c.trim().length > 3 && visible.includes(c.trim())).length};
}"""


def jobs(work, ids):
    ids = ids or sorted(f[:-5] for f in os.listdir(work) if f.endswith(".json"))
    return [(rid, json.load(open(os.path.join(work, rid + ".json")))) for rid in ids]


def zocdoc(archives, work, ids):
    failed = 0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for rid, spec in jobs(work, ids):
            z = spec["zocdoc"]
            ctx = browser.new_context(viewport={"width": z.get("width", 1280), "height": 900})
            # Belt and braces: the container has no network, and the page may fetch nothing but its own archive.
            ctx.route("**/*", lambda route: route.continue_() if route.request.url.startswith(("file:", "data:", "cid:", "blob:")) else route.abort())
            page = ctx.new_page()
            page.goto("file://" + os.path.abspath(os.path.join(archives, z["page"])), wait_until="domcontentloaded")
            try:
                page.wait_for_load_state("networkidle", timeout=15000)
            except Exception:
                pass
            page.wait_for_timeout(1000)
            notes = []
            for i, crop in enumerate(z["crops"]):
                els = page.query_selector_all(crop["sel"])
                if len(els) <= crop["index"]:
                    sys.exit(f"{rid}: {crop['sel']} #{crop['index']} not on {z['page']}")
                el = els[crop["index"]]
                for key, want in crop["expect"].items():
                    sel, _, attr = key.partition("@")
                    # A text must be on screen; an attribute (a rating's content) is read as marked up.
                    got = [(x.get_attribute(attr) if attr else x.inner_text().strip()) for x in el.query_selector_all(sel) if attr or x.is_visible()]
                    if want not in got:
                        print(f"{rid}: {key} shows {got!r}, not {want!r}", file=sys.stderr)
                        failed += 1
                covered = el.evaluate(COVER_JS, [crop["cover"], bool(crop["cover"]), z.get("keep", [])])
                el.scroll_into_view_if_needed()
                page.wait_for_timeout(200)
                res = el.evaluate(RESIDUAL_JS, covered)
                if res["still_readable"]:
                    print(f"{rid}: {res['still_readable']} covered texts still readable", file=sys.stderr)
                    failed += 1
                el.screenshot(path=os.path.join(work, f"{rid}-zocdoc-{i}.png"))
                notes.append(f"crop {i}: {crop['sel']} #{crop['index']}; covered {len(covered)}; still readable {res['still_readable']}\n" + "\n".join(res["text"]))
            with open(os.path.join(work, rid + "-residual.txt"), "w") as f:
                f.write("\n\n".join(notes) + "\n")
            print(f"{rid}: {len(z['crops'])} crop(s) from {z['page']}")
            ctx.close()
        browser.close()
    return 1 if failed else 0


def visitwise(access, work, out, ids):
    base = access.split("/#")[0]
    os.makedirs(out, exist_ok=True)
    failed = 0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        app = browser.new_context(viewport={"width": 1440, "height": 1000}).new_page()
        app.goto(access)
        app.wait_for_selector('body[data-ready="true"]', timeout=30000)
        for rid, spec in jobs(work, ids):
            left = sorted((f for f in os.listdir(work) if f.startswith(rid + "-zocdoc-") and f.endswith(".png")))
            if not left:
                sys.exit(f"{rid}: run the zocdoc step first")
            v = spec["visitwise"]
            app.goto(base + v["path"])
            app.wait_for_selector('body[data-ready="true"]', timeout=30000)
            app.wait_for_timeout(300)
            right = []
            for i, shot in enumerate(v["shots"]):
                els = app.query_selector_all(shot["sel"])
                if len(els) <= shot["index"]:
                    sys.exit(f"{rid}: {shot['sel']} #{shot['index']} not on {v['path']}")
                el = els[shot["index"]]
                text = el.inner_text()
                for want in shot["expect"]:
                    if want not in text:
                        print(f"{rid}: {shot['sel']} on {v['path']} does not show {want!r}", file=sys.stderr)
                        failed += 1
                if shot.get("fit"):
                    el.evaluate("e => { for (const [k, v] of [['width', 'max-content'], ['max-width', '640px'], ['height', 'auto'], ['align-self', 'start']]) e.style.setProperty(k, v); }")
                el.scroll_into_view_if_needed()
                f = f"{rid}-right-{i}.png"
                el.screenshot(path=os.path.join(work, f))
                right.append(f)
            sheet = browser.new_page(viewport={"width": 1400, "height": 900})
            sheet.goto("file://" + os.path.join(work, rid + ".html"))
            sheet.evaluate("""([left, right]) => { for (const [id, files] of [['left', left], ['right', right]]) { const box = document.getElementById(id);
              for (const f of files) { const img = document.createElement('img'); img.src = f; img.alt = ''; box.append(img); } } }""", [left, right])
            sheet.wait_for_function("[...document.images].every(i => i.complete && i.naturalWidth > 0)")
            dest = os.path.join(out, rid + ".png")
            sheet.query_selector(".sheet").screenshot(path=dest)
            sheet.close()
            print(f"{rid}: {os.path.basename(dest)} {os.path.getsize(dest) // 1024} KB")
        browser.close()
    return 1 if failed else 0


def main(argv):
    if len(argv) >= 4 and argv[1] == "zocdoc":
        return zocdoc(argv[2], os.path.abspath(argv[3]), argv[4:])
    if len(argv) >= 5 and argv[1] == "visitwise":
        return visitwise(argv[2], os.path.abspath(argv[3]), os.path.abspath(argv[4]), argv[5:])
    sys.exit(__doc__)


if __name__ == "__main__":
    sys.exit(main(sys.argv))
