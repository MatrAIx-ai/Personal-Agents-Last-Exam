"""Keeps the records of our own products and brands from one category file of Amazon Reviews 2023.

    curl -sSL <raw/meta_categories/meta_CATEGORY.jsonl> | python3 -I listings.py products.json CATEGORY > listings/CATEGORY.jsonl

A record is kept when its parent_asin is one of our item IDs, when its store or its brand is one of our brands, or when
its title begins with "Amazon Brand". Pictures and videos are left out; the category is added as _cat."""
import json, sys

products, category = sys.argv[1:3]
rows = [r for p in json.load(open(products)) for r in p['rows']]
ids, brands = {r['item_id'] for r in rows}, {r['brand'].strip().lower() for r in rows if r.get('brand')}
clean = lambda v: str(v or '').strip().lower()
read = kept = 0
for line in sys.stdin.buffer:
    read += 1
    try: d = json.loads(line)
    except ValueError: continue
    details = d.get('details') if isinstance(d.get('details'), dict) else {}
    if d.get('parent_asin') in ids or clean(d.get('store')) in brands or clean(details.get('Brand')) in brands or clean(d.get('title')).startswith('amazon brand'):
        kept += 1; d.pop('images', None); d.pop('videos', None); d['_cat'] = category; print(json.dumps(d))
print(category, read, kept, file=sys.stderr)
