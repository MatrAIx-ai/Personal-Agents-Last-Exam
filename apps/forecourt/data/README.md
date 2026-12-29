# Stock generation and provenance

## Coverage

Run `node data/episodes.cjs 2026-11-17 1` from the App directory to inspect one episode with its source map. The [generator](episodes.cjs) produces four episodes per month on days 1, 9, 17 and the final day, inclusive of 1 January 2025 and 31 December 2026. These are independent buyer resets. Variant 0 is research, 1 is a replacement, 2 includes a duplicate VIN and 3 has a released hold with no original order. Each supplies 36–44 listings, with 35 or more distinct VINs, dated publication, offer terms and vehicle-specific delivery, price and hold history. The alias case advertises one vehicle twice. The unique listing key is episode date plus listing ID. A hold key is episode date plus hold ID.

The [MCP check](../tests/integration.cjs) loads each seed and its bundle using the public Infra interface, compares a full snapshot and pages through the published rows as Agent. The [coverage calculator](coverage.cjs) checks each loaded seed hash and uses Sydney civil dates from listing publication, hold placement and ledger entry time. It excludes listings after the episode clock and fails on invalid or out-of-window dates. No source registration totals, photo dates or delivery dates are counted as buyer activity.

Of 3,848 loaded listings, 3,752 are published at the opening clocks. Of these, 3,296 use a registration configuration and 456 have synthetic configurations. All 106 hold and 107 ledger records are synthetic. There are 96 publication dates, 71 hold dates and 48 dates with ledger entries. Their union is 96 dates. The other days have no sampled episode. See the [per-month breakdown](../evidence/coverage.json) and [per-episode hashes](../evidence/mcp.json). Each episode has one future listing excluded from historical counts. Simulated activity after collection, including 31 December 2026, makes no claim of real-world events.

## Registration source

[Monthly New Vehicle Registration](https://opendata.transport.vic.gov.au/dataset/monthly-new-vehicle-registration), State of Victoria, Department of Transport and Planning. The [extract](registration.json) contains 907 TESLA groups for January 2025 through November 2026. Rows retain reporting month, CSV line, model code, colour code, build year and registration count. The source was collected on 14 December 2026. On 28 December each of the 23 resource pages linked in the extract identified [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each downloaded CSV SHA-256 matched the recorded digest. The November file includes 41 groups. The extract filters by make, trims whitespace and converts numeric fields. The publisher does not endorse this App.

Only exact M3 and MY codes with LR, RWD or PRF suffixes qualify. The generator maps the codes to model and trim labels and matches the configured colour with a permitted code. For a given date, it selects a matching current or prior build year only from files created on earlier calendar dates. The seed chooses among up to five eligible recent groups. Model 3 starts with 2024 bodies, and Model Y with the updated 2025 body. The first quarter therefore uses Model 3, and Y Performance enters in December 2025. The episode's `basis` maps the selected month and line to the listing. Other combinations are filled synthetically. January 2025 has no eligible source file. There is no December 2026 registration file. Ambiguous codes, including HILUX and MYL LR, remain in the extract for auditing and never supply configuration matches. Aggregates do not establish ownership, dealer availability or Sydney inventory.

## Synthetic and illustrative fields

All VINs, IDs, dealer adjustments, seating configurations, offers, credits, balances, deposits, deadlines, order and hold records, sites and delivery schedules are simulation inputs. No historical Sydney price feed or measured market availability is represented. Source-matched rows are mixed records. Photos are timeless examples from [Wikimedia Commons](../gui/public/photos/credits.json) and supply no buyer facts. Each unmodified 960-pixel JPEG thumbnail is attributed with its original page, creator, licence, source URL and hash. CSS crops previews. The photo set is web content served from the public directory, separate from private buyer attachments.

The light grey-blue Model Y in stock-3.jpg and stock-12.jpg uses the same Blue filter and BLU configuration code. The darker stock-10.jpg, credited as Stealth Grey, remains Grey. Paint labels describe broad filter groups. They do not identify a factory paint code from a photograph.

## Dated price inputs

[Price table](prices.json) · [Record types and exceptions](../evidence/data/record-kinds.md) · [Monthly audit](../evidence/data/monthly-audit.md)

The selected Australian grade amounts are public price facts, before on-road costs. Only amounts, dates and source links are reused. The table distinguishes publication date from the synthetic date at which a version first enters stock.

- [CarExpert, 21 May 2024](https://www.carexpert.com.au/car-news/tesla-model-y-model-3-receive-major-price-cuts-in-australia) supplies the earlier Model 3 RWD, LR AWD and Performance references.
- [CarExpert, 21 March 2025](https://www.carexpert.com.au/car-news/2025-tesla-model-y-price-and-specs-more-affordable-versions-priced-for-australia) supplies the refreshed Model Y RWD and LR AWD.
- [CarExpert, 5 September 2025](https://www.carexpert.com.au/car-news/2026-tesla-model-y-performance-priced-for-australia) supplies the MY26 Y Performance reference.
- [WhichCar, 3 October 2025](https://www.whichcar.com.au/news/tesla-model-3-new-variant-now-the-longest-range-ev-in-australia) supplies the later Model 3 range including LR RWD. The LR pricing edition changes on 1 November 2025. The registration grade code alone cannot establish the drivetrain.

Each listing starts from its edition's amount. Simulated adjustments in AUD add paint (0–1,200) and a seven-seat option (2,300), then subtract 550 for a previous-year build and 3,000–4,050 for a demonstrator. An alias quote adds 500. This is a fictional dealer's price schedule. It does not claim that Tesla sold every seating configuration or held these prices daily. A date and variant determine the mix of paint, grade, condition, size, holds, return timing and site. The default fixture retains the two family examples. F05 and F19 are the eligible seven-seat cars. F02 is a new Performance at 81,600 and F04 a demonstrator RWD at 51,900.

## Reproduce the checks

Start in the App directory with the pinned runtime and MCP proof described in [the evidence index](../evidence/README.md). The official helper lives in PALE at `skills/env/skills/env-real-data/scripts`. Use Python 3.11 or newer. Keep the original CSV files outside the App. Dates in the source manifest use midnight where only the Sydney collection day was recorded.

```sh
node --test tests/data.test.cjs
node data/export-evidence.cjs
S="$PALE_ROOT/skills/env/skills/env-real-data/scripts"
python3 -B "$S/check_real_data.py" --app . --html evidence/data/real-data-report.html > evidence/data/real-data-report.md
```

To rebuild source statistics from the 23 licensed CSV files, download the listed versions as YYYY-MM.csv under an external RAW directory. The verifier checks the hashes and every selected original line. Do not substitute revised files with the same month. Use a temporary folder for the parsed rows.

```sh
T=$(mktemp -d)
python3 -B data/check_registration.py data/registration.json "$RAW" "$T/parsed.jsonl" > "$T/verified.json"
cmp "$T/verified.json" evidence/data/registration-audit.json
python3 -B "$S/collect_stats.py" --app . --raw "$RAW" --parsed "$T/parsed.jsonl" --write
python3 -B "$S/check_real_data.py" --app . --json "$T/draw.json"
node data/draw-examples.cjs "$RAW" "$T/draw.json"
```

The helper timestamps a fresh scan with its own local date. The last command uses the browser test's Playwright installation and CHROME_BIN for local screenshots. If the labels change, the helper selects new examples and fails until their images are in place. Run the checker again after capturing them. The collector inputs used here contained no private terms.
