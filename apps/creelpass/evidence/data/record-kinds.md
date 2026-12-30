# Record kinds: Creelpass, mirroring WDFW (WILD licensing and wdfw.wa.gov fishing pages)

Collected: 2026-12-28, every public source; water and page photographs from Wikimedia Commons on 2026-12-29 and 2026-12-30. The fee tables are Wayback Machine snapshots dated 2025-06-02,
2025-07-16 and 2026-07-16, fetched that day. Seed: `data/evaluation/seed.json`, clock 2026-12-31 23:59 PST.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles (`real-data.json`).

Sources are declared once in [`data/evaluation/dataset.json`](../../data/evaluation/dataset.json); labels in
[`labels.json`](labels.json) name the source, the collection time and the SHA-256 of the raw file each record
was read from. Report: [`real-data-report.html`](real-data-report.html) ([`.md`](real-data-report.md)).

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| waters | yes | no | `wdfw-fish-plants` (lake codes and name forms), `usgs-gnis` (points, rivers), `wa-pamphlet` (marine areas) | 222 | 106 | 96 / 10 / 0 / 0 | 10 mixed: a marine area is a polygon; its stored point is the GNIS point of the namesake feature |
| editions | yes | no | `wa-pamphlet` (2024-25, 2025-26, 2026-27 rules) | 3 | 3 | 3 / 0 / 0 / 0 | |
| pamphlet_rules | yes | no | `wa-pamphlet` (statewide rules, Marine Areas 5-13 salmon by zone and division, rivers by reach, lakes) | 1,694 | 1,694 | 1,694 / 0 / 0 / 0 | |
| emergency_rules | yes | yes | `wa-register`, https://lawfilesext.leg.wa.gov/law/WSR/ issues 25-01 to 26-24 | 423 | 423 | 423 / 0 / 0 / 0 | |
| stocking | yes | no | `wdfw-fish-plants`, https://data.wa.gov/d/6fex-3r7d | 6,329 | 454 | 454 / 0 / 0 / 0 | |
| creel | yes | no | `wdfw-creel`, https://data.wa.gov/d/dpqw-kc2b | 2,414 | 301 | 301 / 0 / 0 / 0 | |
| products | yes | yes | `wdfw-fees` (fee table in force), `wa-pamphlet` (free youth license, winter crab card) | 19 | 12 | 12 / 0 / 0 / 0 | |
| fee_versions | yes | yes | `wdfw-fees`, https://wdfw.wa.gov/licenses/fishing/types-fees (three snapshots) | 3 | 3 | 3 / 0 / 0 / 0 | |
| dealers | yes | no | `wdfw-dealers`, https://wdfw.wa.gov/licenses/dealers | 127 | 88 | 88 / 0 / 0 / 0 | |
| members | no | no | | | 3 | 0 / 0 / 0 / 3 | the invented household; WILD never publishes customers |
| purchases | no | no | | | 6 | 0 / 0 / 0 / 6 | the household's own orders, replayed through the App's handlers |
| privileges | no | no | | | 8 | 0 / 0 / 0 / 8 | licenses and endorsements those orders issued |
| cards | no | no | | | 12 | 0 / 0 / 0 / 12 | catch record cards with their 86 entries (3 seeded breaches) |
| trips | no | no | | | 8 | 0 / 0 / 0 / 8 | the household's planned trips |
| alerts | no | no | | | 2 | 0 / 0 / 0 / 2 | rule-change subscriptions |
| notifications | no | no | | | 42 | 0 / 0 / 0 / 42 | written by the App's event handlers during the replay |
| quotes, previews, activity | no | no | | | 0 | | empty at the start of a run |

Not listed as kinds: `account` (one object: the household's label and its home town, the GNIS point for
Auburn), `cart` (empty), `window`, `regions` (one scope label), `counters` and `reminders_read`. Catch entries
are stored inside their cards.

Local collection, per record kind (records by source and by month, pages, raw files and total size,
collection dates, and the SHA-256 of the sorted raw file list) is in [`real-data.json`](real-data.json),
written by `collect_stats.py` from the raw folder. The raw folder (130 MB) stays on the author's machine.

## Fields

- **Public business facts** (`public_fields`): water names, counties and GNIS place names; edition titles and
  links; rule wording and Register links; hatchery names; creel sites and fishery names; product names; fee
  version labels and snapshot links; dealer names, cities and counties. The dealer pages also list street
  addresses and phone numbers; the seed leaves them out.
- **Non-public identifiers** (`identifying_fields`): none. No source holds personal data: GNIS, the Register,
  the pamphlet, data.wa.gov and the fee and dealer pages publish places, rules, counts, prices and businesses.
  The contributor's scan therefore searched 0 values; the built-in scan finds no phone number, email address or
  link outside the declared public fields.
- **People** (`people: invented`): the three household members, their dates of birth and customer numbers
  (`CP-` format, not a WILD format) are invented. Purchases name a dealer only by its published name.
- **Text** (`text_policy`): pamphlet season text and notes and the Register summaries and reasons quote the
  rule's own wording, clipped, with the page or WSR number: a regulation is quoted as the fact it is
  (`facts-only`). Product descriptions and fee-version notes are Creelpass's own wording (`rewritten`).
- **Pictures**: one USGS Topo map per water from The National Map (U.S. public domain), and photographs of 56 of
  the 106 waters plus 2 page photographs from Wikimedia Commons (CC0, public domain, CC BY or CC BY-SA), each shown
  with its author, licence and source; credits and SHA-256 in `gui/public/photos/credits.json`; the search for
  every water in [`photo-search.md`](photo-search.md). No WDFW, WILD or eRegulations image is shipped.

## How the seed was chosen

The 85 lakes in King, Snohomish, Pierce and Kitsap counties that received the most legal-size trout plants in
2025-2026 and match one GNIS lake in the same county (Lake Geneva, Lake Meridian and Lake Morton always kept; Lake
Sawyer chosen by hand, because GNIS has two in King County and the name rule picked the mountain lake on the Scenic
quadrangle rather than the Black Diamond reservoir that WDFW stocks), plus Lake Washington and Lake Sammamish
(creel catch areas); the 9 rivers with Puget Sound creel surveys; and Marine Areas 5-13. Stocking and creel keep
every collected row for those waters dated 2025-01-01 to 2026-12-31. The Register keeps every emergency-rule item
that names one of those waters or a marine area. The pamphlet keeps the statewide lake, river and marine rules, the
salmon seasons of Marine Areas 5-13 and of the 9 rivers by reach, and each kept lake's special rules in all three
editions. Products are the licenses, endorsements and cards a Puget Sound angler buys. Dealers are every dealer
WDFW lists in the four counties. Unplaced or ambiguous lakes are listed in [`places.json`](places.json).

## The product's own count for the same query

- **Waters:** 201 lakes in the four counties were stocked with trout or kokanee in 2025-2026 (data.wa.gov Fish
  Plants). The App holds 87 lakes (the 85 most stocked that could be placed, plus the two creel lakes), 9 rivers
  and 10 marine areas.
- **Products:** the fee table in force prices 17 fishing items. The App holds 10 of them as products (1-, 2- and
  3-day combination licenses as one product with a day choice) and leaves out the razor clam licenses, the
  Columbia River endorsement and the Fish Washington and Get Outdoors packages. Two more products come from the
  pamphlet: the free youth license and the winter crab card. WILD's own catalog shows four fishing items per
  category page, so it gives no full count.

## Advisory notes and exceptions

- **Stocking distribution (38% and 32% from the local collection):** the extract covers every release in
  Washington in 2025-2026, including salmon and steelhead fry released at hatcheries and into rivers. The seed
  keeps releases into the scoped lakes, which are mostly legal-size rainbow trout. This follows from the scope.
- **Product filter `kind`:** 3 endorsements and 3 cards, under the default of five. WDFW sells only 4
  endorsements and 2 cards for fishing, and the Columbia River endorsement is outside the Puget Sound scope.
- **Register coverage:** the parser was rewritten for the implementation review; 423 rules from 78 filings, every
  one read against its filing ([`register-audit.md`](register-audit.md)). Items for waters outside scope and
  sentences that set no season or limit are listed as skipped in [`wsr-parse.json`](wsr-parse.json); 22 filings in the
  collected issues have a header the parser does not read: 19 are other agencies' rules and 3 are WDFW commercial
  shrimp and Columbia River treaty orders (WSR 25-15-113, 26-17-022, 26-20-057), none a recreational rule. Filings from December
  2026 are printed in Register issues published in January 2027, so the last Register item in the seed is from
  November 2026.
- **Found by the drawn examples:** the first picture showed a Skykomish River survey with a rainbow trout row
  missing. The creel parser had used species names that the data does not use. It now reads "Rainbow Trout",
  "Coastal Cutthroat", "White Sturgeon" and the bass, catfish and brook trout names. That restored 101 catch rows
  (57 rainbow trout, 44 cutthroat trout) and left the survey set unchanged.

The full-window coverage and history-loading evidence is separate: [`../../data/evaluation/coverage.json`](../../data/evaluation/coverage.json)
and the README's data section.

## Reproduce

From the repository root, with the `env-real-data` skill (upstream `main`, `skills/env/skills/env-real-data`):

```sh
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/creelpass --dataset data/evaluation/dataset.json \
  --html apps/creelpass/evidence/data/real-data-report.html > apps/creelpass/evidence/data/real-data-report.md
```

`--dataset` points at the evaluation dataset's declaration; `contribution/dataset.json` declares the smoke
fixture. The author regenerates the local parts with the raw folder:

```sh
node apps/creelpass/dev/real-data.cjs <raw>        # parsed.jsonl (local), labels.json, real-data.json
python3 skills/env/skills/env-real-data/scripts/collect_stats.py --app apps/creelpass --raw <raw> --parsed <raw>/parsed.jsonl --write
python3 apps/creelpass/dev/real-data-examples.py <raw> <check --json output>   # the drawn examples' pictures
```
