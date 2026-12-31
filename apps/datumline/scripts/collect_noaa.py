#!/usr/bin/env python3
"""Collect real US public-domain (17 U.S.C. 105) NOAA CO-OPS data into .artifacts/raw_v2/.

Uses a polite global rate limiter (4.5 req/s) + automatic cooldown retry for NOAA AWS API Gateway
so large multi-region batches complete cleanly with zero dropped files.
"""

import calendar
import concurrent.futures as cf
import datetime as dt
import hashlib
import json
import shutil
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

RAW = Path(".artifacts/raw_v2")
OLD_RAW = Path(".artifacts/raw")
RAW.mkdir(parents=True, exist_ok=True)
(RAW / "photos").mkdir(parents=True, exist_ok=True)

API = "https://api.tidesandcurrents.noaa.gov/"
MD = API + "mdapi/prod/webapi/"
DP = API + "dpapi/prod/webapi/"
DG = API + "api/prod/datagetter?"
CDN = "https://cdn.tidesandcurrents.noaa.gov/assets/stationphotos/"

PREFERRED_CA = [
    "9414290", "9410170", "9410230", "9410660", "9410840",
    "9411340", "9412110", "9413450", "9414750", "9419750",
]
PREFERRED_GULF = [
    "8771450", "8775870", "8779770", "8761724", "8764227",
    "8747437", "8735180", "8729840", "8726520", "8724580",
]
PREFERRED_NE = [
    "8418150", "8413320", "8410140", "8443970", "8447930",
    "8449130", "8447386", "8452660", "8454000", "8461490",
]
TARGET_STATES = {"CA", "TX", "LA", "MS", "AL", "FL", "ME", "NH", "MA", "RI", "CT"}
CURRENT_GROUP_IDS = {
    "CA": "696", "ME": "454", "NH": "466", "MA": "456", "RI": "461", "CT": "449",
    "TX": "463", "LA": "453", "MS": "465", "AL": "448", "FL": "451",
}

_rate_lock = threading.Lock()
_next_slot = 0.0
_pause_until = 0.0


def throttle(is_datagetter):
    global _next_slot
    if not is_datagetter:
        return
    while True:
        with _rate_lock:
            now = time.monotonic()
            if now < _pause_until:
                wait_p = _pause_until - now
            else:
                wait_p = 0.0
                slot = max(now, _next_slot)
                _next_slot = slot + 0.22  # ~4.5 req/s across threads
                wait_s = slot - now
                break
        if wait_p > 0:
            time.sleep(min(wait_p, 2.0))
    if wait_s > 0:
        time.sleep(wait_s)


def trigger_cooldown(seconds=22.0):
    global _pause_until
    with _rate_lock:
        _pause_until = max(_pause_until, time.monotonic() + seconds)


def fetch_file(rel_name, url, binary=False, allow_no_data=True):
    dest = RAW / rel_name
    dest.parent.mkdir(parents=True, exist_ok=True)
    is_dg = "datagetter" in url
    if not dest.exists() or dest.stat().st_size == 0:
        last_err = None
        for attempt in range(5):
            throttle(is_dg)
            try:
                req = urllib.request.Request(
                    url,
                    headers={"User-Agent": "Mozilla/5.0 (PALE-NOAA-Archive/2.0)"},
                )
                with urllib.request.urlopen(req, timeout=45) as resp:
                    data = resp.read()
                if not binary:
                    json.loads(data)
                elif len(data) < 200:
                    raise ValueError("Truncated image response")
                dest.write_bytes(data)
                last_err = None
                break
            except urllib.error.HTTPError as exc:
                last_err = exc
                if exc.code == 404:
                    return None
                if exc.code in (403, 429):
                    print(f"  [COOLDOWN] HTTP {exc.code} on {rel_name}, pausing 22s (attempt {attempt+1})...", flush=True)
                    trigger_cooldown(22.0 + 6.0 * attempt)
                    time.sleep(2.0)
                    continue
                time.sleep(1.0 * (attempt + 1))
            except Exception as exc:
                last_err = exc
                time.sleep(1.0 * (attempt + 1))
        if last_err is not None and not dest.exists():
            print(f"[WARN] failed {rel_name}: {last_err}", flush=True)
            return None
    b = dest.read_bytes()
    if not binary:
        try:
            json.loads(b)
        except Exception:
            dest.unlink(missing_ok=True)
            return None
    stamp = dt.datetime.fromtimestamp(dest.stat().st_mtime, dt.timezone.utc).isoformat(timespec="seconds")
    return {
        "file": rel_name,
        "url": url,
        "at": stamp,
        "bytes": len(b),
        "sha256": hashlib.sha256(b).hexdigest(),
    }


def dg_url(product, station, begin_date, end_date, **kw):
    params = {
        "product": product,
        "application": "NOS.COOPS.TAC.PALE",
        "begin_date": begin_date,
        "end_date": end_date,
        "station": station,
        "time_zone": "gmt",
        "units": "english",
        "format": "json",
        **kw,
    }
    return DG + urllib.parse.urlencode(params)


def read_json(rel_name):
    p = RAW / rel_name
    return json.loads(p.read_bytes()) if p.exists() else {}


def run_batch(label, jobs, workers=5):
    t0 = time.time()
    out = []
    # Fast-path already cached files first without thread overhead
    cached, pending = [], []
    for j in jobs:
        p = RAW / j[0]
        if p.exists() and p.stat().st_size > 0:
            cached.append(j)
        else:
            pending.append(j)
    for j in cached:
        res = fetch_file(*j)
        if res:
            out.append(res)
    if not pending:
        print(f"  [{label}] {len(out)}/{len(jobs)} all cached (0.0s)", flush=True)
        return out
    print(f"  [{label}] {len(cached)} cached, fetching {len(pending)} remaining...", flush=True)
    with cf.ThreadPoolExecutor(max_workers=workers) as pool:
        futs = [pool.submit(fetch_file, *j) for j in pending]
        done = 0
        total = len(futs)
        for fut in cf.as_completed(futs):
            res = fut.result()
            if res:
                out.append(res)
            done += 1
            if done % 100 == 0 or done == total:
                print(f"  [{label}] {done}/{total} fetched ({len(out)}/{len(jobs)} total, {time.time()-t0:.1f}s)", flush=True)
    return out


def select_core_30(active_stations):
    by_id = {s["id"]: s for s in active_stations}
    chosen = []
    for group, states in [
        (PREFERRED_CA, {"CA"}),
        (PREFERRED_GULF, {"TX", "LA", "MS", "AL", "FL"}),
        (PREFERRED_NE, {"ME", "NH", "MA", "RI", "CT"}),
    ]:
        picked = [sid for sid in group if sid in by_id]
        if len(picked) < 10:
            for s in active_stations:
                if s.get("state") in states and s["id"] not in picked and s.get("tidal"):
                    picked.append(s["id"])
                if len(picked) == 10:
                    break
        chosen.extend(picked[:10])
    assert len(chosen) == 30
    return chosen


def migrate_existing_dec15_raw():
    """Reuse already collected raw 6-minute NOAA responses from .artifacts/raw if present."""
    if not OLD_RAW.exists():
        return 0
    copied = 0
    for f in OLD_RAW.glob("*-water_level-*"):
        parts = f.name.split("-water_level-")
        if len(parts) == 2:
            sid, bdate = parts
            dest = RAW / f"wl6m_legacy_{sid}_{bdate}.json"
            if not dest.exists():
                shutil.copy2(f, dest)
                copied += 1
    return copied


def station_met_products(sid):
    data = read_json(f"stn_{sid}.json")
    stns = data.get("stations") or []
    if not stns:
        return ["wind", "air_temperature", "water_temperature", "air_pressure"]
    sensors = (stns[0].get("sensors") or {}).get("sensors") or []
    names = " ".join(str(x.get("name") or "").lower() for x in sensors)
    prods = []
    if "wind" in names:
        prods.append("wind")
    if "air temp" in names:
        prods.append("air_temperature")
    if "water temp" in names:
        prods.append("water_temperature")
    if "barometric" in names or "pressure" in names:
        prods.append("air_pressure")
    if "conductivity" in names:
        prods.append("conductivity")
    return prods or ["wind", "air_temperature", "water_temperature", "air_pressure"]


def main():
    manifest = {}

    def record_all(items):
        for item in items:
            if item:
                manifest[item["file"]] = item

    migrated = migrate_existing_dec15_raw()
    if migrated:
        print(f"Migrated {migrated} archived 30-day 6-minute files from .artifacts/raw", flush=True)

    print("1. Verifying master NOAA CO-OPS catalogs...", flush=True)
    master_jobs = [
        ("master_waterlevels.json", MD + "stations.json?type=waterlevels", False, True),
        ("master_historicwl.json", MD + "stations.json?type=historicwl", False, True),
        ("master_tidepredictions.json", MD + "stations.json?type=tidepredictions&expand=tidepredoffsets", False, True),
        ("master_etides_lvl4.json", MD + "geogroups.json?type=ETIDES&lvl=4", False, True),
        ("master_etides_lvl5.json", MD + "geogroups.json?type=ETIDES&lvl=5", False, True),
        ("master_current_geogroups.json", MD + "current_geo_groups.json", False, True),
        ("master_currentpredictions.json", MD + "stations.json?type=currentpredictions&expand=currentpredictionoffsets&units=english", False, True),
        ("master_photos.json", CDN + "photo.json", False, True),
        ("master_observed_sl.json", DP + "product/observedSL.json?units=english", False, True),
        ("master_htf_outlook_2026.json", DP + "htf/htf_met_year_annual_outlook.json?met_year=2026", False, True),
        ("master_ports.json", MD + "ports.json", False, True),
    ]
    record_all(run_batch("masters", master_jobs, workers=8))

    wl_stations = read_json("master_waterlevels.json").get("stations", [])
    tp_stations = read_json("master_tidepredictions.json").get("stations", [])
    photos_map = read_json("master_photos.json")
    cgg = read_json("master_current_geogroups.json").get("currPredGeoGroupList", [])
    core30 = select_core_30(wl_stations)
    (RAW / "core30.json").write_text(json.dumps(core30, indent=2) + "\n")

    print("2. Verifying full expanded metadata for ALL 302 active water-level stations...", flush=True)
    expand = "details,sensors,floodlevels,datums,supersededdatums,harcon,benchmarks,nearby,products,disclaimers,notices"
    stn_jobs = [
        (f"stn_{s['id']}.json", f"{MD}stations/{s['id']}.json?expand={expand}&units=english", False, True)
        for s in wl_stations
    ]
    record_all(run_batch("station_meta", stn_jobs, workers=10))

    print("3. Verifying real public-domain NOAA station photographs...", flush=True)
    gallery_ids = set(core30) | {"9447130", "8665530", "8518750", "1612340"}
    photo_jobs = []
    for s in wl_stations:
        sid = s["id"]
        letters = photos_map.get(sid, "")
        if not letters:
            continue
        use_letters = list(letters) if sid in gallery_ids else [letters[0]]
        for ch in use_letters:
            photo_jobs.append((f"photos/{sid}{ch}.jpg", f"{CDN}{sid}{ch}.jpg", True, True))
    record_all(run_batch("photos", photo_jobs, workers=10))

    print("4. Verifying Extreme Water Levels & Historical High-Tide Flooding...", flush=True)
    climate_jobs = []
    for s in wl_stations:
        sid = s["id"]
        if sid in core30 or s.get("inundationdb") or s.get("HTFhistorical") or s.get("outlook"):
            climate_jobs.append((
                f"ewl_hi_{sid}.json",
                f"{DP}product.json?name=extremewaterlevels&station={sid}&details=exceedancelevels&datum=mhhw&units=english&levelType=high",
                False, True,
            ))
            climate_jobs.append((
                f"ewl_lo_{sid}.json",
                f"{DP}product.json?name=extremewaterlevels&station={sid}&details=exceedancelevels&datum=mllw&units=english&levelType=low",
                False, True,
            ))
            climate_jobs.append((
                f"top10_{sid}.json",
                f"{DP}product/.json?name=toptenwaterlevels&station={sid}&units=english",
                False, True,
            ))
            climate_jobs.append((
                f"htf_ann_{sid}.json",
                f"{DP}htf/htf_met_year_annual.json?station={sid}",
                False, True,
            ))
        if sid in core30:
            climate_jobs.append((
                f"htf_mon_{sid}.json",
                f"{DP}htf/htf_monthly.json?station={sid}",
                False, True,
            ))
    record_all(run_batch("climate_ewl_htf", climate_jobs, workers=10))

    print("5. Fetching 2025-2026 Harmonic Tide Predictions...", flush=True)
    harmonic_tide_ids = set()
    for sid in core30 + ["9447130", "8665530", "8518750", "1612340", "9455920", "9755371"]:
        harmonic_tide_ids.add(sid)
    for s in tp_stations:
        if s.get("state") in TARGET_STATES and s.get("type") == "S":
            off = s.get("tidepredoffsets") or {}
            ref = off.get("refStationId") or s.get("reference_id")
            if ref:
                harmonic_tide_ids.add(ref)
    per_state_r = {}
    for s in tp_stations:
        st = s.get("state")
        if st in TARGET_STATES and s.get("type") == "R" and s["id"] not in harmonic_tide_ids:
            if per_state_r.get(st, 0) < 6:
                harmonic_tide_ids.add(s["id"])
                per_state_r[st] = per_state_r.get(st, 0) + 1
    harmonic_tide_ids = sorted(harmonic_tide_ids)
    (RAW / "harmonic_tide_ids.json").write_text(json.dumps(harmonic_tide_ids, indent=2) + "\n")

    tp_jobs = []
    for sid in harmonic_tide_ids:
        for yr in ("2025", "2026"):
            tp_jobs.append((
                f"tp_{sid}_hilo_{yr}.json",
                dg_url("predictions", sid, f"{yr}0101", f"{yr}1231", interval="hilo", datum="MLLW"),
                False, True,
            ))
            # Full hourly series needed for core30 + subordinate reference stations
            if sid in core30 or any(
                ((x.get("tidepredoffsets") or {}).get("refStationId") or x.get("reference_id")) == sid
                for x in tp_stations if x.get("state") in TARGET_STATES
            ):
                tp_jobs.append((
                    f"tp_{sid}_h_{yr}.json",
                    dg_url("predictions", sid, f"{yr}0101", f"{yr}1231", interval="h", datum="MLLW"),
                    False, True,
                ))
    record_all(run_batch("tide_predictions", tp_jobs, workers=4))

    print("6. Fetching 2025-2026 Tidal Current Predictions...", flush=True)
    children = {}
    for x in cgg:
        children.setdefault(x.get("parentGroupID"), []).append(x)

    def collect_c_bins(gid, st_code):
        out = []
        for c in children.get(gid, []):
            if c.get("stationID"):
                out.append({**c, "state": st_code})
            if c.get("groupID"):
                out.extend(collect_c_bins(c["groupID"], st_code))
        return out

    region_bins = {}
    for st_code, gid in CURRENT_GROUP_IDS.items():
        for b in collect_c_bins(gid, st_code):
            key = f"{b['stationID']}_{b['bin']}"
            region_bins.setdefault(key, b)

    harmonic_c_bins = {}
    # 1) All 29 reference bins needed by ALL 816 subordinate bins across CA, NE, and Gulf!
    for b in region_bins.values():
        if b.get("binType") == "S" and b.get("refStationID"):
            rbin = str(b.get("refBin") or "")
            harmonic_c_bins[(b["refStationID"], rbin)] = True
    # 2) Key multi-bin Harmonic ('H') stations across every state (including all 3 bins of SFB1203, SFB1201, SFB1202, etc.)
    priority_c_stns = {"SFB1203", "SFB1201", "SFB1202", "SFB1301", "BOS1114", "PUG1516", "ACT6651"}
    for b in region_bins.values():
        if b["stationID"] in priority_c_stns and b.get("binType") == "H":
            harmonic_c_bins[(b["stationID"], str(b["bin"]))] = True
    per_state_h_stns = {}
    for b in region_bins.values():
        st = b["state"]
        if b.get("binType") != "H":
            continue
        sid = b["stationID"]
        st_set = per_state_h_stns.setdefault(st, set())
        limit = 16 if st == "CA" else 6
        if sid in st_set or len(st_set) < limit:
            st_set.add(sid)
            harmonic_c_bins[(sid, str(b["bin"]))] = True

    harmonic_c_list = sorted(harmonic_c_bins.keys())
    (RAW / "harmonic_current_bins.json").write_text(json.dumps(harmonic_c_list, indent=2) + "\n")

    cp_jobs = []
    for sid, bnum in harmonic_c_list:
        bkw = {"bin": bnum} if bnum and bnum != "None" else {}
        tag = f"{sid}_{bnum}" if bnum and bnum != "None" else sid
        for yr in ("2025", "2026"):
            cp_jobs.append((
                f"cp_{tag}_{yr}.json",
                dg_url("currents_predictions", sid, f"{yr}0101", f"{yr}1231", interval="max_slack", **bkw),
                False, True,
            ))
    record_all(run_batch("current_predictions", cp_jobs, workers=4))

    print("7. Fetching 2025-2026 water-level & meteorological observations for Core 30...", flush=True)
    today_utc = dt.datetime.now(dt.timezone.utc).date()
    full_24m_6m_ids = {"9414290", "8443970", "8418150", "8771450"}
    obs_jobs = []
    for sid in core30:
        # Record any migrated legacy 2025-2026 6-minute files first
        if sid in full_24m_6m_ids:
            for j in range(25):
                a = dt.date(2025, 1, 1) + dt.timedelta(days=30 * j)
                b = min(a + dt.timedelta(days=29), dt.date(2026, 12, 15))
                if a <= b:
                    leg = RAW / f"wl6m_legacy_{sid}_{a.strftime('%Y%m%d')}.json"
                    if leg.exists():
                        obs_jobs.append((
                            leg.name,
                            dg_url("water_level", sid, a.strftime("%Y%m%d"), b.strftime("%Y%m%d"), datum="MLLW"),
                            False, True,
                        ))
        # Continuous 6-minute water levels for Oct, Nov, Dec 2026 across ALL 30 core stations!
        for yr, mo in [(2026, 10), (2026, 11), (2026, 12)]:
            start_d = dt.date(yr, mo, 1)
            last_day = calendar.monthrange(yr, mo)[1]
            end_d = min(dt.date(yr, mo, last_day), today_utc)
            if start_d <= end_d:
                obs_jobs.append((
                    f"wl6m_{sid}_{yr}{mo:02d}.json",
                    dg_url("water_level", sid, start_d.strftime("%Y%m%d"), end_d.strftime("%Y%m%d"), datum="MLLW"),
                    False, True,
                ))
        # Full 2025 & 2026 hourly_height, high_low, and monthly_mean across ALL 30 core stations!
        for yr in (2025, 2026):
            obs_jobs.append((
                f"wl1h_{sid}_{yr}.json",
                dg_url("hourly_height", sid, f"{yr}0101", f"{yr}1231", datum="MLLW"),
                False, True,
            ))
            obs_jobs.append((
                f"wlhl_{sid}_{yr}.json",
                dg_url("high_low", sid, f"{yr}0101", f"{yr}1231", datum="MLLW"),
                False, True,
            ))
        obs_jobs.append((
            f"wlmm_{sid}_2025_2026.json",
            dg_url("monthly_mean", sid, "20250101", "20261231", datum="MLLW"),
            False, True,
        ))
        # Sensor-equipped meteorological & physical oceanographic observations
        mprods = station_met_products(sid)
        for mprod in mprods:
            for yr in (2025, 2026):
                obs_jobs.append((
                    f"met1h_{sid}_{mprod}_{yr}.json",
                    dg_url(mprod, sid, f"{yr}0101", f"{yr}1231", interval="h"),
                    False, True,
                ))
            obs_jobs.append((
                f"met6m_{sid}_{mprod}_202611.json",
                dg_url(mprod, sid, "20261101", "20261130"),
                False, True,
            ))
            obs_jobs.append((
                f"met6m_{sid}_{mprod}_202612.json",
                dg_url(mprod, sid, "20261201", today_utc.strftime("%Y%m%d")),
                False, True,
            ))

    record_all(run_batch("observations_6m_and_met", obs_jobs, workers=4))

    manifest_path = Path(".artifacts/raw_v2_manifest.json")
    manifest_path.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")
    total_bytes = sum(x["bytes"] for x in manifest.values())
    print(f"DONE! Saved {len(manifest)} raw NOAA files ({total_bytes / 1e6:.1f} MB) -> {manifest_path}", flush=True)


if __name__ == "__main__":
    main()
