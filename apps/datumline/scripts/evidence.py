import copy
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageDraw

app = Path("apps/datumline")


def read(p):
    return json.loads((app / p).read_bytes())


def save(p, x, indent=None):
    (app / p).write_text(json.dumps(x, indent=indent, separators=(",", ":")) + "\n")


cat = read("data/catalog.json")
private = read("data/account_seed.json")
cat["advisories"] = read("data/advisories.json")
labs = json.loads(Path(".artifacts/labels.json").read_bytes())
sources = read("evidence/data/sources.json")
kinds = []
for k in ["stations", "extrema", "hours", "currents", "observations", "advisories"]:
    kinds.append(
        dict(
            kind=k,
            path=k,
            public=True,
            identifying_fields=["source_url"],
            id_field="id",
            date_field=None
            if k == "stations"
            else "issued_at"
            if k == "advisories"
            else "timestamp",
            time_sensitive=k in ["observations", "advisories"],
            text_policy="facts-only",
            distribution_fields=["station_id"] if k != "advisories" else [],
        )
    )
kinds[0].update(catalogue=True, filters=["type"])
for k, key, date in [
    ("profiles", "profile_id", None),
    ("plans", "plan_id", "planned_start"),
    ("watches", "watch_id", "window_start"),
    ("episodes", "episode_id", "opened_at"),
    ("notices", "id", "time"),
    ("accounts", "account_id", None),
]:
    cat[k] = (
        private[k]
        if k != "accounts"
        else [dict(account_id=private["account_id"], **private["account"])]
    )
    kinds.append(
        dict(
            kind=k,
            path=k,
            public=False,
            id_field=key,
            date_field=date,
            reason="Invented coastal account and private "
            + k
            + " for workflow simulation.",
        )
    )
    for row in cat[k]:
        labs[row[key]] = dict(label="synthetic", reason="Scenario account")
save("data/catalog.json", cat)
save("evidence/data/labels.json", labs)
selection = "All six gauge IDs (9414290, 8443970, 9447130, 8665530, 8418150, 8771450), subordinate 9414792 and bins SFB1203/18 BOS1114/8 PUG1516/17 ACT6651/1. Retain UTC hours plus six-minute samples within ten minutes of first-of-month extrema or absolute hourly residual >= 0.90 ft. NWS KMTR CFWMTR days 1,8,15,22 then daily from 2026-11-15, first supported CAZ006 VTEC per product. Split by 2026-11-18 17:00 UTC."
save(
    "evidence/data/real-data.json",
    dict(
        schema="pale.real-data.v1",
        app="datumline",
        timezone="America/Los_Angeles",
        product="NOAA Tides & Currents",
        seed_files=["data/catalog.json"],
        labels="evidence/data/labels.json",
        kinds=kinds,
        selection=selection,
        product_counts=[
            dict(
                kind="stations",
                query="Exact NOAA station IDs and bins in selection",
                count=11,
                captured="2026-12-15",
            )
        ],
        clocks={"data/catalog.json": read("fixtures/clock.json")["initial_time"]},
        product_domains=["noaa.gov", "iastate.edu"],
        pictures=dict(policy="Original charts", licence="CC-BY-4.0"),
    ),
    2,
)


def template(name):
    return json.loads(
        (Path("examples/apps/lyra/contribution") / name)
        .read_text()
        .replace("lyra", "datumline")
    )


assets = template("assets.catalog.json")
sample = assets["assets"][0]
assets["assets"] = []
for i, s in enumerate(cat["stations"][:8]):
    sid = s["station_id"]
    g = i != 7
    v = [
        x["height_ft" if g else "velocity_knots"]
        for x in cat["extrema" if g else "currents"]
        if x["station_id"] == sid and x["timestamp"] >= "2026-11-18"
    ][:10]
    lo = min(v)
    hi = max(v)
    img = Image.new("RGB", (360, 210), "#e5f5fa")
    draw = ImageDraw.Draw(img)
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 210"><rect width="360" height="210" fill="#e5f5fa"/>'
    ]
    for y in [45, 85, 125, 165]:
        draw.line((0, y, 360, y), fill="#aad1de")
        svg.append(f'<path d="M0 {y}H360" stroke="#aad1de"/>')
    points = [
        (j * 39 + 4, int(171 - 116 * (x - lo) / (hi - lo))) for j, x in enumerate(v)
    ]
    draw.line(points, fill="#046791", width=3)
    coords = " ".join(f"{x},{y}" for x, y in points)
    svg.append(
        f'<polyline points="{coords}" stroke="#046791" fill="none" stroke-width="3"/>'
    )
    for x, y in points:
        draw.ellipse((x - 4, y - 4, x + 4, y + 4), fill="#d55424")
        svg.append(f'<circle cx="{x}" cy="{y}" r="4" fill="#d55424"/>')
    for y, txt in [
        (24, sid + "   /   " + s["name"]),
        (199, "18 NOV 2026    |    " + ("HIGH / LOW   ft MLLW" if g else "TURNS   kt")),
    ]:
        draw.text((8, y - 12), txt, fill="#174c64", font_size=13)
        svg.append(
            f'<text x="8" y="{y}" font-family="sans-serif" font-size="13" fill="#174c64">{txt}</text>'
        )
    (app / f"gui/assets/{sid}.svg").write_text("".join(svg) + "</svg>\n")
    file = f"assets/{sid}.png"
    img.save(app / file)
    b = (app / file).read_bytes()
    a = copy.deepcopy(sample)
    a.update(
        asset_id="plot-" + sid,
        roles=["ui.diagram"],
        integrity=dict(bytes=len(b), sha256=hashlib.sha256(b).hexdigest()),
        presentation=dict(alt_text=s["name"] + " turning points"),
        media=dict(image=dict(width=360, height=210)),
    )
    a["storage"]["path"] = file
    assets["assets"].append(a)
assert sum(a["integrity"]["bytes"] for a in assets["assets"]) <= 180 * 1024
save("contribution/assets.catalog.json", assets, 2)
ds = template("dataset.json")
ds["description"] = (
    "2025-01-01 through 2026-12-15 UTC. Collected 1,027,064 valid readings and 128 NWS products. Seed 121,891 readings and 73 advisories. Replay 6,289 archived readings and 54 advisories. See evidence/data/sources.json for request URLs, UTC timestamps and SHA-256; data/catalog.json for survey epochs."
)
ds["expected_counts"] = dict(records=11, assets=8)
ds["sources"] = ds["sources"][1:]
s = ds["sources"][0]
s.update(
    description="Station traces, account and future scenario",
    license="CC-BY-4.0",
    generation=dict(
        method="Window solver, original diagrams and future AR(1)",
        tool="scripts/generate_synthetic.cjs and scripts/evidence.py",
        tool_version="1",
        seed=472,
        parameters={},
    ),
)
for sid, uri, page in [
    ("coops", "https://api.tidesandcurrents.noaa.gov/", "9414290"),
    (
        "nws",
        "https://mesonet.agron.iastate.edu/api/1/",
        next(p for p in sources if p.startswith("product-")),
    ),
]:
    ds["sources"].append(
        dict(
            source_id=sid,
            kind="collected",
            description=selection,
            uri=uri,
            license="US public domain (NOAA)",
            usage="permitted",
            generation=None,
            collection=dict(
                method="Public archive APIs", collected_at=sources[page]["at"]
            ),
        )
    )
ds["record_source_ids"] = ["coops", "nws", "ui-generated"]
ds["transformations"] = [selection] + [
    f"{k['kind']} | {len(cat[k['kind']])} | "
    + ("real, public" if k["public"] else "private, synthetic")
    for k in kinds
]
ds["review"]["notes"] = (
    "Pending human review of measurement coverage and scenario realism."
)
save("contribution/dataset.json", ds, 2)
(app / "evidence/data/record-kinds.md").write_text(
    "|Kind|Count|Classification|\n|---|---:|---|\n"
    + "\n".join(ds["transformations"][1:])
    + "\n\n"
    + selection
    + "\n"
)
