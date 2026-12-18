#!/usr/bin/env python3
"""Render side-by-side example pictures for the records check_real_data.py
draws: the published facts (business names masked) beside the stored record."""
import json, os, sys
from PIL import Image, ImageDraw
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
seed = json.load(open(os.path.join(ROOT, 'dataset/seeds/gym-001.json')))
by_id = {r['id']: r for coll in seed.values() if isinstance(coll, list) for r in coll}
PUBLISHED = [
 'Published page (names masked), collected 2026-12-17:',
 '',
 'Sq Ft of Climbing: 30,500',
 'Ft of Wall Height: 50 ft',
 'Rope Climbing Routes: 149',
 'Bouldering Problems: 129',
 '',
 'Introduction to Rope Climbing: 60 min, $30, free for members',
 'Learn to Lead: 150 min, $160, $130 for members,',
 '  needs top-rope belay certification first',
 'Monthly Recurring Membership: $110/month + initiation,',
 '  free monthly guest pass',
 'Bring a Friend Day: first Friday monthly, 6:00am-11:00pm',
]
for rid in sys.argv[1:]:
    record = by_id[rid]
    img = Image.new('RGB', (1280, 640), 'white')
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 640, 640], fill='#f2efe9')
    d.text((24, 20), 'ORIGINAL (masked)', fill='#7a1f3d')
    y = 60
    for line in PUBLISHED:
        d.text((24, y), line, fill='black'); y += 26
    d.text((664, 20), 'STORED RECORD ' + rid, fill='#7a1f3d')
    y = 60
    for line in json.dumps(record, indent=1).splitlines()[:22]:
        d.text((664, y), line[:72], fill='black'); y += 26
    out = os.path.join(ROOT, 'evidence/data/examples', rid + '.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out)
    print(out)
