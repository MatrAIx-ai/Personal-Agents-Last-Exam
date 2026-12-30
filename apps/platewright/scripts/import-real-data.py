#!/usr/bin/env python3
"""Authoring-time importer of Platewright's real reference data.

Reads the local collection (outside the repository; the raw pages stay on the collector's machine):
  <real-data>/parsed/recipes.jsonl          117 published recipes (NHLBI, USDA MyPlate Kitchen)
  <real-data>/parsed/ingredients-fdc.jsonl  the ingredient names matched to USDA FoodData Central
  <real-data>/parsed/pictures.jsonl         the accepted pictures (author, licence)
  <real-data>/parsed/recipe-mapping.json    shipped recipe -> real recipe
  <real-data>/fdc/*.zip                     the FDC bulk downloads (food categories, portions)
and writes the two tables scripts/build-fixtures.cjs reads:
  scripts/real-data/ingredients.json        the ingredient table (FDC values per 100 g, conversions, provenance)
  scripts/real-data/recipes.json            the recipes in the App's shape, each line keeping its published text

Every value is either copied (title, servings, published lines and steps, description, source address,
categories) or derived by a rule written below (the line's quantity in an App unit, method tags,
tools named in the steps, allergens). What is derived or approximate is listed per record in
`provenance`, so the data report can label it. Deterministic: sorted output, no clock.

  python3 scripts/import-real-data.py <real-data folder>
"""
import json, re, sys, zipfile, os, unicodedata
from fractions import Fraction

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'real-data')

# ---- names and states (the collection stage's rule, tools/ingnames.py, copied so the lines find their rows)
DROP = r'\b(low[- ]sodium|no[- ]salt[- ]added|reduced[- ]sodium|lowest sodium version|fat[- ]free|no-sugar-added|part-skim|nonfat|non-fat|low[- ]fat|reduced[- ]fat|lite|light|fresh|freshly|large|medium|small|chopped|diced|minced|sliced|shredded|grated|peeled|rinsed|drained|finely|coarsely|thinly|cut|into|pieces?|cubes?|boneless|skinless|ripe|well-ripened|optional|of|organic|plain|unsalted|salt-free|to taste|or more|about|each|lean|extra[- ]virgin|ground(?= black pepper)|packed|firmly|uncooked|cooked|canned|dried|dry|frozen|raw|thawed|bunch|sprigs?|leaves|cloves?)\b'
def state(r_text, item, note, unit):
    t = ' '.join(x or '' for x in [r_text, item, note, unit]).lower()
    if 'frozen' in t: return 'frozen'
    if re.search(r'\bcan(s|ned)?\b', t) or 'jar' in t: return 'canned'
    if re.search(r'\b(cooked|leftover|roasted|baked|grilled)\b', t): return 'cooked'
    if re.search(r'\b(dried|dry|uncooked)\b', t) or re.search(r'\b(lentils|rice|pasta|spaghetti|macaroni|oats|quinoa|couscous|noodles|barley|bulgur|penne|fusilli)\b', t): return 'dry'
    if re.search(r'\b(bell|jalape|chile|chili pepper|poblano)', t) and not re.search(r'\b(powder|flakes|sauce)\b', t): return 'raw'
    if re.search(r'\b(oil|sauce|vinegar|salt|pepper|powder|spice|sugar|flour|broth|stock|baking|milk|yogurt|cheese|butter|honey|mustard|ketchup|mayonnaise|seasoning|extract|cinnamon|cumin|oregano|paprika|cornstarch)\b', t): return 'as sold'
    return 'raw'
def norm(item):
    s = item.lower()
    s = re.sub(r'^for [^:]*:\s*', '', s)
    s = re.sub(r'\b(bag|bags|container|containers|package|packages|dash|dashes|pinch|jar|box|head|heads|stalks?|ears?)\b', ' ', s)
    s = re.sub(r'\s+or\s+.*$', '', s) if not re.search(r'\b(red|green|yellow) or (red|green|yellow)\b', s) else re.sub(r'\b(red|green|yellow) or (red|green|yellow)\b', '', s)
    s = re.sub(r'\b(beaten|whole-wheat|whole wheat)\b', lambda m: m.group(0) if m.group(0).startswith('whole') else ' ', s)
    s = re.sub(r'\(.*?\)', '', s)
    s = re.split(r'\bor\b', s)[0] if ' or ' in s and len(s) > 25 else s
    s = re.sub(DROP, ' ', s); s = re.sub(r'[^a-z\- ]', ' ', s); s = re.sub(r'\s+', ' ', s).strip(' -')
    if not re.search(r'(beans|peas|oats|greens|lentils|noodles|chips|grits|ss|us|molasses|hummus|couscous)$', s):
        if re.search(r'(oes|ches|shes|xes)$', s): s = s[:-2]
        elif re.search(r'ies$', s): s = s[:-3] + 'y'
        elif s.endswith('s'): s = s[:-1]
    return s or item.lower()

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

# ---- amounts and units
VULGAR = {'½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8'}
def amount(text):
    """The first amount in a published amount string, and whether it was a range or choice."""
    if text is None: return None, False
    s = text.strip()
    for k, v in VULGAR.items(): s = s.replace(k, ' ' + v)
    s = s.replace('–', '-').replace('—', '-')
    ranged = bool(re.search(r'\d\s*(-|to|or)\s*\d', s))
    m = re.match(r'\s*(?:(\d+)\s+)?(\d+)/(\d+)', s)
    if m: total = Fraction(int(m.group(1) or 0)) + Fraction(int(m.group(2)), int(m.group(3)))
    else:
        m = re.match(r'\s*(\d+(?:\.\d+)?)', s)
        total = Fraction(m.group(1)) if m else Fraction(0)
    return (float(total) if total else None), ranged

UNIT = {'c': 'cup', 'cup': 'cup', 'cups': 'cup', 'tbsp': 'tbsp', 'tablespoon': 'tbsp', 'tablespoons': 'tbsp', 'tsp': 'tsp', 'teaspoon': 'tsp',
        'teaspoons': 'tsp', 'oz': 'oz', 'ounce': 'oz', 'ounces': 'oz', 'pound': 'lb', 'pounds': 'lb', 'lb': 'lb'}
SIZE = {'medium', 'large', 'small'}
PIECE = {'clove', 'cloves', 'stalk', 'stalks', 'head', 'piece', 'pieces'}
CONTAINER = r'\b(cans?|packages?|packets?|bags?|boxe?s?|cartons?|jars?|containers?|cubes?)\b'
SIZE_IN_TEXT = r'(\d+(?:\.\d+)?(?:\s*\d/\d|\s*[½¼¾])?)\s*-?\s*(oz|ounces?|lb)\b'

AMOUNT_IN_TEXT = r'(?<![\w/])(\d+\s+\d/\d|\d+/\d+|\d*[½¼¾⅓⅔⅛]|\d+(?:\.\d+)?)\s*(cups?|C|tablespoons?|Tbsp|teaspoons?|tsp|oz|ounces?|lb|pounds?|stalks?|large|medium|small|cans?)\b'
def container_oz(text):
    """Net weight printed on a container line ('1 can (15 oz)', '2 cans (12 oz each)', '28 ounces total')."""
    s = text
    for k, v in VULGAR.items(): s = s.replace(k, ' ' + v)
    m = re.search(r'(\d+(?:\.\d+)?)(?:\s+(\d+/\d+))?\s*-?\s*(oz|ounces?|lb)\b', s)
    if not m: return None, None
    v = float(Fraction(m.group(1)) + (Fraction(m.group(2)) if m.group(2) else 0))
    if m.group(3) == 'lb': v *= 16
    total = bool(re.search(r'\btotal\b', s[m.end():m.end() + 8]))
    return v, total

# ---- the FDC rows, the App's categories and flags
APP_CATEGORY = [  # FDC food category -> the App's shelf
    ('Vegetables and Vegetable Products', 'produce'), ('Fruits and Fruit Juices', 'produce'), ('Spices and Herbs', 'herbs and spices'),
    ('Dairy and Egg Products', 'dairy and eggs'), ('Poultry Products', 'meat and fish'), ('Beef Products', 'meat and fish'),
    ('Pork Products', 'meat and fish'), ('Sausages and Luncheon Meats', 'meat and fish'), ('Finfish and Shellfish Products', 'meat and fish'),
    ('Lamb, Veal, and Game Products', 'meat and fish'), ('Legumes and Legume Products', 'grains and pulses'), ('Cereal Grains and Pasta', 'grains and pulses'),
    ('Baked Products', 'bakery'), ('Breakfast Cereals', 'grains and pulses'), ('Fats and Oils', 'oils'), ('Soups, Sauces, and Gravies', 'sauces'),
    ('Nut and Seed Products', 'nuts and seeds'), ('Beverages', 'drinks'), ('Sweets', 'baking'), ('Snacks', 'grains and pulses'),
    ('Restaurant Foods', 'sauces'), ('Meals, Entrees, and Side Dishes', 'sauces'), ('Fast Foods', 'sauces')]
APP_CATEGORY = dict(APP_CATEGORY)

def load_fdc(real):
    """Food category and household measures (portions) of every FDC food in the two bulk downloads."""
    cats, portions, names, nutrients = {}, {}, {}, {}
    for name, key in [('FoodData_Central_foundation_food_json_2026-10-29.zip', 'FoundationFoods'), ('FoodData_Central_sr_legacy_food_json_2018-04.zip', 'SRLegacyFoods')]:
        z = zipfile.ZipFile(os.path.join(real, 'fdc', name))
        data = json.load(z.open(z.namelist()[0]))
        for x in data[key]:
            cats[x['fdcId']] = (x.get('foodCategory') or {}).get('description')
            names[x['fdcId']] = x['description']
            got = {}
            for n in x.get('foodNutrients', []):
                num = (n.get('nutrient') or {}).get('number')
                if 'amount' in n and num not in got: got[num] = n['amount']
            nutrients[x['fdcId']] = got
            portions[x['fdcId']] = [{'amount': p.get('amount') or 1, 'g': p['gramWeight'], 'modifier': p.get('modifier') or (p.get('measureUnit') or {}).get('name') or ''} for p in x.get('foodPortions', [])]
    return cats, portions, names, nutrients

# The five values per 100 g, copied unrounded from the FDC record: energy is nutrient 208 (kcal), else the Atwater
# specific (958) or general (957) energy where a Foundation record has no 208; protein 203, carbohydrate by
# difference 205, total fat 204, sodium 307.
def fdc_values(got):
    kcal = next((got[k] for k in ('208', '958', '957') if k in got), None)
    out = {'kcal': kcal, 'protein_g': got.get('203'), 'carbs_g': got.get('205'), 'fat_g': got.get('204'), 'sodium_mg': got.get('307')}
    return None if any(v is None for v in out.values()) else out

# Conversions the App needs (a line in cups needs a density, a counted line a weight per piece) where the matched
# FDC record has no such household measure: the measure of the same food in another FDC record (SR Legacy), or an
# estimate with its reason. ('fdc', id, modifier regex) or ('estimate', value, reason).
ML = {'cup': 236.588, 'tbsp': 14.787, 'tablespoon': 14.787, 'tsp': 4.929, 'teaspoon': 4.929}
CONVERSIONS = {
    'ing-banana': {'density': ('fdc', 173944, r'^cup, sliced')}, 'ing-bell-pepper': {'density': ('fdc', 170108, r'^cup, chopped')},
    'ing-blueberries': {'density': ('fdc', 171711, r'^cup$')}, 'ing-cabbage': {'density': ('fdc', 169975, r'^cup, shredded')},
    'ing-butternut': {'density': ('fdc', 169295, r'^cup, cubes'), 'piece': ('estimate', 1000, 'FDC gives no whole-squash weight; a medium butternut squash taken as about 1 kg')},
    'ing-carrot': {'density': ('fdc', 170393, r'^cup chopped')}, 'ing-sliced-carrots': {'density': ('fdc', 169983, r'^cup slices')},
    'ing-celery': {'density': ('fdc', 169988, r'^cup chopped')}, 'ing-low-fat-cheddar-cheese': {'density': ('fdc', 173414, r'^cup, shredded')},
    'ing-cheese': {'density': ('fdc', 173414, r'^cup, shredded')}, 'ing-finely-shredded-low-fat-sharp-cheddar-cheese': {'density': ('fdc', 173414, r'^cup, shredded')},
    'ing-chicken-breast': {'density': ('fdc', 171477, r'^cup, chopped')}, 'ing-ground-chicken-breast-or-lean-pork': {'density': ('fdc', 171477, r'^cup, chopped')},
    'ing-crumbled-graham-crackers': {'density': ('fdc', 174957, r'^cup, crushed')}, 'ing-cucumber': {'density': ('fdc', 168409, r'^cup slices')},
    'ing-feta': {'density': ('fdc', 173420, r'^cup, crumbled')}, 'ing-flour-ap': {'density': ('fdc', 168894, r'^cup$')},
    'ing-flour-wholewheat': {'density': ('fdc', 168893, r'^cup$')}, 'ing-fat-free-plain-greek-yogurt': {'density': ('fdc', 170887, r'^cup')},
    'ing-nonfat-plain-yogurt': {'density': ('fdc', 170887, r'^cup')}, 'ing-green-beans': {'density': ('fdc', 169961, r'^cup')},
    'ing-green-olives': {'density': ('fdc', 169094, r'^tbsp')}, 'ing-instant-brown-rice': {'density': ('fdc', 169703, r'^cup')},
    'ing-marinara-sauce': {'density': ('fdc', 171597, r'^cup$')}, 'ing-spaghetti-sauce-2': {'density': ('fdc', 171597, r'^cup$')},
    'ing-cooked-mixed-vegetables': {'density': ('fdc', 170472, r'^cup$')}, 'ing-onion': {'density': ('fdc', 170000, r'^cup, chopped')},
    'ing-red-onion': {'density': ('fdc', 170000, r'^cup, chopped')}, 'ing-pearl-onions': {'density': ('fdc', 170000, r'^cup, chopped')},
    'ing-fresh-pineapple-chunks': {'density': ('fdc', 169124, r'^cup, chunks')}, 'ing-pineapple': {'density': ('fdc', 169124, r'^cup, chunks'), 'piece': ('fdc', 169124, r'^fruit')},
    'ing-refried-beans': {'density': ('fdc', 174296, r'^cup$')}, 'ing-shiitake': {'density': ('fdc', 168435, r'^cup sliced')},
    'ing-spaghetti': {'density': ('fdc', 169736, r'^cup spaghetti')},
    'ing-strawberries': {'density': ('fdc', 167762, r'^cup, sliced'), 'piece': ('fdc', 167762, r'^medium')},
    'ing-tart-apples': {'density': ('fdc', 168203, r'^cup, sliced'), 'piece': ('fdc', 168203, r'^medium')}, 'ing-granny-smith-apple': {'piece': ('fdc', 168203, r'^medium')},
    'ing-white-grape-juice': {'density': ('fdc', 168207, r'^cup$')}, 'ing-zucchini': {'density': ('fdc', 169291, r'^cup, chopped')},
    'ing-beef-bouillon': {'density': ('estimate', 0.73, 'the published line equates 2 teaspoons with 2 cubes; FDC gives 3.6 g per cube (171561)')},
    'ing-chicken-sausages': {'piece': ('estimate', 85, 'FDC gives no link weight for this record; a link taken as about 3 oz')},
    'ing-plum-tomato': {'piece': ('fdc', 170457, r'^Italian tomato')}, 'ing-red-leaf-lettuce': {'piece': ('fdc', 168431, r'^leaf outer')},
    'ing-romaine': {'piece': ('fdc', 169247, r'^leaf inner')}, 'ing-yellow-potatoes': {'piece': ('fdc', 170026, r'medium')},
    'ing-cooking-spray': {'density': ('estimate', 0.92, 'cooking spray is an oil: vegetable oil, 1 tbsp = 13.6 g (FDC 172370)')},
    'ing-nonstick-cooking-spray': {'density': ('estimate', 0.92, 'cooking spray is an oil: vegetable oil, 1 tbsp = 13.6 g (FDC 172370)')},
    'ing-cooking-oil-spray': {'piece': ('fdc', 171430, r'^spray')}, 'ing-nonstick-cooking-spray-2': {'piece': ('fdc', 171430, r'^spray')},
    'ing-ranch-dressing': {'density': ('fdc', 173592, r'^tablespoon')}, 'ing-taco-sauce': {'density': ('fdc', 174524, r'^cup')},
    'ing-lemon-peel': {'piece': ('estimate', 6, 'a piece of peel taken as one tablespoon of it (FDC 167749: 1 tbsp = 6 g)')},
    'ing-shrimp': {'density': ('estimate', 0.6, 'about 24 medium shrimp (6 g each, FDC 174210) to the cup'), 'piece': ('fdc', 174210, r'^medium')},
    'ing-flour-gf': {'density': ('estimate', 0.53, 'a gluten-free flour blend measured like all-purpose flour (FDC 168894: 1 cup = 125 g)')},
    'ing-ice-cubes': {'piece': ('estimate', 25, 'FDC gives no ice-cube weight; a household ice cube holds about 25 ml of water')},
    'ing-hot-sauce': {'piece': ('estimate', 0.05, 'a drop is about 0.05 ml')}, 'ing-pepper': {'piece': ('fdc', 170108, r'^medium')}}

def resolve(rule, portions, names, kind):
    if rule[0] == 'estimate': return rule[1], 'estimate: ' + rule[2]
    _, fid, rx = rule
    p = next(p for p in portions[fid] if re.search(rx, p['modifier'], re.I))
    if kind == 'density':
        unit = re.match(r'(cup|tablespoon|tbsp|teaspoon|tsp)', p['modifier'].lower()).group(1)
        return round(p['g'] / (p['amount'] * ML[unit]), 4), 'FDC %d (%s), "%s %s" = %s g' % (fid, names[fid], p['amount'], p['modifier'], p['g'])
    return round(p['g'] / p['amount'], 2), 'FDC %d (%s), "%s %s" = %s g' % (fid, names[fid], p['amount'], p['modifier'], p['g'])

FLAG_RULES = [  # (flag, regex over the FDC description and the published name)
    ('pork', r'\b(pork|bacon|ham)\b'), ('meat', r'\b(beef|pork|lamb|veal|bacon|ham|sausage)\b'), ('poultry', r'\b(chicken|turkey)\b'),
    ('fish_or_seafood', r'\b(fish|salmon|cod|tilapia|tuna|shrimp|clams?|crab|catfish|crustaceans|mollusks|anchov)'),
    ('alcohol', r'\b(wine|rum|alcoholic|beer)\b'), ('gluten', r'\b(wheat|flour|bread|pasta|noodles?|spaghetti|macaroni|couscous|tortillas?, (?!corn)|crackers|barley|rye|breadcrumbs|bulgur|cereals ready-to-eat|wonton|cake)\b'),
    ('lactose', r'\b(milk(?! chocolate)|cheese|yogurt|cream|butter(?!milk)|buttermilk|ricotta|evaporated)\b')]
NO_GLUTEN = r'\b(corn tortilla|tortillas, ready-to-bake or -fry, corn|rice|gluten-free|oat|cornstarch|buckwheat)\b'
NOT_LACTOSE = r'\b(peanut butter|cocoa butter|soymilk|almond milk|coconut milk|margarine|apple butter|cream of tartar|ice cream)\b'
TAG_RULES = [('spicy', r'\b(chili|chile|chilies|jalape|serrano|cayenne|hot sauce|hot pepper|crushed red pepper|red pepper flakes|tabasco|chipotle)'),
             ('mushroom', r'\bmushroom'), ('shellfish', r'\b(shrimp|clams?|crab|crustaceans|mollusks)'), ('allium', r'\b(onions?|garlic|leeks?|scallions?|shallots?)\b'),
             ('citrus', r'\b(lemons?|limes?|oranges?|grapefruit)\b'), ('herb', r'\b(basil|parsley|cilantro|coriander leaves|dill|mint|thyme|rosemary|oregano|chives)\b')]

def flags_for(text, allergens):
    t = text.lower()
    out = []
    for f, rx in FLAG_RULES:
        if f == 'gluten':
            if 'wheat' in allergens or re.search(r'\b(barley|rye)\b', t): out.append(f)
        elif f == 'lactose':
            if 'milk' in allergens and not re.search(NOT_LACTOSE, t): out.append(f)
        elif re.search(rx, t): out.append(f)
    if 'milk' in allergens or 'egg' in allergens or 'meat' in out or 'poultry' in out or 'fish_or_seafood' in out or re.search(r'\b(honey|gelatin|whey)\b', t):
        out.append('animal_product')
    return sorted(set(out))

def tags_for(text):
    t = text.lower()
    return [tag for tag, rx in TAG_RULES if re.search(rx, t)]

# ---- names of the new ingredient rows: the published name without the words the parser kept that are not the
# food (an amount, a container, a size, a heading, a parenthesis); a few by hand where the line was unusual.
NAME_FIX = {
    'add herbs as desired bay leaf': 'Herbs of your choice (bay leaf, basil, oregano)', 'boxe frozen pureed winter squash': 'Frozen pureed winter squash',
    'c unsweetened orange juice': 'Unsweetened orange juice', 'egg yolks or c egg substitute if using egg substitite': 'Egg yolks',
    'fat-free': 'Fat-free vanilla yogurt, no sugar added', 'grilled': 'Grilled chicken breast', 'ounce tomato': 'Low-sodium diced tomatoes',
    'oz percent ground beef': '93 percent lean ground beef', 'oz percent ground turkey': '99 percent lean ground turkey',
    'warm water tablespoon': 'Warm water', 'chicken leg': 'Skinless chicken legs or thighs', 'salt and pepper to taste': 'Salt and pepper',
    'each fresh herb': 'Fresh herbs (parsley and chives)', 'of lettuce': 'Lettuce', 'hot sauce': 'Hot sauce', 'dash hot sauce': 'Hot sauce',
    'drops hot sauce': 'Hot sauce', 'nutmeg': 'Nutmeg', 'turkey carcass it should have some meat remaining': 'Turkey carcass with some meat',
    'broth from preparing the filling': 'Broth from the filling', 'milk or fortified soy': 'Low-fat milk or fortified soy beverage',
    'low-sodium white bean': 'Low-sodium white beans or chickpeas', 'white bean': 'Low-sodium white beans or chickpeas'}
CONTAINER_WORDS = r'^(?:(?:\d[\d./½¼¾⅓⅔ -]*)|boxes|box|cartons?|jars?|containers?(?: of)?|packets?|packages?|cubes?|sprays? of|dash(?:es)?|each|of|drops?|bags?|cans?)\b\s*'
def clean_name(published):
    s = re.sub(r'^for [^:]*:\s*', '', published, flags=re.I)
    s = re.sub(r'\([^)]*\)?', ' ', s)
    for _ in range(3): s = re.sub(CONTAINER_WORDS, '', s.strip(), flags=re.I)
    s = re.sub(r'\b\d[\d./-]*\s*(oz|ounces?|lb|inch)\b', ' ', s)
    s = re.sub(r'\s+', ' ', s).strip(' ,;-')
    return s[:1].upper() + s[1:]


# ---- recipe fields derived by rule
def minutes(text):
    if not text: return None
    h = re.search(r'(\d+)\s*hour', text); m = re.search(r'(\d+)\s*minute', text)
    return (int(h.group(1)) * 60 if h else 0) + (int(m.group(1)) if m else 0)

METHOD_RULES = [('bake', r'\b(bake|baked|baking|oven|roast|broil)'), ('simmer', r'\b(simmer|boil|stew|slow cooker|poach|steam)'),
                ('fry', r'\b(saut[eé]|fry|fried|skillet|stir-fr|brown|griddle|grill|wok)')]
def methods(steps):
    t = ' '.join(steps).lower()
    out = [m for m, rx in METHOD_RULES if re.search(rx, t)]
    if not out and re.search(r'\b(cook|heat|microwave|warm)', t): out = ['fry']
    return out or ['raw']

# Kitchen tools: MyPlate publishes its own "Cooking Equipment"; for NHLBI the same names are read from the steps.
TOOL_RULES = [('Oven', r'\b(oven|bake|baked|baking|roast|broil)'), ('Stovetop', r'\b(saucepan|pot\b|skillet|frying pan|stovetop|stove|saut[eé]|simmer|boil|wok)'),
              ('Blender/Food Processor', r'\b(blender|food processor|blend|pur[eé]e)'), ('Microwave', r'\bmicrowave'), ('Grill', r'\bgrill'), ('Slow cooker', r'\bslow cooker')]
CATEGORY_NAMES = {'Main Dish': 'Main Dishes', 'Side Dish': 'Side Dishes', 'Dessert': 'Desserts'}  # NHLBI's singular -> MyPlate's plural

def recipe_record(r, lines, prov, tools_named, ids, picture):
    c = r['categories']
    if r['source'] == 'NHLBI':
        categories = [CATEGORY_NAMES.get(x, x) for x in c.get('Recipe Type', [])]
        tags = c.get('Cultural Cuisine', []) + c.get('Dietary Preference', []) + c.get('Main Ingredient', [])
        tools = [name for name, rx in TOOL_RULES if re.search(rx, ' '.join(r['steps']).lower())]
        tools_source = 'derived from the steps'
    else:
        categories = list(c.get('Course', []))
        tags = c.get('Cuisine', []) + c.get('Food Groups', [])
        tools = [x for x in c.get('Cooking Equipment', []) if x != 'No Cooking Required']
        tools_source = 'published (Cooking Equipment)'
    for t in tools_named:
        tools.append('Skewers' if 'skewer' in t.lower() else 'Serving glasses')
    tags = list(dict.fromkeys(tags))
    m = re.match(r'\s*(\d+)', r['yield'] or '')
    servings = int(m.group(1)) if m else 4
    prep = minutes(r['times'].get('Prep Time') or r['times'].get('Preparation Time'))
    cook = minutes(r['times'].get('Cook Time'))
    total = (prep or 0) + (cook or 0) if prep is not None and cook is not None else None
    derived = ['method_tags (rule over the steps)', 'lines[].quantity/unit (the published amount in an App unit; the published line is the note)']
    if r['source'] == 'NHLBI': derived.append('kitchen tools (rule over the steps)')
    if total is not None: derived.append('active_minutes = published prep time, total_minutes = prep + cook time')
    if categories != (c.get('Recipe Type', []) if r['source'] == 'NHLBI' else c.get('Course', [])): derived.append('category names: NHLBI singular joined with MyPlate plural')
    changed = [{'line': x['line'], 'published': x['published'], 'how': x['how']} for x in prov if x['how']]
    return {'id': ids[r['id']], 'source_record': r['id'], 'source_id': r['source_id'], 'source': r['source'], 'title': r['title'], 'servings': servings,
            'yield_text': r['yield'], 'description': r['description'] or None, 'original_url': r['url'], 'via': r['via'], 'snapshot_at': r['snapshot_at'],
            'collected_at': r['collected_at'], 'page': r['page'], 'page_sha256': r['page_sha256'], 'licence': r['licence'], 'partner': r['partner'],
            'credit_line': r['credit_line'], 'lines': lines, 'steps': r['steps'], 'active_minutes': prep, 'total_minutes': total,
            'method_tags': methods(r['steps']), 'categories': categories, 'tags': tags, 'tools': list(dict.fromkeys(tools)), 'tools_source': tools_source,
            'picture': picture, 'derived': derived, 'changed_lines': changed}

def main(real):
    P = os.path.join(real, 'parsed')
    recipes = [json.loads(l) for l in open(os.path.join(P, 'recipes.jsonl'), encoding='utf-8')]
    fdc_rows = [json.loads(l) for l in open(os.path.join(P, 'ingredients-fdc.jsonl'), encoding='utf-8')]
    pictures = {r['recipe_id']: r for r in map(json.loads, open(os.path.join(P, 'pictures.jsonl'), encoding='utf-8'))}
    cats, fdc_portions, fdc_names, fdc_nutrients = load_fdc(real)

    # Rows by (normalised name, state, recipe id) of the published names; fixture rows keep their IDs.
    by_key, ids, rows, water, same = {}, set(), [], None, {}
    for x in fdc_rows:
        # Tap water under its several published names (water, cold, warm, boiling, ice water) is one row.
        if x.get('fdc_id') == 173647 and 'ice cube' not in x['name']:
            if water is not None:
                for rn in x.get('recipe_names') or []:
                    for recipe_id in rn['recipe_ids']: by_key[(rn['normalised_name'], rn['state'], recipe_id)] = water
                continue
            water = x; x['_name'] = 'Water'; x['_id'] = 'ing-water'; ids.add('ing-water'); rows.append(x)
            for rn in x.get('recipe_names') or []:
                for recipe_id in rn['recipe_ids']: by_key[(rn['normalised_name'], rn['state'], recipe_id)] = x
            continue
        fixture_id = x['name_source'].get('fixture_id')
        if fixture_id: rid = fixture_id
        else:
            nn = x['name_source']['normalised_name']
            x['_name'] = NAME_FIX.get(nn) or clean_name(x['name'] if len(x['name']) < 70 else nn)
            # The same food under the same name (published twice, e.g. with and without its can size) is one row.
            twin = same.get((x['_name'].lower(), x.get('fdc_id')))
            if twin is not None:
                for rn in x.get('recipe_names') or []:
                    for recipe_id in rn['recipe_ids']: by_key[(rn['normalised_name'], rn['state'], recipe_id)] = twin
                continue
            same[(x['_name'].lower(), x.get('fdc_id'))] = x
            base = 'ing-' + slug(x['_name'])[:60]
            rid, n = base, 2
            while rid in ids: rid = base + '-' + str(n); n += 1
        ids.add(rid)
        x['_id'] = rid
        rows.append(x)
        for rn in x.get('recipe_names') or []:
            for recipe_id in rn['recipe_ids']: by_key[(rn['normalised_name'], rn['state'], recipe_id)] = x

    used, out_recipes, problems = {}, [], []
    for r in sorted(recipes, key=lambda r: r['id']):
        lines, prov_lines, tools_named = [], [], []
        for idx, ln in enumerate(r['ingredients']):
            key = (norm(ln['item']), state(ln['text'], ln['item'], ln['note'], ln['unit']), r['id'])
            x = by_key.get(key)
            if x is None: problems.append(('no row', r['id'], ln['text'])); continue
            if x['match'] == 'not a food' or (x.get('label') == 'not a food'):
                tools_named.append(ln['text']); continue
            q, ranged = amount(ln['amount'])
            unit_word = (ln['unit'] or '').lower()
            if q is None:  # an amount the parser left in the text ('For sauce: 2 Tbsp ketchup', 'flax seeds, 1 tablespoon (optional)')
                m = re.search(AMOUNT_IN_TEXT, re.sub(r'^for [^:]*:\s*', '', ln['text'], flags=re.I), re.I)
                if m: q, ranged = amount(m.group(1)); unit_word = m.group(2).lower()
            text = ln['text']
            how = []
            if q is None:
                # No published amount ('cooking spray', 'salt to taste'): an optional line (no nutrition, not
                # bought by the list) with a nominal 1/8 tsp, because the App's line needs an amount.
                quantity, unit, optional = 0.125, 'tsp', True
                how.append('no published amount: optional line with a nominal 1/8 tsp')
            else:
                optional = bool(re.search(r'\(optional\)|\boptional\b', text, re.I))
                if unit_word in UNIT: quantity, unit = q, UNIT[unit_word]
                elif unit_word in SIZE or unit_word in PIECE or unit_word == 'head': quantity, unit = q, 'each'
                elif unit_word == 'dash': quantity, unit = q * 0.125, 'tsp'; how.append('a dash taken as 1/8 tsp')
                elif re.search(CONTAINER, unit_word + ' ' + ln['item'] + ' ' + text.split(',')[0], re.I) and container_oz(text)[0]:
                    oz, total = container_oz(text)
                    quantity, unit = (oz if total else q * oz), 'oz'
                    how.append('container converted to its printed net weight')
                elif unit_word in ('can', 'cans', 'package'):
                    quantity, unit = q, 'each'; how.append('container without a printed weight, counted')
                else: quantity, unit = q, 'each'
                if ranged: how.append('range or choice: the first amount')
            if x['_id'] not in used: used[x['_id']] = {'row': x, 'units': set(), 'counted': 0, 'size_words': set()}
            u = used[x['_id']]
            if unit: u['units'].add(unit)
            if unit == 'each': u['counted'] += 1
            if unit_word in SIZE: u['size_words'].add(unit_word)
            note = (ln['group'] + ': ' if ln.get('group') else '') + text
            lines.append({'ingredient_id': x['_id'], 'quantity': round(quantity, 4), 'unit': unit, 'optional': optional, 'note': note[:200]})
            prov_lines.append({'line': len(lines) - 1, 'published': text, 'how': how})
        out_recipes.append({'source': r, 'lines': lines, 'line_provenance': prov_lines, 'tools_named': tools_named})

    # ---- the ingredient table: only rows a recipe line uses, plus the fixture rows the household names elsewhere.
    keep_fixture = set(sys.argv[2].split(',')) if len(sys.argv) > 2 and sys.argv[2] else set()
    table = []
    for x in rows:
        rid = x['_id']
        if rid not in used and not x['name_source'].get('fixture_id'): continue
        u = used.get(rid, {'units': set(), 'counted': 0, 'size_words': set()})
        old = x.get('fixture_old') or {}
        values = x.get('values_per_100g')
        if values is not None and x.get('fdc_id') in fdc_nutrients:
            exact = fdc_values(fdc_nutrients[x['fdc_id']])
            if exact is None: raise SystemExit('FDC %s lacks one of the five values' % x['fdc_id'])
            values = exact
        portions = x.get('portions') or []
        fdc_cat = cats.get(x.get('fdc_id'))
        name = x['name'] if x['name_source'].get('fixture_id') else x['_name']
        allergens = sorted(x['allergens']['value'])
        desc = (x.get('description') or '') + ' ' + name
        # density: FDC's own cup/tbsp/tsp portions (the collection stage's median); a fixture row keeps its own where FDC has none.
        density, density_src = x.get('fdc_density_g_per_ml'), 'FDC portions (median of cup, tbsp, tsp and fl oz measures)'
        if density is None:
            vol = [p['g'] / {'cup': 236.588, 'tbsp': 14.787, 'tsp': 4.929, 'fl oz': 29.574}[k] for p in portions
                   for k in ['cup', 'tbsp', 'tsp', 'fl oz'] if re.match(r'^' + k + r'\b', (p.get('modifier') or '') + ' ' + (p.get('unit') or '') if p.get('unit') == 'undetermined' else (p.get('unit') or '') + ' ' + (p.get('modifier') or ''), re.I) and p.get('amount')]
            if vol:
                vol.sort(); density = round(vol[len(vol) // 2] / 1, 4); density_src = 'FDC portions (median of the volume measures)'
        if density is None and old.get('density_g_per_ml') is not None: density, density_src = old['density_g_per_ml'], 'the fixture table (no FDC volume measure); approximate'
        conv = CONVERSIONS.get(rid, {})
        if density is None and 'density' in conv: density, density_src = resolve(conv['density'], fdc_portions, fdc_names, 'density')
        if density is not None: density = round(density, 4)
        # weight per piece: the FDC portion named by the size or piece word, else the first counted portion
        piece, piece_src = old.get('piece_g'), 'the fixture table' if old.get('piece_g') else None
        counted = [p for p in portions if not re.match(r'^(cup|tbsp|tsp|fl oz|oz|lb|g|RACC|NLEA serving|serving)\b', ((p.get('modifier') or '') if p.get('unit') == 'undetermined' else (p.get('unit') or '')), re.I)
                   and not re.search(r'\b(cup|tbsp|tsp|oz|chopped|sliced|slices?|pieces?)\b', (p.get('modifier') or ''), re.I)]
        if u['counted'] and not piece:
            pref = [p for p in counted if re.search(r'\bmedium\b', (p.get('modifier') or '') + ' ' + (p.get('unit') or ''), re.I)] or counted
            if pref:
                p = pref[0]; piece = round(p['g'] / (p.get('amount') or 1), 2)
                piece_src = 'FDC portion "' + ' '.join(str(v) for v in [p.get('amount'), p.get('unit') if p.get('unit') != 'undetermined' else '', p.get('modifier') or ''] if v).strip() + '"'
        if piece is None and 'piece' in conv: piece, piece_src = resolve(conv['piece'], fdc_portions, fdc_names, 'piece')
        measures = ['mass']
        if density is not None or u['units'] & {'cup', 'tbsp', 'tsp', 'ml', 'l', 'fl_oz'}: measures.append('volume')
        if piece is not None or u['counted']: measures.append('count')
        buy = 'each' if u['counted'] and piece is None else ('each' if u['counted'] and 'count' in measures and not (u['units'] - {'each'}) else 'g')
        category = x.get('category') or APP_CATEGORY.get(fdc_cat) or 'pantry'
        label = 'real' if values is not None else 'synthetic'
        reason = None if values is not None else (x.get('reason') or 'no honest FDC match')
        row = {'id': rid, 'name': name[:120], 'aliases': [], 'category': category, 'allergens': allergens,
               'may_contain': sorted((x['allergens'].get('may_contain_fixture') or [])), 'flags': flags_for(desc, allergens), 'tags': tags_for(desc),
               'measures': measures, 'density_g_per_ml': density, 'piece_g': piece, 'buy_unit': buy, 'whole_pieces': bool(u['counted'] and piece is not None and re.search(r'\b(egg|lemon|lime|onion|banana|apple|pepper|avocado|tortilla|orange|clove)', desc.lower())),
               # FDC's carbohydrate "by difference" can come out slightly below zero for meat; that is no carbohydrate.
               'nutrition_per_100g': None if values is None else {k: max(0, values[k]) for k in ['kcal', 'protein_g', 'carbs_g', 'fat_g', 'sodium_mg']},
               'provenance': {'label': label, 'reason': reason, 'fdc_id': x.get('fdc_id'), 'fdc_description': x.get('description'), 'data_type': x.get('data_type'),
                              'dataset_published': x.get('dataset_published'), 'match': x['match'], 'match_note': x.get('notes'), 'fdc_category': fdc_cat,
                              'density_source': density_src if density is not None else None, 'piece_source': piece_src if piece is not None else None,
                              'allergens': 'derived (rule R1)', 'fixture_id': x['name_source'].get('fixture_id')}}
        if x['name_source'].get('fixture_id') and old:
            row['flags_from_fixture'] = True
        table.append(row)
    table.sort(key=lambda r: r['id'])
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'ingredients.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, sort_keys=False) for r in table) + '\n]\n')
    with open(os.path.join(OUT, 'lines.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps({'id': x['source']['id'], 'lines': x['lines'], 'line_provenance': x['line_provenance'], 'tools_named': x['tools_named']}, ensure_ascii=False) for x in out_recipes) + '\n]\n')
    rid_of = {r['id']: 'rec-' + slug(re.sub(r'-0$', '', re.sub(r'^(nhlbi|myplate)-', '', r['id']))) for r in recipes}
    mapping = json.load(open(os.path.join(P, 'recipe-mapping.json'), encoding='utf-8'))
    replaces = {x['real']: {'shipped_id': x['shipped'], 'kind': x['kind'], 'why': x['why']} for x in mapping['mapping']}
    assert len(set(rid_of.values())) == len(rid_of)
    out = []
    for x in out_recipes:
        r = x['source']
        pic = pictures.get(r['id'])
        # Only Wikimedia Commons photographs ship (their own licence is stated); MyPlate page photos stay local.
        pic = {k: pic[k] for k in ['file_page', 'author', 'licence', 'licence_url', 'date', 'credit', 'path', 'width', 'height', 'sha256', 'collected_at']} \
            if pic and pic.get('status') == 'accepted' and pic.get('origin') == 'wikimedia-commons' else None
        rec = recipe_record(r, x['lines'], x['line_provenance'], x['tools_named'], rid_of, pic)
        rec['replaces'] = replaces.get(r['id'])
        out.append(rec)
    # The recipes that replace shipped ones first, in the shipped order (so the household's box keeps its
    # order of entry), then the further real recipes by ID.
    order = {x['real']: i for i, x in enumerate(mapping['mapping'])}
    out.sort(key=lambda r: (order.get(r['source_record'], 10 ** 6), r['id']))
    with open(os.path.join(OUT, 'recipes.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in out) + '\n]\n')
    os.remove(os.path.join(OUT, 'lines.json'))
    for p in problems: print('PROBLEM', *p, file=sys.stderr)
    print(len(table), 'ingredients,', len(out_recipes), 'recipes,', len(problems), 'problems')

if __name__ == '__main__':
    main(sys.argv[1])
