#!/usr/bin/env python3
"""Render side-by-side PNG comparisons for the 3 hash-drawn records in evidence/data/result.json."""

import gzip
import html
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright

APP = Path("apps/datumline")
ED = APP / "evidence/data"
RAW = Path(".artifacts/raw_v2")


def extract_raw_excerpt(kind, row, raw_obj):
    sid = str(row.get("station_id") or "")
    if isinstance(raw_obj, list):
        aid = row.get("article_id")
        if aid is not None:
            for item in raw_obj:
                if isinstance(item, dict) and item.get("id") == aid:
                    return {
                        "id": item.get("id"),
                        "date": item.get("date"),
                        "title": (item.get("title") or {}).get("rendered"),
                        "excerpt": (item.get("excerpt") or {}).get("rendered", "")[:320],
                    }
        return raw_obj[:3]
    if isinstance(raw_obj, dict):
        if "portsStationList" in raw_obj:
            return {
                "count": raw_obj.get("count"),
                "sample_stations": (raw_obj.get("portsStationList") or [])[:6],
            }
        if "OFSStationList" in raw_obj:
            return {
                "count": raw_obj.get("count"),
                "OFSDisseminationStatus": raw_obj.get("OFSDisseminationStatus"),
                "sample_stations": (raw_obj.get("OFSStationList") or [])[:5],
            }
        if "stations" in raw_obj and isinstance(raw_obj["stations"], list):
            for s in raw_obj["stations"]:
                if str(s.get("id")) == sid:
                    return {
                        k: s.get(k)
                        for k in ("id", "name", "state", "lat", "lng", "tideType", "timezonecorr", "tidepredoffsets", "details")
                        if k in s
                    }
            return raw_obj["stations"][0] if raw_obj["stations"] else raw_obj
        if "currPredGeoGroupList" in raw_obj:
            b_id = row.get("bin_id") or sid
            base_id = row.get("station_id") if "bin_id" in row else sid.split("_")[0]
            for x in raw_obj["currPredGeoGroupList"]:
                if str(x.get("stationID")) == base_id:
                    if "_" not in b_id or str(x.get("bin")) == b_id.split("_", 1)[1]:
                        return x
        if "predictions" in raw_obj and isinstance(raw_obj["predictions"], list):
            ym = (row.get("timestamp") or "")[:7]
            all_m = [x for x in raw_obj["predictions"] if str(x.get("t", "")).startswith(ym)]
            vals = [float(x["v"]) for x in all_m if str(x.get("v") or "").strip()]
            return {
                "station": sid,
                "month": ym,
                "turns_in_month": len(all_m),
                "min_ft": round(min(vals), 2) if vals else None,
                "max_ft": round(max(vals), 2) if vals else None,
                "sample_predictions": all_m[:8],
            }
        if "current_predictions" in raw_obj:
            ym = (row.get("timestamp") or "")[:7]
            cp = (raw_obj["current_predictions"] or {}).get("cp") or []
            all_m = [x for x in cp if str(x.get("Time", "")).startswith(ym)]
            vels = [float(x["Velocity_Major"]) for x in all_m if x.get("Velocity_Major") is not None]
            return {
                "station_bin": sid,
                "month": ym,
                "events_in_month": len(all_m),
                "max_flood_kn": round(max(vels), 2) if vels else None,
                "max_ebb_kn": round(min(vels), 2) if vels else None,
                "sample_cp": all_m[:8],
            }
        if "data" in raw_obj and isinstance(raw_obj["data"], list):
            prefix = (row.get("timestamp") or "")[:7]
            matches = [x for x in raw_obj["data"] if str(x.get("t", "")).startswith(prefix)]
            vals = [float(x["v"]) for x in matches if str(x.get("v") or "").strip()]
            summary = {"count_in_month": len(matches)}
            if vals:
                summary.update({"min_ft": round(min(vals), 2), "max_ft": round(max(vals), 2), "mean_ft": round(sum(vals) / len(vals), 2)})
            return {"station": sid, "month": prefix, **summary, "sample_data": (matches or raw_obj["data"])[:6]}
        if "SeaLvlTrendsObserved" in raw_obj:
            for x in raw_obj["SeaLvlTrendsObserved"]:
                if str(x.get("stationId")) == sid:
                    return x
        if "MetYearAnnualOutlook" in raw_obj:
            for x in raw_obj["MetYearAnnualOutlook"]:
                if str(x.get("stnId")) == sid:
                    return x
    return raw_obj


def compact_row(kind, row, readings):
    out = {}
    for k, v in row.items():
        if isinstance(v, list) and len(v) > 10:
            out[k] = v[:8] + [f"... ({len(v)} items total)"]
        else:
            out[k] = v
    rid = str(row.get("id"))
    bucket_map = {
        "tide_predictions": "tp",
        "current_predictions": "cp",
        "water_level_observations": "wlo",
        "meteorological_observations": "met",
    }
    bkey = bucket_map.get(kind)
    if bkey and readings and rid in readings.get(bkey, {}):
        extra = readings[bkey][rid]
        ts0 = datetime.fromisoformat(row["timestamp"].replace("Z", "+00:00"))
        arr = extra.get("turns") or extra.get("hilo")
        if arr:
            decoded = []
            for item in arr[:8]:
                t_iso = (ts0 + timedelta(minutes=int(item[0]))).strftime("%Y-%m-%d %H:%M")
                if len(item) >= 3:
                    decoded.append({"t": t_iso, "v_ft": round(item[1] / 100.0, 2), "type": item[2]})
                else:
                    vel = round(item[1] / 100.0, 2)
                    decoded.append({"Time": t_iso, "Velocity_Major": vel, "Type": "flood" if vel > 0 else ("ebb" if vel < 0 else "slack")})
            out["readings_json_gz_sample"] = decoded + [f"... ({len(arr)} points stored in data/readings.json.gz)"]
    return out


def main():
    ex_dir = ED / "examples"
    ex_dir.mkdir(parents=True, exist_ok=True)
    for old in ex_dir.glob("*.png"):
        old.unlink()

    labels = json.loads((ED / "labels.json").read_bytes())
    sources_by_sha = {s["sha256"]: s for s in json.loads((ED / "sources.json").read_bytes()).values()}
    catalog = json.loads((APP / "data/catalog.json").read_bytes())
    readings = json.loads(gzip.decompress((APP / "data/readings.json.gz").read_bytes()))
    result = json.loads((ED / "result.json").read_bytes())

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1240, "height": 560})
        for kind, ids in result.get("samples", {}).items():
            for rid in ids:
                lab = labels[str(rid)]
                meta = sources_by_sha[lab["page_sha256"]]
                raw_obj = json.loads((RAW / meta["file"]).read_bytes())
                row = next(r for r in catalog[kind] if str(r["id"]) == str(rid))
                raw_excerpt = extract_raw_excerpt(kind, row, raw_obj)
                row_excerpt = compact_row(kind, row, readings)
                doc = f"""<!doctype html>
                <html><head><style>
                  body {{ font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 24px; color: #102a43; background: #f8fbff; }}
                  h2 {{ margin: 0 0 6px; color: #003e6b; }}
                  .meta {{ font-size: 12.5px; color: #334e68; margin-bottom: 14px; word-break: break-all; }}
                  .cols {{ display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }}
                  .card {{ background: #ffffff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; }}
                  .card h3 {{ margin: 0 0 8px; font-size: 14px; color: #005999; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }}
                  pre {{ margin: 0; font: 12.5px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap; word-break: break-word; color: #1e293b; }}
                </style></head><body>
                  <h2>NOAA CO-OPS Provenance Audit · {html.escape(kind)} / {html.escape(str(rid))}</h2>
                  <div class="meta">
                    <strong>Source URL:</strong> {html.escape(meta['url'])}<br/>
                    <strong>Collected UTC:</strong> {html.escape(meta['at'])} &nbsp;|&nbsp; <strong>Raw File SHA-256:</strong> <code>{html.escape(meta['sha256'])}</code>
                  </div>
                  <div class="cols">
                    <div class="card">
                      <h3>Saved NOAA CO-OPS Raw Response ({html.escape(meta['file'])})</h3>
                      <pre>{html.escape(json.dumps(raw_excerpt, indent=2, ensure_ascii=False)[:1800])}</pre>
                    </div>
                    <div class="card">
                      <h3>Stored Seed Record (data/catalog.json · {html.escape(kind)})</h3>
                      <pre>{html.escape(json.dumps(row_excerpt, indent=2, ensure_ascii=False)[:1800])}</pre>
                    </div>
                  </div>
                </body></html>"""
                page.set_content(doc)
                out_png = ex_dir / f"{rid}.png"
                page.screenshot(path=out_png, full_page=True)
                print(f"Rendered example {out_png}")
        browser.close()


if __name__ == "__main__":
    main()
