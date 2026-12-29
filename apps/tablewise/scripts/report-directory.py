"""Audit seeded profiles and times. Pass --archive to refresh evidence from local captures."""
import argparse
import base64
from collections import Counter
from datetime import datetime
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import random
import re
import subprocess
import sys
from zoneinfo import ZoneInfo


ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT.parents[1] / ".artifacts" / "tablewise-directory"
EVIDENCE = ROOT / "evidence/data"
FIXTURES = ROOT / "fixtures"
SEED = "fixtures/evaluation.json"
ZONE = ZoneInfo("America/Los_Angeles")
SELECTION = (
    "Retain all 236 distinct Los Angeles listings in the archive. Keep the 55 profiles with published "
    "addresses and restaurant links first. The 181 remaining cards have names, cuisines and neighborhoods "
    "but no verified street address or profile URL. Preserve unknown values. Match the December 8 search "
    "by exact business name, cuisine and neighborhood. Keep different locations of a chain separate."
)
PRIVATE = {
    "grants": ("expires_at", "Local authorization limits"),
    "holds": (None, "Diner's temporary seat claims"),
    "previews": (None, "Diner's booking estimates"),
    "reservations": ("confirmed_at", "Diner's bookings and nested changes"),
    "receipts": ("at", "Generated receipts for those bookings"),
    "inquiries": (None, "Private event requests"),
    "quotes": (None, "Individual event proposals"),
    "refunds": ("at", "Diner's repayment events"),
    "notices": (None, "Diner's outbound messages"),
    "history": ("date", "Diner's past visits"),
}
SIMULATION = "No observed sitting for this service. Local test inventory only."


def read(path):
    return json.loads(path.read_text())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def manifest(snapshot, search):
    common = dict(public=True, id_field="id", identifying_fields=[])
    kinds = [
        dict(**common, kind="venues", path="venues", date_field=None, catalogue=True,
             filters=["cuisine", "neighborhood"], distribution_fields=["cuisine", "neighborhood"],
             public_fields=["name", "listing.name", "listing.address", "listing.phone", "listing.website",
                            "listing.url", "listing.photo_url"],
             text_fields=["description", "listing.details.parking", "listing.reviews[].text"], text_policy="rewritten",
             picture_fields=["listing.photo_url"]),
        dict(**common, kind="slots", path="slots", date_field="starts_at", time_sensitive=True),
    ]
    for name, (date, reason) in PRIVATE.items():
        kinds.append(dict(kind=name, path=name, public=False, id_field="id", date_field=date,
                          reason=reason, people="invented"))
    query = "Los Angeles, 2026-12-08, 19:00, party of two"
    return dict(schema="pale.real-data.v1", app="tablewise", product="OpenTable", timezone=ZONE.key,
                seed_files=[SEED], labels="evidence/data/labels.json", kinds=kinds, selection=SELECTION,
                product_domains=["opentable.com", "otstatic.com"],
                product_counts=[
                    dict(kind="venues", query=query+" (viewport)", count=667, captured="2026-12-08",
                         evidence="evidence/layout/shots/reference-search.jpg"),
                    dict(kind="slots", query=query+" (visible buttons on first 50 cards)",
                         count=snapshot["captured_times"], captured=search["collected_at"]),
                ],
                pictures=dict(licence="Wikimedia Commons GUI images use CC BY 2.0, CC BY 4.0, CC BY-SA 4.0, CC0 or public domain. See scripts/photos.json.",
                              policy="OpenTable photos remain external links. Only independently licensed images of the same branch appear locally."),
                clocks={SEED: read(FIXTURES / "evaluation-clock.json")["initial_time"]},
                note="Labels refer to the evaluation seed. See record-kinds.md for the earlier default clock "
                     "and the distinction between negative results and selectable times. "
                     "Review texts are editorial summaries. Reviewer identities are omitted.")


def audit(seed, directory, search, clock):
    """Require exact public facts under both clocks and a one-to-one match for observed times."""
    by_name = {row["name"]: row for row in directory}
    ids = {v["id"]: v["name"] for v in seed["venues"]}
    if len(by_name) != len(directory) or len(ids) != len(directory):
        raise ValueError("Duplicate business name or ID")
    cards = {}
    for card in search["cards"]:
        name = card["name"]
        if card["profile_name"] != name or name not in by_name or name in cards:
            raise ValueError(f"Unmatched or duplicate branch {name}")
        if any(card[k] != by_name[name].get(k) for k in ("cuisine", "area", "band")):
            raise ValueError(f"Inconsistent area, cuisine or price band for {name}")
        if (len(card["buttons"]) != 5 or [t for t in card["buttons"] if t] != card["times"]
                or set(card.get("bonus_points", {})) - set(card["times"])
                or card.get("times_left", len(card["times"])) != len(card["times"])):
            raise ValueError(f"Invalid captured time buttons for {name}")
        # The snapshot can differ from a later directory total or omit a field.
        # Compare the entire dated card. Never backfill from the main profile.
        cards[name] = {k: search[k] for k in ("date", "query", "party_size", "page_sha256")}
        cards[name].update({k: value for k, value in card.items() if k not in ("name", "profile_name", "times")})
    expected = {(card["profile_name"], time) for card in search["cards"]
                if card["profile_name"] for time in card["times"]}
    if set(ids.values()) != set(by_name) or len(seed["venues"]) != len(directory):
        raise ValueError("Seed and public directory have different venue sets")
    for v in seed["venues"]:
        p = by_name[v["name"]]
        basis = "filled" if clock[:10] < p["collected_at"] else "real"
        reviews = [r for r in p.get("reviews", []) if r["date"] < clock[:10]]
        expected_profile = dict(p, reviews=reviews, basis=basis)
        if p.get("rating_snapshot", {}).get("date", "") > clock[:10]:
            del expected_profile["rating_snapshot"]
        if v["name"] in cards:
            expected_profile["search_card"] = cards[v["name"]]
        if v["listing"] != expected_profile:
            raise ValueError(f"Public profile diverged from capture at {v['id']}")
        if v["cuisine"] != p["cuisine"] or v["neighborhood"] != p["area"]:
            raise ValueError(f"Venue filter fields diverged at {v['id']}")
    for slot in seed["slots"]:
        if "source_page_sha256" not in slot:
            if "url" not in by_name[ids[slot["venue_id"]]]:
                raise ValueError(f"Unexpected simulated inventory on a partial card at {slot['id']}")
            continue
        when = datetime.fromisoformat(slot["starts_at"]).astimezone(ZONE)
        pair = ids[slot["venue_id"]], when.strftime("%H:%M")
        if (slot["source_page_sha256"] != search["page_sha256"] or pair not in expected
                or when.date().isoformat() != search["date"] or slot["party_sizes"] != [search["party_size"]]):
            raise ValueError(f"Unexpected public time at {slot['id']}")
        expected.remove(pair)
    if expected:
        raise ValueError(f"Seed is missing {len(expected)} captured times")


def record_labels(seed, search):
    result = {}
    for v in seed["venues"]:
        p = v["listing"]
        source = search["source_id"] if p["page_sha256"] == search["page_sha256"] else "opentable"
        if p["basis"] == "filled":
            result[v["id"]] = dict(label="filled", based_on={"source_id":source,
                                                            "collected_at":p["collected_at"],
                                                            "page_sha256":p["page_sha256"]})
            continue
        result[v["id"]] = dict(label="mixed", source_id=source, collected_at=p["collected_at"],
                               page_sha256=p["page_sha256"], fields=["max_party_size", "terms"],
                               reason="Published listing with local party limit and default booking rules.")
    for slot in seed["slots"]:
        if slot.get("source_page_sha256"):
            result[slot["id"]] = dict(label="mixed", source_id=search["source_id"],
                                      page_sha256=search["page_sha256"], collected_at=search["collected_at"],
                                      fields=["capacity", "external_booked_seats", "release_at", "duration_minutes"],
                                      reason="Observed guest count and time. Local capacity, release and duration.")
        else:
            result[slot["id"]] = dict(label="synthetic", reason=SIMULATION)
    for kind in PRIVATE:
        for item in seed[kind]:
            result[item["id"]] = dict(label="synthetic")
    sizes = {k: len(v) for k, v in seed.items() if isinstance(v, list)}
    if set(sizes) != set(PRIVATE) | {"venues", "slots"} or len(result) != sum(sizes.values()):
        raise ValueError("Unexpected record kinds or duplicate IDs")
    return result


def distribution(rows, field):
    return dict(sorted(Counter(str(r.get(field, "unknown")) for r in rows).items()))


def record_table(seed, default, labels, doc, snapshot, search):
    stats = {row["kind"]: row for row in doc["local_collection"]}
    lines = [
        "# Tablewise record kinds",
        "",
        "OpenTable, Los Angeles. The evaluation window runs from January 2025 through December 2026. "
        "All month boundaries use America/Los_Angeles. The table labels `fixtures/evaluation.json` at "
        + doc["clocks"][SEED] + ". The last column counts the same kinds in `fixtures/minimal.json`.",
        "",
        "| Kind | Public | Time-sensitive | Source | Local | Evaluation | Real / mixed / filled / synthetic | Reason for simulation | Default |",
        "| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: |"
    ]
    for k in doc["kinds"]:
        key = k["kind"]
        counts = Counter(labels[r["id"]]["label"] for r in seed[key])
        breakdown = " / ".join(str(counts[n]) for n in ("real", "mixed", "filled", "synthetic"))
        reason = k.get("reason", "Local party limits and terms" if key == "venues" else SIMULATION)
        source = {"venues": "opentable, opentable-search", "slots": "opentable-search, authored"}.get(key, "authored")
        lines.append(f"| {key} | {'yes' if k['public'] else 'no'} | {'yes' if k.get('time_sensitive') else 'no'} | "
                     f"{source} | {stats.get(key, {}).get('records', '—')} | {len(seed[key])} | {breakdown} | "
                     f"{reason} | {len(default[key])} |")
    query = snapshot["query"]
    lines.extend([
        "", "## What the counts mean", "", SELECTION, "",
        f"The local index contains {len(snapshot['pages'])} files ({snapshot['raw_bytes']:,} bytes). "
        "The [source manifest](../../fixtures/source-manifest.json) gives every URL, size and SHA-256. "
        "The [skill manifest](real-data.json) counts one primary page per parsed row. "
        "Secondary pages can supply menu items, contacts, ratings and reviews. "
        "Their digests remain in `listing.source_hashes`.", "",
        f"The [viewport](../layout/shots/reference-search.jpg) reports **667** restaurants for December 8 at 7 pm, "
        f"party of two. The separate [full-page capture](../../../../docs/validation/tablewise-review/reference/opentable-search.jpg) "
        f"reports **{search['count']}** for that query. The visible {len(search['cards'])} cards contain "
        f"{snapshot['captured_times']} time buttons. Tablewise has {snapshot['matched_times']} of those times at "
        f"**{snapshot['matched_search_cards']}** matching restaurants. The other profiles have no verified availability "
        "for that search. Neither product total is a count of captured records.", "",
        "Each dated `listing.search_card` stores its own ratings and counts. The 50 cards include 49 booking totals, "
        "12 badges and 49 bonus-point labels. Umaya's booking total is absent. The later mobile captures and "
        "the desktop viewport are outside this transcription. See the [snapshot notes](../../PROVENANCE.md).", "",
        f"The December 16 archive at {query['time']} for two reports {query['total']} open restaurants. "
        f"Its {snapshot['unavailable_cards']} visible cards each reported no online availability. "
        "These negative observations count toward the local total only. They do not establish that a restaurant was sold out. "
        "There is no public sitting sample for four or eight, or for any other evening.", "",
        "The [default seed](../../fixtures/minimal.json) at " + read(FIXTURES / "clock.json")["initial_time"] +
        " uses the same businesses. It labels earlier profile views `filled` and excludes reviews on or after the clock. "
        "The recorded time buttons are replayed as a scenario. The product does not disclose capacity or release rules. "
        "The 2025–26 private history and other service schedules are synthetic. "
        "The [default labels](default-labels.json) are separate from the evaluation labels to avoid double-counting shared IDs.", "",
        "## Attributes attached to listings", "",
        "Counts below describe fields inside the venue records. The report never counts them as extra restaurants. "
        "Each dated rating has an editorial summary. No reviewer names or quotations are included. "
        "The earlier Javier’s aggregate and category scores become visible on December 8.", "",
        "The archive contains 230 paired ratings and counts. Seven counts are explicitly zero. Six full profiles "
        "lack a pair. The price filter has 80 sourced values and 156 unknowns. The [source notes](../../PROVENANCE.md) "
        "describe the separate observations for Leona’s and Katsumura.", "",
        "| Field | Venues | Evaluation facts | Default facts |",
        "| --- | ---: | ---: | ---: |",
    ])
    for key, count in snapshot["selected_with"].items():
        def size(data):
            return sum(len(v["listing"].get(key, [])) if key in snapshot["nested_records"]
                       else int(key in v["listing"]) for v in data["venues"])
        lines.append(f"| {key} | {count} | {size(seed)} | {size(default)} |")
    lines.extend(["", "## Filter coverage", "",
                  "Directory columns cover all parsed profile and area cards. The last two columns compare the December 8 "
                  "search for two on the same visible sample, using each venue once even if it offers several times. "
                  "OpenTable displayed 50 cards on the first page. Full per-filter totals across all pages are unknown. "
                  "Price-band codes 2, 3 and 4 represent up to $30, $31–50 and $50 or more, respectively. "
                  "An em dash indicates no records for that value.", "",
                  "| Filter | Value | Local directory | Seed | Under five in seed | OpenTable first page | Matching seed results |",
                  "| --- | --- | ---: | ---: | --- | ---: | ---: |"])
    for key, field in [("area", "neighborhood"), ("cuisine", "cuisine"), ("band", "band")]:
        group = distribution([v["listing"] for v in seed["venues"]], key)
        local = doc["local_distributions"]["venues"][field]
        visible = distribution(snapshot["search_filters"].values(), key)
        matched = {card["profile_name"] for card in search["cards"] if card.get("profile_name")}
        results = distribution([v["listing"] for v in seed["venues"] if v["name"] in matched], key)
        for value in sorted(set(group) | set(local) | set(visible)):
            n = group.get(value, 0)
            lines.append(f"| {field} | {value} | {local.get(value, '—')} | {n or '—'} | {'yes' if n < 5 else ''} | "
                         f"{visible.get(value, '—')} | {results.get(value, '—')} |")
    lines.extend(["", "## Interpretation", "",
                  "Single-market coverage, small filter groups and low public schedule shares remain gaps. "
                  "The available captures favor Downtown and Hollywood. Price bands are unknown on 156 area cards. "
                  "The skill reports these gaps even when the evidence checks pass. "
                  "[Source and reproduction notes](../../PROVENANCE.md) document the collection boundaries."])
    (EVIDENCE / "record-kinds.md").write_text("\n".join(lines) + "\n")


def render_examples(seed, labs, labels_path, snapshot, search, archive):
    # Match the published checker's deterministic draw, with no manual choice of records.
    pool = sorted((k, row["id"]) for k in ("venues", "slots") for row in seed[k]
                  if labs[row["id"]]["label"] in {"mixed", "real"})
    rng = random.Random(int(sha256(labels_path.read_bytes()).hexdigest()[:12], 16))
    samples = rng.sample(pool, min(3, len(pool)))
    by_hash = {info["sha256"]: name for name, info in snapshot["pages"].items()}
    pages = {}
    for kind, key in samples:
        row = next(r for r in seed[kind] if r["id"] == key)
        digest = labs[key]["page_sha256"]
        file = archive / by_hash[digest]
        if digest == search["page_sha256"]:
            name = row["name"] if kind == "venues" else next(v["name"] for v in seed["venues"] if v["id"] == row["venue_id"])
            index = next(i for i, c in enumerate(search["cards"]) if c["name"] == name)
            data = base64.b64encode(file.read_bytes()).decode()
            # Show only the card's factual half. Exclude all photos and the map.
            top = 264 + index * 233
            source = f"""<p>December 8, 2026 · 7 pm · party of two · card {index+1}</p>
            <div class="card"><img src="data:image/jpeg;base64,{data}" style="left:-363px;top:-{top}px"></div>"""
            fields = ("id", "venue_id", "starts_at", "party_sizes", "capacity", "duration_minutes", "release_at")
            if kind == "slots":
                record = dict(venue=name, **{k: row[k] for k in fields})
            else:
                fields = ("name", "cuisine", "area", "band", "stars", "count", "booked")
                record = dict(id=key, **{k: row["listing"][k] for k in fields if k in row["listing"]})
            caption = "Archived search card · photograph excluded"
        elif "url" not in row["listing"]:
            p = row["listing"]
            # Keep the numbered source lines until the business facts end.
            # The text dump uses four dollar glyphs in every price tier.
            lines = [line for line in file.read_text().splitlines() if re.match(r"^L\d+: \S|^L\d+: +.*【", line)]
            excerpt = None
            for i, line in enumerate(lines):
                if p["name"] not in line or "Image:" in line:
                    continue
                for end in range(i+1, min(i+11, len(lines)+1)):
                    block = "\n".join(lines[i:end])
                    if p["area"] in block and p["cuisine"] in block and f"{p['count']:,}" in block:
                        excerpt = block
                        break
                if excerpt:
                    break
            if not excerpt:
                raise ValueError(f"Missing directory card for {key}")
            source = f"<p>{escape(file.name)} · numbered lines</p><pre>{escape(excerpt)}</pre>"
            source += "<p>The text archive loses price-band formatting. No band is inferred.</p>"
            record = dict(id=key, **{k: p[k] for k in ("name", "cuisine", "area", "stars", "count")})
            caption = "Archived directory · extracted public facts"
        else:
            # Only business facts on four lines in the archived text extraction.
            facts = re.search(r"^L\d+: # [^\n]+\n(?:L\d+:.*\n){6}", file.read_text(), re.M)
            if not facts:
                raise ValueError(f"Missing venue header for {key}")
            excerpt = "\n".join(line for line in facts.group().splitlines() if line.partition(":")[2].strip())
            source = f"<p>{escape(file.name)} · original numbered lines</p><pre>{escape(excerpt)}</pre>"
            p = row["listing"]
            record = dict(id=key, **{k: p[k] for k in ("name", "cuisine", "address", "band", "area")})
            caption = "Archived profile · extracted public text"
        record_text = escape(json.dumps(record, ensure_ascii=False, indent=2))
        url = escape(snapshot["pages"][file.name]["url"])
        pages[key] = f"""<!DOCTYPE html><meta charset="utf-8"><style>
          *{{box-sizing:border-box}}body{{font:17px Arial,sans-serif;color:#152b3e;background:#f4f6f7;margin:0;padding:32px}}
          h1{{font-size:26px;margin:0 0 10px}}h2{{font-size:19px;margin:0}}p{{line-height:1.4;margin:12px 0}}
          main{{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:22px 0}}
          section{{background:white;border:1px solid #d4dce1;padding:22px;min-width:0}}
          pre{{font:16px/1.6 monospace;white-space:pre-wrap;overflow-wrap:anywhere;margin-bottom:0}}
          .card{{position:relative;width:439px;height:214px;overflow:hidden}}img{{position:absolute}}
          footer{{font:14px/1.75 monospace}}
        </style><h1>Tablewise · {escape(key)}</h1>
        <p>Archival data comparison only. No live session or booking.</p>
        <main><section><h2>{caption}</h2>{source}</section>
        <section><h2>Evaluation seed · selected fields</h2><pre>{record_text}</pre></section></main>
        <p>{escape(labs[key]["reason"])}</p><footer>{url}<br>SHA-256 {digest}</footer>"""
    output = EVIDENCE / "examples"
    output.mkdir(exist_ok=True)
    # No network connections. Both comparison panels are assembled locally.
    script = """
        const {chromium} = require('playwright')
        const pages = JSON.parse(require('node:fs').readFileSync(0, 'utf8'))
        ;(async () => {
          const browser = await chromium.launch({channel:'chrome'})
          try {
            const page = await browser.newPage({offline:true, viewport:{width:1152, height:480}})
            for (const [key, html] of Object.entries(pages)) {
              await page.setContent(html)
              await page.screenshot({path:'evidence/data/examples/'+key+'.png', fullPage:true})
            }
          } finally { await browser.close() }
        })().catch(error => {console.error(error); process.exitCode = 1})
    """
    subprocess.run(["node", "-e", script], input=json.dumps(pages), text=True, check=True, cwd=ROOT)


def verify_hashes(seed, snapshot, skill, doc, labels):
    """Check every apparent phone in a digest against the independent source of that digest."""
    sys.path.insert(0, str(skill))
    from check_real_data import PHONE, leak_scan

    hits = {}
    archive = {p["sha256"]: file for file, p in snapshot["pages"].items()}

    def check(path, digest, reference):
        if not reference or not re.fullmatch("[a-f0-9]{64}", digest):
            raise ValueError(f"Unverified hash at {path}")
        if PHONE.search(digest):
            hits[path] = {"sha256": digest, "verified_against": reference}

    for i, v in enumerate(seed["venues"]):
        p = v["listing"]
        prefix = f"venues[{i}].listing."
        check(prefix+"page_sha256", p["page_sha256"], archive.get(p["page_sha256"]))
        for j, digest in enumerate(p["source_hashes"]):
            check(prefix+f"source_hashes[{j}]", digest, archive.get(digest))
    for i, receipt in enumerate(seed["receipts"]):
        actual = sha256(receipt["text"].encode()).hexdigest()
        if actual != receipt["sha256"]:
            raise ValueError(f"Wrong receipt hash at {i}")
        check(f"receipts[{i}].sha256", actual, f"sha256 of UTF-8 receipts[{i}].text")
    # Keep the checker's result unchanged, including any unexpected flags.
    scan = leak_scan([(SEED, seed)], doc["product_domains"], doc["kinds"], labels)
    paths = {item.partition(":")[2] for item in scan.get("phone numbers outside 555-01xx", [])}
    return dict(seed=SEED, matches=len(hits), digest_paths=hits,
                phone_findings_outside_digests=sorted(paths - hits.keys()),
                digest_matches_absent_from_phone_findings=sorted(hits.keys() - paths))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="local folder with the captures used by collect-directory.py")
    parser.add_argument("--skill", type=Path, default=ROOT.parents[1] / "skills/env/skills/env-real-data/scripts")
    parser.add_argument("--parsed", type=Path, default=CACHE / "parsed.jsonl")
    parser.add_argument("--examples", action="store_true", help="render archive comparisons using Playwright and Chrome")
    args = parser.parse_args()
    if args.examples and not args.archive:
        parser.error("--examples requires --archive")
    snapshot = read(FIXTURES / "source-manifest.json")
    directory = read(FIXTURES / "public-directory.json")
    search = read(FIXTURES / "observed-times.json")
    seed = read(ROOT / SEED)
    default = read(FIXTURES / "minimal.json")
    doc = manifest(snapshot, search)
    audit(seed, directory, search, doc["clocks"][SEED])
    audit(default, directory, search, read(FIXTURES / "clock.json")["initial_time"])
    labs = record_labels(seed, search)
    verified = verify_hashes(seed, snapshot, args.skill, doc, labs)
    hash_path = EVIDENCE / "verified-digests.json"
    default_labels_path = EVIDENCE / "default-labels.json"
    default_labs = record_labels(default, search)
    labels_path = ROOT / doc["labels"]
    manifest_path = EVIDENCE / "real-data.json"
    if args.archive:
        for name, page in snapshot["pages"].items():
            if sha256((args.archive / name).read_bytes()).hexdigest() != page["sha256"]:
                raise ValueError(f"Archive hash mismatch for {name}")
        EVIDENCE.mkdir(parents=True, exist_ok=True)
        write(hash_path, verified)
        write(labels_path, labs)
        write(default_labels_path, default_labs)
        write(manifest_path, doc)
        subprocess.run([sys.executable, args.skill / "collect_stats.py", "--app", ROOT, "--raw", args.archive,
                        "--parsed", args.parsed, "--write"], check=True, stdout=subprocess.DEVNULL)
        doc = read(manifest_path)
        rows = [r["fields"] for r in map(json.loads, args.parsed.read_text().splitlines()) if r["kind"] == "venues"]
        if len(rows) != snapshot["directory_records"]:
            raise ValueError("Stale parsed directory")
        doc.setdefault("local_distributions", {})["venues"] = {f: distribution(rows, f) for f in ["cuisine", "neighborhood", "band"]}
        write(manifest_path, doc)
        record_table(seed, default, labs, doc, snapshot, search)
        if args.examples:
            render_examples(seed, labs, labels_path, snapshot, search, args.archive)
    else:
        supplied = read(manifest_path)
        if (verified != read(hash_path) or labs != read(labels_path) or default_labs != read(default_labels_path)
                or any(supplied.get(k) != v for k, v in doc.items())):
            raise ValueError("Evidence is out of date. Regenerate it with the archived captures.")
    command = [sys.executable, args.skill / "check_real_data.py", "--app", ROOT]
    if args.archive:
        command.extend(["--html", EVIDENCE / "real-data-report.html"])
    result = subprocess.run(command, text=True, stdout=subprocess.PIPE)
    if args.archive:
        (EVIDENCE / "real-data-report.md").write_text(result.stdout)
    print(result.stdout, end="")
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
