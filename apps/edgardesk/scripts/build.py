"""Build the distribution from saved SEC responses. Run at repository root."""

import json, re, random, hashlib, datetime as dt, collections
from pathlib import Path
from zoneinfo import ZoneInfo
from reportlab.pdfgen.canvas import Canvas

app = Path("apps/edgardesk")
raw = Path(".artifacts/raw")
dest = app / "evidence/data"
tz = ZoneInfo("America/New_York")
rng = random.Random(142)


def dump(p, x):
    (app / p).write_text(json.dumps(x, indent=2, ensure_ascii=False) + "\n")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(p):
    return json.loads(p.read_bytes())


def code(acc):
    prefix, y, n = map(int, acc.split("-"))
    return f"{prefix}_{y}_{n}"


def section(id, title, text, **kw):
    return dict(section_id=id, title=title, text=text, **kw)


def stamp(day):
    return dt.datetime.fromisoformat(day + "T16:15:00").replace(tzinfo=tz).isoformat()


labels = {}
parsed = []
sources = []
meta = {}
evidence = {}
for p in sorted(raw.glob("*.meta")):
    m = meta[p.stem] = read(p)
    page = p.with_suffix(".htm" if p.stem == "index" else ".json")
    assert sha(page.read_bytes()) == m["sha256"]
    sources.append(
        dict(
            source_id=p.stem,
            kind="collected",
            description="SEC factual fields only. SHA-256 " + m["sha256"],
            uri=m["url"],
            license="US government index and uncopyrightable filing facts only",
            usage="permitted",
            collection=dict(
                method="SEC HTTPS GET, declared builder, sequential",
                collected_at=m["collected_at"],
            ),
            generation=None,
        )
    )


def observed(id, sid):
    labels[id] = dict(
        label="real",
        source_id=sid,
        page_sha256=meta[sid]["sha256"],
        collected_at=meta[sid]["collected_at"],
    )


def local(kind, sid, date, fields):
    parsed.append(
        dict(
            kind=kind,
            source_id=sid,
            collected_at=meta[sid]["collected_at"],
            page=sid + ".json",
            date=date,
            fields=fields,
        )
    )


def authored(id):
    labels[id] = dict(
        label="synthetic",
        reason="Fictional disclosure, authored correction or private analyst scenario",
    )


entities = []
filings = []
facts = []
counts = {}
for path in sorted(raw.glob("sub*.json")):
    sid = path.stem
    cik = sid[3:]
    s = read(path)
    e = dict(
        cik=int(cik),
        ticker=s["tickers"][0],
        tickers=s["tickers"],
        name=s["name"],
        sic=s["sic"],
        fiscal_year_end=s["fiscalYearEnd"],
        former_names=[n["name"] for n in s["formerNames"]],
        provenance="real",
        governance="Not supplied",
    )
    entities.append(e)
    observed(str(e["cik"]), sid)
    local(
        "entities",
        sid,
        None,
        dict(e, phone=s["phone"], address=s["addresses"]["business"]["street1"]),
    )
    recent = s["filings"]["recent"]
    rows = []
    for i, day in enumerate(recent["filingDate"]):
        if not "2025-01-01" <= day <= "2026-12-15":
            continue
        r = {k: v[i] for k, v in recent.items()}
        acc = r["accessionNumber"]
        local("filings", sid, r["acceptanceDateTime"], dict(r, form_type=r["form"]))
        if not re.fullmatch(r"((10-[QK]|8-K|4|144|DEF 14A)(/A)?|DEFA14A)", r["form"]):
            continue
        rows.append(r)
    # Keep annual/quarterly, annual ballot, latest Form 4/144, a correction
    # if available, then evenly spaced current reports including both ends.
    chosen = [r for r in rows if r["form"] in ["10-K", "10-Q", "DEF 14A"]]
    for form in ["4", "144", "DEFA14A", "4/A", "8-K/A"]:
        chosen.extend([r for r in rows if r["form"] == form][:1])
    pool = [r for r in rows if r["form"] == "8-K"]
    k = min(30 - len(chosen), len(pool))
    chosen.extend(pool[round(i * (len(pool) - 1) / (k - 1))] for i in range(k))
    if cik == "0000320193":
        special = next(
            r for r in rows if r["accessionNumber"] == "0001140361-26-042798"
        )
        if special not in chosen:
            chosen[-1] = special
    fid = "facts" + cik
    xbrl = read(raw / (fid + ".json"))["facts"]["us-gaap"]
    byacc = collections.defaultdict(list)
    for concept in [
        "Assets",
        "Liabilities",
        "NetIncomeLoss",
        "RevenueFromContractWithCustomerExcludingAssessedTax",
        "Revenues",
        "OperatingIncomeLoss",
        "CashAndCashEquivalentsAtCarryingValue",
    ]:
        for x in xbrl.get(concept, {}).get("units", {}).get("USD", []):
            if not "2025-01-01" <= x["filed"] <= "2026-12-15":
                continue
            local("facts", fid, x["filed"], dict(x, concept=concept))
            byacc[x["accn"]].append((concept, x))
    for r in chosen:
        a = r["accessionNumber"]
        id = code(a)
        observed(id, sid)
        url = (
            "https://www.sec.gov/Archives/edgar/data/"
            + str(int(cik))
            + "/"
            + a.replace("-", "")
            + "/"
        )
        evidence[id] = dict(
            cik=cik,
            accession_number=a,
            url=url + a + "-index.htm",
            **labels[id],
            material="submission metadata",
            decision="Facts only. No third-party prose or exhibit bytes.",
        )
        filing = dict(
            cik=int(cik),
            id=id,
            form_type=r["form"],
            filing_date=r["filingDate"],
            report_period=r["reportDate"],
            accepted_at=r["acceptanceDateTime"],
            items=[x.strip() for x in r["items"].split(",") if x.strip()],
            primary_document=[
                int(v) if v.isdigit() and len(v) == 10 else v
                for v in re.split(r"(\d{10})", r["primaryDocument"])
            ],
            size=r["size"],
            provenance="real",
            sections=[],
            exhibits=[],
        )
        if a == "0001140361-26-042798":
            html = (raw / "index.htm").read_text()
            for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S | re.I):
                cells = [
                    re.sub("<[^>]+>", "", v).strip()
                    for v in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S | re.I)
                ]
                if len(cells) == 5 and cells[0].isdigit():
                    filename = re.search(r'href="([^"]+)"', tr).group(1).split("/")[-1]
                    filing["exhibits"].append(
                        dict(exhibit_id=cells[3] + " · " + filename)
                    )
            evidence[id]["structure"] = meta["index"]
        filings.append(filing)
        if r["form"] not in ["10-K", "10-Q"]:
            continue
        seen = set()
        for concept, x in sorted(
            byacc[a], key=lambda z: z[1].get("start", ""), reverse=True
        ):
            if x["end"] != r["reportDate"] or concept in seen:
                continue
            seen.add(concept)
            key = id + "_" + concept
            facts.append(
                dict(
                    id=key,
                    parent=id,
                    concept=concept,
                    unit="USD",
                    value=x["val"],
                    end=x["end"],
                    filed=x["filed"],
                    **({"start": x["start"]} if "start" in x else {}),
                )
            )
            observed(key, fid)
    days = sorted({r["filingDate"] for r in rows})
    counts[cik] = dict(
        last_observed=recent["filingDate"][0],
        in_scope_last=days[-1],
        collected_at=meta[sid]["collected_at"],
        tail_days=(
            dt.date(2026, 12, 31) - dt.date.fromisoformat(recent["filingDate"][0])
        ).days,
        eligible=len(rows),
        selected=len(chosen),
        internal_gaps_over_14_days=[
            [a, b]
            for a, b in zip(days, days[1:])
            if (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days > 14
        ],
    )
# Original benchmark scenarios. None of these are SEC observations.
names = [
    ("KSTL", "Kestrel Cloud Systems", "7372", "cloud licenses"),
    ("BSPN", "Blue Spindle Networks", "3571", "network appliances"),
    ("VYRD", "Vineyard Robotics", "3571", "packaging robots"),
    ("RLMQ", "Realm Quay Software", "7372", "shipping subscriptions"),
    ("CNPY", "Canopy Imaging", "3845", "scanners"),
    ("SWLY", "Swalloway Energy", "4911", "storage projects"),
]
assets = []
for n, (ticker, name, sic, product) in enumerate(names):
    cik = 9900142 + n
    entities.append(
        dict(
            cik=cik,
            ticker=ticker,
            tickers=[ticker],
            name=name,
            sic=sic,
            fiscal_year_end="1231",
            former_names=[name + " Holdings"],
            provenance="synthetic",
            governance="Trading restricted until two sessions after earnings. Independent audit committee.",
        )
    )
    authored(str(cik))

    def emit(day, form, title, sections, items=(), **kw):
        acc = kw.pop("acc", f"{cik:010d}-{day[2:4]}-{rng.randint(1000, 9999):06d}")
        entry = dict(
            cik=cik,
            id=code(acc),
            form_type=form,
            filing_date=day,
            accepted_at=stamp(day),
            headline=title,
            report_period=kw.pop("period", day),
            items=list(items),
            sections=sections,
            exhibits=[],
            provenance="synthetic",
            **kw,
        )
        filings.append(entry)
        authored(entry["id"])
        return entry

    for year in [2025, 2026]:

        def day(m, d):
            dt0 = dt.date(year, m, d + n)
            return (
                dt0
                + dt.timedelta(
                    days=max(0, 7 - dt0.weekday()) if dt0.weekday() > 4 else 0
                )
            ).isoformat()

        for m, period in [(2, "12-31"), (5, "03-31"), (8, "06-30"), (11, "09-30")]:
            rev = rng.randint(730, 3640) / 10
            kst = n == 0 and m == 11 and year == 2026
            if kst:
                rev = 148.2
            units = rng.randint(123, 3200)
            line = (
                f"Q3 FY2026 recognized revenue was $148.2M."
                if kst
                else f"Revenue from {product} was ${rev}M, including ${round(rev * 0.14, 1)}M of service contracts."
            )
            f = emit(
                day(m, 6),
                "10-K" if m == 2 else "10-Q",
                name + " financial results for " + period,
                [
                    section(
                        "part1-item1-rev",
                        "Revenue",
                        line,
                        value=round(rev * 1e6),
                        unit="USD",
                    ),
                    section(
                        "part2-item1a-risk",
                        "Risk Factors",
                        f"A delay at our largest distributor could defer {units} scheduled deliveries of {product}.",
                    ),
                    section(
                        "part1-item2-mda",
                        "MD&A",
                        f"We recognized the full renewal cohort for {product} at contract signing. Implementation milestones remain under review.",
                    ),
                ],
                period=str(year - int(m == 2)) + "-" + period,
                **({"acc": "0009900142-26-000604"} if kst else {}),
            )
            if m == 5 and n > 0 and year == 2025:
                emit(
                    day(6, 12),
                    "10-Q/A",
                    "Revised acceptance dates",
                    [
                        section(
                            "part1-item1-rev",
                            "Revenue",
                            f"Acceptance testing deferred ${round(rev * 0.05, 1)}M of {product} revenue.",
                            value=round(rev * 950000),
                            unit="USD",
                        )
                    ],
                    amends_accession=f["id"],
                    restated_section_ids=["part1-item1-rev"],
                    period=f["report_period"],
                )
        cutoff = stamp(day(5, 14))
        emit(
            day(4, 7),
            "DEF 14A",
            "Annual meeting voting instructions",
            [
                section(
                    "vote",
                    "Proxy vote",
                    f"Vote on director slate and a {n + 2}% equity reserve by {cutoff}.",
                )
            ],
            proxy_cutoff=cutoff,
        )
        inc = emit(
            day(9, 3),
            "8-K",
            "Service incident under review",
            [
                section(
                    "1.05",
                    "Cybersecurity",
                    f"Billing access for {rng.randint(110, 873)} {product} customers was interrupted. Scope review is ongoing.",
                )
            ],
            ["1.05"],
        )
        emit(
            day(10, 8),
            "8-K/A",
            "Completed incident assessment",
            [
                section(
                    "1.05",
                    "Cybersecurity",
                    f"Restored billing and estimated recovery costs of ${rng.randint(10, 80) * 10000:,}. No change to delivery commitments.",
                )
            ],
            ["1.05"],
            amends_accession=inc["id"],
            restated_section_ids=["1.05"],
            period=inc["report_period"],
        )
        amount = rng.randint(20, 750) * 1000
        emit(
            day(3, 4),
            "4",
            "Director disposition",
            [
                section(
                    "transactions",
                    "Transaction schedule",
                    f"Sale of {amount // 25:,} shares at $25 per share in an open-market transaction.",
                )
            ],
            insider_value_usd=amount,
        )
        emit(
            day(12, 18)
            if year == 2025
            else [
                "2026-12-31",
                "2026-12-17",
                "2026-12-21",
                "2026-12-22",
                "2026-12-28",
                "2026-12-30",
            ][n],
            "8-K",
            "Distribution center exit",
            [
                section(
                    "2.05",
                    "Exit costs",
                    f"Consolidation of {product} distribution will cost ${rng.randint(11, 49) / 10}M through June.",
                )
            ],
            ["2.05"],
        )
    if n < 3:
        emit(
            f"2025-01-{13 + n:02}",
            "8-K",
            "Change of controller",
            [
                section(
                    "5.02",
                    "Officer change",
                    f"The {product} division controller was appointed on an interim basis pending audit committee approval.",
                )
            ],
            ["5.02"],
        )
# Build original transaction schedules and reconciliation ledgers, with unique source rows.
for i, f in enumerate(
    [
        f
        for f in filings
        if f["provenance"] == "synthetic"
        and f["form_type"] in ["4", "10-K", "10-Q"]
        and f["filing_date"] < "2026-12"
    ][::3]
):
    id = f"schedule-{i + 1}"
    a, y, j = map(int, f["id"].split("_"))
    acc = f"{a:010d}-{y:02d}-{j:06d}"
    kind = (
        "Form 4 schedule"
        if f["form_type"] == "4"
        else ("EX-10.1" if i % 2 else "EX-99.1")
    )
    f["exhibits"].append(dict(exhibit_id=kind, asset_id=id))
    pdf = i % 4 == 0
    path = Path("assets") / (id + (".pdf" if pdf else ".txt"))
    lines = [
        names[a - 9900142][1] + " / " + acc + " / " + kind,
        "Synthetic allocation ledger | USD | " + f["report_period"],
        f["sections"][0]["text"],
        "Lot      Channel         Gross USD    Held USD    Net USD",
    ]
    total = f.get("insider_value_usd") or f["sections"][0]["value"]
    net = 0
    for lot in range(1, 241):
        amt = (
            total - net
            if lot == 240
            else rng.randint(1, max(1, (total - net) // (241 - lot)))
        )
        held = 0 if f["form_type"] == "4" else rng.randint(0, amt // 8)
        net += amt
        channel = (
            rng.choice(["Direct", "Partner", "Wholesale", "Retail"])
            if f["form_type"] != "4"
            else "Market"
        )
        lines.append(f"{lot:04}     {channel:12} {amt:12,} {held:11,} {amt - held:11,}")
    if pdf:
        canvas = Canvas(str(app / path), invariant=1, pageCompression=1)
        for k in range(4):
            canvas.setFont("Courier", 9)
            for r, line in enumerate(lines[:4] + lines[4 + k * 60 : 64 + k * 60]):
                canvas.drawString(34, 800 - r * 12, line)
            canvas.showPage()
        canvas.save()
    else:
        (app / path).write_text("\n".join(lines) + "\n")
    buf = (app / path).read_bytes()
    assert len(buf) <= 24576
    assets.append(
        dict(
            schema_version="pale.asset-descriptor.v1",
            asset_id=id,
            scope=dict(level="package", app_id="edgardesk"),
            roles=["content.attachment"],
            subjects=[
                dict(
                    app_id="edgardesk",
                    account_id="edgardesk-priya",
                    object_type="filing_exhibit",
                    object_id=acc,
                )
            ],
            mime_type="application/pdf" if pdf else "text/plain",
            availability=dict(status="ready"),
            storage=dict(adapter="storage.file", path=str(path), packaging="bundled"),
            integrity=dict(bytes=len(buf), sha256=sha(buf)),
            provenance=dict(dataset_id="edgardesk-v1", source_ids=["authored"]),
            publication="restricted",
            access=dict(audience=["agent"], rule="parent_object"),
            extensions=[],
        )
    )
assert len(assets) == 20
dump(
    "contribution/assets.catalog.json",
    dict(
        schema_version="pale.asset-catalog.v1",
        catalog_id="disclosures",
        app_id="edgardesk",
        dataset_ref="dataset.json",
        assets=assets,
        extensions=[],
    ),
)
profiles = [
    dict(id="analyst", reason="Audit independence", cik=9900143),
    dict(id="juror", reason="Trial exclusion", cik=9900144),
    dict(id="employee", reason="RSU blackout", cik=9900146),
]
for p in profiles:
    authored(p["id"])
seed = dict(entities=entities, filings=filings, facts=facts, profiles=profiles)
dump("fixtures/evaluation.json", seed)
dump("evidence/data/labels.json", labels)
dump("evidence/data/sources.json", dict(filings=evidence, inputs=meta, coverage=counts))
(raw / "parsed.jsonl").write_text("".join(json.dumps(x) + "\n" for x in parsed))
selection = "Eight CIKs, annual and quarterly, proxy, newest ownership and corrections by form, evenly spaced 8-Ks to 30 per issuer. Up to seven USD concepts per accession, report end only, shortest duration. Fictional stress cases and profiles added separately."
kinds = []
for k, f, date in [
    ("entities", ["sic"], None),
    ("filings", ["form_type"], "accepted_at"),
    ("facts", ["concept"], "filed"),
]:
    kinds.append(
        dict(
            kind=k,
            path=k,
            id_field="cik" if k == "entities" else "id",
            date_field=date,
            public=True,
            catalogue=True,
            filters=f,
            distribution_fields=f,
            text_fields=["name"] if k == "entities" else [],
            text_policy="facts-only",
            identifying_fields=["phone", "address"] if k == "entities" else [],
        )
    )
kinds.append(
    dict(
        kind="profiles",
        path="profiles",
        public=False,
        reason="Private account-specific benchmark choices",
    )
)
dump(
    "evidence/data/real-data.json",
    dict(
        schema="pale.real-data.v1",
        app="edgardesk",
        timezone="America/New_York",
        product="EDGAR",
        seed_files=["fixtures/evaluation.json"],
        labels="evidence/data/labels.json",
        kinds=kinds,
        selection=selection,
        clocks={"fixtures/evaluation.json": "2026-12-31T23:59:59-05:00"},
        product_domains=["sec.gov"],
        product_counts=[
            dict(
                kind=k,
                query="Eight CIKs, 2025 through collection, " + q,
                count=sum(r["kind"] == k for r in parsed),
                captured="2026-12-15",
            )
            for k, q in [
                ("entities", "registry"),
                ("filings", "all forms"),
                ("facts", "seven USD concepts by filing date"),
            ]
        ],
    ),
)
sources.append(
    dict(
        source_id="authored",
        kind="synthetic",
        description="Junwei He, original ledger schedules, badges and fictional scenarios",
        uri=None,
        license="CC BY 4.0",
        usage="permitted",
        collection=None,
        generation=dict(
            method="Authored scenarios and deterministic allocation",
            tool="scripts/build.py",
            tool_version="1",
            seed=142,
            parameters={},
        ),
    )
)
dataset = dict(
    schema_version="pale.dataset.v1",
    dataset_id="edgardesk-v1",
    version="1.0.0",
    description="Smoke baseline and evaluation sources. See evidence/data/sources.json for individual filing decisions.",
    record_source_ids=["authored"],
    sources=sources,
    transformations=[selection],
    expected_counts=dict(records=0, assets=len(assets)),
    quality_policy=dict(
        duplicate_records="reject",
        duplicate_assets="reject",
        missing_assets="allow_declared",
    ),
    review=dict(
        status="pending",
        reviewer=None,
        notes="Corporate identifiers retained under approved scope. Link-only third-party materials.",
    ),
)
dump("contribution/dataset.json", dataset)
badges = app / "gui/badges"
badges.mkdir(exist_ok=True)
for i, key in enumerate(["ED", "10K", "10Q", "8K"] + [n[0] for n in names]):
    color = [
        "143857",
        "346770",
        "704121",
        "40608b",
        "365b82",
        "075763",
        "654771",
        "53487c",
        "635425",
        "714c45",
    ][i]
    (badges / (key + ".svg")).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="#{color}"/><circle cx="32" cy="32" r="27" stroke="#f4d499" fill="none"/><path d="M20 17H44M20 47H44" stroke="#f4d499" stroke-width="2"/><text x="32" y="38" text-anchor="middle" font-family="serif" font-size="{16 if len(key) > 2 else 22}" fill="white">{key}</text></svg>\n'
    )
dump(
    "contribution/badges.json",
    [
        dict(
            path=str(p.relative_to(app)),
            sha256=sha(p.read_bytes()),
            bytes=p.stat().st_size,
            source_id="authored",
            license="CC BY 4.0",
        )
        for p in sorted(badges.glob("*.svg"))
    ],
)
