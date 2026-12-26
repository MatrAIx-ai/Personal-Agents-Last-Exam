"""Run from repository root. Keep source bytes outside the App."""

import concurrent.futures as cf
import datetime as dt
import hashlib
import json
import subprocess
import time
from pathlib import Path
from urllib.parse import urlencode

raw = Path(".artifacts/raw")
gauges = "9414290 8443970 9447130 8665530 8418150 8771450".split()
meters = dict(SFB1203=18, BOS1114=8, PUG1516=17, ACT6651=1)
api = "https://api.tidesandcurrents.noaa.gov/"
md = api + "mdapi/prod/webapi/stations"
iem = "https://mesonet.agron.iastate.edu/api/1/"


def get(name, url):
    p = raw / name
    for i in range(4):
        try:
            if not p.exists():
                b = subprocess.check_output(["curl", "-fsSL", "--max-time", "90", url])
                if name.startswith("product-"):
                    assert b"WHUS" in b
                else:
                    obj = json.loads(b)
                    assert "error" not in obj, str(obj)[:200]
                p.write_bytes(b)
            b = p.read_bytes()
            stamp = dt.datetime.fromtimestamp(
                p.stat().st_mtime, dt.timezone.utc
            ).isoformat(timespec="seconds")
            return dict(
                file=name,
                url=url,
                at=stamp,
                bytes=len(b),
                sha256=hashlib.sha256(b).hexdigest(),
            )
        except Exception as e:
            if i == 3:
                print(name, e, flush=True)
            time.sleep(i + 1)


def jobs():
    yield "meters", md + ".json?type=currentpredictions"
    for s in gauges:
        yield s, md + "/" + s + ".json?expand=datums,harcon,floodlevels&units=english"
    for s, k in meters.items():
        yield s, md + "/" + s + "_" + str(k) + "/currentpredictionoffsets.json"

    def series(s, a, b, product, **kw):
        return s + "-" + product + kw.get(
            "interval", ""
        ) + "-" + a, api + "api/prod/datagetter?" + urlencode(
            dict(
                product=product,
                application="Datumline",
                begin_date=a,
                end_date=b,
                station=s,
                time_zone="gmt",
                units="english",
                format="json",
                **kw,
            )
        )

    for y in [2026, 2025]:
        for s in gauges:
            for interval in ["hilo", "h"]:
                yield series(
                    s,
                    str(y) + "0101",
                    str(y) + "1231",
                    "predictions",
                    interval=interval,
                    datum="MLLW",
                )
        for s, k in meters.items():
            yield series(
                s,
                str(y) + "0101",
                str(y) + "1231",
                "currents_predictions",
                interval="max_slack",
                bin=k,
            )
    for j in range(24, -1, -1):
        a = dt.date(2025, 1, 1) + dt.timedelta(days=30 * j)
        b = min(a + dt.timedelta(days=29), dt.date(2026, 12, 15))
        if a <= b:
            for s in gauges:
                yield series(
                    s,
                    a.strftime("%Y%m%d"),
                    b.strftime("%Y%m%d"),
                    "water_level",
                    datum="MLLW",
                )
    for s in gauges:
        yield series(
            s, "20270101", "20270101", "predictions", interval="h", datum="MLLW"
        )
    for s, k in meters.items():
        yield series(
            s,
            "20241231",
            "20250101",
            "currents_predictions",
            interval="max_slack",
            bin=k,
        )
        yield series(
            s,
            "20270101",
            "20270102",
            "currents_predictions",
            interval="max_slack",
            bin=k,
        )


if __name__ == "__main__":
    raw.mkdir(parents=True, exist_ok=True)
    with cf.ThreadPoolExecutor(5) as pool:
        res = list(pool.map(lambda j: get(*j), jobs()))
    Path(".artifacts/noaa.json").write_text(json.dumps(res))
    assert all(res)
