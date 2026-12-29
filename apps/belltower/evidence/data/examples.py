#!/usr/bin/env python3
"""Draw the side-by-side pictures of the records that the real-data check draws.

    python3 apps/belltower/evidence/data/examples.py --raw DIR [--ids ID ...]

DIR is the folder of saved pages (they stay on the contributor's machine; pages.json lists them). The IDs are by
default the ones named under "Examples" in real-data-report.md. Left: what the saved page prints; right: the stored
record with its label. A page whose text is not free to copy is shown by its facts only: headline, publisher, time,
and which names, numbers and words of Belltower's summary its text has. Writes examples/<record id>.png.
Needs Pillow and the DejaVu fonts.
"""
import argparse, hashlib, html, json, os, re, subprocess, textwrap
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = "/usr/share/fonts/truetype/dejavu/"
MONO, BOLD = (ImageFont.truetype(FONTS + n, s) for n, s in (("DejaVuSansMono.ttf", 14), ("DejaVuSans-Bold.ttf", 15)))
COMMON = set("about after before their there these those which while where would could should other others until under over from with that this than then them they into were have been will city street".split())


def load(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        return json.load(f)


def page_text(path):
    if path.endswith(".pdf"):
        return "", subprocess.run(["pdftotext", "-layout", path, "-"], capture_output=True, text=True).stdout
    raw = open(path, "rb").read().decode("utf-8", "replace")
    if path.endswith(".wiki"):
        return raw, raw
    seen = re.sub(r"<(script|style)\b.*?</\1>", " ", raw, flags=re.S | re.I)
    seen = html.unescape(re.sub(r"<[^>]+>", " ", seen))
    return raw, seen if path.endswith(".htm") else re.sub(r"\s+", " ", seen)


def left_side(rid, record, page, raw, seen):
    title = re.search(r"<h1[^>]*>(.*?)</h1>", raw, re.S | re.I) or re.search(r"<title[^>]*>(.*?)</title>", raw, re.S | re.I)
    title = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", title.group(1)))).strip() if title else ""
    site = re.search(r'og:site_name"\s+content="([^"]+)"', raw)
    times = list(dict.fromkeys(re.findall(r'"datePublished"\s*:\s*"([^"]+)"', raw)))[:1]
    shown = re.search(r"(?:Published|Posted|Release Date)\s*:?\s*(?:on\s+)?[A-Z][a-z]{2,8}\.? \d{1,2}, \d{4}(?: at \d{1,2}:\d\d [AP]M(?: [A-Z]{2,4})?)?", seen)
    facts = [("headline", title), ("site name", html.unescape(site.group(1)) if site else ""), ("publication time in the page's data", times[0] if times else ""),
             ("printed on the page", shown.group(0) if shown else "")]
    if "name" in record:  # a publisher or a place: where the page prints the name
        name = record["name"].split(",")[0]
        found = []
        for m in re.finditer(re.escape(name), seen):
            before, after = seen[:m.start()].split()[-3:], seen[m.end():].split()[:2]
            found.append(" ".join(before) + " [" + name + "] " + " ".join(after))
        lines = [f"the name in the page's text ({len(found)} times), for example:"] + ["  ... " + x + " ..." for x in list(dict.fromkeys(found))[:5]]
    elif rid.startswith("sum-"):
        low, words = seen.lower(), []
        for w in re.findall(r"[A-Z]\w+(?: [A-Z]\w+)+|\$?\d[\d,.]*\d|\d+|[A-Za-z]{5,}", record["body"]):
            if w.lower() not in COMMON and w not in words:
                words.append(w)
        have, not_there = [w for w in words if w.lower() in low], [w for w in words if w.lower() not in low]
        lines = ["names, numbers and words of the summary that the page's text has:", "  " + ", ".join(have)]
        if not_there:
            lines += ["", "Belltower's own words:", "  " + ", ".join(not_there)]
    else:  # Federal Register and Wikinews: the text itself may be copied
        text = [l.rstrip() for l in seen.replace("\r", "").split("\n")]
        first = next(l for l in record["body"].split("\n") if l.strip())[:24]
        at = next((i for i, l in enumerate(text) if first in l), 0)
        lines = ["the page's text, from the same line:", ""] + text[at:at + 30]
        facts = facts[:1]
    return [f"{k}: {v}" for k, v in facts if v] + [""] + lines


def draw(rid, raw_dir):
    seeds = [load(os.path.join("flat", n)) for n in sorted(os.listdir(os.path.join(HERE, "flat")))]
    seed_name, record = next((n, r) for n, s in zip(sorted(os.listdir(os.path.join(HERE, "flat"))), seeds) for k in ("revisions", "sources", "areas") for r in s[k] if r["id"] == rid)
    label, saved = load("labels.json")[rid], load("pages.json")["pages"]
    page = saved[label.get("named_on", rid)]
    path = os.path.join(raw_dir, page["file"])
    if hashlib.sha256(open(path, "rb").read()).hexdigest() != label["page_sha256"]:
        raise SystemExit(f"{rid}: the saved page is not the one in its label")
    left = left_side(rid, record, page, *page_text(path))
    shown = {k: (v if not (k == "body" and len(v) > 900) else v[:900] + " ...") for k, v in record.items()}
    right = json.dumps(shown, indent=1, ensure_ascii=False).replace("\\n", "\n   ").split("\n")
    right += ["", "label: " + label["label"] + (f" ({', '.join(label['fields'])}: {label['reason']})" if label.get("fields") else "")]
    wrap = lambda rows, w: [s for r in rows for s in (textwrap.wrap(r, w, subsequent_indent="    ", break_on_hyphens=False) or [""])]
    head = wrap(["Saved page: " + page["url"], f"saved {page['saved_at']}, SHA-256 {page['sha256'][:32]}..."], 88)
    head2 = wrap([f"Stored record: {seed_name}, {rid}", "the App's own filing: kind, received_at, topics, area_ids, priority" if "headline" in record else "the App's own filing: " + ("kind, license" if "kind" in record else "level, parent_id")], 88)
    left, right = wrap(left, 88), wrap(right, 88)
    width, line, top = 1560, 19, 52
    n = max(len(head), len(head2))
    im = Image.new("RGB", (width, top + line * (n + 1 + max(len(left), len(right))) + 24), "white")
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, width, 36], fill="#1d3d5c")
    d.text((16, 9), f"{rid}: the saved page beside the stored record", font=BOLD, fill="white")
    for x, h, rows in ((16, head, left), (width // 2 + 12, head2, right)):
        y = top
        for s in h:
            d.text((x, y), s, font=MONO, fill="#555555")
            y += line
        y = top + line * (n + 1)
        for s in rows:
            d.text((x, y), s, font=MONO, fill="#111111")
            y += line
    d.line([(width // 2, 44), (width // 2, im.height - 12)], fill="#c9d3dc", width=2)
    out = os.path.join(HERE, "examples", rid + ".png")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.quantize(32).save(out, optimize=True)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--ids", nargs="*")
    a = ap.parse_args()
    ids = a.ids
    if not ids:
        report = open(os.path.join(HERE, "real-data-report.md"), encoding="utf-8").read()
        ids = [i.strip() for l in report.split("## Examples", 1)[1].split("\n## ", 1)[0].splitlines() if l.startswith("- ") for i in l.split(": ", 1)[1].split(",")]
    for rid in ids:
        print(draw(rid, a.raw))


if __name__ == "__main__":
    main()
