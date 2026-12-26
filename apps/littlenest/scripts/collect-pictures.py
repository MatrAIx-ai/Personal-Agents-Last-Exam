#!/usr/bin/env python3
"""Collect the 48 redistributable feed photographs from Wikimedia Commons.

Only CC0 / CC BY / CC BY-SA / public-domain photographs are taken, each
matched to the meal or activity its feed record names, credited in
assets/pictures-manifest.json and on the page. No identifiable child
photograph is used. Run from apps/littlenest:

  python3 scripts/collect-pictures.py [slug ...]

With no arguments all 48 are (re)collected; named slugs only those.
PICK overrides the ranked candidate index for a slug after visual
inspection of the montage this script writes to the local folder.
"""
import hashlib, html, io, json, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'PALE-LittleNest/1.0 (feed picture collection)'}
# slug, kind, label shown in feed, Commons categories to try
SUBJECTS = [
 ('apple','meal','Apple slices',['Category:Red apples','Category:Apples']),
 ('banana','meal','Banana',['Category:Bananas']),
 ('strawberries','meal','Strawberries',['Category:Strawberries']),
 ('blueberries','meal','Blueberries',['Category:Blueberries']),
 ('orange','meal','Orange wedges',['Category:Oranges','Category:Citrus']),
 ('carrots','meal','Carrot sticks',['Category:Carrots']),
 ('broccoli','meal','Broccoli',['Category:Broccoli']),
 ('cucumber','meal','Cucumber slices',['Category:Cucumber slices','Category:Cucumbers']),
 ('cheese','meal','Cheese cubes',['Category:Cheddar cheese','Category:Cheese']),
 ('bread','meal','Whole-grain bread',['Category:Bread']),
 ('pasta','meal','Pasta',['Category:Pasta dishes','Category:Pasta']),
 ('rice','meal','Rice bowl',['Category:Cooked rice','Category:Rice dishes']),
 ('oatmeal','meal','Oatmeal',['Category:Oatmeal','Category:Porridge']),
 ('yogurt','meal','Yogurt cup',['Category:Yoghurt','Category:Yogurt']),
 ('milk','meal','Milk',['Category:Milk in glasses','Category:Milk']),
 ('scrambled-eggs','meal','Scrambled eggs',['Category:Scrambled eggs']),
 ('pancakes','meal','Pancakes',['Category:Pancakes']),
 ('soup','meal','Vegetable soup',['Category:Vegetable soups','Category:Soups']),
 ('salad','meal','Garden salad',['Category:Salads']),
 ('potatoes','meal','Roast potatoes',['Category:Mashed potatoes','Category:Baked potatoes','Category:Potato dishes']),
 ('corn','meal','Corn on the cob',['Category:Corn on the cob','Category:Maize']),
 ('peas','meal','Peas',['Category:Green peas','Category:Peas']),
 ('muffins','meal','Blueberry muffins',['Category:Muffins']),
 ('melon','meal','Melon cubes',['Category:Cantaloupe','Category:Watermelons','Category:Melons']),
 ('wooden-blocks','activity','Wooden blocks',['Category:Wooden toy blocks','Category:Toy blocks']),
 ('paint-pots','activity','Paint pots',['Category:Watercolor paints','Category:Paint','Category:Finger painting']),
 ('crayons','activity','Crayons',['Category:Crayons','Category:Colored pencils']),
 ('picture-books','activity','Picture books',['Category:Children\'s books','Category:Books']),
 ('slide','activity','Playground slide',['Category:Playground equipment','Category:Slides (playground)']),
 ('swing','activity','Swings',['Category:Swings']),
 ('sandbox','activity','Sandbox',['Category:Sandboxes','Category:Sandpits']),
 ('watering-garden','activity','Watering the garden',['Category:Watering cans','Category:Gardening']),
 ('bubbles','activity','Bubbles',['Category:Soap bubbles']),
 ('xylophone','activity','Xylophone',['Category:Xylophones']),
 ('play-dough','activity','Play dough',['Category:Play-Doh','Category:Plasticine']),
 ('puzzle','activity','Jigsaw puzzle',['Category:Jigsaw puzzles','Category:Puzzles']),
 ('tricycle','activity','Tricycle',['Category:Children\'s tricycles','Category:Tricycles']),
 ('balls','activity','Play balls',['Category:Playground balls','Category:Balls']),
 ('chalk','activity','Sidewalk chalk',['Category:Sidewalk chalk','Category:Chalk art','Category:Chalk']),
 ('autumn-leaves','activity','Autumn leaves',['Category:Fallen leaves','Category:Autumn foliage','Category:Autumn leaves']),
 ('toy-train','activity','Toy train',['Category:Toy trains']),
 ('counting-beads','activity','Counting beads',['Category:Abacus','Category:Abacuses']),
 ('drum','activity','Hand drum',['Category:Djembe','Category:Tambourines','Category:Hand drums']),
 ('kite','activity','Kite flying',['Category:Kite flying','Category:Kites']),
 ('seashells','activity','Seashells',['Category:Shells','Category:Seashells']),
 ('pinecones','activity','Pine cones',['Category:Pinecones','Category:Conifer cones']),
 ('magnifying-glass','activity','Magnifying glass',['Category:Magnifying glasses']),
 ('planting-seeds','activity','Planting seeds',['Category:Seedlings','Category:Sowing']),
]
PICK = {'bread':5,'pasta':5,'oatmeal':6,'yogurt':3,'milk':5,'scrambled-eggs':5,'soup':5,
 'corn':3,'melon':2,'paint-pots':5,'crayons':3,'slide':4,'watering-garden':2,'bubbles':1,
 'xylophone':2,'puzzle':1,'tricycle':5,'balls':1,'chalk':7,'counting-beads':2,
 'planting-seeds':5,'cheese':6,'sandbox':2}  # after visual inspection of candidates
OK_LICENSE = re.compile(r'^(CC0|CC BY(?!-NC|-ND)|Public domain|PD)', re.I)
AVOID = re.compile(r'museum|postcard|poster|diagram|drawing|illustration|painting|statue|memorial|'
                   r'wiki|logo|map\b|advert|label|packaging|box\b|can\b|tin\b|bottle|jar\b|'
                   r'18\d\d|19[0-4]\d|army|navy|war\b|president|obama', re.I)

def api(params):
    req = urllib.request.Request('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params), headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def clean(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s or ''))).strip()

def candidates(slug, cats):
    out = {}
    for cat in cats:
        try:
            d = api({'action':'query','generator':'categorymembers','gcmtitle':cat,'gcmtype':'file',
                     'gcmlimit':'100','prop':'imageinfo','iiprop':'url|size|extmetadata',
                     'iiurlwidth':'640','format':'json'})
        except Exception as e:
            print(slug, cat, 'ERR', e); continue
        for p in ((d.get('query') or {}).get('pages') or {}).values():
            ii = (p.get('imageinfo') or [{}])[0]
            if not ii.get('thumburl') or not re.search(r'\.(jpg|jpeg)$', p['title'], re.I):
                continue
            if AVOID.search(p['title']):
                continue
            meta = ii.get('extmetadata') or {}
            lic = clean((meta.get('LicenseShortName') or {}).get('value', ''))
            if not OK_LICENSE.match(lic):
                continue
            w, h = ii.get('width', 0), ii.get('height', 0)
            if w < 640 or h < 400 or not (0.9 <= w / max(h, 1) <= 2.2):
                continue
            out[p['title']] = {'title': p['title'], 'thumburl': ii['thumburl'].split('?')[0],
                'source_page': ii.get('descriptionurl'), 'license': lic,
                'artist': clean((meta.get('Artist') or {}).get('value', ''))[:120] or 'Unknown',
                'width': w, 'height': h}
        time.sleep(0.3)
    words = slug.split('-')
    return sorted(out.values(), key=lambda x: (-sum(w in x['title'].lower() for w in words), len(x['title'])))

def main():
    only = sys.argv[1:]
    manifest_path = os.path.join(ROOT, 'assets/pictures-manifest.json')
    manifest = {'collected_at': '2026-12-26',
        'license_basis': 'Openly licensed photographs only (CC0 / CC BY / CC BY-SA / public domain) from Wikimedia Commons, '
                         'each matched to the meal or activity its feed record names, credited here and on the page. '
                         'No identifiable child photograph ships; no reference-product photograph is redistributed.',
        'pictures': []}
    if only and os.path.exists(manifest_path):
        manifest = json.load(open(manifest_path))
    by_slug = {p['slug']: p for p in manifest['pictures']}
    for i, (slug, kind, label, cats) in enumerate(SUBJECTS, 1):
        if only and slug not in only:
            continue
        cands = candidates(slug, cats)
        if not cands:
            print(slug, 'MISSING'); continue
        pick = cands[min(PICK.get(slug, 0), len(cands) - 1)]
        req = urllib.request.Request(pick['thumburl'], headers=UA)
        raw = urllib.request.urlopen(req, timeout=30).read()
        im = Image.open(io.BytesIO(raw)).convert('RGB')
        im.thumbnail((512, 384))
        rel = f'gui/public/pictures/pic-{i:02d}.jpg'
        path = os.path.join(ROOT, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        im.save(path, quality=72)
        data = open(path, 'rb').read()
        by_slug[slug] = {'photo_id': f'pic-{i:02d}', 'slug': slug, 'kind': kind, 'label': label,
            'file': rel, 'url_path': f'/pictures/pic-{i:02d}.jpg', 'title': pick['title'],
            'source_page': pick['source_page'], 'source_url': pick['thumburl'],
            'license': pick['license'], 'artist': pick['artist'],
            'credit': f"Photo: {pick['artist']}, {pick['license']}, via Wikimedia Commons",
            'collected_at': '2026-12-26', 'width': im.width, 'height': im.height,
            'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
        print(slug, pick['title'], pick['license'], len(data))
    manifest['pictures'] = [by_slug[s] for s, *_ in SUBJECTS if s in by_slug]
    with open(manifest_path, 'w') as f:
        json.dump(manifest, f, indent=1, ensure_ascii=False); f.write('\n')
    print(len(manifest['pictures']), 'pictures,', sum(p['bytes'] for p in manifest['pictures']), 'bytes')

if __name__ == '__main__':
    main()
