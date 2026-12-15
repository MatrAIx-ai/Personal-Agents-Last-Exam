#!/usr/bin/env python3
"""Read the facts of a few real, publicly listed courses from saved pages.

    python3 dev/collect-public-courses.py --raw FOLDER          write data/public-courses/ and the labels
    python3 dev/collect-public-courses.py --raw FOLDER --check  compare only; exit 1 on a difference

FOLDER holds three result pages of the UC Berkeley class search (Spring 2026: Computer Science, Mathematics,
Statistics), each saved by hand from Chrome ("Webpage, Complete", .html, or "Webpage, Single File", .mhtml). This
script opens no connection; the site answers plain scripted requests with 403. The saved pages stay on the
contributor's machine; the package holds their SHA-256.

Kept of each chosen course: its code, title, units, and for every lecture on the page its label, days, hours and
the address of its own page. Read but never written: nothing else. Instructors, rooms, class numbers, seats,
descriptions and pictures are left out; instructors and class numbers go only to parsed.jsonl, beside the saved
pages, so that the repository's check can search the package for them.

Standard library only. Nothing at run time uses this script.
"""
import argparse, email, email.policy, hashlib, json, re, sys
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, urljoin, urlsplit
from zoneinfo import ZoneInfo

PKG = Path(__file__).resolve().parent.parent
SITE = "https://classes.berkeley.edu"
TERM_ID, TERM = "8576", "Spring 2026"
# The subject's ID on the site, our name for the source, and the courses kept: five each, chosen by hand from the
# first result page, core courses with a fixed meeting time and every lecture the search lists for them.
SUBJECTS = {
    "5582": ("Computer Science", "berkeley-classes-2026-spring-compsci", ["COMPSCI 61A", "COMPSCI 61B", "COMPSCI 61C", "COMPSCI 70", "COMPSCI 170"]),
    "5370": ("Mathematics", "berkeley-classes-2026-spring-math", ["MATH 51", "MATH 52", "MATH 53", "MATH 54", "MATH 55"]),
    "5387": ("Statistics", "berkeley-classes-2026-spring-stat", ["STAT 20", "STAT 133", "STAT 134", "STAT 135", "STAT 150"]),
}
DAYS = {"Mo": "MON", "Tu": "TUE", "We": "WED", "Th": "THU", "Fr": "FRI", "Sa": "SAT", "Su": "SUN"}
VOID = {"img", "br", "hr", "input", "meta", "link", "source", "path", "area", "col", "wbr"}


class Node:
    def __init__(self, tag, attrs):
        self.tag, self.attrs, self.children = tag, dict(attrs), []

    def classes(self):
        return (self.attrs.get("class") or "").split()

    def walk(self):
        for child in self.children:
            if isinstance(child, Node):
                yield child
                yield from child.walk()

    def find(self, cls):
        return [n for n in self.walk() if cls in n.classes()]

    def text(self):
        if self.tag in ("svg", "script", "style"):
            return ""
        return re.sub(r"\s+", " ", "".join(c if isinstance(c, str) else c.text() for c in self.children)).strip() \
            if not any(isinstance(c, Node) for c in self.children) \
            else re.sub(r"\s+", " ", " ".join(c if isinstance(c, str) else c.text() for c in self.children)).strip()


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", [])
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)
        if tag not in VOID:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].children.append(Node(tag, attrs))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def saved_page(path):
    """The address, the time of saving and the HTML of one saved page. An .mhtml file states both itself; an .html
    file states its address in Chrome's "saved from url" comment, and its time is when the file was written."""
    tree = Tree()
    if path.suffix == ".html":
        text = path.read_text("utf-8")
        mark = re.search(r"<!-- saved from url=\((\d+)\)(\S+) -->", text[:2000])
        if not mark or len(mark.group(2)) != int(mark.group(1)):
            raise SystemExit(f"{path.name}: no address in it; save the page again from Chrome")
        tree.feed(text)
        stamp = datetime.fromtimestamp(path.stat().st_mtime, ZoneInfo("America/Toronto"))
        return mark.group(2), stamp.replace(microsecond=0).isoformat(), tree.root
    message = email.message_from_bytes(path.read_bytes(), policy=email.policy.default)
    url, saved = message.get("Snapshot-Content-Location"), message.get("Date")
    if not url or not saved:
        raise SystemExit(f"{path.name}: not a page saved as a single file (.mhtml)")
    html = next((p for p in message.walk() if p.get_content_type() == "text/html"), None)
    tree.feed(html.get_payload(decode=True).decode(html.get_content_charset() or "utf-8", "replace"))
    stamp = parsedate_to_datetime(saved)
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=timezone.utc)
    return url.strip(), stamp.astimezone(ZoneInfo("America/Toronto")).replace(microsecond=0).isoformat(), tree.root


def clock(text):
    hour, minute, half = re.fullmatch(r"(\d{1,2}):(\d\d) (am|pm)", text.strip().lower()).groups()
    return f"{int(hour) % 12 + (12 if half == 'pm' else 0):02d}:{minute}"


def rows(root):
    for article in root.find("st"):
        if article.tag != "article":
            continue
        one = lambda cls: next(iter(n.text() for n in article.find(cls)), "")
        link = next(n for n in article.find("st--section-name-wraper")[0].walk() if n.tag == "a")
        code = next(n.text() for n in link.walk() if "st--section-name" in n.classes())
        kind = next(n.text() for n in link.walk() if "st--section-code" in n.classes())
        number = [n.text() for n in link.walk() if "st--section-count" in n.classes()][-1]
        meetings = []
        for m in article.find("st--meeting-details"):
            days, hours = (next(iter(n.text() for n in m.find(c)), "") for c in ("st--meeting-days", "st--meeting-time"))
            if days and hours:
                start, end = hours.split(" - ")
                meetings.append({"days": [DAYS[d.strip()] for d in days.split(",")], "start": clock(start), "end": clock(end)})
        yield {"term": one("st--term-year"), "code": code, "label": f"{kind} {number}", "kind": kind,
               "title": article.find("st--title")[0].text(), "units": one("st--details-unit").replace("Units:", "").strip(),
               "meetings": meetings, "url": urljoin(SITE, link.attrs["href"]),
               "instructors": [x.strip() for x in one("st--instructors").split(",") if x.strip()],
               "class_number": one("st--section-number").lstrip("#").strip()}


def declared(sources):
    """contribution/dataset.json with one collected source a page. The site states no licence, so reuse is left to review."""
    manifest = json.loads((PKG / "contribution/dataset.json").read_text("utf-8"))
    names = {source_id: subject for subject, source_id, _ in SUBJECTS.values()}
    manifest["sources"] = [s for s in manifest["sources"] if s["source_id"] not in names] + [{
        "source_id": s["source_id"], "kind": "collected",
        "description": f"Public result page of the UC Berkeley class search, {TERM}, {names[s['source_id']]}. Five courses were read from it: code, title, units, and each lecture's "
                       "days, hours and address. No description, instructor, room, seat count or picture was taken. The records are in data/public-courses/ and in no seed.",
        "uri": s["uri"], "license": "None stated by the source. Its pages carry a copyright notice of the UC Regents with all rights reserved; only facts are kept, and each links to its page.",
        "usage": "review_required",
        "collection": {"method": "Page opened and saved by hand from a browser; read offline by dev/collect-public-courses.py. No data came from a scripted request or a crawler.", "collected_at": s["collected_at"]},
        "generation": None} for s in sources]
    return json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--raw", required=True, type=Path, help="folder with the three saved pages; it stays on this machine")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()

    pages = {}
    for path in sorted(p for p in a.raw.iterdir() if p.suffix in (".html", ".mhtml", ".mht")):
        url, saved, root = saved_page(path)
        filters = dict(v.split(":", 1) for k, v in parse_qsl(urlsplit(url).query) if k.startswith("f[") and ":" in v)
        if urlsplit(url).hostname != "classes.berkeley.edu" or filters.get("term") != TERM_ID or filters.get("subject_area") not in SUBJECTS:
            raise SystemExit(f"{path.name}: not one of the three result pages ({url})")
        pages[filters["subject_area"]] = (path, url, saved, root)
    missing = [SUBJECTS[s][0] for s in SUBJECTS if s not in pages]
    if missing:
        raise SystemExit("No saved page for: " + ", ".join(missing))

    courses, links, labels, parsed, sources = [], {}, {}, [], []
    for subject_id, (subject, source_id, chosen) in SUBJECTS.items():
        path, url, saved, root = pages[subject_id]
        digest, found = hashlib.sha256(path.read_bytes()).hexdigest(), list(rows(root))
        if not found or any(r["term"] != TERM for r in found):
            raise SystemExit(f"{path.name}: no {TERM} classes on it")
        shown = re.search(r"Search found (\d+) items", root.text())
        sources.append({"source_id": source_id, "uri": url, "collected_at": saved, "page_sha256": digest, "items_on_site": int(shown.group(1)) if shown else None})
        by_code = {}
        for r in found:
            by_code.setdefault(r["code"], []).append(r)
        for code, sections in by_code.items():
            parsed.append({"kind": "public_courses", "source_id": source_id, "collected_at": saved, "page": path.name, "date": None,
                           "fields": {"subject": subject, "code": code, "title": sections[0]["title"], "units": sections[0]["units"],
                                      "instructors": [i for s in sections for i in s["instructors"]], "class_numbers": [s["class_number"] for s in sections],
                                      "urls": [s["url"] for s in sections]}})
        for code in chosen:
            lectures = [s for s in by_code.get(code, []) if s["kind"] == "LEC"]
            if not lectures or len({(s["title"], s["units"]) for s in lectures}) != 1 or not all(s["meetings"] for s in lectures):
                raise SystemExit(f"{code}: its lectures are missing, differ in title or units, or have no meeting time")
            record = "pub-" + re.sub(r"[^a-z0-9]+", "-", code.lower())
            courses.append({"id": record, "subject": subject, "code": code, "title": lectures[0]["title"], "units": int(lectures[0]["units"]),
                            "lectures": [{"label": s["label"], "meetings": s["meetings"]} for s in lectures]})
            links[record] = {s["label"]: s["url"] for s in lectures}
            labels[record] = {"label": "real", "source_id": source_id, "collected_at": saved, "page_sha256": digest}

    line = lambda value: json.dumps(value, ensure_ascii=False)
    body = lambda items: "{\n" + ",\n".join(f"  {line(k)}: {line(v)}" for k, v in items) + "\n}\n"
    outputs = {
        "data/public-courses/courses.json": "{\n" + ",\n".join(f"  {line(k)}: {line(v)}" for k, v in [
            ("description", "Facts of fifteen real, publicly listed courses of one term, for reference only. They belong to the institution named here, not to the fictional university of this App, and cannot be registered for in it."),
            ("institution", "University of California, Berkeley"), ("term", TERM), ("collected_on", max(s["collected_at"] for s in sources)[:10])])
            + ",\n  \"courses\": [\n" + ",\n".join("    " + line(c) for c in courses) + "\n  ]\n}\n",
        "data/public-courses/links.json": body(links.items()),
        "data/public-courses/sources.json": json.dumps(sources, indent=2, ensure_ascii=False) + "\n",
        "evidence/data/labels.json": body(labels.items()),
        "contribution/dataset.json": declared(sources),
    }
    # The site's own count for the same three searches, as the saved pages state it. It counts sections, not courses.
    manifest_path = PKG / "evidence/data/real-data.json"
    manifest = json.loads(manifest_path.read_text("utf-8"))
    manifest["product_counts"] = [{"kind": "public_courses", "query": f"{TERM}, " + " + ".join(v[0] for v in SUBJECTS.values()) + "; the site counts sections, this catalog courses",
                                   "count": sum(s["items_on_site"] for s in sources), "captured": max(s["collected_at"] for s in sources)[:10]}]
    outputs["evidence/data/real-data.json"] = json.dumps(manifest, indent=2, ensure_ascii=False)
    changed = [name for name, text in outputs.items() if not (PKG / name).exists() or (PKG / name).read_text("utf-8") != text]
    if a.check:
        print("Differs from the saved pages: " + ", ".join(changed) if changed else "The public courses match the saved pages.")
        return 1 if changed else 0
    for name, text in outputs.items():
        (PKG / name).parent.mkdir(parents=True, exist_ok=True)
        (PKG / name).write_text(text, "utf-8")
    (a.raw / "parsed.jsonl").write_text("".join(line(p) + "\n" for p in parsed), "utf-8")
    print(f"Wrote {len(courses)} courses, {sum(len(c['lectures']) for c in courses)} lectures; {len(parsed)} courses read from {len(pages)} saved pages.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
