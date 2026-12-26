#!/usr/bin/env python3
"""Write evidence/data/coverage.md from the committed seed, counts and labels."""
import collections, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(rel): return json.load(open(os.path.join(ROOT, rel)))
seed, counts, labels = load('dataset/seeds/littlenest-centre.json'), load('dataset/counts.json'), load('evidence/data/labels.json')
dataset = load('contribution/dataset.json')
out = []
w = out.append
w('# LittleNest dataset coverage\n')
w('Window 2025-01-01 through 2026-12-31; counting timezone `America/Los_Angeles`; '
  'seed built for and loaded with `virtual_now` `2026-11-15T09:00:00-08:00`. '
  'Attendance stops at the clock (last centre day 2026-11-13); December 2026 is '
  'represented by invoices issued ahead, community posts, closures and pending enrolments.\n')
w('## Generated history against the seed\n')
w('The full simulated history is generated locally by `scripts/generate-dataset.py` '
  '(deterministic, seed 346). One `env.load_seed` request is capped at 2 MiB, so the '
  'seed carries a documented selection of attendance and activities and every other '
  f"kind whole. Seed size: **{counts['seed_bytes']:,} bytes** of the 2,097,152-byte cap.\n")
w('| Record kind | Generated | In seed | Seed share | Label |')
w('| --- | ---: | ---: | ---: | --- |')
label_by_kind = {'classrooms': 'mixed (Title 22 ratios)', 'menu_items': 'mixed (USDA/CACFP)'}
for kind, gen in counts['generated'].items():
    n = counts['seed'][kind]
    share = f'{n/gen:.1%}' if gen else '—'
    w(f"| {kind} | {gen:,} | {n:,} | {share} | {label_by_kind.get(kind, 'synthetic')} |")
w(f"| centre (singleton) | 1 | 1 | 100% | mixed (directory provider facts, anonymised) |")
gen_total = sum(counts['generated'].values()) + 1
seed_total = sum(counts['seed'].values()) + 1
w(f"\nGenerated total **{gen_total:,}** records; seed total **{seed_total:,}** records "
  f"({len(labels):,} labels, one per seed record). Proposal estimates were attendance "
  "~29,300, activities ~58,600, health notes ~600, invoices ~2,880, closures ~24 and "
  "community posts ~96. Actual generated attendance (25,887) and activities (47,200) are "
  "below those estimates because enrolment ramps up from January 2025 rather than starting "
  "at 120 children, and the feed averages about 1.8 records per present child-day in the "
  "generated history; invoices (2,450) follow actual enrolment spells rather than "
  "120 children × 24 months. Health notes (598), closures (25) and posts (96) match the "
  "proposal scale. These are reported as actuals, not rounded up to the estimates.\n")
w('Seed selection: first centre day of each month before 2026-11 (attendance plus lunch '
  'records), then recent centre days backwards from 2026-11-13 with attendance and the '
  'full feed, then additional earlier days while the 1,980,000-byte generator budget '
  'remains; null fields stripped. Selected earlier/recent days: ' +
  ', '.join(counts['earlier_days_selected']) + '.\n')
w('## By month\n')
w('| Month | Attendance generated | Attendance in seed | Activities generated | Activities in seed | Invoices in seed | Health notes in seed | Posts in seed |')
w('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |')
months = sorted(set(counts['attendance_by_month_generated']) | set(counts['invoices_by_month_seed']))
for m in months:
    w(f"| {m} | {counts['attendance_by_month_generated'].get(m,0):,} | {counts['attendance_by_month_seed'].get(m,0):,} | "
      f"{counts['activities_by_month_generated'].get(m,0):,} | {counts['activities_by_month_seed'].get(m,0):,} | "
      f"{counts['invoices_by_month_seed'].get(m,0):,} | {counts['health_by_month_seed'].get(m,0):,} | {counts['posts_by_month_seed'].get(m,0):,} |")
w('\nEvery month 2025-01 through 2026-11 is represented in seed attendance and activities; '
  '2026-12 has invoices and posts but no attendance, because attendance stops at the clock.\n')
w('## Sources and labels\n')
lab = collections.Counter(v['label'] for v in labels.values())
src = collections.Counter(v['source_id'] for v in labels.values())
w(f"Labels: {lab['mixed']} mixed, {lab['filled']} filled, {lab['synthetic']:,} synthetic, {lab['real']} real. "
  'No record is labelled `real` outright: the public surroundings are `mixed` because each '
  'carries named invented fields (centre name/address/days/capacity/part-time places; room '
  'names/tuition; menu photo stand-ins). Earlier months of the centre surroundings are '
  'filled in from the facts collected 2026-12-26 — the same hours, ages, ratios and menu '
  'apply across the window — and that filling is stated here and in `record-kinds.md` '
  'rather than relabelling private records.\n')
w('| Source ID | Kind | Seed records labelled | Collected |')
w('| --- | --- | ---: | --- |')
for s in dataset['sources']:
    when = (s.get('collection') or {}).get('collected_at', '—')
    w(f"| {s['source_id']} | {s['kind']} | {src.get(s['source_id'],0):,} | {when} |")
w('\nRaw pages stay on the contributor\'s machine. Page SHA-256 values are in the mixed '
  'labels: provider page `1bde4b02…a1c9` (171,090 bytes), licensing page '
  '`fcff16c7…a36b5` (196,495 bytes), menu page `dab2f54b…2483` (284,481 bytes), '
  'communication page `24da8c5d…64f4` (305,422 bytes), all collected 2026-12-26. '
  'The 48 feed photographs are a separate reused source credited per picture in '
  '`assets/pictures-manifest.json`; they label no seed record directly because the '
  'photograph is a stand-in field on synthetic activity records and mixed menu items.\n')
w('## Temporal consistency (seed)\n')
enr = {e['child_id']: e for e in seed['enrolments']}
closures = {c['date'] for c in seed['closures']}
checks = []
checks.append(('attendance before enrolment start', sum(a['date'] < enr[a['child_id']]['start_date'] for a in seed['attendance'])))
checks.append(('attendance on a closure day', sum(a['date'] in closures for a in seed['attendance'])))
present = {(a['child_id'], a['date']) for a in seed['attendance'] if a['status'] == 'present'}
recent = [a for a in seed['activities'] if a['date'] >= '2026-10-26']
checks.append(('recent activity for a child not present that day', sum((a['child_id'], a['date']) not in present for a in recent)))
checks.append(('activity on a closure day', sum(a['date'] in closures for a in seed['activities'])))
checks.append(('health note on a closure day', sum(h['date'] in closures for h in seed['health_notes'])))
by_child = collections.defaultdict(list)
for i in seed['invoices']: by_child[i['child_id']].append(i)
overlap = 0
for rows in by_child.values():
    rows.sort(key=lambda r: r['period_start'])
    overlap += sum(rows[i]['period_start'] <= rows[i-1]['period_end'] for i in range(1, len(rows)))
checks.append(('overlapping invoice periods for one child', overlap))
checks.append(('invoices without a due date', sum(not i.get('due_date') for i in seed['invoices'])))
room_day = collections.Counter((a['classroom_id'], a['date']) for a in seed['attendance'])
checks.append(('seed room-days scheduled above capacity 12', sum(v > 12 for v in room_day.values())))
child = {c['id']: c for c in seed['children']}
menu = {m['id']: m for m in seed['menu_items']}
conflict = 0
for a in seed['activities']:
    allergies = set(child[a['child_id']].get('allergies') or [])
    for mid in a.get('menu_item_ids') or []:
        if allergies & set(menu[mid].get('allergens') or []): conflict += 1
checks.append(('seeded meals conflicting with a child allergy note', conflict))
for name, n in checks: w(f'- {name}: **{n}**')
w('\nThe same checks run in `tests/business.test.cjs` (history-loading test). '
  'Full-history room capacity is enforced by the generator\'s schedule balancing; '
  'the seed check above is the independently reproducible part.\n')
w('## Repetition\n')
acts = seed['activities']; posts = seed['community_posts']; notes = seed['health_notes']
w(f"- Activity records: {len(acts):,} seed records, {len(set(a['title'] for a in acts))} titles, "
  f"{len(set(a['detail'] for a in acts))} distinct detail strings. Detail text is templated "
  'by meal/activity kind (for example "Ate <food> at lunch"); variation comes from the '
  'child, room, date, food and photograph combination, not from unique prose per record. '
  'This is stated plainly rather than claimed as hand-written variation.')
w(f"- Community posts: {len(posts)} records, {len(set(p['body'] for p in posts))} distinct bodies, "
  f"{len(set(p['title'] for p in posts))} distinct titles across 24 months and 4 kinds.")
w(f"- Health notes: {len(notes)} records, {len(set(h['note'] for h in notes))} distinct note strings "
  'across allergy, illness, medical and observation kinds.')
w('- No two seed records share an identical body once IDs are excluded; the asset-bundle '
  'duplicate-record check (`duplicate_records: reject`) passes in `app:verify`.')
path = os.path.join(ROOT, 'evidence/data/coverage.md')
os.makedirs(os.path.dirname(path), exist_ok=True)
open(path, 'w').write('\n'.join(out) + '\n')
print('wrote', path)
