"""Select facts from frozen responses. No fabricated measurements or substitution of missing values."""

import bisect
import collections
import re

from collect import Path, dt, gauges, hashlib, json, meters, raw

app = Path("apps/datumline")
cache = Path(".artifacts")


def save(p, obj):
    p.write_text(json.dumps(obj, separators=(",", ":")) + "\n")


pages = {
    r["file"]: r
    for f in ["noaa", "secondary", "nws"]
    for r in json.loads((cache / (f + ".json")).read_bytes())
}
save(app / "evidence/data/sources.json", pages)
cut = "2026-11-18T17:00:00Z"
catalog = {k: [] for k in ["stations", "extrema", "hours", "currents", "observations"]}
labels = {}
parsed = open(cache / "parsed", "w")
event = []
advisories = []


def read(file):
    return json.loads((raw / file).read_bytes())


def utc(t):
    return t.replace(" ", "T") + ":00Z"


def ms(t):
    return int(dt.datetime.fromisoformat(t.replace("Z", "+00:00")).timestamp())


def stat(kind, page, t, s):
    p = pages[page]
    assert p["sha256"] == digests[page]
    source = "nws" if page.startswith("product-") else "coops"
    parsed.write(
        json.dumps(
            dict(
                kind=kind,
                page=page,
                date=t,
                source_id=source,
                collected_at=p["at"],
                fields=dict(station_id=s, source_url=p["url"]),
            )
        )
        + "\n"
    )
    return dict(
        label="real", source_id=source, page_sha256=p["sha256"], collected_at=p["at"]
    )


digests = {p: hashlib.sha256((raw / p).read_bytes()).hexdigest() for p in pages}


def add(kind, page, s, t=None, **kw):
    rid = kind[0] + str(len(catalog[kind]))
    labels[rid] = stat(kind, page, t, s)
    catalog[kind].append(
        dict(id=rid, station_id=s, **({"timestamp": t} if t else {}), **kw)
    )


zones = [
    "Los_Angeles",
    "New_York",
    "Los_Angeles",
    "New_York",
    "New_York",
    "Chicago",
    "Los_Angeles",
]
for i, s in enumerate(gauges + ["9414792"]):
    z = read(s)["stations"][0]
    d = z.get("datums", {})
    offsets = {x["name"]: x["value"] for x in d.get("datums", [])} or {"MLLW": 0}

    def relative(v):
        return round(v - offsets["MLLW"], 3) if v != None else None

    kw = {
        n.lower() + "_ft": relative(offsets.get(n))
        for n in ["MLLW", "MSL", "MHHW", "NAVD88"]
    }
    add(
        "stations",
        s,
        s,
        type="gauge",
        name=z["name"],
        state=z["state"],
        latitude=z["lat"],
        longitude=z["lng"],
        time_zone="America/" + zones[i],
        epoch=d.get("epoch"),
        **kw,
        sensor_status="operational" if i < 6 else "degraded_harmonic_only",
        current_station_id=list(meters)[i] if i < 4 else None,
        flood_mllw_ft={
            n: relative(z.get("floodlevels", {}).get("nos_" + n))
            for n in ["minor", "moderate", "major"]
        },
        constituents=z.get("harmonicConstituents", {}).get("HarmonicConstituents", []),
    )
    peaks = []
    harmonic = {}
    for f in sorted(pages):
        if not f.startswith(s + "-predictions"):
            continue
        rows = read(f)["predictions"]
        if "hilo" in f:
            for r in rows:
                t = utc(r["t"])
                peaks.append(ms(t))
                add("extrema", f, s, t, type=r["type"], height_ft=float(r["v"]))
        else:
            for j in range(0, len(rows), 24):
                block = rows[j : j + 24]
                assert all(
                    ms(utc(r["t"])) == ms(utc(block[0]["t"])) + 3600 * k
                    for k, r in enumerate(block)
                )
                add(
                    "hours",
                    f,
                    s,
                    utc(block[0]["t"]),
                    values=[float(r["v"]) for r in block],
                )
                harmonic.update({utc(r["t"]): float(r["v"]) for r in block})
    counts = collections.Counter()
    for f in sorted(pages):
        if not f.startswith(s + "-water"):
            continue
        rows = [r for r in read(f)["data"] if r["v"].strip()]
        storm = [
            ms(utc(r["t"]))
            for r in rows
            if utc(r["t"]) in harmonic
            and abs(float(r["v"]) - harmonic[utc(r["t"])]) >= 0.90
        ]
        centers = sorted(
            storm
            + [
                v
                for v in peaks
                if dt.datetime.fromtimestamp(v, dt.timezone.utc).day == 1
            ]
        )
        batches = collections.defaultdict(list)
        for r in rows:
            t = utc(r["t"])
            lab = stat("observations", f, t, s)
            counts["raw"] += 1
            x = ms(t)
            k = bisect.bisect_left(centers, x - 600)
            if t[14:16] != "00" and (k == len(centers) or centers[k] > x + 600):
                continue
            obj = dict(
                timestamp=t,
                observed_ft=float(r["v"]),
                quality="verified" if r["q"] == "v" else "preliminary",
            )
            if t <= cut:
                rid = "o" + str(len(catalog["observations"]))
                labels[rid] = lab
                catalog["observations"].append(dict(id=rid, station_id=s, **obj))
                counts["seed"] += 1
            else:
                batches[t[:10]].append(obj)
                counts["replay"] += 1
        for day, readings in batches.items():
            event.append(
                dict(
                    event_id="g-" + s + "-" + day,
                    operation="datumline.gauge.observation_batch",
                    at=readings[-1]["timestamp"],
                    payload=dict(station_id=s, datum="MLLW", readings=readings),
                )
            )
    print(s, counts)
for i, (s, k) in enumerate(meters.items()):
    z = next(
        r for r in read("meters")["stations"] if r["id"] == s and r["currbin"] == k
    )
    d = read(s)
    add(
        "stations",
        "meters",
        s,
        type="current",
        name=z["name"],
        latitude=z["lat"],
        longitude=z["lng"],
        time_zone="America/" + zones[i],
        bin=k,
        depth_ft=z["depth"],
        flood_bearing=d["meanFloodDir"],
        ebb_bearing=d["meanEbbDir"],
    )
    seen = set()
    for f in sorted(pages):
        if not f.startswith(s + "-currents"):
            continue
        for r in read(f)["current_predictions"]["cp"]:
            t = utc(r["Time"])
            if t in seen:
                continue
            seen.add(t)
            add(
                "currents",
                f,
                s,
                t,
                type=r["Type"],
                velocity_knots=float(r["Velocity_Major"]),
            )
print({k: len(v) for k, v in catalog.items()})
revs = collections.Counter()


def stamp(x):
    return dt.datetime.strptime(x, "%y%m%dT%H%MZ").strftime("%Y-%m-%dT%H:%M:00Z")


for f in sorted(pages):
    if not f.startswith("product-"):
        continue
    t = dt.datetime.strptime(f[8:20], "%Y%m%d%H%M").strftime("%Y-%m-%dT%H:%M:00Z")
    lab = stat("advisories", f, t, "9414290")
    body = (raw / f).read_text()
    section = next(
        (part for part in body.split("$$") if re.search("^CAZ006-", part, re.M)), None
    )
    if not section:
        continue
    match = re.search(
        r"/O\.(\w+)\.KMTR\.(CF|SU|BH)\.(\w)\.(\d+)\.(\d+T\d+Z)-(\d+T\d+Z)/", section
    )
    if not match:
        continue
    action, phen, level, num, a, b = match.groups()
    if b.startswith("0000"):
        continue
    key = "mtr-" + t[:4] + "-" + phen + level + num
    revs[key] += 1
    name = (
        {"CF": "Coastal flood", "SU": "High surf", "BH": "Beach hazards"}[phen]
        + " "
        + {"Y": "advisory", "W": "warning", "S": "statement", "A": "watch"}[level]
    )
    obj = dict(
        id="n" + str(len(advisories) + len(event)),
        advisory_id=key,
        revision=revs[key],
        issued_at=t,
        station_ids=["9414290"],
        severity=name.lower().replace(" ", "_"),
        status="cancelled" if action in ["CAN", "EXP"] else "active",
        effective_from=min(t, stamp(b)) if a.startswith("0000") else stamp(a),
        effective_until=stamp(b),
        headline=name + " · San Francisco coast (" + action + ")",
    )
    if t <= cut:
        labels[obj["id"]] = lab
        advisories.append(obj)
    else:
        event.append(
            dict(
                event_id="nws-" + obj["id"],
                operation="datumline.advisory.upserted",
                at=t,
                payload=obj,
            )
        )
print(
    len(advisories),
    "NWS historical",
    len([r for r in event if r["event_id"].startswith("nws")]),
    "post-clock",
)
save(app / "data/catalog.json", catalog)
save(app / "data/advisories.json", advisories)
save(cache / "events.json", event)
save(cache / "labels.json", labels)
