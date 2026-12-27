"""Real prices and ratings for the catalogue, from the product records of Amazon Reviews 2023 (McAuley Lab).

    python3 -I prices.py products.json sizes.json listings/ pool/ out.json

listings/  records of the brands in products.json (listings.py: one JSON object a line, as published)
pool/      priced records of the same kinds of product (pool.py): [id, title, price, brand, rating, ratings, path, file]
sizes.json {key: {title, category, sizes}} as printed by build-catalog.cjs --sizes

rating: from the record of the same product: same item ID, or same brand and a title that holds every word and number
        of the product's name.
price:  "own" from such a record when it has one for the same size and number of pieces; otherwise "similar": the
        seven most alike priced records of the same kind are looked up, by category path, title words, size, metal,
        carat, leather, number of pieces and lights, and the one with the middle price is used. A larger size of one
        product costs more. Every price is therefore a price that was really asked, and its record is named."""
import collections, functools, glob, json, math, re, sys

once = functools.lru_cache(maxsize=None)

products, sizes, listings, pool, out = sys.argv[1:6]
P, S = json.load(open(products)), json.load(open(sizes))
# kind: (words of its title, last levels of its category path). A record is of a kind when both fit.
K = [
    ('umbrella', r'umbrella', r'Shade > Umbrellas$'), ('outdoor-cushion', r'cushion', r'Accessories > Cushions$'), ('adirondack', r'adirondack', r'Adirondack|Patio Seating'),
    ('sleeper', r'sleeper|sofa ?bed|futon', r'Sofas & Couches|Futon Sets|Room Furniture > Chairs'), ('sectional', r'sectional', r'Sofas|Patio Furniture Sets|Living Room Sets'), ('loveseat', r'love ?seat', r'Sofas|Loveseats'), ('sofa', r'\b(sofa|couch)\b', r'Sofas'), ('recliner', r'reclin', r'Recliners|Living Room Furniture > Chairs'),
    ('ottoman', r'ottoman|\bpouf', r'Ottomans|Poufs'), ('garden-stool', r'stool', r'Garden Stools'), ('stool', r'stool', r'Barstools|Stools & Bar'), ('bistro-set', r'bistro|\bset\b(?! of)', r'Bistro Sets'), ('dining-set', r'\bset\b(?! of)', r'(Dining|Conversation) Sets|Table & Chair Sets'), ('lounge', r'chaise|lounge', r'Lounge'),
    ('office-chair', r'(office|desk|task|computer).*chair|chair.*(office|desk)', r'Desk Chairs'), ('dining-chair', r'chairs?\b', r'Dining Room Furniture > Chairs|Patio Dining Chairs'), ('chair', r'chairs?\b|rocker|glider', r'Living Room Furniture > Chairs|Patio Seating > Chairs|Rocking Chairs'),
    ('headboard', r'headboard', r'> Headboards$'), ('nightstand', r'night ?stand|bedside table', r'Nightstands'), ('flat-sheet', r'flat sheet', r'Flat Sheets'), ('sheets', r'sheets?', r'Sheet & Pillowcase Sets'), ('sham', r'\bshams?\b', r'Pillow Shams'), ('coverlet', r'quilt|coverlet|matelass|bedspread', r'Quilts|Quilt Sets|Coverlet'), ('duvet', r'duvet', r'Duvet Covers|Duvet Cover Sets'),
    ('dresser', r'dresser|chest', r'Dressers'), ('buffet', r'buffet|sideboard|credenza', r'Buffets'), ('bookcase', r'book(case|shel)|ladder', r'Bookcases|Ladder Shelves'), ('wall-shelf', r'shel', r'Floating Shelves'), ('media', r'media|tv|television', r'Television Stands|TV & Media'), ('file-cabinet', r'fil(e|ing) cabinet', r'Cabinets'), ('cabinet', r'cabinet|chest', r'Storage Cabinets|Office Cabinets'),
    ('console', r'console', r'Console Tables'), ('coffee-table', r'coffee table|cocktail table', r'Coffee Tables'), ('side-table', r'(end|side|accent|nesting) tables?', r'End Tables|Side Tables|Nesting Tables'), ('desk', r'\bdesk\b', r'Home Office Desks'), ('dining-table', r'table', r'Dining Tables|Bistro Tables|Bar Tables'), ('table', r'\btable\b', r'Tables > '),
    ('floor-lamp', r'lamp', r'Floor Lamps'), ('table-lamp', r'lamp', r'Table Lamps|Desk Lamps'), ('vanity', r'light|lamp', r'Vanity Lights'), ('sconce', r'sconce|light|lamp', r'Lamps & Sconces|Patio Lights > Wall Lights'), ('chandelier', r'chandelier', r'Chandeliers'), ('pendant-light', r'pendant', r'Pendant Lights'), ('flush', r'flush|ceiling', r'Close To Ceiling'),
    ('bed', r'\b(day)?bed\b', r'Bases > (Beds|Bed Frames)$'), ('rug', r'\b(rugs?|runner|carpet)\b', r'Protectors > (Area Rugs|Runners)$'), ('mirror', r'mirror', r'Wall-Mounted Mirrors|Products > Mirrors'), ('clock', r'clock', r'Wall Clocks|Desk & Shelf Clocks|Mantel'), ('planter', r'planter|\bpots?\b', r'Accessories > (Planters|Pots|Hanging Planters|Vertical & Wall Planters)$'), ('vase', r'vase', r'> Vases$'), ('art', r'wall art|canvas|print\b|poster|artwork|paint', r'Posters & Prints|> Paintings'),
    ('pillow-cover', r'(cover|case)', r'Throw Pillow Covers'), ('pillow', r'pillow(?!.*(covers?|cases?)\b)', r'Throw Pillows$|Decorative Pillows$'), ('towel', r'towel', r'Towel Sets'), ('throw', r'\bthrow|blanket', r'> Throws$'),
    ('knee-boot', r'(knee|thigh|tall).*boot', r'Boots >|Fashion >|> Boots'), ('rain-boot', r'rain.*boot', r'Rain'), ('boot', r'boot(ie)?s?\b', r'Ankle & Bootie|Mid-Calf|Chukka|Chelsea|Fashion > Western|> Boots$|Shoes > Boots'), ('espadrille', r'espadrille', r'Shoes'), ('slipper', r'slipper|moccasin', r'Shoes > Slippers'), ('sandal', r'sandal|slides?\b|flip.?flop|huarache', r'Sandals'), ('loafer', r'loafer|driving|penny|boat|slip.?on', r'Shoes > Loafers'), ('oxford', r'oxford|brogue|monk|derby|lace.?up|dress shoe|leather', r'Shoes > Oxfords|Shoes > Loafers'), ('pump', r'pumps?\b|heels?\b|wedge|mule|court shoe', r'Shoes > Pumps|Mules'), ('flat', r'\bflats?\b|ballet|mary jane', r'Shoes > Flats'),
    ('clutch', r'clutch|wristlet|evening bag', r'Evening Bags|Clutches|Crossbody Bags|Wristlets'), ('bag', r'tote|satchel|crossbody|shoulder bag|handbag|hobo|bucket|\bbag\b', r'Handbags & Wallets > (Crossbody|Totes|Shoulder|Satchels|Hobo|Top-Handle)'),
    ('earrings', r'earring|\bstuds?\b|hoops?\b', r'Jewelry > Earrings'), ('necklace', r'necklace|pendant', r'Jewelry > Necklaces|Pendants'), ('bracelet', r'bracelet|bangle', r'Jewelry > Bracelets'), ('ring', r'\brings?\b|\bbands?\b', r'Jewelry > (Wedding )?Rings|Engagement|Wedding Bands')]
KINDS = [(k, re.compile(a, re.I), re.compile(b)) for k, a, b in K]
# the kinds a category of the App can have, most telling first; the last one is the fallback
ONLY = {'rugs': 'rug', 'wall-art': 'art', 'throws': 'throw', 'towels': 'towel', 'sheets': 'flat-sheet sheets', 'bedding': 'sham duvet coverlet', 'pillows': 'pillow-cover pillow', 'rings': 'ring', 'earrings': 'earrings', 'necklaces': 'necklace', 'bracelets': 'bracelet', 'bags': 'clutch bag', 'table-lamps': 'table-lamp', 'floor-lamps': 'floor-lamp', 'planters': 'planter', 'vases': 'vase', 'mirrors': 'mirror', 'clocks': 'clock',
    'ceiling-lights': 'chandelier flush pendant-light', 'wall-lights': 'vanity sconce', 'sofas': 'sleeper sectional loveseat sofa', 'chairs': 'recliner office-chair sleeper dining-chair chair', 'ottomans': 'ottoman', 'stools': 'dining-chair stool', 'beds': 'bed', 'headboards': 'headboard', 'desks': 'desk', 'tables': 'garden-stool coffee-table side-table table', 'storage': 'nightstand media buffet dresser bookcase file-cabinet console wall-shelf cabinet',
    'outdoor-cushions': 'outdoor-cushion', 'outdoor-furniture': 'umbrella adirondack bistro-set side-table sectional loveseat sofa lounge dining-chair chair dining-table table cabinet', 'womens-shoes': 'knee-boot rain-boot boot espadrille slipper sandal loafer flat pump', 'mens-shoes': 'rain-boot boot espadrille slipper sandal loafer oxford'}
SAY = {'bistro-set': r'bistro set', 'sectional': r'sectional(?!.*(chair|loveseat))', 'vanity': r'vanity', 'flush': r'flush', 'stool': '', 'dining-chair': r'(dining|side|bistro).*chair', 'side-table': r'(side|end) table', 'dresser': r'dresser|chest of drawers', 'bookcase': r'bookcase', 'wall-shelf': r'wall.*shelf|floating|hanging.*shelf', 'sleeper': r'sleeper', 'sofa': r'sofa|daybed', 'chair': r'chair', 'dining-table': r'dining table|expandable|leaf table|bar table', 'pillow-cover': r'\bcovers?$', 'garden-stool': r'garden stool',
    'cabinet': '', 'pump': '', 'oxford': '', 'pillow': '', 'coverlet': '', 'sheets': '', 'sconce': '', 'pendant-light': '', 'art': '', 'towel': '', 'throw': '', 'bag': ''}  # how the App's shorter titles say it, where that differs
def kind(t, category=None):
    """Of a product of the App (its category is known) or of any title."""
    names = ONLY[category].split() if category else [k for k, _, _ in KINDS]; words_of = {k: a for k, a, _ in KINDS}
    return next((k for k in names if (re.search(SAY[k], t, re.I) if category and k in SAY else words_of[k].search(t))), None)
kind_of = once(kind)
@once
def kinds_at(path): return [(k, a) for k, a, b in KINDS if b.search(path)] if not re.search(r"Girls|Boys|Kids|Baby|Athletic|Dance|Body Jewelry|Charms > |Work & Utility|Pets", path) else []
BAD = re.compile(r'\b(replacement|protector|slip ?covers? for|covers? for|cover only|covers? compatible|pad for|kids?|child(ren)?s?|girls?|boys?|toddler|infant|baby|doll|toy|dogs?|cats?|pets?|hardware|legs? for|lamp ?shades?( only)?$|shade for|insert only|costume|repair|kit|swatch|sample|bulbs? only|refill|parts?|mold|organizer|sticker|decal|rack for|hooks?|clips?|charm|used|wig|christmas|halloween|storage bag|tablecloth|plus size|finial|only base|shower curtain|personalized|custom(ized)?|scratch-off|puzzle|calendar|mattress|tractor|\d-in-1|for (rv|car|truck)s?|sample)\b', re.I)
# Below these a record of the kind is an accessory or a miniature, whatever its title says.
LEAST = {'sofa': 180, 'sleeper': 280, 'loveseat': 150, 'sectional': 250, 'recliner': 140, 'chair': 70, 'dining-chair': 45, 'adirondack': 50, 'lounge': 90, 'dining-set': 110, 'ottoman': 35, 'stool': 45, 'garden-stool': 50, 'bed': 100, 'headboard': 70, 'desk': 70, 'dresser': 80, 'buffet': 100, 'bookcase': 60, 'nightstand': 45, 'cabinet': 60, 'console': 60, 'media': 80, 'coffee-table': 60, 'side-table': 35, 'dining-table': 110, 'table': 35, 'mirror': 25, 'umbrella': 40, 'outdoor-cushion': 25, 'sheets': 25, 'duvet': 30, 'sham': 12, 'coverlet': 35, 'office-chair': 60, 'pillow': 8, 'rug': 15, 'planter': 12, 'chandelier': 50, 'floor-lamp': 40, 'boot': 30, 'knee-boot': 35}
STOP = set('amazon brand collection the a an and with of for in by to on from your x l h w d inch inches ct cttw set new us home decor modern room living bedroom style size color women womens men mens'.split())
words = lambda t: [w for w in re.sub(r'[^a-z0-9/]+', ' ', t.lower().replace("'", '')).split() if w not in STOP and len(w) > 1]
numbers = lambda t: re.findall(r'\d+(?:[./]\d+)?', t)  # a 3-light lamp is not the 4-light one
@once
def metal(t):
    t = t.lower()
    if re.search(r'plated|filled|over (sterling|silver)|vermeil|tone', t): return 'plated'
    m = re.search(r'\b(10|14|18)\s?k', t); return m.group(1) + 'k' if m else 'platinum' if 'platinum' in t else 'silver' if re.search('silver|925', t) else 'other'
@once
def carat(t):
    m = re.search(r'(\d+(?:\.\d+)?|\d+ \d/\d+|\d+/\d+)\s*(?:ct|cttw|carat|cttw)\b', t.lower())
    if not m or not re.search(r'diamond(?!.?cut)', t, re.I): return 0
    return sum(int(x.split('/')[0]) / int(x.split('/')[1]) if '/' in x else float(x) for x in m.group(1).split())
sex = once(lambda t: 'w' if re.search(r"\bwom[ae]n|ladies", t, re.I) else 'm' if re.search(r"\bm[ae]n'?s?\b", t, re.I) else '')
@once
def area(t):
    m = re.search(r"(\d+(?:\.\d+)?)\s*(?:'|ft\.?|feet|’|′)?\s*(?:(\d+)\s*(?:\"|in|”|'')?)?\s*[xX×]\s*(\d+(?:\.\d+)?)\s*(?:'|ft|feet|’|′)?\s*(?:(\d+)\s*(?:\"|in|”)?)?", t)
    if not m: return None
    a, b = float(m[1]) + float(m[2] or 0) / 12, float(m[3]) + float(m[4] or 0) / 12
    if a > 16 or b > 24: a, b = a / 12, b / 12
    return a * b
@once
def inches(t):
    m = re.search(r'(\d+(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?\.?|”)?\s*[wlh]?\s*[xX×]\s*(\d+(?:\.\d+)?)', t); return float(m[1]) * float(m[2]) if m else None
BEDS = ['twin', 'full', 'queen', 'king', 'cal king']
bed = once(lambda t: next((s for s, r in [('cal king', r'cal(ifornia|\.)? king'), ('king', r'\bking\b'), ('queen', r'\bqueen\b'), ('full', r'\bfull\b|double'), ('twin', r'\btwin\b|single')] if re.search(r, t, re.I)), None))

# A record that has one of these while the product does not is another sort of thing with another price.
APART = [re.compile(r, re.I) for r in [r'reclin', r'massage|heated|electric', r'gaming|computer|office|task|desk', r'swing|glider|rocking|rocker|hammock|papasan|bean ?bag', r'bunk|loft|trundle|canopy|murphy', r'day ?bed', r'\bset\b(?! of)', r'ceiling fan|remote', r'wine|liquor|\bbar\b', r'shoe', r'l-shaped|corner|reversible', r'standing desk|height.adjustable|adjustable height|sit.stand', r'solar|battery|rechargeable|cordless', r'outdoor|patio|exterior|porch', r'outdoor|patio', r'bevel', r'vanity|bathroom', r'adirondack|u-shape', r'sectional', r'stand mirror|standing|cheval', r'inserts?\b', r'full.length|mosaic|led mirror|lighted', r'platform', r'sleeper|convertible|futon|sofa bed', r'swivel', r'\bruffle|\bsequin', r'waterproof|snow|hiking|steel toe', r'lamps? set|bench', r'chandelier', r'headboard', r'ottoman', r'bath(room)? (rug|mat)|doormat|door mat|kitchen (rug|mat)', r'round|octagon|oval', r'men.?s', r'vintage 19|antique (persian|turkish|oriental)', r'nursing|garment|scrub']]
SAME = [re.compile(r, re.I) for r in [r'\bwool\b', r'\bjute|sisal\b', r'runner', r'sheepskin', r'chaise', r'folding', r'wedding|engagement', r'tungsten|titanium|stainless', r'knee|thigh', r'triptych|\d-piece']]
faux = once(lambda t: bool(re.search(r'faux|vegan|\bpu\b|bonded|leatherette|synthetic|pleather', t, re.I)))
hide = once(lambda t: 0 if not re.search('leather', t, re.I) or re.search('leather (trim|handle|accent)', t, re.I) else 1 if faux(t) else 2)
GEMS = [re.compile(r, re.I) for r in [r'sapphire', r'garnet', r'amethyst', r'pearl', r'opal\b|tanzanite|ruby|emerald|topaz|turquoise', r'zirconia|\bcz\b|moissanite|simulated|synthetic']]
gems = once(lambda t: [bool(r.search(t)) for r in GEMS])
diamond = once(lambda t: bool(re.search(r'diamond(?!.?cut)', t, re.I)))
drawers = once(lambda t: bool(re.search(r'storage|drawers?', t, re.I)))
marks = once(lambda t: ([bool(r.search(t)) for r in APART], [bool(r.search(t)) for r in SAME]))
lights = once(lambda t: next((int(m[1]) for m in [re.search(r'(\d+)[- ]lights?\b', t, re.I)] if m), None))
COUNT = {'two': 2, 'three': 3, 'four': 4, 'six': 6}
pieces = once(lambda t: next((int(m[1] or m[2] or COUNT[m[3].lower()]) for m in [re.search(r'(\d+)[- ]?(?:piece|pcs?|pack)\b|(?:set|pack) of (?:(\d+)|(two|three|four|six)\b)', t, re.I)] if m), 1))
# --- the product's own record ---
own, by_brand = {}, collections.defaultdict(list)
brand = lambda b: re.sub(r'[^a-z0-9]+', ' ', (b or '').lower()).replace(' by amazon com', '').replace(' by amazon', '').strip()
brands = {brand(r['brand']) for p in P for r in p['rows']}; ids = {r['item_id'] for p in P for r in p['rows']}
for f in sorted(glob.glob(listings + '/*.jsonl')):
    for line in open(f):
        d = json.loads(line)
        if d['parent_asin'] in own or not (d['parent_asin'] in ids or brand(d['store']) in brands): continue
        own[d['parent_asin']] = {k: d.get(k) for k in ('parent_asin', 'title', 'price', 'store', 'average_rating', 'rating_number', 'categories', '_cat')}; by_brand[brand(d['store'])].append(own[d['parent_asin']])
def price_of(d):
    try: v = float(str(d.get('price')).replace(',', '').replace('$', ''))
    except ValueError: return None
    return v if 3 < v < 20000 else None
def alike(p):
    """Records of the same brand whose title holds every word and number of the product's name, best first."""
    b = brand(p['rows'][0]['brand']); need = set(numbers(p['base'])); drop = set(words(b)); core = set(words(p['base'])) - drop; found = []
    if len(core) < 3: return found
    for d in by_brand[b]:
        y = set(words(d['title'])) - drop
        if not core <= y or not need <= set(numbers(d['title'])) or kind_of(d['title']) != kind_of(p['base']): continue
        s = max(.5 + .5 * len(x & y) / len(x | y) for x in (set(words(r['name'])) - drop for r in p['rows']))
        if s >= .8: found.append((-s, d['parent_asin'], d))
    return [d for _, _, d in sorted(found, key=lambda r: r[:2])]
def same_offer(p, d):
    """Does the record ask its price for one piece of the size and number we sell?"""
    names = [r['name'] for r in p['rows']]
    if not set(numbers(p['base'])) <= set(numbers(d['title'])) or kind_of(d['title']) != kind_of(p['base']): return False
    if pieces(d['title']) not in {pieces(n) for n in names}: return False
    a, b = inches(d['title']), [x for x in map(inches, names) if x]
    return not a or not b or any(.8 * x <= a <= 1.25 * x for x in b)

# --- priced records of the same kind ---
rows, seen = collections.defaultdict(list), set()
def priced():
    for f in sorted(glob.glob(pool + '/*.jsonl')): yield from map(json.loads, open(f))
    for d in own.values():  # and what the makers of our products ask for their other things
        if price_of(d) and (d['rating_number'] or 0) >= 10: yield d['parent_asin'], d['title'], price_of(d), d['store'], d['average_rating'], d['rating_number'], (d['categories'] or [])[-3:], d['_cat']
for i, title, price, store, rating, n, path, file in priced():
    at = kinds_at(' > '.join(path))
    if not at or i in seen or BAD.search(title): continue
    seen.add(i); k = next((k for k, a in at if a.search(title)), None)
    if k in ('sofa', 'loveseat') and re.search(r'chair|living room set|(sofa|couch) set|\d.piece', title, re.I): continue  # chairs that borrow the word, and suites
    if k and price >= LEAST.get(k, 0): rows[k].append((i, title, price, n, set(words(title)), file))
weight, posts = {}, {}
for k, v in rows.items():
    df = collections.Counter(w for r in v for w in r[4]); weight[k] = {w: math.log(1 + len(v) / (1 + c)) ** 2 for w, c in df.items()}; posts[k] = collections.defaultdict(list)
    for r in v:
        for w in r[4]: posts[k][w].append(r)
length = {r[0]: sum(weight[k][w] for w in r[4]) for k, v in rows.items() for r in v}
NEAR = {'headboard': ('bed',), 'dining-set': ('dining-table',), 'chair': ('dining-chair',), 'dining-chair': ('chair',), 'pillow': ('pillow-cover',), 'cabinet': ('buffet',), 'dresser': ('cabinet',), 'file-cabinet': ('cabinet',), 'flat-sheet': ('sheets',), 'coverlet': ('duvet',), 'espadrille': ('sandal',), 'clutch': ('bag',), 'bistro-set': ('dining-set',), 'sectional': ('sofa',), 'garden-stool': ('side-table',), 'lounge': ('chair',), 'rain-boot': ('boot',), 'sleeper': ('sofa',), 'table': ('side-table', 'coffee-table')}
ours = once(lambda t: bool(re.search(r'\b(rivet|stone & beam|ravenna home|pinzon|strathwood|amazon collection|206 collective)\b', t, re.I)))  # the same maker is the best comparison
# Looked at by hand: the record under this item ID is not (only) the product we show, so neither its rating nor its price is used.
NOT_SAME = {'halden-fir-24': 'dining chairs; the record is a barstool', 'gallery-nine-08': 'one print; the record is a family of framed prints', 'gallery-nine-24': 'one print; the record is a family of framed prints'}
ENOUGH, SEATS = 3, ('sofas', 'chairs', 'ottomans', 'stools')
def similar(p, info, size, step, above=0, below=1e9):
    """The middle price of the seven records most like the product. step 0 asks for the same sort in every respect, 1 lets the sort go, 2 looks at near kinds and sizes too."""
    cat = info['category']; full = p['rows'][0]['name'] + ' ' + info['title']; k = kind(info['title'], cat); outdoor = cat.startswith('outdoor'); x = set(words(info['title'] + ' ' + (info.get('material') or '')))
    names = [q for q in ([k] if step < 2 else [k, *NEAR.get(k, ())]) if q in rows]; shared, rec = collections.Counter(), {}; mine = marks(full); n = 1 + sum(len(rows[q]) for q in names)
    for q in names:
        for w in x:
            for c in posts[q].get(w, ()): shared[c[0]] += weight[q][w]; rec[c[0]] = c
    size2 = sum(max(weight[q].get(w, 0) for q in names) or math.log(n) ** 2 for w in x) if names else 1
    keep = []
    for score, i in sorted((-both / math.sqrt(size2 * length[i] or 1) * (1.6 if ours(rec[i][1]) else 1), i) for i, both in shared.items()):
        if len(keep) == 7: break
        c = rec[i]; t = c[1]
        if not above < c[2] < below or outdoor and c[5] != 'Patio_Lawn_and_Garden' and (step < 2 or k != 'cabinet'): continue
        if cat.endswith('shoes') and sex(t) != ('w' if cat.startswith('women') else 'm'): continue
        if pieces(t) != pieces(full) and (step < 2 or pieces(full) == 1 or pieces(t) == 1): continue
        if step < 2 and cat in SEATS and hide(t) != hide(full): continue
        if cat in ('rings', 'earrings', 'necklaces', 'bracelets'):
            gold = ('10k', '14k', '18k'); a, b = carat(t), carat(full)
            if metal(t) != metal(full) and not (step == 2 and metal(t) in gold and metal(full) in gold) or re.search(r'\d\s*(to|-)\s*\d[\d./ ]*(ct|carat)', t, re.I): continue
            if diamond(t) != diamond(full) or step < 2 and gems(t) != gems(full) or b and not (a and (.7 * b <= a <= 1.4 * b if step < 2 else .5 * b <= a <= 2 * b)): continue
        if cat == 'rugs' and size and (not area(t) or not .85 * size <= area(t) <= 1.18 * size): continue
        if cat in ('beds', 'headboards', 'sheets', 'bedding') and size and bed(t) != size and step < 2: continue
        if cat == 'pillows' and size and (not inches(t) or not .75 * size <= inches(t) <= 1.3 * size) and step < 2: continue
        if lights(full) and lights(t) and abs(lights(full) - lights(t)) > step: continue
        if step == 0:
            his = marks(t)
            if any(b and not a for a, b in zip(mine[0], his[0])) or mine[1] != his[1] or cat not in ('storage', 'desks', 'tables') and (hide(t) != hide(full) or drawers(t) and not drawers(full)): continue
        keep.append((-score, c))
    if len(keep) < (ENOUGH if step < 2 else 1): return None
    return sorted(keep, key=lambda r: (r[1][2], r[1][0]))[len(keep) // 2]
def look(*a, **o): return next((h for h in (similar(*a, step, **o) for step in (0, 1, 2)) if h), None)

result, stats = {}, collections.Counter()
for p in P:
    info = S[p['key']]; cat = info['category']; name = p['rows'][0]['name'] + ' ' + ' '.join(p['rows'][0]['size']); by_id = next((own[r['item_id']] for r in p['rows'] if r['item_id'] in own and p['key'] not in NOT_SAME), None); named = [d for d in alike(p) if d is not by_id]
    d = by_id or (named[0] if named else None); asked = next((x for x in ([by_id] if by_id else []) + named if price_of(x) and same_offer(p, x)), None); prices = []
    def sized(label, text): return area(text) if cat == 'rugs' else inches(text) if cat == 'pillows' else (lambda b: b if b in BEDS else None)((label or bed(text) or '').lower()) if cat in ('beds', 'headboards', 'sheets', 'bedding') else None
    labels = info['sizes'] or [None]; at = [sized(z, z or name) for z in labels]; mine = None
    if asked and len(labels) == 1: mine = 0
    elif asked: got = sized(None, asked['title']); mine = next((i for i, a in enumerate(at) if got and (abs(a - got) < .06 * a if isinstance(got, float) else a == got)), None)
    own_price = mine is not None and price_of(asked)
    for i, (label, size) in enumerate(zip(labels, at)):
        if i == mine: prices.append({'size': label, 'usd': own_price, 'basis': 'own', 'id': asked['parent_asin'], 'title': asked['title'][:90]}); continue
        last = prices[-1]['usd'] if prices else 0; limit = own_price if own_price and i < mine else 1e9; hit = look(p, info, size)
        if hit and not last < hit[1][2] < limit: hit = look(p, info, size, above=last, below=limit)  # a larger size costs more
        if hit: prices.append({'size': label, 'usd': hit[1][2], 'basis': 'similar', 'id': hit[1][0], 'title': hit[1][1][:90], 'likeness': round(hit[0], 2)})
        elif prices: prices.append({**prices[-1], 'size': label})
        else: prices.append({'size': label, 'usd': None})
    row = {'prices': prices}
    if d and d.get('rating_number'): row['rating'] = {'average': d['average_rating'], 'count': d['rating_number'], 'id': d['parent_asin'], 'title': d['title'][:90], 'matched_by': 'item ID' if by_id else 'brand and name'}
    result[p['key']] = row
    stats['rating'] += 'rating' in row; stats['no price'] += sum(x['usd'] is None for x in prices); stats['falling'] += any((a['usd'] or 0) > (b['usd'] or 0) for a, b in zip(prices, prices[1:]))
    for x in prices: stats['prices ' + x.get('basis', 'none')] += 1
    stats['products ' + ('own' if any(x.get('basis') == 'own' for x in prices) else 'similar')] += 1
json.dump(result, open(out, 'w'), ensure_ascii=False, indent=0, sort_keys=True); print(dict(stats))
