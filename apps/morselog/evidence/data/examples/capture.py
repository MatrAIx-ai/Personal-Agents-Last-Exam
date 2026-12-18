"""Side-by-side pictures for the real-data examples: the FoodData Central food page beside the stored record.

check_real_data.py draws the example records (seeded by labels.json); this script makes
evidence/data/examples/<record id>.png for each. Left: the public FDC page
https://fdc.nal.usda.gov/food-details/<fdc_id>/nutrients (nutrients per 100 g), screenshotted on the run date
(top of the page). Right: the same food as stored in apps/morselog/data/catalog.json, with every nutrient
value per 100 g, the FDC ID, the release and the portions. No personal data is on either side.

Run with Playwright's image (Python 1.56.0), with Playwright installed into a local folder <pwdeps>
(pip install --target <pwdeps> playwright==1.56.0) and an empty local folder <pages>, from the repository root:

    docker run --rm -v <pwdeps>:/deps:ro -v "$PWD/apps/morselog:/app:ro" \
      -v "$PWD/apps/morselog/evidence/data/examples:/out" -v <pages>:/pages \
      mcr.microsoft.com/playwright/python:v1.56.0-noble \
      python3 -I /out/capture.py /app /pages /out fdc-170005 fdc-172892 fdc-2644286

/deps, /app, /out and /pages are paths inside the container. /pages receives the raw page screenshots and their
text (keep them local; they are not committed).
"""
import sys

sys.path.insert(0, "/deps")  # the container mount of <pwdeps>
import base64, datetime, html, json, os  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

PAGE_HEIGHT = 2300  # how much of the FDC page (from the top) the picture shows


def record_panel(food, release, registry):
    rows = []
    for n in registry:
        if n["id"] in food["nutrients"]:
            rows.append(f'<tr><td>{html.escape(n["name"])}</td><td class="r">{food["nutrients"][n["id"]]:g}</td><td>{html.escape(n["unit"])}</td>'
                        f'<td class="s">{html.escape(n["id"])}</td></tr>')
    portions = "".join(f'<li>{html.escape(p["label"])} = {p["grams"]:g} g</li>' for p in food["portions"]) or "<li>none in FDC (100 g, or any mass unit)</li>"
    return f"""
<h2>Morselog: stored catalog record</h2>
<p class="s">apps/morselog/data/catalog.json (package data, built by tools/build-catalog.cjs)</p>
<table class="kv">
<tr><th>id</th><td>{html.escape(food["id"])} (version {food["version"]})</td></tr>
<tr><th>name</th><td><b>{html.escape(food["name"])}</b></td></tr>
<tr><th>fdc_id</th><td>{food["fdc_id"]}</td></tr>
<tr><th>release</th><td>{html.escape(food["release"])}: {html.escape(release["dataset"])}, published {html.escape(release["published"])}</td></tr>
<tr><th>category</th><td>{html.escape(food["category"])}</td></tr>
</table>
<h3>Nutrients per 100 g (FDC values, 4 significant digits; absent = not reported)</h3>
<table class="n"><tr><th>Nutrient</th><th class="r">Amount</th><th>Unit</th><th>Morselog ID</th></tr>{"".join(rows)}</table>
<h3>Portions (FDC food_portion.csv)</h3><ul>{portions}</ul>"""


def main():
    app, pages, out, ids = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
    catalog = json.load(open(os.path.join(app, "data/catalog.json"), encoding="utf-8"))
    registry = sorted(json.load(open(os.path.join(app, "data/nutrients.json"), encoding="utf-8"))["nutrients"], key=lambda n: n["order"])
    foods = {f["id"]: f for f in catalog["foods"]}
    releases = {r["id"]: r for r in catalog["releases"]}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for rid in ids:
            food = foods[rid]
            url = f"https://fdc.nal.usda.gov/food-details/{food['fdc_id']}/nutrients"
            page = browser.new_page(viewport={"width": 1280, "height": PAGE_HEIGHT})
            page.goto(url, wait_until="networkidle", timeout=90000)
            page.wait_for_timeout(3000)
            shot = os.path.join(pages, f"{rid}-fdc.png")
            page.screenshot(path=shot, clip={"x": 0, "y": 0, "width": 1280, "height": PAGE_HEIGHT})
            open(os.path.join(pages, f"{rid}-fdc.txt"), "w", encoding="utf-8").write(page.title() + "\n" + page.inner_text("body"))
            title = page.title()
            page.close()
            img = base64.b64encode(open(shot, "rb").read()).decode()
            doc = f"""<!doctype html><html><head><meta charset="utf-8"><style>
body{{margin:0;font:15px/1.4 system-ui,"Segoe UI",sans-serif;color:#1d232a;background:#fff}}
.wrap{{display:flex;gap:24px;padding:20px;align-items:flex-start}}
.col{{border:1px solid #c9d1da;border-radius:6px;padding:14px}}
.left{{width:1280px;flex:none}} .right{{width:820px;flex:none}}
h1{{font-size:20px;margin:0 20px;padding-top:16px}} h2{{font-size:18px;margin:0 0 4px}} h3{{font-size:15px;margin:14px 0 6px}}
.s{{color:#5b6672;font-size:13px;margin:0 0 8px}} .r{{text-align:right}}
table{{border-collapse:collapse;width:100%}} td,th{{border-bottom:1px solid #e3e8ee;padding:3px 6px;text-align:left;vertical-align:top}}
.kv th{{width:90px;color:#5b6672;font-weight:600}} .n th{{background:#f3f6f9}}
img{{display:block;width:1280px;border:1px solid #e3e8ee}}
</style></head><body>
<h1>Real-data example {html.escape(rid)}: the FoodData Central page beside the record Morselog stores</h1>
<div class="wrap">
<div class="col left"><h2>USDA FoodData Central (public page, CC0)</h2>
<p class="s">{html.escape(url)}: "{html.escape(title)}", captured {datetime.date.today().isoformat()}; top {PAGE_HEIGHT} px of the page</p>
<img src="data:image/png;base64,{img}"></div>
<div class="col right">{record_panel(food, releases[food["release"]], registry)}</div>
</div></body></html>"""
            page = browser.new_page(viewport={"width": 2190, "height": 800})
            page.set_content(doc, wait_until="load")
            page.screenshot(path=os.path.join(out, f"{rid}.png"), full_page=True)
            page.close()
            print(rid, title)
        browser.close()


if __name__ == "__main__":
    main()
