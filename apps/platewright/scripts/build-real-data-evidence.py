#!/usr/bin/env python3
"""Writes Platewright's real-data evidence in the env-real-data format (skills/env/skills/env-real-data):

  evidence/data/real-data.json   the manifest: record kinds, seed, clock, selection, pictures (the local
                                 collection statistics and the leak scan are then filled in by the skill's
                                 collect_stats.py on the collector's machine, and kept when this script reruns)
  evidence/data/labels.json      one label per record of every kind: real, mixed or synthetic, with source,
                                 collection time and page hash for real and mixed records
  evidence/data/record-kinds.md  the table of record kinds

and, with --parsed FILE, the JSON Lines file collect_stats.py reads (one row per collected record: the recipes,
the FoodData Central foods and the organizers, each naming its raw file under the real-data folder).

  python3 scripts/build-real-data-evidence.py [--parsed FILE --real-data DIR]

Deterministic: everything comes from fixtures/reference.json, scripts/real-data/*.json and
contribution/pictures.json.
"""
import argparse, json, os, re
from collections import Counter, OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
read = lambda p: json.load(open(os.path.join(ROOT, p), encoding='utf-8'))
SEED = 'fixtures/reference.json'
FDC_ZIP = {'Foundation': ('fdc/FoodData_Central_foundation_food_json_2026-10-29.zip', 'dd414cc9f1a132626bad354ef6655972c78b44aff14f16114dc899708663c579'),
           'SR Legacy': ('fdc/FoodData_Central_sr_legacy_food_json_2018-04.zip', '0fe8ae486a2c8eb42cb96413f058deb51863a46c8fb8eeb4b1fb45006dd338ef')}
FDC_COLLECTED = '2026-12-30T08:52:43Z'
SRC = {'NHLBI': 'nhlbi-healthy-eating-recipes', 'USDA MyPlate Kitchen': 'myplate-kitchen-wayback'}


def labels_and_kinds():
    seed, real, ings = read(SEED), read('scripts/real-data/recipes.json'), read('scripts/real-data/ingredients.json')
    real_by_id, ing_by_id = {r['id']: r for r in real}, {i['id']: i for i in ings}
    labels, counts = OrderedDict(), {}

    def put(kind, rid, label):
        assert str(rid) not in labels, rid
        labels[str(rid)] = label
        counts.setdefault(kind, Counter())[label['label']] += 1

    def page_label(r):
        out = {'source_id': SRC[r['source']], 'collected_at': r['collected_at'], 'page_sha256': r['page_sha256'], 'page': r['page'], 'url': r['original_url']}
        if r['via']:
            out.update({'note': 'archived copy', 'via': r['via'], 'captured_at': r['snapshot_at']})
        return out

    # Recipes (public). Real as published; mixed where a published field was changed; the variants synthetic.
    revised = {}
    for r in seed['recipes']:
        if r['variant']:
            put('recipes', r['id'], {'label': 'synthetic', 'reason': 'a variant the household made of the real recipe ' + r['variant']['base_recipe_id'] + ' (its own swaps and title; no source address of its own)'})
            continue
        src = real_by_id[r['id']]
        fields, reasons = [], []
        nominal = [c['line'] for c in src['changed_lines'] if any(h.startswith('no published amount') for h in c['how'])]
        if nominal:
            fields += ['lines[%d].quantity' % i for i in nominal] + ['lines[%d].optional' % i for i in nominal]
            reasons.append('lines published without an amount carry a nominal 1/8 tsp and are optional (no nutrition, not bought); the published text is the line note')
        if r['tags']:
            fields.append('tags'); reasons.append("the household's own keyword tags")
        if r['revision'] > 1 and any(h['action'] == 'revised' for h in r['history']):
            fields.append('revisions'); reasons.append('earlier revisions are what the household first typed; the current content is the published one')
        if r['archived']:
            fields.append('archived'); reasons.append('archived by the household')
        lab = {'label': 'mixed' if fields else 'real', **page_label(src)}
        if fields:
            lab.update({'fields': fields, 'reason': '; '.join(reasons)})
        put('recipes', r['id'], lab)

    # Ingredients (public: the nutrition values). Real where the FDC food is the same food and every conversion
    # comes from FDC; mixed where the match is the nearest food or a conversion is the fixture's or an estimate.
    for i in seed['ingredients']:
        p = ing_by_id[i['id']]['provenance']
        if p['label'] == 'synthetic':
            put('ingredients', i['id'], {'label': 'synthetic', 'reason': 'no honest FoodData Central match (' + (p['reason'] or 'none') + '); no nutrition values'})
            continue
        zip_path, sha = FDC_ZIP[p['data_type']]
        fields, reasons = [], []
        if p['match'] == 'approx':
            fields.append('nutrition_per_100g'); reasons.append('values of the nearest FDC food: ' + (p['match_note'] or p['fdc_description']))
        for f, srcf in (('density_g_per_ml', 'density_source'), ('piece_g', 'piece_source')):
            s = p.get(srcf) or ''
            # Real only when the measure is the matched FDC food's own; a measure of another FDC record (the same food
            # in SR Legacy, or the nearest food), the old table or an estimate makes the record mixed.
            own = s.startswith('FDC portions') or s.startswith('FDC %s ' % p['fdc_id'])
            if i[f] is not None and not own:
                fields.append(f); reasons.append(f + ': ' + (s or 'the fixture table'))
        lab = {'label': 'mixed' if fields else 'real', 'source_id': 'usda-fdc', 'collected_at': FDC_COLLECTED, 'page_sha256': sha, 'page': zip_path,
               'fdc_id': p['fdc_id'], 'fdc_description': p['fdc_description'], 'data_type': p['data_type'], 'dataset_published': p['dataset_published']}
        if fields:
            lab.update({'fields': fields, 'reason': '; '.join(reasons)})
        put('ingredients', i['id'], lab)

    # Organizers taken from the sources: the page of the first recipe that carries each one.
    for kind, field, key in (('categories', 'categories', 'category_ids'), ('tags', 'tags', 'tag_ids'), ('kitchen_tools', 'tools', 'tool_ids')):
        for o in seed[kind]:
            carrier = next(r for r in real if any(seed_r['id'] == r['id'] and o['id'] in (seed_r.get(key) or []) for seed_r in seed['recipes']))
            lab = {'label': 'real', **page_label(carrier), 'carried_by': carrier['id']}
            if kind == 'kitchen_tools':
                lab.update({'label': 'mixed', 'fields': ['on_hand'], 'reason': 'whether the household owns it is its own record'})
                if carrier['source'] == 'NHLBI' and o['name'] in ('Oven', 'Stovetop', 'Blender/Food Processor', 'Microwave', 'Grill', 'Slow cooker'):
                    lab['reason'] += "; NHLBI's tools are read from the steps under MyPlate's equipment names"
            if kind == 'categories' and o['name'] in ('Main Dishes', 'Side Dishes', 'Desserts'):
                lab['note_names'] = "NHLBI's singular Recipe Type joined with MyPlate's plural Course"
            put(kind, o['id'], lab)

    # Private kinds: the household and everything it did.
    for kind, path, idf, why in (('members', 'members', 'person_id', "the household's members and their dated needs (a family's own record)"),
                                 ('plan', 'plan', 'id', "the household's meal plan and its history"),
                                 ('substitution_rules', 'substitution_rules', 'id', "the household's own substitution rules"),
                                 ('cookbooks', 'cookbooks', 'id', "the household's saved searches"),
                                 ('shopping_lines', 'shopping.lines', 'id', "the household's shopping list"),
                                 ('notifications', 'notifications', 'id', "notifications of other members' changes"),
                                 ('activity', 'activity', 'seq', "the account's activity log")):
        rows = seed
        for part in path.split('.'):
            rows = rows[part]
        for r in rows:
            put(kind, r[idf], {'label': 'synthetic', 'reason': why})
    return seed, real, ings, labels, counts


KINDS = [
    {'kind': 'recipes', 'path': 'recipes', 'id_field': 'id', 'date_field': None, 'public': True,
     'text_fields': ['description', 'steps', 'lines.note'], 'text_policy': 'licensed',
     'public_fields': ['title', 'description', 'yield_text', 'original_url'], 'identifying_fields': [],
     'distribution_fields': []},
    {'kind': 'ingredients', 'path': 'ingredients', 'id_field': 'id', 'date_field': None, 'public': True,
     'public_fields': ['name'], 'identifying_fields': []},
    {'kind': 'categories', 'path': 'categories', 'id_field': 'id', 'date_field': None, 'public': True, 'public_fields': ['name'], 'identifying_fields': []},
    {'kind': 'tags', 'path': 'tags', 'id_field': 'id', 'date_field': None, 'public': True, 'public_fields': ['name'], 'identifying_fields': []},
    {'kind': 'kitchen_tools', 'path': 'kitchen_tools', 'id_field': 'id', 'date_field': None, 'public': True, 'public_fields': ['name'], 'identifying_fields': []},
    {'kind': 'members', 'path': 'members', 'id_field': 'person_id', 'date_field': None, 'public': False,
     'reason': "the household's members and their needs exist only inside one account", 'people_fields': ['display_name'], 'people': 'invented'},
    {'kind': 'plan', 'path': 'plan', 'id_field': 'id', 'date_field': 'date', 'public': False, 'reason': "the household's own meal plan and history"},
    {'kind': 'substitution_rules', 'path': 'substitution_rules', 'id_field': 'id', 'date_field': None, 'public': False, 'reason': "the household's own swaps"},
    {'kind': 'cookbooks', 'path': 'cookbooks', 'id_field': 'id', 'date_field': 'created_at', 'public': False, 'reason': "the household's own saved searches"},
    {'kind': 'shopping_lines', 'path': 'shopping.lines', 'id_field': 'id', 'date_field': None, 'public': False, 'reason': "the household's shopping list"},
    {'kind': 'notifications', 'path': 'notifications', 'id_field': 'id', 'date_field': 'at', 'public': False, 'reason': "events inside one account"},
    {'kind': 'activity', 'path': 'activity', 'id_field': 'seq', 'date_field': 'at', 'public': False, 'reason': "the account's own activity log"}]


def manifest(seed, counts):
    path = os.path.join(ROOT, 'evidence/data/real-data.json')
    old = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    man = OrderedDict([
        ('schema', 'pale.real-data.v1'), ('app', 'platewright'), ('timezone', 'America/New_York'), ('product', 'Mealie'),
        ('seed_files', [SEED]), ('labels', 'evidence/data/labels.json'), ('kinds', KINDS),
        ('local_collection', old.get('local_collection', [])),
        ('selection', 'Every recipe NHLBI lists (54, all of them) and 63 USDA MyPlate Kitchen recipes chosen for the dishes the '
                      "household's plans name (a same-dish match where NHLBI had none) and to spread the courses (breakfast, snacks, "
                      'breads, desserts, soups); all 117 collected recipes are in the seed. Ingredients: every FoodData Central food '
                      'matched to a published ingredient line, plus the rows of the earlier table that the household\'s pantry, rules '
                      'and needs name. Organizers: every course, cuisine, dietary, main-ingredient, food-group and equipment label '
                      'the 117 recipes carry.'),
        ('product_counts', []),
        ('leak_scan', old.get('leak_scan', {})),
        ('note', 'Sources (URL, licence, collection.collected_at) are declared once, in contribution/dataset.json; this file refers to '
                 'them by source_id. local_collection and leak_scan are written by collect_stats.py from the local raw folder '
                 '(B/impl-platewright/real-data: raw/ for the recipe pages, fdc/ for the FoodData Central downloads). '
                 'Recipe IDs follow the sources\' own page addresses.'),
        ('clocks', {SEED: read('fixtures/clock.json')['initial_time']}),
        ('product_domains', ['mealie.io']),
        ('pictures', {'policy': 'Recipe pictures are page files (gui/public/pictures/), not seed fields: eight Wikimedia Commons '
                                'photographs under their own licence, listed with author and licence in contribution/pictures.json; '
                                'every other recipe shows the page\'s own fork-and-knife drawing. MyPlate page photos are not shipped.',
                      'licence': 'CC BY 2.0 (5), CC BY 3.0 (1), CC BY 4.0 (1), CC0 1.0 (1)'})])
    if old.get('local_distributions'):
        man['local_distributions'] = old['local_distributions']
    json.dump(man, open(path, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
    open(path, 'a').write('\n')


def parsed_rows(real, ings, seed, real_dir):
    """One row per collected record for collect_stats.py, pages relative to the real-data folder."""
    out = []
    for r in real:
        out.append({'kind': 'recipes', 'source_id': SRC[r['source']], 'collected_at': r['collected_at'][:10], 'page': 'raw/' + r['page'], 'date': None,
                    'fields': {'title': r['title'], 'servings': r['yield_text'], 'course': r['categories']}})
    fdc = [json.loads(l) for l in open(os.path.join(real_dir, 'parsed/ingredients-fdc.jsonl'), encoding='utf-8')]
    for x in fdc:
        if x.get('fdc_id') is None:
            continue
        out.append({'kind': 'ingredients', 'source_id': 'usda-fdc', 'collected_at': FDC_COLLECTED[:10], 'page': FDC_ZIP[x['data_type']][0], 'date': None,
                    'fields': {'name': x['name'], 'fdc_id': x['fdc_id']}})
    for kind, field in (('categories', 'categories'), ('tags', 'tags'), ('kitchen_tools', 'tools')):
        seen = {}
        for r in real:
            for n in r[field]:
                seen.setdefault(n, r)
        for n, r in sorted(seen.items()):
            out.append({'kind': kind, 'source_id': SRC[r['source']], 'collected_at': r['collected_at'][:10], 'page': 'raw/' + r['page'], 'date': None, 'fields': {'name': n}})
    return out


def record_kinds_md(seed, counts):
    c = lambda k: counts[k]
    man = read('evidence/data/real-data.json')
    local = {x['kind']: x['records'] for x in man.get('local_collection', [])}
    loc = lambda k: str(local.get(k, '-'))
    fmt = lambda k: '%d / %d / 0 / %d' % (c(k)['real'], c(k)['mixed'], c(k)['synthetic'])
    rows = [
        ('recipes', 'yes', 'no', '`nhlbi-healthy-eating-recipes`, `myplate-kitchen-wayback`', loc('recipes'), str(sum(c('recipes').values())), fmt('recipes'),
         '%d: the household\'s own variants of real recipes' % c('recipes')['synthetic']),
        ('ingredients (nutrition per 100 g)', 'yes', 'no', '`usda-fdc`', loc('ingredients') + ' FDC foods', str(sum(c('ingredients').values())), fmt('ingredients'),
         '%d: no honest FDC match, no values' % c('ingredients')['synthetic']),
        ('categories', 'yes', 'no', 'the recipe sources', loc('categories'), str(len(seed['categories'])), fmt('categories'), ''),
        ('tags', 'yes', 'no', 'the recipe sources', loc('tags'), str(len(seed['tags'])), fmt('tags'), ''),
        ('kitchen tools', 'yes', 'no', 'the recipe sources', loc('kitchen_tools'), str(len(seed['kitchen_tools'])), fmt('kitchen_tools'), ''),
        ('members and their needs', 'no', 'no', '', '', str(len(seed['members'])), fmt('members'), 'a family\'s own record'),
        ('meal plan (slots with history)', 'no', 'no', '', '', str(len(seed['plan'])), fmt('plan'), 'the household\'s own plan'),
        ('pantry items with history', 'no', 'no', '', '', str(len(seed['pantry'])), '0 / 0 / 0 / %d' % len(seed['pantry']), 'the household\'s own stock (rows keyed by ingredient; not in the manifest, counted in the coverage report)'),
        ('shopping list lines', 'no', 'no', '', '', str(len(seed['shopping']['lines'])), fmt('shopping_lines'), 'the household\'s own list'),
        ('substitution rules', 'no', 'no', '', '', str(len(seed['substitution_rules'])), fmt('substitution_rules'), 'the household\'s own swaps'),
        ('cookbooks', 'no', 'no', '', '', str(len(seed['cookbooks'])), fmt('cookbooks'), 'the household\'s own saved searches'),
        ('ratings, favourites, comments, made-it entries', 'no', 'no', '', '', 'on 5 recipes', 'synthetic (fields of the recipe records)', 'members\' own opinions'),
        ('notifications', 'no', 'no', '', '', str(len(seed['notifications'])), fmt('notifications'), 'events inside one account'),
        ('activity rows', 'no', 'no', '', '', str(len(seed['activity'])), fmt('activity'), 'the account\'s own log')]
    L = ['# Record kinds: Platewright, mirroring Mealie', '',
         'Collected: 2026-12-30 (NHLBI pages live; USDA MyPlate Kitchen from the Internet Archive\'s captures of November 2024 to '
         'October 2025, because myplate.gov did not resolve; USDA FoodData Central bulk downloads; eight Wikimedia Commons photographs). '
         'Seed: `fixtures/reference.json` (`fixtures/minimal.json` is the test household, written for the tests). '
         'Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.', '',
         '| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |',
         '| --- | --- | --- | --- | ---: | ---: | --- | --- |']
    L += ['| ' + ' | '.join(r) + ' |' for r in rows]
    L += ['',
          'Local collection, per record kind (records by source and by month, pages, raw files and total size, collection dates, the '
          'SHA-256 of the sorted raw file list) is in `real-data.json`, written by `collect_stats.py` from the local folder '
          '(`raw/` for the 117 recipe pages, `fdc/` for the two FoodData Central downloads). The raw pages stay local.', '',
          '**Public facts kept as published.** Recipes: title, servings (the number the yield states), yield, description, '
          'ingredient lines (each published line is the line\'s note; its amount read into an App unit), steps, prep and cook time '
          'where given, the source address (`original_url`; for MyPlate the original address, with the archived capture in '
          '`labels.json`), and the source\'s labels as categories, tags and kitchen tools. Text policy `licensed`: NHLBI\'s pages '
          'are in the public domain; MyPlate Kitchen allows direct use of its recipes with attribution (`contribution/dataset.json`). '
          'Ingredients: FoodData Central values per 100 g (CC0). Derived by a stated rule and not published: method tags, '
          'NHLBI\'s kitchen tools (read from the steps), allergens (rule R1), densities and piece weights (FDC household measures, '
          'else the fixture table or an estimate with its reason).', '',
          '**Labels.** A recipe is `real` when its published fields are as published; `mixed` when a published field changed: a '
          'line published without an amount (cooking spray, salt to taste) carries a nominal 1/8 tsp and is optional, the '
          'household added its own keyword tags, archived the recipe, or first typed it differently (earlier revisions). '
          'An ingredient is `real` when the FDC food is the same food and every conversion comes from FDC; `mixed` when its '
          'values are the nearest FDC food\'s (the match note says which) or a density or piece weight is the fixture\'s or an '
          'estimate; `synthetic` when FDC has no honest match (it then has no values and a recipe that uses it shows nutrition '
          'as unknown). Kitchen tools are `mixed`: whether the household owns one is its own record.', '',
          '**How the seed was chosen.** All 117 collected recipes are in the seed (NHLBI\'s complete list of 54; 63 MyPlate '
          'recipes chosen to give a same-dish match for the dishes the household\'s plans named, where NHLBI had none, and to '
          'spread the courses). 60 replace the shipped recipes (46 the same dish, 14 the same slot); 57 are further recipes.', '',
          '**The product\'s own count.** Mealie ships no recipes of its own (its demo holds sample recipes); the sources\' own '
          'counts: NHLBI lists 54 recipes (all collected); about 1,130 MyPlate Kitchen recipe pages are archived (63 collected).', '',
          '**Advisory notes and exceptions.** Recipes and their organizers are static reference data (not time-sensitive), so '
          'the seed clock (2026-11-08) need not be near the collection date. The share below 80 % in any public kind would come '
          'only from the household\'s own variants (recipes) and foods with no FDC match (ingredients); see the report. The full-window '
          'coverage and loading evidence is `evidence/dataset-coverage.md` and `evidence/dataset-query.json`.', '']
    open(os.path.join(ROOT, 'evidence/data/record-kinds.md'), 'w', encoding='utf-8').write('\n'.join(L))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--parsed')
    ap.add_argument('--real-data')
    a = ap.parse_args()
    os.makedirs(os.path.join(ROOT, 'evidence/data/examples'), exist_ok=True)
    seed, real, ings, labels, counts = labels_and_kinds()
    with open(os.path.join(ROOT, 'evidence/data/labels.json'), 'w', encoding='utf-8') as f:
        f.write('{\n' + ',\n'.join('  ' + json.dumps(k) + ': ' + json.dumps(v, ensure_ascii=False) for k, v in labels.items()) + '\n}\n')
    manifest(seed, counts)
    record_kinds_md(seed, counts)
    if a.parsed:
        with open(a.parsed, 'w', encoding='utf-8') as f:
            for r in parsed_rows(real, ings, seed, a.real_data):
                f.write(json.dumps(r, ensure_ascii=False) + '\n')
    print({k: dict(v) for k, v in counts.items()})


if __name__ == '__main__':
    main()
