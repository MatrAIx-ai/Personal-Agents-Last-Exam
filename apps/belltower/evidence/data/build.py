#!/usr/bin/env python3
"""Write the record-kind evidence of the delivered seeds: flat/, labels.json, real-data.json and record-kinds.md.

    python3 apps/belltower/evidence/data/build.py            # write the files
    python3 apps/belltower/evidence/data/build.py --check    # compare them with the seeds, change nothing

The repository's check (skills/env/skills/env-real-data) reads records from top-level lists. Belltower keeps the
revisions of an item inside the item, so flat/ holds each seed once more with one row per revision; every value is the
seed's own, and both runs rebuild the seed from its rows and compare. pages.json, the saved page behind every real
revision, is written on the contributor's machine and read here. Standard library only.
"""
import json, os, re, sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(os.path.dirname(HERE))
FULL, SAMPLE, FIXTURE = "datasets/full-window/seed.json", "datasets/real-sample/seed.json", "fixtures/minimal.json"
FLAT = {FULL: "evidence/data/flat/full-window.json", SAMPLE: "evidence/data/flat/real-sample.json",
        FIXTURE: "evidence/data/flat/minimal.json"}
CLOCKS = {FULL: "datasets/full-window/clock.json", SAMPLE: "datasets/real-sample/clock.json", FIXTURE: "fixtures/clock.json"}
GENERATORS = {FULL: "belltower-full-window-generator", SAMPLE: "belltower-real-sample-account", FIXTURE: "authored-history"}
GROUPS = {"fr": "belltower-full-window-federal-register", "wn": "belltower-full-window-wikinews", "sum": "belltower-full-window-summaries"}
FROM_HELPER = ("local_collection", "local_distributions", "leak_scan")  # written by collect_stats.py
HALDEN = "part of the invented city of Halden; its share was agreed in review (record-kinds.md)"
CORRECTED = "the original notice with the printed correction applied; the correction's own words are in the note"
SUMMARY = "Belltower's own summary of the page"
NINE = "; the page prints a date and no time, stored as 09:00 local time"
# The one summary whose page itself says 9:00 AM.
NINE_ON_PAGE = {"sum-2026-sacramento-dosrios.r1"}

OLDER = "notices_before_2025"
REVISION = {
    "id_field": "id", "public": True, "public_fields": ["headline", "body", "note", "permalink"], "identifying_fields": ["contact_officer"],
    "text_fields": ["headline", "body", "note"], "text_policy": "licensed",
    "text_policy_note": "Full texts only under terms that allow it: Federal Register (U.S. Government work, public domain) and Wikinews (CC BY 4.0). The 89 other bodies are Belltower's own summaries; of the publisher's text only the headline is kept.",
    "picture_fields": ["media"], "app_fields": ["kind", "received_at", "topics", "area_ids", "priority"],
}
PRIVATE = [
    ("follows", "the reader's follow rules", "id", "created_at", "the account holder's own settings"),
    ("read_marks", "what the reader marked as read", "id", "read_at", "one person's reading record"),
    ("clippings", "saved items with the reader's notes", "id", "created_at", "one person's notes"),
    ("notifications", "notifications to the reader", "id", "created_at", "written by the App from that person's own rules"),
    ("activity", "the account's activity log", "seq", "at", "written by the App for each arriving revision and each write"),
]


def load(path):
    with open(os.path.join(APP, path), encoding="utf-8") as f:
        return json.load(f)


def flatten(seed):
    """One row per revision and an ID for each read mark; everything else unchanged."""
    out = {}
    for key, value in seed.items():
        if key == "items":
            out["revisions"] = [{"id": f"{i['id']}.r{r['number']}", "item_id": i["id"],
                                 **{k: v for k, v in i.items() if k not in ("id", "revisions")}, **r}
                                for i in value for r in i["revisions"]]
        elif key == "read_marks":
            out[key] = [{"id": f"rm-{m['item_id']}.r{m['revision']}", **m} for m in value]
        else:
            out[key] = value
    return out


def unflatten(flat, item_keys):
    """The seed again, from its rows."""
    items = {}
    for row in flat["revisions"]:
        item = items.setdefault(row["item_id"], {"id": row["item_id"], **{k: row[k] for k in item_keys if k in row}, "revisions": []})
        item["revisions"].append({k: v for k, v in row.items() if k not in ("id", "item_id", *item_keys)})
    out = {}
    for key, value in flat.items():
        if key == "revisions":
            out["items"] = list(items.values())
        elif key == "read_marks":
            out[key] = [{k: v for k, v in m.items() if k != "id"} for m in value]
        else:
            out[key] = value
    return out


def real_group(item_id, seed):
    """The source of a real revision, or None for an invented one."""
    prefix = item_id.split("-")[0]
    if prefix not in GROUPS:
        return None
    return "federal-register-" + item_id[3:] if prefix == "fr" and seed == SAMPLE else GROUPS[prefix]


def build():
    seeds = {f: load(f) for f in FLAT}
    flat = {}
    for f, seed in seeds.items():
        flat[f] = flatten(seed)
        keys = sorted({k for i in seed["items"] for k in i} - {"id", "revisions"})
        if unflatten(flat[f], keys) != seed:
            sys.exit(f"{f}: the flat rows do not give the seed back")
    # The real-world sample repeats records of the evaluation dataset. Each real record is counted once: the sample's
    # file keeps only the others. The repeated revisions are the same print; the App's receipt and the photographs
    # chosen differ. One repeated place has a shorter name there (Chicago).
    have = {k: {r["id"]: r for r in flat[FULL][k]} for k in ("revisions", "sources", "areas")}
    repeated = {}
    for k, rows in have.items():
        again = [r for r in flat[SAMPLE][k] if r["id"] in rows]
        for r in again:
            other = rows[r["id"]]
            differ = {x for x in set(r) | set(other) if r.get(x) != other.get(x)}
            if not differ <= {"revisions": {"received_at", "media"}, "sources": set(), "areas": {"name"}}[k]:
                sys.exit(f"{SAMPLE}: {r['id']} differs from the evaluation dataset in {sorted(differ)}")
        repeated[k] = len(again)
        flat[SAMPLE][k] = [r for r in flat[SAMPLE][k] if r["id"] not in rows]
    # What is left of the sample's revisions was printed in 2013 and 2021: a list of its own, so that the count by
    # month of `revisions` is the evaluation window. The check wants every list in every file.
    for f in flat:
        flat[f][OLDER] = [r for r in flat[f]["revisions"] if r["published_at"] < "2025"]
        flat[f]["revisions"] = [r for r in flat[f]["revisions"] if r["published_at"] >= "2025"]

    saved = load("evidence/data/pages.json")
    pages, named = saved["pages"], saved["named_on"]
    invented = {r["id"] for k in ("sources", "areas") for r in seeds[FIXTURE][k]}
    labels, tally, used = {}, {}, set()

    def put(kind, f, rid, entry):
        tally.setdefault((kind, f), Counter())[entry["label"]] += 1
        old = labels.setdefault(str(rid), entry)
        if old is not entry:  # the same short ID in two seeds: both are synthetic, name the second generator too
            if old["label"] != "synthetic" or entry["label"] != "synthetic":
                sys.exit(f"{rid}: one ID with two labels")
            if entry["source_id"] != old["source_id"] and entry["source_id"] not in old.get("also", []):
                old.setdefault("also", []).append(entry["source_id"])

    def on_page(label, source, page, **more):
        used.add(page)
        p = pages[page]
        return {"label": label, "source_id": source, "collected_at": p["saved_at"], "page_sha256": p["sha256"], **more}

    summaries_at_nine = 0
    for f, seed in flat.items():
        synthetic = {"label": "synthetic", "source_id": GENERATORS[f]}
        for kind, r in [(k, r) for k in ("revisions", OLDER) for r in seed[k]]:
            source = real_group(r["item_id"], f)
            if source is None:
                entry = {**synthetic, "reason": HALDEN}
            elif r["item_id"].startswith("sum-"):
                nine = r["published_at"][11:19] == "09:00:00" and r["id"] not in NINE_ON_PAGE
                summaries_at_nine += nine
                entry = on_page("mixed", source, r["id"], fields=["body", "published_at"] if nine else ["body"], reason=SUMMARY + (NINE if nine else ""))
            elif r["item_id"].startswith("fr-") and r["type"] == "correction":
                entry = on_page("mixed", source, r["id"], fields=["body"], reason=CORRECTED)
            else:
                entry = on_page("real", source, r["id"])
            put(kind, f, r["id"], entry)
        for kind in ("sources", "areas"):
            for r in seed[kind]:
                if r["id"] in invented:
                    entry = {**synthetic, "reason": HALDEN}
                else:
                    page = named[r["id"]]
                    entry = {**on_page("real", real_group(page.split(".r")[0], f), page), "named_on": page}
                put(kind, f, r["id"], entry)
        for kind, _, idf, _, _ in PRIVATE:
            for r in seed[kind]:
                put(kind, f, r[idf], dict(synthetic))
    if used != set(pages):
        sys.exit("pages.json and the real revisions do not name the same pages")

    clocks = {FLAT[f]: load(CLOCKS[f])["initial_time"] for f in FLAT}
    path = os.path.join(HERE, "real-data.json")
    before = json.load(open(path, encoding="utf-8")) if os.path.exists(path) else {}
    selection = ("The evaluation dataset has 120 real items, about the number agreed in review, 3 to 7 for each month of 2025 and 2026, from 91 cities and towns: 19 Coast Guard notices "
                 "of enforcement and 12 Wikinews articles in full, because their terms allow it, and 89 dated local stories and announcements, found by searching month by month, as "
                 "summaries. The real-world sample adds two Coast Guard notices, of 2013 and 2021, that their publisher corrected. All the pages saved are in the seeds.")
    manifest = {
        "schema": "pale.real-data.v1",
        "app": "belltower",
        "timezone": "America/Chicago",
        "product": "GOV.UK news and notices (the layout of its pages only)",
        "seed_files": list(FLAT.values()),
        "seed_files_note": "The delivered seeds with one row per revision, because the check reads top-level lists only: " + "; ".join(f"{FLAT[f]} is {f}" for f in FLAT)
                           + ". build.py --check rebuilds each seed from its rows and compares. The real-world sample repeats "
                           + f"{repeated['revisions']} revisions, {repeated['sources']} sources and {repeated['areas']} areas of the evaluation dataset; each is counted once.",
        "clocks": clocks,
        "labels": "evidence/data/labels.json",
        "kinds": [
            {"kind": "revisions", "path": "revisions", "date_field": "published_at", **REVISION,
             "note": "Articles and public notices, one row per revision. A label covers what a publisher prints: headline, body, note, time, effective period, link and photographs. The fields in app_fields are the App's own filing of an item, set by us for every row. contact_officer is the name in a Federal Register notice's contact block, which the App leaves out; the leak scan looks for it."},
            {"kind": OLDER, "path": OLDER, "date_field": None, **REVISION,
             "note": "The two Coast Guard notices of the real-world sample, of 2013 and 2021, each with its printed correction. Same fields as revisions; kept apart because they lie outside the window of 2025 and 2026."},
            {"kind": "sources", "path": "sources", "id_field": "id", "date_field": None, "public": True,
             "public_fields": ["name"], "identifying_fields": [], "app_fields": ["kind", "license"],
             "note": "Publishers. The name is as a page of theirs prints it (named_on in labels.json); the kind and the licence line are the App's."},
            {"kind": "areas", "path": "areas", "id_field": "id", "date_field": None, "public": True,
             "public_fields": ["name"], "identifying_fields": [], "app_fields": ["level", "parent_id"],
             "note": "Places the items are about. The name is on a page of theirs (named_on in labels.json); the level and the parent are the App's."},
            *({"kind": k, "path": k, "id_field": i, "date_field": d, "public": False, "reason": why} for k, _, i, d, why in PRIVATE),
        ],
        "pictures": {"licence": "14 photographs from Wikimedia Commons, each under the licence its file page gives (CC BY 3.0 and 4.0, CC BY-SA 2.0, 3.0 and 4.0, CC0, public domain) and shown with its credit: contribution/assets.catalog.json, contribution/dataset.json."},
        "selection": selection,
        "product_domains": ["gov.uk"],
        **{k: before[k] for k in FROM_HELPER if k in before},
    }

    n = lambda kind, f, *ls: sum(tally[kind, f][x] for x in (ls or ("real", "mixed", "filled", "synthetic"))) if (kind, f) in tally else 0
    local = {x["kind"]: x["records"] for x in before.get("local_collection", [])}
    total = Counter()
    rows = []
    names = {"revisions": "articles and notices, one row per revision", OLDER: "the sample's notices of 2013 and 2021", "sources": "publishers", "areas": "places"}
    why = {"revisions": "the synthetic history of the approved plan, less what the review replaced", OLDER: "", "sources": "the six invented publishers of Halden",
           "areas": "Halden and its eight areas", **{k: w for k, _, _, _, w in PRIVATE}}
    ids = {"revisions": "`belltower-full-window-federal-register`, `-wikinews`, `-summaries`", OLDER: "`federal-register-2013-23383`, `-2021-15986`",
           "sources": "the pages of their items", "areas": "the pages of their items"}
    for kind, what in [*names.items(), *((k, w) for k, w, *_ in PRIVATE)]:
        c = [sum(tally[kind, f][x] for f in FLAT if (kind, f) in tally) for x in ("real", "mixed", "filled", "synthetic")]
        total.update({f: n(kind, f) for f in FLAT})
        total.update(dict(zip("RMFS", c)))
        rows.append(f"| {what[0].upper() + what[1:]} (`{kind}`) | {'yes' if kind in names else 'no'} | no | {ids.get(kind, '')} | {local.get(kind, '') if kind in names else ''} | "
                    f"{n(kind, FULL):,} | {n(kind, SAMPLE):,} | {n(kind, FIXTURE):,} | {c[0]} / {c[1]} / {c[2]} / {c[3]:,} | {why[kind]} |")
    full = Counter(("full text" if r["item_id"][:3] in ("fr-", "wn-") else "summary") if real_group(r["item_id"], FULL) else "synthetic" for r in flat[FULL]["revisions"])
    archived = sum("archived_at" in p for p in pages.values())
    summary_pages = [p for k, p in pages.items() if k.startswith("sum-")]
    doc = f"""# Record kinds: Belltower

Collected: 3 and 4 December 2026; every real record was compared again with a saved copy of its page on 29 December 2026.
Seeds: `{FULL}` (the delivered evaluation dataset, clock {clocks[FLAT[FULL]]}), `{SAMPLE}`
(the small real-world sample, clock {clocks[FLAT[SAMPLE]]}) and `{FIXTURE}` (the smoke-test fixture, clock
{clocks[FLAT[FIXTURE]]}).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Chicago.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | Evaluation dataset | Sample, beyond it | Fixture | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
{chr(10).join(rows)}
| **All** | | | | | **{total[FULL]:,}** | **{total[SAMPLE]:,}** | **{total[FIXTURE]:,}** | **{total['R']} / {total['M']} / {total['F']} / {total['S']:,}** | |

The real-world sample repeats {repeated['revisions']} revisions, {repeated['sources']} sources and {repeated['areas']} areas of the evaluation dataset; they are counted once, there. The
account holder's `preferences` are a single object, not a list, so the check does not count them; the leak scan reads
them like everything else.

## Why most items are synthetic

The advisory notes of the report flag every month of `revisions` below 80% real. That is the agreed scope:

- The approved plan collects nothing (`proposals/environment/belltower.md`, "Data and image collection": N/A). Its history
  is written about an invented city, so that corrections, retractions and copies that name what they copied can be tested
  against known facts and no invented correction is attributed to a real publisher.
- The data review of 4 December 2026 on [PR #172](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/172) asked for real items in place of synthetic ones, as many as practical (about
  120 agreed), with the total kept at 869 items, full text only where the publisher allows it and summaries for the rest.
  `datasets/full-window/README.md` and `replaced.json` say which item each real one replaced.

So the evaluation dataset has 120 real items (3 to 7 in every month) among 869, in {full['full text'] + full['summary']} of its {sum(full.values())} revisions: {full['full text']} with the
publisher's text and {full['summary']} as summaries. Of its publishers and places, 87 of 93 and 95 of 104 are real.

## What each label means here

- **real** ({total['R']}): the record carries what its page prints. Federal Register notices: the text from the docket line to the
  signature, without the contact block (in the real-world sample, the parts its card names); the signs ° and § stand for
  the plain-text copy's `[deg]` and `Sec.`; the page gives a date, stored as 00:00 Eastern. Wikinews: the article's paragraphs and the revision's own time. Publishers and
  places: the name; `labels.json` says which page prints it (`named_on`).
- **mixed** ({total['M']}): {full['summary']} summaries, where the headline, date, publisher and link are the publisher's and the `body` is
  Belltower's own (for {summaries_at_nine} of them the page prints no time of day, and `published_at` is 09:00 local time); and the two
  Federal Register corrections of the real-world sample, whose `body` is the first notice with the printed correction applied.
- **synthetic** ({total['S']:,}): everything about Halden, and everything the reader did.

`kind` (article or notice), `received_at`, `topics`, `area_ids` and `priority` of an item, `kind` and `license` of a
source, and `level` and `parent_id` of an area are the App's own filing. They are ours in every row, real ones included, and no label covers them.

## The comparison of 29 December 2026

`pages.json` lists the saved page behind each of the {len(pages)} real revisions: address, size, SHA-256 and time. The pages stay on
the contributor's machine; {archived} of the {len(summary_pages)} summary pages are the Internet Archive's copies, whose address holds the capture
time, so anyone can open the same page. Texts were compared word by word, summaries by headline, time, publisher and the
numbers and names they state. {len(CHANGES)} of the 120 items were corrected in `datasets/full-window/collected.json`:

| What was wrong | Items |
| --- | --- |
{chr(10).join(f"| {what} | {', '.join(f'`sum-{i}`' for i in items)} |" for what, items in GROUPED)}

## How the seeds were chosen

{selection} In `real-data.json`, `local_collection` gives the records by source and by month, the pages, their total size and the
SHA-256 of the sorted file list, as `collect_stats.py` wrote them.

## Files

- `flat/`: the three seeds with one row per revision, which is the form the check can read, and the two notices from before
  2025 in a list of their own. Generated; the App never loads them.
- `labels.json`: one label per record. Short IDs that occur in more than one seed (`fl-0001`, the first rows of the
  activity log) name every generator (`also`).
- `examples/`: the records the check drew, each beside its page.
- `real-data-report.md` and `.html`: the output of the check at this revision.

From the repository root:

```
python3 apps/belltower/evidence/data/build.py --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/belltower
```
"""
    dump = lambda o, **k: json.dumps(o, ensure_ascii=False, **k) + "\n"
    lines = lambda o: "{\n" + ",\n".join(f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in o.items()) + "\n}\n"

    def rows_file(seed):
        parts = []
        for k, v in seed.items():
            body = "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in v) + "\n]" if isinstance(v, list) and v else json.dumps(v, ensure_ascii=False)
            parts.append(f"{json.dumps(k)}: {body}")
        return "{\n" + ",\n".join(parts) + "\n}\n"

    files = {FLAT[f].split("evidence/data/")[1]: rows_file(flat[f]) for f in FLAT}
    files.update({"labels.json": lines(labels), "real-data.json": dump(manifest, indent=2), "record-kinds.md": doc})
    return files, len(labels), sum(total[f] for f in FLAT)


# What the comparison corrected (IDs without "sum-").
LINKS = ["2026-pittsburgh-markets", "2025-duluth-i35"]
WRONG_DAY = ["2025-fortwayne-acpl", "2026-porterville-library", "2026-memphis-schools", "2026-kc-united-market", "2026-clark-schools", "2026-bvsd-schools"]
ONLY_TIME = ["2025-richmond-water", "2025-sanjose-fmsd", "2025-toronto-potholes", "2025-summerlin-wholefoods", "2025-miami-lumber-fire",
             "2025-mta-queens-ambassadors", "2025-atl-xpress", "2025-wmata-bbn", "2025-elgin-u46", "2025-norwalk-schools", "2025-atlanta-grocery",
             "2025-aline-pomona", "2025-cook-flu", "2026-maplewood-library", "2026-toronto-snow", "2026-wccusd-cuts", "2026-laverne-bikes",
             "2026-pittsburgh-markets", "2026-jjhill-library", "2026-southpas-fremont", "2026-albany-solano", "2026-dorchester-schools",
             "2026-nashville-schools", "2026-fresno-schools", "2026-stpaul-aldi", "2026-pinehurst-station", "2026-philly-cityhall-bikelane",
             "2026-siouxfalls-sixmile", "2026-stl-schools", "2026-mission-library", "2026-lasvegas-swearing-in"]
CHANGES = {*LINKS, *WRONG_DAY, *ONLY_TIME}
GROUPED = [
    ("The date: one day off, for five of them because the page's UTC time was read as local", WRONG_DAY),
    ("The time of day: stored as 09:00 although the page states a time (Fresno: the page's UTC time read as local)", ONLY_TIME),
    ("The link: the city's page is gone, and the same release is on its bulletin service; Minnesota's transport department removed its 2025 releases, and the Archive has the page", LINKS),
]


def main():
    files, n, total = build()
    stale = []
    os.makedirs(os.path.join(HERE, "flat"), exist_ok=True)
    for name, text in files.items():
        path = os.path.join(HERE, name)
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old == text:
            continue
        stale.append(name)
        if "--check" not in sys.argv:
            with open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write(text)
    if "--check" in sys.argv:
        print(f"{total:,} records, {n:,} labels: " + ("match the seeds" if not stale else "STALE: " + ", ".join(stale)))
        sys.exit(1 if stale else 0)
    print(f"{total:,} records, {n:,} labels; written: {', '.join(stale) or 'nothing (all up to date)'}")


if __name__ == "__main__":
    main()
