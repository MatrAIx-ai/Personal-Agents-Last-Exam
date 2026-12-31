#!/usr/bin/env python3
"""Render side-by-side PNG comparisons for the 3 hash-drawn records in evidence/data/result.json."""

import html
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

APP = Path("apps/datumline")
ED = APP / "evidence/data"
RAW = Path(".artifacts/raw_v2")


def extract_raw_excerpt(kind, row, raw_obj):
    sid = row.get("station_id") or ""
    if isinstance(raw_obj, dict):
        if "stations" in raw_obj and isinstance(raw_obj["stations"], list):
            for s in raw_obj["stations"]:
                if str(s.get("id")) == sid:
                    return {k: s.get(k) for k in ("id", "name", "state", "lat", "lng", "tideType", "timezonecorr", "tidepredoffsets") if k in s}
            return raw_obj["stations"][0] if raw_obj["stations"] else raw_obj
        if "currPredGeoGroupList" in raw_obj:
            b_id = row.get("bin_id") or sid
            base_id = row.get("station_id") if "bin_id" in row else sid.split("_")[0]
            for x in raw_obj["currPredGeoGroupList"]:
                if x.get("stationID") == base_id:
                    if "_" not in b_id or str(x.get("bin")) == b_id.split("_", 1)[1]:
                        return x
        if "predictions" in raw_obj and isinstance(raw_obj["predictions"], list):
            ym = (row.get("timestamp") or "")[:7]
            matches = [x for x in raw_obj["predictions"] if str(x.get("t", "")).startswith(ym)][:8]
            return {"station": sid, "month": ym, "sample_predictions": matches}
        if "current_predictions" in raw_obj:
            ym = (row.get("timestamp") or "")[:7]
            cp = (raw_obj["current_predictions"] or {}).get("cp") or []
            matches = [x for x in cp if str(x.get("Time", "")).startswith(ym)][:8]
            return {"station_bin": sid, "month": ym, "sample_cp": matches}
        if "data" in raw_obj and isinstance(raw_obj["data"], list):
            prefix = (row.get("timestamp") or "")[:10 if row.get("step_min") == 6 else 7]
            matches = [x for x in raw_obj["data"] if str(x.get("t", "")).startswith(prefix)][:8]
            if not matches:
                matches = raw_obj["data"][:6]
            return {"station": sid, "window": prefix, "sample_data": matches}
        if "SeaLvlTrendsObserved" in raw_obj:
            for x in raw_obj["SeaLvlTrendsObserved"]:
                if str(x.get("stationId")) == sid:
                    return x
        if "MetYearAnnualOutlook" in raw_obj:
            for x in raw_obj["MetYearAnnualOutlook"]:
                if str(x.get("stnId")) == sid:
                    return x
    return raw_obj


def compact_row(row):
    out = {}
    for k, v in row.items():
        if isinstance(v, list) and len(v) > 10:
            out[k] = v[:8] + [f"... ({len(v)} items total)"]
        else:
            out[k] = v
    return out


def main():
    ex_dir = ED / "examples"
    ex_dir.mkdir(parents=True, exist_ok=True)
    for old in ex_dir.glob("*.png"):
        old.unlink()

    labels = json.loads((ED / "labels.json").read_bytes())
    sources_by_sha = {s["sha256"]: s for s in json.loads((ED / "sources.json").read_bytes()).values()}
    catalog = json.loads((APP / "data/catalog.json").read_bytes())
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
                row_excerpt = compact_row(row)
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
