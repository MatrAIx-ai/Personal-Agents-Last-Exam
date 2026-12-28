#!/usr/bin/env python3
"""Regenerate normalized Product Safety Board dataset from dataset/raw/*.json.

Transform mirrors the frontend load-time transform (debranding included),
plus normalized-only fields documented in dataset/README.md
(products[], revisions[], historyUnavailable, per-record provenance).
Raw files are never edited. Run: python3 scripts/build-dataset.py
"""
import json, re, collections
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
DS = APP / "dataset"

DEBRAND = [
    (re.compile(r"U\.S\. Consumer Product Safety Commission"), "Product Safety Board"),
    (re.compile(r"Consumer Product Safety Commission"), "Product Safety Board"),
    (re.compile(r"\bCPSC['’]s\b"), "PSB's"),
    (re.compile(r"\bCPSC\b"), "PSB"),
    (re.compile(r"(https?://)?(www\.)?cpsc\.gov[^\s,)]*", re.I), "psb.example"),
    (re.compile(r"(https?://)?(www\.)?saferproducts\.gov[^\s,)]*", re.I), "psb.example"),
]
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
WEBSITE = re.compile(r"https?://[^\s,)]+[^\s,).]")
PHONE = re.compile(r"\b\d{3}-\d{3}-\d{4}\b")
SOLD_AT = re.compile(r"^(Sold (?:Online |Exclusively )?At:?)\s*\n?([\s\S]*)$", re.I)

def ve(s):
    t = re.sub(r"\s+\n", "\n", s or "").strip()
    for pat, rep in DEBRAND:
        t = pat.sub(rep, t)
    return t

def sold_at(retailers):
    label, text, extra = "Sold At:", "", []
    for i, r in enumerate(retailers or []):
        name = r.get("Name") or ""
        m = SOLD_AT.match(name)
        if i == 0 and m:
            label = m.group(1) if m.group(1).endswith(":") else m.group(1) + ":"
            text = m.group(2).strip()
        elif i == 0:
            text = name.strip()
        else:
            extra.append(name.strip())
    return label, ve(text), [ve(x) for x in extra]

def names(items):
    return [ve(x.get("Name")) for x in items or []]

def gap_text(query_end):
    """The days after the last query end are not collected; they were in the future at pull time."""
    import datetime
    nxt = (datetime.date.fromisoformat(query_end) + datetime.timedelta(days=1)).isoformat()
    if nxt > "2026-12-31":
        return "none: the window 2025-01-01..2026-12-31 is fully queried"
    return (f"{nxt}..2026-12-31: not yet collected (future at the last pull, query end {query_end}); "
            "re-pull December 2026 after month end before final acceptance")

def main():
    pool = json.loads((DS / "image-pool.json").read_text())
    pool_keys = {im["poolKey"] for im in pool["images"]}
    raw_files = sorted((DS / "raw").glob("recalls-*.json"))
    records, by_month, crawled, queries = [], collections.OrderedDict(), [], []
    for f in raw_files:
        d = json.loads(f.read_text())
        prov = d["_provenance"]
        # A monthly file can hold more than one pull (for example a late-month supplement). Each record takes
        # the query URL and crawl time of the pull that returned it.
        pulls = prov.get("pulls") or [prov]
        pull_of = {i: pl for pl in pulls for i in pl.get("recallIds", [])}
        for pl in pulls:
            crawled.append(pl.get("crawled") or pl.get("crawledAt"))
            queries.append(pl.get("queryUrl") or pl.get("source"))
        month = f.stem.replace("recalls-", "")
        by_month[month] = {"real": len(d["recalls"]), "generated": 0}
        for e in d["recalls"]:
            src = pull_of.get(e["RecallID"], prov)
            date = e["RecallDate"][:10]
            last = (e.get("LastPublishDate") or "")[:10]
            tail = e["URL"].split("/Recalls/", 1)[1].rstrip("/") if "/Recalls/" in e["URL"] else f"{date[:4]}/recall-{e['RecallID']}"
            year, _, slug = tail.partition("/")
            slug = slug or f"recall-{e['RecallID']}"
            label, text, extra = sold_at(e.get("Retailers"))
            contact = ve(e.get("ConsumerContact"))
            first = (e.get("Products") or [{}])[0]
            num = e.get("RecallNumber") or ""
            images = []
            for i, im in enumerate(e.get("Images") or [], 1):
                key = f"{e['RecallID']}-{i}"
                if key in pool_keys:
                    images.append({"poolKey": key, "caption": ve(im.get("Caption")),
                                   "sourceUrl": im.get("URL")})
                else:
                    images.append({"poolKey": None, "placeholder": True,
                                   "placeholderReason": "not sampled into image pool; photo file not downloaded, metadata preserved",
                                   "caption": ve(im.get("Caption")), "sourceUrl": im.get("URL")})
            records.append({
                "id": e["RecallID"],
                "number": f"{num[:2]}-{num[2:]}" if len(num) == 5 else num,
                "recallNumberRaw": num,
                "date": date, "lastPublishDate": last,
                "year": year, "slug": slug, "path": f"#/Recalls/{year}/{slug}",
                "title": ve(e.get("Title")),
                "productName": ve(first.get("Name")),
                "productType": ve(first.get("Type")),
                "categoryId": first.get("CategoryID") or "",
                "products": [{"name": ve(p.get("Name")), "description": ve(p.get("Description")),
                              "model": p.get("Model") or None, "type": ve(p.get("Type")),
                              "categoryId": p.get("CategoryID") or "",
                              "numberOfUnits": ve(p.get("NumberOfUnits"))}
                             for p in e.get("Products") or []],
                "description": ve(e.get("Description")),
                "hazard": "\n\n".join(ve(h.get("Name")) for h in e.get("Hazards") or []),
                "remedy": "\n\n".join(ve(r.get("Name")) for r in e.get("Remedies") or []),
                "remedyOptions": [o.get("Option") for o in e.get("RemedyOptions") or [] if o.get("Option")],
                "units": "; ".join(x for x in (ve(p.get("NumberOfUnits")) for p in e.get("Products") or []) if x),
                "injuries": "\n\n".join(ve(i.get("Name")) for i in e.get("Injuries") or []),
                "soldAtLabel": label, "soldAt": text, "extraRetailers": extra,
                "importers": names(e.get("Importers")),
                "distributors": names(e.get("Distributors")),
                "manufacturers": names(e.get("Manufacturers")),
                "countries": [c.get("Country") for c in e.get("ManufacturerCountries") or []],
                "upcs": [u.get("UPC") for u in e.get("ProductUPCs") or [] if u.get("UPC")],
                "models": [p.get("Model") for p in e.get("Products") or [] if p.get("Model")],
                "contact": contact,
                "contactWebsite": (WEBSITE.search(contact).group(0) if WEBSITE.search(contact) else None),
                "contactEmail": (EMAIL.search(contact).group(0) if EMAIL.search(contact) else None),
                "contactPhone": (PHONE.search(contact).group(0) if PHONE.search(contact) else None),
                "images": images,
                "inconjunctions": [x.get("URL") for x in e.get("Inconjunctions") or [] if x.get("URL")],
                "sourceUrl": e.get("URL"),
                "revisions": [],
                "historyUnavailable": bool(last and last != date),
                "provenance": {"label": "real",
                               "source": src.get("source"),
                               "crawledAt": src.get("crawled") or src.get("crawledAt"),
                               "sourceFile": f"raw/{f.name}"},
            })
    records.sort(key=lambda r: (r["date"], r["id"]), reverse=True)
    ends = sorted(re.search(r"RecallDateEnd=(\d{4}-\d{2}-\d{2})", q).group(1) for q in queries if q and "RecallDateEnd=" in q)
    query_end = ends[-1]
    assert len({r["id"] for r in records}) == len(records), "duplicate RecallID"
    out = {"_provenance": {
               "label": "real",
               "note": "Normalized form of the raw CPSC API records in raw/ (" + str(len(raw_files)) + " monthly files, RecallDate queries 2025-01-01.." + query_end + "); field-for-field the transform the frontend applies at load time (debranding included), plus products[]/revisions[]/historyUnavailable. Raw records stay verbatim in raw/. Regenerate with scripts/build-dataset.py; never hand-edit.",
               "source": "CPSC Recall Retrieval Web Service (saferproducts.gov), monthly RecallDate pulls; exact query URL per record in provenance.source",
               "crawledAt": max(c for c in crawled if c)},
           "recalls": records}
    (DS / "recalls.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")

    sample_ids = [11080, 11081, 11082, 11083, 11084, 11085]
    sample = {"_provenance": {"label": "real",
                              "note": "Frozen sample split: the original 6 development-sample records (RecallIDs 11080-11085, RecallDate 2026-12-03), chosen so existing oracle pins and household seeds stay comparable. Full set is recalls.json.",
                              "sourceFile": "recalls.json"},
              "recalls": [r for r in records if r["id"] in sample_ids]}
    (DS / "recalls.sample.json").write_text(json.dumps(sample, indent=1, ensure_ascii=False) + "\n")

    dates = [r["date"] for r in records]
    coverage = {
        "_provenance": {"label": "real",
                        "note": "Coverage accounting for the Product Safety Board dataset. Counts are computed from the records on disk, never estimated. Regenerate with scripts/build-dataset.py."},
        "window": {"start": "2025-01-01", "end": "2026-12-31", "basis": "RecallDate"},
        "snapshot": {"crawledAt": max(c for c in crawled if c),
                     "queryWindow": "2025-01-01.." + query_end + " (monthly; December 2026 in two pulls)" if len(ends) > len(raw_files) else "2025-01-01.." + query_end + " (monthly)",
                     "records": len(records),
                     "uniqueRecallIds": len({r["id"] for r in records}),
                     "recallDateRange": [min(dates), max(dates)]},
        "byMonth": dict(by_month),
        "gaps": [gap_text(query_end),
                 "pre-revision text unavailable for records whose LastPublishDate differs from RecallDate (historyUnavailable=true); pull is RecallDate-keyed current form only",
                 "photos: only the 13 sampled pool images are downloaded; all other records carry image metadata with placeholder=true"],
        "images": {"poolSize": len(pool["images"]),
                   "recordsWithImages": sum(1 for r in records if r["images"]),
                   "imageMetadataTotal": sum(len(r["images"]) for r in records),
                   "placeholderImages": sum(1 for r in records for im in r["images"] if im.get("placeholder"))},
        "sampleFull": {"sample": "recalls.sample.json: frozen original 6 records (RecallIDs 11080-11085)",
                       "full": f"recalls.json: {len(records)} real records, RecallDate {min(dates)}..{max(dates)}"}}
    (DS / "coverage.json").write_text(json.dumps(coverage, indent=1, ensure_ascii=False) + "\n")
    print(f"records={len(records)} unique={len({r['id'] for r in records})} "
          f"range={min(dates)}..{max(dates)} sample={len(sample['recalls'])}")
    print("byMonth:", dict(by_month))

if __name__ == "__main__":
    main()
