"""Side-by-side pictures for the real-data examples: the source's own public page beside the stored record.

check_real_data.py draws the example records (seeded by labels.json); this script makes
evidence/data/examples/<record id>.png for each. Left: what the source publishes. For a USDA food that is the public page
https://fdc.nal.usda.gov/food-details/<fdc_id>/nutrients (nutrients per 100 g or 100 ml), for an activity the Compendium page
of its heading, at the row of its code, both screenshotted on the run date. A restaurant item (rst-<menu_item_id>) has no page
of its own: it is the row of New York City's MenuStat table as downloaded, every column that holds a value, read from the
folder <menustat>. Right: the same record as stored in apps/morselog/data/catalog.json (every nutrient value, both names, the
release and the portions) or data/met.json. No personal data is on either side.

Run with Playwright's image (Python 1.56.0), with Playwright installed into a local folder <pwdeps>
(pip install --target <pwdeps> playwright==1.56.0) and an empty local folder <pages>, from the repository root:

    docker run --rm --network host -v <pwdeps>:/deps:ro -v "$PWD/apps/morselog:/app:ro" -v <raw>/menustat/nyc-qgc5-ecnb:/menustat:ro \
      -v "$PWD/apps/morselog/evidence/data/examples:/out" -v <pages>:/pages \
      mcr.microsoft.com/playwright/python:v1.56.0-noble \
      python3 -I /out/capture.py /app /pages /out <record id> [<record id> ...]

real-data-report.md names the drawn records under "Examples"; pictures of records that are no longer drawn can go. /deps, /app,
/menustat, /out and /pages are paths inside the container. /pages receives the raw page screenshots and their text (keep them
local; they are not committed). The script opens no network connection for a restaurant item.
"""
import sys

sys.path.insert(0, "/deps")  # the container mount of <pwdeps>
import base64, csv, datetime, html, json, os  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

PAGE_HEIGHT = 2300  # how much of the source page the picture shows
esc = lambda x: html.escape(str(x))


def table(rows):
    return '<table class="kv">' + "".join(f"<tr><th>{esc(k)}</th><td>{esc(v)}</td></tr>" for k, v in rows) + "</table>"


def food_panel(food, catalog, registry):
    """The catalog keeps nutrients as one comma-separated text in the order of nutrient_ids (empty = not reported)."""
    release, per = catalog["releases"][food["r"]], food.get("per", "g")
    values = dict(zip(catalog["nutrient_ids"].split(" "), food["n"].split(",")))
    rows = "".join(f'<tr><td>{esc(n["name"])}</td><td class="r">{esc(values[n["id"]])}</td><td>{esc(n["unit"])}</td><td class="s">{esc(n["id"])}</td></tr>'
                   for n in registry if values.get(n["id"], "") != "")
    portions = "".join(f"<li>{esc(label)}: weight not published</li>" if grams is None else f"<li>{esc(label)} = {grams:g} {per}</li>" for label, grams in food["p"]) \
        or "<li>none in FDC (100 g, or any mass unit)</li>"
    basis = "for one serving, as published (the table gives no weight)" if per == "serving" else f"per 100 {per}, 4 significant digits"
    return f"""<h2>Morselog: stored catalog record</h2><p class="s">apps/morselog/data/catalog.json (package data, built by tools/build-catalog.cjs)</p>
{table([("id", food["id"]), ("source_name", food.get("s", food["name"])), ("name", food["name"] + " (Morselog's short form)"), ("release", f'{release["id"]}: {release["dataset"]}, published {release["published"]}'), ("category", food["c"])])}
<h3>Nutrients {basis}; absent = not reported</h3>
<table class="n"><tr><th>Nutrient</th><th class="r">Amount</th><th>Unit</th><th>Morselog ID</th></tr>{rows}</table>
<h3>Portions</h3><ul>{portions}</ul>"""


def menustat_page(food, folder, release):
    """The item's row of the table as downloaded, as a page: every column that holds a value, in the table's order."""
    year = release["published"][:4]
    for name in ("rows-0.csv", "rows-1.csv"):
        with open(os.path.join(folder, name), encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                if row["menu_item_id"] == food["id"][4:] and row["year"] == year:
                    return f"""<!doctype html><html><head><meta charset="utf-8"><title>DOHMH MenuStat (Historical), item {esc(row["menu_item_id"])}, {year}</title><style>
body{{margin:0;padding:24px;font:16px/1.4 system-ui,sans-serif;color:#1d232a}} table{{border-collapse:collapse}} h1{{font-size:20px}}
td,th{{border:1px solid #c9d1da;padding:5px 12px;text-align:left}} th{{background:#f3f6f9;font-weight:600}}</style></head><body>
<h1>One row of the table, as downloaded ({name}, retrieved {release["retrieved"]})</h1>
<table><tr><th>Column</th><th>Value</th></tr>{"".join(f"<tr><td>{esc(k)}</td><td>{esc(v)}</td></tr>" for k, v in row.items() if v != "")}</table></body></html>"""
    raise SystemExit(f'{food["id"]}: not in the table')


def activity_panel(activity, heading):
    return f"""<h2>Morselog: stored activity</h2><p class="s">apps/morselog/data/met.json (package data, built by tools/build-met.cjs)</p>
{table([("code", activity["code"]), ("name", activity["name"]), ("MET", activity["met"]), ("heading", heading["name"])])}"""


def main():
    app, pages, out, ids = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
    read = lambda name: json.load(open(os.path.join(app, "data", name), encoding="utf-8"))
    catalog, met = read("catalog.json"), read("met.json")
    registry = sorted(read("nutrients.json")["nutrients"], key=lambda n: n["order"])
    foods, activities = {f["id"]: f for f in catalog["foods"]}, {a["code"]: a for a in met["activities"]}
    headings = {c["id"]: c for c in met["categories"]}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for rid in ids:
            document = None
            if rid.startswith("rst-"):
                release = catalog["releases"][foods[rid]["r"]]
                url, source, scroll = release["url"], "DOHMH MenuStat (Historical), New York City Open Data", None
                document, panel = menustat_page(foods[rid], "/menustat", release), food_panel(foods[rid], catalog, registry)
            elif rid in foods:
                url, source, scroll = f"https://fdc.nal.usda.gov/food-details/{rid[4:]}/nutrients", "USDA FoodData Central (public page, CC0)", None
                panel = food_panel(foods[rid], catalog, registry)
            else:
                heading = headings[activities[rid]["category"]]
                url, source, scroll = heading["url"], "2024 Adult Compendium of Physical Activities (public page)", rid
                panel = activity_panel(activities[rid], heading)
            page = browser.new_page(viewport={"width": 1280, "height": 300 if document else PAGE_HEIGHT})
            if document:
                page.set_content(document, wait_until="load")
            else:
                page.goto(url, wait_until="networkidle", timeout=90000)
                page.wait_for_timeout(3000)
            if scroll:
                page.get_by_text(scroll, exact=True).first.scroll_into_view_if_needed()
            shot = os.path.join(pages, f"{rid}-source.png")
            page.screenshot(path=shot, full_page=bool(document))
            title = page.title()
            with open(os.path.join(pages, f"{rid}-source.txt"), "w", encoding="utf-8") as f:
                f.write(title + "\n" + page.inner_text("body"))
            page.close()
            img = base64.b64encode(open(shot, "rb").read()).decode()
            where = "every column of the item's row that holds a value" if document else f"at the row of {rid}" if scroll else f"top {PAGE_HEIGHT} px of the page"
            taken = "as downloaded " + release["retrieved"] if document else "captured " + datetime.date.today().isoformat()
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
<h1>Real-data example {esc(rid)}: the source's page beside the record Morselog stores</h1>
<div class="wrap">
<div class="col left"><h2>{esc(source)}</h2>
<p class="s">{esc(url)}: "{esc(title)}", {taken}; {where}</p>
<img src="data:image/png;base64,{img}"></div>
<div class="col right">{panel}</div>
</div></body></html>"""
            page = browser.new_page(viewport={"width": 2190, "height": 800})
            page.set_content(doc, wait_until="load")
            page.screenshot(path=os.path.join(out, f"{rid}.png"), full_page=True)
            page.close()
            print(rid, title)
        browser.close()


if __name__ == "__main__":
    main()
