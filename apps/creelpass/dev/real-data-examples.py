#!/usr/bin/env python3
"""Side-by-side pictures for the records the env-real-data check draws (evidence/data/examples/<id>.png).

    python3 dev/real-data-examples.py <raw-dir> <check.json>

<check.json> is the --json output of skills/env/skills/env-real-data/scripts/check_real_data.py; its "samples"
name the drawn records. The left panel shows the rows of the saved source file that the record was built from,
exactly as saved; the right panel shows the stored record and which source column each field comes from. The
raw folder stays on the author's machine. Needs Playwright for Python and Google Chrome.
"""
import hashlib, html, json, os, re, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw, check = sys.argv[1], json.load(open(sys.argv[2]))
seed = json.load(open(os.path.join(ROOT, "data/evaluation/seed.json")))
labels = json.load(open(os.path.join(ROOT, "evidence/data/labels.json")))
dataset = {s["source_id"]: s for s in json.load(open(os.path.join(ROOT, "data/evaluation/dataset.json")))["sources"]}
waters = {w["water_id"]: w for w in seed["waters"]}
# The plant species mapping of dev/sources.cjs.
SPECIES = {"Rainbow": "rainbow_trout", "Cutthroat": "cutthroat_trout", "Brown Trout": "brown_trout", "Eastern Brook Trout": "brook_trout", "Brook Trout": "brook_trout",
           "Tiger Trout": "tiger_trout", "Kokanee": "kokanee", "Steelhead": "steelhead", "Coho": "coho", "Chinook": "chinook", "Chum": "chum", "Pink": "pink",
           "Sockeye": "sockeye", "Channel Catfish": "channel_catfish", "Largemouth Bass": "largemouth_bass", "Smallmouth Bass": "smallmouth_bass",
           "Yellow Perch": "yellow_perch", "White Sturgeon": "white_sturgeon"}
slug = lambda s: re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", s.lower()))


def load(page):
    return json.load(open(os.path.join(raw, page)))


def creel(rec):
    rows = [r for r in load("data/creel-summary-2025-2026.json")
            if (r.get("survey_date") or "")[:10] == rec["survey_date"] and r.get("catch_area_code") == rec["crc_area"]
            and (r.get("water_body") or None) == rec["site"] and slug(r.get("fishery_name") or "survey")[:40] == rec["survey_id"].split("-", 5)[5]]
    cols = ["fishery_name", "survey_date", "water_body", "catch_area_code", "anglers", "species_name", "hatchery_harvest", "wild_harvest",
            "hatchery_released", "wild_released", "other_harvest", "other_released"]
    key = [("water_id", "water_body, matched to the water with catch area " + rec["crc_area"]), ("site", "water_body"),
           ("fishery", "fishery_name"), ("survey_date", "survey_date (date part)"), ("anglers", "anglers (largest of the rows)"),
           ("catch[].species", "species_name (species Creelpass does not track are left out)"),
           ("kept_hatchery / kept_wild", "hatchery_harvest / wild_harvest"), ("released_hatchery / released_wild", "hatchery_released / wild_released"),
           ("kept_other / released_other", "other_harvest / other_released")]
    return rows, cols, key


def stocking(rec):
    code = waters[rec["water_id"]]["wdfw_code"]
    rows = [r for r in load("data/fish-plants-2025-2026.json")
            if (r.get("release_start_date") or "")[:10] == rec["released_on"] and r.get("geo_code") == code
            and SPECIES.get(r.get("species")) == rec["species"]]
    cols = ["release_location", "county", "geo_code", "release_start_date", "species", "species_type", "lifestage", "number_released",
            "number_of_fish_per_pound", "facility", "agency"]
    key = [("water_id", "geo_code " + code + " (" + waters[rec["water_id"]]["name"] + ")"), ("species", "species (Rainbow to rainbow_trout)"),
           ("count", "number_released"), ("fish_per_lb", "number_of_fish_per_pound"), ("released_on", "release_start_date (date part)"),
           ("facility", "facility (title case)"), ("lifestage", "lifestage")]
    return rows, cols, key


KINDS = {"creel": ("survey_id", creel), "stocking": ("plant_id", stocking)}
CSS = """body{margin:0;font:13px/1.4 -apple-system,Helvetica,Arial,sans-serif;color:#1d2a33;background:#fff;width:1500px}
header{background:#1d3b4f;color:#fff;padding:10px 16px;font-size:15px} header small{opacity:.8;margin-left:8px}
.wrap{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:14px} .panel{border:1px solid #9aa8b1;border-radius:4px;overflow:hidden}
.panel h2{margin:0;padding:8px 10px;font-size:13px;background:#eef2f4;border-bottom:1px solid #9aa8b1} .meta{padding:6px 10px;color:#4b5a63;font-size:12px}
table{border-collapse:collapse;margin:0 10px 10px;font-size:12px} td,th{border:1px solid #c8d0d5;padding:3px 6px;text-align:left;vertical-align:top}
th{background:#f6f8f9;font-weight:600} pre{margin:0 10px 10px;padding:8px;background:#f6f8f9;border:1px solid #c8d0d5;font-size:12px;white-space:pre-wrap}"""


def page(kind, rid, rec, rows, cols, key):
    lab = labels[rid]
    src = dataset[lab["source_id"]]
    left = "".join("<tr><th>%s</th>%s</tr>" % (html.escape(c), "".join("<td>%s</td>" % html.escape(str(r.get(c, ""))) for r in rows)) for c in cols)
    right = "".join("<tr><td>%s</td><td>%s</td></tr>" % (html.escape(a), html.escape(b)) for a, b in key)
    return """<!doctype html><meta charset=utf-8><style>%s</style><header>Drawn example %s<small>%s: real, source %s</small></header>
<div class=wrap><div class=panel><h2>Saved source: %s</h2><div class=meta>%s<br>Saved file <b>%s</b>, collected %s, SHA-256 %s<br>%d row(s) of the saved file, one column per row, exactly as saved</div><table>%s</table></div>
<div class=panel><h2>Stored record in data/evaluation/seed.json (%s)</h2><pre>%s</pre><div class=meta>Where each field comes from</div><table><tr><th>Stored field</th><th>Source column</th></tr>%s</table></div></div>""" % (
        CSS, html.escape(rid), kind, src["source_id"], html.escape(src["description"].split(":")[0]), html.escape(src["uri"]), html.escape(lab["page"]),
        lab["collected_at"][:10], lab["page_sha256"], len(rows), left, kind, html.escape(json.dumps(rec, indent=1)), right)


out = os.path.join(ROOT, "evidence/data/examples")
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    view = browser.new_page(viewport={"width": 1500, "height": 400})
    for kind, ids in check["samples"].items():
        if kind not in KINDS:
            sys.exit("no picture builder for kind " + kind)
        idf, build = KINDS[kind]
        for rid in ids:
            rec = next(r for r in seed[kind] if r[idf] == rid)
            if hashlib.sha256(open(os.path.join(raw, labels[rid]["page"]), "rb").read()).hexdigest() != labels[rid]["page_sha256"]:
                sys.exit("raw page changed since labelling: " + labels[rid]["page"])
            rows, cols, key = build(rec)
            if not rows:
                sys.exit("no source rows found for " + rid)
            view.set_content(page(kind, rid, rec, rows, cols, key))
            view.screenshot(path=os.path.join(out, rid + ".png"), full_page=True)
            print(rid, len(rows), "source rows")
    browser.close()
