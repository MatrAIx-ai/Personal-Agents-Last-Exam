import sys, json, html, hashlib, random
from pathlib import Path
from playwright.sync_api import sync_playwright

base = Path("apps/edgardesk")
out = base / "evidence/data"
raw = Path(".artifacts/raw")
seed = json.loads((base / "fixtures/evaluation.json").read_text())
blob = (out / "labels.json").read_bytes()
labels = json.loads(blob)
real = sorted(
    (k, str(r.get("id", r.get("cik"))))
    for k in ["entities", "filings", "facts"]
    for r in seed[k]
    if labels[str(r.get("id", r.get("cik")))]["label"] == "real"
)
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    page = b.new_page(viewport=dict(width=1200, height=800))
    for kind, key in random.Random(
        int(hashlib.sha256(blob).hexdigest()[:12], 16)
    ).sample(real, 3):
        s = next(r for r in seed[kind] if str(r.get("id", r.get("cik"))) == key)
        sid = labels[key]["source_id"]
        original = json.loads((raw / (sid + ".json")).read_text())
        if kind != "entities":
            a, y, j = map(int, key.split("_")[:3])
            acc = f"{a:010d}-{y:02d}-{j:06d}"
        if kind == "facts":
            data = next(
                r
                for r in original["facts"]["us-gaap"][s["concept"]]["units"]["USD"]
                if r["accn"] == acc
                and r["end"] == s["end"]
                and r.get("start") == s.get("start")
                and r["val"] == s["value"]
            )
            source = {s["concept"]: {"USD": data}}
        elif kind == "filings":
            rows = original["filings"]["recent"]
            i = rows["accessionNumber"].index(acc)
            source = {k: v[i] for k, v in rows.items() if k != "primaryDocDescription"}
        else:
            source = {
                k: original[k] for k in ["cik", "sic", "fiscalYearEnd", "tickers"]
            }
        page.set_content(
            "<style>body{font:20px system-ui;margin:40px;color:#143857}article{display:flex;gap:30px}div{width:49%}pre{font:16px/1.5 monospace;white-space:pre-wrap;background:#ecf4fa;padding:20px;overflow-wrap:anywhere}</style><h2>"
            + sid
            + " · "
            + key
            + "</h2><article>"
            + "".join(
                "<div>"
                + t
                + "<pre>"
                + html.escape(json.dumps(r, indent=2))
                + "</pre></div>"
                for t, r in [
                    ("Saved SEC JSON · selected fields", source),
                    (
                        "Evaluation seed · " + kind,
                        {
                            k: v
                            for k, v in s.items()
                            if k not in ["name", "former_names"]
                        },
                    ),
                ]
            )
            + "</article>"
        )
        page.screenshot(path=str(out / "examples" / (key + ".png")), full_page=True)
    b.close()
