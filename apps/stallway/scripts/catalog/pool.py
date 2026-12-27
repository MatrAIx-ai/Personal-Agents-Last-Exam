"""Keeps the priced records of the kinds of product we sell from one category file of Amazon Reviews 2023.

    curl -sSL [-r 0-LAST_BYTE] <raw/meta_categories/meta_CATEGORY.jsonl> | python3 -I pool.py CATEGORY > pool/NAME.jsonl

A record is kept when its price is above $5 and below $6,000, it has 10 ratings or more, and its title names one of the
kinds. One row: [parent_asin, title, price, store, average rating, number of ratings, last levels of the category, file]."""
import json, re, sys

KINDS = re.compile(r'\b(sofa|couch|loveseat|sectional|chair|recliner|ottoman|pouf|stool|table|nightstand|desk|bookcase|shelf|shelves|cabinet|dresser|console|headboard|bed|lamp|sconce|pendant|chandelier|light|rug|wall art|print|canvas|mirror|clock|vase|planter|pillow|throw|blanket|sheet|sheets|duvet|quilt|coverlet|sham|towel|towels|cushion|bench|umbrella|patio|sandal|boot|bootie|pump|flat|loafer|sneaker|oxford|espadrille|mule|slipper|wedge|heel|shoe|tote|handbag|satchel|crossbody|bag|ring|band|earring|earrings|necklace|bracelet|bangle|stud|studs|hoop)s?\b', re.I)
category = sys.argv[1]; read = kept = 0
for line in sys.stdin.buffer:
    read += 1
    if b'"price": null' in line or b'"price": "None"' in line: continue
    try: d = json.loads(line); price = float(str(d.get('price')).replace(',', ''))
    except ValueError: continue
    title = d.get('title') or ''
    if not 5 < price < 6000 or (d.get('rating_number') or 0) < 10 or not KINDS.search(title): continue
    kept += 1; print(json.dumps([d['parent_asin'], title[:220], price, d.get('store'), d.get('average_rating'), d.get('rating_number'), (d.get('categories') or [])[-3:], category]))
print(category, read, kept, file=sys.stderr)
