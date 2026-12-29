#!/usr/bin/env python3
"""Step 3 of the catalogue: keep the reviewed products with their untouched source facts.

usage: python -I extract.py CAND.json IMAGES.csv.gz SMALL_DIR OUT_DIR URLS.txt ORIG_DIR
CAND.json comes from candidates.py. review.json (next to this file) holds what the visual review decided.
Writes OUT_DIR/products.json (source facts) and OUT_DIR/pictures.json (one row per picture), and a curl
configuration that downloads the original pictures.
"""
import csv, gzip, json, os, sys
from PIL import Image, ImageStat

cand, images_csv, small, out, urls, orig = sys.argv[1:7]
here = os.path.dirname(os.path.abspath(__file__))
review = json.load(open(os.path.join(here, 'review.json')))
images = {r['image_id']: r for r in csv.DictReader(gzip.open(images_csv, 'rt'))}


def inches(d):
    if not d:
        return None
    r = {k: round(v['normalized_value']['value'], 2) for k, v in d.items()
         if v and v.get('normalized_value', {}).get('unit') == 'inches'}
    return r or None


def pounds(w):
    for x in w or []:
        n = x.get('normalized_value') or {}
        if n.get('unit') == 'pounds':
            return round(n['value'], 2)
    return None


def flat(image_id):
    """A fabric swatch or an empty picture has almost no contrast."""
    im = Image.open(os.path.join(small, image_id + '.jpg')).convert('L')
    return ImageStat.Stat(im).stddev[0] < 14


products, pictures = [], []
for store, items in json.load(open(cand)).items():
    rv = review[store]
    for i, x in enumerate(items):
        if i in rv.get('drop', []):
            continue
        dropped = rv.get('drop_colors', {}).get(str(i), '')
        colors = [(l, c) for l, c in zip('abc', x['colors']) if l not in dropped]
        # A picture without a colour name cannot be offered next to named colours.
        if len(colors) > 1 and any(c['name'] for _, c in colors):
            colors = [(l, c) for l, c in colors if c['name']]
        if not colors:
            continue
        key = f'{store}-{i:02d}'
        shots = [(l, c['img'], c['item']) for l, c in colors]
        for l, img in zip('xy', x['extra']):
            tag = f'{i}{l}'
            if 'extras' in rv and tag not in rv['extras'] or tag in rv.get('drop_extras', []) or colors[0][0] != 'a' or flat(img):
                continue
            shots.append((l, img, colors[0][1]['item']))
            break
        for l, img, item in shots:
            m = images[img]
            pictures.append(dict(file=f'{key}-{l}.webp', key=key, slot=l, image_id=img, item_id=item, path=m['path'],
                                 source_width=int(m['width']), source_height=int(m['height'])))
        keep = {c['item'] for _, c in colors}
        rows = [dict(item_id=r['id'], name=r['raw'], brand=r['brand'], color=r['c'], size=r['size'], bullets=r['bl'],
                     material=r['mat'], style=r['st'], inches=inches(r['dim']), pounds=pounds(r['w'])) for r in x['rows']]
        # The rows of the kept colours, then the first row of every other size: enough to rebuild every fact we use.
        seen, short = set(), []
        for r in sorted(rows, key=lambda r: r['item_id'] not in keep):
            if r['item_id'] in keep or tuple(r['size']) not in seen:
                short.append(r)
            seen.add(tuple(r['size']))
        rows = short
        products.append(dict(key=key, store=store, type=x['type'], base=x['base'],
                             colors=[dict(slot=l, name=c['name'], item_id=c['item']) for l, c in colors], rows=rows))
json.dump(products, open(os.path.join(out, 'products.json'), 'w'), ensure_ascii=False, indent=1)
json.dump(pictures, open(os.path.join(out, 'pictures.json'), 'w'), ensure_ascii=False, indent=1)
with open(urls, 'w') as f:
    for p in {p['image_id']: p for p in pictures}.values():
        f.write(f'url = "https://amazon-berkeley-objects.s3.amazonaws.com/images/original/{p["path"]}"\noutput = "{orig}/{p["image_id"]}.jpg"\n')
print(len(products), 'products', len(pictures), 'pictures', len({p['store'] for p in products}), 'stores')
