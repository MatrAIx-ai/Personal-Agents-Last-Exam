"""Build optional env-real-data evidence for a price-only projection. No network access."""
import argparse
from collections import Counter
from html import escape
import json
from pathlib import Path
import random
import subprocess
import sys
import tempfile

from extract import MERCHANTS, SOURCE, digest, extract, read_tags

COLLECTED = "2026-12-12T22:05:35-06:00"
KIND = "price_observations"
SOURCE_ID = "open-prices"
FILE = "fixtures/observations.json"
METHOD = ("Price and observation date only. The application keeps public product names and source links "
          "in its market data as requested in PR 221. No application seed or private history is scored here.")


def serialize(data):
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(serialize(data), encoding="utf-8")


def local_sample(parquet):
    rows = []
    for r in read_tags(parquet):
        branch = (r["location_osm_name"] or "").casefold()
        matches = [key for key, *_ in MERCHANTS if key in branch]
        if r["duplicate_of"] is not None or len(matches) != 1 or "drive" in branch or not r["location_osm_address_city"]:
            continue
        rows.append(r)
    return rows


def projection(quotes):
    ordered = sorted(quotes, key=lambda x: (x["date"], x["price_minor"], x["id"]))
    # In this evidence fixture, IDs are local sequence numbers. Never export an ID crosswalk.
    records = [dict(id=f"sample-{i:03}", date=q["date"], currency="EUR", price_minor=q["price_minor"])
               for i, q in enumerate(ordered, start=1)]
    return ordered, records


def draw_example(draw_dir, raw, row):
    # There is no source webpage. Display scalar values decoded from the binary export.
    assert raw["price"] * 100 == row["price_minor"] and raw["date"].isoformat() == row["date"]
    text = escape(serialize(row).strip())
    html = f"""<!doctype html><html lang="en"><meta charset="utf-8">
    <title>Open Prices evidence • {row['id']}</title>
    <style>
    body{{margin:40px;background:#f1f4f8;font:20px/1.4 Arial,sans-serif;color:#1b293a}}
    header{{margin-bottom:27px;color:#416174;display:flex;justify-content:space-between}}
    h1{{margin:0 0 18px;font-size:34px;letter-spacing:-.8px}}
    main{{display:grid;grid-template-columns:1fr 1fr;gap:18px}}
    section{{padding:20px 24px;background:white;border-radius:12px;border:1px solid #ccd5df}}
    section+section{{background:#e1f2ed;border-color:#b1d9cc}}
    h2{{font-size:20px;margin:0 0 16px;color:#1a5149}}
    pre{{font:20px/1.54 Menlo,monospace;margin:0}}
    footer{{margin-top:19px;color:#395267;font-size:17px}}
    </style>
    <header><strong>Open Prices · Open Food Facts</strong><span>Collected 12 December 2026</span></header>
    <h1>Price observation &nbsp; {row['id']}</h1>
    <main><section><h2>Saved Parquet row · selected fields</h2>
    <pre>date              {raw['date']}
price             {raw['price']}
currency          EUR
proof_type        PRICE_TAG
product_code      [masked]
location_id       [masked]</pre></section>
    <section><h2>Statistical projection · exact JSON</h2><pre>{text}</pre></section></main>
    <footer>EUR amounts use 100 cents per euro. The source is a data export. This view omits identifying columns.<br>
    Open Prices · ODbL 1.0 &nbsp; / &nbsp; prices.parquet SHA-256 {SOURCE['sha256'][:20]}…</footer></html>"""
    draw_dir.mkdir(parents=True, exist_ok=True)
    (draw_dir / (row["id"] + ".html")).write_text(html, encoding="utf-8")


def browser_capture(browser, draw_dir, dest, selected):
    dest.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=draw_dir) as tmp:
        for rid in selected:
            subprocess.run([str(browser), "--headless", "--disable-gpu", "--disable-background-networking",
                            "--no-first-run", "--no-default-browser-check", "--no-proxy-server",
                            "--user-data-dir=" + str(Path(tmp).resolve()), "--window-size=1140,540",
                            "--screenshot=" + str((dest / (rid + ".png")).resolve()),
                            (draw_dir / (rid + ".html")).resolve().as_uri()], check=True, timeout=35)


def main(args):
    parquet, app, scripts, work = args.parquet.resolve(), args.output, args.scripts, args.local
    if parquet.name != "prices.parquet":
        raise ValueError("Retain the exact raw file name prices.parquet")
    if work.resolve().is_relative_to(app.resolve()) or parquet.is_relative_to(app.resolve()):
        raise ValueError("The raw file and intermediate files must stay outside the projection directory.")
    data = extract(parquet)
    raw = local_sample(parquet)
    assert len(raw) == data["quality"]["selected_before_quality_checks"]
    quote_order, rows = projection(data["quotes"])
    assert len(rows) == 228
    expected = Counter((r["date"],r["price_minor"]) for r in data["quotes"])
    assert expected == Counter((r["date"],r["price_minor"]) for r in rows)
    ev = app / "evidence/data"
    work.mkdir(parents=True, exist_ok=True)
    save(app / FILE, {"observations": rows})
    fields = ["id", "location_id", "product_code", "product_product_name", "product_brands",
              "location_osm_name", "location_osm_address_city", "source_url", "product_url"]
    with (work / "parsed.jsonl").open("w", encoding="utf-8") as fp:
        for r in raw:
            metadata = {k:r[k] for k in fields if k in r}
            metadata.update(price=str(r["price"]), source_url=f"https://prices.openfoodfacts.org/api/v1/prices/{r['id']}",
                            product_url=f"https://world.openfoodfacts.org/product/{r['product_code']}")
            fp.write(json.dumps(dict(kind=KIND, source_id=SOURCE_ID, collected_at=COLLECTED, page=parquet.name,
                                     date=r["date"].isoformat(), fields=metadata), ensure_ascii=False) + "\n")
    dataset = dict(schema_version="pale.dataset.v1", dataset_id="pricewatch-observations-only",
                   version="1.0.0", description=METHOD, record_source_ids=[SOURCE_ID],
                   sources=[dict(source_id=SOURCE_ID, kind="reused", description=SOURCE["name"],
                                 uri=SOURCE["file_url"], license=SOURCE["license"], usage="permitted",
                                 collection=dict(method="Download the dated Parquet release", collected_at=COLLECTED),
                                 generation=None)],
                   transformations=["Preserve observation dates and convert exact EUR amounts to cents.",
                                    "Omit product, business, location, proof and contributor identities."],
                   expected_counts=dict(records=len(rows), assets=0),
                   quality_policy=dict(duplicate_records="reject", duplicate_assets="reject", missing_assets="allow_declared"),
                   review=dict(status="pending", reviewer=None, notes="Statistical evidence only. Review the separate application seed."))
    save(app / "contribution/dataset.json", dataset)
    save(ev / "labels.json", {r["id"]:dict(label="real",source_id=SOURCE_ID,
                                         collected_at=COLLECTED,page_sha256=SOURCE["sha256"]) for r in rows})
    kind=dict(kind=KIND,path="observations",id_field="id",date_field="date",public=True,
              catalogue=False, time_sensitive=True,identifying_fields=fields,text_fields=[],text_policy="facts-only")
    man=dict(schema="pale.real-data.v1",app="PriceWatch price-only projection",timezone="America/Chicago",
             product="Open Prices observations only",seed_files=[FILE],labels="evidence/data/labels.json",
             kinds=[kind],selection=("Five single-jar barcodes, three retailer chains, France, EUR price tags only. "
                                     "Exclude Drive, conflicts, repeated same-day observations and sub-cent values."),
             clocks={FILE:COLLECTED},product_counts=[dict(kind=KIND,count=len(raw),captured=SOURCE["collected_on"],
                    query="French shelf observations in the pinned source matching the scope before quality checks")],
             product_domains=["openfoodfacts.org","openstreetmap.org","carrefour.fr","auchan.fr","e.leclerc"],note=METHOD)
    save(ev / "real-data.json",man)
    subprocess.run([sys.executable, "-B", str(scripts / "collect_stats.py"), "--app", str(app),
                    "--raw", str(parquet.parent), "--parsed", str(work / "parsed.jsonl"), "--write"], check=True)
    # Use the exact draw from the unmodified standard checker.
    rng = random.Random(int(digest(ev / "labels.json")[:12], 16))
    chosen = rng.sample(sorted(r['id'] for r in rows),3)
    originals={r["id"]:r for r in raw}
    for row,q in zip(rows,quote_order):
        if row["id"] in chosen:
            draw_example(work, originals[q["id"]],row)
    print("Examples selected:",chosen)
    if args.chrome:
        browser_capture(args.chrome,work,ev/"examples",chosen)
    if not all((ev/"examples"/(rid+".png")).is_file() for rid in chosen):
        raise SystemExit("Capture the three local HTML comparisons as PNG with --chrome, then repeat.")
    with (ev/"real-data-report.md").open("w",encoding="utf-8") as fp:
        subprocess.run([sys.executable, "-B",str(scripts/"check_real_data.py"),"--app",str(app),
                        "--html",str(ev/"real-data-report.html")],stdout=fp, check=True)


if __name__ == "__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("parquet",type=Path)
    ap.add_argument("--scripts",type=Path,required=True)
    ap.add_argument("--output",type=Path,default=Path("projection"))
    ap.add_argument("--local",type=Path,required=True)
    ap.add_argument("--chrome",type=Path)
    main(ap.parse_args())
