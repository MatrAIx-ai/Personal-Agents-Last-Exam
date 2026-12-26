#!/usr/bin/env python3
"""Side-by-side examples for the records check_real_data.py draws (rule 12):
the saved reference page (a real screenshot captured 2026-12-22, passed in)
beside the stored seed record.

Usage: python3 make-examples.py <page-screenshot.jpg> <source-url> <record-id> [...]
The screenshot must be an actual capture of the reference page that shows
the record's published facts — not typed text.
"""
import json, os, sys, textwrap
from PIL import Image, ImageDraw
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
seed = json.load(open(os.path.join(ROOT, 'dataset/seeds/gym-001.json')))
by_id = {r['id']: r for coll in seed.values() if isinstance(coll, list) for r in coll}
shot_path, source_url, record_ids = sys.argv[1], sys.argv[2], sys.argv[3:]
shot = Image.open(shot_path).convert('RGB')
shot = shot.resize((900, int(shot.height * 900 / shot.width)))
for rid in record_ids:
    record = by_id[rid]
    lines = []
    for line in json.dumps(record, indent=1).splitlines():
        lines.extend(textwrap.wrap(line, 58) or [''])
    height = max(shot.height + 64, 90 + 22 * len(lines))
    img = Image.new('RGB', (1600, height), 'white')
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 900, 56], fill='#10222e')
    d.text((20, 14), 'SAVED REFERENCE PAGE (captured 2026-12-22)', fill='white')
    d.text((20, 34), source_url, fill='#f5c518')
    img.paste(shot, (0, 56))
    d.rectangle([900, 0, 1600, 56], fill='#0d5c63')
    d.text((924, 20), 'STORED RECORD ' + rid, fill='white')
    y = 76
    for line in lines:
        d.text((924, y), line, fill='black'); y += 22
    out = os.path.join(ROOT, 'evidence/data/examples', rid + '.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out, optimize=True)
    print(out)
