#!/usr/bin/env python3
"""Step 4 of the catalogue: turn the downloaded originals into page pictures.

usage: python -I pictures.py PICTURES.json ORIG_DIR OUT_DIR
Every picture is trimmed of its plain white border, scaled to at most 520 px and saved as WebP. The SHA-256 of
the original and of the result are written back to PICTURES.json, so each file can be traced to its source.
"""
import hashlib, json, os, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageChops

meta, orig, out = sys.argv[1:4]
MAX = 520


def one(p):
    src = os.path.join(orig, p['image_id'] + '.jpg')
    raw = open(src, 'rb').read()
    im = Image.open(src).convert('RGB')
    box = ImageChops.difference(im, Image.new('RGB', im.size, (255, 255, 255))).convert('L').point(lambda v: 255 if v > 12 else 0).getbbox()
    if box:
        pad = round(max(im.size) * 0.02)
        im = im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad)))
    im.thumbnail((MAX, MAX), Image.LANCZOS)
    dst = os.path.join(out, p['file'])
    im.save(dst, 'WEBP', quality=60, method=6)
    data = open(dst, 'rb').read()
    return dict(p, width=im.width, height=im.height, bytes=len(data), source_sha256=hashlib.sha256(raw).hexdigest(), sha256=hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    os.makedirs(out, exist_ok=True)
    rows = json.load(open(meta))
    want = {p['file'] for p in rows}
    for f in os.listdir(out):
        if f.endswith('.webp') and f not in want:
            os.remove(os.path.join(out, f))
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(one, rows, chunksize=16))
    json.dump(rows, open(meta, 'w'), ensure_ascii=False, indent=1)
    print(len(rows), 'pictures', round(sum(r['bytes'] for r in rows) / 1e6, 1), 'MB')
