#!/usr/bin/env python3
"""Draw side-by-side data examples for the records drawn by check_real_data.py.

Left: the public-source facts (raw pages stay local; only the page
hash and the facts used are shown). Right: the stored seed record.
"""
import json, os, textwrap
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DRAWN = ['menu-032', 'menu-027', 'menu-020']  # drawn by check_real_data.py from labels hash
seed = json.load(open(os.path.join(ROOT, 'dataset/seeds/littlenest-centre.json')))
labels = json.load(open(os.path.join(ROOT, 'evidence/data/labels.json')))
manifest = json.load(open(os.path.join(ROOT, 'assets/pictures-manifest.json')))
pics = {p['photo_id']: p for p in manifest['pictures']}
def font(size, bold=False):
    name = 'DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'
    for base in ('/usr/share/fonts/truetype/dejavu/', '/usr/share/fonts/'):
        p = base + name
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
def wrap(draw, text, f, width):
    lines = []
    for para in text.split('\n'):
        lines += textwrap.wrap(para, width=max(10, int(width / (f.size * 0.52)))) or ['']
    return lines
for rid in DRAWN:
    rec = next(r for r in seed['menu_items'] if r['id'] == rid)
    lab = labels[rid]
    img = Image.new('RGB', (1200, 640), '#f7f5fb')
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 1200, 64], fill='#6d28d9')
    d.text((24, 18), f'Data example {rid}: public source beside seed record', fill='white', font=font(24, True))
    for x, title in ((24, 'Public source (raw page stays local)'), (624, 'Seed record')):
        d.rounded_rectangle([x, 88, x + 552, 616], radius=14, fill='white', outline='#e4e7ec')
        d.text((x + 20, 108), title, fill='#4c1d95', font=font(20, True))
    left = (f"Source: usda-cacfp-menu\n"
            f"Page: mybrightwheel.com/menu-planning-software/\n"
            f"Collected: {lab['collected_at']}\n"
            f"Page SHA-256: {lab['page_sha256'][:16]}…\n\n"
            f"The page describes a centralised food-item library\n"
            f"pre-loaded with USDA items and CACFP guardrails /\n"
            f"meal components.\n\n"
            f"Fact used: {rec['name']} is a USDA food item in the\n"
            f"CACFP component '{rec['cacfp_component']}'.\n\n"
            f"Changed/invented fields: {', '.join(lab['fields']) or 'none'}\n"
            f"Label: {lab['label']}")
    y = 148
    for line in left.split('\n'):
        d.text((44, y), line, fill='#1f2430', font=font(17)); y += 25
    right = [f"id: {rec['id']}", f"name: {rec['name']}",
             f"cacfp_component: {rec['cacfp_component']}",
             f"allergens: {', '.join(rec['allergens']) or 'none'}",
             f"photo_id: {rec.get('photo_id') or 'none'}",
             f"provenance: {rec['provenance']}",
             f"invented_fields: {', '.join(rec['invented_fields']) or 'none'}"]
    y = 148
    for line in right:
        d.text((644, y), line, fill='#1f2430', font=font(18)); y += 28
    pic = pics.get(rec.get('photo_id') or '')
    if pic:
        photo = Image.open(os.path.join(ROOT, pic['file'])).convert('RGB')
        photo.thumbnail((500, 250))
        img.paste(photo, (644, y + 12))
        d.text((644, y + 24 + photo.height), pic['credit'], fill='#667085', font=font(14))
    else:
        d.text((644, y + 16), 'No feed photograph for this menu item;', fill='#667085', font=font(16))
        d.text((644, y + 42), 'the record names the food and component only.', fill='#667085', font=font(16))
    out = os.path.join(ROOT, 'evidence/data/examples', rid + '.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out)
    print('wrote', out)
