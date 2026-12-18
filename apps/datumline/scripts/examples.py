import html
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

app = Path("apps/datumline")
e = app / "evidence/data"
read = lambda p: json.loads(p.read_bytes())
labels = read(e / "labels.json")
files = {s["sha256"]: s for s in read(e / "sources.json").values()}
rows = read(app / "data/catalog.json")
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome")
    page = b.new_page(viewport={"width": 1160, "height": 470})
    for kind, ids in read(e / "result.json")["samples"].items():
        for rid in ids:
            meta = files[labels[rid]["page_sha256"]]
            raw = read(Path(".artifacts/raw") / meta["file"])
            row = next(r for r in rows[kind] if r["id"] == rid)
            assert kind == "observations"
            idx = next(
                i
                for i, x in enumerate(raw["data"])
                if x["t"] == row["timestamp"][:16].replace("T", " ")
            )
            page.set_content(
                "<style>body{font:16px system-ui;margin:32px;color:#174662}article{display:flex;gap:32px}section{width:48%}pre{background:#eff6fc;padding:15px;font:17px/1.7 monospace;white-space:pre-wrap}p{overflow-wrap:anywhere}</style><h2>CO-OPS · "
                + rid
                + "</h2><p>"
                + html.escape(meta["url"])
                + "</p><article><section>Archive response / data["
                + str(idx)
                + "]<pre>"
                + html.escape(json.dumps(raw["data"][idx], indent=2))
                + "</pre></section><section>Datumline / "
                + kind
                + "<pre>"
                + html.escape(json.dumps(row, indent=2))
                + "</pre></section></article>SHA-256 · "
                + meta["sha256"]
            )
            page.screenshot(path=e / "examples" / (rid + ".png"), full_page=True)
    b.close()
