#!/usr/bin/env python3
"""Load the photographs in the collector's own saved listing pages into gui/web/photos-local/.

    python3 -I apps/lintel/scripts/local-photos.py <folder of saved .mhtml pages> [--count]

The photographs belong to the listings' owners. The folder is in .gitignore: nothing it holds is
committed, and the App runs without it. A photo is used only when the page ties it to a listing of
data/catalog.json: it is inside that listing's results card, or in the gallery at the top of that
listing's own page. --count only reports what the pages hold.
"""
import collections, email, hashlib, html, json, pathlib, re, shutil, sys

APP = pathlib.Path(__file__).resolve().parent.parent
OUT = APP / "gui/web/photos-local"
EXT = {"image/jpeg": ".jpg", "image/webp": ".webp", "image/png": ".png"}
PHOTO = re.compile(r'<img[^>]*?src="(https://photos\.zillowstatic\.com/fp/([0-9a-f]{32})[^"]*)"')
MOST = 8                                                # per building


def key(listing):
    return (listing["building"] or "") + "|" + re.sub(r",? (?:Unit |Apt |#)[^,]+", "", listing["address"], count=1)


def path_of(url):
    return re.sub(r"^https://www\.zillow\.com", "", (url or "").split("?")[0]).rstrip("/")


def read(page):
    message, body, images = email.message_from_bytes(page.read_bytes()), "", {}
    for part in message.walk():
        kind, where = part.get_content_type(), part.get("Content-Location", "")
        if kind == "text/html" and not body:
            body = part.get_payload(decode=True).decode("utf-8", "replace")
        elif kind in EXT and "photos.zillowstatic.com/fp/" in where:
            images[where] = (kind, part)
    return path_of(message.get("Snapshot-Content-Location")), body, images


def main():
    source, count = pathlib.Path(sys.argv[1]).expanduser(), "--count" in sys.argv
    catalog = json.loads((APP / "data/catalog.json").read_text())
    known, city_of = {}, {}
    for city, c in catalog["cities"].items():
        for l in c["listings"]:
            city_of[key(l)] = city
            if l["url"]:
                known[path_of(l["url"])] = l
    found = collections.defaultdict(dict)               # building -> photo hash -> (kind, bytes, page address)
    for page in sorted(source.rglob("*.mhtml")):
        address, body, images = read(page)
        pieces = []
        start = body.find('aria-label="Search results"')
        if start >= 0:
            for item in re.split(r'<li data-c11n-component="List.Item"', body[start:])[1:]:
                hrefs = [path_of(html.unescape(x)) for x in re.findall(r'href="([^"]+)"', item)]
                listing = next((known[x] for x in hrefs if x in known), None)
                if listing:
                    pieces.append((listing, item))
        elif address in known:
            top = body.find("Available units")           # the gallery is above the section tabs; other homes come after
            pieces.append((known[address], body[:top] if top > 0 else ""))
        for listing, piece in pieces:
            shots = PHOTO.findall(piece)
            if start >= 0 and len(shots) > 2:           # a card's carousel holds its last picture first, then the cover
                shots = shots[1:] + shots[:1]
            for src, digest in shots:
                src = html.unescape(src)
                if src not in images:
                    continue
                kind, part = images[src]
                data = part.get_payload(decode=True)
                old = found[key(listing)].get(digest)
                if len(data) > 4000 and (old is None or len(data) > len(old[1])):
                    found[key(listing)][digest] = (kind, data, listing["url"])
    index, size = {}, 0
    if not count:
        shutil.rmtree(OUT, ignore_errors=True)
        OUT.mkdir(parents=True)
    for building, photos in sorted(found.items()):
        rows = []
        for digest, (kind, data, url) in list(photos.items())[:MOST]:
            name = digest + EXT[kind]
            size += len(data)
            if not count:
                (OUT / name).write_bytes(data)
            rows.append({"file": name, "title": building.split("|")[0] or building.split("|")[1], "author": None,
                         "license": "from the Zillow listing, all rights reserved", "license_url": None, "source": url})
        if rows:
            index[building] = rows
    if not count:
        (OUT / "index.json").write_text(json.dumps(index, indent=1))
    have, all_ = collections.Counter(city_of[b] for b in index), collections.Counter(city_of.values())
    for city in all_:
        print(f"{city}: {have[city]} of {all_[city]} buildings have a photo")
    print(f"{sum(map(len, index.values()))} photos, {size / 1e6:.1f} MB")


main()
