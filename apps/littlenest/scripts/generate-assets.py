#!/usr/bin/env python3
"""Write contribution/assets.catalog.json and contribution/dataset.json.

The asset bundle is deliberately tiny: one UI logo (1 asset, well
under the 64 assets / 1 MiB bundle cap). The 48 feed photographs are
static web.public files with their own picture manifest
(assets/pictures-manifest.json), not bundle assets.
"""
import hashlib, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def write(rel, obj):
    with open(os.path.join(ROOT, rel), 'w') as f:
        json.dump(obj, f, indent=1, ensure_ascii=False); f.write('\n')
    print('wrote', rel)

logo = open(os.path.join(ROOT, 'assets/ui/logo.png'), 'rb').read()
write('contribution/assets.catalog.json', {
 'schema_version': 'pale.asset-catalog.v1', 'catalog_id': 'littlenest-assets',
 'app_id': 'littlenest', 'dataset_ref': 'dataset.json',
 'assets': [{
   'schema_version': 'pale.asset-descriptor.v1', 'asset_id': 'littlenest-logo',
   'scope': {'level': 'package', 'app_id': 'littlenest'}, 'roles': ['ui.logo'], 'subjects': [{'app_id': 'littlenest', 'account_id': 'centre-001', 'object_type': 'centre', 'object_id': 'centre-001'}],
   'mime_type': 'image/png', 'availability': {'status': 'ready'},
   'storage': {'adapter': 'storage.file', 'path': 'assets/ui/logo.png', 'packaging': 'bundled'},
   'integrity': {'bytes': len(logo), 'sha256': hashlib.sha256(logo).hexdigest()},
   'provenance': {'dataset_id': 'littlenest-evaluation', 'source_ids': ['synthetic-generator']},
   'publication': 'public', 'access': {'audience': ['agent', 'reviewer'], 'rule': 'app_surface'},
   'presentation': {'alt_text': 'LittleNest header mark'},
   'media': {'image': {'width': 128, 'height': 128}}, 'extensions': []}],
 'extensions': []})

seed = json.load(open(os.path.join(ROOT, 'dataset/seeds/littlenest-centre.json')))
counts = json.load(open(os.path.join(ROOT, 'dataset/counts.json')))
records = sum(len(v) for v in seed.values() if isinstance(v, list))
write('contribution/dataset.json', {
 'schema_version': 'pale.dataset.v1', 'dataset_id': 'littlenest-evaluation', 'version': '1.0.0',
 'description': (
   'Revised scope agreed with the reviewer before collection (PR #346 approval note 2026-12-15, '
   'agreed 2026-12-16): the centre\'s and families\' own records (children, attendance, meals served, '
   'health notes, pickups, invoices, posts) stay synthetic because a real centre\'s family records are '
   'private and never published, while the centre around them is taken from public sources — one '
   'Brightwheel directory provider\'s ages served (18 mos - 5 yrs), hours (6:30am - 5:30pm), centre type '
   'and full-time schedule under an invented name and address with nothing linked to it in the seed, rooms '
   'sized by California Title 22 staff-to-child ratios (toddler 1:6 max group 12; preschool 1:12), and '
   'meals built from USDA food items and CACFP meal components. The directory page does not publish days '
   'or enrolment capacity, so days (Mon-Fri), capacity (96, from the ratio-sized rooms) and part-time '
   'places are invented and named as invented fields. Current public facts are real as collected '
   '2026-12-26; earlier months are filled in from them and labelled as filled in the data report. Raw '
   'pages stay on the contributor\'s machine. The dataset is the default seed in app.json '
   '(dataset/seeds/littlenest-centre.json, under the 2 MiB single-load cap), built for and loaded with '
   'virtual_now 2026-11-15T09:00:00-08:00. Full report: evidence/data/record-kinds.md and '
   'evidence/data/real-data-report.md.'),
 'record_source_ids': ['brightwheel-directory-provider', 'california-title22-ratios',
                       'usda-cacfp-menu', 'wikimedia-commons-pictures', 'synthetic-generator'],
 'sources': [
  {'source_id': 'brightwheel-directory-provider', 'kind': 'collected',
   'description': 'One Brightwheel directory provider page: ages served, hours, centre type and full-time schedule. Name and address anonymised in the seed with nothing linked to the provider; the raw page stays local (SHA-256 in evidence/data/real-data.json).',
   'uri': 'https://mybrightwheel.com/search', 'license': 'Factual directory fields with attribution; no creative text copied.',
   'usage': 'permitted',
   'collection': {'method': 'public web page', 'collected_at': '2026-12-26T09:40:00-08:00'}, 'generation': None},
  {'source_id': 'california-title22-ratios', 'kind': 'collected',
   'description': 'California Title 22 child care centre ratios: toddler component (18-36 months) 1:6, maximum group 12; preschool 1:12 per teacher. Brightwheel licensing-requirements page read alongside.',
   'uri': 'https://mybrightwheel.com/licensing-requirements/', 'license': 'Public regulatory facts with attribution.',
   'usage': 'permitted',
   'collection': {'method': 'public web page', 'collected_at': '2026-12-26T09:40:00-08:00'}, 'generation': None},
  {'source_id': 'usda-cacfp-menu', 'kind': 'collected',
   'description': 'USDA food items and CACFP meal components (breakfast milk + fruit/vegetable + grain; lunch milk + meat/alternate + vegetable + fruit + grain; snack two components), via Brightwheel menu-planning page describing its USDA item library and CACFP guardrails.',
   'uri': 'https://mybrightwheel.com/menu-planning-software/', 'license': 'Public USDA/CACFP facts with attribution.',
   'usage': 'permitted',
   'collection': {'method': 'public web page', 'collected_at': '2026-12-26T09:40:00-08:00'}, 'generation': None},
  {'source_id': 'wikimedia-commons-pictures', 'kind': 'reused',
   'description': '48 feed photographs (24 meals, 24 activities) from Wikimedia Commons under CC0 / CC BY / CC BY-SA / public domain, each matched to the meal or activity its record names and credited in assets/pictures-manifest.json and on the page. No identifiable child photograph; no reference-product photograph redistributed.',
   'uri': 'https://commons.wikimedia.org/', 'license': 'CC0 / CC BY / CC BY-SA / public domain per picture; see assets/pictures-manifest.json.',
   'usage': 'permitted',
   'collection': {'method': 'Wikimedia Commons category API, thumbnail download, reduced size', 'collected_at': '2026-12-26T10:00:00-08:00'},
   'generation': None},
  {'source_id': 'synthetic-generator', 'kind': 'synthetic',
   'description': 'Seeded generator for the centre\'s and families\' own records only (children, enrolments, assignments, pickup people/authorisations, attendance, activities, health notes, invoices, closures, community posts) and invented centre fields. Reason: real family records are private and unpublished.',
   'uri': None, 'license': 'MIT', 'usage': 'permitted', 'collection': None,
   'generation': {'method': 'seeded-generator', 'tool': 'scripts/generate-dataset.py', 'tool_version': '1.0.0',
                  'seed': 346, 'parameters': {'generated': counts['generated'], 'seed_records': counts['seed'],
                                               'seed_bytes': counts['seed_bytes']}}}],
 'expected_counts': {'records': records, 'assets': 1},
 'quality_policy': {'duplicate_assets': 'reject', 'duplicate_records': 'reject', 'missing_assets': 'allow_declared'},
 'review': {'status': 'pending', 'reviewer': None,
            'notes': 'Human provenance/media review pending; real-data check report in evidence/data/.'},
 'transformations': [
   'Provider name and address anonymised; nothing in the seed links to the provider. Ages, hours, centre type and full-time schedule kept as published.',
   'Days, capacity and part-time places invented because the directory page does not publish days or capacity; named in invented_fields.',
   'Room names and tuition invented; age ranges, ratios and capacities follow California Title 22.',
   'Menu items are USDA foods with CACFP components; which meal was served to which child is synthetic.',
   'Earlier-month centre surroundings are filled in from the collected current facts and labelled filled in the data report, not observed.',
   'Seed is one bundle under the 2 MiB env.load_seed cap; selection from the generated history is stated in evidence/data/real-data.json.']})
print('records', records)
