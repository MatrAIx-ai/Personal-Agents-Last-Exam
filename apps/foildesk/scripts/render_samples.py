#!/usr/bin/env python3
"""Render side-by-side PNG provenance cards for the 3 real records deterministically drawn by check_real_data.py."""

import html
import json
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

APP_DIR = Path("apps/foildesk")
RAW_DIR = Path(".artifacts/raw/foildesk")
EX_DIR = APP_DIR / "evidence/data/examples"
EX_DIR.mkdir(parents=True, exist_ok=True)


def main():
    seed = json.loads((APP_DIR / "fixtures/evaluation.json").read_text())
    labels = json.loads((APP_DIR / "evidence/data/labels.json").read_text())
    dataset = json.loads((APP_DIR / "contribution/dataset.json").read_text())
    sources = {s["source_id"]: s for s in dataset["sources"]}

    # Run check_real_data.py once to discover the exact 3 drawn sample IDs from sha256(labels.json)
    with tempfile.NamedTemporaryFile(suffix=".json", delete=False) as tf:
        tmp_json = tf.name
    subprocess.run(
        [
            "python3",
            "skills/env/skills/env-real-data/scripts/check_real_data.py",
            "--app",
            str(APP_DIR),
            "--json",
            tmp_json,
        ],
        check=False,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    probe = json.loads(Path(tmp_json).read_text())
    Path(tmp_json).unlink(missing_ok=True)
    samples = probe.get("samples", {})
    assert samples, f"Expected drawn samples from check_real_data.py, got {probe}"

    by_id = {}
    for c in seed["agency_components"]:
        by_id[c["component_id"]] = ("agency_components", c)
    for s in seed["quarterly_stats"]:
        by_id[s["stat_id"]] = ("quarterly_stats", s)
    for r in seed["reading_room"]:
        by_id[r["item_id"]] = ("reading_room", r)

    for old_png in EX_DIR.glob("*.png"):
        old_png.unlink()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1160, "height": 680})

        for kind, ids in samples.items():
            for rid in ids:
                _, record = by_id[rid]
                lab = labels[rid]
                sid = lab["source_id"]
                src = sources[sid]
                raw_meta_path = RAW_DIR / f"{sid}.meta.json"
                raw_excerpt = {}
                if raw_meta_path.exists():
                    meta = json.loads(raw_meta_path.read_text())
                    raw_file = RAW_DIR / meta["file"]
                    raw_data = json.loads(raw_file.read_text())
                    if kind == "agency_components":
                        match = [x for x in raw_data.get("data", []) if x.get("id") == record.get("foia_gov_id")]
                        if match:
                            at = match[0].get("attributes", {})
                            raw_excerpt = {
                                "id": match[0]["id"],
                                "type": match[0]["type"],
                                "title": at.get("title"),
                                "abbreviation": at.get("abbreviation"),
                                "email": at.get("email"),
                                "telephone": at.get("telephone"),
                                "simple_median_days": at.get("request_data_simple_median_days"),
                                "complex_median_days": at.get("request_data_complex_median_days"),
                            }
                    elif kind == "quarterly_stats":
                        rows = raw_data.get("data", [])
                        raw_excerpt = rows[0] if rows else {"source": sid}
                        if isinstance(raw_excerpt, dict) and "relationships" in raw_excerpt:
                            raw_excerpt = {
                                "id": raw_excerpt.get("id"),
                                "type": raw_excerpt.get("type"),
                                "attributes": raw_excerpt.get("attributes"),
                            }
                    elif kind == "reading_room":
                        doc_code = record["agency_tracking_code"].split("-RR-")[-1]
                        matches = [
                            x for x in raw_data.get("results", [])
                            if str(x.get("document_number", "")).replace("-", "") == doc_code
                        ]
                        if matches:
                            m0 = matches[0]
                            raw_excerpt = {
                                "document_number": m0.get("document_number"),
                                "publication_date": m0.get("publication_date"),
                                "title": m0.get("title"),
                                "abstract": (m0.get("abstract") or "")[:360],
                                "html_url": m0.get("html_url"),
                            }

                doc_html = f"""<!doctype html>
<html><head><meta charset="utf-8"><style>
body {{ margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #f4f6f8; color: #1b1b1b; }}
h1 {{ font-size: 17px; margin: 0 0 6px; color: #112e51; }}
.meta {{ font-size: 12px; color: #4a5568; margin-bottom: 14px; font-family: ui-monospace, monospace; }}
.grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }}
.card {{ background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; }}
.card h2 {{ font-size: 13px; margin: 0 0 8px; color: #005ea2; text-transform: uppercase; letter-spacing: 0.03em; }}
pre {{ margin: 0; font-size: 11.5px; line-height: 1.42; white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, monospace; }}
</style></head><body>
<h1>FoilDesk Real-Data Provenance Sample · {html.escape(kind)} · {html.escape(str(rid))}</h1>
<div class="meta">source_id={html.escape(sid)} · collected_at={html.escape(lab['collected_at'])} · page_sha256={html.escape(lab['page_sha256'])}<br>URI: {html.escape(src['uri'] or '')}</div>
<div class="grid">
  <div class="card"><h2>Saved Official Government Source Excerpt</h2><pre>{html.escape(json.dumps(raw_excerpt, indent=2))}</pre></div>
  <div class="card"><h2>Stored FoilDesk Seed Record (evaluation.json)</h2><pre>{html.escape(json.dumps(record, indent=2))}</pre></div>
</div>
</body></html>"""
                page.set_content(doc_html)
                out_png = EX_DIR / f"{rid}.png"
                page.screenshot(path=str(out_png), full_page=True)
                print(f"rendered sample {out_png}", flush=True)

        browser.close()


if __name__ == "__main__":
    main()
